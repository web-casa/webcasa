<div align="center">

# `@webcasa/cli`

**Official command-line interface & MCP client installer for the [Web.Casa 2.0](https://web.casa) self-hosted PaaS.**

[![npm version](https://img.shields.io/npm/v/@webcasa/cli.svg)](https://www.npmjs.com/package/@webcasa/cli)
[![license](https://img.shields.io/npm/l/@webcasa/cli.svg)](https://github.com/web-casa/webcasa/blob/v2/LICENSE-MIT)
[![Documentation](https://img.shields.io/badge/docs-web.casa-1B46C2)](https://web.casa/en/docs/)

</div>

---

`@webcasa/cli` lets developers and coding agents authenticate against any self-hosted **Web.Casa 2.0** instance, configure Model Context Protocol (`/mcp`) connections in one command, and manage projects, deployments, domains, environment secrets, backups, and runtime logs from the terminal.

## Quick Start

Run directly with `bunx` or `npx` (no global install required):

```bash
# Check CLI version
bunx @webcasa/cli --version

# Sign in to your self-hosted Web.Casa 2.0 instance (browser device approval)
bunx @webcasa/cli login https://console.example.com

# Verify active identity and context
bunx @webcasa/cli whoami
```

Or install globally (`webcasa` binary, with `temps` alias preserved for backward compatibility):

```bash
npm install -g @webcasa/cli
webcasa --help
```

---

## Connect an AI Coding Agent via MCP (`/mcp`)

Once **Settings → MCP Server** is enabled on your Web.Casa 2.0 control plane, configure your coding agent with a scoped API key in a single command:

```bash
# Supported clients: claude-code, claude-desktop, codex, cursor, vscode, windsurf, zed
bunx @webcasa/cli mcp add claude-code --url https://console.example.com

# Enable human-confirmed write tools (?write=1 -> webcasa_write + confirm_action)
bunx @webcasa/cli mcp add cursor --url https://console.example.com --write

# Inspect configured MCP connections
bunx @webcasa/cli mcp status --url https://console.example.com
```

You can also install the bundled agent skill for repository-wide CLI reference:

```bash
bunx skills add web-casa/webcasa --skill webcasa -g -y
```

---

## Common Operations

```bash
# List projects and inspect deployments
bunx @webcasa/cli projects list --json
bunx @webcasa/cli deployments status --project my-app --deployment-id 42 --json
bunx @webcasa/cli deployments logs --project my-app --deployment 42 --lines 500

# Tail live container runtime logs
bunx @webcasa/cli runtime-logs --project my-app --environment production --tail 200 --timestamps

# Manage multiple Web.Casa instances via named contexts
bunx @webcasa/cli context list
bunx @webcasa/cli --target-context prod-eu projects list
```

---

## Environment Variables

| Variable | Fallback | Description |
| :--- | :--- | :--- |
| `WEBCASA_API_URL` | `TEMPS_API_URL` | Target Web.Casa server URL (e.g. `https://console.example.com`) |
| `WEBCASA_API_KEY` | `TEMPS_API_KEY` | Scoped API key for non-interactive CI / headless usage |
| `WEBCASA_CONTEXT` | `TEMPS_CONTEXT` | Named CLI context from `~/.temps/config.json` to target |
| `NO_COLOR` | — | Disable ANSI colored output |

---

## Documentation & Support

- **Website**: [https://web.casa](https://web.casa)
- **Documentation**: [https://web.casa/en/docs/](https://web.casa/en/docs/) · [中文文档](https://web.casa/zh/docs/)
- **MCP Connection Guide**: [https://web.casa/en/docs/ai-mcp/connecting-clients/](https://web.casa/en/docs/ai-mcp/connecting-clients/)
- **Source & Issues**: [https://github.com/web-casa/webcasa](https://github.com/web-casa/webcasa)

## License

Dual-licensed under **[MIT](https://github.com/web-casa/webcasa/blob/v2/LICENSE-MIT)** or **[Apache-2.0](https://github.com/web-casa/webcasa/blob/v2/LICENSE)**.
