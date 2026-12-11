// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enNodesIngress = {
  // Common
  'nodesIngress.common.save': 'Save',
  'nodesIngress.common.checkPermissionsRetry':
    'Check your permissions and try again.',
  'nodesIngress.common.labelWithDetail': '{{label}}: {{detail}}',

  // WorkerTunnels.tsx (replicaState)
  'nodesIngress.replica.connected': 'Connected',
  'nodesIngress.replica.starting': 'Starting',
  'nodesIngress.replica.pending': 'Waiting for the worker to pick it up',
  'nodesIngress.replica.refused': 'Refused by the worker',
  'nodesIngress.replica.degraded': 'Degraded',
  'nodesIngress.replica.notRunning': 'Not running',

  // ingress-lease.ts & WorkerIngressLease.tsx
  'nodesIngress.lease.heading': 'If the control plane is unreachable',
  'nodesIngress.lease.description':
    'The worker keeps serving its last routes and certificates for this long, then stops. A worker removed while unreachable keeps serving until its lease ends, or until it reconnects and is refused.',
  'nodesIngress.lease.validationRequired':
    'Pick how long the worker keeps serving.',
  'nodesIngress.lease.saveSuccess':
    'Saved. The worker keeps serving for {{duration}} without the control plane, from its next sync.',
  'nodesIngress.lease.saveErrorTitle': 'Could not save the lease',
  'nodesIngress.lease.defaultSuffix': '{{duration}} (default)',
  'nodesIngress.lease.customDescription':
    'Set through the API. Pick a preset to replace it.',
  'nodesIngress.lease.preset.fiveMinutesDescription':
    'Stops soon after the control plane goes away: a removed worker stops quickly, but a short outage takes its apps offline.',
  'nodesIngress.lease.preset.oneDayDescription':
    'Rides out an outage of up to a day.',
  'nodesIngress.lease.preset.defaultDescription':
    'Rides out a long outage, such as a laptop control plane asleep over a weekend.',
  'nodesIngress.lease.preset.thirtyDaysDescription':
    'The longest allowed. Certificates still cannot renew without the control plane.',
  'nodesIngress.lease.unit.day.one': '{{count}} day',
  'nodesIngress.lease.unit.day.other': '{{count}} days',
  'nodesIngress.lease.unit.hour.one': '{{count}} hour',
  'nodesIngress.lease.unit.hour.other': '{{count}} hours',
  'nodesIngress.lease.unit.minute.one': '{{count}} minute',
  'nodesIngress.lease.unit.minute.other': '{{count}} minutes',
  'nodesIngress.lease.unit.second.one': '{{count}} second',
  'nodesIngress.lease.unit.second.other': '{{count}} seconds',

  // WorkerIngressBadge.tsx
  'nodesIngress.badge.tunnel': '{{providers}} tunnel',
  'nodesIngress.badge.directRunning': 'Open ports',
  'nodesIngress.badge.directNotRunning': 'Open ports: not running',
  'nodesIngress.badge.directNotRunningTitle': 'Its listeners are not running',
  'nodesIngress.badge.none': 'No ingress',
  'nodesIngress.badge.noneTitle':
    "Visitors can't reach apps through this worker yet",
  'nodesIngress.badge.noneAria': 'No ingress on {{name}}: set it up',

  // WorkerIngressSummary.tsx
  'nodesIngress.summary.providerRefusedTunnel':
    'The provider refused the tunnel.',
  'nodesIngress.summary.beingCreated': 'Being created',
  'nodesIngress.summary.tunnelRowLabel': 'Tunnel',
  'nodesIngress.summary.tunnelMeta': '· {{provider}} · apps under {{domain}}',
  'nodesIngress.summary.alsoOnOthers.one': ' · also on {{count}} other worker',
  'nodesIngress.summary.alsoOnOthers.other':
    ' · also on {{count}} other workers',
  'nodesIngress.summary.noAppsPublished': 'No apps published yet.',
  'nodesIngress.summary.failingHostnames.one':
    '{{count}} hostname could not be published. Change shows why.',
  'nodesIngress.summary.failingHostnames.other':
    '{{count}} hostnames could not be published. Change shows why.',
  'nodesIngress.summary.defaultAddress': 'default address',
  'nodesIngress.summary.unreachableYet':
    "Visitors can't reach apps through this worker yet.",
  'nodesIngress.summary.setUpIngress': 'Set up ingress',
  'nodesIngress.summary.configureHere': 'Configure here',
  'nodesIngress.summary.openPortsLabel': 'Open ports',
  'nodesIngress.summary.openPortsWorkerOff':
    "Off. The worker doesn't take public traffic.",
  'nodesIngress.summary.openPortsOff': 'Off',
  'nodesIngress.summary.andAddress': ' and {{address}}',
  'nodesIngress.summary.publicAddress': ' · public {{address}}',
  'nodesIngress.summary.keepsServingFor': 'Keeps serving for {{lease}}',
  'nodesIngress.summary.removedWhileUnreachableHint':
    ' · a worker removed while unreachable serves until then',

  // WorkerIngressCard.tsx
  'nodesIngress.card.validation.portNumber': 'Enter a port number.',
  'nodesIngress.card.validation.portRange': 'Use a port from 1 to 65535.',
  'nodesIngress.card.validation.publicAddressIp':
    'Enter an IP address: the one your DNS A or AAAA record points at.',
  'nodesIngress.card.validation.publicAddressPublic':
    'Visitors on the internet cannot reach this address. Use a public IP.',
  'nodesIngress.card.validation.portsDifferent':
    'HTTP and HTTPS need two different ports.',
  'nodesIngress.card.saveSuccessEnabled':
    'Saved. The worker applies it within a few seconds.',
  'nodesIngress.card.saveSuccessDisabled': 'Public ingress turned off',
  'nodesIngress.card.staleRevisionTitle':
    'Public ingress was changed by someone else',
  'nodesIngress.card.staleRevisionDescription':
    'Someone else saved these settings after this page loaded, so nothing was saved. Load their values and apply your change again.',
  'nodesIngress.card.saveErrorTitle': 'Could not save public ingress',
  'nodesIngress.card.checkErrorTitle': 'Could not run the check',
  'nodesIngress.card.checkErrorFallback': 'Try again in a moment.',
  'nodesIngress.card.tunnelsHeading': 'Through a tunnel',
  'nodesIngress.card.tunnelsIntro':
    'The worker connects out to a tunnel provider, and visitors come in through it. No public IP, open port or router change.',
  'nodesIngress.card.tunnelsSetupLink':
    'Set up Cloudflare Tunnel from your API token',
  'nodesIngress.card.tunnelsFixedModePrefix':
    "This worker manages its own ingress, so Web.Casa can't add a tunnel to it. Hand ingress to this page with ",
  'nodesIngress.card.tunnelsFixedModeSuffix': ' on the worker.',
  'nodesIngress.card.heading': 'How visitors reach this worker',
  'nodesIngress.card.introPrefix':
    "Take application traffic on this worker and forward it to containers on any worker in the cluster. Apps' hostnames and certificates are under ",
  'nodesIngress.card.introDomainsLink': 'Domains',
  'nodesIngress.card.introSuffix': '.',
  'nodesIngress.card.done': 'Done',
  'nodesIngress.card.change': 'Change',
  'nodesIngress.card.privateOnlyBadge': 'Private network only',
  'nodesIngress.card.tailscaleDetectedBadge': 'Tailscale detected',
  'nodesIngress.card.privateCommandHint':
    'Run as root on the worker once Tailscale is up.',
  'nodesIngress.card.privateFootnotePrefix':
    'Apps are reachable here only through addresses made private with Make it reachable → Only my private network. To take public traffic too, run ',
  'nodesIngress.card.privateFootnoteSuffix': ' on the worker.',
  'nodesIngress.card.unconfiguredBody':
    "Visitors can't reach apps through this worker yet. Pick one way in: a tunnel works from anywhere, with no public IP or open port; open ports need a public IP that sends 80 and 443 here.",
  'nodesIngress.card.unconfiguredAction': 'Set up ingress step by step',
  'nodesIngress.card.agentNotReportingPrefix':
    "This worker's agent hasn't reported its network addresses. Upgrade Web.Casa on it to manage its listener from here; until then it listens only where its ",
  'nodesIngress.card.agentNotReportingSuffix': ' flag says.',
  'nodesIngress.card.workerOffIntro':
    "This worker doesn't take public traffic, and only the worker can change that. Run this as root on it:",
  'nodesIngress.card.workerOffDelegatedHint':
    'Recommended: then pick a tunnel or open ports here.',
  'nodesIngress.card.workerOffFixedIntro':
    'Or keep the choice on the worker, listening on its main address on ports 80 and 443 (no tunnels):',
  'nodesIngress.card.directHeading': 'Directly, on open ports',
  'nodesIngress.card.directNotNeededWithTunnel':
    'Not needed while the tunnel carries this worker.',
  'nodesIngress.card.directIntro':
    'Listen on ports 80 and 443, with DNS pointing at a public IP. Needs a public IP, or a router you can forward ports on.',
  'nodesIngress.card.directTurnOffHint':
    ' The tunnel already carries this worker, so you can turn this off.',
  'nodesIngress.card.directSwitchAria': 'Take traffic on open ports',
  'nodesIngress.card.settingsTrigger': 'Settings',
  'nodesIngress.card.fixedModeWithPorts':
    'This worker chose its own listen address and ports ({{http}} and {{https}}). Change them on the worker, or hand them to this page:',
  'nodesIngress.card.fixedModeWithoutPorts':
    'This worker chose its own listen address and ports. Change them on the worker, or hand them to this page:',
  'nodesIngress.card.listenLabel': 'Listen on',
  'nodesIngress.card.listenAutomatic': 'Automatic',
  'nodesIngress.card.listenAutomaticWithRoute':
    'Automatic ({{name}} · {{address}})',
  'nodesIngress.card.listenNotReported':
    '{{address}} (not reported by the worker)',
  'nodesIngress.card.listenDescription':
    'An address of this machine. Automatic follows the default route.',
  'nodesIngress.card.publicAddressLabel': 'Public address',
  'nodesIngress.card.publicAddressSamePlaceholder':
    '{{address}} (same as listen address)',
  'nodesIngress.card.publicAddressRouterPlaceholder':
    'Your router’s public IP, e.g. 203.0.113.7',
  'nodesIngress.card.publicAddressDescription':
    'The IP your DNS A record points at.',
  'nodesIngress.card.localPortsTrigger': 'Local ports',
  'nodesIngress.card.httpPortLabel': 'HTTP port',
  'nodesIngress.card.httpsPortLabel': 'HTTPS port',
  'nodesIngress.card.localPortsHint':
    "Change these only when port 80 or 443 is taken on this machine, or the agent can't bind ports below 1024. Visitors still use 80 and 443: forward them to these ports.",
  'nodesIngress.card.saveAndTurnOn': 'Save and turn on',
  'nodesIngress.card.discard': 'Discard',
  'nodesIngress.card.checkReachability': 'Check reachability',
  'nodesIngress.card.unsupportedRoutes.one':
    '{{count}} application route is unavailable through this worker.',
  'nodesIngress.card.unsupportedRoutes.other':
    '{{count}} application routes are unavailable through this worker.',
  'nodesIngress.card.limitsTrigger': 'Limits',
  'nodesIngress.card.limitsItem1':
    'Supports container applications with domain-specific TLS certificates. Wildcard-only certificates are not distributed to workers. Routes that require static-file serving, redirects, wake-up, or security policies that workers cannot enforce stay unavailable through worker ingress.',
  'nodesIngress.card.limitsItem2':
    'A single ingress worker is a single entry point; use a health-checking load balancer for ingress failover.',
  'nodesIngress.card.limitsItem3':
    'Without the control plane, a worker keeps its last routes and certificates for its lease (above), then fails closed until it syncs again. Certificates do not renew in the meantime.',
  'nodesIngress.card.limitsItem4':
    'Before turning ingress off, move DNS or load-balancer traffic to another ingress worker: turning it off releases the ports at once.',
  'nodesIngress.card.networkHint.cgnat':
    "{{address}} is behind carrier-grade NAT (100.64.0.0/10): the internet can't open connections to it and no port forward helps. Use a tunnel for this worker instead.",
  'nodesIngress.card.networkHint.privatePublicIp':
    "{{address}} is a private address, so visitors on the internet can't reach it. Enter the public IP of the router in front of this worker.",
  'nodesIngress.card.networkHint.behindRouterNoPublicIp':
    "{{listenIp}} is a private address: this worker is behind a router. Enter the router's public IP above, and on the router forward TCP 80 to {{http}} and TCP 443 to {{https}}. No public IP? Use a tunnel instead.",
  'nodesIngress.card.networkHint.behindNat':
    'Behind NAT. On the router that owns {{publicIp}}, forward TCP 80 to {{http}} and TCP 443 to {{https}}. Then point DNS at {{publicIp}}.',
  'nodesIngress.card.networkHint.publicDirect':
    "Visitors reach {{target}} directly: allow inbound TCP 80 and 443 in this machine's firewall and your provider's security group, then point DNS at {{target}}.",
  'nodesIngress.card.listener.listeningOn':
    'Listening on {{http}} and {{https}}',
  'nodesIngress.card.listener.waitingToBind':
    'Waiting for the worker to bind its listeners…',
  'nodesIngress.card.commandRegionLabel': 'Command, scrollable',
  'nodesIngress.card.copyCommand': 'Copy command',

  // ingress-setup.ts
  'nodesIngress.setup.subdomainRequired':
    'Enter the subdomain, for example lab.',
  'nodesIngress.setup.subdomainInvalid':
    'Use letters, digits, hyphens and dots only.',
  'nodesIngress.setup.hostSuffixRequired': 'Enter the label, for example lab.',
  'nodesIngress.setup.hostSuffixInvalid':
    'Use 1-{{max}} letters, digits or single hyphens, with no dots.',
  'nodesIngress.setup.onlyWorkersRunTunnels': 'Only workers run tunnels.',
  'nodesIngress.setup.workerOffReason':
    "It doesn't take public traffic, and only the worker can change that.",
  'nodesIngress.setup.workerFixedReason':
    'It manages its own ingress, so Web.Casa cannot add a tunnel to it.',
  'nodesIngress.setup.controlPlaneName': 'Control plane',
  'nodesIngress.setup.offlineWorkerReason':
    'It is offline, so it cannot run a tunnel. Start its agent on that machine: with the systemd service run the command below, otherwise start `webcasa agent` under its supervisor again. It shows as active here within a minute.',
  'nodesIngress.setup.inactiveWorkerReason':
    'It is {{status}}, so it cannot run a tunnel. Bring it back from its page under Worker nodes.',
  'nodesIngress.setup.tunnelNotEnabled':
    'Tunnel ingress is not enabled in this build.',
  'nodesIngress.setup.undo.connector': 'Deleted the tunnel and its DNS records',
  'nodesIngress.setup.undo.autoManage':
    'Turned automatic DNS for {{domain}} back off',
  'nodesIngress.setup.undo.managedDomain': 'Removed {{domain}} from Web.Casa',
  'nodesIngress.setup.undo.provider':
    'Removed the Cloudflare account added on this page',
  'nodesIngress.setup.availability.workersOnly': 'Workers {{workers}} online',
  'nodesIngress.setup.availability.controlPlaneOnly': '{{controlPlane}} ready',
  'nodesIngress.setup.availability.both':
    '{{controlPlane}} ready, workers {{workers}} online',
  'nodesIngress.setup.unavailable.removed':
    "Worker '{{name}}' is no longer in this cluster. Untick it under Workers and try again.",
  'nodesIngress.setup.unavailable.wrongRole':
    "Node '{{name}}' is a {{role}}, not a worker; only workers run tunnels.",
  'nodesIngress.setup.unavailable.fixOffline':
    'Start its agent on that machine ({{command}} with the systemd service, otherwise `webcasa agent` under its supervisor)',
  'nodesIngress.setup.unavailable.fixOther':
    'Bring it back from its page under Worker nodes',
  'nodesIngress.setup.unavailable.inactive':
    "Worker '{{name}}' is {{status}}, so it cannot run a tunnel. {{fix}} or untick it under Workers, then try again.",
  'nodesIngress.setup.step.account': 'Cloudflare account {{name}}',
  'nodesIngress.setup.step.accountCreated':
    'Added with the token you pasted; Cloudflare accepted it.',
  'nodesIngress.setup.step.alreadyInTemps': 'Already in Web.Casa.',
  'nodesIngress.setup.step.domain': 'Domain {{zone}}',
  'nodesIngress.setup.step.tunnel': 'Tunnel {{name}} for {{domain}}',
  'nodesIngress.setup.step.nodeConnected': 'Connected on {{name}}',
  'nodesIngress.setup.step.workersChecking': 'Checking they are connected…',
  'nodesIngress.setup.step.workersConnected': 'Connected.',
  'nodesIngress.setup.step.domainAdding': 'Adding it to Web.Casa…',
  'nodesIngress.setup.step.domainVerifying':
    'Checking the token can manage it…',
  'nodesIngress.setup.step.domainVerifyFailed':
    "Cloudflare did not confirm the token can manage {{zone}}. Add the zone to the token's Zone Resources, then try again.",
  'nodesIngress.setup.step.domainAddedAndVerified': 'Added and verified.',
  'nodesIngress.setup.step.tunnelCreating': 'Creating it in Cloudflare…',
  'nodesIngress.setup.step.tunnelRefused': 'Cloudflare refused the tunnel.',
  'nodesIngress.setup.step.tunnelCreated':
    'Created, with its DNS records managed by Web.Casa.',
  'nodesIngress.setup.step.nodeWaiting': 'Waiting…',
  'nodesIngress.setup.step.statusUnavailable': 'Status unavailable: {{error}}',
  'nodesIngress.setup.step.waitingControlPlane':
    'Waiting for the control plane to start it',
  'nodesIngress.setup.step.waitingWorker':
    'Waiting for the worker to pick it up',
  'nodesIngress.setup.step.connections.one':
    '{{count}} connection to Cloudflare',
  'nodesIngress.setup.step.connections.other':
    '{{count}} connections to Cloudflare',
  'nodesIngress.setup.step.noNodeCouldRun': 'No node could run the tunnel.',
  'nodesIngress.setup.step.noNodeCouldRunWithReasons':
    'No node could run the tunnel: {{reasons}}',
  'nodesIngress.setup.step.noWorkerCouldRun': 'No worker could run the tunnel.',
  'nodesIngress.setup.step.noWorkerCouldRunWithReasons':
    'No worker could run the tunnel: {{reasons}}',
} as const
