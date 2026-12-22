// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { ResponsivePagination, SaveRow } from '@webcasa/ds'
import { settingsNavigationGroups } from '@/components/settings/settings-navigation'
import { AdminOnlyNote } from '@/components/ui/admin-only-note'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { ReadFailure } from '@/components/ui/read-failure'
import { TimeAgo } from '@/components/utils/TimeAgo'
import { installBrowserWindow } from '@/test/dom'
import { enApiKeysAuditUsers } from './locales/en/apiKeysAuditUsers'
import { enBackups } from './locales/en/backups'
import { enBase } from './locales/en/base'
import { enChartsDeployNav } from './locales/en/chartsDeployNav'
import { enContainersDetail } from './locales/en/containersDetail'
import { enDeployments } from './locales/en/deployments'
import { enDomainsDelivery } from './locales/en/domainsDelivery'
import { enDomainsDnsDetail } from './locales/en/domainsDnsDetail'
import { enGitDeliveryDetail } from './locales/en/gitDeliveryDetail'
import { enImportWizard } from './locales/en/importWizard'
import { enMonitoringAlerts } from './locales/en/monitoringAlerts'
import { enNodesIngress } from './locales/en/nodesIngress'
import { enNodesJoin } from './locales/en/nodesJoin'
import { enNodesMeshLifecycle } from './locales/en/nodesMeshLifecycle'
import { enNodesShared } from './locales/en/nodesShared'
import { enNodesWorkloads } from './locales/en/nodesWorkloads'
import { enOnboarding } from './locales/en/onboarding'
import { enOps } from './locales/en/ops'
import { enProject } from './locales/en/project'
import { enProjectBuild } from './locales/en/projectBuild'
import { enProjectConfigurators } from './locales/en/projectConfigurators'
import { enProjectEdgeRules } from './locales/en/projectEdgeRules'
import { enProjectEnv } from './locales/en/projectEnv'
import { enProjectEnvVars } from './locales/en/projectEnvVars'
import { enProjectGit } from './locales/en/projectGit'
import { enProjectGroupsCore } from './locales/en/projectGroupsCore'
import { enProjectGroupsRepo } from './locales/en/projectGroupsRepo'
import { enProjectIntegrations } from './locales/en/projectIntegrations'
import { enProjectSecurity } from './locales/en/projectSecurity'
import { enProxyOpsDetail } from './locales/en/proxyOpsDetail'
import { enRuntimeLogs } from './locales/en/runtimeLogs'
import { enServicesCreate } from './locales/en/servicesCreate'
import { enServicesDataBrowser } from './locales/en/servicesDataBrowser'
import { enServicesDetail } from './locales/en/servicesDetail'
import { enServicesHealthCluster } from './locales/en/servicesHealthCluster'
import { enServicesLogsImport } from './locales/en/servicesLogsImport'
import { enServicesMonitoring } from './locales/en/servicesMonitoring'
import { enServicesRestore } from './locales/en/servicesRestore'
import { enServicesUpgradeResources } from './locales/en/servicesUpgradeResources'
import { enSettings } from './locales/en/settings'
import { enSettingsInfra } from './locales/en/settingsInfra'
import { enSettingsSecurity } from './locales/en/settingsSecurity'
import { enSharedShellWidgets } from './locales/en/sharedShellWidgets'
import { enShieldReachability } from './locales/en/shieldReachability'
import { enTemplatesCatalog } from './locales/en/templatesCatalog'
import { enTemplatesMultiAndGlobal } from './locales/en/templatesMultiAndGlobal'
import { zhCNApiKeysAuditUsers } from './locales/zh-CN/apiKeysAuditUsers'
import { zhCNBackups } from './locales/zh-CN/backups'
import { zhCNBase } from './locales/zh-CN/base'
import { zhCNChartsDeployNav } from './locales/zh-CN/chartsDeployNav'
import { zhCNContainersDetail } from './locales/zh-CN/containersDetail'
import { zhCNDeployments } from './locales/zh-CN/deployments'
import { zhCNDomainsDelivery } from './locales/zh-CN/domainsDelivery'
import { zhCNDomainsDnsDetail } from './locales/zh-CN/domainsDnsDetail'
import { zhCNGitDeliveryDetail } from './locales/zh-CN/gitDeliveryDetail'
import { zhCNImportWizard } from './locales/zh-CN/importWizard'
import { zhCNMonitoringAlerts } from './locales/zh-CN/monitoringAlerts'
import { zhCNNodesIngress } from './locales/zh-CN/nodesIngress'
import { zhCNNodesJoin } from './locales/zh-CN/nodesJoin'
import { zhCNNodesMeshLifecycle } from './locales/zh-CN/nodesMeshLifecycle'
import { zhCNNodesShared } from './locales/zh-CN/nodesShared'
import { zhCNNodesWorkloads } from './locales/zh-CN/nodesWorkloads'
import { zhCNOnboarding } from './locales/zh-CN/onboarding'
import { zhCNOps } from './locales/zh-CN/ops'
import { zhCNProject } from './locales/zh-CN/project'
import { zhCNProjectBuild } from './locales/zh-CN/projectBuild'
import { zhCNProjectConfigurators } from './locales/zh-CN/projectConfigurators'
import { zhCNProjectEdgeRules } from './locales/zh-CN/projectEdgeRules'
import { zhCNProjectEnv } from './locales/zh-CN/projectEnv'
import { zhCNProjectEnvVars } from './locales/zh-CN/projectEnvVars'
import { zhCNProjectGit } from './locales/zh-CN/projectGit'
import { zhCNProjectGroupsCore } from './locales/zh-CN/projectGroupsCore'
import { zhCNProjectGroupsRepo } from './locales/zh-CN/projectGroupsRepo'
import { zhCNProjectIntegrations } from './locales/zh-CN/projectIntegrations'
import { zhCNProjectSecurity } from './locales/zh-CN/projectSecurity'
import { zhCNProxyOpsDetail } from './locales/zh-CN/proxyOpsDetail'
import { zhCNRuntimeLogs } from './locales/zh-CN/runtimeLogs'
import { zhCNServicesCreate } from './locales/zh-CN/servicesCreate'
import { zhCNServicesDataBrowser } from './locales/zh-CN/servicesDataBrowser'
import { zhCNServicesDetail } from './locales/zh-CN/servicesDetail'
import { zhCNServicesHealthCluster } from './locales/zh-CN/servicesHealthCluster'
import { zhCNServicesLogsImport } from './locales/zh-CN/servicesLogsImport'
import { zhCNServicesMonitoring } from './locales/zh-CN/servicesMonitoring'
import { zhCNServicesRestore } from './locales/zh-CN/servicesRestore'
import { zhCNServicesUpgradeResources } from './locales/zh-CN/servicesUpgradeResources'
import { zhCNSettings } from './locales/zh-CN/settings'
import { zhCNSettingsInfra } from './locales/zh-CN/settingsInfra'
import { zhCNSettingsSecurity } from './locales/zh-CN/settingsSecurity'
import { zhCNSharedShellWidgets } from './locales/zh-CN/sharedShellWidgets'
import { zhCNShieldReachability } from './locales/zh-CN/shieldReachability'
import { zhCNTemplatesCatalog } from './locales/zh-CN/templatesCatalog'
import { zhCNTemplatesMultiAndGlobal } from './locales/zh-CN/templatesMultiAndGlobal'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  formatLocalizedDate,
  formatLocalizedNumber,
  formatLocalizedRelativeTime,
  formatMessage,
  loadLocalePreference,
  registerLocaleDictionary,
  resetLocaleDictionariesForTest,
  resolveLocale,
  saveLocalePreference,
  selectPluralKey,
  setLocaleLoaderForTest,
  translate,
  translateDisplayLabel,
  type TranslationDictionary,
  useI18n,
} from './index'
import { en } from './locales/en'
import { zhCN } from './locales/zh-CN'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
})

