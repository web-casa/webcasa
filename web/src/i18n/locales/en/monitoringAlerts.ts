// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enMonitoringAlerts = {
  // Monitoring sections
  'monitoringSettings.section.alarms': 'Alarms',
  'monitoringSettings.section.rules': 'Rules',
  'monitoringSettings.section.alerts': 'Events',
  'monitoringSettings.section.notifications': 'Preferences',
  'monitoringSettings.section.server': 'Server',
  'monitoringSettings.fallbackTitle': 'Alerts',
  'monitoringSettings.loadError': 'Failed to load preferences',

  // Monitoring settings groups
  'monitoringSettings.group.serviceHealth.title': 'Service health',
  'monitoringSettings.group.serviceHealth.description':
    'Choose which deployment and runtime events trigger alerts.',
  'monitoringSettings.group.domainMonitoring.title': 'Domain monitoring',
  'monitoringSettings.group.domainMonitoring.description':
    'Get notified before domains or certificates expire.',
  'monitoringSettings.group.backupMonitoring.title': 'Backup monitoring',
  'monitoringSettings.group.backupMonitoring.description':
    'Choose which backup events trigger notifications.',
  'monitoringSettings.group.routeMonitoring.title': 'Route monitoring',
  'monitoringSettings.group.deliveryPreferences.title': 'Delivery preferences',
  'monitoringSettings.group.deliveryPreferences.description':
    'Instance-wide preferences for every project. Where notifications are sent is set by providers and routes in Settings → Notifications.',
  'monitoringSettings.group.weeklyDigest.title': 'Weekly digest',

  // Project / service alerts form
  'monitoringSettings.project.deploymentFailures': 'Deployment failures',
  'monitoringSettings.project.buildErrors': 'Build errors',
  'monitoringSettings.project.runtimeErrors': 'Runtime errors',
  'monitoringSettings.project.errorThreshold': 'Error Threshold (per minute)',
  'monitoringSettings.project.timeWindow': 'Time Window (minutes)',
  'monitoringSettings.project.save': 'Save service alerts',

  // Domain alerts form
  'monitoringSettings.domain.sslExpiration': 'SSL certificate expiration',
  'monitoringSettings.domain.daysBeforeExpiration': 'Days before expiration',
  'monitoringSettings.domain.domainExpiration': 'Domain expiration warning',
  'monitoringSettings.domain.dnsChanges': 'DNS configuration changes',
  'monitoringSettings.domain.save': 'Save domain alerts',

  // Backup alerts form
  'monitoringSettings.backup.success': 'Backup success',
  'monitoringSettings.backup.successDescription':
    'Get notified when backups complete successfully',
  'monitoringSettings.backup.failures': 'Backup failures',
  'monitoringSettings.backup.s3ConnectionIssues': 'S3 connection issues',
  'monitoringSettings.backup.retentionViolations':
    'Retention policy violations',
  'monitoringSettings.backup.save': 'Save backup alerts',

  // Route alerts form
  'monitoringSettings.route.downtime': 'Route downtime',
  'monitoringSettings.route.loadBalancerIssues': 'Load balancer issues',
  'monitoringSettings.route.save': 'Save route alerts',

  // Delivery preferences form
  'monitoringSettings.delivery.email': 'Email notifications',
  'monitoringSettings.delivery.slack': 'Slack notifications',
  'monitoringSettings.delivery.slackDescription':
    'Slack messages are delivered by a Slack notification provider, which applies to all projects.',
  'monitoringSettings.delivery.addSlackProvider': 'Add a Slack provider',
  'monitoringSettings.delivery.batchNotifications':
    'Batch similar notifications',
  'monitoringSettings.delivery.batchNotificationsDescription':
    'Group similar alerts to reduce noise',
  'monitoringSettings.delivery.minimumSeverity': 'Minimum alert severity',
  'monitoringSettings.delivery.minimumSeverityPlaceholder':
    'Select minimum severity',
  'monitoringSettings.delivery.severityCritical': 'Critical Only',
  'monitoringSettings.delivery.severityWarning': 'Warning & critical',
  'monitoringSettings.delivery.severityInfo': 'All Notifications',
  'monitoringSettings.delivery.minimumSeverityDescription':
    'Only receive alerts at or above this severity level',
  'monitoringSettings.delivery.save': 'Save preferences',

  // Weekly digest form
  'monitoringSettings.digest.intro':
    "Receive a comprehensive weekly summary of your services' activity, performance, and health metrics",
  'monitoringSettings.digest.enable': 'Enable weekly digest',
  'monitoringSettings.digest.enableDescription':
    'Get a weekly email with service insights and metrics',
  'monitoringSettings.digest.sendDay': 'Send day',
  'monitoringSettings.digest.sendDayPlaceholder': 'Select day',
  'monitoringSettings.digest.dayMonday': 'Monday',
  'monitoringSettings.digest.dayFriday': 'Friday',
  'monitoringSettings.digest.daySunday': 'Sunday',
  'monitoringSettings.digest.sendDayDescription':
    'Day of the week to send the digest',
  'monitoringSettings.digest.sendTime': 'Send Time (24-hour format)',
  'monitoringSettings.digest.sendTimeDescription':
    'Time of day to send the digest',
  'monitoringSettings.digest.sections': 'Digest sections',
  'monitoringSettings.digest.sectionsDescription':
    'Choose which sections to include in your weekly digest',
  'monitoringSettings.digest.sectionPerformance': 'Performance metrics',
  'monitoringSettings.digest.sectionDeployments': 'Deployment activity',
  'monitoringSettings.digest.sectionErrors': 'Error summary',
  'monitoringSettings.digest.sectionFunnels': 'Funnel analytics',
  'monitoringSettings.digest.sectionProjects': 'Service updates',
  'monitoringSettings.digest.save': 'Save digest',
  'monitoringSettings.digest.sendNow': 'Send digest now',
  'monitoringSettings.digest.sending': 'Sending…',
  'monitoringSettings.digest.adminOnlyHint':
    'Only instance administrators can manually trigger the weekly digest.',
  'monitoringSettings.digest.unsavedSettingsHint':
    'Manual trigger uses the last saved digest settings.',
  'monitoringSettings.digest.triggerNoChannels':
    'No notification channels are configured or enabled, so the weekly digest was not delivered.',
  'monitoringSettings.digest.triggerNoData':
    'No activity data was found for the past 7 days, so the weekly digest was skipped.',
  'monitoringSettings.digest.triggerAggregationFailed':
    'Failed to aggregate weekly digest data, so the weekly digest was not sent.',
  'monitoringSettings.digest.triggerDeliveryFailed':
    'Failed to deliver the weekly digest to notification channels.',
  'monitoringSettings.digest.triggerNotDelivered':
    'Weekly digest was not delivered to any notification channel.',
  'monitoringSettings.digest.triggerSuccess':
    'Weekly digest sent successfully.',
  'monitoringSettings.digest.triggerSuccessWithCount':
    'Weekly digest sent to {{count}} notification channel(s).',
  'monitoringSettings.digest.triggerError':
    'Failed to trigger weekly digest: {{reason}}',

  // Save toasts
  'monitoringSettings.save.error': 'Failed to save {{subject}}: {{reason}}',
  'monitoringSettings.save.project.loading': 'Saving service alert settings...',
  'monitoringSettings.save.project.success':
    'Service alert settings saved successfully',
  'monitoringSettings.save.project.subject': 'service alert settings',
  'monitoringSettings.save.domain.loading': 'Saving domain alert settings...',
  'monitoringSettings.save.domain.success':
    'Domain alert settings saved successfully',
  'monitoringSettings.save.domain.subject': 'domain alert settings',
  'monitoringSettings.save.backup.loading': 'Saving backup alert settings...',
  'monitoringSettings.save.backup.success':
    'Backup alert settings saved successfully',
  'monitoringSettings.save.backup.subject': 'backup alert settings',
  'monitoringSettings.save.route.loading': 'Saving route alert settings...',
  'monitoringSettings.save.route.success':
    'Route alert settings saved successfully',
  'monitoringSettings.save.route.subject': 'route alert settings',
  'monitoringSettings.save.delivery.loading': 'Saving delivery preferences...',
  'monitoringSettings.save.delivery.success': 'Delivery preferences saved',
  'monitoringSettings.save.delivery.subject': 'delivery preferences',
  'monitoringSettings.save.digest.loading': 'Saving weekly digest settings...',
  'monitoringSettings.save.digest.success':
    'Weekly digest settings saved successfully',
  'monitoringSettings.save.digest.subject': 'weekly digest settings',

  // Validation messages (schemas.ts)
  'monitoringSettings.validation.errorThresholdRequired':
    'Error threshold is required',
  'monitoringSettings.validation.timeWindowRequired': 'Time window is required',
  'monitoringSettings.validation.daysBeforeExpirationRequired':
    'Days before expiration is required',
  'monitoringSettings.validation.min': 'Must be at least {{min}}',
  'monitoringSettings.validation.max': 'Must be at most {{max}}',
  'monitoringSettings.validation.invalidTimeFormat':
    'Invalid time format (HH:MM)',

  // Disk health card & helpers
  'diskHealth.title': 'Disk health',
  'diskHealth.description':
    'Software RAID arrays and drive wear / media errors (SMART)',
  'diskHealth.loadError': 'Could not load disk health.',
  'diskHealth.raid.degraded.one':
    'degraded · {{count}} member missing or failed',
  'diskHealth.raid.degraded.other':
    'degraded · {{count}} members missing or failed',
  'diskHealth.raid.healthy': 'all members active',
  'diskHealth.alertNote':
    'Alerts fire on a degraded array, wear above {{percent}}%, or any media error.',
  'diskHealth.summary.notReported': 'Not reported',
  'diskHealth.summary.raidDegraded.one':
    '{{degraded}} of {{total}} RAID array degraded',
  'diskHealth.summary.raidDegraded.other':
    '{{degraded}} of {{total}} RAID arrays degraded',
  'diskHealth.summary.raidHealthy.one': '{{total}} RAID array healthy',
  'diskHealth.summary.raidHealthy.other': '{{total}} RAID arrays healthy',
  'diskHealth.summary.drivesRead.one': '{{read}} of {{detected}} drive read',
  'diskHealth.summary.drivesRead.other': '{{read}} of {{detected}} drives read',
  'diskHealth.summary.noneFound': 'No arrays or drives found',
  'diskHealth.drive.worn': '{{percent}}% worn',
  'diskHealth.drive.mediaErrors.one': '{{count}} media error',
  'diskHealth.drive.mediaErrors.other': '{{count}} media errors',
  'diskHealth.drive.written': '{{bytes}} written',
  'diskHealth.drive.noSmartData': 'No SMART data',

  // Node alert rules (NodeAlertRules, AddNodeAlertRuleDialog, node-alert-rules.ts)
  'nodeAlertRules.titleControlPlane': 'Platform alert rules',
  'nodeAlertRules.titleWorker': 'Alert rules',
  'nodeAlertRules.descriptionControlPlane':
    'Alerts the control-plane raises about itself — proxy health and file descriptor (socket) exhaustion. Seeded on startup; retune a threshold or switch a rule off here. You can also add rules on CPU, memory and disk usage. Deleting is deliberately not offered: the defaults are re-seeded on every restart, so only disabling sticks.',
  'nodeAlertRules.descriptionWorker':
    'Alerts raised when this worker runs short of CPU, memory or disk. Each metric has one rule; a rule fires once usage stays beyond its threshold for the configured time.',
  'nodeAlertRules.subjectControlPlane': 'the control plane',
  'nodeAlertRules.subjectWorker': 'this worker',
  'nodeAlertRules.addRecommended': 'Add recommended alerts',
  'nodeAlertRules.addRule': 'Add alert rule',
  'nodeAlertRules.emptyControlPlane':
    'No alert rules on the control-plane node yet. Defaults are seeded the next time the server starts, or add one now.',
  'nodeAlertRules.emptyWorker':
    'No alert rules for this worker yet. Add one, or use "Add recommended alerts" to be told when it passes {{recommended}}.',
  'nodeAlertRules.col.rule': 'Rule',
  'nodeAlertRules.col.firesWhen': 'Fires when',
  'nodeAlertRules.col.for': 'For',
  'nodeAlertRules.col.severity': 'Severity',
  'nodeAlertRules.col.enabled': 'Enabled',
  'nodeAlertRules.thresholdAria': 'Threshold for {{name}}',
  'nodeAlertRules.disableAria': 'Disable {{name}}',
  'nodeAlertRules.enableAria': 'Enable {{name}}',
  'nodeAlertRules.deleteAria': 'Delete {{name}}',
  'nodeAlertRules.defaultRuleProtected':
    'Default rule: turn it off instead of deleting it',
  'nodeAlertRules.deleteResourceType': 'alert rule',
  'nodeAlertRules.deleteConsequences':
    'This worker stops being checked against this metric until you add a rule again.',
  'nodeAlertRules.error.updateFailed': 'Failed to update the alert rule',
  'nodeAlertRules.error.createFailed': 'Failed to add the alert rule',
  'nodeAlertRules.error.deleteFailed': 'Failed to delete the alert rule',
  'nodeAlertRules.toast.thresholdUpdated':
    '{{name}}: threshold set to {{threshold}}',
  'nodeAlertRules.toast.enabled': '{{name}} enabled',
  'nodeAlertRules.toast.disabled': '{{name}} disabled',
  'nodeAlertRules.toast.added': 'Alert rule "{{name}}" added',
  'nodeAlertRules.toast.deleted': 'Alert rule "{{name}}" deleted',
  'nodeAlertRules.toast.recommendedAdded.one':
    'Added {{count}} recommended alert rule',
  'nodeAlertRules.toast.recommendedAdded.other':
    'Added {{count}} recommended alert rules',
  'nodeAlertRules.metric.cpuPercent': 'CPU usage',
  'nodeAlertRules.metric.memoryPercent': 'Memory usage',
  'nodeAlertRules.metric.diskPercent': 'Disk usage',
  'nodeAlertRules.metric.fdPercent': 'System file descriptors in use',
  'nodeAlertRules.metric.processFdPercent': 'Process file descriptors in use',
  'nodeAlertRules.metric.proxyErrorRate': 'Proxy 5xx rate',
  'nodeAlertRules.metric.proxyP99Latency': 'Proxy p99 latency',
  'nodeAlertRules.severity.warning': 'warning',
  'nodeAlertRules.severity.critical': 'critical',
  'nodeAlertRules.addDialog.title': 'Add an alert rule',
  'nodeAlertRules.addDialog.description':
    'Raise an alarm when {{subject}} stays beyond a usage level. A metric has one rule; edit the existing rule to change its level.',
  'nodeAlertRules.addDialog.metricLabel': 'Metric',
  'nodeAlertRules.addDialog.noMetricLeft':
    'CPU, memory and disk already have a rule.',
  'nodeAlertRules.addDialog.nameLabel': 'Name',
  'nodeAlertRules.addDialog.comparatorLabel': 'Fires when usage is',
  'nodeAlertRules.addDialog.thresholdLabel': 'Threshold (%)',
  'nodeAlertRules.addDialog.forMinutesLabel': 'For (minutes)',
  'nodeAlertRules.addDialog.forMinutesDescription':
    'How long it must persist. 0 fires immediately.',
  'nodeAlertRules.addDialog.severityLabel': 'Severity',
  'nodeAlertRules.addDialog.submit': 'Add rule',
  'nodeAlertRules.validation.nameRequired': 'Give the rule a name',
  'nodeAlertRules.validation.nameMax': 'Use at most {{max}} characters',
  'nodeAlertRules.validation.thresholdNumber': 'Enter a number',
  'nodeAlertRules.validation.thresholdRange': 'Must be between 0 and 100',
  'nodeAlertRules.validation.forMinutesNumber': 'Enter a number of minutes',
  'nodeAlertRules.validation.forMinutesInt': 'Use whole minutes',
  'nodeAlertRules.validation.forMinutesMin': 'Cannot be negative',
  'nodeAlertRules.validation.forMinutesMax':
    'At most {{max}} minutes (one day)',

  // Error alert rules management (AlertRulesManagement)
  'alertRulesMgmt.trigger.newIssue': 'New issue',
  'alertRulesMgmt.trigger.regression': 'Regression',
  'alertRulesMgmt.trigger.frequency': 'Frequency',
  'alertRulesMgmt.trigger.newUser': 'New user affected',
  'alertRulesMgmt.trigger.userCount': 'User count',
  'alertRulesMgmt.trigger.statusChange': 'Status change',
  'alertRulesMgmt.priority.critical': 'Critical',
  'alertRulesMgmt.priority.high': 'High',
  'alertRulesMgmt.priority.normal': 'Normal',
  'alertRulesMgmt.priority.low': 'Low',
  'alertRulesMgmt.triggerConfig.frequency':
    'Threshold: {{count}} events / {{window}} min',
  'alertRulesMgmt.triggerConfig.userCount': 'User threshold: {{threshold}}',
  'alertRulesMgmt.error.updateFailed': 'Failed to update alert rule',
  'alertRulesMgmt.error.deleteFailed': 'Failed to delete alert rule',
  'alertRulesMgmt.toast.deleted': 'Alert rule deleted',
  'alertRulesMgmt.emptyServices.title': 'No services found',
  'alertRulesMgmt.emptyServices.description':
    'Error alert rules belong to a service. Create one to configure them.',
  'alertRulesMgmt.emptyServices.action': 'Create service',
  'alertRulesMgmt.projectHeader.title': 'Error alerts',
  'alertRulesMgmt.projectHeader.description':
    "Get notified when this service's errors match a rule: a new issue, a regression, a spike.",
  'alertRulesMgmt.globalHeader.title': 'Error alert rules',
  'alertRulesMgmt.globalHeader.descriptionNoProject':
    'Configure rules that trigger notifications when errors match certain conditions. Rules apply to one project.',
  'alertRulesMgmt.globalHeader.descriptionPrefix':
    'Configure rules that trigger notifications when errors match certain conditions. Rules apply to one project; showing ',
  'alertRulesMgmt.globalHeader.descriptionSuffix': '.',
  'alertRulesMgmt.serviceSelectAria': 'Service',
  'alertRulesMgmt.serviceSelectPlaceholder': 'Select service',
  'alertRulesMgmt.addRule': 'Add rule',
  'alertRulesMgmt.emptyRules.title': 'No alert rules configured',
  'alertRulesMgmt.emptyRules.description':
    'Create your first error alert rule to get notified when errors match specific conditions.',
  'alertRulesMgmt.disableAria': 'Disable {{name}}',
  'alertRulesMgmt.enableAria': 'Enable {{name}}',
  'alertRulesMgmt.actionsAria': 'Actions for {{name}}',
  'alertRulesMgmt.cooldown': 'Cooldown: {{minutes}} min',
  'alertRulesMgmt.deleteResourceType': 'alert rule',
  'alertRulesMgmt.deleteConsequences':
    'It will stop sending notifications immediately.',

  // Recovery action dialog
  'recoveryAction.redeploy.title': 'Redeploy #{{id}}?',
  'recoveryAction.redeploy.description':
    'Starts a new deployment from the same source (commit, image or static bundle) with the current environment variables. Whatever is live keeps serving until the new deployment is ready.',
  'recoveryAction.redeploy.confirm': 'Redeploy',
  'recoveryAction.redeploy.success': 'Redeploy of #{{id}} started',
  'recoveryAction.redeploy.errorTitle': 'Failed to redeploy #{{id}}',
  'recoveryAction.rollback.title': 'Roll back to #{{id}}?',
  'recoveryAction.rollback.descriptionLive':
    '#{{id}} is still serving traffic. Rolling back starts a fresh deployment of it, which becomes the latest deployment again.',
  'recoveryAction.rollback.descriptionInactive':
    "Starts a new deployment from #{{id}}'s image and switches traffic to it once it is ready.",
  'recoveryAction.rollback.confirm': 'Roll back',
  'recoveryAction.rollback.success': 'Rollback to #{{id}} started',
  'recoveryAction.rollback.errorTitle': 'Failed to roll back to #{{id}}',
  'recoveryAction.restartContainer.title': 'Restart {{name}}?',
  'recoveryAction.restartContainer.description':
    'Restarts the container in place. Requests to it fail briefly while it comes back up.',
  'recoveryAction.restartContainer.confirm': 'Restart',
  'recoveryAction.restartContainer.success': '{{name}} restarted',
  'recoveryAction.restartContainer.errorTitle': 'Failed to restart {{name}}',

  // No node samples empty state
  'noNodeSamples.controlPlane.title': 'No server samples in this window',
  'noNodeSamples.controlPlane.description':
    'No CPU, memory, disk or network sample was recorded for this host in the last {{range}}. The sampler runs inside webcasa serve and writes one every {{interval}}, so a fresh install fills in shortly after it starts. If none arrive, check that webcasa serve is running and review the collection settings.',
  'noNodeSamples.worker.title': 'No worker samples in this window',
  'noNodeSamples.worker.description':
    'No CPU, memory or disk sample was recorded for this worker in the last {{range}}. Its agent reports them with every heartbeat (about every 30 s), so a newly joined worker fills in within a minute. If none arrive, check that webcasa agent is running on the worker and can reach the control plane, and review the collection settings.',
  'noNodeSamples.action': 'Metrics monitoring settings',
  'serverMon.cpuUsage': 'CPU usage',
  'serverMon.cpuAllNodesDesc':
    'Mean across nodes of each one’s share of all its cores',
  'serverMon.cpuHostDesc': 'All cores of {{host}}',
  'serverMon.memoryUsage': 'Memory usage',
  'serverMon.memoryDesc': 'Used memory, excluding reclaimable cache',
  'serverMon.diskSpace': 'Disk space',
  'serverMon.peakSub': 'Peak {{value}} at {{time}} in the last {{range}}',
  'serverMon.usedOfTotal': '{{used}} of {{total}}',
  'serverMon.reclaimable': '{{size}} reclaimable',
  'serverMon.inUse': '· {{active}}/{{total}} in use',
  'serverMon.slice.images': 'Images',
  'serverMon.slice.containers': 'Containers',
  'serverMon.slice.volumes': 'Volumes',
  'serverMon.slice.build_cache': 'Build cache',
  'serverMon.disk.free': '{{size}} free',
  'serverMon.disk.insufficient':
    '{{free}} · collecting history to project growth (needs {{hours}} h)',
  'serverMon.disk.steady': '{{free}} · no steady growth over the last {{span}}',
  'serverMon.disk.unreliable':
    '{{free}} · usage jumped recently; too irregular to project',
  'serverMon.disk.growing':
    '{{free}} · growing {{rate}}/day over the last {{span}}, full in {{days}}',
  'serverMon.days.notGrowing': 'not growing',
  'serverMon.days.lessThanOne': 'less than a day',
  'serverMon.days.one': '1 day',
  'serverMon.days.other': '{{count}} days',
  'serverMon.days.months': '{{count}} months',
  'serverMon.days.years': '{{count}} years',

  // Alarms - localized alarm types & bulk messages
  'alarms.bulk.noneToAcknowledge': 'No firing alarms to acknowledge',
  'alarms.bulk.noneToResolve': 'No active alarms to resolve',
  'alarms.bulk.acknowledgedOne': 'Acknowledged {{count}} alarm',
  'alarms.bulk.acknowledgedOther': 'Acknowledged {{count}} alarms',
  'alarms.bulk.resolvedOne': 'Resolved {{count}} alarm',
  'alarms.bulk.resolvedOther': 'Resolved {{count}} alarms',
  'alarms.selection.allMatching':
    'All active alarms matching the current filters',
  'alarms.selection.count': '{{count}} selected',
  'alarms.type.container_restart': 'Container restart',
  'alarms.type.container_oom_killed': 'Container OOM killed',
  'alarms.type.container_crash': 'Container crash',
  'alarms.type.high_response_time': 'High response time',
  'alarms.type.outage': 'Outage',
  'alarms.type.high_cpu': 'High CPU',
  'alarms.type.high_memory': 'High memory',
  'alarms.type.deployment_failed': 'Deployment failed',
  'alarms.type.health_check_failed': 'Health check failed',
  'alarms.type.database_metric_threshold': 'Database metric threshold',
  'alarms.type.container_metric_threshold': 'Container metric threshold',
  'alarms.type.deployment_metric_threshold': 'Deployment metric threshold',
  'alarms.type.node_metric_threshold': 'Node metric threshold',
  'alarms.type.otel_rate_limited': 'OTLP rate limited',
  'alarms.type.external_service_down': 'Managed service down',
  'alarms.type.backup_failed': 'Backup failed',
  'alarms.type.tls_renewal_failed': 'TLS renewal failed',
  'alarms.type.tls_cert_expiring': 'TLS certificate expiring',
  'alarms.type.git_provider_connection_down': 'Git provider connection down',
  'alarms.type.error_tracking_threshold': 'Error tracking threshold',
  'alarms.type.vulnerability_found': 'Vulnerability found',
  'alarms.type.disk_space_low': 'Disk space low',
  'alarms.type.node_offline': 'Node offline',
  'alarms.type.node_failover': 'Node failover',
  'alarms.type.node_resource_pressure': 'Node resource pressure',
  'alarms.type.traefik_container_drift': 'Traefik container drift',
  'alarms.type.cron_job_failed': 'Cron job failed',
  'alarms.type.runtime_probe_failed': 'Runtime probe failed',
  'alarms.type.runtime_monitoring_lost': 'Runtime monitoring lost',
  'alarms.type.dns_resolver_down': 'DNS resolver down',
  'alarms.type.dns_sync_stale': 'DNS sync stale',
  'alarms.type.dns_query_failures': 'DNS query failures',
  'alarms.type.dns_internal_proxy_down': 'DNS internal proxy down',
  'alarms.type.control_plane_unreachable': 'Control plane unreachable',

  // Alarms page UI copy
  'alarms.summary.active': 'Active',
  'alarms.selectServicePlaceholder': 'Select a service…',
  'alarms.resource.services': 'Services',
  'alarms.silenceOption.1h': '1 hour',
  'alarms.silenceOption.4h': '4 hours',
  'alarms.silenceOption.24h': '24 hours',
  'alarms.silenceOption.7d': '7 days',
  'alarms.silenceOption.hoursFallback': '{{hours}}h',
  'alarms.silencedRelative': 'Silenced {{time}}',
  'alarms.quickAction.autofix': 'Autofix',
  'alarms.quickAction.restart': 'Restart',
  'alarms.quickAction.redeploy': 'Redeploy',
  'alarms.action.ack': 'Ack',
  'alarms.action.acknowledge': 'Acknowledge',
  'alarms.action.resolve': 'Resolve',
  'alarms.action.silence': 'Silence',
  'alarms.action.unsilenceNow': 'Unsilence now',
  'alarms.toast.acknowledged': 'Alarm acknowledged',
  'alarms.toast.acknowledgeError': 'Failed to acknowledge: {{reason}}',
  'alarms.toast.resolved': 'Alarm resolved',
  'alarms.toast.resolveError': 'Failed to resolve: {{reason}}',
  'alarms.toast.silenced': 'Alarm silenced for {{duration}}',
  'alarms.toast.silenceError': 'Failed to silence: {{reason}}',
  'alarms.toast.unsilenced': 'Alarm silence lifted',
  'alarms.toast.unsilenceError': 'Failed to unsilence: {{reason}}',
  'alarms.bulk.selectAllMatching': 'Select all alarms matching these filters',
  'alarms.bulk.clearSelection': 'Clear',
  'alarms.bulk.partialError': '{{summary}}, then failed: {{reason}}',
  'alarms.bulk.remaining':
    '{{count}} more matching alarm(s) remain — run it again to continue.',
  'alarms.bulk.acknowledgeError': 'Failed to acknowledge alarms',
  'alarms.bulk.resolveError': 'Failed to resolve alarms',
  'alarms.bulkConfirm.acknowledgeTitle': 'Acknowledge all matching alarms?',
  'alarms.bulkConfirm.resolveTitle': 'Resolve all matching alarms?',
  'alarms.bulkConfirm.acknowledgeDescription':
    'Every firing alarm in this service that matches the current filters — including ones on other pages — will be marked acknowledged.',
  'alarms.bulkConfirm.resolveDescription':
    'Every firing or acknowledged alarm in this service that matches the current filters — including ones on other pages — will be marked resolved. An alarm fires again if its condition recurs.',
  'alarms.bulkConfirm.acknowledgeAction': 'Acknowledge all',
  'alarms.bulkConfirm.resolveAction': 'Resolve all',
  'alarms.table.selectAllPageAria': 'Select all active alarms on this page',
  'alarms.table.selectRowAria': 'Select alarm {{title}}',
  'alarms.emptyServices.title': 'No services yet',
  'alarms.emptyServices.description':
    'Alarms are raised per service. Deploy a service and its alarm history appears here.',
  'alarms.emptyServices.action': 'Deploy a service',
  'alarms.empty.title': 'No alarms found',
  'alarms.empty.descriptionFiltered':
    'Try adjusting your filters to see more results.',
  'alarms.empty.descriptionUnfiltered':
    'Nothing has fired for this service yet.',
  'alarms.pagination.totalOne': '{{count}} alarm · ',
  'alarms.pagination.totalOther': '{{count}} alarms · ',
  'alarms.pagination.page': 'Page {{page}} / {{totalPages}}',
  'alarms.pagination.previous': 'Previous',
  'alarms.pagination.next': 'Next',
} as const
