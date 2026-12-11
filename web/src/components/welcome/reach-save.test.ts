// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import { domainProblem } from './access'
import { saveReach, type ReachSaveSteps } from './reach-save'

describe('saveReach', () => {
  test('wildcard direct HTTPS sets preview_domain and records default_reach', async () => {
    const calls: string[] = []
    const steps: ReachSaveSteps = {
      setPreviewDomain: async (domain) => {
        calls.push(`setPreviewDomain:${domain}`)
      },
      recordReach: async (reach) => {
        calls.push(`recordReach:${JSON.stringify(reach)}`)
      },
    }

    const reach = await saveReach(
      { naming: 'wildcard', domain: ' Apps.Example.COM ' },
      steps
    )
    expect(reach).toEqual({
      audience: 'public',
      way: 'direct',
      naming: 'wildcard',
      domain: 'apps.example.com',
    })
    expect(calls).toEqual([
      'setPreviewDomain:apps.example.com',
      'recordReach:{"audience":"public","way":"direct","naming":"wildcard","domain":"apps.example.com"}',
    ])
  })

  test('per-app direct HTTPS records default_reach without overwriting preview_domain', async () => {
    const calls: string[] = []
    const steps: ReachSaveSteps = {
      setPreviewDomain: async (domain) => {
        calls.push(`setPreviewDomain:${domain}`)
      },
      recordReach: async (reach) => {
        calls.push(`recordReach:${JSON.stringify(reach)}`)
      },
    }

    const reach = await saveReach(
      { naming: 'per_app', domain: 'hello.example.com' },
      steps
    )
    expect(reach.domain).toBeNull()
    expect(calls).toEqual([
      'recordReach:{"audience":"public","way":"direct","naming":"per_app","domain":null}',
    ])
  })
})

describe('domainProblem matches the server', () => {
  test('a label over 63 characters is refused before anything is written', () => {
    expect(domainProblem(`${'a'.repeat(63)}.example.com`)).toBeNull()
    expect(domainProblem(`${'a'.repeat(64)}.example.com`)?.reason).toContain(
      '63 characters'
    )
  })

  test('a name over 253 characters is refused', () => {
    const label = 'a'.repeat(60)
    const name = `${[label, label, label, label].join('.')}.example.com`
    expect(name.length).toBeGreaterThan(253)
    expect(domainProblem(name)?.reason).toContain('253 characters')
  })
})