function extractPlaceholders(text: string): string[] {
  return Array.from(text.matchAll(/\{\{(\w+)\}\}/g), (m) => m[1]).sort()
}

const EN_LOCALE_MODULES = {
  base: enBase,
  project: enProject,
  deployments: enDeployments,
  onboarding: enOnboarding,
  settings: enSettings,
  ops: enOps,
  backups: enBackups,
  settingsSecurity: enSettingsSecurity,
  settingsInfra: enSettingsInfra,
  projectBuild: enProjectBuild,
  projectSecurity: enProjectSecurity,
  projectIntegrations: enProjectIntegrations,
  projectEnv: enProjectEnv,
  projectEnvVars: enProjectEnvVars,
  projectGit: enProjectGit,
  projectEdgeRules: enProjectEdgeRules,
  projectConfigurators: enProjectConfigurators,
  projectGroupsCore: enProjectGroupsCore,
  projectGroupsRepo: enProjectGroupsRepo,
  domainsDnsDetail: enDomainsDnsDetail,
  gitDeliveryDetail: enGitDeliveryDetail,
  containersDetail: enContainersDetail,
  proxyOpsDetail: enProxyOpsDetail,
  importWizard: enImportWizard,
  runtimeLogs: enRuntimeLogs,
  servicesCreate: enServicesCreate,
  servicesDetail: enServicesDetail,
  servicesUpgradeResources: enServicesUpgradeResources,
  servicesHealthCluster: enServicesHealthCluster,
  servicesMonitoring: enServicesMonitoring,
  servicesLogsImport: enServicesLogsImport,
  servicesRestore: enServicesRestore,
  servicesDataBrowser: enServicesDataBrowser,
  templatesCatalog: enTemplatesCatalog,
  templatesMultiAndGlobal: enTemplatesMultiAndGlobal,
  monitoringAlerts: enMonitoringAlerts,
  chartsDeployNav: enChartsDeployNav,
  domainsDelivery: enDomainsDelivery,
  shieldReachability: enShieldReachability,
  apiKeysAuditUsers: enApiKeysAuditUsers,
  sharedShellWidgets: enSharedShellWidgets,
  nodesShared: enNodesShared,
  nodesJoin: enNodesJoin,
  nodesIngress: enNodesIngress,
  nodesWorkloads: enNodesWorkloads,
  nodesMeshLifecycle: enNodesMeshLifecycle,
} as const

