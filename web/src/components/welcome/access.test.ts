// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import {
  accessPlan,
  accessProblems,
  accessSummary,
  appAddress,
  consoleOrigin,
  defaultReachFor,
  domainProblem,
  factsFromHost,
  initialChoice,
  nameProblem,
  reachModesFor,
  recordName,
  stageProblems,
  stagesFor,
  zoneOf,
  type AccessChoice,
  type BoxFacts,
} from './access'

const FACTS: BoxFacts = {
  publicIp: '203.0.113.7',
  inbound: null,
  lanIp: '192.168.1.20',
}
const open: BoxFacts = { ...FACTS, inbound: true }
const closed: BoxFacts = { ...FACTS, inbound: false }

const choice = (over: Partial<AccessChoice> = {}): AccessChoice => ({
  audience: 'public',
  mode: 'direct',
  way: 'direct',
  naming: 'wildcard',
  domain: 'apps.example.com',
  ...over,
})

describe('factsFromHost', () => {
  test('an unchecked inbound probe stays unknown', () => {
    const facts = factsFromHost({
      public_ip: '203.0.113.7',
      lan_ip: '192.168.1.20',
      inbound: { checked: false, reachable: null },
    })
    expect(facts).toEqual({
      publicIp: '203.0.113.7',
      lanIp: '192.168.1.20',
      inbound: null,
    })
    expect(
      factsFromHost({
        inbound: { checked: true, reachable: true },
      }).inbound
    ).toBe(true)
  })
})

describe('access', () => {
  test('only direct public HTTPS and local/LAN deferral are offered — no tunnel or private ingress', () => {
    const modes = reachModesFor(FACTS)
    expect(modes.map((m) => m.mode)).toEqual(['direct', 'local_later'])
    expect(initialChoice(FACTS).mode).toBe('direct')
    expect(initialChoice(open).mode).toBe('direct')
    expect(initialChoice(closed).mode).toBe('local_later')
    expect(
      reachModesFor(closed).find((m) => m.mode === 'direct')?.note
    ).toMatch(/don’t answer from the internet/)
  })

  test('stages advance cleanly for direct HTTPS and finish in one step for local/LAN deferral', () => {
    expect(stagesFor('direct')).toEqual(['way', 'naming', 'domain', 'confirm'])
    expect(stagesFor('local_later')).toEqual(['way'])

    const blank = choice({ domain: '' })
    expect(stageProblems(blank, 'way')).toEqual([])
    expect(stageProblems(blank, 'naming')).toEqual([])
    expect(stageProblems(blank, 'domain')).toHaveLength(1)
    expect(
      stageProblems(choice({ mode: 'local_later', domain: '' }), 'confirm')
    ).toEqual([])
  })

  test('plans suggest panel.<domain> for console and A/AAAA records for IPv4/IPv6', () => {
    const direct = accessPlan(choice({ domain: 'apps.example.com' }), closed)
    expect(direct.who).toBe('Anyone on the internet')
    expect(direct.example).toBe('hello.apps.example.com')
    expect(direct.consoleUrl).toBe('https://panel.apps.example.com')
    expect(direct.records[0]).toEqual({
      type: 'A',
      name: '*.apps.example.com',
      value: '203.0.113.7',
      by: 'you',
    })
    expect(
      direct.you.some((y) => y.includes('ports 80 and 443 reach this box'))
    ).toBe(true)

    const v6 = accessPlan(choice({ domain: 'apps.example.com' }), {
      ...closed,
      publicIp: '2001:db8::42',
    })
    expect(v6.records[0]).toEqual({
      type: 'AAAA',
      name: '*.apps.example.com',
      value: '2001:db8::42',
      by: 'you',
    })
  })

  test('addresses, summaries and consoleOrigin use panel.<domain> instead of temps.<domain>', () => {
    expect(appAddress('hello', choice(), FACTS)).toBe('hello.apps.example.com')
    expect(appAddress('hello', null, FACTS)).toBe('hello.192-168-1-20.sslip.io')
    expect(appAddress('hello', choice({ mode: 'local_later' }), FACTS)).toBe(
      'hello.192-168-1-20.sslip.io'
    )
    expect(accessSummary(choice(), FACTS)).toBe(
      'Public · Public direct HTTPS (ports 80 & 443) · *.apps.example.com'
    )
    expect(accessSummary(null, FACTS)).toBe('Later · local / LAN access only')
    expect(
      consoleOrigin(
        choice({ domain: 'apps.example.com' }),
        FACTS,
        'http://localhost:8080'
      )
    ).toBe('https://panel.apps.example.com')
    expect(
      consoleOrigin(
        choice({ mode: 'local_later' }),
        FACTS,
        'http://localhost:8080'
      )
    ).toBe('http://localhost:8080')
  })

  test('a name per app points one record at one app', () => {
    const perApp = choice({
      naming: 'per_app',
      domain: 'shop.example.org',
    })
    expect(recordName(perApp)).toBe('shop.example.org')
    expect(appAddress('landing', perApp, FACTS)).toBe('shop.example.org')
    expect(accessPlan(perApp, FACTS).consoleUrl).toBeNull()
    expect(accessPlan(perApp, FACTS).caveats.join(' ')).toMatch(
      /Each new app asks for its own name/
    )
    expect(nameProblem(choice({ naming: 'per_app', domain: '' }))).toMatch(
      /full name for your first app/
    )
    expect(zoneOf('apps.example.co.uk')).toBe('example.co.uk')
    expect(accessProblems(perApp)).toEqual([])
    expect(domainProblem('https://apps.example.com/')?.suggestion).toBe(
      'apps.example.com'
    )
  })

  test('the stored default reach matches what the server validates', () => {
    expect(defaultReachFor(choice({ domain: ' Apps.Example.COM ' }))).toEqual({
      audience: 'public',
      way: 'direct',
      naming: 'wildcard',
      domain: 'apps.example.com',
    })
    expect(
      defaultReachFor(
        choice({ naming: 'per_app', domain: 'hello.example.com' })
      )
    ).toEqual({
      audience: 'public',
      way: 'direct',
      naming: 'per_app',
      domain: null,
    })
  })
})
