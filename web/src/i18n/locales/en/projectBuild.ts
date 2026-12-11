// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enProjectBuild = {
  // Pre-registered shared keys (do not rename or remove)
  'projectBuild.location.controlPlane': 'Control plane',
  'projectBuild.location.node': 'Worker node',
  'projectBuild.location.ci': 'CI (GitHub Actions)',
  'projectDeploy.stopTimeout.rangeError':
    'Enter a whole number of seconds between {{min}} and {{max}}',

  // ProjectSettings & CombinedProjectSettings shell
  'projectSettings.protection.title': 'Protection',
  'projectSettings.protection.description':
    'Shield, security headers, rate limits and IP access for this service. Empty fields inherit the instance-wide settings.',
  'projectSettings.page.general.title': 'General',
  'projectSettings.page.general.description':
    'How this service is named, what it reports, and deleting it.',
  'projectSettings.page.delivery.title': 'Build & deploy',
  'projectSettings.page.delivery.description':
    'Where the code comes from, how it is built, and how it ships.',
  'projectSettings.page.variables.title': 'Secrets',
  'projectSettings.page.deploymentTokens.title': 'Deployment tokens',
  'projectSettings.page.automation.title': 'Automation',
  'projectSettings.page.automation.description':
    'Jobs the AI does on its own. Every run is a chat you can open and continue.',
  'projectSettings.page.integrations.title': 'Integrations',
  'projectSettings.page.integrations.description':
    'Webhooks, vaults and extensions for this service.',
  'projectSettings.section.project.title': 'Service settings',
  'projectSettings.section.source.title': 'Source',
  'projectSettings.section.source.description':
    'Whether Web.Casa runs this app, and what it deploys from.',
  'projectSettings.section.repository.title': 'Repository',
  'projectSettings.section.repository.description':
    'The Git repository and branch Web.Casa builds from.',
  'projectSettings.section.build.title': 'Build',
  'projectSettings.section.build.description':
    'How the code is turned into an image.',
  'projectSettings.section.deployment.title': 'Deployment',
  'projectSettings.section.deployment.description':
    'Defaults every environment starts from: ports, health checks, resources.',
  'projectSettings.section.previews.title': 'Previews',
  'projectSettings.section.previews.description':
    'Short-lived environments for branches and pull requests.',
  'projectSettings.section.hostAccess.title': 'Advanced: host Docker access',
  'projectSettings.section.hostAccess.description':
    'Give this service the Docker socket on the hosts that run it.',
  'projectSettings.section.deploymentTokens.title': 'Deployment tokens',
  'projectSettings.section.webhooks.title': 'Webhooks',
  'projectSettings.section.webhooks.description':
    'Send deployment events to other systems.',

  // ProjectPageNotFound
  'projectSettings.notFound.title': 'Page not found',
  'projectSettings.notFound.description':
    'This project has no page at this address. It may have moved, or the link may be out of date. Use the navigation, or press ⌘K to search {{name}}.',
  'projectSettings.notFound.goToOverview': 'Go to project overview',

  // DeploymentTokensSettings
  'projectSettings.deploymentTokens.title': 'Deployment tokens',
  'projectSettings.deploymentTokens.description':
    'Scoped runtime tokens for {{name}}.',
  'projectSettings.deploymentTokens.disabledTitle':
    'Deployment tokens are not enabled',
  'projectSettings.deploymentTokens.disabledDescription':
    'Per-project deployment tokens are not included in this Web.Casa edition. Use API keys or environment variables to authenticate service integrations.',

  // GeneralSettings
  'projectSettings.general.validation.nameRequired': 'Service name is required',
  'projectSettings.general.validation.nameMax':
    'Service name must be 100 characters or fewer',
  'projectSettings.general.validation.slugRequired': 'Service slug is required',
  'projectSettings.general.validation.slugMax':
    'Service slug must be 63 characters or fewer',
  'projectSettings.general.validation.slugPattern':
    'Use lowercase letters, numbers and single hyphens (no leading or trailing hyphen)',
  'projectSettings.general.toast.updateFailed':
    'Failed to update service settings',
  'projectSettings.general.toast.updating': 'Updating service...',
  'projectSettings.general.toast.updated': 'Service updated successfully',
  'projectSettings.general.toast.traceSharingUpdating':
    'Updating cross-service trace sharing...',
  'projectSettings.general.toast.traceSharingUpdated':
    'Cross-service trace sharing updated',
  'projectSettings.general.toast.sourceContextUpdating':
    'Updating source context setting...',
  'projectSettings.general.toast.sourceContextUpdated':
    'Error tracking source context updated',
  'projectSettings.general.toast.tempsApiUpdating':
    'Updating Web.Casa API routing...',
  'projectSettings.general.toast.tempsApiEnabled':
    'Web.Casa API paths now reach this service',
  'projectSettings.general.toast.tempsApiDisabled':
    'Web.Casa API paths now reach this Web.Casa instance',
  'projectSettings.general.toast.deleteFailed': 'Failed to delete service',
  'projectSettings.general.toast.deleting': 'Deleting service...',
  'projectSettings.general.toast.deleted': 'Service deleted',
  'projectSettings.general.identity.title': 'Identity',
  'projectSettings.general.identity.description':
    'How this service is named in the console, its URL, alerts and traces.',
  'projectSettings.general.nameLabel': 'Service name',
  'projectSettings.general.nameDescription':
    'Also the OpenTelemetry service name for future deployments, so renaming starts a new series in traces and metrics.',
  'projectSettings.general.slugLabel': 'Service slug',
  'projectSettings.general.slugDescription': "Used in this service's URL.",
  'projectSettings.general.telemetry.title': 'Telemetry',
  'projectSettings.general.telemetry.description':
    'What this service reports, and who else can see it.',
  'projectSettings.general.traceSharingLabel': 'Cross-service trace sharing',
  'projectSettings.general.traceSharingDescription':
    "Show this service's spans in other services' unified traces. Off keeps them private to this service.",
  'projectSettings.general.sourceContextLabel': 'Source code in stack traces',
  'projectSettings.general.sourceContextDescription':
    'Upload source per release (CLI or API) and errors show the code around each frame. Source is only accepted while this is on.',
  'projectSettings.general.servesOwnTempsApiLabel':
    'App serves its own Web.Casa API',
  'projectSettings.general.servesOwnTempsApiDescStart': 'Send',
  'projectSettings.general.servesOwnTempsApiDescMid': 'and',
  'projectSettings.general.servesOwnTempsApiDescEnd':
    "on this service's domains to the app instead of Web.Casa. Only for an app that is itself a Web.Casa console; Web.Casa' analytics and ingest then stop receiving its traffic.",
  'projectSettings.general.dangerZone.title': 'Danger zone',
  'projectSettings.general.dangerZone.description':
    'Permanently delete this service and everything in it. This cannot be undone.',
  'projectSettings.general.deleteButton': 'Delete service',
  'projectSettings.general.deleteAdminAction': 'delete a service',
  'projectSettings.general.resourceTypeService': 'service',

  // HostDockerAccessAlert & docker-socket.ts
  'projectHostDocker.label': 'Host Docker access',
  'projectHostDocker.shortLabel': 'Host root',
  'projectHostDocker.explanation':
    "Mounts /var/run/docker.sock into this service's containers so it can manage containers on its host — only for operator-owned infrastructure. A granted service is root-equivalent on every host that grants it.",
  'projectHostDocker.detailUnknown':
    'This response does not report host Docker access.',
  'projectHostDocker.detailGrantedOn': 'Granted on {{nodes}}.',
  'projectHostDocker.detailGrantedOnInstallation':
    'Granted on this installation.',
  'projectHostDocker.detailNotGrantedFallback':
    'No host grants this service access to the Docker socket.',
  'projectHostDocker.nodeListSep': ', ',
  'projectHostDocker.nodeListJoin': '{{first}} and {{last}}',
  'projectHostDocker.viewHosts': 'View hosts',
  'projectHostDocker.notGranted': 'Not granted',

  // HostingCard
  'projectDeploy.hosting.title': 'Where it runs',
  'projectDeploy.hosting.description':
    'Whether Web.Casa hosts this app or only observes it.',
  'projectDeploy.hosting.hostedLabel': 'Web.Casa runs it',
  'projectDeploy.hosting.hostedDescription':
    'Web.Casa builds and deploys the app from the source below.',
  'projectDeploy.hosting.externalLabel': 'It runs elsewhere',
  'projectDeploy.hosting.externalDescription':
    'The app is hosted outside Web.Casa (Vercel, Netlify, a VPS). Web.Casa receives its analytics, errors and traces, and never deploys it. It is labelled External.',
  'projectDeploy.hosting.toastExternal':
    '{{name}} is now marked as running outside Web.Casa',
  'projectDeploy.hosting.toastHosted': 'Web.Casa can deploy {{name}} again',
  'projectDeploy.hosting.toastError': 'Could not change where it runs',
  'projectDeploy.hosting.externalHintBefore':
    'Running deployments keep running; Web.Casa refuses new ones. Send its analytics with an ingest key from',
  'projectDeploy.hosting.analyticsLink': 'Analytics',
  'projectDeploy.hosting.externalHintAfter': '.',
  'projectDeploy.hosting.hostedHint':
    'Web.Casa can deploy it again once you save.',

  // DeploymentSourceCard
  'projectDeploy.source.title': 'Deployment source',
  'projectDeploy.source.description': 'How this service is built and deployed.',
  'projectDeploy.source.label.git': 'its Git repository',
  'projectDeploy.source.label.dockerImage': 'a Docker image',
  'projectDeploy.source.label.staticFiles': 'an uploaded static bundle',
  'projectDeploy.source.label.uploadedSource': 'an uploaded source archive',
  'projectDeploy.source.label.manual': 'its configured source',
  'projectDeploy.source.option.git.label': 'Git repository',
  'projectDeploy.source.option.git.description':
    'Build and deploy from a connected Git repository on every push.',
  'projectDeploy.source.option.dockerImage.label': 'Docker image',
  'projectDeploy.source.option.dockerImage.description':
    'Deploy a prebuilt image pulled from a registry (no build step).',
  'projectDeploy.source.option.staticFiles.label': 'Static files',
  'projectDeploy.source.option.staticFiles.description':
    'Deploy an uploaded static bundle (.zip / .tar.gz).',
  'projectDeploy.source.toast.alternatesFailed':
    'Failed to update alternate sources',
  'projectDeploy.source.toast.alternatesEnabled':
    'This service can now also be deployed from an uploaded folder',
  'projectDeploy.source.toast.alternatesDisabled':
    'This service now only deploys from its configured source',
  'projectDeploy.source.toast.changeFailed':
    'Failed to change deployment source',
  'projectDeploy.source.toast.changeFailedShort': 'Failed to change source',
  'projectDeploy.source.toast.changed':
    'Deployment source changed to {{label}}',
  'projectDeploy.source.footerPending':
    'Deploys from {{source}} until you save.',
  'projectDeploy.source.footerUnpickable':
    'Deploys from {{source}} today. Pick a source to switch to.',
  'projectDeploy.source.setupRepository': 'Set up repository',
  'projectDeploy.source.otherSources.title': 'Other sources',
  'projectDeploy.source.otherSources.description':
    'Keep deploying from {{source}} by default, and also accept a local folder pushed straight to this service.',
  'projectDeploy.source.otherSources.switchAria':
    'Allow deploying this service from other sources',
  'projectDeploy.source.otherSources.implicitHint':
    'This service already deploys from uploaded source, so it always accepts one.',
  'projectDeploy.source.otherSources.defaultHint':
    'Uploading a folder re-detects the build directory and preset, which is why it is off by default. Docker images and static bundles are always accepted.',

  // BuildConfigurationCard & project-directory.ts
  'projectBuild.config.title': 'Build configuration',
  'projectBuild.config.description':
    'The framework Web.Casa builds with, and where it finds your code.',
  'projectBuild.config.frameworkLabel': 'Framework',
  'projectBuild.config.noneSelected': 'None selected',
  'projectBuild.config.changeButton': 'Change',
  'projectBuild.config.rootDirLabel': 'Root directory',
  'projectBuild.config.rootDirUploadedHelp':
    'Relative to the root of the uploaded source.',
  'projectBuild.config.rootDirBranchHelp':
    'Must exist in the repository on branch {{branch}}; it is checked when you save.',
  'projectBuild.config.rootDirRepoHelp':
    'Must exist in the repository; it is checked when you save.',
  'projectBuild.config.pullOnlyLabel': 'Pull only the root directory',
  'projectBuild.config.pullOnlyDescription':
    'Clone only this subdirectory instead of the whole repository.',
  'projectBuild.config.dockerfilePathLabel': 'Dockerfile path',
  'projectBuild.config.dockerfilePathDescription':
    'Relative to the build context, which is the root directory unless you set one below.',
  'projectBuild.config.buildContextLabel': 'Build context',
  'projectBuild.config.buildContextDescription':
    'The directory sent to Docker, relative to the repository root. Leave it blank to use the root directory; set it when the Dockerfile needs files outside it.',
  'projectBuild.config.composeFileLabel': 'Compose file',
  'projectBuild.config.composeFileDescription':
    'Relative to the root directory.',
  'projectBuild.config.footerHint': 'Changes apply on the next deployment.',
  'projectBuild.config.saveFallbackError':
    'The build configuration could not be saved.',
  'projectBuild.config.toastSaved':
    'Build configuration saved. Deploy to apply it.',
  'projectBuild.config.chooseFrameworkTitle': 'Choose a framework',
  'projectBuild.config.chooseFrameworkDescription':
    'Nothing changes until you save the build configuration.',

  // FrameworkSelector
  'projectFramework.label': 'Framework preset',
  'projectFramework.browseAll': 'Browse all presets',
  'projectFramework.backToDetected': 'Back to detected',
  'projectFramework.detectOperation': "detect this service's framework",
  'projectFramework.detectError':
    'Could not detect presets automatically. Please select one manually from the list below.',
  'projectFramework.selectManual':
    'Select a preset for your service from the list below.',
  'projectFramework.detectedOne':
    '✓ We detected the following preset in your repository. You can browse all presets if you prefer.',
  'projectFramework.detectedMany':
    '✓ We detected the following presets in your repository. You can browse all presets if you prefer.',
  'projectFramework.fallbackTypeServer': 'Server',
  'projectFramework.fallbackDescription': 'Custom configuration',
  'projectFramework.buildsWith': 'Builds with',

  // DockerfileRuntimeSettings & container-runtime-overrides.ts
  'projectBuild.startup.title': 'Container startup',
  'projectBuild.startup.description':
    'Run a different process from the same Dockerfile image, such as a background worker. Changes apply on the next deployment.',
  'projectBuild.startup.commandLabel': 'Command (CMD)',
  'projectBuild.startup.commandDescription':
    'A JSON argument list, for example ["python", "-m", "worker"]. Leave blank to inherit the image command.',
  'projectBuild.startup.entrypointLabel': 'Entrypoint (ENTRYPOINT)',
  'projectBuild.startup.entrypointDescription':
    'Leave blank to inherit the image entrypoint, or enter [] to remove it. An override replaces the image startup program; Command is inherited unless you override it too. For shell syntax, use ["/bin/sh", "-c"] with a single command string in Command.',
  'projectBuild.startup.saving': 'Saving…',
  'projectBuild.startup.saveButton': 'Save startup settings',
  'projectBuild.startup.toastSaved':
    'Container startup settings saved. Deploy to apply them.',
  'projectBuild.startup.saveError':
    'Could not save container startup settings. Your edits have been kept; try again.',
  'projectBuild.startup.errorLabelCommand': 'Command',
  'projectBuild.startup.errorLabelEntrypoint': 'Entrypoint',
  'projectBuild.startup.errorLabelSave': 'Save',
  'projectBuild.startup.errJsonArrayOfStrings': 'Enter a JSON array of strings',
  'projectBuild.startup.errMaxArgs': 'Use at most 64 arguments',
  'projectBuild.startup.errArgCountRange':
    'Use 1–64 arguments, or leave blank for the image default',
  'projectBuild.startup.errArgBytesOrNull':
    'Each argument must be at most 1024 bytes and contain no null characters',
  'projectBuild.startup.errFirstArgBlank': 'The first argument cannot be blank',
  'projectBuild.startup.errJsonSyntax':
    'Enter a JSON array, for example ["python", "-m", "worker"]',

  // ServiceTemplateRuntimeCard & template-runtime-defaults.ts
  'projectBuild.template.saveErrorTitle': 'Failed to save service runtime',
  'projectBuild.template.upgradeErrorTitle':
    'Failed to update service template',
  'projectBuild.template.fallbackName': 'Service',
  'projectBuild.template.toastSaving': 'Saving service runtime…',
  'projectBuild.template.toastSaved':
    'Service runtime saved for the next deployment',
  'projectBuild.template.detailsUnavailableTitle':
    'Service template details unavailable',
  'projectBuild.template.detailsUnavailableDesc':
    "Web.Casa could not read this service's saved template release. Its current runtime is still editable, but upgrades and resetting to template defaults are disabled until this is resolved.",
  'projectBuild.template.runtimeTitle': '{{name}} runtime',
  'projectBuild.template.badge': 'Service template',
  'projectBuild.template.runtimeDesc':
    'This service was created from the {{name}} template. Changes below become the source of truth for future deploys.',
  'projectBuild.template.resetDefaults': 'Reset template defaults',
  'projectBuild.template.retrySavedTemplate': 'Retry saved template',
  'projectBuild.template.definitionUnavailableNotice':
    "The saved template definition is currently unavailable. You can still edit and save this service's stored runtime; only resetting to template defaults is unavailable.",
  'projectBuild.template.directPullNotice':
    'Web.Casa pulls this image directly; there is no source build. A new image version is applied when you deploy again. Existing containers keep running until that deployment is ready.',
  'projectBuild.template.imageLabel': 'Container image',
  'projectBuild.template.imageDesc':
    'Pin a version or digest for repeatable deployments.',
  'projectBuild.template.commandLabel': 'Container command',
  'projectBuild.template.commandDesc':
    'One argument per line. Leave empty to use the image default. Values are passed as argv without a shell.',
  'projectBuild.template.cpuRequestLabel': 'CPU request',
  'projectBuild.template.cpuRequestDesc': 'Guaranteed CPU cores',
  'projectBuild.template.cpuLimitLabel': 'CPU limit',
  'projectBuild.template.cpuLimitDesc': 'Maximum cores; 0 is uncapped',
  'projectBuild.template.memoryRequestLabel': 'Memory request',
  'projectBuild.template.memoryRequestDesc': 'Guaranteed memory in MiB',
  'projectBuild.template.memoryLimitLabel': 'Memory limit',
  'projectBuild.template.memoryLimitDesc': 'Maximum MiB; 0 is uncapped',
  'projectBuild.template.portLabel': 'Container port',
  'projectBuild.template.portDesc': 'Receives public traffic',
  'projectBuild.template.healthPathLabel': 'Health-check path',
  'projectBuild.template.healthPathDesc':
    'Relative HTTP path used for readiness',
  'projectBuild.template.saveButton': 'Save runtime',
  'projectBuild.template.upgradeLoading': 'Applying {{slug}} {{version}}…',
  'projectBuild.template.upgradeSaved':
    'Template update saved for the next deployment',
  'projectBuild.template.upgradeTitle': 'Template update',
  'projectBuild.template.upgradeDescSuffix':
    '. Review and save it, then deploy when you are ready.',
  'projectBuild.template.updateAvailableBadge': 'Update available',
  'projectBuild.template.driftTitle': 'This release cannot be applied',
  'projectBuild.template.driftDesc':
    'The catalog changed without a version bump. Publish a new template version so upgrades remain reproducible.',
  'projectBuild.template.missingServicesTitle':
    'Link the required managed service',
  'projectBuild.template.missingServicesDesc':
    'Add {{services}} to this service before applying the update. Existing service links are never removed automatically.',
  'projectBuild.template.manageDatabases': 'Manage databases',
  'projectBuild.template.whatChanges': 'What changes',
  'projectBuild.template.notSet': 'not set',
  'projectBuild.template.newRequiredConfigTitle': 'New required configuration',
  'projectBuild.template.newRequiredConfigDesc':
    'These values are added to production. Existing environment variables are preserved and cannot be overwritten here.',
  'projectBuild.template.preserveCustomNote':
    'Custom runtime values are preserved when defaults change.',
  'projectBuild.template.applyUpgradeButton': 'Apply template update',
  'projectBuild.template.newerReleaseTitle':
    'Newer release cannot be applied to this service',
  'projectBuild.template.newerReleaseAvailable': 'is available.',
  'projectBuild.template.savedRuntimeStillEditable':
    'Your saved runtime remains deployable and editable below.',
  'projectBuild.template.openCatalog': 'Open in template catalog',
  'projectBuild.template.updatesUnavailableTitle':
    'Template updates unavailable',
  'projectBuild.template.errNumberMin': '{{label}} must be at least {{min}}',
  'projectBuild.template.errNumberZeroOrMin':
    '{{label}} must be 0 or at least {{min}}',
  'projectBuild.template.errImageRequired': 'Image reference is required',
  'projectBuild.template.errImageMaxBytes':
    'Image reference cannot exceed 512 bytes',
  'projectBuild.template.errImageDigest':
    'Image reference must use an immutable SHA-256 digest (name@sha256:…)',
  'projectBuild.template.errImageChars':
    'Image reference cannot contain whitespace or control characters',
  'projectBuild.template.errCommandMaxArgs':
    'Container command supports at most 64 arguments',
  'projectBuild.template.errCommandArgInvalid':
    'Each command argument must be at most 1024 bytes and contain no control characters',
  'projectBuild.template.errPortRange': 'Port must be between 1 and 65535',
  'projectBuild.template.errHealthPathRequired':
    'Health-check path is required',
  'projectBuild.template.errHealthPathMaxBytes':
    'Health-check path cannot exceed 2048 bytes',
  'projectBuild.template.errHealthPathRelative':
    "Use a relative HTTP path starting with '/'",
  'projectBuild.template.errCpuLimitBelowRequest':
    'CPU limit must be greater than or equal to the request',
  'projectBuild.template.errMemoryLimitBelowRequest':
    'Memory limit must be greater than or equal to the request',

  // IdenticalBuildsCard & identical-builds.ts
  'projectBuild.identical.title': 'Identical builds',
  'projectBuild.identical.description':
    'When other services build the same repository and path at the same commit, build once instead of once per service.',
  'projectBuild.identical.loadErrorTitle': 'Could not load identical builds',
  'projectBuild.identical.saveErrorTitle': 'Could not save identical builds',
  'projectBuild.identical.tryAgain': 'Try again.',
  'projectBuild.identical.toastParallel':
    'Every deployment builds its own image again',
  'projectBuild.identical.toastCoordinated':
    'Identical builds saved. Applies from the next build.',
  'projectBuild.identical.modeAriaLabel': 'Identical build mode',
  'projectBuild.identical.example': 'Example: {{example}}',
  'projectBuild.identical.whichWaitHeading': 'Which builds wait',
  'projectBuild.identical.whichWaitAriaLabel':
    'Which builds wait for each other',
  'projectBuild.identical.footerEditable':
    'Applies from the next build. A build waits at most {{minutes}} minutes.',
  'projectBuild.identical.footerReadonly':
    'You need projects:write on this service to change it.',
  'projectBuild.identical.activity.reusedOne':
    "{{count}} deployment reused an identical build's image",
  'projectBuild.identical.activity.reusedOther':
    "{{count}} deployments reused an identical build's image",
  'projectBuild.identical.activity.builtOne': '{{count}} coordinated build ran',
  'projectBuild.identical.activity.builtOther':
    '{{count}} coordinated builds ran',
  'projectBuild.identical.activity.waiting': '{{count}} waiting now',
  'projectBuild.identical.activity.sep': ', ',
  'projectBuild.identical.activity.summary': 'Last 30 days: {{summary}}.',
  'projectBuild.identical.mode.parallel.label': 'Build every deployment',
  'projectBuild.identical.mode.parallel.description':
    'Every deployment builds its own image, at the same time as any other build. This is how Web.Casa has always built.',
  'projectBuild.identical.mode.parallel.example':
    '3 projects building the same repository and path at the same commit run 3 builds at once.',
  'projectBuild.identical.mode.queue.label': 'Queue identical builds',
  'projectBuild.identical.mode.queue.description':
    'Identical builds run one at a time, oldest first, so a small server is not asked to run them all at once. Each deployment still builds its own image.',
  'projectBuild.identical.mode.queue.example':
    '3 projects building the same repository and path at the same commit run 3 builds, one after the other.',
  'projectBuild.identical.mode.share.label': 'Build once and share the image',
  'projectBuild.identical.mode.share.description':
    'The first identical build runs; the others wait for it and deploy its image instead of building. Only projects that also chose this mode, with the same team access, share images, and only when everything that decides the image matches: repository, commit, build path, Dockerfile, preset, platform and every build-time variable value.',
  'projectBuild.identical.mode.share.example':
    '3 projects building the same repository and path at the same commit build once; the other 2 deploy that image.',
  'projectBuild.identical.scope.fingerprint.label': 'Same build',
  'projectBuild.identical.scope.fingerprint.description':
    'Only builds with the same repository, commit, build path, Dockerfile, preset, platform and build-time values wait for each other.',
  'projectBuild.identical.scope.source.label': 'Same repository and path',
  'projectBuild.identical.scope.source.description':
    'Every build of the same repository and build path waits for the others, whatever the commit or variables, so at most one of them builds at a time. Images are still only shared between identical builds.',

  // DeployDefaultsCard & health-probe.ts
  'projectDeploy.defaults.errorTitle':
    'Failed to update deployment configuration',
  'projectDeploy.defaults.checkHighlighted':
    'Check the highlighted deployment settings',
  'projectDeploy.defaults.savedResources': 'Resources saved',
  'projectDeploy.defaults.savedHealth': 'Port and health check saved',
  'projectDeploy.defaults.savedBuild': 'Build location saved',
  'projectDeploy.defaults.healthCheckTimeoutError':
    'Enter a whole number of seconds between 30 and 3600',
  'projectDeploy.probe.errRange': 'Enter a whole number between 1 and {{max}}',
  'projectDeploy.probe.errHttpPath': 'Path must start with /',
  'projectDeploy.probe.errExecCommand':
    'Enter a JSON argument array, for example ["redis-cli", "ping"]',
  'projectDeploy.probe.example.auto':
    'HTTP when a port is declared in settings or by the image; process otherwise.',
  'projectDeploy.probe.example.http':
    'Example: GET /ready for a web API. Requires a declared port.',
  'projectDeploy.probe.example.tcp':
    'Example: connect to port 6379 for a TCP service. Requires a declared port.',
  'projectDeploy.probe.example.process':
    'Example: a Redis subscriber worker stays running without restarting for 15 seconds.',
  'projectDeploy.probe.example.exec':
    'Example: ["redis-cli", "ping"] exits 0 when the worker dependency is ready.',
  'projectDeploy.defaults.resourcesTitle': 'Resources',
  'projectDeploy.defaults.resourcesDesc':
    'CPU, memory and replicas every environment starts with. Environments can override them.',
  'projectDeploy.defaults.cpuRequestLabel': 'CPU request (cores)',
  'projectDeploy.defaults.cpuRequestPlaceholder': 'e.g., 0.1',
  'projectDeploy.defaults.cpuRequestDesc': 'Cores reserved for each instance.',
  'projectDeploy.defaults.cpuLimitLabel': 'CPU limit (cores)',
  'projectDeploy.defaults.cpuLimitPlaceholder': 'e.g., 1',
  'projectDeploy.defaults.cpuLimitDesc': 'Most cores an instance may use.',
  'projectDeploy.defaults.memoryRequestLabel': 'Memory request (MB)',
  'projectDeploy.defaults.memoryRequestPlaceholder': 'e.g., 128',
  'projectDeploy.defaults.memoryRequestDesc':
    'Memory reserved for each instance.',
  'projectDeploy.defaults.memoryLimitLabel': 'Memory limit (MB)',
  'projectDeploy.defaults.memoryLimitPlaceholder': 'e.g., 256',
  'projectDeploy.defaults.memoryLimitDescBefore':
    'Maximum memory allocation. Leave empty to use the default, or set',
  'projectDeploy.defaults.memoryLimitDescAfter': 'to run uncapped.',
  'projectDeploy.defaults.replicasLabel': 'Replicas',
  'projectDeploy.defaults.replicasPlaceholder': 'e.g., 1',
  'projectDeploy.defaults.replicasDesc': 'Container instances per environment.',
  'projectDeploy.defaults.resourcesHint':
    'Leave a field empty to use the platform default.',
  'projectDeploy.defaults.portHealthTitle': 'Port and health check',
  'projectDeploy.defaults.portHealthDesc':
    'Where the app listens, and how Web.Casa decides a new deployment is ready before it takes traffic.',
  'projectDeploy.defaults.portLabel': 'Port',
  'projectDeploy.defaults.portPlaceholder': 'e.g., 3000',
  'projectDeploy.defaults.portDesc':
    'Leave empty to use the image’s declared port. Images without a port deploy as background workers.',
  'projectDeploy.defaults.probeLabel': 'Health probe',
  'projectDeploy.defaults.probeOption.auto': 'Automatic',
  'projectDeploy.defaults.probeOption.http': 'HTTP',
  'projectDeploy.defaults.probeOption.tcp': 'TCP',
  'projectDeploy.defaults.probeOption.process': 'Process (background worker)',
  'projectDeploy.defaults.probeOption.exec': 'Exec command',
  'projectDeploy.defaults.httpPathLabel': 'HTTP health path',
  'projectDeploy.defaults.stableForLabel': 'Process stability window (seconds)',
  'projectDeploy.defaults.stableForDesc':
    'The worker must stay running without a restart for this window. The startup timeout still applies.',
  'projectDeploy.defaults.probeCommandLabel': 'Health command (JSON arguments)',
  'projectDeploy.defaults.probeCommandDesc':
    'Runs inside the container, without an implicit shell. Exit 0 passes the gate.',
  'projectDeploy.defaults.probeTimeoutLabel': 'Probe timeout (seconds)',
  'projectDeploy.defaults.probeIntervalLabel': 'Probe interval (seconds)',
  'projectDeploy.defaults.startupTimeoutLabel': 'Startup timeout (seconds)',
  'projectDeploy.defaults.startupTimeoutDesc':
    'How long a new deployment may take to start and pass its health check before it fails. Raise it for apps that run migrations or warm caches on boot. Default 300.',
  'projectDeploy.defaults.stopTimeoutLabel': 'Stop timeout (seconds)',
  'projectDeploy.defaults.stopTimeoutDesc':
    'How long the previous deployment gets to finish in-flight work after it receives SIGTERM, before it is killed. Raise it for workers that drain queues or long requests on shutdown. Default {{defaultSeconds}}.',
  'projectDeploy.defaults.healthHint':
    'Repository health settings override these. Compose keeps its own service healthchecks.',
  'projectDeploy.defaults.buildLocationTitle': 'Build location',
  'projectDeploy.defaults.buildLocationDesc':
    'Where images are built. Environments can override this.',
  'projectDeploy.defaults.buildLocationHintBefore':
    'A worker keeps build CPU and memory away from the proxy and running apps. With no worker free, the build runs on the control plane when local builds are enabled, and its log says why. CI builds use the GitHub Actions runner:',
  'projectDeploy.defaults.configureCiBuilder': 'configure the CI builder',
  'projectDeploy.defaults.buildLocationHintAfter': '.',

  // EnvironmentPortOverrideCard
  'projectDeploy.portOverride.errorTitle': 'Failed to update port override',
  'projectDeploy.portOverride.fallbackEnvName': 'the environment',
  'projectDeploy.portOverride.toastSaved': 'Port for {{name}} saved',
  'projectDeploy.portOverride.title': 'Port per environment',
  'projectDeploy.portOverride.description':
    'Serve a different port in one environment.',
  'projectDeploy.portOverride.environmentLabel': 'Environment',
  'projectDeploy.portOverride.loadingPlaceholder': 'Loading...',
  'projectDeploy.portOverride.selectPlaceholder': 'Select environment...',
  'projectDeploy.portOverride.portLabel': 'Port',
  'projectDeploy.portOverride.portPlaceholder': 'Default port',
  'projectDeploy.portOverride.footerHint':
    'Leave it empty to use the default port.',

  // ImageRetentionCard
  'projectDeploy.retention.rangeError':
    'Must be a whole number of hours between 1 and 8760, or blank',
  'projectDeploy.retention.errorTitle': 'Failed to update image retention',
  'projectDeploy.retention.toastSaved': 'Image retention saved',
  'projectDeploy.retention.title': 'Image retention',
  'projectDeploy.retention.description':
    'How long built and registry-pulled images are kept before the nightly cleanup removes them. Rolling back or promoting a deployment needs its image, so for built images this is the rollback window; a removed registry image is pulled again on rollback. Uploaded images are never removed.',
  'projectDeploy.retention.label': 'Retention (hours)',
  'projectDeploy.retention.placeholder': 'Use system default',
  'projectDeploy.retention.shortWindowWarning':
    'At {{hours}}h, deployments older than that can no longer be rolled back to — their images will already have been deleted.',
  'projectDeploy.retention.footerHint':
    'Leave it blank for the system default. 1 to 8760 hours (one year).',

  // LogIngestionCard & LogIngestionBudgetCard
  'projectLogBudget.toastUpdating': 'Updating log ingestion budget...',
  'projectLogBudget.toastUpdated': 'Log ingestion budget updated',
  'projectLogBudget.toastFailed': 'Failed to update log ingestion budget',
  'projectLogBudget.rangeError':
    'A whole number from 0 to {{max}}, or blank for the platform default',
  'projectLogBudget.title': 'Log ingestion',
  'projectLogBudget.descriptionProject':
    'How many log lines and KiB per second each container may write before Web.Casa drops the excess and records a "temps: dropped N log lines" notice. Raise it for a project that is legitimately chatty, or lower it to keep one noisy project from filling the log store.',
  'projectLogBudget.descriptionService':
    'How many log lines and KiB per second each container may write before Web.Casa drops the excess and records a "temps: dropped N log lines" notice. Raise it for a service that is legitimately chatty, or lower it to keep one noisy service from filling the log store.',
  'projectLogBudget.linesLabel': 'Lines per second',
  'projectLogBudget.kibLabel': 'KiB per second',
  'projectLogBudget.unitLines': 'lines/s',
  'projectLogBudget.unitKib': 'KiB/s',
  'projectLogBudget.platformDefault': 'Platform default',
  'projectLogBudget.platformDefaultUnlimited': 'Platform default: unlimited',
  'projectLogBudget.platformDefaultValue':
    'Platform default: {{value}} {{unit}}',
  'projectLogBudget.unlimited': 'Unlimited',
  'projectLogBudget.ownBudget': '{{value}} {{unit}} (own budget)',
  'projectLogBudget.footerBefore': 'Leave a field blank for the',
  'projectLogBudget.platformBudgetLink': 'platform budget',
  'projectLogBudget.footerAfter':
    ', or enter 0 for no limit. Running containers pick it up within a minute.',
  'projectLogBudget.saving': 'Saving…',

  // PreviewEnvironmentsCard
  'projectDeploy.previews.idleTimeoutError':
    'Must be between 60 and 86400 seconds',
  'projectDeploy.previews.wakeTimeoutError':
    'Must be between 5 and 120 seconds',
  'projectDeploy.previews.errorTitle':
    'Failed to update preview environment settings',
  'projectDeploy.previews.toastSaved': 'Preview environments saved',
  'projectDeploy.previews.title': 'Preview environments',
  'projectDeploy.previews.description':
    'A temporary environment for each branch or pull request that matches no other environment.',
  'projectDeploy.previews.enableLabel': 'Create previews',
  'projectDeploy.previews.enableDesc':
    'Deploy feature branches and pull requests to their own environment.',
  'projectDeploy.previews.onDemandLabel': 'Sleep when idle',
  'projectDeploy.previews.onDemandDesc':
    "Stop a preview's containers after the idle timeout and start them again on the next request. Applies to previews created after it is turned on.",
  'projectDeploy.previews.idleTimeoutLabel': 'Idle timeout (seconds)',
  'projectDeploy.previews.idleTimeoutDesc':
    'Inactivity before containers stop. 60 to 86400; default 300.',
  'projectDeploy.previews.wakeTimeoutLabel': 'Wake timeout (seconds)',
  'projectDeploy.previews.wakeTimeoutDesc':
    'Longest wait for containers to start on wake. 5 to 120; default 30.',
  'projectDeploy.previews.offHint':
    'With previews off, pushes to other branches do not deploy.',
} as const
