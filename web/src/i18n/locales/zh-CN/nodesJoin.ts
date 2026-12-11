// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enNodesJoin } from '../en/nodesJoin'

export const zhCNNodesJoin = {
  // Shared within nodesJoin
  'nodesJoin.common.tryAgain': '请重试。',

  // WorkerJoinScript.tsx
  'nodesJoin.script.os.legend': '新机器运行什么系统？',
  'nodesJoin.script.os.linuxLabel': 'Linux',
  'nodesJoin.script.os.linuxDescription':
    '服务器、虚拟机或家用主机。它通过 Linux 内核建立 WireGuard 隧道主动连接当前服务器，代理以 systemd 服务运行。安装和加入集群需要 sudo 权限。',
  'nodesJoin.script.os.macosLabel': 'Mac',
  'nodesJoin.script.os.macosDescription':
    '运行 Docker Desktop、OrbStack、colima 或 Rancher Desktop 的 Mac。容器与隧道端点均运行在该应用的虚拟机中，不会在 Mac 本机开放任何网络端口。以当前用户身份运行，无需 sudo，并在登录时自动启动。适合开发和个人使用：Mac 休眠时会离线，唤醒后自动重连。',
  'nodesJoin.script.os.windowsPrefix': 'Windows 无法通过此方式加入。',
  'nodesJoin.script.os.windowsMiddle':
    ' 适用于当前服务器可直接访问其地址的机器（见下方的',
  'nodesJoin.script.os.windowsSuffix': '）。',
  'nodesJoin.script.force.label':
    '该机器已是其他 Web.Casa 集群的工作节点：迁移至此集群',
  'nodesJoin.script.force.descBefore': '未勾选时，',
  'nodesJoin.script.force.descMiddle':
    ' 遇到此类机器（或无法校验其旧集群的机器）会直接中止且不做任何修改。勾选后，命令会附加 ',
  'nodesJoin.script.force.descAfter': ' 参数。',
  'nodesJoin.script.force.warningTitle': '旧集群将失去该工作节点',
  'nodesJoin.script.force.warningDescription':
    '加入会覆盖该机器的代理配置，使其停止响应原有控制平面。请先迁出或清理旧集群运行在它上面的负载，然后在旧集群中移除该节点。',
  'nodesJoin.script.pending': '正在读取当前服务器的运行版本…',
  'nodesJoin.script.pasteMacBefore':
    '请在 Mac 的终端中以当前用户身份粘贴运行（无需 ',
  'nodesJoin.script.pasteMacAfter':
    '），并保持 Docker 应用处于运行状态。仅当上一步成功时才会继续执行下一步。建议开启 Docker 应用的开机自启，以便重启后节点自动恢复。',
  'nodesJoin.script.pasteLinuxBefore': '请在新机器上使用具备 ',
  'nodesJoin.script.pasteLinuxMiddle':
    ' 权限的用户粘贴运行：安装、加入集群和启动代理需要 root 权限。仅当上一步成功时才会继续执行下一步。如果在没有 sudo 的 root Shell 中运行，请去掉 ',
  'nodesJoin.script.pasteLinuxAfter': '。',
  'nodesJoin.script.install.releaseBefore': '将安装 ',
  'nodesJoin.script.install.releaseAfter':
    '（与当前服务器运行的同一版本），以确保工作节点与控制平面版本一致。',
  'nodesJoin.script.install.nightlyBefore': '当前服务器运行的是 ',
  'nodesJoin.script.install.nightlyMiddle':
    ' 之后的构建版本（尚未包含在正式发布版中），因此将安装最新的 nightly 构建版，而非较旧的 ',
  'nodesJoin.script.install.nightlyAfter':
    '。nightly 构建版每日从主分支生成，包含构建前已合并的所有改动。',
  'nodesJoin.script.install.unpinnedBefore':
    '无法读取当前服务器的发布版本，因此将安装最新稳定版，版本可能不匹配。如需固定版本，请参考',
  'nodesJoin.script.install.versionPageLink': '版本页面',
  'nodesJoin.script.install.unpinnedMiddle': '所示版本号并附加参数：',
  'nodesJoin.script.install.unpinnedAfter': '。',

  // AddWorkerNode.tsx
  'nodesJoin.addWorker.title': '添加工作节点',
  'nodesJoin.addWorker.subtitle':
    '支持任意云厂商或家用环境的 Linux 机器，或用于开发的 Mac。节点通过加密私有网络主动连接当前服务器，无需公网 IP。',
  'nodesJoin.addWorker.meshLoadErrorTitle': '无法读取私有网络状态',
  'nodesJoin.addWorker.step1Title': '容器地址段',
  'nodesJoin.addWorker.step2Title': '私有网络',
  'nodesJoin.addWorker.step3Title': '连接机器',
  'nodesJoin.addWorker.notReachable':
    '当前服务器无法通过公网 HTTPS 和公网网格端点从互联网访问，因此工作节点无法主动连接。请使用下方的其他添加方式。',
  'nodesJoin.addWorker.otherWays': '其他添加节点方式',
  'nodesJoin.addWorker.outboundPeer.via':
    '通过此方式加入的工作节点将经由网格中继节点（{{via}}）互相通信。',
  'nodesJoin.addWorker.outboundPeer.needsHubBefore':
    '打算通过此方式添加多个工作节点？请在本页的',
  'nodesJoin.addWorker.outboundPeer.needsHubLocation': '高级 → 网格中继',
  'nodesJoin.addWorker.outboundPeer.needsHubAfter':
    '中选择一个中继节点（通常选择当前服务器）。未配置中继时，这些工作节点之间无法互通。',
  'nodesJoin.addWorker.pool.confirmErrorTitle': '无法确认地址段',
  'nodesJoin.addWorker.pool.resource': '集群网络',
  'nodesJoin.addWorker.pool.perNode': '每节点分配 /{{prefix}} 网段',
  'nodesJoin.addWorker.pool.confirmedBefore': '容器地址将从 ',
  'nodesJoin.addWorker.pool.confirmedAfter': ' 中分配（{{perNode}}）。',
  'nodesJoin.addWorker.pool.change': '更改',
  'nodesJoin.addWorker.pool.cannotChange': '已有节点正在使用，无法再更改。',
  'nodesJoin.addWorker.pool.unconfirmedBefore': '各节点上的容器将从 ',
  'nodesJoin.addWorker.pool.unconfirmedAfter':
    ' 获取私有地址（{{perNode}}）。如果您的服务器或 VPN 已占用该网段，请先更换：一旦有节点加入，此网段将无法修改。',
  'nodesJoin.addWorker.pool.useCidr': '使用 {{cidr}}',
  'nodesJoin.addWorker.pool.chooseAnother': '选择其他网段',
  'nodesJoin.addWorker.privateNetwork.enableErrorTitle': '无法开启私有网络',
  'nodesJoin.addWorker.privateNetwork.onMeshFallback': '已接入网格',
  'nodesJoin.addWorker.privateNetwork.readyPrefix':
    '已开启。当前服务器地址为 {{address}}',
  'nodesJoin.addWorker.privateNetwork.readyCidr': '（所属网段 {{cidr}}）',
  'nodesJoin.addWorker.privateNetwork.readyPortBefore': '，工作节点通过 UDP ',
  'nodesJoin.addWorker.privateNetwork.readyPortAfter': ' 端口连接。',
  'nodesJoin.addWorker.privateNetwork.notUpTitle': '私有网络尚未就绪',
  'nodesJoin.addWorker.privateNetwork.starting': '正在启动私有网络…',
  'nodesJoin.addWorker.privateNetwork.blockedTitle':
    '当前服务器暂无法运行私有网络',
  'nodesJoin.addWorker.privateNetwork.enableDescBefore':
    '为当前服务器与每个工作节点在加密 WireGuard 网络中分配来自 ',
  'nodesJoin.addWorker.privateNetwork.enableDescMiddle':
    ' 的私有地址。当前服务器需对公网开放 UDP ',
  'nodesJoin.addWorker.privateNetwork.enableDescAfter':
    ' 端口。开启后将持续保持启用状态。',
  'nodesJoin.addWorker.privateNetwork.turnOn': '开启私有网络',
  'nodesJoin.addWorker.joinCommand.createErrorTitle': '无法生成加入命令',
  'nodesJoin.addWorker.joinCommand.description':
    '生成在新机器上执行的命令，将自动安装与当前服务器一致的 Web.Casa 版本、加入本集群并启动代理。',
  'nodesJoin.addWorker.joinCommand.createButton': '生成加入命令',
  'nodesJoin.addWorker.joinCommand.expiresBefore':
    '仅显示一次。可添加一台机器，将于 ',
  'nodesJoin.addWorker.joinCommand.expiresAfter': ' 过期。',
  'nodesJoin.addWorker.joinCommand.createAnother': '重新生成一条',
  'nodesJoin.addWorker.joinCommand.joined':
    '{{names}} 已加入，将显示在下方列表中。',
  'nodesJoin.addWorker.joinCommand.waiting': '正在等待机器连接…',
  'nodesJoin.addWorker.ingress.legend': '该工作节点是否承接公网流量？',
  'nodesJoin.addWorker.ingress.delegatedLabel':
    '是，由此控制台统一管理（推荐）',
  'nodesJoin.addWorker.ingress.delegatedDescription':
    '默认不开放端口，待您在其详情页选择接入方式：通过隧道（无需公网 IP 或端口转发）或开放端口。',
  'nodesJoin.addWorker.ingress.fixedLabel': '是，在其主网络地址监听',
  'nodesJoin.addWorker.ingress.fixedDescription':
    '在默认路由所在地址的 80 和 443 端口监听（例如带公网 IP 的 VPS）。不使用隧道。',
  'nodesJoin.addWorker.ingress.privateLabel': '仅限我的私有网络（Tailscale）',
  'nodesJoin.addWorker.ingress.privateDescription':
    '仅在 Tailscale 地址的 443 端口监听（80 端口重定向至 HTTPS），供 Tailnet 内访问应用，不对公网开放。',
  'nodesJoin.addWorker.ingress.offLabel': '否',
  'nodesJoin.addWorker.ingress.offDescription':
    '访客将通过其他工作节点访问其上的应用。本节点不开放公网端口，也不运行隧道。',
  'nodesJoin.addWorker.ingress.changeLaterBefore': '后续可在工作节点上运行 ',
  'nodesJoin.addWorker.ingress.changeLaterAfter': ' 进行修改。',

  // SshEnrollNode.tsx
  'nodesJoin.ssh.introBefore':
    '当前服务器将通过 SSH 登录该工作节点，按需安装 Web.Casa、完成配对并启动代理。目标机器需要运行 Linux 和 Docker，并向当前服务器开放 UDP ',
  'nodesJoin.ssh.introAfter': ' 端口。凭据仅用于本次操作，绝不会保存。',
  'nodesJoin.ssh.field.serverLabel': '服务器',
  'nodesJoin.ssh.field.serverPlaceholder': '203.0.113.10 或 node.example.com',
  'nodesJoin.ssh.field.portLabel': '端口',
  'nodesJoin.ssh.portError.empty': '请输入端口（通常为 22）',
  'nodesJoin.ssh.portError.wholeNumber': '端口必须为整数',
  'nodesJoin.ssh.portError.range': '端口必须在 1 到 65535 之间',
  'nodesJoin.ssh.field.userLabel': '用户名',
  'nodesJoin.ssh.field.loginWithLabel': '认证方式',
  'nodesJoin.ssh.auth.password': '密码',
  'nodesJoin.ssh.auth.privateKey': '私钥',
  'nodesJoin.ssh.auth.agent': '当前服务器的 SSH 代理',
  'nodesJoin.ssh.field.passwordPlaceholder': '{{user}} 的登录密码',
  'nodesJoin.ssh.field.defaultUser': '该用户',
  'nodesJoin.ssh.field.passphrasePlaceholder': '私钥口令（如私钥已加密）',
  'nodesJoin.ssh.auth.agentNoteBefore': '使用当前服务器 ',
  'nodesJoin.ssh.auth.agentNoteMiddle': ' 进程所在 SSH 代理中已加载的密钥（',
  'nodesJoin.ssh.auth.agentNoteAfter': '）。',
  'nodesJoin.ssh.auth.sudoPasswordNote':
    '{{user}} 需要具备 sudo 权限。如果 sudo 提示输入密码，将使用此处填写的密码。',
  'nodesJoin.ssh.auth.sudoKeyNote':
    '{{user}} 需要具备免密 sudo 权限；如需密码验证，请改用密码登录。',
  'nodesJoin.ssh.auth.defaultUserCap': '该用户',
  'nodesJoin.ssh.optional.summary': '节点名称与地址（可选）',
  'nodesJoin.ssh.optional.nameLabel': '节点名称',
  'nodesJoin.ssh.optional.nodeAddressLabel':
    'WireGuard 公网 IP（如与服务器地址不同）',
  'nodesJoin.ssh.checkHostKeyButton': '检查主机密钥',
  'nodesJoin.ssh.probeErrorTitle': '无法读取主机密钥',
  'nodesJoin.ssh.probeErrorFallback': '请检查服务器地址与端口。',
  'nodesJoin.ssh.hostKey.presents':
    '{{address}} 提供的 {{algorithm}} 主机密钥如下：',
  'nodesJoin.ssh.hostKey.compareBefore':
    '请在该服务器的控制台或可信会话中运行以下命令进行比对：',
  'nodesJoin.ssh.hostKey.compareKnownAfter':
    '。如果指纹不一致，请勿继续：响应的可能是其他主机。',
  'nodesJoin.ssh.hostKey.compareUnknownAfter':
    '。如果没有任何一项匹配，请勿继续：响应的可能是其他主机。',
  'nodesJoin.ssh.createErrorTitle': '无法启动纳管',
  'nodesJoin.ssh.confirmAddButton': '确认匹配并添加服务器',
  'nodesJoin.ssh.credentialsMissing': '请先在上方输入{{credential}}。',
  'nodesJoin.ssh.credential.password': '密码',
  'nodesJoin.ssh.credential.privateKey': '私钥',
  'nodesJoin.ssh.progress.loadErrorTitle': '无法读取进度',
  'nodesJoin.ssh.progress.succeededTitle': '已添加 {{name}}',
  'nodesJoin.ssh.progress.detachedBefore':
    '该服务器未安装 systemd，代理已以后台模式启动，重启后不会自动恢复。请在目标服务器上使用进程管理工具运行 ',
  'nodesJoin.ssh.progress.detachedAfter': '。',
  'nodesJoin.ssh.progress.systemdBefore': '其代理已作为 ',
  'nodesJoin.ssh.progress.systemdAfter': ' 运行，会在故障及开机时自动重启。',
  'nodesJoin.ssh.progress.failedTitle': '添加 {{name}} 失败',
  'nodesJoin.ssh.recent.loadErrorTitle': '无法读取最近通过 SSH 添加的服务器',
  'nodesJoin.ssh.recent.title': '最近通过 SSH 添加',

  // WorkerJoinGuide.tsx
  'nodesJoin.guide.withoutSystemdBefore':
    '如果没有 systemd，请改用您自己的进程管理工具运行 ',
  'nodesJoin.guide.withoutSystemdAfter': '。',
  'nodesJoin.guide.generateTokenFirst.description':
    '请先生成加入令牌：加入命令会包含该令牌，工作节点需凭此注册。',
  'nodesJoin.guide.generateTokenFirst.button': '生成加入令牌',
  'nodesJoin.guide.title': '如何添加工作节点',
  'nodesJoin.guide.subtitle': '请选择新机器连接到当前服务器的方式。',
  'nodesJoin.guide.noExternalUrl.title': '未配置外部 URL',
  'nodesJoin.guide.noExternalUrl.beforeLink':
    '以下脚本使用了当前浏览器地址（{{url}}），其他机器上的工作节点可能无法访问。请',
  'nodesJoin.guide.noExternalUrl.link': '设置外部 URL',
  'nodesJoin.guide.noExternalUrl.afterLink': '为工作节点可访问的地址。',
  'nodesJoin.guide.tab.private': '同一私有网络',
  'nodesJoin.guide.tab.internet': '通过互联网',
  'nodesJoin.guide.private.intro':
    '适用于与当前服务器处于同一 VPC、VLAN 或数据中心内网的机器（例如 Hetzner vSwitch 或 AWS VPC）。',
  'nodesJoin.guide.step.installTemps': '在工作节点上安装 Web.Casa',
  'nodesJoin.guide.step.joinCluster': '加入集群',
  'nodesJoin.guide.step.startAgent': '启动代理',
  'nodesJoin.guide.private.replaceIpBefore': '将 ',
  'nodesJoin.guide.private.replaceIpMiddle':
    ' 替换为工作节点与当前服务器共享网络中的地址（例如 ',
  'nodesJoin.guide.private.replaceIpAfter': '）。',
  'nodesJoin.guide.private.startAgentDesc':
    '以 systemd 服务运行工作节点代理，并在故障或开机时自动重启。',
  'nodesJoin.guide.meshLoadErrorTitle': '无法读取 WireGuard 网格状态',
  'nodesJoin.guide.docsLink': '查看完整文档',
  'nodesJoin.guide.internet.startingTitle': 'WireGuard 网格正在启动',
  'nodesJoin.guide.internet.intro':
    '位于其他云厂商或网络的机器可通过加密 WireGuard 网格（{{cidr}}）加入集群。控制平面、工作节点及其容器将通过私有网格地址互相通信。',
  'nodesJoin.guide.internet.method.ssh': '通过 SSH 添加',
  'nodesJoin.guide.internet.method.pair': '由当前服务器连接工作节点',
  'nodesJoin.guide.internet.method.url': '由工作节点连接当前服务器',
  'nodesJoin.guide.urlJoin.httpsMissing.title':
    '无需工作节点地址的加入方式需要 HTTPS',
  'nodesJoin.guide.urlJoin.httpsMissing.beforeCode':
    '{{url}} 当前为明文 HTTP。无公网地址加入时工作节点会直接信任当前服务器的响应，因此 ',
  'nodesJoin.guide.urlJoin.httpsMissing.beforeLink':
    ' 仅支持通过 HTTPS 执行。请',
  'nodesJoin.guide.urlJoin.httpsMissing.link': '设置 https:// 外部 URL',
  'nodesJoin.guide.urlJoin.httpsMissing.afterLink':
    '以支持无公网 IP 的工作节点加入；在此之前，请按以下步骤操作。',
  'nodesJoin.guide.urlJoin.notReachable.title': '外部工作节点无法访问 {{url}}',
  'nodesJoin.guide.urlJoin.notReachable.beforeStrong':
    '该地址仅在当前机器或其私有网络中有效。请改用',
  'nodesJoin.guide.urlJoin.notReachable.beforeLink': '，或',
  'nodesJoin.guide.urlJoin.notReachable.link': '设置公网外部 URL',
  'nodesJoin.guide.urlJoin.notReachable.afterLink': '。',
  'nodesJoin.guide.urlJoin.privateEndpoint.title':
    '工作节点将拨号到当前服务器的私有地址',
  'nodesJoin.guide.urlJoin.privateEndpoint.beforeServe':
    '网格端点为 {{endpoint}}，互联网上的机器无法访问。请改从此处配对工作节点（{{pairMethod}}），或在启动 ',
  'nodesJoin.guide.urlJoin.privateEndpoint.beforePrivateFlag': ' 时传入 ',
  'nodesJoin.guide.urlJoin.privateEndpoint.beforeWgFlag':
    '（若位于 NAT 后，则使用 ',
  'nodesJoin.guide.urlJoin.privateEndpoint.afterWgFlag': '）。',
  'nodesJoin.guide.urlJoin.step.openPort': '开放网格端口',
  'nodesJoin.guide.urlJoin.openPortSameBefore':
    '请在当前服务器和新工作节点上允许来自其他节点的 UDP ',
  'nodesJoin.guide.urlJoin.openPortSameAfter':
    ' 入站流量（包括云服务商防火墙与本机防火墙）。',
  'nodesJoin.guide.urlJoin.openPortForwardedBefore':
    '请在当前服务器上允许来自其他节点的 UDP ',
  'nodesJoin.guide.urlJoin.openPortForwardedMiddle1':
    ' 入站流量（转发至本机端口 ',
  'nodesJoin.guide.urlJoin.openPortForwardedMiddle2':
    '），并在新工作节点上允许 UDP ',
  'nodesJoin.guide.urlJoin.openPortForwardedAfter':
    ' 端口（包括云服务商防火墙与本机防火墙）。',
  'nodesJoin.guide.urlJoin.replacePublicIpBefore': '将 ',
  'nodesJoin.guide.urlJoin.replacePublicIpAfter':
    ' 替换为工作节点的公网 IP，仅在节点接入网格前使用。',
  'nodesJoin.guide.urlJoin.startAgentBefore':
    '工作节点会在一分钟内注册到网格并在下方显示为“已连接”。',
  'nodesJoin.guide.urlJoin.startAgentNatBefore':
    '若位于 NAT 后或公网 IP 不同，请使用 ',
  'nodesJoin.guide.urlJoin.startAgentNatAfter': ' 启动。',
  'nodesJoin.guide.outbound.commandPrompt':
    '该命令包含仅供单个工作节点使用的一次性注册令牌，有效期为 1 小时，且仅显示一次。',
  'nodesJoin.guide.outbound.expiresBefore':
    '仅显示一次。该令牌可注册一个工作节点，将于 ',
  'nodesJoin.guide.outbound.expiresAfter': ' 过期。',
  'nodesJoin.guide.outbound.step.openPort': '在当前服务器上开放网格端口',
  'nodesJoin.guide.outbound.openPortBefore': '请在当前服务器允许 UDP ',
  'nodesJoin.guide.outbound.openPortMiddle': ' 入站流量',
  'nodesJoin.guide.outbound.openPortForwardedBefore': '（转发至本机端口 ',
  'nodesJoin.guide.outbound.openPortForwardedAfter': '）',
  'nodesJoin.guide.outbound.openPortAfter':
    '（包括云服务商防火墙和本机防火墙）。工作节点无需开放任何端口，它将主动向外连接。',
  'nodesJoin.guide.outbound.joinNoteBefore':
    '工作节点会通过 HTTPS 将其 WireGuard 公钥发送给当前服务器，并拨号至 ',
  'nodesJoin.guide.outbound.joinNoteAfter':
    ' 建立网格连接并使用网格地址完成注册，无需公网 IP。',
  'nodesJoin.guide.outbound.startAgentDesc':
    '工作节点将在一分钟内于下方显示为“已连接”。',
  'nodesJoin.guide.outbound.peerVia':
    '其他工作节点将经由网格中继节点（{{via}}）与它通信。',
  'nodesJoin.guide.outbound.peerNeedsHubBefore':
    '如果通过此方式加入多个工作节点，请在本页的',
  'nodesJoin.guide.outbound.peerNeedsHubLocation': '网格中继',
  'nodesJoin.guide.outbound.peerNeedsHubAfter':
    '中选择中继节点（通常选择当前服务器，因为每个此类工作节点都能连通它）；未配置中继时，这些工作节点之间无法互通。',
  'nodesJoin.guide.outbound.directConnectBefore':
    ' 如需允许其他工作节点直连该节点，请使用 ',
  'nodesJoin.guide.outbound.directConnectAfter':
    ' 启动代理，并在该工作节点上开放对应的 UDP 端口。',
  'nodesJoin.guide.pair.createErrorTitle': '无法开始配对',
  'nodesJoin.guide.pair.createErrorFallback': '请检查地址后重试。',
  'nodesJoin.guide.pair.intro':
    '适用于当前服务器可以访问工作节点，但工作节点无法访问当前服务器的场景（例如当前服务器运行在笔记本电脑或 NAT 之后）。由当前服务器主动连接工作节点，双方私钥均不会离开本机。',
  'nodesJoin.guide.pair.macNoteBefore':
    '仅适用于 Linux 工作节点。Mac 无法进行配对：其网格端点运行在 Docker 应用虚拟机内，外部无法主动连接。如需添加 Mac，请使用',
  'nodesJoin.guide.pair.macNoteAddWorker': '添加工作节点',
  'nodesJoin.guide.pair.macNoteMiddle': '并选择 ',
  'nodesJoin.guide.pair.macNoteAfter': '，由 Mac 主动连接当前服务器。',
  'nodesJoin.guide.pair.step1Title': '在工作节点上开放网格端口',
  'nodesJoin.guide.pair.step1Before': '请在工作节点上允许 UDP ',
  'nodesJoin.guide.pair.step1After':
    ' 入站流量（包括云服务商防火墙与本机防火墙）。当前服务器仅需主动对外发起连接。',
  'nodesJoin.guide.pair.step2Title': '创建配对',
  'nodesJoin.guide.pair.addressLabel': '工作节点公网 IP',
  'nodesJoin.guide.pair.nameLabel': '名称（可选）',
  'nodesJoin.guide.pair.createButton': '创建配对',
  'nodesJoin.guide.pair.endedStepTitle': '在 {{name}} 上运行配对命令',
  'nodesJoin.guide.pair.cancelledTitle': '此配对已取消：请重新创建',
  'nodesJoin.guide.pair.expiredTitle': '此配对已过期：请重新创建',
  'nodesJoin.guide.pair.endedCommandInvalid': '原有命令已失效。',
  'nodesJoin.guide.pair.expiredNoAnswer': '节点在过期前未响应。',
  'nodesJoin.guide.pair.newPairingEndpointBefore': '为 ',
  'nodesJoin.guide.pair.newPairingEndpointAfter':
    ' 重新创建配对即可获取新命令。',
  'nodesJoin.guide.pair.newPairingGeneric': '重新创建配对即可获取新命令。',
  'nodesJoin.guide.pair.createNewButton': '创建新配对',
  'nodesJoin.guide.pair.completedStepTitle': '{{name}} 已加入',
  'nodesJoin.guide.pair.completedMessage': '{{name}} 已接入网格。',
  'nodesJoin.guide.pair.completedAgentNote':
    '工作节点加入后，命令会自动启动代理服务。如果此前中途停止，请在工作节点上手动执行：',
  'nodesJoin.guide.pair.activeStepTitle': '在 {{name}} 上运行此命令',
  'nodesJoin.guide.pair.expiresPrefix': '过期时间：',
  'nodesJoin.guide.pair.secretNoteBefore':
    '该命令包含一次性密钥且仅显示这一次。它会先安装 Web.Casa，等待当前服务器通过 ',
  'nodesJoin.guide.pair.secretNoteAfter':
    ' 连接并建立网格与注册，随后自动启动代理服务。',
  'nodesJoin.guide.pair.pipeNoteBefore': '配对码通过管道传给 ',
  'nodesJoin.guide.pair.pipeNoteAfter':
    '，因此不会出现在进程列表或 sudo 日志中；命令前的空格可避免其被写入 Shell 历史记录。',
  'nodesJoin.guide.pendingPairings.cancelErrorTitle': '无法取消配对',
  'nodesJoin.guide.pendingPairings.loadErrorTitle': '无法读取进行中的配对',
  'nodesJoin.guide.pendingPairings.title': '进行中的配对',
  'nodesJoin.guide.pendingPairings.joinedOutbound': '主动外连加入',
  'nodesJoin.guide.pendingPairings.cancelTitle': '取消此配对',
  'nodesJoin.guide.onboarding.enableSuccessTitle': '已启用 WireGuard 网格',
  'nodesJoin.guide.onboarding.enableSuccessDescription':
    '控制平面和工作节点将在一分钟内切入该网格。',
  'nodesJoin.guide.onboarding.enableErrorTitle': '无法启用 WireGuard 网格',
  'nodesJoin.guide.onboarding.enableErrorFallback': '请检查权限后重试。',
  'nodesJoin.guide.onboarding.title': '开启 WireGuard 网格以通过互联网加入机器',
  'nodesJoin.guide.onboarding.description':
    '位于其他云厂商或家中的工作节点仅通过互联网与当前服务器相连。网格会为每个节点在加密 WireGuard 隧道中分配私有地址，使该节点上的容器可以像处于同一局域网一样访问此处的数据库。',
  'nodesJoin.guide.onboarding.bulletCidrBefore': '节点将从 ',
  'nodesJoin.guide.onboarding.bulletCidrAfter':
    ' 获取网格地址，与容器使用的网段相互独立。',
  'nodesJoin.guide.onboarding.bulletPortBefore':
    '每个节点都必须允许来自其他节点的 UDP ',
  'nodesJoin.guide.onboarding.bulletPortAfter': ' 端口流量。',
  'nodesJoin.guide.onboarding.bulletOs':
    '节点需运行带内核级 WireGuard 的 Linux（5.6 及以上版本），或运行带虚拟机网格端点的 Docker 应用的 macOS。',
  'nodesJoin.guide.onboarding.bulletExisting':
    '已处于私有网络中的工作节点将继续沿用原网络。仅当网格中没有任何节点时，才可重新关闭网格。',
  'nodesJoin.guide.onboarding.blockedTitle': '当前服务器暂无法运行网格',
  'nodesJoin.guide.onboarding.enableButton': '启用 WireGuard 网格',
  'nodesJoin.guide.onboarding.cliHint': '或在控制平面主机上执行：',
  'nodesJoin.guide.onboarding.confirmTitle': '确定启用 WireGuard 网格？',
  'nodesJoin.guide.onboarding.confirmDescription':
    '每个节点都必须允许来自其他节点的 UDP {{port}} 端口流量。节点切换期间，跨节点流量可能会中断最多一分钟。仅当网格中没有任何节点时，才可重新关闭网格。',
  'nodesJoin.guide.onboarding.confirmAction': '启用网格',
  'nodesJoin.guide.connection.fixOne': '需要修复项',
  'nodesJoin.guide.connection.fixMany': '{{count}} 项需要修复',
  'nodesJoin.guide.connection.doctorBefore':
    '以上为控制平面视角的状态。如需查看节点本机视角，请在节点上运行 ',
  'nodesJoin.guide.connection.doctorAfter': '。',
  'nodesPage.col.nodeAddress': '节点地址',
  'nodesPage.col.lastHeartbeat': '最近心跳',
  'nodesPage.advancedTrigger': '高级设置：Mesh 中心与关闭、集群网络、DNS 与信任',
  'ssh.viewContainers': '查看容器',
} as const satisfies Record<keyof typeof enNodesJoin, string>
