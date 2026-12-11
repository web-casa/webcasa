// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enServicesHealthCluster } from '../en/servicesHealthCluster'

export const zhCNServicesHealthCluster = {
  // service-readiness
  'serviceReadiness.failure.store_init_failed': '存储初始化失败',
  'serviceReadiness.failure.restart_loop': '容器反复重启',
  'serviceReadiness.failure.timeout': '服务未能在超时前就绪',
  'serviceReadiness.nextAction.view_logs.title': '查看日志',
  'serviceReadiness.nextAction.view_logs.description':
    '容器日志会显示服务无法启动的具体原因。',
  'serviceReadiness.nextAction.view_logs.button': '查看日志',
  'serviceReadiness.nextAction.retry.title': '重新启动',
  'serviceReadiness.nextAction.retry.description':
    '重启服务并再次等待其响应请求，原有数据卷会被保留。',
  'serviceReadiness.nextAction.retry.button': '重新启动',
  'serviceReadiness.nextAction.try_another_image.title': '尝试其他镜像版本',
  'serviceReadiness.nextAction.try_another_image.description':
    '将服务切换到其他镜像标签，原有数据卷会被保留。',
  'serviceReadiness.nextAction.try_another_image.button': '更换镜像…',
  'serviceReadiness.nextAction.recreate_with_fresh_volumes.title':
    '使用全新数据卷重建',
  'serviceReadiness.nextAction.recreate_with_fresh_volumes.description':
    '先删除此服务再重新创建。删除会一并移除数据卷与日志卷，请仅在无需保留数据时执行。',
  'serviceReadiness.nextAction.recreate_with_fresh_volumes.button': '删除服务…',
  'serviceReadiness.starting.waitingFirst': '正在等待首次成功响应请求。',
  'serviceReadiness.starting.waitingElapsed': '已等待 {{elapsed}} 秒。',
  'serviceReadiness.starting.waitingElapsedWithDeadline':
    '已等待 {{elapsed}} 秒（{{deadline}} 秒后超时放弃）。',

  // cluster-health
  'clusterHealth.title': '集群健康',
  'clusterHealth.loading': '正在加载各成员健康状态…',
  'clusterHealth.loadError': '加载集群健康状态失败：{{message}}',
  'clusterHealth.unknownError': '未知错误',
  'clusterHealth.descriptionPolling':
    '来自 pg_auto_failover 监控器的实时状态 — 每 {{seconds}} 秒轮询一次',
  'clusterHealth.descriptionManual':
    '来自 pg_auto_failover 监控器的实时状态 — 手动刷新',
  'clusterHealth.updatedPrefix': '更新于',
  'clusterHealth.monitorRtt': '监控器往返耗时 {{ms}} ms',
  'clusterHealth.refresh': '刷新',
  'clusterHealth.refreshTitle': '立即强制探测监控器',
  'clusterHealth.monitorUnreachable': '监控器不可达：{{error}}',
  'clusterHealth.emptyMembers': '监控器报告尚未注册任何数据节点。',
  'clusterHealth.tableScrollLabel': '集群成员列表，可横向滚动',
  'clusterHealth.columns.health': '健康',
  'clusterHealth.columns.node': '节点',
  'clusterHealth.columns.state': '状态',
  'clusterHealth.columns.sync': '同步',
  'clusterHealth.columns.lag': '延迟',
  'clusterHealth.columns.quorum': '仲裁',
  'clusterHealth.columns.priority': '优先级',
  'clusterHealth.health.healthy': '健康',
  'clusterHealth.health.degraded': '性能降级',
  'clusterHealth.health.down': '异常离线',
  'clusterHealth.health.unreachable': '不可达',
  'clusterHealth.lastSeen.seconds': '{{count}} 秒前',
  'clusterHealth.lastSeen.minutes': '{{count}} 分钟前',
  'clusterHealth.lastSeen.hours': '{{count}} 小时前',
  'clusterHealth.member.unreachableTitle': '不可达 — 上次上报于 {{lastSeen}}',
  'clusterHealth.member.noReport': '未上报（{{lastSeen}}）',
  'clusterHealth.member.transitioningTo': '正在切换至',
  'clusterHealth.member.goalStateTitle': '监控器期望该节点切换为 "{{state}}"',
  'clusterHealth.member.quorumUnreachable':
    '节点不可达；在恢复上报前，仲裁成员设置不会生效',
  'clusterHealth.member.quorumMember': '同步仲裁成员',
  'clusterHealth.member.quorumNonMember': '非仲裁成员',
  'clusterHealth.protection.protectedTitle': '已由备节点保护',
  'clusterHealth.protection.notYetProtectedTitle': '尚未受到保护',
  'clusterHealth.protection.notProtectedTitle': '未受保护',
  'clusterHealth.protection.unknownTitle': '保护状态未知',

  // service-health & readiness panel
  'serviceHealth.status.pending': '待检查',
  'serviceHealth.status.operational': '运行正常',
  'serviceHealth.status.degraded': '性能降级',
  'serviceHealth.status.down': '异常离线',
  'serviceHealth.toast.notRunning': '暂无结果：服务当前未运行',
  'serviceHealth.toast.operational': '服务运行正常',
  'serviceHealth.toast.degraded': '服务性能降级',
  'serviceHealth.toast.down': '服务异常离线',
  'serviceHealth.toast.checkFailed': '健康检查失败',
  'serviceHealth.loading': '正在加载健康状态…',
  'serviceHealth.stats.uptime24h': '24 小时可用率',
  'serviceHealth.stats.response': '响应耗时',
  'serviceHealth.stats.checked': '最近检查',
  'serviceHealth.recentChecksAria': '最近 {{count}} 次健康检查',
  'serviceHealth.recentCheckTooltip': '{{time}} — {{status}}',
  'serviceHealth.recentCheckTooltipWithMs': '{{time}} — {{status}}（{{ms}}ms）',
  'serviceHealth.checkNow': '立即检查',
  'serviceHealth.checkNowTitle': '立即执行一次健康检查',
  'serviceHealth.actions.setupNotifications': '配置通知',
  'serviceHealth.actions.viewAlarms': '查看告警',
  'serviceHealth.degraded.headline': '服务性能降级。',
  'serviceHealth.degraded.fallbackDetail':
    '最近一次健康检查已通过，但服务响应较慢。请检查该实例的负载与网络延迟。',
  'serviceHealth.failure.inARow': '服务已连续 {{count}} 次健康检查失败。',
  'serviceHealth.failure.consecutive': '服务已连续 {{count}} 次健康检查失败。',
  'serviceHealth.failure.noOpenAlarm': '当前没有为该服务记录未关闭的宕机告警。',
  'serviceHealth.failure.silencedUntil':
    '已触发宕机告警，但通知已静默至 {{time}}。',
  'serviceHealth.failure.noDestinations':
    '已触发宕机告警，但没有配置接收 {{severity}} 级别告警的通知渠道，因此目前无人收到通知。',
  'serviceHealth.failure.destinationsOne':
    '已触发宕机告警。当前有 1 个通知渠道接收 {{severity}} 级别告警；Web.Casa 不记录此次告警是否成功送达。如未收到，请在“设置 → 通知”中测试对应渠道。',
  'serviceHealth.failure.destinationsOther':
    '已触发宕机告警。当前有 {{count}} 个通知渠道接收 {{severity}} 级别告警；Web.Casa 不记录此次告警是否成功送达。如未收到，请在“设置 → 通知”中测试对应渠道。',
  'serviceHealth.failure.alarmRaised': '已触发宕机告警。',
  'serviceHealth.error.loadList': '加载服务健康状态失败',
  'serviceHealth.error.loadService': '加载服务 {{id}} 健康状态失败',
  'serviceHealth.error.checkService': '服务 {{id}} 健康检查失败',
  'serviceHealth.readiness.startingTitle': '启动中：正在等待服务接受请求',
  'serviceHealth.readiness.startingBody':
    '容器已启动。Web.Casa 会在使用该服务自身凭据发起的一次已认证请求成功后，才将其标记为运行中；在此之前请勿依赖该服务。',
  'serviceHealth.readiness.lastCheck': '最近检查：{{reason}}',
  'serviceHealth.readiness.restartCount': '容器自启动以来已重启 {{count}} 次。',
  'serviceHealth.readiness.failedTitle': '初始化失败：{{kind}}',
  'serviceHealth.readiness.fromContainerLogs': '来自容器日志',
  'serviceHealth.readiness.notModifiedNote':
    'Web.Casa 未修改或删除此服务的容器及数据卷。',
  'serviceHealth.readiness.startingBusy': '正在启动…',

  // wal-health & wal-archiving
  'walHealth.error.checkFailed': '无法检查 PostgreSQL WAL 健康状态。',
  'walHealth.notChecked.title': '当前未执行 WAL 健康检查',
  'walHealth.notChecked.lastTriedPrefix': '上次尝试',
  'walHealth.notChecked.note':
    '在恢复检查前，本页无法在 WAL 占满磁盘或归档中断时向你发出警告。',
  'walHealth.checkFailed.title': '无法获取备份兼容性',
  'walHealth.checkFailed.fallback': '服务器无法检查该服务是否支持云备份。',
  'walHealth.checkFailed.retry': '重新检查',
  'walHealth.incompatible.needsWalG': '云备份需要 WAL-G',
  'walHealth.incompatible.unavailable': '该服务不支持云备份',
  'walHealth.incompatible.upgradeButton': '升级备份引擎',
  'walHealth.archivingDisabled.title': '连续 WAL 归档已禁用',
  'walHealth.archivingDisabled.importedBody':
    '此导入数据库的启动参数由 Web.Casa 外部管理。请在外部 PostgreSQL 启动配置中启用 archive_mode 并重启后再创建完整备份，或恢复到一个新的托管服务。Web.Casa 无法修改已导入容器的启动命令。',
  'walHealth.archivingDisabled.managedBody':
    '恢复操作会禁用 WAL 推送以保护源备份。时间点恢复需要重新创建一次完整备份，以配置并校验该服务固定的归档目标；仅重启服务不会重新启用归档。',
  'walHealth.archivingDisabled.createBackupButton': '创建完整备份',
  'walHealth.warnings.criticalTitle': 'WAL 正在占满磁盘',
  'walHealth.warnings.attentionTitle': 'WAL 健康状况需要关注',
  'walHealth.warnings.probedPrefix': '探测于',
  'walHealth.warnings.inPgWal': '位于 pg_wal',
  'walHealth.warning.walBloat.title':
    'pg_wal 已达到 max_wal_size 的 {{ratio}} 倍',
  'walHealth.warning.walBloat.body':
    'WAL 已增长至 {{size}}（max_wal_size 为 {{maxSize}}）。通常由卡住的复制槽、失败的 archive_command 或未提交的长事务引起。',
  'walHealth.warning.staleSlot.title':
    '复制槽 "{{slotName}}" 正保留 {{size}} 的 WAL',
  'walHealth.warning.staleSlot.activeBody':
    '复制槽处于活跃状态，但消费端存在延迟。',
  'walHealth.warning.staleSlot.inactiveBody':
    '复制槽未处于活跃状态，可能由已下线的副本遗留。',
  'walHealth.warning.archiveBacklog.title':
    '有 {{count}} 个 WAL 分段正在等待归档',
  'walHealth.warning.archiveBacklog.body':
    'archive_command 执行失败或归档速度慢于 WAL 生成速度。请检查容器日志中的归档进程输出。',
  'walHealth.warning.archiveModeWithoutCommand.discardingTitle':
    'archive_mode 已开启，但 archive_command 正在丢弃 WAL',
  'walHealth.warning.archiveModeWithoutCommand.emptyTitle':
    'archive_mode 已开启，但 archive_command 为空',
  'walHealth.warning.archiveModeWithoutCommand.discardingBody':
    '空操作归档命令会直接返回成功但不会存储 WAL，因此无法提供连续恢复能力。请创建完整备份以配置并校验固定的归档目标。',
  'walHealth.warning.archiveModeWithoutCommand.emptyBody':
    '空的归档命令会导致 WAL 一直等待归档目标，可能占满磁盘。请创建完整备份以配置并校验固定的归档目标。',
  'walHealth.warning.archiveFailing.segmentTitle':
    'WAL 归档在分段 {{segment}} 处失败',
  'walHealth.warning.archiveFailing.stalledTitle':
    'WAL 归档已停滞：已有分段等待了 {{minutes}} 分钟',
  'walHealth.warning.archiveFailing.genericTitle': 'WAL 归档失败',
  'walHealth.warning.archiveFailing.stalledBody':
    'archive_command 尚未完成最早等待分段的归档且暂未报错；WAL-G 可能正在不断重试无法访问的端点。在归档成功前，PostgreSQL 会保留所有 WAL 分段，导致 pg_wal 持续增长直至占满磁盘。请在下方测试归档目标以排查原因。',
  'walHealth.warning.archiveFailing.sinceLastBody':
    '自上次成功归档分段以来，archive_command 一直执行失败。在归档成功前，PostgreSQL 会保留所有 WAL 分段，导致 pg_wal 持续增长直至占满磁盘。请在下方测试归档目标以排查原因。',
  'walHealth.warning.archiveFailing.neverBody':
    'archive_command 从未成功归档过任何分段。在归档成功前，PostgreSQL 会保留所有 WAL 分段，导致 pg_wal 持续增长直至占满磁盘。请在下方测试归档目标以排查原因。',
  'walHealth.warning.stallCheckUnavailable.title': '无法检测 WAL 归档停滞',
  'walHealth.warning.stallCheckUnavailable.body':
    'Web.Casa 用于监控的数据库角色无权读取 pg_wal/archive_status（需要 superuser 或 pg_monitor 权限），因此挂起且不报错的 archive_command 不会被发现，且待归档分段数会显示为 0（明确报错的失败仍会被捕获）。请为该角色授予 pg_monitor 权限以启用停滞检测。',
  'walHealth.warning.walNotRecycled.title':
    '最早的 WAL 分段已存在 {{hours}} 小时',
  'walHealth.warning.walNotRecycled.body':
    'WAL 回收已停滞。请运行 CHECKPOINT 并检查 pg_replication_slots / pg_stat_archiver 以定位根因。',
  'walHealth.archiving.sectionAria': 'WAL 归档',
  'walHealth.archiving.headingPrefix': 'WAL 归档：',
  'walHealth.archiving.state.archiving': '正在归档',
  'walHealth.archiving.state.failing': '归档失败',
  'walHealth.archiving.state.waiting': '尚未归档任何 WAL',
  'walHealth.archiving.state.discarding':
    '未存储 WAL：archive_command 未执行实际归档',
  'walHealth.archiving.state.noCommand':
    '未开启归档：archive_command 为空，导致 pg_wal 持续增长',
  'walHealth.archiving.testButton': '测试归档目标',
  'walHealth.archiving.facts.lastArchived': '最近归档',
  'walHealth.archiving.facts.never': '从未',
  'walHealth.archiving.facts.lastFailure': '最近失败',
  'walHealth.archiving.facts.none': '无',
  'walHealth.archiving.facts.failedSegment': '失败分段',
  'walHealth.archiving.facts.waiting': '待归档',
  'walHealth.archiving.facts.pgWalUsage': '{{used}} / {{max}}（max_wal_size）',
  'walHealth.archiving.waiting.unreadable':
    '未知：数据库角色无权读取 archive_status',
  'walHealth.archiving.waiting.segmentOne': '{{count}} 个分段',
  'walHealth.archiving.waiting.segmentOther': '{{count}} 个分段',
  'walHealth.archiving.waiting.withOldest':
    '{{segments}}，最早等待 {{minutes}} 分钟',
  'walHealth.archiving.test.okTitle': 'WAL-G 可以正常写入归档目标',
  'walHealth.archiving.test.failedTitle': 'WAL-G 无法写入归档目标',
  'walHealth.archiving.test.driftToast':
    '归档目标可用，但当前运行中的数据库使用了不同的配置',
  'walHealth.archiving.test.driftTitle':
    '当前运行中的数据库正在使用不同的归档配置',
  'walHealth.archiving.test.couldNotTest': '无法测试归档目标。',
  'walHealth.archiving.test.errorCalloutTitle': '无法测试归档目标',
  'walHealth.archiving.test.fixHere': '前往修复',
  'walHealth.archiving.test.pathStyleOn': '开启',
  'walHealth.archiving.test.pathStyleOff': '关闭',
  'walHealth.archiving.test.details':
    '{{endpoint}}（协议 {{scheme}}，路径风格寻址{{pathStyle}}，{{reason}}），S3 存储源 {{sourceName}}。',
  'walHealth.archiving.test.checkedPrefix': '检查于',
  'walHealth.archiving.coverage.title': '归档告警目前不会通知任何人',
  'walHealth.archiving.coverage.defaultReason': '尚未配置通知渠道',
  'walHealth.archiving.coverage.stillFire':
    '{{reason}}。“WAL 归档失败”和“WAL 积压”告警仍会在本页触发。',
  'walHealth.archiving.coverage.addProvider': '添加通知渠道',
  'walHealth.archiving.coverage.addProviderSuffix':
    '以便在 WAL 停止写入归档时及时收到提醒。',

  // restored-databases
  'restoredDbs.expected.listSeparator': '、',
  'restoredDbs.expected.listPair': '{{head}} 和 {{last}}',
  'restoredDbs.expected.withEnvironments':
    '（{{environments}}）读取 {{databases}}',
  'restoredDbs.expected.projectOnly': '读取 {{databases}}',
  'restoredDbs.role.anotherProject': '其他项目',
  'restoredDbs.role.readBy': '由 {{readers}} 读取',
  'restoredDbs.role.unused': '没有已关联项目读取该数据库',
  'restoredDbs.role.service': '此服务的默认数据库',
  'restoredDbs.role.system': 'PostgreSQL 系统内置数据库',
  'restoredDbs.role.sandbox': '沙箱数据库',
  'restoredDbs.summary.databaseOne': '{{count}}{{more}} 个数据库',
  'restoredDbs.summary.databaseOther': '{{count}}{{more}} 个数据库',
  'restoredDbs.summary.userOne': '{{count}}{{more}} 个用户',
  'restoredDbs.summary.userOther': '{{count}}{{more}} 个用户',
  'restoredDbs.summary.combined': '{{databases}}与 {{users}}',
  'restoredDbs.summary.title': '最近一次恢复还原了 {{summary}}',
  'restoredDbs.missing.calloutTitle': '存在未被已关联应用读取的已恢复数据',
  'restoredDbs.missing.notInBackup': '{{expected}}，但该备份中不包含此数据库。',
  'restoredDbs.missing.selectAria': '为 {{projectName}} 选择已恢复的数据库',
  'restoredDbs.missing.useTitle': '将 {{projectName}} 指向 {{database}}',
  'restoredDbs.missing.useButton': '使用',
  'restoredDbs.missing.renameHint':
    '请将已恢复的数据库重命名为仅包含小写字母、数字和 _ 的名称后才能使用。',
  'restoredDbs.sections.databases': '数据库',
  'restoredDbs.sections.users': '用户',
  'restoredDbs.sections.superuser': '超级用户',
  'restoredDbs.sections.usersPasswordNote':
    '来自其他服务器的用户会保留其在原服务器上的密码。',
  'restoredDbs.error.title': '无法加载最近一次恢复还原的内容',
  'restoredDbs.error.retry': '重试',
  'restoredDbs.error.listFailed': '无法列出已恢复的数据库',
  'restoredDbs.toast.linkUpdated':
    '{{projectSlug}} 将从下次部署起读取 {{database}}',
  'restoredDbs.toast.openProject': '打开项目',
  'restoredDbs.toast.linkUpdateFailed': '无法更改关联数据库',
  'restoredDbs.confirm.title':
    '确认将 {{projectName}} 的所有环境都指向 {{database}} 吗？',
  'restoredDbs.confirm.description':
    '{{environments}} 都将从下次部署起读取 {{database}}，并共享其中的数据。',
  'restoredDbs.confirm.confirmLabel': '使用该数据库',
} as const satisfies Record<keyof typeof enServicesHealthCluster, string>
