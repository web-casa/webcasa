// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enProjectSecurity } from '../en/projectSecurity'

export const zhCNProjectSecurity = {
  // Pre-existing projectShield.* keys (shared with @/lib/shield)
  'projectShield.mode.off.label': '关闭',
  'projectShield.mode.off.description':
    'Shield 不执行任何处理，所有请求直接放行。',
  'projectShield.mode.log.label': '仅记录',
  'projectShield.mode.log.description':
    '仅记录判定结果，不拦截也不发起质询。默认模式。',
  'projectShield.mode.selective.label': '选择性拦截',
  'projectShield.mode.selective.description':
    '判定为拦截的请求返回 403，判定为质询的请求发起验证，其余请求正常放行。',
  'projectShield.mode.attack.label': '抗攻击模式',
  'projectShield.mode.attack.description':
    '在选择性拦截基础上，对其他所有访客也发起验证质询。',
  'projectShield.exempt.tooMany': '最多允许配置 {{max}} 条豁免路径。',
  'projectShield.exempt.mustStartSlash': '“{{path}}” 必须以 “/” 开头。',
  'projectShield.exempt.trailingWildcardOnly':
    '“{{path}}” 仅允许以 “/*” 结尾，不支持其他通配符。',
  'projectShield.window.1h': '最近 1 小时',
  'projectShield.window.24h': '最近 24 小时',
  'projectShield.window.7d': '最近 7 天',
  'projectShield.eventKind.verdict': '判定',
  'projectShield.eventKind.challengeIssued': '已发起质询',
  'projectShield.eventKind.challengeSolved': '质询通过',
  'projectShield.eventKind.challengeFailed': '质询失败',

  // Shield would-have counts
  'projectShield.counts.heading': '最近 24 小时',
  'projectShield.counts.description':
    '在选择性拦截模式下会被拦截或发起质询的请求数量。打开具体环境可查看每条请求及其原因。',
  'projectShield.counts.resource': '环境',
  'projectShield.counts.loadingAria': '正在加载 Shield 统计数据',
  'projectShield.counts.noEnvironments': '此服务尚未创建任何环境。',
  'projectShield.counts.colEnvironment': '环境',
  'projectShield.counts.colMode': '模式',
  'projectShield.counts.colWouldBlock': '预计拦截',
  'projectShield.counts.colWouldChallenge': '预计质询',
  'projectShield.counts.modeInherited': '{{mode}}（继承）',
  'projectShield.counts.unavailable': '统计不可用',

  // Shield entries panel
  'projectShield.entries.verdict.allow.label': '放行',
  'projectShield.entries.verdict.allow.description':
    '无论匹配到其他何种规则，均始终放行。',
  'projectShield.entries.verdict.allow.badge': '放行',
  'projectShield.entries.verdict.log.label': '仅记录',
  'projectShield.entries.verdict.log.description':
    '仅记录日志，不采取处置动作。',
  'projectShield.entries.verdict.log.badge': '仅记录',
  'projectShield.entries.verdict.challenge.label': '质询',
  'projectShield.entries.verdict.challenge.description':
    '在选择性拦截和抗攻击模式下发起质询验证。',
  'projectShield.entries.verdict.challenge.badge': '质询',
  'projectShield.entries.verdict.block.label': '拦截',
  'projectShield.entries.verdict.block.description':
    '在选择性拦截和抗攻击模式下直接返回 403 拒绝访问。',
  'projectShield.entries.verdict.block.badge': '拦截',
  'projectShield.entries.validation.valueMax': '最多输入 128 个字符。',
  'projectShield.entries.validation.noteMax': '最多输入 500 个字符。',
  'projectShield.entries.validation.networkRequired':
    '请输入 IP 地址或 CIDR 网段。',
  'projectShield.entries.validation.ja4Required': '请输入 JA4 指纹。',
  'projectShield.entries.validation.futureExpiry':
    '请选择一个未来的时间，或留空表示永不过期。',
  'projectShield.entries.scope.platform.reach': '此平台上的所有服务',
  'projectShield.entries.scope.platform.empty':
    '可对探测您服务的网段发起质询，或针对攻击所有服务的机器人 TLS 指纹采取处置。每个服务也可单独添加自己的条目。',
  'projectShield.entries.scope.project.reach': '此服务的所有环境',
  'projectShield.entries.scope.project.empty':
    '可对公开列表中未收录的地址发起质询，或针对机器人或受信任客户端的 TLS 指纹采取处置。',
  'projectShield.entries.introPrefix':
    '对 IP 地址和网段发起质询或仅记录日志，对 JA4 指纹执行放行、拦截或质询。条目通常在数秒内生效于{{reach}}，并在选择性拦截和抗攻击模式下起作用。如需在所有模式下放行或拦截某个地址，请使用',
  'projectShield.entries.introSuffix': '。',
  'projectShield.entries.ipAccessLink': 'IP 访问控制',
  'projectShield.entries.addButton': '添加条目',
  'projectShield.entries.resource': 'Shield 条目',
  'projectShield.entries.loadingAria': '正在加载 Shield 条目',
  'projectShield.entries.emptyTitle': '暂无手动条目',
  'projectShield.entries.colMatches': '匹配条件',
  'projectShield.entries.colVerdict': '判定动作',
  'projectShield.entries.colNote': '备注',
  'projectShield.entries.colExpires': '过期时间',
  'projectShield.entries.colActions': '操作',
  'projectShield.entries.kindJa4': 'JA4 指纹',
  'projectShield.entries.kindNetwork': '地址网段',
  'projectShield.entries.addressModeWarning':
    '仅在选择性拦截和抗攻击模式下生效；使用 IP 访问控制可在所有模式下生效。',
  'projectShield.entries.expiresNever': '永不过期',
  'projectShield.entries.editAria': '编辑 {{label}}',
  'projectShield.entries.deleteAria': '删除 {{label}}',
  'projectShield.entries.fallbackLabel': '条目 {{id}}',
  'projectShield.entries.dialog.addTitle': '添加 Shield 条目',
  'projectShield.entries.dialog.editTitle': '编辑 Shield 条目',
  'projectShield.entries.dialog.editDescription':
    '修改判定动作、备注或过期时间。条目的匹配目标保持不变。',
  'projectShield.entries.dialog.addDescription':
    '该条目通常在数秒内生效于{{reach}}。',
  'projectShield.entries.dialog.matchLabel': '匹配类型',
  'projectShield.entries.dialog.fingerprintLabel': '指纹',
  'projectShield.entries.dialog.addressLabel': '地址或 CIDR',
  'projectShield.entries.dialog.verdictLabel': '判定动作',
  'projectShield.entries.dialog.addressHintPrefix':
    '如需在所有模式下放行或拦截某个地址，请使用',
  'projectShield.entries.dialog.addressHintSuffix': '。',
  'projectShield.entries.dialog.noteLabel': '备注（可选）',
  'projectShield.entries.dialog.notePlaceholder': '说明添加此条目的原因',
  'projectShield.entries.dialog.expiresLabel': '过期时间（可选）',
  'projectShield.entries.dialog.saveButton': '保存条目',
  'projectShield.entries.toast.addFailed': '添加 Shield 条目失败',
  'projectShield.entries.toast.added': 'Shield 条目已添加',
  'projectShield.entries.toast.updateFailed': '更新 Shield 条目失败',
  'projectShield.entries.toast.updated': 'Shield 条目已更新',
  'projectShield.entries.toast.deleteFailed': '删除 Shield 条目失败',
  'projectShield.entries.toast.deleted': 'Shield 条目已删除',
  'projectShield.entries.delete.resourceType': 'Shield 条目',
  'projectShield.entries.delete.consequences':
    '原本匹配此条目的请求将重新仅由规则列表进行判定。',

  // Project domains
  'projectDomains.title': '域名',
  'projectDomains.addDomain': '添加域名',
  'projectDomains.editDomain': '编辑域名',
  'projectDomains.configureDelivery': '配置域名交付',
  'projectDomains.actionsAria': '{{domain}} 的操作',
  'projectDomains.emptyTitle': '尚未配置域名',
  'projectDomains.emptyDescription': '添加一个域名即可开始使用。',
  'projectDomains.dnsCdnTitle': 'DNS 与 CDN 设置',
  'projectDomains.dnsCdnDescription':
    '可选配置 DNS 记录，并通过 Cloudflare 或 bunny.net 分发流量。',
  'projectDomains.toast.deleteFailed': '删除自定义域名失败',
  'projectDomains.toast.deleted': '域名已删除',
  'projectDomains.toast.addFailed': '添加域名失败',
  'projectDomains.toast.added': '域名已添加',
  'projectDomains.toast.updateFailed': '更新域名失败',
  'projectDomains.toast.updated': '域名已更新',
  'projectDomains.delete.resourceType': '自定义域名',
  'projectDomains.delete.consequences':
    '访问此域名的请求将不再路由到 {{slug}}，且关联的交付绑定与重定向配置也会一并移除。',
  'projectDomains.validation.domainRequired': '请选择或填写域名',
  'projectDomains.validation.environmentRequired': '请选择环境',
  'projectDomains.form.domainLabel': '域名',
  'projectDomains.form.domainPlaceholder': '选择域名',
  'projectDomains.form.subdomainPlaceholder': '输入子域名前缀（例如 app1）',
  'projectDomains.form.environmentLabel': '环境',
  'projectDomains.form.environmentPlaceholder': '选择环境',
  'projectDomains.form.composeServiceLabel': 'Compose 服务',
  'projectDomains.form.allServices': '所有服务',
  'projectDomains.form.composeServiceHelp':
    '将此域名路由到指定的 Docker Compose 服务',
  'projectDomains.form.redirectToLabel': '重定向目标（可选）',
  'projectDomains.form.clear': '清除',
  'projectDomains.form.noRedirectPlaceholder': '不重定向',
  'projectDomains.form.redirectHelp':
    '访客请求的路径与参数会原样保留：例如访问当前域名的 /pricing?plan=pro 将跳转到目标域名的 /pricing?plan=pro。',
  'projectDomains.form.statusCodeLabel': '重定向状态码',
  'projectDomains.form.statusCodePlaceholder': '选择状态码',
  'projectDomains.form.status301': '301 - 永久重定向',
  'projectDomains.form.status302': '302 - 临时重定向',
  'projectDomains.form.updating': '更新中...',
  'projectDomains.form.adding': '添加中...',
  'projectDomains.form.update': '更新',
  'projectDomains.notes.redirectsTo': '重定向至 {{target}}',
  'projectDomains.notes.redirectsToWithCode':
    '重定向至 {{target}}（{{statusCode}}）',
  'projectDomains.notes.serves': '指向服务 {{service}}',
  'projectDomains.reserved.console':
    '这是 Web.Casa 控制台域名。将其路由到业务服务会导致控制台无法访问。',
  'projectDomains.reserved.preview':
    '这是 Web.Casa 用于生成部署预览 URL 的预览域名，不能分配给单个服务。',

  // Project access settings
  'projectAccess.title': '访问权限',
  'projectAccess.description': '控制哪些团队可以访问此服务。',
  'projectAccess.grantAccess': '授予权限',
  'projectAccess.teamFallback': '团队 {{id}}',
  'projectAccess.allTeamsHaveAccess': '当前列表中的所有团队均已拥有访问权限。',
  'projectAccess.status.restrictedTitle': '仅限以下团队访问',
  'projectAccess.status.openTitle': '对所有人开放',
  'projectAccess.status.restrictedDescription':
    '仅以下团队的成员以及实例管理员可以查看或打开此服务。撤销最后一条授权后，服务将重新恢复开放。',
  'projectAccess.status.openDescription':
    '任何拥有对应实例权限的用户都可以查看和打开此服务。为团队授予权限后，该服务将变为受限访问。',
  'projectAccess.card.title': '拥有权限的团队',
  'projectAccess.card.descriptionPrefix':
    '成员在此处的实际权限取其团队内角色与该团队在此服务上角色中较窄的一方。',
  'projectAccess.teamsError.title': '无法加载团队列表',
  'projectAccess.teamsError.description':
    '团队名称暂不可用时，现有授权将以团队 ID 显示。请重试以便向其他团队授予权限。',
  'projectAccess.teamsError.retry': '重试加载团队',
  'projectAccess.refreshError.title': '无法刷新访问授权',
  'projectAccess.refreshError.description': '当前显示的是上次加载的授权记录。',
  'projectAccess.loadError.title': '无法加载访问授权',
  'projectAccess.loadError.fallback': '访问权限接口未响应。',
  'projectAccess.noTeams.title': '创建团队以限制访问',
  'projectAccess.noTeams.requirement': '尚未创建任何团队。',
  'projectAccess.noTeams.example': '将此服务的访问权限授予您的运维团队。',
  'projectAccess.noTeams.settingsLabel': '前往团队管理',
  'projectAccess.empty.title': '暂无团队限制',
  'projectAccess.empty.description':
    '为团队授予权限即可将此服务限制为仅对该团队成员可见。',
  'projectAccess.table.ariaLabel': '拥有服务访问权限的团队',
  'projectAccess.table.colTeam': '团队',
  'projectAccess.table.colRole': '在此服务上的角色',
  'projectAccess.table.colActions': '操作',
  'projectAccess.table.revokeAria': '撤销 {{team}} 的访问权限',
  'projectAccess.dialog.title': '授予团队访问权限',
  'projectAccess.dialog.descAdditional': '为此服务添加另一个团队。',
  'projectAccess.dialog.descFirst':
    '这是第一条授权——保存后此服务将仅限此处列出的团队访问。',
  'projectAccess.dialog.teamPlaceholder': '选择一个团队',
  'projectAccess.dialog.noAvailableTeams': '所有团队均已拥有此服务的访问权限。',
  'projectAccess.dialog.granting': '授权中…',
  'projectAccess.revoke.verb': '撤销',
  'projectAccess.revoke.confirmLabel': '撤销权限',
  'projectAccess.revoke.resourceType': '团队访问权限',
  'projectAccess.revoke.consequences':
    '除非其他团队也授予了访问权限，否则该团队成员将立即失去此服务的访问权限。',
  'projectAccess.revoke.consequencesLast':
    '除非其他团队也授予了访问权限，否则该团队成员将立即失去此服务的访问权限。这是最后一条授权——撤销后此服务将重新对所有人开放。',
  'projectAccess.toast.granted': '已授予团队访问权限',
  'projectAccess.toast.grantFailed': '授予访问权限失败',
  'projectAccess.toast.revoked': '已撤销团队访问权限',
  'projectAccess.toast.revokeFailed': '撤销访问权限失败',

  // Project security settings
  'projectSecurity.toast.updateSecurityFailed': '更新安全配置失败',
  'projectSecurity.toast.updateSettingsFailed': '更新服务设置失败',
  'projectSecurity.toast.updatingSettings': '正在更新服务设置...',
  'projectSecurity.toast.settingsUpdated': '服务设置已更新',
  'projectSecurity.toast.updatingSecurity': '正在更新安全配置...',
  'projectSecurity.toast.securityUpdated': '安全配置已更新',
  'projectSecurity.shield.title': 'Shield 防护',
  'projectSecurity.shield.description':
    '设置此服务如何响应 Shield 的判定结果。除非单独覆写，否则各环境将沿用此模式。',
  'projectSecurity.shield.modeAria': 'Shield 模式',
  'projectSecurity.shieldEntries.title': 'Shield 条目',
  'projectSecurity.shieldEntries.description':
    '在所有环境中对指定地址发起质询或针对 TLS 指纹采取处置',
  'projectSecurity.ai.title': 'AI 辅助',
  'projectSecurity.ai.description': '为此服务配置 AI 摘要与智能辅助功能',
  'projectSecurity.ai.alertSummariesLabel': 'AI 告警摘要',
  'projectSecurity.ai.alertSummariesHelp':
    '为指标告警通知附加通俗易懂的 AI 摘要说明。',
  'projectSecurity.ai.apiTrafficSummaryLabel': 'AI API 流量摘要',
  'projectSecurity.ai.apiTrafficSummaryHelp':
    '将 API 流量标签页中的路由、调用方与错误率汇总为简洁的结论、关键发现与异常提示。',
  'projectSecurity.vuln.title': '漏洞扫描',
  'projectSecurity.vuln.description':
    '在每次部署后及每日自动扫描已部署镜像中的已知安全漏洞',
  'projectSecurity.vuln.enableLabel': '启用漏洞扫描',
  'projectSecurity.vuln.enableHelp':
    '在每次部署后及每日一次扫描此服务已部署的 Docker 镜像中的已知 CVE 漏洞，并按严重程度分类。默认关闭。',
  'projectSecurity.headers.title': '安全响应头',
  'projectSecurity.headers.description':
    '配置可覆写全局设置的单服务 HTTP 安全响应头',
  'projectSecurity.headers.enableLabel': '启用安全响应头',
  'projectSecurity.headers.enableHelp': '为 HTTP 响应附加安全响应头',
  'projectSecurity.headers.presetLabel': '安全预设',
  'projectSecurity.headers.presetInherit': '继承全局设置',
  'projectSecurity.headers.presetStrict': '严格 - 最高安全性',
  'projectSecurity.headers.presetModerate': '适中 - 均衡安全',
  'projectSecurity.headers.presetPermissive': '宽松 - 便于开发调试',
  'projectSecurity.headers.presetCustom': '自定义 - 手动配置',
  'projectSecurity.headers.presetHelp': '选择一个预设方案或继承全局设置',
  'projectSecurity.headers.cspLabel': 'Content-Security-Policy',
  'projectSecurity.headers.cspPlaceholder': '继承全局设置或输入自定义 CSP 策略',
  'projectSecurity.rateLimit.title': '请求限流',
  'projectSecurity.rateLimit.description':
    '配置可覆写全局设置的单服务请求频率限制',
  'projectSecurity.rateLimit.enableLabel': '启用请求限流',
  'projectSecurity.rateLimit.enableHelp': '按 IP 地址限制请求频率',
  'projectSecurity.rateLimit.maxPerMinuteLabel': '每分钟最大请求数',
  'projectSecurity.rateLimit.maxPerMinuteHelp': '覆写全局每分钟请求速率上限',
  'projectSecurity.rateLimit.maxPerHourLabel': '每小时最大请求数',
  'projectSecurity.rateLimit.maxPerHourHelp': '覆写全局每小时请求速率上限',
  'projectSecurity.rateLimit.whitelistLabel': '白名单 IP（仅当前服务）',
  'projectSecurity.rateLimit.whitelistHelp':
    '针对此服务额外免受限流约束的 IP 地址',
  'projectSecurity.rateLimit.ipPlaceholder': '192.168.1.1 或 10.0.0.0/24',
  'projectSecurity.rateLimit.removeAllowlistAria': '从允许列表中移除',
  'projectSecurity.rateLimit.addWhitelist': '添加白名单 IP',
  'projectSecurity.rateLimit.blacklistLabel': '黑名单 IP（仅当前服务）',
  'projectSecurity.rateLimit.blacklistHelp': '针对此服务额外拦截的 IP 地址',
  'projectSecurity.rateLimit.removeBlocklistAria': '从封禁列表中移除',
  'projectSecurity.rateLimit.addBlacklist': '添加黑名单 IP',

  // Project & environment IP access
  'projectIpAccess.title.project': 'IP 访问控制',
  'projectIpAccess.title.environment': '此环境的 IP 访问控制',
  'projectIpAccess.description.project':
    '为此项目的所有环境设置仅允许或拦截特定的 IP 地址与网段。',
  'projectIpAccess.description.environment':
    '限制哪些客户端地址可以访问此环境。会覆写项目级列表。',
  'projectIpAccess.validation.emptyCidr': '请输入 IP 地址或 CIDR 网段',
  'projectIpAccess.validation.singleSlash':
    '地址与前缀长度之间只能包含一个 “/”',
  'projectIpAccess.validation.invalidAddress':
    '“{{address}}” 不是有效的 IPv4 或 IPv6 地址',
  'projectIpAccess.validation.prefixNumber': '前缀长度必须为数字',
  'projectIpAccess.validation.prefixMax':
    '{{family}} 的前缀长度不能超过 {{max}}',
  'projectIpAccess.validation.maxEntries': '最多允许配置 {{max}} 条规则',
  'projectIpAccess.validation.allowNeedsOne':
    '仅允许模式至少需要一条规则，否则任何人都无法访问该项目',
  'projectIpAccess.validation.maxDescription': '最多输入 {{max}} 个字符',
  'projectIpAccess.validation.duplicate': '{{cidr}} 重复出现',
  'projectIpAccess.validation.invalidList': '列表中存在无效条目',
  'projectIpAccess.mode.inherit.label': '沿用项目列表',
  'projectIpAccess.mode.inherit.hint':
    '使用项目级 IP 列表。选择“关闭”可使此环境豁免项目列表限制。',
  'projectIpAccess.mode.disabled.label': '关闭',
  'projectIpAccess.mode.disabled.hint': '任何人均可访问。默认模式。',
  'projectIpAccess.mode.allow.label': '仅允许列表中的地址',
  'projectIpAccess.mode.allow.hint':
    '其余所有请求均返回 403，适用于私有或内部应用。',
  'projectIpAccess.mode.deny.label': '拦截列表中的地址',
  'projectIpAccess.mode.deny.hint': '列表中的地址返回 403，其余正常放行。',
  'projectIpAccess.summary.allowOne': '仅允许 {{count}} 个网段访问',
  'projectIpAccess.summary.allowOther': '仅允许 {{count}} 个网段访问',
  'projectIpAccess.summary.denyOne': '已拦截 {{count}} 个网段',
  'projectIpAccess.summary.denyOther': '已拦截 {{count}} 个网段',
  'projectIpAccess.summary.disabled': '对所有人开放',
  'projectIpAccess.loadError.title': '无法加载 IP 访问列表',
  'projectIpAccess.loadError.fallback': 'IP 访问列表加载失败。',
  'projectIpAccess.trustedProxiesLink': '配置受信任代理',
  'projectIpAccess.trustedProxiesSuffix':
    '（当 Web.Casa 部署在负载均衡器之后时）。',
  'projectIpAccess.badge.followsProject': '沿用项目列表',
  'projectIpAccess.noOwnListHint':
    '暂无环境独立列表。在下方选择模式即可为此环境覆写项目列表；选择“关闭”可豁免项目列表。',
  'projectIpAccess.changedElsewhere.title': '已保存的列表发生了变更',
  'projectIpAccess.changedElsewhere.descriptionProject':
    '在您编辑期间，其他人（或 CLI）为此项目保存了不同的列表。您的草稿已保留；直接保存将覆盖新列表，点击“放弃更改”可加载最新列表。',
  'projectIpAccess.changedElsewhere.descriptionEnvironment':
    '在您编辑期间，其他人（或 CLI）为此环境保存了不同的列表。您的草稿已保留；直接保存将覆盖新列表，点击“放弃更改”可加载最新列表。',
  'projectIpAccess.monitor.blockTitle': '此列表正在拦截可用性监控',
  'projectIpAccess.monitor.overflowOne':
    '列表已满。请先移除 {{count}} 条规则以腾出空间放行监控。',
  'projectIpAccess.monitor.overflowOther':
    '列表已满。请先移除 {{count}} 条规则以腾出空间放行监控。',
  'projectIpAccess.monitor.saveOrDiscardFirst': '请先保存或放弃当前更改',
  'projectIpAccess.monitor.addTitle': '添加 {{cidrs}}，备注为“{{description}}”',
  'projectIpAccess.monitor.allowButton': '放行监控',
  'projectIpAccess.monitor.projectListLink': '查看项目列表',
  'projectIpAccess.monitor.nothingBlocks': '当前没有规则拦截可用性监控',
  'projectIpAccess.monitor.toastAllowed':
    '已放行监控，下次巡检将正常访问应用。',
  'projectIpAccess.monitor.toastFailed': '无法将监控地址添加到 IP 访问列表',
  'projectIpAccess.monitor.noticeEnvironmentList':
    '此环境现在已有独立的 IP 访问列表，并由该列表决定监控访问。放行监控前请先检查该列表。',
  'projectIpAccess.monitor.noticeAlreadyAllowed': 'IP 访问列表已放行监控。',
  'projectIpAccess.monitor.noticeChanged':
    '自此提示显示以来，IP 访问列表已发生变更。放行监控前请先重新核对。',
  'projectIpAccess.monitor.noticeFull':
    '列表最多支持 {{max}} 条规则。请先移除 {{removeCount}} 条以腾出空间放行监控。',
  'projectIpAccess.modeAria': 'IP 访问模式',
  'projectIpAccess.entries.heading': '地址与网段',
  'projectIpAccess.entries.myCurrentAddress': '我当前的地址',
  'projectIpAccess.entries.addMyIp': '添加我的 IP（{{ip}}）',
  'projectIpAccess.entries.presetsNoRoomTitle':
    '剩余空间不足：Tailscale 网段还需 {{needed}} 个位置，而列表最多允许 {{max}} 条。',
  'projectIpAccess.entries.addTailscale': '添加 Tailscale 网段',
  'projectIpAccess.entries.addRange': '添加网段',
  'projectIpAccess.entries.emptyAllow':
    '仅允许模式至少需要一条规则，例如 203.0.113.0/24 或 IPv6 网段 2001:db8::/32。可点击“添加 Tailscale 网段”快速放行您的 Tailnet。',
  'projectIpAccess.entries.emptyDeny':
    '暂无地址。请输入单个地址（203.0.113.9）或网段（203.0.113.0/24、2001:db8::/32）。',
  'projectIpAccess.entries.cidrAria': '第 {{index}} 条地址或网段',
  'projectIpAccess.entries.noteAria': '第 {{index}} 条网段备注',
  'projectIpAccess.entries.notePlaceholder': '备注（可选）',
  'projectIpAccess.entries.removeAria': '移除第 {{index}} 条网段',
  'projectIpAccess.yourAddress.title': '您的地址：{{ip}}',
  'projectIpAccess.yourAddress.descriptionProject':
    '这是控制台当前识别到的您的来源地址。只有当访问控制台与此项目经过相同的网络路径时，项目才会看到相同地址；正式依赖列表前建议先在下方测试地址。若保存会锁定当前地址，系统将弹窗向您确认。',
  'projectIpAccess.yourAddress.descriptionEnvironment':
    '这是控制台当前识别到的您的来源地址。只有当访问控制台与此环境经过相同的网络路径时，环境才会看到相同地址；正式依赖列表前建议先在下方测试地址。若保存会锁定当前地址，系统将弹窗向您确认。',
  'projectIpAccess.probe.label': '测试地址',
  'projectIpAccess.probe.checking': '检测中…',
  'projectIpAccess.probe.check': '检测',
  'projectIpAccess.probe.fixDraftPrefix': '测试地址前请先修正列表：{{message}}',
  'projectIpAccess.probe.allowed': '已放行',
  'projectIpAccess.probe.blocked': '已拦截',
  'projectIpAccess.probe.failed': '无法评估该地址',
  'projectIpAccess.actions.saving': '保存中…',
  'projectIpAccess.actions.save': '保存 IP 访问列表',
  'projectIpAccess.actions.useProjectList': '改用项目列表',
  'projectIpAccess.actions.removeList': '移除列表',
  'projectIpAccess.actions.discard': '放弃更改',
  'projectIpAccess.toast.savedNotEnforced': 'IP 访问列表已保存（未启用拦截）',
  'projectIpAccess.toast.saved': 'IP 访问列表已保存',
  'projectIpAccess.toast.saveFailed': '保存 IP 访问列表失败',
  'projectIpAccess.toast.removedEnvironment':
    '环境列表已移除，现已恢复沿用项目列表',
  'projectIpAccess.toast.removedProject': 'IP 访问列表已移除，项目已重新开放',
  'projectIpAccess.toast.removeFailed': '移除 IP 访问列表失败',
  'projectIpAccess.lockout.title': '此操作会将您自己锁定在外',
  'projectIpAccess.lockout.fallbackDetail': '此更改会将您自己锁定在外。',
  'projectIpAccess.lockout.keepEditing': '继续编辑',
  'projectIpAccess.lockout.saveAnyway': '仍然保存',
  'projectIpAccess.remove.verb': '移除',
  'projectIpAccess.remove.resourceTypeProject': '项目 IP 访问列表',
  'projectIpAccess.remove.resourceTypeEnvironment': '环境 IP 访问列表',
  'projectIpAccess.remove.consequencesProject':
    '此项目下的所有环境都将重新向全部地址开放。',
  'projectIpAccess.remove.consequencesEnvironment':
    '此环境将重新沿用项目级 IP 访问列表。',

  // Container security
  'containerSecurity.title': '容器安全',
  'containerSecurity.description':
    '此服务的部署容器可额外恢复的 Linux 能力（Capabilities）；不影响 Compose 服务与微虚拟机。未选中的能力保持全部剥离，自下次部署起生效。',
  'containerSecurity.tryAgain': '请重试。',
  'containerSecurity.toast.allowed': '已允许 {{capability}}。重新部署后生效。',
  'containerSecurity.toast.removed':
    '已移除 {{capability}}。重新部署后恢复完整加固。',
  'containerSecurity.toast.saveFailed': '无法保存容器安全设置',
  'containerSecurity.loadErrorTitle': '无法加载容器安全设置',
  'containerSecurity.alwaysEnforced': '始终强制执行',
  'containerSecurity.confirm.title': '允许 {{capability}}？',
  'containerSecurity.confirm.tradeOffPrefix': '安全权衡：',
  'containerSecurity.confirm.hardeningHintPrefix':
    '若希望保持完整加固，可从镜像中移除文件能力（',
  'containerSecurity.confirm.hardeningHintSuffix':
    '），并改为监听 1024 以上的端口。',
  'containerSecurity.confirm.acknowledge':
    '我理解这会降低此服务的容器安全加固级别。',
  'containerSecurity.confirm.error': '无法允许 {{capability}}：{{detail}}',
  'containerSecurity.confirm.keepDropped': '保持剥离',
  'containerSecurity.confirm.saving': '保存中…',
  'containerSecurity.confirm.allowButton': '允许 {{capability}}',

  // Compose security
  'composeSecurity.title': '高级安全设置',
  'composeSecurity.description':
    '面向运行受信任 Docker Compose 编排栈的资深管理员。仅在充分理解所放开访问权限的前提下禁用单项检查。',
  'composeSecurity.disabledBadge': '已禁用 {{count}} 项',
  'composeSecurity.legacyWarning':
    '此服务仍包含旧版“禁用沙箱”设置，它们已不再对新部署生效。重新部署前，请在此逐项核对并确认所需的例外项。',
  'composeSecurity.intro':
    '所有安全检查默认开启。例外项将在此服务下次部署时生效，可能会暴露宿主机或其他服务。Docker 配置合法性校验以及对 Web.Casa 生成文件的保护始终强制执行；普通命名卷无需例外。这些设置取代了此前的单服务“禁用沙箱”选项，请在下次部署前在此配置所需例外。',
  'composeSecurity.loadError': '无法加载 Compose 安全设置。',
  'composeSecurity.adminOnlyNote': '只有实例管理员可以修改这些设置。',
  'composeSecurity.legacyAcknowledgeLabel':
    '我已核对此服务在下次部署中所需的安全例外项。',
  'composeSecurity.completeLegacyMigration': '完成旧版配置迁移',
  'composeSecurity.searchAria': '搜索 Compose 安全检查项',
  'composeSecurity.searchPlaceholder': '搜索安全检查项…',
  'composeSecurity.statusFilterAria': '按状态筛选 Compose 安全检查项',
  'composeSecurity.filterAll': '全部检查项',
  'composeSecurity.filterEnabled': '已启用',
  'composeSecurity.filterDisabled': '已禁用',
  'composeSecurity.emptyFilter': '没有符合筛选条件的安全检查项。',
  'composeSecurity.colCheck': '安全检查项',
  'composeSecurity.colEnforced': '强制状态',
  'composeSecurity.whenDisabled': '禁用后果：{{consequence}}',
  'composeSecurity.confirm.title': '禁用此安全检查项？',
  'composeSecurity.confirm.description':
    '{{label}}：{{consequence}} 此设置在下次部署时将应用于当前编排栈中的所有 Compose 服务，其他检查项仍保持强制执行。',
  'composeSecurity.confirm.acknowledge':
    '我信任此编排栈，并理解此例外项可能会影响宿主机及其他服务。',
  'composeSecurity.confirm.keepEnabled': '保持启用',
  'composeSecurity.confirm.saving': '保存中…',
  'composeSecurity.confirm.disableButton': '禁用检查项',
  'composeSecurity.toast.saved': 'Compose 安全设置已保存，将在下次部署时生效。',
  'composeSecurity.toast.conflict':
    '另一位管理员刚刚修改了这些设置。请核对刷新后的策略后重试。',
  'composeSecurity.toast.saveFailed':
    '无法保存 Compose 安全设置，请刷新后重试。',
} as const satisfies Record<keyof typeof enProjectSecurity, string>
