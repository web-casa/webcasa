// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enNodesIngress } from '../en/nodesIngress'

export const zhCNNodesIngress = {
  // Common
  'nodesIngress.common.save': '保存',
  'nodesIngress.common.checkPermissionsRetry': '请检查权限后重试。',
  'nodesIngress.common.labelWithDetail': '{{label}}：{{detail}}',

  // WorkerTunnels.tsx (replicaState)
  'nodesIngress.replica.connected': '已连接',
  'nodesIngress.replica.starting': '正在启动',
  'nodesIngress.replica.pending': '等待工作节点接管',
  'nodesIngress.replica.refused': '被工作节点拒绝',
  'nodesIngress.replica.degraded': '已降级',
  'nodesIngress.replica.notRunning': '未运行',

  // ingress-lease.ts & WorkerIngressLease.tsx
  'nodesIngress.lease.heading': '控制平面不可达时',
  'nodesIngress.lease.description':
    '控制平面不可达时，工作节点会继续使用上次同步的路由和证书提供服务，超出该时长后停止。失联期间被移除的工作节点会持续服务至租约到期，或在重新连接并被拒绝后停止。',
  'nodesIngress.lease.validationRequired': '请选择工作节点继续提供服务的时长。',
  'nodesIngress.lease.saveSuccess':
    '已保存。自下次同步起，工作节点在控制平面不可达时将继续服务 {{duration}}。',
  'nodesIngress.lease.saveErrorTitle': '无法保存租约设置',
  'nodesIngress.lease.defaultSuffix': '{{duration}}（默认）',
  'nodesIngress.lease.customDescription': '通过 API 设置。选择预设即可替换。',
  'nodesIngress.lease.preset.fiveMinutesDescription':
    '在控制平面失联后很快停止服务：被移除的工作节点会迅速下线，但短暂中断也会导致其上的应用离线。',
  'nodesIngress.lease.preset.oneDayDescription':
    '可承受最长 1 天的控制平面中断。',
  'nodesIngress.lease.preset.defaultDescription':
    '可承受较长时间的中断，例如作为控制平面的笔记本电脑在周末处于休眠状态。',
  'nodesIngress.lease.preset.thirtyDaysDescription':
    '允许的最长租约。控制平面不可达期间，证书仍无法自动续期。',
  'nodesIngress.lease.unit.day.one': '{{count}} 天',
  'nodesIngress.lease.unit.day.other': '{{count}} 天',
  'nodesIngress.lease.unit.hour.one': '{{count}} 小时',
  'nodesIngress.lease.unit.hour.other': '{{count}} 小时',
  'nodesIngress.lease.unit.minute.one': '{{count}} 分钟',
  'nodesIngress.lease.unit.minute.other': '{{count}} 分钟',
  'nodesIngress.lease.unit.second.one': '{{count}} 秒',
  'nodesIngress.lease.unit.second.other': '{{count}} 秒',

  // WorkerIngressBadge.tsx
  'nodesIngress.badge.tunnel': '{{providers}} 隧道',
  'nodesIngress.badge.directRunning': '开放端口',
  'nodesIngress.badge.directNotRunning': '开放端口：未运行',
  'nodesIngress.badge.directNotRunningTitle': '其监听器未运行',
  'nodesIngress.badge.none': '未配置入口',
  'nodesIngress.badge.noneTitle': '访客尚无法通过此工作节点访问应用',
  'nodesIngress.badge.noneAria': '{{name}} 未配置入口：立即配置',

  // WorkerIngressSummary.tsx
  'nodesIngress.summary.providerRefusedTunnel': '提供商拒绝了该隧道。',
  'nodesIngress.summary.beingCreated': '正在创建',
  'nodesIngress.summary.tunnelRowLabel': '隧道',
  'nodesIngress.summary.tunnelMeta': '· {{provider}} · {{domain}} 下的应用',
  'nodesIngress.summary.alsoOnOthers.one':
    ' · 同时运行在另外 {{count}} 个工作节点上',
  'nodesIngress.summary.alsoOnOthers.other':
    ' · 同时运行在另外 {{count}} 个工作节点上',
  'nodesIngress.summary.noAppsPublished': '尚未发布任何应用。',
  'nodesIngress.summary.failingHostnames.one':
    '有 {{count}} 个主机名未能发布。点击“更改”查看原因。',
  'nodesIngress.summary.failingHostnames.other':
    '有 {{count}} 个主机名未能发布。点击“更改”查看原因。',
  'nodesIngress.summary.defaultAddress': '默认地址',
  'nodesIngress.summary.unreachableYet': '访客尚无法通过此工作节点访问应用。',
  'nodesIngress.summary.setUpIngress': '配置入口',
  'nodesIngress.summary.configureHere': '在此配置',
  'nodesIngress.summary.openPortsLabel': '开放端口',
  'nodesIngress.summary.openPortsWorkerOff':
    '已关闭。此工作节点不承接公网流量。',
  'nodesIngress.summary.openPortsOff': '已关闭',
  'nodesIngress.summary.andAddress': ' 与 {{address}}',
  'nodesIngress.summary.publicAddress': ' · 公网 {{address}}',
  'nodesIngress.summary.keepsServingFor': '继续提供服务 {{lease}}',
  'nodesIngress.summary.removedWhileUnreachableHint':
    ' · 失联期间被移除的工作节点也会持续服务至该时间点',

  // WorkerIngressCard.tsx
  'nodesIngress.card.validation.portNumber': '请输入端口号。',
  'nodesIngress.card.validation.portRange': '请使用 1 到 65535 之间的端口。',
  'nodesIngress.card.validation.publicAddressIp':
    '请输入 IP 地址，即你的 DNS A 或 AAAA 记录所指向的地址。',
  'nodesIngress.card.validation.publicAddressPublic':
    '互联网访客无法访问该地址，请使用公网 IP。',
  'nodesIngress.card.validation.portsDifferent':
    'HTTP 和 HTTPS 必须使用不同的端口。',
  'nodesIngress.card.saveSuccessEnabled':
    '已保存。工作节点将在几秒内应用更改。',
  'nodesIngress.card.saveSuccessDisabled': '已关闭公网入口',
  'nodesIngress.card.staleRevisionTitle': '公网入口已被其他人修改',
  'nodesIngress.card.staleRevisionDescription':
    '此页面加载后已有其他人保存了这些设置，因此未保存你的修改。请加载最新值后重新应用你的更改。',
  'nodesIngress.card.saveErrorTitle': '无法保存公网入口设置',
  'nodesIngress.card.checkErrorTitle': '无法执行连通性检查',
  'nodesIngress.card.checkErrorFallback': '请稍后重试。',
  'nodesIngress.card.tunnelsHeading': '通过隧道',
  'nodesIngress.card.tunnelsIntro':
    '工作节点主动向外连接隧道提供商，访客通过隧道进入，无需公网 IP、开放端口或修改路由器。',
  'nodesIngress.card.tunnelsSetupLink': '使用 API 令牌配置 Cloudflare Tunnel',
  'nodesIngress.card.tunnelsFixedModePrefix':
    '此工作节点自行管理入口，因此 Web.Casa 无法为其添加隧道。请在工作节点上运行 ',
  'nodesIngress.card.tunnelsFixedModeSuffix': '，将入口管理权交由此页面。',
  'nodesIngress.card.heading': '访客如何访问此工作节点',
  'nodesIngress.card.introPrefix':
    '通过此工作节点接收应用流量，并转发到集群中任意工作节点上的容器。应用主机名与证书可在',
  'nodesIngress.card.introDomainsLink': '域名',
  'nodesIngress.card.introSuffix': '页面中管理。',
  'nodesIngress.card.done': '完成',
  'nodesIngress.card.change': '更改',
  'nodesIngress.card.privateOnlyBadge': '仅限私网',
  'nodesIngress.card.tailscaleDetectedBadge': '已检测到 Tailscale',
  'nodesIngress.card.privateCommandHint':
    '待 Tailscale 启动后，在工作节点上以 root 身份运行。',
  'nodesIngress.card.privateFootnotePrefix':
    '此节点仅可通过已在“使其可访问 → 仅我的私网”中设为私网的地址访问应用。如需同时承接公网流量，请在工作节点上运行 ',
  'nodesIngress.card.privateFootnoteSuffix': '。',
  'nodesIngress.card.unconfiguredBody':
    '访客尚无法通过此工作节点访问应用。请选择一种接入方式：隧道可在任意网络环境下工作，无需公网 IP 或开放端口；开放端口则需要一个能将 80 和 443 转发至此处的公网 IP。',
  'nodesIngress.card.unconfiguredAction': '逐步配置入口',
  'nodesIngress.card.agentNotReportingPrefix':
    '此工作节点的代理尚未上报网络地址。请先升级该节点上的 Web.Casa 以在此处管理监听器；在此之前，它仅监听 ',
  'nodesIngress.card.agentNotReportingSuffix': ' 参数指定的地址。',
  'nodesIngress.card.workerOffIntro':
    '此工作节点当前不承接公网流量，且只能在该节点本地更改。请以 root 身份在其上运行：',
  'nodesIngress.card.workerOffDelegatedHint':
    '推荐：随后即可在此页面选择使用隧道或开放端口。',
  'nodesIngress.card.workerOffFixedIntro':
    '或者将配置权保留在工作节点本地，在其主地址上监听 80 和 443 端口（不支持隧道）：',
  'nodesIngress.card.directHeading': '直接通过开放端口',
  'nodesIngress.card.directNotNeededWithTunnel':
    '当前已有隧道承接此工作节点的流量，无需额外开放端口。',
  'nodesIngress.card.directIntro':
    '监听 80 和 443 端口，并将 DNS 指向公网 IP。需要具备公网 IP，或可在路由器上配置端口转发。',
  'nodesIngress.card.directTurnOffHint':
    ' 隧道已承接此工作节点的流量，你可以关闭此处。',
  'nodesIngress.card.directSwitchAria': '通过开放端口接收流量',
  'nodesIngress.card.settingsTrigger': '设置',
  'nodesIngress.card.fixedModeWithPorts':
    '此工作节点自行指定了监听地址和端口（{{http}} 与 {{https}}）。请在工作节点上修改，或将管理权交由此页面：',
  'nodesIngress.card.fixedModeWithoutPorts':
    '此工作节点自行指定了监听地址和端口。请在工作节点上修改，或将管理权交由此页面：',
  'nodesIngress.card.listenLabel': '监听地址',
  'nodesIngress.card.listenAutomatic': '自动',
  'nodesIngress.card.listenAutomaticWithRoute':
    '自动（{{name}} · {{address}}）',
  'nodesIngress.card.listenNotReported': '{{address}}（工作节点未上报）',
  'nodesIngress.card.listenDescription':
    '本机的网络地址。选择“自动”将跟随默认路由。',
  'nodesIngress.card.publicAddressLabel': '公网地址',
  'nodesIngress.card.publicAddressSamePlaceholder':
    '{{address}}（与监听地址相同）',
  'nodesIngress.card.publicAddressRouterPlaceholder':
    '路由器的公网 IP，例如 203.0.113.7',
  'nodesIngress.card.publicAddressDescription': '你的 DNS A 记录所指向的 IP。',
  'nodesIngress.card.localPortsTrigger': '本地端口',
  'nodesIngress.card.httpPortLabel': 'HTTP 端口',
  'nodesIngress.card.httpsPortLabel': 'HTTPS 端口',
  'nodesIngress.card.localPortsHint':
    '仅当本机 80 或 443 端口已被占用，或代理无法绑定 1024 以下端口时才需要修改。访客仍使用 80 和 443 访问，请将其转发至这里的端口。',
  'nodesIngress.card.saveAndTurnOn': '保存并启用',
  'nodesIngress.card.discard': '放弃更改',
  'nodesIngress.card.checkReachability': '检查连通性',
  'nodesIngress.card.unsupportedRoutes.one':
    '有 {{count}} 条应用路由无法通过此工作节点提供服务。',
  'nodesIngress.card.unsupportedRoutes.other':
    '有 {{count}} 条应用路由无法通过此工作节点提供服务。',
  'nodesIngress.card.limitsTrigger': '限制说明',
  'nodesIngress.card.limitsItem1':
    '支持配置了单域名 TLS 证书的容器应用；仅通配符证书不会分发到工作节点。需要静态文件托管、重定向、按需唤醒或工作节点无法执行的安全策略的路由，将无法通过工作节点入口提供服务。',
  'nodesIngress.card.limitsItem2':
    '单个入口工作节点构成单一入口点；如需入口故障转移，请使用带健康检查的负载均衡器。',
  'nodesIngress.card.limitsItem3':
    '控制平面不可达时，工作节点会在上方配置的租约时长内保留上次同步的路由和证书，到期后自动停止服务，直至重新同步。在此期间证书不会自动续期。',
  'nodesIngress.card.limitsItem4':
    '关闭入口前，请先将 DNS 或负载均衡流量切走至其他入口工作节点：关闭操作会立即释放监听端口。',
  'nodesIngress.card.networkHint.cgnat':
    '{{address}} 位于运营商级 NAT（100.64.0.0/10）之后：公网无法向其发起连接，端口转发也无效。请改用隧道接入此工作节点。',
  'nodesIngress.card.networkHint.privatePublicIp':
    '{{address}} 是私网地址，互联网访客无法访问。请填写位于此工作节点前端的路由器公网 IP。',
  'nodesIngress.card.networkHint.behindRouterNoPublicIp':
    '{{listenIp}} 是私网地址：此工作节点位于路由器之后。请在上方填写路由器的公网 IP，并在路由器上将 TCP 80 转发至 {{http}}、将 TCP 443 转发至 {{https}}。没有公网 IP？请改用隧道。',
  'nodesIngress.card.networkHint.behindNat':
    '位于 NAT 之后。请在拥有 {{publicIp}} 的路由器上，将 TCP 80 转发至 {{http}}、将 TCP 443 转发至 {{https}}，然后将 DNS 指向 {{publicIp}}。',
  'nodesIngress.card.networkHint.publicDirect':
    '访客将直接访问 {{target}}：请在本机防火墙及云服务商安全组中放行入站 TCP 80 和 443 端口，然后将 DNS 指向 {{target}}。',
  'nodesIngress.card.listener.listeningOn': '正在监听 {{http}} 与 {{https}}',
  'nodesIngress.card.listener.waitingToBind': '正在等待工作节点绑定监听器…',
  'nodesIngress.card.commandRegionLabel': '命令（可横向滚动）',
  'nodesIngress.card.copyCommand': '复制命令',

  // ingress-setup.ts
  'nodesIngress.setup.subdomainRequired': '请输入子域名，例如 lab。',
  'nodesIngress.setup.subdomainInvalid': '请仅使用字母、数字、连字符和点号。',
  'nodesIngress.setup.hostSuffixRequired': '请输入标签，例如 lab。',
  'nodesIngress.setup.hostSuffixInvalid':
    '请仅使用 1–{{max}} 个字母、数字或单个连字符，且不能包含点号。',
  'nodesIngress.setup.onlyWorkersRunTunnels': '只有工作节点可以运行隧道。',
  'nodesIngress.setup.workerOffReason':
    '该节点不承接公网流量，且只能在该节点本地更改。',
  'nodesIngress.setup.workerFixedReason':
    '该节点自行管理入口，因此 Web.Casa 无法为其添加隧道。',
  'nodesIngress.setup.controlPlaneName': '控制平面',
  'nodesIngress.setup.offlineWorkerReason':
    '该节点当前离线，无法运行隧道。请在该机器上启动其代理：若使用 systemd 服务，请运行下方命令；否则请在其进程管理器下重新启动 `webcasa agent`。约一分钟内此处会显示为活跃。',
  'nodesIngress.setup.inactiveWorkerReason':
    '该节点当前状态为 {{status}}，无法运行隧道。请在“工作节点”下进入其详情页恢复。',
  'nodesIngress.setup.tunnelNotEnabled': '当前构建未启用隧道入口。',
  'nodesIngress.setup.undo.connector': '已删除隧道及其 DNS 记录',
  'nodesIngress.setup.undo.autoManage': '已将 {{domain}} 的自动 DNS 恢复为关闭',
  'nodesIngress.setup.undo.managedDomain': '已从 Web.Casa 中移除 {{domain}}',
  'nodesIngress.setup.undo.provider': '已移除在此页面添加的 Cloudflare 账号',
  'nodesIngress.setup.availability.workersOnly': '工作节点 {{workers}} 在线',
  'nodesIngress.setup.availability.controlPlaneOnly': '{{controlPlane}} 已就绪',
  'nodesIngress.setup.availability.both':
    '{{controlPlane}} 已就绪，工作节点 {{workers}} 在线',
  'nodesIngress.setup.unavailable.removed':
    '工作节点“{{name}}”已不在此集群中。请在“工作节点”中取消勾选后重试。',
  'nodesIngress.setup.unavailable.wrongRole':
    '节点“{{name}}”的角色为 {{role}}，并非工作节点；只有工作节点可以运行隧道。',
  'nodesIngress.setup.unavailable.fixOffline':
    '请在该机器上启动代理（systemd 服务请运行 {{command}}，否则请在进程管理器下运行 `webcasa agent`）',
  'nodesIngress.setup.unavailable.fixOther': '在“工作节点”下进入其详情页恢复',
  'nodesIngress.setup.unavailable.inactive':
    '工作节点“{{name}}”当前状态为 {{status}}，无法运行隧道。{{fix}}，或在“工作节点”中取消勾选后重试。',
  'nodesIngress.setup.step.account': 'Cloudflare 账号 {{name}}',
  'nodesIngress.setup.step.accountCreated':
    '已通过你粘贴的令牌添加，Cloudflare 验证通过。',
  'nodesIngress.setup.step.alreadyInTemps': '已存在于 Web.Casa 中。',
  'nodesIngress.setup.step.domain': '域名 {{zone}}',
  'nodesIngress.setup.step.tunnel': '为 {{domain}} 创建隧道 {{name}}',
  'nodesIngress.setup.step.nodeConnected': '已在 {{name}} 上连接',
  'nodesIngress.setup.step.workersChecking': '正在检查节点连通性…',
  'nodesIngress.setup.step.workersConnected': '已连接。',
  'nodesIngress.setup.step.domainAdding': '正在添加到 Web.Casa…',
  'nodesIngress.setup.step.domainVerifying': '正在检查令牌是否具备管理权限…',
  'nodesIngress.setup.step.domainVerifyFailed':
    'Cloudflare 未确认该令牌可以管理 {{zone}}。请将该区域添加到令牌的 Zone Resources 后重试。',
  'nodesIngress.setup.step.domainAddedAndVerified': '已添加并验证。',
  'nodesIngress.setup.step.tunnelCreating': '正在 Cloudflare 中创建隧道…',
  'nodesIngress.setup.step.tunnelRefused': 'Cloudflare 拒绝了该隧道。',
  'nodesIngress.setup.step.tunnelCreated':
    '已创建，其 DNS 记录由 Web.Casa 管理。',
  'nodesIngress.setup.step.nodeWaiting': '等待中…',
  'nodesIngress.setup.step.statusUnavailable': '状态暂不可用：{{error}}',
  'nodesIngress.setup.step.waitingControlPlane': '等待控制平面启动隧道',
  'nodesIngress.setup.step.waitingWorker': '等待工作节点接管隧道',
  'nodesIngress.setup.step.connections.one':
    '已建立 {{count}} 条到 Cloudflare 的连接',
  'nodesIngress.setup.step.connections.other':
    '已建立 {{count}} 条到 Cloudflare 的连接',
  'nodesIngress.setup.step.noNodeCouldRun': '没有节点能够运行该隧道。',
  'nodesIngress.setup.step.noNodeCouldRunWithReasons':
    '没有节点能够运行该隧道：{{reasons}}',
  'nodesIngress.setup.step.noWorkerCouldRun': '没有工作节点能够运行该隧道。',
  'nodesIngress.setup.step.noWorkerCouldRunWithReasons':
    '没有工作节点能够运行该隧道：{{reasons}}',
} as const satisfies Record<keyof typeof enNodesIngress, string>
