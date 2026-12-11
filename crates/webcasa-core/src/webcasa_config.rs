// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Strict, offline parser and validator for repository-level `webcasa.json`
//! advisory configuration files.
//!
//! Security invariants:
//! - Hard size cap of 64 KiB enforced before JSON parsing.
//! - Rejects symlinks and non-regular files when reading from disk.
//! - Rejects duplicate JSON object keys at every nesting level.
//! - Rejects unknown fields (`deny_unknown_fields`), including environment
//!   variable default values (`env[].default` / `env[].value`) so plaintext
//!   secrets are never ingested from repositories.
//! - Never fetches `$schema` URLs or performs any network I/O.
//! - Rejects absolute paths, `..` traversal, backslashes, NUL bytes, and
//!   control characters in `output_directory`, commands, and `healthcheck_path`.

use std::collections::{HashMap, HashSet};
use std::io::Read;
use std::path::Path;

use serde::de::{self, Deserializer, MapAccess, SeqAccess, Visitor};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

/// Maximum permitted size of `webcasa.json` in bytes (64 KiB).
pub const MAX_WEBCASA_CONFIG_BYTES: usize = 64 * 1024;

/// Maximum number of declared environment variables in `webcasa.json`.
pub const MAX_WEBCASA_ENV_VARS: usize = 64;

/// Maximum command string length.
const MAX_COMMAND_LEN: usize = 1024;

/// Maximum path/description/schema string length.
const MAX_SHORT_STRING_LEN: usize = 256;

/// Canonical filename at the repository root.
pub const WEBCASA_CONFIG_FILENAME: &str = "webcasa.json";

/// Coexisting root build configuration filenames checked for precedence notices.
pub const CONFLICTING_BUILD_CONFIG_FILES: &[&str] = &[
    "autopack.json",
    "nixpacks.toml",
    "railpack.json",
    "Dockerfile",
    "docker-compose.yml",
    "compose.yml",
];

/// Declared environment variable metadata (names & descriptions only — NEVER values).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct WebcasaEnvVarSpec {
    /// Environment variable name (POSIX identifier, e.g. `DATABASE_URL`).
    pub key: String,
    /// Whether the operator must provide this variable before deployment.
    #[serde(default)]
    pub required: bool,
    /// Optional human-readable description shown in the setup wizard.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
}

/// Strong-typed advisory configuration parsed from repository `webcasa.json`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct WebcasaConfig {
    /// Optional JSON Schema identifier for editor tooling; never fetched.
    #[serde(rename = "$schema", default, skip_serializing_if = "Option::is_none")]
    pub schema: Option<String>,
    /// Optional framework/build preset hint (e.g. `nextjs`, `vite`, `dockerfile`, `nixpacks`, `static`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub preset: Option<String>,
    /// Optional container install command suggestion.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub install_command: Option<String>,
    /// Optional container build command suggestion.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub build_command: Option<String>,
    /// Optional container start command suggestion.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub start_command: Option<String>,
    /// Optional relative output directory (e.g. `dist`, `build`, `.next`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub output_directory: Option<String>,
    /// Optional container exposed port (`1..=65535`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub port: Option<u16>,
    /// Optional HTTP healthcheck path starting with `/` (e.g. `/healthz`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub healthcheck_path: Option<String>,
    /// Declared environment variable names & descriptions (default values are forbidden).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub env: Vec<WebcasaEnvVarSpec>,
}

/// Commit-bound advisory suggestion returned alongside repository preset detection.
///
/// The server NEVER persists these values automatically; the UI renders them
/// with the exact `commit_sha` and requires explicit user confirmation.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct WebcasaConfigSuggestion {
    /// Repository-relative path where the file was read (always `webcasa.json`).
    pub source_path: String,
    /// Immutable commit SHA the file bytes were fetched from, when resolvable.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub commit_sha: Option<String>,
    /// Parsed and validated advisory configuration (`None` if validation failed).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub config: Option<WebcasaConfig>,
    /// Validation errors encountered while parsing `webcasa.json`.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub validation_errors: Vec<String>,
    /// Coexisting build configuration files at the repository root (e.g. `autopack.json`, `nixpacks.toml`).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub config_conflicts: Vec<String>,
}

