<div align="center">

# Web.Casa 2.0

**单二进制自托管 PaaS：内置嵌入式 Turso 控制面、Pingora 反向代理、无 Agent SSH 多机部署与原生 MCP AI 运维闭环。**

[English](README.md) · [官网与文档](https://v2.web.casa/zh/) · [版本发布](https://github.com/web-casa/webcasa/releases) · [问题反馈](https://github.com/web-casa/webcasa/issues)

</div>

---

Web.Casa 2.0 编译为**单个精简 Rust 二进制（`webcasa`）**，内嵌 Web 控制台与嵌入式 **Turso** 数据库——运行控制面**无需额外部署 PostgreSQL、ClickHouse 或 TimescaleDB**。

## 核心特性

- **单二进制、零外部控制面数据库** — 控制面完全基于本地嵌入式 Turso（`<data_dir>/data/webcasa.db`）+ WAL 持久化，专为 1–2 vCPU / 2–4 GB 小内存 VPS 打造。
- **Pingora 高性能反代与自动 HTTPS** — Rust 原生边缘代理，支持路由零停机热重载、自定义域名/泛域名与 Let's Encrypt 自动签发续期。
- **全站中英双语控制台（`en` / `zh-CN`）与 Atelier Isometric 离线视觉体系** — 控制台采用与官网及帮助中心一脉相承的 `Edition 01: Atelier Isometric`（暖白绘图纸与钴墨工程制图美学），支持全量中英文无缝切换与 100% 本地离线字体，内置跨项目运维 **行动中心（Action Center）**、部署 **还原方案与版本固定（Restore Plan & Pinning）**、新建项目直选 SSH 部署目标与离线 `webcasa.json` 配置自动识别。
- **Git / Dockerfile / Docker Compose 部署与 7 大托管数据库（自托管 DBaaS）** — 支持本机或远端多环境发布、按服务隔离的 `/run/secrets`，以及一键拉起托管 PostgreSQL、MySQL、MariaDB、Redis、Valkey、MongoDB 与 WodenBase。
- **无 Agent SSH 多机部署** — 只要目标 Linux 主机装有 Docker 并开放 SSH，无需安装任何远端守护进程即可纳管：
  - 两阶段 TOFU 主机指纹锁定、SSRF 防护、凭据 AES-256-GCM 静态加密；
  - 原生支持单容器与纯 `image:` Docker Compose 栈部署、按服务隔离 `/run/secrets` 与控制面实例命名空间隔离；
  - 浏览器直连 **WebSocket PTY 交互式容器终端**（`russh` + `docker exec`），支持窗口自适应、并发上限与空闲超时回收；
  - 独立 60 秒批量 SSH 容器健康巡检，容器重启触发动态端口漂移时**自动修复并热重载 Pingora 路由**。
- **内置 MCP AI 运维服务（`/mcp`）** — 直接接入 Claude Code、Codex、Cursor 等 Coding Agent：
  - **8 个原生工具**：`webcasa_ssh_list_servers`、`webcasa_ssh_inspect_server`、`webcasa_ssh_request_action`、`webcasa_memory_record`、`webcasa_memory_search`、`webcasa_project_diagnose`、`webcasa_verify_production`、`webcasa_deploy_plan`；
  - 基于 Turso `F32_BLOB(384)` 向量存储的运维经验记忆，支持故障语义召回；
  - 严格项目级 RBAC、敏感信息自动脱敏，高危 SSH 操作强制**人工独立审批**（MCP API Key 禁止自批）。

---

## 快速开始

### 1. Linux 一键安装（`Ubuntu 24.04+` / `Debian 13+`，支持 `x86_64` & `aarch64`）

安装脚本会自动拉取发行包，在解压与以 root 执行前强制完成 **SHA-256 完整性校验（fail-closed）**，全新安装时自动初始化首个管理员账号，拉起 `webcasa.service` 并校验 `/readyz` 就绪后才返回成功。

- **默认 `full` 模式**：要求本机已安装并运行 Docker（支持本机容器、本机 Compose 及远端无 Agent SSH 主机）。
- **无 Docker `control-plane` 模式**：无需本机 Docker（纯控制面，通过无 Agent SSH 纳管远端 Docker 主机）。

```bash
# 完整模式（需本机已运行 Docker，默认安装最新稳定版 v2.0.0+）
curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/main/scripts/install.sh \
  | sudo bash

# 或纯控制面模式（无需本机 Docker，仅管理远端无 Agent SSH 主机）
curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/main/scripts/install.sh \
  | sudo WEBCASA_PROFILE=control-plane bash

# 如需锁定特定发行版本（例如 v2.0.3）
curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/main/scripts/install.sh \
  | sudo WEBCASA_VERSION=v2.0.3 bash
```

常用可选环境变量：

- `WEBCASA_DATA_DIR` — 数据目录（默认 `/var/lib/webcasa`）
- `WEBCASA_PROFILE` — `full`（默认）或 `control-plane`（升级时自动保留已有配置）
- `WEBCASA_CONSOLE_ADDRESS` — 控制台监听地址（默认 `127.0.0.1:3000`，升级时自动保留）
- `WEBCASA_ADMIN_EMAIL` & `WEBCASA_ADMIN_PASSWORD_FILE` — 可选首次启动管理员凭据（兼容旧版 `TEMPS_ADMIN_*`；未传时全新安装自动生成强随机密码并仅打印一次）
- `WEBCASA_SHA256` — 手动固定校验和，跳过在线下载 `.sha256` 文件

出于安全考虑，控制台默认仅监听 **`127.0.0.1:3000`**（避免公网明文 HTTP 传输管理员凭据）。建议通过 SSH 隧道或 HTTPS 反向代理访问：

```bash
ssh -L 3000:127.0.0.1:3000 root@<服务器IP>
# 然后在本地浏览器打开 http://127.0.0.1:3000
```

### 2. 多架构 Docker 镜像（`linux/amd64` & `linux/arm64`）

首次使用空数据卷启动时，需要提供一次性初始化管理员凭据（`WEBCASA_ADMIN_EMAIL` + 只读挂载的 `WEBCASA_ADMIN_PASSWORD_FILE`，密码须为 8–128 位且包含大小写字母、数字与特殊符号）；首次启动成功后可删除该临时密码文件。

**纯控制面模式**（非 root UID 1000，无需挂载 Docker Socket，开箱支持远端无 Agent SSH 单容器与 Docker Compose 部署）：

```bash
# 准备一次性首次启动管理员密码文件（登录后请立即修改）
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

**完整模式**（挂载本机 Docker Socket 运行本机单容器工作负载；注意精简发行镜像不含 `docker` / `docker compose` CLI，如需本机 Compose 部署请使用上方 Linux 二进制安装，或直接通过无 Agent SSH 部署远端 Compose）：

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

> 如需由容器内 Pingora 直接启用 HTTPS（Let's Encrypt 自动签发续期），请同时传入 `--tls-address 0.0.0.0:8443` 并映射宿主机端口 `-p 80:8080 -p 443:8443`（若前置已有反代，也可仅映射 `-p 8443:8443`）。

---

## 技术架构

| 层级 | 技术栈 |
| :--- | :--- |
| 控制面与 API | Rust（`axum` / `tokio` / `utoipa`）+ 内嵌 React 控制台（`web/`） |
| 控制面存储 | 嵌入式 **Turso**（`sea-orm` 2.x 原生 Turso 驱动）+ `F32_BLOB(384)` 向量记忆 |
| 边缘反向代理 | **Pingora**（HTTP/HTTPS、SNI/ACME、动态路由热重载） |
| 远端执行引擎 | 纯 Rust **`russh`**（`crates/webcasa-ssh`）——零远端 Agent |
| AI 运维闭环 | 内置 **MCP** 服务（`crates/webcasa-mcp`），含项目级权限隔离与人工审批流 |

---

## 从源码构建

需要 Rust `1.101.0`（见 `rust-toolchain.toml`）、Bun `1.5.0` 及基础编译依赖（`clang`、`cmake`、`libclang-dev`、`libssl-dev`、`protobuf-compiler`、`zlib1g-dev`）：

```bash
# 1. 构建内嵌前端资源
cd web && bun install --frozen-lockfile && RSBUILD_OUTPUT_PATH=../crates/webcasa-cli/dist bun run build && cd ..

# 2. 编译精简版 webcasa 二进制
SKIP_WEB_BUILD=1 cargo build --release --bin webcasa --package webcasa-cli

# 3. 验证版本
./target/release/webcasa --version
```

---

## 开源协议与署名

本项目采用 **[MIT](LICENSE-MIT)** 或 **[Apache 2.0](LICENSE)** 双协议开源。

Web.Casa 2.0 基于 [Temps](https://temps.sh) 开源项目演进而来，完整保留了全部上游版权、协议与署名声明，详见 [NOTICE](NOTICE)。
