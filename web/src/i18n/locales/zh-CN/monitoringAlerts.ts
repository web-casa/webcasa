// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enMonitoringAlerts } from '../en/monitoringAlerts'

export const zhCNMonitoringAlerts = {
  // Monitoring sections
  'monitoringSettings.section.alarms': '告警记录',
  'monitoringSettings.section.rules': '告警规则',
  'monitoringSettings.section.alerts': '事件开关',
  'monitoringSettings.section.notifications': '通知偏好',
  'monitoringSettings.section.server': '服务器监控',
  'monitoringSettings.fallbackTitle': '告警',
  'monitoringSettings.loadError': '加载偏好设置失败',

  // Monitoring settings groups
  'monitoringSettings.group.serviceHealth.title': '服务健康',
  'monitoringSettings.group.serviceHealth.description':
    '选择哪些部署和运行时事件触发告警。',
  'monitoringSettings.group.domainMonitoring.title': '域名监控',
  'monitoringSettings.group.domainMonitoring.description':
    '在域名或证书即将到期前收到通知。',
  'monitoringSettings.group.backupMonitoring.title': '备份监控',
  'monitoringSettings.group.backupMonitoring.description':
    '选择哪些备份事件触发通知。',
  'monitoringSettings.group.routeMonitoring.title': '路由监控',
  'monitoringSettings.group.deliveryPreferences.title': '通知投递偏好',
  'monitoringSettings.group.deliveryPreferences.description':
    '作用于所有项目的实例级偏好设置。通知发送目标请在「设置 → 通知」中的提供商与路由规则里配置。',
  'monitoringSettings.group.weeklyDigest.title': '每周摘要',

  // Project / service alerts form
  'monitoringSettings.project.deploymentFailures': '部署失败',
  'monitoringSettings.project.buildErrors': '构建错误',
  'monitoringSettings.project.runtimeErrors': '运行时错误',
  'monitoringSettings.project.errorThreshold': '错误阈值（每分钟）',
  'monitoringSettings.project.timeWindow': '时间窗口（分钟）',
  'monitoringSettings.project.save': '保存服务告警设置',

  // Domain alerts form
  'monitoringSettings.domain.sslExpiration': 'SSL 证书到期',
  'monitoringSettings.domain.daysBeforeExpiration': '提前提醒天数',
  'monitoringSettings.domain.domainExpiration': '域名到期提醒',
  'monitoringSettings.domain.dnsChanges': 'DNS 配置变更',
  'monitoringSettings.domain.save': '保存域名告警设置',

  // Backup alerts form
  'monitoringSettings.backup.success': '备份成功',
  'monitoringSettings.backup.successDescription': '备份顺利完成时接收通知',
  'monitoringSettings.backup.failures': '备份失败',
  'monitoringSettings.backup.s3ConnectionIssues': 'S3 连接异常',
  'monitoringSettings.backup.retentionViolations': '保留策略违规',
  'monitoringSettings.backup.save': '保存备份告警设置',

  // Route alerts form
  'monitoringSettings.route.downtime': '路由不可用',
  'monitoringSettings.route.loadBalancerIssues': '负载均衡异常',
  'monitoringSettings.route.save': '保存路由告警设置',

  // Delivery preferences form
  'monitoringSettings.delivery.email': '邮件通知',
  'monitoringSettings.delivery.slack': 'Slack 通知',
  'monitoringSettings.delivery.slackDescription':
    'Slack 消息由 Slack 通知提供商统一投递，适用于所有项目。',
  'monitoringSettings.delivery.addSlackProvider': '添加 Slack 提供商',
  'monitoringSettings.delivery.batchNotifications': '合并相似通知',
  'monitoringSettings.delivery.batchNotificationsDescription':
    '将相似告警合并发送以减少打扰',
  'monitoringSettings.delivery.minimumSeverity': '最低告警级别',
  'monitoringSettings.delivery.minimumSeverityPlaceholder': '选择最低告警级别',
  'monitoringSettings.delivery.severityCritical': '仅严重',
  'monitoringSettings.delivery.severityWarning': '警告及严重',
  'monitoringSettings.delivery.severityInfo': '全部通知',
  'monitoringSettings.delivery.minimumSeverityDescription':
    '仅接收达到或高于该严重级别的告警',
  'monitoringSettings.delivery.save': '保存偏好设置',

  // Weekly digest form
  'monitoringSettings.digest.intro':
    '每周接收一份涵盖服务活动、性能与健康指标的综合摘要',
  'monitoringSettings.digest.enable': '启用每周摘要',
  'monitoringSettings.digest.enableDescription':
    '每周通过邮件获取服务洞察与运行指标',
  'monitoringSettings.digest.sendDay': '发送日期',
  'monitoringSettings.digest.sendDayPlaceholder': '选择发送日期',
  'monitoringSettings.digest.dayMonday': '周一',
  'monitoringSettings.digest.dayFriday': '周五',
  'monitoringSettings.digest.daySunday': '周日',
  'monitoringSettings.digest.sendDayDescription': '每周发送摘要的星期日期',
  'monitoringSettings.digest.sendTime': '发送时间（24 小时制）',
  'monitoringSettings.digest.sendTimeDescription': '发送摘要的具体时间',
  'monitoringSettings.digest.sections': '摘要内容模块',
  'monitoringSettings.digest.sectionsDescription':
    '选择每周摘要中要包含的数据模块',
  'monitoringSettings.digest.sectionPerformance': '性能指标',
  'monitoringSettings.digest.sectionDeployments': '部署动态',
  'monitoringSettings.digest.sectionErrors': '错误汇总',
  'monitoringSettings.digest.sectionFunnels': '漏斗分析',
  'monitoringSettings.digest.sectionProjects': '服务更新',
  'monitoringSettings.digest.save': '保存摘要设置',
  'monitoringSettings.digest.sendNow': '立即发送摘要',
  'monitoringSettings.digest.sending': '发送中…',
  'monitoringSettings.digest.adminOnlyHint':
    '仅实例管理员可以手动触发发送每周摘要。',
  'monitoringSettings.digest.unsavedSettingsHint':
    '手动触发将使用上次已保存的摘要设置。',
  'monitoringSettings.digest.triggerNoChannels':
    '当前未配置或未启用任何通知渠道，每周摘要未能投递。',
  'monitoringSettings.digest.triggerNoData':
    '过去 7 天内暂无可汇总的活动数据，已跳过本次每周摘要发送。',
  'monitoringSettings.digest.triggerAggregationFailed':
    '汇总每周摘要数据失败，本次未能发送每周摘要。',
  'monitoringSettings.digest.triggerDeliveryFailed':
    '向通知渠道投递每周摘要失败。',
  'monitoringSettings.digest.triggerNotDelivered':
    '每周摘要未能投递到任何通知渠道。',
  'monitoringSettings.digest.triggerSuccess': '每周摘要已发送。',
  'monitoringSettings.digest.triggerSuccessWithCount':
    '每周摘要已发送至 {{count}} 个通知渠道。',
  'monitoringSettings.digest.triggerError': '触发每周摘要失败：{{reason}}',

  // Save toasts
  'monitoringSettings.save.error': '保存{{subject}}失败：{{reason}}',
  'monitoringSettings.save.project.loading': '正在保存服务告警设置…',
  'monitoringSettings.save.project.success': '服务告警设置保存成功',
  'monitoringSettings.save.project.subject': '服务告警设置',
  'monitoringSettings.save.domain.loading': '正在保存域名告警设置…',
  'monitoringSettings.save.domain.success': '域名告警设置保存成功',
  'monitoringSettings.save.domain.subject': '域名告警设置',
  'monitoringSettings.save.backup.loading': '正在保存备份告警设置…',
  'monitoringSettings.save.backup.success': '备份告警设置保存成功',
  'monitoringSettings.save.backup.subject': '备份告警设置',
  'monitoringSettings.save.route.loading': '正在保存路由告警设置…',
  'monitoringSettings.save.route.success': '路由告警设置保存成功',
  'monitoringSettings.save.route.subject': '路由告警设置',
  'monitoringSettings.save.delivery.loading': '正在保存通知投递偏好…',
  'monitoringSettings.save.delivery.success': '通知投递偏好已保存',
  'monitoringSettings.save.delivery.subject': '通知投递偏好',
  'monitoringSettings.save.digest.loading': '正在保存每周摘要设置…',
  'monitoringSettings.save.digest.success': '每周摘要设置保存成功',
  'monitoringSettings.save.digest.subject': '每周摘要设置',

  // Validation messages (schemas.ts)
  'monitoringSettings.validation.errorThresholdRequired': '必须填写错误阈值',
  'monitoringSettings.validation.timeWindowRequired': '必须填写时间窗口',
  'monitoringSettings.validation.daysBeforeExpirationRequired':
    '必须填写提前提醒天数',
  'monitoringSettings.validation.min': '不能小于 {{min}}',
  'monitoringSettings.validation.max': '不能大于 {{max}}',
  'monitoringSettings.validation.invalidTimeFormat':
    '时间格式无效（需为 HH:MM）',

  // Disk health card & helpers
  'diskHealth.title': '磁盘健康',
  'diskHealth.description': '软件 RAID 阵列状态与磁盘损耗 / 介质错误（SMART）',
  'diskHealth.loadError': '无法加载磁盘健康状态。',
  'diskHealth.raid.degraded.one': '已降级 · {{count}} 个成员盘缺失或故障',
  'diskHealth.raid.degraded.other': '已降级 · {{count}} 个成员盘缺失或故障',
  'diskHealth.raid.healthy': '所有成员盘在线',
  'diskHealth.alertNote':
    '当阵列降级、磁盘损耗超过 {{percent}}% 或出现任意介质错误时触发告警。',
  'diskHealth.summary.notReported': '未上报',
  'diskHealth.summary.raidDegraded.one':
    '{{total}} 个 RAID 阵列中有 {{degraded}} 个降级',
  'diskHealth.summary.raidDegraded.other':
    '{{total}} 个 RAID 阵列中有 {{degraded}} 个降级',
  'diskHealth.summary.raidHealthy.one': '{{total}} 个 RAID 阵列正常',
  'diskHealth.summary.raidHealthy.other': '{{total}} 个 RAID 阵列正常',
  'diskHealth.summary.drivesRead.one': '已读取 {{read}} / {{detected}} 块磁盘',
  'diskHealth.summary.drivesRead.other':
    '已读取 {{read}} / {{detected}} 块磁盘',
  'diskHealth.summary.noneFound': '未发现阵列或磁盘',
  'diskHealth.drive.worn': '损耗 {{percent}}%',
  'diskHealth.drive.mediaErrors.one': '{{count}} 个介质错误',
  'diskHealth.drive.mediaErrors.other': '{{count}} 个介质错误',
  'diskHealth.drive.written': '已写入 {{bytes}}',
  'diskHealth.drive.noSmartData': '无 SMART 数据',

  // Node alert rules (NodeAlertRules, AddNodeAlertRuleDialog, node-alert-rules.ts)
  'nodeAlertRules.titleControlPlane': '平台告警规则',
  'nodeAlertRules.titleWorker': '告警规则',
  'nodeAlertRules.descriptionControlPlane':
    '控制平面针对自身触发的告警，涵盖代理健康状态及文件描述符（套接字）耗尽风险。默认规则在启动时自动初始化，可在此调整阈值或关闭开关，也可以新增 CPU、内存和磁盘使用率规则。平台刻意不提供删除按钮：默认规则在每次重启时都会重新初始化，因此只有停用才会持久生效。',
  'nodeAlertRules.descriptionWorker':
    '当此工作节点的 CPU、内存或磁盘资源不足时触发告警。每个指标对应一条规则；当使用率在设定时间内持续超出阈值时即会触发。',
  'nodeAlertRules.subjectControlPlane': '控制平面',
  'nodeAlertRules.subjectWorker': '此工作节点',
  'nodeAlertRules.addRecommended': '添加推荐告警',
  'nodeAlertRules.addRule': '添加告警规则',
  'nodeAlertRules.emptyControlPlane':
    '控制平面节点暂无告警规则。默认规则会在下次服务启动时自动初始化，你也可以立即添加。',
  'nodeAlertRules.emptyWorker':
    '此工作节点暂无告警规则。你可以手动添加，或点击「添加推荐告警」在指标超过 {{recommended}} 时收到通知。',
  'nodeAlertRules.col.rule': '规则',
  'nodeAlertRules.col.firesWhen': '触发条件',
  'nodeAlertRules.col.for': '持续时间',
  'nodeAlertRules.col.severity': '严重级别',
  'nodeAlertRules.col.enabled': '启用',
  'nodeAlertRules.thresholdAria': '{{name}} 的阈值',
  'nodeAlertRules.disableAria': '禁用 {{name}}',
  'nodeAlertRules.enableAria': '启用 {{name}}',
  'nodeAlertRules.deleteAria': '删除 {{name}}',
  'nodeAlertRules.defaultRuleProtected': '默认规则：请停用而非删除',
  'nodeAlertRules.deleteResourceType': '告警规则',
  'nodeAlertRules.deleteConsequences':
    '在重新添加规则前，将不再检查此工作节点的该项指标。',
  'nodeAlertRules.error.updateFailed': '更新告警规则失败',
  'nodeAlertRules.error.createFailed': '添加告警规则失败',
  'nodeAlertRules.error.deleteFailed': '删除告警规则失败',
  'nodeAlertRules.toast.thresholdUpdated':
    '{{name}}：阈值已设置为 {{threshold}}',
  'nodeAlertRules.toast.enabled': '{{name}} 已启用',
  'nodeAlertRules.toast.disabled': '{{name}} 已禁用',
  'nodeAlertRules.toast.added': '已添加告警规则「{{name}}」',
  'nodeAlertRules.toast.deleted': '已删除告警规则「{{name}}」',
  'nodeAlertRules.toast.recommendedAdded.one':
    '已添加 {{count}} 条推荐告警规则',
  'nodeAlertRules.toast.recommendedAdded.other':
    '已添加 {{count}} 条推荐告警规则',
  'nodeAlertRules.metric.cpuPercent': 'CPU 使用率',
  'nodeAlertRules.metric.memoryPercent': '内存使用率',
  'nodeAlertRules.metric.diskPercent': '磁盘使用率',
  'nodeAlertRules.metric.fdPercent': '系统文件描述符使用率',
  'nodeAlertRules.metric.processFdPercent': '进程文件描述符使用率',
  'nodeAlertRules.metric.proxyErrorRate': '代理 5xx 错误率',
  'nodeAlertRules.metric.proxyP99Latency': '代理 P99 延迟',
  'nodeAlertRules.severity.warning': '警告',
  'nodeAlertRules.severity.critical': '严重',
  'nodeAlertRules.addDialog.title': '添加告警规则',
  'nodeAlertRules.addDialog.description':
    '当{{subject}}的资源使用率持续超出阈值时触发告警。每个指标仅支持一条规则；如需调整阈值，请编辑现有规则。',
  'nodeAlertRules.addDialog.metricLabel': '指标',
  'nodeAlertRules.addDialog.noMetricLeft': 'CPU、内存和磁盘均已配置告警规则。',
  'nodeAlertRules.addDialog.nameLabel': '名称',
  'nodeAlertRules.addDialog.comparatorLabel': '触发条件',
  'nodeAlertRules.addDialog.thresholdLabel': '阈值 (%)',
  'nodeAlertRules.addDialog.forMinutesLabel': '持续时间（分钟）',
  'nodeAlertRules.addDialog.forMinutesDescription':
    '条件需持续满足的时间，填 0 表示立即触发。',
  'nodeAlertRules.addDialog.severityLabel': '严重级别',
  'nodeAlertRules.addDialog.submit': '添加规则',
  'nodeAlertRules.validation.nameRequired': '请输入规则名称',
  'nodeAlertRules.validation.nameMax': '最多输入 {{max}} 个字符',
  'nodeAlertRules.validation.thresholdNumber': '请输入数字',
  'nodeAlertRules.validation.thresholdRange': '必须介于 0 到 100 之间',
  'nodeAlertRules.validation.forMinutesNumber': '请输入分钟数',
  'nodeAlertRules.validation.forMinutesInt': '请使用整数分钟',
  'nodeAlertRules.validation.forMinutesMin': '不能为负数',
  'nodeAlertRules.validation.forMinutesMax': '最多 {{max}} 分钟（1 天）',

  // Error alert rules management (AlertRulesManagement)
  'alertRulesMgmt.trigger.newIssue': '新问题',
  'alertRulesMgmt.trigger.regression': '问题回归',
  'alertRulesMgmt.trigger.frequency': '发生频率',
  'alertRulesMgmt.trigger.newUser': '新受影响用户',
  'alertRulesMgmt.trigger.userCount': '受影响用户数',
  'alertRulesMgmt.trigger.statusChange': '状态变更',
  'alertRulesMgmt.priority.critical': '严重',
  'alertRulesMgmt.priority.high': '高',
  'alertRulesMgmt.priority.normal': '普通',
  'alertRulesMgmt.priority.low': '低',
  'alertRulesMgmt.triggerConfig.frequency':
    '阈值：{{count}} 次事件 / {{window}} 分钟',
  'alertRulesMgmt.triggerConfig.userCount': '用户数阈值：{{threshold}}',
  'alertRulesMgmt.error.updateFailed': '更新告警规则失败',
  'alertRulesMgmt.error.deleteFailed': '删除告警规则失败',
  'alertRulesMgmt.toast.deleted': '告警规则已删除',
  'alertRulesMgmt.emptyServices.title': '未找到服务',
  'alertRulesMgmt.emptyServices.description':
    '错误告警规则归属于具体服务，请先创建服务后再进行配置。',
  'alertRulesMgmt.emptyServices.action': '创建服务',
  'alertRulesMgmt.projectHeader.title': '错误告警',
  'alertRulesMgmt.projectHeader.description':
    '当此服务的错误命中规则（如新问题、回归或异常激增）时及时收到通知。',
  'alertRulesMgmt.globalHeader.title': '错误告警规则',
  'alertRulesMgmt.globalHeader.descriptionNoProject':
    '配置在错误满足特定条件时触发通知的规则。每条规则作用于单个项目。',
  'alertRulesMgmt.globalHeader.descriptionPrefix':
    '配置在错误满足特定条件时触发通知的规则。每条规则作用于单个项目；当前显示：',
  'alertRulesMgmt.globalHeader.descriptionSuffix': '。',
  'alertRulesMgmt.serviceSelectAria': '服务',
  'alertRulesMgmt.serviceSelectPlaceholder': '选择服务',
  'alertRulesMgmt.addRule': '添加规则',
  'alertRulesMgmt.emptyRules.title': '尚未配置告警规则',
  'alertRulesMgmt.emptyRules.description':
    '创建第一条错误告警规则，在错误满足特定条件时及时收到通知。',
  'alertRulesMgmt.disableAria': '禁用 {{name}}',
  'alertRulesMgmt.enableAria': '启用 {{name}}',
  'alertRulesMgmt.actionsAria': '{{name}} 的操作',
  'alertRulesMgmt.cooldown': '冷却时间：{{minutes}} 分钟',
  'alertRulesMgmt.deleteResourceType': '告警规则',
  'alertRulesMgmt.deleteConsequences': '删除后将立即停止发送相关通知。',

  // Recovery action dialog
  'recoveryAction.redeploy.title': '确认重新部署 #{{id}}？',
  'recoveryAction.redeploy.description':
    '使用当前环境变量和同一来源（提交、镜像或静态产物）发起一次新的部署。在新部署就绪前，当前线上版本将继续提供服务。',
  'recoveryAction.redeploy.confirm': '重新部署',
  'recoveryAction.redeploy.success': '已开始重新部署 #{{id}}',
  'recoveryAction.redeploy.errorTitle': '重新部署 #{{id}} 失败',
  'recoveryAction.rollback.title': '确认回滚至 #{{id}}？',
  'recoveryAction.rollback.descriptionLive':
    '#{{id}} 当前仍在承接流量。回滚会基于该版本启动一次新部署，并将其重新设为最新部署。',
  'recoveryAction.rollback.descriptionInactive':
    '基于 #{{id}} 的镜像启动一次新部署，并在就绪后将流量切换至该版本。',
  'recoveryAction.rollback.confirm': '回滚',
  'recoveryAction.rollback.success': '已开始回滚至 #{{id}}',
  'recoveryAction.rollback.errorTitle': '回滚至 #{{id}} 失败',
  'recoveryAction.restartContainer.title': '确认重启容器 {{name}}？',
  'recoveryAction.restartContainer.description':
    '原地重启该容器。容器恢复启动期间，发往它的请求可能会短暂失败。',
  'recoveryAction.restartContainer.confirm': '重启',
  'recoveryAction.restartContainer.success': '容器 {{name}} 已重启',
  'recoveryAction.restartContainer.errorTitle': '重启容器 {{name}} 失败',

  // No node samples empty state
  'noNodeSamples.controlPlane.title': '当前时间窗口内暂无服务器采样数据',
  'noNodeSamples.controlPlane.description':
    '最近 {{range}} 内未记录到此主机的 CPU、内存、磁盘或网络采样数据。采样器运行在 webcasa serve 内部，每 {{interval}} 写入一次数据，新安装实例启动后很快就会出现数据。若仍无数据，请检查 webcasa serve 是否正常运行，并核对采集设置。',
  'noNodeSamples.worker.title': '当前时间窗口内暂无工作节点采样数据',
  'noNodeSamples.worker.description':
    '最近 {{range}} 内未记录到此工作节点的 CPU、内存或磁盘采样数据。节点代理会在每次心跳时（约每 30 s）上报资源状态，新加入的工作节点通常在一分钟内即可显示数据。若仍无数据，请检查工作节点上的 webcasa agent 是否正常运行并能连通控制平面，同时核对采集设置。',
  'noNodeSamples.action': '指标监控设置',
  'serverMon.cpuUsage': 'CPU 使用率',
  'serverMon.cpuAllNodesDesc': '各节点全核占用率的平均值',
  'serverMon.cpuHostDesc': '{{host}} 全部核心',
  'serverMon.memoryUsage': '内存使用率',
  'serverMon.memoryDesc': '已用内存（不含可回收缓存）',
  'serverMon.diskSpace': '磁盘空间',
  'serverMon.peakSub': '最近 {{range}} 峰值 {{value}}（{{time}}）',
  'serverMon.usedOfTotal': '{{used}} / {{total}}',
  'serverMon.reclaimable': '可回收 {{size}}',
  'serverMon.inUse': '· 使用中 {{active}}/{{total}}',
  'serverMon.slice.images': '镜像',
  'serverMon.slice.containers': '容器',
  'serverMon.slice.volumes': '数据卷',
  'serverMon.slice.build_cache': '构建缓存',
  'serverMon.disk.free': '剩余 {{size}}',
  'serverMon.disk.insufficient':
    '{{free}} · 正在收集历史数据以预测增长（需 {{hours}} 小时）',
  'serverMon.disk.steady': '{{free}} · 最近 {{span}} 无持续增长趋势',
  'serverMon.disk.unreliable': '{{free}} · 近期用量波动较大，暂无法预测',
  'serverMon.disk.growing':
    '{{free}} · 最近 {{span}} 日均增长 {{rate}}/天，预计 {{days}} 后写满',
  'serverMon.days.notGrowing': '无增长',
  'serverMon.days.lessThanOne': '不足 1 天',
  'serverMon.days.one': '1 天',
  'serverMon.days.other': '{{count}} 天',
  'serverMon.days.months': '{{count}} 个月',
  'serverMon.days.years': '{{count}} 年',

  // Alarms - localized alarm types & bulk messages
  'alarms.bulk.noneToAcknowledge': '没有可确认的触发中告警',
  'alarms.bulk.noneToResolve': '没有可解决的活动告警',
  'alarms.bulk.acknowledgedOne': '已确认 {{count}} 条告警',
  'alarms.bulk.acknowledgedOther': '已确认 {{count}} 条告警',
  'alarms.bulk.resolvedOne': '已解决 {{count}} 条告警',
  'alarms.bulk.resolvedOther': '已解决 {{count}} 条告警',
  'alarms.selection.allMatching': '所有符合当前筛选条件的活动告警',
  'alarms.selection.count': '已选 {{count}} 条',
  'alarms.type.container_restart': '容器重启',
  'alarms.type.container_oom_killed': '容器内存溢出（OOM）',
  'alarms.type.container_crash': '容器异常退出',
  'alarms.type.high_response_time': '响应耗时过高',
  'alarms.type.outage': '服务不可用',
  'alarms.type.high_cpu': 'CPU 使用率过高',
  'alarms.type.high_memory': '内存使用率过高',
  'alarms.type.deployment_failed': '部署失败',
  'alarms.type.health_check_failed': '健康检查失败',
  'alarms.type.database_metric_threshold': '数据库指标超阈值',
  'alarms.type.container_metric_threshold': '容器指标超阈值',
  'alarms.type.deployment_metric_threshold': '应用指标超阈值',
  'alarms.type.node_metric_threshold': '节点指标超阈值',
  'alarms.type.otel_rate_limited': 'OTLP 采集触发限流',
  'alarms.type.external_service_down': '托管服务离线',
  'alarms.type.backup_failed': '备份失败',
  'alarms.type.tls_renewal_failed': 'TLS 证书续期失败',
  'alarms.type.tls_cert_expiring': 'TLS 证书即将过期',
  'alarms.type.git_provider_connection_down': 'Git 托管平台连接异常',
  'alarms.type.error_tracking_threshold': '错误追踪超阈值',
  'alarms.type.vulnerability_found': '发现安全漏洞',
  'alarms.type.disk_space_low': '磁盘空间不足',
  'alarms.type.node_offline': '节点离线',
  'alarms.type.node_failover': '节点故障转移',
  'alarms.type.node_resource_pressure': '节点资源压力过高',
  'alarms.type.traefik_container_drift': 'Traefik 路由容器漂移',
  'alarms.type.cron_job_failed': '定时任务失败',
  'alarms.type.runtime_probe_failed': '运行时探测失败',
  'alarms.type.runtime_monitoring_lost': '运行时监控失联',
  'alarms.type.dns_resolver_down': 'DNS 解析器异常',
  'alarms.type.dns_sync_stale': 'DNS 同步滞后',
  'alarms.type.dns_query_failures': 'DNS 查询失败率过高',
  'alarms.type.dns_internal_proxy_down': 'DNS 内部代理异常',
  'alarms.type.control_plane_unreachable': '控制面不可达',

  // Alarms page UI copy
  'alarms.summary.active': '活动',
  'alarms.selectServicePlaceholder': '选择服务…',
  'alarms.resource.services': '服务',
  'alarms.silenceOption.1h': '1 小时',
  'alarms.silenceOption.4h': '4 小时',
  'alarms.silenceOption.24h': '24 小时',
  'alarms.silenceOption.7d': '7 天',
  'alarms.silenceOption.hoursFallback': '{{hours}} 小时',
  'alarms.silencedRelative': '静默至 {{time}}',
  'alarms.quickAction.autofix': '自动修复',
  'alarms.quickAction.restart': '重启',
  'alarms.quickAction.redeploy': '重新部署',
  'alarms.action.ack': '确认',
  'alarms.action.acknowledge': '确认',
  'alarms.action.resolve': '解决',
  'alarms.action.silence': '静默',
  'alarms.action.unsilenceNow': '立即取消静默',
  'alarms.toast.acknowledged': '已确认告警',
  'alarms.toast.acknowledgeError': '确认失败：{{reason}}',
  'alarms.toast.resolved': '已解决告警',
  'alarms.toast.resolveError': '解决失败：{{reason}}',
  'alarms.toast.silenced': '告警已静默 {{duration}}',
  'alarms.toast.silenceError': '静默失败：{{reason}}',
  'alarms.toast.unsilenced': '已解除告警静默',
  'alarms.toast.unsilenceError': '取消静默失败：{{reason}}',
  'alarms.bulk.selectAllMatching': '全选符合当前筛选条件的所有告警',
  'alarms.bulk.clearSelection': '取消选择',
  'alarms.bulk.partialError': '{{summary}}，随后失败：{{reason}}',
  'alarms.bulk.remaining':
    '还有 {{count}} 条符合条件的告警待处理，请再次执行以继续。',
  'alarms.bulk.acknowledgeError': '批量确认告警失败',
  'alarms.bulk.resolveError': '批量解决告警失败',
  'alarms.bulkConfirm.acknowledgeTitle': '确认所有匹配的告警？',
  'alarms.bulkConfirm.resolveTitle': '解决所有匹配的告警？',
  'alarms.bulkConfirm.acknowledgeDescription':
    '当前服务中所有符合筛选条件的触发中告警（包括其他分页中的告警）都将被标记为已确认。',
  'alarms.bulkConfirm.resolveDescription':
    '当前服务中所有符合筛选条件的触发中或已确认告警（包括其他分页中的告警）都将被标记为已解决。若条件再次满足，告警会重新触发。',
  'alarms.bulkConfirm.acknowledgeAction': '全部确认',
  'alarms.bulkConfirm.resolveAction': '全部解决',
  'alarms.table.selectAllPageAria': '选择当前页的所有活动告警',
  'alarms.table.selectRowAria': '选择告警 {{title}}',
  'alarms.emptyServices.title': '暂无服务',
  'alarms.emptyServices.description':
    '告警按服务维度记录。部署服务后，其告警历史将显示在此处。',
  'alarms.emptyServices.action': '部署服务',
  'alarms.empty.title': '未找到告警',
  'alarms.empty.descriptionFiltered': '请尝试调整筛选条件以查看更多结果。',
  'alarms.empty.descriptionUnfiltered': '该服务暂无触发过的告警记录。',
  'alarms.pagination.totalOne': '{{count}} 条告警 · ',
  'alarms.pagination.totalOther': '{{count}} 条告警 · ',
  'alarms.pagination.page': '第 {{page}} / {{totalPages}} 页',
  'alarms.pagination.previous': '上一页',
  'alarms.pagination.next': '下一页',
} as const satisfies Record<keyof typeof enMonitoringAlerts, string>
