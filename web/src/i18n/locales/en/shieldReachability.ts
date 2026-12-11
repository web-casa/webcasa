// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enShieldReachability = {
  // Shield overview groups & entries links
  'envShield.group.activity.title': 'Activity',
  'envShield.group.activity.description':
    "What Shield decided for this environment's requests.",
  'envShield.group.tools.title': 'Tools',
  'envShield.group.tools.description':
    'Check what Shield would decide, let trusted clients through, and manage entries.',
  'envShield.entries.title': 'Entries',
  'envShield.entries.description':
    'Addresses Shield challenges or logs, and TLS fingerprints it allows, blocks or challenges. Entries apply to every environment of the service, so they are kept in its Security settings, next to IP access.',
  'envShield.entries.serviceLink': 'Service entries',
  'envShield.entries.platformLink': 'Platform entries',

  // Shared Shield verdict labels (title case for filters/stats, badge case for table/lookup)
  'envShield.verdict.block': 'Block',
  'envShield.verdict.challenge': 'Challenge',
  'envShield.verdict.log': 'Log',
  'envShield.verdict.allow': 'Allow',
  'envShield.verdictBadge.block': 'block',
  'envShield.verdictBadge.challenge': 'challenge',
  'envShield.verdictBadge.log': 'log',
  'envShield.verdictBadge.allow': 'allow',
  'envShield.verdictBadge.allowed': 'allowed',
  'envShield.verdictBadge.pass': 'pass',

  // Shield summary, mode status, verdict stats, sources
  'envShield.summary.timeWindowAria': 'Time window',
  'envShield.summary.modeUnknown': 'Mode unknown',
  'envShield.summary.modeLoadError':
    "Shield's summary for this environment did not load, so its mode is not known.",
  'envShield.summary.retrying': 'Retrying…',
  'envShield.summary.modeHeading': 'Mode: {{mode}}',
  'envShield.summary.modeSourceEnvironment': 'set on this environment',
  'envShield.summary.modeSourceProject': 'inherited from the service',
  'envShield.summary.wouldHavePrefix': 'Selective mode would have blocked',
  'envShield.summary.wouldHaveMiddle': 'and challenged',
  'envShield.summary.wouldHaveSuffix.one': 'request in the {{window}}.',
  'envShield.summary.wouldHaveSuffix.other': 'requests in the {{window}}.',
  'envShield.summary.loadingModeAria': 'Loading Shield mode',
  'envShield.summary.modeSrHeading': 'Mode',
  'envShield.summary.changeMode': 'Change mode',
  'envShield.summary.resource': 'Shield summary',
  'envShield.summary.verdictsTitle': 'Verdicts',
  'envShield.summary.challengesTitle': 'Challenges',
  'envShield.summary.noChallengeSolved':
    'No challenge was solved in this window.',
  'envShield.summary.solveTimesPrefix': 'Solved in',
  'envShield.summary.solveTimesMedian': ' (median), ',
  'envShield.summary.solveTimesP90': ' (90th percentile).',
  'envShield.summary.challengeIssued': 'Issued',
  'envShield.summary.challengeSolved': 'Solved',
  'envShield.summary.challengeFailed': 'Failed',
  'envShield.summary.sourcesTitle': 'Requests by source',
  'envShield.summary.sourcesDescription':
    'Requests that matched a Shield source list in this window.',
  'envShield.summary.loadingSourcesAria': 'Loading sources',
  'envShield.summary.noSources':
    'No request matched a Shield source in this window.',
  'envShield.summary.colSource': 'Source',
  'envShield.summary.colRequests': 'Requests',
  'envShield.summary.loadingAria': 'Loading Shield summary',

  // Shield events panel & full events list
  'envShield.events.recentTitle': 'Recent events',
  'envShield.events.recentDescription':
    'The {{count}} newest requests with a verdict, and challenges served, whatever the time window.',
  'envShield.events.allEvents': 'All events',
  'envShield.events.resource': 'Shield events',
  'envShield.events.emptyTitle': 'No Shield events yet',
  'envShield.events.emptyDescription':
    'Requests Shield has a verdict for, and challenges it serves, appear here.',
  'envShield.events.colTime': 'Time',
  'envShield.events.colEvent': 'Event',
  'envShield.events.colClient': 'Client',
  'envShield.events.colRequest': 'Request',
  'envShield.events.colWhy': 'Why',
  'envShield.events.modeDetail': '{{mode}} mode',
  'envShield.events.solvedIn': ' · solved in {{duration}}',
  'envShield.events.difficulty': ' · difficulty {{difficulty}}',
  'envShield.events.ipTooltip': 'Where {{ip}} is, and what else it requested',
  'envShield.events.loadingAria': 'Loading Shield events',
  'envShield.events.backOverview': 'Shield overview',
  'envShield.events.allTitle': 'All events',
  'envShield.events.allDescription':
    'Requests with a verdict, and the challenges served, newest first.',
  'envShield.events.newer': 'Newer',
  'envShield.events.older': 'Older',
  'envShield.events.clientAddress': 'Client address',
  'envShield.events.eventKindAria': 'Event kind',
  'envShield.events.anyEvent': 'Any event',
  'envShield.events.verdictAria': 'Verdict',
  'envShield.events.anyVerdict': 'Any verdict',
  'envShield.events.clearFilters': 'Clear filters',
  'envShield.events.emptyFilteredTitle': 'No events match',
  'envShield.events.emptyOlderDescription': 'There are no older events.',
  'envShield.events.emptyFilteredDescription':
    'No event matches these filters.',

  // Shield address lookup
  'envShield.lookup.title': 'Address lookup',
  'envShield.lookup.description':
    'Check what Shield would decide for a client address or TLS fingerprint in this environment, and why.',
  'envShield.lookup.addressLabel': 'Address',
  'envShield.lookup.ja4Label': 'JA4 fingerprint (optional)',
  'envShield.lookup.submit': 'Look up',
  'envShield.lookup.validation.required':
    'Enter an address, a JA4 fingerprint, or both.',
  'envShield.lookup.resource': 'Shield lookup',
  'envShield.lookup.loadingAria': 'Looking up',
  'envShield.lookup.withConnector': 'with',
  'envShield.lookup.explanationAllowed':
    'An operator allow entry matches, so this client passes whatever else it matches.',
  'envShield.lookup.explanationPass': 'No list names this client.',
  'envShield.lookup.explanationEnforced':
    'This environment is in {{mode}} mode, so the verdict is acted on.',
  'envShield.lookup.explanationRecorded':
    'This environment is in {{mode}} mode, so the verdict is only recorded.',
  'envShield.lookup.whyHeading': 'Why',
  'envShield.lookup.noSnapshot':
    'No snapshot is compiled yet; only the built-in lists were checked.',
  'envShield.lookup.snapshotRevision': 'Snapshot revision {{revision}}.',

  // Shield bypass tokens
  'envShield.tokens.validation.nameRequired':
    'Name the token after what will send it.',
  'envShield.tokens.validation.nameMax': 'At most 128 characters.',
  'envShield.tokens.createErrorTitle': 'Failed to create bypass token',
  'envShield.tokens.createSuccessToast':
    'Bypass token created. Copy it now; it is not shown again.',
  'envShield.tokens.revokeErrorTitle': 'Failed to revoke bypass token',
  'envShield.tokens.revokeSuccessToast': 'Bypass token revoked',
  'envShield.tokens.createButton': 'Create token',
  'envShield.tokens.title': 'Bypass tokens',
  'envShield.tokens.description':
    'Monitors, CI and API clients that send a token in the X-WebCasa-Shield-Token header are never challenged.',
  'envShield.tokens.resource': 'Bypass tokens',
  'envShield.tokens.loadingAria': 'Loading bypass tokens',
  'envShield.tokens.emptyTitle': 'No bypass tokens yet',
  'envShield.tokens.emptyDescription':
    'Create one for each monitor or client that must reach this environment without a challenge.',
  'envShield.tokens.colName': 'Name',
  'envShield.tokens.colScope': 'Scope',
  'envShield.tokens.colCreated': 'Created',
  'envShield.tokens.colLastUsed': 'Last used',
  'envShield.tokens.colActions': 'Actions',
  'envShield.tokens.scopeAll': 'All environments',
  'envShield.tokens.scopeEnvironment': 'This environment',
  'envShield.tokens.neverUsed': 'Never',
  'envShield.tokens.revokeAria': 'Revoke {{name}}',
  'envShield.tokens.revokeButton': 'Revoke',
  'envShield.tokens.dialog.revealTitle': 'Copy your bypass token',
  'envShield.tokens.dialog.createTitle': 'Create bypass token',
  'envShield.tokens.dialog.revealDescription':
    'This is the only time the token is shown. Store it where the client that sends it can read it.',
  'envShield.tokens.dialog.createDescription':
    'Requests that carry this token are never challenged in {{environment}}, or in every environment of the service if you choose so.',
  'envShield.tokens.dialog.copyTokenLabel': 'Copy bypass token',
  'envShield.tokens.dialog.howToUseTitle': 'How to use it',
  'envShield.tokens.dialog.howToUsePrefix': 'Send it in the',
  'envShield.tokens.dialog.howToUseSuffix':
    "header on every request, for example from an uptime monitor's custom headers or a CI secret:",
  'envShield.tokens.dialog.copyExampleLabel': 'Copy example request',
  'envShield.tokens.dialog.bulletScopeAll':
    'Shield never challenges or blocks a request that carries it, in every environment of the service, even in attack mode. IP access rules still apply.',
  'envShield.tokens.dialog.bulletScopeEnv':
    'Shield never challenges or blocks a request that carries it, in {{environment}}, even in attack mode. IP access rules still apply.',
  'envShield.tokens.dialog.bulletKeepSecret':
    'Anyone who has it skips Shield, so keep it out of browsers and public code. Revoke it here if it leaks.',
  'envShield.tokens.dialog.savedButton': 'I have saved the token',
  'envShield.tokens.dialog.namePlaceholder': 'Uptime monitor',
  'envShield.tokens.dialog.projectWideLabel': 'Valid in every environment',
  'envShield.tokens.dialog.projectWideHint':
    'Otherwise the token only works in {{environment}}.',
  'envShield.tokens.confirm.resourceType': 'bypass token',
  'envShield.tokens.confirm.consequences':
    'Clients sending this token are treated like any other visitor again, within seconds.',

  // Reachability states & run states
  'reachability.state.reachable': 'Reachable',
  'reachability.state.notReachable': 'Not reachable',
  'reachability.state.checking': 'Checking',
  'reachability.state.unknown': 'Unknown',
  'reachability.runState.running': 'In progress',
  'reachability.runState.succeeded': 'Done',
  'reachability.runState.waiting': 'Waiting for the address to answer',
  'reachability.runState.failed': 'Failed',
  'reachability.runState.interrupted': 'Interrupted',
  'reachability.runState.recovering': 'Recovering',
  'reachability.runState.conflict': 'Needs your decision',
  'reachability.runState.undoing': 'Undoing',
  'reachability.runState.undoPaused': 'Undo needs your decision',
  'reachability.runState.undone': 'Undone',

  // Reachability audience & way-in labels
  'reachability.audience.public': 'Anyone',
  'reachability.audience.private': 'Private',
  'reachability.audience.privateTailscale': 'Private: Tailscale only',
  'reachability.audience.privateNetwork': 'Private: {{network}} only',
  'reachability.audience.signedIn': 'Signed-in people',
  'reachability.audience.tailnetUsers': 'Listed tailnet users',
  'reachability.audience.unsupported': 'Set by a newer Web.Casa',
  'reachability.wayIn.none': 'No way in yet',
  'reachability.wayIn.direct': 'Direct',
  'reachability.wayIn.newTunnel': 'A new tunnel',
  'reachability.wayIn.forwarded': 'Through a proxy',
  'reachability.wayIn.tunnel': 'Tunnel {{name}}',
  'reachability.wayIn.cdn': 'Through {{name}}',
  'reachability.wayIn.privateListener': 'Private listener on {{name}}',
  'reachability.wayIn.controlPlane': 'This server',
  'reachability.wayIn.directTarget': 'Straight to {{name}}',

  // Reachability environment list
  'reachability.list.loadEnvironmentsError': 'Could not load the environments.',
  'reachability.list.otherDomains': 'Other domains',
  'reachability.list.domains': 'Domains',
  'reachability.list.makeAnotherReachable': 'Make another address reachable',
  'reachability.list.makeReachable': 'Make it reachable',
  'reachability.list.checkError': 'Could not tell whether it is reachable.',
  'reachability.list.noAddressYet':
    'No address yet. Make it reachable gives it one.',
  'reachability.list.anAddress': 'an address',
  'reachability.list.setupInProgress':
    'Setup in progress for {{address}}: {{state}}',
  'reachability.list.setupStatus': 'Setup for {{address}}: {{state}}',
  'reachability.list.openRun': 'Open it',

  // Reachability publish-domain helper
  'reachability.publish.noTunnel': 'No tunnel can publish {{address}}.',
  'reachability.publish.missingFields':
    'Publishing {{address}} also needs: {{fields}}.',
  'reachability.publish.listSeparator': ', ',
  'reachability.publish.planNotSaved':
    'The plan for {{address}} was not saved. Try again.',
  'reachability.publish.opensToAnyone':
    '{{address}} is not public now. Adding it here makes it open to anyone.',
  'reachability.delivery.certIssued': 'Certificate issued',
  'reachability.delivery.certFailed': 'Certificate failed',
  'reachability.delivery.certFailedDetail': 'Certificate failed: {{detail}}',
  'reachability.delivery.certPending': 'Certificate pending',
  'reachability.delivery.httpsCloudflare': 'HTTPS by Cloudflare',
  'reachability.delivery.noHttpsCloudflare':
    "No HTTPS: Cloudflare's free certificate does not cover it",
  'reachability.delivery.dnsPublished': 'DNS published',
  'reachability.delivery.dnsFailed': 'DNS not published',
  'reachability.delivery.dnsFailedDetail': 'DNS not published: {{detail}}',
  'reachability.delivery.dnsManual':
    'You add one DNS record; the plan shows exactly which',
  'reachability.delivery.dnsManaged':
    'Web.Casa writes the DNS record with your DNS provider',
  'reachability.delivery.dnsTunnel':
    'The tunnel publishes the DNS record in Cloudflare',
  'reachability.delivery.dnsTailscale':
    'No DNS record: the name resolves inside your tailnet',
  'reachability.delivery.dnsNoChange': 'No DNS change',

  // Reachability warning banner
  'reachability.banner.makeEnvReachable': 'Make {{environment}} reachable:',
  'reachability.banner.subdomainAria': 'Subdomain',
  'reachability.banner.tunnelZoneAria': 'Tunnel zone',
  'reachability.banner.addDomain': 'Add domain',
  'reachability.banner.addingDomain': 'Adding domain…',
  'reachability.banner.notNow': 'Not now',
  'reachability.banner.otherWaysSummary': 'Other ways · Why?',
  'reachability.banner.domainSettings': 'Domain settings',
  'reachability.banner.autoSetupDisabled':
    'Automatic reachability setup is not enabled in this build. Configure {{address}} in Domain settings.',
  'reachability.banner.addAnyway': 'Add anyway',
  'reachability.banner.couldNotAdd': 'Could not add {{address}}: {{detail}}',
  'reachability.banner.serverNoReason': 'the server did not say why.',
  'reachability.banner.tryAgain': 'Try again',
  'reachability.banner.otherWaysLink': 'Other ways to make it reachable',
  'reachability.banner.details': 'Details',
  'reachability.banner.liveAtPrefix': 'Live at',
  'reachability.banner.waitingForAnswer':
    '{{address}} is set up; waiting for it to answer. DNS can take a few minutes.',
  'reachability.banner.addingAddress': 'Adding {{address}}…',
  'reachability.banner.progressError': 'Could not check progress: {{detail}}',
  'reachability.banner.noAnswer': 'no answer.',
  'reachability.banner.addingStopped': 'Adding {{address}} stopped: {{state}}.',
} as const
