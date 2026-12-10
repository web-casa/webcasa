// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enRuntimeLogs } from '../en/runtimeLogs'

export const zhCNRuntimeLogs = {
  // Stream status & empty pane messages
  'runtimeLogStatus.noContainers': '当前环境中没有正在运行的容器。',
  'runtimeLogStatus.noMatchingLevels': '没有符合所选级别的日志行。',
  'runtimeLogStatus.paused': '已暂停。切换到「实时」以流式查看日志。',
  'runtimeLogStatus.intervalEmpty': '当前时间窗口内暂无日志行。',
  'runtimeLogStatus.waitingAllContainers': '已连接，正在等待这些容器输出日志。',
  'runtimeLogStatus.waitingSingleContainer': '已连接，正在等待该容器输出日志。',

  // Advanced filter bar
  'runtimeLogFilter.dateRange': '日期范围',
  'runtimeLogFilter.tailLines': '拉取行数',
  'runtimeLogFilter.numberOfLines': '选择行数',
  'runtimeLogFilter.lastLines': '最近 {{count}} 行',

  // Live runtime log viewer
  'runtimeLogs.status.connecting': '正在连接日志流…',
  'runtimeLogs.status.reconnecting':
    '连接已断开，正在尝试重新连接…（第 {{attempt}}/{{max}} 次尝试）',
  'runtimeLogs.status.ended': '日志流已结束，暂无新日志到达。',
  'runtimeLogs.status.partialSourcesFailed':
    '未能显示来自 {{sources}} 的日志：无法连接。其他容器仍在正常输出。',
  'runtimeLogs.status.pausedClosed': '已暂停 · 日志流已关闭',
  'runtimeLogs.status.containersCount': '{{count}} 个容器',
  'runtimeLogs.status.linesCount': '{{count}} 行',
  'runtimeLogs.status.lps': '约 {{count}} 行/秒',
  'runtimeLogs.status.sampled': '已采样',
  'runtimeLogs.status.nextRefreshIn': '{{seconds}} 秒后刷新',
  'runtimeLogs.status.refreshing': '正在刷新…',
  'runtimeLogs.status.bufferedCount': '+{{count}} 行已缓冲',
  'runtimeLogs.status.droppedCount': '已丢弃 {{count}} 行',
  'runtimeLogs.action.reconnect': '重新连接',
  'runtimeLogs.action.retryConnection': '重试连接',
  'runtimeLogs.action.refreshNow': '立即刷新',
  'runtimeLogs.error.connectionFailed': '连接失败',
  'runtimeLogs.error.connectionFailedAttempts': '多次重试后连接仍失败',
  'runtimeLogs.error.establishFailed': '无法建立连接',
  'runtimeLogs.error.allStreamsFailed': '无法连接到日志流',
  'runtimeLogs.error.permanentFailed': '连接已永久失败',
  'runtimeLogs.error.withDetail': '{{message}}：{{detail}}',
  'runtimeLogs.selectEnvironment': '选择环境',
  'runtimeLogs.selectContainer': '选择容器',
  'runtimeLogs.allContainers': '全部容器',
  'runtimeLogs.allContainersLiveCount': '{{count}} 个实时',
  'runtimeLogs.allContainersInterleaved': '{{count}} 个容器 · 按时间交错合并',
  'runtimeLogs.searchPlaceholder': '搜索日志…',
  'runtimeLogs.columns.toggleAria': '切换显示列',
  'runtimeLogs.columns.button': '列',
  'runtimeLogs.columns.label': '显示列',
  'runtimeLogs.columns.timestamp': '时间戳',
  'runtimeLogs.columns.level': '级别',
  'runtimeLogs.columns.source': '来源',
  'runtimeLogs.columns.service': '服务',
  'runtimeLogs.levels.groupAria': '日志级别',
  'runtimeLogs.levels.label': '级别',
  'runtimeLogs.levels.clear': '清除',
  'runtimeLogs.mode.pause': '暂停',
  'runtimeLogs.mode.live': '实时',
  'runtimeLogs.mode.chooseIntervalAria': '选择刷新间隔',
  'runtimeLogs.interval.everySeconds': '每 {{count}} 秒',
  'runtimeLogs.interval.everyMinutes': '每 {{count}} 分钟',
  'runtimeLogs.advancedOptions': '高级选项',
  'runtimeLogs.showTimestamps': '显示时间戳',
  'runtimeLogs.empty.selectEnvironment': '请选择一个环境以查看日志',
  'runtimeLogs.empty.tooManyContainersTitle':
    '容器数量过多（{{count}} 个），无法同时实时拉取。',
  'runtimeLogs.empty.tooManyContainersHint':
    '请在上方选择单个容器，或切换到「历史」标签页跨全部容器检索。',

  // Historical runtime log viewer
  'runtimeHistoryLogs.range.15m': '最近 15 分钟',
  'runtimeHistoryLogs.range.1h': '最近 1 小时',
  'runtimeHistoryLogs.range.6h': '最近 6 小时',
  'runtimeHistoryLogs.range.24h': '最近 24 小时',
  'runtimeHistoryLogs.range.7d': '最近 7 天',
  'runtimeHistoryLogs.range.30d': '最近 30 天',
  'runtimeHistoryLogs.range.custom': '自定义范围',
  'runtimeHistoryLogs.sourceLocal': '本地',
  'runtimeHistoryLogs.gapInLogs': '日志间隔',
  'runtimeHistoryLogs.filter.allEnvironments': '全部环境',
  'runtimeHistoryLogs.filter.allServices': '全部服务',
  'runtimeHistoryLogs.filter.allContainers': '全部容器',
  'runtimeHistoryLogs.filter.allNodes': '全部节点',
  'runtimeHistoryLogs.filter.allDeployments': '全部部署',
  'runtimeHistoryLogs.search.disabledPlaceholder':
    '超过 24 小时范围时不支持全文搜索',
  'runtimeHistoryLogs.search.placeholder': '搜索日志内容…',
  'runtimeHistoryLogs.search.disabledTooltip':
    '全文搜索仅支持 24 小时以内的时间范围。请缩小时间范围后再搜索日志内容。',
  'runtimeHistoryLogs.context.inputAria': '上下文行数',
  'runtimeHistoryLogs.context.suffix': '± 行',
  'runtimeHistoryLogs.context.tooltip':
    '在每条匹配结果前后显示指定数量的原始日志行（类似 grep -C）。设为 0 表示关闭，最大 {{max}} 行。',
  'runtimeHistoryLogs.columns.source': '来源（容器 · 节点）',
  'runtimeHistoryLogs.error.loadFailed': '加载日志失败：{{message}}',
  'runtimeHistoryLogs.error.loadOlderFailed': '加载更早日志失败',
  'runtimeHistoryLogs.results.showing.one': '显示 {{count}} 条匹配',
  'runtimeHistoryLogs.results.showing.other': '显示 {{count}} 条匹配',
  'runtimeHistoryLogs.results.moreAvailable': '还有更多',
  'runtimeHistoryLogs.results.partialTooltip':
    '服务端会在单次检索超时后暂停。当前计数为下限；继续加载更早日志将从此处接着检索。',
  'runtimeHistoryLogs.results.searchedBackTo': '目前已回溯至 {{target}}',
  'runtimeHistoryLogs.results.partOfRange': '部分时间范围',
  'runtimeHistoryLogs.results.contextLines': '±{{count}} 行上下文',
  'runtimeHistoryLogs.empty.title': '未找到符合当前筛选条件的日志',
  'runtimeHistoryLogs.empty.hint': '请尝试调整时间范围或清除筛选条件',
  'runtimeHistoryLogs.action.retryWithError': '重试 — {{error}}',
  'runtimeHistoryLogs.action.loadOlder': '加载更早日志',
  'runtimeHistoryLogs.loading.newFilters': '正在按新筛选条件加载结果…',
  'runtimeHistoryLogs.loading.older': '正在加载更早的日志…',
  'runtimeHistoryLogs.paging.beginning': '已到达该时间范围的日志起点',
  'runtimeHistoryLogs.paging.noOlderMatches': '暂未找到更早的匹配日志',
  'runtimeHistoryLogs.paging.noOlderMatchesWithTime':
    '暂未找到更早的匹配日志（已回溯至 {{time}}）',
  'runtimeHistoryLogs.stalled.title': '暂未找到匹配日志',
  'runtimeHistoryLogs.stalled.searchedBackTo':
    '在达到检索时限前已回溯至 {{time}}。',
  'runtimeHistoryLogs.stalled.timeLimit':
    '检索在到达所选时间范围起点前已触发时限并停止。',
  'runtimeHistoryLogs.stalled.retry': '重试',
  'runtimeHistoryLogs.stalled.keepSearching': '继续向更早检索',
} as const satisfies Record<keyof typeof enRuntimeLogs, string>
