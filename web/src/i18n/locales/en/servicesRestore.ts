// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enServicesRestore = {
  // Page title, header & breadcrumbs
  'serviceRestore.pageTitle': 'Restore service',
  'serviceRestore.header.targetPrefix': 'Target:',
  'serviceRestore.breadcrumbs.databases': 'Databases',
  'serviceRestore.breadcrumbs.databaseFallback': 'Database {{id}}',
  'serviceRestore.breadcrumbs.restore': 'Restore',
  'serviceRestore.invalidServiceId': 'Invalid service id.',

  // Service & section load errors (restore-state.ts)
  'serviceRestore.loadError.service.forbiddenTitle':
    'You do not have access to this database',
  'serviceRestore.loadError.service.forbiddenDescription':
    'Ask an administrator or the project owner for access to this database. If your session expired, sign in again and retry.',
  'serviceRestore.loadError.service.notFoundTitle': 'Database not found',
  'serviceRestore.loadError.service.notFoundDescription':
    'This database no longer exists or the link is wrong.',
  'serviceRestore.loadError.service.unavailableTitle':
    'Could not load this database',
  'serviceRestore.loadError.service.unavailableDescription':
    'Could not load this database. Check your connection and retry.',
  'serviceRestore.loadError.section.forbidden':
    'You do not have permission to read {{subject}}. Ask an administrator or the project owner for access to this database.',
  'serviceRestore.loadError.section.notFound':
    'Could not find {{subject}}. This database may no longer exist or the link is wrong.',
  'serviceRestore.loadError.section.unavailable':
    'Could not load {{subject}}. Check your connection and retry.',
  'serviceRestore.loadError.subject.restoreOptions':
    'the restore options for this database',
  'serviceRestore.loadError.subject.restoreHistory': 'its restore history',
  'serviceRestore.loadError.subject.storageSources': 'the storage sources',
  'serviceRestore.loadError.subject.sourceBackups':
    'the backups on this source',

  // Restore gate (restore-state.ts)
  'serviceRestore.gate.activeRunsErrorTitle':
    'Could not check for a running restore',
  'serviceRestore.gate.activeRunsError':
    'Could not check whether a restore is already running on this database. {{detail}}',
  'serviceRestore.gate.checkingCapabilities':
    'Checking which restore modes this database supports…',
  'serviceRestore.gate.checkingActiveRuns':
    'Checking whether a restore is already running on this database…',

  // Step 1: Storage source
  'serviceRestore.step1.title': 'Storage source',
  'serviceRestore.step1.description':
    'Pick the S3-compatible source that holds the backup. Backups from previous Web.Casa instances appear here too.',
  'serviceRestore.step1.loadingAria': 'Loading storage sources',
  'serviceRestore.step1.sourcesRefused':
    'Your role cannot choose a storage source. The backups of this database are listed below.',
  'serviceRestore.step1.loadErrorTitle': 'Could not load storage sources',
  'serviceRestore.step1.emptyTitle': 'No storage sources yet',
  'serviceRestore.step1.emptyDescription':
    'Backups are read from an S3-compatible storage source. Add one to list the backups you can restore from.',
  'serviceRestore.step1.addSource': 'Add storage source',
  'serviceRestore.step1.selectPlaceholder': 'Select an S3 source',

  // Step 2: Pick a backup
  'serviceRestore.step2.title': 'Pick a backup',
  'serviceRestore.step2.descriptionOwn':
    'The {{serviceType}} backups of this database.',
  'serviceRestore.step2.descriptionSource':
    'All {{serviceType}} backups on this source. Backups produced by a different service can be selected — useful for disaster-recovery restores.',
  'serviceRestore.step2.scanCheckbox':
    'Also search the S3 bucket for backups made by other servers',
  'serviceRestore.step2.scanningStatus': 'Searching the S3 bucket…',
  'serviceRestore.step2.scanFailedTitle': 'S3 scan failed',
  'serviceRestore.step2.filterPlaceholder':
    'Filter by origin service, UUID, or path…',
  'serviceRestore.step2.refresh': 'Refresh',
  'serviceRestore.step2.incompatHidden.one':
    '{{count}} backup hidden (wrong engine)',
  'serviceRestore.step2.incompatHidden.other':
    '{{count}} backups hidden (wrong engine)',
  'serviceRestore.step2.refreshErrorTitle': 'Could not refresh backups',
  'serviceRestore.step2.refreshErrorDescription':
    'Showing the backups loaded earlier. {{detail}}',
  'serviceRestore.step2.legacySnapshotsTitle':
    'Some WAL-G backups need a new scan',
  'serviceRestore.step2.legacySnapshotsDescription':
    'These entries identify only a shared repository. Update the destination Web.Casa server and refresh this list to select an individual snapshot.',
  'serviceRestore.step2.selectSourceHint':
    'Select a storage source to list its backups.',
  'serviceRestore.step2.addSourceHint':
    'Add a storage source to list its backups.',
  'serviceRestore.step2.waitSourceHint':
    'Backups are listed once a storage source is available.',
  'serviceRestore.step2.loadErrorTitle':
    'Could not load backups from this source',
  'serviceRestore.step2.loadErrorUnavailable':
    'Could not load the backups on this source. Check your connection, and that the S3 endpoint and bucket path are correct, then retry.',
  'serviceRestore.step2.clearFilter': 'Clear filter',
  'serviceRestore.step2.selectionMissingTitle':
    'The linked backup is not on this source',
  'serviceRestore.step2.selectionMissingDescription':
    'This page was opened for a backup that this storage source does not list for a {{serviceType}} database. It may have been deleted, or it is stored on another source. Pick a backup below.',
  'serviceRestore.step2.selectedLocation': 'Selected: {{location}}',
  'serviceRestore.step2.noLocation': '(no location)',
  'serviceRestore.step2.crossServicePrefix': 'This backup was produced by',
  'serviceRestore.step2.crossServiceMiddle': ', not',
  'serviceRestore.step2.crossServiceSuffix':
    '. Make sure you intend to restore foreign data onto this service.',

  // Backup list empty states (own-backups.ts)
  'serviceRestore.backupList.noMatch': 'No backups match this filter.',
  'serviceRestore.backupList.emptyOwn': 'This database has no backups yet.',
  'serviceRestore.backupList.emptySource':
    'No compatible backups on this source.',

  // Backup table & pagination
  'serviceRestore.backupTable.groupAria': 'Backup to restore',
  'serviceRestore.backupTable.colSelect': 'Select',
  'serviceRestore.backupTable.colOriginService': 'Origin service',
  'serviceRestore.backupTable.colCreated': 'Created',
  'serviceRestore.backupTable.colFormat': 'Format',
  'serviceRestore.backupTable.colSize': 'Size',
  'serviceRestore.backupTable.colSource': 'Source',
  'serviceRestore.backupTable.colState': 'State',
  'serviceRestore.backupTable.sourceTracked': 'Tracked',
  'serviceRestore.backupTable.previouslyDiscovered': 'Previously discovered',
  'serviceRestore.backupTable.selectAria': 'Restore backup from {{time}}',
  'serviceRestore.backupTable.selectAriaUnknown':
    'Restore backup from unknown time',
  'serviceRestore.backupState.completed': 'completed',
  'serviceRestore.backupState.failed': 'failed',
  'serviceRestore.backupState.running': 'running',
  'serviceRestore.backupState.pending': 'pending',
  'serviceRestore.backupState.cancelled': 'cancelled',
  'serviceRestore.format.unknown': 'unknown',
  'serviceRestore.pagination.showing':
    'Showing {{start}} to {{end}} of {{total}} backups',
  'serviceRestore.pagination.previous': 'Previous',
  'serviceRestore.pagination.next': 'Next',

  // Step 3: Restore mode
  'serviceRestore.step3.title': 'Restore mode',
  'serviceRestore.step3.description': 'Where should the restored data land?',
  'serviceRestore.step3.capsErrorTitle': 'Could not load the restore options',
  'serviceRestore.step3.capsErrorDescription':
    '{{detail}} Restore modes stay disabled until they load.',
  'serviceRestore.mode.inPlace.title': 'In-place restore',
  'serviceRestore.mode.inPlace.badge': 'Destructive',
  'serviceRestore.mode.inPlace.descPrefix': 'Overwrites current data on',
  'serviceRestore.mode.inPlace.descSuffix': '.',
  'serviceRestore.mode.newService.title': 'Clone into a new service',
  'serviceRestore.mode.newService.descPrefix': 'Provisions a sibling of',
  'serviceRestore.mode.newService.descSuffix':
    'with the restored data. Original is untouched.',
  'serviceRestore.mode.pitr.title': 'Point-in-time recovery',
  'serviceRestore.mode.pitr.descMariadb':
    'Recover to a specific timestamp by replaying archived binlogs. Requires a physical (mariadb-backup) base backup.',
  'serviceRestore.mode.pitr.descPostgres':
    'Recover to a specific timestamp via WAL replay. Requires a WAL-G backup.',
  'serviceRestore.mode.pitr.unavailableMariadbDump':
    'Selected backup is a logical dump; PITR not available.',
  'serviceRestore.mode.pitr.unavailablePgDump':
    'Selected backup is pg_dump; PITR not available.',
  'serviceRestore.newService.nameLabel': 'New service name',
  'serviceRestore.newService.orphanHintPrefix':
    'The new service inherits its connection settings from',
  'serviceRestore.newService.orphanHintSuffix':
    '. For this physical backup, those settings must match the database name, username and password from the source server.',
  'serviceRestore.newService.suggestedPrefix':
    'Suggested: {{suggested}}. The new service uses the same image and credentials as',
  'serviceRestore.newService.suggestedSuffix': '.',
  'serviceRestore.pitr.targetTimeLabel': 'Target time (UTC)',
  'serviceRestore.pitr.replayMariadb':
    'MariaDB will replay archived binlogs from the base backup through this time.',
  'serviceRestore.pitr.replayPostgres':
    'PostgreSQL will replay archived WAL from the base backup through this time.',
  'serviceRestore.pitr.toNewServiceLabel':
    'Restore into a new service (leaves {{name}} untouched)',
  'serviceRestore.confirm.warningPrefix': 'This will',
  'serviceRestore.confirm.warningEmphasis': 'OVERWRITE',
  'serviceRestore.confirm.warningMiddle': 'data on',
  'serviceRestore.confirm.warningSuffix':
    '. The service will be briefly unavailable. Type the service name to confirm.',
  'serviceRestore.confirm.typePrefix': 'Type',
  'serviceRestore.confirm.typeSuffix': 'to confirm',

  // Step 4: Plan preview
  'serviceRestore.step4.title': 'Preview what will happen',
  'serviceRestore.step4.description':
    'Exact sequence of actions the restore orchestrator will run. Review before confirming.',
  'serviceRestore.step4.computing': 'Computing plan…',
  'serviceRestore.step4.errorTitle': 'Could not preview restore',
  'serviceRestore.step4.retryPreview': 'Retry preview',
  'serviceRestore.step4.badgeDestructive': 'destructive',
  'serviceRestore.step4.badgeNonDestructive': 'non-destructive',
  'serviceRestore.step4.targetLabel': 'target:',
  'serviceRestore.step4.cannotProceed': 'Cannot proceed:',
  'serviceRestore.step4.resolvedLocation': 'Will use resolved location:',
  'serviceRestore.step4.stepsHeading': 'Steps',

  // Start error, action bar, mutations & toasts
  'serviceRestore.startError.title': 'Could not start restore',
  'serviceRestore.mutation.startErrorTitle': 'Failed to start restore',
  'serviceRestore.mutation.planErrorTitle': 'Failed to plan restore',
  'serviceRestore.actions.cancel': 'Cancel',
  'serviceRestore.actions.startRestore': 'Start restore',
  'serviceRestore.actions.retry': 'Retry',
  'serviceRestore.actions.backToDatabases': 'Back to databases',
  'serviceRestore.toast.startedTitle': 'Restore started',
  'serviceRestore.toast.startedDescription':
    'Run {{runId}} (phase: {{phase}}).',
  'serviceRestore.toast.alreadyActiveTitle':
    'A restore is already running on this database',
  'serviceRestore.toast.alreadyActiveFollowing':
    'Following run #{{runId}} instead of starting a new one.',
  'serviceRestore.toast.alreadyActiveLookup':
    'Looking up the running restore instead of starting a new one.',
  'serviceRestore.toast.cancellingTitle': 'Cancelling restore',
  'serviceRestore.toast.cancellingDescription':
    'Run {{runId}} stops at its next check and removes anything it staged.',
  'serviceRestore.toast.completedTitle': 'Restore completed',
  'serviceRestore.toast.completedIntoTarget': 'Restored into {{target}}.',
  'serviceRestore.toast.completedOntoService': 'Restored onto {{target}}.',
  'serviceRestore.toast.serviceFallback': 'service {{id}}',
  'serviceRestore.toast.databaseFallback': 'the database',
  'serviceRestore.toast.failedTitle': 'Restore failed',
  'serviceRestore.toast.cancelledTitle': 'Restore cancelled',
  'serviceRestore.toast.interruptedTitle': 'Restore interrupted',

  // Destructive confirmation dialog
  'serviceRestore.dialog.title': 'Overwrite live database?',
  'serviceRestore.dialog.descPrefix': 'This restore will stop',
  'serviceRestore.dialog.serviceFallback': 'the service',
  'serviceRestore.dialog.descSuffix':
    'and replace its entire dataset with the selected backup. All data written since the backup was taken will be permanently lost. This action cannot be undone.',
  'serviceRestore.dialog.crossServicePrefix': 'The backup was produced by',
  'serviceRestore.dialog.anotherServiceFallback': 'another service',
  'serviceRestore.dialog.crossServiceSuffix':
    ', not this service: confirming records an explicit cross-service restore in the audit log.',
  'serviceRestore.dialog.goBack': 'Go back',
  'serviceRestore.dialog.starting': 'Starting restore…',
  'serviceRestore.dialog.confirmOverwrite': 'Yes, overwrite database',

  // Skeletons
  'serviceRestore.skeleton.pageAria': 'Loading restore options',
  'serviceRestore.skeleton.backupsAria': 'Loading backups',

  // Active restore banner (ActiveRestoreBanner.tsx & run-context.ts)
  'restoreBanner.newServiceTitle':
    'Restoring a backup into a new database, {{name}}',
  'restoreBanner.newServiceDescription':
    'This database is the template and its data is not changed. Current step: {{phase}}.',
  'restoreBanner.inPlaceTitle': "A restore is replacing this database's data",
  'restoreBanner.inPlaceDescription':
    'Expect the database to be unavailable or to show partial data until it finishes. Current step: {{phase}}.',
  'restoreBanner.restoringFromPrefix': 'Restoring from',
  'restoreBanner.restoringFromSuffix': '.',
  'restoreBanner.followRestore': 'Follow restore',

  // Run tracking panel (RunTrackingPanel.tsx, restore-state.ts, run-context.ts)
  'restoreTracking.phase.prepare': 'Prepare',
  'restoreTracking.phase.download': 'Download backup',
  'restoreTracking.phase.provision': 'Provision',
  'restoreTracking.phase.waiting_for_node': 'Wait for the node',
  'restoreTracking.phase.restore': 'Restore data',
  'restoreTracking.phase.recover': 'Recover WAL',
  'restoreTracking.phase.outcome_unknown': 'Confirm the outcome with the node',
  'restoreTracking.phase.verify': 'Verify',
  'restoreTracking.phase.completed': 'Completed',
  'restoreTracking.attach.alreadyActive':
    'A restore was already running on this database, so a new one was not started. Following run #{{runId}} instead.',
  'restoreTracking.attach.reattached':
    'Following restore run #{{runId}}, which was already in progress for this database.',
  'restoreTracking.header.mode': 'mode',
  'restoreTracking.header.runNumber': 'run #{{runId}}',
  'restoreTracking.header.copyRunId': 'Copy run ID',
  'restoreTracking.status.loading': 'loading status',
  'restoreTracking.status.pending': 'pending',
  'restoreTracking.status.running': 'running',
  'restoreTracking.status.completed': 'completed',
  'restoreTracking.status.failed': 'failed',
  'restoreTracking.status.cancelled': 'cancelled',
  'restoreTracking.status.interrupted': 'interrupted',
  'restoreTracking.status.unknown': 'status unknown',
  'restoreTracking.status.notFound': 'not found',
  'restoreTracking.sourceBackup.restoringFrom': 'Restoring from',
  'restoreTracking.sourceBackup.takenPrefix': 'taken',
  'restoreTracking.sourceBackup.shortLabel': 'Backup #{{id}}',
  'restoreTracking.sourceBackup.numericLabel': 'Backup {{id}}',
  'restoreTracking.sourceBackup.deletedNote':
    'This backup has since been deleted.',
  'restoreTracking.sourceBackup.untrackedNote':
    'A backup found in the storage source that this instance did not record.',
  'restoreTracking.sourceBackup.unknownLabel': 'Unknown backup',
  'restoreTracking.problem.noStatusConfirmed':
    'No status has been confirmed yet.',
  'restoreTracking.problem.lastConfirmed':
    'Last confirmed phase: {{phase}}, {{time}}.',
  'restoreTracking.problem.staleTitle': 'Restore status could not be refreshed',
  'restoreTracking.problem.staleDescription':
    'Restore status could not be refreshed; the restore may still be running. {{last}}',
  'restoreTracking.problem.forbiddenTitle': 'Not allowed to read this restore',
  'restoreTracking.problem.forbiddenDescription':
    "You may need to sign in again, or your account may lack access to this database's restores. The restore may still be running. Signing in again resumes tracking, because the run id is in this page's address. {{last}}",
  'restoreTracking.problem.notFoundTitle': 'Restore run not found',
  'restoreTracking.problem.notFoundDescription':
    'This restore run no longer exists or the run id in the link is wrong.',
  'restoreTracking.phases.loadingAria': 'Loading restore status',
  'restoreTracking.phases.lastConfirmedTag': '(last confirmed)',
  'restoreTracking.outcomeUnknown.title': "The restore's outcome is unknown",
  'restoreTracking.outcomeUnknown.description':
    'Web.Casa cannot reach the worker node running this restore, so it keeps the database held until the node answers.',
  'restoreTracking.interrupted.beforeTitle': 'Before you restore again',
  'restoreTracking.interrupted.beforeDescription':
    'Check that the database is healthy and holds the data you expect. A partial restore may have left it inconsistent.',
  'restoreTracking.interrupted.checkHealth': 'Check database health',
  'restoreTracking.interrupted.viewLogs': 'View database logs',
  'restoreTracking.interrupted.confirmedCheck':
    "I checked the database's health and data",
  'restoreTracking.interrupted.fallbackMessage':
    'This restore was interrupted when Web.Casa restarted during {{phase}}. The database may be partially restored. Check its health and data before retrying.',
  'restoreTracking.outcome.failedTitle': 'Restore failed',
  'restoreTracking.outcome.failedFallback':
    'Restore run {{runId}} failed without an error message.',
  'restoreTracking.outcome.cancelledTitle': 'Restore cancelled',
  'restoreTracking.outcome.cancelledFallback':
    'Restore run {{runId}} was cancelled.',
  'restoreTracking.outcome.interruptedTitle': 'Restore interrupted',
  'restoreTracking.actions.backToService': 'Back to service',
  'restoreTracking.actions.openRestored': 'Open restored service',
  'restoreTracking.actions.startNew': 'Start a new restore',
  'restoreTracking.actions.backToSetup': 'Back to restore setup',
  'restoreTracking.actions.cancelling': 'Cancelling…',
  'restoreTracking.actions.cancelRestore': 'Cancel restore',
  'restoreTracking.actions.releasing': 'Releasing…',
  'restoreTracking.actions.releaseDatabase': 'Release the database',
  'restoreTracking.actions.retry': 'Retry',
  'restoreTracking.cancel.availableHint':
    'The restore has not changed any existing data yet, so it can be cancelled safely. A new database it was creating is removed.',
  'restoreTracking.cancel.releaseHint':
    'Releasing ends this restore without its outcome and lets new restores of this database start. The database may be partially restored, and if the node is only unreachable it may still be restoring. Check the database on the node first.',
  'restoreTracking.cancel.defaultNotCancellable':
    'This restore is writing data, so it can no longer be cancelled: stopping it now would leave the database partially restored.',
  'restoreTracking.cancel.refusalNotCancellableTitle':
    'This restore can no longer be cancelled',
  'restoreTracking.cancel.refusalNotCancellableDescription':
    'It has started writing data. Stopping it now would leave the database partially restored, so it will run to completion.',
  'restoreTracking.cancel.refusalNotActiveTitle':
    'This restore already finished',
  'restoreTracking.cancel.refusalNotActiveDescription':
    'There was nothing left to cancel.',
  'restoreTracking.cancel.refusalFallbackTitle': 'Could not cancel the restore',
  'restoreTracking.cancel.refusalFallbackDescription':
    'The server did not accept the cancellation.',
  'restoreTracking.leavePageHint':
    "Leaving this page does not stop the restore: it keeps running on the server. Come back to this page's address to keep following it.",
} as const
