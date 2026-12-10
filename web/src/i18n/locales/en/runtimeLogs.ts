// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enRuntimeLogs = {
  // Stream status & empty pane messages
  'runtimeLogStatus.noContainers':
    'No containers are running in this environment.',
  'runtimeLogStatus.noMatchingLevels': 'No lines match the selected levels.',
  'runtimeLogStatus.paused': 'Paused. Switch to Live to stream logs.',
  'runtimeLogStatus.intervalEmpty': 'No log lines in this window yet.',
  'runtimeLogStatus.waitingAllContainers':
    'Connected. Waiting for these containers to write a log line.',
  'runtimeLogStatus.waitingSingleContainer':
    'Connected. Waiting for this container to write a log line.',

  // Advanced filter bar
  'runtimeLogFilter.dateRange': 'Date range',
  'runtimeLogFilter.tailLines': 'Tail lines',
  'runtimeLogFilter.numberOfLines': 'Number of lines',
  'runtimeLogFilter.lastLines': 'Last {{count}} lines',

  // Live runtime log viewer
  'runtimeLogs.status.connecting': 'Connecting to log stream...',
  'runtimeLogs.status.reconnecting':
    'Connection lost. Attempting to reconnect... (Attempt {{attempt}}/{{max}})',
  'runtimeLogs.status.ended': 'The log stream ended. No more lines are coming.',
  'runtimeLogs.status.partialSourcesFailed':
    'Not showing logs from {{sources}}: could not connect. Other containers keep streaming.',
  'runtimeLogs.status.pausedClosed': 'Paused · stream closed',
  'runtimeLogs.status.containersCount': '{{count}} containers',
  'runtimeLogs.status.linesCount': '{{count}} lines',
  'runtimeLogs.status.lps': '~{{count}} lps',
  'runtimeLogs.status.sampled': 'sampled',
  'runtimeLogs.status.nextRefreshIn': 'Next refresh in {{seconds}}s',
  'runtimeLogs.status.refreshing': 'Refreshing…',
  'runtimeLogs.status.bufferedCount': '+{{count}} buffered',
  'runtimeLogs.status.droppedCount': '{{count}} dropped',
  'runtimeLogs.action.reconnect': 'Reconnect',
  'runtimeLogs.action.retryConnection': 'Retry connection',
  'runtimeLogs.action.refreshNow': 'Refresh now',
  'runtimeLogs.error.connectionFailed': 'Connection failed',
  'runtimeLogs.error.connectionFailedAttempts':
    'Connection failed after multiple attempts',
  'runtimeLogs.error.establishFailed': 'Failed to establish connection',
  'runtimeLogs.error.allStreamsFailed': 'Could not connect to the log streams',
  'runtimeLogs.error.permanentFailed': 'Connection failed permanently',
  'runtimeLogs.error.withDetail': '{{message}}: {{detail}}',
  'runtimeLogs.selectEnvironment': 'Select environment',
  'runtimeLogs.selectContainer': 'Select container',
  'runtimeLogs.allContainers': 'All containers',
  'runtimeLogs.allContainersLiveCount': '{{count}} live',
  'runtimeLogs.allContainersInterleaved': '{{count}} containers · interleaved',
  'runtimeLogs.searchPlaceholder': 'Search logs...',
  'runtimeLogs.columns.toggleAria': 'Toggle columns',
  'runtimeLogs.columns.button': 'Columns',
  'runtimeLogs.columns.label': 'Show columns',
  'runtimeLogs.columns.timestamp': 'Timestamp',
  'runtimeLogs.columns.level': 'Level',
  'runtimeLogs.columns.source': 'Source',
  'runtimeLogs.columns.service': 'Service',
  'runtimeLogs.levels.groupAria': 'Log levels',
  'runtimeLogs.levels.label': 'Levels',
  'runtimeLogs.levels.clear': 'Clear',
  'runtimeLogs.mode.pause': 'Pause',
  'runtimeLogs.mode.live': 'Live',
  'runtimeLogs.mode.chooseIntervalAria': 'Choose interval',
  'runtimeLogs.interval.everySeconds': 'Every {{count}}s',
  'runtimeLogs.interval.everyMinutes': 'Every {{count}}m',
  'runtimeLogs.advancedOptions': 'Advanced options',
  'runtimeLogs.showTimestamps': 'Show timestamps',
  'runtimeLogs.empty.selectEnvironment': 'Select an environment to view logs',
  'runtimeLogs.empty.tooManyContainersTitle':
    'Too many containers ({{count}}) to stream live at once.',
  'runtimeLogs.empty.tooManyContainersHint':
    'Pick a single container above, or use the History tab to search across all of them.',

  // Historical runtime log viewer
  'runtimeHistoryLogs.range.15m': 'Last 15 min',
  'runtimeHistoryLogs.range.1h': 'Last 1 hour',
  'runtimeHistoryLogs.range.6h': 'Last 6 hours',
  'runtimeHistoryLogs.range.24h': 'Last 24 hours',
  'runtimeHistoryLogs.range.7d': 'Last 7 days',
  'runtimeHistoryLogs.range.30d': 'Last 30 days',
  'runtimeHistoryLogs.range.custom': 'Custom range',
  'runtimeHistoryLogs.sourceLocal': 'local',
  'runtimeHistoryLogs.gapInLogs': 'gap in logs',
  'runtimeHistoryLogs.filter.allEnvironments': 'All environments',
  'runtimeHistoryLogs.filter.allServices': 'All services',
  'runtimeHistoryLogs.filter.allContainers': 'All containers',
  'runtimeHistoryLogs.filter.allNodes': 'All nodes',
  'runtimeHistoryLogs.filter.allDeployments': 'All deployments',
  'runtimeHistoryLogs.search.disabledPlaceholder':
    'Search disabled for ranges over 24h',
  'runtimeHistoryLogs.search.placeholder': 'Search log messages...',
  'runtimeHistoryLogs.search.disabledTooltip':
    'Full-text search is limited to ranges of 24 hours or less. Narrow the time range to search inside log messages.',
  'runtimeHistoryLogs.context.inputAria': 'Surrounding context lines',
  'runtimeHistoryLogs.context.suffix': '± lines',
  'runtimeHistoryLogs.context.tooltip':
    'Show this many raw log lines before and after each match (grep -C). 0 disables it. Max {{max}}.',
  'runtimeHistoryLogs.columns.source': 'Source (container · node)',
  'runtimeHistoryLogs.error.loadFailed': 'Failed to load logs: {{message}}',
  'runtimeHistoryLogs.error.loadOlderFailed': 'Failed to load older logs',
  'runtimeHistoryLogs.results.showing.one': 'Showing {{count}} match',
  'runtimeHistoryLogs.results.showing.other': 'Showing {{count}} matches',
  'runtimeHistoryLogs.results.moreAvailable': 'more available',
  'runtimeHistoryLogs.results.partialTooltip':
    'The server stops each search after a time limit. The count is a lower bound; loading older logs continues from here.',
  'runtimeHistoryLogs.results.searchedBackTo':
    'searched back to {{target}} so far',
  'runtimeHistoryLogs.results.partOfRange': 'part of the range',
  'runtimeHistoryLogs.results.contextLines': '±{{count}} context lines',
  'runtimeHistoryLogs.empty.title': 'No logs found for the selected filters',
  'runtimeHistoryLogs.empty.hint':
    'Try adjusting the time range or clearing filters',
  'runtimeHistoryLogs.action.retryWithError': 'Retry — {{error}}',
  'runtimeHistoryLogs.action.loadOlder': 'Load older',
  'runtimeHistoryLogs.loading.newFilters':
    'Loading results for the new filters...',
  'runtimeHistoryLogs.loading.older': 'Loading older logs...',
  'runtimeHistoryLogs.paging.beginning': 'Beginning of logs in this time range',
  'runtimeHistoryLogs.paging.noOlderMatches': 'No older matches yet',
  'runtimeHistoryLogs.paging.noOlderMatchesWithTime':
    'No older matches yet (searched back to {{time}})',
  'runtimeHistoryLogs.stalled.title': 'No matches yet',
  'runtimeHistoryLogs.stalled.searchedBackTo':
    'Searched back to {{time}} before the search time limit.',
  'runtimeHistoryLogs.stalled.timeLimit':
    'The search stopped at its time limit before the start of this range.',
  'runtimeHistoryLogs.stalled.retry': 'Retry',
  'runtimeHistoryLogs.stalled.keepSearching': 'Keep searching',
} as const
