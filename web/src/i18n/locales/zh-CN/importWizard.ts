// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enImportWizard } from '../en/importWizard'

export const zhCNImportWizard = {
  // Import page
  'importWizard.pageTitle': '导入服务',
  'importWizard.featureNoticeLabel': '工作负载导入器',

  // Wizard steps
  'importWizard.step.selectSource.title': '选择导入来源',
  'importWizard.step.selectSource.description': '选择要导入工作负载的来源平台',
  'importWizard.step.discoverWorkloads.title': '发现工作负载',
  'importWizard.step.discoverWorkloads.description':
    '查找并选择要导入的工作负载',
  'importWizard.step.selectRepository.title': '选择仓库',
  'importWizard.step.selectRepository.description': '关联已有代码仓库（可选）',
  'importWizard.step.configureProject.title': '配置服务',
  'importWizard.step.configureProject.description':
    '设置服务名称、框架预设和部署选项',
  'importWizard.step.reviewPlan.title': '确认导入计划',
  'importWizard.step.reviewPlan.description': '核对导入配置与变更范围',
  'importWizard.step.execute.title': '导入结果',
  'importWizard.step.execute.description': '查看本次导入的执行结果',

  // Step 1: Select source & credentials
  'importWizard.source.radioGroupAria': '导入来源',
  'importWizard.source.available': '可用',
  'importWizard.source.unavailable': '不可用',
  'importWizard.credentials.title': '连接到 {{source}}',
  'importWizard.credentials.description': '凭据仅用于本次导入，不会被存储。',
  'importWizard.credentials.instanceUrlLabel': '实例地址',
  'importWizard.credentials.apiTokenLabel': 'API 令牌',
  'importWizard.credentials.apiTokenPlaceholder': '粘贴 API 令牌',
  'importWizard.credentials.skipTlsVerify':
    '跳过 TLS 证书校验——适用于自签名证书（例如 Portainer 默认安装）。仅在你信任到此实例的网络路径时启用。',
  'importWizard.credentials.help.coolify':
    '前往 Coolify → Keys & Tokens → API tokens 获取（须先开启实例的 API 开关）',
  'importWizard.credentials.help.dokploy':
    '前往 Dokploy → Settings → API/CLI → Generate API key 生成密钥。请关闭该密钥的速率限制——Dokploy 默认为每天 10 次请求，不足以完成工作负载发现。',
  'importWizard.credentials.help.caprover':
    '请输入 CapRover 管理员密码（未修改前的默认安装密码为 captain42）。',
  'importWizard.credentials.help.portainer':
    '请输入 Portainer 管理员密码。如需使用非管理员用户名，可通过 API 传入 credentials.extra.username；默认用户名为 "admin"。',
  'importWizard.credentials.help.kamal':
    '粘贴你的 config/deploy.yml。Kamal 没有可连接的服务器，该文件即为唯一配置源。env.secret 下列出的密钥不会被自动创建（其值保存在 .kamal/secrets 中），且 ERB 模板须先通过 "kamal config" 解析。',
  'importWizard.credentials.help.kubernetes':
    '粘贴内嵌 Token 或客户端证书的 kubeconfig。暂不支持基于 exec 的认证（如 EKS/GKE 插件），请改用 ServiceAccount Token。',

  // Step 2: Discover workloads
  'importWizard.discover.loading': '正在从 {{source}} 发现工作负载…',
  'importWizard.discover.searchPlaceholder': '搜索工作负载…',
  'importWizard.discover.clearSearchAria': '清空搜索',
  'importWizard.discover.found.one': '发现 {{count}} 个工作负载',
  'importWizard.discover.found.other': '发现 {{count}} 个工作负载',
  'importWizard.discover.foundFiltered': '{{found}} • 当前显示 {{shown}} 个',
  'importWizard.discover.showFilters': '显示筛选',
  'importWizard.discover.hideFilters': '隐藏筛选',
  'importWizard.discover.advancedFiltersTitle': '高级筛选',
  'importWizard.discover.statusLabel': '状态',
  'importWizard.discover.allStatuses': '全部状态',
  'importWizard.discover.typeLabel': '类型',
  'importWizard.discover.allTypes': '全部类型',
  'importWizard.discover.clearFilters': '清除高级筛选',
  'importWizard.discover.emptyTitle': '未找到工作负载',
  'importWizard.discover.emptyHint': '请尝试调整筛选条件',
  'importWizard.discover.radioGroupAria': '要导入的工作负载',

  // Step 3: Select repository
  'importWizard.repository.hint':
    '可选择关联代码仓库，以启用自动框架预设检测及后续 Git 推送自动部署。仅使用镜像的工作负载和公开仓库无需关联也可正常部署，框架预设与分支可在下一步手动设置。',

  // Step 4: Configure service
  'importWizard.configure.hint':
    '配置你的服务参数。框架预设会根据代码仓库自动检测。',
  'importWizard.configure.serviceNameLabel': '服务名称',
  'importWizard.configure.serviceNameDesc': '输入服务名称',
  'importWizard.configure.branchLabel': '分支',
  'importWizard.configure.branchDesc': '选择用于部署的分支',
  'importWizard.configure.presetLabel': '框架预设',
  'importWizard.configure.presetDesc': '根据检测到的框架配置服务类型',
  'importWizard.configure.selectBranchFirst': '请先选择分支以检测框架预设',
  'importWizard.configure.rootDirLabel': '根目录',
  'importWizard.configure.rootDirFromPreset': '目录已根据所选预设自动设置',
  'importWizard.configure.rootDirCustomHint': '输入自定义配置对应的根目录',

  // Step 5: Review import plan
  'importWizard.review.loading': '正在生成导入计划…',
  'importWizard.review.issuesWarning':
    '此计划可能存在问题，请仔细核对后再继续。',
  'importWizard.review.configTitle': '服务配置',
  'importWizard.review.serviceName': '服务名称：',
  'importWizard.review.generatedName': '生成名称：',
  'importWizard.review.type': '类型：',
  'importWizard.review.selectedPreset': '所选预设：',
  'importWizard.review.rootDirectory': '根目录：',
  'importWizard.review.branch': '分支：',
  'importWizard.review.source': '来源：',
  'importWizard.review.repository': '仓库：',
  'importWizard.review.envVarsTitle': '环境变量',
  'importWizard.review.envVarsCount.one': '检测到 {{count}} 个环境变量',
  'importWizard.review.envVarsCount.other': '检测到 {{count}} 个环境变量',

  // Navigation & actions
  'importWizard.nav.back': '上一步',
  'importWizard.nav.cancel': '取消',
  'importWizard.nav.discoverWorkloads': '发现工作负载',
  'importWizard.nav.continue': '继续',
  'importWizard.nav.configureService': '配置服务',
  'importWizard.nav.createPlan': '生成计划',
  'importWizard.nav.importing': '正在导入…',
  'importWizard.nav.importAndStart': '导入并启动',
  'importWizard.nav.importOnly': '仅导入',

  // Toasts & error titles
  'importWizard.toast.discoverFailed': '发现工作负载失败',
  'importWizard.toast.createPlanFailed': '生成导入计划失败',
  'importWizard.toast.planCreated': '导入计划已生成',
  'importWizard.toast.planHasIssues': '计划已生成，但可能存在问题',
  'importWizard.toast.planHasIssuesDesc': '继续前请仔细检查计划内容',
  'importWizard.toast.fetchServiceFailed': '获取服务详情失败',
  'importWizard.toast.redirectingToProjects': '正在跳转到项目列表…',
  'importWizard.toast.executeFailed': '执行导入失败',
  'importWizard.toast.tryAgain': '请重试',

  // ImportPlanScope
  'importPlan.startChoice.fallbackNotice':
    '执行此导入后，应用将使用复制的环境变量在 Web.Casa 中启动。其中的机器人、队列消费者或定时任务将在新旧两处同时运行，直到你停止旧副本。',
  'importPlan.startChoice.willStartTitle': '应用将会启动',
  'importPlan.startChoice.willNotStartTitle': '应用不会启动',
  'importPlan.startChoice.notStartDescription':
    '计划中的其余资源都会创建，但不会运行应用容器，且自动部署保持关闭，因此 Git 推送也不会触发启动。',
  'importPlan.startChoice.checkboxLabel': '仅导入，不启动',
  'importPlan.startChoice.unsupportedNotice':
    '当前服务器不支持在不启动应用的情况下导入。请升级服务器后再使用此选项。',
  'importPlan.leftOut.workloadsTitle': '未导入（{{count}}）',
  'importPlan.leftOut.domainsTitle': '已排除的域名（{{count}}）',

  // ImportResult & import-outcome
  'importResult.outcome.running': '导入完成',
  'importResult.outcome.notStarted': '已导入，未启动',
  'importResult.outcome.failed': '导入失败',
  'importResult.step.succeeded': '成功',
  'importResult.step.skipped': '已跳过',
  'importResult.step.failed': '失败',
  'importResult.stepsTitle': '执行结果',
  'importResult.stepsTitleNotStarted': '执行结果与后续步骤',
  'importResult.stepStatus': '（{{status}}）',
  'importResult.openProject': '打开项目',
  'importResult.openingService': '正在打开新服务…',

  // NewProject page
  'newProject.breadcrumb.projects': '项目',
  'newProject.breadcrumb.newService': '新建服务',
  'newProject.pageTitle': '新建服务',

  // PlatformFeatureNotice
  'platformNotice.unavailableBefore':
    '{{label}}在当前控制平面模式下不可用。此服务器自身不运行本地工作负载，应用及其资源运行在通过',
  'platformNotice.unavailableAfter': ' 加入的工作节点上。',

  // Legacy RepositorySelector
  'legacyRepoSelector.searchPlaceholder': '搜索仓库…',
  'legacyRepoSelector.emptyTitle': '未找到仓库',
  'legacyRepoSelector.emptyNotFound': '无法找到仓库「{{repo}}」',
  'legacyRepoSelector.emptyHint': '请尝试调整搜索关键词，或添加 Git 服务商连接',
} as const satisfies Record<keyof typeof enImportWizard, string>
