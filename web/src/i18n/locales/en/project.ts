// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enProject = {
  // ProjectDetail & ProjectSectionTabs
  'projectDetail.loadingVariable': 'Loading variable…',
  'projectDetail.variableUnavailable': 'Variable unavailable',
  'projectDetail.variableNotFound': 'Variable not found',
  'projectDetail.attackModeDisabled': 'Attack mode disabled successfully',
  'projectDetail.attackModeDisableError':
    'Failed to disable attack mode. Please try again.',
  'projectDetail.triggerDeploymentError': 'Failed to trigger deployment',
  'projectDetail.deployImageError': 'Failed to deploy image',
  'projectDetail.noImageRefError': 'No image reference found for this service',
  'projectDetail.deploymentStarted': 'Deployment started',
  'projectDetail.serviceDetails': 'Service details',
  'projectDetail.environmentVariables': 'Environment variables',
  'projectDetail.checkConfiguration': 'Check configuration',
  'projectDetail.loadErrorTitle': 'Failed to load service',
  'projectDetail.attackModeBanner': 'Attack Mode is enabled for this service',
  'projectDetail.disabling': 'Disabling...',
  'projectDetail.disable': 'Disable',
  'projectDetail.addHosting': 'Add hosting',
  'projectDetail.sectionPagesAria': '{{title}} pages',

  // ProjectEnvironmentBar & ProjectEnvironmentSelect
  'projectBar.scopeProject': 'Applies to every environment',
  'projectBar.navAria': 'Project and environment',
  'projectBar.environmentsLoadError': 'Environments failed to load · Retry',
  'projectBar.noEnvironmentsYet': 'No environments yet',
  'projectBar.visitTitle': 'Visit {{url}}',
  'projectBar.visitAria': 'Visit {{name}}',
  'projectBar.deploy': 'Deploy',
  'projectBar.actionsAria': 'Project actions',
  'projectBar.visitEnvironment': 'Visit {{name}}',
  'projectBar.openRepository': 'Open repository',
  'projectBar.makeDefault': 'Make {{name}} the default',
  'projectBar.addToProject': 'Add to project…',
  'projectBar.environmentAria': 'Environment',
  'projectBar.selectEnvironment': 'Select environment',
  'projectBar.allEnvironments': 'All environments',
  'projectBar.environmentsGroup': 'Environments',
  'projectBar.defaultSuffix': ' (default)',
  'projectBar.previewsGroup': 'Previews',

  // BuildAndDeployPage
  'buildDeploy.summaryAria': 'How {{name}} deploys',
  'buildDeploy.deploysWord': 'deploys',
  'buildDeploy.editSettings': 'Edit {{name}} settings',

  // ProjectOverview
  'projectOverview.title': 'Overview',
  'projectOverview.environmentsTitle': 'Environments',
  'projectOverview.environmentsDescription':
    'Active environments and live URLs for this service.',
  'projectOverview.manage': 'Manage',
  'projectOverview.environmentsUnavailable':
    'Environments are temporarily unavailable.',
  'projectOverview.noEnvironments': 'No environments configured yet.',
  'projectOverview.badgePreview': 'Preview',
  'projectOverview.badgeSleeping': 'Sleeping',
  'projectOverview.badgeLive': 'Live',
  'projectOverview.badgeNotDeployed': 'Not deployed',
  'projectOverview.branchPrefix': 'Branch:',
  'projectOverview.visit': 'Visit',
  'projectOverview.domainsTitle': 'Domains',
  'projectOverview.domainsDescription':
    'Custom domains routed to this service.',
  'projectOverview.configure': 'Configure',
  'projectOverview.domainsUnavailable': 'Domains are temporarily unavailable.',
  'projectOverview.noDomains': 'No custom domains added yet.',
  'projectOverview.addDomain': 'Add domain',
  'projectOverview.envHealthTitle': '{{name}} environment health',
  'projectOverview.envHealthDefaultTitle': 'Environment health',
  'projectOverview.envHealthEmptySubtitle':
    'CPU and memory usage over the last hour.',
  'projectOverview.envHealthContainers.one':
    '{{count}} running container over the last hour.',
  'projectOverview.envHealthContainers.other':
    '{{count}} running containers over the last hour.',
  'projectOverview.explore': 'Explore',
  'projectOverview.noEnvironmentsFound':
    'No environments found for this service.',
  'projectOverview.metricsDisabledTitle': 'Track CPU and memory over time',
  'projectOverview.metricsDisabledDescription':
    'Once enabled, this card shows CPU and memory usage for {{name}} sampled over the last hour.',
  'projectOverview.enableMetrics': 'Enable metrics collection',
  'projectOverview.noRunningContainers':
    'No running containers in this environment',
  'projectOverview.cpuUsage': 'CPU usage',
  'projectOverview.cpuLabel': 'CPU',
  'projectOverview.noCpuSamples': 'No CPU samples',
  'projectOverview.memoryUsage': 'Memory usage',
  'projectOverview.memoryLabel': 'Memory',
  'projectOverview.memoryLabelLower': 'memory',
  'projectOverview.noMemorySamples': 'No memory samples',
  'projectOverview.sparseTitle': 'Not enough data for a trend',
  'projectOverview.sparseZero':
    'No {{label}} samples were recorded in this window.',
  'projectOverview.sparseCount.one':
    '{{count}} sampled bucket is not enough to show a reliable chart.',
  'projectOverview.sparseCount.other':
    '{{count}} sampled buckets are not enough to show a reliable chart.',

  // ProjectFailureBanner
  'projectFailure.liveWithEnv': '#{{id}} is still serving traffic in {{env}}.',
  'projectFailure.liveNoEnv': '#{{id}} is still serving traffic.',
  'projectFailure.noneLiveWithEnv': 'Nothing is live in {{env}}.',
  'projectFailure.noneLiveNoEnv': 'Nothing is live.',
  'projectFailure.latestFailed': 'Latest deployment #{{id}} failed',
  'projectFailure.howToFix': 'How to fix: ',
  'projectFailure.redeploy': 'Redeploy',
  'projectFailure.rollbackTo': 'Roll back to #{{id}} (last successful)',
  'projectFailure.openSettings': 'Open {{label}}',
  'projectFailure.viewDeployment': 'View deployment',
  'projectFailure.degraded.one':
    '{{count}} container is down or restarting in {{env}}',
  'projectFailure.degraded.other':
    '{{count}} containers are down or restarting in {{env}}',
  'projectFailure.restart': 'Restart',
  'projectFailure.logs': 'Logs',

  // EnvironmentsTabsView, CreateEnvironmentDialog, EnvironmentDashboard
  'env.createdSuccess': 'Environment created successfully',
  'env.createdError': 'Failed to create environment',
  'env.emptyTitle': 'No environments',
  'env.emptyDescription':
    'Environments are where this service runs: production, staging or a preview.',
  'env.newEnvironment': 'New environment',
  'env.createTitle': 'Create environment',
  'env.createDescription':
    'Add a new environment to your service for different deployment stages.',
  'env.nameLabel': 'Environment name',
  'env.namePlaceholder': 'e.g., Production, Staging, Development',
  'env.nameRequired': 'Environment name is required',
  'env.branchLabel': 'Git branch',
  'env.branchPlaceholder': 'e.g., main, develop, feature/branch',
  'env.branchRequired': 'Branch name is required',
  'env.creating': 'Creating...',
  'env.createSubmit': 'Create Environment',
  'env.loadErrorTitle': 'Failed to load environment',
  'env.loadErrorFallback': 'An unexpected error occurred',
  'env.notFoundTitle': 'Environment not found',
  'env.notFoundDescription':
    "The environment you're looking for does not exist",
  'env.pagesAria': '{{name}} pages',
  'env.tabContainers': 'Containers',
  'env.tabMetrics': 'Metrics',
  'env.tabShield': 'Shield',
  'env.tabSettings': 'Settings',
  'env.staticSiteTitle': 'Static site',
  'env.staticSiteDescription':
    'This service does not have running containers to manage.',
  'env.loadingAria': 'Loading environment',

  // ProjectStorage & ServiceLinkRedeployPrompt
  'projectStorage.linkedBadge': 'Linked',
  'projectStorage.modeCustom': 'Custom database',
  'projectStorage.modeProject': 'Per service',
  'projectStorage.modeEnvironment': 'Per environment',
  'projectStorage.memLabel': 'Mem',
  'projectStorage.browse': 'Browse',
  'projectStorage.link': 'Link',
  'projectStorage.actionsAria': 'Actions for {{name}}',
  'projectStorage.viewDetails': 'View details',
  'projectStorage.browseData': 'Browse data',
  'projectStorage.backups': 'Backups',
  'projectStorage.restore': 'Restore…',
  'projectStorage.unlinkFromService': 'Unlink from service',
  'projectStorage.linkToService': 'Link to service',
  'projectStorage.breadcrumb': 'Databases',
  'projectStorage.linkErrorTitle': 'Failed to link database to service',
  'projectStorage.unlinkErrorTitle': 'Failed to unlink database from service',
  'projectStorage.fallbackServiceName': 'The service',
  'projectStorage.linkingToast': 'Linking service...',
  'projectStorage.linkedToast': 'Service linked',
  'projectStorage.unlinkingToast': 'Unlinking service...',
  'projectStorage.unlinkedToast': 'Service unlinked',
  'projectStorage.createNewHeading': 'Create a new database',
  'projectStorage.createHeading': 'Create a database',
  'projectStorage.createDescription':
    'Choose a database type to configure a new database linked to {{name}}.',
  'projectStorage.title': 'Databases',
  'projectStorage.linkedCount.one':
    '{{count}} database linked to this service.',
  'projectStorage.linkedCount.other':
    '{{count}} databases linked to this service.',
  'projectStorage.allDatabases': 'All databases',
  'projectStorage.allDatabasesTitle': 'Every database on this server',
  'projectStorage.createDatabase': 'Create database',
  'projectStorage.loadErrorTitle': 'Databases could not be loaded',
  'projectStorage.loadErrorDescription':
    'Could not determine which databases are linked to this service.',
  'projectStorage.linkedSection': 'Linked',
  'projectStorage.noLinkedDatabases':
    'No databases are linked to this service yet.',
  'projectStorage.linkExistingSection': 'Link an existing database',
  'projectStorage.serverListErrorTitle':
    'The databases on this server could not be loaded',
  'projectStorage.serverListErrorDescription':
    'The databases linked above are unaffected.',
  'projectStorage.linkHint':
    'Linking gives this service its connection settings from the next deployment.',
  'projectStorage.searchAria': 'Search existing databases',
  'projectStorage.searchPlaceholder': 'Search by name or database type…',
  'projectStorage.noSearchMatch': 'No databases match your search.',
  'projectStorage.moreCount': '{{count}} more. Search to find them.',
  'projectStorage.unlinkConsequences':
    '{{slug}} stops receiving its connection variables, and the running app loses access after its next deployment. The service itself and its data are kept.',
  'serviceLinkPrompt.errorTitle': 'Failed to start the redeploy',
  'serviceLinkPrompt.titleLinked': '{{service}} was linked',
  'serviceLinkPrompt.titleLinkedApp': '{{service}} was linked to {{app}}',
  'serviceLinkPrompt.titleUnlinked': '{{service}} was unlinked',
  'serviceLinkPrompt.titleUnlinkedApp': '{{service}} was unlinked from {{app}}',
  'serviceLinkPrompt.effectLinked':
    'Its connection variables reach your app on its next deployment.',
  'serviceLinkPrompt.effectUnlinked':
    'Its connection variables stay in the running app until its next deployment.',
  'serviceLinkPrompt.whereUpload':
    ' Upload the source again to apply the change now.',
  'serviceLinkPrompt.whereOtherSources':
    ' It runs an uploaded archive, which this service accepts only while Other sources is on in its settings. Turn it on (or ask an administrator to), then upload the source again to apply the change now.',
  'serviceLinkPrompt.whereSingle':
    ' Redeploy {{name}} to apply the change now.',
  'serviceLinkPrompt.whereMultiple':
    ' Redeploy {{count}} environments ({{names}}) to apply the change now.',
  'serviceLinkPrompt.envError':
    'Could not load environments. Running apps keep their old connection variables until redeployed.',
  'serviceLinkPrompt.retryEnvironments': 'Retry loading environments',
  'serviceLinkPrompt.openOtherSources': 'Open Other sources settings',
  'serviceLinkPrompt.uploadSourceFor': 'Upload source again for {{name}}',
  'serviceLinkPrompt.uploadSourceAgain': 'Upload source again',
  'serviceLinkPrompt.redeployEnv': 'Redeploy {{name}}',
  'serviceLinkPrompt.redeployNow': 'Redeploy now',
  'serviceLinkPrompt.viewDeployments': 'View deployments',
  'serviceLinkPrompt.later': 'Later',

  // CronJobs
  'cron.instructionsLeadStart': 'List the jobs under ',
  'cron.instructionsLeadMiddle': ' in the ',
  'cron.instructionsLeadEnd': ' file at your repository root:',
  'cron.instructionsSchedule':
    ' uses the five cron fields: minute, hour, day of month, month, weekday.',
  'cron.instructionsPath':
    ' is an endpoint of your app; Web.Casa calls it with a POST request.',
  'cron.instructionsNextDeploy': 'Changes apply on your next deployment.',
  'cron.notScheduled': 'Not scheduled',
  'cron.addDialogTitle': 'Add a cron job',
  'cron.addDialogDescription':
    'Web.Casa calls your endpoint on the schedule you set.',
  'cron.title': 'Cron jobs',
  'cron.descriptionStart':
    'Endpoints of your app that Web.Casa calls on a schedule, from ',
  'cron.descriptionMiddle': ' in ',
  'cron.howToAdd': 'How to add a job',
  'cron.envLoadErrorTitle': 'Could not load environments',
  'cron.envLoadErrorDescription':
    "The cron jobs are listed per environment, and this service's environments did not load.",
  'cron.loadErrorTitle': 'Could not load cron jobs',
  'cron.loadErrorFallback': 'The cron jobs of {{env}} did not load.',
  'cron.thisEnvironment': 'this environment',
  'cron.emptyInEnv': 'No cron jobs in {{env}}',
  'cron.emptyYet': 'No cron jobs yet',
  'cron.noEnvironmentsHint':
    'This service has no environments yet; the jobs start running once it is deployed.',
  'cron.colEndpoint': 'Endpoint',
  'cron.colSchedule': 'Schedule',
  'cron.colNextRun': 'Next run',
  'cron.checkInsLead': 'Scheduling the job somewhere else? ',
  'cron.checkInsLink': 'Set up a check-in',
  'cron.checkInsTail': ' to be alerted when it fails or does not run.',
  'projects.migrateFrom': 'Migrate from',
  'projects.importFrom': 'Import from {{label}}',
  'projects.allPlatforms': 'All platforms',
  'projects.migrateAnotherPlatform': 'Migrate from another platform',
  'projects.firstTitle': 'Deploy your first application',
  'projects.firstDescription':
    'Bring your code. Add a database if you need one. Get a working URL.',
  'projects.summary.unavailable': 'Service count unavailable',
  'projects.summary.loading': 'Loading services…',
  'projects.summary.grouped':
    '{{groups}} · {{services}}, {{standalone}} not in a project',
  'projects.summary.searchGrouped':
    '{{groups}} · {{services}} outside them',
  'projects.summary.searchGroupOne': '1 matching project',
  'projects.summary.searchGroupOther': '{{count}} matching projects',
  'projects.summary.searchServiceOne': '1 matching service',
  'projects.summary.searchServiceOther': '{{count}} matching services',
  'projects.summary.groupOne': '1 project',
  'projects.summary.groupOther': '{{count}} projects',
  'projects.summary.serviceOne': '1 service',
  'projects.summary.serviceOther': '{{count}} services',
  'projects.createService': 'Create service',
  'projects.groupsLoadError':
    'Projects could not be loaded, so every service is listed on its own below.',
  'projects.searchAria': 'Filter projects and services by name or slug',
  'projects.groupsTruncated':
    'Showing the first {{shown}} of {{total}} projects.',
  'projects.servicesLoadErrorTitle': 'Services could not be loaded',
  'projects.servicesLoadErrorStale':
    'Showing previously loaded services. Refresh to get the latest status.',
  'projects.servicesLoadErrorFresh':
    'Check your connection and retry loading your services.',
  'projects.retrying': 'Retrying…',
  'projects.retryLoadingServices': 'Retry loading services',
  'projects.loadingAria': 'Loading projects and services',
  'projects.noMatchingTitle': 'No matching projects or services',
  'projects.noMatchingDescription':
    'No project or service name contains “{{query}}”.',
  'projects.clearFilter': 'Clear filter',
  'projects.paginationAria': 'Projects and services pagination',
  'projects.pageSizeAria': 'Projects and services per page',
  'deploySource.dockerImage': 'Docker image',
  'deploySource.staticFiles': 'Static files',
  'deploySource.uploadedSource': 'Uploaded source',
  'deploySource.manualSource': 'Manual source',
  'deploySource.manualDeployment': 'Manual deployment',
  'deploySource.staticBundle': 'Static bundle',
  'deploySource.default': 'Deployment source',
} as const
