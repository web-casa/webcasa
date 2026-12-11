// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enProjectConfigurators = {
  // addServiceTypes.ts & template-service-requirements.ts
  'projectAddService.postgres.name': 'PostgreSQL',
  'projectAddService.postgres.description': 'Reliable Relational Database',
  'projectAddService.mariadb.name': 'MariaDB',
  'projectAddService.mariadb.description': 'MySQL-compatible Database',
  'projectAddService.mongodb.name': 'MongoDB',
  'projectAddService.mongodb.description': 'NoSQL Document Database',
  'projectAddService.redis.name': 'Redis',
  'projectAddService.redis.description': 'In-Memory Data Store',
  'projectAddService.s3.name': 'S3 / RustFS',
  'projectAddService.s3.description': 'S3-compatible Object Storage',

  // ExternalProjectConfigurator.tsx
  'projectExternalConfig.nameRequired': 'Give the service a name.',
  'projectExternalConfig.heading': 'Track an app hosted elsewhere',
  'projectExternalConfig.description':
    'For an app on Vercel, Netlify, a VPS or anywhere else. Web.Casa receives its analytics, session replays, errors and traces, but never deploys it. The service is labelled External; you can let Web.Casa host it later in its settings.',
  'projectExternalConfig.nameLabel': 'Service name',
  'projectExternalConfig.namePlaceholder': 'marketing-site',
  'projectExternalConfig.createErrorFallback':
    'The service could not be created.',
  'projectExternalConfig.cancel': 'Cancel',
  'projectExternalConfig.createService': 'Create service',

  // ManualProjectConfigurator.tsx
  'projectManualConfig.sourceType.label': 'Deployment method',
  'projectManualConfig.sourceType.recommended': 'Recommended',
  'projectManualConfig.sourceType.selected': 'Selected',
  'projectManualConfig.sourceType.manual.name': 'Flexible',
  'projectManualConfig.sourceType.manual.description':
    'Deploy via Docker images, static files, or Git - switch anytime',
  'projectManualConfig.sourceType.dockerImage.name': 'Docker Image Only',
  'projectManualConfig.sourceType.dockerImage.description':
    'Locked to Docker image deployments only',
  'projectManualConfig.sourceType.staticFiles.name': 'Static Files Only',
  'projectManualConfig.sourceType.staticFiles.description':
    'Locked to static file deployments only',
  'projectManualConfig.validation.nameRequired': 'Service name is required',
  'projectManualConfig.validation.portInvalid': 'Enter a valid port number',
  'projectManualConfig.validation.portInteger': 'Port must be a whole number',
  'projectManualConfig.validation.portRange':
    'Port must be between 1 and 65535',
  'projectManualConfig.validation.providedVariableBlocked':
    'Web.Casa provides this variable automatically at deployment',
  'projectManualConfig.toast.deployingTo': 'Deploying to {{environment}}',
  'projectManualConfig.toast.noEnvironment':
    'The service has no environment to deploy the image to. Create one, then deploy from the Deployments tab.',
  'projectManualConfig.toast.unknownError': 'unknown error',
  'projectManualConfig.toast.deployStartFailed':
    'Service created, but the image deployment did not start: {{detail}}',
  'projectManualConfig.toast.createErrorTitle': 'Failed to create service',
  'projectManualConfig.toast.serviceCreated': 'Service created',
  'projectManualConfig.toast.databaseConflictTitle':
    'A compatible database is already selected',
  'projectManualConfig.toast.databaseConflictDesc':
    '{{name}} already provides this database variable namespace. Deselect it first.',
  'projectManualConfig.toast.databaseReplaced':
    '{{name}} replaces {{replaced}}',
  'projectManualConfig.toast.waitProvidedVars':
    'Wait for the provided environment variables to load.',
  'projectManualConfig.toast.removeManagedVar':
    'Remove the environment variable managed by Web.Casa.',
  'projectManualConfig.config.nameLabel': 'Service name',
  'projectManualConfig.config.namePlaceholder': 'my-awesome-project',
  'projectManualConfig.config.imageLabel': 'Docker Image (Optional)',
  'projectManualConfig.config.imagePlaceholder':
    'nginx:latest or ghcr.io/org/image:tag',
  'projectManualConfig.config.imageHintManual':
    'Optionally specify an image for your first deployment. You can also deploy via static files or configure git later.',
  'projectManualConfig.config.imageHintDocker':
    'You can specify an initial image now or configure it later via the API',
  'projectManualConfig.config.staticFilesNotice':
    "After creating the service, you'll be able to upload your static files (tar.gz or zip) through the service dashboard or API.",
  'projectManualConfig.config.flexibleAlertLead': 'Flexible service:',
  'projectManualConfig.config.flexibleAlertIntro':
    'After creation, you can deploy using any method:',
  'projectManualConfig.config.flexibleItemDocker':
    'Docker images from any registry',
  'projectManualConfig.config.flexibleItemStatic':
    'Static files (tar.gz or zip uploads)',
  'projectManualConfig.config.flexibleItemGit':
    'Git repository (configure later in service settings)',
  'projectManualConfig.config.containerPortLabel': 'Container Port',
  'projectManualConfig.config.appPortLabel': 'Application port',
  'projectManualConfig.config.portHintDocker':
    'Port your container exposes (will be auto-detected from EXPOSE if not set)',
  'projectManualConfig.config.portHintStatic':
    'Port for serving static files (default: 3000)',
  'projectManualConfig.config.portHintManual':
    'Port your application listens on (default: 3000)',
  'projectManualConfig.databases.addButton': 'Add database',
  'projectManualConfig.databases.replacesExisting': 'New one replaces {{name}}',
  'projectManualConfig.databases.loadingAria': 'Loading databases',
  'projectManualConfig.databases.loadError': 'Databases could not be loaded.',
  'projectManualConfig.databases.tryAgain': 'Try again',
  'projectManualConfig.databases.existingHeading': 'Existing databases',
  'projectManualConfig.databases.serviceMeta': '{{type}} • Created {{date}}',
  'projectManualConfig.databases.newlyLinked.one':
    '{{count}} new database will be linked to this service',
  'projectManualConfig.databases.newlyLinked.other':
    '{{count}} new databases will be linked to this service',
  'projectManualConfig.databases.emptyTitle': 'No databases configured yet',
  'projectManualConfig.databases.emptyDesc':
    'Add PostgreSQL, Redis, MongoDB, or object storage when your app needs it',
  'projectManualConfig.databases.createdSuccess':
    'Database "{{name}}" created successfully!',
  'projectManualConfig.envVars.skippedToast.one':
    'Skipped {{count}} variable provided automatically by Web.Casa',
  'projectManualConfig.envVars.skippedToast.other':
    'Skipped {{count}} variables provided automatically by Web.Casa',
  'projectManualConfig.envVars.itemBadge': 'Variable {{index}}',
  'projectManualConfig.envVars.removeAria':
    'Remove environment variable {{index}}',
  'projectManualConfig.envVars.removeTitle': 'Remove variable',
  'projectManualConfig.envVars.keyLabel': 'Key',
  'projectManualConfig.envVars.valueLabel': 'Value',
  'projectManualConfig.envVars.valuePlaceholder': 'Enter value',
  'projectManualConfig.envVars.hideSecretAria': 'Hide secret value',
  'projectManualConfig.envVars.showSecretAria': 'Show secret value',
  'projectManualConfig.envVars.treatAsSecret': 'Treat as secret',
  'projectManualConfig.envVars.treatAsSecretDesc':
    'All values are encrypted at rest. Enable this for stricter masking, permission checks, and audited reveals.',
  'projectManualConfig.envVars.emptyTitle':
    'No environment variables configured',
  'projectManualConfig.envVars.emptyDesc':
    'Add one manually or import an existing .env file',
  'projectManualConfig.envVars.addFirstButton': 'Add your first variable',
  'projectManualConfig.envVars.importButton': 'Import .env',
  'projectManualConfig.envVars.addButton': 'Add variable',
  'projectManualConfig.card.sourceTypeTitle': 'Deployment method',
  'projectManualConfig.card.sourceTypeDesc':
    'Choose how you want to deploy your application',
  'projectManualConfig.card.configTitle': 'Service configuration',
  'projectManualConfig.card.configDesc': 'Configure your service settings',
  'projectManualConfig.card.databasesTitle': 'Databases',
  'projectManualConfig.card.databasesDesc':
    'Link a managed database or storage resource. Connection variables are injected automatically.',
  'projectManualConfig.card.envVarsTitle': 'Environment variables',
  'projectManualConfig.card.envVarsDesc':
    'Add app configuration and credentials. Database connection variables above are included automatically.',
  'projectManualConfig.actions.cancel': 'Cancel',
  'projectManualConfig.actions.creating': 'Creating service...',
  'projectManualConfig.actions.create': 'Create service',

  // MonitorProjectForm.tsx
  'projectMonitorForm.formAria': 'Create monitoring project',
  'projectMonitorForm.title': 'Monitor an existing application',
  'projectMonitorForm.description':
    'Collect analytics, errors, and traces from an application running anywhere. No repository or deployment required.',
  'projectMonitorForm.nameLabel': 'Project name',
  'projectMonitorForm.namePlaceholder': 'My application',
  'projectMonitorForm.nextStepHint':
    'Next, choose an SDK or OpenTelemetry integration. You can add hosting to this project later and keep your collected data.',
  'projectMonitorForm.createErrorFallback':
    'Could not create the project. Check your permissions and try again.',
  'projectMonitorForm.creating': 'Creating project…',
  'projectMonitorForm.submit': 'Create monitoring project',

  // ProjectRuntime.tsx
  'projectRuntime.emptyTitle': 'No runtime logs available',
  'projectRuntime.emptyDescription':
    'Runtime logs will appear here after your first deployment.',
  'projectRuntime.goToDeployments': 'Go to deployments',
  'projectRuntime.logModeAria': 'Log mode',
  'projectRuntime.modeLive': 'Live',
  'projectRuntime.modeHistory': 'History',

  // LogIngestBudgetNotice.tsx
  'projectLogBudget.notice.linesPerSec': '{{count}} lines/s',
  'projectLogBudget.notice.budgetJoin': '{{lines}} and {{bytes}}',
  'projectLogBudget.notice.noLimit': 'no limit',
  'projectLogBudget.notice.projectFallback': 'project #{{id}}',
  'projectLogBudget.notice.databaseService': 'database service',
  'projectLogBudget.notice.sourceWithNode':
    '{{service}} ({{owner}}) on {{node}}',
  'projectLogBudget.notice.sourceWithoutNode': '{{service}} ({{owner}})',
  'projectLogBudget.notice.title.one':
    '1 container is logging faster than its ingestion budget',
  'projectLogBudget.notice.title.other':
    '{{count}} containers are logging faster than their ingestion budget',
  'projectLogBudget.notice.summary':
    "Each container may store {{budget}} (bursts of up to {{burstSeconds}}s pass). Lines over that are dropped, not stored, and each gap is marked by a notice in the container's own log.",
  'projectLogBudget.notice.loggingRate':
    'logging ~{{lines}} lines/s ({{bytes}})',
  'projectLogBudget.notice.quietNow': 'quiet now',
  'projectLogBudget.notice.droppedSince':
    '{{count}} lines dropped since {{time}}',
  'projectLogBudget.notice.ownBudget': ' · own budget: {{budget}}',
  'projectLogBudget.notice.andMore': 'and {{count}} more.',
  'projectLogBudget.notice.serviceActionBefore':
    'Make the container log less, or ',
  'projectLogBudget.notice.serviceActionLink':
    "change this service's ingestion budget",
  'projectLogBudget.notice.serviceActionAfter': '.',
  'projectLogBudget.notice.globalActionBefore':
    'Make the container log less, or ',
  'projectLogBudget.notice.globalActionLink':
    'change the ingestion budget in Settings',
  'projectLogBudget.notice.globalActionAfter':
    '. A project or managed service with its own budget changes it in its own settings.',

  // ProjectSelect.tsx
  'projectSelect.allServices': 'All services',
  'projectSelect.placeholder': 'Select service…',
  'projectSelect.filterPlaceholder': 'Filter by name or slug…',
  'projectSelect.refreshTitle': 'Refresh services',
  'projectSelect.loadError': 'Failed to load services',
  'projectSelect.retry': 'Retry',
  'projectSelect.empty': 'No services found.',

  // ProjectTour.tsx
  'projectTour.step.overview.title': 'Overview',
  'projectTour.step.overview.body':
    'Your service home — deployments, status and setup all live here.',
  'projectTour.step.deployments.title': 'Deployments',
  'projectTour.step.deployments.body':
    'Track builds, roll back releases, and configure environments and build settings.',
  'projectTour.step.logs.title': 'Runtime logs',
  'projectTour.step.logs.body':
    'Live logs streamed straight from your running containers and HTTP requests.',
  'projectTour.step.variables.title': 'Environment variables',
  'projectTour.step.variables.body':
    'Manage secrets, environment variables, and deployment tokens across environments.',
  'projectTour.progress': 'Quick tour · {{current}}/{{total}}',
  'projectTour.closeAria': 'Close tour',
  'projectTour.back': 'Back',
  'projectTour.next': 'Next',
  'projectTour.done': 'Done',

  // IntegrationBadge.tsx
  'projectIntegrationBadge.overriddenAria':
    'Overridden — {{name}} would provide this variable',
  'projectIntegrationBadge.fromAria': 'From {{name}}',
  'projectIntegrationBadge.shadowed': 'Shadowed by manual value',

  // DeliveryProjectOption.tsx
  'projectDeliveryOption.toastCreated':
    'Cloudflare delivery profile created and selected',
  'projectDeliveryOption.toastCreateError':
    'Could not create the Cloudflare delivery profile: {{error}}',
  'projectDeliveryOption.title': 'Delivery provider',
  'projectDeliveryOption.description':
    'Choose the default for this project. You can change it later in Domains; existing domain bindings keep their applied configuration.',
  'projectDeliveryOption.cloudflareProfileHint':
    'Cloudflare DNS is connected. Cloudflare delivery also needs a delivery profile, which has nothing else to configure.',
  'projectDeliveryOption.createCloudflareProfile': 'Create Cloudflare profile',
  'projectDeliveryOption.setupCloudflare': 'Set up Cloudflare',
  'projectDeliveryOption.setupBunny': 'Set up bunny.net',
  'projectDeliveryOption.loadError': 'Could not load delivery availability.',
  'projectDeliveryOption.cloudflareChoiceHint':
    'DNS connected. Create the profile above to use it.',

  // ProjectConfigurator - Compose file & service filter
  'projectConfigurator.compose.servicesInFile': 'Services in this file',
  'projectConfigurator.compose.databaseTooltip':
    "This looks like a database container — it won't have Web.Casa backup/restore. Consider excluding it and using a Web.Casa-managed database instead.",
  'projectConfigurator.compose.uncheckedExcludedHint':
    'Unchecked services are excluded from deployment entirely.',
  'projectConfigurator.compose.filePathLabel': 'Compose file path',
  'projectConfigurator.compose.backToDetected': 'Back to detected files',
  'projectConfigurator.compose.filePathHint':
    'Path to your compose file (e.g., docker-compose.yml, compose.yaml).',
  'projectConfigurator.compose.readingServices':
    'Reading services from compose file…',
  'projectConfigurator.compose.fileLabel': 'Compose file',
  'projectConfigurator.compose.enterCustomPath': 'Enter custom path',
  'projectConfigurator.compose.filesFoundOne':
    '{{count}} compose file found. Each service with exposed ports gets a subdomain automatically.',
  'projectConfigurator.compose.filesFoundOther':
    '{{count}} compose files found. Each service with exposed ports gets a subdomain automatically.',
} as const
