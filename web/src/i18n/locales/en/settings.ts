// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enSettings = {
  'settingsPage.breadcrumb': 'Settings',
  'settingsPage.pageTitle': 'Settings',
  'settingsPage.instanceTitle': 'Instance',
  'settingsPage.platformHeading': 'Platform',
  'settingsPage.loadFailureResource': 'Platform settings',
  'settingsPage.savedToast': 'Settings saved successfully',
  'settingsPage.validation.urlProtocol': 'Must start with http:// or https://',
  'settingsPage.validation.urlNoHashOrQuery':
    'Must not contain # or ? characters',
  'settingsPage.validation.urlBareOrigin':
    'Must be a bare origin such as https://hooks.example.com, without a path',
  'settingsPage.validation.urlValid': 'Must be a valid URL',
  'settingsPage.validation.emailValid': 'Must be a valid email address',
  'settingsPage.externalUrl.label': 'External URL',
  'settingsPage.externalUrl.helpLabel': 'About the external URL',
  'settingsPage.externalUrl.helpContent':
    'The address of this Temps instance. Deployed apps are given it as TEMPS_API_URL and send their telemetry and error reports to it, so it must be reachable from inside a container: use this machine’s domain or LAN address, not localhost. Also used for OAuth callbacks, webhooks and external integrations.',
  'settingsPage.publicIngress.label': 'Public ingress URL',
  'settingsPage.publicIngress.helpLabel': 'About the public ingress URL',
  'settingsPage.publicIngress.helpContent':
    'The address third parties call back: email open and click tracking, git provider webhooks, SES delivery events, revenue webhooks and error-tracking DSNs. Set it when the console is restricted (VPN, firewall, allowlist), so only this hostname has to be public. Temps serves nothing but those callback routes on it. Use a hostname outside the preview domain, which is reserved for the names Temps generates.',
  'settingsPage.publicIngress.callbacksSentPrefix':
    'Callbacks are currently sent to ',
  'settingsPage.publicIngress.callbacksFallbackSuffix':
    ' (the external URL, because no public ingress URL is set).',
  'settingsPage.publicIngress.callbacksSuffix': '.',
  'settingsPage.publicIngress.unreachableTitle':
    'Third parties cannot reach this URL',
  'settingsPage.previewDomain.label': 'Preview domain',
  'settingsPage.previewDomain.description':
    'Deployments will be accessible at subdomain.{{domain}}',
  'settingsPage.previewDomain.localOnlyTitle':
    'Only this machine can open these names',
  'settingsPage.previewDomain.unresolvedTitle':
    'These names do not resolve yet',
  'settingsPage.previewDomain.noWayInTitle': 'Not reachable from the internet',
  'settingsPage.previewDomain.usableTitle': 'Anyone can open these names',
  'settingsPage.previewDomain.tunnelPrefix':
    'Tunnel {{hosts}} gives every environment an address, so apps are reachable without this domain. {{reason}} ',
  'settingsPage.previewDomain.manageTunnels': 'Manage tunnels',
  'settingsPage.previewDomain.unresolvedHintPrefix':
    'Point the wildcard DNS for this domain here, or let a tunnel publish each environment from ',
  'settingsPage.previewDomain.ingressLink': 'Ingress',
  'settingsPage.previewDomain.hintSuffix': '.',
  'settingsPage.previewDomain.privateHintPrefix':
    ' To publish them, set a wildcard domain whose DNS points here, or use a tunnel from ',
  'settingsPage.cloudUrl.managed':
    'Managed by Temps Cloud. Save another URL to use your own instead.',
  'settingsPage.cloudUrl.unset':
    'Not set. The address from Temps Cloud is filled in again by the next upgrade, or sooner if Temps Cloud restarts this control plane.',
  'settingsPage.cloudUrl.custom':
    'You set this yourself. The address from Temps Cloud is {{supplied}}.',
  'settingsPage.reach.resource': 'Reach check for deployed apps',
  'settingsPage.reach.appsCallPrefix':
    'Deployed apps call Temps, send telemetry and report errors at ',
  'settingsPage.reach.appsCallSuffix': '.',
  'settingsPage.reach.unreachableTitle': 'Deployed apps cannot reach Temps',
  'settingsPage.advancedNetworking.title': 'Advanced networking',
  'settingsPage.forceHttps.label': 'Redirect console to HTTPS',
  'settingsPage.forceHttps.auto': 'Automatic — once a certificate exists',
  'settingsPage.forceHttps.always': 'Always redirect',
  'settingsPage.forceHttps.never': 'Never redirect',
  'settingsPage.forceHttps.help':
    'Use Always only when Temps terminates TLS. A CDN or reverse proxy terminating TLS can cause redirect loops.',
  'settingsPage.forceHttps.disclosureLabel': 'How automatic redirects work',
  'settingsPage.forceHttps.disclosureBody':
    'Automatic redirects HTTP requests only after Temps has issued a certificate for the console hostname. HTTP-only installations keep working.',
  'settingsPage.internalUrl.label': 'Internal URL',
  'settingsPage.internalUrl.helpPrefix':
    'How service containers reach the Temps API from inside the Docker network (OTLP metrics ingest, agent callbacks). Leave blank to use ',
  'settingsPage.internalUrl.helpSuffix': '.',
  'settingsPage.certificates.heading': 'Certificates',
  'settingsPage.certificates.emailLabel': 'Contact email',
  'settingsPage.certificates.noEmailWarning':
    'No contact email configured — certificate issuance and automatic renewal will fail until this is set.',
  'settingsPage.certificates.disclosureLabel':
    'How certificate provisioning works',
  'settingsPage.certificates.disclosureBody':
    "Let's Encrypt uses this email to register the account used for certificate issuance and automatic renewal.",
  'settingsPage.certificates.envLabel': 'Environment',
  'settingsPage.certificates.envPlaceholder': 'Select environment',
  'settingsPage.certificates.envProduction': 'Production',
  'settingsPage.certificates.envStaging':
    'Staging (testing, avoids rate limits)',
  'settingsPage.certificates.stagingNote':
    'Staging certificates are not trusted by browsers. Use only for testing.',
  'settingsPage.dns.title': 'Advanced DNS settings',
  'settingsPage.dns.edgeTargetLabel': 'Edge target (for DNS sync)',
  'settingsPage.dns.edgeTargetPlaceholder': '203.0.113.10 or edge.example.com',
  'settingsPage.dns.edgeTargetHelp':
    'Public address that generated DNS records point at when a managed domain opts into record sync. An IP creates A/AAAA records; a hostname creates CNAME records. Leave blank to disable DNS sync. The Standard vs Flat hostname layout is configured per managed domain under DNS providers.',
  'settingsPage.screenshots.heading': 'Screenshots',
  'settingsPage.screenshots.enableLabel': 'Enable screenshots',
  'settingsPage.screenshots.enableDescription':
    'Generate screenshots of deployments for previews',
  'settingsPage.screenshots.providerLabel': 'Provider',
  'settingsPage.screenshots.providerPlaceholder': 'Select provider',
  'settingsPage.screenshots.providerLocal': 'Local screenshot service',
  'settingsPage.screenshots.providerExternal': 'External screenshot API',
  'settingsPage.screenshots.localNote':
    "The local service opens each deployment in a headless Chromium on this server. A page can only reach its own address, public internet addresses and the private networks you have marked as trusted: requests to other private, loopback and link-local addresses are blocked. Chromium's own sandbox is used when the host allows it; where it cannot start (for example as root in a container) it runs without the sandbox and the server log says so. Use the external API if you would rather not run a browser here.",
  'settingsPage.screenshots.apiUrlLabel': 'Screenshot API URL',
  'settingsPage.screenshots.apiUrlHelpPrefix':
    'Configure your API endpoint with ',
  'settingsPage.screenshots.apiUrlHelpSuffix': ' placeholder.',
  'settingsPage.routeTable.heading': 'Route table',
  'settingsPage.routeTable.description':
    'The proxy uses the route table to send requests to deployments and services. Reload it from saved configuration if traffic is reaching an outdated destination.',
  'settingsPage.routeTable.reloadingLabel': 'Reloading…',
  'settingsPage.routeTable.refreshingLabel': 'Refreshing...',
  'settingsPage.routeTable.reloadButton': 'Reload route table',
  'settingsPage.routeTable.refreshedToast':
    'Route table refreshed successfully',
  'settingsPage.routeTable.refreshErrorToast': 'Failed to refresh route table',
  's3Create.pageTitle': 'Create S3 source',
  's3Create.createErrorTitle': 'Failed to create S3 source',
  's3Create.createdToast': 'S3 source created successfully',
  's3Create.testErrorTitle': 'Failed to test S3 connection',
  's3Create.testSuccessToast': 'Connection successful',
  's3Create.testFailedToast': 'Connection failed',
  's3Create.fillRequiredToTest':
    'Fill all required fields to test the connection',
  's3Create.fillRequired': 'Please fill in all required fields',
  's3Create.title': 'Add S3 source',
  's3Create.description': 'Configure a new S3 storage source for your backups',
  's3Create.cardTitle': 'S3 configuration',
  's3Create.cardDescription':
    'Enter your S3 credentials and configuration. All fields marked with * are required.',
  's3Create.storageHeading': 'Storage location',
  's3Create.storageDescription':
    'Name the source and identify the S3-compatible bucket.',
  's3Create.sourceNameLabel': 'Source name *',
  's3Create.sourceNamePlaceholder': 'Backup Storage',
  's3Create.bucketNameLabel': 'Bucket name *',
  's3Create.bucketNamePlaceholder': 'my-backups',
  's3Create.regionLabel': 'Region *',
  's3Create.endpointLabel': 'Endpoint URL',
  's3Create.endpointOptional': '(Optional, for RustFS/MinIO)',
  's3Create.credentialsHeading': 'Credentials',
  's3Create.credentialsDescription':
    'Temps encrypts these credentials at rest.',
  's3Create.accessKeyLabel': 'Access key ID *',
  's3Create.secretKeyLabel': 'Secret key *',
  's3Create.secretKeyPlaceholder': 'Enter your AWS secret key',
  's3Create.testing': 'Testing...',
  's3Create.testConnection': 'Test connection',
  's3Create.creating': 'Creating...',
  's3Create.submit': 'Create S3 source',
  's3Hints.invalidEndpoint':
    'Enter a host such as 10.0.0.5:9000 or a URL starting with http:// or https://.',
  's3Hints.previewPrefix': 'Backups and WAL archiving connect to ',
  's3Hints.overHttp': ' over plain HTTP',
  's3Hints.overTls': ' over TLS',
  's3Hints.explicitSuffix': '.',
  's3Hints.implicitSuffix': '. Type https:// to use TLS.',
  's3Hints.forcePathStyle': 'Force path style',
  's3Hints.pathStyleDefaultHelp': 'Enable for RustFS/MinIO compatibility',
  's3Hints.reasonIpEndpoint':
    'Forced: the endpoint is an IP address, where bucket.host addressing cannot resolve.',
  's3Hints.reasonManagedStore':
    'Forced: the endpoint is a Temps-managed object store, which serves path-style requests only.',
  's3Hints.reasonConfigured': 'As configured on this source.',
  'apiKeyCreate.pageTitle': 'Create API key',
  'apiKeyCreate.createErrorTitle': 'Failed to create API key',
  'apiKeyCreate.createdToast': 'API key created successfully',
  'apiKeyCreate.invalidExpiryTitle': 'Choose an expiration date after today',
  'apiKeyCreate.invalidExpiryDescription':
    'A key expires at the start of its expiration date (UTC), so today would create a key that is already expired.',
  'apiKeyCreate.createdCardTitle': 'API key created',
  'apiKeyCreate.createdCardDescription':
    "Your API key has been created. Copy it now as it won't be shown again.",
  'apiKeyCreate.copyWarning':
    "Make sure to copy your API key now. For security reasons, we won't show it again.",
  'apiKeyCreate.yourKeyLabel': 'Your API key',
  'apiKeyCreate.copyKeyLabel': 'Copy API key',
  'apiKeyCreate.summaryName': 'Name:',
  'apiKeyCreate.summaryScope': 'Scope:',
  'apiKeyCreate.summaryAccessLevel': 'Access level:',
  'apiKeyCreate.summaryCustomPermissionsOne': 'Custom ({{count}} permission)',
  'apiKeyCreate.summaryCustomPermissionsOther':
    'Custom ({{count}} permissions)',
  'apiKeyCreate.summaryExpires': 'Expires:',
  'apiKeyCreate.editPermissions': 'Edit permissions',
  'apiKeyCreate.continueHarness': 'Continue harness setup',
  'apiKeyCreate.goToApiKeys': 'Go to API keys',
  'apiKeyCreate.title': 'Create API key',
  'apiKeyCreate.description': 'Generate a new API key for programmatic access',
  'apiKeyCreate.harnessAlert':
    "This creates the dedicated admin credential requested by AI harness setup. After copying the key, you'll return to the skill and verification steps.",
  'apiKeyCreate.stepBasicInfo': 'Basic info',
  'apiKeyCreate.stepPermissions': 'Permissions',
  'apiKeyCreate.stepReview': 'Review',
  'apiKeyCreate.basicInfoTitle': 'Basic information',
  'apiKeyCreate.basicInfoDescription':
    'Give your API key a descriptive name and set an optional expiration date',
  'apiKeyCreate.keyNameLabel': 'API key name *',
  'apiKeyCreate.keyNamePlaceholder': 'e.g., Production Server Key',
  'apiKeyCreate.keyNameHelp':
    'Choose a name that helps you remember what this key is used for',
  'apiKeyCreate.deploymentScopeLabel': 'Deployment scope',
  'apiKeyCreate.projectScopeAria': 'API key project scope',
  'apiKeyCreate.accountWideAccess': 'Account-wide access',
  'apiKeyCreate.scopeHelp':
    'Project keys are confined to deployment and environment APIs. Scope cannot be changed after creation.',
  'apiKeyCreate.environmentScopeLabel': 'Environment scope',
  'apiKeyCreate.allEnvironmentsPlaceholder': 'All environments',
  'apiKeyCreate.allEnvironmentsInProject': 'All environments in this project',
  'apiKeyCreate.loadEnvironmentsError': 'Could not load environments.',
  'apiKeyCreate.expirationLabel': 'Expiration date (optional)',
  'apiKeyCreate.expirationHelp':
    'Keys with expiration dates are more secure. Leave empty for no expiration.',
  'apiKeyCreate.nextPermissions': 'Next: Permissions',
  'apiKeyCreate.chooseAccessTitle': 'Choose access level',
  'apiKeyCreate.chooseAccessDescription':
    'Select a predefined role or customize permissions',
  'apiKeyCreate.loadingRoles': 'Loading roles and permissions...',
  'apiKeyCreate.roleUnavailableWithRole':
    'Not available: it includes permissions your own role ({{role}}) does not have, and a key cannot grant more than you hold.',
  'apiKeyCreate.roleUnavailable':
    'Not available: it includes permissions your own role does not have, and a key cannot grant more than you hold.',
  'apiKeyCreate.moreBadge': '+{{count}} more',
  'apiKeyCreate.customPermissionsTitle': 'Custom permissions',
  'apiKeyCreate.customPermissionsDescription':
    'Select specific permissions for fine-grained access control',
  'apiKeyCreate.selectAllCategoryAria': 'Select all {{category}} permissions',
  'apiKeyCreate.permissionCountOne': '{{count}} permission',
  'apiKeyCreate.permissionCountOther': '{{count}} permissions',
  'apiKeyCreate.selectedSuffix': ' • {{count}} selected',
  'apiKeyCreate.nextReview': 'Next: Review',
  'apiKeyCreate.reviewTitle': 'Review and create',
  'apiKeyCreate.reviewDescription':
    'Review your API key configuration before creating',
  'apiKeyCreate.reviewNameLabel': 'Name',
  'apiKeyCreate.reviewScopeLabel': 'Scope',
  'apiKeyCreate.reviewAccessLevelLabel': 'Access level',
  'apiKeyCreate.reviewCustomPermissions': 'Custom permissions',
  'apiKeyCreate.reviewPermissionsLabel': 'Permissions',
  'apiKeyCreate.totalPermissionsOne': 'Total: {{count}} permission',
  'apiKeyCreate.totalPermissionsOther': 'Total: {{count}} permissions',
  'apiKeyCreate.reviewExpiresLabel': 'Expires',
  'apiKeyCreate.reviewSecretNotice':
    "After creating this API key, you'll receive a secret token. Make sure to copy and store it securely as it won't be shown again.",
  'apiKeyCreate.creating': 'Creating...',
  'apiKeyCreate.createSubmit': 'Create API key',
  'apiKeyCreate.scopeAccountWide': 'Account-wide',
  'apiKeyCreate.scopeEnvironment': 'Environment #{{id}}',
  'apiKeyCreate.scopeProject': 'Project #{{projectId}} · {{environment}}',
  'apiKeyDetail.pageTitle': 'API key details',
  'apiKeyDetail.refreshError': 'Failed to refresh API key',
  'apiKeyDetail.deleteErrorTitle': 'Failed to delete API key',
  'apiKeyDetail.deletedToast': 'API key deleted successfully',
  'apiKeyDetail.activateErrorTitle': 'Failed to activate API key',
  'apiKeyDetail.activatedToast': 'API key activated',
  'apiKeyDetail.deactivateErrorTitle': 'Failed to deactivate API key',
  'apiKeyDetail.deactivatedToast': 'API key deactivated',
  'apiKeyDetail.backToKeys': 'Back to API keys',
  'apiKeyDetail.readFailureResource': 'API key',
  'apiKeyDetail.notFoundTitle': 'API key not found',
  'apiKeyDetail.notFoundDescription':
    'This API key does not exist or has been deleted.',
  'apiKeyDetail.description': 'API key details and permissions',
  'apiKeyDetail.statusActive': 'Active',
  'apiKeyDetail.statusInactive': 'Inactive',
  'apiKeyDetail.factId': 'ID',
  'apiKeyDetail.factAccessLevel': 'Access level',
  'apiKeyDetail.customPermissions': 'Custom Permissions',
  'apiKeyDetail.factCreated': 'Created',
  'apiKeyDetail.factLastUsed': 'Last used',
  'apiKeyDetail.factExpires': 'Expires',
  'apiKeyDetail.never': 'Never',
  'apiKeyDetail.deactivating': 'Deactivating…',
  'apiKeyDetail.deactivate': 'Deactivate',
  'apiKeyDetail.activating': 'Activating…',
  'apiKeyDetail.activate': 'Activate',
  'apiKeyDetail.deleteResourceType': 'API key',
  'apiKeyDetail.deleteConsequences':
    'Key {{prefix}}... stops working immediately; any application using it loses access.',
  'apiKeyDetail.inactiveTitle': 'This API key is inactive',
  'apiKeyDetail.inactiveDescription':
    'It cannot be used for authentication until reactivated.',
  'apiKeyDetail.permissionsCardTitle': 'Permissions & access',
  'apiKeyDetail.permissionsCardDescription':
    'Current permissions and access level',
  'apiKeyDetail.permissionsLabel': 'Permissions',
  'apiKeyDetail.permissionsImmutableNote':
    'Permissions cannot be changed after creation. To change permissions, delete this key and create a new one.',
  'apiKeyDetail.showLess': 'Show less',
  'apiKeyDetail.showMore': 'Show {{count}} more',
} as const
