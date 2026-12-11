// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enDomainsDelivery } from '../en/domainsDelivery'

export const zhCNDomainsDelivery = {
  // Delivery capability helper
  'domainDelivery.capability.loadError': '无法加载 Cloudflare 可用性',

  // Shared delivery provider kind & enums
  'domainDelivery.providerKind.direct': '直连',
  'domainDelivery.ownership.notFound': '未找到',
  'domainDelivery.ownership.unmanaged': '未纳管',
  'domainDelivery.ownership.owned': '由 Web.Casa 托管',
  'domainDelivery.ownership.ownedByOther': '由其他项目托管',
  'domainDelivery.ownership.orphaned': '孤立记录',
  'domainDelivery.ownership.blockedByOther': '被其他记录阻塞',
  'domainDelivery.ownership.registryConflict': '注册表冲突',
  'domainDelivery.profileSource.binding': '绑定配置',
  'domainDelivery.profileSource.environment': '环境覆盖',
  'domainDelivery.profileSource.project': '项目默认',
  'domainDelivery.bindingStatus.active': '已生效',
  'domainDelivery.bindingStatus.dnsConfigured': 'DNS 已配置',
  'domainDelivery.bindingStatus.applying': '应用中',
  'domainDelivery.bindingStatus.failed': '已失败',
  'domainDelivery.bindingStatus.cleanupFailed': '清理失败',
  'domainDelivery.bindingStatus.pending': '等待中',

  // DeliveryProfileSelect & DeliveryProfileLimitNote
  'domainDelivery.profileSelect.optionLabel': '{{name}}（{{provider}}）',
  'domainDelivery.profileSelect.profileFallback': '配置 #{{id}}',
  'domainDelivery.profileSelect.searchPlaceholder': '搜索交付配置…',
  'domainDelivery.profileSelect.searching': '正在搜索…',
  'domainDelivery.profileSelect.noMatches': '未找到匹配的交付配置。',
  'domainDelivery.profileSelect.unshownMatches':
    '共有 {{total}} 个匹配配置，当前显示前 {{shown}} 个。请继续输入以缩小范围。',
  'domainDelivery.profileSelect.limitNote':
    '下拉选择器按名称仅列出前 {{shown}} 个交付配置（共 {{total}} 个），可通过搜索查找其余配置。',
  'domainDelivery.profileSelect.viewAllProfiles': '查看全部配置',

  // DomainDeliverySetup
  'domainDelivery.setup.validation.hostnameRequired': '请输入主机名',
  'domainDelivery.setup.validation.environmentRequired': '请选择环境',
  'domainDelivery.setup.validation.dnsProviderRequired': '请选择 DNS 服务商',
  'domainDelivery.setup.validation.zoneRequired': '请选择托管区域',
  'domainDelivery.setup.validation.originRequired': '请输入公网源站地址',
  'domainDelivery.setup.error.previewRequired': '请先预览配置再应用。',
  'domainDelivery.setup.toastAppliedTitle': '已应用域名 DNS 配置',
  'domainDelivery.setup.toastAppliedDesc':
    '在接入生产流量前，请先验证公网 HTTPS 访问。',
  'domainDelivery.setup.titleReview': '确认域名配置',
  'domainDelivery.setup.titleConfigure': '配置域名交付',
  'domainDelivery.setup.descReview':
    '应用前请核对 DNS 记录和路由变更。确认时会再次检查记录归属权。',
  'domainDelivery.setup.descConfigure':
    '使用共享交付配置将主机名接入此项目。更新 DNS 前可先预览变更。',
  'domainDelivery.setup.progressAria': '配置进度',
  'domainDelivery.setup.step1': '1. 配置',
  'domainDelivery.setup.step2': '2. 检查并确认',
  'domainDelivery.setup.step3': '3. 应用并验证',
  'domainDelivery.setup.review.routing': '路由',
  'domainDelivery.setup.review.routingCreate': '创建项目域名路由',
  'domainDelivery.setup.review.routingExisting': '使用现有项目域名路由',
  'domainDelivery.setup.review.originTls': '源站 TLS',
  'domainDelivery.setup.review.originTlsValue': '保留现有证书及自动续期',
  'domainDelivery.setup.review.previewExpires': '预览过期时间',
  'domainDelivery.setup.table.regionLabel': '拟应用的 DNS 记录（可滚动）',
  'domainDelivery.setup.table.caption': '拟应用的 DNS 记录',
  'domainDelivery.setup.table.colName': '名称',
  'domainDelivery.setup.table.colType': '类型',
  'domainDelivery.setup.table.colDestination': '目标地址',
  'domainDelivery.setup.table.colProxy': '代理',
  'domainDelivery.setup.table.colOwnership': '归属状态',
  'domainDelivery.setup.table.proxyEnabled': '已开启',
  'domainDelivery.setup.table.proxyDisabled': '已关闭',
  'domainDelivery.setup.adopt.title': '此记录当前不由 Web.Casa 托管',
  'domainDelivery.setup.adopt.description':
    '接管后，Web.Casa 将有权更新其目标地址并管理后续变更。你也可以跳过本次配置，原样保留现有记录。',
  'domainDelivery.setup.adopt.checkboxPrefix': '接管 {{recordType}} 记录',
  'domainDelivery.setup.adopt.checkboxInZone': '（区域：{{zone}}）',
  'domainDelivery.setup.applyError.title': '配置未能完成',
  'domainDelivery.setup.applyError.hint':
    '重试前请检查该域名已记录的状态。如果此预览已过期，请返回并重新生成预览。',
  'domainDelivery.setup.actions.skip': '跳过配置',
  'domainDelivery.setup.actions.applying': '正在应用并验证…',
  'domainDelivery.setup.actions.confirmApply': '确认并应用',
  'domainDelivery.setup.actions.inspecting': '正在检查 DNS…',
  'domainDelivery.setup.actions.preview': '预览配置',
  'domainDelivery.setup.missingPrereq.title': '请先完成共享配置',
  'domainDelivery.setup.missingPrereq.prefix': '请先连接',
  'domainDelivery.setup.missingPrereq.dnsProviderLink': 'DNS 服务商',
  'domainDelivery.setup.missingPrereq.middle': '并创建',
  'domainDelivery.setup.missingPrereq.deliveryProfileLink': '交付配置',
  'domainDelivery.setup.missingPrereq.suffix': '，然后再配置此域名。',
  'domainDelivery.setup.field.hostname': '主机名',
  'domainDelivery.setup.field.environment': '环境',
  'domainDelivery.setup.field.environmentPlaceholder': '选择环境',
  'domainDelivery.setup.field.origin': '公网源站地址',
  'domainDelivery.setup.field.originPlaceholder':
    '服务器的公网 IPv4 或 IPv6 地址',
  'domainDelivery.setup.field.originHelp':
    '确认托管此项目的 Web.Casa 服务器公网地址。',
  'domainDelivery.setup.field.dnsProvider': 'DNS 服务商',
  'domainDelivery.setup.field.dnsProviderPlaceholder': '选择服务商',
  'domainDelivery.setup.field.zone': '托管区域',
  'domainDelivery.setup.field.loadingZones': '正在加载区域…',
  'domainDelivery.setup.field.zonePlaceholder': '选择区域',
  'domainDelivery.setup.noZones.prefix': '此服务商暂无托管区域。',
  'domainDelivery.setup.noZones.link': '添加托管区域',
  'domainDelivery.setup.noZones.suffix': '以继续。',
  'domainDelivery.setup.field.profile': '交付配置',
  'domainDelivery.setup.field.profileInherit': '继承环境 / 项目默认配置',
  'domainDelivery.setup.field.profileHelp':
    '预览将显示最终应用于此主机名的交付配置。',
  'domainDelivery.setup.previewErrorTitle': '无法生成预览',

  // ProjectDeliverySettings
  'domainDelivery.projectSettings.validation.invalidSelection':
    '请选择有效的交付配置',
  'domainDelivery.projectSettings.toastSaved': '交付默认配置已保存',
  'domainDelivery.projectSettings.errorMissingProfile':
    '请先创建 {{provider}} 交付配置',
  'domainDelivery.projectSettings.errorUnknownOverrideProfile':
    '环境覆盖所使用的交付配置 #{{id}} 无法加载，请刷新页面后重试。',
  'domainDelivery.projectSettings.toastProviderUpdated':
    '已更新此项目的交付服务商',
  'domainDelivery.projectSettings.toastMultipleTruncated':
    '此处未列出全部配置，可能存在多个 {{provider}} 配置。请在「项目默认」中选择一个并保存。',
  'domainDelivery.projectSettings.toastMultipleCandidates':
    '你有 {{count}} 个 {{provider}} 配置。请在「项目默认」中选择一个并保存。',
  'domainDelivery.projectSettings.title': '交付默认配置',
  'domainDelivery.projectSettings.description':
    '选择新建域名配置时流量如何到达此项目。已有绑定会保留当前已应用的配置，直到你预览并应用更改。',
  'domainDelivery.projectSettings.manageProfiles': '管理交付配置',
  'domainDelivery.projectSettings.providerTitle': '交付服务商',
  'domainDelivery.projectSettings.providerDescription':
    '设置新建域名配置时的项目默认选项，已有绑定保持原配置不变。',
  'domainDelivery.projectSettings.manageDnsProviders': '管理 DNS 服务商',
  'domainDelivery.projectSettings.createCloudflareProfile':
    '创建 Cloudflare 配置',
  'domainDelivery.projectSettings.createBunnyProfile': '创建 Bunny 配置',
  'domainDelivery.projectSettings.emptyProfiles':
    '创建一个交付配置，以管理此项目的流量接入。',
  'domainDelivery.projectSettings.setupProfileLink': '配置交付方案',
  'domainDelivery.projectSettings.projectDefaultLabel': '项目默认',
  'domainDelivery.projectSettings.noManagedDefault': '不使用默认托管交付',
  'domainDelivery.projectSettings.envOverridesTitle': '环境覆盖',
  'domainDelivery.projectSettings.envOverridesDescription':
    '为特定环境覆盖项目默认交付配置。',
  'domainDelivery.projectSettings.envOverridesConfigured':
    '已配置 {{count}} 项。',
  'domainDelivery.projectSettings.inheritProjectDefault': '继承项目默认',
  'domainDelivery.projectSettings.saving': '保存中…',
  'domainDelivery.projectSettings.saveDefaults': '保存默认配置',

  // DomainDeliveryBindings
  'domainDelivery.bindings.title': '托管交付',
  'domainDelivery.bindings.toastRemoved': '已移除托管 DNS，域名路由已保留。',
  'domainDelivery.bindings.toastRemoveError': '无法移除托管 DNS：{{error}}',
  'domainDelivery.bindings.appliedFrom':
    '来源：{{source}}。默认配置变更不会自动修改此绑定。',
  'domainDelivery.bindings.lastChanged': '上次修改',
  'domainDelivery.bindings.dnsConfiguredNote':
    'DNS 已配置。在接入生产流量前，请先验证公网 HTTPS 访问。',
  'domainDelivery.bindings.manageOriginCerts': '管理源站证书',
  'domainDelivery.bindings.reviewAndRetry': '检查并重试',
  'domainDelivery.bindings.changeSetup': '更改配置',
  'domainDelivery.bindings.removeManagedDns': '移除托管 DNS',
  'domainDelivery.bindings.openHttps': '打开 HTTPS',
  'domainDelivery.bindings.empty':
    '暂无托管交付绑定。配置一个主机名以检查其 DNS 记录，并选择流量到达此项目的方式。',
  'domainDelivery.bindings.paginationAria': '托管交付分页',
  'domainDelivery.bindings.removeDialog.resourceType': '托管 DNS',
  'domainDelivery.bindings.removeDialog.verb': '移除',
  'domainDelivery.bindings.removeDialog.confirmLabel': '移除托管 DNS',
  'domainDelivery.bindings.removeConsequences.base':
    '此操作会删除由 Web.Casa 托管的 DNS 记录，可能导致流量中断。域名路由和证书会保留在 Web.Casa 中，你可以稍后再删除域名路由。',
  'domainDelivery.bindings.removeConsequences.bunnyOwned':
    '{{base}} 由于 {{hostname}} 是由 Web.Casa 添加到你的 Bunny Pull Zone 的，它及其边缘证书也会一并从 Pull Zone 解绑。',
  'domainDelivery.bindings.removeConsequences.bunnyExisting':
    '{{base}} 在 Web.Casa 配置交付前，{{hostname}} 就已存在于你的 Bunny Pull Zone 中，因此它及其边缘证书会保留原样。如果不再需要，请前往 Bunny 手动移除。',

  // DNSConfigurationHelper
  'dnsHelper.title': 'DNS 配置',
  'dnsHelper.loadingDescription': '正在加载平台访问信息…',
  'dnsHelper.cloudflare.title': '将使用 Web.Casa 证书提供服务的域名指向此服务器',
  'dnsHelper.cloudflare.description':
    '当前控制台正通过 Cloudflare 访问，因此无法判断公网如何直连此服务器。通过隧道代理的域名无需在此配置记录。',
  'dnsHelper.detectedPublicIp': '检测到的公网 IP',
  'dnsHelper.cloudflare.portsNote':
    'HTTP-01 验证需要公网 80 端口可达此服务器；如果不可达，请改用 DNS-01 签发证书。无论采用哪种方式，直接提供 HTTPS 服务都需要开放 443 端口。',
  'dnsHelper.unavailable.title': 'DNS 配置暂不可用',
  'dnsHelper.unavailable.description':
    '无法确定公网 IP 地址，请检查你的外部网络连接配置。',
  'dnsHelper.localWithExternalUrl.title':
    '将 DNS 指向与你的公网 URL 相同的地址',
  'dnsHelper.localWithExternalUrl.descriptionPrefix':
    '当前控制台正通过本地地址访问，因此无法判断公网如何访问此服务器。请将你的域名指向与',
  'dnsHelper.localWithExternalUrl.descriptionSuffix': ' 相同的地址。',
  'dnsHelper.localMode.title': '本地开发模式',
  'dnsHelper.localMode.description':
    '你的平台当前运行在无外部访问的本地模式下。',
  'dnsHelper.localMode.enablePrompt':
    '要启用域名和证书管理，请通过以下方式之一配置外部访问：',
  'dnsHelper.localMode.optionPortForwarding': '在路由器上配置端口转发',
  'dnsHelper.localMode.optionCloudflareTunnel':
    '使用 Cloudflare Tunnel 实现安全访问',
  'dnsHelper.localMode.optionVps': '部署在具备公网 IP 的 VPS 上',
  'dnsHelper.directCard.description': '将你的 DNS 记录配置为指向此服务器',
  'dnsHelper.badge.direct': '直连访问',
  'dnsHelper.badge.nat': 'NAT 模式',
  'dnsHelper.targetIpLabel': 'DNS 目标 IP 地址',
  'dnsHelper.portForwarding.title': '需要配置端口转发：',
  'dnsHelper.portForwarding.description':
    '请确保路由器已将 80（HTTP）和 443（HTTPS）端口转发至此服务器的内网 IP。',
  'dnsHelper.examples.title': 'DNS 记录示例',
  'dnsHelper.examples.wildcardLabel': '泛域名子域（适用于所有服务）',
  'dnsHelper.examples.rootLabel': '根域名（可选）',
  'dnsHelper.tips.title': 'DNS 配置提示：',
  'dnsHelper.tips.ttlSetup':
    '初次配置时可将 TTL 设为 300 秒（5 分钟），以加快生效速度',
  'dnsHelper.tips.ttlStable':
    '稳定运行后，可将 TTL 提高至 3600 秒（1 小时）或更高',
  'dnsHelper.tips.propagation':
    'DNS 变更在全球范围内完全生效最长可能需要 48 小时',
  'dnsHelper.tips.portForwardingReminder':
    '测试域名访问前请务必先完成端口转发配置',
  'dnsHelper.sslNote':
    "DNS 配置完成后，系统将通过 Let's Encrypt 自动签发 SSL 证书。",

  // CloudflareAccessTokens
  'cfTokens.protects.none': '尚未保护任何地址',
  'cfTokens.protects.one': '保护 1 个地址',
  'cfTokens.protects.other': '保护 {{count}} 个地址',
  'cfTokens.deleteBlocked.one':
    '{{protects}}。删除此令牌前，请先将其切换为 Web.Casa 登录，或将其移除。',
  'cfTokens.deleteBlocked.other':
    '{{protects}}。删除此令牌前，请先将它们切换为 Web.Casa 登录，或将它们移除。',
  'cfTokens.keys.notFetched': '尚未拉取签名密钥：Web.Casa 每小时会自动重试。',
  'cfTokens.keys.one': '1 个签名密钥',
  'cfTokens.keys.other': '{{count}} 个签名密钥',
  'cfTokens.updated': '更新于',
  'cfTokens.removeToken': '移除令牌',

  // TunnelHostnames
  'tunnelHosts.state.published': '已发布',
  'tunnelHosts.state.failed': '已失败',
  'tunnelHosts.state.pending': '等待中',
  'tunnelHosts.state.notPublished': '未发布',
  'domainsMgmt.empty.searchTitle': '没有匹配的域名',
  'domainsMgmt.empty.searchDescription': '未找到匹配“{{query}}”的域名',
  'domainsMgmt.empty.clearSearch': '清除搜索',
  'domainsMgmt.empty.title': '暂无域名',
  'domainsMgmt.empty.description': '添加一个自定义域名以开始配置 HTTPS',
  'domainsMgmt.empty.addDomain': '添加域名',
  'domainsMgmt.col.actions': '操作',
  'domainsMgmt.renewedByCloudflare': '由 Cloudflare 自动续期',
  'domainsMgmt.status.active': '已生效',
  'domainsMgmt.status.pending': '待处理',
  'domainsMgmt.status.pendingDns': '待配置 DNS',
  'domainsMgmt.status.failed': '失败',
  'domainsMgmt.status.renewalFailed': '续期失败',
  'domainsMgmt.https.uploadedCert': '已上传证书',
  'domainsMgmt.https.tunnelNamed': '隧道 {{name}}',
  'domainsMgmt.https.noTunnel': '无隧道',
  'domainsMgmt.https.coversEveryName': ' · 覆盖全部子域名',
  'certs.empty.enabledTitle': '尚无证书签发尝试记录',
  'certs.empty.enabledDescription':
    '设置中已开启按需 TLS。服务以该配置运行且无阻塞条件时，首次通过 HTTPS 访问已路由主机名即会在此记录签发尝试；若有阻塞项可在设置页查看。',
  'certs.empty.enabledAction': '查看按需 TLS 设置',
  'certs.empty.disabledTitle': '按需 TLS 未开启',
  'certs.empty.disabledDescription':
    '开启后，首次通过 HTTPS 访问已路由主机名时代理会自动向 Let’s Encrypt 申请证书，并在此记录每次尝试。修改后需重启服务生效。',
  'certs.empty.disabledAction': '开启按需 TLS',
  'certs.empty.unknownTitle': '尚无证书签发尝试记录',
  'certs.empty.unknownDescription':
    '当经代理路由的主机名首次收到 HTTPS 请求时，签发记录会出现在此处。是否开启按需 TLS 可在“设置 → 按需 TLS”查看（需要读取平台设置权限）。',
  'dnsProviders.deliveryProfiles': '分发配置',
  'dnsProviders.empty.title': '暂无 DNS 服务商',
  'dnsProviders.empty.description':
    '添加 Cloudflare 或 Namecheap 等 DNS 服务商以启用自动化 DNS 记录管理',
  'dnsProviders.empty.action': '添加 DNS 服务商',
  'dnsProviders.active': '已启用',
  'dnsProviders.openMenu': '打开菜单',
} as const satisfies Record<keyof typeof enDomainsDelivery, string>