const ZH_CN_LOCALE_MODULES = {
  base: zhCNBase,
  project: zhCNProject,
  deployments: zhCNDeployments,
  onboarding: zhCNOnboarding,
  settings: zhCNSettings,
  ops: zhCNOps,
  backups: zhCNBackups,
  settingsSecurity: zhCNSettingsSecurity,
  settingsInfra: zhCNSettingsInfra,
  projectBuild: zhCNProjectBuild,
  projectSecurity: zhCNProjectSecurity,
  projectIntegrations: zhCNProjectIntegrations,
  projectEnv: zhCNProjectEnv,
  projectEnvVars: zhCNProjectEnvVars,
  projectGit: zhCNProjectGit,
  projectEdgeRules: zhCNProjectEdgeRules,
  projectConfigurators: zhCNProjectConfigurators,
  projectGroupsCore: zhCNProjectGroupsCore,
  projectGroupsRepo: zhCNProjectGroupsRepo,
  domainsDnsDetail: zhCNDomainsDnsDetail,
  gitDeliveryDetail: zhCNGitDeliveryDetail,
  containersDetail: zhCNContainersDetail,
  proxyOpsDetail: zhCNProxyOpsDetail,
  importWizard: zhCNImportWizard,
  runtimeLogs: zhCNRuntimeLogs,
  servicesCreate: zhCNServicesCreate,
  servicesDetail: zhCNServicesDetail,
  servicesUpgradeResources: zhCNServicesUpgradeResources,
  servicesHealthCluster: zhCNServicesHealthCluster,
  servicesMonitoring: zhCNServicesMonitoring,
  servicesLogsImport: zhCNServicesLogsImport,
  servicesRestore: zhCNServicesRestore,
  servicesDataBrowser: zhCNServicesDataBrowser,
  templatesCatalog: zhCNTemplatesCatalog,
  templatesMultiAndGlobal: zhCNTemplatesMultiAndGlobal,
  monitoringAlerts: zhCNMonitoringAlerts,
  chartsDeployNav: zhCNChartsDeployNav,
  domainsDelivery: zhCNDomainsDelivery,
  shieldReachability: zhCNShieldReachability,
  apiKeysAuditUsers: zhCNApiKeysAuditUsers,
  sharedShellWidgets: zhCNSharedShellWidgets,
  nodesShared: zhCNNodesShared,
  nodesJoin: zhCNNodesJoin,
  nodesIngress: zhCNNodesIngress,
  nodesWorkloads: zhCNNodesWorkloads,
  nodesMeshLifecycle: zhCNNodesMeshLifecycle,
} as const

