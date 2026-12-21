// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, Loader2, RefreshCw, ShieldCheck, ShieldAlert } from 'lucide-react'
import { useI18n } from '@/i18n'
import { client } from '@/api/client/client.gen'
import {
  solveAltchaChallenge,
  type AltchaChallengeResponse,
} from '@/lib/altcha-solver'

export type AltchaWidgetStatus =
  | 'loading'
  | 'solving'
  | 'verified'
  | 'expired'
  | 'error'
  | 'not_required'

interface AltchaWidgetProps {
  /** Called whenever the solved payload changes (`null` when not ready / expired). */
  onPayloadChange: (payload: string | null) => void
  /** Called whenever requirement or readiness changes so the parent form can gate submission. */
  onStateChange?: (state: { required: boolean; ready: boolean; status: AltchaWidgetStatus }) => void
  /** Increment this counter (e.g. after a failed login) to fetch and solve a fresh challenge. */
  refreshKey?: number
}

const MAX_AUTO_RENEWALS = 3
const RENEW_BEFORE_EXPIRY_MS = 15_000
const SLOW_HINT_DELAY_MS = 4_000

/**
 * Turnstile-style silent Proof-of-Work verification widget backed by Web.Casa's
 * self-hosted ALTCHA v1 endpoint (`GET /api/auth/captcha/challenge`).
 */
export function AltchaWidget(props: AltchaWidgetProps) {
  return <AltchaWidgetInner key={props.refreshKey ?? 0} {...props} />
}

type AltchaErrorKind = 'fetch_failed' | 'malformed' | 'solve_failed'

