// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enServicesDetail = {
  // ServiceDetail page
  'serviceDetail.breadcrumbs.databases': 'Databases',
  'serviceDetail.breadcrumbs.serviceDetails': 'Service details',
  'serviceDetail.fallbackServiceName': 'Service',
  'serviceDetail.s3Engine.minioLegacy': 'MinIO (legacy)',

  // Service status labels
  'serviceDetail.status.running': 'Running',
  'serviceDetail.status.stopped': 'Stopped',
  'serviceDetail.status.pending': 'Pending',
  'serviceDetail.status.creating': 'Creating',
  'serviceDetail.status.starting': 'Starting',
  'serviceDetail.status.failed': 'Failed',

  // Duration formatting
  'serviceDetail.duration.lessThanSecond': '<1s',
  'serviceDetail.duration.seconds': '{{seconds}}s',
  'serviceDetail.duration.minutes': '{{minutes}}m',
  'serviceDetail.duration.minutesSeconds': '{{minutes}}m {{seconds}}s',
  'serviceDetail.duration.hours': '{{hours}}h',
  'serviceDetail.duration.hoursMinutes': '{{hours}}h {{minutes}}m',

  // Not found / load / refresh errors
  'serviceDetail.notFound.title': 'Service not found',
  'serviceDetail.notFound.description':
    'This storage service does not exist, or it has been deleted.',
  'serviceDetail.notFound.action': 'All storage services',
  'serviceDetail.loadError.title': "Couldn't load service",
  'serviceDetail.loadError.description':
    'This service may not exist, or you may not have permission to view it.',
  'serviceDetail.refreshError.title': "Couldn't refresh service",
  'serviceDetail.refreshError.description': 'Showing the last loaded service.',
  'serviceDetail.refreshError.retryButton': 'Retry service',

  // Facts
  'serviceDetail.facts.type': 'Type',
  'serviceDetail.facts.engine': 'Engine',
  'serviceDetail.facts.topology': 'Topology',
  'serviceDetail.facts.topologyCluster': 'Cluster ({{count}})',
  'serviceDetail.facts.topologyStandalone': 'Standalone',
  'serviceDetail.facts.health': 'Health',
  'serviceDetail.facts.created': 'Created',

  // Linked services popover
  'serviceDetail.linked.count': '{{count}} linked',
  'serviceDetail.linked.title': 'Linked services',
  'serviceDetail.linked.viewLink': 'View →',
  'serviceDetail.linked.empty': 'No services linked yet.',
  'serviceDetail.linked.searchPlaceholder': 'Link a service...',
  'serviceDetail.linked.noResults': 'No services found.',

  // Explore menu
  'serviceDetail.explore.trigger': 'Explore',
  'serviceDetail.explore.monitoring': 'Monitoring',
  'serviceDetail.explore.browseData': 'Browse data',
  'serviceDetail.explore.logs': 'Logs',
  'serviceDetail.explore.queryPerformance': 'Query performance',

  // Actions menu
  'serviceDetail.actions.trigger': 'Actions',
  'serviceDetail.actions.backup': 'Backup',
  'serviceDetail.actions.restore': 'Restore…',
  'serviceDetail.actions.importData': 'Import data…',
  'serviceDetail.actions.upgrade': 'Upgrade',
  'serviceDetail.actions.migrateS3': 'Migrate data from another S3 service…',
  'serviceDetail.actions.majorUpgrade': 'Major Version Upgrade…',
  'serviceDetail.actions.stop': 'Stop',
  'serviceDetail.actions.creating': 'Creating...',
  'serviceDetail.actions.start': 'Start',

  // Toasts
  'serviceDetail.toast.linkFailed': 'Failed to link service',
  'serviceDetail.toast.linked': 'Service linked successfully',
  'serviceDetail.toast.clusterCreated': 'Cluster created successfully',
  'serviceDetail.toast.clusterCreateFailed': 'Cluster creation failed',
  'serviceDetail.toast.serviceReady':
    '{{name}} is ready and accepting requests',
  'serviceDetail.toast.serviceInitFailed': '{{name}} failed to initialize',
  'serviceDetail.toast.startFailed': 'Failed to start service',
  'serviceDetail.toast.stopFailed': 'Failed to stop service',
  'serviceDetail.toast.stopped': 'Service stopped successfully',
  'serviceDetail.toast.starting': 'Starting {{name}}…',
  'serviceDetail.toast.started': '{{name}} started',
  'serviceDetail.toast.retryFailedFallback': 'Retry failed',
  'serviceDetail.toast.clusterRetryInitiated': 'Cluster retry initiated',
  'serviceDetail.toast.clusterRetryFailed': 'Failed to retry cluster',
  'serviceDetail.toast.memberRemoved': 'Cluster member removed',
  'serviceDetail.toast.removeMemberFailed': 'Failed to remove cluster member',
  'serviceDetail.toast.promotionInitiated': 'Promotion initiated',
  'serviceDetail.toast.promotionInitiatedDesc':
    'pg_auto_failover is demoting the current primary; the table will update as roles flip.',
  'serviceDetail.toast.promoteMemberFailed': 'Failed to promote cluster member',
  'serviceDetail.toast.deleted': 'Service deleted successfully',
  'serviceDetail.toast.unexpectedError': 'An unexpected error occurred',

  // Cluster section
  'serviceDetail.cluster.creatingTitle': 'Creating cluster members…',
  'serviceDetail.cluster.creatingDescription':
    'Members are created one at a time, the monitor first. Each row below shows what it is doing.',
  'serviceDetail.cluster.failedTitle': 'Cluster creation failed',
  'serviceDetail.cluster.unknownError': 'An unknown error occurred.',
  'serviceDetail.cluster.retrying': 'Retrying…',
  'serviceDetail.cluster.membersTitle': 'Cluster Members',
  'serviceDetail.cluster.membersDescription': 'pg_auto_failover cluster nodes',
  'serviceDetail.cluster.addReplica': 'Add replica',
  'serviceDetail.cluster.role.monitor': 'Monitor',
  'serviceDetail.cluster.role.primary': 'Primary',
  'serviceDetail.cluster.role.replica': 'Replica',
  'serviceDetail.cluster.nodeTag': '(node {{nodeId}})',
  'serviceDetail.cluster.promoteAriaLabel': 'Promote {{name}} to primary',
  'serviceDetail.cluster.promoteTitle': 'Promote to primary',
  'serviceDetail.cluster.removeAriaLabel': 'Remove {{name}}',

  // Cluster member progress (lib/cluster-member-progress.ts)
  'serviceDetail.memberProgress.onNode': 'on node {{nodeId}}',
  'serviceDetail.memberProgress.onControlPlane': 'on the control plane',
  'serviceDetail.memberProgress.failedFallback':
    'Provisioning stopped before this member was created.',
  'serviceDetail.memberProgress.queuedMonitor': 'Queued: created first.',
  'serviceDetail.memberProgress.queuedReplica':
    'Queued: created after the monitor is ready.',
  'serviceDetail.memberProgress.waitingForHealth':
    'Container started {{where}}; waiting for it to accept connections (up to 60s).',
  'serviceDetail.memberProgress.registeringDns':
    'Publishing its cluster DNS name.',
  'serviceDetail.memberProgress.joiningCluster': 'Joining the cluster.',
  'serviceDetail.memberProgress.pullingAndStarting':
    'Pulling the image and starting the container {{where}}.',

  // Backups card on ServiceDetail
  'serviceDetail.backups.title': 'Backups',
  'serviceDetail.backups.description':
    'Backups of this service stored across your S3 sources',
  'serviceDetail.backups.refreshAriaLabel': 'Refresh backups',
  'serviceDetail.backups.triggerButton': 'Trigger backup',
  'serviceDetail.backups.triggerButtonShort': 'Backup',
  'serviceDetail.backups.loading': 'Loading backups...',
  'serviceDetail.backups.type.full': 'full',
  'serviceDetail.backups.type.incremental': 'incremental',
  'serviceDetail.backups.state.completed': 'Completed',
  'serviceDetail.backups.state.pending': 'Pending',
  'serviceDetail.backups.state.running': 'Running',
  'serviceDetail.backups.state.failed': 'Failed',
  'serviceDetail.backups.viewButton': 'View',
  'serviceDetail.backups.paginationAriaLabel': 'Backups pagination',

  // Major version upgrades card on ServiceDetail
  'serviceDetail.upgrades.title': 'Major version upgrades',
  'serviceDetail.upgrades.description':
    'History of PostgreSQL major-version upgrades for this service. Click a row to see phase progress and logs.',
  'serviceDetail.upgrades.phaseLine': 'Phase: {{phase}}',
  'serviceDetail.upgrades.status.pending': 'Pending',
  'serviceDetail.upgrades.status.running': 'Running',
  'serviceDetail.upgrades.status.in_progress': 'In progress',
  'serviceDetail.upgrades.status.completed': 'Completed',
  'serviceDetail.upgrades.status.failed': 'Failed',
  'serviceDetail.upgrades.status.cancelled': 'Cancelled',
  'serviceDetail.upgrades.status.rolled_back': 'Rolled back',

  // Configuration & environment variables cards
  'serviceDetail.config.title': 'Configuration',
  'serviceDetail.config.description': 'Current service parameters',
  'serviceDetail.config.notSet': 'Not set',
  'serviceDetail.config.revealFailed': 'Failed to reveal {{name}}',
  'serviceDetail.config.hideValue': 'Hide value',
  'serviceDetail.config.revealValue': 'Reveal value',
  'serviceDetail.config.noParameters': 'No parameters configured',
  'serviceDetail.envVars.title': 'Environment variables',
  'serviceDetail.envVars.description':
    'Preview of environment variables available to the services linked to it',
  'serviceDetail.envVars.loading': 'Loading environment variables...',
  'serviceDetail.envVars.loadFailed': 'Failed to load environment variables',
  'serviceDetail.envVars.footerHint':
    'These variables are automatically available to every linked service',

  // Stop / Delete / Remove member / Promote dialogs
  'serviceDetail.stopDialog.title': 'Stop service',
  'serviceDetail.stopDialog.descriptionPrefix': 'Are you sure you want to stop',
  'serviceDetail.stopDialog.descriptionSuffix':
    '? Every linked service will lose access to it until it is started again.',
  'serviceDetail.stopDialog.stopping': 'Stopping…',
  'serviceDetail.stopDialog.confirmButton': 'Stop service',
  'serviceDetail.delete.failedToast': 'Failed to delete service',
  'serviceDetail.delete.ariaLabel': 'Delete {{name}}',
  'serviceDetail.delete.serviceResourceType': 'service',
  'serviceDetail.delete.serviceConsequences':
    'All data associated with this service will be permanently removed.',
  'serviceDetail.delete.storageResourceType': 'storage service',
  'serviceDetail.delete.storageConsequences':
    'All data stored in this service will be permanently removed, and anything linked to it will lose access.',
  'serviceDetail.removeMember.resourceType': 'cluster member',
  'serviceDetail.removeMember.verb': 'Remove',
  'serviceDetail.removeMember.consequencesPrefix':
    "Stops and removes it from {{serviceName}}. The container, its data volume, and the member's DNS record will be deleted. The pg_auto_failover monitor will mark the node as unreachable; run",
  'serviceDetail.removeMember.consequencesSuffix':
    'manually if you want a fully-clean monitor view.',
  'serviceDetail.promoteDialog.title': 'Promote to primary',
  'serviceDetail.promoteDialog.descriptionPrefix':
    'Trigger a pg_auto_failover failover so',
  'serviceDetail.promoteDialog.descriptionSuffix':
    'becomes the new primary. The current primary will be demoted to a replica. Brief write unavailability is expected during the transition (typically a few seconds). The role reconciler refreshes the role-aliased VIP DNS records on its next tick (≤30s) so app connections that use the FQDN follow without restart.',
  'serviceDetail.promoteDialog.promoting': 'Promoting…',
  'serviceDetail.promoteDialog.confirmButton': 'Promote',

  // ServiceLogIngestionCard
  'serviceDetail.logIngestion.updating': 'Updating log ingestion budget...',
  'serviceDetail.logIngestion.updated': 'Log ingestion budget updated',
  'serviceDetail.logIngestion.updateFailed':
    'Failed to update log ingestion budget',

  // Link redeploy helpers (lib/service-link-redeploy.ts)
  'serviceDetail.linkRedeploy.titleLinked': '{{serviceName}} was linked',
  'serviceDetail.linkRedeploy.titleLinkedApp':
    '{{serviceName}} was linked to {{appName}}',
  'serviceDetail.linkRedeploy.titleUnlinked': '{{serviceName}} was unlinked',
  'serviceDetail.linkRedeploy.titleUnlinkedApp':
    '{{serviceName}} was unlinked from {{appName}}',
  'serviceDetail.linkRedeploy.effectLinked':
    'Its connection variables reach your app on its next deployment.',
  'serviceDetail.linkRedeploy.effectUnlinked':
    'Its connection variables stay in the running app until its next deployment.',
  'serviceDetail.linkRedeploy.whereUpload':
    'Upload the source again to apply the change now.',
  'serviceDetail.linkRedeploy.whereOtherSources':
    'It runs an uploaded archive, which this service accepts only while Other sources is on in its settings. Turn it on (or ask an administrator to), then upload the source again to apply the change now.',
  'serviceDetail.linkRedeploy.whereSingle':
    'Redeploy {{name}} to apply the change now.',
  'serviceDetail.linkRedeploy.whereMultiple':
    'Redeploy {{count}} environments ({{names}}) to apply the change now.',
  'serviceDetail.linkRedeploy.joinDescription': '{{effect}} {{where}}',
  'serviceDetail.linkRedeploy.skip.imageRefUnknown':
    'its image reference is unknown',
  'serviceDetail.linkRedeploy.skip.staticBundleMissing':
    'its static bundle is no longer stored',
  'serviceDetail.linkRedeploy.skip.uploadedArchive':
    'it was deployed from an uploaded archive; upload it again',
  'serviceDetail.linkRedeploy.skip.noReusableSource':
    'it has no reusable source to rebuild from',
  'serviceDetail.linkRedeploy.requestFailed': 'Request failed',
  'serviceDetail.linkRedeploy.summary.failed':
    '{{environment}} redeploy failed: {{reason}}',
  'serviceDetail.linkRedeploy.summary.startedOne':
    'Redeploying {{environment}}',
  'serviceDetail.linkRedeploy.summary.startedMany':
    'Redeploying {{count}} environments',
  'serviceDetail.linkRedeploy.summary.skipped':
    '{{environment}} not redeployed: {{reason}}',
  'serviceDetail.linkRedeploy.summary.join': '{{acc}}. {{part}}',
  'serviceDetail.linkRedeploy.summary.nothing': 'Nothing to redeploy',
  'serviceDetail.linkRedeploy.toast.envFetchFailedLinked':
    "{{projectName}}: the service was linked. Running apps retain their old connection variables until redeployed. Open the project's deployments to apply the change.",
  'serviceDetail.linkRedeploy.toast.envFetchFailedUnlinked':
    "{{projectName}}: the service was unlinked. Running apps retain their old connection variables until redeployed. Open the project's deployments to apply the change.",
  'serviceDetail.linkRedeploy.toast.uploadTitle':
    '{{projectName}}: upload the source to apply',
  'serviceDetail.linkRedeploy.toast.otherSourcesTitle':
    '{{projectName}}: turn on Other sources to apply',
  'serviceDetail.linkRedeploy.toast.redeployTitle':
    '{{projectName}}: redeploy to apply',
  'serviceDetail.linkRedeploy.toast.redeployAction': 'Redeploy now',
  'serviceDetail.linkRedeploy.toast.redeployError':
    'Failed to start the redeploy of {{projectName}}: {{error}}',
  'serviceDetail.linkRedeploy.toast.unknownError': 'unknown error',

  // EditServiceDialog & EditServiceForm & env-overrides
  'serviceEdit.dialogTitle': 'Edit {{name}}',
  'serviceEdit.validation.invalidFormat': 'Invalid format for {{name}}',
  'serviceEdit.validation.required': '{{name}} is required',
  'serviceEdit.toast.updateFailed': 'Failed to update service',
  'serviceEdit.toast.updated': 'Service updated successfully',
  'serviceEdit.image.selectPlaceholder': 'Select an image...',
  'serviceEdit.image.customOption': 'Custom image...',
  'serviceEdit.image.customPlaceholder': 'e.g. postgres:18-bookworm',
  'serviceEdit.keepCurrentValue': 'Leave blank to keep current value',
  'serviceEdit.env.unavailableMinio':
    'Environment overrides are not available for MinIO services; RustFS and Garage support them.',
  'serviceEdit.env.label': 'Container environment overrides',
  'serviceEdit.env.descriptionPrefix':
    'One KEY=VALUE per line; quote a value as a JSON string to include line breaks.',
  'serviceEdit.env.descriptionSuffix':
    'Saving recreates the container; data is kept.',
  'serviceEdit.env.secretHint':
    'Secret values show as *** — leave them as *** to keep the stored value, or remove the line to delete it.',
  'serviceEdit.env.error.expectedKeyValue': 'Line {{line}}: expected KEY=VALUE',
  'serviceEdit.env.error.invalidName':
    'Line {{line}}: "{{name}}" is not a valid variable name',
  'serviceEdit.env.error.duplicateName': 'Line {{line}}: {{name}} is set twice',
  'serviceEdit.env.error.invalidJsonString':
    'Line {{line}}: the quoted value of {{name}} is not a valid JSON string',
  'serviceEdit.saving': 'Saving…',

  // ServiceTlsCard & lib/service-tls.ts
  'serviceTls.cardTitle': 'Connection encryption (TLS)',
  'serviceTls.modeGroupLabel': 'TLS mode',
  'serviceTls.mode.off.title': 'Off',
  'serviceTls.mode.off.description':
    'The database accepts only plaintext connections.',
  'serviceTls.mode.off.clusterDescription':
    "Data nodes serve pg_auto_failover's self-signed certificate: clients can encrypt but cannot verify the server. Plaintext is accepted.",
  'serviceTls.mode.available.title': 'Available',
  'serviceTls.mode.available.description':
    'The database offers TLS. Clients that request it are encrypted; clients that do not still connect in plaintext.',
  'serviceTls.mode.required.title': 'Required',
  'serviceTls.mode.required.description':
    'The database refuses connections that do not use TLS.',
  'serviceTls.mode.required.unavailable':
    'Not supported yet: linked apps still connect in plaintext.',
  'serviceTls.verdict.notSupported': 'Not supported',
  'serviceTls.verdict.restartPending': 'Restart pending',
  'serviceTls.verdict.notOnEveryNode': 'Not on every node',
  'serviceTls.verdict.off': 'Off',
  'serviceTls.verdict.unknown': 'Unknown',
  'serviceTls.verdict.notActive': 'Not active',
  'serviceTls.verdict.required': 'Required',
  'serviceTls.verdict.available': 'Available',
  'serviceTls.cluster.noDataNodes': 'The cluster has no data nodes yet.',
  'serviceTls.cluster.selfSignedOne':
    'Self-signed certificate on {{active}} of {{total}} data node.',
  'serviceTls.cluster.selfSignedOther':
    'Self-signed certificate on {{active}} of {{total}} data nodes.',
  'serviceTls.cluster.managedOne':
    'Managed certificate on {{managed}} of {{total}} data node.',
  'serviceTls.cluster.managedOther':
    'Managed certificate on {{managed}} of {{total}} data nodes.',
  'serviceTls.cluster.unknownCount': '{{count}} could not be checked.',
  'serviceTls.cluster.pendingRestart':
    'The rest get it at the next start of the cluster.',
  'serviceTls.cluster.join': '{{acc}} {{part}}',
  'serviceTls.container.notFound':
    'The database container was not found, so whether it serves TLS is unknown.',
  'serviceTls.container.pendingOff':
    'The running container still offers TLS; it turns off at the next restart.',
  'serviceTls.container.pendingOn':
    'The running container does not offer TLS yet; it starts offering it at the next start.',
  'serviceTls.container.active':
    'The running container offers TLS with the certificate below.',
  'serviceTls.container.inactive': 'The running container does not offer TLS.',
  'serviceTls.member.unknown': 'Unknown',
  'serviceTls.member.unknownWithDetail': 'Unknown: {{detail}}',
  'serviceTls.member.managed': 'Managed certificate',
  'serviceTls.member.selfSigned': 'Self-signed certificate',
  'serviceTls.member.noTls': 'No TLS',
  'serviceTls.member.pendingSuffix': '{{status}} (pending)',
  'serviceTls.confirm.howRestart':
    'If the database is running it is restarted with brief downtime.',
  'serviceTls.confirm.howInPlace':
    'Each running data node switches certificate in place; nothing restarts.',
  'serviceTls.confirm.offRestartTitle': 'Turn TLS off for {{serviceName}}?',
  'serviceTls.confirm.offInPlaceTitle':
    'Stop serving the managed certificate on {{serviceName}}?',
  'serviceTls.confirm.offRestartDescription':
    '{{how}} Clients that require TLS can no longer connect.',
  'serviceTls.confirm.offInPlaceDescription':
    '{{how}} Clients that verify the server with the CA can no longer connect.',
  'serviceTls.confirm.offRestartButton': 'Turn TLS off',
  'serviceTls.confirm.offInPlaceButton': 'Use self-signed',
  'serviceTls.confirm.onTitle': 'Offer TLS on {{serviceName}}?',
  'serviceTls.confirm.onDescription':
    '{{how}} Clients that do not request TLS keep connecting as before.',
  'serviceTls.confirm.onButton': 'Offer TLS',
  'serviceTls.cannotOffer': '{{serviceName}} cannot offer TLS.',
  'serviceTls.unsupportedTitle': 'TLS is not available for this database',
  'serviceTls.unsupportedFallback':
    'This database cannot be given a managed certificate.',
  'serviceTls.optionUnavailable': 'This database cannot offer TLS.',
  'serviceTls.availableCallout.title':
    'Only clients that ask for TLS are encrypted',
  'serviceTls.availableCallout.bodyPrefix':
    'Available mode does not force encryption. A client gets TLS only when it requests it, for example with',
  'serviceTls.availableCallout.bodyMiddle': '. Add the CA below and use',
  'serviceTls.availableCallout.bodySuffix':
    "to also check the server's identity:",
  'serviceTls.availableCallout.linkedAppsNote':
    'Linked apps keep their current connection string.',
  'serviceTls.certificate.validUntil': 'Certificate valid until',
  'serviceTls.certificate.names': 'Names',
  'serviceTls.ca.title': 'Web.Casa managed services CA',
  'serviceTls.ca.validUntilAndFingerprint':
    'Valid until {{date}}. SHA-256 fingerprint:',
  'serviceTls.ca.copyFingerprint': 'Copy fingerprint',
  'serviceTls.ca.downloadButton': 'Download CA certificate',
  'serviceTls.ca.createdOnFirstEnable':
    'The CA certificate clients use to verify this database is created the first time TLS is turned on.',
  'serviceTls.toast.turnedOff': 'TLS turned off for {{serviceName}}',
  'serviceTls.toast.enabled': '{{serviceName}} now offers TLS',
  'serviceTls.toast.changeFailed': 'Could not change the TLS mode',
  'serviceTls.toast.changeFailedFallback': 'The TLS mode was not changed.',
  'serviceTls.toast.caDownloaded': 'CA certificate downloaded',
  'serviceTls.toast.caDownloadFailed': 'Could not download the CA certificate',
  'serviceTls.toast.caDownloadFailedFallback':
    'The CA certificate is unavailable.',
  'serviceTls.error.loadTitle': 'Could not load the TLS status',
  'serviceTls.error.loadFallback': 'The TLS status could not be loaded.',

  // ServiceHealthcheckCard
  'serviceHealthcheck.cardTitle': 'Health checks',
  'serviceHealthcheck.unavailableTitle':
    'Health check settings are not available',
  'serviceHealthcheck.unavailableWithReason':
    '{{serviceName}} has no configurable health check: {{reason}}.',
  'serviceHealthcheck.unavailableNoReason':
    '{{serviceName}} has no configurable health check.',
  'serviceHealthcheck.applyBlocked.cannotRecreate':
    'Web.Casa cannot recreate it from here',
  'serviceHealthcheck.applyBlocked.saveFirst': 'Save your changes first',
  'serviceHealthcheck.status.pendingRecreate': 'Pending recreate',
  'serviceHealthcheck.status.applied': 'Applied',
  'serviceHealthcheck.runningSummary':
    'The running container is checked every {{interval}} ({{perMinute}} per minute).',
  'serviceHealthcheck.runningValue': 'Running: {{value}}',
  'serviceHealthcheck.overridesIgnored.title':
    "This service's overrides are not being used",
  'serviceHealthcheck.overridesIgnored.body':
    'They no longer combine with the instance default, so new containers get the values above without them: {{reason}}. Change or clear them below.',
  'serviceHealthcheck.startIntervalIgnored.title':
    "This host's Docker ignores the start interval",
  'serviceHealthcheck.startIntervalIgnored.body':
    'Containers here are checked every {{startInterval}} for as long as they run. Docker Engine 25 or later checks them every {{interval}} once healthy.',
  'serviceHealthcheck.inheritedFromInstanceDefault': 'the instance default',
  'serviceHealthcheck.saveOverrides': 'Save overrides',
  'serviceHealthcheck.applyNowHint':
    'Apply now recreates the container; it restarts briefly.',
  'serviceHealthcheck.adminSetsDefault':
    'An administrator sets the instance default.',
  'serviceHealthcheck.applyNow': 'Apply now',
  'serviceHealthcheck.toast.saved':
    'Health check settings saved for {{serviceName}}',
  'serviceHealthcheck.toast.saveFailed':
    'Could not save the health check settings',
  'serviceHealthcheck.toast.saveFailedFallback':
    'The settings were not changed.',
  'serviceHealthcheck.toast.recreated':
    '{{serviceName}} was recreated with its health check',
  'serviceHealthcheck.toast.recreateFailed':
    'Could not recreate {{serviceName}}',
  'serviceHealthcheck.toast.recreateFailedFallback':
    'The original container was kept.',
  'serviceHealthcheck.error.refreshTitle':
    'Could not refresh the health check settings',
  'serviceHealthcheck.error.refreshFallback':
    'Showing the settings as last loaded.',
  'serviceHealthcheck.error.loadTitle':
    'Could not load the health check settings',
  'serviceHealthcheck.error.loadFallback':
    'The health check settings could not be loaded.',

  // ServiceBackupSetup, TriggerBackupDialog, TriggerBackupDestinationStatus, trigger-backup-state
  'serviceBackup.setup.setUpBackups': 'Set up backups',
  'serviceBackup.setup.setUpShort': 'Set up',
  'serviceBackup.setup.scheduleBackups': 'Schedule backups',
  'serviceBackup.setup.scheduleShort': 'Schedule',
  'serviceBackup.setup.storeIn': 'Store the backups in',
  'serviceBackup.empty.noDestinationTitle': 'No backup destination configured',
  'serviceBackup.empty.noDestinationDescription':
    'Backups are stored in an S3-compatible bucket, such as AWS S3, Cloudflare R2 or MinIO. Add one, then back up this database now or on a schedule, for example every night at 02:00.',
  'serviceBackup.empty.createDestination': 'Create destination',
  'serviceBackup.empty.noBackupsTitle': 'No backups of this database yet',
  'serviceBackup.empty.noBackupsDescription':
    'Take one now, or schedule recurring backups so a recent copy always exists.',
  'serviceBackup.empty.backUpNow': 'Back up now',
  'serviceBackup.destinations.loadingAriaLabel': 'Loading backup destinations',
  'serviceBackup.destinations.loadFailed':
    'Could not load backup destinations. Your configured destinations may still be available.',
  'serviceBackup.destinations.refreshFailed':
    'Could not refresh backup destinations. Showing the last loaded list.',
  'serviceBackup.destinations.permissionExplanation':
    'You may not have permission to view backup destinations. Ask an administrator for access.',
  'serviceBackup.destinations.unavailableExplanation':
    'The server could not be reached or is temporarily unavailable.',
  'serviceBackup.destinations.restricted':
    'Your role cannot choose a backup destination. The backup is saved to the default destination set by an administrator.',
  'serviceBackup.destinations.selectedMissing':
    'The selected destination is no longer available. Choose another destination.',
  'serviceBackup.destinations.serverResponse': 'Server response: {{detail}}',
  'serviceBackup.destinations.retrying': 'Retrying...',
  'serviceBackup.destinations.emptyTitle': 'No S3 sources configured',
  'serviceBackup.destinations.emptyDescription':
    'You need to create an S3 source before you can trigger backups.',
  'serviceBackup.destinations.createS3Source': 'Create S3 source',
  'serviceBackup.restart.reasonFallback':
    'This backup restarts the database to turn on WAL archiving.',
  'serviceBackup.restart.unknown':
    'Could not check whether this backup restarts the database. If it would, you will be asked to confirm before anything changes.',
  'serviceBackup.restart.alertTitle': 'This backup restarts the database',
  'serviceBackup.dialog.triggerFailed': 'Failed to trigger backup',
  'serviceBackup.dialog.startedToastTitle': 'Backup started successfully',
  'serviceBackup.dialog.startedToastRestartDescription':
    'A backup of {{serviceName}} has been triggered. It restarts {{serviceName}} to turn on WAL archiving first.',
  'serviceBackup.dialog.startedToastDescription':
    'A backup of {{serviceName}} has been triggered.',
  'serviceBackup.dialog.title': 'Trigger backup',
  'serviceBackup.dialog.descriptionPrefix': 'Create a backup of',
  'serviceBackup.dialog.descriptionSuffix':
    'and store it in an S3-compatible storage.',
  'serviceBackup.dialog.startButton': 'Start backup',
  'serviceBackup.dialog.destinationLabel': 'Storage destination',
  'serviceBackup.dialog.destinationPlaceholder': 'Select an S3 source',
  'serviceBackup.dialog.defaultSourceTitle': 'Default source',
  'serviceBackup.dialog.defaultBadge': 'Default',
  'serviceBackup.dialog.destinationDescriptionDefault':
    'Defaults to ⭐ {{name}}. Pick a different source to override.',
  'serviceBackup.dialog.destinationDescriptionFallback':
    'The S3-compatible storage where the backup will be saved.',
  'serviceBackup.dialog.backupTypeLabel': 'Backup type',
  'serviceBackup.dialog.backupTypePlaceholder': 'Select backup type',
  'serviceBackup.dialog.backupTypeFull': 'Full Backup',
  'serviceBackup.dialog.backupTypeIncremental': 'Incremental backup',
  'serviceBackup.dialog.backupTypeDescription':
    'Full backups include all data. Incremental backups only include changes since the last backup.',
  'serviceBackup.dialog.confirmRestartLabel':
    'I understand {{serviceName}} will restart, and its connections will drop briefly',

  // MigrateS3Dialog
  'serviceMigrateS3.validation.sourceRequired':
    'Choose the service to copy from',
  'serviceMigrateS3.toast.copiedOne':
    'Copied {{count}} bucket to {{serviceName}}',
  'serviceMigrateS3.toast.copiedOther':
    'Copied {{count}} buckets to {{serviceName}}',
  'serviceMigrateS3.toast.copiedDescription':
    'From {{sourceBackend}} to {{targetBackend}}. Re-run it to pick up later writes.',
  'serviceMigrateS3.toast.failedTitle': 'Failed to migrate data',
  'serviceMigrateS3.toast.failedFallback': 'The copy did not complete.',
  'serviceMigrateS3.title': 'Migrate data into {{serviceName}}',
  'serviceMigrateS3.description':
    'Copy every bucket from another S3 service (RustFS or Garage). The source is only read and nothing in {{serviceName}} is deleted.',
  'serviceMigrateS3.copyFromLabel': 'Copy from',
  'serviceMigrateS3.noOtherSourcePlaceholder':
    'No other S3 service on the control plane',
  'serviceMigrateS3.selectServicePlaceholder': 'Select a service',
  'serviceMigrateS3.copyFromDescription':
    'Both services must run on the control plane. Create the target service first to switch engines.',
  'serviceMigrateS3.submitButton': 'Copy data',

  // WodenBase REST SQL & read-only MCP card
  'serviceWodenbase.title': 'REST SQL & Read-Only MCP (Port 8739)',
  'serviceWodenbase.description':
    'Optional HTTPS interfaces bound exclusively to loopback/internal port 8739. Public TLS endpoints only expose MySQL port 8738.',
  'serviceWodenbase.status.enabled': 'Enabled',
  'serviceWodenbase.status.enabledReadonly': 'Enabled (Read-only)',
  'serviceWodenbase.status.disabled': 'Disabled',
  'serviceWodenbase.empty.title': 'REST SQL and MCP are turned off',
  'serviceWodenbase.empty.description':
    'Enable either interface independently in Edit service settings. Both require managed Server TLS and stay bound to 127.0.0.1 / internal network port 8739.',
  'serviceWodenbase.empty.restSummary':
    'HTTPS REST SQL (/api/v1/sql) for app read/write queries over HTTP.',
  'serviceWodenbase.empty.mcpSummary':
    'HTTPS MCP (/mcp) scoped strictly to the SELECT-only wc_ro account for AI tools.',
  'serviceWodenbase.empty.editAction': 'Edit service settings',
  'serviceWodenbase.rest.title': 'REST SQL API',
  'serviceWodenbase.rest.badge': '8739 /api/v1/sql',
  'serviceWodenbase.rest.hostUrlLabel': 'Host loopback URL',
  'serviceWodenbase.rest.internalUrlLabel': 'Container network URL',
  'serviceWodenbase.rest.copyUrl': 'Copy URL',
  'serviceWodenbase.rest.envNote':
    'This read/write credential is injected into linked application containers as WODENBASE_REST_URL and WODENBASE_REST_API_KEY.',
  'serviceWodenbase.rest.revealButton': 'Show Key',
  'serviceWodenbase.rest.hideButton': 'Hide Key',
  'serviceWodenbase.rest.keyLabel': 'REST API key (audited reveal)',
  'serviceWodenbase.rest.revealFailed':
    'Failed to reveal REST API key. Check permissions and audit status.',
  'serviceWodenbase.rest.disabledHint':
    'Disabled. Turn on enable_rest in Edit service settings to expose HTTPS REST SQL.',
  'serviceWodenbase.mcp.title': 'Read-Only MCP',
  'serviceWodenbase.mcp.badge': '8739 /mcp',
  'serviceWodenbase.mcp.isolationNote':
    'Strictly isolated to the read-only wc_ro account and never mixed into linked application container environment variables.',
  'serviceWodenbase.mcp.endpointLabel': 'Host loopback MCP URL',
  'serviceWodenbase.mcp.revealButton': 'Show Read-Only MCP Key',
  'serviceWodenbase.mcp.hideButton': 'Hide Read-Only MCP Key',
  'serviceWodenbase.mcp.keyLabel': 'Read-only MCP API key (audited reveal)',
  'serviceWodenbase.mcp.revealFailed':
    'Failed to reveal read-only MCP API key. Check permissions and audit status.',
  'serviceWodenbase.mcp.configLabel': 'MCP client JSON snippet',
  'serviceWodenbase.mcp.copyConfig': 'Copy JSON',
  'serviceWodenbase.mcp.copied': 'Copied',
  'serviceWodenbase.mcp.copyKey': 'Copy key',
  'serviceWodenbase.mcp.copyFailed': 'Copy failed',
  'serviceWodenbase.mcp.headersNote':
    'Clients must send Accept: application/json, text/event-stream and trust the managed self-signed CA (for example via NODE_EXTRA_CA_CERTS or SSL_CERT_FILE pointing to the downloaded CA PEM).',
  'serviceWodenbase.mcp.disabledHint':
    'Disabled. Turn on enable_mcp in Edit service settings to expose read-only MCP.',
} as const
