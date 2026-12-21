// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Terminal,
  Webhook,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface ApiGatewayStatus {
  service_id: number
  service_type: string
  supported: boolean
  unsupported_reason?: string | null
  postgrest_enabled: boolean
  postgrest_running: boolean
  postgrest_allow_unauthenticated: boolean
  postgrest_schemas: string
  postgrest_anon_role: string
  postgrest_max_rows: number
  postgrest_has_jwt_secret: boolean
  postgrest_path: string
  cors_allowed_origins: string[]
  http_sql_enabled: boolean
  http_sql_mode: 'read_only' | 'read_write'
  http_sql_has_token: boolean
  http_sql_token_prefix?: string | null
  http_sql_statement_timeout_ms: number
  http_sql_max_rows: number
  http_sql_path: string
  allowed_cidrs: string[]
}

interface MintedPostgrestTokens {
  service_id: number
  audience: string
  issuer: string
  anon_token: string
  service_role_token?: string | null
  rotated_jwt_secret: boolean
  expires_at: string
  rest_path: string
}

interface MintedHttpSqlToken {
  service_id: number
  token: string
  token_prefix: string
  mode: string
  sql_path: string
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  })
  const text = await resp.text()
  let parsed: Record<string, unknown> | null = null
  if (text) {
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = null
    }
  }
  if (!resp.ok) {
    const msg =
      (typeof parsed?.detail === 'string' && parsed.detail) ||
      (typeof parsed?.title === 'string' && parsed.title) ||
      (typeof parsed?.message === 'string' && parsed.message) ||
      `HTTP ${resp.status}`
    throw new Error(msg)
  }
  return parsed as T
}

interface Props {
  serviceId: number
  serviceType: string
  serviceStatus: string
}

interface GatewayFormDraft {
  postgrestEnabled: boolean
  postgrestSchemas: string
  postgrestMaxRows: string
  corsOriginsText: string
  httpSqlEnabled: boolean
  httpSqlMode: 'read_only' | 'read_write'
  httpSqlTimeoutMs: string
  cidrsText: string
}

function gatewayDraftFromStatus(data?: ApiGatewayStatus): GatewayFormDraft {
  return {
    postgrestEnabled: data?.postgrest_enabled ?? false,
    postgrestSchemas: data?.postgrest_schemas ?? 'public',
    postgrestMaxRows: String(data?.postgrest_max_rows ?? 1000),
    corsOriginsText: (data?.cors_allowed_origins ?? []).join('\n'),
    httpSqlEnabled: data?.http_sql_enabled ?? false,
    httpSqlMode: data?.http_sql_mode ?? 'read_only',
    httpSqlTimeoutMs: String(data?.http_sql_statement_timeout_ms ?? 10000),
    cidrsText: (data?.allowed_cidrs ?? []).join('\n'),
  }
}

export function ServiceApiGatewayCard(props: Props) {
  if (props.serviceType !== 'postgres') {
    return null
  }
  return <ServiceApiGatewayCardInner key={props.serviceId} {...props} />
}

