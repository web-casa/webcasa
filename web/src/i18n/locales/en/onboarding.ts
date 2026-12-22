// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enOnboarding = {
  // Welcome wizard & steps
  'welcome.breadcrumb': 'Welcome',
  'welcome.title': 'Welcome to Web.Casa',
  'welcome.step.host': 'Check this machine',
  'welcome.step.reach': 'Reach your apps',
  'welcome.step.agents': 'Connect an agent',
  'welcome.step.app': 'Deploy an app',
  'welcome.saving': 'Saving…',
  'welcome.skipSetup': 'Skip setup',
  'welcome.currentStepAria': 'Current step',
  'welcome.allProjects': 'All projects',
  'welcome.loadingSetupAria': 'Loading setup',
  'welcome.loadProgressErrorTitle': 'Couldn’t load setup progress',
  'welcome.tryAgain': 'Try again.',
  'welcome.readMachineErrorTitle': 'Couldn’t read this machine',
  'welcome.readMachineReachFallback': 'The ways in depend on it. Try again.',
  'welcome.readMachineHostFallback':
    'The host facts are unavailable. Try again.',
  'welcome.readingMachineAria': 'Reading this machine',
  'welcome.notSavedTitle': 'Not saved',
  'welcome.hostHeadingNamed': 'This is {{hostname}}',
  'welcome.hostHeadingGeneric': 'This machine',
  'welcome.checking': 'Checking…',
  'welcome.checkAgain': 'Check again',
  'welcome.startDockerFirst': 'Start Docker first: apps run as containers.',
  'welcome.reachStage.who': 'Who should reach your apps?',
  'welcome.reachStage.way': 'How does traffic get in?',
  'welcome.reachStage.naming': 'How are apps named?',
  'welcome.reachStage.domain': 'Which domain?',
  'welcome.reachStage.token': 'Paste a Cloudflare API token',
  'welcome.reachStage.confirm': 'Here is the plan',
  'welcome.recommended': 'Recommended',
  'welcome.useDomain': 'Use {{domain}}',
  'welcome.cfTokenLabel': 'Cloudflare API token',
  'welcome.planWhoTitle': 'Who can open an app',
  'welcome.planFirstAppTitle': 'A first app would be at',
  'welcome.planConsoleUrlTitle': 'Suggested console URL',
  'welcome.planDnsHeading': 'DNS',
  'welcome.planYouAddIt': 'you add it',
  'welcome.planTempsAddsIt': 'Web.Casa adds it',
  'welcome.planYouHeading': 'You',
  'welcome.planTempsHeading': 'Web.Casa',
  'welcome.saveChoiceErrorFallback':
    'The choice could not be saved. Try again.',
  'welcome.skipPublicDomainNow': 'Use local / LAN access for now',
  'welcome.doThisLater': 'Do this later',
  'welcome.tokenPermissions': 'Token permissions',
  'welcome.agentsQuestion': 'What do you use?',
  'welcome.agentConnectedTitle': 'Your agent is connected',
  'welcome.agentCheckError':
    'Could not check whether your agent has logged in.',
  'welcome.saveErrorFallback': 'Could not save. Try again.',
  'welcome.pastePrompt': 'Paste this prompt into your agent',
  'welcome.copyPrompt': 'Copy prompt',
  'welcome.promptAria': 'Prompt for your agent',
  'welcome.runYourselfHint':
    'Or run these yourself. The login creates an API key for your agent.',
  'welcome.reachHintLoopback':
    'This console is on localhost, so your agent must run on this computer.',
  'welcome.reachHintPrivate':
    "This console is on a private network, so your agent must run on a machine that reaches it. Cloud agents and the Claude app's shell can't.",
  'welcome.shipQuestion': 'What should go live first?',
  'welcome.shipAgentLabel': 'Ask your agent',
  'welcome.shipAgentDetail':
    'It asks what you want to deploy or build, then creates the project and puts it live. You watch here.',
  'welcome.shipAgentNote':
    'No agent is connected yet: the step before connects one.',
  'welcome.shipProjectLabel': 'A new project',
  'welcome.shipProjectDetail':
    'From a repository, a template or an image, on the New project page.',
  'welcome.pasteIntoAgent': 'Paste this into your agent',
  'welcome.shipAppearedTitle':
    'New since this step opened. Open the one your agent created.',
  'welcome.shipNewProjectsAria': 'New projects',
  'welcome.opening': 'Opening…',
  'welcome.openNamed': 'Open {{name}}',
  'welcome.open': 'Open',
  'welcome.shipCheckError': 'Could not check for a new project.',
  'welcome.shipWaiting': 'Waiting for a new project…',
  'welcome.thatDidntWork': 'That didn’t work',
  'welcome.openTheProject': 'Open the project',
  'welcome.goToNewProject': 'Go to New project',

  // GetStarted, OnboardingChoices, SampleDeployCard, SampleDeployTracker, WorkerNodeRequiredBanner
  'getStarted.breadcrumbFirstApp': 'Deploy your first app',
  'getStarted.breadcrumb': 'Get started',
  'getStarted.titleFirst': 'What would you like to try first?',
  'getStarted.trackingDescription':
    'Web.Casa is pulling the image, starting the container and routing a URL to it.',
  'getStarted.wantSomethingElse': 'Want to deploy something else? ',
  'getStarted.exploreOtherFeatures': 'Explore the other features',
  'getStarted.sectionAria': 'Get started with Web.Casa',
  'getStarted.navAria': 'Choose a starting point',
  'getStarted.choiceDeployTitle': 'Deploy your first app',
  'getStarted.choiceDeployEstimate': '5–10 min',
  'getStarted.choiceDeployDesc':
    'Create a project from a starter template and deploy your first live container service.',
  'getStarted.choiceDeployPrereq':
    'Runs on local Docker, a worker node, or a bound remote SSH server.',
  'getStarted.choiceDeployAction': 'Create project',
  'getStarted.choiceSshTitle': 'Add an agentless SSH server',
  'getStarted.choiceSshEstimate': '2–5 min',
  'getStarted.choiceSshDesc':
    'Onboard any remote Linux host over SSH with TOFU host-key fingerprint pinning and remote inspection.',
  'getStarted.choiceSshPrereq':
    'Needs SSH credentials for a Linux server. Zero remote agent installation required.',
  'getStarted.choiceSshAction': 'Add SSH server',
  'getStarted.choiceMcpTitle': 'Connect MCP AI assistant',
  'getStarted.choiceMcpEstimate': '2–5 min',
  'getStarted.choiceMcpDesc':
    'Connect Claude, Cursor, or Codex via MCP with the embedded Turso operations memory store.',
  'getStarted.choiceMcpPrereq':
    'Enable the built-in MCP server and issue a scoped API key.',
  'getStarted.choiceMcpAction': 'Connect MCP',
  'getStarted.choiceDbTitle': 'Provision managed database & backups',
  'getStarted.choiceDbEstimate': '3–5 min',
  'getStarted.choiceDbDesc':
    'Launch managed PostgreSQL, MariaDB, MySQL, WodenBase, MongoDB, Redis, or Valkey containers with scheduled encrypted S3 backups.',
  'getStarted.choiceDbPrereq':
    'Runs on Docker; connect any S3-compatible bucket to schedule automated backups.',
  'getStarted.choiceDbAction': 'Create database',
  'getStarted.effortSrPrefix': 'Estimated hands-on effort: ',
  'getStarted.effortDisclaimer':
    'Estimated hands-on effort with prerequisites ready; not a completion-time guarantee. Templates and required services vary. Builds, downloads, DNS verification and app releases can add waiting time.',
  'getStarted.justExploring': 'View project overview',
  'getStarted.otherWays': 'All deployment methods',
  'sampleDeploy.createErrorTitle': 'Could not create the sample app',
  'sampleDeploy.deployingToast': 'Deploying the sample app to {{env}}',
  'sampleDeploy.notStartedFallback': 'The deployment did not start.',
  'sampleDeploy.noEnvError': 'The project has no environment to deploy to.',
  'sampleDeploy.createdButFailedToast':
    'Sample project created, but it did not deploy: {{error}}',
  'sampleDeploy.cardTitle': 'Deploy a sample app in one click',
  'sampleDeploy.cardDescStart':
    'No code needed. Web.Casa creates a project named ',
  'sampleDeploy.cardDescMid': ', runs the public ',
  'sampleDeploy.cardDescEnd':
    ' image in production and gives you its live URL — usually within a minute. Delete it whenever you like.',
  'sampleDeploy.checkingAvailabilityAria': 'Checking deployment availability',
  'sampleDeploy.addWorkerFirst': 'Add a worker node first',
  'sampleDeploy.startingDeployment': 'Starting deployment…',
  'sampleDeploy.deploySampleApp': 'Deploy sample app',
  'sampleDeploy.createFailedCalloutTitle':
    'The sample project could not be created',
  'sampleDeploy.unknownErrorTryAgain': 'Unknown error. Try again.',
  'sampleDeploy.startErrorTitle': 'Could not start the deployment',
  'sampleDeploy.projectNotFoundTitle': 'Project “{{slug}}” was not found',
  'sampleDeploy.projectDeletedLead': 'It may have been deleted. ',
  'sampleDeploy.startNewFirstDeploy': 'Start a new first deploy',
  'sampleDeploy.starting': 'Starting…',
  'sampleDeploy.statusNotDeployed': 'Not deployed',
  'sampleDeploy.couldNotReadStatus': 'Could not read the deployment status',
  'sampleDeploy.noDeployStartedYet': 'No deployment has started yet',
  'sampleDeploy.readFailedBody':
    "Web.Casa could not read this project's latest deployment. Check again, or start the sample deployment.",
  'sampleDeploy.existsNothingDeployedBody':
    'The project exists but nothing has been deployed to it. Start the sample deployment to get a live URL.',
  'sampleDeploy.retryDeployment': 'Retry deployment',
  'sampleDeploy.deploySampleImage': 'Deploy the sample image',
  'sampleDeploy.statusDeploying': 'Deploying',
  'sampleDeploy.progressAria': 'Deployment progress',
  'sampleDeploy.stepProjectCreated': 'Project created',
  'sampleDeploy.stepPullingImage':
    'Pulling {{image}} and starting the container',
  'sampleDeploy.stepPullingDetail':
    'A fresh server downloads the image first; this usually takes under a minute.',
  'sampleDeploy.stepLiveUrl': 'Live at a public URL',
  'sampleDeploy.watchLogs': 'Watch the logs',
  'sampleDeploy.stepDoneSr': ' (done)',
  'sampleDeploy.stepInProgressSr': ' (in progress)',
  'sampleDeploy.stepPendingSr': ' (pending)',
  'sampleDeploy.statusStopped': 'Stopped',
  'sampleDeploy.statusCancelled': 'Cancelled',
  'sampleDeploy.statusFailed': 'Failed',
  'sampleDeploy.openDeploymentLogs': 'Open deployment logs',
  'sampleDeploy.nextDomainTitle': 'Add a custom domain',
  'sampleDeploy.nextDomainDesc':
    'Serve this app on your own hostname with automatic HTTPS.',
  'sampleDeploy.nextDatabaseTitle': 'Add a database',
  'sampleDeploy.nextDatabaseDesc':
    'Provision Postgres, Redis or MongoDB and attach it to a project.',
  'sampleDeploy.nextGitTitle': 'Connect Git',
  'sampleDeploy.nextGitDesc':
    'Deploy your own code on every push, with preview URLs.',
  'sampleDeploy.statusLive': 'Live',
  'sampleDeploy.firstAppLive': 'Your first app is live',
  'sampleDeploy.copyAppUrl': 'Copy app URL',
  'sampleDeploy.openApp': 'Open app',
  'sampleDeploy.noPublicUrlStart':
    'The deployment finished, but this environment has no public URL yet. ',
  'sampleDeploy.noPublicUrlLink': 'Add a domain',
  'sampleDeploy.noPublicUrlEnd': ' to reach it.',
  'sampleDeploy.checkedOffStart':
    '“Deploy your first app” is now checked off in ',
  'sampleDeploy.platformSetup': 'Platform setup',
  'sampleDeploy.nextStepsHeading': 'Next steps',
  'sampleDeploy.openProjectButton': 'Open the {{name}} project',
  'sampleDeploy.deployYourOwnApp': 'Deploy your own app',
  'sampleDeploy.loadingDeploymentAria': 'Loading deployment',
  'workerBanner.title': 'No worker node connected',
  'workerBanner.message':
    'Deployments need at least one worker node to run containers. Connect a worker node to deploy projects and services.',
  'workerBanner.bothPathsMessage':
    'This control plane runs no local workloads. Add an SSH server for agentless Docker and Compose app deploys, or add a worker node for managed databases and Git source builds.',
  'workerBanner.sshAppsTitle': 'Deploying via SSH servers',
  'workerBanner.sshAppsMessage':
    'Deploying apps via {{count}} SSH server(s). Managed databases and Git source builds require a worker node.',
  'workerBanner.databasesTitle': 'Worker node required for managed databases',
  'workerBanner.databasesMessage':
    'Managed databases require local Docker or a worker node. You can also add an SSH server for container and Compose app deploys.',
  'workerBanner.databasesWithSshMessage':
    'Your {{count}} SSH server(s) can run app deploys, while managed databases require local Docker or a worker node.',
  'workerBanner.askAdmin': 'Ask an administrator to add a worker node or SSH server.',
  'workerBanner.addWorkerNode': 'Add worker node',
  'workerBanner.addSshServer': 'Add SSH server',
  'workerBanner.manageSshServers': 'Manage SSH servers',
  'workerBanner.learnHow': 'Learn how',

  // Drop, ProjectDrop & components/drop/*
  'drop.stagePacking': 'Packing files locally',
  'drop.stageCreating': 'Creating service',
  'drop.stageDetecting': 'Detecting preset',
  'drop.stageSaving': 'Updating build configuration',
  'drop.stageUploadingFiles': 'Uploading files',
  'drop.stageUploadingSource': 'Uploading source',
  'drop.stageDeploying': 'Starting deployment',
  'drop.stageDone': 'Deployment started',
  'drop.stageDeployLabel': 'Deploy {{label}}',
  'drop.stageRetryDetection': 'Retry preset detection',
  'drop.stageSelectFiles': 'Select files',
  'drop.stageSelectSourceFiles': 'Select source files',
  'drop.pageTitle': 'Drop',
  'drop.projectDropTitle': 'Upload source · {{name}}',
  'drop.chooseDetectedPreset': 'Choose a detected preset',
  'drop.chooseDetectedApp': 'Choose a detected app',
  'drop.noServiceRecord': 'Web.Casa created no service record',
  'drop.noDeployEnv': 'The service has no deployment environment',
  'drop.theProject': 'the project',
  'drop.theEnvironment': 'the environment',
  'drop.groupJoinError':
    'The service could not be added to {{group}}, so nothing was deployed. {{message}}',
  'drop.sourceNoResult': 'Source deployment returned no result',
  'drop.addedToGroupToast': '{{service}} added to {{group}}',
  'drop.staticNoBundle': 'Static upload returned no bundle',
  'drop.incompleteRemoved': ' The incomplete service was removed.',
  'drop.cleanupFailed': ' Cleanup also failed: {{message}}',
  'drop.acceptedKicker': 'Drop accepted',
  'drop.onItsWayLive': '{{name}} is on its way live.',
  'drop.acceptedDescription':
    'Web.Casa accepted the bundle and started the deployment. The service page has the live build log and final status.',
  'drop.watchDeployment': 'Watch deployment',
  'drop.openUrl': 'Open URL',
  'drop.dropAnother': 'Drop another',
  'drop.uploadsNeedStorageTitle': 'File uploads need persistent storage',
  'drop.sourceUploadsNeedStorageTitle':
    'Source uploads need persistent storage',
  'drop.uploadsNeedStorageDesc':
    'This stateless control plane accepts prebuilt images from a registry. Push an image from CI or the Web.Casa CLI, then deploy it by image reference.',
  'drop.kickerRepoOptional': 'Repository optional',
  'drop.heroHeading': 'Drop files. Get a deployment.',
  'drop.heroDescription':
    'Ship a static site or application without Git or a CLI. Web.Casa detects the preset, creates a service, and starts the right build pipeline in one pass.',
  'drop.step01': '01 Select',
  'drop.step02': '02 Name',
  'drop.step03': '03 Deploy',
  'drop.clearSelectedAria': 'Clear selected files',
  'drop.cardKicker': 'Deployment card',
  'drop.configureDrop': 'Configure drop',
  'drop.configureUpload': 'Configure upload',
  'drop.serviceNameLabel': 'Service name',
  'drop.rootPageLabel': 'Root page',
  'drop.rootPagePlaceholder': 'Choose the landing page',
  'drop.rootPageHint':
    'Web.Casa adds a small index redirect; your selected file stays in place.',
  'drop.detectedAppsLabel': 'Detected apps',
  'drop.sourceLabel': 'Source',
  'drop.nothingDetected': 'Nothing detected',
  'drop.pendingDetection': 'Pending detection',
  'drop.gitConnectionLabel': 'Git connection',
  'drop.none': 'None',
  'drop.envVarsLabel': 'Environment variables',
  'drop.uploadLimitLabel': 'Upload limit',
  'drop.uploadLimitValue': '500 MB ZIP / 100 MB folder',
  'drop.chooseAnotherArchive': 'Choose another archive',
  'drop.chooseDifferentFiles': 'Choose different files',
  'drop.rollbackHint': 'Failed setup is rolled back automatically.',
  'drop.uploadNewSourceHeading': 'Upload new source',
  'drop.projectDropDescStart':
    'Drop a folder or ZIP to build and deploy a new version of ',
  'drop.projectDropDescEnd':
    '. Only the build directory and preset can change here — ports, resources and environment variables stay as configured.',
  'drop.buildDirectoryLabel': 'Build directory',
  'drop.presetLabel': 'Preset',
  'drop.zoneReadError': 'Those files could not be read',
  'drop.zoneHeading': 'Drag your app here',
  'drop.zoneDescription':
    'A source folder, one HTML file, or a .zip archive. Folders are packaged locally before upload.',
  'drop.chooseFolder': 'Choose folder',
  'drop.chooseFile': 'Choose file',
  'drop.filesReady': '{{count}} files ready',
  'drop.htmlPages.one': ' · {{count}} HTML page',
  'drop.htmlPages.other': ' · {{count}} HTML pages',
  'drop.archiveInputAria': 'Project archive or HTML',
  'drop.folderInputAria': 'Project folder',
  'drop.presetPackingTitle': 'Packaging source files',
  'drop.presetInspectingTitle': 'Inspecting source files',
  'drop.presetSlowDescription':
    'Still working — larger codebases can take a little longer. {{seconds}}s elapsed. You can cancel with the X.',
  'drop.presetPackingDesc': 'Creating a secure archive in your browser…',
  'drop.presetInspectingDesc':
    'Uploading the archive and reading framework manifests…',
  'drop.confidenceLabel': '{{confidence}} confidence',
  'drop.presetDetectionTitle': 'Preset detection',
  'drop.presetDetectionDesc':
    'Select a folder or archive and Web.Casa will identify the framework automatically.',
  'drop.dockerfileDetectedIn': 'Dockerfile detected in ',
  'drop.cdnDeliveryLabel': 'CDN delivery',
  'drop.projectDefault': 'Project default',
  'drop.cdnNewTabTitle': 'Opens in a new tab so your dropped files stay here',
  'drop.setupCdn': 'Set up a CDN',
  'drop.envVarsHint': 'Optional values available to the first deployment.',
  'drop.addVariable': 'Add variable',
  'drop.envKeyLabel': 'Key',
  'drop.envValueLabel': 'Value',
  'drop.envValuePlaceholder': 'Enter value',
  'drop.hideValueAria': 'Hide value',
  'drop.showValueAria': 'Show value',
  'drop.removeVariableAria': 'Remove {{name}}',
  'drop.variableFallbackName': 'variable {{index}}',
  'drop.secretLabel':
    'Secret — stored encrypted and never shown again, only replaceable',
  'drop.invalidArchiveDefaultReason':
    'The selected file is not a valid or supported ZIP archive.',
  'drop.invalidArchiveTitle': 'Invalid ZIP archive',
  'drop.invalidArchiveHelp':
    'Create a new ZIP from your project folder using your file manager’s Compress option or a ZIP tool, then choose the new archive here. Renaming another file to .zip does not create a ZIP archive.',
  'drop.technicalDetails': 'Technical details',
  'drop.leftOutReason.version_control': 'version control',
  'drop.leftOutReason.dependencies': 'dependencies, installed by the build',
  'drop.leftOutReason.environment_file': 'environment file, may hold secrets',
  'drop.leftOutReason.os_metadata': 'OS metadata',
  'drop.leftOutReason.private_key': 'private key or credentials',
  'drop.leftOutTitle.one': 'Left out of the upload ({{count}} file)',
  'drop.leftOutTitle.other': 'Left out of the upload ({{count}} files)',
  'drop.leftOutFilesSuffix': ' ({{count}} files)',
  'drop.leftOutMore.one': 'and {{count}} more file',
  'drop.leftOutMore.other': 'and {{count}} more files',
  'drop.leftOutEnvHint':
    'Add the variables your app needs under Environment variables. ',
  'drop.leftOutTemplatesKept': 'Templates such as .env.example are kept.',
  'drop.noProjectTitle':
    'Nothing in these files tells Web.Casa how to build them',
  'drop.noProjectDescStart': 'Add a ',
  'drop.noProjectDescEnd':
    ' at the root of your project to deploy any application, or add the manifest your language uses, then drop the files again.',
  'drop.recognisesLabel': 'Web.Casa recognises:',
  'drop.queueStartedTitle': 'Deployment to {{env}} started',
  'drop.queueRedeployingTitle.one': 'Redeploying {{count}} environment',
  'drop.queueRedeployingTitle.other': 'Redeploying {{count}} environments',
  'drop.queueStartedBody':
    '{{env}} still needs its redeploy. Your files are still selected, so deploy them to {{env}}, or clear them to upload something else.',
  'drop.queuePendingBody':
    'An upload deploys one environment, so this starts with {{env}}.',
  'drop.queueStillAfter': 'Still to redeploy after that: {{envs}}.',

  // ImportProject, GitSources, AddGitProvider & GitProviderFlow top-level selection
  'importProject.breadcrumb': 'Import repository',
  'importProject.pageTitle': 'Import {{name}}',
  'importProject.repositoryFallback': 'Repository',
  'importProject.createErrorTitle': 'Failed to create service',
  'importProject.serviceCreatedToast': 'Service created',
  'importProject.loadingRepository': 'Loading repository…',
  'importProject.configureService': 'Configure service',
  'importProject.invalidRepoId': 'Invalid repository id in URL.',
  'importProject.loadRepoError': 'Failed to load repository: {{message}}',
  'importProject.unknownError': 'unknown error',
  'importProject.loadingServiceConfig': 'Loading service configuration...',
  'gitSources.reauthorizeError':
    'Reauthorization could not be completed. The authorization was already used, is invalid, or the connection was removed. Start Reauthorize again from the connection.',
  'gitSources.removeErrorTitle': 'Failed to remove git provider',
  'gitSources.checkErrorTitle': 'Failed to check provider',
  'gitSources.cannotDeleteTitle': 'Cannot delete provider',
  'gitSources.removingToast': 'Removing Git provider...',
  'gitSources.removedToast': 'Git provider removed successfully',
  'gitSources.title': 'Git providers',
  'gitSources.description':
    'Manage your Git providers for repository access and deployments',
  'gitSources.addProvider': 'Add Git provider',
  'gitSources.errorTitle': 'Error',
  'gitSources.loadError':
    'Failed to load Git providers. Please try again later or contact support if the issue persists.',
  'gitSources.emptyTitle': 'No git providers found',
  'gitSources.emptyDescription':
    'Get started by setting up a Git provider like GitHub or GitLab',
  'gitSources.installGithubApp': 'Install GitHub App',
  'gitSources.removeProvider': 'Remove provider',
  'gitSources.inactiveBadge': 'Inactive',
  'gitSources.defaultBadge': 'Default',
  'gitSources.createdPrefix': ' · created ',
  'gitSources.deleteConsequences':
    'All of its connections and synced repositories are removed with it. Providers still used by deployed services cannot be removed.',
  'addGitProvider.breadcrumb': 'Add provider',
  'addGitProvider.title': 'Add Git provider',
  'addGitProvider.description':
    'Connect a Git provider to deploy and manage your services',
  'addGitProvider.successFeedback': 'Git provider added successfully!',
  'gitFlow.addedSuccessTitle': 'Provider Added Successfully!',
  'gitFlow.addedSuccessDesc':
    'You can now select repositories from this provider',
  'gitFlow.appReadyBadge': 'App ready',
  'gitFlow.githubDesc': 'Connect with GitHub.com',
  'gitFlow.featAutoDeploy': 'Automatic deployments',
  'gitFlow.featPrivateRepos': 'Private repositories',
  'gitFlow.featPrPreviews': 'Pull request previews',
  'gitFlow.featGithubActions': 'GitHub Actions',
  'gitFlow.selectGithub': 'Select GitHub',
  'gitFlow.gitlabDesc': 'Connect with GitLab.com or self-hosted GitLab',
  'gitFlow.featPat': 'Personal access tokens',
  'gitFlow.featMergeRequests': 'Merge requests',
  'gitFlow.featSelfHosted': 'Self-hosted support',
  'gitFlow.selectGitlab': 'Select GitLab',
  'gitFlow.giteaDesc': 'Connect with a self-hosted Gitea instance',
  'gitFlow.selectGitea': 'Select Gitea',
  'gitFlow.bitbucketDesc': 'Connect with Bitbucket Cloud',
  'gitFlow.featAppPasswords': 'Access tokens & app passwords',
  'gitFlow.featAutoWebhooks': 'Automatic webhooks',
  'gitFlow.selectBitbucket': 'Select Bitbucket',
  'gitFlow.otherTitle': 'Other Git providers',
  'gitFlow.otherDesc': 'Connect any Git repository via clone URL',
  'gitFlow.featPublicRepos': 'Public repositories',
  'gitFlow.featHttpsToken': 'Private via HTTPS token',
  'gitFlow.featAnyGitHost': 'Any Git host',
  'gitFlow.featManualWebhooks': 'Manual webhooks',
  'gitFlow.selectOther': 'Select other',
  'welcome.host.processorLabel': 'Processor',
  'welcome.host.coresOne': '{{count}} core',
  'welcome.host.coresOther': '{{count}} cores',
  'welcome.host.memoryLabel': 'Memory',
  'welcome.host.memoryValue': '{{total}}, {{available}} available',
  'welcome.host.memoryLowNote':
    'Web.Casa 2.0 uses a single-binary embedded Turso (SQLite) store; at least 1–2 GB of RAM is recommended to leave room for containers.',
  'welcome.host.diskLabel': 'Disk',
  'welcome.host.diskValue': '{{total}}, {{free}} free on {{mount}}',
  'welcome.host.diskUnknown': 'unknown',
  'welcome.host.diskUnknownNote':
    'The data directory’s disk could not be read.',
  'welcome.host.dockerLabel': 'Docker',
  'welcome.host.dockerVersionUnknown': 'version unknown',
  'welcome.host.dockerRunning': '{{version}}, running',
  'welcome.host.dockerNotReachable': 'not reachable',
  'welcome.host.dockerStartNote':
    'Start Docker, then check again. Apps run as containers.',
  'welcome.host.dockerNotRequired': 'Not required (control-plane mode)',
  'welcome.host.dockerControlPlaneNote':
    'Remote workloads run on SSH servers or worker nodes instead of this control plane.',
  'welcome.host.controlPlaneModeTitle': 'Running in pure control-plane mode',
  'welcome.host.controlPlaneModeNote':
    'Local Docker is not required. Next step: add an SSH server or worker node to deploy applications.',
  'welcome.host.addSshServerAction': 'Add SSH server',
  'welcome.host.portsLabel': 'Ports 80 and 443',
  'welcome.host.portsJoiner': ' and ',
  'welcome.host.portsInUse': '{{ports}} in use by another program',
  'welcome.host.portsInUseNote':
    'Direct HTTPS on ports 80 and 443 won’t work until those ports are freed, unless an upstream reverse proxy forwards traffic to Web.Casa.',
  'welcome.host.portsServedByTemps': 'served by Web.Casa',
  'welcome.host.portsFree': 'free on this box',
  'welcome.host.portsFreeNoTls': 'free, but TLS listener is disabled (HTTP only)',
  'welcome.host.tlsListenerDisabledTitle': 'HTTPS / TLS listener is not enabled',
  'welcome.host.tlsListenerDisabledNote':
    'Ports 80 and 443 are free, but Web.Casa is currently listening on HTTP only (--tls-address is not configured). Automatic HTTPS and HTTP-01 certificate validation are unavailable until you enable --tls-address or place a reverse proxy in front.',
  'welcome.host.tlsListenerDisabledWithBusyNote':
    'Ports {{ports}} are in use by another program, and Web.Casa is currently listening on HTTP only (--tls-address is not configured). Automatic HTTPS and HTTP-01 certificate validation are unavailable until you free those ports and configure --tls-address, or terminate TLS at an upstream proxy.',
  'welcome.host.portsRowTlsDisabledShort':
    'TLS listener disabled (--tls-address not configured).',
  'welcome.host.internetLabel': 'From the internet',
  'welcome.host.noPublicAddress': 'no public address found',
  'welcome.host.tailscaleLabel': 'Tailscale',
  'welcome.host.tailscaleRunningPrefix': 'running · {{ip}}{{suffix}}',
  'welcome.host.tailscaleNotRunning': 'not running',
  'welcome.host.swapLabel': 'Swap',
  'welcome.host.swapNone': 'none',
  'welcome.host.swapNoneNote':
    'Fine to start. Without swap, a memory spike stops a container instead of slowing it down.',
  'welcome.agents.waitingLogin': 'Waiting for your agent to log in…',
  'welcome.agents.pathCodingLabel': 'Coding agent',
  'welcome.agents.pathCodingDetail':
    'Claude Code, Codex, Copilot and more. Paste one prompt.',
  'welcome.agents.pathClaudeLabel': 'Claude app',
  'welcome.agents.pathClaudeDetail':
    'Install the Web.Casa extension. Works on localhost too.',
  'welcome.agents.pathOtherLabel': 'Another app',
  'welcome.agents.pathOtherDetail': 'Cursor, VS Code, Windsurf or Zed.',
  'welcome.agents.claudeAppName': 'the Claude app',
  'welcome.agents.yourAppName': 'your app',
  'welcome.agents.waitingOtherConnected':
    'Waiting for {{app}} to call Web.Casa. Another agent is already connected, so you can continue without it.',
  'welcome.agents.waitingAppCall': 'Waiting for {{app}} to call Web.Casa…',
  'welcome.reach.audiencePublicLabel': 'Anyone on the internet',
  'welcome.reach.audiencePublicDetail':
    'A website, an API, something you share.',
  'welcome.reach.audiencePrivateLabel': 'Only my devices',
  'welcome.reach.audiencePrivateDetail':
    'Over your private network: Tailscale, WireGuard, your LAN… The names set up here answer only there; apps keep their generated addresses.',
  'welcome.reach.tailscaleMissing':
    'Tailscale isn’t running on this box. Install it and sign in, then check again.',
  'welcome.reach.noPrivateNetwork':
    'This box is on no private network it can serve on. Join one (Tailscale, WireGuard, NetBird or your LAN), then check again.',
  'welcome.reach.notYetServed':
    'Not in this version of Web.Casa yet. Use your domain on your private network for now.',
  'welcome.reach.publicAddressFallback': 'this box’s public address',
  'welcome.reach.directNoteReachable':
    'Ports 80 and 443 answer from the internet.',
  'welcome.reach.directNoteUnreachable':
    'Ports 80 and 443 don’t answer from the internet. Forward them on your router{{lanSuffix}} first.',
  'welcome.reach.directNoteLanSuffix': ' to {{lanIp}}',
  'welcome.reach.directNoteUnchecked':
    'Not checked from outside: open http://{{ip}} from a phone off this network to see if it answers.',
  'welcome.reach.wayDirectLabel': 'Public direct HTTPS (ports 80 & 443)',
  'welcome.reach.wayDirectDetail':
    'Built-in Pingora proxy on {{ip}} with automatic Let’s Encrypt ACME / DNS-01 wildcard certificates.',
  'welcome.reach.modeLocalLabel':
    'Skip public domain for now (local / LAN access only)',
  'welcome.reach.modeLocalDetail':
    'Keep apps on localhost or your LAN for now. You can configure public domains and DNS-01 certificates anytime under Domains settings.',
  'welcome.reach.modeLocalLanNote':
    'Reachable on your local network at {{lanIp}}.',
  'welcome.reach.wayTailnetDomainLabel': 'My domain, on my private network',
  'welcome.reach.wayTailnetDomainDetail':
    'A wildcard record to this box’s {{label}} address, {{address}}. One certificate for all apps.',
  'welcome.reach.wayTailnetDomainDetailGeneric':
    'A wildcard record to this box’s private address.',
  'welcome.reach.wayTailnetNameLabel': 'The tailnet name, no domain',
  'welcome.reach.wayTailnetNameDetail': '{{name}}, through Tailscale Serve.',
  'welcome.reach.wayTailnetNameDetailGeneric':
    'The machine’s name on the tailnet, through Tailscale Serve.',
  'welcome.reach.wayTailnetNameNote':
    'One app per machine name. More apps need a Tailscale Service each.',
  'welcome.reach.wayTailnetMagicDnsNote':
    'MagicDNS didn’t answer for this box, so it has no tailnet name yet. Turn on MagicDNS in the tailnet’s DNS settings.',
  'welcome.reach.flatNote':
    'Cloudflare’s free certificate covers one level under {{zone}}, so apps will be at hello-{{sub}}.{{zone}}. Use {{zone}} itself for hello.{{zone}}.',
  'welcome.reach.namingWildcardLabel': 'All apps under one domain',
  'welcome.reach.namingWildcardDetailTemps':
    'Web.Casa adds one wildcard record. Every new app gets a name straight away.',
  'welcome.reach.namingWildcardDetailDirect':
    'You add one wildcard record, once. Every new app gets a name straight away.',
  'welcome.reach.namingPerAppLabel': 'A name for each app',
  'welcome.reach.namingPerAppDetailTemps':
    'You pick each app’s full name, on any domain the token covers. Web.Casa adds one record per app; nothing else in the zone changes.',
  'welcome.reach.namingPerAppDetailDirect':
    'You pick each app’s full name, on any domain, and add its record when you add the app. Nothing else on the domain changes.',
  'welcome.reach.domainFieldPerApp': 'Name for your first app',
  'welcome.reach.domainFieldCloudflare': 'Domain on Cloudflare',
  'welcome.reach.domainFieldGeneric': 'Domain',
  'welcome.reach.domainProblemEmpty':
    'Enter a domain you control, such as apps.example.com.',
  'welcome.reach.domainProblemBare':
    'Just the domain: no https://, path or wildcard.',
  'welcome.reach.domainProblemInvalid':
    'That is not a domain name. Use lowercase letters, numbers, dashes and dots, like apps.example.com.',
  'welcome.reach.domainProblemTooLong':
    'A domain name is at most 253 characters.',
  'welcome.reach.domainProblemLabelTooLong':
    "'{{label}}…' is longer than 63 characters, the most one part of a domain name can be.",
  'welcome.reach.nameProblemPerAppEmpty':
    'Enter the full name for your first app, such as hello.example.com.',
  'welcome.reach.nameProblemTunnelDepth':
    'Cloudflare’s free certificate covers one level under {{zone}}. Use {{first}}.{{zone}}, or {{first}}-{{middle}}.{{zone}}.',
  'welcome.reach.tokenProblemEmpty': 'Paste the token.',
  'welcome.reach.tokenProblemFormat':
    'Cloudflare API tokens are 40 characters: letters, numbers, - and _. Copy the whole token.',
  'welcome.reach.problemPickWay': 'Pick how traffic gets in.',
  'welcome.reach.problemNotAvailableOnBox': 'Not available on this box.',
  'welcome.reach.problemOptionUnavailable': '{{label}} isn’t available here.',
  'welcome.reach.whoLocalOnly': 'Only devices on this network{{lanSuffix}}',
  'welcome.reach.whoPrivateNet':
    'Devices in {{admit}} that can reach this box on port 443',
  'welcome.reach.whoTailnet':
    'Devices on your tailnet that its access rules let reach this box on port 443',
  'welcome.reach.generatedCaveatBase':
    'Every app still gets its generated addresses, one for each environment and one for each deployment, and a private name doesn’t replace them. {{where}}',
  'welcome.reach.generatedCaveatUnreachable':
    'This box doesn’t answer from the internet now, so nothing reaches them from there until it does.',
  'welcome.reach.generatedCaveatPublic':
    'They are public wherever this box answers from the internet.',
  'welcome.reach.planEachNewApp':
    'Each new app asks for its own name when you add it, and gets its own record.',
  'welcome.reach.planPublicIpFallback': 'this box’s public IP',
  'welcome.reach.planDirectYouPerApp':
    'Add the record below at your DNS provider, and one like it for each new app',
  'welcome.reach.planDirectYouWildcard':
    'Add the record below at your DNS provider',
  'welcome.reach.planDirectYouPorts':
    'Make sure ports 80 and 443 reach this box{{forward}}',
  'welcome.reach.planDirectYouForward':
    ' (forward them on your router to {{lanIp}})',
  'welcome.reach.planDirectTempsPerApp': 'Serve {{name}} on ports 80 and 443',
  'welcome.reach.planDirectTempsWildcard':
    'Serve every app under {{name}} on ports 80 and 443',
  'welcome.reach.planDirectTempsCert':
    'Issue automatic HTTPS certificates via Let’s Encrypt HTTP-01 or DNS-01 wildcard challenges',
  'welcome.reach.planDirectCaveatCt':
    'Each app’s name appears in public certificate logs.',
  'welcome.reach.planZonesPerApp': 'the zones your apps’ names are in',
  'welcome.reach.planCfTokenYou':
    'Create a Cloudflare API token limited to {{scope}}, with the permissions below',
  'welcome.reach.planTunnelYouPaste':
    'Paste it on the tunnel page, and pick the machines that run it',
  'welcome.reach.planTunnelTempsCreate':
    'Create a tunnel in your Cloudflare account and run its connector on this box',
  'welcome.reach.planTunnelTempsPointPerApp':
    'Point {{name}} at the tunnel, and each new app’s name as you add it',
  'welcome.reach.planTunnelTempsPointWildcard': 'Point {{name}} at the tunnel',
  'welcome.reach.planTunnelTempsHttps':
    'Serve HTTPS only; Cloudflare holds the certificate',
  'welcome.reach.planTunnelCaveatPerm':
    'The tunnel permission covers every tunnel in that Cloudflare account. If others live there, use a separate account for Web.Casa.',
  'welcome.reach.planTunnelCaveatTraffic':
    'Visitors’ traffic passes through Cloudflare.',
  'welcome.reach.planTunnelCaveatConsole':
    'This console is never put behind the tunnel; it stays on your network and tailnet.',
  'welcome.reach.planTailnetYouPaste': 'Paste it here',
  'welcome.reach.planTailnetTempsServe':
    'Serve the apps under {{name}} only to connections on {{label}} ({{address}}:443), never on a public address{{consented}}',
  'welcome.reach.planTailnetTempsConsented':
    ', as the private-ingress consent already given says',
  'welcome.reach.planTailnetTempsCertPerApp':
    'Get {{name}} a certificate by DNS challenge, and one for each new app',
  'welcome.reach.planTailnetTempsCertWildcard':
    'Get one certificate for {{name}} by DNS challenge, since the private address can’t be reached from the internet',
  'welcome.reach.planTailnetTempsRefuse':
    'Refuse any request from outside {{admit}}',
  'welcome.reach.planTailnetCaveatAddPerApp':
    'To reach an app on this network, add its private name on the app’s Domains page.',
  'welcome.reach.planTailnetCaveatAddWildcard':
    'To reach an app on this network, add its name under {{name}} on the app’s Domains page.',
  'welcome.reach.planTailnetCaveatRecordOne':
    'The record is public but points at a private address: only devices on that network can connect.',
  'welcome.reach.planTailnetCaveatRecordMany':
    'The records are public but point at a private address: only devices on that network can connect.',
  'welcome.reach.planTailnetNameYou':
    'Turn on HTTPS certificates in your tailnet’s DNS settings (it needs MagicDNS)',
  'welcome.reach.planTailnetNameTemps':
    'Serve the app at {{example}} through Tailscale Serve',
  'welcome.reach.planTailnetNameCaveatOne':
    'One app per machine name. Each further app needs a Tailscale Service: a tagged machine and an OAuth client.',
  'welcome.reach.planTailnetNameCaveatCt':
    'The machine’s name appears in public certificate logs.',
} as const
