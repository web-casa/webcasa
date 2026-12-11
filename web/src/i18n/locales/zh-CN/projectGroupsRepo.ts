// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enProjectGroupsRepo } from '../en/projectGroupsRepo'

export const zhCNProjectGroupsRepo = {
  // ConnectGroupRepository page
  'groupRepo.page.titleConnect': '连接仓库',
  'groupRepo.page.titleChange': '更换仓库',
  'groupRepo.page.backTo': '返回 {{name}}',
  'groupRepo.page.backToProject': '返回项目',
  'groupRepo.page.notFoundTitle': '未找到项目',
  'groupRepo.page.loadErrorTitle': '无法加载此项目',
  'groupRepo.page.notFoundDesc':
    '不存在项目“{{slug}}”，或者你无权查看其中的任何服务。',
  'groupRepo.page.loadErrorFallback': '请检查网络连接后重试。',
  'groupRepo.page.backToProjects': '返回项目列表',
  'groupRepo.page.descriptionPrefix':
    '只需连接一次仓库，即可将其中的各个应用（例如',
  'groupRepo.page.descriptionAnd': '和',
  'groupRepo.page.descriptionSuffix':
    '）添加为服务。各服务将跟随 {{projectName}} 的分支，并保留各自的子目录。',

  // Group repository toasts & error fallbacks
  'groupRepo.toast.saveFailedTitle': '保存仓库失败',
  'groupRepo.toast.reapplyFailedTitle': '无法重新应用仓库配置',
  'groupRepo.toast.updateServiceFailedTitle': '无法更新服务',
  'groupRepo.toast.disconnectFailedTitle': '无法断开仓库连接',
  'groupRepo.toast.stopFollowingFailedTitle': '无法停止跟随项目',
  'groupRepo.toast.partialUpdateWarning': '已保存，但 {{services}}未能更新',
  'groupRepo.toast.connected':
    '{{projectName}} 现已从 {{repo}}@{{branch}} 部署',
  'groupRepo.toast.reappliedAll': '所有服务现已跟随 {{repo}}@{{branch}}',
  'groupRepo.toast.serviceNowFollows':
    '{{serviceName}} 现已跟随 {{repo}}@{{branch}}',
  'groupRepo.toast.serviceStoppedFollowing':
    '{{serviceName}} 将保留当前设置，不再跟随项目仓库',
  'groupRepo.toast.disconnected':
    '{{projectName}} 已断开仓库连接；现有服务将保留各自仓库配置',
  'groupRepo.toast.serviceNowManagesOwn':
    '{{serviceName}} 现已独立管理其仓库和分支',
  'groupRepo.error.saveFailed': '无法保存仓库。',
  'groupRepo.error.publicRepoLookupFailed':
    '找不到该仓库，或者它不是公开仓库。',

  // ConnectRepositoryPanel
  'groupRepo.validation.publicUrlFormat':
    '请输入仓库 URL，例如 https://github.com/owner/repo',
  'groupRepo.validation.publicUrlUnsupported':
    '无需 Git 连接时，仅支持 github.com 和 gitlab.com（不含子群组）上的公开仓库。其他仓库请通过 Git 服务商连接。',
  'groupRepo.connect.saveRepository': '保存仓库',
  'groupRepo.connect.tabConnection': 'Git 连接',
  'groupRepo.connect.tabPublic': '公开仓库',
  'groupRepo.connect.gitConnectionsResource': 'Git 连接',
  'groupRepo.connect.followersSingle':
    '{{name}} 正在跟随此项目的仓库，保存后将指向新仓库。各服务的子目录保持不变，且在下次部署前不会触发重新部署。',
  'groupRepo.connect.followersMultiple':
    '{{services}} 正在跟随此项目的仓库，保存后将指向新仓库。各服务的子目录保持不变，且在下次部署前不会触发重新部署。',
  'groupRepo.connect.syncFailuresTitle': '以下服务仍在使用先前的仓库或分支：',
  'groupRepo.connect.syncFailuresHint': '请修复原因后再次保存以重试。',
  'groupRepo.connect.loadingRepositoriesAria': '正在加载仓库',
  'groupRepo.connect.noConnectionsTitle': '尚未连接任何 Git 服务商',
  'groupRepo.connect.noConnectionsDescBefore':
    '连接 GitHub、GitLab、Gitea 或 Bitbucket 以选择私有仓库（例如',
  'groupRepo.connect.noConnectionsDescAfter':
    '）并在每次推送时自动部署。公开仓库可跳过此步骤。',
  'groupRepo.connect.connectProviderAction': '连接 Git 服务商',
  'groupRepo.connect.usePublicAction': '使用公开仓库',
  'groupRepo.connect.publicUrlLabel': '仓库 URL',
  'groupRepo.connect.publicUrlDescription':
    'GitHub 或 GitLab 上的公开仓库，无需 Git 连接。',
  'groupRepo.connect.lookingUpRepo': '正在查询仓库…',
  'groupRepo.connect.publicWebhookNoteBefore':
    'Web.Casa 可以读取公开仓库，但无法接收其推送事件，因此服务仅在手动触发时部署，不会随每次推送自动部署。如需推送自动部署，请改用',
  'groupRepo.connect.publicWebhookNoteLink': 'Git 服务商',
  'groupRepo.connect.publicWebhookNoteAfter': '连接。',
  'groupRepo.connect.summaryRepository': '仓库',
  'groupRepo.connect.privateBadge': '私有',
  'groupRepo.connect.emptyPublicHint': '请在下方输入公开仓库 URL',
  'groupRepo.connect.emptyConnectionHint': '请从下方列表中选择一个仓库',
  'groupRepo.connect.branchLabel': '分支',
  'groupRepo.connect.branchDescription': '推送到此分支将部署项目中的服务。',

  // GroupRepositoryPanel
  'groupRepo.panel.emptyTitle': '从同一仓库部署多个服务',
  'groupRepo.panel.emptyDescPrefix':
    '正在使用 Monorepo？只需连接一次，即可将其中的各个应用（例如',
  'groupRepo.panel.emptyDescAnd': '和',
  'groupRepo.panel.emptyDescSuffix':
    '）添加为服务。所有服务都会跟随项目分支，在此更改分支将同步更新全部服务。',
  'groupRepo.panel.connectAction': '连接仓库',
  'groupRepo.panel.publicBadge': '公开',
  'groupRepo.panel.noFollowers': '目前还没有服务跟随此仓库。',
  'groupRepo.panel.followersPublic':
    '共 {{total}} 个服务中有 {{followers}} 个从此仓库部署。请在各服务页面手动部署；推送到公开仓库不会触发自动部署。',
  'groupRepo.panel.followersConnected':
    '共 {{total}} 个服务中有 {{followers}} 个从此仓库部署。推送到 {{branch}} 分支将触发部署。',
  'groupRepo.panel.addServicesAction': '从仓库添加服务',
  'groupRepo.panel.actionsAria': '仓库操作',
  'groupRepo.panel.changeRepoAction': '更换仓库或分支…',
  'groupRepo.panel.disconnectRepoAction': '断开仓库连接…',
  'groupRepo.panel.connectionMissing':
    '{{repo}} 的 Git 连接已被移除，无法在此更新其服务。请重新连接仓库。',
  'groupRepo.panel.connectAgainAction': '重新连接',
  'groupRepo.panel.driftedSingle':
    '{{names}} 当前不在 {{repo}}@{{branch}} 上。可能是某次变更未能应用，或其 Git 设置被直接修改过。',
  'groupRepo.panel.driftedMultiple':
    '{{names}} 当前不在 {{repo}}@{{branch}} 上。可能是某次变更未能应用，或其 Git 设置被直接修改过。',
  'groupRepo.panel.applying': '正在应用…',
  'groupRepo.panel.applyAgain': '重新应用',
  'groupRepo.panel.noServicesPrefix': '暂无服务。',
  'groupRepo.panel.noServicesLink': '将 {{repo}} 中的应用',
  'groupRepo.panel.noServicesSuffix': '添加为服务。',
  'groupRepo.panel.repositoryRoot': '（仓库根目录）',
  'groupRepo.panel.notDeployedFromGit': '非 Git 部署',
  'groupRepo.panel.memberNotOnBranch': '不在 {{branch}} 分支',
  'groupRepo.panel.memberFollowsBranch': '跟随 {{branch}}',
  'groupRepo.panel.stopFollowingAction': '停止跟随',
  'groupRepo.panel.memberCustomBranch':
    '使用 {{branch}} 分支（由服务单独设置）',
  'groupRepo.panel.followProjectAction': '跟随项目',
  'groupRepo.panel.memberOwnRepo': '独立仓库',

  // DisconnectRepositoryDialog
  'groupRepo.disconnect.verb': '断开连接',
  'groupRepo.disconnect.resourceType': '仓库',
  'groupRepo.disconnect.fallbackRepoName': '该仓库',
  'groupRepo.disconnect.consequences':
    '各服务仍会继续从当前的仓库、分支和子目录部署，只是不再跟随此项目，因此在此修改分支不会再同步更改服务配置。此操作不会触发重新部署。',

  // FollowedRepositoryNotice
  'groupRepo.followedNotice.prefix': '仓库和分支继承自项目',
  'groupRepo.followedNotice.suffix':
    '。请在项目页面修改；此服务会保留各自的子目录和构建设置。',
  'groupRepo.followedNotice.driftedHint':
    '当前设置与项目不一致，请在项目页面重新应用仓库配置。',
  'groupRepo.followedNotice.openProjectAction': '打开项目',

  // ImportServicesDialog & import helpers
  'groupImport.validation.nameRequired': '请填写服务名称。',
  'groupImport.rowError.stepFailed': '{{label}} 失败',
  'groupImport.rowError.interrupted': '完成前服务器重启，请重试以继续。',
  'groupImport.rowError.notAddedYet': '尚未添加：{{reason}}',
  'groupImport.rowError.earlierStepFailed': '前置步骤失败',
  'groupImport.rowError.notAddedRetry': '尚未添加，请重试以继续。',
  'groupImport.toast.runningInBackground':
    '导入将在后台继续运行，你可以在 {{projectName}} 的概览页查看进度。',
  'groupImport.toast.addedServices': '已向 {{projectName}} 添加 {{services}}',
  'groupImport.error.timedOut':
    '导入 #{{id}} 耗时超出预期，仍在服务器上继续运行。你可以关闭此弹窗，并在项目概览页查看进度。',
  'groupImport.error.interrupted':
    '服务器在导入完成前重启。请重试以从中断处继续。',
  'groupImport.error.stopped':
    '导入已停止：{{reason}}。重试将从中断处继续，已添加的服务会被保留。',
  'groupImport.error.stepFailedFallback': '某个步骤失败',
  'groupImport.error.pollLostTrack':
    '已失去对导入 #{{id}} 的跟踪：无法加载其进度，它可能仍在服务器上运行。',
  'groupImport.error.retryFailed': '无法重试导入 #{{id}}。',
  'groupImport.error.startFailed': '无法启动导入。',
  'groupImport.error.loadRepoFailed': '无法加载项目仓库。',
  'groupImport.error.scanFailed': '无法扫描该仓库。',
  'groupImport.scanning.loadingRepo': '正在加载项目仓库…',
  'groupImport.scanning.scanningRepo': '正在扫描 {{repo}}@{{branch}} 中的应用…',
  'groupImport.empty.noRepo': '此项目尚未连接仓库，请先连接一个仓库。',
  'groupImport.empty.notScannable':
    '{{repo}} 尚未出现在对应 Git 连接的仓库列表中，因此无法扫描。请前往「Git 服务商」同步该连接后再试。',
  'groupImport.empty.noApps':
    '在 {{repo}}@{{branch}} 中未检测到任何应用。系统会根据框架配置文件或 Dockerfile 识别应用。',
  'groupImport.list.appsFound.one': '发现 {{count}} 个应用',
  'groupImport.list.appsFound.other': '发现 {{count}} 个应用',
  'groupImport.list.summary': '{{found}} · 已选 {{count}} 个',
  'groupImport.list.summaryNone':
    '{{found}} · 已选 0 个 —— 请勾选需要部署的应用',
  'groupImport.list.clear': '清空',
  'groupImport.list.selectAll': '全选',
  'groupImport.list.addDirAria': '添加 {{dir}}',
  'groupImport.list.nestedTag': '位于其他应用目录内',
  'groupImport.list.alreadyDeployedTag': '已部署为 {{name}}',
  'groupImport.list.serviceNameAria': '{{dir}} 的服务名称',
  'groupImport.rowStatus.added': '已添加',
  'groupImport.rowStatus.adding': '正在添加…',
  'groupImport.dialog.title': '从仓库添加服务',
  'groupImport.dialog.descriptionPrefix': '在',
  'groupImport.dialog.descriptionSuffix':
    '中检测到的应用。每个应用都将成为 {{projectName}} 的一个服务，从各自目录构建并跟随项目分支。',
  'groupImport.dialog.publicNote':
    '此仓库为公开仓库且未通过 Git 连接读取，因此服务仅在手动触发时部署，不会随推送自动部署。',
  'groupImport.dialog.descriptionNoRepo':
    '仓库中的每个应用都将成为此项目的一个服务。',
  'groupImport.dialog.scanAgain': '重新扫描',
  'groupImport.dialog.keepInBackground': '转入后台继续运行',
  'groupImport.dialog.addServicesAction': '添加 {{services}}',

  // UnfinishedImportsNotice
  'groupImport.unfinished.retryFailed': '重试失败',
  'groupImport.unfinished.checkFailed': '无法检查此项目中未完成的导入任务。',
  'groupImport.unfinished.titlePending': '{{name}}：等待开始',
  'groupImport.unfinished.titleRunning':
    '{{name}}：已完成 {{done}} / {{total}} 个步骤',
  'groupImport.unfinished.titleStopped':
    '{{name}} 未完成（已完成 {{done}} / {{total}} 个步骤）',
  'groupImport.unfinished.interruptedReason': '运行期间服务器重启。',
  'groupImport.unfinished.failedStepReason': '{{label}}：{{error}}',
  'groupImport.unfinished.stepFailedWord': '失败',
  'groupImport.unfinished.genericStepFailed': '某个步骤执行失败。',
  'groupImport.unfinished.retryContinuesHint':
    '重试将从该处继续，已创建的服务会被保留。',
  'groupImport.unfinished.runningHint':
    '任务正在服务器上运行，你可以离开此页面。忽略仅会隐藏此提示。',
  'groupImport.unfinished.dismissAction': '忽略',

  // GitConnectionRepositoryPicker
  'gitRepoPicker.selectAria': 'Git 连接',
  'gitRepoPicker.selectPlaceholder': '选择连接',
  'gitRepoPicker.accountType.organization': '组织',
  'gitRepoPicker.accountType.user': '个人',
  'gitRepoPicker.accountType.group': '群组',
  'gitRepoPicker.accountType.workspace': '工作区',
} as const satisfies Record<keyof typeof enProjectGroupsRepo, string>
