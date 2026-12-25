// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use crate::externalsvc::{
    is_empty_parameter_value as is_empty_value,
    mariadb::{validate_mariadb_image, MariaDbSizeProfile, MARIADB_DEFAULT_IMAGE},
    mysql::{MysqlService, DEFAULT_MYSQL_IMAGE},
    valkey::{ValkeyService, DEFAULT_VALKEY_IMAGE},
    wodenbase::{
        compute_wodenbase_runtime_tuning, generate_rest_encrypt_key, WodenbaseService,
        DEFAULT_WODENBASE_IMAGE, WODENBASE_MYSQL_DEFAULT_PORT, WODENBASE_REST_DEFAULT_PORT,
    },
    ServiceResourceLimits,
};
use serde_json::{json, Value as JsonValue};
use std::collections::HashMap;

// ─────────────────────────────────────────────────────────────────────
// Credential validators (defense in depth)
//
// These guard the boundary between user-supplied input and the bash
// scripts + psql `-d`/`-U` invocations that postgres_cluster.rs and
// services.rs build. The actual scripts use parameter binding where
// they can, but two paths are unsafe by design:
//
//   1. `node_command` interpolates `${POSTGRES_USER}` and
//      `${POSTGRES_PASSWORD}` into a SQL heredoc via shell variable
//      expansion. A password containing `'` breaks the SQL; a crafted
//      password ("'; ALTER ROLE postgres SUPERUSER PASSWORD 'pwn'; --")
//      injects DDL.
//   2. `enable_cluster_wal_archiving` calls `psql -d <database>`.
//      libpq treats `-d` values containing `=` as a connstring (not a
//      database name), so `database = "host=evil.com user=postgres"`
//      is a connection redirect.
//
// The cleanest fix would be parameter binding everywhere. That's a
// bigger refactor; this validator is the wide net that catches the
// payloads that exploit those holes today.
// ─────────────────────────────────────────────────────────────────────

/// Match a Postgres SQL identifier: starts with letter/underscore, then
/// letters/digits/underscores, max 63 bytes (Postgres `NAMEDATALEN-1`).
/// Deliberately stricter than what Postgres accepts (no quoting, no
/// dots, no `=`) so we never have to worry about libpq parsing the
/// value as a connstring or the bash scripts breaking on edge cases.
fn is_valid_pg_identifier(s: &str) -> bool {
    if s.is_empty() || s.len() > 63 {
        return false;
    }
    let mut chars = s.chars();
    let Some(first) = chars.next() else {
        return false;
    };
    if !first.is_ascii_alphabetic() && first != '_' {
        return false;
    }
    chars.all(|c| c.is_ascii_alphanumeric() || c == '_')
}

/// Reject characters that break the bash heredoc + SQL literal that
/// `node_command` builds:
///   - `'` and `\\` would terminate the SQL string literal early
///   - `\0` is rejected by libpq anyway and corrupts shell strings
///   - newlines could close a heredoc on certain inputs
///   - `$` triggers shell expansion inside the bash script
///
/// We do allow most printable special characters so users can pick
/// strong passwords (e.g. `!@#%^&*()_+-=[]{}|:,./?`). Auto-generated
/// passwords stay base64url-safe so they pass trivially.
fn is_valid_pg_password(s: &str) -> Result<(), String> {
    if s.is_empty() {
        return Err("password cannot be empty".to_string());
    }
    if s.len() > 256 {
        return Err("password too long (max 256 characters)".to_string());
    }
    for (i, c) in s.chars().enumerate() {
        match c {
            '\'' => return Err(format!("password contains a single quote at position {} — choose a password without ' or \\", i)),
            '\\' => return Err(format!("password contains a backslash at position {} — choose a password without ' or \\", i)),
            '\0' => return Err("password contains a null byte".to_string()),
            '\n' | '\r' => return Err("password contains a newline".to_string()),
            '$' => return Err(format!("password contains '$' at position {} — disallowed because the cluster startup script uses shell expansion", i)),
            c if c.is_control() => return Err(format!("password contains control character (U+{:04X}) at position {}", c as u32, i)),
            _ => {}
        }
    }
    Ok(())
}

/// Strict validator for the `username` and `database` params on
/// Postgres services (standalone and cluster). See module-level
/// rationale.
fn validate_postgres_credentials(params: &HashMap<String, JsonValue>) -> Result<(), String> {
    // An empty name means "use the default", which `auto_generate_missing` fills.
    if let Some(JsonValue::String(user)) =
        params.get("username").filter(|v| !is_empty_value(Some(v)))
    {
        if !is_valid_pg_identifier(user) {
            return Err(format!(
                "invalid 'username' {:?}: must match ^[A-Za-z_][A-Za-z0-9_]{{0,62}}$ (Postgres identifier rules; we deliberately reject quoted/dotted names to keep the cluster startup script and psql -U safe)",
                user
            ));
        }
    }
    if let Some(JsonValue::String(db)) = params.get("database").filter(|v| !is_empty_value(Some(v)))
    {
        if !is_valid_pg_identifier(db) {
            return Err(format!(
                "invalid 'database' {:?}: must match ^[A-Za-z_][A-Za-z0-9_]{{0,62}}$ — values containing '=' would be parsed by libpq as a connstring, redirecting psql to a different host",
                db
            ));
        }
    }
    if let Some(JsonValue::String(pw)) = params.get("password") {
        // Empty string is a sentinel meaning "auto-generate me later" —
        // the `auto_generate_missing` step (which runs immediately after
        // validation) fills it with a `generate_secure_password()` value.
        // Treating empty as a validation failure here would block the
        // auto-generate flow that both the UI and the schema documentation
        // explicitly promise users.
        if !pw.is_empty() {
            is_valid_pg_password(pw).map_err(|reason| format!("invalid 'password': {}", reason))?;
        }
    }
    Ok(())
}

fn is_valid_mariadb_identifier(s: &str) -> bool {
    if s.is_empty() || s.len() > 63 {
        return false;
    }
    let mut chars = s.chars();
    let Some(first) = chars.next() else {
        return false;
    };
    if !first.is_ascii_alphabetic() && first != '_' {
        return false;
    }
    chars.all(|c| c.is_ascii_alphanumeric() || c == '_')
}

fn validate_mariadb_password(label: &str, s: &str) -> Result<(), String> {
    if s.is_empty() {
        return Ok(());
    }
    if s.len() < 8 {
        return Err(format!("{} must be at least 8 characters", label));
    }
    if s.len() > 256 {
        return Err(format!("{} too long (max 256 characters)", label));
    }
    for (i, c) in s.chars().enumerate() {
        match c {
            '\'' => {
                return Err(format!(
                    "{} contains a single quote at position {}",
                    label, i
                ))
            }
            '\\' => return Err(format!("{} contains a backslash at position {}", label, i)),
            '\0' => return Err(format!("{} contains a null byte", label)),
            '\n' | '\r' => return Err(format!("{} contains a newline", label)),
            c if c.is_control() => {
                return Err(format!(
                    "{} contains control character (U+{:04X}) at position {}",
                    label, c as u32, i
                ))
            }
            _ => {}
        }
    }
    Ok(())
}

fn validate_mariadb_credentials(params: &HashMap<String, JsonValue>) -> Result<(), String> {
    if let Some(JsonValue::String(user)) = params.get("username") {
        if !user.is_empty() && !is_valid_mariadb_identifier(user) {
            return Err(format!(
                "invalid 'username' {:?}: must match ^[A-Za-z_][A-Za-z0-9_]{{0,62}}$",
                user
            ));
        }
    }
    if let Some(JsonValue::String(db)) = params.get("database") {
        if !db.is_empty() && !is_valid_mariadb_identifier(db) {
            return Err(format!(
                "invalid 'database' {:?}: must match ^[A-Za-z_][A-Za-z0-9_]{{0,62}}$",
                db
            ));
        }
    }
    if let Some(JsonValue::String(pw)) = params.get("password") {
        validate_mariadb_password("password", pw)?;
    }
    if let Some(JsonValue::String(pw)) = params.get("root_password") {
        validate_mariadb_password("root_password", pw)?;
    }
    Ok(())
}

fn mariadb_size_profile_from_params(
    params: &HashMap<String, JsonValue>,
) -> Result<MariaDbSizeProfile, String> {
    match params.get("size_profile") {
        value if is_empty_value(value) => Ok(MariaDbSizeProfile::Small),
        Some(JsonValue::String(profile)) => MariaDbSizeProfile::parse(profile).ok_or_else(|| {
            format!(
                "invalid 'size_profile' {:?}: expected one of small, standard, dedicated",
                profile
            )
        }),
        Some(other) => Err(format!(
            "invalid 'size_profile' {:?}: expected a string",
            other
        )),
        None => Ok(MariaDbSizeProfile::Small),
    }
}

fn validate_service_resource_limits(params: &HashMap<String, JsonValue>) -> Result<(), String> {
    let Some(resources) = params.get("resources") else {
        return Ok(());
    };
    if resources.is_null() {
        return Ok(());
    }
    let limits: ServiceResourceLimits = serde_json::from_value(resources.clone())
        .map_err(|e| format!("invalid 'resources' block: {}", e))?;
    limits
        .validate()
        .map_err(|e| format!("invalid 'resources' block: {}", e))
}

/// Reject a set of internal-only fields that must never arrive from the
/// client on a create request.
///
/// Each key in `forbidden` maps to a field that is populated exclusively by
/// server-side logic:
///
/// - `container_name` — set only by `import_from_container()`.  A client
///   supplying it could redirect every Docker operation to an existing
///   container — including another tenant's, since Docker names are global
///   and predictable (`{service}-{slug}`).  This is an IDOR.
///
/// - `metrics_ingest_key` / `metrics_ingest_url` — set only by the internal
///   `store_and_apply_ingest_key` path when metrics are enabled.  A client
///   supplying both at creation time makes the RustFS container push OTLP
///   metrics (with a client-controlled bearer token) to a client-controlled
///   URL from inside the Docker bridge network — SSRF and metrics-stream
///   poisoning.
///
/// `validate_for_update` already blocks these via its updateable-keys
/// allowlist; this closes the matching gap on create.
fn reject_internal_only_keys(
    params: &HashMap<String, JsonValue>,
    forbidden: &[&str],
) -> Result<(), String> {
    for &key in forbidden {
        if params.contains_key(key) {
            return Err(format!(
                "'{key}' cannot be set by the client — it is assigned internally only"
            ));
        }
    }
    Ok(())
}

fn reject_non_loopback_host(params: &HashMap<String, JsonValue>) -> Result<(), String> {
    let Some(host) = params.get("host").and_then(JsonValue::as_str) else {
        return Ok(());
    };
    if matches!(host, "localhost" | "127.0.0.1" | "::1" | "[::1]") {
        return Ok(());
    }
    Err(format!(
        "'host' must target the managed service on loopback, got '{host}'"
    ))
}

/// Strategy for validating and managing parameters for a specific service type
pub trait ParameterStrategy: Send + Sync {
    /// Validate parameters for service creation - ensures all required parameters are present
    fn validate_for_creation(&self, params: &HashMap<String, JsonValue>) -> Result<(), String>;

    /// Auto-generate missing optional parameters (port, docker_image, etc.)
    fn auto_generate_missing(&self, params: &mut HashMap<String, JsonValue>) -> Result<(), String>;

    /// Validate parameters for update - ensures only updateable parameters are being changed
    fn validate_for_update(&self, updates: &HashMap<String, JsonValue>) -> Result<(), String>;

    /// List of parameter keys that can be updated after service creation
    fn updateable_keys(&self) -> Vec<&'static str>;

    /// List of parameter keys that are read-only after service creation
    fn readonly_keys(&self) -> Vec<&'static str>;

    /// Merge updates into existing parameters, rejecting any readonly parameter changes
    fn merge_updates(
        &self,
        existing: &mut HashMap<String, JsonValue>,
        updates: HashMap<String, JsonValue>,
    ) -> Result<(), String>;