function AltchaWidgetInner({
  onPayloadChange,
  onStateChange,
}: AltchaWidgetProps) {
  const { locale } = useI18n()
  const isZh = locale === 'zh-CN'

  const [status, setStatus] = useState<AltchaWidgetStatus>('loading')
  const [slowHint, setSlowHint] = useState(false)
  const [errorKind, setErrorKind] = useState<AltchaErrorKind | null>(null)
  const [runId, setRunId] = useState(0)

  const autoRenewCountRef = useRef(0)

  const onPayloadChangeRef = useRef(onPayloadChange)
  const onStateChangeRef = useRef(onStateChange)

  useEffect(() => {
    onPayloadChangeRef.current = onPayloadChange
    onStateChangeRef.current = onStateChange
  })

  const triggerManualRetry = useCallback(() => {
    autoRenewCountRef.current = 0
    setSlowHint(false)
    setErrorKind(null)
    setStatus('loading')
    onPayloadChangeRef.current(null)
    onStateChangeRef.current?.({ required: true, ready: false, status: 'loading' })
    setRunId((n) => n + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let slowTimer: ReturnType<typeof setTimeout> | null = null
    let expiryTimer: ReturnType<typeof setTimeout> | null = null

    const clearTimers = () => {
      if (slowTimer !== null) {
        clearTimeout(slowTimer)
        slowTimer = null
      }
      if (expiryTimer !== null) {
        clearTimeout(expiryTimer)
        expiryTimer = null
      }
    }

    const loadChallenge = async () => {
      let stage: AltchaErrorKind = 'fetch_failed'
      try {
        const result = await client.get<AltchaChallengeResponse>({
          url: '/auth/captcha/challenge',
          cache: 'no-store',
          credentials: 'same-origin',
          signal: controller.signal,
        })

        if (controller.signal.aborted) {
          clearTimers()
          return
        }

        if (result.error || !result.data) {
          throw new Error('Failed to fetch challenge')
        }

        const data = result.data

        if (!data.required) {
          if (controller.signal.aborted) {
            clearTimers()
            return
          }
          clearTimers()
          setStatus('not_required')
          onPayloadChangeRef.current(null)
          onStateChangeRef.current?.({
            required: false,
            ready: true,
            status: 'not_required',
          })
          return
        }

        if (
          !data.algorithm ||
          !data.challenge ||
          typeof data.maxnumber !== 'number' ||
          !data.salt ||
          !data.signature
        ) {
          stage = 'malformed'
          throw new Error('Malformed challenge response')
        }

        if (controller.signal.aborted) {
          clearTimers()
          return
        }

        setStatus('solving')
        onStateChangeRef.current?.({ required: true, ready: false, status: 'solving' })

        if (controller.signal.aborted) {
          clearTimers()
          return
        }

        slowTimer = setTimeout(() => {
          if (controller.signal.aborted) return
          setSlowHint(true)
        }, SLOW_HINT_DELAY_MS)

        stage = 'solve_failed'
        const solution = await solveAltchaChallenge(
          {
            algorithm: data.algorithm,
            challenge: data.challenge,
            maxnumber: data.maxnumber,
            salt: data.salt,
            signature: data.signature,
            expires_at: data.expires_at,
          },
          controller.signal
        )

        if (controller.signal.aborted) {
          clearTimers()
          return
        }

        clearTimers()
        setSlowHint(false)
        setErrorKind(null)
        setStatus('verified')
        onPayloadChangeRef.current(solution.payload)
        onStateChangeRef.current?.({
          required: true,
          ready: true,
          status: 'verified',
        })

        // Schedule quiet renewal or expiry state before TTL lapses
        if (data.expires_at) {
          const expiresAtMs = Date.parse(data.expires_at)
          if (!Number.isNaN(expiresAtMs)) {
            if (controller.signal.aborted) {
              clearTimers()
              return
            }
            const delay = Math.min(
              2_147_483_647,
              Math.max(1000, expiresAtMs - Date.now() - RENEW_BEFORE_EXPIRY_MS)
            )
            expiryTimer = setTimeout(() => {
              if (controller.signal.aborted) return
              if (autoRenewCountRef.current < MAX_AUTO_RENEWALS) {
                autoRenewCountRef.current += 1
                setSlowHint(false)
                setErrorKind(null)
                setStatus('loading')
                onPayloadChangeRef.current(null)
                onStateChangeRef.current?.({
                  required: true,
                  ready: false,
                  status: 'loading',
                })
                setRunId((n) => n + 1)
              } else {
                setStatus('expired')
                onPayloadChangeRef.current(null)
                onStateChangeRef.current?.({
                  required: true,
                  ready: false,
                  status: 'expired',
                })
              }
            }, delay)
          }
        }
      } catch (err) {
        if (controller.signal.aborted) {
          clearTimers()
          return
        }
        if (err instanceof DOMException && err.name === 'AbortError') {
          clearTimers()
          return
        }
        clearTimers()
        setSlowHint(false)
        setStatus('error')
        setErrorKind(stage)
        onPayloadChangeRef.current(null)
        onStateChangeRef.current?.({ required: true, ready: false, status: 'error' })
      }
    }

    onPayloadChangeRef.current(null)
    onStateChangeRef.current?.({ required: true, ready: false, status: 'loading' })
    void loadChallenge()

    return () => {
      controller.abort()
      clearTimers()
    }
  }, [runId])

  const errorMessage =
    errorKind === 'solve_failed'
      ? isZh
        ? '安全验证计算失败，请点击重试'
        : 'Security verification calculation failed. Click to retry.'
      : errorKind === 'malformed'
        ? isZh
          ? '安全验证响应异常，请点击重试'
          : 'Invalid security challenge response. Click to retry.'
        : errorKind === 'fetch_failed'
          ? isZh
            ? '安全验证加载失败，请点击重试'
            : 'Security verification failed. Click to retry.'
          : null

  if (status === 'not_required') {
    return null
  }

  return (
    <div
      data-testid="altcha-widget"
      data-status={status}
      className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-muted/40 px-3.5 py-2.5 text-sm transition-colors"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {status === 'loading' || status === 'solving' ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
        ) : status === 'verified' ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        )}

        <div className="min-w-0">
          <div className="truncate text-[13px] font-medium text-foreground">
            {status === 'loading' &&
              (isZh ? '正在初始化安全验证…' : 'Initializing security check…')}
            {status === 'solving' &&
              (slowHint
                ? isZh
                  ? '仍在完成安全验证，请稍候…'
                  : 'Still verifying, please wait…'
                : isZh
                  ? '正在进行人机安全验证…'
                  : 'Verifying your browser…')}
            {status === 'verified' &&
              (isZh ? '已通过安全验证' : 'Security check passed')}
            {status === 'expired' &&
              (isZh ? '安全验证已过期，请刷新' : 'Verification expired')}
            {status === 'error' &&
              (errorMessage ??
                (isZh ? '安全验证失败，请重试' : 'Verification failed'))}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {(status === 'expired' || status === 'error' || slowHint) && (
          <button
            type="button"
            onClick={triggerManualRetry}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
          >
            <RefreshCw className="h-3 w-3" />
            <span>{isZh ? '重试' : 'Retry'}</span>
          </button>
        )}
        <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-tight text-muted-foreground select-none">
          <ShieldCheck className="h-3 w-3" />
          <span>PoW</span>
        </span>
      </div>
    </div>
  )
}
