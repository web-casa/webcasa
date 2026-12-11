// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import type { IncomingMessage } from 'node:http'
import { PassThrough } from 'node:stream'
import {
  decodeChunkedBody,
  describeUpgradeRejection,
  readBoundedBody,
  readRejectionBody,
} from './terminal-session.js'

describe('describeUpgradeRejection', () => {
  test('surfaces the problem document detail the server sent', () => {
    const body = JSON.stringify({
      type: 'about:blank',
      title: 'Terminal Unavailable',
      status: 409,
      detail: 'Could not attach a terminal to workspace ws_test: PTY unavailable.',
    })
    const message = describeUpgradeRejection(409, body, 'ws_test')
    expect(message).toContain('ws_test')
    expect(message).toContain('Terminal Unavailable')
    expect(message).toContain('PTY unavailable')
    expect(message).not.toContain('HTTP 409')
  })

  test('falls back to the title when there is no detail', () => {
    const message = describeUpgradeRejection(
      429,
      JSON.stringify({ title: 'Too Many Terminals' }),
      'ws_test',
    )
    expect(message).toContain('Too Many Terminals')
    expect(message).toContain('HTTP 429')
  })

  test('does not trust a non-problem body', () => {
    // A reverse proxy's HTML error page must not be echoed at the user.
    const message = describeUpgradeRejection(
      502,
      '<html><body>Bad Gateway</body></html>',
      'ws_test',
    )
    expect(message).toContain('HTTP 502')
    expect(message).toContain('ws_test')
    expect(message).not.toContain('<html>')
  })

  test('ignores non-string problem fields', () => {
    const message = describeUpgradeRejection(
      409,
      JSON.stringify({ title: 7, detail: { nested: true } }),
      'ws_test',
    )
    expect(message).toContain('HTTP 409')
  })

  test('copes with an empty body', () => {
    expect(describeUpgradeRejection(409, '', 'ws_test')).toContain('HTTP 409')
  })
})

describe('decodeChunkedBody', () => {
  const chunked = (parts: string[]) =>
    Buffer.from(
      parts
        .map((p) => `${Buffer.byteLength(p).toString(16)}\r\n${p}\r\n`)
        .join('') + '0\r\n\r\n',
    )

  test('leaves an unframed body untouched', () => {
    const raw = Buffer.from('{"detail":"plain"}')
    expect(decodeChunkedBody(raw).toString()).toBe('{"detail":"plain"}')
  })

  test('joins chunks so the problem document parses again', () => {
    const body = decodeChunkedBody(
      chunked(['{"title":"Terminal Unavail', 'able","detail":"run setup"}']),
    ).toString()
    expect(describeUpgradeRejection(409, body, 'ws_test')).toContain('run setup')
  })

  test('counts chunk sizes in bytes, not characters', () => {
    const body = decodeChunkedBody(chunked(['{"detail":"é—ü', '"}'])).toString()
    expect(JSON.parse(body)).toEqual({ detail: 'é—ü' })
  })

  test('honours chunk extensions', () => {
    const raw = Buffer.from('5;name=value\r\nhello\r\n0\r\n\r\n')
    expect(decodeChunkedBody(raw).toString()).toBe('hello')
  })

  test('keeps what arrived when the body is cut off mid-chunk', () => {
    const raw = Buffer.from('a\r\nhello')
    expect(decodeChunkedBody(raw).toString()).toBe('hello')
  })

  test('does not mistake ordinary text for framing', () => {
    const raw = Buffer.from('Bad Gateway\r\n')
    expect(decodeChunkedBody(raw)).toEqual(raw)
  })
})

describe('readBoundedBody', () => {
  test('returns the whole body when the response ends', async () => {
    const stream = new PassThrough()
    const read = readBoundedBody(stream, 1024, 1000)
    stream.write('{"detail":')
    stream.end('"ok"}')
    expect((await read).toString()).toBe('{"detail":"ok"}')
  })

  test('settles at the deadline for a response that never ends', async () => {
    const stream = new PassThrough()
    const read = readBoundedBody(stream, 1024, 50)
    stream.write('partial')
    const started = Date.now()
    const body = await read
    expect(body.toString()).toBe('partial')
    expect(Date.now() - started).toBeLessThan(1000)
    // The socket is not kept open behind the failed attach.
    expect(stream.destroyed).toBe(true)
  })

  test('stops reading and destroys the stream at the byte cap', async () => {
    const stream = new PassThrough()
    const read = readBoundedBody(stream, 8, 5000)
    stream.write(Buffer.alloc(32, 0x61))
    const body = await read
    expect(body.length).toBe(8)
    expect(stream.destroyed).toBe(true)
  })

  test('keeps only the leading bytes of one chunk far larger than the cap', async () => {
    const stream = new PassThrough()
    const read = readBoundedBody(stream, 16, 5000)
    const huge = Buffer.alloc(1024 * 1024, 0x62)
    huge.write('HEAD', 0)
    stream.write(huge)
    const body = await read
    expect(body.length).toBe(16)
    expect(body.subarray(0, 4).toString()).toBe('HEAD')
  })

  test('cuts exactly at the cap when the limit falls inside a later chunk', async () => {
    const stream = new PassThrough()
    const read = readBoundedBody(stream, 10, 5000)
    stream.write('abcdef')
    // Let the first chunk be consumed before the second arrives.
    await new Promise((r) => setTimeout(r, 10))
    stream.write('ghijklmnop')
    expect((await read).toString()).toBe('abcdefghij')
    expect(stream.destroyed).toBe(true)
  })

  test('settles when the stream errors', async () => {
    const stream = new PassThrough()
    const read = readBoundedBody(stream, 1024, 5000)
    stream.write('x')
    stream.destroy(new Error('reset'))
    expect((await read).toString()).toBe('x')
  })
})

describe('readRejectionBody', () => {
  test('decodes Bun-style chunked HTTP rejection bodies end-to-end', async () => {
    const stream = new PassThrough()
    const reading = readRejectionBody(stream as unknown as IncomingMessage)
    const part1 = '{"title":"Conflict",'
    const part2 = '"detail":"already running"}'
    stream.write(`${Buffer.byteLength(part1).toString(16)}\r\n${part1}\r\n`)
    stream.end(`${Buffer.byteLength(part2).toString(16)}\r\n${part2}\r\n0\r\n\r\n`)
    const text = await reading
    expect(JSON.parse(text)).toEqual({ title: 'Conflict', detail: 'already running' })
  })
})
