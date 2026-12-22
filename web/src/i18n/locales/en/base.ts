// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enBase = {
  // Common actions & states
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.edit': 'Edit',
  'common.create': 'Create',
  'common.add': 'Add',
  'common.refresh': 'Refresh',
  'common.retry': 'Retry',
  'common.close': 'Close',
  'common.continue': 'Continue',
  'common.back': 'Back',
  'common.search': 'Search',
  'common.loading': 'Loading…',
  'common.done': 'Done',
  'common.unavailable': 'Unavailable',
  'common.online': 'Online',
  'common.offline': 'Offline',
  'common.unknown': 'Unknown',
  'common.optional': 'optional',

  // Language switcher
  'language.label': 'Language',
  'language.auto': 'Follow browser',
  'language.en': 'English',
  'language.zhCN': '简体中文',
  'language.switchAria': 'Switch display language',
  'language.switchTo': 'Switch language to {{target}}',
  'language.description':
    'Choose the display language for the Web.Casa console.',

  // Theme
  'theme.label': 'Theme',
  'theme.light': 'Light',
  'theme.dark': 'Dark',
  'theme.system': 'System',

  // Shell & Sidebar navigation
  'nav.findPlaceholder': 'Find…',
  'nav.findTooltip': 'Find ({{shortcut}})',
  'nav.projects': 'Projects',
  'nav.server': 'Server',
  'nav.settings': 'Settings',
  'nav.overview': 'Overview',
  'nav.backToApp': 'Back to app',
  'nav.installedPlugins': 'Installed plugins',
  'nav.account': 'Account',
  'nav.logout': 'Log out',
  'nav.loggingOut': 'Logging out…',
  'nav.loggedOut': 'Logged out successfully',
  'nav.collapseSidebar': 'Collapse sidebar',
  'nav.expandSidebar': 'Expand sidebar',
  'nav.newService': 'New service',
  'nav.findService': 'Find service…',
  'nav.noServicesFound': 'No services found.',
  'nav.switchServiceAria': '{{label}}: switch service',
  'nav.capabilities': 'Web.Casa capabilities',
  'nav.setup': 'Setup',
  'nav.nodes': 'Nodes',
  'nav.sshServers': 'SSH Servers',
  'nav.databases': 'Databases',
  'nav.domains': 'Domains',
  'nav.backups': 'Backups',
  'nav.alarms': 'Alerts',
  'nav.monitors': 'Monitors',
  'nav.auditLogs': 'Audit Log',
  'nav.loadingConsole': 'Loading Web.Casa',
  'nav.homeAria': 'Web.Casa home',
  'nav.openAccountAria': 'Open account settings',
  'nav.opensInNewTab': '{{label}} (opens in a new tab)',
  'server.viewsAria': '{{name}} views',
  'server.pagesAria': '{{name}} pages',

  // Command palette
  'command.placeholder': 'Type a command or search…',
  'command.empty': 'No results found.',
  'command.suggested': 'Suggested searches',
  'command.results': 'Results',
  'command.recent': 'Recent',
  'command.instanceMatches': 'Instance-wide matches',
  'command.toggleTheme': 'Toggle theme',
  'command.operations': 'Operations',
  'command.group.navigation': 'Navigation',
  'command.group.projects': 'Projects',
  'command.group.settings': 'Settings',
  'command.group.actions': 'Actions',
  'command.group.theme': 'Theme',
  'command.action.newProject': 'Create new project',
  'command.action.addSshServer': 'Manage SSH servers',
  'command.action.openSettings': 'Open settings',

  // Auth & Login
  'auth.controlPlane': 'Control Panel',
  'auth.heroEyebrow': 'Self-hosted control panel',
  'auth.heroTitle': 'Your infrastructure, one calm control panel.',
  'auth.heroSubtitle':
    'Deploy applications, managed databases, TLS edge routing, and private multi-node clusters from a single binary you own.',
  'auth.heroFeature1Title': 'Single-binary core',
  'auth.heroFeature1Desc':
    'Built-in reverse proxy, automated TLS, and zero external orchestration.',
  'auth.heroFeature2Title': 'Managed data & backups',
  'auth.heroFeature2Desc':
    'PostgreSQL, MySQL, WodenBase, Valkey, and point-in-time recovery built in.',
  'auth.heroFeature3Title': 'Private cluster mesh',
  'auth.heroFeature3Desc':
    'Encrypted node links, zero-downtime rollouts, and unified logs.',
  'auth.welcomeBack': 'Welcome back',
  'auth.signInSubtitle': 'Sign in to your account to continue',
  'auth.loginCardTitle': 'Login',
  'auth.loginCardDescription':
    'Enter your email and password to access your account',
  'auth.email': 'Email',
  'auth.emailPlaceholder': 'you@example.com',
  'auth.password': 'Password',
  'auth.passwordPlaceholder': 'Enter your password',
  'auth.forgotPassword': 'Forgot password?',
  'auth.signIn': 'Sign in',
  'auth.signingIn': 'Signing in…',
  'auth.orContinueWith': 'Or continue with',
  'auth.continueWith': 'Continue with {{provider}}',
  'auth.passwordRequired': 'Password is required',
  'auth.passwordLoginDisabled':
    'Password sign-in is disabled. Use an SSO provider above.',
  'auth.ssoFailed': 'SSO sign-in failed',
  'auth.loginFailed': 'Login failed',
  'auth.loginFailedFallback':
    'Sign in failed. Please check your connection and try again.',
  'auth.loggedInSuccess': 'Logged in successfully',
  'auth.mfaVerifyPrompt': 'Enter your verification code to finish signing in.',
  'auth.mfaSetupPrompt': 'Set up multi-factor authentication to continue.',
  'auth.forgotTitle': 'Reset your password',
  'auth.forgotDescription':
    'Enter your account email and we will send you a password reset link.',
  'auth.sendResetLink': 'Send reset link',
  'auth.sendingResetLink': 'Sending reset link…',
  'auth.resetUnavailable':
    'Password reset by email is not available on this instance.',
  'auth.resetUnavailableHint':
    'Ask your administrator to configure an email provider in Settings, or reset your password on the server.',
  'auth.resetRequestFailed': 'Could not send reset link',
  'auth.resetRequestFailedFallback':
    'Failed to send password reset link. Please try again.',
  'auth.checkEmailTitle': 'Check your email',
  'auth.backToLogin': 'Back to login',
  'auth.resetTitle': 'Set a new password',
  'auth.resetDescription': "Choose a strong password you haven't used before.",
  'auth.newPassword': 'New password',
  'auth.confirmPassword': 'Confirm password',
  'auth.resettingPassword': 'Resetting password…',
  'auth.invalidResetLinkTitle': 'Invalid reset link',
  'auth.invalidResetLinkDesc':
    'This password reset link is missing a valid token or has expired.',
  'auth.requestNewLink': 'Request a new reset link',
  'auth.chooseNewPassword': 'Choose a new password',
  'auth.tempPasswordDescription':
    'Your administrator requires you to replace the temporary password before accessing Web.Casa.',
  'auth.updatePassword': 'Update password',
  'auth.updatingPassword': 'Updating password…',
  'auth.mfaRecoveryMissing':
    'Recovery codes could not be prepared. Sign in again to restart MFA setup before enabling it.',
  'auth.cliTitle': 'Authorize CLI',
  'auth.cliQuestion': 'Authorize the Web.Casa CLI?',
  'auth.cliEnterCode': 'Enter the code shown in your terminal.',
  'auth.cliRequestDescription':
    'A device is requesting access to your account. Verify the details below match what is shown in your terminal.',
  'auth.cliLookupError': 'Could not load authorization request.',
  'auth.ingressTitle': 'Open this site?',
  'auth.ingressDescription':
    'This site only admits people signed in to Web.Casa. Continue to open it as {{account}}.',
  'auth.yourAccount': 'your account',
  'auth.siteLabel': 'Site',
  'auth.siteFallback': 'site',
  'auth.ingressLinkIncomplete':
    'This sign-in link is incomplete. Open the site again to get a new one.',
  'auth.continueToSite': 'Continue to {{site}}',

  // Setup onboarding
  'setup.title': 'Setup',
  'setup.subtitle': 'Finish setting up your Web.Casa instance step by step.',
  'setup.continueWelcome': 'Continue welcome wizard',
  'setup.heroKicker': 'Continue setup — up next',
  'setup.markCompleted': 'Mark as completed',
  'setup.markCompletedTitle':
    'Save this checklist acknowledgment for your account in this browser',
  'setup.progressCount': '{{completed}} of {{total}} done',
  'setup.toast.harnessMarked':
    'AI assistant setup marked as completed in this browser.',
  'setup.toast.progressSaveFailed': 'Could not save checklist progress.',
  'setup.upNext': 'Up next',
  'setup.done': 'Done',
  'setup.leftForLater': 'Left for later: {{reason}}',
  'setup.recommendations': 'Recommendations',
  'setup.noRecommendations':
    'No recommendations right now — you’re following the best-practice defaults. New ones appear here as your setup evolves.',
  'setup.rec.mcpTitle': 'Connect MCP AI assistant',
  'setup.rec.mcpBody':
    'Enable the built-in MCP server so Claude, Cursor, or Codex can manage deployments with the embedded Turso ops memory store.',
  'setup.rec.mcpCta': 'Configure MCP',
  'setup.rec.sshTitle': 'Add an agentless SSH server',
  'setup.rec.sshBody':
    'Manage remote Linux hosts over SSH with TOFU host-key fingerprint pinning and zero remote agents.',
  'setup.rec.sshCta': 'Add SSH server',
  'setup.rec.backupsTitle': 'Protect your databases',
  'setup.rec.backupsBody':
    'You have managed databases but no backup schedule — one failure could mean data loss.',
  'setup.rec.backupsCta': 'Schedule backups',
  'setup.rec.externalUrlTitle': 'Set your external URL',
  'setup.rec.externalUrlBody':
    'OAuth login callbacks, Git webhooks, and container callbacks use this public URL. Until it is set, generated links fall back to this machine’s local address.',
  'setup.rec.externalUrlCta': 'Configure',
  'setup.rec.dnsAutoTitle': 'Automate SSL renewals',
  'setup.rec.dnsAutoBody':
    'Connect a DNS provider so wildcard certificates renew automatically via DNS-01.',
  'setup.rec.dnsAutoCta': 'Connect DNS',
  'setup.rec.alertsTitle': 'Never miss a failed deploy',
  'setup.rec.alertsBody':
    'Wire up Slack, email, or a webhook so you hear about failures before your users do.',
  'setup.rec.alertsCta': 'Set up alerts',
  'setup.step.deploy.label': 'Deploy your first app',
  'setup.step.deploy.desc':
    'Choose a starter template, configure your project, and follow its first deployment to a live URL.',
  'setup.step.deploy.cta': 'Deploy an app',
  'setup.step.ai.label': 'Connect your AI assistant',
  'setup.step.ai.desc':
    'Create a dedicated admin key, install the Web.Casa skill, and verify access from your coding agent.',
  'setup.step.ai.cta': 'Connect agent',
  'setup.step.git.label': 'Connect a Git provider',
  'setup.step.git.desc':
    'Link GitHub, GitLab, or Bitbucket to enable git-push deploys.',
  'setup.step.git.cta': 'Connect Git',
  'setup.step.domain.label': 'Make your apps reachable',
  'setup.step.domain.desc':
    'Configure a wildcard preview domain pointed at this server so new deployments get automatic HTTPS addresses.',
  'setup.step.domain.cta': 'Set up',
  'setup.step.externalUrl.label': 'Set external Web.Casa URL',
  'setup.step.externalUrl.desc':
    'Set the external URL used for OAuth callbacks, Git webhooks, and container callbacks (your domain or LAN address, not localhost).',
  'setup.step.externalUrl.cta': 'Set address',
  'setup.step.notifications.label': 'Configure notifications',
  'setup.step.notifications.desc':
    'Get alerted on Slack, email, or webhook when deployments fail.',
  'setup.step.notifications.cta': 'Set up',
  'setup.step.dns.label': 'Add a DNS provider',
  'setup.step.dns.desc':
    'Connect Cloudflare or Route53 for automatic DNS-01 wildcard SSL certificates.',
  'setup.step.dns.cta': 'Connect',
  'setup.step.database.label': 'Add a database',
  'setup.step.database.desc':
    'Provision a managed PostgreSQL, MariaDB, MySQL, WodenBase, MongoDB, Redis, or Valkey service to attach to an app.',
  'setup.step.database.cta': 'Add database',
  'setup.step.backups.label': 'Set up backups',
  'setup.step.backups.desc':
    'Schedule automatic encrypted S3 backups so your databases are protected.',
  'setup.step.backups.cta': 'Set up',
  'setup.step.team.label': 'Invite your team',
  'setup.step.team.desc':
    'Add teammates so they can manage services and deployments.',
  'setup.step.team.cta': 'Invite',

  // Projects list & cards
  'projects.title': 'Projects',
  'projects.subtitle':
    'Projects group services that ship together; each service is an independently built and deployed app.',
  'projects.newProject': 'New Project',
  'projects.searchPlaceholder': 'Filter projects and services…',
  'projects.emptyTitle': 'No projects yet',
  'projects.emptyDescription':
    'Create your first project from Git, Docker Compose, or a container image.',
  'projects.notDeployed': 'Not deployed',
  'projects.external': 'External',
  'projects.monitored': 'Monitored',
  'projects.apiRequests': 'API requests',
  'projects.visitors': 'visitors',
  'projects.source': 'Source',
  'projects.preset': 'Preset',
  'projects.latestDeployment': 'Latest deployment',
  'projects.status.running': 'Running',
  'projects.status.deploying': 'Deploying',
  'projects.status.failed': 'Failed',
  'projects.status.stopped': 'Stopped',

  // Agentless SSH Servers
  'ssh.title': 'SSH Servers',
  'ssh.badgeAgentless': 'Agentless SSH',
  'ssh.subtitle':
    'Manage Linux hosts without installing an agent. Host keys are verified before credentials are sent, and high-risk remote Docker actions require interactive browser approval.',
  'ssh.addServer': 'Add SSH server',
  'ssh.emptyTitle': 'No SSH servers yet',
  'ssh.emptyDescription':
    'Connect any remote Linux host over SSH to inspect CPU, memory, disk, and Docker containers with zero remote agents installed.',
  'ssh.pendingApprovals': 'Pending Remote Action Approvals ({{count}})',
  'ssh.pendingApprovalsDesc':
    'AI agents and API clients can propose remote Docker or Compose actions, but only an administrator in an interactive browser session can approve and run them.',
  'ssh.approveAndRun': 'Approve and run',
  'ssh.rejectAction': 'Reject action',
  'ssh.hostKeyUnverified':
    'Host key unverified — probe and pin fingerprint before inspecting.',
  'ssh.inspect': 'Inspect',
  'ssh.inspecting': 'Inspecting…',
  'ssh.configure': 'Configure',
  'ssh.addDialogTitle': 'Add SSH Server',
  'ssh.addDialogDesc':
    'Step 1 fetches the remote SSH host key without sending any credentials. Verify the fingerprint, then save the server.',
  'ssh.fetchHostKey': 'Fetch host key',
  'ssh.saveServer': 'Save SSH server',
  'ssh.editDialogTitle': 'Configure SSH Server',
  'ssh.editDialogDesc':
    'Update connection details, rotate credentials, re-verify the SSH host key, or configure Compose port binding settings.',
  'ssh.edit.endpointChangedWarning':
    'Host or port changed. Saving without re-probing and confirming a new host key will mark this server as unverified (pending_verification) until its host key is re-verified.',
  'ssh.edit.previousFingerprintWillClear':
    'Previous fingerprint will be cleared on save until re-verified.',
  'ssh.edit.probeHostRequired': 'Enter a hostname or IP address first',
  'ssh.edit.probeSuccessToast': 'Fetched SSH host key fingerprint',
  'ssh.edit.probeError': 'Failed to fetch SSH host key',
  'ssh.edit.authTypeChangedCredentialRequired':
    'A new credential is required when switching authentication method.',
  'ssh.edit.authTypeChangedCredentialPlaceholder':
    'Enter new credential for the selected authentication method',
  'ssh.edit.currentFingerprintLabel': 'Current pinned host key',
  'ssh.edit.noCurrentFingerprint': 'No host key fingerprint pinned yet.',
  'ssh.edit.fetchAndVerifyHostKey': 'Fetch & verify host key',
  'ssh.edit.probedFingerprintTitle': 'Probed host key fingerprint',
  'ssh.edit.probedFingerprintConfirm':
    'I verified this new fingerprint and want to pin it on save',
  'ssh.edit.probedUnconfirmedHint':
    'Check the confirmation box above to pin this new host key fingerprint when saving.',
  'ssh.edit.credentialPlaceholder':
    'Leave blank to keep existing key/password',
  'ssh.edit.passphraseLabel': 'Key passphrase (optional)',
  'ssh.edit.passphrasePlaceholder': 'Leave blank to keep existing passphrase',
  'ssh.edit.passphraseSetHint': 'A passphrase is currently saved for this key.',
  'ssh.edit.clearPassphraseLabel': 'Clear existing passphrase on save',
  'ssh.edit.invalidPort': 'Port must be an integer between 1 and 65535',
  'ssh.edit.updatedToast': 'Updated settings for {{name}}',
  'ssh.edit.updateError': 'Failed to update SSH server',
  'ssh.edit.publishedBindIpLabel':
    'Private / VPN published bind IP (optional)',
  'ssh.edit.publishedBindIpPlaceholder':
    '10.0.1.10 or 100.64.0.12 (leave empty for default)',
  'ssh.edit.publishedBindIpHint':
    "Leave blank to clear the override and automatically use the SSH host's resolved private IP. Running stacks continue serving on their bound IP until redeployed.",
  'ssh.edit.composeRootDirLabel': 'Remote Compose root directory (optional)',
  'ssh.edit.composeRootDirPlaceholder':
    '/opt/webcasa-managed/compose (leave empty for default)',
  'ssh.edit.composeRootDirHint':
    'Cannot be changed while active Compose placements still reside on this host.',
  'ssh.edit.allowPublicPortBindLabel':
    'Allow publishing Compose ports on a public-only SSH host (opt-in). Only enable this if your host firewall restricts ephemeral ports to the Web.Casa control plane.',
  'ssh.deleteConfirmTitle': 'Remove SSH server "{{name}}"?',
  'ssh.deleteConfirmDesc':
    'This permanently deletes {{target}} and its pinned host key fingerprint. You will need to re-probe and verify the fingerprint if you add it again.',
  'ssh.deleting': 'Removing…',
  'ssh.hostChangedReprobe':
    'Host or port changed — fetch the host key again before saving.',

  // Domains, Backups, Alarms, Settings, Account
  'domains.title': 'Domains',
  'domains.subtitle':
    'Manage custom domains, TLS certificates, and DNS routing.',
  'domains.addDomain': 'Add domain',
  'backups.title': 'Backups',
  'backups.subtitle':
    'Schedule and restore encrypted backups for your databases and volumes.',
  'alarms.title': 'Alarms',
  'alarms.subtitle': 'Review and triage active alarms across your services.',
  'settings.overviewTitle': 'Settings',
  'settings.overviewSubtitle':
    'Configure instance security, access control, networking, and integrations.',
  'account.title': 'Account',
  'account.subtitle': 'Manage your profile, security, and console preferences.',
  'account.preferencesTitle': 'Console preferences',
  'account.preferencesDesc':
    'Display language and interface settings stored in this browser.',

  // Shared UI primitives (ReadFailure, AdminOnlyNote, ConfirmDeleteDialog)
  'ui.readFailure.cachedNote':
    'Showing last-known data. It is stale and may have changed.',
  'ui.readFailure.accessDenied': '{{resource}}: access denied',
  'ui.readFailure.unavailable': '{{resource}} unavailable',
  'ui.readFailure.retrying': 'Retrying…',
  'ui.readFailure.serverResponse': 'Server response:',
  'ui.readFailure.explainForbidden':
    'You do not have permission to read this resource. Sign in with an authorized account or ask an administrator for access.',
  'ui.readFailure.explainTransient':
    'Web.Casa or a proxy in front of it answered HTTP {{status}} ({{reason}}). This is usually temporary: wait a moment, then retry.',
  'ui.readFailure.reasonRateLimit': 'too many requests',
  'ui.readFailure.reasonTimeout': 'request timeout',
  'ui.readFailure.explainClientError':
    'The request was rejected with HTTP {{status}} by Web.Casa or a proxy in front of it. Retrying the same request will not help.',
  'ui.readFailure.explainNetwork':
    'Could not contact Web.Casa or the server could not complete the request. Retry to check its current state.',
  'ui.adminOnly.withoutRole':
    'Only administrators can {{action}}. Ask an administrator if you need this access.',
  'ui.adminOnly.withRole':
    'Only administrators can {{action}}. Your role is "{{role}}". Ask an administrator if you need this access.',
  'ui.confirmDelete.title': '{{verb}} {{resourceType}} {{name}}?',
  'ui.confirmDelete.bodyPrefix': '{{verb}} {{resourceType}}',
  'ui.confirmDelete.bodySuffix': '.',
  'ui.confirmDelete.unnamed': 'this item',
  'ui.confirmDelete.irreversible': 'This cannot be undone.',
  'ui.confirmDelete.typePrefix': 'Type',
  'ui.confirmDelete.typeSuffix': 'to confirm',
  'ui.confirmDelete.working': 'Working…',

  // Password policy & MFA verification
  'password.req.length': '8–128 characters',
  'password.req.uppercase': 'One uppercase letter',
  'password.req.lowercase': 'One lowercase letter',
  'password.req.number': 'One number',
  'password.req.special': 'One special character',
  'password.err.min': 'Password must be at least 8 characters long',
  'password.err.max': 'Password must not exceed 128 characters',
  'password.err.uppercase':
    'Password must contain at least one uppercase letter',
  'password.err.lowercase':
    'Password must contain at least one lowercase letter',
  'password.err.number': 'Password must contain at least one digit',
  'password.err.special':
    'Password must contain at least one special character',
  'password.err.mismatch': 'Passwords do not match',
  'password.err.currentRequired': 'Current password is required',
  'password.err.confirmRequired': 'Please confirm your new password',
  'password.err.sameAsCurrent': 'New password must differ from the current one',
  'password.reqMetSr': '(Requirement met)',
  'password.reqNotMetSr': '(Requirement not met)',
  'password.reqUncheckedSr': '(Requirement not checked)',
  'password.meetEveryReq': 'Meet every requirement below.',

  'auth.mfaTitle': 'Two-factor authentication',
  'auth.mfaPageTitle': 'Verify MFA',
  'auth.mfaDescription':
    'Enter the 6-digit code from your authenticator app, or one of your recovery codes',
  'auth.mfaCodeLabel': 'Verification code',
  'auth.mfaCodeError': 'Enter a 6-digit code or a recovery code',
  'auth.mfaSixDigitError': 'Enter the 6-digit code',
  'auth.mfaVerify': 'Verify',
  'auth.mfaVerifying': 'Verifying…',
  'auth.mfaFailed': 'MFA verification failed',
  'auth.mfaSuccess': 'MFA verified successfully',
  'auth.mfaNoCode': "Didn't receive a code?",
  'auth.mfaGoBack': 'Go back to login',

  // Entity tree navigation
  'tree.hide': 'Hide',
  'tree.show': 'Show',
  'tree.hideNamed': 'Hide {{name}}',
  'tree.showNamed': 'Show {{name}}',
  'tree.addToProject': 'Add to {{name}}',
  'tree.addToThisProject': 'Add to this project',
  'tree.service': 'Service',
  'tree.database': 'Database',
  'tree.allProjects': 'All projects',
  'tree.allProjectsCount': 'All projects ({{count}})',
  'tree.allDatabases': 'All databases',
  'tree.moreCount': '{{count}} more',
  'tree.databasesLoadFailed': 'Databases could not be loaded',
  'tree.loadFailed': 'Could not be loaded',
  'tree.loadingNamed': 'Loading {{name}}',
  'tree.yourServer': 'Your server',

  // Settings overview descriptions
  'settings.desc.users': 'Who can sign in, and with which role.',
  'settings.desc.teams': 'Group users and scope them to projects.',
  'settings.desc.auth': 'Passwords, single sign-on and identity providers.',
  'settings.desc.apiKeys': 'Keys for the CLI, CI and scripts.',
  'settings.desc.auditLog': 'Who changed what, and when.',
  'settings.desc.security':
    'Who can reach the console, and what Shield blocks.',
  'settings.desc.shieldProposals': 'Approve what Shield learned from attacks.',
  'settings.desc.rateLimiting': 'Request limits per IP, and IP access control.',
  'settings.desc.onDemandTls':
    'Issue a certificate when a hostname is first requested.',
  'settings.desc.instance':
    'The address of this server and its preview domain.',
  'settings.desc.version': 'The running version and available updates.',
  'settings.desc.loadBalancer': 'Custom routes served by the proxy.',
  'settings.desc.dockerRegistry': 'The registry built images are pushed to.',
  'settings.desc.dns': 'Name resolution for services, and its queries.',
  'settings.desc.traefikDiscovery':
    'Route containers that carry Traefik labels.',
  'settings.desc.limits':
    'Build resources, request timeouts and health checks.',
  'settings.desc.metricsCollection':
    'How metrics are sampled and retained in embedded Turso.',
  'settings.desc.diskMonitoring': 'Warn before a disk fills up.',
  'settings.desc.git': 'The source providers services deploy from.',
  'settings.desc.proxy':
    'Traffic through the reverse proxy, request by request.',
  'settings.desc.aiConnect':
    'Let your own coding agent operate this server via MCP.',

  // Setup & Alarms & SSH deeper UI
  'setup.allSetTitle': "You're all set",
  'setup.allSetDesc':
    'Every setup step is complete. Your platform is production-ready.',
  'setup.goToProjects': 'Go to projects',
  'setup.allSteps': 'All setup steps',
  'alarms.filterStatus': 'Status',
  'alarms.filterSeverity': 'Severity',
  'alarms.filterType': 'Type',
  'alarms.allStatuses': 'All statuses',
  'alarms.allSeverities': 'All severities',
  'alarms.allTypes': 'All types',
  'alarms.status.firing': 'Firing',
  'alarms.status.acknowledged': 'Acknowledged',
  'alarms.status.resolved': 'Resolved',
  'alarms.severity.critical': 'Critical',
  'alarms.severity.warning': 'Warning',
  'alarms.severity.info': 'Info',
  'alarms.clearFilters': 'Clear',
  'ssh.field.host': 'Host or IP',
  'ssh.field.port': 'Port',
  'ssh.field.displayName': 'Display name',
  'ssh.field.username': 'SSH username',
  'ssh.field.authMethod': 'Authentication method',
  'ssh.field.privateKey': 'Private key',
  'ssh.field.password': 'Password',
  'ssh.field.privateKeyLabel': 'PEM / OpenSSH Private Key',
  'ssh.field.passwordLabel': 'SSH Password',
  'ssh.field.fingerprintTitle': 'Presented SSH Host Key Fingerprint',
  'ssh.field.fingerprintConfirm':
    'I have verified this fingerprint matches the target server',
  'ssh.containersTitle': '{{name}} — Remote Containers',
  'ssh.containersSnapshotFrom': 'Read-only snapshot from {{time}}',
  'ssh.containersSnapshotLatest': 'Latest inspection',
  'ssh.containersEmpty': 'No containers reported on this host.',
  'ssh.expiresAt': 'Expires: {{time}}',

  // Domains, Certificates, DNS Providers (Stage 3)
  'domains.description':
    'Every domain this install serves, and how each gets HTTPS: its own certificate or a tunnel',
  'domains.pointingDns': 'Pointing DNS at this server',
  'domains.searchPlaceholder': 'Search domains...',
  'domains.searchAria': 'Search domains',
  'domains.col.domain': 'Domain',
  'domains.col.status': 'Status',
  'domains.col.https': 'HTTPS',
  'domains.col.expires': 'Certificate expires',
  'domains.tunnelFail.one':
    '{{count}} domain could not be published through a tunnel',
  'domains.tunnelFail.other':
    '{{count}} domains could not be published through a tunnel',
  'domains.tunnelFailHint': 'Open one to see why.',
  'domains.tlsPendingTitle': 'TLS Certificates Pending',
  'domains.tlsPending.one':
    '{{count}} domain requires TLS certificate provisioning or DNS verification.',
  'domains.tlsPending.other':
    '{{count}} domains require TLS certificate provisioning or DNS verification.',
  'domains.deleteConsequences':
    'All TLS certificates issued for this domain are removed with it.',
  'domains.loadFailedTitle': 'Could not load domains',
  'domains.loadFailedDesc': 'Try loading the domain list again.',
  'domains.toast.deleted': 'Domain deleted successfully',
  'domains.toast.deleteFailed': 'Failed to delete domain',
  'domains.toast.renewing': 'Renewing {{domain}}…',
  'domains.toast.renewed': '{{domain}} renewed successfully',
  'domains.toast.renewFailed': 'Failed to renew domain certificate',

  'certs.title': 'Certificates',
  'certs.description':
    "On-demand TLS certificate issuance attempts. Each hostname routed through the proxy that needs HTTPS is certified on first request via Let's Encrypt HTTP-01; every attempt — successful or not — is recorded here.",
  'certs.col.hostname': 'Hostname',
  'certs.col.status': 'Status',
  'certs.col.outcome': 'Outcome',
  'certs.col.lastAttempt': 'Last attempt',

  'dns.title': 'DNS providers',
  'dns.description':
    'Manage your DNS providers for automatic DNS record configuration',
  'dns.toast.deleted': 'DNS provider deleted successfully',
  'dns.toast.deleteFailed': 'Failed to delete DNS provider',
  'dns.toast.testOk': 'Connection test successful',
  'dns.toast.testFailed': 'Connection test failed',

  // Databases (Storage) & Backups (S3 Sources)
  'storage.title': 'Databases',
  'storage.tab.databases': 'Databases',
  'storage.tab.platform': 'Platform services',
  'storage.platformDesc':
    'Shared by every deployed service, with each service’s data isolated by namespace. Enable one to make it available everywhere.',
  'storage.loadFailed': 'Failed to load services',
  'storage.tryAgain': 'Try again',
  'storage.refreshFailedTitle': "Couldn't refresh services",
  'storage.refreshFailedBody': 'Showing the last loaded services.',
  'storage.retryServices': 'Retry services',

  'backups.description': 'Configure where backups and WAL archives are stored',
  'backups.addS3Source': 'Add S3 source',
  'backups.editS3Source': 'Edit S3 source',
  'backups.makeDefaultTitle': 'Make this the default S3 source?',
  'backups.setAsDefault': 'Set as default',
  'backups.updating': 'Updating…',
  'backups.emptyTitle': 'No S3 sources configured',
  'backups.s3Sources.emptyDescription': 'Add an S3 source to store your backups',
  'common.scope': 'Scope',
  'alarms.table.status': 'Status',
  'alarms.table.fired': 'Fired',
  'alarms.table.actions': 'Actions',
  'backups.toast.defaultUpdated': 'Default S3 source updated',
  'backups.toast.defaultFailed': 'Failed to set default S3 source',
  'backups.toast.testOk': 'Connection successful',
  'backups.toast.testFailed': 'Connection failed',
  'backups.toast.testErrorTitle': 'Failed to test S3 connection',
  'backups.toast.deleted': 'S3 source deleted successfully',
  'backups.toast.deleteFailed': 'Failed to delete S3 source',
  'backups.toast.started': 'Backup started successfully',
  'backups.toast.starting': 'Starting backup…',
  'backups.toast.startFailed': 'Failed to start backup',
  'backups.toast.updated': 'S3 source updated successfully',
  'backups.toast.updateFailed': 'Failed to update S3 source',

  // Server & Worker Nodes
  'server.title': 'Server',
  'server.refreshDockerDiskAria': 'Refresh Docker disk usage',
  'nodes.title': 'Worker nodes',
  'nodes.descriptionShort':
    'Distribute container deployments across multiple servers.',
  'nodes.description':
    'Distribute container deployments across multiple servers. Worker nodes run the Web.Casa agent and receive containers from the control plane.',

  // Users, Teams, API Keys, Audit Logs (Stage 4)
  'users.title': 'Users',
  'users.description': 'Manage user access and roles',
  'users.addUser': 'Add user',
  'users.manageRoleTitle': 'Manage user role',
  'users.toast.deleted': 'User deleted successfully',
  'users.toast.deleteFailed': 'Failed to delete user',
  'users.toast.roleUpdated': 'Role updated successfully',
  'users.toast.roleAssignFailed': 'Failed to assign role',
  'users.toast.roleRemoveFailed': 'Failed to remove role',
  'users.err.nameMin': 'Name must be at least 3 characters',
  'users.err.invalidEmail': 'Enter a valid email address',

  'teams.title': 'Teams',
  'teams.description':
    'Group users, then grant each team access to the services it should reach. Services with no grants stay open to everyone.',
  'teams.createTeam': 'Create team',
  'teams.creating': 'Creating…',
  'teams.createDesc':
    'Teams group users. Once created, grant the team access to the services its members should reach.',
  'teams.field.name': 'Name',
  'teams.field.slug': 'Slug',
  'teams.field.slugHelp':
    'Lowercase letters, numbers and hyphens. Auto-derived from the name until edited.',
  'teams.field.description': 'Description (optional)',
  'teams.emptyTitle': 'No teams yet',
  'teams.emptyDesc':
    "Create a team, add members, then grant it access to a service from that service's Access tab.",
  'teams.toast.created': 'Team "{{name}}" created',
  'teams.toast.createFailed': 'Failed to create team',
  'teams.toast.deleted': 'Team "{{name}}" deleted',
  'teams.toast.deleteFailed': 'Failed to delete team',

  'apiKeys.title': 'API keys',
  'apiKeys.description': 'Manage your API keys for programmatic access',
  'apiKeys.create': 'Create API key',
  'apiKeys.stat.total': 'Total keys',
  'apiKeys.stat.totalSub': 'API keys created',
  'apiKeys.stat.active': 'Active keys',
  'apiKeys.stat.activeSub': 'Currently active',
  'apiKeys.stat.expiring': 'Expiring soon',
  'apiKeys.stat.expiringSub': 'Within 30 days',
  'apiKeys.toast.deleted': 'API key deleted successfully',
  'apiKeys.toast.deleteFailed': 'Failed to delete API key',
  'apiKeys.toast.activated': 'API key activated',
  'apiKeys.toast.activateFailed': 'Failed to activate API key',
  'apiKeys.toast.deactivated': 'API key deactivated',
  'apiKeys.toast.deactivateFailed': 'Failed to deactivate API key',

  'audit.title': 'Audit logs',
  'audit.description':
    'Activity across the platform — authentication, service changes, settings, and more.',
  'audit.filtersAria': 'Audit log filters',
  'audit.col.expand': 'Expand',
  'audit.col.type': 'Type',
  'audit.col.operation': 'Operation',
  'audit.col.actor': 'Actor',
  'audit.col.origin': 'Origin',
  'audit.col.when': 'When',
  'audit.col.details': 'Details',
  'audit.filter.opType': 'Operation type',
  'audit.filter.opTitle': 'Filter by operation type',
  'audit.filter.opPlaceholder': 'Filter by type',
  'audit.filter.opSearch': 'Search types...',
  'audit.filter.opEmpty': 'No matching types.',
  'audit.filter.user': 'User',
  'audit.filter.userTitle': 'Filter by user',
  'audit.filter.userPlaceholder': 'Filter by user',
  'audit.filter.userSearch': 'Search users...',
  'audit.filter.userEmpty': 'No matching users.',
  'audit.chooseTimeRange': 'Choose time range',
  'audit.allTime': 'All time',
  'audit.allUsers': 'All users',
  'audit.emptyTitle': 'No audit logs in this selection',
  'audit.emptyNoMore': 'There are no more records on this page.',
  'audit.emptyWider': 'Choose a wider time range or reset the filters.',
  'audit.prevPage': 'Previous page',
  'audit.resetFilters': 'Reset filters',
  'audit.previous': 'Previous',
  'audit.next': 'Next',
  'audit.pageSummary.one': 'Page {{page}} · {{count}} result on this page',
  'audit.pageSummary.other': 'Page {{page}} · {{count}} results on this page',

  // Batch 1 UX: New service shell & source tabs
  'newService.title': 'New service',
  'newService.description':
    'Deploy your code or monitor an application hosted elsewhere.',
  'newService.tabsAria': 'Service setup',
  'newService.tab.code': 'Code repository',
  'newService.tab.templates': 'Templates',
  'newService.tab.imageOrStatic': 'Image & static',
  'newService.subtab.connectedRepos': 'Connected repos',
  'newService.subtab.publicGitUrl': 'Public Git URL',
  'newService.subtab.starterTemplates': 'App templates',
  'newService.subtab.curatedServices': 'Curated services',
  'newService.subtab.dockerImage': 'Docker image',
  'newService.subtab.dropFiles': 'Static files',
  'newService.monitorExternal': 'Monitor external app',
  'newService.gitUnavailable': 'Git connections unavailable',
  'newService.gitConnected': 'Connected',
  'newService.noGitConnected': 'No Git provider connected',
  'newService.manageGit': 'Manage',
  'newService.targetGroupLoadError':
    'The project this service should join could not be loaded. The service is still created; if adding it to the project fails, you can retry or add it later from the project page.',
  'newService.targetGroupNotice': 'The new service is added to',
  'newService.backToTemplates': 'Back to Templates',
  'newService.backToServices': 'Back to Services',
  'newService.backToGitUrl': 'Back to Git URL',
  'newService.backToNewService': 'Back to New service',
  'newService.curatedServicesTitle': 'Curated services',
  'newService.curatedServicesDesc':
    'Reviewed, version-pinned applications that integrate with Web.Casa-managed databases and storage.',
  'newService.noGitDesc':
    'Connect GitHub or GitLab to browse your repositories, or paste a public Git URL instead.',
  'newService.connectProvider': 'Connect provider',
  'newService.useGitUrl': 'Use a Git URL',
  'newService.publicRepoUrl': 'Public repository URL',
  'newService.supported': 'supported',
  'newService.validatingRepo': 'Validating repository...',
  'newService.continueWithUrl': 'Continue with URL',

  // Batch 1 UX: Project deletion preview
  'projectDelete.previewLoading': 'Loading deletion impact summary…',
  'projectDelete.previewError':
    'Deletion impact preview is temporarily unavailable. You can retry or review settings before deleting.',
  'projectDelete.snapshotNote':
    'Point-in-time snapshot; the server re-checks all blocking conditions when confirming deletion.',
  'projectDelete.willDelete': 'Will be permanently deleted',
  'projectDelete.environments': 'Active environments',
  'projectDelete.activeContainers': 'Active containers',
  'projectDelete.willUnlink': 'Will be unlinked (not deleted)',
  'projectDelete.customDomains': 'Custom domains',
  'projectDelete.linkedServices': 'Linked databases / services',
  'projectDelete.targetSshServers': 'Configured SSH target servers',
  'projectDelete.redactedNames':
    '{{count}} item(s) — names hidden because your role lacks read permission for this resource.',
  'projectDelete.truncatedMore': 'Showing first 50 items.',
  'projectDelete.blockedTitle': 'Deletion is currently blocked',
  'projectDelete.deliveryBindings': 'Active CDN delivery bindings',
  'projectDelete.blockedHint':
    'Remove the blocking CDN delivery bindings first, then retry deletion.',

  // Batch 1 UX: SSH draft connection test, deletion preview & TCP ports
  'ssh.testConnection': 'Test connection',
  'ssh.testingConnection': 'Testing connection…',
  'ssh.testSuccessTitle': 'Connection verified',
  'ssh.testSuccessHint':
    'Host key matched and SSH authentication succeeded. Click Save to persist this server.',
  'ssh.testFailedTitle': 'Connection test failed',
  'ssh.testRequiresHostKey':
    'Fetch and verify the host key fingerprint via a trusted out-of-band channel before testing.',
  'ssh.testDockerDetected': 'Docker {{version}}',
  'ssh.testDockerUnavailable': 'Docker not detected or unreachable',
  'ssh.portsSectionTitle': 'Listening TCP ports ({{count}})',
  'ssh.portsTruncatedBadge': 'Truncated at 64',
  'ssh.portsUnavailable':
    'TCP listening ports unavailable (ss/netstat missing or insufficient permissions).',
  'ssh.portsEmpty': 'No listening TCP ports reported.',
  'ssh.kexLabel': 'SSH KEX (last inspection): ',
  'ssh.kexPending': 'Pending inspection',
  'ssh.kexHybrid': 'Hybrid PQC KEX',
  'ssh.kexClassical': 'Classical KEX',
  'ssh.deletePreviewLoading': 'Checking bound workloads and references…',
  'ssh.deletePreviewError':
    'Could not load deletion impact preview. Server-side validation still runs on delete.',
  'ssh.deletePreviewSnapshot':
    'Point-in-time snapshot; deletion re-verifies all references inside a transaction.',
  'ssh.deleteBlockedTitle': 'Cannot remove server while in use',
  'ssh.deleteActiveContainers': 'Active containers',
  'ssh.deleteComposePlacements': 'Active Compose stacks',
  'ssh.deleteBoundProjects': 'Bound projects',
  'ssh.deleteBoundEnvironments': 'Bound environments',
  'ssh.deletePendingApprovals': 'Pending remote approvals',
  'ssh.deleteSafeHint':
    'No active containers, project bindings, or Compose stacks reference this server.',
  'ssh.nodesOnboardingTitle':
    'No local Docker or worker nodes? Use Agentless SSH',
  'ssh.nodesOnboardingDesc':
    'Connect any Linux server directly over SSH with pinned host keys — no worker agent installation required.',
  'ssh.nodesOnboardingCta': 'Manage SSH servers',

  // Batch 1 UX: AddDomain wizard & DNS guidance
  'addDomain.title': 'Add domain',
  'addDomain.step.domain': 'Domain',
  'addDomain.step.challenge': 'HTTPS',
  'addDomain.step.confirm': 'Confirm',
  'addDomain.field.domainLabel': 'Domain name',
  'addDomain.field.domainDesc':
    'Enter your custom domain (e.g., example.com, app.example.com, or *.example.com for wildcard)',
  'addDomain.alert.tunnelCovered':
    'It is under {{domain}}, which tunnel {{name}} carries: it can go through the tunnel with no DNS records or certificate to set up.',
  'addDomain.alert.dnsRequired':
    'You will need to point your domain DNS records to your server after creation. Detailed instructions follow in the next steps.',
  'addDomain.challenge.label': 'How it gets HTTPS',
  'addDomain.challenge.tunnelDesc':
    "A tunnel covers this domain, so its provider can serve HTTPS with no certificate here. Or issue one from Let's Encrypt.",
  'addDomain.challenge.wildcardDesc':
    'Wildcard domains require DNS-01 challenge',
  'addDomain.challenge.defaultDesc':
    "Choose how you want to verify domain ownership for Let's Encrypt",
  'addDomain.challenge.recommended': '(Recommended)',
  'addDomain.challenge.http01Title': 'HTTP-01 Challenge',
  'addDomain.challenge.http01Desc':
    'Validates domain ownership by serving a file over HTTP. Requires port 80 to be accessible. Best for single domains and simpler setup.',
  'addDomain.challenge.http01Bullet1': 'Simple setup - just point DNS',
  'addDomain.challenge.http01Bullet2': 'Automatic validation',
  'addDomain.challenge.http01Bullet3': 'No additional DNS configuration',
  'addDomain.challenge.dns01Title': 'DNS-01 Challenge',
  'addDomain.challenge.dns01Desc':
    'Validates domain ownership via DNS TXT records. Required for wildcard certificates and when port 80 is not accessible.',
  'addDomain.challenge.dns01Bullet1':
    'Supports wildcard certificates (*.example.com)',
  'addDomain.challenge.dns01Bullet2': 'Works without HTTP access',
  'addDomain.dns01.checking':
    'Checking whether a DNS provider can write the TXT record…',
  'addDomain.dns01.checkFailed':
    'Could not check whether a DNS provider can write the TXT record',
  'addDomain.dns01.managedBy':
    'Web.Casa can write the TXT record through {{provider}}',
  'addDomain.dns01.ambiguous':
    'Multiple DNS providers manage this zone ({{providers}}). Resolve the duplicate zone or add the TXT record manually.',
  'addDomain.dns01.manual': 'You add one TXT record by hand',
  'addDomain.dns01.connectProvider': 'Connect a DNS provider',
  'addDomain.confirm.reviewTitle': 'Review your configuration',
  'addDomain.confirm.domain': 'Domain:',
  'addDomain.confirm.challengeType': 'Challenge type:',
  'addDomain.confirm.http01Auto': 'HTTP-01 (Automatic)',
  'addDomain.confirm.dns01Through': 'DNS-01 (through {{provider}})',
  'addDomain.confirm.dns01Manual': 'DNS-01 (Manual)',
  'addDomain.confirm.dnsPreviewTitle': 'DNS record guidance',
  'addDomain.confirm.recordType': 'Type',
  'addDomain.confirm.recordName': 'Name',
  'addDomain.confirm.recordValue': 'Target / Value',
  'addDomain.confirm.http01Target':
    "Your server's public IP (A record) or ingress hostname (CNAME for subdomains)",
  'addDomain.confirm.http01ProxyNote':
    'Port 80 must reach this server directly. External proxies/CDNs that intercept HTTP may prevent HTTP-01 validation.',
  'addDomain.confirm.dns01ValuePending':
    'Generated after creating the certificate order on the next page',
  'addDomain.confirm.dns01AutoHint':
    'Once created, select {{provider}} on the domain page to publish this TXT record automatically.',
  'addDomain.confirm.dns01ManualHint':
    'After creation, open the domain page to copy the generated TXT value and add it at your DNS provider.',
  'addDomain.confirm.submitCreate': 'Create domain & start provisioning',
  'addDomain.confirm.submitCreating': 'Creating domain...',
  'addDomain.confirm.submitAdd': 'Add domain',
  'addDomain.confirm.submitAdding': 'Adding…',
  'addDomain.action.next': 'Next',
  'addDomain.action.back': 'Back',

  // Batch 1 UX: EmptyStateStorage
  'storageEmpty.title': 'Create a database',
  'storageEmpty.description':
    "Pick a provider to spin up a managed database or store you can connect to your team's services.",
  'storageEmpty.loadError':
    'Failed to load available providers. Please try again later.',

  // Batch 1 UX: AiOnboarding
  'aiOnboarding.title': 'Connect an agent',
  'aiOnboarding.status.connected': 'Connected',
  'aiOnboarding.status.waiting': 'Waiting for first request',
  'aiOnboarding.status.unknown': 'Status unknown',
  'aiOnboarding.status.unusable': 'Key cannot connect',
  'aiOnboarding.status.missing': 'Not connected',
  'aiOnboarding.waitingWithRemove':
    'Updates on the agent’s first request. Connected with another credential? Remove the unused key.',
  'aiOnboarding.waiting': 'Updates on the agent’s first request.',
  'aiOnboarding.removePendingKey': 'Remove pending key',
  'aiOnboarding.checkFailedTitle': 'Could not check the connection',
  'aiOnboarding.checkFailedFallback':
    'The status request failed. Retry, or check the key in Settings → API keys.',
  'aiOnboarding.stepsAria': 'Steps to connect an agent',
  'aiOnboarding.step1.title': 'Create an admin key',
  'aiOnboarding.step1.caption':
    'This key can change everything on this server. Keep it only in your agent’s credential store, and revoke it when you stop using it.',
  'aiOnboarding.step1.manageKey': 'Manage key',
  'aiOnboarding.step1.createKey': 'Create admin key',
  'aiOnboarding.step1.copyNow': 'Copy this key now. It is shown once.',
  'aiOnboarding.step2.title': 'Add Web.Casa to your agent',
  'aiOnboarding.step2.caption':
    'Run both in the repository where you use your agent. Paste the key when the second one asks.',
  'aiOnboarding.step2.installSkill': 'Install the Web.Casa skill',
  'aiOnboarding.step2.connectCli': 'Save this server as a CLI context',
  'aiOnboarding.step2.shellNote':
    'Works in bash and zsh. The key is read without echo and cleared from the shell after login.',
  'aiOnboarding.step3.title': 'Check the connection',
  'aiOnboarding.step3.caption': 'Neither command changes anything.',
  'aiOnboarding.step3.verifyIdentity': 'Verify identity and context',
  'aiOnboarding.step3.verifyProjects': 'Verify service access',
  'aiOnboarding.prompts.title': 'Prompts to try',
  'aiOnboarding.prompts.moreSkills': 'More skills',
  'aiOnboarding.prompts.copyAria': 'Copy {{title}} prompt',
  'aiOnboarding.prompt1.title': 'Verify access',
  'aiOnboarding.prompt1.body':
    'Use the Web.Casa skill to verify my connection and list the services (Web.Casa services) on this instance. Do not make any changes.',
  'aiOnboarding.prompt2.title': 'Create a service',
  'aiOnboarding.prompt2.body':
    'Use the Web.Casa skill to create a manual project (a single deployable service) named api-playground. Explain the target and ask for confirmation before creating it, then verify it appears in the service list.',
  'aiOnboarding.prompt3.title': 'Create PostgreSQL',
  'aiOnboarding.prompt3.body':
    'Use the Web.Casa skill to create a PostgreSQL service named app-db. Explain the target and ask for confirmation before creating it, then verify the service is running.',
  'aiOnboarding.breadcrumbConnect': 'Connect',
  'aiOnboarding.copyCommandAria': 'Copy {{label}}',
  'aiOnboarding.step1.regionAria': 'Admin key, scrollable',
  'aiOnboarding.step1.copyKeyAria': 'Copy admin key',
  'aiOnboarding.toast.createFailed': 'Failed to create the AI harness key',
  'aiOnboarding.toast.keyCreated': 'Admin key created',
  'aiOnboarding.toast.removeFailed':
    'Failed to remove the pending AI harness key',
  'aiOnboarding.toast.markFailed': 'Could not mark the harness step as done',
  'aiOnboarding.toast.pendingRemoved': 'Pending key removed',
  'aiOnboarding.removeDialog.resourceType': 'API key',
  'aiOnboarding.removeDialog.verb': 'Remove',
  'aiOnboarding.removeDialog.consequences':
    'The unused admin key stops working and this setup step is marked done. An agent already connected with another credential keeps working. The removal is recorded in the audit log.',
  'aiOnboarding.doneSrOnly': ', done',

  // Batch 2 UX: Action Center (2A)
  'actionCenter.title': 'Action center',
  'actionCenter.description':
    'Pending approvals, active alerts, recent failed deployments, and certificate issues visible to your account.',
  'actionCenter.openAria': 'Open action center',
  'actionCenter.openCountAria': 'Open action center ({{count}} items)',
  'actionCenter.openErrorAria': 'Open action center (failed to load)',
  'actionCenter.refresh': 'Refresh',
  'actionCenter.loading': 'Loading action items...',
  'actionCenter.loadErrorTitle': 'Could not load action items',
  'actionCenter.loadErrorFallback':
    'The server did not return action items. Retry to check again.',
  'actionCenter.retry': 'Retry',
  'actionCenter.emptyTitle': 'All clear',
  'actionCenter.emptyDescription':
    'No pending approvals, active alerts, recent failed deployments, or certificate issues right now.',
  'actionCenter.partialEmptyTitle': 'Scan limit reached',
  'actionCenter.partialEmptyDescription':
    'No visible items matched within the bounded scan window; additional items may exist in older records.',
  'actionCenter.cappedNotice':
    'Showing up to 20 items per category; additional items may exist.',
  'actionCenter.filter.all': 'All ({{count}})',
  'actionCenter.filter.critical': 'Critical ({{count}})',
  'actionCenter.filter.warning': 'Warning ({{count}})',
  'actionCenter.severity.critical': 'Critical',
  'actionCenter.severity.warning': 'Warning',
  'actionCenter.severity.info': 'Info',
  'actionCenter.kind.ssh_approval': 'SSH approval',
  'actionCenter.kind.system_alarm': 'System alarm',
  'actionCenter.kind.project_alarm': 'Project alarm',
  'actionCenter.kind.failed_deployment': 'Failed deployment',
  'actionCenter.kind.certificate_issue': 'Certificate',

  // Batch 2 UX: Rollback Restore Plan (2B)
  'restorePlan.title': 'Confirm rollback',
  'restorePlan.description':
    'Review how deployment #{{id}} will be restored before starting the rollback.',
  'restorePlan.loading': 'Checking restore plan...',
  'restorePlan.loadErrorTitle': 'Could not check restore plan',
  'restorePlan.loadErrorFallback':
    'Unable to inspect rollback availability right now. Retry before confirming.',
  'restorePlan.retry': 'Retry',
  'restorePlan.field.strategy': 'Restore strategy',
  'restorePlan.field.availability': 'Artifact availability',
  'restorePlan.field.target': 'Deploy target',
  'restorePlan.field.image': 'Image',
  'restorePlan.field.commit': 'Commit',
  'restorePlan.strategy.reuse_image': 'Reuse built image',
  'restorePlan.strategy.reuse_static': 'Reuse static bundle',
  'restorePlan.strategy.git_rebuild': 'Rebuild from Git',
  'restorePlan.strategy.unavailable': 'Cannot restore',
  'restorePlan.availability.verified': 'Verified locally',
  'restorePlan.availability.metadata_only': 'Metadata only (remote target)',
  'restorePlan.availability.unknown': 'Cannot verify live',
  'restorePlan.availability.unavailable': 'Unavailable',
  'restorePlan.target.local': 'Local host',
  'restorePlan.target.worker': 'Worker node',
  'restorePlan.target.ssh': 'SSH server',
  'restorePlan.notice.verified':
    'Artifact is verified locally and ready to reuse without rebuilding.',
  'restorePlan.notice.rebuild':
    'The previous image is no longer present locally; rolling back will rebuild from Git and may take longer.',
  'restorePlan.notice.rebuildBranch':
    'No pinned commit SHA is recorded; rolling back will rebuild from the current branch HEAD, which may differ from the original deployment.',
  'restorePlan.notice.remoteHonesty':
    'The control plane tracks this artifact in metadata only and cannot verify the remote target in real time before rollback.',
  'restorePlan.notice.unavailableFallback':
    'This deployment cannot be rolled back because neither its artifact nor a rebuildable Git commit is available.',
  'restorePlan.cancel': 'Cancel',
  'restorePlan.confirm': 'Confirm rollback',
  'restorePlan.confirming': 'Starting rollback...',

  // Batch 2 UX: Stable Version Pinning (2C)
  'deploymentPin.badge': 'Pinned',
  'deploymentPin.badgeTitle':
    'Pinned against scheduled control-plane image cleanup',
  'deploymentPin.pinAction': 'Pin release',
  'deploymentPin.unpinAction': 'Unpin release',
  'deploymentPin.pinning': 'Pinning...',
  'deploymentPin.unpinning': 'Unpinning...',
  'deploymentPin.pinnedSuccess':
    'Deployment #{{id}} pinned ({{projectCount}}/{{projectLimit}} in project).',
  'deploymentPin.unpinnedSuccess':
    'Deployment #{{id}} unpinned ({{projectCount}}/{{projectLimit}} in project).',
  'deploymentPin.quotaHint':
    'Protected from scheduled control-plane GC (up to {{projectLimit}} per project, {{instanceLimit}} instance-wide).',
  'deploymentPin.retentionNote':
    'Pinning protects this deployment image from scheduled control-plane cleanup. Independent worker nodes and remote SSH hosts still rely on their own disk retention and registry availability.',
  'deploymentPin.errorFallback': 'Failed to update deployment pin status',

  // Batch 3 UX: Deploy Target Selector (3A)
  'deployTarget.title': 'Deploy target',
  'deployTarget.description':
    'Choose whether this service deploys to the default platform cluster or an agentless remote SSH server (instance admin only).',
  'deployTarget.defaultLabel': 'Platform default (local / worker nodes)',
  'deployTarget.defaultHint':
    'Uses the control plane or scheduled cluster worker nodes.',
  'deployTarget.sshLabel': 'Remote SSH server',
  'deployTarget.sshSelectPlaceholder': 'Select a verified SSH server...',
  'deployTarget.sshSearchPlaceholder': 'Search by name, host, or tag...',
  'deployTarget.sshServerCount': '{{count}} servers total',
  'deployTarget.sshFilteredCount': 'Showing {{shown}} of {{total}} servers',
  'deployTarget.sshFilteredCountTruncated':
    'Showing {{shown}} of {{loaded}} loaded ({{total}} total)',
  'deployTarget.sshSelectedGroupLabel': 'Current selection (outside filter)',
  'deployTarget.sshSelectedBadge': 'Selected',
  'deployTarget.sshClearSearch': 'Clear search',
  'deployTarget.sshTruncatedNote':
    'Showing the first {{shown}} of {{total}} servers.',
  'deployTarget.sshNoSearchMatches': 'No matching servers',
  'deployTarget.sshUnverifiedBadge': 'Host key unverified',
  'deployTarget.sshMismatchBadge': 'Host key mismatch',
  'deployTarget.sshEmptyTitle': 'No SSH servers configured yet',
  'deployTarget.sshEmptyDescription':
    'Add and verify a remote Docker host over SSH to deploy services directly without installing an agent.',
  'deployTarget.sshEmptyAction': 'Configure SSH servers',
  'deployTarget.sshLoadError':
    'Could not load SSH servers. Retry or keep the platform default target.',
  'deployTarget.sshLoading': 'Loading SSH servers...',
  'deployTarget.sshNoneVerifiedHint':
    'All configured SSH servers have unverified or mismatched host keys. Verify a server before deploying.',
  'deployTarget.retry': 'Retry',
  'deployTarget.sshMutexNote':
    'Binding an SSH server bypasses cluster node/label placement rules.',
  'deployTarget.sshUnsupportedPreset':
    'Static sites and Docker Compose projects use their dedicated deployment workflow and cannot target a remote SSH container host.',

  // Batch 3 UX: Repository webcasa.json Advisory Suggestions (3B)
  'webcasaConfig.title': 'Repository configuration suggestion',
  'webcasaConfig.sourceLabel': 'Detected {{path}}',
  'webcasaConfig.commitLabel': 'Commit {{sha}}',
  'webcasaConfig.unpinnedBranch': 'Branch HEAD (commit SHA unavailable)',
  'webcasaConfig.reviewNotice':
    'Nothing is saved automatically. Review the suggested values below and explicitly apply them to the form if you trust this commit.',
  'webcasaConfig.appliedBadge': 'Applied to form',
  'webcasaConfig.appliedFieldsSummary': 'Applied to form: {{fields}}.',
  'webcasaConfig.appliedInformationalNote':
    'Reference-only fields (start command, healthcheck path) are not written here; configure them in environment settings after creation.',
  'webcasaConfig.appliedRequiredEnvNote':
    'Required environment variable keys were added empty—enter their values before deploying.',
  'webcasaConfig.referenceOnlyBadge': 'Reference only',
  'webcasaConfig.applyAction': 'Apply suggested settings',
  'webcasaConfig.dismissAction': 'Dismiss',
  'webcasaConfig.invalidTitle': 'webcasa.json has validation errors',
  'webcasaConfig.invalidHint':
    'Fix these issues locally and check offline with `webcasa config validate`.',
  'webcasaConfig.conflictTitle':
    'Coexisting build configuration files detected',
  'webcasaConfig.conflictDescription':
    'Also found in repository root: {{files}}. Precedence: saved UI values > confirmed webcasa.json > repository build files > auto-detection.',
  'webcasaConfig.field.preset': 'Preset',
  'webcasaConfig.field.installCommand': 'Install command',
  'webcasaConfig.field.buildCommand': 'Build command',
  'webcasaConfig.field.startCommand': 'Start command',
  'webcasaConfig.field.outputDirectory': 'Output directory',
  'webcasaConfig.field.port': 'Port',
  'webcasaConfig.field.healthcheckPath': 'Healthcheck path',
  'webcasaConfig.field.env': 'Declared env variables (keys only)',
  'webcasaConfig.envRequired': 'Required',

  // SshServersPage - Advanced Compose & port binding
  'ssh.composeAdvanced.summary': 'Advanced Compose & port binding (optional)',
  'ssh.composeAdvanced.publishedBindIpLabel': 'Private / VPN published bind IP',
  'ssh.composeAdvanced.publishedBindIpHint':
    "Optional RFC 1918 / Tailscale (100.64.0.0/10) / IPv6 ULA interface used when publishing Compose ports and routing proxy traffic. Defaults to the SSH host's private IP.",
  'ssh.composeAdvanced.rootDirLabel': 'Remote Compose root directory',
  'ssh.composeAdvanced.rootDirHint':
    'Leave empty to auto-select /opt/webcasa-managed/compose (for root) or $HOME/.local/share/webcasa-managed/compose (for non-root SSH users).',
  'ssh.composeAdvanced.allowPublicPortBindLabel':
    'Allow publishing Compose ports on a public-only SSH host (opt-in). Only enable this if your host firewall restricts ephemeral ports to the Web.Casa control plane.',

  // SSH Approval history, readable summaries & result dialog
  'ssh.approvalsTitle': 'Remote Action Approvals ({{count}})',
  'ssh.approvalsPendingBadge': '{{count}} pending',
  'ssh.approvalsEmptyFilter': 'No remote SSH approvals match this status filter.',
  'ssh.approvalsPageIndicator': 'Page {{page}} of {{total}}',
  'ssh.approvalsPrevPage': 'Previous',
  'ssh.approvalsNextPage': 'Next',
  'ssh.approval.filter.all': 'All',
  'ssh.approval.filter.pending': 'Pending',
  'ssh.approval.filter.approved': 'Approved',
  'ssh.approval.filter.executed': 'Executed',
  'ssh.approval.filter.failed': 'Failed',
  'ssh.approval.filter.rejected': 'Rejected',
  'ssh.approval.filter.expired': 'Expired',
  'ssh.approval.status.pending': 'Pending',
  'ssh.approval.status.approved': 'Approved (executing)',
  'ssh.approval.status.executed': 'Executed',
  'ssh.approval.status.failed': 'Failed',
  'ssh.approval.status.rejected': 'Rejected',
  'ssh.approval.status.expired': 'Expired',
  'ssh.approval.serverFallback': 'Server #{{id}}',
  'ssh.approval.summaryComposeUp': 'Start Compose stack on {{server}} ({{target}})',
  'ssh.approval.summaryComposeUpWithServices':
    'Start Compose stack on {{server}} ({{target}}: {{services}})',
  'ssh.approval.summaryComposeDown': 'Stop Compose stack on {{server}} ({{target}})',
  'ssh.approval.summaryComposePull': 'Pull Compose images on {{server}} ({{target}})',
  'ssh.approval.summaryContainerRestart':
    'Restart container {{container}} on {{server}}',
  'ssh.approval.summaryContainerLogs':
    'View logs for container {{container}} on {{server}}',
  'ssh.approval.summaryContainerLogsTail':
    'View logs for container {{container}} on {{server}} (last {{tail}} lines)',
  'ssh.approval.summaryGeneric': 'Run {{action}} on {{server}}',
  'ssh.approval.rawPayloadToggle': 'View raw payload JSON',
  'ssh.approval.missingSummaryWarning':
    'Verifiable target summary is missing; direct approval is disabled.',
  'ssh.approval.viewResult': 'View result',
  'ssh.approval.resultDialogTitle': 'Remote Action Result',
  'ssh.approval.resultDialogDesc':
    'Execution outcome and captured output for approval {{id}}.',
  'ssh.approval.exitCode': 'Exit code: {{code}}',
  'ssh.approval.truncatedNotice':
    'Output was truncated because it exceeded the maximum capture limit.',
  'ssh.approval.errorLabel': 'Execution error',
  'ssh.approval.stdoutLabel': 'Standard output (stdout)',
  'ssh.approval.containerLogsLabel':
    'Container log output (visible for this approval only — copy if needed)',
  'ssh.approval.stderrLabel': 'Standard error (stderr)',
  'ssh.approval.outputEmpty': 'No output was captured.',
  'ssh.approval.copyOutput': 'Copy',
  'ssh.approval.copied': 'Copied',
  'ssh.approval.toastCopied': 'Copied output to clipboard.',
  'ssh.approval.toastCopyFailed': 'Failed to copy output to clipboard.',
  'ssh.approval.toastExecuted': 'Approved and executed remote action.',
  'ssh.approval.toastFailedWithCode':
    'Remote action failed (exit code {{code}}): {{reason}}',
  'ssh.approval.toastFailed': 'Remote action failed: {{reason}}',
  'ssh.approval.toastRejected': 'Rejected remote action.',
  'ssh.status.online': 'Online',
  'ssh.status.offline': 'Offline',
  'ssh.status.unknown': 'Pending inspection',
  'ssh.status.pending_verification': 'Host key unverified',
  'ssh.status.auth_failed': 'Authentication failed',
  'ssh.status.host_key_mismatch': 'Host key mismatch',
  'ssh.approval.noResultRecorded': 'No command output was recorded for this approval.',
  'ssh.approval.defaultFailureReason': 'Command exited with an error.',
} as const
