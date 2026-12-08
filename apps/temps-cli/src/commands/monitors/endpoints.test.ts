// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import { Command } from 'commander'
import { registerMonitorsEndpoints } from './endpoints.js'
import { runWithApi } from '../../lib/mock-api.js'

describe('monitors endpoints (v2)', () => {
  test('registers crons and http-checks subcommands without legacy uptime commands', () => {
    const program = new Command()
    registerMonitorsEndpoints(program)
    const monitors = program.commands.find((c) => c.name() === 'monitors')
    expect(monitors).toBeDefined()
    const subcommands = monitors!.commands.map((c) => c.name()).sort()
    expect(subcommands).toEqual(['crons', 'http-checks'])

    const crons = monitors!.commands.find((c) => c.name() === 'crons')!
    expect(crons.commands.map((c) => c.name()).sort()).toEqual([
      'create',
      'delete',
      'get',
      'list',
      'list-runs',
      'update',
    ])

    const httpChecks = monitors!.commands.find((c) => c.name() === 'http-checks')!
    expect(httpChecks.commands.map((c) => c.name())).toContain('list')
    expect(httpChecks.commands.map((c) => c.name())).toContain('get')
    expect(httpChecks.commands.map((c) => c.name())).toContain('create')
    expect(httpChecks.commands.map((c) => c.name())).toContain('run')
  })

  test('calls live v2 http-checks and crons API routes', async () => {
    const listChecks = await runWithApi(
      registerMonitorsEndpoints,
      ['monitors', 'http-checks', 'list', '-p', '7', '--json'],
      { 'GET /projects/7/http-checks': { items: [] } },
    )
    expect(listChecks.error).toBeUndefined()
    expect(listChecks.requests).toEqual(['GET /projects/7/http-checks'])

    const listCrons = await runWithApi(
      registerMonitorsEndpoints,
      ['monitors', 'crons', 'list', '-p', '7', '--json'],
      { 'GET /projects/7/cron-monitors': { items: [] } },
    )
    expect(listCrons.error).toBeUndefined()
    expect(listCrons.requests).toEqual(['GET /projects/7/cron-monitors'])

    const runCheck = await runWithApi(
      registerMonitorsEndpoints,
      ['monitors', 'http-checks', 'run', '3', '-p', '7', '--json'],
      { 'POST /projects/7/http-checks/3/run': { status: 'ok' } },
    )
    expect(runCheck.error).toBeUndefined()
    expect(runCheck.requests).toEqual(['POST /projects/7/http-checks/3/run'])
  })
})
