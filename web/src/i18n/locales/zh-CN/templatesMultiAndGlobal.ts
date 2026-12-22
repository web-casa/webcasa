// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enTemplatesMultiAndGlobal } from '../en/templatesMultiAndGlobal'

export const zhCNTemplatesMultiAndGlobal = {
  // 多服务模板校验与来源标签（multi-service-template.ts）
  'multiTemplate.validation.projectNameRequired': '请输入项目名称',
  'multiTemplate.validation.projectNameAlphanumeric':
    '至少包含一个英文字母或数字',
  'multiTemplate.validation.projectNameMaxLength': '最多使用 100 个字符',
  'multiTemplate.validation.chooseProject': '请选择一个项目',
  'multiTemplate.validation.serviceNameRequired': '请输入服务名称',
  'multiTemplate.validation.serviceNameUnique': '每个服务需要使用唯一的名称',
  'multiTemplate.validation.variableRequired': '此项为必填',
  'multiTemplate.validation.chooseDatabase': '请选择要关联的数据库',
  'multiTemplate.source.image': '镜像 {{image}}',
  'multiTemplate.source.buildsFromGitInDir':
    '从 {{url}} 的 {{directory}} 目录构建',
  'multiTemplate.source.buildsFromGit': '从 {{url}} 构建',
  'multiTemplate.source.buildsFromSourceInDir':
    '从源码的 {{directory}} 目录构建',
  'multiTemplate.source.buildsFromSource': '从源码构建',

  // 多服务模板配置器（MultiServiceTemplateConfigurator.tsx）
  'multiTemplate.header.features': '特性：',
  'multiTemplate.project.title': '项目',
  'multiTemplate.project.description':
    '此模板的 {{services}} 共享路由与环境变量，因此会创建在同一个项目中。',
  'multiTemplate.project.newTitle': '新建项目',
  'multiTemplate.project.newDescription': '为这些服务创建一个新项目',
  'multiTemplate.project.existingTitle': '已有项目',
  'multiTemplate.project.existingDescription': '将这些服务添加到已有项目中',
  'multiTemplate.project.nameLabel': '项目名称',
  'multiTemplate.project.namePlaceholder': 'my-project',
  'multiTemplate.project.addressLabel': '项目地址：',
  'multiTemplate.project.chooseLabel': '选择项目',
  'multiTemplate.groupPicker.loadFailed': '无法加载你的项目列表。',
  'multiTemplate.groupPicker.empty': '你还没有任何项目。',
  'multiTemplate.groupPicker.createNew': '创建新项目',
  'multiTemplate.services.title': '服务',
  'multiTemplate.services.descriptionSourceWithUrl':
    '从源码构建的服务将从该模板的公开仓库（{{url}}）部署。',
  'multiTemplate.services.descriptionSource':
    '从源码构建的服务将从该模板的公开仓库部署。',
  'multiTemplate.services.descriptionPrebuilt': '每个服务均运行预构建镜像。',
  'multiTemplate.services.port': '端口 {{port}}',
  'multiTemplate.services.usesDatabases': '使用 {{databases}}',
  'multiTemplate.services.nameLabel': '服务名称',
  'multiTemplate.routes.title': '路由',
  'multiTemplate.routes.onSource': '来自 {{source}}',
  'multiTemplate.routes.prefixRemoved': '（移除前缀）',
  'multiTemplate.databases.title': '数据库',
  'multiTemplate.databases.description':
    '新建托管数据库或关联已有数据库，其连接环境变量会自动注入到使用它的服务中。',
  'multiTemplate.databases.usedBy': '由 {{services}} 使用',
  'multiTemplate.databases.createTitle': '新建 {{label}} 数据库',
  'multiTemplate.databases.createDescription': 'Web.Casa 将使用默认配置创建',
  'multiTemplate.databases.existingTitle': '关联已有数据库',
  'multiTemplate.databases.existingDescription':
    '共享你已有的 {{label}} 数据库',
  'multiTemplate.databases.loadFailed': '无法加载你的数据库列表。',
  'multiTemplate.databases.empty':
    '你还没有 {{label}} 数据库。请选择“新建 {{label}} 数据库”。',
  'multiTemplate.variables.title': '环境变量',
  'multiTemplate.variables.description':
    '所有值均会加密存储。必填项标有 *，自动生成的密钥已为你填好。服务创建后你还可以继续添加更多环境变量。',
  'multiTemplate.variables.sharedTitle': '所有服务共享',
  'multiTemplate.variables.sharedDescription':
    '保存为项目级变量，项目中的所有服务都会收到它们。已有项目将保留其已定义的变量值。',
  'multiTemplate.variables.enterServiceNameFirst': '请先输入服务名称',
  'multiTemplate.variables.generateFailed': '无法生成值',
  'multiTemplate.variables.required': '必填',
  'multiTemplate.variables.requiredSrOnly': '（必填）',
  'multiTemplate.variables.valueAria': '{{name}} 的值',
  'multiTemplate.variables.valuePlaceholder': '输入值',
  'multiTemplate.variables.generateFromServiceName': '根据服务名称生成',
  'multiTemplate.variables.generateRandom': '生成随机值',
  'multiTemplate.variables.generateAria': '为 {{name}} 生成值',
  'multiTemplate.variables.hideSecret': '隐藏密钥值',
  'multiTemplate.variables.showSecret': '显示密钥值',
  'multiTemplate.variables.secretLabel': '密钥',
  'multiTemplate.error.notCreatedTitle': '未能创建服务',
  'multiTemplate.error.createFailed': '无法创建此模板。',
  'multiTemplate.error.pollLostTrack':
    '已失去对 #{{id}} 的进度跟踪，它可能仍在服务端运行。',
  'multiTemplate.error.missingRequiredValues': '缺少必填值：{{values}}',
  'multiTemplate.footer.willBeAddedTo': '这些服务将被添加到 {{group}}。',
  'multiTemplate.actions.cancel': '取消',
  'multiTemplate.actions.retry': '重试',
  'multiTemplate.actions.createServices': '创建 {{services}}',
  'multiTemplate.noTarget.title': '尚未选择部署目标',
  'multiTemplate.noTarget.noTargetsBody':
    '当前控制面无本地 Docker 或工作节点。请先添加并选择 SSH 服务器，或添加工作节点后再创建这些服务。',
  'multiTemplate.noTarget.selectSshBody':
    '当前控制面无本地 Docker 或工作节点。请先在上方选择一台已核验指纹的 SSH 服务器后再创建这些服务。',
  'multiTemplate.noTarget.managedDbNote':
    '托管数据库仍需工作节点，或选择关联已有数据库。',
  'multiTemplate.noTarget.addSshServer': '添加 SSH 服务器',
  'multiTemplate.noTarget.addWorkerNode': '添加工作节点',
  'multiTemplate.noTarget.toastBlocked':
    '请先选择部署目标（SSH 服务器或工作节点）后再创建这些服务。',
  'multiTemplate.sourceBuildWorkerRequired.title': '需要构建工作节点',
  'multiTemplate.sourceBuildWorkerRequired.body':
    '此模板包含需要从源码构建的服务，即使选择部署到 SSH 服务器，也需要工作节点来构建镜像。预构建容器镜像模板可直接通过 SSH 部署，无需工作节点。',
  'multiTemplate.sourceBuildWorkerRequired.toastBlocked':
    '请先添加工作节点以构建此模板后再创建这些服务。',
  'multiTemplate.managedDbWorkerRequired.title': '新建托管数据库需要工作节点',
  'multiTemplate.managedDbWorkerRequired.body':
    '创建新的托管数据库需要本机 Docker 或工作节点。请在上方关联已有数据库，或先添加工作节点后再创建这些服务。',
  'multiTemplate.managedDbWorkerRequired.toastBlocked':
    '请先添加工作节点或关联已有数据库后再创建这些服务。',
  'multiTemplate.toast.ready': '{{name}} 已就绪：已创建 {{services}}',
  'multiTemplate.toast.retryFailed': '无法重试 #{{id}}。',
  'multiTemplate.toast.reviewHighlighted': '创建服务前请先检查高亮标记的字段。',
  'multiTemplate.toast.runningInBackground':
    '{{name}} 将继续在服务端创建，你可以在项目页面查看进度。',
  'multiTemplate.progress.readyTitle': '{{name}} 已就绪',
  'multiTemplate.progress.stoppedTitle': '创建 {{name}} 已停止',
  'multiTemplate.progress.creatingTitle': '正在创建 {{name}}',
  'multiTemplate.progress.subtitle': '#{{id}} · {{services}}',
  'multiTemplate.progress.subtitleInGroup':
    '#{{id}} · {{group}} 中的 {{services}}',
  'multiTemplate.progress.openGroup': '打开 {{name}}',
  'multiTemplate.progress.openServices': '打开服务列表',
  'multiTemplate.progress.opening': '正在打开项目…',
  'multiTemplate.progress.interruptedTitle': '任务完成前服务器已重启',
  'multiTemplate.progress.stepFailedTitle': '“{{label}}”执行失败',
  'multiTemplate.progress.genericFailedTitle': '某个步骤执行失败',
  'multiTemplate.progress.noErrorReported': '未上报具体错误信息。',
  'multiTemplate.progress.retryHint':
    '重试会从中断的步骤继续，已创建的资源会被保留。',
  'multiTemplate.progress.retryHintWithGroup':
    '重试会从中断的步骤继续，已创建的资源会被保留。该任务也会列在项目页面中，方便你稍后重试。',
  'multiTemplate.progress.stillRunningTitle': '仍在运行',
  'multiTemplate.progress.timedOutWithGroup':
    '#{{id}} 耗时超出预期，仍在服务端继续运行。其进度将显示在项目页面中。',
  'multiTemplate.progress.timedOutNoGroup':
    '#{{id}} 耗时超出预期，仍在服务端继续运行。创建完成后，其服务将出现在你的服务列表中。',
  'multiTemplate.progress.lostTitle': '无法加载进度',
  'multiTemplate.progress.keepInBackground': '在后台继续运行',
  'multiTemplate.progress.checkAgain': '重新检查',

  // 全局告警横幅
  'globalAlerts.common.openSettings': '打开设置',
  'globalAlerts.common.saving': '正在保存…',
  'globalAlerts.acme.validation.required': '请输入邮箱地址',
  'globalAlerts.acme.validation.invalid':
    '请输入有效的邮箱地址，例如 ops@your-domain.com',
  'globalAlerts.acme.toastTitle': '已保存联系邮箱',
  'globalAlerts.acme.toastDescription':
    '此后将为没有通配符证书的环境 URL 自动申请证书。',
  'globalAlerts.acme.title': "请设置 Let's Encrypt 联系邮箱以启用 HTTPS",
  'globalAlerts.acme.description':
    '在设置该邮箱之前，没有通配符证书的环境 URL 将无法签发或续期证书。',
  'globalAlerts.acme.emailAria': "Let's Encrypt 联系邮箱",
  'globalAlerts.acme.save': '保存邮箱',
  'globalAlerts.reach.validation.required': '请输入此 Web.Casa 实例的地址',
  'globalAlerts.reach.validation.scheme': '必须以 http:// 或 https:// 开头',
  'globalAlerts.reach.validation.noHashOrQuery': '不能包含 # 或 ? 字符',
  'globalAlerts.reach.validation.invalidUrl': '必须是有效的 URL',
  'globalAlerts.reach.validation.namesThisMachine':
    '在容器内部，该名称指向容器自身。请使用此主机的域名或局域网地址。',
  'globalAlerts.reach.toastTitle': '已保存外部 URL',
  'globalAlerts.reach.toastDescription':
    '请重新部署需要回调 Web.Casa API 的服务，使其获取更新后的外部访问地址。',
  'globalAlerts.reach.title': '已部署的应用无法连接到 Web.Casa',
  'globalAlerts.reach.description':
    '已部署容器向 Web.Casa API 发起的回调请求无法送达。',
  'globalAlerts.reach.askAdmin': '请联系管理员修改外部 URL。',
  'globalAlerts.reach.why': '为什么？',
  'globalAlerts.reach.externalUrlAria': '外部 URL',
  'globalAlerts.reach.saveAddress': '保存地址',
  'globalAlerts.reach.notNow': '暂不处理',
  'globalAlerts.aiHarness.title': '完成 AI 工具链连接',
  'globalAlerts.aiHarness.description': '密钥已创建，但尚未完成认证。',
  'globalAlerts.aiHarness.verifyNow': '立即验证',
  'globalAlerts.compose.needsUpgrade': 'Docker Compose 需要升级',
  'globalAlerts.compose.notAvailable': 'Docker Compose 不可用',
  'globalAlerts.compose.dismissAria': '关闭 Docker Compose 警告',
  'globalAlerts.disk.criticalTitle': '磁盘空间严重不足',
  'globalAlerts.disk.warningTitle': '磁盘空间不足',
  'globalAlerts.disk.percentFull': '已使用 {{percent}}%',
  'globalAlerts.disk.availableFree': '剩余 {{available}}',
  'globalAlerts.disk.disksOverThreshold': '（{{count}} 个磁盘超过阈值）',
  'globalAlerts.disk.settingsLink': '磁盘设置',
  'globalAlerts.disk.dismissAria': '关闭磁盘空间警告',
  'globalAlerts.update.securityTitle': '有安全更新可用 — 建议立即升级',
  'globalAlerts.update.title': '有新版本可用',
  'globalAlerts.update.onChannel': '（{{channel}} 通道）',
  'globalAlerts.update.updateNow': '立即更新',
  'globalAlerts.update.releaseNotes': '发布说明',
  'globalAlerts.update.howToUpgrade': '升级指南',
  'globalAlerts.update.dismissAria': '关闭更新通知',

  // 错误边界与路由查询失败横幅
  'errorBoundary.default.title': '出了点问题',
  'errorBoundary.default.description': '渲染此组件时发生错误。',
  'errorBoundary.helpPrompt': '需要 Web.Casa 相关的帮助？',
  'errorBoundary.actions.tryAgain': '重试',
  'errorBoundary.actions.retry': '重试',
  'errorBoundary.actions.backToDashboard': '返回仪表盘',
  'errorBoundary.page.description': '渲染此页面时发生意外错误',
  'errorBoundary.page.detailsTitle': '错误详情',
  'errorBoundary.page.unknownError': '发生未知错误',
  'errorBoundary.page.technicalDetails': '技术详情（仅开发环境）',
  'errorBoundary.page.errorStack': '错误堆栈：',
  'errorBoundary.page.componentStack': '组件堆栈：',
  'errorBoundary.compact.defaultComponent': '组件',
  'errorBoundary.compact.minimalTitle': '{{component}} 错误',
  'errorBoundary.compact.title': '{{component}} 错误',
  'errorBoundary.routeQuery.latestData': '此页面的最新数据',
  'errorBoundary.routeQuery.someData': '此页面的部分数据',
  'errorBoundary.routeQuery.data': '此页面的数据',

  // 全局通用组件与支持链接
  'globalUi.notFound.title': '404 - 页面未找到',
  'globalUi.notFound.description': '你访问的页面不存在或已被移动。',
  'globalUi.notFound.backToDashboard': '返回仪表盘',
  'globalUi.elapsedTime.seconds': '{{seconds}} 秒',
  'globalUi.supportHelp.ariaLabel': '在 GitHub Issues 反馈（在新标签页打开）',
  'globalUi.supportHelp.label': '在 GitHub Issues 反馈',
} as const satisfies Record<keyof typeof enTemplatesMultiAndGlobal, string>
