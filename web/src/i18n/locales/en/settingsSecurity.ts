// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enSettingsSecurity = {
  // Authentication / SSO providers list
  'settingsAuth.pageTitle': 'Authentication',
  'settingsAuth.description':
    'OIDC provider configuration. Add as many providers as you need — each one shows up as its own button on the login screen when enabled.',
  'settingsAuth.addProvider': 'Add SSO provider',
  'settingsAuth.resource': 'SSO providers',
  'settingsAuth.cardTitle': 'SSO providers',
  'settingsAuth.cardDescription':
    'Password login keeps working alongside any SSO provider you add.',
  'settingsAuth.emptyTitle': 'No SSO providers configured',
  'settingsAuth.emptyDescription':
    'Connect Okta, Auth0, Keycloak, Azure AD, or any OIDC-compatible IdP.',
  'settingsAuth.managedByCloudBadge': 'System-managed',
  'settingsAuth.managedByCloudTooltip':
    'This SSO provider is managed externally and cannot be removed here.',
  'settingsAuth.disabledBadge': 'Disabled',
  'settingsAuth.editProviderAria': 'Edit {{name}}',
  'settingsAuth.managedByCloudAria': '{{name}} is system-managed',
  'settingsAuth.disableProviderAria': 'Disable {{name}}',
  'settingsAuth.enableProviderAria': 'Enable {{name}}',
  'settingsAuth.providerActionsAria': 'Provider actions',
  'settingsAuth.viewAction': 'View',
  'settingsAuth.configureAction': 'Configure',
  'settingsAuth.openProviderAria': 'Open {{name}}',
  'settingsAuth.toast.updateFailed': 'Failed to update SSO provider',
  'settingsAuth.toast.removed': 'SSO provider removed',
  'settingsAuth.toast.deleteFailed': 'Failed to delete SSO provider',
  'settingsAuth.delete.resourceType': 'SSO provider',
  'settingsAuth.delete.consequences':
    'Users that signed in through it will no longer be able to use SSO. Their Web.Casa accounts stay intact and can fall back to password login.',
  'settingsAuth.delete.confirmLabel': 'Delete provider',

  // OIDC templates, form, create, detail, role mappings
  'settingsOidc.template.generic.name': 'Generic OIDC',
  'settingsOidc.template.generic.short': 'Generic',
  'settingsOidc.template.generic.description':
    'Any OpenID Connect provider with standard claims',
  'settingsOidc.template.okta.name': 'Okta',
  'settingsOidc.template.okta.description':
    'Okta Workforce Identity with groups scope',
  'settingsOidc.template.auth0.name': 'Auth0',
  'settingsOidc.template.auth0.description':
    'Auth0 tenant with custom role/group claims',
  'settingsOidc.template.keycloak.name': 'Keycloak',
  'settingsOidc.template.keycloak.description': 'Self-hosted Keycloak realm',
  'settingsOidc.template.google.name': 'Google',
  'settingsOidc.template.google.description':
    'Google OAuth — email/profile only, no group mapping',
  'settingsOidc.template.azureAd.name': 'Azure AD',
  'settingsOidc.template.azureAd.description':
    'Microsoft Entra ID (Azure AD) OIDC',
  'settingsOidc.template.tempsCloud.short': 'Managed OIDC',
  'settingsOidc.placeholder.oktaName': 'Okta — Production',
  'settingsOidc.placeholder.auth0Name': 'Auth0 — Production',
  'settingsOidc.placeholder.keycloakName': 'Keycloak — Production',
  'settingsOidc.placeholder.googleName': 'Google Workspace',
  'settingsOidc.placeholder.azureAdName': 'Azure AD — Production',
  'settingsOidc.placeholder.genericName': 'My SSO Provider',

  'settingsOidc.validation.required': '{{field}} is required',
  'settingsOidc.form.section1Title': '1. Provider',
  'settingsOidc.form.nameLabel': 'Name',
  'settingsOidc.form.protocolLabel': 'Protocol',
  'settingsOidc.form.protocolValue': 'OpenID Connect (OIDC)',
  'settingsOidc.form.templateLabel': 'Template',
  'settingsOidc.form.templateHelp':
    'Picks sensible defaults for scopes and claim names. You can still override below.',
  'settingsOidc.form.enabledLabel': 'Enabled',
  'settingsOidc.form.enabledHelp':
    'Disabled providers are hidden from the login screen.',
  'settingsOidc.form.section2Title': '2. Connection',
  'settingsOidc.form.section2DescPrefix':
    'Issuer URL is required; the rest of the metadata is fetched via ',
  'settingsOidc.form.section2DescSuffix': '.',
  'settingsOidc.form.issuerLabel': 'Issuer URL',
  'settingsOidc.form.clientIdLabel': 'Client ID',
  'settingsOidc.form.clientSecretLabel': 'Client secret',
  'settingsOidc.form.clientSecretEditPlaceholder':
    'Leave blank to keep current secret',
  'settingsOidc.form.redirectUrlLabel': 'Redirect URL',
  'settingsOidc.form.copy': 'Copy',
  'settingsOidc.form.redirectUrlHelp':
    'Register this URL in your IdP application settings.',
  'settingsOidc.form.scopesLabel': 'Scopes (space-separated)',
  'settingsOidc.form.defaultRoleLabel': 'Default role',
  'settingsOidc.form.roleUserUpper': 'USER',
  'settingsOidc.form.roleAdminUpper': 'ADMIN',
  'settingsOidc.form.roleClaimLabel': 'Role claim',
  'settingsOidc.form.groupClaimLabel': 'Group claim',
  'settingsOidc.form.section3Title': '3. User access',
  'settingsOidc.form.jitLabel': 'Auto-provision (default)',
  'settingsOidc.form.jitHelp':
    'Create Web.Casa users automatically on first SSO login.',
  'settingsOidc.form.trustEmailLabelPrefix': 'Trust IdP email without ',
  'settingsOidc.form.trustEmailLabelSuffix': ' claim',
  'settingsOidc.form.trustEmailHelpPrefix':
    'Enable only for corporate IdPs where an admin controls user provisioning — e.g. Okta Org Authorization Server, Azure AD, internal SSO. ',
  'settingsOidc.form.trustEmailHelpStrong': 'Do not enable',
  'settingsOidc.form.trustEmailHelpSuffix':
    ' for public IdPs that allow self-signup (Auth0 social logins, Google consumer accounts).',
  'settingsOidc.form.trustEmailRiskPrefix':
    'Security risk: if an attacker can register ',
  'settingsOidc.form.trustEmailRiskSuffix':
    " at the IdP without verifying it, they can take over the victim's existing Web.Casa account on first SSO login.",
  'settingsOidc.form.managedByCloudFooter':
    'This provider is managed externally. Its connection settings cannot be changed here.',
  'settingsOidc.form.saving': 'Saving...',

  'settingsOidc.create.pageTitle': 'Add SSO provider',
  'settingsOidc.create.description':
    'Connect an OpenID Connect provider, then choose how new users gain access. Client secrets are encrypted at rest.',
  'settingsOidc.create.backAria': 'Back to authentication settings',
  'settingsOidc.create.cardTitle': 'SSO provider form',
  'settingsOidc.create.cardDescription':
    'Start with the provider details. User access policy comes last.',
  'settingsOidc.create.savedToast': 'SSO provider saved',
  'settingsOidc.create.saveFailedToast': 'Failed to save SSO provider',

  'settingsOidc.detail.pageTitle': 'SSO provider',
  'settingsOidc.detail.breadcrumbFallback': 'Provider',
  'settingsOidc.detail.invalidTitle': 'Invalid provider',
  'settingsOidc.detail.invalidDescription':
    'The provider ID in the URL is not valid.',
  'settingsOidc.detail.backButton': 'Back to authentication',
  'settingsOidc.detail.resource': 'SSO provider',
  'settingsOidc.detail.notFoundTitle': 'Provider not found',
  'settingsOidc.detail.notFoundDescription':
    'The OIDC provider you requested does not exist or was deleted.',
  'settingsOidc.detail.editRequiredError':
    'Fill in name, issuer URL, and client ID',
  'settingsOidc.detail.connectionTitle': 'Connection',
  'settingsOidc.detail.connectionDescription':
    'Update connection settings, then test before enabling on the login screen.',
  'settingsOidc.detail.testing': 'Testing…',
  'settingsOidc.detail.testConnection': 'Test connection',
  'settingsOidc.detail.connectionOk': 'Connection OK',
  'settingsOidc.detail.connectionFailed': 'Connection failed',
  'settingsOidc.detail.connectionTestFailed': 'Connection test failed',
  'settingsOidc.detail.usersTitle': 'Users',
  'settingsOidc.detail.usersDescription':
    'Web.Casa accounts that have signed in through this provider. Newly provisioned users only appear after their first successful SSO login.',
  'settingsOidc.detail.usersLoadErrorTitle': 'Could not load users',
  'settingsOidc.detail.usersLoadErrorFallback': 'Failed to load users',
  'settingsOidc.detail.usersEmptyTitle': 'No users yet',
  'settingsOidc.detail.usersEmptyDescription':
    'Users will show up here after they sign in for the first time.',
  'settingsOidc.detail.usersScrollLabel':
    'Users who signed in through this provider, scrollable',
  'settingsOidc.detail.colUser': 'User',
  'settingsOidc.detail.colSubject': 'IdP subject',
  'settingsOidc.detail.colFirstSeen': 'First seen',
  'settingsOidc.detail.colStatus': 'Status',
  'settingsOidc.detail.badgeMfa': 'MFA',
  'settingsOidc.detail.badgeUnverified': 'Unverified',
  'settingsOidc.detail.usersPaginationAria': 'Provider user pagination',

  'settingsOidc.roleMappings.title': 'Group → role mapping',
  'settingsOidc.roleMappings.descPrefix':
    'IdP groups from the configured group claim are matched in priority order; first match wins. Use ',
  'settingsOidc.roleMappings.descSuffix':
    ' as a fallback for any user. Unmatched users fall back to the provider default role ({{defaultRole}}).',
  'settingsOidc.roleMappings.loading': 'Loading role mappings...',
  'settingsOidc.roleMappings.empty':
    'No rules yet. Users will receive the default role ({{defaultRole}}) unless the IdP sends a matching roles claim.',
  'settingsOidc.roleMappings.removeAria': 'Remove rule',
  'settingsOidc.roleMappings.priorityLabel': 'Priority',
  'settingsOidc.roleMappings.idpGroupLabel': 'IdP group',
  'settingsOidc.roleMappings.idpGroupPlaceholder':
    'webcasa-admins (or * for any)',
  'settingsOidc.roleMappings.roleLabel': 'Role',
  'settingsOidc.roleMappings.roleAdmin': 'admin',
  'settingsOidc.roleMappings.roleUser': 'user',
  'settingsOidc.roleMappings.priorityWholeNumber':
    'Priority must be a whole number (got {{value}})',
  'settingsOidc.roleMappings.toastAdded': 'Added rule: {{group}} → {{role}}',
  'settingsOidc.roleMappings.toastAddFailed': 'Failed to add rule',
  'settingsOidc.roleMappings.toastRemoved': 'Rule removed',
  'settingsOidc.roleMappings.toastDeleteFailed': 'Failed to delete rule',
  'settingsOidc.roleMappings.deleteResourceType': 'role mapping rule',
  'settingsOidc.roleMappings.deleteVerb': 'Remove',
  'settingsOidc.roleMappings.deleteConsequences':
    'Users in the IdP group "{{group}}" will no longer be granted the {{role}} role by this rule; their role is re-evaluated on next sign-in against the remaining rules and the provider default ({{defaultRole}}).',

  // Admin Gate
  'adminGate.resource': 'Admin access gate',
  'adminGate.toastUpdated': 'Admin gate updated',
  'adminGate.toastUpdateFailed': 'Failed to update admin gate',
  'adminGate.envTitle': 'Managed by environment variables',
  'adminGate.envDescSuffix':
    ' are set on the process — the lists below are read-only. Unset those env vars and restart the server to manage the gate from this page.',
  'adminGate.openTitle': 'The console answers on any hostname and address',
  'adminGate.openLead':
    'Anyone who reaches this server, including by its IP address, gets the login page. ',
  'adminGate.openRestrictPrefix': 'Restrict it to ',
  'adminGate.openRestrictSuffix': ', the hostname you are using now.',
  'adminGate.openNoHostHint':
    'Open the console through its domain name to restrict it to that hostname, or add allowed IPs below.',
  'adminGate.onlyAnswerOn': 'Only answer on {{host}}',
  'adminGate.saveFirstHint':
    'Save the edits below first; this shortcut would replace them.',
  'adminGate.allowedIpsLabel': 'Allowed IPs / CIDRs',
  'adminGate.allowedIpsHelp':
    'One entry per line. Leave empty to allow any source.',
  'adminGate.allowedHostsLabel': 'Allowed host headers',
  'adminGate.allowedHostsHelp':
    'One hostname per line. Port is stripped. Leave empty to accept any Host header.',
  'adminGate.xffLabelPrefix': 'Trust ',
  'adminGate.xffLabelSuffix': ' from loopback',
  'adminGate.xffHelp':
    'When enabled, the gate uses the leftmost XFF entry as the client IP — but only when the immediate peer is loopback (127.0.0.0/8 or ::1). Required when the admin listener sits behind a local reverse proxy. External clients cannot spoof XFF.',
  'adminGate.saving': 'Saving...',

  // Security page, security headers, trusted proxy ranges & JA4
  'settingsSecurity.pageTitle': 'Security',
  'settingsSecurity.loadingLabel': 'Loading security settings',
  'settingsSecurity.savedToast': 'Security settings saved',
  'settingsSecurity.adminGateTitle': 'Admin access gate',
  'settingsSecurity.adminGateDesc':
    'Choose which hostnames and IP addresses can reach the console',
  'settingsSecurity.shieldTitle': 'Shield',
  'settingsSecurity.shieldDesc':
    'Blocklists, exploit probes and learned attackers, for every service',
  'settingsSecurity.responsePrivacyTitle': 'Response privacy',
  'settingsSecurity.exposeBrandingLabel': 'Show Web.Casa branding in responses',
  'settingsSecurity.exposeBrandingHelp':
    'When off, omits proxy-added branding, keeping required protocol names and license notices. Existing policies for application headers still apply.',
  'settingsSecurity.tlsPqcTitle': 'Post-Quantum TLS Key Exchange (Hybrid PQC)',
  'settingsSecurity.tlsPqcDesc':
    'Configure the TLS 1.3 key-exchange group policy for the built-in HTTPS listener (saved policy; takes effect after proxy restart)',
  'settingsSecurity.tlsPqcPreferredLabel':
    'Prefer hybrid post-quantum key exchange (X25519MLKEM768 with classical fallback)',
  'settingsSecurity.tlsPqcHelp':
    'When enabled, the built-in HTTPS listener prefers X25519MLKEM768 / SecP256r1MLKEM768 for modern browsers and clients while seamlessly falling back to X25519 / P-256 / P-384 for older clients. Disabling it (downgrading to classical curves only) requires an instance administrator and should only be used to troubleshoot legacy middleboxes. Restart the proxy process for changes to take effect; if an external proxy terminates TLS, this applies only to Web.Casa’s built-in HTTPS listener.',
  'settingsSecurity.proxyClientIpTitle': 'Proxy client IP',
  'settingsSecurity.proxyClientIpDesc':
    'Choose when Web.Casa trusts forwarding headers from a local reverse proxy',
  'settingsSecurity.trustLoopbackLabel':
    'Trust forwarded client IP from loopback',
  'settingsSecurity.trustLoopbackHelp':
    'Enable only when your reverse proxy connects to Web.Casa over loopback and overwrites X-Real-IP and either overwrites X-Forwarded-For with the actual client address or appends it as the final entry. Otherwise, clients may spoof their IP in analytics and IP-based controls. Changes reach proxy processes within a few seconds.',
  'settingsSecurity.trustedProxyCidrsLabel':
    'Trusted proxy addresses and CIDRs',
  'settingsSecurity.trustedProxyCidrsHelp':
    'One address or range per line, up to 64. Leave empty when clients connect directly. Only list proxies you operate and configure to append or overwrite X-Forwarded-For. Web.Casa walks trusted hops from right to left and ignores addresses before the first untrusted hop. Changes are audited and reach every process within a few seconds.',
  'settingsSecurity.ja4HeaderLabel': 'JA4 fingerprint header (optional)',
  'settingsSecurity.ja4HeaderHelp':
    'Your reverse proxy ends TLS, so Web.Casa cannot fingerprint the visitor itself. If the proxy computes the visitor\'s JA4 and overwrites a header with it, name that header here; the name must contain "ja4". Web.Casa reads it only from the trusted loopback proxy and removes it before requests reach your apps.',
  'settingsSecurity.trustedPrivateNetworksTitle': 'Trusted private networks',
  'settingsSecurity.trustedPrivateNetworksDesc':
    'Let webhooks, notifications, uptime checks, AI providers, self-hosted git, OIDC and importers reach services on your private network',
  'settingsSecurity.trustedPrivateNetworksLabel':
    'Networks (one CIDR or IP address per line)',
  'settingsSecurity.trustedPrivateNetworksHelp1':
    'By default Web.Casa refuses to send requests to private, loopback and CGNAT addresses so a project member cannot use a webhook URL to probe your internal network. List the networks that host services you want to reach, such as an internal webhook receiver, a model server or a Git server. Only private ranges are accepted (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 127.0.0.0/8, 100.64.0.0/10, fc00::/7, ::1). Cloud metadata endpoints stay blocked.',
  'settingsSecurity.trustedPrivateNetworksHelp2Prefix':
    'This list applies to every outbound feature at once. Prefer single-address entries (a bare IP, ',
  'settingsSecurity.trustedPrivateNetworksHelp2Mid': ' or ',
  'settingsSecurity.trustedPrivateNetworksHelp2Suffix':
    ') over whole subnets. To reach just one self-hosted AI model server, trust its address on its AI provider key instead (AI Gateway → Self-hosted provider → “Trust this private address for this key only”); that does not widen this list.',
  'settingsSecurity.trustedPrivateNetworksWarnTitle':
    'Everyone who can configure a URL gains access',
  'settingsSecurity.trustedPrivateNetworksWarnDesc':
    'Any project member who can create a webhook, uptime check or AI provider can make Web.Casa send requests into these networks. Keep them narrow, and avoid trusting the network your Web.Casa database or Docker API listens on. Loopback (127.0.0.0/8) reaches the Web.Casa host itself. Changes are audit-logged and reach every Web.Casa process within a few seconds.',

  'settingsSecurity.proxyRanges.tooMany':
    'Use at most 64 trusted proxy addresses or ranges.',
  'settingsSecurity.proxyRanges.invalidEntry':
    'Enter a valid IP address or CIDR: {{entry}}',
  'settingsSecurity.proxyRanges.invalidPrefix':
    'Use a prefix from 1 to {{max}}: {{entry}}',
  'settingsSecurity.proxyRanges.mappedAll':
    'A mapped /96 trusts every IPv4 address. Specify narrower proxy ranges.',
  'settingsSecurity.ja4.invalidToken':
    'Not a valid header name: no spaces, colons or other separators',
  'settingsSecurity.ja4.mustContainJa4':
    'The header name must contain "ja4", for example x-ja4',
  'settingsSecurity.ja4.invalidFallback': 'Invalid header',

  'settingsSecurity.headers.title': 'Security headers',
  'settingsSecurity.headers.description':
    'Configure HTTP security headers for all deployments',
  'settingsSecurity.headers.enableLabel': 'Enable security headers',
  'settingsSecurity.headers.enableDesc':
    'Apply security headers to HTTP responses',
  'settingsSecurity.headers.presetLabel': 'Security preset',
  'settingsSecurity.headers.presetPlaceholder': 'Select preset',
  'settingsSecurity.headers.presetHelp':
    'Choose a preset or customize individual headers',
  'settingsSecurity.headers.optionStrict': 'Strict - Maximum security',
  'settingsSecurity.headers.optionModerate': 'Moderate - Balanced security',
  'settingsSecurity.headers.optionPermissive':
    'Permissive - Development friendly',
  'settingsSecurity.headers.optionCustom': 'Custom - Manual configuration',
  'settingsSecurity.headers.optionDisabled': 'Disabled',
  'settingsSecurity.headers.cspLabel': 'Content security policy',
  'settingsSecurity.headers.cspHelp':
    'Control which resources can be loaded on your site',
  'settingsSecurity.headers.preset.strict.title': '🔒 Maximum Security',
  'settingsSecurity.headers.preset.strict.description':
    'Most restrictive configuration for high-security production environments.',
  'settingsSecurity.headers.preset.strict.detail1':
    'CSP: Very restrictive - only allows resources from same origin',
  'settingsSecurity.headers.preset.strict.detail2':
    'X-Frame-Options: DENY - prevents clickjacking attacks',
  'settingsSecurity.headers.preset.strict.detail3':
    'Referrer-Policy: no-referrer - minimal referrer information',
  'settingsSecurity.headers.preset.strict.detail4':
    'Permissions-Policy: Disables most browser features by default',
  'settingsSecurity.headers.preset.strict.detail5':
    'Best for: Production apps with full control over all resources',
  'settingsSecurity.headers.preset.moderate.title': '⚖️ Balanced Security',
  'settingsSecurity.headers.preset.moderate.description':
    'Balanced approach between security and functionality for most production apps.',
  'settingsSecurity.headers.preset.moderate.detail1':
    'CSP: Allows inline scripts with nonces/hashes and certain external domains',
  'settingsSecurity.headers.preset.moderate.detail2':
    'X-Frame-Options: SAMEORIGIN - allows framing from same origin',
  'settingsSecurity.headers.preset.moderate.detail3':
    'Referrer-Policy: strict-origin-when-cross-origin - balanced sharing',
  'settingsSecurity.headers.preset.moderate.detail4':
    'Permissions-Policy: Selective feature restrictions',
  'settingsSecurity.headers.preset.moderate.detail5':
    'Best for: Production apps with third-party integrations (analytics, CDNs)',
  'settingsSecurity.headers.preset.permissive.title': '🛠️ Development Friendly',
  'settingsSecurity.headers.preset.permissive.description':
    'Relaxed security headers for local development and testing environments.',
  'settingsSecurity.headers.preset.permissive.detail1':
    'CSP: Very permissive - allows unsafe-inline and unsafe-eval for debugging',
  'settingsSecurity.headers.preset.permissive.detail2':
    'X-Frame-Options: May be disabled or set to SAMEORIGIN',
  'settingsSecurity.headers.preset.permissive.detail3':
    'Allows hot-reload, eval() for debugging tools',
  'settingsSecurity.headers.preset.permissive.detail4':
    'Easier integration with third-party development tools',
  'settingsSecurity.headers.preset.permissive.detail5':
    'Best for: Local development and testing environments only',
  'settingsSecurity.headers.preset.custom.title': '⚙️ Custom Configuration',
  'settingsSecurity.headers.preset.custom.description':
    'Manually configure each security header with custom values.',
  'settingsSecurity.headers.preset.custom.detail1':
    'Full control over each header value',
  'settingsSecurity.headers.preset.custom.detail2':
    'Define your own Content Security Policy',
  'settingsSecurity.headers.preset.custom.detail3':
    'Configure frame options, referrer policy, and more',
  'settingsSecurity.headers.preset.custom.detail4':
    'Best for: Specific security requirements or compliance needs (PCI-DSS, SOC 2)',
  'settingsSecurity.headers.preset.disabled.title': '❌ Disabled',
  'settingsSecurity.headers.preset.disabled.description':
    'No security headers applied - use only for debugging. Never use in production.',
  'settingsSecurity.headers.preset.disabled.detail1':
    'No HTTP security header protection',
  'settingsSecurity.headers.preset.disabled.detail2':
    'Application runs without any security headers',
  'settingsSecurity.headers.preset.disabled.detail3':
    'Vulnerable to XSS, clickjacking, and other attacks',
  'settingsSecurity.headers.preset.disabled.detail4':
    '⚠️ Warning: Only for local development or debugging',
  'settingsSecurity.rateLimiting.title': 'Rate limiting',
  'settingsSecurity.ipAccess.title': 'IP access control',
  'settingsSecurity.ipAccess.description':
    'Allow or block access by IP address and network range',

  // Shield platform settings & proposals
  'settingsShield.platform.updateErrorTitle':
    'Failed to update Shield settings',
  'settingsShield.platform.toastEnabled':
    'Shield now proposes blocks from attacks across all services',
  'settingsShield.platform.toastDisabled':
    'Shield no longer learns from attacks',
  'settingsShield.platform.intro':
    'Shield checks every request against public blocklists, known exploit probes and the entries below. Each service chooses what Shield does with those verdicts, from only recording them to blocking and challenging, in its own Security settings.',
  'settingsShield.platform.resource': 'Shield settings',
  'settingsShield.platform.loadingAria': 'Loading Shield settings',
  'settingsShield.platform.learnLabel':
    'Learn from attacks across all services',
  'settingsShield.platform.learnHelp':
    'Shield proposes blocking an address that sends exploit probes to one service, for 7 days, and challenging one that fails or abandons three challenges within an hour, for 24 hours. A proposal applies on every service only once you approve it. Off, Shield proposes nothing and acts only on the lists and your entries.',
  'settingsShield.platform.proposalsHeading': 'Proposals',
  'settingsShield.platform.entriesHeading': 'Platform entries',
  'settingsShield.platform.summaryUnknown':
    'What Shield learned waits for your approval before it applies.',
  'settingsShield.platform.summaryEmpty':
    'Nothing waits for review. What Shield learns waits for your approval before it applies.',
  'settingsShield.platform.summaryPendingOne':
    '{{count}} proposal waits for review. Nothing Shield learns applies until you approve it.',
  'settingsShield.platform.summaryPendingOther':
    '{{count}} proposals wait for review. Nothing Shield learns applies until you approve it.',
  'settingsShield.platform.reviewProposals': 'Review proposals',

  'settingsShield.proposals.pageTitle': 'Shield proposals',
  'settingsShield.proposals.description':
    'What Shield learned from attacks across your services. A proposal applies only once you approve it, then on every service in selective and attack mode until it expires.',
  'settingsShield.proposals.filter.pending': 'Pending',
  'settingsShield.proposals.filter.approved': 'Approved',
  'settingsShield.proposals.filter.rejected': 'Rejected',
  'settingsShield.proposals.filter.all': 'All',
  'settingsShield.proposals.status.pending': 'pending',
  'settingsShield.proposals.status.approved': 'approved',
  'settingsShield.proposals.status.rejected': 'rejected',
  'settingsShield.proposals.verdict.block': 'block',
  'settingsShield.proposals.verdict.challenge': 'challenge',
  'settingsShield.proposals.verdict.allow': 'allow',
  'settingsShield.proposals.empty.pending':
    'Nothing waits for review. When an address sends exploit probes or keeps failing challenges, Shield proposes acting on it here.',
  'settingsShield.proposals.empty.approved':
    'No approved proposal applies right now.',
  'settingsShield.proposals.empty.rejected':
    'No rejected proposal is kept right now.',
  'settingsShield.proposals.empty.all':
    'Shield has proposed nothing that is still current.',
  'settingsShield.proposals.approveErrorTitle':
    'Failed to approve the proposal',
  'settingsShield.proposals.rejectErrorTitle': 'Failed to reject the proposal',
  'settingsShield.proposals.approveToastBlocked':
    '{{subject}} is blocked on every service in selective and attack mode',
  'settingsShield.proposals.approveToastChallenged':
    '{{subject}} is challenged on every service in selective and attack mode',
  'settingsShield.proposals.rejectToast':
    'Rejected the proposal for {{subject}}',
  'settingsShield.proposals.col.subject': 'Subject',
  'settingsShield.proposals.col.proposes': 'Proposes',
  'settingsShield.proposals.col.why': 'Why',
  'settingsShield.proposals.col.lastSeen': 'Last seen',
  'settingsShield.proposals.col.expires': 'Expires',
  'settingsShield.proposals.col.decision': 'Decision',
  'settingsShield.proposals.kind.ja4': 'JA4 fingerprint',
  'settingsShield.proposals.kind.ip': 'Address',
  'settingsShield.proposals.events.one': '{{count}} event',
  'settingsShield.proposals.events.other': '{{count}} events',
  'settingsShield.proposals.approve': 'Approve',
  'settingsShield.proposals.reject': 'Reject',
  'settingsShield.proposals.approveAria': 'Approve {{subject}}',
  'settingsShield.proposals.rejectAria': 'Reject {{subject}}',
  'settingsShield.proposals.learningOffTitle': 'Learning is off',
  'settingsShield.proposals.learningOffPrefix':
    'Approved proposals do not apply, and Shield proposes nothing new, until you turn on ',
  'settingsShield.proposals.learningOffSuffix': '.',
  'settingsShield.proposals.searchPlaceholder': 'Address or fingerprint',
  'settingsShield.proposals.searchAria': 'Search proposals',
  'settingsShield.proposals.filterAria': 'Show proposals',
  'settingsShield.proposals.resource': 'Shield proposals',
  'settingsShield.proposals.emptyTitleFiltered': 'No proposals match',
  'settingsShield.proposals.emptyTitlePending': 'No proposals to review',
  'settingsShield.proposals.emptyTitleOther': 'No proposals',
  'settingsShield.proposals.emptyDescFiltered':
    'No proposal for an address or fingerprint containing “{{query}}”.',
  'settingsShield.proposals.clearSearch': 'Clear search',
  'settingsShield.proposals.paginationAria': 'Proposals pagination',
  'settingsShield.proposals.pageSizeAria': 'Proposals per page',

  // Rate limiting
  'settingsRateLimit.pageTitle': 'Rate limiting',
  'settingsRateLimit.loadingLabel': 'Loading rate limiting settings',
  'settingsRateLimit.savedToast': 'Rate limiting settings saved',
  'settingsRateLimit.sectionTitle': 'Requests per IP',
  'settingsRateLimit.description':
    'Limit how many requests each IP address can make',
  'settingsRateLimit.enableLabel': 'Enable rate limiting',
  'settingsRateLimit.enableHelp': 'Limit requests per IP address',
  'settingsRateLimit.maxPerMinuteLabel': 'Max requests per minute',
  'settingsRateLimit.maxPerMinuteHelp':
    'Maximum requests allowed per IP per minute',
  'settingsRateLimit.maxPerHourLabel': 'Max requests per hour',
  'settingsRateLimit.maxPerHourHelp':
    'Maximum requests allowed per IP per hour',
  'settingsRateLimit.whitelistLabel': 'Whitelist IPs',
  'settingsRateLimit.whitelistHelp': 'IPs that bypass rate limiting',
  'settingsRateLimit.whitelistItemAria': 'Whitelisted IP {{index}}',
  'settingsRateLimit.whitelistPlaceholder': '192.168.1.1 or 10.0.0.0/24',
  'settingsRateLimit.removeIpAria': 'Remove IP address',
  'settingsRateLimit.addWhitelist': 'Add whitelist IP',

  // IP access control
  'settingsIpAccess.validation.ipRequired': 'IP address is required',
  'settingsIpAccess.validation.actionRequired': 'Action is required',
  'settingsIpAccess.confirm.broadRangeTitle':
    'Block this much of the internet?',
  'settingsIpAccess.confirm.broadRangeAction': 'Block anyway',
  'settingsIpAccess.confirm.lockoutTitle': 'This rule would lock you out',
  'settingsIpAccess.confirm.lockoutAction': 'Block my address anyway',
  'settingsIpAccess.confirm.createDetailFallback':
    'This rule needs confirmation.',
  'settingsIpAccess.confirm.editDetailFallback':
    'This change needs confirmation.',
  'settingsIpAccess.confirm.keepEditing': 'Keep editing',
  'settingsIpAccess.toast.created':
    'IP access control rule created successfully',
  'settingsIpAccess.toast.createFailed':
    'Failed to create IP access control rule',
  'settingsIpAccess.toast.updated':
    'IP access control rule updated successfully',
  'settingsIpAccess.toast.updateFailed':
    'Failed to update IP access control rule',
  'settingsIpAccess.toast.deleted':
    'IP access control rule deleted successfully',
  'settingsIpAccess.toast.deleteFailed':
    'Failed to delete IP access control rule',
  'settingsIpAccess.addRule': 'Add IP rule',
  'settingsIpAccess.adminOnlyAction': 'add, edit or remove IP rules',
  'settingsIpAccess.resource': 'IP access control rules',
  'settingsIpAccess.blockedHeading': 'Blocked IPs ({{count}})',
  'settingsIpAccess.blockedHelp':
    'IPs that are completely blocked from accessing Web.Casa',
  'settingsIpAccess.blockedEmpty': 'No blocked IPs configured',
  'settingsIpAccess.allowedHeading': 'Allowed IPs ({{count}})',
  'settingsIpAccess.allowedHelp':
    'IPs that are explicitly allowed (useful with default deny policies)',
  'settingsIpAccess.allowedEmpty': 'No allowed IPs configured',
  'settingsIpAccess.editRuleAria': 'Edit rule',
  'settingsIpAccess.deleteRuleAria': 'Delete rule',
  'settingsIpAccess.createDialogTitle': 'Add IP access control rule',
  'settingsIpAccess.createDialogDesc':
    'Block or allow specific IPs from accessing your platform',
  'settingsIpAccess.editDialogTitle': 'Edit IP access control rule',
  'settingsIpAccess.editDialogDesc': 'Update the IP address, action, or reason',
  'settingsIpAccess.ipLabel': 'IP address',
  'settingsIpAccess.ipPlaceholder':
    '192.168.1.1, 10.0.0.0/24, or 2001:db8::/32',
  'settingsIpAccess.ipHelp':
    'Supports IPv4 and IPv6 addresses, and CIDR notation',
  'settingsIpAccess.actionLabel': 'Action',
  'settingsIpAccess.actionBlock': 'Block',
  'settingsIpAccess.actionAllow': 'Allow',
  'settingsIpAccess.reasonLabel': 'Reason (Optional)',
  'settingsIpAccess.reasonPlaceholder': 'Why is this IP being blocked/allowed?',
  'settingsIpAccess.creating': 'Creating...',
  'settingsIpAccess.createSubmit': 'Create Rule',
  'settingsIpAccess.updating': 'Updating...',
  'settingsIpAccess.updateSubmit': 'Update Rule',
  'settingsIpAccess.deleteAllowType': 'IP allow rule',
  'settingsIpAccess.deleteBlockType': 'IP block rule',
  'settingsIpAccess.deleteAllowConsequences':
    'The rule will no longer be enforced at the proxy; this address is no longer explicitly allowed.',
  'settingsIpAccess.deleteBlockConsequences':
    'The rule will no longer be enforced at the proxy; this address will no longer be blocked.',

  // On-demand TLS
  'settingsTls.pageTitle': 'On-demand TLS',
  'settingsTls.description':
    "Issue a Let's Encrypt certificate the first time a routed hostname is requested over HTTPS. Every attempt is listed under Certificates.",
  'settingsTls.validation.zone':
    'Enter a bare domain such as apps.example.com, without a scheme, port, path or wildcard',
  'settingsTls.validation.wholeRange':
    'Must be a whole number from {{min}} to {{max}}',
  'settingsTls.mode.httpTitle': 'Serve over HTTP',
  'settingsTls.mode.httpDesc':
    'Per-deployment URLs answer on plain HTTP. They never get a certificate of their own.',
  'settingsTls.mode.redirectTitle': 'Redirect to the environment URL',
  'settingsTls.mode.redirectDesc':
    'Per-deployment URLs redirect (308) to the stable environment URL, which does get a certificate.',
  'settingsTls.toast.savedTitle': 'On-demand TLS saved',
  'settingsTls.toast.savedDesc':
    'Restart Web.Casa to apply the switch, zone and limits. The deployment URL mode applies right away.',
  'settingsTls.loadErrorTitle': 'Could not load on-demand TLS settings',
  'settingsTls.loadErrorFallback': 'The settings request failed.',
  'settingsTls.loadErrorPermission':
    'Reading them needs permission to read platform settings.',
  'settingsTls.group.issuanceTitle': 'Issuance',
  'settingsTls.group.issuanceDescOn':
    'Saved state: on. Changes apply after Web.Casa restarts.',
  'settingsTls.group.issuanceDescOff':
    'Saved state: off. Changes apply after Web.Casa restarts.',
  'settingsTls.enabledLabel': 'Issue certificates on demand',
  'settingsTls.enabledHelp':
    'Only stable hostnames get a certificate: environment URLs and the console. Per-deployment URLs never do.',
  'settingsTls.blockersTitle': 'Issuance will not start yet',
  'settingsTls.blocker.loopbackMessage':
    "The external URL points at {{host}}, a loopback address. Let's Encrypt cannot reach it to complete the HTTP-01 challenge, so the proxy keeps on-demand TLS off.",
  'settingsTls.blocker.loopbackFix': 'Change the external URL',
  'settingsTls.blocker.noZoneMessage':
    'No zone is set and none can be derived: the external URL is not a *.sslip.io address and the preview domain is not a public domain. Enter the domain whose direct subdomains should receive certificates.',
  'settingsTls.blocker.noEmailMessage':
    "No Let's Encrypt contact email is set, so every issuance attempt fails.",
  'settingsTls.blocker.noEmailFix': 'Set the contact email',
  'settingsTls.zoneLabel': 'Zone',
  'settingsTls.zoneHelpPrefix':
    'Direct subdomains of this domain are eligible, for example ',
  'settingsTls.zoneHelpMid1': ' but not ',
  'settingsTls.zoneHelpMid2':
    '. Leave empty to use the external URL when it is a ',
  'settingsTls.zoneHelpMid3': ' address. ',
  'settingsTls.zoneEffective': 'Effective zone: {{zone}}.',
  'settingsTls.zoneNoneDerived':
    'No zone can be derived from the current external URL.',
  'settingsTls.group.limitsTitle': 'Limits',
  'settingsTls.group.limitsDesc':
    "Caps that keep a burst of new hostnames from exhausting the Let's Encrypt rate limit.",
  'settingsTls.maxConcurrentLabel': 'Concurrent issuances',
  'settingsTls.maxConcurrentHelp': '{{min}}–{{max}}. Default 3.',
  'settingsTls.hourlyCapLabel': 'Issuances per hour',
  'settingsTls.hourlyCapHelp':
    'Across all hostnames. {{min}}–{{max}}. Default 10.',
  'settingsTls.group.perDeploymentTitle': 'Per-deployment URLs',
  'settingsTls.group.perDeploymentDesc':
    'Applies to the next request; no restart needed.',

  // Build limits
  'settingsBuildLimits.pageTitle': 'Build limits',
  'settingsBuildLimits.loadingLabel': 'Loading build limits',
  'settingsBuildLimits.savedToast':
    'Build limits saved and applied. Cache limits take effect at the next nightly cleanup',
  'settingsBuildLimits.validation.between':
    'Must be between {{min}} and {{max}}',
  'settingsBuildLimits.validation.wholeNumber': 'Use a whole number',
  'settingsBuildLimits.validation.cpuRequired':
    'Enter a value; use 0 for 50% of host CPU.',
  'settingsBuildLimits.validation.memoryRequired':
    'Enter a value; use 0 for 50% of host memory.',
  'settingsBuildLimits.validation.wholeMb': 'Use a whole number of MB',
  'settingsBuildLimits.validation.cacheSizeRequired':
    'Enter a value; use 0 to disable the size cap.',
  'settingsBuildLimits.validation.wholeGb': 'Use a whole number of GB',
  'settingsBuildLimits.validation.wholeDays': 'Use a whole number of days',
  'settingsBuildLimits.group.capacityTitle': 'Build capacity',
  'settingsBuildLimits.group.capacityDesc':
    'Control-plane builds only. Worker nodes are not affected. Changes apply immediately: running builds finish with the limits they started with, queued and new builds use the new ones.',
  'settingsBuildLimits.maxConcurrentLabel': 'Max concurrent builds',
  'settingsBuildLimits.maxConcurrentHelp':
    'Additional builds queue. Min 1, max 32. Default 2.',
  'settingsBuildLimits.cpuLabel': 'CPU per build (cores)',
  'settingsBuildLimits.cpuHelp':
    'Legacy builder only; ignored by BuildKit. 0 uses 50% of host CPU.',
  'settingsBuildLimits.memoryLabel': 'Memory per build (MB)',
  'settingsBuildLimits.memoryHelp':
    'Ignored by BuildKit. 0 uses 50% of host memory; values above 2047 MB are capped at 2047 MB.',
  'settingsBuildLimits.group.cacheTitle': 'Build cache',
  'settingsBuildLimits.group.cacheDesc':
    'Docker keeps layers from earlier builds to speed up later ones. The nightly cleanup (2:00 UTC) keeps this cache bounded on this host; worker nodes use the defaults.',
  'settingsBuildLimits.cacheMaxGbLabel': 'Maximum cache size (GB)',
  'settingsBuildLimits.cacheMaxGbHelp':
    'Least recently used cache that no build is using is removed until the cache fits. 0 turns the size cap off. Default 10.',
  'settingsBuildLimits.cacheUnusedDaysLabel': 'Remove cache unused for (days)',
  'settingsBuildLimits.cacheUnusedDaysHelp':
    'Applies whatever the cache size. Min 1, max 365. Default 7.',

  // Request timeouts
  'settingsTimeouts.pageTitle': 'Request timeouts',
  'settingsTimeouts.loadingLabel': 'Loading request timeouts',
  'settingsTimeouts.savedToast':
    'Request timeouts saved — applies to the next request',
  'settingsTimeouts.group.defaultsTitle': 'Timeout defaults',
  'settingsTimeouts.hardCeilingLabel': 'Hard ceiling (seconds)',
  'settingsTimeouts.hardCeilingHelp':
    'No service/environment override, and no default below, can exceed this — but only applies once a timeout is actually configured. Min 5, max 86400 (24h). Default 600 (10m).',
  'settingsTimeouts.hardCeilingError': 'Must be between 5 and 86400 seconds',
  'settingsTimeouts.httpLabel': 'Regular HTTP (seconds)',
  'settingsTimeouts.httpHelp':
    'Non-streaming requests. 0 = no timeout (default).',
  'settingsTimeouts.sseLabel': 'SSE idle (seconds)',
  'settingsTimeouts.sseHelp':
    'Server-Sent Events streams. 0 = no timeout (default).',
  'settingsTimeouts.wsLabel': 'WebSocket idle (seconds)',
  'settingsTimeouts.wsHelp': 'WebSocket connections. 0 = no timeout (default).',
  'settingsTimeouts.zeroOrGreaterNoTimeoutError':
    'Must be 0 (no timeout) or greater',
  'settingsTimeouts.group.connectionTitle': 'Connection limit',
  'settingsTimeouts.maxConnLabel': 'Max concurrent connections',
  'settingsTimeouts.maxConnHelp':
    '0 = unlimited (default). Requests over the limit get an immediate 503 instead of queuing.',
  'settingsTimeouts.zeroOrGreaterUnlimitedError':
    'Must be 0 (unlimited) or greater',
  'settingsTimeouts.ceilings.title': 'Service override ceilings',
  'settingsTimeouts.ceilings.description':
    'Bound the resource and timeout overrides services and environments can configure',
  'settingsTimeouts.ceilings.introPart1': 'The two settings above are ',
  'settingsTimeouts.ceilings.introEmphasis': 'defaults',
  'settingsTimeouts.ceilings.introPart2':
    " — anyone who can edit a service or environment's Deployment Config can override them, including overriding them to unlimited. These ceilings bound those overrides. All three are off by default, so nothing changes until you set one, and holders of the Settings write permission are never blocked by them. An override that breaks a ceiling is rejected with an explanation, never silently reduced.",
  'settingsTimeouts.ceilings.introStrong':
    'Applied when a config is saved, not retroactively.',
  'settingsTimeouts.ceilings.introPart3':
    ' Setting a ceiling here does not change services that already exceed it — they keep running as configured until someone next edits them. Note also that the memory ceiling is per container, so a service with several replicas can still total more than the ceiling.',
  'settingsTimeouts.ceilings.maxMemoryLabel': 'Max memory limit (MB)',
  'settingsTimeouts.ceilings.maxMemoryHelp':
    '0 = no ceiling (default). When set, a service cannot request more than this, nor set its memory limit to unlimited.',
  'settingsTimeouts.ceilings.maxConnHelp':
    '0 = no ceiling (default). Bounds the per-service override of the connection limit above.',
  'settingsTimeouts.ceilings.zeroOrGreaterNoCeilingError':
    'Must be 0 (no ceiling) or greater',
  'settingsTimeouts.ceilings.allowUnlimitedLabel':
    'Allow services to disable timeouts',
  'settingsTimeouts.ceilings.allowUnlimitedHelp':
    'On by default. Turn it off to stop a service from setting its request, SSE, or WebSocket timeout to 0 — the value that opts out of the hard ceiling above entirely. Timeouts a service sets to a real number are already clamped to that ceiling.',

  // Service health checks
  'settingsHealthchecks.pageTitle': 'Service health checks',
  'settingsHealthchecks.loadingLabel': 'Loading health check defaults',
  'settingsHealthchecks.applyOnRecreate':
    'Healthcheck changes apply when the container is recreated.',
  'settingsHealthchecks.field.interval_secs': 'Interval',
  'settingsHealthchecks.field.start_interval_secs': 'Start interval',
  'settingsHealthchecks.field.start_period_secs': 'Start period',
  'settingsHealthchecks.field.timeout_secs': 'Timeout',
  'settingsHealthchecks.field.retries': 'Retries',
  'settingsHealthchecks.fieldWithSeconds': '{{label}} (s)',
  'settingsHealthchecks.source.service': 'This service',
  'settingsHealthchecks.source.instance_default': 'Instance default',
  'settingsHealthchecks.source.builtin': 'Built-in',
  'settingsHealthchecks.validation.wholeNumber':
    '{{label}} must be a whole number',
  'settingsHealthchecks.validation.rangeSeconds':
    '{{label}} must be between {{min}} and {{max}} seconds',
  'settingsHealthchecks.validation.rangeCount':
    '{{label}} must be between {{min}} and {{max}}',
  'settingsHealthchecks.validation.timeoutShorterThanInterval':
    'Timeout ({{timeout}}s) must be shorter than the interval ({{interval}}s)',
  'settingsHealthchecks.validation.firstCheckTooLate':
    'The first check comes {{firstCheck}}s in and may take {{timeout}}s, so it would end after the {{wait}}s Web.Casa waits for a new container to become healthy; it has to start by {{lastStart}}s',
  'settingsHealthchecks.validation.startPeriodGap':
    'Start period ({{startPeriod}}s), the last check scheduled inside it (starting up to {{startInterval}}s after it ends and taking up to {{timeout}}s) and one interval ({{interval}}s) must leave the next {{timeout}}s check time to finish inside the {{wait}}s Web.Casa waits for a new container to become healthy (by {{lastStart}}s), or the start period must last that long',
  'settingsHealthchecks.applyNow.title': 'Recreate {{serviceName}} now?',
  'settingsHealthchecks.applyNow.description':
    '{{serviceName}} restarts briefly while its container is recreated with the new healthcheck. Its data volumes and configuration are kept.',
  'settingsHealthchecks.applyNow.confirmLabel': 'Recreate container',
  'settingsHealthchecks.form.ariaLabel': 'Healthcheck overrides',
  'settingsHealthchecks.form.inputTitle':
    'Empty: {{inheritedFrom}}. {{min}}–{{max}}{{unit}}',
  'settingsHealthchecks.form.emptyHint':
    'Leave a field empty to use {{inheritedFrom}}.',
  'settingsHealthchecks.form.discard': 'Discard changes',
  'settingsHealthchecks.form.clearOverrides': 'Clear overrides',
  'settingsHealthchecks.form.saveErrorTitle':
    'The health check settings were not saved',
  'settingsHealthchecks.page.savedToastTitle': 'Health check defaults saved',
  'settingsHealthchecks.page.saveErrorTitle':
    'Could not save the health check defaults',
  'settingsHealthchecks.page.saveErrorFallback':
    'The defaults were not changed.',
  'settingsHealthchecks.page.refreshErrorTitle':
    'Could not refresh the health check defaults',
  'settingsHealthchecks.page.refreshErrorFallback':
    'Showing the defaults as last loaded.',
  'settingsHealthchecks.page.groupTitle': 'Instance default',
  'settingsHealthchecks.page.groupDesc':
    'Every managed database and storage service uses these unless it sets its own.',
  'settingsHealthchecks.page.inheritedFrom': "each engine's built-in value",
  'settingsHealthchecks.page.enginesHeading': 'What each engine gets',
  'settingsHealthchecks.table.engineCol': 'Engine',
  'settingsHealthchecks.table.compactSummary':
    'Timeout {{timeout}}, start period {{startPeriod}}',
  'settingsHealthchecks.table.perMinute': '({{count}}/min)',
} as const
