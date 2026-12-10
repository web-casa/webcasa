// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn } from '@/i18n'

export type LogStreamStatus = 'connecting' | 'connected' | 'complete' | 'error'

export type LogStreamError =
  | { code: 'closed_unexpectedly'; closeCode: number; reason?: string }
  | { code: 'connection_failed'; detail?: string }

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/**
 * Format a structured log stream error for display. Preserves server close
 * reasons, close codes, and browser error messages verbatim; defaults to
 * English when no translator is supplied.
 */
export function formatLogStreamError(
  error: LogStreamError | null | undefined,
  t: TranslateFn = defaultT
): string {
  if (!error) return ''
  if (error.code === 'closed_unexpectedly') {
    if (error.reason) return error.reason
    return t('containerLogs.error.closedUnexpectedly', {
      code: error.closeCode,
    })
  }
  if (error.detail) return error.detail
  return t('containerLogs.error.connectionFailed')
}

// Keep ownership of callbacks and timers together: a socket closed by an
// effect cleanup must never overwrite the state of its replacement.
//
// Every socket asks for the same bounded tail, so a replacement socket
// starts by replaying lines the caller already holds. `message` is told,
// on the first frame of a replacement socket, that the socket was replaced;
// the caller decides which frame starts the replay (an error frame does not).
export function connectLogStream(
  create: () => WebSocket,
  status: (
    state: LogStreamStatus,
    message?: string,
    error?: LogStreamError
  ) => void,
  message: (event: MessageEvent, replacesBuffer: boolean) => void,
  schedule: typeof setTimeout = setTimeout,
  cancel: typeof clearTimeout = clearTimeout
): () => void {
  let disposed = false
  let socket: WebSocket | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let failures = 0
  let sockets = 0
  const connect = () => {
    if (disposed) return
    status('connecting')
    let received = false
    const replacement = sockets++ > 0
    try {
      const ws = create()
      socket = ws
      const current = () => !disposed && socket === ws
      ws.onopen = () => {
        if (current()) status('connected')
      }
      ws.onmessage = (event) => {
        if (!current()) return
        const replacesBuffer = replacement && !received
        received = true
        failures = 0
        message(event, replacesBuffer)
      }
      // Browsers emit error followed by close. Only close decides whether
      // to retry, avoiding a red flash and duplicate error notifications.
      ws.onerror = () => {}
      ws.onclose = (event) => {
        if (!current()) return
        if ((event.code === 1006 || !received) && failures < 3) {
          status('connecting')
          timer = schedule(connect, 500 * 2 ** failures++)
        } else if (event.code === 1000 && received) {
          status('complete')
        } else {
          const streamError: LogStreamError = {
            code: 'closed_unexpectedly',
            closeCode: event.code,
            reason: event.reason || undefined,
          }
          status('error', formatLogStreamError(streamError), streamError)
        }
      }
    } catch (error) {
      const streamError: LogStreamError = {
        code: 'connection_failed',
        detail: error instanceof Error ? error.message : undefined,
      }
      status('error', formatLogStreamError(streamError), streamError)
    }
  }
  connect()
  return () => {
    disposed = true
    if (timer !== undefined) cancel(timer)
    if (socket) {
      socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null
      socket.close()
    }
  }
}
