// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enProjectEnv } from '../en/projectEnv'

export const zhCNProjectEnv = {
  // EnvironmentDetail & SubdomainCard
  'projectEnv.loadErrorTitle': '加载环境失败',
  'projectEnv.subdomain.title': '子域名',
  'projectEnv.subdomain.description':
    '重命名此环境由系统自动管理的主机名。变更生效后，旧子域名会立即停止解析；绑定到此环境的自定义域名不受影响。',
  'projectEnv.subdomain.label': '子域名',
  'projectEnv.subdomain.placeholder': '例如：myapp',
  'projectEnv.subdomain.renameError': '重命名子域名失败',
  'projectEnv.subdomain.updatedToast': '子域名已更新，旧主机名将很快停止解析。',
  'projectEnv.subdomain.invalid':
    '请使用 1–63 个小写字母、数字或连字符，且不能以连字符开头或结尾。',
  'projectEnv.subdomain.help':
    '符合 DNS 规范的标识：小写字母、数字和连字符（最多 63 个字符），服务端会自动规范化大小写。',
  'projectEnv.delete.successToast': '环境已删除',
  'projectEnv.delete.errorFallback': '删除环境失败',
  'projectEnv.dangerZone.title': '危险操作区',
  'projectEnv.dangerZone.description':
    '永久删除此环境及其中的所有内容。此操作无法撤销。',
  'projectEnv.dangerZone.productionProtected':
    '生产环境不可删除，以防误操作造成数据丢失。',
  'projectEnv.dangerZone.deleteButton': '删除环境',
  'projectEnv.dangerZone.resourceType': '环境',
  'projectEnv.dangerZone.consequences':
    '与该环境关联的所有配置、部署记录和数据都将被移除。',

  // Node scheduling roles & hints (node-role.ts)
  'projectEnv.nodeRole.builder.label': '构建节点',
  'projectEnv.nodeRole.builder.description':
    '仅用于构建的节点（temps.sh/role=builder）：只负责构建镜像，绝不运行应用副本。',
  'projectEnv.nodeRole.dedicated.label': '专用节点',
  'projectEnv.nodeRole.dedicated.description':
    '专用节点（temps.sh/role=dedicated）：仅运行在“目标节点”中显式指定了它的环境。未指定节点的部署、标签选择器和自动沙盒调度都会跳过它。',
  'projectEnv.nodeRole.edge.label': '边缘节点',
  'projectEnv.nodeRole.edge.description':
    '边缘节点（temps.sh/role=edge）：就近承接访客流量，缓存应用声明可缓存的内容，并将其他请求转发至运行应用的工作节点。绝不运行应用、构建任务或沙盒。',
  'projectEnv.targetNodesHint.default':
    '将部署限制在指定节点上。留空则使用所有活跃节点。',
  'projectEnv.targetNodesHint.withDedicated':
    '将部署限制在指定节点上。留空则使用除专用节点外的所有活跃节点：专用节点仅运行在此处勾选它的环境，标签选择器不会匹配专用节点。',

  // EnvironmentConfigurationCard
  'projectEnv.inherit': '继承',
  'projectEnv.config.updateErrorTitle': '更新环境配置失败',
  'projectEnv.config.updateSuccessToast': '环境配置已更新',
  'projectEnv.config.saveChanges': '保存更改',

  'projectEnv.git.title': 'Git 与部署',
  'projectEnv.git.branchName': '分支名称',
  'projectEnv.git.branchHelp': '将从此分支触发部署',
  'projectEnv.git.deployOnPush': '推送时自动部署',
  'projectEnv.git.deployOnPushDesc':
    '向此分支推送提交时自动触发部署。关闭后仅支持按需手动部署。',

  'projectEnv.resources.title': '计算资源',
  'projectEnv.resources.cpuHeading': 'CPU 资源',
  'projectEnv.resources.cpuRequest': 'CPU 请求（核）',
  'projectEnv.resources.cpuRequestPlaceholder': '例如：0.1',
  'projectEnv.resources.cpuRequestHelp':
    '最低 CPU 核数（例如：0.25、0.5、1、2）',
  'projectEnv.resources.cpuLimit': 'CPU 上限（核）',
  'projectEnv.resources.noLimit': '无上限',
  'projectEnv.resources.cpuLimitHelp':
    '最高 CPU 核数（例如：0.5、1、2）。留空表示不设上限。',
  'projectEnv.resources.memoryHeading': '内存资源',
  'projectEnv.resources.memoryRequest': '内存请求（MB）',
  'projectEnv.resources.memoryRequestPlaceholder': '例如：128',
  'projectEnv.resources.memoryRequestHelp': '最低内存分配',
  'projectEnv.resources.memoryLimit': '内存上限（MB）',
  'projectEnv.resources.useDefault': '使用默认值',
  'projectEnv.resources.uncapped': '不设上限',
  'projectEnv.resources.memoryLimitHelpBefore':
    '最高内存分配。留空以继承服务/默认上限，或设为',
  'projectEnv.resources.memoryLimitHelpAfter': '以不限制内存上限。',

  'projectEnv.scaling.title': '扩缩容',
  'projectEnv.scaling.replicas': '副本数',
  'projectEnv.scaling.replicasPlaceholder': '例如：1',
  'projectEnv.scaling.replicasHelp': '容器实例数量',
  'projectEnv.scaling.exposedPortBefore': '此环境的暴露端口可在',
  'projectEnv.scaling.exposedPortLocation': '构建与部署 → 部署',
  'projectEnv.scaling.exposedPortAfter': '中配置。',

  'projectEnv.lb.requestRouting': '请求路由',
  'projectEnv.lb.strategy.inherit': '使用项目默认',
  'projectEnv.lb.strategy.roundRobin': '轮询',
  'projectEnv.lb.strategy.preferredNodes': '优先节点',
  'projectEnv.lb.requestRoutingHelp':
    '优先路由到靠近数据库的副本，并在溢出或故障时切往其他节点。项目默认使用轮询策略（除非另行配置）。',
  'projectEnv.lb.preferredNodeIds': '优先节点 ID（按优先级排序）',
  'projectEnv.lb.preferredNodeIdsHelp':
    '控制平面请填写 0。未列出的节点将作为最后的兜底层级。',
  'projectEnv.lb.maxInFlight': '单副本溢出前最大并发请求数',
  'projectEnv.lb.unlimited': '无限制',
  'projectEnv.lb.overflowOnlyPreferred':
    '溢出阈值仅适用于优先节点路由。请清空或修正此无效的已保存值后再继续。',
  'projectEnv.lb.activeHealthChecks': '主动健康检查',
  'projectEnv.lb.activeHealthChecksHelp':
    '停止向 HTTP 探测失败的副本转发流量。若全部副本均不健康，流量将兜底放行至所有副本。',
  'projectEnv.lb.probePath': '探测路径',
  'projectEnv.lb.probePathPlaceholder': '部署健康检查路径',
  'projectEnv.lb.intervalSeconds': '检查间隔（秒）',
  'projectEnv.lb.timeoutSeconds': '超时时间（秒）',
  'projectEnv.lb.unhealthyThreshold': '剔除前连续失败次数',
  'projectEnv.lb.healthyThreshold': '恢复前连续通过次数',
  'projectEnv.lb.err.wholeNumberRange': '请输入 1 到 {{max}} 之间的整数',
  'projectEnv.lb.err.probePath':
    '请填写以 / 开头的路径，不能包含 # 片段或反斜杠（最长 2048 字节）',
  'projectEnv.lb.err.preferredNodeIds':
    '请输入最多 100 个不重复的非负整数节点 ID，用逗号分隔',

  'projectEnv.scaleToZero.title': '缩容至零',
  'projectEnv.scaleToZero.enable': '启用按需休眠',
  'projectEnv.scaleToZero.enableDesc':
    '空闲超时后自动停止容器，并在收到下一次请求时自动唤醒。',
  'projectEnv.scaleToZero.idleTimeout': '空闲超时（秒）',
  'projectEnv.scaleToZero.idleTimeoutHelp':
    '无请求多久后停止容器（60–86400 秒）。默认：300（5 分钟）。',
  'projectEnv.scaleToZero.wakeTimeout': '唤醒超时（秒）',
  'projectEnv.scaleToZero.wakeTimeoutHelp':
    '唤醒时等待容器启动的最长秒数（5–120 秒）。默认：30。',
  'projectEnv.scaleToZero.sleepingNotice':
    '此环境当前处于休眠状态，将在收到下一次请求时自动唤醒。',

  'projectEnv.timeouts.title': '请求超时',
  'projectEnv.timeouts.description':
    '为此环境覆盖全局默认请求超时设置。留空则继承服务/全局默认值（除非管理员另行配置，否则不设超时）；填写 0 可显式强制此环境不设超时。非零值在服务端始终受管理员设置的全局硬上限约束。',
  'projectEnv.timeouts.regularHttp': '常规 HTTP（秒）',
  'projectEnv.timeouts.sseIdle': 'SSE 空闲（秒）',
  'projectEnv.timeouts.wsIdle': 'WebSocket 空闲（秒）',

  'projectEnv.stopTimeout.title': '停机超时',
  'projectEnv.stopTimeout.description':
    '新部署替换旧部署时，旧部署容器在收到 SIGTERM 后、被强制终止前可用于处理在途请求的时间。留空则跟随项目配置（默认 {{seconds}} 秒）。',
  'projectEnv.stopTimeout.secondsLabel': '秒数',
  'projectEnv.stopTimeout.checkToastTitle': '请检查停机超时设置',

  'projectEnv.connectionLimits.title': '连接限制',
  'projectEnv.connectionLimits.description':
    '限制发往此环境上游的最大并发在途请求数，防止卡死或恶意应用耗尽代理连接预算（与其他租户共享节点时尤为重要）。留空则继承服务/全局默认值（默认无限制，除非管理员已配置）；填写 0 可显式强制此环境无限制。超出限制的请求将直接返回 503，不再排队。',
  'projectEnv.connectionLimits.maxLabel': '最大并发连接数',

  'projectEnv.builds.title': '构建',
  'projectEnv.builds.locationLabel': '构建位置',
  'projectEnv.builds.locationDesc':
    '此环境镜像的构建位置。在工作节点上构建可将构建占用的 CPU 和内存与控制平面上的代理及运行中应用隔离开。',
  'projectEnv.builds.inheritFromProject': '继承自项目（{{location}}）',
  'projectEnv.builds.roleHelpPart1': '优先选择带有',
  'projectEnv.builds.roleHelpPart2': '标签的节点。带有',
  'projectEnv.builds.roleHelpPart3':
    '标签的节点仅面向在“目标节点”中选中它的环境执行构建。若无可用工作节点且已开启本地构建，将在控制平面上构建并在日志中说明原因。CI 模式会使用已配置的 GitHub Actions Runner，绝不会回退到本地。',
  'projectEnv.builds.configureCiBuilder': '配置 CI 构建器',
  'projectEnv.builds.noWorkerNotice':
    '当前没有活跃的工作节点。开启本地构建时，节点构建会回退至控制平面；否则需要添加工作节点。',
  'projectEnv.builds.addWorkerLink': '添加工作节点',

  'projectEnv.composePlacement.sectionTitle': 'Compose 编排调度位置',

  'projectEnv.sshTarget.title': '无代理 SSH 目标',
  'projectEnv.sshTarget.label': '目标 SSH 服务器',
  'projectEnv.sshTarget.descCompose':
    '通过 SSH 将纯 image: 模式的 Docker Compose 编排直接部署到已验证的 Docker 主机，无需安装工作节点代理（包含 build: 指令的编排仍需控制平面或工作节点）。与集群节点调度互斥。',
  'projectEnv.sshTarget.descDefault':
    '通过 SSH 将此环境的容器直接部署到已验证的 Docker 主机，无需安装工作节点代理。与集群节点调度及按需缩容至零互斥。',
  'projectEnv.sshTarget.inheritFromProject': '继承自项目（SSH #{{id}}）',
  'projectEnv.sshTarget.localCluster': '本地 / 集群调度',
  'projectEnv.sshTarget.hostKeyMismatchSuffix': ' — 主机密钥不匹配',
  'projectEnv.sshTarget.unverifiedHostKeySuffix': ' — 主机密钥未验证',
  'projectEnv.sshTarget.emptyTitle': '尚未配置 SSH 服务器',
  'projectEnv.sshTarget.emptyDesc':
    '添加任意安装了 Docker 并开启 SSH 的 Linux 服务器（例如边缘 VPS 或独立 GPU 主机），即可无需安装代理直接部署容器并路由 HTTPS 流量。',
  'projectEnv.sshTarget.configureButton': '配置 SSH 服务器',
  'projectEnv.sshTarget.unverifiedBefore':
    '目前尚无已验证主机密钥的 SSH 服务器。请先在',
  'projectEnv.sshTarget.sshServersLink': 'SSH 服务器',
  'projectEnv.sshTarget.unverifiedAfter':
    '页面检查并固定目标主机密钥，然后再将其选为部署目标。',
  'projectEnv.sshTarget.manageBefore': '管理主机密钥、凭据与连通性，请前往',
  'projectEnv.sshTarget.manageAfter': '。',
  'projectEnv.sshTarget.onDemandConflictTitle': 'SSH 目标不支持按需休眠',
  'projectEnv.sshTarget.onDemandConflictDesc':
    '在保存无代理 SSH 服务器目标之前，请先关闭上方的“缩容至零”。',

  'projectEnv.placementWarning.title': '副本无法按当前配置分散调度',

  'projectEnv.nodeScheduling.title': '节点调度',
  'projectEnv.nodeScheduling.protected': '受保护环境',
  'projectEnv.nodeScheduling.protectedDesc':
    'Git 推送不会触发自动部署，部署必须从其他环境晋升而来。',
  'projectEnv.nodeScheduling.antiAffinity': '反亲和性',
  'projectEnv.nodeScheduling.antiAffinityDesc':
    '尽量将副本分散到不同节点上（尽力而为）。',
  'projectEnv.nodeScheduling.targetNodes': '目标节点',
  'projectEnv.nodeScheduling.targetNodesComposeDesc':
    '选择此 Compose 编排首次运行的节点。首次部署后将固定留在该节点，因为其数据卷位于该节点。',
  'projectEnv.nodeScheduling.dedicatedNote':
    '专用节点：仅运行在此处显式选中它的环境。',
  'projectEnv.nodeScheduling.clearSelection': '清除选择',
  'projectEnv.nodeScheduling.labelSelectors': '标签选择器',
  'projectEnv.nodeScheduling.labelSelectorsDesc':
    '仅部署到匹配以下全部标签的节点（逻辑与）。标签选择器不会匹配专用节点；如需使用专用节点请在“目标节点”中勾选。',
  'projectEnv.nodeScheduling.removeLabelAria': '移除标签',
  'projectEnv.nodeScheduling.labelKeyPlaceholder': '键（例如：region）',
  'projectEnv.nodeScheduling.labelValuePlaceholder': '值（例如：us）',
  'projectEnv.nodeScheduling.addLabelAria': '添加标签',

  'projectEnv.security.title': '安全',
  'projectEnv.security.shieldMode': 'Shield 模式',
  'projectEnv.security.shieldFollowsService':
    '跟随服务配置，当前为{{mode}}：{{description}}',
  'projectEnv.security.shieldInherit': '继承（{{mode}}）',
  'projectEnv.security.exemptPaths': '永不质询的路径',
  'projectEnv.security.exemptPathsHelp':
    '每行一个路径；末尾的 /* 匹配其下所有子路径。访问这些路径的请求绝不会被发起质询。',
  'projectEnv.security.forceHttps': '强制 HTTPS',
  'projectEnv.security.forceHttpsDesc':
    '使用 301 将明文 HTTP 请求重定向至 HTTPS。“继承”仅在此环境的主机于本机签发了证书时重定向；若 TLS 由上游终止（CDN 或外部负载均衡器），由于本机无证书触发默认规则，请选择“始终”。Let’s Encrypt HTTP-01 验证路径绝不会被重定向。',
  'projectEnv.security.forceHttpsInherit': '继承（有证书时）',
  'projectEnv.security.forceHttpsAlways': '始终',
  'projectEnv.security.forceHttpsNever': '从不',
  'projectEnv.security.headers': '安全响应头',
  'projectEnv.security.headersDesc': '启用安全响应头',
  'projectEnv.security.headerPreset': '响应头预设',
  'projectEnv.security.headerPresetPlaceholder': '选择预设',
  'projectEnv.security.headerPresetStrict': '严格',
  'projectEnv.security.headerPresetModerate': '适中',
  'projectEnv.security.headerPresetPermissive': '宽松',
  'projectEnv.security.headerPresetHelp': '选择一个预设或手动自定义响应头',
  'projectEnv.security.passwordProtection': '密码保护',
  'projectEnv.security.passwordProtectionDesc': '访问此环境时需要输入密码。',
  'projectEnv.security.password': '密码',
  'projectEnv.security.passwordKeepPlaceholder': '留空以保留当前密码',
  'projectEnv.security.passwordEnterPlaceholder': '输入密码',
  'projectEnv.security.passwordKeepHelp':
    '当前已设置密码。输入新密码即可修改，或留空保留当前密码。',
  'projectEnv.security.passwordSetHelp':
    '设置访客访问此环境时必须输入的密码。密码会经过安全哈希存储。',
  'projectEnv.security.rateLimiting': '速率限制',
  'projectEnv.security.maxReqPerMin': '每分钟最大请求数',
  'projectEnv.security.maxReqPerMinPlaceholder': '例如：600',
  'projectEnv.security.maxReqPerHour': '每小时最大请求数',
  'projectEnv.security.maxReqPerHourPlaceholder': '例如：10000',

  // EnvironmentIngressCard & environment-ingress.ts
  'projectEnvIngress.title': '访问控制',
  'projectEnvIngress.description':
    '选择代理如何判定谁可以访问此环境的 URL，以及访客是否必须登录 Web.Casa。',
  'projectEnvIngress.mode.legacy.title': '传统模式',
  'projectEnvIngress.mode.legacy.description': '由现有访问规则判定每个请求。',
  'projectEnvIngress.mode.shadow.title': '影子模式',
  'projectEnvIngress.mode.shadow.description':
    '仍由现有规则判定；编译后的端点会并行评估，所有判定差异都会计入代理指标。',
  'projectEnvIngress.mode.enforce.title': '强制模式',
  'projectEnvIngress.mode.enforce.description':
    '由编译后的端点直接判定，应用相同的 IP、速率限制、验证码与密码规则，并在开启时强制要求 Web.Casa 登录。',
  'projectEnvIngress.loadErrorTitle': '无法加载访问控制设置',
  'projectEnvIngress.loadErrorFallback': '无法加载该环境的访问控制设置。',
  'projectEnvIngress.updateErrorTitle': '无法更新访问控制设置',
  'projectEnvIngress.updateSuccessToast': '访问控制设置已更新',
  'projectEnvIngress.requireLogin': '需要 Web.Casa 登录',
  'projectEnvIngress.requireLoginDesc':
    '访客会被引导至此控制台登录，仅允许有权查看该项目的人员访问——例如仅限团队内部查看的预发布站点。',
  'projectEnvIngress.status.legacyWithLogin':
    '当前由现有访问规则判定。Web.Casa 登录要求已保存，但仅在强制模式下生效。',
  'projectEnvIngress.status.legacy': '当前由现有访问规则判定。',
  'projectEnvIngress.status.shadowWithLogin':
    '当前由现有访问规则判定；包含 Web.Casa 登录要求的编译后端点会并行评估并记录差异计数。',
  'projectEnvIngress.status.shadow':
    '当前由现有访问规则判定；编译后端点会并行评估并记录差异计数。',
  'projectEnvIngress.status.enforceWithLogin':
    '当前由编译后端点判定，且访客必须登录 Web.Casa。',
  'projectEnvIngress.status.enforce': '当前由编译后端点判定。',

  // EnvironmentVolumesCard & environment-workload.ts
  'projectEnvVolumes.title': '持久化卷',
  'projectEnvVolumes.description':
    '通过将卷挂载到每个副本中，在多次部署之间保留上传文件或 SQLite 数据库等持久化数据。',
  'projectEnvVolumes.resourceType': '卷',
  'projectEnvVolumes.requirement':
    '仅当环境只运行 1 个副本且数据位于控制平面时，才会挂载持久化卷。',
  'projectEnvVolumes.blocker.notEnforced': '此环境的部署尚不支持挂载持久化卷。',
  'projectEnvVolumes.err.nameLength': '请使用 2 到 64 个字符。',
  'projectEnvVolumes.err.namePattern':
    '请使用小写字母、数字、“_”、“.” 或 “-”，且必须以字母或数字开头。',
  'projectEnvVolumes.err.mountAbsolute': '挂载路径必须为绝对路径，例如 /data。',
  'projectEnvVolumes.err.mountRoot': '不能将卷挂载到根目录（/）。',
  'projectEnvVolumes.err.mountDotSegments':
    '挂载路径不能包含 “.” 或 “..” 路径段。',
  'projectEnvVolumes.err.sizeMb': '容量必须为正整数（MB），或留空表示不限制',
  'projectEnvVolumes.location.notCreated': '尚未在节点上创建',
  'projectEnvVolumes.location.controlPlane': '位于控制平面',
  'projectEnvVolumes.location.onNode': '位于节点 {{nodeId}}',
  'projectEnvVolumes.deleteConsequence.attachedNote':
    '它当前挂载在 {{mountPath}}：如果运行中的副本仍在挂载此卷，在取消挂载并重新部署之前删除会被拒绝。',
  'projectEnvVolumes.deleteConsequence.withAttached': '{{base}}{{attached}}',
  'projectEnvVolumes.deleteConsequence.retained':
    '将删除该卷记录，但会保留其数据（已开启删除时保留数据），数据仍{{location}}。',
  'projectEnvVolumes.deleteConsequence.neverCreated':
    '该卷从未在任何节点上创建，因此没有可删除的数据。',
  'projectEnvVolumes.deleteConsequence.controlPlane':
    '其 Docker 卷以及其中的全部数据都将从控制平面删除。',
  'projectEnvVolumes.deleteConsequence.workerNode':
    '将删除该卷记录，但节点 {{nodeId}} 上的数据会被保留：当前版本无法远程清理该节点上的数据，请在该节点上手动移除对应的 Docker 卷。',
  'projectEnvVolumes.toast.deletedWithData': '已删除卷 {{name}} 及其中的数据',
  'projectEnvVolumes.toast.deletedKeptWithReason':
    '已删除卷 {{name}}；数据已保留：{{reason}}',
  'projectEnvVolumes.toast.deleted': '已删除卷 {{name}}',
  'projectEnvVolumes.toast.createdTitle': '已创建卷 {{name}}',
  'projectEnvVolumes.toast.createdDesc':
    '请为其配置挂载路径，以便在下一次部署时生效。',
  'projectEnvVolumes.toast.createError': '无法创建卷',
  'projectEnvVolumes.toast.attachedTitle': '已将 {{name}} 挂载至 {{mountPath}}',
  'projectEnvVolumes.toast.itsMountPath': '其挂载路径',
  'projectEnvVolumes.toast.attachedDesc': '下一次部署时将会挂载此卷。',
  'projectEnvVolumes.toast.attachError': '无法挂载卷',
  'projectEnvVolumes.toast.detachedTitle': '已取消挂载 {{name}}',
  'projectEnvVolumes.toast.detachedDesc':
    '数据仍会保留；下一次部署将不再挂载此卷。',
  'projectEnvVolumes.toast.detachError': '无法取消挂载卷',
  'projectEnvVolumes.toast.deleteError': '无法删除卷',
  'projectEnvVolumes.errorDetailFallback': '{{title}}。',
  'projectEnvVolumes.permissionDenied': '权限不足。',
  'projectEnvVolumes.loadErrorTitle': '无法加载卷列表',
  'projectEnvVolumes.loadErrorFallback': '无法加载此环境的持久化卷。',
  'projectEnvVolumes.readOnlyTitle': '只读',
  'projectEnvVolumes.count.one': '1 个卷',
  'projectEnvVolumes.count.other': '{{count}} 个卷',
  'projectEnvVolumes.empty.part1': '暂无持久化卷。可先创建一个（例如',
  'projectEnvVolumes.empty.part2': '）并将其挂载到',
  'projectEnvVolumes.empty.part3': '，使上传文件在下一次部署后继续保留。',
  'projectEnvVolumes.paginationAria': '卷列表分页',
  'projectEnvVolumes.create.button': '创建卷',
  'projectEnvVolumes.create.description':
    '在运行此环境的节点上创建一个 Docker 命名卷。在挂载之前不会生效。',
  'projectEnvVolumes.create.nameLabel': '名称',
  'projectEnvVolumes.create.nameDesc':
    '2–64 个小写字母、数字、“_”、“.” 或 “-”；在此环境内唯一。',
  'projectEnvVolumes.create.sizeMbLabel': '容量（MB，可选）',
  'projectEnvVolumes.create.retainLabel': '删除卷时保留底层数据',
  'projectEnvVolumes.create.retainDesc':
    '开启后，删除卷仅移除记录，底层 Docker 卷仍保留在对应节点上。',
  'projectEnvVolumes.attach.title': '挂载 {{name}}',
  'projectEnvVolumes.attach.description':
    '从下一次部署起，每个副本都会将其挂载到此路径。已挂载的卷会将环境固定在存放其数据的节点上。',
  'projectEnvVolumes.attach.mountPathLabel': '挂载路径',
  'projectEnvVolumes.attach.mountPathDesc':
    '容器内的绝对路径，例如 /data 或 /app/uploads。',
  'projectEnvVolumes.attach.readOnlyLabel': '以只读方式挂载',
  'projectEnvVolumes.attach.submit': '挂载',
  'projectEnvVolumes.detach.verb': '取消挂载',
  'projectEnvVolumes.detach.consequences':
    '数据会被保留。从下一次部署起，副本将不再挂载该卷，且环境不再受此卷的节点固定约束。',
  'projectEnvVolumes.detach.consequencesAtPath':
    '数据会被保留。从下一次部署起，副本将不再挂载到 {{mountPath}}，且环境不再受此卷的节点固定约束。',
  'projectEnvVolumes.adminOnly.title': '仅限实例管理员',
  'projectEnvVolumes.adminOnly.part1':
    '实例管理员可为此环境配置持久化卷，例如将',
  'projectEnvVolumes.adminOnly.part2': '卷挂载到',
  'projectEnvVolumes.adminOnly.part3':
    '，使上传文件在部署之间得以保留。请联系管理员协助配置。',
  'projectEnvVolumes.status.errorTitle': '无法检查卷的挂载状态',
  'projectEnvVolumes.status.errorFallback': '无法加载卷状态。',
  'projectEnvVolumes.status.mountedTitle': '将在下一次部署时挂载',
  'projectEnvVolumes.status.mountedOne': '下一次部署将挂载 1 个已关联的卷。',
  'projectEnvVolumes.status.mountedOther':
    '下一次部署将挂载 {{count}} 个已关联的卷。',
  'projectEnvVolumes.status.noneAttachedTitle': '尚未挂载任何卷',
  'projectEnvVolumes.status.notMountedTitle': '已关联的卷暂无法挂载',
  'projectEnvVolumes.status.notMountedFooter':
    '在解决此问题前，该环境的下一次部署会因此原因失败。',
  'projectEnvVolumes.row.readOnlySuffix': '（只读）',
  'projectEnvVolumes.row.detached': '未挂载',
  'projectEnvVolumes.row.dataKeptOnDelete': '删除时保留数据',
  'projectEnvVolumes.row.dataLocation': '数据{{location}}。',
  'projectEnvVolumes.row.dataLocationWithReason':
    '数据{{location}}；{{reason}}。',
  'projectEnvVolumes.row.changeMount': '修改挂载',

  // ComposePlacementPanel & compose-placement.ts
  'projectComposePlacement.unknownHost': '未知主机',
  'projectComposePlacement.unknownSshServer': '未知 SSH 服务器',
  'projectComposePlacement.unknownNode': '未知节点',
  'projectComposePlacement.statusUnavailable': '不可用',
  'projectComposePlacement.hostLabelSsh': '{{name}}（无代理 SSH）',
  'projectComposePlacement.summary.notDeployedTitle': '尚未部署',
  'projectComposePlacement.summary.notDeployedDetail':
    '首次部署会运行在已配置的目标 SSH 服务器上，或由调度器在“目标节点”与“标签选择器”范围内择一节点运行；若两者均为空，则可能运行在控制平面或任意工作节点。此后该编排将固定留在该主机上，因为其数据卷位于该主机。',
  'projectComposePlacement.summary.movingOfflineTitle':
    '正在从 {{source}}（{{state}}）迁移至 {{destination}}',
  'projectComposePlacement.summary.movingOfflineDetail':
    '其数据卷位于 {{source}}（当前状态：{{state}}），因此无法得知其运行状态。下一次部署将在 {{destination}} 上以空卷启动；{{source}} 上的原有数据会保留在原地。',
  'projectComposePlacement.summary.movingTitle':
    '正在从 {{source}} 迁移至 {{destination}}',
  'projectComposePlacement.summary.movingDetail':
    '其数据卷位于 {{source}}。下一次部署将在 {{destination}} 上以空卷启动，{{source}} 上的原有数据会保留在原地。',
  'projectComposePlacement.summary.runsOnTitle': '运行于 {{host}}',
  'projectComposePlacement.summary.runsOnDetail':
    '该编排因数据卷所在位置而固定在此主机上。修改“目标节点”或“目标 SSH 服务器”不会迁移它；如需更换主机，请使用“迁移编排”（原有数据会留在原主机）。',
  'projectComposePlacement.loadErrorTitle': '无法加载此 Compose 编排的运行位置',
  'projectComposePlacement.moveButton': '迁移编排',
  'projectComposePlacement.nodesErrorTitle': '无法加载集群节点列表',
  'projectComposePlacement.nodesErrorDesc':
    '当前仍显示该编排的调度位置，但在节点列表加载完成前无法执行迁移：{{error}}',
  'projectComposePlacement.tryAgain': '重试',
  'projectComposePlacement.movePendingTitle': '迁移待生效：重新部署以完成迁移',
  'projectComposePlacement.movePendingActiveDesc':
    '下一次部署会停止 {{source}} 上的编排，并在 {{destination}} 上以空卷启动。{{source}} 上的数据仍会留在原地。',
  'projectComposePlacement.movePendingOfflineDesc':
    '{{source}} 当前为 {{status}}，无法得知该编排在其上的运行状态。迁移需先停止该主机上可能仍在运行的编排，再于 {{destination}} 上以空卷启动。{{source}} 上的数据仍会留在原地。',
  'projectComposePlacement.homeOfflineTitle': '{{host}} 当前状态为 {{status}}',
  'projectComposePlacement.homeOfflineMoveActive':
    '下一次部署无法在该目标主机上启动编排，其数据卷仍留在 {{source}}。请将 {{destination}} 恢复上线，或将编排迁回 {{source}} 以取消迁移并保留数据。',
  'projectComposePlacement.homeOfflineMoveOffline':
    '下一次部署无法在该目标主机上启动编排，且其数据卷位于 {{source}}（状态：{{status}}），运行状态未知。请至少将其中一台主机恢复上线：恢复 {{source}} 可取消迁移并保留数据，或恢复 {{destination}} 以空卷完成迁移。',
  'projectComposePlacement.homeOfflineDefault':
    '在该主机恢复前，此编排的部署均会失败，因为其数据卷位于该主机上。Web.Casa 绝不会自动迁移 Compose 编排；请将该主机恢复上线，或手动迁移编排（原数据会留在原主机）。',
  'projectComposePlacement.driftTitle': '目标设置与当前编排位置不一致',
  'projectComposePlacement.moveErrorTitle': '迁移 Compose 编排失败',
  'projectComposePlacement.moveCancelledToast':
    '已取消迁移：编排将继续留在 {{host}} 并保留其数据',
  'projectComposePlacement.moveScheduledToast':
    '编排将在下一次部署时迁移至 {{host}}',
  'projectComposePlacement.dialog.title': '迁移此 Compose 编排',
  'projectComposePlacement.dialog.descUnpinned':
    '该编排尚未运行过，请选择首次部署的目标主机。',
  'projectComposePlacement.dialog.descPendingActive':
    '其数据卷仍留在 {{source}}。下一次部署将在 {{destination}} 上以空卷启动。选择 {{source}} 可取消迁移并保留数据，或选择其他主机以空卷启动。',
  'projectComposePlacement.dialog.descPendingOffline':
    '其数据卷位于 {{source}}（当前状态：{{status}}），在该主机恢复上线前无法取消迁移。下一次部署将在 {{destination}} 上以空卷启动；你也可以选择其他主机改在那里启动。',
  'projectComposePlacement.dialog.descPinned':
    '当前运行在 {{host}} 上并将数据卷保存在该主机。下一次部署时，Web.Casa 会先停止原主机上的编排，再在你选择的新主机上以空卷启动。',
  'projectComposePlacement.dialog.targetHostAria': '目标主机',
  'projectComposePlacement.dialog.noCandidates':
    '没有其他可用的活跃节点或已验证 SSH 服务器可承接此编排。',
  'projectComposePlacement.dialog.clusterNodesHeading': '控制平面与工作节点',
  'projectComposePlacement.dialog.sshServersHeading':
    '无代理 SSH 服务器（纯镜像 Compose 编排）',
  'projectComposePlacement.dialog.acknowledgeLabel':
    '我已知晓编排将在新主机上以空卷启动；原主机 {{host}} 上的数据会留在原地，不会被复制。',
  'projectComposePlacement.dialog.cancelling': '正在取消…',
  'projectComposePlacement.dialog.moving': '正在迁移…',
  'projectComposePlacement.dialog.cancelMove': '取消迁移',

  // PurgeAssetCacheCard
  'projectAssetCache.title': '静态资源缓存',
  'projectAssetCache.description':
    '静态资源（JS 分块、CSS、字体）会被缓存以支持旧分块兜底回退。如需强制清空此环境的缓存资源，请执行清理。',
  'projectAssetCache.button': '清理资源缓存',
  'projectAssetCache.toast.purgedOne': '已清理 1 个缓存资源',
  'projectAssetCache.toast.purgedOther': '已清理 {{count}} 个缓存资源',
  'projectAssetCache.toast.errorTitle': '清理资源缓存失败',
  'projectAssetCache.toast.errorFallback': '缓存的静态资源保持不变。',
  'projectAssetCache.confirm.verb': '清理',
  'projectAssetCache.confirm.label': '清理缓存',
  'projectAssetCache.confirm.resourceType': '环境资源缓存',
  'projectAssetCache.confirm.consequences':
    '此环境的所有已缓存静态资源都将被删除。持有旧版 HTML 的在线用户在刷新页面前可能会遇到资源加载异常。孤立的数据块会在夜间自动清理。',

  // OutboundActivityCard & OutboundRecordingCard
  'projectOutbound.noun.sandbox': '沙盒',
  'projectOutbound.noun.environment': '环境',
  'projectOutbound.activity.title': '出站活动',
  'projectOutbound.activity.filterAria': '按结果筛选',
  'projectOutbound.activity.outcome.all': '全部结果',
  'projectOutbound.activity.outcome.allowed': '已放行',
  'projectOutbound.activity.outcome.refused': '已拒绝',
  'projectOutbound.activity.outcome.failed': '失败',
  'projectOutbound.activity.badge.allowed': '已放行',
  'projectOutbound.activity.badge.refused': '已拒绝',
  'projectOutbound.activity.badge.failed': '失败',
  'projectOutbound.activity.loadErrorTitle': '无法加载出站活动',
  'projectOutbound.activity.loadErrorFallback':
    '无法加载此{{noun}}已记录的出站连接。',
  'projectOutbound.activity.paginationAria': '出站活动分页',
  'projectOutbound.activity.emptyFiltered': '没有符合此结果的连接记录。',
  'projectOutbound.activity.emptyNone': '暂未记录任何出站连接。',
  'projectOutbound.activity.recordingOffTitle': '出站记录未开启',
  'projectOutbound.activity.recordingOffDesc':
    '开启“记录出站连接”后，此{{noun}}发起的每一条连接都将列在此处，例如：',
  'projectOutbound.activity.col.time': '时间',
  'projectOutbound.activity.col.destination': '目标',
  'projectOutbound.activity.col.outcome': '结果',
  'projectOutbound.activity.col.transfer': '流量',
  'projectOutbound.activity.col.duration': '耗时',
  'projectOutbound.activity.transfer': '发送 {{sent}}，接收 {{received}}',

  'projectOutbound.recording.title': '记录出站连接',
  'projectOutbound.recording.toggleErrorTitle': '无法修改出站连接记录设置',
  'projectOutbound.recording.disabledFallback': '此{{noun}}不会发起任何连接。',
  'projectOutbound.recording.loadErrorTitle': '无法加载出站连接记录状态',
  'projectOutbound.recording.loadErrorFallback':
    '无法加载此{{noun}}是否开启了出站连接记录。',
  'projectOutbound.recording.switchLabel':
    '记录此{{noun}}经由出站代理发起的每一条连接（无论放行或拒绝）',
  'projectOutbound.recording.onButNothingRecorded':
    '已开启记录，但当前没有连接被记录',
  'projectOutbound.recording.notAvailable': '此{{noun}}暂不支持出站连接记录',
  'projectOutbound.recording.theNode': '该节点',
  'projectOutbound.recording.openInNodes': '在“节点”中打开 {{node}}',
  'projectOutbound.recording.exampleIntro':
    '可用后，每条连接将生成一条日志记录，例如：',
  'projectOutbound.recording.unrecordedNodesAria': '未启用记录的节点',
  'projectOutbound.recording.notRecordedOnNode':
    '未在 {{node}} 上记录：{{reason}}',
  'projectOutbound.recording.privacyNote':
    '仅记录目标、结果、字节数和耗时，绝不记录请求头、请求体或查询参数。',
  'projectOutbound.recording.openRecordedConnections': '查看已记录的连接',
  'projectOutbound.recording.environmentAppliesNote':
    '仅对开启后新启动的容器生效：请重新部署以开始记录。仅发往公网目标的 HTTPS 请求会经过记录器（明文 HTTP 保持直连，且保留部署或镜像中配置的代理）；即便之后关闭开关，这些在开启期间启动的容器在被替换前仍依赖所在节点上的记录器正常运行。',
  'projectOutbound.recording.toast.disabled': '已停止记录出站连接',
  'projectOutbound.recording.toast.enabledNotConfigured':
    '已开启记录，但暂未记录任何连接',
  'projectOutbound.recording.toast.enabled': '已开始记录出站连接',
} as const satisfies Record<keyof typeof enProjectEnv, string>