    /// Get JSON schema for this service's parameters (for UI validation)
    fn get_schema(&self) -> Option<JsonValue>;

    /// Friendly name for error messages
    fn service_name(&self) -> &'static str;
}

/// Database name a PostgreSQL service gets when creation does not name one;
/// the same value the engine's published parameter schema documents.
pub const POSTGRES_DEFAULT_DATABASE: &str = "postgres";
/// Username a PostgreSQL service gets when creation does not name one.
pub const POSTGRES_DEFAULT_USERNAME: &str = "postgres";

/// PostgreSQL parameter strategy
pub struct PostgresParameterStrategy;

impl ParameterStrategy for PostgresParameterStrategy {
    fn validate_for_creation(&self, params: &HashMap<String, JsonValue>) -> Result<(), String> {
        // `server_tls_*` are injected by the control plane from the TLS record
        // (ADR 093) and never stored with the parameters.
        reject_internal_only_keys(
            params,
            &["container_name", "server_tls_mode", "server_tls_material"],
        )?;
        reject_non_loopback_host(params)?;
        // `database` and `username` default to the documented
        // `POSTGRES_DEFAULT_DATABASE` / `POSTGRES_DEFAULT_USERNAME`, and the
        // password is auto-generated, all in `auto_generate_missing`.
        // When supplied, validate it can't break the cluster startup
        // script or be parsed as a libpq connstring (see module docs).
        validate_postgres_credentials(params)?;
        validate_optional_managed_image("postgres", params)?;
        Ok(())
    }

    fn auto_generate_missing(&self, params: &mut HashMap<String, JsonValue>) -> Result<(), String> {
        if is_empty_value(params.get("database")) {
            params.insert(
                "database".to_string(),
                JsonValue::String(POSTGRES_DEFAULT_DATABASE.to_string()),
            );
        }
        if is_empty_value(params.get("username")) {
            params.insert(
                "username".to_string(),
                JsonValue::String(POSTGRES_DEFAULT_USERNAME.to_string()),
            );
        }

        // Auto-assign port if not provided
        if is_empty_value(params.get("port")) {
            if let Some(port) = find_available_port(5432) {
                params.insert("port".to_string(), JsonValue::String(port.to_string()));
            }
        }

        // Default docker_image if not provided, respecting optional `version` selector
        if is_empty_value(params.get("docker_image")) {
            let default_image = match params
                .get("version")
                .and_then(JsonValue::as_str)
                .map(str::trim)
            {
                Some("19" | "19-bookworm") => "postgres:19",
                Some("17" | "17-bookworm") => "ghcr.io/web-casa/postgres-walg:17-bookworm",
                Some("16" | "16-bookworm") => "ghcr.io/web-casa/postgres-walg:16-bookworm",
                Some("15" | "15-bookworm") => "ghcr.io/web-casa/postgres-walg:15-bookworm",
                _ => "ghcr.io/web-casa/postgres-walg:18-bookworm",
            };
            params.insert(
                "docker_image".to_string(),
                JsonValue::String(default_image.to_string()),
            );
        }

        // Auto-generate password if not provided
        if is_empty_value(params.get("password")) {
            params.insert(
                "password".to_string(),
                JsonValue::String(generate_secure_password()),
            );
        }

        Ok(())
    }

    fn validate_for_update(&self, updates: &HashMap<String, JsonValue>) -> Result<(), String> {
        for key in updates.keys() {
            if !self.updateable_keys().contains(&key.as_str()) {
                return Err(format!(
                    "Cannot update parameter '{}' for PostgreSQL. Read-only parameters: {}. Updateable parameters: {}",
                    key,
                    self.readonly_keys().join(", "),
                    self.updateable_keys().join(", ")
                ));
            }
        }
        validate_optional_managed_image("postgres", updates)?;
        Ok(())
    }

    fn updateable_keys(&self) -> Vec<&'static str> {
        vec!["port", "docker_image", "max_connections", "ssl_mode"]
    }

    fn readonly_keys(&self) -> Vec<&'static str> {
        vec!["database", "username", "password", "host"]
    }

    fn merge_updates(
        &self,
        existing: &mut HashMap<String, JsonValue>,
        updates: HashMap<String, JsonValue>,
    ) -> Result<(), String> {
        self.validate_for_update(&updates)?;

        for (key, value) in updates {
            existing.insert(key, value);
        }
        Ok(())
    }

    fn get_schema(&self) -> Option<JsonValue> {
        Some(json!({
            "type": "object",
            "title": "PostgreSQL Parameters",
            "required": [],
            "properties": {
                "database": {
                    "type": "string",
                    "description": "Database name (read-only after creation)",
                    "example": "myapp_db",
                    "default": POSTGRES_DEFAULT_DATABASE
                },
                "username": {
                    "type": "string",
                    "description": "Database user (read-only after creation)",
                    "example": "postgres",
                    "default": POSTGRES_DEFAULT_USERNAME
                },
                "password": {
                    "type": "string",
                    "description": "User password (read-only after creation, auto-generated if not provided)",
                    "example": "secure_password"
                },
                "host": {
                    "type": "string",
                    "description": "Host address (read-only after creation)",
                    "default": "localhost"
                },
                "port": {
                    "type": "integer",
                    "description": "Port (updateable)",
                    "default": 5432
                },
                "max_connections": {
                    "type": "integer",
                    "description": "Maximum connections (updateable)",
                    "default": 100
                },
                "docker_image": {
                    "type": "string",
                    "description": "Docker image (updateable, e.g., ghcr.io/web-casa/postgres-walg:18-bookworm)",
                    "default": "ghcr.io/web-casa/postgres-walg:18-bookworm"
                }
            },
            "readonly": ["database", "username", "password", "host"]
        }))
    }

    fn service_name(&self) -> &'static str {
        "PostgreSQL"
    }
}

/// MariaDB parameter strategy
pub struct MariaDbParameterStrategy;

impl ParameterStrategy for MariaDbParameterStrategy {
    fn validate_for_creation(&self, params: &HashMap<String, JsonValue>) -> Result<(), String> {
        reject_internal_only_keys(
            params,
            &["container_name", "server_tls_mode", "server_tls_material"],
        )?;
        reject_non_loopback_host(params)?;
        // Absent/empty is fine here -- `auto_generate_missing` (which runs
        // after this) fills it with `MARIADB_DEFAULT_IMAGE`, the pinned
        // managed WAL-G image, same as every other optional field on this
        // strategy. A caller-supplied image, including that default sent
        // back from the schema, is held to the immutable-digest bar.
        if let Some(image) = params
            .get("docker_image")
            .and_then(JsonValue::as_str)
            .filter(|image| !image.trim().is_empty())
        {
            validate_mariadb_image(image)?;
        }
        validate_mariadb_credentials(params)?;
        mariadb_size_profile_from_params(params)?;
        validate_service_resource_limits(params)?;
        Ok(())
    }

    fn auto_generate_missing(&self, params: &mut HashMap<String, JsonValue>) -> Result<(), String> {
        if is_empty_value(params.get("host")) {
            params.insert(
                "host".to_string(),
                JsonValue::String("localhost".to_string()),
            );
        }

        if is_empty_value(params.get("database")) {
            params.insert("database".to_string(), JsonValue::String("app".to_string()));
        }

        if is_empty_value(params.get("username")) {
            params.insert("username".to_string(), JsonValue::String("app".to_string()));
        }

        if is_empty_value(params.get("port")) {
            if let Some(port) = find_available_port(3306) {
                params.insert("port".to_string(), JsonValue::String(port.to_string()));
            }
        }

        if is_empty_value(params.get("docker_image")) {
            params.insert(
                "docker_image".to_string(),
                JsonValue::String(MARIADB_DEFAULT_IMAGE.to_string()),
            );
        }

        let size_profile = mariadb_size_profile_from_params(params)?;
        if is_empty_value(params.get("size_profile")) {
            params.insert(
                "size_profile".to_string(),
                JsonValue::String(size_profile.as_str().to_string()),
            );
        }

        if is_empty_value(params.get("resources")) {
            let resources = serde_json::to_value(size_profile.default_resource_limits())
                .map_err(|e| format!("failed to serialize MariaDB default resources: {}", e))?;
            params.insert("resources".to_string(), resources);
        }

        if is_empty_value(params.get("password")) {
            params.insert(
                "password".to_string(),
                JsonValue::String(generate_secure_password()),
            );
        }

        if is_empty_value(params.get("root_password")) {
            params.insert(
                "root_password".to_string(),
                JsonValue::String(generate_secure_password()),
            );
        }

        Ok(())
    }

    fn validate_for_update(&self, updates: &HashMap<String, JsonValue>) -> Result<(), String> {
        for key in updates.keys() {
            if !self.updateable_keys().contains(&key.as_str()) {
                return Err(format!(
                    "Cannot update parameter '{}' for MariaDB. Read-only parameters: {}. Updateable parameters: {}",
                    key,
                    self.readonly_keys().join(", "),
                    self.updateable_keys().join(", ")
                ));
            }
        }
        if let Some(image) = updates.get("docker_image") {
            let image = image.as_str().ok_or_else(|| {
                "MariaDB docker_image must be a string containing an immutable digest or curated official tag".to_string()
            })?;
            validate_mariadb_image(image)?;
        }
        Ok(())
    }

    fn updateable_keys(&self) -> Vec<&'static str> {
        vec!["port", "docker_image"]
    }

    fn readonly_keys(&self) -> Vec<&'static str> {
        vec![
            "host",
            "database",
            "username",
            "password",
            "root_password",
            "size_profile",
            "resources",
        ]
    }

    fn merge_updates(
        &self,
        existing: &mut HashMap<String, JsonValue>,
        updates: HashMap<String, JsonValue>,
    ) -> Result<(), String> {
        self.validate_for_update(&updates)?;

        for (key, value) in updates {
            existing.insert(key, value);
        }
        Ok(())
    }

    fn get_schema(&self) -> Option<JsonValue> {
        Some(json!({
            "type": "object",
            "title": "MariaDB Parameters",
            "properties": {
                "database": {
                    "type": "string",
                    "description": "Initial database name (read-only after creation)",
                    "default": "app"
                },
                "username": {
                    "type": "string",
                    "description": "Application database user (read-only after creation)",
                    "default": "app"
                },
                "password": {
                    "type": "string",
                    "description": "Application user password (read-only after creation, auto-generated if not provided)",
                    "example": "secure_password"
                },
                "root_password": {
                    "type": "string",
                    "description": "Root password used by Temps for provisioning (read-only after creation, auto-generated if not provided)",
                    "example": "secure_root_password"
                },
                "host": {
                    "type": "string",
                    "description": "Host address (read-only after creation)",
                    "default": "localhost"
                },
                "port": {
                    "type": "integer",
                    "description": "Port (updateable)",
                    "default": 3306
                },
                "docker_image": {
                    "type": "string",
                    "description": "MariaDB image (updateable), an immutable repository@sha256:<64-hex-digest> reference. Defaults to the managed MariaDB 11.4 image with WAL-G, which supports logical and physical backups and continuous archiving.",
                    "default": MARIADB_DEFAULT_IMAGE
                },
                "size_profile": {
                    "type": "string",
                    "description": "Managed MariaDB resource/tuning profile. A MariaDB service is shared; linked projects get separate databases inside it.",
                    "default": "small",
                    "enum": ["small", "standard", "dedicated"]
                }
            },
            "required": ["docker_image"],
            "readonly": ["host", "database", "username", "password", "root_password", "size_profile", "resources"]
        }))
    }

    fn service_name(&self) -> &'static str {
        "MariaDB"
    }
}

/// Redis parameter strategy
pub struct RedisParameterStrategy;

