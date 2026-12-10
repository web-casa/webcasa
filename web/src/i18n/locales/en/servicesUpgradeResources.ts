// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enServicesUpgradeResources = {
  // pg-upgrades phase labels
  'pgUpgrades.phase.pre_backup': 'Pre-upgrade backup',
  'pgUpgrades.phase.snapshot': 'Snapshot volume',
  'pgUpgrades.phase.dump': 'Dump old database',
  'pgUpgrades.phase.new_container': 'Create new container',
  'pgUpgrades.phase.restore': 'Restore into new version',
  'pgUpgrades.phase.swap': 'Swap containers',
  'pgUpgrades.phase.analyze': 'ANALYZE planner stats',
  'pgUpgrades.phase.completed': 'Completed',

  // UpgradeServiceDialog-shared validation
  'serviceUpgradeShared.validation.imageRequired': 'Docker image is required',
  'serviceUpgradeShared.validation.imageInvalid':
    'Invalid Docker image format. Example: postgres:18-bookworm',

  // Major upgrade detail & dialog
  'majorUpgrade.status.completed': 'Completed',
  'majorUpgrade.status.failed': 'Failed',
  'majorUpgrade.status.running': 'Running',
  'majorUpgrade.status.cancelled': 'Cancelled',
  'majorUpgrade.status.pending': 'Pending',
  'majorUpgrade.detail.pageTitle': 'Upgrade #{{id}}',
  'majorUpgrade.detail.breadcrumbService': 'Service {{id}}',
  'majorUpgrade.detail.title': 'Major Upgrade #{{id}}',
  'majorUpgrade.detail.backToStorageAria': 'Back to storage service',
  'majorUpgrade.detail.invalidTitle': 'Invalid upgrade',
  'majorUpgrade.detail.invalidDescription': "This upgrade id isn't valid.",
  'majorUpgrade.detail.notFoundTitle': 'Upgrade not found',
  'majorUpgrade.detail.notFoundDescription':
    'Upgrade #{{upgradeId}} does not exist for service {{serviceId}}. It may have been removed, or the link may be out of date.',
  'majorUpgrade.detail.backToService': 'Back to service',
  'majorUpgrade.detail.allStorageServices': 'All storage services',
  'majorUpgrade.detail.loadErrorTitle': "Couldn't load upgrade",
  'majorUpgrade.detail.loadErrorFallback': 'Upgrade not found.',
  'majorUpgrade.detail.fact.attempt': 'Attempt',
  'majorUpgrade.detail.fact.phase': 'Phase',
  'majorUpgrade.detail.fact.started': 'Started',
  'majorUpgrade.detail.fact.created': 'Created',
  'majorUpgrade.detail.notStarted': 'Not started',
  'majorUpgrade.detail.cancelling': 'Cancelling…',
  'majorUpgrade.detail.retrying': 'Retrying…',
  'majorUpgrade.detail.rollBack': 'Roll back',
  'majorUpgrade.detail.rollingBack': 'Rolling back…',
  'majorUpgrade.detail.upgradeErrorTitle': 'Upgrade error',
  'majorUpgrade.detail.phasesTitle': 'Phases',
  'majorUpgrade.detail.phasesDescription':
    'Each phase is idempotent; failures mark this row as failed at the phase shown, and a retry resumes from that same phase.',
  'majorUpgrade.detail.logsTitle': 'Logs',
  'majorUpgrade.detail.logsStreamPrefix': 'JSONL log stream',
  'majorUpgrade.detail.logsStopped': 'Streaming stopped.',
  'majorUpgrade.detail.logsAutoRefresh': 'Auto-refreshing every 3s.',
  'majorUpgrade.detail.noLogOutput': '(no log output yet)',
  'majorUpgrade.detail.imagesTitle': 'Images',
  'majorUpgrade.detail.imageFrom': 'From',
  'majorUpgrade.detail.imageTo': 'To',
  'majorUpgrade.detail.rollbackInfoTitle': 'Rollback info',
  'majorUpgrade.detail.preUpgradeBackupLabel': 'Pre-upgrade backup:',
  'majorUpgrade.detail.notTakenYet': '(not taken yet)',
  'majorUpgrade.detail.rollbackVolumeLabel': 'Rollback volume:',
  'majorUpgrade.detail.notCreatedYet': '(not created yet)',
  'majorUpgrade.detail.rollbackRetentionNote':
    'The rollback volume is retained for 7 days before it is swept.',
  'majorUpgrade.detail.rollbackDialogTitle': 'Roll back this upgrade?',
  'majorUpgrade.detail.rollbackDialogDescription':
    'This will stop the live PostgreSQL container and replace its data volume with the pre-upgrade snapshot. The upgrade is reversed and all data written after the upgrade was applied will be permanently lost. This action cannot be undone.',
  'majorUpgrade.detail.keepUpgradedVersion': 'Keep upgraded version',
  'majorUpgrade.detail.unknownError': 'Unknown error',
  'majorUpgrade.detail.toast.retryScheduled': 'Retry scheduled',
  'majorUpgrade.detail.toast.retryFailed': 'Failed to retry upgrade',
  'majorUpgrade.detail.toast.cancelRequested': 'Cancellation requested',
  'majorUpgrade.detail.toast.cancelFailed': 'Failed to cancel upgrade',
  'majorUpgrade.detail.toast.rollbackComplete': 'Rollback complete',
  'majorUpgrade.detail.toast.rollbackCompleteDesc':
    'The service has been restored to its pre-upgrade PGDATA volume.',
  'majorUpgrade.detail.toast.rollbackFailed': 'Failed to roll back upgrade',
  'majorUpgrade.dialog.title': 'Major Version Upgrade — {{serviceName}}',
  'majorUpgrade.dialog.description':
    'Run a declarative pg_upgrade between PostgreSQL major versions. A full backup is taken before anything changes, and the old volume is retained for 7 days in case you need to roll back.',
  'majorUpgrade.dialog.currentImage': 'Current Image',
  'majorUpgrade.dialog.unknownImage': '(unknown)',
  'majorUpgrade.dialog.osUnknown': 'unknown',
  'majorUpgrade.dialog.detectedVersion':
    'Detected: PostgreSQL {{version}} ({{os}})',
  'majorUpgrade.dialog.detectFailed':
    'Could not detect a PostgreSQL major version from this image.',
  'majorUpgrade.dialog.noSupportedTargets':
    'No supported upgrade targets from PostgreSQL {{version}}.',
  'majorUpgrade.dialog.targetVersionLabel': 'Target version',
  'majorUpgrade.dialog.targetVersionPlaceholder': 'Select a target version...',
  'majorUpgrade.dialog.targetVersionDescription':
    'The orchestrator only supports single-step upgrades to higher major versions on the same OS family.',
  'majorUpgrade.dialog.targetImageLabel': 'Target image',
  'majorUpgrade.dialog.targetImageDescription':
    'Override if you run a custom image. Must match the target version above and use the same OS family as the current image.',
  'majorUpgrade.dialog.osMismatch':
    'OS family mismatch: {{fromOs}} → {{toOs}}. Cross-OS upgrades corrupt PGDATA and are rejected by the backend.',
  'majorUpgrade.dialog.whatHappensNext': 'What happens next',
  'majorUpgrade.dialog.stepBackup':
    'Full backup is taken to your default S3 source.',
  'majorUpgrade.dialog.stepSnapshot':
    'Service is stopped; data volume is snapshotted for rollback.',
  'majorUpgrade.dialog.stepUpgrade':
    'New container runs pg_upgrade, then ANALYZE.',
  'majorUpgrade.dialog.stepRetain':
    'Old volume is retained for 7 days, then swept.',
  'majorUpgrade.dialog.startUpgrade': 'Start Upgrade',
  'majorUpgrade.dialog.validation.targetImageRequired':
    'Target image is required',
  'majorUpgrade.dialog.toast.started': 'Upgrade started for {{serviceName}}',
  'majorUpgrade.dialog.toast.startFailed': 'Failed to start upgrade',
  'majorUpgrade.dialog.toast.unexpectedError': 'An unexpected error occurred',

  // Minor/image service upgrade dialog
  'serviceUpgrade.title': 'Upgrade {{serviceName}}',
  'serviceUpgrade.description':
    'Select a new Docker image. The service will be stopped during the upgrade. Data is preserved on the Docker volume.',
  'serviceUpgrade.currentImage': 'Current Image',
  'serviceUpgrade.newImageLabel': 'New Docker image',
  'serviceUpgrade.selectImagePlaceholder': 'Select an image...',
  'serviceUpgrade.imageOptionCurrent': '{{label}} (current)',
  'serviceUpgrade.customImageOption': 'Custom image...',
  'serviceUpgrade.walgDescription':
    'WAL-G images include streaming backups to S3.',
  'serviceUpgrade.walgDescriptionPostgres':
    'WAL-G images include streaming backups to S3. PostgreSQL images also get continuous WAL archiving for point-in-time recovery.',
  'serviceUpgrade.customImagePlaceholder': 'e.g. postgres:18-bookworm',
  'serviceUpgrade.walgUpgradeBanner':
    'WAL-G images provide streaming backups directly to S3 with constant memory usage. PostgreSQL images also get continuous WAL archiving for point-in-time recovery.',
  'serviceUpgrade.importantTitle': 'Important',
  'serviceUpgrade.importantDescription':
    'The service will be stopped during the upgrade. For PostgreSQL major version changes (e.g., 17 → 18), data migration runs automatically via pg_upgrade.',
  'serviceUpgrade.submit': 'Upgrade service',
  'serviceUpgrade.toast.upgrading':
    '{{serviceName}} is being upgraded. This may take a few minutes.',
  'serviceUpgrade.toast.failed': 'Failed to upgrade service',
  'serviceUpgrade.toast.unexpectedError': 'An unexpected error occurred',

  // Service resources panel, edit limits dialog & feedback
  'serviceResources.loadError': 'Failed to load runtime info. Try reloading.',
  'serviceResources.noContainers':
    'No containers yet — runtime details appear once it starts.',
  'serviceResources.editLimits': 'Edit limits',
  'serviceResources.startedPrefix': 'Started',
  'serviceResources.restarts.one': '{{count}} restart',
  'serviceResources.restarts.other': '{{count}} restarts',
  'serviceResources.oom.title': 'Last termination was an OOM kill',
  'serviceResources.oom.bodyPrefix':
    'The kernel killed this container because it exceeded its memory limit',
  'serviceResources.oom.exitCode': ' (exit {{code}})',
  'serviceResources.oom.bodySuffix':
    '. Either raise the memory cap, or investigate the workload that pushed past it.',
  'serviceResources.unavailable.stateTitle': 'Container state unavailable',
  'serviceResources.unavailable.usageTitle': 'Resource usage unavailable',
  'serviceResources.status.unknown': 'unknown',
  'serviceResources.status.missing': 'missing',
  'serviceResources.status.running': 'running',
  'serviceResources.status.exited': 'exited',
  'serviceResources.status.dead': 'dead',
  'serviceResources.status.restarting': 'restarting',
  'serviceResources.status.paused': 'paused',
  'serviceResources.status.created': 'created',
  'serviceResources.status.removing': 'removing',
  'serviceResources.role.primary': 'primary',
  'serviceResources.role.replica': 'replica',
  'serviceResources.role.secondary': 'secondary',
  'serviceResources.role.monitor': 'monitor',
  'serviceResources.role.standalone': 'standalone',
  'serviceResources.role.arbiter': 'arbiter',
  'serviceResources.role.sentinel': 'sentinel',
  'serviceResources.meter.cpu': 'CPU',
  'serviceResources.meter.memory': 'Memory',
  'serviceResources.meter.live': 'live',
  'serviceResources.meter.unlimited': 'unlimited',
  'serviceResources.meter.cpuTitle':
    "Cores used over a one-second sample, refreshed every 5 seconds. The Monitoring card's CPU tile averages since the previous health check (about 30 seconds), so short bursts show here first.",
  'serviceResources.limits.unlimited': 'Unlimited',
  'serviceResources.limits.cpuUnit': 'cpu',
  'serviceResources.limits.swapExtra': ' (+{{amount}} swap)',
  'serviceResources.limits.shmUnit': 'MiB shm',
  'serviceResources.edit.title': 'Resource limits',
  'serviceResources.edit.description':
    'Memory and CPU apply live. Changing shared memory recreates the container.',
  'serviceResources.edit.memoryDescription':
    'Hard cap. Container is OOM-killed past this.',
  'serviceResources.edit.allowSwap': 'Allow swap',
  'serviceResources.edit.allowSwapDescription':
    'Page out N MiB beyond the memory cap.',
  'serviceResources.edit.totalMemorySwap': 'Total memory + swap',
  'serviceResources.edit.cpuDescription': 'Cap at N cores. Fractional allowed.',
  'serviceResources.edit.coresUnit': 'cores',
  'serviceResources.edit.coresValue': '{{value}} cores',
  'serviceResources.edit.shmLabel': 'Shared memory',
  'serviceResources.edit.shmDefault': '{{size}} MiB (default)',
  'serviceResources.edit.shmDescription':
    'Shared memory (/dev/shm). Postgres uses it for parallel queries; the 64 MB default can cause "No space left on device" errors. Changing this recreates the container (brief downtime).',
  'serviceResources.edit.currentChip': 'now {{value}}',
  'serviceResources.edit.removeLimitHint':
    'Toggle on to change, or save now to remove the limit.',
  'serviceResources.edit.currentSwapAllowed':
    '+{{amount}} MiB swap currently allowed',
  'serviceResources.edit.saving': 'Saving…',
  'serviceResources.edit.noChanges': 'No changes',
  'serviceResources.edit.updateFailed': 'Failed to update resource limits',
  'serviceResources.edit.unknownError': 'Unknown error updating limits.',
  'serviceResources.edit.validation.memoryPositive':
    'Memory must be a positive number of MiB.',
  'serviceResources.edit.validation.swapPositive':
    'Swap must be a positive number of MiB.',
  'serviceResources.edit.validation.cpuPositive':
    'CPU cores must be greater than zero.',
  'serviceResources.edit.validation.shmPositive':
    'Shared memory must be a positive number of MiB.',
  'serviceResources.feedback.shmNotAppliedTitle':
    'Limits saved, but the shared memory size was not applied',
  'serviceResources.feedback.failedTitle':
    'Limits saved, but some containers rejected the update',
  'serviceResources.feedback.failedFallback': 'failed',
  'serviceResources.feedback.recreateTitle': 'Limits saved — restart required',
  'serviceResources.feedback.recreateDescription':
    "Some changes (shared memory, or removing a memory cap) can't be applied live. Restart the service to recreate the container and apply them.",
  'serviceResources.feedback.savedTitle': 'Resource limits saved',
  'serviceResources.feedback.savedNoContainersDescription':
    'No running containers found — caps will apply on next start.',
  'serviceResources.feedback.appliedTitle': 'Resource limits applied',
  'serviceResources.feedback.countLive': '{{count}} live',
  'serviceResources.feedback.countOnNextStart': '{{count}} on next start',
  'serviceResources.feedback.countNotCreated': '{{count}} not yet created',
} as const
