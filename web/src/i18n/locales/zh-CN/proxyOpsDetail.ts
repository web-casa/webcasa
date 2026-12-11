// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enProxyOpsDetail } from '../en/proxyOpsDetail'

export const zhCNProxyOpsDetail = {
  // Shared DateTimeRange control
  'dateTimeRange.custom': '自定义',
  'dateTimeRange.allTime': '全部时间',
  'dateTimeRange.groupAria': '日期与时间范围',
  'dateTimeRange.selectedRange': '已选范围：{{summary}}',
  'dateTimeRange.customAria': '自定义时间范围',
  'dateTimeRange.presetOnlyTitle': '该数据源仅支持预设时间范围',
  'dateTimeRange.title': '自定义时间范围',
  'dateTimeRange.subtitle': '{{timezone}} · 最多 {{maxDays}} 天',
  'dateTimeRange.startLabel': '开始日期与时间',
  'dateTimeRange.endLabel': '结束日期与时间',
  'dateTimeRange.cancel': '取消',
  'dateTimeRange.apply': '应用范围',
  'dateTimeRange.error.invalidStart':
    '请在你的时区内输入有效的开始日期与时间。',
  'dateTimeRange.error.invalidEnd': '请在你的时区内输入有效的结束日期与时间。',
  'dateTimeRange.error.endBeforeStart': '结束时间必须晚于开始时间。',
  'dateTimeRange.error.maxDays': '请选择不超过 {{maxDays}} 天的时间范围。',

  // Shared RefreshButton control
  'refreshControl.label': '刷新',
  'refreshControl.failedTitle': '刷新失败',
  'refreshControl.failedFallback': '服务器未响应，请检查网络连接后重试。',
  'refreshControl.updatedJustNow': '刚刚更新',
  'refreshControl.updatedMinutesAgo': '{{count}} 分钟前更新',
  'refreshControl.updatedHoursAgo': '{{count}} 小时前更新',
  'refreshControl.updatedDaysAgo': '{{count}} 天前更新',

  // Node scope selector & reporting notices
  'nodeScope.controlPlane': '控制平面',
  'nodeScope.allNodes': '全部节点',
  'nodeScope.selectAria': '节点',
  'nodeScope.subjectAll': '所有节点',
  'nodeScope.subjectControlPlane': '控制平面',
  'nodeScope.nodeFallback': '节点 {{id}}',
  'nodeScope.reporting.tooOldTitle': 'Agent 版本过旧，无法上报指标',
  'nodeScope.reporting.tooOldDetail':
    '{{name}} 上的 Agent 版本早于工作节点指标支持。升级后，其代理与主机指标将在一个采集周期内显示在此处。',
  'nodeScope.reporting.noMetricsTitle': '未收到来自 {{name}} 的指标',
  'nodeScope.reporting.noMetricsFallbackDetail':
    '控制平面无法读取该节点的指标。',
  'nodeScope.reporting.clusterTooOldOne':
    '{{names}}：Agent 版本过旧，无法上报指标——请升级以纳入统计。',
  'nodeScope.reporting.clusterTooOldOther':
    '{{names}}：Agent 版本过旧，无法上报指标——请升级以纳入统计。',
  'nodeScope.reporting.clusterNotReporting': '{{names}}：当前未上报指标。',
  'nodeScope.reporting.clusterExcludedTitle':
    '有 {{excluded}} / {{total}} 个节点未纳入统计',
  'nodeScope.accessDenied.resource': '节点指标',
  'nodeScope.accessDenied.title': '无访问权限',
  'nodeScope.accessDenied.detail':
    '读取节点指标需要 settings:read 权限，你的角色未包含此权限。',

  // Proxy metrics page
  'proxyMetrics.title': '代理',
  'proxyMetrics.description': 'Web.Casa 代理的热路径流量与延迟指标',
  'proxyMetrics.windowTooWide':
    '自定义时间范围超过了 {{maxDays}} 天上限。请缩小时间窗口，或按每次 {{maxDays}} 天分段查询更早的数据。',
  'proxyMetrics.windowTooWideFiltered':
    '自定义时间范围超过了单个服务的 {{maxDays}} 天上限。请缩小时间窗口，或按每次 {{maxDays}} 天分段查询更早的数据。',
  'proxyMetrics.empty.nodeMetrics':
    '暂无代理指标——有流量后约一分钟内会显示数据',
  'proxyMetrics.empty.filteredLogs': '当前时间范围内所选条件无代理日志',
  'proxyMetrics.error.metricsUnavailable': '该服务器未启用指标采集。',
  'proxyMetrics.error.loadNodeMetrics': '加载代理指标失败',
  'proxyMetrics.error.loadLogStats': '加载代理日志统计失败',
  'proxyMetrics.series.total': '总计',
  'proxyMetrics.series.service': '服务',
  'proxyMetrics.series.console': '控制台',
  'proxyMetrics.series.other': '其他',
  'proxyMetrics.series.errorRate': '错误率',
  'proxyMetrics.series.totalAvg': '总平均',
  'proxyMetrics.series.backendAvg': '后端平均',
  'proxyMetrics.series.proxyAvg': '代理平均',
  'proxyMetrics.series.sessionsClosed': '关闭会话数',
  'proxyMetrics.series.meanLifetime': '平均存活时长',
  'proxyMetrics.series.systemWide': '系统级',
  'proxyMetrics.series.thisProcess': '当前进程',
  'proxyMetrics.series.requests': '请求数',
  'proxyMetrics.series.errors': '错误数',
  'proxyMetrics.series.avg': '平均值',
  'proxyMetrics.series.requestBytes': '请求字节数',
  'proxyMetrics.series.responseBytes': '响应字节数',
  'proxyMetrics.panels.statusClass.title': '按状态码分类的请求数',
  'proxyMetrics.panels.statusClass.description':
    '按响应状态码类别统计的每个时间桶请求数。时间桶宽度随所选范围增大，因此更长的时间范围会显示更大的计数',
  'proxyMetrics.panels.destination.title': '按目标去向分类的请求数',
  'proxyMetrics.panels.destination.description':
    '按目标去向统计的每个时间桶请求数：服务路由、控制台回退，或由代理自身处理的请求',
  'proxyMetrics.panels.errorRate.title': '错误率',
  'proxyMetrics.panels.errorRate.description': '返回 5xx 状态码的请求占比',
  'proxyMetrics.panels.latencyPercentiles.title': '延迟分位数',
  'proxyMetrics.panels.latencyPercentiles.description':
    '请求耗时 p50 / p95 / p99',
  'proxyMetrics.panels.backendLatency.title': '后端延迟分位数',
  'proxyMetrics.panels.backendLatency.description':
    '上游耗时 p50 / p95 / p99（仅含代理请求：连接 + 处理 + TTFB）。包含 WebSocket/SSE 会话，其首响应头耗时属于真实后端延迟，尽管总连接时长不是',
  'proxyMetrics.panels.latencyBreakdown.title': '延迟构成',
  'proxyMetrics.panels.latencyBreakdown.description':
    '每个时间区间内的平均请求耗时，拆分为后端耗时与代理自身开销（拆分统计仅含代理请求）。不含 WebSocket/SSE 会话，其持续时间为连接生命周期而非延迟——详见下方流式会话面板',
  'proxyMetrics.panels.proxyOverhead.title': '代理自身开销分位数',
  'proxyMetrics.panels.proxyOverhead.description':
    '代理自身处理耗时 p50 / p95 / p99。可结合上方平均值一起分析：若平均值波动而分位数保持平稳，通常是少量异常慢请求，而非全局延迟退化',
  'proxyMetrics.panels.streamingSessions.title': '流式会话',
  'proxyMetrics.panels.streamingSessions.description':
    '在每个时间桶内关闭的 WebSocket 隧道与 SSE 流。这类连接会按预期保持打开（WebSocket 空闲最长 1 小时），因此这里的波动属于正常现象，并非代理延迟',
  'proxyMetrics.panels.streamingLifetime.title': '流式会话存活时长',
  'proxyMetrics.panels.streamingLifetime.description':
    'WebSocket/SSE 会话从建立到关闭的平均保持时长',
  'proxyMetrics.panels.fdInUse.title': '文件描述符使用率',
  'proxyMetrics.panels.fdInUse.description':
    '衡量主机距离耗尽文件描述符（即耗尽套接字）的接近程度。系统级依据 /proc/sys/fs/file-nr 计算；进程级依据控制平面 webcasa 进程自身的 RLIMIT_NOFILE 计算',
  'proxyMetrics.panels.fdOpen.title': '已打开文件描述符数',
  'proxyMetrics.panels.fdOpen.description':
    '用于容量规划的绝对计数。进程打开数始终上报；仅当 RLIMIT_NOFILE 为有限值时才会计算进程占比',
  'proxyMetrics.filtered.requests.title': '请求数',
  'proxyMetrics.filtered.requests.description':
    '来自代理日志的每个时间区间请求数与错误数（状态码 ≥ 400）',
  'proxyMetrics.filtered.errorRate.description':
    '每个时间区间内错误请求（状态码 ≥ 400）占总请求的比例',
  'proxyMetrics.filtered.latencyPercentiles.description':
    '来自代理日志的请求耗时 p50 / p95 / p99',
  'proxyMetrics.filtered.avgDuration.title': '平均耗时',
  'proxyMetrics.filtered.avgDuration.description':
    '来自代理日志的每个时间区间平均响应时间',
  'proxyMetrics.filtered.bandwidth.title': '带宽',
  'proxyMetrics.filtered.bandwidth.description':
    '每个时间区间的请求与响应字节数',
  'proxyMetrics.stats.requestsPerSec': '每秒请求数',
  'proxyMetrics.stats.totalRequests': '总请求数',
  'proxyMetrics.stats.errorRate': '错误率',
  'proxyMetrics.stats.clientAndServerErrorRate': '4xx+5xx 错误率',
  'proxyMetrics.stats.p95Latency': 'p95 延迟',
  'proxyMetrics.stats.destSplit':
    '{{service}}% 服务 · {{console}}% 控制台 · {{other}}% 其他',
  'proxyMetrics.filter.serviceAria': '按服务筛选',
  'proxyMetrics.filter.allEnvironments': '全部环境',
  'proxyMetrics.traffic.title': '按服务统计的流量',
  'proxyMetrics.traffic.description':
    '所选时间窗口内来自代理日志的各服务请求统计',
  'proxyMetrics.traffic.loadError': '加载服务流量失败',
  'proxyMetrics.traffic.empty': '暂无服务',
  'proxyMetrics.traffic.columns.service': '服务',
  'proxyMetrics.traffic.columns.requests': '请求数',
  'proxyMetrics.traffic.columns.errors': '错误数',
  'proxyMetrics.traffic.columns.errorRate': '错误率',
  'proxyMetrics.traffic.columns.avgLatency': '平均延迟',
  'proxyMetrics.traffic.columns.status': '状态',
  'proxyMetrics.traffic.status.healthy': '健康',
  'proxyMetrics.traffic.status.degraded': '降级',
  'proxyMetrics.traffic.status.down': '不可用',
  'proxyMetrics.traffic.status.unknown': '未知',
  'proxyMetrics.traffic.previous': '上一页',
  'proxyMetrics.traffic.next': '下一页',
  'proxyMetrics.traffic.pageOf': '第 {{page}} / {{totalPages}} 页',
  'proxyMetrics.fdSection.title': '套接字与文件描述符',
  'proxyMetrics.fdSection.descriptionPrefix':
    '套接字本质上是文件描述符，描述符耗尽会导致代理停止接受新连接。仅在 Linux 主机上采集。Web.Casa 会对此自动告警——',
  'proxyMetrics.fdSection.linkText': '在监控设置中调整阈值',
  'proxyMetrics.fdSection.descriptionSuffix': '。',
  'proxyMetrics.fdSection.empty':
    '当前时间窗口内暂无文件描述符采样。该指标读取自 /proc，仅在 Web.Casa 运行于 Linux 时采集。',

  // Proxy log detail page & component
  'proxyLogDetail.breadcrumbRoot': '代理日志',
  'proxyLogDetail.breadcrumbItem': '日志 {{id}}',
  'proxyLogDetail.pageTitle': '代理日志 {{id}}',
  'proxyLogDetail.invalidIdTitle': '无效的日志 ID',
  'proxyLogDetail.invalidIdDescription': '请提供有效的日志 ID',
  'proxyLogDetail.backToLogs': '返回代理日志',
  'proxyLogDetail.title': '代理日志详情',
  'proxyLogDetail.subtitle': '代理请求 {{id}} 的详细信息',
  'proxyLogDetail.resourceName': '代理日志',
  'proxyLogDetail.notFoundTitle': '未找到代理日志',
  'proxyLogDetail.notFoundDescription': '你要查找的代理日志不存在或已被删除。',
  'proxyLogDetail.routingStatus.routed': '已路由',
  'proxyLogDetail.routingStatus.failed': '失败',
  'proxyLogDetail.routingStatus.notFound': '未找到',
  'proxyLogDetail.overview.title': '请求概览',
  'proxyLogDetail.overview.requestId': '请求 ID：{{id}}',
  'proxyLogDetail.overview.timestamp': '时间戳',
  'proxyLogDetail.overview.responseTime': '响应时间',
  'proxyLogDetail.overview.method': '请求方法',
  'proxyLogDetail.overview.requestSource': '请求来源',
  'proxyLogDetail.overview.url': '请求 URL',
  'proxyLogDetail.overview.referrer': '来源页 (Referrer)',
  'proxyLogDetail.routing.title': '路由信息',
  'proxyLogDetail.routing.serviceId': '服务 ID',
  'proxyLogDetail.routing.environmentId': '环境 ID',
  'proxyLogDetail.routing.deploymentId': '部署 ID',
  'proxyLogDetail.routing.containerId': '容器 ID',
  'proxyLogDetail.routing.upstreamHost': '上游主机',
  'proxyLogDetail.routing.cacheStatus': '缓存状态',
  'proxyLogDetail.routing.systemRequest': '系统请求',
  'proxyLogDetail.performance.title': '大小与性能',
  'proxyLogDetail.performance.requestSize': '请求大小',
  'proxyLogDetail.performance.responseSize': '响应大小',
  'proxyLogDetail.client.title': '客户端信息',
  'proxyLogDetail.client.ipAddress': 'IP 地址',
  'proxyLogDetail.client.geolocationAvailable': '包含地理位置信息',
  'proxyLogDetail.client.device': '设备',
  'proxyLogDetail.client.operatingSystem': '操作系统',
  'proxyLogDetail.client.browser': '浏览器',
  'proxyLogDetail.client.botDetection': '机器人检测',
  'proxyLogDetail.client.detectedAsBot': '已识别为机器人',
  'proxyLogDetail.client.userAgent': 'User Agent',
  'proxyLogDetail.device.mobile': '移动设备',
  'proxyLogDetail.device.tablet': '平板设备',
  'proxyLogDetail.device.desktop': '桌面设备',
  'proxyLogDetail.headers.title': '请求与响应头',
  'proxyLogDetail.headers.redactionNotice':
    '敏感凭据请求头（Cookie、Authorization、API 密钥）会在存储前自动脱敏，绝不会写入磁盘。',
  'proxyLogDetail.headers.requestHeaders': '请求头',
  'proxyLogDetail.headers.responseHeaders': '响应头',
  'proxyLogDetail.headers.notCaptured': '该请求未采集此项。',
  'proxyLogDetail.error.title': '错误详情',

  // IP geolocation detail page
  'ipGeoDetail.breadcrumb': 'IP 地理位置',
  'ipGeoDetail.pageTitle': 'IP 地理位置',
  'ipGeoDetail.pageTitleWithIp': 'IP 地理位置 - {{ip}}',
  'ipGeoDetail.unavailableTitle': 'IP 地理位置查询不可用',
  'ipGeoDetail.unavailableDescription': '当前构建未启用地理位置查询。',
  'ipGeoDetail.unavailableDescriptionWithIp':
    '当前构建未启用地理位置查询（{{ip}}）。',
} as const satisfies Record<keyof typeof enProxyOpsDetail, string>