describe('i18n dictionaries', () => {
  test('en and zh-CN have identical keys and non-empty translations', () => {
    const enKeys = Object.keys(en).sort()
    const zhKeys = Object.keys(zhCN).sort()
    expect(zhKeys).toEqual(enKeys)

    for (const key of enKeys as Array<keyof typeof en>) {
      expect(en[key].trim().length).toBeGreaterThan(0)
      expect(zhCN[key].trim().length).toBeGreaterThan(0)
    }
  })

  test('locale modules have no duplicate keys across domains and match 1-to-1 between en and zh-CN', () => {
    const enModuleNames = Object.keys(EN_LOCALE_MODULES).sort()
    const zhModuleNames = Object.keys(ZH_CN_LOCALE_MODULES).sort()
    expect(zhModuleNames).toEqual(enModuleNames)

    const seenEn = new Map<string, string>()
    const seenZh = new Map<string, string>()

    for (const [moduleName, mod] of Object.entries(EN_LOCALE_MODULES)) {
      const modKeys = Object.keys(mod).sort()
      const zhMod =
        ZH_CN_LOCALE_MODULES[moduleName as keyof typeof ZH_CN_LOCALE_MODULES]
      expect(Object.keys(zhMod).sort()).toEqual(modKeys)

      for (const key of modKeys) {
        expect(seenEn.has(key)).toBe(false)
        seenEn.set(key, moduleName)
      }
      for (const key of Object.keys(zhMod)) {
        expect(seenZh.has(key)).toBe(false)
        seenZh.set(key, moduleName)
      }
    }

    expect(seenEn.size).toBe(Object.keys(en).length)
    expect(seenZh.size).toBe(Object.keys(zhCN).length)
  })

  test('every zh-CN translation preserves the exact {{var}} placeholders from en', () => {
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(extractPlaceholders(zhCN[key])).toEqual(
        extractPlaceholders(en[key])
      )
    }
  })

  test('TranslationKey rejects unknown keys at compile time', () => {
    const verifyTypeSafety = () => {
      // @ts-expect-error unknown key must be rejected by TranslationKey
      return translate('en', 'nonexistent.phase3.key')
    }
    expect(typeof verifyTypeSafety).toBe('function')
  })

  test('preserves runtime protocol tokens while retiring @temps-sdk and capitalized Temps prose branding', () => {
    const allValues = [...Object.values(en), ...Object.values(zhCN)]
    const joined = allValues.join('\n')
    expect(joined).toContain('.temps.local')
    expect(joined).toContain('temps.sh/role')
    expect(joined).not.toContain('@temps-sdk/')
    for (const [key, val] of Object.entries(en)) {
      expect(val, `en[${key}]`).not.toMatch(/\bTemps\b/)
    }
    for (const [key, val] of Object.entries(zhCN)) {
      expect(val, `zhCN[${key}]`).not.toMatch(/\bTemps\b/)
    }
  })
})

describe('resolveLocale', () => {
  test('honors explicit locale overrides regardless of browser languages', () => {
    expect(resolveLocale('en', ['zh-CN'])).toBe('en')
    expect(resolveLocale('zh-CN', ['en-US'])).toBe('zh-CN')
  })

  test('auto respects browser language preference order and defaults others to English', () => {
    expect(resolveLocale('auto', ['zh-CN', 'en-US'])).toBe('zh-CN')
    expect(resolveLocale('auto', ['en-US', 'zh-CN'])).toBe('en')
    expect(resolveLocale('auto', ['fr-FR', 'zh-TW', 'en-US'])).toBe('zh-CN')
    expect(resolveLocale('auto', ['zh-Hans'])).toBe('zh-CN')
    expect(resolveLocale('auto', ['zh-TW'])).toBe('zh-CN')
    expect(resolveLocale('auto', ['zh'])).toBe('zh-CN')
    expect(resolveLocale('auto', ['en-US', 'en'])).toBe('en')
    expect(resolveLocale('auto', ['fr-FR'])).toBe('en')
    expect(resolveLocale('auto', [])).toBe('en')
  })
})