/// Structured validation errors returned by `parse_and_validate_webcasa_config`
/// and `validate_webcasa_config_file`.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum WebcasaConfigError {
    #[error("Failed to read '{path}': {reason}")]
    Io { path: String, reason: String },

    #[error("Refusing to read '{path}': symbolic links and non-regular files are not allowed")]
    NotRegularFile { path: String },

    #[error("webcasa.json exceeds the maximum allowed size of {limit} bytes (got {actual} bytes)")]
    TooLarge { limit: usize, actual: usize },

    #[error("Invalid UTF-8 in webcasa.json: {reason}")]
    InvalidUtf8 { reason: String },

    #[error("Invalid JSON in webcasa.json: {reason}")]
    InvalidJson { reason: String },

    #[error("webcasa.json failed validation: {}", errors.join("; "))]
    Validation { errors: Vec<String> },
}

impl WebcasaConfigError {
    /// Flatten into a user-friendly list of validation messages.
    pub fn into_messages(self) -> Vec<String> {
        match self {
            Self::Validation { errors } => errors,
            other => vec![other.to_string()],
        }
    }
}

/// Intermediate JSON value deserializer that rejects duplicate object keys at
/// every nesting depth without requiring any third-party crate.
struct UniqueKeysValue(serde_json::Value);

impl<'de> Deserialize<'de> for UniqueKeysValue {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        struct UniqueVisitor;

        impl<'de> Visitor<'de> for UniqueVisitor {
            type Value = serde_json::Value;

            fn expecting(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                f.write_str("a valid JSON value without duplicate object keys")
            }

            fn visit_bool<E>(self, v: bool) -> Result<Self::Value, E> {
                Ok(serde_json::Value::Bool(v))
            }

            fn visit_i64<E>(self, v: i64) -> Result<Self::Value, E> {
                Ok(serde_json::Value::Number(v.into()))
            }

            fn visit_u64<E>(self, v: u64) -> Result<Self::Value, E> {
                Ok(serde_json::Value::Number(v.into()))
            }

            fn visit_f64<E>(self, v: f64) -> Result<Self::Value, E>
            where
                E: de::Error,
            {
                serde_json::Number::from_f64(v)
                    .map(serde_json::Value::Number)
                    .ok_or_else(|| de::Error::custom("non-finite floating point number"))
            }

            fn visit_str<E>(self, v: &str) -> Result<Self::Value, E> {
                Ok(serde_json::Value::String(v.to_string()))
            }

            fn visit_string<E>(self, v: String) -> Result<Self::Value, E> {
                Ok(serde_json::Value::String(v))
            }

            fn visit_none<E>(self) -> Result<Self::Value, E> {
                Ok(serde_json::Value::Null)
            }

            fn visit_unit<E>(self) -> Result<Self::Value, E> {
                Ok(serde_json::Value::Null)
            }

            fn visit_seq<A>(self, mut seq: A) -> Result<Self::Value, A::Error>
            where
                A: SeqAccess<'de>,
            {
                let mut items = Vec::new();
                while let Some(elem) = seq.next_element::<UniqueKeysValue>()? {
                    items.push(elem.0);
                }
                Ok(serde_json::Value::Array(items))
            }

            fn visit_map<A>(self, mut map: A) -> Result<Self::Value, A::Error>
            where
                A: MapAccess<'de>,
            {
                let mut obj = serde_json::Map::new();
                let mut seen: HashMap<String, ()> = HashMap::new();
                while let Some((k, v)) = map.next_entry::<String, UniqueKeysValue>()? {
                    if seen.insert(k.clone(), ()).is_some() {
                        return Err(de::Error::custom(format!(
                            "duplicate JSON key '{k}' is not allowed"
                        )));
                    }
                    obj.insert(k, v.0);
                }
                Ok(serde_json::Value::Object(obj))
            }
        }

        deserializer.deserialize_any(UniqueVisitor).map(UniqueKeysValue)
    }
}

