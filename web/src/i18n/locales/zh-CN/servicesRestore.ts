// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enServicesRestore } from '../en/servicesRestore'

export const zhCNServicesRestore = {
  // 页面标题、头部与面包屑
  'serviceRestore.pageTitle': '恢复服务',
  'serviceRestore.header.targetPrefix': '目标：',
  'serviceRestore.breadcrumbs.databases': '数据库',
  'serviceRestore.breadcrumbs.databaseFallback': '数据库 {{id}}',
  'serviceRestore.breadcrumbs.restore': '恢复',
  'serviceRestore.invalidServiceId': '无效的服务 ID。',

  // 服务与分区加载错误（restore-state.ts）
  'serviceRestore.loadError.service.forbiddenTitle': '你无权访问此数据库',
  'serviceRestore.loadError.service.forbiddenDescription':
    '请联系管理员或项目所有者获取此数据库的访问权限。如果会话已过期，请重新登录后重试。',
  'serviceRestore.loadError.service.notFoundTitle': '未找到该数据库',
  'serviceRestore.loadError.service.notFoundDescription':
    '此数据库已不存在，或链接地址有误。',
  'serviceRestore.loadError.service.unavailableTitle': '无法加载此数据库',
  'serviceRestore.loadError.service.unavailableDescription':
    '无法加载此数据库，请检查网络连接后重试。',
  'serviceRestore.loadError.section.forbidden':
    '你没有权限读取{{subject}}。请联系管理员或项目所有者获取此数据库的访问权限。',
  'serviceRestore.loadError.section.notFound':
    '找不到{{subject}}。此数据库可能已不存在，或链接地址有误。',
  'serviceRestore.loadError.section.unavailable':
    '无法加载{{subject}}，请检查网络连接后重试。',
  'serviceRestore.loadError.subject.restoreOptions': '此数据库的恢复选项',
  'serviceRestore.loadError.subject.restoreHistory': '其恢复历史',
  'serviceRestore.loadError.subject.storageSources': '存储源列表',
  'serviceRestore.loadError.subject.sourceBackups': '此存储源上的备份',

  // 恢复准入门槛（restore-state.ts）
  'serviceRestore.gate.activeRunsErrorTitle': '无法检查正在运行的恢复任务',
  'serviceRestore.gate.activeRunsError':
    '无法检查此数据库是否已有正在运行的恢复任务。{{detail}}',
  'serviceRestore.gate.checkingCapabilities': '正在检查此数据库支持的恢复模式…',
  'serviceRestore.gate.checkingActiveRuns':
    '正在检查此数据库是否已有正在运行的恢复任务…',

  // 步骤 1：存储源
  'serviceRestore.step1.title': '存储源',
  'serviceRestore.step1.description':
    '选择存放备份的 S3 兼容存储源。此前 Web.Casa 实例创建的备份也会显示在此处。',
  'serviceRestore.step1.loadingAria': '正在加载存储源',
  'serviceRestore.step1.sourcesRefused':
    '你当前的角色无法选择存储源，下方已列出此数据库自身的备份。',
  'serviceRestore.step1.loadErrorTitle': '无法加载存储源',
  'serviceRestore.step1.emptyTitle': '尚无存储源',
  'serviceRestore.step1.emptyDescription':
    '备份从 S3 兼容存储源读取。添加一个存储源以列出可恢复的备份。',
  'serviceRestore.step1.addSource': '添加存储源',
  'serviceRestore.step1.selectPlaceholder': '选择一个 S3 存储源',

  // 步骤 2：选择备份
  'serviceRestore.step2.title': '选择备份',
  'serviceRestore.step2.descriptionOwn': '此数据库的 {{serviceType}} 备份。',
  'serviceRestore.step2.descriptionSource':
    '此存储源上的所有 {{serviceType}} 备份。也可以选择其他服务生成的备份，便于进行灾难恢复。',
  'serviceRestore.step2.scanCheckbox':
    '同时扫描 S3 存储桶中由其他服务器创建的备份',
  'serviceRestore.step2.scanningStatus': '正在扫描 S3 存储桶…',
  'serviceRestore.step2.scanFailedTitle': 'S3 扫描失败',
  'serviceRestore.step2.filterPlaceholder': '按源服务名、UUID 或路径筛选…',
  'serviceRestore.step2.refresh': '刷新',
  'serviceRestore.step2.incompatHidden.one':
    '已隐藏 {{count}} 个不兼容引擎的备份',
  'serviceRestore.step2.incompatHidden.other':
    '已隐藏 {{count}} 个不兼容引擎的备份',
  'serviceRestore.step2.refreshErrorTitle': '无法刷新备份列表',
  'serviceRestore.step2.refreshErrorDescription':
    '当前显示的是此前加载的备份列表。{{detail}}',
  'serviceRestore.step2.legacySnapshotsTitle': '部分 WAL-G 备份需要重新扫描',
  'serviceRestore.step2.legacySnapshotsDescription':
    '这些条目仅指向共享仓库路径。请更新目标 Web.Casa 服务器并刷新列表，以选择单个快照。',
  'serviceRestore.step2.selectSourceHint': '请先选择一个存储源以列出其备份。',
  'serviceRestore.step2.addSourceHint': '请先添加存储源以列出其备份。',
  'serviceRestore.step2.waitSourceHint': '存储源就绪后将在此列出备份。',
  'serviceRestore.step2.loadErrorTitle': '无法从此存储源加载备份',
  'serviceRestore.step2.loadErrorUnavailable':
    '无法加载此存储源上的备份。请检查网络连接，确认 S3 端点与存储桶路径正确后重试。',
  'serviceRestore.step2.clearFilter': '清除筛选',
  'serviceRestore.step2.selectionMissingTitle': '链接指向的备份不在此存储源中',
  'serviceRestore.step2.selectionMissingDescription':
    '打开此页面时指定的备份未出现在此存储源的 {{serviceType}} 备份列表中。它可能已被删除，或位于其他存储源中。请在下方重新选择备份。',
  'serviceRestore.step2.selectedLocation': '已选择：{{location}}',
  'serviceRestore.step2.noLocation': '（无路径）',
  'serviceRestore.step2.crossServicePrefix': '此备份由',
  'serviceRestore.step2.crossServiceMiddle': '生成，而非',
  'serviceRestore.step2.crossServiceSuffix':
    '。请确认你确实要将其他服务的数据恢复到此服务。',

  // 备份列表空状态（own-backups.ts）
  'serviceRestore.backupList.noMatch': '没有符合当前筛选条件的备份。',
  'serviceRestore.backupList.emptyOwn': '此数据库尚无备份。',
  'serviceRestore.backupList.emptySource': '此存储源上没有兼容的备份。',

  // 备份表格与分页
  'serviceRestore.backupTable.groupAria': '要恢复的备份',
  'serviceRestore.backupTable.colSelect': '选择',
  'serviceRestore.backupTable.colOriginService': '源服务',
  'serviceRestore.backupTable.colCreated': '创建时间',
  'serviceRestore.backupTable.colFormat': '格式',
  'serviceRestore.backupTable.colSize': '大小',
  'serviceRestore.backupTable.colSource': '来源',
  'serviceRestore.backupTable.colState': '状态',
  'serviceRestore.backupTable.sourceTracked': '已记录',
  'serviceRestore.backupTable.previouslyDiscovered': '此前发现',
  'serviceRestore.backupTable.selectAria': '选择 {{time}} 的备份进行恢复',
  'serviceRestore.backupTable.selectAriaUnknown': '选择时间未知的备份进行恢复',
  'serviceRestore.backupState.completed': '已完成',
  'serviceRestore.backupState.failed': '失败',
  'serviceRestore.backupState.running': '运行中',
  'serviceRestore.backupState.pending': '等待中',
  'serviceRestore.backupState.cancelled': '已取消',
  'serviceRestore.format.unknown': '未知',
  'serviceRestore.pagination.showing':
    '显示第 {{start}}–{{end}} 条，共 {{total}} 个备份',
  'serviceRestore.pagination.previous': '上一页',
  'serviceRestore.pagination.next': '下一页',

  // 步骤 3：恢复模式
  'serviceRestore.step3.title': '恢复模式',
  'serviceRestore.step3.description': '选择恢复后数据的写入目标。',
  'serviceRestore.step3.capsErrorTitle': '无法加载恢复选项',
  'serviceRestore.step3.capsErrorDescription':
    '{{detail}} 在恢复选项加载完成前，恢复模式将保持禁用。',
  'serviceRestore.mode.inPlace.title': '原地恢复',
  'serviceRestore.mode.inPlace.badge': '破坏性操作',
  'serviceRestore.mode.inPlace.descPrefix': '覆盖',
  'serviceRestore.mode.inPlace.descSuffix': '上的当前数据。',
  'serviceRestore.mode.newService.title': '克隆到新服务',
  'serviceRestore.mode.newService.descPrefix': '创建与',
  'serviceRestore.mode.newService.descSuffix':
    '同级的新服务并写入恢复数据，原服务不受影响。',
  'serviceRestore.mode.pitr.title': '时间点恢复（PITR）',
  'serviceRestore.mode.pitr.descMariadb':
    '通过重放归档的 binlog 恢复到指定时间点，需要物理基础备份（mariadb-backup）。',
  'serviceRestore.mode.pitr.descPostgres':
    '通过重放 WAL 恢复到指定时间点，需要 WAL-G 备份。',
  'serviceRestore.mode.pitr.unavailableMariadbDump':
    '所选备份为逻辑转储，不支持 PITR。',
  'serviceRestore.mode.pitr.unavailablePgDump':
    '所选备份为 pg_dump，不支持 PITR。',
  'serviceRestore.newService.nameLabel': '新服务名称',
  'serviceRestore.newService.orphanHintPrefix': '新服务将继承',
  'serviceRestore.newService.orphanHintSuffix':
    '的连接配置。对于此类物理备份，这些配置必须与源服务器的数据库名、用户名和密码一致。',
  'serviceRestore.newService.suggestedPrefix':
    '建议名称：{{suggested}}。新服务将使用与',
  'serviceRestore.newService.suggestedSuffix': '相同的镜像和凭据。',
  'serviceRestore.pitr.targetTimeLabel': '目标时间（UTC）',
  'serviceRestore.pitr.replayMariadb':
    'MariaDB 将从基础备份开始重放归档的 binlog 直至此时间点。',
  'serviceRestore.pitr.replayPostgres':
    'PostgreSQL 将从基础备份开始重放归档的 WAL 直至此时间点。',
  'serviceRestore.pitr.toNewServiceLabel': '恢复到新服务（不影响 {{name}}）',
  'serviceRestore.confirm.warningPrefix': '此操作将',
  'serviceRestore.confirm.warningEmphasis': '覆盖',
  'serviceRestore.confirm.warningMiddle': '目标服务',
  'serviceRestore.confirm.warningSuffix':
    '上的现有数据。服务将短暂不可用，请输入服务名称以确认。',
  'serviceRestore.confirm.typePrefix': '输入',
  'serviceRestore.confirm.typeSuffix': '以确认',

  // 步骤 4：计划预览
  'serviceRestore.step4.title': '预览执行计划',
  'serviceRestore.step4.description':
    '恢复编排器将按以下顺序执行操作，请在确认前仔细核对。',
  'serviceRestore.step4.computing': '正在计算恢复计划…',
  'serviceRestore.step4.errorTitle': '无法预览恢复计划',
  'serviceRestore.step4.retryPreview': '重试预览',
  'serviceRestore.step4.badgeDestructive': '破坏性',
  'serviceRestore.step4.badgeNonDestructive': '非破坏性',
  'serviceRestore.step4.targetLabel': '目标：',
  'serviceRestore.step4.cannotProceed': '无法继续：',
  'serviceRestore.step4.resolvedLocation': '将使用解析后的路径：',
  'serviceRestore.step4.stepsHeading': '执行步骤',

  // 启动失败、操作栏、变更与通知
  'serviceRestore.startError.title': '无法启动恢复',
  'serviceRestore.mutation.startErrorTitle': '启动恢复失败',
  'serviceRestore.mutation.planErrorTitle': '生成恢复计划失败',
  'serviceRestore.actions.cancel': '取消',
  'serviceRestore.actions.startRestore': '开始恢复',
  'serviceRestore.actions.retry': '重试',
  'serviceRestore.actions.backToDatabases': '返回数据库列表',
  'serviceRestore.toast.startedTitle': '恢复任务已启动',
  'serviceRestore.toast.startedDescription':
    '任务 #{{runId}}（阶段：{{phase}}）。',
  'serviceRestore.toast.alreadyActiveTitle': '此数据库已有正在运行的恢复任务',
  'serviceRestore.toast.alreadyActiveFollowing':
    '已改为跟踪任务 #{{runId}}，未启动新任务。',
  'serviceRestore.toast.alreadyActiveLookup':
    '正在查找运行中的恢复任务，未启动新任务。',
  'serviceRestore.toast.cancellingTitle': '正在取消恢复',
  'serviceRestore.toast.cancellingDescription':
    '任务 #{{runId}} 将在下一次检查点停止，并清理已暂存的内容。',
  'serviceRestore.toast.completedTitle': '恢复已完成',
  'serviceRestore.toast.completedIntoTarget': '已恢复到 {{target}}。',
  'serviceRestore.toast.completedOntoService': '已恢复至 {{target}}。',
  'serviceRestore.toast.serviceFallback': '服务 {{id}}',
  'serviceRestore.toast.databaseFallback': '该数据库',
  'serviceRestore.toast.failedTitle': '恢复失败',
  'serviceRestore.toast.cancelledTitle': '恢复已取消',
  'serviceRestore.toast.interruptedTitle': '恢复已中断',

  // 破坏性恢复确认弹窗
  'serviceRestore.dialog.title': '确认覆盖线上数据库？',
  'serviceRestore.dialog.descPrefix': '此恢复操作将停止',
  'serviceRestore.dialog.serviceFallback': '该服务',
  'serviceRestore.dialog.descSuffix':
    '并用所选备份替换其全部数据。自该备份创建以来写入的所有数据都将永久丢失，且此操作无法撤销。',
  'serviceRestore.dialog.crossServicePrefix': '该备份由',
  'serviceRestore.dialog.anotherServiceFallback': '其他服务',
  'serviceRestore.dialog.crossServiceSuffix':
    '生成，而非当前服务：确认后将在审计日志中明确记录此次跨服务恢复。',
  'serviceRestore.dialog.goBack': '返回',
  'serviceRestore.dialog.starting': '正在启动恢复…',
  'serviceRestore.dialog.confirmOverwrite': '确认覆盖数据库',

  // 骨架屏
  'serviceRestore.skeleton.pageAria': '正在加载恢复选项',
  'serviceRestore.skeleton.backupsAria': '正在加载备份列表',

  // 活跃恢复横幅（ActiveRestoreBanner.tsx & run-context.ts）
  'restoreBanner.newServiceTitle': '正在将备份恢复到新数据库 {{name}}',
  'restoreBanner.newServiceDescription':
    '当前数据库仅作为模板，其数据不会被修改。当前步骤：{{phase}}。',
  'restoreBanner.inPlaceTitle': '恢复任务正在替换此数据库的数据',
  'restoreBanner.inPlaceDescription':
    '在恢复完成前，数据库可能不可用或仅显示部分数据。当前步骤：{{phase}}。',
  'restoreBanner.restoringFromPrefix': '恢复自',
  'restoreBanner.restoringFromSuffix': '。',
  'restoreBanner.followRestore': '查看恢复进度',

  // 恢复任务跟踪面板（RunTrackingPanel.tsx、restore-state.ts、run-context.ts）
  'restoreTracking.phase.prepare': '准备',
  'restoreTracking.phase.download': '下载备份',
  'restoreTracking.phase.provision': '创建资源',
  'restoreTracking.phase.waiting_for_node': '等待节点',
  'restoreTracking.phase.restore': '恢复数据',
  'restoreTracking.phase.recover': '重放 WAL',
  'restoreTracking.phase.outcome_unknown': '向节点确认恢复结果',
  'restoreTracking.phase.verify': '校验',
  'restoreTracking.phase.completed': '已完成',
  'restoreTracking.attach.alreadyActive':
    '此数据库已有正在运行的恢复任务，因此未启动新任务，已改为跟踪任务 #{{runId}}。',
  'restoreTracking.attach.reattached':
    '正在跟踪此数据库已在进行中的恢复任务 #{{runId}}。',
  'restoreTracking.header.mode': '模式',
  'restoreTracking.header.runNumber': '任务 #{{runId}}',
  'restoreTracking.header.copyRunId': '复制任务 ID',
  'restoreTracking.status.loading': '加载状态中',
  'restoreTracking.status.pending': '等待中',
  'restoreTracking.status.running': '运行中',
  'restoreTracking.status.completed': '已完成',
  'restoreTracking.status.failed': '已失败',
  'restoreTracking.status.cancelled': '已取消',
  'restoreTracking.status.interrupted': '已中断',
  'restoreTracking.status.unknown': '状态未知',
  'restoreTracking.status.notFound': '未找到',
  'restoreTracking.sourceBackup.restoringFrom': '恢复自',
  'restoreTracking.sourceBackup.takenPrefix': '创建于',
  'restoreTracking.sourceBackup.shortLabel': '备份 #{{id}}',
  'restoreTracking.sourceBackup.numericLabel': '备份 {{id}}',
  'restoreTracking.sourceBackup.deletedNote': '该备份此后已被删除。',
  'restoreTracking.sourceBackup.untrackedNote':
    '在存储源中发现的备份，本实例未记录其元数据。',
  'restoreTracking.sourceBackup.unknownLabel': '未知备份',
  'restoreTracking.problem.noStatusConfirmed': '尚未确认任何状态。',
  'restoreTracking.problem.lastConfirmed':
    '上次确认阶段：{{phase}}，{{time}}。',
  'restoreTracking.problem.staleTitle': '无法刷新恢复状态',
  'restoreTracking.problem.staleDescription':
    '无法刷新恢复状态，恢复任务可能仍在后台运行。{{last}}',
  'restoreTracking.problem.forbiddenTitle': '无权读取此恢复任务',
  'restoreTracking.problem.forbiddenDescription':
    '你可能需要重新登录，或者当前账号无权查看此数据库的恢复记录。恢复任务可能仍在运行。由于页面地址中保留了任务 ID，重新登录后会自动恢复跟踪。{{last}}',
  'restoreTracking.problem.notFoundTitle': '未找到该恢复任务',
  'restoreTracking.problem.notFoundDescription':
    '此恢复任务已不存在，或链接中的任务 ID 有误。',
  'restoreTracking.phases.loadingAria': '正在加载恢复状态',
  'restoreTracking.phases.lastConfirmedTag': '（上次确认）',
  'restoreTracking.outcomeUnknown.title': '恢复结果未知',
  'restoreTracking.outcomeUnknown.description':
    'Web.Casa 无法连接到执行此恢复任务的工作节点，因此在节点恢复响应前会暂时锁定该数据库。',
  'restoreTracking.interrupted.beforeTitle': '再次恢复之前',
  'restoreTracking.interrupted.beforeDescription':
    '检查数据库是否运行正常且数据符合预期。中断的部分恢复可能导致数据不一致。',
  'restoreTracking.interrupted.checkHealth': '检查数据库健康状态',
  'restoreTracking.interrupted.viewLogs': '查看数据库日志',
  'restoreTracking.interrupted.confirmedCheck':
    '我已检查数据库的健康状态与数据',
  'restoreTracking.interrupted.fallbackMessage':
    'Web.Casa 在“{{phase}}”阶段重启，导致此次恢复中断。数据库可能仅完成部分恢复，请在重试前检查其健康状态和数据完整性。',
  'restoreTracking.outcome.failedTitle': '恢复失败',
  'restoreTracking.outcome.failedFallback':
    '恢复任务 #{{runId}} 失败，未返回错误信息。',
  'restoreTracking.outcome.cancelledTitle': '恢复已取消',
  'restoreTracking.outcome.cancelledFallback': '恢复任务 #{{runId}} 已取消。',
  'restoreTracking.outcome.interruptedTitle': '恢复已中断',
  'restoreTracking.actions.backToService': '返回服务',
  'restoreTracking.actions.openRestored': '打开已恢复的服务',
  'restoreTracking.actions.startNew': '发起新的恢复',
  'restoreTracking.actions.backToSetup': '返回恢复配置',
  'restoreTracking.actions.cancelling': '正在取消…',
  'restoreTracking.actions.cancelRestore': '取消恢复',
  'restoreTracking.actions.releasing': '正在释放…',
  'restoreTracking.actions.releaseDatabase': '释放数据库',
  'restoreTracking.actions.retry': '重试',
  'restoreTracking.cancel.availableHint':
    '恢复任务尚未修改任何现有数据，可以安全取消。如果正在创建新数据库，该数据库会被清理。',
  'restoreTracking.cancel.releaseHint':
    '释放操作会在未知结果的情况下结束当前恢复任务，并允许对此数据库发起新的恢复。数据库可能已部分恢复；若节点只是暂时失联，节点上仍可能正在执行恢复。请先在节点上检查数据库状态。',
  'restoreTracking.cancel.defaultNotCancellable':
    '恢复任务正在写入数据，已无法取消：此时中止会导致数据库处于部分恢复状态。',
  'restoreTracking.cancel.refusalNotCancellableTitle': '此恢复任务已无法取消',
  'restoreTracking.cancel.refusalNotCancellableDescription':
    '任务已开始写入数据。此时中止会导致数据库处于部分恢复状态，因此将继续运行直至完成。',
  'restoreTracking.cancel.refusalNotActiveTitle': '此恢复任务已结束',
  'restoreTracking.cancel.refusalNotActiveDescription': '已没有可取消的任务。',
  'restoreTracking.cancel.refusalFallbackTitle': '无法取消恢复任务',
  'restoreTracking.cancel.refusalFallbackDescription': '服务器未接受取消请求。',
  'restoreTracking.leavePageHint':
    '离开此页面不会中断恢复：任务会继续在服务端运行。随时重新打开此页面地址即可继续跟踪进度。',
} as const satisfies Record<keyof typeof enServicesRestore, string>
