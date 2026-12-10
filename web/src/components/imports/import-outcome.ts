// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { TranslateFn, TranslationKey } from '@/i18n'

export type ImportSource = string

export interface ImportSourceInfo {
  source: ImportSource
  name: string
  version: string
  available: boolean
}

export interface WorkloadDescriptor {
  id: string
  name?: string | null
  image?: string | null
  status: string
  workload_type: string
}

export interface DiscoverWorkloadsResponse {
  workloads: WorkloadDescriptor[]
}

export interface NotImportedWorkload {
  name: string
  workload_id?: string | null
  reason: string
  how_to_move: string
}

export interface ExcludedDomain {
  domain: string
  belongs_to?: string | null
  reason: string
  what_to_do?: string | null
}

export interface ImportPlan {
  source: ImportSource
  start_notice?: string | null
  not_imported?: NotImportedWorkload[]
  excluded_domains?: ExcludedDomain[]
  summary: {
    headline: string
  }
  project: {
    name: string
    project_type: string
  }
  deployment: {
    env_vars?: Record<string, unknown> | null
  }
}

export interface CreatePlanResponse {
  session_id: string
  can_execute: boolean
  plan: ImportPlan
}

export interface StepResult {
  step_id: string
  step_title: string
  success: boolean
  skipped?: boolean
  message: string
}

export interface ExecuteImportResponse {
  status: 'completed' | 'imported-not-started' | 'failed' | string
  project_id?: number | null
  step_results: StepResult[]
}

export type ImportOutcome = 'running' | 'not-started' | 'failed'

/**
 * What an executed import ended as. Only `completed` means the application
 * was started and answered; anything this build does not know counts as
 * failed, so it is never shown as a success.
 */
export function importOutcome(
  status: ExecuteImportResponse['status']
): ImportOutcome {
  if (status === 'completed') return 'running'
  if (status === 'imported-not-started') return 'not-started'
  return 'failed'
}

/**
 * Servers that understand `start: false` put the notice on every plan. One
 * that does not would ignore the field and start the application anyway.
 */
export function canImportAsChosen(
  start: boolean,
  notice: string | null | undefined
): boolean {
  return start || Boolean(notice)
}

export const OUTCOME_TITLES: Record<ImportOutcome, string> = {
  running: 'Import completed',
  'not-started': 'Imported, not started',
  failed: 'Import failed',
}

export const OUTCOME_TITLE_KEYS: Record<ImportOutcome, TranslationKey> = {
  running: 'importResult.outcome.running',
  'not-started': 'importResult.outcome.notStarted',
  failed: 'importResult.outcome.failed',
}

export function getOutcomeTitle(
  outcome: ImportOutcome,
  t?: TranslateFn
): string {
  return t ? t(OUTCOME_TITLE_KEYS[outcome]) : OUTCOME_TITLES[outcome]
}

export type StepOutcome = 'succeeded' | 'skipped' | 'failed'

/** A step that failed is failed even when it also says it was skipped. */
export function stepOutcome(
  step: Pick<StepResult, 'success' | 'skipped'>
): StepOutcome {
  if (!step.success) return 'failed'
  return step.skipped ? 'skipped' : 'succeeded'
}

export const STEP_LABELS: Record<StepOutcome, string> = {
  succeeded: 'Succeeded',
  skipped: 'Skipped',
  failed: 'Failed',
}

export const STEP_LABEL_KEYS: Record<StepOutcome, TranslationKey> = {
  succeeded: 'importResult.step.succeeded',
  skipped: 'importResult.step.skipped',
  failed: 'importResult.step.failed',
}

export function getStepLabel(outcome: StepOutcome, t?: TranslateFn): string {
  return t ? t(STEP_LABEL_KEYS[outcome]) : STEP_LABELS[outcome]
}
