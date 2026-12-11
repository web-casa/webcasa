// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enGitDeliveryDetail } from '../en/gitDeliveryDetail'

export const zhCNGitDeliveryDetail = {
  // GitProviderDetail
  'gitProviderDetail.breadcrumbParent': 'Git 提供商',
  'gitProviderDetail.pageTitle': 'Git 提供商',
  'gitProviderDetail.pageTitleWithName': '{{name}} - Git 提供商',
  'gitProviderDetail.resourceName': 'Git 提供商',
  'gitProviderDetail.unknownError': '未知错误',
  'gitProviderDetail.notFound.title': '未找到 Git 提供商',
  'gitProviderDetail.notFound.description':
    '你要查找的 Git 提供商不存在或已被删除。',
  'gitProviderDetail.status.active': '活跃',
  'gitProviderDetail.status.inactive': '未启用',
  'gitProviderDetail.badge.default': '默认',
  'gitProviderDetail.fact.type': '类型',
  'gitProviderDetail.fact.authMethod': '认证方式',
  'gitProviderDetail.fact.baseUrl': '基础 URL',
  'gitProviderDetail.fact.created': '创建时间',
  'gitProviderDetail.fact.updated': '更新时间',
  'gitProviderDetail.action.installGithubApp': '安装 GitHub App',
  'gitProviderDetail.action.authorize': '授权',
  'gitProviderDetail.action.menuSr': '提供商操作',
  'gitProviderDetail.action.editCredentials': '编辑凭据',
  'gitProviderDetail.action.deleteProvider': '删除提供商',
  'gitProviderDetail.reauthorize.completing': '正在完成重新授权…',
  'gitProviderDetail.reauthorize.success':
    '连接已重新授权，关联的项目、仓库与 Webhook 均已保持不变。',
  'gitProviderDetail.reauthorize.tryAgain': '请再次尝试重新授权。',
  'gitProviderDetail.reauthorize.failed': '重新授权失败：{{detail}}',
  'gitProviderDetail.sync.errorTitle': '同步仓库失败',
  'gitProviderDetail.sync.started': '已开始同步仓库',
  'gitProviderDetail.sync.startFailed': '启动仓库同步失败：{{detail}}',
  'gitProviderDetail.delete.success': 'Git 提供商已删除',
  'gitProviderDetail.delete.failed': '删除提供商失败：{{detail}}',
  'gitProviderDetail.delete.resourceType': 'Git 提供商',
  'gitProviderDetail.delete.consequences':
    '其下的 {{count}} 个连接及已同步仓库将一并删除。若仍有服务正从此提供商部署，删除将被阻止并在错误中列出相关服务。',
  'gitProviderDetail.authorize.opening': '正在打开授权页面…',
  'gitProviderDetail.authorize.failed': '启动授权失败：{{detail}}',
  'gitProviderDetail.githubApp.baseUrlMissing': '未设置 Base URL',
  'gitProviderDetail.githubApp.openingInstall':
    '正在新标签页中打开 GitHub App 安装页面',
  'gitProviderDetail.githubApp.createdTitle': 'GitHub App 创建成功！',
  'gitProviderDetail.githubApp.createdDescription':
    '现在可以安装该应用以连接你的代码仓库。',
  'gitProviderDetail.githubAppSetup.title': 'GitHub App 配置',
  'gitProviderDetail.githubAppSetup.description':
    '此提供商使用 GitHub App 认证，提供更高的安全性与完整功能。',
  'gitProviderDetail.githubAppSetup.installRequiredTitle': '需要安装',
  'gitProviderDetail.githubAppSetup.installRequiredBody':
    '要使用此 GitHub 提供商，你需要先将该 GitHub App 安装到你的 GitHub 个人账号或组织中。',
  'gitProviderDetail.patNotice.title': '个人访问令牌',
  'gitProviderDetail.patNotice.body':
    '此提供商使用个人访问令牌进行认证，令牌均经过加密安全存储。如需更高的安全性与自动部署能力，建议改用 GitHub App 认证。',
  'gitProviderDetail.connections.title': '连接',
  'gitProviderDetail.connections.loading': '正在加载连接…',
  'gitProviderDetail.connections.emptyTitle': '暂无连接',
  'gitProviderDetail.connections.emptyDescription':
    '该提供商下尚未关联任何 Git 连接。',

  // CredentialsEditorDialog
  'gitCredentialsEditor.title': '编辑凭据',
  'gitCredentialsEditor.description':
    '填写下方任意字段即可替换；留空的字段将保留当前值。已保存的密钥永远不会明文显示。',
  'gitCredentialsEditor.reauthorizeNotice':
    '更新凭据后，现有连接可能需要重新授权才能使新配置生效。',
  'gitCredentialsEditor.toast.updated': '凭据已更新',
  'gitCredentialsEditor.toast.updateFailed': '更新凭据失败',
  'gitCredentialsEditor.toast.noChanges': '没有需要保存的更改',
  'gitCredentialsEditor.error.checkValues': '请检查输入内容后重试。',
  'gitCredentialsEditor.error.notSaved': '凭据未能保存：{{detail}}',
  'gitCredentialsEditor.error.pairedRequired':
    '必填：替换{{partner}}时必须同时提供{{field}}。',
  'gitCredentialsEditor.saving': '正在保存…',
  'gitCredentialsEditor.save': '保存凭据',
  'gitCredentialsEditor.placeholder.keepCurrent': '留空以保留当前值',
  'gitCredentialsEditor.placeholder.gitlabAppDetails':
    '来自你的 GitLab 应用详情',
  'gitCredentialsEditor.placeholder.gitlabAppDetailsShort':
    '来自 GitLab 应用详情',
  'gitCredentialsEditor.field.appId': 'App ID',
  'gitCredentialsEditor.field.clientId': 'Client ID',
  'gitCredentialsEditor.field.clientSecret': 'Client Secret',
  'gitCredentialsEditor.field.privateKeyPem': '私钥（PEM）',
  'gitCredentialsEditor.field.webhookSecret': 'Webhook 密钥',
  'gitCredentialsEditor.field.gitlabApplicationIdClientId':
    '应用 ID（Client ID）',
  'gitCredentialsEditor.field.gitlabClientSecret': '密钥（Client Secret）',
  'gitCredentialsEditor.field.applicationId': '应用 ID',
  'gitCredentialsEditor.field.secret': '密钥',
  'gitCredentialsEditor.field.personalAccessToken': '个人访问令牌',
  'gitCredentialsEditor.field.username': '用户名',
  'gitCredentialsEditor.field.appPassword': '应用密码',
  'gitCredentialsEditor.field.passwordOrToken': '密码或令牌',
  'gitCredentialsEditor.field.privateKey': '私钥',
  'gitCredentialsEditor.field.publicKey': '公钥',
  'gitCredentialsEditor.help.githubAppId':
    '来自 GitHub App 设置中的整数 App ID。',
  'gitCredentialsEditor.help.privateKeyPem':
    '粘贴包含 BEGIN/END 行的完整 PEM 私钥。',
  'gitCredentialsEditor.help.githubPat':
    '需要具备 `repo` 权限范围的 GitHub 个人访问令牌。',
  'gitCredentialsEditor.help.gitlabPat':
    '需要具备 `api`、`read_repository` 和 `write_repository` 权限范围的 GitLab 个人访问令牌。',
  'gitCredentialsEditor.help.sshPrivateKey':
    '粘贴包含 BEGIN/END 行的完整私钥，需与公钥一并替换。',

  // GitConnectionDetail & git-connection helpers
  'gitConnectionDetail.provider.generic': '其他 Git 提供商',
  'gitConnectionDetail.authMethod.token': '个人访问令牌',
  'gitConnectionDetail.sort.pushed': '最近推送',
  'gitConnectionDetail.sort.updated': '最近更新',
  'gitConnectionDetail.sort.name': '名称（A–Z）',
  'gitConnectionDetail.sort.created': '最新创建',
  'gitConnectionDetail.breadcrumbParent': 'Git 提供商',
  'gitConnectionDetail.pageTitle': 'Git 连接',
  'gitConnectionDetail.pageTitleWithNames':
    '{{account}} - {{provider}} - Git 连接',
  'gitConnectionDetail.resource.connection': 'Git 连接',
  'gitConnectionDetail.resource.provider': 'Git 提供商',
  'gitConnectionDetail.notFound.title': '未找到 Git 连接',
  'gitConnectionDetail.notFound.description':
    '此提供商下不存在该连接，或该连接已被删除。',
  'gitConnectionDetail.status.inactive': '未启用',
  'gitConnectionDetail.status.tokenExpired': '令牌已过期',
  'gitConnectionDetail.status.unhealthy': '异常',
  'gitConnectionDetail.status.syncing': '同步中',
  'gitConnectionDetail.status.active': '活跃',
  'gitConnectionDetail.fact.provider': '提供商',
  'gitConnectionDetail.fact.accountType': '账号类型',
  'gitConnectionDetail.fact.health': '健康状态',
  'gitConnectionDetail.fact.lastSynced': '上次同步',
  'gitConnectionDetail.fact.repositories': '代码仓库',
  'gitConnectionDetail.fact.matchingCount': '{{count}} 个匹配',
  'gitConnectionDetail.fact.connected': '连接时间',
  'gitConnectionDetail.accountType.unknown': '未知',
  'gitConnectionDetail.table.repository': '仓库',
  'gitConnectionDetail.table.visibility': '可见性',
  'gitConnectionDetail.table.language': '语言',
  'gitConnectionDetail.table.defaultBranch': '默认分支',
  'gitConnectionDetail.table.lastPush': '最近推送',
  'gitConnectionDetail.table.actions': '操作',
  'gitConnectionDetail.visibility.all': '全部仓库',
  'gitConnectionDetail.visibility.public': '公开',
  'gitConnectionDetail.visibility.private': '私有',
  'gitConnectionDetail.action.deploy': '部署',
  'gitConnectionDetail.action.checkHealth': '检查健康状态',
  'gitConnectionDetail.action.syncing': '正在同步…',
  'gitConnectionDetail.action.syncRepositories': '同步仓库',
  'gitConnectionDetail.action.retrySync': '重试同步',
  'gitConnectionDetail.repositories.heading': '代码仓库',
  'gitConnectionDetail.repositories.searchPlaceholder': '搜索仓库…',
  'gitConnectionDetail.repositories.searchAria': '搜索仓库',
  'gitConnectionDetail.repositories.filterVisibilityAria': '按可见性筛选',
  'gitConnectionDetail.repositories.sortByAria': '排序方式',
  'gitConnectionDetail.repositories.loadErrorTitle': '无法加载代码仓库',
  'gitConnectionDetail.repositories.requestFailed': '请求失败。',
  'gitConnectionDetail.repositories.paginationAria': '仓库列表分页',
  'gitConnectionDetail.repositories.pageSizeAria': '每页仓库数量',
  'gitConnectionDetail.repositories.openOnProvider':
    '在提供商页面打开 {{repo}}',
  'gitConnectionDetail.sync.timeoutTitle': '等待 2 分钟后仍无同步结果',
  'gitConnectionDetail.sync.timeoutDescription':
    '同步可能仍在服务端进行，请刷新页面重新查看。',
  'gitConnectionDetail.sync.failedTitle': '仓库同步失败',
  'gitConnectionDetail.sync.succeededTitle': '仓库同步完成',
  'gitConnectionDetail.sync.succeededDescription':
    '已从 {{account}} 同步 {{count}} 个仓库。',
  'gitConnectionDetail.sync.startedTitle': '已开始同步仓库',
  'gitConnectionDetail.sync.startedDescription':
    '仓库同步完成后列表会自动更新。',
  'gitConnectionDetail.sync.startFailedTitle': '启动仓库同步失败',
  'gitConnectionDetail.sync.lastFailedTitle': '上次仓库同步失败',
  'gitConnectionDetail.sync.syncingSoFar': '同步中 · 已同步 {{count}} 个',
  'gitConnectionDetail.sync.failedAt': '失败 · {{time}}',
  'gitConnectionDetail.sync.never': '从未',
  'gitConnectionDetail.health.healthy': '健康',
  'gitConnectionDetail.health.unhealthy': '异常',
  'gitConnectionDetail.health.notChecked': '未检查',
  'gitConnectionDetail.health.lastChecked': '上次检查：{{time}}',
  'gitConnectionDetail.health.neverChecked': '尚未运行过健康检查',
  'gitConnectionDetail.health.toastHealthy': '连接“{{name}}”状态正常',
  'gitConnectionDetail.health.toastStatus': '连接“{{name}}”状态为{{status}}',
  'gitConnectionDetail.health.toastFailed': '健康检查失败',
  'gitConnectionDetail.problem.inactiveTitle': '此连接未启用',
  'gitConnectionDetail.problem.inactivePrefix':
    '服务无法从此连接部署，其仓库也不会同步。请前往',
  'gitConnectionDetail.problem.inactiveSuffix': '启用该连接。',
  'gitConnectionDetail.problem.providerConnectionsLink': '提供商连接列表',
  'gitConnectionDetail.problem.reauthPrefix':
    '在重新授权之前，仓库同步和部署都会失败。建立该连接的用户可以前往',
  'gitConnectionDetail.problem.reauthSuffix': '点击“重新授权”。',
  'gitConnectionDetail.problem.noReauthPrefix':
    '在重新连接该账号之前，仓库同步和部署都会失败。此提供商的认证方式不支持重新授权操作，请先',
  'gitConnectionDetail.problem.addGitlabOauthLink': '添加 GitLab OAuth 提供商',
  'gitConnectionDetail.problem.noReauthSuffix': '并通过它重新连接该账号。',
  'gitConnectionDetail.problem.expiredTitle': '访问令牌已过期',
  'gitConnectionDetail.problem.expiredPrefix':
    '在替换令牌之前，仓库同步和部署都会失败。请前往',
  'gitConnectionDetail.problem.expiredSuffix': '更新令牌。',
  'gitConnectionDetail.problem.unhealthyTitle': '上次健康检查失败',
  'gitConnectionDetail.problem.unhealthyFallback':
    '提供商拒绝了使用此连接发起的请求。',
  'gitConnectionDetail.problem.consecutiveFailures':
    '（已连续失败 {{count}} 次）',
  'gitConnectionDetail.problem.noCredentialsTitle': '此连接缺少认证凭据',
  'gitConnectionDetail.problem.noCredentialsBody':
    '当前仅能读取公开仓库。重新连接账号后即可同步私有仓库。',
  'gitConnectionDetail.providerPanel.heading': 'Git 提供商',
  'gitConnectionDetail.providerPanel.type': '类型',
  'gitConnectionDetail.providerPanel.authMethod': '认证方式',
  'gitConnectionDetail.providerPanel.baseUrl': '基础 URL',
  'gitConnectionDetail.providerPanel.default': '默认',
  'gitConnectionDetail.providerPanel.status': '提供商状态',
  'gitConnectionDetail.providerPanel.installationId': 'Installation ID',
  'gitConnectionDetail.providerPanel.credentials': '凭据',
  'gitConnectionDetail.providerPanel.credentialsStored': '已存储',
  'gitConnectionDetail.providerPanel.credentialsNone': '无',
  'gitConnectionDetail.providerPanel.connectionId': '连接 ID',
  'gitConnectionDetail.providerPanel.settingsLink': '提供商设置',
  'gitConnectionDetail.empty.filteredTitle': '没有符合当前筛选条件的仓库',
  'gitConnectionDetail.empty.clearFilters': '清除筛选',
  'gitConnectionDetail.empty.syncingTitle': '正在同步仓库…',
  'gitConnectionDetail.empty.lastSyncFailedTitle': '暂无仓库——上次同步失败',
  'gitConnectionDetail.empty.noneFoundTitle': '上次同步未发现任何仓库',
  'gitConnectionDetail.empty.notSyncedTitle': '尚未同步任何仓库',
  'gitConnectionDetail.empty.syncingDesc': '仓库会在拉取后陆续显示在此处。',
  'gitConnectionDetail.empty.idleDesc':
    '同步操作会拉取 {{account}} 有权访问的全部仓库，方便你随时部署。',

  // ConnectionsCompactList & reauthorization
  'gitConnectionsList.gitlabAuthorizationRejected':
    'GitLab 已不再接受此连接的授权',
  'gitConnectionsList.status.tokenExpired': '访问令牌已过期',
  'gitConnectionsList.status.active': '活跃',
  'gitConnectionsList.status.inactive': '未启用',
  'gitConnectionsList.status.syncing': '同步中',
  'gitConnectionsList.status.syncingCount': '同步中 · {{count}}',
  'gitConnectionsList.status.reauthorizationRequired': '需要重新授权',
  'gitConnectionsList.status.reconnectionRequired': '需要重新连接',
  'gitConnectionsList.health.healthy': '健康',
  'gitConnectionsList.health.unhealthy': '异常',
  'gitConnectionsList.health.notChecked': '未检查',
  'gitConnectionsList.health.notCheckedYet': '尚未检查',
  'gitConnectionsList.health.neverCheckedTooltip': '尚未运行过健康检查',
  'gitConnectionsList.health.lastChecked': '上次检查：{{time}}',
  'gitConnectionsList.accountType.unknown': '未知',
  'gitConnectionsList.time.checked': '检查于',
  'gitConnectionsList.time.neverChecked': '从未检查',
  'gitConnectionsList.time.synced': '同步于',
  'gitConnectionsList.time.neverSynced': '从未同步',
  'gitConnectionsList.time.added': '添加于',
  'gitConnectionsList.toast.deleted': '连接已删除',
  'gitConnectionsList.toast.deleteFailed': '删除连接失败',
  'gitConnectionsList.toast.healthHealthy': '连接“{{name}}”状态正常',
  'gitConnectionsList.toast.healthUnhealthy': '连接“{{name}}”状态异常',
  'gitConnectionsList.toast.healthStatus': '健康状态：{{status}}',
  'gitConnectionsList.toast.healthCheckFailed': '健康检查失败',
  'gitConnectionsList.toast.reauthorizeStartFailed': '无法启动重新授权',
  'gitConnectionsList.action.authorizing': '正在授权…',
  'gitConnectionsList.action.reauthorize': '重新授权',
  'gitConnectionsList.action.addGitlabOauth': '添加 GitLab OAuth 提供商',
  'gitConnectionsList.action.openMenu': '打开菜单',
  'gitConnectionsList.action.viewRepositories': '查看仓库',
  'gitConnectionsList.action.checkNow': '立即检查',
  'gitConnectionsList.action.syncRepositories': '同步仓库',
  'gitConnectionsList.action.updateToken': '更新令牌',
  'gitConnectionsList.action.deleteConnection': '删除连接',
  'gitConnectionsList.delete.resourceType': 'Git 连接',
  'gitConnectionsList.delete.consequences':
    '与此连接关联的所有仓库都将从 Web.Casa 中移除。若仍有项目正从此连接部署，删除将被阻止。',

  // DeliveryProfiles, DeliveryProfileDetail & DeliveryProviderChoice
  'deliveryProfiles.title': '交付配置',
  'deliveryProfiles.description':
    '选择项目流量如何到达你的应用。Bunny 配置同时保存 Pull Zone 信息。',
  'deliveryProfiles.action.create': '创建配置',
  'deliveryProfiles.action.manageDnsProviders': '管理 DNS 服务商',
  'deliveryProfiles.toast.defaultUpdated': '已更新新建项目的默认交付配置',
  'deliveryProfiles.toast.created': '交付配置已创建',
  'deliveryProfiles.toast.deleted': '交付配置已删除',
  'deliveryProfiles.validation.nameRequired': '请输入配置名称',
  'deliveryProfiles.validation.nameMax': '配置名称不能超过 100 个字符',
  'deliveryProfiles.validation.bunnyPullZoneRequired':
    '请输入 Bunny Pull Zone ID',
  'deliveryProfiles.validation.bunnyPullZonePositive':
    '请输入正整数形式的 Bunny Pull Zone ID',
  'deliveryProfiles.validation.bunnyApiKeyRequired': '请输入 Bunny API 密钥',
  'deliveryProfiles.dnsBanner.title': 'DNS 与交付方式分开配置',
  'deliveryProfiles.dnsBanner.descPrefix':
    '请先连接 DNS 服务商，然后在项目的域名页面选择交付配置。如果你的域名区托管在 Bunny，可',
  'deliveryProfiles.dnsBanner.connectBunnyLink': '连接 Bunny DNS',
  'deliveryProfiles.dnsBanner.descSuffix': '。',
  'deliveryProfiles.defaultSection.title': '新建项目的默认交付方式',
  'deliveryProfiles.defaultSection.description':
    '仅在创建新项目时生效，不会修改已有项目。每个项目均可在创建时或域名设置中覆盖此选择。',
  'deliveryProfiles.defaultSection.adminRequired':
    '修改此默认设置需要实例设置访问权限。',
  'deliveryProfiles.defaultSection.cloudflareNotReady':
    '请先创建一个 Cloudflare 交付配置，并连接一个已启用的 DNS 服务商。',
  'deliveryProfiles.defaultSection.setupBunnyLink': '配置 bunny.net CDN',
  'deliveryProfiles.defaultSection.bunnyNotReadySuffix':
    '，提供可用的 Pull Zone 与账号 API 密钥。Bunny DNS 为可选项，你可以使用任意受支持的 DNS 服务商管理域名区。',
  'deliveryProfiles.resource.capabilities': '交付能力',
  'deliveryProfiles.kind.bunny': 'bunny.net CDN',
  'deliveryProfiles.kind.cloudflare': 'Cloudflare 代理',
  'deliveryProfiles.kind.directShort': '直连',
  'deliveryProfiles.kind.directOrigin': '直连源站',
  'deliveryProfiles.config.dnsPerDomain': '按域名选择 DNS 连接',
  'deliveryProfiles.config.pullZonePermission':
    '需具备 DNS 服务商读取权限方可查看 Pull Zone',
  'deliveryProfiles.config.pullZoneId': 'Pull Zone {{id}}',
  'deliveryProfiles.table.colProfile': '配置名称',
  'deliveryProfiles.table.colDelivery': '交付方式',
  'deliveryProfiles.table.colConfiguration': '配置详情',
  'deliveryProfiles.table.colActions': '操作',
  'deliveryProfiles.table.viewDetailsAria': '查看 {{name}} 详情',
  'deliveryProfiles.table.deleteAria': '删除 {{name}}',
  'deliveryProfiles.empty.title': '暂无交付配置',
  'deliveryProfiles.empty.description':
    '创建交付配置，以便在配置新域名时选择直连、Cloudflare 或 Bunny 交付方式。',
  'deliveryProfiles.paginationAria': '交付配置分页',
  'deliveryProfiles.dialog.title': '创建交付配置',
  'deliveryProfiles.dialog.description':
    '多个项目可以共享此配置。在应用新的域名设置之前，现有的 DNS 记录和证书配置不会改变。',
  'deliveryProfiles.dialog.nameLabel': '配置名称',
  'deliveryProfiles.dialog.namePlaceholder': '前端站点交付',
  'deliveryProfiles.dialog.deliveryLabel': '交付方式',
  'deliveryProfiles.dialog.requirementsTitle': '{{name}} 前置要求',
  'deliveryProfiles.dialog.bunnyDescription':
    '通过 Bunny CDN 交付域名（例如 app.example.com）。请使用指向 Web.Casa 边缘目标且启用了 Add Host Header 的可用 Pull Zone。API 密钥会加密存储且不再显示。DNS 需单独配置，Bunny DNS 连接为可选项。',
  'deliveryProfiles.dialog.pullZoneIdLabel': 'Pull Zone ID',
  'deliveryProfiles.dialog.bunnyApiKeyLabel': 'Bunny API 密钥',
  'deliveryProfiles.dialog.bunnyApiKeyPlaceholder': '输入你的账号 API 密钥',
  'deliveryProfiles.dialog.setupCapabilityLink': '配置 {{name}}',
  'deliveryProfiles.dialog.setupCapabilitySuffix': '后再将此配置应用到域名。',
  'deliveryProfiles.dialog.creating': '正在创建…',
  'deliveryProfiles.delete.resourceType': '交付配置',
  'deliveryProfiles.delete.consequences':
    '已被项目默认设置、环境覆盖或域名绑定引用的交付配置无法删除。',
  'deliveryProfiles.choice.groupAria': '交付服务商',
  'deliveryProfiles.choice.noneTitle': '不设默认 CDN',
  'deliveryProfiles.choice.noneDesc': '在添加域名时再单独配置交付方式。',
  'deliveryProfiles.choice.cloudflareReady':
    '交付配置已就绪。如需管理解析记录，请单独连接 DNS 服务商。',
  'deliveryProfiles.choice.cloudflareUnconfigured':
    '请先创建交付配置并连接 Cloudflare DNS。',
  'deliveryProfiles.choice.bunnyReady':
    '已验证的 Pull Zone 与交付配置均已就绪。',
  'deliveryProfiles.choice.bunnyUnconfigured':
    '需要可用的 Pull Zone 及交付配置。',
  'deliveryProfiles.detail.defaultTitle': '交付配置',
  'deliveryProfiles.detail.hiddenDetail': '需具备 DNS 服务商读取权限方可查看',
  'deliveryProfiles.detail.backToProfiles': '返回交付配置列表',
  'deliveryProfiles.detail.notFoundTitle': '未找到交付配置',
  'deliveryProfiles.detail.notFoundById':
    '不存在 ID 为 {{id}} 的交付配置，它可能已被删除。',
  'deliveryProfiles.detail.invalidId': '“{{id}}”不是有效的交付配置 ID。',
  'deliveryProfiles.detail.directToTempsOrigin': '直连 Web.Casa 源站',
  'deliveryProfiles.detail.factCreated': '创建时间',
  'deliveryProfiles.detail.factProfileId': '配置 ID',
  'deliveryProfiles.detail.description':
    '可用于项目默认设置、环境和域名的可复用交付方案。创建配置不会改变现有域名。',
  'deliveryProfiles.detail.configDesc': '此配置将流量路由至你的应用的方式',
  'deliveryProfiles.detail.pullZoneHostname': 'Pull Zone 主机名',
  'deliveryProfiles.detail.apiKey': 'API 密钥',
  'deliveryProfiles.detail.apiKeyStored': '已加密安全存储，无法再次查看',
  'deliveryProfiles.detail.bunnyVerifiedNote':
    '创建此配置时已验证该 Pull Zone 和 API 密钥。如需使用其他 Pull Zone 或密钥，请创建新的交付配置。',
  'deliveryProfiles.detail.dnsConnection': 'DNS 连接',
  'deliveryProfiles.detail.dnsConnectionDesc': '在配置各个域名时分别选择',
  'deliveryProfiles.detail.cloudflareNote':
    'Cloudflare 凭据与域名区均在 DNS 服务商中统一管理。所有 Cloudflare 交付配置的行为完全一致，仅名称和绑定关系不同。',
  'deliveryProfiles.detail.directNote':
    '直连交付无需配置专属凭据。请在设置域名时选择 DNS 连接与源站。',

  // AddClusterMember
  'addClusterMember.title': '添加集群成员',
  'addClusterMember.description':
    '置备一个新副本并将其注册到现有的 pg_auto_failover 监控节点。角色协调器将在下一次周期自动刷新按角色映射的 VIP 记录。',
  'addClusterMember.breadcrumb.databases': '数据库',
  'addClusterMember.breadcrumb.serviceFallback': '服务 {{id}}',
  'addClusterMember.error.loadMember': '加载集群成员失败',
  'addClusterMember.error.startProvisioning': '启动置备失败',
  'addClusterMember.toast.startedTitle': '已开始置备',
  'addClusterMember.toast.startedDesc': '正在创建成员 {{container}}。',
  'addClusterMember.action.backToService': '返回服务',
  'addClusterMember.action.startProvisioning': '开始置备',
  'addClusterMember.action.doneBackToService': '完成——返回服务',
  'addClusterMember.action.hidePage': '隐藏此页面（后台继续置备）',
  'addClusterMember.field.role': '角色',
  'addClusterMember.field.replica': '副本',
  'addClusterMember.field.roleHelp':
    '运行时仅支持添加副本节点。监控节点为单实例，主节点由 pg_auto_failover 自动选举。',
  'addClusterMember.field.node': '节点',
  'addClusterMember.field.nodePlaceholder': '选择节点…',
  'addClusterMember.field.controlPlane': '控制平面',
  'addClusterMember.field.nodeHelp':
    '为实现真正的高可用，建议将新副本部署在与当前主节点不同的节点上。',
  'addClusterMember.timeline.reserving': '正在预留…',
  'addClusterMember.timeline.onNode': '位于节点 {{nodeId}}',
  'addClusterMember.timeline.failedTitle': '置备失败',
  'addClusterMember.step.insertingRow.label': '预留槽位',
  'addClusterMember.step.insertingRow.desc':
    '分配下一个序号并在 service_members 表中插入占位记录。',
  'addClusterMember.step.provisioningContainer.label': '置备容器',
  'addClusterMember.step.provisioningContainer.desc':
    '拉取 postgres-ha 镜像并在所选节点上启动新的副本容器。',
  'addClusterMember.step.registeringDns.label': '注册 DNS 记录',
  'addClusterMember.step.registeringDns.desc':
    '发布该成员专属的 A 记录，以便集群内其他成员能够解析。',
  'addClusterMember.step.done.label': '加入集群',
  'addClusterMember.step.done.desc':
    'pg_autoctl 向监控节点注册；协调器将在下一次周期（≤30 秒）刷新按角色映射的 VIP 记录。',
} as const satisfies Record<keyof typeof enGitDeliveryDetail, string>