describe('locale persistence and interpolation', () => {
  test('persists explicit preferences and clears storage for auto', () => {
    expect(loadLocalePreference()).toBe('auto')
    saveLocalePreference('zh-CN')
    expect(loadLocalePreference()).toBe('zh-CN')
    saveLocalePreference('en')
    expect(loadLocalePreference()).toBe('en')
    saveLocalePreference('auto')
    expect(loadLocalePreference()).toBe('auto')
  })

  test('ignores corrupted localStorage values', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'ja-JP')
    expect(loadLocalePreference()).toBe('auto')
  })

  test('formats interpolation variables cleanly and ignores missing/undefined values', () => {
    expect(
      formatMessage('Pending ({{count}}) on {{host}}', {
        count: 3,
        host: 'edge-01',
      })
    ).toBe('Pending (3) on edge-01')
    expect(
      formatMessage('Pending ({{count}})', {
        count: undefined as unknown as number,
      })
    ).toBe('Pending ({{count}})')
    expect(translate('zh-CN', 'ssh.pendingApprovals', { count: 2 })).toBe(
      '待审批远端操作（2）'
    )
    expect(translateDisplayLabel('zh-CN', 'SSH Servers')).toBe('SSH 服务器')
    expect(translateDisplayLabel('zh-CN', 'api keys')).toBe('API 密钥')
    expect(translateDisplayLabel('en', 'SSH Servers')).toBe('SSH Servers')
  })

  test('translateDisplayLabel is safe against Object.prototype keys', () => {
    expect(translateDisplayLabel('zh-CN', 'constructor')).toBe('constructor')
    expect(translateDisplayLabel('zh-CN', 'toString')).toBe('toString')
    expect(translateDisplayLabel('zh-CN', '__proto__')).toBe('__proto__')
  })

  test('translateDisplayLabel covers every settings navigation group, item, and tab', () => {
    const allowedUntranslated = new Set(['Webhook'])
    for (const group of settingsNavigationGroups) {
      if (!allowedUntranslated.has(group.label)) {
        expect(translateDisplayLabel('zh-CN', group.label)).not.toBe(
          group.label
        )
      }
      for (const item of group.items) {
        if (!allowedUntranslated.has(item.title)) {
          expect(translateDisplayLabel('zh-CN', item.title)).not.toBe(
            item.title
          )
        }
        for (const tab of item.tabs ?? []) {
          if (!allowedUntranslated.has(tab.title)) {
            expect(translateDisplayLabel('zh-CN', tab.title)).not.toBe(
              tab.title
            )
          }
        }
      }
    }
  })
})

