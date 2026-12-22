// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enTemplatesMultiAndGlobal = {
  // Multi-service template validation & source labels (multi-service-template.ts)
  'multiTemplate.validation.projectNameRequired': 'Project name is required',
  'multiTemplate.validation.projectNameAlphanumeric':
    'Use at least one letter or number',
  'multiTemplate.validation.projectNameMaxLength': 'Use at most 100 characters',
  'multiTemplate.validation.chooseProject': 'Choose a project',
  'multiTemplate.validation.serviceNameRequired': 'Service name is required',
  'multiTemplate.validation.serviceNameUnique':
    'Each service needs its own name',
  'multiTemplate.validation.variableRequired': 'A value is required',
  'multiTemplate.validation.chooseDatabase': 'Choose a database to link',
  'multiTemplate.source.image': 'Image {{image}}',
  'multiTemplate.source.buildsFromGitInDir':
    'Builds from {{url}} in {{directory}}',
  'multiTemplate.source.buildsFromGit': 'Builds from {{url}}',
  'multiTemplate.source.buildsFromSourceInDir':
    'Builds from source in {{directory}}',
  'multiTemplate.source.buildsFromSource': 'Builds from source',

  // Multi-service template configurator (MultiServiceTemplateConfigurator.tsx)
  'multiTemplate.header.features': 'Features:',
  'multiTemplate.project.title': 'Project',
  'multiTemplate.project.description':
    'The {{services}} of this template share routes and variables, so they go into one project.',
  'multiTemplate.project.newTitle': 'New project',
  'multiTemplate.project.newDescription': 'Create a project for these services',
  'multiTemplate.project.existingTitle': 'Existing project',
  'multiTemplate.project.existingDescription':
    'Add the services to a project you have',
  'multiTemplate.project.nameLabel': 'Project name',
  'multiTemplate.project.namePlaceholder': 'My project',
  'multiTemplate.project.addressLabel': 'Project address:',
  'multiTemplate.project.chooseLabel': 'Choose a project',
  'multiTemplate.groupPicker.loadFailed': 'Your projects could not be loaded.',
  'multiTemplate.groupPicker.empty': 'You have no projects yet.',
  'multiTemplate.groupPicker.createNew': 'Create a new project',
  'multiTemplate.services.title': 'Services',
  'multiTemplate.services.descriptionSourceWithUrl':
    "Services that build from source deploy from the template's public repository ({{url}}).",
  'multiTemplate.services.descriptionSource':
    "Services that build from source deploy from the template's public repository.",
  'multiTemplate.services.descriptionPrebuilt':
    'Each service runs a prebuilt image.',
  'multiTemplate.services.port': 'Port {{port}}',
  'multiTemplate.services.usesDatabases': 'Uses {{databases}}',
  'multiTemplate.services.nameLabel': 'Service name',
  'multiTemplate.routes.title': 'Routes',
  'multiTemplate.routes.onSource': 'on {{source}}',
  'multiTemplate.routes.prefixRemoved': '(prefix removed)',
  'multiTemplate.databases.title': 'Databases',
  'multiTemplate.databases.description':
    'Create a new managed database or link one you have. Its connection variables are injected into the services that use it.',
  'multiTemplate.databases.usedBy': 'used by {{services}}',
  'multiTemplate.databases.createTitle': 'Create a new {{label}} database',
  'multiTemplate.databases.createDescription':
    'Web.Casa creates it with default settings',
  'multiTemplate.databases.existingTitle': 'Link an existing one',
  'multiTemplate.databases.existingDescription':
    'Share a {{label}} database you already have',
  'multiTemplate.databases.loadFailed': 'Your databases could not be loaded.',
  'multiTemplate.databases.empty':
    'You have no {{label}} database yet. Choose "Create a new {{label}} database" instead.',
  'multiTemplate.variables.title': 'Environment variables',
  'multiTemplate.variables.description':
    'All values are encrypted at rest. Required values are marked with *; generated secrets are filled in for you. You can add more variables after the services are created.',
  'multiTemplate.variables.sharedTitle': 'Shared by all services',
  'multiTemplate.variables.sharedDescription':
    'Saved as project variables, so every service of the project receives them. An existing project keeps the values it already defines.',
  'multiTemplate.variables.enterServiceNameFirst': 'Enter a service name first',
  'multiTemplate.variables.generateFailed': 'Could not generate a value',
  'multiTemplate.variables.required': 'Required',
  'multiTemplate.variables.requiredSrOnly': '(required)',
  'multiTemplate.variables.valueAria': 'Value of {{name}}',
  'multiTemplate.variables.valuePlaceholder': 'Enter value',
  'multiTemplate.variables.generateFromServiceName':
    'Generate from the service name',
  'multiTemplate.variables.generateRandom': 'Generate a random value',
  'multiTemplate.variables.generateAria': 'Generate a value for {{name}}',
  'multiTemplate.variables.hideSecret': 'Hide secret value',
  'multiTemplate.variables.showSecret': 'Show secret value',
  'multiTemplate.variables.secretLabel': 'Secret',
  'multiTemplate.error.notCreatedTitle': 'The services were not created',
  'multiTemplate.error.createFailed': 'The template could not be created.',
  'multiTemplate.error.pollLostTrack':
    'Lost track of #{{id}}. It may still be running on the server.',
  'multiTemplate.error.missingRequiredValues':
    'Missing required values: {{values}}',
  'multiTemplate.footer.willBeAddedTo':
    'These services will be added to {{group}}.',
  'multiTemplate.actions.cancel': 'Cancel',
  'multiTemplate.actions.retry': 'Retry',
  'multiTemplate.actions.createServices': 'Create {{services}}',
  'multiTemplate.noTarget.title': 'No deployment target selected',
  'multiTemplate.noTarget.noTargetsBody':
    'This control plane has no local Docker or worker node. Add and select an SSH server, or add a worker node before creating these services.',
  'multiTemplate.noTarget.selectSshBody':
    'This control plane has no local Docker or worker node. Select a verified SSH server above before creating these services.',
  'multiTemplate.noTarget.managedDbNote':
    'Managed databases require a worker node or an existing linked database.',
  'multiTemplate.noTarget.addSshServer': 'Add SSH server',
  'multiTemplate.noTarget.addWorkerNode': 'Add worker node',
  'multiTemplate.noTarget.toastBlocked':
    'Select a deployment target (SSH server or worker node) before creating these services.',
  'multiTemplate.sourceBuildWorkerRequired.title': 'Build worker node required',
  'multiTemplate.sourceBuildWorkerRequired.body':
    'One or more services in this template build from source and require a worker node to build the image, even when deploying to an SSH server. Prebuilt container-image templates can deploy directly over SSH without a worker node.',
  'multiTemplate.sourceBuildWorkerRequired.toastBlocked':
    'Add a worker node to build this template before creating these services.',
  'multiTemplate.managedDbWorkerRequired.title':
    'Worker node required for new managed databases',
  'multiTemplate.managedDbWorkerRequired.body':
    'Creating a new managed database requires local Docker or a worker node. Link an existing database above, or add a worker node before creating these services.',
  'multiTemplate.managedDbWorkerRequired.toastBlocked':
    'Add a worker node or link an existing database before creating these services.',
  'multiTemplate.toast.ready': '{{name}} is ready: {{services}} created',
  'multiTemplate.toast.retryFailed': '#{{id}} could not be retried.',
  'multiTemplate.toast.reviewHighlighted':
    'Review the highlighted fields before creating the services.',
  'multiTemplate.toast.runningInBackground':
    '{{name}} keeps being created on the server. Its progress is shown on the project page.',
  'multiTemplate.progress.readyTitle': '{{name}} is ready',
  'multiTemplate.progress.stoppedTitle': 'Creating {{name}} stopped',
  'multiTemplate.progress.creatingTitle': 'Creating {{name}}',
  'multiTemplate.progress.subtitle': '#{{id}} · {{services}}',
  'multiTemplate.progress.subtitleInGroup':
    '#{{id}} · {{services}} in {{group}}',
  'multiTemplate.progress.openGroup': 'Open {{name}}',
  'multiTemplate.progress.openServices': 'Open services',
  'multiTemplate.progress.opening': 'Opening the project…',
  'multiTemplate.progress.interruptedTitle':
    'The server restarted before it finished',
  'multiTemplate.progress.stepFailedTitle': '"{{label}}" failed',
  'multiTemplate.progress.genericFailedTitle': 'A step failed',
  'multiTemplate.progress.noErrorReported': 'No error was reported.',
  'multiTemplate.progress.retryHint':
    'Retrying continues from the step that stopped; what was already created is kept.',
  'multiTemplate.progress.retryHintWithGroup':
    'Retrying continues from the step that stopped; what was already created is kept. It is also listed on the project page, where you can retry later.',
  'multiTemplate.progress.stillRunningTitle': 'Still running',
  'multiTemplate.progress.timedOutWithGroup':
    '#{{id}} is taking longer than expected and keeps running on the server. Its progress is shown on the project page.',
  'multiTemplate.progress.timedOutNoGroup':
    '#{{id}} is taking longer than expected and keeps running on the server. Its services appear in your service list once created.',
  'multiTemplate.progress.lostTitle': 'Progress could not be loaded',
  'multiTemplate.progress.keepInBackground': 'Keep running in background',
  'multiTemplate.progress.checkAgain': 'Check again',

  // Global alert banners
  'globalAlerts.common.openSettings': 'Open settings',
  'globalAlerts.common.saving': 'Saving…',
  'globalAlerts.acme.validation.required': 'Enter an email address',
  'globalAlerts.acme.validation.invalid':
    'Enter a valid email address, such as ops@your-domain.com',
  'globalAlerts.acme.toastTitle': 'Contact email saved',
  'globalAlerts.acme.toastDescription':
    'Certificates for environment URLs without a wildcard are requested automatically from now on.',
  'globalAlerts.acme.title': "Set a Let's Encrypt contact email to get HTTPS",
  'globalAlerts.acme.description':
    'environment URLs without a wildcard certificate cannot be issued or renewed until it is set.',
  'globalAlerts.acme.emailAria': "Let's Encrypt contact email",
  'globalAlerts.acme.save': 'Save email',
  'globalAlerts.reach.validation.required':
    'Enter the address of this Web.Casa instance',
  'globalAlerts.reach.validation.scheme': 'Must start with http:// or https://',
  'globalAlerts.reach.validation.noHashOrQuery':
    'Must not contain # or ? characters',
  'globalAlerts.reach.validation.invalidUrl': 'Must be a valid URL',
  'globalAlerts.reach.validation.namesThisMachine':
    'Inside a container this name is the container itself. Use this machine’s domain or LAN address.',
  'globalAlerts.reach.toastTitle': 'External URL saved',
  'globalAlerts.reach.toastDescription':
    'Redeploy services that call the Web.Casa API so they pick up the updated external URL.',
  'globalAlerts.reach.title': 'Deployed apps cannot reach Web.Casa',
  'globalAlerts.reach.description':
    'callbacks from deployed containers to the Web.Casa API are not arriving.',
  'globalAlerts.reach.askAdmin':
    'Ask an administrator to change the external URL.',
  'globalAlerts.reach.why': 'Why?',
  'globalAlerts.reach.externalUrlAria': 'External URL',
  'globalAlerts.reach.saveAddress': 'Save address',
  'globalAlerts.reach.notNow': 'Not now',
  'globalAlerts.aiHarness.title': 'Finish connecting your AI harness',
  'globalAlerts.aiHarness.description':
    'the key exists but has not authenticated yet.',
  'globalAlerts.aiHarness.verifyNow': 'Verify now',
  'globalAlerts.compose.needsUpgrade': 'Docker Compose needs an upgrade',
  'globalAlerts.compose.notAvailable': 'Docker Compose is not available',
  'globalAlerts.compose.dismissAria': 'Dismiss Docker Compose warning',
  'globalAlerts.disk.criticalTitle': 'Disk space critically low',
  'globalAlerts.disk.warningTitle': 'Disk space running low',
  'globalAlerts.disk.percentFull': '{{percent}}% full',
  'globalAlerts.disk.availableFree': '{{available}} free',
  'globalAlerts.disk.disksOverThreshold': '({{count}} disks over threshold)',
  'globalAlerts.disk.settingsLink': 'Disk settings',
  'globalAlerts.disk.dismissAria': 'Dismiss disk space warning',
  'globalAlerts.update.securityTitle':
    'Security update available — upgrade recommended',
  'globalAlerts.update.title': 'Update available',
  'globalAlerts.update.onChannel': 'on the {{channel}} channel',
  'globalAlerts.update.updateNow': 'Update now',
  'globalAlerts.update.releaseNotes': 'Release notes',
  'globalAlerts.update.howToUpgrade': 'How to upgrade',
  'globalAlerts.update.dismissAria': 'Dismiss update notification',

  // Error boundaries & route query failure banner
  'errorBoundary.default.title': 'Something went wrong',
  'errorBoundary.default.description':
    'An error occurred while rendering this component.',
  'errorBoundary.helpPrompt': 'Need help with Web.Casa?',
  'errorBoundary.actions.tryAgain': 'Try again',
  'errorBoundary.actions.retry': 'Retry',
  'errorBoundary.actions.backToDashboard': 'Back to dashboard',
  'errorBoundary.page.description':
    'An unexpected error occurred while rendering this page',
  'errorBoundary.page.detailsTitle': 'Error Details',
  'errorBoundary.page.unknownError': 'An unknown error occurred',
  'errorBoundary.page.technicalDetails': 'Technical Details (Development Only)',
  'errorBoundary.page.errorStack': 'Error Stack:',
  'errorBoundary.page.componentStack': 'Component Stack:',
  'errorBoundary.compact.defaultComponent': 'Component',
  'errorBoundary.compact.minimalTitle': '{{component}} error',
  'errorBoundary.compact.title': '{{component}} Error',
  'errorBoundary.routeQuery.latestData': 'Latest data on this page',
  'errorBoundary.routeQuery.someData': 'Some data on this page',
  'errorBoundary.routeQuery.data': 'Data on this page',

  // Global UI & support components
  'globalUi.notFound.title': '404 - Page Not Found',
  'globalUi.notFound.description':
    "The page you're looking for doesn't exist or has been moved.",
  'globalUi.notFound.backToDashboard': 'Back to dashboard',
  'globalUi.elapsedTime.seconds': '{{seconds}}s',
  'globalUi.supportHelp.ariaLabel':
    'Report an issue on GitHub (opens in a new tab)',
  'globalUi.supportHelp.label': 'Report an issue on GitHub',
} as const
