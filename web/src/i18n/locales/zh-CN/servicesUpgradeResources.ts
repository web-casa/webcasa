// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enServicesUpgradeResources } from '../en/servicesUpgradeResources'

export const zhCNServicesUpgradeResources = {
  // pg-upgrades phase labels
  'pgUpgrades.phase.pre_backup': '升级前备份',
  'pgUpgrades.phase.snapshot': '数据卷快照',
  'pgUpgrades.phase.dump': '导出旧库数据',
  'pgUpgrades.phase.new_container': '创建新版本容器',
  'pgUpgrades.phase.restore': '导入到新版本',
  'pgUpgrades.phase.swap': '切换容器',
  'pgUpgrades.phase.analyze': '运行 ANALYZE 更新统计信息',
  'pgUpgrades.phase.completed': '已完成',

  // UpgradeServiceDialog-shared validation
  'serviceUpgradeShared.validation.imageRequired': '请填写 Docker 镜像',
  'serviceUpgradeShared.validation.imageInvalid':
    'Docker 镜像格式无效，例如：postgres:18-bookworm',

  // Major upgrade detail & dialog
  'majorUpgrade.status.completed': '已完成',
  'majorUpgrade.status.failed': '失败',
  'majorUpgrade.status.running': '运行中',
  'majorUpgrade.status.cancelled': '已取消',
  'majorUpgrade.status.pending': '等待中',
  'majorUpgrade.detail.pageTitle': '升级 #{{id}}',
  'majorUpgrade.detail.breadcrumbService': '服务 {{id}}',
  'majorUpgrade.detail.title': '主版本升级 #{{id}}',
  'majorUpgrade.detail.backToStorageAria': '返回存储服务',
  'majorUpgrade.detail.invalidTitle': '无效的升级记录',
  'majorUpgrade.detail.invalidDescription': '此升级 ID 无效。',
  'majorUpgrade.detail.notFoundTitle': '未找到升级记录',
  'majorUpgrade.detail.notFoundDescription':
    '服务 {{serviceId}} 不存在升级 #{{upgradeId}}。它可能已被移除，或链接已过期。',
  'majorUpgrade.detail.backToService': '返回服务',
  'majorUpgrade.detail.allStorageServices': '全部存储服务',
  'majorUpgrade.detail.loadErrorTitle': '无法加载升级记录',
  'majorUpgrade.detail.loadErrorFallback': '未找到升级记录。',
  'majorUpgrade.detail.fact.attempt': '尝试次数',
  'majorUpgrade.detail.fact.phase': '当前阶段',
  'majorUpgrade.detail.fact.started': '开始时间',
  'majorUpgrade.detail.fact.created': '创建时间',
  'majorUpgrade.detail.notStarted': '未开始',
  'majorUpgrade.detail.cancelling': '正在取消…',
  'majorUpgrade.detail.retrying': '正在重试…',
  'majorUpgrade.detail.rollBack': '回滚',
  'majorUpgrade.detail.rollingBack': '正在回滚…',
  'majorUpgrade.detail.upgradeErrorTitle': '升级错误',
  'majorUpgrade.detail.phasesTitle': '升级阶段',
  'majorUpgrade.detail.phasesDescription':
    '每个阶段均具备幂等性；失败时会在对应阶段标记为失败，重试将从该阶段继续执行。',
  'majorUpgrade.detail.logsTitle': '日志',
  'majorUpgrade.detail.logsStreamPrefix': 'JSONL 日志流',
  'majorUpgrade.detail.logsStopped': '日志流已停止。',
  'majorUpgrade.detail.logsAutoRefresh': '每 3 秒自动刷新。',
  'majorUpgrade.detail.noLogOutput': '（暂无日志输出）',
  'majorUpgrade.detail.imagesTitle': '镜像',
  'majorUpgrade.detail.imageFrom': '源镜像',
  'majorUpgrade.detail.imageTo': '目标镜像',
  'majorUpgrade.detail.rollbackInfoTitle': '回滚信息',
  'majorUpgrade.detail.preUpgradeBackupLabel': '升级前备份：',
  'majorUpgrade.detail.notTakenYet': '（尚未备份）',
  'majorUpgrade.detail.rollbackVolumeLabel': '回滚数据卷：',
  'majorUpgrade.detail.notCreatedYet': '（尚未创建）',
  'majorUpgrade.detail.rollbackRetentionNote':
    '回滚数据卷将保留 7 天，之后会被自动清理。',
  'majorUpgrade.detail.rollbackDialogTitle': '确认回滚此次升级？',
  'majorUpgrade.detail.rollbackDialogDescription':
    '此操作将停止正在运行的 PostgreSQL 容器，并使用升级前快照替换其数据卷。升级将被撤销，升级完成后写入的所有数据将永久丢失，且此操作无法撤销。',
  'majorUpgrade.detail.keepUpgradedVersion': '保留升级后版本',
  'majorUpgrade.detail.unknownError': '未知错误',
  'majorUpgrade.detail.toast.retryScheduled': '已安排重试',
  'majorUpgrade.detail.toast.retryFailed': '重试升级失败',
  'majorUpgrade.detail.toast.cancelRequested': '已请求取消',
  'majorUpgrade.detail.toast.cancelFailed': '取消升级失败',
  'majorUpgrade.detail.toast.rollbackComplete': '回滚完成',
  'majorUpgrade.detail.toast.rollbackCompleteDesc':
    '服务已恢复至升级前的 PGDATA 数据卷。',
  'majorUpgrade.detail.toast.rollbackFailed': '回滚升级失败',
  'majorUpgrade.dialog.title': '主版本升级 — {{serviceName}}',
  'majorUpgrade.dialog.description':
    '在 PostgreSQL 主版本之间执行声明式 pg_upgrade。变更前会自动执行全量备份，旧数据卷会保留 7 天以便在需要时回滚。',
  'majorUpgrade.dialog.currentImage': '当前镜像',
  'majorUpgrade.dialog.unknownImage': '（未知）',
  'majorUpgrade.dialog.osUnknown': '未知',
  'majorUpgrade.dialog.detectedVersion':
    '已检测到：PostgreSQL {{version}}（{{os}}）',
  'majorUpgrade.dialog.detectFailed': '无法从此镜像识别 PostgreSQL 主版本号。',
  'majorUpgrade.dialog.noSupportedTargets':
    '暂不支持从 PostgreSQL {{version}} 升级的目标版本。',
  'majorUpgrade.dialog.targetVersionLabel': '目标版本',
  'majorUpgrade.dialog.targetVersionPlaceholder': '选择目标版本…',
  'majorUpgrade.dialog.targetVersionDescription':
    '编排器仅支持在同一操作系统发行版系列内逐级升级至更高的主版本。',
  'majorUpgrade.dialog.targetImageLabel': '目标镜像',
  'majorUpgrade.dialog.targetImageDescription':
    '如果使用自定义镜像可在此覆盖，须与上方目标版本匹配，且与当前镜像属于相同的操作系统系列。',
  'majorUpgrade.dialog.osMismatch':
    '操作系统系列不匹配：{{fromOs}} → {{toOs}}。跨系统系列升级会损坏 PGDATA，后端会拒绝该操作。',
  'majorUpgrade.dialog.whatHappensNext': '接下来会发生什么',
  'majorUpgrade.dialog.stepBackup': '向默认 S3 存储源执行一次全量备份。',
  'majorUpgrade.dialog.stepSnapshot': '停止服务，并对数据卷创建快照以备回滚。',
  'majorUpgrade.dialog.stepUpgrade':
    '新容器执行 pg_upgrade，随后运行 ANALYZE。',
  'majorUpgrade.dialog.stepRetain': '旧数据卷保留 7 天，随后自动清理。',
  'majorUpgrade.dialog.startUpgrade': '开始升级',
  'majorUpgrade.dialog.validation.targetImageRequired': '请填写目标镜像',
  'majorUpgrade.dialog.toast.started': '已为 {{serviceName}} 启动升级',
  'majorUpgrade.dialog.toast.startFailed': '启动升级失败',
  'majorUpgrade.dialog.toast.unexpectedError': '发生未知错误',

  // Minor/image service upgrade dialog
  'serviceUpgrade.title': '升级 {{serviceName}}',
  'serviceUpgrade.description':
    '选择新的 Docker 镜像。升级期间服务将暂时停止，数据会保留在 Docker 数据卷中。',
  'serviceUpgrade.currentImage': '当前镜像',
  'serviceUpgrade.newImageLabel': '新 Docker 镜像',
  'serviceUpgrade.selectImagePlaceholder': '选择镜像…',
  'serviceUpgrade.imageOptionCurrent': '{{label}}（当前）',
  'serviceUpgrade.customImageOption': '自定义镜像…',
  'serviceUpgrade.walgDescription': 'WAL-G 镜像支持流式备份至 S3。',
  'serviceUpgrade.walgDescriptionPostgres':
    'WAL-G 镜像支持流式备份至 S3。PostgreSQL 镜像还支持持续 WAL 归档，用于时间点恢复。',
  'serviceUpgrade.customImagePlaceholder': '例如：postgres:18-bookworm',
  'serviceUpgrade.walgUpgradeBanner':
    'WAL-G 镜像支持以恒定内存开销直接流式备份至 S3。PostgreSQL 镜像还支持持续 WAL 归档，用于时间点恢复。',
  'serviceUpgrade.importantTitle': '重要提示',
  'serviceUpgrade.importantDescription':
    '升级期间服务将暂时停止。若涉及 PostgreSQL 主版本升级（例如 17 → 18），系统将通过 pg_upgrade 自动执行数据迁移。',
  'serviceUpgrade.submit': '升级服务',
  'serviceUpgrade.toast.upgrading':
    '正在升级 {{serviceName}}，这可能需要几分钟。',
  'serviceUpgrade.toast.failed': '升级服务失败',
  'serviceUpgrade.toast.unexpectedError': '发生未知错误',

  // Service resources panel, edit limits dialog & feedback
  'serviceResources.loadError': '加载运行时信息失败，请尝试刷新。',
  'serviceResources.noContainers': '暂无容器 — 启动后将显示运行时详情。',
  'serviceResources.editLimits': '编辑资源限制',
  'serviceResources.startedPrefix': '启动于',
  'serviceResources.restarts.one': '重启 {{count}} 次',
  'serviceResources.restarts.other': '重启 {{count}} 次',
  'serviceResources.oom.title': '上次终止原因为 OOM 内存溢出',
  'serviceResources.oom.bodyPrefix': '内核因容器超出内存上限而终止了该容器',
  'serviceResources.oom.exitCode': '（退出码 {{code}}）',
  'serviceResources.oom.bodySuffix':
    '。请调高内存上限，或排查导致内存超限的负载。',
  'serviceResources.unavailable.stateTitle': '容器状态不可用',
  'serviceResources.unavailable.usageTitle': '资源使用数据不可用',
  'serviceResources.status.unknown': '未知',
  'serviceResources.status.missing': '缺失',
  'serviceResources.status.running': '运行中',
  'serviceResources.status.exited': '已退出',
  'serviceResources.status.dead': '已停止',
  'serviceResources.status.restarting': '重启中',
  'serviceResources.status.paused': '已暂停',
  'serviceResources.status.created': '已创建',
  'serviceResources.status.removing': '移除中',
  'serviceResources.role.primary': '主节点',
  'serviceResources.role.replica': '副本',
  'serviceResources.role.secondary': '从节点',
  'serviceResources.role.monitor': '监控节点',
  'serviceResources.role.standalone': '单实例',
  'serviceResources.role.arbiter': '仲裁节点',
  'serviceResources.role.sentinel': '哨兵',
  'serviceResources.meter.cpu': 'CPU',
  'serviceResources.meter.memory': '内存',
  'serviceResources.meter.live': '实时',
  'serviceResources.meter.unlimited': '不限',
  'serviceResources.meter.cpuTitle':
    '基于 1 秒采样的核心使用量，每 5 秒刷新一次。监控卡片中的 CPU 指标为上次健康检查（约 30 秒）以来的平均值，因此瞬时突发负载会优先在此体现。',
  'serviceResources.limits.unlimited': '不限',
  'serviceResources.limits.cpuUnit': '核',
  'serviceResources.limits.swapExtra': '（+{{amount}} 交换分区）',
  'serviceResources.limits.shmUnit': 'MiB 共享内存',
  'serviceResources.edit.title': '资源限制',
  'serviceResources.edit.description':
    '内存与 CPU 限制会即时生效；修改共享内存将重建容器。',
  'serviceResources.edit.memoryDescription':
    '硬性上限。超出该值时容器将被 OOM 终止。',
  'serviceResources.edit.allowSwap': '允许交换分区',
  'serviceResources.edit.allowSwapDescription':
    '允许在内存上限之外额外使用指定 MiB 的交换分区。',
  'serviceResources.edit.totalMemorySwap': '内存 + 交换分区总计',
  'serviceResources.edit.cpuDescription': '限制为指定核数，支持小数。',
  'serviceResources.edit.coresUnit': '核',
  'serviceResources.edit.coresValue': '{{value}} 核',
  'serviceResources.edit.shmLabel': '共享内存',
  'serviceResources.edit.shmDefault': '{{size}} MiB（默认）',
  'serviceResources.edit.shmDescription':
    '共享内存（/dev/shm）。PostgreSQL 并行查询会使用该空间，默认的 64 MB 可能导致 "No space left on device" 错误。修改该值将重建容器（会产生短暂中断）。',
  'serviceResources.edit.currentChip': '当前 {{value}}',
  'serviceResources.edit.removeLimitHint':
    '开启开关以修改，或直接保存以移除此限制。',
  'serviceResources.edit.currentSwapAllowed':
    '当前已允许额外 +{{amount}} MiB 交换分区',
  'serviceResources.edit.saving': '正在保存…',
  'serviceResources.edit.noChanges': '无变更',
  'serviceResources.edit.updateFailed': '更新资源限制失败',
  'serviceResources.edit.unknownError': '更新资源限制时发生未知错误。',
  'serviceResources.edit.validation.memoryPositive':
    '内存必须是大于 0 的 MiB 数值。',
  'serviceResources.edit.validation.swapPositive':
    '交换分区必须是大于 0 的 MiB 数值。',
  'serviceResources.edit.validation.cpuPositive': 'CPU 核数必须大于 0。',
  'serviceResources.edit.validation.shmPositive':
    '共享内存必须是大于 0 的 MiB 数值。',
  'serviceResources.feedback.shmNotAppliedTitle':
    '限制已保存，但共享内存大小未生效',
  'serviceResources.feedback.failedTitle':
    '限制已保存，但部分容器拒绝了此次更新',
  'serviceResources.feedback.failedFallback': '失败',
  'serviceResources.feedback.recreateTitle': '限制已保存 — 需要重启',
  'serviceResources.feedback.recreateDescription':
    '部分变更（共享内存，或移除内存上限）无法热生效。请重启服务以重建容器并使其生效。',
  'serviceResources.feedback.savedTitle': '资源限制已保存',
  'serviceResources.feedback.savedNoContainersDescription':
    '未找到运行中的容器 — 限制将在下次启动时生效。',
  'serviceResources.feedback.appliedTitle': '资源限制已生效',
  'serviceResources.feedback.countLive': '{{count}} 个已即时生效',
  'serviceResources.feedback.countOnNextStart': '{{count}} 个将在下次启动生效',
  'serviceResources.feedback.countNotCreated': '{{count}} 个尚未创建',
} as const satisfies Record<keyof typeof enServicesUpgradeResources, string>
