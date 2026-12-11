<!-- Generated from skills/webcasa-cli/references/COMMANDS.md. Do not edit manually. -->

# `stop` command reference

Apply [the CLI runtime and safety contract](../cli-runtime.md) before executing a command. Runtime `--help` is authoritative.

## `stop`

Stop the Web.Casa server and database started by `webcasa start`

**Options:**

| Flag | Description | Default | Required |
|------|-------------|---------|----------|
| `--delete-data` | Also delete everything in your local Web.Casa: its apps, services, sandboxes, database and admin password (asks first) | - | No |
| `-y, --yes` | Do not ask before deleting data | - | No |
