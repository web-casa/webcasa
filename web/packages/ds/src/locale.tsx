// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { createContext, useContext, type ReactNode } from 'react'

export type DsLocale = 'en' | 'zh-CN'

export interface DsMessages {
  paginationAria: string
  itemsPerPageAria: string
  previousPage: string
  previous: string
  nextPage: string
  next: string
  firstPage: string
  goToFirstPage: string
  goToPreviousPage: string
  goToNextPage: string
  goToLastPage: string
  lastPage: string
  goToPage: string
  page: string
  pageNumber: string
  ofTotal: (totalPages: number) => string
  pageOfTotal: (page: number, totalPages: number) => string
  showingRange: (first: number, last: number, total: number) => string
  perPage: string
  go: string
  save: string
  saving: string
  unsavedChanges: string
  allChangesSaved: string
  loadingRows: string
  searchPlaceholder: string
  noMatches: string
  searchOptions: string
  selected: string
  setupProgress: string
  completedSuffix: string
}

const EN_MESSAGES: DsMessages = {
  paginationAria: 'Pagination',
  itemsPerPageAria: 'Items per page',
  previousPage: 'Previous page',
  previous: 'Previous',
  nextPage: 'Next page',
  next: 'Next',
  firstPage: 'First page',
  goToFirstPage: 'Go to first page',
  goToPreviousPage: 'Go to previous page',
  goToNextPage: 'Go to next page',
  goToLastPage: 'Go to last page',
  lastPage: 'Last page',
  goToPage: 'Go to page',
  page: 'Page',
  pageNumber: 'Page number',
  ofTotal: (totalPages) => `of ${totalPages}`,
  pageOfTotal: (page, totalPages) => `Page ${page} of ${totalPages}`,
  showingRange: (first, last, total) => `Showing ${first}–${last} of ${total}`,
  perPage: 'Per page',
  go: 'Go',
  save: 'Save',
  saving: 'Saving…',
  unsavedChanges: 'You have unsaved changes',
  allChangesSaved: 'All changes saved',
  loadingRows: 'Loading rows…',
  searchPlaceholder: 'Search…',
  noMatches: 'No matches.',
  searchOptions: 'Search options',
  selected: 'Selected',
  setupProgress: 'Setup progress',
  completedSuffix: ', completed',
}

const ZH_CN_MESSAGES: DsMessages = {
  paginationAria: '分页导航',
  itemsPerPageAria: '每页条数',
  previousPage: '上一页',
  previous: '上一页',
  nextPage: '下一页',
  next: '下一页',
  firstPage: '第一页',
  goToFirstPage: '跳转到第一页',
  goToPreviousPage: '跳转到上一页',
  goToNextPage: '跳转到下一页',
  goToLastPage: '跳转到最后一页',
  lastPage: '最后一页',
  goToPage: '跳转到指定页',
  page: '第',
  pageNumber: '页码',
  ofTotal: (totalPages) => `/ 共 ${totalPages} 页`,
  pageOfTotal: (page, totalPages) => `第 ${page} / ${totalPages} 页`,
  showingRange: (first, last, total) => `显示第 ${first}–${last} 条，共 ${total} 条`,
  perPage: '每页',
  go: '跳转',
  save: '保存',
  saving: '保存中…',
  unsavedChanges: '有未保存的更改',
  allChangesSaved: '所有更改已保存',
  loadingRows: '正在加载列表…',
  searchPlaceholder: '搜索…',
  noMatches: '无匹配结果。',
  searchOptions: '搜索选项',
  selected: '已选中',
  setupProgress: '配置进度',
  completedSuffix: '，已完成',
}

const DS_MESSAGES: Record<DsLocale, DsMessages> = {
  en: EN_MESSAGES,
  'zh-CN': ZH_CN_MESSAGES,
}

const DsLocaleContext = createContext<DsLocale>('en')

export function DsLocaleProvider({
  locale,
  children,
}: {
  locale: DsLocale
  children: ReactNode
}) {
  return (
    <DsLocaleContext.Provider value={locale}>
      {children}
    </DsLocaleContext.Provider>
  )
}

export function useDsLocale(): DsLocale {
  return useContext(DsLocaleContext)
}

export function useDsMessages(): DsMessages {
  const locale = useDsLocale()
  return DS_MESSAGES[locale] ?? EN_MESSAGES
}
