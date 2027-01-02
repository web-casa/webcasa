<div align="center">

# Web.Casa 2.0

**Single-binary self-hosted PaaS with an embedded Turso control plane, Pingora reverse proxy, agentless SSH multi-host deployments, and a built-in MCP AI Ops server.**

[简体中文](README.zh-CN.md) · [Website & Docs](https://v2.web.casa) · [Releases](https://github.com/web-casa/webcasa/releases) · [Issues](https://github.com/web-casa/webcasa/issues)

</div>

---

Web.Casa 2.0 ships as **one stripped Rust binary (`webcasa`)** with an embedded web console and an embedded **Turso** database — **no external PostgreSQL, ClickHouse, or TimescaleDB required** to run the control plane.

## Highlights

- **Single Binary, Zero External Control-Plane DB** — Runs on an embedded Turso database (`<data_dir>/data/webcasa.db`) with WAL persistence, designed to fit comfortably on a 1–2 vCPU / 2–4 GB VPS.
- **Pingora Reverse Proxy & Automatic HTTPS** — High-performance Rust edge proxy with zero-downtime route reloads, custom & wildcard domains, and automated Let's Encrypt TLS.
- **Full Bilingual Console (`en` / `zh-CN`) & Atelier Isometric UI** — Complete English and Simplified Chinese console experience (`Edition 01: Atelier Isometric` warm drafting-paper & cobalt-ink design system) with live switching, 100% self-hosted offline fonts & design tokens, an **Action Center** for cross-project approvals/incidents, deployment **Restore Plan & Pinning**, direct SSH deploy target selection, and offline `webcasa.json` auto-detection.
- **Git, Dockerfile & Docker Compose Deployments** — Deploy apps locally or across remote hosts, with preview environments, scoped `/run/secrets`, and one-click managed databases (PostgreSQL, MariaDB, MySQL, Redis, Valkey, MongoDB, WodenBase).
- **Agentless SSH Multi-Host Deployments** — Connect any Linux Docker host over standard SSH (zero remote agent installed):
  - Two-stage TOFU host-key pinning, SSRF protection, and AES-256-GCM encrypted credentials;
  - First-class single-container and pure-`image:` Docker Compose stack deployments with per-service `/run/secrets` isolation and control-plane instance namespacing;
  - Live in-browser **WebSocket PTY container terminal** (`russh` + `docker exec`) with concurrency & idle limits;
  - Independent 60s batched SSH container health monitor with **automatic dynamic port drift self-healing** into Pingora.
- **Built-in MCP AI Ops Server (`/mcp`)** — Connect Claude Code, Codex, Cursor, or any MCP client directly to your control plane:
  - **8 native tools**: `webcasa_ssh_list_servers`, `webcasa_ssh_inspect_server`, `webcasa_ssh_request_action`, `webcasa_memory_record`, `webcasa_memory_search`, `webcasa_project_diagnose`, `webcasa_verify_production`, and `webcasa_deploy_plan`;
  - Embedded Turso `F32_BLOB(384)` vector ops memory for semantic incident recall;
  - Strict project-scoped RBAC, automatic secret redaction, and **human-in-the-loop independent approval** for high-risk SSH actions (MCP API keys cannot self-approve).

---

## Quick Start

### 1. One-Click Linux Install (`Ubuntu 24.04+` / `Debian 13+`, `x86_64` & `aarch64`)

The installer downloads the release tarball, enforces fail-closed **SHA-256 verification** before extraction, installs `/usr/local/bin/webcasa`, bootstraps the first admin on a fresh data directory, starts `webcasa.service`, and waits for `/readyz` before succeeding.

- **Default `full` profile** requires a running local Docker daemon (supports local single-container + local Docker Compose + agentless SSH hosts).
- **Docker-free `control-plane` profile** requires no local Docker (manages remote Docker hosts over agentless SSH).

```bash
# Full profile (requires local Docker running; installs latest stable v2.0.0+)
curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/main/scripts/install.sh \
  | sudo bash

# Or Docker-free control-plane profile (agentless SSH management only)
curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/main/scripts/install.sh \
  | sudo WEBCASA_PROFILE=control-plane bash

# Optional: pin an explicit release tag (e.g. v2.0.3)
curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/main/scripts/install.sh \
  | sudo WEBCASA_VERSION=v2.0.3 bash
```

Optional environment variables:

- `WEBCASA_DATA_DIR` — Data directory (default: `/var/lib/webcasa`)
- `WEBCASA_PROFILE` — `full` (default) or `control-plane` (preserved automatically across upgrades)
- `WEBCASA_CONSOLE_ADDRESS` — Console listen address (default: `127.0.0.1:3000`, preserved across upgrades)
- `WEBCASA_ADMIN_EMAIL` & `WEBCASA_ADMIN_PASSWORD_FILE` — Optional first-boot admin credentials (`TEMPS_ADMIN_*` also accepted for legacy compatibility; otherwise the installer generates a strong one-time password on fresh install and prints it once)
- `WEBCASA_SHA256` — Pin an explicit SHA-256 digest instead of fetching `<asset>.sha256`

By default the admin console binds to **`127.0.0.1:3000`** so credentials are never sent over plaintext public HTTP. Open it locally over an SSH tunnel (or front it with HTTPS):

```bash
ssh -L 3000:127.0.0.1:3000 root@<your-server-ip>
# Then open http://127.0.0.1:3000
```

### 2. Multi-Arch Docker Image (`linux/amd64` & `linux/arm64`)

On a fresh empty volume, supply one-shot first-boot admin credentials (`WEBCASA_ADMIN_EMAIL` and a read-only `WEBCASA_ADMIN_PASSWORD_FILE` containing 8–128 chars with upper, lower, digit, and symbol). Remove the password file after first boot succeeds.

**Control-plane mode** (non-root UID 1000, zero Docker socket mount — supports remote agentless SSH single-container & Docker Compose deployments out of the box):

```bash
# Prepare a one-shot first-boot admin password file (change after signing in)
install -m 0444 /dev/null /tmp/webcasa-admin-password
printf '%s\n' 'ChangeMe!2026Strong' > /tmp/webcasa-admin-password

docker run -d --name webcasa --restart unless-stopped \
  -p 127.0.0.1:3000:3000 -p 8080:8080 \
  -v webcasa_data:/app/data \
  -v /tmp/webcasa-admin-password:/run/secrets/admin-password:ro \
  -e WEBCASA_ADMIN_EMAIL=admin@example.com \
  -e WEBCASA_ADMIN_PASSWORD_FILE=/run/secrets/admin-password \
  ghcr.io/web-casa/webcasa:v2.0.3
```

**Full mode** (with local Docker socket for single-container local workloads; note that the slim release image does not bundle the `docker`/`docker compose` CLI, so use the Linux binary install for local host Compose or use agentless SSH Compose):

```bash
docker run -d --name webcasa --restart unless-stopped \
  -p 127.0.0.1:3000:3000 -p 8080:8080 \
  -v webcasa_data:/app/data \
  -v /var/run/docker.sock:/var/run/docker.sock \
  --group-add "$(stat -c '%g' /var/run/docker.sock)" \
  -v /tmp/webcasa-admin-password:/run/secrets/admin-password:ro \
  -e WEBCASA_ADMIN_EMAIL=admin@example.com \
  -e WEBCASA_ADMIN_PASSWORD_FILE=/run/secrets/admin-password \
  ghcr.io/web-casa/webcasa:v2.0.3 \
  serve --profile full --console-address 0.0.0.0:3000 --address 0.0.0.0:8080 --data-dir /app/data
```

> To serve HTTPS directly from Pingora inside Docker (automatic Let's Encrypt TLS), also pass `--tls-address 0.0.0.0:8443` and map host ports `-p 80:8080 -p 443:8443` (or `-p 8443:8443` when terminating TLS behind another proxy).

---

## Architecture

| Layer | Technology |
| :--- | :--- |
| Control Plane & API | Rust (`axum`, `tokio`, `utoipa`) + embedded React console (`web/`) |
| Control-Plane Storage | Embedded **Turso** (`sea-orm` 2.x native Turso driver) + `F32_BLOB(384)` vectors |
| Edge Reverse Proxy | **Pingora** (HTTP/HTTPS, SNI/ACME, dynamic route table reloads) |
| Remote Execution | Pure-Rust **`russh`** (`crates/webcasa-ssh`) — zero remote agent |
| AI Operations | Built-in **MCP** server (`crates/webcasa-mcp`) with project RBAC & approval workflow |

---

## Building from Source

Requires Rust `1.101.0` (see `rust-toolchain.toml`), Bun `1.5.0`, and native build tools (`clang`, `cmake`, `libclang-dev`, `libssl-dev`, `protobuf-compiler`, `zlib1g-dev`):

```bash
# 1. Build embedded React console
cd web && bun install --frozen-lockfile && RSBUILD_OUTPUT_PATH=../crates/webcasa-cli/dist bun run build && cd ..

# 2. Build stripped webcasa binary
SKIP_WEB_BUILD=1 cargo build --release --bin webcasa --package webcasa-cli

# 3. Verify
./target/release/webcasa --version
```

---

## License & Attribution

Dual-licensed under **[MIT](LICENSE-MIT)** or **[Apache 2.0](LICENSE)**.

Web.Casa 2.0 builds on the open-source foundation of [Temps](https://temps.sh) and preserves all upstream copyright, license, and attribution notices. See [NOTICE](NOTICE) for details.
