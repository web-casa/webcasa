// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type {
  MissingLinkedDatabase,
  RestoredDatabase,
  RestoredDatabasesReport,
  RestoreRunView,
} from '@/api/client/types.gen'
import {
  selectPluralKey,
  translate,
  type Locale,
  type TranslateFn,
} from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/** One linked project whose database the backup does not have. */
export type MissingProject = {
  projectId: number
  projectName: string
  projectSlug: string
  /** What each environment (or the whole project) reads today. */
  expected: { environment: string | null; database: string }[]
  /** Environments that would all read one database after the change. */
  environmentNames: string[]
  suggested: string | null
}

/** Group the missing databases by project, in report order. */
export function missingProjects(
  missing: MissingLinkedDatabase[]
): MissingProject[] {
  const byProject = new Map<number, MissingProject>()
  for (const entry of missing) {
    const existing = byProject.get(entry.project_id)
    const expected = {
      environment: entry.environment_name ?? null,
      database: entry.expected_database,
    }
    if (existing) {
      existing.expected.push(expected)
      existing.suggested ??= entry.suggested_database ?? null
    } else {
      byProject.set(entry.project_id, {
        projectId: entry.project_id,
        projectName: entry.project_name,
        projectSlug: entry.project_slug,
        expected: [expected],
        environmentNames: entry.environment_names,
        suggested: entry.suggested_database ?? null,
      })
    }
  }
  return [...byProject.values()]
}

/** Restored databases no linked project reads that a link can point at. */
export function candidateDatabases(report: RestoredDatabasesReport): string[] {
  return report.databases
    .filter((database) => database.kind === 'unused' && database.usable_by_link)
    .map((database) => database.name)
}

/** The database preselected for a project: the suggestion, else the first. */
export function defaultChoice(
  project: MissingProject,
  candidates: string[]
): string | null {
  if (project.suggested && candidates.includes(project.suggested)) {
    return project.suggested
  }
  return candidates[0] ?? null
}

/**
 * Pointing a link at one database makes every environment read it, which
 * mixes data when the project has more than one: ask first.
 */
export function needsConfirmation(project: MissingProject): boolean {
  return project.environmentNames.length > 1
}

/**
 * What the project reads today, after its name: "(production) reads
 * shop_production", "(production, staging) reads shop_production and
 * shop_staging", or "reads shop" for a whole project.
 */
export function expectedLine(
  project: MissingProject,
  t: TranslateFn = defaultT
): string {
  const environments = project.expected
    .map(({ environment }) => environment)
    .filter((environment): environment is string => environment !== null)
  const databases = project.expected.map(({ database }) => database)
  const separator = t('restoredDbs.expected.listSeparator')
  const listed =
    databases.length > 1
      ? t('restoredDbs.expected.listPair', {
          head: databases.slice(0, -1).join(separator),
          last: databases[databases.length - 1],
        })
      : databases.join('')
  return environments.length > 0
    ? t('restoredDbs.expected.withEnvironments', {
        environments: environments.join(separator),
        databases: listed,
      })
    : t('restoredDbs.expected.projectOnly', { databases: listed })
}

/** How a restored database relates to the service, for its row. */
export function databaseRole(
  database: RestoredDatabase,
  t: TranslateFn = defaultT
): string {
  switch (database.kind) {
    case 'linked': {
      const readers = database.used_by.map((use) =>
        use.environment_name
          ? `${use.project_name} (${use.environment_name})`
          : use.project_name
      )
      if (database.used_by_other_projects)
        readers.push(t('restoredDbs.role.anotherProject'))
      return t('restoredDbs.role.readBy', {
        readers: readers.join(t('restoredDbs.expected.listSeparator')),
      })
    }
    case 'unused':
      return t('restoredDbs.role.unused')
    case 'service':
      return t('restoredDbs.role.service')
    case 'system':
      return t('restoredDbs.role.system')
    case 'sandbox':
      return t('restoredDbs.role.sandbox')
  }
}

/** "3 databases and 2 users", with "+" when a list was cut. */
export function restoredSummary(
  report: RestoredDatabasesReport,
  t: TranslateFn = defaultT,
  locale: Locale = 'en'
): string {
  const more = report.truncated ? '+' : ''
  const dbKey = selectPluralKey(
    locale,
    report.databases.length,
    'restoredDbs.summary.databaseOne',
    'restoredDbs.summary.databaseOther'
  )
  const userKey = selectPluralKey(
    locale,
    report.roles.length,
    'restoredDbs.summary.userOne',
    'restoredDbs.summary.userOther'
  )
  return t('restoredDbs.summary.combined', {
    databases: t(dbKey, { count: report.databases.length, more }),
    users: t(userKey, { count: report.roles.length, more }),
  })
}

/** How long after a restore finishes the page waits for what it recorded. */
export const RESTORED_INVENTORY_WAIT_MS = 2 * 60 * 1000

/** How often the page asks for the report while it waits. */
export const RESTORED_INVENTORY_POLL_MS = 3000

/**
 * The service's list of restore runs holds a run that restored into it in
 * place and finished moments ago, while the report still describes an older
 * restore (or none): the run is completed before Temps records what it
 * brought back, so ask again until the report catches up or the wait ends.
 */
export function awaitingRestoredInventory(
  runs: readonly RestoreRunView[] | undefined,
  report: RestoredDatabasesReport | null | undefined,
  now: number
): boolean {
  let latest: { id: number; finishedAt: number } | null = null
  for (const run of runs ?? []) {
    if (run.status !== 'completed' || !run.finished_at) continue
    // A run into a new service restored somewhere else.
    if (run.target_service_id != null || run.target_service_name) continue
    const finishedAt = Date.parse(run.finished_at)
    if (Number.isNaN(finishedAt)) continue
    if (!latest || finishedAt > latest.finishedAt) {
      latest = { id: run.id, finishedAt }
    }
  }
  if (!latest) return false
  if (report && report.restore_run_id >= latest.id) return false
  return now - latest.finishedAt < RESTORED_INVENTORY_WAIT_MS
}
