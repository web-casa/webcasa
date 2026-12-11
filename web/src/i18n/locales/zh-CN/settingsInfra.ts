// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enSettingsInfra } from '../en/settingsInfra'

export const zhCNSettingsInfra = {
  // ── Settings → DNS (DnsPage, dns/*, dns-observability) ────────────────────
  'settingsDns.title': 'DNS 配置',
  'settingsDns.loadErrorTitle': '无法加载 DNS 解析器',
  'settingsDns.resourceResolvers': 'DNS 解析器',
  'settingsDns.alertRouting': 'DNS 告警通知去向',
  'settingsDns.summaryBadgeAria': '{{label}}：查看 {{node}}',
  'settingsDns.tabsAria': 'DNS 视图',
  'settingsDns.tab.overview': '总览',
  'settingsDns.tab.records': '解析记录',
  'settingsDns.tab.queries': '查询日志',
  'settingsDns.tab.testShort': '测试',
  'settingsDns.tab.testFull': '解析测试',
  'settingsDns.section.traffic': '流量统计',
  'settingsDns.section.recentQueries': '最近查询',
  'settingsDns.section.recentQueriesAside':
    '保留 24 小时 · 不记录转发至上游的域名',

  // dns-observability: validation & owner kinds
  'settingsDns.test.errNameRequired': '请输入要解析的名称',
  'settingsDns.test.errNameMax': 'DNS 名称长度不能超过 253 个字符',
  'settingsDns.test.errNameRegex': '仅支持字母、数字、连字符、下划线和点号',
  'settingsDns.ownerKind.environment': '环境',
  'settingsDns.ownerKind.serviceMember': '数据库成员',
  'settingsDns.ownerKind.serviceRole': '数据库角色',
  'settingsDns.ownerKind.deployment': '部署',
  'settingsDns.ownerKind.node': '节点',
  'settingsDns.ownerKind.static': '静态',

  // dns-observability: health & facets
  'settingsDns.health.working': '运行正常',
  'settingsDns.health.outOfDate': '记录已过期',
  'settingsDns.health.staleDefaultReason': '解析记录近期未能同步',
  'settingsDns.health.staleWhy':
    '{{node}} 当前使用旧版解析记录应答，新增或迁移的服务在该节点上可能无法解析。',
  'settingsDns.health.down': '已停止',
  'settingsDns.health.downDefaultReason': '解析器未运行',
  'settingsDns.health.downWhy':
    '在 {{node}} 的解析器恢复运行之前，该节点上的应用无法解析 *.temps.local 域名。',
  'settingsDns.health.agentTooOld': 'Agent 版本过旧',
  'settingsDns.health.agentTooOldWhy':
    '域名解析可能仍可工作，但该 Agent 无法上报查询日志和流量数据。',
  'settingsDns.health.notReporting': '未上报状态',
  'settingsDns.health.notReportingWhy':
    '在 {{node}} 的 Agent 恢复上报之前，Web.Casa 无法判断该节点上的域名解析是否正常。',
  'settingsDns.health.off': '已关闭',
  'settingsDns.health.nodeUnavailable': '节点不可用',
  'settingsDns.health.notNeeded': '无需启用',
  'settingsDns.health.notAvailableHere': '此节点不可用',
  'settingsDns.health.unsupportedWhy':
    '{{node}} 上的应用使用 Docker 自带 DNS，因此无法通过 *.temps.local 域名访问其他服务。',
  'settingsDns.health.notWorking': '未正常工作',
  'settingsDns.health.needsAttention': '需要关注',
  'settingsDns.health.noteOff': '集群 DNS 已关闭',
  'settingsDns.health.noteNoLocalResolver': '此控制平面不运行应用',
  'settingsDns.health.noteUnsupported':
    '此节点上的 Docker 运行环境不支持集群 DNS',
  'settingsDns.health.noteNodeInactive': '节点未处于活跃状态',

  // dns-observability: internal routing facet
  'settingsDns.routing.servedOnControlPlane': '应用网络网关',
  'settingsDns.routing.servedOnWorker': '网桥地址',
  'settingsDns.routing.serverControlPlane': '控制平面',
  'settingsDns.routing.serverWorker': '其 Agent',
  'settingsDns.routing.notChecked': '未检查',
  'settingsDns.routing.directOnPort80': '80 端口直连',
  'settingsDns.routing.noReasonReported': '未上报原因',
  'settingsDns.routing.directWhy':
    '对 *.temps.local 域名的访问可正常工作，但 {{node}} 未安装端口重定向：{{server}} 直接在 {{address}} 提供服务，因此占用了 {{servedOn}} 的 80 端口。一旦重定向规则可安装，服务将迁移至独立端口并释放 80 端口。',
  'settingsDns.routing.redirected': '已重定向',
  'settingsDns.routing.downWhyControlPlane':
    '控制平面上的容器无法调用 *.temps.local 域名：在其内部路由代理成功监听 {{address}} 之前，相关记录已暂时撤回。控制平面会持续重试，原因消除后将自动恢复。',
  'settingsDns.routing.downWhyWorker':
    '{{node}} 上的域名可以解析，但在其内部路由代理成功监听 {{address}} 之前，所有指向这些域名的 HTTP 请求都会失败。Agent 会持续重试，原因消除后将自动恢复。',
  'settingsDns.routing.notReported': '未上报',
  'settingsDns.routing.notReportedWhyControlPlane':
    '控制平面尚未上报其内部路由状态。',
  'settingsDns.routing.notReportedWhyWorker':
    '较旧版本的 Agent 或尚未接入覆盖网络的节点不会上报内部路由状态。',

  // dns-observability: summary
  'settingsDns.summary.nodes.one': '{{count}} 个节点',
  'settingsDns.summary.nodes.other': '{{count}} 个节点',
  'settingsDns.summary.andMore': '{{shown}}，以及另外 {{more}} 个节点',
  'settingsDns.summary.offLabel': '集群 DNS 已关闭',
  'settingsDns.summary.offDetail':
    '应用无法通过 *.temps.local 域名互相访问。请在下方开启集群 DNS。',
  'settingsDns.summary.routingDown': '{{nodes}}的内部路由不可用',
  'settingsDns.summary.lookupsDown': '{{nodes}}的域名解析不可用',
  'settingsDns.summary.internalDnsDown': '{{nodes}}的内部 DNS 未正常工作',
  'settingsDns.summary.routingDownDetail':
    '域名可以解析，但 {{names}} 上指向 *.temps.local 的 HTTP 请求失败。',
  'settingsDns.summary.lookupsDownDetail':
    '{{names}} 上的应用无法通过域名访问其他服务。',
  'settingsDns.summary.notAvailableOn': '{{nodes}}不可用',
  'settingsDns.summary.notAvailableDetail':
    '{{names}} 上的 Docker 运行在 Web.Casa 无法响应 DNS 的环境中，因此该处应用无法通过 *.temps.local 域名访问其他服务。',
  'settingsDns.summary.redirectMissingOn': '{{nodes}}缺少 80 端口重定向',
  'settingsDns.summary.redirectMissingDetail':
    '解析与请求均可正常工作，但 {{names}} 上的 Agent 占用了网桥地址的 80 端口。',
  'settingsDns.summary.needsAttention.one': '{{nodes}}需要关注',
  'settingsDns.summary.needsAttention.other': '{{nodes}}需要关注',
  'settingsDns.summary.mixedAttentionDetail':
    '集群 DNS 无法在 {{unavailable}} 上运行；请检查 {{other}}。',
  'settingsDns.summary.attentionDetail': '域名解析正常，但请检查 {{names}}。',
  'settingsDns.summary.noAppsLabel': '尚无运行应用的节点',
  'settingsDns.summary.noAppsDetail':
    '当工作节点运行应用时，解析器会自动启动。',
  'settingsDns.summary.workingAll': '所有节点运行正常',
  'settingsDns.summary.workingSome': '{{working}} / {{total}} 个节点运行正常',
  'settingsDns.summary.workingDetail':
    '应用可通过 *.temps.local 域名互相访问。',

  // dns-observability: outcome meanings, age, attribution
  'settingsDns.outcome.found': '已找到',
  'settingsDns.outcome.nxdomain': '域名不存在',
  'settingsDns.outcome.nodata': '域名存在，但没有 {{recordType}} 记录',
  'settingsDns.outcome.servfail': '解析器应答失败',
  'settingsDns.outcome.refused': '解析器拒绝应答',
  'settingsDns.outcome.failed': '解析查询失败',
  'settingsDns.age.never': '从未',
  'settingsDns.age.secondsAgo': '{{count}} 秒前',
  'settingsDns.age.minutesAgo': '{{count}} 分钟前',
  'settingsDns.age.hoursAgo': '{{count}} 小时前',
  'settingsDns.age.daysAgo': '{{count}} 天前',
  'settingsDns.askedBy.database': '数据库',

  // DnsOverview
  'settingsDns.overview.mainProxy': '主代理',
  'settingsDns.overview.fedLocally': '本地直接提供',
  'settingsDns.overview.listensOn': '监听地址',
  'settingsDns.overview.internalRoutingOn': '内部路由地址',
  'settingsDns.overview.version': '版本',
  'settingsDns.overview.recordsServed': '服务记录数',
  'settingsDns.overview.lastRecordSync': '上次记录同步',
  'settingsDns.overview.failedSyncs.one':
    '{{sync}} · 连续 {{count}} 次同步失败',
  'settingsDns.overview.failedSyncs.other':
    '{{sync}} · 连续 {{count}} 次同步失败',
  'settingsDns.overview.lastReport': '上次上报',
  'settingsDns.overview.droppedLogEntries': '高负载下丢弃的日志条数',
  'settingsDns.overview.lastError': '最近错误',
  'settingsDns.overview.testFromNode': '从 {{node}} 测试解析',
  'settingsDns.overview.queriesAndTraffic': '查询与流量',
  'settingsDns.overview.hideDetailsAria': '收起 {{node}} 的详情',
  'settingsDns.overview.showDetailsAria': '展开 {{node}} 的详情',
  'settingsDns.overview.nameLookups': '域名解析',
  'settingsDns.overview.internalRouting': '内部路由',
  'settingsDns.overview.why': '原因？',
  'settingsDns.overview.showNode': '查看 {{node}}',
  'settingsDns.overview.openAlertsAria': '活动告警',
  'settingsDns.overview.alertItem': '告警：{{title}} · {{when}}',
  'settingsDns.overview.nodesHeading': '节点',

  // DnsQueryLog
  'settingsDns.queryLog.forwardedNotLogged': '已转发域名（未记录）',
  'settingsDns.queryLog.colTime': '时间',
  'settingsDns.queryLog.colName': '域名',
  'settingsDns.queryLog.colResult': '结果',
  'settingsDns.queryLog.colLatency': '延迟',
  'settingsDns.queryLog.colAskedBy': '来源',
  'settingsDns.queryLog.colNode': '节点',
  'settingsDns.queryLog.loadErrorTitle': '无法加载 DNS 查询日志',
  'settingsDns.queryLog.resource': 'DNS 查询日志',
  'settingsDns.queryLog.filterNameAria': '名称包含',
  'settingsDns.queryLog.filterNamePlaceholder': '名称包含…',
  'settingsDns.queryLog.filterNodeAria': '节点',
  'settingsDns.queryLog.allNodes': '所有节点',
  'settingsDns.queryLog.filterResultAria': '结果',
  'settingsDns.queryLog.allResults': '全部结果',
  'settingsDns.queryLog.filterZoneAria': '区域',
  'settingsDns.queryLog.zoneAll': '内部与转发查询',
  'settingsDns.queryLog.zoneInternal': '*.temps.local',
  'settingsDns.queryLog.zoneExternal': '已转发',
  'settingsDns.queryLog.emptyFiltered': '没有符合筛选条件的查询记录',
  'settingsDns.queryLog.emptyTitle': '暂无查询记录',
  'settingsDns.queryLog.emptyDesc':
    '对 *.temps.local 域名的查询以及失败的转发查询会显示在此处，并保留 {{hours}} 小时。',
  'settingsDns.queryLog.emptyOffDesc':
    '请在“总览”中开启集群 DNS，开启后应用对 *.temps.local 域名的查询将显示在此处。',
  'settingsDns.queryLog.clearFilters': '清除筛选',
  'settingsDns.queryLog.goToOverview': '前往总览',
  'settingsDns.queryLog.tableAria': 'DNS 查询列表',
  'settingsDns.queryLog.paginationAria': 'DNS 查询日志分页',

  // DnsRecordsTable
  'settingsDns.records.copyName': '复制域名',
  'settingsDns.records.colName': '域名',
  'settingsDns.records.colTarget': '目标',
  'settingsDns.records.colOwner': '归属',
  'settingsDns.records.colNode': '节点',
  'settingsDns.records.colUpdated': '最近更新',
  'settingsDns.records.colActions': '操作',
  'settingsDns.records.controlPlane': '控制平面',
  'settingsDns.records.ownerNodeFallback': '节点',
  'settingsDns.records.testAria': '测试 {{fqdn}}',
  'settingsDns.records.testButton': '测试',
  'settingsDns.records.loadErrorTitle': '无法加载 DNS 记录',
  'settingsDns.records.resource': 'DNS 记录',
  'settingsDns.records.searchAria': '搜索记录',
  'settingsDns.records.searchPlaceholder': '搜索域名…',
  'settingsDns.records.ownerAria': '归属类型',
  'settingsDns.records.allOwners': '所有归属',
  'settingsDns.records.nodeAria': '节点',
  'settingsDns.records.allNodes': '所有节点',
  'settingsDns.records.emptyFiltered': '没有符合筛选条件的记录',
  'settingsDns.records.emptyTitle': '暂无解析记录',
  'settingsDns.records.emptyDesc':
    '环境、数据库和节点部署完成后，这里会自动生成对应的解析记录，例如 production.shop.temps.local。',
  'settingsDns.records.clearFilters': '清除筛选',
  'settingsDns.records.tableAria': 'DNS 解析记录',
  'settingsDns.records.paginationAria': 'DNS 记录分页',

  // DnsTestResolution
  'settingsDns.test.resultAria': '解析结果',
  'settingsDns.test.answeredInternalZone': ' · 由内部区域应答',
  'settingsDns.test.askedAs': ' · 请求身份：{{caller}}',
  'settingsDns.test.answersAria': '解析应答',
  'settingsDns.test.colName': '名称',
  'settingsDns.test.colType': '类型',
  'settingsDns.test.colAnswer': '应答值',
  'settingsDns.test.colTtl': 'TTL',
  'settingsDns.test.noRecords': '{{name}} 没有 {{recordType}} 记录',
  'settingsDns.test.selectedProject': '所选项目',
  'settingsDns.test.openInternalAccess': '打开 {{project}} 的内部访问设置',
  'settingsDns.test.accessAllowedTitle': '允许访问',
  'settingsDns.test.accessAllowedProjectDetail':
    '{{owner}} 允许 {{caller}} 的所有环境访问此地址。',
  'settingsDns.test.accessSomeEnvsTitle': '仅部分环境可访问',
  'settingsDns.test.accessSomeEnvsDetail':
    '{{owner}} 仅允许 {{caller}} 的部分环境访问此地址，其他环境将收到 403。',
  'settingsDns.test.accessRefusedTitle': '调用将返回 403',
  'settingsDns.test.accessRefusedProjectDetail':
    '域名可正常解析，但 {{owner}} 属于其他项目。在 {{targetProject}} 于“内部访问”中授权之前，内部代理会拒绝 {{caller}} 的请求。',
  'settingsDns.test.accessAllowedSandboxDetail':
    '{{owner}} 允许沙箱 {{sandboxId}} 通过明文 HTTP 访问此地址。',
  'settingsDns.test.accessRefusedSandboxDetail':
    '在 {{targetProject}} 于“内部访问”中添加该调用方之前，内部代理会拒绝沙箱 {{sandboxId}} 的请求。',
  'settingsDns.test.nodeOptionWithStatus': '{{node}}（{{status}}）',
  'settingsDns.test.nodeOptionLookupsDown': '{{node}}（解析已停止）',
  'settingsDns.test.fieldName': '名称',
  'settingsDns.test.fieldType': '记录类型',
  'settingsDns.test.fieldFromNode': '发起节点',
  'settingsDns.test.fieldAsProject': '以项目身份',
  'settingsDns.test.projectAny': '任意（节点自身）',
  'settingsDns.test.fieldAsSandbox': '以沙箱身份',
  'settingsDns.test.sandboxNone': '无',
  'settingsDns.test.resolving': '正在解析…',
  'settingsDns.test.resolve': '解析',
  'settingsDns.test.errorTitle': '无法解析该名称',
  'settingsDns.test.errorFallback': '解析器未作出应答。',

  // DnsTraffic
  'settingsDns.traffic.range1h': '最近 1 小时',
  'settingsDns.traffic.range6h': '最近 6 小时',
  'settingsDns.traffic.range24h': '最近 24 小时',
  'settingsDns.traffic.range7d': '最近 7 天',
  'settingsDns.traffic.seriesQueries': '查询次数',
  'settingsDns.traffic.seriesServfail': 'SERVFAIL 与错误',
  'settingsDns.traffic.loadErrorTitle': '无法加载 DNS 流量数据',
  'settingsDns.traffic.resource': 'DNS 流量',
  'settingsDns.traffic.nodeAria': '节点',
  'settingsDns.traffic.rangeAria': '时间范围',
  'settingsDns.traffic.statInternal': '内部查询数',
  'settingsDns.traffic.statFailureRate': '失败率',
  'settingsDns.traffic.statNxdomainRate': 'NXDOMAIN 比例',
  'settingsDns.traffic.statForwarded': '转发查询数',
  'settingsDns.traffic.chartByOutcome': '内部查询结果分布',
  'settingsDns.traffic.chartNxdomainRate': 'NXDOMAIN 比例',
  'settingsDns.traffic.emptyRange': '此时间范围内无查询记录',

  // ── Cluster DNS Card & Coverage ───────────────────────────────────────────
  'settingsClusterDns.title': '集群 DNS',
  'settingsClusterDns.experimental': '（实验性）',
  'settingsClusterDns.loadErrorTitle': '加载设置失败',
  'settingsClusterDns.loadErrorDesc':
    '服务器返回了错误。请查看控制台日志或联系管理员。',
  'settingsClusterDns.toastEnabled': '已启用集群 DNS',
  'settingsClusterDns.toastDisabled': '已禁用集群 DNS',
  'settingsClusterDns.descriptionPrefix': '允许应用在任意节点上通过 ',
  'settingsClusterDns.descriptionMiddle':
    ' 域名访问其他服务——例如无论托管 Postgres 集群的成员运行在哪个节点，都可通过 ',
  'settingsClusterDns.descriptionSuffix': ' 访问。',
  'settingsClusterDns.warningTitle': '集群级全局设置',
  'settingsClusterDns.warningDesc':
    '错误的 DNS 配置可能导致整个集群的服务发现中断。修改前后请先确认节点与应用的健康状态。',
  'settingsClusterDns.enableLabel': '启用集群 DNS',
  'settingsClusterDns.enableHelp':
    '在每个节点上启动解析器，并将其设为此后新建应用容器的首选域名服务器。无需重启。已在运行的应用会保留原有配置，直到重新部署；数据库无需此项。首个工作节点加入时会自动开启（除非您已在此处手动指定）。',
  'settingsClusterDns.redeployErrorTitle': '启动重新部署失败',
  'settingsClusterDns.redeploySkipped': '{{name}} 未重新部署：{{reason}}',
  'settingsClusterDns.redeployStarted': '正在重新部署 {{name}}',
  'settingsClusterDns.runningOn': '运行于 {{hosts}}',
  'settingsClusterDns.redeployButton': '重新部署',
  'settingsClusterDns.coverageLoadError': '无法检查哪些应用正在使用解析器。',
  'settingsClusterDns.coverageHeading': '尚未使用解析器的应用',
  'settingsClusterDns.coverageAllOkPrefix': '所有运行中的应用都已能解析 ',
  'settingsClusterDns.coverageAllOkSuffix': ' 域名。',
  'settingsClusterDns.coverageStalePrefix':
    '这些应用是在启用集群 DNS 之前启动的，而容器会一直沿用创建时的域名服务器配置。在重新部署之前，它们无法解析 ',
  'settingsClusterDns.coverageStaleSuffix': ' 域名。',
  'settingsClusterDns.staleAlertTitle': '重新部署以按名称访问服务',
  'settingsClusterDns.redeployEnv': '重新部署 {{environment}}',
  'settingsClusterDns.settingsLink': '集群 DNS 设置',
  'settingsClusterDns.hosts.controlPlane': '控制平面',
  'settingsClusterDns.hosts.unknown': '未知主机',
  'settingsClusterDns.hosts.comma': '、',
  'settingsClusterDns.hosts.listJoin': '{{items}} 和 {{last}}',
  'settingsClusterDns.staleBanner.single':
    '{{environment}} 环境是在启用集群 DNS 之前启动的，因此无法通过 *.temps.local 域名访问其他服务（例如数据库的内部主机名）。请重新部署该环境以修复此问题。',
  'settingsClusterDns.staleBanner.multiple':
    '{{environments}} 环境是在启用集群 DNS 之前启动的，因此无法通过 *.temps.local 域名访问其他服务（例如数据库的内部主机名）。请重新部署这些环境以修复此问题。',

  // ── Settings → Docker registry ────────────────────────────────────────────
  'settingsRegistry.title': 'Docker 镜像仓库',
  'settingsRegistry.savedToast': 'Docker 镜像仓库设置已保存',
  'settingsRegistry.cardTitle': 'Docker 镜像仓库配置',
  'settingsRegistry.cardDesc': '为部署配置外部 Docker 镜像仓库',
  'settingsRegistry.enableLabel': '启用外部镜像仓库',
  'settingsRegistry.enableDesc': '使用自定义 Docker 镜像仓库替代 Docker Hub',
  'settingsRegistry.accessibilityNotice':
    '请确保部署环境能够访问该镜像仓库 URL。凭据会安全加密存储，且不会在 API 响应中暴露。',
  'settingsRegistry.urlLabel': '镜像仓库 URL',
  'settingsRegistry.urlHelp':
    'Docker 镜像仓库的完整 URL（例如 https://registry.example.com 或 https://private.azurecr.io）',
  'settingsRegistry.usernameLabel': '用户名',
  'settingsRegistry.usernamePlaceholder': 'your-username',
  'settingsRegistry.usernameHelp': '镜像仓库认证用户名',
  'settingsRegistry.passwordLabel': '密码 / 令牌',
  'settingsRegistry.passwordHelp':
    '镜像仓库密码或 API 令牌。若显示为掩码（••••••••），表示已保存。',
  'settingsRegistry.tlsVerifyLabel': '验证 TLS 证书',
  'settingsRegistry.tlsVerifyDesc': '校验证书有效性（生产环境推荐开启）',
  'settingsRegistry.tlsDisabledWarning':
    '⚠️ 已禁用 TLS 证书验证。仅建议在测试环境或开发环境的自签名证书场景下使用。',
  'settingsRegistry.caCertLabel': 'CA 证书（可选）',
  'settingsRegistry.caCertHelp':
    '适用于自签名或私有镜像仓库的 PEM 编码 CA 证书，请包含 BEGIN/END CERTIFICATE 行。',
  'settingsRegistry.tipsTitle': '使用提示：',
  'settingsRegistry.tipDockerHubTitle': 'Docker Hub：',
  'settingsRegistry.tipDockerHubBody': '留空 URL 或填写 https://docker.io',
  'settingsRegistry.tipPrivateTitle': '私有镜像仓库：',
  'settingsRegistry.tipPrivateBody':
    '填写完整 URL（例如 https://registry.mycompany.com）',
  'settingsRegistry.tipSelfSignedTitle': '自签名证书：',
  'settingsRegistry.tipSelfSignedBody':
    '提供 CA 证书，测试场景下也可选择关闭 TLS 验证',
  'settingsRegistry.tipAcrTitle': 'Azure Container Registry：',
  'settingsRegistry.tipAcrBody':
    '使用 https://[name].azurecr.io 并配合服务主体凭据',
  'settingsRegistry.tipEcrTitle': 'Amazon ECR：',
  'settingsRegistry.tipEcrBody':
    '使用类似 https://[account-id].dkr.ecr.[region].amazonaws.com 的 URL 并配合 AWS 凭据',
  'settingsRegistry.disabledNotice':
    '外部 Docker 镜像仓库当前已禁用。启用后即可在部署中使用自定义镜像仓库。',
  'settingsRegistry.mirror.title': '镜像加速 / 前缀代理',
  'settingsRegistry.mirror.descPrefix':
    '将 Web.Casa 构建所依赖的基础镜像（例如 autopack 生成的 ',
  'settingsRegistry.mirror.descSuffix':
    ' 等）路由至改写 Docker Hub 引用的内部镜像仓库，而不是直接匿名从 docker.io 拉取。',
  'settingsRegistry.mirror.prefixLabel': '前缀',
  'settingsRegistry.mirror.exampleMiddle': ' 将改写为 ',
  'settingsRegistry.mirror.exampleSuffix':
    '。留空则默认直接从 docker.io 匿名拉取。',
  'settingsRegistry.mirror.infoBeforeStrong':
    '大多数运维人员不需要此项：如果你的内部镜像仓库支持作为 Docker ',
  'settingsRegistry.mirror.infoStrong': '直通缓存（pull-through cache）',
  'settingsRegistry.mirror.infoAfterStrong':
    '（mirror 协议），请直接在 Docker 守护进程中配置（在 ',
  'settingsRegistry.mirror.infoIn': ' 中设置 ',
  'settingsRegistry.mirror.infoBeforeLink':
    '）——无需修改 Web.Casa 配置，且同时覆盖非 Web.Casa 生成的镜像。仅当你的镜像仓库是无法支持 mirror 协议的路径前缀反向代理时，才填写上方前缀。两种方案详见 ',
  'settingsRegistry.mirror.infoLink': '配置 Docker 镜像加速',
  'settingsRegistry.mirror.infoAfterLink': '。',

  // ── Settings → Disk monitoring ────────────────────────────────────────────
  'settingsDisk.title': '磁盘监控',
  'settingsDisk.savedToast': '磁盘监控设置已保存',
  'settingsDisk.cardTitle': '磁盘空间告警',
  'settingsDisk.cardDesc': '配置服务器磁盘空间不足时的告警规则',
  'settingsDisk.enableLabel': '启用磁盘空间告警',
  'settingsDisk.enableDesc': '当磁盘使用率超过阈值时接收通知',
  'settingsDisk.thresholdLabel': '告警阈值',
  'settingsDisk.thresholdAria': '磁盘空间告警阈值百分比',
  'settingsDisk.thresholdHelp': '当磁盘使用率达到此百分比时触发告警。推荐：80%',
  'settingsDisk.thresholdWarning':
    '将阈值设置过高（90%+）可能导致在故障发生前没有足够时间清理磁盘空间。',
  'settingsDisk.intervalLabel': '检查间隔',
  'settingsDisk.intervalPlaceholder': '选择间隔',
  'settingsDisk.intervalHelp': '检查磁盘空间使用率的频率',
  'settingsDisk.interval.60': '1 分钟',
  'settingsDisk.interval.300': '5 分钟',
  'settingsDisk.interval.600': '10 分钟',
  'settingsDisk.interval.1800': '30 分钟',
  'settingsDisk.interval.3600': '1 小时',
  'settingsDisk.monitorPathLabel': '监控路径（可选）',
  'settingsDisk.monitorPathPlaceholder': '留空以监控所有磁盘',
  'settingsDisk.monitorPathHelp':
    '限定仅监控指定路径所在磁盘，或留空以监控所有已挂载磁盘（推荐）',

  // ── Settings → Metrics monitoring & Analytics retention ───────────────────
  'settingsMonitoring.title': '指标与监控',
  'settingsMonitoring.savedToast': '监控设置已保存',
  'settingsMonitoring.geoKeyRemovedToast':
    '已移除 MaxMind 许可证密钥，后续刷新将使用内置数据库',
  'settingsMonitoring.unit.hours': '小时',
  'settingsMonitoring.unit.days': '天',
  'settingsMonitoring.unit.years': '年',
  'settingsMonitoring.unit.MiB': 'MiB',
  'settingsMonitoring.unit.linesPerSec': '行/秒',
  'settingsMonitoring.unit.kibPerSec': 'KiB/s',

  // Geo status helpers
  'settingsMonitoring.geo.sourceMaxmind': 'MaxMind（许可证密钥）',
  'settingsMonitoring.geo.sourceBundled': '随仓库附带的内置副本',
  'settingsMonitoring.geo.sourceUnknown': '未知来源',
  'settingsMonitoring.geo.unavailableHeadline': '地理位置数据库状态不可用',
  'settingsMonitoring.geo.unavailableDetail':
    '服务器未上报地理位置数据库状态。请重启服务或查看服务端日志。',
  'settingsMonitoring.geo.neverRunHeadline': '尚未执行过刷新',
  'settingsMonitoring.geo.neverRunDetail':
    '定时任务每 {{hours}} 小时检查一次。在此之前，查询将使用磁盘上现有的数据库。',
  'settingsMonitoring.geo.lastUpdated': '上次更新于 {{date}}',
  'settingsMonitoring.geo.neverUpdated': '此实例从未更新过',
  'settingsMonitoring.geo.skippedHeadline': '自动刷新未运行',
  'settingsMonitoring.geo.skippedDetail':
    '未配置 MaxMind 许可证密钥，因此定时检查（每 {{hours}} 小时）不会下载更新——查询将继续使用磁盘上现有数据库（{{refreshed}}）。在下方添加许可证密钥即可启用自动刷新。',
  'settingsMonitoring.geo.errorHeadline': '上次刷新检查失败',
  'settingsMonitoring.geo.downloadedHeadline': '数据库下载自 {{source}}',
  'settingsMonitoring.geo.checkedDetail':
    '检查时间：{{checkedAt}}，{{refreshed}}。每 {{hours}} 小时刷新一次；已缓存的查询结果在 {{days}} 天后过期。',

  // Metrics collection section
  'settingsMonitoring.collection.title': '指标采集',
  'settingsMonitoring.collection.desc':
    '从数据库、容器和节点采集资源与性能指标，用于告警和仪表盘展示。请在各服务详情页单独开启监控——此处设置用于调整采集频率与数据保留策略。',
  'settingsMonitoring.collection.backendTitle': '存储后端',
  'settingsMonitoring.collection.backendDescBeforeEm':
    '仅当此处选择 ClickHouse ',
  'settingsMonitoring.collection.backendDescEm': '并且',
  'settingsMonitoring.collection.backendDescBetween': ' 服务器已设置 ',
  'settingsMonitoring.collection.backendDescAfter':
    ' 环境变量时才会使用 ClickHouse；否则指标将回退写入 TimescaleDB。切换后端需重启服务器后生效。',
  'settingsMonitoring.collection.activeBadge': '当前生效：{{store}}',
  'settingsMonitoring.collection.mismatchTitle': '已配置的后端未生效',
  'settingsMonitoring.collection.mismatchPart1': '指标存储已设为 ',
  'settingsMonitoring.collection.mismatchPart2': '，但服务器上的 ',
  'settingsMonitoring.collection.mismatchPart3':
    ' 环境变量未完整配置，因此指标当前仍写入 ',
  'settingsMonitoring.collection.mismatchPart4':
    '。请在控制平面配置 ClickHouse 环境变量并重启，或将存储切换回 TimescaleDB 以消除此警告。',

  // Telemetry compression section
  'settingsMonitoring.compression.title': '遥测数据压缩',
  'settingsMonitoring.compression.desc':
    '在不可变代理请求日志与 OpenTelemetry Span 的活跃写入窗口结束后，自动压缩以节省磁盘空间。',
  'settingsMonitoring.compression.badgeClickhouse': 'ClickHouse · 自动压缩',
  'settingsMonitoring.compression.badgeTimescale': 'TimescaleDB · 定时压缩',
  'settingsMonitoring.compression.autoTitle': '压缩已自动管理',
  'settingsMonitoring.compression.autoDesc':
    'ClickHouse 会在写入与合并数据分片时自动使用按列优化的 Delta、Gorilla 和 ZSTD 编解码器进行压缩，无需手动调整基于时长的压缩延迟。',
  'settingsMonitoring.compression.proxyLabel': '代理日志压缩延迟',
  'settingsMonitoring.compression.proxyHelp':
    '当已关闭的代理日志分块中最新记录达到此时长后触发压缩。压缩不会删除日志。默认 24 小时，最长 30 天。',
  'settingsMonitoring.compression.spansLabel': 'OTel Span 压缩延迟',
  'settingsMonitoring.compression.spansHelp':
    '当已关闭的 Span 分块中最新记录达到此时长后触发压缩。压缩不会删除链路数据。默认 24 小时，最长 90 天。',
  'settingsMonitoring.compression.errRequired': '请输入压缩延迟',
  'settingsMonitoring.compression.errMin1Hour': '最小 1 小时',
  'settingsMonitoring.compression.errMax720Hours': '最大 720 小时',
  'settingsMonitoring.compression.errMax2160Hours': '最大 2160 小时',
  'settingsMonitoring.compression.footerNote':
    '请将延迟设在常规迟到数据窗口之外。较小的值可更早回收磁盘空间；较大的值可将更多近期分块保留在行存中，便于实时排查查询。',

  // Scrape interval section
  'settingsMonitoring.scrape.title': '采集间隔',
  'settingsMonitoring.scrape.desc':
    'MetricsScraper 从所有数据源采集指标的频率。较短间隔可提供更高精度，但会增加存储占用。',
  'settingsMonitoring.scrape.intervalLabel': '间隔',
  'settingsMonitoring.scrape.opt15': '15 秒',
  'settingsMonitoring.scrape.opt30': '30 秒（默认）',
  'settingsMonitoring.scrape.opt60': '60 秒',
  'settingsMonitoring.scrape.help':
    '控制 Web.Casa 采样 CPU、内存、数据库、容器和节点指标的频率。较短间隔可展示更精细的变化，但会产生更多原始指标记录。',

  // Data retention section
  'settingsMonitoring.retention.title': '数据保留',
  'settingsMonitoring.retention.desc':
    '控制资源指标、代理请求日志、链路追踪、OpenTelemetry 日志和 OpenTelemetry 指标的保留时长。',
  'settingsMonitoring.retention.allTelemetry': '全部遥测数据',
  'settingsMonitoring.retention.warningTitle': '保留策略会永久删除过期数据',
  'settingsMonitoring.retention.warningDesc':
    '每项数值都是针对单张表或单个聚合层级的独立策略。缩短保留窗口后，超出该时长的数据将在下一次后台策略运行时被删除。压缩与之不同：压缩仅减少存储占用，不会删除记录。',
  'settingsMonitoring.retention.resourceTitle': '资源指标',
  'settingsMonitoring.retention.resourceDesc':
    '供服务和节点仪表盘使用的原始采样与汇总数据。',
  'settingsMonitoring.retention.clickhouseTtlTitle':
    'ClickHouse 保留期由表 TTL 管理',
  'settingsMonitoring.retention.clickhouseTtlDesc':
    '资源指标记录保留 90 天，并在查询时动态计算汇总。超过 90 天的记录会被永久删除。',
  'settingsMonitoring.retention.rawLabel': '原始数据（天）',
  'settingsMonitoring.retention.rawDesc':
    '按所选采集间隔保存每条原始采样点，用于展示精细的近期图表和精确的故障排查。',
  'settingsMonitoring.retention.rawHelp':
    '超过此时长的原始采样将被永久删除，小时级和天级汇总仍会保留。范围 1–30 天，默认 7 天。',
  'settingsMonitoring.retention.hourlyLabel': '小时级汇总（天）',
  'settingsMonitoring.retention.hourlyDesc':
    '为每项指标生成小时级聚合数据，在原始采样清理后保留中期趋势。',
  'settingsMonitoring.retention.hourlyHelp':
    '超过此时长的小时级聚合将被永久删除，天级汇总仍会保留。范围 7–365 天，默认 90 天。',
  'settingsMonitoring.retention.dailyLabel': '天级汇总（年）',
  'settingsMonitoring.retention.dailyDesc':
    '为每项指标生成天级聚合数据，用于容量规划、周期性分析与长期历史趋势。',
  'settingsMonitoring.retention.dailyHelp':
    '超过此时长的天级聚合将被永久删除。这是保留时间最长的指标层级。范围 1–10 年，默认 2 年。',
  'settingsMonitoring.retention.errMin1Day': '最小 1 天',
  'settingsMonitoring.retention.errMax30Days': '最大 30 天',
  'settingsMonitoring.retention.errMin7Days': '最小 7 天',
  'settingsMonitoring.retention.errMax365Days': '最大 365 天',
  'settingsMonitoring.retention.errMin1Year': '最小 1 年',
  'settingsMonitoring.retention.errMax10Years': '最大 10 年',
  'settingsMonitoring.retention.errMax3650Days': '最大 3650 天',
  'settingsMonitoring.retention.estimateIngestTitle': '预估指标写入量',
  'settingsMonitoring.retention.estimateStorageTitle': '预估指标存储占用',
  'settingsMonitoring.retention.estimateUnavailable':
    '由于无法加载已监控服务数量，暂时无法计算预估值。',
  'settingsMonitoring.retention.estimatePrefix': '约 ',
  'settingsMonitoring.retention.estimateMbPerDay': '{{mb}} MB/天',
  'settingsMonitoring.retention.estimateBody.one':
    ' 的原始指标数据（按 {{count}} 个已监控服务、每个服务 {{metrics}} 项指标、每 {{interval}} 秒采集一次估算）。',
  'settingsMonitoring.retention.estimateBody.other':
    ' 的原始指标数据（按 {{count}} 个已监控服务、每个服务 {{metrics}} 项指标、每 {{interval}} 秒采集一次估算）。',
  'settingsMonitoring.retention.estimateClickhouseSuffix':
    '此为 ClickHouse 压缩前的写入量，实际磁盘占用取决于编解码器和标签基数。',
  'settingsMonitoring.retention.estimateTimescaleSuffix':
    '小时级与天级汇总大约会增加 5% 的额外开销。',

  // Logs and traces subsection
  'settingsMonitoring.logsTraces.title': '日志与链路追踪',
  'settingsMonitoring.logsTraces.desc':
    '每种遥测信号都有独立的表和保留窗口，因此高吞吐的请求日志可以比链路追踪或应用遥测更早清理。当前生效的存储后端会在后台永久删除过期记录。',
  'settingsMonitoring.logsTraces.chAlertTitle': 'ClickHouse 变更仅对新数据生效',
  'settingsMonitoring.logsTraces.chAlertDesc':
    '代理日志、Span 和指标点存储在 ClickHouse 中，每条记录保留其写入时生效的过期策略。新设置仅应用于保存后收到的数据，已有记录仍按原计划过期。',
  'settingsMonitoring.logsTraces.proxyLabel': '代理请求日志',
  'settingsMonitoring.logsTraces.proxyDesc':
    '为反向代理处理的每个 HTTP 请求保存一条独立日志，用于排查流量、状态码和慢请求。',
  'settingsMonitoring.logsTraces.proxyHelp':
    '超过此时长的代理日志记录将被永久删除。范围 1–3650 天，默认 30 天。',
  'settingsMonitoring.logsTraces.spansLabel': 'OTel Span / 链路追踪',
  'settingsMonitoring.logsTraces.spansDesc':
    '保存收到的每条 OTel Span，用于还原调用瀑布图、追踪跨服务请求，并查看耗时、错误、事件和属性。',
  'settingsMonitoring.logsTraces.spansHelp':
    '超过此时长的 Span 将被永久删除，并从链路搜索和详情视图中消失。范围 1–3650 天，默认 90 天。',
  'settingsMonitoring.logsTraces.otelLogsLabel': 'OTel 日志记录',
  'settingsMonitoring.logsTraces.otelLogsDesc':
    '保存通过 OTLP 接收的每条结构化日志，包含严重级别、正文、属性和链路关联。此项不控制 Docker 容器日志文件。',
  'settingsMonitoring.logsTraces.otelLogsHelp':
    '超过此时长的 OTel 日志记录将被永久删除。范围 1–3650 天，默认 90 天。',
  'settingsMonitoring.logsTraces.containerLogsLabel': '容器日志',
  'settingsMonitoring.logsTraces.containerLogsDesc':
    '从部署和数据库容器收集的 stdout/stderr：磁盘或对象存储上的分块文件与嵌入式 Turso 目录元数据行。',
  'settingsMonitoring.logsTraces.containerLogsHelp':
    '超过此时长的分块每小时标记一次删除，并在 1 小时宽限期后移除文件。范围 1–3650 天，默认 30 天。',
  'settingsMonitoring.logsTraces.cacheLabel': '容器日志读取缓存',
  'settingsMonitoring.logsTraces.cacheDesc':
    '在数据目录下保留的磁盘空间，用于缓存最近读取的分块数据、块索引和布隆过滤器，避免检索对象存储时重复下载。',
  'settingsMonitoring.logsTraces.cacheHelp':
    '保存后 1 分钟内生效；调小上限会立即触发淘汰。范围 64 MiB–1 TiB，默认 2048。',
  'settingsMonitoring.logsTraces.cacheErrMin': '最小 64 MiB',
  'settingsMonitoring.logsTraces.cacheErrMax': '最大 1 TiB',
  'settingsMonitoring.logsTraces.headBufferLabel': '容器日志头部缓冲区',
  'settingsMonitoring.logsTraces.perContainerBadge': '单容器',
  'settingsMonitoring.logsTraces.headBufferDesc':
    '每个容器在封存为分块前暂存于内存（及预写日志）中的未封存日志行。缓冲区越大，分块越少且体积越大；越小则内存上限越紧凑。',
  'settingsMonitoring.logsTraces.headBufferHelp':
    '保存后 1 分钟内对新采集的日志生效。范围 1–256 MiB，默认 8。',
  'settingsMonitoring.logsTraces.headBufferErrMin': '最小 1 MiB',
  'settingsMonitoring.logsTraces.headBufferErrMax': '最大 256 MiB',
  'settingsMonitoring.logsTraces.ingestBudgetLabel': '容器日志采集配额',
  'settingsMonitoring.logsTraces.ingestBudgetDesc':
    '单个容器允许保存的最高日志速率。超出的日志行会被丢弃，同时在该容器日志中写入提示并在“日志”页面标记为已限流。允许最多 10 秒的突发配额，以便短时尖峰日志完整通过。',
  'settingsMonitoring.logsTraces.ingestBudgetKibAria':
    '容器日志采集配额（KiB/秒）',
  'settingsMonitoring.logsTraces.ingestBudgetHelp':
    '保存后 1 分钟内应用于运行中的容器。填 0 表示不限制；默认 250 行/秒和 256 KiB/s。项目或托管服务可在各自设置中覆盖此项。',
  'settingsMonitoring.logsTraces.ingestErrMin0': '最小 0（不限制）',
  'settingsMonitoring.logsTraces.ingestErrMaxLines': '最大 1,000,000',
  'settingsMonitoring.logsTraces.ingestErrMaxKib': '最大 1 GiB/s',
  'settingsMonitoring.logsTraces.otelMetricsLabel': 'OTel 指标点',
  'settingsMonitoring.logsTraces.otelMetricsDesc':
    '保存由 OpenTelemetry SDK 和 Collector 发送的应用指标点，与上方 Web.Casa 采集的资源指标相互独立。',
  'settingsMonitoring.logsTraces.otelMetricsHelp':
    '超过此时长的 OTel 指标点将被永久删除。范围 1–3650 天，默认 90 天。',

  // Analytics data retention section & analytics-retention.ts
  'settingsMonitoring.analytics.title': '分析数据保留',
  'settingsMonitoring.analytics.desc':
    '控制页面浏览、错误事件、访客记录与已存储 IP 地址的保留时长。策略每小时同步一次，数据库与后台任务会异步清理过期数据。',
  'settingsMonitoring.analytics.keepPlaceholder': '永久保留',
  'settingsMonitoring.analytics.optionalRangeHelp':
    '留空则永久保留此类数据。范围 1–3650 天。',
  'settingsMonitoring.analytics.requiredRangeHelp': '范围 1–3650 天。',
  'settingsMonitoring.analytics.defaultKeep': '默认：永久保留。',
  'settingsMonitoring.analytics.defaultDays': '默认：{{days}} 天。',
  'settingsMonitoring.analytics.footerNote':
    '缩短窗口会永久删除超出该时长的数据。将可选窗口留空可无限期保留该类数据。已存储的 IP 地址仅在不再被任何记录引用且整个窗口期内未被查询过时才会被删除；仍在使用的 IP 会一直保留。',
  'settingsMonitoring.analytics.eventsLabel': '页面浏览与事件',
  'settingsMonitoring.analytics.eventsDesc':
    '原始页面浏览和自定义事件，包括地理位置和 IP 地址引用。默认 365 天，请按需调整。同时适用于 PostgreSQL 和 ClickHouse。策略每小时同步一次；ClickHouse 在后台异步合并时移除过期行，因此实际删除时间可能略晚于所选窗口。',
  'settingsMonitoring.analytics.errorEventsLabel': '错误事件',
  'settingsMonitoring.analytics.errorEventsDesc':
    '单次错误发生记录。错误分组及其计数器仍会保留。',
  'settingsMonitoring.analytics.visitorsLabel': '访客',
  'settingsMonitoring.analytics.visitorsDesc':
    '超过此时长未再访问的访客及其会话回放会被自动删除。启用 ClickHouse 时，其事件会从两个数据库中同时移除；若 ClickHouse 失败则会保留该访客以便重试。仅使用 PostgreSQL 时，事件会解除关联并保留至其自身过期。错误事件和请求日志沿用各自的保留策略，此项并非擦除所有访客数据，也不提供手动删除访客操作。',
  'settingsMonitoring.analytics.ipLabel': '已存储的 IP 地址',
  'settingsMonitoring.analytics.ipDesc':
    '当某个 IP 地址不再被任何事件、访客、日志或审计记录引用，且超过此时长未被查询过时，它将被删除。该删除绝不会早于代理日志保留期，因为 PostgreSQL 之外保存的请求日志仍可能指向它。',
  'settingsMonitoring.analytics.errRequired': '必须设置保留窗口',
  'settingsMonitoring.analytics.errRange': '必须为 1 到 3650 之间的整数天',

  // Geolocation database section
  'settingsMonitoring.geo.sectionTitle': '地理位置数据库',
  'settingsMonitoring.geo.sectionDesc':
    '保持 MaxMind GeoLite2 城市数据库为最新版本。配置免费的 MaxMind 许可证密钥后，Web.Casa 会自动下载最新版本；未配置时将回退使用随仓库发布的内置副本，其时效仅与发行版同步。',
  'settingsMonitoring.geo.lastRefreshFailedTitle': '上次刷新失败',
  'settingsMonitoring.geo.noReasonRecorded':
    '未记录具体原因，请查看服务端日志。',
  'settingsMonitoring.geo.previousDbStillUsed':
    '当前仍在使用先前下载的数据库提供查询。',
  'settingsMonitoring.geo.licenseKeyLabel': 'MaxMind 许可证密钥',
  'settingsMonitoring.geo.licenseKeyHelpPrefix': '可在 ',
  'settingsMonitoring.geo.licenseKeyHelpSuffix':
    ' 免费创建。密钥加密存储，保存后不再显示。',
  'settingsMonitoring.geo.licenseKeySavedPlaceholder': '留空以保留当前密钥',
  'settingsMonitoring.geo.licenseKeyEmptyPlaceholder':
    '未配置密钥 — 将使用内置数据库',
  'settingsMonitoring.geo.removingKey': '正在移除…',
  'settingsMonitoring.geo.removeKey': '移除已保存密钥',
  'settingsMonitoring.geo.refreshIntervalLabel': '刷新间隔',
  'settingsMonitoring.geo.refreshIntervalDesc':
    '定时任务重新下载数据库的频率。MaxMind 每周发布两次 GeoLite2 更新。',
  'settingsMonitoring.geo.refreshIntervalHelp':
    '留空使用默认值 24 小时。范围 1–8760。',
  'settingsMonitoring.geo.refreshIntervalErr':
    '必须为 1–8760 小时，或留空以使用默认值',
  'settingsMonitoring.geo.staleLookupLabel': '查询结果缓存时长',
  'settingsMonitoring.geo.staleLookupDesc':
    '超过此时长的 IP → 位置缓存记录将在下次查询时重新解析，从而避免重新分配到其他城市的 IP 继续上报旧位置。',
  'settingsMonitoring.geo.staleLookupHelp':
    '留空使用默认值 30 天。范围 1–3650。',
  'settingsMonitoring.geo.staleLookupErr':
    '必须为 1–3650 天，或留空以使用默认值',

  // ── Settings → MCP Server ─────────────────────────────────────────────────
  'settingsMcp.title': 'MCP 服务器',
  'settingsMcp.description':
    '让 AI 客户端（Claude Code、Claude Desktop、Codex、Cursor、VS Code、Windsurf、Zed）通过 Model Context Protocol 连接此 Web.Casa 实例——例如直接提问“列出我的 Web.Casa 服务”“诊断最近一次部署”或“部署最新提交”，由助手调用真实工具操作此实例。所有写操作在执行前仍需单独确认或人工审批。',
  'settingsMcp.resource': 'MCP 服务器设置',
  'settingsMcp.toastEnabled': '已启用 MCP 服务器',
  'settingsMcp.toastDisabled': '已禁用 MCP 服务器',
  'settingsMcp.toastWriteEnabled': '已启用 MCP 写操作工具',
  'settingsMcp.toastWriteDisabled': '已禁用 MCP 写操作工具',
  'settingsMcp.enableLabel': '启用 MCP 服务器',
  'settingsMcp.enableDesc':
    '默认关闭——全新安装不会暴露 MCP 端点，直到管理员在此开启。',
  'settingsMcp.writeEnableLabel': '允许 MCP 写操作工具',
  'settingsMcp.writeEnablePrefix': '默认关闭（仅只读）。开启后，使用 ',
  'settingsMcp.writeEnableMiddle': ' 连接的 MCP 客户端可调用写操作工具（',
  'settingsMcp.writeEnableSuffix':
    '）。远程 SSH 操作仍绝不会自动执行，必须在“SSH 服务器”页面中由人工审批。',
  'settingsMcp.endpointLabel': 'MCP 端点',
  'settingsMcp.copyEndpoint': '复制 MCP 端点',
  'settingsMcp.directHttpLabel': '直连 Streamable HTTP 配置（零 CLI 依赖）',
  'settingsMcp.copyDirectHttp': '复制 MCP JSON 配置',
  'settingsMcp.directHttpHint':
    '在“设置 → API 密钥”创建密钥替换 <YOUR_API_KEY>，即可直接写入 Claude Code / Cursor / Windsurf / Zed 的 mcpServers 配置。',
  'settingsMcp.runYourselfLabel': '或使用 CLI 安装向导',
  'settingsMcp.installerHintPrefix':
    '运行安装向导，为 {{client}} 签发受限作用域的 API 密钥并写入对应配置。',
  'settingsMcp.installerHintSuffix':
    ' 参数会直接指向此实例，无论本机当前激活了哪个 CLI 上下文。',
  'settingsMcp.toolsHeading': 'Web.Casa AI 运维工具（8 项）',
  'settingsMcp.toolDiagnoseDesc': '根因日志排查、容器诊断与运维记忆召回',
  'settingsMcp.toolVerifyDesc': '线上路由、容器与 HTTP 就绪探针检查',
  'settingsMcp.toolDeployPlanDesc':
    '托管数据库差异、环境变量键与服务器余量评估',
  'settingsMcp.toolMemoryDesc': 'Turso 向量运维记忆库',
  'settingsMcp.toolSshReadDesc': '无 Agent SSH 只读巡检',
  'settingsMcp.toolSshActionDesc':
    '提交远程 Docker/Compose 操作建议（需人工审批）',
  'settingsMcp.fullSetupGuide': '完整配置指南',
  'settingsMcp.offTitle': 'MCP 未开启',
  'settingsMcp.offDescPrefix': '在上方启用后，运行 ',
  'settingsMcp.offDescSuffix': ' 即可接入 AI 客户端。',

  // ── Settings → AI Ops Memory ──────────────────────────────────────────────
  'settingsOpsMemory.requestFailedHttp': '请求失败（HTTP {{status}}）',
  'settingsOpsMemory.loadFailed': '加载 AI 运维记忆失败',
  'settingsOpsMemory.consentRequired':
    '启用外部向量嵌入提供商之前，请先勾选同意对外传输数据。',
  'settingsOpsMemory.settingsSaved': '向量嵌入设置已保存',
  'settingsOpsMemory.settingsSaveFailed': '更新向量嵌入设置失败',
  'settingsOpsMemory.reindexedToast':
    '已重建 {{reindexed}} 条记忆索引（剩余 {{remaining}} 条，失败 {{failed}} 条）',
  'settingsOpsMemory.reindexFailed': '重建记忆索引失败',
  'settingsOpsMemory.searchFailed': '搜索失败',
  'settingsOpsMemory.titleContentRequired': '请填写标题和内容',
  'settingsOpsMemory.recordedToast': '运维记忆已写入 Turso 向量库',
  'settingsOpsMemory.recordFailed': '记录运维记忆失败',
  'settingsOpsMemory.deletedToast': '已删除记忆',
  'settingsOpsMemory.deleteFailed': '删除记忆失败',
  'settingsOpsMemory.errorTitle': '无法加载 AI 运维记忆',
  'settingsOpsMemory.cardTitle': 'AI 运维记忆（Turso F32_BLOB 向量库）',
  'settingsOpsMemory.cardDescPrefix': '与 MCP 工具（',
  'settingsOpsMemory.cardDescSuffix':
    '）共享的内置 384 维向量记忆库。本地开箱即用，无需调用任何外部 API。',
  'settingsOpsMemory.modePrefix': '模式：',
  'settingsOpsMemory.storedCount': '已存 {{count}} 条记忆',
  'settingsOpsMemory.outOfSpace':
    '有 {{count}} 条记忆属于旧的向量空间，重建索引前暂回退为关键词检索。',
  'settingsOpsMemory.allInSpace': '所有已存记忆均与当前向量空间一致。',
  'settingsOpsMemory.reindexButton': '重建记忆索引',
  'settingsOpsMemory.externalLabel': '可选：外部 OpenAI 兼容向量嵌入提供商',
  'settingsOpsMemory.externalDesc':
    '默认关闭。仅在希望通过外部 HTTPS 嵌入端点提升语义召回效果时启用（严格禁止明文 HTTP 以及内网/回环/元数据 IP）。',
  'settingsOpsMemory.baseUrlLabel': 'HTTPS 基础 URL',
  'settingsOpsMemory.modelLabel': '嵌入模型（384 维）',
  'settingsOpsMemory.apiKeyLabelSaved':
    'API 密钥（已加密保存 — 留空则保持不变）',
  'settingsOpsMemory.apiKeyLabelNew': 'API 密钥（静态加密存储）',
  'settingsOpsMemory.consentLabel':
    '我明确同意将 AI 运维记忆记录及检索词发送至上方配置的外部 HTTPS 向量嵌入端点。',
  'settingsOpsMemory.saveSettings': '保存嵌入设置',
  'settingsOpsMemory.searchAndRecordLabel': '检索与记录运维记忆',
  'settingsOpsMemory.searchPlaceholder': '搜索运维手册、故障记录、主机备注…',
  'settingsOpsMemory.searchResultsCount': '共 {{count}} 条搜索结果',
  'settingsOpsMemory.clearSearch': '清除搜索',
  'settingsOpsMemory.deleteMemoryAria': '删除记忆 {{title}}',
  'settingsOpsMemory.recentMemories': '最近记忆（{{count}}）',
  'settingsOpsMemory.emptyMemories':
    '尚未记录任何运维记忆。可在下方添加运维手册或故障备注，或接入 MCP 助手自动沉淀。',
  'settingsOpsMemory.titlePlaceholder':
    '记忆标题（例如：Redis maxmemory 恢复手册）',
  'settingsOpsMemory.categoryPlaceholder':
    '分类（runbook、incident、server、note）',
  'settingsOpsMemory.contentPlaceholder': '运维备注、排障步骤或主机背景信息…',
  'settingsOpsMemory.recordButton': '保存记忆',

  // ── Settings → Traefik discovery ──────────────────────────────────────────
  'settingsTraefik.title': 'Traefik 服务发现',
  'settingsTraefik.description':
    '通过读取现有容器上的 Traefik 标签来路由非 Web.Casa 部署的容器，无需改动原有的 docker-compose、Coolify 或 Dokploy 编排即可通过本实例对外访问。',
  'settingsTraefik.conflict.ownedByTemps': '主机名已被 Web.Casa 路由占用',
  'settingsTraefik.conflict.claimedByAnother': '已被其他容器声明占用',
  'settingsTraefik.tls.badge': 'TLS',
  'settingsTraefik.tls.noCertWarning': 'HTTPS 将失败 — 尚未授权证书',
  'settingsTraefik.tls.requestCmdRegionAria': '申请证书命令（可横向滚动）',
  'settingsTraefik.tls.copyRequestCmd': '复制申请证书命令',
  'settingsTraefik.tls.alreadyHaveCert': '已有来自 Traefik 的证书？',
  'settingsTraefik.tls.copyImportCmd': '复制导入证书命令',
  'settingsTraefik.tls.drift': '容器漂移',
  'settingsTraefik.tls.driftNow': '当前容器：{{container}}',
  'settingsTraefik.tls.authorized': '已授权',
  'settingsTraefik.tls.pending': '待处理',
  'settingsTraefik.conflicts.title.one': '{{count}} 个带标签容器未被纳管',
  'settingsTraefik.conflicts.title.other': '{{count}} 个带标签容器未被纳管',
  'settingsTraefik.conflicts.desc':
    '这些容器带有 Traefik 标签但被主动跳过，因此其主机名当前不会由这些容器提供服务。',
  'settingsTraefik.setup.whatTitle': '开启后的效果',
  'settingsTraefik.setup.whatPrefix':
    '已在运行的容器（来自 docker-compose、Coolify、Dokploy 或其他方式）只要带有 ',
  'settingsTraefik.setup.whatSuffix':
    ' Traefik 标签，就会在此 Web.Casa 实例上自动生效，无需修改容器本身。Web.Casa 仅读取标签，从不改写，也不会覆盖已有部署、自定义域名或控制台主机名。',
  'settingsTraefik.setup.copyExampleLabels': '复制示例标签',
  'settingsTraefik.setup.notRunningTitle': '此服务器尚未运行服务发现',
  'settingsTraefik.setup.notRunningFallback':
    '未设置 {{envVar}}，当前未监听任何容器。',
  'settingsTraefik.setup.howTitle': '如何开启',
  'settingsTraefik.setup.howPrefix':
    '允许本机纳管哪些容器属于运维策略，因此无法在控制台内修改——而是在进程启动时从服务器环境变量读取。请在启动 ',
  'settingsTraefik.setup.howSuffix': ' 的位置设置以下变量。',
  'settingsTraefik.setup.howSuffixRestart':
    ' 的位置设置以下变量，然后重启服务器。',
  'settingsTraefik.setup.enableVarPrefix': '设为 ',
  'settingsTraefik.setup.enableVarSuffix': ' 以在本实例上启用。',
  'settingsTraefik.setup.networkVarPrefix': '要监听的 Docker 网络。当前为 ',
  'settingsTraefik.setup.networkVarSuffix': '。',
  'settingsTraefik.setup.copyEnableCmd': '复制启用命令',
  'settingsTraefik.setup.restartNote':
    '这些变量仅在进程启动时读取一次——修改后需要重启服务器。',
  'settingsTraefik.setup.prevRoutesTitle.one':
    '仍保留 {{count}} 条先前发现的路由记录',
  'settingsTraefik.setup.prevRoutesTitle.other':
    '仍保留 {{count}} 条先前发现的路由记录',
  'settingsTraefik.setup.prevRoutesDesc':
    '此实例之前运行过服务发现。这些记录仍保留在数据库中，但在服务发现关闭期间不会对外提供路由。',
  'settingsTraefik.running.watchedNetwork': '监听网络',
  'settingsTraefik.running.pollInterval': '轮询间隔',
  'settingsTraefik.running.everySeconds': '每 {{seconds}}\u00a0秒',
  'settingsTraefik.running.statDiscovered': '已发现',
  'settingsTraefik.running.statDiscoveredDesc': '服务发现找到的记录数',
  'settingsTraefik.running.statEnabled': '已启用',
  'settingsTraefik.running.statEnabledDesc': '位于实时路由表中',
  'settingsTraefik.running.statScanned': '已扫描容器',
  'settingsTraefik.running.statScannedDesc': '最近一次对账',
  'settingsTraefik.running.statTempsManaged': 'Web.Casa 托管',
  'settingsTraefik.running.statTempsManagedDesc': '已路由，自动跳过',
  'settingsTraefik.running.lastReconciliation': '最近一次对账',
  'settingsTraefik.running.completedOn': '{{when}} · 网络 ',
  'settingsTraefik.running.upserted': '新增/更新：',
  'settingsTraefik.running.unchanged': '无变化：',
  'settingsTraefik.running.removed': '已移除：',
  'settingsTraefik.running.conflicts': '冲突：',
  'settingsTraefik.running.noReconciliationYet':
    '服务发现已启动，但尚未完成首次对账扫描。',
  'settingsTraefik.route.alsoClaimedBy': '同时被 {{containers}} 声明',
  'settingsTraefik.route.router': '路由器 {{name}}',
  'settingsTraefik.route.hostPort': '宿主机端口 {{port}}',
  'settingsTraefik.route.active': '活跃',
  'settingsTraefik.route.inactive': '未激活',
  'settingsTraefik.route.disableAria': '禁用 {{host}} 的路由',
  'settingsTraefik.route.enableAria': '启用 {{host}} 的路由',
  'settingsTraefik.toast.routeFallback': '路由',
  'settingsTraefik.toast.enabled': '已为 {{host}} 启用路由',
  'settingsTraefik.toast.disabled': '已为 {{host}} 禁用路由',
  'settingsTraefik.toast.enabledDesc': '反向代理会自动重新加载路由表。',
  'settingsTraefik.toast.disabledDesc':
    '容器上的标签保持不变，Web.Casa 仅停止为该主机名提供服务。',
  'settingsTraefik.toast.updateFailed': '无法更新 {{host}}',
  'settingsTraefik.toast.updateFailedDesc':
    '服务器拒绝了此次修改。请重试或查看服务端日志。',
  'settingsTraefik.statusCard.title': '状态',
  'settingsTraefik.statusCard.desc':
    '此服务器当前是否正在监听 Docker 网络中的 Traefik 标签。',
  'settingsTraefik.statusCard.running': '运行中',
  'settingsTraefik.statusCard.notEnabled': '未启用',
  'settingsTraefik.statusCard.loadErrorTitle': '加载服务发现状态失败',
  'settingsTraefik.statusCard.loadErrorFallback':
    '无法获取 Traefik 服务发现状态。服务器可能不可用，或您没有查看权限。',
  'settingsTraefik.routesCard.title': '已发现路由',
  'settingsTraefik.routesCard.desc':
    '通过 Traefik 标签纳管的容器。禁用路由仅会让 Web.Casa 停止为该主机名提供服务，不会改动容器标签，记录仍会保留在列表中。',
  'settingsTraefik.routesCard.loadErrorTitle': '加载已发现路由失败',
  'settingsTraefik.routesCard.loadErrorFallback':
    '无法获取路由列表，上方的状态不受影响。',
  'settingsTraefik.routesCard.emptyTitle': '尚未发现任何容器',
  'settingsTraefik.routesCard.emptyPrefix': '网络 ',
  'settingsTraefik.routesCard.emptyMiddle': ' 上暂无带有 ',
  'settingsTraefik.routesCard.emptySuffix':
    ' 标签且可供 Web.Casa 纳管的容器。为运行中的容器添加下方标签后，它将在下一次对账时出现在此处。',
  'settingsTraefik.drift.title': '检测到证书容器漂移',
  'settingsTraefik.drift.desc.one':
    '以下主机名当前由与原 TLS 授权容器不同的容器提供服务。在重新授权证书之前，HTTPS 访问将失败。',
  'settingsTraefik.drift.desc.other':
    '以下主机名当前由与原 TLS 授权容器不同的容器提供服务。在重新授权证书之前，HTTPS 访问将失败。',
  'settingsTraefik.drift.nowServedBy': ' — 当前服务容器：',
  'settingsTraefik.table.colHost': '主机名',
  'settingsTraefik.table.colContainer': '容器',
  'settingsTraefik.table.colPort': '端口',
  'settingsTraefik.table.colTls': 'TLS',
  'settingsTraefik.table.colState': '状态',
  'settingsTraefik.table.colEnabled': '启用',
  'settingsTraefik.table.paginationAria': '已发现路由分页',

  // ── Settings → Version ────────────────────────────────────────────────────
  'settingsVersion.title': '版本信息',
  'settingsVersion.description':
    '查看此服务器当前运行的版本，以及所选发布通道上的可用更新。',
  'settingsVersion.resource': '版本与更新状态',
  'settingsVersion.unknownVersion': '未知',
  'settingsVersion.fromInstalledVersion': '（跟随当前已安装版本）',
  'settingsVersion.managedByPrefix': '托管方式：',
  'settingsVersion.restartManual': '安装更新后不会自动重启 Web.Casa',
  'settingsVersion.restartAuto': '安装更新后会自动重启 Web.Casa',
  'settingsVersion.checkForUpdates': '检查更新',
  'settingsVersion.binaryPrefix': '二进制路径：',
  'settingsVersion.channel.title': '发布通道',
  'settingsVersion.channel.desc':
    '此服务器跟踪的版本通道。修改后将在下次检查更新时生效。',
  'settingsVersion.channel.followToast': '发布通道已设为跟随当前安装版本',
  'settingsVersion.channel.trackingToast': '现已跟踪 {{channel}} 通道',
  'settingsVersion.channel.inheritOption': '跟随当前安装版本（{{channel}}）',
  'settingsVersion.channel.autoFallback': '自动',
  'settingsVersion.channel.stableLabel': '稳定版（Stable）',
  'settingsVersion.channel.stableHint': '仅正式标记版本，推荐用于生产环境。',
  'settingsVersion.channel.betaLabel': '测试版（Beta）',
  'settingsVersion.channel.betaHint': '包含预发布版与稳定版，不含每夜构建版。',
  'settingsVersion.channel.nightlyLabel': '每夜构建版（Nightly）',
  'settingsVersion.channel.nightlyHint':
    '每日从 main 分支自动构建，稳定性最低。',
  'settingsVersion.channel.optionFormat': '{{label}} — {{hint}}',
  'settingsVersion.channel.name.stable': '稳定版',
  'settingsVersion.channel.name.beta': '测试版',
  'settingsVersion.channel.name.nightly': '每夜构建版',
  'settingsVersion.channel.downgradeNote':
    '切换到更稳定的通道不会降级当前服务器。若该通道的最新版本低于当前运行版本，则在该通道追上当前版本前不会提示更新。',
  'settingsVersion.console.title': '从控制台更新',
  'settingsVersion.console.desc':
    '控制管理员是否可以直接在此安装新版本。无论是否开启，更新提示横幅与手动升级命令均会显示。',
  'settingsVersion.console.enableLabel': '允许从控制台执行更新',
  'settingsVersion.console.requiresPrefix': '需要 ',
  'settingsVersion.console.requiresSuffix': ' 权限，每次操作都会记入审计日志。',
  'settingsVersion.console.toastEnabled': '现已允许从控制台应用更新',
  'settingsVersion.console.toastDisabled': '已禁用控制台在线更新',
  'settingsVersion.console.flagOverridePrefix': '此服务器启动时传入了 ',
  'settingsVersion.console.flagOverrideOr': '（或 ',
  'settingsVersion.console.flagOverrideSuffix':
    '），会覆盖此设置。请移除该启动参数或环境变量并重启 Web.Casa 后再启用控制台更新。',
  'settingsVersion.checkFailedFallback': '检查新版本失败。',
  'settingsVersion.availability.isAvailable': ' 已发布',
  'settingsVersion.availability.youHavePrefix': '（当前版本 ',
  'settingsVersion.availability.youHaveSuffix': '）',
  'settingsVersion.availability.releaseNotes': '发行说明',
  'settingsVersion.availability.updateNow': '立即更新',
  'settingsVersion.availability.upToDate': '已是最新版本。',
  'settingsVersion.availability.upToDateWithLatest':
    '已是最新版本 — 当前通道的最新发行版为 {{version}}。',
  'settingsVersion.availability.notCheckedYet':
    '暂未发现更新版本。服务器会定期自动检查，您也可以立即手动检查。',
  'settingsVersion.lastAttempt.title': '上次更新尝试',
  'settingsVersion.lastAttempt.succeeded': '更新成功',
  'settingsVersion.lastAttempt.failed': '更新失败',
  'settingsVersion.lastAttempt.pendingRestart': '已安装 — 请重启 Web.Casa 生效',
  'settingsVersion.lastAttempt.inProgress': '进行中',
  'settingsVersion.lastAttempt.previousBinaryPrefix': '旧版本二进制保留于 ',

  // ── UpdateNowDialog ───────────────────────────────────────────────────────
  'updateDialog.phase.idle': '正在启动…',
  'updateDialog.phase.resolving': '正在查找新版本…',
  'updateDialog.phase.downloading': '正在下载…',
  'updateDialog.phase.verifying': '正在校验文件摘要…',
  'updateDialog.phase.installing': '正在安装…',
  'updateDialog.phase.migrating': '正在执行数据库迁移…',
  'updateDialog.phase.restarting': '正在重启服务器…',
  'updateDialog.phase.pending_restart': '已安装 — 等待您手动重启 Web.Casa',
  'updateDialog.phase.failed': '更新失败',
  'updateDialog.phase.working': '正在处理…',
  'updateDialog.blocked.noPermission':
    '您的账号没有更新平台的权限（platform:update）。',
  'updateDialog.blocked.unavailable': '当前无法从控制台执行在线更新。',
  'updateDialog.title.succeeded': '更新完成',
  'updateDialog.title.installed': '更新已安装',
  'updateDialog.title.failed': '更新失败',
  'updateDialog.title.updating': '正在更新 Web.Casa',
  'updateDialog.title.confirm': '更新 Web.Casa',
  'updateDialog.action.reloadConsole': '刷新控制台',
  'updateDialog.action.hide': '隐藏',
  'updateDialog.action.install': '安装更新',
  'updateDialog.action.updateAndRestart': '更新并重启',
  'updateDialog.confirm.latestReleaseFallback': '最新版本',
  'updateDialog.confirm.downloadPrefix': 'Web.Casa 将下载 ',
  'updateDialog.confirm.verifyMiddle': '、校验其摘要并替换二进制文件',
  'updateDialog.confirm.currentlyPrefix': '（当前版本 ',
  'updateDialog.confirm.currentlySuffix': '）',
  'updateDialog.confirm.thenRestart': '，随后重启。',
  'updateDialog.confirm.period': '。',
  'updateDialog.confirm.willRestartNote':
    '重启期间服务器（包括已部署应用的代理流量）将短暂中断数秒。旧版本二进制会保留在新文件旁，方便您手动回滚。',
  'updateDialog.confirm.manualRestartNote':
    '服务不会中断：在您手动重启之前，Web.Casa 会继续运行当前版本，重启后新版本才会接管。旧版本二进制会保留在新文件旁，方便您手动回滚。',
  'updateDialog.confirm.checkingServer': '正在检查此服务器…',
  'updateDialog.confirm.replacesPrefix': '将替换 ',
  'updateDialog.watching.expectRestartNote':
    '重启过程中控制台会暂时与服务器失联，这是正常现象。服务恢复后本弹窗会立即显示结果。',
  'updateDialog.watching.manualRestartNote':
    '执行期间 Web.Casa 会保持在线；在您手动重启后新版本即会生效。',
  'updateDialog.watching.waitedTooLongPrefix':
    '服务器尚未恢复响应。请在宿主机上检查服务状态（',
  'updateDialog.watching.waitedTooLongAnd': ' 与 ',
  'updateDialog.watching.waitedTooLongMiddle': '）。旧版本二进制已作为 ',
  'updateDialog.watching.waitedTooLongSuffix': ' 文件保留在当前二进制同目录。',
  'updateDialog.migrations.progress.one':
    '已执行 {{applied}} / {{total}} 项数据库迁移',
  'updateDialog.migrations.progress.other':
    '已执行 {{applied}} / {{total}} 项数据库迁移',
  'updateDialog.migrations.checking': '正在检查待执行的数据库迁移…',
  'updateDialog.result.pendingRestartMiddle':
    ' 已安装，但 Web.Casa 当前仍在运行 ',
  'updateDialog.result.pendingRestartNote':
    '此宿主机上没有自动重启 Web.Casa 的守护配置，因此更新将在您下次手动重启时生效。',
  'updateDialog.result.previousBinaryPrefix': '旧版本二进制保留于 ',
  'updateDialog.result.succeededPrefix': 'Web.Casa 现已运行 ',
  'updateDialog.result.succeededWas': '（原版本 ',
  'updateDialog.result.succeededSuffix': '）。',
  'updateDialog.result.succeededNote': '请刷新控制台以加载匹配的前端资源。',
  'updateDialog.result.failedFallback': '更新未能完成。',
  'updateDialog.result.stillRunningPrefix': '服务器当前仍在运行 ',
  'updateDialog.error.startFallback': '无法启动更新。',
} as const satisfies Record<keyof typeof enSettingsInfra, string>
