// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enProjectGit = {
  // GitSettings & ChangeRepositoryPage
  'projectGit.toast.updateGitFailed': 'Failed to update git settings',
  'projectGit.toast.updateServiceFailed': 'Failed to update service settings',
  'projectGit.toast.updateAutoDeployFailed': 'Failed to update auto-deploy',
  'projectGit.toast.reinstallGitlabWebhookFailed':
    'Failed to reinstall webhook — check your GitLab user has Maintainer role on the repo',
  'projectGit.toast.webhookReinstalled': 'Webhook reinstalled',
  'projectGit.toast.installGithubWebhookFailed':
    'Failed to install webhook — check your GitHub token can manage webhooks on the repo',
  'projectGit.toast.githubWebhookInstalled': 'GitHub webhook installed',
  'projectGit.toast.autoDeployEnabled': 'Auto-deploy enabled',
  'projectGit.toast.autoDeployDisabled': 'Auto-deploy disabled',
  'projectGit.toast.branchUpdated': 'Branch updated',
  'projectGit.toast.overrideSaved': 'Compose override saved',
  'projectGit.toast.publicRoutesSaved': 'Public routes saved',
  'projectGit.toast.connectRepoFailed': 'Failed to connect repository',
  'projectGit.toast.repoConnected': 'Repository connected',

  'projectGit.connectRepository': 'Connect repository',
  'projectGit.empty.title': 'No repository connected',
  'projectGit.empty.description':
    'Connect a Git repository to enable deployments for this service.',
  'projectGit.heading.gitTitle': 'Git repository',
  'projectGit.heading.buildTitle': 'Build and deployment',
  'projectGit.heading.gitDescription':
    'Manage the source repository and the Git events that trigger deployments.',
  'projectGit.heading.buildDescription':
    'Configure how Web.Casa turns your source into a running application.',
  'projectGit.sourceSummary.title': 'Deployment source',
  'projectGit.sourceSummary.uploadedArchive': 'Uploaded archive',
  'projectGit.sourceSummary.gitRepository': 'Git repository',
  'projectGit.sourceSummary.uploadedDesc':
    'Web.Casa is deploying the source snapshot uploaded through Drop. It will not receive updates from Git.',
  'projectGit.sourceSummary.gitDesc':
    'Web.Casa fetches {{repo}} from Git for each deployment.',
  'projectGit.sourceSummary.uploadNewVersion': 'Upload new version',
  'projectGit.sourceSummary.viewGitSettings': 'View Git settings',

  'projectGit.visibility.public': 'Public',
  'projectGit.visibility.private': 'Private',
  'projectGit.repo.pushed': 'Pushed',
  'projectGit.repo.defaultPrefix': 'default',
  'projectGit.repo.via': 'via',
  'projectGit.repo.changeRepository': 'Change repository',
  'projectGit.uploaded.title': 'No Git repository connected',
  'projectGit.uploaded.description':
    'This service currently deploys source archives uploaded through Drop. Connect a repository to enable deployments from commits and branches.',

  'projectGit.branch.cardTitle': 'Production branch',
  'projectGit.branch.cardDescription':
    'The branch production deploys from, and whether a push deploys it.',
  'projectGit.branch.label': 'Branch',
  'projectGit.branch.badgeDefault': 'default',
  'projectGit.branch.badgeProtected': 'protected',
  'projectGit.branch.loading': 'Loading branches…',
  'projectGit.branch.selectPlaceholder': 'Select a branch',
  'projectGit.branch.customOption': 'Custom branch…',
  'projectGit.branch.namePlaceholder': 'Branch name',
  'projectGit.branch.refreshTooltip': 'Refresh branches',

  'projectGit.autoDeploy.label': 'Deploy on push',
  'projectGit.autoDeploy.switchAria': 'Automatic deployments',
  'projectGit.autoDeploy.enabledHint':
    'Every push to this branch deploys production.',
  'projectGit.autoDeploy.disabledHint':
    'Pushes do not deploy. Deploy manually or through the API.',

  'projectGit.webhook.gitlabMissingHint':
    'Installing it needs your GitLab user to have the Maintainer role on',
  'projectGit.webhook.githubMissingHint':
    'Installing it needs a token with the Webhooks: write permission (fine-grained) or the repo scope (classic), and admin access to',
  'projectGit.webhook.installedTitle': '{{provider}} webhook installed',
  'projectGit.webhook.notInstalledTitle': '{{provider}} webhook not installed',
  'projectGit.webhook.installedDescBefore': 'Push events from',
  'projectGit.webhook.installedDescAfter': 'reach Web.Casa automatically.',
  'projectGit.webhook.notInstalledDescPrefix':
    'Pushes won’t deploy until it is.',
  'projectGit.webhook.notInstalledDescEnd': '.',
  'projectGit.webhook.reinstall': 'Reinstall',
  'projectGit.webhook.install': 'Install webhook',

  'projectGit.compose.description':
    'Choose what runs and which container ports receive public traffic.',
  'projectGit.compose.advancedOverrideTitle': 'Advanced override',
  'projectGit.compose.advancedOverrideDesc':
    'Edit YAML and inspect the redacted Compose document Web.Casa will deploy.',
  'projectGit.compose.badgeEnabled': '{{count}} enabled',
  'projectGit.compose.badgeDisabled': '{{count}} disabled',
  'projectGit.compose.badgeRedacted': 'Environment values redacted',
  'projectGit.compose.badgePassesChecks': 'Passes deploy checks',
  'projectGit.compose.overrideTitle': 'Override',
  'projectGit.compose.unsaved': 'Unsaved',
  'projectGit.compose.reset': 'Reset',
  'projectGit.compose.previewTitle': 'Effective Compose preview',
  'projectGit.compose.previewSubtitle':
    'Repository + enabled services + override',
  'projectGit.compose.previewUpdating': 'Updating',
  'projectGit.compose.previewRendered': 'Rendered',
  'projectGit.compose.policyLoadError':
    "Could not load this service's Compose security policy.",
  'projectGit.compose.retryPolicy': 'Retry loading policy',
  'projectGit.compose.rateLimitTitle': '{{provider}} limit reached',
  'projectGit.compose.previewUnavailable': 'Preview unavailable',
  'projectGit.compose.githubRateLimitDesc':
    'GitHub’s API limit was reached. When you are signed in, Web.Casa automatically uses your valid GitHub connection. Check or reconnect it below, then retry. You can also install a GitHub App without creating or pasting a personal token.',
  'projectGit.compose.gitlabRateLimitDesc':
    'Anonymous GitLab requests are temporarily exhausted. Connect your own GitLab account, then return here and use Change repository to attach it.',
  'projectGit.compose.trustStackHint':
    'If you trust this stack, an instance administrator can disable this check for this service.',
  'projectGit.compose.reviewOrDisableCheck': 'Review or disable this check',
  'projectGit.compose.connectProvider': 'Connect {{provider}}',
  'projectGit.compose.loadingPolicy': 'Loading Compose security policy…',
  'projectGit.compose.loadingFile': 'Loading repository Compose file…',
  'projectGit.compose.previewNoteBeforeVar':
    "This preview applies disabled services and your override. Web.Casa-managed security, network, labels, and runtime environment layers are added during deployment and cannot be edited here. For a connected repository the preview also runs the deployment's Compose check: it resolves",
  'projectGit.compose.previewNoteBetween':
    "with the production environment's variables and applies the saved security policy. Deployment additionally validates referenced files on disk. Environment and build-argument values are always replaced with",
  'projectGit.compose.previewNoteAfterRedacted': '.',

  'projectGit.publicPorts.title': 'Public routes',
  'projectGit.publicPorts.description':
    'Choose the Compose service and port mapping for each public URL. A service can expose several ports; each gets its own URL. Web.Casa uses the published host port when running on the host and the container port when running in Docker.',
  'projectGit.publicPorts.emptyTitle': 'No public routes',
  'projectGit.publicPorts.emptyDesc':
    'Services remain private until you expose a container port.',
  'projectGit.publicPorts.serviceLabel': 'Service',
  'projectGit.publicPorts.primaryUrlBadge': 'Primary URL',
  'projectGit.publicPorts.portMappingLabel': 'Port mapping',
  'projectGit.publicPorts.portMappingAria': 'Port mapping for {{service}}',
  'projectGit.publicPorts.selectPortPlaceholder': 'Select a port',
  'projectGit.publicPorts.customPortOption': '{{port}} · Custom port',
  'projectGit.publicPorts.servicePortAria': 'Service port for {{target}}',
  'projectGit.publicPorts.routeNumber': 'route {{index}}',
  'projectGit.publicPorts.enterPortPlaceholder': 'Enter a port',
  'projectGit.publicPorts.removeRouteAria': 'Remove route {{index}}',
  'projectGit.publicPorts.duplicateRouteError':
    'Port {{port}} of {{service}} already has a public URL above. Pick another port or remove this route.',
  'projectGit.publicPorts.additionalPortBefore':
    'Additional port on {{service}}. Served at its own URL labelled',
  'projectGit.publicPorts.additionalPortMid': ', e.g.',
  'projectGit.publicPorts.additionalPortAfter':
    '. The exact link appears on the service after deploying.',
  'projectGit.publicPorts.publishesBefore': 'Compose publishes host',
  'projectGit.publicPorts.publishesMid': '→ container',
  'projectGit.publicPorts.publishesAfter':
    '. Web.Casa automatically uses the reachable side.',
  'projectGit.publicPorts.suggestedFromCompose':
    'Suggested from the effective Compose configuration.',
  'projectGit.publicPorts.noDeclaredPort':
    'No declared port found for this service. You can still enter a known container port manually.',
  'projectGit.publicPorts.healthPathLabel': 'Health path',
  'projectGit.publicPorts.healthPathPrimaryLabel':
    'Health path (public uptime)',
  'projectGit.publicPorts.healthOverrideHint':
    'Custom override. Clear it to use the Compose healthcheck.',
  'projectGit.publicPorts.healthDetectedHint':
    'Detected from this service’s Compose healthcheck.',
  'projectGit.publicPorts.healthDefaultHint':
    'Defaults to / when the Compose service has no HTTP healthcheck.',
  'projectGit.publicPorts.healthUptimeNote':
    'Save and redeploy to update the automatic uptime monitor. To change its current path immediately, open Monitors.',
  'projectGit.publicPorts.saveRoutes': 'Save routes',

  'projectGit.composeServices.readFailed':
    "Couldn't read services from {{path}}",
  'projectGit.composeServices.synced':
    'Synced {{count}} service(s) from {{path}}',
  'projectGit.composeServices.willDeploy': '{{name}} will be deployed',
  'projectGit.composeServices.excluded': '{{name}} excluded from deployment',
  'projectGit.composeServices.title': 'Compose services',
  'projectGit.composeServices.description':
    "Uncheck a service to skip deploying it entirely — e.g. a raw database container, which won’t have Web.Casa backup/restore. Every service runs with all Linux container permissions dropped except a minimal set (CHOWN, DAC_OVERRIDE, FOWNER, SETUID, SETGID) most official images need to fix ownership on their data volume at startup — that's granted automatically, nothing to configure. If a service still fails with “Operation not permitted” errors, it may need an exception in Advanced security settings below.",
  'projectGit.composeServices.uploadRefreshTitle':
    'Upload a new source archive to refresh Compose services',
  'projectGit.composeServices.refreshWithUpload': 'Refresh with new upload',
  'projectGit.composeServices.syncFromRepo': 'Sync from repository',
  'projectGit.composeServices.empty':
    'No services detected yet — captured automatically after your next deploy, or sync {{path}} now.',
  'projectGit.composeServices.databaseTooltip':
    'This looks like a database container — it won’t have Web.Casa backup/restore. Consider excluding it and using a Web.Casa-managed database instead.',

  'projectGit.composeCombobox.ariaLabel': 'Select Compose service',
  'projectGit.composeCombobox.placeholder': 'Select a Compose service',
  'projectGit.composeCombobox.searchPlaceholder': 'Search Compose services…',
  'projectGit.composeCombobox.empty': 'No Compose service found.',
  'projectGit.composeCombobox.groupHeading':
    'Services in the effective Compose file',
  'projectGit.composeCombobox.buildTimeImage': 'Image defined at build time',

  'projectGit.changeRepo.subtitleBefore': 'Connect',
  'projectGit.changeRepo.subtitleAfter': 'to a Git repository.',
  'projectGit.changeRepo.modeConnection': 'Connected provider',
  'projectGit.changeRepo.modePublic': 'Public URL',
  'projectGit.changeRepo.gitConnectionLabel': 'Git connection',
  'projectGit.changeRepo.connectionsAria': 'Git provider connections',
  'projectGit.changeRepo.browseSynced': 'Browse synced',
  'projectGit.changeRepo.enterManually': 'Enter manually',
  'projectGit.changeRepo.repositoryLabel': 'Repository',
  'projectGit.changeRepo.manualHint':
    'Web.Casa will access this repository with the selected Git connection. It does not need to be synced first.',
  'projectGit.changeRepo.manualInvalid':
    'Enter a repository as owner/repository, an HTTPS clone URL, or an SSH clone URL.',
  'projectGit.changeRepo.chooseConnectionHint':
    'Choose a Git connection to browse its repositories.',
  'projectGit.changeRepo.publicUrlLabel': 'Public repository URL',
  'projectGit.changeRepo.willConnectTo': 'Will connect to',
  'projectGit.changeRepo.rootDirLabel': 'Root directory',
  'projectGit.changeRepo.rootDirHint':
    'Subdirectory to build from (for monorepos). Defaults to the repository root.',
  'projectGit.changeRepo.pullOnlyLabel': 'Pull only the root directory',
  'projectGit.changeRepo.pullOnlyHint':
    'Clone only this subdirectory instead of the whole repository.',

  // BranchSelector
  'projectBranch.toast.refreshFailedWithReason':
    'Failed to refresh branches: {{message}}',
  'projectBranch.toast.refreshFailed': 'Failed to refresh branches',
  'projectBranch.authRequired.title': 'Authentication Required',
  'projectBranch.authRequired.description':
    'Your Git provider token has expired. Please reconnect to continue.',
  'projectBranch.authRequired.manageProviders': 'Manage Git providers',
  'projectBranch.loadError.title': 'Error Loading Branches',
  'projectBranch.loadError.fallback': 'Failed to load branches from repository',
  'projectBranch.inputPlaceholder': 'Enter branch name',
  'projectBranch.inputPlaceholderWithDefault':
    'Enter branch name (default: {{defaultBranch}})',
  'projectBranch.refreshTooltip': 'Refresh branches',
  'projectBranch.selectPlaceholder': 'Select a branch',
  'projectBranch.badge.default': 'default',
  'projectBranch.badge.current': 'current',
  'projectBranch.searchPlaceholder': 'Search or enter a branch...',
  'projectBranch.empty': 'No branches found.',
  'projectBranch.groupHeading': 'Branches ({{count}})',
  'projectBranch.moreHidden': '{{count}} more — keep typing to narrow results',
  'projectBranch.customHeading': 'Custom',
  'projectBranch.useCustomPrefix': 'Use',
  'projectBranch.selectedSr': '(selected)',
  'projectBranch.commitAria': 'commit {{sha}}',
  'projectBranch.protectedAria': 'Protected branch',

  // RepositorySelector
  'projectRepoSelector.defaultTitle': 'Select Repository',
  'projectRepoSelector.private': 'Private',
  'projectRepoSelector.selected': 'Selected',
  'projectRepoSelector.change': 'Change',
  'projectRepoSelector.clearAria': 'Clear selection',

  // RepositoryList
  'projectRepoList.toast.syncFailed': 'Failed to sync repositories',
  'projectRepoList.toast.syncStarted': 'Repository sync started',
  'projectRepoList.toast.syncStartedDesc':
    'Repositories will appear here as they sync.',
  'projectRepoList.toast.syncStartFailed': 'Failed to start repository sync',
  'projectRepoList.toast.unknownError': 'Unknown error. Try again.',
  'projectRepoList.loadError': 'Failed to load repositories. Please try again.',
  'projectRepoList.noRepositories': 'No repositories found',
  'projectRepoList.matchingCount': '{{count}} matching',
  'projectRepoList.count.one': '{{count}} repository',
  'projectRepoList.count.other': '{{count}} repositories',
  'projectRepoList.page': 'Page {{page}}',
  'projectRepoList.filter.all': 'All repos',
  'projectRepoList.filter.public': 'Public only',
  'projectRepoList.filter.private': 'Private only',
  'projectRepoList.sort.pushed': 'Recently pushed',
  'projectRepoList.sort.created': 'Recently created',
  'projectRepoList.sort.name': 'Name (A-Z)',
  'projectRepoList.syncAria': 'Sync repositories from provider',
  'projectRepoList.syncing': 'Syncing…',
  'projectRepoList.syncButton': 'Sync repositories',
  'projectRepoList.searchAria': 'Search repositories',
  'projectRepoList.searchPlaceholder': 'Search repositories…',
  'projectRepoList.closeSearchAria': 'Close repository search',
  'projectRepoList.syncBanner.progress':
    'Syncing repositories… {{count}} found so far. New repositories will appear automatically.',
  'projectRepoList.syncBanner.starting':
    'Syncing repositories from this connection… This usually takes a few seconds.',
  'projectRepoList.syncingHeading': 'Syncing repositories…',
  'projectRepoList.syncEmpty.progress':
    "{{count}} found so far — they'll appear here in a moment.",
  'projectRepoList.syncEmpty.starting':
    'Fetching repositories from this connection. This usually takes a few seconds.',
  'projectRepoList.emptySearchHint': 'Try adjusting your search or filters',
  'projectRepoList.emptyConnectionHint':
    'No repositories available from this connection',
  'projectRepoList.visibility.private': 'Private',
  'projectRepoList.visibility.public': 'Public',
  'projectRepoList.morePresets': '+{{count}} more',
  'projectRepoList.pushed': 'Pushed',
  'projectRepoList.previous': 'Previous',
  'projectRepoList.next': 'Next',

  // Compose check, preview, report & upgrade help
  'projectComposeCheck.errorClass.interpolation': 'Variable interpolation',
  'projectComposeCheck.errorClass.policy_violation': 'Security policy',
  'projectComposeCheck.errorClass.invalid_path': 'File path',
  'projectComposeCheck.errorClass.invalid_yaml': 'Invalid Compose file',
  'projectComposeCheck.errorClass.invalid_override': 'Project override',
  'projectComposeCheck.errorClass.unsupported_compose_version':
    'Docker Compose too old',
  'projectComposeCheck.errorClass.config_resolution': 'Compose configuration',
  'projectComposeCheck.errorClass.compose_unavailable':
    'Docker Compose unavailable',
  'projectComposeCheck.errorClass.internal': 'Internal error',
  'projectComposeCheck.errorClass.fallback': 'Compose check failed',

  'projectComposeCheck.errorHint.interpolation':
    'Set the variable on the environment, or give it a default in the Compose file: ${VAR:-value}.',
  'projectComposeCheck.errorHint.policy_violation':
    'Correct the value in the Compose file. Only instance administrators can change security checks.',
  'projectComposeCheck.errorHint.invalid_path':
    'Use a relative path inside the repository that does not name a Web.Casa-generated file.',
  'projectComposeCheck.errorHint.invalid_yaml':
    'Fix the YAML syntax in the Compose file.',
  'projectComposeCheck.errorHint.invalid_override':
    'Keep only the fields the override may change, or clear the override.',
  'projectComposeCheck.errorHint.unsupported_compose_version':
    'Upgrade the Docker Compose plugin on the Web.Casa host to v2.35.0 or newer (check with `docker compose version`), then restart Web.Casa.',
  'projectComposeCheck.errorHint.config_resolution':
    'Run `docker compose config` locally against the same files to see the full error.',
  'projectComposeCheck.errorHint.compose_unavailable':
    'Install the Docker Compose v2 plugin on the Web.Casa host and verify it with `docker compose version`, then restart Web.Casa.',
  'projectComposeCheck.errorHint.internal':
    'Retry the check. If it keeps failing, check the Web.Casa server logs.',

  'projectComposeCheck.hostWarning.tooOld':
    'Docker Compose {{version}} is older than v{{minimumVersion}}; Compose deployments that use an override, include or extends will fail.',
  'projectComposeCheck.hostWarning.missing':
    'Docker Compose v2 is not installed on the Web.Casa host; Compose deployments will fail.',
  'projectComposeCheck.validationWarning.outdatedTitle':
    'The last Compose check failed under an older Web.Casa version',
  'projectComposeCheck.validationWarning.nextDeployFail':
    'The next deployment would fail: {{reason}}',
  'projectComposeCheck.validationWarning.defaultDetail':
    'The Compose configuration check failed.',

  'projectComposeCheck.preview.unsupportedBackend':
    'The running Web.Casa backend does not support Compose previews yet. Restart or update the backend, then try again.',
  'projectComposeCheck.preview.generateFailed':
    'The effective Compose preview could not be generated.',

  'projectComposeCheck.report.passed':
    'The Compose configuration passes the deploy-time checks',
  'projectComposeCheck.report.resolutionReasonsPrefix':
    'docker compose config ran because of:',
  'projectComposeCheck.report.command': 'Command',
  'projectComposeCheck.report.exitCode': 'exit code {{code}}',
  'projectComposeCheck.report.exitCodeKilled': 'none (killed)',
  'projectComposeCheck.report.copyCommand': 'Copy command',
  'projectComposeCheck.report.unsetVariables':
    'Unset variables (Compose substitutes an empty string)',
  'projectComposeCheck.report.referencedVariables': 'Referenced variables',

  'projectComposeCheck.upgrade.title': 'Update Docker Compose',
  'projectComposeCheck.upgrade.description':
    'Web.Casa needs Docker Compose v{{minimumVersion}} or newer. Ask your server administrator to follow these steps if you do not have shell access.',
  'projectComposeCheck.upgrade.detectedVersion': 'Detected version:',
  'projectComposeCheck.upgrade.step1Title': '1. Choose where Web.Casa runs',
  'projectComposeCheck.upgrade.installationAria': 'Web.Casa installation',
  'projectComposeCheck.upgrade.install.container': 'Web.Casa in Docker',
  'projectComposeCheck.upgrade.linuxNote':
    "Run this on the Web.Casa server. It adds Docker's package repository if needed and installs the Compose plugin from it, replacing the distribution's own Compose package. Docker and your containers are not touched.",
  'projectComposeCheck.upgrade.copyUpdateCommand':
    'Copy Compose update command',
  'projectComposeCheck.upgrade.otherDistroBefore':
    'On another distribution, follow',
  'projectComposeCheck.upgrade.otherDistroRepoLink':
    "Docker's repository setup instructions",
  'projectComposeCheck.upgrade.otherDistroMid':
    '. For a manually installed plugin, use the',
  'projectComposeCheck.upgrade.otherDistroManualLink':
    'manual installation instructions',
  'projectComposeCheck.upgrade.otherDistroAfter':
    '. A per-user plugin can take precedence over the system package.',
  'projectComposeCheck.upgrade.desktopBefore':
    "Update Docker Desktop on the machine running Web.Casa; it includes Compose. Open Docker Desktop's menu and select Check for updates, or install the latest release from",
  'projectComposeCheck.upgrade.desktopLink': "Docker's installation guide",
  'projectComposeCheck.upgrade.desktopAfter':
    '. Applying the update may restart Docker and its containers.',
  'projectComposeCheck.upgrade.containerBefore':
    'Update the Compose plugin in the image that runs Web.Casa, then recreate the Web.Casa container with that image, keeping its existing configuration and persistent volumes. Updating Compose on the Docker host alone does not update the copy inside the container. Use the package manager for the runtime image or',
  'projectComposeCheck.upgrade.containerLink':
    "Docker's manual plugin installation instructions",
  'projectComposeCheck.upgrade.containerAfter': '.',
  'projectComposeCheck.upgrade.step2Title':
    '2. Verify the version Web.Casa will use',
  'projectComposeCheck.upgrade.step2Desc':
    'Run this as the same user and in the same environment as Web.Casa (inside the Web.Casa container for a Docker installation). Confirm v{{minimumVersion}} or newer.',
  'projectComposeCheck.upgrade.copyVersionCommand':
    'Copy Compose version command',
  'projectComposeCheck.upgrade.step3Title': '3. Restart Web.Casa and retry',
  'projectComposeCheck.upgrade.step3Desc':
    'Restart the Web.Casa service or container to run its startup check again. Refresh this console, then retry the Compose check or failed deployment. The warning clears when Web.Casa detects a supported plugin.',
} as const
