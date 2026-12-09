// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { TranslationDictionary } from './en'
import { zhCNBackups } from './zh-CN/backups'
import { zhCNBase } from './zh-CN/base'
import { zhCNDeployments } from './zh-CN/deployments'
import { zhCNOnboarding } from './zh-CN/onboarding'
import { zhCNOps } from './zh-CN/ops'
import { zhCNProject } from './zh-CN/project'
import { zhCNProjectBuild } from './zh-CN/projectBuild'
import { zhCNProjectEnv } from './zh-CN/projectEnv'
import { zhCNProjectIntegrations } from './zh-CN/projectIntegrations'
import { zhCNProjectSecurity } from './zh-CN/projectSecurity'
import { zhCNSettings } from './zh-CN/settings'
import { zhCNSettingsInfra } from './zh-CN/settingsInfra'
import { zhCNSettingsSecurity } from './zh-CN/settingsSecurity'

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
} as const satisfies TranslationDictionary