function ServiceApiGatewayCardInner({
  serviceId,
  serviceType,
  serviceStatus,
}: Props) {
  const queryClient = useQueryClient()
  const queryKey = ['external-service-api-gateway', serviceId]

  const { data, isLoading } = useQuery<ApiGatewayStatus>({
    queryKey,
    queryFn: () =>
      apiJson<ApiGatewayStatus>(`/api/external-services/${serviceId}/api-gateway`),
    enabled: serviceType === 'postgres',
  })

  const [draft, setDraft] = useState<GatewayFormDraft | null>(null)
  const formVersionRef = useRef(0)
  const updateDraft = (patch: Partial<GatewayFormDraft>) => {
    formVersionRef.current += 1
    setDraft((prev) => ({ ...(prev ?? gatewayDraftFromStatus(data)), ...patch }))
  }
  const isDirty = draft !== null
  const form = draft ?? gatewayDraftFromStatus(data)

  const {
    postgrestEnabled,
    postgrestSchemas,
    postgrestMaxRows,
    corsOriginsText,
    httpSqlEnabled,
    httpSqlMode,
    httpSqlTimeoutMs,
    cidrsText,
  } = form

  const [mintedJwt, setMintedJwt] = useState<MintedPostgrestTokens | null>(null)
  const [mintedSqlToken, setMintedSqlToken] =
    useState<MintedHttpSqlToken | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const saveMutation = useMutation({
    mutationFn: async () => {
      const submittedVersion = formVersionRef.current
      const snapshot = draft ?? gatewayDraftFromStatus(data)
      const cors_allowed_origins = snapshot.corsOriginsText
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean)
      const allowed_cidrs = snapshot.cidrsText
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean)
      const saved = await apiJson<ApiGatewayStatus>(
        `/api/external-services/${serviceId}/api-gateway`,
        {
          method: 'PUT',
          body: JSON.stringify({
            postgrest_enabled: snapshot.postgrestEnabled,
            postgrest_schemas: snapshot.postgrestSchemas.trim() || 'public',
            postgrest_max_rows: Number(snapshot.postgrestMaxRows) || 1000,
            cors_allowed_origins,
            http_sql_enabled: snapshot.httpSqlEnabled,
            http_sql_mode: snapshot.httpSqlMode,
            http_sql_statement_timeout_ms: Number(snapshot.httpSqlTimeoutMs) || 10000,
            allowed_cidrs,
          }),
        },
      )
      return { saved, submittedVersion }
    },
    onSuccess: ({ saved, submittedVersion }) => {
      queryClient.setQueryData(queryKey, saved)
      if (formVersionRef.current === submittedVersion) {
        setDraft(null)
      }
      toast.success('DBaaS API 网关配置已保存并生效')
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  const mintJwtMutation = useMutation({
    mutationFn: (opts: { rotate_secret: boolean; include_service_role: boolean }) =>
      apiJson<MintedPostgrestTokens>(
        `/api/external-services/${serviceId}/api-gateway/postgrest/tokens`,
        {
          method: 'POST',
          body: JSON.stringify({
            rotate_secret: opts.rotate_secret,
            include_service_role: opts.include_service_role,
            ttl_days: 7,
          }),
        },
      ),
    onSuccess: (res) => {
      setMintedJwt(res)
      queryClient.invalidateQueries({ queryKey })
      toast.success(
        res.rotated_jwt_secret
          ? '已轮换 JWT 密钥并签发新令牌（旧令牌已失效）'
          : '已签发 PostgREST JWT（仅显示一次，请立即保存）',
      )
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const mintSqlTokenMutation = useMutation({
    mutationFn: () =>
      apiJson<MintedHttpSqlToken>(
        `/api/external-services/${serviceId}/api-gateway/http-sql/token`,
        { method: 'POST', body: JSON.stringify({}) },
      ),
    onSuccess: (res) => {
      setMintedSqlToken(res)
      queryClient.invalidateQueries({ queryKey })
      toast.success('已签发 Edge HTTP SQL 令牌（仅显示一次，请立即保存）')
    },
    onError: (err: Error) => toast.error(err.message),
  })

  if (serviceType !== 'postgres') {
    return null
  }

  const originBase =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-host'
  const restUrl = `${originBase}${data?.postgrest_path ?? `/api/public/dbaas/${serviceId}/rest`}`
  const sqlUrl = `${originBase}${data?.http_sql_path ?? `/api/public/dbaas/${serviceId}/sql`}`
  const isRunning = serviceStatus === 'running'

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(null), 1800)
    } catch {
      toast.error('复制失败，请手动复制')
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              PostgREST 自动 REST API 与 Edge HTTP SQL 网关
            </CardTitle>
            <CardDescription>
              为 Vercel / Cloudflare Workers / 前端应用提供 HTTPS 自动 REST API（隔离 PostgREST Sidecar）与无连接池 HTTP SQL 接口
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {data?.postgrest_enabled && (
              <Badge variant={data.postgrest_running ? 'default' : 'secondary'}>
                PostgREST {data.postgrest_running ? '运行中' : '未就绪'}
              </Badge>
            )}
            {data?.http_sql_enabled && (
              <Badge variant="outline">
                HTTP SQL ({data.http_sql_mode === 'read_write' ? '读写 DML' : '只读'})
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            正在加载 API 网关状态…
          </div>
        ) : data && !data.supported ? (
          <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
            {data.unsupported_reason || '当前拓扑暂不支持本地 API 网关。'}
          </div>
        ) : (
          <>
            {/* 1. PostgREST Auto REST API */}
            <div className="space-y-4 rounded-lg border p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 font-medium text-sm">
                    <Webhook className="h-4 w-4 text-muted-foreground" />
                    PostgREST 自动 REST API（兼容 @supabase/postgrest-js）
                  </div>
                  <p className="text-xs text-muted-foreground">
                    拉起隔离的 96 MiB PostgREST Sidecar（零环境变量明文密钥），网关层强制校验 HS256 JWT（iss / aud / exp / 角色白名单）与 CORS
                  </p>
                </div>
                <Switch
                  aria-label="启用 PostgREST 自动 REST API"
                  checked={postgrestEnabled}
                  disabled={!isRunning}
                  onCheckedChange={(checked) => {
                    updateDraft({ postgrestEnabled: checked })
                  }}
                />
              </div>

              {postgrestEnabled && (
                <div className="space-y-3 pt-2 border-t">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="pgrst-schemas">暴露 Schema（逗号分隔）</Label>
                      <Input
                        id="pgrst-schemas"
                        value={postgrestSchemas}
                        onChange={(e) => {
                          updateDraft({ postgrestSchemas: e.target.value })
                        }}
                        placeholder="public"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pgrst-max-rows">单次最大返回行数（1–5000）</Label>
                      <Input
                        id="pgrst-max-rows"
                        type="number"
                        min={1}
                        max={5000}
                        value={postgrestMaxRows}
                        onChange={(e) => {
                          updateDraft({ postgrestMaxRows: e.target.value })
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="pgrst-cors">
                      允许的浏览器 CORS Origin（每行一个精确 https:// 来源，留空则不放行跨域）
                    </Label>
                    <Input
                      id="pgrst-cors"
                      value={corsOriginsText}
                      onChange={(e) => {
                        updateDraft({ corsOriginsText: e.target.value })
                      }}
                      placeholder="https://app.example.com"
                    />
                  </div>

                  <div className="flex items-start gap-2 rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
                    <div>
                      默认遵循最小权限原则：<code>wc_anon</code> 角色仅授予 Schema{' '}
                      <code>USAGE</code> 权限，请按需为公开表执行{' '}
                      <code>GRANT SELECT ON TABLE ... TO wc_anon</code> 并开启 PostgreSQL RLS 行级安全策略。
                    </div>
                  </div>

                  {data?.postgrest_enabled && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={mintJwtMutation.isPending}
                        onClick={() =>
                          mintJwtMutation.mutate({
                            rotate_secret: false,
                            include_service_role: false,
                          })
                        }
                      >
                        <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                        签发仅 anon JWT（前端安全）
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={mintJwtMutation.isPending}
                        onClick={() =>
                          mintJwtMutation.mutate({
                            rotate_secret: false,
                            include_service_role: true,
                          })
                        }
                      >
                        <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                        签发 anon + service_role（仅管理员）
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={mintJwtMutation.isPending}
                        onClick={() =>
                          mintJwtMutation.mutate({
                            rotate_secret: true,
                            include_service_role: true,
                          })
                        }
                      >
                        <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                        轮换密钥并作废旧令牌
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => copyText('rest-url', restUrl)}
                      >
                        {copiedKey === 'rest-url' ? (
                          <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        复制 REST 端点 URL
                      </Button>
                    </div>
                  )}

                  {mintedJwt && (
                    <div className="space-y-2 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-xs">
                      <div className="font-medium text-amber-700 dark:text-amber-400">
                        新签发 JWT（仅展示一次，过期时间：{new Date(mintedJwt.expires_at).toLocaleString()}）
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-24 shrink-0 text-muted-foreground">anon JWT</span>
                        <code className="flex-1 truncate rounded bg-background px-2 py-1 font-mono">
                          {mintedJwt.anon_token}
                        </code>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => copyText('anon-jwt', mintedJwt.anon_token)}
                        >
                          {copiedKey === 'anon-jwt' ? '已复制' : '复制'}
                        </Button>
                      </div>
                      {mintedJwt.service_role_token && (
                        <div className="flex items-center gap-2">
                          <span className="w-24 shrink-0 text-muted-foreground">
                            service_role
                          </span>
                          <code className="flex-1 truncate rounded bg-background px-2 py-1 font-mono">
                            {mintedJwt.service_role_token}
                          </code>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              copyText('svc-jwt', mintedJwt.service_role_token ?? '')
                            }
                          >
                            {copiedKey === 'svc-jwt' ? '已复制' : '复制'}
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 2. Edge / Serverless HTTP SQL Gateway */}
            <div className="space-y-4 rounded-lg border p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 font-medium text-sm">
                    <Terminal className="h-4 w-4 text-muted-foreground" />
                    Edge / Serverless HTTP SQL 网关
                  </div>
                  <p className="text-xs text-muted-foreground">
                    面向 Cloudflare Workers / Vercel Edge：通过 HTTPS POST 执行参数化单语句或原子事务批处理，支持硬超时主动取消查询
                  </p>
                </div>
                <Switch
                  aria-label="启用 Edge HTTP SQL 网关"
                  checked={httpSqlEnabled}
                  disabled={!isRunning}
                  onCheckedChange={(checked) => {
                    updateDraft({ httpSqlEnabled: checked })
                  }}
                />
              </div>

              {httpSqlEnabled && (
                <div className="space-y-3 pt-2 border-t">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>权限模式</Label>
                      <Select
                        value={httpSqlMode}
                        onValueChange={(v) => {
                          updateDraft({
                            httpSqlMode: v as 'read_only' | 'read_write',
                          })
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="read_only">
                            只读（read_only — 仅 SELECT + 只读事务）
                          </SelectItem>
                          <SelectItem value="read_write">
                            读写 DML（read_write — 仅增删改查，不含 DDL，需管理员）
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="sql-timeout-ms">语句超时（毫秒，500–30000）</Label>
                      <Input
                        id="sql-timeout-ms"
                        type="number"
                        min={500}
                        max={30000}
                        value={httpSqlTimeoutMs}
                        onChange={(e) => {
                          updateDraft({ httpSqlTimeoutMs: e.target.value })
                        }}
                      />
                    </div>
                  </div>

                  {data?.http_sql_enabled && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={mintSqlTokenMutation.isPending}
                        onClick={() => mintSqlTokenMutation.mutate()}
                      >
                        <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                        {data.http_sql_has_token
                          ? `轮换令牌（当前 ${data.http_sql_token_prefix ?? ''}…）`
                          : '签发 HTTP SQL 令牌'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => copyText('sql-url', sqlUrl)}
                      >
                        {copiedKey === 'sql-url' ? (
                          <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        复制 HTTP SQL 端点 URL
                      </Button>
                    </div>
                  )}

                  {mintedSqlToken && (
                    <div className="space-y-2 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-xs">
                      <div className="font-medium text-amber-700 dark:text-amber-400">
                        新签发 HTTP SQL Bearer Token（仅展示一次，服务端仅存 SHA-256 哈希）
                      </div>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 truncate rounded bg-background px-2 py-1 font-mono">
                          {mintedSqlToken.token}
                        </code>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => copyText('sql-tok', mintedSqlToken.token)}
                        >
                          {copiedKey === 'sql-tok' ? '已复制' : '复制'}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 3. Shared optional CIDR restriction & Save */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="api-gw-cidrs">
                  可选 IP / CIDR 白名单（逗号分隔；留空则仅凭 JWT / Bearer 令牌鉴权）
                </Label>
                <Input
                  id="api-gw-cidrs"
                  value={cidrsText}
                  onChange={(e) => {
                    updateDraft({ cidrsText: e.target.value })
                  }}
                  placeholder="例如：203.0.113.0/24"
                />
              </div>
              <Button
                disabled={!isRunning || !isDirty || saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
              >
                {saveMutation.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                保存并应用网关配置
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
