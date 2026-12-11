// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enProjectGit } from '../en/projectGit'

export const zhCNProjectGit = {
  // GitSettings & ChangeRepositoryPage
  'projectGit.toast.updateGitFailed': '更新 Git 设置失败',
  'projectGit.toast.updateServiceFailed': '更新服务设置失败',
  'projectGit.toast.updateAutoDeployFailed': '更新自动部署设置失败',
  'projectGit.toast.reinstallGitlabWebhookFailed':
    '重新安装 Webhook 失败——请检查你的 GitLab 账号对该仓库拥有 Maintainer 权限',
  'projectGit.toast.webhookReinstalled': 'Webhook 已重新安装',
  'projectGit.toast.installGithubWebhookFailed':
    '安装 Webhook 失败——请检查你的 GitHub 令牌具备该仓库的 Webhook 管理权限',
  'projectGit.toast.githubWebhookInstalled': 'GitHub Webhook 已安装',
  'projectGit.toast.autoDeployEnabled': '已开启自动部署',
  'projectGit.toast.autoDeployDisabled': '已关闭自动部署',
  'projectGit.toast.branchUpdated': '分支已更新',
  'projectGit.toast.overrideSaved': 'Compose 覆盖配置已保存',
  'projectGit.toast.publicRoutesSaved': '公网路由已保存',
  'projectGit.toast.connectRepoFailed': '连接仓库失败',
  'projectGit.toast.repoConnected': '仓库已连接',

  'projectGit.connectRepository': '连接仓库',
  'projectGit.empty.title': '未连接代码仓库',
  'projectGit.empty.description': '连接一个 Git 仓库以启用此服务的部署功能。',
  'projectGit.heading.gitTitle': 'Git 仓库',
  'projectGit.heading.buildTitle': '构建与部署',
  'projectGit.heading.gitDescription': '管理源码仓库以及触发部署的 Git 事件。',
  'projectGit.heading.buildDescription':
    '配置 Web.Casa 如何将源码构建并运行为应用。',
  'projectGit.sourceSummary.title': '部署来源',
  'projectGit.sourceSummary.uploadedArchive': '上传的压缩包',
  'projectGit.sourceSummary.gitRepository': 'Git 仓库',
  'projectGit.sourceSummary.uploadedDesc':
    'Web.Casa 正在部署通过 Drop 上传的源码快照，不会接收来自 Git 的更新。',
  'projectGit.sourceSummary.gitDesc':
    'Web.Casa 每次部署都会从 Git 拉取 {{repo}}。',
  'projectGit.sourceSummary.uploadNewVersion': '上传新版本',
  'projectGit.sourceSummary.viewGitSettings': '查看 Git 设置',

  'projectGit.visibility.public': '公开',
  'projectGit.visibility.private': '私有',
  'projectGit.repo.pushed': '推送于',
  'projectGit.repo.defaultPrefix': '默认分支',
  'projectGit.repo.via': '通过',
  'projectGit.repo.changeRepository': '更换仓库',
  'projectGit.uploaded.title': '未连接 Git 仓库',
  'projectGit.uploaded.description':
    '此服务当前部署的是通过 Drop 上传的源码压缩包。连接代码仓库后即可基于提交和分支进行部署。',

  'projectGit.branch.cardTitle': '生产分支',
  'projectGit.branch.cardDescription':
    '生产环境部署所使用的分支，以及代码推送时是否自动触发部署。',
  'projectGit.branch.label': '分支',
  'projectGit.branch.badgeDefault': '默认',
  'projectGit.branch.badgeProtected': '受保护',
  'projectGit.branch.loading': '正在加载分支…',
  'projectGit.branch.selectPlaceholder': '选择分支',
  'projectGit.branch.customOption': '自定义分支…',
  'projectGit.branch.namePlaceholder': '分支名称',
  'projectGit.branch.refreshTooltip': '刷新分支列表',

  'projectGit.autoDeploy.label': '推送时自动部署',
  'projectGit.autoDeploy.switchAria': '自动部署',
  'projectGit.autoDeploy.enabledHint':
    '每次推送到此分支都会自动部署到生产环境。',
  'projectGit.autoDeploy.disabledHint':
    '推送不会触发部署，请手动或通过 API 触发部署。',

  'projectGit.webhook.gitlabMissingHint':
    '安装该 Webhook 需要你的 GitLab 用户具备以下仓库的 Maintainer 权限：',
  'projectGit.webhook.githubMissingHint':
    '安装该 Webhook 需要令牌具备 Webhooks: write 权限（细粒度令牌）或 repo 作用域（经典令牌），以及以下仓库的管理员权限：',
  'projectGit.webhook.installedTitle': '{{provider}} Webhook 已安装',
  'projectGit.webhook.notInstalledTitle': '{{provider}} Webhook 未安装',
  'projectGit.webhook.installedDescBefore': '来自',
  'projectGit.webhook.installedDescAfter': '的推送事件会自动通知 Web.Casa。',
  'projectGit.webhook.notInstalledDescPrefix':
    '在安装前，代码推送不会触发自动部署。',
  'projectGit.webhook.notInstalledDescEnd': '。',
  'projectGit.webhook.reinstall': '重新安装',
  'projectGit.webhook.install': '安装 Webhook',

  'projectGit.compose.description':
    '选择要运行的服务，以及哪些容器端口接收公网流量。',
  'projectGit.compose.advancedOverrideTitle': '高级覆盖配置',
  'projectGit.compose.advancedOverrideDesc':
    '编辑 YAML 覆盖配置，并查看 Web.Casa 实际部署时经过脱敏处理的 Compose 文件。',
  'projectGit.compose.badgeEnabled': '已启用 {{count}} 个',
  'projectGit.compose.badgeDisabled': '已禁用 {{count}} 个',
  'projectGit.compose.badgeRedacted': '环境变量值已脱敏',
  'projectGit.compose.badgePassesChecks': '已通过部署检查',
  'projectGit.compose.overrideTitle': '覆盖配置',
  'projectGit.compose.unsaved': '未保存',
  'projectGit.compose.reset': '重置',
  'projectGit.compose.previewTitle': '生效的 Compose 预览',
  'projectGit.compose.previewSubtitle': '仓库文件 + 已启用服务 + 覆盖配置',
  'projectGit.compose.previewUpdating': '更新中',
  'projectGit.compose.previewRendered': '已渲染',
  'projectGit.compose.policyLoadError': '无法加载此服务的 Compose 安全策略。',
  'projectGit.compose.retryPolicy': '重试加载策略',
  'projectGit.compose.rateLimitTitle': '已达到 {{provider}} 接口限流',
  'projectGit.compose.previewUnavailable': '预览不可用',
  'projectGit.compose.githubRateLimitDesc':
    '已达到 GitHub API 速率限制。登录后 Web.Casa 会自动使用你有效的 GitHub 连接。请在下方检查或重新连接后重试，也可以直接安装 GitHub App，无需创建或粘贴个人访问令牌。',
  'projectGit.compose.gitlabRateLimitDesc':
    '匿名 GitLab 请求配额暂时耗尽。请先连接你自己的 GitLab 账号，然后返回此处点击「更换仓库」重新关联。',
  'projectGit.compose.trustStackHint':
    '如果你信任此编排配置，实例管理员可以为此服务禁用该检查项。',
  'projectGit.compose.reviewOrDisableCheck': '查看或禁用此检查',
  'projectGit.compose.connectProvider': '连接 {{provider}}',
  'projectGit.compose.loadingPolicy': '正在加载 Compose 安全策略…',
  'projectGit.compose.loadingFile': '正在加载仓库 Compose 文件…',
  'projectGit.compose.previewNoteBeforeVar':
    '此预览应用了已禁用服务与你的覆盖配置。由 Web.Casa 托管的安全、网络、标签和运行时环境层会在部署阶段自动附加，无法在此编辑。对于已连接的仓库，预览还会执行部署前 Compose 检查：使用生产环境的变量解析',
  'projectGit.compose.previewNoteBetween':
    '并应用已保存的安全策略。实际部署时还会额外校验磁盘上引用的文件。环境变量与构建参数值始终会替换为',
  'projectGit.compose.previewNoteAfterRedacted': '。',

  'projectGit.publicPorts.title': '公网路由',
  'projectGit.publicPorts.description':
    '为每个公网 URL 选择对应的 Compose 服务与端口映射。同一服务可暴露多个端口，每个端口都会获得独立 URL。Web.Casa 在宿主机运行时使用宿主机发布端口，在 Docker 内运行时使用容器端口。',
  'projectGit.publicPorts.emptyTitle': '暂无公网路由',
  'projectGit.publicPorts.emptyDesc': '在暴露容器端口前，所有服务均保持私有。',
  'projectGit.publicPorts.serviceLabel': '服务',
  'projectGit.publicPorts.primaryUrlBadge': '主 URL',
  'projectGit.publicPorts.portMappingLabel': '端口映射',
  'projectGit.publicPorts.portMappingAria': '{{service}} 的端口映射',
  'projectGit.publicPorts.selectPortPlaceholder': '选择端口',
  'projectGit.publicPorts.customPortOption': '{{port}} · 自定义端口',
  'projectGit.publicPorts.servicePortAria': '{{target}} 的服务端口',
  'projectGit.publicPorts.routeNumber': '路由 {{index}}',
  'projectGit.publicPorts.enterPortPlaceholder': '输入端口号',
  'projectGit.publicPorts.removeRouteAria': '移除路由 {{index}}',
  'projectGit.publicPorts.duplicateRouteError':
    '{{service}} 的端口 {{port}} 已在上方配置了公网 URL，请选择其他端口或移除此路由。',
  'projectGit.publicPorts.additionalPortBefore':
    '{{service}} 的附加端口，将通过独立 URL 提供访问，标签为',
  'projectGit.publicPorts.additionalPortMid': '，例如',
  'projectGit.publicPorts.additionalPortAfter':
    '。部署完成后可在服务页面查看准确访问链接。',
  'projectGit.publicPorts.publishesBefore': 'Compose 将宿主机端口',
  'projectGit.publicPorts.publishesMid': '映射到容器端口',
  'projectGit.publicPorts.publishesAfter': '。Web.Casa 会自动选择可达的一侧。',
  'projectGit.publicPorts.suggestedFromCompose':
    '根据生效的 Compose 配置自动推荐。',
  'projectGit.publicPorts.noDeclaredPort':
    '未检测到此服务声明的端口，你仍可以手动输入已知的容器端口。',
  'projectGit.publicPorts.healthPathLabel': '健康检查路径',
  'projectGit.publicPorts.healthPathPrimaryLabel':
    '健康检查路径（公网可用性监控）',
  'projectGit.publicPorts.healthOverrideHint':
    '已自定义覆盖，清空后将使用 Compose 中的 healthcheck。',
  'projectGit.publicPorts.healthDetectedHint':
    '自动检测自此服务的 Compose healthcheck。',
  'projectGit.publicPorts.healthDefaultHint':
    '当 Compose 服务未配置 HTTP healthcheck 时默认使用 /。',
  'projectGit.publicPorts.healthUptimeNote':
    '保存并重新部署后将更新自动可用性监控；如需立即修改当前路径，请前往「监控」页面。',
  'projectGit.publicPorts.saveRoutes': '保存路由',

  'projectGit.composeServices.readFailed': '无法从 {{path}} 读取服务列表',
  'projectGit.composeServices.synced': '已从 {{path}} 同步 {{count}} 个服务',
  'projectGit.composeServices.willDeploy': '已包含 {{name}}，将在部署时运行',
  'projectGit.composeServices.excluded': '已将 {{name}} 排除出部署',
  'projectGit.composeServices.title': 'Compose 服务',
  'projectGit.composeServices.description':
    '取消勾选即可完全跳过该服务的部署（例如原生数据库容器，它不具备 Web.Casa 的备份与恢复能力）。所有服务默认移除全部 Linux 容器权限，仅保留绝大多数官方镜像启动时修正数据卷属主所需的最小权限集（CHOWN、DAC_OVERRIDE、FOWNER、SETUID、SETGID）——这些权限会自动授予，无需额外配置。若服务仍报 “Operation not permitted” 错误，可在下方「高级安全设置」中添加例外。',
  'projectGit.composeServices.uploadRefreshTitle':
    '请上传新的源码压缩包以刷新 Compose 服务',
  'projectGit.composeServices.refreshWithUpload': '通过新上传刷新',
  'projectGit.composeServices.syncFromRepo': '从仓库同步',
  'projectGit.composeServices.empty':
    '尚未检测到服务——将在下次部署后自动采集，也可以立即同步 {{path}}。',
  'projectGit.composeServices.databaseTooltip':
    '这看起来像是一个数据库容器，它不支持 Web.Casa 的自动备份与恢复。建议将其排除，改用 Web.Casa 托管数据库。',

  'projectGit.composeCombobox.ariaLabel': '选择 Compose 服务',
  'projectGit.composeCombobox.placeholder': '选择一个 Compose 服务',
  'projectGit.composeCombobox.searchPlaceholder': '搜索 Compose 服务…',
  'projectGit.composeCombobox.empty': '未找到 Compose 服务。',
  'projectGit.composeCombobox.groupHeading': '生效 Compose 文件中的服务',
  'projectGit.composeCombobox.buildTimeImage': '构建时定义镜像',

  'projectGit.changeRepo.subtitleBefore': '将',
  'projectGit.changeRepo.subtitleAfter': '连接到 Git 仓库。',
  'projectGit.changeRepo.modeConnection': '已连接的托管源',
  'projectGit.changeRepo.modePublic': '公开 URL',
  'projectGit.changeRepo.gitConnectionLabel': 'Git 连接',
  'projectGit.changeRepo.connectionsAria': 'Git 托管源连接',
  'projectGit.changeRepo.browseSynced': '浏览已同步仓库',
  'projectGit.changeRepo.enterManually': '手动输入',
  'projectGit.changeRepo.repositoryLabel': '代码仓库',
  'projectGit.changeRepo.manualHint':
    'Web.Casa 将使用所选的 Git 连接访问此仓库，无需先执行同步。',
  'projectGit.changeRepo.manualInvalid':
    '请输入 owner/repository 格式、HTTPS 克隆地址或 SSH 克隆地址。',
  'projectGit.changeRepo.chooseConnectionHint':
    '请选择一个 Git 连接以浏览其仓库。',
  'projectGit.changeRepo.publicUrlLabel': '公开仓库 URL',
  'projectGit.changeRepo.willConnectTo': '将连接到',
  'projectGit.changeRepo.rootDirLabel': '根目录',
  'projectGit.changeRepo.rootDirHint':
    '用于构建的子目录（适用于 Monorepo），默认为仓库根目录。',
  'projectGit.changeRepo.pullOnlyLabel': '仅拉取根目录',
  'projectGit.changeRepo.pullOnlyHint': '仅克隆此子目录，而非整个代码仓库。',

  // BranchSelector
  'projectBranch.toast.refreshFailedWithReason': '刷新分支失败：{{message}}',
  'projectBranch.toast.refreshFailed': '刷新分支失败',
  'projectBranch.authRequired.title': '需要重新认证',
  'projectBranch.authRequired.description':
    '你的 Git 托管源令牌已过期，请重新连接后继续。',
  'projectBranch.authRequired.manageProviders': '管理 Git 托管源',
  'projectBranch.loadError.title': '加载分支失败',
  'projectBranch.loadError.fallback': '无法从仓库加载分支列表',
  'projectBranch.inputPlaceholder': '输入分支名称',
  'projectBranch.inputPlaceholderWithDefault':
    '输入分支名称（默认：{{defaultBranch}}）',
  'projectBranch.refreshTooltip': '刷新分支列表',
  'projectBranch.selectPlaceholder': '选择分支',
  'projectBranch.badge.default': '默认',
  'projectBranch.badge.current': '当前',
  'projectBranch.searchPlaceholder': '搜索或输入分支名称…',
  'projectBranch.empty': '未找到匹配的分支。',
  'projectBranch.groupHeading': '分支（{{count}}）',
  'projectBranch.moreHidden': '还有 {{count}} 个分支 — 继续输入以缩小范围',
  'projectBranch.customHeading': '自定义',
  'projectBranch.useCustomPrefix': '使用',
  'projectBranch.selectedSr': '（已选中）',
  'projectBranch.commitAria': '提交 {{sha}}',
  'projectBranch.protectedAria': '受保护分支',

  // RepositorySelector
  'projectRepoSelector.defaultTitle': '选择代码仓库',
  'projectRepoSelector.private': '私有',
  'projectRepoSelector.selected': '已选择',
  'projectRepoSelector.change': '更改',
  'projectRepoSelector.clearAria': '清除选择',

  // RepositoryList
  'projectRepoList.toast.syncFailed': '同步仓库失败',
  'projectRepoList.toast.syncStarted': '已开始同步仓库',
  'projectRepoList.toast.syncStartedDesc': '仓库将在同步完成后陆续显示在此处。',
  'projectRepoList.toast.syncStartFailed': '无法启动仓库同步',
  'projectRepoList.toast.unknownError': '未知错误，请重试。',
  'projectRepoList.loadError': '加载仓库列表失败，请重试。',
  'projectRepoList.noRepositories': '未找到仓库',
  'projectRepoList.matchingCount': '{{count}} 个匹配',
  'projectRepoList.count.one': '{{count}} 个仓库',
  'projectRepoList.count.other': '{{count}} 个仓库',
  'projectRepoList.page': '第 {{page}} 页',
  'projectRepoList.filter.all': '全部仓库',
  'projectRepoList.filter.public': '仅公开仓库',
  'projectRepoList.filter.private': '仅私有仓库',
  'projectRepoList.sort.pushed': '最近推送',
  'projectRepoList.sort.created': '最近创建',
  'projectRepoList.sort.name': '名称 (A-Z)',
  'projectRepoList.syncAria': '从托管源同步仓库',
  'projectRepoList.syncing': '同步中…',
  'projectRepoList.syncButton': '同步仓库',
  'projectRepoList.searchAria': '搜索仓库',
  'projectRepoList.searchPlaceholder': '搜索仓库…',
  'projectRepoList.closeSearchAria': '关闭仓库搜索',
  'projectRepoList.syncBanner.progress':
    '正在同步仓库… 目前已发现 {{count}} 个。新同步的仓库将自动显示。',
  'projectRepoList.syncBanner.starting':
    '正在从此连接同步仓库… 通常需要几秒钟。',
  'projectRepoList.syncingHeading': '正在同步仓库…',
  'projectRepoList.syncEmpty.progress':
    '目前已发现 {{count}} 个——稍后将显示在此处。',
  'projectRepoList.syncEmpty.starting':
    '正在从此连接拉取仓库，通常需要几秒钟。',
  'projectRepoList.emptySearchHint': '请尝试调整搜索关键词或筛选条件',
  'projectRepoList.emptyConnectionHint': '此连接下暂无可用仓库',
  'projectRepoList.visibility.private': '私有',
  'projectRepoList.visibility.public': '公开',
  'projectRepoList.morePresets': '另有 {{count}} 项',
  'projectRepoList.pushed': '推送于',
  'projectRepoList.previous': '上一页',
  'projectRepoList.next': '下一页',

  // Compose check, preview, report & upgrade help
  'projectComposeCheck.errorClass.interpolation': '变量插值',
  'projectComposeCheck.errorClass.policy_violation': '安全策略',
  'projectComposeCheck.errorClass.invalid_path': '文件路径',
  'projectComposeCheck.errorClass.invalid_yaml': '无效的 Compose 文件',
  'projectComposeCheck.errorClass.invalid_override': '项目覆盖配置',
  'projectComposeCheck.errorClass.unsupported_compose_version':
    'Docker Compose 版本过旧',
  'projectComposeCheck.errorClass.config_resolution': 'Compose 配置解析',
  'projectComposeCheck.errorClass.compose_unavailable': 'Docker Compose 不可用',
  'projectComposeCheck.errorClass.internal': '内部错误',
  'projectComposeCheck.errorClass.fallback': 'Compose 检查失败',

  'projectComposeCheck.errorHint.interpolation':
    '请在环境中设置该变量，或在 Compose 文件中为其指定默认值：${VAR:-value}。',
  'projectComposeCheck.errorHint.policy_violation':
    '请修正 Compose 文件中的配置值。仅实例管理员可以更改安全检查项。',
  'projectComposeCheck.errorHint.invalid_path':
    '请使用仓库内的相对路径，且不要与 Web.Casa 自动生成的文件重名。',
  'projectComposeCheck.errorHint.invalid_yaml':
    '请修复 Compose 文件中的 YAML 语法错误。',
  'projectComposeCheck.errorHint.invalid_override':
    '请仅保留覆盖配置允许修改的字段，或清空覆盖配置。',
  'projectComposeCheck.errorHint.unsupported_compose_version':
    '请将 Web.Casa 宿主机上的 Docker Compose 插件升级至 v2.35.0 或更高版本（可用 `docker compose version` 检查），然后重启 Web.Casa。',
  'projectComposeCheck.errorHint.config_resolution':
    '请在本地针对相同文件运行 `docker compose config` 以查看完整错误信息。',
  'projectComposeCheck.errorHint.compose_unavailable':
    '请在 Web.Casa 宿主机上安装 Docker Compose v2 插件并使用 `docker compose version` 验证，然后重启 Web.Casa。',
  'projectComposeCheck.errorHint.internal':
    '请重试检查。如果持续失败，请查看 Web.Casa 服务端日志。',

  'projectComposeCheck.hostWarning.tooOld':
    'Docker Compose {{version}} 低于 v{{minimumVersion}}；使用了覆盖配置（override）、include 或 extends 的 Compose 部署将会失败。',
  'projectComposeCheck.hostWarning.missing':
    'Web.Casa 宿主机未安装 Docker Compose v2；Compose 部署将会失败。',
  'projectComposeCheck.validationWarning.outdatedTitle':
    '上次 Compose 检查在较旧的 Web.Casa 版本下失败',
  'projectComposeCheck.validationWarning.nextDeployFail':
    '下次部署将会失败：{{reason}}',
  'projectComposeCheck.validationWarning.defaultDetail':
    'Compose 配置检查失败。',

  'projectComposeCheck.preview.unsupportedBackend':
    '当前运行的 Web.Casa 后端尚不支持 Compose 预览。请重启或更新后端后再试。',
  'projectComposeCheck.preview.generateFailed': '无法生成生效的 Compose 预览。',

  'projectComposeCheck.report.passed': 'Compose 配置已通过部署前检查',
  'projectComposeCheck.report.resolutionReasonsPrefix':
    '运行 docker compose config 的原因：',
  'projectComposeCheck.report.command': '命令',
  'projectComposeCheck.report.exitCode': '退出码 {{code}}',
  'projectComposeCheck.report.exitCodeKilled': '无（进程被终止）',
  'projectComposeCheck.report.copyCommand': '复制命令',
  'projectComposeCheck.report.unsetVariables':
    '未设置的变量（Compose 将替换为空字符串）',
  'projectComposeCheck.report.referencedVariables': '引用的变量',

  'projectComposeCheck.upgrade.title': '更新 Docker Compose',
  'projectComposeCheck.upgrade.description':
    'Web.Casa 需要 Docker Compose v{{minimumVersion}} 或更高版本。如果你没有服务器 Shell 访问权限，请联系服务器管理员按以下步骤操作。',
  'projectComposeCheck.upgrade.detectedVersion': '检测到的版本：',
  'projectComposeCheck.upgrade.step1Title': '1. 选择 Web.Casa 的运行环境',
  'projectComposeCheck.upgrade.installationAria': 'Web.Casa 安装方式',
  'projectComposeCheck.upgrade.install.container': 'Docker 容器中的 Web.Casa',
  'projectComposeCheck.upgrade.linuxNote':
    '请在 Web.Casa 服务器上运行以下命令。它会在需要时添加 Docker 官方软件源并安装 Compose 插件，同时替换发行版自带的 Compose 软件包。不会影响 Docker 服务本身及现有容器。',
  'projectComposeCheck.upgrade.copyUpdateCommand': '复制 Compose 更新命令',
  'projectComposeCheck.upgrade.otherDistroBefore': '若使用其他发行版，请参考',
  'projectComposeCheck.upgrade.otherDistroRepoLink': 'Docker 软件源配置指南',
  'projectComposeCheck.upgrade.otherDistroMid': '。若为手动安装的插件，请参阅',
  'projectComposeCheck.upgrade.otherDistroManualLink': '手动安装指南',
  'projectComposeCheck.upgrade.otherDistroAfter':
    '。注意：用户级插件可能会覆盖系统软件包。',
  'projectComposeCheck.upgrade.desktopBefore':
    '请在运行 Web.Casa 的机器上更新 Docker Desktop（已内置 Compose）。打开 Docker Desktop 菜单并选择「Check for updates」，或从',
  'projectComposeCheck.upgrade.desktopLink': 'Docker 安装指南',
  'projectComposeCheck.upgrade.desktopAfter':
    '安装最新版本。应用更新可能会重启 Docker 及其容器。',
  'projectComposeCheck.upgrade.containerBefore':
    '请在运行 Web.Casa 的镜像中更新 Compose 插件，然后使用该镜像重建 Web.Casa 容器（保留原有配置和持久化卷）。仅在 Docker 宿主机上更新 Compose 不会更新容器内的副本。请使用运行时镜像的包管理器，或参考',
  'projectComposeCheck.upgrade.containerLink': 'Docker 手动安装插件指南',
  'projectComposeCheck.upgrade.containerAfter': '。',
  'projectComposeCheck.upgrade.step2Title': '2. 验证 Web.Casa 将使用的版本',
  'projectComposeCheck.upgrade.step2Desc':
    '请使用与 Web.Casa 相同的用户和环境运行以下命令（Docker 部署请进入 Web.Casa 容器内执行），确认版本为 v{{minimumVersion}} 或更高。',
  'projectComposeCheck.upgrade.copyVersionCommand': '复制 Compose 版本检查命令',
  'projectComposeCheck.upgrade.step3Title': '3. 重启 Web.Casa 并重试',
  'projectComposeCheck.upgrade.step3Desc':
    '重启 Web.Casa 服务或容器以重新执行启动检查。刷新此控制台页面，然后重试 Compose 检查或失败的部署。当 Web.Casa 检测到受支持的插件版本后，警告会自动消除。',
} as const satisfies Record<keyof typeof enProjectGit, string>
