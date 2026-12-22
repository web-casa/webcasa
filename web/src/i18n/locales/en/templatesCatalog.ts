// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enTemplatesCatalog = {
  // TemplateList.tsx
  'templateList.loadingAria': 'Loading templates',
  'templateList.loadErrorTitle': 'Could not load the template catalog',
  'templateList.loadErrorDescription':
    'Check the server connection and try again.',
  'templateList.retry': 'Retry',
  'templateList.searchPlaceholder': 'Search templates...',
  'templateList.featured': 'Featured',
  'templateList.viewGridAria': 'Show templates as a grid',
  'templateList.viewListAria': 'Show templates as a list',
  'templateList.allTags': 'All',
  'templateList.noResultsTitle': 'No templates found',
  'templateList.noResultsDescription': 'Try adjusting your search or filters',
  'templateList.countServices': '{{shown}} of {{total}} services',
  'templateList.countTemplates': '{{shown}} of {{total}} templates',

  // TemplateCard.tsx
  'templateCard.previewAlt': '{{name}} preview',
  'templateCard.service.minioDeprecated': 'MinIO (Deprecated)',

  // TemplateCatalogEmptyState.tsx
  'templateEmpty.noServices': 'No services available',
  'templateEmpty.noTemplates': 'No templates available',
  'templateEmpty.description':
    'Start from your own source while the catalog is empty.',
  'templateEmpty.useGitUrl': 'Use a Git URL',
  'templateEmpty.browseRepositories': 'Browse repositories',

  // TemplateConfigurator.tsx - validation
  'templateConfig.validation.serviceNameRequired': 'Service name is required',
  'templateConfig.validation.repositoryNameRequired':
    'Repository name is required',
  'templateConfig.validation.providedVariableBlocked':
    'Web.Casa provides this variable automatically at deployment',

  // TemplateConfigurator.tsx - repository preview
  'templateConfig.repoPreview.label': 'Repository will be created at:',
  'templateConfig.repoPreview.linkTitle':
    'Preview (will not exist until created)',

  // TemplateConfigurator.tsx - runtime profile summary
  'templateConfig.runtimeSummary.cpuRequested': '{{value}} CPU requested',
  'templateConfig.runtimeSummary.cpuRequestInherited': 'CPU request inherited',
  'templateConfig.runtimeSummary.cpuUncapped': 'CPU uncapped',
  'templateConfig.runtimeSummary.cpuLimit': '{{value}} CPU limit',
  'templateConfig.runtimeSummary.cpuLimitInherited': 'CPU limit inherited',
  'templateConfig.runtimeSummary.memoryRequested': '{{value}} memory requested',
  'templateConfig.runtimeSummary.memoryRequestInherited':
    'Memory request inherited',
  'templateConfig.runtimeSummary.memoryUncapped': 'Memory uncapped',
  'templateConfig.runtimeSummary.memoryLimit': '{{value}} memory limit',
  'templateConfig.runtimeSummary.memoryLimitInherited':
    'Memory limit inherited',

  // TemplateConfigurator.tsx - toasts
  'templateConfig.toast.createdRetryDeploy':
    'Service "{{name}}" was created, but deployment must be retried.',
  'templateConfig.toast.createdSuccess':
    'Service "{{name}}" created successfully!',
  'templateConfig.toast.unknownError': 'Unknown error',
  'templateConfig.toast.createFailed': 'Failed to create service: {{message}}',
  'templateConfig.toast.databaseConflictTitle':
    'A compatible database is already selected',
  'templateConfig.toast.databaseConflictDescription':
    '{{name}} already provides this database variable namespace. Deselect it first.',
  'templateConfig.toast.databaseReplaced': '{{name}} replaces {{replaced}}',
  'templateConfig.toast.waitDatabases':
    'Wait for the database list to finish loading.',
  'templateConfig.toast.reloadDatabases':
    'Reload the database list before creating this service.',
  'templateConfig.toast.waitProvidedVars':
    'Wait for the provided environment variables to load.',
  'templateConfig.toast.removeManagedVar':
    'Remove the environment variable managed by Web.Casa.',
  'templateConfig.toast.missingRequiredDatabases':
    'Select {{databases}} before creating this service.',
  'templateConfig.toast.reviewHighlightedFields':
    'Review the highlighted fields before creating your service.',

  // TemplateConfigurator.tsx - template info header
  'templateConfig.header.featuresLabel': 'Features:',
  'templateConfig.header.requires': 'Requires: {{services}}',

  // TemplateConfigurator.tsx - service configuration card
  'templateConfig.serviceConfig.title': 'Service configuration',
  'templateConfig.serviceConfig.description': 'Configure your new service',
  'templateConfig.serviceConfig.nameLabel': 'Service name',
  'templateConfig.serviceConfig.namePlaceholder': 'My Awesome Service',

  // TemplateConfigurator.tsx - image runtime section
  'templateConfig.runtime.instantDeployTitle':
    'Deploys instantly from a prebuilt image',
  'templateConfig.runtime.pullsPrefix': 'Web.Casa pulls',
  'templateConfig.runtime.pullsSuffix': 'with no build step or Git account.',
  'templateConfig.runtime.configure': 'Configure',
  'templateConfig.runtime.defaultsTitle': 'Runtime defaults',
  'templateConfig.runtime.defaultsDescription':
    'Applied before the first deployment. Operator resource ceilings still apply.',
  'templateConfig.runtime.resetDefaults': 'Reset defaults',
  'templateConfig.runtime.imageLabel': 'Container image',
  'templateConfig.runtime.imageDescription':
    'Pin a version or digest for repeatable deployments.',
  'templateConfig.runtime.commandLabel': 'Container command',
  'templateConfig.runtime.commandDescription':
    "One argument per line. Leave empty to use the image's default command.",
  'templateConfig.runtime.cpuRequestLabel': 'CPU request',
  'templateConfig.runtime.cpuRequestDescription': 'Guaranteed CPU cores',
  'templateConfig.runtime.cpuLimitLabel': 'CPU limit',
  'templateConfig.runtime.cpuLimitDescription': 'Maximum cores; 0 is uncapped',
  'templateConfig.runtime.memoryRequestLabel': 'Memory request',
  'templateConfig.runtime.memoryRequestDescription': 'Guaranteed memory in MiB',
  'templateConfig.runtime.memoryLimitLabel': 'Memory limit',
  'templateConfig.runtime.memoryLimitDescription': 'Maximum MiB; 0 is uncapped',
  'templateConfig.runtime.portLabel': 'Container port',
  'templateConfig.runtime.portDescription': 'Receives public traffic',
  'templateConfig.runtime.healthCheckPathLabel': 'Health-check path',
  'templateConfig.runtime.healthCheckPathDescription':
    'Relative HTTP path used for readiness',

  // TemplateConfigurator.tsx - git source & repository
  'templateConfig.git.sourceLabel': 'Source',
  'templateConfig.git.publicSourceTitle':
    "Deploy from the template's public source",
  'templateConfig.git.publicSourceDescPrefix':
    'No Git account needed — Web.Casa deploys directly from the template repository. Want your own copy to push to?',
  'templateConfig.git.connectProviderLink': 'Connect a Git provider',
  'templateConfig.git.publicSourceDescSuffix': 'to fork it instead.',
  'templateConfig.git.providerLabel': 'Git provider',
  'templateConfig.git.connectedAccountDescription':
    'A new repository will be created in your connected Git account',
  'templateConfig.git.selectedAccountDescription':
    'A new repository will be created in your selected Git account',
  'templateConfig.git.selectConnectionPlaceholder':
    'Select a Git provider connection',
  'templateConfig.git.repositoryNameLabel': 'Repository name',
  'templateConfig.git.repositoryNameDescription':
    'This will be the name of the new repository created from the template',
  'templateConfig.git.repositoryOwnerLabel': 'Repository owner',
  'templateConfig.git.repositoryOwnerPlaceholder': 'Select repository owner',
  'templateConfig.git.personalAccount': 'Personal Account',
  'templateConfig.git.personalAccountHint': '(Your personal repositories)',
  'templateConfig.git.organizationHint': '(Organization)',
  'templateConfig.git.repositoryOwnerDescription':
    'Choose where to create the repository',
  'templateConfig.git.privateRepoLabel': 'Private repository',
  'templateConfig.git.privateRepoDescription': 'Create a private repository',
  'templateConfig.git.autoDeployLabel': 'Automatic deployments',
  'templateConfig.git.autoDeployDescription': 'Deploy when code is pushed',

  // TemplateConfigurator.tsx - databases
  'templateConfig.databases.title': 'Databases',
  'templateConfig.databases.description':
    'Link a managed database or storage resource. Connection variables are injected automatically.',
  'templateConfig.databases.addButton': 'Add database',
  'templateConfig.databases.replacesExisting': 'New one replaces {{name}}',
  'templateConfig.databases.loading': 'Loading available databases…',
  'templateConfig.databases.loadError':
    'Could not load your databases. Retry before creating or selecting one to avoid duplicates.',
  'templateConfig.databases.retry': 'Retry',
  'templateConfig.databases.requiredTitle': 'Required for this template',
  'templateConfig.databases.requiredDescription':
    'Select a compatible database or create one here. Web.Casa will attach it and inject its connection variables.',
  'templateConfig.databases.badgeSelected': 'Selected',
  'templateConfig.databases.badgeRequired': 'Required',
  'templateConfig.databases.linkedAutomatically':
    '{{names}} will be linked automatically.',
  'templateConfig.databases.selectExisting':
    'Select an existing {{label}} database:',
  'templateConfig.databases.selectService': 'Select {{name}}',
  'templateConfig.databases.noneOfTypeYet':
    'You do not have a {{label}} database yet.',
  'templateConfig.databases.createService': 'Create {{label}}',
  'templateConfig.databases.noBuiltInCreator':
    'No built-in creator is available for this service type. Add a compatible service before continuing.',
  'templateConfig.databases.serviceMeta': '{{type}} · Created {{date}}',
  'templateConfig.databases.emptyTitle': 'No databases available',
  'templateConfig.databases.emptyDescription':
    'Create a database using the button above',
  'templateConfig.databases.createdSuccess':
    'Database "{{name}}" created successfully!',

  // TemplateConfigurator.tsx - environment variables
  'templateConfig.envVars.title': 'Environment variables',
  'templateConfig.envVars.description':
    'All values are encrypted at rest. Mark a variable as secret only when it needs stricter masking, permission checks, and audited reveals.',
  'templateConfig.envVars.addButton': 'Add variable',
  'templateConfig.envVars.missingRequired':
    'Missing required variables: {{names}}',
  'templateConfig.envVars.columnVariable': 'Variable',
  'templateConfig.envVars.columnValue': 'Value',
  'templateConfig.envVars.columnAccess': 'Access',
  'templateConfig.envVars.required': 'Required',
  'templateConfig.envVars.enterRepoNameFirst': 'Enter a repository name first',
  'templateConfig.envVars.generateFailed': 'Could not generate value',
  'templateConfig.envVars.valuePlaceholder': 'Enter value',
  'templateConfig.envVars.generateFromRepoTitle':
    'Generate from repository name',
  'templateConfig.envVars.generateRandomTitle': 'Generate random value',
  'templateConfig.envVars.hideSecretAria': 'Hide secret value',
  'templateConfig.envVars.showSecretAria': 'Show secret value',
  'templateConfig.envVars.secretLabel': 'Secret',
  'templateConfig.envVars.removeAria': 'Remove environment variable {{index}}',
  'templateConfig.envVars.removeTitle': 'Remove variable',
  'templateConfig.envVars.emptyTitle': 'No environment variables configured',
  'templateConfig.envVars.emptyDescription':
    'Add app configuration or credentials if this template needs them',
  'templateConfig.envVars.addFirstButton': 'Add your first variable',

  // TemplateConfigurator.tsx - actions
  'templateConfig.actions.willJoinGroup':
    'This service will be added to {{name}}',
  'templateConfig.actions.cancel': 'Cancel',
  'templateConfig.actions.creating': 'Creating Service...',
  'templateConfig.actions.create': 'Create service from template',
  'templateConfig.noTarget.title': 'No deployment target selected',
  'templateConfig.noTarget.noTargetsBody':
    'This control plane has no local Docker or worker node. Add and select an SSH server, or add a worker node before creating this service.',
  'templateConfig.noTarget.selectSshBody':
    'This control plane has no local Docker or worker node. Select a verified SSH server above before creating this service.',
  'templateConfig.noTarget.managedDbNote':
    'Managed databases require a worker node or an existing linked database.',
  'templateConfig.noTarget.addSshServer': 'Add SSH server',
  'templateConfig.noTarget.addWorkerNode': 'Add worker node',
  'templateConfig.noTarget.toastBlocked':
    'Select a deployment target (SSH server or worker node) before creating this service.',
  'templateConfig.sourceBuildWorkerRequired.title':
    'Build worker node required',
  'templateConfig.sourceBuildWorkerRequired.body':
    'Source-build templates require a worker node to build the container image, even when deploying to an SSH server. Prebuilt container-image templates can deploy directly over SSH without a worker node.',
  'templateConfig.sourceBuildWorkerRequired.toastBlocked':
    'Add a worker node to build this source-based template before creating it.',

  // Built-in template descriptions (by slug)
  'templateCatalog.desc.browserless':
    'Remote Chromium for Playwright, Puppeteer, screenshots, PDFs, and browser automation. Review Browserless licensing for commercial or proprietary workloads.',
  'templateCatalog.desc.keycloak':
    'Production-ready identity and access management backed by a Web.Casa-managed PostgreSQL database.',
  'templateCatalog.desc.nextjs-docs-template':
    'A modern documentation site template with syntax highlighting, dark mode, and responsive design',
  'templateCatalog.desc.nextjs-saas-starter':
    'A complete SaaS starter kit with authentication, billing, and database integration',
  'templateCatalog.desc.observability-starter':
    'Cadence — a mock revenue-analytics SaaS pre-wired with analytics, error tracking, distributed tracing, and a Postgres database. Hit Simulate to watch the funnel fill Web.Casa in one deploy.',
  'templateCatalog.desc.restate-workflow-engine':
    'Self-hosted Restate with persistent storage, bounded resources and a password-protected console. Separate from Web.Casa durable workflows; use the upstream SDK and back up its named volumes.',
  'templateCatalog.desc.temporal-workflow-engine':
    'Self-hosted Temporal with persistent storage, bounded resources and a password-protected console. Separate from Web.Casa durable workflows; use the upstream SDK and back up its named volumes.',

  // Built-in template tags
  'templateCatalog.tag.browser-automation': 'browser-automation',
  'templateCatalog.tag.chromium': 'chromium',
  'templateCatalog.tag.playwright': 'playwright',
  'templateCatalog.tag.puppeteer': 'puppeteer',
  'templateCatalog.tag.scraping': 'scraping',
  'templateCatalog.tag.authentication': 'authentication',
  'templateCatalog.tag.identity': 'identity',
  'templateCatalog.tag.security': 'security',
  'templateCatalog.tag.sso': 'sso',
  'templateCatalog.tag.docs': 'docs',
  'templateCatalog.tag.nextjs': 'nextjs',
  'templateCatalog.tag.typescript': 'typescript',
  'templateCatalog.tag.tailwind': 'tailwind',
  'templateCatalog.tag.documentation': 'documentation',
  'templateCatalog.tag.saas': 'saas',
  'templateCatalog.tag.fullstack': 'fullstack',
  'templateCatalog.tag.demo': 'demo',
  'templateCatalog.tag.observability': 'observability',
  'templateCatalog.tag.analytics': 'analytics',
  'templateCatalog.tag.getting-started': 'getting-started',
  'templateCatalog.tag.workflows': 'workflows',
  'templateCatalog.tag.restate': 'restate',
  'templateCatalog.tag.temporal': 'temporal',
  'templateCatalog.tag.durable-execution': 'durable-execution',

  // Built-in template env var descriptions
  'templateCatalog.env.TOKEN':
    'Access token required by every Browserless API and WebSocket connection',
  'templateCatalog.env.EXTERNAL':
    'Public Web.Casa URL used when Browserless generates HTTP and WebSocket endpoints',
  'templateCatalog.env.CONCURRENT':
    'Maximum simultaneous browser sessions; raise this together with CPU and memory',
  'templateCatalog.env.KC_DB': 'Keycloak database vendor',
  'templateCatalog.env.KC_BOOTSTRAP_ADMIN_USERNAME':
    'Initial administrator username',
  'templateCatalog.env.KC_BOOTSTRAP_ADMIN_PASSWORD':
    'Initial administrator password',
  'templateCatalog.env.KC_HOSTNAME_STRICT':
    'Resolve the public hostname from Web.Casa reverse-proxy headers',
  'templateCatalog.env.KC_HTTP_ENABLED':
    'Allow HTTP between the Web.Casa proxy and Keycloak',
  'templateCatalog.env.KC_PROXY_HEADERS':
    'Trust the reverse proxy forwarding headers supplied by Web.Casa',
  'templateCatalog.env.NEXTAUTH_SECRET': 'Secret for NextAuth.js sessions',
  'templateCatalog.env.NEXTAUTH_URL':
    'Base URL for authentication callbacks',
  'templateCatalog.env.STRIPE_SECRET_KEY': 'Stripe secret API key',
  'templateCatalog.env.STRIPE_WEBHOOK_SECRET': 'Stripe webhook signing secret',
  'templateCatalog.env.STRIPE_PRICE_ID': 'Stripe price ID for subscription',
  'templateCatalog.env.ENGINE_USER':
    'Console and ingress Basic Auth username',
  'templateCatalog.env.ENGINE_PASSWORD':
    'Console password; at least 24 characters. Store this before sharing access.',
  'templateCatalog.env.DATABASE_PASSWORD':
    'Internal PostgreSQL password. Preserve it when redeploying with the existing volume.',
} as const
