// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Command } from 'commander'
import chalk from 'chalk'
import { colors } from './ui/output.js'
import { setQuietMode } from './ui/spinner.js'
import { handleError } from './utils/errors.js'
import { createRequire } from 'module'
import { listContexts, contextExists } from './config/contexts.js'
import { announceCommandMaturity } from './lib/feature-maturity.js'

// Import command modules
import { registerAuthCommands } from './commands/auth/index.js'
import { registerContextCommands } from './commands/context/index.js'
import { registerConfigureCommand } from './commands/configure.js'
import { registerSetupCommand } from './commands/setup/index.js'
import { registerStartCommands } from './commands/start/index.js'
import { registerEndpointCommands } from './commands/endpoints.js'
import { registerProjectsCommands } from './commands/projects/index.js'
import { registerDeployCommands } from './commands/deploy/index.js'
import { registerDomainsCommands } from './commands/domains/index.js'
import { registerEnvironmentsCommands } from './commands/environments/index.js'
import { registerProvidersCommands } from './commands/providers/index.js'
import { registerBackupsCommands } from './commands/backups/index.js'
import { registerRuntimeLogsCommand } from './commands/runtime-logs.js'
import { registerNotificationsCommands } from './commands/notifications/index.js'
import { registerDnsCommands } from './commands/dns/index.js'
import { registerServicesCommands } from './commands/services/index.js'
import { registerSettingsCommands } from './commands/settings/index.js'
import { registerUsersCommands } from './commands/users/index.js'
import { registerApiKeysCommands } from './commands/apikeys/index.js'
import { registerTeamsCommands } from './commands/teams/index.js'
import { registerProjectGroupsCommands } from './commands/project-groups/index.js'
import { registerInstantiationsCommands } from './commands/instantiations/index.js'
import { registerWebhooksCommands } from './commands/webhooks/index.js'
import { registerContainersCommands } from './commands/containers/index.js'
import { registerClusterCommands } from './commands/cluster/index.js'
import { registerNodesCommands } from './commands/nodes/index.js'
import { registerDocsCommand } from './commands/docs.js'
import { registerAnalyticsCommands } from './commands/analytics/index.js'
import { registerServerCommands } from './commands/server/index.js'
import { registerIngressCommands } from './commands/ingress/index.js'
import { registerDataCommands } from './commands/data/index.js'
import { registerCustomDomainsCommands } from './commands/custom-domains/index.js'
import { registerDnsProvidersCommands } from './commands/dns-providers/index.js'
import { registerDeliveryProfilesCommands } from './commands/delivery-profiles/index.js'
import { registerDeliveryCommands } from './commands/delivery/index.js'
import { registerIpAccessCommands } from './commands/ip-access/index.js'
import { registerAuditCommands } from './commands/audit/index.js'
import { registerProxyLogsCommands } from './commands/proxy-logs/index.js'
import { registerAlarmsCommands } from './commands/alarms/index.js'
import { registerLoadBalancerCommands } from './commands/load-balancer/index.js'
import { registerImportsCommands } from './commands/imports/index.js'
import { registerTemplatesCommands } from './commands/templates/index.js'
import { registerPlatformCommands } from './commands/platform/index.js'
import { registerPresetsCommands } from './commands/presets/index.js'
import { registerNotificationPreferencesCommands } from './commands/notification-preferences/index.js'
import { registerSkillsCommands } from './commands/skills/index.js'
import { registerMcpServersCommands } from './commands/mcp-servers/index.js'
import { registerMcpCommands } from './commands/mcp/index.js'
import { registerSecretsCommands } from './commands/secrets/index.js'
import { registerWorkflowCommands } from './commands/workflow/index.js'
import { registerTraefikDiscoveryCommands } from './commands/traefik-discovery/index.js'

// Developer workflow commands
import { registerInitCommand } from './commands/init/index.js'
import { registerLinkCommand } from './commands/link/index.js'
import { registerUpCommand } from './commands/up/index.js'
import { registerStatusCommand } from './commands/status/index.js'
import { registerInstancesCommands } from './commands/instances/index.js'
import { registerEnvSyncCommands } from './commands/env-sync/index.js'
import { registerRollbackCommand } from './commands/rollback/index.js'
import { registerOpenCommand } from './commands/open/index.js'
import { registerExecCommands } from './commands/exec/index.js'
import { registerDevCommand } from './commands/dev/index.js'

// Read version from package.json
const require = createRequire(import.meta.url)
const pkg = require('../package.json')
const VERSION = pkg.version

const LOGO = `
${chalk.cyan('╔════════════════════════════════════════╗')}
${chalk.cyan('║')}  ${chalk.bold.white('⚡ WEBCASA CLI')}                        ${chalk.cyan('║')}
${chalk.cyan('║')}  ${chalk.gray('Deployment Platform for Modern Apps')}   ${chalk.cyan('║')}
${chalk.cyan('╚════════════════════════════════════════╝')}
`

