// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enProjectEnvVars } from '../en/projectEnvVars'

export const zhCNProjectEnvVars = {
  'projectEnvSchema.keyRequired': '变量名不能为空',
  'projectEnvSchema.keyInvalid':
    '仅可使用字母、数字和下划线，且名称不能以数字开头',
  'projectEnvSchema.secretValueRequired': '机密变量必须填写值',
  'projectEnvSchema.duplicateKey': '{{key}} 已定义，请勿重复',

  'importEnvDialog.defaultTitle': '导入环境变量',
  'importEnvDialog.defaultDescription':
    '上传 .env 文件或粘贴其内容，一次批量导入多个变量。',
  'importEnvDialog.toast.noValidInFile': '文件中未找到有效的环境变量',
  'importEnvDialog.toast.noValid': '未找到有效的环境变量',
  'importEnvDialog.toast.pasteRequired': '请粘贴或上传 .env 文件内容',
  'importEnvDialog.toast.foundOne': '已解析 {{count}} 个环境变量',
  'importEnvDialog.toast.foundOther': '已解析 {{count}} 个环境变量',
  'importEnvDialog.toast.selectOneVariable': '请至少选择一个要导入的变量',
  'importEnvDialog.toast.selectOneEnvironment': '请至少选择一个目标环境',
  'importEnvDialog.uploadLabel': '上传 .env 文件',
  'importEnvDialog.orPaste': '或粘贴内容',
  'importEnvDialog.contentLabel': '.env 文件内容',
  'importEnvDialog.parseContent': '解析内容',
  'importEnvDialog.selectHeading': '选择要导入的变量（{{selected}}/{{total}}）',
  'importEnvDialog.deselectAll': '取消全选',
  'importEnvDialog.selectAll': '全选',
  'importEnvDialog.alreadyExists': '已存在',
  'importEnvDialog.targetEnvironments': '目标环境',
  'importEnvDialog.cancel': '取消',
  'importEnvDialog.importing': '正在导入...',
  'importEnvDialog.importOne': '导入 {{count}} 个变量',
  'importEnvDialog.importOther': '导入 {{count}} 个变量',

  // Redeploy prompt after variable/secret changes
  'projectEnvVars.redeploy.appliesNextDeploy': '将在下次部署时生效。',
  'projectEnvVars.redeploy.uploadSourceNow':
    '将在下次部署时生效。重新上传源码即可立即生效。',
  'projectEnvVars.redeploy.otherSourcesRequired':
    '将在下次部署时生效。当前运行的是上传的归档包，而此服务仅在设置中开启“其他来源”时才接受上传。请先开启该选项（或联系管理员开启），然后重新上传源码以立即生效。',
  'projectEnvVars.redeploy.singleEnvNow':
    '将在下次部署时生效。重新部署 {{name}} 即可立即生效。',
  'projectEnvVars.redeploy.multiEnvNow':
    '将在下次部署时生效。重新部署 {{count}} 个环境（{{names}}）即可立即生效。',
  'projectEnvVars.redeploy.action': '重新部署',
  'projectEnvVars.redeploy.failedToStart': '启动重新部署失败：{{reason}}',
  'projectEnvVars.redeploy.unknownError': '未知错误',
  'projectEnvVars.redeploy.summaryFailed':
    '{{environment}} 重新部署失败：{{reason}}',
  'projectEnvVars.redeploy.summaryRedeployingOne':
    '正在重新部署 {{environment}}',
  'projectEnvVars.redeploy.summaryRedeployingOther':
    '正在重新部署 {{count}} 个环境',
  'projectEnvVars.redeploy.summarySkipped':
    '{{environment}} 未重新部署：{{reason}}',
  'projectEnvVars.redeploy.summaryNothing': '没有需要重新部署的环境',
  'projectEnvVars.redeploy.summarySeparator': '。',
  'projectEnvVars.redeploy.skipUnknownImage': '镜像引用未知',
  'projectEnvVars.redeploy.skipMissingStaticBundle': '静态资源包已不存在',
  'projectEnvVars.redeploy.skipUploadedArchive':
    '该部署来自上传的归档包，请重新上传',
  'projectEnvVars.redeploy.skipNoReusableSource': '没有可用于重新构建的来源',

  // Environment variable details & page
  'projectEnvVars.details.badgeSecret': '机密',
  'projectEnvVars.details.badgeRegular': '普通',
  'projectEnvVars.details.valueLabel': '值',
  'projectEnvVars.details.environmentsLabel': '环境',
  'projectEnvVars.details.environmentsNone': '无',

  'projectEnvVars.page.backToList': '环境变量',
  'projectEnvVars.page.back': '返回',
  'projectEnvVars.page.loading': '正在加载变量…',
  'projectEnvVars.page.loadError': '无法加载此变量。',
  'projectEnvVars.page.retry': '重试',
  'projectEnvVars.page.notFoundTitle': '未找到该变量',
  'projectEnvVars.page.notFoundDescription':
    '该变量可能已被删除，或不属于当前服务。',
  'projectEnvVars.page.backButton': '返回环境变量列表',

  // Reveal & value modal
  'projectEnvVars.reveal.failedTitle': '查看 {{name}} 失败',
  'projectEnvVars.reveal.secretWriteOnly': '机密 · 仅写入',
  'projectEnvVars.reveal.revealing': '正在显示…',
  'projectEnvVars.reveal.hideAria': '隐藏 {{name}}',
  'projectEnvVars.reveal.revealAria': '显示 {{name}}',
  'projectEnvVars.reveal.hideTitle': '隐藏值',
  'projectEnvVars.reveal.revealTitle': '显示值（记录审计日志）',
  'projectEnvVars.reveal.revealedAudited': '已显示 · 已记录审计日志',
  'projectEnvVars.reveal.revealToViewAudited': '点击显示以查看 · 记录审计日志',

  'projectEnvVars.value.empty': '（空值）',
  'projectEnvVars.value.viewFullAria': '查看 {{name}} 完整值',
  'projectEnvVars.value.dialogDescription': '完整明文值，保留原始换行符。',
  'projectEnvVars.value.regionAria': '完整值',
  'projectEnvVars.value.copyLabel': '复制 {{name}} 的值',

  // Secret suggestion badge
  'projectEnvVars.secretSuggestion.convertError': '将 {{key}} 转为机密失败',
  'projectEnvVars.secretSuggestion.dismissError': '忽略 {{key}} 的安全建议失败',
  'projectEnvVars.secretSuggestion.dismissedTitle': '已不再标记 {{key}}',
  'projectEnvVars.secretSuggestion.dismissedDescription':
    '如果其值发生更改，系统会重新检测并提示。',
  'projectEnvVars.secretSuggestion.compactAria':
    '{{key}} 看起来像凭据：是否存为机密？',
  'projectEnvVars.secretSuggestion.compactTitle':
    '看起来像凭据：是否存为机密？',
  'projectEnvVars.secretSuggestion.badgeAria': '{{key}} 看起来像凭据',
  'projectEnvVars.secretSuggestion.badgeLabel': '存为机密？',
  'projectEnvVars.secretSuggestion.popoverBody':
    '当前任何有权编辑此项目变量的人都可以查看其明文值。转为机密后，该值将变为只写模式，无法再次查看。',
  'projectEnvVars.secretSuggestion.notSecretButton': '不是机密',
  'projectEnvVars.secretSuggestion.storeAsSecretButton': '存为机密',
  'projectEnvVars.secretSuggestion.confirmTitle': '将 {{key}} 转为机密？',
  'projectEnvVars.secretSuggestion.confirmBody1':
    '当前值会被保留，但转为只写后任何人都无法再次查看、复制或导出。如需改回普通变量，必须删除后重新创建。',
  'projectEnvVars.secretSuggestion.confirmBody2':
    '如果该值可能已经泄露，请先在签发方轮换凭据，再将新值更新到此机密中。',
  'projectEnvVars.secretSuggestion.cancel': '取消',
  'projectEnvVars.secretSuggestion.converting': '正在转换…',
  'projectEnvVars.secretSuggestion.convertButton': '转为机密',

  // Environment variables settings page
  'projectEnvVars.title': '环境变量',
  'projectEnvVars.description': '管理各环境的变量值与自动凭据检查。',
  'projectEnvVars.envChip.deletedTitle': '{{name}}（已删除）',
  'projectEnvVars.row.revealTitle': '点击显示（会记入审计日志）',
  'projectEnvVars.row.secretWriteOnlyTitle': '仅写入：机密值永不显示',
  'projectEnvVars.row.selectAria': '选择 {{key}}',
  'projectEnvVars.row.viewDetailsAria': '查看 {{key}} 详情',
  'projectEnvVars.row.secretBadgeTitle': '敏感值 — 仅写入',
  'projectEnvVars.row.overridesService': '覆盖 {{service}}',
  'projectEnvVars.row.actionsAria': '{{key}} 的操作',
  'projectEnvVars.row.edit': '编辑',
  'projectEnvVars.row.delete': '删除',

  'projectEnvVars.envBadges.moreCount': '+{{count}} 项',
  'projectEnvVars.envBadges.deletedCount': '{{count}} 个已删除',
  'projectEnvVars.envBadges.preview': '预览',
  'projectEnvVars.envBadges.showAllAria':
    '显示 {{key}} 的全部 {{count}} 个环境',
  'projectEnvVars.envBadges.linkedOne': '{{key}} 已关联到 {{count}} 个环境',
  'projectEnvVars.envBadges.linkedOther': '{{key}} 已关联到 {{count}} 个环境',
  'projectEnvVars.envBadges.alsoPreview':
    '通过“包含在预览环境中”，该变量也会应用于当前及未来的所有预览环境。',
  'projectEnvVars.envBadges.groupDeleted': '已删除',
  'projectEnvVars.envBadges.deletedDescription':
    '这些关联不会被任何部署使用。保留关联是为了在环境恢复时自动还原该变量。',

  'projectEnvVars.envPicker.filterPlaceholder': '筛选环境',
  'projectEnvVars.envPicker.groupStable': '环境',
  'projectEnvVars.envPicker.groupPreview': '预览环境',
  'projectEnvVars.envPicker.empty': '此项目尚无环境。',
  'projectEnvVars.envPicker.selectedCount': '已选 {{selected}} / {{total}} 个',
  'projectEnvVars.envPicker.selectShown': '选择已显示的 {{count}} 个',
  'projectEnvVars.envPicker.selectAll': '全选',
  'projectEnvVars.envPicker.clearShown': '清除已显示',
  'projectEnvVars.envPicker.clear': '清空',
  'projectEnvVars.envPicker.noMatch': '没有匹配“{{query}}”的环境。',

  'projectEnvVars.deleteConsequences.activeOn':
    '当前生效于 {{environments}}。运行中的部署会保留旧值，直到重新部署。',
  'projectEnvVars.deleteConsequences.default':
    '运行中的部署会保留旧值，直到重新部署。',

  'projectEnvVars.toast.createError': '创建环境变量失败',
  'projectEnvVars.toast.created': '已创建 {{key}}',
  'projectEnvVars.toast.updateError': '更新环境变量失败',
  'projectEnvVars.toast.updated': '已更新 {{key}}',
  'projectEnvVars.toast.deleteError': '删除环境变量失败',
  'projectEnvVars.toast.deleted': '已删除 {{key}}',
  'projectEnvVars.toast.convertedToSecret': '{{key}} 已转为机密',
  'projectEnvVars.toast.secretSuggestionDesc':
    '已在列表中标记：您可以将其存为机密，若非敏感信息可忽略该提示。',
  'projectEnvVars.toast.importedOne': '成功导入 {{count}} 个变量',
  'projectEnvVars.toast.importedOther': '成功导入 {{count}} 个变量',
  'projectEnvVars.toast.importFailedOne': '{{count}} 个变量导入失败',
  'projectEnvVars.toast.importFailedOther': '{{count}} 个变量导入失败',
  'projectEnvVars.toast.deletedCountOne': '成功删除 {{count}} 个变量',
  'projectEnvVars.toast.deletedCountOther': '成功删除 {{count}} 个变量',
  'projectEnvVars.toast.deleteFailedCountOne': '{{count}} 个变量删除失败',
  'projectEnvVars.toast.deleteFailedCountOther': '{{count}} 个变量删除失败',

  'projectEnvVars.form.multilineLabel': '多行内容（如 .npmrc）',
  'projectEnvVars.form.includeInPreviewLabel': '包含在预览环境中',
  'projectEnvVars.form.cancel': '取消',

  'projectEnvVars.edit.title': '编辑环境变量：{{key}}',
  'projectEnvVars.edit.keepCurrentPlaceholder': '留空以保留当前值',
  'projectEnvVars.edit.secretHelp':
    '已存储的机密值无法查看。如需轮换请输入新值，留空则保留原值。',
  'projectEnvVars.edit.envChoicesUnavailable':
    '环境列表暂不可用，保存将保留当前的环境绑定。',
  'projectEnvVars.edit.deletedLinksOne':
    '同时关联了 1 个已删除的环境（{{names}}）。这些关联会保持不变，以便环境恢复时还原该变量；当前无部署使用它们。',
  'projectEnvVars.edit.deletedLinksOther':
    '同时关联了 {{count}} 个已删除的环境（{{names}}）。这些关联会保持不变，以便环境恢复时还原该变量；当前无部署使用它们。',
  'projectEnvVars.edit.includeInPreviewDesc': '自动将此变量添加到预览环境',
  'projectEnvVars.edit.convertToSecretLabel': '转为机密',
  'projectEnvVars.edit.convertToSecretActiveDesc':
    '保存后，{{key}} 将变为只写机密。如需改回普通变量，必须删除后重新创建。',
  'projectEnvVars.edit.convertToSecretDesc':
    '将此值设为只写。如需改回普通变量，需删除后重新创建。',
  'projectEnvVars.edit.save': '保存',

  'projectEnvVars.integration.fromPrefix': '来自',
  'projectEnvVars.integration.manageAria': '管理 {{service}}',

  'projectEnvVars.add.fillAllFields': '请填写所有必填项',
  'projectEnvVars.add.selectOneEnv': '请至少选择一个环境',
  'projectEnvVars.add.title': '添加环境变量',
  'projectEnvVars.add.description': '为您的服务添加新的环境变量。',
  'projectEnvVars.add.nameLabel': '变量名',
  'projectEnvVars.add.multilinePlaceholder': '输入多行值',
  'projectEnvVars.add.valuePlaceholder': '输入值',
  'projectEnvVars.add.optionalWithPreview': '（开启包含在预览环境中时可选）',
  'projectEnvVars.add.includeInPreviewDesc':
    '同时将此变量应用于当前和未来的预览环境。关闭则仅限于所选环境。',
  'projectEnvVars.add.summaryNoEnvs': '未选择现有环境。',
  'projectEnvVars.add.summarySelectedEnvs': '已选现有环境：{{names}}。',
  'projectEnvVars.add.summaryPreviewIncluded':
    '当前及未来的预览环境也将包含在内。',
  'projectEnvVars.add.summaryPreviewExcluded': '不包含其他及未来的预览环境。',
  'projectEnvVars.add.secretDesc':
    '保存后将无法查看机密明文值。此分类不可撤销，但仍可随时轮换新值。',
  'projectEnvVars.add.submit': '保存变量',
  'projectEnvVars.add.disabledReason':
    '环境列表暂不可用，请先重试加载环境后再添加变量。',
  'projectEnvVars.import.disabledReason':
    '环境列表暂不可用，请先重试加载环境后再导入变量。',

  'projectEnvVars.discovered.notConfigured': '未配置',
  'projectEnvVars.discovered.valueMissingLabel': '缺少值',
  'projectEnvVars.discovered.valueMissingDetail':
    '已在代码仓库中声明，但尚未在 Web.Casa 中配置。',
  'projectEnvVars.discovered.notAddedSrOnly': '未添加',

  'projectEnvVars.loadError': '无法加载 {{project}} 的环境变量。',
  'projectEnvVars.retryVariables': '重试加载变量',
  'projectEnvVars.hideAllValues': '隐藏全部值',
  'projectEnvVars.showAllValues': '显示全部值',
  'projectEnvVars.addButtonTitle': '添加变量 (N)',
  'projectEnvVars.addButton': '添加变量',
  'projectEnvVars.envMenuAria': '导入或以 .env 编辑',
  'projectEnvVars.importMenuTitle': '导入 .env',
  'projectEnvVars.importMenuDesc':
    '从文件或粘贴的文本中添加新变量，已存在的变量保持不变。',
  'projectEnvVars.rawEditorMenuTitle': '以 .env 格式编辑',
  'projectEnvVars.rawEditorMenuDesc':
    '以文本形式查看、复制或编辑单个环境的变量。删除某一行将移除对应变量。',

  'projectEnvVars.filter.hideTitle': '收起筛选',
  'projectEnvVars.filter.showTitle': '展开筛选',
  'projectEnvVars.filter.buttonSrOnly': '筛选',
  'projectEnvVars.filter.environmentLabel': '环境',
  'projectEnvVars.filter.selectEnvironmentPlaceholder': '选择环境',
  'projectEnvVars.filter.allEnvironments': '所有环境',
  'projectEnvVars.filter.selectedEnvironmentFallback': '已选环境',
  'projectEnvVars.filter.searchAria': '按变量名筛选环境变量',
  'projectEnvVars.filter.searchPlaceholder': '按变量名筛选…',
  'projectEnvVars.filter.checksLabel': '检查',
  'projectEnvVars.filter.allChecks': '全部检查',

  'projectEnvVars.checksLoadErrorBanner':
    '无法加载检查结果，暂时无法按检查状态筛选变量。',
  'projectEnvVars.environmentsLoadError':
    '无法加载 {{project}} 的环境列表。您仍可查看、编辑变量值或删除已保存的变量。请重试后再添加变量或调整环境。',
  'projectEnvVars.environmentsExplicitOnlySuffix':
    '当前仅显示显式绑定，预览环境继承暂不可用。',
  'projectEnvVars.retryEnvironments': '重试加载环境',
  'projectEnvVars.resolvedLoadError': '无法加载此环境的关联服务变量。',
  'projectEnvVars.retryResolved': '重试加载服务变量',
  'projectEnvVars.loadingServiceVariables': '正在加载服务变量…',

  'projectEnvVars.emptyTitle': '暂无环境变量',
  'projectEnvVars.emptyDescription': '添加环境变量以在不同环境中配置您的服务。',
  'projectEnvVars.importEnvFileButton': '导入 .env 文件',

  'projectEnvVars.bulk.selectedCount': '已选 {{count}} 项',
  'projectEnvVars.bulk.deleteSelected': '删除所选 {{count}} 项',
  'projectEnvVars.bulk.deleteConsequences':
    '将从其应用的所有环境中移除。运行中的部署会保留旧值，直到重新部署。',
  'projectEnvVars.bulk.noEnvironments': '无关联环境',

  'projectEnvVars.table.deselectAllAria': '取消全选环境变量',
  'projectEnvVars.table.selectAllAria': '全选环境变量',
  'projectEnvVars.table.colVariable': '变量',
  'projectEnvVars.table.colActions': '操作',
  'projectEnvVars.table.noMatchFilters': '没有符合当前筛选条件的变量。',
  'projectEnvVars.table.noMatchEnvSearch':
    '当前环境和搜索条件下没有匹配的变量。',
  'projectEnvVars.table.clearFilters': '清除筛选',

  'projectEnvVars.checks.unavailableLabel': '检查不可用',
  'projectEnvVars.checks.unavailableDetail':
    '无法加载检查结果，请打开变量详情重试。',
  'projectEnvVars.checks.loadingLabel': '正在加载检查',
  'projectEnvVars.checks.loadingDetail': '正在加载已配置的检查项。',

  'projectEnvVars.compare.sectionAria': '对比环境变量',
  'projectEnvVars.compare.heading': '对比环境',
  'projectEnvVars.compare.description':
    '列出在一个环境中存在但在另一个环境中缺失的变量名（包含预览环境继承）。',
  'projectEnvVars.compare.firstEnvAria': '第一个对比环境',
  'projectEnvVars.compare.secondEnvAria': '第二个对比环境',
  'projectEnvVars.compare.missingCount': '缺失 {{count}} 项',
  'projectEnvVars.compare.noneMissing': '相对于 {{other}} 没有缺失的变量',

  // Raw .env editor
  'projectRawEnv.parse.expectedKeyValue': '格式应为 KEY=value',
  'projectRawEnv.parse.invalidKey': '“{{key}}” 不是有效的变量名',
  'projectRawEnv.parse.missingKey': '“=” 之前缺少变量名',
  'projectRawEnv.parse.unclosedDoubleQuote': '{{key}} 的值包含未闭合的双引号 "',
  'projectRawEnv.parse.trailingAfterDoubleQuote':
    '{{key}} 结束双引号 " 后存在多余文本',
  'projectRawEnv.parse.unclosedSingleQuote': "{{key}} 的值包含未闭合的单引号 '",
  'projectRawEnv.parse.trailingAfterSingleQuote':
    "{{key}} 结束单引号 ' 后存在多余文本",
  'projectRawEnv.parse.duplicateKey': '{{key}} 已在第 {{line}} 行定义',
  'projectRawEnv.plan.blockedEmptySecret':
    '{{key}} 是机密变量，不能设置为空值。请删除该行以保留其当前值。',
  'projectRawEnv.plan.everyPreviewEnvironment': '所有预览环境',
  'projectRawEnv.plan.previewEnvironments': '预览环境',
  'projectRawEnv.plan.blockedNotLoaded':
    '{{key}} 未加载到此编辑器中，因此保持不变。',
  'projectRawEnv.plan.blockedInheritedPreview':
    '{{key}} 会被所有预览环境继承。请先在列表中关闭其预览环境继承后再移除。',
  'projectRawEnv.plan.blockedLastEnvWithPreview':
    '{{key}} 仅绑定在此环境且同时应用于预览环境。请先在列表中关闭其预览环境继承后再移除。',
  'projectRawEnv.summarizeKeysMore': '{{keys}} 等另外 {{count}} 项',
  'projectRawEnv.apply.notRemovedEarlierFailed': '因先前有更改失败，未执行移除',

  'projectRawEnv.changeLabel.create': '新增',
  'projectRawEnv.changeLabel.update': '修改',
  'projectRawEnv.changeLabel.delete': '删除',
  'projectRawEnv.changeLabel.unbind': '从 {{environment}} 移除',
  'projectRawEnv.changeLabel.blocked': '未应用',
  'projectRawEnv.changeNote.replacesSecret': '将替换此只写机密的值。',
  'projectRawEnv.changeNote.alsoAffects': '同时也会更改 {{environments}}。',
  'projectRawEnv.changeNote.deleteOnlyHere': '仅绑定在此环境，因此将被删除。',
  'projectRawEnv.error.requestFailed': '请求失败',
  'projectRawEnv.error.requestFailedLower': '请求失败',
  'projectRawEnv.appliedOne': '已向 {{environment}} 应用 {{count}} 项更改',
  'projectRawEnv.appliedOther': '已向 {{environment}} 应用 {{count}} 项更改',
  'projectRawEnv.failedOne': '有 {{count}} 项更改未能应用',
  'projectRawEnv.failedOther': '有 {{count}} 项更改未能应用',
  'projectRawEnv.title': '以 .env 格式编辑',
  'projectRawEnv.descriptionPrefix': '以 ',
  'projectRawEnv.descriptionSuffix':
    ' 格式展示单个环境的全部变量。您可以直接复制，或在编辑并核对变更后再保存。打开编辑器会明文显示每个变量的值，且每次查看都会记入审计日志。',
  'projectRawEnv.environmentLabel': '环境',
  'projectRawEnv.thisEnvironment': '当前环境',
  'projectRawEnv.reviewSummaryOne':
    '将向 {{environment}} 应用 {{count}} 项更改。运行中的部署会保留当前值，直到重新部署。',
  'projectRawEnv.reviewSummaryOther':
    '将向 {{environment}} 应用 {{count}} 项更改。运行中的部署会保留当前值，直到重新部署。',
  'projectRawEnv.forbiddenTitle': '您的角色无权读取 {{environment}} 的变量值',
  'projectRawEnv.forbiddenPrefix':
    '您可以查看存在哪些变量，但以文本形式显示其值需要此项目的 ',
  'projectRawEnv.forbiddenOr': ' 或 ',
  'projectRawEnv.forbiddenSuffix':
    ' 权限。请联系项目或实例管理员调整您的角色。未显示也未修改任何内容。',
  'projectRawEnv.loadError':
    '无法加载 {{environment}} 的变量值：{{reason}}。未修改任何内容。',
  'projectRawEnv.retry': '重试',
  'projectRawEnv.loadingAria': '正在加载变量值',
  'projectRawEnv.textareaAria': '{{environment}} 的环境变量',
  'projectRawEnv.errorLine': '第 {{line}} 行：{{message}}',
  'projectRawEnv.moreProblems': '另有 {{count}} 个问题',
  'projectRawEnv.secretsNoticePrefixOne':
    '{{count}} 个只写机密未显示且保持不变：',
  'projectRawEnv.secretsNoticePrefixOther':
    '{{count}} 个只写机密未显示且保持不变：',
  'projectRawEnv.secretsNoticeSuffix':
    '。如需替换某个机密的值，请新增一行填写其名称和新值。',
  'projectRawEnv.footerNote':
    '不包含由关联服务提供的变量。新增行仅添加到 {{environment}}；修改与其他环境共享的变量值会同步影响其他环境，具体影响范围将在核对步骤中列出。',
  'projectRawEnv.copyAsEnv': '复制为 .env',
  'projectRawEnv.backToEditor': '返回编辑',
  'projectRawEnv.applyOne': '应用 {{count}} 项更改',
  'projectRawEnv.applyOther': '应用 {{count}} 项更改',
  'projectRawEnv.close': '关闭',
  'projectRawEnv.cancel': '取消',
  'projectRawEnv.noChanges': '无更改',
  'projectRawEnv.reviewOne': '核对 {{count}} 项更改',
  'projectRawEnv.reviewOther': '核对 {{count}} 项更改',
  'projectRawEnv.removalDeletedPrefix':
    '将被永久删除（{{environment}} 是其唯一绑定的环境）：',
  'projectRawEnv.removalUnboundPrefix':
    '仅从 {{environment}} 移除，其他环境将保留：',
  'projectRawEnv.removalPeriod': '。',
  'projectRawEnv.removalRunningNote':
    '运行中的部署会保留原有值，直到重新部署。',

  // Credential details (checks + activity history)
  'projectCredDetails.status.healthy': '健康',
  'projectCredDetails.status.warning': '警告',
  'projectCredDetails.status.error': '失败',
  'projectCredDetails.status.unknown': '未知',
  'projectCredDetails.status.pending': '等待中',
  'projectCredDetails.status.paused': '已暂停',
  'projectCredDetails.findingsCountOne': '{{count}} 条发现',
  'projectCredDetails.findingsCountOther': '{{count}} 条发现',
  'projectCredDetails.viewFindings': '查看发现（{{count}}）',
  'projectCredDetails.configureChecks': '配置检查',
  'projectCredDetails.sectionAria': '{{noun}}详情',
  'projectCredDetails.descriptionEnvVar': '凭据健康状态与变量变更记录。',
  'projectCredDetails.descriptionSecret': '凭据健康状态与机密变更记录。',
  'projectCredDetails.checkHealthLabel': '检查状态',
  'projectCredDetails.unavailable': '不可用',
  'projectCredDetails.loading': '加载中…',
  'projectCredDetails.needsAttentionOne': '{{count}} 项检查需要关注',
  'projectCredDetails.needsAttentionOther': '{{count}} 项检查需要关注',
  'projectCredDetails.healthySummary': '{{healthy}}/{{total}} 项健康',
  'projectCredDetails.noChecksConfigured': '未配置检查',
  'projectCredDetails.createdLabel': '创建时间',
  'projectCredDetails.tabsAria': '{{noun}}视图',
  'projectCredDetails.tabChecks': '检查',
  'projectCredDetails.tabHistory': '历史记录',
  'projectCredDetails.checksHeading': '验证检查',
  'projectCredDetails.checksDescription':
    '需要关注的检查会优先展示。已识别的凭据与证书会每日自动检查。',
  'projectCredDetails.checksLoadError': '无法加载检查项。',
  'projectCredDetails.retry': '重试',
  'projectCredDetails.checksEmptyDescription':
    '创建或轮换后会自动执行识别，并为证书添加过期检查。自定义或自托管凭据需要手动配置验证端点。',
  'projectCredDetails.checksTableAria': '验证检查',
  'projectCredDetails.colCheck': '检查项',
  'projectCredDetails.colStatus': '状态',
  'projectCredDetails.colSchedule': '频率',
  'projectCredDetails.colLastVerified': '上次验证',
  'projectCredDetails.colNextRun': '下次运行',
  'projectCredDetails.scheduleDaily': '每天',
  'projectCredDetails.scheduleEveryHours': '每 {{hours}} 小时',
  'projectCredDetails.notRunYet': '尚未运行',
  'projectCredDetails.checksPaginationAria': '检查列表分页',
  'projectCredDetails.historyHeading': '活动历史',
  'projectCredDetails.historyDescription':
    '按时间倒序展示验证运行与变更记录，绝不会记录机密明文值。',
  'projectCredDetails.timesInZone': '时区：{{timeZone}}',
  'projectCredDetails.loadingHistory': '正在加载历史记录…',
  'projectCredDetails.historyLoadError': '无法加载历史记录。',
  'projectCredDetails.historyEmptyTitle': '此页暂无活动记录',
  'projectCredDetails.historyEmptyDescriptionEnvVar':
    '验证运行和变量变更会实时显示在这里。',
  'projectCredDetails.historyEmptyDescriptionSecret':
    '验证运行和机密变更会实时显示在这里。',
  'projectCredDetails.historyTableAria': '{{noun}}活动记录',
  'projectCredDetails.colTime': '时间',
  'projectCredDetails.colEvent': '事件',
  'projectCredDetails.colResult': '结果',
  'projectCredDetails.notApplicable': '不适用',
  'projectCredDetails.historyPaginationAria': '历史记录分页',
  'projectCredDetails.eventsCountOne': '{{count}} 条事件',
  'projectCredDetails.eventsCountOther': '{{count}} 条事件',

  // Provided environment variables (platform + database)
  'projectProvidedEnv.source.errorTracking.label': '错误追踪',
  'projectProvidedEnv.source.errorTracking.description':
    '兼容 Sentry 的项目与发布版本元数据',
  'projectProvidedEnv.source.openTelemetry.label': 'OpenTelemetry',
  'projectProvidedEnv.source.openTelemetry.description':
    '链路追踪导出与服务元数据',
  'projectProvidedEnv.source.temps.label': 'Web.Casa 平台',
  'projectProvidedEnv.source.temps.description': '部署 API 与定时请求鉴权',
  'projectProvidedEnv.hideAria': '收起由 Web.Casa 自动提供的环境变量',
  'projectProvidedEnv.showAria': '展开由 Web.Casa 自动提供的环境变量',
  'projectProvidedEnv.title': '由 Web.Casa 自动提供',
  'projectProvidedEnv.countOne': '{{count}} 个变量',
  'projectProvidedEnv.countOther': '{{count}} 个变量',
  'projectProvidedEnv.subtitle':
    '平台及所选数据库的环境变量会自动注入，您只需添加应用自身的配置项。',
  'projectProvidedEnv.platformLoadError': '无法加载平台变量目录。',
  'projectProvidedEnv.loadingPlatform': '正在加载平台变量',
  'projectProvidedEnv.databasesTitle': '已选数据库',
  'projectProvidedEnv.databasesDescription':
    '连接变量名会随您选择的数据库自动更新。',
  'projectProvidedEnv.noDatabases': '选择数据库后，其连接变量将显示在此处。',
  'projectProvidedEnv.databaseLoadError': '无法加载变量名列表。',
  'projectProvidedEnv.loadingDatabase': '正在加载数据库变量',
  'projectProvidedEnv.secretValueAria': '机密值',
  'projectProvidedEnv.warning.overridable':
    '由 {{provider}} 提供。您设置的值将优先使用。',
  'projectProvidedEnv.warning.nonOverridable':
    '由 {{provider}} 提供。Web.Casa 会覆盖此值，请移除该项或改用其他变量名。',
} as const satisfies Record<keyof typeof enProjectEnvVars, string>
