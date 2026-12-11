// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Registers the table-declared API commands (each area's `endpoints.ts`).
 * Runs after every area registered its own commands, so a table adds to an
 * existing group (`temps backups ...`) instead of replacing it.
 */

import type { Command } from 'commander'
import { registerAlarmsEndpoints } from './alarms/endpoints.js'
import { registerApikeysEndpoints } from './apikeys/endpoints.js'
import { registerBackupsEndpoints } from './backups/endpoints.js'
import { registerContainersEndpoints } from './containers/endpoints.js'
import { registerCustomDomainsEndpoints } from './custom-domains/endpoints.js'
import { registerDeployEndpoints } from './deploy/endpoints.js'
import { registerDnsProvidersEndpoints } from './dns-providers/endpoints.js'
import { registerDomainsEndpoints } from './domains/endpoints.js'
import { registerEnvironmentsEndpoints } from './environments/endpoints.js'
import { registerMonitorsEndpoints } from './monitors/endpoints.js'
import { registerNotificationsEndpoints } from './notifications/endpoints.js'
import { registerProjectsEndpoints } from './projects/endpoints.js'
import { registerProvidersEndpoints } from './providers/endpoints.js'
import { registerProxyLogsEndpoints } from './proxy-logs/endpoints.js'
import { registerServicesEndpoints } from './services/endpoints.js'
import { registerSettingsEndpoints } from './settings/endpoints.js'
import { registerShieldEndpoints } from './shield/endpoints.js'
import { registerTemplatesEndpoints } from './templates/endpoints.js'
import { registerUsersEndpoints } from './users/endpoints.js'

export function registerEndpointCommands(program: Command): void {
  registerAlarmsEndpoints(program)
  registerApikeysEndpoints(program)
  registerBackupsEndpoints(program)
  registerContainersEndpoints(program)
  registerCustomDomainsEndpoints(program)
  registerDeployEndpoints(program)
  registerDnsProvidersEndpoints(program)
  registerDomainsEndpoints(program)
  registerEnvironmentsEndpoints(program)
  registerMonitorsEndpoints(program)
  registerNotificationsEndpoints(program)
  registerProjectsEndpoints(program)
  registerProvidersEndpoints(program)
  registerProxyLogsEndpoints(program)
  registerServicesEndpoints(program)
  registerSettingsEndpoints(program)
  registerShieldEndpoints(program)
  registerTemplatesEndpoints(program)
  registerUsersEndpoints(program)
}
