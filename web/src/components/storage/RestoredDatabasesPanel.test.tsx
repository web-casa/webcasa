// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, it } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import type { RestoredDatabasesReport } from '@/api/client/types.gen'
import {
  RestoredDatabasesError,
  RestoredDatabasesView,
} from './RestoredDatabasesPanel'

const report: RestoredDatabasesReport = {
  restore_run_id: 42,
  restored_at: '2026-10-12T12:00:00Z',
  truncated: false,
  databases: [
    {
      name: 'postgres',
      kind: 'system',
      usable_by_link: false,
      used_by: [],
      used_by_other_projects: false,
    },
    {
      name: 'service_default',
      kind: 'service',
      usable_by_link: true,
      used_by: [],
      used_by_other_projects: false,
    },
    {
      name: 'shop_prod',
      kind: 'unused',
      usable_by_link: true,
      used_by: [],
      used_by_other_projects: false,
    },
    {
      name: 'billing_prod',
      kind: 'linked',
      usable_by_link: true,
      used_by: [
        {
          project_id: 2,
          project_name: 'Billing',
          environment_name: 'production',
        },
      ],
      used_by_other_projects: false,
    },
  ],
  roles: [{ name: 'postgres', superuser: true }],
  missing: [
    {
      project_id: 1,
      project_name: 'Shop',
      project_slug: 'shop',
      database_provisioning_mode: 'project_environment',
      environment_name: 'production',
      environment_names: ['production', 'staging'],
      expected_database: 'shop_production',
      suggested_database: 'shop_prod',
    },
    {
      project_id: 1,
      project_name: 'Shop',
      project_slug: 'shop',
      database_provisioning_mode: 'project_environment',
      environment_name: 'staging',
      environment_names: ['production', 'staging'],
      expected_database: 'shop_staging',
      suggested_database: 'shop_prod',
    },
  ],
}

const render = (props: Partial<Parameters<typeof RestoredDatabasesView>[0]>) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <RestoredDatabasesView report={report} onUse={() => {}} {...props} />
    </MemoryRouter>
  )

describe('RestoredDatabasesView', () => {
  it('names the project that misses its data and offers the restored one', () => {
    const html = render({})
    expect(html).toContain('Restored data no linked app reads')
    expect(html).toContain(
      '(production, staging) reads shop_production and shop_staging'
    )
    expect(html).toContain('title="Point Shop at shop_prod"')
    expect(html).toContain('>shop_prod</span>')
    expect(html).toContain('href="/projects/shop"')
  })

  it('shows only the summary when every restored database is read', () => {
    const html = render({ report: { ...report, missing: [] } })
    expect(html).not.toContain('Restored data no linked app reads')
    expect(html).toContain('Last restore brought back 4 databases and 1 user')
  })

  it('explains what to do when no restored database can be a link name', () => {
    const html = render({
      report: {
        ...report,
        databases: report.databases.filter((d) => d.name !== 'shop_prod'),
      },
    })
    expect(html).toContain('Rename a restored database')
    expect(html).not.toContain('>Use</button>')
  })

  it('locks every action while a link is being changed', () => {
    const html = render({ pendingProjectId: 1 })
    expect(html).toMatch(
      /<button[^>]*disabled[^>]*title="Point Shop at shop_prod"/
    )
  })
})

describe('RestoredDatabasesError', () => {
  it('says the report failed, with why and a Retry', () => {
    const html = renderToStaticMarkup(
      <RestoredDatabasesError
        detail="Service 5 is unreachable"
        retrying={false}
        onRetry={() => {}}
      />
    )
    expect(html).toContain('Could not load what the last restore brought back')
    expect(html).toContain('Service 5 is unreachable')
    expect(html).toMatch(/<button[^>]*>Retry<\/button>/)
  })

  it('locks Retry while the report is being read again', () => {
    const html = renderToStaticMarkup(
      <RestoredDatabasesError detail="down" retrying onRetry={() => {}} />
    )
    expect(html).toMatch(/<button[^>]*disabled[^>]*>.*Retry<\/button>/)
  })
})
