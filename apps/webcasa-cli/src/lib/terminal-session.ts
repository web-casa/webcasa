// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Shared interactive PTY WebSocket session helpers used by `endpoint.ts`
 * (`output: 'terminal'` and WebSocket upgrade rejection reporting).
 */
import type { IncomingMessage } from 'node:http'
import type { Readable } from 'node:stream'
import WebSocket from 'ws'

import { colors, info, newline, warning } from '../ui/output.js'

export interface ShellOptions {
  tab?: string
  cmd?: string
}

/** Most of a rejected upgrade's response body we will buffer. */
const MAX_REJECTION_BODY_BYTES = 16 * 1024

/**
 * Longest we wait for a rejected upgrade's body. The status line already told
 * us it failed; the body only adds the explanation, so a peer that sends
 * headers and then stalls must not be able to hold the command open.
 */
const REJECTION_BODY_TIMEOUT_MS = 3_000

/**
 * Turn a rejected WebSocket upgrade into the sentence the user should see.
 *
 * The server refuses before upgrading with an RFC 7807 problem document, and
 * its `detail` says what is actually wrong. Bodies that are not problem
 * documents (a proxy's HTML error page, an empty response) fall back to the
 * status line, so this never makes things worse.
 */
export function describeUpgradeRejection(
  status: number,
  body: string,
  id: string,
): string {
  let title: string | undefined
  let detail: string | undefined
  try {
    const parsed: unknown = JSON.parse(body)
    if (parsed !== null && typeof parsed === 'object') {
      const problem = parsed as { title?: unknown; detail?: unknown }
      if (typeof problem.title === 'string') title = problem.title
      if (typeof problem.detail === 'string') detail = problem.detail
    }
  } catch {
    // Not JSON — fall through to the generic message.
  }
  if (detail) {
    return `Could not open a terminal in ${id}: ${title ? `${title} — ` : ''}${detail}`
  }
  if (title) {
    return `Could not open a terminal in ${id}: ${title} (HTTP ${status})`
  }
  return (
    `Could not open a terminal in ${id}: the server refused the connection ` +
    `(HTTP ${status}).`
  )
}

/**
 * Undo HTTP/1.1 chunked transfer framing (`<hex size>[;ext]\r\n<data>\r\n …
 * 0\r\n`) when `raw` carries it, otherwise return `raw` unchanged.
 *
 * Node's HTTP client strips the framing before the body reaches us; Bun's
 * `ws` compatibility layer hands it through verbatim, which made a perfectly
 * valid chunked problem document unparsable. Working on bytes, not text,
 * because chunk sizes count bytes and a multi-byte character would otherwise
 * shift every later boundary.
 *
 * Tolerant of truncation (the read is capped): it returns whatever whole
 * data was seen rather than failing.
 */
export function decodeChunkedBody(raw: Buffer): Buffer {
  const header = /^([0-9a-fA-F]{1,8})(?:;[^\r\n]*)?\r\n/
  const looksFramed = (at: number): RegExpExecArray | null => {
    // Only a few bytes: no need to stringify the whole body.
    return header.exec(raw.subarray(at, at + 64).toString('latin1'))
  }
  if (!looksFramed(0)) return raw

  const out: Buffer[] = []
  let at = 0
  for (;;) {
    const match = looksFramed(at)
    if (!match) break
    const size = Number.parseInt(match[1]!, 16)
    at += match[0].length
    if (size === 0) break
    // A partial final chunk (cap or cut connection) still contributes.
    out.push(raw.subarray(at, Math.min(at + size, raw.length)))
    at += size + 2 // data, then the CRLF that ends the chunk
    if (at >= raw.length) break
  }
  return Buffer.concat(out)
}

/**
 * Read at most `maxBytes` of `stream` within `timeoutMs`, then stop.
 *
 * Always settles: on end, error, close, the byte cap, or the deadline — and in
 * the last two cases the stream is destroyed, so a peer that sends a rejection
 * and then leaves the response open can neither hold the command nor keep a
 * socket. At most `maxBytes` are ever retained, even when one chunk is larger
 * (only the part that fits is copied). Whatever arrived is returned; this is
 * for error reporting, so a short read is a degraded message, not a failure.
 */
export function readBoundedBody(
  stream: Readable,
  maxBytes = MAX_REJECTION_BODY_BYTES,
  timeoutMs = REJECTION_BODY_TIMEOUT_MS,
): Promise<Buffer> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = []
    let size = 0
    let settled = false
    const done = (destroy: boolean) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (destroy) stream.destroy()
      resolve(Buffer.concat(chunks, size))
    }
    const timer = setTimeout(() => done(true), timeoutMs)
    stream.on('data', (chunk: Buffer | string) => {
      if (settled) return
      const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk
      // Keep only what still fits: a single oversized chunk must not be
      // retained whole (a `subarray` of it would pin its entire allocation).
      const room = maxBytes - size
      const kept = buf.length > room ? Buffer.from(buf.subarray(0, room)) : buf
      chunks.push(kept)
      size += kept.length
      if (size >= maxBytes) done(true)
    })
    stream.on('end', () => done(false))
    stream.on('error', () => done(false))
    stream.on('close', () => done(false))
  })
}

