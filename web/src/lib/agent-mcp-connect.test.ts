// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import {
  buildMcpConnectPrompt,
  connectsDirectly,
  type McpConnectInput,
} from './agent-mcp-connect'

const ORIGIN = 'https://panel.example.com'
const CLI = 'bunx @webcasa/cli@0.1.38'
/** Every command after the sign-in runs as the account it verified. */
const AS = `${CLI} --target-context panel-example-com`

function prompt(input: Partial<McpConnectInput> = {}, locale?: string): string {
  return buildMcpConnectPrompt(
    {
      origin: ORIGIN,
      cliVersion: '0.1.38',
      access: 'read',
      ...input,
    },
    locale
  )
}

describe('every prompt', () => {
  test.each([
    ['English read-only', prompt()],
    ['English read-write', prompt({ access: 'write' })],
    ['Chinese read-only', prompt({}, 'zh-CN')],
    ['Chinese read-write', prompt({ access: 'write', locale: 'zh-CN' })],
  ])(
    '%s: signs in with the CLI, asks for no secret, and contains no Temps or external plugin paths',
    (_name, text) => {
      expect(text).toContain(
        `${CLI} login ${ORIGIN} --context panel-example-com --no-wait`
      )
      expect(text).toContain(
        `${CLI} login ${ORIGIN} --context panel-example-com --resume`
      )
      expect(text).not.toMatch(/tk_[A-Za-z0-9]{40}/)
      expect(text).not.toMatch(/\btemps\b/i)
      expect(text).not.toContain('plugin.')
      expect(text).not.toContain('/plugins/')
      // Steps are numbered without a gap.
      const steps = [...text.matchAll(/^(\d)\. /gm)].map((m) => Number(m[1]))
      expect(steps).toEqual([1, 2, 3, 4, 5])
    }
  )
})

describe('through Web.Casa', () => {
  test('read only is the plain command', () => {
    const text = prompt()
    expect(text).toContain(`${AS} mcp add <your-client> --url ${ORIGIN} --yes`)
    expect(text).toContain('Never ask me for a password or a key.')
    expect(text).not.toContain('--write')
    expect(text).not.toContain('confirm_action')
  })

  test('write asks for the write tools, and for a yes before each change', () => {
    const text = prompt({ access: 'write' })
    expect(text).toContain(`--url ${ORIGIN} --write --yes`)
    expect(text).toContain('before you call confirm_action')
  })

  test('replacing comes after the add that proved the new one, and after a yes', () => {
    const text = prompt()
    expect(text.indexOf('mcp status')).toBeLessThan(text.indexOf('mcp add'))
    expect(text.indexOf('mcp add')).toBeLessThan(text.indexOf('mcp remove'))
    expect(text).toContain('wait for my yes')
  })

  test('supports zh-CN locale via parameter or input option', () => {
    const zhRead = prompt({}, 'zh-CN')
    expect(zhRead).toContain('请通过 MCP 连接到我的 Web.Casa 实例。')
    expect(zhRead).toContain('访问权限：只读')
    expect(zhRead).toContain('绝不要向我索要密码或密钥。')
    expect(zhRead).not.toContain('confirm_action')

    const zhWrite = prompt({ access: 'write', locale: 'zh-CN' })
    expect(zhWrite).toContain('访问权限：读写')
    expect(zhWrite).toContain(`--url ${ORIGIN} --write --yes`)
    expect(zhWrite).toContain('confirm_action')
  })

  test('every command is one a shell takes as it is, at an IPv6 address too', () => {
    const text = prompt({
      origin: 'http://[::1]:8080',
    })
    const add = text.split('\n').find((line) => line.includes('mcp add'))
    expect(add).toContain("--url 'http://[::1]:8080'")
  })
})

test('a name that is not a valid extension name is rejected by connectsDirectly', () => {
  for (const name of [
    'a;rm',
    '../x',
    'A',
    '',
    '$(id)',
    '-x',
    'x-',
    'webcasa',
    'temps',
    'plugins',
  ])
    expect(connectsDirectly(name)).toBe(false)
})

test('an address that is not one is left for the person to fill in', () => {
  const text = prompt({ origin: 'javascript:alert(1)' })
  expect(text).not.toContain('javascript')
  expect(text).toContain('<address-of-my-webcasa-instance>')
})
