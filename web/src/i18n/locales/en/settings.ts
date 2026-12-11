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
    'The public or LAN URL of this Web.Casa console (for example https://panel.your-domain.com). Used for OAuth/SSO callbacks, Git provider webhooks, and container-to-control-plane callbacks, so use this machine’s domain or LAN IP rather than localhost.',
  'settingsPage.publicIngress.label': 'Public ingress URL',
  'settingsPage.publicIngress.helpLabel': 'About the public ingress URL',
  'settingsPage.publicIngress.helpContent':
    'Optional dedicated public callback origin for Git provider webhooks and external deployment triggers when the main console URL is restricted behind a firewall, VPN, or IP allowlist. Web.Casa exposes only callback routes on this hostname. Choose a hostname outside the preview domain.',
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
    'Environment hosts {{hosts}} give every environment an address, so apps are reachable without this domain. {{reason}} ',
  'settingsPage.previewDomain.manageTunnels': 'Domains',
  'settingsPage.previewDomain.unresolvedHintPrefix':
    'Point the wildcard DNS for this domain to this server, or manage domains and certificates under ',
  'settingsPage.previewDomain.ingressLink': 'Domains',
  'settingsPage.previewDomain.hintSuffix': '.',
  'settingsPage.previewDomain.privateHintPrefix':
    ' To publish them externally, point a wildcard domain to this server under ',
  'settingsPage.reach.resource': 'Reach check for deployed apps',
  'settingsPage.reach.appsCallPrefix': 'Deployed containers reach Web.Casa at ',
  'settingsPage.reach.appsCallSuffix': '.',
  'settingsPage.reach.unreachableTitle': 'Deployed apps cannot reach Web.Casa',
  'settingsPage.advancedNetworking.title': 'Advanced networking',
  'settingsPage.forceHttps.label': 'Redirect console to HTTPS',
  'settingsPage.forceHttps.auto': 'Automatic — once a certificate exists',
  'settingsPage.forceHttps.always': 'Always redirect',
  'settingsPage.forceHttps.never': 'Never redirect',
  'settingsPage.forceHttps.help':
    'Use Always only when Web.Casa terminates TLS. A CDN or reverse proxy terminating TLS can cause redirect loops.',
  'settingsPage.forceHttps.disclosureLabel': 'How automatic redirects work',
  'settingsPage.forceHttps.disclosureBody':
    'Automatic redirects HTTP requests only after Web.Casa has issued a certificate for the console hostname. HTTP-only installations keep working.',
  'settingsPage.internalUrl.label': 'Internal URL',
  'settingsPage.internalUrl.helpPrefix':
    'How service containers and local agents reach the Web.Casa API from inside the Docker network. Leave blank to use ',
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
    'Web.Casa encrypts these credentials at rest.',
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
    'Forced: the endpoint is a Web.Casa-managed object store, which serves path-style requests only.',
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
  'apiKeyEdit.pageTitle': 'Edit API key',
  'apiKeyEdit.updateErrorTitle': 'Failed to update API key',
  'apiKeyEdit.updatedToast': 'API key updated successfully',
  'apiKeyEdit.cannotRemoveExpiryTitle': 'The expiration date cannot be removed',
  'apiKeyEdit.cannotRemoveExpiryDescription':
    'Pick a new date, or create a new key that never expires and revoke this one.',
  'apiKeyEdit.notFoundDescription':
    "The API key you're looking for doesn't exist or has been deleted.",
  'apiKeyEdit.description': 'Update settings for your API key',
  'apiKeyEdit.keyInfoTitle': 'Key information',
  'apiKeyEdit.keyInfoDescription': 'View and manage your API key details',
  'apiKeyEdit.keyPrefixLabel': 'Key prefix',
  'apiKeyEdit.roleLabel': 'Role',
  'apiKeyEdit.nameLabel': 'Name',
  'apiKeyEdit.nameHelp': 'A descriptive name to help you identify this key',
  'apiKeyEdit.activeStatusLabel': 'Active status',
  'apiKeyEdit.activeStatusHelp':
    'Disable this key to temporarily revoke access',
  'apiKeyEdit.expirationDateLabel': 'Expiration date',
  'apiKeyEdit.expirationHintExisting':
    'The key stops working on this date. Pick a new date to change it; an expiration date cannot be removed.',
  'apiKeyEdit.expirationHintNone':
    'Leave empty for no expiration, or pick the date the key stops working.',
  'apiKeyEdit.expiredAlert': 'This key has expired and can no longer be used.',
  'apiKeyEdit.permissionsTitle': 'Permissions',
  'apiKeyEdit.permissionsImmutableDesc':
    'Permissions cannot be changed after creation',
  'apiKeyEdit.roleSummary': 'Role: {{role}}',
  'apiKeyEdit.predefinedRoleNote':
    'This key uses a predefined role with the following permissions:',
  'apiKeyEdit.customPermissionsTitle': 'Custom permissions',
  'apiKeyEdit.customPermissionsNote':
    'This key has custom permissions configured',
  'apiKeyEdit.usageInfoTitle': 'Usage information',
  'apiKeyEdit.usageInfoDescription':
    'Track when and how this API key is being used',
  'apiKeyEdit.statusLabel': 'Status',
  'apiKeyEdit.expiredBadge': 'Expired',
  'apiKeyEdit.lastActivityLabel': 'Last activity',
  'apiKeyEdit.noActivityRecorded': 'No activity recorded',
  'apiKeyEdit.saving': 'Saving...',
  'userDetail.breadcrumbUsers': 'Users',
  'userDetail.userFallback': 'User',
  'userDetail.invalidTitle': 'Invalid user',
  'userDetail.invalidDescription': 'The user id in the URL is not valid.',
  'userDetail.backToUsers': 'Back to users',
  'userDetail.readFailureResource': 'User',
  'userDetail.notFoundTitle': 'User not found',
  'userDetail.notFoundDescription': 'This user may have been removed.',
  'userDetail.badgeMfa': 'MFA',
  'userDetail.badgeVerified': 'Verified',
  'userDetail.badgeUnverified': 'Unverified',
  'userDetail.badgeMustChangePassword': 'Must change password',
  'userDetail.badgeDeleted': 'Deleted',
  'userDetail.changeYourPassword': 'Change your password',
  'userDetail.resetPassword': 'Reset password',
  'userDetail.restoreBeforePasswordReset':
    'Restore this user before resetting their password',
  'userDetail.resetMfa': 'Reset MFA',
  'userDetail.restoreBeforeMfaReset':
    'Restore this user before resetting their MFA',
  'userDetail.noMfaEnrolled': 'This user has no MFA enrolled',
  'userDetail.resetMfaTooltip':
    'Remove MFA for a user who lost their authenticator and recovery codes',
  'userDetail.statMemberSince': 'Member since',
  'userDetail.statLastLogin': 'Last login',
  'userDetail.statNever': 'Never',
  'userDetail.statActions30d': 'Actions (30d)',
  'userDetail.statLastActivity': 'last {{relative}}',
  'userDetail.statFailedLogins30d': 'Failed logins (30d)',
  'userDetail.statNoFailedAttempts': 'No failed attempts',
  'userDetail.auditLogsTitle': 'Audit logs',
  'userDetail.auditLogsDescription': 'Actions performed by {{name}}.',
  'userDetail.colType': 'Type',
  'userDetail.colOperation': 'Operation',
  'userDetail.colActor': 'Actor',
  'userDetail.colOrigin': 'Origin',
  'userDetail.colWhen': 'When',
  'userDetail.noActivityTitle': 'No activity yet',
  'userDetail.noActivityDescription':
    'Actions performed by this user will show up here.',
  'userDetail.pageLabel': 'Page {{page}}',
  'userDetail.resultsSuffixOne': ' · {{count}} result',
  'userDetail.resultsSuffixOther': ' · {{count}} results',
  'userDetail.previous': 'Previous',
  'userDetail.next': 'Next',
  'resetMfa.thisUser': 'this user',
  'resetMfa.errorFallback': 'MFA could not be reset. Please try again.',
  'resetMfa.removedTitle': 'MFA removed for {{name}}',
  'resetMfa.removedDescription':
    'One more step before they can sign in with a password.',
  'resetMfa.adminPolicyPrefix': 'This instance requires MFA for admins (',
  'resetMfa.adminPolicySuffix':
    '), so {{name}} cannot sign in with a password until they enroll again. They can sign in through SSO, or you can turn the setting off through the settings API until they have enrolled.',
  'resetMfa.confirmTitle': 'Reset MFA for {{name}}?',
  'resetMfa.confirmDescription':
    'Use this when {{target}} has lost both their authenticator and their recovery codes.',
  'resetMfa.bullet1':
    'Their authenticator app and recovery codes stop working immediately.',
  'resetMfa.bullet2': 'They are signed out of every browser session.',
  'resetMfa.bullet3':
    'Their password does not change: they sign in with it and can set up MFA again from their Account page.',
  'resetMfa.bullet4': 'API keys they created keep working.',
  'resetMfa.confirmButton': 'Reset MFA',
  'resetMfa.successOne': 'MFA removed for {{name}}. 1 session signed out.',
  'resetMfa.successOther':
    'MFA removed for {{name}}. {{count}} sessions signed out.',
  'resetPassword.thisUser': 'this user',
  'resetPassword.errorFallback':
    'The password could not be reset. Please try again.',
  'resetPassword.tempTitle': 'Temporary password for {{name}}',
  'resetPassword.tempDescription':
    'Share it with {{name}} through a channel you trust. They will be asked to choose a new password as soon as they sign in.',
  'resetPassword.copyAria': 'Copy temporary password',
  'resetPassword.oneTimeWarning':
    'This password is shown only once and cannot be retrieved later. Copy it now. If it gets lost, reset the password again.',
  'resetPassword.confirmTitle': 'Reset password for {{name}}?',
  'resetPassword.confirmDescription':
    'A new temporary password will be generated for {{target}}.',
  'resetPassword.bullet1': 'Their current password stops working immediately.',
  'resetPassword.bullet2': 'They are signed out of every browser session.',
  'resetPassword.bullet3':
    'API keys they created keep working. Revoke them from their API keys if you suspect they were compromised.',
  'resetPassword.bullet4':
    'They must choose a new password the next time they sign in.',
  'resetPassword.bullet5': 'Any pending password reset link is cancelled.',
  'resetPassword.confirmButton': 'Reset password',
  'teamDetail.roleDesc.owner':
    'Deploy, manage env vars, settings and domains, and delete the service',
  'teamDetail.roleDesc.admin':
    'Deploy, manage env vars, settings and domains. Cannot delete the service',
  'teamDetail.roleDesc.deployer':
    'Deploy and manage env vars. Cannot change settings or domains',
  'teamDetail.roleDesc.viewer':
    'Cannot deploy, or change env vars, settings or domains',
  'teamDetail.roleEnforcementNote':
    "Roles currently restrict deployments, environment variables, service settings, domains and service deletion. Other actions still follow the member's instance-wide role.",
  'teamDetail.roleLabel.owner': 'Owner',
  'teamDetail.roleLabel.admin': 'Admin',
  'teamDetail.roleLabel.deployer': 'Deployer',
  'teamDetail.roleLabel.viewer': 'Viewer',
  'teamDetail.memberFallback': 'Member',
  'teamDetail.memberAddedToast': '{{member}} added as {{role}}',
  'teamDetail.addMemberError': 'Failed to add member',
  'teamDetail.addMemberTitle': 'Add member',
  'teamDetail.addMemberDescription':
    'Their role here is capped by the role this team holds on each service — the narrower of the two applies.',
  'teamDetail.userLabel': 'User',
  'teamDetail.selectUserPlaceholder': 'Select a user',
  'teamDetail.allUsersAlreadyMembers':
    'Every user is already a member of this team.',
  'teamDetail.roleLabel': 'Role',
  'teamDetail.adding': 'Adding…',
  'teamDetail.teamUpdatedToast': 'Team "{{name}}" updated',
  'teamDetail.updateTeamError': 'Failed to update team',
  'teamDetail.editTeamTitle': 'Edit team',
  'teamDetail.editTeamDescription':
    "Changing the name doesn't affect who can reach what — membership and service grants stay as they are.",
  'teamDetail.nameLabel': 'Name',
  'teamDetail.descriptionLabel': 'Description',
  'teamDetail.descriptionPlaceholder': 'What this team is for',
  'teamDetail.saving': 'Saving…',
  'teamDetail.saveChanges': 'Save changes',
  'teamDetail.roleUpdatedToast': 'Role updated',
  'teamDetail.updateRoleError': 'Failed to update role',
  'teamDetail.pageTitleWithName': 'Team · {{name}}',
  'teamDetail.pageTitleDefault': 'Team',
  'teamDetail.breadcrumbTeams': 'Teams',
  'teamDetail.memberRemovedToast': 'Member removed',
  'teamDetail.removeMemberError': 'Failed to remove member',
  'teamDetail.serviceFallback': 'Service {{id}}',
  'teamDetail.notFoundTitle': 'Team not found',
  'teamDetail.notFoundDescription':
    'No team has ID {{id}}. It may have been deleted.',
  'teamDetail.backToTeams': 'Back to teams',
  'teamDetail.readFailureResource': 'Team',
  'teamDetail.loadingTeamSr': 'Loading team',
  'teamDetail.noDescription': 'No description',
  'teamDetail.membersTitle': 'Members',
  'teamDetail.membersDescription':
    'Everyone here reaches every service granted to this team.',
  'teamDetail.noMembersTitle': 'No members',
  'teamDetail.noMembersDescription':
    'Add users to this team so they inherit its service access.',
  'teamDetail.colName': 'Name',
  'teamDetail.colEmail': 'Email',
  'teamDetail.colRoleInTeam': 'Role in team',
  'teamDetail.userIdFallback': 'User {{id}}',
  'teamDetail.removeMemberAria': 'Remove {{name}}',
  'teamDetail.removeMemberDefaultName': 'member',
  'teamDetail.servicesTitle': 'Services',
  'teamDetail.servicesDescription':
    "Grants are added from each service's Access tab.",
  'teamDetail.noServiceAccessTitle': 'No service access',
  'teamDetail.noServiceAccessDescription':
    "This team can't reach any service yet. Open a service's Access tab to grant it.",
  'teamDetail.colService': 'Service',
  'teamDetail.colTeamRole': "Team's role on it",
  'teamDetail.removeResourceType': 'team member',
  'teamDetail.removeVerb': 'Remove',
  'teamDetail.removeFallbackName': 'user #{{id}}',
  'teamDetail.thisTeam': 'this team',
  'teamDetail.removeConsequences':
    'They lose access to every service they could only reach through {{team}}. This takes effect immediately.',
  'projectGroupDetail.notFoundTitle': 'Project not found',
  'projectGroupDetail.loadErrorTitle': 'This project could not be loaded',
  'projectGroupDetail.notFoundDescription':
    'There is no project “{{slug}}”, or none of its services are visible to you.',
  'projectGroupDetail.loadErrorFallback':
    'Check your connection and try again.',
  'projectGroupDetail.backToProjects': 'Back to projects',
  'projectGroupDetail.sharedVariables': 'Shared variables',
  'projectGroupDetail.serviceCountOne': '{{count}} service',
  'projectGroupDetail.serviceCountOther': '{{count}} services',
  'projectGroupDetail.addServices': 'Add services',
  'projectGroupDetail.newServiceTitle': 'New service',
  'projectGroupDetail.newServiceDescription':
    'From a repository, template, Docker image or files; added to {{name}} when created',
  'projectGroupDetail.fromRepoTitle': 'From the repository',
  'projectGroupDetail.fromRepoConnected': 'Apps in {{repo}}',
  'projectGroupDetail.fromRepoUnconnected':
    'Connect a monorepo and add its apps',
  'projectGroupDetail.existingServicesTitle': 'Existing services',
  'projectGroupDetail.existingServicesDescription':
    'Move services you already deploy into this project',
  'groupChrome.viewsAria': '{{name}} views',
  'groupChrome.section.overview': 'Overview',
  'groupChrome.section.deployments': 'Deployments',
  'groupChrome.section.logs': 'Logs',
  'groupChrome.section.errors': 'Errors',
  'groupChrome.section.traces': 'Traces',
  'groupChrome.section.analytics': 'Analytics',
  'groupChrome.section.domains': 'Domains',
  'groupChrome.section.databases': 'Databases',
  'groupChrome.section.backups': 'Backups',
  'groupChrome.section.variables': 'Shared variables',
  'groupChrome.section.settings': 'Settings',
  'groupChrome.missing.traces': 'No service sends traces yet.',
  'groupChrome.missing.analytics': 'No service sends page views yet.',
  'groupChrome.missing.domains': 'No custom domain yet.',
  'groupChrome.missing.databases': 'No database linked yet.',
  'account.roleLabel': 'Role',
  'account.roleChangeHint': 'Contact an administrator to change your role.',
  'account.password.title': 'Change password',
  'account.password.description':
    "Update your account password. You'll need your current password to confirm the change.",
  'account.password.descriptionMfa':
    "Update your account password. You'll need your current password to confirm the change. Because you have MFA enabled, a TOTP code (or recovery code) is also required.",
  'account.password.currentLabel': 'Current password',
  'account.password.newLabel': 'New password',
  'account.password.confirmLabel': 'Confirm new password',
  'account.password.mfaLabel': 'MFA code',
  'account.password.mfaPlaceholder': '6-digit TOTP or recovery code',
  'account.password.revokeLabel': 'Sign out of all other sessions',
  'account.password.revokeHelp':
    "Revokes every session except this one. Recommended if you're rotating because of a leak or shared device.",
  'account.password.submit': 'Change password',
  'account.mfa.title': 'Two-factor authentication',
  'account.mfa.description':
    'Add an extra layer of security to your account by enabling two-factor authentication',
  'account.mfa.enabledBanner':
    'Two-factor authentication is currently enabled for your account.',
  'account.mfa.disable': 'Disable 2FA',
  'account.mfa.setup': 'Set up 2FA',
  'settingsMonitoring.turso.sectionTitle': 'Storage architecture',
  'settingsMonitoring.turso.sectionDesc':
    'How Web.Casa 2.0 persists host metrics, proxy request logs, container logs, and alert rules.',
  'settingsMonitoring.turso.cardTitle': 'Embedded Turso (SQLite) engine',
  'settingsMonitoring.turso.cardDesc':
    'Web.Casa 2.0 runs as a single self-contained binary backed by embedded Turso (SQLite) — no external time-series database cluster required.',
  'settingsMonitoring.turso.activeBadge': 'Active: Embedded Turso (SQLite)',
  'settingsMonitoring.turso.logsSectionTitle': 'Proxy & container logs',
  'settingsMonitoring.turso.logsSectionDesc':
    'Retention windows and per-container ingestion budgets for HTTP proxy requests and container stdout/stderr.',
  'settingsMonitoring.turso.retentionDesc':
    'Configure how long sampled host/container metrics and request logs are retained in local storage before automatic pruning.',

  // Account page - residual forms & MFA dialogs
  'account.err.nameMin': 'Name must be at least 2 characters',
  'account.err.invalidEmail': 'Invalid email address',
  'account.err.codeSixDigits': 'Code must be 6 digits',
  'account.err.codeOrRecovery': 'Enter a 6-digit code or a recovery code',
  'account.toast.updateFailed': 'Failed to update account',
  'account.toast.updated': 'Account updated successfully',
  'account.toast.passwordFailed': 'Failed to change password',
  'account.toast.passwordChanged': 'Password changed successfully',
  'account.toast.mfaSetupFailed': 'Failed to setup MFA',
  'account.toast.mfaEnableFailed': 'Failed to enable MFA',
  'account.toast.mfaEnabled': 'MFA enabled successfully',
  'account.toast.mfaDisableFailed': 'Failed to disable MFA',
  'account.toast.mfaDisabled': 'MFA disabled successfully',
  'account.field.name': 'Name',
  'account.field.email': 'Email',
  'account.mfa.confirmIdentityTitle': 'Confirm identity to setup 2FA',
  'account.mfa.confirmIdentityDesc':
    'Enter your current password to begin two-factor authentication setup. If your account uses SSO and has no local password, leave this field empty.',
  'account.mfa.currentPasswordLabel': 'Current password',
  'account.mfa.currentPasswordPlaceholder': 'Enter current password',
  'account.mfa.setupDialogTitle': 'Set up two-factor authentication',
  'account.mfa.setupDialogDesc':
    'Scan the QR code with your authenticator app and enter the verification code below.',
  'account.mfa.qrAlt': 'QR Code for 2FA',
  'account.mfa.manualEntryHint':
    "If you can't scan the QR code, enter this code manually:",
  'account.mfa.recoveryCodesTitle': 'Recovery codes',
  'account.mfa.recoveryCodesDesc':
    'Save these somewhere secure before enabling MFA. Each code can be used once.',
  'account.mfa.recoveryCodesUnavailable':
    'Recovery codes could not be prepared. Close this dialog and restart MFA setup.',
  'account.mfa.verificationCodeLabel': 'Verification Code',
  'account.mfa.verificationCodePlaceholder': 'Enter 6-digit code',
  'account.mfa.verifyAndEnable': 'Verify and enable',
  'account.mfa.disableDialogTitle': 'Disable two-factor authentication',
  'account.mfa.disableDialogDesc':
    'Enter a code from your authenticator app, or one of your recovery codes, to confirm disabling two-factor authentication. This will make your account less secure.',
  'account.mfa.disableCodePlaceholder': '6-digit code or recovery code',
  'account.mfa.disableConfirm': 'Disable 2FA',
} as const
