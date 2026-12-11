// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enNodesMeshLifecycle = {
  // Shared mesh fallbacks (mesh-ui.tsx, MeshHubCard.tsx, MeshTurnOffCard.tsx)
  'nodesMesh.common.serverNoAnswer': 'The server did not answer.',
  'nodesMesh.common.checkPermissions': 'Check your permissions and try again.',

  // MeshHubCard.tsx
  'nodesMesh.hub.title': 'Mesh hub',
  'nodesMesh.hub.description':
    'Two nodes that both sit behind NAT cannot dial each other. A hub — the control plane or a node both reach — relays their traffic. Each hop stays encrypted, but the hub decrypts what it relays: pick a machine you control.',
  'nodesMesh.hub.readError': 'Could not read the WireGuard mesh state',
  'nodesMesh.hub.startingHint': 'Available once the WireGuard mesh is up.',
  'nodesMesh.hub.offHint':
    'Hubs relay traffic on the WireGuard mesh, which is off. Turn it on under “Over the internet” in Worker Nodes above; members that cannot reach each other then show here with how to connect them.',
  'nodesMesh.hub.noHub': 'No hub',
  'nodesMesh.hub.noHubLower': 'no hub',
  'nodesMesh.hub.toastSetTitle': '{{name}} is the mesh hub',
  'nodesMesh.hub.toastRemovedTitle': 'Mesh hub removed',
  'nodesMesh.hub.toastSetDescription':
    'Pairs that never connect move onto it within a few minutes.',
  'nodesMesh.hub.toastRemovedDescription':
    'Relayed pairs go back to trying the direct path.',
  'nodesMesh.hub.toastErrorTitle': 'Could not change the mesh hub',
  'nodesMesh.hub.unreachableOne':
    '{{count}} pair cannot connect: choose a member both sides reach.',
  'nodesMesh.hub.unreachableOther':
    '{{count}} pairs cannot connect: choose a member both sides reach.',
  'nodesMesh.hub.noOtherMembers':
    'No other members on the mesh yet: add a node and its links show here.',
  'nodesMesh.hub.allDirectOne':
    'All {{count}} pair of mesh members connects directly.',
  'nodesMesh.hub.allDirectOther':
    'All {{count}} pairs of mesh members connect directly.',
  'nodesMesh.hub.confirmRemoveTitle': 'Remove the mesh hub?',
  'nodesMesh.hub.confirmSetTitle': 'Make {{name}} the mesh hub?',
  'nodesMesh.hub.confirmRemoveDescription':
    'Members that only reach each other through the hub lose that link.',
  'nodesMesh.hub.confirmSetDescription':
    '{{name}} relays — and can read — the traffic between members that cannot reach each other. Pick a machine you control.',
  'nodesMesh.hub.removeAction': 'Remove hub',
  'nodesMesh.hub.setAction': 'Set hub',

  // MeshTurnOffCard.tsx
  'nodesMesh.turnOff.title': 'Turn off the mesh',
  'nodesMesh.turnOff.description':
    'Possible only while no node, pairing or cluster network depends on it.',
  'nodesMesh.turnOff.alreadyOff': 'The WireGuard mesh is off.',
  'nodesMesh.turnOff.action': 'Turn off mesh',
  'nodesMesh.turnOff.confirmTitle': 'Turn off the WireGuard mesh?',
  'nodesMesh.turnOff.confirmDescription':
    "Nodes can no longer join over the internet until it is turned on again. The control plane's WireGuard interface goes away the next time Web.Casa restarts.",
  'nodesMesh.turnOff.toastSuccessTitle': 'WireGuard mesh turned off',
  'nodesMesh.turnOff.toastSuccessDescription':
    'The control plane stops tending its end; the interface goes away when Web.Casa restarts.',
  'nodesMesh.turnOff.toastErrorTitle': 'Could not turn off the WireGuard mesh',

  // NetworkIdAction.tsx
  'nodesMesh.networkId.toastSuccessTitle':
    'This cluster has its own network ID',
  'nodesMesh.networkId.toastErrorTitle':
    'Could not give this cluster its own network ID',
  'nodesMesh.networkId.toastErrorFallback':
    'Nothing was changed; retry, and check the server logs if it persists.',
  'nodesMesh.networkId.assigning': 'Assigning a network ID…',
  'nodesMesh.networkId.assignAction': 'Give this cluster its own network ID',
  'nodesMesh.networkId.cannotChangeHeading':
    'This cluster cannot get its own network ID yet:',
  'nodesMesh.networkId.blockedBannerOne':
    '{{nodes}} is blocked by another overlay on the same host using network ID {{networkId}}. Instead of removing it there, this cluster can move to a network ID of its own; cross-node traffic pauses for up to 30 seconds while every node follows.',
  'nodesMesh.networkId.blockedBannerOther':
    '{{nodes}} are blocked by another overlay on the same host using network ID {{networkId}}. Instead of removing it there, this cluster can move to a network ID of its own; cross-node traffic pauses for up to 30 seconds while every node follows.',
  'nodesMesh.networkId.heading': 'Network ID {{networkId}}',
  'nodesMesh.networkId.udpPort': '(UDP port {{port}})',
  'nodesMesh.networkId.sectionDescription':
    'Every node’s cross-node network carries this VXLAN network ID. A host can run one overlay per network ID, so if a node also hosts another cluster’s overlay on the same ID, give this cluster its own. Cross-node traffic pauses for up to 30 seconds while every node follows.',

  // NodeNetworkStatusCard.tsx
  'nodesMesh.networkStatus.title': 'Cluster network',
  'nodesMesh.networkStatus.description':
    'How other nodes reach this one, and how its applications find services by name.',
  'nodesMesh.networkStatus.clusterSettingsLink': 'Cluster-wide settings',
  'nodesMesh.networkStatus.privateAddress': 'Private address',
  'nodesMesh.networkStatus.crossNodeNetwork': 'Cross-node network',
  'nodesMesh.networkStatus.overlayNoSubnet': 'No subnet',
  'nodesMesh.networkStatus.overlayNoSubnetDetail':
    'It gets a subnet of the cluster pool when it joins a multi-node cluster.',
  'nodesMesh.networkStatus.overlayConnected': 'Connected on {{cidr}}',
  'nodesMesh.networkStatus.notReported': 'Not reported',
  'nodesMesh.networkStatus.clusterDnsResolver': 'Cluster DNS resolver',
  'nodesMesh.networkStatus.dnsOff': 'Cluster DNS is off',
  'nodesMesh.networkStatus.dnsRunning': 'Running, {{count}} names',
  'nodesMesh.networkStatus.dnsDown': 'Down',

  // NodeAddressRanges.tsx
  'nodesMesh.addressRanges.meshPrefix':
    ': machines on the private network. Each node gets one address from it, shown under ',
  'nodesMesh.addressRanges.meshColumn': 'Mesh',
  'nodesMesh.addressRanges.meshReadyMid':
    '. A worker that joined without an address of its own (it dials this server) is reached at that address, so ',
  'nodesMesh.addressRanges.meshStartingMid':
    ' once the network is up. A worker that joined without an address of its own (it dials this server) is reached at that address, so ',
  'nodesMesh.addressRanges.nodeAddressColumn': 'Node address',
  'nodesMesh.addressRanges.meshOwnPrefix':
    ' shows the same one; a worker joined at its own address (',
  'nodesMesh.addressRanges.meshOwnSuffix': ') shows that one instead.',
  'nodesMesh.addressRanges.computeWithPrefix':
    ': container addresses, a /{{prefixLen}} per node.',
  'nodesMesh.addressRanges.computePlain': ': container addresses.',
  'nodesMesh.addressRanges.noOverlap':
    'The two ranges never overlap: Web.Casa refuses a container range that overlaps the private network.',

  // node-workload.ts & NodeStateStreamStatus.tsx
  'nodesLifecycle.stateStream.lagMs': '{{value}} ms',
  'nodesLifecycle.stateStream.lagSec': '{{value}} s',
  'nodesLifecycle.stateStream.lagMin': '{{value}} min',
  'nodesLifecycle.stateStream.notRunning': 'Not running',
  'nodesLifecycle.stateStream.notRunningDetail':
    'The workload plane does not run in this process, so nodes receive no desired-state stream.',
  'nodesLifecycle.stateStream.lagging': 'Lagging {{lag}}',
  'nodesLifecycle.stateStream.laggingDetail':
    'The visibility watermark is {{lag}} behind: an old open transaction is holding changes back from nodes.',
  'nodesLifecycle.stateStream.ready': 'Ready',
  'nodesLifecycle.stateStream.readyDetail':
    'No node has asked for changes since Web.Casa last started.',
  'nodesLifecycle.stateStream.streaming': 'Streaming',
  'nodesLifecycle.stateStream.streamingDetail':
    'Nodes are picking up changes as they happen.',
  'nodesLifecycle.stateStream.label': 'Updates to nodes',
  'nodesLifecycle.stateStream.aboutLabel': 'About updates to nodes',
  'nodesLifecycle.stateStream.aboutIntro':
    'Nodes learn what to run and which DNS names to answer from this stream, known as the desired-state stream. Without it, nodes pick up no changes.',
  'nodesLifecycle.stateStream.metricDelay': 'Delay',
  'nodesLifecycle.stateStream.metricDelayHelp':
    'How long changes wait on an older database write to finish. A warning shows from {{seconds}} s.',
  'nodesLifecycle.stateStream.metricRequests': 'Requests',
  'nodesLifecycle.stateStream.metricRequestsHelp':
    'Times nodes asked for changes since Web.Casa last started.',
  'nodesLifecycle.stateStream.metricFullRefreshes': 'Full refreshes',
  'nodesLifecycle.stateStream.metricFullRefreshesHelp':
    'Times a node got everything rather than what changed: on first connecting, after a long time away, or after a very large change.',
  'nodesLifecycle.stateStream.loadErrorTitle':
    'Could not load the node state stream status',
  'nodesLifecycle.stateStream.forbidden':
    'You do not have permission to read the stream status.',
  'nodesLifecycle.stateStream.readErrorFallback':
    'The stream status could not be read.',

  // node-placements.ts
  'nodesLifecycle.placements.projectDefault': '{{project}} (project default)',
  'nodesLifecycle.placements.controlPlane': 'control plane',
  'nodesLifecycle.placements.nodeId': 'node {{id}}',
  'nodesLifecycle.placements.nowTargets':
    '{{placement}} now targets {{targets}}',
  'nodesLifecycle.placements.listedWithMore': '{{listed}}; and {{more}} more',
  'nodesLifecycle.placements.updatedSummaryOne':
    'Removed from the target nodes of {{count}} environment: {{listed}}. A machine that rejoins gets a new node ID; add it to these environments if they should use it.',
  'nodesLifecycle.placements.updatedSummaryOther':
    'Removed from the target nodes of {{count}} environments: {{listed}}. A machine that rejoins gets a new node ID; add it to these environments if they should use it.',

  // worker-nodes.ts
  'nodesLifecycle.removalBlocker.drainingOne':
    'Draining — {{count}} container left',
  'nodesLifecycle.removalBlocker.drainingOther':
    'Draining — {{count}} containers left',
  'nodesLifecycle.removalBlocker.drainFirstOne':
    'Drain first — it has {{count}} container',
  'nodesLifecycle.removalBlocker.drainFirstOther':
    'Drain first — it has {{count}} containers',
  'nodesLifecycle.removalBlocker.sandboxesOne':
    'Hosts {{count}} sandbox — destroy it first (draining does not move sandboxes)',
  'nodesLifecycle.removalBlocker.sandboxesOther':
    'Hosts {{count}} sandboxes — destroy them first (draining does not move sandboxes)',

  // useNodeRemoval.tsx
  'nodesLifecycle.remove.consequencesPinned':
    'The node was not removed: it is the only target node of {{targets}}. Removing it would leave them with no target, so they could run on any node. Change their target nodes in each environment’s settings, then remove the node.',
  'nodesLifecycle.remove.consequencesServingWithEnvsPrefix':
    'This node stopped sending heartbeats, so a drain cannot move the {{count}} container(s) live deployments still have on it (',
  'nodesLifecycle.remove.consequencesServingWithEnvsSuffix':
    '). If the host still exists, start its agent and drain it instead. If it is gone for good, remove it anyway: those containers are recorded as orphaned, and any of these environments with no replicas on another node stops serving until you redeploy it.',
  'nodesLifecycle.remove.consequencesServingNoEnvs':
    'This node stopped sending heartbeats, so a drain cannot move the {{count}} container(s) live deployments still have on it. If the host still exists, start its agent and drain it instead. If it is gone for good, remove it anyway: those containers are recorded as orphaned, and any of these environments with no replicas on another node stops serving until you redeploy it.',
  'nodesLifecycle.remove.consequencesUnremovedPrefix':
    'Web.Casa could not confirm that {{count}} container(s) it placed on this node are gone, so the node was not removed: ',
  'nodesLifecycle.remove.consequencesUnremovedSuffix':
    '. Start the agent on the node and try again, or remove them on that host with docker rm -f. If the host is gone for good, remove the node anyway: these containers are then recorded as orphaned and never touched again.',
  'nodesLifecycle.remove.consequencesDefault':
    'Web.Casa removes the containers it left on the node and takes it out of the target nodes of every environment that lists it. The node must host no sandboxes and run no deployment containers; drain it first if it still does.',
  'nodesLifecycle.remove.toastErrorTitle': 'Could not remove node',
  'nodesLifecycle.remove.showSandboxes': 'Show sandboxes',
  'nodesLifecycle.remove.toastRemovedTitle': 'Node removed',
  'nodesLifecycle.remove.toastLostEnvs':
    'These environments were still serving from it; redeploy any with no replicas on another node: {{environments}}.',
  'nodesLifecycle.remove.toastHostComesBack':
    'If the host comes back, remove its containers there with docker rm -f.',
  'nodesLifecycle.remove.toastOrphaned':
    'Some containers could not be removed and were recorded as orphaned. If the host still exists, remove them there with docker rm -f.',
  'nodesLifecycle.remove.toastFailed': 'Failed to remove node',
  'nodesLifecycle.remove.confirmAnyway': 'Remove anyway',
  'nodesLifecycle.remove.confirmNode': 'Remove node',

  // RotateClusterCaDialog.tsx
  'nodesLifecycle.rotateCa.dialogTitle': 'Rotate the cluster CA?',
  'nodesLifecycle.rotateCa.defaultAction': 'Rotate and disconnect workers',
  'nodesLifecycle.rotateCa.typeLabel': 'Type',
  'nodesLifecycle.rotateCa.toastError': 'Failed to rotate the cluster CA',
  'nodesLifecycle.rotateCa.toastSuccessOne':
    'Cluster CA rotated. {{count}} enrollment token revoked.',
  'nodesLifecycle.rotateCa.toastSuccessOther':
    'Cluster CA rotated. {{count}} enrollment tokens revoked.',
  'nodesLifecycle.rotateCa.meshTitle': 'Rotate the cluster CA first',
  'nodesLifecycle.rotateCa.meshCostNone':
    'No workers are enrolled, so nothing needs re-enrolling.',
  'nodesLifecycle.rotateCa.meshCostOne':
    'The {{count}} enrolled worker stops authenticating until re-enrolled with a new join command.',
  'nodesLifecycle.rotateCa.meshCostOther':
    'The {{count}} enrolled workers stop authenticating until re-enrolled with a new join command.',
  'nodesLifecycle.rotateCa.meshDescPrefix': 'The private network would use',
  'nodesLifecycle.rotateCa.meshDescSuffix':
    ', and that range is fine. But this cluster’s CA was created before Web.Casa recorded which addresses its worker certificates name, and those certificates are never revoked, so Web.Casa cannot prove none of them covers the range. A new CA starts with a complete record. {{cost}}',
  'nodesLifecycle.rotateCa.button': 'Rotate cluster CA',
  'nodesLifecycle.rotateCa.meshDialogDescription':
    '{{cost}} Outstanding join commands stop working. Afterwards, turn on the private network.',

  // NodeOverviewAlerts.tsx
  'nodesLifecycle.overviewAlerts.durationMinutesOne': '{{count}} minute',
  'nodesLifecycle.overviewAlerts.durationMinutesOther': '{{count}} minutes',
  'nodesLifecycle.overviewAlerts.durationHoursOne': '{{count}} hour',
  'nodesLifecycle.overviewAlerts.durationHoursOther': '{{count}} hours',
  'nodesLifecycle.overviewAlerts.durationDaysOne': '{{count}} day',
  'nodesLifecycle.overviewAlerts.durationDaysOther': '{{count}} days',
  'nodesLifecycle.overviewAlerts.unreachableTitle': '{{name}} is not reporting',
  'nodesLifecycle.overviewAlerts.unreachableSilent':
    'No heartbeat for {{duration}}. Its workloads may still run, but nothing new is placed on it and its status here is out of date. Check that the agent is running on the machine (systemctl status webcasa-agent).',
  'nodesLifecycle.overviewAlerts.unreachableNever':
    'Its agent has never reported. Check that it is running on the machine (systemctl status webcasa-agent).',
  'nodesLifecycle.overviewAlerts.alarmFallback':
    'An alert rule of this node is firing.',
  'nodesLifecycle.overviewAlerts.openMonitoring': 'Open monitoring',
  'nodesLifecycle.overviewAlerts.openNetworking': 'Open networking',
  'nodesLifecycle.overviewAlerts.dnsDownTitle':
    'Cluster DNS resolver is down on this node',
  'nodesLifecycle.overviewAlerts.dnsDownDescription':
    'Applications here cannot resolve *.temps.local names until it is back.',
  'nodesLifecycle.overviewAlerts.dnsDownWithError':
    'Applications here cannot resolve *.temps.local names until it is back. Last error: {{error}}',
  'nodesLifecycle.overviewAlerts.overlayUnavailableTitle':
    'Cross-node network unavailable',
  'nodesLifecycle.overviewAlerts.overlayUnavailableFallback':
    'The agent reported the cross-node network unavailable without a cause; check its logs.',
  'nodesLifecycle.overviewAlerts.staleSnapshotTitle':
    'Serving its last snapshot',
  'nodesLifecycle.overviewAlerts.ingressErrorTitle':
    'Public traffic is not being served correctly',
  'nodesLifecycle.overviewAlerts.dnsStaleTitleOne':
    '{{count}} application here cannot resolve service names',
  'nodesLifecycle.overviewAlerts.dnsStaleTitleOther':
    '{{count}} applications here cannot resolve service names',
  'nodesLifecycle.overviewAlerts.dnsStaleDescription':
    'They were started before Cluster DNS was on, and a container keeps the nameservers it was created with. Redeploy them.',
  'nodesLifecycle.overviewAlerts.showApplications': 'Show applications',

  // NodeLabelsCard.tsx
  'nodesLifecycle.labels.title': 'Labels',
  'nodesLifecycle.labels.empty': 'No labels.',
  'nodesLifecycle.labels.hintChangePrefix':
    'Change labels on the worker itself, as the user the agent runs as. An agent of this release reports them within seconds; an older one is restarted to pick them up. Check them with',
  'nodesLifecycle.labels.hintChangeSuffix': '.',
  'nodesLifecycle.labels.hintOverridePrefix': 'An agent started with',
  'nodesLifecycle.labels.hintOverrideOr': 'or',
  'nodesLifecycle.labels.hintOverrideSuffix':
    'keeps those labels: the command refuses and says where they are set. Remove the override, restart the agent, then run it again.',

  // NodeRowActions.tsx
  'nodesLifecycle.rowActions.removeAria': 'Remove node {{name}}',
  'nodesLifecycle.rowActions.remove': 'Remove',
} as const
