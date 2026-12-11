// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enNodesMeshLifecycle } from '../en/nodesMeshLifecycle'

export const zhCNNodesMeshLifecycle = {
  // Shared mesh fallbacks
  'nodesMesh.common.serverNoAnswer': '服务器未响应。',
  'nodesMesh.common.checkPermissions': '请检查你的权限后重试。',

  // MeshHubCard.tsx
  'nodesMesh.hub.title': '网格中继节点',
  'nodesMesh.hub.description':
    '位于 NAT 后的两个节点无法互相直连。中继节点（控制平面或双方均可连通的节点）可转发二者之间的流量。每一跳均保持加密，但中继节点会解密转发的数据：请选择一台由你掌控的机器。',
  'nodesMesh.hub.readError': '无法读取 WireGuard 网格状态',
  'nodesMesh.hub.startingHint': '待 WireGuard 网格启动完成后可用。',
  'nodesMesh.hub.offHint':
    '中继节点用于转发 WireGuard 网格流量，但网格当前处于关闭状态。请在上方工作节点的“通过互联网”中开启网格；开启后，无法互通的成员及其连接方案会显示在这里。',
  'nodesMesh.hub.noHub': '不使用中继',
  'nodesMesh.hub.noHubLower': '无中继节点',
  'nodesMesh.hub.toastSetTitle': '已将 {{name}} 设为网格中继节点',
  'nodesMesh.hub.toastRemovedTitle': '已移除网格中继节点',
  'nodesMesh.hub.toastSetDescription':
    '无法直连的节点对将在几分钟内切换至该中继节点。',
  'nodesMesh.hub.toastRemovedDescription':
    '此前经由中继的节点对将恢复尝试直连。',
  'nodesMesh.hub.toastErrorTitle': '无法更改网格中继节点',
  'nodesMesh.hub.unreachableOne':
    '有 {{count}} 对节点无法直连：请选择一个双方均可连通的成员作为中继。',
  'nodesMesh.hub.unreachableOther':
    '有 {{count}} 对节点无法直连：请选择一个双方均可连通的成员作为中继。',
  'nodesMesh.hub.noOtherMembers':
    '网格中尚无其他成员：添加节点后，其连接状态会显示在这里。',
  'nodesMesh.hub.allDirectOne': '全部 {{count}} 对网格成员均已直连。',
  'nodesMesh.hub.allDirectOther': '全部 {{count}} 对网格成员均已直连。',
  'nodesMesh.hub.confirmRemoveTitle': '确认移除网格中继节点？',
  'nodesMesh.hub.confirmSetTitle': '确认将 {{name}} 设为网格中继节点？',
  'nodesMesh.hub.confirmRemoveDescription':
    '仅依赖该中继节点互通的成员将断开连接。',
  'nodesMesh.hub.confirmSetDescription':
    '{{name}} 将转发（并可读取）无法直连的成员之间的流量。请选择一台由你掌控的机器。',
  'nodesMesh.hub.removeAction': '移除中继',
  'nodesMesh.hub.setAction': '设为中继',

  // MeshTurnOffCard.tsx
  'nodesMesh.turnOff.title': '关闭网格',
  'nodesMesh.turnOff.description':
    '仅当没有任何节点、配对任务或集群网络依赖该网格时才可关闭。',
  'nodesMesh.turnOff.alreadyOff': 'WireGuard 网格已关闭。',
  'nodesMesh.turnOff.action': '关闭网格',
  'nodesMesh.turnOff.confirmTitle': '确认关闭 WireGuard 网格？',
  'nodesMesh.turnOff.confirmDescription':
    '在重新开启前，节点将无法通过互联网加入集群。控制平面的 WireGuard 网卡接口会在 Web.Casa 下次重启后移除。',
  'nodesMesh.turnOff.toastSuccessTitle': '已关闭 WireGuard 网格',
  'nodesMesh.turnOff.toastSuccessDescription':
    '控制平面已停止维护网格端；相关网卡接口会在 Web.Casa 重启后移除。',
  'nodesMesh.turnOff.toastErrorTitle': '无法关闭 WireGuard 网格',

  // NetworkIdAction.tsx
  'nodesMesh.networkId.toastSuccessTitle': '已为当前集群分配独立网络 ID',
  'nodesMesh.networkId.toastErrorTitle': '无法为当前集群分配独立网络 ID',
  'nodesMesh.networkId.toastErrorFallback':
    '未做任何更改；请重试，如果问题持续存在，请检查服务端日志。',
  'nodesMesh.networkId.assigning': '正在分配网络 ID…',
  'nodesMesh.networkId.assignAction': '为此集群分配独立网络 ID',
  'nodesMesh.networkId.cannotChangeHeading': '当前集群暂无法分配独立网络 ID：',
  'nodesMesh.networkId.blockedBannerOne':
    '{{nodes}} 与同一主机上使用网络 ID {{networkId}} 的另一个覆盖网络冲突。无需手动移除对方，可为当前集群切换独立的网络 ID；在所有节点同步期间，跨节点流量会暂停最多 30 秒。',
  'nodesMesh.networkId.blockedBannerOther':
    '{{nodes}} 与同一主机上使用网络 ID {{networkId}} 的另一个覆盖网络冲突。无需手动移除对方，可为当前集群切换独立的网络 ID；在所有节点同步期间，跨节点流量会暂停最多 30 秒。',
  'nodesMesh.networkId.heading': '网络 ID {{networkId}}',
  'nodesMesh.networkId.udpPort': '（UDP 端口 {{port}}）',
  'nodesMesh.networkId.sectionDescription':
    '每个节点的跨节点网络都使用此 VXLAN 网络 ID。单台主机上每个网络 ID 仅能运行一个覆盖网络；如果某节点同时运行着使用相同 ID 的其他集群覆盖网络，请为此集群分配独立 ID。在所有节点同步期间，跨节点流量会暂停最多 30 秒。',

  // NodeNetworkStatusCard.tsx
  'nodesMesh.networkStatus.title': '集群网络',
  'nodesMesh.networkStatus.description':
    '其他节点如何访问此节点，以及此节点上的应用如何按名称发现服务。',
  'nodesMesh.networkStatus.clusterSettingsLink': '集群级设置',
  'nodesMesh.networkStatus.privateAddress': '私网地址',
  'nodesMesh.networkStatus.crossNodeNetwork': '跨节点网络',
  'nodesMesh.networkStatus.overlayNoSubnet': '未分配子网',
  'nodesMesh.networkStatus.overlayNoSubnetDetail':
    '加入多节点集群后，系统会从集群地址池中为其分配一个子网。',
  'nodesMesh.networkStatus.overlayConnected': '已连接（{{cidr}}）',
  'nodesMesh.networkStatus.notReported': '未上报',
  'nodesMesh.networkStatus.clusterDnsResolver': '集群 DNS 解析器',
  'nodesMesh.networkStatus.dnsOff': '集群 DNS 已关闭',
  'nodesMesh.networkStatus.dnsRunning': '运行中，{{count}} 条记录',
  'nodesMesh.networkStatus.dnsDown': '已停止',

  // NodeAddressRanges.tsx
  'nodesMesh.addressRanges.meshPrefix':
    '：私有网络中的机器地址段。每个节点都会从中获得一个地址，显示在「',
  'nodesMesh.addressRanges.meshColumn': '网格',
  'nodesMesh.addressRanges.meshReadyMid':
    '」列中。没有自身地址、主动拨号连接当前服务器加入的工作节点将通过该地址通信，因此「',
  'nodesMesh.addressRanges.meshStartingMid':
    '」列中（待网络启动完成后显示）。没有自身地址、主动拨号连接当前服务器加入的工作节点将通过该地址通信，因此「',
  'nodesMesh.addressRanges.nodeAddressColumn': '节点地址',
  'nodesMesh.addressRanges.meshOwnPrefix':
    '」列会显示同一个地址；而通过自身地址（',
  'nodesMesh.addressRanges.meshOwnSuffix':
    '）加入的工作节点则会显示其自身地址。',
  'nodesMesh.addressRanges.computeWithPrefix':
    '：容器地址段，每个节点分配一个 /{{prefixLen}} 子网。',
  'nodesMesh.addressRanges.computePlain': '：容器地址段。',
  'nodesMesh.addressRanges.noOverlap':
    '这两个地址段绝不会重叠：Web.Casa 会拒绝任何与私有网络重叠的容器地址段。',

  // node-workload.ts & NodeStateStreamStatus.tsx
  'nodesLifecycle.stateStream.lagMs': '{{value}} 毫秒',
  'nodesLifecycle.stateStream.lagSec': '{{value}} 秒',
  'nodesLifecycle.stateStream.lagMin': '{{value}} 分钟',
  'nodesLifecycle.stateStream.notRunning': '未运行',
  'nodesLifecycle.stateStream.notRunningDetail':
    '此进程未运行工作负载平面，因此节点不会收到期望状态流。',
  'nodesLifecycle.stateStream.lagging': '延迟 {{lag}}',
  'nodesLifecycle.stateStream.laggingDetail':
    '可见性水位落后 {{lag}}：一个长时间未关闭的事务正阻塞变更下发到节点。',
  'nodesLifecycle.stateStream.ready': '就绪',
  'nodesLifecycle.stateStream.readyDetail':
    '自 Web.Casa 上次启动以来，尚无节点请求变更。',
  'nodesLifecycle.stateStream.streaming': '正在同步',
  'nodesLifecycle.stateStream.streamingDetail': '节点正在实时获取变更。',
  'nodesLifecycle.stateStream.label': '节点状态更新',
  'nodesLifecycle.stateStream.aboutLabel': '关于节点状态更新',
  'nodesLifecycle.stateStream.aboutIntro':
    '节点通过此数据流（即期望状态流）获知需要运行哪些负载以及应解析哪些 DNS 名称。若未启用，节点将无法感知任何变更。',
  'nodesLifecycle.stateStream.metricDelay': '延迟',
  'nodesLifecycle.stateStream.metricDelayHelp':
    '变更等待较早数据库写入完成的时间。超过 {{seconds}} 秒将显示告警。',
  'nodesLifecycle.stateStream.metricRequests': '请求次数',
  'nodesLifecycle.stateStream.metricRequestsHelp':
    '自 Web.Casa 上次启动以来，节点请求变更的总次数。',
  'nodesLifecycle.stateStream.metricFullRefreshes': '全量刷新',
  'nodesLifecycle.stateStream.metricFullRefreshesHelp':
    '节点获取完整快照而非增量变更的次数：首次连接、长时间离线重连或发生超大变更时会触发全量刷新。',
  'nodesLifecycle.stateStream.loadErrorTitle': '无法加载节点状态流信息',
  'nodesLifecycle.stateStream.forbidden': '你没有权限查看节点状态流信息。',
  'nodesLifecycle.stateStream.readErrorFallback': '无法读取节点状态流信息。',

  // node-placements.ts
  'nodesLifecycle.placements.projectDefault': '{{project}}（项目默认）',
  'nodesLifecycle.placements.controlPlane': '控制平面',
  'nodesLifecycle.placements.nodeId': '节点 {{id}}',
  'nodesLifecycle.placements.nowTargets': '{{placement}} 现指向 {{targets}}',
  'nodesLifecycle.placements.listedWithMore': '{{listed}}；另有 {{more}} 个',
  'nodesLifecycle.placements.updatedSummaryOne':
    '已从 {{count}} 个环境的目标节点中移除：{{listed}}。重新加入的机器会获得新的节点 ID；如需这些环境继续使用该机器，请手动将其添加回去。',
  'nodesLifecycle.placements.updatedSummaryOther':
    '已从 {{count}} 个环境的目标节点中移除：{{listed}}。重新加入的机器会获得新的节点 ID；如需这些环境继续使用该机器，请手动将其添加回去。',

  // worker-nodes.ts
  'nodesLifecycle.removalBlocker.drainingOne':
    '正在排空 — 剩余 {{count}} 个容器',
  'nodesLifecycle.removalBlocker.drainingOther':
    '正在排空 — 剩余 {{count}} 个容器',
  'nodesLifecycle.removalBlocker.drainFirstOne':
    '请先排空 — 当前仍有 {{count}} 个容器',
  'nodesLifecycle.removalBlocker.drainFirstOther':
    '请先排空 — 当前仍有 {{count}} 个容器',
  'nodesLifecycle.removalBlocker.sandboxesOne':
    '托管了 {{count}} 个沙箱 — 请先销毁（排空不会迁移沙箱）',
  'nodesLifecycle.removalBlocker.sandboxesOther':
    '托管了 {{count}} 个沙箱 — 请先销毁（排空不会迁移沙箱）',

  // useNodeRemoval.tsx
  'nodesLifecycle.remove.consequencesPinned':
    '节点未被移除：它是 {{targets}} 唯一的目标节点。移除该节点将导致这些环境失去目标约束并可能调度到任意节点。请先在对应环境的设置中修改目标节点，然后再移除此节点。',
  'nodesLifecycle.remove.consequencesServingWithEnvsPrefix':
    '该节点已停止发送心跳，排空操作无法迁移线上部署仍运行在其上的 {{count}} 个容器（',
  'nodesLifecycle.remove.consequencesServingWithEnvsSuffix':
    '）。如果该主机仍存在，请启动其代理后再执行排空；如果该主机已永久下线，可选择强制移除：这些容器将被记录为孤立容器，且在其他节点上没有副本的环境将在重新部署前停止提供服务。',
  'nodesLifecycle.remove.consequencesServingNoEnvs':
    '该节点已停止发送心跳，排空操作无法迁移线上部署仍运行在其上的 {{count}} 个容器。如果该主机仍存在，请启动其代理后再执行排空；如果该主机已永久下线，可选择强制移除：这些容器将被记录为孤立容器，且在其他节点上没有副本的环境将在重新部署前停止提供服务。',
  'nodesLifecycle.remove.consequencesUnremovedPrefix':
    'Web.Casa 无法确认其调度到该节点上的 {{count}} 个容器已被清理，因此未移除节点：',
  'nodesLifecycle.remove.consequencesUnremovedSuffix':
    '。请在该节点上启动代理后重试，或在主机上运行 docker rm -f 手动清理。如果该主机已永久下线，可选择强制移除节点：这些容器将被记录为孤立容器，之后不再对其进行操作。',
  'nodesLifecycle.remove.consequencesDefault':
    'Web.Casa 会清理其留在该节点上的容器，并将其从所有包含该节点的环境目标节点列表中移除。该节点必须未托管沙箱且未运行部署容器；若仍有运行中的工作负载，请先执行排空。',
  'nodesLifecycle.remove.toastErrorTitle': '无法移除节点',
  'nodesLifecycle.remove.showSandboxes': '查看沙箱',
  'nodesLifecycle.remove.toastRemovedTitle': '节点已移除',
  'nodesLifecycle.remove.toastLostEnvs':
    '以下环境此前仍在该节点上提供服务，请重新部署在其他节点上没有副本的环境：{{environments}}。',
  'nodesLifecycle.remove.toastHostComesBack':
    '如果该主机日后恢复上线，请在其上运行 docker rm -f 清理残留容器。',
  'nodesLifecycle.remove.toastOrphaned':
    '部分容器无法确认移除，已记录为孤立容器。如果该主机仍存在，请在其上运行 docker rm -f 手动清理。',
  'nodesLifecycle.remove.toastFailed': '移除节点失败',
  'nodesLifecycle.remove.confirmAnyway': '强制移除',
  'nodesLifecycle.remove.confirmNode': '移除节点',

  // RotateClusterCaDialog.tsx
  'nodesLifecycle.rotateCa.dialogTitle': '确认轮换集群 CA？',
  'nodesLifecycle.rotateCa.defaultAction': '轮换并断开工作节点',
  'nodesLifecycle.rotateCa.typeLabel': '请输入',
  'nodesLifecycle.rotateCa.toastError': '轮换集群 CA 失败',
  'nodesLifecycle.rotateCa.toastSuccessOne':
    '集群 CA 已轮换，已吊销 {{count}} 个注册令牌。',
  'nodesLifecycle.rotateCa.toastSuccessOther':
    '集群 CA 已轮换，已吊销 {{count}} 个注册令牌。',
  'nodesLifecycle.rotateCa.meshTitle': '请先轮换集群 CA',
  'nodesLifecycle.rotateCa.meshCostNone':
    '当前没有已注册的工作节点，因此无需重新注册任何节点。',
  'nodesLifecycle.rotateCa.meshCostOne':
    '现有的 {{count}} 个已注册工作节点将无法继续通过认证，需使用新的加入命令重新注册。',
  'nodesLifecycle.rotateCa.meshCostOther':
    '现有的 {{count}} 个已注册工作节点将无法继续通过认证，需使用新的加入命令重新注册。',
  'nodesLifecycle.rotateCa.meshDescPrefix': '私有网络将使用',
  'nodesLifecycle.rotateCa.meshDescSuffix':
    '，该地址段本身没有问题。但当前集群 CA 创建时 Web.Casa 尚未记录工作节点证书包含的地址，且这些证书不会被吊销，因此 Web.Casa 无法证明其中不包含该网段。新的 CA 将从完整记录开始。{{cost}}',
  'nodesLifecycle.rotateCa.button': '轮换集群 CA',
  'nodesLifecycle.rotateCa.meshDialogDescription':
    '{{cost}} 尚未使用的加入命令将失效。完成后，再开启私有网络。',

  // NodeOverviewAlerts.tsx
  'nodesLifecycle.overviewAlerts.durationMinutesOne': '{{count}} 分钟',
  'nodesLifecycle.overviewAlerts.durationMinutesOther': '{{count}} 分钟',
  'nodesLifecycle.overviewAlerts.durationHoursOne': '{{count}} 小时',
  'nodesLifecycle.overviewAlerts.durationHoursOther': '{{count}} 小时',
  'nodesLifecycle.overviewAlerts.durationDaysOne': '{{count}} 天',
  'nodesLifecycle.overviewAlerts.durationDaysOther': '{{count}} 天',
  'nodesLifecycle.overviewAlerts.unreachableTitle': '{{name}} 未上报心跳',
  'nodesLifecycle.overviewAlerts.unreachableSilent':
    '已 {{duration}} 未收到心跳。该节点上的工作负载可能仍在运行，但不会再调度新负载，且此处显示的状态已过时。请检查机器上的代理是否正在运行（systemctl status webcasa-agent）。',
  'nodesLifecycle.overviewAlerts.unreachableNever':
    '该节点的代理从未上报过状态。请检查机器上的代理是否正在运行（systemctl status webcasa-agent）。',
  'nodesLifecycle.overviewAlerts.alarmFallback':
    '该节点的一条告警规则正在触发。',
  'nodesLifecycle.overviewAlerts.openMonitoring': '查看监控',
  'nodesLifecycle.overviewAlerts.openNetworking': '查看网络',
  'nodesLifecycle.overviewAlerts.dnsDownTitle':
    '此节点上的集群 DNS 解析器已停止',
  'nodesLifecycle.overviewAlerts.dnsDownDescription':
    '在其恢复之前，此节点上的应用无法解析 *.temps.local 域名。',
  'nodesLifecycle.overviewAlerts.dnsDownWithError':
    '在其恢复之前，此节点上的应用无法解析 *.temps.local 域名。最近错误：{{error}}',
  'nodesLifecycle.overviewAlerts.overlayUnavailableTitle': '跨节点网络不可用',
  'nodesLifecycle.overviewAlerts.overlayUnavailableFallback':
    '代理上报跨节点网络不可用，但未提供原因；请检查代理日志。',
  'nodesLifecycle.overviewAlerts.staleSnapshotTitle': '正在使用旧快照提供服务',
  'nodesLifecycle.overviewAlerts.ingressErrorTitle': '公网流量服务异常',
  'nodesLifecycle.overviewAlerts.dnsStaleTitleOne':
    '此节点上有 {{count}} 个应用无法解析服务名称',
  'nodesLifecycle.overviewAlerts.dnsStaleTitleOther':
    '此节点上有 {{count}} 个应用无法解析服务名称',
  'nodesLifecycle.overviewAlerts.dnsStaleDescription':
    '这些应用在启用集群 DNS 之前启动，而容器会一直沿用创建时的域名服务器配置。请重新部署它们。',
  'nodesLifecycle.overviewAlerts.showApplications': '查看应用',

  // NodeLabelsCard.tsx
  'nodesLifecycle.labels.title': '节点标签',
  'nodesLifecycle.labels.empty': '暂无标签。',
  'nodesLifecycle.labels.hintChangePrefix':
    '请在工作节点本身上以代理运行用户的身份修改标签。当前版本的代理会在数秒内自动上报；旧版本需重启代理才能生效。可使用',
  'nodesLifecycle.labels.hintChangeSuffix': '查看当前标签。',
  'nodesLifecycle.labels.hintOverridePrefix': '使用',
  'nodesLifecycle.labels.hintOverrideOr': '或',
  'nodesLifecycle.labels.hintOverrideSuffix':
    '启动的代理会锁定这些标签：上述命令会拒绝修改并说明它们的配置来源。请移除该覆写配置、重启代理后再重新执行。',

  // NodeRowActions.tsx
  'nodesLifecycle.rowActions.removeAria': '移除节点 {{name}}',
  'nodesLifecycle.rowActions.remove': '移除',
} as const satisfies Record<keyof typeof enNodesMeshLifecycle, string>