/// Parse and validate raw `webcasa.json` bytes completely offline.
pub fn parse_and_validate_webcasa_config(bytes: &[u8]) -> Result<WebcasaConfig, WebcasaConfigError> {
    if bytes.len() > MAX_WEBCASA_CONFIG_BYTES {
        return Err(WebcasaConfigError::TooLarge {
            limit: MAX_WEBCASA_CONFIG_BYTES,
            actual: bytes.len(),
        });
    }

    let text = std::str::from_utf8(bytes).map_err(|e| WebcasaConfigError::InvalidUtf8 {
        reason: e.to_string(),
    })?;

    // First pass rejects duplicate keys anywhere in the JSON document.
    let unique_value: UniqueKeysValue =
        serde_json::from_str(text).map_err(|e| WebcasaConfigError::InvalidJson {
            reason: e.to_string(),
        })?;

    if !unique_value.0.is_object() {
        return Err(WebcasaConfigError::Validation {
            errors: vec!["webcasa.json root must be a JSON object".to_string()],
        });
    }

    // Second pass enforces the strict schema (deny_unknown_fields).
    let config: WebcasaConfig = serde_json::from_value(unique_value.0).map_err(|e| {
        let msg = e.to_string();
        if msg.contains("unknown field `default`") || msg.contains("unknown field `value`") {
            WebcasaConfigError::Validation {
                errors: vec![
                    "webcasa.json env entries must not contain default values (`default` / `value`); declare `key`, `required`, and `description` only"
                        .to_string(),
                ],
            }
        } else {
            WebcasaConfigError::Validation {
                errors: vec![msg],
            }
        }
    })?;

    validate_webcasa_config(&config)?;
    Ok(config)
}

/// Validate a `webcasa.json` file on disk offline (rejects symlinks, non-regular
/// files such as FIFOs/directories, and files > 64 KiB without TOCTOU races).
pub fn validate_webcasa_config_file(path: &Path) -> Result<WebcasaConfig, WebcasaConfigError> {
    let path_display = path.display().to_string();

    #[cfg(unix)]
    let file = {
        use std::os::unix::fs::OpenOptionsExt;
        std::fs::OpenOptions::new()
            .read(true)
            .custom_flags(libc::O_NOFOLLOW | libc::O_NONBLOCK)
            .open(path)
            .map_err(|e| {
                if e.raw_os_error() == Some(libc::ELOOP) {
                    WebcasaConfigError::NotRegularFile {
                        path: path_display.clone(),
                    }
                } else {
                    WebcasaConfigError::Io {
                        path: path_display.clone(),
                        reason: e.to_string(),
                    }
                }
            })?
    };

    #[cfg(not(unix))]
    let file = {
        let meta = std::fs::symlink_metadata(path).map_err(|e| WebcasaConfigError::Io {
            path: path_display.clone(),
            reason: e.to_string(),
        })?;
        if meta.file_type().is_symlink() || !meta.file_type().is_file() {
            return Err(WebcasaConfigError::NotRegularFile { path: path_display });
        }
        std::fs::File::open(path).map_err(|e| WebcasaConfigError::Io {
            path: path_display.clone(),
            reason: e.to_string(),
        })?
    };

    // Inspect the opened file descriptor directly (`fstat`) to avoid any
    // symlink/FIFO replacement race between metadata check and read.
    let meta = file.metadata().map_err(|e| WebcasaConfigError::Io {
        path: path_display.clone(),
        reason: e.to_string(),
    })?;

    if !meta.file_type().is_file() {
        return Err(WebcasaConfigError::NotRegularFile { path: path_display });
    }

    if meta.len() > MAX_WEBCASA_CONFIG_BYTES as u64 {
        return Err(WebcasaConfigError::TooLarge {
            limit: MAX_WEBCASA_CONFIG_BYTES,
            actual: usize::try_from(meta.len()).unwrap_or(usize::MAX),
        });
    }

    let mut bytes = Vec::with_capacity((meta.len() as usize).min(MAX_WEBCASA_CONFIG_BYTES));
    file.take((MAX_WEBCASA_CONFIG_BYTES + 1) as u64)
        .read_to_end(&mut bytes)
        .map_err(|e| WebcasaConfigError::Io {
            path: path_display,
            reason: e.to_string(),
        })?;

    parse_and_validate_webcasa_config(&bytes)
}

