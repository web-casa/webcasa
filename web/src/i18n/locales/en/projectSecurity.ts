// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enProjectSecurity = {
  // Pre-existing projectShield.* keys (shared with @/lib/shield)
  'projectShield.mode.off.label': 'Off',
  'projectShield.mode.off.description':
    'Shield does nothing; every request passes.',
  'projectShield.mode.log.label': 'Log',
  'projectShield.mode.log.description':
    'Verdicts are recorded; nothing is blocked or challenged. The default.',
  'projectShield.mode.selective.label': 'Selective',
  'projectShield.mode.selective.description':
    'Block verdicts get a 403 and challenge verdicts a challenge; everyone else passes.',
  'projectShield.mode.attack.label': 'Attack',
  'projectShield.mode.attack.description':
    'As selective, and every other visitor is challenged too.',
  'projectShield.exempt.tooMany': 'At most {{max}} exempt paths are allowed.',
  'projectShield.exempt.mustStartSlash': '"{{path}}" must start with "/".',
  'projectShield.exempt.trailingWildcardOnly':
    '"{{path}}" may only end in "/*"; no other wildcards are allowed.',
  'projectShield.window.1h': 'Last hour',
  'projectShield.window.24h': 'Last 24 hours',
  'projectShield.window.7d': 'Last 7 days',
  'projectShield.eventKind.verdict': 'Verdict',
  'projectShield.eventKind.challengeIssued': 'Challenge issued',
  'projectShield.eventKind.challengeSolved': 'Challenge solved',
  'projectShield.eventKind.challengeFailed': 'Challenge failed',

  // Shield would-have counts
  'projectShield.counts.heading': 'Last 24 hours',
  'projectShield.counts.description':
    'Requests that would have been blocked or challenged in selective mode. Open an environment to see each request and why.',
  'projectShield.counts.resource': 'Environments',
  'projectShield.counts.loadingAria': 'Loading Shield counts',
  'projectShield.counts.noEnvironments':
    'This service has no environments yet.',
  'projectShield.counts.colEnvironment': 'Environment',
  'projectShield.counts.colMode': 'Mode',
  'projectShield.counts.colWouldBlock': 'Would block',
  'projectShield.counts.colWouldChallenge': 'Would challenge',
  'projectShield.counts.modeInherited': '{{mode}} (inherited)',
  'projectShield.counts.unavailable': 'Counts unavailable',

  // Shield entries panel
  'projectShield.entries.verdict.allow.label': 'Allow',
  'projectShield.entries.verdict.allow.description':
    'Always passes, whatever else matches.',
  'projectShield.entries.verdict.allow.badge': 'allow',
  'projectShield.entries.verdict.log.label': 'Log',
  'projectShield.entries.verdict.log.description': 'Recorded, never acted on.',
  'projectShield.entries.verdict.log.badge': 'log',
  'projectShield.entries.verdict.challenge.label': 'Challenge',
  'projectShield.entries.verdict.challenge.description':
    'Challenged in selective and attack mode.',
  'projectShield.entries.verdict.challenge.badge': 'challenge',
  'projectShield.entries.verdict.block.label': 'Block',
  'projectShield.entries.verdict.block.description':
    'Refused with a 403 in selective and attack mode.',
  'projectShield.entries.verdict.block.badge': 'block',
  'projectShield.entries.validation.valueMax': 'At most 128 characters.',
  'projectShield.entries.validation.noteMax': 'At most 500 characters.',
  'projectShield.entries.validation.networkRequired':
    'Enter an address or a CIDR range.',
  'projectShield.entries.validation.ja4Required': 'Enter a JA4 fingerprint.',
  'projectShield.entries.validation.futureExpiry':
    'Choose a time in the future, or leave it empty.',
  'projectShield.entries.scope.platform.reach':
    'every service on this platform',
  'projectShield.entries.scope.platform.empty':
    'Challenge a network that probes your services, or act on the TLS fingerprint of a bot that hits all of them. Each service can add its own entries too.',
  'projectShield.entries.scope.project.reach':
    'every environment of this service',
  'projectShield.entries.scope.project.empty':
    'Challenge an address the lists do not know about, or act on the TLS fingerprint of a bot or of a client you trust.',
  'projectShield.entries.introPrefix':
    'Challenge or log addresses and ranges, and allow, block or challenge JA4 fingerprints. Entries apply to {{reach}}, usually within seconds, and act in selective and attack mode. To allow or block an address in every mode, use ',
  'projectShield.entries.introSuffix': '.',
  'projectShield.entries.ipAccessLink': 'IP access',
  'projectShield.entries.addButton': 'Add entry',
  'projectShield.entries.resource': 'Shield entries',
  'projectShield.entries.loadingAria': 'Loading Shield entries',
  'projectShield.entries.emptyTitle': 'No operator entries yet',
  'projectShield.entries.colMatches': 'Matches',
  'projectShield.entries.colVerdict': 'Verdict',
  'projectShield.entries.colNote': 'Note',
  'projectShield.entries.colExpires': 'Expires',
  'projectShield.entries.colActions': 'Actions',
  'projectShield.entries.kindJa4': 'JA4 fingerprint',
  'projectShield.entries.kindNetwork': 'Address range',
  'projectShield.entries.addressModeWarning':
    'Acts only in selective and attack mode; IP access applies it in every mode.',
  'projectShield.entries.expiresNever': 'Never',
  'projectShield.entries.editAria': 'Edit {{label}}',
  'projectShield.entries.deleteAria': 'Delete {{label}}',
  'projectShield.entries.fallbackLabel': 'entry {{id}}',
  'projectShield.entries.dialog.addTitle': 'Add Shield entry',
  'projectShield.entries.dialog.editTitle': 'Edit Shield entry',
  'projectShield.entries.dialog.editDescription':
    'Change the verdict, note or expiry. What the entry matches stays the same.',
  'projectShield.entries.dialog.addDescription':
    'The entry applies to {{reach}}, usually within seconds.',
  'projectShield.entries.dialog.matchLabel': 'Match',
  'projectShield.entries.dialog.fingerprintLabel': 'Fingerprint',
  'projectShield.entries.dialog.addressLabel': 'Address or CIDR',
  'projectShield.entries.dialog.verdictLabel': 'Verdict',
  'projectShield.entries.dialog.addressHintPrefix':
    'To allow or block an address in every mode, use ',
  'projectShield.entries.dialog.addressHintSuffix': '.',
  'projectShield.entries.dialog.noteLabel': 'Note (optional)',
  'projectShield.entries.dialog.notePlaceholder': 'Why this entry exists',
  'projectShield.entries.dialog.expiresLabel': 'Expires (optional)',
  'projectShield.entries.dialog.saveButton': 'Save entry',
  'projectShield.entries.toast.addFailed': 'Failed to add Shield entry',
  'projectShield.entries.toast.added': 'Shield entry added',
  'projectShield.entries.toast.updateFailed': 'Failed to update Shield entry',
  'projectShield.entries.toast.updated': 'Shield entry updated',
  'projectShield.entries.toast.deleteFailed': 'Failed to delete Shield entry',
  'projectShield.entries.toast.deleted': 'Shield entry deleted',
  'projectShield.entries.delete.resourceType': 'Shield entry',
  'projectShield.entries.delete.consequences':
    'Requests it matched are judged by the lists alone again.',

  // Project domains
  'projectDomains.title': 'Domains',
  'projectDomains.addDomain': 'Add domain',
  'projectDomains.editDomain': 'Edit domain',
  'projectDomains.configureDelivery': 'Configure delivery',
  'projectDomains.actionsAria': 'Actions for {{domain}}',
  'projectDomains.emptyTitle': 'No domains configured yet',
  'projectDomains.emptyDescription': 'Add a domain to get started.',
  'projectDomains.dnsCdnTitle': 'DNS and CDN settings',
  'projectDomains.dnsCdnDescription':
    'Optionally manage DNS records and deliver traffic through Cloudflare or bunny.net.',
  'projectDomains.toast.deleteFailed': 'Failed to delete custom domain',
  'projectDomains.toast.deleted': 'Domain deleted successfully',
  'projectDomains.toast.addFailed': 'Failed to add domain',
  'projectDomains.toast.added': 'Domain added successfully',
  'projectDomains.toast.updateFailed': 'Failed to update domain',
  'projectDomains.toast.updated': 'Domain updated successfully',
  'projectDomains.delete.resourceType': 'custom domain',
  'projectDomains.delete.consequences':
    'Requests to this domain stop reaching {{slug}}, and any delivery bindings and redirects configured on it are removed.',
  'projectDomains.validation.domainRequired': 'Domain is required',
  'projectDomains.validation.environmentRequired': 'Environment is required',
  'projectDomains.form.domainLabel': 'Domain',
  'projectDomains.form.domainPlaceholder': 'Select domain',
  'projectDomains.form.subdomainPlaceholder': 'Enter subdomain (e.g. app1)',
  'projectDomains.form.environmentLabel': 'Environment',
  'projectDomains.form.environmentPlaceholder': 'Select environment',
  'projectDomains.form.composeServiceLabel': 'Compose service',
  'projectDomains.form.allServices': 'All services',
  'projectDomains.form.composeServiceHelp':
    'Route this domain to a specific Docker Compose service',
  'projectDomains.form.redirectToLabel': 'Redirect to (optional)',
  'projectDomains.form.clear': 'Clear',
  'projectDomains.form.noRedirectPlaceholder': 'No redirect',
  'projectDomains.form.redirectHelp':
    'Visitors keep the page they asked for: /pricing?plan=pro on this domain goes to /pricing?plan=pro on the target.',
  'projectDomains.form.statusCodeLabel': 'Redirect status code',
  'projectDomains.form.statusCodePlaceholder': 'Select status code',
  'projectDomains.form.status301': '301 - Permanent Redirect',
  'projectDomains.form.status302': '302 - Temporary Redirect',
  'projectDomains.form.updating': 'Updating...',
  'projectDomains.form.adding': 'Adding...',
  'projectDomains.form.update': 'Update',
  'projectDomains.notes.redirectsTo': 'Redirects to {{target}}',
  'projectDomains.notes.redirectsToWithCode':
    'Redirects to {{target}} ({{statusCode}})',
  'projectDomains.notes.serves': 'Serves {{service}}',
  'projectDomains.reserved.console':
    'This is the Web.Casa console domain. Routing it to a service would make the console unreachable.',
  'projectDomains.reserved.preview':
    'This is the preview domain Web.Casa generates deployment URLs from and cannot be assigned to a service.',

  // Project access settings
  'projectAccess.title': 'Access',
  'projectAccess.description': 'Control which teams can reach this service.',
  'projectAccess.grantAccess': 'Grant access',
  'projectAccess.teamFallback': 'Team {{id}}',
  'projectAccess.allTeamsHaveAccess':
    'Every team in the current team list already has access.',
  'projectAccess.status.restrictedTitle': 'Restricted to the teams below',
  'projectAccess.status.openTitle': 'Open to everyone',
  'projectAccess.status.restrictedDescription':
    'Only members of these teams — and instance administrators — can see or open this service. Revoking the last grant makes it open again.',
  'projectAccess.status.openDescription':
    'Any user with the relevant instance permission can see and open this service. Granting a team access is what restricts it.',
  'projectAccess.card.title': 'Teams with access',
  'projectAccess.card.descriptionPrefix':
    "A member's permissions here are the narrower of their role in the team and the role the team holds on this service.",
  'projectAccess.teamsError.title': 'Could not load teams',
  'projectAccess.teamsError.description':
    'Existing grants are shown by team ID when names are unavailable. Retry to grant access to another team.',
  'projectAccess.teamsError.retry': 'Retry teams',
  'projectAccess.refreshError.title': 'Could not refresh access grants',
  'projectAccess.refreshError.description': 'Showing the last loaded grants.',
  'projectAccess.loadError.title': 'Could not load access grants',
  'projectAccess.loadError.fallback': 'The access API did not respond.',
  'projectAccess.noTeams.title': 'Create a team to restrict access',
  'projectAccess.noTeams.requirement': 'No teams exist yet.',
  'projectAccess.noTeams.example':
    'Give your operations team access to this service.',
  'projectAccess.noTeams.settingsLabel': 'Go to Teams',
  'projectAccess.empty.title': 'No team restrictions',
  'projectAccess.empty.description':
    'Grant a team access to restrict this service to its members.',
  'projectAccess.table.ariaLabel': 'Teams with service access',
  'projectAccess.table.colTeam': 'Team',
  'projectAccess.table.colRole': 'Role on this service',
  'projectAccess.table.colActions': 'Actions',
  'projectAccess.table.revokeAria': 'Revoke access for {{team}}',
  'projectAccess.dialog.title': 'Grant team access',
  'projectAccess.dialog.descAdditional': 'Add another team to this service.',
  'projectAccess.dialog.descFirst':
    'This is the first grant — it will restrict the service to the teams listed here.',
  'projectAccess.dialog.teamPlaceholder': 'Select a team',
  'projectAccess.dialog.noAvailableTeams':
    'Every team already has access to this service.',
  'projectAccess.dialog.granting': 'Granting…',
  'projectAccess.revoke.verb': 'Revoke',
  'projectAccess.revoke.confirmLabel': 'Revoke access',
  'projectAccess.revoke.resourceType': 'access for team',
  'projectAccess.revoke.consequences':
    'Members of this team lose access to this service immediately, unless another team also grants it to them.',
  'projectAccess.revoke.consequencesLast':
    'Members of this team lose access to this service immediately, unless another team also grants it to them. This is the last grant — revoking it makes the service open to everyone again.',
  'projectAccess.toast.granted': 'Team access granted',
  'projectAccess.toast.grantFailed': 'Failed to grant access',
  'projectAccess.toast.revoked': 'Team access revoked',
  'projectAccess.toast.revokeFailed': 'Failed to revoke access',

  // Project security settings
  'projectSecurity.toast.updateSecurityFailed':
    'Failed to update security configuration',
  'projectSecurity.toast.updateSettingsFailed':
    'Failed to update service settings',
  'projectSecurity.toast.updatingSettings': 'Updating service settings...',
  'projectSecurity.toast.settingsUpdated':
    'Service settings updated successfully',
  'projectSecurity.toast.updatingSecurity':
    'Updating security configuration...',
  'projectSecurity.toast.securityUpdated':
    'Security configuration updated successfully',
  'projectSecurity.shield.title': 'Shield',
  'projectSecurity.shield.description':
    "How this service acts on Shield's verdicts. Environments follow this mode unless they set their own.",
  'projectSecurity.shield.modeAria': 'Shield mode',
  'projectSecurity.shieldEntries.title': 'Shield entries',
  'projectSecurity.shieldEntries.description':
    'Challenge addresses and act on TLS fingerprints in every environment',
  'projectSecurity.ai.title': 'AI assistance',
  'projectSecurity.ai.description':
    'Configure AI summaries and assistance for this service',
  'projectSecurity.ai.alertSummariesLabel': 'AI alert summaries',
  'projectSecurity.ai.alertSummariesHelp':
    'Enrich metric alert notifications with a plain-language AI summary.',
  'projectSecurity.ai.apiTrafficSummaryLabel': 'AI API traffic summary',
  'projectSecurity.ai.apiTrafficSummaryHelp':
    "Summarize the API Traffic tab's routes, callers, and error rates into a plain-language headline with findings and anomalies.",
  'projectSecurity.vuln.title': 'Vulnerability scanning',
  'projectSecurity.vuln.description':
    'Automatically scan deployed images for known vulnerabilities after every deployment and daily',
  'projectSecurity.vuln.enableLabel': 'Enable vulnerability scanning',
  'projectSecurity.vuln.enableHelp':
    "Scan this service's deployed Docker images for known CVEs, categorized by severity, after every deploy and once daily. Off by default.",
  'projectSecurity.headers.title': 'Security headers',
  'projectSecurity.headers.description':
    'Configure service HTTP security headers that override global settings',
  'projectSecurity.headers.enableLabel': 'Enable security headers',
  'projectSecurity.headers.enableHelp':
    'Apply security headers to HTTP responses',
  'projectSecurity.headers.presetLabel': 'Security preset',
  'projectSecurity.headers.presetInherit': 'Inherit from global',
  'projectSecurity.headers.presetStrict': 'Strict - Maximum security',
  'projectSecurity.headers.presetModerate': 'Moderate - Balanced security',
  'projectSecurity.headers.presetPermissive':
    'Permissive - Development friendly',
  'projectSecurity.headers.presetCustom': 'Custom - Manual configuration',
  'projectSecurity.headers.presetHelp':
    'Choose a preset or inherit from global settings',
  'projectSecurity.headers.cspLabel': 'Content security policy',
  'projectSecurity.headers.cspPlaceholder':
    'Inherit from global or enter custom CSP',
  'projectSecurity.rateLimit.title': 'Rate limiting',
  'projectSecurity.rateLimit.description':
    'Configure service rate limits that override global settings',
  'projectSecurity.rateLimit.enableLabel': 'Enable rate limiting',
  'projectSecurity.rateLimit.enableHelp': 'Limit requests per IP address',
  'projectSecurity.rateLimit.maxPerMinuteLabel': 'Max requests per minute',
  'projectSecurity.rateLimit.maxPerMinuteHelp':
    'Override global rate limit per minute',
  'projectSecurity.rateLimit.maxPerHourLabel': 'Max requests per hour',
  'projectSecurity.rateLimit.maxPerHourHelp':
    'Override global rate limit per hour',
  'projectSecurity.rateLimit.whitelistLabel':
    'Whitelist IPs (Service-specific)',
  'projectSecurity.rateLimit.whitelistHelp':
    'Additional IPs that bypass rate limiting for this service',
  'projectSecurity.rateLimit.ipPlaceholder': '192.168.1.1 or 10.0.0.0/24',
  'projectSecurity.rateLimit.removeAllowlistAria': 'Remove from allowlist',
  'projectSecurity.rateLimit.addWhitelist': 'Add whitelist IP',
  'projectSecurity.rateLimit.blacklistLabel':
    'Blacklist IPs (Service-specific)',
  'projectSecurity.rateLimit.blacklistHelp':
    'Additional IPs to block for this service',
  'projectSecurity.rateLimit.removeBlocklistAria': 'Remove from blocklist',
  'projectSecurity.rateLimit.addBlacklist': 'Add blacklist IP',

  // Project & environment IP access
  'projectIpAccess.title.project': 'IP access',
  'projectIpAccess.title.environment': 'IP access for this environment',
  'projectIpAccess.description.project':
    'Allow only, or block, specific IP addresses and ranges for every environment of this project.',
  'projectIpAccess.description.environment':
    'Limit which client addresses can reach this environment. Overrides the project list.',
  'projectIpAccess.validation.emptyCidr': 'Enter an address or CIDR range',
  'projectIpAccess.validation.singleSlash':
    'Use a single "/" between address and prefix',
  'projectIpAccess.validation.invalidAddress':
    '"{{address}}" is not a valid IPv4 or IPv6 address',
  'projectIpAccess.validation.prefixNumber': 'The prefix must be a number',
  'projectIpAccess.validation.prefixMax':
    'The prefix cannot exceed {{max}} for {{family}}',
  'projectIpAccess.validation.maxEntries':
    'At most {{max}} entries are allowed',
  'projectIpAccess.validation.allowNeedsOne':
    'An allow list needs at least one entry, otherwise nobody could reach the project',
  'projectIpAccess.validation.maxDescription': 'At most {{max}} characters',
  'projectIpAccess.validation.duplicate': '{{cidr}} is listed twice',
  'projectIpAccess.validation.invalidList':
    'The list has entries that are not valid',
  'projectIpAccess.mode.inherit.label': 'Follow the project list',
  'projectIpAccess.mode.inherit.hint':
    'Use whatever the project-wide list says. Pick Off to exempt this environment from it.',
  'projectIpAccess.mode.disabled.label': 'Off',
  'projectIpAccess.mode.disabled.hint':
    'Anyone can reach it. This is the default.',
  'projectIpAccess.mode.allow.label': 'Only allow listed addresses',
  'projectIpAccess.mode.allow.hint':
    'Everyone else gets a 403. Use for private or internal apps.',
  'projectIpAccess.mode.deny.label': 'Block listed addresses',
  'projectIpAccess.mode.deny.hint':
    'Listed addresses get a 403, everyone else is fine.',
  'projectIpAccess.summary.allowOne': 'Only {{count}} range can reach this',
  'projectIpAccess.summary.allowOther': 'Only {{count}} ranges can reach this',
  'projectIpAccess.summary.denyOne': '{{count}} range blocked',
  'projectIpAccess.summary.denyOther': '{{count}} ranges blocked',
  'projectIpAccess.summary.disabled': 'Open to everyone',
  'projectIpAccess.loadError.title': 'Could not load the IP access list',
  'projectIpAccess.loadError.fallback':
    'The IP access list could not be loaded.',
  'projectIpAccess.trustedProxiesLink': 'Configure trusted proxies',
  'projectIpAccess.trustedProxiesSuffix':
    'when Web.Casa sits behind a load balancer.',
  'projectIpAccess.badge.followsProject': 'Follows the project list',
  'projectIpAccess.noOwnListHint':
    'No list of its own. Choose a mode below to override the project list for this environment; Off exempts it.',
  'projectIpAccess.changedElsewhere.title': 'The saved list changed',
  'projectIpAccess.changedElsewhere.descriptionProject':
    'Someone else (or the CLI) saved a different list for this project while you were editing. Your edits are kept; saving replaces the newer list. Use Discard changes to load it instead.',
  'projectIpAccess.changedElsewhere.descriptionEnvironment':
    'Someone else (or the CLI) saved a different list for this environment while you were editing. Your edits are kept; saving replaces the newer list. Use Discard changes to load it instead.',
  'projectIpAccess.monitor.blockTitle': 'This list blocks the uptime monitor',
  'projectIpAccess.monitor.overflowOne':
    'The list is full. Remove {{count}} entry to make room for the monitor.',
  'projectIpAccess.monitor.overflowOther':
    'The list is full. Remove {{count}} entries to make room for the monitor.',
  'projectIpAccess.monitor.saveOrDiscardFirst':
    'Save or discard your changes first',
  'projectIpAccess.monitor.addTitle': 'Add {{cidrs}} as "{{description}}"',
  'projectIpAccess.monitor.allowButton': 'Allow monitor',
  'projectIpAccess.monitor.projectListLink': 'Project list',
  'projectIpAccess.monitor.nothingBlocks': 'Nothing blocks the uptime monitor',
  'projectIpAccess.monitor.toastAllowed':
    'Monitor allowed. The next check will reach the app.',
  'projectIpAccess.monitor.toastFailed':
    'Could not add the monitor to the IP access list',
  'projectIpAccess.monitor.noticeEnvironmentList':
    'This environment has its own IP access list now, and that list governs the monitor. Review it before allowing the monitor.',
  'projectIpAccess.monitor.noticeAlreadyAllowed':
    'The IP access list already lets the monitor through.',
  'projectIpAccess.monitor.noticeChanged':
    'The IP access list changed since this warning was shown. Review it before allowing the monitor.',
  'projectIpAccess.monitor.noticeFull':
    'The list holds at most {{max}} entries. Remove {{removeCount}} to make room for the monitor.',
  'projectIpAccess.modeAria': 'IP access mode',
  'projectIpAccess.entries.heading': 'Addresses and ranges',
  'projectIpAccess.entries.myCurrentAddress': 'My current address',
  'projectIpAccess.entries.addMyIp': 'Add my IP ({{ip}})',
  'projectIpAccess.entries.presetsNoRoomTitle':
    'Not enough room: the Tailscale ranges need {{needed}} more entries and the list holds at most {{max}}.',
  'projectIpAccess.entries.addTailscale': 'Add Tailscale ranges',
  'projectIpAccess.entries.addRange': 'Add range',
  'projectIpAccess.entries.emptyAllow':
    'An allow list needs at least one entry, e.g. 203.0.113.0/24, or 2001:db8::/32 for IPv6. Use "Add Tailscale ranges" to admit your tailnet.',
  'projectIpAccess.entries.emptyDeny':
    'No addresses yet. Enter a single address (203.0.113.9) or a range (203.0.113.0/24, 2001:db8::/32).',
  'projectIpAccess.entries.cidrAria': 'Address or range {{index}}',
  'projectIpAccess.entries.noteAria': 'Note for range {{index}}',
  'projectIpAccess.entries.notePlaceholder': 'Note (optional)',
  'projectIpAccess.entries.removeAria': 'Remove range {{index}}',
  'projectIpAccess.yourAddress.title': 'Your address: {{ip}}',
  'projectIpAccess.yourAddress.descriptionProject':
    'That is how the console sees you. The project sees clients the same way only when both are reached over the same network path; test an address below before relying on a list. You are asked to confirm if a save would lock this address out.',
  'projectIpAccess.yourAddress.descriptionEnvironment':
    'That is how the console sees you. The environment sees clients the same way only when both are reached over the same network path; test an address below before relying on a list. You are asked to confirm if a save would lock this address out.',
  'projectIpAccess.probe.label': 'Try an address',
  'projectIpAccess.probe.checking': 'Checking…',
  'projectIpAccess.probe.check': 'Check',
  'projectIpAccess.probe.fixDraftPrefix':
    'Fix the list before trying an address: {{message}}',
  'projectIpAccess.probe.allowed': 'Allowed',
  'projectIpAccess.probe.blocked': 'Blocked',
  'projectIpAccess.probe.failed': 'Could not evaluate that address',
  'projectIpAccess.actions.saving': 'Saving…',
  'projectIpAccess.actions.save': 'Save IP access list',
  'projectIpAccess.actions.useProjectList': 'Use project list',
  'projectIpAccess.actions.removeList': 'Remove list',
  'projectIpAccess.actions.discard': 'Discard changes',
  'projectIpAccess.toast.savedNotEnforced':
    'IP access list saved (not enforced)',
  'projectIpAccess.toast.saved': 'IP access list saved',
  'projectIpAccess.toast.saveFailed': 'Failed to save the IP access list',
  'projectIpAccess.toast.removedEnvironment':
    'Environment list removed; it now follows the project list',
  'projectIpAccess.toast.removedProject':
    'IP access list removed; the project is open again',
  'projectIpAccess.toast.removeFailed': 'Failed to remove the IP access list',
  'projectIpAccess.lockout.title': 'This would lock you out',
  'projectIpAccess.lockout.fallbackDetail': 'This change would lock you out.',
  'projectIpAccess.lockout.keepEditing': 'Keep editing',
  'projectIpAccess.lockout.saveAnyway': 'Save anyway',
  'projectIpAccess.remove.verb': 'Remove',
  'projectIpAccess.remove.resourceTypeProject': 'IP access list of project',
  'projectIpAccess.remove.resourceTypeEnvironment':
    'IP access list of environment',
  'projectIpAccess.remove.consequencesProject':
    'Every environment of this project will be open to all addresses again.',
  'projectIpAccess.remove.consequencesEnvironment':
    'This environment will follow the project-wide list again.',

  // Container security
  'containerSecurity.title': 'Container security',
  'containerSecurity.description':
    'Linux capabilities this service’s deployment containers get back; Compose services and microVMs are not affected. Everything else stays dropped. Applies from the next deployment.',
  'containerSecurity.tryAgain': 'Try again.',
  'containerSecurity.toast.allowed':
    '{{capability}} allowed. Redeploy to apply it.',
  'containerSecurity.toast.removed':
    '{{capability}} removed. Redeploy to apply full hardening.',
  'containerSecurity.toast.saveFailed': 'Could not save container security',
  'containerSecurity.loadErrorTitle': 'Could not load container security',
  'containerSecurity.alwaysEnforced': 'Always enforced',
  'containerSecurity.confirm.title': 'Allow {{capability}}?',
  'containerSecurity.confirm.tradeOffPrefix': 'Trade-off: ',
  'containerSecurity.confirm.hardeningHintPrefix':
    'To keep full hardening instead, remove the file capability from the image (',
  'containerSecurity.confirm.hardeningHintSuffix':
    ') and listen on a port above 1024.',
  'containerSecurity.confirm.acknowledge':
    'I understand this weakens this service’s container hardening.',
  'containerSecurity.confirm.error':
    'Could not allow {{capability}}: {{detail}}',
  'containerSecurity.confirm.keepDropped': 'Keep it dropped',
  'containerSecurity.confirm.saving': 'Saving…',
  'containerSecurity.confirm.allowButton': 'Allow {{capability}}',

  // Compose security
  'composeSecurity.title': 'Advanced security settings',
  'composeSecurity.description':
    'For experienced administrators running trusted Docker Compose stacks. Disable individual checks only when you understand the access they allow.',
  'composeSecurity.disabledBadge': '{{count}} disabled',
  'composeSecurity.legacyWarning':
    'This service has legacy “Disable sandbox” settings. They no longer apply to new deployments. Review and acknowledge the individual exceptions you need here before redeploying.',
  'composeSecurity.intro':
    'Checks are enabled by default. Exceptions apply to this service on its next deployment and may expose the host or other services. Docker configuration validity and protection of Web.Casa-generated files always remain enforced. Ordinary named volumes need no exception. These settings replace the former per-service “Disable sandbox” option; configure any required exceptions here before your next deployment.',
  'composeSecurity.loadError': 'Could not load Compose security settings.',
  'composeSecurity.adminOnlyNote':
    'Only instance administrators can change these settings.',
  'composeSecurity.legacyAcknowledgeLabel':
    'I have reviewed the exceptions this service needs for its next deployment.',
  'composeSecurity.completeLegacyMigration': 'Complete legacy migration',
  'composeSecurity.searchAria': 'Search Compose security checks',
  'composeSecurity.searchPlaceholder': 'Search security checks…',
  'composeSecurity.statusFilterAria':
    'Filter Compose security checks by status',
  'composeSecurity.filterAll': 'All checks',
  'composeSecurity.filterEnabled': 'Enabled',
  'composeSecurity.filterDisabled': 'Disabled',
  'composeSecurity.emptyFilter': 'No security checks match these filters.',
  'composeSecurity.colCheck': 'Security check',
  'composeSecurity.colEnforced': 'Enforced',
  'composeSecurity.whenDisabled': 'When disabled: {{consequence}}',
  'composeSecurity.confirm.title': 'Disable this security check?',
  'composeSecurity.confirm.description':
    '{{label}}: {{consequence}} This applies to every Compose service in this stack on the next deployment. Other checks remain enforced.',
  'composeSecurity.confirm.acknowledge':
    'I trust this stack and understand that this exception can affect the host and other services.',
  'composeSecurity.confirm.keepEnabled': 'Keep enabled',
  'composeSecurity.confirm.saving': 'Saving…',
  'composeSecurity.confirm.disableButton': 'Disable check',
  'composeSecurity.toast.saved':
    'Compose security settings saved. Applies on the next deployment.',
  'composeSecurity.toast.conflict':
    'Another administrator changed these settings. Review the refreshed policy and try again.',
  'composeSecurity.toast.saveFailed':
    'Could not save Compose security settings. Refresh and try again.',
} as const
