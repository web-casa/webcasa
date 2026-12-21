// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useId } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CopyButton } from '@/components/ui/copy-button'
import { ReadFailure } from '@/components/ui/read-failure'
import { useAuth } from '@/contexts/AuthContext'
import { useI18n } from '@/i18n'
import { isForbiddenRead } from '@/lib/read-failure'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  Activity,
  CheckCircle2,
  Loader2,
  Play,
  RefreshCw,
  Terminal,
  Wrench,
  XCircle,
} from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'

interface UserMcpTelemetry {
  last_initialize_at: string | null
  last_client_name: string | null
  last_client_version: string | null
  last_tools_list_at: string | null
  last_tool_call_at: string | null
  last_tool_name: string | null
  last_tool_error_at: string | null
  last_write_enabled: boolean
  last_key_id: number | null
  last_skill_seen_at: string | null
  last_skill_name: string | null
  total_initialize_count: number
  total_tool_calls: number
  total_tool_errors: number
}

interface McpDiagnosticsResponse {
  mcp_enabled: boolean
  write_enabled: boolean
  approval_queue_registered: boolean
  read_tool_count: number
  write_only_tool_count: number
  extension_count: number
  extension_tool_names: string[]
  user_telemetry: UserMcpTelemetry | null
  setup_path: string
}

interface McpSelfTestStep {
  id: string
  label: string
  passed: boolean
  skipped: boolean
  latency_ms: number
  detail: string
}

interface McpSelfTestResponse {
  passed: boolean
  checked_at: string
  total_latency_ms: number
  steps: McpSelfTestStep[]
}

async function parseErrorResponse(res: Response): Promise<Error> {
  let body: Record<string, unknown> | null = null
  try {
    const parsed: unknown = await res.json()
    if (parsed && typeof parsed === 'object') {
      body = parsed as Record<string, unknown>
    }
  } catch {
    // ignore non-json error body
  }
  const detail =
    (body && typeof body.detail === 'string' && body.detail) ||
    (body && typeof body.title === 'string' && body.title) ||
    `HTTP ${res.status}`
  return Object.assign(new Error(detail), body ?? {}, { status: res.status })
}

