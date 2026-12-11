// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enNodesShared = {
  // wireguard-mesh.ts
  'nodesShared.mesh.thisServer': 'this server',
  'nodesShared.mesh.connection.connected': 'Connected',
  'nodesShared.mesh.connection.stale': 'Stale',
  'nodesShared.mesh.connection.staleHint':
    'No handshake with the control plane in the last 3 minutes.',
  'nodesShared.mesh.connection.neverConnected': 'Not connected',
  'nodesShared.mesh.connection.neverConnectedHint':
    'Registered but never reached the control plane — check that the mesh UDP port is open on both ends.',
  'nodesShared.mesh.connection.notRegistered': 'Waiting for agent',
  'nodesShared.mesh.connection.notRegisteredHint':
    'The node joins the mesh once its agent is running (webcasa agent).',
  'nodesShared.mesh.connection.waitingForControlPlane':
    'Waiting for control plane',
  'nodesShared.mesh.connection.waitingForControlPlaneHint':
    'The node moves onto the mesh once the control plane brings its end up.',
  'nodesShared.mesh.connection.unknown': 'Unknown',
  'nodesShared.mesh.connection.meshOff': 'Mesh off',
  'nodesShared.mesh.pairing.refused': 'Refused',
  'nodesShared.mesh.pairing.notReachedYet': 'Not reached yet',
  'nodesShared.mesh.pairing.waiting': 'Waiting for the node',
  'nodesShared.mesh.pairing.waitingHint':
    'Run the pairing command on the node.',
  'nodesShared.mesh.pairing.registering': 'Registering',
  'nodesShared.mesh.pairing.registeringAnsweredHint':
    'The node answered and is registering over the mesh.',
  'nodesShared.mesh.pairing.registeringKeyHint':
    'The node sent its key and is registering over the mesh.',
  'nodesShared.mesh.pairing.joined': 'Joined',
  'nodesShared.mesh.pairing.expired': 'Expired',
  'nodesShared.mesh.pairing.expiredHint':
    'The node never answered. Create a new pairing.',
  'nodesShared.mesh.pairing.cancelled': 'Cancelled',
  'nodesShared.mesh.sshStep.queued': 'queued',
  'nodesShared.mesh.sshStep.connecting': 'connecting',
  'nodesShared.mesh.sshStep.authenticating': 'authenticating',
  'nodesShared.mesh.sshStep.checkingServer': 'checking the server',
  'nodesShared.mesh.sshStep.installingTemps': 'installing Web.Casa',
  'nodesShared.mesh.sshStep.pairing': 'pairing',
  'nodesShared.mesh.sshStep.startingAgent': 'starting the agent',
  'nodesShared.mesh.sshStep.waitingHeartbeat':
    'waiting for the first heartbeat',
  'nodesShared.mesh.sshStep.done': 'done',
  'nodesShared.mesh.enrollment.addedNoService': 'Added, no service',
  'nodesShared.mesh.enrollment.added': 'Added',
  'nodesShared.mesh.enrollment.failed': 'Failed',
  'nodesShared.mesh.link.direct': 'Direct',
  'nodesShared.mesh.link.viaHub': 'Through the hub',
  'nodesShared.mesh.link.connecting': 'Connecting',
  'nodesShared.mesh.link.unreachable': 'Cannot connect',
  'nodesShared.mesh.hub.controlPlane': 'Control plane',
  'nodesShared.mesh.turnOff.blockedFallback':
    'The server did not say why the mesh cannot be turned off.',

  // worker-ingress.ts
  'nodesShared.ingress.staleLeaseEnded':
    'No heartbeat since {{heartbeat}}, and its lease ended at {{ends}}: it no longer serves public traffic until it reconnects.',
  'nodesShared.ingress.staleServingUntil':
    'serving last snapshot from {{heartbeat}}; control plane unreachable. If the worker is still up, it keeps serving until {{ends}} unless it reconnects first.',
  'nodesShared.ingress.status.disabledLabel': 'Disabled',
  'nodesShared.ingress.status.disabledDescription':
    'Enable public ingress to receive application traffic on this worker.',
  'nodesShared.ingress.status.staleLabel': 'Serving last snapshot',
  'nodesShared.ingress.status.unconfirmedLabel': 'Unconfirmed',
  'nodesShared.ingress.status.unconfirmedDescription':
    'No recent worker heartbeat. Check worker connectivity before pointing DNS here.',
  'nodesShared.ingress.status.needsAttentionLabel': 'Needs attention',
  'nodesShared.ingress.status.waitingForWorkerLabel': 'Waiting for worker',
  'nodesShared.ingress.status.waitingForWorkerDescription':
    'This worker has not reported ingress support yet. Choose where it listens below; a worker on an older Web.Casa needs an upgrade first.',
  'nodesShared.ingress.status.startingLabel': 'Starting',
  'nodesShared.ingress.status.startingDescription':
    'Waiting for the worker to start its public listeners and apply configuration.',
  'nodesShared.ingress.status.noPublicRoutesLabel': 'No public routes',
  'nodesShared.ingress.status.noPublicRoutesDescription':
    'The listeners are running, but no supported application routes have synchronized. Check your deployment and domain before changing DNS.',
  'nodesShared.ingress.status.waitingForCertificatesLabel':
    'Waiting for certificates',
  'nodesShared.ingress.status.waitingForCertificatesDescription':
    'Public listeners are running. Configure a domain and certificate before sending HTTPS traffic.',
  'nodesShared.ingress.status.someRoutesUnavailableLabel':
    'Some routes unavailable',
  'nodesShared.ingress.status.someRoutesUnavailableDescription':
    'The worker has public listeners, but some application routes require features it cannot serve. Review the exclusions below before changing DNS.',
  'nodesShared.ingress.status.listenersRunningLabel': 'Listeners running',
  'nodesShared.ingress.status.listenersRunningDescription':
    'The worker reports public listeners and certificates. Verify your domain from outside the cluster before switching production traffic.',
  'nodesShared.ingress.scope.public': 'public',
  'nodesShared.ingress.scope.private': 'private (behind NAT)',
  'nodesShared.ingress.scope.cgnat': 'carrier-grade NAT',
  'nodesShared.ingress.scope.local': 'local only',
  'nodesShared.ingress.macFixedUnavailable':
    'Not on a Mac: its agent runs as you and cannot open ports 80 and 443. Choose "managed from this console" and use a tunnel.',
  'nodesShared.ingress.macPrivateUnavailable':
    'Not on a Mac yet: Tailscale on macOS has no tailscale0 interface for the agent to listen on.',
  'nodesShared.ingress.privateNotListeningWithError':
    'Private network only, not listening: {{error}}',
  'nodesShared.ingress.privateNotListening':
    'Private network only, not listening yet.',
  'nodesShared.ingress.privateListening':
    'Private network only: listening on {{where}}, port 443; port 80 redirects to HTTPS.',
} as const
