// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enServicesDetail } from '../en/servicesDetail'

export const zhCNServicesDetail = {
  // ServiceDetail page
  'serviceDetail.breadcrumbs.databases': '数据库',
  'serviceDetail.breadcrumbs.serviceDetails': '服务详情',
  'serviceDetail.fallbackServiceName': '服务',
  'serviceDetail.s3Engine.minioLegacy': 'MinIO（旧版）',

  // Service status labels
  'serviceDetail.status.running': '运行中',
  'serviceDetail.status.stopped': '已停止',
  'serviceDetail.status.pending': '等待中',
  'serviceDetail.status.creating': '创建中',
  'serviceDetail.status.starting': '启动中',
  'serviceDetail.status.failed': '失败',

  // Duration formatting
  'serviceDetail.duration.lessThanSecond': '<1 秒',
  'serviceDetail.duration.seconds': '{{seconds}} 秒',
  'serviceDetail.duration.minutes': '{{minutes}} 分',
  'serviceDetail.duration.minutesSeconds': '{{minutes}} 分 {{seconds}} 秒',
  'serviceDetail.duration.hours': '{{hours}} 小时',
  'serviceDetail.duration.hoursMinutes': '{{hours}} 小时 {{minutes}} 分',

  // Not found / load / refresh errors
  'serviceDetail.notFound.title': '未找到该服务',
  'serviceDetail.notFound.description': '此存储服务不存在，或已被删除。',
  'serviceDetail.notFound.action': '查看全部存储服务',
  'serviceDetail.loadError.title': '无法加载服务',
  'serviceDetail.loadError.description': '此服务可能不存在，或你没有权限查看。',
  'serviceDetail.refreshError.title': '无法刷新服务',
  'serviceDetail.refreshError.description': '当前显示的是上次加载的服务信息。',
  'serviceDetail.refreshError.retryButton': '重试加载服务',

  // Facts
  'serviceDetail.facts.type': '类型',
  'serviceDetail.facts.engine': '引擎',
  'serviceDetail.facts.topology': '拓扑',
  'serviceDetail.facts.topologyCluster': '集群（{{count}}）',
  'serviceDetail.facts.topologyStandalone': '单节点',
  'serviceDetail.facts.health': '健康状态',
  'serviceDetail.facts.created': '创建时间',

  // Linked services popover
  'serviceDetail.linked.count': '已关联 {{count}} 个',
  'serviceDetail.linked.title': '已关联服务',
  'serviceDetail.linked.viewLink': '查看 →',
  'serviceDetail.linked.empty': '尚未关联任何服务。',
  'serviceDetail.linked.searchPlaceholder': '搜索并关联服务…',
  'serviceDetail.linked.noResults': '未找到匹配的服务。',

  // Explore menu
  'serviceDetail.explore.trigger': '浏览与观测',
  'serviceDetail.explore.monitoring': '监控指标',
  'serviceDetail.explore.browseData': '浏览数据',
  'serviceDetail.explore.logs': '日志',
  'serviceDetail.explore.queryPerformance': '查询性能',

  // Actions menu
  'serviceDetail.actions.trigger': '操作',
  'serviceDetail.actions.backup': '立即备份',
  'serviceDetail.actions.restore': '恢复…',
  'serviceDetail.actions.importData': '导入数据…',
  'serviceDetail.actions.upgrade': '升级镜像',
  'serviceDetail.actions.migrateS3': '从其他 S3 服务迁移数据…',
  'serviceDetail.actions.majorUpgrade': '大版本升级…',
  'serviceDetail.actions.stop': '停止',
  'serviceDetail.actions.creating': '创建中…',
  'serviceDetail.actions.start': '启动',

  // Toasts
  'serviceDetail.toast.linkFailed': '关联服务失败',
  'serviceDetail.toast.linked': '服务关联成功',
  'serviceDetail.toast.clusterCreated': '集群创建成功',
  'serviceDetail.toast.clusterCreateFailed': '集群创建失败',
  'serviceDetail.toast.serviceReady': '{{name}} 已就绪并开始接收请求',
  'serviceDetail.toast.serviceInitFailed': '{{name}} 初始化失败',
  'serviceDetail.toast.startFailed': '启动服务失败',
  'serviceDetail.toast.stopFailed': '停止服务失败',
  'serviceDetail.toast.stopped': '服务已停止',
  'serviceDetail.toast.starting': '正在启动 {{name}}…',
  'serviceDetail.toast.started': '{{name}} 已启动',
  'serviceDetail.toast.retryFailedFallback': '重试失败',
  'serviceDetail.toast.clusterRetryInitiated': '已发起集群重试',
  'serviceDetail.toast.clusterRetryFailed': '重试集群失败',
  'serviceDetail.toast.memberRemoved': '集群成员已移除',
  'serviceDetail.toast.removeMemberFailed': '移除集群成员失败',
  'serviceDetail.toast.promotionInitiated': '已发起提升为主节点',
  'serviceDetail.toast.promotionInitiatedDesc':
    'pg_auto_failover 正在降级当前主节点，角色切换后列表将自动更新。',
  'serviceDetail.toast.promoteMemberFailed': '提升集群成员失败',
  'serviceDetail.toast.deleted': '服务已删除',
  'serviceDetail.toast.unexpectedError': '发生未知错误',

  // Cluster section
  'serviceDetail.cluster.creatingTitle': '正在创建集群成员…',
  'serviceDetail.cluster.creatingDescription':
    '集群成员将依次创建，先创建监控节点。下方每行会显示当前进度。',
  'serviceDetail.cluster.failedTitle': '集群创建失败',
  'serviceDetail.cluster.unknownError': '发生未知错误。',
  'serviceDetail.cluster.retrying': '正在重试…',
  'serviceDetail.cluster.membersTitle': '集群成员',
  'serviceDetail.cluster.membersDescription': 'pg_auto_failover 集群节点',
  'serviceDetail.cluster.addReplica': '添加副本节点',
  'serviceDetail.cluster.role.monitor': '监控节点',
  'serviceDetail.cluster.role.primary': '主节点',
  'serviceDetail.cluster.role.replica': '副本节点',
  'serviceDetail.cluster.nodeTag': '（节点 {{nodeId}}）',
  'serviceDetail.cluster.promoteAriaLabel': '将 {{name}} 提升为主节点',
  'serviceDetail.cluster.promoteTitle': '提升为主节点',
  'serviceDetail.cluster.removeAriaLabel': '移除 {{name}}',

  // Cluster member progress (lib/cluster-member-progress.ts)
  'serviceDetail.memberProgress.onNode': '在节点 {{nodeId}} 上',
  'serviceDetail.memberProgress.onControlPlane': '在控制平面上',
  'serviceDetail.memberProgress.failedFallback':
    '供应流程在此成员创建完成前已停止。',
  'serviceDetail.memberProgress.queuedMonitor': '排队中：将最先创建。',
  'serviceDetail.memberProgress.queuedReplica':
    '排队中：将在监控节点就绪后创建。',
  'serviceDetail.memberProgress.waitingForHealth':
    '容器已{{where}}启动，正在等待其接受连接（最多 60 秒）。',
  'serviceDetail.memberProgress.registeringDns': '正在发布集群 DNS 名称。',
  'serviceDetail.memberProgress.joiningCluster': '正在加入集群。',
  'serviceDetail.memberProgress.pullingAndStarting':
    '正在{{where}}拉取镜像并启动容器。',

  // Backups card on ServiceDetail
  'serviceDetail.backups.title': '备份',
  'serviceDetail.backups.description': '此服务保存在各个 S3 存储源中的备份记录',
  'serviceDetail.backups.refreshAriaLabel': '刷新备份列表',
  'serviceDetail.backups.triggerButton': '立即备份',
  'serviceDetail.backups.triggerButtonShort': '备份',
  'serviceDetail.backups.loading': '正在加载备份…',
  'serviceDetail.backups.type.full': '全量',
  'serviceDetail.backups.type.incremental': '增量',
  'serviceDetail.backups.state.completed': '已完成',
  'serviceDetail.backups.state.pending': '等待中',
  'serviceDetail.backups.state.running': '运行中',
  'serviceDetail.backups.state.failed': '失败',
  'serviceDetail.backups.viewButton': '查看',
  'serviceDetail.backups.paginationAriaLabel': '备份列表分页',

  // Major version upgrades card on ServiceDetail
  'serviceDetail.upgrades.title': '大版本升级',
  'serviceDetail.upgrades.description':
    '此服务的 PostgreSQL 大版本升级历史。点击某条记录可查看阶段进度与日志。',
  'serviceDetail.upgrades.phaseLine': '阶段：{{phase}}',
  'serviceDetail.upgrades.status.pending': '等待中',
  'serviceDetail.upgrades.status.running': '运行中',
  'serviceDetail.upgrades.status.in_progress': '进行中',
  'serviceDetail.upgrades.status.completed': '已完成',
  'serviceDetail.upgrades.status.failed': '失败',
  'serviceDetail.upgrades.status.cancelled': '已取消',
  'serviceDetail.upgrades.status.rolled_back': '已回滚',

  // Configuration & environment variables cards
  'serviceDetail.config.title': '配置参数',
  'serviceDetail.config.description': '当前服务配置参数',
  'serviceDetail.config.notSet': '未设置',
  'serviceDetail.config.revealFailed': '查看 {{name}} 失败',
  'serviceDetail.config.hideValue': '隐藏值',
  'serviceDetail.config.revealValue': '显示值',
  'serviceDetail.config.noParameters': '未配置任何参数',
  'serviceDetail.envVars.title': '环境变量',
  'serviceDetail.envVars.description': '预览提供给已关联服务的连接环境变量',
  'serviceDetail.envVars.loading': '正在加载环境变量…',
  'serviceDetail.envVars.loadFailed': '加载环境变量失败',
  'serviceDetail.envVars.footerHint': '这些变量会自动注入到每个已关联的服务中',

  // Stop / Delete / Remove member / Promote dialogs
  'serviceDetail.stopDialog.title': '停止服务',
  'serviceDetail.stopDialog.descriptionPrefix': '确定要停止',
  'serviceDetail.stopDialog.descriptionSuffix':
    '吗？所有已关联的服务在重新启动前都将失去对该服务的访问。',
  'serviceDetail.stopDialog.stopping': '正在停止…',
  'serviceDetail.stopDialog.confirmButton': '停止服务',
  'serviceDetail.delete.failedToast': '删除服务失败',
  'serviceDetail.delete.ariaLabel': '删除 {{name}}',
  'serviceDetail.delete.serviceResourceType': '服务',
  'serviceDetail.delete.serviceConsequences':
    '与此服务关联的所有数据将被永久删除。',
  'serviceDetail.delete.storageResourceType': '存储服务',
  'serviceDetail.delete.storageConsequences':
    '此服务中存储的所有数据将被永久删除，所有已关联的项目都将失去访问权限。',
  'serviceDetail.removeMember.resourceType': '集群成员',
  'serviceDetail.removeMember.verb': '移除',
  'serviceDetail.removeMember.consequencesPrefix':
    '将停止该成员并从 {{serviceName}} 中移除。其容器、数据卷以及该成员的 DNS 记录都会被删除。pg_auto_failover 监控节点会将该节点标记为不可达；如需彻底清理监控视图，请手动执行',
  'serviceDetail.removeMember.consequencesSuffix': '。',
  'serviceDetail.promoteDialog.title': '提升为主节点',
  'serviceDetail.promoteDialog.descriptionPrefix':
    '触发 pg_auto_failover 故障切换，使',
  'serviceDetail.promoteDialog.descriptionSuffix':
    '成为新的主节点。当前主节点将降级为副本节点。切换期间预计会出现短暂的写入不可用（通常仅几秒）。角色协调器会在下一个周期（≤30 秒）刷新角色别名 VIP DNS 记录，使用 FQDN 的应用连接无需重启即可自动切换。',
  'serviceDetail.promoteDialog.promoting': '正在提升…',
  'serviceDetail.promoteDialog.confirmButton': '提升为主节点',

  // ServiceLogIngestionCard
  'serviceDetail.logIngestion.updating': '正在更新日志采集配额…',
  'serviceDetail.logIngestion.updated': '日志采集配额已更新',
  'serviceDetail.logIngestion.updateFailed': '更新日志采集配额失败',

  // Link redeploy helpers (lib/service-link-redeploy.ts)
  'serviceDetail.linkRedeploy.titleLinked': '已关联 {{serviceName}}',
  'serviceDetail.linkRedeploy.titleLinkedApp':
    '已将 {{serviceName}} 关联到 {{appName}}',
  'serviceDetail.linkRedeploy.titleUnlinked': '已取消关联 {{serviceName}}',
  'serviceDetail.linkRedeploy.titleUnlinkedApp':
    '已将 {{serviceName}} 从 {{appName}} 取消关联',
  'serviceDetail.linkRedeploy.effectLinked':
    '其连接环境变量将在应用下次部署时生效。',
  'serviceDetail.linkRedeploy.effectUnlinked':
    '运行中的应用在下次部署前仍会保留原有连接环境变量。',
  'serviceDetail.linkRedeploy.whereUpload': '请重新上传源码以立即应用变更。',
  'serviceDetail.linkRedeploy.whereOtherSources':
    '当前运行的是上传的源码归档，而此服务仅在设置中开启“其他来源”时才接受归档上传。请先开启该选项（或联系管理员开启），然后重新上传源码以立即应用变更。',
  'serviceDetail.linkRedeploy.whereSingle':
    '重新部署 {{name}} 即可立即应用变更。',
  'serviceDetail.linkRedeploy.whereMultiple':
    '重新部署 {{count}} 个环境（{{names}}）即可立即应用变更。',
  'serviceDetail.linkRedeploy.joinDescription': '{{effect}}{{where}}',
  'serviceDetail.linkRedeploy.skip.imageRefUnknown': '其镜像引用未知',
  'serviceDetail.linkRedeploy.skip.staticBundleMissing':
    '其静态资源包已不再保留',
  'serviceDetail.linkRedeploy.skip.uploadedArchive':
    '其来自上传的源码归档，请重新上传',
  'serviceDetail.linkRedeploy.skip.noReusableSource': '没有可复用的构建来源',
  'serviceDetail.linkRedeploy.requestFailed': '请求失败',
  'serviceDetail.linkRedeploy.summary.failed':
    '{{environment}} 重新部署失败：{{reason}}',
  'serviceDetail.linkRedeploy.summary.startedOne':
    '正在重新部署 {{environment}}',
  'serviceDetail.linkRedeploy.summary.startedMany':
    '正在重新部署 {{count}} 个环境',
  'serviceDetail.linkRedeploy.summary.skipped':
    '{{environment}} 未重新部署：{{reason}}',
  'serviceDetail.linkRedeploy.summary.join': '{{acc}}。{{part}}',
  'serviceDetail.linkRedeploy.summary.nothing': '没有需要重新部署的环境',
  'serviceDetail.linkRedeploy.toast.envFetchFailedLinked':
    '{{projectName}}：服务已关联。运行中的应用在重新部署前仍保留原有连接环境变量，请前往该项目的部署页面应用变更。',
  'serviceDetail.linkRedeploy.toast.envFetchFailedUnlinked':
    '{{projectName}}：服务已取消关联。运行中的应用在重新部署前仍保留原有连接环境变量，请前往该项目的部署页面应用变更。',
  'serviceDetail.linkRedeploy.toast.uploadTitle':
    '{{projectName}}：重新上传源码以应用变更',
  'serviceDetail.linkRedeploy.toast.otherSourcesTitle':
    '{{projectName}}：开启“其他来源”以应用变更',
  'serviceDetail.linkRedeploy.toast.redeployTitle':
    '{{projectName}}：重新部署以应用变更',
  'serviceDetail.linkRedeploy.toast.redeployAction': '立即重新部署',
  'serviceDetail.linkRedeploy.toast.redeployError':
    '启动 {{projectName}} 重新部署失败：{{error}}',
  'serviceDetail.linkRedeploy.toast.unknownError': '未知错误',

  // EditServiceDialog & EditServiceForm & env-overrides
  'serviceEdit.dialogTitle': '编辑 {{name}}',
  'serviceEdit.validation.invalidFormat': '{{name}} 格式无效',
  'serviceEdit.validation.required': '{{name}} 为必填项',
  'serviceEdit.toast.updateFailed': '更新服务失败',
  'serviceEdit.toast.updated': '服务更新成功',
  'serviceEdit.image.selectPlaceholder': '选择镜像…',
  'serviceEdit.image.customOption': '自定义镜像…',
  'serviceEdit.image.customPlaceholder': '例如 postgres:18-bookworm',
  'serviceEdit.keepCurrentValue': '留空以保留当前值',
  'serviceEdit.env.unavailableMinio':
    'MinIO 服务不支持容器环境变量覆盖；RustFS 与 Garage 支持此功能。',
  'serviceEdit.env.label': '容器环境变量覆盖',
  'serviceEdit.env.descriptionPrefix':
    '每行填写一个 KEY=VALUE；若值包含换行符，请使用 JSON 字符串加引号。',
  'serviceEdit.env.descriptionSuffix': '保存后会重建容器，原有数据将被保留。',
  'serviceEdit.env.secretHint':
    '敏感值显示为 *** — 保持 *** 不变即可沿用已存储的值，删除该行则会移除对应变量。',
  'serviceEdit.env.error.expectedKeyValue':
    '第 {{line}} 行：应为 KEY=VALUE 格式',
  'serviceEdit.env.error.invalidName':
    '第 {{line}} 行：“{{name}}”不是有效的变量名',
  'serviceEdit.env.error.duplicateName': '第 {{line}} 行：{{name}} 重复设置',
  'serviceEdit.env.error.invalidJsonString':
    '第 {{line}} 行：{{name}} 的引号值不是有效的 JSON 字符串',
  'serviceEdit.saving': '正在保存…',

  // ServiceTlsCard & lib/service-tls.ts
  'serviceTls.cardTitle': '连接加密（TLS）',
  'serviceTls.modeGroupLabel': 'TLS 模式',
  'serviceTls.mode.off.title': '关闭',
  'serviceTls.mode.off.description': '数据库仅接受明文连接。',
  'serviceTls.mode.off.clusterDescription':
    '数据节点使用 pg_auto_failover 的自签名证书：客户端可以加密传输，但无法校验服务器身份，同时接受明文连接。',
  'serviceTls.mode.available.title': '可用',
  'serviceTls.mode.available.description':
    '数据库提供 TLS 加密。主动请求 TLS 的客户端将加密连接，未请求的客户端仍可使用明文连接。',
  'serviceTls.mode.required.title': '强制',
  'serviceTls.mode.required.description': '数据库拒绝未使用 TLS 的连接。',
  'serviceTls.mode.required.unavailable':
    '暂不支持：已关联的应用当前仍通过明文连接。',
  'serviceTls.verdict.notSupported': '不支持',
  'serviceTls.verdict.restartPending': '待重启生效',
  'serviceTls.verdict.notOnEveryNode': '未覆盖全部节点',
  'serviceTls.verdict.off': '已关闭',
  'serviceTls.verdict.unknown': '未知',
  'serviceTls.verdict.notActive': '未生效',
  'serviceTls.verdict.required': '强制',
  'serviceTls.verdict.available': '可用',
  'serviceTls.cluster.noDataNodes': '集群尚无数据节点。',
  'serviceTls.cluster.selfSignedOne':
    '{{active}}/{{total}} 个数据节点正在使用自签名证书。',
  'serviceTls.cluster.selfSignedOther':
    '{{active}}/{{total}} 个数据节点正在使用自签名证书。',
  'serviceTls.cluster.managedOne':
    '{{managed}}/{{total}} 个数据节点正在使用托管证书。',
  'serviceTls.cluster.managedOther':
    '{{managed}}/{{total}} 个数据节点正在使用托管证书。',
  'serviceTls.cluster.unknownCount': '另有 {{count}} 个节点无法检查。',
  'serviceTls.cluster.pendingRestart': '其余节点将在下次启动集群时生效。',
  'serviceTls.cluster.join': '{{acc}}{{part}}',
  'serviceTls.container.notFound':
    '未找到数据库容器，因此无法确定其是否已启用 TLS。',
  'serviceTls.container.pendingOff':
    '运行中的容器目前仍提供 TLS，将在下次重启时关闭。',
  'serviceTls.container.pendingOn':
    '运行中的容器尚未提供 TLS，将在下次启动时启用。',
  'serviceTls.container.active': '运行中的容器正在使用下方证书提供 TLS。',
  'serviceTls.container.inactive': '运行中的容器当前未提供 TLS。',
  'serviceTls.member.unknown': '未知',
  'serviceTls.member.unknownWithDetail': '未知：{{detail}}',
  'serviceTls.member.managed': '托管证书',
  'serviceTls.member.selfSigned': '自签名证书',
  'serviceTls.member.noTls': '无 TLS',
  'serviceTls.member.pendingSuffix': '{{status}}（待生效）',
  'serviceTls.confirm.howRestart':
    '如果数据库正在运行，将会重启并产生短暂中断。',
  'serviceTls.confirm.howInPlace':
    '每个运行中的数据节点都会原地切换证书，无需重启。',
  'serviceTls.confirm.offRestartTitle': '关闭 {{serviceName}} 的 TLS？',
  'serviceTls.confirm.offInPlaceTitle':
    '停止在 {{serviceName}} 上使用托管证书？',
  'serviceTls.confirm.offRestartDescription':
    '{{how}} 要求使用 TLS 的客户端将无法再连接。',
  'serviceTls.confirm.offInPlaceDescription':
    '{{how}} 使用 CA 校验服务器身份的客户端将无法再连接。',
  'serviceTls.confirm.offRestartButton': '关闭 TLS',
  'serviceTls.confirm.offInPlaceButton': '改用自签名证书',
  'serviceTls.confirm.onTitle': '在 {{serviceName}} 上启用 TLS？',
  'serviceTls.confirm.onDescription':
    '{{how}} 未请求 TLS 的客户端仍可照常连接。',
  'serviceTls.confirm.onButton': '启用 TLS',
  'serviceTls.cannotOffer': '{{serviceName}} 不支持提供 TLS。',
  'serviceTls.unsupportedTitle': '此数据库不支持 TLS',
  'serviceTls.unsupportedFallback': '无法为此数据库签发托管证书。',
  'serviceTls.optionUnavailable': '此数据库无法提供 TLS。',
  'serviceTls.availableCallout.title': '仅对请求 TLS 的客户端加密',
  'serviceTls.availableCallout.bodyPrefix':
    '可用模式不会强制加密。客户端仅在主动请求时才会使用 TLS，例如通过',
  'serviceTls.availableCallout.bodyMiddle':
    '。若要同时校验服务器身份，请添加下方 CA 证书并使用',
  'serviceTls.availableCallout.bodySuffix': '：',
  'serviceTls.availableCallout.linkedAppsNote':
    '已关联的应用将保留当前连接字符串。',
  'serviceTls.certificate.validUntil': '证书有效期至',
  'serviceTls.certificate.names': '域名与主机名',
  'serviceTls.ca.title': 'Web.Casa 托管服务 CA',
  'serviceTls.ca.validUntilAndFingerprint': '有效期至 {{date}}。SHA-256 指纹：',
  'serviceTls.ca.copyFingerprint': '复制指纹',
  'serviceTls.ca.downloadButton': '下载 CA 证书',
  'serviceTls.ca.createdOnFirstEnable':
    '客户端用于校验此数据库的 CA 证书会在首次开启 TLS 时自动生成。',
  'serviceTls.toast.turnedOff': '已关闭 {{serviceName}} 的 TLS',
  'serviceTls.toast.enabled': '{{serviceName}} 现已提供 TLS',
  'serviceTls.toast.changeFailed': '更改 TLS 模式失败',
  'serviceTls.toast.changeFailedFallback': 'TLS 模式未发生更改。',
  'serviceTls.toast.caDownloaded': 'CA 证书已下载',
  'serviceTls.toast.caDownloadFailed': '下载 CA 证书失败',
  'serviceTls.toast.caDownloadFailedFallback': 'CA 证书暂不可用。',
  'serviceTls.error.loadTitle': '无法加载 TLS 状态',
  'serviceTls.error.loadFallback': '无法加载 TLS 状态。',

  // ServiceHealthcheckCard
  'serviceHealthcheck.cardTitle': '健康检查',
  'serviceHealthcheck.unavailableTitle': '健康检查设置不可用',
  'serviceHealthcheck.unavailableWithReason':
    '{{serviceName}} 没有可配置的健康检查：{{reason}}。',
  'serviceHealthcheck.unavailableNoReason':
    '{{serviceName}} 没有可配置的健康检查。',
  'serviceHealthcheck.applyBlocked.cannotRecreate':
    'Web.Casa 无法从此处重建该容器',
  'serviceHealthcheck.applyBlocked.saveFirst': '请先保存修改',
  'serviceHealthcheck.status.pendingRecreate': '待重建生效',
  'serviceHealthcheck.status.applied': '已生效',
  'serviceHealthcheck.runningSummary':
    '运行中的容器每 {{interval}} 检查一次（每分钟 {{perMinute}} 次）。',
  'serviceHealthcheck.runningValue': '运行中：{{value}}',
  'serviceHealthcheck.overridesIgnored.title': '此服务的覆盖项当前未被使用',
  'serviceHealthcheck.overridesIgnored.body':
    '这些覆盖项不再与实例默认值兼容，因此新容器将忽略它们并采用上方配置：{{reason}}。请在下方修改或清除覆盖项。',
  'serviceHealthcheck.startIntervalIgnored.title':
    '当前主机的 Docker 会忽略启动期检查间隔',
  'serviceHealthcheck.startIntervalIgnored.body':
    '此主机上的容器在运行期间始终每 {{startInterval}} 检查一次。Docker Engine 25 及以上版本在容器健康后会按每 {{interval}} 检查一次。',
  'serviceHealthcheck.inheritedFromInstanceDefault': '实例默认值',
  'serviceHealthcheck.saveOverrides': '保存覆盖项',
  'serviceHealthcheck.applyNowHint': '立即应用将重建容器并产生短暂重启。',
  'serviceHealthcheck.adminSetsDefault': '实例默认值由管理员配置。',
  'serviceHealthcheck.applyNow': '立即应用',
  'serviceHealthcheck.toast.saved': '已保存 {{serviceName}} 的健康检查设置',
  'serviceHealthcheck.toast.saveFailed': '保存健康检查设置失败',
  'serviceHealthcheck.toast.saveFailedFallback': '设置未发生更改。',
  'serviceHealthcheck.toast.recreated': '已按健康检查配置重建 {{serviceName}}',
  'serviceHealthcheck.toast.recreateFailed': '重建 {{serviceName}} 失败',
  'serviceHealthcheck.toast.recreateFailedFallback': '原容器已保留。',
  'serviceHealthcheck.error.refreshTitle': '无法刷新健康检查设置',
  'serviceHealthcheck.error.refreshFallback': '当前显示的是上次加载的设置。',
  'serviceHealthcheck.error.loadTitle': '无法加载健康检查设置',
  'serviceHealthcheck.error.loadFallback': '无法加载健康检查设置。',

  // ServiceBackupSetup, TriggerBackupDialog, TriggerBackupDestinationStatus, trigger-backup-state
  'serviceBackup.setup.setUpBackups': '配置备份',
  'serviceBackup.setup.setUpShort': '配置',
  'serviceBackup.setup.scheduleBackups': '计划备份',
  'serviceBackup.setup.scheduleShort': '计划',
  'serviceBackup.setup.storeIn': '备份保存位置',
  'serviceBackup.empty.noDestinationTitle': '尚未配置备份目标',
  'serviceBackup.empty.noDestinationDescription':
    '备份保存在 S3 兼容存储桶中（如 AWS S3、Cloudflare R2 或 MinIO）。先添加一个存储目标，随后即可立即备份或设置定时备份计划（例如每天 02:00）。',
  'serviceBackup.empty.createDestination': '创建备份目标',
  'serviceBackup.empty.noBackupsTitle': '此数据库暂无备份',
  'serviceBackup.empty.noBackupsDescription':
    '立即创建一次备份，或配置定期备份计划以确保始终拥有最新副本。',
  'serviceBackup.empty.backUpNow': '立即备份',
  'serviceBackup.destinations.loadingAriaLabel': '正在加载备份目标',
  'serviceBackup.destinations.loadFailed':
    '无法加载备份目标，但你已配置的目标可能仍然可用。',
  'serviceBackup.destinations.refreshFailed':
    '无法刷新备份目标，当前显示上次加载的列表。',
  'serviceBackup.destinations.permissionExplanation':
    '你可能没有权限查看备份目标，请联系管理员获取权限。',
  'serviceBackup.destinations.unavailableExplanation':
    '无法连接到服务器，或服务暂时不可用。',
  'serviceBackup.destinations.restricted':
    '你当前的角色无法选择备份目标。备份将保存到管理员设置的默认目标。',
  'serviceBackup.destinations.selectedMissing':
    '所选备份目标已不可用，请选择其他目标。',
  'serviceBackup.destinations.serverResponse': '服务器响应：{{detail}}',
  'serviceBackup.destinations.retrying': '正在重试…',
  'serviceBackup.destinations.emptyTitle': '尚未配置 S3 存储源',
  'serviceBackup.destinations.emptyDescription':
    '你需要先创建一个 S3 存储源，才能触发备份。',
  'serviceBackup.destinations.createS3Source': '创建 S3 存储源',
  'serviceBackup.restart.reasonFallback':
    '本次备份将重启数据库以开启 WAL 归档。',
  'serviceBackup.restart.unknown':
    '无法检查本次备份是否会重启数据库。如确需重启，将在产生任何变更前要求你确认。',
  'serviceBackup.restart.alertTitle': '本次备份将重启数据库',
  'serviceBackup.dialog.triggerFailed': '触发备份失败',
  'serviceBackup.dialog.startedToastTitle': '备份已启动',
  'serviceBackup.dialog.startedToastRestartDescription':
    '已触发 {{serviceName}} 的备份，将先重启 {{serviceName}} 以开启 WAL 归档。',
  'serviceBackup.dialog.startedToastDescription':
    '已触发 {{serviceName}} 的备份。',
  'serviceBackup.dialog.title': '触发备份',
  'serviceBackup.dialog.descriptionPrefix': '创建',
  'serviceBackup.dialog.descriptionSuffix': '的备份并保存到 S3 兼容存储中。',
  'serviceBackup.dialog.startButton': '开始备份',
  'serviceBackup.dialog.destinationLabel': '存储目标',
  'serviceBackup.dialog.destinationPlaceholder': '选择 S3 存储源',
  'serviceBackup.dialog.defaultSourceTitle': '默认存储源',
  'serviceBackup.dialog.defaultBadge': '默认',
  'serviceBackup.dialog.destinationDescriptionDefault':
    '默认使用 ⭐ {{name}}，也可选择其他存储源覆盖。',
  'serviceBackup.dialog.destinationDescriptionFallback':
    '用于保存此备份的 S3 兼容存储。',
  'serviceBackup.dialog.backupTypeLabel': '备份类型',
  'serviceBackup.dialog.backupTypePlaceholder': '选择备份类型',
  'serviceBackup.dialog.backupTypeFull': '全量备份',
  'serviceBackup.dialog.backupTypeIncremental': '增量备份',
  'serviceBackup.dialog.backupTypeDescription':
    '全量备份包含所有数据；增量备份仅包含自上次备份以来的变更。',
  'serviceBackup.dialog.confirmRestartLabel':
    '我了解 {{serviceName}} 将重启，且其连接会短暂中断',

  // MigrateS3Dialog
  'serviceMigrateS3.validation.sourceRequired': '请选择要复制数据的源服务',
  'serviceMigrateS3.toast.copiedOne':
    '已将 {{count}} 个存储桶复制到 {{serviceName}}',
  'serviceMigrateS3.toast.copiedOther':
    '已将 {{count}} 个存储桶复制到 {{serviceName}}',
  'serviceMigrateS3.toast.copiedDescription':
    '已从 {{sourceBackend}} 复制到 {{targetBackend}}。如需同步后续写入，可再次运行。',
  'serviceMigrateS3.toast.failedTitle': '迁移数据失败',
  'serviceMigrateS3.toast.failedFallback': '数据复制未能完成。',
  'serviceMigrateS3.title': '将数据迁移到 {{serviceName}}',
  'serviceMigrateS3.description':
    '从另一个 S3 服务（RustFS 或 Garage）复制全部存储桶。源服务仅会被读取，且不会删除 {{serviceName}} 中的任何内容。',
  'serviceMigrateS3.copyFromLabel': '复制源服务',
  'serviceMigrateS3.noOtherSourcePlaceholder': '控制平面上没有其他 S3 服务',
  'serviceMigrateS3.selectServicePlaceholder': '选择服务',
  'serviceMigrateS3.copyFromDescription':
    '源服务和目标服务都必须运行在控制平面上。如需切换存储引擎，请先创建目标服务。',
  'serviceMigrateS3.submitButton': '复制数据',

  // WodenBase REST SQL & read-only MCP card
  'serviceWodenbase.title': 'REST SQL 与只读 MCP（端口 8739）',
  'serviceWodenbase.description':
    '可选的 HTTPS 接口，仅绑定内网/loopback 端口 8739。公网 TLS 网关仅暴露 8738 MySQL 协议。',
  'serviceWodenbase.status.enabled': '已开启',
  'serviceWodenbase.status.enabledReadonly': '已开启（只读隔离）',
  'serviceWodenbase.status.disabled': '已关闭',
  'serviceWodenbase.empty.title': 'REST SQL 与只读 MCP 当前均已关闭',
  'serviceWodenbase.empty.description':
    '你可以在「编辑服务设置」中独立按需开启。两项接口均要求先开启托管 Server TLS，且仅绑定 127.0.0.1 / 内网端口 8739。',
  'serviceWodenbase.empty.restSummary':
    'HTTPS REST SQL（/api/v1/sql）：供应用通过 HTTP 执行读写 SQL。',
  'serviceWodenbase.empty.mcpSummary':
    'HTTPS MCP（/mcp）：严格绑定 SELECT 只读账号 wc_ro，供 AI 客户端安全查询。',
  'serviceWodenbase.empty.editAction': '编辑服务设置',
  'serviceWodenbase.rest.title': 'REST SQL 接口',
  'serviceWodenbase.rest.badge': '8739 /api/v1/sql',
  'serviceWodenbase.rest.hostUrlLabel': '宿主机回环地址',
  'serviceWodenbase.rest.internalUrlLabel': '容器网络地址',
  'serviceWodenbase.rest.copyUrl': '复制地址',
  'serviceWodenbase.rest.envNote':
    '该读写凭证已通过 WODENBASE_REST_URL / WODENBASE_REST_API_KEY 注入关联应用容器环境变量。',
  'serviceWodenbase.rest.revealButton': '显示 Key',
  'serviceWodenbase.rest.hideButton': '隐藏 Key',
  'serviceWodenbase.rest.keyLabel': 'REST API Key（受审计查看）',
  'serviceWodenbase.rest.revealFailed':
    '查看 REST API Key 失败，请检查权限与审计状态。',
  'serviceWodenbase.rest.disabledHint':
    '当前已关闭。如需使用 HTTPS REST SQL，请在「编辑服务设置」中开启 enable_rest。',
  'serviceWodenbase.mcp.title': '只读 MCP 接口',
  'serviceWodenbase.mcp.badge': '8739 /mcp',
  'serviceWodenbase.mcp.isolationNote':
    '严格只读账号 wc_ro 隔离，绝不混注到关联应用容器环境变量中。',
  'serviceWodenbase.mcp.endpointLabel': '宿主机回环 MCP 地址',
  'serviceWodenbase.mcp.revealButton': '显示只读 MCP Key',
  'serviceWodenbase.mcp.hideButton': '隐藏只读 MCP Key',
  'serviceWodenbase.mcp.keyLabel': '只读 MCP API Key（受审计查看）',
  'serviceWodenbase.mcp.revealFailed':
    '查看只读 MCP API Key 失败，请检查权限与审计状态。',
  'serviceWodenbase.mcp.configLabel': 'MCP JSON 配置片段',
  'serviceWodenbase.mcp.copyConfig': '复制配置',
  'serviceWodenbase.mcp.copied': '已复制',
  'serviceWodenbase.mcp.copyKey': '复制 Key',
  'serviceWodenbase.mcp.copyFailed': '复制失败',
  'serviceWodenbase.mcp.headersNote':
    '请求需携带 Accept: application/json, text/event-stream，并信任托管自签 CA 证书（例如通过 NODE_EXTRA_CA_CERTS 或 SSL_CERT_FILE 指向下载的 CA PEM）。',
  'serviceWodenbase.mcp.disabledHint':
    '当前已关闭。如需使用只读 MCP，请在「编辑服务设置」中开启 enable_mcp。',
} as const satisfies Record<keyof typeof enServicesDetail, string>
