// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Integration tests for host-independent remote Compose bundle rendering
//! (`ComposeExecutor::render_remote_bundle`).

use std::collections::HashMap;
use std::net::IpAddr;
use std::path::PathBuf;
use std::sync::Arc;

use webcasa_core::DockerHandle;
use webcasa_deployer::compose::{
    ComposeDeployRequest, ComposeExecutor, RemoteComposeLayout,
};

fn disabled_executor() -> ComposeExecutor {
    ComposeExecutor::new_with_handle(
        Arc::new(DockerHandle::disabled("test", "no docker daemon in unit test")),
        PathBuf::from("/tmp/control-plane-must-never-leak"),
    )
}

fn base_request(compose_content: &str) -> ComposeDeployRequest {
    ComposeDeployRequest {
        project_name: "temps-1-2".to_string(),
        compose_content: compose_content.to_string(),
        env_content: None,
        work_dir: PathBuf::from("/tmp/unused"),
        compose_path: Some("docker-compose.yml".to_string()),
        environment_vars: HashMap::new(),
        secrets: HashMap::new(),
        secret_compose_services: HashMap::new(),
        build_args: HashMap::new(),
        labels: HashMap::new(),
        repo_dir: None,
        compose_override: None,
        relaxed_capability_services: Vec::new(),
        unsandboxed_services: Vec::new(),
        ready_timeout: None,
        routed_services: Vec::new(),
        output_sink: None,
    }
}

fn sample_layout(bind_ip: IpAddr) -> RemoteComposeLayout {
    RemoteComposeLayout {
        remote_gen_dir: "/opt/webcasa-managed/compose/temps-1-2/generations/dep-9-nonce"
            .to_string(),
        remote_binds_dir: "/opt/webcasa-managed/compose/temps-1-2/binds".to_string(),
        remote_secrets_dir:
            "/opt/webcasa-managed/compose/temps-1-2/generations/dep-9-nonce/secrets".to_string(),
        published_bind_ip: bind_ip,
        inject_temps_network: false,
        allow_build_directives: false,
    }
}

#[test]
fn renders_remote_paths_scoped_secrets_and_skips_temps_network() {
    let executor = disabled_executor();
    let yaml = r#"
services:
  web:
    image: nginx:alpine
    ports:
      - "127.0.0.1:0:80"
  worker:
    image: alpine:3.20
    command: ["sleep", "3600"]
"#;
    let mut req = base_request(yaml);
    req.environment_vars
        .insert("APP_MODE".to_string(), "prod".to_string());
    req.secrets
        .insert("WEB_ONLY".to_string(), "super-secret-web".to_string());
    req.secrets
        .insert("SHARED_TOKEN".to_string(), "shared-val".to_string());
    req.secret_compose_services
        .insert("WEB_ONLY".to_string(), vec!["web".to_string()]);
    req.labels
        .insert("sh.temps.project_id".to_string(), "1".to_string());

    let layout = sample_layout("10.10.0.5".parse().expect("ip"));
    let bundle = executor
        .render_remote_bundle(&req, &layout)
        .expect("render bundle");

    for file in &bundle.files {
        let text = String::from_utf8_lossy(&file.contents);
        assert!(
            !text.contains("/tmp/control-plane-must-never-leak"),
            "control-plane path leaked into {}",
            file.relative_path
        );
        if file.relative_path.starts_with("secrets/") {
            assert_eq!(file.mode, 0o444, "secret {} must be container-readable inside 0700 gen dir", file.relative_path);
        } else {
            assert_eq!(file.mode, 0o600, "config {} must be 0600", file.relative_path);
        }
    }

    assert!(!bundle
        .compose_files
        .iter()
        .any(|f| f == "docker-compose.temps-network.yml"));
    assert_eq!(
        bundle.compose_files.last().map(String::as_str),
        Some("docker-compose.temps-secrets.yml")
    );

    let main_compose = bundle
        .files
        .iter()
        .find(|f| f.relative_path == "docker-compose.yml")
        .expect("main compose");
    assert!(String::from_utf8_lossy(&main_compose.contents).contains("10.10.0.5:0:80"));

    let env_override = bundle
        .files
        .iter()
        .find(|f| f.relative_path == "docker-compose.temps-env.yml")
        .expect("env override");
    assert!(String::from_utf8_lossy(&env_override.contents)
        .contains("/opt/webcasa-managed/compose/temps-1-2/generations/dep-9-nonce/.env.temps"));

    assert!(bundle
        .files
        .iter()
        .any(|f| f.relative_path == "secrets/web/WEB_ONLY"));
    assert!(bundle
        .files
        .iter()
        .any(|f| f.relative_path == "secrets/web/SHARED_TOKEN"));
    assert!(bundle
        .files
        .iter()
        .any(|f| f.relative_path == "secrets/worker/SHARED_TOKEN"));
    assert!(!bundle
        .files
        .iter()
        .any(|f| f.relative_path == "secrets/worker/WEB_ONLY"));
}

#[test]
fn rejects_build_directives_on_ssh_compose_targets() {
    let executor = disabled_executor();
    let yaml = r#"
services:
  web:
    build: .
    ports:
      - "127.0.0.1:0:80"
"#;
    let req = base_request(yaml);
    let layout = sample_layout("10.10.0.5".parse().expect("ip"));
    let err = executor
        .render_remote_bundle(&req, &layout)
        .expect_err("build: must be rejected");
    assert!(
        err.to_string().contains("pure `image:` services only"),
        "{err}"
    );
}

#[test]
fn plans_relative_bind_mounts_without_touching_control_plane_filesystem() {
    let executor = disabled_executor();
    let yaml = r#"
services:
  web:
    image: nginx:alpine
    volumes:
      - ./data:/var/lib/data
"#;
    let req = base_request(yaml);
    // Deliberately point remote_binds_dir at a non-existent root path that a
    // non-root control plane could never create locally.
    let mut layout = sample_layout("10.10.0.5".parse().expect("ip"));
    layout.remote_binds_dir = "/nonexistent-remote-root-must-not-be-created-locally/binds".to_string();

    let bundle = executor
        .render_remote_bundle(&req, &layout)
        .expect("planning relative bind mounts must not touch local filesystem");
    assert_eq!(bundle.persistent_bind_dirs.len(), 1);
    assert!(bundle.persistent_bind_dirs[0].starts_with(&layout.remote_binds_dir));
    assert!(!std::path::Path::new(&layout.remote_binds_dir).exists());
}
