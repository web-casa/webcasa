// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enProjectEdgeRules } from '../en/projectEdgeRules'

export const zhCNProjectEdgeRules = {
  // Resource names
  'projectEdgeRules.resource.singular': '边缘规则',
  'projectEdgeRules.resource.plural': '边缘规则',

  // Environments
  'projectEdgeRules.environment.all': '所有环境',
  'projectEdgeRules.environment.fallback': '环境 {{id}}',

  // Mutation error titles & toasts
  'projectEdgeRules.toast.createFailed': '创建边缘规则失败',
  'projectEdgeRules.toast.updateFailed': '更新边缘规则失败',
  'projectEdgeRules.toast.deleteFailed': '删除边缘规则失败',
  'projectEdgeRules.toast.reorderFailed': '调整边缘规则顺序失败',
  'projectEdgeRules.toast.addedTemplate': '已以仅记录模式添加“{{name}}”',
  'projectEdgeRules.toast.addedTemplateDescription':
    '该规则目前仅记录命中而不执行处置，确认符合预期后再切换为强制执行。',
  'projectEdgeRules.toast.duplicated':
    '已在列表末尾添加副本“{{name}}”（当前已禁用）',
  'projectEdgeRules.toast.enforced': '“{{name}}” 已切换为强制执行',
  'projectEdgeRules.toast.logOnly': '“{{name}}” 现在仅记录命中日志',
  'projectEdgeRules.toast.deleted': '已删除“{{name}}”',
  'projectEdgeRules.toast.saved': '已保存“{{name}}”',
  'projectEdgeRules.toast.created': '已创建“{{name}}”',
  'projectEdgeRules.toast.savedLogOnlyDescription':
    '仅记录命中日志，不执行拦截或其他处置。',
  'projectEdgeRules.toast.savedEnforceDescription':
    '将对命中的请求强制执行该规则。',

  // Operators
  'projectEdgeRules.operators.eq': '等于',
  'projectEdgeRules.operators.in': '属于以下任一',
  'projectEdgeRules.operators.in_cidr': '属于网段',
  'projectEdgeRules.operators.starts_with': '前缀为',
  'projectEdgeRules.operators.ends_with': '后缀为',
  'projectEdgeRules.operators.contains': '包含',
  'projectEdgeRules.operators.glob': '匹配通配模式',
  'projectEdgeRules.operators.regex': '匹配正则',
  'projectEdgeRules.operators.exists': '存在',
  'projectEdgeRules.operators.not_exists': '不存在',

  // Continents
  'projectEdgeRules.continents.AF': '非洲',
  'projectEdgeRules.continents.AN': '南极洲',
  'projectEdgeRules.continents.AS': '亚洲',
  'projectEdgeRules.continents.EU': '欧洲',
  'projectEdgeRules.continents.NA': '北美洲',
  'projectEdgeRules.continents.OC': '大洋洲',
  'projectEdgeRules.continents.SA': '南美洲',

  // Bot classes
  'projectEdgeRules.botClasses.human': '人类访客',
  'projectEdgeRules.botClasses.search_engine': '搜索引擎',
  'projectEdgeRules.botClasses.ai_crawler': 'AI 爬虫',
  'projectEdgeRules.botClasses.ai_agent': 'AI 智能体',
  'projectEdgeRules.botClasses.unknown_bot': '未知机器人',

  // Keyed field names & placeholders
  'projectEdgeRules.keyed.header': '请求头',
  'projectEdgeRules.keyed.query': '查询参数',
  'projectEdgeRules.keyed.cookie': 'Cookie',
  'projectEdgeRules.keyed.headerPlaceholder': '请求头名称',
  'projectEdgeRules.keyed.queryPlaceholder': '查询参数名称',
  'projectEdgeRules.keyed.cookiePlaceholder': 'Cookie 名称',
  'projectEdgeRules.fields.valuePlaceholder': '值',

  // Fields: labels, subjects & hints
  'projectEdgeRules.fields.path.label': '路径',
  'projectEdgeRules.fields.path.subject': '路径',
  'projectEdgeRules.fields.path.hint':
    '已规范化且不含查询字符串。//admin 和 /%61dmin 都会解析为 /admin。',
  'projectEdgeRules.fields.raw_path.label': '原始路径',
  'projectEdgeRules.fields.raw_path.subject': '原始路径',
  'projectEdgeRules.fields.raw_path.hint':
    '规范化前收到的原始路径，可用于拦截 %2e%2e 等编码绕过手法。',
  'projectEdgeRules.fields.host.label': '主机名',
  'projectEdgeRules.fields.host.subject': '主机名',
  'projectEdgeRules.fields.host.hint': '小写主机名，不含端口号。',
  'projectEdgeRules.fields.method.label': '请求方法',
  'projectEdgeRules.fields.method.subject': '请求方法',
  'projectEdgeRules.fields.method.hint': 'HTTP 请求方法。',
  'projectEdgeRules.fields.ip.label': '客户端 IP',
  'projectEdgeRules.fields.ip.subject': '客户端 IP',
  'projectEdgeRules.fields.ip.hint':
    '通过受信任代理解析得到的 IPv4 或 IPv6 地址及 CIDR 网段。',
  'projectEdgeRules.fields.country.label': '国家/地区',
  'projectEdgeRules.fields.country.subject': '国家/地区',
  'projectEdgeRules.fields.country.hint':
    '来自 GeoIP 数据库的两位 ISO 国家/地区代码。',
  'projectEdgeRules.fields.continent.label': '大洲',
  'projectEdgeRules.fields.continent.subject': '大洲',
  'projectEdgeRules.fields.continent.hint': '来自 GeoIP 数据库。',
  'projectEdgeRules.fields.asn.label': '自治系统网络 (ASN)',
  'projectEdgeRules.fields.asn.subject': '自治系统网络 (ASN)',
  'projectEdgeRules.fields.asn.hint':
    '来自 GeoIP 数据库的自治系统编号（ASN）。',
  'projectEdgeRules.fields.is_hosting_provider.label': '云托管商网络',
  'projectEdgeRules.fields.is_hosting_provider.subject': '云托管商网络',
  'projectEdgeRules.fields.is_hosting_provider.hint':
    '云厂商与数据中心网络为“是”，大多数自动化流量来源于此。',
  'projectEdgeRules.fields.header.label': '请求头',
  'projectEdgeRules.fields.header.subject': '请求头',
  'projectEdgeRules.fields.header.hint':
    '名称不区分大小写。缺少该请求头时，任何值匹配均不会命中。',
  'projectEdgeRules.fields.query.label': '查询参数',
  'projectEdgeRules.fields.query.subject': '查询参数',
  'projectEdgeRules.fields.query.hint': '缺少该参数时，任何值匹配均不会命中。',
  'projectEdgeRules.fields.cookie.label': 'Cookie',
  'projectEdgeRules.fields.cookie.subject': 'Cookie',
  'projectEdgeRules.fields.cookie.hint': 'Cookie 值永远不会写入日志。',
  'projectEdgeRules.fields.user_agent.label': 'User-Agent',
  'projectEdgeRules.fields.user_agent.subject': 'User-Agent',
  'projectEdgeRules.fields.user_agent.hint':
    '由客户端提供且容易伪造，建议与其他条件组合使用。',
  'projectEdgeRules.fields.ja4.label': 'TLS 指纹 (JA4)',
  'projectEdgeRules.fields.ja4.subject': 'TLS 指纹 (JA4)',
  'projectEdgeRules.fields.ja4.hint':
    '用于识别客户端 TLS 协议栈，而非单个访客；仅适用于 HTTPS。',
  'projectEdgeRules.fields.bot_class.label': '机器人分类',
  'projectEdgeRules.fields.bot_class.subject': '机器人分类',
  'projectEdgeRules.fields.bot_class.hint':
    '由 Web.Casa 爬虫与 AI 智能体识别引擎判定。',

  // Actions
  'projectEdgeRules.actions.block.label': '拦截',
  'projectEdgeRules.actions.block.description':
    '返回错误响应，不再检查后续规则。',
  'projectEdgeRules.actions.allow.label': '放行',
  'projectEdgeRules.actions.allow.description':
    '跳过剩余边缘规则；速率限制、抗攻击模式和密码保护仍会生效。',
  'projectEdgeRules.actions.challenge.label': '质询',
  'projectEdgeRules.actions.challenge.description':
    '要求浏览器完成工作量证明校验；通过验证的访客将继续匹配后续规则。',
  'projectEdgeRules.actions.redirect.label': '重定向',
  'projectEdgeRules.actions.redirect.description':
    '将访客重定向至其他 URL 或路径。',
  'projectEdgeRules.actions.log.label': '仅记录',
  'projectEdgeRules.actions.log.description':
    '记录命中日志，并继续检查后续规则。',

  // Templates (display metadata only; persisted names stay canonical)
  'projectEdgeRules.templates.cmsProbes.title': '拦截 CMS 与敏感文件探测',
  'projectEdgeRules.templates.cmsProbes.description':
    '拦截扫描器常探测的 /wp-login.php、/.env、/.git/config 等路径。',
  'projectEdgeRules.templates.adminOffice.title':
    '将 /admin 限制为仅办公网络访问',
  'projectEdgeRules.templates.adminOffice.description':
    '仅允许指定 IP 网段访问管理后台，并拦截其他所有来源。',
  'projectEdgeRules.templates.hostingChallenge.title':
    '对云托管商网络流量发起质询',
  'projectEdgeRules.templates.hostingChallenge.description':
    '大多数自动化流量来自云厂商，真实访客很少来源于此。',
  'projectEdgeRules.templates.docsRedirect.title': '将 /docs 重定向至文档站点',
  'projectEdgeRules.templates.docsRedirect.description':
    '将 /docs/* 重定向至另一主机，并保留原始路径与查询参数。',

  // Validation messages
  'projectEdgeRules.validation.regexUnsupported':
    '不支持前瞻、后顾和反向引用。',
  'projectEdgeRules.validation.operatorNotAvailable':
    '“{{operator}}”不适用于 {{field}}。',
  'projectEdgeRules.validation.keyedRequired': '请输入{{field}}名称。',
  'projectEdgeRules.validation.invalidHeaderName':
    '“{{key}}” 不是有效的请求头名称。',
  'projectEdgeRules.validation.keyedNoSpaces': '{{field}}名称不能包含空格。',
  'projectEdgeRules.validation.valueRequired': '请输入值。',
  'projectEdgeRules.validation.tooManyValues': '最多填写 {{max}} 个值。',
  'projectEdgeRules.validation.valueTooLong': '单个值不能超过 {{max}} 字节。',
  'projectEdgeRules.validation.invalidSingle': '{{values}} 不是{{expected}}。',
  'projectEdgeRules.validation.invalidMultiple':
    '{{values}} 不是{{expected}}。',
  'projectEdgeRules.validation.expectedCidr': '有效的 IP 地址或 CIDR 网段',
  'projectEdgeRules.validation.expectedAsn': '有效的 AS 编号',
  'projectEdgeRules.validation.expectedBoolean': '“是”或“否”',
  'projectEdgeRules.validation.expectedOption': '有效的{{field}}',
  'projectEdgeRules.validation.expectedCountry': '两位国家/地区代码',
  'projectEdgeRules.validation.expectedHostname': '有效的主机名',
  'projectEdgeRules.validation.expectedPath': '以 / 开头的路径',
  'projectEdgeRules.validation.tooManyWildcards':
    '通配模式最多可使用 {{max}} 个 * 通配符。',
  'projectEdgeRules.validation.blockStatusRange':
    '拦截状态码必须介于 400 到 499 之间。',
  'projectEdgeRules.validation.blockBodyTooLong':
    '响应体不能超过 {{max}} 字节。',
  'projectEdgeRules.validation.redirectTargetRequired':
    '请输入重定向目标地址。',
  'projectEdgeRules.validation.unknownPlaceholder':
    '未知占位符 {{placeholder}}，请使用 {path} 或 {query}。',
  'projectEdgeRules.validation.redirectHostDelimiter':
    '主机名后必须紧跟 /、?、# 或 {path}，以防访客篡改重定向目标。',
  'projectEdgeRules.validation.redirectTargetFormat':
    '请使用以 / 开头的路径，或带有固定主机名的完整 http(s) URL。',
  'projectEdgeRules.validation.redirectProtocolRelative':
    '路径目标不能以 //、/\\ 或 /{path} 开头，否则浏览器会将其解析为其他主机。',
  'projectEdgeRules.validation.redirectQueryPosition':
    '请将 {query} 放在目标地址中的 ? 之后，例如 /new?{query}。',
  'projectEdgeRules.validation.nameRequired': '请为规则填写名称。',
  'projectEdgeRules.validation.nameTooLong':
    '规则名称不能超过 {{max}} 个字符。',
  'projectEdgeRules.validation.noConditions':
    '请至少添加一个条件。无条件的规则会匹配所有请求；如确实需要对全部请求生效，请添加条件“路径 前缀为 /”。',
  'projectEdgeRules.validation.maxDepth': '条件组最多只能嵌套 {{max}} 层。',
  'projectEdgeRules.validation.emptyGroup':
    '请为此条件组添加条件，或将其移除。',
  'projectEdgeRules.validation.maxConditions':
    '单条规则最多只能包含 {{max}} 个条件。',

  // Non-blocking rule warnings
  'projectEdgeRules.warnings.spoofableHeader':
    '{{header}} 由客户端发送且容易伪造。请改用由 Web.Casa 通过受信任代理解析的“客户端 IP”字段。',
  'projectEdgeRules.warnings.allowCaseInsensitivePath':
    '在放行规则中忽略路径大小写会扩大放行范围：/ADMIN 和 /Admin 也会被放行。',
  'projectEdgeRules.warnings.blockCaseSensitivePath':
    '路径匹配默认区分大小写，因此 /ADMIN 不会匹配 /admin。如果您的应用不区分路径大小写，请开启“忽略大小写”。',
  'projectEdgeRules.warnings.allowAmbiguousPath':
    '检查路径的放行规则永远不会匹配 //admin 或 /%61dmin 等含糊路径，这类请求会继续进入后续规则。',
  'projectEdgeRules.warnings.geoIpRequired':
    '国家/地区、大洲与网络条件依赖 GeoIP 数据库；未配置该数据库时将始终不匹配。',
  'projectEdgeRules.warnings.challengeHttpsOnly':
    '质询功能需要 HTTPS：命中规则的明文 HTTP 请求将被返回 426 Upgrade Required 拒绝。',

  // Human-readable descriptions
  'projectEdgeRules.describe.valueListMore': '{{values}} 等另 {{count}} 项',
  'projectEdgeRules.describe.booleanTrue': '请求来自{{field}}',
  'projectEdgeRules.describe.booleanFalse': '请求不来自{{field}}',
  'projectEdgeRules.describe.keyedSubject': '{{field}} {{key}}',
  'projectEdgeRules.describe.presence': '{{subject}} {{operator}}',
  'projectEdgeRules.describe.condition': '{{subject}} {{operator}} {{value}}',
  'projectEdgeRules.describe.conditionCaseInsensitive':
    '{{subject}} {{operator}} {{value}}（忽略大小写）',
  'projectEdgeRules.describe.everyRequest': '所有请求',
  'projectEdgeRules.describe.noneOf': '均不满足（{{parts}}）',
  'projectEdgeRules.describe.noneSeparator': '；',
  'projectEdgeRules.describe.and': '且',
  'projectEdgeRules.describe.or': '或',
  'projectEdgeRules.describe.group': '（{{expression}}）',
  'projectEdgeRules.describe.actionBlock': '拦截（{{status}}）',
  'projectEdgeRules.describe.actionRedirect':
    '重定向（{{status}}）至 {{target}}',

  // EdgeRulesPage
  'projectEdgeRules.page.title': '边缘规则',
  'projectEdgeRules.page.description':
    '在请求到达应用之前自上而下依次匹配，首个命中的规则将决定最终处理方式。',
  'projectEdgeRules.page.addRule': '添加规则',
  'projectEdgeRules.page.blankRule': '空白规则',
  'projectEdgeRules.page.fromExample': '从示例创建（仅记录）',
  'projectEdgeRules.page.loadingStatus': '正在加载边缘规则',
  'projectEdgeRules.page.ruleCount.one': '{{count}} 条规则',
  'projectEdgeRules.page.ruleCount.other': '{{count}} 条规则',
  'projectEdgeRules.page.testRequest': '测试请求',
  'projectEdgeRules.page.limitReached':
    '该项目已达到 {{max}} 条规则上限。如需继续添加，请先合并或删除现有规则。',
  'projectEdgeRules.page.protectionPrefix': '在 IP 访问限制之后、其余',
  'projectEdgeRules.page.protectionLink': '安全防护',
  'projectEdgeRules.page.protectionSuffix':
    '功能之前生效。证书校验、Web.Casa 质询页面与密码验证表单将始终跳过边缘规则。',
  'projectEdgeRules.delete.consequences':
    '原本命中该规则的请求将交由其余规则处理；若无其他规则匹配，则会直接到达您的应用。',
  'projectEdgeRules.empty.title': '暂无边缘规则',
  'projectEdgeRules.empty.description':
    '在请求到达应用前拦截扫描探测、限制敏感路径、对机器人发起质询或执行重定向。',
  'projectEdgeRules.empty.examplesHeading': '从示例开始',
  'projectEdgeRules.empty.examplesDescription':
    '示例将以仅记录模式添加，在您手动启用强制执行前不会拦截任何请求。',
  'projectEdgeRules.empty.addExampleAria': '添加示例：{{title}}',
  'projectEdgeRules.hits.none': '暂无命中',
  'projectEdgeRules.hits.count.one': '{{formattedCount}} 次命中',
  'projectEdgeRules.hits.count.other': '{{formattedCount}} 次命中',
  'projectEdgeRules.table.colRule': '规则',
  'projectEdgeRules.table.colAppliesTo': '生效范围',
  'projectEdgeRules.table.colAction': '动作',
  'projectEdgeRules.table.colMode': '模式',
  'projectEdgeRules.table.colEnabled': '启用',
  'projectEdgeRules.table.colActions': '操作',
  'projectEdgeRules.table.editAria': '编辑 {{name}}',
  'projectEdgeRules.table.whenExpression': '当 {{expression}}',
  'projectEdgeRules.mode.enforced': '强制执行',
  'projectEdgeRules.mode.logOnly': '仅记录',
  'projectEdgeRules.table.disableAria': '禁用 {{name}}',
  'projectEdgeRules.table.enableAria': '启用 {{name}}',
  'projectEdgeRules.table.moveUpAria': '上移 {{name}}',
  'projectEdgeRules.table.moveDownAria': '下移 {{name}}',
  'projectEdgeRules.table.moreActionsAria': '{{name}} 的更多操作',
  'projectEdgeRules.table.switchToLogOnly': '切换为仅记录',
  'projectEdgeRules.table.enforce': '强制执行',
  'projectEdgeRules.table.duplicate': '复制',

  // EdgeRuleEditor
  'projectEdgeRules.editor.newRule': '新建规则',
  'projectEdgeRules.editor.notFoundBreadcrumb': '未找到规则',
  'projectEdgeRules.editor.notFoundTitle': '未找到边缘规则',
  'projectEdgeRules.editor.notFoundDescription':
    '项目 {{projectSlug}} 中不存在规则 {{ruleId}}，可能已被删除。',
  'projectEdgeRules.editor.backToList': '返回边缘规则',
  'projectEdgeRules.editor.positionDescription':
    '第 {{position}} 条（共 {{total}} 条），自上而下依次匹配。',
  'projectEdgeRules.editor.testButton': '测试',
  'projectEdgeRules.editor.nameLabel': '名称',
  'projectEdgeRules.editor.optionalTag': '（可选）',
  'projectEdgeRules.editor.ifHeading': '如果',
  'projectEdgeRules.editor.thenHeading': '那么',
  'projectEdgeRules.editor.fixConditions': '请修正高亮标出的条件。',
  'projectEdgeRules.editor.redirectPlaceholdersAnd': '和',
  'projectEdgeRules.editor.redirectPlaceholdersSuffix':
    '会自动替换为访客的请求路径和查询字符串。',
  'projectEdgeRules.editor.moreOptions': '更多选项',
  'projectEdgeRules.editor.moreOptionsHint': '生效环境、条件组',
  'projectEdgeRules.editor.moreOptionsHintWithBody': '生效环境、条件组、响应体',
  'projectEdgeRules.editor.appliesTo': '生效范围',
  'projectEdgeRules.editor.responseBody': '响应体',
  'projectEdgeRules.editor.blockBodyHint': '纯文本内容，最多 {{max}} 字节。',
  'projectEdgeRules.editor.groupTipPrefix': '点击条件列表下方的',
  'projectEdgeRules.editor.groupTipSuffix':
    '可组合“且/或”逻辑，或在“均不满足”时触发规则（例如访问某路径且来源不属于办公网络）。',
  'projectEdgeRules.editor.warningsTitle': '强制执行前请确认',
  'projectEdgeRules.editor.fixHighlighted.one':
    '请先修正高亮标出的字段后再保存规则。',
  'projectEdgeRules.editor.fixHighlighted.other':
    '请先修正高亮标出的字段后再保存规则。',
  'projectEdgeRules.editor.enforceLabel': '强制执行',
  'projectEdgeRules.editor.enforceActiveDescription':
    '对命中的请求执行：{{action}}。',
  'projectEdgeRules.editor.enforceOffDescription':
    '关闭：仅记录命中日志，不会拦截任何请求。',
  'projectEdgeRules.editor.saving': '正在保存…',
  'projectEdgeRules.editor.saveRule': '保存规则',
  'projectEdgeRules.editor.createRule': '创建规则',
  'projectEdgeRules.editor.actionLabel': '动作',
  'projectEdgeRules.editor.responseStatusLabel': '响应状态码',
  'projectEdgeRules.editor.redirectToLabel': '重定向目标',
  'projectEdgeRules.editor.redirectStatusLabel': '重定向状态码',
  'projectEdgeRules.status.block.403': '403 Forbidden（禁止访问）',
  'projectEdgeRules.status.block.404': '404 Not Found（未找到）',
  'projectEdgeRules.status.block.401': '401 Unauthorized（未授权）',
  'projectEdgeRules.status.block.400': '400 Bad Request（错误请求）',
  'projectEdgeRules.status.block.410': '410 Gone（已移除）',
  'projectEdgeRules.status.block.429': '429 Too Many Requests（请求过多）',
  'projectEdgeRules.status.block.451':
    '451 Unavailable For Legal Reasons（因法律原因不可用）',
  'projectEdgeRules.status.redirect.302': '302 Found（临时）',
  'projectEdgeRules.status.redirect.307':
    '307 Temporary Redirect（临时，保留请求方法）',
  'projectEdgeRules.status.redirect.301': '301 Moved Permanently（永久）',
  'projectEdgeRules.status.redirect.308':
    '308 Permanent Redirect（永久，保留请求方法）',

  // ConditionBuilder
  'projectEdgeRules.conditions.sectionRequest': '请求',
  'projectEdgeRules.conditions.sectionHeadersAndParams': '请求头与参数',
  'projectEdgeRules.conditions.sectionClient': '客户端',
  'projectEdgeRules.conditions.groupAll': '全部满足',
  'projectEdgeRules.conditions.groupAny': '任一满足',
  'projectEdgeRules.conditions.groupNone': '均不满足',
  'projectEdgeRules.conditions.rootGroupAria': '规则条件',
  'projectEdgeRules.conditions.nestedGroupAria': '条件组',
  'projectEdgeRules.conditions.groupMatchesLabel': '条件组匹配方式',
  'projectEdgeRules.conditions.groupSuffix': '以下条件',
  'projectEdgeRules.conditions.removeGroupAria': '移除条件组',
  'projectEdgeRules.conditions.emptyRoot':
    '暂无条件，规则至少需要包含一个条件。',
  'projectEdgeRules.conditions.emptyNested': '该条件组为空。',
  'projectEdgeRules.conditions.addCondition': '添加条件',
  'projectEdgeRules.conditions.addGroup': '添加条件组',
  'projectEdgeRules.conditions.connectorAnd': '且',
  'projectEdgeRules.conditions.connectorOr': '或',
  'projectEdgeRules.conditions.joinWithLabel': '条件连接方式',
  'projectEdgeRules.conditions.fieldLabel': '字段',
  'projectEdgeRules.conditions.keyedNameLabel': '{{field}}名称',
  'projectEdgeRules.conditions.operatorLabel': '操作符',
  'projectEdgeRules.conditions.ignoreCaseAria': '忽略大小写',
  'projectEdgeRules.conditions.ignoringCaseTitle': '当前忽略大小写',
  'projectEdgeRules.conditions.caseSensitiveTitle':
    '当前区分大小写，点击切换为忽略大小写',
  'projectEdgeRules.conditions.removeConditionAria': '移除“{{field}}”条件',
  'projectEdgeRules.conditions.valueLabel': '值',
  'projectEdgeRules.conditions.booleanYes': '是',
  'projectEdgeRules.conditions.booleanNo': '否',
  'projectEdgeRules.conditions.chooseOptionPlaceholder': '选择{{field}}',
  'projectEdgeRules.conditions.optionValuesAria': '{{field}}可选值',
  'projectEdgeRules.conditions.commaSeparatedHint': '多个值请使用英文逗号分隔',

  // TestRequestSheet
  'projectEdgeRules.test.title': '测试请求',
  'projectEdgeRules.test.description':
    '构造一个模拟请求并查看由哪条规则生效。不会发送真实网络请求，结果会随输入实时更新。',
  'projectEdgeRules.test.resultHeading': '测试结果',
  'projectEdgeRules.test.untitledRule': '未命名规则',
  'projectEdgeRules.test.normalizedPathPrefix': '规则实际看到的规范化路径为',
  'projectEdgeRules.test.normalizedPathMiddle': '（原始请求路径为',
  'projectEdgeRules.test.normalizedPathSuffix': '）。',
  'projectEdgeRules.test.noRules': '当前尚无可评估的规则。',
  'projectEdgeRules.test.editingTag': '（编辑中）',
  'projectEdgeRules.test.requestHeading': '请求',
  'projectEdgeRules.test.methodLabel': '请求方法',
  'projectEdgeRules.test.urlLabel': 'URL',
  'projectEdgeRules.test.headersLabel': '请求头',
  'projectEdgeRules.test.headersHint': '每行一个，格式为 Name: value。',
  'projectEdgeRules.test.userAgentLabel': 'User-Agent',
  'projectEdgeRules.test.clientHeading': '客户端',
  'projectEdgeRules.test.ipLabel': 'IP 地址',
  'projectEdgeRules.test.countryLabel': '国家/地区',
  'projectEdgeRules.test.continentLabel': '大洲',
  'projectEdgeRules.test.asnLabel': '自治系统网络 (ASN)',
  'projectEdgeRules.test.botClassLabel': '机器人分类',
  'projectEdgeRules.test.ja4Label': 'TLS 指纹 (JA4)',
  'projectEdgeRules.test.hostingLabel': '来自云托管商网络',
  'projectEdgeRules.test.contextHeading': '上下文',
  'projectEdgeRules.test.environmentLabel': '环境',
  'projectEdgeRules.test.anyEnvironment': '任意环境',
  'projectEdgeRules.test.challengeClearedLabel': '访客已通过质询验证',
  'projectEdgeRules.test.outcome.disabled': '已禁用',
  'projectEdgeRules.test.outcome.other_environment': '其他环境',
  'projectEdgeRules.test.outcome.not_reached': '未执行到此规则',
  'projectEdgeRules.test.outcome.no_match': '未命中',
  'projectEdgeRules.test.outcome.ambiguous_path': '已跳过：含糊路径',
  'projectEdgeRules.test.outcome.logged': '已命中，仅记录',
  'projectEdgeRules.test.outcome.challenge_passed': '已命中，已通过质询',
  'projectEdgeRules.test.outcome.decided': '已命中并生效',
  'projectEdgeRules.test.outcome.untestable': '无法在浏览器中测试',
  'projectEdgeRules.test.decision.forward.label': '放行转发',
  'projectEdgeRules.test.decision.forward.detail':
    '没有规则拦截或决定该请求。请求将继续进入速率限制、抗攻击模式和密码保护流程，然后到达您的应用。',
  'projectEdgeRules.test.decision.unknown.label': '无法判定',
  'projectEdgeRules.test.decision.unknown.detail':
    '“{{name}}” 使用了浏览器无法按代理引擎方式执行的正则表达式，因此无法在此判断是否命中。请简化该正则，或以仅记录模式保存后查看命中计数。',
  'projectEdgeRules.test.decision.allow.label': '已放行',
  'projectEdgeRules.test.decision.allow.detail':
    '“{{name}}” 放行了该请求。后续边缘规则已跳过；速率限制、抗攻击模式和密码保护仍会生效。',
  'projectEdgeRules.test.decision.block.label': '已拦截（{{status}}）',
  'projectEdgeRules.test.decision.block.detail':
    '“{{name}}” 返回了状态码 {{status}}，该请求未到达您的应用。',
  'projectEdgeRules.test.decision.challenge.label': '已发起质询',
  'projectEdgeRules.test.decision.challenge.detail':
    '“{{name}}” 返回了质询验证页面；访客通过后将继续匹配后续规则。',
  'projectEdgeRules.test.decision.redirect.label': '已重定向（{{status}}）',
  'projectEdgeRules.test.decision.redirect.detail':
    '“{{name}}” 已重定向至 {{location}}。',
} as const satisfies Record<keyof typeof enProjectEdgeRules, string>
