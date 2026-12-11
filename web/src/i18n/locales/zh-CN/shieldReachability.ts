// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enShieldReachability } from '../en/shieldReachability'

export const zhCNShieldReachability = {
  // Shield overview groups & entries links
  'envShield.group.activity.title': '防护活动',
  'envShield.group.activity.description': 'Shield 对此环境请求所做的判定记录。',
  'envShield.group.tools.title': '诊断与工具',
  'envShield.group.tools.description':
    '模拟 Shield 的判定结果、配置受信任客户端绕过令牌并管理防护条目。',
  'envShield.entries.title': '防护条目',
  'envShield.entries.description':
    '配置 Shield 需发起质询或仅记录的地址，以及放行、拦截或质询的 TLS 指纹。条目对服务下所有环境生效，保存在服务的安全设置中（IP 访问控制旁）。',
  'envShield.entries.serviceLink': '服务条目',
  'envShield.entries.platformLink': '平台条目',

  // Shared Shield verdict labels
  'envShield.verdict.block': '拦截',
  'envShield.verdict.challenge': '质询',
  'envShield.verdict.log': '仅记录',
  'envShield.verdict.allow': '放行',
  'envShield.verdictBadge.block': '拦截',
  'envShield.verdictBadge.challenge': '质询',
  'envShield.verdictBadge.log': '仅记录',
  'envShield.verdictBadge.allow': '放行',
  'envShield.verdictBadge.allowed': '已放行',
  'envShield.verdictBadge.pass': '放行',

  // Shield summary, mode status, verdict stats, sources
  'envShield.summary.timeWindowAria': '时间范围',
  'envShield.summary.modeUnknown': '模式未知',
  'envShield.summary.modeLoadError':
    '此环境的 Shield 摘要未能加载，因此当前模式未知。',
  'envShield.summary.retrying': '正在重试…',
  'envShield.summary.modeHeading': '模式：{{mode}}',
  'envShield.summary.modeSourceEnvironment': '此环境独立设置',
  'envShield.summary.modeSourceProject': '继承自服务设置',
  'envShield.summary.wouldHavePrefix': '若启用选择性拦截模式，将拦截',
  'envShield.summary.wouldHaveMiddle': '个请求，并质询',
  'envShield.summary.wouldHaveSuffix.one': '个请求（{{window}}）。',
  'envShield.summary.wouldHaveSuffix.other': '个请求（{{window}}）。',
  'envShield.summary.loadingModeAria': '正在加载 Shield 模式',
  'envShield.summary.modeSrHeading': '模式',
  'envShield.summary.changeMode': '更改模式',
  'envShield.summary.resource': 'Shield 摘要',
  'envShield.summary.verdictsTitle': '判定统计',
  'envShield.summary.challengesTitle': '质询统计',
  'envShield.summary.noChallengeSolved': '当前时间范围内暂无已通过的质询。',
  'envShield.summary.solveTimesPrefix': '质询完成耗时：中位数',
  'envShield.summary.solveTimesMedian': '，第 90 百分位 ',
  'envShield.summary.solveTimesP90': '。',
  'envShield.summary.challengeIssued': '已发起',
  'envShield.summary.challengeSolved': '已通过',
  'envShield.summary.challengeFailed': '已失败',
  'envShield.summary.sourcesTitle': '按来源统计请求',
  'envShield.summary.sourcesDescription':
    '当前时间范围内命中 Shield 来源列表的请求数。',
  'envShield.summary.loadingSourcesAria': '正在加载来源统计',
  'envShield.summary.noSources': '当前时间范围内无请求命中 Shield 来源列表。',
  'envShield.summary.colSource': '来源',
  'envShield.summary.colRequests': '请求数',
  'envShield.summary.loadingAria': '正在加载 Shield 摘要',

  // Shield events panel & full events list
  'envShield.events.recentTitle': '最近事件',
  'envShield.events.recentDescription':
    '最新 {{count}} 条产生判定的请求及下发的质询记录，不受时间范围限制。',
  'envShield.events.allEvents': '全部事件',
  'envShield.events.resource': 'Shield 事件',
  'envShield.events.emptyTitle': '暂无 Shield 事件',
  'envShield.events.emptyDescription':
    'Shield 做出判定的请求以及下发的质询记录都会显示在此处。',
  'envShield.events.colTime': '时间',
  'envShield.events.colEvent': '事件',
  'envShield.events.colClient': '客户端',
  'envShield.events.colRequest': '请求',
  'envShield.events.colWhy': '原因',
  'envShield.events.modeDetail': '模式：{{mode}}',
  'envShield.events.solvedIn': ' · 耗时 {{duration}}',
  'envShield.events.difficulty': ' · 难度 {{difficulty}}',
  'envShield.events.ipTooltip': '查看 {{ip}} 的归属地及其他请求记录',
  'envShield.events.loadingAria': '正在加载 Shield 事件',
  'envShield.events.backOverview': '防护概览',
  'envShield.events.allTitle': '全部事件',
  'envShield.events.allDescription':
    '所有产生判定的请求及下发的质询记录，按最新时间优先排序。',
  'envShield.events.newer': '较新',
  'envShield.events.older': '较早',
  'envShield.events.clientAddress': '客户端地址',
  'envShield.events.eventKindAria': '事件类型',
  'envShield.events.anyEvent': '全部事件类型',
  'envShield.events.verdictAria': '判定动作',
  'envShield.events.anyVerdict': '全部判定',
  'envShield.events.clearFilters': '清除筛选',
  'envShield.events.emptyFilteredTitle': '无匹配事件',
  'envShield.events.emptyOlderDescription': '没有更早的事件记录。',
  'envShield.events.emptyFilteredDescription': '没有符合当前筛选条件的事件。',

  // Shield address lookup
  'envShield.lookup.title': '地址判定查询',
  'envShield.lookup.description':
    '模拟查询 Shield 在此环境下对指定客户端地址或 TLS 指纹会做出的判定及原因。',
  'envShield.lookup.addressLabel': 'IP 地址',
  'envShield.lookup.ja4Label': 'JA4 指纹（可选）',
  'envShield.lookup.submit': '查询',
  'envShield.lookup.validation.required':
    '请输入 IP 地址、JA4 指纹，或同时输入两者。',
  'envShield.lookup.resource': 'Shield 查询',
  'envShield.lookup.loadingAria': '正在查询',
  'envShield.lookup.withConnector': '且指纹为',
  'envShield.lookup.explanationAllowed':
    '命中了手动放行条目，因此无论是否命中其他规则，该客户端均会放行。',
  'envShield.lookup.explanationPass': '没有任何列表命中该客户端。',
  'envShield.lookup.explanationEnforced':
    '此环境当前为「{{mode}}」，因此该判定会被实际执行。',
  'envShield.lookup.explanationRecorded':
    '此环境当前为「{{mode}}」，因此该判定仅会被记录。',
  'envShield.lookup.whyHeading': '判定原因',
  'envShield.lookup.noSnapshot': '尚未编译防护快照，当前仅检查了内置列表。',
  'envShield.lookup.snapshotRevision': '快照版本 {{revision}}。',

  // Shield bypass tokens
  'envShield.tokens.validation.nameRequired': '请按调用方用途为令牌命名。',
  'envShield.tokens.validation.nameMax': '最多 128 个字符。',
  'envShield.tokens.createErrorTitle': '创建绕过令牌失败',
  'envShield.tokens.createSuccessToast':
    '绕过令牌已创建。请立即复制，关闭后将不再显示。',
  'envShield.tokens.revokeErrorTitle': '吊销绕过令牌失败',
  'envShield.tokens.revokeSuccessToast': '绕过令牌已吊销',
  'envShield.tokens.createButton': '创建令牌',
  'envShield.tokens.title': '绕过令牌',
  'envShield.tokens.description':
    '在 X-WebCasa-Shield-Token 请求头中携带令牌的监控、CI 与 API 客户端将免于质询。',
  'envShield.tokens.resource': '绕过令牌',
  'envShield.tokens.loadingAria': '正在加载绕过令牌',
  'envShield.tokens.emptyTitle': '暂无绕过令牌',
  'envShield.tokens.emptyDescription':
    '为需要免质询访问此环境的监控服务或客户端创建一个令牌。',
  'envShield.tokens.colName': '名称',
  'envShield.tokens.colScope': '作用域',
  'envShield.tokens.colCreated': '创建时间',
  'envShield.tokens.colLastUsed': '最近使用',
  'envShield.tokens.colActions': '操作',
  'envShield.tokens.scopeAll': '所有环境',
  'envShield.tokens.scopeEnvironment': '当前环境',
  'envShield.tokens.neverUsed': '从未使用',
  'envShield.tokens.revokeAria': '吊销 {{name}}',
  'envShield.tokens.revokeButton': '吊销',
  'envShield.tokens.dialog.revealTitle': '复制绕过令牌',
  'envShield.tokens.dialog.createTitle': '创建绕过令牌',
  'envShield.tokens.dialog.revealDescription':
    '此令牌仅在此时显示一次，请妥善保存到需要发送该令牌的客户端配置中。',
  'envShield.tokens.dialog.createDescription':
    '携带此令牌的请求在 {{environment}} 环境（或勾选后在服务的所有环境）中均不会被质询。',
  'envShield.tokens.dialog.copyTokenLabel': '复制绕过令牌',
  'envShield.tokens.dialog.howToUseTitle': '使用方式',
  'envShield.tokens.dialog.howToUsePrefix': '在每次请求的',
  'envShield.tokens.dialog.howToUseSuffix':
    '请求头中携带此令牌，例如配置在可用性监控的自定义请求头或 CI 密钥中：',
  'envShield.tokens.dialog.copyExampleLabel': '复制示例请求',
  'envShield.tokens.dialog.bulletScopeAll':
    '携带此令牌的请求在服务的所有环境中都不会被 Shield 质询或拦截，即使开启抗攻击模式亦然。IP 访问控制规则仍然生效。',
  'envShield.tokens.dialog.bulletScopeEnv':
    '携带此令牌的请求在 {{environment}} 环境中不会被 Shield 质询或拦截，即使开启抗攻击模式亦然。IP 访问控制规则仍然生效。',
  'envShield.tokens.dialog.bulletKeepSecret':
    '持有此令牌的任何人均可绕过 Shield，请勿暴露在浏览器或公开代码中。如发生泄露请立即在此吊销。',
  'envShield.tokens.dialog.savedButton': '我已保存令牌',
  'envShield.tokens.dialog.namePlaceholder': '可用性监控',
  'envShield.tokens.dialog.projectWideLabel': '对所有环境生效',
  'envShield.tokens.dialog.projectWideHint':
    '否则该令牌仅在 {{environment}} 环境中生效。',
  'envShield.tokens.confirm.resourceType': '绕过令牌',
  'envShield.tokens.confirm.consequences':
    '数秒内，携带此令牌的客户端将恢复与普通访客相同的防护判定。',

  // Reachability states & run states
  'reachability.state.reachable': '可访问',
  'reachability.state.notReachable': '不可访问',
  'reachability.state.checking': '检查中',
  'reachability.state.unknown': '未知',
  'reachability.runState.running': '进行中',
  'reachability.runState.succeeded': '已完成',
  'reachability.runState.waiting': '正在等待地址响应',
  'reachability.runState.failed': '失败',
  'reachability.runState.interrupted': '已中断',
  'reachability.runState.recovering': '正在恢复',
  'reachability.runState.conflict': '需要你确认处理方式',
  'reachability.runState.undoing': '正在撤销',
  'reachability.runState.undoPaused': '撤销需要你确认处理方式',
  'reachability.runState.undone': '已撤销',

  // Reachability audience & way-in labels
  'reachability.audience.public': '所有人',
  'reachability.audience.private': '仅私有网络',
  'reachability.audience.privateTailscale': '仅私有网络：Tailscale',
  'reachability.audience.privateNetwork': '仅私有网络：{{network}}',
  'reachability.audience.signedIn': '已登录用户',
  'reachability.audience.tailnetUsers': '指定 Tailnet 用户',
  'reachability.audience.unsupported': '由更新版本的 Web.Casa 设置',
  'reachability.wayIn.none': '暂无入口',
  'reachability.wayIn.direct': '直连',
  'reachability.wayIn.newTunnel': '新建隧道',
  'reachability.wayIn.forwarded': '经由代理',
  'reachability.wayIn.tunnel': '隧道 {{name}}',
  'reachability.wayIn.cdn': '经由 {{name}}',
  'reachability.wayIn.privateListener': '{{name}} 上的私有监听',
  'reachability.wayIn.controlPlane': '本服务器',
  'reachability.wayIn.directTarget': '直连至 {{name}}',

  // Reachability environment list
  'reachability.list.loadEnvironmentsError': '无法加载环境列表。',
  'reachability.list.otherDomains': '其他域名',
  'reachability.list.domains': '域名',
  'reachability.list.makeAnotherReachable': '开放其他可访问地址',
  'reachability.list.makeReachable': '配置可访问性',
  'reachability.list.checkError': '无法判断该环境是否可访问。',
  'reachability.list.noAddressYet':
    '暂无可用地址。点击「配置可访问性」即可为其分配地址。',
  'reachability.list.anAddress': '某个地址',
  'reachability.list.setupInProgress': '{{address}} 的配置进行中：{{state}}',
  'reachability.list.setupStatus': '{{address}} 的配置状态：{{state}}',
  'reachability.list.openRun': '查看详情',

  // Reachability publish-domain helper
  'reachability.publish.noTunnel': '没有可用于发布 {{address}} 的隧道。',
  'reachability.publish.missingFields':
    '发布 {{address}} 还需要填写：{{fields}}。',
  'reachability.publish.listSeparator': '、',
  'reachability.publish.planNotSaved': '{{address}} 的计划尚未保存，请重试。',
  'reachability.publish.opensToAnyone':
    '{{address}} 当前并非公开地址，在此添加将使其对所有人开放访问。',
  'reachability.delivery.certIssued': '证书已签发',
  'reachability.delivery.certFailed': '证书签发失败',
  'reachability.delivery.certFailedDetail': '证书签发失败：{{detail}}',
  'reachability.delivery.certPending': '证书签发中',
  'reachability.delivery.httpsCloudflare': '由 Cloudflare 提供 HTTPS',
  'reachability.delivery.noHttpsCloudflare':
    '无 HTTPS：Cloudflare 免费证书未覆盖该主机名',
  'reachability.delivery.dnsPublished': 'DNS 已发布',
  'reachability.delivery.dnsFailed': 'DNS 未发布',
  'reachability.delivery.dnsFailedDetail': 'DNS 未发布：{{detail}}',
  'reachability.delivery.dnsManual':
    '需手动添加一条 DNS 记录，计划中会标明内容',
  'reachability.delivery.dnsManaged':
    'Web.Casa 会通过你的 DNS 服务商写入 DNS 记录',
  'reachability.delivery.dnsTunnel': '由隧道在 Cloudflare 中发布 DNS 记录',
  'reachability.delivery.dnsTailscale':
    '无需 DNS 记录：该名称在 Tailnet 内解析',
  'reachability.delivery.dnsNoChange': '无需变更 DNS',

  // Reachability warning banner
  'reachability.banner.makeEnvReachable': '开放 {{environment}} 的访问入口：',
  'reachability.banner.subdomainAria': '子域名',
  'reachability.banner.tunnelZoneAria': '隧道域名区域',
  'reachability.banner.addDomain': '添加域名',
  'reachability.banner.addingDomain': '正在添加域名…',
  'reachability.banner.notNow': '暂不处理',
  'reachability.banner.otherWaysSummary': '其他方式 · 为什么？',
  'reachability.banner.domainSettings': '域名设置',
  'reachability.banner.autoSetupDisabled':
    '当前版本未启用自动可达性配置，请在「域名设置」中配置 {{address}}。',
  'reachability.banner.addAnyway': '仍然添加',
  'reachability.banner.couldNotAdd': '无法添加 {{address}}：{{detail}}',
  'reachability.banner.serverNoReason': '服务器未返回具体原因。',
  'reachability.banner.tryAgain': '重试',
  'reachability.banner.otherWaysLink': '查看其他可访问配置方式',
  'reachability.banner.details': '详情',
  'reachability.banner.liveAtPrefix': '已上线：',
  'reachability.banner.waitingForAnswer':
    '{{address}} 已完成配置，正在等待响应。DNS 生效可能需要几分钟。',
  'reachability.banner.addingAddress': '正在添加 {{address}}…',
  'reachability.banner.progressError': '无法查询配置进度：{{detail}}',
  'reachability.banner.noAnswer': '无响应。',
  'reachability.banner.addingStopped': '添加 {{address}} 已停止：{{state}}。',
} as const satisfies Record<keyof typeof enShieldReachability, string>