/// Validate semantic constraints on a parsed [`WebcasaConfig`].
pub fn validate_webcasa_config(config: &WebcasaConfig) -> Result<(), WebcasaConfigError> {
    let mut errors = Vec::new();

    if let Some(schema) = config.schema.as_deref() {
        if schema.len() > MAX_SHORT_STRING_LEN || has_control_chars(schema) {
            errors.push(
                "$schema must be at most 256 characters and contain no control characters"
                    .to_string(),
            );
        }
    }

    if let Some(preset) = config.preset.as_deref() {
        let trimmed = preset.trim();
        if trimmed.is_empty()
            || trimmed.len() > 64
            || !trimmed
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
        {
            errors.push(
                "preset must be a non-empty identifier (ASCII letters, digits, '-', '_') up to 64 characters"
                    .to_string(),
            );
        }
    }

    for (field, value) in [
        ("install_command", config.install_command.as_deref()),
        ("build_command", config.build_command.as_deref()),
        ("start_command", config.start_command.as_deref()),
    ] {
        if let Some(cmd) = value {
            if cmd.trim().is_empty() {
                errors.push(format!("{field} cannot be empty when specified"));
            } else if cmd.len() > MAX_COMMAND_LEN {
                errors.push(format!(
                    "{field} exceeds maximum length of {MAX_COMMAND_LEN} characters"
                ));
            } else if has_control_chars(cmd) {
                errors.push(format!(
                    "{field} must be a single line without NUL, newline, or control characters"
                ));
            }
        }
    }

    if let Some(output_dir) = config.output_directory.as_deref() {
        if let Err(reason) = validate_relative_output_directory(output_dir) {
            errors.push(format!("output_directory: {reason}"));
        }
    }

    if let Some(port) = config.port {
        if port == 0 {
            errors.push("port must be between 1 and 65535".to_string());
        }
    }

    if let Some(healthcheck_path) = config.healthcheck_path.as_deref() {
        if let Err(reason) = validate_healthcheck_path(healthcheck_path) {
            errors.push(format!("healthcheck_path: {reason}"));
        }
    }

    if config.env.len() > MAX_WEBCASA_ENV_VARS {
        errors.push(format!(
            "env cannot declare more than {MAX_WEBCASA_ENV_VARS} variables"
        ));
    }

    let mut seen_env_keys = HashSet::with_capacity(config.env.len());
    for (idx, item) in config.env.iter().enumerate() {
        if !is_valid_env_key(&item.key) {
            errors.push(format!(
                "env[{idx}].key '{}' must match ^[A-Za-z_][A-Za-z0-9_]{{0,127}}$",
                item.key
            ));
        } else if !seen_env_keys.insert(item.key.as_str()) {
            errors.push(format!("duplicate env key '{}'", item.key));
        }
        if let Some(desc) = item.description.as_deref() {
            if desc.len() > MAX_SHORT_STRING_LEN || has_control_chars(desc) {
                errors.push(format!(
                    "env[{idx}].description must be at most {MAX_SHORT_STRING_LEN} characters without control characters"
                ));
            }
        }
    }

    if errors.is_empty() {
        Ok(())
    } else {
        Err(WebcasaConfigError::Validation { errors })
    }
}

/// Detect coexisting root build configuration files whose precedence overlaps
/// with `webcasa.json`, so the UI and CLI can surface explicit conflict notices.
pub fn detect_config_conflicts(repo_files: &[String]) -> Vec<String> {
    const CONFLICTING_ROOT_FILES: [&str; 5] = [
        "autopack.json",
        "nixpacks.toml",
        "railpack.json",
        "Dockerfile",
        "docker-compose.yml",
    ];
    let normalized: HashSet<&str> = repo_files
        .iter()
        .map(|f| f.trim_start_matches("./").trim_start_matches('/'))
        .collect();

    let mut conflicts: Vec<String> = CONFLICTING_ROOT_FILES
        .iter()
        .filter(|name| normalized.contains(**name))
        .map(|name| (*name).to_string())
        .collect();
    if normalized.contains("compose.yml") && !conflicts.iter().any(|c| c == "docker-compose.yml") {
        conflicts.push("compose.yml".to_string());
    }
    conflicts
}

