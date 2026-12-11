// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enProjectGroupsCore = {
  // Terminology
  'terminology.group.singular': 'Project',
  'terminology.group.plural': 'Projects',
  'terminology.service.singular': 'Service',
  'terminology.service.plural': 'Services',
  'terminology.serviceCount.one': '{{count}} service',
  'terminology.serviceCount.other': '{{count}} services',

  // Shared project card data labels
  'projectCardData.notConfigured': 'Not configured',
  'projectCardData.provider.git': 'Git repository',
  'projectCardData.source.dockerImage': 'Docker image',
  'projectCardData.source.sourceUpload': 'Source upload',
  'projectCardData.deployment.deployed': 'Deployed',
  'projectCardData.deployment.deployingStarted': 'Deploying, started',
  'projectCardData.deployment.lastAttempt': 'Last attempt',

  // Sensitive action verification dialog
  'sensitiveAction.title': 'Verify this sensitive action',
  'sensitiveAction.description':
    'Confirm your identity before Web.Casa continues. Verification applies only to this browser session and expires after five minutes.',
  'sensitiveAction.mfaRequired':
    'This instance requires multi-factor authentication for sensitive actions. Set up MFA on your account to continue.',
  'sensitiveAction.cancel': 'Cancel',
  'sensitiveAction.configureMfa': 'Configure MFA',
  'sensitiveAction.codeLabel': 'TOTP or recovery code',
  'sensitiveAction.verifyAndContinue': 'Verify and continue',
  'sensitiveAction.error.codeRequired': 'Enter a TOTP code or recovery code.',
  'sensitiveAction.error.failed': 'Verification failed. Try again.',

  // Shared error handling fallbacks
  'errorHandling.expiredToken':
    'Your access token has expired. Please update it to continue.',
  'errorHandling.expiredTokenFor':
    'Your access token for {{connectionName}} has expired. Please update it to continue.',
  'errorHandling.generic': 'An error occurred',

  // Project groups core (cards, dialogs, picker, switcher, join flow, helpers)
  'projectGroups.error.malformedListPage':
    'Project group list page {{page}} did not contain a "groups" array and a numeric "total"',
  'projectGroups.traffic.visitors24h':
    '{{count}} visitors in the last 24 hours',
  'projectGroups.traffic.requests24h':
    '{{count}} requests in the last 24 hours',
  'projectGroups.card.actionsAria': 'Actions for {{name}}',
  'projectGroups.card.addServices': 'Add services',
  'projectGroups.card.sharedVariables': 'Shared variables',
  'projectGroups.card.renameOrDelete': 'Rename or delete',
  'projectGroups.card.noServicesYet': 'No services yet',
  'projectGroups.card.moreServices.one': '+{{count}} more service',
  'projectGroups.card.moreServices.other': '+{{count}} more services',
  'projectGroups.card.latestDeployment': 'Latest deployment',
  'projectGroups.card.notDeployed': 'Not deployed',
  'projectGroups.create.validation.nameRequired': 'Give the project a name.',
  'projectGroups.create.toastCreated': 'Project “{{name}}” created',
  'projectGroups.create.errorFallback': 'The project could not be created.',
  'projectGroups.create.title': 'New project',
  'projectGroups.create.description':
    'Group the services that ship together — say a frontend, an API and a worker — to see them in one overview and share environment variables between them. Services keep deploying independently.',
  'projectGroups.create.nameLabel': 'Name',
  'projectGroups.create.namePlaceholder': 'e.g. Acme Shop',
  'projectGroups.create.descriptionLabel': 'Description',
  'projectGroups.create.descriptionPlaceholder':
    'What these services do together',
  'projectGroups.create.emptyServices':
    'No services yet. You can create the project now and add services later.',
  'projectGroups.create.creating': 'Creating…',
  'projectGroups.create.submitWithServices.one':
    'Create with {{count}} service',
  'projectGroups.create.submitWithServices.other':
    'Create with {{count}} services',
  'projectGroups.create.submit': 'Create project',
  'projectGroups.control.loadErrorFallback':
    "This service's project could not be loaded.",
  'projectGroups.control.unavailablePrefix': 'Project unavailable ·',
  'projectGroups.control.badgeTitle':
    'Part of project {{name}} ({{serviceCount}}). Open its overview.',
  'projectGroups.control.badgeAria': 'Project {{name}}',
  'projectGroups.control.addToProject': 'Add to project',
  'projectGroups.control.addErrorTitle':
    'Could not add the service to the project',
  'projectGroups.control.toastAdded': '{{service}} is now part of {{group}}',
  'projectGroups.control.choicesDescription':
    'Group {{service}} with the services it ships with to share variables and get one overview.',
  'projectGroups.control.newProjectWith': 'New project with {{service}}…',
  'projectGroups.control.dialogTitle': 'Add {{service}} to a project',
  'projectGroups.switcher.ariaLabel':
    '{{service}}: switch to another service in {{group}}',
  'projectGroups.switcher.title':
    'Switch between the {{serviceCount}} in {{group}}',
  'projectGroups.switcher.findPlaceholder': 'Find a service in {{group}}…',
  'projectGroups.switcher.groupHeading': 'Services in {{group}}',
  'projectGroups.switcher.groupOverview': '{{group}} overview',
  'projectGroups.switcher.addServices': 'Add services…',
  'projectGroups.picker.loadErrorFallback': 'Services could not be loaded.',
  'projectGroups.picker.filterPlaceholder': 'Filter services…',
  'projectGroups.picker.filterAria': 'Filter services',
  'projectGroups.picker.inOtherGroup':
    'In {{group}} · selecting it moves it here',
  'projectGroups.picker.noMatch': 'No service matches “{{query}}”.',
  'projectGroups.picker.selectedPrefix': '{{count}} selected · ',
  'projectGroups.picker.truncatedCount':
    'Showing {{shown}} of {{total}} services. Type to find the rest.',
  'projectGroups.picker.matchingCount.one': '{{count}} service matches',
  'projectGroups.picker.matchingCount.other': '{{count}} services match',
  'projectGroups.addServices.itemErrorFallback': 'could not be added',
  'projectGroups.addServices.toastAdded.one':
    'Added {{count}} service to {{group}}',
  'projectGroups.addServices.toastAdded.other':
    'Added {{count}} services to {{group}}',
  'projectGroups.addServices.title': 'Add services to {{group}}',
  'projectGroups.addServices.description':
    "Added services inherit this project's shared variables on their next deployment. Their own variables still win.",
  'projectGroups.addServices.emptyAllAdded':
    'Every service is already in this project.',
  'projectGroups.addServices.emptyNoneYet':
    'No services yet. Create one below; it is added to this project.',
  'projectGroups.addServices.createPromptBefore': 'Need a new one? ',
  'projectGroups.addServices.createLink': 'Create a service',
  'projectGroups.addServices.createPromptAfter':
    ' and it is added to {{group}} when it is created.',
  'projectGroups.addServices.submitCount.one': 'Add {{count}} service',
  'projectGroups.addServices.submitCount.other': 'Add {{count}} services',
  'projectGroups.join.noGroupSelected': 'No project was selected.',
  'projectGroups.join.errorFallback':
    'The service could not be added to the project.',
  'projectGroups.join.defaultGroupName': 'the project',
  'projectGroups.join.defaultServiceName': 'The service',
  'projectGroups.join.failedTitle':
    '{{service}} was created, but not added to {{group}}',
  'projectGroups.join.toastAdded': '{{service}} added to {{group}}',
  'projectGroups.join.failedDescBeforeDeploy':
    'Nothing was deployed: the first deployment waits until the service is in the project, so it starts with the shared variables of the project. Retry to add it and deploy, or open the service and deploy it from there.',
  'projectGroups.join.failedDescStandalone':
    'The service exists and works on its own. Retry adding it, or add it later from the Add services menu of the project.',
  'projectGroups.join.openService': 'Open {{service}}',

  // Group services panel
  'groupServices.description':
    'Each service keeps its own deployments, domains and settings.',
  'groupServices.emptyTitle': 'No services in this project yet',
  'groupServices.emptyDescription':
    'Add the services that ship together, for example a frontend, an API and a worker.',
  'groupServices.loadErrorTitle': 'Services could not be loaded',
  'groupServices.loadErrorFallback': 'Check your connection and retry.',
  'groupServices.partialMissingPrefix.one':
    '{{count}} more service is in this project but could not be loaded in full:',
  'groupServices.partialMissingPrefix.other':
    '{{count}} more services are in this project but could not be loaded in full:',
  'groupServices.visitTitle': 'Open {{label}}',
  'groupServices.visitAria': 'Open {{name}} at {{label}} in a new window',
  'groupServices.databases.truncatedNote':
    'Only the first {{limit}} services are checked, so this list may be incomplete.',
  'groupServices.databases.description':
    "Linked to at least one service in this project. Link or create databases from a service's Databases tab.",
  'groupServices.databases.failedEmpty.one':
    'Linked databases could not be loaded for {{count}} service.',
  'groupServices.databases.failedEmpty.other':
    'Linked databases could not be loaded for {{count}} services.',
  'groupServices.databases.truncatedEmpty':
    'None of the first {{limit}} services has a linked database.',
  'groupServices.databases.empty':
    'No databases are linked to these services yet.',
  'groupServices.databases.usedBy': 'Used by {{services}}',
  'groupServices.databases.failedPartial.one':
    'Links for {{count}} service could not be loaded, so this list may be incomplete.',
  'groupServices.databases.failedPartial.other':
    'Links for {{count}} services could not be loaded, so this list may be incomplete.',

  // Group settings panel
  'groupSettings.nav.general': 'General',
  'groupSettings.nav.repository': 'Git repository',
  'groupSettings.nav.routes': 'Path routes',
  'groupSettings.nav.services': 'Services',
  'groupSettings.removeService.errorTitle':
    'Could not remove the service from the project',
  'groupSettings.removeService.toastSuccess':
    '{{name}} is now a standalone service',
  'groupSettings.removeService.resourceType': 'service',
  'groupSettings.removeService.confirmLabel': 'Remove from project',
  'groupSettings.removeService.consequences':
    "It leaves {{groupName}}, becomes a standalone service and stops receiving this project's shared variables on its next deployment.",
  'groupSettings.deleteGroup.errorTitle': 'The project could not be deleted',
  'groupSettings.deleteGroup.toastSuccess':
    'Project “{{name}}” deleted; its services are standalone now',
  'groupSettings.deleteGroup.consequencesServices':
    'Its {{serviceCount}} keep running and become standalone.',
  'groupSettings.deleteGroup.consequencesVars.one':
    'Its {{count}} shared variable is deleted, and services stop receiving it on their next deployment.',
  'groupSettings.deleteGroup.consequencesVars.other':
    'Its {{count}} shared variables are deleted, and services stop receiving them on their next deployment.',
  'groupSettings.deleteGroup.consequencesNoVars': 'It has no shared variables.',
  'groupSettings.deleteGroup.summaryServices':
    'Its {{serviceCount}} keep running as standalone services; no service is redeployed or deleted.',
  'groupSettings.deleteGroup.summaryNoServices': 'It has no services.',
  'groupSettings.deleteGroup.summaryVars.one':
    'Its {{count}} shared variable is deleted.',
  'groupSettings.deleteGroup.summaryVars.other':
    'Its {{count}} shared variables are deleted.',
  'groupSettings.deleteGroup.button': 'Delete project',
  'groupSettings.deleteGroup.resourceType': 'project',
  'groupSettings.services.description':
    "Removing a service makes it standalone. It keeps running, and stops receiving this project's shared variables on its next deployment.",
  'groupSettings.services.empty': 'No services in this project.',
  'groupSettings.services.removeButton': 'Remove',
  'groupSettings.sections.identity': 'Project identity',
  'groupSettings.sections.repository': 'Repository',
  'groupSettings.sections.servicesCount': 'Services ({{count}})',
  'groupSettings.identity.validation.nameRequired': 'Give the project a name.',
  'groupSettings.identity.validation.slugRequired':
    'Give the project an address.',
  'groupSettings.identity.toastUpdated': 'Project updated',
  'groupSettings.identity.errorFallback': 'The project could not be updated.',
  'groupSettings.identity.description':
    "Renaming changes this project's address; its services keep their own names and URLs.",
  'groupSettings.identity.slugLabel': 'Slug',
  'groupSettings.identity.slugHint': 'Used in the console address: {{path}}',
  'groupSettings.repository.description':
    'Services that follow it deploy from this repository and branch, each from its own directory. Changing it here updates all of them.',
  'groupSettings.repository.publicHint':
    '· public, deploys when you start them',
  'groupSettings.repository.viaProvider': '· via {{account}} on {{provider}}',
  'groupSettings.repository.viaAccount': '· via {{account}}',
  'groupSettings.repository.changeButton': 'Change',
  'groupSettings.repository.disconnectButton': 'Disconnect',
  'groupSettings.repository.connectionRemoved':
    'Its git connection was removed, so services cannot be updated from here. Choose Change to connect it again.',
  'groupSettings.repository.noFollowers': 'No service follows it yet.',
  'groupSettings.repository.followersCount':
    '{{followers}} of {{serviceCount}} follow it.',
  'groupSettings.repository.seeEachService': 'See each service',
  'groupSettings.repository.emptyPrefix':
    'No repository connected. Using a monorepo? Connect it to add its apps (say ',
  'groupSettings.repository.emptyAnd': ' and ',
  'groupSettings.repository.emptySuffix':
    ') as services and change their branch from one place.',
  'groupSettings.repository.connectButton': 'Connect repository',

  // Group shared & inherited variables
  'groupVars.remove.errorTitle': 'Could not remove the variable',
  'groupVars.remove.toastSuccess':
    'Removed {{key}}; services drop it on their next deployment',
  'groupVars.remove.resourceType': 'shared variable',
  'groupVars.remove.confirmLabel': 'Remove variable',
  'groupVars.remove.consequences':
    'Services in {{groupName}} stop receiving it on their next deployment. Running deployments keep their current value until then.',
  'groupVars.title': 'Shared variables',
  'groupVars.description':
    "Every service in {{name}} receives these on its next deployment. A service's own variable with the same name always wins, so use this for values that are genuinely shared, like an API base URL or a log level.",
  'groupVars.addButton': 'Add variable',
  'groupVars.loadErrorTitle': 'Shared variables could not be loaded',
  'groupVars.emptyTitle': 'No shared variables yet',
  'groupVars.emptyPrefix': 'For example, set ',
  'groupVars.emptySuffix':
    ' once here instead of on each of the {{count}} services.',
  'groupVars.addFirstButton': 'Add the first variable',
  'groupVars.uncheckedBanner.one':
    'The variables of {{count}} service could not be read, so overrides by it are not shown.',
  'groupVars.uncheckedBanner.other':
    'The variables of {{count}} services could not be read, so overrides by them are not shown.',
  'groupVars.allEnvironments': 'All environments',
  'groupVars.secretBadge': 'Secret',
  'groupVars.previewsBadge': 'Previews',
  'groupVars.emptyValue': 'empty',
  'groupVars.actions.changeValue': 'Change value',
  'groupVars.applies.overridden.one':
    'Overridden by {{services}}, which sets {{key}} itself',
  'groupVars.applies.overridden.other':
    'Overridden by {{services}}, which set {{key}} itself',
  'groupVars.applies.withUnchecked.one':
    'Applies to {{count}} service unless one of the {{unchecked}} not checked sets {{key}} itself',
  'groupVars.applies.withUnchecked.other':
    'Applies to {{count}} services unless one of the {{unchecked}} not checked sets {{key}} itself',
  'groupVars.applies.all.one': 'Applies to all {{count}} service',
  'groupVars.applies.all.other': 'Applies to all {{count}} services',
  'groupVars.form.validation.keyRequired': 'Give the variable a name.',
  'groupVars.form.toastAdded':
    '{{key}} added; services pick it up on their next deployment',
  'groupVars.form.toastUpdated':
    '{{key}} updated; services pick it up on their next deployment',
  'groupVars.form.errorFallback': 'The variable could not be saved.',
  'groupVars.form.addTitle': 'Add shared variable',
  'groupVars.form.editTitle': 'Change {{key}}',
  'groupVars.form.description':
    "Applies to each service's next deployment. A service that sets the same name itself keeps its own value.",
  'groupVars.form.keyLabel': 'Name',
  'groupVars.form.valueLabel': 'Value',
  'groupVars.form.keepSecretPlaceholder':
    'Leave empty to keep the current secret',
  'groupVars.form.environmentsLabel': 'Environments',
  'groupVars.form.onlyEnvironment': 'Only {{slug}}',
  'groupVars.form.scopeImmutableHint':
    'To change where it applies, remove it and add it again.',
  'groupVars.form.includeInPreviewLabel': 'Include in previews',
  'groupVars.form.includeInPreviewHint':
    'Preview deployments of pull requests also receive it.',
  'groupVars.form.secretHint':
    'Write-only: nobody can read the value back, including you.',
  'groupVars.form.saving': 'Saving…',
  'groupVars.inherited.loadError':
    "Variables inherited from this service's project could not be loaded, so the list below may not be everything it receives.",
  'groupVars.inherited.standalonePromptBefore':
    'Setting the same values on several services?',
  'groupVars.inherited.standalonePromptAfter':
    'and set them once for all of them.',
  'groupVars.inherited.emptyPrompt':
    'Setting the same value on every service in {{groupName}}?',
  'groupVars.inherited.addLink': 'Add a shared variable',
  'groupVars.inherited.fromProjectPrefix': 'Inherited from project',
  'groupVars.inherited.manageLink': 'Manage shared variables',
  'groupVars.inherited.overriddenByOwn':
    "Overridden by this service's own {{key}}",
  'groupVars.inherited.footerHint':
    "This service's own variables below win when names match. Changes to shared variables apply on the next deployment.",

  // Group path routes
  'groupRoutes.validation.sourceRequired':
    'Choose the service whose domains hand the path over.',
  'groupRoutes.validation.targetRequired':
    'Choose the service that serves the path.',
  'groupRoutes.validation.prefixRequired':
    'Enter the path to route, such as /api.',
  'groupRoutes.remove.errorTitle': 'The route could not be removed',
  'groupRoutes.remove.toastSuccess':
    '{{source}} serves {{prefix}} itself again',
  'groupRoutes.remove.resourceType': 'route',
  'groupRoutes.remove.confirmLabel': 'Remove route',
  'groupRoutes.remove.consequences':
    "Requests to {{prefix}} on {{source}}'s domains stop going to {{target}} right away and are answered by {{source}} itself. Clients that call that path may start failing.",
  'groupRoutes.remove.aria': 'Remove route {{prefix}}',
  'groupRoutes.add.toastSuccess':
    '{{source}} now sends {{prefix}} to {{target}}',
  'groupRoutes.add.errorFallback': 'The route could not be added.',
  'groupRoutes.descriptionIntroPrefix':
    "Serve a path of one service's domains from another service, e.g. ",
  'groupRoutes.descriptionIntroSuffix':
    " on the frontend's domain from the API. Each environment goes to the other service's environment of the same name (previews: same branch). Services keep their own domains too.",
  'groupRoutes.descriptionSecurity':
    "Routed requests get the serving service's protections (password, attack mode, limits), not this service's: protect the API itself if it needs it.",
  'groupRoutes.loadingAria': 'Loading routes',
  'groupRoutes.loadErrorFallback': 'Routes could not be loaded.',
  'groupRoutes.needTwoServices':
    'Routes connect two services of this project. Add a second service (say, an API next to a frontend) to route a path between them.',
  'groupRoutes.form.sourceLabel': 'On the domains of',
  'groupRoutes.form.servicePlaceholder': 'Service',
  'groupRoutes.form.pathLabel': 'Path',
  'groupRoutes.form.targetLabel': 'Is served by',
  'groupRoutes.form.stripPrefixStart': 'Remove the path before forwarding (',
  'groupRoutes.form.stripPrefixMiddle': ' arrives as ',
  'groupRoutes.form.stripPrefixEnd': ')',
  'groupRoutes.form.adding': 'Adding…',
  'groupRoutes.form.addButton': 'Add route',
  'groupRoutes.prefixRemoved': 'prefix removed',
  'groupRoutes.summary.description':
    "Paths of one service's domains served by another service.",
  'groupRoutes.summary.manage': 'Manage',
  'groupRoutes.summary.emptyBeforeCode':
    'Every service answers only on its own domains. Does a frontend call a same-origin ',
  'groupRoutes.summary.emptyAfterCode': '? ',
  'groupRoutes.summary.emptyLink': 'Route it to the API service',
  'groupRoutes.summary.emptyAfterLink':
    ' instead of setting up CORS or a second domain.',
  'groupRoutes.addresses.noEnvYet':
    'Applies once {{source}} has an environment.',
  'groupRoutes.addresses.noAddressYet': '{{slug}} (no address yet)',
  'groupRoutes.addresses.noMatchingTarget':
    '→ no matching {{target}} environment',
  'groupRoutes.addresses.notDeployed502':
    '502 until {{target}} is deployed in {{slug}}',

  // Group databases page
  'groupDatabases.provisioning.custom': 'Custom database',
  'groupDatabases.provisioning.project': 'Per service',
  'groupDatabases.provisioning.projectEnvironment': 'Per environment',
  'groupDatabases.link.errorTitle': 'Failed to link database to service',
  'groupDatabases.link.toastLoading': 'Linking {{database}} to {{app}}...',
  'groupDatabases.link.toastSuccess': '{{database}} linked to {{app}}',
  'groupDatabases.unlink.errorTitle': 'Failed to unlink database from service',
  'groupDatabases.unlink.toastLoading':
    'Unlinking {{database}} from {{app}}...',
  'groupDatabases.unlink.toastSuccess': '{{database}} unlinked from {{app}}',
  'groupDatabases.unlink.verb': 'Unlink',
  'groupDatabases.unlink.resourceType': 'database service',
  'groupDatabases.unlink.consequences':
    '{{app}} stops receiving its connection variables, and the running app loses access after its next deployment. The database, its data and its other links are kept.',
  'groupDatabases.usedCount.one':
    "{{count}} database used by this project's services.",
  'groupDatabases.usedCount.other':
    "{{count}} databases used by this project's services.",
  'groupDatabases.createButton': 'Create database',
  'groupDatabases.targetPickerLabel': 'Add databases to',
  'groupDatabases.targetPickerAria': 'Service to add databases to',
  'groupDatabases.linkedHeading': 'Linked',
  'groupDatabases.emptyTitle': 'No databases linked yet',
  'groupDatabases.emptyDescription':
    'Link an existing database or create one below.',
  'groupDatabases.createNewHeading': 'Create a new database',
  'groupDatabases.createHeading': 'Create a database',
  'groupDatabases.createDescription':
    'Choose a database type to configure a new database linked to {{target}}.',
  'groupDatabases.row.ariaLabel': '{{name}}, used by {{services}}',
  'groupDatabases.row.clusterSuffix': ' · cluster',
  'groupDatabases.row.usedByAria': 'Used by',
  'groupDatabases.row.memLabel': 'Mem',
  'groupDatabases.row.browse': 'Browse',
  'groupDatabases.row.viewDetails': 'View details',
  'groupDatabases.row.browseData': 'Browse data',
  'groupDatabases.row.restore': 'Restore…',
  'groupDatabases.row.linkTo': 'Link to',
  'groupDatabases.row.unlinkFrom': 'Unlink from',
  'groupDatabases.existing.heading': 'Link an existing database',
  'groupDatabases.existing.loadErrorTitle':
    'The databases on this server could not be loaded',
  'groupDatabases.existing.loadErrorDesc':
    'The databases linked above are unaffected.',
  'groupDatabases.existing.description':
    'Linking gives {{target}} its connection settings from the next deployment.',
  'groupDatabases.existing.searchAria': 'Search existing databases',
  'groupDatabases.existing.searchPlaceholder':
    'Search by name or database type…',
  'groupDatabases.existing.noMatch': 'No databases match your search.',
  'groupDatabases.existing.linkTitle': 'Link {{database}} to {{target}}',
  'groupDatabases.existing.linkButton': 'Link',
  'groupDatabases.existing.moreCount': '{{count}} more. Search to find them.',

  // Group scoped pages (deployments, domains, backups, observe)
  'groupScoped.serverWide.databasesLabel': 'All databases',
  'groupScoped.serverWide.databasesTitle': 'Every database on this server',
  'groupScoped.serverWide.domainsLabel': 'All domains',
  'groupScoped.serverWide.domainsTitle': 'Every domain on this server',
  'groupScoped.serverWide.backupsLabel': 'All backups',
  'groupScoped.serverWide.backupsTitle': 'Every backup on this server',
  'groupScoped.notApplicable.deployments.title':
    "None of this project's services deploy here",
  'groupScoped.notApplicable.deployments.description':
    'They are monitored only and run elsewhere. Add an app or a static site to deploy it from Web.Casa.',
  'groupScoped.notApplicable.domains.title':
    "None of this project's services take a custom domain here",
  'groupScoped.notApplicable.domains.description':
    'They are monitored only, so their domains are managed where they run. Add an app or a static site to serve it on a domain.',
  'groupScoped.notApplicable.databases.title':
    "None of this project's services can use a database",
  'groupScoped.notApplicable.databases.description':
    'Databases link to apps. Static sites and monitored services run no process that could connect to one. Add an app to link a database.',
  'groupScoped.notApplicable.addService': 'Add service',
  'groupScoped.noun.deployments': 'deployments',
  'groupScoped.noun.domains': 'domains',
  'groupScoped.noun.backups': 'backups',
  'groupScoped.noun.databases': 'databases',
  'groupScoped.fanout.services': 'services',
  'groupScoped.fanout.servicesOrDatabases': 'services or databases',
  'groupScoped.loadingAria': 'Loading {{noun}}',
  'groupScoped.incompleteEmptyTitle':
    "This project's {{noun}} could not be read in full",
  'groupScoped.incompletePartialTitle': 'This list may be incomplete',
  'groupScoped.failedRequests.one':
    "{{count}} request for this project's {{noun}} failed.",
  'groupScoped.failedRequests.other':
    "{{count}} requests for this project's {{noun}} failed.",
  'groupScoped.truncatedEmpty':
    'Only the first {{limit}} {{fanoutOf}} are included, and they have no {{noun}}.',
  'groupScoped.truncatedPartial':
    'Only the first {{limit}} {{fanoutOf}} are included.',
  'groupScoped.table.status': 'Status',
  'groupScoped.table.environment': 'Environment',
  'groupScoped.table.commit': 'Commit',
  'groupScoped.table.started': 'Started',
  'groupScoped.table.domain': 'Domain',
  'groupScoped.table.database': 'Database',
  'groupScoped.table.state': 'State',
  'groupScoped.table.destination': 'Destination',
  'groupScoped.table.size': 'Size',
  'groupScoped.deployments.title': 'Deployments',
  'groupScoped.deployments.description':
    "Recent deployments of this project's services.",
  'groupScoped.deployments.emptyTitle': 'No deployments in this project yet',
  'groupScoped.deployments.emptyDescription':
    'Deploy one of its services to see it here.',
  'groupScoped.deployments.rowAria': 'Deployment #{{id}} of {{service}}',
  'groupScoped.deployments.footerHint':
    "The latest deployments of each service. A service's full history is on its Deployments page.",
  'groupScoped.domains.description':
    "Custom domains of this project's services.",
  'groupScoped.domains.emptyTitle': 'No custom domains in this project yet',
  'groupScoped.domains.emptyDescription':
    'Domains are added to a service, per environment.',
  'groupScoped.domains.addTitle': 'Add a domain to {{service}}',
  'groupScoped.domains.addButton': 'Add domain',
  'groupScoped.backups.description':
    'Recent backups of the databases this project uses.',
  'groupScoped.backups.emptyNoDbsTitle':
    "This project's services use no databases yet",
  'groupScoped.backups.emptyNoBackupsTitle':
    "No backups of this project's databases yet",
  'groupScoped.backups.emptyDescription':
    'Backups are scheduled per database, from its page.',
  'groupScoped.observe.notEnabledTitle': 'Not enabled in Web.Casa',
  'groupScoped.observe.notEnabledDescription':
    'Inspect runtime and request logs on each service under {{group}}.',
} as const
