// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enChartsDeployNav = {
  // EnvironmentMetricsCard
  'envMetrics.containerReplaced': '{{name}} (replaced)',
  'envMetrics.networkSeriesIn': '{{label}} — in',
  'envMetrics.networkSeriesOut': '{{label}} — out',
  'envMetrics.noContainers': 'No containers have ever run in this environment',
  'envMetrics.notCollectedTitle': "Metrics history isn't collected yet",
  'envMetrics.notCollectedDescription':
    'Once enabled, this view shows CPU, memory, and network usage over time for every container this environment has run — including ones replaced by a later redeploy — filterable by 1h/6h/24h/7d.',
  'envMetrics.enableMetricsCollection': 'Enable metrics collection →',
  'envMetrics.runningCount': '{{count}} running',
  'envMetrics.replacedToggleHide':
    '{{count}} replaced by earlier redeploys — hide',
  'envMetrics.replacedToggleShow':
    '{{count}} replaced by earlier redeploys — show',
  'envMetrics.showingContainers': '· showing {{shown}} of {{total}} containers',
  'envMetrics.allDeployments': 'All deployments',
  'envMetrics.deploymentOption': 'Deployment #{{id}}{{commit}}',
  'envMetrics.deploymentOptionCurrent':
    'Deployment #{{id}}{{commit}} — current',
  'envMetrics.loadingMore': 'Loading…',
  'envMetrics.loadMoreDeployments': 'Load more deployments…',
  'envMetrics.replacedLimitOption': '{{count}} replaced',
  'envMetrics.cpuUsage': 'CPU Usage',
  'envMetrics.memoryUsage': 'Memory Usage',
  'envMetrics.networkIo': 'Network I/O',
  'envMetrics.noDataInRange': 'No data in this range',

  // ThresholdLineChart
  'thresholdChart.notEnoughData': 'Not enough data to chart',
  'thresholdChart.noSamples': 'No samples in this range.',
  'thresholdChart.onlyOneSample':
    'Only one sample recorded — a trend needs at least two.',
  'thresholdChart.partialSoFar': 'So far, still counting',

  // EntrypointCapabilityFix
  'deployFixes.capability.join': '{{list}} and {{item}}',
  'deployFixes.capability.securityNotLoaded':
    'Container security is not loaded',
  'deployFixes.capability.toastAllowedRedeployed':
    '{{capabilities}} allowed. A new deployment of the same source started.',
  'deployFixes.capability.toastAllowed':
    '{{capabilities}} allowed. Redeploy to apply it.',
  'deployFixes.capability.toastRedeployFailed':
    '{{capabilities}} is allowed, but the redeploy did not start',
  'deployFixes.capability.redeployFallback': 'Redeploy to apply it.',
  'deployFixes.capability.toastAllowFailed': 'Could not allow {{capabilities}}',
  'deployFixes.capability.tryAgain': 'Try again.',
  'deployFixes.capability.notAllowedPrefix': 'The entrypoint needs',
  'deployFixes.capability.notAllowedSuffix': ', which no project can allow.',
  'deployFixes.capability.stepAllowing':
    'Allowing {{capabilities}} for this project…',
  'deployFixes.capability.stepRedeploying':
    'Starting a new deployment of the same source…',
  'deployFixes.capability.actionRedeploy': 'Redeploy',
  'deployFixes.capability.actionAllowAndRedeploy':
    'Allow {{capabilities}} for this project and redeploy',
  'deployFixes.capability.actionAllow':
    'Allow {{capabilities}} for this project',
  'deployFixes.capability.needsPrefix':
    'The image’s entrypoint needs the Linux capability',
  'deployFixes.capability.needsSuffixVerified':
    ', which Web.Casa removes from every container by default.',
  'deployFixes.capability.needsSuffixUnverified':
    ' (most likely; Web.Casa could not read the binary), which Web.Casa removes from every container by default.',
  'deployFixes.capability.askAdminPrefix':
    'Ask one to allow {{capabilities}} in',
  'deployFixes.capability.containerSecurityLink': 'Container security',
  'deployFixes.capability.orChangeImage': ', or change the image: {{imageFix}}',
  'deployFixes.capability.checkErrorPrefix':
    'Could not check whether you can change it. Allow {{capabilities}} in',
  'deployFixes.capability.checkErrorSuffix':
    'and redeploy, or change the image: {{imageFix}}',
  'deployFixes.capability.alreadyAllowedNote':
    '{{capabilities}} is allowed for this project now; the next deployment gets it.',
  'deployFixes.capability.dialogTitleRedeploy':
    'Allow {{capabilities}} and redeploy?',
  'deployFixes.capability.dialogTitleAllow': 'Allow {{capabilities}}?',
  'deployFixes.capability.dialogDescription':
    'Every container of this project gets {{capabilities}} back after Web.Casa drops all Linux capabilities, from this deployment on. All other capabilities stay dropped and no-new-privileges stays on.',
  'deployFixes.capability.tradeOffLabel': 'Trade-off: ',
  'deployFixes.capability.tradeOffBody':
    'a process in the container may listen on ports below 1024 inside its own network namespace. It cannot gain other capabilities or reach the host.',
  'deployFixes.capability.keepHardeningLabel': 'Keep full hardening instead: ',
  'deployFixes.capability.redeploySameSourceNote':
    'Web.Casa then redeploys the same source as this deployment.',
  'deployFixes.capability.acknowledgeLabel':
    'I understand this weakens this project’s container hardening.',
  'deployFixes.capability.cancel': 'Cancel',

  // RetainedFailedContainers
  'deployFixes.retained.loadErrorTitle':
    'Could not load retained deployment containers',
  'deployFixes.retained.loadErrorDescription':
    'The deployment failed, but its diagnostic container status could not be retrieved.',
  'deployFixes.retained.retry': 'Retry',
  'deployFixes.retained.title':
    'Failed deployment containers retained for debugging',
  'deployFixes.retained.description':
    'These containers are not receiving public traffic. Inspect their live logs before redeploying; the next successful deployment or service deletion removes them automatically.',
  'deployFixes.retained.serviceLabel': 'Service: {{name}}',
  'deployFixes.retained.hideLogs': 'Hide logs',
  'deployFixes.retained.showLogs': 'Show logs',
  'deployFixes.retained.openFullLogsAria': 'Open full logs for {{name}}',
  'deployFixes.retained.openFullLogsTitle': 'Open full log view',
  'deployFixes.retained.liveLogsAria': 'Live logs for {{name}}',

  // ComposeCheckAction
  'deployFixes.compose.errorTitle': 'Failed to run the Compose check',
  'deployFixes.compose.title': 'Compose configuration',
  'deployFixes.compose.descriptionPrefix':
    'Check this revision against the current override, security policy and environment variables without deploying. Shows the exact',
  'deployFixes.compose.descriptionSuffix': 'command and its output.',
  'deployFixes.compose.runButton': 'Run compose check',
  'deployFixes.compose.dialogTitle': 'Compose check',
  'deployFixes.compose.dialogDescription':
    'Deployment #{{id}}. Variable values are never shown.',

  // RootUserBadge
  'deployFixes.rootUser.badgeAria':
    'Runs as root: how to run as a non-root user',
  'deployFixes.rootUser.badge': 'Runs as root',
  'deployFixes.rootUser.popoverTitle': 'This image runs as root (uid 0)',
  'deployFixes.rootUser.declaredUser':
    'Its Dockerfile sets USER {{user}}, which is uid 0.',
  'deployFixes.rootUser.noUserDeclared':
    'Its Dockerfile sets no USER, so it runs as root.',
  'deployFixes.rootUser.addNonRootHint':
    'Add a non-root user to the Dockerfile and redeploy.',
  'deployFixes.rootUser.copySnippet': 'Copy the non-root USER lines',
  'deployFixes.rootUser.docsLink': 'How to run as a non-root user',

  // RollbackToLastSuccessful
  'deployFixes.rollback.button': 'Roll back to #{{id}} (last successful)',

  // Navigation shared components & hooks
  'navShared.more': 'More',
  'navShared.moreAria': 'More {{label}}',
  'navShared.add': 'Add',
  'navShared.addViewAria': 'Add a view',
  'navShared.notSetUpYet': 'Not set up yet',
  'navShared.domains': 'Domains',
  'navShared.serviceViewsAria': '{{slug}} views',
  'navShared.addHosting': 'Add hosting',
  'navShared.showAllViews': 'Show all views',
  'navShared.showAllViewsAria': '{{title}}. Show all views',
  'navShared.serviceViewMissing.analytics': 'No page view received yet.',
  'navShared.groupAreaServicesMetric': '{{using}} of {{asked}} services',
  'navShared.state.healthy': 'Healthy',
  'navShared.state.unhealthy': 'Unhealthy',
  'navShared.state.degraded': 'Degraded',
  'navShared.state.down': 'Down',
  'navShared.state.notDeployed': 'Not deployed',
  'navShared.state.running': 'Running',
  'navShared.state.failed': 'Failed',
  'navShared.state.starting': 'Starting',
  'navShared.state.stopped': 'Stopped',
  'navShared.state.active': 'Active',
  'navShared.state.renewalFailed': 'Renewal failed',
  'navShared.state.pending': 'Pending',
  'navShared.state.conflict': 'Conflict',
  'navShared.state.draining': 'Draining',
  'navShared.state.drained': 'Drained',
  'navShared.state.offline': 'Offline',
  'navShared.state.counted': '{{count}} {{label}}',
} as const
