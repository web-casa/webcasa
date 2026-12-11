// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enNodesJoin = {
  // Shared within nodesJoin
  'nodesJoin.common.tryAgain': 'Try again.',

  // WorkerJoinScript.tsx
  'nodesJoin.script.os.legend': 'What does the new machine run?',
  'nodesJoin.script.os.linuxLabel': 'Linux',
  'nodesJoin.script.os.linuxDescription':
    'A server, VM or home machine. It dials this server over a WireGuard tunnel it sets up with the Linux kernel, and the agent runs as a systemd service. Installing and joining need sudo.',
  'nodesJoin.script.os.macosLabel': 'Mac',
  'nodesJoin.script.os.macosDescription':
    'A Mac with Docker Desktop, OrbStack, colima or Rancher Desktop running. Its containers and its end of the tunnel run in that app\u2019s VM, and nothing on the Mac is opened to the network. Runs as you, without sudo, and starts at login. Suited to development and personal use: it goes offline while the Mac sleeps and reconnects when it wakes.',
  'nodesJoin.script.os.windowsPrefix': 'Windows cannot join this way. ',
  'nodesJoin.script.os.windowsMiddle':
    ' is for a machine this server can reach at that address (see ',
  'nodesJoin.script.os.windowsSuffix': ' below).',
  'nodesJoin.script.force.label':
    'It is already a worker of another Web.Casa cluster: move it here',
  'nodesJoin.script.force.descBefore': 'Without this, ',
  'nodesJoin.script.force.descMiddle':
    ' stops on such a machine (or one whose old cluster it cannot verify) and changes nothing. With it, the command adds ',
  'nodesJoin.script.force.descAfter': '.',
  'nodesJoin.script.force.warningTitle': 'The old cluster loses this worker',
  'nodesJoin.script.force.warningDescription':
    "Joining replaces the machine's agent config, so it stops answering its current control plane. Move or remove what that cluster runs on it first, then remove the node there.",
  'nodesJoin.script.pending': 'Reading the version this server runs…',
  'nodesJoin.script.pasteMacBefore':
    'Paste this in Terminal on the Mac, as yourself (no ',
  'nodesJoin.script.pasteMacAfter':
    '), with your Docker app running. Each step runs only if the one before it worked. Keep the Docker app starting at login so the worker comes back after a restart.',
  'nodesJoin.script.pasteLinuxBefore':
    'Paste this on the new machine as a user who can use ',
  'nodesJoin.script.pasteLinuxMiddle':
    ': installing, joining and starting the agent need root. Each step runs only if the one before it worked. In a root shell without sudo, leave out ',
  'nodesJoin.script.pasteLinuxAfter': '.',
  'nodesJoin.script.install.releaseBefore': 'Installs ',
  'nodesJoin.script.install.releaseAfter':
    ', the version this server runs, so the worker and the control plane match.',
  'nodesJoin.script.install.nightlyBefore':
    'This server runs a build made after ',
  'nodesJoin.script.install.nightlyMiddle':
    ', which no release contains, so this installs the newest nightly build rather than the older ',
  'nodesJoin.script.install.nightlyAfter':
    '. Nightly builds are cut every day from the main branch: one has everything merged before it was cut.',
  'nodesJoin.script.install.unpinnedBefore':
    "This server's release could not be read, so the install takes the newest stable release, which may not match it. To pin it, add the version shown on the ",
  'nodesJoin.script.install.versionPageLink': 'Version page',
  'nodesJoin.script.install.unpinnedMiddle': ': ',
  'nodesJoin.script.install.unpinnedAfter': '.',

  // AddWorkerNode.tsx
  'nodesJoin.addWorker.title': 'Add a worker node',
  'nodesJoin.addWorker.subtitle':
    'Any Linux machine, on any provider or at home, or a Mac for development. It connects to this server over an encrypted private network and needs no public IP.',
  'nodesJoin.addWorker.meshLoadErrorTitle':
    'Could not read the private network state',
  'nodesJoin.addWorker.step1Title': 'Container address range',
  'nodesJoin.addWorker.step2Title': 'Private network',
  'nodesJoin.addWorker.step3Title': 'Connect the machine',
  'nodesJoin.addWorker.notReachable':
    'This server is not reachable from the internet over HTTPS at a public mesh endpoint, so a worker cannot dial it. Use one of the other ways below.',
  'nodesJoin.addWorker.otherWays': 'Other ways to add a node',
  'nodesJoin.addWorker.outboundPeer.via':
    'Workers joined this way reach each other through {{via}}, the mesh hub.',
  'nodesJoin.addWorker.outboundPeer.needsHubBefore':
    'Adding more than one worker this way? Choose a hub in ',
  'nodesJoin.addWorker.outboundPeer.needsHubLocation': 'Advanced → Mesh hub',
  'nodesJoin.addWorker.outboundPeer.needsHubAfter':
    ' on this page (this server is the usual choice). Without one, these workers cannot reach each other.',
  'nodesJoin.addWorker.pool.confirmErrorTitle':
    'Could not confirm the address range',
  'nodesJoin.addWorker.pool.resource': 'Cluster network',
  'nodesJoin.addWorker.pool.perNode': 'a /{{prefix}} per node',
  'nodesJoin.addWorker.pool.confirmedBefore': 'Containers get addresses from ',
  'nodesJoin.addWorker.pool.confirmedAfter': ', {{perNode}}. ',
  'nodesJoin.addWorker.pool.change': 'Change',
  'nodesJoin.addWorker.pool.cannotChange':
    'Nodes use it, so it can no longer change.',
  'nodesJoin.addWorker.pool.unconfirmedBefore':
    'Containers on every node get private addresses from ',
  'nodesJoin.addWorker.pool.unconfirmedAfter':
    ', {{perNode}}. Pick another range if your servers or VPN already use it: once a node joins, it cannot change.',
  'nodesJoin.addWorker.pool.useCidr': 'Use {{cidr}}',
  'nodesJoin.addWorker.pool.chooseAnother': 'Choose another range',
  'nodesJoin.addWorker.privateNetwork.enableErrorTitle':
    'Could not turn on the private network',
  'nodesJoin.addWorker.privateNetwork.onMeshFallback': 'on the mesh',
  'nodesJoin.addWorker.privateNetwork.readyPrefix':
    'On. This server is {{address}}',
  'nodesJoin.addWorker.privateNetwork.readyCidr': ' on {{cidr}}',
  'nodesJoin.addWorker.privateNetwork.readyPortBefore':
    ', and workers reach it at UDP ',
  'nodesJoin.addWorker.privateNetwork.readyPortAfter': '.',
  'nodesJoin.addWorker.privateNetwork.notUpTitle':
    'The private network is not up yet',
  'nodesJoin.addWorker.privateNetwork.starting':
    'Starting the private network…',
  'nodesJoin.addWorker.privateNetwork.blockedTitle':
    'This server cannot run the private network yet',
  'nodesJoin.addWorker.privateNetwork.enableDescBefore':
    'Gives this server and every worker a private address from ',
  'nodesJoin.addWorker.privateNetwork.enableDescMiddle':
    ' on an encrypted WireGuard network. This server must accept UDP ',
  'nodesJoin.addWorker.privateNetwork.enableDescAfter':
    ' from the internet. Once on, it stays on.',
  'nodesJoin.addWorker.privateNetwork.turnOn': 'Turn on private network',
  'nodesJoin.addWorker.joinCommand.createErrorTitle':
    'Could not create the join command',
  'nodesJoin.addWorker.joinCommand.description':
    'Creates the commands to run on the new machine. They install the Web.Casa version this server runs, join this cluster and start the agent.',
  'nodesJoin.addWorker.joinCommand.createButton': 'Create join command',
  'nodesJoin.addWorker.joinCommand.expiresBefore':
    'Shown once. It adds one machine and expires ',
  'nodesJoin.addWorker.joinCommand.expiresAfter': '. ',
  'nodesJoin.addWorker.joinCommand.createAnother': 'Create another',
  'nodesJoin.addWorker.joinCommand.joined':
    '{{names}} joined. It appears in the list below.',
  'nodesJoin.addWorker.joinCommand.waiting':
    'Waiting for the machine to connect…',
  'nodesJoin.addWorker.ingress.legend': 'Can this worker take public traffic?',
  'nodesJoin.addWorker.ingress.delegatedLabel':
    'Yes, managed from this console (recommended)',
  'nodesJoin.addWorker.ingress.delegatedDescription':
    'Opens nothing until you choose on its page: a tunnel (no public IP or port forward needed) or open ports.',
  'nodesJoin.addWorker.ingress.fixedLabel': 'Yes, on its main address',
  'nodesJoin.addWorker.ingress.fixedDescription':
    'It listens on ports 80 and 443 of the address holding its default route, such as a VPS with a public IP. No tunnels.',
  'nodesJoin.addWorker.ingress.privateLabel':
    'Only my private network (Tailscale)',
  'nodesJoin.addWorker.ingress.privateDescription':
    'It listens only on its Tailscale address, on port 443 with 80 redirecting to HTTPS, for apps you make reachable on your tailnet. Nothing public.',
  'nodesJoin.addWorker.ingress.offLabel': 'No',
  'nodesJoin.addWorker.ingress.offDescription':
    'Visitors reach its apps through another worker. It opens no public ports and runs no tunnels.',
  'nodesJoin.addWorker.ingress.changeLaterBefore':
    'Change it later on the worker with ',
  'nodesJoin.addWorker.ingress.changeLaterAfter': '.',

  // SshEnrollNode.tsx
  'nodesJoin.ssh.introBefore':
    'This server logs in to the worker over SSH, installs Web.Casa if needed, pairs it and starts its agent. The worker needs Linux and Docker, and UDP ',
  'nodesJoin.ssh.introAfter':
    ' open to this server. The credentials are used for this once and never stored.',
  'nodesJoin.ssh.field.serverLabel': 'Server',
  'nodesJoin.ssh.field.serverPlaceholder': '203.0.113.10 or node.example.com',
  'nodesJoin.ssh.field.portLabel': 'Port',
  'nodesJoin.ssh.portError.empty': 'Enter a port (usually 22)',
  'nodesJoin.ssh.portError.wholeNumber': 'The port must be a whole number',
  'nodesJoin.ssh.portError.range': 'The port must be between 1 and 65535',
  'nodesJoin.ssh.field.userLabel': 'User',
  'nodesJoin.ssh.field.loginWithLabel': 'Log in with',
  'nodesJoin.ssh.auth.password': 'Password',
  'nodesJoin.ssh.auth.privateKey': 'Private key',
  'nodesJoin.ssh.auth.agent': "This server's SSH agent",
  'nodesJoin.ssh.field.passwordPlaceholder': 'Password for {{user}}',
  'nodesJoin.ssh.field.defaultUser': 'the user',
  'nodesJoin.ssh.field.passphrasePlaceholder':
    'Passphrase (if the key has one)',
  'nodesJoin.ssh.auth.agentNoteBefore':
    "Uses the keys loaded in the SSH agent of this server's ",
  'nodesJoin.ssh.auth.agentNoteMiddle': ' process (',
  'nodesJoin.ssh.auth.agentNoteAfter': ').',
  'nodesJoin.ssh.auth.sudoPasswordNote':
    '{{user}} needs sudo. If sudo asks for a password, this one is used.',
  'nodesJoin.ssh.auth.sudoKeyNote':
    '{{user}} needs sudo. It must not ask for a password; log in with a password otherwise.',
  'nodesJoin.ssh.auth.defaultUserCap': 'The user',
  'nodesJoin.ssh.optional.summary': 'Name and address (optional)',
  'nodesJoin.ssh.optional.nameLabel': 'Node name',
  'nodesJoin.ssh.optional.nodeAddressLabel':
    'Public IP for WireGuard, if not the server address',
  'nodesJoin.ssh.checkHostKeyButton': 'Check the host key',
  'nodesJoin.ssh.probeErrorTitle': 'Could not read the host key',
  'nodesJoin.ssh.probeErrorFallback': 'Check the address and port.',
  'nodesJoin.ssh.hostKey.presents':
    '{{address}} presents this {{algorithm}} host key:',
  'nodesJoin.ssh.hostKey.compareBefore':
    "Compare it with the server's own, from its console or a session you trust: ",
  'nodesJoin.ssh.hostKey.compareKnownAfter':
    '. If they differ, do not continue: something else answered.',
  'nodesJoin.ssh.hostKey.compareUnknownAfter':
    '. If none of them matches, do not continue: something else answered.',
  'nodesJoin.ssh.createErrorTitle': 'Could not start',
  'nodesJoin.ssh.confirmAddButton': 'It matches: add the server',
  'nodesJoin.ssh.credentialsMissing': 'Enter the {{credential}} above first.',
  'nodesJoin.ssh.credential.password': 'password',
  'nodesJoin.ssh.credential.privateKey': 'private key',
  'nodesJoin.ssh.progress.loadErrorTitle': 'Could not read the progress',
  'nodesJoin.ssh.progress.succeededTitle': '{{name}} was added',
  'nodesJoin.ssh.progress.detachedBefore':
    'The server has no systemd, so its agent was started in the background and will not come back after a reboot. Run ',
  'nodesJoin.ssh.progress.detachedAfter': ' there under a supervisor.',
  'nodesJoin.ssh.progress.systemdBefore': 'Its agent runs as ',
  'nodesJoin.ssh.progress.systemdAfter':
    ' and restarts on failure and at boot.',
  'nodesJoin.ssh.progress.failedTitle': 'Adding {{name}} failed',
  'nodesJoin.ssh.recent.loadErrorTitle':
    'Could not read the servers added over SSH',
  'nodesJoin.ssh.recent.title': 'Recently added over SSH',

  // WorkerJoinGuide.tsx
  'nodesJoin.guide.withoutSystemdBefore': 'Without systemd, run ',
  'nodesJoin.guide.withoutSystemdAfter': ' under your own supervisor instead.',
  'nodesJoin.guide.generateTokenFirst.description':
    'Generate a join token first: the command includes it, and the worker presents it to register.',
  'nodesJoin.guide.generateTokenFirst.button': 'Generate join token',
  'nodesJoin.guide.title': 'How to add a worker node',
  'nodesJoin.guide.subtitle': 'Pick how the new machine reaches this server.',
  'nodesJoin.guide.noExternalUrl.title': 'No external URL configured',
  'nodesJoin.guide.noExternalUrl.beforeLink':
    "These commands use this browser's address ({{url}}), which a worker on another machine may not reach. ",
  'nodesJoin.guide.noExternalUrl.link': 'Set the external URL',
  'nodesJoin.guide.noExternalUrl.afterLink':
    ' to the address workers can reach.',
  'nodesJoin.guide.tab.private': 'Same private network',
  'nodesJoin.guide.tab.internet': 'Over the internet',
  'nodesJoin.guide.private.intro':
    'For machines in the same VPC, VLAN or datacenter network as this server — for example a Hetzner vSwitch or an AWS VPC.',
  'nodesJoin.guide.step.installTemps': 'Install Web.Casa on the worker',
  'nodesJoin.guide.step.joinCluster': 'Join the cluster',
  'nodesJoin.guide.step.startAgent': 'Start the agent',
  'nodesJoin.guide.private.replaceIpBefore': 'Replace ',
  'nodesJoin.guide.private.replaceIpMiddle':
    " with the worker's address on the network it shares with this server (for example ",
  'nodesJoin.guide.private.replaceIpAfter': ').',
  'nodesJoin.guide.private.startAgentDesc':
    'Runs the worker as a systemd service that restarts on failure and at boot.',
  'nodesJoin.guide.meshLoadErrorTitle':
    'Could not read the WireGuard mesh state',
  'nodesJoin.guide.docsLink': 'Full documentation',
  'nodesJoin.guide.internet.startingTitle': 'WireGuard mesh is starting',
  'nodesJoin.guide.internet.intro':
    'Machines on another provider or network join over an encrypted WireGuard mesh ({{cidr}}). The control plane, the workers and their containers reach each other on private mesh addresses.',
  'nodesJoin.guide.internet.method.ssh': 'Add it over SSH',
  'nodesJoin.guide.internet.method.pair': 'This server reaches the worker',
  'nodesJoin.guide.internet.method.url': 'The worker reaches this server',
  'nodesJoin.guide.urlJoin.httpsMissing.title':
    'Joining without a worker address needs HTTPS',
  'nodesJoin.guide.urlJoin.httpsMissing.beforeCode':
    '{{url}} is plain HTTP. A worker that joins with no address trusts what this server answers, so ',
  'nodesJoin.guide.urlJoin.httpsMissing.beforeLink':
    ' only does it over HTTPS. ',
  'nodesJoin.guide.urlJoin.httpsMissing.link': 'Set an https:// external URL',
  'nodesJoin.guide.urlJoin.httpsMissing.afterLink':
    ' to join workers with no public IP; until then, use the steps below.',
  'nodesJoin.guide.urlJoin.notReachable.title':
    'Workers elsewhere cannot reach {{url}}',
  'nodesJoin.guide.urlJoin.notReachable.beforeStrong':
    'That address only works on this machine or its private network. Use ',
  'nodesJoin.guide.urlJoin.notReachable.beforeLink': ' instead, or ',
  'nodesJoin.guide.urlJoin.notReachable.link': 'set a public external URL',
  'nodesJoin.guide.urlJoin.notReachable.afterLink': '.',
  'nodesJoin.guide.urlJoin.privateEndpoint.title':
    'Workers dial this server at a private address',
  'nodesJoin.guide.urlJoin.privateEndpoint.beforeServe':
    'The mesh endpoint is {{endpoint}}, which a machine on the internet cannot reach. Pair workers from here instead ({{pairMethod}}), or start ',
  'nodesJoin.guide.urlJoin.privateEndpoint.beforePrivateFlag': ' with ',
  'nodesJoin.guide.urlJoin.privateEndpoint.beforeWgFlag': ' (or ',
  'nodesJoin.guide.urlJoin.privateEndpoint.afterWgFlag':
    ' when it is behind NAT).',
  'nodesJoin.guide.urlJoin.step.openPort': 'Open the mesh port',
  'nodesJoin.guide.urlJoin.openPortSameBefore': 'Allow UDP ',
  'nodesJoin.guide.urlJoin.openPortSameAfter':
    " in from the other nodes on this server and on the new worker (your provider's firewall and any host firewall).",
  'nodesJoin.guide.urlJoin.openPortForwardedBefore': 'Allow UDP ',
  'nodesJoin.guide.urlJoin.openPortForwardedMiddle1':
    ' in from the other nodes on this server (forwarded to its port ',
  'nodesJoin.guide.urlJoin.openPortForwardedMiddle2': '), and UDP ',
  'nodesJoin.guide.urlJoin.openPortForwardedAfter':
    " on the new worker (your provider's firewall and any host firewall).",
  'nodesJoin.guide.urlJoin.replacePublicIpBefore': 'Replace ',
  'nodesJoin.guide.urlJoin.replacePublicIpAfter':
    " with the worker's public IP. It is only used until the worker is on the mesh.",
  'nodesJoin.guide.urlJoin.startAgentBefore':
    'The worker registers on the mesh and shows as Connected below within a minute.',
  'nodesJoin.guide.urlJoin.startAgentNatBefore':
    'Behind NAT or a different public IP? Start it with ',
  'nodesJoin.guide.urlJoin.startAgentNatAfter': '.',
  'nodesJoin.guide.outbound.commandPrompt':
    'The command carries a single-use enrollment token for one worker. It expires in an hour and is shown once.',
  'nodesJoin.guide.outbound.expiresBefore':
    'Shown once. The token registers one worker and expires ',
  'nodesJoin.guide.outbound.expiresAfter': '. ',
  'nodesJoin.guide.outbound.step.openPort': 'Open the mesh port on this server',
  'nodesJoin.guide.outbound.openPortBefore': 'Allow UDP ',
  'nodesJoin.guide.outbound.openPortMiddle': ' in on this server',
  'nodesJoin.guide.outbound.openPortForwardedBefore':
    ' (forwarded to its port ',
  'nodesJoin.guide.outbound.openPortForwardedAfter': ')',
  'nodesJoin.guide.outbound.openPortAfter':
    " in your provider's firewall and any host firewall. Nothing has to be opened on the worker: it dials out.",
  'nodesJoin.guide.outbound.joinNoteBefore':
    'The worker sends its WireGuard key to this server over HTTPS, brings the mesh up by dialing ',
  'nodesJoin.guide.outbound.joinNoteAfter':
    ' and registers under its mesh address. It needs no public IP.',
  'nodesJoin.guide.outbound.startAgentDesc':
    'The worker shows as Connected below within a minute.',
  'nodesJoin.guide.outbound.peerVia':
    'Other workers reach it through {{via}}, the mesh hub.',
  'nodesJoin.guide.outbound.peerNeedsHubBefore':
    'With more than one worker joined this way, choose a hub in ',
  'nodesJoin.guide.outbound.peerNeedsHubLocation': 'Mesh hub',
  'nodesJoin.guide.outbound.peerNeedsHubAfter':
    ' on this page (this server is the usual choice, since every such worker reaches it); without one, these workers cannot reach each other.',
  'nodesJoin.guide.outbound.directConnectBefore':
    ' To let other workers connect to it directly instead, start it with ',
  'nodesJoin.guide.outbound.directConnectAfter':
    ' and open that UDP port on the worker.',
  'nodesJoin.guide.pair.createErrorTitle': 'Could not start pairing',
  'nodesJoin.guide.pair.createErrorFallback':
    'Check the address and try again.',
  'nodesJoin.guide.pair.intro':
    'For a worker this server can reach, when the worker cannot reach this server — for example this server runs on a laptop or behind NAT. This server dials the worker; no private key leaves either machine.',
  'nodesJoin.guide.pair.macNoteBefore':
    'For a Linux worker. A Mac cannot be paired: its end of the mesh runs inside its Docker app, which nothing can dial. Add a Mac with ',
  'nodesJoin.guide.pair.macNoteAddWorker': 'Add worker',
  'nodesJoin.guide.pair.macNoteMiddle': ' and choose ',
  'nodesJoin.guide.pair.macNoteAfter': '; it dials this server instead.',
  'nodesJoin.guide.pair.step1Title': 'Open the mesh port on the worker',
  'nodesJoin.guide.pair.step1Before': 'Allow UDP ',
  'nodesJoin.guide.pair.step1After':
    " in on the worker (your provider's firewall and any host firewall). This server only needs to reach out.",
  'nodesJoin.guide.pair.step2Title': 'Create the pairing',
  'nodesJoin.guide.pair.addressLabel': 'Worker public IP',
  'nodesJoin.guide.pair.nameLabel': 'Name (optional)',
  'nodesJoin.guide.pair.createButton': 'Create pairing',
  'nodesJoin.guide.pair.endedStepTitle': 'Run the pairing command on {{name}}',
  'nodesJoin.guide.pair.cancelledTitle':
    'This pairing was cancelled: create a new one',
  'nodesJoin.guide.pair.expiredTitle': 'This pairing expired: create a new one',
  'nodesJoin.guide.pair.endedCommandInvalid': 'Its command no longer works.',
  'nodesJoin.guide.pair.expiredNoAnswer':
    'The node did not answer before it expired.',
  'nodesJoin.guide.pair.newPairingEndpointBefore': 'A new pairing for ',
  'nodesJoin.guide.pair.newPairingEndpointAfter': ' gives a new command.',
  'nodesJoin.guide.pair.newPairingGeneric':
    'A new pairing gives a new command.',
  'nodesJoin.guide.pair.createNewButton': 'Create a new pairing',
  'nodesJoin.guide.pair.completedStepTitle': '{{name}} joined',
  'nodesJoin.guide.pair.completedMessage': '{{name}} is on the mesh.',
  'nodesJoin.guide.pair.completedAgentNote':
    'The command starts the agent service once the worker has joined. If it stopped before that, start it on the worker with:',
  'nodesJoin.guide.pair.activeStepTitle': 'Run this on {{name}}',
  'nodesJoin.guide.pair.expiresPrefix': 'Expires ',
  'nodesJoin.guide.pair.secretNoteBefore':
    'It holds a one-time secret and is shown only now. It installs Web.Casa, then waits until this server reaches it at ',
  'nodesJoin.guide.pair.secretNoteAfter':
    ', brings the mesh up and registers, then starts the agent service.',
  'nodesJoin.guide.pair.pipeNoteBefore': 'The code is piped to ',
  'nodesJoin.guide.pair.pipeNoteAfter':
    ", so it never shows in the process list or in sudo's log, and the leading space keeps the command out of the shell history.",
  'nodesJoin.guide.pendingPairings.cancelErrorTitle':
    'Could not cancel the pairing',
  'nodesJoin.guide.pendingPairings.loadErrorTitle':
    'Could not read the pairings in progress',
  'nodesJoin.guide.pendingPairings.title': 'Pairings in progress',
  'nodesJoin.guide.pendingPairings.joinedOutbound': 'joined outbound',
  'nodesJoin.guide.pendingPairings.cancelTitle': 'Cancel this pairing',
  'nodesJoin.guide.onboarding.enableSuccessTitle': 'WireGuard mesh enabled',
  'nodesJoin.guide.onboarding.enableSuccessDescription':
    'The control plane and workers move onto it within a minute.',
  'nodesJoin.guide.onboarding.enableErrorTitle':
    'Could not enable the WireGuard mesh',
  'nodesJoin.guide.onboarding.enableErrorFallback':
    'Check your permissions and try again.',
  'nodesJoin.guide.onboarding.title':
    'Turn on the WireGuard mesh to join machines over the internet',
  'nodesJoin.guide.onboarding.description':
    'A worker on another provider — or a box at home — only shares the internet with this server. The mesh gives every node a private address on an encrypted WireGuard tunnel, so a container on that worker reaches your database here as if both sat on one network.',
  'nodesJoin.guide.onboarding.bulletCidrBefore':
    'Nodes get mesh addresses from ',
  'nodesJoin.guide.onboarding.bulletCidrAfter':
    ', separate from the range containers use.',
  'nodesJoin.guide.onboarding.bulletPortBefore': 'Every node must accept UDP ',
  'nodesJoin.guide.onboarding.bulletPortAfter': ' from the other nodes.',
  'nodesJoin.guide.onboarding.bulletOs':
    "Nodes run Linux with kernel WireGuard (5.6 or newer), or macOS with a Docker app whose VM holds the node's end of the mesh.",
  'nodesJoin.guide.onboarding.bulletExisting':
    'Workers already on your private network keep using it. The mesh can be turned off again only while no node is on it.',
  'nodesJoin.guide.onboarding.blockedTitle':
    'This server cannot run the mesh yet',
  'nodesJoin.guide.onboarding.enableButton': 'Enable WireGuard mesh',
  'nodesJoin.guide.onboarding.cliHint': 'Or on the control-plane host:',
  'nodesJoin.guide.onboarding.confirmTitle': 'Enable the WireGuard mesh?',
  'nodesJoin.guide.onboarding.confirmDescription':
    'Every node must accept UDP {{port}} from the others. Cross-node traffic pauses for up to a minute while nodes switch over. The mesh can be turned off again only while no node is on it.',
  'nodesJoin.guide.onboarding.confirmAction': 'Enable mesh',
  'nodesJoin.guide.connection.fixOne': 'What to fix',
  'nodesJoin.guide.connection.fixMany': '{{count}} things to fix',
  'nodesJoin.guide.connection.doctorBefore':
    "This is what the control plane can see. For the node's own view, run ",
  'nodesJoin.guide.connection.doctorAfter': ' on it.',
  'nodesPage.col.nodeAddress': 'Node address',
  'nodesPage.col.lastHeartbeat': 'Last heartbeat',
  'nodesPage.advancedTrigger':
    'Advanced: mesh hub and turn-off, cluster network, DNS and trust',
  'ssh.viewContainers': 'View containers',
} as const
