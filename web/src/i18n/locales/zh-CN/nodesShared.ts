// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enNodesShared } from '../en/nodesShared'

export const zhCNNodesShared = {
  // wireguard-mesh.ts
  'nodesShared.mesh.thisServer': '当前服务器',
  'nodesShared.mesh.connection.connected': '已连接',
  'nodesShared.mesh.connection.stale': '连接已过期',
  'nodesShared.mesh.connection.staleHint':
    '最近 3 分钟内未与控制平面完成握手。',
  'nodesShared.mesh.connection.neverConnected': '未连接',
  'nodesShared.mesh.connection.neverConnectedHint':
    '已注册但从未连通控制平面——请检查两端是否已开放网格 UDP 端口。',
  'nodesShared.mesh.connection.notRegistered': '等待代理启动',
  'nodesShared.mesh.connection.notRegisteredHint':
    '当节点上的代理（webcasa agent）运行后，该节点将自动加入网格。',
  'nodesShared.mesh.connection.waitingForControlPlane': '等待控制平面就绪',
  'nodesShared.mesh.connection.waitingForControlPlaneHint':
    '控制平面端启动完成后，该节点将自动切入网格。',
  'nodesShared.mesh.connection.unknown': '未知',
  'nodesShared.mesh.connection.meshOff': '网格已关闭',
  'nodesShared.mesh.pairing.refused': '已拒绝',
  'nodesShared.mesh.pairing.notReachedYet': '尚未连通',
  'nodesShared.mesh.pairing.waiting': '等待节点响应',
  'nodesShared.mesh.pairing.waitingHint': '请在目标节点上运行配对命令。',
  'nodesShared.mesh.pairing.registering': '正在注册',
  'nodesShared.mesh.pairing.registeringAnsweredHint':
    '节点已响应，正在通过网格完成注册。',
  'nodesShared.mesh.pairing.registeringKeyHint':
    '节点已发送密钥，正在通过网格完成注册。',
  'nodesShared.mesh.pairing.joined': '已加入',
  'nodesShared.mesh.pairing.expired': '已过期',
  'nodesShared.mesh.pairing.expiredHint': '节点始终未响应，请重新创建配对。',
  'nodesShared.mesh.pairing.cancelled': '已取消',
  'nodesShared.mesh.sshStep.queued': '排队中',
  'nodesShared.mesh.sshStep.connecting': '正在连接',
  'nodesShared.mesh.sshStep.authenticating': '正在认证',
  'nodesShared.mesh.sshStep.checkingServer': '正在检查服务器',
  'nodesShared.mesh.sshStep.installingTemps': '正在安装 Web.Casa',
  'nodesShared.mesh.sshStep.pairing': '正在配对',
  'nodesShared.mesh.sshStep.startingAgent': '正在启动代理',
  'nodesShared.mesh.sshStep.waitingHeartbeat': '正在等待首次心跳',
  'nodesShared.mesh.sshStep.done': '已完成',
  'nodesShared.mesh.enrollment.addedNoService': '已添加（无系统服务）',
  'nodesShared.mesh.enrollment.added': '已添加',
  'nodesShared.mesh.enrollment.failed': '失败',
  'nodesShared.mesh.link.direct': '直连',
  'nodesShared.mesh.link.viaHub': '经由中继节点',
  'nodesShared.mesh.link.connecting': '正在连接',
  'nodesShared.mesh.link.unreachable': '无法连接',
  'nodesShared.mesh.hub.controlPlane': '控制平面',
  'nodesShared.mesh.turnOff.blockedFallback':
    '服务器未说明无法关闭网格的原因。',

  // worker-ingress.ts
  'nodesShared.ingress.staleLeaseEnded':
    '自 {{heartbeat}} 起未收到心跳，且其租约已于 {{ends}} 到期：在重新连接前不再承接公网流量。',
  'nodesShared.ingress.staleServingUntil':
    '正在使用 {{heartbeat}} 的最后一次快照提供服务；控制平面暂时不可达。若该工作节点仍在运行，在重新连接前将继续服务至 {{ends}}。',
  'nodesShared.ingress.status.disabledLabel': '已禁用',
  'nodesShared.ingress.status.disabledDescription':
    '启用公网入口以在此工作节点上接收应用流量。',
  'nodesShared.ingress.status.staleLabel': '正在使用旧快照服务',
  'nodesShared.ingress.status.unconfirmedLabel': '未确认',
  'nodesShared.ingress.status.unconfirmedDescription':
    '最近未收到工作节点心跳。将 DNS 指向此处前，请先检查节点连通性。',
  'nodesShared.ingress.status.needsAttentionLabel': '需要关注',
  'nodesShared.ingress.status.waitingForWorkerLabel': '等待工作节点上报',
  'nodesShared.ingress.status.waitingForWorkerDescription':
    '该工作节点尚未上报入口支持情况。请在下方选择监听方式；运行旧版 Web.Casa 的节点需先升级。',
  'nodesShared.ingress.status.startingLabel': '正在启动',
  'nodesShared.ingress.status.startingDescription':
    '正在等待工作节点启动公网监听器并应用配置。',
  'nodesShared.ingress.status.noPublicRoutesLabel': '无公网路由',
  'nodesShared.ingress.status.noPublicRoutesDescription':
    '监听器已运行，但尚未同步到受支持的应用路由。修改 DNS 前请先检查部署与域名配置。',
  'nodesShared.ingress.status.waitingForCertificatesLabel': '等待证书',
  'nodesShared.ingress.status.waitingForCertificatesDescription':
    '公网监听器已运行。导入 HTTPS 流量前，请先配置域名与证书。',
  'nodesShared.ingress.status.someRoutesUnavailableLabel': '部分路由不可用',
  'nodesShared.ingress.status.someRoutesUnavailableDescription':
    '工作节点已开启公网监听，但部分应用路由所需功能暂不支持。修改 DNS 前请先查看下方的排除项。',
  'nodesShared.ingress.status.listenersRunningLabel': '监听器运行中',
  'nodesShared.ingress.status.listenersRunningDescription':
    '工作节点已上报公网监听器与证书。切换生产流量前，请先从集群外部验证域名访问。',
  'nodesShared.ingress.scope.public': '公网',
  'nodesShared.ingress.scope.private': '私网（位于 NAT 后）',
  'nodesShared.ingress.scope.cgnat': '运营商级 NAT（CGNAT）',
  'nodesShared.ingress.scope.local': '仅本地',
  'nodesShared.ingress.macFixedUnavailable':
    '不支持 Mac：其代理以当前用户身份运行，无法监听 80 和 443 端口。请选择“由此控制台管理”并配合隧道使用。',
  'nodesShared.ingress.macPrivateUnavailable':
    '暂不支持 Mac：macOS 上的 Tailscale 没有可供代理监听的 tailscale0 网卡接口。',
  'nodesShared.ingress.privateNotListeningWithError':
    '仅限私网，未在监听：{{error}}',
  'nodesShared.ingress.privateNotListening': '仅限私网，尚未开始监听。',
  'nodesShared.ingress.privateListening':
    '仅限私网：监听于 {{where}} 的 443 端口；80 端口自动重定向至 HTTPS。',
} as const satisfies Record<keyof typeof enNodesShared, string>
