<!-- Generated from skills/webcasa-cli/references/COMMANDS.md. Do not edit manually. -->

# `monitors` command reference

Apply [the CLI runtime and safety contract](../cli-runtime.md) before executing a command. Runtime `--help` is authoritative.

## Contents

- [`monitors crons`](#monitors-crons)
- [`monitors http-checks`](#monitors-http-checks)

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

#### `monitors crons delete`

Delete cron monitor

**Usage:** `monitors crons delete <monitor-id> [options]`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors crons get`

Get cron monitor

**Usage:** `monitors crons get <monitor-id> [options]`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors crons update`

Update cron monitor

**Usage:** `monitors crons update <monitor-id> [options]`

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

#### `monitors crons list-runs`

List cron monitor runs

**Usage:** `monitors crons list-runs <monitor-id> [options]`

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

#### `monitors http-checks detect-env-credential`

Detect env credential

**Usage:** `monitors http-checks detect-env-credential <env-var-id> [options]`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks list-variable-history`

List variable history

**Usage:** `monitors http-checks list-variable-history <env-var-id> [options]`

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

#### `monitors http-checks get`

Show one http check

**Usage:** `monitors http-checks get <check-id> [options]`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks delete`

Delete http check

**Usage:** `monitors http-checks delete <check-id> [options]`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `-y, --yes` | Do not ask for confirmation | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks set-enabled`

Set http check enabled

**Usage:** `monitors http-checks set-enabled <check-id> [options]`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--enabled` | Body field enabled [required] | - | No |
| `--no-enabled` | Set enabled to false | - | No |
| `--from-file <path>` | Start the request body from a JSON file (- for stdin); flags override it | - | No |
| `--set <field=value>` | Set a body field by path, e.g. limits.memory=512 (repeatable) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks update`

Update http check

**Usage:** `monitors http-checks update <check-id> [options]`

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

#### `monitors http-checks run`

Run http check

**Usage:** `monitors http-checks run <check-id> [options]`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks detect-secret-credential`

Detect secret credential

**Usage:** `monitors http-checks detect-secret-credential <secret-id> [options]`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--json` | Output in JSON format | - | No |

#### `monitors http-checks list-secret-history`

List secret history

**Usage:** `monitors http-checks list-secret-history <secret-id> [options]`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `-p, --project <slug-or-id>` | Project slug or ID (default: the linked project) | - | No |
| `--page <n>` | Query parameter page | - | No |
| `--page-size <n>` | Query parameter page_size | - | No |
| `--json` | Output in JSON format | - | No |
