// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enServicesLogsImport = {
  // ServiceLogs page
  'serviceLogs.range.15m': 'Last 15 minutes',
  'serviceLogs.range.1h': 'Last hour',
  'serviceLogs.range.6h': 'Last 6 hours',
  'serviceLogs.range.24h': 'Last 24 hours',
  'serviceLogs.range.7d': 'Last 7 days',
  'serviceLogs.range.custom': 'Custom range',
  'serviceLogs.range.customBounds': '{{from}} – {{to}}',
  'serviceLogs.range.customFrom': 'From {{from}}',
  'serviceLogs.notFound.title': 'Service not found',
  'serviceLogs.notFound.description':
    'No storage service has ID {{id}}, so there are no logs to show. It may have been deleted.',
  'serviceLogs.notFound.action': 'All storage services',
  'serviceLogs.header.backToService': 'Back to service',
  'serviceLogs.header.logsBadge': 'Logs',
  'serviceLogs.header.createdPrefix': 'Created',
  'serviceLogs.header.monitoring': 'Monitoring',
  'serviceLogs.header.browseData': 'Browse data',
  'serviceLogs.header.logSettings': 'Log settings',
  'serviceLogs.filter.placeholder': 'Filter logs (text search)…',
  'serviceLogs.summary.lines.one': '{{range}} · {{count}} line',
  'serviceLogs.summary.lines.other': '{{range}} · {{count}} lines',
  'serviceLogs.summary.linesMore.one': '{{range}} · {{count}} line+',
  'serviceLogs.summary.linesMore.other': '{{range}} · {{count}} lines+',
  'serviceLogs.summary.partialTooltip':
    'The server stops each search after a time limit. The count is a lower bound; loading older logs continues from here.',
  'serviceLogs.summary.searchedBackTo': 'searched back to {{target}} so far',
  'serviceLogs.summary.partOfRange': 'part of the range',
  'serviceLogs.needsProject.title':
    'Link this database to a service to view logs',
  'serviceLogs.needsProject.description':
    'These logs inherit the access controls of the services linked to this database. Link at least one service before searching or retaining its logs.',
  'serviceLogs.needsProject.action': 'Link a service',
  'serviceLogs.empty.selectStartDate':
    'Select a start date above to load logs for a custom time range.',
  'serviceLogs.error.loadFailed': 'Failed to load logs: {{message}}',
  'serviceLogs.empty.noLogs':
    'No logs found for {{range}}. Logs appear here once the service container emits output.',
  'serviceLogs.paging.loadingOlder': 'Loading older logs…',
  'serviceLogs.paging.noOlderMatches': 'No older matches yet',
  'serviceLogs.paging.noOlderMatchesWithTime':
    'No older matches yet (searched back to {{time}})',
  'serviceLogs.paging.keepSearching': 'Keep searching',
  'serviceLogs.paging.loadOlder': 'Load older',
  'serviceLogs.paging.beginning': 'Beginning of {{range}}',

  // ServiceQueryPerformance page
  'serviceQueryPerf.fallbackServiceName': 'Service',
  'serviceQueryPerf.breadcrumb': 'Query performance',
  'serviceQueryPerf.pageTitle': 'Query Performance',
  'serviceQueryPerf.pageTitleWithService': '{{name}} · Query Performance',
  'serviceQueryPerf.navAria': 'Query performance sections',
  'serviceQueryPerf.sections.slowQueries': 'Slow queries',
  'serviceQueryPerf.notFound.title': 'Service not found',
  'serviceQueryPerf.notFound.description':
    'No storage service has ID {{id}}, so there is no query performance to show. It may have been deleted.',
  'serviceQueryPerf.notFound.action': 'All storage services',
  'serviceQueryPerf.extension.notLoadedTitle': 'pg_stat_statements not loaded',
  'serviceQueryPerf.extension.requiresPreloadPrefix': 'The extension requires',
  'serviceQueryPerf.extension.requiresPreloadSuffix':
    'to be set before Postgres starts.',
  'serviceQueryPerf.extension.restarting': 'Restarting…',
  'serviceQueryPerf.extension.enableAndRestart': 'Enable & restart',
  'serviceQueryPerf.extension.orRestartManually':
    'Or restart the container manually after adding the flag.',
  'serviceQueryPerf.extension.manualRollingRestartTitle':
    'Manual rolling restart required',
  'serviceQueryPerf.extension.manualRollingRestartPrefix':
    'This is a clustered (HA) service. To avoid data loss, restart each node one at a time using your cluster management tooling. Ensure',
  'serviceQueryPerf.extension.manualRollingRestartSuffix':
    'is set on every node before restarting.',
  'serviceQueryPerf.toast.enableFailedFallback':
    'Failed to enable pg_stat_statements',
  'serviceQueryPerf.toast.restartedTitle': 'Container restarted',
  'serviceQueryPerf.toast.restartedDescFallback':
    'pg_stat_statements is now active. Query data will appear shortly.',
  'serviceQueryPerf.toast.enableFailedTitle': 'Enable failed',
  'serviceQueryPerf.toast.resetSuccessTitle': 'Query statistics reset',
  'serviceQueryPerf.toast.resetSuccessDescFallback':
    'All accumulated pg_stat_statements statistics were cleared.',
  'serviceQueryPerf.toast.resetFailedTitle': 'Reset failed',
  'serviceQueryPerf.slowQueries.title': 'Slow queries',
  'serviceQueryPerf.slowQueries.description':
    'Aggregate stats per normalized query, ordered by mean execution time. Click a row to see the full query text and all stats.',
  'serviceQueryPerf.actions.resetStatistics': 'Reset statistics',
  'serviceQueryPerf.empty.prefix':
    'No slow queries recorded yet. Queries appear here once',
  'serviceQueryPerf.empty.suffix': 'has collected data.',
  'serviceQueryPerf.columns.query': 'Query',
  'serviceQueryPerf.columns.database': 'Database',
  'serviceQueryPerf.columns.calls': 'Calls',
  'serviceQueryPerf.columns.totalMs': 'Total (ms)',
  'serviceQueryPerf.columns.meanMs': 'Mean (ms)',
  'serviceQueryPerf.columns.rows': 'Rows',
  'serviceQueryPerf.columns.cacheHit': 'Cache hit',
  'serviceQueryPerf.pagination.showing':
    'Showing {{start}}–{{end}} of {{total}} queries',
  'serviceQueryPerf.pagination.perPage': 'Per page:',
  'serviceQueryPerf.pagination.previousPage': 'Previous page',
  'serviceQueryPerf.pagination.nextPage': 'Next page',
  'serviceQueryPerf.enableDialog.title': 'Enable pg_stat_statements?',
  'serviceQueryPerf.enableDialog.descriptionPart1': 'This will restart the',
  'serviceQueryPerf.enableDialog.descriptionPart2':
    'database container to load',
  'serviceQueryPerf.enableDialog.descriptionPart3':
    '. Active connections will be briefly dropped and in-flight transactions rolled back. The database will come back online in a few seconds.',
  'serviceQueryPerf.resetDialog.title': 'Reset all query statistics?',
  'serviceQueryPerf.resetDialog.descriptionPart1':
    'This clears every statistic accumulated by',
  'serviceQueryPerf.resetDialog.descriptionPart2': 'on',
  'serviceQueryPerf.resetDialog.descriptionPart3':
    ', across all users, databases, and queries. This cannot be undone; new statistics will accumulate as queries run.',
  'serviceQueryPerf.resetDialog.resetting': 'Resetting…',
  'serviceQueryPerf.resetDialog.confirm': 'Reset all statistics',
  'serviceQueryPerf.detail.title': 'Query detail',
  'serviceQueryPerf.detail.description':
    'Aggregate statistics from pg_stat_statements for this normalized query fingerprint.',
  'serviceQueryPerf.detail.queryHeading': 'Query',
  'serviceQueryPerf.detail.statisticsHeading': 'Statistics',
  'serviceQueryPerf.detail.totalTime': 'Total time',
  'serviceQueryPerf.detail.meanTime': 'Mean time',
  'serviceQueryPerf.detail.rowsPerCall': 'Rows / Call',
  'serviceQueryPerf.detail.cacheHitRatio': 'Cache hit ratio',
  'serviceQueryPerf.detail.cacheGood': 'good',
  'serviceQueryPerf.detail.cacheLow': 'low',
  'serviceQueryPerf.detail.cachePoor': 'poor',

  // ServiceDataImport, ServiceDataImportRun, DataImportForm, DataImportRunsCard, import-state
  'serviceDataImport.title': 'Import data',
  'serviceDataImport.breadcrumb': 'Import data',
  'serviceDataImport.pageTitle': 'Import data',
  'serviceDataImport.pageTitleWithService': 'Import data · {{name}}',
  'serviceDataImport.fallbackDatabaseName': 'Database {{id}}',
  'serviceDataImport.descriptionWithServicePrefix':
    'Copy a database from another server into',
  'serviceDataImport.descriptionWithServiceSuffix': '.',
  'serviceDataImport.descriptionFallback':
    'Copy a database from another server into this service.',
  'serviceDataImport.backToServiceAria': 'Back to the service',
  'serviceDataImport.backToService': 'Back to service',
  'serviceDataImport.readFailure.availability': 'import availability',
  'serviceDataImport.readFailure.history': 'import history',
  'serviceDataImport.readFailure.import': 'import',
  'serviceDataImport.availability.unsupportedFallback':
    'This service cannot receive imported data.',
  'serviceDataImport.availability.unavailableFallback':
    'The service is not ready.',
  'serviceDataImport.unsupported.title':
    'This service cannot receive imported data',
  'serviceDataImport.unsupported.descriptionPrefix':
    '. Imports work for standalone PostgreSQL, MariaDB, MongoDB and Redis services on this server — create one under',
  'serviceDataImport.unsupported.descriptionSuffix': 'and import into it.',
  'serviceDataImport.unavailable.title': 'Imports cannot start right now',
  'serviceDataImport.unavailable.openService': 'Open the service',
  'serviceDataImport.sentencePunctuation': '.',
  'serviceDataImport.status.running': 'Running',
  'serviceDataImport.status.succeeded': 'Succeeded',
  'serviceDataImport.status.failed': 'Failed',
  'serviceDataImport.status.cancelled': 'Cancelled',
  'serviceDataImport.status.interrupted': 'Interrupted',
  'serviceDataImport.phase.preparingTarget': 'Preparing the target database',
  'serviceDataImport.phase.transferring': 'Copying data',
  'serviceDataImport.phase.verifying': 'Measuring the result',
  'serviceDataImport.phase.finished': 'Finished',
  'serviceDataImport.phase.cancelling': 'Cancelling…',
  'serviceDataImport.phase.inProgress': '{{phase}}…',
  'serviceDataImport.step.preparingTarget': 'Prepare the target database',
  'serviceDataImport.step.transferring': 'Copy the data',
  'serviceDataImport.step.verifying': 'Measure the result',
  'serviceDataImport.objectNoun.table.one': '{{count}} table',
  'serviceDataImport.objectNoun.table.other': '{{count}} tables',
  'serviceDataImport.objectNoun.collection.one': '{{count}} collection',
  'serviceDataImport.objectNoun.collection.other': '{{count}} collections',
  'serviceDataImport.objectNoun.key.one': '{{count}} key',
  'serviceDataImport.objectNoun.key.other': '{{count}} keys',
  'serviceDataImport.objectNoun.generic': '{{count}} {{noun}}',
  'serviceDataImport.objectNounPlural.table': 'tables',
  'serviceDataImport.objectNounPlural.collection': 'collections',
  'serviceDataImport.objectNounPlural.key': 'keys',
  'serviceDataImport.scheme.orSeparator': ' or ',
  'serviceDataImport.scheme.mismatch':
    'This service accepts {{accepted}} connection strings, not {{actual}}.',
  'serviceDataImport.validation.sourceUrlRequired':
    'Paste the connection string of the database to copy.',
  'serviceDataImport.validation.targetRequired':
    'Name the database that receives the data.',
  'serviceDataImport.validation.targetMaxLength':
    'Names are at most {{max}} characters for this service.',
  'serviceDataImport.validation.timeoutNumber': 'Enter a number of minutes.',
  'serviceDataImport.validation.timeoutInteger': 'Use whole minutes.',
  'serviceDataImport.validation.timeoutMin': 'At least 1 minute.',
  'serviceDataImport.validation.timeoutMax': 'At most {{max}} minutes.',
  'serviceDataImport.validation.confirmTargetMismatch':
    'Type the database name exactly to confirm replacing it.',
  'serviceDataImport.error.unknown': 'Unknown error',
  'serviceDataImport.hint.targetRedis':
    'The name a project environment uses for this Redis (usually project_environment). Web.Casa gives each name its own logical database, allocating one if the name has none, exactly as when the environment is linked.',
  'serviceDataImport.hint.targetDefault':
    'Created if it does not exist. To give a project environment its data, use the database that environment is linked to (usually project_environment).',
  'serviceDataImport.hint.sourcePathRedis':
    'The path picks the logical database to copy (/0 when omitted).',
  'serviceDataImport.hint.sourcePathDefault':
    'The path names the database to copy.',
  'serviceDataImport.duration.hoursMinutes': '{{hours}}h {{minutes}}m',
  'serviceDataImport.duration.minutesSeconds': '{{minutes}}m {{seconds}}s',
  'serviceDataImport.duration.seconds': '{{seconds}}s',
  'serviceDataImport.headline.importedSummary': 'Imported {{summary}}',
  'serviceDataImport.headline.imported': 'Imported',
  'serviceDataImport.headline.failed': 'The import failed',
  'serviceDataImport.headline.cancelled': 'The import was cancelled',
  'serviceDataImport.headline.interrupted':
    'The import was interrupted by a server restart',
  'serviceDataImport.toast.startedTitle': 'Import started',
  'serviceDataImport.toast.startedDesc': "Copying into '{{target}}'.",
  'serviceDataImport.toast.alreadyRunningTitle':
    'An import into this database is already running',
  'serviceDataImport.toast.alreadyRunningDesc': 'Its progress is shown below.',
  'serviceDataImport.toast.startFailedTitle': 'Could not start the import',
  'serviceDataImport.toast.cancellingTitle': 'Cancelling the import',
  'serviceDataImport.toast.cancellingDesc': 'The copy is being stopped.',
  'serviceDataImport.toast.cancelFailedTitle': 'Could not cancel the import',
  'serviceDataImport.toast.finishedTitle': "Import into '{{target}}' finished",
  'serviceDataImport.toast.settledOtherTitle':
    "Import into '{{target}}' {{status}}",
  'serviceDataImport.form.cardTitle': 'Copy a database into this service',
  'serviceDataImport.form.cardDescription':
    'Web.Casa connects to the source with the connection string below, dumps the database and loads it into a database of this service. The connection string is used for this import only and is never stored.',
  'serviceDataImport.form.sourceUrlLabel': 'Source connection string',
  'serviceDataImport.form.hideSourceAria': 'Hide connection string',
  'serviceDataImport.form.showSourceAria': 'Show connection string',
  'serviceDataImport.form.sourceDescriptionPrefix':
    'A {{engine}} server reachable from the internet, for example',
  'serviceDataImport.form.sourceDescriptionSuffix': '. {{pathHint}}',
  'serviceDataImport.form.acceptedOptions': 'Accepted options: {{options}}.',
  'serviceDataImport.form.targetDatabaseLabel': 'Target database',
  'serviceDataImport.form.existingLabel': 'Existing:',
  'serviceDataImport.form.selectExistingAria':
    'Import into existing database {{name}}',
  'serviceDataImport.form.replaceLabel':
    'Replace the database if it holds data',
  'serviceDataImport.form.replaceDescription':
    'Without this, an import into a database that already has {{objects}} is refused. With it, the database is dropped and created again first — its current contents are lost.',
  'serviceDataImport.form.targetNotEmptyError':
    'This database already holds data. Turn on replace to drop it and import into a fresh one.',
  'serviceDataImport.form.confirmLabelPrefix': 'Type',
  'serviceDataImport.form.confirmLabelSuffix': 'to confirm',
  'serviceDataImport.form.confirmLabelEmpty':
    'Type the database name to confirm',
  'serviceDataImport.form.timeoutLabel': 'Time limit (minutes)',
  'serviceDataImport.form.timeoutDescription':
    'The copy is stopped after this long.',
  'serviceDataImport.form.atomicTitle': 'All or nothing',
  'serviceDataImport.form.nonAtomicTitle':
    'A failed import can leave part of the data',
  'serviceDataImport.form.atomicDescription':
    '{{engine}} imports run in a single transaction: if anything fails, nothing is kept.',
  'serviceDataImport.form.nonAtomicDescription':
    '{{engine}} cannot import in a single transaction. If an import fails part-way, run it again with replace turned on.',
  'serviceDataImport.form.submitButton': 'Start import',
  'serviceDataImport.history.title': 'Import history',
  'serviceDataImport.history.description':
    'Imports into this service, newest first. Source credentials are never shown.',
  'serviceDataImport.history.paginationAria': 'Import history pages',
  'serviceDataImport.history.emptyTitle': 'No imports yet',
  'serviceDataImport.history.emptyDescription':
    'Imports you start above are tracked here, with their result or the reason they failed.',
  'serviceDataImport.history.colTarget': 'Target',
  'serviceDataImport.history.colStarted': 'Started',
  'serviceDataImport.history.colSource': 'Source',
  'serviceDataImport.history.colStatus': 'Status',
  'serviceDataImport.history.colResult': 'Result',
  'serviceDataImport.history.viewImportAria':
    'View import {{id}} into {{target}}',
  'serviceDataImport.history.replacedBadge': 'replaced',
  'serviceDataImport.run.pageTitle': 'Import #{{id}}',
  'serviceDataImport.run.allImportsAria': 'All imports into this service',
  'serviceDataImport.run.allImports': 'All imports',
  'serviceDataImport.run.cancelAria': 'Cancel import {{id}} into {{target}}',
  'serviceDataImport.run.cancelImport': 'Cancel import',
  'serviceDataImport.run.importAgainAria': 'Import again into {{target}}',
  'serviceDataImport.run.importAgain': 'Import again',
  'serviceDataImport.run.intoPrefix': 'Into',
  'serviceDataImport.run.ofServicePrefix': 'of',
  'serviceDataImport.run.notFoundTitle': 'Import not found',
  'serviceDataImport.run.notFoundDescription':
    'This link does not point at an import.',
  'serviceDataImport.run.progressTitle': 'Progress',
  'serviceDataImport.run.detailsTitle': 'Details',
  'serviceDataImport.run.outputTitle': 'Transfer output',
  'serviceDataImport.run.outputDescription':
    'The last lines printed by the dump and restore tools. Passwords and connection strings are removed before anything is stored.',
  'serviceDataImport.run.outputPending':
    'The output is recorded when the copy finishes.',
  'serviceDataImport.run.outputEmpty':
    'The tools printed nothing for this import.',
  'serviceDataImport.details.source': 'Source',
  'serviceDataImport.details.sourceDatabase': 'Source database',
  'serviceDataImport.details.targetDatabase': 'Target database',
  'serviceDataImport.details.existingData': 'Existing data',
  'serviceDataImport.details.existingReplaced':
    'Replaced (dropped and created again first)',
  'serviceDataImport.details.existingKept': 'Kept — the target had to be empty',
  'serviceDataImport.details.transfer': 'Transfer',
  'serviceDataImport.details.transferAtomic':
    'All or nothing (single transaction)',
  'serviceDataImport.details.transferNonAtomic':
    'Not atomic — a failure can leave part of the data',
  'serviceDataImport.details.timeLimit': 'Time limit',
  'serviceDataImport.details.minutes.one': '{{count}} minute',
  'serviceDataImport.details.minutes.other': '{{count}} minutes',
  'serviceDataImport.details.started': 'Started',
  'serviceDataImport.details.finished': 'Finished',
  'serviceDataImport.details.notYet': 'Not yet',
  'serviceDataImport.details.duration': 'Duration',
  'serviceDataImport.details.durationSoFar': '{{duration}} so far',
  'serviceDataImport.details.startedBy': 'Started by',
  'serviceDataImport.details.result': 'Result',
} as const
