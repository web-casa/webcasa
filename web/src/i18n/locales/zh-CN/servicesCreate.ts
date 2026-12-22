// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enServicesCreate } from '../en/servicesCreate'

export const zhCNServicesCreate = {
  // ErrorAlert
  'serviceShared.errorAlert.defaultTitle': '错误',
  'serviceShared.errorAlert.retrying': '正在重试…',
  'serviceShared.errorAlert.tryAgain': '重试',
  'serviceShared.errorAlert.needHelp': '需要 Web.Casa 使用帮助？',

  // service-link-copy
  'serviceShared.linkCopy.database.lead':
    '使用默认的按环境隔离策略时，每个环境都会获得一个名为',
  'serviceShared.linkCopy.database.trail':
    '的独立数据库（首次部署时自动创建）。按项目共享或自定义命名策略可共用数据库，且不会额外部署新服务实例。',
  'serviceShared.linkCopy.redis.lead':
    '每个关联环境都会在首次部署时自动分配该实例上的一个独立 Redis 逻辑数据库（编号 1-15）。单个实例最多支持 15 个项目环境。',
  'serviceShared.linkCopy.bucket.lead': '每个关联环境都会获得一个名为',
  'serviceShared.linkCopy.bucket.trail':
    '的独立存储桶（首次部署时自动创建），且不会额外部署新服务实例。',
  'serviceShared.linkCopy.other.lead':
    '关联的项目将在下次部署时自动接收此服务的连接环境变量。',
  'serviceShared.linkCopy.noExtraServices': '不会额外部署新服务实例。',
  'serviceShared.advancedHint.database':
    '（默认数据库与管理员凭据。关联默认采用按环境独立数据库策略）',
  'serviceShared.advancedHint.redis':
    '（实例密码。每个关联的项目环境都会自动获得独立的逻辑数据库）',
  'serviceShared.advancedHint.bucket':
    '（根访问密钥。每个关联的项目环境都会自动获得独立的存储桶）',
  'serviceShared.advancedHint.other': '（凭据与默认连接参数）',
  'serviceShared.createAndLink.database':
    'Web.Casa 将一次性完成创建服务、关联到此项目并更新应用沙箱网络的操作。下次部署时，该项目将按所选命名策略（默认按环境独立）自动获得数据库及对应的运行时环境变量。',
  'serviceShared.createAndLink.redis':
    'Web.Casa 将一次性完成创建服务、关联到此项目并更新应用沙箱网络的操作。下次部署时，该项目的每个环境都会自动获得独立的 Redis 逻辑数据库及对应的运行时环境变量。',
  'serviceShared.createAndLink.bucket':
    'Web.Casa 将一次性完成创建服务、关联到此项目并更新应用沙箱网络的操作。下次部署时，该项目的每个环境都会自动获得独立的存储桶及对应的运行时环境变量。',
  'serviceShared.createAndLink.other':
    'Web.Casa 将一次性完成创建服务、关联到此项目并更新应用沙箱网络的操作。下次部署时，该项目将自动接收此服务的运行时环境变量。',

  // service-kinds
  'serviceShared.kind.deployed': '应用',
  'serviceShared.kind.static': '静态站点',
  'serviceShared.kind.monitored': '外部监控',

  // restoreRequestFailure fallback copy
  'serviceShared.restoreFailure.start':
    '请先查看此数据库的恢复历史，再发起新的恢复任务。',
  'serviceShared.restoreFailure.plan':
    '请检查目标服务器日志中的恢复计划错误，然后重试预览。',
  'serviceShared.restoreFailure.orphanSuffix':
    '请确认目标服务器能够从该 S3 存储源读取所选备份。',

  // Service creation shared & buttons
  'serviceCreate.title': '创建数据库',
  'serviceCreate.databasesBreadcrumb': '数据库',
  'serviceCreate.backToDatabases': '返回数据库列表',
  'serviceCreate.chooseTypeToStart': '请选择要创建的服务类型。',
  'serviceCreate.createServiceTitle': '创建 {{name}} 服务',
  'serviceCreate.dialogTitle': '创建 {{serviceType}} 服务',
  'serviceCreate.createDatabase': '创建数据库',
  'serviceCreate.createNamed': '创建 {{name}}',
  'serviceCreate.createAndRestore': '创建并恢复',
  'serviceCreate.restoreTheBackup': '恢复备份',
  'serviceCreate.creating': '正在创建...',
  'serviceCreate.cancel': '取消',
  'serviceCreate.retry': '重试',
  'serviceCreate.refresh': '刷新',
  'serviceCreate.providerLogoAlt': '{{name}} 图标',
  'serviceCreate.couldNotLoadTypesRetry': '无法加载数据库类型，点击重试',
  'serviceCreate.noDatabaseTypesAvailable': '当前没有可用的数据库类型。',
  'serviceCreate.loadingDatabaseTypes': '正在加载数据库类型',
  'serviceCreate.databaseTypesLoadError': '无法加载数据库类型',
  'serviceCreate.createdSuccessfully': '服务创建成功',
  'serviceCreate.clusterCreationStarted': '已开始创建集群，正在跟踪进度...',
  'serviceCreate.failedToCreate': '创建服务失败',
  'serviceCreate.error.chooseUniqueName': '请使用唯一的服务名称。',
  'serviceCreate.error.selectSupportedType': '请选择受支持的服务类型',
  'serviceCreate.error.chooseBackupToRestore': '请选择要恢复的备份',
  'serviceCreate.error.chosenMachineUnavailableNode':
    '所选机器已不可用，请重新选择部署节点。',
  'serviceCreate.error.chooseMachineService': '请选择运行此服务的机器。',
  'serviceCreate.error.chosenMachineUnavailable':
    '所选机器已不可用，请重新选择其他机器。',
  'serviceCreate.error.chooseMachineDatabase': '请选择运行此数据库的机器。',
  'serviceCreate.createAndLinkTitle': '创建并关联到 {{name}}',
  'serviceCreate.serviceFallback': '服务 {{id}}',
  'serviceCreate.serviceNameLabel': '服务名称',
  'serviceCreate.nameLabel': '名称',
  'serviceCreate.advancedConfiguration': '高级配置',
  'serviceCreate.advancedSettings': '高级设置',

  // CreateServiceForm validation & warnings
  'serviceCreate.form.invalidFormat': '{{field}} 格式无效',
  'serviceCreate.form.fieldRequired': '{{field}} 为必填项',
  'serviceCreate.form.serviceNameRequired': '服务名称为必填项',
  'serviceCreate.form.serviceNameInvalid':
    '名称只能包含小写字母、数字和连字符（-）',
  'serviceCreate.form.selectValue': '请选择值',
  'serviceCreate.backupWarning.title': '仅支持原子备份',
  'serviceCreate.backupWarning.prefix':
    '此镜像未内置 WAL-G。每次备份都必须先在本地磁盘暂存完整的数据副本（转储或快照），再上传到 S3。对于大规模数据集，这可能会耗尽磁盘空间并导致备份中断。建议使用默认镜像或',
  'serviceCreate.backupWarning.suffix':
    '镜像，以获得磁盘占用恒定的流式备份能力。',

  // Start from / restore into new service
  'serviceCreate.startFrom.label': '起始数据',
  'serviceCreate.startFrom.empty.label': '空数据库',
  'serviceCreate.startFrom.empty.detail': '全新的空服务实例',
  'serviceCreate.startFrom.backup.label': '从备份恢复',
  'serviceCreate.startFrom.backup.detail':
    '从存储源恢复已有备份，包括由其他服务器创建的备份',
  'serviceCreate.restore.startedToast': '正在将备份恢复到新服务中',
  'serviceCreate.restore.startFailedTitle': '服务已创建，但恢复任务未能启动',
  'serviceCreate.restore.pendingTitle': '{{name}} 已创建，恢复任务尚未启动',
  'serviceCreate.restore.pendingPrefix':
    '请先验证身份以将备份恢复到该服务，或者',
  'serviceCreate.restore.pendingLink': '打开恢复页面',
  'serviceCreate.restore.pendingSuffix': '。',

  // Topology & cluster members
  'serviceCreate.topology.label': '部署拓扑',
  'serviceCreate.topology.standalone.label': '单机模式',
  'serviceCreate.topology.standalone.detail':
    '单个容器运行，简单快捷，不支持自动故障转移。',
  'serviceCreate.topology.cluster.label': '集群模式（高可用）',
  'serviceCreate.topology.cluster.detail':
    '基于 pg_auto_failover 的多节点架构，至少需要 3 个节点。',
  'serviceCreate.cluster.membersLabel': '集群成员',
  'serviceCreate.cluster.membersHint':
    '将每个成员分配到不同的节点以实现真正的高可用',
  'serviceCreate.cluster.addMember': '添加成员',
  'serviceCreate.cluster.noMembers':
    '尚未配置成员。请添加 1 个监控节点和至少 2 个副本节点（pg_auto_failover 会在运行时自动选举主节点）。',
  'serviceCreate.cluster.roleLabel': '角色',
  'serviceCreate.cluster.role.monitor': '监控节点',
  'serviceCreate.cluster.role.replica': '副本节点',
  'serviceCreate.cluster.roleDesc.monitor':
    'pg_auto_failover 监控节点 — 负责协调故障转移',
  'serviceCreate.cluster.roleDesc.replica':
    '数据节点 — pg_auto_failover 会在运行时选举其中一个为主节点',
  'serviceCreate.cluster.nodeLabel': '节点',
  'serviceCreate.cluster.selectNode': '选择节点...',
  'serviceCreate.cluster.removeMember': '移除成员',
  'serviceCreate.cluster.requirementsPrefix': 'PostgreSQL 集群至少需要：',
  'serviceCreate.cluster.requirementMonitor': '1 个监控节点',
  'serviceCreate.cluster.requirementReplicas': '2 个副本节点',
  'serviceCreate.cluster.requirementsSuffix':
    '（pg_auto_failover 会在运行时选举其中一个为主节点）。',
  'serviceCreate.cluster.sameMachineWarning':
    '为实现真正的高可用，请将每个成员分配到不同的节点。控制平面上的成员会共享同一台机器。',
  'serviceCreate.cluster.configValid':
    '集群配置有效。各成员将通过私网地址互相通信。',

  // Placement & Cluster DNS
  'serviceCreate.placement.runsOn': '运行节点',
  'serviceCreate.placement.deploymentNode': '部署节点',
  'serviceCreate.placement.selectMachine': '选择一台机器...',
  'serviceCreate.placement.controlPlane': '控制平面',
  'serviceCreate.placement.loadErrorTitle': '无法加载工作节点列表',
  'serviceCreate.placement.loadErrorBody':
    '当前控制平面本身不运行服务，因此数据库必须部署在工作节点上。',
  'serviceCreate.placement.noTargetDatabaseTitle': '没有可运行此数据库的机器',
  'serviceCreate.placement.noTargetServiceTitle': '没有可运行此服务的机器',
  'serviceCreate.placement.noTargetPrefix':
    '当前控制平面本身不运行服务，且没有处于活跃状态的工作节点。请先',
  'serviceCreate.placement.joinWorkerLink': '加入工作节点',
  'serviceCreate.placement.noTargetSuffix': '后再创建。',
  'serviceCreate.placement.chosenUnavailableInline':
    '你选择的机器已不可用。请重新选择其他机器；未经你的确认，数据库不会被自动迁移到其他机器。',
  'serviceCreate.placement.chosenUnavailableTitle': '你选择的机器已不可用',
  'serviceCreate.placement.chosenUnavailableDescription':
    '该机器已离线、正在排空或不再允许运行服务。请在“高级设置”中重新选择部署节点；未经你的确认，服务不会被自动迁移到其他机器。',
  'serviceCreate.placement.workerOnlyHint':
    '当前控制平面本身不运行服务，因此该数据库将运行在工作节点上。',
  'serviceCreate.clusterDns.openSettings': '打开集群 DNS 设置',
  'serviceCreate.clusterDns.unreachableTitle': '其他节点上的应用将无法访问它',
  'serviceCreate.clusterDns.clusterBody':
    '不同机器上的集群成员通过 *.temps.local 域名互相访问，仅在开启集群 DNS 时才可解析。',
  'serviceCreate.clusterDns.standaloneBody':
    '其他节点上的应用需通过 *.temps.local 域名访问工作节点上的服务，仅在开启集群 DNS 时才可解析。同一节点上的应用不受影响。',

  // Preview card
  'serviceCreate.preview.unnamed': '<未命名>',
  'serviceCreate.preview.customNotSet': '自定义（未设置）',
  'serviceCreate.preview.dataLabel': '数据来源',
  'serviceCreate.preview.backupValue': '{{name}} 的备份，{{date}}',
  'serviceCreate.preview.chooseBackup': '请选择一个备份',
  'serviceCreate.preview.imageLabel': '镜像',
  'serviceCreate.preview.portLabel': '端口',
  'serviceCreate.preview.autoAssigned': '自动分配',
  'serviceCreate.preview.passwordLabel': '密码',
  'serviceCreate.preview.autoGenerated': '留空时自动生成',
  'serviceCreate.preview.willCreatePrefix': '即将创建',
  'serviceCreate.preview.changeHint': '以上任何配置均可在“高级设置”中修改。',
  'serviceCreate.preview.labelColon': '{{label}}：',

  // CreationBackupSetup
  'serviceCreate.backupSetup.label': '备份设置',
  'serviceCreate.backupSetup.unavailableTitle': '备份目标不可用',
  'serviceCreate.backupSetup.unavailablePrefix': '请检查权限或',
  'serviceCreate.backupSetup.unavailableRetry': '重试',
  'serviceCreate.backupSetup.unavailableSuffix':
    '。你也可以在创建后再配置备份。',
  'serviceCreate.backupSetup.emptyTitle': '尚未配置备份目标',
  'serviceCreate.backupSetup.emptyPrefix':
    '添加一个兼容 S3 的存储目标以启用每日备份。',
  'serviceCreate.backupSetup.createDestination': '创建备份目标',
  'serviceCreate.backupSetup.refreshDestinations': '刷新目标列表',
  'serviceCreate.backupSetup.description':
    '选择一个目标以便在创建后配置备份计划。在你保存之前不会启用额外的备份计划。现有的实例级备份计划可能已覆盖此服务。',
  'serviceCreate.backupSetup.later': '稍后再配置备份',

  // CreationBackupSource
  'serviceCreate.backupSource.loadErrorTitle': '无法加载存储源',
  'serviceCreate.backupSource.loadErrorBody': '备份列表从存储源中读取。',
  'serviceCreate.backupSource.emptyTitle': '尚未配置存储源',
  'serviceCreate.backupSource.emptyBody':
    '请先添加存放备份的兼容 S3 存储桶，再从中选择备份进行创建。',
  'serviceCreate.backupSource.addSource': '添加存储源',
  'serviceCreate.backupSource.refreshErrorTitle': '无法刷新存储源列表',
  'serviceCreate.backupSource.showingLastLoaded': '当前显示上次加载的列表。',
  'serviceCreate.backupSource.label': '存储源',
  'serviceCreate.backupSource.placeholder': '选择存储源',
  'serviceCreate.backupSource.backupsRefreshErrorTitle': '无法刷新备份列表',
  'serviceCreate.backupSource.backupsListErrorTitle': '无法列出备份',
  'serviceCreate.backupSource.backupsListErrorBody':
    '请确认当前服务器有权限读取该存储桶。',
  'serviceCreate.backupSource.noEngineBackupsTitle':
    '此存储源中没有 {{engineName}} 备份',
  'serviceCreate.backupSource.noEngineBackupsBody':
    '请选择其他存储源，或改为从空数据库开始创建。',
  'serviceCreate.backupSource.backupToRestoreAria': '选择要恢复的备份',
  'serviceCreate.backupSource.foundInS3': '在 S3 中发现',
  'serviceCreate.backupSource.backupsAria': '备份列表',
  'serviceCreate.backupSource.scanErrorsTitle': '存储桶中部分内容无法读取',

  // ContainerNameField & container-name.ts
  'serviceCreate.containerName.maxLength': '最多使用 {{max}} 个字符。',
  'serviceCreate.containerName.mustStartWith':
    '名称必须以“{{prefix}}”开头，且后接至少一个字符。',
  'serviceCreate.containerName.allowedChars': '只能包含字母、数字、“-”和“_”。',
  'serviceCreate.containerName.fieldLabel': '容器名称',
  'serviceCreate.containerName.descPrefix': '必须以',
  'serviceCreate.containerName.descMiddle':
    '开头。请为共享同一 Docker 宿主机的每个 Web.Casa 实例设置独立名称。留空则恢复默认名称',
  'serviceCreate.containerName.descSuffix': '。',
  'serviceCreate.containerName.saving': '正在保存...',
  'serviceCreate.containerName.save': '保存名称',
  'serviceCreate.containerName.dockerContainer': 'Docker 容器',
  'serviceCreate.containerName.readError':
    '无法读取 {{serviceName}} 的容器名称。',
  'serviceCreate.containerName.changeName': '修改名称',
  'serviceCreate.containerName.customName': '当前实例使用自定义容器名。',
  'serviceCreate.containerName.defaultName': '当前实例使用默认容器名。',
  'serviceCreate.containerName.inUseHint':
    '服务存在期间无法修改容器名称；如需更改，请先删除服务。',
  'serviceCreate.containerName.conflictHint':
    '如果同一 Docker 宿主机上的其他 Web.Casa 实例已占用该名称，启用 {{serviceName}} 时将发生冲突。请先设置唯一名称。',

  // PlatformServices
  'serviceCreate.platform.title': '托管数据库引擎',
  'serviceCreate.platform.description':
    '在“数据库”选项卡中创建独立数据库实例，并将其直接关联到你的项目。',
  'serviceCreate.platform.openDatabases': '打开数据库',
  'serviceCreate.platform.supported': '已支持',
  'serviceCreate.platform.engine.postgres':
    '支持自动备份与丰富扩展的关系型数据库。',
  'serviceCreate.platform.engine.mariadb':
    '适用于 Web 应用的 MySQL 兼容关系型数据库。',
  'serviceCreate.platform.engine.mongodb':
    '适用于灵活模式与 JSON 工作负载的文档型数据库。',
  'serviceCreate.platform.engine.redis':
    '适用于缓存、队列和会话的内存键值存储。',

  // ImportService & ImportServiceButton
  'serviceImport.title': '导入数据库',
  'serviceImport.button': '导入数据库',
  'serviceImport.backToStorageAria': '返回存储页面',
  'serviceImport.selectContainerDescription':
    '选择一个正在运行的容器并导入为托管服务',
  'serviceImport.configureDescription': '配置 {{name}}',
  'serviceImport.failedToLoadContainers': '无法加载可用容器，请重试。',
  'serviceImport.noContainers':
    '没有可导入的容器。请确保当前环境中有正在运行的容器。',
  'serviceImport.select': '选择',
  'serviceImport.serviceTypeLabel': '服务类型',
  'serviceImport.serviceTypePlaceholder': '选择服务类型',
  'serviceImport.serviceTypeHint': '请选择该容器运行的服务类型',
  'serviceImport.loadingParameters': '正在加载服务参数...',
  'serviceImport.back': '返回',
  'serviceImport.importing': '正在导入...',
  'serviceImport.failedToImport': '导入服务失败',
  'serviceImport.importedSuccessfully': '服务导入成功',

  // DatabaseProvisioningDialog
  'serviceProvision.title': '选择数据库隔离模式',
  'serviceProvision.descriptionPrefix': '决定当',
  'serviceProvision.descriptionMiddle': '关联到',
  'serviceProvision.descriptionSuffix': '时，部署将使用的逻辑数据库。',
  'serviceProvision.mode.projectEnvironment.title': '每个环境独立数据库',
  'serviceProvision.mode.projectEnvironment.description':
    '生产环境与预览环境彼此隔离。这是 Web.Casa 的默认行为。',
  'serviceProvision.mode.project.title': '每个服务共享数据库',
  'serviceProvision.mode.project.description':
    '该服务下的所有环境均连接到同一个数据库。',
  'serviceProvision.mode.custom.title': '自定义数据库',
  'serviceProvision.mode.custom.description':
    '指定确切的数据库名称，可用于多个服务共享同一数据库。',
  'serviceProvision.defaultBadge': '默认',
  'serviceProvision.databaseNameLabel': '数据库名称',
  'serviceProvision.customNameError':
    '仅允许使用小写字母、数字和下划线，且须以字母或下划线开头（最多 63 个字符）。',
  'serviceProvision.customNameHint':
    '如果该数据库已存在，Web.Casa 将直接复用；否则在首次部署时自动创建。',
  'serviceProvision.productionDatabase': '生产环境数据库',
  'serviceProvision.linkDatabase': '关联数据库',

  // JsonSchemaForm
  'jsonSchemaForm.submit': '提交',
  'jsonSchemaForm.cancel': '取消',
  'jsonSchemaForm.submitting': '正在提交...',
  'jsonSchemaForm.advancedConfiguration': '高级配置',
  'jsonSchemaForm.group.basic': '基础',
  'jsonSchemaForm.group.connection': '连接',
  'jsonSchemaForm.group.credentials': '凭据',
  'jsonSchemaForm.group.advanced': '其他',
  'jsonSchemaForm.fieldRequired': '{{field}} 为必填项',
  'jsonSchemaForm.unableToCreateService': '无法创建服务',
  'jsonSchemaForm.internalFormError.one':
    '表单内部错误：{{fields}} 未通过校验，但未在当前表单中显示。请将此问题反馈为缺陷。',
  'jsonSchemaForm.internalFormError.other':
    '表单内部错误：{{fields}} 未通过校验，但未在当前表单中显示。请将此问题反馈为缺陷。',
  'jsonSchemaForm.checkHighlightedFields': '请在创建此服务前检查标红字段',
  'jsonSchemaForm.generate': '生成',
  'jsonSchemaForm.leaveEmptyToAutoGenerate': '留空则自动生成',
  'jsonSchemaForm.hideValue': '隐藏值',
  'jsonSchemaForm.showValue': '显示值',
  'jsonSchemaForm.defaultValue': '默认值：{{value}}',
  'jsonSchemaForm.selectField': '选择 {{field}}',
  'jsonSchemaForm.fieldCount.one': '{{count}} 个字段',
  'jsonSchemaForm.fieldCount.other': '{{count}} 个字段',

  // ServiceTypePresets
  'servicePresets.customImage': '自定义镜像',
  'servicePresets.managedWalg': '托管镜像 + WAL-G',
  'servicePresets.managedImage': '托管镜像',
  'servicePresets.pitrReady': '支持 PITR',
  'servicePresets.noPitr': '不支持 PITR',
  'servicePresets.mariadb.label': 'MariaDB 版本',
  'servicePresets.mariadb.description':
    '创建一个共享的 MariaDB 服务器。关联的服务将在其中拥有各自独立的数据库；可使用下方的规格配置根据宿主机调整容器参数。',
  'servicePresets.mariadb.customSubtitle': '兼容 MariaDB',
  'servicePresets.mariadb.customPlaceholder': '例如 mariadb:11',
  'servicePresets.postgres.label': 'PostgreSQL 版本',
  'servicePresets.postgres.description':
    '托管镜像内置 WAL-G，支持时间点恢复（PITR）。自定义镜像仅支持基础快照备份。',
  'servicePresets.postgres.customPlaceholder': '例如 postgres:17-alpine',
  'servicePresets.redis.label': 'Redis 版本',
  'servicePresets.redis.description':
    '备份会将 RDB 快照上传至 S3 备份目标。托管镜像可直接将快照流式上传至 S3；自定义镜像需先在本地磁盘写入完整快照副本，再进行上传。',
  'servicePresets.redis.managedHint': 'RDB 快照流式上传至 S3',
  'servicePresets.redis.customSubtitle': '快照先暂存本地磁盘',
  'servicePresets.redis.customPlaceholder': '例如 redis:7.2-alpine',
  'servicePresets.mongodb.label': 'MongoDB 版本',
  'servicePresets.mongodb.description':
    '备份会将 mongodump 归档上传至 S3 备份目标。托管镜像可直接将转储流式上传至 S3；自定义镜像需先在本地磁盘写入完整转储，再进行上传。',
  'servicePresets.mongodb.managedHint': '转储流式上传至 S3',
  'servicePresets.mongodb.customSubtitle': '转储先暂存本地磁盘',
  'servicePresets.mongodb.customPlaceholder': '例如 mongo:7.0',
  'servicePresets.s3.label': '存储引擎',
  'servicePresets.s3.description':
    '选择兼容 S3 的存储引擎。创建后无法更改；如需更换，可将数据迁移至新服务。',
  'servicePresets.s3.rustfsSubtitle': '功能完整，内置 Web 控制台',
  'servicePresets.s3.rustfsHint': '默认',
  'servicePresets.s3.garageSubtitle': '轻量级，仅提供 S3 API',
  'servicePresets.s3.garageHint': '资源占用低',
  'servicePresets.s3.customSubtitle': '兼容 RustFS',
  'servicePresets.s3.customPlaceholder': '例如 rustfs/rustfs:1.0.0',
  'servicePresets.pitrWarning.title': '不支持时间点恢复（PITR）',
  'servicePresets.pitrWarning.body':
    '此镜像未内置 WAL-G。备份仅为基础快照，无法恢复到指定时间点。',
  'servicePresets.pitrWarning.usePrefix': '如需完整的 PITR 支持，请使用',
  'servicePresets.pitrWarning.useSuffix': '。',
  'servicePresets.buckets.label': '存储桶',
  'servicePresets.buckets.descriptionPrefix': '使用逗号分隔的名称，例如',
  'servicePresets.buckets.descriptionSuffix':
    '。每个关联环境都将获得所有存储桶的独立副本及专属访问密钥。留空则默认为每个环境创建一个存储桶。',
  'servicePresets.buckets.envVarTooltip': '将作为 {{envVar}} 注入应用',
  'servicePresets.buckets.errorMaxCount':
    '单个服务最多只能声明 {{max}} 个存储桶（当前为 {{count}} 个）。',
  'servicePresets.buckets.errorLength':
    '存储桶 "{{name}}" 的长度必须在 {{min}}-{{max}} 个字符之间。',
  'servicePresets.buckets.errorChars':
    '存储桶 "{{name}}" 只能包含小写字母、数字和连字符（-）。',
  'servicePresets.buckets.errorBoundary':
    '存储桶 "{{name}}" 必须以字母或数字开头和结尾。',

  // CreateServiceForm WAL-G backup warning body
  'serviceCreate.backupWarning.body':
    '当前使用的是非官方内置镜像，未内置 WAL-G。每次备份都必须先在本地磁盘暂存完整的数据副本（转储或快照），再上传到对象存储；对于大规模数据集，这可能会耗尽磁盘空间并导致备份中断。建议使用官方内置默认镜像，以获得磁盘占用恒定的流式备份能力。',

  // Managed service schema field labels (display only; form keys/values stay canonical)
  'serviceSchema.field.host': '主机地址',
  'serviceSchema.field.port': '端口',
  'serviceSchema.field.database': '数据库名',
  'serviceSchema.field.username': '用户名',
  'serviceSchema.field.password': '密码',
  'serviceSchema.field.root_password': 'Root 密码',
  'serviceSchema.field.auth_token': '认证令牌（Auth Token）',
  'serviceSchema.field.docker_image': 'Docker 镜像',
  'serviceSchema.field.max_connections': '最大连接数',
  'serviceSchema.field.ssl_mode': 'SSL 模式',
  'serviceSchema.field.size_profile': '规格配置',
  'serviceSchema.field.binlog_archive_interval': 'Binlog 归档间隔',
  'serviceSchema.field.replica_set': '副本集名称',
  'serviceSchema.field.env': '容器环境变量覆盖',
  'serviceSchema.field.resources': '资源限制',
  'serviceSchema.field.endpoint': '服务端点',
  'serviceSchema.field.region': '区域',
  'serviceSchema.field.bucket': '存储桶',
  'serviceSchema.field.access_key_id': '访问密钥 ID',
  'serviceSchema.field.secret_access_key': '访问密钥 Secret',
  'serviceSchema.field.access_key': '访问密钥',
  'serviceSchema.field.secret_key': '密钥',
  'serviceSchema.field.force_path_style': '强制路径样式（Path Style）',
  'serviceSchema.field.max_memory': '最大内存',
  'serviceSchema.field.max_memory_policy': '内存淘汰策略',
  'serviceSchema.field.auth_source': '认证数据库',
  'serviceSchema.field.enable_rest': '启用 REST SQL 接口',
  'serviceSchema.field.enable_mcp': '启用只读 MCP 接口',
  'serviceSchema.field.rest_port': 'REST / MCP 本机回环端口',
  'serviceSchema.field.rest_api_key': 'REST API 密钥',
  'serviceSchema.field.mcp_api_key': '只读 MCP API 密钥',

  // Managed service schema field descriptions (generic fallbacks)
  'serviceSchema.desc.generic.host': '服务主机地址',
  'serviceSchema.desc.generic.port': '服务端口（留空则自动分配）',
  'serviceSchema.desc.generic.database': '默认数据库名称',
  'serviceSchema.desc.generic.username': '应用连接用户名',
  'serviceSchema.desc.generic.password': '密码（留空则自动生成）',
  'serviceSchema.desc.generic.root_password': 'Root 管理员密码（留空则自动生成）',
  'serviceSchema.desc.generic.auth_token':
    '客户端 Bearer JWT 认证令牌（留空则自动生成 EdDSA JWT）',
  'serviceSchema.desc.generic.docker_image': '完整的 Docker 镜像地址',
  'serviceSchema.desc.generic.max_connections': '最大并发连接数',
  'serviceSchema.desc.generic.ssl_mode':
    'SSL 连接模式（disable、allow、prefer、require）',
  'serviceSchema.desc.generic.size_profile': '托管服务的规格与性能调优配置',
  'serviceSchema.desc.generic.binlog_archive_interval':
    '时间点恢复（PITR）粒度：向 S3 归档二进制日志的频率。间隔越短，恢复时潜在数据损失越少，但上传频率更高。',
  'serviceSchema.desc.generic.replica_set':
    '可选的单节点副本集名称，用于支持事务、变更流（Change Streams）和基于 Oplog 的 CDC。创建后不可修改。',
  'serviceSchema.desc.generic.env':
    '附加容器环境变量（每行 KEY=VALUE）。平台托管的变量会被拒绝；保存后通过保留数据重建容器生效。',
  'serviceSchema.desc.generic.resources': '应用于容器的可选 CPU 和内存限制',

  // Managed service schema field descriptions (per-engine overrides)
  'serviceSchema.desc.postgres.host': 'PostgreSQL 主机地址',
  'serviceSchema.desc.postgres.port': 'PostgreSQL 端口（留空则自动分配）',
  'serviceSchema.desc.postgres.database': 'PostgreSQL 数据库名称',
  'serviceSchema.desc.postgres.username': 'PostgreSQL 用户名',
  'serviceSchema.desc.postgres.password': 'PostgreSQL 密码（留空则自动生成）',
  'serviceSchema.desc.postgres.docker_image':
    '使用的 Docker 镜像（默认为官方 PostgreSQL + WAL-G 镜像；支持 TimescaleDB 与 pgvector）',
  'serviceSchema.desc.postgres.env':
    '附加容器环境变量，例如 TZ=UTC。平台托管变量（POSTGRES_*、PG*、AWS_*、WALG_*）会被拒绝；保存后保留数据并重建容器生效。',

  'serviceSchema.desc.mariadb.host': 'MariaDB 主机地址',
  'serviceSchema.desc.mariadb.port': 'MariaDB 宿主机端口（留空则自动分配）',
  'serviceSchema.desc.mariadb.database': '初始应用数据库名',
  'serviceSchema.desc.mariadb.username': '初始应用用户名',
  'serviceSchema.desc.mariadb.password':
    '应用用户密码（至少 8 位，留空则自动生成）',
  'serviceSchema.desc.mariadb.root_password':
    '用于管理置备的 Root 密码（至少 8 位，留空则自动生成）',
  'serviceSchema.desc.mariadb.docker_image': '完整的 MariaDB Docker 镜像地址',
  'serviceSchema.desc.mariadb.env':
    '附加容器环境变量，例如 MALLOC_ARENA_MAX=2。平台托管变量（MARIADB_*、MYSQL_*、TZ、AWS_*、WALG_*）会被拒绝。',

  'serviceSchema.desc.mysql.host': 'MySQL 主机地址',
  'serviceSchema.desc.mysql.port': 'MySQL 端口（留空则自动分配）',
  'serviceSchema.desc.mysql.database': '默认 MySQL 数据库名称',
  'serviceSchema.desc.mysql.username': '应用连接 MySQL 用户名',
  'serviceSchema.desc.mysql.password': '应用用户密码（留空则自动生成）',
  'serviceSchema.desc.mysql.root_password':
    'MySQL Root 管理员密码（留空则自动生成）',
  'serviceSchema.desc.mysql.docker_image':
    '完整的 Docker 镜像地址（例如 mysql:8.4、mysql:9.7）',
  'serviceSchema.desc.mysql.env':
    '传递给容器的附加环境变量。平台托管变量（MYSQL_*）会被拒绝。',

  'serviceSchema.desc.mongodb.host': 'MongoDB 主机地址',
  'serviceSchema.desc.mongodb.port': 'MongoDB 端口（留空则自动分配）',
  'serviceSchema.desc.mongodb.database': 'MongoDB 数据库名称',
  'serviceSchema.desc.mongodb.username': 'MongoDB 用户名',
  'serviceSchema.desc.mongodb.password': 'MongoDB 密码（留空则自动生成）',
  'serviceSchema.desc.mongodb.docker_image':
    '使用的 MongoDB Docker 镜像（默认为官方 MongoDB + WAL-G 镜像）',
  'serviceSchema.desc.mongodb.env':
    '附加容器环境变量，例如 TZ=UTC。平台托管变量（MONGO_*、AWS_*、WALG_*）会被拒绝。',

  'serviceSchema.desc.redis.host': 'Redis 主机地址',
  'serviceSchema.desc.redis.port': 'Redis 端口（留空则自动分配）',
  'serviceSchema.desc.redis.password':
    'Redis 密码（至少 8 位，留空则自动生成）',
  'serviceSchema.desc.redis.docker_image':
    '完整的 Redis Docker 镜像地址（默认为官方 Redis + WAL-G 镜像）',
  'serviceSchema.desc.redis.env':
    '附加容器环境变量，例如 TZ=UTC。平台托管变量（REDIS*、AWS_*、WALG_*）会被拒绝。',

  'serviceSchema.desc.valkey.host': 'Valkey 主机地址',
  'serviceSchema.desc.valkey.port': 'Valkey 端口（留空则自动分配）',
  'serviceSchema.desc.valkey.password':
    'Valkey 密码（至少 8 位，留空则自动生成）',
  'serviceSchema.desc.valkey.docker_image':
    '完整的 Docker 镜像地址（例如 valkey/valkey:8.1）',
  'serviceSchema.desc.valkey.env':
    '传递给容器的附加环境变量。平台托管变量（VALKEY_*、REDIS_*）会被拒绝。',

  'serviceSchema.desc.wodenbase.host': 'WodenBase 主机地址',
  'serviceSchema.desc.wodenbase.port':
    'WodenBase MySQL 协议端口（默认 8738，留空则自动分配）',
  'serviceSchema.desc.wodenbase.database': '默认 WodenBase 数据库名称',
  'serviceSchema.desc.wodenbase.username': '应用读写 WodenBase 用户名',
  'serviceSchema.desc.wodenbase.password': '应用用户密码（留空则自动生成）',
  'serviceSchema.desc.wodenbase.root_password':
    'WodenBase Root 管理员密码（留空则自动生成）',
  'serviceSchema.desc.wodenbase.enable_rest':
    '默认关闭。按需开启后提供 HTTPS REST SQL（/api/v1/sql），仅绑定内网/loopback 端口 8739（需先开启托管 Server TLS）。关联应用将注入 WODENBASE_REST_URL 与 WODENBASE_REST_API_KEY。',
  'serviceSchema.desc.wodenbase.enable_mcp':
    '默认关闭。按需开启后提供 HTTPS MCP（/mcp），仅绑定内网/loopback 端口 8739（需先开启托管 Server TLS）。严格绑定只读账号 wc_ro，绝不混注到关联应用环境变量中。',
  'serviceSchema.desc.wodenbase.docker_image':
    '完整的 Docker 镜像地址（默认：ghcr.io/web-casa/wodenbase:1.1.3）',
  'serviceSchema.desc.wodenbase.env':
    '传递给服务容器的附加环境变量。平台托管变量（WB_ROOT_PASSWORD、WB_REST_ENCRYPT_KEY、WB_DATA_DIR、WB_PORT、WB_HOST、WB_SSL_*、WB_REQUIRE_SECURE_TRANSPORT、WB_REST_*、WB_MCP_*）会被拒绝。',

  // Managed service schema enum display labels (submitted values remain raw)
  'serviceSchema.enum.size_profile.small':
    '小型（512 MB 内存，0.75 vCPU，50 最大连接）',
  'serviceSchema.enum.size_profile.standard':
    '标准（1 GB 内存，1.5 vCPU，100 最大连接）',
  'serviceSchema.enum.size_profile.dedicated':
    '独享（不限宿主机内存/CPU，200 最大连接）',
  'serviceSchema.enum.binlog_archive_interval.1m':
    '每 1 分钟（RPO 最低，上传最频繁）',
  'serviceSchema.enum.binlog_archive_interval.5m': '每 5 分钟（默认）',
  'serviceSchema.enum.binlog_archive_interval.15m': '每 15 分钟',
  'serviceSchema.enum.binlog_archive_interval.60m':
    '每 60 分钟（上传开销最低，RPO 最高）',
  'serviceSchema.enum.ssl_mode.disable': '禁用（不使用 SSL）',
  'serviceSchema.enum.ssl_mode.allow': '允许（优先非 SSL 连接）',
  'serviceSchema.enum.ssl_mode.prefer': '优先（优先使用 SSL，默认）',
  'serviceSchema.enum.ssl_mode.require': '强制（始终加密连接）',
  'serviceSchema.enum.ssl_mode.verify-ca': '验证 CA 证书',
  'serviceSchema.enum.ssl_mode.verify-full': '验证 CA 证书与主机名',

  // ProviderMetadata descriptions
  'serviceProvider.description.postgres': '开源关系型数据库管理系统',
  'serviceProvider.description.mariadb':
    '共享 MariaDB 服务器，为每个项目提供独立数据库',
  'serviceProvider.description.mysql': '广泛使用的开源关系型 SQL 数据库',
  'serviceProvider.description.mongodb': 'NoSQL 文档型数据库',
  'serviceProvider.description.redis': '高性能内存数据结构存储',
  'serviceProvider.description.valkey':
    '高性能开源 Redis 兼容键值存储',
  'serviceProvider.description.wodenbase':
    'MySQL 兼容关系与向量数据库，可选开启 HTTPS REST SQL 与严格只读 MCP',
  'serviceProvider.description.s3': '兼容 S3 的对象存储（RustFS）',
  'serviceProvider.description.minio':
    '兼容 S3 的对象存储（已弃用，请改用 S3 / RustFS）',
  'serviceProvider.description.rustfs': '高性能 S3 兼容对象存储',
  'serviceProvider.description.kv': '基于 Redis 的托管键值存储',
  'serviceProvider.description.blob': '基于 RustFS 的托管 S3 兼容对象存储',
} as const satisfies Record<keyof typeof enServicesCreate, string>
