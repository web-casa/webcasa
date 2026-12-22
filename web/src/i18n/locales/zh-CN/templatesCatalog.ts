// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enTemplatesCatalog } from '../en/templatesCatalog'

export const zhCNTemplatesCatalog = {
  // TemplateList.tsx
  'templateList.loadingAria': '正在加载模板',
  'templateList.loadErrorTitle': '无法加载模板目录',
  'templateList.loadErrorDescription': '请检查服务器连接后重试。',
  'templateList.retry': '重试',
  'templateList.searchPlaceholder': '搜索模板…',
  'templateList.featured': '精选',
  'templateList.viewGridAria': '以网格视图显示模板',
  'templateList.viewListAria': '以列表视图显示模板',
  'templateList.allTags': '全部',
  'templateList.noResultsTitle': '未找到匹配的模板',
  'templateList.noResultsDescription': '请尝试调整搜索词或筛选条件',
  'templateList.countServices': '已显示 {{shown}} / {{total}} 个服务',
  'templateList.countTemplates': '已显示 {{shown}} / {{total}} 个模板',

  // TemplateCard.tsx
  'templateCard.previewAlt': '{{name}} 预览',
  'templateCard.service.minioDeprecated': 'MinIO（已弃用）',

  // TemplateCatalogEmptyState.tsx
  'templateEmpty.noServices': '暂无可用服务',
  'templateEmpty.noTemplates': '暂无可用模板',
  'templateEmpty.description': '目录为空时，可先从自己的代码源开始创建。',
  'templateEmpty.useGitUrl': '使用 Git URL',
  'templateEmpty.browseRepositories': '浏览代码仓库',

  // TemplateConfigurator.tsx - validation
  'templateConfig.validation.serviceNameRequired': '请输入服务名称',
  'templateConfig.validation.repositoryNameRequired': '请输入仓库名称',
  'templateConfig.validation.providedVariableBlocked':
    'Web.Casa 会在部署时自动提供此变量',

  // TemplateConfigurator.tsx - repository preview
  'templateConfig.repoPreview.label': '代码仓库将创建于：',
  'templateConfig.repoPreview.linkTitle': '预览（创建后才会存在）',

  // TemplateConfigurator.tsx - runtime profile summary
  'templateConfig.runtimeSummary.cpuRequested': 'CPU 请求 {{value}} 核',
  'templateConfig.runtimeSummary.cpuRequestInherited': '继承 CPU 请求',
  'templateConfig.runtimeSummary.cpuUncapped': 'CPU 不限制',
  'templateConfig.runtimeSummary.cpuLimit': 'CPU 上限 {{value}} 核',
  'templateConfig.runtimeSummary.cpuLimitInherited': '继承 CPU 上限',
  'templateConfig.runtimeSummary.memoryRequested': '内存请求 {{value}}',
  'templateConfig.runtimeSummary.memoryRequestInherited': '继承内存请求',
  'templateConfig.runtimeSummary.memoryUncapped': '内存不限制',
  'templateConfig.runtimeSummary.memoryLimit': '内存上限 {{value}}',
  'templateConfig.runtimeSummary.memoryLimitInherited': '继承内存上限',

  // TemplateConfigurator.tsx - toasts
  'templateConfig.toast.createdRetryDeploy':
    '服务“{{name}}”已创建，但需要重试部署。',
  'templateConfig.toast.createdSuccess': '服务“{{name}}”创建成功！',
  'templateConfig.toast.unknownError': '未知错误',
  'templateConfig.toast.createFailed': '创建服务失败：{{message}}',
  'templateConfig.toast.databaseConflictTitle': '已选择兼容的数据库',
  'templateConfig.toast.databaseConflictDescription':
    '{{name}} 已提供该数据库变量命名空间，请先取消选择。',
  'templateConfig.toast.databaseReplaced': '{{name}} 已替换 {{replaced}}',
  'templateConfig.toast.waitDatabases': '请等待数据库列表加载完成。',
  'templateConfig.toast.reloadDatabases':
    '请先重新加载数据库列表，再创建此服务。',
  'templateConfig.toast.waitProvidedVars': '请等待平台内置环境变量加载完成。',
  'templateConfig.toast.removeManagedVar':
    '请移除由 Web.Casa 自动管理的环境变量。',
  'templateConfig.toast.missingRequiredDatabases':
    '创建此服务前请先选择：{{databases}}。',
  'templateConfig.toast.reviewHighlightedFields':
    '创建服务前请检查高亮标出的字段。',

  // TemplateConfigurator.tsx - template info header
  'templateConfig.header.featuresLabel': '特性：',
  'templateConfig.header.requires': '依赖服务：{{services}}',

  // TemplateConfigurator.tsx - service configuration card
  'templateConfig.serviceConfig.title': '服务配置',
  'templateConfig.serviceConfig.description': '配置你的新服务',
  'templateConfig.serviceConfig.nameLabel': '服务名称',
  'templateConfig.serviceConfig.namePlaceholder': 'my-app-service',

  // TemplateConfigurator.tsx - image runtime section
  'templateConfig.runtime.instantDeployTitle': '使用预构建镜像即时部署',
  'templateConfig.runtime.pullsPrefix': 'Web.Casa 将直接拉取',
  'templateConfig.runtime.pullsSuffix': '，无需构建步骤或关联 Git 账号。',
  'templateConfig.runtime.configure': '配置',
  'templateConfig.runtime.defaultsTitle': '默认运行时配置',
  'templateConfig.runtime.defaultsDescription':
    '在首次部署前生效，仍受平台运维资源上限约束。',
  'templateConfig.runtime.resetDefaults': '恢复默认',
  'templateConfig.runtime.imageLabel': '容器镜像',
  'templateConfig.runtime.imageDescription':
    '请固定版本号或摘要，以确保部署可复现。',
  'templateConfig.runtime.commandLabel': '容器命令',
  'templateConfig.runtime.commandDescription':
    '每行一个参数。留空将使用镜像默认命令。',
  'templateConfig.runtime.cpuRequestLabel': 'CPU 请求',
  'templateConfig.runtime.cpuRequestDescription': '保障分配的 CPU 核心数',
  'templateConfig.runtime.cpuLimitLabel': 'CPU 上限',
  'templateConfig.runtime.cpuLimitDescription': '最大 CPU 核心数；0 表示不限制',
  'templateConfig.runtime.memoryRequestLabel': '内存请求',
  'templateConfig.runtime.memoryRequestDescription': '保障分配的内存（MiB）',
  'templateConfig.runtime.memoryLimitLabel': '内存上限',
  'templateConfig.runtime.memoryLimitDescription':
    '最大内存（MiB）；0 表示不限制',
  'templateConfig.runtime.portLabel': '容器端口',
  'templateConfig.runtime.portDescription': '接收公网流量的端口',
  'templateConfig.runtime.healthCheckPathLabel': '健康检查路径',
  'templateConfig.runtime.healthCheckPathDescription':
    '用于就绪检查的相对 HTTP 路径',

  // TemplateConfigurator.tsx - git source & repository
  'templateConfig.git.sourceLabel': '部署来源',
  'templateConfig.git.publicSourceTitle': '从模板的公开源码仓库部署',
  'templateConfig.git.publicSourceDescPrefix':
    '无需关联 Git 账号，Web.Casa 会直接从模板仓库部署。想拥有可自行推送的代码副本？',
  'templateConfig.git.connectProviderLink': '关联 Git 提供商',
  'templateConfig.git.publicSourceDescSuffix': '以改为派生（Fork）部署。',
  'templateConfig.git.providerLabel': 'Git 提供商',
  'templateConfig.git.connectedAccountDescription':
    '将在你已关联的 Git 账号中创建一个新仓库',
  'templateConfig.git.selectedAccountDescription':
    '将在你所选的 Git 账号中创建一个新仓库',
  'templateConfig.git.selectConnectionPlaceholder': '选择 Git 提供商连接',
  'templateConfig.git.repositoryNameLabel': '仓库名称',
  'templateConfig.git.repositoryNameDescription':
    '这将作为从模板创建的新仓库名称',
  'templateConfig.git.repositoryOwnerLabel': '仓库归属',
  'templateConfig.git.repositoryOwnerPlaceholder': '选择仓库归属',
  'templateConfig.git.personalAccount': '个人账号',
  'templateConfig.git.personalAccountHint': '（你的个人仓库）',
  'templateConfig.git.organizationHint': '（组织）',
  'templateConfig.git.repositoryOwnerDescription': '选择新仓库的创建位置',
  'templateConfig.git.privateRepoLabel': '私有仓库',
  'templateConfig.git.privateRepoDescription': '创建一个私有代码仓库',
  'templateConfig.git.autoDeployLabel': '自动部署',
  'templateConfig.git.autoDeployDescription': '推送代码时自动触发部署',

  // TemplateConfigurator.tsx - databases
  'templateConfig.databases.title': '数据库',
  'templateConfig.databases.description':
    '关联托管数据库或存储资源，连接环境变量将自动注入。',
  'templateConfig.databases.addButton': '添加数据库',
  'templateConfig.databases.replacesExisting': '新建后将替换 {{name}}',
  'templateConfig.databases.loading': '正在加载可用数据库…',
  'templateConfig.databases.loadError':
    '无法加载你的数据库。为避免重复创建，请先重试加载再选择或新建。',
  'templateConfig.databases.retry': '重试',
  'templateConfig.databases.requiredTitle': '此模板必需',
  'templateConfig.databases.requiredDescription':
    '请选择兼容的数据库或在此直接新建，Web.Casa 会自动关联并注入连接环境变量。',
  'templateConfig.databases.badgeSelected': '已选择',
  'templateConfig.databases.badgeRequired': '必需',
  'templateConfig.databases.linkedAutomatically': '将自动关联 {{names}}。',
  'templateConfig.databases.selectExisting': '选择已有的 {{label}} 数据库：',
  'templateConfig.databases.selectService': '选择 {{name}}',
  'templateConfig.databases.noneOfTypeYet': '你还没有 {{label}} 数据库。',
  'templateConfig.databases.createService': '创建 {{label}}',
  'templateConfig.databases.noBuiltInCreator':
    '该服务类型暂无内置创建向导，请先添加兼容服务后再继续。',
  'templateConfig.databases.serviceMeta': '{{type}} · 创建于 {{date}}',
  'templateConfig.databases.emptyTitle': '暂无可用数据库',
  'templateConfig.databases.emptyDescription': '可通过上方按钮创建数据库',
  'templateConfig.databases.createdSuccess': '数据库“{{name}}”创建成功！',

  // TemplateConfigurator.tsx - environment variables
  'templateConfig.envVars.title': '环境变量',
  'templateConfig.envVars.description':
    '所有变量值在静态存储时均会加密。仅当变量需要更严格的脱敏显示、权限校验与查看审计时，才将其标记为机密。',
  'templateConfig.envVars.addButton': '添加变量',
  'templateConfig.envVars.missingRequired': '缺少必填变量：{{names}}',
  'templateConfig.envVars.columnVariable': '变量名',
  'templateConfig.envVars.columnValue': '变量值',
  'templateConfig.envVars.columnAccess': '访问控制',
  'templateConfig.envVars.required': '必填',
  'templateConfig.envVars.enterRepoNameFirst': '请先填写仓库名称',
  'templateConfig.envVars.generateFailed': '无法生成变量值',
  'templateConfig.envVars.valuePlaceholder': '输入变量值',
  'templateConfig.envVars.generateFromRepoTitle': '根据仓库名称生成',
  'templateConfig.envVars.generateRandomTitle': '生成随机值',
  'templateConfig.envVars.hideSecretAria': '隐藏机密变量值',
  'templateConfig.envVars.showSecretAria': '显示机密变量值',
  'templateConfig.envVars.secretLabel': '机密',
  'templateConfig.envVars.removeAria': '移除第 {{index}} 个环境变量',
  'templateConfig.envVars.removeTitle': '移除变量',
  'templateConfig.envVars.emptyTitle': '尚未配置环境变量',
  'templateConfig.envVars.emptyDescription':
    '如果此模板需要应用配置或凭据，请在此添加',
  'templateConfig.envVars.addFirstButton': '添加第一个变量',

  // TemplateConfigurator.tsx - actions
  'templateConfig.actions.willJoinGroup': '此服务将添加到 {{name}}',
  'templateConfig.actions.cancel': '取消',
  'templateConfig.actions.creating': '正在创建服务…',
  'templateConfig.actions.create': '从模板创建服务',
  'templateConfig.noTarget.title': '尚未选择部署目标',
  'templateConfig.noTarget.noTargetsBody':
    '当前控制面无本地 Docker 或工作节点。请先添加并选择 SSH 服务器，或添加工作节点后再创建此服务。',
  'templateConfig.noTarget.selectSshBody':
    '当前控制面无本地 Docker 或工作节点。请先在上方选择一台已核验指纹的 SSH 服务器后再创建此服务。',
  'templateConfig.noTarget.managedDbNote':
    '托管数据库仍需工作节点，或选择关联已有数据库。',
  'templateConfig.noTarget.addSshServer': '添加 SSH 服务器',
  'templateConfig.noTarget.addWorkerNode': '添加工作节点',
  'templateConfig.noTarget.toastBlocked':
    '请先选择部署目标（SSH 服务器或工作节点）后再创建服务。',
  'templateConfig.sourceBuildWorkerRequired.title': '需要构建工作节点',
  'templateConfig.sourceBuildWorkerRequired.body':
    '源码构建模板即使选择部署到 SSH 服务器，也需要工作节点来构建镜像。预构建容器镜像模板可直接通过 SSH 部署，无需工作节点。',
  'templateConfig.sourceBuildWorkerRequired.toastBlocked':
    '请先添加工作节点以构建此源码模板后再创建服务。',

  // Built-in template descriptions (by slug)
  'templateCatalog.desc.browserless':
    '远程 Chromium 服务，适用于 Playwright、Puppeteer、网页截图、PDF 导出与浏览器自动化。商业或闭源场景请先确认 Browserless 许可协议。',
  'templateCatalog.desc.keycloak':
    '生产级身份认证与访问管理（IAM）服务，底层接入 Web.Casa 托管 PostgreSQL 数据库。',
  'templateCatalog.desc.nextjs-docs-template':
    '现代化文档站点模板，内置语法高亮、深色模式与响应式布局。',
  'templateCatalog.desc.nextjs-saas-starter':
    '完整的 SaaS 起步套件，内置用户认证、订阅计费与数据库集成。',
  'templateCatalog.desc.observability-starter':
    'Cadence —— 预集成产品分析、错误追踪、分布式链路追踪与 PostgreSQL 数据库的模拟营收分析 SaaS。部署后点击“模拟”即可一键体验完整可观测性漏斗。',
  'templateCatalog.desc.restate-workflow-engine':
    '自托管 Restate 持久化工作流引擎，包含持久化存储、明确的资源限制与密码保护控制台。独立于 Web.Casa 内置工作流，请配合上游 SDK 使用并备份命名数据卷。',
  'templateCatalog.desc.temporal-workflow-engine':
    '自托管 Temporal 持久化工作流引擎，包含持久化存储、明确的资源限制与密码保护控制台。独立于 Web.Casa 内置工作流，请配合上游 SDK 使用并备份命名数据卷。',

  // Built-in template tags
  'templateCatalog.tag.browser-automation': '浏览器自动化',
  'templateCatalog.tag.chromium': 'Chromium',
  'templateCatalog.tag.playwright': 'Playwright',
  'templateCatalog.tag.puppeteer': 'Puppeteer',
  'templateCatalog.tag.scraping': '网页抓取',
  'templateCatalog.tag.authentication': '身份认证',
  'templateCatalog.tag.identity': '身份管理',
  'templateCatalog.tag.security': '安全',
  'templateCatalog.tag.sso': '单点登录',
  'templateCatalog.tag.docs': '文档',
  'templateCatalog.tag.nextjs': 'Next.js',
  'templateCatalog.tag.typescript': 'TypeScript',
  'templateCatalog.tag.tailwind': 'Tailwind',
  'templateCatalog.tag.documentation': '文档站点',
  'templateCatalog.tag.saas': 'SaaS',
  'templateCatalog.tag.fullstack': '全栈',
  'templateCatalog.tag.demo': '演示',
  'templateCatalog.tag.observability': '可观测性',
  'templateCatalog.tag.analytics': '数据分析',
  'templateCatalog.tag.getting-started': '快速上手',
  'templateCatalog.tag.workflows': '工作流',
  'templateCatalog.tag.restate': 'Restate',
  'templateCatalog.tag.temporal': 'Temporal',
  'templateCatalog.tag.durable-execution': '持久化执行',

  // Built-in template env var descriptions
  'templateCatalog.env.TOKEN':
    '所有 Browserless API 与 WebSocket 连接所需的访问令牌',
  'templateCatalog.env.EXTERNAL':
    'Browserless 生成外部 HTTP 与 WebSocket 端点时使用的 Web.Casa 公网地址',
  'templateCatalog.env.CONCURRENT':
    '最大并发浏览器会话数；调大时请同步提升 CPU 和内存配额',
  'templateCatalog.env.KC_DB': 'Keycloak 数据库类型',
  'templateCatalog.env.KC_BOOTSTRAP_ADMIN_USERNAME': '初始管理员用户名',
  'templateCatalog.env.KC_BOOTSTRAP_ADMIN_PASSWORD': '初始管理员密码',
  'templateCatalog.env.KC_HOSTNAME_STRICT':
    '从 Web.Casa 反向代理请求头解析公网主机名',
  'templateCatalog.env.KC_HTTP_ENABLED':
    '允许 Web.Casa 代理与 Keycloak 之间使用 HTTP 通信',
  'templateCatalog.env.KC_PROXY_HEADERS':
    '信任 Web.Casa 提供的反向代理转发请求头',
  'templateCatalog.env.NEXTAUTH_SECRET': 'NextAuth.js 会话签名密钥',
  'templateCatalog.env.NEXTAUTH_URL': '认证回调基础 URL',
  'templateCatalog.env.STRIPE_SECRET_KEY': 'Stripe 私密 API 密钥',
  'templateCatalog.env.STRIPE_WEBHOOK_SECRET': 'Stripe Webhook 签名密钥',
  'templateCatalog.env.STRIPE_PRICE_ID': 'Stripe 订阅价格 ID',
  'templateCatalog.env.ENGINE_USER': '控制台与入口基础认证（Basic Auth）用户名',
  'templateCatalog.env.ENGINE_PASSWORD':
    '控制台密码（至少 24 位）。共享访问权限前请妥善保存。',
  'templateCatalog.env.DATABASE_PASSWORD':
    '内部 PostgreSQL 密码。使用已有数据卷重新部署时请保持不变。',
} as const satisfies Record<keyof typeof enTemplatesCatalog, string>
