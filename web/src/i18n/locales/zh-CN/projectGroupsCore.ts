// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enProjectGroupsCore } from '../en/projectGroupsCore'

export const zhCNProjectGroupsCore = {
  // Terminology
  'terminology.group.singular': '项目',
  'terminology.group.plural': '项目',
  'terminology.service.singular': '服务',
  'terminology.service.plural': '服务',
  'terminology.serviceCount.one': '{{count}} 个服务',
  'terminology.serviceCount.other': '{{count}} 个服务',

  // Shared project card data labels
  'projectCardData.notConfigured': '未配置',
  'projectCardData.provider.git': 'Git 仓库',
  'projectCardData.source.dockerImage': 'Docker 镜像',
  'projectCardData.source.sourceUpload': '源码上传',
  'projectCardData.deployment.deployed': '已部署',
  'projectCardData.deployment.deployingStarted': '部署中，开始于',
  'projectCardData.deployment.lastAttempt': '上次尝试',

  // Sensitive action verification dialog
  'sensitiveAction.title': '验证敏感操作',
  'sensitiveAction.description':
    '继续之前请确认你的身份。该验证仅对当前浏览器会话生效，5 分钟后过期。',
  'sensitiveAction.mfaRequired':
    '当前实例要求执行敏感操作前启用多因素认证（MFA）。请先为你的账号配置 MFA 后再继续。',
  'sensitiveAction.cancel': '取消',
  'sensitiveAction.configureMfa': '配置 MFA',
  'sensitiveAction.codeLabel': 'TOTP 验证码或恢复码',
  'sensitiveAction.verifyAndContinue': '验证并继续',
  'sensitiveAction.error.codeRequired': '请输入 TOTP 验证码或恢复码。',
  'sensitiveAction.error.failed': '验证失败，请重试。',

  // Shared error handling fallbacks
  'errorHandling.expiredToken': '你的访问令牌已过期，请更新后再继续。',
  'errorHandling.expiredTokenFor':
    '{{connectionName}} 的访问令牌已过期，请更新后再继续。',
  'errorHandling.generic': '发生错误',

  // Project groups core (cards, dialogs, picker, switcher, join flow, helpers)
  'projectGroups.error.malformedListPage':
    '项目组列表第 {{page}} 页未包含 "groups" 数组或数字类型的 "total"',
  'projectGroups.traffic.visitors24h': '过去 24 小时 {{count}} 位访客',
  'projectGroups.traffic.requests24h': '过去 24 小时 {{count}} 次请求',
  'projectGroups.card.actionsAria': '{{name}} 的操作',
  'projectGroups.card.addServices': '添加服务',
  'projectGroups.card.sharedVariables': '共享变量',
  'projectGroups.card.renameOrDelete': '重命名或删除',
  'projectGroups.card.noServicesYet': '暂无服务',
  'projectGroups.card.moreServices.one': '还有 {{count}} 个服务',
  'projectGroups.card.moreServices.other': '还有 {{count}} 个服务',
  'projectGroups.card.latestDeployment': '最新部署',
  'projectGroups.card.notDeployed': '尚未部署',
  'projectGroups.create.validation.nameRequired': '请输入项目名称。',
  'projectGroups.create.toastCreated': '已创建项目“{{name}}”',
  'projectGroups.create.errorFallback': '无法创建该项目。',
  'projectGroups.create.title': '新建项目',
  'projectGroups.create.description':
    '将一起发布的服务（例如前端、API 和后台任务）归入同一个项目，以便在统一总览中查看并共享环境变量。各服务仍保持独立部署。',
  'projectGroups.create.nameLabel': '名称',
  'projectGroups.create.namePlaceholder': '例如：Acme Shop',
  'projectGroups.create.descriptionLabel': '描述',
  'projectGroups.create.descriptionPlaceholder': '说明这些服务共同完成的业务',
  'projectGroups.create.emptyServices':
    '暂无服务。你可以先创建项目，稍后再添加服务。',
  'projectGroups.create.creating': '创建中…',
  'projectGroups.create.submitWithServices.one': '创建并包含 {{count}} 个服务',
  'projectGroups.create.submitWithServices.other':
    '创建并包含 {{count}} 个服务',
  'projectGroups.create.submit': '创建项目',
  'projectGroups.control.loadErrorFallback': '无法加载此服务所属的项目。',
  'projectGroups.control.unavailablePrefix': '项目暂不可用 ·',
  'projectGroups.control.badgeTitle':
    '属于项目 {{name}}（{{serviceCount}}）。点击打开项目总览。',
  'projectGroups.control.badgeAria': '项目 {{name}}',
  'projectGroups.control.addToProject': '添加到项目',
  'projectGroups.control.addErrorTitle': '无法将该服务添加到项目',
  'projectGroups.control.toastAdded': '{{service}} 已加入 {{group}}',
  'projectGroups.control.choicesDescription':
    '将 {{service}} 与一起发布的服务归入同一项目，以共享变量并在同一总览中查看。',
  'projectGroups.control.newProjectWith': '用 {{service}} 新建项目…',
  'projectGroups.control.dialogTitle': '将 {{service}} 添加到项目',
  'projectGroups.switcher.ariaLabel':
    '{{service}}：切换到 {{group}} 中的其他服务',
  'projectGroups.switcher.title': '在 {{group}} 的 {{serviceCount}} 之间切换',
  'projectGroups.switcher.findPlaceholder': '在 {{group}} 中查找服务…',
  'projectGroups.switcher.groupHeading': '{{group}} 中的服务',
  'projectGroups.switcher.groupOverview': '{{group}} 总览',
  'projectGroups.switcher.addServices': '添加服务…',
  'projectGroups.picker.loadErrorFallback': '无法加载服务列表。',
  'projectGroups.picker.filterPlaceholder': '筛选服务…',
  'projectGroups.picker.filterAria': '筛选服务',
  'projectGroups.picker.inOtherGroup':
    '当前属于 {{group}} · 勾选后将移动到此项目',
  'projectGroups.picker.noMatch': '没有匹配“{{query}}”的服务。',
  'projectGroups.picker.selectedPrefix': '已选 {{count}} 项 · ',
  'projectGroups.picker.truncatedCount':
    '当前显示 {{total}} 个服务中的 {{shown}} 个。输入关键词以查找其余服务。',
  'projectGroups.picker.matchingCount.one': '匹配 {{count}} 个服务',
  'projectGroups.picker.matchingCount.other': '匹配 {{count}} 个服务',
  'projectGroups.addServices.itemErrorFallback': '无法添加',
  'projectGroups.addServices.toastAdded.one':
    '已将 {{count}} 个服务添加到 {{group}}',
  'projectGroups.addServices.toastAdded.other':
    '已将 {{count}} 个服务添加到 {{group}}',
  'projectGroups.addServices.title': '向 {{group}} 添加服务',
  'projectGroups.addServices.description':
    '添加的服务将在下次部署时继承此项目的共享变量，但服务自身的同名变量仍优先。',
  'projectGroups.addServices.emptyAllAdded': '所有服务都已在此项目中。',
  'projectGroups.addServices.emptyNoneYet':
    '暂无服务。可在下方创建一个新服务，创建后会自动加入此项目。',
  'projectGroups.addServices.createPromptBefore': '需要新建服务？',
  'projectGroups.addServices.createLink': '创建服务',
  'projectGroups.addServices.createPromptAfter':
    '，创建完成后将自动添加到 {{group}}。',
  'projectGroups.addServices.submitCount.one': '添加 {{count}} 个服务',
  'projectGroups.addServices.submitCount.other': '添加 {{count}} 个服务',
  'projectGroups.join.noGroupSelected': '未选择任何项目。',
  'projectGroups.join.errorFallback': '无法将该服务添加到项目。',
  'projectGroups.join.defaultGroupName': '该项目',
  'projectGroups.join.defaultServiceName': '该服务',
  'projectGroups.join.failedTitle':
    '{{service}} 已创建，但未能添加到 {{group}}',
  'projectGroups.join.toastAdded': '已将 {{service}} 添加到 {{group}}',
  'projectGroups.join.failedDescBeforeDeploy':
    '尚未触发部署：首次部署需等待服务加入项目后再开始，以确保带上项目的共享变量。你可以重试加入并部署，或直接打开该服务页面手动部署。',
  'projectGroups.join.failedDescStandalone':
    '该服务已成功创建并可独立运行。你可以重试加入，或稍后在项目的「添加服务」菜单中添加它。',
  'projectGroups.join.openService': '打开 {{service}}',

  // Group services panel
  'groupServices.description': '每个服务仍保留各自独立的部署、域名和设置。',
  'groupServices.emptyTitle': '此项目暂无服务',
  'groupServices.emptyDescription':
    '添加一起发布的服务，例如前端、API 和后台任务。',
  'groupServices.loadErrorTitle': '无法加载服务列表',
  'groupServices.loadErrorFallback': '请检查网络连接后重试。',
  'groupServices.partialMissingPrefix.one':
    '此项目中还有 {{count}} 个服务未能完整加载：',
  'groupServices.partialMissingPrefix.other':
    '此项目中还有 {{count}} 个服务未能完整加载：',
  'groupServices.visitTitle': '打开 {{label}}',
  'groupServices.visitAria': '在新窗口中打开 {{name}}（{{label}}）',
  'groupServices.databases.truncatedNote':
    '仅检查了前 {{limit}} 个服务，因此此列表可能不完整。',
  'groupServices.databases.description':
    '已关联到此项目中至少一个服务的数据库。可在任意服务的「数据库」标签页关联或创建数据库。',
  'groupServices.databases.failedEmpty.one':
    '无法加载 {{count}} 个服务的已关联数据库。',
  'groupServices.databases.failedEmpty.other':
    '无法加载 {{count}} 个服务的已关联数据库。',
  'groupServices.databases.truncatedEmpty':
    '前 {{limit}} 个服务均未关联数据库。',
  'groupServices.databases.empty': '这些服务尚未关联任何数据库。',
  'groupServices.databases.usedBy': '使用方：{{services}}',
  'groupServices.databases.failedPartial.one':
    '无法加载 {{count}} 个服务的关联信息，因此此列表可能不完整。',
  'groupServices.databases.failedPartial.other':
    '无法加载 {{count}} 个服务的关联信息，因此此列表可能不完整。',

  // Group settings panel
  'groupSettings.nav.general': '常规',
  'groupSettings.nav.repository': 'Git 仓库',
  'groupSettings.nav.routes': '路径路由',
  'groupSettings.nav.services': '服务',
  'groupSettings.removeService.errorTitle': '无法从项目中移除该服务',
  'groupSettings.removeService.toastSuccess': '{{name}} 现已转为独立服务',
  'groupSettings.removeService.resourceType': '服务',
  'groupSettings.removeService.confirmLabel': '从项目中移除',
  'groupSettings.removeService.consequences':
    '该服务将离开 {{groupName}} 并转为独立服务，在下次部署时停止接收此项目的共享变量。',
  'groupSettings.deleteGroup.errorTitle': '无法删除该项目',
  'groupSettings.deleteGroup.toastSuccess':
    '已删除项目“{{name}}”，其下服务现已转为独立服务',
  'groupSettings.deleteGroup.consequencesServices':
    '其包含的 {{serviceCount}} 将继续运行并转为独立服务。',
  'groupSettings.deleteGroup.consequencesVars.one':
    '其 {{count}} 个共享变量将被删除，各服务在下次部署时将不再接收该变量。',
  'groupSettings.deleteGroup.consequencesVars.other':
    '其 {{count}} 个共享变量将被删除，各服务在下次部署时将不再接收这些变量。',
  'groupSettings.deleteGroup.consequencesNoVars': '该项目没有共享变量。',
  'groupSettings.deleteGroup.summaryServices':
    '其包含的 {{serviceCount}} 将作为独立服务继续运行，不会重新部署或删除任何服务。',
  'groupSettings.deleteGroup.summaryNoServices': '该项目当前没有服务。',
  'groupSettings.deleteGroup.summaryVars.one':
    '其 {{count}} 个共享变量将被删除。',
  'groupSettings.deleteGroup.summaryVars.other':
    '其 {{count}} 个共享变量将被删除。',
  'groupSettings.deleteGroup.button': '删除项目',
  'groupSettings.deleteGroup.resourceType': '项目',
  'groupSettings.services.description':
    '移除服务后会使其转为独立服务。该服务会继续运行，并在下次部署时停止接收此项目的共享变量。',
  'groupSettings.services.empty': '此项目中没有服务。',
  'groupSettings.services.removeButton': '移除',
  'groupSettings.sections.identity': '项目信息',
  'groupSettings.sections.repository': '仓库',
  'groupSettings.sections.servicesCount': '服务（{{count}}）',
  'groupSettings.identity.validation.nameRequired': '请输入项目名称。',
  'groupSettings.identity.validation.slugRequired': '请输入项目路径标识。',
  'groupSettings.identity.toastUpdated': '项目已更新',
  'groupSettings.identity.errorFallback': '无法更新该项目。',
  'groupSettings.identity.description':
    '重命名会更改此项目的访问路径，其下服务仍保留各自的名称和 URL。',
  'groupSettings.identity.slugLabel': '路径标识（Slug）',
  'groupSettings.identity.slugHint': '用于控制台访问路径：{{path}}',
  'groupSettings.repository.description':
    '跟随此仓库的服务将从该仓库和分支各自的目录部署。在此更改后，所有跟随服务都会同步更新。',
  'groupSettings.repository.publicHint': '· 公开仓库，手动触发部署',
  'groupSettings.repository.viaProvider':
    '· 通过 {{provider}} 账号 {{account}}',
  'groupSettings.repository.viaAccount': '· 通过账号 {{account}}',
  'groupSettings.repository.changeButton': '更换',
  'groupSettings.repository.disconnectButton': '断开连接',
  'groupSettings.repository.connectionRemoved':
    '该仓库的 Git 连接已被移除，无法从此更新服务。请选择「更换」以重新连接。',
  'groupSettings.repository.noFollowers': '目前还没有服务跟随此仓库。',
  'groupSettings.repository.followersCount':
    '{{serviceCount}}中有 {{followers}} 个跟随此仓库。',
  'groupSettings.repository.seeEachService': '查看各服务',
  'groupSettings.repository.emptyPrefix':
    '尚未连接仓库。正在使用 Monorepo？连接仓库即可将其中的应用（例如 ',
  'groupSettings.repository.emptyAnd': ' 和 ',
  'groupSettings.repository.emptySuffix':
    '）添加为服务，并在一处统一修改它们的分支。',
  'groupSettings.repository.connectButton': '连接仓库',

  // Group shared & inherited variables
  'groupVars.remove.errorTitle': '无法移除该变量',
  'groupVars.remove.toastSuccess':
    '已移除 {{key}}，各服务将在下次部署时不再注入该变量',
  'groupVars.remove.resourceType': '共享变量',
  'groupVars.remove.confirmLabel': '移除变量',
  'groupVars.remove.consequences':
    '{{groupName}} 中的服务将在下次部署时停止接收该变量。正在运行的部署在此之前会保持当前值。',
  'groupVars.title': '共享变量',
  'groupVars.description':
    '{{name}} 中的每个服务都会在下次部署时接收这些变量。若服务自身定义了同名变量，将优先使用服务自身的值，因此这里适合存放真正共享的配置（例如 API 基础地址或日志级别）。',
  'groupVars.addButton': '添加变量',
  'groupVars.loadErrorTitle': '无法加载共享变量',
  'groupVars.emptyTitle': '暂无共享变量',
  'groupVars.emptyPrefix': '例如，只需在此设置一次 ',
  'groupVars.emptySuffix': '，而不必在全部 {{count}} 个服务上重复配置。',
  'groupVars.addFirstButton': '添加第一个变量',
  'groupVars.uncheckedBanner.one':
    '无法读取 {{count}} 个服务的变量，因此未显示其覆盖情况。',
  'groupVars.uncheckedBanner.other':
    '无法读取 {{count}} 个服务的变量，因此未显示其覆盖情况。',
  'groupVars.allEnvironments': '所有环境',
  'groupVars.secretBadge': '密文',
  'groupVars.previewsBadge': '预览环境',
  'groupVars.emptyValue': '空值',
  'groupVars.actions.changeValue': '修改值',
  'groupVars.applies.overridden.one':
    '已被 {{services}} 覆盖（其自身设置了 {{key}}）',
  'groupVars.applies.overridden.other':
    '已被 {{services}} 覆盖（其自身设置了 {{key}}）',
  'groupVars.applies.withUnchecked.one':
    '适用于 {{count}} 个服务（除非未检查的 {{unchecked}} 个服务中自行设置了 {{key}}）',
  'groupVars.applies.withUnchecked.other':
    '适用于 {{count}} 个服务（除非未检查的 {{unchecked}} 个服务中自行设置了 {{key}}）',
  'groupVars.applies.all.one': '适用于全部 {{count}} 个服务',
  'groupVars.applies.all.other': '适用于全部 {{count}} 个服务',
  'groupVars.form.validation.keyRequired': '请输入变量名称。',
  'groupVars.form.toastAdded': '已添加 {{key}}，各服务将在下次部署时生效',
  'groupVars.form.toastUpdated': '已更新 {{key}}，各服务将在下次部署时生效',
  'groupVars.form.errorFallback': '无法保存该变量。',
  'groupVars.form.addTitle': '添加共享变量',
  'groupVars.form.editTitle': '修改 {{key}}',
  'groupVars.form.description':
    '将在各服务下次部署时生效。自行设置了同名变量的服务会保留其自身的值。',
  'groupVars.form.keyLabel': '变量名',
  'groupVars.form.valueLabel': '变量值',
  'groupVars.form.keepSecretPlaceholder': '留空以保持当前密文不变',
  'groupVars.form.environmentsLabel': '适用环境',
  'groupVars.form.onlyEnvironment': '仅 {{slug}}',
  'groupVars.form.scopeImmutableHint': '如需更改适用环境，请移除后重新添加。',
  'groupVars.form.includeInPreviewLabel': '包含在预览环境中',
  'groupVars.form.includeInPreviewHint':
    'Pull Request 的预览部署也将接收此变量。',
  'groupVars.form.secretHint':
    '仅可写入：保存后包括你在内的任何人都无法再次查看其明文。',
  'groupVars.form.saving': '保存中…',
  'groupVars.inherited.loadError':
    '无法加载此服务从所属项目继承的变量，因此下方列表可能不包含其实际接收的全部变量。',
  'groupVars.inherited.standalonePromptBefore': '正在多个服务上配置相同的值？',
  'groupVars.inherited.standalonePromptAfter': '，即可一次配置、全部共享。',
  'groupVars.inherited.emptyPrompt':
    '正在 {{groupName}} 的每个服务上配置相同的值？',
  'groupVars.inherited.addLink': '添加共享变量',
  'groupVars.inherited.fromProjectPrefix': '继承自项目',
  'groupVars.inherited.manageLink': '管理共享变量',
  'groupVars.inherited.overriddenByOwn': '已被此服务自身的 {{key}} 覆盖',
  'groupVars.inherited.footerHint':
    '若变量名相同，下方服务自身的变量优先。共享变量的变更将在下次部署时生效。',

  // Group path routes
  'groupRoutes.validation.sourceRequired': '请选择提供域名并转发该路径的服务。',
  'groupRoutes.validation.targetRequired': '请选择承接该路径流量的目标服务。',
  'groupRoutes.validation.prefixRequired': '请输入要路由的路径，例如 /api。',
  'groupRoutes.remove.errorTitle': '无法移除该路由',
  'groupRoutes.remove.toastSuccess': '{{source}} 已恢复自行处理 {{prefix}}',
  'groupRoutes.remove.resourceType': '路由',
  'groupRoutes.remove.confirmLabel': '移除路由',
  'groupRoutes.remove.consequences':
    '访问 {{source}} 域名下 {{prefix}} 的请求将立即停止转发至 {{target}}，改为由 {{source}} 自行响应。调用该路径的客户端可能会开始报错。',
  'groupRoutes.remove.aria': '移除路由 {{prefix}}',
  'groupRoutes.add.toastSuccess':
    '{{source}} 现已将 {{prefix}} 转发至 {{target}}',
  'groupRoutes.add.errorFallback': '无法添加该路由。',
  'groupRoutes.descriptionIntroPrefix': '将一个服务域名下的特定路径（例如 ',
  'groupRoutes.descriptionIntroSuffix':
    '）交由另一个服务处理，例如将前端域名下的该路径转发给 API 服务。各环境会路由至目标服务的同名环境（预览环境按相同分支匹配），各服务也仍保留各自域名。',
  'groupRoutes.descriptionSecurity':
    '被路由的请求应用的是目标服务的安全防护（密码保护、攻击防护模式、限流），而非源服务的策略；如需保护，请直接在目标 API 服务上配置。',
  'groupRoutes.loadingAria': '正在加载路由',
  'groupRoutes.loadErrorFallback': '无法加载路由。',
  'groupRoutes.needTwoServices':
    '路径路由用于连接此项目中的两个服务。请先添加第二个服务（例如在前端之外添加 API 服务），再在它们之间配置路径路由。',
  'groupRoutes.form.sourceLabel': '来源服务域名',
  'groupRoutes.form.servicePlaceholder': '选择服务',
  'groupRoutes.form.pathLabel': '路径',
  'groupRoutes.form.targetLabel': '转发至目标服务',
  'groupRoutes.form.stripPrefixStart': '转发前移除路径前缀（',
  'groupRoutes.form.stripPrefixMiddle': ' 到达目标服务时变为 ',
  'groupRoutes.form.stripPrefixEnd': '）',
  'groupRoutes.form.adding': '添加中…',
  'groupRoutes.form.addButton': '添加路由',
  'groupRoutes.prefixRemoved': '已移除前缀',
  'groupRoutes.summary.description':
    '将一个服务域名下的路径交由另一个服务响应。',
  'groupRoutes.summary.manage': '管理',
  'groupRoutes.summary.emptyBeforeCode':
    '每个服务目前仅在各自域名上响应。前端需要调用同源的 ',
  'groupRoutes.summary.emptyAfterCode': '？',
  'groupRoutes.summary.emptyLink': '将其路由至 API 服务',
  'groupRoutes.summary.emptyAfterLink': '，而无需配置 CORS 或额外域名。',
  'groupRoutes.addresses.noEnvYet': '在 {{source}} 创建环境后生效。',
  'groupRoutes.addresses.noAddressYet': '{{slug}}（暂无访问地址）',
  'groupRoutes.addresses.noMatchingTarget': '→ 未找到匹配的 {{target}} 环境',
  'groupRoutes.addresses.notDeployed502':
    '在 {{target}} 部署到 {{slug}} 之前将返回 502',

  // Group databases page
  'groupDatabases.provisioning.custom': '自定义数据库',
  'groupDatabases.provisioning.project': '按服务隔离',
  'groupDatabases.provisioning.projectEnvironment': '按环境隔离',
  'groupDatabases.link.errorTitle': '关联数据库到服务失败',
  'groupDatabases.link.toastLoading': '正在将 {{database}} 关联到 {{app}}…',
  'groupDatabases.link.toastSuccess': '已将 {{database}} 关联到 {{app}}',
  'groupDatabases.unlink.errorTitle': '取消关联数据库失败',
  'groupDatabases.unlink.toastLoading':
    '正在取消 {{database}} 与 {{app}} 的关联…',
  'groupDatabases.unlink.toastSuccess': '已取消 {{database}} 与 {{app}} 的关联',
  'groupDatabases.unlink.verb': '取消关联',
  'groupDatabases.unlink.resourceType': '数据库服务',
  'groupDatabases.unlink.consequences':
    '{{app}} 将停止接收连接变量，正在运行的应用会在下次部署后失去访问权限。数据库本身、数据及其与其他服务的关联都会保留。',
  'groupDatabases.usedCount.one': '此项目的服务正在使用 {{count}} 个数据库。',
  'groupDatabases.usedCount.other': '此项目的服务正在使用 {{count}} 个数据库。',
  'groupDatabases.createButton': '创建数据库',
  'groupDatabases.targetPickerLabel': '将数据库添加到',
  'groupDatabases.targetPickerAria': '选择要添加数据库的服务',
  'groupDatabases.linkedHeading': '已关联',
  'groupDatabases.emptyTitle': '尚未关联数据库',
  'groupDatabases.emptyDescription': '在下方关联已有数据库或创建一个新数据库。',
  'groupDatabases.createNewHeading': '创建新数据库',
  'groupDatabases.createHeading': '创建数据库',
  'groupDatabases.createDescription':
    '选择数据库类型以配置新数据库，并自动关联到 {{target}}。',
  'groupDatabases.row.ariaLabel': '{{name}}，使用方：{{services}}',
  'groupDatabases.row.clusterSuffix': ' · 集群',
  'groupDatabases.row.usedByAria': '使用方',
  'groupDatabases.row.memLabel': '内存',
  'groupDatabases.row.browse': '浏览',
  'groupDatabases.row.viewDetails': '查看详情',
  'groupDatabases.row.browseData': '浏览数据',
  'groupDatabases.row.restore': '恢复…',
  'groupDatabases.row.linkTo': '关联到',
  'groupDatabases.row.unlinkFrom': '取消关联自',
  'groupDatabases.existing.heading': '关联已有数据库',
  'groupDatabases.existing.loadErrorTitle': '无法加载此服务器上的数据库',
  'groupDatabases.existing.loadErrorDesc': '上方已关联的数据库不受影响。',
  'groupDatabases.existing.description':
    '关联后，{{target}} 将从下次部署起自动获取该数据库的连接配置。',
  'groupDatabases.existing.searchAria': '搜索已有数据库',
  'groupDatabases.existing.searchPlaceholder': '按名称或数据库类型搜索…',
  'groupDatabases.existing.noMatch': '没有匹配搜索条件的数据库。',
  'groupDatabases.existing.linkTitle': '将 {{database}} 关联到 {{target}}',
  'groupDatabases.existing.linkButton': '关联',
  'groupDatabases.existing.moreCount': '还有 {{count}} 个，请通过搜索查找。',

  // Group scoped pages (deployments, domains, backups, observe)
  'groupScoped.serverWide.databasesLabel': '全部数据库',
  'groupScoped.serverWide.databasesTitle': '此服务器上的全部数据库',
  'groupScoped.serverWide.domainsLabel': '全部域名',
  'groupScoped.serverWide.domainsTitle': '此服务器上的全部域名',
  'groupScoped.serverWide.backupsLabel': '全部备份',
  'groupScoped.serverWide.backupsTitle': '此服务器上的全部备份',
  'groupScoped.notApplicable.deployments.title': '此项目中的服务均不在此部署',
  'groupScoped.notApplicable.deployments.description':
    '这些服务仅用于监控并在其他位置运行。添加应用或静态站点后即可通过 Web.Casa 部署。',
  'groupScoped.notApplicable.domains.title':
    '此项目中的服务均不在此配置自定义域名',
  'groupScoped.notApplicable.domains.description':
    '这些服务仅用于监控，其域名在运行所在位置管理。添加应用或静态站点后即可绑定自定义域名。',
  'groupScoped.notApplicable.databases.title': '此项目中的服务均无法关联数据库',
  'groupScoped.notApplicable.databases.description':
    '数据库仅可关联到应用服务。静态站点和监控服务没有可连接数据库的运行进程。添加应用后即可关联数据库。',
  'groupScoped.notApplicable.addService': '添加服务',
  'groupScoped.noun.deployments': '部署记录',
  'groupScoped.noun.domains': '域名',
  'groupScoped.noun.backups': '备份',
  'groupScoped.noun.databases': '数据库',
  'groupScoped.fanout.services': '服务',
  'groupScoped.fanout.servicesOrDatabases': '服务或数据库',
  'groupScoped.loadingAria': '正在加载{{noun}}',
  'groupScoped.incompleteEmptyTitle': '无法完整读取此项目的{{noun}}',
  'groupScoped.incompletePartialTitle': '此列表可能不完整',
  'groupScoped.failedRequests.one':
    '读取此项目{{noun}}时有 {{count}} 个请求失败。',
  'groupScoped.failedRequests.other':
    '读取此项目{{noun}}时有 {{count}} 个请求失败。',
  'groupScoped.truncatedEmpty':
    '仅包含前 {{limit}} 个{{fanoutOf}}，且它们没有{{noun}}。',
  'groupScoped.truncatedPartial': '仅包含前 {{limit}} 个{{fanoutOf}}。',
  'groupScoped.table.status': '状态',
  'groupScoped.table.environment': '环境',
  'groupScoped.table.commit': '提交',
  'groupScoped.table.started': '开始时间',
  'groupScoped.table.domain': '域名',
  'groupScoped.table.database': '数据库',
  'groupScoped.table.state': '状态',
  'groupScoped.table.destination': '目标位置',
  'groupScoped.table.size': '大小',
  'groupScoped.deployments.title': '部署',
  'groupScoped.deployments.description': '此项目各服务的近期部署记录。',
  'groupScoped.deployments.emptyTitle': '此项目暂无部署记录',
  'groupScoped.deployments.emptyDescription':
    '部署其中一个服务后即可在此查看。',
  'groupScoped.deployments.rowAria': '{{service}} 的部署 #{{id}}',
  'groupScoped.deployments.footerHint':
    '此处展示各服务的最新部署记录，完整历史可在对应服务的「部署」页面查看。',
  'groupScoped.domains.description': '此项目各服务的自定义域名。',
  'groupScoped.domains.emptyTitle': '此项目暂无自定义域名',
  'groupScoped.domains.emptyDescription': '域名按环境添加到具体服务上。',
  'groupScoped.domains.addTitle': '为 {{service}} 添加域名',
  'groupScoped.domains.addButton': '添加域名',
  'groupScoped.backups.description': '此项目所用数据库的近期备份记录。',
  'groupScoped.backups.emptyNoDbsTitle': '此项目的服务尚未关联数据库',
  'groupScoped.backups.emptyNoBackupsTitle': '此项目的数据库暂无备份记录',
  'groupScoped.backups.emptyDescription': '备份计划在各数据库详情页单独配置。',
  'groupScoped.observe.notEnabledTitle': 'Web.Casa 中未启用',
  'groupScoped.observe.notEnabledDescription':
    '请在 {{group}} 下的各个服务页面中查看运行日志和请求日志。',
} as const satisfies Record<keyof typeof enProjectGroupsCore, string>
