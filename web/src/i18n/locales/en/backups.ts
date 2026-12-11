// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enBackups = {
  // Backup coverage (lib/backup-coverage.ts & BackupCoverageOptions.tsx)
  'backupCoverage.label': 'Backup targets',
  'backupCoverage.mode.all.label': 'All databases (recommended)',
  'backupCoverage.mode.all.description':
    'Back up every database currently on the host — and any new database you create later, automatically.',
  'backupCoverage.mode.specific.label': 'Specific databases',
  'backupCoverage.mode.specific.description':
    'Pick the databases this schedule should back up. New databases are not included unless you attach them.',
  'backupCoverage.mode.controlPlane.label': 'Control plane only',
  'backupCoverage.mode.controlPlane.description':
    "Only Web.Casa's own database: projects, environment variables, domains and users, what you need to restore this instance. For databases backed up elsewhere, or a more frequent schedule.",
  'backupCoverage.databasesGroupAria': 'Databases to back up',
  'backupCoverage.includeControlPlane.label':
    'Also back up the Web.Casa control plane',
  'backupCoverage.includeControlPlane.description':
    "Includes Web.Casa's own database (users, projects, service configs, audit logs, error groups). Recommended unless you use Web.Casa purely as a backup orchestrator for external databases.",
  'backupCoverage.error.nothingToBackUp':
    'This schedule would back up nothing. Select at least one database, or turn on "Also back up the Web.Casa control plane."',
  'backupCoverage.summary.all': 'All databases',
  'backupCoverage.summary.allWithControlPlane':
    'All databases and the Web.Casa control plane',
  'backupCoverage.summary.controlPlaneOnly': 'Only the Web.Casa control plane',
  'backupCoverage.summary.nothing':
    'Nothing: no databases are attached and the control plane is off',
  'backupCoverage.summary.databases.one': '{{count}} database',
  'backupCoverage.summary.databases.other': '{{count}} databases',
  'backupCoverage.summary.databasesWithControlPlane.one':
    '{{count}} database and the Web.Casa control plane',
  'backupCoverage.summary.databasesWithControlPlane.other':
    '{{count}} databases and the Web.Casa control plane',

  // Schedule preset options (lib/schedule-options.ts)
  'scheduleOptions.every12Hours.label': 'Every 12 hours',
  'scheduleOptions.every12Hours.description': 'Runs at 00:00 and 12:00',
  'scheduleOptions.daily.label': 'Daily',
  'scheduleOptions.daily.description': 'Runs every day at midnight',
  'scheduleOptions.weekly.label': 'Weekly',
  'scheduleOptions.weekly.description': 'Runs every Sunday at midnight',
  'scheduleOptions.monthly.label': 'Monthly',
  'scheduleOptions.monthly.description':
    'Runs on the first day of every month at midnight',
  'scheduleOptions.custom.label': 'Custom',
  'scheduleOptions.custom.description': 'Specify a custom cron expression',

  // Found in S3 badge (pages/service-restore/FoundInS3Badge.tsx)
  'foundInS3.badge': 'Found in S3',
  'foundInS3.tooltip':
    'This backup was found in S3 and has no backup record on this Web.Casa server. Another server may have created it. To restore it, open the destination database’s Restore page and search this S3 source.',

  // Backup detail (pages/BackupDetail.tsx)
  'backupDetail.state.completed': 'Completed',
  'backupDetail.state.failed': 'Failed',
  'backupDetail.state.running': 'Running',
  'backupDetail.state.pending': 'Pending',
  'backupDetail.state.cancelled': 'Cancelled',
  'backupDetail.backupType.scheduled': 'Scheduled',
  'backupDetail.backupType.manual': 'Manual',
  'backupDetail.backupType.full': 'Full',
  'backupDetail.backupType.incremental': 'Incremental',
  'backupDetail.copyField': 'Copy {{field}}',
  'backupDetail.shortLabel': 'Backup #{{id}}',
  'backupDetail.fallbackTitle': 'Backup Details',
  'backupDetail.s3SourceFallback': 'S3 Source',
  'backupDetail.titlePrefix': 'Backup',
  'backupDetail.unknownError': 'Unknown error',
  'backupDetail.toast.cancelledTitle': 'Backup cancelled',
  'backupDetail.toast.alreadyTerminal':
    'Backup was already terminal — nothing to cancel.',
  'backupDetail.toast.cancelStopping':
    'Engine will stop on the next heartbeat tick (within ~5s).',
  'backupDetail.toast.cancelFailed': 'Failed to cancel backup',
  'backupDetail.toast.deletedTitle': 'Backup deleted',
  'backupDetail.toast.deletedDesc':
    'The stored backup data and its history record were removed.',
  'backupDetail.toast.deleteFallback':
    'Backup deletion failed. Retry or check the backup dependencies.',
  'backupDetail.toast.deleteFailed': 'Failed to delete backup',
  'backupDetail.loadErrorTitle': "Couldn't load backup",
  'backupDetail.unexpectedError':
    'An unexpected error occurred. Please try again.',
  'backupDetail.notFoundTitle': 'Backup not found',
  'backupDetail.notFoundDesc': 'The requested backup could not be found.',
  'backupDetail.userFallback': 'User #{{id}}',
  'backupDetail.fact.service': 'Service',
  'backupDetail.fact.s3Source': 'S3 source',
  'backupDetail.fact.createdBy': 'Created by',
  'backupDetail.fact.retainedUntil': 'Retained until',
  'backupDetail.keptUntilDeleted': 'Kept until deleted',
  'backupDetail.fact.compression': 'Compression',
  'backupDetail.uncompressed': 'Uncompressed',
  'backupDetail.action.copyS3Path': 'Copy S3 path',
  'backupDetail.action.restore': 'Restore this backup',
  'backupDetail.action.cancelling': 'Cancelling…',
  'backupDetail.action.deleting': 'Deleting…',
  'backupDetail.overview.title': 'Overview',
  'backupDetail.overview.status': 'Status',
  'backupDetail.overview.finishedAt': 'Finished {{time}}',
  'backupDetail.overview.inProgress': 'In progress',
  'backupDetail.overview.duration': 'Duration',
  'backupDetail.overview.notFinished': 'Not finished',
  'backupDetail.overview.size': 'Size',
  'backupDetail.overview.soFar': 'so far',
  'backupDetail.overview.compression': '{{type}} compression',
  'backupDetail.overview.type': 'Type',
  'backupDetail.overview.files.one': '{{count}} file',
  'backupDetail.overview.files.other': '{{count}} files',
  'backupDetail.callout.notStarted': 'Backup has not started',
  'backupDetail.callout.failed': 'Backup failed',
  'backupDetail.children.title': 'Services in this backup',
  'backupDetail.children.description':
    'External services whose data was captured in this backup run.',
  'backupDetail.children.col.service': 'Service',
  'backupDetail.children.col.type': 'Type',
  'backupDetail.children.col.state': 'State',
  'backupDetail.children.col.size': 'Size',
  'backupDetail.children.col.duration': 'Duration',
  'backupDetail.children.col.error': 'Error',
  'backupDetail.details.title': 'Details',
  'backupDetail.details.description':
    'Storage, provenance, and integrity metadata for this backup.',
  'backupDetail.details.backupId': 'Backup ID',
  'backupDetail.details.location': 'Location',
  'backupDetail.details.startedAt': 'Started at',
  'backupDetail.details.finishedAt': 'Finished at',
  'backupDetail.details.step': 'Step',
  'backupDetail.details.starting': 'starting…',
  'backupDetail.details.attempt': 'Attempt',
  'backupDetail.details.attemptOf': '{{current}} of {{max}}',
  'backupDetail.details.timeout': 'Timeout',
  'backupDetail.details.schedule': 'Schedule',
  'backupDetail.details.scheduleNumber': 'Schedule #{{id}}',
  'backupDetail.details.checksum': 'Checksum',
  'backupDetail.tags.title': 'Tags',
  'backupDetail.tags.description': 'Labels attached to this backup.',
  'backupDetail.delete.resourceType': 'backup',
  'backupDetail.delete.confirmLabel': 'Delete permanently',
  'backupDetail.delete.consequencesService':
    'This removes the backup data of {{service}} from object storage and deletes its history record. It can no longer be restored.',
  'backupDetail.delete.consequencesDefault':
    'This removes the backup data from object storage and deletes its history record. It can no longer be restored.',
  'backupDetail.cancelDialog.title': 'Cancel this backup?',
  'backupDetail.cancelDialog.descBefore': 'The backup will be flipped to ',
  'backupDetail.cancelDialog.descStatus': 'failed',
  'backupDetail.cancelDialog.descAfter':
    '. If the engine is mid-dump it stops on the next heartbeat tick (within ~5 seconds) and any partial S3 object is cleaned up by rollback.',
  'backupDetail.cancelDialog.keepRunning': 'Keep running',
  'backupDetail.cancelDialog.confirm': 'Cancel backup',

  // S3 source detail (pages/S3SourceDetail.tsx)
  's3SourceDetail.fallbackTitle': 'S3 Source Details',
  's3SourceDetail.backToBackups': 'Back to backups',
  's3SourceDetail.notFoundTitle': 'S3 source not found',
  's3SourceDetail.notFoundDesc': 'The requested S3 source could not be found.',
  's3SourceDetail.fact.bucket': 'Bucket',
  's3SourceDetail.fact.region': 'Region',
  's3SourceDetail.fact.source': 'Source',
  's3SourceDetail.fact.sourceCloud': 'Web.Casa Cloud',
  's3SourceDetail.fact.sourceDefault': 'Default',
  's3SourceDetail.fact.sourceManual': 'Manual',
  's3SourceDetail.fact.created': 'Created',
  's3SourceDetail.action.testConnection': 'Test connection',
  's3SourceDetail.action.testing': 'Testing…',
  's3SourceDetail.discovery.selectSourceError': 'Select an S3 source to scan.',
  's3SourceDetail.discovery.fallbackError':
    'Check the S3 connection and retry discovery.',
  's3SourceDetail.discovery.incomplete': 'Discovery incomplete',
  's3SourceDetail.discovery.noneFound': 'No additional backups found in S3.',
  's3SourceDetail.discovery.found.one':
    'Found {{count}} additional backup in S3.',
  's3SourceDetail.discovery.found.other':
    'Found {{count}} additional backups in S3.',
  's3SourceDetail.toast.unknownSourceId': 'S3 source id is unknown',
  's3SourceDetail.toast.connectionSucceeded': 'S3 connection succeeded',
  's3SourceDetail.toast.connectionFailed': 'S3 connection failed',
  's3SourceDetail.toast.connectionTestFailed': 'S3 connection test failed',
  's3SourceDetail.toast.deleteScheduleError':
    'Failed to delete backup schedule',
  's3SourceDetail.toast.deleteScheduleSuccess':
    'Backup schedule deleted successfully',
  's3SourceDetail.toast.disableScheduleError':
    'Failed to disable backup schedule',
  's3SourceDetail.toast.disableScheduleSuccess': 'Backup schedule disabled',
  's3SourceDetail.toast.enableScheduleError':
    'Failed to enable backup schedule',
  's3SourceDetail.toast.enableScheduleSuccess': 'Backup schedule enabled',
  's3SourceDetail.toast.runEnqueued': 'Backup run enqueued',
  's3SourceDetail.toast.runStartFailed': 'Failed to start backup run',
  's3SourceDetail.schedules.title': 'Backup schedules',
  's3SourceDetail.schedules.description':
    'Scheduled backups writing to this S3 source',
  's3SourceDetail.schedules.newAria': 'New schedule',
  's3SourceDetail.schedules.newButton': 'New Schedule',
  's3SourceDetail.schedules.emptyTitle': 'No schedules for this source',
  's3SourceDetail.schedules.emptyDesc':
    'Create a schedule to back up automatically to this S3 target',
  's3SourceDetail.schedules.emptyAction': 'New schedule',
  's3SourceDetail.schedules.col.name': 'Name',
  's3SourceDetail.schedules.col.type': 'Type',
  's3SourceDetail.schedules.col.schedule': 'Schedule',
  's3SourceDetail.schedules.col.status': 'Status',
  's3SourceDetail.schedules.col.retention': 'Retention',
  's3SourceDetail.schedules.col.timeout': 'Timeout',
  's3SourceDetail.schedules.col.lastRun': 'Last run',
  's3SourceDetail.schedules.col.nextRun': 'Next run',
  's3SourceDetail.schedules.col.actions': 'Actions',
  's3SourceDetail.schedules.statusEnabled': 'Enabled',
  's3SourceDetail.schedules.statusDisabled': 'Disabled',
  's3SourceDetail.schedules.retentionDays.one': '{{count}} day',
  's3SourceDetail.schedules.retentionDays.other': '{{count}} days',
  's3SourceDetail.schedules.engineDefault': 'engine default',
  's3SourceDetail.schedules.actionsAria': 'Actions for {{name}}',
  's3SourceDetail.schedules.runNow': 'Run now',
  's3SourceDetail.schedules.disable': 'Disable',
  's3SourceDetail.schedules.enable': 'Enable',
  's3SourceDetail.backups.title': 'Recent backups',
  's3SourceDetail.backups.description':
    'Backups that have been written to this S3 source',
  's3SourceDetail.backups.searchS3Title':
    'Search this bucket for backups this Web.Casa server has no record of, such as ones made by another server',
  's3SourceDetail.backups.searchS3Full': 'Search S3 for backups',
  's3SourceDetail.backups.searchS3Short': 'Search S3',
  's3SourceDetail.backups.searchPlaceholder':
    'Search by service, engine, state, or UUID…',
  's3SourceDetail.backups.empty': 'No backups found for this S3 source.',
  's3SourceDetail.backups.noMatch': 'No backups match “{{query}}”.',
  's3SourceDetail.backups.fallbackName': 'Backup',
  's3SourceDetail.backups.fromEarlierScan': 'From an earlier scan',
  's3SourceDetail.backups.retainedUntil': 'Retained until {{date}}',
  's3SourceDetail.backups.retainedUntilTitle':
    'Retention deletes this backup on {{dateTime}}',
  's3SourceDetail.backups.keptUntilDeleted': 'Kept until deleted',
  's3SourceDetail.backups.keptUntilDeletedTitle':
    'No schedule retention applies to this backup, so it is kept until someone deletes it.',
  's3SourceDetail.pagination.showing': 'Showing {{start}}–{{end}} of {{total}}',
  's3SourceDetail.pagination.previous': 'Previous',
  's3SourceDetail.pagination.next': 'Next',
  's3SourceDetail.pagination.pageOf': 'Page {{page}} of {{total}}',
  's3SourceDetail.connection.title': 'Connection',
  's3SourceDetail.connection.endpointUrl': 'Endpoint URL',
  's3SourceDetail.connection.forcePathStyle': 'Force path style',
  's3SourceDetail.connection.workerCredentials': 'Worker node credentials',
  's3SourceDetail.connection.accessKeyId': 'Access key ID',
  's3SourceDetail.connection.secretKey': 'Secret key',
  's3SourceDetail.workerCreds.cloud.label': 'Scoped by Web.Casa Cloud',
  's3SourceDetail.workerCreds.cloud.description':
    'Each worker job gets a short-lived credential for its own service’s prefix, minted by Web.Casa Cloud.',
  's3SourceDetail.workerCreds.allowFull.label': 'Full credentials allowed',
  's3SourceDetail.workerCreds.allowFull.description':
    'If this store cannot mint a scoped credential, worker nodes receive this source’s own key and can read and delete every backup in the bucket.',
  's3SourceDetail.workerCreds.scoped.label': 'Scoped per job',
  's3SourceDetail.workerCreds.scoped.description':
    'Each worker job gets a short-lived credential for its own service’s prefix. If this store cannot mint one, the job is refused.',
  's3SourceDetail.pathStyleReason.ipAddressEndpoint':
    'Forced: the endpoint is an IP address, where bucket.host addressing cannot resolve.',
  's3SourceDetail.pathStyleReason.managedObjectStore':
    'Forced: the endpoint is a Web.Casa-managed object store, which serves path-style requests only.',
  's3SourceDetail.pathStyleReason.configured': 'As configured on this source.',
  's3SourceDetail.deleteSchedule.consequences':
    'Existing backups created by this schedule will not be removed, but no new backups will run on this schedule.',

  // Backup schedules: shared forms, selector, detail & run detail
  'backupSchedule.servicesSelector.empty':
    "No external services found. Add a Postgres, Redis, MongoDB, or RustFS service first and they'll appear here.",
  'backupSchedule.servicesSelector.selectAllAria': 'Select all services',
  'backupSchedule.servicesSelector.selectAll': 'Select all ({{count}})',
  'backupSchedule.servicesSelector.selectOneAria': 'Select {{name}}',
  'backupSchedule.backToS3Source': 'Back to S3 source',
  'backupSchedule.notFoundTitle': 'Schedule not found',
  'backupSchedule.delete.resourceType': 'backup schedule',
  'backupSchedule.delete.confirmLabel': 'Delete schedule',
  'backupSchedule.error.nameRequired': 'Schedule name is required',
  'backupSchedule.error.customCronRequired': 'Enter a custom cron expression',
  'backupSchedule.error.cronSelectOrEnter':
    'Please select or enter a schedule expression',
  'backupSchedule.error.maxRuntimePositive':
    'Max runtime must be a positive number of hours',
  'backupSchedule.section.detailsTitle': 'Schedule details',
  'backupSchedule.section.detailsDesc':
    'Give this recurring backup a recognizable name.',
  'backupSchedule.section.timingTitle': 'Timing and retention',
  'backupSchedule.section.timingDesc':
    'Choose when backups run and how long they are kept.',
  'backupSchedule.section.coverageTitle': 'Backup coverage',
  'backupSchedule.section.coverageDesc': 'Choose what every run backs up.',
  'backupSchedule.field.name': 'Schedule name',
  'backupSchedule.field.namePlaceholder': 'Daily Backup',
  'backupSchedule.field.descriptionOptional': 'Description (optional)',
  'backupSchedule.field.descriptionOptionalCap': 'Description (Optional)',
  'backupSchedule.field.descriptionPlaceholder': 'Daily backup at midnight',
  'backupSchedule.field.backupType': 'Backup type',
  'backupSchedule.field.backupTypePlaceholder': 'Select type',
  'backupSchedule.backupType.manual': 'Manual',
  'backupSchedule.backupType.scheduled': 'Scheduled',
  'backupSchedule.field.schedule': 'Schedule',
  'backupSchedule.field.customCron': 'Custom cron expression',
  'backupSchedule.field.customCronHelp':
    'Format: second minute hour day month weekday. Use names such as SUN for weekdays.',
  'backupSchedule.field.retention': 'Retention period (days)',
  'backupSchedule.field.retentionCap': 'Retention Period (days)',
  'backupSchedule.field.maxRuntime': 'Max runtime (hours)',
  'backupSchedule.field.maxRuntimePlaceholder': 'auto',
  'backupSchedule.field.maxRuntimeHelpCreate':
    'Wall-clock ceiling for one backup attempt. Leave empty to use the engine default (24h for Postgres, 4h for Redis/MongoDB, 12h for S3 mirror).',
  'backupSchedule.field.maxRuntimeHelpEdit':
    'Wall-clock ceiling for one backup attempt. Leave empty to use the engine default.',
  'backupSchedule.field.enabled': 'Enabled',

  // Create backup schedule
  'backupSchedule.create.breadcrumb': 'New schedule',
  'backupSchedule.create.pageTitle': 'New backup schedule',
  'backupSchedule.create.pageDesc':
    "Run this S3 source's backup on a recurring cron schedule.",
  'backupSchedule.create.submit': 'Create schedule',
  'backupSchedule.create.submitting': 'Creating…',
  'backupSchedule.create.toast.errorTitle': 'Failed to create backup schedule',
  'backupSchedule.create.toast.success': 'Backup schedule created successfully',

  // Edit backup schedule
  'backupSchedule.edit.fallbackTitle': 'Edit Schedule',
  'backupSchedule.edit.pageTitleNamed': 'Edit — {{name}}',
  'backupSchedule.edit.cardTitle': 'Edit backup schedule',
  'backupSchedule.edit.cardDesc':
    "Update this schedule's name, cadence, or retention settings.",
  'backupSchedule.edit.readFailureResource': 'Backup schedule',
  'backupSchedule.edit.notFoundMissing': 'Schedule {{id}} does not exist.',
  'backupSchedule.edit.notFoundMismatch':
    'Schedule {{id}} does not belong to S3 source {{sourceId}}.',
  'backupSchedule.edit.submit': 'Save changes',
  'backupSchedule.edit.submitting': 'Saving…',
  'backupSchedule.edit.toast.errorTitle': 'Failed to update schedule',
  'backupSchedule.edit.toast.success': 'Backup schedule updated',

  // Schedule detail
  'backupSchedule.runState.completed': 'completed',
  'backupSchedule.runState.failed': 'failed',
  'backupSchedule.runState.running': 'running',
  'backupSchedule.runState.pending': 'pending',
  'backupSchedule.runState.cancelled': 'cancelled',
  'backupSchedule.trigger.scheduled': 'scheduled',
  'backupSchedule.trigger.manual': 'manual',
  'backupSchedule.trigger.cron': 'cron',
  'backupSchedule.detail.fallbackTitle': 'Schedule Detail',
  'backupSchedule.detail.s3SourceFallback': 'S3 Source {{id}}',
  'backupSchedule.detail.loadErrorTitle': "Couldn't load schedule",
  'backupSchedule.detail.notFoundDesc':
    'The requested backup schedule could not be found.',
  'backupSchedule.detail.failedCount': '{{count}} failed',
  'backupSchedule.detail.toast.runEnqueuedTitle': 'Run enqueued',
  'backupSchedule.detail.toast.runEnqueuedDesc.one':
    'Scheduler run #{{runId}} fan-out: {{count}} job pending.',
  'backupSchedule.detail.toast.runEnqueuedDesc.other':
    'Scheduler run #{{runId}} fan-out: {{count}} jobs pending.',
  'backupSchedule.detail.toast.enqueueFailed': 'Failed to enqueue backup',
  'backupSchedule.detail.toast.disabled': 'Schedule disabled',
  'backupSchedule.detail.toast.disableFailed': 'Failed to disable schedule',
  'backupSchedule.detail.toast.enabled': 'Schedule enabled',
  'backupSchedule.detail.toast.enableFailed': 'Failed to enable schedule',
  'backupSchedule.detail.toast.deleted': 'Schedule deleted',
  'backupSchedule.detail.toast.deleteFailed': 'Failed to delete schedule',
  'backupSchedule.detail.toast.cleanupPreviewFailed': 'Cleanup preview failed',
  'backupSchedule.detail.toast.cleanupDeletedTitle': 'Expired backups deleted',
  'backupSchedule.detail.toast.cleanupDeletedDesc.one':
    "{{count}} backup removed by this schedule's retention policy.",
  'backupSchedule.detail.toast.cleanupDeletedDesc.other':
    "{{count}} backups removed by this schedule's retention policy.",
  'backupSchedule.detail.toast.cleanupPartialTitle':
    'Cleanup completed with failures',
  'backupSchedule.detail.toast.cleanupPartialDesc':
    '{{deleted}} deleted, {{failed}} failed.',
  'backupSchedule.detail.toast.cleanupFailed': 'Cleanup failed',
  'backupSchedule.detail.toast.attachError': 'Failed to attach services',
  'backupSchedule.detail.toast.attachSuccess': 'Services attached',
  'backupSchedule.detail.toast.detachError': 'Failed to detach service',
  'backupSchedule.detail.toast.detachSuccess': 'Service detached',
  'backupSchedule.detail.fact.cron': 'Cron expression',
  'backupSchedule.detail.fact.backupType': 'Backup type',
  'backupSchedule.detail.fact.retention': 'Retention',
  'backupSchedule.detail.fact.lastRun': 'Last run',
  'backupSchedule.detail.fact.nextRun': 'Next run',
  'backupSchedule.detail.action.running': 'Running…',
  'backupSchedule.detail.action.runNowDisabledTitle':
    'Enable the schedule before running',
  'backupSchedule.detail.action.runNowTitle': 'Enqueue a backup immediately',
  'backupSchedule.detail.action.editSchedule': 'Edit schedule',
  'backupSchedule.detail.action.moreActions': 'More actions',
  'backupSchedule.detail.action.cleanupExpired': 'Clean up expired backups',
  'backupSchedule.detail.config.title': 'Configuration',
  'backupSchedule.detail.config.description':
    'Additional settings for this schedule',
  'backupSchedule.detail.config.maxRuntime': 'Max runtime',
  'backupSchedule.detail.config.descriptionLabel': 'Description',
  'backupSchedule.detail.config.s3Source': 'S3 source',
  'backupSchedule.detail.config.backsUp': 'Backs up',
  'backupSchedule.detail.config.controlPlane': 'Control plane backup',
  'backupSchedule.detail.config.included': 'Included',
  'backupSchedule.detail.config.includedNote':
    "(Web.Casa's own database is backed up every run)",
  'backupSchedule.detail.config.skipped': 'Skipped',
  'backupSchedule.detail.config.skippedNote':
    '(only external services are backed up)',
  'backupSchedule.detail.runs.title': 'Run history',
  'backupSchedule.detail.runs.description':
    'Backup runs for this schedule, newest first. Tap a row for full details.',
  'backupSchedule.detail.runs.empty':
    'No runs yet — tap “Run now” to start the first backup.',
  'backupSchedule.detail.runs.col.started': 'Started',
  'backupSchedule.detail.runs.col.duration': 'Duration',
  'backupSchedule.detail.runs.col.state': 'State',
  'backupSchedule.detail.runs.col.trigger': 'Trigger',
  'backupSchedule.detail.runs.col.jobs': 'Jobs',
  'backupSchedule.detail.pagination.prevAria': 'Previous page',
  'backupSchedule.detail.pagination.nextAria': 'Next page',
  'backupSchedule.detail.targets.title': 'Backup targets',
  'backupSchedule.detail.targets.allDesc':
    'This schedule backs up every database on the host. New databases are automatically included on the next run.',
  'backupSchedule.detail.targets.allHintBefore':
    'To restrict this schedule to a specific list of databases, edit the schedule and switch to ',
  'backupSchedule.detail.targets.allHintStrong': 'Specific databases',
  'backupSchedule.detail.targets.allHintAfter': '.',
  'backupSchedule.detail.targets.specificDescBefore':
    'External services this schedule backs up on every run. Currently in ',
  'backupSchedule.detail.targets.specificDescStrong': 'specific',
  'backupSchedule.detail.targets.specificDescAfter':
    ' mode — only the listed services are included.',
  'backupSchedule.detail.targets.attachService': 'Attach service',
  'backupSchedule.detail.targets.readFailureResource': 'Attached databases',
  'backupSchedule.detail.targets.controlPlaneOnlyTitle': 'Control plane only',
  'backupSchedule.detail.targets.controlPlaneOnlyDescBefore':
    "Every run backs up Web.Casa's own database and no other databases. Click ",
  'backupSchedule.detail.targets.controlPlaneOnlyDescAfter': ' to add some.',
  'backupSchedule.detail.targets.nothingTitle': 'Nothing to back up',
  'backupSchedule.detail.targets.nothingDescBefore':
    'No databases are attached and the control plane is off. Click ',
  'backupSchedule.detail.targets.nothingDescAfter':
    ', or edit the schedule to include the control plane.',
  'backupSchedule.detail.targets.lastRequiredTitle':
    'This is the only thing the schedule backs up. Attach another database or include the control plane first.',
  'backupSchedule.detail.targets.detachAria': 'Detach {{name}}',
  'backupSchedule.detail.attachDialog.title': 'Attach services',
  'backupSchedule.detail.attachDialog.description':
    'Pick the external services to add to this schedule. Already-attached services are hidden.',
  'backupSchedule.detail.attachDialog.confirm': 'Attach',
  'backupSchedule.detail.cleanup.description.one':
    'Preview backups older than {{count}} day for this schedule before permanently removing their stored data and history records.',
  'backupSchedule.detail.cleanup.description.other':
    'Preview backups older than {{count}} days for this schedule before permanently removing their stored data and history records.',
  'backupSchedule.detail.cleanup.checking': 'Checking the retention policy…',
  'backupSchedule.detail.cleanup.nothingTitle': 'Nothing to clean up',
  'backupSchedule.detail.cleanup.foundTitle.one':
    '{{count}} expired backup found',
  'backupSchedule.detail.cleanup.foundTitle.other':
    '{{count}} expired backups found',
  'backupSchedule.detail.cleanup.withinWindow':
    'Every backup is still within this schedule’s retention window.',
  'backupSchedule.detail.cleanup.dryRunNote':
    'This was a dry run. No objects or history records have been changed.',
  'backupSchedule.detail.cleanup.backupsToDelete': 'Backups to delete',
  'backupSchedule.detail.cleanup.truncatedNote':
    'Showing the first 100 candidates. Cleanup removes only the backups shown; preview again afterward for the remaining backups.',
  'backupSchedule.detail.cleanup.finishedTitle': 'Cleanup finished',
  'backupSchedule.detail.cleanup.previewError':
    'The preview could not be loaded. Close this dialog and try again.',
  'backupSchedule.detail.cleanup.deleteShown.one':
    'Delete {{count}} shown backup',
  'backupSchedule.detail.cleanup.deleteShown.other':
    'Delete {{count}} shown backups',
  'backupSchedule.detail.deleteScheduleConsequences':
    'Existing backup records are not deleted, but no new backups will be scheduled.',
  'backupSchedule.detach.resourceType': 'service',
  'backupSchedule.detach.verb': 'Detach',
  'backupSchedule.detach.confirmLabel': 'Detach service',
  'backupSchedule.detach.consequences':
    'It is no longer backed up by schedule {{name}}. Existing backups are kept, and you can attach it again later.',
  'backupSchedule.cleanupConfirm.resourceType': 'expired backups of',
  'backupSchedule.cleanupConfirm.confirmLabel.one': 'Delete {{count}} backup',
  'backupSchedule.cleanupConfirm.confirmLabel.other':
    'Delete {{count}} backups',
  'backupSchedule.cleanupConfirm.consequences.one':
    'Permanently removes {{count}} backup older than {{days}} days, with its stored data and history record.',
  'backupSchedule.cleanupConfirm.consequences.other':
    'Permanently removes {{count}} backups older than {{days}} days, with their stored data and history records.',

  // Schedule run detail
  'backupSchedule.runDetail.runLabel': 'Run #{{runId}}',
  'backupSchedule.runDetail.pageTitleNamed': 'Run #{{runId}} • {{name}}',
  'backupSchedule.runDetail.toast.runCancelledTitle': 'Run cancelled',
  'backupSchedule.runDetail.toast.runAlreadyTerminal':
    'No live jobs to cancel — run was already terminal.',
  'backupSchedule.runDetail.toast.cancelledJobs.one':
    'Cancelled {{count}} job.',
  'backupSchedule.runDetail.toast.cancelledJobs.other':
    'Cancelled {{count}} jobs.',
  'backupSchedule.runDetail.toast.cancelRunFailed': 'Failed to cancel run',
  'backupSchedule.runDetail.toast.jobCancelledTitle': 'Job cancelled',
  'backupSchedule.runDetail.toast.jobAlreadyTerminal':
    'Backup #{{backupId}} was already terminal.',
  'backupSchedule.runDetail.toast.jobCancelledDesc':
    'Backup #{{backupId}} cancelled.',
  'backupSchedule.runDetail.toast.cancelJobFailed': 'Failed to cancel job',
  'backupSchedule.runDetail.invalidUrl':
    'Invalid run URL — missing schedule or run id.',
  'backupSchedule.runDetail.notFoundTitle': 'Run not found',
  'backupSchedule.runDetail.notFoundDesc':
    "Run #{{runId}} does not exist for this schedule. It may have been removed with the schedule's history.",
  'backupSchedule.runDetail.backToSchedule': 'Back to schedule',
  'backupSchedule.runDetail.allBackups': 'All backups',
  'backupSchedule.runDetail.schedulerTickFor': 'Scheduler tick for ',
  'backupSchedule.runDetail.action.cancelRun': 'Cancel run',
  'backupSchedule.runDetail.jobs.title': 'Backup jobs',
  'backupSchedule.runDetail.jobs.description':
    'One row per backup in this scheduler tick (control plane + each external service).',
  'backupSchedule.runDetail.jobs.loadFailed':
    'Failed to load jobs: {{message}}',
  'backupSchedule.runDetail.jobs.empty': 'No child jobs recorded for this run.',
  'backupSchedule.runDetail.jobs.refreshFailedTitle': "Couldn't refresh jobs",
  'backupSchedule.runDetail.jobs.refreshFailedDesc':
    'Showing the last loaded jobs.',
  'backupSchedule.runDetail.jobs.retryJobs': 'Retry jobs',
  'backupSchedule.runDetail.jobs.col.service': 'Service',
  'backupSchedule.runDetail.jobs.col.engine': 'Engine',
  'backupSchedule.runDetail.jobs.col.state': 'State',
  'backupSchedule.runDetail.jobs.col.started': 'Started',
  'backupSchedule.runDetail.jobs.col.duration': 'Duration',
  'backupSchedule.runDetail.jobs.col.size': 'Size',
  'backupSchedule.runDetail.jobs.col.error': 'Error',
  'backupSchedule.runDetail.stat.started': 'Started',
  'backupSchedule.runDetail.stat.finished': 'Finished',
  'backupSchedule.runDetail.stat.running': 'Running…',
  'backupSchedule.runDetail.stat.duration': 'Duration',
  'backupSchedule.runDetail.stat.jobs': 'Jobs',
  'backupSchedule.runDetail.cancelRunDialog.title': 'Cancel this run?',
  'backupSchedule.runDetail.cancelRunDialog.descBefore':
    'Every pending and running backup in this scheduler tick will be flipped to ',
  'backupSchedule.runDetail.cancelRunDialog.descAfter':
    '. Engines that are mid-dump will stop cleanly on the next heartbeat tick (within ~5 seconds). Already-completed backups stay completed.',
  'backupSchedule.runDetail.cancelJobDialog.title':
    'Cancel backup for {{name}}?',
  'backupSchedule.runDetail.cancelJobDialog.descBefore':
    'The backup will be flipped to ',
  'backupSchedule.runDetail.cancelJobDialog.descAfter':
    '. If the engine is mid-dump it stops on the next heartbeat tick (~5 seconds). Other backups in this run keep going.',
} as const
