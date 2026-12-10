// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enChartsDeployNav } from '../en/chartsDeployNav'

export const zhCNChartsDeployNav = {
  // EnvironmentMetricsCard
  'envMetrics.containerReplaced': '{{name}}（已替换）',
  'envMetrics.networkSeriesIn': '{{label}} — 入站',
  'envMetrics.networkSeriesOut': '{{label}} — 出站',
  'envMetrics.noContainers': '此环境中尚未运行过任何容器',
  'envMetrics.notCollectedTitle': '尚未开始采集指标历史',
  'envMetrics.notCollectedDescription':
    '启用后，此视图将按时间展示该环境中每个容器（包括后续重新部署替换掉的历史容器）的 CPU、内存和网络使用情况，并支持按 1h/6h/24h/7d 筛选。',
  'envMetrics.enableMetricsCollection': '启用指标采集 →',
  'envMetrics.runningCount': '{{count}} 个运行中',
  'envMetrics.replacedToggleHide': '{{count}} 个已被早期重新部署替换 — 隐藏',
  'envMetrics.replacedToggleShow': '{{count}} 个已被早期重新部署替换 — 显示',
  'envMetrics.showingContainers': '· 当前显示 {{shown}} / {{total}} 个容器',
  'envMetrics.allDeployments': '全部部署',
  'envMetrics.deploymentOption': '部署 #{{id}}{{commit}}',
  'envMetrics.deploymentOptionCurrent': '部署 #{{id}}{{commit}} — 当前',
  'envMetrics.loadingMore': '加载中…',
  'envMetrics.loadMoreDeployments': '加载更多部署…',
  'envMetrics.replacedLimitOption': '最多 {{count}} 个已替换',
  'envMetrics.cpuUsage': 'CPU 使用率',
  'envMetrics.memoryUsage': '内存使用量',
  'envMetrics.networkIo': '网络 I/O',
  'envMetrics.noDataInRange': '此时间范围内暂无数据',

  // ThresholdLineChart
  'thresholdChart.notEnoughData': '数据不足，暂无法绘制图表',
  'thresholdChart.noSamples': '此时间范围内暂无采样数据。',
  'thresholdChart.onlyOneSample':
    '仅记录到 1 条采样数据——至少需要 2 条才能展示趋势。',
  'thresholdChart.partialSoFar': '截至目前，仍在统计中',

  // EntrypointCapabilityFix
  'deployFixes.capability.join': '{{list}} 和 {{item}}',
  'deployFixes.capability.securityNotLoaded': '容器安全配置尚未加载',
  'deployFixes.capability.toastAllowedRedeployed':
    '已允许 {{capabilities}}，并已使用相同源码启动新部署。',
  'deployFixes.capability.toastAllowed':
    '已允许 {{capabilities}}。请重新部署以使其生效。',
  'deployFixes.capability.toastRedeployFailed':
    '已允许 {{capabilities}}，但未能启动重新部署',
  'deployFixes.capability.redeployFallback': '请重新部署以使其生效。',
  'deployFixes.capability.toastAllowFailed': '无法允许 {{capabilities}}',
  'deployFixes.capability.tryAgain': '请重试。',
  'deployFixes.capability.notAllowedPrefix': '该入口点需要',
  'deployFixes.capability.notAllowedSuffix': '，但任何项目都不允许启用该能力。',
  'deployFixes.capability.stepAllowing': '正在为此项目允许 {{capabilities}}…',
  'deployFixes.capability.stepRedeploying': '正在使用相同源码启动新部署…',
  'deployFixes.capability.actionRedeploy': '重新部署',
  'deployFixes.capability.actionAllowAndRedeploy':
    '为此项目允许 {{capabilities}} 并重新部署',
  'deployFixes.capability.actionAllow': '为此项目允许 {{capabilities}}',
  'deployFixes.capability.needsPrefix': '镜像的入口点需要 Linux 能力',
  'deployFixes.capability.needsSuffixVerified':
    '，但系统默认会从所有容器中移除该能力。',
  'deployFixes.capability.needsSuffixUnverified':
    '（最有可能；系统无法读取该二进制文件），但系统默认会从所有容器中移除该能力。',
  'deployFixes.capability.askAdminPrefix':
    '请联系管理员允许 {{capabilities}}，前往',
  'deployFixes.capability.containerSecurityLink': '容器安全',
  'deployFixes.capability.orChangeImage': '进行设置，或修改镜像：{{imageFix}}',
  'deployFixes.capability.checkErrorPrefix':
    '无法检查您是否有权限修改此项。请允许 {{capabilities}}，前往',
  'deployFixes.capability.checkErrorSuffix':
    '并重新部署，或修改镜像：{{imageFix}}',
  'deployFixes.capability.alreadyAllowedNote':
    '此项目现已允许 {{capabilities}}；下次部署时将生效。',
  'deployFixes.capability.dialogTitleRedeploy':
    '允许 {{capabilities}} 并重新部署？',
  'deployFixes.capability.dialogTitleAllow': '允许 {{capabilities}}？',
  'deployFixes.capability.dialogDescription':
    '从本次部署起，系统在移除所有 Linux 能力后会为此项目的每个容器保留 {{capabilities}}。其余所有能力仍保持移除，且 no-new-privileges 保持启用。',
  'deployFixes.capability.tradeOffLabel': '安全权衡：',
  'deployFixes.capability.tradeOffBody':
    '容器内的进程可在其自身的网络命名空间中监听 1024 以下的端口，但无法获取其他能力或访问宿主机。',
  'deployFixes.capability.keepHardeningLabel': '保持完整安全加固的替代方案：',
  'deployFixes.capability.redeploySameSourceNote':
    '随后系统将使用与本次部署相同的源码重新部署。',
  'deployFixes.capability.acknowledgeLabel':
    '我理解这会降低此项目的容器安全加固级别。',
  'deployFixes.capability.cancel': '取消',

  // RetainedFailedContainers
  'deployFixes.retained.loadErrorTitle': '无法加载保留的失败部署容器',
  'deployFixes.retained.loadErrorDescription':
    '部署已失败，但无法获取用于诊断的容器状态。',
  'deployFixes.retained.retry': '重试',
  'deployFixes.retained.title': '已保留用于排障的失败部署容器',
  'deployFixes.retained.description':
    '这些容器不会接收公网流量。您可以在重新部署前查看其实时日志；下一次部署成功或删除服务时会自动清理这些容器。',
  'deployFixes.retained.serviceLabel': '服务：{{name}}',
  'deployFixes.retained.hideLogs': '隐藏日志',
  'deployFixes.retained.showLogs': '查看日志',
  'deployFixes.retained.openFullLogsAria': '打开 {{name}} 的完整日志',
  'deployFixes.retained.openFullLogsTitle': '打开完整日志视图',
  'deployFixes.retained.liveLogsAria': '{{name}} 的实时日志',

  // ComposeCheckAction
  'deployFixes.compose.errorTitle': '运行 Compose 检查失败',
  'deployFixes.compose.title': 'Compose 配置',
  'deployFixes.compose.descriptionPrefix':
    '在不执行部署的情况下，使用当前覆写配置、安全策略和环境变量检查此版本。将展示完整的',
  'deployFixes.compose.descriptionSuffix': '命令及其输出。',
  'deployFixes.compose.runButton': '运行 Compose 检查',
  'deployFixes.compose.dialogTitle': 'Compose 检查',
  'deployFixes.compose.dialogDescription':
    '部署 #{{id}}。环境变量值不会被展示。',

  // RootUserBadge
  'deployFixes.rootUser.badgeAria': '以 root 运行：如何改为非 root 用户运行',
  'deployFixes.rootUser.badge': '以 root 运行',
  'deployFixes.rootUser.popoverTitle': '此镜像以 root（uid 0）运行',
  'deployFixes.rootUser.declaredUser':
    '其 Dockerfile 设置了 USER {{user}}，对应 uid 0。',
  'deployFixes.rootUser.noUserDeclared':
    '其 Dockerfile 未设置 USER，因此默认以 root 运行。',
  'deployFixes.rootUser.addNonRootHint':
    '请在 Dockerfile 中添加非 root 用户并重新部署。',
  'deployFixes.rootUser.copySnippet': '复制非 root USER 配置片段',
  'deployFixes.rootUser.docsLink': '如何以非 root 用户运行',

  // RollbackToLastSuccessful
  'deployFixes.rollback.button': '回滚到 #{{id}}（上次成功部署）',

  // Navigation shared components & hooks
  'navShared.more': '更多',
  'navShared.moreAria': '更多{{label}}',
  'navShared.add': '添加',
  'navShared.addViewAria': '添加视图',
  'navShared.notSetUpYet': '尚未配置',
  'navShared.domains': '域名',
  'navShared.serviceViewsAria': '{{slug}} 视图',
  'navShared.addHosting': '添加托管',
  'navShared.showAllViews': '显示全部视图',
  'navShared.showAllViewsAria': '{{title}}。显示全部视图',
  'navShared.serviceViewMissing.analytics': '尚未收到任何页面访问数据。',
  'navShared.groupAreaServicesMetric': '{{using}} / {{asked}} 个服务',
  'navShared.state.healthy': '健康',
  'navShared.state.unhealthy': '异常',
  'navShared.state.degraded': '降级',
  'navShared.state.down': '不可用',
  'navShared.state.notDeployed': '未部署',
  'navShared.state.running': '运行中',
  'navShared.state.failed': '失败',
  'navShared.state.starting': '启动中',
  'navShared.state.stopped': '已停止',
  'navShared.state.active': '已生效',
  'navShared.state.renewalFailed': '续期失败',
  'navShared.state.pending': '待处理',
  'navShared.state.conflict': '冲突',
  'navShared.state.draining': '排空中',
  'navShared.state.drained': '已排空',
  'navShared.state.offline': '离线',
  'navShared.state.counted': '{{count}} 项{{label}}',
} as const satisfies Record<keyof typeof enChartsDeployNav, string>