impl ParameterStrategy for RedisParameterStrategy {
    fn validate_for_creation(&self, params: &HashMap<String, JsonValue>) -> Result<(), String> {
        reject_internal_only_keys(params, &["container_name"])?;
        reject_non_loopback_host(params)?;
        validate_optional_managed_image("redis", params)?;
        // Redis doesn't require parameters for creation
        Ok(())
    }

    fn auto_generate_missing(&self, params: &mut HashMap<String, JsonValue>) -> Result<(), String> {
        // Auto-assign port if not provided
        if is_empty_value(params.get("port")) {
            if let Some(port) = find_available_port(6379) {
                params.insert("port".to_string(), JsonValue::String(port.to_string()));
            }
        }

        // Default docker_image if not provided
        if is_empty_value(params.get("docker_image")) {
            params.insert(
                "docker_image".to_string(),
                JsonValue::String(crate::externalsvc::redis::DEFAULT_REDIS_IMAGE.to_string()),
            );
        }

        Ok(())
    }

    fn validate_for_update(&self, updates: &HashMap<String, JsonValue>) -> Result<(), String> {
        for key in updates.keys() {
            if !self.updateable_keys().contains(&key.as_str()) {
                return Err(format!(
                    "Cannot update parameter '{}' for Redis. Read-only parameters: {}. Updateable parameters: {}",
                    key,
                    self.readonly_keys().join(", "),
                    self.updateable_keys().join(", ")
                ));
            }
        }
        validate_optional_managed_image("redis", updates)?;
        Ok(())
    }

    fn updateable_keys(&self) -> Vec<&'static str> {
        vec!["port", "docker_image"]
    }

    fn readonly_keys(&self) -> Vec<&'static str> {
        vec!["password"]
    }

    fn merge_updates(
        &self,
        existing: &mut HashMap<String, JsonValue>,
        updates: HashMap<String, JsonValue>,
    ) -> Result<(), String> {
        self.validate_for_update(&updates)?;

        for (key, value) in updates {
            existing.insert(key, value);
        }
        Ok(())
    }

    fn get_schema(&self) -> Option<JsonValue> {
        Some(json!({
            "type": "object",
            "title": "Redis Parameters",
            "properties": {
                "password": {
                    "type": "string",
                    "description": "Redis password (read-only after creation)",
                    "example": "secure_password"
                },
                "port": {
                    "type": "integer",
                    "description": "Port (updateable)",
                    "default": 6379
                },
                "docker_image": {
                    "type": "string",
                    "description": format!(
                        "Docker image (updateable, e.g., {})",
                        crate::externalsvc::redis::DEFAULT_REDIS_IMAGE
                    ),
                    "default": crate::externalsvc::redis::DEFAULT_REDIS_IMAGE
                }
            },
            "readonly": ["password"]
        }))
    }

    fn service_name(&self) -> &'static str {
        "Redis"
    }
}

/// MongoDB parameter strategy
pub struct MongodbParameterStrategy;

impl ParameterStrategy for MongodbParameterStrategy {
    fn validate_for_creation(&self, params: &HashMap<String, JsonValue>) -> Result<(), String> {
        reject_internal_only_keys(params, &["container_name"])?;
        reject_non_loopback_host(params)?;
        validate_optional_managed_image("mongodb", params)?;
        if !params.contains_key("database") || is_empty_value(params.get("database")) {
            return Err("'database' is required for MongoDB".to_string());
        }
        if !params.contains_key("username") || is_empty_value(params.get("username")) {
            return Err("'username' is required for MongoDB".to_string());
        }
        // Password is optional - will be auto-generated if not provided
        Ok(())
    }

    fn auto_generate_missing(&self, params: &mut HashMap<String, JsonValue>) -> Result<(), String> {
        // Auto-assign port if not provided
        if is_empty_value(params.get("port")) {
            if let Some(port) = find_available_port(27017) {
                params.insert("port".to_string(), JsonValue::String(port.to_string()));
            }
        }

        // Default docker_image if not provided
        if is_empty_value(params.get("docker_image")) {
            params.insert(
                "docker_image".to_string(),
                JsonValue::String("mongo:latest".to_string()),
            );
        }

        // Auto-generate password if not provided
        if is_empty_value(params.get("password")) {
            params.insert(
                "password".to_string(),
                JsonValue::String(generate_secure_password()),
            );
        }

        Ok(())
    }

    fn validate_for_update(&self, updates: &HashMap<String, JsonValue>) -> Result<(), String> {
        for key in updates.keys() {
            if !self.updateable_keys().contains(&key.as_str()) {
                return Err(format!(
                    "Cannot update parameter '{}' for MongoDB. Read-only parameters: {}. Updateable parameters: {}",
                    key,
                    self.readonly_keys().join(", "),
                    self.updateable_keys().join(", ")
                ));
            }
        }
        validate_optional_managed_image("mongodb", updates)?;
        Ok(())
    }

    fn updateable_keys(&self) -> Vec<&'static str> {
        vec!["port", "docker_image", "replica_set"]
    }

    fn readonly_keys(&self) -> Vec<&'static str> {
        vec!["database", "username", "password"]
    }

    fn merge_updates(
        &self,
        existing: &mut HashMap<String, JsonValue>,
        updates: HashMap<String, JsonValue>,
    ) -> Result<(), String> {
        self.validate_for_update(&updates)?;

        // replica_set is one-way: a standalone (None or empty) can be promoted
        // to a replica set, but unsetting or renaming an existing one would
        // strand the keyfile and orphan the local.system.replset config.
        if let Some(new_rs) = updates.get("replica_set") {
            let new_name = new_rs.as_str().unwrap_or("").trim();
            let existing_name = existing
                .get("replica_set")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim();
            if !existing_name.is_empty() && new_name != existing_name {
                return Err(format!(
                    "Cannot change 'replica_set' from '{}' to '{}': renaming or unsetting an existing replica set is not supported",
                    existing_name, new_name
                ));
            }
        }

        for (key, value) in updates {
            existing.insert(key, value);
        }
        Ok(())
    }

    fn get_schema(&self) -> Option<JsonValue> {
        Some(json!({
            "type": "object",
            "title": "MongoDB Parameters",
            "required": ["database", "username"],
            "properties": {
                "database": {
                    "type": "string",
                    "description": "Database name (read-only after creation)",
                    "example": "myapp_db"
                },
                "username": {
                    "type": "string",
                    "description": "Database user (read-only after creation)",
                    "example": "mongoadmin"
                },
                "password": {
                    "type": "string",
                    "description": "User password (read-only after creation, auto-generated if not provided)",
                    "example": "secure_password"
                },
                "port": {
                    "type": "integer",
                    "description": "Port (updateable)",
                    "default": 27017
                },
                "docker_image": {
                    "type": "string",
                    "description": "Docker image (updateable, e.g., mongo:latest)",
                    "default": "mongo:latest"
                }
            },
            "readonly": ["database", "username", "password"]
        }))
    }

    fn service_name(&self) -> &'static str {
        "MongoDB"
    }
}

/// Valkey parameter strategy
pub struct ValkeyParameterStrategy;

impl ParameterStrategy for ValkeyParameterStrategy {
    fn validate_for_creation(&self, params: &HashMap<String, JsonValue>) -> Result<(), String> {
        reject_internal_only_keys(params, &["container_name"])?;
        reject_non_loopback_host(params)?;
        validate_optional_managed_image("valkey", params)?;
        if let Some(pwd) = params
            .get("password")
            .and_then(JsonValue::as_str)
            .filter(|s| !s.is_empty())
        {
            if pwd.len() < 8 || pwd.len() > 256 || pwd.chars().any(|c| c.is_control()) {
                return Err("Valkey password must be 8-256 printable characters".to_string());
            }
        }
        validate_service_resource_limits(params)?;
        Ok(())
    }

    fn auto_generate_missing(&self, params: &mut HashMap<String, JsonValue>) -> Result<(), String> {
        if is_empty_value(params.get("host")) {
            params.insert(
                "host".to_string(),
                JsonValue::String("localhost".to_string()),
            );
        }
        if is_empty_value(params.get("port")) {
            if let Some(port) = find_available_port(6379) {
                params.insert("port".to_string(), JsonValue::String(port.to_string()));
            }
        }
        if is_empty_value(params.get("password")) {
            params.insert(
                "password".to_string(),
                JsonValue::String(generate_secure_password()),
            );
        }
        if is_empty_value(params.get("docker_image")) {
            params.insert(
                "docker_image".to_string(),
                JsonValue::String(DEFAULT_VALKEY_IMAGE.to_string()),
            );
        }
        Ok(())
    }

    fn validate_for_update(&self, updates: &HashMap<String, JsonValue>) -> Result<(), String> {
        for key in updates.keys() {
            if !self.updateable_keys().contains(&key.as_str()) {
                return Err(format!(
                    "Cannot update parameter '{}' for Valkey. Updateable parameters: {}",
                    key,
                    self.updateable_keys().join(", ")
                ));
            }
        }
        if let Some(val) = updates.get("docker_image") {
            let img = val
                .as_str()
                .ok_or_else(|| "Valkey docker_image must be a string".to_string())?;
            validate_managed_service_image("valkey", img)?;
            if parse_image_major_minor(img.trim()).is_none() {
                return Err(format!(
                    "Valkey docker_image '{img}' must specify an explicit numeric version tag \
                     (for example 'valkey/valkey:7.2', 'valkey/valkey:8.1', or 'valkey/valkey:9.2')."
                ));
            }
        }
        Ok(())
    }

    fn updateable_keys(&self) -> Vec<&'static str> {
        vec!["port", "docker_image"]
    }

    fn readonly_keys(&self) -> Vec<&'static str> {
        vec!["host", "password"]
    }

    fn merge_updates(
        &self,
        existing: &mut HashMap<String, JsonValue>,
        updates: HashMap<String, JsonValue>,
    ) -> Result<(), String> {
        self.validate_for_update(&updates)?;
        for (key, value) in updates {
            existing.insert(key, value);
        }
        Ok(())
    }

    fn get_schema(&self) -> Option<JsonValue> {
        ValkeyService::parameter_schema()
    }

    fn service_name(&self) -> &'static str {
        "Valkey"
    }
}

/// MySQL parameter strategy
pub struct MysqlParameterStrategy;

impl ParameterStrategy for MysqlParameterStrategy {
    fn validate_for_creation(&self, params: &HashMap<String, JsonValue>) -> Result<(), String> {
        reject_internal_only_keys(
            params,
            &["container_name", "server_tls_mode", "server_tls_material"],
        )?;
        reject_non_loopback_host(params)?;
        validate_optional_managed_image("mysql", params)?;
        for field in ["password", "root_password"] {
            if let Some(pwd) = params
                .get(field)
                .and_then(JsonValue::as_str)
                .filter(|s| !s.is_empty())
            {
                if pwd.len() < 8 || pwd.len() > 256 || pwd.chars().any(|c| c.is_control()) {
                    return Err(format!(
                        "MySQL {field} must be 8-256 printable characters"
                    ));
                }
            }
        }
        validate_service_resource_limits(params)?;
        Ok(())
    }

    fn auto_generate_missing(&self, params: &mut HashMap<String, JsonValue>) -> Result<(), String> {
        if is_empty_value(params.get("host")) {
            params.insert(
                "host".to_string(),
                JsonValue::String("localhost".to_string()),
            );
        }
        if is_empty_value(params.get("database")) {
            params.insert("database".to_string(), JsonValue::String("app".to_string()));
        }
        if is_empty_value(params.get("username")) {
            params.insert("username".to_string(), JsonValue::String("app".to_string()));
        }
        if is_empty_value(params.get("port")) {
            if let Some(port) = find_available_port(3306) {
                params.insert("port".to_string(), JsonValue::String(port.to_string()));
            }
        }
        if is_empty_value(params.get("password")) {
            params.insert(
                "password".to_string(),
                JsonValue::String(generate_secure_password()),
            );
        }
        if is_empty_value(params.get("root_password")) {
            params.insert(
                "root_password".to_string(),
                JsonValue::String(generate_secure_password()),
            );
        }
        if is_empty_value(params.get("docker_image")) {
            params.insert(
                "docker_image".to_string(),
                JsonValue::String(DEFAULT_MYSQL_IMAGE.to_string()),
            );
        }
        Ok(())
    }

