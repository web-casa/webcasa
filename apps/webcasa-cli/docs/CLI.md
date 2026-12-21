# Web.Casa CLI Reference

> Auto-generated documentation for the Web.Casa CLI.
>
> Generated on: 2026-12-21

## Installation

```bash
bunx @webcasa/cli [command]
```

## Authentication

Before using most commands, you need to authenticate:

```bash
# Login with API key
bunx @webcasa/cli login

# Or configure with wizard
bunx @webcasa/cli configure
```

## Global Options

| Flag | Description |
|------|-------------|
| `-v, --version` | Display version number |
| `--no-color` | Disable colored output |
| `--debug` | Enable debug output |
| `-h, --help` | Display help for command |

## Commands

## `login [url]`

Authenticate with a Web.Casa server. Opens the browser for interactive logins; use --no-wait then --resume when a person approves but the caller cannot keep a command open, and --api-key for headless / CI.

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-k, --api-key <key>` | Use a pre-minted API key (Settings → API Keys) instead of opening the browser. Required for headless / CI. | - | No |
| `--context <name>` | Save the credentials under this context name (defaults to URL host) | - | No |
| `--no-wait` | Print the browser approval link and exit instead of waiting for it. For agents and scripts whose shell returns output only when a command exits; finish with --resume. | - | No |
| `--resume` | Finish a sign-in started with --no-wait: wait for the browser approval, then save the credentials. Exits with code 2 if it is not approved yet; run it again. | - | No |
| `--wait-secs <seconds>` | With --resume: how long to wait for the approval before exiting with code 2 (default: 90) | - | No |
| `--debug` | Print every request/response (URL, status, headers, raw body) to stderr. Also enabled via WEBCASA_DEBUG=1 (or TEMPS_DEBUG=1). | - | No |
| `--api-key-file <path>` | Read the API key from a file (- reads stdin) instead of --api-key | - | No |
| `--api-key-stdin` | Read the API key from stdin instead of --api-key | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

## `logout`

Revoke the active context's API key on the server and forget it locally

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--context <name>` | Log out of a specific context (defaults to active) | - | No |
| `--local-only` | Skip server-side revocation; only clear local credentials | - | No |

## `whoami`

Display current authenticated user and active context

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output as JSON | - | No |

## `context`

Manage CLI contexts (one set of credentials per Web.Casa server)

**Subcommands:**

- `list` (`ls`) - List all configured contexts
- `use` (`switch`) - Switch the active context
- `remove` (`rm`) - Remove a context (does NOT revoke the key on the server)
- `rename` - Rename a context
- `current` - Print the active context name

### `context list` (alias: `ls`)

List all configured contexts

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `context use <name>` (alias: `switch`)

Switch the active context

### `context remove <name>` (alias: `rm`)

Remove a context (does NOT revoke the key on the server)

### `context rename <old-name> <new-name>`

Rename a context

### `context current`

Print the active context name

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format with full details | - | No |

## `configure`

Configure CLI settings (AWS-style wizard)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--api-url <url>` | API URL | - | No |
| `--api-token <token>` | API token for authentication | - | No |
| `--output-format <format>` | Output format (table, json, minimal) | - | No |
| `--enable-colors` | Enable colored output in config | - | No |
| `--disable-colors` | Disable colored output in config | - | No |
| `-i, --interactive` | Force interactive mode even in non-TTY | - | No |
| `-y, --no-interactive` | Non-interactive mode (uses defaults for unspecified options) | - | No |
| `--api-token-file <path>` | Read the API token from a file (- reads stdin) instead of --api-token | - | No |
| `--api-token-stdin` | Read the API token from stdin instead of --api-token | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

**Subcommands:**

- `get` - Get a configuration value
- `set` - Set a configuration value
- `list` - List all configuration values
- `show` - Show current configuration and authentication status
- `reset` - Reset configuration to defaults

### `configure get <key>`

Get a configuration value

### `configure set <key> <value>`

Set a configuration value

### `configure list`

List all configuration values

### `configure show`

Show current configuration and authentication status

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `configure reset`

Reset configuration to defaults

## `projects` (alias: `project`, `p`)

Manage services: each one deployable app (the console calls these Services). To group services that ship together into a Project, as the console calls it, use `project-groups`.

**Subcommands:**

- `secrets` - Manage project secrets — mounted into the deployed container as files at /run/secrets/<KEY>, not environment variables. Distinct from `webcasa secrets` (agent/MCP-sandbox-scoped).
- `list` (`ls`) - List all services
- `create` (`new`) - Create a new service (git-based or manual deployment); add it to a project with `project-groups add`
- `cloudflare-capability` (`delivery-capability`) - Show whether Cloudflare/Bunny delivery is ready and which one new services get by default
- `show` (`get`) - Show service details, including the project (group) it belongs to
- `group` - Show which project (group of services) a service belongs to
- `update` (`edit`) - Update service name and description
- `settings` - Update service settings (name, slug, attack mode, preview environments, vulnerability scanning, image retention)
- `git` - Update git repository settings
- `source` - Show or change how a service is deployed (primary source, and whether it also accepts `drop` uploads)
- `hosting` - Show or set whether Web.Casa runs the app (hosted) or it runs elsewhere (external, labelled External and never deployed)
- `container-security` - Show or change which Linux capabilities the project's deployment containers get back (only NET_BIND_SERVICE can be allowed; Compose services and microVMs are not affected)
- `identical-builds` - Show or change what the project's builds do when an identical build (same repository, commit, build path and build-time values) is already running: build in parallel, queue, or build once and share the image
- `config` - Update deployment configuration (resources, replicas)
- `delete` (`rm`) - Delete a service
- `create-from-template` - Create a new project from a template
- `get-statistics` - Get project statistics
- `get-compose-security` - Get compose security
- `update-compose-security` - Update compose security
- `update-automatic-deploy` - Update automatic deployment setting for a project
- `get-resolved-environment-variables` - Resolved env vars for a project (manual + integration-sourced, merged)
- `get-resolved-environment-variable-value` - Reveal the plaintext value of a resolved environment variable
- `get-environment-variable` - Get one environment variable of a project by its ID
- `dismiss-environment-variable-secret-suggestion` - Dismiss the "store as secret" suggestion for a regular variable
- `get-environment` - Get a specific environment by ID or slug
- `get-environment-domains` - Get all environment domains for a specific environment
- `add-environment-domain` - Add a new environment domain
- `delete-environment-domain` - Delete an environment domain
- `update-environment-subdomain` - Rename the auto-managed subdomain for an environment
- `teardown-environment` - Teardown an environment and all its active deployments
- `reinstall-github-webhook` - Install or reinstall the GitHub repository webhook for a project
- `reinstall-gitlab-webhook` - Reinstall the GitLab webhook for a project
- `get-ingest-setup` - Get where this project's apps send telemetry
- `update-service-template-runtime` - Update service template runtime
- `get-service-template` - Return the immutable service-template release applied to a project together with catalog drift, missing..
- `upgrade-service-template` - Upgrade project service template

### `projects secrets`

Manage project secrets — mounted into the deployed container as files at /run/secrets/<KEY>, not environment variables. Distinct from `webcasa secrets` (agent/MCP-sandbox-scoped).

**Subcommands:**

- `get` - Show one project secret's metadata (the value is never returned)
- `list` (`ls`) - List secrets for a project (values are never returned)
- `create` (`add`) - Create a project secret (mounted at /run/secrets/<KEY> on the next deployment). Read the value with --value-file or --value-stdin to keep it out of shell history
- `update` - Update a project secret (a redeploy is required for running containers to pick it up)
- `delete` (`rm`) - Delete a project secret

#### `projects secrets get <secret-id>`

Show one project secret's metadata (the value is never returned)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `projects secrets list` (alias: `ls`)

List secrets for a project (values are never returned)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-e, --environment <name>` | Filter to one environment | - | No |
| `--page <n>` | Page number (default: 1) | - | No |
| `--page-size <n>` | Items per page (default: 20, max: 100) | - | No |
| `--json` | Output in JSON format | - | No |

#### `projects secrets create` (alias: `add`)

Create a project secret (mounted at /run/secrets/<KEY> on the next deployment). Read the value with --value-file or --value-stdin to keep it out of shell history

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-k, --key <key>` | Secret key — becomes the filename at /run/secrets/<KEY>. Letters, digits, underscore; must start with a letter or underscore. | - | Yes |
| `-v, --value <value>` | Secret value on the command line (<=1 MiB; visible in shell history and `ps`). `-v @path` reading a file is deprecated: use --value-file | - | No |
| `-e, --environment <name>` | Scope to one environment (repeatable; default: all) | `` | No |
| `-s, --service <name>` | Docker Compose service allowed to read this secret (repeatable; default: every service). Ignored for non-Compose projects, which deploy a single container. | `` | No |
| `--include-in-preview` | Also mount this secret in preview environments | - | No |
| `--value-file <path>` | Read the secret value (<=1 MiB) from a file, byte-for-byte (- reads stdin). Keeps it out of shell history | - | No |
| `--value-stdin` | Read the secret value (<=1 MiB) from stdin, e.g. piped from a secret manager | - | No |
| `--literal` | Send a -v value that starts with @ as is, instead of reading it as a file path (deprecated form) | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

#### `projects secrets update`

Update a project secret (a redeploy is required for running containers to pick it up)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-k, --key <key>` | Key of the secret to update | - | Yes |
| `-v, --value <value>` | New value on the command line (<=1 MiB; visible in shell history). `-v @path` is deprecated: use --value-file. Give no value source to keep the existing value. | - | No |
| `-e, --environment <name>` | Replace environment scoping (repeatable) | `` | No |
| `-s, --service <name>` | Replace the Docker Compose service scope (repeatable). Pass none to keep the current scope; use --all-services to widen it back to every service. | `` | No |
| `--all-services` | Deliver to every Compose service, clearing any per-service scope | - | No |
| `--include-in-preview` | Include in preview environments | - | No |
| `--no-include-in-preview` | Exclude from preview environments | - | No |
| `--value-file <path>` | Read the new secret value (<=1 MiB) from a file, byte-for-byte (- reads stdin). Keeps it out of shell history | - | No |
| `--value-stdin` | Read the new secret value (<=1 MiB) from stdin, e.g. piped from a secret manager | - | No |
| `--literal` | Send a -v value that starts with @ as is, instead of reading it as a file path (deprecated form) | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

#### `projects secrets delete <key>` (alias: `rm`)

Delete a project secret

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation (alias for --force) | - | No |

### `projects list` (alias: `ls`)

List all services

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |
| `--page <n>` | Page number | - | No |
| `--per-page <n>` | Items per page | - | No |
| `--group <id>` | Only services in this project group (its numeric ID) | - | No |
| `--ungrouped` | Only services in no project group | - | No |

### `projects create` (alias: `new`)

Create a new service (git-based or manual deployment); add it to a project with `project-groups add`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | Service name | - | No |
| `-d, --description <description>` | Service description | - | No |
| `--repo <repository>` | Repository in owner/name format (nested groups supported: group/subgroup/name) | - | No |
| `--branch <branch>` | Git branch | - | No |
| `--directory <directory>` | Root directory (relative to repo) | - | No |
| `--preset <preset>` | Build preset (e.g., nextjs, nodejs, static, docker) | - | No |
| `--connection <id>` | Git connection ID | - | No |
| `--manual` | Create a manual (non-git) service - deploy via Docker image or static files | - | No |
| `--source-type <type>` | Manual deployment method: manual (flexible), docker_image, or static_files | - | No |
| `--image <image>` | Docker image for the first deployment (manual mode) | - | No |
| `--port <port>` | Application/container port (manual mode, default: 3000) | - | No |
| `--external` | The app runs elsewhere (Vercel, Netlify, a VPS): Web.Casa only receives its telemetry and never deploys it (needs --name with --yes) | - | No |
| `--delivery-provider <provider>` | Delivery provider for the new service: none, cloudflare or bunny (default: instance setting; see `projects cloudflare-capability`) | - | No |
| `-y, --yes` | Skip optional prompts (services, env vars, set-default) | - | No |
| `--cloudflare-enabled` | Serve through Cloudflare (overrides the instance default) | - | No |
| `--no-cloudflare-enabled` | Set cloudflare_enabled to false | - | No |
| `--custom-domain <value>` | Custom domain to attach to the production environment | - | No |
| `--expected-slug <value>` | Fail unless the project gets exactly this URL slug | - | No |
| `--is-on-demand` | Start containers on the first request and stop them when idle | - | No |
| `--no-is-on-demand` | Set is_on_demand to false | - | No |
| `--is-public-repo` | The repository is public (cloned without a git connection) | - | No |
| `--no-is-public-repo` | Set is_public_repo to false | - | No |
| `--is-web-app` | The app serves HTTP (false for a worker with no port) | - | No |
| `--no-is-web-app` | Set is_web_app to false | - | No |
| `--managed-services <json>` | Managed services to create with the project and link to it; on a failure what was created is removed, and an error names anything that could not be, e.g. [{"name":"shop-db","service_type":"postgres","env_aliases":{"DATABASE_URL":"POSTGRES_URL"}}] (JSON) | - | No |
| `--performance-metrics-enabled` | Collect web performance metrics | - | No |
| `--no-performance-metrics-enabled` | Set performance_metrics_enabled to false | - | No |
| `--storage-service-env-aliases <json>` | Variable aliases per linked storage service, keyed by service id: app name to injected name, e.g. {"12":{"DATABASE_URL":"POSTGRES_URL"}} (JSON) | - | No |
| `--use-default-wildcard` | Give environments a hostname under the instance's wildcard domain | - | No |
| `--no-use-default-wildcard` | Set use_default_wildcard to false | - | No |

### `projects cloudflare-capability` (alias: `delivery-capability`)

Show whether Cloudflare/Bunny delivery is ready and which one new services get by default

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `projects show` (alias: `get`)

Show service details, including the project (group) it belongs to

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Service slug or ID | - | No |
| `--json` | Output in JSON format | - | No |

### `projects group`

Show which project (group of services) a service belongs to

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Service slug or ID | - | No |
| `--json` | Output in JSON format | - | No |

### `projects update` (alias: `edit`)

Update service name and description

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-n, --name <name>` | New project name | - | No |
| `-d, --description <description>` | New project description | - | No |
| `--json` | Output in JSON format | - | No |
| `-y, --yes` | Skip prompts, use provided values (for automation) | - | No |
| `--build-command <value>` | Build command (overrides the preset) | - | No |
| `--install-command <value>` | Install command (overrides the preset) | - | No |
| `--output-dir <value>` | Build output directory (static sites) | - | No |
| `--cloudflare-enabled` | Serve through Cloudflare | - | No |
| `--no-cloudflare-enabled` | Set cloudflare_enabled to false | - | No |
| `--custom-domain <value>` | Custom domain of the production environment | - | No |
| `--expected-slug <value>` | Fail unless the project keeps exactly this URL slug | - | No |
| `--is-on-demand` | Start containers on the first request and stop them when idle | - | No |
| `--no-is-on-demand` | Set is_on_demand to false | - | No |
| `--is-public-repo` | The repository is public (cloned without a git connection) | - | No |
| `--no-is-public-repo` | Set is_public_repo to false | - | No |
| `--is-web-app` | The app serves HTTP (false for a worker with no port) | - | No |
| `--no-is-web-app` | Set is_web_app to false | - | No |
| `--performance-metrics-enabled` | Collect web performance metrics | - | No |
| `--no-performance-metrics-enabled` | Set performance_metrics_enabled to false | - | No |
| `--preset-config <json>` | Preset-specific build settings as JSON, e.g. {"buildCommand":"bun run build"} (JSON) | - | No |
| `--use-default-wildcard` | Give environments a hostname under the instance's wildcard domain | - | No |
| `--no-use-default-wildcard` | Set use_default_wildcard to false | - | No |

### `projects settings`

Update service settings (name, slug, attack mode, preview environments, vulnerability scanning, image retention)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--name <name>` | Project display name (does not change the URL) | - | No |
| `--slug <slug>` | Project URL slug | - | No |
| `--attack-mode` | Enable attack mode (CAPTCHA protection) | - | No |
| `--no-attack-mode` | Disable attack mode | - | No |
| `--preview-envs` | Enable preview environments | - | No |
| `--no-preview-envs` | Disable preview environments | - | No |
| `--vulnerability-scanning` | Enable Trivy vulnerability scanning of deployed Docker images (post-deploy + daily) | - | No |
| `--no-vulnerability-scanning` | Disable vulnerability scanning | - | No |
| `--image-retention-hours <hours>` | Hours to keep built images before nightly cleanup removes them (1-8760). Images are needed to roll back, so this is the project rollback window | - | No |
| `--reset-image-retention` | Clear the per-project image retention override and use the system default | - | No |
| `--json` | Output in JSON format | - | No |
| `-y, --yes` | Skip prompts (for automation) | - | No |
| `--ai-alert-summaries-enabled` | Summarize metric alert notifications with AI | - | No |
| `--no-ai-alert-summaries-enabled` | Set ai_alert_summaries_enabled to false | - | No |
| `--ai-api-traffic-summary-enabled` | Summarize API traffic analytics with AI | - | No |
| `--no-ai-api-traffic-summary-enabled` | Set ai_api_traffic_summary_enabled to false | - | No |
| `--cross-project-trace-sharing` | Show this project's spans in other projects' traces | - | No |
| `--no-cross-project-trace-sharing` | Set cross_project_trace_sharing to false | - | No |
| `--error-source-context-enabled` | Show source code in error stack traces (uploads source files) | - | No |
| `--no-error-source-context-enabled` | Set error_source_context_enabled to false | - | No |
| `--error-source-root <value>` | Source root for error source context, relative to the checkout | - | No |
| `--log-ingest-lines-per-sec <n>` | Log ingestion budget for the project's containers, lines per second (0 lifts it) | - | No |
| `--log-ingest-kib-per-sec <n>` | Log ingestion budget in KiB per second (0 lifts it) | - | No |
| `--preview-envs-on-demand` | New preview environments start on demand and stop when idle | - | No |
| `--no-preview-envs-on-demand` | Set preview_envs_on_demand to false | - | No |
| `--preview-envs-idle-timeout-seconds <n>` | Idle seconds (60-86400) before an on-demand preview stops | - | No |
| `--preview-envs-wake-timeout-seconds <n>` | Seconds (5-120) to wait for an on-demand preview to wake | - | No |
| `--serves-own-temps-api` | Send /api/_temps* and /api/otel* on the project's domains to the app instead of Web.Casa | - | No |
| `--no-serves-own-temps-api` | Set serves_own_temps_api to false | - | No |
| `--shield-mode <value>` | How Shield acts on its verdicts (one of: off, log, selective, attack) | - | No |

### `projects git`

Update git repository settings

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--owner <owner>` | Repository owner | - | No |
| `--repo <repo>` | Repository name | - | No |
| `--branch <branch>` | Main branch | - | No |
| `--directory <directory>` | App directory path | - | No |
| `--preset <preset>` | Build preset (auto, nextjs, nodejs, static, docker, rust, go, python) | - | No |
| `--connection <id>` | Git connection ID (links the project to an actual clone-access connection; omit to leave the existing connection unchanged) | - | No |
| `--json` | Output in JSON format | - | No |
| `-y, --yes` | Skip prompts, use provided/existing values (for automation) | - | No |
| `--is-public-repo` | The repository is public: clone it without a git connection | - | No |
| `--no-is-public-repo` | Set is_public_repo to false | - | No |
| `--git-url <value>` | Clone URL of a public repository | - | No |
| `--preset-config <json>` | Preset-specific build settings as JSON, e.g. {"buildCommand":"bun run build"} (JSON) | - | No |
| `--pull-only-root-directory` | Clone only --directory instead of the whole repository | - | No |
| `--no-pull-only-root-directory` | Set pull_only_root_directory to false | - | No |

### `projects source`

Show or change how a service is deployed (primary source, and whether it also accepts `drop` uploads)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--type <type>` | Set the primary source: docker_image, static_files, uploaded_source or manual (use `projects git` to switch to git) | - | No |
| `--allow-alternate` | Also accept an uploaded source archive from `drop`, keeping the current source as default | - | No |
| `--no-allow-alternate` | Only deploy from the configured source | - | No |
| `--json` | Output in JSON format | - | No |

### `projects hosting [hosting]`

Show or set whether Web.Casa runs the app (hosted) or it runs elsewhere (external, labelled External and never deployed)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--json` | Output in JSON format | - | No |

### `projects container-security`

Show or change which Linux capabilities the project's deployment containers get back (only NET_BIND_SERVICE can be allowed; Compose services and microVMs are not affected)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--allow <capabilities...>` | Allow these capabilities, e.g. NET_BIND_SERVICE (asks for confirmation) | - | No |
| `--remove <capabilities...>` | Stop allowing these capabilities | - | No |
| `--json` | Output in JSON format | - | No |
| `-y, --yes` | Skip the confirmation (for automation) | - | No |

### `projects identical-builds`

Show or change what the project's builds do when an identical build (same repository, commit, build path and build-time values) is already running: build in parallel, queue, or build once and share the image

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--mode <mode>` | parallel (default), queue or share | - | No |
| `--scope <scope>` | Which builds wait for each other: source (same repository and path, the default) or fingerprint (only identical builds) | - | No |
| `--json` | Output in JSON format | - | No |

### `projects config`

Update deployment configuration (resources, replicas)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--replicas <n>` | Number of container replicas | - | No |
| `--cpu-limit <limit>` | CPU limit in cores (e.g., 0.5, 1, 2) | - | No |
| `--memory-limit <limit>` | Memory limit in MB | - | No |
| `--auto-deploy` | Enable automatic deployments | - | No |
| `--no-auto-deploy` | Disable automatic deployments | - | No |
| `--request-timeout <seconds>` | Default timeout for regular HTTP requests, in seconds | - | No |
| `--sse-idle-timeout <seconds>` | Default idle timeout for SSE streams, in seconds | - | No |
| `--websocket-idle-timeout <seconds>` | Default idle timeout for WebSocket connections, in seconds | - | No |
| `--json` | Output in JSON format | - | No |
| `-y, --yes` | Skip prompts (for automation) | - | No |
| `--build-location <value>` | Where a source deployment's image is built (one of: control_plane, node, ci) | - | No |
| `--cross-architecture-builds` | Build one image per architecture the eligible nodes run | - | No |
| `--no-cross-architecture-builds` | Set crossArchitectureBuilds to false | - | No |
| `--cpu-request <n>` | CPU reserved per container, in microcores | - | No |
| `--memory-request <n>` | Memory reserved per container, in MB | - | No |
| `--exposed-port <n>` | Port the container listens on | - | No |
| `--health <json>` | Health check settings as JSON, e.g. {"path":"/healthz"} (JSON) | - | No |
| `--health-check-timeout-seconds <n>` | Seconds (30-3600) a new deployment's containers get to become ready | - | No |
| `--stop-timeout-seconds <n>` | Seconds (1-3600) the previous deployment gets to finish in-flight requests | - | No |
| `--load-balancing <json>` | Load balancing settings as JSON (JSON) | - | No |
| `--max-concurrent-connections <n>` | Default cap on concurrent requests to an environment's upstream (0 = unlimited) | - | No |
| `--performance-metrics-enabled` | Collect web performance metrics | - | No |
| `--no-performance-metrics-enabled` | Set performanceMetricsEnabled to false | - | No |
| `--session-recording-enabled` | Record visitor sessions | - | No |
| `--no-session-recording-enabled` | Set sessionRecordingEnabled to false | - | No |

### `projects delete` (alias: `rm`)

Delete a service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation (alias for --force) | - | No |

### `projects create-from-template`

