// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enDomainsDnsDetail = {
  'deliveryErrors.requestFailed':
    'The request could not be completed. Please try again.',
  'deliveryErrors.noResult':
    'The server returned no result. Please refresh and try again.',

  // Renewal attempts helper
  'renewalAttempts.stage.requestChallenge': 'Order creation',
  'renewalAttempts.stage.dnsAutomation': 'DNS provider records',
  'renewalAttempts.stage.completeChallenge': 'Challenge completion',
  'renewalAttempts.outcome.success': 'Succeeded',
  'renewalAttempts.outcome.manual': 'Manual action needed',
  'renewalAttempts.outcome.failed': 'Failed',

  // Hostname conflicts helper & list
  'hostnameConflicts.recordValue': '{{value}} ({{mode}})',
  'hostnameConflicts.mode.proxied': 'proxied',
  'hostnameConflicts.mode.dnsOnly': 'DNS only',
  'hostnameConflicts.title.one': '1 DNS record needs a decision',
  'hostnameConflicts.title.other': '{{count}} DNS records need a decision',
  'hostnameConflicts.description':
    'Web.Casa never overwrites a DNS record it does not manage. Adopt a record to let Web.Casa take it over and point it at the new value, or skip its hostname to leave the record exactly as it is. All other changes are applied either way.',
  'hostnameConflicts.decisionAria': 'Decision for {{recordType}} {{name}}',
  'hostnameConflicts.adoptLabel': 'Adopt this record and point it at',
  'hostnameConflicts.skipLabel':
    'Skip this hostname and leave its record untouched',
  'hostnameConflicts.cannotAdopt':
    'This record can’t be adopted. Skip it, or fix it at your DNS provider and preview again.',

  // Cloudflare token guide
  'cloudflareTokenGuide.tunnelScopeNote':
    "Covers every tunnel in this Cloudflare account, not only the ones Web.Casa creates: if this token leaks, all of them are exposed. If other tunnels live in this account, use a separate Cloudflare account for Web.Casa. When the control plane has a fixed outgoing IP address, you can also limit the token to it with Cloudflare's optional Client IP Address Filtering.",
  'cloudflareTokenGuide.checklist.heading': 'The Cloudflare API token needs',
  'cloudflareTokenGuide.checklist.permissionsHeading': 'Permissions',
  'cloudflareTokenGuide.permission.zoneRead': 'to find your domains',
  'cloudflareTokenGuide.permission.dnsEdit': 'to create and remove DNS records',
  'cloudflareTokenGuide.permission.tunnelEditRequired':
    'to create the tunnel and run it on your workers',
  'cloudflareTokenGuide.permission.tunnelEditOptional':
    'only if workers take traffic through a Cloudflare Tunnel',
  'cloudflareTokenGuide.checklist.limitedTo': 'Limited to',
  'cloudflareTokenGuide.checklist.accountResourcesDesc':
    ': the one account that holds your domain',
  'cloudflareTokenGuide.checklist.zoneResourcesDesc':
    ': only the domains Web.Casa manages, not “All zones”',
  'cloudflareTokenGuide.checklist.createLink': 'Create it in Cloudflare',
  'cloudflareTokenGuide.checklist.linkNoteRequired':
    'The link fills in all three permissions.',
  'cloudflareTokenGuide.checklist.linkNoteOptional':
    'The link fills in both Zone permissions; add the tunnel permission only if workers take traffic through a Cloudflare Tunnel.',
  'cloudflareTokenGuide.tokenCheck.rejectedFallback':
    'Cloudflare did not accept this token.',
  'cloudflareTokenGuide.tokenCheck.state.present': 'present',
  'cloudflareTokenGuide.tokenCheck.state.missing': 'missing',
  'cloudflareTokenGuide.tokenCheck.state.unverified': 'unverified',
  'cloudflareTokenGuide.tokenCheck.reachesMoreThan':
    'Reaches more than {{zone}}.',
  'cloudflareTokenGuide.guide.title':
    'Create a token with only what Web.Casa needs',
  'cloudflareTokenGuide.guide.step1Prefix': 'Open',
  'cloudflareTokenGuide.guide.step1Link': 'the token form in Cloudflare',
  'cloudflareTokenGuide.guide.step1AfterRequired':
    ". It opens with the permissions below already filled in. Don't use the Global API Key: it can do anything on your account.",
  'cloudflareTokenGuide.guide.step1AfterOptional':
    ". It opens with the permissions below already filled in, except the tunnel one: add it only if you need it. Don't use the Global API Key: it can do anything on your account.",
  'cloudflareTokenGuide.guide.step2Heading': 'Permissions:',
  'cloudflareTokenGuide.guide.permZoneRead': ', to find your domains',
  'cloudflareTokenGuide.guide.permDnsEdit':
    ', to create and remove DNS records',
  'cloudflareTokenGuide.guide.permTunnelRequired':
    ', to create the tunnel and run it on your workers',
  'cloudflareTokenGuide.guide.permTunnelOptional':
    ', only if workers will take traffic through a Cloudflare Tunnel',
  'cloudflareTokenGuide.guide.step3Desc':
    ': Include → the one account that holds your domain. The form starts at “All accounts”: change it.',
  'cloudflareTokenGuide.guide.step4Desc':
    ': Include → Specific zone → each domain Web.Casa manages. The form starts at “All zones”: change it.',
  'cloudflareTokenGuide.guide.step5Required':
    'Leave the expiry empty, or note it: when the token expires, Web.Casa can no longer update DNS records or tunnels.',
  'cloudflareTokenGuide.guide.step5Optional':
    'Leave the expiry empty, or note it: when the token expires, Web.Casa can no longer update DNS records.',
  'cloudflareTokenGuide.guide.footerPrefix':
    'An existing token can be edited in',
  'cloudflareTokenGuide.guide.footerLink': 'API tokens',
  'cloudflareTokenGuide.guide.footerSuffix':
    'to add a permission or a zone; it keeps its value, so Web.Casa needs no change.',

  // Domain certificate settings panel
  'domainCertSettings.resource': 'Certificate settings',
  'domainCertSettings.loading': 'Loading certificate settings…',
  'domainCertSettings.title': 'Certificate settings',
  'domainCertSettings.description.manual':
    'This imported certificate is not renewed automatically. Upload a replacement, or choose a validation method below and use Renew certificate to replace it with an ACME certificate. Saving settings alone does not enable automatic renewal.',
  'domainCertSettings.description.auto':
    'Changes apply to new orders. Your current certificate keeps serving traffic, and any pending order keeps its original validation method.',
  'domainCertSettings.saveLabel': 'Save certificate settings',
  'domainCertSettings.toast.saved': 'Certificate settings saved',
  'domainCertSettings.saveErrorPrefix':
    'Could not save certificate settings. Your edits are preserved.',
  'domainCertSettings.tryAgain': 'Please try again.',
  'domainCertSettings.validation.fieldMethod': 'Validation method',
  'domainCertSettings.validation.fieldRenewalWindow': 'Renewal window',
  'domainCertSettings.validation.fieldAlertWindow': 'Alert window',
  'domainCertSettings.validation.chooseMethod': 'Choose a validation method.',
  'domainCertSettings.validation.wildcardRequiresDns01':
    'Wildcard certificates require DNS-01.',
  'domainCertSettings.validation.renewalDaysRange':
    'Enter a whole number from 1 to 90.',
  'domainCertSettings.validation.alertDaysRange':
    'Enter a whole number from 1 to 90, or leave blank.',
  'domainCertSettings.group.validationRenewal': 'Validation & renewal',
  'domainCertSettings.field.validationMethodLabel': 'Validation method',
  'domainCertSettings.field.validationMethodDescWildcard':
    'Wildcard certificates require DNS-01.',
  'domainCertSettings.field.validationMethodDesc':
    'HTTP-01 requires this hostname to reach Web.Casa on port 80. DNS-01 validates ownership using DNS TXT records.',
  'domainCertSettings.field.renewalDaysLabel': 'Renew before expiry (days)',
  'domainCertSettings.field.renewalDaysDesc':
    '1–90 days, capped at one third of the certificate lifetime to avoid renewing a fresh certificate; checked daily. DNS-01 needs a configured DNS provider for automatic renewal.',
  'domainCertSettings.dnsProviderLink': 'Configure a DNS provider',
  'domainCertSettings.dnsProviderSuffix': 'for automatic DNS-01 renewal.',
  'domainCertSettings.group.expiryAlerts': 'Expiry alerts',
  'domainCertSettings.field.alertsEnabledLabel': 'Certificate expiry alerts',
  'domainCertSettings.field.alertsEnabledDesc':
    'Failed renewal attempts still raise failure alerts.',
  'domainCertSettings.alertsOption.inherit': 'Use instance preference',
  'domainCertSettings.alertsOption.enabled': 'Enabled',
  'domainCertSettings.alertsOption.disabled': 'Disabled',
  'domainCertSettings.field.alertDaysLabel': 'Alert before expiry (days)',
  'domainCertSettings.field.alertDaysDescManual':
    'Leave blank to inherit. Alerts remind you to replace the imported certificate before it expires.',
  'domainCertSettings.field.alertDaysDescAuto':
    'Leave blank to inherit. Set this below the renewal window to avoid alerts before renewal is due.',
  'domainCertSettings.manageAlertsLink': 'Manage instance alert preferences',

  // Add DNS provider wizard
  'addDnsProvider.breadcrumbParent': 'DNS providers',
  'addDnsProvider.breadcrumbCurrent': 'Add provider',
  'addDnsProvider.pageTitle': 'Add DNS provider',
  'addDnsProvider.headerDescription':
    'Connect a DNS provider for automatic DNS record management',
  'addDnsProvider.steps.selectProvider': 'Select provider',
  'addDnsProvider.steps.basicInfo': 'Basic information',
  'addDnsProvider.steps.credentials': 'Credentials',
  'addDnsProvider.provider.cloudflare.desc': 'Global CDN & DNS provider',
  'addDnsProvider.provider.bunny.desc':
    'Manage DNS zones and records hosted at Bunny',
  'addDnsProvider.provider.route53.desc': 'Amazon Web Services DNS',
  'addDnsProvider.provider.gcp.desc': 'Google Cloud Platform DNS',
  'addDnsProvider.provider.azure.desc': 'Microsoft Azure DNS',
  'addDnsProvider.provider.digitalocean.desc': 'DigitalOcean DNS',
  'addDnsProvider.provider.powerdns.desc':
    'Self-hosted PowerDNS Authoritative Server',
  'addDnsProvider.provider.namecheap.desc': 'Domain registrar & DNS',
  'addDnsProvider.validation.nameRequired': 'Name is required',
  'addDnsProvider.validation.apiTokenRequired': 'API token is required',
  'addDnsProvider.validation.apiKeyRequired': 'API key is required',
  'addDnsProvider.validation.apiUserRequired': 'API user is required',
  'addDnsProvider.validation.accessKeyIdRequired': 'Access Key ID is required',
  'addDnsProvider.validation.secretAccessKeyRequired':
    'Secret Access Key is required',
  'addDnsProvider.validation.validEmailRequired': 'Valid email is required',
  'addDnsProvider.validation.privateKeyRequired': 'Private key is required',
  'addDnsProvider.validation.projectIdRequired': 'Project ID is required',
  'addDnsProvider.validation.tenantIdRequired': 'Tenant ID is required',
  'addDnsProvider.validation.clientIdRequired': 'Client ID is required',
  'addDnsProvider.validation.clientSecretRequired': 'Client Secret is required',
  'addDnsProvider.validation.subscriptionIdRequired':
    'Subscription ID is required',
  'addDnsProvider.validation.resourceGroupRequired':
    'Resource Group is required',
  'addDnsProvider.validation.apiUrlRequired': 'API URL is required',
  'addDnsProvider.validation.apiUrlFormat': 'Use an http:// or https:// URL',
  'addDnsProvider.toast.created': 'DNS provider created successfully',
  'addDnsProvider.toast.createFailed': 'Failed to create DNS provider',
  'addDnsProvider.toast.selectProvider': 'Please select a provider',
  'addDnsProvider.selectCard.description':
    'Choose your DNS provider to get started',
  'addDnsProvider.searchPlaceholder': 'Search providers...',
  'addDnsProvider.noProvidersMatch': 'No providers found matching “{{query}}”',
  'addDnsProvider.basicInfo.description':
    'Give your {{provider}} provider a name to identify it',
  'addDnsProvider.credentials.description':
    'Enter your {{provider}} credentials',
  'addDnsProvider.field.name': 'Name',
  'addDnsProvider.field.namePlaceholder': 'My {{provider}} Account',
  'addDnsProvider.field.powerdnsNamePlaceholder': 'My PowerDNS server',
  'addDnsProvider.field.nameDesc': 'A friendly name to identify this provider',
  'addDnsProvider.field.description': 'Description (optional)',
  'addDnsProvider.field.descriptionPlaceholder':
    'DNS provider for production domains',
  'addDnsProvider.field.powerdnsDescriptionPlaceholder':
    'Authoritative DNS for internal zones',
  'addDnsProvider.field.apiToken': 'API token',
  'addDnsProvider.field.cloudflareTokenPlaceholder':
    'Enter your Cloudflare API token',
  'addDnsProvider.field.accountId': 'Account ID (optional)',
  'addDnsProvider.field.accountIdPlaceholder':
    'Enter your Cloudflare account ID',
  'addDnsProvider.field.accountIdDesc':
    'Optional. Found in your Cloudflare dashboard URL',
  'addDnsProvider.field.accessKeyId': 'Access key ID',
  'addDnsProvider.field.secretAccessKey': 'Secret access key',
  'addDnsProvider.field.secretAccessKeyPlaceholder':
    'Enter your AWS Secret Access Key',
  'addDnsProvider.field.sessionToken': 'Session token (optional)',
  'addDnsProvider.field.sessionTokenPlaceholder':
    'For temporary credentials only',
  'addDnsProvider.field.sessionTokenDesc':
    'Only required for temporary credentials (STS)',
  'addDnsProvider.field.region': 'Region (optional)',
  'addDnsProvider.field.regionDesc': 'AWS region (defaults to us-east-1)',
  'addDnsProvider.field.projectId': 'Project ID',
  'addDnsProvider.field.projectIdDesc': 'Your GCP project ID',
  'addDnsProvider.field.serviceAccountEmail': 'Service account email',
  'addDnsProvider.field.privateKey': 'Private key',
  'addDnsProvider.field.privateKeyDesc':
    'The private key from your service account JSON file',
  'addDnsProvider.field.tenantId': 'Tenant ID',
  'addDnsProvider.field.tenantIdDesc': 'Azure Active Directory tenant ID',
  'addDnsProvider.field.clientId': 'Client ID (application ID)',
  'addDnsProvider.field.clientSecret': 'Client secret',
  'addDnsProvider.field.clientSecretPlaceholder': 'Enter your client secret',
  'addDnsProvider.field.subscriptionId': 'Subscription ID',
  'addDnsProvider.field.resourceGroup': 'Resource group',
  'addDnsProvider.field.resourceGroupDesc':
    'Resource group containing your DNS zones',
  'addDnsProvider.field.bunnyApiKey': 'Bunny API key',
  'addDnsProvider.field.bunnyApiKeyPlaceholder': 'Enter your Bunny API key',
  'addDnsProvider.field.bunnyApiKeyDescPrefix':
    'Use an account API key with DNS access.',
  'addDnsProvider.field.bunnyAccountLink': 'Open Bunny account settings',
  'addDnsProvider.field.bunnyApiKeyDescSuffix':
    'to find your key. Web.Casa checks access and encrypts the key before saving. Next, choose an existing DNS zone. CDN Pull Zones are configured separately.',
  'addDnsProvider.field.digitaloceanTokenPlaceholder':
    'Enter your DigitalOcean API token',
  'addDnsProvider.field.digitaloceanTokenDesc':
    'Create a token with read and write scope at cloud.digitalocean.com/account/api/tokens',
  'addDnsProvider.field.apiUrl': 'API URL',
  'addDnsProvider.field.powerdnsUrlDescPart1':
    'The PowerDNS webserver address (default port 8081), with or without',
  'addDnsProvider.field.powerdnsUrlDescPart2': '. The server needs',
  'addDnsProvider.field.powerdnsUrlDescAnd': 'and',
  'addDnsProvider.field.powerdnsUrlDescPart3':
    "including this server's address. A private or loopback address must first be added to",
  'addDnsProvider.field.trustedPrivateNetworksLink': 'Trusted private networks',
  'addDnsProvider.field.powerdnsUrlDescEnd': '.',
  'addDnsProvider.field.apiKeyUpper': 'API Key',
  'addDnsProvider.field.powerdnsApiKeyPlaceholder':
    'Value of the api-key setting',
  'addDnsProvider.field.powerdnsApiKeyDescPrefix': 'The',
  'addDnsProvider.field.powerdnsApiKeyDescSuffix':
    'from your PowerDNS configuration. Web.Casa checks access and encrypts the key before saving.',
  'addDnsProvider.field.serverId': 'Server ID (optional)',
  'addDnsProvider.field.serverIdDescPrefix': 'Defaults to',
  'addDnsProvider.field.serverIdDescSuffix':
    ', the only server ID a standard PowerDNS install exposes',
  'addDnsProvider.field.apiUser': 'API user',
  'addDnsProvider.field.namecheapUserPlaceholder': 'Your Namecheap username',
  'addDnsProvider.field.apiKey': 'API key',
  'addDnsProvider.field.namecheapKeyPlaceholder': 'Your Namecheap API key',
  'addDnsProvider.field.namecheapKeyDesc':
    'Enable API access in your Namecheap profile settings',
  'addDnsProvider.field.clientIp': 'Client IP (optional)',
  'addDnsProvider.field.clientIpPlaceholder': 'Your whitelisted IP address',
  'addDnsProvider.field.clientIpDesc':
    'The IP address whitelisted for API access',
  'addDnsProvider.field.sandboxMode': 'Sandbox mode',
  'addDnsProvider.field.sandboxModeDesc':
    'Use Namecheap sandbox environment for testing',
  'addDnsProvider.actions.createProvider': 'Create provider',
  'addDnsProvider.actions.next': 'Next',

  // DNS provider detail page
  'dnsProviderDetail.breadcrumbParent': 'DNS providers',
  'dnsProviderDetail.fallbackTitle': 'DNS Provider',
  'dnsProviderDetail.backToProviders': 'Back to providers',
  'dnsProviderDetail.validation.nameRequired': 'Name is required',
  'dnsProviderDetail.validation.zoneRequired': 'Choose a DNS zone',
  'dnsProviderDetail.validation.zoneInvalid': 'Invalid DNS zone name',
  'dnsProviderDetail.status.inactive': 'Inactive',
  'dnsProviderDetail.status.activeError': 'Active — error',
  'dnsProviderDetail.status.active': 'Active',
  'dnsProviderDetail.facts.type': 'Type',
  'dnsProviderDetail.facts.managedZones': 'Managed zones',
  'dnsProviderDetail.facts.availableZones': 'Available zones',
  'dnsProviderDetail.facts.added': 'Added',
  'dnsProviderDetail.loadError.title': "Couldn't load DNS provider",
  'dnsProviderDetail.loadError.description':
    'This provider may have been deleted, or you may not have permission to view it.',
  'dnsProviderDetail.actions.testConnection': 'Test connection',
  'dnsProviderDetail.actions.testing': 'Testing…',
  'dnsProviderDetail.lastErrorTitle': 'Last error',
  'dnsProviderDetail.managedZones.title': 'Managed zones',
  'dnsProviderDetail.managedZones.description':
    'DNS zones Web.Casa can use to manage records for projects',
  'dnsProviderDetail.managedZones.addZone': 'Add zone',
  'dnsProviderDetail.managedZones.emptyTitle': 'No managed zones yet',
  'dnsProviderDetail.managedZones.emptyDescription':
    'Choose Add zone, select an existing account zone, then verify access. Configure a hostname from your project’s Domains page.',
  'dnsProviderDetail.managedZones.verified': 'Verified',
  'dnsProviderDetail.managedZones.notVerified': 'Not verified',
  'dnsProviderDetail.managedZones.autoManaged': 'Auto-managed',
  'dnsProviderDetail.managedZones.flatHostnames': 'Flat hostnames',
  'dnsProviderDetail.managedZones.standardHostnames': 'Standard hostnames',
  'dnsProviderDetail.managedZones.tokenLacksAccess': 'Token lacks zone access',
  'dnsProviderDetail.managedZones.zoneId': 'Zone ID: {{id}}',
  'dnsProviderDetail.managedZones.flatHostnamesDesc':
    'Keeps generated addresses one level below this zone so Cloudflare Universal SSL can cover them. Changing this previews the affected routes before applying.',
  'dnsProviderDetail.managedZones.syncDnsRecords': 'Sync DNS records',
  'dnsProviderDetail.managedZones.syncDnsRecordsDesc':
    'Lets Web.Casa create and update DNS records for generated project addresses in this zone. Existing custom domains are managed separately.',
  'dnsProviderDetail.managedZones.proxyThroughCloudflare':
    'Proxy through Cloudflare',
  'dnsProviderDetail.managedZones.flatRequiredTitle':
    'Flat hostnames are required',
  'dnsProviderDetail.managedZones.flatRequiredDesc':
    'Enable Flat hostnames first so Cloudflare Universal SSL covers generated records.',
  'dnsProviderDetail.managedZones.proxiedTlsNote':
    'Public TLS terminates at Cloudflare; Web.Casa serves a self-signed origin certificate. Cloudflare Full does not authenticate the origin. Full (strict) needs a separately installed valid certificate for the exact hostname or a matching wildcard.',
  'dnsProviderDetail.managedZones.verify': 'Verify',
  'dnsProviderDetail.managedZones.verifying': 'Verifying…',
  'dnsProviderDetail.managedZones.removeDomainAria': 'Remove domain',
  'dnsProviderDetail.credentials.title': 'Credentials',
  'dnsProviderDetail.credentials.description':
    'Stored credentials for this provider (masked for security)',
  'dnsProviderDetail.availableZones.loadErrorTitle':
    'Available zones could not be loaded',
  'dnsProviderDetail.availableZones.title': 'Available zones',
  'dnsProviderDetail.availableZones.description':
    'DNS zones available in this provider account',
  'dnsProviderDetail.availableZones.idLabel': 'ID: {{id}}',
  'dnsProviderDetail.hostnamePreview.titleFlat':
    'Switch {{domain}} to Flat hostnames',
  'dnsProviderDetail.hostnamePreview.titleStandard':
    'Switch {{domain}} to Standard hostnames',
  'dnsProviderDetail.hostnamePreview.description':
    'This is a breaking change: generated hostnames are recomputed, routes reload, and certificates re-issue. Existing nested hostnames stop resolving. Custom domains are not affected.',
  'dnsProviderDetail.hostnamePreview.tokenNoAccessTitle':
    'Token cannot access this zone',
  'dnsProviderDetail.hostnamePreview.tokenNoAccessDesc':
    'DNS records will not be synced until the provider token is granted access to the zone.',
  'dnsProviderDetail.hostnamePreview.hostnameChanges':
    'Hostname changes ({{count}})',
  'dnsProviderDetail.hostnamePreview.noHostnameChanges':
    'No generated hostnames change.',
  'dnsProviderDetail.hostnamePreview.dnsRecordChanges':
    'DNS record changes ({{count}})',
  'dnsProviderDetail.hostnamePreview.noDnsRecordChanges':
    'No DNS record changes.',
  'dnsProviderDetail.hostnamePreview.applyFailedTitle':
    'Applying the hostname mode failed',
  'dnsProviderDetail.hostnamePreview.applyFailedRetryHint':
    'Preview again to review the zone’s current state before retrying.',
  'dnsProviderDetail.hostnamePreview.undecided.one':
    'Adopt or skip 1 more conflicting record to apply.',
  'dnsProviderDetail.hostnamePreview.undecided.other':
    'Adopt or skip {{count}} more conflicting records to apply.',
  'dnsProviderDetail.hostnamePreview.previewing': 'Previewing…',
  'dnsProviderDetail.hostnamePreview.previewAgain': 'Preview again',
  'dnsProviderDetail.hostnamePreview.applying': 'Applying…',
  'dnsProviderDetail.hostnamePreview.applyChange': 'Apply change',
  'dnsProviderDetail.editDialog.title': 'Edit DNS provider',
  'dnsProviderDetail.editDialog.description': 'Update the provider settings',
  'dnsProviderDetail.editDialog.name': 'Name',
  'dnsProviderDetail.editDialog.descriptionField': 'Description',
  'dnsProviderDetail.editDialog.active': 'Active',
  'dnsProviderDetail.editDialog.activeDesc': 'Enable or disable this provider',
  'dnsProviderDetail.editDialog.proxyDesc':
    "Creates proxied records, enables flat hostnames, and uses self-signed origin TLS to avoid Let's Encrypt rate limits. Cloudflare Full does not authenticate this origin. Full (strict) needs a separately installed valid exact or wildcard certificate. This switch does not change Cloudflare SSL mode.",
  'dnsProviderDetail.editDialog.saving': 'Saving…',
  'dnsProviderDetail.addZoneDialog.title': 'Add managed zone',
  'dnsProviderDetail.addZoneDialog.description':
    'Choose a DNS zone this provider account can access.',
  'dnsProviderDetail.addZoneDialog.dnsZone': 'DNS zone',
  'dnsProviderDetail.addZoneDialog.loadingZones': 'Loading zones…',
  'dnsProviderDetail.addZoneDialog.selectZone': 'Select an available DNS zone',
  'dnsProviderDetail.addZoneDialog.searchZones': 'Search available zones…',
  'dnsProviderDetail.addZoneDialog.noZonesFound': 'No available zones found',
  'dnsProviderDetail.addZoneDialog.selectZoneDesc':
    'Choose a zone from the connected provider account. Zones already managed here are omitted.',
  'dnsProviderDetail.addZoneDialog.manualZoneDesc':
    'Enter the DNS zone name (for example, example.com).',
  'dnsProviderDetail.addZoneDialog.noAccessibleZones':
    'No accessible zones were returned. Check your API key or token and make sure the account has DNS zones.',
  'dnsProviderDetail.addZoneDialog.autoManage': 'Auto-manage DNS',
  'dnsProviderDetail.addZoneDialog.autoManageDesc':
    'Automatically create and update DNS records',
  'dnsProviderDetail.addZoneDialog.adding': 'Adding…',
  'dnsProviderDetail.deleteProvider.resourceType': 'DNS provider',
  'dnsProviderDetail.deleteProvider.confirmLabel': 'Delete Provider',
  'dnsProviderDetail.deleteProvider.consequences':
    'All managed zones associated with this provider are removed, and DNS records for them will no longer be automatically managed.',
  'dnsProviderDetail.removeZone.resourceType': 'managed zone',
  'dnsProviderDetail.removeZone.verb': 'Remove',
  'dnsProviderDetail.removeZone.confirmLabel': 'Remove zone',
  'dnsProviderDetail.removeZone.consequences':
    'It is removed from {{provider}}; DNS records for it will no longer be automatically managed.',
  'dnsProviderDetail.toast.updated': 'Provider updated successfully',
  'dnsProviderDetail.toast.updateFailed': 'Failed to update provider',
  'dnsProviderDetail.toast.deleted': 'Provider deleted successfully',
  'dnsProviderDetail.toast.deleteFailed': 'Failed to delete provider',
  'dnsProviderDetail.toast.connectionSuccess': 'Connection test successful',
  'dnsProviderDetail.toast.connectionFailed': 'Connection test failed',
  'dnsProviderDetail.toast.zoneAddedNoTunnel':
    'Zone added, but its tunnel was not created',
  'dnsProviderDetail.toast.zoneAddedNoTunnelDesc':
    "{{error}} Set it up from a worker's page.",
  'dnsProviderDetail.toast.zoneAndTunnelAdded':
    'Zone and tunnel added. Apps under it go live through the tunnel.',
  'dnsProviderDetail.toast.zoneAdded': 'Zone added successfully',
  'dnsProviderDetail.toast.zoneAddFailed': 'Failed to add zone',
  'dnsProviderDetail.toast.zoneRemoved': 'Zone removed successfully',
  'dnsProviderDetail.toast.zoneRemoveFailed': 'Failed to remove zone',
  'dnsProviderDetail.toast.zoneVerified': 'Zone access verified',
  'dnsProviderDetail.toast.zoneVerifyFailed':
    'Zone access could not be verified',
  'dnsProviderDetail.toast.zoneVerifyFallbackDesc':
    'Check this provider’s zone permissions and try again.',
  'dnsProviderDetail.toast.zoneVerifyError': 'Failed to verify zone access',
  'dnsProviderDetail.toast.previewFailed': 'Failed to preview hostname change',
  'dnsProviderDetail.toast.modeApplied': 'Hostname mode applied',
  'dnsProviderDetail.toast.modeApplyFailed': 'Failed to apply hostname mode',
  'dnsProviderDetail.toast.syncUpdateFailed':
    'Failed to update DNS sync setting',
  'dnsProviderDetail.toast.proxyEnabled': 'Cloudflare proxy enabled',
  'dnsProviderDetail.toast.proxyDisabled': 'Cloudflare proxy disabled',
  'dnsProviderDetail.toast.proxyUpdateFailed': 'Failed to update proxy setting',

  // Domain detail page
  'domainDetail.breadcrumbParent': 'Domains',
  'domainDetail.pageTitle': '{{domain}} - Domain details',
  'domainDetail.pageTitleFallback': 'Domain details',
  'domainDetail.loadingAria': 'Loading domain',
  'domainDetail.notFound.title': 'Domain not found',
  'domainDetail.notFound.description':
    'The requested domain could not be found.',
  'domainDetail.resource.domain': 'Domain',
  'domainDetail.resource.certificateOrder': 'Certificate order',
  'domainDetail.backToDomains': 'Back to domains',
  'domainDetail.headerDescription': 'TLS certificate & order management',
  'domainDetail.wildcardBadge': 'Wildcard',
  'domainDetail.moreActionsAria': 'More actions',
  'domainDetail.certificateSettings.button': 'Certificate settings',
  'domainDetail.certificateSettings.dialogDescription':
    'Configure validation, automatic renewal, and expiry alerts for {{domain}}.',
  'domainDetail.orderReadFailedNote':
    'The existing certificate or order may still be available. A failed read does not require a new order.',
  'domainDetail.fallbackDomainName': 'Domain',
  'domainDetail.status.active': 'active',
  'domainDetail.status.activeRenewalFailed': 'active_renewal_failed',
  'domainDetail.status.pending': 'pending',
  'domainDetail.status.pendingDns': 'pending_dns',
  'domainDetail.status.pendingHttp': 'pending_http',
  'domainDetail.status.challengeRequested': 'challenge_requested',
  'domainDetail.status.processing': 'processing',
  'domainDetail.status.failed': 'failed',
  'domainDetail.status.valid': 'valid',
  'domainDetail.status.ready': 'ready',
  'domainDetail.status.invalid': 'invalid',
  'domainDetail.status.cancelled': 'cancelled',
  'domainDetail.status.revoked': 'revoked',
  'domainDetail.status.deactivated': 'deactivated',
  'domainDetail.errorTitle.moveDomain': 'Failed to move domain',
  'domainDetail.errorTitle.createOrder': 'Failed to create ACME order',
  'domainDetail.errorTitle.cleanupDns': 'Failed to clean up DNS records',
  'domainDetail.errorTitle.verifyDns': 'Failed to verify DNS challenge',
  'domainDetail.errorTitle.cancelOrder': 'Failed to cancel ACME order',
  'domainDetail.errorTitle.renewCert': 'Failed to renew certificate',
  'domainDetail.errorTitle.setupDns': 'Failed to setup DNS records',
  'domainDetail.toast.moved': '{{domain}} moved successfully',
  'domainDetail.toast.certActive': 'TLS certificate is now active!',
  'domainDetail.toast.orderCreated': 'ACME order created successfully',
  'domainDetail.toast.dnsCleanupCompleted': 'DNS cleanup completed.',
  'domainDetail.toast.dnsVerified':
    'DNS challenge verified! TLS certificate provisioning in progress.',
  'domainDetail.toast.cleanupCleared': 'DNS cleanup receipt cleared.',
  'domainDetail.toast.orderCancelledStartOver':
    'ACME order cancelled. You can now start over.',
  'domainDetail.toast.renewalOrderCreated':
    'Renewal order created. Update DNS TXT records and click "Verify & complete" to finalize.',
  'domainDetail.toast.certRenewed': 'Certificate renewed successfully',
  'domainDetail.toast.renewalInitiated': 'Certificate renewal initiated',
  'domainDetail.toast.cancellingOrder': 'Cancelling ACME order...',
  'domainDetail.toast.orderCancelled': 'ACME order cancelled successfully',
  'domainDetail.toast.creatingRenewalOrder': 'Creating renewal order...',
  'domainDetail.toast.renewingCert': 'Renewing certificate...',
  'domainDetail.actions.startRenewal': 'Start renewal',
  'domainDetail.actions.renewCertificate': 'Renew certificate',
  'domainDetail.actions.createNewOrder': 'Create new order',
  'domainDetail.actions.createOrder': 'Create order',
  'domainDetail.actions.creating': 'Creating…',
  'domainDetail.actions.verifyAndFinalize': 'Verify & finalize',
  'domainDetail.actions.verifying': 'Verifying…',
  'domainDetail.actions.cancelOrder': 'Cancel order',
  'domainDetail.actions.moveAssignment': 'Move assignment',
  'domainDetail.renewalFailed.title': 'Certificate renewal failed',
  'domainDetail.renewalFailed.description':
    'The current certificate is still valid and being served, but the last automatic renewal attempt failed. Renew it before it expires to avoid downtime.',
  'domainDetail.renewalFailed.lastError': 'Last error: {{error}}',
  'domainDetail.cleanup.title': 'DNS cleanup pending',
  'domainDetail.cleanup.description':
    'Your certificate was issued. Temporary ACME TXT records still need cleanup. Retry automatic cleanup, or remove the records below in your DNS provider and clear the receipt.',
  'domainDetail.cleanup.cleaningUp': 'Cleaning up…',
  'domainDetail.cleanup.retryButton': 'Retry DNS cleanup',
  'domainDetail.cleanup.clearButton': 'Clear cleanup receipt',
  'domainDetail.cleanup.dialogTitle': 'Clear DNS cleanup receipt?',
  'domainDetail.cleanup.dialogDescription':
    'Confirm you have removed the listed ACME TXT records for {{domain}} from your DNS provider. This cancels the retained order and removes its cleanup receipt. It does not delete DNS records or replace your certificate.',
  'domainDetail.cleanup.keepReceipt': 'Keep receipt',
  'domainDetail.cleanup.clearing': 'Clearing…',
  'domainDetail.cleanup.confirmClear': 'Records removed, clear receipt',
  'domainDetail.dnsChallenge.title': 'DNS challenge required',
  'domainDetail.dnsChallenge.orderUnavailable':
    'Certificate order status is unavailable. Wait for a successful read before changing it.',
  'domainDetail.dnsChallenge.previousOrderEnded':
    'Previous order ended with status "{{status}}". Create a new ACME order to continue.',
  'domainDetail.dnsChallenge.createOrderPrompt':
    'Create an ACME order to get your DNS challenge token.',
  'domainDetail.dnsChallenge.stepAddRecord.one': 'Add record',
  'domainDetail.dnsChallenge.stepAddRecord.other': 'Add records',
  'domainDetail.dnsChallenge.stepPropagation': 'Wait for propagation',
  'domainDetail.dnsChallenge.stepVerify': 'Verify & finalize',
  'domainDetail.dnsChallenge.addTxtTitle.one':
    'Add TXT record to your DNS provider',
  'domainDetail.dnsChallenge.addTxtTitle.other':
    'Add TXT records to your DNS provider',
  'domainDetail.dnsChallenge.propagationNote':
    'Propagation typically takes 5–15 min (up to 24 h).',
  'domainDetail.dnsChallenge.checkPropagation': 'Check propagation',
  'domainDetail.dnsChallenge.waitingTitle': 'Waiting for challenge data',
  'domainDetail.dnsChallenge.waitingDesc':
    'The DNS challenge is being prepared. This usually takes a few moments.',
  'domainDetail.httpChallenge.title': 'HTTP-01 challenge required',
  'domainDetail.httpChallenge.panelTitle': 'HTTP-01 challenge',
  'domainDetail.httpChallenge.orderUnavailable':
    'Certificate order status is unavailable. Retry before changing it.',
  'domainDetail.httpChallenge.createOrderPrompt':
    'Create an ACME order to get your HTTP-01 challenge token.',
  'domainDetail.httpChallenge.waitingDesc':
    'The HTTP challenge is being prepared. This usually takes a few moments.',
  'domainDetail.httpChallenge.provisioningDesc':
    "Your TLS certificate is being provisioned using HTTP-01 validation. Ensure your domain's A record points to your server IP and port 80 is accessible.",
  'domainDetail.httpChallenge.dnsARecordRequired': 'DNS A record required',
  'domainDetail.httpChallenge.challengeUrl': 'Challenge URL',
  'domainDetail.httpChallenge.expectedResponse': 'Expected response',
  'domainDetail.httpChallenge.dnsIssueTitle': 'DNS configuration issue',
  'domainDetail.httpChallenge.dnsIssueHint':
    "Ensure your domain's A record points to your server IP address.",
  'domainDetail.httpChallenge.noDnsRecordsTitle': 'No DNS records found',
  'domainDetail.httpChallenge.noDnsRecordsDesc':
    "Your domain doesn't have any A records pointing to a server.",
  'domainDetail.httpChallenge.readyTitle': 'Ready for validation',
  'domainDetail.httpChallenge.readyDesc':
    'Your domain is pointing to the server and the challenge is ready.',
  'domainDetail.httpChallenge.verifyAndProvision': 'Verify & provision TLS',
  'domainDetail.fallbackChallenge.title': 'Certificate challenge required',
  'domainDetail.fallbackChallenge.createOrderPrompt':
    'Create an ACME order to begin certificate provisioning for this domain.',
  'domainDetail.fallbackChallenge.existingOrderNote':
    'An ACME order exists for this domain. Once any required DNS or HTTP records are in place, verify to finalize the certificate.',
  'domainDetail.fallbackChallenge.recordsLabel.one':
    'Challenge record for this order:',
  'domainDetail.fallbackChallenge.recordsLabel.other':
    'Challenge records for this order:',
  'domainDetail.orderError.title': 'Order error',
  'domainDetail.keyFacts.title': 'Key facts',
  'domainDetail.keyFacts.issuedUsing': 'Issued using',
  'domainDetail.keyFacts.wildcard': 'Wildcard',
  'domainDetail.keyFacts.yes': 'Yes',
  'domainDetail.keyFacts.no': 'No',
  'domainDetail.keyFacts.certificate': 'Certificate',
  'domainDetail.keyFacts.present': 'Present',
  'domainDetail.keyFacts.expires': 'Expires',
  'domainDetail.keyFacts.lastIssued': 'Last issued',
  'domainDetail.acmeOrder.title': 'ACME order',
  'domainDetail.acmeOrder.orderId': 'Order ID',
  'domainDetail.acmeOrder.email': 'Email',
  'domainDetail.acmeOrder.expires': 'Expires',
  'domainDetail.acmeOrder.created': 'Created',
  'domainDetail.acmeOrder.updated': 'Updated',
  'domainDetail.reassign.title': 'Move {{domain}}',
  'domainDetail.reassign.description':
    'Choose the service first, then the environment that should receive this hostname.',
  'domainDetail.reassign.targetService': 'Target service',
  'domainDetail.reassign.loadingServices': 'Loading services…',
  'domainDetail.reassign.selectService': 'Select a service',
  'domainDetail.reassign.loadingMoreServices': 'Loading more services…',
  'domainDetail.reassign.loadMoreServices': 'Load more services',
  'domainDetail.reassign.noOtherServices':
    'No other accessible services are available.',
  'domainDetail.reassign.servicesLoadError':
    'Services could not be loaded. Close and try again.',
  'domainDetail.reassign.targetEnvironment': 'Target environment',
  'domainDetail.reassign.selectServiceFirst': 'Select a service first',
  'domainDetail.reassign.loadingEnvironments': 'Loading environments…',
  'domainDetail.reassign.selectEnvironment': 'Select an environment',
  'domainDetail.reassign.environmentsLoadError':
    'Environments could not be loaded. Select the service again to retry.',
  'domainDetail.reassign.preservedTitle':
    'Certificate and domain history are preserved',
  'domainDetail.reassign.preservedDescription':
    'Web.Casa changes the route atomically without deleting the domain or its TLS certificate. Existing connections and a cold target environment may still cause a brief interruption, so confirm the destination is ready to serve this hostname.',
  'domainDetail.reassign.confirmPrefix': 'Confirm moving',
  'domainDetail.reassign.confirmTo': 'to',
  'domainDetail.reassign.confirmEnd': '.',
  'domainDetail.reassign.moving': 'Moving…',
  'domainDetail.reassign.confirmMove': 'Confirm move',
  'domainDetail.errorBannerTitle': 'Error: {{type}}',
  'domainDetail.certificateErrorFallback': 'Certificate error',
  'domainDetail.validationFailedFallback': 'Validation failed',
  'domainDetail.dnsRecord.name': 'Name',
  'domainDetail.dnsRecord.type': 'Type',
  'domainDetail.dnsRecord.value': 'Value',
  'domainDetail.dnsRecord.nameColon': 'Name:',
  'domainDetail.dnsRecord.valueColon': 'Value:',
  'domainDetail.autoProvision.title': 'Auto-provision records',
  'domainDetail.autoProvision.description':
    'Create TXT records using a configured DNS provider.',
  'domainDetail.autoProvision.loadingAria': 'Loading DNS providers',
  'domainDetail.autoProvision.loadError':
    'Could not load DNS providers. Try again.',
  'domainDetail.autoProvision.retrying': 'Retrying…',
  'domainDetail.autoProvision.retryButton': 'Retry DNS providers',
  'domainDetail.autoProvision.noneConfigured':
    'No DNS provider is configured. Add one to create these TXT records automatically.',
  'domainDetail.autoProvision.addProvider': 'Add DNS provider',
  'domainDetail.autoProvision.selectProvider': 'Select provider',
  'domainDetail.autoProvision.autoCreate': 'Auto-create',
  'domainDetail.renewalHistory.title': 'Renewal history',
  'domainDetail.renewalHistory.attemptCount.one': '{{count}} attempt',
  'domainDetail.renewalHistory.attemptCount.other': '{{count}} attempts',
  'domainDetail.renewalHistory.loading': 'Loading renewal history...',
  'domainDetail.renewalHistory.empty': 'No renewal attempts recorded yet.',
  'domainDetail.renewalHistory.previous': 'Previous',
  'domainDetail.renewalHistory.pageOf': 'Page {{page}} of {{totalPages}}',
  'domainDetail.renewalHistory.next': 'Next',
  'domainDetail.duration.minutes': '{{count}}m',
  'domainDetail.duration.hours': '{{count}}h',
  'domainDetail.duration.days': '{{count}}d',
  'domainDetail.duration.daysHours': '{{days}}d {{hours}}h',
  'domainDetail.expiringSoon.expiredTitle':
    'Certificate expired {{duration}} ago',
  'domainDetail.expiringSoon.expiringWithDurationTitle':
    'Certificate expiring soon — in {{duration}}',
  'domainDetail.expiringSoon.expiringTitle': 'Certificate expiring soon',
  'domainDetail.expiringSoon.expiredBody':
    'The TLS certificate expired on {{date}}. Renew it before expiration to avoid service interruption.',
  'domainDetail.expiringSoon.expiringBody':
    'The TLS certificate will expire on {{date}}. Renew it before expiration to avoid service interruption.',
  'domainDetail.activeCert.title': 'Active TLS certificate',
  'domainDetail.activeCert.banner':
    'Your TLS certificate is active and your domain is secured with HTTPS.',
  'domainDetail.activeCert.lastRenewed': 'Last renewed',
  'domainDetail.activeCert.expires': 'Expires',
  'domainDetail.activeCert.hidePem': 'Hide certificate',
  'domainDetail.activeCert.showPem': 'Show certificate (PEM)',
  'domainDetail.failed.title': 'Verification failed',
  'domainDetail.failed.fallbackError':
    'Certificate provisioning failed. Verify your DNS records and try again.',
  'domainDetail.failed.caRejectedHint':
    'The certificate authority rejected this challenge and it cannot be verified again. Start a new order to get fresh DNS records (or HTTP token) to publish before verifying.',
  'domainDetail.failed.retrying': 'Retrying…',
  'domainDetail.failed.startNewOrder': 'Start new order',
  'domainDetail.failed.retryVerification': 'Retry verification',
  'domainDetail.failed.referenceDns.one':
    'Reference — verify this record exists in DNS:',
  'domainDetail.failed.referenceDns.other':
    'Reference — verify these records exist in DNS:',
} as const
