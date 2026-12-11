// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enProjectGroupsRepo = {
  // ConnectGroupRepository page
  'groupRepo.page.titleConnect': 'Connect a repository',
  'groupRepo.page.titleChange': 'Change repository',
  'groupRepo.page.backTo': 'Back to {{name}}',
  'groupRepo.page.backToProject': 'Back to project',
  'groupRepo.page.notFoundTitle': 'Project not found',
  'groupRepo.page.loadErrorTitle': 'This project could not be loaded',
  'groupRepo.page.notFoundDesc':
    'There is no project “{{slug}}”, or none of its services are visible to you.',
  'groupRepo.page.loadErrorFallback': 'Check your connection and try again.',
  'groupRepo.page.backToProjects': 'Back to projects',
  'groupRepo.page.descriptionPrefix':
    'Connect the repository once, then add each app in it (say',
  'groupRepo.page.descriptionAnd': 'and',
  'groupRepo.page.descriptionSuffix':
    ") as a service. Services follow {{projectName}}'s branch and each keeps its own directory.",

  // Group repository toasts & error fallbacks
  'groupRepo.toast.saveFailedTitle': 'Failed to save repository',
  'groupRepo.toast.reapplyFailedTitle': 'Could not apply the repository again',
  'groupRepo.toast.updateServiceFailedTitle': 'Could not update the service',
  'groupRepo.toast.disconnectFailedTitle':
    'Could not disconnect the repository',
  'groupRepo.toast.stopFollowingFailedTitle':
    'Could not stop following the project',
  'groupRepo.toast.partialUpdateWarning':
    'Saved, but {{services}} could not be updated',
  'groupRepo.toast.connected':
    '{{projectName}} now deploys from {{repo}}@{{branch}}',
  'groupRepo.toast.reappliedAll':
    'Every service now follows {{repo}}@{{branch}}',
  'groupRepo.toast.serviceNowFollows':
    '{{serviceName}} now follows {{repo}}@{{branch}}',
  'groupRepo.toast.serviceStoppedFollowing':
    "{{serviceName}} keeps its settings and no longer follows the project's repository",
  'groupRepo.toast.disconnected':
    '{{projectName}} no longer has a repository; its services keep theirs',
  'groupRepo.toast.serviceNowManagesOwn':
    '{{serviceName}} now manages its own repository and branch',
  'groupRepo.error.saveFailed': 'The repository could not be saved.',
  'groupRepo.error.publicRepoLookupFailed':
    'This repository could not be found, or it is not public.',

  // ConnectRepositoryPanel
  'groupRepo.validation.publicUrlFormat':
    'Enter a repository URL like https://github.com/owner/repo',
  'groupRepo.validation.publicUrlUnsupported':
    'Only public repositories on github.com and gitlab.com (without subgroups) can be used without a connection. Connect other repositories through a git provider.',
  'groupRepo.connect.saveRepository': 'Save repository',
  'groupRepo.connect.tabConnection': 'Git connection',
  'groupRepo.connect.tabPublic': 'Public repository',
  'groupRepo.connect.gitConnectionsResource': 'Git connections',
  'groupRepo.connect.followersSingle':
    "{{name}} follows this project's repository and will be pointed at the new one. Their directories stay as they are; nothing is redeployed until the next deploy.",
  'groupRepo.connect.followersMultiple':
    "{{services}} follow this project's repository and will be pointed at the new one. Their directories stay as they are; nothing is redeployed until the next deploy.",
  'groupRepo.connect.syncFailuresTitle':
    'These services still use their previous repository or branch:',
  'groupRepo.connect.syncFailuresHint':
    'Fix the cause and save again to retry them.',
  'groupRepo.connect.loadingRepositoriesAria': 'Loading repositories',
  'groupRepo.connect.noConnectionsTitle': 'No git provider is connected yet',
  'groupRepo.connect.noConnectionsDescBefore':
    'Connect GitHub, GitLab, Gitea or Bitbucket to pick a private repository (say',
  'groupRepo.connect.noConnectionsDescAfter':
    ') and deploy on every push. For a public repository you can skip this.',
  'groupRepo.connect.connectProviderAction': 'Connect a git provider',
  'groupRepo.connect.usePublicAction': 'Use a public repository',
  'groupRepo.connect.publicUrlLabel': 'Repository URL',
  'groupRepo.connect.publicUrlDescription':
    'A public repository on GitHub or GitLab; no git connection needed.',
  'groupRepo.connect.lookingUpRepo': 'Looking up the repository…',
  'groupRepo.connect.publicWebhookNoteBefore':
    'Web.Casa can read a public repository but cannot receive its pushes, so its services deploy when you deploy them, not on every push. To deploy on push, connect it through a',
  'groupRepo.connect.publicWebhookNoteLink': 'git provider',
  'groupRepo.connect.publicWebhookNoteAfter': 'instead.',
  'groupRepo.connect.summaryRepository': 'Repository',
  'groupRepo.connect.privateBadge': 'Private',
  'groupRepo.connect.emptyPublicHint': 'Enter a public repository URL below',
  'groupRepo.connect.emptyConnectionHint':
    'Choose a repository from the list below',
  'groupRepo.connect.branchLabel': 'Branch',
  'groupRepo.connect.branchDescription':
    "Pushes to this branch deploy the project's services.",

  // GroupRepositoryPanel
  'groupRepo.panel.emptyTitle': 'Deploy several services from one repository',
  'groupRepo.panel.emptyDescPrefix':
    'Using a monorepo? Connect it once, then add each app in it (for example',
  'groupRepo.panel.emptyDescAnd': 'and',
  'groupRepo.panel.emptyDescSuffix':
    ") as a service. Services follow the project's branch, so changing it here changes it for all of them.",
  'groupRepo.panel.connectAction': 'Connect repository',
  'groupRepo.panel.publicBadge': 'Public',
  'groupRepo.panel.noFollowers': 'No service follows this repository yet.',
  'groupRepo.panel.followersPublic':
    '{{followers}} of {{total}} services deploy from it. Deploy them from each service; pushes to a public repository do not trigger deploys.',
  'groupRepo.panel.followersConnected':
    '{{followers}} of {{total}} services deploy from it. Pushes to {{branch}} deploy them.',
  'groupRepo.panel.addServicesAction': 'Add services from repository',
  'groupRepo.panel.actionsAria': 'Repository actions',
  'groupRepo.panel.changeRepoAction': 'Change repository or branch…',
  'groupRepo.panel.disconnectRepoAction': 'Disconnect repository…',
  'groupRepo.panel.connectionMissing':
    'The git connection for {{repo}} was removed, so its services cannot be updated from here. Connect the repository again.',
  'groupRepo.panel.connectAgainAction': 'Connect again',
  'groupRepo.panel.driftedSingle':
    '{{names}} is not on {{repo}}@{{branch}}. A change could not be applied, or their git settings were edited directly.',
  'groupRepo.panel.driftedMultiple':
    '{{names}} are not on {{repo}}@{{branch}}. A change could not be applied, or their git settings were edited directly.',
  'groupRepo.panel.applying': 'Applying…',
  'groupRepo.panel.applyAgain': 'Apply again',
  'groupRepo.panel.noServicesPrefix': 'No services yet.',
  'groupRepo.panel.noServicesLink': 'Add the apps in {{repo}}',
  'groupRepo.panel.noServicesSuffix': 'as services.',
  'groupRepo.panel.repositoryRoot': '(repository root)',
  'groupRepo.panel.notDeployedFromGit': 'Not deployed from Git',
  'groupRepo.panel.memberNotOnBranch': 'Not on {{branch}}',
  'groupRepo.panel.memberFollowsBranch': 'Follows {{branch}}',
  'groupRepo.panel.stopFollowingAction': 'Stop following',
  'groupRepo.panel.memberCustomBranch': 'On {{branch}}, set on the service',
  'groupRepo.panel.followProjectAction': 'Follow project',
  'groupRepo.panel.memberOwnRepo': 'Its own repository',

  // DisconnectRepositoryDialog
  'groupRepo.disconnect.verb': 'Disconnect',
  'groupRepo.disconnect.resourceType': 'repository',
  'groupRepo.disconnect.fallbackRepoName': 'the repository',
  'groupRepo.disconnect.consequences':
    'Services keep deploying from their current repository, branch and directory; they just stop following the project, so changing the branch here no longer changes theirs. Nothing is redeployed.',

  // FollowedRepositoryNotice
  'groupRepo.followedNotice.prefix': 'Repository and branch come from project',
  'groupRepo.followedNotice.suffix':
    '. Change them there; this service keeps its own directory and build settings.',
  'groupRepo.followedNotice.driftedHint':
    'Right now it does not match the project; apply the repository again from the project.',
  'groupRepo.followedNotice.openProjectAction': 'Open project',

  // ImportServicesDialog & import helpers
  'groupImport.validation.nameRequired': 'Give the service a name.',
  'groupImport.rowError.stepFailed': '{{label}} failed',
  'groupImport.rowError.interrupted':
    'The server restarted before this finished. Retry to continue.',
  'groupImport.rowError.notAddedYet': 'Not added yet: {{reason}}',
  'groupImport.rowError.earlierStepFailed': 'an earlier step failed',
  'groupImport.rowError.notAddedRetry': 'Not added yet. Retry to continue.',
  'groupImport.toast.runningInBackground':
    "The import keeps running. Its progress is shown on {{projectName}}'s overview.",
  'groupImport.toast.addedServices': 'Added {{services}} to {{projectName}}',
  'groupImport.error.timedOut':
    'Import #{{id}} is taking longer than expected and keeps running on the server. Close this dialog; its progress is shown on the project overview.',
  'groupImport.error.interrupted':
    'The server restarted before the import finished. Retry to continue where it stopped.',
  'groupImport.error.stopped':
    'The import stopped: {{reason}}. Retrying continues where it stopped; services already added are kept.',
  'groupImport.error.stepFailedFallback': 'a step failed',
  'groupImport.error.pollLostTrack':
    'Lost track of #{{id}}: its progress could not be loaded. It may still be running on the server.',
  'groupImport.error.retryFailed': 'Import #{{id}} could not be retried.',
  'groupImport.error.startFailed': 'The import could not be started.',
  'groupImport.error.loadRepoFailed':
    "The project's repository could not be loaded.",
  'groupImport.error.scanFailed': 'The repository could not be scanned.',
  'groupImport.scanning.loadingRepo': "Loading the project's repository…",
  'groupImport.scanning.scanningRepo': 'Scanning {{repo}}@{{branch}} for apps…',
  'groupImport.empty.noRepo':
    'This project has no repository yet. Connect one first.',
  'groupImport.empty.notScannable':
    "{{repo}} is not in its git connection's repository list yet, so it cannot be scanned. Sync the connection under Git providers, then try again.",
  'groupImport.empty.noApps':
    'No apps were detected in {{repo}}@{{branch}}. Apps are recognised by their framework files or a Dockerfile.',
  'groupImport.list.appsFound.one': '{{count}} app found',
  'groupImport.list.appsFound.other': '{{count}} apps found',
  'groupImport.list.summary': '{{found}} · {{count}} selected',
  'groupImport.list.summaryNone':
    '{{found}} · 0 selected — check the ones to deploy',
  'groupImport.list.clear': 'Clear',
  'groupImport.list.selectAll': 'Select all',
  'groupImport.list.addDirAria': 'Add {{dir}}',
  'groupImport.list.nestedTag': 'inside another app',
  'groupImport.list.alreadyDeployedTag': 'already deployed as {{name}}',
  'groupImport.list.serviceNameAria': 'Service name for {{dir}}',
  'groupImport.rowStatus.added': 'Added',
  'groupImport.rowStatus.adding': 'Adding…',
  'groupImport.dialog.title': 'Add services from the repository',
  'groupImport.dialog.descriptionPrefix': 'Apps found in',
  'groupImport.dialog.descriptionSuffix':
    ". Each becomes a service of {{projectName}} that builds from its directory and follows the project's branch.",
  'groupImport.dialog.publicNote':
    'The repository is public and read without a connection, so they deploy when you deploy them, not on push.',
  'groupImport.dialog.descriptionNoRepo':
    'Each app in the repository becomes a service of this project.',
  'groupImport.dialog.scanAgain': 'Scan again',
  'groupImport.dialog.keepInBackground': 'Keep running in background',
  'groupImport.dialog.addServicesAction': 'Add {{services}}',

  // UnfinishedImportsNotice
  'groupImport.unfinished.retryFailed': 'Could not retry it',
  'groupImport.unfinished.checkFailed':
    'Unfinished imports into this project could not be checked.',
  'groupImport.unfinished.titlePending': '{{name}}: waiting to start',
  'groupImport.unfinished.titleRunning':
    '{{name}}: {{done}} of {{total}} steps done',
  'groupImport.unfinished.titleStopped':
    '{{name}} did not finish ({{done}} of {{total}} steps done)',
  'groupImport.unfinished.interruptedReason':
    'The server restarted while it ran.',
  'groupImport.unfinished.failedStepReason': '{{label}}: {{error}}',
  'groupImport.unfinished.stepFailedWord': 'failed',
  'groupImport.unfinished.genericStepFailed': 'A step failed.',
  'groupImport.unfinished.retryContinuesHint':
    'Retrying continues from there; services already created are kept.',
  'groupImport.unfinished.runningHint':
    'It runs on the server; you can leave this page. Dismissing only hides this notice.',
  'groupImport.unfinished.dismissAction': 'Dismiss',

  // GitConnectionRepositoryPicker
  'gitRepoPicker.selectAria': 'Git connection',
  'gitRepoPicker.selectPlaceholder': 'Select Connection',
  'gitRepoPicker.accountType.organization': 'organization',
  'gitRepoPicker.accountType.user': 'user',
  'gitRepoPicker.accountType.group': 'group',
  'gitRepoPicker.accountType.workspace': 'workspace',
} as const
