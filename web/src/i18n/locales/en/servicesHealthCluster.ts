// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enServicesHealthCluster = {
  // service-readiness
  'serviceReadiness.failure.store_init_failed': 'Storage initialization failed',
  'serviceReadiness.failure.restart_loop': 'The container keeps restarting',
  'serviceReadiness.failure.timeout':
    'The service did not become ready in time',
  'serviceReadiness.nextAction.view_logs.title': 'Read the logs',
  'serviceReadiness.nextAction.view_logs.description':
    "The container's logs show why the service could not start.",
  'serviceReadiness.nextAction.view_logs.button': 'View logs',
  'serviceReadiness.nextAction.retry.title': 'Start again',
  'serviceReadiness.nextAction.retry.description':
    'Restart the service and wait for it to serve requests again. Its volumes are kept.',
  'serviceReadiness.nextAction.retry.button': 'Start again',
  'serviceReadiness.nextAction.try_another_image.title':
    'Try another image version',
  'serviceReadiness.nextAction.try_another_image.description':
    'Upgrade the service to a different image tag. Its volumes are kept.',
  'serviceReadiness.nextAction.try_another_image.button': 'Change image…',
  'serviceReadiness.nextAction.recreate_with_fresh_volumes.title':
    'Recreate with fresh volumes',
  'serviceReadiness.nextAction.recreate_with_fresh_volumes.description':
    'Delete this service, then create it again. Deleting removes its data and log volumes, so only do this when they hold nothing you need.',
  'serviceReadiness.nextAction.recreate_with_fresh_volumes.button':
    'Delete service…',
  'serviceReadiness.starting.waitingFirst':
    'Waiting for the first successful request.',
  'serviceReadiness.starting.waitingElapsed': 'Waiting {{elapsed}}s so far.',
  'serviceReadiness.starting.waitingElapsedWithDeadline':
    'Waiting {{elapsed}}s so far (gives up after {{deadline}}s).',

  // cluster-health
  'clusterHealth.title': 'Cluster health',
  'clusterHealth.loading': 'Loading per-member health…',
  'clusterHealth.loadError': 'Failed to load cluster health: {{message}}',
  'clusterHealth.unknownError': 'unknown error',
  'clusterHealth.descriptionPolling':
    'Live state from pg_auto_failover monitor — polls every {{seconds}}s',
  'clusterHealth.descriptionManual':
    'Live state from pg_auto_failover monitor — manual refresh',
  'clusterHealth.updatedPrefix': 'Updated',
  'clusterHealth.monitorRtt': 'monitor RTT {{ms}} ms',
  'clusterHealth.refresh': 'Refresh',
  'clusterHealth.refreshTitle': 'Force a fresh probe of the monitor',
  'clusterHealth.monitorUnreachable': 'Monitor unreachable: {{error}}',
  'clusterHealth.emptyMembers':
    'Monitor reports zero data nodes registered yet.',
  'clusterHealth.tableScrollLabel': 'Cluster members, scrollable',
  'clusterHealth.columns.health': 'Health',
  'clusterHealth.columns.node': 'Node',
  'clusterHealth.columns.state': 'State',
  'clusterHealth.columns.sync': 'Sync',
  'clusterHealth.columns.lag': 'Lag',
  'clusterHealth.columns.quorum': 'Quorum',
  'clusterHealth.columns.priority': 'Priority',
  'clusterHealth.health.healthy': 'Healthy',
  'clusterHealth.health.degraded': 'Degraded',
  'clusterHealth.health.down': 'Down',
  'clusterHealth.health.unreachable': 'Unreachable',
  'clusterHealth.lastSeen.seconds': '{{count}}s ago',
  'clusterHealth.lastSeen.minutes': '{{count}}m ago',
  'clusterHealth.lastSeen.hours': '{{count}}h ago',
  'clusterHealth.member.unreachableTitle':
    'Unreachable — last report {{lastSeen}}',
  'clusterHealth.member.noReport': 'no report {{lastSeen}}',
  'clusterHealth.member.transitioningTo': 'transitioning to',
  'clusterHealth.member.goalStateTitle':
    'Monitor wants this node to become "{{state}}"',
  'clusterHealth.member.quorumUnreachable':
    'Node is unreachable; quorum-membership setting is irrelevant until it reports back',
  'clusterHealth.member.quorumMember': 'Member of the synchronous quorum',
  'clusterHealth.member.quorumNonMember': 'Not part of the quorum',
  'clusterHealth.protection.protectedTitle': 'Protected by a standby',
  'clusterHealth.protection.notYetProtectedTitle': 'Not yet protected',
  'clusterHealth.protection.notProtectedTitle': 'Not protected',
  'clusterHealth.protection.unknownTitle': 'Protection unknown',

  // service-health & readiness panel
  'serviceHealth.status.pending': 'Pending check',
  'serviceHealth.status.operational': 'Operational',
  'serviceHealth.status.degraded': 'Degraded',
  'serviceHealth.status.down': 'Down',
  'serviceHealth.toast.notRunning': 'No result yet: the service is not running',
  'serviceHealth.toast.operational': 'Service is operational',
  'serviceHealth.toast.degraded': 'Service is degraded',
  'serviceHealth.toast.down': 'Service is down',
  'serviceHealth.toast.checkFailed': 'Health check failed',
  'serviceHealth.loading': 'Loading health…',
  'serviceHealth.stats.uptime24h': 'Uptime 24h',
  'serviceHealth.stats.response': 'Response',
  'serviceHealth.stats.checked': 'Checked',
  'serviceHealth.recentChecksAria': 'Last {{count}} health checks',
  'serviceHealth.recentCheckTooltip': '{{time}} — {{status}}',
  'serviceHealth.recentCheckTooltipWithMs': '{{time}} — {{status}} ({{ms}}ms)',
  'serviceHealth.checkNow': 'Check now',
  'serviceHealth.checkNowTitle': 'Run a health check right now',
  'serviceHealth.actions.setupNotifications': 'Set up notifications',
  'serviceHealth.actions.viewAlarms': 'View alarms',
  'serviceHealth.degraded.headline': 'Service is degraded.',
  'serviceHealth.degraded.fallbackDetail':
    'The last health check succeeded but the service responded slowly. Check load and network latency to this instance.',
  'serviceHealth.failure.inARow':
    'Service has failed {{count}} check(s) in a row.',
  'serviceHealth.failure.consecutive':
    'Service has failed {{count}} consecutive checks.',
  'serviceHealth.failure.noOpenAlarm':
    'No open down alarm is recorded for this service.',
  'serviceHealth.failure.silencedUntil':
    'A down alarm was raised, but its notifications are silenced until {{time}}.',
  'serviceHealth.failure.noDestinations':
    'A down alarm was raised, but no notification destination receives {{severity}} alerts, so nobody is being notified.',
  'serviceHealth.failure.destinationsOne':
    "A down alarm was raised. 1 notification destination currently receives {{severity}} alerts; Web.Casa doesn't record whether this alarm reached them. If nothing arrived, test the provider in Settings → Notifications.",
  'serviceHealth.failure.destinationsOther':
    "A down alarm was raised. {{count}} notification destinations currently receive {{severity}} alerts; Web.Casa doesn't record whether this alarm reached them. If nothing arrived, test the provider in Settings → Notifications.",
  'serviceHealth.failure.alarmRaised': 'A down alarm was raised.',
  'serviceHealth.error.loadList': 'Failed to load service health',
  'serviceHealth.error.loadService': 'Failed to load health for service {{id}}',
  'serviceHealth.error.checkService': 'Health check failed for service {{id}}',
  'serviceHealth.readiness.startingTitle':
    'Starting: waiting for the service to accept requests',
  'serviceHealth.readiness.startingBody':
    "The container is up. Web.Casa marks the service running once an authenticated request with its own credentials succeeds, so don't rely on it until then.",
  'serviceHealth.readiness.lastCheck': 'Last check: {{reason}}',
  'serviceHealth.readiness.restartCount':
    'The container has restarted {{count}} time(s) since it started.',
  'serviceHealth.readiness.failedTitle': 'Initialization failed: {{kind}}',
  'serviceHealth.readiness.fromContainerLogs': 'From the container logs',
  'serviceHealth.readiness.notModifiedNote':
    "Web.Casa has not changed or deleted this service's container or volumes.",
  'serviceHealth.readiness.startingBusy': 'Starting…',

  // wal-health & wal-archiving
  'walHealth.error.checkFailed': 'Unable to check PostgreSQL WAL health.',
  'walHealth.notChecked.title': 'WAL health is not being checked',
  'walHealth.notChecked.lastTriedPrefix': 'Last tried',
  'walHealth.notChecked.note':
    'Until it is, this page cannot warn you when WAL fills the disk or archiving stops.',
  'walHealth.checkFailed.title': 'Backup compatibility unavailable',
  'walHealth.checkFailed.fallback':
    'The server could not check whether this service supports Cloud backups.',
  'walHealth.checkFailed.retry': 'Check again',
  'walHealth.incompatible.needsWalG': 'Cloud backups need WAL-G',
  'walHealth.incompatible.unavailable':
    'Cloud backups are not available for this service',
  'walHealth.incompatible.upgradeButton': 'Upgrade backup engine',
  'walHealth.archivingDisabled.title': 'Continuous WAL archiving is disabled',
  'walHealth.archivingDisabled.importedBody':
    'This imported database’s startup settings are managed outside Web.Casa. Enable archive_mode in its external PostgreSQL startup settings and restart it before creating a full backup. Alternatively, restore into a new managed service. Web.Casa cannot change the imported container’s startup command.',
  'walHealth.archivingDisabled.managedBody':
    'A restore disables WAL pushes to protect its source backup. Point-in-time recovery needs a new full backup to configure and verify this service’s pinned archive destination. Restarting alone keeps archiving disabled.',
  'walHealth.archivingDisabled.createBackupButton': 'Create full backup',
  'walHealth.warnings.criticalTitle': 'WAL is filling disk',
  'walHealth.warnings.attentionTitle': 'WAL health needs attention',
  'walHealth.warnings.probedPrefix': 'Probed',
  'walHealth.warnings.inPgWal': 'in pg_wal',
  'walHealth.warning.walBloat.title': 'pg_wal is {{ratio}}× max_wal_size',
  'walHealth.warning.walBloat.body':
    'WAL has grown to {{size}} against a max_wal_size of {{maxSize}}. Usually caused by a stuck replication slot, a failing archive_command, or an open transaction.',
  'walHealth.warning.staleSlot.title':
    'Replication slot "{{slotName}}" is retaining {{size}} of WAL',
  'walHealth.warning.staleSlot.activeBody':
    'Slot is active but its consumer is lagging.',
  'walHealth.warning.staleSlot.inactiveBody':
    'Slot is inactive — likely abandoned by a dead replica.',
  'walHealth.warning.archiveBacklog.title':
    '{{count}} WAL segments queued for archiving',
  'walHealth.warning.archiveBacklog.body':
    'archive_command is failing or running slower than WAL generation. Check the container logs for the archiver process.',
  'walHealth.warning.archiveModeWithoutCommand.discardingTitle':
    'archive_mode is on, but archive_command discards WAL',
  'walHealth.warning.archiveModeWithoutCommand.emptyTitle':
    'archive_mode is on, but archive_command is empty',
  'walHealth.warning.archiveModeWithoutCommand.discardingBody':
    'The no-op archive command reports success without storing WAL. Continuous recovery coverage is unavailable. Create a full backup to configure and verify the pinned archive destination.',
  'walHealth.warning.archiveModeWithoutCommand.emptyBody':
    'An empty archive command leaves WAL waiting for a destination and can fill disk. Create a full backup to configure and verify the pinned archive destination.',
  'walHealth.warning.archiveFailing.segmentTitle':
    'WAL archiving is failing at segment {{segment}}',
  'walHealth.warning.archiveFailing.stalledTitle':
    'WAL archiving has stalled: a segment has waited {{minutes}} min',
  'walHealth.warning.archiveFailing.genericTitle': 'WAL archiving is failing',
  'walHealth.warning.archiveFailing.stalledBody':
    'archive_command has not finished archiving the oldest waiting segment and has reported no error yet; WAL-G is likely retrying an endpoint it cannot reach. PostgreSQL keeps every WAL segment until archiving succeeds, so pg_wal grows until the disk is full. Test the archive target below to see why.',
  'walHealth.warning.archiveFailing.sinceLastBody':
    'archive_command has failed since the last segment it archived. PostgreSQL keeps every WAL segment until archiving succeeds, so pg_wal grows until the disk is full. Test the archive target below to see why.',
  'walHealth.warning.archiveFailing.neverBody':
    'archive_command has never archived a segment. PostgreSQL keeps every WAL segment until archiving succeeds, so pg_wal grows until the disk is full. Test the archive target below to see why.',
  'walHealth.warning.stallCheckUnavailable.title':
    'Stalled WAL archiving cannot be detected',
  'walHealth.warning.stallCheckUnavailable.body':
    'The database role Web.Casa monitors with may not list pg_wal/archive_status (that needs superuser or pg_monitor), so an archive_command that hangs without reporting an error goes unnoticed and the waiting-segment count reads 0. Failures it reports are still caught. Grant pg_monitor to that role to detect stalls.',
  'walHealth.warning.walNotRecycled.title':
    'Oldest WAL segment is {{hours}}h old',
  'walHealth.warning.walNotRecycled.body':
    'WAL recycling has stalled. Run CHECKPOINT and check pg_replication_slots / pg_stat_archiver for the underlying cause.',
  'walHealth.archiving.sectionAria': 'WAL archiving',
  'walHealth.archiving.headingPrefix': 'WAL archiving:',
  'walHealth.archiving.state.archiving': 'Archiving',
  'walHealth.archiving.state.failing': 'Failing',
  'walHealth.archiving.state.waiting': 'No WAL archived yet',
  'walHealth.archiving.state.discarding':
    'Not storing WAL: archive_command does nothing',
  'walHealth.archiving.state.noCommand':
    'Not archiving: archive_command is empty, so pg_wal keeps growing',
  'walHealth.archiving.testButton': 'Test archive target',
  'walHealth.archiving.facts.lastArchived': 'Last archived',
  'walHealth.archiving.facts.never': 'Never',
  'walHealth.archiving.facts.lastFailure': 'Last failure',
  'walHealth.archiving.facts.none': 'None',
  'walHealth.archiving.facts.failedSegment': 'Failed segment',
  'walHealth.archiving.facts.waiting': 'Waiting to archive',
  'walHealth.archiving.facts.pgWalUsage': '{{used}} of {{max}} max_wal_size',
  'walHealth.archiving.waiting.unreadable':
    'Unknown: the database role may not list archive_status',
  'walHealth.archiving.waiting.segmentOne': '{{count}} segment',
  'walHealth.archiving.waiting.segmentOther': '{{count}} segments',
  'walHealth.archiving.waiting.withOldest':
    '{{segments}}, oldest {{minutes}} min',
  'walHealth.archiving.test.okTitle': 'WAL-G can write to the archive target',
  'walHealth.archiving.test.failedTitle':
    'WAL-G could not write to the archive target',
  'walHealth.archiving.test.driftToast':
    'The archive target works, but the running database uses different settings',
  'walHealth.archiving.test.driftTitle':
    'The running database archives with different settings',
  'walHealth.archiving.test.couldNotTest': 'Could not test the archive target.',
  'walHealth.archiving.test.errorCalloutTitle':
    'The archive target could not be tested',
  'walHealth.archiving.test.fixHere': 'Fix it here',
  'walHealth.archiving.test.pathStyleOn': 'on',
  'walHealth.archiving.test.pathStyleOff': 'off',
  'walHealth.archiving.test.details':
    '{{endpoint}} (scheme {{scheme}}, path-style addressing {{pathStyle}}, {{reason}}), S3 source {{sourceName}}.',
  'walHealth.archiving.test.checkedPrefix': 'Checked',
  'walHealth.archiving.coverage.title':
    "Archiving alarms won't notify anyone yet",
  'walHealth.archiving.coverage.defaultReason':
    'No notification destination is configured',
  'walHealth.archiving.coverage.stillFire':
    '{{reason}}. The “WAL archiving failing” and “WAL backlog” alarms still fire on this page.',
  'walHealth.archiving.coverage.addProvider': 'Add a notification provider',
  'walHealth.archiving.coverage.addProviderSuffix':
    'to be told when WAL stops reaching the archive.',

  // restored-databases
  'restoredDbs.expected.listSeparator': ', ',
  'restoredDbs.expected.listPair': '{{head}} and {{last}}',
  'restoredDbs.expected.withEnvironments':
    '({{environments}}) reads {{databases}}',
  'restoredDbs.expected.projectOnly': 'reads {{databases}}',
  'restoredDbs.role.anotherProject': 'another project',
  'restoredDbs.role.readBy': 'Read by {{readers}}',
  'restoredDbs.role.unused': 'No linked project reads it',
  'restoredDbs.role.service': "This service's database",
  'restoredDbs.role.system': "PostgreSQL's own database",
  'restoredDbs.role.sandbox': 'A sandbox database',
  'restoredDbs.summary.databaseOne': '{{count}} database{{more}}',
  'restoredDbs.summary.databaseOther': '{{count}} databases{{more}}',
  'restoredDbs.summary.userOne': '{{count}} user{{more}}',
  'restoredDbs.summary.userOther': '{{count}} users{{more}}',
  'restoredDbs.summary.combined': '{{databases}} and {{users}}',
  'restoredDbs.summary.title': 'Last restore brought back {{summary}}',
  'restoredDbs.missing.calloutTitle': 'Restored data no linked app reads',
  'restoredDbs.missing.notInBackup':
    '{{expected}}, which the backup does not have.',
  'restoredDbs.missing.selectAria': 'Restored database for {{projectName}}',
  'restoredDbs.missing.useTitle': 'Point {{projectName}} at {{database}}',
  'restoredDbs.missing.useButton': 'Use',
  'restoredDbs.missing.renameHint':
    'Rename a restored database to lowercase letters, digits and _ to use it.',
  'restoredDbs.sections.databases': 'Databases',
  'restoredDbs.sections.users': 'Users',
  'restoredDbs.sections.superuser': 'superuser',
  'restoredDbs.sections.usersPasswordNote':
    'Users from another server keep their passwords from it.',
  'restoredDbs.error.title':
    'Could not load what the last restore brought back',
  'restoredDbs.error.retry': 'Retry',
  'restoredDbs.error.listFailed': 'The restored databases could not be listed',
  'restoredDbs.toast.linkUpdated':
    '{{projectSlug}} reads {{database}} from its next deployment',
  'restoredDbs.toast.openProject': 'Open project',
  'restoredDbs.toast.linkUpdateFailed': 'The link could not be changed',
  'restoredDbs.confirm.title':
    'Point every environment of {{projectName}} at {{database}}?',
  'restoredDbs.confirm.description':
    '{{environments}} will all read {{database}} from their next deployment, so they share its data.',
  'restoredDbs.confirm.confirmLabel': 'Use database',
} as const
