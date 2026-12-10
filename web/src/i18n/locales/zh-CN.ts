// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { TranslationDictionary } from './en'
import { zhCNApiKeysAuditUsers } from './zh-CN/apiKeysAuditUsers'
import { zhCNBackups } from './zh-CN/backups'
import { zhCNBase } from './zh-CN/base'
import { zhCNChartsDeployNav } from './zh-CN/chartsDeployNav'
import { zhCNContainersDetail } from './zh-CN/containersDetail'
import { zhCNDeployments } from './zh-CN/deployments'
import { zhCNDomainsDelivery } from './zh-CN/domainsDelivery'
import { zhCNDomainsDnsDetail } from './zh-CN/domainsDnsDetail'
import { zhCNGitDeliveryDetail } from './zh-CN/gitDeliveryDetail'
import { zhCNImportWizard } from './zh-CN/importWizard'
import { zhCNMonitoringAlerts } from './zh-CN/monitoringAlerts'
import { zhCNNodesIngress } from './zh-CN/nodesIngress'
import { zhCNNodesJoin } from './zh-CN/nodesJoin'
import { zhCNNodesMeshLifecycle } from './zh-CN/nodesMeshLifecycle'
import { zhCNNodesShared } from './zh-CN/nodesShared'
import { zhCNNodesWorkloads } from './zh-CN/nodesWorkloads'
import { zhCNOnboarding } from './zh-CN/onboarding'
import { zhCNOps } from './zh-CN/ops'
import { zhCNProject } from './zh-CN/project'
import { zhCNProjectBuild } from './zh-CN/projectBuild'
import { zhCNProjectConfigurators } from './zh-CN/projectConfigurators'
import { zhCNProjectEdgeRules } from './zh-CN/projectEdgeRules'
import { zhCNProjectEnv } from './zh-CN/projectEnv'
import { zhCNProjectEnvVars } from './zh-CN/projectEnvVars'
import { zhCNProjectGit } from './zh-CN/projectGit'
import { zhCNProjectGroupsCore } from './zh-CN/projectGroupsCore'
import { zhCNProjectGroupsRepo } from './zh-CN/projectGroupsRepo'
import { zhCNProjectIntegrations } from './zh-CN/projectIntegrations'
import { zhCNProjectSecurity } from './zh-CN/projectSecurity'
import { zhCNProxyOpsDetail } from './zh-CN/proxyOpsDetail'
import { zhCNRuntimeLogs } from './zh-CN/runtimeLogs'
import { zhCNServicesCreate } from './zh-CN/servicesCreate'
import { zhCNServicesDataBrowser } from './zh-CN/servicesDataBrowser'
import { zhCNServicesDetail } from './zh-CN/servicesDetail'
import { zhCNServicesHealthCluster } from './zh-CN/servicesHealthCluster'
import { zhCNServicesLogsImport } from './zh-CN/servicesLogsImport'
import { zhCNServicesMonitoring } from './zh-CN/servicesMonitoring'
import { zhCNServicesRestore } from './zh-CN/servicesRestore'
import { zhCNServicesUpgradeResources } from './zh-CN/servicesUpgradeResources'
import { zhCNSettings } from './zh-CN/settings'
import { zhCNSettingsInfra } from './zh-CN/settingsInfra'
import { zhCNSettingsSecurity } from './zh-CN/settingsSecurity'
import { zhCNSharedShellWidgets } from './zh-CN/sharedShellWidgets'
import { zhCNShieldReachability } from './zh-CN/shieldReachability'
import { zhCNTemplatesCatalog } from './zh-CN/templatesCatalog'
import { zhCNTemplatesMultiAndGlobal } from './zh-CN/templatesMultiAndGlobal'

export const zhCN = {
  ...zhCNBase,
  ...zhCNProject,
  ...zhCNDeployments,
  ...zhCNOnboarding,
  ...zhCNSettings,
  ...zhCNOps,
  ...zhCNBackups,
  ...zhCNSettingsSecurity,
  ...zhCNSettingsInfra,
  ...zhCNProjectBuild,
  ...zhCNProjectSecurity,
  ...zhCNProjectIntegrations,
  ...zhCNProjectEnv,
  ...zhCNProjectEnvVars,
  ...zhCNProjectGit,
  ...zhCNProjectEdgeRules,
  ...zhCNProjectConfigurators,
  ...zhCNProjectGroupsCore,
  ...zhCNProjectGroupsRepo,
  ...zhCNDomainsDnsDetail,
  ...zhCNGitDeliveryDetail,
  ...zhCNContainersDetail,
  ...zhCNProxyOpsDetail,
  ...zhCNImportWizard,
  ...zhCNRuntimeLogs,
  ...zhCNServicesCreate,
  ...zhCNServicesDetail,
  ...zhCNServicesUpgradeResources,
  ...zhCNServicesHealthCluster,
  ...zhCNServicesMonitoring,
  ...zhCNServicesLogsImport,
  ...zhCNServicesRestore,
  ...zhCNServicesDataBrowser,
  ...zhCNTemplatesCatalog,
  ...zhCNTemplatesMultiAndGlobal,
  ...zhCNMonitoringAlerts,
  ...zhCNChartsDeployNav,
  ...zhCNDomainsDelivery,
  ...zhCNShieldReachability,
  ...zhCNApiKeysAuditUsers,
  ...zhCNSharedShellWidgets,
  ...zhCNNodesShared,
  ...zhCNNodesJoin,
  ...zhCNNodesIngress,
  ...zhCNNodesWorkloads,
  ...zhCNNodesMeshLifecycle,
} as const satisfies TranslationDictionary
