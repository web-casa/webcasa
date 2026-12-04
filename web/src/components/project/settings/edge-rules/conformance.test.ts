// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// Runs conformance fixtures through the API adapters and in-browser tester.
// If the optional Rust crate fixtures directory is present, those files are
// included as well.

import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  groupFromApi,
  actionFromApi,
  groupToApi,
  sampleFromApi,
  type ApiAction,
  type ApiGroup,
  type ApiSampleRequest,
} from './api'
import { evaluateRules, type Decision, type RuleOutcome } from './evaluate'
import type { EdgeRule, RuleMode } from './types'

interface Fixture {
  description: string
  rules: Array<{
    id: number
    enabled?: boolean
    mode?: RuleMode
    environment_id?: number | null
    expression: ApiGroup
    action: ApiAction
  }>
  cases: Array<{
    name: string
    request: ApiSampleRequest
    decision: {
      kind: Decision['kind']
      rule_id?: number
      status?: number
      location?: string
    }
    trace?: RuleOutcome[]
  }>
}

const BUILTIN_FIXTURES: Fixture[] = [
  {
    description: 'edge rule API adapter conformance',
    rules: [
      {
        id: 1,
        mode: 'enforce',
        expression: {
          id: 'g1',
          combinator: 'all',
          children: [
            { kind: 'condition', id: 'c1', field: 'path', op: 'eq', values: ['/admin'] },
            { kind: 'condition', id: 'c2', field: 'country', op: 'in', values: ['ES', 'PT'] },
          ],
        },
        action: { type: 'allow' },
      },
      {
        id: 2,
        mode: 'enforce',
        expression: {
          id: 'g2',
          combinator: 'all',
          children: [
            { kind: 'condition', id: 'c3', field: 'path', op: 'starts_with', values: ['/admin'] },
          ],
        },
        action: { type: 'block', status: 403 },
      },
      {
        id: 3,
        mode: 'log_only',
        expression: {
          id: 'g3',
          combinator: 'all',
          children: [
            { kind: 'condition', id: 'c4', field: 'header', key: 'X-Debug', op: 'exists', values: [] },
          ],
        },
        action: { type: 'log' },
      },
      {
        id: 4,
        mode: 'enforce',
        expression: {
          id: 'g4',
          combinator: 'all',
          children: [
            { kind: 'condition', id: 'c5', field: 'path', op: 'eq', values: ['/old'] },
          ],
        },
        action: { type: 'redirect', status: 301, target: '/new' },
      },
    ],
    cases: [
      {
        name: 'allows matching path and country before block rule',
        request: { method: 'GET', url: 'https://example.test/admin', country: 'ES' },
        decision: { kind: 'allow', rule_id: 1 },
        trace: ['decided', 'not_reached', 'not_reached', 'not_reached'],
      },
      {
        name: 'blocks /admin for non-matching country',
        request: { method: 'GET', url: 'https://example.test/admin', country: 'US' },
        decision: { kind: 'block', rule_id: 2, status: 403 },
        trace: ['no_match', 'decided', 'not_reached', 'not_reached'],
      },
      {
        name: 'records log rule and forwards when no terminal rule matches',
        request: {
          method: 'GET',
          url: 'https://example.test/health',
          headers: [{ name: 'X-Debug', value: '1' }],
        },
        decision: { kind: 'forward' },
        trace: ['no_match', 'no_match', 'logged', 'no_match'],
      },
      {
        name: 'redirects matching path with status and location',
        request: { method: 'GET', url: 'https://example.test/old' },
        decision: { kind: 'redirect', rule_id: 4, status: 301, location: '/new' },
      },
    ],
  },
]

const dir = join(
  import.meta.dir,
  '../../../../../../crates/temps-edge-rules/tests/conformance'
)
const externalFixtures: Fixture[] = existsSync(dir)
  ? readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((file) => JSON.parse(readFileSync(join(dir, file), 'utf8')) as Fixture)
  : []

const fixtures: Fixture[] = [...BUILTIN_FIXTURES, ...externalFixtures]

for (const fixture of fixtures) {
  const rules: EdgeRule[] = fixture.rules.map((r) => ({
    id: String(r.id),
    revision: 1,
    name: `rule ${r.id}`,
    enabled: r.enabled ?? true,
    mode: r.mode ?? 'enforce',
    environmentId: r.environment_id ?? null,
    expression: groupFromApi(r.expression),
    action: actionFromApi(r.action),
    createdAt: '',
    updatedAt: '',
  }))

  describe(fixture.description, () => {
    for (const c of fixture.cases) {
      test(c.name, () => {
        const result = evaluateRules(rules, sampleFromApi(c.request))
        const d = result.decision
        const got = {
          kind: d.kind,
          rule_id: 'ruleId' in d ? Number(d.ruleId) : undefined,
          status: 'status' in d ? d.status : undefined,
          location: 'location' in d ? d.location : undefined,
        }
        expect(got).toEqual({
          kind: c.decision.kind,
          rule_id: c.decision.rule_id,
          status: c.decision.status,
          location: c.decision.location,
        })
        if (c.trace) {
          expect(result.trace.map((t) => t.outcome)).toEqual(c.trace)
        }
      })
    }
  })
}

test('API conversion round-trips list values and keys', () => {
  const api: ApiGroup = {
    id: 'root',
    combinator: 'all',
    children: [
      {
        kind: 'condition',
        id: 'c1',
        field: 'country',
        op: 'in',
        values: ['ES', 'PT'],
      },
      {
        kind: 'condition',
        id: 'c2',
        field: 'header',
        key: 'X-Api-Key',
        op: 'exists',
        values: [],
      },
    ],
  }
  const back = groupToApi(groupFromApi(api))
  expect(back.children?.[0]).toMatchObject({ values: ['ES', 'PT'] })
  expect(back.children?.[1]).toMatchObject({ key: 'X-Api-Key', values: [] })
})
