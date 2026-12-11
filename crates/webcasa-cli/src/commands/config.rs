// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Offline validation CLI for repository-level `webcasa.json` files:
//! `webcasa config validate [path] [--json]`.
//!
//! Performs zero network I/O, never fetches `$schema`, rejects symlinks and
//! files larger than 64 KiB, and reports coexisting build configuration files
//! (`autopack.json`, `nixpacks.toml`, etc.) in the same directory.

use std::path::{Path, PathBuf};

use clap::{Args, Subcommand};
use serde::Serialize;
use webcasa_core::{
    detect_config_conflicts, validate_webcasa_config_file, WebcasaConfig,
    CONFLICTING_BUILD_CONFIG_FILES, WEBCASA_CONFIG_FILENAME,
};

#[derive(Args, Debug)]
pub struct ConfigCommand {
    #[command(subcommand)]
    pub action: ConfigAction,
}

#[derive(Subcommand, Debug)]
pub enum ConfigAction {
    /// Validate a repository `webcasa.json` file completely offline (zero network I/O)
    Validate(ValidateConfigArgs),
}

#[derive(Args, Debug)]
pub struct ValidateConfigArgs {
    /// Path to `webcasa.json` (defaults to `./webcasa.json`)
    #[arg(default_value = WEBCASA_CONFIG_FILENAME)]
    pub path: PathBuf,

    /// Emit machine-readable JSON output
    #[arg(long)]
    pub json: bool,
}

#[derive(Debug, Serialize)]
pub struct ConfigValidationReport {
    pub valid: bool,
    pub path: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub config: Option<WebcasaConfig>,
    pub errors: Vec<String>,
    pub config_conflicts: Vec<String>,
}

/// Pure offline validation helper (shared by CLI execution and unit tests).
pub fn evaluate_config_file(path: &Path) -> ConfigValidationReport {
    let sibling_files = list_sibling_root_files(path);
    let config_conflicts = detect_config_conflicts(&sibling_files);

    match validate_webcasa_config_file(path) {
        Ok(config) => ConfigValidationReport {
            valid: true,
            path: path.display().to_string(),
            config: Some(config),
            errors: Vec::new(),
            config_conflicts,
        },
        Err(err) => ConfigValidationReport {
            valid: false,
            path: path.display().to_string(),
            config: None,
            errors: err.into_messages(),
            config_conflicts,
        },
    }
}

fn list_sibling_root_files(path: &Path) -> Vec<String> {
    let parent = path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or_else(|| Path::new("."));
    // Probe only the fixed set of known conflicting build configuration files
    // directly so validating a file inside a huge directory uses O(1) memory.
    CONFLICTING_BUILD_CONFIG_FILES
        .iter()
        .filter(|candidate| std::fs::symlink_metadata(parent.join(candidate)).is_ok())
        .map(|candidate| (*candidate).to_string())
        .collect()
}

impl ConfigCommand {
    pub fn execute(self) -> anyhow::Result<()> {
        match self.action {
            ConfigAction::Validate(args) => {
                let report = evaluate_config_file(&args.path);
                if args.json {
                    let rendered = serde_json::to_string_pretty(&report)?;
                    println!("{rendered}");
                } else if report.valid {
                    println!("OK: '{}' is a valid webcasa.json.", report.path);
                    if let Some(cfg) = &report.config {
                        if let Some(preset) = &cfg.preset {
                            println!("  preset: {preset}");
                        }
                        if let Some(port) = cfg.port {
                            println!("  port: {port}");
                        }
                        if let Some(out) = &cfg.output_directory {
                            println!("  output_directory: {out}");
                        }
                        if !cfg.env.is_empty() {
                            println!("  declared env vars: {}", cfg.env.len());
                        }
                    }
                    if !report.config_conflicts.is_empty() {
                        println!(
                            "  note: coexisting build config files detected ({}). Confirmed UI settings take precedence over repository files.",
                            report.config_conflicts.join(", ")
                        );
                    }
                } else {
                    eprintln!("INVALID: '{}' failed validation:", report.path);
                    for err in &report.errors {
                        eprintln!("  - {err}");
                    }
                }

                if report.valid {
                    Ok(())
                } else {
                    anyhow::bail!(
                        "webcasa.json validation failed with {} error(s)",
                        report.errors.len()
                    )
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn offline_validate_accepts_valid_config_and_reports_sibling_conflicts() {
        let dir = tempfile::tempdir().expect("tempdir");
        let cfg_path = dir.path().join("webcasa.json");
        std::fs::write(
            &cfg_path,
            br#"{
                "$schema": "https://nonexistent.invalid/webcasa.schema.json",
                "preset": "vite",
                "build_command": "bun run build",
                "output_directory": "dist",
                "port": 4173,
                "healthcheck_path": "/healthz",
                "env": [{ "key": "API_BASE_URL", "required": true }]
            }"#,
        )
        .expect("write webcasa.json");
        std::fs::write(dir.path().join("nixpacks.toml"), b"[phases.build]\n")
            .expect("write nixpacks.toml");
        std::fs::write(dir.path().join("autopack.json"), b"{}").expect("write autopack.json");

        let report = evaluate_config_file(&cfg_path);
        assert!(report.valid, "expected valid config: {:?}", report.errors);
        assert_eq!(report.config_conflicts, vec!["autopack.json", "nixpacks.toml"]);
        assert_eq!(
            report.config.as_ref().and_then(|c| c.port),
            Some(4173)
        );
    }

    #[test]
    fn offline_validate_rejects_env_default_values_and_path_traversal() {
        let dir = tempfile::tempdir().expect("tempdir");
        let cfg_path = dir.path().join("webcasa.json");
        std::fs::write(
            &cfg_path,
            br#"{
                "output_directory": "../secrets",
                "env": [{ "key": "DB_PASS", "default": "plaintext-secret" }]
            }"#,
        )
        .expect("write bad webcasa.json");

        let report = evaluate_config_file(&cfg_path);
        assert!(!report.valid);
        assert!(!report.errors.is_empty());
    }

    #[cfg(unix)]
    #[test]
    fn offline_validate_rejects_symlink_config() {
        let dir = tempfile::tempdir().expect("tempdir");
        let real = dir.path().join("real.json");
        let link = dir.path().join("webcasa.json");
        std::fs::write(&real, br#"{"port": 3000}"#).expect("write real");
        std::os::unix::fs::symlink(&real, &link).expect("symlink");

        let report = evaluate_config_file(&link);
        assert!(!report.valid);
        assert!(report
            .errors
            .iter()
            .any(|e| e.contains("symbolic links and non-regular files")));
    }
}
