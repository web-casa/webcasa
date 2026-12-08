// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const en = {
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
  'language.description': 'Choose the display language for the Web.Casa console.',

  // Theme
  'theme.label': 'Theme',
  'theme.light': 'Light',
  'theme.dark': 'Dark',
  'theme.system': 'System',

  // Shell & Sidebar navigation
  'nav.findPlaceholder': 'Find…',
  'nav.findTooltip': 'Find (⌘K)',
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
  'auth.controlPlane': 'Control Plane',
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
  'auth.continueWithCloud': 'Continue with Web.Casa Cloud',
  'auth.passwordRequired': 'Password is required',
  'auth.passwordLoginDisabled':
    'Password sign-in is disabled. Use an SSO provider above.',
  'auth.ssoFailed': 'SSO sign-in failed',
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
  'auth.checkEmailTitle': 'Check your email',
  'auth.backToLogin': 'Back to login',
  'auth.resetTitle': 'Set a new password',
  'auth.resetDescription':
    "Choose a strong password you haven't used before.",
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
  'setup.subtitle':
    'Finish setting up your Web.Casa instance step by step.',
  'setup.upNext': 'Up next',
  'setup.done': 'Done',
  'setup.leftForLater': 'Left for later: {{reason}}',
  'setup.recommendations': 'Recommendations',
  'setup.rec.aiTitle': 'Enable built-in AI',
  'setup.rec.aiBody':
    'Separately connect a model provider for Web.Casa chat, autofix, and AI summaries.',
  'setup.rec.aiCta': 'Choose provider',
  'setup.rec.backupsTitle': 'Protect your databases',
  'setup.rec.backupsBody':
    'You have managed databases but no backup schedule — one failure could mean data loss.',
  'setup.rec.backupsCta': 'Schedule backups',

  // Projects list & cards
  'projects.title': 'Projects',
  'projects.subtitle': 'Deploy and manage your applications and services.',
  'projects.newProject': 'New Project',
  'projects.searchPlaceholder': 'Search projects…',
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
  'alarms.subtitle':
    'Review and triage active alarms across your services.',
  'settings.overviewTitle': 'Settings',
  'settings.overviewSubtitle':
    'Configure instance security, access control, networking, and integrations.',
  'account.title': 'Account',
  'account.subtitle': 'Manage your profile, security, and console preferences.',
  'account.preferencesTitle': 'Console preferences',
  'account.preferencesDesc':
    'Display language and interface settings stored in this browser.',
} as const

export type TranslationKey = keyof typeof en
export type TranslationDictionary = Record<TranslationKey, string>
