// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export const enServicesDataBrowser = {
  // DataBrowserTabs
  'dataBrowserTabs.new': 'New',
  'dataBrowserTabs.closeTab': 'Close tab',
  'dataBrowserTabs.newTab': 'New tab',

  // DataBrowserCommandBar
  'dataBrowserCmd.placeholderWithEntity':
    'Search tables, views, recents — or type a filter for {{entity}}',
  'dataBrowserCmd.placeholder': 'Search tables, collections, recents…',
  'dataBrowserCmd.noMatches': 'No matches.',
  'dataBrowserCmd.groupRunOnCurrent': 'Run on current entity',
  'dataBrowserCmd.groupSavedViews': 'Saved views',
  'dataBrowserCmd.groupMatches': 'Matches',
  'dataBrowserCmd.groupRecent': 'Recent',
  'dataBrowserCmd.rankedByFrecency': 'ranked by frequency + recency',
  'dataBrowserCmd.usedCount': 'Used {{count}}×',
  'dataBrowserCmd.shortcutOpen': 'open',
  'dataBrowserCmd.shortcutClose': 'close',
  'dataBrowserCmd.targetCountOne': '{{count}} target',
  'dataBrowserCmd.targetCountOther': '{{count}} targets',
  'dataBrowserCmd.viewCountOne': '{{count}} view',
  'dataBrowserCmd.viewCountOther': '{{count}} views',

  // SmartCell
  'smartCell.copyValue': 'Copy value',
  'smartCell.valueFallback': 'Value',
  'smartCell.fieldType': 'Type: {{type}}',
  'smartCell.jsonValue': 'JSON value',
  'smartCell.copy': 'Copy',
  'smartCell.jumpToTarget': 'Jump to {{target}}',
  'smartCell.jumpToFallback': 'Jump to target',

  // ServiceDataBrowser header & breadcrumbs
  'dataBrowser.header.description': 'Explore containers and browse data',
  'dataBrowser.breadcrumbs.databases': 'Databases',
  'dataBrowser.breadcrumbs.browseData': 'Browse data',

  // Common labels
  'dataBrowser.common.service': 'Service',
  'dataBrowser.common.na': 'N/A',
  'dataBrowser.common.error': 'Error',
  'dataBrowser.common.unknownError': 'Unknown error',
  'dataBrowser.common.yes': 'Yes',
  'dataBrowser.common.no': 'No',
  'dataBrowser.common.loading': 'Loading…',

  // Actions
  'dataBrowser.actions.retry': 'Retry',
  'dataBrowser.actions.backToService': 'Back to service',
  'dataBrowser.actions.toggleSidebar': 'Toggle containers sidebar',
  'dataBrowser.actions.quickJumpTitle': 'Quick jump (⌘.)',
  'dataBrowser.actions.jump': 'Jump',
  'dataBrowser.actions.pinViewTitle': 'Pin this view',
  'dataBrowser.actions.pin': 'Pin',
  'dataBrowser.actions.copyLinkTitle': 'Copy shareable link',
  'dataBrowser.actions.copied': 'Copied',
  'dataBrowser.actions.link': 'Link',
  'dataBrowser.actions.refresh': 'Refresh',
  'dataBrowser.actions.download': 'Download',
  'dataBrowser.actions.downloading': 'Downloading…',
  'dataBrowser.actions.viewInfo': 'View info',
  'dataBrowser.actions.clearFilter': 'Clear filter',
  'dataBrowser.actions.clear': 'Clear',

  // Saved views
  'dataBrowser.views.promptName': 'Name this view',
  'dataBrowser.views.untitled': 'Untitled',

  // Errors & unsupported states
  'dataBrowser.error.serviceNotFound':
    'Storage service {{id}} does not exist or has been deleted.',
  'dataBrowser.error.serviceLoadFailed':
    'Failed to load service details. Please try again.',
  'dataBrowser.error.allStorageServices': 'All storage services',
  'dataBrowser.error.connectionTitle': 'Connection error',
  'dataBrowser.error.connectionDetail':
    'Failed to connect to the service. Please check the service status and try again.',
  'dataBrowser.tree.loadErrorFallback':
    'Failed to load containers and entities',
  'dataBrowser.unsupported.title': 'Data explorer not available',
  'dataBrowser.unsupported.description':
    'The data explorer is not supported for {{serviceType}} services.',

  // Sidebar
  'dataBrowser.sidebar.filterAria': 'Filter containers and entities',
  'dataBrowser.sidebar.filterPlaceholder': 'Filter…',
  'dataBrowser.sidebar.clearFilterAria': 'Clear filter',
  'dataBrowser.sidebar.noMatches': 'No matches found',
  'dataBrowser.sidebar.noContainers': 'No containers',

  // Welcome
  'dataBrowser.welcome.title': 'Welcome to the data browser',
  'dataBrowser.welcome.description':
    'Select a container from the sidebar to get started',
  'dataBrowser.welcome.body':
    'Use the tree navigation on the left to browse through containers, schemas, and tables.',

  // Dynamic filter builder
  'dataBrowser.filterBuilder.selectPlaceholder': 'Select {{field}}',
  'dataBrowser.filterBuilder.enterPlaceholder': 'Enter {{field}}',
  'dataBrowser.filterBuilder.showExamples': 'Show examples',

  // Explorer container / entity kind labels
  'dataBrowser.kind.database': 'database',
  'dataBrowser.kind.schema': 'schema',
  'dataBrowser.kind.bucket': 'bucket',
  'dataBrowser.kind.prefix': 'prefix',
  'dataBrowser.kind.folder': 'folder',
  'dataBrowser.kind.namespace': 'namespace',
  'dataBrowser.kind.container': 'container',
  'dataBrowser.kind.table': 'table',
  'dataBrowser.kind.view': 'view',
  'dataBrowser.kind.collection': 'collection',
  'dataBrowser.kind.key': 'key',
  'dataBrowser.kind.object': 'object',

  // Plural entity nouns
  'dataBrowser.entityNoun.objects': 'objects',
  'dataBrowser.entityNoun.tables': 'tables',
  'dataBrowser.entityNoun.views': 'views',
  'dataBrowser.entityNoun.collections': 'collections',
  'dataBrowser.entityNoun.keys': 'keys',
  'dataBrowser.entityNoun.entities': 'entities',

  // Container overview
  'dataBrowser.overview.size': 'Size',
  'dataBrowser.overview.tables': 'Tables',
  'dataBrowser.overview.keys': 'Keys',
  'dataBrowser.overview.owner': 'Owner',
  'dataBrowser.overview.encoding': 'Encoding',
  'dataBrowser.overview.contents': 'Contents',
  'dataBrowser.overview.empty': 'Nothing here yet.',
  'dataBrowser.overview.itemCountOne': '{{count}} item',
  'dataBrowser.overview.itemCountOther': '{{count}} items',
  'dataBrowser.overview.entityCountOne': '{{count}} entity',
  'dataBrowser.overview.entityCountOther': '{{count}} entities',

  // Shared table headers
  'dataBrowser.table.name': 'Name',
  'dataBrowser.table.type': 'Type',
  'dataBrowser.table.contentType': 'Content type',
  'dataBrowser.table.lastModified': 'Last modified',
  'dataBrowser.table.actions': 'Actions',
  'dataBrowser.table.rows': 'Rows',
  'dataBrowser.table.field': 'Field',
  'dataBrowser.table.nullable': 'Nullable',

  // Container entities view
  'dataBrowser.entities.loadErrorFallback': 'Failed to load entities',
  'dataBrowser.entities.path': 'Path: {{path}}',
  'dataBrowser.entities.status': 'Status: {{status}}',
  'dataBrowser.entities.countHeading': '{{count}} {{noun}}',
  'dataBrowser.entities.countHeadingOfTotal': '{{count}} {{noun}} of {{total}}',
  'dataBrowser.entities.matchingSuffix': '{{count}} matching',
  'dataBrowser.entities.filterAria': 'Filter {{noun}}',
  'dataBrowser.entities.filterPlaceholder': 'Filter {{noun}}…',
  'dataBrowser.entities.shown': '{{count}} {{noun}} shown',
  'dataBrowser.entities.shownOfTotal':
    '{{count}} {{noun}} shown of {{total}} total',
  'dataBrowser.entities.noFilterMatches': 'No {{noun}} match "{{query}}".',
  'dataBrowser.entities.empty': 'This container has no {{noun}}.',

  // Entity info & key value modals
  'dataBrowser.entityInfoModal.title': 'Entity info: {{entity}}',
  'dataBrowser.entityInfoModal.loadError': 'Failed to load entity info',
  'dataBrowser.entityInfoModal.metadata': 'Metadata',
  'dataBrowser.entityInfoModal.fields': 'Fields',
  'dataBrowser.entityInfoModal.rowCount': 'Row count',
  'dataBrowser.keyValueModal.title': 'Key value: {{key}}',
  'dataBrowser.keyValueModal.loadError': 'Failed to load key value: {{reason}}',
  'dataBrowser.keyValueModal.empty': 'No data found for this key',

  // Entity data view
  'dataBrowser.entityView.fieldCountOne': '{{count}} field',
  'dataBrowser.entityView.fieldCountOther': '{{count}} fields',
  'dataBrowser.entityView.rowCountOne': '{{count}} row',
  'dataBrowser.entityView.rowCountOther': '{{count}} rows',
  'dataBrowser.entityView.hideSchema': 'Hide schema',
  'dataBrowser.entityView.showSchema': 'Show schema',
  'dataBrowser.entityView.storageClass': 'Storage class',
  'dataBrowser.entityView.schemaTitle': 'Schema',
  'dataBrowser.entityView.hideFilter': 'Hide filter',
  'dataBrowser.entityView.filter': 'Filter',
  'dataBrowser.entityView.filtered': 'filtered',
  'dataBrowser.entityView.filteredBadge': 'Filtered',
  'dataBrowser.entityView.columns': 'Columns',
  'dataBrowser.entityView.visibleColumns': 'Visible columns',
  'dataBrowser.entityView.showAllColumns': 'Show all',
  'dataBrowser.entityView.sqlFilterPlaceholder':
    'Filter data (SQL WHERE clause)…',
  'dataBrowser.entityView.searchFilterPlaceholder':
    'Filter data (server-side search)…',
  'dataBrowser.entityView.applyFilter': 'Apply filter',
  'dataBrowser.entityView.resultsRegionLabel': 'Query results, scrollable',
  'dataBrowser.entityView.noFilterMatches': 'No results match your filter',
  'dataBrowser.entityView.noData': 'No data found',

  // Row detail sheet
  'dataBrowser.rowDetail.title': 'Row detail',
  'dataBrowser.rowDetail.subtitleWithRow': '{{entity}} · row {{row}}',
  'dataBrowser.rowDetail.hiddenColumn': 'hidden',
  'dataBrowser.rowDetail.copyAsJson': 'Copy row as JSON',

  // Pagination
  'dataBrowser.pagination.firstPage': 'First page',
  'dataBrowser.pagination.nextPage': 'Next page',
  'dataBrowser.pagination.pageRows': 'Page {{page}} • Rows {{start}} - {{end}}',
  'dataBrowser.pagination.truncatedTitle':
    'This page was shortened to stay within the response size limit. There are more rows at this offset — deselect large columns to fit more per page.',
  'dataBrowser.pagination.truncatedBadge': 'Shortened to fit',
  'dataBrowser.pagination.previous': 'Previous',
  'dataBrowser.pagination.next': 'Next',

  // Object download (service-object-download.ts)
  'dataBrowser.download.emptyResponse':
    'The server returned an empty response for this object.',
  'dataBrowser.download.failedTitle': 'Failed to download {{fileName}}',
  'dataBrowser.download.failedFallback':
    'The server did not return the object.',
} as const
