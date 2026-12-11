// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enSharedShellWidgets = {
  // Layout shell: InitialLoadScreen, ListToolbar, SectionNavLayout, ProtectedLayout
  'layoutShell.initialLoad.ariaLabel': 'Loading application',
  'layoutShell.listToolbar.clearSearch': 'Clear {{label}}',
  'layoutShell.sectionNav.findPageAria': 'Find {{title}} page',
  'layoutShell.sectionNav.findPagePlaceholder': 'Find a page…',
  'layoutShell.sectionNav.pagesLabel': '{{title}} pages',
  'layoutShell.sectionNav.noMatchingPages': 'No matching pages.',
  'layoutShell.sectionNav.navigationAria': '{{title}} navigation',
  'layoutShell.protected.network.title': 'Cannot reach the server',
  'layoutShell.protected.network.summary':
    'Your browser could not connect to the Web.Casa API. The server may be offline or unreachable from your network.',
  'layoutShell.protected.network.statusLabel': 'Network error',
  'layoutShell.protected.network.step1':
    'Check your internet connection and VPN, if any.',
  'layoutShell.protected.network.step2':
    'Verify the Web.Casa service is running: `systemctl status webcasa` or `docker ps`.',
  'layoutShell.protected.network.step3':
    'If self-hosting, confirm `WEBCASA_ADDRESS` is bound to the correct interface.',
  'layoutShell.protected.network.step4':
    'Inspect browser devtools → Network tab for the failing request details.',
  'layoutShell.protected.timeout.title': 'The server took too long to respond',
  'layoutShell.protected.timeout.summary':
    'Requests to the API are timing out. The server may be overloaded or a downstream service (database, proxy) is unresponsive.',
  'layoutShell.protected.timeout.statusLabel': '504 Gateway Timeout',
  'layoutShell.protected.timeout.step1':
    'Wait a few seconds and retry — this is often transient.',
  'layoutShell.protected.timeout.step2':
    'Check server load and memory: high CPU or swap usage will slow requests.',
  'layoutShell.protected.timeout.step3':
    'Verify the database is reachable and not under heavy load.',
  'layoutShell.protected.timeout.step4':
    'Inspect server logs for slow queries or blocked tasks.',
  'layoutShell.protected.forbidden.title':
    'You do not have access to this resource',
  'layoutShell.protected.forbidden.summary':
    'Your account is authenticated, but lacks permission for this page. An administrator must grant access.',
  'layoutShell.protected.forbidden.statusLabel': '403 Forbidden',
  'layoutShell.protected.forbidden.step1':
    'Contact your workspace administrator to request the required role.',
  'layoutShell.protected.forbidden.step2':
    'Sign out and sign back in if your permissions were recently changed.',
  'layoutShell.protected.server.title': 'The server encountered an error',
  'layoutShell.protected.server.summary':
    'The API returned an unexpected error. This is usually temporary, but persistent failures often indicate a misconfiguration or outage.',
  'layoutShell.protected.server.statusServiceUnavailable':
    '{{status}} Service Unavailable',
  'layoutShell.protected.server.statusInternalError':
    '{{status}} Internal Server Error',
  'layoutShell.protected.server.step1':
    'Retry in a few seconds — many 5xx errors resolve on their own.',
  'layoutShell.protected.server.step2':
    'Check server logs: `journalctl -u webcasa -f` or the Web.Casa log output.',
  'layoutShell.protected.server.step3':
    'Confirm the embedded Turso database file under your data directory is writable.',
  'layoutShell.protected.server.step4':
    'Inspect server logs if the issue persists.',
  'layoutShell.protected.technicalDetails': 'Technical details',
  'layoutShell.protected.expand': 'Expand',
  'layoutShell.protected.collapse': 'Collapse',
  'layoutShell.protected.errorPayload': 'Error payload',
  'layoutShell.protected.copied': 'Copied',
  'layoutShell.protected.copy': 'Copy',
  'layoutShell.protected.unexpectedError': 'An unexpected error occurred',
  'layoutShell.protected.retryConnection': 'Retry connection',
  'layoutShell.protected.tryAgain': 'Try again',
  'layoutShell.protected.errorMessageHeading': 'Error message',
  'layoutShell.protected.troubleshootingSteps': 'Troubleshooting steps',
  'layoutShell.protected.reloadPage': 'Reload page',
  'layoutShell.protected.needHelp': 'Need help with Web.Casa?',
  'layoutShell.protected.stillNotWorkingPrefix': 'Still not working? Check the',
  'layoutShell.protected.documentation': 'documentation',
  'layoutShell.protected.stillNotWorkingSuffix': '.',
  'layoutShell.protected.reportIssue': 'Report an issue',

  // Welcome setup: useMcpAccess, McpAccessSteps, ClaudeAppSetup, OtherAppSetup
  'welcomeSetup.createKeyFailed': 'Failed to create the key',
  'welcomeSetup.keyCreated': 'Key created',
  'welcomeSetup.genericError': 'Something went wrong. Try again.',
  'welcomeSetup.blockerChecking': 'Checking whether the MCP server is on…',
  'welcomeSetup.blockerTurnOnAndCreateKey':
    'First turn on the MCP server and create a key, then {{next}}.',
  'welcomeSetup.blockerTurnOn': 'First turn on the MCP server, then {{next}}.',
  'welcomeSetup.blockerCreateKey': 'First create a key, then {{next}}.',
  'welcomeSetup.keyAccess.changesLabel': 'Can make changes',
  'welcomeSetup.keyAccess.readLabel': 'Read only',
  'welcomeSetup.keyAccess.changesDetail':
    'Create projects, deploy, set variables. Each change waits for your approval.',
  'welcomeSetup.keyAccess.readDetail':
    'Projects, deployments, logs and errors. Changes are refused.',
  'welcomeSetup.serverStep.heading': '1. Turn on the MCP server',
  'welcomeSetup.serverStep.adminTurnsOn':
    'An admin turns it on under Settings, MCP server.',
  'welcomeSetup.serverStep.checking': 'Checking…',
  'welcomeSetup.serverStep.isOn': 'The MCP server is on.',
  'welcomeSetup.serverStep.isOff':
    'It is off, so nothing can connect to it yet.',
  'welcomeSetup.serverStep.turningOn': 'Turning on…',
  'welcomeSetup.serverStep.turnOn': 'Turn on',
  'welcomeSetup.serverStep.turnedOnToast': 'MCP server turned on',
  'welcomeSetup.keyStep.heading': '2. Create a key',
  'welcomeSetup.keyStep.shownOnce':
    'Shown once. {{pasteHint}} Revoke it any time under Settings, API keys.',
  'welcomeSetup.keyStep.accessLabel': 'What the key may do',
  'welcomeSetup.keyStep.creating': 'Creating…',
  'welcomeSetup.keyStep.createKey': 'Create key',
  'welcomeSetup.claude.downloadedToast': 'Downloaded {{filename}}',
  'welcomeSetup.claude.buildExtensionFailed': 'Could not build the extension',
  'welcomeSetup.claude.nextDownloadExtension': 'download the extension',
  'welcomeSetup.claude.cannotConnectTitle':
    "The extension won't connect to this address",
  'welcomeSetup.claude.cannotConnectBody':
    'It sends your key only over HTTPS, or plain HTTP to this computer or a Tailscale address. Open this console over HTTPS or through Tailscale first.',
  'welcomeSetup.claude.pasteHint': 'Paste it when Claude asks for the API key.',
  'welcomeSetup.claude.step3Heading': '3. Install the extension in Claude',
  'welcomeSetup.claude.building': 'Building…',
  'welcomeSetup.claude.downloadButton': 'Download {{filename}}',
  'welcomeSetup.claude.installListAria': 'Install the extension',
  'welcomeSetup.claude.installStep1Before': 'Open',
  'welcomeSetup.claude.installStep1After':
    '. If no install page appears, drag it onto Claude’s Settings, then Extensions.',
  'welcomeSetup.claude.installStep2':
    'Click Install. The “not signed” warning is expected: this console built the file for this address.',
  'welcomeSetup.claude.installStep3Before': 'Keep the server address,',
  'welcomeSetup.claude.installStep3After':
    ', and paste the key from step 2 as the API key.',
  'welcomeSetup.claude.installStep4':
    'To deploy from this computer, add your projects’ folder under “Folders Claude may deploy”. It never uploads .env files, keys or what .gitignore lists.',
  'welcomeSetup.claude.step4Heading': '4. Try it',
  'welcomeSetup.claude.tryItBody':
    'In a new chat, ask “What’s running on my Web.Casa server?” or “Deploy ~/code/my-app to Web.Casa”. Changes wait for your approval.',
  'welcomeSetup.claude.coworkNote':
    'Cowork and Code sessions don’t run extensions. There, the coding-agent prompt signs in with the Web.Casa CLI and deploys with webcasa drop, if the session can reach Web.Casa over public HTTPS.',
  'welcomeSetup.claude.showCodingAgentPrompt': 'Show the coding-agent prompt',
  'welcomeSetup.other.nextCopySettings': 'copy the settings',
  'welcomeSetup.other.whichApp': 'Which app?',
  'welcomeSetup.other.unencryptedTitle': 'The key would travel unencrypted',
  'welcomeSetup.other.unencryptedBody':
    '{{appName}} connects to this address over plain HTTP. Open this console over HTTPS, or by its Tailscale name (ending in .ts.net), before you add it.',
  'welcomeSetup.other.pasteHint': 'It is in the settings below.',
  'welcomeSetup.other.step3Heading': '3. Add Web.Casa to {{appName}}',
  'welcomeSetup.other.mergeIntoBefore': 'Merge this into',
  'welcomeSetup.other.mergeIntoAfter': '.',
  'welcomeSetup.other.copySettings': 'Copy settings',
  'welcomeSetup.other.settingsRegionAria': '{{appName}} settings',
  'welcomeSetup.other.plainTextKeyWarning':
    'The file holds the key in plain text. Keep it to yourself.',
  'welcomeSetup.other.cliReadOnlyHint':
    'Or let the Web.Casa CLI write it, with a new read-only key it creates:',
  'welcomeSetup.other.cliWriteHint':
    'Or let the Web.Casa CLI write it, with a new key it creates:',
  'welcomeSetup.other.deployFolderHint':
    'To deploy project folders from this computer too, use this instead, with your projects’ folder in place of ~/code.',
  'welcomeSetup.other.step4Heading': '4. Try it',
  'welcomeSetup.other.tryItBody':
    'Reload {{appName}}’s MCP servers, then ask “What’s running on my Web.Casa server?”. Changes wait for your approval.',

  // Dashboard widgets: project-card-health, BackupAlertsButton, VisitorSparkline, ProjectCardMedia
  'dashboardWidgets.health.window24h': 'the last 24 hours',
  'dashboardWidgets.health.window1h': 'the last hour',
  'dashboardWidgets.health.windowHours': 'the last {{hours}} hours',
  'dashboardWidgets.health.measuredDetail':
    '{{lead}} {{requests}} requests over {{window}}, {{errors}} server errors ({{errorRate}}%), {{latency}} ms average response time.',
  'dashboardWidgets.health.labelHealthy': 'Healthy',
  'dashboardWidgets.health.runtimeHealthyPortless':
    'This background worker reports fresh, passing container health checks.',
  'dashboardWidgets.health.runtimeHealthy':
    'The worker reports fresh, passing container health checks. Public reachability is separate.',
  'dashboardWidgets.health.labelUnhealthy': 'Unhealthy',
  'dashboardWidgets.health.runtimeUnhealthyFallback':
    'The worker reports a failing container health check.',
  'dashboardWidgets.health.labelHealthUnknown': 'Health unknown',
  'dashboardWidgets.health.runtimeUnknownPortless':
    'No fresh container health observation of this background worker is available. Check runtime monitoring in Monitors.',
  'dashboardWidgets.health.runtimeUnknown':
    'No fresh supported worker health observation is available. Check the worker connection and runtime monitoring in Monitors.',
  'dashboardWidgets.health.labelUptimeHealthy': 'Uptime healthy',
  'dashboardWidgets.health.detailUptimeHealthy':
    'The production uptime monitor reports every check operational.',
  'dashboardWidgets.health.labelUptimeDegraded': 'Uptime degraded',
  'dashboardWidgets.health.detailUptimeDegraded':
    'Some production uptime monitors are failing their checks. Open Monitors to see which.',
  'dashboardWidgets.health.labelUptimeDown': 'Uptime down',
  'dashboardWidgets.health.detailUptimeDown':
    'Every production uptime monitor is failing its checks, or has not reported in over a day.',
  'dashboardWidgets.health.labelNotDeployedYet': 'Not deployed yet',
  'dashboardWidgets.health.detailNotDeployedYet':
    'Production has no deployment yet, so its uptime monitor has nothing to check. Uptime checks start with the first production deployment.',
  'dashboardWidgets.health.labelNothingToCheck': 'Nothing to check',
  'dashboardWidgets.health.detailNothingToCheck':
    'Nothing to check: nobody can reach this environment yet. Uptime checks start once it has an address.',
  'dashboardWidgets.health.labelBackgroundWorker': 'Background worker',
  'dashboardWidgets.health.detailBackgroundWorker':
    'Production runs a background worker with no port, so there is no uptime check to run.',
  'dashboardWidgets.health.labelUnavailable': 'Unavailable',
  'dashboardWidgets.health.detailUnavailable':
    'Web.Casa could not load request health for this service. Reload the page to try again; if it persists, check that the proxy is running.',
  'dashboardWidgets.health.labelChecking': 'Checking…',
  'dashboardWidgets.health.detailChecking':
    'Loading request health for {{window}}.',
  'dashboardWidgets.health.labelNoHealthData': 'No health data',
  'dashboardWidgets.health.detailNoHealthData':
    'The health summary returned no entry for this service, so its status could not be determined.',
  'dashboardWidgets.health.labelNoTraffic': 'No traffic',
  'dashboardWidgets.health.detailNoTraffic':
    'No user requests reached this service in {{window}}, so there is no traffic to measure. Add an uptime monitor to get a health signal that does not depend on visitors.',
  'dashboardWidgets.health.leadHealthy': 'Serving normally:',
  'dashboardWidgets.health.labelDegraded': 'Degraded',
  'dashboardWidgets.health.leadDegraded': 'Elevated error rate over 10%:',
  'dashboardWidgets.health.labelDown': 'Down',
  'dashboardWidgets.health.leadDown': 'More than half of requests are failing:',
  'dashboardWidgets.health.labelUnknown': 'Unknown',
  'dashboardWidgets.health.leadUnknown':
    'Unrecognized health status "{{status}}".',
  'dashboardWidgets.backupAlerts.ariaEmpty': 'Backup alerts (no alerts)',
  'dashboardWidgets.backupAlerts.ariaOpen': 'Backup alerts ({{count}} open)',
  'dashboardWidgets.backupAlerts.title': 'Backup alerts',
  'dashboardWidgets.backupAlerts.openCount': '{{count}} open',
  'dashboardWidgets.backupAlerts.allHealthy': 'All backups are healthy.',
  'dashboardWidgets.backupAlerts.kindOverdue': 'Schedule overdue',
  'dashboardWidgets.backupAlerts.kindStalled': 'Job stalled',
  'dashboardWidgets.backupAlerts.scheduleFallback': 'Schedule #{{id}}',
  'dashboardWidgets.backupAlerts.unknownSchedule': 'Unknown schedule',
  'dashboardWidgets.backupAlerts.jobFallback': 'Job #{{id}}',
  'dashboardWidgets.backupAlerts.unknownJob': 'Unknown job',
  'dashboardWidgets.sparkline.hourLabel': 'Hour',
  'dashboardWidgets.projectMedia.serviceImageAria': '{{name}} service image',
  'dashboardWidgets.projectCard.externalBadge': 'External',
  'dashboardWidgets.projectCard.externalBadgeTitle':
    'Runs outside Web.Casa. Web.Casa receives its analytics, errors and traces but never deploys it.',
  'dashboardWidgets.projectCard.pluginBadge': 'Plugin',
  'dashboardWidgets.projectCard.pluginBadgeTitle':
    'Runs a plugin. Web.Casa reaches it inside its container; add, update and remove it under Settings, Plugins.',
  'dashboardWidgets.projectCard.serviceTemplateBadge': 'Service template',
  'dashboardWidgets.projectCard.serviceTemplateTitleVersioned':
    'Service template {{name}} {{version}}',
  'dashboardWidgets.projectCard.visitorTraffic24h':
    'Visitor traffic over the last 24 hours',
  'dashboardWidgets.projectCard.apiTraffic24h':
    'API request traffic over the last 24 hours',
  'dashboardWidgets.projectCard.visitors24h': 'Visitors in the last 24 hours',
  'dashboardWidgets.projectCard.unavailable': 'Unavailable',
  'dashboardWidgets.projectCard.analyticsUnavailable': 'Analytics unavailable',
  'dashboardWidgets.projectCard.sourceTitle': 'Source: {{source}}',
  'dashboardWidgets.projectCard.presetTitle': 'Preset: {{preset}}',
  'dashboardWidgets.projectCard.monitored': 'Monitored',
  'dashboardWidgets.projectCard.activity24h': 'Activity · 24h',

  // Settings shared: cluster-network, ClusterNetworkCard, PublicCallbackUrl
  'settingsShared.clusterNetwork.error.invalidIpv4':
    'Enter an IPv4 network such as 10.202.0.0/16.',
  'settingsShared.clusterNetwork.error.notPrivateRfc1918':
    'The pool must be private (RFC 1918) address space: inside 10.0.0.0/8, 172.16.0.0/12 or 192.168.0.0/16.',
  'settingsShared.clusterNetwork.error.hostBitsSet':
    'Host bits are set: use the network address of the range (for example 10.202.0.0/16).',
  'settingsShared.clusterNetwork.error.invalidNodePrefix':
    'The per-node prefix must be a number up to 30, such as 24.',
  'settingsShared.clusterNetwork.error.prefixNotLonger':
    "The per-node prefix must be longer than the pool's /{{poolLen}}, such as /24.",
  'settingsShared.clusterNetwork.overlay.remediationSuffix':
    '{{description}} Automatically {{remediation}}.',
  'settingsShared.clusterNetwork.overlay.noSubnetLabel': 'No subnet',
  'settingsShared.clusterNetwork.overlay.noSubnetDescription':
    'This node has no subnet of the cluster pool yet; it gets one when it joins a multi-node cluster.',
  'settingsShared.clusterNetwork.overlay.connectedLabel': 'Connected',
  'settingsShared.clusterNetwork.overlay.connectedDescription':
    'Cross-node network up on {{cidr}}.',
  'settingsShared.clusterNetwork.overlay.unavailableLabel':
    'Cross-node network unavailable',
  'settingsShared.clusterNetwork.overlay.unavailableFallback':
    'The agent reported the cross-node network unavailable without a cause; check its logs.',
  'settingsShared.clusterNetwork.overlay.notReportedLabel': 'Not reported',
  'settingsShared.clusterNetwork.overlay.notReportedDescription':
    'Its agent has not reported the cross-node network yet. Upgrade the agent if this persists.',
  'settingsShared.clusterNetwork.networkIdChanged':
    'This cluster now uses network ID {{to}} (was {{from}}). Each node rebuilds its cross-node network on it at its next poll, within about 30 seconds; cross-node traffic pauses until then.',
  'settingsShared.clusterNetwork.title': 'Cluster network',
  'settingsShared.clusterNetwork.description':
    'Containers reach each other across nodes on this private address pool. Each node gets one subnet of it.',
  'settingsShared.clusterNetwork.toastUpdatedTitle':
    'Cluster pool is now {{cidr}}',
  'settingsShared.clusterNetwork.toastMovedDescription':
    'Moved {{moved}}; the nodes apply their new subnets on their next network poll.',
  'settingsShared.clusterNetwork.controlPlaneUnavailable':
    'Cross-node network unavailable on the control plane',
  'settingsShared.clusterNetwork.poolCidrLabel': 'Pool CIDR',
  'settingsShared.clusterNetwork.nodePrefixLabel': 'Per-node prefix',
  'settingsShared.clusterNetwork.poolHelp':
    'Must be private address space, outside the WireGuard mesh pool ({{meshPool}}) and anything your nodes already use. New clusters start with {{defaultPool}}.',
  'settingsShared.clusterNetwork.poolNotChangedTitle': 'Pool not changed',
  'settingsShared.clusterNetwork.serverRefusedFallback':
    'The server refused the change.',
  'settingsShared.clusterNetwork.lockedDescription':
    'The pool is in use, so it cannot change in place: moving a running cross-node network would re-address every container on it. In use by:',
  'settingsShared.clusterNetwork.unlockedDescription':
    'No node uses the pool yet. Subnets handed out but never applied move to the new pool, and their nodes pick them up on their next network poll.',
  'settingsShared.clusterNetwork.saving': 'Saving…',
  'settingsShared.clusterNetwork.changePool': 'Change pool',
  'settingsShared.clusterNetwork.orOnHost': 'Or on the control-plane host:',
  'settingsShared.clusterNetwork.copySetupCommand':
    'Copy network setup command',
  'settingsShared.publicCallback.copyUrl': 'Copy URL',
  'settingsShared.publicCallback.loadError':
    "Couldn't load the public callback URL, so there is nothing safe to copy yet.",
  'settingsShared.publicCallback.unavailable':
    'No public callback URL is available.',
  'settingsShared.publicCallback.retry': 'Retry',
  'settingsShared.publicCallback.regionLabel': 'callback URL, scrollable',
  'settingsShared.publicCallback.regionLabelWithPrefix':
    '{{prefix}} callback URL, scrollable',

  // Shared widgets: ConnectAgentPanel, UpdateTokenDialog, FeatureMaturityBadge, SandboxSelect, TableColumnPicker, GitConnectionExpiredAlert, SignOutOfAppsCard
  'sharedWidgets.connectAgent.access.readOnly': 'Read only',
  'sharedWidgets.connectAgent.access.readWrite': 'Read and write',
  'sharedWidgets.connectAgent.route.temps': 'Through Web.Casa',
  'sharedWidgets.connectAgent.route.plugin': 'Plugin endpoint',
  'sharedWidgets.connectAgent.routeLine.pluginWrite':
    "The plugin's tools appear by name and change things at once. Only plugins that serve MCP themselves have this, and Codex cannot use it.",
  'sharedWidgets.connectAgent.routeLine.pluginRead':
    "The plugin's tools appear by name. Only plugins that serve MCP themselves have this, and Codex cannot use it.",
  'sharedWidgets.connectAgent.routeLine.tempsWrite':
    'Every change is proposed first and runs after you confirm it.',
  'sharedWidgets.connectAgent.routeLine.tempsRead':
    'The agent can look, and change nothing.',
  'sharedWidgets.connectAgent.connectionLabel': 'Connection',
  'sharedWidgets.connectAgent.accessLabel': 'Access',
  'sharedWidgets.connectAgent.noDirectPluginNote':
    'A plugin named {{plugin}} has no connection of its own: apps use that name for Web.Casa.',
  'sharedWidgets.connectAgent.cannotWriteTitle':
    'Your role cannot change projects',
  'sharedWidgets.connectAgent.cannotWriteDescription':
    'A key you create cannot either. Choose Read only, or ask an administrator for the User role.',
  'sharedWidgets.connectAgent.cannotCreateKeysTitle':
    'Your role cannot create API keys',
  'sharedWidgets.connectAgent.cannotCreateKeysDescription':
    'Connecting an agent creates one for it, read only or not. Ask an administrator for the User role.',
  'sharedWidgets.connectAgent.mcpOffTitle': 'The MCP server is off',
  'sharedWidgets.connectAgent.mcpOffDescription':
    'Agents cannot connect to this instance until it is on.',
  'sharedWidgets.connectAgent.mcpEnabledToast': 'MCP server enabled',
  'sharedWidgets.connectAgent.turnOn': 'Turn on',
  'sharedWidgets.connectAgent.aiAccessOffTitle':
    'AI access is off for this plugin',
  'sharedWidgets.connectAgent.pastePromptHeading':
    'Paste this prompt into your agent',
  'sharedWidgets.connectAgent.copyPrompt': 'Copy prompt',
  'sharedWidgets.connectAgent.cliLoginFootnoteBefore':
    'The agent signs in with the Web.Casa CLI after you approve it in the browser. That login has your whole role for 90 days; revoke it, or the key it creates, under',
  'sharedWidgets.connectAgent.apiKeysLink': 'API keys',
  'sharedWidgets.connectAgent.cliLoginFootnoteAfter': '.',
  'sharedWidgets.updateToken.errorTitle': 'Failed to update connection token',
  'sharedWidgets.updateToken.successToast': 'Token updated successfully',
  'sharedWidgets.updateToken.invalidTokenFallback': 'Invalid access token',
  'sharedWidgets.updateToken.title': 'Update access token',
  'sharedWidgets.updateToken.descriptionBefore': 'Update the access token for',
  'sharedWidgets.updateToken.genericError':
    'An error occurred while updating the token',
  'sharedWidgets.updateToken.accessTokenLabel': 'Access Token',
  'sharedWidgets.updateToken.accessTokenRequired': 'Access token is required',
  'sharedWidgets.updateToken.accessTokenMinLength':
    'Access token must be at least 10 characters',
  'sharedWidgets.updateToken.accessTokenNotEmpty':
    'Access token cannot be empty',
  'sharedWidgets.updateToken.accessTokenHelp':
    'Enter the new personal access token for this connection',
  'sharedWidgets.updateToken.refreshTokenLabel': 'Refresh Token (Optional)',
  'sharedWidgets.updateToken.refreshTokenHelp':
    'Optional refresh token if your provider supports it',
  'sharedWidgets.updateToken.cancel': 'Cancel',
  'sharedWidgets.updateToken.updating': 'Updating...',
  'sharedWidgets.updateToken.submit': 'Update token',
  'sharedWidgets.featureMaturity.experimental': 'Experimental',
  'sharedWidgets.featureMaturity.beta': 'Beta',
  'sharedWidgets.featureMaturity.experimentalTooltip':
    "Under active development. May change substantially or be removed. Don't build on it yet.",
  'sharedWidgets.featureMaturity.betaTooltip':
    'Available for use. The data model and API may change between releases.',
  'sharedWidgets.featureMaturity.triggerAria':
    '{{label}} feature. Show details',
  'sharedWidgets.featureMaturity.learnMore': 'Learn what this means',
  'sharedWidgets.sandboxSelect.placeholder': 'Select sandbox…',
  'sharedWidgets.sandboxSelect.loading': 'Loading sandboxes…',
  'sharedWidgets.sandboxSelect.loadError': 'Could not load your sandboxes',
  'sharedWidgets.sandboxSelect.empty': 'You have no sandboxes',
  'sharedWidgets.sandboxSelect.status.stopped': 'stopped',
  'sharedWidgets.sandboxSelect.status.suspended': 'suspended',
  'sharedWidgets.sandboxSelect.status.creating': 'creating',
  'sharedWidgets.sandboxSelect.status.starting': 'starting',
  'sharedWidgets.sandboxSelect.status.stopping': 'stopping',
  'sharedWidgets.sandboxSelect.status.pending': 'pending',
  'sharedWidgets.sandboxSelect.status.failed': 'failed',
  'sharedWidgets.sandboxSelect.status.error': 'error',
  'sharedWidgets.sandboxSelect.status.paused': 'paused',
  'sharedWidgets.sandboxSelect.status.expired': 'expired',
  'sharedWidgets.tableColumnPicker.columns': 'Columns',
  'sharedWidgets.tableColumnPicker.visibleColumns': 'Visible columns',
  'sharedWidgets.tableColumnPicker.required': 'Required',
  'sharedWidgets.tableColumnPicker.resetToDefaults': 'Reset to defaults',
  'sharedWidgets.gitExpired.defaultOperation': 'read this repository',
  'sharedWidgets.gitExpired.message':
    'Your git provider connection is no longer authorized, so Web.Casa could not {{operation}}. Reconnect the provider to restore access.',
  'sharedWidgets.gitExpired.reconnectButton': 'Reconnect provider',
  'sharedWidgets.signOutApps.none': 'You were not signed in to any app.',
  'sharedWidgets.signOutApps.one': 'Signed out of {{count}} app session.',
  'sharedWidgets.signOutApps.other': 'Signed out of {{count}} app sessions.',
  'sharedWidgets.sidebar.toggle': 'Toggle sidebar',
  'sharedWidgets.envDisplay.empty': 'No environment variables available',
  'sharedWidgets.envDisplay.countOne':
    '{{count}} environment variable available',
  'sharedWidgets.envDisplay.countOther':
    '{{count}} environment variables available',
  'sharedWidgets.envDisplay.revealing': 'Revealing…',
  'sharedWidgets.envDisplay.revealValues': 'Reveal values',
  'sharedWidgets.envDisplay.unmask': 'Unmask',
  'sharedWidgets.envDisplay.hideValues': 'Hide values',
  'sharedWidgets.envDisplay.mask': 'Mask',
  'sharedWidgets.envDisplay.maskedBadge': 'Masked',
  'sharedWidgets.envDisplay.revealError': 'The values could not be revealed.',
} as const
