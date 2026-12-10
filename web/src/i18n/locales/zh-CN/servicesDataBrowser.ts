// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { enServicesDataBrowser } from '../en/servicesDataBrowser'

export const zhCNServicesDataBrowser = {
  // DataBrowserTabs
  'dataBrowserTabs.new': '新建',
  'dataBrowserTabs.closeTab': '关闭标签页',
  'dataBrowserTabs.newTab': '新建标签页',

  // DataBrowserCommandBar
  'dataBrowserCmd.placeholderWithEntity':
    '搜索表、视图、最近访问 — 或输入 {{entity}} 的筛选条件',
  'dataBrowserCmd.placeholder': '搜索表、集合、最近访问…',
  'dataBrowserCmd.noMatches': '无匹配结果。',
  'dataBrowserCmd.groupRunOnCurrent': '在当前实体上执行',
  'dataBrowserCmd.groupSavedViews': '已保存视图',
  'dataBrowserCmd.groupMatches': '匹配结果',
  'dataBrowserCmd.groupRecent': '最近访问',
  'dataBrowserCmd.rankedByFrecency': '按使用频率与最近访问排序',
  'dataBrowserCmd.usedCount': '已使用 {{count}} 次',
  'dataBrowserCmd.shortcutOpen': '打开',
  'dataBrowserCmd.shortcutClose': '关闭',
  'dataBrowserCmd.targetCountOne': '{{count}} 个目标',
  'dataBrowserCmd.targetCountOther': '{{count}} 个目标',
  'dataBrowserCmd.viewCountOne': '{{count}} 个视图',
  'dataBrowserCmd.viewCountOther': '{{count}} 个视图',

  // SmartCell
  'smartCell.copyValue': '复制值',
  'smartCell.valueFallback': '值',
  'smartCell.fieldType': '类型：{{type}}',
  'smartCell.jsonValue': 'JSON 值',
  'smartCell.copy': '复制',
  'smartCell.jumpToTarget': '跳转到 {{target}}',
  'smartCell.jumpToFallback': '跳转到目标',

  // ServiceDataBrowser header & breadcrumbs
  'dataBrowser.header.description': '浏览容器并查看数据',
  'dataBrowser.breadcrumbs.databases': '数据库',
  'dataBrowser.breadcrumbs.browseData': '浏览数据',

  // Common labels
  'dataBrowser.common.service': '服务',
  'dataBrowser.common.na': '无',
  'dataBrowser.common.error': '错误',
  'dataBrowser.common.unknownError': '未知错误',
  'dataBrowser.common.yes': '是',
  'dataBrowser.common.no': '否',
  'dataBrowser.common.loading': '加载中…',

  // Actions
  'dataBrowser.actions.retry': '重试',
  'dataBrowser.actions.backToService': '返回服务',
  'dataBrowser.actions.toggleSidebar': '切换容器侧边栏',
  'dataBrowser.actions.quickJumpTitle': '快速跳转 (⌘.)',
  'dataBrowser.actions.jump': '跳转',
  'dataBrowser.actions.pinViewTitle': '固定此视图',
  'dataBrowser.actions.pin': '固定',
  'dataBrowser.actions.copyLinkTitle': '复制可分享链接',
  'dataBrowser.actions.copied': '已复制',
  'dataBrowser.actions.link': '链接',
  'dataBrowser.actions.refresh': '刷新',
  'dataBrowser.actions.download': '下载',
  'dataBrowser.actions.downloading': '正在下载…',
  'dataBrowser.actions.viewInfo': '查看详情',
  'dataBrowser.actions.clearFilter': '清除筛选',
  'dataBrowser.actions.clear': '清除',

  // Saved views
  'dataBrowser.views.promptName': '为此视图命名',
  'dataBrowser.views.untitled': '未命名',

  // Errors & unsupported states
  'dataBrowser.error.serviceNotFound': '存储服务 {{id}} 不存在或已被删除。',
  'dataBrowser.error.serviceLoadFailed': '加载服务详情失败，请重试。',
  'dataBrowser.error.allStorageServices': '全部存储服务',
  'dataBrowser.error.connectionTitle': '连接错误',
  'dataBrowser.error.connectionDetail': '连接服务失败。请检查服务状态后重试。',
  'dataBrowser.tree.loadErrorFallback': '加载容器与实体失败',
  'dataBrowser.unsupported.title': '数据浏览器不可用',
  'dataBrowser.unsupported.description':
    '数据浏览器暂不支持 {{serviceType}} 服务。',

  // Sidebar
  'dataBrowser.sidebar.filterAria': '筛选容器与实体',
  'dataBrowser.sidebar.filterPlaceholder': '筛选…',
  'dataBrowser.sidebar.clearFilterAria': '清除筛选',
  'dataBrowser.sidebar.noMatches': '未找到匹配项',
  'dataBrowser.sidebar.noContainers': '暂无容器',

  // Welcome
  'dataBrowser.welcome.title': '欢迎使用数据浏览器',
  'dataBrowser.welcome.description': '请从左侧边栏选择一个容器以开始浏览',
  'dataBrowser.welcome.body': '使用左侧树形导航浏览容器、Schema 和数据表。',

  // Dynamic filter builder
  'dataBrowser.filterBuilder.selectPlaceholder': '选择 {{field}}',
  'dataBrowser.filterBuilder.enterPlaceholder': '输入 {{field}}',
  'dataBrowser.filterBuilder.showExamples': '查看示例',

  // Explorer container / entity kind labels
  'dataBrowser.kind.database': '数据库',
  'dataBrowser.kind.schema': 'Schema',
  'dataBrowser.kind.bucket': '存储桶',
  'dataBrowser.kind.prefix': '前缀',
  'dataBrowser.kind.folder': '文件夹',
  'dataBrowser.kind.namespace': '命名空间',
  'dataBrowser.kind.container': '容器',
  'dataBrowser.kind.table': '表',
  'dataBrowser.kind.view': '视图',
  'dataBrowser.kind.collection': '集合',
  'dataBrowser.kind.key': '键',
  'dataBrowser.kind.object': '对象',

  // Plural entity nouns
  'dataBrowser.entityNoun.objects': '对象',
  'dataBrowser.entityNoun.tables': '表',
  'dataBrowser.entityNoun.views': '视图',
  'dataBrowser.entityNoun.collections': '集合',
  'dataBrowser.entityNoun.keys': '键',
  'dataBrowser.entityNoun.entities': '实体',

  // Container overview
  'dataBrowser.overview.size': '大小',
  'dataBrowser.overview.tables': '数据表',
  'dataBrowser.overview.keys': '键数',
  'dataBrowser.overview.owner': '所有者',
  'dataBrowser.overview.encoding': '编码',
  'dataBrowser.overview.contents': '内容',
  'dataBrowser.overview.empty': '此处暂无内容。',
  'dataBrowser.overview.itemCountOne': '{{count}} 项',
  'dataBrowser.overview.itemCountOther': '{{count}} 项',
  'dataBrowser.overview.entityCountOne': '{{count}} 个实体',
  'dataBrowser.overview.entityCountOther': '{{count}} 个实体',

  // Shared table headers
  'dataBrowser.table.name': '名称',
  'dataBrowser.table.type': '类型',
  'dataBrowser.table.contentType': '内容类型',
  'dataBrowser.table.lastModified': '最后修改时间',
  'dataBrowser.table.actions': '操作',
  'dataBrowser.table.rows': '行数',
  'dataBrowser.table.field': '字段',
  'dataBrowser.table.nullable': '可为空',

  // Container entities view
  'dataBrowser.entities.loadErrorFallback': '加载实体列表失败',
  'dataBrowser.entities.path': '路径：{{path}}',
  'dataBrowser.entities.status': '状态码：{{status}}',
  'dataBrowser.entities.countHeading': '{{count}} 个{{noun}}',
  'dataBrowser.entities.countHeadingOfTotal':
    '{{count}} / {{total}} 个{{noun}}',
  'dataBrowser.entities.matchingSuffix': '{{count}} 项匹配',
  'dataBrowser.entities.filterAria': '筛选{{noun}}',
  'dataBrowser.entities.filterPlaceholder': '筛选{{noun}}…',
  'dataBrowser.entities.shown': '已显示 {{count}} 个{{noun}}',
  'dataBrowser.entities.shownOfTotal':
    '已显示 {{count}} / 共 {{total}} 个{{noun}}',
  'dataBrowser.entities.noFilterMatches': '没有匹配“{{query}}”的{{noun}}。',
  'dataBrowser.entities.empty': '此容器暂无{{noun}}。',

  // Entity info & key value modals
  'dataBrowser.entityInfoModal.title': '实体详情：{{entity}}',
  'dataBrowser.entityInfoModal.loadError': '加载实体详情失败',
  'dataBrowser.entityInfoModal.metadata': '元数据',
  'dataBrowser.entityInfoModal.fields': '字段',
  'dataBrowser.entityInfoModal.rowCount': '总行数',
  'dataBrowser.keyValueModal.title': '键值详情：{{key}}',
  'dataBrowser.keyValueModal.loadError': '加载键值失败：{{reason}}',
  'dataBrowser.keyValueModal.empty': '未找到该键的数据',

  // Entity data view
  'dataBrowser.entityView.fieldCountOne': '{{count}} 个字段',
  'dataBrowser.entityView.fieldCountOther': '{{count}} 个字段',
  'dataBrowser.entityView.rowCountOne': '{{count}} 行',
  'dataBrowser.entityView.rowCountOther': '{{count}} 行',
  'dataBrowser.entityView.hideSchema': '隐藏结构',
  'dataBrowser.entityView.showSchema': '查看结构',
  'dataBrowser.entityView.storageClass': '存储类别',
  'dataBrowser.entityView.schemaTitle': '表结构',
  'dataBrowser.entityView.hideFilter': '收起筛选',
  'dataBrowser.entityView.filter': '筛选',
  'dataBrowser.entityView.filtered': '已筛选',
  'dataBrowser.entityView.filteredBadge': '已筛选',
  'dataBrowser.entityView.columns': '列',
  'dataBrowser.entityView.visibleColumns': '显示列',
  'dataBrowser.entityView.showAllColumns': '全部显示',
  'dataBrowser.entityView.sqlFilterPlaceholder': '筛选数据（SQL WHERE 条件）…',
  'dataBrowser.entityView.searchFilterPlaceholder': '筛选数据（服务端搜索）…',
  'dataBrowser.entityView.applyFilter': '应用筛选',
  'dataBrowser.entityView.resultsRegionLabel': '查询结果，可横向滚动',
  'dataBrowser.entityView.noFilterMatches': '没有符合筛选条件的结果',
  'dataBrowser.entityView.noData': '暂无数据',

  // Row detail sheet
  'dataBrowser.rowDetail.title': '行详情',
  'dataBrowser.rowDetail.subtitleWithRow': '{{entity}} · 第 {{row}} 行',
  'dataBrowser.rowDetail.hiddenColumn': '已隐藏',
  'dataBrowser.rowDetail.copyAsJson': '复制行为 JSON',

  // Pagination
  'dataBrowser.pagination.firstPage': '第一页',
  'dataBrowser.pagination.nextPage': '下一页',
  'dataBrowser.pagination.pageRows':
    '第 {{page}} 页 • 第 {{start}} - {{end}} 行',
  'dataBrowser.pagination.truncatedTitle':
    '为符合响应体积限制，当前页已缩减行数。此偏移量之后仍有更多数据——取消勾选大字段列可在每页显示更多行。',
  'dataBrowser.pagination.truncatedBadge': '已缩减以适配大小',
  'dataBrowser.pagination.previous': '上一页',
  'dataBrowser.pagination.next': '下一页',

  // Object download (service-object-download.ts)
  'dataBrowser.download.emptyResponse': '服务器对该对象返回了空响应。',
  'dataBrowser.download.failedTitle': '下载 {{fileName}} 失败',
  'dataBrowser.download.failedFallback': '服务器未返回该对象。',
} as const satisfies Record<keyof typeof enServicesDataBrowser, string>
