// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { enApiKeysAuditUsers } from './en/apiKeysAuditUsers'
import { enBackups } from './en/backups'
import { enBase } from './en/base'
import { enChartsDeployNav } from './en/chartsDeployNav'
import { enContainersDetail } from './en/containersDetail'
import { enDeployments } from './en/deployments'
import { enDomainsDelivery } from './en/domainsDelivery'
import { enDomainsDnsDetail } from './en/domainsDnsDetail'
import { enGitDeliveryDetail } from './en/gitDeliveryDetail'
import { enImportWizard } from './en/importWizard'
import { enMonitoringAlerts } from './en/monitoringAlerts'
import { enNodesIngress } from './en/nodesIngress'
import { enNodesJoin } from './en/nodesJoin'
import { enNodesMeshLifecycle } from './en/nodesMeshLifecycle'
import { enNodesShared } from './en/nodesShared'
import { enNodesWorkloads } from './en/nodesWorkloads'
import { enOnboarding } from './en/onboarding'
import { enOps } from './en/ops'
import { enProject } from './en/project'
import { enProjectBuild } from './en/projectBuild'
import { enProjectConfigurators } from './en/projectConfigurators'
import { enProjectEdgeRules } from './en/projectEdgeRules'
import { enProjectEnv } from './en/projectEnv'
import { enProjectEnvVars } from './en/projectEnvVars'
import { enProjectGit } from './en/projectGit'
import { enProjectGroupsCore } from './en/projectGroupsCore'
import { enProjectGroupsRepo } from './en/projectGroupsRepo'
import { enProjectIntegrations } from './en/projectIntegrations'
import { enProjectSecurity } from './en/projectSecurity'
import { enProxyOpsDetail } from './en/proxyOpsDetail'
import { enRuntimeLogs } from './en/runtimeLogs'
import { enServicesCreate } from './en/servicesCreate'
import { enServicesDataBrowser } from './en/servicesDataBrowser'
import { enServicesDetail } from './en/servicesDetail'
import { enServicesHealthCluster } from './en/servicesHealthCluster'
import { enServicesLogsImport } from './en/servicesLogsImport'
import { enServicesMonitoring } from './en/servicesMonitoring'
import { enServicesRestore } from './en/servicesRestore'
import { enServicesUpgradeResources } from './en/servicesUpgradeResources'
import { enSettings } from './en/settings'
import { enSettingsInfra } from './en/settingsInfra'
import { enSettingsSecurity } from './en/settingsSecurity'
import { enSharedShellWidgets } from './en/sharedShellWidgets'
import { enShieldReachability } from './en/shieldReachability'
import { enTemplatesCatalog } from './en/templatesCatalog'
import { enTemplatesMultiAndGlobal } from './en/templatesMultiAndGlobal'

export const en = {
  ...enBase,
  ...enProject,
  ...enDeployments,
  ...enOnboarding,
  ...enSettings,
  ...enOps,
  ...enBackups,
  ...enSettingsSecurity,
  ...enSettingsInfra,
  ...enProjectBuild,
  ...enProjectSecurity,
  ...enProjectIntegrations,
  ...enProjectEnv,
  ...enProjectEnvVars,
  ...enProjectGit,
  ...enProjectEdgeRules,
  ...enProjectConfigurators,
  ...enProjectGroupsCore,
  ...enProjectGroupsRepo,
  ...enDomainsDnsDetail,
  ...enGitDeliveryDetail,
  ...enContainersDetail,
  ...enProxyOpsDetail,
  ...enImportWizard,
  ...enRuntimeLogs,
  ...enServicesCreate,
  ...enServicesDetail,
  ...enServicesUpgradeResources,
  ...enServicesHealthCluster,
  ...enServicesMonitoring,
  ...enServicesLogsImport,
  ...enServicesRestore,
  ...enServicesDataBrowser,
  ...enTemplatesCatalog,
  ...enTemplatesMultiAndGlobal,
  ...enMonitoringAlerts,
  ...enChartsDeployNav,
  ...enDomainsDelivery,
  ...enShieldReachability,
  ...enApiKeysAuditUsers,
  ...enSharedShellWidgets,
  ...enNodesShared,
  ...enNodesJoin,
  ...enNodesIngress,
  ...enNodesWorkloads,
  ...enNodesMeshLifecycle,
} as const

export type TranslationKey = keyof typeof en
export type TranslationDictionary = Record<TranslationKey, string>