/// Build a [`WebcasaConfigSuggestion`] from raw bytes fetched at `commit_sha`.
pub fn build_webcasa_config_suggestion(
    bytes: &[u8],
    commit_sha: Option<String>,
    repo_files: &[String],
) -> WebcasaConfigSuggestion {
    let config_conflicts = detect_config_conflicts(repo_files);
    match parse_and_validate_webcasa_config(bytes) {
        Ok(config) => WebcasaConfigSuggestion {
            source_path: WEBCASA_CONFIG_FILENAME.to_string(),
            commit_sha,
            config: Some(config),
            validation_errors: Vec::new(),
            config_conflicts,
        },
        Err(err) => WebcasaConfigSuggestion {
            source_path: WEBCASA_CONFIG_FILENAME.to_string(),
            commit_sha,
            config: None,
            validation_errors: err.into_messages(),
            config_conflicts,
        },
    }
}

fn has_control_chars(s: &str) -> bool {
    s.chars().any(|c| c.is_control())
}

fn validate_relative_output_directory(raw: &str) -> Result<(), &'static str> {
    if raw.is_empty() {
        return Err("cannot be empty");
    }
    if raw.len() > MAX_SHORT_STRING_LEN {
        return Err("exceeds maximum length of 256 characters");
    }
    if raw.contains('\0') || raw.contains('\r') || raw.contains('\n') || has_control_chars(raw) {
        return Err("cannot contain NUL, newlines, or control characters");
    }
    if raw.starts_with('/') || raw.starts_with('\\') || raw.contains('\\') {
        return Err("must be a relative POSIX path without leading '/' or backslashes");
    }
    // Reject Windows drive prefixes like C:dist
    if raw.as_bytes().len() >= 2 && raw.as_bytes()[1] == b':' {
        return Err("must not contain a drive letter prefix");
    }
    for segment in raw.split('/') {
        if segment == ".." {
            return Err("must not contain '..' parent traversal segments");
        }
    }
    Ok(())
}

fn validate_healthcheck_path(raw: &str) -> Result<(), &'static str> {
    if !raw.starts_with('/') {
        return Err("must start with '/'");
    }
    if raw.len() > MAX_SHORT_STRING_LEN {
        return Err("exceeds maximum length of 256 characters");
    }
    if raw.starts_with("//") || raw.contains('\\') {
        return Err("must be an origin-relative path (no '//' prefix or backslashes)");
    }
    if raw.chars().any(|c| c.is_whitespace() || c.is_control()) {
        return Err("cannot contain whitespace or control characters");
    }
    Ok(())
}