    fn validate_for_update(&self, updates: &HashMap<String, JsonValue>) -> Result<(), String> {
        for key in updates.keys() {
            if !self.updateable_keys().contains(&key.as_str()) {
                return Err(format!(
                    "Cannot update parameter '{}' for MySQL. Updateable parameters: {}",
                    key,
                    self.updateable_keys().join(", ")
                ));
            }
        }
        validate_optional_managed_image("mysql", updates)?;
        Ok(())
    }

    fn updateable_keys(&self) -> Vec<&'static str> {
        vec!["port", "docker_image"]
    }

    fn readonly_keys(&self) -> Vec<&'static str> {
        vec!["host", "database", "username", "password", "root_password"]
    }

    fn merge_updates(
        &self,
        existing: &mut HashMap<String, JsonValue>,
        updates: HashMap<String, JsonValue>,
    ) -> Result<(), String> {
        self.validate_for_update(&updates)?;
        for (key, value) in updates {
            existing.insert(key, value);
        }
        Ok(())
    }

    fn get_schema(&self) -> Option<JsonValue> {
        MysqlService::parameter_schema()
    }

    fn service_name(&self) -> &'static str {
        "MySQL"
    }
}

/// WodenBase parameter strategy
pub struct WodenbaseParameterStrategy;

fn parse_wodenbase_bool_field(
    params: &HashMap<String, JsonValue>,
    key: &str,
) -> Result<bool, String> {
    match params.get(key) {
        None | Some(JsonValue::Null) => Ok(false),
        Some(JsonValue::Bool(b)) => Ok(*b),
        Some(other) => Err(format!("invalid '{key}': expected a boolean, got {other}")),
    }
}

fn validate_wodenbase_memory_env(params: &HashMap<String, JsonValue>) -> Result<(), String> {
    let resources: Option<ServiceResourceLimits> = match params.get("resources") {
        None | Some(JsonValue::Null) => None,
        Some(value) => Some(
            serde_json::from_value(value.clone())
                .map_err(|e| format!("invalid 'resources' block: {e}"))?,
        ),
    };
    let mut env_map = std::collections::BTreeMap::new();
    if let Some(JsonValue::Object(obj)) = params.get("env") {
        for (k, v) in obj {
            let s = match v {
                JsonValue::String(s) => s.clone(),
                JsonValue::Number(n) => n.to_string(),
                JsonValue::Bool(b) => b.to_string(),
                _ => continue,
            };
            env_map.insert(k.clone(), s);
        }
    }
    compute_wodenbase_runtime_tuning(resources.as_ref(), &env_map).map(|_| ())
}

fn allocate_wodenbase_rest_port(mysql_port: u16) -> Option<u16> {
    for base in [WODENBASE_REST_DEFAULT_PORT, WODENBASE_REST_DEFAULT_PORT + 1] {
        if let Some(port) = find_available_port(base) {
            if port != mysql_port {
                return Some(port);
            }
        }
    }
    None
}

const WODENBASE_RESERVED_USERNAMES: &[&str] = &[
    "root",
    "wc_ro",
    "wc_mcp",
    "wc_metrics",
    "mysql",
    "mysql.sys",
    "mysql.session",
    "mysql.infoschema",
];

fn reject_wodenbase_reserved_username(params: &HashMap<String, JsonValue>) -> Result<(), String> {
    if let Some(JsonValue::String(user)) = params.get("username") {
        let trimmed = user.trim();
        if WODENBASE_RESERVED_USERNAMES
            .iter()
            .any(|reserved| trimmed.eq_ignore_ascii_case(reserved))
        {
            return Err(format!(
                "invalid 'username' {:?}: reserved system or internal WodenBase account",
                user
            ));
        }
    }
    Ok(())
}

impl ParameterStrategy for WodenbaseParameterStrategy {
    fn validate_for_creation(&self, params: &HashMap<String, JsonValue>) -> Result<(), String> {
        reject_internal_only_keys(
            params,
            &[
                "container_name",
                "server_tls_mode",
                "server_tls_material",
                "rest_encrypt_key",
                "rest_api_key",
                "mcp_api_key",
                "rest_port",
            ],
        )?;
        reject_non_loopback_host(params)?;
        validate_optional_managed_image("wodenbase", params)?;
        reject_wodenbase_reserved_username(params)?;
        validate_mariadb_credentials(params)?;
        parse_wodenbase_bool_field(params, "enable_rest")?;
        parse_wodenbase_bool_field(params, "enable_mcp")?;
        validate_service_resource_limits(params)?;
        validate_wodenbase_memory_env(params)?;
        Ok(())
    }

    fn auto_generate_missing(&self, params: &mut HashMap<String, JsonValue>) -> Result<(), String> {
        if is_empty_value(params.get("host")) {
            params.insert(
                "host".to_string(),
                JsonValue::String("localhost".to_string()),
            );
        }
        if is_empty_value(params.get("database")) {
            params.insert("database".to_string(), JsonValue::String("app".to_string()));
        }
        if is_empty_value(params.get("username")) {
            params.insert("username".to_string(), JsonValue::String("app".to_string()));
        }
        if is_empty_value(params.get("port")) {
            if let Some(port) = find_available_port(WODENBASE_MYSQL_DEFAULT_PORT) {
                params.insert("port".to_string(), JsonValue::String(port.to_string()));
            }
        }
        let mysql_port = params
            .get("port")
            .and_then(JsonValue::as_str)
            .and_then(|p| p.parse::<u16>().ok())
            .unwrap_or(WODENBASE_MYSQL_DEFAULT_PORT);

        if is_empty_value(params.get("password")) {
            params.insert(
                "password".to_string(),
                JsonValue::String(generate_secure_password()),
            );
        }
        if is_empty_value(params.get("root_password")) {
            params.insert(
                "root_password".to_string(),
                JsonValue::String(generate_secure_password()),
            );
        }
        if is_empty_value(params.get("rest_encrypt_key")) {
            params.insert(
                "rest_encrypt_key".to_string(),
                JsonValue::String(generate_rest_encrypt_key()),
            );
        }
        if is_empty_value(params.get("docker_image")) {
            params.insert(
                "docker_image".to_string(),
                JsonValue::String(DEFAULT_WODENBASE_IMAGE.to_string()),
            );
        }
        let enable_rest = parse_wodenbase_bool_field(params, "enable_rest")?;
        let enable_mcp = parse_wodenbase_bool_field(params, "enable_mcp")?;
        params.insert("enable_rest".to_string(), JsonValue::Bool(enable_rest));
        params.insert("enable_mcp".to_string(), JsonValue::Bool(enable_mcp));

        // Allocate host port for 8739 ONLY when REST or MCP is enabled.
        if (enable_rest || enable_mcp) && is_empty_value(params.get("rest_port")) {
            if let Some(rest_port) = allocate_wodenbase_rest_port(mysql_port) {
                params.insert(
                    "rest_port".to_string(),
                    JsonValue::String(rest_port.to_string()),
                );
            }
        }
        Ok(())
    }

    fn validate_for_update(&self, updates: &HashMap<String, JsonValue>) -> Result<(), String> {
        for key in updates.keys() {
            if !self.updateable_keys().contains(&key.as_str()) {
                return Err(format!(
                    "Cannot update parameter '{}' for WodenBase. Read-only parameters: {}. Updateable parameters: {}",
                    key,
                    self.readonly_keys().join(", "),
                    self.updateable_keys().join(", ")
                ));
            }
        }
        validate_optional_managed_image("wodenbase", updates)?;
        if updates.contains_key("enable_rest") {
            parse_wodenbase_bool_field(updates, "enable_rest")?;
        }
        if updates.contains_key("enable_mcp") {
            parse_wodenbase_bool_field(updates, "enable_mcp")?;
        }
        Ok(())
    }

    fn updateable_keys(&self) -> Vec<&'static str> {
        vec!["port", "docker_image", "enable_rest", "enable_mcp"]
    }

    fn readonly_keys(&self) -> Vec<&'static str> {
        vec![
            "host",
            "database",
            "username",
            "password",
            "root_password",
            "rest_encrypt_key",
            "rest_api_key",
            "mcp_api_key",
            "rest_port",
        ]
    }

    fn merge_updates(
        &self,
        existing: &mut HashMap<String, JsonValue>,
        updates: HashMap<String, JsonValue>,
    ) -> Result<(), String> {
        self.validate_for_update(&updates)?;
        for (key, value) in updates {
            existing.insert(key, value);
        }
        let enable_rest = parse_wodenbase_bool_field(existing, "enable_rest")?;
        let enable_mcp = parse_wodenbase_bool_field(existing, "enable_mcp")?;
        let mysql_port = existing
            .get("port")
            .and_then(|v| {
                v.as_str()
                    .and_then(|s| s.parse::<u16>().ok())
                    .or_else(|| v.as_u64().and_then(|n| u16::try_from(n).ok()))
            })
            .unwrap_or(WODENBASE_MYSQL_DEFAULT_PORT);
        if (enable_rest || enable_mcp) && is_empty_value(existing.get("rest_port")) {
            let rest_port = allocate_wodenbase_rest_port(mysql_port).ok_or_else(|| {
                "No available loopback port found for WodenBase REST/MCP listener (8739)"
                    .to_string()
            })?;
            existing.insert(
                "rest_port".to_string(),
                JsonValue::String(rest_port.to_string()),
            );
        }
        if let Some(rp) = existing.get("rest_port").and_then(|v| {
            v.as_str()
                .and_then(|s| s.parse::<u16>().ok())
                .or_else(|| v.as_u64().and_then(|n| u16::try_from(n).ok()))
        }) {
            if rp == mysql_port {
                return Err(format!(
                    "WodenBase port ({mysql_port}) must differ from allocated rest_port ({rp})"
                ));
            }
        }
        Ok(())
    }

    fn get_schema(&self) -> Option<JsonValue> {
        WodenbaseService::parameter_schema()
    }

    fn service_name(&self) -> &'static str {
        "WodenBase"
    }
}

/// Helper: Get strategy for a service type
pub fn get_strategy(service_type: &str) -> Option<Box<dyn ParameterStrategy>> {
    match service_type {
        "mariadb" => Some(Box::new(MariaDbParameterStrategy)),
        "mysql" => Some(Box::new(MysqlParameterStrategy)),
        "postgres" => Some(Box::new(PostgresParameterStrategy)),
        "redis" => Some(Box::new(RedisParameterStrategy)),
        "valkey" => Some(Box::new(ValkeyParameterStrategy)),
        "mongodb" => Some(Box::new(MongodbParameterStrategy)),
        "wodenbase" => Some(Box::new(WodenbaseParameterStrategy)),
        // KV service uses Redis backend
        "kv" => Some(Box::new(RedisParameterStrategy)),
        _ => None,
    }
}

// ============= Helper Functions =============

use crate::externalsvc::port_util::find_available_port;

fn generate_secure_password() -> String {
    use rand::RngExt;
    let mut rng = rand::rng();
    // Charset must be both URL-safe (no `@`, `#`, `%`, `:`, `/`, `?`, `!`, `&`, `*`, `+`, `=`)
    // and accepted by `is_valid_pg_password` so auto-generated passwords can be interpolated
    // directly into standard PostgreSQL/Redis/MySQL DSN URLs without breaking Go/Node parsers.
    let charset: &[u8] =
        b"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-";
    (0..32)
        .map(|_| charset[rng.random_range(0..charset.len())] as char)
        .collect()
}

