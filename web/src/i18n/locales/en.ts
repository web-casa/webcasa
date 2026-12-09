// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { enBase } from './en/base'
import { enDeployments } from './en/deployments'
import { enOnboarding } from './en/onboarding'
import { enOps } from './en/ops'
import { enProject } from './en/project'
import { enSettings } from './en/settings'

export const en = {
  ...enBase,
  ...enProject,
  ...enDeployments,
  ...enOnboarding,
  ...enSettings,
  ...enOps,
} as const

export type TranslationKey = keyof typeof en
export type TranslationDictionary = Record<TranslationKey, string>
