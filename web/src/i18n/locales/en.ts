// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { enBackups } from './en/backups'
import { enBase } from './en/base'
import { enDeployments } from './en/deployments'
import { enOnboarding } from './en/onboarding'
import { enOps } from './en/ops'
import { enProject } from './en/project'
import { enProjectBuild } from './en/projectBuild'
import { enProjectEnv } from './en/projectEnv'
import { enProjectIntegrations } from './en/projectIntegrations'
import { enProjectSecurity } from './en/projectSecurity'
import { enSettings } from './en/settings'
import { enSettingsInfra } from './en/settingsInfra'
import { enSettingsSecurity } from './en/settingsSecurity'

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
} as const

export type TranslationKey = keyof typeof en
export type TranslationDictionary = Record<TranslationKey, string>
