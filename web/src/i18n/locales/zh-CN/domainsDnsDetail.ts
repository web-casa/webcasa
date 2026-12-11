// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enDomainsDnsDetail } from '../en/domainsDnsDetail'

export const zhCNDomainsDnsDetail = {
  'deliveryErrors.requestFailed': '无法完成请求，请重试。',
  'deliveryErrors.noResult': '服务器未返回结果，请刷新后重试。',

  // Renewal attempts helper
  'renewalAttempts.stage.requestChallenge': '创建订单',
  'renewalAttempts.stage.dnsAutomation': 'DNS 服务商记录',
  'renewalAttempts.stage.completeChallenge': '完成验证',
  'renewalAttempts.outcome.success': '已成功',
  'renewalAttempts.outcome.manual': '需要手动处理',
  'renewalAttempts.outcome.failed': '已失败',

  // Hostname conflicts helper & list
  'hostnameConflicts.recordValue': '{{value}}（{{mode}}）',
  'hostnameConflicts.mode.proxied': '已代理',
  'hostnameConflicts.mode.dnsOnly': '仅 DNS',
  'hostnameConflicts.title.one': '有 1 条 DNS 记录需要决定',
  'hostnameConflicts.title.other': '有 {{count}} 条 DNS 记录需要决定',
  'hostnameConflicts.description':
    'Web.Casa 绝不会覆盖并非由其托管的 DNS 记录。你可以选择接管记录并让 Web.Casa 将其指向新值，或跳过该主机名以原样保留现有记录。无论如何，其他所有变更都会照常应用。',
  'hostnameConflicts.decisionAria': '为 {{recordType}} {{name}} 选择处理方式',
  'hostnameConflicts.adoptLabel': '接管此记录并将其指向',
  'hostnameConflicts.skipLabel': '跳过此主机名并原样保留现有记录',
  'hostnameConflicts.cannotAdopt':
    '此记录无法被接管。请跳过它，或在你的 DNS 服务商处修改后重新预览。',

  // Cloudflare token guide
  'cloudflareTokenGuide.tunnelScopeNote':
    '该权限覆盖此 Cloudflare 账号下的所有隧道，而不仅限于 Web.Casa 创建的隧道：若此令牌泄露，所有隧道都会面临风险。如果此账号中已有其他隧道，请为 Web.Casa 使用单独的 Cloudflare 账号。当控制平面具有固定出站 IP 地址时，也可在 Cloudflare 中启用可选的 Client IP Address Filtering 以限制该令牌的访问来源。',
  'cloudflareTokenGuide.checklist.heading': 'Cloudflare API 令牌需要以下配置',
  'cloudflareTokenGuide.checklist.permissionsHeading': '权限',
  'cloudflareTokenGuide.permission.zoneRead': '用于查找你的域名',
  'cloudflareTokenGuide.permission.dnsEdit': '用于创建和删除 DNS 记录',
  'cloudflareTokenGuide.permission.tunnelEditRequired':
    '用于创建隧道并在工作节点上运行',
  'cloudflareTokenGuide.permission.tunnelEditOptional':
    '仅当工作节点通过 Cloudflare Tunnel 接收流量时需要',
  'cloudflareTokenGuide.checklist.limitedTo': '作用范围限制',
  'cloudflareTokenGuide.checklist.accountResourcesDesc':
    '：仅包含持有你域名的那一个账号',
  'cloudflareTokenGuide.checklist.zoneResourcesDesc':
    '：仅包含 Web.Casa 托管的域名，不要选择“All zones”',
  'cloudflareTokenGuide.checklist.createLink': '在 Cloudflare 中创建',
  'cloudflareTokenGuide.checklist.linkNoteRequired':
    '该链接已预填以上全部三项权限。',
  'cloudflareTokenGuide.checklist.linkNoteOptional':
    '该链接已预填两项 Zone 权限；仅当工作节点通过 Cloudflare Tunnel 接收流量时，再添加隧道权限。',
  'cloudflareTokenGuide.tokenCheck.rejectedFallback':
    'Cloudflare 未接受此令牌。',
  'cloudflareTokenGuide.tokenCheck.state.present': '已具备',
  'cloudflareTokenGuide.tokenCheck.state.missing': '缺失',
  'cloudflareTokenGuide.tokenCheck.state.unverified': '未验证',
  'cloudflareTokenGuide.tokenCheck.reachesMoreThan':
    '访问范围超出了 {{zone}}。',
  'cloudflareTokenGuide.guide.title': '创建仅包含 Web.Casa 所需权限的令牌',
  'cloudflareTokenGuide.guide.step1Prefix': '打开',
  'cloudflareTokenGuide.guide.step1Link': 'Cloudflare 令牌创建表单',
  'cloudflareTokenGuide.guide.step1AfterRequired':
    '。打开后下方权限会自动预填。请勿使用 Global API Key，因为它对你账号拥有全部权限。',
  'cloudflareTokenGuide.guide.step1AfterOptional':
    '。打开后下方权限会自动预填（隧道权限除外，仅在需要时手动添加）。请勿使用 Global API Key，因为它对你账号拥有全部权限。',
  'cloudflareTokenGuide.guide.step2Heading': '权限：',
  'cloudflareTokenGuide.guide.permZoneRead': '，用于查找你的域名',
  'cloudflareTokenGuide.guide.permDnsEdit': '，用于创建和删除 DNS 记录',
  'cloudflareTokenGuide.guide.permTunnelRequired':
    '，用于创建隧道并在工作节点上运行',
  'cloudflareTokenGuide.guide.permTunnelOptional':
    '，仅当工作节点通过 Cloudflare Tunnel 接收流量时需要',
  'cloudflareTokenGuide.guide.step3Desc':
    '：Include → 选择持有你域名的那一个账号。表单默认为“All accounts”，请务必修改。',
  'cloudflareTokenGuide.guide.step4Desc':
    '：Include → Specific zone → 选择 Web.Casa 托管的各个域名。表单默认为“All zones”，请务必修改。',
  'cloudflareTokenGuide.guide.step5Required':
    '可将过期时间留空，或记录到期日：令牌过期后，Web.Casa 将无法继续更新 DNS 记录或隧道。',
  'cloudflareTokenGuide.guide.step5Optional':
    '可将过期时间留空，或记录到期日：令牌过期后，Web.Casa 将无法继续更新 DNS 记录。',
  'cloudflareTokenGuide.guide.footerPrefix': '已有令牌可在',
  'cloudflareTokenGuide.guide.footerLink': 'API 令牌',
  'cloudflareTokenGuide.guide.footerSuffix':
    '中直接编辑以添加权限或区域；令牌值不会改变，因此 Web.Casa 端无需修改。',

  // Domain certificate settings panel
  'domainCertSettings.resource': '证书设置',
  'domainCertSettings.loading': '正在加载证书设置…',
  'domainCertSettings.title': '证书设置',
  'domainCertSettings.description.manual':
    '此手动导入的证书不会自动续期。请上传替换证书，或在下方选择验证方式后点击「续期证书」以替换为 ACME 证书。仅保存设置不会开启自动续期。',
  'domainCertSettings.description.auto':
    '更改仅对新订单生效。当前证书会继续提供服务，且任何进行中的订单将保持其原有验证方式。',
  'domainCertSettings.saveLabel': '保存证书设置',
  'domainCertSettings.toast.saved': '证书设置已保存',
  'domainCertSettings.saveErrorPrefix':
    '无法保存证书设置，你的编辑内容已保留。',
  'domainCertSettings.tryAgain': '请重试。',
  'domainCertSettings.validation.fieldMethod': '验证方式',
  'domainCertSettings.validation.fieldRenewalWindow': '续期窗口',
  'domainCertSettings.validation.fieldAlertWindow': '告警窗口',
  'domainCertSettings.validation.chooseMethod': '请选择一种验证方式。',
  'domainCertSettings.validation.wildcardRequiresDns01':
    '泛域名证书必须使用 DNS-01 验证。',
  'domainCertSettings.validation.renewalDaysRange':
    '请输入 1 到 90 之间的整数。',
  'domainCertSettings.validation.alertDaysRange':
    '请输入 1 到 90 之间的整数，或留空。',
  'domainCertSettings.group.validationRenewal': '验证与续期',
  'domainCertSettings.field.validationMethodLabel': '验证方式',
  'domainCertSettings.field.validationMethodDescWildcard':
    '泛域名证书必须使用 DNS-01 验证。',
  'domainCertSettings.field.validationMethodDesc':
    'HTTP-01 需要此主机名通过 80 端口访问 Web.Casa。DNS-01 通过 DNS TXT 记录验证域名所有权。',
  'domainCertSettings.field.renewalDaysLabel': '到期前提前续期（天）',
  'domainCertSettings.field.renewalDaysDesc':
    '1–90 天，上限为证书有效期的三分之一，以避免过早续期新证书；每日自动检查。DNS-01 自动续期需要配置 DNS 服务商。',
  'domainCertSettings.dnsProviderLink': '配置 DNS 服务商',
  'domainCertSettings.dnsProviderSuffix': '以启用 DNS-01 自动续期。',
  'domainCertSettings.group.expiryAlerts': '到期告警',
  'domainCertSettings.field.alertsEnabledLabel': '证书到期告警',
  'domainCertSettings.field.alertsEnabledDesc': '续期失败仍会触发失败告警。',
  'domainCertSettings.alertsOption.inherit': '使用实例默认设置',
  'domainCertSettings.alertsOption.enabled': '已启用',
  'domainCertSettings.alertsOption.disabled': '已禁用',
  'domainCertSettings.field.alertDaysLabel': '到期前提前告警（天）',
  'domainCertSettings.field.alertDaysDescManual':
    '留空则继承实例设置。告警会提醒你在导入的证书到期前及时替换。',
  'domainCertSettings.field.alertDaysDescAuto':
    '留空则继承实例设置。建议将其设为小于续期窗口，避免在到达续期时间前误触发告警。',
  'domainCertSettings.manageAlertsLink': '管理实例告警偏好设置',

  // Add DNS provider wizard
  'addDnsProvider.breadcrumbParent': 'DNS 服务商',
  'addDnsProvider.breadcrumbCurrent': '添加服务商',
  'addDnsProvider.pageTitle': '添加 DNS 服务商',
  'addDnsProvider.headerDescription': '接入 DNS 服务商以自动管理 DNS 解析记录',
  'addDnsProvider.steps.selectProvider': '选择服务商',
  'addDnsProvider.steps.basicInfo': '基本信息',
  'addDnsProvider.steps.credentials': '凭据配置',
  'addDnsProvider.provider.cloudflare.desc': '全球 CDN 与 DNS 服务商',
  'addDnsProvider.provider.bunny.desc': '管理托管在 Bunny 的 DNS 区域与记录',
  'addDnsProvider.provider.route53.desc': '亚马逊云科技（AWS）DNS 服务',
  'addDnsProvider.provider.gcp.desc': 'Google Cloud 平台 DNS 服务',
  'addDnsProvider.provider.azure.desc': '微软 Azure DNS 服务',
  'addDnsProvider.provider.digitalocean.desc': 'DigitalOcean DNS 服务',
  'addDnsProvider.provider.powerdns.desc': '自托管 PowerDNS 权威服务器',
  'addDnsProvider.provider.namecheap.desc': '域名注册商与 DNS 服务',
  'addDnsProvider.validation.nameRequired': '请输入名称',
  'addDnsProvider.validation.apiTokenRequired': '请输入 API 令牌',
  'addDnsProvider.validation.apiKeyRequired': '请输入 API 密钥',
  'addDnsProvider.validation.apiUserRequired': '请输入 API 用户名',
  'addDnsProvider.validation.accessKeyIdRequired': '请输入 Access Key ID',
  'addDnsProvider.validation.secretAccessKeyRequired':
    '请输入 Secret Access Key',
  'addDnsProvider.validation.validEmailRequired': '请输入有效的邮箱地址',
  'addDnsProvider.validation.privateKeyRequired': '请输入私钥',
  'addDnsProvider.validation.projectIdRequired': '请输入项目 ID',
  'addDnsProvider.validation.tenantIdRequired': '请输入租户 ID',
  'addDnsProvider.validation.clientIdRequired': '请输入客户端 ID',
  'addDnsProvider.validation.clientSecretRequired': '请输入客户端密钥',
  'addDnsProvider.validation.subscriptionIdRequired': '请输入订阅 ID',
  'addDnsProvider.validation.resourceGroupRequired': '请输入资源组',
  'addDnsProvider.validation.apiUrlRequired': '请输入 API URL',
  'addDnsProvider.validation.apiUrlFormat':
    '请使用 http:// 或 https:// 开头的 URL',
  'addDnsProvider.toast.created': 'DNS 服务商创建成功',
  'addDnsProvider.toast.createFailed': '创建 DNS 服务商失败',
  'addDnsProvider.toast.selectProvider': '请先选择一个服务商',
  'addDnsProvider.selectCard.description': '选择你的 DNS 服务商以开始配置',
  'addDnsProvider.searchPlaceholder': '搜索服务商…',
  'addDnsProvider.noProvidersMatch': '未找到匹配“{{query}}”的服务商',
  'addDnsProvider.basicInfo.description':
    '为你的 {{provider}} 服务商起一个便于识别的名称',
  'addDnsProvider.credentials.description': '输入你的 {{provider}} 凭据',
  'addDnsProvider.field.name': '名称',
  'addDnsProvider.field.namePlaceholder': '我的 {{provider}} 账号',
  'addDnsProvider.field.powerdnsNamePlaceholder': '我的 PowerDNS 服务器',
  'addDnsProvider.field.nameDesc': '用于识别此服务商的友好名称',
  'addDnsProvider.field.description': '描述（可选）',
  'addDnsProvider.field.descriptionPlaceholder':
    '用于生产环境域名的 DNS 服务商',
  'addDnsProvider.field.powerdnsDescriptionPlaceholder':
    '用于内部区域的权威 DNS',
  'addDnsProvider.field.apiToken': 'API 令牌',
  'addDnsProvider.field.cloudflareTokenPlaceholder':
    '输入你的 Cloudflare API 令牌',
  'addDnsProvider.field.accountId': '账号 ID（可选）',
  'addDnsProvider.field.accountIdPlaceholder': '输入你的 Cloudflare 账号 ID',
  'addDnsProvider.field.accountIdDesc':
    '可选。可在 Cloudflare 控制台 URL 中找到',
  'addDnsProvider.field.accessKeyId': 'Access Key ID',
  'addDnsProvider.field.secretAccessKey': 'Secret Access Key',
  'addDnsProvider.field.secretAccessKeyPlaceholder':
    '输入你的 AWS Secret Access Key',
  'addDnsProvider.field.sessionToken': '会话令牌（可选）',
  'addDnsProvider.field.sessionTokenPlaceholder': '仅用于临时凭据',
  'addDnsProvider.field.sessionTokenDesc': '仅在使用临时凭据（STS）时需要',
  'addDnsProvider.field.region': '区域（可选）',
  'addDnsProvider.field.regionDesc': 'AWS 区域（默认为 us-east-1）',
  'addDnsProvider.field.projectId': '项目 ID',
  'addDnsProvider.field.projectIdDesc': '你的 GCP 项目 ID',
  'addDnsProvider.field.serviceAccountEmail': '服务账号邮箱',
  'addDnsProvider.field.privateKey': '私钥',
  'addDnsProvider.field.privateKeyDesc': '来自服务账号 JSON 文件中的私钥',
  'addDnsProvider.field.tenantId': '租户 ID',
  'addDnsProvider.field.tenantIdDesc': 'Azure Active Directory 租户 ID',
  'addDnsProvider.field.clientId': '客户端 ID（应用程序 ID）',
  'addDnsProvider.field.clientSecret': '客户端密钥',
  'addDnsProvider.field.clientSecretPlaceholder': '输入你的客户端密钥',
  'addDnsProvider.field.subscriptionId': '订阅 ID',
  'addDnsProvider.field.resourceGroup': '资源组',
  'addDnsProvider.field.resourceGroupDesc': '包含你 DNS 区域的资源组',
  'addDnsProvider.field.bunnyApiKey': 'Bunny API 密钥',
  'addDnsProvider.field.bunnyApiKeyPlaceholder': '输入你的 Bunny API 密钥',
  'addDnsProvider.field.bunnyApiKeyDescPrefix':
    '请使用具备 DNS 访问权限的账号 API 密钥。',
  'addDnsProvider.field.bunnyAccountLink': '打开 Bunny 账号设置',
  'addDnsProvider.field.bunnyApiKeyDescSuffix':
    '查找你的密钥。Web.Casa 会在保存前验证访问权限并加密密钥。下一步请选择已有的 DNS 区域。CDN Pull Zones 需另行配置。',
  'addDnsProvider.field.digitaloceanTokenPlaceholder':
    '输入你的 DigitalOcean API 令牌',
  'addDnsProvider.field.digitaloceanTokenDesc':
    '请在 cloud.digitalocean.com/account/api/tokens 创建具备读写权限的令牌',
  'addDnsProvider.field.apiUrl': 'API URL',
  'addDnsProvider.field.powerdnsUrlDescPart1':
    'PowerDNS Web 服务地址（默认端口 8081），可含或不含',
  'addDnsProvider.field.powerdnsUrlDescPart2': '。服务端需要开启',
  'addDnsProvider.field.powerdnsUrlDescAnd': '并在',
  'addDnsProvider.field.powerdnsUrlDescPart3':
    '中包含本服务器地址。若使用私网或回环地址，请先将其添加到',
  'addDnsProvider.field.trustedPrivateNetworksLink': '受信任的私有网络',
  'addDnsProvider.field.powerdnsUrlDescEnd': '。',
  'addDnsProvider.field.apiKeyUpper': 'API 密钥',
  'addDnsProvider.field.powerdnsApiKeyPlaceholder': 'api-key 配置项的值',
  'addDnsProvider.field.powerdnsApiKeyDescPrefix': 'PowerDNS 配置中的',
  'addDnsProvider.field.powerdnsApiKeyDescSuffix':
    '值。Web.Casa 会在保存前验证访问权限并加密密钥。',
  'addDnsProvider.field.serverId': '服务器 ID（可选）',
  'addDnsProvider.field.serverIdDescPrefix': '默认为',
  'addDnsProvider.field.serverIdDescSuffix':
    '，即标准 PowerDNS 安装暴露的唯一服务器 ID',
  'addDnsProvider.field.apiUser': 'API 用户名',
  'addDnsProvider.field.namecheapUserPlaceholder': '你的 Namecheap 用户名',
  'addDnsProvider.field.apiKey': 'API 密钥',
  'addDnsProvider.field.namecheapKeyPlaceholder': '你的 Namecheap API 密钥',
  'addDnsProvider.field.namecheapKeyDesc':
    '请在你的 Namecheap 个人资料设置中开启 API 访问',
  'addDnsProvider.field.clientIp': '客户端 IP（可选）',
  'addDnsProvider.field.clientIpPlaceholder': '你加入白名单的 IP 地址',
  'addDnsProvider.field.clientIpDesc': '已加入 API 访问白名单的 IP 地址',
  'addDnsProvider.field.sandboxMode': '沙箱模式',
  'addDnsProvider.field.sandboxModeDesc': '使用 Namecheap 沙箱环境进行测试',
  'addDnsProvider.actions.createProvider': '创建服务商',
  'addDnsProvider.actions.next': '下一步',

  // DNS provider detail page
  'dnsProviderDetail.breadcrumbParent': 'DNS 服务商',
  'dnsProviderDetail.fallbackTitle': 'DNS 服务商',
  'dnsProviderDetail.backToProviders': '返回服务商列表',
  'dnsProviderDetail.validation.nameRequired': '请输入名称',
  'dnsProviderDetail.validation.zoneRequired': '请选择一个 DNS 区域',
  'dnsProviderDetail.validation.zoneInvalid': 'DNS 区域名称无效',
  'dnsProviderDetail.status.inactive': '未启用',
  'dnsProviderDetail.status.activeError': '已启用 — 存在错误',
  'dnsProviderDetail.status.active': '已启用',
  'dnsProviderDetail.facts.type': '类型',
  'dnsProviderDetail.facts.managedZones': '托管区域',
  'dnsProviderDetail.facts.availableZones': '可用区域',
  'dnsProviderDetail.facts.added': '添加时间',
  'dnsProviderDetail.loadError.title': '无法加载 DNS 服务商',
  'dnsProviderDetail.loadError.description':
    '此服务商可能已被删除，或你没有权限查看它。',
  'dnsProviderDetail.actions.testConnection': '测试连接',
  'dnsProviderDetail.actions.testing': '测试中…',
  'dnsProviderDetail.lastErrorTitle': '最近错误',
  'dnsProviderDetail.managedZones.title': '托管区域',
  'dnsProviderDetail.managedZones.description':
    'Web.Casa 可用于为项目自动管理记录的 DNS 区域',
  'dnsProviderDetail.managedZones.addZone': '添加区域',
  'dnsProviderDetail.managedZones.emptyTitle': '暂无托管区域',
  'dnsProviderDetail.managedZones.emptyDescription':
    '点击「添加区域」选择账号中已有的区域，然后验证访问权限。你可以在项目的「域名」页面配置具体主机名。',
  'dnsProviderDetail.managedZones.verified': '已验证',
  'dnsProviderDetail.managedZones.notVerified': '未验证',
  'dnsProviderDetail.managedZones.autoManaged': '自动托管',
  'dnsProviderDetail.managedZones.flatHostnames': '扁平主机名',
  'dnsProviderDetail.managedZones.standardHostnames': '标准主机名',
  'dnsProviderDetail.managedZones.tokenLacksAccess': '令牌缺少区域访问权限',
  'dnsProviderDetail.managedZones.zoneId': '区域 ID：{{id}}',
  'dnsProviderDetail.managedZones.flatHostnamesDesc':
    '将自动生成的地址保持在此区域的一级子域下，以便 Cloudflare Universal SSL 覆盖。更改前会先预览受影响的路由。',
  'dnsProviderDetail.managedZones.syncDnsRecords': '同步 DNS 记录',
  'dnsProviderDetail.managedZones.syncDnsRecordsDesc':
    '允许 Web.Casa 为此区域下自动生成的项目地址创建和更新 DNS 记录。现有自定义域名仍单独管理。',
  'dnsProviderDetail.managedZones.proxyThroughCloudflare':
    '通过 Cloudflare 代理',
  'dnsProviderDetail.managedZones.flatRequiredTitle': '需要先启用扁平主机名',
  'dnsProviderDetail.managedZones.flatRequiredDesc':
    '请先启用「扁平主机名」，以便 Cloudflare Universal SSL 覆盖自动生成的记录。',
  'dnsProviderDetail.managedZones.proxiedTlsNote':
    '公网 TLS 在 Cloudflare 终止；Web.Casa 提供自签名源站证书。Cloudflare Full 模式不校验证书来源；Full (strict) 模式需要另外为精确主机名或匹配泛域名安装有效证书。',
  'dnsProviderDetail.managedZones.verify': '验证',
  'dnsProviderDetail.managedZones.verifying': '验证中…',
  'dnsProviderDetail.managedZones.removeDomainAria': '移除域名',
  'dnsProviderDetail.credentials.title': '凭据',
  'dnsProviderDetail.credentials.description':
    '此服务商已保存的凭据（为保障安全已脱敏）',
  'dnsProviderDetail.availableZones.loadErrorTitle': '无法加载可用区域',
  'dnsProviderDetail.availableZones.title': '可用区域',
  'dnsProviderDetail.availableZones.description':
    '此服务商账号下可用的 DNS 区域',
  'dnsProviderDetail.availableZones.idLabel': 'ID：{{id}}',
  'dnsProviderDetail.hostnamePreview.titleFlat':
    '将 {{domain}} 切换为扁平主机名',
  'dnsProviderDetail.hostnamePreview.titleStandard':
    '将 {{domain}} 切换为标准主机名',
  'dnsProviderDetail.hostnamePreview.description':
    '这是一项破坏性变更：自动生成的主机名将重新计算，路由会重新加载，证书会重新签发。原有嵌套主机名将停止解析，自定义域名不受影响。',
  'dnsProviderDetail.hostnamePreview.tokenNoAccessTitle': '令牌无法访问此区域',
  'dnsProviderDetail.hostnamePreview.tokenNoAccessDesc':
    '在为服务商令牌授予该区域的访问权限之前，不会同步 DNS 记录。',
  'dnsProviderDetail.hostnamePreview.hostnameChanges':
    '主机名变更（{{count}}）',
  'dnsProviderDetail.hostnamePreview.noHostnameChanges':
    '没有需要变更的自动生成主机名。',
  'dnsProviderDetail.hostnamePreview.dnsRecordChanges':
    'DNS 记录变更（{{count}}）',
  'dnsProviderDetail.hostnamePreview.noDnsRecordChanges': '没有 DNS 记录变更。',
  'dnsProviderDetail.hostnamePreview.applyFailedTitle': '应用主机名模式失败',
  'dnsProviderDetail.hostnamePreview.applyFailedRetryHint':
    '请重新预览以查看该区域当前状态后再重试。',
  'dnsProviderDetail.hostnamePreview.undecided.one':
    '请先对剩余 1 条冲突记录选择接管或跳过，然后再应用。',
  'dnsProviderDetail.hostnamePreview.undecided.other':
    '请先对剩余 {{count}} 条冲突记录选择接管或跳过，然后再应用。',
  'dnsProviderDetail.hostnamePreview.previewing': '预览中…',
  'dnsProviderDetail.hostnamePreview.previewAgain': '重新预览',
  'dnsProviderDetail.hostnamePreview.applying': '应用中…',
  'dnsProviderDetail.hostnamePreview.applyChange': '应用变更',
  'dnsProviderDetail.editDialog.title': '编辑 DNS 服务商',
  'dnsProviderDetail.editDialog.description': '更新服务商配置',
  'dnsProviderDetail.editDialog.name': '名称',
  'dnsProviderDetail.editDialog.descriptionField': '描述',
  'dnsProviderDetail.editDialog.active': '已启用',
  'dnsProviderDetail.editDialog.activeDesc': '启用或禁用此服务商',
  'dnsProviderDetail.editDialog.proxyDesc':
    "创建代理记录、启用扁平主机名并使用自签名源站 TLS，以避免触及 Let's Encrypt 速率限制。Cloudflare Full 不校验证书来源；Full (strict) 需要另外安装有效的精确或泛域名证书。此开关不会修改 Cloudflare 的 SSL 模式。",
  'dnsProviderDetail.editDialog.saving': '保存中…',
  'dnsProviderDetail.addZoneDialog.title': '添加托管区域',
  'dnsProviderDetail.addZoneDialog.description':
    '选择一个此服务商账号可访问的 DNS 区域。',
  'dnsProviderDetail.addZoneDialog.dnsZone': 'DNS 区域',
  'dnsProviderDetail.addZoneDialog.loadingZones': '正在加载区域…',
  'dnsProviderDetail.addZoneDialog.selectZone': '选择一个可用 DNS 区域',
  'dnsProviderDetail.addZoneDialog.searchZones': '搜索可用区域…',
  'dnsProviderDetail.addZoneDialog.noZonesFound': '未找到可用区域',
  'dnsProviderDetail.addZoneDialog.selectZoneDesc':
    '从已连接的服务商账号中选择区域。已在托管列表中的区域不会重复显示。',
  'dnsProviderDetail.addZoneDialog.manualZoneDesc':
    '输入 DNS 区域名称（例如 example.com）。',
  'dnsProviderDetail.addZoneDialog.noAccessibleZones':
    '未返回任何可访问的区域。请检查你的 API 密钥或令牌，并确认账号下存在 DNS 区域。',
  'dnsProviderDetail.addZoneDialog.autoManage': '自动托管 DNS',
  'dnsProviderDetail.addZoneDialog.autoManageDesc': '自动创建并更新 DNS 记录',
  'dnsProviderDetail.addZoneDialog.adding': '添加中…',
  'dnsProviderDetail.deleteProvider.resourceType': 'DNS 服务商',
  'dnsProviderDetail.deleteProvider.confirmLabel': '删除服务商',
  'dnsProviderDetail.deleteProvider.consequences':
    '与此服务商关联的所有托管区域都会被移除，其 DNS 记录将不再自动管理。',
  'dnsProviderDetail.removeZone.resourceType': '托管区域',
  'dnsProviderDetail.removeZone.verb': '移除',
  'dnsProviderDetail.removeZone.confirmLabel': '移除区域',
  'dnsProviderDetail.removeZone.consequences':
    '该区域将从 {{provider}} 中移除，其 DNS 记录将不再自动管理。',
  'dnsProviderDetail.toast.updated': '服务商更新成功',
  'dnsProviderDetail.toast.updateFailed': '更新服务商失败',
  'dnsProviderDetail.toast.deleted': '服务商删除成功',
  'dnsProviderDetail.toast.deleteFailed': '删除服务商失败',
  'dnsProviderDetail.toast.connectionSuccess': '连接测试成功',
  'dnsProviderDetail.toast.connectionFailed': '连接测试失败',
  'dnsProviderDetail.toast.zoneAddedNoTunnel': '区域已添加，但未创建其隧道',
  'dnsProviderDetail.toast.zoneAddedNoTunnelDesc':
    '{{error}} 请前往工作节点页面进行配置。',
  'dnsProviderDetail.toast.zoneAndTunnelAdded':
    '区域与隧道已添加，该区域下的应用将通过隧道对外提供服务。',
  'dnsProviderDetail.toast.zoneAdded': '区域添加成功',
  'dnsProviderDetail.toast.zoneAddFailed': '添加区域失败',
  'dnsProviderDetail.toast.zoneRemoved': '区域移除成功',
  'dnsProviderDetail.toast.zoneRemoveFailed': '移除区域失败',
  'dnsProviderDetail.toast.zoneVerified': '区域访问权限已验证',
  'dnsProviderDetail.toast.zoneVerifyFailed': '无法验证区域访问权限',
  'dnsProviderDetail.toast.zoneVerifyFallbackDesc':
    '请检查此服务商的区域权限后重试。',
  'dnsProviderDetail.toast.zoneVerifyError': '验证区域访问权限失败',
  'dnsProviderDetail.toast.previewFailed': '预览主机名变更失败',
  'dnsProviderDetail.toast.modeApplied': '主机名模式已应用',
  'dnsProviderDetail.toast.modeApplyFailed': '应用主机名模式失败',
  'dnsProviderDetail.toast.syncUpdateFailed': '更新 DNS 同步设置失败',
  'dnsProviderDetail.toast.proxyEnabled': '已启用 Cloudflare 代理',
  'dnsProviderDetail.toast.proxyDisabled': '已关闭 Cloudflare 代理',
  'dnsProviderDetail.toast.proxyUpdateFailed': '更新代理设置失败',

  // Domain detail page
  'domainDetail.breadcrumbParent': '域名',
  'domainDetail.pageTitle': '{{domain}} - 域名详情',
  'domainDetail.pageTitleFallback': '域名详情',
  'domainDetail.loadingAria': '正在加载域名',
  'domainDetail.notFound.title': '未找到域名',
  'domainDetail.notFound.description': '无法找到请求的域名。',
  'domainDetail.resource.domain': '域名',
  'domainDetail.resource.certificateOrder': '证书订单',
  'domainDetail.backToDomains': '返回域名列表',
  'domainDetail.headerDescription': 'TLS 证书与订单管理',
  'domainDetail.wildcardBadge': '泛域名',
  'domainDetail.moreActionsAria': '更多操作',
  'domainDetail.certificateSettings.button': '证书设置',
  'domainDetail.certificateSettings.dialogDescription':
    '为 {{domain}} 配置验证方式、自动续期与到期告警。',
  'domainDetail.orderReadFailedNote':
    '现有证书或订单可能仍然有效。读取失败并不意味着需要创建新订单。',
  'domainDetail.fallbackDomainName': '域名',
  'domainDetail.status.active': '已生效',
  'domainDetail.status.activeRenewalFailed': '生效中（续期失败）',
  'domainDetail.status.pending': '等待中',
  'domainDetail.status.pendingDns': '待配置 DNS',
  'domainDetail.status.pendingHttp': '待完成 HTTP 验证',
  'domainDetail.status.challengeRequested': '已请求验证',
  'domainDetail.status.processing': '处理中',
  'domainDetail.status.failed': '已失败',
  'domainDetail.status.valid': '有效',
  'domainDetail.status.ready': '就绪',
  'domainDetail.status.invalid': '无效',
  'domainDetail.status.cancelled': '已取消',
  'domainDetail.status.revoked': '已吊销',
  'domainDetail.status.deactivated': '已停用',
  'domainDetail.errorTitle.moveDomain': '迁移域名失败',
  'domainDetail.errorTitle.createOrder': '创建 ACME 订单失败',
  'domainDetail.errorTitle.cleanupDns': '清理 DNS 记录失败',
  'domainDetail.errorTitle.verifyDns': '验证 DNS 质询失败',
  'domainDetail.errorTitle.cancelOrder': '取消 ACME 订单失败',
  'domainDetail.errorTitle.renewCert': '续期证书失败',
  'domainDetail.errorTitle.setupDns': '配置 DNS 记录失败',
  'domainDetail.toast.moved': '{{domain}} 迁移成功',
  'domainDetail.toast.certActive': 'TLS 证书现已生效！',
  'domainDetail.toast.orderCreated': 'ACME 订单创建成功',
  'domainDetail.toast.dnsCleanupCompleted': 'DNS 清理已完成。',
  'domainDetail.toast.dnsVerified': 'DNS 验证通过！正在签发 TLS 证书。',
  'domainDetail.toast.cleanupCleared': 'DNS 清理凭据已清除。',
  'domainDetail.toast.orderCancelledStartOver':
    'ACME 订单已取消，现在可以重新开始。',
  'domainDetail.toast.renewalOrderCreated':
    '续期订单已创建。请更新 DNS TXT 记录并点击「验证并完成」。',
  'domainDetail.toast.certRenewed': '证书续期成功',
  'domainDetail.toast.renewalInitiated': '已发起证书续期',
  'domainDetail.toast.cancellingOrder': '正在取消 ACME 订单…',
  'domainDetail.toast.orderCancelled': 'ACME 订单已取消',
  'domainDetail.toast.creatingRenewalOrder': '正在创建续期订单…',
  'domainDetail.toast.renewingCert': '正在续期证书…',
  'domainDetail.actions.startRenewal': '开始续期',
  'domainDetail.actions.renewCertificate': '续期证书',
  'domainDetail.actions.createNewOrder': '创建新订单',
  'domainDetail.actions.createOrder': '创建订单',
  'domainDetail.actions.creating': '创建中…',
  'domainDetail.actions.verifyAndFinalize': '验证并完成',
  'domainDetail.actions.verifying': '验证中…',
  'domainDetail.actions.cancelOrder': '取消订单',
  'domainDetail.actions.moveAssignment': '迁移归属',
  'domainDetail.renewalFailed.title': '证书续期失败',
  'domainDetail.renewalFailed.description':
    '当前证书仍然有效并正常提供服务，但最近一次自动续期尝试失败。请在到期前及时续期以避免服务中断。',
  'domainDetail.renewalFailed.lastError': '最近错误：{{error}}',
  'domainDetail.cleanup.title': '等待清理 DNS 记录',
  'domainDetail.cleanup.description':
    '你的证书已签发，但临时 ACME TXT 记录仍需清理。你可以重试自动清理，或在 DNS 服务商处手动删除下方记录后清除清理凭据。',
  'domainDetail.cleanup.cleaningUp': '清理中…',
  'domainDetail.cleanup.retryButton': '重试 DNS 清理',
  'domainDetail.cleanup.clearButton': '清除清理凭据',
  'domainDetail.cleanup.dialogTitle': '清除 DNS 清理凭据？',
  'domainDetail.cleanup.dialogDescription':
    '请确认你已在 DNS 服务商处删除 {{domain}} 对应的上述 ACME TXT 记录。此操作会取消保留的订单并移除清理凭据，不会删除 DNS 记录，也不会替换现有证书。',
  'domainDetail.cleanup.keepReceipt': '保留凭据',
  'domainDetail.cleanup.clearing': '清除中…',
  'domainDetail.cleanup.confirmClear': '已删除记录，清除凭据',
  'domainDetail.dnsChallenge.title': '需要完成 DNS 验证',
  'domainDetail.dnsChallenge.orderUnavailable':
    '证书订单状态暂不可用。请等待成功读取后再进行更改。',
  'domainDetail.dnsChallenge.previousOrderEnded':
    '上一订单已结束，状态为「{{status}}」。请创建新的 ACME 订单以继续。',
  'domainDetail.dnsChallenge.createOrderPrompt':
    '创建 ACME 订单以获取 DNS 验证令牌。',
  'domainDetail.dnsChallenge.stepAddRecord.one': '添加记录',
  'domainDetail.dnsChallenge.stepAddRecord.other': '添加记录',
  'domainDetail.dnsChallenge.stepPropagation': '等待生效',
  'domainDetail.dnsChallenge.stepVerify': '验证并完成',
  'domainDetail.dnsChallenge.addTxtTitle.one': '在你的 DNS 服务商添加 TXT 记录',
  'domainDetail.dnsChallenge.addTxtTitle.other':
    '在你的 DNS 服务商添加 TXT 记录',
  'domainDetail.dnsChallenge.propagationNote':
    '生效通常需要 5–15 分钟（最长 24 小时）。',
  'domainDetail.dnsChallenge.checkPropagation': '检查生效状态',
  'domainDetail.dnsChallenge.waitingTitle': '正在等待验证数据',
  'domainDetail.dnsChallenge.waitingDesc':
    '正在准备 DNS 验证信息，通常只需片刻。',
  'domainDetail.httpChallenge.title': '需要完成 HTTP-01 验证',
  'domainDetail.httpChallenge.panelTitle': 'HTTP-01 验证',
  'domainDetail.httpChallenge.orderUnavailable':
    '证书订单状态暂不可用。请重试后再进行更改。',
  'domainDetail.httpChallenge.createOrderPrompt':
    '创建 ACME 订单以获取 HTTP-01 验证令牌。',
  'domainDetail.httpChallenge.waitingDesc':
    '正在准备 HTTP 验证信息，通常只需片刻。',
  'domainDetail.httpChallenge.provisioningDesc':
    '正在使用 HTTP-01 方式签发 TLS 证书。请确保域名的 A 记录已指向服务器 IP 且 80 端口可从公网访问。',
  'domainDetail.httpChallenge.dnsARecordRequired': '需要配置 DNS A 记录',
  'domainDetail.httpChallenge.challengeUrl': '验证 URL',
  'domainDetail.httpChallenge.expectedResponse': '预期响应内容',
  'domainDetail.httpChallenge.dnsIssueTitle': 'DNS 配置异常',
  'domainDetail.httpChallenge.dnsIssueHint':
    '请确保你的域名 A 记录指向当前服务器的 IP 地址。',
  'domainDetail.httpChallenge.noDnsRecordsTitle': '未检测到 DNS 记录',
  'domainDetail.httpChallenge.noDnsRecordsDesc':
    '你的域名尚未配置指向任何服务器的 A 记录。',
  'domainDetail.httpChallenge.readyTitle': '已就绪，可以验证',
  'domainDetail.httpChallenge.readyDesc':
    '你的域名已正确指向服务器，验证文件已准备就绪。',
  'domainDetail.httpChallenge.verifyAndProvision': '验证并签发 TLS 证书',
  'domainDetail.fallbackChallenge.title': '需要完成证书验证',
  'domainDetail.fallbackChallenge.createOrderPrompt':
    '创建 ACME 订单以开始为此域名签发证书。',
  'domainDetail.fallbackChallenge.existingOrderNote':
    '此域名已存在 ACME 订单。配置好所需的 DNS 或 HTTP 记录后，请点击验证以完成证书签发。',
  'domainDetail.fallbackChallenge.recordsLabel.one': '此订单的验证记录：',
  'domainDetail.fallbackChallenge.recordsLabel.other': '此订单的验证记录：',
  'domainDetail.orderError.title': '订单错误',
  'domainDetail.keyFacts.title': '关键信息',
  'domainDetail.keyFacts.issuedUsing': '验证方式',
  'domainDetail.keyFacts.wildcard': '泛域名',
  'domainDetail.keyFacts.yes': '是',
  'domainDetail.keyFacts.no': '否',
  'domainDetail.keyFacts.certificate': '证书状态',
  'domainDetail.keyFacts.present': '已存在',
  'domainDetail.keyFacts.expires': '到期时间',
  'domainDetail.keyFacts.lastIssued': '上次签发',
  'domainDetail.acmeOrder.title': 'ACME 订单',
  'domainDetail.acmeOrder.orderId': '订单 ID',
  'domainDetail.acmeOrder.email': '邮箱',
  'domainDetail.acmeOrder.expires': '到期时间',
  'domainDetail.acmeOrder.created': '创建时间',
  'domainDetail.acmeOrder.updated': '更新时间',
  'domainDetail.reassign.title': '迁移 {{domain}}',
  'domainDetail.reassign.description':
    '先选择目标服务，再选择接收此主机名的环境。',
  'domainDetail.reassign.targetService': '目标服务',
  'domainDetail.reassign.loadingServices': '正在加载服务…',
  'domainDetail.reassign.selectService': '选择服务',
  'domainDetail.reassign.loadingMoreServices': '正在加载更多服务…',
  'domainDetail.reassign.loadMoreServices': '加载更多服务',
  'domainDetail.reassign.noOtherServices': '没有其他可访问的服务。',
  'domainDetail.reassign.servicesLoadError': '无法加载服务列表，请关闭后重试。',
  'domainDetail.reassign.targetEnvironment': '目标环境',
  'domainDetail.reassign.selectServiceFirst': '请先选择服务',
  'domainDetail.reassign.loadingEnvironments': '正在加载环境…',
  'domainDetail.reassign.selectEnvironment': '选择环境',
  'domainDetail.reassign.environmentsLoadError':
    '无法加载环境列表，请重新选择服务以重试。',
  'domainDetail.reassign.preservedTitle': '证书与域名历史记录将被保留',
  'domainDetail.reassign.preservedDescription':
    'Web.Casa 会以原子方式切换路由，不会删除域名或其 TLS 证书。现有连接或冷启动的目标环境仍可能导致短暂中断，请确认目标环境已准备好承接此主机名。',
  'domainDetail.reassign.confirmPrefix': '确认将',
  'domainDetail.reassign.confirmTo': '迁移至',
  'domainDetail.reassign.confirmEnd': '。',
  'domainDetail.reassign.moving': '迁移中…',
  'domainDetail.reassign.confirmMove': '确认迁移',
  'domainDetail.errorBannerTitle': '错误：{{type}}',
  'domainDetail.certificateErrorFallback': '证书错误',
  'domainDetail.validationFailedFallback': '验证失败',
  'domainDetail.dnsRecord.name': '名称',
  'domainDetail.dnsRecord.type': '类型',
  'domainDetail.dnsRecord.value': '记录值',
  'domainDetail.dnsRecord.nameColon': '名称：',
  'domainDetail.dnsRecord.valueColon': '记录值：',
  'domainDetail.autoProvision.title': '自动配置记录',
  'domainDetail.autoProvision.description':
    '使用已配置的 DNS 服务商自动创建 TXT 记录。',
  'domainDetail.autoProvision.loadingAria': '正在加载 DNS 服务商',
  'domainDetail.autoProvision.loadError': '无法加载 DNS 服务商，请重试。',
  'domainDetail.autoProvision.retrying': '重试中…',
  'domainDetail.autoProvision.retryButton': '重试加载 DNS 服务商',
  'domainDetail.autoProvision.noneConfigured':
    '尚未配置 DNS 服务商。添加一个服务商即可自动创建这些 TXT 记录。',
  'domainDetail.autoProvision.addProvider': '添加 DNS 服务商',
  'domainDetail.autoProvision.selectProvider': '选择服务商',
  'domainDetail.autoProvision.autoCreate': '自动创建',
  'domainDetail.renewalHistory.title': '续期历史',
  'domainDetail.renewalHistory.attemptCount.one': '共 {{count}} 次尝试',
  'domainDetail.renewalHistory.attemptCount.other': '共 {{count}} 次尝试',
  'domainDetail.renewalHistory.loading': '正在加载续期历史…',
  'domainDetail.renewalHistory.empty': '暂无续期尝试记录。',
  'domainDetail.renewalHistory.previous': '上一页',
  'domainDetail.renewalHistory.pageOf': '第 {{page}} / {{totalPages}} 页',
  'domainDetail.renewalHistory.next': '下一页',
  'domainDetail.duration.minutes': '{{count}} 分钟',
  'domainDetail.duration.hours': '{{count}} 小时',
  'domainDetail.duration.days': '{{count}} 天',
  'domainDetail.duration.daysHours': '{{days}} 天 {{hours}} 小时',
  'domainDetail.expiringSoon.expiredTitle': '证书已过期 {{duration}}',
  'domainDetail.expiringSoon.expiringWithDurationTitle':
    '证书即将到期 — 剩余 {{duration}}',
  'domainDetail.expiringSoon.expiringTitle': '证书即将到期',
  'domainDetail.expiringSoon.expiredBody':
    '此 TLS 证书已于 {{date}} 过期。请尽快续期以避免服务中断。',
  'domainDetail.expiringSoon.expiringBody':
    '此 TLS 证书将于 {{date}} 到期。请在到期前及时续期以避免服务中断。',
  'domainDetail.activeCert.title': '已生效的 TLS 证书',
  'domainDetail.activeCert.banner':
    '你的 TLS 证书已生效，域名已受到 HTTPS 保护。',
  'domainDetail.activeCert.lastRenewed': '上次续期',
  'domainDetail.activeCert.expires': '到期时间',
  'domainDetail.activeCert.hidePem': '隐藏证书',
  'domainDetail.activeCert.showPem': '查看证书（PEM）',
  'domainDetail.failed.title': '验证失败',
  'domainDetail.failed.fallbackError':
    '证书签发失败。请检查你的 DNS 记录后重试。',
  'domainDetail.failed.caRejectedHint':
    '证书颁发机构已拒绝此次验证，无法再次提交。请发起新订单以获取新的 DNS 记录（或 HTTP 令牌），发布后再重新验证。',
  'domainDetail.failed.retrying': '重试中…',
  'domainDetail.failed.startNewOrder': '发起新订单',
  'domainDetail.failed.retryVerification': '重试验证',
  'domainDetail.failed.referenceDns.one': '参考 — 请确认 DNS 中存在此记录：',
  'domainDetail.failed.referenceDns.other':
    '参考 — 请确认 DNS 中存在这些记录：',
} as const satisfies Record<keyof typeof enDomainsDnsDetail, string>