/// Strict repository + tag allowlist for managed database containers.
///
/// Prevents non-admin callers with `external_services:create/write` from
/// pulling and executing arbitrary attacker-controlled OCI images attached to
/// the internal `webcasa-app-network` with database volumes and credentials.
pub(crate) fn validate_managed_service_image(engine: &str, raw_image: &str) -> Result<(), String> {
    let image = raw_image.trim();
    if image.is_empty() || image.len() > 256 || image.chars().any(|c| c.is_whitespace() || c.is_control()) {
        return Err(format!("Invalid {engine} docker_image '{raw_image}'"));
    }

    let (repo_and_tag, digest_opt) = match image.split_once('@') {
        Some((before, digest)) => (before, Some(digest)),
        None => (image, None),
    };
    if let Some(digest) = digest_opt {
        let valid_digest = digest.starts_with("sha256:")
            && digest.len() == 71
            && digest[7..].chars().all(|c| c.is_ascii_hexdigit());
        if !valid_digest {
            return Err(format!(
                "Invalid SHA-256 digest in {engine} docker_image '{image}'"
            ));
        }
    }

    let (repo, tag) = match repo_and_tag.rsplit_once(':') {
        Some((r, t)) if !t.contains('/') => (r, Some(t)),
        _ => (repo_and_tag, None),
    };

    if let Some(t) = tag {
        let valid_tag = !t.is_empty()
            && t.len() <= 128
            && !t.starts_with('.')
            && !t.starts_with('-')
            && t.chars()
                .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'));
        if !valid_tag {
            return Err(format!("Invalid tag '{t}' in {engine} docker_image '{image}'"));
        }
    } else if digest_opt.is_none() {
        return Err(format!(
            "{engine} docker_image '{image}' must include an explicit tag or @sha256 digest"
        ));
    }

    let allowed_repos: &[&str] = match engine {
        "mariadb" => return validate_mariadb_image(image),
        // Reuse the engine's exact allowlist (+ operator-configured overrides)
        // so creation/update never accepts an image that PostgresService later rejects.
        "postgres" => {
            return crate::externalsvc::postgres::validate_postgres_docker_image(image)
                .map_err(|e| e.to_string())
        }
        "mysql" => &[
            "mysql",
            "docker.io/library/mysql",
            "ghcr.io/web-casa/mysql-walg",
        ],
        "wodenbase" => &["ghcr.io/web-casa/wodenbase"],
        "valkey" => &[
            "valkey/valkey",
            "docker.io/valkey/valkey",
            "ghcr.io/web-casa/valkey-walg",
        ],
        "redis" => &[
            "redis",
            "docker.io/library/redis",
            "ghcr.io/web-casa/redis-walg",
            "ghcr.io/gotempsh/redis-walg",
            "gotempsh/redis-walg",
        ],
        "mongodb" => &[
            "mongo",
            "docker.io/library/mongo",
            "ghcr.io/web-casa/mongodb-walg",
            "ghcr.io/gotempsh/mongodb-walg",
            "gotempsh/mongodb-walg",
        ],
        _ => return Err(format!("Unsupported managed image engine '{engine}'")),
    };

    if !allowed_repos.contains(&repo) {
        return Err(format!(
            "Docker image '{image}' is not in the allowed repository list for {engine} (allowed: {})",
            allowed_repos.join(", ")
        ));
    }

    Ok(())
}

/// Parse the `(major, minor)` numeric pair from an OCI Docker image tag
/// (e.g. `mysql:8.4`, `docker.io/library/mysql:9.7.1`, `valkey/valkey:9.2-alpine`,
/// `mysql:26.10@sha256:...`).
/// Returns `None` for non-numeric tags such as `latest` or `lts`.
fn parse_image_major_minor(image: &str) -> Option<(u32, u32)> {
    let without_digest = image.split_once('@').map(|(before, _)| before).unwrap_or(image);
    let (_, tag) = without_digest.rsplit_once(':')?;
    if tag.contains('/') {
        return None;
    }
    let mut parts = tag.split(['.', '-', '_']);
    let major = parts.next()?.parse::<u32>().ok()?;
    let minor = parts
        .next()
        .and_then(|p| p.parse::<u32>().ok())
        .unwrap_or(0);
    Some((major, minor))
}

/// Guard MySQL major upgrade ordering and fail closed on ambiguous or
/// downgrading targets:
/// - Identical image strings are allowed (no-op / re-check).
/// - Non-numeric tags (`latest`, `lts`) or digest-only refs (`mysql@sha256:...`)
///   are rejected unless matching `old_image` verbatim.
/// - Cross-major downgrades (`new_major < old_major`) are rejected.
/// - Direct `8.x` -> `26.x+` upgrades are rejected (must upgrade to `9.7` LTS first).
pub(crate) fn validate_mysql_upgrade_image(old_image: &str, new_image: &str) -> Result<(), String> {
    let old_trimmed = old_image.trim();
    let new_trimmed = new_image.trim();
    if old_trimmed == new_trimmed {
        return Ok(());
    }
    let Some((new_major, new_minor)) = parse_image_major_minor(new_trimmed) else {
        return Err(format!(
            "MySQL upgrade target '{new_trimmed}' does not specify an explicit numeric version tag \
             (for example 'mysql:8.4', 'mysql:9.7', or 'mysql:26.10'). Non-numeric tags such as \
             'latest'/'lts' and digest-only references cannot be verified for safe major upgrade ordering."
        ));
    };
    let Some((old_major, old_minor)) = parse_image_major_minor(old_trimmed) else {
        return Err(format!(
            "Current MySQL image '{old_trimmed}' does not specify an explicit numeric version tag; \
             cannot verify upgrade safety to '{new_trimmed}'."
        ));
    };
    if new_major < old_major {
        return Err(format!(
            "MySQL cannot downgrade from {old_major}.{old_minor} ('{old_trimmed}') to \
             {new_major}.{new_minor} ('{new_trimmed}')."
        ));
    }
    if old_major == 8 && new_major >= 26 {
        return Err(format!(
            "MySQL cannot upgrade directly from {old_major}.{old_minor} ('{old_trimmed}') to \
             {new_major}.{new_minor} ('{new_trimmed}'). Upgrade to MySQL 9.7 LTS first, verify \
             health, and then upgrade to {new_major}.{new_minor}."
        ));
    }
    Ok(())
}

/// Return whether a Valkey image tag parses to `(major, minor) >= (9, 2)`,
/// indicating support for forkless background snapshots.
pub fn valkey_supports_forkless(image: &str) -> bool {
    parse_image_major_minor(image.trim()).is_some_and(|version| version >= (9, 2))
}

/// Guard Valkey image upgrades:
/// - `new_image` must pass the Valkey managed image allowlist.
/// - `new_image` must specify an explicit numeric version tag (rejects
///   `latest`, `alpine`, and digest-only references even when unchanged).
/// - Mixed `tag@sha256:...` targets are allowed only as an identical no-op,
///   because a digest could point to a different version than its tag claims.
/// - When `old_image != new_image`, `old_image` must also parse to a numeric
///   `(major, minor)` pair (fail-closed otherwise) and `(major, minor)`
///   downgrades are rejected.
pub fn validate_valkey_upgrade_image(old_image: &str, new_image: &str) -> Result<(), String> {
    let old_trimmed = old_image.trim();
    let new_trimmed = new_image.trim();
    validate_managed_service_image("valkey", new_trimmed)?;
    let Some((new_major, new_minor)) = parse_image_major_minor(new_trimmed) else {
        return Err(format!(
            "Valkey upgrade target '{new_trimmed}' does not specify an explicit numeric version \
             tag (for example 'valkey/valkey:7.2', 'valkey/valkey:8.1', or 'valkey/valkey:9.2'). \
             Non-numeric tags such as 'latest'/'alpine' and digest-only references cannot be \
             verified against silent downgrades or major jumps."
        ));
    };
    if old_trimmed == new_trimmed {
        return Ok(());
    }
    if new_trimmed.contains('@') {
        return Err(format!(
            "Valkey upgrade target '{new_trimmed}' mixes a tag with an @sha256 digest; \
             only an identical no-op image reference is allowed when a digest is present."
        ));
    }
    let Some((old_major, old_minor)) = parse_image_major_minor(old_trimmed) else {
        return Err(format!(
            "Current Valkey image '{old_trimmed}' does not specify an explicit numeric version \
             tag; refusing automatic in-place switch to '{new_trimmed}'."
        ));
    };
    if (new_major, new_minor) < (old_major, old_minor) {
        return Err(format!(
            "Valkey cannot downgrade from {old_major}.{old_minor} ('{old_trimmed}') to \
             {new_major}.{new_minor} ('{new_trimmed}')."
        ));
    }
    Ok(())
}

/// Guard MariaDB image upgrades using the shared MariaDB engine validator.
pub fn validate_mariadb_upgrade_image(old_image: &str, new_image: &str) -> Result<(), String> {
    crate::externalsvc::mariadb::validate_mariadb_upgrade_image(old_image, new_image)
}

