// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enProjectEdgeRules = {
  // Resource names
  'projectEdgeRules.resource.singular': 'edge rule',
  'projectEdgeRules.resource.plural': 'edge rules',

  // Environments
  'projectEdgeRules.environment.all': 'All environments',
  'projectEdgeRules.environment.fallback': 'Environment {{id}}',

  // Mutation error titles & toasts
  'projectEdgeRules.toast.createFailed': 'Failed to create edge rule',
  'projectEdgeRules.toast.updateFailed': 'Failed to update edge rule',
  'projectEdgeRules.toast.deleteFailed': 'Failed to delete edge rule',
  'projectEdgeRules.toast.reorderFailed': 'Failed to reorder edge rules',
  'projectEdgeRules.toast.addedTemplate': 'Added "{{name}}" in log-only mode',
  'projectEdgeRules.toast.addedTemplateDescription':
    'It records matches without acting on them. Switch it to enforce when you are happy with it.',
  'projectEdgeRules.toast.duplicated':
    'Added "{{name}}", disabled, at the end of the list',
  'projectEdgeRules.toast.enforced': '"{{name}}" is now enforced',
  'projectEdgeRules.toast.logOnly': '"{{name}}" now only logs matches',
  'projectEdgeRules.toast.deleted': 'Deleted "{{name}}"',
  'projectEdgeRules.toast.saved': 'Saved "{{name}}"',
  'projectEdgeRules.toast.created': 'Created "{{name}}"',
  'projectEdgeRules.toast.savedLogOnlyDescription':
    'It records matches without acting on them.',
  'projectEdgeRules.toast.savedEnforceDescription':
    'It is enforced on matching requests.',

  // Operators
  'projectEdgeRules.operators.eq': 'is',
  'projectEdgeRules.operators.in': 'is any of',
  'projectEdgeRules.operators.in_cidr': 'is in',
  'projectEdgeRules.operators.starts_with': 'starts with',
  'projectEdgeRules.operators.ends_with': 'ends with',
  'projectEdgeRules.operators.contains': 'contains',
  'projectEdgeRules.operators.glob': 'matches pattern',
  'projectEdgeRules.operators.regex': 'matches regex',
  'projectEdgeRules.operators.exists': 'exists',
  'projectEdgeRules.operators.not_exists': 'does not exist',

  // Continents
  'projectEdgeRules.continents.AF': 'Africa',
  'projectEdgeRules.continents.AN': 'Antarctica',
  'projectEdgeRules.continents.AS': 'Asia',
  'projectEdgeRules.continents.EU': 'Europe',
  'projectEdgeRules.continents.NA': 'North America',
  'projectEdgeRules.continents.OC': 'Oceania',
  'projectEdgeRules.continents.SA': 'South America',

  // Bot classes
  'projectEdgeRules.botClasses.human': 'Human',
  'projectEdgeRules.botClasses.search_engine': 'Search engine',
  'projectEdgeRules.botClasses.ai_crawler': 'AI crawler',
  'projectEdgeRules.botClasses.ai_agent': 'AI agent',
  'projectEdgeRules.botClasses.unknown_bot': 'Unknown bot',

  // Keyed field names & placeholders
  'projectEdgeRules.keyed.header': 'header',
  'projectEdgeRules.keyed.query': 'query parameter',
  'projectEdgeRules.keyed.cookie': 'cookie',
  'projectEdgeRules.keyed.headerPlaceholder': 'Header name',
  'projectEdgeRules.keyed.queryPlaceholder': 'Query parameter name',
  'projectEdgeRules.keyed.cookiePlaceholder': 'Cookie name',
  'projectEdgeRules.fields.valuePlaceholder': 'value',

  // Fields: labels, subjects & hints
  'projectEdgeRules.fields.path.label': 'Path',
  'projectEdgeRules.fields.path.subject': 'path',
  'projectEdgeRules.fields.path.hint':
    'Normalized, without the query string. //admin and /%61dmin both read as /admin.',
  'projectEdgeRules.fields.raw_path.label': 'Raw path',
  'projectEdgeRules.fields.raw_path.subject': 'raw path',
  'projectEdgeRules.fields.raw_path.hint':
    'Exactly as received, before normalization. Use it to block encoding tricks such as %2e%2e.',
  'projectEdgeRules.fields.host.label': 'Host',
  'projectEdgeRules.fields.host.subject': 'host',
  'projectEdgeRules.fields.host.hint': 'Lowercase hostname without the port.',
  'projectEdgeRules.fields.method.label': 'Method',
  'projectEdgeRules.fields.method.subject': 'method',
  'projectEdgeRules.fields.method.hint': 'HTTP request method.',
  'projectEdgeRules.fields.ip.label': 'Client IP',
  'projectEdgeRules.fields.ip.subject': 'client ip',
  'projectEdgeRules.fields.ip.hint':
    'IPv4 or IPv6 addresses and CIDR ranges, resolved through trusted proxies.',
  'projectEdgeRules.fields.country.label': 'Country',
  'projectEdgeRules.fields.country.subject': 'country',
  'projectEdgeRules.fields.country.hint':
    'Two-letter ISO country code from the GeoIP database.',
  'projectEdgeRules.fields.continent.label': 'Continent',
  'projectEdgeRules.fields.continent.subject': 'continent',
  'projectEdgeRules.fields.continent.hint': 'From the GeoIP database.',
  'projectEdgeRules.fields.asn.label': 'Network (ASN)',
  'projectEdgeRules.fields.asn.subject': 'network (asn)',
  'projectEdgeRules.fields.asn.hint':
    'Autonomous system number from the GeoIP database.',
  'projectEdgeRules.fields.is_hosting_provider.label':
    'Hosting provider network',
  'projectEdgeRules.fields.is_hosting_provider.subject':
    'hosting provider network',
  'projectEdgeRules.fields.is_hosting_provider.hint':
    'True for cloud and data-centre networks, where most automated traffic originates.',
  'projectEdgeRules.fields.header.label': 'Header',
  'projectEdgeRules.fields.header.subject': 'header',
  'projectEdgeRules.fields.header.hint':
    'Names are case-insensitive. A missing header never matches a value test.',
  'projectEdgeRules.fields.query.label': 'Query parameter',
  'projectEdgeRules.fields.query.subject': 'query parameter',
  'projectEdgeRules.fields.query.hint':
    'A missing parameter never matches a value test.',
  'projectEdgeRules.fields.cookie.label': 'Cookie',
  'projectEdgeRules.fields.cookie.subject': 'cookie',
  'projectEdgeRules.fields.cookie.hint':
    'Cookie values are never written to logs.',
  'projectEdgeRules.fields.user_agent.label': 'User agent',
  'projectEdgeRules.fields.user_agent.subject': 'user agent',
  'projectEdgeRules.fields.user_agent.hint':
    'Client-supplied and easy to fake. Combine it with other conditions.',
  'projectEdgeRules.fields.ja4.label': 'TLS fingerprint (JA4)',
  'projectEdgeRules.fields.ja4.subject': 'tls fingerprint (ja4)',
  'projectEdgeRules.fields.ja4.hint':
    'Identifies the client TLS stack, not an individual visitor. HTTPS only.',
  'projectEdgeRules.fields.bot_class.label': 'Bot class',
  'projectEdgeRules.fields.bot_class.subject': 'bot class',
  'projectEdgeRules.fields.bot_class.hint':
    'From Web.Casa crawler and AI-agent detection.',

  // Actions
  'projectEdgeRules.actions.block.label': 'Block',
  'projectEdgeRules.actions.block.description':
    'Return an error response. Later rules are not checked.',
  'projectEdgeRules.actions.allow.label': 'Allow',
  'projectEdgeRules.actions.allow.description':
    'Skip the remaining edge rules. Rate limits, attack mode and password protection still apply.',
  'projectEdgeRules.actions.challenge.label': 'Challenge',
  'projectEdgeRules.actions.challenge.description':
    'Ask the browser to solve a proof-of-work check. Visitors who pass continue to later rules.',
  'projectEdgeRules.actions.redirect.label': 'Redirect',
  'projectEdgeRules.actions.redirect.description':
    'Send the visitor to another URL or path.',
  'projectEdgeRules.actions.log.label': 'Log',
  'projectEdgeRules.actions.log.description':
    'Record the match and keep checking later rules.',

  // Templates (display metadata only; persisted names stay canonical)
  'projectEdgeRules.templates.cmsProbes.title':
    'Block CMS and secret-file probes',
  'projectEdgeRules.templates.cmsProbes.description':
    'Paths such as /wp-login.php, /.env and /.git/config that scanners try on every site.',
  'projectEdgeRules.templates.adminOffice.title':
    'Restrict /admin to your office network',
  'projectEdgeRules.templates.adminOffice.description':
    'Allow the admin area from one IP range and block it for everyone else.',
  'projectEdgeRules.templates.hostingChallenge.title':
    'Challenge traffic from hosting networks',
  'projectEdgeRules.templates.hostingChallenge.description':
    'Most automated traffic comes from cloud providers. Real visitors rarely do.',
  'projectEdgeRules.templates.docsRedirect.title':
    'Redirect /docs to a docs site',
  'projectEdgeRules.templates.docsRedirect.description':
    'Send /docs/* to another host, keeping the path and query.',

  // Validation messages
  'projectEdgeRules.validation.regexUnsupported':
    'Look-ahead, look-behind and back-references are not supported.',
  'projectEdgeRules.validation.operatorNotAvailable':
    '"{{operator}}" is not available for {{field}}.',
  'projectEdgeRules.validation.keyedRequired': 'Enter the {{field}} name.',
  'projectEdgeRules.validation.invalidHeaderName':
    '"{{key}}" is not a valid header name.',
  'projectEdgeRules.validation.keyedNoSpaces':
    'The {{field}} name cannot contain spaces.',
  'projectEdgeRules.validation.valueRequired': 'Enter a value.',
  'projectEdgeRules.validation.tooManyValues': 'Use at most {{max}} values.',
  'projectEdgeRules.validation.valueTooLong':
    'Values are limited to {{max}} bytes.',
  'projectEdgeRules.validation.invalidSingle':
    '{{values}} is not {{expected}}.',
  'projectEdgeRules.validation.invalidMultiple':
    '{{values}} are not {{expected}}.',
  'projectEdgeRules.validation.expectedCidr':
    'a valid IP address or CIDR range',
  'projectEdgeRules.validation.expectedAsn': 'an AS number',
  'projectEdgeRules.validation.expectedBoolean': 'yes or no',
  'projectEdgeRules.validation.expectedOption': 'a valid {{field}}',
  'projectEdgeRules.validation.expectedCountry': 'a two-letter country code',
  'projectEdgeRules.validation.expectedHostname': 'a hostname',
  'projectEdgeRules.validation.expectedPath': 'a path starting with /',
  'projectEdgeRules.validation.tooManyWildcards':
    'Patterns may use at most {{max}} * wildcards.',
  'projectEdgeRules.validation.blockStatusRange':
    'Block status must be between 400 and 499.',
  'projectEdgeRules.validation.blockBodyTooLong':
    'The response body is limited to {{max}} bytes.',
  'projectEdgeRules.validation.redirectTargetRequired':
    'Enter where to redirect to.',
  'projectEdgeRules.validation.unknownPlaceholder':
    'Unknown placeholder {{placeholder}}. Use {path} or {query}.',
  'projectEdgeRules.validation.redirectHostDelimiter':
    'The host must be followed by /, ?, # or {path}, so a visitor cannot change where the redirect goes.',
  'projectEdgeRules.validation.redirectTargetFormat':
    'Use a path starting with / or an absolute http(s) URL with a fixed host.',
  'projectEdgeRules.validation.redirectProtocolRelative':
    'A path target cannot start with //, /\\ or /{path}: browsers treat those as a different host.',
  'projectEdgeRules.validation.redirectQueryPosition':
    'Put {query} after a ? in the target, for example /new?{query}.',
  'projectEdgeRules.validation.nameRequired': 'Give the rule a name.',
  'projectEdgeRules.validation.nameTooLong':
    'Names are limited to {{max}} characters.',
  'projectEdgeRules.validation.noConditions':
    'Add a condition. A rule without conditions would match every request; to apply it to every request on purpose, add the condition "path starts with /".',
  'projectEdgeRules.validation.maxDepth':
    'Groups can be nested at most {{max}} levels deep.',
  'projectEdgeRules.validation.emptyGroup':
    'Add a condition to this group or remove it.',
  'projectEdgeRules.validation.maxConditions':
    'A rule can have at most {{max}} conditions.',

  // Non-blocking rule warnings
  'projectEdgeRules.warnings.spoofableHeader':
    '{{header}} is set by the client and can be forged. Use the Client IP field, which Web.Casa resolves through trusted proxies.',
  'projectEdgeRules.warnings.allowCaseInsensitivePath':
    'Ignoring case on an Allow rule widens what it lets through: /ADMIN and /Admin are allowed too.',
  'projectEdgeRules.warnings.blockCaseSensitivePath':
    'Path tests are case-sensitive, so /ADMIN does not match /admin. If your app treats paths case-insensitively, turn on "Ignore case".',
  'projectEdgeRules.warnings.allowAmbiguousPath':
    'Allow rules that test the path never match an ambiguous path such as //admin or /%61dmin. Those requests continue to later rules.',
  'projectEdgeRules.warnings.geoIpRequired':
    'Country, continent and network conditions need the GeoIP database. Without it they never match.',
  'projectEdgeRules.warnings.challengeHttpsOnly':
    'Challenges need HTTPS: plain HTTP requests that match are refused with 426 Upgrade Required.',

  // Human-readable descriptions
  'projectEdgeRules.describe.valueListMore': '{{values}} +{{count}} more',
  'projectEdgeRules.describe.booleanTrue': 'request comes from a {{field}}',
  'projectEdgeRules.describe.booleanFalse':
    'request does not come from a {{field}}',
  'projectEdgeRules.describe.keyedSubject': '{{field}} {{key}}',
  'projectEdgeRules.describe.presence': '{{subject}} {{operator}}',
  'projectEdgeRules.describe.condition': '{{subject}} {{operator}} {{value}}',
  'projectEdgeRules.describe.conditionCaseInsensitive':
    '{{subject}} {{operator}} {{value}} (ignoring case)',
  'projectEdgeRules.describe.everyRequest': 'every request',
  'projectEdgeRules.describe.noneOf': 'none of ({{parts}})',
  'projectEdgeRules.describe.noneSeparator': '; ',
  'projectEdgeRules.describe.and': 'and',
  'projectEdgeRules.describe.or': 'or',
  'projectEdgeRules.describe.group': '({{expression}})',
  'projectEdgeRules.describe.actionBlock': 'Block with {{status}}',
  'projectEdgeRules.describe.actionRedirect':
    'Redirect ({{status}}) to {{target}}',

  // EdgeRulesPage
  'projectEdgeRules.page.title': 'Edge rules',
  'projectEdgeRules.page.description':
    'Checked top to bottom before a request reaches your app. The first matching rule decides.',
  'projectEdgeRules.page.addRule': 'Add rule',
  'projectEdgeRules.page.blankRule': 'Blank rule',
  'projectEdgeRules.page.fromExample': 'From an example (log only)',
  'projectEdgeRules.page.loadingStatus': 'Loading edge rules',
  'projectEdgeRules.page.ruleCount.one': '{{count}} rule',
  'projectEdgeRules.page.ruleCount.other': '{{count}} rules',
  'projectEdgeRules.page.testRequest': 'Test a request',
  'projectEdgeRules.page.limitReached':
    'This project has {{max}} rules, the maximum. Combine or delete rules to add more.',
  'projectEdgeRules.page.protectionPrefix':
    'Runs after IP restrictions and before the rest of',
  'projectEdgeRules.page.protectionLink': 'Protection',
  'projectEdgeRules.page.protectionSuffix':
    ". Certificate checks, Web.Casa' challenge pages and the password form always bypass it.",
  'projectEdgeRules.delete.consequences':
    'Requests it matches will be handled by the remaining rules, or reach your app if no other rule matches.',
  'projectEdgeRules.empty.title': 'No edge rules yet',
  'projectEdgeRules.empty.description':
    'Block probes, restrict paths, challenge bots or redirect before requests reach your app.',
  'projectEdgeRules.empty.examplesHeading': 'Start from an example',
  'projectEdgeRules.empty.examplesDescription':
    'Added in log-only mode, so nothing is blocked until you enforce it.',
  'projectEdgeRules.empty.addExampleAria': 'Add example: {{title}}',
  'projectEdgeRules.hits.none': 'No matches yet',
  'projectEdgeRules.hits.count.one': '{{formattedCount}} match',
  'projectEdgeRules.hits.count.other': '{{formattedCount}} matches',
  'projectEdgeRules.table.colRule': 'Rule',
  'projectEdgeRules.table.colAppliesTo': 'Applies to',
  'projectEdgeRules.table.colAction': 'Action',
  'projectEdgeRules.table.colMode': 'Mode',
  'projectEdgeRules.table.colEnabled': 'Enabled',
  'projectEdgeRules.table.colActions': 'Actions',
  'projectEdgeRules.table.editAria': 'Edit {{name}}',
  'projectEdgeRules.table.whenExpression': 'When {{expression}}',
  'projectEdgeRules.mode.enforced': 'Enforced',
  'projectEdgeRules.mode.logOnly': 'Log only',
  'projectEdgeRules.table.disableAria': 'Disable {{name}}',
  'projectEdgeRules.table.enableAria': 'Enable {{name}}',
  'projectEdgeRules.table.moveUpAria': 'Move {{name}} up',
  'projectEdgeRules.table.moveDownAria': 'Move {{name}} down',
  'projectEdgeRules.table.moreActionsAria': 'More actions for {{name}}',
  'projectEdgeRules.table.switchToLogOnly': 'Switch to log only',
  'projectEdgeRules.table.enforce': 'Enforce',
  'projectEdgeRules.table.duplicate': 'Duplicate',

  // EdgeRuleEditor
  'projectEdgeRules.editor.newRule': 'New rule',
  'projectEdgeRules.editor.notFoundBreadcrumb': 'Rule not found',
  'projectEdgeRules.editor.notFoundTitle': 'Edge rule not found',
  'projectEdgeRules.editor.notFoundDescription':
    'Rule {{ruleId}} does not exist in {{projectSlug}}. It may have been deleted.',
  'projectEdgeRules.editor.backToList': 'Back to edge rules',
  'projectEdgeRules.editor.positionDescription':
    'Rule {{position}} of {{total}}, checked top to bottom.',
  'projectEdgeRules.editor.testButton': 'Test',
  'projectEdgeRules.editor.nameLabel': 'Name',
  'projectEdgeRules.editor.optionalTag': '(optional)',
  'projectEdgeRules.editor.ifHeading': 'If',
  'projectEdgeRules.editor.thenHeading': 'Then',
  'projectEdgeRules.editor.fixConditions': 'Fix the highlighted conditions.',
  'projectEdgeRules.editor.redirectPlaceholdersAnd': 'and',
  'projectEdgeRules.editor.redirectPlaceholdersSuffix':
    "insert the visitor's path and query string.",
  'projectEdgeRules.editor.moreOptions': 'More options',
  'projectEdgeRules.editor.moreOptionsHint': 'environment, condition groups',
  'projectEdgeRules.editor.moreOptionsHintWithBody':
    'environment, condition groups, response body',
  'projectEdgeRules.editor.appliesTo': 'Applies to',
  'projectEdgeRules.editor.responseBody': 'Response body',
  'projectEdgeRules.editor.blockBodyHint': 'Plain text, up to {{max}} bytes.',
  'projectEdgeRules.editor.groupTipPrefix': 'Use',
  'projectEdgeRules.editor.groupTipSuffix':
    'under the conditions to mix and/or, or to match when none of a set is true, for example a path that is not requested from your office network.',
  'projectEdgeRules.editor.warningsTitle': 'Check before enforcing',
  'projectEdgeRules.editor.fixHighlighted.one':
    'Fix the highlighted field to save the rule.',
  'projectEdgeRules.editor.fixHighlighted.other':
    'Fix the highlighted fields to save the rule.',
  'projectEdgeRules.editor.enforceLabel': 'Enforce',
  'projectEdgeRules.editor.enforceActiveDescription':
    '{{action}} on matching requests.',
  'projectEdgeRules.editor.enforceOffDescription':
    'Off: matches are only logged, nothing is blocked.',
  'projectEdgeRules.editor.saving': 'Saving…',
  'projectEdgeRules.editor.saveRule': 'Save rule',
  'projectEdgeRules.editor.createRule': 'Create rule',
  'projectEdgeRules.editor.actionLabel': 'Action',
  'projectEdgeRules.editor.responseStatusLabel': 'Response status',
  'projectEdgeRules.editor.redirectToLabel': 'Redirect to',
  'projectEdgeRules.editor.redirectStatusLabel': 'Redirect status',
  'projectEdgeRules.status.block.403': '403 Forbidden',
  'projectEdgeRules.status.block.404': '404 Not Found',
  'projectEdgeRules.status.block.401': '401 Unauthorized',
  'projectEdgeRules.status.block.400': '400 Bad Request',
  'projectEdgeRules.status.block.410': '410 Gone',
  'projectEdgeRules.status.block.429': '429 Too Many Requests',
  'projectEdgeRules.status.block.451': '451 Unavailable For Legal Reasons',
  'projectEdgeRules.status.redirect.302': '302 Found (temporary)',
  'projectEdgeRules.status.redirect.307':
    '307 Temporary Redirect (keeps method)',
  'projectEdgeRules.status.redirect.301': '301 Moved Permanently',
  'projectEdgeRules.status.redirect.308':
    '308 Permanent Redirect (keeps method)',

  // ConditionBuilder
  'projectEdgeRules.conditions.sectionRequest': 'Request',
  'projectEdgeRules.conditions.sectionHeadersAndParams':
    'Headers and parameters',
  'projectEdgeRules.conditions.sectionClient': 'Client',
  'projectEdgeRules.conditions.groupAll': 'All of',
  'projectEdgeRules.conditions.groupAny': 'Any of',
  'projectEdgeRules.conditions.groupNone': 'None of',
  'projectEdgeRules.conditions.rootGroupAria': 'Rule conditions',
  'projectEdgeRules.conditions.nestedGroupAria': 'Condition group',
  'projectEdgeRules.conditions.groupMatchesLabel': 'Group matches',
  'projectEdgeRules.conditions.groupSuffix': 'these',
  'projectEdgeRules.conditions.removeGroupAria': 'Remove condition group',
  'projectEdgeRules.conditions.emptyRoot':
    'No conditions yet. A rule needs at least one.',
  'projectEdgeRules.conditions.emptyNested': 'This group is empty.',
  'projectEdgeRules.conditions.addCondition': 'Add condition',
  'projectEdgeRules.conditions.addGroup': 'Add group',
  'projectEdgeRules.conditions.connectorAnd': 'and',
  'projectEdgeRules.conditions.connectorOr': 'or',
  'projectEdgeRules.conditions.joinWithLabel': 'Join conditions with',
  'projectEdgeRules.conditions.fieldLabel': 'Field',
  'projectEdgeRules.conditions.keyedNameLabel': '{{field}} name',
  'projectEdgeRules.conditions.operatorLabel': 'Operator',
  'projectEdgeRules.conditions.ignoreCaseAria': 'Ignore case',
  'projectEdgeRules.conditions.ignoringCaseTitle': 'Ignoring case',
  'projectEdgeRules.conditions.caseSensitiveTitle':
    'Case-sensitive. Click to ignore case',
  'projectEdgeRules.conditions.removeConditionAria':
    'Remove condition on {{field}}',
  'projectEdgeRules.conditions.valueLabel': 'Value',
  'projectEdgeRules.conditions.booleanYes': 'Yes',
  'projectEdgeRules.conditions.booleanNo': 'No',
  'projectEdgeRules.conditions.chooseOptionPlaceholder': 'Choose a {{field}}',
  'projectEdgeRules.conditions.optionValuesAria': '{{field}} values',
  'projectEdgeRules.conditions.commaSeparatedHint':
    'Separate values with commas',

  // TestRequestSheet
  'projectEdgeRules.test.title': 'Test a request',
  'projectEdgeRules.test.description':
    'Describe a request and see which rule decides it. Nothing is sent; the result updates as you type.',
  'projectEdgeRules.test.resultHeading': 'Result',
  'projectEdgeRules.test.untitledRule': 'Untitled rule',
  'projectEdgeRules.test.normalizedPathPrefix': 'Rules see the path as',
  'projectEdgeRules.test.normalizedPathMiddle': '(received as',
  'projectEdgeRules.test.normalizedPathSuffix': ').',
  'projectEdgeRules.test.noRules': 'There are no rules to evaluate yet.',
  'projectEdgeRules.test.editingTag': '(editing)',
  'projectEdgeRules.test.requestHeading': 'Request',
  'projectEdgeRules.test.methodLabel': 'Method',
  'projectEdgeRules.test.urlLabel': 'URL',
  'projectEdgeRules.test.headersLabel': 'Headers',
  'projectEdgeRules.test.headersHint': 'One Name: value per line.',
  'projectEdgeRules.test.userAgentLabel': 'User agent',
  'projectEdgeRules.test.clientHeading': 'Client',
  'projectEdgeRules.test.ipLabel': 'IP address',
  'projectEdgeRules.test.countryLabel': 'Country',
  'projectEdgeRules.test.continentLabel': 'Continent',
  'projectEdgeRules.test.asnLabel': 'Network (ASN)',
  'projectEdgeRules.test.botClassLabel': 'Bot class',
  'projectEdgeRules.test.ja4Label': 'TLS fingerprint (JA4)',
  'projectEdgeRules.test.hostingLabel': 'Comes from a hosting provider network',
  'projectEdgeRules.test.contextHeading': 'Context',
  'projectEdgeRules.test.environmentLabel': 'Environment',
  'projectEdgeRules.test.anyEnvironment': 'Any environment',
  'projectEdgeRules.test.challengeClearedLabel':
    'Visitor already passed a challenge',
  'projectEdgeRules.test.outcome.disabled': 'Disabled',
  'projectEdgeRules.test.outcome.other_environment': 'Other environment',
  'projectEdgeRules.test.outcome.not_reached': 'Not reached',
  'projectEdgeRules.test.outcome.no_match': 'No match',
  'projectEdgeRules.test.outcome.ambiguous_path': 'Skipped: ambiguous path',
  'projectEdgeRules.test.outcome.logged': 'Matched, logged',
  'projectEdgeRules.test.outcome.challenge_passed':
    'Matched, challenge already passed',
  'projectEdgeRules.test.outcome.decided': 'Matched and decided',
  'projectEdgeRules.test.outcome.untestable': "Can't test here",
  'projectEdgeRules.test.decision.forward.label': 'Forwarded',
  'projectEdgeRules.test.decision.forward.detail':
    'No rule decided this request. It continues to rate limiting, attack mode and password protection, then your app.',
  'projectEdgeRules.test.decision.unknown.label': "Can't tell",
  'projectEdgeRules.test.decision.unknown.detail':
    "\"{{name}}\" uses a regular expression the browser can't run the way the proxy does, so this tester can't say whether it matches. Simplify the pattern, or check the rule's hit counter after saving it log-only.",
  'projectEdgeRules.test.decision.allow.label': 'Allowed',
  'projectEdgeRules.test.decision.allow.detail':
    '"{{name}}" allowed it. Later edge rules were skipped; rate limiting, attack mode and password protection still apply.',
  'projectEdgeRules.test.decision.block.label': 'Blocked ({{status}})',
  'projectEdgeRules.test.decision.block.detail':
    '"{{name}}" returned {{status}}. The request never reached your app.',
  'projectEdgeRules.test.decision.challenge.label': 'Challenged',
  'projectEdgeRules.test.decision.challenge.detail':
    '"{{name}}" served the challenge page. After passing it the visitor continues to the next rules.',
  'projectEdgeRules.test.decision.redirect.label': 'Redirected ({{status}})',
  'projectEdgeRules.test.decision.redirect.detail':
    '"{{name}}" redirected to {{location}}.',
} as const
