// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enImportWizard = {
  // Import page
  'importWizard.pageTitle': 'Import service',
  'importWizard.featureNoticeLabel': 'Workload importers',

  // Wizard steps
  'importWizard.step.selectSource.title': 'Select import source',
  'importWizard.step.selectSource.description':
    'Choose where to import your workload from',
  'importWizard.step.discoverWorkloads.title': 'Discover workloads',
  'importWizard.step.discoverWorkloads.description':
    'Find and select a workload to import',
  'importWizard.step.selectRepository.title': 'Select repository',
  'importWizard.step.selectRepository.description':
    'Link to an existing repository (optional)',
  'importWizard.step.configureProject.title': 'Configure service',
  'importWizard.step.configureProject.description':
    'Set up service name, framework, and deployment settings',
  'importWizard.step.reviewPlan.title': 'Review import plan',
  'importWizard.step.reviewPlan.description': 'Review the import configuration',
  'importWizard.step.execute.title': 'Import result',
  'importWizard.step.execute.description': 'How the import ended',

  // Step 1: Select source & credentials
  'importWizard.source.radioGroupAria': 'Import source',
  'importWizard.source.available': 'Available',
  'importWizard.source.unavailable': 'Unavailable',
  'importWizard.credentials.title': 'Connect to {{source}}',
  'importWizard.credentials.description':
    'Credentials are used for this import only — they are never stored.',
  'importWizard.credentials.instanceUrlLabel': 'Instance URL',
  'importWizard.credentials.apiTokenLabel': 'API token',
  'importWizard.credentials.apiTokenPlaceholder': 'Paste the API token',
  'importWizard.credentials.skipTlsVerify':
    "Skip TLS certificate verification — needed for a self-signed certificate (e.g. Portainer's default install). Only enable this if you trust the network path to this instance.",
  'importWizard.credentials.help.coolify':
    'Coolify → Keys & Tokens → API tokens (the instance API toggle must be enabled)',
  'importWizard.credentials.help.dokploy':
    'Dokploy → Settings → API/CLI → Generate API key. Disable rate limiting on the key — Dokploy defaults to 10 requests/day, which is not enough for discovery.',
  'importWizard.credentials.help.caprover':
    'Enter the CapRover admin password (the install default is captain42 until changed).',
  'importWizard.credentials.help.portainer':
    'Enter the Portainer admin password. A non-admin username can be supplied via the API (credentials.extra.username); the default is "admin".',
  'importWizard.credentials.help.kamal':
    'Paste your config/deploy.yml. Kamal has no server to connect to — the file is the source of truth. Secrets listed under env.secret are not created (their values live in .kamal/secrets), and ERB templating must be resolved first with "kamal config".',
  'importWizard.credentials.help.kubernetes':
    'Paste a kubeconfig with an embedded token or client certificate. exec-based auth (EKS/GKE plugins) is not supported — mint a ServiceAccount token instead.',

  // Step 2: Discover workloads
  'importWizard.discover.loading': 'Discovering workloads from {{source}}...',
  'importWizard.discover.searchPlaceholder': 'Search workloads...',
  'importWizard.discover.clearSearchAria': 'Clear search',
  'importWizard.discover.found.one': 'Found {{count}} workload',
  'importWizard.discover.found.other': 'Found {{count}} workloads',
  'importWizard.discover.foundFiltered': '{{found}} • Showing {{shown}}',
  'importWizard.discover.showFilters': 'Show filters',
  'importWizard.discover.hideFilters': 'Hide filters',
  'importWizard.discover.advancedFiltersTitle': 'Advanced filters',
  'importWizard.discover.statusLabel': 'Status',
  'importWizard.discover.allStatuses': 'All statuses',
  'importWizard.discover.typeLabel': 'Type',
  'importWizard.discover.allTypes': 'All types',
  'importWizard.discover.clearFilters': 'Clear advanced filters',
  'importWizard.discover.emptyTitle': 'No workloads found',
  'importWizard.discover.emptyHint': 'Try adjusting your filters',
  'importWizard.discover.radioGroupAria': 'Workload to import',

  // Step 3: Select repository
  'importWizard.repository.hint':
    'Optionally link a repository for automatic preset detection and future git-push deploys. Image-only workloads and public repositories deploy fine without one — the framework preset and branch can be set manually on the next step.',

  // Step 4: Configure service
  'importWizard.configure.hint':
    'Configure your service settings. The framework preset is auto-detected from your repository.',
  'importWizard.configure.serviceNameLabel': 'Service name',
  'importWizard.configure.serviceNameDesc': 'Enter a name for your service',
  'importWizard.configure.branchLabel': 'Branch',
  'importWizard.configure.branchDesc': 'Select the branch to deploy from',
  'importWizard.configure.presetLabel': 'Framework preset',
  'importWizard.configure.presetDesc':
    'Configure the service type based on the detected framework',
  'importWizard.configure.selectBranchFirst':
    'Please select a branch first to detect framework presets',
  'importWizard.configure.rootDirLabel': 'Root directory',
  'importWizard.configure.rootDirFromPreset':
    'Directory is set based on the selected preset',
  'importWizard.configure.rootDirCustomHint':
    'Enter the root directory for your custom configuration',

  // Step 5: Review import plan
  'importWizard.review.loading': 'Creating import plan...',
  'importWizard.review.issuesWarning':
    'This plan may have issues. Please review carefully before proceeding.',
  'importWizard.review.configTitle': 'Service configuration',
  'importWizard.review.serviceName': 'Service name:',
  'importWizard.review.generatedName': 'Generated name:',
  'importWizard.review.type': 'Type:',
  'importWizard.review.selectedPreset': 'Selected preset:',
  'importWizard.review.rootDirectory': 'Root directory:',
  'importWizard.review.branch': 'Branch:',
  'importWizard.review.source': 'Source:',
  'importWizard.review.repository': 'Repository:',
  'importWizard.review.envVarsTitle': 'Environment variables',
  'importWizard.review.envVarsCount.one':
    '{{count}} environment variable detected',
  'importWizard.review.envVarsCount.other':
    '{{count}} environment variables detected',

  // Navigation & actions
  'importWizard.nav.back': 'Back',
  'importWizard.nav.cancel': 'Cancel',
  'importWizard.nav.discoverWorkloads': 'Discover workloads',
  'importWizard.nav.continue': 'Continue',
  'importWizard.nav.configureService': 'Configure service',
  'importWizard.nav.createPlan': 'Create plan',
  'importWizard.nav.importing': 'Importing...',
  'importWizard.nav.importAndStart': 'Import and start',
  'importWizard.nav.importOnly': 'Import only',

  // Toasts & error titles
  'importWizard.toast.discoverFailed': 'Failed to discover workloads',
  'importWizard.toast.createPlanFailed': 'Failed to create import plan',
  'importWizard.toast.planCreated': 'Import plan created successfully',
  'importWizard.toast.planHasIssues': 'Plan created but may have issues',
  'importWizard.toast.planHasIssuesDesc': 'Review the plan before proceeding',
  'importWizard.toast.fetchServiceFailed': 'Failed to fetch service details',
  'importWizard.toast.redirectingToProjects': 'Redirecting to projects list...',
  'importWizard.toast.executeFailed': 'Failed to execute import',
  'importWizard.toast.tryAgain': 'Please try again',

  // ImportPlanScope
  'importPlan.startChoice.fallbackNotice':
    'Executing this import starts the application in Web.Casa with the copied variables. A bot, queue consumer or scheduler inside it then runs in both places until you stop the old copy.',
  'importPlan.startChoice.willStartTitle': 'The application will start',
  'importPlan.startChoice.willNotStartTitle': 'The application will not start',
  'importPlan.startChoice.notStartDescription':
    'Everything else in the plan is created. No application container runs, and automatic deploys are off, so a Git push does not start it either.',
  'importPlan.startChoice.checkboxLabel': 'Import without starting',
  'importPlan.startChoice.unsupportedNotice':
    'This server cannot import without starting the application. Update it to use this option.',
  'importPlan.leftOut.workloadsTitle': 'Not imported ({{count}})',
  'importPlan.leftOut.domainsTitle': 'Domains left out ({{count}})',

  // ImportResult & import-outcome
  'importResult.outcome.running': 'Import completed',
  'importResult.outcome.notStarted': 'Imported, not started',
  'importResult.outcome.failed': 'Import failed',
  'importResult.step.succeeded': 'Succeeded',
  'importResult.step.skipped': 'Skipped',
  'importResult.step.failed': 'Failed',
  'importResult.stepsTitle': 'What happened',
  'importResult.stepsTitleNotStarted': 'What happened and what is next',
  'importResult.stepStatus': '({{status}})',
  'importResult.openProject': 'Open project',
  'importResult.openingService': 'Opening your new service...',

  // NewProject page
  'newProject.breadcrumb.projects': 'Projects',
  'newProject.breadcrumb.newService': 'New service',
  'newProject.pageTitle': 'New service',

  // PlatformFeatureNotice
  'platformNotice.unavailableBefore':
    '{{label}} is not available in this control-plane profile. This server runs no local workloads of its own — applications and their resources run on worker nodes joined with',
  'platformNotice.unavailableAfter': '.',

  // Legacy RepositorySelector
  'legacyRepoSelector.searchPlaceholder': 'Search repositories...',
  'legacyRepoSelector.emptyTitle': 'No repositories found',
  'legacyRepoSelector.emptyNotFound': 'Unable to find repository "{{repo}}"',
  'legacyRepoSelector.emptyHint':
    'Try adjusting your search or add a Git provider connection',
} as const