async function fetchDiagnostics(): Promise<McpDiagnosticsResponse> {
  const res = await fetch('/api/ai/mcp/diagnostics', {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) {
    throw await parseErrorResponse(res)
  }
  return (await res.json()) as McpDiagnosticsResponse
}

async function postSelfTest(): Promise<McpSelfTestResponse> {
  const res = await fetch('/api/ai/mcp/selftest', {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) {
    throw await parseErrorResponse(res)
  }
  return (await res.json()) as McpSelfTestResponse
}

function formatTime(iso: string | null | undefined, isZh: boolean): string {
  if (!iso) return isZh ? '尚未检测到' : 'Not observed yet'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString()
}

function isAuthError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const status = (err as { status?: unknown }).status
  return status === 401 || status === 403
}

export function McpDiagnosticsCard({
  compact = false,
  baseUrl,
}: {
  compact?: boolean
  baseUrl?: string
}) {
  const { locale } = useI18n()
  const { user } = useAuth()
  const headingId = useId()
  const isZh = locale.startsWith('zh')

  const diagnosticsQuery = useQuery({
    queryKey: ['mcp-diagnostics', user?.id ?? 'anonymous'],
    queryFn: fetchDiagnostics,
    enabled: Boolean(user?.id),
    refetchInterval: (query) =>
      isAuthError(query.state.error) ? false : 15_000,
    retry: false,
  })

  const selftestMutation = useMutation({
    mutationFn: postSelfTest,
    onSuccess: (res) => {
      if (res.passed) {
        toast.success(
          isZh
            ? `MCP 站内组件自检全部通过（${res.total_latency_ms}ms）`
            : `MCP in-process self-test passed (${res.total_latency_ms}ms)`
        )
      } else {
        toast.error(
          isZh
            ? 'MCP 自检发现未通过项，请查看下方详情'
            : 'MCP self-test reported failures; see step details below'
        )
      }
      void diagnosticsQuery.refetch()
    },
    onError: (err: unknown) => {
      toast.error(
        err instanceof Error
          ? err.message
          : isZh
            ? '自检请求失败'
            : 'Self-test failed'
      )
    },
  })

  if (!user?.id) {
    return null
  }

  const data = diagnosticsQuery.isError ? undefined : diagnosticsQuery.data
  const telemetry = data?.user_telemetry ?? null
  const origin =
    baseUrl ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://your-instance')

  const skillProbeCmd = `curl -sS -X POST "${origin}/mcp" -H "Authorization: Bearer $WEBCASA_API_KEY" -H "Content-Type: application/json" -H "X-WebCasa-Skill: webcasa" -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","clientInfo":{"name":"webcasa-cli","version":"2.0"}}}'`

  const statusItems = [
    {
      key: 'server',
      title: isZh ? '1. MCP 服务端与写入闸门' : '1. MCP Server & Write Gate',
      ok: !!data?.mcp_enabled,
      badge: data?.mcp_enabled
        ? isZh
          ? '已开启'
          : 'Enabled'
        : isZh
          ? '未开启'
          : 'Off',
      detail: data
        ? data.mcp_enabled
          ? data.write_enabled
            ? isZh
              ? `已开启（${data.read_tool_count} 只读 + ${data.write_only_tool_count} 写入专用工具，${data.extension_count} 个扩展）`
              : `Enabled (${data.read_tool_count} read + ${data.write_only_tool_count} write-only tools, ${data.extension_count} extensions)`
            : isZh
              ? `已开启只读模式（${data.read_tool_count} 工具，写入闸门未开）`
              : `Read-only enabled (${data.read_tool_count} tools; write gate off)`
          : isZh
            ? 'MCP Server 未开启'
            : 'MCP Server is disabled'
        : isZh
          ? '检测中…'
          : 'Checking…',
    },
    {
      key: 'handshake',
      title: isZh ? '2. 外部 MCP 客户端握手' : '2. External MCP Handshake',
      ok: !!telemetry?.last_initialize_at,
      badge: telemetry?.last_initialize_at
        ? isZh
          ? '已握手'
          : 'Observed'
        : isZh
          ? '待触发'
          : 'Pending',
      detail: telemetry?.last_initialize_at
        ? `${telemetry.last_client_name ?? 'MCP client'}${telemetry.last_client_version ? ` v${telemetry.last_client_version}` : ''} · ${formatTime(telemetry.last_initialize_at, isZh)}`
        : isZh
          ? '尚未收到 initialize 握手（重启后重新计数）'
          : 'No initialize handshake recorded since boot',
    },
    {
      key: 'tool_call',
      title: isZh ? '3. MCP 工具成功调用' : '3. Successful MCP Tool Call',
      ok: !!telemetry?.last_tool_call_at,
      badge: telemetry?.last_tool_call_at
        ? isZh
          ? '已成功'
          : 'Succeeded'
        : isZh
          ? '待触发'
          : 'Pending',
      detail: telemetry?.last_tool_call_at
        ? `${telemetry.last_tool_name ?? 'tool'}（${telemetry.total_tool_calls} ${isZh ? '次成功' : 'ok'}${telemetry.total_tool_errors > 0 ? ` / ${telemetry.total_tool_errors} ${isZh ? '次失败' : 'err'}` : ''}）· ${formatTime(telemetry.last_tool_call_at, isZh)}`
        : telemetry && telemetry.total_tool_errors > 0
          ? isZh
            ? `尚未成功（最近有 ${telemetry.total_tool_errors} 次失败调用）`
            : `No success yet (${telemetry.total_tool_errors} failed call(s))`
          : isZh
            ? '尚未观测到成功的 tools/call 调用'
            : 'No successful tools/call observed yet',
    },
    {
      key: 'skill',
      title: isZh
        ? '4. 声明的 Skill / Agent 来源'
        : '4. Declared Skill / Agent Source',
      ok: !!telemetry?.last_skill_seen_at,
      badge: telemetry?.last_skill_seen_at
        ? isZh
          ? '已声明'
          : 'Declared'
        : isZh
          ? '待触发'
          : 'Pending',
      detail: telemetry?.last_skill_seen_at
        ? `${telemetry.last_skill_name ?? 'declared'}（${isZh ? '客户端自报标识' : 'self-reported'}）· ${formatTime(telemetry.last_skill_seen_at, isZh)}`
        : isZh
          ? '尚未收到 X-WebCasa-Skill 或已知 Agent 客户端标识'
          : 'No X-WebCasa-Skill header or known agent client reported yet',
    },
  ]

  const headingText = isZh
    ? 'MCP 与 Skills 连接诊断'
    : 'MCP & Skills Connection Diagnostics'

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {compact ? (
        <h2
          id={headingId}
          className="flex items-center gap-2 text-base font-semibold leading-none tracking-tight"
        >
          <Activity className="size-4 text-primary" />
          {headingText}
        </h2>
      ) : (
        <CardTitle
          id={headingId}
          className="flex items-center gap-2 text-base leading-none tracking-tight"
        >
          <Activity className="size-4 text-primary" />
          {headingText}
        </CardTitle>
      )}
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => void diagnosticsQuery.refetch()}
          disabled={diagnosticsQuery.isFetching}
        >
          <RefreshCw
            className={`mr-1.5 size-3.5 ${diagnosticsQuery.isFetching ? 'animate-spin' : ''}`}
          />
          {isZh ? '刷新状态' : 'Refresh'}
        </Button>
        <Button
          size="sm"
          onClick={() => selftestMutation.mutate()}
          disabled={selftestMutation.isPending}
        >
          {selftestMutation.isPending ? (
            <Loader2 className="mr-1.5 size-3.5 animate-spin" />
          ) : (
            <Play className="mr-1.5 size-3.5" />
          )}
          {isZh ? '运行站内自检' : 'Run Self-Test'}
        </Button>
      </div>
    </div>
  )

  const body = (
    <>
        {diagnosticsQuery.isError ? (
          <ReadFailure
            resource={isZh ? 'MCP 连接诊断' : 'MCP diagnostics'}
            error={diagnosticsQuery.error}
            onRetry={
              isForbiddenRead(diagnosticsQuery.error)
                ? undefined
                : () => void diagnosticsQuery.refetch()
            }
          />
        ) : null}

        {data && !data.mcp_enabled ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
            <span>
              {isZh
                ? '当前实例尚未开启 MCP Server，外部 AI 客户端与 Skill 的 MCP 握手将返回 404。'
                : 'MCP Server is currently disabled on this instance; external AI handshakes will receive 404.'}
            </span>
            <Link
              to={data.setup_path || '/settings/mcp-server'}
              className="font-medium underline"
            >
              {isZh ? '前往开启 MCP' : 'Enable MCP'}
            </Link>
          </div>
        ) : null}

        {!diagnosticsQuery.isError ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {statusItems.map((item) => (
              <div
                key={item.key}
                className="flex items-start gap-2.5 rounded-lg border bg-muted/20 p-3"
              >
                {item.ok ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                ) : (
                  <XCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{item.title}</span>
                    <Badge
                      variant={item.ok ? 'secondary' : 'outline'}
                      className="text-[10px]"
                    >
                      {item.badge}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground break-all">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {selftestMutation.data ? (
          <div className="space-y-2 rounded-lg border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-sm font-medium">
                <Wrench className="size-3.5" />
                {isZh ? '站内组件自检结果' : 'In-Process Component Check Results'}
              </span>
              <Badge
                variant={selftestMutation.data.passed ? 'default' : 'destructive'}
              >
                {selftestMutation.data.passed
                  ? isZh
                    ? `全部通过 · ${selftestMutation.data.total_latency_ms}ms`
                    : `All Passed · ${selftestMutation.data.total_latency_ms}ms`
                  : isZh
                    ? '存在未通过项'
                    : 'Checks Failed'}
              </Badge>
            </div>
            <ul className="divide-y text-xs">
              {selftestMutation.data.steps.map((step) => (
                <li
                  key={step.id}
                  className="flex items-start justify-between gap-3 py-2"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {step.passed ? (
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
                    ) : (
                      <XCircle
                        className={`mt-0.5 size-3.5 shrink-0 ${step.skipped ? 'text-muted-foreground' : 'text-destructive'}`}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-medium">
                        {step.label}
                        {step.skipped
                          ? isZh
                            ? '（已跳过）'
                            : ' (skipped)'
                          : ''}
                      </div>
                      <div className="text-muted-foreground break-all">
                        {step.detail}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-muted-foreground">
                    {step.latency_ms}ms
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="space-y-1.5 rounded-lg border bg-muted/20 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium">
              <Terminal className="size-3.5" />
              {isZh
                ? '手动验证 MCP + Skill 握手探针（可选）'
                : 'Manual MCP + Skill Handshake Probe (Optional)'}
            </span>
            <CopyButton value={skillProbeCmd} />
          </div>
          <pre
            tabIndex={0}
            className="overflow-x-auto rounded bg-background/80 p-2 font-mono text-[11px] text-muted-foreground"
          >
            {skillProbeCmd}
          </pre>
        </div>
    </>
  )

  if (compact) {
    return (
      <section
        aria-labelledby={headingId}
        className="space-y-4 rounded-lg border bg-card p-4 text-card-foreground sm:p-5"
      >
        {header}
        {body}
      </section>
    )
  }

  return (
    <Card>
      <CardHeader>{header}</CardHeader>
      <CardContent className="space-y-4">{body}</CardContent>
    </Card>
  )
}