fn is_valid_env_key(key: &str) -> bool {
    let mut chars = key.chars();
    let Some(first) = chars.next() else {
        return false;
    };
    if !(first.is_ascii_alphabetic() || first == '_') {
        return false;
    }
    key.len() <= 128 && chars.all(|c| c.is_ascii_alphanumeric() || c == '_')
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_valid_webcasa_config_with_schema_offline() {
        let json = r#"{
            "$schema": "https://webcasa.example.invalid/schema/v1.json",
            "preset": "nextjs",
            "install_command": "bun install --frozen-lockfile",
            "build_command": "bun run build",
            "start_command": "bun run start",
            "output_directory": ".next",
            "port": 3000,
            "healthcheck_path": "/api/health",
            "env": [
                { "key": "DATABASE_URL", "required": true, "description": "Primary Postgres URL" },
                { "key": "PUBLIC_SITE_URL", "required": false }
            ]
        }"#;
        let cfg = parse_and_validate_webcasa_config(json.as_bytes()).expect("valid config");
        assert_eq!(cfg.preset.as_deref(), Some("nextjs"));
        assert_eq!(cfg.port, Some(3000));
        assert_eq!(cfg.output_directory.as_deref(), Some(".next"));
        assert_eq!(cfg.healthcheck_path.as_deref(), Some("/api/health"));
        assert_eq!(cfg.env.len(), 2);
        assert!(cfg.env[0].required);
    }

    #[test]
    fn rejects_duplicate_json_keys() {
        let dup = br#"{"port": 3000, "port": 8080}"#;
        let err = parse_and_validate_webcasa_config(dup).expect_err("duplicate key must fail");
        assert!(err.to_string().contains("duplicate JSON key 'port'"));
    }

    #[test]
    fn rejects_env_default_values() {
        let with_default = br#"{
            "env": [
                { "key": "API_SECRET", "required": true, "default": "super-secret" }
            ]
        }"#;
        let err =
            parse_and_validate_webcasa_config(with_default).expect_err("env default must fail");
        assert!(err.to_string().contains("must not contain default values"));
    }

    #[test]
    fn rejects_oversized_config() {
        let huge = vec![b' '; MAX_WEBCASA_CONFIG_BYTES + 1];
        let err = parse_and_validate_webcasa_config(&huge).expect_err("oversized must fail");
        assert!(matches!(err, WebcasaConfigError::TooLarge { .. }));
    }

    #[test]
    fn rejects_unsafe_paths_and_healthcheck_and_port_zero() {
        let bad = br#"{
            "output_directory": "../etc/passwd",
            "healthcheck_path": "health with space",
            "port": 0,
            "build_command": "npm run build\nrm -rf /"
        }"#;
        let err = parse_and_validate_webcasa_config(bad).expect_err("unsafe values must fail");
        let msg = err.to_string();
        assert!(msg.contains("output_directory"));
        assert!(msg.contains("healthcheck_path"));
        assert!(msg.contains("port"));
        assert!(msg.contains("build_command"));
    }

    #[test]
    fn rejects_absolute_and_backslash_output_directory() {
        for bad_dir in ["/etc", "\\windows", "dist\\out", "C:dist", "a/../../b"] {
            assert!(
                validate_relative_output_directory(bad_dir).is_err(),
                "expected {bad_dir:?} to be rejected"
            );
        }
        assert!(validate_relative_output_directory("dist").is_ok());
        assert!(validate_relative_output_directory("apps/web/dist").is_ok());
    }

    #[test]
    fn detects_coexisting_build_config_conflicts() {
        let files = vec![
            "webcasa.json".to_string(),
            "autopack.json".to_string(),
            "nixpacks.toml".to_string(),
            "src/index.ts".to_string(),
        ];
        let conflicts = detect_config_conflicts(&files);
        assert_eq!(conflicts, vec!["autopack.json", "nixpacks.toml"]);
    }

    #[cfg(unix)]
    #[test]
    fn validate_file_rejects_symlinks_and_directories() {
        let dir = tempfile::tempdir().expect("tempdir");
        let target = dir.path().join("real.json");
        std::fs::write(&target, br#"{"port": 3000}"#).expect("write");
        let link = dir.path().join("webcasa.json");
        std::os::unix::fs::symlink(&target, &link).expect("symlink");

        let err = validate_webcasa_config_file(&link).expect_err("symlink must be rejected");
        assert!(matches!(err, WebcasaConfigError::NotRegularFile { .. }));
        let dir_err =
            validate_webcasa_config_file(dir.path()).expect_err("directory must be rejected");
        assert!(matches!(dir_err, WebcasaConfigError::NotRegularFile { .. }));
        assert!(validate_webcasa_config_file(&target).is_ok());
    }

    #[test]
    fn rejects_escaped_control_characters_in_commands() {
        let with_escape = br#"{"build_command": "npm run build\u001b[31m"}"#;
        let err = parse_and_validate_webcasa_config(with_escape)
            .expect_err("escape sequence control char must be rejected");
        assert!(err.to_string().contains("control characters"));

        let with_bell = br#"{"install_command": "bun install\u0007"}"#;
        let err = parse_and_validate_webcasa_config(with_bell)
            .expect_err("BEL control char must be rejected");
        assert!(err.to_string().contains("control characters"));
    }
}
