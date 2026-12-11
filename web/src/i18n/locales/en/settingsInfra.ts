// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enSettingsInfra = {
  // ── Settings → DNS (DnsPage, dns/*, dns-observability) ────────────────────
  'settingsDns.title': 'DNS',
  'settingsDns.loadErrorTitle': 'Could not load the DNS resolvers',
  'settingsDns.resourceResolvers': 'DNS resolvers',
  'settingsDns.alertRouting': 'Where DNS alerts are sent',
  'settingsDns.summaryBadgeAria': '{{label}}: show {{node}}',
  'settingsDns.tabsAria': 'DNS views',
  'settingsDns.tab.overview': 'Overview',
  'settingsDns.tab.records': 'Records',
  'settingsDns.tab.queries': 'Queries',
  'settingsDns.tab.testShort': 'Test',
  'settingsDns.tab.testFull': 'Test resolution',
  'settingsDns.section.traffic': 'Traffic',
  'settingsDns.section.recentQueries': 'Recent queries',
  'settingsDns.section.recentQueriesAside':
    'Kept 24 hours · forwarded names are not logged',

  // dns-observability: validation & owner kinds
  'settingsDns.test.errNameRequired': 'Enter a name to resolve',
  'settingsDns.test.errNameMax': 'A DNS name is at most 253 characters',
  'settingsDns.test.errNameRegex':
    'Use letters, digits, hyphens, underscores and dots',
  'settingsDns.ownerKind.environment': 'Environments',
  'settingsDns.ownerKind.serviceMember': 'Database members',
  'settingsDns.ownerKind.serviceRole': 'Database roles',
  'settingsDns.ownerKind.deployment': 'Deployments',
  'settingsDns.ownerKind.node': 'Nodes',
  'settingsDns.ownerKind.static': 'Static',

  // dns-observability: health & facets
  'settingsDns.health.working': 'Working',
  'settingsDns.health.outOfDate': 'Out of date',
  'settingsDns.health.staleDefaultReason':
    'The records have not synced recently',
  'settingsDns.health.staleWhy':
    '{{node}} answers from an old copy of the records, so a service that is new or has moved may not resolve there.',
  'settingsDns.health.down': 'Down',
  'settingsDns.health.downDefaultReason': 'The resolver is not running',
  'settingsDns.health.downWhy':
    'Apps on {{node}} cannot look up *.temps.local names until its resolver runs again.',
  'settingsDns.health.agentTooOld': 'Agent too old',
  'settingsDns.health.agentTooOldWhy':
    'Lookups may still work, but this agent cannot report its queries and traffic.',
  'settingsDns.health.notReporting': 'Not reporting',
  'settingsDns.health.notReportingWhy':
    'Web.Casa cannot tell whether lookups work on {{node}} until its agent reports again.',
  'settingsDns.health.off': 'Off',
  'settingsDns.health.nodeUnavailable': 'Node unavailable',
  'settingsDns.health.notNeeded': 'Not needed',
  'settingsDns.health.notAvailableHere': 'Not available here',
  'settingsDns.health.unsupportedWhy':
    "Apps on {{node}} use Docker's own DNS, so they cannot reach other services by *.temps.local name.",
  'settingsDns.health.notWorking': 'Not working',
  'settingsDns.health.needsAttention': 'Needs attention',
  'settingsDns.health.noteOff': 'Cluster DNS is off',
  'settingsDns.health.noteNoLocalResolver': 'This control plane runs no apps',
  'settingsDns.health.noteUnsupported':
    'Cluster DNS cannot run where Docker runs on this node',
  'settingsDns.health.noteNodeInactive': 'The node is not active',

  // dns-observability: internal routing facet
  'settingsDns.routing.servedOnControlPlane': 'its app network gateway',
  'settingsDns.routing.servedOnWorker': 'its bridge address',
  'settingsDns.routing.serverControlPlane': 'the control plane',
  'settingsDns.routing.serverWorker': 'its agent',
  'settingsDns.routing.notChecked': 'Not checked',
  'settingsDns.routing.directOnPort80': 'Direct on port 80',
  'settingsDns.routing.noReasonReported': 'No reason reported',
  'settingsDns.routing.directWhy':
    'Calls to *.temps.local names work, but {{node}} redirects nothing: {{server}} serves them on {{address}} itself, so it holds port 80 of {{servedOn}}. Once the redirect can be installed, it moves to its own port and releases port 80.',
  'settingsDns.routing.redirected': 'Redirected',
  'settingsDns.routing.downWhyControlPlane':
    "The control plane's containers cannot call *.temps.local names: their names are withdrawn until its internal routing proxy can listen on {{address}}. The control plane keeps retrying, so this clears by itself once the cause is gone.",
  'settingsDns.routing.downWhyWorker':
    'Names resolve on {{node}}, but every HTTP call to them fails until its internal routing proxy can listen on {{address}}. The agent keeps retrying, so this clears by itself once the cause is gone.',
  'settingsDns.routing.notReported': 'Not reported',
  'settingsDns.routing.notReportedWhyControlPlane':
    'The control plane has not reported its internal routing yet.',
  'settingsDns.routing.notReportedWhyWorker':
    'Older agents, and a node with no overlay network yet, do not report internal routing.',

  // dns-observability: summary
  'settingsDns.summary.nodes.one': '{{count}} node',
  'settingsDns.summary.nodes.other': '{{count}} nodes',
  'settingsDns.summary.andMore': '{{shown}} and {{more}} more',
  'settingsDns.summary.offLabel': 'Cluster DNS is off',
  'settingsDns.summary.offDetail':
    'Apps cannot reach each other by *.temps.local name. Turn on cluster DNS below.',
  'settingsDns.summary.routingDown': 'Internal routing down on {{nodes}}',
  'settingsDns.summary.lookupsDown': 'Name lookups down on {{nodes}}',
  'settingsDns.summary.internalDnsDown':
    'Internal DNS not working on {{nodes}}',
  'settingsDns.summary.routingDownDetail':
    'Names resolve, but HTTP calls to *.temps.local names fail on {{names}}.',
  'settingsDns.summary.lookupsDownDetail':
    'Apps on {{names}} cannot reach other services by name.',
  'settingsDns.summary.notAvailableOn': 'Not available on {{nodes}}',
  'settingsDns.summary.notAvailableDetail':
    'Docker runs where Web.Casa cannot answer DNS on {{names}}, so apps there cannot reach other services by *.temps.local name.',
  'settingsDns.summary.redirectMissingOn':
    'Port-80 redirect missing on {{nodes}}',
  'settingsDns.summary.redirectMissingDetail':
    'Lookups and calls work, but the agent on {{names}} holds port 80 of its bridge address.',
  'settingsDns.summary.needsAttention.one': '{{nodes}} needs attention',
  'settingsDns.summary.needsAttention.other': '{{nodes}} need attention',
  'settingsDns.summary.mixedAttentionDetail':
    'Cluster DNS cannot run on {{unavailable}}; check {{other}}.',
  'settingsDns.summary.attentionDetail': 'Lookups work, but check {{names}}.',
  'settingsDns.summary.noAppsLabel': 'No node runs apps yet',
  'settingsDns.summary.noAppsDetail':
    'A resolver starts on each worker that runs apps.',
  'settingsDns.summary.workingAll': 'Working on all nodes',
  'settingsDns.summary.workingSome':
    'Working on {{working}} of {{total}} nodes',
  'settingsDns.summary.workingDetail':
    'Apps can reach each other by *.temps.local name.',

  // dns-observability: outcome meanings, age, attribution
  'settingsDns.outcome.found': 'Found',
  'settingsDns.outcome.nxdomain': 'No such name',
  'settingsDns.outcome.nodata':
    'The name exists, but has no {{recordType}} record',
  'settingsDns.outcome.servfail': 'The resolver failed to answer',
  'settingsDns.outcome.refused': 'The resolver refused to answer',
  'settingsDns.outcome.failed': 'The lookup failed',
  'settingsDns.age.never': 'Never',
  'settingsDns.age.secondsAgo': '{{count}} s ago',
  'settingsDns.age.minutesAgo': '{{count}} min ago',
  'settingsDns.age.hoursAgo': '{{count}} h ago',
  'settingsDns.age.daysAgo': '{{count}} d ago',
  'settingsDns.askedBy.database': 'database',

  // DnsOverview
  'settingsDns.overview.mainProxy': 'Main proxy',
  'settingsDns.overview.fedLocally': 'Fed locally',
  'settingsDns.overview.listensOn': 'Listens on',
  'settingsDns.overview.internalRoutingOn': 'Internal routing on',
  'settingsDns.overview.version': 'Version',
  'settingsDns.overview.recordsServed': 'Records served',
  'settingsDns.overview.lastRecordSync': 'Last record sync',
  'settingsDns.overview.failedSyncs.one':
    '{{sync}} · {{count}} failed sync in a row',
  'settingsDns.overview.failedSyncs.other':
    '{{sync}} · {{count}} failed syncs in a row',
  'settingsDns.overview.lastReport': 'Last report',
  'settingsDns.overview.droppedLogEntries': 'Log entries dropped under load',
  'settingsDns.overview.lastError': 'Last error',
  'settingsDns.overview.testFromNode': 'Test a name from {{node}}',
  'settingsDns.overview.queriesAndTraffic': 'Queries and traffic',
  'settingsDns.overview.hideDetailsAria': 'Hide details for {{node}}',
  'settingsDns.overview.showDetailsAria': 'Show details for {{node}}',
  'settingsDns.overview.nameLookups': 'Name lookups',
  'settingsDns.overview.internalRouting': 'Internal routing',
  'settingsDns.overview.why': 'Why?',
  'settingsDns.overview.showNode': 'Show {{node}}',
  'settingsDns.overview.openAlertsAria': 'Open alerts',
  'settingsDns.overview.alertItem': 'Alert: {{title}} · {{when}}',
  'settingsDns.overview.nodesHeading': 'Nodes',

  // DnsQueryLog
  'settingsDns.queryLog.forwardedNotLogged': 'Forwarded name (not logged)',
  'settingsDns.queryLog.colTime': 'Time',
  'settingsDns.queryLog.colName': 'Name',
  'settingsDns.queryLog.colResult': 'Result',
  'settingsDns.queryLog.colLatency': 'Latency',
  'settingsDns.queryLog.colAskedBy': 'Asked by',
  'settingsDns.queryLog.colNode': 'Node',
  'settingsDns.queryLog.loadErrorTitle': 'Could not load the DNS query log',
  'settingsDns.queryLog.resource': 'DNS query log',
  'settingsDns.queryLog.filterNameAria': 'Name contains',
  'settingsDns.queryLog.filterNamePlaceholder': 'Name contains…',
  'settingsDns.queryLog.filterNodeAria': 'Node',
  'settingsDns.queryLog.allNodes': 'All nodes',
  'settingsDns.queryLog.filterResultAria': 'Result',
  'settingsDns.queryLog.allResults': 'All results',
  'settingsDns.queryLog.filterZoneAria': 'Zone',
  'settingsDns.queryLog.zoneAll': 'Internal and forwarded',
  'settingsDns.queryLog.zoneInternal': '*.temps.local',
  'settingsDns.queryLog.zoneExternal': 'Forwarded',
  'settingsDns.queryLog.emptyFiltered': 'No queries match these filters',
  'settingsDns.queryLog.emptyTitle': 'No queries yet',
  'settingsDns.queryLog.emptyDesc':
    'Queries for *.temps.local names, and failed forwarded queries, appear here and are kept for {{hours}} hours.',
  'settingsDns.queryLog.emptyOffDesc':
    'Turn on cluster DNS in Overview, and the queries apps make for *.temps.local names appear here.',
  'settingsDns.queryLog.clearFilters': 'Clear filters',
  'settingsDns.queryLog.goToOverview': 'Go to Overview',
  'settingsDns.queryLog.tableAria': 'DNS queries',
  'settingsDns.queryLog.paginationAria': 'DNS query log pages',

  // DnsRecordsTable
  'settingsDns.records.copyName': 'Copy name',
  'settingsDns.records.colName': 'Name',
  'settingsDns.records.colTarget': 'Target',
  'settingsDns.records.colOwner': 'Owner',
  'settingsDns.records.colNode': 'Node',
  'settingsDns.records.colUpdated': 'Last updated',
  'settingsDns.records.colActions': 'Actions',
  'settingsDns.records.controlPlane': 'Control plane',
  'settingsDns.records.ownerNodeFallback': 'Node',
  'settingsDns.records.testAria': 'Test {{fqdn}}',
  'settingsDns.records.testButton': 'Test',
  'settingsDns.records.loadErrorTitle': 'Could not load the DNS records',
  'settingsDns.records.resource': 'DNS records',
  'settingsDns.records.searchAria': 'Search records',
  'settingsDns.records.searchPlaceholder': 'Search names…',
  'settingsDns.records.ownerAria': 'Owner',
  'settingsDns.records.allOwners': 'All owners',
  'settingsDns.records.nodeAria': 'Node',
  'settingsDns.records.allNodes': 'All nodes',
  'settingsDns.records.emptyFiltered': 'No records match these filters',
  'settingsDns.records.emptyTitle': 'No records yet',
  'settingsDns.records.emptyDesc':
    'A record appears for each environment, database and node once it is deployed, for example production.shop.temps.local.',
  'settingsDns.records.clearFilters': 'Clear filters',
  'settingsDns.records.tableAria': 'DNS records',
  'settingsDns.records.paginationAria': 'DNS record pages',

  // DnsTestResolution
  'settingsDns.test.resultAria': 'Result',
  'settingsDns.test.answeredInternalZone': ' · answered from the internal zone',
  'settingsDns.test.askedAs': ' · asked as {{caller}}',
  'settingsDns.test.answersAria': 'Answers',
  'settingsDns.test.colName': 'Name',
  'settingsDns.test.colType': 'Type',
  'settingsDns.test.colAnswer': 'Answer',
  'settingsDns.test.colTtl': 'TTL',
  'settingsDns.test.noRecords': 'No {{recordType}} records for {{name}}',
  'settingsDns.test.selectedProject': 'the selected project',
  'settingsDns.test.openInternalAccess': "Open {{project}}'s internal access",
  'settingsDns.test.accessAllowedTitle': 'Calls are allowed',
  'settingsDns.test.accessAllowedProjectDetail':
    '{{owner}} lets every environment of {{caller}} call this address.',
  'settingsDns.test.accessSomeEnvsTitle': 'Only some environments may call it',
  'settingsDns.test.accessSomeEnvsDetail':
    '{{owner}} lets only some environments of {{caller}} call this address. The others get 403.',
  'settingsDns.test.accessRefusedTitle': 'Calls get 403',
  'settingsDns.test.accessRefusedProjectDetail':
    'The name resolves, but {{owner}} belongs to another project. The internal proxy refuses {{caller}} until {{targetProject}} allows it under Internal access.',
  'settingsDns.test.accessAllowedSandboxDetail':
    '{{owner}} lets sandbox {{sandboxId}} call this address over plain http.',
  'settingsDns.test.accessRefusedSandboxDetail':
    'The internal proxy refuses sandbox {{sandboxId}} until {{targetProject}} adds it as a caller under Internal access.',
  'settingsDns.test.nodeOptionWithStatus': '{{node}} ({{status}})',
  'settingsDns.test.nodeOptionLookupsDown': '{{node}} (lookups down)',
  'settingsDns.test.fieldName': 'Name',
  'settingsDns.test.fieldType': 'Type',
  'settingsDns.test.fieldFromNode': 'From node',
  'settingsDns.test.fieldAsProject': 'As project',
  'settingsDns.test.projectAny': 'Any (node itself)',
  'settingsDns.test.fieldAsSandbox': 'As sandbox',
  'settingsDns.test.sandboxNone': 'None',
  'settingsDns.test.resolving': 'Resolving…',
  'settingsDns.test.resolve': 'Resolve',
  'settingsDns.test.errorTitle': 'Could not resolve the name',
  'settingsDns.test.errorFallback': 'The resolver did not answer.',

  // DnsTraffic
  'settingsDns.traffic.range1h': 'Last hour',
  'settingsDns.traffic.range6h': 'Last 6 hours',
  'settingsDns.traffic.range24h': 'Last 24 hours',
  'settingsDns.traffic.range7d': 'Last 7 days',
  'settingsDns.traffic.seriesQueries': 'Queries',
  'settingsDns.traffic.seriesServfail': 'SERVFAIL and errors',
  'settingsDns.traffic.loadErrorTitle': 'Could not load the DNS traffic',
  'settingsDns.traffic.resource': 'DNS traffic',
  'settingsDns.traffic.nodeAria': 'Node',
  'settingsDns.traffic.rangeAria': 'Range',
  'settingsDns.traffic.statInternal': 'Internal queries',
  'settingsDns.traffic.statFailureRate': 'Failure rate',
  'settingsDns.traffic.statNxdomainRate': 'NXDOMAIN rate',
  'settingsDns.traffic.statForwarded': 'Forwarded queries',
  'settingsDns.traffic.chartByOutcome': 'Internal queries by outcome',
  'settingsDns.traffic.chartNxdomainRate': 'NXDOMAIN rate',
  'settingsDns.traffic.emptyRange': 'No queries in this range',

  // ── Cluster DNS Card & Coverage ───────────────────────────────────────────
  'settingsClusterDns.title': 'Cluster DNS',
  'settingsClusterDns.experimental': '(experimental)',
  'settingsClusterDns.loadErrorTitle': 'Failed to load settings',
  'settingsClusterDns.loadErrorDesc':
    'The server returned an error. Check console logs or contact your administrator.',
  'settingsClusterDns.toastEnabled': 'Cluster DNS enabled',
  'settingsClusterDns.toastDisabled': 'Cluster DNS disabled',
  'settingsClusterDns.descriptionPrefix':
    'Lets applications reach other services by their ',
  'settingsClusterDns.descriptionMiddle':
    ' names, on any node — for example a managed Postgres cluster at ',
  'settingsClusterDns.descriptionSuffix': ', wherever its members run.',
  'settingsClusterDns.warningTitle': 'Cluster-wide setting',
  'settingsClusterDns.warningDesc':
    'Incorrect DNS configuration can break service discovery across the cluster. Verify node and application health before and after changing it.',
  'settingsClusterDns.enableLabel': 'Enable cluster DNS',
  'settingsClusterDns.enableHelp':
    'Starts the resolver on every node and makes it the first nameserver of each application container created from now on. No restart is needed. Running applications keep their nameservers until redeployed; databases do not need it. Turned on automatically when the first worker joins, unless you have already chosen here.',
  'settingsClusterDns.redeployErrorTitle': 'Failed to start the redeploy',
  'settingsClusterDns.redeploySkipped':
    '{{name}} was not redeployed: {{reason}}',
  'settingsClusterDns.redeployStarted': 'Redeploying {{name}}',
  'settingsClusterDns.runningOn': 'Running on {{hosts}}',
  'settingsClusterDns.redeployButton': 'Redeploy',
  'settingsClusterDns.coverageLoadError':
    'Could not check which applications use the resolver.',
  'settingsClusterDns.coverageHeading': 'Applications without the resolver',
  'settingsClusterDns.coverageAllOkPrefix':
    'Every running application can resolve ',
  'settingsClusterDns.coverageAllOkSuffix': ' names.',
  'settingsClusterDns.coverageStalePrefix':
    'These were started before Cluster DNS was on, and a container keeps the nameservers it was created with. They cannot resolve ',
  'settingsClusterDns.coverageStaleSuffix': ' names until redeployed.',
  'settingsClusterDns.staleAlertTitle': 'Redeploy to reach services by name',
  'settingsClusterDns.redeployEnv': 'Redeploy {{environment}}',
  'settingsClusterDns.settingsLink': 'Cluster DNS settings',
  'settingsClusterDns.hosts.controlPlane': 'the control plane',
  'settingsClusterDns.hosts.unknown': 'an unknown host',
  'settingsClusterDns.hosts.comma': ', ',
  'settingsClusterDns.hosts.listJoin': '{{items}} and {{last}}',
  'settingsClusterDns.staleBanner.single':
    "The {{environment}} environment was started before Cluster DNS was on, so it cannot reach other services by their *.temps.local names, such as a database's internal hostname. Redeploy it to fix this.",
  'settingsClusterDns.staleBanner.multiple':
    "The {{environments}} environments were started before Cluster DNS was on, so they cannot reach other services by their *.temps.local names, such as a database's internal hostname. Redeploy them to fix this.",

  // ── Settings → Docker registry ────────────────────────────────────────────
  'settingsRegistry.title': 'Docker registry',
  'settingsRegistry.savedToast': 'Docker registry settings saved',
  'settingsRegistry.cardTitle': 'Docker registry configuration',
  'settingsRegistry.cardDesc':
    'Configure an external Docker registry for deployments',
  'settingsRegistry.enableLabel': 'Enable external registry',
  'settingsRegistry.enableDesc':
    'Use a custom Docker registry instead of Docker Hub',
  'settingsRegistry.accessibilityNotice':
    'Ensure your registry URL is accessible from the deployment environment. Credentials are stored securely and never exposed in API responses.',
  'settingsRegistry.urlLabel': 'Registry URL',
  'settingsRegistry.urlHelp':
    'Full URL to the Docker registry (e.g., https://registry.example.com or https://private.azurecr.io)',
  'settingsRegistry.usernameLabel': 'Username',
  'settingsRegistry.usernamePlaceholder': 'your-username',
  'settingsRegistry.usernameHelp': 'Registry authentication username',
  'settingsRegistry.passwordLabel': 'Password / Token',
  'settingsRegistry.passwordHelp':
    "Registry password or API token. If masked (shown as ••••••••), it's already saved.",
  'settingsRegistry.tlsVerifyLabel': 'Verify TLS certificate',
  'settingsRegistry.tlsVerifyDesc':
    'Validate registry TLS certificate (recommended for production)',
  'settingsRegistry.tlsDisabledWarning':
    '⚠️ TLS verification is disabled. This should only be used for testing or self-signed certificates in development.',
  'settingsRegistry.caCertLabel': 'CA Certificate (Optional)',
  'settingsRegistry.caCertHelp':
    'PEM-encoded CA certificate for self-signed or private registries. Include the BEGIN/END CERTIFICATE lines.',
  'settingsRegistry.tipsTitle': 'Usage Tips:',
  'settingsRegistry.tipDockerHubTitle': 'Docker Hub:',
  'settingsRegistry.tipDockerHubBody':
    'Leave URL empty or use https://docker.io',
  'settingsRegistry.tipPrivateTitle': 'Private Registry:',
  'settingsRegistry.tipPrivateBody':
    'Use full URL (e.g., https://registry.mycompany.com)',
  'settingsRegistry.tipSelfSignedTitle': 'Self-signed:',
  'settingsRegistry.tipSelfSignedBody':
    'Provide CA certificate and optionally disable TLS verification for testing',
  'settingsRegistry.tipAcrTitle': 'Azure Container Registry:',
  'settingsRegistry.tipAcrBody':
    'Use https://[name].azurecr.io with service principal credentials',
  'settingsRegistry.tipEcrTitle': 'Amazon ECR:',
  'settingsRegistry.tipEcrBody':
    'Use registry URL like https://[account-id].dkr.ecr.[region].amazonaws.com with AWS credentials',
  'settingsRegistry.disabledNotice':
    'External Docker registry is currently disabled. Enable it to use a custom registry for deployments.',
  'settingsRegistry.mirror.title': 'Registry Mirror / Prefix',
  'settingsRegistry.mirror.descPrefix':
    "Route base images Web.Casa builds against (autopack's ",
  'settingsRegistry.mirror.descSuffix':
    ' and similar) through an internal registry that rewrites Docker Hub references, instead of pulling anonymously from docker.io.',
  'settingsRegistry.mirror.prefixLabel': 'Prefix',
  'settingsRegistry.mirror.exampleMiddle': ' becomes ',
  'settingsRegistry.mirror.exampleSuffix':
    '. Leave empty to pull anonymously from docker.io (the default).',
  'settingsRegistry.mirror.infoBeforeStrong':
    'Most operators do not need this: if your internal registry can act as a Docker ',
  'settingsRegistry.mirror.infoStrong': 'pull-through cache',
  'settingsRegistry.mirror.infoAfterStrong':
    ' (mirror protocol), configure it directly on the Docker daemon instead (',
  'settingsRegistry.mirror.infoIn': ' in ',
  'settingsRegistry.mirror.infoBeforeLink':
    ') — no Web.Casa setting required, and it also covers images Web.Casa does not generate. Use the prefix above only when your registry is a path-prefixing reverse proxy that cannot do that. See ',
  'settingsRegistry.mirror.infoLink': 'Configure a Docker registry mirror',
  'settingsRegistry.mirror.infoAfterLink': ' for both options.',

  // ── Settings → Disk monitoring ────────────────────────────────────────────
  'settingsDisk.title': 'Disk monitoring',
  'settingsDisk.savedToast': 'Disk monitoring settings saved',
  'settingsDisk.cardTitle': 'Disk space alerts',
  'settingsDisk.cardDesc': 'Configure alerts for low disk space on your server',
  'settingsDisk.enableLabel': 'Enable disk space alerts',
  'settingsDisk.enableDesc':
    'Receive notifications when disk usage exceeds the threshold',
  'settingsDisk.thresholdLabel': 'Alert threshold',
  'settingsDisk.thresholdAria': 'Disk space alert threshold percentage',
  'settingsDisk.thresholdHelp':
    'Alert when disk usage reaches this percentage. Recommended: 80%',
  'settingsDisk.thresholdWarning':
    'Setting a high threshold (90%+) may not give you enough time to free up space before issues occur.',
  'settingsDisk.intervalLabel': 'Check interval',
  'settingsDisk.intervalPlaceholder': 'Select interval',
  'settingsDisk.intervalHelp': 'How often to check disk space usage',
  'settingsDisk.interval.60': '1 minute',
  'settingsDisk.interval.300': '5 minutes',
  'settingsDisk.interval.600': '10 minutes',
  'settingsDisk.interval.1800': '30 minutes',
  'settingsDisk.interval.3600': '1 hour',
  'settingsDisk.monitorPathLabel': 'Monitor Path (Optional)',
  'settingsDisk.monitorPathPlaceholder': 'Leave empty to monitor all disks',
  'settingsDisk.monitorPathHelp':
    'Restrict monitoring to the disk backing a specific path, or leave empty to monitor all mounted disks (recommended)',

  // ── Settings → Metrics monitoring & Analytics retention ───────────────────
  'settingsMonitoring.title': 'Metrics monitoring',
  'settingsMonitoring.savedToast': 'Monitoring settings saved',
  'settingsMonitoring.geoKeyRemovedToast':
    'MaxMind license key removed; refreshes now use the bundled database',
  'settingsMonitoring.unit.hours': 'hours',
  'settingsMonitoring.unit.days': 'days',
  'settingsMonitoring.unit.years': 'years',
  'settingsMonitoring.unit.MiB': 'MiB',
  'settingsMonitoring.unit.linesPerSec': 'lines/s',
  'settingsMonitoring.unit.kibPerSec': 'KiB/s',

  // Geo status helpers
  'settingsMonitoring.geo.sourceMaxmind': 'MaxMind (license key)',
  'settingsMonitoring.geo.sourceBundled': 'the bundled repository copy',
  'settingsMonitoring.geo.sourceUnknown': 'an unknown source',
  'settingsMonitoring.geo.unavailableHeadline':
    'Geolocation status unavailable',
  'settingsMonitoring.geo.unavailableDetail':
    'This server did not report geolocation state. Restart it, or check the server logs.',
  'settingsMonitoring.geo.neverRunHeadline': 'No refresh has run yet',
  'settingsMonitoring.geo.neverRunDetail':
    'The scheduled job checks every {{hours}} hours. Until then, lookups use whatever database is on disk.',
  'settingsMonitoring.geo.lastUpdated': 'last updated {{date}}',
  'settingsMonitoring.geo.neverUpdated': 'never updated by this instance',
  'settingsMonitoring.geo.skippedHeadline':
    'Automatic refreshes are not running',
  'settingsMonitoring.geo.skippedDetail':
    'No MaxMind license key is configured, so the scheduled check (every {{hours}} hours) downloads nothing — lookups keep using the database already on disk ({{refreshed}}). Add a license key below to enable refreshes.',
  'settingsMonitoring.geo.errorHeadline': 'Last refresh check failed',
  'settingsMonitoring.geo.downloadedHeadline':
    'Database downloaded from {{source}}',
  'settingsMonitoring.geo.checkedDetail':
    'Checked {{checkedAt}}, {{refreshed}}. Refreshing every {{hours}} hours; stored lookups expire after {{days}} days.',

  // Metrics collection section
  'settingsMonitoring.collection.title': 'Metrics collection',
  'settingsMonitoring.collection.desc':
    'Collect resource and performance metrics from databases, containers, and nodes for alerting and dashboards. Enable monitoring per service from its detail page — these settings tune how the collected data is sampled and retained.',
  'settingsMonitoring.collection.backendTitle': 'Storage backend',
  'settingsMonitoring.collection.backendDescBeforeEm':
    'ClickHouse is used only when this setting selects it ',
  'settingsMonitoring.collection.backendDescEm': 'and',
  'settingsMonitoring.collection.backendDescBetween': ' the ',
  'settingsMonitoring.collection.backendDescAfter':
    ' env vars are set on the server; otherwise metrics fall back to TimescaleDB. Changing the backend takes effect after the server restarts.',
  'settingsMonitoring.collection.activeBadge': 'Active: {{store}}',
  'settingsMonitoring.collection.mismatchTitle':
    'Configured backend is not active',
  'settingsMonitoring.collection.mismatchPart1': 'The metrics store is set to ',
  'settingsMonitoring.collection.mismatchPart2': ", but the server's ",
  'settingsMonitoring.collection.mismatchPart3':
    ' environment variables are not fully configured, so metrics are being written to ',
  'settingsMonitoring.collection.mismatchPart4':
    '. Set the ClickHouse env vars on the control plane and restart, or switch the store back to TimescaleDB to clear this warning.',

  // Telemetry compression section
  'settingsMonitoring.compression.title': 'Telemetry compression',
  'settingsMonitoring.compression.desc':
    'Reduce storage used by immutable proxy request logs and OpenTelemetry spans after their active ingest window closes.',
  'settingsMonitoring.compression.badgeClickhouse': 'ClickHouse · automatic',
  'settingsMonitoring.compression.badgeTimescale': 'TimescaleDB · scheduled',
  'settingsMonitoring.compression.autoTitle':
    'Compression is managed automatically',
  'settingsMonitoring.compression.autoDesc':
    'ClickHouse compresses data parts as they are written and merged using column-specific Delta, Gorilla, and ZSTD codecs. There is no age-based compression delay to tune.',
  'settingsMonitoring.compression.proxyLabel': 'Proxy logs delay',
  'settingsMonitoring.compression.proxyHelp':
    'Compresses closed proxy-log chunks once their newest row is this old. It does not delete logs. Default 24 hours; maximum 30 days.',
  'settingsMonitoring.compression.spansLabel': 'OTel spans delay',
  'settingsMonitoring.compression.spansHelp':
    'Compresses closed span chunks once their newest row is this old. It does not delete traces. Default 24 hours; maximum 90 days.',
  'settingsMonitoring.compression.errRequired': 'Enter a compression delay',
  'settingsMonitoring.compression.errMin1Hour': 'Min 1 hour',
  'settingsMonitoring.compression.errMax720Hours': 'Max 720 hours',
  'settingsMonitoring.compression.errMax2160Hours': 'Max 2160 hours',
  'settingsMonitoring.compression.footerNote':
    'Set the delay beyond your normal late-arrival window. Lower values reclaim disk sooner; higher values keep more recent chunks in row storage for operational queries.',

  // Scrape interval section
  'settingsMonitoring.scrape.title': 'Scrape interval',
  'settingsMonitoring.scrape.desc':
    'How often the MetricsScraper collects data from all sources. Lower values give higher resolution but increase storage usage.',
  'settingsMonitoring.scrape.intervalLabel': 'Interval',
  'settingsMonitoring.scrape.opt15': '15 seconds',
  'settingsMonitoring.scrape.opt30': '30 seconds (default)',
  'settingsMonitoring.scrape.opt60': '60 seconds',
  'settingsMonitoring.scrape.help':
    'Controls how often Web.Casa samples CPU, memory, database, container, and node metrics. Shorter intervals show finer detail but create more raw metric rows.',

  // Data retention section
  'settingsMonitoring.retention.title': 'Data retention',
  'settingsMonitoring.retention.desc':
    'Control how long resource metrics, proxy request logs, traces, OpenTelemetry logs, and OpenTelemetry metrics remain available.',
  'settingsMonitoring.retention.allTelemetry': 'All telemetry',
  'settingsMonitoring.retention.warningTitle':
    'Retention permanently deletes old data',
  'settingsMonitoring.retention.warningDesc':
    'Each value is an independent policy for one table or resolution tier. Shortening a window makes data beyond that age eligible for deletion on the next background policy run. Compression is different: it reduces storage without deleting rows.',
  'settingsMonitoring.retention.resourceTitle': 'Resource metrics',
  'settingsMonitoring.retention.resourceDesc':
    'Samples and rollups used by service and node dashboards.',
  'settingsMonitoring.retention.clickhouseTtlTitle':
    'ClickHouse retention is managed by table TTL',
  'settingsMonitoring.retention.clickhouseTtlDesc':
    'Resource metric rows are retained for 90 days, with rollups calculated at query time. Rows older than 90 days are permanently deleted.',
  'settingsMonitoring.retention.rawLabel': 'Raw data (days)',
  'settingsMonitoring.retention.rawDesc':
    'Stores every original sample at the selected scrape interval for detailed recent charts and precise incident investigation.',
  'settingsMonitoring.retention.rawHelp':
    'Raw samples older than this are permanently deleted. Hourly and daily summaries remain. Range 1–30 days; default 7.',
  'settingsMonitoring.retention.hourlyLabel': 'Hourly rollup (days)',
  'settingsMonitoring.retention.hourlyDesc':
    'Creates an hourly aggregate for each metric to preserve medium-term trends after individual raw samples are deleted.',
  'settingsMonitoring.retention.hourlyHelp':
    'Hourly aggregates older than this are permanently deleted. Daily summaries remain. Range 7–365 days; default 90.',
  'settingsMonitoring.retention.dailyLabel': 'Daily rollup (years)',
  'settingsMonitoring.retention.dailyDesc':
    'Creates a daily aggregate for each metric for capacity planning, seasonality, and long-term historical trends.',
  'settingsMonitoring.retention.dailyHelp':
    'Daily aggregates older than this are permanently deleted. This is the longest-lived metrics tier. Range 1–10 years; default 2.',
  'settingsMonitoring.retention.errMin1Day': 'Min 1 day',
  'settingsMonitoring.retention.errMax30Days': 'Max 30 days',
  'settingsMonitoring.retention.errMin7Days': 'Min 7 days',
  'settingsMonitoring.retention.errMax365Days': 'Max 365 days',
  'settingsMonitoring.retention.errMin1Year': 'Min 1 year',
  'settingsMonitoring.retention.errMax10Years': 'Max 10 years',
  'settingsMonitoring.retention.errMax3650Days': 'Max 3650 days',
  'settingsMonitoring.retention.estimateIngestTitle': 'Estimated metric ingest',
  'settingsMonitoring.retention.estimateStorageTitle':
    'Estimated metric storage',
  'settingsMonitoring.retention.estimateUnavailable':
    'The estimate is unavailable because the monitored service count could not be loaded.',
  'settingsMonitoring.retention.estimatePrefix': 'Approximately ',
  'settingsMonitoring.retention.estimateMbPerDay': '{{mb}} MB/day',
  'settingsMonitoring.retention.estimateBody.one':
    ' of raw metric data based on {{count}} monitored service, {{metrics}} metrics each, scraped every {{interval}}s. ',
  'settingsMonitoring.retention.estimateBody.other':
    ' of raw metric data based on {{count}} monitored services, {{metrics}} metrics each, scraped every {{interval}}s. ',
  'settingsMonitoring.retention.estimateClickhouseSuffix':
    'This is ingest volume before ClickHouse compression; actual disk usage depends on codecs and data cardinality.',
  'settingsMonitoring.retention.estimateTimescaleSuffix':
    'Hourly/daily rollups add roughly 5% overhead.',

  // Logs and traces subsection
  'settingsMonitoring.logsTraces.title': 'Logs and traces',
  'settingsMonitoring.logsTraces.desc':
    'Each signal has its own table and retention window, so high-volume request logs can be deleted sooner than traces or application telemetry. The active storage backend permanently deletes expired rows in the background.',
  'settingsMonitoring.logsTraces.chAlertTitle':
    'ClickHouse applies changes to new data',
  'settingsMonitoring.logsTraces.chAlertDesc':
    'Proxy logs, spans and metric points are stored in ClickHouse, where each row keeps the retention window in effect when it was received. A new value applies to data received after you save it; rows already stored expire on their original schedule.',
  'settingsMonitoring.logsTraces.proxyLabel': 'Proxy request logs',
  'settingsMonitoring.logsTraces.proxyDesc':
    'Stores a separate log entry for every HTTP request handled by the proxy. Use these entries to investigate traffic, status codes, and slow requests.',
  'settingsMonitoring.logsTraces.proxyHelp':
    'Proxy log entries older than this are permanently deleted. Range 1–3650 days; default 30.',
  'settingsMonitoring.logsTraces.spansLabel': 'OTel spans / traces',
  'settingsMonitoring.logsTraces.spansDesc':
    'Stores every received OTel span used to reconstruct trace waterfalls, follow requests across services, and inspect timings, errors, events, and attributes.',
  'settingsMonitoring.logsTraces.spansHelp':
    'Spans older than this are permanently deleted and disappear from trace search and detail views. Range 1–3650 days; default 90.',
  'settingsMonitoring.logsTraces.otelLogsLabel': 'OTel log records',
  'settingsMonitoring.logsTraces.otelLogsDesc':
    'Stores every structured log received over OTLP, including severity, body, attributes, and trace correlation. This does not control Docker container log files.',
  'settingsMonitoring.logsTraces.otelLogsHelp':
    'OTel log records older than this are permanently deleted. Range 1–3650 days; default 90.',
  'settingsMonitoring.logsTraces.containerLogsLabel': 'Container logs',
  'settingsMonitoring.logsTraces.containerLogsDesc':
    'Stdout/stderr collected from deployment and database containers: chunk files on disk or object storage and their catalog rows in embedded Turso.',
  'settingsMonitoring.logsTraces.containerLogsHelp':
    'Chunks older than this are tombstoned hourly and their files removed after a one-hour grace period. Range 1–3650 days; default 30.',
  'settingsMonitoring.logsTraces.cacheLabel': 'Container log read cache',
  'settingsMonitoring.logsTraces.cacheDesc':
    'Disk kept under the data directory for recently read chunk blocks, block indexes and bloom filters, so searches over object storage do not re-download them.',
  'settingsMonitoring.logsTraces.cacheHelp':
    'Applied within a minute of saving; shrinking evicts immediately. Range 64 MiB–1 TiB; default 2048.',
  'settingsMonitoring.logsTraces.cacheErrMin': 'Min 64 MiB',
  'settingsMonitoring.logsTraces.cacheErrMax': 'Max 1 TiB',
  'settingsMonitoring.logsTraces.headBufferLabel': 'Container log head buffer',
  'settingsMonitoring.logsTraces.perContainerBadge': 'per container',
  'settingsMonitoring.logsTraces.headBufferDesc':
    'Unsealed log lines held in memory (and the write-ahead log) per container before they are sealed into a chunk. Larger buffers mean fewer, bigger chunks; smaller ones bound memory.',
  'settingsMonitoring.logsTraces.headBufferHelp':
    'Applied to newly collected lines within a minute of saving. Range 1–256 MiB; default 8.',
  'settingsMonitoring.logsTraces.headBufferErrMin': 'Min 1 MiB',
  'settingsMonitoring.logsTraces.headBufferErrMax': 'Max 256 MiB',
  'settingsMonitoring.logsTraces.ingestBudgetLabel':
    'Container log ingestion budget',
  'settingsMonitoring.logsTraces.ingestBudgetDesc':
    "The most each container may store. Lines over it are dropped, a notice is written into that container's log, and it is listed as throttled on the Logs page. Up to 10 seconds of budget may arrive at once, so short bursts pass intact.",
  'settingsMonitoring.logsTraces.ingestBudgetKibAria':
    'Container log ingestion budget in KiB per second',
  'settingsMonitoring.logsTraces.ingestBudgetHelp':
    'Applied to running containers within a minute of saving. 0 disables that limit; defaults 250 lines/s and 256 KiB/s. A project or managed service can override it in its own settings.',
  'settingsMonitoring.logsTraces.ingestErrMin0': 'Min 0 (no limit)',
  'settingsMonitoring.logsTraces.ingestErrMaxLines': 'Max 1,000,000',
  'settingsMonitoring.logsTraces.ingestErrMaxKib': 'Max 1 GiB/s',
  'settingsMonitoring.logsTraces.otelMetricsLabel': 'OTel metric points',
  'settingsMonitoring.logsTraces.otelMetricsDesc':
    'Stores application metric points sent by OpenTelemetry SDKs and collectors. These are separate from the Web.Casa-scraped resource metrics configured above.',
  'settingsMonitoring.logsTraces.otelMetricsHelp':
    'OTel metric points older than this are permanently deleted. Range 1–3650 days; default 90.',

  // Analytics data retention section & analytics-retention.ts
  'settingsMonitoring.analytics.title': 'Analytics data retention',
  'settingsMonitoring.analytics.desc':
    'Control how long page views, error events, visitors and stored IP addresses are kept. Policies are reconciled hourly; databases and background cleanup remove expired data asynchronously.',
  'settingsMonitoring.analytics.keepPlaceholder': 'Keep',
  'settingsMonitoring.analytics.optionalRangeHelp':
    'Leave empty to keep this data. Range 1–3650 days.',
  'settingsMonitoring.analytics.requiredRangeHelp': 'Range 1–3650 days.',
  'settingsMonitoring.analytics.defaultKeep': 'Default: keep.',
  'settingsMonitoring.analytics.defaultDays': 'Default: {{days}} days.',
  'settingsMonitoring.analytics.footerNote':
    'Shortening a window permanently deletes data beyond that age. Leave an optional window empty to keep that data indefinitely. A stored IP address is only deleted once nothing refers to it and it has not been looked up for the whole window; one that is still in use is kept however long that takes.',
  'settingsMonitoring.analytics.eventsLabel': 'Page views and events',
  'settingsMonitoring.analytics.eventsDesc':
    'Raw page views and custom events, including their location and IP address reference. Defaults to 365 days; adjust this window to suit your needs. Applies to both PostgreSQL and ClickHouse. Policies are reconciled hourly; ClickHouse removes expired rows during asynchronous background merges, so deletion can lag the selected window.',
  'settingsMonitoring.analytics.errorEventsLabel': 'Error events',
  'settingsMonitoring.analytics.errorEventsDesc':
    'Individual error occurrences. Error groups and their counters are kept.',
  'settingsMonitoring.analytics.visitorsLabel': 'Visitors',
  'settingsMonitoring.analytics.visitorsDesc':
    'Visitors not seen for this long and their session replays are deleted automatically. With ClickHouse enabled, their events are removed from both databases; a ClickHouse failure leaves the visitor for retry. With PostgreSQL only, events are detached and kept until their own expiry. Error events and request logs keep their own retention; this is not erasure of all visitor data. There is no manual visitor-delete action.',
  'settingsMonitoring.analytics.ipLabel': 'Stored IP addresses',
  'settingsMonitoring.analytics.ipDesc':
    'A stored address is deleted once no event, visitor, log or audit entry uses it any more and it has not been looked up for this long. It is never deleted sooner than the proxy log retention, because request logs kept outside PostgreSQL still point at it.',
  'settingsMonitoring.analytics.errRequired': 'A retention window is required',
  'settingsMonitoring.analytics.errRange':
    'Must be a whole number of days from 1 to 3650',

  // Geolocation database section
  'settingsMonitoring.geo.sectionTitle': 'Geolocation database',
  'settingsMonitoring.geo.sectionDesc':
    'Keep the MaxMind GeoLite2 city database current. With a free MaxMind license key Web.Casa downloads the latest build itself; without one it falls back to the copy shipped with the repository, which is only as current as the release.',
  'settingsMonitoring.geo.lastRefreshFailedTitle': 'Last refresh failed',
  'settingsMonitoring.geo.noReasonRecorded':
    'No reason was recorded. Check the server logs.',
  'settingsMonitoring.geo.previousDbStillUsed':
    'The previously downloaded database is still being used for lookups.',
  'settingsMonitoring.geo.licenseKeyLabel': 'MaxMind license key',
  'settingsMonitoring.geo.licenseKeyHelpPrefix': 'Create one free at ',
  'settingsMonitoring.geo.licenseKeyHelpSuffix':
    '. Stored encrypted; it is never shown again after saving.',
  'settingsMonitoring.geo.licenseKeySavedPlaceholder':
    'Leave blank to keep current',
  'settingsMonitoring.geo.licenseKeyEmptyPlaceholder':
    'No key configured — downloads use the bundled database',
  'settingsMonitoring.geo.removingKey': 'Removing...',
  'settingsMonitoring.geo.removeKey': 'Remove stored key',
  'settingsMonitoring.geo.refreshIntervalLabel': 'Refresh interval',
  'settingsMonitoring.geo.refreshIntervalDesc':
    'How often the scheduled job re-downloads the database. MaxMind publishes GeoLite2 twice a week.',
  'settingsMonitoring.geo.refreshIntervalHelp':
    'Leave empty for the default of 24 hours. Range 1–8760.',
  'settingsMonitoring.geo.refreshIntervalErr':
    'Must be 1–8760 hours, or empty for the default',
  'settingsMonitoring.geo.staleLookupLabel': 'Stored lookup lifetime',
  'settingsMonitoring.geo.staleLookupDesc':
    'A stored IP → location row older than this is re-resolved on its next lookup, so an IP reassigned to another city stops reporting the old one.',
  'settingsMonitoring.geo.staleLookupHelp':
    'Leave empty for the default of 30 days. Range 1–3650.',
  'settingsMonitoring.geo.staleLookupErr':
    'Must be 1–3650 days, or empty for the default',

  // ── Settings → MCP Server ─────────────────────────────────────────────────
  'settingsMcp.title': 'MCP server',
  'settingsMcp.description':
    'Lets AI clients (Claude Code, Claude Desktop, Codex, Cursor, VS Code, Windsurf, Zed) connect to this Web.Casa instance over the Model Context Protocol — e.g. ask "list my Web.Casa services", "diagnose the latest deployment", or "deploy the latest commit" and have the assistant call real tools against this instance. Every write action still requires a separate confirmation or human approval before it executes.',
  'settingsMcp.resource': 'MCP server settings',
  'settingsMcp.toastEnabled': 'MCP server enabled',
  'settingsMcp.toastDisabled': 'MCP server disabled',
  'settingsMcp.toastWriteEnabled': 'MCP write tools enabled',
  'settingsMcp.toastWriteDisabled': 'MCP write tools disabled',
  'settingsMcp.enableLabel': 'Enable MCP server',
  'settingsMcp.enableDesc':
    'Off by default — a fresh install never exposes the MCP endpoint until an admin turns it on here.',
  'settingsMcp.writeEnableLabel': 'Allow MCP write tools',
  'settingsMcp.writeEnablePrefix':
    'Off by default (read-only). When enabled, MCP clients connecting with ',
  'settingsMcp.writeEnableMiddle': ' may call write tools (',
  'settingsMcp.writeEnableSuffix':
    '). Remote SSH actions still never execute automatically and require human approval in SSH Servers.',
  'settingsMcp.endpointLabel': 'MCP endpoint',
  'settingsMcp.copyEndpoint': 'Copy MCP endpoint',
  'settingsMcp.directHttpLabel': 'Direct Streamable HTTP config (zero CLI)',
  'settingsMcp.copyDirectHttp': 'Copy MCP JSON config',
  'settingsMcp.directHttpHint':
    'Mint an API key in Settings → API Keys to replace <YOUR_API_KEY> and paste directly into Claude Code, Cursor, Windsurf, or Zed.',
  'settingsMcp.runYourselfLabel': 'Or run the CLI installer',
  'settingsMcp.installerHintPrefix':
    'Runs an installer wizard that mints a scoped API key and writes the right config for {{client}}. ',
  'settingsMcp.installerHintSuffix':
    ' targets this instance directly, regardless of which CLI context is currently active on your machine.',
  'settingsMcp.toolsHeading': 'Web.Casa AI Ops Tools (8)',
  'settingsMcp.toolDiagnoseDesc': 'root-cause logs, containers & memory recall',
  'settingsMcp.toolVerifyDesc':
    'live routing, container & HTTP readiness probe',
  'settingsMcp.toolDeployPlanDesc':
    'managed DB diff, env keys & server headroom plan',
  'settingsMcp.toolMemoryDesc': 'Turso vector ops memory',
  'settingsMcp.toolSshReadDesc': 'agentless SSH read',
  'settingsMcp.toolSshActionDesc':
    'proposes remote Docker/Compose (human-approved)',
  'settingsMcp.fullSetupGuide': 'Full setup guide',
  'settingsMcp.offTitle': 'MCP is off',
  'settingsMcp.offDescPrefix': 'Turn it on above, then run ',
  'settingsMcp.offDescSuffix': ' to connect an AI client.',

  // ── Settings → AI Ops Memory ──────────────────────────────────────────────
  'settingsOpsMemory.requestFailedHttp': 'Request failed with HTTP {{status}}',
  'settingsOpsMemory.loadFailed': 'Failed to load AI ops memory',
  'settingsOpsMemory.consentRequired':
    'Please acknowledge outbound data transmission consent before enabling an external embedding provider.',
  'settingsOpsMemory.settingsSaved': 'Embedding settings saved',
  'settingsOpsMemory.settingsSaveFailed': 'Failed to update embedding settings',
  'settingsOpsMemory.reindexedToast':
    'Reindexed {{reindexed}} memories ({{remaining}} remaining, {{failed}} failed)',
  'settingsOpsMemory.reindexFailed': 'Failed to reindex memories',
  'settingsOpsMemory.searchFailed': 'Search failed',
  'settingsOpsMemory.titleContentRequired': 'Title and content are required',
  'settingsOpsMemory.recordedToast':
    'Ops memory recorded into Turso vector store',
  'settingsOpsMemory.recordFailed': 'Failed to record memory',
  'settingsOpsMemory.deletedToast': 'Memory deleted',
  'settingsOpsMemory.deleteFailed': 'Failed to delete memory',
  'settingsOpsMemory.errorTitle': 'Unable to load AI Ops Memory',
  'settingsOpsMemory.cardTitle': 'AI Ops Memory (Turso F32_BLOB Vector Store)',
  'settingsOpsMemory.cardDescPrefix':
    'Embedded 384-dimension vector memory shared with MCP tools (',
  'settingsOpsMemory.cardDescSuffix':
    '). Works locally out-of-the-box with zero external API calls.',
  'settingsOpsMemory.modePrefix': 'Mode: ',
  'settingsOpsMemory.storedCount': '{{count}} stored memories',
  'settingsOpsMemory.outOfSpace':
    '{{count}} memories belong to a previous embedding space and currently use keyword fallback until reindexed.',
  'settingsOpsMemory.allInSpace':
    'All stored memories match the active vector space.',
  'settingsOpsMemory.reindexButton': 'Reindex memories',
  'settingsOpsMemory.externalLabel':
    'Optional external OpenAI-compatible embedding provider',
  'settingsOpsMemory.externalDesc':
    'Off by default. Enable only if you want higher semantic recall using an external HTTPS embedding endpoint (strictly blocks plain HTTP and private/loopback/metadata IPs).',
  'settingsOpsMemory.baseUrlLabel': 'HTTPS Base URL',
  'settingsOpsMemory.modelLabel': 'Embedding model (384 dimensions)',
  'settingsOpsMemory.apiKeyLabelSaved':
    'API Key (encrypted key stored — leave blank to keep)',
  'settingsOpsMemory.apiKeyLabelNew': 'API Key (stored encrypted at rest)',
  'settingsOpsMemory.consentLabel':
    'I explicitly consent to sending AI ops memory records and search queries to the configured external HTTPS embedding endpoint above.',
  'settingsOpsMemory.saveSettings': 'Save embedding settings',
  'settingsOpsMemory.searchAndRecordLabel': 'Search & Record Ops Memory',
  'settingsOpsMemory.searchPlaceholder':
    'Search runbooks, incidents, server notes...',
  'settingsOpsMemory.searchResultsCount': '{{count}} search results',
  'settingsOpsMemory.clearSearch': 'Clear search',
  'settingsOpsMemory.deleteMemoryAria': 'Delete memory {{title}}',
  'settingsOpsMemory.recentMemories': 'Recent memories ({{count}})',
  'settingsOpsMemory.emptyMemories':
    'No ops memories recorded yet. Add a runbook or incident note below or connect an MCP agent.',
  'settingsOpsMemory.titlePlaceholder':
    'Memory title (e.g. Redis maxmemory recovery runbook)',
  'settingsOpsMemory.categoryPlaceholder':
    'Category (runbook, incident, server, note)',
  'settingsOpsMemory.contentPlaceholder':
    'Operational note, remediation steps, or host context...',
  'settingsOpsMemory.recordButton': 'Record memory',

  // ── Settings → Traefik discovery ──────────────────────────────────────────
  'settingsTraefik.title': 'Traefik discovery',
  'settingsTraefik.description':
    'Route containers Web.Casa did not deploy by reading the Traefik labels they already carry, so an existing docker-compose, Coolify or Dokploy stack becomes reachable through this instance without changing those containers.',
  'settingsTraefik.conflict.ownedByTemps': 'Host already owned by Web.Casa',
  'settingsTraefik.conflict.claimedByAnother': 'Claimed by another container',
  'settingsTraefik.tls.badge': 'TLS',
  'settingsTraefik.tls.noCertWarning': 'HTTPS will fail — no cert authorized',
  'settingsTraefik.tls.requestCmdRegionAria':
    'Request-certificate command, scrollable',
  'settingsTraefik.tls.copyRequestCmd': 'Copy the request-certificate command',
  'settingsTraefik.tls.alreadyHaveCert': 'Already have a cert from Traefik?',
  'settingsTraefik.tls.copyImportCmd': 'Copy the import-certificate command',
  'settingsTraefik.tls.drift': 'Drift',
  'settingsTraefik.tls.driftNow': 'Now: {{container}}',
  'settingsTraefik.tls.authorized': 'Authorized',
  'settingsTraefik.tls.pending': 'Pending',
  'settingsTraefik.conflicts.title.one':
    '{{count}} labelled container not adopted',
  'settingsTraefik.conflicts.title.other':
    '{{count}} labelled containers not adopted',
  'settingsTraefik.conflicts.desc':
    'These containers carry Traefik labels but were deliberately skipped, so their hostnames are not being served from them.',
  'settingsTraefik.setup.whatTitle': 'What this would do',
  'settingsTraefik.setup.whatPrefix':
    'A container you already run — from docker-compose, Coolify, Dokploy or anything else — carrying a ',
  'settingsTraefik.setup.whatSuffix':
    ' Traefik label becomes a working route on this Web.Casa instance, with no change to that container. Web.Casa reads the labels; it never rewrites them, and it never displaces a deployment, custom domain or the console hostname.',
  'settingsTraefik.setup.copyExampleLabels': 'Copy example labels',
  'settingsTraefik.setup.notRunningTitle':
    'Discovery is not running on this server',
  'settingsTraefik.setup.notRunningFallback':
    '{{envVar}} is not set, so no containers are being watched.',
  'settingsTraefik.setup.howTitle': 'How to turn it on',
  'settingsTraefik.setup.howPrefix':
    "Which containers this machine may adopt is operator policy, so this is not configurable from the console — it is read from the server's environment at process start. Set these variables where ",
  'settingsTraefik.setup.howSuffix': ' is launched.',
  'settingsTraefik.setup.howSuffixRestart':
    ' is launched and restart the server.',
  'settingsTraefik.setup.enableVarPrefix': 'Set to ',
  'settingsTraefik.setup.enableVarSuffix': ' to opt this installation in.',
  'settingsTraefik.setup.networkVarPrefix':
    'Docker network to watch. Currently ',
  'settingsTraefik.setup.networkVarSuffix': '.',
  'settingsTraefik.setup.copyEnableCmd': 'Copy the enable command',
  'settingsTraefik.setup.restartNote':
    'These are read once at process start — changing them requires restarting the server.',
  'settingsTraefik.setup.prevRoutesTitle.one':
    '{{count}} previously discovered route still recorded',
  'settingsTraefik.setup.prevRoutesTitle.other':
    '{{count}} previously discovered routes still recorded',
  'settingsTraefik.setup.prevRoutesDesc':
    'Discovery ran on this instance before. Those rows are kept, but nothing is being served from them while discovery is off.',
  'settingsTraefik.running.watchedNetwork': 'Watched network',
  'settingsTraefik.running.pollInterval': 'Poll interval',
  'settingsTraefik.running.everySeconds': 'Every {{seconds}}\u00a0s',
  'settingsTraefik.running.statDiscovered': 'Discovered',
  'settingsTraefik.running.statDiscoveredDesc': 'Rows found by discovery',
  'settingsTraefik.running.statEnabled': 'Enabled',
  'settingsTraefik.running.statEnabledDesc': 'In the live route table',
  'settingsTraefik.running.statScanned': 'Containers scanned',
  'settingsTraefik.running.statScannedDesc': 'Last reconciliation',
  'settingsTraefik.running.statTempsManaged': 'Web.Casa-managed',
  'settingsTraefik.running.statTempsManagedDesc': 'Skipped, already routed',
  'settingsTraefik.running.lastReconciliation': 'Last reconciliation',
  'settingsTraefik.running.completedOn': '{{when}} on ',
  'settingsTraefik.running.upserted': 'Upserted:',
  'settingsTraefik.running.unchanged': 'Unchanged:',
  'settingsTraefik.running.removed': 'Removed:',
  'settingsTraefik.running.conflicts': 'Conflicts:',
  'settingsTraefik.running.noReconciliationYet':
    'Discovery is running but has not completed a reconciliation pass yet.',
  'settingsTraefik.route.alsoClaimedBy': 'Also claimed by {{containers}}',
  'settingsTraefik.route.router': 'router {{name}}',
  'settingsTraefik.route.hostPort': 'host {{port}}',
  'settingsTraefik.route.active': 'Active',
  'settingsTraefik.route.inactive': 'Inactive',
  'settingsTraefik.route.disableAria': 'Disable routing for {{host}}',
  'settingsTraefik.route.enableAria': 'Enable routing for {{host}}',
  'settingsTraefik.toast.routeFallback': 'route',
  'settingsTraefik.toast.enabled': 'Routing enabled for {{host}}',
  'settingsTraefik.toast.disabled': 'Routing disabled for {{host}}',
  'settingsTraefik.toast.enabledDesc':
    'The proxy reloads its route table automatically.',
  'settingsTraefik.toast.disabledDesc':
    'The container keeps its labels; Web.Casa just stops serving the host.',
  'settingsTraefik.toast.updateFailed': 'Could not update {{host}}',
  'settingsTraefik.toast.updateFailedDesc':
    'The server rejected the change. Try again, or check the server logs.',
  'settingsTraefik.statusCard.title': 'Status',
  'settingsTraefik.statusCard.desc':
    'Whether this server is watching a Docker network for Traefik labels.',
  'settingsTraefik.statusCard.running': 'Running',
  'settingsTraefik.statusCard.notEnabled': 'Not enabled',
  'settingsTraefik.statusCard.loadErrorTitle':
    'Failed to load discovery status',
  'settingsTraefik.statusCard.loadErrorFallback':
    'Could not fetch Traefik discovery status. The server may be unavailable, or you may not have permission to view it.',
  'settingsTraefik.routesCard.title': 'Discovered routes',
  'settingsTraefik.routesCard.desc':
    "Containers adopted from their Traefik labels. Disabling a route stops Web.Casa serving that host without touching the container's labels, so the row stays visible.",
  'settingsTraefik.routesCard.loadErrorTitle':
    'Failed to load discovered routes',
  'settingsTraefik.routesCard.loadErrorFallback':
    'The route list could not be fetched. The status above is unaffected.',
  'settingsTraefik.routesCard.emptyTitle': 'No containers discovered yet',
  'settingsTraefik.routesCard.emptyPrefix': 'Nothing on ',
  'settingsTraefik.routesCard.emptyMiddle': ' carries a ',
  'settingsTraefik.routesCard.emptySuffix':
    ' label that Web.Casa can adopt. Add the labels below to a running container and it appears here on the next reconciliation.',
  'settingsTraefik.drift.title': 'Certificate drift detected',
  'settingsTraefik.drift.desc.one':
    'The following host is now served by a different container than the one that was authorized for TLS. HTTPS will fail until the certificate is re-authorized.',
  'settingsTraefik.drift.desc.other':
    'The following hosts are now served by a different container than the one that was authorized for TLS. HTTPS will fail until the certificate is re-authorized.',
  'settingsTraefik.drift.nowServedBy': ' — now served by ',
  'settingsTraefik.table.colHost': 'Host',
  'settingsTraefik.table.colContainer': 'Container',
  'settingsTraefik.table.colPort': 'Port',
  'settingsTraefik.table.colTls': 'TLS',
  'settingsTraefik.table.colState': 'State',
  'settingsTraefik.table.colEnabled': 'Enabled',
  'settingsTraefik.table.paginationAria': 'Discovered route pagination',

  // ── Settings → Version ────────────────────────────────────────────────────
  'settingsVersion.title': 'Version',
  'settingsVersion.description':
    'What this server is running, and what is available on its channel.',
  'settingsVersion.resource': 'Version and update status',
  'settingsVersion.unknownVersion': 'unknown',
  'settingsVersion.fromInstalledVersion': '(from the installed version)',
  'settingsVersion.managedByPrefix': 'Managed by ',
  'settingsVersion.restartManual':
    'updates install but do not restart Web.Casa',
  'settingsVersion.restartAuto': 'updates restart Web.Casa automatically',
  'settingsVersion.checkForUpdates': 'Check for updates',
  'settingsVersion.binaryPrefix': 'Binary ',
  'settingsVersion.channel.title': 'Release channel',
  'settingsVersion.channel.desc':
    'Which releases this server tracks. Changing it takes effect on the next check.',
  'settingsVersion.channel.followToast':
    'Channel now follows the installed version',
  'settingsVersion.channel.trackingToast':
    'Now tracking the {{channel}} channel',
  'settingsVersion.channel.inheritOption':
    'Follow the installed version ({{channel}})',
  'settingsVersion.channel.autoFallback': 'auto',
  'settingsVersion.channel.stableLabel': 'Stable',
  'settingsVersion.channel.stableHint':
    'Tagged releases only. Recommended for production.',
  'settingsVersion.channel.betaLabel': 'Beta',
  'settingsVersion.channel.betaHint':
    'Pre-release cuts plus stable. Excludes nightly builds.',
  'settingsVersion.channel.nightlyLabel': 'Nightly',
  'settingsVersion.channel.nightlyHint':
    'Automated daily builds from main. Least stable.',
  'settingsVersion.channel.optionFormat': '{{label}} — {{hint}}',
  'settingsVersion.channel.name.stable': 'stable',
  'settingsVersion.channel.name.beta': 'beta',
  'settingsVersion.channel.name.nightly': 'nightly',
  'settingsVersion.channel.downgradeNote':
    'Moving to a more stable channel does not downgrade this server. Its newest release may be older than what you are running, in which case nothing is offered until that channel catches up.',
  'settingsVersion.console.title': 'Updating from the console',
  'settingsVersion.console.desc':
    'Whether admins can install a release from here. The banner and the manual command are shown either way.',
  'settingsVersion.console.enableLabel': 'Allow updates from the console',
  'settingsVersion.console.requiresPrefix': 'Requires the ',
  'settingsVersion.console.requiresSuffix':
    ' permission. Every attempt is audited.',
  'settingsVersion.console.toastEnabled':
    'Updates can now be applied from the console',
  'settingsVersion.console.toastDisabled': 'Console updates disabled',
  'settingsVersion.console.flagOverridePrefix': 'This server was started with ',
  'settingsVersion.console.flagOverrideOr': ' (or ',
  'settingsVersion.console.flagOverrideSuffix':
    '), which overrides this setting. Remove the flag or variable and restart Web.Casa to allow console updates.',
  'settingsVersion.checkFailedFallback': 'The release check failed.',
  'settingsVersion.availability.isAvailable': ' is available',
  'settingsVersion.availability.youHavePrefix': ' (you have ',
  'settingsVersion.availability.youHaveSuffix': ')',
  'settingsVersion.availability.releaseNotes': 'Release notes',
  'settingsVersion.availability.updateNow': 'Update now',
  'settingsVersion.availability.upToDate': 'Up to date.',
  'settingsVersion.availability.upToDateWithLatest':
    'Up to date — the newest release on this channel is {{version}}.',
  'settingsVersion.availability.notCheckedYet':
    'No newer release has been found. The server re-checks periodically, or check now.',
  'settingsVersion.lastAttempt.title': 'Last update attempt',
  'settingsVersion.lastAttempt.succeeded': 'Succeeded',
  'settingsVersion.lastAttempt.failed': 'Failed',
  'settingsVersion.lastAttempt.pendingRestart':
    'Installed — restart Web.Casa to apply',
  'settingsVersion.lastAttempt.inProgress': 'In progress',
  'settingsVersion.lastAttempt.previousBinaryPrefix':
    'Previous binary kept at ',

  // ── UpdateNowDialog ───────────────────────────────────────────────────────
  'updateDialog.phase.idle': 'Starting…',
  'updateDialog.phase.resolving': 'Finding the release…',
  'updateDialog.phase.downloading': 'Downloading…',
  'updateDialog.phase.verifying': 'Verifying checksum…',
  'updateDialog.phase.installing': 'Installing…',
  'updateDialog.phase.migrating': 'Applying database migrations…',
  'updateDialog.phase.restarting': 'Restarting the server…',
  'updateDialog.phase.pending_restart':
    'Installed — waiting for you to restart Web.Casa',
  'updateDialog.phase.failed': 'Failed',
  'updateDialog.phase.working': 'Working…',
  'updateDialog.blocked.noPermission':
    'Your account does not have permission to update the platform (platform:update).',
  'updateDialog.blocked.unavailable':
    'Updating from the console is not available.',
  'updateDialog.title.succeeded': 'Update complete',
  'updateDialog.title.installed': 'Update installed',
  'updateDialog.title.failed': 'Update failed',
  'updateDialog.title.updating': 'Updating Web.Casa',
  'updateDialog.title.confirm': 'Update Web.Casa',
  'updateDialog.action.reloadConsole': 'Reload console',
  'updateDialog.action.hide': 'Hide',
  'updateDialog.action.install': 'Install update',
  'updateDialog.action.updateAndRestart': 'Update and restart',
  'updateDialog.confirm.latestReleaseFallback': 'the latest release',
  'updateDialog.confirm.downloadPrefix': 'Web.Casa will download ',
  'updateDialog.confirm.verifyMiddle':
    ', verify its checksum and replace the binary',
  'updateDialog.confirm.currentlyPrefix': ' (currently ',
  'updateDialog.confirm.currentlySuffix': ')',
  'updateDialog.confirm.thenRestart': ', then restart.',
  'updateDialog.confirm.period': '.',
  'updateDialog.confirm.willRestartNote':
    'The server — including proxied traffic to your deployed apps — is unavailable for a few seconds while it restarts. The previous binary is kept alongside the new one so you can roll back by hand.',
  'updateDialog.confirm.manualRestartNote':
    'Nothing goes offline: Web.Casa keeps serving the current version until you restart it yourself, which is when the new version takes over. The previous binary is kept alongside the new one so you can roll back by hand.',
  'updateDialog.confirm.checkingServer': 'Checking this server…',
  'updateDialog.confirm.replacesPrefix': 'Replaces ',
  'updateDialog.watching.expectRestartNote':
    'The console loses contact with the server while it restarts — that is expected. This dialog reports the result as soon as it is back.',
  'updateDialog.watching.manualRestartNote':
    'Web.Casa stays up while this runs; the new version takes over when you restart it.',
  'updateDialog.watching.waitedTooLongPrefix':
    'The server has not come back yet. Check the service on the host (',
  'updateDialog.watching.waitedTooLongAnd': ' and ',
  'updateDialog.watching.waitedTooLongMiddle':
    '). The previous binary was kept as a ',
  'updateDialog.watching.waitedTooLongSuffix': ' file next to the current one.',
  'updateDialog.migrations.progress.one':
    '{{applied}} of {{total}} migration applied',
  'updateDialog.migrations.progress.other':
    '{{applied}} of {{total}} migrations applied',
  'updateDialog.migrations.checking': 'Checking for pending migrations…',
  'updateDialog.result.pendingRestartMiddle':
    ' is installed, but Web.Casa is still running ',
  'updateDialog.result.pendingRestartNote':
    'Nothing on this host restarts Web.Casa automatically, so the update goes live the next time you restart it yourself.',
  'updateDialog.result.previousBinaryPrefix': 'Previous binary kept at ',
  'updateDialog.result.succeededPrefix': 'Web.Casa is now running ',
  'updateDialog.result.succeededWas': ' (was ',
  'updateDialog.result.succeededSuffix': ').',
  'updateDialog.result.succeededNote':
    'Reload the console to pick up the matching web assets.',
  'updateDialog.result.failedFallback': 'The update did not complete.',
  'updateDialog.result.stillRunningPrefix': 'The server is still running ',
  'updateDialog.error.startFallback': 'Could not start the update.',
} as const
