// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enProjectIntegrations = {
  // Project Webhooks
  'projectWebhooks.description':
    'Configure webhooks to receive real-time notifications about events in your service',
  'projectWebhooks.addWebhook': 'Add webhook',
  'projectWebhooks.loadFailedTitle': 'Failed to load webhooks',
  'projectWebhooks.loadFailedFallback':
    'An unexpected error occurred while loading webhooks',
  'projectWebhooks.loadOneFailedTitle': 'Failed to load webhook',
  'projectWebhooks.unexpectedError': 'An unexpected error occurred',
  'projectWebhooks.status.enabled': 'Enabled',
  'projectWebhooks.status.disabled': 'Disabled',
  'projectWebhooks.status.secured': 'Secured',
  'projectWebhooks.createdDate': 'Created {{date}}',
  'projectWebhooks.updatedSuffix': 'Updated {{date}}',
  'projectWebhooks.openMenuAria': 'Open menu',
  'projectWebhooks.viewDetails': 'View details',
  'projectWebhooks.emptyTitle': 'No webhooks configured',
  'projectWebhooks.emptyDescription':
    'Webhooks allow you to receive real-time HTTP notifications about events in your service, such as deployments, errors, and more.',
  'projectWebhooks.createFirst': 'Create your first webhook',
  'projectWebhooks.delete.resourceType': 'webhook',
  'projectWebhooks.delete.consequences':
    'Event notifications to this endpoint stop immediately.',
  'projectWebhooks.toast.deleted': 'Webhook deleted successfully',
  'projectWebhooks.toast.deleteFailed': 'Failed to delete webhook',
  'projectWebhooks.toast.created': 'Webhook created successfully',
  'projectWebhooks.toast.createFailed': 'Failed to create webhook',
  'projectWebhooks.toast.updated': 'Webhook updated successfully',
  'projectWebhooks.toast.updateFailed': 'Failed to update webhook',
  'projectWebhooks.validation.urlRequired': 'URL is required',
  'projectWebhooks.validation.urlInvalid': 'Must be a valid URL',
  'projectWebhooks.validation.eventsRequired': 'Select at least one event',
  'projectWebhooks.create.title': 'Create webhook',
  'projectWebhooks.create.description':
    'Configure a webhook endpoint to receive real-time notifications',
  'projectWebhooks.create.submit': 'Create webhook',
  'projectWebhooks.edit.title': 'Edit webhook',
  'projectWebhooks.edit.description':
    'Update webhook configuration and event subscriptions',
  'projectWebhooks.edit.submit': 'Update webhook',
  'projectWebhooks.form.endpointTitle': 'Endpoint configuration',
  'projectWebhooks.form.endpointDescription':
    'Specify the URL where webhook events will be delivered',
  'projectWebhooks.form.urlLabel': 'Webhook URL',
  'projectWebhooks.form.urlDescription':
    'The endpoint that will receive webhook events via HTTP POST requests',
  'projectWebhooks.form.secretLabel': 'Signing Secret (Optional)',
  'projectWebhooks.form.secretPlaceholder':
    'Enter a secret for HMAC signature verification',
  'projectWebhooks.form.secretUpdatePlaceholder':
    'Enter new secret to update, or leave empty to keep existing',
  'projectWebhooks.form.secretDescription':
    'Used to verify webhook authenticity via HMAC signatures in the X-Webhook-Signature header. If provided, all webhook requests will include a signature you can verify.',
  'projectWebhooks.form.secretUpdateDescription':
    'This webhook has a secret configured. Leave empty to keep the existing secret, or enter a new one to update it.',
  'projectWebhooks.form.enableLabel': 'Enable webhook',
  'projectWebhooks.form.enableCreateDescription':
    'Start receiving events immediately after creation',
  'projectWebhooks.form.enableEditDescription':
    'Control whether this webhook receives events',
  'projectWebhooks.form.eventsTitle': 'Event subscriptions',
  'projectWebhooks.form.eventsDescription':
    'Choose which events should trigger this webhook',
  'projectWebhooks.form.eventTypesLoadFailed':
    'Failed to load event types. Please try again later.',
  'projectWebhooks.detail.title': 'Webhook details',
  'projectWebhooks.detail.status': 'Status',
  'projectWebhooks.detail.successRate': 'Success rate',
  'projectWebhooks.detail.successSummary':
    '{{success}} successful, {{failed}} failed',
  'projectWebhooks.detail.totalDeliveries': 'Total deliveries',
  'projectWebhooks.detail.lastDeliveries': 'Last 100 deliveries',
  'projectWebhooks.detail.configTitle': 'Configuration',
  'projectWebhooks.detail.configDescription': 'Webhook endpoint and settings',
  'projectWebhooks.detail.endpointUrl': 'Endpoint URL',
  'projectWebhooks.detail.openUrlAria': 'Open webhook URL in a new tab',
  'projectWebhooks.detail.subscribedEvents': 'Subscribed Events',
  'projectWebhooks.detail.securityLabel': 'Security:',
  'projectWebhooks.detail.hmacEnabled': 'HMAC signing enabled',
  'projectWebhooks.detail.noSecret': 'No secret configured',
  'projectWebhooks.detail.createdAt': 'Created: {{date}}',
  'projectWebhooks.detail.updatedAt': 'Updated: {{date}}',
  'projectWebhooks.detail.deliveriesTitle': 'Recent deliveries',
  'projectWebhooks.detail.deliveriesDescription':
    'Delivery history and event invocations',
  'projectWebhooks.detail.col.status': 'Status',
  'projectWebhooks.detail.col.event': 'Event',
  'projectWebhooks.detail.col.eventId': 'Event ID',
  'projectWebhooks.detail.col.timestamp': 'Timestamp',
  'projectWebhooks.detail.col.duration': 'Duration',
  'projectWebhooks.detail.col.attempts': 'Attempts',
  'projectWebhooks.detail.emptyDeliveriesTitle': 'No deliveries yet',
  'projectWebhooks.detail.emptyDeliveriesDescription':
    'Webhook deliveries will appear here when events matching your subscriptions occur in this service.',
  'projectWebhooks.delivery.title': 'Delivery details',
  'projectWebhooks.delivery.description':
    'Event delivery information and response details',
  'projectWebhooks.delivery.success': 'Success',
  'projectWebhooks.delivery.failed': 'Failed',
  'projectWebhooks.delivery.eventType': 'Event type',
  'projectWebhooks.delivery.eventId': 'Event ID',
  'projectWebhooks.delivery.timestamp': 'Timestamp',
  'projectWebhooks.delivery.duration': 'Duration',
  'projectWebhooks.delivery.durationSeconds': '{{seconds}}s',
  'projectWebhooks.delivery.na': 'N/A',
  'projectWebhooks.delivery.statusCode': 'Status code',
  'projectWebhooks.delivery.attemptNumber': 'Attempt number',
  'projectWebhooks.delivery.errorMessage': 'Error message',
  'projectWebhooks.delivery.noResponseData': 'No response data available',
  'projectWebhooks.delivery.metadataTitle': 'Delivery Metadata',
  'projectWebhooks.delivery.deliveryId': 'Delivery ID:',
  'projectWebhooks.delivery.webhookId': 'Webhook ID:',
  'projectWebhooks.delivery.deliveredAt': 'Delivered At: {{date}}',

  // Project Cron Jobs
  'projectCron.status.running': 'Running',
  'projectCron.status.success': 'Success',
  'projectCron.status.skipped': 'Skipped',
  'projectCron.status.failed': 'Failed',
  'projectCron.col.time': 'Time',
  'projectCron.col.status': 'Status',
  'projectCron.col.responseTime': 'Response Time',
  'projectCron.col.details': 'Details',
  'projectCron.details.workflowRun': 'Workflow run',
  'projectCron.details.httpStatus': 'Status: {{code}}',
  'projectCron.backAria': 'Back to cron jobs',
  'projectCron.title': 'Cron job details',
  'projectCron.description':
    'View cron job configuration and execution history',
  'projectCron.configTitle': 'Configuration',
  'projectCron.refreshConfigErrorTitle': "Couldn't refresh cron job",
  'projectCron.refreshConfigErrorBody':
    'Showing the last loaded configuration.',
  'projectCron.retrying': 'Retrying…',
  'projectCron.retryConfig': 'Retry configuration',
  'projectCron.loadingConfigAria': 'Loading cron job configuration',
  'projectCron.loadConfigErrorTitle': "Couldn't load cron job",
  'projectCron.loadConfigErrorDescription':
    "The configuration could not be loaded. Retry to check this cron job's schedule.",
  'projectCron.field.startsWorkflow': 'Starts workflow',
  'projectCron.workflowWithInput':
    'Each run is a durable workflow run, with the input set in .temps.yaml; concurrency policy {{policy}}.',
  'projectCron.workflowWithoutInput':
    'Each run is a durable workflow run; concurrency policy {{policy}}.',
  'projectCron.field.path': 'Path',
  'projectCron.field.schedule': 'Schedule',
  'projectCron.field.nextRun': 'Next Run',
  'projectCron.notScheduled': 'Not scheduled',
  'projectCron.field.created': 'Created',
  'projectCron.executionsTitle': 'Recent executions',
  'projectCron.executionsDescription': 'Last 10 executions of this cron job',
  'projectCron.refreshExecutionsErrorTitle': "Couldn't refresh executions",
  'projectCron.refreshExecutionsErrorBody':
    'Showing the last loaded executions.',
  'projectCron.retryExecutions': 'Retry executions',
  'projectCron.loadExecutionsErrorTitle': "Couldn't load executions",
  'projectCron.loadExecutionsErrorDescription':
    'Execution history is unavailable. Retry to see recent runs.',
  'projectCron.emptyExecutionsTitle': 'No executions yet',
  'projectCron.emptyExecutionsDescription':
    'Execution history will appear after this cron job runs.',
  'projectCron.executionsTableAria': 'Recent cron job executions',

  // Project HTTP & Credential Checks
  'projectChecks.loadingChecks': 'Loading checks…',
  'projectChecks.loadingConfig': 'Loading check configuration…',
  'projectChecks.listSeparator': ', ',
  'projectChecks.localFormat.x509': 'X.509 certificates',
  'projectChecks.localFormat.ssh': 'SSH certificates',
  'projectChecks.localFormat.openpgp': 'OpenPGP keys',
  'projectChecks.localFormat.kubeconfigs': 'kubeconfigs',
  'projectChecks.localFormat.jwts': 'JWTs',
  'projectChecks.artifactExpires': '{{label}} · expires {{date}}',
  'projectChecks.filter.healthy': 'Healthy',
  'projectChecks.filter.warning': 'Warning',
  'projectChecks.filter.error': 'Not healthy',
  'projectChecks.filter.unchecked': 'Not checked',
  'projectChecks.source.automaticExpiry': 'Automatic expiry check',
  'projectChecks.source.automaticDetection': 'Automatic detection',
  'projectChecks.source.localExpiry': 'Local expiry check',
  'projectChecks.source.customHttp': 'Custom HTTP check',
  'projectChecks.subject.envVar': 'Variable',
  'projectChecks.subject.secret': 'Secret',
  'projectChecks.history.trackingStarted': 'History tracking started',
  'projectChecks.history.detectionUnavailable':
    'Credential could not be read for automatic detection',
  'projectChecks.history.created': '{{noun}} created',
  'projectChecks.history.valueChanged': 'Value rotated',
  'projectChecks.history.settingsChanged': '{{noun}} settings updated',
  'projectChecks.history.scopeChanged': 'Access scope changed',
  'projectChecks.history.checkAdded': 'Check added',
  'projectChecks.history.checkUpdated': 'Check updated',
  'projectChecks.history.checkRemoved': 'Check removed',
  'projectChecks.history.checkPaused': 'Check paused',
  'projectChecks.history.checkResumed': 'Check resumed',
  'projectChecks.history.verification': 'Verification completed',
  'projectChecks.history.activityFallback': '{{noun}} activity',
  'projectChecks.scope.allEnvironments': 'All environments',
  'projectChecks.scope.environments.one': '{{count}} environment',
  'projectChecks.scope.environments.other': '{{count}} environments',
  'projectChecks.scope.onlyServices': '{{scope}} · only {{services}}',
  'projectChecks.status.healthy': 'healthy',
  'projectChecks.status.warning': 'warning',
  'projectChecks.status.error': 'error',
  'projectChecks.status.pending': 'pending',
  'projectChecks.status.unknown': 'unknown',
  'projectChecks.indicator.pausedLabel': '{{name}}: paused',
  'projectChecks.indicator.statusLabel': '{{name}}: {{status}}',
  'projectChecks.indicator.awaitingLabel': '{{name}}: awaiting check',
  'projectChecks.indicator.pausedDetail': 'Scheduled checks are paused.',
  'projectChecks.indicator.checkedDetail':
    '{{findings}} Last checked {{checkedAt}}.',
  'projectChecks.indicator.pendingDetail':
    'The first check has not completed yet.',
  'projectChecks.indicator.issuesCount': '{{count}} issues',
  'projectChecks.indicator.noIssues': 'No issues',
  'projectChecks.indicator.triggerAria': 'Checks: {{label}}',
  'projectChecks.indicator.popoverTitle': 'Checks',
  'projectChecks.indicator.emptyDescription':
    'No checks configured. Credential validity, expiration, and credits have not been verified.',
  'projectChecks.indicator.viewDetails': 'View details',
  'projectChecks.catalog.sectionAria': 'Credential provider catalog',
  'projectChecks.catalog.title': 'Supported providers',
  'projectChecks.catalog.description':
    '{{count}} support automatic daily checks for recognized tokens. Other templates need explicit configuration.',
  'projectChecks.catalog.searchAria': 'Search credential providers',
  'projectChecks.catalog.searchPlaceholder':
    'Search providers, endpoints, or capabilities…',
  'projectChecks.catalog.disclaimer':
    'Checks verify access to the listed endpoint. They do not verify credits or expiration unless stated. Choosing a template does not send a credential. Manual templates can use non-secret variables; write-only secrets require a recognized automatic provider.',
  'projectChecks.catalog.empty':
    'No matching providers. Try another search or configure a custom HTTP check.',
  'projectChecks.catalog.automatic': 'Automatic',
  'projectChecks.catalog.configureManually': 'Configure manually',
  'projectChecks.catalog.docsLink': 'Provider documentation',
  'projectChecks.catalog.docsFor': 'for {{name}}',
  'projectChecks.catalog.useTemplateAria': 'Use {{name}} template',
  'projectChecks.catalog.selected': 'Selected',
  'projectChecks.catalog.use': 'Use',
  'projectChecks.catalog.count.one': '{{count}} provider',
  'projectChecks.catalog.count.other': '{{count}} providers',
  'projectChecks.catalog.pageOf': 'Page {{current}} of {{total}}',
  'projectChecks.catalog.prev': 'Previous providers',
  'projectChecks.catalog.next': 'Next providers',
  'projectChecks.kind.httpTitle': 'Provider API',
  'projectChecks.kind.httpDescription':
    'Calls a read-only HTTPS endpoint to verify access, expiry, and credits.',
  'projectChecks.kind.localTitle': 'Credential expiry',
  'projectChecks.kind.localDescription':
    'Reads certificates, SSH certificates, OpenPGP keys, kubeconfigs and JWTs on this server and warns before they expire. Nothing is sent.',
  'projectChecks.defaultName.http': '{{key}} check',
  'projectChecks.defaultName.local': '{{key}} expiry',
  'projectChecks.defaultName.preset': '{{name}} verification',
  'projectChecks.validation.warningDays':
    'Use 1–8 warning thresholds between 1 and 365 days, e.g. 30, 7, 1.',
  'projectChecks.validation.metricThresholds':
    'Use a JSON pointer and valid numeric thresholds.',
  'projectChecks.toast.detectFailed':
    'Could not detect this credential. Check your permissions.',
  'projectChecks.toast.localAdded':
    'Expiry check added. The first run is scheduled.',
  'projectChecks.toast.httpAdded':
    'HTTP check added. The first run is scheduled.',
  'projectChecks.toast.saveFailed':
    'Could not save the check. Check the endpoint, thresholds, credential, and your permissions.',
  'projectChecks.toast.updateFailed':
    'Could not update the check. It may already be running, or you may lack permission.',
  'projectChecks.sectionAria': 'Check configuration',
  'projectChecks.title': 'Checks for {{key}}',
  'projectChecks.description':
    'Verify API access, expiration, and numeric thresholds with a read-only HTTPS request, or watch a certificate’s expiry without sending it anywhere. Write-only secrets can only use their recognized provider’s reviewed endpoint and authentication headers. Custom destinations require an explicit credential.',
  'projectChecks.alertsNotConfiguredPrefix':
    'Checks run without alerts until you',
  'projectChecks.alertsNotConfiguredLink': 'configure notifications',
  'projectChecks.alertsNotConfiguredSuffix': '.',
  'projectChecks.loadChecksFailed': 'Could not load checks.',
  'projectChecks.action.checkNow': 'Check now',
  'projectChecks.action.pause': 'Pause',
  'projectChecks.action.resume': 'Resume',
  'projectChecks.delete.resourceType': 'check',
  'projectChecks.delete.consequences':
    'It stops monitoring {{key}} and its alerts no longer fire.',
  'projectChecks.loadPresetsFailed': 'Could not load provider catalog.',
  'projectChecks.retryProviders': 'Retry providers',
  'projectChecks.checkTypeLegend': 'Check type',
  'projectChecks.addCheckHeading': 'Add a check',
  'projectChecks.detecting': 'Detecting…',
  'projectChecks.detectProvider': 'Detect provider',
  'projectChecks.detect.localArtifactsIntro':
    'This value holds items that expire. A local expiry check reads them on this server.',
  'projectChecks.detect.useLocal': 'Use a local expiry check',
  'projectChecks.detect.suggestedMatches':
    'Suggested matches: {{candidates}}. Choose a template and verify its endpoint below.',
  'projectChecks.detect.noApiMatch': 'No API provider matched.',
  'projectChecks.detect.noMatch':
    'No matching provider or expiring item found. Local expiry checks read {{formats}}; for anything else, configure a custom HTTP check below.',
  'projectChecks.detect.localNote':
    'Detection runs locally; no credential has been sent.',
  'projectChecks.field.type': 'Type',
  'projectChecks.field.template': 'Template',
  'projectChecks.customTemplateLabel': 'Custom HTTP / Web.Casa',
  'projectChecks.field.name': 'Name',
  'projectChecks.field.endpoint': 'Endpoint',
  'projectChecks.field.endpointHelp':
    'Public HTTPS only. Requests use GET, expect HTTP 200, and never follow redirects.',
  'projectChecks.field.credentialHeader': 'Credential header',
  'projectChecks.field.headerPrefix': 'Header value prefix',
  'projectChecks.field.headerPrefixPlaceholder':
    'Bearer (with a trailing space)',
  'projectChecks.field.storedValueNote':
    'Uses the stored value of {{key}}. Saving this check authorizes sending it to the endpoint above.',
  'projectChecks.field.expirationField': 'Expiration field (optional)',
  'projectChecks.field.expirationPlaceholder':
    '/expires_at or header:github-authentication-token-expiration',
  'projectChecks.field.expirationHelp':
    'Warns at 30, 7, and 1 day. Missing expiration data is shown as unknown.',
  'projectChecks.field.metricField': 'Balance or spending field (optional)',
  'projectChecks.field.alertWhen': 'Alert when',
  'projectChecks.comparison.below': 'Below threshold',
  'projectChecks.comparison.above': 'Above threshold',
  'projectChecks.field.warning': 'Warning',
  'projectChecks.field.critical': 'Critical (optional)',
  'projectChecks.field.schedule': 'Schedule',
  'projectChecks.schedule.daily': 'Daily',
  'projectChecks.schedule.every6Hours': 'Every 6 hours',
  'projectChecks.schedule.hourly': 'Hourly',
  'projectChecks.saving': 'Saving…',
  'projectChecks.saveCheck': 'Save check',
  'projectChecks.local.warningDaysLabel': 'Warn before expiry (days)',
  'projectChecks.local.warningDaysHelp':
    'Up to 8 thresholds between 1 and 365 days, e.g. 30, 7, 1. Every expiring item in the value is checked; the earliest decides the result.',
  'projectChecks.local.explanation':
    'Reads the stored value of {{key}} on this server, raw or base64-encoded: {{formats}}. The value is never sent anywhere, private key material is never interpreted, and kubeconfig file paths and exec plugins are ignored.',

  // Project Monitoring
  'projectMonitoring.toast.updateFailed':
    'Failed to update monitoring settings',
  'projectMonitoring.performanceMetrics.label': 'Performance metrics',
  'projectMonitoring.performanceMetrics.description':
    'Collect and display performance metrics for your deployments.',
  'projectMonitoring.sessionRecording.label': 'Session recording',
  'projectMonitoring.sessionRecording.description':
    'Record user sessions for debugging and analytics.',

  // Project Internal Access
  'projectInternalAccess.thisEnvironment': 'this environment',
  'projectInternalAccess.envFallback': 'environment {{id}}',
  'projectInternalAccess.callerAllEnvs': '{{project}}, all environments',
  'projectInternalAccess.callerEnv': '{{project}}, {{environment}}',
  'projectInternalAccess.scope.allEnvironments': 'all environments',
  'projectInternalAccess.scope.targetOnly': '{{environment}} only',
  'projectInternalAccess.scope.fromCaller': '{{target}}, from {{environment}}',
  'projectInternalAccess.scope.separator': '; ',
  'projectInternalAccess.role.platformAdmin': 'Platform admin',
  'projectInternalAccess.role.reader': 'Reader',
  'projectInternalAccess.role.apiReader': 'API reader',
  'projectInternalAccess.writeBlock':
    'Your role ({{role}}) cannot change internal access; it needs projects:write.',
  'projectInternalAccess.validation.descriptionMax':
    'At most {{max}} characters',
  'projectInternalAccess.diagnostic.allowedTitle': 'Calls are allowed',
  'projectInternalAccess.diagnostic.projectAllowedDetail':
    '{{owner}} lets every environment of {{caller}} call this address.',
  'projectInternalAccess.diagnostic.someEnvsTitle':
    'Only some environments may call it',
  'projectInternalAccess.diagnostic.someEnvsDetail':
    '{{owner}} lets only some environments of {{caller}} call this address. The others get 403.',
  'projectInternalAccess.diagnostic.deniedTitle': 'Calls get 403',
  'projectInternalAccess.diagnostic.projectDeniedDetail':
    'The name resolves, but {{owner}} belongs to another project. The internal proxy refuses {{caller}} until {{target}} allows it under Internal access.',
  'projectInternalAccess.diagnostic.sandboxAllowedDetail':
    '{{owner}} lets sandbox {{sandboxId}} call this address over plain http.',
  'projectInternalAccess.diagnostic.sandboxDeniedDetail':
    'The internal proxy refuses sandbox {{sandboxId}} until {{target}} adds it as a caller under Internal access.',
  'projectInternalAccess.card.title': 'Internal access',
  'projectInternalAccess.card.envTitle': 'Internal access to this environment',
  'projectInternalAccess.card.description':
    "Other projects that may call this project's *.temps.local addresses.",
  'projectInternalAccess.card.envDescription':
    'Other projects that may call {{address}}.',
  'projectInternalAccess.card.noGrantsPrefix':
    "Only {{projectName}}'s own environments can call it: another project running",
  'projectInternalAccess.card.noGrantsSuffix':
    'gets a 403. Allow a project below.',
  'projectInternalAccess.searchPlaceholder': 'Search…',
  'projectInternalAccess.lookup.failedTitle':
    'Could not check which {{plural}} are allowed',
  'projectInternalAccess.lookup.failedFallback':
    'The grants could not be loaded.',
  'projectInternalAccess.lookup.failedDescription':
    '{{detail}} Allowing is paused until this check succeeds.',
  'projectInternalAccess.lookup.incomplete':
    'This project holds more grants than one lookup returns, so which {{plural}} are allowed cannot be shown. Allowing is paused.',
  'projectInternalAccess.rows.loadFailedTitle': 'Could not load {{plural}}',
  'projectInternalAccess.rows.loadFailedFallback':
    'The {{plural}} could not be loaded.',
  'projectInternalAccess.row.allowed': 'Allowed',
  'projectInternalAccess.row.projectWide': 'Project-wide',
  'projectInternalAccess.row.changeRefused': 'The change was refused.',
  'projectInternalAccess.row.allowedNeedsWrite':
    'Allowed · Needs projects:write',
  'projectInternalAccess.row.needsWrite': 'Needs projects:write',
  'projectInternalAccess.row.setOnProjectCard': "Set on the project's card",
  'projectInternalAccess.row.removeAria': 'Remove internal access for {{name}}',
  'projectInternalAccess.row.removing': 'Removing…',
  'projectInternalAccess.row.remove': 'Remove',
  'projectInternalAccess.row.allowAria': 'Allow {{name}}',
  'projectInternalAccess.row.allowing': 'Allowing…',
  'projectInternalAccess.row.checking': 'Checking…',
  'projectInternalAccess.row.paused': 'Paused',
  'projectInternalAccess.row.allow': 'Allow',
  'projectInternalAccess.limits.triggerAria': 'Allow {{name}} with limits',
  'projectInternalAccess.limits.triggerLabel': 'Limit…',
  'projectInternalAccess.limits.fromLabel': 'From',
  'projectInternalAccess.limits.allCallerEnvs':
    'All its environments, including new ones',
  'projectInternalAccess.limits.envOnly': '{{name}} only',
  'projectInternalAccess.limits.mayCallLabel': 'May call',
  'projectInternalAccess.limits.allTargetEnvs':
    'Every environment of {{targetName}}',
  'projectInternalAccess.limits.reasonLabel': 'Reason (optional)',
  'projectInternalAccess.limits.reasonPlaceholder':
    'e.g. the agent tests the orders API',
  'projectInternalAccess.callers.title': 'Projects',
  'projectInternalAccess.callers.pluralLower': 'projects',
  'projectInternalAccess.callers.searchAria': 'Search projects',
  'projectInternalAccess.callers.empty': 'There is no other project to allow.',
  'projectInternalAccess.callers.emptySearch': 'No project matches “{{term}}”.',
  'projectInternalAccess.callers.pagesAria': 'Project pages',
  'projectInternalAccess.toast.allowed': '{{caller}} can now call {{target}}',
  'projectInternalAccess.toast.removed':
    '{{caller}} can no longer call {{target}}',
  'projectInternalAccess.remove.resourceType': 'internal access',
  'projectInternalAccess.remove.verb': 'Remove',
  'projectInternalAccess.remove.consequences':
    'Calls from {{caller}} to {{target}} get 403 again within seconds.',
  'projectWebhooks.category.deployment': 'Deployment',
  'projectWebhooks.category.project': 'Project',
  'projectWebhooks.category.domain': 'Domain',
  'projectWebhooks.category.backup': 'Backup',
  'projectWebhooks.category.email': 'Email',
  'projectWebhooks.event.deployment.created.label': 'Deployment Created',
  'projectWebhooks.event.deployment.created.desc':
    'Triggered when a new deployment is initiated',
  'projectWebhooks.event.deployment.succeeded.label': 'Deployment Succeeded',
  'projectWebhooks.event.deployment.succeeded.desc':
    'Triggered when a deployment completes successfully',
  'projectWebhooks.event.deployment.failed.label': 'Deployment Failed',
  'projectWebhooks.event.deployment.failed.desc':
    'Triggered when a deployment fails',
  'projectWebhooks.event.deployment.cancelled.label': 'Deployment Cancelled',
  'projectWebhooks.event.deployment.cancelled.desc':
    'Triggered when a deployment is cancelled',
  'projectWebhooks.event.deployment.ready.label': 'Deployment Ready',
  'projectWebhooks.event.deployment.ready.desc':
    'Triggered when a deployment is ready to receive traffic',
  'projectWebhooks.event.project.created.label': 'Project Created',
  'projectWebhooks.event.project.created.desc':
    'Triggered when a new project is created',
  'projectWebhooks.event.project.deleted.label': 'Project Deleted',
  'projectWebhooks.event.project.deleted.desc':
    'Triggered when a project is deleted',
  'projectWebhooks.event.domain.created.label': 'Domain Created',
  'projectWebhooks.event.domain.created.desc':
    'Triggered when a new domain is added to a project',
  'projectWebhooks.event.domain.provisioned.label': 'Domain Provisioned',
  'projectWebhooks.event.domain.provisioned.desc':
    'Triggered when SSL is provisioned for a domain',
  'projectWebhooks.event.backup.started.label': 'Backup Started',
  'projectWebhooks.event.backup.started.desc': 'Triggered when a backup starts',
  'projectWebhooks.event.backup.completed.label': 'Backup Completed',
  'projectWebhooks.event.backup.completed.desc':
    'Triggered when a backup completes successfully',
  'projectWebhooks.event.backup.failed.label': 'Backup Failed',
  'projectWebhooks.event.backup.failed.desc': 'Triggered when a backup fails',
  'projectWebhooks.event.email.delivered.label': 'Email Delivered',
  'projectWebhooks.event.email.delivered.desc':
    'Triggered when an email is delivered',
  'projectWebhooks.event.email.bounced.label': 'Email Bounced',
  'projectWebhooks.event.email.bounced.desc': 'Triggered when an email bounces',
  'projectWebhooks.event.email.complained.label': 'Email Complained',
  'projectWebhooks.event.email.complained.desc':
    'Triggered when an email receives a complaint',
  'projectChecks.providerDesc.github':
    'Checks authenticated user access. Fine-grained tokens may require user permissions.',
  'projectChecks.providerDesc.gitlab':
    'Checks personal-token access and expiration. Confirm the GitLab host before configuring.',
  'projectChecks.providerDesc.openai':
    'Checks model-list access; does not establish credits or inference access.',
  'projectChecks.providerDesc.anthropic':
    'Checks model-list access; does not establish credits or inference access.',
  'projectChecks.providerDesc.digitalocean':
    'Checks account access. Requires account:read; does not check balance.',
  'projectChecks.providerDesc.doppler':
    'Checks personal-token identity without reading stored secrets.',
  'projectChecks.providerDesc.huggingface':
    'Checks user-token identity; does not establish inference credits.',
  'projectChecks.providerDesc.npm':
    'Checks identity at the public npm registry, not package publishing permissions.',
  'projectChecks.providerDesc.airtable':
    'Checks personal-token identity and access to token metadata.',
  'projectChecks.providerDesc.stripe':
    'Checks account access for secret and restricted keys. Restricted keys may lack permission.',
  'projectChecks.providerDesc.typeform':
    'Checks user-profile access. Requires the accounts:read scope.',
  'projectChecks.providerDesc.readme':
    'Checks project access with the v2 API; older API keys may require migration.',
  'projectChecks.providerDesc.groq':
    'Checks model-list access; does not establish credits or inference access.',
  'projectChecks.providerDesc.replicate':
    'Checks account identity without creating a prediction or spending credits.',
  'projectChecks.providerDesc.resend':
    'Checks domain-list access. Sending-only keys lack permission; configure explicitly.',
  'projectChecks.providerDesc.postman':
    'Checks user identity. Confirm US or EU API region before configuring.',
  'projectChecks.providerDesc.sendgrid':
    'Checks granted API scopes. Confirm global or EU API region before configuring.',
  'projectChecks.providerDesc.vercel':
    'Checks user-profile access. Unrecognized token formats require explicit configuration.',
  'projectChecks.providerDesc.netlify':
    'Checks user-profile access. Ambiguous token formats require explicit configuration.',
  'projectChecks.providerDesc.mistral':
    'Checks model-list access. Ambiguous token formats require explicit configuration; no credit check.',
} as const