export function createProgram(): Command {
  const program = new Command()

  program
    .name('webcasa')
    .description('CLI for Web.Casa 2.0 self-hosted deployment platform')
    .version(VERSION, '-V, --version', 'Display version number')
    .option('--no-color', 'Disable colored output')
    .option('--debug', 'Enable debug output')
    .option(
      '--target-context <name>',
      'Target this context for this command only, without changing the ' +
        'active context (see `webcasa context list`). Prefer this over ' +
        '`webcasa context use` / relying on `login`\'s side effect of ' +
        'flipping which context is active — that shared, mutable state is ' +
        'easy to drift out from under you (e.g. across scripts, shells, or ' +
        'agent sessions) and a command then silently runs against the ' +
        'wrong server. Equivalent to setting WEBCASA_CONTEXT for just this ' +
        'invocation. Named distinctly from `login`/`logout`\'s own ' +
        '`--context <name>` (which names a context to save/remove, not ' +
        'target) so the two never collide when both could apply to the ' +
        'same invocation.'
    )
    .hook('preAction', async (thisCommand, actionCommand) => {
      const opts = thisCommand.opts()
      if (opts.debug) {
        process.env.DEBUG = '1'
      }
      if (opts.noColor) {
        chalk.level = 0
      }
      if (opts.targetContext) {
        const contexts = await listContexts()
        if (!contextExists(opts.targetContext, contexts)) {
          const names = contexts.map((c) => c.name).join(', ') || '(none configured)'
          process.stderr.write(
            `Error: --target-context "${opts.targetContext}" does not match any configured context.\n` +
              `Available: ${names}\n` +
              `Run \`webcasa context list\` to see all contexts, or \`webcasa login <url>\` to add this one.\n`
          )
          process.exit(1)
        }
        process.env.WEBCASA_CONTEXT = opts.targetContext
        process.env.TEMPS_CONTEXT = opts.targetContext
      }
      if (actionCommand?.opts().json) {
        setQuietMode(true)
      }
      if (actionCommand) {
        await announceCommandMaturity(actionCommand, thisCommand)
      }
    })

  // Register all command modules
  registerAuthCommands(program)
  registerContextCommands(program)
  registerConfigureCommand(program)
  registerProjectsCommands(program)
  registerDeployCommands(program)
  registerDomainsCommands(program)
  registerEnvironmentsCommands(program)
  registerProvidersCommands(program)
  registerBackupsCommands(program)
  registerRuntimeLogsCommand(program)
  registerNotificationsCommands(program)
  registerDnsCommands(program)
  registerServicesCommands(program)
  registerSettingsCommands(program)
  registerUsersCommands(program)
  registerTeamsCommands(program)
  registerProjectGroupsCommands(program)
  registerInstantiationsCommands(program)
  registerApiKeysCommands(program)
  registerWebhooksCommands(program)
  registerContainersCommands(program)
  registerClusterCommands(program)
  registerNodesCommands(program)
  registerAnalyticsCommands(program)
  registerServerCommands(program)
  registerIngressCommands(program)
  registerDataCommands(program)
  registerCustomDomainsCommands(program)
  registerDnsProvidersCommands(program)
  registerDeliveryProfilesCommands(program)
  registerDeliveryCommands(program)
  registerIpAccessCommands(program)
  registerAuditCommands(program)
  registerProxyLogsCommands(program)
  registerAlarmsCommands(program)
  registerLoadBalancerCommands(program)
  registerImportsCommands(program)
  registerTemplatesCommands(program)
  registerPlatformCommands(program)
  registerPresetsCommands(program)
  registerNotificationPreferencesCommands(program)
  registerSkillsCommands(program)
  registerMcpServersCommands(program)
  registerMcpCommands(program)
  registerSecretsCommands(program)
  registerWorkflowCommands(program)
  registerTraefikDiscoveryCommands(program)

  // Developer workflow commands
  registerInitCommand(program)
  registerLinkCommand(program)
  registerUpCommand(program)
  registerStatusCommand(program)
  registerInstancesCommands(program)
  registerEnvSyncCommands(program)
  registerRollbackCommand(program)
  registerOpenCommand(program)
  registerExecCommands(program)
  registerDevCommand(program)

  registerDocsCommand(program)
  registerSetupCommand(program)
  registerStartCommands(program)

  // Last: these add commands to the groups registered above.
  registerEndpointCommands(program)

  // Custom help
  program.addHelpText('beforeAll', LOGO)

  program.addHelpText(
    'after',
    `
${colors.bold('Quick Start:')}
  ${colors.muted('$')} webcasa login <url>            ${colors.muted('# Authenticate with Web.Casa 2.0')}
  ${colors.muted('$')} webcasa mcp add claude-code    ${colors.muted('# Connect your coding agent via MCP')}
  ${colors.muted('$')} webcasa init                   ${colors.muted('# Initialize project in current directory')}
  ${colors.muted('$')} webcasa up                     ${colors.muted('# Deploy from current directory')}
  ${colors.muted('$')} webcasa status                 ${colors.muted('# View project status')}

${colors.bold('Common Commands:')}
  ${colors.muted('$')} webcasa link my-app            ${colors.muted('# Link directory to a project')}
  ${colors.muted('$')} webcasa open                   ${colors.muted('# Open project URL in browser')}
  ${colors.muted('$')} webcasa rollback               ${colors.muted('# Rollback to previous deployment')}
  ${colors.muted('$')} webcasa env:pull               ${colors.muted('# Pull env vars to .env file')}
  ${colors.muted('$')} webcasa env:push               ${colors.muted('# Push .env file to project')}
  ${colors.muted('$')} webcasa instances list         ${colors.muted('# Manage server instances')}
`
  )

  return program
}

export async function run(): Promise<void> {
  const program = createProgram()

  try {
    await program.parseAsync(process.argv)
  } catch (error) {
    handleError(error)
  }
}
