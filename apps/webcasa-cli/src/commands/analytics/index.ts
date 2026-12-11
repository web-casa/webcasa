// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { Command } from 'commander'
import { ENVIRONMENT_FILTER } from './scope.js'
import { aiAgents } from './ai-agents.js'
import { aiPages } from './ai-pages.js'
import { aiPage } from './ai-page.js'
import {
  apiRoutes,
  apiCallers,
  apiIp,
  apiPath,
  apiQuery,
} from './api-traffic.js'

function collect(value: string, previous: string[]): string[] {
  return [...previous, value]
}

export function registerAnalyticsCommands(program: Command): void {
  const analytics = program
    .command('analytics')
    .alias('stats')
    .description('View proxy-backed API traffic and AI crawler analytics')

  ENVIRONMENT_FILTER.addTo(
    analytics
      .command('ai-agents')
      .description(
        'Show AI crawler / provider breakdown (web /analytics/ai-agents)',
      )
      .option('-p, --project <project>', 'Project slug or ID')
      .option(
        '--period <period>',
        'Time period: today, <n>h, <n>d, <n>m (e.g. 24h, 7d, 30d)',
        '24h',
      )
      .option('--limit <n>', 'Number of rows to fetch (default: 20, max: 100)')
      .option(
        '--group-by <mode>',
        'Group rows by "agent" (default) or "provider"',
        'agent',
      )
      .option('--path <path>', 'Restrict to one URL path (e.g. /docs)')
      .option('--json', 'Output in JSON format'),
  ).action(aiAgents)

  ENVIRONMENT_FILTER.addTo(
    analytics
      .command('ai-pages')
      .description('Show pages crawled by AI agents, with distinct-agent counts')
      .option('-p, --project <project>', 'Project slug or ID')
      .option(
        '--period <period>',
        'Time period: today, <n>h, <n>d, <n>m (e.g. 24h, 7d, 30d)',
        '24h',
      )
      .option('--limit <n>', 'Number of pages to fetch (default: 20, max: 100)')
      .option('--path <path>', 'Restrict to one URL path (returns just that row)')
      .option(
        '--with-agents',
        'Also fetch and render the per-agent split for each page (slower)',
      )
      .option('--json', 'Output in JSON format'),
  ).action(aiPages)

  ENVIRONMENT_FILTER.addTo(
    analytics
      .command('ai-page <path>')
      .description(
        'Show which agents/providers crawled a single page (e.g. /docs)',
      )
      .option('-p, --project <project>', 'Project slug or ID')
      .option(
        '--period <period>',
        'Time period: today, <n>h, <n>d, <n>m (e.g. 24h, 7d, 30d)',
        '24h',
      )
      .option('--limit <n>', 'Number of rows to fetch (default: 50, max: 100)')
      .option(
        '--group-by <mode>',
        'Group rows by "agent" (default) or "provider"',
        'agent',
      )
      .option('--json', 'Output in JSON format'),
  ).action(aiPage)

  analytics
    .command('api-routes')
    .description(
      'Show top API routes by request count from proxy traffic aggregation',
    )
    .option('-p, --project <project>', 'Project slug or ID')
    .option('--environment-id <id>', 'Restrict traffic to one environment ID')
    .option(
      '--period <period>',
      'Time period: today, <n>h, <n>d, <n>m (e.g. 1h, 6h, 48h, 7d, 30d, 3m)',
      '24h',
    )
    .option('--limit <n>', 'Number of routes to return (default: 20, max: 100)')
    .option('--offset <n>', 'Number of ranked routes to skip (default: 0)')
    .option(
      '--sort-by <metric>',
      'Sort by requests, latency_avg, or error_rate',
      'requests',
    )
    .option('--order <direction>', 'Sort direction: asc or desc', 'desc')
    .option('--include-synthetic', 'Include Web.Casa status-monitor checks')
    .option('--json', 'Output in JSON format')
    .action(apiRoutes)

  analytics
    .command('api-callers')
    .description(
      'Show top API callers by client IP from proxy traffic aggregation',
    )
    .option('-p, --project <project>', 'Project slug or ID')
    .option('--environment-id <id>', 'Restrict traffic to one environment ID')
    .option(
      '--period <period>',
      'Time period: today, <n>h, <n>d, <n>m (e.g. 1h, 6h, 48h, 7d, 30d, 3m)',
      '24h',
    )
    .option(
      '--limit <n>',
      'Number of callers to return (default: 20, max: 100)',
    )
    .option('--offset <n>', 'Number of ranked callers to skip (default: 0)')
    .option('--sort-by <metric>', 'Sort by requests or error_rate', 'requests')
    .option('--order <direction>', 'Sort direction: asc or desc', 'desc')
    .option('--include-synthetic', 'Include Web.Casa status-monitor checks')
    .option('--json', 'Output in JSON format')
    .action(apiCallers)

  analytics
    .command('api-ip <ip>')
    .description(
      'Show routes called by one client IP with latency and error analytics',
    )
    .option('-p, --project <project>', 'Project slug or ID')
    .option('--environment-id <id>', 'Restrict traffic to one environment ID')
    .option('--period <period>', 'Time period (e.g. 1h, 24h, 7d, 30d)', '24h')
    .option('--limit <n>', 'Rows per page (default: 20, max: 100)')
    .option('--page <n>', 'Page number', '1')
    .option(
      '--sort-by <metric>',
      'Sort by requests, latency_avg, or error_rate',
      'requests',
    )
    .option('--order <direction>', 'Sort direction: asc or desc', 'desc')
    .option('--include-synthetic', 'Include Web.Casa status-monitor checks')
    .option('--json', 'Output in JSON format')
    .action(apiIp)

  analytics
    .command('api-path <path>')
    .description(
      'Show client IPs calling one path with latency and error analytics',
    )
    .option('-p, --project <project>', 'Project slug or ID')
    .option('--environment-id <id>', 'Restrict traffic to one environment ID')
    .option('--period <period>', 'Time period (e.g. 1h, 24h, 7d, 30d)', '24h')
    .option('--limit <n>', 'Rows per page (default: 20, max: 100)')
    .option('--page <n>', 'Page number', '1')
    .option('--sort-by <metric>', 'Sort by requests or error_rate', 'requests')
    .option('--order <direction>', 'Sort direction: asc or desc', 'desc')
    .option('--include-synthetic', 'Include Web.Casa status-monitor checks')
    .option('--json', 'Output in JSON format')
    .action(apiPath)

  analytics
    .command('api-query')
    .description('Run a typed multi-dimensional API traffic aggregation')
    .option(
      '--group-by <dimensions>',
      'Comma-separated dimensions (omit for one overall rollup)',
    )
    .requiredOption(
      '--metrics <metrics>',
      'Comma-separated metrics (e.g. requests,error_rate,latency_p95)',
    )
    .option(
      '--filter <dimension:operator:value>',
      'Repeatable filter (operators: eq, not_eq, contains, starts_with, in)',
      collect,
      [],
    )
    .option('--sort-by <field>', 'Requested dimension or metric to sort by')
    .option('--order <direction>', 'Sort direction: asc or desc', 'desc')
    .option('-p, --project <project>', 'Project slug or ID')
    .option('--environment-id <id>', 'Restrict traffic to one environment ID')
    .option('--period <period>', 'Time period (e.g. 1h, 24h, 7d, 30d)', '24h')
    .option('--page <n>', 'Page number', '1')
    .option('--limit <n>', 'Rows per page (default: 20, max: 100)')
    .option('--include-synthetic', 'Include Web.Casa status-monitor checks')
    .option('--json', 'Output in JSON format')
    .action(apiQuery)

  analytics.addHelpText(
    'after',
    `
Examples:
  AI agents (proxy-backed):
  $ webcasa analytics ai-agents -p my-app --period 24h
  $ webcasa analytics ai-agents -p my-app --group-by provider --period 7d
  $ webcasa analytics ai-agents -p my-app --path /docs --json
  $ webcasa analytics ai-pages   -p my-app --period 24h
  $ webcasa analytics ai-pages   -p my-app --period 7d --with-agents --limit 10
  $ webcasa analytics ai-page /docs -p my-app --period 24h

  API traffic (built on proxy_logs):
  $ webcasa analytics api-routes   -p my-app --period 7d --limit 50
  $ webcasa analytics api-callers  -p my-app --period 24h --json
  $ webcasa analytics api-ip 203.0.113.10 -p my-app --period 7d
  $ webcasa analytics api-path /api/health -p my-app --sort-by error_rate
  $ webcasa analytics api-query -p my-app --group-by client_ip,path --metrics requests,error_rate,latency_p95 --filter method:eq:GET --json`,
  )
}
