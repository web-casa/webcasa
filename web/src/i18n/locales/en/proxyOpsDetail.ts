// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enProxyOpsDetail = {
  // Shared DateTimeRange control
  'dateTimeRange.custom': 'Custom',
  'dateTimeRange.allTime': 'All time',
  'dateTimeRange.groupAria': 'Date and time range',
  'dateTimeRange.selectedRange': 'Selected range: {{summary}}',
  'dateTimeRange.customAria': 'Custom time range',
  'dateTimeRange.presetOnlyTitle':
    'This data source supports preset ranges only',
  'dateTimeRange.title': 'Custom time range',
  'dateTimeRange.subtitle': '{{timezone}} · Up to {{maxDays}} days',
  'dateTimeRange.startLabel': 'Start date and time',
  'dateTimeRange.endLabel': 'End date and time',
  'dateTimeRange.cancel': 'Cancel',
  'dateTimeRange.apply': 'Apply range',
  'dateTimeRange.error.invalidStart':
    'Enter a valid start date and time in your timezone.',
  'dateTimeRange.error.invalidEnd':
    'Enter a valid end date and time in your timezone.',
  'dateTimeRange.error.endBeforeStart': 'End time must be after start time.',
  'dateTimeRange.error.maxDays':
    'Choose a time range of {{maxDays}} days or less.',

  // Shared RefreshButton control
  'refreshControl.label': 'Refresh',
  'refreshControl.failedTitle': "Couldn't refresh",
  'refreshControl.failedFallback':
    'The server did not answer. Check the connection and try again.',
  'refreshControl.updatedJustNow': 'Updated just now',
  'refreshControl.updatedMinutesAgo': 'Updated {{count}}m ago',
  'refreshControl.updatedHoursAgo': 'Updated {{count}}h ago',
  'refreshControl.updatedDaysAgo': 'Updated {{count}}d ago',

  // Node scope selector & reporting notices
  'nodeScope.controlPlane': 'Control plane',
  'nodeScope.allNodes': 'All nodes',
  'nodeScope.selectAria': 'Node',
  'nodeScope.subjectAll': 'all nodes',
  'nodeScope.subjectControlPlane': 'the control plane',
  'nodeScope.nodeFallback': 'node {{id}}',
  'nodeScope.reporting.tooOldTitle': 'Agent too old to report metrics',
  'nodeScope.reporting.tooOldDetail':
    'The agent on {{name}} predates worker metrics. Upgrade it and its proxy and host metrics appear here within one scrape interval.',
  'nodeScope.reporting.noMetricsTitle': 'No metrics arriving from {{name}}',
  'nodeScope.reporting.noMetricsFallbackDetail':
    'The control plane could not read this node’s metrics.',
  'nodeScope.reporting.clusterTooOldOne':
    '{{names}}: agent too old to report metrics — upgrade it to include it.',
  'nodeScope.reporting.clusterTooOldOther':
    '{{names}}: agent too old to report metrics — upgrade it to include them.',
  'nodeScope.reporting.clusterNotReporting':
    '{{names}}: not reporting right now.',
  'nodeScope.reporting.clusterExcludedTitle':
    '{{excluded}} of {{total}} nodes not included',
  'nodeScope.accessDenied.resource': 'Node metrics',
  'nodeScope.accessDenied.title': 'Forbidden',
  'nodeScope.accessDenied.detail':
    'Reading node metrics requires the settings:read permission, which your role does not include.',

  // Proxy metrics page
  'proxyMetrics.title': 'Proxy',
  'proxyMetrics.description':
    'Hot-path traffic and latency metrics for the Web.Casa proxy',
  'proxyMetrics.windowTooWide':
    'Custom range exceeds the {{maxDays}}-day maximum. Narrow the window, or request older data {{maxDays}} days at a time.',
  'proxyMetrics.windowTooWideFiltered':
    'Custom range exceeds the {{maxDays}}-day maximum for a service. Narrow the window, or request older data {{maxDays}} days at a time.',
  'proxyMetrics.empty.nodeMetrics':
    'No proxy metrics yet — data appears within a minute of traffic',
  'proxyMetrics.empty.filteredLogs':
    'No proxy logs for this selection in the window',
  'proxyMetrics.error.metricsUnavailable':
    'Metric collection is not enabled on this server.',
  'proxyMetrics.error.loadNodeMetrics': 'Failed to load proxy metrics',
  'proxyMetrics.error.loadLogStats': 'Failed to load proxy log statistics',
  'proxyMetrics.series.total': 'Total',
  'proxyMetrics.series.service': 'Service',
  'proxyMetrics.series.console': 'Console',
  'proxyMetrics.series.other': 'Other',
  'proxyMetrics.series.errorRate': 'Error rate',
  'proxyMetrics.series.totalAvg': 'Total avg',
  'proxyMetrics.series.backendAvg': 'Backend avg',
  'proxyMetrics.series.proxyAvg': 'Proxy avg',
  'proxyMetrics.series.sessionsClosed': 'Sessions closed',
  'proxyMetrics.series.meanLifetime': 'Mean lifetime',
  'proxyMetrics.series.systemWide': 'System-wide',
  'proxyMetrics.series.thisProcess': 'This process',
  'proxyMetrics.series.requests': 'Requests',
  'proxyMetrics.series.errors': 'Errors',
  'proxyMetrics.series.avg': 'avg',
  'proxyMetrics.series.requestBytes': 'Request bytes',
  'proxyMetrics.series.responseBytes': 'Response bytes',
  'proxyMetrics.panels.statusClass.title': 'Requests by status class',
  'proxyMetrics.panels.statusClass.description':
    'Requests per time bucket, split by response status class. Bucket width grows with the selected range, so a longer range shows larger counts',
  'proxyMetrics.panels.destination.title': 'Requests by destination',
  'proxyMetrics.panels.destination.description':
    'Requests per time bucket, split by destination: service routes, console fallback, or handled by the proxy itself',
  'proxyMetrics.panels.errorRate.title': 'Error rate',
  'proxyMetrics.panels.errorRate.description':
    'Percentage of requests answered with a 5xx status',
  'proxyMetrics.panels.latencyPercentiles.title': 'Latency percentiles',
  'proxyMetrics.panels.latencyPercentiles.description':
    'Request duration p50 / p95 / p99',
  'proxyMetrics.panels.backendLatency.title': 'Backend latency percentiles',
  'proxyMetrics.panels.backendLatency.description':
    'Upstream duration p50 / p95 / p99 (proxied requests only: connect + processing + TTFB). Includes WebSocket/SSE sessions, whose time-to-first-header is a real backend latency even though their total duration is not',
  'proxyMetrics.panels.latencyBreakdown.title': 'Latency breakdown',
  'proxyMetrics.panels.latencyBreakdown.description':
    'Mean request duration per interval, split into backend time and proxy overhead (proxied requests only for the split). Excludes WebSocket/SSE sessions, whose duration is a connection lifetime rather than a latency — see the streaming panel below',
  'proxyMetrics.panels.proxyOverhead.title': 'Proxy overhead percentiles',
  'proxyMetrics.panels.proxyOverhead.description':
    'Proxy self time p50 / p95 / p99. Read these alongside the mean above: a mean that moves while the percentiles stay flat is a handful of outlier requests, not a broad latency regression',
  'proxyMetrics.panels.streamingSessions.title': 'Streaming sessions',
  'proxyMetrics.panels.streamingSessions.description':
    'WebSocket tunnels and SSE streams that closed in each time bucket. These are held open deliberately — up to 1h idle for WebSockets — so activity here is expected and is not proxy latency',
  'proxyMetrics.panels.streamingLifetime.title': 'Streaming session lifetime',
  'proxyMetrics.panels.streamingLifetime.description':
    'Mean time a WebSocket/SSE session stayed open before closing',
  'proxyMetrics.panels.fdInUse.title': 'File descriptors in use',
  'proxyMetrics.panels.fdInUse.description':
    'How close the host is to running out of file descriptors — which is how it runs out of sockets. System-wide is against /proc/sys/fs/file-nr; process is the control plane’s webcasa binary against its own RLIMIT_NOFILE',
  'proxyMetrics.panels.fdOpen.title': 'Open file descriptors',
  'proxyMetrics.panels.fdOpen.description':
    'Absolute counts, for capacity planning. The process count is always reported; its percentage only exists when RLIMIT_NOFILE is finite',
  'proxyMetrics.filtered.requests.title': 'Requests',
  'proxyMetrics.filtered.requests.description':
    'Requests and errors (status ≥ 400) per interval, from proxy logs',
  'proxyMetrics.filtered.errorRate.description':
    'Errors (status ≥ 400) as a share of requests per interval',
  'proxyMetrics.filtered.latencyPercentiles.description':
    'Request duration p50 / p95 / p99, from proxy logs',
  'proxyMetrics.filtered.avgDuration.title': 'Average duration',
  'proxyMetrics.filtered.avgDuration.description':
    'Mean response time per interval, from proxy logs',
  'proxyMetrics.filtered.bandwidth.title': 'Bandwidth',
  'proxyMetrics.filtered.bandwidth.description':
    'Request and response bytes per interval',
  'proxyMetrics.stats.requestsPerSec': 'Requests/s',
  'proxyMetrics.stats.totalRequests': 'Total requests',
  'proxyMetrics.stats.errorRate': 'Error rate',
  'proxyMetrics.stats.clientAndServerErrorRate': '4xx+5xx rate',
  'proxyMetrics.stats.p95Latency': 'p95 latency',
  'proxyMetrics.stats.destSplit':
    '{{service}}% service · {{console}}% console · {{other}}% other',
  'proxyMetrics.filter.serviceAria': 'Filter by service',
  'proxyMetrics.filter.allEnvironments': 'All environments',
  'proxyMetrics.traffic.title': 'Traffic by service',
  'proxyMetrics.traffic.description':
    'Requests per service from proxy logs over the selected window',
  'proxyMetrics.traffic.loadError': 'Failed to load service traffic',
  'proxyMetrics.traffic.empty': 'No services yet',
  'proxyMetrics.traffic.columns.service': 'Service',
  'proxyMetrics.traffic.columns.requests': 'Requests',
  'proxyMetrics.traffic.columns.errors': 'Errors',
  'proxyMetrics.traffic.columns.errorRate': 'Error rate',
  'proxyMetrics.traffic.columns.avgLatency': 'Avg latency',
  'proxyMetrics.traffic.columns.status': 'Status',
  'proxyMetrics.traffic.status.healthy': 'healthy',
  'proxyMetrics.traffic.status.degraded': 'degraded',
  'proxyMetrics.traffic.status.down': 'down',
  'proxyMetrics.traffic.status.unknown': 'unknown',
  'proxyMetrics.traffic.previous': 'Previous',
  'proxyMetrics.traffic.next': 'Next',
  'proxyMetrics.traffic.pageOf': 'Page {{page}} of {{totalPages}}',
  'proxyMetrics.fdSection.title': 'Sockets & file descriptors',
  'proxyMetrics.fdSection.descriptionPrefix':
    'Sockets are file descriptors, so descriptor exhaustion is how the proxy stops accepting connections. Collected on Linux only. Web.Casa alerts on these automatically — ',
  'proxyMetrics.fdSection.linkText':
    'tune the thresholds in Monitoring settings',
  'proxyMetrics.fdSection.descriptionSuffix': '.',
  'proxyMetrics.fdSection.empty':
    'No file-descriptor samples in this window. These are read from /proc, so they are only collected when Web.Casa runs on Linux.',

  // Proxy log detail page & component
  'proxyLogDetail.breadcrumbRoot': 'Proxy logs',
  'proxyLogDetail.breadcrumbItem': 'Log {{id}}',
  'proxyLogDetail.pageTitle': 'Proxy Log {{id}}',
  'proxyLogDetail.invalidIdTitle': 'Invalid log ID',
  'proxyLogDetail.invalidIdDescription': 'Please provide a valid log ID',
  'proxyLogDetail.backToLogs': 'Back to proxy logs',
  'proxyLogDetail.title': 'Proxy log details',
  'proxyLogDetail.subtitle': 'Detailed information about proxy request {{id}}',
  'proxyLogDetail.resourceName': 'Proxy log',
  'proxyLogDetail.notFoundTitle': 'Proxy log not found',
  'proxyLogDetail.notFoundDescription':
    "The proxy log you're looking for doesn't exist or has been deleted.",
  'proxyLogDetail.routingStatus.routed': 'Routed',
  'proxyLogDetail.routingStatus.failed': 'Failed',
  'proxyLogDetail.routingStatus.notFound': 'Not Found',
  'proxyLogDetail.overview.title': 'Request overview',
  'proxyLogDetail.overview.requestId': 'Request ID: {{id}}',
  'proxyLogDetail.overview.timestamp': 'Timestamp',
  'proxyLogDetail.overview.responseTime': 'Response Time',
  'proxyLogDetail.overview.method': 'Method',
  'proxyLogDetail.overview.requestSource': 'Request Source',
  'proxyLogDetail.overview.url': 'URL',
  'proxyLogDetail.overview.referrer': 'Referrer',
  'proxyLogDetail.routing.title': 'Routing information',
  'proxyLogDetail.routing.serviceId': 'Service ID',
  'proxyLogDetail.routing.environmentId': 'Environment ID',
  'proxyLogDetail.routing.deploymentId': 'Deployment ID',
  'proxyLogDetail.routing.containerId': 'Container ID',
  'proxyLogDetail.routing.upstreamHost': 'Upstream Host',
  'proxyLogDetail.routing.cacheStatus': 'Cache Status',
  'proxyLogDetail.routing.systemRequest': 'System Request',
  'proxyLogDetail.performance.title': 'Size & performance',
  'proxyLogDetail.performance.requestSize': 'Request Size',
  'proxyLogDetail.performance.responseSize': 'Response Size',
  'proxyLogDetail.client.title': 'Client information',
  'proxyLogDetail.client.ipAddress': 'IP Address',
  'proxyLogDetail.client.geolocationAvailable': 'Geolocation available',
  'proxyLogDetail.client.device': 'Device',
  'proxyLogDetail.client.operatingSystem': 'Operating System',
  'proxyLogDetail.client.browser': 'Browser',
  'proxyLogDetail.client.botDetection': 'Bot Detection',
  'proxyLogDetail.client.detectedAsBot': 'Detected as Bot',
  'proxyLogDetail.client.userAgent': 'User Agent',
  'proxyLogDetail.device.mobile': 'Mobile',
  'proxyLogDetail.device.tablet': 'Tablet',
  'proxyLogDetail.device.desktop': 'Desktop',
  'proxyLogDetail.headers.title': 'Headers',
  'proxyLogDetail.headers.redactionNotice':
    'Credential headers (Cookie, Authorization, API keys) are redacted before storage and are never written to disk.',
  'proxyLogDetail.headers.requestHeaders': 'Request headers',
  'proxyLogDetail.headers.responseHeaders': 'Response headers',
  'proxyLogDetail.headers.notCaptured': 'Not captured for this request.',
  'proxyLogDetail.error.title': 'Error details',

  // IP geolocation detail page
  'ipGeoDetail.breadcrumb': 'IP geolocation',
  'ipGeoDetail.pageTitle': 'IP Geolocation',
  'ipGeoDetail.pageTitleWithIp': 'IP Geolocation - {{ip}}',
  'ipGeoDetail.unavailableTitle': 'IP geolocation unavailable',
  'ipGeoDetail.unavailableDescription':
    'Geolocation lookup is not enabled in this build.',
  'ipGeoDetail.unavailableDescriptionWithIp':
    'Geolocation lookup is not enabled in this build ({{ip}}).',
} as const
