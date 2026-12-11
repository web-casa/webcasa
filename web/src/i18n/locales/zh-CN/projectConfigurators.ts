// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enProjectConfigurators } from '../en/projectConfigurators'

export const zhCNProjectConfigurators = {
  // addServiceTypes.ts & template-service-requirements.ts
  'projectAddService.postgres.name': 'PostgreSQL',
  'projectAddService.postgres.description': '可靠的关系型数据库',
  'projectAddService.mariadb.name': 'MariaDB',
  'projectAddService.mariadb.description': '兼容 MySQL 的数据库',
  'projectAddService.mongodb.name': 'MongoDB',
  'projectAddService.mongodb.description': 'NoSQL 文档型数据库',
  'projectAddService.redis.name': 'Redis',
  'projectAddService.redis.description': '内存键值数据存储',
  'projectAddService.s3.name': 'S3 / RustFS',
  'projectAddService.s3.description': '兼容 S3 的对象存储',

  // ExternalProjectConfigurator.tsx
  'projectExternalConfig.nameRequired': '请填写服务名称。',
  'projectExternalConfig.heading': '追踪托管在其他平台的应用',
  'projectExternalConfig.description':
    '适用于部署在 Vercel、Netlify、VPS 或任何其他平台的应用。Web.Casa 会接收其分析数据、会话回放、错误与链路追踪，但不会接管部署。该服务将标记为外部（External），之后可随时在设置中切换为由 Web.Casa 托管。',
  'projectExternalConfig.nameLabel': '服务名称',
  'projectExternalConfig.namePlaceholder': 'marketing-site',
  'projectExternalConfig.createErrorFallback': '创建服务失败。',
  'projectExternalConfig.cancel': '取消',
  'projectExternalConfig.createService': '创建服务',

  // ManualProjectConfigurator.tsx
  'projectManualConfig.sourceType.label': '部署方式',
  'projectManualConfig.sourceType.recommended': '推荐',
  'projectManualConfig.sourceType.selected': '已选择',
  'projectManualConfig.sourceType.manual.name': '灵活部署',
  'projectManualConfig.sourceType.manual.description':
    '支持通过 Docker 镜像、静态文件或 Git 部署，可随时切换',
  'projectManualConfig.sourceType.dockerImage.name': '仅限 Docker 镜像',
  'projectManualConfig.sourceType.dockerImage.description':
    '锁定为仅通过 Docker 镜像部署',
  'projectManualConfig.sourceType.staticFiles.name': '仅限静态文件',
  'projectManualConfig.sourceType.staticFiles.description':
    '锁定为仅通过静态文件部署',
  'projectManualConfig.validation.nameRequired': '服务名称不能为空',
  'projectManualConfig.validation.portInvalid': '请输入有效的端口号',
  'projectManualConfig.validation.portInteger': '端口号必须为整数',
  'projectManualConfig.validation.portRange': '端口号必须在 1 到 65535 之间',
  'projectManualConfig.validation.providedVariableBlocked':
    'Web.Casa 会在部署时自动提供此变量',
  'projectManualConfig.toast.deployingTo': '正在部署到 {{environment}}',
  'projectManualConfig.toast.noEnvironment':
    '该服务尚无可用于部署镜像的环境。请先创建环境，再前往“部署”标签页发起部署。',
  'projectManualConfig.toast.unknownError': '未知错误',
  'projectManualConfig.toast.deployStartFailed':
    '服务已创建，但镜像部署未能启动：{{detail}}',
  'projectManualConfig.toast.createErrorTitle': '创建服务失败',
  'projectManualConfig.toast.serviceCreated': '服务已创建',
  'projectManualConfig.toast.databaseConflictTitle': '已选择兼容的数据库',
  'projectManualConfig.toast.databaseConflictDesc':
    '{{name}} 已提供该数据库变量命名空间，请先取消选择。',
  'projectManualConfig.toast.databaseReplaced': '{{name}} 已替换 {{replaced}}',
  'projectManualConfig.toast.waitProvidedVars':
    '请等待平台内置环境变量加载完成。',
  'projectManualConfig.toast.removeManagedVar':
    '请移除由 Web.Casa 自动管理的环境变量。',
  'projectManualConfig.config.nameLabel': '服务名称',
  'projectManualConfig.config.namePlaceholder': 'my-awesome-project',
  'projectManualConfig.config.imageLabel': 'Docker 镜像（可选）',
  'projectManualConfig.config.imagePlaceholder':
    'nginx:latest 或 ghcr.io/org/image:tag',
  'projectManualConfig.config.imageHintManual':
    '可选填写用于首次部署的镜像，之后也可通过静态文件部署或关联 Git 仓库。',
  'projectManualConfig.config.imageHintDocker':
    '现在即可指定初始镜像，或稍后通过 API 配置',
  'projectManualConfig.config.staticFilesNotice':
    '创建服务后，你可以通过服务控制台或 API 上传静态文件压缩包（tar.gz 或 zip）。',
  'projectManualConfig.config.flexibleAlertLead': '灵活服务：',
  'projectManualConfig.config.flexibleAlertIntro': '创建后可通过任意方式部署：',
  'projectManualConfig.config.flexibleItemDocker': '任意镜像仓库的 Docker 镜像',
  'projectManualConfig.config.flexibleItemStatic':
    '静态文件（上传 tar.gz 或 zip 压缩包）',
  'projectManualConfig.config.flexibleItemGit':
    'Git 代码仓库（稍后可在服务设置中配置）',
  'projectManualConfig.config.containerPortLabel': '容器端口',
  'projectManualConfig.config.appPortLabel': '应用端口',
  'projectManualConfig.config.portHintDocker':
    '容器暴露的端口（未设置时将自动从 EXPOSE 指令检测）',
  'projectManualConfig.config.portHintStatic':
    '提供静态文件服务的端口（默认：3000）',
  'projectManualConfig.config.portHintManual': '应用监听的端口（默认：3000）',
  'projectManualConfig.databases.addButton': '添加数据库',
  'projectManualConfig.databases.replacesExisting': '新建后将替换 {{name}}',
  'projectManualConfig.databases.loadingAria': '正在加载数据库',
  'projectManualConfig.databases.loadError': '无法加载数据库列表。',
  'projectManualConfig.databases.tryAgain': '重试',
  'projectManualConfig.databases.existingHeading': '已有数据库',
  'projectManualConfig.databases.serviceMeta': '{{type}} • 创建于 {{date}}',
  'projectManualConfig.databases.newlyLinked.one':
    '将为此服务关联 {{count}} 个新建数据库',
  'projectManualConfig.databases.newlyLinked.other':
    '将为此服务关联 {{count}} 个新建数据库',
  'projectManualConfig.databases.emptyTitle': '尚未配置数据库',
  'projectManualConfig.databases.emptyDesc':
    '在应用需要时可添加 PostgreSQL、Redis、MongoDB 或对象存储',
  'projectManualConfig.databases.createdSuccess': '数据库“{{name}}”创建成功！',
  'projectManualConfig.envVars.skippedToast.one':
    '已跳过 {{count}} 个由 Web.Casa 自动提供的变量',
  'projectManualConfig.envVars.skippedToast.other':
    '已跳过 {{count}} 个由 Web.Casa 自动提供的变量',
  'projectManualConfig.envVars.itemBadge': '变量 {{index}}',
  'projectManualConfig.envVars.removeAria': '移除第 {{index}} 个环境变量',
  'projectManualConfig.envVars.removeTitle': '移除变量',
  'projectManualConfig.envVars.keyLabel': '变量名',
  'projectManualConfig.envVars.valueLabel': '变量值',
  'projectManualConfig.envVars.valuePlaceholder': '输入变量值',
  'projectManualConfig.envVars.hideSecretAria': '隐藏机密变量值',
  'projectManualConfig.envVars.showSecretAria': '显示机密变量值',
  'projectManualConfig.envVars.treatAsSecret': '作为机密变量处理',
  'projectManualConfig.envVars.treatAsSecretDesc':
    '所有变量值在静态存储时均会加密。开启此项可启用更严格的脱敏显示、权限校验与查看审计。',
  'projectManualConfig.envVars.emptyTitle': '尚未配置环境变量',
  'projectManualConfig.envVars.emptyDesc': '手动添加变量或导入现有的 .env 文件',
  'projectManualConfig.envVars.addFirstButton': '添加第一个变量',
  'projectManualConfig.envVars.importButton': '导入 .env',
  'projectManualConfig.envVars.addButton': '添加变量',
  'projectManualConfig.card.sourceTypeTitle': '部署方式',
  'projectManualConfig.card.sourceTypeDesc': '选择部署应用的方式',
  'projectManualConfig.card.configTitle': '服务配置',
  'projectManualConfig.card.configDesc': '配置你的服务参数',
  'projectManualConfig.card.databasesTitle': '数据库',
  'projectManualConfig.card.databasesDesc':
    '关联托管数据库或存储资源，连接环境变量将自动注入。',
  'projectManualConfig.card.envVarsTitle': '环境变量',
  'projectManualConfig.card.envVarsDesc':
    '添加应用配置与凭据。上方关联数据库的连接变量会自动注入。',
  'projectManualConfig.actions.cancel': '取消',
  'projectManualConfig.actions.creating': '正在创建服务...',
  'projectManualConfig.actions.create': '创建服务',

  // MonitorProjectForm.tsx
  'projectMonitorForm.formAria': '创建监控项目',
  'projectMonitorForm.title': '监控已有应用',
  'projectMonitorForm.description':
    '从运行在任意位置的应用收集分析数据、错误与链路追踪，无需关联代码仓库或部署。',
  'projectMonitorForm.nameLabel': '项目名称',
  'projectMonitorForm.namePlaceholder': '我的应用',
  'projectMonitorForm.nextStepHint':
    '下一步请选择 SDK 或 OpenTelemetry 集成。稍后可随时为此项目添加托管，且保留已采集的数据。',
  'projectMonitorForm.createErrorFallback': '创建项目失败。请检查权限后重试。',
  'projectMonitorForm.creating': '正在创建项目…',
  'projectMonitorForm.submit': '创建监控项目',

  // ProjectRuntime.tsx
  'projectRuntime.emptyTitle': '暂无运行日志',
  'projectRuntime.emptyDescription': '完成首次部署后，运行日志将显示在此处。',
  'projectRuntime.goToDeployments': '前往部署记录',
  'projectRuntime.logModeAria': '日志模式',
  'projectRuntime.modeLive': '实时',
  'projectRuntime.modeHistory': '历史',

  // LogIngestBudgetNotice.tsx
  'projectLogBudget.notice.linesPerSec': '{{count}} 行/秒',
  'projectLogBudget.notice.budgetJoin': '{{lines}} 且 {{bytes}}',
  'projectLogBudget.notice.noLimit': '无限制',
  'projectLogBudget.notice.projectFallback': '项目 #{{id}}',
  'projectLogBudget.notice.databaseService': '数据库服务',
  'projectLogBudget.notice.sourceWithNode':
    '{{service}}（{{owner}}）位于 {{node}}',
  'projectLogBudget.notice.sourceWithoutNode': '{{service}}（{{owner}}）',
  'projectLogBudget.notice.title.one': '有 1 个容器的日志输出速率超出摄取配额',
  'projectLogBudget.notice.title.other':
    '有 {{count}} 个容器的日志输出速率超出摄取配额',
  'projectLogBudget.notice.summary':
    '每个容器允许存储 {{budget}}（支持最长 {{burstSeconds}} 秒的突发写入）。超出部分的日志行将被丢弃且不予存储，每处缺口都会在该容器自身日志中留有提示。',
  'projectLogBudget.notice.loggingRate':
    '当前输出约 {{lines}} 行/秒（{{bytes}}）',
  'projectLogBudget.notice.quietNow': '当前无输出',
  'projectLogBudget.notice.droppedSince': '自 {{time}} 起已丢弃 {{count}} 行',
  'projectLogBudget.notice.ownBudget': ' · 独立配额：{{budget}}',
  'projectLogBudget.notice.andMore': '另有 {{count}} 个未列出。',
  'projectLogBudget.notice.serviceActionBefore': '请减少该容器的日志输出，或',
  'projectLogBudget.notice.serviceActionLink': '调整此服务的日志摄取配额',
  'projectLogBudget.notice.serviceActionAfter': '。',
  'projectLogBudget.notice.globalActionBefore': '请减少容器的日志输出，或',
  'projectLogBudget.notice.globalActionLink': '在设置中调整日志摄取配额',
  'projectLogBudget.notice.globalActionAfter':
    '。已配置独立配额的项目或托管服务需在其各自设置中修改。',

  // ProjectSelect.tsx
  'projectSelect.allServices': '所有服务',
  'projectSelect.placeholder': '选择服务…',
  'projectSelect.filterPlaceholder': '按名称或标识筛选…',
  'projectSelect.refreshTitle': '刷新服务列表',
  'projectSelect.loadError': '加载服务列表失败',
  'projectSelect.retry': '重试',
  'projectSelect.empty': '未找到服务。',

  // ProjectTour.tsx
  'projectTour.step.overview.title': '总览',
  'projectTour.step.overview.body':
    '你的服务主页——部署记录、运行状态与基础配置都在这里。',
  'projectTour.step.deployments.title': '部署记录',
  'projectTour.step.deployments.body':
    '查看构建状态、一键回滚版本，并管理运行环境与构建参数。',
  'projectTour.step.logs.title': '运行日志',
  'projectTour.step.logs.body':
    '直接从运行中容器与 HTTP 请求实时查看输出日志。',
  'projectTour.step.variables.title': '环境变量',
  'projectTour.step.variables.body': '统一管理多环境密钥、环境变量与部署令牌。',
  'projectTour.progress': '快速导览 · {{current}}/{{total}}',
  'projectTour.closeAria': '关闭导览',
  'projectTour.back': '上一步',
  'projectTour.next': '下一步',
  'projectTour.done': '完成',

  // IntegrationBadge.tsx
  'projectIntegrationBadge.overriddenAria':
    '已被覆盖——原本由 {{name}} 提供此变量',
  'projectIntegrationBadge.fromAria': '来自 {{name}}',
  'projectIntegrationBadge.shadowed': '已被手动配置的值覆盖',

  // DeliveryProjectOption.tsx
  'projectDeliveryOption.toastCreated': '已创建并选择 Cloudflare 分发配置',
  'projectDeliveryOption.toastCreateError':
    '无法创建 Cloudflare 分发配置：{{error}}',
  'projectDeliveryOption.title': '分发提供商',
  'projectDeliveryOption.description':
    '为此项目选择默认分发方式。稍后可在“域名”中修改；已有的域名绑定将保留当前配置。',
  'projectDeliveryOption.cloudflareProfileHint':
    '已连接 Cloudflare DNS。使用 Cloudflare 分发还需创建一个分发配置，无需填写其他参数。',
  'projectDeliveryOption.createCloudflareProfile': '创建 Cloudflare 配置',
  'projectDeliveryOption.setupCloudflare': '配置 Cloudflare',
  'projectDeliveryOption.setupBunny': '配置 bunny.net',
  'projectDeliveryOption.loadError': '无法加载分发可用性状态。',
  'projectDeliveryOption.cloudflareChoiceHint':
    '已连接 DNS。请先点击上方按钮创建配置后使用。',

  // ProjectConfigurator - Compose file & service filter
  'projectConfigurator.compose.servicesInFile': '该文件中的服务',
  'projectConfigurator.compose.databaseTooltip':
    '该服务看起来像数据库容器，不会自动享有 Web.Casa 备份与恢复能力。建议取消勾选并改用 Web.Casa 托管数据库。',
  'projectConfigurator.compose.uncheckedExcludedHint':
    '未勾选的服务将被完全排除在本次部署之外。',
  'projectConfigurator.compose.filePathLabel': 'Compose 文件路径',
  'projectConfigurator.compose.backToDetected': '返回已检测文件',
  'projectConfigurator.compose.filePathHint':
    'Compose 文件路径（例如 docker-compose.yml、compose.yaml）。',
  'projectConfigurator.compose.readingServices': '正在读取 Compose 文件中的服务…',
  'projectConfigurator.compose.fileLabel': 'Compose 文件',
  'projectConfigurator.compose.enterCustomPath': '输入自定义路径',
  'projectConfigurator.compose.filesFoundOne':
    '检测到 {{count}} 个 Compose 文件。每个暴露端口的服务都将自动获得子域名。',
  'projectConfigurator.compose.filesFoundOther':
    '检测到 {{count}} 个 Compose 文件。每个暴露端口的服务都将自动获得子域名。',
} as const satisfies Record<keyof typeof enProjectConfigurators, string>