describe('I18nProvider', () => {
  function Probe() {
    const { locale, preference, setPreference, t } = useI18n()
    return (
      <div>
        <span data-testid="locale">{locale}</span>
        <span data-testid="pref">{preference}</span>
        <span data-testid="title">{t('ssh.title')}</span>
        <button type="button" onClick={() => setPreference('zh-CN')}>
          to-zh
        </button>
        <button type="button" onClick={() => setPreference('en')}>
          to-en
        </button>
      </div>
    )
  }

  test('switches language live, syncs <html lang>, and persists to localStorage', () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <Probe />
      </I18nProvider>
    )
    expect(view.getByTestId('locale').textContent).toBe('en')
    expect(view.getByTestId('title').textContent).toBe('SSH Servers')
    expect(document.documentElement.lang).toBe('en')

    act(() => {
      fireEvent.click(view.getByText('to-zh'))
    })
    expect(view.getByTestId('locale').textContent).toBe('zh-CN')
    expect(view.getByTestId('title').textContent).toBe('SSH 服务器')
    expect(document.documentElement.lang).toBe('zh-CN')
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('zh-CN')

    act(() => {
      fireEvent.click(view.getByText('to-en'))
    })
    expect(view.getByTestId('locale').textContent).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })

  test('syncs language preference across tabs via storage events', () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <Probe />
      </I18nProvider>
    )
    expect(view.getByTestId('locale').textContent).toBe('en')

    act(() => {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, 'zh-CN')
      window.dispatchEvent(
        new window.StorageEvent('storage', {
          key: LOCALE_STORAGE_KEY,
          newValue: 'zh-CN',
        })
      )
    })
    expect(view.getByTestId('locale').textContent).toBe('zh-CN')
    expect(document.documentElement.lang).toBe('zh-CN')
  })

  test('bridges DsLocaleProvider and localizes SaveRow, ResponsivePagination, and TimeAgo in zh-CN', () => {
    const recent = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString()
    const view = render(
      <I18nProvider initialPreference="zh-CN">
        <SaveRow dirty={false} />
        <ResponsivePagination
          page={1}
          pageSize={20}
          total={100}
          totalPages={5}
          onPageChange={() => {}}
        />
        <TimeAgo date={recent} />
      </I18nProvider>
    )

    expect(view.container.textContent).toContain('所有更改已保存')
    expect(view.container.textContent).toContain('保存')
    expect(view.container.textContent).toContain('显示第 1–20 条，共 100 条')
    expect(view.container.textContent).toContain('上一页')
    expect(view.container.textContent).toContain('下一页')
    expect(view.container.textContent).not.toContain('All changes saved')
    expect(view.container.textContent).not.toContain('Showing 1–20 of 100')
    expect(view.container.textContent).not.toContain('hours ago')
  })

  test('updates DS components live when language preference switches at runtime', () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <Probe />
        <SaveRow dirty={false} />
        <ResponsivePagination
          page={1}
          pageSize={20}
          total={40}
          totalPages={2}
          onPageChange={() => {}}
        />
      </I18nProvider>
    )

    expect(view.container.textContent).toContain('All changes saved')
    expect(view.container.textContent).toContain('Showing 1–20 of 40')

    fireEvent.click(view.getByText('to-zh'))

    expect(view.container.textContent).toContain('所有更改已保存')
    expect(view.container.textContent).toContain('显示第 1–20 条，共 40 条')
    expect(view.container.textContent).not.toContain('All changes saved')
  })

  test('renders ConfirmDeleteDialog, ReadFailure, AdminOnlyNote, and invalid TimeAgo cleanly in zh-CN', () => {
    const view = render(
      <I18nProvider initialPreference="zh-CN">
        <ConfirmDeleteDialog
          open
          onOpenChange={() => {}}
          verb="Remove"
          resourceType="S3 source"
          resourceName="   "
          confirmLabel="Delete source"
          onConfirm={() => {}}
        />
        <ReadFailure
          resource="Node"
          error={{ title: 'Forbidden', status: 403 }}
          onRetry={() => {}}
        />
        <AdminOnlyNote
          action="add, test or delete DNS providers"
          role="viewer"
        />
        <TimeAgo date="not-a-date" />
      </I18nProvider>
    )

    const dialog = document.body.querySelector('[role="alertdialog"]')
    expect(dialog?.textContent).toContain('确认移除「此项」（S3 存储源）？')
    expect(dialog?.textContent).toContain('删除存储源')
    expect(dialog?.textContent).not.toContain('this item')
    expect(dialog?.textContent).not.toContain('Delete source')

    expect(view.container.textContent).toContain('节点：无访问权限')
    expect(view.container.textContent).toContain('你没有权限读取此资源')
    expect(view.container.textContent).not.toContain('permission to read')

    expect(view.container.textContent).toContain('新增、测试或删除 DNS 服务商')
    expect(view.container.textContent).toContain('只读成员')
    expect(view.container.textContent).not.toContain('DNS providers')

    const timeEl = view.container.querySelector('span[title="not-a-date"]')
    expect(timeEl?.textContent).toBe('—')
  })
})

