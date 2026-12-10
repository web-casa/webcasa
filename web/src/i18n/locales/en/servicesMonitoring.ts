// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enServicesMonitoring = {
  // Operations tray toast action
  'operationsTray.viewInOperations': 'View in operations',

  // Container CPU (lib/container-cpu.ts)
  'containerCpu.tileLabel': 'CPU (cores, last scrape)',
  'containerCpu.tileHint':
    "Cores used, averaged since the previous health check (about every 30 seconds), against the container's CPU limit (for a cluster, its busiest member's). The resources card samples one second every few seconds, so its reading moves more.",
  'containerCpu.label.cores': 'CPU (cores)',
  'containerCpu.label.utilization': 'CPU (% of limit or host)',
  'containerCpu.label.limit': 'CPU limit',
  'containerCpu.label.busiestMember': 'CPU (cores, busiest member)',
  'containerCpu.unlimited': 'unlimited',
  'containerCpu.limitCores': '{{value}} {{unit}}',

  // Postgres cache hit ratio (lib/pg-cache-hit.ts)
  'pgCacheHit.label': 'Cache hit ratio (last {{minutes}} min)',
  'pgCacheHit.scope.allDatabases': 'all databases',
  'pgCacheHit.scopedLabel': 'Cache hit ratio (last {{minutes}} min, {{scope}})',
  'pgCacheHit.description.all':
    'Share of block reads served from shared buffers over the last {{minutes}} minutes, across all databases on this server, weighted by traffic. Empty when nothing was read in that window.',
  'pgCacheHit.description.database':
    'Share of block reads served from shared buffers over the last {{minutes}} minutes, in database {{database}}. Empty when nothing was read in that window.',

  // MariaDB metrics (lib/mariadb-metrics.ts)
  'mariadbMetrics.flag.yes': 'Yes',
  'mariadbMetrics.flag.no': 'No',
  'mariadbMetrics.group.connections': 'Connections',
  'mariadbMetrics.group.queries': 'Queries',
  'mariadbMetrics.group.transactionsLocks': 'Transactions & locks',
  'mariadbMetrics.group.rows': 'Rows',
  'mariadbMetrics.group.bufferPool': 'Buffer pool',
  'mariadbMetrics.group.diskIoRedoLog': 'Disk I/O & Redo Log',
  'mariadbMetrics.group.network': 'Network',
  'mariadbMetrics.group.server': 'Server',
  'mariadbMetrics.group.replication': 'Replication',
  'mariadbMetrics.group.storage': 'Storage',
  'mariadbMetrics.group.contents': 'Contents',
  'mariadbMetrics.label.connections': 'Connections',
  'mariadbMetrics.label.maxConnections': 'Max Connections',
  'mariadbMetrics.label.connectionsUsedRatio': 'Connections Used',
  'mariadbMetrics.label.connectionsActive': 'Connections Active',
  'mariadbMetrics.label.connectionsIdle': 'Connections Idle',
  'mariadbMetrics.label.maxUsedConnections': 'Max Used Connections',
  'mariadbMetrics.label.threadsRunning': 'Threads Running',
  'mariadbMetrics.label.threadsCached': 'Threads Cached',
  'mariadbMetrics.label.connectionsCreatedTotal': 'New Connections',
  'mariadbMetrics.label.threadsCreatedTotal': 'Threads Created Total',
  'mariadbMetrics.label.abortedConnectsTotal': 'Aborted Connects Total',
  'mariadbMetrics.label.abortedClientsTotal': 'Aborted Clients Total',
  'mariadbMetrics.label.accessDeniedErrorsTotal': 'Access Denied Errors Total',
  'mariadbMetrics.label.connectionsRefusedTotal': 'Refused (Max Connections)',
  'mariadbMetrics.label.queriesTotal': 'Queries',
  'mariadbMetrics.label.statementsSelectTotal': 'SELECT',
  'mariadbMetrics.label.statementsInsertTotal': 'INSERT',
  'mariadbMetrics.label.statementsUpdateTotal': 'UPDATE',
  'mariadbMetrics.label.statementsDeleteTotal': 'DELETE',
  'mariadbMetrics.label.slowQueriesTotal': 'Slow Queries Total',
  'mariadbMetrics.label.queriesLongRunning': 'Long-running (>30s)',
  'mariadbMetrics.label.oldestQuerySeconds': 'Oldest Query Seconds',
  'mariadbMetrics.label.statementsTimedOutTotal':
    'Timed Out (max_statement_time)',
  'mariadbMetrics.label.fullScansTotal': 'Full Table Scans',
  'mariadbMetrics.label.fullJoinsTotal': 'Joins Without Index',
  'mariadbMetrics.label.tmpTablesTotal': 'Temp Tables',
  'mariadbMetrics.label.tmpDiskTablesTotal': 'Temp Tables on Disk',
  'mariadbMetrics.label.sortMergePassesTotal': 'Sort Merge Passes Total',
  'mariadbMetrics.label.commitsTotal': 'Commits Total',
  'mariadbMetrics.label.rollbacksTotal': 'Rollbacks Total',
  'mariadbMetrics.label.transactionsOpen': 'Transactions Open',
  'mariadbMetrics.label.oldestTransactionSeconds': 'Oldest Transaction Seconds',
  'mariadbMetrics.label.historyListLength': 'Undo History Length',
  'mariadbMetrics.label.deadlocksTotal': 'Deadlocks Total',
  'mariadbMetrics.label.rowLockWaitsTotal': 'Row Lock Waits Total',
  'mariadbMetrics.label.rowLockWaitsCurrent': 'Row Lock Waits Current',
  'mariadbMetrics.label.rowLockWaitMsTotal': 'Row Lock Wait Time (ms)',
  'mariadbMetrics.label.tableLocksWaitedTotal': 'Table Locks Waited Total',
  'mariadbMetrics.label.rowsReadTotal': 'Rows Read Total',
  'mariadbMetrics.label.rowsInsertedTotal': 'Rows Inserted Total',
  'mariadbMetrics.label.rowsUpdatedTotal': 'Rows Updated Total',
  'mariadbMetrics.label.rowsDeletedTotal': 'Rows Deleted Total',
  'mariadbMetrics.label.bufferPoolHitRatio': 'Buffer Pool Hit Ratio',
  'mariadbMetrics.label.bufferPoolSizeBytes': 'Buffer Pool Size Bytes',
  'mariadbMetrics.label.bufferPoolDataBytes': 'Buffer Pool Data Bytes',
  'mariadbMetrics.label.bufferPoolUsageRatio': 'Buffer Pool Usage Ratio',
  'mariadbMetrics.label.bufferPoolDirtyBytes': 'Buffer Pool Dirty Bytes',
  'mariadbMetrics.label.bufferPoolDirtyRatio': 'Buffer Pool Dirty Ratio',
  'mariadbMetrics.label.bufferPoolWaitFreeTotal': 'Buffer Pool Wait Free Total',
  'mariadbMetrics.label.innodbDataReadBytesTotal': 'Data Read',
  'mariadbMetrics.label.innodbDataWrittenBytesTotal': 'Data Written',
  'mariadbMetrics.label.redoLogWrittenBytesTotal': 'Redo Log Written',
  'mariadbMetrics.label.redoLogSizeBytes': 'Redo Log Size Bytes',
  'mariadbMetrics.label.checkpointAgeBytes': 'Checkpoint Age Bytes',
  'mariadbMetrics.label.checkpointAgeRatio': 'Checkpoint Age Ratio',
  'mariadbMetrics.label.redoLogWaitsTotal': 'Redo Log Waits Total',
  'mariadbMetrics.label.binlogWrittenBytesTotal': 'Binlog Written',
  'mariadbMetrics.label.networkReceivedBytesTotal': 'Received',
  'mariadbMetrics.label.networkSentBytesTotal': 'Sent',
  'mariadbMetrics.label.uptimeSeconds': 'Uptime Seconds',
  'mariadbMetrics.label.memoryUsedBytes': 'Memory Used Bytes',
  'mariadbMetrics.label.openTables': 'Open Tables',
  'mariadbMetrics.label.tableOpenCache': 'Table Open Cache',
  'mariadbMetrics.label.tableOpenCacheUsageRatio':
    'Table Open Cache Usage Ratio',
  'mariadbMetrics.label.tablesOpenedTotal': 'Tables Opened Total',
  'mariadbMetrics.label.openFiles': 'Open Files',
  'mariadbMetrics.label.openFilesLimit': 'Open Files Limit',
  'mariadbMetrics.label.openFilesUsageRatio': 'Open Files Usage Ratio',
  'mariadbMetrics.label.replicationLagSeconds': 'Replication Lag Seconds',
  'mariadbMetrics.label.replicaIoRunning': 'Replica I/O Thread',
  'mariadbMetrics.label.replicaSqlRunning': 'Replica SQL Thread',
  'mariadbMetrics.label.databaseSizeBytes': 'Database Size',
  'mariadbMetrics.label.dataSizeBytes': 'Data Size',
  'mariadbMetrics.label.indexSizeBytes': 'Index Size',
  'mariadbMetrics.label.dataFreeBytes': 'Free Space (estimated)',
  'mariadbMetrics.label.tables': 'Tables',
  'mariadbMetrics.label.rowsEstimated': 'Rows (estimated)',

  // Telemetry freshness (lib/telemetry-freshness.ts)
  'serviceMonitoring.freshness.lastReceived': 'last received {{relative}}',
  'serviceMonitoring.freshness.rustfsPresentWithTime':
    'RustFS application metrics present · telemetry received {{relative}}',
  'serviceMonitoring.freshness.rustfsPresent':
    'RustFS application metrics present',
  'serviceMonitoring.freshness.rustfsContainerOnly':
    'Container telemetry active · RustFS application metrics not received',
  'serviceMonitoring.freshness.rustfsMissingWithTime':
    'Telemetry received {{relative}} · RustFS application metrics not received',
  'serviceMonitoring.freshness.rustfsMissing':
    'RustFS application metrics not received',

  // Alert comparators (lib/service-alert-comparator.ts)
  'serviceMonitoring.comparator.gt': '> greater than',
  'serviceMonitoring.comparator.gte': '≥ greater or equal',
  'serviceMonitoring.comparator.lt': '< less than',
  'serviceMonitoring.comparator.lte': '≤ less or equal',

  // ServiceMonitoring page chrome & states
  'serviceMonitoring.pageTitle': 'Monitoring',
  'serviceMonitoring.pageTitleWithService': '{{name}} · Monitoring',
  'serviceMonitoring.fallbackServiceName': 'Service',
  'serviceMonitoring.breadcrumbs.databases': 'Databases',
  'serviceMonitoring.breadcrumbs.monitoring': 'Monitoring',
  'serviceMonitoring.description':
    'Real-time metrics and performance monitoring',
  'serviceMonitoring.loading': 'Loading metrics…',
  'serviceMonitoring.disabled.title': 'Monitoring not enabled',
  'serviceMonitoring.disabled.description':
    'Enable monitoring on the service page to start collecting metrics.',
  'serviceMonitoring.disabled.goToService': 'Go to service',
  'serviceMonitoring.collecting.title': 'Collecting first metrics…',
  'serviceMonitoring.collecting.description':
    'First metrics appear within 30 seconds.',

  // Auto-refresh & time range options
  'serviceMonitoring.refresh.ariaLabel': 'Auto-refresh interval',
  'serviceMonitoring.refresh.off': 'Off',
  'serviceMonitoring.refresh.5s': '5s',
  'serviceMonitoring.refresh.10s': '10s',
  'serviceMonitoring.refresh.30s': '30s',
  'serviceMonitoring.refresh.1m': '1m',
  'serviceMonitoring.range.1h': '1h',
  'serviceMonitoring.range.6h': '6h',
  'serviceMonitoring.range.24h': '24h',
  'serviceMonitoring.range.7d': '7d',

  // Dashboard sections & banners
  'serviceMonitoring.banner.firingOne': '{{count}} alert firing',
  'serviceMonitoring.banner.firingOther': '{{count}} alerts firing',
  'serviceMonitoring.banner.viewAll': 'View all',
  'serviceMonitoring.unsupported.title':
    '{{serviceType}} metrics are not collected yet.',
  'serviceMonitoring.unsupported.body':
    'Connections, queries and storage are only reported for PostgreSQL, MariaDB, Redis, MongoDB and S3/RustFS services. Container CPU and memory are still sampled for this service.',
  'serviceMonitoring.section.overview': 'Overview',
  'serviceMonitoring.chart.noData': 'No data for this range',

  // Metric groups
  'serviceMonitoring.group.resources': 'Resources',
  'serviceMonitoring.group.connections': 'Connections',
  'serviceMonitoring.group.tables': 'Tables',
  'serviceMonitoring.group.wal': 'WAL',
  'serviceMonitoring.group.replication': 'Replication',
  'serviceMonitoring.group.clients': 'Clients',
  'serviceMonitoring.group.memory': 'Memory',
  'serviceMonitoring.group.cache': 'Cache',
  'serviceMonitoring.group.operations': 'Operations',
  'serviceMonitoring.group.network': 'Network',
  'serviceMonitoring.group.persistence': 'Persistence',
  'serviceMonitoring.group.lockQueue': 'Lock queue',
  'serviceMonitoring.group.documents': 'Documents',
  'serviceMonitoring.group.storage': 'Storage',
  'serviceMonitoring.group.cluster': 'Cluster',
  'serviceMonitoring.group.process': 'Process',
  'serviceMonitoring.group.performance': 'Performance',
  'serviceMonitoring.group.writeActivity': 'Write activity',

  // Per-database section
  'serviceMonitoring.databases.title': 'Databases',
  'serviceMonitoring.databases.all': 'All databases',
  'serviceMonitoring.databases.refreshFailed':
    'Could not refresh per-database metrics: {{error}}',
  'serviceMonitoring.databases.loadFailed':
    'Could not load per-database metrics: {{error}}',

  // Alert rules (shared by ServiceMonitoring & MonitoringCard)
  'serviceMonitoring.alerts.title': 'Alert rules',
  'serviceMonitoring.alerts.firingBadge': '{{count}} firing',
  'serviceMonitoring.alerts.addRule': 'Add rule',
  'serviceMonitoring.alerts.loading': 'Loading rules…',
  'serviceMonitoring.alerts.empty':
    'No alert rules yet. Add one to get notified when metrics cross a threshold.',
  'serviceMonitoring.alerts.col.name': 'Name',
  'serviceMonitoring.alerts.col.metric': 'Metric',
  'serviceMonitoring.alerts.col.condition': 'Condition',
  'serviceMonitoring.alerts.col.severity': 'Severity',
  'serviceMonitoring.alerts.col.status': 'Status',
  'serviceMonitoring.alerts.status.ok': 'OK',
  'serviceMonitoring.alerts.deleteAria': 'Delete alert rule',
  'serviceMonitoring.alerts.dialog.title': 'Add alert rule',
  'serviceMonitoring.alerts.dialog.description':
    'Fire an alarm when the chosen metric crosses the threshold.',
  'serviceMonitoring.alerts.field.name': 'Rule name',
  'serviceMonitoring.alerts.field.namePlaceholder':
    'e.g. High connection count',
  'serviceMonitoring.alerts.field.metric': 'Metric',
  'serviceMonitoring.alerts.field.comparator': 'Comparator',
  'serviceMonitoring.alerts.field.threshold': 'Threshold',
  'serviceMonitoring.alerts.field.severity': 'Severity',
  'serviceMonitoring.alerts.severity.warning': 'Warning',
  'serviceMonitoring.alerts.severity.critical': 'Critical',
  'serviceMonitoring.alerts.toast.created': 'Alert rule created',
  'serviceMonitoring.alerts.toast.createFailed': 'Failed to create alert rule',
  'serviceMonitoring.alerts.toast.deleted': 'Alert rule deleted',
  'serviceMonitoring.alerts.toast.deleteFailed': 'Failed to delete rule',
  'serviceMonitoring.alerts.deleteDialog.title': 'Delete alert rule',
  'serviceMonitoring.alerts.deleteDialog.prefix': 'Delete ',
  'serviceMonitoring.alerts.deleteDialog.suffix': '? This cannot be undone.',

  // Metric display labels (container memory, Postgres, Redis, MongoDB, S3, RustFS)
  'serviceMonitoring.metric.container.memoryUsedBytes': 'Memory',
  'serviceMonitoring.metric.container.memoryPercent': 'Memory %',
  'serviceMonitoring.metric.pg.connections': 'Connections',
  'serviceMonitoring.metric.pg.connectionsActive': 'Active',
  'serviceMonitoring.metric.pg.connectionsIdle': 'Idle',
  'serviceMonitoring.metric.pg.connectionsIdleInTransaction':
    'Idle in Transaction',
  'serviceMonitoring.metric.pg.connectionsOther': 'Other',
  'serviceMonitoring.metric.pg.queriesLongRunning': 'Queries Long Running',
  'serviceMonitoring.metric.pg.queriesBlocked': 'Queries Blocked',
  'serviceMonitoring.metric.pg.locksWaiting': 'Locks Waiting',
  'serviceMonitoring.metric.pg.tuplesLive': 'Tuples Live',
  'serviceMonitoring.metric.pg.tuplesDead': 'Tuples Dead',
  'serviceMonitoring.metric.pg.deadTupleRatio': 'Dead Tuple Ratio',
  'serviceMonitoring.metric.pg.seqScansTotal': 'Seq Scans Total',
  'serviceMonitoring.metric.pg.idxScansTotal': 'Idx Scans Total',
  'serviceMonitoring.metric.pg.walBytesTotal': 'Wal Bytes Total',
  'serviceMonitoring.metric.pg.walRecordsTotal': 'Wal Records Total',
  'serviceMonitoring.metric.pg.walFpiTotal': 'Wal Fpi Total',
  'serviceMonitoring.metric.pg.walBuffersFullTotal': 'Wal Buffers Full Total',
  'serviceMonitoring.metric.pg.checkpointsTimedTotal':
    'Checkpoints Timed Total',
  'serviceMonitoring.metric.pg.checkpointsReqTotal': 'Checkpoints Req Total',
  'serviceMonitoring.metric.pg.checkpointRate': 'Checkpoint Rate',
  'serviceMonitoring.metric.pg.replicationWriteLagSeconds':
    'Replication Write Lag Seconds',
  'serviceMonitoring.metric.pg.replicationReplayLagSeconds':
    'Replication Replay Lag Seconds',
  'serviceMonitoring.metric.pg.databaseSizeBytes': 'Database Size Bytes',
  'serviceMonitoring.metric.pg.tupleFetchRatio': 'Tuple Fetch Ratio',
  'serviceMonitoring.metric.pg.commitsTotal': 'Commits Total',
  'serviceMonitoring.metric.pg.rollbacksTotal': 'Rollbacks Total',
  'serviceMonitoring.metric.pg.deadlocksTotal': 'Deadlocks Total',
  'serviceMonitoring.metric.pg.tempFilesTotal': 'Temp Files Total',
  'serviceMonitoring.metric.pg.tempBytesTotal': 'Temp Bytes Total',
  'serviceMonitoring.metric.pg.tuplesInsertedTotal': 'Tuples Inserted Total',
  'serviceMonitoring.metric.pg.tuplesUpdatedTotal': 'Tuples Updated Total',
  'serviceMonitoring.metric.pg.tuplesDeletedTotal': 'Tuples Deleted Total',
  'serviceMonitoring.metric.redis.connectedClients': 'Connected Clients',
  'serviceMonitoring.metric.redis.blockedClients': 'Blocked Clients',
  'serviceMonitoring.metric.redis.memoryUsedBytes': 'Memory Used Bytes',
  'serviceMonitoring.metric.redis.memoryPeakBytes': 'Memory Peak Bytes',
  'serviceMonitoring.metric.redis.memoryFragmentationRatio':
    'Memory Fragmentation Ratio',
  'serviceMonitoring.metric.redis.keyspaceHitRatio': 'Keyspace Hit Ratio',
  'serviceMonitoring.metric.redis.keyspaceHitsTotal': 'Keyspace Hits Total',
  'serviceMonitoring.metric.redis.keyspaceMissesTotal': 'Keyspace Misses Total',
  'serviceMonitoring.metric.redis.evictedKeysTotal': 'Evicted Keys Total',
  'serviceMonitoring.metric.redis.expiredKeysTotal': 'Expired Keys Total',
  'serviceMonitoring.metric.redis.opsPerSecond': 'Ops Per Second',
  'serviceMonitoring.metric.redis.commandsProcessedTotal':
    'Commands Processed Total',
  'serviceMonitoring.metric.redis.connectionsReceivedTotal':
    'Connections Received Total',
  'serviceMonitoring.metric.redis.netInputBytesTotal': 'Net Input Bytes Total',
  'serviceMonitoring.metric.redis.netOutputBytesTotal':
    'Net Output Bytes Total',
  'serviceMonitoring.metric.redis.rdbLastSaveDurationMs':
    'Rdb Last Save Duration Ms',
  'serviceMonitoring.metric.redis.replicationOffsetLag':
    'Replication Offset Lag',
  'serviceMonitoring.metric.mongo.connectionsCurrent': 'Connections Current',
  'serviceMonitoring.metric.mongo.connectionsAvailable':
    'Connections Available',
  'serviceMonitoring.metric.mongo.connectionsTotalCreated':
    'Connections Total Created',
  'serviceMonitoring.metric.mongo.opInsertTotal': 'Op Insert Total',
  'serviceMonitoring.metric.mongo.opQueryTotal': 'Op Query Total',
  'serviceMonitoring.metric.mongo.opUpdateTotal': 'Op Update Total',
  'serviceMonitoring.metric.mongo.opDeleteTotal': 'Op Delete Total',
  'serviceMonitoring.metric.mongo.opGetmoreTotal': 'Op Getmore Total',
  'serviceMonitoring.metric.mongo.opCommandTotal': 'Op Command Total',
  'serviceMonitoring.metric.mongo.networkBytesInTotal':
    'Network Bytes In Total',
  'serviceMonitoring.metric.mongo.networkBytesOutTotal':
    'Network Bytes Out Total',
  'serviceMonitoring.metric.mongo.networkRequestsTotal':
    'Network Requests Total',
  'serviceMonitoring.metric.mongo.activeReads': 'Active Reads',
  'serviceMonitoring.metric.mongo.activeWrites': 'Active Writes',
  'serviceMonitoring.metric.mongo.queuedReads': 'Queued Reads',
  'serviceMonitoring.metric.mongo.queuedWrites': 'Queued Writes',
  'serviceMonitoring.metric.mongo.documentInsertedTotal':
    'Document Inserted Total',
  'serviceMonitoring.metric.mongo.documentReturnedTotal':
    'Document Returned Total',
  'serviceMonitoring.metric.mongo.documentUpdatedTotal':
    'Document Updated Total',
  'serviceMonitoring.metric.mongo.documentDeletedTotal':
    'Document Deleted Total',
  'serviceMonitoring.metric.mongo.cursorOpenTotal': 'Cursor Open Total',
  'serviceMonitoring.metric.mongo.cursorTimedOutTotal':
    'Cursor Timed Out Total',
  'serviceMonitoring.metric.mongo.wiredtigerCacheRatio':
    'Wiredtiger Cache Ratio',
  'serviceMonitoring.metric.mongo.wiredtigerCacheDirtyRatio':
    'Wiredtiger Cache Dirty Ratio',
  'serviceMonitoring.metric.mongo.wiredtigerCacheBytesUsed':
    'Wiredtiger Cache Bytes Used',
  'serviceMonitoring.metric.mongo.wiredtigerCacheBytesMax':
    'Wiredtiger Cache Bytes Max',
  'serviceMonitoring.metric.mongo.wiredtigerEvictedPagesTotal':
    'Wiredtiger Evicted Pages Total',
  'serviceMonitoring.metric.mongo.replicationBufferRatio':
    'Replication Buffer Ratio',
  'serviceMonitoring.metric.s3.bucketCount': 'Bucket Count',
  'serviceMonitoring.metric.s3.objectCount': 'Object Count',
  'serviceMonitoring.metric.s3.totalSizeBytes': 'Total Size Bytes',
  'serviceMonitoring.metric.s3.capacityUsableTotalBytes':
    'Capacity Usable Total Bytes',
  'serviceMonitoring.metric.s3.capacityUsableFreeBytes':
    'Capacity Usable Free Bytes',
  'serviceMonitoring.metric.s3.nodesOnline': 'Nodes Online',
  'serviceMonitoring.metric.s3.nodesOffline': 'Nodes Offline',
  'serviceMonitoring.metric.rustfs.clusterBucketsTotal': 'Buckets',
  'serviceMonitoring.metric.rustfs.clusterObjectsTotal': 'Objects',
  'serviceMonitoring.metric.rustfs.clusterCapacityUsableTotalBytes':
    'Usable Capacity',
  'serviceMonitoring.metric.rustfs.clusterCapacityUsedBytes': 'Used Capacity',
  'serviceMonitoring.metric.rustfs.clusterCapacityFreeBytes': 'Free Capacity',
  'serviceMonitoring.metric.rustfs.clusterCapacityRawTotalBytes':
    'Raw Capacity',
  'serviceMonitoring.metric.rustfs.nodeDiskTotalBytes': 'Disk Total',
  'serviceMonitoring.metric.rustfs.nodeDiskUsedBytes': 'Disk Used',
  'serviceMonitoring.metric.rustfs.nodeDiskFreeBytes': 'Disk Free',
  'serviceMonitoring.metric.rustfs.processCpuPercent': 'CPU %',
  'serviceMonitoring.metric.rustfs.processMemoryBytes': 'Memory',
  'serviceMonitoring.metric.rustfs.processUptimeSeconds': 'Uptime',
  'serviceMonitoring.metric.rustfs.s3OperationsTotal': 'S3 Operations',
  'serviceMonitoring.metric.rustfs.apiRequestsTotal': 'API Requests',
  'serviceMonitoring.metric.rustfs.requestBodyBytesTotal': 'Request Bytes',
  'serviceMonitoring.metric.rustfs.systemProcessCpuUsage': 'CPU Usage',
  'serviceMonitoring.metric.rustfs.systemProcessResidentMemoryBytes':
    'Resident Memory',

  // MonitoringCard component
  'monitoringCard.title': 'Monitoring',
  'monitoringCard.action.disable': 'Disable',
  'monitoringCard.disabled.title': 'Database monitoring',
  'monitoringCard.disabled.description':
    'Performance metrics, query insights, and historical trends.',
  'monitoringCard.disabled.enableButton': 'Enable monitoring',
  'monitoringCard.settingUp.title': 'Setting up metrics collection…',
  'monitoringCard.toast.enabled':
    'Monitoring enabled — first metrics appear within 30 seconds.',
  'monitoringCard.toast.enableFailed': 'Failed to enable monitoring',
  'monitoringCard.toast.disabled': 'Monitoring disabled.',
  'monitoringCard.toast.disableFailed': 'Failed to disable monitoring',
  'monitoringCard.unsupported':
    '{{serviceType}} metrics such as connections, queries and storage are not collected yet. Container CPU and memory are shown below.',
  'monitoringCard.alerts.activeOne': '{{count}} active alert',
  'monitoringCard.alerts.activeOther': '{{count}} active alerts',
  'monitoringCard.alerts.view': 'View',
  'monitoringCard.alerts.toast.updateFailed': 'Failed to update rule',
  'monitoringCard.alerts.thresholdForAria': 'Threshold for {{name}}',
  'monitoringCard.alerts.clickToEdit': 'Click to edit',
  'monitoringCard.alerts.deleteRuleAria': 'Delete rule {{name}}',
  'monitoringCard.alerts.deleteDialog.prefix': 'Delete the rule ',
  'monitoringCard.alerts.deleteDialog.suffix': '? This cannot be undone.',
} as const