fn validate_optional_managed_image(
    engine: &str,
    params: &HashMap<String, JsonValue>,
) -> Result<(), String> {
    if let Some(val) = params.get("docker_image") {
        if let Some(img) = val.as_str().map(str::trim).filter(|s| !s.is_empty()) {
            validate_managed_service_image(engine, img)?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_managed_image_allowlist_blocks_arbitrary_images() {
        for (engine, good, bad) in [
            ("postgres", "gotempsh/postgres-walg:18-bookworm", "attacker/pg-evil:18"),
            ("postgres", "postgres:19", "evil/postgres:latest"),
            (
                "postgres",
                "ghcr.io/web-casa/postgres-walg:18-bookworm",
                "evil/postgres-walg:18-bookworm",
            ),
            (
                "postgres",
                "ghcr.io/web-casa/pgvector-walg:pg18",
                "evil/pgvector-walg:pg18",
            ),
            (
                "postgres",
                "gotempsh/postgres-walg:18-bookworm",
                "evil/postgres-walg:latest",
            ),
            ("mysql", "mysql:9.7", "attacker/mysql-evil:latest"),
            ("mysql", "ghcr.io/web-casa/mysql-walg:8.4", "evil/mysql-walg:8.4"),
            ("wodenbase", "ghcr.io/web-casa/wodenbase:1.1.5", "evil/wodenbase:1.1.5"),
            ("wodenbase", "ghcr.io/web-casa/wodenbase:1.1.4", "evil/wodenbase:1.1.4"),
            ("wodenbase", "ghcr.io/web-casa/wodenbase:1.1.3", "evil/wodenbase:1.1.3"),
            ("valkey", "valkey/valkey:9.2", "evil/valkey:latest"),
            (
                "valkey",
                "ghcr.io/web-casa/valkey-walg:8.1-trixie",
                "evil/valkey-walg:8.1-trixie",
            ),
            ("redis", "redis:8.12", "attacker/redis:latest"),
            (
                "redis",
                "ghcr.io/web-casa/redis-walg:8-trixie",
                "evil/redis-walg:8-trixie",
            ),
            ("mongodb", "mongo:8", "attacker/mongo:latest"),
            (
                "mongodb",
                "ghcr.io/web-casa/mongodb-walg:8.0",
                "evil/mongodb-walg:8.0",
            ),
        ] {
            assert!(
                validate_managed_service_image(engine, good).is_ok(),
                "{engine} should allow {good}"
            );
            assert!(
                validate_managed_service_image(engine, bad).is_err(),
                "{engine} must reject {bad}"
            );
        }

        // Verify PostgresParameterStrategy::validate_for_update blocks unallowlisted images
        // including repo-matching tags not present in ALLOWED_POSTGRES_DOCKER_IMAGES.
        for rejected in [
            "attacker/pg-evil:18",
            "postgres:16",
            "ghcr.io/web-casa/postgres-ha:18-bookworm-walg",
            "ghcr.io/gotempsh/postgres-walg:18-bookworm",
        ] {
            let bad_pg_update = HashMap::from([(
                "docker_image".to_string(),
                JsonValue::String(rejected.to_string()),
            )]);
            assert!(
                PostgresParameterStrategy
                    .validate_for_update(&bad_pg_update)
                    .is_err(),
                "PostgresParameterStrategy must reject {rejected} before DB persistence"
            );
        }
        let pg_schema = PostgresParameterStrategy.get_schema().unwrap();
        let advertised = pg_schema["properties"]["docker_image"]["default"]
            .as_str()
            .unwrap();
        assert_eq!(advertised, "ghcr.io/web-casa/postgres-walg:18-bookworm");
        assert!(PostgresParameterStrategy
            .validate_for_creation(&HashMap::from([(
                "docker_image".to_string(),
                JsonValue::String(advertised.to_string()),
            )]))
            .is_ok());
        let good_pg_update = HashMap::from([(
            "docker_image".to_string(),
            JsonValue::String("postgres:19".to_string()),
        )]);
        assert!(PostgresParameterStrategy
            .validate_for_update(&good_pg_update)
            .is_ok());

        // Verify PG version: "19" selects postgres:19 in auto_generate_missing
        let mut pg_params = HashMap::new();
        pg_params.insert("version".to_string(), JsonValue::String("19".to_string()));
        PostgresParameterStrategy
            .auto_generate_missing(&mut pg_params)
            .unwrap();
        assert_eq!(
            pg_params.get("docker_image").and_then(JsonValue::as_str),
            Some("postgres:19")
        );
    }

    #[test]
    fn test_mysql_upgrade_rejects_skipping_9_7_lts() {
        assert!(validate_mysql_upgrade_image("mysql:8.4", "mysql:26.10").is_err());
        assert!(
            validate_mysql_upgrade_image("docker.io/library/mysql:8.4.3", "mysql:26.10").is_err()
        );
        assert!(validate_mysql_upgrade_image("mysql:8.4", "mysql:9.7").is_ok());
        assert!(validate_mysql_upgrade_image("mysql:9.7", "mysql:26.10").is_ok());
        assert!(validate_mysql_upgrade_image("mysql:8.4", "mysql:8.4.4").is_ok());
        // Identical image strings remain allowed even without a numeric tag.
        assert!(validate_mysql_upgrade_image("mysql:lts", "mysql:lts").is_ok());
        assert!(
            validate_mysql_upgrade_image(
                "mysql@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
                "mysql@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
            )
            .is_ok()
        );
        // Non-numeric tags and digest-only targets fail closed.
        for bad_target in [
            "mysql:latest",
            "mysql:lts",
            "mysql@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        ] {
            assert!(
                validate_mysql_upgrade_image("mysql:8.4", bad_target).is_err(),
                "must reject {bad_target}"
            );
        }
        // Ambiguous current image also fails closed when switching tags.
        assert!(validate_mysql_upgrade_image("mysql:lts", "mysql:9.7").is_err());
        // Cross-major downgrades fail closed.
        assert!(validate_mysql_upgrade_image("mysql:9.7", "mysql:8.4").is_err());
        assert!(validate_mysql_upgrade_image("mysql:26.10", "mysql:9.7").is_err());
    }

    #[test]
    fn test_valkey_forkless_detection_and_upgrade_guard() {
        for supported in [
            "valkey/valkey:9.2",
            "valkey/valkey:9.2.2",
            "valkey/valkey:9.2-alpine",
            "docker.io/valkey/valkey:9.3",
            "valkey/valkey:10.0",
            "valkey/valkey:9.2.0@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        ] {
            assert!(
                valkey_supports_forkless(supported),
                "expected forkless support for {supported}"
            );
        }
        for unsupported in [
            "valkey/valkey:7.2",
            "valkey/valkey:8.1",
            "valkey/valkey:9.0",
            "valkey/valkey:9.1",
            "valkey/valkey:9-alpine",
            "valkey/valkey:latest",
            "valkey/valkey:alpine",
            "valkey/valkey@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        ] {
            assert!(
                !valkey_supports_forkless(unsupported),
                "did not expect forkless support for {unsupported}"
            );
        }

        // Valid upgrades and same-(major, minor) refreshes.
        assert!(validate_valkey_upgrade_image("valkey/valkey:7.2", "valkey/valkey:8.1").is_ok());
        assert!(validate_valkey_upgrade_image("valkey/valkey:8.1", "valkey/valkey:9.2").is_ok());
        assert!(validate_valkey_upgrade_image("valkey/valkey:9.2", "valkey/valkey:9.2").is_ok());
        assert!(validate_valkey_upgrade_image("valkey/valkey:9.2.1", "valkey/valkey:9.2.2").is_ok());
        let pinned_92 = "valkey/valkey:9.2.0@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
        assert!(validate_valkey_upgrade_image(pinned_92, pinned_92).is_ok());

        // Downgrades, ambiguous old/new images, mixed tag+digest switches, and unlisted targets are rejected.
        for (old, new) in [
            ("valkey/valkey:9.2", "valkey/valkey:8.1"),
            ("valkey/valkey:9.2", "valkey/valkey:7.2"),
            ("valkey/valkey:8.1", "valkey/valkey:7.2"),
            ("valkey/valkey:8.1", "valkey/valkey:latest"),
            ("valkey/valkey:8.1", "valkey/valkey:alpine"),
            (
                "valkey/valkey:8.1",
                "valkey/valkey@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
            ),
            ("valkey/valkey:8.1", pinned_92),
            ("valkey/valkey:latest", "valkey/valkey:latest"),
            ("valkey/valkey:latest", "valkey/valkey:8.1"),
            ("valkey/valkey:unknown", "valkey/valkey:8.1"),
            ("valkey/valkey:8.1", "evil/valkey:9.2"),
        ] {
            assert!(
                validate_valkey_upgrade_image(old, new).is_err(),
                "expected {old} -> {new} to be rejected"
            );
        }

        // validate_for_update must reject non-numeric docker_image tags.
        let latest_update = HashMap::from([(
            "docker_image".to_string(),
            JsonValue::String("valkey/valkey:latest".to_string()),
        )]);
        assert!(ValkeyParameterStrategy
            .validate_for_update(&latest_update)
            .is_err());
        let numeric_update = HashMap::from([(
            "docker_image".to_string(),
            JsonValue::String("valkey/valkey:9.2".to_string()),
        )]);
        assert!(ValkeyParameterStrategy
            .validate_for_update(&numeric_update)
            .is_ok());
    }

    #[test]
    fn test_mariadb_upgrade_guard_and_managed_allowlist() {
        assert!(validate_managed_service_image("mariadb", "mariadb:11.8").is_ok());
        assert!(validate_managed_service_image("mariadb", "mariadb:12.3").is_ok());
        assert!(validate_managed_service_image("mariadb", "mariadb:lts").is_ok());
        assert!(validate_managed_service_image("mariadb", "mariadb:10.6").is_err());

        assert!(validate_mariadb_upgrade_image("mariadb:11.4", "mariadb:11.8").is_ok());
        assert!(validate_mariadb_upgrade_image("mariadb:11.8", "mariadb:12.3").is_ok());
        assert!(validate_mariadb_upgrade_image("mariadb:11.8", "mariadb:11.8").is_ok());
        assert!(validate_mariadb_upgrade_image("mariadb:lts", "mariadb:lts").is_ok());
        assert!(validate_mariadb_upgrade_image("mariadb:lts", "mariadb:11.8").is_ok());
        assert!(validate_mariadb_upgrade_image("mariadb:lts", MARIADB_DEFAULT_IMAGE).is_ok());
        assert!(validate_mariadb_upgrade_image(MARIADB_DEFAULT_IMAGE, "mariadb:12.3").is_ok());

        for (old, new) in [
            ("mariadb:12.3", "mariadb:lts"),
            ("mariadb:11.4", "mariadb:lts"),
            ("mariadb:12.3", "mariadb:11.8"),
            ("mariadb:12.3", "mariadb:11.4"),
            ("mariadb:12.3", MARIADB_DEFAULT_IMAGE),
            ("mariadb:11.8", "mariadb:11.4"),
            ("mariadb:11.4", "mariadb:10.6"),
            (
                "ghcr.io/gotempsh/mariadb-walg@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
                "mariadb:11.4",
            ),
        ] {
            assert!(
                validate_mariadb_upgrade_image(old, new).is_err(),
                "expected MariaDB {old} -> {new} to be rejected"
            );
        }
    }

    #[test]
    fn test_mariadb_and_mysql_reject_client_supplied_server_tls_parameters() {
        for (name, strategy) in [
            ("mariadb", Box::new(MariaDbParameterStrategy) as Box<dyn ParameterStrategy>),
            ("mysql", Box::new(MysqlParameterStrategy) as Box<dyn ParameterStrategy>),
        ] {
            for key in ["server_tls_mode", "server_tls_material"] {
                let params = HashMap::from([
                    ("database".to_string(), JsonValue::String("app".into())),
                    ("username".to_string(), JsonValue::String("app".into())),
                    (key.to_string(), JsonValue::String("available".into())),
                ]);
                let err = strategy.validate_for_creation(&params).unwrap_err();
                assert!(err.contains(key), "{name} error missing {key}: {err}");
            }
        }
    }

    #[test]
    fn test_generated_password_is_url_safe() {
        for _ in 0..64 {
            let pw = generate_secure_password();
            assert_eq!(pw.len(), 32);
            assert!(
                pw.chars()
                    .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-'),
                "generated password must be URL-safe, got: {pw}"
            );
        }
    }

    #[test]
    fn test_postgres_readonly_parameters() {
        let strategy = PostgresParameterStrategy;
        assert!(strategy.readonly_keys().contains(&"database"));
        assert!(strategy.readonly_keys().contains(&"username"));
        assert!(strategy.readonly_keys().contains(&"password"));
        assert!(strategy.readonly_keys().contains(&"host"));
    }

    #[test]
    fn test_postgres_updateable_parameters() {
        let strategy = PostgresParameterStrategy;
        assert!(strategy.updateable_keys().contains(&"docker_image"));
        assert!(strategy.updateable_keys().contains(&"port"));
        assert!(strategy.updateable_keys().contains(&"max_connections"));
        assert!(strategy.updateable_keys().contains(&"ssl_mode"));
    }

    /// ADR 093: the TLS mode and certificate are injected by the control
    /// plane; a client can neither create nor update them as parameters, so
    /// they can never land in the stored parameter blob.
    #[test]
    fn test_postgres_rejects_client_supplied_server_tls_parameters() {
        let strategy = PostgresParameterStrategy;
        for key in ["server_tls_mode", "server_tls_material"] {
            let params = HashMap::from([
                ("database".to_string(), JsonValue::String("app".into())),
                ("username".to_string(), JsonValue::String("app".into())),
                (key.to_string(), JsonValue::String("available".into())),
            ]);
            let err = strategy.validate_for_creation(&params).unwrap_err();
            assert!(err.contains(key), "{err}");
            let updates = HashMap::from([(key.to_string(), JsonValue::String("off".into()))]);
            assert!(strategy.validate_for_update(&updates).is_err());
        }
    }

    /// The published schema documents `postgres` as the default database and
    /// username; creation without them must apply those defaults, not refuse.
    #[test]
    fn test_postgres_creation_applies_documented_database_and_username_defaults() {
        let strategy = PostgresParameterStrategy;
        for mut params in [
            HashMap::new(),
            HashMap::from([
                ("database".to_string(), JsonValue::String(String::new())),
                ("username".to_string(), JsonValue::Null),
            ]),
        ] {
            strategy
                .validate_for_creation(&params)
                .expect("database and username are optional at creation");
            strategy.auto_generate_missing(&mut params).unwrap();
            assert_eq!(params["database"], JsonValue::String("postgres".into()));
            assert_eq!(params["username"], JsonValue::String("postgres".into()));
        }
        let schema = strategy.get_schema().unwrap();
        assert_eq!(schema["required"], serde_json::json!([]));
        assert_eq!(schema["properties"]["database"]["default"], "postgres");
        assert_eq!(schema["properties"]["username"]["default"], "postgres");
    }

    #[test]
    fn test_postgres_creation_keeps_explicit_database_and_username() {
        let strategy = PostgresParameterStrategy;
        let mut params = HashMap::from([
            ("database".to_string(), JsonValue::String("app".into())),
            ("username".to_string(), JsonValue::String("app_user".into())),
        ]);
        strategy.validate_for_creation(&params).unwrap();
        strategy.auto_generate_missing(&mut params).unwrap();
        assert_eq!(params["database"], JsonValue::String("app".into()));
        assert_eq!(params["username"], JsonValue::String("app_user".into()));

        let bad = HashMap::from([("database".to_string(), JsonValue::String("a=b".into()))]);
        assert!(strategy.validate_for_creation(&bad).is_err());
    }

    #[test]
    fn test_postgres_rejects_readonly_update() {
        let strategy = PostgresParameterStrategy;
        let mut updates = HashMap::new();
        updates.insert(
            "username".to_string(),
            JsonValue::String("newuser".to_string()),
        );

        let result = strategy.validate_for_update(&updates);
        assert!(result.is_err());
        assert!(result
            .unwrap_err()
            .contains("Cannot update parameter 'username'"));
    }

    #[test]
    fn test_postgres_allows_updateable_parameters() {
        let strategy = PostgresParameterStrategy;
        let mut updates = HashMap::new();
        updates.insert(
            "docker_image".to_string(),
            JsonValue::String("gotempsh/postgres-walg:18-bookworm".to_string()),
        );
        updates.insert("port".to_string(), JsonValue::String("5433".to_string()));

        let result = strategy.validate_for_update(&updates);
        assert!(result.is_ok());
    }

    #[test]
    fn test_redis_readonly_password() {
        let strategy = RedisParameterStrategy;
        let mut updates = HashMap::new();
        updates.insert(
            "password".to_string(),
            JsonValue::String("newpass".to_string()),
        );

        let result = strategy.validate_for_update(&updates);
        assert!(result.is_err());
    }

    #[test]
    fn test_redis_updateable_docker_image() {
        let strategy = RedisParameterStrategy;
        let mut updates = HashMap::new();
        updates.insert(
            "docker_image".to_string(),
            JsonValue::String("gotempsh/redis-walg:8-bookworm".to_string()),
        );

        let result = strategy.validate_for_update(&updates);
        assert!(result.is_ok());
    }

    #[test]
    fn test_mariadb_generates_defaults() {
        let strategy = MariaDbParameterStrategy;
        let mut params = HashMap::new();
        let image = "ghcr.io/gotempsh/mariadb-walg@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
        params.insert(
            "docker_image".to_string(),
            JsonValue::String(image.to_string()),
        );

        strategy
            .validate_for_creation(&params)
            .expect("digest-pinned MariaDB image is accepted");
        strategy
            .auto_generate_missing(&mut params)
            .expect("defaults should generate");

        assert_eq!(
            params.get("database"),
            Some(&JsonValue::String("app".to_string()))
        );
        assert_eq!(
            params.get("username"),
            Some(&JsonValue::String("app".to_string()))
        );
        assert_eq!(
            params.get("docker_image"),
            Some(&JsonValue::String(image.to_string()))
        );
        assert_eq!(
            params.get("size_profile"),
            Some(&JsonValue::String("small".to_string()))
        );
        let resources: ServiceResourceLimits = serde_json::from_value(
            params
                .get("resources")
                .expect("MariaDB defaults should include resource limits")
                .clone(),
        )
        .expect("default MariaDB resources should deserialize");
        assert_eq!(resources.memory_mb, Some(512));
        assert_eq!(resources.memory_swap_mb, Some(768));
        assert_eq!(resources.nano_cpus, Some(750_000_000));
        assert!(params.get("password").and_then(|v| v.as_str()).is_some());
        assert!(params
            .get("root_password")
            .and_then(|v| v.as_str())
            .is_some());
    }

    #[test]
    fn test_mariadb_missing_image_defaults_instead_of_failing() {
        // A caller who names no image at all gets the pinned
        // MARIADB_DEFAULT_IMAGE from auto_generate_missing -- creation must
        // not require every caller to already know about WAL-G pinning.
        let strategy = MariaDbParameterStrategy;
        let mut params = HashMap::new();
        strategy
            .validate_for_creation(&params)
            .expect("missing image defers to auto_generate_missing, not an error");
        strategy
            .auto_generate_missing(&mut params)
            .expect("defaults should generate");
        assert_eq!(
            params.get("docker_image"),
            Some(&JsonValue::String(MARIADB_DEFAULT_IMAGE.to_string()))
        );
    }

    /// A client that fills in the schema's advertised default and sends it
    /// back, as the console and CLI do, is accepted: the default is pinned.
    #[test]
    fn test_mariadb_accepts_the_advertised_default_image() {
        let strategy = MariaDbParameterStrategy;
        let schema = strategy.get_schema().expect("a MariaDB schema");
        let advertised = schema["properties"]["docker_image"]["default"]
            .as_str()
            .expect("an advertised default image")
            .to_string();
        assert_eq!(advertised, MARIADB_DEFAULT_IMAGE);
        let params = HashMap::from([("docker_image".to_string(), JsonValue::String(advertised))]);
        strategy
            .validate_for_creation(&params)
            .expect("the advertised default must be accepted");
    }

    #[test]
    fn test_mariadb_rejects_explicit_mutable_image() {
        // A caller who *does* name an image is still held to the immutable
        // bar -- only our own known-safe default is exempt.
        let strategy = MariaDbParameterStrategy;
        let params = HashMap::from([(
            "docker_image".to_string(),
            JsonValue::String("ghcr.io/gotempsh/mariadb-walg:11.4".to_string()),
        )]);
        let mutable = strategy
            .validate_for_creation(&params)
            .expect_err("mutable image tag must fail closed");
        assert!(mutable.contains("must be immutable"));
    }

    #[test]
    fn test_mariadb_rejects_readonly_update() {
        let strategy = MariaDbParameterStrategy;
        let mut updates = HashMap::new();
        updates.insert(
            "root_password".to_string(),
            JsonValue::String("new-secure-password".to_string()),
        );

        let result = strategy.validate_for_update(&updates);
        assert!(result.is_err());
    }

    #[test]
    fn test_mariadb_rejects_invalid_size_profile() {
        let strategy = MariaDbParameterStrategy;
        let mut params = HashMap::new();
        params.insert(
            "size_profile".to_string(),
            JsonValue::String("oversized".to_string()),
        );

        let result = strategy.validate_for_creation(&params);
        assert!(result.is_err());
    }

    #[test]
    fn test_mongodb_updateable_docker_image() {
        let strategy = MongodbParameterStrategy;
        let mut updates = HashMap::new();
        updates.insert(
            "docker_image".to_string(),
            JsonValue::String("mongo:9.0".to_string()),
        );

        let result = strategy.validate_for_update(&updates);
        assert!(result.is_ok());
    }

    #[test]
    fn test_mongodb_validation_requires_database() {
        let strategy = MongodbParameterStrategy;
        let params = HashMap::new();

        let result = strategy.validate_for_creation(&params);
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("database"));
    }

    #[test]
    fn test_merge_updates_rejects_readonly() {
        let strategy = PostgresParameterStrategy;
        let mut existing = HashMap::new();
        existing.insert(
            "database".to_string(),
            JsonValue::String("mydb".to_string()),
        );
        existing.insert(
            "username".to_string(),
            JsonValue::String("user".to_string()),
        );

        let mut updates = HashMap::new();
        updates.insert(
            "username".to_string(),
            JsonValue::String("newuser".to_string()),
        );

        let result = strategy.merge_updates(&mut existing, updates);
        assert!(result.is_err());
    }

    #[test]
    fn test_merge_updates_allows_updateable() {
        let strategy = PostgresParameterStrategy;
        let mut existing = HashMap::new();
        existing.insert(
            "docker_image".to_string(),
            JsonValue::String("gotempsh/postgres-walg:17-bookworm".to_string()),
        );

        let mut updates = HashMap::new();
        updates.insert(
            "docker_image".to_string(),
            JsonValue::String("gotempsh/postgres-walg:18-bookworm".to_string()),
        );

        let result = strategy.merge_updates(&mut existing, updates);
        assert!(result.is_ok());
        assert_eq!(
            existing.get("docker_image").and_then(|v| v.as_str()),
            Some("gotempsh/postgres-walg:18-bookworm")
        );
    }

    // ─── credential validators ─────────────────────────────────────

    fn pg_params(user: &str, db: &str, password: Option<&str>) -> HashMap<String, JsonValue> {
        let mut p = HashMap::new();
        p.insert("username".to_string(), JsonValue::String(user.to_string()));
        p.insert("database".to_string(), JsonValue::String(db.to_string()));
        if let Some(pw) = password {
            p.insert("password".to_string(), JsonValue::String(pw.to_string()));
        }
        p
    }

    #[test]
    fn pg_identifier_accepts_normal_names() {
        for ok in ["postgres", "my_app", "Foo", "_underscore", "x", "a1b2c3"] {
            assert!(is_valid_pg_identifier(ok), "{ok} should be valid");
        }
    }

    #[test]
    fn pg_identifier_rejects_dangerous_chars() {
        for bad in [
            "",
            "1starts_with_digit",
            "has space",
            "has-dash",
            "has.dot",
            "has=equals", // libpq would parse as connstring
            "has;semi",
            "has'quote",
            "has\"quote",
            "drop table foo",
            "host=evil.com user=postgres",
        ] {
            assert!(!is_valid_pg_identifier(bad), "{bad:?} should be rejected");
        }
    }

    #[test]
    fn pg_identifier_rejects_too_long() {
        let too_long = "a".repeat(64);
        assert!(!is_valid_pg_identifier(&too_long));
        let just_right = "a".repeat(63);
        assert!(is_valid_pg_identifier(&just_right));
    }

    #[test]
    fn pg_password_accepts_strong_passwords() {
        for ok in [
            "p@ssw0rd!",
            "Tr0ub4dor&3",
            "correct horse battery staple",
            "AbCdEf123!@#%^&*()-+=[]{}|:,.<>/?~`",
            "πιοθβ", // unicode is fine
        ] {
            assert!(
                is_valid_pg_password(ok).is_ok(),
                "{ok:?} should be accepted, got {:?}",
                is_valid_pg_password(ok)
            );
        }
    }

    #[test]
    fn pg_password_rejects_sql_injection_payloads() {
        for bad in [
            "",
            "has'quote",
            "has\\backslash",
            "has\nnewline",
            "has\0null",
            "has$dollar",
            "'; DROP TABLE pg_authid; --",
            "x'; ALTER ROLE postgres SUPERUSER PASSWORD 'pwn'; --",
        ] {
            assert!(
                is_valid_pg_password(bad).is_err(),
                "{bad:?} should be rejected"
            );
        }
    }

    #[test]
    fn validate_credentials_accepts_clean_input() {
        let ok = pg_params("postgres", "myapp", Some("safe_password_123!"));
        assert!(validate_postgres_credentials(&ok).is_ok());
    }

    #[test]
    fn validate_credentials_rejects_libpq_redirect_in_database() {
        // psql -d "host=evil.com user=postgres" → libpq parses as connstring
        let bad = pg_params("postgres", "host=evil.com user=postgres", None);
        let err = validate_postgres_credentials(&bad).unwrap_err();
        assert!(err.contains("database"), "got: {err}");
    }

    #[test]
    fn validate_credentials_rejects_sql_injection_in_password() {
        let bad = pg_params(
            "postgres",
            "myapp",
            Some("x'; ALTER ROLE postgres SUPERUSER PASSWORD 'pwn'; --"),
        );
        let err = validate_postgres_credentials(&bad).unwrap_err();
        assert!(err.contains("password"), "got: {err}");
    }

    #[test]
    fn validate_credentials_rejects_quoted_username() {
        let bad = pg_params("evil\"user", "myapp", None);
        let err = validate_postgres_credentials(&bad).unwrap_err();
        assert!(err.contains("username"), "got: {err}");
    }

    #[test]
    fn postgres_strategy_full_creation_validation() {
        // End-to-end: validate_for_creation must fail on a bad password
        // even when database+username are otherwise fine.
        let strategy = PostgresParameterStrategy;
        let bad = pg_params("postgres", "myapp", Some("with'quote"));
        assert!(strategy.validate_for_creation(&bad).is_err());

        let ok = pg_params("postgres", "myapp", Some("strong_password_456!"));
        assert!(strategy.validate_for_creation(&ok).is_ok());
    }

    // ─── container_name IDOR guard ─────────────────────────────────────
    //
    // `container_name` is internal-only (set by `import_from_container()`).
    // A client including it in a create request could redirect every Docker
    // operation to an existing container — including a different tenant's,
    // since Docker names are global and predictable (`{service}-{slug}`).
    // These tests confirm that every strategy's `validate_for_creation`
    // rejects the field before anything is persisted.

    #[test]
    fn postgres_rejects_client_supplied_container_name() {
        let strategy = PostgresParameterStrategy;
        let mut params = HashMap::new();
        params.insert(
            "database".to_string(),
            JsonValue::String("mydb".to_string()),
        );
        params.insert(
            "username".to_string(),
            JsonValue::String("user".to_string()),
        );
        params.insert(
            "container_name".to_string(),
            JsonValue::String("postgres-victim-slug".to_string()),
        );
        let err = strategy.validate_for_creation(&params).unwrap_err();
        assert!(
            err.contains("container_name"),
            "error should mention 'container_name', got: {err}"
        );
    }

    #[test]
    fn mariadb_rejects_client_supplied_container_name() {
        let strategy = MariaDbParameterStrategy;
        let mut params = HashMap::new();
        params.insert(
            "container_name".to_string(),
            JsonValue::String("mariadb-victim-slug".to_string()),
        );
        let err = strategy.validate_for_creation(&params).unwrap_err();
        assert!(
            err.contains("container_name"),
            "error should mention 'container_name', got: {err}"
        );
    }

    #[test]
    fn redis_rejects_client_supplied_container_name() {
        let strategy = RedisParameterStrategy;
        let mut params = HashMap::new();
        params.insert(
            "container_name".to_string(),
            JsonValue::String("redis-victim-slug".to_string()),
        );
        let err = strategy.validate_for_creation(&params).unwrap_err();
        assert!(
            err.contains("container_name"),
            "error should mention 'container_name', got: {err}"
        );
    }

    #[test]
    fn managed_creation_accepts_loopback_host_and_rejects_remote_targets() {
        for host in ["localhost", "127.0.0.1", "::1", "[::1]"] {
            let parameters =
                HashMap::from([("host".to_string(), JsonValue::String(host.to_string()))]);
            assert!(reject_non_loopback_host(&parameters).is_ok());
        }

        let parameters = HashMap::from([(
            "host".to_string(),
            JsonValue::String("169.254.169.254".to_string()),
        )]);
        assert!(reject_non_loopback_host(&parameters).is_err());
    }

    #[test]
    fn mongodb_rejects_client_supplied_container_name() {
        let strategy = MongodbParameterStrategy;
        let mut params = HashMap::new();
        params.insert(
            "database".to_string(),
            JsonValue::String("mydb".to_string()),
        );
        params.insert(
            "username".to_string(),
            JsonValue::String("user".to_string()),
        );
        params.insert(
            "container_name".to_string(),
            JsonValue::String("mongodb-victim-slug".to_string()),
        );
        let err = strategy.validate_for_creation(&params).unwrap_err();
        assert!(
            err.contains("container_name"),
            "error should mention 'container_name', got: {err}"
        );
    }

    /// Regression: the UI and the parameter schema both promise users that
    /// leaving the password field empty triggers auto-generation. That only
    /// works if validation does not reject empty passwords — the
    /// auto-generator runs in `auto_generate_missing` AFTER
    /// `validate_for_creation`. An earlier bug returned 400 "password
    /// cannot be empty" before the generator could run.
    #[test]
    fn validate_credentials_accepts_empty_password_for_auto_generation() {
        let mut params = pg_params("postgres", "myapp", None);
        params.insert("password".into(), JsonValue::String(String::new()));
        assert!(
            validate_postgres_credentials(&params).is_ok(),
            "empty password must be allowed; the auto-generator fills it"
        );

        // The full strategy run must also accept empty and produce a non-empty
        // password after auto_generate_missing has run.
        let strategy = PostgresParameterStrategy;
        let mut full = pg_params("postgres", "myapp", None);
        full.insert("password".into(), JsonValue::String(String::new()));
        assert!(strategy.validate_for_creation(&full).is_ok());
        strategy.auto_generate_missing(&mut full).unwrap();
        let generated = full
            .get("password")
            .and_then(|v| v.as_str())
            .expect("password must be set after auto_generate_missing");
        assert!(
            !generated.is_empty(),
            "auto_generate_missing must fill an empty password"
        );
        assert!(
            is_valid_pg_password(generated).is_ok(),
            "auto-generated password must itself pass validation"
        );
    }

    /// Regression guard for the cross-tenant IDOR: a client-supplied
    /// `container_name` in a create request would make every subsequent Docker
    /// operation (start, exec, backup, restore) target that named container
    /// instead of creating a new one. Because Docker names are global and
    /// predictable (`mariadb-{slug}`), this lets a tenant redirect operations
    /// to a different tenant's live database container.
    ///
    /// The schema-level `#[schemars(skip)]` only hides the field from the UI
    /// form — it does NOT stop `serde_json::from_value` from deserialising a
    /// client-supplied value. `validate_for_creation` must reject it explicitly.
    #[test]
    fn test_mariadb_container_name_rejected_by_validate_for_creation() {
        let strategy = MariaDbParameterStrategy;
        let mut params = std::collections::HashMap::new();
        params.insert(
            "container_name".to_string(),
            serde_json::Value::String("mariadb-victim-slug".to_string()),
        );
        let result = ParameterStrategy::validate_for_creation(&strategy, &params);
        assert!(
            result.is_err(),
            "validate_for_creation must reject a client-supplied container_name"
        );
        let err = result.unwrap_err();
        assert!(
            err.contains("container_name"),
            "error message should mention 'container_name', got: {err}"
        );
    }

    /// Regression guard for the cross-tenant IDOR: a client-supplied
    /// `container_name` in a create request would make every subsequent Docker
    /// operation (start, exec, backup, restore) target that named container
    /// instead of creating a new one. Because Docker names are global and
    /// predictable (`postgres-{slug}`), this lets a tenant redirect operations
    /// to a different tenant's live database container.
    ///
    /// The schema-level `#[schemars(skip)]` only hides the field from the UI
    /// form — it does NOT stop `serde_json::from_value` from deserialising a
    /// client-supplied value. `validate_for_creation` must reject it explicitly.
    #[test]
    fn test_postgres_container_name_rejected_by_validate_for_creation() {
        let strategy = PostgresParameterStrategy;
        let mut params = std::collections::HashMap::new();
        params.insert(
            "database".to_string(),
            serde_json::Value::String("mydb".to_string()),
        );
        params.insert(
            "username".to_string(),
            serde_json::Value::String("myuser".to_string()),
        );
        params.insert(
            "container_name".to_string(),
            serde_json::Value::String("postgres-victim-slug".to_string()),
        );
        let result = ParameterStrategy::validate_for_creation(&strategy, &params);
        assert!(
            result.is_err(),
            "validate_for_creation must reject a client-supplied container_name"
        );
        let err = result.unwrap_err();
        assert!(
            err.contains("container_name"),
            "error message should mention 'container_name', got: {err}"
        );
    }

    #[test]
    fn wodenbase_strategy_generates_hex_master_key_and_rejects_internal_fields() {
        let strategy = WodenbaseParameterStrategy;
        let mut params = HashMap::new();
        strategy.validate_for_creation(&params).unwrap();
        strategy.auto_generate_missing(&mut params).unwrap();

        let key = params["rest_encrypt_key"].as_str().unwrap();
        assert!(key.starts_with("hex:") && key.len() == 68);
        assert!(crate::externalsvc::wodenbase::validate_rest_encrypt_key(key).is_ok());
        assert_eq!(params["enable_rest"], JsonValue::Bool(false));
        assert_eq!(params["enable_mcp"], JsonValue::Bool(false));
        assert!(
            !params.contains_key("rest_port"),
            "rest_port must not be allocated while REST and MCP are disabled"
        );

        for forbidden in [
            "container_name",
            "server_tls_mode",
            "server_tls_material",
            "rest_encrypt_key",
            "rest_api_key",
            "mcp_api_key",
            "rest_port",
        ] {
            let bad = HashMap::from([(forbidden.to_string(), JsonValue::String("x".into()))]);
            assert!(
                strategy.validate_for_creation(&bad).is_err(),
                "must reject client-supplied '{forbidden}'"
            );
            assert!(
                strategy.validate_for_update(&bad).is_err(),
                "must reject updating '{forbidden}'"
            );
        }

        // Memory ordering validation against container memory_mb.
        let bad_mem = HashMap::from([
            ("resources".to_string(), json!({ "memory_mb": 512 })),
            (
                "env".to_string(),
                json!({ "WB_MEMORY_TARGET": "600", "WB_MEMORY_LIMIT": "500" }),
            ),
        ]);
        assert!(strategy.validate_for_creation(&bad_mem).is_err());

        let bad_cap = HashMap::from([
            ("resources".to_string(), json!({ "memory_mb": 512 })),
            (
                "env".to_string(),
                json!({ "WB_MEMORY_TARGET": "256", "WB_MEMORY_LIMIT": "768" }),
            ),
        ]);
        assert!(strategy.validate_for_creation(&bad_cap).is_err());

        let ok_mem = HashMap::from([
            ("resources".to_string(), json!({ "memory_mb": 512 })),
            (
                "env".to_string(),
                json!({ "WB_MEMORY_TARGET": "256", "WB_MEMORY_LIMIT": "512" }),
            ),
        ]);
        assert!(strategy.validate_for_creation(&ok_mem).is_ok());

        // Toggling enable_rest on allocates a distinct rest_port.
        strategy
            .merge_updates(
                &mut params,
                HashMap::from([("enable_rest".to_string(), JsonValue::Bool(true))]),
            )
            .unwrap();
        let mysql_port = params["port"].as_str().unwrap();
        let rest_port = params["rest_port"].as_str().unwrap();
        assert_ne!(mysql_port, rest_port);
    }

    #[test]
    fn wodenbase_strategy_rejects_reserved_usernames_case_insensitively() {
        let strategy = WodenbaseParameterStrategy;
        for reserved in [
            "root",
            "ROOT",
            "wc_ro",
            "WC_RO",
            "wc_mcp",
            "Wc_Mcp",
            "wc_metrics",
            "Wc_Metrics",
            "mysql",
            "MYSQL",
            "mysql.sys",
            "mysql.session",
            "mysql.infoschema",
            "MYSQL.INFOSCHEMA",
        ] {
            let params = HashMap::from([(
                "username".to_string(),
                JsonValue::String(reserved.to_string()),
            )]);
            let err = strategy
                .validate_for_creation(&params)
                .expect_err(&format!("must reject reserved username '{reserved}'"));
            assert!(err.contains("reserved"), "{err}");
        }
        let ok = HashMap::from([("username".to_string(), JsonValue::String("app_user".into()))]);
        assert!(strategy.validate_for_creation(&ok).is_ok());
    }
}
