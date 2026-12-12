// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enSettingsSecurity } from '../en/settingsSecurity'

export const zhCNSettingsSecurity = {
  // Authentication / SSO providers list
  'settingsAuth.pageTitle': '身份认证',
  'settingsAuth.description':
    '配置 OIDC 身份提供商。您可以按需添加任意数量——启用后，每个提供商都会在登录页面显示为独立按钮。',
  'settingsAuth.addProvider': '添加 SSO 提供商',
  'settingsAuth.resource': 'SSO 提供商',
  'settingsAuth.cardTitle': 'SSO 提供商',
  'settingsAuth.cardDescription':
    '添加任意 SSO 提供商后，密码登录仍可继续使用。',
  'settingsAuth.emptyTitle': '尚未配置 SSO 提供商',
  'settingsAuth.emptyDescription':
    '接入 Okta、Auth0、Keycloak、Azure AD 或任何兼容 OIDC 的身份提供商。',
  'settingsAuth.managedByCloudBadge': '系统托管',
  'settingsAuth.managedByCloudTooltip':
    '此 SSO 提供商由外部系统托管，无法在此处直接移除。',
  'settingsAuth.disabledBadge': '已禁用',
  'settingsAuth.editProviderAria': '编辑 {{name}}',
  'settingsAuth.managedByCloudAria': '{{name}} 由系统托管',
  'settingsAuth.disableProviderAria': '禁用 {{name}}',
  'settingsAuth.enableProviderAria': '启用 {{name}}',
  'settingsAuth.providerActionsAria': '提供商操作',
  'settingsAuth.viewAction': '查看',
  'settingsAuth.configureAction': '配置',
  'settingsAuth.openProviderAria': '打开 {{name}}',
  'settingsAuth.toast.updateFailed': '更新 SSO 提供商失败',
  'settingsAuth.toast.removed': 'SSO 提供商已移除',
  'settingsAuth.toast.deleteFailed': '删除 SSO 提供商失败',
  'settingsAuth.delete.resourceType': 'SSO 提供商',
  'settingsAuth.delete.consequences':
    '曾通过此提供商登录的用户将无法继续使用 SSO。其 Web.Casa 账号会保持不变，可回退至密码登录。',
  'settingsAuth.delete.confirmLabel': '删除提供商',

  // OIDC templates, form, create, detail, role mappings
  'settingsOidc.template.generic.name': '通用 OIDC',
  'settingsOidc.template.generic.short': '通用',
  'settingsOidc.template.generic.description':
    '任意支持标准声明的 OpenID Connect 提供商',
  'settingsOidc.template.okta.name': 'Okta',
  'settingsOidc.template.okta.description':
    '支持 groups 权限范围的 Okta Workforce Identity',
  'settingsOidc.template.auth0.name': 'Auth0',
  'settingsOidc.template.auth0.description':
    '支持自定义角色/分组声明的 Auth0 租户',
  'settingsOidc.template.keycloak.name': 'Keycloak',
  'settingsOidc.template.keycloak.description': '自托管 Keycloak Realm',
  'settingsOidc.template.google.name': 'Google',
  'settingsOidc.template.google.description':
    'Google OAuth — 仅支持 email/profile，不包含分组映射',
  'settingsOidc.template.azureAd.name': 'Azure AD',
  'settingsOidc.template.azureAd.description':
    'Microsoft Entra ID（Azure AD）OIDC',
  'settingsOidc.template.tempsCloud.short': '托管 OIDC',
  'settingsOidc.placeholder.oktaName': 'Okta — 生产环境',
  'settingsOidc.placeholder.auth0Name': 'Auth0 — 生产环境',
  'settingsOidc.placeholder.keycloakName': 'Keycloak — 生产环境',
  'settingsOidc.placeholder.googleName': 'Google Workspace',
  'settingsOidc.placeholder.azureAdName': 'Azure AD — 生产环境',
  'settingsOidc.placeholder.genericName': '我的 SSO 提供商',

  'settingsOidc.validation.required': '请填写{{field}}',
  'settingsOidc.form.section1Title': '1. 提供商信息',
  'settingsOidc.form.nameLabel': '名称',
  'settingsOidc.form.protocolLabel': '协议',
  'settingsOidc.form.protocolValue': 'OpenID Connect (OIDC)',
  'settingsOidc.form.templateLabel': '模板',
  'settingsOidc.form.templateHelp':
    '自动填充常用的 scopes 与声明名称默认值，您仍可在下方修改。',
  'settingsOidc.form.enabledLabel': '启用',
  'settingsOidc.form.enabledHelp': '禁用的提供商不会显示在登录页面。',
  'settingsOidc.form.section2Title': '2. 连接配置',
  'settingsOidc.form.section2DescPrefix':
    'Issuer URL 为必填项；其余元数据将通过 ',
  'settingsOidc.form.section2DescSuffix': ' 自动获取。',
  'settingsOidc.form.issuerLabel': 'Issuer URL',
  'settingsOidc.form.clientIdLabel': 'Client ID',
  'settingsOidc.form.clientSecretLabel': 'Client Secret',
  'settingsOidc.form.clientSecretEditPlaceholder': '留空以保留当前密钥',
  'settingsOidc.form.redirectUrlLabel': '回调地址（Redirect URL）',
  'settingsOidc.form.copy': '复制',
  'settingsOidc.form.redirectUrlHelp':
    '请在身份提供商（IdP）的应用设置中注册此回调地址。',
  'settingsOidc.form.scopesLabel': 'Scopes（空格分隔）',
  'settingsOidc.form.defaultRoleLabel': '默认角色',
  'settingsOidc.form.roleUserUpper': '普通用户（USER）',
  'settingsOidc.form.roleAdminUpper': '管理员（ADMIN）',
  'settingsOidc.form.roleClaimLabel': '角色声明（Role claim）',
  'settingsOidc.form.groupClaimLabel': '分组声明（Group claim）',
  'settingsOidc.form.section3Title': '3. 用户访问策略',
  'settingsOidc.form.jitLabel': '自动创建账号（默认）',
  'settingsOidc.form.jitHelp': '首次通过 SSO 登录时自动创建 Web.Casa 用户。',
  'settingsOidc.form.trustEmailLabelPrefix': '无需 ',
  'settingsOidc.form.trustEmailLabelSuffix': ' 声明即信任 IdP 邮箱',
  'settingsOidc.form.trustEmailHelpPrefix':
    '仅在由管理员统一管控用户开通的企业 IdP 中启用（例如 Okta Org 授权服务器、Azure AD、内部 SSO）。',
  'settingsOidc.form.trustEmailHelpStrong': '切勿启用',
  'settingsOidc.form.trustEmailHelpSuffix':
    '此项用于允许自助注册的公共 IdP（如 Auth0 社交登录、Google 个人账号）。',
  'settingsOidc.form.trustEmailRiskPrefix':
    '安全风险：如果攻击者可以在未验证邮箱的情况下在 IdP 注册 ',
  'settingsOidc.form.trustEmailRiskSuffix':
    '，即可在首次 SSO 登录时接管受害者现有的 Web.Casa 账号。',
  'settingsOidc.form.managedByCloudFooter':
    '此提供商由外部系统托管，无法在此处修改连接配置。',
  'settingsOidc.form.saving': '保存中...',

  'settingsOidc.create.pageTitle': '添加 SSO 提供商',
  'settingsOidc.create.description':
    '接入一个 OpenID Connect 提供商，并配置新用户的访问方式。Client Secret 将加密存储。',
  'settingsOidc.create.backAria': '返回身份认证设置',
  'settingsOidc.create.cardTitle': 'SSO 提供商配置',
  'settingsOidc.create.cardDescription':
    '先填写提供商详情，最后配置用户访问策略。',
  'settingsOidc.create.savedToast': 'SSO 提供商已保存',
  'settingsOidc.create.saveFailedToast': '保存 SSO 提供商失败',

  'settingsOidc.detail.pageTitle': 'SSO 提供商',
  'settingsOidc.detail.breadcrumbFallback': '提供商',
  'settingsOidc.detail.invalidTitle': '无效的提供商',
  'settingsOidc.detail.invalidDescription': 'URL 中的提供商 ID 无效。',
  'settingsOidc.detail.backButton': '返回身份认证',
  'settingsOidc.detail.resource': 'SSO 提供商',
  'settingsOidc.detail.notFoundTitle': '未找到该提供商',
  'settingsOidc.detail.notFoundDescription':
    '您请求的 OIDC 提供商不存在或已被删除。',
  'settingsOidc.detail.editRequiredError':
    '请填写名称、Issuer URL 和 Client ID',
  'settingsOidc.detail.connectionTitle': '连接配置',
  'settingsOidc.detail.connectionDescription':
    '更新连接设置后，建议先测试连接再启用登录入口。',
  'settingsOidc.detail.testing': '测试中…',
  'settingsOidc.detail.testConnection': '测试连接',
  'settingsOidc.detail.connectionOk': '连接正常',
  'settingsOidc.detail.connectionFailed': '连接失败',
  'settingsOidc.detail.connectionTestFailed': '连接测试失败',
  'settingsOidc.detail.usersTitle': '用户',
  'settingsOidc.detail.usersDescription':
    '曾通过此提供商登录的 Web.Casa 账号。自动创建的用户仅在首次成功通过 SSO 登录后才会显示。',
  'settingsOidc.detail.usersLoadErrorTitle': '无法加载用户',
  'settingsOidc.detail.usersLoadErrorFallback': '加载用户失败',
  'settingsOidc.detail.usersEmptyTitle': '暂无用户',
  'settingsOidc.detail.usersEmptyDescription': '用户首次登录后将显示在此处。',
  'settingsOidc.detail.usersScrollLabel':
    '通过此提供商登录的用户列表（可滚动）',
  'settingsOidc.detail.colUser': '用户',
  'settingsOidc.detail.colSubject': 'IdP 主体标识',
  'settingsOidc.detail.colFirstSeen': '首次登录',
  'settingsOidc.detail.colStatus': '状态',
  'settingsOidc.detail.badgeMfa': 'MFA',
  'settingsOidc.detail.badgeUnverified': '未验证',
  'settingsOidc.detail.usersPaginationAria': '提供商用户分页',

  'settingsOidc.roleMappings.title': '分组 → 角色映射',
  'settingsOidc.roleMappings.descPrefix':
    '按优先级顺序匹配分组声明中的 IdP 分组，首次命中即生效。使用 ',
  'settingsOidc.roleMappings.descSuffix':
    ' 可作为所有用户的兜底规则；未命中规则的用户将使用提供商默认角色（{{defaultRole}}）。',
  'settingsOidc.roleMappings.loading': '正在加载角色映射...',
  'settingsOidc.roleMappings.empty':
    '暂无规则。除非 IdP 发送了匹配的角色声明，否则用户将获得默认角色（{{defaultRole}}）。',
  'settingsOidc.roleMappings.removeAria': '移除规则',
  'settingsOidc.roleMappings.priorityLabel': '优先级',
  'settingsOidc.roleMappings.idpGroupLabel': 'IdP 分组',
  'settingsOidc.roleMappings.idpGroupPlaceholder':
    'webcasa-admins（或使用 * 匹配任意分组）',
  'settingsOidc.roleMappings.roleLabel': '角色',
  'settingsOidc.roleMappings.roleAdmin': '管理员（admin）',
  'settingsOidc.roleMappings.roleUser': '普通用户（user）',
  'settingsOidc.roleMappings.priorityWholeNumber':
    '优先级必须为整数（当前输入：{{value}}）',
  'settingsOidc.roleMappings.toastAdded': '已添加规则：{{group}} → {{role}}',
  'settingsOidc.roleMappings.toastAddFailed': '添加规则失败',
  'settingsOidc.roleMappings.toastRemoved': '规则已移除',
  'settingsOidc.roleMappings.toastDeleteFailed': '删除规则失败',
  'settingsOidc.roleMappings.deleteResourceType': '角色映射规则',
  'settingsOidc.roleMappings.deleteVerb': '移除',
  'settingsOidc.roleMappings.deleteConsequences':
    'IdP 分组“{{group}}”中的用户将不再通过此规则获得 {{role}} 角色；下次登录时将根据其余规则及提供商默认角色（{{defaultRole}}）重新评估。',

  // Admin Gate
  'adminGate.resource': '管理后台访问闸门',
  'adminGate.toastUpdated': '管理后台访问闸门已更新',
  'adminGate.toastUpdateFailed': '更新管理后台访问闸门失败',
  'adminGate.envTitle': '由环境变量托管',
  'adminGate.envDescSuffix':
    ' 已在进程中设置，下方列表当前为只读状态。如需在此页面管理访问闸门，请取消这些环境变量并重启服务器。',
  'adminGate.openTitle': '控制台当前响应所有主机名与 IP 地址',
  'adminGate.openLead':
    '任何能够访问此服务器的请求（包括直接通过 IP 地址访问）都会看到登录页。',
  'adminGate.openRestrictPrefix': '可将其限制为当前正在使用的主机名 ',
  'adminGate.openRestrictSuffix': '。',
  'adminGate.openNoHostHint':
    '请通过控制台域名打开本页面以按主机名限制访问，或在下方添加允许的 IP 地址。',
  'adminGate.onlyAnswerOn': '仅在 {{host}} 上响应',
  'adminGate.saveFirstHint':
    '请先保存下方的修改；此快捷操作会覆盖未保存的更改。',
  'adminGate.allowedIpsLabel': '允许的 IP / CIDR',
  'adminGate.allowedIpsHelp': '每行一条，留空表示允许任意来源 IP。',
  'adminGate.allowedHostsLabel': '允许的 Host 请求头',
  'adminGate.allowedHostsHelp':
    '每行一个主机名（会自动忽略端口）。留空表示接受任意 Host 请求头。',
  'adminGate.xffLabelPrefix': '信任来自回环地址的 ',
  'adminGate.xffLabelSuffix': ' 请求头',
  'adminGate.xffHelp':
    '启用后，仅当直连对端为回环地址（127.0.0.0/8 或 ::1）时，闸门会取 XFF 中最左侧条目作为客户端 IP。当管理端口位于本地反向代理之后时必须开启此项；外部客户端无法伪造 XFF。',
  'adminGate.saving': '保存中...',

  // Security page, security headers, trusted proxy ranges & JA4
  'settingsSecurity.pageTitle': '安全',
  'settingsSecurity.loadingLabel': '正在加载安全设置',
  'settingsSecurity.savedToast': '安全设置已保存',
  'settingsSecurity.adminGateTitle': '管理后台访问闸门',
  'settingsSecurity.adminGateDesc': '选择允许访问控制台的主机名与 IP 地址',
  'settingsSecurity.shieldTitle': 'Shield 防护',
  'settingsSecurity.shieldDesc':
    '面向全部服务的封禁列表、漏洞探测识别与学习型攻击拦截',
  'settingsSecurity.responsePrivacyTitle': '响应隐私',
  'settingsSecurity.exposeBrandingLabel': '在响应中显示 Web.Casa 标识',
  'settingsSecurity.exposeBrandingHelp':
    '关闭后将移除代理附加的品牌标识，同时保留必需的协议名称与许可证声明。应用原有响应头策略不受影响。',
  'settingsSecurity.tlsPqcTitle': '后量子 TLS 密钥交换（Hybrid PQC）',
  'settingsSecurity.tlsPqcDesc':
    '控制 Web.Casa 内置 HTTPS 监听器的 TLS 1.3 密钥交换组策略（已保存策略，重启代理后生效）',
  'settingsSecurity.tlsPqcPreferredLabel':
    '优先启用混合后量子密钥交换（X25519MLKEM768，自动兼容经典回退）',
  'settingsSecurity.tlsPqcHelp':
    '开启后，内置 HTTPS 监听器优先与现代浏览器/客户端协商 X25519MLKEM768 / SecP256r1MLKEM768 混合后量子密钥交换，老旧客户端自动回退至 X25519 / P-256 / P-384。关闭（降级为仅经典曲线）需要实例管理员权限，并仅用于排查极老旧中间盒兼容问题。修改后需重启代理进程生效；若前置外部反向代理终止 TLS，本项仅作用于 Web.Casa 内置 HTTPS 监听器。',
  'settingsSecurity.proxyClientIpTitle': '代理客户端 IP',
  'settingsSecurity.proxyClientIpDesc':
    '配置 Web.Casa 何时信任来自本地反向代理的转发请求头',
  'settingsSecurity.trustLoopbackLabel': '信任来自回环地址的转发客户端 IP',
  'settingsSecurity.trustLoopbackHelp':
    '仅当反向代理通过回环地址连接 Web.Casa，且覆写 X-Real-IP 并将真实客户端地址覆写或追加为 X-Forwarded-For 的最后一项时才应开启。否则客户端可能在统计分析与基于 IP 的控制中伪造来源地址。变更会在数秒内同步到代理进程。',
  'settingsSecurity.trustedProxyCidrsLabel': '受信任的代理地址与 CIDR',
  'settingsSecurity.trustedProxyCidrsHelp':
    '每行一个地址或网段，最多 64 条。客户端直连时请留空。仅列出由您运维且已正确追加或覆写 X-Forwarded-For 的代理。Web.Casa 会从右向左遍历受信任跳点，并忽略首个不受信任跳点之前的地址。变更会被审计记录并在数秒内生效。',
  'settingsSecurity.ja4HeaderLabel': 'JA4 指纹请求头（可选）',
  'settingsSecurity.ja4HeaderHelp':
    '当反向代理终止 TLS 时，Web.Casa 无法自行提取访客指纹。如果代理会计算访客的 JA4 并覆写到某个请求头中，请在此填写该请求头名称（名称必须包含“ja4”）。Web.Casa 仅从受信任的回环代理读取该请求头，并在转发到应用前将其剥离。',
  'settingsSecurity.trustedPrivateNetworksTitle': '受信任的私有网络',
  'settingsSecurity.trustedPrivateNetworksDesc':
    '允许 Webhook、通知、可用性监控、AI 提供商、自托管 Git、OIDC 与导入工具访问您的私有网络服务',
  'settingsSecurity.trustedPrivateNetworksLabel':
    '网络列表（每行一个 CIDR 或 IP 地址）',
  'settingsSecurity.trustedPrivateNetworksHelp1':
    '默认情况下，Web.Casa 会拒绝向私网、回环和 CGNAT 地址发起出站请求，以防止项目成员通过 Webhook URL 探测内网。请在此列出需要访问的内部服务网段（例如内部 Webhook 接收端、模型服务或 Git 服务器）。仅接受私有地址范围（10.0.0.0/8、172.16.0.0/12、192.168.0.0/16、127.0.0.0/8、100.64.0.0/10、fc00::/7、::1），云元数据端点始终保持拦截。',
  'settingsSecurity.trustedPrivateNetworksHelp2Prefix':
    '此列表会同时作用于所有出站功能。建议优先填写单地址条目（单个 IP、',
  'settingsSecurity.trustedPrivateNetworksHelp2Mid': ' 或 ',
  'settingsSecurity.trustedPrivateNetworksHelp2Suffix':
    '），而非整个子网。如果只需访问某一台自托管 AI 模型服务器，请改在其 AI 提供商密钥上单独信任该地址（AI 网关 → 自托管提供商 →“仅为此密钥信任该私有地址”），这样不会扩大全局范围。',
  'settingsSecurity.trustedPrivateNetworksWarnTitle':
    '所有有权配置 URL 的成员都将获得访问能力',
  'settingsSecurity.trustedPrivateNetworksWarnDesc':
    '任何能创建 Webhook、可用性检查或 AI 提供商的项目成员，都可能让 Web.Casa 向这些网络发送请求。请尽量收窄范围，避免信任 Web.Casa 数据库或 Docker API 所在的网段。回环地址（127.0.0.0/8）可访问 Web.Casa 宿主机本身。变更会被审计记录并在数秒内同步到所有 Web.Casa 进程。',

  'settingsSecurity.proxyRanges.tooMany':
    '最多可填写 64 个受信任的代理地址或网段。',
  'settingsSecurity.proxyRanges.invalidEntry':
    '请输入有效的 IP 地址或 CIDR：{{entry}}',
  'settingsSecurity.proxyRanges.invalidPrefix':
    '前缀长度必须在 1 到 {{max}} 之间：{{entry}}',
  'settingsSecurity.proxyRanges.mappedAll':
    'IPv4 映射的 /96 网段会信任全部 IPv4 地址，请指定更窄的代理网段。',
  'settingsSecurity.ja4.invalidToken':
    '无效的请求头名称：不能包含空格、冒号或其他分隔符',
  'settingsSecurity.ja4.mustContainJa4': '请求头名称必须包含 "ja4"，例如 x-ja4',
  'settingsSecurity.ja4.invalidFallback': '无效的请求头',

  'settingsSecurity.headers.title': '安全响应头',
  'settingsSecurity.headers.description': '为所有部署配置 HTTP 安全响应头',
  'settingsSecurity.headers.enableLabel': '启用安全响应头',
  'settingsSecurity.headers.enableDesc': '为 HTTP 响应附加安全响应头',
  'settingsSecurity.headers.presetLabel': '安全预设',
  'settingsSecurity.headers.presetPlaceholder': '选择预设',
  'settingsSecurity.headers.presetHelp': '选择一个预设或自定义各个响应头',
  'settingsSecurity.headers.optionStrict': '严格 - 最高安全性',
  'settingsSecurity.headers.optionModerate': '适中 - 均衡安全性',
  'settingsSecurity.headers.optionPermissive': '宽松 - 适合开发环境',
  'settingsSecurity.headers.optionCustom': '自定义 - 手动配置',
  'settingsSecurity.headers.optionDisabled': '已禁用',
  'settingsSecurity.headers.cspLabel': '内容安全策略（CSP）',
  'settingsSecurity.headers.cspHelp': '控制允许在您的站点上加载的资源来源',
  'settingsSecurity.headers.preset.strict.title': '🔒 最高安全性',
  'settingsSecurity.headers.preset.strict.description':
    '面向高安全要求生产环境的最严格配置。',
  'settingsSecurity.headers.preset.strict.detail1':
    'CSP：非常严格——仅允许加载同源资源',
  'settingsSecurity.headers.preset.strict.detail2':
    'X-Frame-Options：DENY——防止点击劫持攻击',
  'settingsSecurity.headers.preset.strict.detail3':
    'Referrer-Policy：no-referrer——最小化来源信息暴露',
  'settingsSecurity.headers.preset.strict.detail4':
    'Permissions-Policy：默认禁用大多数浏览器敏感特性',
  'settingsSecurity.headers.preset.strict.detail5':
    '适用场景：完全掌控全部资源来源的生产环境应用',
  'settingsSecurity.headers.preset.moderate.title': '⚖️ 均衡安全性',
  'settingsSecurity.headers.preset.moderate.description':
    '在安全性与功能兼容性之间取得平衡，适合大多数生产应用。',
  'settingsSecurity.headers.preset.moderate.detail1':
    'CSP：允许带 nonce/hash 的内联脚本以及部分外部域名',
  'settingsSecurity.headers.preset.moderate.detail2':
    'X-Frame-Options：SAMEORIGIN——允许同源页面嵌入框架',
  'settingsSecurity.headers.preset.moderate.detail3':
    'Referrer-Policy：strict-origin-when-cross-origin——兼顾隐私与统计',
  'settingsSecurity.headers.preset.moderate.detail4':
    'Permissions-Policy：按需限制部分浏览器特性',
  'settingsSecurity.headers.preset.moderate.detail5':
    '适用场景：包含第三方集成（分析、CDN 等）的生产环境应用',
  'settingsSecurity.headers.preset.permissive.title': '🛠️ 开发友好',
  'settingsSecurity.headers.preset.permissive.description':
    '面向本地开发和测试环境的宽松安全响应头配置。',
  'settingsSecurity.headers.preset.permissive.detail1':
    'CSP：非常宽松——允许 unsafe-inline 和 unsafe-eval 以便调试',
  'settingsSecurity.headers.preset.permissive.detail2':
    'X-Frame-Options：可能禁用或设为 SAMEORIGIN',
  'settingsSecurity.headers.preset.permissive.detail3':
    '允许热重载以及调试工具使用 eval()',
  'settingsSecurity.headers.preset.permissive.detail4':
    '更便于接入第三方开发调试工具',
  'settingsSecurity.headers.preset.permissive.detail5':
    '适用场景：仅限本地开发与测试环境',
  'settingsSecurity.headers.preset.custom.title': '⚙️ 自定义配置',
  'settingsSecurity.headers.preset.custom.description':
    '手动为每一项安全响应头设置自定义值。',
  'settingsSecurity.headers.preset.custom.detail1':
    '完全掌控每个响应头的具体值',
  'settingsSecurity.headers.preset.custom.detail2':
    '自定义您的内容安全策略（CSP）',
  'settingsSecurity.headers.preset.custom.detail3':
    '自由配置框架嵌入、Referrer 策略等选项',
  'settingsSecurity.headers.preset.custom.detail4':
    '适用场景：特定安全需求或合规要求（PCI-DSS、SOC 2）',
  'settingsSecurity.headers.preset.disabled.title': '❌ 已禁用',
  'settingsSecurity.headers.preset.disabled.description':
    '不添加任何安全响应头——仅用于调试，切勿在生产环境使用。',
  'settingsSecurity.headers.preset.disabled.detail1': '无 HTTP 安全响应头保护',
  'settingsSecurity.headers.preset.disabled.detail2':
    '应用将在没有任何安全响应头的情况下运行',
  'settingsSecurity.headers.preset.disabled.detail3':
    '易受 XSS、点击劫持等攻击威胁',
  'settingsSecurity.headers.preset.disabled.detail4':
    '⚠️ 警告：仅限本地开发或故障排查使用',
  'settingsSecurity.rateLimiting.title': '请求限流',
  'settingsSecurity.ipAccess.title': 'IP 访问控制',
  'settingsSecurity.ipAccess.description': '按 IP 地址和网段允许或封禁访问',

  // Shield platform settings & proposals
  'settingsShield.platform.updateErrorTitle': '更新 Shield 设置失败',
  'settingsShield.platform.toastEnabled':
    'Shield 现已开启跨服务攻击学习与封禁建议',
  'settingsShield.platform.toastDisabled': 'Shield 已停止从攻击中自动学习',
  'settingsShield.platform.intro':
    'Shield 会根据公开封禁列表、已知漏洞探测特征以及下方条目检查每次请求。每个服务可在自身的安全设置中决定如何处理这些判定（从仅记录日志到拦截或人机质询）。',
  'settingsShield.platform.resource': 'Shield 设置',
  'settingsShield.platform.loadingAria': '正在加载 Shield 设置',
  'settingsShield.platform.learnLabel': '跨所有服务学习攻击行为',
  'settingsShield.platform.learnHelp':
    '当某个地址向任一服务发送漏洞探测时，Shield 会建议对其封禁 7 天；当某个地址在一小时内连续 3 次质询失败或放弃时，会建议对其质询 24 小时。所有建议仅在您批准后才会应用于全部服务。关闭后，Shield 不再生成新建议，仅依据公开列表和您的手动条目执行。',
  'settingsShield.platform.proposalsHeading': '待审建议',
  'settingsShield.platform.entriesHeading': '平台级条目',
  'settingsShield.platform.summaryUnknown':
    'Shield 学习到的规则需经您批准后才会生效。',
  'settingsShield.platform.summaryEmpty':
    '当前没有待审核的建议。Shield 学习到的规则需经您批准后才会生效。',
  'settingsShield.platform.summaryPendingOne':
    '有 {{count}} 条建议待审核。Shield 学习到的规则在您批准前不会生效。',
  'settingsShield.platform.summaryPendingOther':
    '有 {{count}} 条建议待审核。Shield 学习到的规则在您批准前不会生效。',
  'settingsShield.platform.reviewProposals': '审核建议',

  'settingsShield.proposals.pageTitle': 'Shield 建议',
  'settingsShield.proposals.description':
    'Shield 从各服务的攻击流量中学习到的处置建议。建议仅在您批准后生效，并持续应用于所有处于“选择性”和“攻击防护”模式的服务，直至过期。',
  'settingsShield.proposals.filter.pending': '待处理',
  'settingsShield.proposals.filter.approved': '已批准',
  'settingsShield.proposals.filter.rejected': '已拒绝',
  'settingsShield.proposals.filter.all': '全部',
  'settingsShield.proposals.status.pending': '待处理',
  'settingsShield.proposals.status.approved': '已批准',
  'settingsShield.proposals.status.rejected': '已拒绝',
  'settingsShield.proposals.verdict.block': '封禁',
  'settingsShield.proposals.verdict.challenge': '质询',
  'settingsShield.proposals.verdict.allow': '放行',
  'settingsShield.proposals.empty.pending':
    '当前没有待审核的建议。当有地址发起漏洞探测或反复质询失败时，Shield 会在此提交处置建议。',
  'settingsShield.proposals.empty.approved': '当前没有正在生效的已批准建议。',
  'settingsShield.proposals.empty.rejected': '当前没有保留的已拒绝建议。',
  'settingsShield.proposals.empty.all': 'Shield 当前没有尚未过期的建议。',
  'settingsShield.proposals.approveErrorTitle': '批准建议失败',
  'settingsShield.proposals.rejectErrorTitle': '拒绝建议失败',
  'settingsShield.proposals.approveToastBlocked':
    '已在所有处于选择性与攻击防护模式的服务上封禁 {{subject}}',
  'settingsShield.proposals.approveToastChallenged':
    '已在所有处于选择性与攻击防护模式的服务上对 {{subject}} 启用质询',
  'settingsShield.proposals.rejectToast': '已拒绝针对 {{subject}} 的建议',
  'settingsShield.proposals.col.subject': '对象',
  'settingsShield.proposals.col.proposes': '建议动作',
  'settingsShield.proposals.col.why': '原因',
  'settingsShield.proposals.col.lastSeen': '最近出现',
  'settingsShield.proposals.col.expires': '过期时间',
  'settingsShield.proposals.col.decision': '处理',
  'settingsShield.proposals.kind.ja4': 'JA4 指纹',
  'settingsShield.proposals.kind.ip': '地址',
  'settingsShield.proposals.events.one': '{{count}} 次事件',
  'settingsShield.proposals.events.other': '{{count}} 次事件',
  'settingsShield.proposals.approve': '批准',
  'settingsShield.proposals.reject': '拒绝',
  'settingsShield.proposals.approveAria': '批准 {{subject}}',
  'settingsShield.proposals.rejectAria': '拒绝 {{subject}}',
  'settingsShield.proposals.learningOffTitle': '自动学习已关闭',
  'settingsShield.proposals.learningOffPrefix': '在您重新开启',
  'settingsShield.proposals.learningOffSuffix':
    '之前，已批准的建议不会生效，Shield 也不会生成新建议。',
  'settingsShield.proposals.searchPlaceholder': '地址或指纹',
  'settingsShield.proposals.searchAria': '搜索建议',
  'settingsShield.proposals.filterAria': '筛选建议状态',
  'settingsShield.proposals.resource': 'Shield 建议',
  'settingsShield.proposals.emptyTitleFiltered': '没有匹配的建议',
  'settingsShield.proposals.emptyTitlePending': '没有待审核的建议',
  'settingsShield.proposals.emptyTitleOther': '暂无建议',
  'settingsShield.proposals.emptyDescFiltered':
    '未找到地址或指纹包含“{{query}}”的建议。',
  'settingsShield.proposals.clearSearch': '清除搜索',
  'settingsShield.proposals.paginationAria': '建议列表分页',
  'settingsShield.proposals.pageSizeAria': '每页建议条数',

  // Rate limiting
  'settingsRateLimit.pageTitle': '请求限流',
  'settingsRateLimit.loadingLabel': '正在加载限流设置',
  'settingsRateLimit.savedToast': '限流设置已保存',
  'settingsRateLimit.sectionTitle': '单 IP 请求限制',
  'settingsRateLimit.description': '限制每个 IP 地址可发起的请求数量',
  'settingsRateLimit.enableLabel': '启用请求限流',
  'settingsRateLimit.enableHelp': '按 IP 地址限制请求频率',
  'settingsRateLimit.maxPerMinuteLabel': '每分钟最大请求数',
  'settingsRateLimit.maxPerMinuteHelp': '每个 IP 每分钟允许的最大请求次数',
  'settingsRateLimit.maxPerHourLabel': '每小时最大请求数',
  'settingsRateLimit.maxPerHourHelp': '每个 IP 每小时允许的最大请求次数',
  'settingsRateLimit.whitelistLabel': '白名单 IP',
  'settingsRateLimit.whitelistHelp': '不受限流规则限制的 IP 地址',
  'settingsRateLimit.whitelistItemAria': '白名单 IP {{index}}',
  'settingsRateLimit.whitelistPlaceholder': '192.168.1.1 或 10.0.0.0/24',
  'settingsRateLimit.removeIpAria': '移除 IP 地址',
  'settingsRateLimit.addWhitelist': '添加白名单 IP',

  // IP access control
  'settingsIpAccess.validation.ipRequired': '请填写 IP 地址',
  'settingsIpAccess.validation.actionRequired': '请选择操作',
  'settingsIpAccess.confirm.broadRangeTitle': '确定封禁如此大范围的网段吗？',
  'settingsIpAccess.confirm.broadRangeAction': '仍然封禁',
  'settingsIpAccess.confirm.lockoutTitle': '此规则会将您自己锁定在外',
  'settingsIpAccess.confirm.lockoutAction': '仍然封禁我的地址',
  'settingsIpAccess.confirm.createDetailFallback': '此规则需要再次确认。',
  'settingsIpAccess.confirm.editDetailFallback': '此修改需要再次确认。',
  'settingsIpAccess.confirm.keepEditing': '继续编辑',
  'settingsIpAccess.toast.created': 'IP 访问控制规则已创建',
  'settingsIpAccess.toast.createFailed': '创建 IP 访问控制规则失败',
  'settingsIpAccess.toast.updated': 'IP 访问控制规则已更新',
  'settingsIpAccess.toast.updateFailed': '更新 IP 访问控制规则失败',
  'settingsIpAccess.toast.deleted': 'IP 访问控制规则已删除',
  'settingsIpAccess.toast.deleteFailed': '删除 IP 访问控制规则失败',
  'settingsIpAccess.addRule': '添加 IP 规则',
  'settingsIpAccess.adminOnlyAction': '添加、编辑或删除 IP 规则',
  'settingsIpAccess.resource': 'IP 访问控制规则',
  'settingsIpAccess.blockedHeading': '已封禁 IP（{{count}}）',
  'settingsIpAccess.blockedHelp': '完全禁止访问 Web.Casa 的 IP 地址',
  'settingsIpAccess.blockedEmpty': '尚未配置封禁 IP',
  'settingsIpAccess.allowedHeading': '已允许 IP（{{count}}）',
  'settingsIpAccess.allowedHelp': '明确放行的 IP 地址（适用于默认拒绝策略）',
  'settingsIpAccess.allowedEmpty': '尚未配置允许 IP',
  'settingsIpAccess.editRuleAria': '编辑规则',
  'settingsIpAccess.deleteRuleAria': '删除规则',
  'settingsIpAccess.createDialogTitle': '添加 IP 访问控制规则',
  'settingsIpAccess.createDialogDesc': '封禁或放行特定 IP 访问您的平台',
  'settingsIpAccess.editDialogTitle': '编辑 IP 访问控制规则',
  'settingsIpAccess.editDialogDesc': '更新 IP 地址、操作或备注原因',
  'settingsIpAccess.ipLabel': 'IP 地址',
  'settingsIpAccess.ipPlaceholder': '192.168.1.1、10.0.0.0/24 或 2001:db8::/32',
  'settingsIpAccess.ipHelp': '支持 IPv4、IPv6 地址以及 CIDR 网段格式',
  'settingsIpAccess.actionLabel': '操作',
  'settingsIpAccess.actionBlock': '封禁',
  'settingsIpAccess.actionAllow': '允许',
  'settingsIpAccess.reasonLabel': '原因（可选）',
  'settingsIpAccess.reasonPlaceholder': '说明封禁或允许该 IP 的原因',
  'settingsIpAccess.creating': '创建中...',
  'settingsIpAccess.createSubmit': '创建规则',
  'settingsIpAccess.updating': '更新中...',
  'settingsIpAccess.updateSubmit': '更新规则',
  'settingsIpAccess.deleteAllowType': 'IP 允许规则',
  'settingsIpAccess.deleteBlockType': 'IP 封禁规则',
  'settingsIpAccess.deleteAllowConsequences':
    '代理将不再执行此规则，该地址将不再被显式放行。',
  'settingsIpAccess.deleteBlockConsequences':
    '代理将不再执行此规则，该地址将不再被封禁。',

  // On-demand TLS
  'settingsTls.pageTitle': '按需 TLS',
  'settingsTls.description':
    "当通过代理路由的主机名首次收到 HTTPS 请求时自动签发 Let's Encrypt 证书。所有签发尝试均会记录在“证书”页面。",
  'settingsTls.validation.zone':
    '请输入不含协议、端口、路径和通配符的纯域名，例如 apps.example.com',
  'settingsTls.validation.wholeRange': '必须为 {{min}} 到 {{max}} 之间的整数',
  'settingsTls.mode.httpTitle': '通过 HTTP 提供访问',
  'settingsTls.mode.httpDesc':
    '单次部署 URL 仅通过明文 HTTP 响应，不会单独签发证书。',
  'settingsTls.mode.redirectTitle': '重定向到环境 URL',
  'settingsTls.mode.redirectDesc':
    '单次部署 URL 会通过 308 重定向到稳定的环境 URL（环境 URL 会获得证书）。',
  'settingsTls.toast.savedTitle': '按需 TLS 设置已保存',
  'settingsTls.toast.savedDesc':
    '开关、区域与限额需重启 Web.Casa 后生效；部署 URL 模式会立即生效。',
  'settingsTls.loadErrorTitle': '无法加载按需 TLS 设置',
  'settingsTls.loadErrorFallback': '加载设置请求失败。',
  'settingsTls.loadErrorPermission': '读取此配置需要平台设置读取权限。',
  'settingsTls.group.issuanceTitle': '证书签发',
  'settingsTls.group.issuanceDescOn':
    '已保存状态：开启。更改将在重启 Web.Casa 后生效。',
  'settingsTls.group.issuanceDescOff':
    '已保存状态：关闭。更改将在重启 Web.Casa 后生效。',
  'settingsTls.enabledLabel': '按需签发证书',
  'settingsTls.enabledHelp':
    '仅稳定的主机名（环境 URL 与控制台）会签发证书，单次部署 URL 不会签发。',
  'settingsTls.blockersTitle': '证书签发尚无法启动',
  'settingsTls.blocker.loopbackMessage':
    "外部访问地址指向回环地址 {{host}}。Let's Encrypt 无法访问该地址以完成 HTTP-01 验证，因此代理会保持按需 TLS 关闭。",
  'settingsTls.blocker.loopbackFix': '修改外部访问地址',
  'settingsTls.blocker.noZoneMessage':
    '未设置区域且无法自动推导：外部访问地址不是 *.sslip.io 地址，且预览域名不是公网域名。请填写需要为其一级子域名签发证书的域名。',
  'settingsTls.blocker.noEmailMessage':
    "尚未设置 Let's Encrypt 联系邮箱，所有签发尝试都会失败。",
  'settingsTls.blocker.noEmailFix': '设置联系邮箱',
  'settingsTls.zoneLabel': '区域域名（Zone）',
  'settingsTls.zoneHelpPrefix': '该域名的直接子域名符合签发条件，例如 ',
  'settingsTls.zoneHelpMid1': '，但不包括 ',
  'settingsTls.zoneHelpMid2': '。留空时，若外部访问地址为 ',
  'settingsTls.zoneHelpMid3': ' 地址则自动使用该地址。',
  'settingsTls.zoneEffective': '当前生效区域：{{zone}}。',
  'settingsTls.zoneNoneDerived': '无法从当前外部访问地址推导出区域域名。',
  'settingsTls.group.limitsTitle': '签发限额',
  'settingsTls.group.limitsDesc':
    "防止短时间内大量新主机名耗尽 Let's Encrypt 速率配额。",
  'settingsTls.maxConcurrentLabel': '最大并发签发数',
  'settingsTls.maxConcurrentHelp': '{{min}}–{{max}}，默认 3。',
  'settingsTls.hourlyCapLabel': '每小时签发上限',
  'settingsTls.hourlyCapHelp':
    '所有主机名合计。范围 {{min}}–{{max}}，默认 10。',
  'settingsTls.group.perDeploymentTitle': '单次部署 URL',
  'settingsTls.group.perDeploymentDesc': '下次请求即刻生效，无需重启。',

  // Build limits
  'settingsBuildLimits.pageTitle': '构建限制',
  'settingsBuildLimits.loadingLabel': '正在加载构建限制',
  'settingsBuildLimits.savedToast':
    '构建限制已保存并生效；缓存限额将在下次夜间清理时生效',
  'settingsBuildLimits.validation.between': '必须在 {{min}} 到 {{max}} 之间',
  'settingsBuildLimits.validation.wholeNumber': '请输入整数',
  'settingsBuildLimits.validation.cpuRequired':
    '请输入数值；填 0 表示使用宿主机 CPU 的 50%。',
  'settingsBuildLimits.validation.memoryRequired':
    '请输入数值；填 0 表示使用宿主机内存的 50%。',
  'settingsBuildLimits.validation.wholeMb': '请输入整数 MB',
  'settingsBuildLimits.validation.cacheSizeRequired':
    '请输入数值；填 0 表示不限制缓存大小。',
  'settingsBuildLimits.validation.wholeGb': '请输入整数 GB',
  'settingsBuildLimits.validation.wholeDays': '请输入整数天数',
  'settingsBuildLimits.group.capacityTitle': '构建容量',
  'settingsBuildLimits.group.capacityDesc':
    '仅适用于控制面本机构建，不影响工作节点。更改立即生效：运行中的构建继续沿用启动时的限额，排队中和新发起的构建将使用新限额。',
  'settingsBuildLimits.maxConcurrentLabel': '最大并发构建数',
  'settingsBuildLimits.maxConcurrentHelp':
    '超出部分将排队等待。最小 1，最大 32，默认 2。',
  'settingsBuildLimits.cpuLabel': '单次构建 CPU 上限（核）',
  'settingsBuildLimits.cpuHelp':
    '仅对传统构建器生效，BuildKit 会忽略此项。填 0 表示使用宿主机 CPU 的 50%。',
  'settingsBuildLimits.memoryLabel': '单次构建内存上限（MB）',
  'settingsBuildLimits.memoryHelp':
    'BuildKit 会忽略此项。填 0 表示使用宿主机内存的 50%；超过 2047 MB 时将上限截断为 2047 MB。',
  'settingsBuildLimits.group.cacheTitle': '构建缓存',
  'settingsBuildLimits.group.cacheDesc':
    'Docker 会保留历史构建层以加速后续构建。每晚 2:00 UTC 的自动清理会将本机缓存控制在限额以内；工作节点使用默认配置。',
  'settingsBuildLimits.cacheMaxGbLabel': '最大缓存容量（GB）',
  'settingsBuildLimits.cacheMaxGbHelp':
    '清理时会按最近最少使用顺序移除未被占用的缓存，直至低于上限。填 0 表示关闭大小上限，默认 10。',
  'settingsBuildLimits.cacheUnusedDaysLabel':
    '清理超过多少天未使用的缓存（天）',
  'settingsBuildLimits.cacheUnusedDaysHelp':
    '无论当前缓存占用多大都会执行。最小 1，最大 365，默认 7。',

  // Request timeouts
  'settingsTimeouts.pageTitle': '请求超时',
  'settingsTimeouts.loadingLabel': '正在加载请求超时设置',
  'settingsTimeouts.savedToast': '请求超时设置已保存，将在下一次请求时生效',
  'settingsTimeouts.group.defaultsTitle': '默认超时',
  'settingsTimeouts.hardCeilingLabel': '全局硬上限（秒）',
  'settingsTimeouts.hardCeilingHelp':
    '任何服务/环境覆写以及下方的默认值均不能超过此值，但仅在确实配置了超时时才会生效。最小 5，最大 86400（24 小时），默认 600（10 分钟）。',
  'settingsTimeouts.hardCeilingError': '必须在 5 到 86400 秒之间',
  'settingsTimeouts.httpLabel': '常规 HTTP（秒）',
  'settingsTimeouts.httpHelp': '非流式请求。0 表示不限超时（默认）。',
  'settingsTimeouts.sseLabel': 'SSE 空闲超时（秒）',
  'settingsTimeouts.sseHelp':
    'Server-Sent Events 事件流。0 表示不限超时（默认）。',
  'settingsTimeouts.wsLabel': 'WebSocket 空闲超时（秒）',
  'settingsTimeouts.wsHelp': 'WebSocket 长连接。0 表示不限超时（默认）。',
  'settingsTimeouts.zeroOrGreaterNoTimeoutError':
    '必须大于或等于 0（不限超时）',
  'settingsTimeouts.group.connectionTitle': '连接数限制',
  'settingsTimeouts.maxConnLabel': '最大并发连接数',
  'settingsTimeouts.maxConnHelp':
    '0 表示不限制（默认）。超出上限的请求会直接返回 503，而不会排队。',
  'settingsTimeouts.zeroOrGreaterUnlimitedError': '必须大于或等于 0（不限制）',
  'settingsTimeouts.ceilings.title': '服务覆写上限',
  'settingsTimeouts.ceilings.description':
    '限制各个服务与环境可自行配置的资源和超时覆写范围',
  'settingsTimeouts.ceilings.introPart1': '上方两项为',
  'settingsTimeouts.ceilings.introEmphasis': '默认值',
  'settingsTimeouts.ceilings.introPart2':
    '——任何可编辑服务或环境部署配置的人员都可以覆写它们，甚至将其设为无限制。此处的上限用于约束这类覆写。三项默认均关闭，设置之前不会产生任何变更；拥有“设置写入”权限的用户不受这些上限限制。超出上限的覆写会被明确拒绝并说明原因，绝不会静默裁剪。',
  'settingsTimeouts.ceilings.introStrong':
    '仅在保存配置时校验，不会追溯影响现有服务。',
  'settingsTimeouts.ceilings.introPart3':
    ' 在此设置上限不会改动已超出该值的运行中服务，它们会保持原有配置直到下次被编辑。另请注意，内存上限按单容器计算，因此多副本服务的总内存仍可能超过该上限。',
  'settingsTimeouts.ceilings.maxMemoryLabel': '最大内存限制（MB）',
  'settingsTimeouts.ceilings.maxMemoryHelp':
    '0 表示无上限（默认）。设置后，服务既不能申请超过此值的内存，也不能将内存限制设为无限制。',
  'settingsTimeouts.ceilings.maxConnHelp':
    '0 表示无上限（默认）。用于约束单个服务对上方连接数限制的覆写值。',
  'settingsTimeouts.ceilings.zeroOrGreaterNoCeilingError':
    '必须大于或等于 0（无上限）',
  'settingsTimeouts.ceilings.allowUnlimitedLabel': '允许服务关闭超时',
  'settingsTimeouts.ceilings.allowUnlimitedHelp':
    '默认开启。关闭后将禁止服务把请求、SSE 或 WebSocket 超时设为 0（设为 0 会完全绕过上方的全局硬上限）。服务设置的具体正数超时值本身就会受该硬上限约束。',

  // Service health checks
  'settingsHealthchecks.pageTitle': '服务健康检查',
  'settingsHealthchecks.loadingLabel': '正在加载健康检查默认值',
  'settingsHealthchecks.applyOnRecreate': '健康检查更改将在容器重建后生效。',
  'settingsHealthchecks.field.interval_secs': '检查间隔',
  'settingsHealthchecks.field.start_interval_secs': '启动期间隔',
  'settingsHealthchecks.field.start_period_secs': '启动宽限期',
  'settingsHealthchecks.field.timeout_secs': '超时时间',
  'settingsHealthchecks.field.retries': '重试次数',
  'settingsHealthchecks.fieldWithSeconds': '{{label}}（秒）',
  'settingsHealthchecks.source.service': '当前服务',
  'settingsHealthchecks.source.instance_default': '实例默认',
  'settingsHealthchecks.source.builtin': '内置默认',
  'settingsHealthchecks.validation.wholeNumber': '{{label}}必须为整数',
  'settingsHealthchecks.validation.rangeSeconds':
    '{{label}}必须在 {{min}} 到 {{max}} 秒之间',
  'settingsHealthchecks.validation.rangeCount':
    '{{label}}必须在 {{min}} 到 {{max}} 之间',
  'settingsHealthchecks.validation.timeoutShorterThanInterval':
    '超时时间（{{timeout}} 秒）必须小于检查间隔（{{interval}} 秒）',
  'settingsHealthchecks.validation.firstCheckTooLate':
    '首次检查将在第 {{firstCheck}} 秒开始，且可能耗时 {{timeout}} 秒，这会超出 Web.Casa 等待新容器就绪的 {{wait}} 秒时限；首次检查最晚必须在第 {{lastStart}} 秒前启动',
  'settingsHealthchecks.validation.startPeriodGap':
    '启动宽限期（{{startPeriod}} 秒）、宽限期内最后一次检查（最晚在宽限期结束后 {{startInterval}} 秒启动并耗时 {{timeout}} 秒）以及一个检查间隔（{{interval}} 秒）之和，必须为下一次耗时 {{timeout}} 秒的检查留出在 Web.Casa {{wait}} 秒就绪等待期内完成的时间（不晚于第 {{lastStart}} 秒启动），或者启动宽限期本身应覆盖至此时限',
  'settingsHealthchecks.applyNow.title': '立即重建 {{serviceName}}？',
  'settingsHealthchecks.applyNow.description':
    '{{serviceName}} 将短暂重启并使用新的健康检查配置重建容器，数据卷与其余配置保持不变。',
  'settingsHealthchecks.applyNow.confirmLabel': '重建容器',
  'settingsHealthchecks.form.ariaLabel': '健康检查覆写',
  'settingsHealthchecks.form.inputTitle':
    '留空则使用{{inheritedFrom}}。范围：{{min}}–{{max}}{{unit}}',
  'settingsHealthchecks.form.emptyHint': '字段留空将使用{{inheritedFrom}}。',
  'settingsHealthchecks.form.discard': '放弃更改',
  'settingsHealthchecks.form.clearOverrides': '清除覆写',
  'settingsHealthchecks.form.saveErrorTitle': '健康检查设置未能保存',
  'settingsHealthchecks.page.savedToastTitle': '健康检查默认值已保存',
  'settingsHealthchecks.page.saveErrorTitle': '无法保存健康检查默认值',
  'settingsHealthchecks.page.saveErrorFallback': '默认值未被修改。',
  'settingsHealthchecks.page.refreshErrorTitle': '无法刷新健康检查默认值',
  'settingsHealthchecks.page.refreshErrorFallback':
    '当前显示的是上次加载的默认值。',
  'settingsHealthchecks.page.groupTitle': '实例默认值',
  'settingsHealthchecks.page.groupDesc':
    '所有托管数据库与存储服务默认使用以下配置，除非单个服务自行覆写。',
  'settingsHealthchecks.page.inheritedFrom': '各引擎的内置默认值',
  'settingsHealthchecks.page.enginesHeading': '各引擎实际生效值',
  'settingsHealthchecks.table.engineCol': '引擎',
  'settingsHealthchecks.table.compactSummary':
    '超时 {{timeout}}，启动宽限期 {{startPeriod}}',
  'settingsHealthchecks.table.perMinute': '（{{count}} 次/分钟）',
} as const satisfies Record<keyof typeof enSettingsSecurity, string>