/** Read a rejected upgrade's response body for error reporting. */
export async function readRejectionBody(res: IncomingMessage): Promise<string> {
  const raw = await readBoundedBody(res)
  return decodeChunkedBody(raw).toString('utf8')
}

/** Current terminal size, falling back to a sane default when not a TTY. */
export function terminalSize(): { cols: number; rows: number } {
  return {
    cols: process.stdout.columns || 80,
    rows: process.stdout.rows || 24,
  }
}

/**
 * Drive an attached terminal socket until it closes. Shared by every PTY
 * WebSocket with this protocol: binary frames are terminal bytes, text frames
 * JSON control events.
 */
export function runSession(
  socket: WebSocket,
  id: string,
  options: ShellOptions,
  hint = `Check that ${id} exists and is reachable.`,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let rawModeEngaged = false
    let exitCode = 0
    let settled = false
    let programExited = false
    let detachRequested = false
    let reattached = false

    const restore = () => {
      if (rawModeEngaged && process.stdin.isTTY) {
        process.stdin.setRawMode(false)
        rawModeEngaged = false
      }
      process.stdin.pause()
      process.stdin.removeListener('data', onStdin)
      process.stdout.removeListener('resize', onResize)
    }

    const finish = (err?: Error) => {
      if (settled) return
      settled = true
      restore()
      if (err) reject(err)
      else resolve()
    }

    const CTRL_P = 0x10
    const CTRL_Q = 0x11
    let sawCtrlP = false

    const onStdin = (chunk: Buffer) => {
      if (socket.readyState !== WebSocket.OPEN) return

      for (let i = 0; i < chunk.length; i++) {
        const byte = chunk[i]!
        if (sawCtrlP) {
          sawCtrlP = false
          if (byte === CTRL_Q) {
            detachRequested = true
            socket.close()
            return
          }
          socket.send(Buffer.from([CTRL_P, byte]))
          continue
        }
        if (byte === CTRL_P) {
          sawCtrlP = true
          continue
        }
        socket.send(Buffer.from([byte]))
      }
    }

    const onResize = () => {
      if (socket.readyState !== WebSocket.OPEN) return
      const { cols, rows } = terminalSize()
      socket.send(JSON.stringify({ type: 'resize', cols, rows }))
    }

    socket.on('open', () => {
      process.stdin.setRawMode(true)
      rawModeEngaged = true
      process.stdin.resume()
      process.stdin.on('data', onStdin)
      process.stdout.on('resize', onResize)
    })

    socket.on('message', (data: Buffer, isBinary: boolean) => {
      if (isBinary) {
        process.stdout.write(data)
        return
      }
      let event: {
        type?: string
        code?: number
        message?: string
        existed?: boolean
      }
      try {
        event = JSON.parse(data.toString())
      } catch {
        return
      }
      if (event.type === 'ready') {
        reattached = event.existed === true
        process.stdout.write(
          reattached
            ? `${colors.muted(`— reattached to tab '${options.tab ?? 'main'}', restoring recent output —`)}\r\n`
            : `${colors.muted(`— new session in tab '${options.tab ?? 'main'}' —`)}\r\n`,
        )
      } else if (event.type === 'exit') {
        exitCode = event.code ?? 0
        programExited = true
        socket.close()
      } else if (event.type === 'error') {
        restore()
        newline()
        warning(`Terminal error: ${event.message ?? 'unknown'}`)
      }
    })

    socket.on('unexpected-response', (_req, res: IncomingMessage) => {
      const status = res.statusCode ?? 0
      void readRejectionBody(res).then((body) => {
        res.destroy()
        finish(new Error(describeUpgradeRejection(status, body, id)))
      })
    })

    socket.on('error', (err: Error) => {
      finish(
        new Error(
          `Could not open a terminal in ${id}: ${err.message}. ${hint}`,
        ),
      )
    })

    socket.on('close', (code: number, reason: Buffer) => {
      restore()
      if (code !== 1000 && code !== 1005 && code !== 1006) {
        const detail = reason.toString().trim()
        finish(
          new Error(
            `Terminal closed unexpectedly (code ${code})${detail ? `: ${detail}` : ''}`,
          ),
        )
        return
      }
      const tab = options.tab ?? 'main'
      newline()
      if (programExited) {
        info(
          `Session ended in ${colors.primary(id)} (tab ${tab}${
            exitCode !== 0 ? `, exit ${exitCode}` : ''
          }). ` +
            'That tab is gone — reattaching starts a fresh shell. To keep a ' +
            'session alive, detach with Ctrl-P Ctrl-Q or just close the ' +
            'window instead of exiting.',
        )
      } else {
        info(
          `${detachRequested ? 'Detached' : 'Disconnected'} from ${colors.primary(id)} (tab ${tab}). ` +
            'Anything running in it keeps running — reattach with the same ' +
            'command to pick up where you left off.',
        )
      }
      if (exitCode !== 0) {
        process.exitCode = exitCode
      }
      finish()
    })
  })
}
