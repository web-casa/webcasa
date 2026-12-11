// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enProjectEnv = {
  // EnvironmentDetail & SubdomainCard
  'projectEnv.loadErrorTitle': 'Error loading environment',
  'projectEnv.subdomain.title': 'Subdomain',
  'projectEnv.subdomain.description':
    'Rename the auto-managed hostname for this environment. The previous subdomain stops resolving as soon as the change is applied. Custom domains attached to this environment are unaffected.',
  'projectEnv.subdomain.label': 'Subdomain',
  'projectEnv.subdomain.placeholder': 'e.g., myapp',
  'projectEnv.subdomain.renameError': 'Failed to rename subdomain',
  'projectEnv.subdomain.updatedToast':
    'Subdomain updated. The previous hostname will stop resolving shortly.',
  'projectEnv.subdomain.invalid':
    'Use 1–63 lowercase letters, digits, or hyphens. Cannot start or end with a hyphen.',
  'projectEnv.subdomain.help':
    'DNS-safe slug: lowercase letters, digits, and hyphens (max 63 chars). Casing is normalized server-side.',
  'projectEnv.delete.successToast': 'Environment deleted successfully',
  'projectEnv.delete.errorFallback': 'Failed to delete environment',
  'projectEnv.dangerZone.title': 'Danger zone',
  'projectEnv.dangerZone.description':
    'Permanently delete this environment and everything in it. This cannot be undone.',
  'projectEnv.dangerZone.productionProtected':
    'The production environment cannot be deleted, so its data is never lost by accident.',
  'projectEnv.dangerZone.deleteButton': 'Delete environment',
  'projectEnv.dangerZone.resourceType': 'environment',
  'projectEnv.dangerZone.consequences':
    'All configurations, deployments, and data associated with it are removed.',

  // Node scheduling roles & hints (node-role.ts)
  'projectEnv.nodeRole.builder.label': 'Builder',
  'projectEnv.nodeRole.builder.description':
    'Build-only node (temps.sh/role=builder): builds images and never hosts application replicas.',
  'projectEnv.nodeRole.dedicated.label': 'Dedicated',
  'projectEnv.nodeRole.dedicated.description':
    'Dedicated node (temps.sh/role=dedicated): only runs environments that pin it in Target nodes. Unpinned deployments, label selectors and automatic sandbox placement skip it.',
  'projectEnv.nodeRole.edge.label': 'Edge',
  'projectEnv.nodeRole.edge.description':
    "Edge node (temps.sh/role=edge): takes visitors' traffic near them, caches what apps mark cacheable and forwards the rest to the worker running the app. Never hosts applications, builds or sandboxes.",
  'projectEnv.targetNodesHint.default':
    'Restrict deployments to specific nodes. Leave empty to use all active nodes.',
  'projectEnv.targetNodesHint.withDedicated':
    'Restrict deployments to specific nodes. Leave empty to use all active nodes except dedicated ones: a dedicated node only runs environments that select it here, and label selectors never match it.',

  // EnvironmentConfigurationCard
  'projectEnv.inherit': 'Inherit',
  'projectEnv.config.updateErrorTitle':
    'Failed to update environment configuration',
  'projectEnv.config.updateSuccessToast':
    'Environment configuration updated successfully',
  'projectEnv.config.saveChanges': 'Save changes',

  'projectEnv.git.title': 'Git & deployments',
  'projectEnv.git.branchName': 'Branch name',
  'projectEnv.git.branchHelp': 'Deployments will be triggered from this branch',
  'projectEnv.git.deployOnPush': 'Deploy on push',
  'projectEnv.git.deployOnPushDesc':
    'Automatically deploy when a commit is pushed to this branch. Disable to deploy on demand only.',

  'projectEnv.resources.title': 'Compute resources',
  'projectEnv.resources.cpuHeading': 'CPU resources',
  'projectEnv.resources.cpuRequest': 'CPU Request (cores)',
  'projectEnv.resources.cpuRequestPlaceholder': 'e.g., 0.1',
  'projectEnv.resources.cpuRequestHelp':
    'Minimum CPU cores (e.g., 0.25, 0.5, 1, 2)',
  'projectEnv.resources.cpuLimit': 'CPU Limit (cores)',
  'projectEnv.resources.noLimit': 'No limit',
  'projectEnv.resources.cpuLimitHelp':
    'Maximum CPU cores (e.g., 0.5, 1, 2). Leave empty for no limit.',
  'projectEnv.resources.memoryHeading': 'Memory resources',
  'projectEnv.resources.memoryRequest': 'Memory Request (MB)',
  'projectEnv.resources.memoryRequestPlaceholder': 'e.g., 128',
  'projectEnv.resources.memoryRequestHelp': 'Minimum memory allocation',
  'projectEnv.resources.memoryLimit': 'Memory Limit (MB)',
  'projectEnv.resources.useDefault': 'Use default',
  'projectEnv.resources.uncapped': 'Uncapped',
  'projectEnv.resources.memoryLimitHelpBefore':
    'Maximum memory allocation. Leave empty to inherit the service/default limit, or set',
  'projectEnv.resources.memoryLimitHelpAfter': 'to run with no memory limit.',

  'projectEnv.scaling.title': 'Scaling',
  'projectEnv.scaling.replicas': 'Replicas',
  'projectEnv.scaling.replicasPlaceholder': 'e.g., 1',
  'projectEnv.scaling.replicasHelp': 'Number of container instances',
  'projectEnv.scaling.exposedPortBefore':
    'Exposed port for this environment is configured under',
  'projectEnv.scaling.exposedPortLocation': 'Build & Deploy → Deploy',
  'projectEnv.scaling.exposedPortAfter': '.',

  'projectEnv.lb.requestRouting': 'Request routing',
  'projectEnv.lb.strategy.inherit': 'Use project default',
  'projectEnv.lb.strategy.roundRobin': 'Round robin',
  'projectEnv.lb.strategy.preferredNodes': 'Preferred nodes',
  'projectEnv.lb.requestRoutingHelp':
    'Prefer replicas near your database, with overflow and failover to other nodes. Project defaults use round robin unless configured.',
  'projectEnv.lb.preferredNodeIds': 'Preferred node IDs, in priority order',
  'projectEnv.lb.preferredNodeIdsHelp':
    'Use 0 for the control plane. Unlisted nodes form the final fallback tier.',
  'projectEnv.lb.maxInFlight': 'In-flight requests per replica before overflow',
  'projectEnv.lb.unlimited': 'Unlimited',
  'projectEnv.lb.overflowOnlyPreferred':
    'Overflow limits apply only to preferred-node routing. Clear or correct this invalid saved value to continue.',
  'projectEnv.lb.activeHealthChecks': 'Active health checks',
  'projectEnv.lb.activeHealthChecksHelp':
    'Stop routing to replicas that fail HTTP probes. If every replica is unhealthy, traffic fails open to all replicas.',
  'projectEnv.lb.probePath': 'Probe path',
  'projectEnv.lb.probePathPlaceholder': 'Deployment health path',
  'projectEnv.lb.intervalSeconds': 'Interval (seconds)',
  'projectEnv.lb.timeoutSeconds': 'Timeout (seconds)',
  'projectEnv.lb.unhealthyThreshold': 'Failures before removal',
  'projectEnv.lb.healthyThreshold': 'Passes before recovery',
  'projectEnv.lb.err.wholeNumberRange':
    'Enter a whole number from 1 to {{max}}',
  'projectEnv.lb.err.probePath':
    'Use a path starting with /, without fragments or backslashes (maximum 2048 bytes)',
  'projectEnv.lb.err.preferredNodeIds':
    'Enter up to 100 distinct nonnegative node IDs separated by commas',

  'projectEnv.scaleToZero.title': 'Scale to zero',
  'projectEnv.scaleToZero.enable': 'Enable On-Demand',
  'projectEnv.scaleToZero.enableDesc':
    'Automatically stop containers after idle timeout and restart on the next request.',
  'projectEnv.scaleToZero.idleTimeout': 'Idle Timeout (seconds)',
  'projectEnv.scaleToZero.idleTimeoutHelp':
    'Seconds of inactivity before containers are stopped (60–86400). Default: 300 (5 minutes).',
  'projectEnv.scaleToZero.wakeTimeout': 'Wake Timeout (seconds)',
  'projectEnv.scaleToZero.wakeTimeoutHelp':
    'Maximum seconds to wait for containers to start when waking (5–120). Default: 30.',
  'projectEnv.scaleToZero.sleepingNotice':
    'This environment is currently sleeping. It will wake on the next request.',

  'projectEnv.timeouts.title': 'Request timeouts',
  'projectEnv.timeouts.description':
    "Override the global request timeout defaults for this environment. Leave blank to inherit the service/global default (no timeout, unless an operator configured one). Enter 0 to explicitly force no timeout for this environment. Nonzero values are always clamped server-side to the operator's global hard ceiling.",
  'projectEnv.timeouts.regularHttp': 'Regular HTTP (seconds)',
  'projectEnv.timeouts.sseIdle': 'SSE Idle (seconds)',
  'projectEnv.timeouts.wsIdle': 'WebSocket Idle (seconds)',

  'projectEnv.stopTimeout.title': 'Stop timeout',
  'projectEnv.stopTimeout.description':
    "How long this environment's previous deployment gets to finish in-flight work after SIGTERM, before it is killed, when a new deployment replaces it. Leave blank to follow the project (default {{seconds}} seconds).",
  'projectEnv.stopTimeout.secondsLabel': 'Seconds',
  'projectEnv.stopTimeout.checkToastTitle': 'Check the stop timeout',

  'projectEnv.connectionLimits.title': 'Connection limits',
  'projectEnv.connectionLimits.description':
    "Cap on concurrent in-flight requests to this environment's upstream. Protects the proxy's own connection budget from a stalled or malicious app — mainly relevant when this environment shares a node with other tenants. Leave blank to inherit the service/global default (unlimited, unless an operator configured one). Enter 0 to explicitly force unlimited for this environment. Requests over the limit get an immediate 503 instead of queuing.",
  'projectEnv.connectionLimits.maxLabel': 'Max concurrent connections',

  'projectEnv.builds.title': 'Builds',
  'projectEnv.builds.locationLabel': 'Build location',
  'projectEnv.builds.locationDesc':
    "Where this environment's images are built. Building on a worker node keeps the CPU and memory of a build away from the proxy and running apps on the control plane.",
  'projectEnv.builds.inheritFromProject': 'Inherit from project ({{location}})',
  'projectEnv.builds.roleHelpPart1': 'A node labelled',
  'projectEnv.builds.roleHelpPart2': 'is preferred. A',
  'projectEnv.builds.roleHelpPart3':
    'node builds only for environments that select it in Target nodes. When no worker can take a build, it runs on the control plane when local builds are enabled, and the build log says why. CI uses the configured GitHub Actions runner and never falls back locally.',
  'projectEnv.builds.configureCiBuilder': 'Configure CI builder',
  'projectEnv.builds.noWorkerNotice':
    'No worker node is active yet. Node builds use the control plane when local builds are enabled; otherwise they need a worker.',
  'projectEnv.builds.addWorkerLink': 'Add a worker node',

  'projectEnv.composePlacement.sectionTitle': 'Compose stack placement',

  'projectEnv.sshTarget.title': 'Agentless SSH target',
  'projectEnv.sshTarget.label': 'Target SSH server',
  'projectEnv.sshTarget.descCompose':
    'Deploy pure image: Docker Compose stacks directly over SSH onto a verified Docker host with no worker agent installed (stacks with build: directives require the control plane or a worker). Mutually exclusive with cluster node targeting.',
  'projectEnv.sshTarget.descDefault':
    "Deploy this environment's containers directly over SSH onto a verified Docker host with no worker agent installed. Mutually exclusive with cluster node targeting and on-demand scale-to-zero.",
  'projectEnv.sshTarget.inheritFromProject':
    'Inherit from project (SSH #{{id}})',
  'projectEnv.sshTarget.localCluster': 'Local / cluster scheduling',
  'projectEnv.sshTarget.hostKeyMismatchSuffix': ' — host key mismatch',
  'projectEnv.sshTarget.unverifiedHostKeySuffix': ' — unverified host key',
  'projectEnv.sshTarget.emptyTitle': 'No SSH servers configured yet',
  'projectEnv.sshTarget.emptyDesc':
    'Add any Linux server with Docker and SSH access (for example, an edge VPS or dedicated GPU host) to deploy containers and route HTTPS traffic without installing an agent.',
  'projectEnv.sshTarget.configureButton': 'Configure SSH servers',
  'projectEnv.sshTarget.unverifiedBefore':
    'None of your SSH servers have a verified host key yet. Inspect a server first on',
  'projectEnv.sshTarget.sshServersLink': 'SSH servers',
  'projectEnv.sshTarget.unverifiedAfter':
    'to pin its host key before selecting it as a deployment target.',
  'projectEnv.sshTarget.manageBefore':
    'Manage host keys, credentials, and connectivity on',
  'projectEnv.sshTarget.manageAfter': '.',
  'projectEnv.sshTarget.onDemandConflictTitle':
    'On-demand sleep is not supported on SSH targets',
  'projectEnv.sshTarget.onDemandConflictDesc':
    'Disable Scale to zero above before saving an agentless SSH server target.',

  'projectEnv.placementWarning.title': "Replicas can't spread as configured",

  'projectEnv.nodeScheduling.title': 'Node scheduling',
  'projectEnv.nodeScheduling.protected': 'Protected',
  'projectEnv.nodeScheduling.protectedDesc':
    'Git pushes will not auto-deploy. Deployments must be promoted from another environment.',
  'projectEnv.nodeScheduling.antiAffinity': 'Anti-affinity',
  'projectEnv.nodeScheduling.antiAffinityDesc':
    'Spread replicas across different nodes (best-effort).',
  'projectEnv.nodeScheduling.targetNodes': 'Target nodes',
  'projectEnv.nodeScheduling.targetNodesComposeDesc':
    'Choose where this Compose stack first runs. After its first deployment it stays on that node, because its volumes live there.',
  'projectEnv.nodeScheduling.dedicatedNote':
    'Dedicated: only runs environments that select it here.',
  'projectEnv.nodeScheduling.clearSelection': 'Clear selection',
  'projectEnv.nodeScheduling.labelSelectors': 'Label selectors',
  'projectEnv.nodeScheduling.labelSelectorsDesc':
    'Only deploy to nodes matching these labels. All keys must match (AND logic). Labels never select a dedicated node; pick it in Target nodes instead.',
  'projectEnv.nodeScheduling.removeLabelAria': 'Remove label',
  'projectEnv.nodeScheduling.labelKeyPlaceholder': 'Key (e.g., region)',
  'projectEnv.nodeScheduling.labelValuePlaceholder': 'Value (e.g., us)',
  'projectEnv.nodeScheduling.addLabelAria': 'Add label',

  'projectEnv.security.title': 'Security',
  'projectEnv.security.shieldMode': 'Shield mode',
  'projectEnv.security.shieldFollowsService':
    'Follows the service, currently {{mode}}: {{description}}',
  'projectEnv.security.shieldInherit': 'Inherit ({{mode}})',
  'projectEnv.security.exemptPaths': 'Paths never challenged',
  'projectEnv.security.exemptPathsHelp':
    'One path per line; a trailing /* covers everything below it. Requests to these paths are never challenged.',
  'projectEnv.security.forceHttps': 'Force HTTPS',
  'projectEnv.security.forceHttpsDesc':
    "Redirect plain HTTP requests to HTTPS with a 301. Inherit redirects only when this environment's host has a certificate issued here — choose Always when TLS is terminated upstream (CDN or external load balancer), since there is no local certificate to trigger the default. Let's Encrypt HTTP-01 challenges are never redirected.",
  'projectEnv.security.forceHttpsInherit': 'Inherit (when certified)',
  'projectEnv.security.forceHttpsAlways': 'Always',
  'projectEnv.security.forceHttpsNever': 'Never',
  'projectEnv.security.headers': 'Security headers',
  'projectEnv.security.headersDesc': 'Enable security headers',
  'projectEnv.security.headerPreset': 'Header preset',
  'projectEnv.security.headerPresetPlaceholder': 'Select preset',
  'projectEnv.security.headerPresetStrict': 'Strict',
  'projectEnv.security.headerPresetModerate': 'Moderate',
  'projectEnv.security.headerPresetPermissive': 'Permissive',
  'projectEnv.security.headerPresetHelp':
    'Choose a preset or customize headers manually',
  'projectEnv.security.passwordProtection': 'Password protection',
  'projectEnv.security.passwordProtectionDesc':
    'Require a password to access this environment.',
  'projectEnv.security.password': 'Password',
  'projectEnv.security.passwordKeepPlaceholder':
    'Leave empty to keep current password',
  'projectEnv.security.passwordEnterPlaceholder': 'Enter a password',
  'projectEnv.security.passwordKeepHelp':
    'A password is currently set. Enter a new one to change it, or leave empty to keep the current password.',
  'projectEnv.security.passwordSetHelp':
    'Set a password that visitors must enter to access this environment. The password is securely hashed.',
  'projectEnv.security.rateLimiting': 'Rate limiting',
  'projectEnv.security.maxReqPerMin': 'Max requests per minute',
  'projectEnv.security.maxReqPerMinPlaceholder': 'e.g., 600',
  'projectEnv.security.maxReqPerHour': 'Max requests per hour',
  'projectEnv.security.maxReqPerHourPlaceholder': 'e.g., 10000',

  // EnvironmentIngressCard & environment-ingress.ts
  'projectEnvIngress.title': 'Access Control',
  'projectEnvIngress.description':
    "Choose how the proxy decides who may open this environment's URLs, and whether visitors must sign in to Web.Casa.",
  'projectEnvIngress.mode.legacy.title': 'Legacy',
  'projectEnvIngress.mode.legacy.description':
    'The existing access rules decide every request.',
  'projectEnvIngress.mode.shadow.title': 'Shadow',
  'projectEnvIngress.mode.shadow.description':
    'The existing rules still decide; the compiled endpoint runs alongside and every disagreement is counted in the proxy metrics.',
  'projectEnvIngress.mode.enforce.title': 'Enforce',
  'projectEnvIngress.mode.enforce.description':
    'The compiled endpoint decides. It applies the same IP, rate-limit, captcha and password rules, plus a Web.Casa login when required.',
  'projectEnvIngress.loadErrorTitle': 'Could not load access control',
  'projectEnvIngress.loadErrorFallback':
    'The access control settings could not be loaded.',
  'projectEnvIngress.updateErrorTitle': 'Could not update access control',
  'projectEnvIngress.updateSuccessToast': 'Access control updated',
  'projectEnvIngress.requireLogin': 'Require a Web.Casa login',
  'projectEnvIngress.requireLoginDesc':
    'Visitors are sent to this console to sign in, and only people who can view the project get in — for example, a staging site only your team should see.',
  'projectEnvIngress.status.legacyWithLogin':
    'The existing access rules decide. The Web.Casa login is saved but only applies in Enforce mode.',
  'projectEnvIngress.status.legacy': 'The existing access rules decide.',
  'projectEnvIngress.status.shadowWithLogin':
    'The existing access rules decide; the compiled endpoint, including the Web.Casa login, is evaluated alongside and disagreements are counted.',
  'projectEnvIngress.status.shadow':
    'The existing access rules decide; the compiled endpoint is evaluated alongside and disagreements are counted.',
  'projectEnvIngress.status.enforceWithLogin':
    'The compiled endpoint decides, and visitors must sign in to Web.Casa.',
  'projectEnvIngress.status.enforce': 'The compiled endpoint decides.',

  // EnvironmentVolumesCard & environment-workload.ts
  'projectEnvVolumes.title': 'Volumes',
  'projectEnvVolumes.description':
    'Keep data such as uploads or a SQLite file across deployments by mounting a volume into every replica.',
  'projectEnvVolumes.resourceType': 'volume',
  'projectEnvVolumes.requirement':
    'Volumes are mounted only when the environment runs one replica and the data lives on the control plane.',
  'projectEnvVolumes.blocker.notEnforced':
    "This environment's deployments do not mount volumes yet.",
  'projectEnvVolumes.err.nameLength': 'Use 2 to 64 characters.',
  'projectEnvVolumes.err.namePattern':
    'Use lowercase letters, digits, "_", "." or "-", starting with a letter or digit.',
  'projectEnvVolumes.err.mountAbsolute':
    'The mount path must be absolute, e.g. /data.',
  'projectEnvVolumes.err.mountRoot':
    'A volume cannot be mounted over the root directory.',
  'projectEnvVolumes.err.mountDotSegments':
    'The mount path must not contain "." or ".." segments.',
  'projectEnvVolumes.err.sizeMb':
    'Size must be a whole number of megabytes, or empty for no limit',
  'projectEnvVolumes.location.notCreated': 'not created on a node yet',
  'projectEnvVolumes.location.controlPlane': 'on the control plane',
  'projectEnvVolumes.location.onNode': 'on node {{nodeId}}',
  'projectEnvVolumes.deleteConsequence.attachedNote':
    'It is attached at {{mountPath}}: if a running replica still mounts it, the delete is refused until you detach it and redeploy.',
  'projectEnvVolumes.deleteConsequence.withAttached': '{{base}} {{attached}}',
  'projectEnvVolumes.deleteConsequence.retained':
    'The volume record is removed, but its data is retained (retain on delete is set) and stays {{location}}.',
  'projectEnvVolumes.deleteConsequence.neverCreated':
    'The volume was never created on a node, so there is no data to remove.',
  'projectEnvVolumes.deleteConsequence.controlPlane':
    'Its Docker volume and all the data in it are removed from the control plane.',
  'projectEnvVolumes.deleteConsequence.workerNode':
    'The record is removed, but its data on node {{nodeId}} is kept: this release cannot remove it there, so remove the Docker volume on that node by hand.',
  'projectEnvVolumes.toast.deletedWithData':
    'Deleted volume {{name}} and the data in it',
  'projectEnvVolumes.toast.deletedKeptWithReason':
    'Deleted volume {{name}}; its data was kept: {{reason}}',
  'projectEnvVolumes.toast.deleted': 'Deleted volume {{name}}',
  'projectEnvVolumes.toast.createdTitle': 'Created volume {{name}}',
  'projectEnvVolumes.toast.createdDesc':
    'Attach it at a mount path to use it in the next deployment.',
  'projectEnvVolumes.toast.createError': 'Could not create the volume',
  'projectEnvVolumes.toast.attachedTitle': 'Attached {{name}} at {{mountPath}}',
  'projectEnvVolumes.toast.itsMountPath': 'its mount path',
  'projectEnvVolumes.toast.attachedDesc': 'The next deployment mounts it.',
  'projectEnvVolumes.toast.attachError': 'Could not attach the volume',
  'projectEnvVolumes.toast.detachedTitle': 'Detached {{name}}',
  'projectEnvVolumes.toast.detachedDesc':
    'Its data is kept; the next deployment no longer mounts it.',
  'projectEnvVolumes.toast.detachError': 'Could not detach the volume',
  'projectEnvVolumes.toast.deleteError': 'Could not delete the volume',
  'projectEnvVolumes.errorDetailFallback': '{{title}}.',
  'projectEnvVolumes.permissionDenied': 'Permission denied.',
  'projectEnvVolumes.loadErrorTitle': 'Could not load volumes',
  'projectEnvVolumes.loadErrorFallback':
    'The volumes of this environment could not be loaded.',
  'projectEnvVolumes.readOnlyTitle': 'Read-only',
  'projectEnvVolumes.count.one': '1 volume',
  'projectEnvVolumes.count.other': '{{count}} volumes',
  'projectEnvVolumes.empty.part1': 'No volumes yet. Create one, for example',
  'projectEnvVolumes.empty.part2': ', and attach it at',
  'projectEnvVolumes.empty.part3':
    'so uploaded files survive the next deployment.',
  'projectEnvVolumes.paginationAria': 'Volume list pagination',
  'projectEnvVolumes.create.button': 'Create volume',
  'projectEnvVolumes.create.description':
    'A Docker named volume on the node that runs this environment. Nothing is mounted until you attach it.',
  'projectEnvVolumes.create.nameLabel': 'Name',
  'projectEnvVolumes.create.nameDesc':
    '2-64 lowercase letters, digits, "_", "." or "-"; unique in this environment.',
  'projectEnvVolumes.create.sizeMbLabel': 'Size in MB (optional)',
  'projectEnvVolumes.create.retainLabel':
    'Keep the data when the volume is deleted',
  'projectEnvVolumes.create.retainDesc':
    'Deleting the volume then removes only its record; the Docker volume stays on its node.',
  'projectEnvVolumes.attach.title': 'Attach {{name}}',
  'projectEnvVolumes.attach.description':
    'Every replica mounts it at this path from the next deployment. An attached volume pins the environment to the node that holds its data.',
  'projectEnvVolumes.attach.mountPathLabel': 'Mount path',
  'projectEnvVolumes.attach.mountPathDesc':
    'An absolute path inside the container, e.g. /data or /app/uploads.',
  'projectEnvVolumes.attach.readOnlyLabel': 'Mount read-only',
  'projectEnvVolumes.attach.submit': 'Attach',
  'projectEnvVolumes.detach.verb': 'Detach',
  'projectEnvVolumes.detach.consequences':
    'Its data is kept. From the next deployment, replicas no longer mount it, and the environment is no longer pinned by it.',
  'projectEnvVolumes.detach.consequencesAtPath':
    'Its data is kept. From the next deployment, replicas no longer mount it at {{mountPath}}, and the environment is no longer pinned by it.',
  'projectEnvVolumes.adminOnly.title': 'Instance administrators only',
  'projectEnvVolumes.adminOnly.part1':
    'An instance administrator can give this environment volumes, for example a',
  'projectEnvVolumes.adminOnly.part2': 'volume mounted at',
  'projectEnvVolumes.adminOnly.part3':
    'so uploaded files survive deployments. Ask an administrator to set one up.',
  'projectEnvVolumes.status.errorTitle':
    'Could not check whether volumes are mounted',
  'projectEnvVolumes.status.errorFallback':
    'The volume status could not be loaded.',
  'projectEnvVolumes.status.mountedTitle': 'Mounted on the next deployment',
  'projectEnvVolumes.status.mountedOne':
    'The next deployment mounts 1 attached volume.',
  'projectEnvVolumes.status.mountedOther':
    'The next deployment mounts {{count}} attached volumes.',
  'projectEnvVolumes.status.noneAttachedTitle': 'No volume attached',
  'projectEnvVolumes.status.notMountedTitle':
    'Attached volumes would not be mounted',
  'projectEnvVolumes.status.notMountedFooter':
    'Until this is fixed, the next deployment of this environment fails with this reason.',
  'projectEnvVolumes.row.readOnlySuffix': ' (read-only)',
  'projectEnvVolumes.row.detached': 'Detached',
  'projectEnvVolumes.row.dataKeptOnDelete': 'Data kept on delete',
  'projectEnvVolumes.row.dataLocation': 'Data {{location}}.',
  'projectEnvVolumes.row.dataLocationWithReason':
    'Data {{location}}; {{reason}}.',
  'projectEnvVolumes.row.changeMount': 'Change mount',

  // ComposePlacementPanel & compose-placement.ts
  'projectComposePlacement.unknownHost': 'an unknown host',
  'projectComposePlacement.unknownSshServer': 'an unknown SSH server',
  'projectComposePlacement.unknownNode': 'an unknown node',
  'projectComposePlacement.statusUnavailable': 'unavailable',
  'projectComposePlacement.hostLabelSsh': '{{name}} (agentless SSH)',
  'projectComposePlacement.summary.notDeployedTitle': 'Not deployed yet',
  'projectComposePlacement.summary.notDeployedDetail':
    'The first deployment runs on the Target SSH server if configured, or a node the scheduler picks within Target nodes and Label selectors; with both empty it can be the control plane or any worker. The stack then stays on that host, because its volumes live there.',
  'projectComposePlacement.summary.movingOfflineTitle':
    'Moving from {{source}} ({{state}}) to {{destination}}',
  'projectComposePlacement.summary.movingOfflineDetail':
    'Its volumes are on {{source}}, which is {{state}}, so its running state is unknown. The next deployment starts it on {{destination}} with empty volumes; the data on {{source}} stays there.',
  'projectComposePlacement.summary.movingTitle':
    'Moving from {{source}} to {{destination}}',
  'projectComposePlacement.summary.movingDetail':
    'Its volumes are on {{source}}. The next deployment starts it on {{destination}} with empty volumes. The data on {{source}} stays there.',
  'projectComposePlacement.summary.runsOnTitle': 'Runs on {{host}}',
  'projectComposePlacement.summary.runsOnDetail':
    'The stack stays on this host because its volumes live there. Changing Target nodes or Target SSH server does not move it. Use Move stack to change hosts; its data stays behind.',
  'projectComposePlacement.loadErrorTitle':
    'Could not load where this Compose stack runs',
  'projectComposePlacement.moveButton': 'Move stack',
  'projectComposePlacement.nodesErrorTitle':
    "Could not load the cluster's nodes",
  'projectComposePlacement.nodesErrorDesc':
    "The stack's placement is shown, but it cannot be moved until the node list loads: {{error}}",
  'projectComposePlacement.tryAgain': 'Try again',
  'projectComposePlacement.movePendingTitle':
    'Move pending: redeploy to complete it',
  'projectComposePlacement.movePendingActiveDesc':
    'The next deployment stops the stack on {{source}} and starts it on {{destination}} with empty volumes. The data on {{source}} stays there.',
  'projectComposePlacement.movePendingOfflineDesc':
    "{{source}} is {{status}}, so the stack's running state there is unknown. The move must stop any remaining stack there before starting on {{destination}} with empty volumes. The data on {{source}} stays there.",
  'projectComposePlacement.homeOfflineTitle': '{{host}} is {{status}}',
  'projectComposePlacement.homeOfflineMoveActive':
    'The next deployment cannot start the stack there, and its volumes remain on {{source}}. Bring {{destination}} back online, or move the stack back to {{source}} to cancel the move and keep its data.',
  'projectComposePlacement.homeOfflineMoveOffline':
    'The next deployment cannot start the stack there, and its volumes are on {{source}}, which is {{status}}, so its running state is unknown. Bring either host back online: {{source}} to cancel the move and keep its data, or {{destination}} to complete it with empty volumes.',
  'projectComposePlacement.homeOfflineDefault':
    'Deployments of this stack fail until it is back, because its volumes are on it. Web.Casa never moves a Compose stack on its own; bring the host back online, or move the stack (its data stays behind).',
  'projectComposePlacement.driftTitle':
    'Target settings no longer match this stack',
  'projectComposePlacement.moveErrorTitle': 'Failed to move the Compose stack',
  'projectComposePlacement.moveCancelledToast':
    'Move cancelled: the stack stays on {{host}} with its data',
  'projectComposePlacement.moveScheduledToast':
    'Stack will move to {{host}} on the next deployment',
  'projectComposePlacement.dialog.title': 'Move this Compose stack',
  'projectComposePlacement.dialog.descUnpinned':
    'It has not run yet. Choose where its first deployment goes.',
  'projectComposePlacement.dialog.descPendingActive':
    'Its volumes remain on {{source}}. The next deployment starts it on {{destination}} with empty volumes. Choose {{source}} to cancel the move and keep its data, or another host to start it there with empty volumes.',
  'projectComposePlacement.dialog.descPendingOffline':
    'Its volumes are on {{source}}, which is {{status}}, so the move cannot be cancelled until that host is back. The next deployment starts it on {{destination}} with empty volumes; choose another host to start it there instead.',
  'projectComposePlacement.dialog.descPinned':
    'It runs on {{host}} and keeps its volumes there. On the next deployment Web.Casa stops it there and starts it on the host you choose with empty volumes.',
  'projectComposePlacement.dialog.targetHostAria': 'Target host',
  'projectComposePlacement.dialog.noCandidates':
    'No other active node or verified SSH server can take this stack.',
  'projectComposePlacement.dialog.clusterNodesHeading':
    'Control plane & worker nodes',
  'projectComposePlacement.dialog.sshServersHeading':
    'Agentless SSH servers (pure image Compose stacks)',
  'projectComposePlacement.dialog.acknowledgeLabel':
    'I understand the stack starts with empty volumes on the new host. Its data stays on {{host}} and is not copied.',
  'projectComposePlacement.dialog.cancelling': 'Cancelling…',
  'projectComposePlacement.dialog.moving': 'Moving…',
  'projectComposePlacement.dialog.cancelMove': 'Cancel move',

  // PurgeAssetCacheCard
  'projectAssetCache.title': 'Asset cache',
  'projectAssetCache.description':
    'Static assets (JS chunks, CSS, fonts) are cached for stale-chunk fallback. Purge if you need to force-clear cached assets for this environment.',
  'projectAssetCache.button': 'Purge asset cache',
  'projectAssetCache.toast.purgedOne': 'Purged 1 cached asset',
  'projectAssetCache.toast.purgedOther': 'Purged {{count}} cached assets',
  'projectAssetCache.toast.errorTitle': 'Failed to purge asset cache',
  'projectAssetCache.toast.errorFallback':
    'The cached assets were left in place.',
  'projectAssetCache.confirm.verb': 'Purge',
  'projectAssetCache.confirm.label': 'Purge cache',
  'projectAssetCache.confirm.resourceType': 'asset cache of environment',
  'projectAssetCache.confirm.consequences':
    'All cached static assets for this environment are deleted. In-flight users with old HTML may see broken pages until they refresh. Orphaned blobs are cleaned up automatically overnight.',

  // OutboundActivityCard & OutboundRecordingCard
  'projectOutbound.noun.sandbox': 'sandbox',
  'projectOutbound.noun.environment': 'environment',
  'projectOutbound.activity.title': 'Outbound activity',
  'projectOutbound.activity.filterAria': 'Filter by outcome',
  'projectOutbound.activity.outcome.all': 'All outcomes',
  'projectOutbound.activity.outcome.allowed': 'Allowed',
  'projectOutbound.activity.outcome.refused': 'Refused',
  'projectOutbound.activity.outcome.failed': 'Failed',
  'projectOutbound.activity.badge.allowed': 'allowed',
  'projectOutbound.activity.badge.refused': 'refused',
  'projectOutbound.activity.badge.failed': 'failed',
  'projectOutbound.activity.loadErrorTitle': 'Could not load outbound activity',
  'projectOutbound.activity.loadErrorFallback':
    "This {{noun}}'s recorded connections could not be loaded.",
  'projectOutbound.activity.paginationAria': 'Outbound activity pagination',
  'projectOutbound.activity.emptyFiltered': 'No connections with this outcome.',
  'projectOutbound.activity.emptyNone': 'No connections recorded yet.',
  'projectOutbound.activity.recordingOffTitle': 'Recording is off',
  'projectOutbound.activity.recordingOffDesc':
    'Turn on “Record outbound connections” to list every connection this {{noun}} opens here, e.g.',
  'projectOutbound.activity.col.time': 'Time',
  'projectOutbound.activity.col.destination': 'Destination',
  'projectOutbound.activity.col.outcome': 'Outcome',
  'projectOutbound.activity.col.transfer': 'Transfer',
  'projectOutbound.activity.col.duration': 'Duration',
  'projectOutbound.activity.transfer': '{{sent}} sent, {{received}} received',

  'projectOutbound.recording.title': 'Record outbound connections',
  'projectOutbound.recording.toggleErrorTitle':
    'Could not change outbound connection recording',
  'projectOutbound.recording.disabledFallback':
    'This {{noun}} makes no connections.',
  'projectOutbound.recording.loadErrorTitle':
    'Could not load outbound connection recording',
  'projectOutbound.recording.loadErrorFallback':
    'Whether this {{noun}} records its connections could not be loaded.',
  'projectOutbound.recording.switchLabel':
    'Log every connection this {{noun}} opens, allowed or refused, as seen by the egress proxy',
  'projectOutbound.recording.onButNothingRecorded':
    'Recording is on, but nothing is being recorded',
  'projectOutbound.recording.notAvailable':
    'Recording is not available for this {{noun}}',
  'projectOutbound.recording.theNode': 'the node',
  'projectOutbound.recording.openInNodes': 'Open {{node}} in Nodes',
  'projectOutbound.recording.exampleIntro':
    'Once available, each connection becomes one log record, e.g.',
  'projectOutbound.recording.unrecordedNodesAria': 'Nodes that do not record',
  'projectOutbound.recording.notRecordedOnNode':
    'Not recorded on {{node}}: {{reason}}',
  'projectOutbound.recording.privacyNote':
    'Destination, outcome, bytes and duration only: never headers, bodies or query strings.',
  'projectOutbound.recording.openRecordedConnections':
    'Open recorded connections',
  'projectOutbound.recording.environmentAppliesNote':
    'Applies to containers started after it is turned on: redeploy to start recording. Only HTTPS to public destinations goes through the recorder (plain HTTP stays direct, and a proxy the deployment or its image sets is kept), and those requests depend on the recorder on the node being up until the containers started while recording was on are replaced, even after it is turned off.',
  'projectOutbound.recording.toast.disabled':
    'Outbound connections are no longer recorded',
  'projectOutbound.recording.toast.enabledNotConfigured':
    'Recording is on, but nothing is recorded yet',
  'projectOutbound.recording.toast.enabled':
    'Outbound connections are now recorded',
} as const
