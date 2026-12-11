// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enNodesWorkloads } from '../en/nodesWorkloads'

export const zhCNNodesWorkloads = {
  // node-sandboxes-state.ts & NodeSandboxesPanel.tsx
  'nodesWorkloads.sandboxes.featureLabel': '沙箱',
  'nodesWorkloads.sandboxes.adminOnly':
    '只有管理员可以查看节点上的沙箱，因为其中包含所有用户的沙箱。',
  'nodesWorkloads.sandboxes.loadingAriaLabel': '正在加载此节点上的沙箱',
  'nodesWorkloads.sandboxes.paginationAriaLabel': '此节点上的沙箱',
  'nodesWorkloads.sandboxes.loadError': '无法加载此节点上的沙箱：{{message}}',
  'nodesWorkloads.sandboxes.refreshError': '无法刷新此列表：{{message}}',
  'nodesWorkloads.sandboxes.controlPlaneNoWorkloads':
    '该控制平面不运行工作负载，因此沙箱不会在此运行，而是运行在工作节点上。',
  'nodesWorkloads.sandboxes.nodeAccepts': '此节点接受新的沙箱。',
  'nodesWorkloads.sandboxes.nodeRejects':
    '此节点不接受新的沙箱：{{reason}}。现有沙箱将继续运行。',
  'nodesWorkloads.sandboxes.notEligibleFallback': '不符合调度条件',
  'nodesWorkloads.sandboxes.workerNodesLink': '工作节点',
  'nodesWorkloads.sandboxes.placementSettingsLink': '沙箱调度设置',
  'nodesWorkloads.sandboxes.destroyAll': '全部销毁',
  'nodesWorkloads.sandboxes.emptyControlPlaneTitle':
    '此控制平面上没有运行中的沙箱。',
  'nodesWorkloads.sandboxes.emptyControlPlaneHintBefore':
    '新创建的沙箱将被调度到工作节点上：',
  'nodesWorkloads.sandboxes.emptyControlPlaneHintAfter':
    '。每个工作节点的详情页会列出运行在其上的沙箱。',
  'nodesWorkloads.sandboxes.emptyNodeTitle': '此节点上暂无沙箱。',
  'nodesWorkloads.sandboxes.emptyNodeHint': '使用以下命令在此节点创建沙箱：',
  'nodesWorkloads.sandboxes.table.sandbox': '沙箱',
  'nodesWorkloads.sandboxes.table.status': '状态',
  'nodesWorkloads.sandboxes.table.kind': '类型',
  'nodesWorkloads.sandboxes.table.owner': '所有者',
  'nodesWorkloads.sandboxes.table.image': '镜像',
  'nodesWorkloads.sandboxes.table.created': '创建时间',
  'nodesWorkloads.sandboxes.mobileMeta': '{{kind}} · 创建于 {{createdAgo}}',
  'nodesWorkloads.sandboxes.platformDefaultImage': '平台默认镜像',
  'nodesWorkloads.sandboxes.kind.workspace': '工作区',
  'nodesWorkloads.sandboxes.kind.ephemeral': '临时',
  'nodesWorkloads.sandboxes.status.running': '运行中',
  'nodesWorkloads.sandboxes.status.stopped': '已停止',
  'nodesWorkloads.sandboxes.status.suspended': '已挂起',
  'nodesWorkloads.sandboxes.status.creating': '创建中',
  'nodesWorkloads.sandboxes.status.starting': '启动中',
  'nodesWorkloads.sandboxes.status.stopping': '停止中',
  'nodesWorkloads.sandboxes.status.pending': '等待中',
  'nodesWorkloads.sandboxes.status.failed': '失败',
  'nodesWorkloads.sandboxes.status.error': '错误',
  'nodesWorkloads.sandboxes.status.paused': '已暂停',
  'nodesWorkloads.sandboxes.status.expired': '已过期',
  'nodesWorkloads.sandboxes.status.destroyed': '已销毁',
  'nodesWorkloads.sandboxes.ownerUser': '用户 {{id}}',
  'nodesWorkloads.sandboxes.ownerSystem': '系统',
  'nodesWorkloads.sandboxes.confirmEvict.title':
    '确认销毁 {{nodeName}} 上的全部 {{count}} 个沙箱？',
  'nodesWorkloads.sandboxes.confirmEvict.description':
    '此操作将销毁该节点上的所有沙箱，包括其他用户的沙箱及其文件。即使节点已永久离线也可执行，以便后续移除该节点。此操作不可撤销。',
  'nodesWorkloads.sandboxes.evict.notEnabled': '此构建未启用沙箱功能。',
  'nodesWorkloads.sandboxes.toast.evictUnconfirmedTitle':
    '已销毁 {{nodeName}} 上的 {{destroyedCount}} 个沙箱，但节点未确认移除 {{unconfirmedCount}} 个容器',
  'nodesWorkloads.sandboxes.toast.evictUnconfirmedDescription':
    '这些容器可能仍在节点上运行。「沙箱」标签页已列出它们及对应的清理命令。',
  'nodesWorkloads.sandboxes.toast.evictSuccess':
    '已销毁 {{nodeName}} 上的 {{count}} 个沙箱',
  'nodesWorkloads.sandboxes.toast.evictInProgressTitle':
    '{{nodeName}} 上的沙箱正在销毁中',
  'nodesWorkloads.sandboxes.toast.evictInProgressDescription':
    '该节点已有另一项驱逐任务正在执行。列表将随进度自动刷新。',
  'nodesWorkloads.sandboxes.toast.evictPartialFailedCount':
    '无法销毁 {{nodeName}} 上的 {{count}} 个沙箱',
  'nodesWorkloads.sandboxes.toast.evictPartialFailedGeneric':
    '{{nodeName}} 上有部分沙箱无法销毁',
  'nodesWorkloads.sandboxes.toast.evictPartialDescription':
    '「沙箱」标签页已列出已销毁与剩余项。请再次点击「全部销毁」以重试。',
  'nodesWorkloads.sandboxes.toast.evictFailedTitle': '无法销毁此节点上的沙箱',
  'nodesWorkloads.sandboxes.toast.evictFailedDescription': '请稍后重试。',
  'nodesWorkloads.sandboxes.evictionReport.partialSomeDestroyed':
    '已销毁 {{count}} 个沙箱，但未能全部销毁。请再次点击「全部销毁」以重试剩余项。',
  'nodesWorkloads.sandboxes.evictionReport.partialNoneDestroyed':
    '无法销毁此节点上的全部沙箱。请再次点击「全部销毁」以重试剩余项。',
  'nodesWorkloads.sandboxes.evictionReport.failedHeading':
    '无法销毁以下 {{count}} 个沙箱：',
  'nodesWorkloads.sandboxes.evictionReport.unconfirmedDescription':
    '节点未确认已移除 {{count}} 个已销毁沙箱对应的容器。它们可能仍在节点上运行，且 Web.Casa 不再对其进行追踪。如果节点恢复上线，请在节点上执行以下命令将其清理；如果节点已永久下线，请直接移除该节点。',
  'nodesWorkloads.sandboxes.evictionReport.copyCleanupCommand':
    '复制移除 {{sandboxId}} 的清理命令',
  'nodesWorkloads.sandboxes.evictionReport.destroyedLabel': '已销毁：',
  'nodesWorkloads.sandboxes.evictionReport.dismiss': '关闭',
  'nodesWorkloads.sandboxes.error.workerNodeRequired':
    '该控制平面不运行本地工作负载。请添加工作节点以运行构建、部署和托管服务。',
  'nodesWorkloads.sandboxes.error.notFound':
    '当前服务器不支持列出节点上的沙箱。请更新控制平面上的 Web.Casa 后刷新此页面。',
  'nodesWorkloads.sandboxes.error.unauthorized':
    '你的会话已过期，请重新登录后再查看此节点上的沙箱。',
  'nodesWorkloads.sandboxes.error.forbidden':
    '你无权查看此节点上的沙箱，请联系管理员。',
  'nodesWorkloads.sandboxes.error.serverError':
    '服务器列出此节点上的沙箱时发生错误。请稍后重试；若持续失败，请检查 Web.Casa 服务端日志。',
  'nodesWorkloads.sandboxes.error.networkError':
    '无法连接服务器以获取此节点上的沙箱列表。请检查网络连接后重试。',

  // NodeWorkloadSettings.tsx
  'nodesWorkloads.workloadSettings.readOnlyNote':
    '只读：只有实例管理员可以修改此设置。',
  'nodesWorkloads.workloadSettings.serverRefusedFallback':
    '服务器拒绝了此更改。',
  'nodesWorkloads.workloadSettings.resources.title': '调度资源',
  'nodesWorkloads.workloadSettings.resources.description':
    '控制调度是否必须满足预留容量约束，以及 Web.Casa 为操作系统与自身保留的资源量。',
  'nodesWorkloads.workloadSettings.resources.loadErrorTitle':
    '无法加载调度资源',
  'nodesWorkloads.workloadSettings.resources.updateErrorTitle':
    '无法更新调度资源',
  'nodesWorkloads.workloadSettings.resources.updatedToast': '调度资源已更新',
  'nodesWorkloads.workloadSettings.resources.policyGroupLabel': '资源策略',
  'nodesWorkloads.workloadSettings.resources.policy.bestEffortTitle':
    '尽力调度',
  'nodesWorkloads.workloadSettings.resources.policy.bestEffortDescription':
    '按实测负载（最高 90%）进行调度，不预留请求的 CPU 与内存。',
  'nodesWorkloads.workloadSettings.resources.policy.enforcedTitle': '严格校验',
  'nodesWorkloads.workloadSettings.resources.policy.enforcedDescription':
    '若工作负载的资源请求超过节点总容量减去系统预留后的余量，则拒绝调度。',
  'nodesWorkloads.workloadSettings.resources.summaryEnforced':
    '如果工作负载的资源请求超过节点总容量减去 {{reserve}} 后的余量，将被拒绝调度。',
  'nodesWorkloads.workloadSettings.resources.summaryBestEffort':
    '工作负载按扣除 {{reserve}} 后剩余容量的实测负载（最高 90%）进行调度，不校验资源预留。',
  'nodesWorkloads.workloadSettings.reserve.title': '系统预留',
  'nodesWorkloads.workloadSettings.reserve.defaultBadge': '默认',
  'nodesWorkloads.workloadSettings.reserve.customBadge': '自定义',
  'nodesWorkloads.workloadSettings.reserve.summaryUnit':
    '{{cpu}}，{{memory}} 内存',
  'nodesWorkloads.workloadSettings.reserve.defaultsControlPlane':
    '默认值：数据库部署在本机时为 {{localDb}}，使用外部数据库时为 {{externalDb}}。该值仅用于调度容量扣减，而非 CPU 优先级。',
  'nodesWorkloads.workloadSettings.reserve.defaultsWorker':
    '工作节点默认值：{{worker}}（用于代理、DNS 解析器与出口代理）。该值仅用于调度容量扣减，而非 CPU 优先级。',
  'nodesWorkloads.workloadSettings.reserve.cpuLabel': 'CPU（毫核）',
  'nodesWorkloads.workloadSettings.reserve.memoryLabel': '内存（MB）',
  'nodesWorkloads.workloadSettings.reserve.saveButton': '保存预留设置',
  'nodesWorkloads.workloadSettings.reserve.error.cpuInvalid':
    '预留 CPU 必须为非负整数（单位：毫核）。',
  'nodesWorkloads.workloadSettings.reserve.error.memoryInvalid':
    '预留内存必须为非负整数（单位：MB）。',
  'nodesWorkloads.workloadSettings.reserve.error.cpuMax':
    '预留 CPU {{cpu}}m 超出上限 {{max}}m。',
  'nodesWorkloads.workloadSettings.reserve.error.memoryMax':
    '预留内存 {{memory}} MB 超出上限 {{max}} MB。',
  'nodesWorkloads.workloadSettings.network.title': '网络策略',
  'nodesWorkloads.workloadSettings.network.description':
    '控制此节点是否对其运行的工作负载应用网络策略规则和出口配置。',
  'nodesWorkloads.workloadSettings.network.loadErrorTitle':
    '无法加载网络策略模式',
  'nodesWorkloads.workloadSettings.network.updateErrorTitle':
    '无法更改网络策略模式',
  'nodesWorkloads.workloadSettings.network.updatedToast':
    '网络策略模式已设为 {{mode}}',
  'nodesWorkloads.workloadSettings.network.modeGroupLabel': '网络策略模式',
  'nodesWorkloads.workloadSettings.network.mode.offTitle': '关闭',
  'nodesWorkloads.workloadSettings.network.mode.offDescription':
    '不进行任何流量过滤。节点仍可识别其上的工作负载，出口代理仍能区分调用来源。',
  'nodesWorkloads.workloadSettings.network.mode.shadowTitle': '影子模式',
  'nodesWorkloads.workloadSettings.network.mode.shadowDescription':
    '为节点上的所有工作负载计算并记录策略匹配结果，但不实际拦截流量。',
  'nodesWorkloads.workloadSettings.network.mode.enforceTitle': '强制执行',
  'nodesWorkloads.workloadSettings.network.mode.enforceDescription':
    '实际应用规则与出口策略：受限工作负载只能访问规则或服务关联明确放行的目标。',
  'nodesWorkloads.workloadSettings.network.unavailablePrefix':
    '此节点不支持影子模式和强制执行模式。',
  'nodesWorkloads.workloadSettings.network.unavailableFallback':
    '此节点无法计算或应用网络策略。',
  'nodesWorkloads.workloadSettings.network.storedModeNotApplied':
    '当前保存的模式“{{mode}}”未生效；请选择“关闭”以清除。',
  'nodesWorkloads.workloadSettings.network.unknownMode':
    '服务器返回了未知模式“{{mode}}”。',
  'nodesWorkloads.workloadSettings.network.rulesManagedBefore': '策略规则在',
  'nodesWorkloads.workloadSettings.network.rulesManagedLink': '设置 → 网络策略',
  'nodesWorkloads.workloadSettings.network.rulesManagedAfter':
    '中管理。切回“关闭”即可回滚。',
  'nodesWorkloads.workloadSettings.network.notInList':
    '此节点不在网络策略节点列表中，因此无法在此设置其模式。',
  'nodesWorkloads.workloadSettings.network.confirmEnforceTitle':
    '确认在 {{nodeName}} 上强制执行网络策略？',
  'nodesWorkloads.workloadSettings.network.confirmEnforceDescription':
    '规则和出口策略将立即作用于 {{nodeName}} 上的所有工作负载。受限配置的工作负载（默认包括沙箱）将无法访问未关联的服务。如需回滚，随时切换回“关闭”即可。',

  // BuilderLimitsPanel.tsx
  'nodesWorkloads.builderLimits.title': '此工作节点的构建限制',
  'nodesWorkloads.builderLimits.summary.one':
    '当前配置：最多同时运行 {{count}} 个构建。构建最多等待 {{queueWait}} 获取槽位，超时 {{buildTimeout}} 后停止。',
  'nodesWorkloads.builderLimits.summary.other':
    '当前配置：最多同时运行 {{count}} 个构建。构建最多等待 {{queueWait}} 获取槽位，超时 {{buildTimeout}} 后停止。',
  'nodesWorkloads.builderLimits.duration.seconds': '{{count}} 秒',
  'nodesWorkloads.builderLimits.duration.minutes': '{{count}} 分钟',
  'nodesWorkloads.builderLimits.duration.hours': '{{hours}} 小时',
  'nodesWorkloads.builderLimits.duration.hoursMinutes':
    '{{hours}} 小时 {{minutes}} 分钟',
  'nodesWorkloads.builderLimits.field.concurrency': '并发构建数',
  'nodesWorkloads.builderLimits.field.queueWait': '排队等待时间（秒）',
  'nodesWorkloads.builderLimits.field.buildTimeout': '构建超时时间（秒）',
  'nodesWorkloads.builderLimits.hint':
    '排队等待超时后，偏好此节点的构建会在启用本地构建时回退至控制平面执行；若控制平面未安装 Docker，则会返回构建器的失败原因。旧版节点代理需升级后才会应用自定义构建限额。',
  'nodesWorkloads.builderLimits.staleRevision':
    '此页面加载后已有其他人保存了这些设置，因此未保存你的更改。请先加载最新配置后再重新应用修改。',
  'nodesWorkloads.builderLimits.saveErrorFallback':
    '无法保存构建限制，请重试。',
  'nodesWorkloads.builderLimits.savedToast': '构建限制已保存',
  'nodesWorkloads.builderLimits.saving': '正在保存…',
  'nodesWorkloads.builderLimits.saveButton': '保存构建限制',
  'nodesWorkloads.builderLimits.loadLatest': '加载最新配置',
  'nodesWorkloads.builderLimits.reset': '重置',
  'nodesWorkloads.builderLimits.validation.number': '请输入有效数字。',
  'nodesWorkloads.builderLimits.validation.integer': '必须为整数。',
  'nodesWorkloads.builderLimits.validation.min': '不能小于 {{min}}。',
  'nodesWorkloads.builderLimits.validation.max': '不能大于 {{max}}。',

  // EdgeCacheCard.tsx
  'nodesWorkloads.edgeCache.title': '边缘缓存',
  'nodesWorkloads.edgeCache.copyCommand': '复制命令',
  'nodesWorkloads.edgeCache.notEdgeDescription':
    '此工作节点尚未设为边缘节点。边缘节点部署在靠近访问者的位置，从内存直接响应应用标记为可缓存的内容，并在新部署上线时预先拉取静态资源，同时不运行应用容器。如需将其设为边缘节点，请在该工作节点上执行：',
  'nodesWorkloads.edgeCache.row.region': '区域',
  'nodesWorkloads.edgeCache.regionUnset':
    '未设置。请为 DNS 指向此边缘节点的区域命名：',
  'nodesWorkloads.edgeCache.row.servedFromCache': '缓存命中',
  'nodesWorkloads.edgeCache.served.noneYet': '暂无可缓存请求',
  'nodesWorkloads.edgeCache.served.ratio.one':
    '{{percent}}%（共 {{formattedCount}} 次可缓存请求）',
  'nodesWorkloads.edgeCache.served.ratio.other':
    '{{percent}}%（共 {{formattedCount}} 次可缓存请求）',
  'nodesWorkloads.edgeCache.notStored.one':
    '另有 {{formattedCount}} 个响应未被应用标记为可缓存，已原样透传。',
  'nodesWorkloads.edgeCache.notStored.other':
    '另有 {{formattedCount}} 个响应未被应用标记为可缓存，已原样透传。',
  'nodesWorkloads.edgeCache.row.memory': '内存',
  'nodesWorkloads.edgeCache.memorySummary.one':
    '已用 {{used}} / {{capacity}} · {{formattedCount}} 个缓存响应',
  'nodesWorkloads.edgeCache.memorySummary.other':
    '已用 {{used}} / {{capacity}} · {{formattedCount}} 个缓存响应',
  'nodesWorkloads.edgeCache.row.warmedOnDeploy': '部署预热',
  'nodesWorkloads.edgeCache.prewarmed.one': '{{formattedCount}} 个静态资源',
  'nodesWorkloads.edgeCache.prewarmed.other': '{{formattedCount}} 个静态资源',
  'nodesWorkloads.edgeCache.prewarmFailed.one':
    '有 {{formattedCount}} 个静态资源未能写入缓存：应用未将其标记为可缓存，或未响应。',
  'nodesWorkloads.edgeCache.prewarmFailed.other':
    '有 {{formattedCount}} 个静态资源未能写入缓存：应用未将其标记为可缓存，或未响应。',
  'nodesWorkloads.edgeCache.row.servedStale': '过期缓存兜底',
  'nodesWorkloads.edgeCache.staleCount.one': '{{formattedCount}} 个响应',
  'nodesWorkloads.edgeCache.staleCount.other': '{{formattedCount}} 个响应',
  'nodesWorkloads.edgeCache.staleErrorHits':
    '其中 {{formattedCount}} 次发生在应用无法响应期间。',
  'nodesWorkloads.edgeCache.row.refreshesSkipped': '跳过刷新',
  'nodesWorkloads.edgeCache.refreshDropped.one':
    '跳过 {{formattedCount}} 次刷新：刷新队列已满，将由下一次请求重新触发。',
  'nodesWorkloads.edgeCache.refreshDropped.other':
    '跳过 {{formattedCount}} 次刷新：刷新队列已满，将由下一次请求重新触发。',
  'nodesWorkloads.edgeCache.row.cache': '缓存',
  'nodesWorkloads.edgeCache.cacheOffBefore':
    '已关闭：此边缘节点尚未承接流量。请先',
  'nodesWorkloads.edgeCache.openPortsLink': '开放端口',
  'nodesWorkloads.edgeCache.cacheOffAfter': '以启用缓存。',
  'nodesWorkloads.edgeCache.noReportYet':
    '尚无上报数据。节点代理会在下次心跳时上报；低于当前版本的代理不包含缓存功能，需要先升级。',
} as const satisfies Record<keyof typeof enNodesWorkloads, string>
