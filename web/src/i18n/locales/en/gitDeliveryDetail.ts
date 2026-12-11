// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enGitDeliveryDetail = {
  // GitProviderDetail
  'gitProviderDetail.breadcrumbParent': 'Git providers',
  'gitProviderDetail.pageTitle': 'Git Provider',
  'gitProviderDetail.pageTitleWithName': '{{name}} - Git Provider',
  'gitProviderDetail.resourceName': 'Git provider',
  'gitProviderDetail.unknownError': 'Unknown error',
  'gitProviderDetail.notFound.title': 'Git provider not found',
  'gitProviderDetail.notFound.description':
    "The git provider you're looking for doesn't exist or was deleted.",
  'gitProviderDetail.status.active': 'Active',
  'gitProviderDetail.status.inactive': 'Inactive',
  'gitProviderDetail.badge.default': 'Default',
  'gitProviderDetail.fact.type': 'Type',
  'gitProviderDetail.fact.authMethod': 'Auth method',
  'gitProviderDetail.fact.baseUrl': 'Base URL',
  'gitProviderDetail.fact.created': 'Created',
  'gitProviderDetail.fact.updated': 'Updated',
  'gitProviderDetail.action.installGithubApp': 'Install GitHub App',
  'gitProviderDetail.action.authorize': 'Authorize',
  'gitProviderDetail.action.menuSr': 'Provider actions',
  'gitProviderDetail.action.editCredentials': 'Edit credentials',
  'gitProviderDetail.action.deleteProvider': 'Delete provider',
  'gitProviderDetail.reauthorize.completing': 'Completing reauthorization…',
  'gitProviderDetail.reauthorize.success':
    'Connection reauthorized. Projects, repositories and webhooks remain linked.',
  'gitProviderDetail.reauthorize.tryAgain': 'Try Reauthorize again.',
  'gitProviderDetail.reauthorize.failed': 'Reauthorization failed: {{detail}}',
  'gitProviderDetail.sync.errorTitle': 'Failed to sync repositories',
  'gitProviderDetail.sync.started': 'Repository sync started',
  'gitProviderDetail.sync.startFailed':
    'Failed to start repository sync: {{detail}}',
  'gitProviderDetail.delete.success': 'Git provider deleted successfully',
  'gitProviderDetail.delete.failed': 'Failed to delete provider: {{detail}}',
  'gitProviderDetail.delete.resourceType': 'git provider',
  'gitProviderDetail.delete.consequences':
    'Its {{count}} connection(s) and their synced repositories are deleted with it. Services still deployed from this provider block the delete — the error names them.',
  'gitProviderDetail.authorize.opening': 'Opening authorization page...',
  'gitProviderDetail.authorize.failed':
    'Failed to start authorization: {{detail}}',
  'gitProviderDetail.githubApp.baseUrlMissing': 'Base URL is not set',
  'gitProviderDetail.githubApp.openingInstall':
    'Opening GitHub App installation in new tab',
  'gitProviderDetail.githubApp.createdTitle':
    'GitHub App created successfully!',
  'gitProviderDetail.githubApp.createdDescription':
    'You can now install it to connect your repositories.',
  'gitProviderDetail.githubAppSetup.title': 'GitHub App setup',
  'gitProviderDetail.githubAppSetup.description':
    'This provider uses GitHub App authentication for enhanced security and features.',
  'gitProviderDetail.githubAppSetup.installRequiredTitle':
    'Installation required',
  'gitProviderDetail.githubAppSetup.installRequiredBody':
    'To use this GitHub provider, you need to install the GitHub App in your GitHub account or organization.',
  'gitProviderDetail.patNotice.title': 'Personal access token',
  'gitProviderDetail.patNotice.body':
    'This provider uses a Personal Access Token for authentication. Tokens are stored securely and encrypted. For enhanced security and automatic deployments, consider using GitHub App authentication instead.',
  'gitProviderDetail.connections.title': 'Connections',
  'gitProviderDetail.connections.loading': 'Loading connections...',
  'gitProviderDetail.connections.emptyTitle': 'No connections found',
  'gitProviderDetail.connections.emptyDescription':
    'There are no Git connections associated with this provider yet.',

  // CredentialsEditorDialog
  'gitCredentialsEditor.title': 'Edit credentials',
  'gitCredentialsEditor.description':
    'Replace any field below. Fields left blank keep their current value. Stored secrets are never displayed.',
  'gitCredentialsEditor.reauthorizeNotice':
    'After updating credentials, existing connections may need to be re-authorized for the new values to take effect.',
  'gitCredentialsEditor.toast.updated': 'Credentials updated',
  'gitCredentialsEditor.toast.updateFailed': 'Failed to update credentials',
  'gitCredentialsEditor.toast.noChanges': 'No changes to save',
  'gitCredentialsEditor.error.checkValues': 'Check the values and try again.',
  'gitCredentialsEditor.error.notSaved':
    'Credentials were not saved: {{detail}}',
  'gitCredentialsEditor.error.pairedRequired':
    'Required: the {{partner}} is replaced together with the {{field}}.',
  'gitCredentialsEditor.saving': 'Saving…',
  'gitCredentialsEditor.save': 'Save Credentials',
  'gitCredentialsEditor.placeholder.keepCurrent':
    'Leave blank to keep current value',
  'gitCredentialsEditor.placeholder.gitlabAppDetails':
    'From your GitLab application details',
  'gitCredentialsEditor.placeholder.gitlabAppDetailsShort':
    'From GitLab application details',
  'gitCredentialsEditor.field.appId': 'App ID',
  'gitCredentialsEditor.field.clientId': 'Client ID',
  'gitCredentialsEditor.field.clientSecret': 'Client secret',
  'gitCredentialsEditor.field.privateKeyPem': 'Private Key (PEM)',
  'gitCredentialsEditor.field.webhookSecret': 'Webhook secret',
  'gitCredentialsEditor.field.gitlabApplicationIdClientId':
    'Application ID (Client ID)',
  'gitCredentialsEditor.field.gitlabClientSecret': 'Secret (Client Secret)',
  'gitCredentialsEditor.field.applicationId': 'Application ID',
  'gitCredentialsEditor.field.secret': 'Secret',
  'gitCredentialsEditor.field.personalAccessToken': 'Personal access token',
  'gitCredentialsEditor.field.username': 'Username',
  'gitCredentialsEditor.field.appPassword': 'App password',
  'gitCredentialsEditor.field.passwordOrToken': 'Password or token',
  'gitCredentialsEditor.field.privateKey': 'Private key',
  'gitCredentialsEditor.field.publicKey': 'Public key',
  'gitCredentialsEditor.help.githubAppId':
    'Integer App ID from your GitHub App settings.',
  'gitCredentialsEditor.help.privateKeyPem':
    'Paste the full PEM including BEGIN/END lines.',
  'gitCredentialsEditor.help.githubPat': 'GitHub PAT with `repo` scope.',
  'gitCredentialsEditor.help.gitlabPat':
    'GitLab PAT with `api`, `read_repository`, and `write_repository` scopes.',
  'gitCredentialsEditor.help.sshPrivateKey':
    'Paste the full key including BEGIN/END lines. Replace it together with the public key.',

  // GitConnectionDetail & git-connection helpers
  'gitConnectionDetail.provider.generic': 'Other Git Provider',
  'gitConnectionDetail.authMethod.token': 'Personal Access Token',
  'gitConnectionDetail.sort.pushed': 'Recently pushed',
  'gitConnectionDetail.sort.updated': 'Recently updated',
  'gitConnectionDetail.sort.name': 'Name (A–Z)',
  'gitConnectionDetail.sort.created': 'Newest',
  'gitConnectionDetail.breadcrumbParent': 'Git providers',
  'gitConnectionDetail.pageTitle': 'Git Connection',
  'gitConnectionDetail.pageTitleWithNames':
    '{{account}} - {{provider}} - Git Connection',
  'gitConnectionDetail.resource.connection': 'Git connection',
  'gitConnectionDetail.resource.provider': 'Git provider',
  'gitConnectionDetail.notFound.title': 'Git connection not found',
  'gitConnectionDetail.notFound.description':
    "This connection doesn't exist under this provider, or was deleted.",
  'gitConnectionDetail.status.inactive': 'Inactive',
  'gitConnectionDetail.status.tokenExpired': 'Token expired',
  'gitConnectionDetail.status.unhealthy': 'Unhealthy',
  'gitConnectionDetail.status.syncing': 'Syncing',
  'gitConnectionDetail.status.active': 'Active',
  'gitConnectionDetail.fact.provider': 'Provider',
  'gitConnectionDetail.fact.accountType': 'Account type',
  'gitConnectionDetail.fact.health': 'Health',
  'gitConnectionDetail.fact.lastSynced': 'Last synced',
  'gitConnectionDetail.fact.repositories': 'Repositories',
  'gitConnectionDetail.fact.matchingCount': '{{count}} matching',
  'gitConnectionDetail.fact.connected': 'Connected',
  'gitConnectionDetail.accountType.unknown': 'Unknown',
  'gitConnectionDetail.table.repository': 'Repository',
  'gitConnectionDetail.table.visibility': 'Visibility',
  'gitConnectionDetail.table.language': 'Language',
  'gitConnectionDetail.table.defaultBranch': 'Default branch',
  'gitConnectionDetail.table.lastPush': 'Last push',
  'gitConnectionDetail.table.actions': 'Actions',
  'gitConnectionDetail.visibility.all': 'All repositories',
  'gitConnectionDetail.visibility.public': 'Public',
  'gitConnectionDetail.visibility.private': 'Private',
  'gitConnectionDetail.action.deploy': 'Deploy',
  'gitConnectionDetail.action.checkHealth': 'Check health',
  'gitConnectionDetail.action.syncing': 'Syncing…',
  'gitConnectionDetail.action.syncRepositories': 'Sync repositories',
  'gitConnectionDetail.action.retrySync': 'Retry sync',
  'gitConnectionDetail.repositories.heading': 'Repositories',
  'gitConnectionDetail.repositories.searchPlaceholder': 'Search repositories…',
  'gitConnectionDetail.repositories.searchAria': 'Search repositories',
  'gitConnectionDetail.repositories.filterVisibilityAria':
    'Filter by visibility',
  'gitConnectionDetail.repositories.sortByAria': 'Sort by',
  'gitConnectionDetail.repositories.loadErrorTitle':
    'Repositories could not be loaded',
  'gitConnectionDetail.repositories.requestFailed': 'The request failed.',
  'gitConnectionDetail.repositories.paginationAria':
    'Repository list pagination',
  'gitConnectionDetail.repositories.pageSizeAria': 'Repositories per page',
  'gitConnectionDetail.repositories.openOnProvider':
    'Open {{repo}} on the provider',
  'gitConnectionDetail.sync.timeoutTitle': 'No sync result after 2 minutes',
  'gitConnectionDetail.sync.timeoutDescription':
    'The sync may still be running on the server. Refresh the page to check again.',
  'gitConnectionDetail.sync.failedTitle': 'Repository sync failed',
  'gitConnectionDetail.sync.succeededTitle': 'Repositories synced',
  'gitConnectionDetail.sync.succeededDescription':
    '{{count}} repositories from {{account}}.',
  'gitConnectionDetail.sync.startedTitle': 'Repository sync started',
  'gitConnectionDetail.sync.startedDescription':
    'The list updates as repositories arrive.',
  'gitConnectionDetail.sync.startFailedTitle':
    'Failed to start repository sync',
  'gitConnectionDetail.sync.lastFailedTitle': 'The last repository sync failed',
  'gitConnectionDetail.sync.syncingSoFar': 'Syncing · {{count}} so far',
  'gitConnectionDetail.sync.failedAt': 'Failed · {{time}}',
  'gitConnectionDetail.sync.never': 'Never',
  'gitConnectionDetail.health.healthy': 'Healthy',
  'gitConnectionDetail.health.unhealthy': 'Unhealthy',
  'gitConnectionDetail.health.notChecked': 'Not checked',
  'gitConnectionDetail.health.lastChecked': 'Last checked {{time}}',
  'gitConnectionDetail.health.neverChecked': 'No health check has run yet',
  'gitConnectionDetail.health.toastHealthy': 'Connection "{{name}}" is healthy',
  'gitConnectionDetail.health.toastStatus':
    'Connection "{{name}}" is {{status}}',
  'gitConnectionDetail.health.toastFailed': 'Health check failed',
  'gitConnectionDetail.problem.inactiveTitle': 'This connection is inactive',
  'gitConnectionDetail.problem.inactivePrefix':
    "Services can't deploy from it and its repositories won't sync. Activate it from the",
  'gitConnectionDetail.problem.inactiveSuffix': '.',
  'gitConnectionDetail.problem.providerConnectionsLink':
    "provider's connections",
  'gitConnectionDetail.problem.reauthPrefix':
    'Syncing and deployments fail until the connection is reauthorized. The user who connected it can use Reauthorize on the',
  'gitConnectionDetail.problem.reauthSuffix': '.',
  'gitConnectionDetail.problem.noReauthPrefix':
    "Syncing and deployments fail until the account is connected again. This provider's authentication method has no Reauthorize action, so",
  'gitConnectionDetail.problem.addGitlabOauthLink':
    'add a GitLab OAuth provider',
  'gitConnectionDetail.problem.noReauthSuffix':
    'and connect the account through it.',
  'gitConnectionDetail.problem.expiredTitle': 'The access token has expired',
  'gitConnectionDetail.problem.expiredPrefix':
    'Syncing and deployments fail until the token is replaced. Update it from the',
  'gitConnectionDetail.problem.expiredSuffix': '.',
  'gitConnectionDetail.problem.unhealthyTitle': 'The last health check failed',
  'gitConnectionDetail.problem.unhealthyFallback':
    'The provider rejected a request made with this connection.',
  'gitConnectionDetail.problem.consecutiveFailures':
    ' ({{count}} checks in a row)',
  'gitConnectionDetail.problem.noCredentialsTitle':
    'No credentials on this connection',
  'gitConnectionDetail.problem.noCredentialsBody':
    'Only public repositories can be read. Reconnect the account to sync private repositories.',
  'gitConnectionDetail.providerPanel.heading': 'Git provider',
  'gitConnectionDetail.providerPanel.type': 'Type',
  'gitConnectionDetail.providerPanel.authMethod': 'Auth method',
  'gitConnectionDetail.providerPanel.baseUrl': 'Base URL',
  'gitConnectionDetail.providerPanel.default': 'Default',
  'gitConnectionDetail.providerPanel.status': 'Provider status',
  'gitConnectionDetail.providerPanel.installationId': 'Installation ID',
  'gitConnectionDetail.providerPanel.credentials': 'Credentials',
  'gitConnectionDetail.providerPanel.credentialsStored': 'Stored',
  'gitConnectionDetail.providerPanel.credentialsNone': 'None',
  'gitConnectionDetail.providerPanel.connectionId': 'Connection ID',
  'gitConnectionDetail.providerPanel.settingsLink': 'Provider settings',
  'gitConnectionDetail.empty.filteredTitle':
    'No repositories match these filters',
  'gitConnectionDetail.empty.clearFilters': 'Clear filters',
  'gitConnectionDetail.empty.syncingTitle': 'Syncing repositories…',
  'gitConnectionDetail.empty.lastSyncFailedTitle':
    'No repositories yet — the last sync failed',
  'gitConnectionDetail.empty.noneFoundTitle':
    'The last sync found no repositories',
  'gitConnectionDetail.empty.notSyncedTitle':
    'Repositories have not been synced yet',
  'gitConnectionDetail.empty.syncingDesc': 'They appear here as they arrive.',
  'gitConnectionDetail.empty.idleDesc':
    'Sync pulls every repository {{account}} can access, so you can deploy any of them.',

  // ConnectionsCompactList & reauthorization
  'gitConnectionsList.gitlabAuthorizationRejected':
    "GitLab no longer accepts this connection's authorization",
  'gitConnectionsList.status.tokenExpired': 'The access token has expired',
  'gitConnectionsList.status.active': 'Active',
  'gitConnectionsList.status.inactive': 'Inactive',
  'gitConnectionsList.status.syncing': 'Syncing',
  'gitConnectionsList.status.syncingCount': 'Syncing · {{count}}',
  'gitConnectionsList.status.reauthorizationRequired':
    'Reauthorization required',
  'gitConnectionsList.status.reconnectionRequired': 'Reconnection required',
  'gitConnectionsList.health.healthy': 'Healthy',
  'gitConnectionsList.health.unhealthy': 'Unhealthy',
  'gitConnectionsList.health.notChecked': 'Not checked',
  'gitConnectionsList.health.notCheckedYet': 'Not checked yet',
  'gitConnectionsList.health.neverCheckedTooltip':
    'No health check has run yet',
  'gitConnectionsList.health.lastChecked': 'Last checked: {{time}}',
  'gitConnectionsList.accountType.unknown': 'unknown',
  'gitConnectionsList.time.checked': 'checked',
  'gitConnectionsList.time.neverChecked': 'never checked',
  'gitConnectionsList.time.synced': 'synced',
  'gitConnectionsList.time.neverSynced': 'never synced',
  'gitConnectionsList.time.added': 'added',
  'gitConnectionsList.toast.deleted': 'Connection deleted successfully',
  'gitConnectionsList.toast.deleteFailed': 'Failed to delete connection',
  'gitConnectionsList.toast.healthHealthy': 'Connection "{{name}}" is healthy',
  'gitConnectionsList.toast.healthUnhealthy':
    'Connection "{{name}}" is unhealthy',
  'gitConnectionsList.toast.healthStatus': 'Health status: {{status}}',
  'gitConnectionsList.toast.healthCheckFailed': 'Health check failed',
  'gitConnectionsList.toast.reauthorizeStartFailed':
    'Could not start reauthorization',
  'gitConnectionsList.action.authorizing': 'Authorizing…',
  'gitConnectionsList.action.reauthorize': 'Reauthorize',
  'gitConnectionsList.action.addGitlabOauth': 'Add a GitLab OAuth provider',
  'gitConnectionsList.action.openMenu': 'Open menu',
  'gitConnectionsList.action.viewRepositories': 'View repositories',
  'gitConnectionsList.action.checkNow': 'Check now',
  'gitConnectionsList.action.syncRepositories': 'Sync repositories',
  'gitConnectionsList.action.updateToken': 'Update token',
  'gitConnectionsList.action.deleteConnection': 'Delete connection',
  'gitConnectionsList.delete.resourceType': 'git connection',
  'gitConnectionsList.delete.consequences':
    'All repositories associated with this connection are removed from Web.Casa. Projects that still deploy from it block the deletion.',

  // DeliveryProfiles, DeliveryProfileDetail & DeliveryProviderChoice
  'deliveryProfiles.title': 'Delivery profiles',
  'deliveryProfiles.description':
    'Choose how project traffic reaches your applications. Bunny profiles also store Pull Zone configuration.',
  'deliveryProfiles.action.create': 'Create profile',
  'deliveryProfiles.action.manageDnsProviders': 'Manage DNS providers',
  'deliveryProfiles.toast.defaultUpdated':
    'Delivery default updated for future projects',
  'deliveryProfiles.toast.created': 'Delivery profile created',
  'deliveryProfiles.toast.deleted': 'Delivery profile deleted',
  'deliveryProfiles.validation.nameRequired': 'Name this profile',
  'deliveryProfiles.validation.nameMax':
    'Profile name must be 100 characters or fewer',
  'deliveryProfiles.validation.bunnyPullZoneRequired':
    'Enter the Bunny Pull Zone ID',
  'deliveryProfiles.validation.bunnyPullZonePositive':
    'Enter a positive Bunny Pull Zone ID',
  'deliveryProfiles.validation.bunnyApiKeyRequired': 'Enter the Bunny API key',
  'deliveryProfiles.dnsBanner.title':
    'DNS and delivery are configured separately',
  'deliveryProfiles.dnsBanner.descPrefix':
    'Connect a DNS provider, then select a delivery profile in your project’s Domains page.',
  'deliveryProfiles.dnsBanner.connectBunnyLink': 'Connect Bunny DNS',
  'deliveryProfiles.dnsBanner.descSuffix': 'if Bunny hosts your zone.',
  'deliveryProfiles.defaultSection.title': 'Default delivery for new projects',
  'deliveryProfiles.defaultSection.description':
    'Applies when a project is created. Existing projects are never changed. Each project can override this choice during creation or in Domains.',
  'deliveryProfiles.defaultSection.adminRequired':
    'Instance settings access is required to change this default.',
  'deliveryProfiles.defaultSection.cloudflareNotReady':
    'Create a Cloudflare delivery profile and connect an active DNS provider first.',
  'deliveryProfiles.defaultSection.setupBunnyLink': 'Set up bunny.net CDN',
  'deliveryProfiles.defaultSection.bunnyNotReadySuffix':
    'with an active Pull Zone and account API key. Bunny DNS is optional; use any supported DNS provider for your zone.',
  'deliveryProfiles.resource.capabilities': 'Delivery capabilities',
  'deliveryProfiles.kind.bunny': 'bunny.net CDN',
  'deliveryProfiles.kind.cloudflare': 'Cloudflare proxy',
  'deliveryProfiles.kind.directShort': 'Direct',
  'deliveryProfiles.kind.directOrigin': 'Direct to origin',
  'deliveryProfiles.config.dnsPerDomain': 'DNS connection selected per domain',
  'deliveryProfiles.config.pullZonePermission':
    'Pull Zone visible with DNS provider read access',
  'deliveryProfiles.config.pullZoneId': 'Pull Zone {{id}}',
  'deliveryProfiles.table.colProfile': 'Profile',
  'deliveryProfiles.table.colDelivery': 'Delivery',
  'deliveryProfiles.table.colConfiguration': 'Configuration',
  'deliveryProfiles.table.colActions': 'Actions',
  'deliveryProfiles.table.viewDetailsAria': 'View {{name}} details',
  'deliveryProfiles.table.deleteAria': 'Delete {{name}}',
  'deliveryProfiles.empty.title': 'No delivery profiles yet',
  'deliveryProfiles.empty.description':
    'Create a profile to choose Direct, Cloudflare, or Bunny delivery for new domain setups.',
  'deliveryProfiles.paginationAria': 'Delivery profile pagination',
  'deliveryProfiles.dialog.title': 'Create delivery profile',
  'deliveryProfiles.dialog.description':
    'Projects can share this profile. Existing DNS records and certificates stay as configured until you apply a domain setup.',
  'deliveryProfiles.dialog.nameLabel': 'Profile name',
  'deliveryProfiles.dialog.namePlaceholder': 'Storefront delivery',
  'deliveryProfiles.dialog.deliveryLabel': 'Delivery',
  'deliveryProfiles.dialog.requirementsTitle': '{{name}} requirements',
  'deliveryProfiles.dialog.bunnyDescription':
    'Deliver a hostname such as app.example.com through Bunny CDN. Use an active Pull Zone whose origin points to the Web.Casa edge target and has Add Host Header enabled. Its API key is encrypted at rest and never shown again. DNS is configured separately; a Bunny DNS connection is optional.',
  'deliveryProfiles.dialog.pullZoneIdLabel': 'Pull Zone ID',
  'deliveryProfiles.dialog.bunnyApiKeyLabel': 'Bunny API key',
  'deliveryProfiles.dialog.bunnyApiKeyPlaceholder':
    'Enter your account API key',
  'deliveryProfiles.dialog.setupCapabilityLink': 'Set up {{name}}',
  'deliveryProfiles.dialog.setupCapabilitySuffix':
    'before applying this profile to a domain.',
  'deliveryProfiles.dialog.creating': 'Creating…',
  'deliveryProfiles.delete.resourceType': 'delivery profile',
  'deliveryProfiles.delete.consequences':
    'Profiles used by project defaults, environment overrides, or domain bindings cannot be deleted.',
  'deliveryProfiles.choice.groupAria': 'Delivery provider',
  'deliveryProfiles.choice.noneTitle': 'No CDN default',
  'deliveryProfiles.choice.noneDesc':
    'Configure delivery when adding a domain.',
  'deliveryProfiles.choice.cloudflareReady':
    'Delivery profile ready. Connect DNS separately to manage records.',
  'deliveryProfiles.choice.cloudflareUnconfigured':
    'Create a delivery profile and connect Cloudflare DNS.',
  'deliveryProfiles.choice.bunnyReady':
    'Validated Pull Zone and delivery profile ready.',
  'deliveryProfiles.choice.bunnyUnconfigured':
    'Needs an active Pull Zone and delivery profile.',
  'deliveryProfiles.detail.defaultTitle': 'Delivery profile',
  'deliveryProfiles.detail.hiddenDetail':
    'Visible with DNS provider read access',
  'deliveryProfiles.detail.backToProfiles': 'Back to profiles',
  'deliveryProfiles.detail.notFoundTitle': 'Delivery profile not found',
  'deliveryProfiles.detail.notFoundById':
    'No delivery profile has ID {{id}}. It may have been deleted.',
  'deliveryProfiles.detail.invalidId': '"{{id}}" is not a delivery profile ID.',
  'deliveryProfiles.detail.directToTempsOrigin': 'Direct to Web.Casa origin',
  'deliveryProfiles.detail.factCreated': 'Created',
  'deliveryProfiles.detail.factProfileId': 'Profile ID',
  'deliveryProfiles.detail.description':
    'A reusable delivery choice for project defaults, environments, and domains. Creating a profile does not change existing domains.',
  'deliveryProfiles.detail.configDesc':
    'How this profile delivers traffic to your applications',
  'deliveryProfiles.detail.pullZoneHostname': 'Pull Zone hostname',
  'deliveryProfiles.detail.apiKey': 'API key',
  'deliveryProfiles.detail.apiKeyStored':
    'Stored securely; it cannot be viewed again',
  'deliveryProfiles.detail.bunnyVerifiedNote':
    'The Pull Zone and API key were verified when this profile was created. Create a new profile to use another Pull Zone or key.',
  'deliveryProfiles.detail.dnsConnection': 'DNS connection',
  'deliveryProfiles.detail.dnsConnectionDesc':
    'Selected for each domain during domain setup',
  'deliveryProfiles.detail.cloudflareNote':
    'Cloudflare credentials and zones are managed in DNS providers. Other Cloudflare profiles behave the same way; their names and assignments are the only differences.',
  'deliveryProfiles.detail.directNote':
    'Direct delivery has no profile-specific credentials. Choose the DNS connection and origin when setting up a domain.',

  // AddClusterMember
  'addClusterMember.title': 'Add cluster member',
  'addClusterMember.description':
    'Provision a new replica and register it with the existing pg_auto_failover monitor. The role reconciler refreshes role-aliased VIP records on its next tick.',
  'addClusterMember.breadcrumb.databases': 'Databases',
  'addClusterMember.breadcrumb.serviceFallback': 'Service {{id}}',
  'addClusterMember.error.loadMember': 'Failed to load member',
  'addClusterMember.error.startProvisioning': 'Failed to start provisioning',
  'addClusterMember.toast.startedTitle': 'Provisioning started',
  'addClusterMember.toast.startedDesc':
    'Member {{container}} is being created.',
  'addClusterMember.action.backToService': 'Back to service',
  'addClusterMember.action.startProvisioning': 'Start provisioning',
  'addClusterMember.action.doneBackToService': 'Done — back to service',
  'addClusterMember.action.hidePage': 'Hide this page (provisioning continues)',
  'addClusterMember.field.role': 'Role',
  'addClusterMember.field.replica': 'Replica',
  'addClusterMember.field.roleHelp':
    'Only replicas can be added at runtime. The monitor is a singleton; the primary is elected by pg_auto_failover.',
  'addClusterMember.field.node': 'Node',
  'addClusterMember.field.nodePlaceholder': 'Select node...',
  'addClusterMember.field.controlPlane': 'Control plane',
  'addClusterMember.field.nodeHelp':
    'For true high availability, place the new replica on a different node than the current primary.',
  'addClusterMember.timeline.reserving': 'Reserving…',
  'addClusterMember.timeline.onNode': 'on node {{nodeId}}',
  'addClusterMember.timeline.failedTitle': 'Provisioning failed',
  'addClusterMember.step.insertingRow.label': 'Reserving slot',
  'addClusterMember.step.insertingRow.desc':
    'Allocating the next ordinal and inserting a placeholder row in service_members.',
  'addClusterMember.step.provisioningContainer.label': 'Provisioning container',
  'addClusterMember.step.provisioningContainer.desc':
    'Pulling the postgres-ha image and starting the new replica on the chosen node.',
  'addClusterMember.step.registeringDns.label': 'Registering DNS record',
  'addClusterMember.step.registeringDns.desc':
    'Publishing the per-member A record so other cluster members can resolve it.',
  'addClusterMember.step.done.label': 'Joining cluster',
  'addClusterMember.step.done.desc':
    'pg_autoctl registers with the monitor; reconciler refreshes role-aliased VIPs on its next tick (≤30s).',

  // GitProviderFlow toasts & validation notices
  'gitProviderFlow.toast.settingUpInstall': 'Setting up GitHub installation...',
  'gitProviderFlow.toast.waitingWebhook':
    'Waiting for webhook to process. This usually takes a few seconds.',
  'gitProviderFlow.toast.installDetected': 'GitHub App installation detected!',
  'gitProviderFlow.toast.stoppedWaiting': 'Stopped waiting for installation',
  'gitProviderFlow.toast.manualRefresh': 'You can manually refresh if needed',
  'gitProviderFlow.toast.appCreated': 'GitHub App created successfully!',
  'gitProviderFlow.toast.installProcessed':
    'Your installation has been processed',
  'gitProviderFlow.toast.nowInstall':
    'Now install it to connect your repositories',
  'gitProviderFlow.httpWarning':
    'GitHub Apps require HTTPS. Please use a secure connection or provide an HTTPS URL.',
  'gitProviderFlow.err.startManifest': 'Failed to start the GitHub App setup',
  'gitProviderFlow.err.addGithub': 'Failed to add GitHub provider',
  'gitProviderFlow.err.addGitlab': 'Failed to add GitLab provider',
  'gitProviderFlow.err.addGitlabOauth': 'Failed to add GitLab OAuth provider',
  'gitProviderFlow.err.addGitea': 'Failed to add Gitea provider',
  'gitProviderFlow.err.addBitbucket': 'Failed to add Bitbucket provider',
  'gitProviderFlow.err.addGeneric': 'Failed to add git provider',
  'gitProviderFlow.toast.addedGeneric': 'Git provider added successfully!',
  'gitProviderFlow.toast.addedGitlab': 'GitLab provider added successfully!',
  'gitProviderFlow.toast.addedGitlabOauth':
    'GitLab OAuth provider added successfully!',
  'gitProviderFlow.toast.addedGitea': 'Gitea provider added successfully!',
  'gitProviderFlow.toast.addedBitbucket':
    'Bitbucket provider added successfully!',
  'gitProviderFlow.toast.webhookRegistered':
    'A webhook has been automatically registered.',
  'gitProviderFlow.err.callbackLoadFailed':
    "Couldn't load the public callback URL",
  'gitProviderFlow.err.callbackStillLoading':
    'The public callback URL is still loading',
  'gitProviderFlow.err.callbackNeededDesc':
    'The GitHub App needs the URL GitHub will deliver webhooks to. Try again in a moment.',
  'gitProviderFlow.err.httpsRequired': 'GitHub apps require HTTPS',
  'gitProviderFlow.err.localhostManual':
    'Please use Manual Setup for localhost or provide a public HTTPS URL',
  'gitProviderFlow.err.openWindowFailed': 'Could not open the GitHub window',
  'gitProviderFlow.err.openWindowBlocked':
    'The window was blocked or closed. Allow popups for this site and try again.',
  'gitProviderFlow.toast.openingAppCreation':
    'Opening GitHub App creation page...',
  'gitProviderFlow.toast.completeInNewTab':
    'Complete the setup in the new tab, then return here',
  'gitProviderFlow.toast.watchingInstalls': 'Watching for new installations...',
  'gitProviderFlow.toast.autoDetectSetup':
    'Will auto-detect when you complete the setup',
  'gitProviderFlow.err.networkError': 'Network error',
  'gitProviderFlow.err.networkGithub':
    'Unable to connect to GitHub. Please check your internet connection.',
  'gitProviderFlow.err.popupBlocked': 'Browser blocked the popup',
  'gitProviderFlow.err.allowPopups':
    'Please allow popups for this site and try again.',
  'gitProviderFlow.err.createAppFailed': 'Failed to create GitHub app',
  'gitProviderFlow.err.unexpected':
    'An unexpected error occurred. Please try again.',
  'gitProviderFlow.toast.openingGitlabApps':
    'Opening GitLab Applications page...',
  'gitProviderFlow.toast.fillGitlabForm':
    'Please fill in the form with the information shown below',
  'gitProviderFlow.err.noExistingApp': 'No existing GitHub app found',
  'gitProviderFlow.err.installUrlMissing':
    'The GitHub app installation URL is not configured',
  'gitProviderFlow.err.loadInstallsFailed':
    'Could not load existing GitHub installations. Please retry.',
  'gitProviderFlow.toast.installsLoading':
    'Existing installations are still loading. Please try again.',
  'gitProviderFlow.toast.openingInstall': 'Opening GitHub App installation...',
  'gitProviderFlow.toast.completeInstallInNewTab':
    'Complete the installation in the new tab, then return here',
  'gitProviderFlow.err.enterPat': 'Please enter a personal access token',
  'gitProviderFlow.err.enterClientCreds':
    'Please enter both client ID and client secret',
  'gitProviderFlow.err.enterGiteaUrl': 'Please enter a valid HTTPS Gitea URL',
  'gitProviderFlow.err.enterAccessToken': 'Please enter an access token',
  'gitProviderFlow.err.enterBitbucketCreds':
    'Please enter both username and app password',
  'gitProviderFlow.err.enterCloneUrl': 'Please enter a valid HTTPS clone URL',
  'gitProviderFlow.err.enterPrivateToken':
    'Please enter an access token for the private repository',
  'gitProviderFlow.toast.copied': 'Copied to clipboard!',
} as const
