// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enSharedShellWidgets } from '../en/sharedShellWidgets'

export const zhCNSharedShellWidgets = {
  // 布局壳：InitialLoadScreen、ListToolbar、SectionNavLayout、ProtectedLayout
  'layoutShell.initialLoad.ariaLabel': '正在加载应用',
  'layoutShell.listToolbar.clearSearch': '清除{{label}}',
  'layoutShell.sectionNav.findPageAria': '查找{{title}}页面',
  'layoutShell.sectionNav.findPagePlaceholder': '查找页面…',
  'layoutShell.sectionNav.pagesLabel': '{{title}}页面',
  'layoutShell.sectionNav.noMatchingPages': '没有匹配的页面。',
  'layoutShell.sectionNav.navigationAria': '{{title}}导航',
  'layoutShell.protected.network.title': '无法连接到服务器',
  'layoutShell.protected.network.summary':
    '你的浏览器无法连接到 Web.Casa API。服务器可能已离线，或当前网络无法访问。',
  'layoutShell.protected.network.statusLabel': '网络错误',
  'layoutShell.protected.network.step1':
    '检查你的网络连接以及 VPN（如已开启）。',
  'layoutShell.protected.network.step2':
    '确认 Web.Casa 服务正在运行：`systemctl status webcasa` 或 `docker ps`。',
  'layoutShell.protected.network.step3':
    '如果是自托管部署，确认 `WEBCASA_ADDRESS` 已绑定到正确的网络接口。',
  'layoutShell.protected.network.step4':
    '打开浏览器开发者工具 → 网络（Network）面板，查看失败请求的详情。',
  'layoutShell.protected.timeout.title': '服务器响应超时',
  'layoutShell.protected.timeout.summary':
    'API 请求持续超时。服务器可能负载过高，或下游服务（数据库、代理）无响应。',
  'layoutShell.protected.timeout.statusLabel': '504 网关超时',
  'layoutShell.protected.timeout.step1':
    '等待几秒后重试——此类问题通常为暂时性故障。',
  'layoutShell.protected.timeout.step2':
    '检查服务器负载与内存：高 CPU 或交换空间占用会拖慢请求。',
  'layoutShell.protected.timeout.step3': '确认数据库可访问且未处于高负载状态。',
  'layoutShell.protected.timeout.step4':
    '检查服务器日志，排查慢查询或阻塞任务。',
  'layoutShell.protected.forbidden.title': '你无权访问此资源',
  'layoutShell.protected.forbidden.summary':
    '你的账号已登录，但缺少访问此页面的权限。需要管理员授予访问权限。',
  'layoutShell.protected.forbidden.statusLabel': '403 禁止访问',
  'layoutShell.protected.forbidden.step1': '联系你的工作区管理员申请所需角色。',
  'layoutShell.protected.forbidden.step2':
    '如果你的权限刚被修改，请退出登录后重新登录。',
  'layoutShell.protected.server.title': '服务器发生错误',
  'layoutShell.protected.server.summary':
    'API 返回了意外错误。这通常是暂时的，但如果持续出现，往往意味着配置错误或服务中断。',
  'layoutShell.protected.server.statusServiceUnavailable':
    '{{status}} 服务不可用',
  'layoutShell.protected.server.statusInternalError':
    '{{status}} 服务器内部错误',
  'layoutShell.protected.server.step1': '几秒后重试——许多 5xx 错误会自动恢复。',
  'layoutShell.protected.server.step2':
    '检查服务器日志：`journalctl -u webcasa -f` 或 Web.Casa 日志输出。',
  'layoutShell.protected.server.step3':
    '确认数据目录下的嵌入式 Turso 数据库文件可写。',
  'layoutShell.protected.server.step4': '如果问题持续存在，请检查服务器日志。',
  'layoutShell.protected.technicalDetails': '技术详情',
  'layoutShell.protected.expand': '展开',
  'layoutShell.protected.collapse': '收起',
  'layoutShell.protected.errorPayload': '错误详情数据',
  'layoutShell.protected.copied': '已复制',
  'layoutShell.protected.copy': '复制',
  'layoutShell.protected.unexpectedError': '发生了意外错误',
  'layoutShell.protected.retryConnection': '重试连接',
  'layoutShell.protected.tryAgain': '重试',
  'layoutShell.protected.errorMessageHeading': '错误信息',
  'layoutShell.protected.troubleshootingSteps': '排查步骤',
  'layoutShell.protected.reloadPage': '重新加载页面',
  'layoutShell.protected.needHelp': '使用 Web.Casa 时需要帮助？',
  'layoutShell.protected.stillNotWorkingPrefix': '仍未解决？请查看',
  'layoutShell.protected.documentation': '文档',
  'layoutShell.protected.stillNotWorkingSuffix': '。',
  'layoutShell.protected.reportIssue': '报告问题',

  // 欢迎引导：useMcpAccess、McpAccessSteps、ClaudeAppSetup、OtherAppSetup
  'welcomeSetup.createKeyFailed': '创建密钥失败',
  'welcomeSetup.keyCreated': '密钥已创建',
  'welcomeSetup.genericError': '操作出错，请重试。',
  'welcomeSetup.blockerChecking': '正在检查 MCP 服务器是否已开启…',
  'welcomeSetup.blockerTurnOnAndCreateKey':
    '请先开启 MCP 服务器并创建密钥，然后再{{next}}。',
  'welcomeSetup.blockerTurnOn': '请先开启 MCP 服务器，然后再{{next}}。',
  'welcomeSetup.blockerCreateKey': '请先创建密钥，然后再{{next}}。',
  'welcomeSetup.keyAccess.changesLabel': '允许修改',
  'welcomeSetup.keyAccess.readLabel': '只读',
  'welcomeSetup.keyAccess.changesDetail':
    '可创建项目、部署和设置环境变量。每次变更都会等待你的确认。',
  'welcomeSetup.keyAccess.readDetail':
    '仅可查看项目、部署、日志和错误。所有修改操作都会被拒绝。',
  'welcomeSetup.serverStep.heading': '1. 开启 MCP 服务器',
  'welcomeSetup.serverStep.adminTurnsOn':
    '管理员可在「设置」→「MCP 服务器」中将其开启。',
  'welcomeSetup.serverStep.checking': '正在检查…',
  'welcomeSetup.serverStep.isOn': 'MCP 服务器已开启。',
  'welcomeSetup.serverStep.isOff': '当前处于关闭状态，暂时无法连接。',
  'welcomeSetup.serverStep.turningOn': '正在开启…',
  'welcomeSetup.serverStep.turnOn': '开启',
  'welcomeSetup.serverStep.turnedOnToast': 'MCP 服务器已开启',
  'welcomeSetup.keyStep.heading': '2. 创建密钥',
  'welcomeSetup.keyStep.shownOnce':
    '仅显示一次。{{pasteHint}} 你随时可以在「设置」→「API 密钥」中吊销它。',
  'welcomeSetup.keyStep.accessLabel': '密钥权限',
  'welcomeSetup.keyStep.creating': '正在创建…',
  'welcomeSetup.keyStep.createKey': '创建密钥',
  'welcomeSetup.claude.downloadedToast': '已下载 {{filename}}',
  'welcomeSetup.claude.buildExtensionFailed': '无法构建扩展',
  'welcomeSetup.claude.nextDownloadExtension': '下载扩展',
  'welcomeSetup.claude.cannotConnectTitle': '扩展无法连接到此地址',
  'welcomeSetup.claude.cannotConnectBody':
    '它仅会通过 HTTPS，或指向本机/Tailscale 地址的普通 HTTP 发送你的密钥。请先通过 HTTPS 或 Tailscale 打开此控制台。',
  'welcomeSetup.claude.pasteHint': '在 Claude 要求输入 API 密钥时粘贴它。',
  'welcomeSetup.claude.step3Heading': '3. 在 Claude 中安装扩展',
  'welcomeSetup.claude.building': '正在构建…',
  'welcomeSetup.claude.downloadButton': '下载 {{filename}}',
  'welcomeSetup.claude.installListAria': '安装扩展步骤',
  'welcomeSetup.claude.installStep1Before': '打开',
  'welcomeSetup.claude.installStep1After':
    '。如果未弹出安装页面，请将其拖入 Claude 的「设置」→「扩展」中。',
  'welcomeSetup.claude.installStep2':
    '点击「安装」。出现“未签名”提示属于正常现象：该文件由当前控制台为此地址即时构建。',
  'welcomeSetup.claude.installStep3Before': '保留服务器地址',
  'welcomeSetup.claude.installStep3After':
    '，并将第 2 步生成的密钥粘贴为 API 密钥。',
  'welcomeSetup.claude.installStep4':
    '若需从本机直接部署，请在“Folders Claude may deploy”中添加你的项目文件夹。它绝不会上传 .env 文件、密钥或 .gitignore 中列出的内容。',
  'welcomeSetup.claude.step4Heading': '4. 试一试',
  'welcomeSetup.claude.tryItBody':
    '在新对话中尝试询问“我的 Web.Casa 服务器上正在运行什么？”或“将 ~/code/my-app 部署到 Web.Casa”。所有修改都会等待你的确认。',
  'welcomeSetup.claude.coworkNote':
    'Cowork 和 Code 会话不运行扩展。在这些会话中，如果能通过公网 HTTPS 访问 Web.Casa，可以使用编码智能体提示词通过 Web.Casa CLI 登录并使用 webcasa drop 部署。',
  'welcomeSetup.claude.showCodingAgentPrompt': '查看编码智能体提示词',
  'welcomeSetup.other.nextCopySettings': '复制配置',
  'welcomeSetup.other.whichApp': '选择应用',
  'welcomeSetup.other.unencryptedTitle': '密钥将以明文传输',
  'welcomeSetup.other.unencryptedBody':
    '{{appName}} 会通过普通 HTTP 连接到此地址。添加前，请先通过 HTTPS 或 Tailscale 域名（以 .ts.net 结尾）打开此控制台。',
  'welcomeSetup.other.pasteHint': '已自动填入下方的配置中。',
  'welcomeSetup.other.step3Heading': '3. 将 Web.Casa 添加到 {{appName}}',
  'welcomeSetup.other.mergeIntoBefore': '将以下配置合并到',
  'welcomeSetup.other.mergeIntoAfter': '中。',
  'welcomeSetup.other.copySettings': '复制配置',
  'welcomeSetup.other.settingsRegionAria': '{{appName}} 配置',
  'welcomeSetup.other.plainTextKeyWarning':
    '此文件以明文保存密钥，请妥善保管，勿分享给他人。',
  'welcomeSetup.other.cliReadOnlyHint':
    '或让 Web.Casa CLI 自动创建新的只读密钥并写入配置：',
  'welcomeSetup.other.cliWriteHint':
    '或让 Web.Casa CLI 自动创建新密钥并写入配置：',
  'welcomeSetup.other.deployFolderHint':
    '如果还想直接从本机部署项目目录，请改用以下命令，并将 ~/code 替换为你的项目目录：',
  'welcomeSetup.other.step4Heading': '4. 试一试',
  'welcomeSetup.other.tryItBody':
    '重新加载 {{appName}} 的 MCP 服务器后，尝试询问“我的 Web.Casa 服务器上正在运行什么？”。所有修改都会等待你的确认。',

  // 仪表盘小组件：project-card-health、BackupAlertsButton、VisitorSparkline、ProjectCardMedia
  'dashboardWidgets.health.window24h': '过去 24 小时',
  'dashboardWidgets.health.window1h': '过去 1 小时',
  'dashboardWidgets.health.windowHours': '过去 {{hours}} 小时',
  'dashboardWidgets.health.measuredDetail':
    '{{lead}}{{window}}共 {{requests}} 次请求，{{errors}} 次服务端错误（{{errorRate}}%），平均响应时间 {{latency}} 毫秒。',
  'dashboardWidgets.health.labelHealthy': '健康',
  'dashboardWidgets.health.runtimeHealthyPortless':
    '该后台工作进程报告了最新的容器健康检查通过状态。',
  'dashboardWidgets.health.runtimeHealthy':
    '工作节点报告了最新的容器健康检查通过状态。公网可达性单独检测。',
  'dashboardWidgets.health.labelUnhealthy': '不健康',
  'dashboardWidgets.health.runtimeUnhealthyFallback':
    '工作节点报告容器健康检查失败。',
  'dashboardWidgets.health.labelHealthUnknown': '健康状态未知',
  'dashboardWidgets.health.runtimeUnknownPortless':
    '暂无该后台工作进程的最新容器健康观测数据。请在「监控」中检查运行时监控。',
  'dashboardWidgets.health.runtimeUnknown':
    '暂无受支持工作节点的最新健康观测数据。请在「监控」中检查节点连接与运行时监控。',
  'dashboardWidgets.health.labelUptimeHealthy': '可用性正常',
  'dashboardWidgets.health.detailUptimeHealthy':
    '生产环境可用性监控报告所有检查均正常。',
  'dashboardWidgets.health.labelUptimeDegraded': '可用性降级',
  'dashboardWidgets.health.detailUptimeDegraded':
    '部分生产环境可用性监控检查失败。请打开「监控」查看详情。',
  'dashboardWidgets.health.labelUptimeDown': '可用性中断',
  'dashboardWidgets.health.detailUptimeDown':
    '所有生产环境可用性监控均检查失败，或已超过一天未上报。',
  'dashboardWidgets.health.labelNotDeployedYet': '尚未部署',
  'dashboardWidgets.health.detailNotDeployedYet':
    '生产环境尚未部署，因此可用性监控暂无检查目标。首次生产部署后将自动开始检测。',
  'dashboardWidgets.health.labelNothingToCheck': '无可检查目标',
  'dashboardWidgets.health.detailNothingToCheck':
    '无可检查目标：该环境目前尚无法从外部访问。配置访问地址后将自动开始可用性检测。',
  'dashboardWidgets.health.labelBackgroundWorker': '后台工作进程',
  'dashboardWidgets.health.detailBackgroundWorker':
    '生产环境运行的是无端口后台工作进程，因此无需执行可用性检测。',
  'dashboardWidgets.health.labelUnavailable': '不可用',
  'dashboardWidgets.health.detailUnavailable':
    'Web.Casa 无法加载此服务的请求健康数据。请刷新页面重试；若问题持续，请检查代理服务是否正在运行。',
  'dashboardWidgets.health.labelChecking': '正在检查…',
  'dashboardWidgets.health.detailChecking':
    '正在加载{{window}}的请求健康数据。',
  'dashboardWidgets.health.labelNoHealthData': '无健康数据',
  'dashboardWidgets.health.detailNoHealthData':
    '健康摘要未返回此服务的条目，因此无法确定其状态。',
  'dashboardWidgets.health.labelNoTraffic': '无流量',
  'dashboardWidgets.health.detailNoTraffic':
    '{{window}}没有用户请求到达此服务，暂无流量可供衡量。可添加可用性监控以获取不依赖访客的健康信号。',
  'dashboardWidgets.health.leadHealthy': '服务正常：',
  'dashboardWidgets.health.labelDegraded': '性能降级',
  'dashboardWidgets.health.leadDegraded': '错误率升高（超过 10%）：',
  'dashboardWidgets.health.labelDown': '服务中断',
  'dashboardWidgets.health.leadDown': '超过一半的请求失败：',
  'dashboardWidgets.health.labelUnknown': '未知',
  'dashboardWidgets.health.leadUnknown': '未识别的健康状态“{{status}}”。',
  'dashboardWidgets.backupAlerts.ariaEmpty': '备份告警（无告警）',
  'dashboardWidgets.backupAlerts.ariaOpen': '备份告警（{{count}} 条未解决）',
  'dashboardWidgets.backupAlerts.title': '备份告警',
  'dashboardWidgets.backupAlerts.openCount': '{{count}} 条未解决',
  'dashboardWidgets.backupAlerts.allHealthy': '所有备份均处于健康状态。',
  'dashboardWidgets.backupAlerts.kindOverdue': '计划已逾期',
  'dashboardWidgets.backupAlerts.kindStalled': '任务已停滞',
  'dashboardWidgets.backupAlerts.scheduleFallback': '计划 #{{id}}',
  'dashboardWidgets.backupAlerts.unknownSchedule': '未知计划',
  'dashboardWidgets.backupAlerts.jobFallback': '任务 #{{id}}',
  'dashboardWidgets.backupAlerts.unknownJob': '未知任务',
  'dashboardWidgets.sparkline.hourLabel': '小时',
  'dashboardWidgets.projectMedia.serviceImageAria': '{{name}} 服务图标',
  'dashboardWidgets.projectCard.externalBadge': '外部',
  'dashboardWidgets.projectCard.externalBadgeTitle':
    '运行在 Web.Casa 之外。Web.Casa 接收其分析、错误与追踪数据，但不会部署它。',
  'dashboardWidgets.projectCard.pluginBadge': '插件',
  'dashboardWidgets.projectCard.pluginBadgeTitle':
    '运行插件。Web.Casa 在容器内与其通信；请在「设置 → 插件」中添加、更新或移除。',
  'dashboardWidgets.projectCard.serviceTemplateBadge': '服务模板',
  'dashboardWidgets.projectCard.serviceTemplateTitleVersioned':
    '服务模板 {{name}} {{version}}',
  'dashboardWidgets.projectCard.visitorTraffic24h': '过去 24 小时访客流量',
  'dashboardWidgets.projectCard.apiTraffic24h': '过去 24 小时 API 请求流量',
  'dashboardWidgets.projectCard.visitors24h': '过去 24 小时访客',
  'dashboardWidgets.projectCard.unavailable': '不可用',
  'dashboardWidgets.projectCard.analyticsUnavailable': '分析数据不可用',
  'dashboardWidgets.projectCard.sourceTitle': '来源：{{source}}',
  'dashboardWidgets.projectCard.presetTitle': '预设：{{preset}}',
  'dashboardWidgets.projectCard.monitored': '仅监控',
  'dashboardWidgets.projectCard.activity24h': '活跃度 · 24 小时',

  // 设置共享：cluster-network、ClusterNetworkCard、PublicCallbackUrl
  'settingsShared.clusterNetwork.error.invalidIpv4':
    '请输入 IPv4 网段，例如 10.202.0.0/16。',
  'settingsShared.clusterNetwork.error.notPrivateRfc1918':
    '地址池必须是私网（RFC 1918）地址空间：位于 10.0.0.0/8、172.16.0.0/12 或 192.168.0.0/16 范围内。',
  'settingsShared.clusterNetwork.error.hostBitsSet':
    '存在主机位：请使用该范围的网络地址（例如 10.202.0.0/16）。',
  'settingsShared.clusterNetwork.error.invalidNodePrefix':
    '单节点前缀长度必须是不大于 30 的数字，例如 24。',
  'settingsShared.clusterNetwork.error.prefixNotLonger':
    '单节点前缀长度必须长于地址池的 /{{poolLen}}，例如 /24。',
  'settingsShared.clusterNetwork.overlay.remediationSuffix':
    '{{description}}已自动处理：{{remediation}}。',
  'settingsShared.clusterNetwork.overlay.noSubnetLabel': '未分配子网',
  'settingsShared.clusterNetwork.overlay.noSubnetDescription':
    '该节点尚未从集群地址池分配子网；加入多节点集群后会自动获取。',
  'settingsShared.clusterNetwork.overlay.connectedLabel': '已连接',
  'settingsShared.clusterNetwork.overlay.connectedDescription':
    '跨节点网络已在 {{cidr}} 上就绪。',
  'settingsShared.clusterNetwork.overlay.unavailableLabel': '跨节点网络不可用',
  'settingsShared.clusterNetwork.overlay.unavailableFallback':
    '节点代理报告跨节点网络不可用，但未附带原因；请检查代理日志。',
  'settingsShared.clusterNetwork.overlay.notReportedLabel': '未上报',
  'settingsShared.clusterNetwork.overlay.notReportedDescription':
    '该节点代理尚未上报跨节点网络状态。如果持续出现，请升级代理。',
  'settingsShared.clusterNetwork.networkIdChanged':
    '此集群现已改用网络 ID {{to}}（原为 {{from}}）。各节点将在下次轮询（约 30 秒内）按新 ID 重建跨节点网络；在此期间跨节点流量会暂时中断。',
  'settingsShared.clusterNetwork.title': '集群网络',
  'settingsShared.clusterNetwork.description':
    '容器通过此私网地址池跨节点互通。每个节点会从中分配一个子网。',
  'settingsShared.clusterNetwork.toastUpdatedTitle':
    '集群地址池已更新为 {{cidr}}',
  'settingsShared.clusterNetwork.toastMovedDescription':
    '已迁移 {{moved}}；各节点将在下次网络轮询时应用新子网。',
  'settingsShared.clusterNetwork.controlPlaneUnavailable':
    '控制平面上的跨节点网络不可用',
  'settingsShared.clusterNetwork.poolCidrLabel': '地址池 CIDR',
  'settingsShared.clusterNetwork.nodePrefixLabel': '单节点前缀',
  'settingsShared.clusterNetwork.poolHelp':
    '必须为私网地址空间，且不能与 WireGuard 网格地址池（{{meshPool}}）或节点当前使用的网段冲突。新建集群默认使用 {{defaultPool}}。',
  'settingsShared.clusterNetwork.poolNotChangedTitle': '地址池未更改',
  'settingsShared.clusterNetwork.serverRefusedFallback': '服务器拒绝了此更改。',
  'settingsShared.clusterNetwork.lockedDescription':
    '该地址池正在使用中，无法原地修改：变更运行中的跨节点网络会导致其上所有容器重新分配地址。当前占用方：',
  'settingsShared.clusterNetwork.unlockedDescription':
    '目前尚无节点使用该地址池。已分配但未应用的子网将迁移至新地址池，节点会在下次网络轮询时同步。',
  'settingsShared.clusterNetwork.saving': '正在保存…',
  'settingsShared.clusterNetwork.changePool': '更改地址池',
  'settingsShared.clusterNetwork.orOnHost': '或在控制平面主机上执行：',
  'settingsShared.clusterNetwork.copySetupCommand': '复制网络配置命令',
  'settingsShared.publicCallback.copyUrl': '复制 URL',
  'settingsShared.publicCallback.loadError':
    '无法加载公网回调 URL，因此暂时没有可安全复制的地址。',
  'settingsShared.publicCallback.unavailable': '没有可用的公网回调 URL。',
  'settingsShared.publicCallback.retry': '重试',
  'settingsShared.publicCallback.regionLabel': '回调 URL（可滚动）',
  'settingsShared.publicCallback.regionLabelWithPrefix':
    '{{prefix}} 回调 URL（可滚动）',

  // 其余共享小组件：ConnectAgentPanel、UpdateTokenDialog、FeatureMaturityBadge、SandboxSelect、TableColumnPicker、GitConnectionExpiredAlert、SignOutOfAppsCard
  'sharedWidgets.connectAgent.access.readOnly': '只读',
  'sharedWidgets.connectAgent.access.readWrite': '读写',
  'sharedWidgets.connectAgent.route.temps': '通过 Web.Casa',
  'sharedWidgets.connectAgent.route.plugin': '插件端点',
  'sharedWidgets.connectAgent.routeLine.pluginWrite':
    '插件工具将按名称直接呈现并立即执行修改。仅自身提供 MCP 服务的插件支持此模式，且 Codex 暂不支持。',
  'sharedWidgets.connectAgent.routeLine.pluginRead':
    '插件工具将按名称直接呈现。仅自身提供 MCP 服务的插件支持此模式，且 Codex 暂不支持。',
  'sharedWidgets.connectAgent.routeLine.tempsWrite':
    '每次修改都会先提出方案，经你确认后才会执行。',
  'sharedWidgets.connectAgent.routeLine.tempsRead':
    '智能体仅可查看，无法进行任何修改。',
  'sharedWidgets.connectAgent.connectionLabel': '连接方式',
  'sharedWidgets.connectAgent.accessLabel': '访问权限',
  'sharedWidgets.connectAgent.noDirectPluginNote':
    '名为 {{plugin}} 的插件没有独立连接：客户端已将该名称保留给 Web.Casa。',
  'sharedWidgets.connectAgent.cannotWriteTitle': '你的角色无权修改项目',
  'sharedWidgets.connectAgent.cannotWriteDescription':
    '你创建的密钥同样无法修改项目。请选择“只读”，或联系管理员授予 User 角色。',
  'sharedWidgets.connectAgent.cannotCreateKeysTitle':
    '你的角色无权创建 API 密钥',
  'sharedWidgets.connectAgent.cannotCreateKeysDescription':
    '无论是否只读，连接智能体都会为其创建一个密钥。请联系管理员授予 User 角色。',
  'sharedWidgets.connectAgent.mcpOffTitle': 'MCP 服务器未开启',
  'sharedWidgets.connectAgent.mcpOffDescription':
    '在开启之前，智能体无法连接到此实例。',
  'sharedWidgets.connectAgent.mcpEnabledToast': 'MCP 服务器已启用',
  'sharedWidgets.connectAgent.turnOn': '开启',
  'sharedWidgets.connectAgent.aiAccessOffTitle': '此插件的 AI 访问未开启',
  'sharedWidgets.connectAgent.pastePromptHeading':
    '将此提示词粘贴到你的智能体中',
  'sharedWidgets.connectAgent.copyPrompt': '复制提示词',
  'sharedWidgets.connectAgent.cliLoginFootnoteBefore':
    '经你在浏览器中批准后，智能体会通过 Web.Casa CLI 登录。该登录凭证将在 90 天内拥有你的全部角色权限；你随时可以在',
  'sharedWidgets.connectAgent.apiKeysLink': 'API 密钥',
  'sharedWidgets.connectAgent.cliLoginFootnoteAfter':
    '中吊销该登录凭证或其创建的密钥。',
  'sharedWidgets.updateToken.errorTitle': '更新连接令牌失败',
  'sharedWidgets.updateToken.successToast': '令牌更新成功',
  'sharedWidgets.updateToken.invalidTokenFallback': '访问令牌无效',
  'sharedWidgets.updateToken.title': '更新访问令牌',
  'sharedWidgets.updateToken.descriptionBefore': '更新以下连接的访问令牌：',
  'sharedWidgets.updateToken.genericError': '更新令牌时发生错误',
  'sharedWidgets.updateToken.accessTokenLabel': '访问令牌',
  'sharedWidgets.updateToken.accessTokenRequired': '请输入访问令牌',
  'sharedWidgets.updateToken.accessTokenMinLength':
    '访问令牌至少需要 10 个字符',
  'sharedWidgets.updateToken.accessTokenNotEmpty': '访问令牌不能为空',
  'sharedWidgets.updateToken.accessTokenHelp': '请输入此连接的新个人访问令牌',
  'sharedWidgets.updateToken.refreshTokenLabel': '刷新令牌（可选）',
  'sharedWidgets.updateToken.refreshTokenHelp':
    '如果你的提供商支持，可填写可选的刷新令牌',
  'sharedWidgets.updateToken.cancel': '取消',
  'sharedWidgets.updateToken.updating': '正在更新…',
  'sharedWidgets.updateToken.submit': '更新令牌',
  'sharedWidgets.featureMaturity.experimental': '实验性',
  'sharedWidgets.featureMaturity.beta': '测试版',
  'sharedWidgets.featureMaturity.experimentalTooltip':
    '正处于积极开发中，可能会有大幅改动或被移除，暂不建议在生产中依赖。',
  'sharedWidgets.featureMaturity.betaTooltip':
    '现已可供使用。数据模型和 API 在版本迭代中仍可能发生变化。',
  'sharedWidgets.featureMaturity.triggerAria': '{{label}}功能。查看详情',
  'sharedWidgets.featureMaturity.learnMore': '了解此标签含义',
  'sharedWidgets.sandboxSelect.placeholder': '选择沙箱…',
  'sharedWidgets.sandboxSelect.loading': '正在加载沙箱…',
  'sharedWidgets.sandboxSelect.loadError': '无法加载你的沙箱',
  'sharedWidgets.sandboxSelect.empty': '你还没有沙箱',
  'sharedWidgets.sandboxSelect.status.stopped': '已停止',
  'sharedWidgets.sandboxSelect.status.suspended': '已挂起',
  'sharedWidgets.sandboxSelect.status.creating': '创建中',
  'sharedWidgets.sandboxSelect.status.starting': '启动中',
  'sharedWidgets.sandboxSelect.status.stopping': '停止中',
  'sharedWidgets.sandboxSelect.status.pending': '等待中',
  'sharedWidgets.sandboxSelect.status.failed': '失败',
  'sharedWidgets.sandboxSelect.status.error': '错误',
  'sharedWidgets.sandboxSelect.status.paused': '已暂停',
  'sharedWidgets.sandboxSelect.status.expired': '已过期',
  'sharedWidgets.tableColumnPicker.columns': '列',
  'sharedWidgets.tableColumnPicker.visibleColumns': '显示的列',
  'sharedWidgets.tableColumnPicker.required': '必需',
  'sharedWidgets.tableColumnPicker.resetToDefaults': '恢复默认',
  'sharedWidgets.gitExpired.defaultOperation': '读取此仓库',
  'sharedWidgets.gitExpired.message':
    '你的 Git 提供商连接授权已失效，因此 Web.Casa 无法{{operation}}。请重新连接提供商以恢复访问。',
  'sharedWidgets.gitExpired.reconnectButton': '重新连接提供商',
  'sharedWidgets.signOutApps.none': '你未在任何应用中登录。',
  'sharedWidgets.signOutApps.one': '已退出 {{count}} 个应用会话。',
  'sharedWidgets.signOutApps.other': '已退出 {{count}} 个应用会话。',
  'sharedWidgets.sidebar.toggle': '切换侧边栏',
  'sharedWidgets.envDisplay.empty': '暂无可用环境变量',
  'sharedWidgets.envDisplay.countOne': '共有 {{count}} 个可用环境变量',
  'sharedWidgets.envDisplay.countOther': '共有 {{count}} 个可用环境变量',
  'sharedWidgets.envDisplay.revealing': '正在显示…',
  'sharedWidgets.envDisplay.revealValues': '显示明文',
  'sharedWidgets.envDisplay.unmask': '取消掩码',
  'sharedWidgets.envDisplay.hideValues': '隐藏明文',
  'sharedWidgets.envDisplay.mask': '掩码隐藏',
  'sharedWidgets.envDisplay.maskedBadge': '已掩码',
  'sharedWidgets.envDisplay.revealError': '无法显示环境变量值。',
} as const satisfies Record<keyof typeof enSharedShellWidgets, string>
