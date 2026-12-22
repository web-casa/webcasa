// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enDeployments = {
  // Status labels (lowercase in en to match existing status badge / capitalize styling)
  'deployments.status.completed': 'completed',
  'deployments.status.failed': 'failed',
  'deployments.status.pending': 'pending',
  'deployments.status.running': 'running',
  'deployments.status.cancelled': 'cancelled',
  'deployments.status.paused': 'paused',
  'deployments.status.stopped': 'stopped',
  'deployments.status.superseded': 'superseded',
  'deployments.status.building': 'building',

  // Common deployment badges & actions
  'deployments.currentBadge': 'Current',
  'deployments.openMenuSr': 'Open menu',
  'deployments.redeployAction': 'Redeploy',
  'deployments.rollbackToThis': 'Rollback to this',
  'deployments.promoteTo': 'Promote to...',

  // LastDeployment & RecentDeployments
  'deployments.latestPreviewAlt': '{{project}} latest deployment preview',
  'deployments.latestHeading': 'Latest deployment',
  'deployments.byAuthor': ' by {{author}}',
  'deployments.manualDeployment': 'Manual deployment',
  'deployments.cannotOpenYet': 'Nobody can open it yet: {{reason}}',
  'deployments.nothingToOpenYet': 'Nothing to open yet: {{reason}}',
  'deployments.openSite': 'Open site',
  'deployments.details': 'Details',
  'deployments.screenshotsOff': 'Screenshot previews are off',
  'deployments.enableInSettings': 'Enable in settings',
  'deployments.generatingPreview': 'Generating preview…',
  'deployments.previewAfterDeploy': 'Preview available after deployment',
  'deployments.openLatestAria': 'Open latest deployment',
  'deployments.copyUrl': 'Copy URL',
  'deployments.recentTitle': 'Recent deployments',
  'deployments.recentDescription':
    'The latest releases across every environment.',
  'deployments.viewAll': 'View all',
  'deployments.loadingRecentAria': 'Loading recent deployments',

  // ProjectDeployments
  'deployments.title': 'Deployments',
  'deployments.description':
    'Every build and rollout of this service, newest first.',
  'deployments.listAria': 'Deployments',
  'deployments.triggeredOp': 'Deployment triggered',
  'deployments.redeployImageError': 'Failed to redeploy image',
  'deployments.redeployStaticError': 'Failed to redeploy static files',
  'deployments.cancelError': 'Failed to cancel deployment',
  'deployments.cancelSuccess': 'Deployment cancelled successfully',
  'deployments.rollbackError': 'Failed to rollback deployment',
  'deployments.selectedUnavailable':
    'The selected deployment is no longer available',
  'deployments.storedBundleUnavailable':
    'The stored static bundle is no longer available',
  'deployments.uploadArchiveAgainError':
    'Upload the source archive again to redeploy it',
  'deployments.manualNoReusableSource':
    'This manual deployment has no reusable source artifact',
  'deployments.rollingBackToast': 'Rolling back deployment...',
  'deployments.rollbackInitiated': 'Deployment rollback initiated',
  'deployments.promoteError': 'Failed to promote deployment',
  'deployments.promotingToast': 'Promoting deployment...',
  'deployments.promotionStarted': 'Deployment promotion started',
  'deployments.deployStaticError': 'Failed to deploy static files',
  'deployments.imageDeployStarted': 'Image deployment started',
  'deployments.uploadStaticError': 'Failed to upload static files',
  'deployments.uploadHttpError': 'Upload failed (HTTP {{status}})',
  'deployments.staticDeployStarted': 'Static deployment started',
  'deployments.deployImageTitle': 'Deploy image',
  'deployments.deployImageDescription':
    'Pull a prebuilt Docker image from a registry and deploy it to an environment.',
  'deployments.imageRefLabel': 'Image reference',
  'deployments.environmentLabel': 'Environment',
  'deployments.selectEnvironmentPlaceholder': 'Select environment...',
  'deployments.deploying': 'Deploying...',
  'deployments.deployStaticTitle': 'Deploy static files',
  'deployments.deployStaticDescription':
    'Upload a .zip or .tar.gz of your built static site and deploy it to an environment.',
  'deployments.bundleLabel': 'Bundle',
  'deployments.uploadAndDeploy': 'Upload & deploy',
  'deployments.loadErrorTitle': 'Failed to load deployments',
  'deployments.externalTitle': 'Runs outside Web.Casa',
  'deployments.externalDescription':
    'This app is hosted elsewhere, so Web.Casa does not deploy it. Its analytics, errors and traces arrive through an ingest key.',
  'deployments.setupAnalytics': 'Set up analytics',
  'deployments.letHostIt': 'Let Web.Casa host it',
  'deployments.emptyAllTitle': 'No deployments',
  'deployments.emptyEnvTitle': 'No deployments to this environment',
  'deployments.emptyAllDescription':
    'Get started by creating your first deployment',
  'deployments.emptyEnvDescription':
    'Pick "All environments" above to see deployments to the others.',
  'deployments.uploadNewSource': 'Upload new source',
  'deployments.newDeployment': 'New deployment',
  'deployments.showingRange': 'Showing {{start}}–{{end}} of {{total}}',
  'deployments.previous': 'Previous',
  'deployments.next': 'Next',
  'deployments.promoteTitle': 'Promote deployment',
  'deployments.promoteDescription':
    'Deploy the same image to another environment. This is useful for promoting a validated deployment to production.',
  'deployments.targetEnvironmentLabel': 'Target environment',
  'deployments.protectedSuffix': ' (protected)',
  'deployments.promoting': 'Promoting...',
  'deployments.promoteButton': 'Promote',

  // DeploymentDetails
  'deploymentDetails.statBuildTime': 'Build time',
  'deploymentDetails.statDeployTime': 'Deploy time',
  'deploymentDetails.statTotal': 'Total',
  'deploymentDetails.manualDeployBadge': 'Manual deploy',
  'deploymentDetails.liveStatus': 'Live',
  'deploymentDetails.visit': 'Visit',
  'deploymentDetails.moreActionsTitle': 'More actions',
  'deploymentDetails.cancelDeployment': 'Cancel deployment',
  'deploymentDetails.pauseDeployment': 'Pause deployment',
  'deploymentDetails.resumeDeployment': 'Resume deployment',
  'deploymentDetails.deploymentCancelled': 'Deployment cancelled',
  'deploymentDetails.deploymentFailedTitle': 'Deployment failed: {{title}}',
  'deploymentDetails.deploymentFailed': 'Deployment failed',
  'deploymentDetails.failedStep': 'Failed step: {{step}}',
  'deploymentDetails.imagePrefix': 'Image: ',
  'deploymentDetails.editImageAndRedeploy': 'Edit image and redeploy',
  'deploymentDetails.errorHeading': 'Error',
  'deploymentDetails.collapseError': 'Collapse error',
  'deploymentDetails.showFullError': 'Show full error',
  'deploymentDetails.reportSendError': 'Failed to send failure report',
  'deploymentDetails.reportSentSuccess':
    'Failure report sent — thank you for helping us fix this',
  'deploymentDetails.reportCopiedToast':
    'Redacted log copied — paste it into the issue body',
  'deploymentDetails.reportCardTitle': 'Help us fix this in the next release',
  'deploymentDetails.reportCardDescription':
    'Send a redacted copy of the failure trace to the Web.Casa team, or open a GitHub issue.',
  'deploymentDetails.sendReportButton': 'Send failure report',
  'deploymentDetails.reportingDisabledTooltip':
    'Outbound failure reporting is disabled on this instance.',
  'deploymentDetails.reportDialogDescription':
    'This is a redacted copy of the build trace for the failed stage. Review and edit it before sending — nothing is sent until you press Send.',
  'deploymentDetails.reportTextareaAria': 'Failure report',
  'deploymentDetails.sending': 'Sending...',
  'deploymentDetails.send': 'Send',
  'deploymentDetails.openGithubIssue': 'Open a GitHub issue instead',
  'deploymentDetails.urlPrimaryService': 'Primary · {{service}}',
  'deploymentDetails.urlPrimary': 'Primary',
  'deploymentDetails.urlPreview': 'Preview',
  'deploymentDetails.screenshotAlt': '{{project}} deployment {{id}}',
  'deploymentDetails.generatingScreenshot': 'Generating preview screenshot…',
  'deploymentDetails.deploymentInProgress': 'Deployment in progress…',
  'deploymentDetails.urlPickerAria':
    'Deployment URL: {{display}}. {{count}} URLs available',
  'deploymentDetails.urlCount': '{{count}} URLs',
  'deploymentDetails.openUrlAria': 'Open {{display}}',
  'deploymentDetails.screenshotOf': 'Screenshot of {{url}}',
  'deploymentDetails.createError': 'Failed to create deployment',
  'deploymentDetails.redeployStarted': 'Redeploy started',
  'deploymentDetails.pauseError': 'Failed to pause deployment',
  'deploymentDetails.pauseSuccess': 'Deployment paused successfully',
  'deploymentDetails.resumeError': 'Failed to resume deployment',
  'deploymentDetails.resumeSuccess': 'Deployment resumed successfully',
  'deploymentDetails.unavailableError':
    'This deployment is no longer available',
  'deploymentDetails.noImageForDeployment':
    'No image reference found for this deployment',
  'deploymentDetails.breadcrumbDeployment': 'Deployment {{id}}',
  'deploymentDetails.pageTitle': '{{slug}} - Deployment {{id}}',
  'deploymentDetails.backToDeployments': 'Back to deployments',
  'deploymentDetails.loadErrorTitle': 'Failed to load deployment details',
  'deploymentDetails.cpuMemorySuffix': 'MB memory',
  'deploymentDetails.replica.one': '{{count}} replica',
  'deploymentDetails.replica.other': '{{count}} replicas',
  'deploymentDetails.cannotRedeploySource':
    'The source of this deployment can no longer be redeployed',
  'deploymentDetails.rollbackNoticePrefix': 'This is a rollback deployment',
  'deploymentDetails.rollbackNoticeRestoring': ' restoring ',
  'deploymentDetails.rollbackDeploymentLink': 'deployment #{{id}}',
  'deploymentDetails.buildConfigHeading': 'Build configuration',
  'deploymentDetails.fieldBuilder': 'Builder',
  'deploymentDetails.fieldSourceType': 'Source type',
  'deploymentDetails.fieldDockerfile': 'Dockerfile',
  'deploymentDetails.fieldHealthCheckPath': 'Health check path',
  'deploymentDetails.fieldStaticBundle': 'Static bundle',
  'deploymentDetails.fieldImage': 'Image',
  'deploymentDetails.imageLoadedLocally':
    'Image was loaded locally and not pulled from a registry.',

  // DeploymentStages & JobLogStatus & DeploymentContainerLogs
  'jobLog.truncationNote':
    'Showing the most recent lines, from line {{firstLine}}. Up to {{maxLines}} lines are kept in the browser.',
  'jobLog.missingLinesNote':
    '{{count}} lines are missing between the displayed sections. Live output exceeded the fallback polling window. These lines are not included in the displayed log.',
  'jobLog.loadingAria': 'Loading logs',
  'jobLog.connecting': 'Connecting to the live log stream…',
  'jobLog.waitingOutput': 'Connected. Waiting for log output…',
  'jobLog.pollingOutput':
    'No log output yet. Checking again every few seconds…',
  'jobLog.notStarted':
    "This stage hasn't started yet. Its logs will appear here once it runs.",
  'jobLog.noOutputStatus':
    'This stage was {{status}} before it wrote any log output.',
  'jobLog.noOutputFinished':
    'This stage finished without writing any log output.',
  'jobLog.gone': 'The logs for this stage are no longer available.',
  'jobLog.error': "Couldn't load the logs for this stage.",
  'jobLog.noticePolling':
    'Live stream unavailable. Refreshing logs every few seconds while Web.Casa reconnects.',
  'jobLog.noticePartial':
    'The complete log for this stage is no longer available. Showing only the lines received while it ran.',
  'jobLog.noticeRefreshFailed':
    "Couldn't refresh the logs. Showing the lines already received.",
  'stages.searchPlaceholder': 'Search logs',
  'stages.filterInfo': 'Info',
  'stages.filterSuccess': 'Success',
  'stages.filterWarning': 'Warning',
  'stages.filterError': 'Error',
  'stages.copyLogsAria': 'Copy logs',
  'stages.copyButton': 'Copy',
  'stages.noMatchingLogs': 'No logs match the current filters',
  'stages.detailsModalTitle': 'Stage details',
  'stages.detailsModalDescription': 'Execution details for ',
  'stages.loadError': 'Error loading deployment stages: {{message}}',
  'stages.statusFailed': 'Failed',
  'stages.statusInProgress': 'In progress',
  'stages.statusPending': 'Pending',
  'stages.statusCancelled': 'Cancelled',
  'stages.debugWithAiTitle': 'Debug this failure with AI',
  'stages.debugWithAi': 'Debug with AI',
  'stages.debugContextTitle': 'Debug deployment #{{id}}',
  'stages.debugContextDescription':
    "AI reads this deployment's failed stages and build logs to explain what went wrong. Ask follow-up questions to dig deeper.",
  'stages.debugStartPrompt':
    'Diagnose this deployment failure and suggest concrete fixes.',
  'stages.viewDetailsTitle': 'View stage details',
  'stages.hideLogsAria': 'Hide logs for {{name}}',
  'stages.showLogsAria': 'Show logs for {{name}}',
  'containerLogs.heading': 'Captured container logs',
  'containerLogs.description':
    "Logs captured from this deployment's containers before they were torn down. Available even after the containers no longer exist.",
  'containerLogs.truncatedBadge': 'truncated',
  'containerLogs.download': 'Download',
  'containerLogs.empty': '(empty)',

  // RedeploymentModal
  'redeploy.commitScrollAria': 'Commit message, scrollable',
  'redeploy.startErrorFallback': 'Could not start the deployment.',
  'redeploy.runningFallbackSaved':
    "so this is the service's last deployed image. Check it before deploying.",
  'redeploy.runningFallbackEnter': 'so enter the image to deploy.',
  'redeploy.noEnvDeploy': 'No environment specified for deployment',
  'redeploy.enterImageRef': 'Enter an image reference',
  'redeploy.noEnvRedeploy': 'No environment specified for redeployment',
  'redeploy.noRecordedCommit':
    'This deployment has no recorded commit to redeploy. Start a new deployment instead.',
  'redeploy.invalidCommitLength':
    'Enter a commit hash containing 7 to 40 hexadecimal characters',
  'redeploy.waitCommitVerify':
    'Wait for the commit to be verified before deploying',
  'redeploy.enterTagName': 'Enter a tag name',
  'redeploy.waitTagVerify': 'Wait for the tag to be verified before deploying',
  'redeploy.invalidEnvSelected': 'Invalid environment selected',
  'redeploy.titleRedeploy': 'Redeploy',
  'redeploy.titleNew': 'Deploy Service',
  'redeploy.connectRepository': 'Connect repository',
  'redeploy.imageRedeployDesc':
    'Re-pull and run an image. Defaults to the one currently deployed — change it to deploy a different image or tag.',
  'redeploy.imageNewDesc': 'Pull and deploy a prebuilt image.',
  'redeploy.runningImageLoadError':
    'Could not load the image this environment runs now, {{fallback}}',
  'redeploy.runningImageMissing':
    'What this environment runs now records no image, {{fallback}}',
  'redeploy.environmentColon': 'Environment:',
  'redeploy.loadingEllipsis': 'Loading...',
  'redeploy.redeploying': 'Redeploying...',
  'redeploy.staticRedeployDesc':
    'Redeploy the stored static bundle to the same environment.',
  'redeploy.sourceColon': 'Source:',
  'redeploy.staticBundleValue': 'Static bundle',
  'redeploy.staticBundleMissingAlert':
    'The stored static bundle is unavailable. Upload the files again to create a new deployment.',
  'redeploy.uploadedUnsupported':
    'Uploaded source archives cannot be redeployed without uploading the source again.',
  'redeploy.manualUnsupported':
    'This manual deployment has no reusable source artifact. Start a new deployment instead.',
  'redeploy.startNewDeployment': 'Start new deployment',
  'redeploy.redeployConfigIntro':
    'This will redeploy using the following configuration:',
  'redeploy.deployFromColon': 'Deploy from:',
  'redeploy.typeColon': 'Type:',
  'redeploy.commitColon': 'Commit:',
  'redeploy.deployFromLabel': 'Deploy from',
  'redeploy.tabBranch': 'Branch',
  'redeploy.tabCommit': 'Commit',
  'redeploy.tabTag': 'Tag',
  'redeploy.branchNotFound':
    'The branch “{{branch}}” for this environment was not found in the repository. You can continue with the current branch name, or switch to deploy by commit hash.',
  'redeploy.checkAgain': 'Check again',
  'redeploy.branchUnverified':
    'The branch “{{branch}}” could not be verified: this repository returns more branches than the {{count}} the list above holds, and the branch lookup did not answer. Deploying this branch still works if it exists.',
  'redeploy.enterBranchPlaceholder': 'Enter branch name manually',
  'redeploy.checkingBranch': 'Checking “{{branch}}” with the Git provider…',
  'redeploy.loadingHeadCommit': 'Loading the branch head commit…',
  'redeploy.commitLoadError':
    'Commit details could not be loaded. Check the Git provider connection and try again.',
  'redeploy.headCommitNotFoundPrefix':
    'The head commit for “{{branch}}” was not found in ',
  'redeploy.headCommitNotFoundSuffix': '. Refresh the branches and try again.',
  'redeploy.commitToDeploy': 'Commit to deploy',
  'redeploy.enterCommitPlaceholder': 'Enter commit hash',
  'redeploy.commitFormatHint': 'Use 7 to 40 hexadecimal characters.',
  'redeploy.checkingCommit': 'Checking commit with the Git provider…',
  'redeploy.commitNotFoundPrefix': 'This commit was not found in ',
  'redeploy.commitFound': 'Commit found',
  'redeploy.enterTagPlaceholder': 'Enter tag name',
  'redeploy.tagEmptyHint': 'Enter a non-empty tag name.',
  'redeploy.checkingTag': 'Checking tag with the Git provider…',
  'redeploy.tagLoadError':
    'Tag details could not be loaded. Check the Git provider connection and try again.',
  'redeploy.tagNotFoundPrefix': 'Tag “{{tag}}” was not found in ',
  'redeploy.tagNotFoundSuffix': '. Tag names are case-sensitive.',
  'redeploy.tagCommitNotFound':
    'Tag “{{tag}}” exists, but its commit could not be found.',
  'redeploy.tagFound': 'Tag found',
} as const
