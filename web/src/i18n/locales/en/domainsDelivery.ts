// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enDomainsDelivery = {
  // Delivery capability helper
  'domainDelivery.capability.loadError':
    'Could not load Cloudflare availability',

  // Shared delivery provider kind & enums
  'domainDelivery.providerKind.direct': 'Direct',
  'domainDelivery.ownership.notFound': 'not found',
  'domainDelivery.ownership.unmanaged': 'unmanaged',
  'domainDelivery.ownership.owned': 'owned',
  'domainDelivery.ownership.ownedByOther': 'owned by other',
  'domainDelivery.ownership.orphaned': 'orphaned',
  'domainDelivery.ownership.blockedByOther': 'blocked by other',
  'domainDelivery.ownership.registryConflict': 'registry conflict',
  'domainDelivery.profileSource.binding': 'binding',
  'domainDelivery.profileSource.environment': 'environment',
  'domainDelivery.profileSource.project': 'project',
  'domainDelivery.bindingStatus.active': 'active',
  'domainDelivery.bindingStatus.dnsConfigured': 'dns configured',
  'domainDelivery.bindingStatus.applying': 'applying',
  'domainDelivery.bindingStatus.failed': 'failed',
  'domainDelivery.bindingStatus.cleanupFailed': 'cleanup failed',
  'domainDelivery.bindingStatus.pending': 'pending',

  // DeliveryProfileSelect & DeliveryProfileLimitNote
  'domainDelivery.profileSelect.optionLabel': '{{name}} ({{provider}})',
  'domainDelivery.profileSelect.profileFallback': 'Profile #{{id}}',
  'domainDelivery.profileSelect.searchPlaceholder':
    'Search delivery profiles...',
  'domainDelivery.profileSelect.searching': 'Searching...',
  'domainDelivery.profileSelect.noMatches': 'No delivery profile matches.',
  'domainDelivery.profileSelect.unshownMatches':
    '{{total}} profiles match; the first {{shown}} are shown. Keep typing to narrow the list.',
  'domainDelivery.profileSelect.limitNote':
    'The picker lists the first {{shown}} of {{total}} delivery profiles by name; search in it to find the others.',
  'domainDelivery.profileSelect.viewAllProfiles': 'View all profiles',

  // DomainDeliverySetup
  'domainDelivery.setup.validation.hostnameRequired': 'Enter a hostname',
  'domainDelivery.setup.validation.environmentRequired':
    'Choose an environment',
  'domainDelivery.setup.validation.dnsProviderRequired':
    'Choose a DNS provider',
  'domainDelivery.setup.validation.zoneRequired': 'Choose a managed zone',
  'domainDelivery.setup.validation.originRequired':
    'Enter the public origin address',
  'domainDelivery.setup.error.previewRequired':
    'Preview the setup before applying it.',
  'domainDelivery.setup.toastAppliedTitle': 'Domain DNS configuration applied',
  'domainDelivery.setup.toastAppliedDesc':
    'Verify public HTTPS before sending production traffic.',
  'domainDelivery.setup.titleReview': 'Review domain setup',
  'domainDelivery.setup.titleConfigure': 'Configure domain delivery',
  'domainDelivery.setup.descReview':
    'Review the DNS record and routing change before applying. Ownership is checked again when you confirm.',
  'domainDelivery.setup.descConfigure':
    'Connect a hostname to this project using a shared delivery profile. Preview the changes before updating DNS.',
  'domainDelivery.setup.progressAria': 'Setup progress',
  'domainDelivery.setup.step1': '1. Configure',
  'domainDelivery.setup.step2': '2. Inspect & confirm',
  'domainDelivery.setup.step3': '3. Apply & verify',
  'domainDelivery.setup.review.routing': 'Routing',
  'domainDelivery.setup.review.routingCreate': 'Create a project domain route',
  'domainDelivery.setup.review.routingExisting':
    'Use the existing project domain route',
  'domainDelivery.setup.review.originTls': 'Origin TLS',
  'domainDelivery.setup.review.originTlsValue':
    'Preserve existing certificates and renewal',
  'domainDelivery.setup.review.previewExpires': 'Preview expires',
  'domainDelivery.setup.table.regionLabel': 'Proposed DNS record, scrollable',
  'domainDelivery.setup.table.caption': 'Proposed DNS record',
  'domainDelivery.setup.table.colName': 'Name',
  'domainDelivery.setup.table.colType': 'Type',
  'domainDelivery.setup.table.colDestination': 'Destination',
  'domainDelivery.setup.table.colProxy': 'Proxy',
  'domainDelivery.setup.table.colOwnership': 'Ownership',
  'domainDelivery.setup.table.proxyEnabled': 'Enabled',
  'domainDelivery.setup.table.proxyDisabled': 'Disabled',
  'domainDelivery.setup.adopt.title': 'This record is not managed by Web.Casa',
  'domainDelivery.setup.adopt.description':
    'Adopting it permits Web.Casa to update its destination and manage future changes. You can skip this setup to leave the record untouched.',
  'domainDelivery.setup.adopt.checkboxPrefix': 'Adopt {{recordType}} record',
  'domainDelivery.setup.adopt.checkboxInZone': 'in {{zone}}',
  'domainDelivery.setup.applyError.title': 'Setup could not finish',
  'domainDelivery.setup.applyError.hint':
    'Check the domain’s recorded status before retrying. If this preview is stale, go back and create a new preview.',
  'domainDelivery.setup.actions.skip': 'Skip setup',
  'domainDelivery.setup.actions.applying': 'Applying and verifying…',
  'domainDelivery.setup.actions.confirmApply': 'Confirm and apply',
  'domainDelivery.setup.actions.inspecting': 'Inspecting DNS…',
  'domainDelivery.setup.actions.preview': 'Preview setup',
  'domainDelivery.setup.missingPrereq.title': 'Finish the shared setup',
  'domainDelivery.setup.missingPrereq.prefix': 'Connect a',
  'domainDelivery.setup.missingPrereq.dnsProviderLink': 'DNS provider',
  'domainDelivery.setup.missingPrereq.middle': 'and create a',
  'domainDelivery.setup.missingPrereq.deliveryProfileLink': 'delivery profile',
  'domainDelivery.setup.missingPrereq.suffix':
    'before configuring this domain.',
  'domainDelivery.setup.field.hostname': 'Hostname',
  'domainDelivery.setup.field.environment': 'Environment',
  'domainDelivery.setup.field.environmentPlaceholder': 'Choose environment',
  'domainDelivery.setup.field.origin': 'Public origin address',
  'domainDelivery.setup.field.originPlaceholder':
    'Your server’s public IPv4 or IPv6 address',
  'domainDelivery.setup.field.originHelp':
    'Confirm the address of the Web.Casa server serving this project.',
  'domainDelivery.setup.field.dnsProvider': 'DNS provider',
  'domainDelivery.setup.field.dnsProviderPlaceholder': 'Choose provider',
  'domainDelivery.setup.field.zone': 'Managed zone',
  'domainDelivery.setup.field.loadingZones': 'Loading zones…',
  'domainDelivery.setup.field.zonePlaceholder': 'Choose zone',
  'domainDelivery.setup.noZones.prefix': 'This provider has no managed zones.',
  'domainDelivery.setup.noZones.link': 'Add a managed zone',
  'domainDelivery.setup.noZones.suffix': 'to continue.',
  'domainDelivery.setup.field.profile': 'Delivery profile',
  'domainDelivery.setup.field.profileInherit':
    'Inherit environment / project default',
  'domainDelivery.setup.field.profileHelp':
    'The preview shows which profile will be applied to this hostname.',
  'domainDelivery.setup.previewErrorTitle': 'Preview unavailable',

  // ProjectDeliverySettings
  'domainDelivery.projectSettings.validation.invalidSelection':
    'Choose a valid delivery profile',
  'domainDelivery.projectSettings.toastSaved': 'Delivery defaults saved',
  'domainDelivery.projectSettings.errorMissingProfile':
    'Create a {{provider}} delivery profile first',
  'domainDelivery.projectSettings.errorUnknownOverrideProfile':
    'Delivery profile #{{id}}, used by an environment override, could not be loaded. Reload the page and try again.',
  'domainDelivery.projectSettings.toastProviderUpdated':
    'Delivery provider updated for this project',
  'domainDelivery.projectSettings.toastMultipleTruncated':
    'Not every profile is listed here, so there may be several {{provider}} profiles. Choose one in Project default, then save.',
  'domainDelivery.projectSettings.toastMultipleCandidates':
    'You have {{count}} {{provider}} profiles. Choose one in Project default, then save.',
  'domainDelivery.projectSettings.title': 'Delivery defaults',
  'domainDelivery.projectSettings.description':
    'Choose how new domain setups reach this project. Existing bindings keep their applied configuration until you preview and apply a change.',
  'domainDelivery.projectSettings.manageProfiles': 'Manage profiles',
  'domainDelivery.projectSettings.providerTitle': 'Delivery provider',
  'domainDelivery.projectSettings.providerDescription':
    'Sets the project default for new domain setups. Existing bindings stay as configured.',
  'domainDelivery.projectSettings.manageDnsProviders': 'Manage DNS providers',
  'domainDelivery.projectSettings.createCloudflareProfile':
    'Create a Cloudflare profile',
  'domainDelivery.projectSettings.createBunnyProfile': 'Create a Bunny profile',
  'domainDelivery.projectSettings.emptyProfiles':
    'Create a delivery profile to configure managed traffic for this project.',
  'domainDelivery.projectSettings.setupProfileLink': 'Set up a profile',
  'domainDelivery.projectSettings.projectDefaultLabel': 'Project default',
  'domainDelivery.projectSettings.noManagedDefault':
    'No managed delivery default',
  'domainDelivery.projectSettings.envOverridesTitle': 'Environment overrides',
  'domainDelivery.projectSettings.envOverridesDescription':
    'Override the project default for a specific environment.',
  'domainDelivery.projectSettings.envOverridesConfigured':
    '{{count}} configured.',
  'domainDelivery.projectSettings.inheritProjectDefault':
    'Inherit project default',
  'domainDelivery.projectSettings.saving': 'Saving…',
  'domainDelivery.projectSettings.saveDefaults': 'Save defaults',

  // DomainDeliveryBindings
  'domainDelivery.bindings.title': 'Managed delivery',
  'domainDelivery.bindings.toastRemoved':
    'Managed DNS removed. The domain route is preserved.',
  'domainDelivery.bindings.toastRemoveError':
    'Could not remove managed DNS: {{error}}',
  'domainDelivery.bindings.appliedFrom':
    'Applied from {{source}}. Defaults do not change this binding automatically.',
  'domainDelivery.bindings.lastChanged': 'Last changed',
  'domainDelivery.bindings.dnsConfiguredNote':
    'DNS is configured. Verify public HTTPS before sending traffic.',
  'domainDelivery.bindings.manageOriginCerts': 'Manage origin certificates',
  'domainDelivery.bindings.reviewAndRetry': 'Review and retry',
  'domainDelivery.bindings.changeSetup': 'Change setup',
  'domainDelivery.bindings.removeManagedDns': 'Remove managed DNS',
  'domainDelivery.bindings.openHttps': 'Open HTTPS',
  'domainDelivery.bindings.empty':
    'No managed delivery bindings yet. Configure a hostname to inspect its DNS records and choose how traffic reaches this project.',
  'domainDelivery.bindings.paginationAria': 'Managed delivery pagination',
  'domainDelivery.bindings.removeDialog.resourceType': 'managed DNS for',
  'domainDelivery.bindings.removeDialog.verb': 'Remove',
  'domainDelivery.bindings.removeDialog.confirmLabel': 'Remove managed DNS',
  'domainDelivery.bindings.removeConsequences.base':
    'This removes the owned DNS record and can interrupt traffic. The domain route and certificate stay in Web.Casa. You can delete the domain route afterward.',
  'domainDelivery.bindings.removeConsequences.bunnyOwned':
    '{{base}} Web.Casa added {{hostname}} to your Bunny Pull Zone, so it is also detached from the Pull Zone, together with its edge certificate.',
  'domainDelivery.bindings.removeConsequences.bunnyExisting':
    '{{base}} {{hostname}} was on your Bunny Pull Zone before Web.Casa set up delivery, so it stays there with its edge certificate. Remove it in Bunny if you no longer need it.',

  // DNSConfigurationHelper
  'dnsHelper.title': 'DNS configuration',
  'dnsHelper.loadingDescription': 'Loading platform access information...',
  'dnsHelper.cloudflare.title':
    'Point domains served with a Web.Casa certificate at this server',
  'dnsHelper.cloudflare.description':
    "This console is open through Cloudflare, so it can't tell how the internet reaches this server directly. Names a tunnel carries need no record here.",
  'dnsHelper.detectedPublicIp': 'Detected public IP',
  'dnsHelper.cloudflare.portsNote':
    'HTTP-01 needs public port 80 to reach this server; without it, issue the certificate with DNS-01. Serving HTTPS directly needs port 443 either way.',
  'dnsHelper.unavailable.title': 'DNS Configuration Unavailable',
  'dnsHelper.unavailable.description':
    'Unable to determine public IP address. Please check your external connectivity setup.',
  'dnsHelper.localWithExternalUrl.title':
    'Point DNS at the same address as your public URL',
  'dnsHelper.localWithExternalUrl.descriptionPrefix':
    "This console is open through a local address, so it can't tell how the internet reaches this server. Point your domain at the same address as",
  'dnsHelper.localWithExternalUrl.descriptionSuffix': '.',
  'dnsHelper.localMode.title': 'Local Development Mode',
  'dnsHelper.localMode.description':
    'Your platform is running in local mode without external access.',
  'dnsHelper.localMode.enablePrompt':
    'To enable domain and certificate management, configure external access through:',
  'dnsHelper.localMode.optionPortForwarding':
    'Port forwarding from your router',
  'dnsHelper.localMode.optionCloudflareTunnel':
    'Cloudflare Tunnel for secure access',
  'dnsHelper.localMode.optionVps': 'VPS deployment with public IP',
  'dnsHelper.directCard.description':
    'Configure your DNS records to point to this server',
  'dnsHelper.badge.direct': 'Direct Access',
  'dnsHelper.badge.nat': 'NAT Mode',
  'dnsHelper.targetIpLabel': 'DNS Target IP Address',
  'dnsHelper.portForwarding.title': 'Port Forwarding Required:',
  'dnsHelper.portForwarding.description':
    "Ensure ports 80 (HTTP) and 443 (HTTPS) are forwarded from your router to this server's internal IP.",
  'dnsHelper.examples.title': 'Example DNS records',
  'dnsHelper.examples.wildcardLabel': 'Wildcard subdomain (for all services)',
  'dnsHelper.examples.rootLabel': 'Root domain (optional)',
  'dnsHelper.tips.title': 'DNS Configuration Tips:',
  'dnsHelper.tips.ttlSetup':
    'Set TTL to 300 seconds (5 minutes) for faster propagation during setup',
  'dnsHelper.tips.ttlStable':
    'Once stable, increase TTL to 3600 seconds (1 hour) or higher',
  'dnsHelper.tips.propagation':
    'DNS changes can take up to 48 hours to propagate globally',
  'dnsHelper.tips.portForwardingReminder':
    'Remember to configure port forwarding before testing domains',
  'dnsHelper.sslNote':
    "SSL certificates will be automatically provisioned via Let's Encrypt once DNS is configured.",

  // CloudflareAccessTokens
  'cfTokens.protects.none': 'Protects no address yet',
  'cfTokens.protects.one': 'Protects 1 address',
  'cfTokens.protects.other': 'Protects {{count}} addresses',
  'cfTokens.deleteBlocked.one':
    '{{protects}}. Switch it to the Web.Casa sign-in, or remove it, before deleting this token.',
  'cfTokens.deleteBlocked.other':
    '{{protects}}. Switch them to the Web.Casa sign-in, or remove them, before deleting this token.',
  'cfTokens.keys.notFetched':
    'Signing keys not fetched yet: Web.Casa retries every hour.',
  'cfTokens.keys.one': '1 signing key',
  'cfTokens.keys.other': '{{count}} signing keys',
  'cfTokens.updated': 'updated',
  'cfTokens.removeToken': 'Remove token',

  // TunnelHostnames
  'tunnelHosts.state.published': 'Published',
  'tunnelHosts.state.failed': 'Failed',
  'tunnelHosts.state.pending': 'Pending',
  'tunnelHosts.state.notPublished': 'Not published',
  'domainsMgmt.empty.searchTitle': 'No domains match your search',
  'domainsMgmt.empty.searchDescription': 'No domains found matching "{{query}}"',
  'domainsMgmt.empty.clearSearch': 'Clear search',
  'domainsMgmt.empty.title': 'No domains found',
  'domainsMgmt.empty.description': 'Get started by adding a custom domain',
  'domainsMgmt.empty.addDomain': 'Add domain',
  'domainsMgmt.col.actions': 'Actions',
  'domainsMgmt.renewedByCloudflare': 'Renewed by Cloudflare',
  'domainsMgmt.status.active': 'Active',
  'domainsMgmt.status.pending': 'Pending',
  'domainsMgmt.status.pendingDns': 'Pending DNS',
  'domainsMgmt.status.failed': 'Failed',
  'domainsMgmt.status.renewalFailed': 'Renewal failed',
  'domainsMgmt.https.uploadedCert': 'Uploaded certificate',
  'domainsMgmt.https.tunnelNamed': 'Tunnel {{name}}',
  'domainsMgmt.https.noTunnel': 'No tunnel',
  'domainsMgmt.https.coversEveryName': ' · covers every name',
  'certs.empty.enabledTitle': 'No certificate attempts yet',
  'certs.empty.enabledDescription':
    'On-demand TLS is turned on in settings. Once Web.Casa is running with that setting and nothing blocks issuance, an attempt is recorded here the first time a routed hostname is requested over HTTPS. The settings page lists anything that blocks it.',
  'certs.empty.enabledAction': 'Check on-demand TLS settings',
  'certs.empty.disabledTitle': 'On-demand TLS is turned off',
  'certs.empty.disabledDescription':
    "Turned on, the proxy requests a Let's Encrypt certificate the first time a routed hostname is visited over HTTPS, and every attempt is listed here. The change takes effect after Web.Casa restarts.",
  'certs.empty.disabledAction': 'Turn on on-demand TLS',
  'certs.empty.unknownTitle': 'No certificate attempts yet',
  'certs.empty.unknownDescription':
    'Attempts appear here once a hostname routed through the proxy is requested over HTTPS. Whether on-demand TLS is turned on is shown under Settings → On-demand TLS, which needs permission to read platform settings.',
  'dnsProviders.deliveryProfiles': 'Delivery profiles',
  'dnsProviders.empty.title': 'No DNS providers found',
  'dnsProviders.empty.description':
    'Get started by adding a DNS provider like Cloudflare or Namecheap to enable automatic DNS record management',
  'dnsProviders.empty.action': 'Add DNS provider',
  'dnsProviders.active': 'Active',
  'dnsProviders.openMenu': 'Open menu',
} as const