Create a new project from a template

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--automatic-deploy` | Enable automatic deployment on push (defaults to true) | - | No |
| `--no-automatic-deploy` | Set automatic_deploy to false | - | No |
| `--cloudflare-enabled` | Override the Cloudflare default for this new project | - | No |
| `--no-cloudflare-enabled` | Set cloudflare_enabled to false | - | No |
| `--command <value>` | Optional image entrypoint arguments (repeatable) | - | No |
| `--cpu-limit <n>` | CPU limit override in microcores | - | No |
| `--cpu-request <n>` | CPU request override in microcores (1_000_000 = one CPU core) | - | No |
| `--delivery-provider <value>` | Body field delivery_provider | - | No |
| `--environment-variables <json>` | Environment variables to set (key-value pairs) (JSON) | - | No |
| `--exposed-port <n>` | Public container port override | - | No |
| `--git-provider-connection-id <n>` | Git provider connection ID | - | No |
| `--health-check-path <value>` | Relative HTTP health-check path override | - | No |
| `--image <value>` | Optional prebuilt-image override | - | No |
| `--memory-limit <n>` | Memory limit override in MiB | - | No |
| `--memory-request <n>` | Memory request override in MiB | - | No |
| `--private` | Whether to make the repository private (defaults to true) | - | No |
| `--no-private` | Set private to false | - | No |
| `--project-name <value>` | Name for the new project [required] | - | No |
| `--repository-name <value>` | Name for the new repository to create | - | No |
| `--repository-owner <value>` | Owner/organization for the new repository (defaults to authenticated user) | - | No |
| `--storage-service-ids <n>` | External storage service IDs to attach to the project (repeatable) | - | No |
| `--template-slug <value>` | Template slug to use as the base [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `projects get-statistics`

Get project statistics

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `projects get-compose-security <id>`

Get compose security

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `projects update-compose-security <id>`

Update compose security

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--acknowledge-legacy-migration` | Body field acknowledge_legacy_migration | - | No |
| `--no-acknowledge-legacy-migration` | Set acknowledge_legacy_migration to false | - | No |
| `--acknowledge-risks` | Body field acknowledge_risks | - | No |
| `--no-acknowledge-risks` | Set acknowledge_risks to false | - | No |
| `--expected-policy <json>` | Policy read by the editor; compared while holding the project lock (JSON) [required] | - | No |
| `--policy <json>` | Body field policy (JSON) [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `projects update-automatic-deploy`

Update automatic deployment setting for a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--automatic-deploy` | Body field automatic_deploy [required] | - | No |
| `--no-automatic-deploy` | Set automatic_deploy to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `projects get-resolved-environment-variables`

Resolved env vars for a project (manual + integration-sourced, merged)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--environment-id <n>` | Optional environment ID to filter manual vars by | - | No |
| `--json` | Output in JSON format | - | No |

### `projects get-resolved-environment-variable-value <key>`

Reveal the plaintext value of a resolved environment variable

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--environment-id <n>` | Optional environment ID | - | No |
| `--var-id <n>` | Exact manual environment-variable row ID | - | No |
| `--service-id <n>` | Integration service ID shown by the resolved list | - | No |
| `--json` | Output in JSON format | - | No |

### `projects get-environment-variable <var-id>`

Get one environment variable of a project by its ID

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `projects dismiss-environment-variable-secret-suggestion <var-id>`

Dismiss the "store as secret" suggestion for a regular variable

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `projects get-environment <env-id>`

Get a specific environment by ID or slug

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `projects get-environment-domains <env-id>`

Get all environment domains for a specific environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `projects add-environment-domain <env-id>`

Add a new environment domain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--domain <value>` | Body field domain [required] | - | No |
| `--is-primary` | Body field is_primary [required] | - | No |
| `--no-is-primary` | Set is_primary to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `projects delete-environment-domain <env-id> <domain-id>`

Delete an environment domain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `projects update-environment-subdomain <env-id>`

Rename the auto-managed subdomain for an environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--subdomain <value>` | New subdomain label [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `projects teardown-environment <env-id>`

Teardown an environment and all its active deployments

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `projects reinstall-github-webhook`

Install or reinstall the GitHub repository webhook for a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `projects reinstall-gitlab-webhook`

Reinstall the GitLab webhook for a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `projects get-ingest-setup`

Get where this project's apps send telemetry

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--environment-id <n>` | Attribute telemetry to this environment of the project | - | No |
| `--json` | Output in JSON format | - | No |

### `projects update-service-template-runtime`

Update service template runtime

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--command <value>` | Empty means use the image's own default command (repeatable) | - | No |
| `--cpu-limit <n>` | Body field cpuLimit | - | No |
| `--cpu-request <n>` | Body field cpuRequest | - | No |
| `--exposed-port <n>` | Body field exposedPort | - | No |
| `--health-check-path <value>` | Body field healthCheckPath [required] | - | No |
| `--image-ref <value>` | Body field imageRef [required] | - | No |
| `--memory-limit <n>` | Body field memoryLimit | - | No |
| `--memory-request <n>` | Body field memoryRequest | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `projects get-service-template`

Return the immutable service-template release applied to a project together with catalog drift, missing..

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `projects upgrade-service-template`

Upgrade project service template

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--environment-variables <json>` | Values for inputs introduced by the target release (JSON) | - | No |
| `--target-version <value>` | Optimistic target selected from the preview [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

## `drop <path>`

Detect and deploy a local source directory or ZIP without Git (a directory honours .gitignore and .tempsignore; a ZIP is uploaded as it is)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--name <name>` | Name for the new project (slugified automatically) | - | No |
| `--project <project>` | Deploy into an existing project (slug or ID) instead of creating one | - | No |
| `--environment <env>` | Target environment (requires --project, default: production) | - | No |
| `--preset <preset>` | Select a detected preset | - | No |
| `--directory <directory>` | Select a detected project root | - | No |
| `--no-wait` | Do not wait for deployment to complete | - | No |
| `--timeout <seconds>` | Deployment timeout | `600` | No |

## `deploy [project]`

Deploy a project from git

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-e, --environment <env>` | Target environment name | - | No |
| `--environment-id <id>` | Target environment ID | - | No |
| `-b, --branch <branch>` | Git branch to deploy | - | No |
| `-c, --commit <sha>` | Specific commit SHA to deploy | - | No |
| `--no-wait` | Do not wait for deployment to complete | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |

## `deploy:static` (alias: `deploy-static`)

Deploy static files (tar.gz, zip, or directory)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--path <path>` | Path to static files archive or directory | - | Yes |
| `-p, --project <project>` | Project slug or ID | - | No |
| `-e, --environment <env>` | Target environment name | `production` | No |
| `--environment-id <id>` | Target environment ID | - | No |
| `--no-wait` | Do not wait for deployment to complete | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |
| `--metadata <json>` | Additional metadata (JSON format) | - | No |
| `--health-check-path <path>` | HTTP health-check path (must start with "/", e.g. /api/healthz). Overrides .temps.yaml; also updates the uptime monitor. | - | No |
| `--timeout <seconds>` | Timeout in seconds for --wait | `300` | No |

## `deploy:image` (alias: `deploy-image`)

Deploy a pre-built Docker image

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--image <image>` | Docker image reference (e.g., ghcr.io/org/app:v1.0) | - | No |
| `--external-image-id <id>` | Deploy an image already registered with Web.Casa instead of --image | - | No |
| `--claim-local` | --image is on the platform host's Docker daemon, not in a registry: claim it | - | No |
| `-p, --project <project>` | Project slug or ID | - | No |
| `-e, --environment <env>` | Target environment name | `production` | No |
| `--environment-id <id>` | Target environment ID | - | No |
| `--no-wait` | Do not wait for deployment to complete | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |
| `--metadata <json>` | Additional metadata (JSON format) | - | No |
| `--health-check-path <path>` | HTTP health-check path (must start with "/", e.g. /api/healthz). Overrides .temps.yaml; also updates the uptime monitor. | - | No |
| `--timeout <seconds>` | Timeout in seconds for --wait | `300` | No |

## `deploy:local-image` (alias: `deploy-local-image`)

Build and deploy a local Docker image (or deploy existing image with --image)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--image <image>` | Use existing local image instead of building (skips build) | - | No |
| `-f, --dockerfile <path>` | Path to Dockerfile | `Dockerfile` | No |
| `-c, --context <path>` | Build context directory | `.` | No |
| `--build-arg <arg...>` | Build arguments (can be specified multiple times) | - | No |
| `--build-command <cmd>` | With no Dockerfile: the build command in the one generated from the project's preset | - | No |
| `--install-command <cmd>` | With no Dockerfile: the install command in the generated one | - | No |
| `--output-dir <dir>` | With no Dockerfile: the static output directory in the generated one | - | No |
| `--no-build` | Skip building, requires --image | - | No |
| `-p, --project <project>` | Project slug or ID | - | No |
| `-e, --environment <env>` | Target environment name | `production` | No |
| `--environment-id <id>` | Target environment ID | - | No |
| `-t, --tag <tag>` | Tag for the built/uploaded image | - | No |
| `--no-wait` | Do not wait for deployment to complete | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |
| `--metadata <json>` | Additional metadata (JSON format) | - | No |
| `--health-check-path <path>` | HTTP health-check path (must start with "/", e.g. /api/healthz). Overrides .temps.yaml; also updates the uptime monitor. | - | No |
| `--timeout <seconds>` | Timeout in seconds for --wait | `600` | No |

## `deployments` (alias: `deploys`)

Manage deployments

**Subcommands:**

- `list` (`ls`) - List deployments
- `status` - Show deployment status
- `rollback` - Rollback to previous deployment
- `cancel` - Cancel a running deployment
- `pause` - Pause a deployment
- `resume` - Resume a paused deployment
- `teardown` - Teardown a deployment and remove all resources
- `logs` - Show deployment build logs
- `container-logs` - Show live container logs, including retained failed deployments
- `failure-report` - Preview or send a redacted deploy-failure trace
- `get-activity-graph` - Get deployment activity graph showing daily deployment counts Similar to GitHub's contribution graph
- `get-latest-media` - Get the latest deployment URL and screenshot location for multiple projects
- `list-managed-environment-variables` - List the environment variables generated by Web.Casa for a deployment preset
- `metrics` - Metrics commands
- `compose` - Compose commands
- `purge-asset-cache` - Purge all cached static assets for a project
- `list-container-logs` - List the captured (historical) container-log dumps for a deployment
- `get-container-log-content` - Get the captured text content of a single historical container-log dump
- `tail-job-logs` - Tail logs for a specific deployment job in real-time via WebSocket
- `get-operations` - Get all operations for a deployment
- `execute-operation` - Execute a deployment operation (deploy, mark_complete, take_screenshot)
- `get-operation-status` - Get the status of a specific operation type
- `promote` - Promote a deployment to another environment
- `purge-environment-asset-cache` - Purge cached static assets for a specific environment
- `get-container-logs` - Get logs for a container in an environment via WebSocket
- `get-container-logs-by-id` - Get logs for a specific container by container ID via WebSocket
- `deploy-from-image-upload` - Deploy from an uploaded Docker image tarball
- `images` - Images commands
- `static-bundles` - Static bundles commands

### `deployments list` (alias: `ls`)

List deployments

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-e, --environment <env>` | Filter by environment name (client-side) | - | No |
| `--environment-id <id>` | Filter by environment ID (server-side) | - | No |
| `-n, --limit <number>` | Limit results | `10` | No |
| `--page <n>` | Page number | - | No |
| `--per-page <n>` | Items per page | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments status`

Show deployment status

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID (defaults to the linked project) | - | No |
| `-d, --deployment-id <id>` | Deployment ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `deployments rollback`

Rollback to previous deployment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID (defaults to the linked project) | - | No |
| `-e, --environment <env>` | Target environment | `production` | No |
| `--to <deployment>` | Rollback to specific deployment ID | - | No |
| `-y, --yes` | Skip confirmation | - | No |

### `deployments cancel`

Cancel a running deployment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project-id <id>` | Project ID | - | Yes |
| `-d, --deployment-id <id>` | Deployment ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |

### `deployments pause`

Pause a deployment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project-id <id>` | Project ID | - | Yes |
| `-d, --deployment-id <id>` | Deployment ID | - | Yes |

### `deployments resume`

Resume a paused deployment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project-id <id>` | Project ID | - | Yes |
| `-d, --deployment-id <id>` | Deployment ID | - | Yes |

### `deployments teardown`

Teardown a deployment and remove all resources

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project-id <id>` | Project ID | - | Yes |
| `-d, --deployment-id <id>` | Deployment ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |

### `deployments logs`

Show deployment build logs

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-e, --environment <env>` | Environment | `production` | No |
| `-f, --follow` | Follow log output | - | No |
| `-n, --lines <number>` | Number of lines to show | `100` | No |
| `-d, --deployment <id>` | Specific deployment ID | - | No |

### `deployments container-logs`

Show live container logs, including retained failed deployments

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-e, --environment <env>` | Environment | `production` | No |
| `-d, --deployment <id>` | Deployment ID | - | Yes |
| `-c, --container <id>` | Container ID or name (partial match supported) | - | No |
| `-n, --tail <lines>` | Number of lines to tail | `1000` | No |
| `-t, --timestamps` | Show timestamps | - | No |
| `-f, --follow` | Follow log output | - | No |

### `deployments failure-report`

Preview or send a redacted deploy-failure trace

**Subcommands:**

- `preview` - Preview the redacted, editable failure-report text for a failed job
- `send` - Send a failure report to the Web.Casa team. Reads report text from --text-file, or stdin if piped, or defaults to the redacted preview.

#### `deployments failure-report preview`

Preview the redacted, editable failure-report text for a failed job

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project-id <id>` | Project ID | - | Yes |
| `-d, --deployment-id <id>` | Deployment ID | - | Yes |
| `-j, --job-id <id>` | Failed job ID (see "deployments logs") | - | Yes |

#### `deployments failure-report send`

Send a failure report to the Web.Casa team. Reads report text from --text-file, or stdin if piped, or defaults to the redacted preview.

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project-id <id>` | Project ID | - | Yes |
| `-d, --deployment-id <id>` | Deployment ID | - | Yes |
| `-j, --job-id <id>` | Failed job ID (see "deployments logs") | - | Yes |
| `--text-file <path>` | Read the (already-reviewed) report text from a file | - | No |

### `deployments get-activity-graph`

Get deployment activity graph showing daily deployment counts Similar to GitHub's contribution graph

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <n>` | Filter by project ID (optional) | - | No |
| `--environment-id <n>` | Filter by environment ID (optional) | - | No |
| `--days <n>` | Number of days to include (default: 365) | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments get-latest-media`

Get the latest deployment URL and screenshot location for multiple projects

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-ids <value>` | Comma-separated project IDs [required] | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments list-managed-environment-variables`

List the environment variables generated by Web.Casa for a deployment preset

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--preset <value>` | Framework preset used to select public browser variable names [required] | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments metrics`

Metrics commands

**Subcommands:**

- `get-range` - Fetch a time-series range for a single metric on a deployment
- `toggle` - Enable or disable OTLP metric ingestion for a deployment
- `get-latest` - Fetch the most-recent metric values for a deployment

#### `deployments metrics get-range <id>`

Fetch a time-series range for a single metric on a deployment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--metric <value>` | Metric name, e.g. '"pg.connections_active"' [required] | - | No |
| `--range <value>` | Time window: '"1h"' \| '"6h"' \| '"24h"' \| '"7d"' | - | No |
| `--start-time <value>` | Explicit window start (ISO 8601) | - | No |
| `--end-time <value>` | Explicit window end (ISO 8601) | - | No |
| `--json` | Output in JSON format | - | No |

#### `deployments metrics toggle <id>`

Enable or disable OTLP metric ingestion for a deployment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--enabled` | Whether to enable ('true') or disable ('false') metric ingestion [required] | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--path <value>` | Prometheus scrape path (optional, defaults to '/metrics') | - | No |
| `--port <n>` | Prometheus scrape port (optional) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `deployments metrics get-latest <id>`

Fetch the most-recent metric values for a deployment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `deployments compose`

Compose commands

**Subcommands:**

- `get-status` - The host's Docker Compose CLI, as probed at startup
- `get-validation` - The project's most recent stored Compose check (from its last deployment or the revalidation after an..
- `run-check` - Run the deploy job's Compose configuration check for a deployment, without deploying: the deployment's..
- `get-placement` - Where this environment's Compose stack lives: its home node, a pending move, and whether the environment's..
- `move-stack` - Move this environment's Compose stack to another host (node or SSH server)

#### `deployments compose get-status`

The host's Docker Compose CLI, as probed at startup

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `deployments compose get-validation`

The project's most recent stored Compose check (from its last deployment or the revalidation after an..

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `deployments compose run-check <deployment-id>`

Run the deploy job's Compose configuration check for a deployment, without deploying: the deployment's..

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `deployments compose get-placement <environment-id>`

Where this environment's Compose stack lives: its home node, a pending move, and whether the environment's..

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `deployments compose move-stack <environment-id>`

Move this environment's Compose stack to another host (node or SSH server)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--acknowledge-data-loss` | The stack starts on the new node with empty volumes; the data on its current home is kept there but not copied | - | No |
| `--no-acknowledge-data-loss` | Set acknowledge_data_loss to false | - | No |
| `--node-id <n>` | The node to move the stack to; '0' is the control plane (mutually exclusive with --ssh-server-id) | - | No |
| `--ssh-server-id <n>` | The agentless SSH server to move the stack to (mutually exclusive with a non-zero --node-id) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments purge-asset-cache`

Purge all cached static assets for a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments list-container-logs <deployment-id>`

List the captured (historical) container-log dumps for a deployment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments get-container-log-content <deployment-id> <log-id>`

Get the captured text content of a single historical container-log dump

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments tail-job-logs <deployment-id> <job-id>`

Tail logs for a specific deployment job in real-time via WebSocket

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments get-operations <deployment-id>`

Get all operations for a deployment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments execute-operation <deployment-id>`

Execute a deployment operation (deploy, mark_complete, take_screenshot)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--operation <value>` | Body field operation [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments get-operation-status <deployment-id> <operation-type>`

Get the status of a specific operation type

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments promote <deployment-id>`

Promote a deployment to another environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--target-environment-id <n>` | Target environment ID to promote the deployment to [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments purge-environment-asset-cache <environment-id>`

Purge cached static assets for a specific environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments get-container-logs <environment-id>`

Get logs for a container in an environment via WebSocket

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--start-date <n>` | Start date for logs | - | No |
| `--end-date <n>` | End date for logs | - | No |
| `--tail <value>` | Number of lines to tail (or 'all') | - | No |
| `--container-name <value>` | Optional container name (defaults to first/primary container) | - | No |
| `--timestamps` | Include timestamps in log output (default: false) | - | No |
| `--no-timestamps` | Set timestamps to false | - | No |
| `--follow` | Follow log output in real-time (default: true) | - | No |
| `--no-follow` | Set follow to false | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments get-container-logs-by-id <environment-id> <container-id>`

Get logs for a specific container by container ID via WebSocket

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--start-date <n>` | Start date for logs | - | No |
| `--end-date <n>` | End date for logs | - | No |
| `--tail <value>` | Number of lines to tail (or 'all') | - | No |
| `--timestamps` | Include timestamps in log output (default: false) | - | No |
| `--no-timestamps` | Set timestamps to false | - | No |
| `--follow` | Follow log output in real-time (default: true) | - | No |
| `--no-follow` | Set follow to false | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments deploy-from-image-upload <environment-id>`

Deploy from an uploaded Docker image tarball

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--tag <value>` | Deprecated display hint retained for wire compatibility | - | No |
| `--health-check-path <value>` | Optional HTTP health-check path override (e.g. "/api/healthz") | - | No |
| `--upload-request-id <value>` | Client-generated UUID identifying this upload attempt | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments images`

Images commands

**Subcommands:**

- `list-remote-external` - List external images for a project
- `register-external` - Register an external Docker image
- `delete-external` - Delete an external image
- `get-remote-external` - Get details of a specific external image
- `list-external` - List all external images for a project
- `push-external` - Push an external Docker image
- `get-external` - Get details of a specific external image

#### `deployments images list-remote-external`

List external images for a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--page <n>` | Page number (default: 1) | - | No |
| `--page-size <n>` | Items per page (default: 20) | - | No |
| `--json` | Output in JSON format | - | No |

#### `deployments images register-external`

Register an external Docker image

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--digest <value>` | Image digest (sha256:...) | - | No |
| `--image-ref <value>` | Docker image reference (e.g., "ghcr.io/org/app:v1.0") [required] | - | No |
| `--metadata <json>` | Additional metadata (JSON) | - | No |
| `--tag <value>` | Image tag | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `deployments images delete-external <image-id>`

Delete an external image

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

#### `deployments images get-remote-external <image-id>`

Get details of a specific external image

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `deployments images list-external`

List all external images for a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `deployments images push-external`

Push an external Docker image

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--image-ref <value>` | Body field image_ref [required] | - | No |
| `--metadata <json>` | Body field metadata (JSON) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `deployments images get-external <image-id>`

Get details of a specific external image

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `deployments static-bundles`

Static bundles commands

**Subcommands:**

- `list` - List static bundles for a project
- `delete` - Delete a static bundle
- `get` - Get details of a specific static bundle

#### `deployments static-bundles list`

List static bundles for a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--page <n>` | Page number (default: 1) | - | No |
| `--page-size <n>` | Items per page (default: 20) | - | No |
| `--json` | Output in JSON format | - | No |

#### `deployments static-bundles delete <bundle-id>`

Delete a static bundle

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

#### `deployments static-bundles get <bundle-id>`

Get details of a specific static bundle

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

## `domains` (alias: `domain`)

Manage custom domains

**Subcommands:**

- `list` (`ls`) - List domains
- `add` - Add a custom domain
- `verify` - Verify domain and provision SSL certificate
- `remove` (`rm`) - Remove a domain
- `ssl` - Manage SSL certificate
- `status` - Check domain status
- `renewal-attempts` - Show the certificate renewal-attempt history for a domain
- `orders` (`order`) - Manage ACME orders for SSL certificate provisioning
- `dns-challenge` - Setup DNS challenge records automatically using a DNS provider
- `http-debug` - Debug HTTP-01 challenge for a domain
- `get-by-host` - Get domain details by hostname
- `get-on-demand-cert-status` - Get on-demand TLS certificate status for a hostname
- `list-on-demand-certs` - List on-demand TLS certificate attempts
- `get-certificate-settings` - Get certificate settings
- `update-certificate-settings` - Update certificate settings
- `get-by-id` - Get domain by ID
- `get-challenge-token` - Get challenge token for a domain (returns plain text token)

### `domains list` (alias: `ls`)

List domains

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |
| `--search <value>` | Only domains whose name contains this | - | No |
| `--sort-by <value>` | Sort column (default created_at) (one of: created_at, domain, status, expiration) | - | No |
| `--sort-order <value>` | Sort direction (one of: asc, desc) | - | No |

### `domains add`

Add a custom domain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain name | - | Yes |
| `-c, --challenge <type>` | Challenge type (http-01 or dns-01) | `http-01` | No |
| `--manual-dns` | With dns-01, print the TXT record to add by hand even when a DNS provider in Web.Casa manages the zone | - | No |
| `-y, --yes` | Skip confirmation prompts | - | No |

### `domains verify`

Verify domain and provision SSL certificate

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain name | - | Yes |

### `domains remove` (alias: `rm`)

Remove a domain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain name | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `domains ssl`

Manage SSL certificate

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain name | - | Yes |
| `--renew` | Force certificate renewal | - | No |

### `domains status`

Check domain status

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain name | - | Yes |

### `domains renewal-attempts`

Show the certificate renewal-attempt history for a domain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain name | - | Yes |
| `--page <page>` | Page number (1-indexed) | `1` | No |
| `--page-size <pageSize>` | Items per page (max 100) | `20` | No |
| `--json` | Output in JSON format | - | No |

### `domains orders` (alias: `order`)

Manage ACME orders for SSL certificate provisioning

**Subcommands:**

- `list` (`ls`) - List all ACME orders
- `show` - Show ACME order for a domain
- `create` - Create or recreate an ACME order for a domain
- `finalize` - Finalize an ACME order (complete challenge validation)
- `cancel` - Cancel an ACME order for a domain

#### `domains orders list` (alias: `ls`)

List all ACME orders

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |
| `--sort-by <value>` | Sort column (default created_at) | - | No |
| `--sort-order <value>` | Sort direction (one of: asc, desc) | - | No |

#### `domains orders show`

Show ACME order for a domain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--domain-id <id>` | Domain ID | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `domains orders create`

Create or recreate an ACME order for a domain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--domain-id <id>` | Domain ID | - | Yes |

#### `domains orders finalize`

Finalize an ACME order (complete challenge validation)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--domain-id <id>` | Domain ID | - | Yes |

#### `domains orders cancel`

Cancel an ACME order for a domain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--domain-id <id>` | Domain ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `domains dns-challenge`

Setup DNS challenge records automatically using a DNS provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--domain-id <id>` | Domain ID | - | Yes |
| `--provider-id <id>` | DNS provider ID | - | Yes |

### `domains http-debug`

Debug HTTP-01 challenge for a domain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain name | - | Yes |
| `--json` | Output in JSON format | - | No |

### `domains get-by-host <hostname>`

Get domain details by hostname

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `domains get-on-demand-cert-status <hostname>`

Get on-demand TLS certificate status for a hostname

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `domains list-on-demand-certs`

List on-demand TLS certificate attempts

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--page <n>` | Page number (1-indexed) | - | No |
| `--page-size <n>` | Number of items per page (max 100) | - | No |
| `--json` | Output in JSON format | - | No |

### `domains get-certificate-settings <domain-id>`

Get certificate settings

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `domains update-certificate-settings <domain-id>`

Update certificate settings

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--alert-days <n>` | Override the instance SSL expiry warning threshold; null inherits it | - | No |
| `--alerts-enabled` | Override instance SSL expiry alerts; null inherits it | - | No |
| `--no-alerts-enabled` | Set alerts_enabled to false | - | No |
| `--challenge-type <value>` | Validation method for future ACME orders [required] | - | No |
| `--renewal-days <n>` | Start ACME renewal this many days before expiry (1–90) [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `domains get-by-id <domain>`

Get domain by ID

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `domains get-challenge-token <domain>`

Get challenge token for a domain (returns plain text token)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-o, --output <path>` | Where to write the reply (default: stdout) | `-` | No |
| `--json` | Output in JSON format | - | No |

## `environments` (alias: `envs`, `env`)

Manage environments and environment variables

**Subcommands:**

- `list` (`ls`) - List environments for a project
- `create` - Create a new environment
- `delete` (`rm`) - Delete an environment
- `vars` - Manage environment variables
- `resources` - View or set CPU/memory resources for an environment
- `timeouts` - View or set upstream request/idle timeouts for an environment
- `force-https` - View or set the HTTP to HTTPS redirect override for an environment
- `scale` - View or set the number of replicas for an environment
- `placement` - Where the scheduler would run an environment's replicas, and why
- `isolation` - How an environment's replicas are isolated: a container (process) or a Firecracker microVM (micro_vm). Honoured only for environments whose deployments run on the workload plane
- `volumes` - Persistent volumes mounted into an environment's replicas; a replica that mounts one is pinned to its node
- `ingress` - Whether visitors must sign in to Web.Casa to open an environment
- `crons` - Manage cron jobs
- `create-ingress-login-grant` - Create ingress login grant
- `sleep` - Sleep an on-demand environment
- `wake` - Wake a sleeping on-demand environment
- `health` - Health commands
- `settings` - Change any setting of one environment (by its numeric ID); flags left out keep their value. `resources`, `timeouts` and `force-https` cover the common ones by name

### `environments list` (alias: `ls`)

List environments for a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--json` | Output in JSON format | - | No |

### `environments create`

Create a new environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-n, --name <name>` | Environment name | - | No |
| `-b, --branch <branch>` | Git branch | - | No |
| `--preview` | Set as preview environment | - | No |

### `environments delete <environment>` (alias: `rm`)

Delete an environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-f, --force` | Skip confirmation | - | No |

### `environments vars`

Manage environment variables

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |

**Subcommands:**

- `list` (`ls`) - List environment variables
- `get` - Get a specific environment variable
- `set` - Set an environment variable. For a secret, read the value from a file or stdin (--value-file, --value-stdin) so it stays out of shell history and `ps`; the CLI never prints it
- `delete` (`rm`, `unset`) - Delete an environment variable
- `import` - Import environment variables from a .env file
- `export` - Export environment variables to .env format

#### `environments vars list` (alias: `ls`)

List environment variables

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-e, --environment <name>` | Filter by environment name | - | No |
| `--show-values` | Show actual values (hidden by default) | - | No |
| `--json` | Output in JSON format | - | No |

#### `environments vars get <key>`

Get a specific environment variable

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-e, --environment <name>` | Specify environment (if variable exists in multiple) | - | No |

#### `environments vars set <key> [value]`

Set an environment variable. For a secret, read the value from a file or stdin (--value-file, --value-stdin) so it stays out of shell history and `ps`; the CLI never prints it

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-e, --environments <names>` | Comma-separated environment names (interactive if not provided) | - | No |
| `--preview` | Also include in current and future preview environments | - | No |
| `--no-preview` | Exclude from preview environments | - | No |
| `--update` | Update existing variable instead of creating new | - | No |
| `--secret` | Store as a secret: the value is masked in the UI and never returned by the API. One-way — to make a secret readable again you must delete the variable and create it anew | - | No |
| `--generate-secret [bytes\|laravel]` | Have the server generate a random secret of this many bytes (16 to 64, 32 by default, hex), stored as a secret and never shown; for a new variable, instead of a value. `laravel`, the default for APP_KEY, makes a Laravel application key (base64:, 32 bytes) | - | No |
| `--value-file <path>` | Read the value from a file, byte-for-byte (- reads stdin). Keeps it out of shell history | - | No |
| `--value-stdin` | Read the value from stdin, e.g. piped from a secret manager | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

#### `environments vars delete <key>` (alias: `rm`, `unset`)

Delete an environment variable

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-e, --environment <name>` | Delete only from specific environment | - | No |
| `-f, --force` | Skip confirmation | - | No |

#### `environments vars import [file]`

Import environment variables from a .env file

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-e, --environments <names>` | Comma-separated environment names | - | No |
| `--overwrite` | Overwrite existing variables | - | No |

#### `environments vars export`

Export environment variables to .env format

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-e, --environment <name>` | Export from specific environment | - | No |
| `-o, --output <file>` | Write to file instead of stdout | - | No |

### `environments resources <environment>`

View or set CPU/memory resources for an environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--cpu <millicores>` | CPU limit in millicores (1000 = 1 core, e.g., 500 = 0.5 CPU) | - | No |
| `--memory <mb>` | Memory limit in MB (e.g., 512) | - | No |
| `--cpu-request <millicores>` | CPU request in millicores (recorded; not currently enforced) | - | No |
| `--memory-request <mb>` | Memory request in MB (recorded; not currently enforced) | - | No |
| `--json` | Output in JSON format | - | No |

### `environments timeouts <environment>`

View or set upstream request/idle timeouts for an environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--request <seconds>` | Timeout for regular (non-streaming) HTTP requests, in seconds | - | No |
| `--sse-idle <seconds>` | Idle timeout for Server-Sent Events streams, in seconds | - | No |
| `--websocket-idle <seconds>` | Idle timeout for WebSocket connections, in seconds | - | No |
| `--inherit` | Clear all three overrides (inherit the project/global defaults) | - | No |
| `--json` | Output in JSON format | - | No |

### `environments force-https <environment>`

View or set the HTTP to HTTPS redirect override for an environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--enable` | Always redirect plain HTTP to HTTPS, even without a local certificate | - | No |
| `--disable` | Never redirect: keep serving this environment over plain HTTP | - | No |
| `--inherit` | Clear the override and follow the proxy default | - | No |
| `--json` | Output in JSON format | - | No |

### `environments scale`

View or set the number of replicas for an environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-e, --environment <env>` | Environment name or slug | `production` | No |
| `-r, --replicas <count>` | Number of replicas to set | - | No |
| `--load-balancing <json>` | Replica routing policy as JSON; null restores project inheritance | - | No |
| `--json` | Output in JSON format | - | No |

### `environments placement`

Where the scheduler would run an environment's replicas, and why

**Subcommands:**

- `explain` - Show the nodes each replica would run on now, the eligible nodes ranked, and the ones excluded with the reason
- `recommend` - Recommend target nodes from where the environment actually ran (recommended, never applied)

#### `environments placement explain <environment>`

Show the nodes each replica would run on now, the eligible nodes ranked, and the ones excluded with the reason

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `--json` | Output in JSON format | - | No |

#### `environments placement recommend <environment>`

Recommend target nodes from where the environment actually ran (recommended, never applied)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `--window-days <days>` | How many days of history to consider (1-90, default 7) | - | No |
| `--json` | Output in JSON format | - | No |

### `environments isolation`

How an environment's replicas are isolated: a container (process) or a Firecracker microVM (micro_vm). Honoured only for environments whose deployments run on the workload plane

**Subcommands:**

- `show` - Show the isolation and whether it takes effect
- `set` - Set the isolation: process or micro_vm (a microVM replica only runs on a node that provides one)

#### `environments isolation show <environment>`

Show the isolation and whether it takes effect

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `--json` | Output in JSON format | - | No |

#### `environments isolation set <environment> <isolation>`

Set the isolation: process or micro_vm (a microVM replica only runs on a node that provides one)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `--json` | Output in JSON format | - | No |

### `environments volumes`

Persistent volumes mounted into an environment's replicas; a replica that mounts one is pinned to its node

**Subcommands:**

- `list` (`ls`) - List the environment's volumes, newest first
- `create` - Create a volume (attach it to mount it)
- `status` - Show whether the next deploy mounts the attached volumes, and what to fix if not
- `attach` - Mount a volume (id or name) into every replica at --mount-path
- `detach` - Stop mounting a volume (id or name); its data is kept
- `rm` (`delete`) - Delete a volume (id or name), and its data unless it was created with --retain

#### `environments volumes list <environment>` (alias: `ls`)

List the environment's volumes, newest first

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `--page <page>` | Page number (default 1) | - | No |
| `--page-size <size>` | Results per page (default 20, max 100) | - | No |
| `--json` | Output in JSON format | - | No |

#### `environments volumes create <environment>`

Create a volume (attach it to mount it)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `-n, --name <name>` | Volume name: 2-64 characters of a-z, 0-9, "_", "." or "-" | - | Yes |
| `--size-mb <mb>` | Size in MB, when the backend supports a size | - | No |
| `--retain` | Keep the data when the volume is deleted | - | No |
| `--json` | Output in JSON format | - | No |

#### `environments volumes status <environment>`

Show whether the next deploy mounts the attached volumes, and what to fix if not

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `--json` | Output in JSON format | - | No |

#### `environments volumes attach <environment> <volume>`

Mount a volume (id or name) into every replica at --mount-path

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `--mount-path <path>` | Absolute path inside each replica | - | Yes |
| `--read-only` | Mount it read-only | - | No |
| `--json` | Output in JSON format | - | No |

#### `environments volumes detach <environment> <volume>`

Stop mounting a volume (id or name); its data is kept

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `--json` | Output in JSON format | - | No |

#### `environments volumes rm <environment> <volume>` (alias: `delete`)

Delete a volume (id or name), and its data unless it was created with --retain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation (alias for --force) | - | No |
| `--json` | Output in JSON format | - | No |

### `environments ingress`

Whether visitors must sign in to Web.Casa to open an environment

**Subcommands:**

- `show` - Show the login requirement and whether the proxy enforces it now
- `set` - Require visitors to sign in to Web.Casa, or stop requiring it

#### `environments ingress show <environment>`

Show the login requirement and whether the proxy enforces it now

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `--json` | Output in JSON format | - | No |

#### `environments ingress set <environment>`

Require visitors to sign in to Web.Casa, or stop requiring it

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `--require-login` | Require sign-in only when ingress mode is enforce. Check login_enforced in JSON output or Enforced now in text output | - | No |
| `--no-require-login` | Visitors do not need to sign in | - | No |
| `--json` | Output in JSON format | - | No |

### `environments crons`

Manage cron jobs

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-e, --environment <env>` | Environment name or slug | - | Yes |

**Subcommands:**

- `list` (`ls`) - List cron jobs for an environment
- `show` - Show cron job details
- `executions` (`execs`) - Show cron job execution history

#### `environments crons list` (alias: `ls`)

List cron jobs for an environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `environments crons show`

Show cron job details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Cron job ID | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `environments crons executions` (alias: `execs`)

Show cron job execution history

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Cron job ID | - | Yes |
| `--page <page>` | Page number | `1` | No |
| `--per-page <count>` | Items per page | `20` | No |
| `--json` | Output in JSON format | - | No |

### `environments create-ingress-login-grant`

Create ingress login grant

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--host <value>` | The hostname, without a port [required] | - | No |
| `--next <value>` | Path on the host to return to | - | No |
| `--owner-id <n>` | Body field owner_id [required] | - | No |
| `--owner-kind <value>` | 'environment' or 'sandbox' (a sandbox preview host) [required] | - | No |
| `--port <n>` | The port the visitor reached the host on, when the proxy's request carries one (it leaves out the scheme's... | - | No |
| `--scheme <value>` | 'http' or 'https': how the visitor reached the host [required] | - | No |
| `--sig <value>` | Body field sig [required] | - | No |
| `--ts <n>` | Unix seconds the proxy signed the request at [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `environments sleep <env-id>`

Sleep an on-demand environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `environments wake <env-id>`

Wake a sleeping on-demand environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `environments health`

Health commands

**Subcommands:**

- `get-runtime` - Get runtime health
- `update-runtime` - Update runtime health
- `get-project-runtime-health` - Get project runtime health

#### `environments health get-runtime <environment-id>`

Get runtime health

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `environments health update-runtime <environment-id>`

Update runtime health

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--enabled` | Body field enabled [required] | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--paused` | Body field paused [required] | - | No |
| `--no-paused` | Set paused to false | - | No |
| `--required-healthy <n>` | Body field required_healthy | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `environments health get-project-runtime-health`

Get project runtime health

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `environments settings <env-id>`

Change any setting of one environment (by its numeric ID); flags left out keep their value. `resources`, `timeouts` and `force-https` cover the common ones by name

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--branch <value>` | Branch this environment deploys | - | No |
| `--automatic-deploy` | Deploy automatically on push | - | No |
| `--no-automatic-deploy` | Set automatic_deploy to false | - | No |
| `--protected` | Never deploy this environment automatically from a push | - | No |
| `--no-protected` | Set protected to false | - | No |
| `--replicas <n>` | Container replicas | - | No |
| `--cpu-limit <n>` | CPU limit per container, in microcores | - | No |
| `--cpu-request <n>` | CPU reserved per container, in microcores | - | No |
| `--memory-limit <n>` | Memory limit per container, in MB | - | No |
| `--memory-request <n>` | Memory reserved per container, in MB | - | No |
| `--exposed-port <n>` | Port the container listens on (overrides the project's) | - | No |
| `--anti-affinity` | Spread replicas across different nodes | - | No |
| `--no-anti-affinity` | Set anti_affinity to false | - | No |
| `--target-nodes <n>` | Only deploy to this node ID (repeatable) (repeatable) | - | No |
| `--target-labels <json>` | Only deploy to nodes with these labels, as JSON, e.g. {"region":"eu"} (JSON) | - | No |
| `--target-ssh-server-id <n>` | Only deploy to this verified agentless SSH server ID (overrides the project's) | - | No |
| `--build-location <value>` | Where a source deployment's image is built (one of: control_plane, node, ci) | - | No |
| `--cross-architecture-builds` | Build one image per architecture the eligible nodes run | - | No |
| `--no-cross-architecture-builds` | Set cross_architecture_builds to false | - | No |
| `--on-demand` | Start containers on the first request and stop them when idle | - | No |
| `--no-on-demand` | Set on_demand to false | - | No |
| `--idle-timeout-seconds <n>` | Idle seconds (60-86400) before an on-demand environment stops | - | No |
| `--wake-timeout-seconds <n>` | Seconds (5-120) to wait for an on-demand environment to wake | - | No |
| `--health <json>` | Health check settings as JSON, e.g. {"path":"/healthz"} (JSON) | - | No |
| `--health-check-timeout-seconds <n>` | Seconds (30-3600) a new deployment's containers get to become ready | - | No |
| `--stop-timeout-seconds <n>` | Seconds (1-3600) the previous deployment gets to finish in-flight requests | - | No |
| `--load-balancing <json>` | Load balancing settings as JSON (JSON) | - | No |
| `--max-concurrent-connections <n>` | Cap on concurrent requests to this environment's upstream (0 = unlimited) | - | No |
| `--request-timeout-seconds <n>` | HTTP request timeout, in seconds | - | No |
| `--sse-idle-timeout-seconds <n>` | Idle timeout of SSE streams, in seconds | - | No |
| `--websocket-idle-timeout-seconds <n>` | Idle timeout of WebSocket connections, in seconds | - | No |
| `--force-https` | Redirect HTTP to HTTPS | - | No |
| `--no-force-https` | Set force_https to false | - | No |
| `--password-stdin` | Password visitors must enter to open the environment (read from stdin) | - | No |
| `--password-file <path>` | Password visitors must enter to open the environment (read from a file) | - | No |
| `--security <json>` | Security settings (headers, rate limits) as JSON (JSON) | - | No |
| `--attack-mode` | Ask visitors to solve a CAPTCHA | - | No |
| `--no-attack-mode` | Set attack_mode to false | - | No |
| `--shield-mode <value>` | How Shield acts on its verdicts (one of: off, log, selective, attack) | - | No |
| `--shield-exempt-paths <value>` | Path Shield never challenges, e.g. /api/* (repeatable; replaces the list) (repeatable) | - | No |
| `--performance-metrics-enabled` | Collect web performance metrics | - | No |
| `--no-performance-metrics-enabled` | Set performance_metrics_enabled to false | - | No |
| `--session-recording-enabled` | Record visitor sessions | - | No |
| `--no-session-recording-enabled` | Set session_recording_enabled to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

## `providers` (alias: `provider`)

Manage Git providers

**Subcommands:**

- `list` (`ls`) - List configured Git providers
- `add` - Add a new Git provider
- `remove` (`rm`) - Remove a Git provider
- `show` - Show Git provider details
- `activate` - Activate a Git provider
- `deactivate` - Deactivate a Git provider
- `safe-delete` - Safely delete a Git provider (checks dependencies first)
- `deletion-check` - Check if a Git provider can be safely deleted
- `git` - Manage Git providers
- `connections` (`conn`) - Manage Git provider connections
- `public-repos` - Public repos commands
- `repos` - Repos commands

### `providers list` (alias: `ls`)

List configured Git providers

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `providers add`

Add a new Git provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --provider <provider>` | Provider type (github, gitlab, bitbucket, gitea, generic) | - | No |
| `-n, --name <name>` | Provider name | - | No |
| `-t, --token <token>` | Personal access token (or Bitbucket access token / app password) | - | No |
| `--base-url <url>` | Instance base URL (GitLab/Gitea self-hosted; required for gitea) | - | No |
| `--username <username>` | Bitbucket username (selects app-password auth) | - | No |
| `--password <password>` | Bitbucket app password (used with --username) | - | No |
| `--clone-url <url>` | HTTPS clone URL (generic provider) | - | No |
| `--token-username <username>` | HTTP Basic username for the token (generic; default x-access-token) | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |
| `--token-file <path>` | Read the access token from a file (- reads stdin) instead of --token | - | No |
| `--token-stdin` | Read the access token from stdin instead of --token | - | No |
| `--password-file <path>` | Read the Bitbucket app password from a file (- reads stdin) instead of --password | - | No |
| `--password-stdin` | Read the Bitbucket app password from stdin instead of --password | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

### `providers remove` (alias: `rm`)

Remove a Git provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `providers show`

Show Git provider details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `providers activate`

Activate a Git provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |

### `providers deactivate`

Deactivate a Git provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |

### `providers safe-delete`

Safely delete a Git provider (checks dependencies first)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `providers deletion-check`

Check if a Git provider can be safely deleted

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `providers git`

Manage Git providers

**Subcommands:**

- `connect` - Connect a Git provider (github, gitlab, bitbucket, gitea, generic)
- `repos` - List available repositories
- `complete-connection-reauthorization` - Complete connection reauthorization
- `reauthorize-connection` - Reauthorize connection
- `create` - Create a new git provider configuration
- `start-github-manifest-flow` - Start creating a GitHub App from a manifest
- `create-gitlab-oauth` - Create a GitLab OAuth provider
- `update-credentials` - Partially update credentials for an existing git provider
- `list-repositories-by` - List all repositories for a specific provider
- `get-all-repositories-by-name` - Get all repositories with same owner/name from all git providers
- `get-repository-preset-by-name` - Get repository preset by owner and name
- `get-repository-compose-services-live` - Parse a compose file's services for a connected repository, live
- `get-repository-compose-preview` - Render a redacted effective Compose preview for a connected repository
- `get-repository-env-example-live` - Detect and parse a '.env.example'-style file for a connected repository
- `get-repository-by-id` - Get repository by ID

#### `providers git connect`

Connect a Git provider (github, gitlab, bitbucket, gitea, generic)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --provider <provider>` | Provider type (github, gitlab, bitbucket, gitea, generic) | - | Yes |
| `-n, --name <name>` | Provider name | - | No |
| `-t, --token <token>` | Personal access token (or Bitbucket access token / app password) | - | No |
| `--base-url <url>` | Instance base URL (GitLab/Gitea self-hosted; required for gitea) | - | No |
| `--username <username>` | Bitbucket username (selects app-password auth) | - | No |
| `--password <password>` | Bitbucket app password (used with --username) | - | No |
| `--clone-url <url>` | HTTPS clone URL (generic provider) | - | No |
| `--token-username <username>` | HTTP Basic username for the token (generic; default x-access-token) | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |
| `--token-file <path>` | Read the access token from a file (- reads stdin) instead of --token | - | No |
| `--token-stdin` | Read the access token from stdin instead of --token | - | No |
| `--password-file <path>` | Read the Bitbucket app password from a file (- reads stdin) instead of --password | - | No |
| `--password-stdin` | Read the Bitbucket app password from stdin instead of --password | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

#### `providers git repos`

List available repositories

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Connection ID (lists every synced repository if omitted) | - | No |
| `--json` | Output in JSON format | - | No |
| `--search <term>` | Search repositories by name | - | No |
| `--page <n>` | Page number | - | No |
| `--per-page <n>` | Items per page (max: 100) | - | No |
| `--sort <field>` | Sort by field (name, created_at, updated_at, stars) | - | No |
| `--direction <dir>` | Sort direction: asc or desc | - | No |
| `--language <lang>` | Filter by programming language | - | No |
| `--owner <owner>` | Filter by repository owner | - | No |
| `--updated-after <value>` | Only repositories updated on or after this time (RFC 3339) | - | No |
| `--preset <value>` | Only repositories detected as this preset (e.g. nextjs); not with --id | - | No |
| `--git-provider-connection-id <n>` | Only repositories of this connection; not with --id | - | No |

#### `providers git complete-connection-reauthorization`

Complete connection reauthorization

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--code <value>` | Empty when the user cancelled at the provider; the state is still consumed [required] | - | No |
| `--state <value>` | Body field state [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers git reauthorize-connection <connection-id>`

Reauthorize connection

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `providers git create`

Create a new git provider configuration

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--config <json>` | Body field config (JSON) [required] | - | No |
| `--enabled` | Body field enabled | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--name <value>` | Body field name [required] | - | No |
| `--provider-type <value>` | Body field provider_type [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers git start-github-manifest-flow`

Start creating a GitHub App from a manifest

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `providers git create-gitlab-oauth`

Create a GitLab OAuth provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--base-url <value>` | Body field base_url | - | No |
| `--client-id <value>` | Body field client_id [required] | - | No |
| `--client-secret-stdin` | A credential [required] (read from stdin) | - | No |
| `--client-secret-file <path>` | A credential [required] (read from a file) | - | No |
| `--name <value>` | Body field name [required] | - | No |
| `--redirect-uri <value>` | Body field redirect_uri [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers git update-credentials <provider-id>`

Partially update credentials for an existing git provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--app-id <value>` | Application ID (GitHub App integer as string; GitLab App string) | - | No |
| `--app-secret-stdin` | A credential (read from stdin) | - | No |
| `--app-secret-file <path>` | A credential (read from a file) | - | No |
| `--client-id <value>` | OAuth client ID (GitLab OAuth, GitHub App) | - | No |
| `--client-secret-stdin` | A credential (read from stdin) | - | No |
| `--client-secret-file <path>` | A credential (read from a file) | - | No |
| `--password-stdin` | A credential (read from stdin) | - | No |
| `--password-file <path>` | A credential (read from a file) | - | No |
| `--private-key-stdin` | A credential (read from stdin) | - | No |
| `--private-key-file <path>` | A credential (read from a file) | - | No |
| `--public-key <value>` | SSH public key (one OpenSSH line) of an SSH-key provider | - | No |
| `--redirect-uri <value>` | OAuth redirect URI (GitLab OAuth / GitLab App) | - | No |
| `--token-stdin` | A credential (read from stdin) | - | No |
| `--token-file <path>` | A credential (read from a file) | - | No |
| `--username <value>` | Username of a basic-auth provider (generic Git server, Bitbucket app password) | - | No |
| `--webhook-secret-stdin` | A credential (read from stdin) | - | No |
| `--webhook-secret-file <path>` | A credential (read from a file) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers git list-repositories-by <provider-id>`

List all repositories for a specific provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--page <n>` | Page number for pagination | - | No |
| `--per-page <n>` | Number of items per page (max 100) | - | No |
| `--sort <value>` | Sort field (name, created_at, updated_at, stars, watchers, size, issues) | - | No |
| `--direction <value>` | Sort direction (asc, desc) | - | No |
| `--search <value>` | Search term to filter repositories | - | No |
| `--owner <value>` | Filter by repository owner | - | No |
| `--language <value>` | Filter by programming language | - | No |
| `--private` | Filter by private status (true/false) | - | No |
| `--no-private` | Set private to false | - | No |
| `--preset <value>` | Cached default-branch preset slug; __undetected__ means not inspected | - | No |
| `--updated-after <value>` | Updated on or after this RFC3339 timestamp | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers git get-all-repositories-by-name <owner> <name>`

Get all repositories with same owner/name from all git providers

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `providers git get-repository-preset-by-name <owner> <name>`

Get repository preset by owner and name

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--branch <value>` | Git branch to check (defaults to repository's default branch) | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers git get-repository-compose-services-live <repository-id>`

Parse a compose file's services for a connected repository, live

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--branch <value>` | Git branch to check (defaults to repository's default branch) | - | No |
| `--path <value>` | Compose file path to fetch and parse [required] | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers git get-repository-compose-preview <repository-id>`

Render a redacted effective Compose preview for a connected repository

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--branch <value>` | Body field branch | - | No |
| `--compose-override <value>` | Body field composeOverride | - | No |
| `--environment-id <n>` | Environment whose variables resolve '${VAR}'; defaults to the project's production environment | - | No |
| `--excluded-services <value>` | Body field excludedServices (repeatable) | - | No |
| `--path <value>` | Body field path [required] | - | No |
| `--preview-policy <json>` | Advisory preview only (JSON) | - | No |
| `--project-id <n>` | The project this Compose file deploys | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers git get-repository-env-example-live <repository-id>`

Detect and parse a '.env.example'-style file for a connected repository

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--branch <value>` | Git branch to check (defaults to repository's default branch) | - | No |
| `--root-directory <value>` | Project root directory to search (defaults to repository root) | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers git get-repository-by-id <repository-id>`

Get repository by ID

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `providers connections` (alias: `conn`)

Manage Git provider connections

**Subcommands:**

- `list` (`ls`) - List all Git connections
- `get` - Show one Git connection: account, health and sync state
- `show` - Show connection details for a provider
- `delete` (`rm`) - Delete a Git connection
- `activate` - Activate a Git connection
- `deactivate` - Deactivate a Git connection
- `sync` - Sync repositories for a Git connection
- `update-token` - Update access token for a Git connection
- `validate` - Validate a Git connection
- `run-health-check` - Run an on-demand health check for a git connection
- `create-repository` - Create an empty repository through one of your git connections
- `commit-repository-files` - Commit files to a repository through one of your git connections
- `open-repository-pull-request` - Open a pull request through one of your git connections

#### `providers connections list` (alias: `ls`)

List all Git connections

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |
| `--page <n>` | Page number | - | No |
| `--per-page <n>` | Items per page (default: 30, max: 100) | - | No |
| `--sort <field>` | Sort by field (created_at, updated_at, account_name) | - | No |
| `--direction <dir>` | Sort direction: asc or desc (default: desc) | - | No |

#### `providers connections get`

Show one Git connection: account, health and sync state

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Connection ID | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `providers connections show`

Show connection details for a provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `providers connections delete` (alias: `rm`)

Delete a Git connection

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Connection ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

#### `providers connections activate`

Activate a Git connection

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Connection ID | - | Yes |

#### `providers connections deactivate`

Deactivate a Git connection

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Connection ID | - | Yes |

#### `providers connections sync`

Sync repositories for a Git connection

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Connection ID | - | Yes |

#### `providers connections update-token`

Update access token for a Git connection

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Connection ID | - | Yes |
| `-t, --token <token>` | New access token (prefer --token-file or --token-stdin, which keep it out of shell history) | - | No |
| `--refresh-token <token>` | New refresh token, for providers whose access tokens expire (prefer --refresh-token-file or --refresh-token-stdin) | - | No |
| `--token-file <path>` | Read the new access token from a file (- reads stdin) instead of --token | - | No |
| `--token-stdin` | Read the new access token from stdin instead of --token | - | No |
| `--refresh-token-file <path>` | Read the new refresh token from a file (- reads stdin) instead of --refresh-token | - | No |
| `--refresh-token-stdin` | Read the new refresh token from stdin instead of --refresh-token | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

#### `providers connections validate`

Validate a Git connection

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Connection ID | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `providers connections run-health-check <connection-id>`

Run an on-demand health check for a git connection

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `providers connections create-repository <connection-id>`

Create an empty repository through one of your git connections

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--description <value>` | Short description, up to 350 characters | - | No |
| `--name <value>` | Repository name: letters, digits, '-', '_' and '.', up to 100 characters [required] | - | No |
| `--owner <value>` | Account or organization to create it under | - | No |
| `--private` | Whether the repository is private | - | No |
| `--no-private` | Set private to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers connections commit-repository-files <connection-id> <owner> <repo>`

Commit files to a repository through one of your git connections

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--branch <value>` | Branch to commit to | - | No |
| `--files <json>` | Files to add or overwrite (1-100, at most 5 MiB in total) (JSON) [required] | - | No |
| `--message <value>` | Commit message (at most 500 bytes) [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers connections open-repository-pull-request <connection-id> <owner> <repo>`

Open a pull request through one of your git connections

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--base-branch <value>` | Branch to merge into | - | No |
| `--body-body <value>` | Body field body | - | No |
| `--head-branch <value>` | Branch holding the changes [required] | - | No |
| `--title <value>` | Body field title [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `providers public-repos`

Public repos commands

**Subcommands:**

- `get-repository` - Get information about a public repository (supports GitHub and GitLab)
- `get-branches` - Get branches for a public repository (supports GitHub and GitLab)
- `get-branch` - Look up one branch of a public repository exactly, even past the branch listing's cap (404 if it does not exist)
- `get-compose-services` - Parse a compose file's services for a public repository (supports GitHub and GitLab)
- `get-compose-preview` - Render a redacted effective Compose preview for a public repository
- `detect-env-example` - Detect and parse a '.env.example'-style file for a public repository (supports GitHub and GitLab)

#### `providers public-repos get-repository <provider> <owner> <repo>`

Get information about a public repository (supports GitHub and GitLab)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--base-url <value>` | HTTPS/443 origin of a self-hosted GitLab instance | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers public-repos get-branches <provider> <owner> <repo>`

Get branches for a public repository (supports GitHub and GitLab)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--base-url <value>` | HTTPS/443 origin of a self-hosted GitLab instance | - | No |
| `--fresh` | Force fetch fresh data, bypassing cache (default: false) | - | No |
| `--no-fresh` | Set fresh to false | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers public-repos get-branch <provider> <owner> <repo>`

Look up one branch of a public repository exactly, even past the branch listing's cap (404 if it does not exist)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--base-url <value>` | HTTPS/443 origin of a self-hosted GitLab instance | - | No |
| `--name <value>` | Branch name to look up [required] | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers public-repos get-compose-services <provider> <owner> <repo>`

Parse a compose file's services for a public repository (supports GitHub and GitLab)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--base-url <value>` | HTTPS/443 origin of a self-hosted GitLab instance | - | No |
| `--branch <value>` | Branch to read the compose file from (default: repository's default branch) | - | No |
| `--path <value>` | Compose file path to fetch and parse (from the 'compose_files' list '/preset' already returned, or a... [required] | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers public-repos get-compose-preview <provider> <owner> <repo>`

Render a redacted effective Compose preview for a public repository

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--base-url <value>` | HTTPS/443 origin of a self-hosted GitLab instance | - | No |
| `--branch <value>` | Body field branch | - | No |
| `--compose-override <value>` | Body field composeOverride | - | No |
| `--excluded-services <value>` | Body field excludedServices (repeatable) | - | No |
| `--path <value>` | Body field path [required] | - | No |
| `--preview-policy <json>` | Advisory preview only (JSON) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers public-repos detect-env-example <provider> <owner> <repo>`

Detect and parse a '.env.example'-style file for a public repository (supports GitHub and GitLab)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--base-url <value>` | HTTPS/443 origin of a self-hosted GitLab instance | - | No |
| `--branch <value>` | Branch name to inspect (default: repository's default branch) | - | No |
| `--root-directory <value>` | Project root directory to search (default: repository root) | - | No |
| `--json` | Output in JSON format | - | No |

### `providers repos`

Repos commands

**Subcommands:**

- `get-repository-branches` - Get repository branches
- `get-repository-branch` - Look up one branch of a repository exactly, even past the branch listing's cap (404 if it does not exist)
- `get-repository-tags` - Get repository tags
- `get-branches-by-repository-id` - Get repository branches by repository ID
- `check-commit-exists` - Check if a commit exists in a repository
- `get-tags-by-repository-id` - Get repository tags by repository ID

#### `providers repos get-repository-branches <owner> <repo>`

Get repository branches

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--connection-id <n>` | Git provider connection ID (required when multiple connections have the same repo) [required] | - | No |
| `--fresh` | Force fetch fresh data, bypassing cache (default: false) | - | No |
| `--no-fresh` | Set fresh to false | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers repos get-repository-branch <owner> <repo>`

Look up one branch of a repository exactly, even past the branch listing's cap (404 if it does not exist)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--connection-id <n>` | Git provider connection ID [required] | - | No |
| `--name <value>` | Branch name to look up [required] | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers repos get-repository-tags <owner> <repo>`

Get repository tags

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--connection-id <n>` | Git provider connection ID (required when multiple connections have the same repo) [required] | - | No |
| `--fresh` | Force fetch fresh data, bypassing cache (default: false) | - | No |
| `--no-fresh` | Set fresh to false | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers repos get-branches-by-repository-id <repository-id>`

Get repository branches by repository ID

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--fresh` | Force fetch fresh data, bypassing cache (default: false) | - | No |
| `--no-fresh` | Set fresh to false | - | No |
| `--json` | Output in JSON format | - | No |

#### `providers repos check-commit-exists <repository-id> <commit-sha>`

Check if a commit exists in a repository

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `providers repos get-tags-by-repository-id <repository-id>`

Get repository tags by repository ID

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--fresh` | Force fetch fresh data, bypassing cache (default: false) | - | No |
| `--no-fresh` | Set fresh to false | - | No |
| `--json` | Output in JSON format | - | No |

## `backups` (alias: `backup`)

Manage backup schedules and backups

**Subcommands:**

- `schedules` (`schedule`) - Manage backup schedules
- `sources` (`source`) - Manage S3 backup sources
- `list` (`ls`) - List backups for a schedule
- `show` - Show backup details
- `delete` (`rm`) - Permanently delete one terminal backup
- `cleanup` - Delete backups expired by their schedule retention policy
- `run-service` - Run a backup for an external service
- `list-alerts` - List open backup alerts
- `get-external-service-capability` - Report whether an existing service can produce a Cloud-restorable backup
- `list-external-service` - List all backups for a specific external service (DB-only, no S3 scan)
- `list-service-schedules` - List the schedules that target a specific external service
- `test-s3-connection-preview` - Test S3 connectivity against a prospective source configuration (before creating it)
- `set-default-s3-source` - Mark an S3 source as the default
- `test-s3-source-connection` - Test connectivity to an existing S3 source using its stored credentials
- `cancel-schedule-run` - Cancel every non-terminal child backup belonging to a schedule run
- `list-schedule-run-jobs` - List the individual backup jobs for a single scheduler run
- `update-schedule` - Update a backup schedule (partial update)
- `run-schedule-now` - Immediately fan-out a run for the given schedule (Run Now)
- `list-schedule-runs` - Paginated run history for a backup schedule (one row per scheduler tick)
- `list-schedule-services` - List the external services attached to a backup schedule
- `attach-schedule-services` - Attach one or more external services to a backup schedule
- `detach-schedule-service` - Detach a single external service from a backup schedule
- `cancel` - Cancel a single in-flight backup
- `list-children` - List the external-service child backups that belong to a parent backup

### `backups schedules` (alias: `schedule`)

Manage backup schedules

**Subcommands:**

- `list` (`ls`) - List backup schedules
- `create` - Create a backup schedule
- `show` - Show backup schedule details
- `enable` - Enable a backup schedule
- `disable` - Disable a backup schedule
- `delete` (`rm`) - Delete a backup schedule

#### `backups schedules list` (alias: `ls`)

List backup schedules

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `backups schedules create`

Create a backup schedule

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | Schedule name | - | No |
| `-t, --type <type>` | Backup type (full, incremental) | - | No |
| `-s, --schedule <cron>` | Schedule expression: six-field cron with seconds first, e.g. "0 0 2 * * *" | - | No |
| `-r, --retention <days>` | Retention period in days | - | No |
| `-d, --description <desc>` | Description | - | No |
| `--s3-source-id <id>` | S3 Source ID | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |
| `--target-all-services` | Back up every external service (the default when no --service-ids) | - | No |
| `--no-target-all-services` | Set target_all_services to false | - | No |
| `--service-ids <n>` | Back up only these external services (repeatable) (repeatable) | - | No |
| `--include-control-plane` | Also back up Web.Casa's own database | - | No |
| `--no-include-control-plane` | Set include_control_plane to false | - | No |
| `--max-runtime-secs <n>` | Cancel a run that takes longer than this | - | No |

#### `backups schedules show`

Show backup schedule details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Schedule ID | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `backups schedules enable`

Enable a backup schedule

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Schedule ID | - | Yes |

#### `backups schedules disable`

Disable a backup schedule

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Schedule ID | - | Yes |

#### `backups schedules delete` (alias: `rm`)

Delete a backup schedule

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Schedule ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `backups sources` (alias: `source`)

Manage S3 backup sources

**Subcommands:**

- `list` (`ls`) - List S3 sources
- `create` - Create an S3 source
- `show` - Show S3 source details
- `update` - Update an S3 source
- `remove` (`rm`) - Delete an S3 source
- `backups` - List backups for an S3 source
- `run` - Trigger a backup for an S3 source

#### `backups sources list` (alias: `ls`)

List S3 sources

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `backups sources create`

Create an S3 source

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | Source name | - | No |
| `--bucket <bucket>` | S3 bucket name | - | No |
| `--region <region>` | S3 region | - | No |
| `--endpoint <endpoint>` | S3 endpoint (for S3-compatible services) | - | No |
| `--access-key <key>` | Access key ID | - | No |
| `--secret-key <key>` | Secret access key | - | No |
| `--prefix <prefix>` | Bucket path/prefix | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |
| `--use-tls` | Connect to the endpoint over TLS (default true) | - | No |
| `--no-use-tls` | Set use_tls to false | - | No |
| `--worker-credentials <json>` | Separate credentials the backup workers use, as JSON (JSON) | - | No |
| `--backing-service-id <n>` | The external service (S3/MinIO) that hosts this bucket | - | No |
| `--is-default` | Make this the default backup destination | - | No |
| `--no-is-default` | Set is_default to false | - | No |
| `--secret-key-file <path>` | Read the S3 secret access key from a file (- reads stdin) instead of --secret-key | - | No |
| `--secret-key-stdin` | Read the S3 secret access key from stdin instead of --secret-key | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

#### `backups sources show`

Show S3 source details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | S3 source ID | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `backups sources update`

Update an S3 source

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | S3 source ID | - | Yes |
| `-n, --name <name>` | New source name | - | No |
| `--bucket <bucket>` | New S3 bucket name | - | No |
| `--region <region>` | New S3 region | - | No |
| `--endpoint <endpoint>` | New S3 endpoint | - | No |
| `--access-key <key>` | New access key ID | - | No |
| `--secret-key <key>` | New secret access key | - | No |
| `--prefix <prefix>` | New bucket path/prefix | - | No |
| `--use-tls` | Connect to the endpoint over TLS (default true) | - | No |
| `--no-use-tls` | Set use_tls to false | - | No |
| `--worker-credentials <json>` | Separate credentials the backup workers use, as JSON (JSON) | - | No |
| `--secret-key-file <path>` | Read the S3 secret access key from a file (- reads stdin) instead of --secret-key | - | No |
| `--secret-key-stdin` | Read the S3 secret access key from stdin instead of --secret-key | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

#### `backups sources remove` (alias: `rm`)

Delete an S3 source

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | S3 source ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

#### `backups sources backups`

List backups for an S3 source

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | S3 source ID | - | Yes |
| `--json` | Output in JSON format | - | No |
| `--include-s3-scan` | Also list backups found in the bucket that this server has no record of | - | No |
| `--no-include-s3-scan` | Set include_s3_scan to false | - | No |

#### `backups sources run`

Trigger a backup for an S3 source

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | S3 source ID | - | Yes |

### `backups list` (alias: `ls`)

List backups for a schedule

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--schedule-id <id>` | Schedule ID | - | Yes |
| `--page <n>` | Page number (default: 1) | - | No |
| `--page-size <n>` | Items per page (default: 20, max: 100) | - | No |
| `--json` | Output in JSON format | - | No |

### `backups show`

Show backup details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Backup ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `backups delete` (alias: `rm`)

Permanently delete one terminal backup

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Backup UUID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `backups cleanup`

Delete backups expired by their schedule retention policy

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--dry-run` | Preview expired backups without deleting them | - | No |
| `--schedule-id <id>` | Limit cleanup to one schedule | - | No |
| `-y, --yes` | Skip confirmation prompt | - | No |
| `--json` | Output the cleanup report as JSON | - | No |

### `backups run-service`

Run a backup for an external service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | External service ID | - | Yes |
| `--s3-source-id <id>` | S3 source ID to store the backup | - | Yes |
| `-t, --type <type>` | Backup type (e.g., full, incremental) | - | No |
| `--confirm-restart` | Allow the backup to restart the database (PostgreSQL with WAL archiving off restarts once to turn it on) | - | No |

### `backups list-alerts`

List open backup alerts

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `backups get-external-service-capability <id>`

Report whether an existing service can produce a Cloud-restorable backup

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `backups list-external-service <service-id>`

List all backups for a specific external service (DB-only, no S3 scan)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--page <n>` | Page number (1-based) | - | No |
| `--page-size <n>` | Items per page | - | No |
| `--json` | Output in JSON format | - | No |

### `backups list-service-schedules <service-id>`

List the schedules that target a specific external service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `backups test-s3-connection-preview`

Test S3 connectivity against a prospective source configuration (before creating it)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--access-key-id <value>` | Access key ID of the bucket's credentials, for example 'AKIA...' on AWS [required] | - | No |
| `--backing-service-id <n>` | Managed RustFS/S3 service that supplies this destination | - | No |
| `--bucket-name <value>` | Body field bucket_name [required] | - | No |
| `--bucket-path <value>` | Body field bucket_path [required] | - | No |
| `--endpoint <value>` | Optional endpoint for S3-compatible services like MinIO or RustFS, with or without a scheme | - | No |
| `--force-path-style` | Whether to use path-style addressing (default: true) | - | No |
| `--no-force-path-style` | Set force_path_style to false | - | No |
| `--is-default` | When true, make this the default source (will swap out any existing default) | - | No |
| `--no-is-default` | Set is_default to false | - | No |
| `--name <value>` | Body field name [required] | - | No |
| `--region <value>` | Body field region [required] | - | No |
| `--secret-key-stdin` | Secret access key that goes with the access key ID [required] (read from stdin) | - | No |
| `--secret-key-file <path>` | Secret access key that goes with the access key ID [required] (read from a file) | - | No |
| `--use-tls` | Whether the endpoint is reached over TLS | - | No |
| `--no-use-tls` | Set use_tls to false | - | No |
| `--worker-credentials <value>` | What a worker node may receive from an S3 source (ADR-102) (one of: scoped, allow_full) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `backups set-default-s3-source <id>`

Mark an S3 source as the default

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `backups test-s3-source-connection <id>`

Test connectivity to an existing S3 source using its stored credentials

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `backups cancel-schedule-run <id>`

Cancel every non-terminal child backup belonging to a schedule run

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `backups list-schedule-run-jobs <id>`

List the individual backup jobs for a single scheduler run

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `backups update-schedule <id>`

Update a backup schedule (partial update)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--description <value>` | New human-readable description | - | No |
| `--enabled` | Enable or disable the schedule | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--include-control-plane` | Toggle whether the control-plane backup is produced on every run | - | No |
| `--no-include-control-plane` | Set include_control_plane to false | - | No |
| `--max-runtime-secs <n>` | Per-schedule wall-clock timeout override (seconds) | - | No |
| `--name <value>` | New schedule name | - | No |
| `--retention-period <n>` | Days to retain backups produced by this schedule | - | No |
| `--schedule-expression <value>` | New cron expression with a leading seconds field ('sec min hour day-of-month month day-of-week', e.g. '0 0... | - | No |
| `--service-ids <n>` | Replace the explicit external-service selection atomically with the schedule update (repeatable) | - | No |
| `--tags <value>` | Replace the full tag list (repeatable) | - | No |
| `--target-all-services` | Toggle between "back up every database" ('true') and "back up only the explicit list" ('false') | - | No |
| `--no-target-all-services` | Set target_all_services to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `backups run-schedule-now <id>`

Immediately fan-out a run for the given schedule (Run Now)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `backups list-schedule-runs <id>`

Paginated run history for a backup schedule (one row per scheduler tick)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--page <n>` | Page number (1-based, defaults to 1, clamped to 1 if < 1) | - | No |
| `--page-size <n>` | Items per page (defaults to 20, clamped to 100 if > 100) | - | No |
| `--json` | Output in JSON format | - | No |

### `backups list-schedule-services <id>`

List the external services attached to a backup schedule

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `backups attach-schedule-services <id>`

Attach one or more external services to a backup schedule

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--service-ids <n>` | External service ids to attach (repeatable) [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `backups detach-schedule-service <id> <service-id>`

Detach a single external service from a backup schedule

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `backups cancel <id>`

Cancel a single in-flight backup

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `backups list-children <id>`

List the external-service child backups that belong to a parent backup

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

## `runtime-logs` (alias: `rlogs`)

View runtime container logs (use -f to follow in real-time)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-e, --environment <env>` | Environment name | `production` | No |
| `-c, --container <id>` | Container ID (partial match supported) | - | No |
| `-d, --deployment <id>` | Deployment ID, including failed retained containers | - | No |
| `-n, --tail <lines>` | Number of lines to tail | `1000` | No |
| `-t, --timestamps` | Show timestamps | - | No |
| `-f, --follow` | Follow log output (stream in real-time) | - | No |

## `notifications` (alias: `notify`)

Manage notification providers (Slack, Email, Webhook, Telegram, etc.)

**Subcommands:**

- `list` (`ls`) - List configured notification providers
- `add` - Add a new notification provider
- `update` - Update a notification provider
- `enable` - Enable a notification provider
- `disable` - Disable a notification provider
- `show` - Show notification provider details
- `remove` (`rm`) - Remove a notification provider
- `test` - Send a test notification
- `routes` - Manage severity-based notification routes (which providers receive which severities)
- `create-cloudflare-provider` - Create a new Cloudflare Email Sending notification provider
- `update-cloudflare-provider` - Update a Cloudflare Email Sending notification provider
- `create-email-provider` - Create a new Email notification provider
- `create-webhook-provider` - Create a new Webhook notification provider
- `update-webhook-provider` - Update a Webhook notification provider
- `reveal-provider-config` - Reveal notification provider config

### `notifications list` (alias: `ls`)

List configured notification providers

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |
| `--sort-by <value>` | Sort column (default created_at) | - | No |
| `--sort-order <value>` | Sort direction (one of: asc, desc) | - | No |

### `notifications add`

Add a new notification provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-t, --type <type>` | Provider type (slack, email, webhook, telegram) | - | No |
| `-n, --name <name>` | Provider name | - | No |
| `-w, --webhook-url <url>` | Webhook URL (for slack) | - | No |
| `-c, --channel <channel>` | Channel name (for slack, optional) | - | No |
| `--smtp-host <host>` | SMTP host (for email) | - | No |
| `--smtp-port <port>` | SMTP port (for email) | - | No |
| `--username <username>` | SMTP username (for email) | - | No |
| `--password <password>` | SMTP password (for email) | - | No |
| `--from-address <address>` | From email address (for email) | - | No |
| `--from-name <name>` | From display name (for email, optional) | - | No |
| `--to-addresses <addresses>` | Comma-separated recipient addresses (for email) | - | No |
| `--url <url>` | Webhook URL (for webhook) | - | No |
| `--method <method>` | HTTP method: POST, PUT, PATCH (for webhook, default: POST) | - | No |
| `--header <header>` | Request header "Name: value" (for webhook, repeatable) | - | No |
| `--bot-token <token>` | Bot token from @BotFather (for telegram) | - | No |
| `--chat-id <id>` | Chat ID, e.g. -1001234567890 or @channelname (for telegram) | - | No |
| `--topic-id <id>` | Forum topic ID (for telegram, optional) | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |
| `--webhook-url-file <path>` | Read the Slack webhook URL from a file (- reads stdin) instead of --webhook-url | - | No |
| `--webhook-url-stdin` | Read the Slack webhook URL from stdin instead of --webhook-url | - | No |
| `--password-file <path>` | Read the SMTP password from a file (- reads stdin) instead of --password | - | No |
| `--password-stdin` | Read the SMTP password from stdin instead of --password | - | No |
| `--bot-token-file <path>` | Read the Telegram bot token from a file (- reads stdin) instead of --bot-token | - | No |
| `--bot-token-stdin` | Read the Telegram bot token from stdin instead of --bot-token | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

### `notifications update`

Update a notification provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `-n, --name <name>` | New provider name | - | No |
| `--enabled <enabled>` | Enable or disable (true/false) | - | No |
| `-w, --webhook-url <url>` | Webhook URL (for slack) | - | No |
| `-c, --channel <channel>` | Channel name (for slack) | - | No |
| `--smtp-host <host>` | SMTP host (for email) | - | No |
| `--smtp-port <port>` | SMTP port (for email) | - | No |
| `--username <username>` | SMTP username (for email) | - | No |
| `--password <password>` | SMTP password (for email) | - | No |
| `--from-address <address>` | From email address (for email) | - | No |
| `--from-name <name>` | From display name (for email) | - | No |
| `--to-addresses <addresses>` | Comma-separated recipient addresses (for email) | - | No |
| `--url <url>` | Webhook URL (for webhook) | - | No |
| `--method <method>` | HTTP method: POST, PUT, PATCH (for webhook) | - | No |
| `--header <header>` | Request header "Name: value" (for webhook, repeatable; replaces the stored headers) | - | No |
| `--bot-token <token>` | Bot token from @BotFather (for telegram) | - | No |
| `--chat-id <id>` | Chat ID, e.g. -1001234567890 or @channelname (for telegram) | - | No |
| `--topic-id <id>` | Forum topic ID (for telegram; empty string clears it) | - | No |
| `--json` | Output in JSON format | - | No |
| `-y, --yes` | Skip confirmation prompts | - | No |
| `--webhook-url-file <path>` | Read the Slack webhook URL from a file (- reads stdin) instead of --webhook-url | - | No |
| `--webhook-url-stdin` | Read the Slack webhook URL from stdin instead of --webhook-url | - | No |
| `--password-file <path>` | Read the SMTP password from a file (- reads stdin) instead of --password | - | No |
| `--password-stdin` | Read the SMTP password from stdin instead of --password | - | No |
| `--bot-token-file <path>` | Read the Telegram bot token from a file (- reads stdin) instead of --bot-token | - | No |
| `--bot-token-stdin` | Read the Telegram bot token from stdin instead of --bot-token | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

### `notifications enable`

Enable a notification provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `notifications disable`

Disable a notification provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `notifications show`

Show notification provider details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `notifications remove` (alias: `rm`)

Remove a notification provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `notifications test`

Send a test notification

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |

### `notifications routes`

Manage severity-based notification routes (which providers receive which severities)

**Subcommands:**

- `list` (`ls`) - List notification routes
- `show` - Show notification route details
- `create` - Create a notification route
- `update` - Update a notification route
- `remove` (`rm`) - Remove a notification route
- `get-delivery-coverage` - Check whether a notification of the given severity would be delivered
- `test` - Send a test notification through a route to each of its providers

#### `notifications routes list` (alias: `ls`)

List notification routes

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |
| `--sort-by <value>` | Sort column (default created_at) | - | No |
| `--sort-order <value>` | Sort direction (one of: asc, desc) | - | No |

#### `notifications routes show`

Show notification route details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Route ID | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `notifications routes create`

Create a notification route

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | Route name | - | No |
| `--min-severity <severity>` | Minimum severity: debug, info, warning, error, critical, emergency | - | No |
| `--max-severity <severity>` | Maximum severity: debug, info, warning, error, critical, emergency | - | No |
| `--provider-ids <ids>` | Comma-separated notification provider IDs | - | No |
| `--enabled <enabled>` | Enable or disable (true/false, default: true) | - | No |
| `--json` | Output in JSON format | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |

#### `notifications routes update`

Update a notification route

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Route ID | - | Yes |
| `-n, --name <name>` | New route name | - | No |
| `--min-severity <severity>` | Minimum severity: debug, info, warning, error, critical, emergency | - | No |
| `--max-severity <severity>` | Maximum severity: debug, info, warning, error, critical, emergency | - | No |
| `--provider-ids <ids>` | Comma-separated notification provider IDs (replaces the current set) | - | No |
| `--enabled <enabled>` | Enable or disable (true/false) | - | No |
| `--json` | Output in JSON format | - | No |

#### `notifications routes remove` (alias: `rm`)

Remove a notification route

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Route ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

#### `notifications routes get-delivery-coverage`

Check whether a notification of the given severity would be delivered

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--severity <value>` | Severity of the notification to check: debug, info, warning, error, critical or emergency [required] | - | No |
| `--json` | Output in JSON format | - | No |

#### `notifications routes test <id>`

Send a test notification through a route to each of its providers

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `notifications create-cloudflare-provider`

Create a new Cloudflare Email Sending notification provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--config <json>` | Configuration for a Cloudflare Email Sending notification provider (JSON) [required] | - | No |
| `--enabled` | Body field enabled | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--name <value>` | Body field name [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `notifications update-cloudflare-provider <id>`

Update a Cloudflare Email Sending notification provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--config <json>` | Replacement configuration; omit to keep the stored one (JSON) | - | No |
| `--enabled` | Body field enabled | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--name <value>` | Body field name | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `notifications create-email-provider`

Create a new Email notification provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--config <json>` | Request-side SMTP config (JSON) [required] | - | No |
| `--enabled` | Body field enabled | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--name <value>` | Body field name [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `notifications create-webhook-provider`

Create a new Webhook notification provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--config <json>` | Configuration for a generic webhook notification provider (JSON) [required] | - | No |
| `--enabled` | Body field enabled | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--name <value>` | Body field name [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `notifications update-webhook-provider <id>`

Update a Webhook notification provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--config <json>` | Replacement configuration; omit to keep the stored one (JSON) | - | No |
| `--enabled` | Body field enabled | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--name <value>` | Body field name | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `notifications reveal-provider-config <id> <field>`

Reveal notification provider config

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

## `dns`

Manage DNS providers and Web.Casa-managed DNS records

**Subcommands:**

- `list` (`ls`) - List configured DNS providers
- `add` - Add a new DNS provider
- `show` - Show DNS provider details
- `remove` (`rm`) - Remove a DNS provider
- `test` - Test DNS provider connection
- `zones` - List available zones in a DNS provider
- `records` (`record`) - Manage A, AAAA and CNAME records on managed domains (ownership-guarded: Web.Casa only changes records it owns)

### `dns list` (alias: `ls`)

List configured DNS providers

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `dns add`

Add a new DNS provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-t, --type <type>` | Provider type (cloudflare, bunny, route53, digitalocean, namecheap, gcp, azure, manual) | - | No |
| `-n, --name <name>` | Provider name | - | No |
| `-d, --description <description>` | Provider description | - | No |
| `--api-token <token>` | API token (Cloudflare, DigitalOcean; prefer --api-token-stdin to keep it out of shell history) | - | No |
| `--api-token-stdin` | Read the API token from stdin | - | No |
| `--account-id <id>` | Cloudflare account ID (optional) | - | No |
| `--access-key-id <key>` | AWS access key ID | - | No |
| `--secret-access-key <secret>` | AWS secret access key (prefer --secret-access-key-stdin to keep it out of shell history) | - | No |
| `--secret-access-key-stdin` | Read the AWS secret access key from stdin | - | No |
| `--region <region>` | AWS region | - | No |
| `--api-user <user>` | Namecheap API user | - | No |
| `--api-key <key>` | API key (Bunny, Namecheap; prefer --api-key-stdin to keep it out of shell history) | - | No |
| `--api-key-stdin` | Read the Bunny or Namecheap API key from stdin | - | No |
| `--username <username>` | Namecheap username | - | No |
| `--client-ip <ip>` | Namecheap whitelisted client IP | - | No |
| `--project-id <id>` | GCP project ID | - | No |
| `--service-account-email <email>` | GCP service account email | - | No |
| `--private-key-id <id>` | GCP private key ID | - | No |
| `--private-key <key>` | GCP private key (prefer --private-key-stdin to keep it out of shell history) | - | No |
| `--private-key-stdin` | Read the GCP private key from stdin | - | No |
| `--tenant-id <id>` | Azure tenant ID | - | No |
| `--client-id <id>` | Azure client ID | - | No |
| `--client-secret <secret>` | Azure client secret (prefer --client-secret-stdin to keep it out of shell history) | - | No |
| `--client-secret-stdin` | Read the Azure client secret from stdin | - | No |
| `--subscription-id <id>` | Azure subscription ID | - | No |
| `--resource-group <name>` | Azure resource group | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |

### `dns show`

Show DNS provider details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `dns remove` (alias: `rm`)

Remove a DNS provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation (alias for --force) | - | No |

### `dns test`

Test DNS provider connection

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |

### `dns zones`

List available zones in a DNS provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `dns records` (alias: `record`)

Manage A, AAAA and CNAME records on managed domains (ownership-guarded: Web.Casa only changes records it owns)

**Subcommands:**

- `ownership` (`owner`) - Show whether Web.Casa owns a DNS record and may change it
- `set` (`create`) - Create or update a Web.Casa-owned DNS record
- `import` (`adopt`) - Adopt an existing DNS record into Web.Casa management
- `remove` (`rm`, `delete`) - Delete a Web.Casa-owned DNS record

#### `dns records ownership` (alias: `owner`)

Show whether Web.Casa owns a DNS record and may change it

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain under a managed zone, e.g. example.com | - | Yes |
| `--name <name>` | Record name relative to the zone ("@" for apex) | - | Yes |
| `-t, --type <type>` | Record type (A, AAAA, CNAME) | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `dns records set` (alias: `create`)

Create or update a Web.Casa-owned DNS record

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain under a managed zone, e.g. example.com | - | Yes |
| `--name <name>` | Record name relative to the zone ("@" for apex) | - | Yes |
| `-t, --type <type>` | Record type (A, AAAA, CNAME) | - | Yes |
| `--value <value>` | Record value: IPv4 address (A), IPv6 address (AAAA) or target hostname (CNAME) | - | No |
| `--ttl <seconds>` | TTL in seconds, 60-86400; omit (or use 1) for the provider default | - | No |
| `--proxied` | Proxy through the provider CDN (Cloudflare orange cloud) | - | No |
| `--no-proxied` | Do not proxy (DNS only) | - | No |
| `-p, --project <project>` | Project slug or ID to stamp as the record owner | - | No |
| `--environment-id <id>` | Environment ID to stamp as the record owner | - | No |
| `--json` | Output in JSON format | - | No |

#### `dns records import` (alias: `adopt`)

Adopt an existing DNS record into Web.Casa management

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain under a managed zone, e.g. example.com | - | Yes |
| `--name <name>` | Record name relative to the zone ("@" for apex) | - | Yes |
| `-t, --type <type>` | Record type (A, AAAA, CNAME) | - | Yes |
| `-p, --project <project>` | Project slug or ID to stamp as the record owner | - | No |
| `--environment-id <id>` | Environment ID to stamp as the record owner | - | No |
| `--json` | Output in JSON format | - | No |

#### `dns records remove` (alias: `rm`, `delete`)

Delete a Web.Casa-owned DNS record

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain under a managed zone, e.g. example.com | - | Yes |
| `--name <name>` | Record name relative to the zone ("@" for apex) | - | Yes |
| `-t, --type <type>` | Record type (A, AAAA, CNAME) | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation (alias for --force) | - | No |

## `services` (alias: `svc`)

Manage external services (databases, caches, storage)

**Subcommands:**

- `list` (`ls`) - List all external services
- `create` (`add`) - Create a new external service
- `show` - Show service details
- `remove` (`rm`) - Remove a service
- `start` - Start a stopped service
- `stop` - Stop a running service
- `types` - List available service types
- `projects` - List projects linked to a service
- `update` - Update a service
- `upgrade` - Upgrade a service to a newer version
- `repoint-continuous-archive-source` - Repoint a Postgres/MariaDB service's continuous archiving (WAL-G, or MariaDB's binlog shipper) to a different S3 source. Data archived before this call stays under the previous source and will no longer be verifiable or replayable once archiving points at the new one.
- `import` - Import an existing external service
- `link` - Link a service to a project
- `unlink` - Unlink a service from a project
- `connect` - Get connection info for a service by name or slug
- `env` - Show environment variables for a linked service
- `env-var` - Get a specific environment variable
- `logs` - View persisted logs for an external service
- `slow-queries` - Show slowest PostgreSQL queries from pg_stat_statements
- `enable-pg-stat-statements` - Enable pg_stat_statements on a standalone Postgres service by restarting its container (drops active connections briefly)
- `metrics` - Resource and engine metrics for a database/cache/storage service
- `restore-capabilities` - Show what restore modes a service supports (in-place / new service / PITR)
- `list-backups` - List backups stored on an S3 source
- `restore` - Restore a service from a backup (in-place, new service, or PITR)
- `restore-runs` - List recent restore runs for a service
- `restore-run` - Show a single restore run
- `restore-cancel` - Cancel a restore run that has not started writing data yet (refused once it has)
- `import-data-availability` - Show whether a service can receive data imported from an external database, and what source it accepts
- `import-data` - Copy a database from an external server into a database of this service (PostgreSQL, MariaDB/MySQL, MongoDB, Redis)
- `import-data-runs` - List data imports into a service, newest first
- `import-data-run` - Show one data import: outcome, phase, timings, who started it and the transfer output
- `import-data-cancel` - Cancel a running data import (refused once the data has been copied)
- `wal-health` - Probe a PostgreSQL service's WAL / archive_command health right now (archiver failures, backlog, stale replication slots) — diagnoses "Cloud backup mirror unavailable ... check that PostgreSQL's archive_command is succeeding" warnings
- `list-available-containers` - List available Docker containers that can be imported as services
- `list-health-statuses` - Current health status for many services at once
- `get-healthcheck-defaults` - Get the instance-wide default healthcheck of managed service containers
- `update-healthcheck-defaults` - Replace the instance-wide default healthcheck of managed service containers
- `list-project-services` - List services linked to a project
- `get-environment-variables` - Get all environment variables for all services linked to a project
- `get-providers-metadata` - Get provider metadata (display names, icons, descriptions)
- `get-provider-metadata` - Get metadata for a specific provider
- `get-cluster-health` - Per-member health for a Postgres HA cluster
- `reveal-environment-variables` - Reveal a service's basic environment variables in plaintext, before it is linked to any project
- `trigger-health-check` - Run a health check for one service right now
- `get-health-status` - Persisted health status for an external service
- `get-healthcheck` - Get a managed service's healthcheck
- `update-healthcheck` - Replace a managed service's healthcheck overrides
- `apply-healthcheck` - Recreate a managed service's container to apply its healthcheck now
- `get-log-ingestion` - Get this service's own container log ingestion budget
- `update-log-ingestion` - Replace this service's container log ingestion budget
- `add-cluster-member` - Begin adding a single new member to a running cluster
- `remove-cluster-member` - Remove a single member from a running cluster
- `get-cluster-member` - Get a single cluster member's current state
- `promote-cluster-member` - Promote a replica to primary by triggering a pg_auto_failover failover
- `migrate-s3` - Copy every bucket of another managed S3 service into this one
- `reveal-parameter` - Reveal one sensitive service parameter
- `get-preview-environment-variables-masked` - Get environment variables preview with masked sensitive values
- `get-preview-environment-variable-names` - Get environment variable names preview (safe - no sensitive values)
- `issue-runtime-credentials` - Issue live connection credentials for a service in an environment
- `update-resources` - Update a service's resource limits (memory, CPU caps)
- `retry-cluster` - Retry a failed cluster service initialization
- `get-runtime` - Inspect a service's container(s): status, restart count, OOM-killed flag, exit code, and the cgroup limits..
- `get-stats` - Sample current CPU/memory usage from each of a service's containers
- `get-tls` - Get service tls
- `restored-databases` - What the latest PostgreSQL restore brought back: its databases and users, which linked project reads each, and linked databases the backup does not have
- `set-link-database` - Change which database a linked project reads from this service, for example one a restore brought back. Its apps read it from their next deployment
- `update-tls` - Update service tls
- `get-managed-ca-certificate` - Get managed ca certificate
- `test-wal-archive-target` - Test wal archive target
- `get-workload-mode` - Get a database's workload mode (internal, operator-only)
- `update-workload-mode` - Change a database's workload mode (internal, operator-only)
- `get-workload-pending-changes` - List what a recreate from the workload spec would change (internal, operator-only)
- `recreate-from-workload-spec` - Recreate a database's container from its workload spec (internal, operator-only)
- `external-reset-pg-stat-statements` - Reset all statistics accumulated by 'pg_stat_statements' for a Postgres service
- `query` - Query commands
- `pg-upgrade` - Pg upgrade commands

### `services list` (alias: `ls`)

List all external services

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services create` (alias: `add`)

Create a new external service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-t, --type <type>` | Service type (postgres, mongodb, redis, s3) | - | No |
| `-n, --name <name>` | Service name | - | No |
| `-s, --set <key=value>` | Set a parameter (repeatable) | `` | No |
| `-e, --env <KEY=VALUE>` | Container environment override (repeatable, e.g. TZ=Europe/Madrid). Variables Web.Casa manages (credentials, ports, data paths, proxies, TEMPS_*) are refused with the reason | `` | No |
| `--backend <backend>` | S3 storage engine: rustfs (default) or garage (s3/blob only) | - | No |
| `--bucket <name>` | Bucket to create (repeatable, s3/blob only; the first is S3_BUCKET) | `` | No |
| `--node <id>` | Worker node to run the service on (default: the control plane) | - | No |
| `--topology <topology>` | standalone (default) or cluster (highly available, several members) | - | No |
| `--member <role[@node]>` | With --topology cluster: a member, monitor, primary or replica, optionally on a node id (repeatable; exactly one monitor) | `` | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |

### `services show`

Show service details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `services remove` (alias: `rm`)

Remove a service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `services start`

Start a stopped service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |

### `services stop`

Stop a running service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |

### `services types`

List available service types

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

**Subcommands:**

- `info` - Show parameters schema for a service type (useful for automation)

#### `services types info <type>`

Show parameters schema for a service type (useful for automation)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output as raw JSON schema (default) | - | No |

### `services projects`

List projects linked to a service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `services update`

Update a service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `-n, --name <name>` | Docker image name (e.g., postgres:18-alpine) | - | No |
| `-s, --set <key=value>` | Set a parameter (repeatable) | `` | No |
| `-e, --env <KEY=VALUE>` | Set a container environment override (repeatable, e.g. TZ=Europe/Madrid). Recreates the container; data is kept | `` | No |
| `--unset-env <KEY>` | Remove a container environment override (repeatable) | `` | No |
| `--clear-env` | Remove every container environment override | - | No |

### `services upgrade`

Upgrade a service to a newer version

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `-v, --version <version>` | Docker image to upgrade to (e.g., postgres:18-alpine) | - | No |

### `services repoint-continuous-archive-source`

Repoint a Postgres/MariaDB service's continuous archiving (WAL-G, or MariaDB's binlog shipper) to a different S3 source. Data archived before this call stays under the previous source and will no longer be verifiable or replayable once archiving points at the new one.

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--s3-source <id>` | S3 source ID to point continuous archiving at | - | Yes |

### `services import`

Import an existing external service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-t, --type <type>` | Service type (postgres, mongodb, redis, s3) | - | No |
| `-n, --name <name>` | Service name | - | No |
| `--container-id <id>` | Container ID or name to import | - | No |
| `-s, --set <key=value>` | Set a parameter (repeatable) | `` | No |
| `--version <version>` | Optional version override | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |

### `services link`

Link a service to a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `-p, --project <slug>` | Project slug (auto-detected from .temps/config.json) | - | No |
| `--database-mode <mode>` | Which database deployments get: project (one per project), project_environment (one per environment) or custom | - | No |
| `--database-name <name>` | With --database-mode custom: the exact database name | - | No |
| `--env-alias <APP_NAME=INJECTED_NAME>` | Also inject a variable under the name the app reads, e.g. DATABASE_URL=POSTGRES_URL (repeatable) | - | No |

### `services unlink`

Unlink a service from a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `-p, --project <slug>` | Project slug (auto-detected from .temps/config.json) | - | No |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `services connect <name>`

Get connection info for a service by name or slug

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug>` | Project slug (auto-detected from .temps/config.json) | - | No |
| `--json` | Output in JSON format | - | No |

### `services env`

Show environment variables for a linked service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `-p, --project <slug>` | Project slug (auto-detected from .temps/config.json) | - | No |
| `--json` | Output in JSON format | - | No |

### `services env-var`

Get a specific environment variable

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `-p, --project <slug>` | Project slug (auto-detected from .temps/config.json) | - | No |
| `--var <name>` | Environment variable name | - | Yes |
| `--json` | Output in JSON format | - | No |

### `services logs`

View persisted logs for an external service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--from <datetime>` | Start of time range. ISO 8601 timestamp or a relative duration like "1h", "24h", "7d" (default: 24h ago) | - | No |
| `--to <datetime>` | End of time range. ISO 8601 timestamp (default: now) | - | No |
| `-l, --level <levels>` | Comma-separated log levels to include: ERROR,WARN,INFO,DEBUG,TRACE | - | No |
| `-n, --tail <lines>` | Maximum number of log lines to fetch (default: 200, max: 1000) | `200` | No |
| `-t, --text <query>` | Filter log lines by text (case-insensitive) | - | No |
| `--json` | Output raw JSON instead of formatted lines | - | No |

### `services slow-queries`

Show slowest PostgreSQL queries from pg_stat_statements

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--page <n>` | Page number (1-based, default: 1) | `1` | No |
| `--page-size <n>` | Rows per page (1–100, default: 20) | `20` | No |
| `--sort-by <column>` | Sort column: calls, total_exec_time_ms, mean_exec_time_ms, rows, cache_hit_ratio (default: mean_exec_time_ms) | - | No |
| `--sort-order <order>` | Sort direction: asc or desc (default: desc) | - | No |
| `--json` | Output raw JSON instead of a formatted table | - | No |

### `services enable-pg-stat-statements`

Enable pg_stat_statements on a standalone Postgres service by restarting its container (drops active connections briefly)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `-y, --yes` | Skip the restart confirmation prompt (for automation) | - | No |

### `services metrics`

Resource and engine metrics for a database/cache/storage service

**Subcommands:**

- `latest` - Show the most recent value of every tracked metric
- `range` - Show a time-series range for a single metric
- `status` - Show when metrics were last received for a service
- `by-database` - Per-database metric breakdown (PostgreSQL services only)
- `enable` - Enable metric collection for a service (seeds default alert rules)
- `disable` - Disable metric collection for a service
- `alert-rules` - Manage monitoring alert rules for a service

#### `services metrics latest`

Show the most recent value of every tracked metric

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `services metrics range`

Show a time-series range for a single metric

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `-m, --metric <name>` | Metric name, e.g. "pg.connections_active" | - | Yes |
| `-r, --range <window>` | Time window: 1h, 6h, 24h, 7d (default: 24h) | - | No |
| `--json` | Output raw JSON instead of a formatted table | - | No |

#### `services metrics status`

Show when metrics were last received for a service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `services metrics by-database`

Per-database metric breakdown (PostgreSQL services only)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `services metrics enable`

Enable metric collection for a service (seeds default alert rules)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |

#### `services metrics disable`

Disable metric collection for a service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |

#### `services metrics alert-rules`

Manage monitoring alert rules for a service

**Subcommands:**

- `list` (`ls`) - List alert rules for a service
- `create` (`add`) - Create an alert rule for a service
- `update` - Update an existing alert rule
- `remove` (`rm`) - Delete an alert rule

##### `services metrics alert-rules list` (alias: `ls`)

List alert rules for a service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--json` | Output in JSON format | - | No |

##### `services metrics alert-rules create` (alias: `add`)

Create an alert rule for a service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `-n, --name <name>` | Alert rule name | - | Yes |
| `-m, --metric <name>` | Metric name, e.g. "pg.connections_active" | - | Yes |
| `-c, --comparator <op>` | Comparator: >, <, >=, <= | - | Yes |
| `-t, --threshold <n>` | Threshold value that triggers the alert | - | Yes |
| `-s, --severity <level>` | warning or critical (default: warning) | - | No |
| `--for-duration <secs>` | Seconds the breach must persist before firing (default: 0) | - | No |
| `--disabled` | Create the rule disabled | - | No |
| `--json` | Output in JSON format | - | No |

##### `services metrics alert-rules update`

Update an existing alert rule

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--rule-id <id>` | Alert rule ID | - | Yes |
| `-n, --name <name>` | Alert rule name | - | No |
| `-m, --metric <name>` | Metric name | - | No |
| `-c, --comparator <op>` | Comparator: >, <, >=, <= | - | No |
| `-t, --threshold <n>` | Threshold value | - | No |
| `-s, --severity <level>` | warning or critical | - | No |
| `--for-duration <secs>` | Seconds the breach must persist before firing | - | No |
| `--enable` | Enable the rule | - | No |
| `--disable` | Disable the rule | - | No |
| `--json` | Output in JSON format | - | No |

##### `services metrics alert-rules remove` (alias: `rm`)

Delete an alert rule

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--rule-id <id>` | Alert rule ID | - | Yes |
| `-y, --yes` | Skip confirmation prompt | - | No |

### `services restore-capabilities`

Show what restore modes a service supports (in-place / new service / PITR)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `services list-backups`

List backups stored on an S3 source

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--s3-source-id <id>` | S3 source ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `services restore`

Restore a service from a backup (in-place, new service, or PITR)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Source service ID (the service the backup came from) | - | Yes |
| `--backup-id <id>` | Backup ID to restore from (see `list-backups`) | - | No |
| `--backup-location <s3-key>` | Instead of --backup-id: the S3 key of a backup this instance did not record (one found by an S3 scan, made by another Web.Casa instance) | - | No |
| `--backup-engine <engine>` | With --backup-location: postgres, redis, mongodb or s3 | - | No |
| `--s3-source <id>` | With --backup-location: the S3 source the backup is in | - | No |
| `--new-service [name]` | Clone into a new service. Omit the value or pass "auto" to accept the auto-suggested name. | - | No |
| `--pitr <iso>` | Point-in-time recovery target, ISO 8601 timestamp (requires a PITR-capable backup). Combine with --new-service to route PITR into a new service. | - | No |
| `--confirm-cross-service` | Confirm an in-place (or PITR in-place) restore of a backup produced by a different service. Required by the server for such restores; recorded in the audit log. | - | No |
| `-y, --yes` | Skip confirmation | - | No |
| `--no-wait` | Return immediately without polling run status | - | No |
| `--json` | Output in JSON format | - | No |

**Subcommands:**

- `plan` - Plan restore

#### `services restore plan <id>`

Plan restore

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--mode <value>` | Body field mode (one of: in_place, new_service, pitr) [required] | - | No |
| `--name <value>` | Name for the new service | - | No |
| `--parameter-overrides <json>` | Optional parameter overrides (port, docker_image, database) (JSON) | - | No |
| `--new-service-name <value>` | Required when 'to_new_service' is true | - | No |
| `--target <json>` | Recovery target kind + value (JSON) | - | No |
| `--to-new-service` | Whether PITR restores in place or creates a new service | - | No |
| `--no-to-new-service` | Set to_new_service to false | - | No |
| `--backup-engine <value>` | Engine of the backup when specified by 'backup_location' ("postgres", "redis", "mongodb", "s3") | - | No |
| `--backup-id <n>` | DB id of the backup to restore from | - | No |
| `--backup-location <value>` | Raw S3 URL / key of the backup — used when restoring a backup discovered by S3 scan (i.e., produced by... | - | No |
| `--confirm-cross-service` | Explicit confirmation for a destructive cross-service restore | - | No |
| `--no-confirm-cross-service` | Set confirm_cross_service to false | - | No |
| `--s3-source-id <n>` | S3 source the 'backup_location' lives in | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `services restore-runs`

List recent restore runs for a service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `services restore-run`

Show a single restore run

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Restore run ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `services restore-cancel`

Cancel a restore run that has not started writing data yet (refused once it has)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Restore run ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `services import-data-availability`

Show whether a service can receive data imported from an external database, and what source it accepts

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `services import-data`

Copy a database from an external server into a database of this service (PostgreSQL, MariaDB/MySQL, MongoDB, Redis)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID to import into | - | Yes |
| `--target <name>` | Database that receives the data (created if missing; for Redis, the resource name, usually <project>_<environment>) | - | Yes |
| `--source-url-env <var>` | Name of an environment variable holding the source connection string (recommended: keeps the password out of shell history) | - | No |
| `--source-url <url>` | Source connection string (visible in shell history and the process list; prefer --source-url-env) | - | No |
| `--replace` | Drop the target database first if it already holds data (DESTRUCTIVE) | - | No |
| `--confirm-target <name>` | Required with --replace when not interactive: repeat the target name | - | No |
| `--timeout <minutes>` | Stop the copy after this many minutes (server default when omitted) | - | No |
| `-y, --yes` | Skip the confirmation prompt | - | No |
| `--no-wait` | Return after starting instead of waiting for the result | - | No |
| `--json` | Output in JSON format | - | No |

### `services import-data-runs`

List data imports into a service, newest first

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--page <n>` | Page number (default 1) | - | No |
| `--page-size <n>` | Items per page (default 20, max 100) | - | No |
| `--json` | Output in JSON format | - | No |

### `services import-data-run`

Show one data import: outcome, phase, timings, who started it and the transfer output

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--run <id>` | Data import ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `services import-data-cancel`

Cancel a running data import (refused once the data has been copied)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--run <id>` | Data import ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `services wal-health`

Probe a PostgreSQL service's WAL / archive_command health right now (archiver failures, backlog, stale replication slots) — diagnoses "Cloud backup mirror unavailable ... check that PostgreSQL's archive_command is succeeding" warnings

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Service ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `services list-available-containers`

List available Docker containers that can be imported as services

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services list-health-statuses`

Current health status for many services at once

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--ids <value>` | Comma-separated service IDs | - | No |
| `--json` | Output in JSON format | - | No |

### `services get-healthcheck-defaults`

Get the instance-wide default healthcheck of managed service containers

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services update-healthcheck-defaults`

Replace the instance-wide default healthcheck of managed service containers

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--interval-secs <n>` | Seconds between checks once healthy (5–3600) | - | No |
| `--retries <n>` | Consecutive failures that make the container unhealthy (1–10) | - | No |
| `--start-interval-secs <n>` | Seconds between checks while starting (1–60) | - | No |
| `--start-period-secs <n>` | Seconds after start during which failures do not count (0–600) | - | No |
| `--timeout-secs <n>` | Seconds one check may run (1–60, and shorter than the interval) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `services list-project-services`

List services linked to a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--page <n>` | Page number (1-indexed) | - | No |
| `--page-size <n>` | Number of items per page (max 100) | - | No |
| `--sort-by <value>` | Query parameter sort_by | - | No |
| `--sort-order <value>` | Query parameter sort_order | - | No |
| `--json` | Output in JSON format | - | No |

### `services get-environment-variables`

Get all environment variables for all services linked to a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `services get-providers-metadata`

Get provider metadata (display names, icons, descriptions)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services get-provider-metadata <service-type>`

Get metadata for a specific provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services get-cluster-health <id>`

Per-member health for a Postgres HA cluster

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services reveal-environment-variables <id>`

Reveal a service's basic environment variables in plaintext, before it is linked to any project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services trigger-health-check <id>`

Run a health check for one service right now

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services get-health-status <id>`

Persisted health status for an external service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--limit <n>` | Max number of recent checks (default 50, max 200) | - | No |
| `--json` | Output in JSON format | - | No |

### `services get-healthcheck <id>`

Get a managed service's healthcheck

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services update-healthcheck <id>`

Replace a managed service's healthcheck overrides

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--interval-secs <n>` | Seconds between checks once healthy (5–3600) | - | No |
| `--retries <n>` | Consecutive failures that make the container unhealthy (1–10) | - | No |
| `--start-interval-secs <n>` | Seconds between checks while starting (1–60) | - | No |
| `--start-period-secs <n>` | Seconds after start during which failures do not count (0–600) | - | No |
| `--timeout-secs <n>` | Seconds one check may run (1–60, and shorter than the interval) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `services apply-healthcheck <id>`

Recreate a managed service's container to apply its healthcheck now

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services get-log-ingestion <id>`

Get this service's own container log ingestion budget

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services update-log-ingestion <id>`

Replace this service's container log ingestion budget

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--log-ingest-kib-per-sec <n>` | KiB of log text per second per container (0–1,048,576). null = platform default | - | No |
| `--log-ingest-lines-per-sec <n>` | Lines per second per container (0–1,000,000). null = platform default | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `services add-cluster-member <id>`

Begin adding a single new member to a running cluster

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--node-id <n>` | Target worker node ID | - | No |
| `--role <value>` | Member role [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `services remove-cluster-member <id> <member-id>`

Remove a single member from a running cluster

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `services get-cluster-member <id> <member-id>`

Get a single cluster member's current state

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services promote-cluster-member <id> <member-id>`

Promote a replica to primary by triggering a pg_auto_failover failover

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services migrate-s3 <id>`

Copy every bucket of another managed S3 service into this one

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--source-service-id <n>` | Managed S3 service to copy from (RustFS or Garage) [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `services reveal-parameter <id> <param-name>`

Reveal one sensitive service parameter

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services get-preview-environment-variables-masked <id>`

Get environment variables preview with masked sensitive values

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services get-preview-environment-variable-names <id>`

Get environment variable names preview (safe - no sensitive values)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services issue-runtime-credentials <id> <environment-id>`

Issue live connection credentials for a service in an environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `services update-resources <id>`

Update a service's resource limits (memory, CPU caps)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--cpu-shares <n>` | Relative CPU weight (default 1024) | - | No |
| `--memory-mb <n>` | Hard memory limit in MiB | - | No |
| `--memory-swap-mb <n>` | Memory + swap limit in MiB | - | No |
| `--nano-cpus <n>` | CPU quota in nano-cpus. 1_000_000_000 = 1 full CPU core | - | No |
| `--shm-size-mb <n>` | Shared memory (/dev/shm) size in MiB | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `services retry-cluster <id>`

Retry a failed cluster service initialization

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--members <json>` | Cluster member specifications (same format as create) (JSON) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `services get-runtime <id>`

Inspect a service's container(s): status, restart count, OOM-killed flag, exit code, and the cgroup limits..

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services get-stats <id>`

Sample current CPU/memory usage from each of a service's containers

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services get-tls <id>`

Get service tls

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services restored-databases <id>`

What the latest PostgreSQL restore brought back: its databases and users, which linked project reads each, and linked databases the backup does not have

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services set-link-database <id>`

Change which database a linked project reads from this service, for example one a restore brought back. Its apps read it from their next deployment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--database-provisioning-mode <value>` | project_environment (one database per environment), project (one for the whole project) or custom (the name in --custom-database-name) (one of: project_environment, project, custom) [required] | - | No |
| `--custom-database-name <value>` | The database every environment reads, in custom mode: lowercase letters, digits and _ | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `services update-tls <id>`

Update service tls

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--mode <value>` | The new mode. 'required' is rejected until it is supported (one of: off, available, required) [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `services get-managed-ca-certificate <id>`

Get managed ca certificate

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services test-wal-archive-target <id>`

Test wal archive target

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services get-workload-mode <id>`

Get a database's workload mode (internal, operator-only)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services update-workload-mode <id>`

Change a database's workload mode (internal, operator-only)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--mode <value>` | Body field mode (one of: legacy, shadow, enforce) [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `services get-workload-pending-changes <id>`

List what a recreate from the workload spec would change (internal, operator-only)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services recreate-from-workload-spec <id>`

Recreate a database's container from its workload spec (internal, operator-only)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--confirmed-fingerprint <value>` | The 'fingerprint' of the pending changes being confirmed | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `services external-reset-pg-stat-statements <service-id>`

Reset all statistics accumulated by 'pg_stat_statements' for a Postgres service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--confirm` | Must be 'true' to acknowledge the global, irreversible reset [required] | - | No |
| `--no-confirm` | Set confirm to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `services query`

Query commands

**Subcommands:**

- `data` - Query data from an entity with optional filters, pagination, and sorting
- `download-object` - Download an object (S3 only) as a streaming response
- `get-container-info` - Get information about a specific container

#### `services query data <service-id> <path> <entity>`

Query data from an entity with optional filters, pagination, and sorting

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--filters <json>` | JSON filters (backend-specific format) (JSON) | - | No |
| `--limit <n>` | Maximum number of rows to return | - | No |
| `--offset <n>` | Number of rows to skip | - | No |
| `--sort-by <value>` | Sort by field name | - | No |
| `--sort-order <value>` | Sort order (asc/desc) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `services query download-object <service-id> <path> <entity>`

Download an object (S3 only) as a streaming response

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-o, --output <path>` | Where to write the reply (default: stdout) | `-` | No |
| `--json` | Output in JSON format | - | No |

#### `services query get-container-info <service-id> <path>`

Get information about a specific container

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `services pg-upgrade`

Pg upgrade commands

**Subcommands:**

- `list` - List recent upgrades for a single service (newest first, page size 50)
- `start` - Start a new PostgreSQL major-version upgrade for a service
- `get` - Get a single upgrade by id, scoped to a service
- `cancel` - Cancel an in-flight upgrade
- `get-logs` - Get the accumulated JSONL log content for an upgrade (for dashboard display)
- `retry` - Retry a failed upgrade
- `rollback` - Roll a completed upgrade back to its pre-upgrade PGDATA volume and old image

#### `services pg-upgrade list <service-id>`

List recent upgrades for a single service (newest first, page size 50)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `services pg-upgrade start <service-id>`

Start a new PostgreSQL major-version upgrade for a service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--from-image <value>` | Body field from_image [required] | - | No |
| `--from-version <value>` | Body field from_version [required] | - | No |
| `--to-image <value>` | Body field to_image [required] | - | No |
| `--to-version <value>` | Body field to_version [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `services pg-upgrade get <service-id> <id>`

Get a single upgrade by id, scoped to a service

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `services pg-upgrade cancel <service-id> <id>`

Cancel an in-flight upgrade

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

#### `services pg-upgrade get-logs <service-id> <id>`

Get the accumulated JSONL log content for an upgrade (for dashboard display)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `services pg-upgrade retry <service-id> <id>`

Retry a failed upgrade

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `services pg-upgrade rollback <service-id> <id>`

Roll a completed upgrade back to its pre-upgrade PGDATA volume and old image

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

## `settings`

Manage platform settings

**Subcommands:**

- `show` (`get`) - Show current platform settings
- `update` (`set`) - Update platform settings
- `set-external-url` - Set the external URL for the platform
- `set-preview-domain` - Set the preview domain pattern
- `fields` - List every instance setting, or print the value at a field path (e.g. shield, otel_ingest.max_spans_per_second)
- `apply` - Change any instance setting by field path: field=value (JSON or text), field:=text, or a bare field with --value-stdin
- `admin-gate` - Show, or change with flags, which hosts and source IPs may reach the console and API listener
- `disk-status` - Show the control plane's disk usage and alert threshold
- `public-ingress` - Show where third parties (webhooks, email tracking) call back into Web.Casa, and whether it is reachable
- `refresh-routes` - Rebuild the proxy route table now instead of waiting for the next change
- `weekly-digest` - Generate and send the weekly digest now
- `onboarding` - Onboarding commands
- `oidc` - Oidc commands

### `settings show` (alias: `get`)

Show current platform settings

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `settings update` (alias: `set`)

Update platform settings

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-s, --setting <setting>` | Setting to update (external_url, preview_domain, letsencrypt, rate_limiting, security_headers, screenshots) | - | No |
| `-v, --value <value>` | Value for the setting | - | No |
| `--external-url <url>` | External URL for the platform | - | No |
| `--preview-domain <domain>` | Preview domain pattern | - | No |
| `--letsencrypt-email <email>` | Let's Encrypt email | - | No |
| `--letsencrypt-mode <mode>` | Let's Encrypt mode (staging, production) | - | No |
| `--rate-limiting-enabled <enabled>` | Enable rate limiting (true/false) | - | No |
| `--rate-limiting-rpm <rpm>` | Requests per minute | - | No |
| `--screenshots-enabled <enabled>` | Enable screenshots (true/false) | - | No |
| `--max-request-timeout <seconds>` | Hard ceiling for all upstream request/idle timeouts, in seconds | - | No |
| `--default-http-timeout <seconds>` | Default timeout for regular HTTP requests, in seconds | - | No |
| `--default-sse-idle-timeout <seconds>` | Default idle timeout for SSE streams, in seconds | - | No |
| `--default-websocket-idle-timeout <seconds>` | Default idle timeout for WebSocket connections, in seconds | - | No |
| `--max-memory-limit-mb <mb>` | Ceiling on a project/environment memory limit override, in MB (0 = no ceiling) | - | No |
| `--max-concurrent-connections-ceiling <count>` | Ceiling on a project/environment concurrent-connection override (0 = no ceiling) | - | No |
| `--allow-unlimited-timeouts <enabled>` | Whether projects may set a timeout of 0, i.e. no timeout (true/false) | - | No |
| `--console-force-https <mode>` | Redirect the console host to HTTPS: auto (once a cert exists), always, or never | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |

### `settings set-external-url`

Set the external URL for the platform

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--url <url>` | External URL | - | Yes |

### `settings set-preview-domain`

Set the preview domain pattern

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--domain <domain>` | Preview domain pattern | - | Yes |

### `settings fields [path]`

List every instance setting, or print the value at a field path (e.g. shield, otel_ingest.max_spans_per_second)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `settings apply [assignments...]`

Change any instance setting by field path: field=value (JSON or text), field:=text, or a bare field with --value-stdin

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--from-file <path>` | Merge a JSON object of settings from a file (- for stdin) | - | No |
| `--value-stdin` | Read the value of the one bare field from stdin (for secrets) | - | No |
| `-y, --yes` | Do not ask before changing a setting that can lock you out | - | No |
| `--json` | Print the saved settings response as JSON | - | No |

### `settings admin-gate`

Show, or change with flags, which hosts and source IPs may reach the console and API listener

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--allowed-host <host>` | Host header to allow (repeatable; replaces the list) | - | No |
| `--allowed-ip <ip-or-cidr>` | Source IP or CIDR to allow (repeatable; replaces the list) | - | No |
| `--clear-hosts` | Allow any Host header | - | No |
| `--clear-ips` | Allow any source address | - | No |
| `--trust-forwarded-for` | Trust X-Forwarded-For from loopback peers | - | No |
| `--no-trust-forwarded-for` | Ignore X-Forwarded-For | - | No |
| `-y, --yes` | Do not ask before saving a gate that may lock you out | - | No |
| `--json` | Output in JSON format | - | No |

### `settings disk-status`

Show the control plane's disk usage and alert threshold

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `settings public-ingress`

Show where third parties (webhooks, email tracking) call back into Web.Casa, and whether it is reachable

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `settings refresh-routes`

Rebuild the proxy route table now instead of waiting for the next change

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `settings weekly-digest`

Generate and send the weekly digest now

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `settings onboarding`

Onboarding commands

**Subcommands:**

- `get` - Show the install's first-run record: whether the welcome flow is finished, the steps left for later and why, and the default way in
- `update` - Change the install's first-run record

#### `settings onboarding get`

Show the install's first-run record: whether the welcome flow is finished, the steps left for later and why, and the default way in

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `settings onboarding update`

Change the install's first-run record

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--completed` | Mark the welcome flow finished (true) or reopen it (false) | - | No |
| `--no-completed` | Set completed to false | - | No |
| `--default-reach <json>` | How new apps are reached by default, e.g. {"audience":"public","way":"tunnel","naming":"wildcard","domain":"apps.example.com"} (JSON) | - | No |
| `--done <value>` | Mark these steps done (one of: host, reach, agents, app) (repeatable) | - | No |
| `--later <json>` | Leave steps for later with why, e.g. [{"step":"agents","reason":"no provider yet"}] (JSON) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `settings oidc`

Oidc commands

**Subcommands:**

- `list-providers` - List oidc providers
- `create-provider` - Create oidc provider
- `get-provider` - Show one oidc provider
- `delete-provider` - Delete oidc provider
- `update-provider` - Update oidc provider
- `list-role-mappings` - List oidc role mappings
- `create-role-mapping` - Create oidc role mapping
- `test-provider` - Test oidc provider
- `list-provider-users` - List oidc provider users
- `delete-role-mapping` - Delete oidc role mapping

#### `settings oidc list-providers`

List oidc providers

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `settings oidc create-provider`

Create oidc provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--client-id <value>` | Body field client_id [required] | - | No |
| `--client-secret-stdin` | A credential [required] (read from stdin) | - | No |
| `--client-secret-file <path>` | A credential [required] (read from a file) | - | No |
| `--default-role <value>` | Body field default_role | - | No |
| `--enabled` | Body field enabled | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--group-claim <value>` | Body field group_claim | - | No |
| `--issuer-url <value>` | Body field issuer_url [required] | - | No |
| `--jit-provisioning` | Body field jit_provisioning | - | No |
| `--no-jit-provisioning` | Set jit_provisioning to false | - | No |
| `--name <value>` | Body field name [required] | - | No |
| `--role-claim <value>` | Body field role_claim | - | No |
| `--scopes <value>` | Body field scopes | - | No |
| `--template <value>` | Body field template | - | No |
| `--trust-idp-email` | Defaults false | - | No |
| `--no-trust-idp-email` | Set trust_idp_email to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `settings oidc get-provider <provider-id>`

Show one oidc provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `settings oidc delete-provider <provider-id>`

Delete oidc provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

#### `settings oidc update-provider <provider-id>`

Update oidc provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--client-id <value>` | Body field client_id | - | No |
| `--client-secret-stdin` | A credential (read from stdin) | - | No |
| `--client-secret-file <path>` | A credential (read from a file) | - | No |
| `--default-role <value>` | Body field default_role | - | No |
| `--enabled` | Body field enabled | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--group-claim <value>` | Body field group_claim | - | No |
| `--issuer-url <value>` | Body field issuer_url | - | No |
| `--jit-provisioning` | Body field jit_provisioning | - | No |
| `--no-jit-provisioning` | Set jit_provisioning to false | - | No |
| `--name <value>` | Body field name | - | No |
| `--role-claim <value>` | Body field role_claim | - | No |
| `--scopes <value>` | Body field scopes | - | No |
| `--template <value>` | Body field template | - | No |
| `--trust-idp-email` | Body field trust_idp_email | - | No |
| `--no-trust-idp-email` | Set trust_idp_email to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `settings oidc list-role-mappings <provider-id>`

List oidc role mappings

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `settings oidc create-role-mapping <provider-id>`

Create oidc role mapping

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--idp-group <value>` | Body field idp_group [required] | - | No |
| `--priority <n>` | Body field priority [required] | - | No |
| `--role <value>` | Body field role [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `settings oidc test-provider <provider-id>`

Test oidc provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `settings oidc list-provider-users <provider-id>`

List oidc provider users

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--page <n>` | Query parameter page | - | No |
| `--page-size <n>` | Query parameter page_size | - | No |
| `--json` | Output in JSON format | - | No |

#### `settings oidc delete-role-mapping <mapping-id>`

Delete oidc role mapping

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

## `users`

Manage platform users

**Subcommands:**

- `get` - Show one platform user
- `list` (`ls`) - List all users
- `create` (`add`) - Create a new user
- `me` - Show current user info
- `remove` (`rm`) - Remove a user
- `restore` - Restore a deleted user
- `reset-password` - Reset another user's password to a generated temporary one. The user is signed out of every browser session and must choose a new password at next sign-in
- `reset-mfa` - Remove another user's MFA (authenticator and recovery codes) after they lost both. The user is signed out of every session. Password sign-in is blocked when require_mfa_for_admins applies; arrange SSO access or a temporary policy change before resetting MFA. Otherwise, sign in with a password to enroll again
- `role` - Manage user roles
- `update-self` - Update current user's information
- `disable-mfa` - Disable mfa
- `setup-mfa` - Setup mfa
- `verify-and-enable-mfa` - Verify and enable mfa
- `change-password-self` - Change password self
- `update` - Update user information (admin only)

### `users get <user-id>`

Show one platform user

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `users list` (alias: `ls`)

List all users

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `users create` (alias: `add`)

Create a new user

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-u, --username <username>` | Username | - | No |
| `-e, --email <email>` | Email address | - | No |
| `-p, --password <password>` | Password (if not provided, invite email will be sent) | - | No |
| `-r, --roles <roles>` | Comma-separated roles (admin, user) | - | No |
| `--must-change-password` | Make the user choose a new password at first sign-in | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |
| `--password-file <path>` | Read the password from a file (- reads stdin) instead of --password | - | No |
| `--password-stdin` | Read the password from stdin instead of --password | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

### `users me`

Show current user info

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `users remove` (alias: `rm`)

Remove a user

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | User ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `users restore`

Restore a deleted user

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | User ID | - | Yes |

### `users reset-password`

Reset another user's password to a generated temporary one. The user is signed out of every browser session and must choose a new password at next sign-in

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | User ID | - | Yes |
| `--json` | Output in JSON format | - | No |
| `-y, --yes` | Skip confirmation prompt (for automation) | - | No |

### `users reset-mfa`

Remove another user's MFA (authenticator and recovery codes) after they lost both. The user is signed out of every session. Password sign-in is blocked when require_mfa_for_admins applies; arrange SSO access or a temporary policy change before resetting MFA. Otherwise, sign in with a password to enroll again

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | User ID | - | Yes |
| `--json` | Output in JSON format | - | No |
| `-y, --yes` | Skip confirmation prompt (for automation) | - | No |

### `users role`

Manage user roles

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | User ID | - | Yes |
| `--add <role>` | Add a role to user | - | No |
| `--remove <role>` | Remove a role from user | - | No |

### `users update-self`

Update current user's information

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--email <value>` | Body field email | - | No |
| `--name <value>` | Body field name | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `users disable-mfa`

Disable mfa

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--code <value>` | Body field code [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `users setup-mfa`

Setup mfa

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--current-password-stdin` | Required to enroll MFA on an account that has a password set (read from stdin) | - | No |
| `--current-password-file <path>` | Required to enroll MFA on an account that has a password set (read from a file) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `users verify-and-enable-mfa`

Verify and enable mfa

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--code <value>` | Body field code [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `users change-password-self`

Change password self

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--current-password-stdin` | Body field current_password [required] (read from stdin) | - | No |
| `--current-password-file <path>` | Body field current_password [required] (read from a file) | - | No |
| `--mfa-code <value>` | TOTP code (or recovery code) | - | No |
| `--new-password-stdin` | Body field new_password [required] (read from stdin) | - | No |
| `--new-password-file <path>` | Body field new_password [required] (read from a file) | - | No |
| `--revoke-other-sessions` | When true, every session OTHER than the one making this request is revoked | - | No |
| `--no-revoke-other-sessions` | Set revoke_other_sessions to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `users update <user-id>`

Update user information (admin only)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--email <value>` | Body field email | - | No |
| `--name <value>` | Deprecated: the old name of 'username', still accepted | - | No |
| `--username <value>` | The new username, as in 'CreateUserRequest' | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

## `teams`

Manage teams and project access

**Subcommands:**

- `list` (`ls`) - List all teams
- `create` (`add`) - Create a new team
- `show` - Show a team with its members and projects
- `update` - Update a team name or description
- `delete` (`rm`) - Delete a team (removes its members and project grants)
- `members` - Manage team membership

### `teams list` (alias: `ls`)

List all teams

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--page <n>` | Page of 100 teams (default: 1) | - | No |
| `--json` | Output in JSON format | - | No |

### `teams create` (alias: `add`)

Create a new team

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | Team name | - | No |
| `-s, --slug <slug>` | URL-safe slug ([a-z0-9-]+) | - | No |
| `-d, --description <description>` | Team description | - | No |
| `--json` | Output in JSON format | - | No |

### `teams show <team>`

Show a team with its members and projects

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `teams update <team>`

Update a team name or description

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | New team name | - | No |
| `-d, --description <description>` | New description | - | No |
| `--json` | Output in JSON format | - | No |

### `teams delete <team>` (alias: `rm`)

Delete a team (removes its members and project grants)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Skip confirmation | - | No |

### `teams members`

Manage team membership

**Subcommands:**

- `get` - Show one member of a team
- `list` (`ls`) - List a team's members
- `add` - Add a user to a team
- `set-role` - Change a member's role in the team
- `remove` (`rm`) - Remove a user from a team

#### `teams members get <team-id> <user-id>`

Show one member of a team

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `teams members list <team>` (alias: `ls`)

List a team's members

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `teams members add <team>`

Add a user to a team

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-u, --user <user>` | User id or email | - | No |
| `-r, --role <role>` | Team role (owner\|admin\|deployer\|viewer) | - | No |
| `--json` | Output in JSON format | - | No |

#### `teams members set-role <team>`

Change a member's role in the team

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-u, --user <user>` | User id or email | - | No |
| `-r, --role <role>` | Team role (owner\|admin\|deployer\|viewer) | - | No |
| `--json` | Output in JSON format | - | No |

#### `teams members remove <team>` (alias: `rm`)

Remove a user from a team

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-u, --user <user>` | User id or email | - | No |
| `-y, --yes` | Skip confirmation | - | No |

## `access`

Manage which teams can reach a project

**Subcommands:**

- `list` (`ls`) - List the teams granted access to a project
- `grant` - Grant a team access to a project
- `show` (`get`) - Show a team's grant on a project
- `set-role` - Change the role of a team's existing grant on a project
- `revoke` - Revoke a team's access to a project

### `access list` (alias: `ls`)

List the teams granted access to a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--json` | Output in JSON format | - | No |

### `access grant <team>`

Grant a team access to a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-r, --role <role>` | Role the team holds on the project (owner\|admin\|deployer\|viewer) | - | No |
| `--json` | Output in JSON format | - | No |

### `access show <team>` (alias: `get`)

Show a team's grant on a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--json` | Output in JSON format | - | No |

### `access set-role <team>`

Change the role of a team's existing grant on a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-r, --role <role>` | New role (owner\|admin\|deployer\|viewer) | - | No |
| `--json` | Output in JSON format | - | No |

### `access revoke <team>`

Revoke a team's access to a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-y, --yes` | Skip confirmation | - | No |

## `project-groups` (alias: `pg`)

Manage Projects (what the console calls a Project): groups of services that ship together and share a repository, variables and path routes. A service is what the `projects` command manages; the `services` command manages databases and caches, not these.

**Subcommands:**

- `list` (`ls`) - List projects (groups) and their services
- `show` (`get`) - Show a project (group), by slug or id
- `create` (`new`) - Create a project (group), optionally with services
- `update` (`edit`) - Rename a project (group) or change its description
- `delete` (`rm`) - Delete a project (group); its services keep running as standalone services
- `add` - Add services to a project (group), by slug or id as listed by `projects list`
- `remove` - Remove a service (slug or id) from a project (group); it becomes a standalone service
- `repo` - The repository a project deploys its services from (monorepos)
- `import` - Scan the project's repository and add its apps as services that follow it
- `follow` - Make a service follow the project's repository and branch (keeps its directory)
- `unfollow` - Stop a service following the project's repository; it keeps its current settings
- `routes` - Serve a path of one service's domains from another service (e.g. /api → backend)
- `vars` - Variables shared by every service in a project (group)

### `project-groups list` (alias: `ls`)

List projects (groups) and their services

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--page <n>` | Page number (default 1) | - | No |
| `--per-page <n>` | How many per page (default 100, at most 100) | - | No |
| `--json` | Output in JSON format | - | No |

### `project-groups show <group>` (alias: `get`)

Show a project (group), by slug or id

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `project-groups create` (alias: `new`)

Create a project (group), optionally with services

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | Project name | - | No |
| `-s, --slug <slug>` | URL slug (derived from the name when omitted) | - | No |
| `-d, --description <text>` | What the services do together | - | No |
| `--service <service...>` | Services to put in the project, by slug or id as listed by `projects list` (apps, not the databases of the `services` command) | - | No |
| `--move` | Move a listed service that is already in another project (group) out of it | - | No |
| `--json` | Output in JSON format | - | No |

### `project-groups update <group>` (alias: `edit`)

Rename a project (group) or change its description

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | New name | - | No |
| `-s, --slug <slug>` | New slug | - | No |
| `-d, --description <text>` | New description ("" clears it) | - | No |
| `--json` | Output in JSON format | - | No |

### `project-groups delete <group>` (alias: `rm`)

Delete a project (group); its services keep running as standalone services

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Skip confirmation | - | No |

### `project-groups add <group> <services...>`

Add services to a project (group), by slug or id as listed by `projects list`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--move` | Move a service that is already in another project (group) out of it | - | No |

### `project-groups remove <group> <service>`

Remove a service (slug or id) from a project (group); it becomes a standalone service

### `project-groups repo`

The repository a project deploys its services from (monorepos)

**Subcommands:**

- `show` - Show the project's repository and which services follow it
- `set` - Point the project at a repository and branch; services that follow it are updated to match
- `unset` - Remove the repository; services keep their current settings and stop following

#### `project-groups repo show <group>`

Show the project's repository and which services follow it

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `project-groups repo set <group>`

Point the project at a repository and branch; services that follow it are updated to match

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-c, --connection <id>` | Git connection id (see: git-providers / connections) | - | No |
| `--public <provider>` | Use a public repository without a connection: github or gitlab | - | No |
| `-r, --repo <owner/name\|url>` | Repository, e.g. acme/shop; a github.com/gitlab.com URL implies --public | - | Yes |
| `-b, --branch <branch>` | Branch to deploy from, e.g. main | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `project-groups repo unset <group>`

Remove the repository; services keep their current settings and stop following

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Skip confirmation | - | No |

### `project-groups import <group>`

Scan the project's repository and add its apps as services that follow it

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --path <dir...>` | Only these app directories (default: every app without a service) | - | No |
| `--dry-run` | List what would be created without creating anything | - | No |
| `--timeout <minutes>` | Stop waiting after this long (default 30); the import keeps running on the server | - | No |
| `--fresh` | Scan a public repository again instead of using the cached scan | - | No |
| `--base-url <url>` | HTTPS origin of the self-hosted GitLab a public repository lives on | - | No |
| `--json` | Output in JSON format | - | No |

### `project-groups follow <group> <service>`

Make a service follow the project's repository and branch (keeps its directory)

### `project-groups unfollow <group> <service>`

Stop a service following the project's repository; it keeps its current settings

### `project-groups routes`

Serve a path of one service's domains from another service (e.g. /api → backend)

**Subcommands:**

- `list` (`ls`) - List path routes and how each applies per environment
- `add` - Send requests under <prefix> on <source>'s domains to <target>, e.g. `routes add shop web /api api`
- `remove` (`rm`) - Stop routing <prefix>; <source> serves it itself again

#### `project-groups routes list <group>` (alias: `ls`)

List path routes and how each applies per environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `project-groups routes add <group> <source> <prefix> <target>`

Send requests under <prefix> on <source>'s domains to <target>, e.g. `routes add shop web /api api`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--strip-prefix` | Forward /api/users as /users (default: keep the full path) | - | No |
| `--json` | Output in JSON format | - | No |

#### `project-groups routes remove <group> <source> <prefix>` (alias: `rm`)

Stop routing <prefix>; <source> serves it itself again

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Skip confirmation | - | No |

### `project-groups vars`

Variables shared by every service in a project (group)

**Subcommands:**

- `get` - Show one shared variable (a secret value is never shown)
- `reveal` - Show the value of a non-secret shared variable (audited; secret values stay write-only)
- `list` (`ls`) - List shared variables (secret values are never shown)
- `set` - Create or update a shared variable; a service's own variable still wins. Omit the value to type it at a hidden prompt, or read it with --value-file or --value-stdin (keeps secrets out of shell history)
- `inherited` - Show the shared variables a service (slug or id) receives from its project, and which of them the service's own variables override
- `unset` - Remove a shared variable

#### `project-groups vars get <group-id> <var-id>`

Show one shared variable (a secret value is never shown)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `project-groups vars reveal <group-id> <var-id>`

Show the value of a non-secret shared variable (audited; secret values stay write-only)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `project-groups vars list <group>` (alias: `ls`)

List shared variables (secret values are never shown)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `project-groups vars set <group> <key> [value]`

Create or update a shared variable; a service's own variable still wins. Omit the value to type it at a hidden prompt, or read it with --value-file or --value-stdin (keeps secrets out of shell history)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-e, --environment <slug>` | Only this environment (e.g. production); default: all | - | No |
| `--secret` | Write-only: the value can never be read back | - | No |
| `--value-file <path>` | Read the value from a file (- reads stdin), minus one final newline | - | No |
| `--value-stdin` | Read the value from stdin, minus one final newline, e.g. `cat key.pem \| ... vars set shop TLS_KEY --secret --value-stdin` | - | No |
| `--preview` | Also send an all-environments variable to preview deployments (off by default) | - | No |
| `--no-preview` | Do not send it to preview deployments | - | No |
| `--json` | Output in JSON format | - | No |

#### `project-groups vars inherited <service>`

Show the shared variables a service (slug or id) receives from its project, and which of them the service's own variables override

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `project-groups vars unset <group> <key>`

Remove a shared variable

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-e, --environment <slug>` | The environment it was scoped to; default: all | - | No |
| `-y, --yes` | Skip confirmation | - | No |

## `instantiations` (alias: `inst`)

Follow and retry template creations and imports

**Subcommands:**

- `list` (`ls`) - List your recent template creations and imports, newest first
- `show` (`get`) - Show every step of a template creation or import
- `retry` - Continue from the step that failed; finished steps are not repeated

### `instantiations list` (alias: `ls`)

List your recent template creations and imports, newest first

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--group <project>` | Only those that added services to this project (group slug or id) | - | No |
| `--page <n>` | Page number (default 1) | - | No |
| `--per-page <n>` | How many per page (default 20, at most 100) | - | No |
| `--limit <n>` | Same as --per-page | - | No |
| `--json` | Output in JSON format | - | No |

### `instantiations show <id>` (alias: `get`)

Show every step of a template creation or import

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--wait` | Wait until it finishes | - | No |
| `--timeout <minutes>` | With --wait: stop waiting after this long (default 30) | - | No |
| `--json` | Output in JSON format | - | No |

### `instantiations retry <id>`

Continue from the step that failed; finished steps are not repeated

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--no-wait` | Return right away instead of waiting until it finishes | - | No |
| `--timeout <minutes>` | Stop waiting after this long (default 30); it keeps running on the server | - | No |
| `--json` | Output in JSON format | - | No |

## `apikeys` (alias: `keys`)

Manage API keys for programmatic access

**Subcommands:**

- `list` (`ls`) - List all API keys
- `create` (`add`) - Create a new API key
- `show` - Show API key details
- `remove` (`rm`) - Delete an API key
- `activate` - Activate a deactivated API key
- `deactivate` - Deactivate an API key
- `permissions` - List available API key permissions
- `get-ai-harness-status` - Whether the caller's external AI harness has connected
- `update-api-key` - Update api key
- `rotate-api-key` - Rotate api key

### `apikeys list` (alias: `ls`)

List all API keys

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |
| `--page <n>` | Query parameter page | - | No |
| `--page-size <n>` | Keys per page (max 100) | - | No |

### `apikeys create` (alias: `add`)

Create a new API key

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | API key name | - | No |
| `-r, --role <role>` | Role type (admin, platform_admin, user, reader, api_reader, custom, metrics_ingest) | - | No |
| `-e, --expires-in <days>` | Expires in N days (7, 30, 90, 365) | - | No |
| `-p, --permissions <permissions>` | Comma-separated list of the key's exact permissions (the key uses the custom role) | - | No |
| `--project-id <id>` | Confine to one project’s deployment and environment APIs | - | No |
| `--environment-id <id>` | Confine to one environment (requires --project-id) | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |

### `apikeys show`

Show API key details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | API key ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `apikeys remove` (alias: `rm`)

Delete an API key

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | API key ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `apikeys activate`

Activate a deactivated API key

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | API key ID | - | Yes |

### `apikeys deactivate`

Deactivate an API key

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | API key ID | - | Yes |

### `apikeys permissions`

List available API key permissions

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `apikeys get-ai-harness-status`

Whether the caller's external AI harness has connected

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `apikeys update-api-key <id>`

Update api key

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--expires-at <value>` | Body field expires_at | - | No |
| `--is-active` | Body field is_active | - | No |
| `--no-is-active` | Set is_active to false | - | No |
| `--name <value>` | Body field name | - | No |
| `--permissions <value>` | Body field permissions (repeatable) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `apikeys rotate-api-key <id>`

Rotate api key

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

## `webhooks` (alias: `hooks`)

Manage webhooks for project events

**Subcommands:**

- `list` (`ls`) - List all webhooks for a project
- `create` (`add`) - Create a new webhook for a project
- `show` - Show webhook details
- `update` - Update a webhook
- `remove` (`rm`) - Delete a webhook
- `enable` - Enable a webhook
- `disable` - Disable a webhook
- `events` - List available webhook event types
- `deliveries` - Manage webhook deliveries

### `webhooks list` (alias: `ls`)

List all webhooks for a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--json` | Output in JSON format | - | No |
| `--page <n>` | Query parameter page | - | No |
| `--page-size <n>` | Webhooks per page (max 100) | - | No |
| `--sort-by <value>` | Sort column (default created_at) | - | No |
| `--sort-order <value>` | Sort direction (one of: asc, desc) | - | No |

### `webhooks create` (alias: `add`)

Create a new webhook for a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `-u, --url <url>` | Webhook URL | - | No |
| `-e, --events <events>` | Comma-separated event types (or "all" for all events) | - | No |
| `-s, --secret <secret>` | Webhook secret for signature verification | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |
| `--secret-file <path>` | Read the webhook signing secret from a file (- reads stdin) instead of --secret | - | No |
| `--secret-stdin` | Read the webhook signing secret from stdin instead of --secret | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

### `webhooks show`

Show webhook details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--webhook-id <id>` | Webhook ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `webhooks update`

Update a webhook

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--webhook-id <id>` | Webhook ID | - | Yes |
| `-u, --url <url>` | New webhook URL | - | No |
| `-e, --events <events>` | Comma-separated event types (or "all" for all events) | - | No |
| `-s, --secret <secret>` | New webhook secret for signature verification | - | No |
| `--secret-file <path>` | Read the webhook signing secret from a file (- reads stdin) instead of --secret | - | No |
| `--secret-stdin` | Read the webhook signing secret from stdin instead of --secret | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

### `webhooks remove` (alias: `rm`)

Delete a webhook

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--webhook-id <id>` | Webhook ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `webhooks enable`

Enable a webhook

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--webhook-id <id>` | Webhook ID | - | Yes |

### `webhooks disable`

Disable a webhook

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--webhook-id <id>` | Webhook ID | - | Yes |

### `webhooks events`

List available webhook event types

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `webhooks deliveries`

Manage webhook deliveries

**Subcommands:**

- `list` (`ls`) - List deliveries for a webhook
- `show` - Show delivery details
- `retry` - Retry a failed delivery

#### `webhooks deliveries list` (alias: `ls`)

List deliveries for a webhook

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--webhook-id <id>` | Webhook ID | - | Yes |
| `--limit <n>` | Number of deliveries to return (default: 50) | - | No |
| `--json` | Output in JSON format | - | No |

#### `webhooks deliveries show`

Show delivery details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--webhook-id <id>` | Webhook ID | - | Yes |
| `--delivery-id <id>` | Delivery ID | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `webhooks deliveries retry`

Retry a failed delivery

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--webhook-id <id>` | Webhook ID | - | Yes |
| `--delivery-id <id>` | Delivery ID | - | Yes |

## `containers` (alias: `cts`)

Manage project containers in environments

**Subcommands:**

- `list` (`ls`) - List containers in an environment, or across all environments if -e omitted
- `show` - Show container details
- `start` - Start a stopped container
- `stop` - Stop a running container
- `restart` - Restart a container
- `history` - List containers that have run in an environment, including ones replaced by a later redeploy; every currently-running container is always included
- `metrics` - Get container resource metrics (all containers if no container ID specified)
- `get-environment-variable` - Get container environment variable
- `metrics-get-history` - Fetch a time-series range for a single container resource metric (recorded by the container health monitor..
- `stream-metrics` - Stream container metrics via Server-Sent Events (SSE)

### `containers list` (alias: `ls`)

List containers in an environment, or across all environments if -e omitted

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project-id <id>` | Project ID | - | Yes |
| `-e, --environment-id <id>` | Environment ID (optional - lists all environments if omitted) | - | No |
| `--json` | Output in JSON format | - | No |

### `containers show`

Show container details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project-id <id>` | Project ID | - | Yes |
| `-e, --environment-id <id>` | Environment ID | - | Yes |
| `-c, --container-id <id>` | Container ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `containers start`

Start a stopped container

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project-id <id>` | Project ID | - | Yes |
| `-e, --environment-id <id>` | Environment ID | - | Yes |
| `-c, --container-id <id>` | Container ID | - | Yes |

### `containers stop`

Stop a running container

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project-id <id>` | Project ID | - | Yes |
| `-e, --environment-id <id>` | Environment ID | - | Yes |
| `-c, --container-id <id>` | Container ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |

### `containers restart`

Restart a container

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project-id <id>` | Project ID | - | Yes |
| `-e, --environment-id <id>` | Environment ID | - | Yes |
| `-c, --container-id <id>` | Container ID | - | Yes |

### `containers history`

List containers that have run in an environment, including ones replaced by a later redeploy; every currently-running container is always included

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project-id <id>` | Project ID | - | Yes |
| `-e, --environment-id <id>` | Environment ID | - | Yes |
| `-d, --deployment-id <id>` | Only list containers belonging to this deployment | - | No |
| `-l, --limit <count>` | Max REPLACED container rows to return on top of the running ones, newest first (default 20, max 100) | - | No |
| `--json` | Output in JSON format | - | No |

### `containers metrics`

Get container resource metrics (all containers if no container ID specified)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project-id <id>` | Project ID | - | Yes |
| `-e, --environment-id <id>` | Environment ID | - | Yes |
| `-c, --container-id <id>` | Container ID (optional - shows all if not specified) | - | No |
| `--json` | Output in JSON format | - | No |
| `-w, --watch` | Watch mode - continuously update metrics | - | No |
| `-i, --interval <seconds>` | Refresh interval in seconds (default: 2) | `2` | No |

### `containers get-environment-variable <environment-id> <container-id> <variable-name>`

Get container environment variable

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `containers metrics-get-history <environment-id> <container-id>`

Fetch a time-series range for a single container resource metric (recorded by the container health monitor..

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--metric <value>` | Dotted metric name, e.g. 'container.cpu_percent' or 'container.memory_used_bytes' [required] | - | No |
| `--range <value>` | Time window: '1h', '6h', '24h', or '7d' (defaults to '1h') | - | No |
| `--json` | Output in JSON format | - | No |

### `containers stream-metrics <environment-id> <container-id>`

Stream container metrics via Server-Sent Events (SSE)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--interval <n>` | Update interval in milliseconds (default: 1000) | - | No |
| `--json` | Output in JSON format | - | No |

## `cluster`

Cluster-wide multi-node operations

**Subcommands:**

- `dns` - Cluster DNS resolver (ADR-024) operations
- `network` - The compute network workloads get their addresses from
- `join-token` - The shared token worker nodes join with
- `enrollment-tokens` - Short-lived, single-use tokens a new node enrolls with
- `rotate-ca` - Replace a compromised cluster CA: every node re-enrolls and outstanding enrollment tokens are revoked

### `cluster dns`

Cluster DNS resolver (ADR-024) operations

**Subcommands:**

- `status` - Show whether cluster DNS is healthy across every node — resolver status, last sync, and errors — without SSHing into a node to read logs
- `resolvers` - Each node's resolver: health, version, records served and last sync
- `records` - The internal zone's records and who owns them, newest first
- `queries` - Recent queries the internal resolvers answered, newest first
- `traffic` - Queries per outcome over time for one node's resolver
- `resolve` - Resolve a name from one node's resolver, optionally as a project or sandbox would see it

#### `cluster dns status`

Show whether cluster DNS is healthy across every node — resolver status, last sync, and errors — without SSHing into a node to read logs

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `cluster dns resolvers`

Each node's resolver: health, version, records served and last sync

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `cluster dns records`

The internal zone's records and who owns them, newest first

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--search <text>` | Only records whose name contains this | - | No |
| `--node <id>` | Only records served by this node | - | No |
| `--owner-kind <kind>` | Only records owned by this kind (e.g. environment, service, sandbox) | - | No |
| `--page <n>` | Page (default 1) | - | No |
| `--page-size <n>` | Records per page (max 100) | - | No |
| `--json` | Output in JSON format | - | No |

#### `cluster dns queries`

Recent queries the internal resolvers answered, newest first

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--node <id>` | Only this node | - | No |
| `--outcome <outcome>` | Only this outcome (e.g. answered, nxdomain, refused) | - | No |
| `--zone <zone>` | Only this zone | - | No |
| `--name <name>` | Only this queried name | - | No |
| `--project <id>` | Only queries from this project ID | - | No |
| `--page <n>` | Page (default 1) | - | No |
| `--page-size <n>` | Queries per page (max 100) | - | No |
| `--json` | Output in JSON format | - | No |

#### `cluster dns traffic`

Queries per outcome over time for one node's resolver

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--node <id>` | Node (default: the control plane) | - | No |
| `--range <range>` | Time range, e.g. 1h, 24h, 7d | - | No |
| `--json` | Output in JSON format | - | No |

#### `cluster dns resolve <name>`

Resolve a name from one node's resolver, optionally as a project or sandbox would see it

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--node <id>` | Node whose resolver answers | - | Yes |
| `--type <type>` | Record type (A, AAAA, CNAME, SRV, TXT) | - | No |
| `--project <id>` | Ask as this project ID | - | No |
| `--sandbox <id>` | Ask as this sandbox | - | No |
| `--json` | Output in JSON format | - | No |

### `cluster network`

The compute network workloads get their addresses from

**Subcommands:**

- `show` - Show the compute pool, whether it can change, and each node's allocation
- `set` - Change the compute pool (only while no allocation uses it)
- `new-network-id` - Give this cluster its own VXLAN network ID, so it cannot collide with another cluster on the same network

#### `cluster network show`

Show the compute pool, whether it can change, and each node's allocation

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `cluster network set`

Change the compute pool (only while no allocation uses it)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--compute-pool <cidr>` | CIDR workloads get addresses from | - | Yes |
| `--overlay-network <name>` | Docker overlay network name | - | No |
| `--subnet-prefix <len>` | Per-node subnet prefix length | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

#### `cluster network new-network-id`

Give this cluster its own VXLAN network ID, so it cannot collide with another cluster on the same network

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `cluster join-token`

The shared token worker nodes join with

**Subcommands:**

- `status` - Show whether a join token is configured
- `generate` - Generate a new join token (replaces the current one; shown once)
- `revoke` - Revoke the join token; no new node can join with it

#### `cluster join-token status`

Show whether a join token is configured

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `cluster join-token generate`

Generate a new join token (replaces the current one; shown once)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask before replacing an existing token | - | No |
| `--json` | Output in JSON format | - | No |

#### `cluster join-token revoke`

Revoke the join token; no new node can join with it

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `cluster enrollment-tokens`

Short-lived, single-use tokens a new node enrolls with

**Subcommands:**

- `list` (`ls`) - List valid enrollment tokens (the tokens themselves are never returned)
- `create` (`mint`) - Mint an enrollment token (shown once)
- `revoke` - Revoke an enrollment token

#### `cluster enrollment-tokens list` (alias: `ls`)

List valid enrollment tokens (the tokens themselves are never returned)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `cluster enrollment-tokens create` (alias: `mint`)

Mint an enrollment token (shown once)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--ttl <seconds>` | How long it is valid | - | No |
| `--max-uses <n>` | How many nodes may enroll with it | - | No |
| `--node <name>` | Only a node with this name may use it | - | No |
| `--json` | Output in JSON format | - | No |

#### `cluster enrollment-tokens revoke <id>`

Revoke an enrollment token

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `cluster rotate-ca`

Replace a compromised cluster CA: every node re-enrolls and outstanding enrollment tokens are revoked

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--expected-fingerprint <sha256>` | Fingerprint of the current CA, read through a trusted channel just before | - | Yes |
| `-y, --yes` | Do not ask; sends the confirmation "ROTATE CLUSTER CA" for you | - | No |
| `--json` | Output in JSON format | - | No |

## `nodes`

Worker nodes and workload placement

**Subcommands:**

- `capability` - Show whether this install can run workloads at all — local workloads plus joined worker nodes — so a deploy that could never be scheduled is visible before it is queued
- `mesh` - WireGuard mesh: lets nodes that only share the internet with the control plane join it, encrypted. Shows whether it is on and how each node is connected
- `pair` - Pair nodes this control plane dials: for a control plane nodes cannot reach (a laptop, a server behind NAT). Lists recent pairings and their progress
- `ssh` - Add servers over SSH: the control plane logs in, installs webcasa if needed, pairs the server and starts its agent. Lists recent ones and their progress
- `resources` - What the scheduler keeps for the OS and Web.Casa on a node, and whether a placement that does not fit the remaining capacity is refused
- `state-status` - Show the workload plane's desired-state stream: whether it runs here, its lag and counters
- `show` - Show one node: status, addresses, labels and capacity
- `containers` - List the containers running on a node
- `drain` - Stop scheduling on a node and move its replicas elsewhere (redeploys the affected environments)
- `undrain` - Let a drained node accept new deployments again
- `remove` (`rm`) - Remove a drained node from the cluster and from every placement that targets it
- `build-limits` - Show a worker node's build limits, or change them with flags
- `public-ingress` - Show or change whether a node serves public HTTP(S) traffic itself, and on which ports and addresses
- `workload-mode` - Show an environment's workload mode, or set it (legacy, shadow, enforce); operator-only

### `nodes capability`

Show whether this install can run workloads at all — local workloads plus joined worker nodes — so a deploy that could never be scheduled is visible before it is queued

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `nodes mesh`

WireGuard mesh: lets nodes that only share the internet with the control plane join it, encrypted. Shows whether it is on and how each node is connected

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

**Subcommands:**

- `enable` - Turn the WireGuard mesh on. The control plane and every agent move onto it within a minute; it can be turned off again only while no node is on it
- `disable` - Turn the WireGuard mesh off. Refused, with the reason, while a node is on it, a pairing is in progress or the cluster network runs over it. The control plane stops tending its end; the interface itself goes away when `webcasa serve` restarts
- `hub` - Mesh hub: a member that relays between members that cannot reach each other (two nodes behind NAT). Shows the hub and every pair it carries
- `doctor` - Check the mesh from the control plane: its end, every node link and every pairing in progress, each failure with what fixes it. Exits 1 when a check fails. For a node's own end, run `webcasa doctor mesh` on it

#### `nodes mesh enable`

Turn the WireGuard mesh on. The control plane and every agent move onto it within a minute; it can be turned off again only while no node is on it

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--cidr <cidr>` | Mesh address pool (private IPv4, clear of the compute pool) | - | No |
| `--port <port>` | UDP port every node must accept from the others | - | No |
| `--node-api-port <port>` | TCP port nodes reach this control plane on over the mesh (default: the mesh port) | - | No |
| `-y, --yes` | Skip the confirmation prompt (for automation) | - | No |
| `--json` | Output in JSON format | - | No |

#### `nodes mesh disable`

Turn the WireGuard mesh off. Refused, with the reason, while a node is on it, a pairing is in progress or the cluster network runs over it. The control plane stops tending its end; the interface itself goes away when `webcasa serve` restarts

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Skip the confirmation prompt (for automation) | - | No |
| `--json` | Output in JSON format | - | No |

#### `nodes mesh hub`

Mesh hub: a member that relays between members that cannot reach each other (two nodes behind NAT). Shows the hub and every pair it carries

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

**Subcommands:**

- `set` - Make <member> the hub: control-plane, or a node name. Pairs that never connect move onto it within a few minutes. The hub can read the traffic it relays: pick your own machine
- `unset` - Remove the hub: relayed pairs go back to trying the direct path

##### `nodes mesh hub set <member>`

Make <member> the hub: control-plane, or a node name. Pairs that never connect move onto it within a few minutes. The hub can read the traffic it relays: pick your own machine

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Skip the confirmation prompt (for automation) | - | No |
| `--json` | Output in JSON format | - | No |

##### `nodes mesh hub unset`

Remove the hub: relayed pairs go back to trying the direct path

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Skip the confirmation prompt (for automation) | - | No |
| `--json` | Output in JSON format | - | No |

#### `nodes mesh doctor`

Check the mesh from the control plane: its end, every node link and every pairing in progress, each failure with what fixes it. Exits 1 when a check fails. For a node's own end, run `webcasa doctor mesh` on it

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `nodes pair`

Pair nodes this control plane dials: for a control plane nodes cannot reach (a laptop, a server behind NAT). Lists recent pairings and their progress

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

**Subcommands:**

- `create` - Start pairing the node at --address. Prints the one command to run on it; the control plane then dials it on the mesh port until it answers (30 minutes)
- `cancel` - Cancel a pending pairing: its command stops working and its address is released

#### `nodes pair create`

Start pairing the node at --address. Prints the one command to run on it; the control plane then dials it on the mesh port until it answers (30 minutes)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--address <ip[:port]>` | The node's public IP (and mesh port, if not the default) | - | Yes |
| `--name <name>` | Name the node registers under (default: worker-<random>) | - | No |
| `--json` | Output in JSON format (includes the command, which holds a secret) | - | No |

#### `nodes pair cancel <id>`

Cancel a pending pairing: its command stops working and its address is released

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Skip the confirmation prompt (for automation) | - | No |
| `--json` | Output in JSON format | - | No |

### `nodes ssh`

Add servers over SSH: the control plane logs in, installs webcasa if needed, pairs the server and starts its agent. Lists recent ones and their progress

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--page <n>` | Page to show (default 1) | - | No |
| `--per-page <n>` | Servers per page (default 20, max 100) | - | No |
| `--json` | Output in JSON format | - | No |

**Subcommands:**

- `add` - Add the server at --host. Shows its SSH host key to confirm first (or pass --host-key). Credentials are used for this enrollment only and never stored
- `host-key` - Read the SSH host key of the server at --host, to verify it before `nodes ssh add --host-key`. Nothing is logged in to or changed
- `show` - Show one enrollment: its progress and the log with the server output

#### `nodes ssh add`

Add the server at --host. Shows its SSH host key to confirm first (or pass --host-key). Credentials are used for this enrollment only and never stored

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--host <host>` | Hostname or IP address of the server | - | Yes |
| `--port <port>` | SSH port | `22` | No |
| `--user <user>` | User to log in as: root, or a user with sudo | `root` | No |
| `--identity-file <path>` | Log in with this private key | - | No |
| `--ask-passphrase` | Prompt for the private key passphrase | - | No |
| `--passphrase-stdin` | Read the private key passphrase from stdin (not with --password-stdin) | - | No |
| `--password-stdin` | Read the password from stdin (default: prompt for it) | - | No |
| `--host-key <fingerprint>` | The SHA256:… host key fingerprint you verified (see `nodes ssh host-key`) | - | No |
| `--name <name>` | Name the node registers under (default: worker-<random>) | - | No |
| `--node-address <ip[:port]>` | The server's public address for WireGuard, if not the one SSH connects to | - | No |
| `--no-wait` | Return once started instead of following the progress | - | No |
| `--json` | Output in JSON format | - | No |

#### `nodes ssh host-key`

Read the SSH host key of the server at --host, to verify it before `nodes ssh add --host-key`. Nothing is logged in to or changed

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--host <host>` | Hostname or IP address of the server | - | Yes |
| `--port <port>` | SSH port | `22` | No |
| `--json` | Output in JSON format | - | No |

#### `nodes ssh show <id>`

Show one enrollment: its progress and the log with the server output

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `nodes resources`

What the scheduler keeps for the OS and Web.Casa on a node, and whether a placement that does not fit the remaining capacity is refused

**Subcommands:**

- `show` - Show a node's reservation and resource policy (node id; 0 or "control-plane" for the control plane)
- `set` - Change a node's resource policy or reservation. Giving only one of --reserve-cpu and --reserve-memory keeps the node's current value for the other

#### `nodes resources show <node>`

Show a node's reservation and resource policy (node id; 0 or "control-plane" for the control plane)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `nodes resources set <node>`

Change a node's resource policy or reservation. Giving only one of --reserve-cpu and --reserve-memory keeps the node's current value for the other

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--policy <policy>` | best_effort (reservations not checked) or enforced (placements that do not fit are refused) | - | No |
| `--reserve-cpu <millis>` | CPU kept for the OS and Web.Casa, in millicores (1000 = one core) | - | No |
| `--reserve-memory <mb>` | Memory kept for the OS and Web.Casa, in MB | - | No |
| `--reset-reserved` | Go back to the default reservation for the node's role | - | No |
| `--json` | Output in JSON format | - | No |

### `nodes state-status`

Show the workload plane's desired-state stream: whether it runs here, its lag and counters

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `nodes show <node-id>`

Show one node: status, addresses, labels and capacity

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `nodes containers <node-id>`

List the containers running on a node

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `nodes drain <node-id>`

Stop scheduling on a node and move its replicas elsewhere (redeploys the affected environments)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--status` | Only show drain progress | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `nodes undrain <node-id>`

Let a drained node accept new deployments again

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `nodes remove <node-id>` (alias: `rm`)

Remove a drained node from the cluster and from every placement that targets it

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--force` | Remove even if the node is not drained (its containers are not moved first) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `nodes build-limits <node-id>`

Show a worker node's build limits, or change them with flags

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--timeout <seconds>` | Longest a build may run | - | No |
| `--concurrency <n>` | Builds that may run at once | - | No |
| `--queue-wait <seconds>` | Longest a build may wait for a slot | - | No |
| `--json` | Output in JSON format | - | No |

### `nodes public-ingress <node-id>`

Show or change whether a node serves public HTTP(S) traffic itself, and on which ports and addresses

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--enable` | Serve public traffic on this node | - | No |
| `--disable` | Stop serving public traffic on this node | - | No |
| `--http-port <port>` | HTTP port to listen on | - | No |
| `--https-port <port>` | HTTPS port to listen on | - | No |
| `--listen-address <addr>` | Local address to bind ("" for automatic) | - | No |
| `--public-address <addr>` | Address DNS points at ("" for the listen address) | - | No |
| `--lease <duration>` | How long it keeps serving without the control plane: 5m to 30d, or default (7d) | - | No |
| `--toggle-only` | Only flip enabled with --enable/--disable, without saving ports or addresses | - | No |
| `--check` | Check from the control plane that the node answers on its public address | - | No |
| `-y, --yes` | Do not ask before disabling | - | No |
| `--json` | Output in JSON format | - | No |

### `nodes workload-mode <environment-id> [mode]`

Show an environment's workload mode, or set it (legacy, shadow, enforce); operator-only

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask before changing it | - | No |
| `--json` | Output in JSON format | - | No |

## `analytics` (alias: `stats`)

View proxy-backed API traffic and AI crawler analytics

**Subcommands:**

- `ai-agents` - Show AI crawler / provider breakdown (web /analytics/ai-agents)
- `ai-pages` - Show pages crawled by AI agents, with distinct-agent counts
- `ai-page` - Show which agents/providers crawled a single page (e.g. /docs)
- `api-routes` - Show top API routes by request count from proxy traffic aggregation
- `api-callers` - Show top API callers by client IP from proxy traffic aggregation
- `api-ip` - Show routes called by one client IP with latency and error analytics
- `api-path` - Show client IPs calling one path with latency and error analytics
- `api-query` - Run a typed multi-dimensional API traffic aggregation

### `analytics ai-agents`

Show AI crawler / provider breakdown (web /analytics/ai-agents)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--period <period>` | Time period: today, <n>h, <n>d, <n>m (e.g. 24h, 7d, 30d) | `24h` | No |
| `--limit <n>` | Number of rows to fetch (default: 20, max: 100) | - | No |
| `--group-by <mode>` | Group rows by "agent" (default) or "provider" | `agent` | No |
| `--path <path>` | Restrict to one URL path (e.g. /docs) | - | No |
| `--json` | Output in JSON format | - | No |
| `--environment-id <n>` | Only this environment of the project (an ID) | - | No |

### `analytics ai-pages`

Show pages crawled by AI agents, with distinct-agent counts

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--period <period>` | Time period: today, <n>h, <n>d, <n>m (e.g. 24h, 7d, 30d) | `24h` | No |
| `--limit <n>` | Number of pages to fetch (default: 20, max: 100) | - | No |
| `--path <path>` | Restrict to one URL path (returns just that row) | - | No |
| `--with-agents` | Also fetch and render the per-agent split for each page (slower) | - | No |
| `--json` | Output in JSON format | - | No |
| `--environment-id <n>` | Only this environment of the project (an ID) | - | No |

### `analytics ai-page <path>`

Show which agents/providers crawled a single page (e.g. /docs)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--period <period>` | Time period: today, <n>h, <n>d, <n>m (e.g. 24h, 7d, 30d) | `24h` | No |
| `--limit <n>` | Number of rows to fetch (default: 50, max: 100) | - | No |
| `--group-by <mode>` | Group rows by "agent" (default) or "provider" | `agent` | No |
| `--json` | Output in JSON format | - | No |
| `--environment-id <n>` | Only this environment of the project (an ID) | - | No |

### `analytics api-routes`

Show top API routes by request count from proxy traffic aggregation

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--environment-id <id>` | Restrict traffic to one environment ID | - | No |
| `--period <period>` | Time period: today, <n>h, <n>d, <n>m (e.g. 1h, 6h, 48h, 7d, 30d, 3m) | `24h` | No |
| `--limit <n>` | Number of routes to return (default: 20, max: 100) | - | No |
| `--offset <n>` | Number of ranked routes to skip (default: 0) | - | No |
| `--sort-by <metric>` | Sort by requests, latency_avg, or error_rate | `requests` | No |
| `--order <direction>` | Sort direction: asc or desc | `desc` | No |
| `--include-synthetic` | Include Web.Casa status-monitor checks | - | No |
| `--json` | Output in JSON format | - | No |

### `analytics api-callers`

Show top API callers by client IP from proxy traffic aggregation

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--environment-id <id>` | Restrict traffic to one environment ID | - | No |
| `--period <period>` | Time period: today, <n>h, <n>d, <n>m (e.g. 1h, 6h, 48h, 7d, 30d, 3m) | `24h` | No |
| `--limit <n>` | Number of callers to return (default: 20, max: 100) | - | No |
| `--offset <n>` | Number of ranked callers to skip (default: 0) | - | No |
| `--sort-by <metric>` | Sort by requests or error_rate | `requests` | No |
| `--order <direction>` | Sort direction: asc or desc | `desc` | No |
| `--include-synthetic` | Include Web.Casa status-monitor checks | - | No |
| `--json` | Output in JSON format | - | No |

### `analytics api-ip <ip>`

Show routes called by one client IP with latency and error analytics

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--environment-id <id>` | Restrict traffic to one environment ID | - | No |
| `--period <period>` | Time period (e.g. 1h, 24h, 7d, 30d) | `24h` | No |
| `--limit <n>` | Rows per page (default: 20, max: 100) | - | No |
| `--page <n>` | Page number | `1` | No |
| `--sort-by <metric>` | Sort by requests, latency_avg, or error_rate | `requests` | No |
| `--order <direction>` | Sort direction: asc or desc | `desc` | No |
| `--include-synthetic` | Include Web.Casa status-monitor checks | - | No |
| `--json` | Output in JSON format | - | No |

### `analytics api-path <path>`

Show client IPs calling one path with latency and error analytics

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--environment-id <id>` | Restrict traffic to one environment ID | - | No |
| `--period <period>` | Time period (e.g. 1h, 24h, 7d, 30d) | `24h` | No |
| `--limit <n>` | Rows per page (default: 20, max: 100) | - | No |
| `--page <n>` | Page number | `1` | No |
| `--sort-by <metric>` | Sort by requests or error_rate | `requests` | No |
| `--order <direction>` | Sort direction: asc or desc | `desc` | No |
| `--include-synthetic` | Include Web.Casa status-monitor checks | - | No |
| `--json` | Output in JSON format | - | No |

### `analytics api-query`

Run a typed multi-dimensional API traffic aggregation

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--group-by <dimensions>` | Comma-separated dimensions (omit for one overall rollup) | - | No |
| `--metrics <metrics>` | Comma-separated metrics (e.g. requests,error_rate,latency_p95) | - | Yes |
| `--filter <dimension:operator:value>` | Repeatable filter (operators: eq, not_eq, contains, starts_with, in) | `` | No |
| `--sort-by <field>` | Requested dimension or metric to sort by | - | No |
| `--order <direction>` | Sort direction: asc or desc | `desc` | No |
| `-p, --project <project>` | Project slug or ID | - | No |
| `--environment-id <id>` | Restrict traffic to one environment ID | - | No |
| `--period <period>` | Time period (e.g. 1h, 24h, 7d, 30d) | `24h` | No |
| `--page <n>` | Page number | `1` | No |
| `--limit <n>` | Rows per page (default: 20, max: 100) | - | No |
| `--include-synthetic` | Include Web.Casa status-monitor checks | - | No |
| `--json` | Output in JSON format | - | No |

## `server`

Resource usage of the machine running the Web.Casa control plane (what /monitoring/server shows)

**Subcommands:**

- `status` - Latest CPU, memory, disk, block I/O and network I/O sample for the control-plane host
- `metrics` - Time series of one control-plane host metric, e.g. node.cpu_percent or node.network_rx_bytes_total
- `cluster-metrics` - Time series of one metric combined across nodes (counters summed, ratios averaged)
- `cluster-latest` - Latest value of every metric, combined across nodes
- `reporting` - Whether each worker reports metrics, and why not
- `disk-health` - Latest software RAID and drive SMART health for a node
- `alert-rules` - CPU, memory and disk alerts on a node
- `docker-disk-usage` (`df`) - Docker disk usage by images, containers, volumes and build cache (docker system df) on the control-plane host

### `server status`

Latest CPU, memory, disk, block I/O and network I/O sample for the control-plane host

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--node <id>` | Node ID (0 = control plane) | `0` | No |
| `--json` | Output in JSON format | - | No |

### `server metrics`

Time series of one control-plane host metric, e.g. node.cpu_percent or node.network_rx_bytes_total

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--metric <name>` | Metric name (node.cpu_percent, node.memory_used_bytes, node.disk_used_bytes, node.disk_read_bytes_total, node.network_tx_bytes_total, ...) | - | Yes |
| `--range <range>` | Time window: 1h, 6h, 24h, 7d | `1h` | No |
| `--start <time>` | Start of an explicit window (ISO 8601); with --end, instead of --range | - | No |
| `--end <time>` | End of an explicit window (ISO 8601) | - | No |
| `--node <id>` | Node ID (0 = control plane) | `0` | No |
| `--json` | Output in JSON format | - | No |

### `server cluster-metrics`

Time series of one metric combined across nodes (counters summed, ratios averaged)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--metric <name>` | Metric name, e.g. node.cpu_percent | - | Yes |
| `--nodes <ids>` | Comma-separated node IDs, e.g. 0,1,2 | - | Yes |
| `--range <range>` | Time window, e.g. 1h, 24h, 7d | - | No |
| `--start <time>` | Start of an explicit window (ISO 8601) | - | No |
| `--end <time>` | End of an explicit window (ISO 8601) | - | No |
| `--json` | Output in JSON format | - | No |

### `server cluster-latest`

Latest value of every metric, combined across nodes

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--nodes <ids>` | Comma-separated node IDs | - | Yes |
| `--json` | Output in JSON format | - | No |

### `server reporting`

Whether each worker reports metrics, and why not

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `server disk-health`

Latest software RAID and drive SMART health for a node

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--node <id>` | Node ID (0 = control plane) | `0` | No |
| `--json` | Output in JSON format | - | No |

### `server alert-rules`

CPU, memory and disk alerts on a node

**Subcommands:**

- `get` - Show one of a node's resource alerts
- `create` - Alert when a node metric crosses a threshold
- `delete` (`rm`) - Delete a node's resource alert

#### `server alert-rules get <id> <rule-id>`

Show one of a node's resource alerts

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `server alert-rules create`

Alert when a node metric crosses a threshold

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--node <id>` | Node ID (0 = control plane) | `0` | No |
| `--name <name>` | Rule name | - | Yes |
| `--metric <name>` | Metric, e.g. node.cpu_percent or node.disk_used_percent | - | Yes |
| `--comparator <op>` | One of >, <, >=, <=, or gt, lt, gte, lte | - | Yes |
| `--threshold <value>` | Threshold value | - | Yes |
| `--severity <level>` | One of warning, critical | `warning` | No |
| `--for <seconds>` | How long the condition must hold before it fires | - | No |
| `--disabled` | Create it turned off | - | No |
| `--json` | Output in JSON format | - | No |

#### `server alert-rules delete <rule-id>` (alias: `rm`)

Delete a node's resource alert

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--node <id>` | Node ID (0 = control plane) | `0` | No |
| `-y, --yes` | Do not ask for confirmation | - | No |

### `server docker-disk-usage` (alias: `df`)

Docker disk usage by images, containers, volumes and build cache (docker system df) on the control-plane host

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--node <id>` | Node ID (0 = control plane) | `0` | No |
| `--json` | Output in JSON format | - | No |

## `ingress`

How this Web.Casa machine receives traffic for your apps

**Subcommands:**

- `private` - Serve private addresses from this machine, only to connections from your private network (Tailscale, WireGuard, NetBird, your LAN…)

### `ingress private`

Serve private addresses from this machine, only to connections from your private network (Tailscale, WireGuard, NetBird, your LAN…)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--listen <address>` | One of this machine's private addresses, or "tailscale" for its Tailscale address | - | No |
| `--admit <cidr...>` | Who may connect, as private ranges (default: the network of the --listen address; Tailscale's ranges on Tailscale) | - | No |
| `--off` | Stop serving private addresses from this machine | - | No |
| `--json` | Output in JSON format | - | No |

## `data`

Browse the data inside a service (tables, collections, keys, objects) — read-only

**Subcommands:**

- `info` - Show what a service supports and how its containers nest
- `containers` (`databases`) - List top-level containers (databases, or buckets for S3)
- `tables` (`entities`) - List tables, collections, keys or objects in a container
- `schema` (`columns`) - Show an entity's columns, types and row count
- `rows` (`select`) - Read rows from an entity

### `data info <service>`

Show what a service supports and how its containers nest

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `data containers <service>` (alias: `databases`)

List top-level containers (databases, or buckets for S3)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--path <path>` | List containers nested under this path instead of the root | - | No |
| `--json` | Output in JSON format | - | No |

### `data tables <service>` (alias: `entities`)

List tables, collections, keys or objects in a container

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--path <path>` | Container path, slash-separated (e.g. mydb/public) | - | Yes |
| `--limit <n>` | Maximum entities to return (default: 100) | - | No |
| `--next-token <token>` | Continue from the next_token of a previous page | - | No |
| `--json` | Output in JSON format | - | No |

### `data schema <service> <entity>` (alias: `columns`)

Show an entity's columns, types and row count

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--path <path>` | Container path, slash-separated (e.g. mydb/public) | - | Yes |
| `--json` | Output in JSON format | - | No |

### `data rows <service> <entity>` (alias: `select`)

Read rows from an entity

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--path <path>` | Container path, slash-separated (e.g. mydb/public) | - | Yes |
| `--filter <json>` | Backend-specific filter as JSON (SQL: '{"where":"id > 5"}'). See: webcasa data info <service> | - | No |
| `--limit <n>` | Maximum rows to return (default: 20) | - | No |
| `--offset <n>` | Rows to skip (default: 0) | - | No |
| `--sort-by <field>` | Field to sort by | - | No |
| `--sort-order <order>` | asc or desc (default: asc) | - | No |
| `--json` | Output in JSON format | - | No |

## `custom-domains` (alias: `cdom`)

Manage project custom domains

**Subcommands:**

- `list` (`ls`) - List custom domains for a project
- `create` (`add`) - Create a custom domain for a project
- `show` - Show custom domain details
- `update` - Update a custom domain
- `remove` (`rm`) - Remove a custom domain
- `link-cert` - Link a custom domain to a certificate
- `get-visible-by-hostname` - Find the project assignment for a certificate hostname
- `reassign` - Move a domain between projects without deleting its route or certificate

### `custom-domains list` (alias: `ls`)

List custom domains for a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `custom-domains create` (alias: `add`)

Create a custom domain for a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `-d, --domain <domain>` | Domain name | - | No |
| `--environment-id <id>` | Environment ID | `0` | No |
| `--branch <branch>` | Branch name | - | No |
| `--redirect-to <url>` | Redirect target URL | - | No |
| `--status-code <code>` | HTTP status code for redirects | - | No |
| `--service <name>` | Docker Compose service the domain routes to (compose projects only) | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |

### `custom-domains show`

Show custom domain details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--domain-id <id>` | Custom domain ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `custom-domains update`

Update a custom domain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--domain-id <id>` | Custom domain ID | - | Yes |
| `-d, --domain <domain>` | New domain name | - | No |
| `--environment-id <id>` | New environment ID | - | No |
| `--branch <branch>` | New branch name | - | No |
| `--redirect-to <url>` | New redirect target URL | - | No |
| `--status-code <code>` | New HTTP status code for redirects | - | No |
| `--service <name>` | Docker Compose service the domain routes to ("" routes to the default service) | - | No |

### `custom-domains remove` (alias: `rm`)

Remove a custom domain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--domain-id <id>` | Custom domain ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation (alias for --force) | - | No |

### `custom-domains link-cert`

Link a custom domain to a certificate

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--domain-id <id>` | Custom domain ID | - | Yes |
| `--certificate-id <id>` | Certificate ID | - | Yes |

### `custom-domains get-visible-by-hostname <hostname>`

Find the project assignment for a certificate hostname

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `custom-domains reassign <source-project-id> <domain-id>`

Move a domain between projects without deleting its route or certificate

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--target-environment-id <n>` | Body field target_environment_id [required] | - | No |
| `--target-project-id <n>` | Body field target_project_id [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

## `dns-provider` (alias: `dnsp`)

Manage DNS providers and managed domains

**Subcommands:**

- `list` (`ls`) - List all DNS providers
- `create` (`add`) - Create a new DNS provider
- `show` - Show DNS provider details
- `update` - Update a DNS provider
- `remove` (`rm`) - Delete a DNS provider
- `test` - Test DNS provider connection
- `zones` - List DNS zones for a provider
- `domains` - Manage domains associated with a DNS provider
- `lookup` - Lookup DNS A records for a domain
- `update-managed-domain` - Update a managed domain's settings (hostname mode, sync opt-in, auto-manage)
- `apply-hostname-mode` - Apply a hostname mode to a managed domain (persist + optional DNS sync + route reload)
- `preview-hostname-mode` - Preview the impact of switching a managed domain's hostname mode

### `dns-provider list` (alias: `ls`)

List all DNS providers

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `dns-provider create` (alias: `add`)

Create a new DNS provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | Provider name | - | No |
| `-t, --type <type>` | Provider type (cloudflare, bunny, route53, digitalocean, namecheap, gcp, azure, powerdns, manual, pebble) | - | No |
| `-d, --description <description>` | Provider description | - | No |
| `--api-token <token>` | API token (Cloudflare, DigitalOcean; prefer --api-token-stdin to keep it out of shell history) | - | No |
| `--api-token-stdin` | Read the API token from stdin | - | No |
| `--account-id <id>` | Cloudflare account ID (optional) | - | No |
| `--access-key-id <key>` | AWS access key ID | - | No |
| `--secret-access-key <secret>` | AWS secret access key (prefer --secret-access-key-stdin to keep it out of shell history) | - | No |
| `--secret-access-key-stdin` | Read the AWS secret access key from stdin | - | No |
| `--region <region>` | AWS region | - | No |
| `--api-user <user>` | Namecheap API user | - | No |
| `--api-key <key>` | API key (Bunny, Namecheap, PowerDNS; prefer --api-key-stdin to keep it out of shell history) | - | No |
| `--api-key-stdin` | Read the Bunny, Namecheap or PowerDNS API key from stdin | - | No |
| `--api-url <url>` | PowerDNS webserver URL, e.g. http://10.0.0.5:8081 | - | No |
| `--server-id <id>` | PowerDNS server ID (default: localhost) | - | No |
| `--username <username>` | Namecheap username | - | No |
| `--client-ip <ip>` | Namecheap whitelisted client IP | - | No |
| `--project-id <id>` | GCP project ID | - | No |
| `--service-account-email <email>` | GCP service account email | - | No |
| `--private-key-id <id>` | GCP private key ID | - | No |
| `--private-key <key>` | GCP private key (prefer --private-key-stdin to keep it out of shell history) | - | No |
| `--private-key-stdin` | Read the GCP private key from stdin | - | No |
| `--tenant-id <id>` | Azure tenant ID | - | No |
| `--client-id <id>` | Azure client ID | - | No |
| `--client-secret <secret>` | Azure client secret (prefer --client-secret-stdin to keep it out of shell history) | - | No |
| `--client-secret-stdin` | Read the Azure client secret from stdin | - | No |
| `--subscription-id <id>` | Azure subscription ID | - | No |
| `--resource-group <name>` | Azure resource group | - | No |
| `--management-url <url>` | pebble-challtestsrv management API URL (local ACME test server only) | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |

### `dns-provider show`

Show DNS provider details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `dns-provider update`

Update a DNS provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `-n, --name <name>` | New provider name | - | No |
| `-d, --description <description>` | New description | - | No |
| `--api-key <key>` | New API key/token (prefer --api-key-stdin to keep it out of shell history) | - | No |
| `--api-key-stdin` | Read the new API key/token from stdin | - | No |
| `--active <boolean>` | Set active status (true/false) | - | No |

### `dns-provider remove` (alias: `rm`)

Delete a DNS provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `dns-provider test`

Test DNS provider connection

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |

### `dns-provider zones`

List DNS zones for a provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `dns-provider domains`

Manage domains associated with a DNS provider

**Subcommands:**

- `list` (`ls`) - List managed domains for a provider
- `add` - Add a managed domain to a provider
- `remove` (`rm`) - Remove a managed domain from a provider
- `verify` - Verify a managed domain

#### `dns-provider domains list` (alias: `ls`)

List managed domains for a provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `--json` | Output in JSON format | - | No |

#### `dns-provider domains add`

Add a managed domain to a provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Provider ID | - | Yes |
| `-d, --domain <domain>` | Domain name | - | Yes |
| `--auto-manage` | Enable auto-management for DNS records | - | No |
| `--generated-hostname-mode <value>` | Layout of generated hostnames (one of: standard, flat) | - | No |
| `--proxied-by-default` | Create records proxied through the provider (Cloudflare) by default | - | No |
| `--no-proxied-by-default` | Set proxied_by_default to false | - | No |
| `--sync-generated-records` | Keep generated hostnames' DNS records in this zone in sync | - | No |
| `--no-sync-generated-records` | Set sync_generated_records to false | - | No |

#### `dns-provider domains remove` (alias: `rm`)

Remove a managed domain from a provider

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--provider-id <id>` | Provider ID | - | Yes |
| `-d, --domain <domain>` | Domain name | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

#### `dns-provider domains verify`

Verify a managed domain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--provider-id <id>` | Provider ID | - | Yes |
| `-d, --domain <domain>` | Domain name | - | Yes |

### `dns-provider lookup`

Lookup DNS A records for a domain

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain name to lookup | - | Yes |
| `--json` | Output in JSON format | - | No |

### `dns-provider update-managed-domain <provider-id> <domain>`

Update a managed domain's settings (hostname mode, sync opt-in, auto-manage)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--auto-manage` | Toggle automatic DNS management for this domain | - | No |
| `--no-auto-manage` | Set auto_manage to false | - | No |
| `--generated-hostname-mode <value>` | '"standard"' or '"flat"' | - | No |
| `--proxied-by-default` | Default proxy mode for newly managed records; 'false' is an explicit override | - | No |
| `--no-proxied-by-default` | Set proxied_by_default to false | - | No |
| `--sync-generated-records` | Toggle DNS record sync for this domain | - | No |
| `--no-sync-generated-records` | Set sync_generated_records to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `dns-provider apply-hostname-mode <provider-id> <domain>`

Apply a hostname mode to a managed domain (persist + optional DNS sync + route reload)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--adopt-records <json>` | Conflicting records, from the preview's 'conflicts', that the user confirmed the sync may adopt — one... (JSON) | - | No |
| `--mode <value>` | Target mode to apply: '"standard"' or '"flat"' [required] | - | No |
| `--skip-records <json>` | Conflicting hostnames, from the preview's 'conflicts', that the user chose to leave untouched: the sync... (JSON) | - | No |
| `--sync-dns` | Also reconcile the provider's DNS zone for the affected hostnames | - | No |
| `--no-sync-dns` | Set sync_dns to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `dns-provider preview-hostname-mode <provider-id> <domain>`

Preview the impact of switching a managed domain's hostname mode

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--mode <value>` | Target mode: standard\|flat [required] | - | No |
| `--sync` | Include DNS record changes | - | No |
| `--no-sync` | Set sync to false | - | No |
| `--json` | Output in JSON format | - | No |

## `delivery-profiles` (alias: `delivery-profile`)

Manage traffic delivery profiles (Cloudflare proxy, Bunny CDN) used by project domains

**Subcommands:**

- `capabilities` (`caps`) - Show which delivery providers are available and what each one still needs
- `list` (`ls`) - List delivery profiles, one page at a time (newest first)
- `create` (`add`) - Create a delivery profile
- `remove` (`rm`, `delete`) - Delete a delivery profile

### `delivery-profiles capabilities` (alias: `caps`)

Show which delivery providers are available and what each one still needs

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `delivery-profiles list` (alias: `ls`)

List delivery profiles, one page at a time (newest first)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--page <n>` | Page number (default: 1) | - | No |
| `--page-size <n>` | Profiles per page, 1-100 (default: 20) | - | No |
| `--sort-by <field>` | Sort field: created_at, name (default: created_at) | - | No |
| `--sort-order <order>` | asc or desc (default: desc) | - | No |
| `--search <text>` | Only profiles whose name contains this text, ignoring case (at most 100 characters) | - | No |
| `--json` | Output the page as JSON (items, total, page, page_size) | - | No |

### `delivery-profiles create` (alias: `add`)

Create a delivery profile

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | Profile name (1-100 characters) | - | No |
| `-k, --kind <kind>` | Delivery provider (cloudflare, bunny, direct) | - | No |
| `--pull-zone-id <id>` | Bunny Pull Zone ID (required for --kind bunny) | - | No |
| `--api-key <key>` | Bunny account API key (prefer --api-key-stdin to keep it out of shell history) | - | No |
| `--api-key-stdin` | Read the Bunny API key from stdin | - | No |
| `--json` | Output in JSON format | - | No |
| `-y, --yes` | Never prompt (for automation) | - | No |

### `delivery-profiles remove` (alias: `rm`, `delete`)

Delete a delivery profile

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Profile ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation (alias for --force) | - | No |

## `delivery`

Route project domains through a delivery provider (Cloudflare proxy, Bunny CDN)

**Subcommands:**

- `settings` - Project default delivery profile and per-environment overrides
- `bindings` (`binding`) - Domain delivery bindings: the DNS record + provider routing for a hostname

### `delivery settings`

Project default delivery profile and per-environment overrides

**Subcommands:**

- `get` (`show`) - Show the delivery profile a project and its environments use
- `set` - Change the project default profile and/or environment overrides

#### `delivery settings get` (alias: `show`)

Show the delivery profile a project and its environments use

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--json` | Output in JSON format | - | No |

#### `delivery settings set`

Change the project default profile and/or environment overrides

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--default-profile <id>` | Project default delivery profile ID, or "none" to clear it | - | No |
| `--env <environment-id=profile-id>` | Environment override, e.g. 12=3; use 12=inherit to fall back to the project default (repeatable) | `` | No |
| `--json` | Output in JSON format | - | No |

### `delivery bindings` (alias: `binding`)

Domain delivery bindings: the DNS record + provider routing for a hostname

**Subcommands:**

- `list` (`ls`) - List domain delivery bindings for a project, one page at a time (newest first)
- `preview` - Plan a delivery binding without changing DNS; prints a preview ID to apply
- `apply` - Apply a previewed delivery binding (writes DNS)
- `remove` (`rm`, `delete`) - Remove a delivery binding and the DNS record it manages

#### `delivery bindings list` (alias: `ls`)

List domain delivery bindings for a project, one page at a time (newest first)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--page <n>` | Page number (default: 1) | - | No |
| `--page-size <n>` | Bindings per page, 1-100 (default: 20) | - | No |
| `--sort-by <field>` | Sort field: created_at, hostname, updated_at (default: created_at) | - | No |
| `--sort-order <order>` | asc or desc (default: desc) | - | No |
| `--json` | Output the page as JSON (items, total, page, page_size) | - | No |

#### `delivery bindings preview`

Plan a delivery binding without changing DNS; prints a preview ID to apply

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--environment-id <id>` | Environment ID the hostname serves | - | No |
| `--hostname <hostname>` | Hostname to route, e.g. app.example.com | - | No |
| `--zone <zone>` | DNS zone that contains the hostname, e.g. example.com | - | No |
| `--dns-provider <id>` | DNS provider ID that manages the zone | - | No |
| `--origin-target <target>` | Origin the record points at (IP for A/AAAA, hostname for CNAME) | - | No |
| `--profile <id>` | Delivery profile ID (defaults to the environment or project profile) | - | No |
| `--json` | Output in JSON format | - | No |

#### `delivery bindings apply`

Apply a previewed delivery binding (writes DNS)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--preview-id <id>` | Preview ID returned by `delivery bindings preview` | - | Yes |
| `--adopt <TYPE:name>` | Adopt an existing unmanaged record the preview flagged, e.g. CNAME:www (repeatable) | `` | No |
| `--json` | Output in JSON format | - | No |

#### `delivery bindings remove` (alias: `rm`, `delete`)

Remove a delivery binding and the DNS record it manages

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `--id <id>` | Binding ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation (alias for --force) | - | No |

## `ip-access` (alias: `ipa`)

Manage instance-wide IP access control rules, and per-project lists (ip-access project)

**Subcommands:**

- `list` (`ls`) - List all IP access control rules
- `create` (`add`) - Create a new IP access control rule
- `show` - Show IP access control rule details
- `update` - Update an IP access control rule
- `remove` (`rm`) - Delete an IP access control rule
- `check` - Check if an IP address is blocked
- `project` - Allow or deny IP ranges for one project or environment

### `ip-access list` (alias: `ls`)

List all IP access control rules

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `ip-access create` (alias: `add`)

Create a new IP access control rule

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--ip <ip_or_cidr>` | IPv4 or IPv6 address or CIDR range (e.g., "192.168.1.1", "10.0.0.0/24", or "2001:db8::/32") | - | No |
| `--action <action>` | Action to take: "allow" or "deny" | - | No |
| `--description <desc>` | Optional description/reason for the rule | - | No |
| `--confirm-broad-range` | Save a block range wider than /8 (IPv4) or /16 (IPv6) | - | No |
| `--acknowledge-lockout` | Save a block rule even if it matches the address you are calling from | - | No |
| `-y, --yes` | Skip prompts (for automation); does not confirm a broad range or a lockout | - | No |

### `ip-access show`

Show IP access control rule details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Rule ID | - | Yes |
| `--json` | Output in JSON format | - | No |

### `ip-access update`

Update an IP access control rule

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Rule ID | - | Yes |
| `--ip <ip>` | New IP address or CIDR range | - | No |
| `--action <action>` | New action: "allow" or "deny" | - | No |
| `--description <desc>` | New description/reason | - | No |
| `--confirm-broad-range` | Save a block range wider than /8 (IPv4) or /16 (IPv6) | - | No |
| `--acknowledge-lockout` | Save a block rule even if it matches the address you are calling from | - | No |

### `ip-access remove` (alias: `rm`)

Delete an IP access control rule

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Rule ID | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

### `ip-access check`

Check if an IP address is blocked

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--ip <ip>` | IP address to check | - | No |
| `--json` | Output in JSON format | - | No |

### `ip-access project`

Allow or deny IP ranges for one project or environment

**Subcommands:**

- `show` - Show the IP access list
- `set` - Replace the IP access list. A list that would lock out this machine needs --acknowledge-lockout
- `clear` - Remove the list (an environment then follows the project list)
- `test` - Check whether an address would be allowed

#### `ip-access project show`

Show the IP access list

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--environment-id <id>` | Environment ID (omit for the project-wide list) | - | No |
| `--json` | Output in JSON format | - | No |

#### `ip-access project set`

Replace the IP access list. A list that would lock out this machine needs --acknowledge-lockout

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--environment-id <id>` | Environment ID (omit for the project-wide list) | - | No |
| `--mode <mode>` | disabled, allow (only listed) or deny (block listed) | - | Yes |
| `--cidr <cidr>` | Address or CIDR range; repeat or comma-separate | `` | No |
| `--tailscale` | Include the Tailscale ranges (100.64.0.0/10 and fd7a:115c:a1e0::/48) | - | No |
| `--acknowledge-lockout` | Apply even if it would block the address you are calling from | - | No |
| `--expected-revision <revision>` | Save only if the stored list is still at this revision (see show --json; 0 when nothing is stored) | - | No |
| `--json` | Output in JSON format | - | No |

#### `ip-access project clear`

Remove the list (an environment then follows the project list)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--environment-id <id>` | Environment ID (omit for the project-wide list) | - | No |
| `-y, --yes` | Skip confirmation | - | No |

#### `ip-access project test`

Check whether an address would be allowed

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <id>` | Project ID | - | Yes |
| `--environment-id <id>` | Environment ID (omit for the project-wide list) | - | No |
| `--ip <ip>` | Address to evaluate | - | Yes |
| `--json` | Output in JSON format | - | No |

## `audit`

View audit logs

**Subcommands:**

- `list` (`ls`) - List audit logs
- `show` - Show audit log details

### `audit list` (alias: `ls`)

List audit logs

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |
| `--limit <n>` | Maximum number of logs to return | `50` | No |
| `--offset <n>` | Number of logs to skip | - | No |
| `--operation-type <type>` | Filter by operation type | - | No |
| `--user-id <id>` | Filter by user ID | - | No |
| `--resource-id <id>` | Filter by the ID of the resource acted on | - | No |
| `--from <timestamp>` | Start timestamp (ISO 8601 or epoch ms) | - | No |
| `--to <timestamp>` | End timestamp (ISO 8601 or epoch ms) | - | No |

### `audit show`

Show audit log details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Audit log ID | - | Yes |
| `--json` | Output in JSON format | - | No |

## `proxy-logs` (alias: `plogs`)

View proxy request logs and statistics

**Subcommands:**

- `list` (`ls`) - List proxy logs
- `show` - Show proxy log details
- `by-request` - Get proxy log by request ID
- `stats` - Get time bucket statistics (last 24 hours)
- `today` - Get today's request statistics
- `get-api-traffic-access` - Report whether the current principal may drill into a project's proxy logs
- `list-known-ai-agents` - List every AI agent the detector knows how to classify
- `get-ai-agent-pages` - Get the top pages accessed by a specific AI agent over a time window
- `get-ai-agent-timeline` - Time-bucketed AI-agent request volume, split by provider or agent
- `get-ai-status-breakdown` - HTTP status-class breakdown for AI-agent traffic — are bots being served (2xx) or hitting broken/blocked..
- `get-health` - Get user-traffic health summaries for multiple projects (last 1 hour)

### `proxy-logs list` (alias: `ls`)

List proxy logs

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |
| `--limit <n>` | Items per page (default: 20, max: 100) | - | No |
| `--page <n>` | Page number | - | No |
| `--project-id <id>` | Filter by project ID | - | No |
| `--environment-id <id>` | Filter by environment ID | - | No |
| `--method <method>` | Filter by HTTP method (GET, POST, etc.) | - | No |
| `--status-code <code>` | Filter by HTTP status code | - | No |
| `--host <host>` | Filter by host | - | No |
| `--path <path>` | Filter by path (partial match) | - | No |
| `--start-date <date>` | Start date (ISO 8601) | - | No |
| `--end-date <date>` | End date (ISO 8601) | - | No |
| `--sort-by <field>` | Sort by field (default: timestamp) | - | No |
| `--sort-order <order>` | Sort order: asc or desc (default: desc) | - | No |
| `--is-bot` | Filter for bot requests only | - | No |
| `--has-error` | Filter for requests with errors only | - | No |
| `--path-exact <value>` | Only this exact path (--path matches a prefix) | - | No |
| `--session-id <n>` | Only requests of this analytics session | - | No |
| `--visitor-id <n>` | Only requests of this visitor | - | No |
| `--exclude-bots` | Leave out requests from bots | - | No |
| `--no-exclude-bots` | Set exclude_bots to false | - | No |
| `--exclude-synthetic` | Leave out synthetic traffic (uptime checks, Web.Casa itself) | - | No |
| `--no-exclude-synthetic` | Set exclude_synthetic to false | - | No |
| `--is-ai-agent` | Only (or, with --no-is-ai-agent, never) AI agent requests | - | No |
| `--no-is-ai-agent` | Set is_ai_agent to false | - | No |
| `--ai-agent <value>` | Only this AI agent (e.g. GPTBot) | - | No |
| `--ai-provider <value>` | Only AI agents of this provider (e.g. OpenAI) | - | No |
| `--request-size-min <n>` | Smallest request body, in bytes | - | No |
| `--request-size-max <n>` | Largest request body, in bytes | - | No |
| `--response-size-min <n>` | Smallest response body, in bytes | - | No |
| `--response-size-max <n>` | Largest response body, in bytes | - | No |
| `--response-time-min <n>` | Fastest response, in milliseconds | - | No |
| `--response-time-max <n>` | Slowest response, in milliseconds | - | No |

### `proxy-logs show`

Show proxy log details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--id <id>` | Proxy log ID | - | Yes |
| `--project-id <id>` | Authorize the lookup within this project | - | No |
| `--json` | Output in JSON format | - | No |

### `proxy-logs by-request`

Get proxy log by request ID

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--request-id <id>` | Request ID | - | No |
| `--project-id <id>` | Authorize the lookup within this project | - | No |
| `--json` | Output in JSON format | - | No |

### `proxy-logs stats`

Get time bucket statistics (last 24 hours)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |
| `--has-project` | Only requests routed to a project (or, with --no-has-project, to none) | - | No |
| `--no-has-project` | Set has_project to false | - | No |
| `--status-code-class <value>` | Only this status class (one of: 2xx, 3xx, 4xx, 5xx) | - | No |

### `proxy-logs today`

Get today's request statistics

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |
| `--status-code-class <value>` | Only this status class (one of: 2xx, 3xx, 4xx, 5xx) | - | No |

### `proxy-logs get-api-traffic-access`

Report whether the current principal may drill into a project's proxy logs

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `proxy-logs list-known-ai-agents`

List every AI agent the detector knows how to classify

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `proxy-logs get-ai-agent-pages`

Get the top pages accessed by a specific AI agent over a time window

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--agent <value>` | Canonical agent name to filter by (e.g. 'ChatGPT-User', 'ClaudeBot') [required] | - | No |
| `--project-id <n>` | Filter by project ID | - | No |
| `--environment-id <n>` | Filter by environment ID | - | No |
| `--start-time <value>` | Start time (ISO 8601) | - | No |
| `--end-time <value>` | End time (ISO 8601) | - | No |
| `--limit <n>` | Maximum rows to return | - | No |
| `--json` | Output in JSON format | - | No |

### `proxy-logs get-ai-agent-timeline`

Time-bucketed AI-agent request volume, split by provider or agent

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <n>` | Filter by project ID | - | No |
| `--environment-id <n>` | Filter by environment ID | - | No |
| `--start-time <value>` | Start time (ISO 8601) | - | No |
| `--end-time <value>` | End time (ISO 8601) | - | No |
| `--group-by <value>` | Grouping dimension: 'provider' (default) or 'agent' | - | No |
| `--bucket <value>` | Bucket interval override (e.g. '1 hour', '1 day') | - | No |
| `--json` | Output in JSON format | - | No |

### `proxy-logs get-ai-status-breakdown`

HTTP status-class breakdown for AI-agent traffic — are bots being served (2xx) or hitting broken/blocked..

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-id <n>` | Filter by project ID (recommended for per-project analytics) | - | No |
| `--environment-id <n>` | Filter by environment ID | - | No |
| `--start-time <value>` | Start time (ISO 8601) | - | No |
| `--end-time <value>` | End time (ISO 8601) | - | No |
| `--limit <n>` | Maximum rows to return | - | No |
| `--path <value>` | Optional exact path filter | - | No |
| `--json` | Output in JSON format | - | No |

### `proxy-logs get-health`

Get user-traffic health summaries for multiple projects (last 1 hour)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project-ids <value>` | Comma-separated list of project IDs [required] | - | No |
| `--start-time <value>` | Optional start time (ISO 8601) | - | No |
| `--end-time <value>` | Optional end time (ISO 8601) | - | No |
| `--is-bot` | Filter by bot detection | - | No |
| `--no-is-bot` | Set is_bot to false | - | No |
| `--json` | Output in JSON format | - | No |

## `alarms` (alias: `alarm`)

List, acknowledge, and resolve alarms (container crashes, uptime, metrics, databases)

**Subcommands:**

- `list` (`ls`) - List alarms, newest first
- `summary` - Show active alarm counts by status, severity, type, and age
- `ack` (`acknowledge`) - Acknowledge alarms by ID, or every alarm matching the filters with --all
- `resolve` - Resolve alarms by ID, or every alarm matching the filters with --all
- `acknowledge-alarm` - Acknowledge a firing alarm (marks it as seen but not resolved)
- `resolve-alarm` - Resolve an alarm
- `unsilence` - Lift an alarm's silence before it expires, so the next breach of the same alert notifies again
- `silence` - Mute this alarm's scope: new alarms of the same type, deployment, container, service and rule are not raised or notified for the duration. To clear alarms without muting future ones, use `alarms resolve`
- `system` - System commands

### `alarms list` (alias: `ls`)

List alarms, newest first

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug>` | Project slug (auto-detected from .temps/config.json or WEBCASA_PROJECT) | - | No |
| `--project-id <id>` | Project ID (instead of --project) | - | No |
| `--system` | Target host-wide system alarms (disk space, worker nodes) instead of a project | - | No |
| `--status <status>` | Filter by status (firing, acknowledged, resolved) | - | No |
| `--severity <severity>` | Filter by severity (info, warning, critical) | - | No |
| `--type <type>` | Filter by alarm type (e.g. container_crash) | - | No |
| `--environment-id <id>` | Filter by environment ID | - | No |
| `--deployment-id <id>` | Filter by deployment ID | - | No |
| `--since <duration>` | Only alarms that fired within this long (e.g. 30m, 24h, 7d, 2w) | - | No |
| `--older-than <duration>` | Only alarms that fired more than this long ago (e.g. 7d) | - | No |
| `--service-id <id>` | Only alarms of this external service | - | No |
| `--page <n>` | Page number (default: 1) | - | No |
| `--page-size <n>` | Items per page (default: 20, max: 100) | - | No |
| `--json` | Output in JSON format | - | No |

### `alarms summary`

Show active alarm counts by status, severity, type, and age

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug>` | Project slug (auto-detected from .temps/config.json or WEBCASA_PROJECT) | - | No |
| `--project-id <id>` | Project ID (instead of --project) | - | No |
| `--system` | Target host-wide system alarms (disk space, worker nodes) instead of a project | - | No |
| `--since <duration>` | Only count alarms that fired within this long (e.g. 24h, 7d) | - | No |
| `--json` | Output in JSON format | - | No |

### `alarms ack [alarmIds...]` (alias: `acknowledge`)

Acknowledge alarms by ID, or every alarm matching the filters with --all

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug>` | Project slug (auto-detected from .temps/config.json or WEBCASA_PROJECT) | - | No |
| `--project-id <id>` | Project ID (instead of --project) | - | No |
| `--system` | Target host-wide system alarms (disk space, worker nodes) instead of a project | - | No |
| `--status <status>` | Filter by status (firing, acknowledged, resolved) | - | No |
| `--severity <severity>` | Filter by severity (info, warning, critical) | - | No |
| `--type <type>` | Filter by alarm type (e.g. container_crash) | - | No |
| `--environment-id <id>` | Filter by environment ID | - | No |
| `--deployment-id <id>` | Filter by deployment ID | - | No |
| `--since <duration>` | Only alarms that fired within this long (e.g. 30m, 24h, 7d, 2w) | - | No |
| `--older-than <duration>` | Only alarms that fired more than this long ago (e.g. 7d) | - | No |
| `--all` | Target every alarm matching the filters instead of explicit IDs | - | No |
| `--json` | Output in JSON format | - | No |

### `alarms resolve [alarmIds...]`

Resolve alarms by ID, or every alarm matching the filters with --all

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug>` | Project slug (auto-detected from .temps/config.json or WEBCASA_PROJECT) | - | No |
| `--project-id <id>` | Project ID (instead of --project) | - | No |
| `--system` | Target host-wide system alarms (disk space, worker nodes) instead of a project | - | No |
| `--status <status>` | Filter by status (firing, acknowledged, resolved) | - | No |
| `--severity <severity>` | Filter by severity (info, warning, critical) | - | No |
| `--type <type>` | Filter by alarm type (e.g. container_crash) | - | No |
| `--environment-id <id>` | Filter by environment ID | - | No |
| `--deployment-id <id>` | Filter by deployment ID | - | No |
| `--since <duration>` | Only alarms that fired within this long (e.g. 30m, 24h, 7d, 2w) | - | No |
| `--older-than <duration>` | Only alarms that fired more than this long ago (e.g. 7d) | - | No |
| `--all` | Target every alarm matching the filters instead of explicit IDs | - | No |
| `--json` | Output in JSON format | - | No |

### `alarms acknowledge-alarm <alarm-id>`

Acknowledge a firing alarm (marks it as seen but not resolved)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `alarms resolve-alarm <alarm-id>`

Resolve an alarm

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `alarms unsilence <alarm-id>`

Lift an alarm's silence before it expires, so the next breach of the same alert notifies again

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `alarms silence <alarm-id>`

Mute this alarm's scope: new alarms of the same type, deployment, container, service and rule are not raised or notified for the duration. To clear alarms without muting future ones, use `alarms resolve`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--duration-hours <n>` | Hours (1-168) to suppress new alarms of this scope (same type, deployment, container, service and rule), not only this alarm [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `alarms system`

System commands

**Subcommands:**

- `acknowledge` - Acknowledge a firing system alarm
- `resolve` - Resolve a system alarm
- `unsilence` - Lift a system alarm's silence before it expires
- `silence` - Mute a system alarm's scope: new alarms of the same type and scope are not raised or notified for the duration. To clear alarms without muting future ones, use `alarms resolve --system`

#### `alarms system acknowledge <alarm-id>`

Acknowledge a firing system alarm

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `alarms system resolve <alarm-id>`

Resolve a system alarm

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `alarms system unsilence <alarm-id>`

Lift a system alarm's silence before it expires

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

#### `alarms system silence <alarm-id>`

Mute a system alarm's scope: new alarms of the same type and scope are not raised or notified for the duration. To clear alarms without muting future ones, use `alarms resolve --system`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--duration-hours <n>` | Hours (1-168) to suppress new alarms of this scope (same type, deployment, container, service and rule), not only this alarm [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

## `load-balancer` (alias: `lb`)

Manage load balancer routes

**Subcommands:**

- `list` (`ls`) - List load balancer routes
- `create` (`add`) - Create a load balancer route
- `show` - Show route details
- `update` - Update a load balancer route
- `remove` (`rm`) - Delete a load balancer route

### `load-balancer list` (alias: `ls`)

List load balancer routes

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `load-balancer create` (alias: `add`)

Create a load balancer route

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain for the route | - | No |
| `-t, --target <target>` | Target upstream URL | - | No |
| `--type <type>` | http (default: match the Host header) or tls (match the SNI name, pass TCP through) | - | No |
| `-y, --yes` | Skip confirmation prompts (for automation) | - | No |

### `load-balancer show`

Show route details

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain of the route | - | Yes |
| `--json` | Output in JSON format | - | No |

### `load-balancer update`

Update a load balancer route

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain of the route | - | Yes |
| `-t, --target <target>` | New target upstream URL | - | No |
| `--type <type>` | http (match the Host header) or tls (match the SNI name, pass TCP through) | - | No |

### `load-balancer remove` (alias: `rm`)

Delete a load balancer route

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-d, --domain <domain>` | Domain of the route | - | Yes |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

## `migrate` (alias: `imports`, `import`)

Migrate a project from another platform (Vercel, Coolify, Dokploy, CapRover, Portainer, Kubernetes, Docker) into Web.Casa

**Subcommands:**

- `sources` (`ls`) - List available import sources
- `discover` - Discover workloads from a source
- `plan` - Discover a source, pick a workload, and show the import plan
- `run` - Guided end-to-end migration: discover, plan, review, and execute
- `execute` - Execute a previously created import plan by session ID
- `status` - Show a stored import session (the plan it was created with)

### `migrate sources` (alias: `ls`)

List available import sources

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `migrate discover`

Discover workloads from a source

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-s, --source <source>` | Import source (coolify, dokploy, caprover, portainer, kubernetes, kamal, docker) | - | No |
| `--token <token>` | API token / admin password for the source instance | - | No |
| `--base-url <url>` | Base URL of the source instance | - | No |
| `--username <name>` | Admin username (portainer source, defaults to "admin") | - | No |
| `--kubeconfig <path>` | Path to a kubeconfig file (kubernetes source) | - | No |
| `--deploy-yml <path>` | Path to config/deploy.yml (kamal source) | - | No |
| `--json` | Output in JSON format | - | No |
| `--name-pattern <value>` | Only workloads whose name matches this glob or pattern | - | No |
| `--status-filter <value>` | Only workloads in this state, e.g. running (repeatable) (repeatable) | - | No |
| `--workload-type-filter <value>` | Only workloads of this type, e.g. container or static-site (repeatable) (repeatable) | - | No |
| `--label-filter <json>` | Only workloads with these labels, as a JSON object, e.g. {"env":"prod"} (JSON) | - | No |
| `--limit <n>` | Return at most this many workloads | - | No |
| `--token-file <path>` | Read the source API token or admin password from a file (- reads stdin) instead of --token | - | No |
| `--token-stdin` | Read the source API token or admin password from stdin instead of --token | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

### `migrate plan`

Discover a source, pick a workload, and show the import plan

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-s, --source <source>` | Import source | - | No |
| `-w, --workload <workload>` | Workload ID to import (skips the picker) | - | No |
| `--token <token>` | API token / admin password for the source instance | - | No |
| `--base-url <url>` | Base URL of the source instance | - | No |
| `--username <name>` | Admin username (portainer source, defaults to "admin") | - | No |
| `--kubeconfig <path>` | Path to a kubeconfig file (kubernetes source) | - | No |
| `--deploy-yml <path>` | Path to config/deploy.yml (kamal source) | - | No |
| `--name-pattern <value>` | Only workloads whose name matches this glob or pattern | - | No |
| `--status-filter <value>` | Only workloads in this state, e.g. running (repeatable) (repeatable) | - | No |
| `--workload-type-filter <value>` | Only workloads of this type, e.g. container or static-site (repeatable) (repeatable) | - | No |
| `--label-filter <json>` | Only workloads with these labels, as a JSON object, e.g. {"env":"prod"} (JSON) | - | No |
| `--limit <n>` | Return at most this many workloads | - | No |
| `--repository-id <n>` | Connected repository to detect the build preset from | - | No |
| `--token-file <path>` | Read the source API token or admin password from a file (- reads stdin) instead of --token | - | No |
| `--token-stdin` | Read the source API token or admin password from stdin instead of --token | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

### `migrate run`

Guided end-to-end migration: discover, plan, review, and execute

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-s, --source <source>` | Import source (vercel, coolify, dokploy, caprover, portainer, kubernetes, kamal, docker) | - | No |
| `-w, --workload <workload>` | Workload ID to import (skips the picker) | - | No |
| `--token <token>` | API token / admin password for the source instance | - | No |
| `--base-url <url>` | Base URL of the source instance | - | No |
| `--username <name>` | Admin username (portainer source, defaults to "admin") | - | No |
| `--kubeconfig <path>` | Path to a kubeconfig file (kubernetes source) | - | No |
| `--deploy-yml <path>` | Path to config/deploy.yml (kamal source) | - | No |
| `--project-name <name>` | Name for the new Web.Casa project (defaults to the source project name) | - | No |
| `--preset <preset>` | Build preset (defaults to "nixpacks" for git sources, "dockerfile" otherwise) | - | No |
| `--directory <dir>` | Project subdirectory | `.` | No |
| `--branch <branch>` | Branch to deploy | `main` | No |
| `--no-start` | Import without starting the application: no application container runs and automatic deploys are off | - | No |
| `--dry-run` | Plan only — do not create or deploy anything | - | No |
| `-y, --yes` | Skip the confirmation prompt (for automation) | - | No |
| `--name-pattern <value>` | Only workloads whose name matches this glob or pattern | - | No |
| `--status-filter <value>` | Only workloads in this state, e.g. running (repeatable) (repeatable) | - | No |
| `--workload-type-filter <value>` | Only workloads of this type, e.g. container or static-site (repeatable) (repeatable) | - | No |
| `--label-filter <json>` | Only workloads with these labels, as a JSON object, e.g. {"env":"prod"} (JSON) | - | No |
| `--limit <n>` | Return at most this many workloads | - | No |
| `--repository-id <n>` | Connected repository to detect the build preset from | - | No |
| `--token-file <path>` | Read the source API token or admin password from a file (- reads stdin) instead of --token | - | No |
| `--token-stdin` | Read the source API token or admin password from stdin instead of --token | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

### `migrate execute`

Execute a previously created import plan by session ID

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--session-id <id>` | Import session ID (from `imports plan`) | - | Yes |
| `--project-name <name>` | Name for the new Web.Casa project | - | No |
| `--preset <preset>` | Build preset | `nixpacks` | No |
| `--directory <dir>` | Project subdirectory | `.` | No |
| `--branch <branch>` | Branch to deploy | `main` | No |
| `--no-start` | Import without starting the application: no application container runs and automatic deploys are off | - | No |
| `--dry-run` | Plan only — do not create or deploy anything | - | No |
| `-y, --yes` | Skip the confirmation prompt (for automation) | - | No |

### `migrate status`

Show a stored import session (the plan it was created with)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--session-id <id>` | Import session ID | - | Yes |
| `--json` | Output in JSON format | - | No |

## `templates` (alias: `tpl`)

Browse templates and create them

**Subcommands:**

- `list` (`ls`) - List available templates
- `create` - Create a template: every service (an app, what `projects` manages), the databases it needs, its shared variables and path routes
- `validate` - Validate a Web.Casa-native template YAML file or directory offline
- `list-tags` - List all available template tags

### `templates list` (alias: `ls`)

List available templates

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |
| `--kind <kind>` | Filter by kind: starter or app | - | No |
| `--featured` | Only featured templates | - | No |
| `--tag <tag>` | Only templates with this tag (see: templates list-tags) | - | No |

### `templates create <slug>`

Create a template: every service (an app, what `projects` manages), the databases it needs, its shared variables and path routes

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--project <name>` | Put the services in a new project (group) with this name; the default for several services | - | No |
| `--into <project>` | Add the services to an existing project (group), by slug or id (see: project-groups list) | - | No |
| `--standalone` | Create a one-service template without a project (group); the default for one service | - | No |
| `--name <service=name...>` | Name a created service; a one-service template also takes a bare name | - | No |
| `--env <[service:]KEY=VALUE...>` | Set a variable; prefix the service when the template cannot tell | - | No |
| `--secret <[service:]KEY=VALUE...>` | Set a secret variable (write-only once stored); the value is visible in shell history, so prefer --secret-file | - | No |
| `--secret-file <[service:]KEY=PATH...>` | Set a secret variable from a file, byte-for-byte (PATH - reads stdin) | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline from each --secret-file value | - | No |
| `--database <type=new\|type=new:name\|type=id...>` | Create or link each database the template needs (default: create) | - | No |
| `--fork-connection <id>` | Starters only: copy the code into a new repository on this git connection | - | No |
| `--repo-name <name>` | Name of the new repository (with --fork-connection) | - | No |
| `--repo-owner <owner>` | Account or organization for the new repository | - | No |
| `--public-repo` | Make the new repository public (private by default) | - | No |
| `--no-auto-deploy` | Do not deploy on push to the new repository | - | No |
| `--idempotency-key <key>` | Reuse a key to get the same result instead of creating twice | - | No |
| `--runtime-overrides <json>` | Image, command, port, health check or limits per image service, e.g. {"api":{"exposed_port":8080}} | - | No |
| `--no-wait` | Return right away instead of waiting until it finishes | - | No |
| `--timeout <minutes>` | Stop waiting after this long (default 30); it keeps running on the server | - | No |
| `--json` | Output in JSON format | - | No |

### `templates validate <path>`

Validate a Web.Casa-native template YAML file or directory offline

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `templates list-tags`

List all available template tags

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

## `platform` (alias: `plat`)

View platform and server information

**Subcommands:**

- `host-facts` - What Web.Casa reads about the control plane's machine: processor, memory, swap, disk, Docker, ports 80 and 443, its addresses and Tailscale
- `operations` (`ops`) - List recent and in-flight operations: deployments, rollbacks, promotions, restores, backups, autofixes
- `maturity` - Show the compatibility promise (stable, beta, experimental) for every feature
- `file` - Print a file from the server's static directory (or save it with -o)
- `info` - Get platform information
- `features` - Show which capabilities the server process actually provides
- `access` - Get access and networking information
- `reach` - Check whether deployed apps can reach Web.Casa at the address they are given (TEMPS_API_URL). The connection is tried from one container on the control-plane host; apps on worker nodes are not tried
- `private-ip` - Get the server private IP address
- `public-ip` - Get the server public IP address
- `update` - Check for and apply Web.Casa releases on the server
- `alert-rules` - Inspect and retune the control-plane's own monitoring alert rules

### `platform host-facts`

What Web.Casa reads about the control plane's machine: processor, memory, swap, disk, Docker, ports 80 and 443, its addresses and Tailscale

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `platform operations` (alias: `ops`)

List recent and in-flight operations: deployments, rollbacks, promotions, restores, backups, autofixes

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--status <status>` | Which ones: running, waiting, finished, all (default: the server's) | - | No |
| `--kind <kind>` | Only one kind: deployment, rollback, promotion, restore, backup, autofix | - | No |
| `--project <id>` | Only this project ID | - | No |
| `--page <n>` | Page (default 1) | - | No |
| `--page-size <n>` | Operations per page (max 100) | - | No |
| `--json` | Output in JSON format | - | No |

### `platform maturity`

Show the compatibility promise (stable, beta, experimental) for every feature

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `platform file <path>`

Print a file from the server's static directory (or save it with -o)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-o, --output <file>` | Write it to a file instead of stdout | - | No |

### `platform info`

Get platform information

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `platform features`

Show which capabilities the server process actually provides

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `platform access`

Get access and networking information

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `platform reach`

Check whether deployed apps can reach Web.Casa at the address they are given (TEMPS_API_URL). The connection is tried from one container on the control-plane host; apps on worker nodes are not tried

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `platform private-ip`

Get the server private IP address

### `platform public-ip`

Get the server public IP address

### `platform update`

Check for and apply Web.Casa releases on the server

**Subcommands:**

- `status` - Show the available release and whether it can be applied from here
- `check` - Ask the release API for the newest version on this channel now
- `channel` - Show or set the release channel: stable, beta, nightly, or "auto" to follow the installed version
- `apply` - Install a release on the server and restart it

#### `platform update status`

Show the available release and whether it can be applied from here

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `platform update check`

Ask the release API for the newest version on this channel now

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `platform update channel [channel]`

Show or set the release channel: stable, beta, nightly, or "auto" to follow the installed version

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `platform update apply`

Install a release on the server and restart it

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--version <version>` | Release tag to install (default: newest on this channel) | - | No |
| `-y, --yes` | Skip the confirmation prompt | - | No |
| `--json` | Output in JSON format | - | No |

### `platform alert-rules`

Inspect and retune the control-plane's own monitoring alert rules

**Subcommands:**

- `list` - List the alert rules watching this node (proxy health, socket exhaustion)
- `set` - Retune, enable, or disable an alert rule on this node

#### `platform alert-rules list`

List the alert rules watching this node (proxy health, socket exhaustion)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--node <id>` | Node ID (default: 0, the control plane) | - | No |
| `--json` | Output in JSON format | - | No |

#### `platform alert-rules set <rule-id>`

Retune, enable, or disable an alert rule on this node

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--node <id>` | Node ID (default: 0, the control plane) | - | No |
| `--threshold <n>` | Value the metric must cross to fire | - | No |
| `--comparator <op>` | Comparison operator: >, >=, <, <= | - | No |
| `--severity <level>` | Alert severity: warning or critical | - | No |
| `--for-duration <secs>` | Seconds the condition must hold before firing | - | No |
| `--enable` | Enable the rule | - | No |
| `--disable` | Disable the rule (survives the startup re-seed; deleting does not) | - | No |
| `--json` | Output in JSON format | - | No |

## `presets` (alias: `preset`)

Browse available build presets

**Subcommands:**

- `list` (`ls`) - List available presets
- `show` (`get`) - Show details for a specific preset

### `presets list` (alias: `ls`)

List available presets

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |
| `--type <type>` | Filter by project type (server, static) | - | No |

### `presets show <slug>` (alias: `get`)

Show details for a specific preset

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

## `notification-preferences` (alias: `notif-prefs`)

Manage notification preferences

**Subcommands:**

- `show` (`get`) - Show current notification preferences
- `update` (`set`) - Update a notification preference
- `reset` - Reset notification preferences to defaults

### `notification-preferences show` (alias: `get`)

Show current notification preferences

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `notification-preferences update` (alias: `set`)

Update a notification preference

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-k, --key <key>` | Preference key to update | - | Yes |
| `-v, --value <value>` | Value for the preference | - | Yes |

### `notification-preferences reset`

Reset notification preferences to defaults

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation prompts (alias for --force) | - | No |

## `skills` (alias: `skill`)

Manage AI skill definitions (global or project-scoped)

**Subcommands:**

- `list` (`ls`) - List skill definitions
- `create` (`add`) - Create a new skill definition. Use @path for content from a file, directory, or tar.gz
- `update` - Update an existing skill definition
- `delete` (`rm`) - Delete a skill definition
- `import` - Import a skill from a public GitHub repository (skills.sh-compatible). Source: <owner>/<repo> or <owner>/<repo>/<skill-name>

### `skills list` (alias: `ls`)

List skill definitions

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--global` | List global (platform-wide) skills | - | No |
| `--project <slug>` | List skills for a specific project | - | No |
| `--json` | Output in JSON format | - | No |

### `skills create` (alias: `add`)

Create a new skill definition. Use @path for content from a file, directory, or tar.gz

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | Skill name | - | Yes |
| `-s, --slug <slug>` | Skill slug (URL-safe identifier) | - | Yes |
| `-c, --content <content>` | Skill content (markdown), @file, @directory, or @archive.tar.gz | - | No |
| `-d, --description <description>` | Skill description | - | No |
| `--global` | Create as global (platform-wide) skill | - | No |
| `--project <slug>` | Create skill for a specific project | - | No |

### `skills update <slug>`

Update an existing skill definition

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | New name | - | No |
| `-c, --content <content>` | New content. Prefix with @ to read from file | - | No |
| `-d, --description <description>` | New description | - | No |
| `--global` | Update a global skill | - | No |
| `--project <slug>` | Update a project-scoped skill | - | No |

### `skills delete <slug>` (alias: `rm`)

Delete a skill definition

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--global` | Delete a global skill | - | No |
| `--project <slug>` | Delete a project-scoped skill | - | No |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation (alias for --force) | - | No |

### `skills import <source>`

Import a skill from a public GitHub repository (skills.sh-compatible). Source: <owner>/<repo> or <owner>/<repo>/<skill-name>

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-b, --branch <branch>` | Git branch to fetch from | `main` | No |
| `-s, --slug <slug>` | Override slug (defaults to skill directory name) | - | No |
| `-n, --name <name>` | Override skill name (defaults to SKILL.md frontmatter) | - | No |
| `-d, --description <description>` | Override description | - | No |
| `--global` | Install as a global (platform-wide) skill | - | No |
| `--project <slug>` | Install for a specific project | - | No |
| `-f, --force` | Overwrite if a skill with the same slug already exists | - | No |

## `mcp-servers`

Manage MCP server definitions (global or project-scoped)

**Subcommands:**

- `list` (`ls`) - List MCP server definitions
- `create` (`add`) - Create a new MCP server definition
- `update` - Update an existing MCP server definition
- `delete` (`rm`) - Delete an MCP server definition

### `mcp-servers list` (alias: `ls`)

List MCP server definitions

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--global` | List global (platform-wide) MCP servers | - | No |
| `--project <slug>` | List MCP servers for a specific project | - | No |
| `--json` | Output in JSON format | - | No |

### `mcp-servers create` (alias: `add`)

Create a new MCP server definition

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | MCP server name | - | Yes |
| `-s, --slug <slug>` | MCP server slug (URL-safe identifier) | - | Yes |
| `-c, --config <config>` | MCP server config (JSON). Prefix with @ to read from file (e.g. @./mcp.json) | - | Yes |
| `-d, --description <description>` | MCP server description | - | No |
| `--global` | Create as global (platform-wide) MCP server | - | No |
| `--project <slug>` | Create MCP server for a specific project | - | No |

### `mcp-servers update <slug>`

Update an existing MCP server definition

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | New name | - | No |
| `-c, --config <config>` | New config (JSON). Prefix with @ to read from file | - | No |
| `-d, --description <description>` | New description | - | No |
| `--global` | Update a global MCP server | - | No |
| `--project <slug>` | Update a project-scoped MCP server | - | No |

### `mcp-servers delete <slug>` (alias: `rm`)

Delete an MCP server definition

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--global` | Delete a global MCP server | - | No |
| `--project <slug>` | Delete a project-scoped MCP server | - | No |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation (alias for --force) | - | No |

## `mcp`

Configure this Web.Casa instance as an MCP server for AI clients (Claude Code, Claude Desktop, Codex, Cursor, VS Code, Windsurf, Zed)

**Subcommands:**

- `enable` - Enable the Web.Casa MCP server on this instance (admin, one-time per instance)
- `disable` - Disable the Web.Casa MCP server on this instance (admin)
- `add` - Configure an AI client to connect to this Web.Casa instance over MCP. Clients: claude-code, claude-desktop, codex, cursor, vscode, windsurf, zed
- `bridge` - Run the Web.Casa MCP server on this computer over stdio, adding a tool that deploys local folders. AI apps start this themselves (see mcp add --deploy-folder); the API key comes from TEMPS_API_KEY
- `remove` - Remove the Web.Casa MCP server from an AI client
- `status` - Show whether this instance has MCP enabled and which AI clients are configured

### `mcp enable`

Enable the Web.Casa MCP server on this instance (admin, one-time per instance)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-u, --url <url>` | Target this Web.Casa instance directly (e.g. copied from the Settings UI), without needing a saved CLI context or changing the active one. Defaults to the current context/login when omitted. | - | No |

### `mcp disable`

Disable the Web.Casa MCP server on this instance (admin)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-u, --url <url>` | Target this Web.Casa instance directly (e.g. copied from the Settings UI), without needing a saved CLI context or changing the active one. Defaults to the current context/login when omitted. | - | No |

### `mcp add [client]`

Configure an AI client to connect to this Web.Casa instance over MCP. Clients: claude-code, claude-desktop, codex, cursor, vscode, windsurf, zed

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-g, --groups <groups>` | Legacy tool-group filter (optional; does not restrict webcasa/webcasa_write permissions) | - | No |
| `-w, --write` | Enable write tools (deploy, delete, restart, etc). Default: read-only | - | No |
| `-k, --api-key <key>` | Use this API key instead of creating or prompting for one | - | No |
| `-u, --url <url>` | Target this Web.Casa instance directly (e.g. copied from the Settings UI), without needing a saved CLI context or changing the active one. Defaults to the current context/login when omitted. | - | No |
| `-y, --yes` | Skip prompts and confirmation (uses defaults; requires --api-key or an existing login; creates a key for the app: read-only, or with --write one that can make changes) | - | No |
| `-d, --deploy-folder <dir>` | Let the agent deploy project folders from this computer, from inside this folder (repeatable). The app then runs the Web.Casa bridge locally (webcasa mcp bridge) instead of connecting over HTTP. Implies --write | - | No |
| `-p, --plugin <name>` | Connect to the MCP endpoint this plugin serves itself instead of to Web.Casa: its tools appear by name and run without Web.Casa confirming them. Creates a 90-day key with projects:read (and projects:write with --write). Clients: claude-code, claude-desktop, cursor, vscode, windsurf, zed | - | No |
| `--api-key-file <path>` | Read the API key from a file (- reads stdin) instead of --api-key | - | No |
| `--api-key-stdin` | Read the API key from stdin instead of --api-key | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

### `mcp bridge`

Run the Web.Casa MCP server on this computer over stdio, adding a tool that deploys local folders. AI apps start this themselves (see mcp add --deploy-folder); the API key comes from TEMPS_API_KEY

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-u, --url <url>` | The address of your Web.Casa console (default: TEMPS_URL) | - | No |
| `-f, --folder <dir>` | A folder the agent may deploy from, with everything inside it (repeatable) | - | No |

### `mcp remove [client]`

Remove the Web.Casa MCP server from an AI client

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --plugin <name>` | Remove this plugin's own MCP endpoint instead (see mcp add --plugin) | - | No |

### `mcp status`

Show whether this instance has MCP enabled and which AI clients are configured

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-u, --url <url>` | Target this Web.Casa instance directly (e.g. copied from the Settings UI), without needing a saved CLI context or changing the active one. Defaults to the current context/login when omitted. | - | No |

## `secrets` (alias: `secret`)

Manage agent secrets. env-type: reference as ${TEMPS_SECRET:name} in MCP config. file-type: written to --mount-path in sandbox; reference that path.

**Subcommands:**

- `list` (`ls`) - List all secrets (values are masked)
- `create` (`add`) - Create or update a secret (upsert by name). Prefer --value-file or --value-stdin, which keep the value out of shell history
- `update` - Update an existing secret (alias for create — upserts). The value must be re-supplied: the server never returns it
- `delete` (`rm`) - Delete a secret

### `secrets list` (alias: `ls`)

List all secrets (values are masked)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `secrets create` (alias: `add`)

Create or update a secret (upsert by name). Prefer --value-file or --value-stdin, which keep the value out of shell history

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | Secret name | - | Yes |
| `-v, --value <value>` | Secret value on the command line (visible in shell history and `ps`). `-v @path` reading a file is deprecated: use --value-file | - | No |
| `-t, --type <type>` | Secret type: "env" (default) or "file" | `env` | No |
| `-m, --mount-path <path>` | Absolute path inside sandbox where file-type secret is written (required for --type file) | - | No |
| `-d, --description <description>` | Human-readable description | - | No |
| `-p, --project <slug-or-id>` | Scope the secret to one project (default: instance-wide) | - | No |
| `--value-file <path>` | Read the secret value from a file, byte-for-byte (- reads stdin). Keeps it out of shell history | - | No |
| `--value-stdin` | Read the secret value from stdin, e.g. piped from a secret manager | - | No |
| `--literal` | Send a -v value that starts with @ as is, instead of reading it as a file path (deprecated form) | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

### `secrets update`

Update an existing secret (alias for create — upserts). The value must be re-supplied: the server never returns it

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | Secret name | - | Yes |
| `-v, --value <value>` | New value on the command line (visible in shell history). `-v @path` is deprecated: use --value-file | - | No |
| `-t, --type <type>` | Secret type: "env" or "file" | - | No |
| `-m, --mount-path <path>` | New mount path (file type only) | - | No |
| `-d, --description <description>` | New description | - | No |
| `-p, --project <slug-or-id>` | The project the secret is scoped to (default: instance-wide) | - | No |
| `--value-file <path>` | Read the new secret value from a file, byte-for-byte (- reads stdin). Keeps it out of shell history | - | No |
| `--value-stdin` | Read the new secret value from stdin, e.g. piped from a secret manager | - | No |
| `--literal` | Send a -v value that starts with @ as is, instead of reading it as a file path (deprecated form) | - | No |
| `--trim-trailing-newline` | Drop exactly one trailing newline (\n or \r\n) from a value read from a file or stdin (kept byte-for-byte by default) | - | No |

### `secrets delete <name>` (alias: `rm`)

Delete a secret

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Delete the secret of this project (default: the instance-wide one) | - | No |
| `-f, --force` | Skip confirmation | - | No |
| `-y, --yes` | Skip confirmation (alias for --force) | - | No |

## `workflow` (alias: `wf`)

Trigger and inspect agent/workflow runs

**Subcommands:**

- `list` (`ls`) - List workflows/agents available on this project
- `run` - Trigger a workflow and stream its output

### `workflow list` (alias: `ls`)

List workflows/agents available on this project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug>` | Project slug (auto-detect from .temps/config.json) | - | No |
| `--json` | Output as JSON | - | No |

### `workflow run [slug]`

Trigger a workflow and stream its output

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug>` | Project slug (auto-detect from .temps/config.json) | - | No |
| `-c, --context <text>` | Free-form user context passed to the workflow (e.g. a bug description) | - | No |
| `-f, --from-file <path>` | Run an ephemeral workflow from a local YAML file (no server-side persistence). Mutually exclusive with <slug>. | - | No |
| `-e, --error-group <id>` | Link this run to an error group id. The workflow will see the error type, message, and stack trace via the usual {{error_type}} / {{error_message}} template fields. Works with both committed slugs and --from-file. | - | No |
| `--cpu <cores>` | CPU cores for the ephemeral sandbox (0.1–4.0). Overrides the YAML value. Only applies with --from-file. | - | No |
| `--memory <mb>` | Memory limit in MB for the ephemeral sandbox (128–8192). Overrides the YAML value. Only applies with --from-file. | - | No |
| `--no-follow` | Return immediately after queueing instead of streaming logs | - | No |
| `--json` | Print the run record as JSON when it terminates | - | No |

## `traefik-discovery`

Route containers Web.Casa did not deploy by reading their Traefik labels (an existing docker-compose / Coolify / Dokploy stack)

**Subcommands:**

- `status` - Show whether Traefik label discovery is enabled on this server, which Docker network it watches, and what the last reconciliation found
- `routes` - Inspect and suppress individual auto-discovered routes
- `tls` - Manage HTTPS certificates for Traefik-discovered routes (ADR-041). A discovered host has cert_eligible=false by design — no container label ever causes issuance. These commands let an operator explicitly authorize it.

### `traefik-discovery status`

Show whether Traefik label discovery is enabled on this server, which Docker network it watches, and what the last reconciliation found

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `traefik-discovery routes`

Inspect and suppress individual auto-discovered routes

**Subcommands:**

- `list` (`ls`) - List every route discovered from Traefik labels, including the labelled containers that were found but not routed, and why
- `enable` - Restore a previously suppressed discovered route
- `disable` - Stop routing one discovered host without touching the container labels; the route stays listed so you can see what was found

#### `traefik-discovery routes list` (alias: `ls`)

List every route discovered from Traefik labels, including the labelled containers that were found but not routed, and why

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --page <n>` | Page number (default: 1) | - | No |
| `--page-size <n>` | Page size (default: 20, max: 100) | - | No |
| `--json` | Output in JSON format | - | No |

#### `traefik-discovery routes enable <host>`

Restore a previously suppressed discovered route

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `traefik-discovery routes disable <host>`

Stop routing one discovered host without touching the container labels; the route stays listed so you can see what was found

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `traefik-discovery tls`

Manage HTTPS certificates for Traefik-discovered routes (ADR-041). A discovered host has cert_eligible=false by design — no container label ever causes issuance. These commands let an operator explicitly authorize it.

**Subcommands:**

- `request` - Authorize Web.Casa to obtain a Let's Encrypt certificate for a discovered route (Path A). The certificate renews automatically using the declared challenge type.
- `revoke` - Remove TLS authorization for a discovered route. Stops Web.Casa from attempting renewal. Does NOT delete the certificate — use `webcasa domains delete <host>` to remove the certificate itself.
- `import` - Import certificates from a Traefik acme.json file (Path B). Use this to get HTTPS immediately at cutover — Traefik already holds the cert, so there is no outage window. Each host is validated (8-step X.509 chain) and a per-host result is returned. Add --dry-run to preview without writing.

#### `traefik-discovery tls request <host>`

Authorize Web.Casa to obtain a Let's Encrypt certificate for a discovered route (Path A). The certificate renews automatically using the declared challenge type.

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--challenge-type <type>` | Challenge type: http-01 (default) or dns-01 | `http-01` | No |
| `--acknowledge-manual-dns-renewal` | Confirm you accept manual DNS renewal when no auto-manage DNS zone is configured | - | No |
| `--json` | Output in JSON format | - | No |

#### `traefik-discovery tls revoke <host>`

Remove TLS authorization for a discovered route. Stops Web.Casa from attempting renewal. Does NOT delete the certificate — use `webcasa domains delete <host>` to remove the certificate itself.

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

#### `traefik-discovery tls import <acme-json-file>`

Import certificates from a Traefik acme.json file (Path B). Use this to get HTTPS immediately at cutover — Traefik already holds the cert, so there is no outage window. Each host is validated (8-step X.509 chain) and a per-host result is returned. Add --dry-run to preview without writing.

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--hosts <hosts>` | Comma-separated list of hostnames to import | - | Yes |
| `--renewal-method <method>` | How Web.Casa will renew when the imported cert expires: http-01 (default) or dns-01 | `http-01` | No |
| `--acknowledge-manual-dns-renewal` | Confirm you accept manual DNS renewal when no auto-manage DNS zone is configured | - | No |
| `--dry-run` | Validate and preview; do not write any certificate | - | No |
| `--json` | Output in JSON format | - | No |

## `init [project-slug]`

Initialize a Web.Casa project in the current directory

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | Project name (for new projects) | - | No |
| `-y, --yes` | Skip confirmation prompts | - | No |

## `link [project-slug]`

Link current directory to a Web.Casa project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-e, --environment <name>` | Set default environment | - | No |

## `up [project]`

Deploy the current project (runs setup wizard if not linked)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug or ID | - | No |
| `-e, --environment <env>` | Target environment name | - | No |
| `-b, --branch <branch>` | Git branch to deploy (auto-detected from cwd) | - | No |
| `-n, --name <name>` | Project name (for new projects) | - | No |
| `--preset <preset>` | Framework preset slug (skip auto-detection) | - | No |
| `--manual` | Use manual deployment mode (no git) | - | No |
| `--static` | Deploy a pre-built static folder (no Docker, no git) | - | No |
| `--static-dir <dir>` | Folder to upload for static deploys (auto-detected by default) | - | No |
| `--no-services` | Skip external service setup | - | No |
| `--no-wait` | Do not wait for deployment to complete | - | No |
| `-y, --yes` | Skip confirmation prompts | - | No |

## `status [project]`

Show project deployment status

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `-e, --environment <env>` | Filter by environment | - | No |
| `--json` | Output in JSON format | - | No |

## `instances` (alias: `instance`)

Manage Web.Casa server instances

**Subcommands:**

- `list` (`ls`) - List configured instances
- `add` - Add a new instance
- `remove` (`rm`) - Remove an instance
- `switch` (`use`) - Switch to a different instance
- `show` - Show instance details (or current instance)

### `instances list` (alias: `ls`)

List configured instances

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `instances add`

Add a new instance

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-n, --name <name>` | Instance name | - | No |
| `-u, --url <url>` | Instance URL | - | No |

### `instances remove <name>` (alias: `rm`)

Remove an instance

### `instances switch <name>` (alias: `use`)

Switch to a different instance

### `instances show [name]`

Show instance details (or current instance)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

## `env:pull [file]`

Pull environment variables to a .env file

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-e, --environment <name>` | Pull from specific environment | - | No |
| `-p, --project <project>` | Project slug | - | No |

## `env:push [file]`

Push environment variables from a .env file

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-e, --environment <names>` | Comma-separated environment names | - | No |
| `-p, --project <project>` | Project slug | - | No |
| `--overwrite` | Overwrite existing variables | - | No |

## `rollback [project]`

Rollback to a previous deployment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `-e, --environment <env>` | Target environment | `production` | No |
| `--to <id>` | Rollback to specific deployment ID | - | No |
| `-y, --yes` | Skip confirmation | - | No |

## `open [project]`

Open project URL in browser

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `-e, --environment <env>` | Open specific environment | - | No |
| `--dashboard` | Open the dashboard instead of the project URL | - | No |

## `exec [command]` (alias: `ssh`)

Execute a command in a running container (coming soon)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `-e, --environment <env>` | Target environment | - | No |

## `dev`

Start a local development tunnel (coming soon)

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <project>` | Project slug | - | No |
| `--port <port>` | Local port to expose | `3000` | No |

## `docs`

Generate CLI documentation

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-f, --format <format>` | Output format (markdown, mdx, json) | `markdown` | No |
| `-o, --output <file>` | Write output to file | - | No |

## `setup`

PoC: install Web.Casa on an existing Linux VPS over SSH and save a client context

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--ssh <destination>` | SSH alias or user@hostname (trusted host key required) | - | Yes |
| `--email <email>` | Admin email and certificate contact | - | No |
| `--context <name>` | New local context name | `production` | No |
| `--port <port>` | SSH port | `22` | No |
| `--identity <path>` | SSH private key path (otherwise use your SSH agent/config) | - | No |
| `--channel <channel>` | Runtime release channel: stable, beta, nightly | `stable` | No |
| `--runtime-version <tag>` | Pin the runtime release | - | No |
| `--dry-run` | Show the plan without connecting, changing files or sending telemetry | - | No |
| `--telemetry` | Opt in to coarse setup-step analytics for this attempt only | - | No |
| `--no-telemetry` | Do not send setup analytics (default) | - | No |
| `-y, --yes` | Approve the installation plan without prompting | - | No |

## `start`

Run Web.Casa on this computer, sign in the CLI and add the Web.Casa skill for your coding agent

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--channel <channel>` | Release channel for a fresh install: stable, beta or nightly | `beta` | No |
| `--runtime-version <tag>` | Run this exact Web.Casa release | - | No |
| `--allow-unsigned` | Run a release that publishes no Sigstore signature (only releases from before signing), trusting its checksum alone | - | No |
| `--skills <scope>` | Where to add the Web.Casa agent skill: project, global or none (default: project inside a project, otherwise global) | - | No |
| `--port <port>` | Port for your apps and the console on a fresh install (default: 8080 or the next free port) | - | No |
| `--email <email>` | Email for the admin account of a fresh install (asked in a terminal; default: admin@localhost) | - | No |
| `--make-default` | Make "local" the default CLI context even if another one is active | - | No |
| `--json` | Print the result as JSON, for scripts and agents | - | No |

## `stop`

Stop the Web.Casa server and database started by `webcasa start`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--delete-data` | Also delete everything in your local Web.Casa: its apps, services, sandboxes, database and admin password (asks first) | - | No |
| `-y, --yes` | Do not ask before deleting data | - | No |

## `monitors`

Manage cron monitors and HTTP checks

**Subcommands:**

- `crons` - Crons commands
- `http-checks` - Http checks commands

### `monitors crons`

Crons commands

**Subcommands:**

- `list` - List cron monitors
- `create` - Create cron monitor
- `delete` - Delete cron monitor
- `get` - Get cron monitor
- `update` - Update cron monitor
- `list-runs` - List cron monitor runs

#### `monitors crons list`

List cron monitors

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--page <n>` | Query parameter page | - | No |
| `--page-size <n>` | Query parameter page_size | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors crons create`

Create cron monitor

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--config <json>` | Body field config (JSON) [required] | - | No |
| `--environment-id <n>` | Body field environment_id | - | No |
| `--slug <value>` | Body field slug [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors crons delete <monitor-id>`

Delete cron monitor

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors crons get <monitor-id>`

Get cron monitor

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors crons update <monitor-id>`

Update cron monitor

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--config <json>` | Body field config (JSON) | - | No |
| `--enabled` | Body field enabled | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors crons list-runs <monitor-id>`

List cron monitor runs

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--page <n>` | Query parameter page | - | No |
| `--page-size <n>` | Query parameter page_size | - | No |
| `--json` | Output in JSON format | - | No |

### `monitors http-checks`

Http checks commands

**Subcommands:**

- `detect-env-credential` - Detect env credential
- `list-variable-history` - List variable history
- `list` - List http checks
- `create` - Create http check
- `get-capabilities` - Get http checks capabilities
- `list-presets` - List http check presets
- `get` - Show one http check
- `delete` - Delete http check
- `set-enabled` - Set http check enabled
- `update` - Update http check
- `run` - Run http check
- `detect-secret-credential` - Detect secret credential
- `list-secret-history` - List secret history

#### `monitors http-checks detect-env-credential <env-var-id>`

Detect env credential

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks list-variable-history <env-var-id>`

List variable history

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--page <n>` | Query parameter page | - | No |
| `--page-size <n>` | Query parameter page_size | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks list`

List http checks

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--page <n>` | Query parameter page | - | No |
| `--page-size <n>` | Query parameter page_size | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks create`

Create http check

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--credential-stdin` | Body field credential (read from stdin) | - | No |
| `--credential-file <path>` | Body field credential (read from a file) | - | No |
| `--enabled` | Body field enabled | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--env-var-id <n>` | Body field env_var_id | - | No |
| `--interval-seconds <n>` | Body field interval_seconds | - | No |
| `--kind <value>` | 'http' (default) calls an endpoint; 'local' reads expiring items (certificates, SSH certificates, OpenPGP... (one of: http, local) | - | No |
| `--local <json>` | Body field local (JSON) | - | No |
| `--name <value>` | Body field name [required] | - | No |
| `--secret-id <n>` | Project secret to check | - | No |
| `--spec <json>` | This is a declarative HTTP recipe, never executable code (JSON) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks get-capabilities`

Get http checks capabilities

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks list-presets`

List http check presets

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks get <check-id>`

Show one http check

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks delete <check-id>`

Delete http check

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks set-enabled <check-id>`

Set http check enabled

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--enabled` | Body field enabled [required] | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks update <check-id>`

Update http check

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--credential-stdin` | Body field credential (read from stdin) | - | No |
| `--credential-file <path>` | Body field credential (read from a file) | - | No |
| `--enabled` | Body field enabled | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--env-var-id <n>` | Body field env_var_id | - | No |
| `--interval-seconds <n>` | Body field interval_seconds | - | No |
| `--kind <value>` | 'http' (default) calls an endpoint; 'local' reads expiring items (certificates, SSH certificates, OpenPGP... (one of: http, local) | - | No |
| `--local <json>` | Body field local (JSON) | - | No |
| `--name <value>` | Body field name [required] | - | No |
| `--secret-id <n>` | Project secret to check | - | No |
| `--spec <json>` | This is a declarative HTTP recipe, never executable code (JSON) | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks run <check-id>`

Run http check

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks detect-secret-credential <secret-id>`

Detect secret credential

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks list-secret-history <secret-id>`

List secret history

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--page <n>` | Query parameter page | - | No |
| `--page-size <n>` | Query parameter page_size | - | No |
| `--json` | Output in JSON format | - | No |

## `shield`

Shield: bot and abuse protection rules, entries and proposals

**Subcommands:**

- `list-events` - Recent Shield events for an environment
- `lookup-client` - Look up what Shield says about a client
- `get-summary` - Shield summary for an environment
- `list-tokens` - List bypass tokens for an environment
- `create-token` - Create a bypass token
- `revoke-token` - Revoke a bypass token
- `list-entries` - List a project's Shield entries
- `create-entry` - Add a Shield entry to a project
- `get-entry` - Show one of a project's Shield entries
- `delete-entry` - Remove a project's Shield entry
- `update-entry` - Change a project's Shield entry
- `get-settings` - Get the platform Shield settings
- `update-settings` - Change the platform Shield settings
- `list-platform-entries` - List platform Shield entries
- `create-platform-entry` - Add a platform Shield entry
- `get-platform-entry` - Show one platform-wide Shield entry
- `delete-platform-entry` - Remove a platform Shield entry
- `update-platform-entry` - Change a platform Shield entry
- `list-proposals` - List fleet learning's proposals
- `approve-proposal` - Approve a proposal
- `reject-proposal` - Reject a proposal

### `shield list-events <environment-id>`

Recent Shield events for an environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--limit <n>` | Events to return, 1 to 100; 20 by default | - | No |
| `--kind <value>` | Only this kind: 'verdict', 'challenge_issued', 'challenge_solved' or 'challenge_failed' | - | No |
| `--verdict <value>` | Only this verdict: 'block', 'challenge' or 'log' | - | No |
| `--ip <value>` | Only this client address, IPv4 or IPv6 | - | No |
| `--before <value>` | Only events before this instant (the 'next_before' of the previous page) | - | No |
| `--json` | Output in JSON format | - | No |

### `shield lookup-client <environment-id>`

Look up what Shield says about a client

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--ip <value>` | A client address | - | No |
| `--ja4 <value>` | A JA4 TLS fingerprint | - | No |
| `--json` | Output in JSON format | - | No |

### `shield get-summary <environment-id>`

Shield summary for an environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--window <value>` | '1h', '24h' (the default) or '7d' (one of: 1h, 24h, 7d) | - | No |
| `--json` | Output in JSON format | - | No |

### `shield list-tokens <environment-id>`

List bypass tokens for an environment

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `shield create-token <environment-id>`

Create a bypass token

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--name <value>` | What uses it: 'uptime monitor', 'CI' [required] | - | No |
| `--project-wide` | Valid for every environment of the project, not only this one | - | No |
| `--no-project-wide` | Set project_wide to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `shield revoke-token <environment-id> <token-id>`

Revoke a bypass token

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `shield list-entries`

List a project's Shield entries

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `shield create-entry`

Add a Shield entry to a project

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--expires-at <value>` | When the entry stops applying; omit for never | - | No |
| `--ja4 <value>` | A JA4 fingerprint; exactly one of 'network' and 'ja4' | - | No |
| `--network <value>` | An address or CIDR range; exactly one of 'network' and 'ja4' | - | No |
| `--note <value>` | Body field note | - | No |
| `--verdict <value>` | The verdict an operator entry gives what it matches (one of: allow, log, challenge, block) [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `shield get-entry <entry-id>`

Show one of a project's Shield entries

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

### `shield delete-entry <entry-id>`

Remove a project's Shield entry

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `shield update-entry <entry-id>`

Change a project's Shield entry

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--expires-at <value>` | Body field expires_at | - | No |
| `--note <value>` | Body field note | - | No |
| `--verdict <value>` | The verdict an operator entry gives what it matches (one of: allow, log, challenge, block) [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `shield get-settings`

Get the platform Shield settings

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `shield update-settings`

Change the platform Shield settings

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--share-observations` | Whether what one environment's visitors did counts for every environment (D9): addresses and fingerprints... | - | No |
| `--no-share-observations` | Set share_observations to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `shield list-platform-entries`

List platform Shield entries

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `shield create-platform-entry`

Add a platform Shield entry

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--expires-at <value>` | When the entry stops applying; omit for never | - | No |
| `--ja4 <value>` | A JA4 fingerprint; exactly one of 'network' and 'ja4' | - | No |
| `--network <value>` | An address or CIDR range; exactly one of 'network' and 'ja4' | - | No |
| `--note <value>` | Body field note | - | No |
| `--verdict <value>` | The verdict an operator entry gives what it matches (one of: allow, log, challenge, block) [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `shield get-platform-entry <entry-id>`

Show one platform-wide Shield entry

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `shield delete-platform-entry <entry-id>`

Remove a platform Shield entry

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

### `shield update-platform-entry <entry-id>`

Change a platform Shield entry

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--expires-at <value>` | Body field expires_at | - | No |
| `--note <value>` | Body field note | - | No |
| `--verdict <value>` | The verdict an operator entry gives what it matches (one of: allow, log, challenge, block) [required] | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

### `shield list-proposals`

List fleet learning's proposals

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--status <value>` | Only proposals in this state; all of them when omitted (one of: pending, approved, rejected) | - | No |
| `--q <value>` | Only proposals whose address or fingerprint contains this text, ignoring case | - | No |
| `--page <n>` | Page number, from 1 (the default) | - | No |
| `--page-size <n>` | Proposals per page: 25 by default, at most 100 | - | No |
| `--json` | Output in JSON format | - | No |

### `shield approve-proposal <proposal-id>`

Approve a proposal

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |

### `shield reject-proposal <proposal-id>`

Reject a proposal

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--json` | Output in JSON format | - | No |


---

## Examples

### Basic Workflow

```bash
# Login to Web.Casa
bunx @webcasa/cli login

# Create a new project
bunx @webcasa/cli projects create --name my-app

# Deploy to production
bunx @webcasa/cli deploy --project my-app --environment production

# View deployment logs
bunx @webcasa/cli logs --project my-app --follow

# Stream runtime container logs
bunx @webcasa/cli runtime-logs --project my-app

# List containers
bunx @webcasa/cli containers list --project-id 1 --environment-id 1
```

### Managing Environments

```bash
# List environments
bunx @webcasa/cli environments list --project my-app

# Set environment variables
bunx @webcasa/cli environments vars set --project my-app --key DATABASE_URL --value "postgres://..."

# View environment variables
bunx @webcasa/cli environments vars list --project my-app
```

### Managing Domains

```bash
# Add a custom domain
bunx @webcasa/cli domains add --project my-app --domain app.example.com

# List domains
bunx @webcasa/cli domains list --project my-app

# Remove a domain
bunx @webcasa/cli domains remove --project my-app --domain app.example.com
```

## Environment Variables

The CLI respects the following environment variables:

| Variable | Description |
|----------|-------------|
| `WEBCASA_API_URL` | API endpoint URL (also accepts legacy `TEMPS_API_URL`) |
| `WEBCASA_API_TOKEN` | API authentication token (also accepts legacy `TEMPS_API_TOKEN`) |
| `WEBCASA_API_KEY` | API key (alternative to token; also accepts legacy `TEMPS_API_KEY`) |
| `WEBCASA_CONTEXT` | Target CLI context override for the current invocation (also accepts `TEMPS_CONTEXT`) |
| `NO_COLOR` | Disable colored output |

## Configuration

Configuration is stored in:
- **Config file**: `~/.temps/config.json`
- **Credentials**: Stored securely in `~/.temps/` with restricted file permissions

Use `bunx @webcasa/cli configure show` to view current configuration.

## Support

- Documentation: https://docs.web.casa
- Issues: https://github.com/web-casa/webcasa/issues
