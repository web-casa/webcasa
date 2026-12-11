// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enNodesWorkloads = {
  // node-sandboxes-state.ts & NodeSandboxesPanel.tsx
  'nodesWorkloads.sandboxes.featureLabel': 'Sandboxes',
  'nodesWorkloads.sandboxes.adminOnly':
    'Only administrators can see the sandboxes on a node, because they belong to every user.',
  'nodesWorkloads.sandboxes.loadingAriaLabel': 'Loading sandboxes on this node',
  'nodesWorkloads.sandboxes.paginationAriaLabel': 'Sandboxes on this node',
  'nodesWorkloads.sandboxes.loadError':
    'Could not load sandboxes on this node: {{message}}',
  'nodesWorkloads.sandboxes.refreshError':
    'Could not refresh this list: {{message}}',
  'nodesWorkloads.sandboxes.controlPlaneNoWorkloads':
    'This control plane runs no workloads, so sandboxes never run here; they run on worker nodes.',
  'nodesWorkloads.sandboxes.nodeAccepts': 'This node accepts new sandboxes.',
  'nodesWorkloads.sandboxes.nodeRejects':
    'This node does not accept new sandboxes: {{reason}}. Existing sandboxes keep running.',
  'nodesWorkloads.sandboxes.notEligibleFallback': 'not eligible',
  'nodesWorkloads.sandboxes.workerNodesLink': 'Worker nodes',
  'nodesWorkloads.sandboxes.placementSettingsLink':
    'Sandbox placement settings',
  'nodesWorkloads.sandboxes.destroyAll': 'Destroy all',
  'nodesWorkloads.sandboxes.emptyControlPlaneTitle':
    'No sandboxes run on this control plane.',
  'nodesWorkloads.sandboxes.emptyControlPlaneHintBefore':
    'A new sandbox is placed on a worker node:',
  'nodesWorkloads.sandboxes.emptyControlPlaneHintAfter':
    '. Each worker’s page lists the sandboxes on it.',
  'nodesWorkloads.sandboxes.emptyNodeTitle': 'No sandboxes on this node.',
  'nodesWorkloads.sandboxes.emptyNodeHint': 'Run one here with',
  'nodesWorkloads.sandboxes.table.sandbox': 'Sandbox',
  'nodesWorkloads.sandboxes.table.status': 'Status',
  'nodesWorkloads.sandboxes.table.kind': 'Kind',
  'nodesWorkloads.sandboxes.table.owner': 'Owner',
  'nodesWorkloads.sandboxes.table.image': 'Image',
  'nodesWorkloads.sandboxes.table.created': 'Created',
  'nodesWorkloads.sandboxes.mobileMeta': '{{kind}} · created {{createdAgo}}',
  'nodesWorkloads.sandboxes.platformDefaultImage': 'platform default',
  'nodesWorkloads.sandboxes.kind.workspace': 'Workspace',
  'nodesWorkloads.sandboxes.kind.ephemeral': 'Ephemeral',
  'nodesWorkloads.sandboxes.status.running': 'running',
  'nodesWorkloads.sandboxes.status.stopped': 'stopped',
  'nodesWorkloads.sandboxes.status.suspended': 'suspended',
  'nodesWorkloads.sandboxes.status.creating': 'creating',
  'nodesWorkloads.sandboxes.status.starting': 'starting',
  'nodesWorkloads.sandboxes.status.stopping': 'stopping',
  'nodesWorkloads.sandboxes.status.pending': 'pending',
  'nodesWorkloads.sandboxes.status.failed': 'failed',
  'nodesWorkloads.sandboxes.status.error': 'error',
  'nodesWorkloads.sandboxes.status.paused': 'paused',
  'nodesWorkloads.sandboxes.status.expired': 'expired',
  'nodesWorkloads.sandboxes.status.destroyed': 'destroyed',
  'nodesWorkloads.sandboxes.ownerUser': 'User {{id}}',
  'nodesWorkloads.sandboxes.ownerSystem': 'System',
  'nodesWorkloads.sandboxes.confirmEvict.title':
    'Destroy all {{count}} sandbox(es) on {{nodeName}}?',
  'nodesWorkloads.sandboxes.confirmEvict.description':
    'This destroys every sandbox on this node, including other users’ sandboxes and their files. It works even if the node is offline for good, so you can remove the node afterwards. This cannot be undone.',
  'nodesWorkloads.sandboxes.evict.notEnabled':
    'Sandboxes are not enabled in this build.',
  'nodesWorkloads.sandboxes.toast.evictUnconfirmedTitle':
    'Destroyed {{destroyedCount}} sandbox(es) on {{nodeName}}, but the node did not confirm removing {{unconfirmedCount}} container(s)',
  'nodesWorkloads.sandboxes.toast.evictUnconfirmedDescription':
    'They may still be running on the node. The Sandboxes tab lists them with the commands that remove them.',
  'nodesWorkloads.sandboxes.toast.evictSuccess':
    'Destroyed {{count}} sandbox(es) on {{nodeName}}',
  'nodesWorkloads.sandboxes.toast.evictInProgressTitle':
    'Sandboxes on {{nodeName}} are already being destroyed',
  'nodesWorkloads.sandboxes.toast.evictInProgressDescription':
    'Another eviction of this node is still running. This list refreshes as it progresses.',
  'nodesWorkloads.sandboxes.toast.evictPartialFailedCount':
    'Could not destroy {{count}} sandbox(es) on {{nodeName}}',
  'nodesWorkloads.sandboxes.toast.evictPartialFailedGeneric':
    'Some sandboxes on {{nodeName}} could not be destroyed',
  'nodesWorkloads.sandboxes.toast.evictPartialDescription':
    'The Sandboxes tab lists what was destroyed and what was left. Run Destroy all again to retry.',
  'nodesWorkloads.sandboxes.toast.evictFailedTitle':
    'Could not destroy the sandboxes on this node',
  'nodesWorkloads.sandboxes.toast.evictFailedDescription':
    'Try again in a moment.',
  'nodesWorkloads.sandboxes.evictionReport.partialSomeDestroyed':
    'Destroyed {{count}} sandbox(es), but not all of them. Run Destroy all again to retry the rest.',
  'nodesWorkloads.sandboxes.evictionReport.partialNoneDestroyed':
    'Not every sandbox on this node could be destroyed. Run Destroy all again to retry the rest.',
  'nodesWorkloads.sandboxes.evictionReport.failedHeading':
    'Could not destroy {{count}} sandbox(es):',
  'nodesWorkloads.sandboxes.evictionReport.unconfirmedDescription':
    'The node did not confirm removing the containers of {{count}} destroyed sandbox(es). They may still be running there, and nothing in Web.Casa tracks them any more. If the node comes back, run these on it to remove them. If it is gone for good, remove the node.',
  'nodesWorkloads.sandboxes.evictionReport.copyCleanupCommand':
    'Copy the command that removes {{sandboxId}}',
  'nodesWorkloads.sandboxes.evictionReport.destroyedLabel': 'Destroyed:',
  'nodesWorkloads.sandboxes.evictionReport.dismiss': 'Dismiss',
  'nodesWorkloads.sandboxes.error.workerNodeRequired':
    'This control plane runs no local workloads. Add a worker node to run builds, deployments and managed services.',
  'nodesWorkloads.sandboxes.error.notFound':
    'This server does not list the sandboxes on a node. Update Web.Casa on the control plane, then reload this page.',
  'nodesWorkloads.sandboxes.error.unauthorized':
    'Your session has ended. Sign in again to see the sandboxes on this node.',
  'nodesWorkloads.sandboxes.error.forbidden':
    'You are not allowed to see the sandboxes on this node. Ask an administrator.',
  'nodesWorkloads.sandboxes.error.serverError':
    'The server failed while listing the sandboxes on this node. Try again in a moment; if it keeps failing, check the Web.Casa server logs.',
  'nodesWorkloads.sandboxes.error.networkError':
    'The server could not be reached to list the sandboxes on this node. Check your connection and try again.',

  // NodeWorkloadSettings.tsx
  'nodesWorkloads.workloadSettings.readOnlyNote':
    'Read-only: only instance admins can change this setting.',
  'nodesWorkloads.workloadSettings.serverRefusedFallback':
    'The server refused the change.',
  'nodesWorkloads.workloadSettings.resources.title': 'Scheduling resources',
  'nodesWorkloads.workloadSettings.resources.description':
    'Whether placements must fit within reserved capacity, and how much capacity Web.Casa keeps for the OS and itself.',
  'nodesWorkloads.workloadSettings.resources.loadErrorTitle':
    'Could not load the scheduling resources',
  'nodesWorkloads.workloadSettings.resources.updateErrorTitle':
    'Could not update the scheduling resources',
  'nodesWorkloads.workloadSettings.resources.updatedToast':
    'Scheduling resources updated',
  'nodesWorkloads.workloadSettings.resources.policyGroupLabel':
    'Resource policy',
  'nodesWorkloads.workloadSettings.resources.policy.bestEffortTitle':
    'Best effort',
  'nodesWorkloads.workloadSettings.resources.policy.bestEffortDescription':
    'Place by observed load (up to 90%). Requested CPU and memory are not reserved.',
  'nodesWorkloads.workloadSettings.resources.policy.enforcedTitle': 'Enforced',
  'nodesWorkloads.workloadSettings.resources.policy.enforcedDescription':
    "Refuse a placement whose requests don't fit the node's capacity minus the system reserve.",
  'nodesWorkloads.workloadSettings.resources.summaryEnforced':
    "A placement that does not fit this node's capacity minus {{reserve}} is refused.",
  'nodesWorkloads.workloadSettings.resources.summaryBestEffort':
    'Workloads are placed by observed load (up to 90%) over the capacity left after {{reserve}}; reservations are not checked.',
  'nodesWorkloads.workloadSettings.reserve.title': 'System reserve',
  'nodesWorkloads.workloadSettings.reserve.defaultBadge': 'Default',
  'nodesWorkloads.workloadSettings.reserve.customBadge': 'Custom',
  'nodesWorkloads.workloadSettings.reserve.summaryUnit':
    '{{cpu}}, {{memory}} memory',
  'nodesWorkloads.workloadSettings.reserve.defaultsControlPlane':
    'Default: {{localDb}} with the database on this host, or {{externalDb}} with an external database. It is a scheduling deduction, not a CPU priority.',
  'nodesWorkloads.workloadSettings.reserve.defaultsWorker':
    'Default for a worker: {{worker}} (agent, resolver and egress proxy). It is a scheduling deduction, not a CPU priority.',
  'nodesWorkloads.workloadSettings.reserve.cpuLabel': 'CPU (millicores)',
  'nodesWorkloads.workloadSettings.reserve.memoryLabel': 'Memory (MB)',
  'nodesWorkloads.workloadSettings.reserve.saveButton': 'Save reserve',
  'nodesWorkloads.workloadSettings.reserve.error.cpuInvalid':
    'Reserved CPU must be a whole number of millicores (0 or more).',
  'nodesWorkloads.workloadSettings.reserve.error.memoryInvalid':
    'Reserved memory must be a whole number of MB (0 or more).',
  'nodesWorkloads.workloadSettings.reserve.error.cpuMax':
    'Reserved CPU {{cpu}}m exceeds the maximum of {{max}}m.',
  'nodesWorkloads.workloadSettings.reserve.error.memoryMax':
    'Reserved memory {{memory}} MB exceeds the maximum of {{max}} MB.',
  'nodesWorkloads.workloadSettings.network.title': 'Network policy',
  'nodesWorkloads.workloadSettings.network.description':
    'Whether this node applies the network policy rules and egress profiles to the workloads it runs.',
  'nodesWorkloads.workloadSettings.network.loadErrorTitle':
    'Could not load the network policy modes',
  'nodesWorkloads.workloadSettings.network.updateErrorTitle':
    'Could not change the network policy mode',
  'nodesWorkloads.workloadSettings.network.updatedToast':
    'Network policy mode set to {{mode}}',
  'nodesWorkloads.workloadSettings.network.modeGroupLabel':
    'Network policy mode',
  'nodesWorkloads.workloadSettings.network.mode.offTitle': 'Off',
  'nodesWorkloads.workloadSettings.network.mode.offDescription':
    'Nothing is filtered. The node still knows its workloads, so the egress proxy can tell who is calling.',
  'nodesWorkloads.workloadSettings.network.mode.shadowTitle': 'Shadow',
  'nodesWorkloads.workloadSettings.network.mode.shadowDescription':
    'The policy is computed and logged for every workload on this node, never applied.',
  'nodesWorkloads.workloadSettings.network.mode.enforceTitle': 'Enforce',
  'nodesWorkloads.workloadSettings.network.mode.enforceDescription':
    'Rules and egress profiles are applied: restricted workloads reach only what a rule or link allows.',
  'nodesWorkloads.workloadSettings.network.unavailablePrefix':
    'Shadow and Enforce are unavailable on this node.',
  'nodesWorkloads.workloadSettings.network.unavailableFallback':
    'This node cannot compute or apply network policies.',
  'nodesWorkloads.workloadSettings.network.storedModeNotApplied':
    'Its stored mode “{{mode}}” is not applied; select Off to clear it.',
  'nodesWorkloads.workloadSettings.network.unknownMode':
    'The server reports an unknown mode “{{mode}}”.',
  'nodesWorkloads.workloadSettings.network.rulesManagedBefore':
    'Rules are managed under',
  'nodesWorkloads.workloadSettings.network.rulesManagedLink':
    'Settings → Network policy',
  'nodesWorkloads.workloadSettings.network.rulesManagedAfter':
    '. Off is the rollback.',
  'nodesWorkloads.workloadSettings.network.notInList':
    'This node is not in the network policy node list, so its mode cannot be set here.',
  'nodesWorkloads.workloadSettings.network.confirmEnforceTitle':
    'Enforce network policy on {{nodeName}}?',
  'nodesWorkloads.workloadSettings.network.confirmEnforceDescription':
    'Rules and egress profiles start being applied to every workload on {{nodeName}}. Workloads with a restricted profile (sandboxes, by default) can no longer reach services they are not linked to, and unlinked services become unreachable from them. Switch back to Off to roll back.',

  // BuilderLimitsPanel.tsx
  'nodesWorkloads.builderLimits.title': 'Builds on this worker',
  'nodesWorkloads.builderLimits.summary.one':
    'Now: up to {{count}} build at a time. A build waits up to {{queueWait}} for a slot and stops after {{buildTimeout}}.',
  'nodesWorkloads.builderLimits.summary.other':
    'Now: up to {{count}} builds at a time. A build waits up to {{queueWait}} for a slot and stops after {{buildTimeout}}.',
  'nodesWorkloads.builderLimits.duration.seconds': '{{count}} s',
  'nodesWorkloads.builderLimits.duration.minutes': '{{count}} min',
  'nodesWorkloads.builderLimits.duration.hours': '{{hours}} h',
  'nodesWorkloads.builderLimits.duration.hoursMinutes':
    '{{hours}} h {{minutes}} min',
  'nodesWorkloads.builderLimits.field.concurrency': 'Concurrent builds',
  'nodesWorkloads.builderLimits.field.queueWait': 'Queue wait (seconds)',
  'nodesWorkloads.builderLimits.field.buildTimeout': 'Build timeout (seconds)',
  'nodesWorkloads.builderLimits.hint':
    'When the queue wait expires, a node-preferred build falls back to the control plane if local builds are enabled. A control plane without Docker fails with the builder’s reason. Older agents apply custom limits only after an upgrade.',
  'nodesWorkloads.builderLimits.staleRevision':
    'Someone else saved these settings after this page loaded, so nothing was saved. Load their values and apply your change again.',
  'nodesWorkloads.builderLimits.saveErrorFallback':
    'Could not save builder limits. Try again.',
  'nodesWorkloads.builderLimits.savedToast': 'Builder limits saved',
  'nodesWorkloads.builderLimits.saving': 'Saving…',
  'nodesWorkloads.builderLimits.saveButton': 'Save builder limits',
  'nodesWorkloads.builderLimits.loadLatest': 'Load latest',
  'nodesWorkloads.builderLimits.reset': 'Reset',
  'nodesWorkloads.builderLimits.validation.number': 'Enter a valid number.',
  'nodesWorkloads.builderLimits.validation.integer': 'Must be a whole number.',
  'nodesWorkloads.builderLimits.validation.min': 'Must be at least {{min}}.',
  'nodesWorkloads.builderLimits.validation.max': 'Must be at most {{max}}.',

  // EdgeCacheCard.tsx
  'nodesWorkloads.edgeCache.title': 'Edge cache',
  'nodesWorkloads.edgeCache.copyCommand': 'Copy command',
  'nodesWorkloads.edgeCache.notEdgeDescription':
    "This worker is not an edge. An edge sits near visitors, answers what apps mark cacheable from memory, fetches each new deployment's assets before anyone asks, and runs no applications. To make it one, run on the worker:",
  'nodesWorkloads.edgeCache.row.region': 'Region',
  'nodesWorkloads.edgeCache.regionUnset':
    'Not set. Name the region your DNS steers to this edge:',
  'nodesWorkloads.edgeCache.row.servedFromCache': 'Served from cache',
  'nodesWorkloads.edgeCache.served.noneYet': 'No cacheable requests yet',
  'nodesWorkloads.edgeCache.served.ratio.one':
    '{{percent}}% of {{formattedCount}} request the cache could answer',
  'nodesWorkloads.edgeCache.served.ratio.other':
    '{{percent}}% of {{formattedCount}} requests the cache could answer',
  'nodesWorkloads.edgeCache.notStored.one':
    '{{formattedCount}} response was not marked cacheable by the app and went through untouched.',
  'nodesWorkloads.edgeCache.notStored.other':
    '{{formattedCount}} responses were not marked cacheable by the app and went through untouched.',
  'nodesWorkloads.edgeCache.row.memory': 'Memory',
  'nodesWorkloads.edgeCache.memorySummary.one':
    '{{used}} of {{capacity}} · {{formattedCount}} response',
  'nodesWorkloads.edgeCache.memorySummary.other':
    '{{used}} of {{capacity}} · {{formattedCount}} responses',
  'nodesWorkloads.edgeCache.row.warmedOnDeploy': 'Warmed on deploy',
  'nodesWorkloads.edgeCache.prewarmed.one': '{{formattedCount}} asset',
  'nodesWorkloads.edgeCache.prewarmed.other': '{{formattedCount}} assets',
  'nodesWorkloads.edgeCache.prewarmFailed.one':
    '{{formattedCount}} asset could not be stored: the app did not mark it cacheable, or did not answer.',
  'nodesWorkloads.edgeCache.prewarmFailed.other':
    '{{formattedCount}} assets could not be stored: the app did not mark them cacheable, or did not answer.',
  'nodesWorkloads.edgeCache.row.servedStale': 'Served stale',
  'nodesWorkloads.edgeCache.staleCount.one': '{{formattedCount}} response',
  'nodesWorkloads.edgeCache.staleCount.other': '{{formattedCount}} responses',
  'nodesWorkloads.edgeCache.staleErrorHits':
    '{{formattedCount}} of them while the app could not answer.',
  'nodesWorkloads.edgeCache.row.refreshesSkipped': 'Refreshes skipped',
  'nodesWorkloads.edgeCache.refreshDropped.one':
    '{{formattedCount}} refresh: the refresh queue was full, and the next request asked again.',
  'nodesWorkloads.edgeCache.refreshDropped.other':
    '{{formattedCount}} refreshes: the refresh queue was full, and the next request asked again.',
  'nodesWorkloads.edgeCache.row.cache': 'Cache',
  'nodesWorkloads.edgeCache.cacheOffBefore':
    'Off: this edge takes no traffic yet.',
  'nodesWorkloads.edgeCache.openPortsLink': 'Open its ports',
  'nodesWorkloads.edgeCache.cacheOffAfter': 'to turn it on.',
  'nodesWorkloads.edgeCache.noReportYet':
    'No report yet. The agent sends it with its next heartbeat; an agent older than this release has no cache and needs updating.',
} as const