describe('Intl formatting & plural helpers', () => {
  test('formatLocalizedDate matches Intl output and handles invalid values without throwing', () => {
    const sample = '2026-09-17T15:04:00Z'
    const expectedEn = new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
    }).format(new Date(sample))
    const expectedZh = new Intl.DateTimeFormat('zh-CN', {
      dateStyle: 'medium',
    }).format(new Date(sample))

    expect(formatLocalizedDate('en', sample, 'date')).toBe(expectedEn)
    expect(formatLocalizedDate('zh-CN', sample, 'date')).toBe(expectedZh)
    expect(
      formatLocalizedDate('en', '2026-09-17T15:04:45Z', 'dateTimeSeconds')
    ).toContain(':45')
    expect(
      formatLocalizedDate('zh-CN', '2026-09-17T15:04:45Z', 'dateTimeSeconds')
    ).toContain(':45')
    expect(formatLocalizedDate('zh-CN', 'not-a-date', 'date')).toBe('')
    expect(formatLocalizedDate('en', null, 'dateTime')).toBe('')
    expect(formatLocalizedDate('en', undefined, 'dateTime')).toBe('')
  })

  test('formatLocalizedNumber and formatLocalizedRelativeTime handle normal and edge inputs', () => {
    expect(formatLocalizedNumber('en', 12345)).toBe(
      new Intl.NumberFormat('en').format(12345)
    )
    expect(formatLocalizedNumber('zh-CN', Number.NaN)).toBe('—')

    const now = Date.UTC(2026, 8, 17, 12, 0, 0)
    const threeHoursAgo = now - 3 * 60 * 60 * 1000
    expect(formatLocalizedRelativeTime('en', threeHoursAgo, now)).toBe(
      new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-3, 'hour')
    )
    expect(formatLocalizedRelativeTime('zh-CN', threeHoursAgo, now)).toBe(
      new Intl.RelativeTimeFormat('zh-CN', { numeric: 'auto' }).format(
        -3,
        'hour'
      )
    )
    expect(formatLocalizedRelativeTime('zh-CN', 'bad-date', now)).toBe('')
    expect(
      formatLocalizedRelativeTime('zh-CN', threeHoursAgo, Number.NaN)
    ).toBe('')
    expect(
      formatLocalizedRelativeTime('zh-CN', threeHoursAgo, new Date('bad-now'))
    ).toBe('')

    // Symmetric half-unit rounding for past vs future (90 minutes -> 2 hours both ways)
    const ninetyMinutesMs = 90 * 60 * 1000
    expect(
      formatLocalizedRelativeTime('zh-CN', now - ninetyMinutesMs, now)
    ).toBe(
      new Intl.RelativeTimeFormat('zh-CN', { numeric: 'auto' }).format(
        -2,
        'hour'
      )
    )
    expect(
      formatLocalizedRelativeTime('zh-CN', now + ninetyMinutesMs, now)
    ).toBe(
      new Intl.RelativeTimeFormat('zh-CN', { numeric: 'auto' }).format(
        2,
        'hour'
      )
    )
    // Unit-transition boundary (59s vs 60s)
    expect(formatLocalizedRelativeTime('zh-CN', now - 59_000, now)).toBe(
      new Intl.RelativeTimeFormat('zh-CN', { numeric: 'auto' }).format(
        -59,
        'second'
      )
    )
    expect(formatLocalizedRelativeTime('zh-CN', now - 60_000, now)).toBe(
      new Intl.RelativeTimeFormat('zh-CN', { numeric: 'auto' }).format(
        -1,
        'minute'
      )
    )
    expect(formatLocalizedRelativeTime('zh-CN', now + 60_000, now)).toBe(
      new Intl.RelativeTimeFormat('zh-CN', { numeric: 'auto' }).format(
        1,
        'minute'
      )
    )
  })

  test('selectPluralKey follows Intl.PluralRules for en and zh-CN', () => {
    expect(
      selectPluralKey(
        'en',
        1,
        'domains.tunnelFail.one',
        'domains.tunnelFail.other'
      )
    ).toBe('domains.tunnelFail.one')
    expect(
      selectPluralKey(
        'en',
        3,
        'domains.tunnelFail.one',
        'domains.tunnelFail.other'
      )
    ).toBe('domains.tunnelFail.other')
    expect(
      selectPluralKey(
        'zh-CN',
        1,
        'domains.tunnelFail.one',
        'domains.tunnelFail.other'
      )
    ).toBe('domains.tunnelFail.other')
  })

  test('every built-in settings navigation item with description has a localized descriptionKey aligned with en', () => {
    for (const group of settingsNavigationGroups) {
      for (const item of group.items) {
        if (item.description) {
          expect(item.descriptionKey).toBeDefined()
          if (item.descriptionKey) {
            expect(String(en[item.descriptionKey])).toBe(item.description)
            expect(zhCN[item.descriptionKey]).not.toBe(en[item.descriptionKey])
          }
        }
      }
    }
  })
})

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('lazy locale dictionary loading', () => {
  afterEach(() => {
    cleanup()
    resetLocaleDictionariesForTest()
    registerLocaleDictionary('en', en)
    registerLocaleDictionary('zh-CN', zhCN)
    document.documentElement.lang = 'en'
  })

  function LazyProbe() {
    const { locale, setPreference, t } = useI18n()
    return (
      <div>
        <span data-testid="locale">{locale}</span>
        <span data-testid="title">{t('ssh.title')}</span>
        <SaveRow dirty={false} />
        <button type="button" onClick={() => setPreference('zh-CN')}>
          to-zh
        </button>
        <button type="button" onClick={() => setPreference('en')}>
          to-en
        </button>
      </div>
    )
  }

  test('translate("en", ...) never returns Chinese when only zh-CN is loaded', () => {
    resetLocaleDictionariesForTest()
    registerLocaleDictionary('zh-CN', zhCN)

    expect(translate('en', 'ssh.title')).toBe('ssh.title')
    expect(translate('zh-CN', 'ssh.title')).toBe('SSH 服务器')
  })

  test('switching en -> zh-CN loads asynchronously and updates t() and DsLocaleProvider only after resolve', async () => {
    resetLocaleDictionariesForTest()
    registerLocaleDictionary('en', en)

    const zhLoad = deferred<TranslationDictionary>()
    setLocaleLoaderForTest((target) =>
      target === 'zh-CN' ? zhLoad.promise : Promise.resolve(en)
    )

    const view = render(
      <I18nProvider initialPreference="en">
        <LazyProbe />
      </I18nProvider>
    )

    expect(view.getByTestId('locale').textContent).toBe('en')
    expect(view.getByTestId('title').textContent).toBe('SSH Servers')
    expect(view.container.textContent).toContain('All changes saved')
    expect(document.documentElement.lang).toBe('en')

    fireEvent.click(view.getByText('to-zh'))

    // While in flight, keep the loaded English UI atomically across t(), DS, and <html lang>.
    expect(view.getByTestId('locale').textContent).toBe('en')
    expect(view.getByTestId('title').textContent).toBe('SSH Servers')
    expect(view.container.textContent).toContain('All changes saved')
    expect(document.documentElement.lang).toBe('en')

    await act(async () => {
      zhLoad.resolve(zhCN)
      await zhLoad.promise
    })

    await waitFor(() => {
      expect(view.getByTestId('locale').textContent).toBe('zh-CN')
      expect(view.getByTestId('title').textContent).toBe('SSH 服务器')
      expect(view.container.textContent).toContain('所有更改已保存')
      expect(document.documentElement.lang).toBe('zh-CN')
    })
  })

  test('rapid en -> zh-CN -> en switch ignores stale out-of-order zh-CN resolution', async () => {
    resetLocaleDictionariesForTest()
    registerLocaleDictionary('en', en)

    const zhLoad = deferred<TranslationDictionary>()
    setLocaleLoaderForTest((target) =>
      target === 'zh-CN' ? zhLoad.promise : Promise.resolve(en)
    )

    const view = render(
      <I18nProvider initialPreference="en">
        <LazyProbe />
      </I18nProvider>
    )

    fireEvent.click(view.getByText('to-zh'))
    fireEvent.click(view.getByText('to-en'))

    await act(async () => {
      zhLoad.resolve(zhCN)
      await zhLoad.promise
    })

    expect(view.getByTestId('locale').textContent).toBe('en')
    expect(view.getByTestId('title').textContent).toBe('SSH Servers')
    expect(view.container.textContent).toContain('All changes saved')
    expect(document.documentElement.lang).toBe('en')
  })

  test('failed chunk load keeps DsLocaleProvider and <html lang> on loaded locale and retries on online event', async () => {
    resetLocaleDictionariesForTest()
    registerLocaleDictionary('en', en)

    let attempts = 0
    setLocaleLoaderForTest(async (target) => {
      if (target === 'zh-CN') {
        attempts += 1
        if (attempts === 1) {
          throw new Error('network offline')
        }
        return zhCN
      }
      return en
    })

    const view = render(
      <I18nProvider initialPreference="en">
        <LazyProbe />
      </I18nProvider>
    )

    fireEvent.click(view.getByText('to-zh'))

    await waitFor(() => {
      expect(attempts).toBe(1)
    })

    // Failure keeps English across t(), DsLocaleProvider, and <html lang>.
    expect(view.getByTestId('locale').textContent).toBe('en')
    expect(view.getByTestId('title').textContent).toBe('SSH Servers')
    expect(view.container.textContent).toContain('All changes saved')
    expect(document.documentElement.lang).toBe('en')

    // Reconnecting retries automatically and switches atomically once loaded.
    await act(async () => {
      window.dispatchEvent(new Event('online'))
    })

    await waitFor(() => {
      expect(attempts).toBe(2)
      expect(view.getByTestId('locale').textContent).toBe('zh-CN')
      expect(view.getByTestId('title').textContent).toBe('SSH 服务器')
      expect(view.container.textContent).toContain('所有更改已保存')
      expect(document.documentElement.lang).toBe('zh-CN')
    })
  })
})
