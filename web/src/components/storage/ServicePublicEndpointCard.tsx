// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Globe,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { client } from '@/api/client/client.gen'
import { useI18n } from '@/i18n'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

interface PublicEndpointStatus {
  service_id: number
  service_type: string
  supported: boolean
  unsupported_reason?: string | null
  enabled: boolean
  listening: boolean
  host_override?: string | null
  effective_host: string
  direct_port?: number | null
  max_client_connections: number
  allowed_cidrs: string[]
  allows_all_ipv4: boolean
  allows_all_ipv6: boolean
  tls_mode: string
  public_role_name?: string | null
  direct_url_template?: string | null
  verified_url_template?: string | null
  cert_fingerprint_sha256?: string | null
  cert_subject_alt_names: string[]
  cert_not_after?: string | null
  active_connections: number
  rejected_connections: number
  last_error?: string | null
  pgvector_image_ready: boolean
}

interface MintCredentialResult {
  service_id: number
  role_name: string
  password: string
  direct_url?: string | null
  verified_url?: string | null
  note: string
}

interface EnablePgvectorResult {
  service_id: number
  enabled: boolean
  database: string
  message: string
}

interface ServicePublicEndpointCardProps {
  serviceId: number
  serviceName: string
  serviceType: string
  serviceStatus: string
}

function parseCidrLines(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

export function ServicePublicEndpointCard({
  serviceId,
  serviceName,
  serviceType,
  serviceStatus,
}: ServicePublicEndpointCardProps) {
  const { locale } = useI18n()
  const isZh = locale === 'zh-CN'
  const queryClient = useQueryClient()

  const queryKey = ['external-service-public-endpoint', serviceId]

  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await client.get<PublicEndpointStatus>({
        url: '/external-services/{id}/public-endpoint',
        path: { id: serviceId },
      })
      if (res.error || !res.data) {
        throw new Error(
          typeof res.error === 'object' && res.error && 'detail' in res.error
            ? String((res.error as { detail?: unknown }).detail)
            : 'Failed to load public endpoint status'
        )
      }
      return res.data
    },
  })

  const [enabled, setEnabled] = useState(false)
  const [hostOverride, setHostOverride] = useState('')
  const [directPort, setDirectPort] = useState('')
  const [maxConns, setMaxConns] = useState('100')
  const [cidrsText, setCidrsText] = useState('')
  const [isDirty, setIsDirty] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [mintedCred, setMintedCred] = useState<MintCredentialResult | null>(null)
  const [confirmRotateOpen, setConfirmRotateOpen] = useState(false)
  const [downloadingCa, setDownloadingCa] = useState(false)

  // Clear one-time credential & dirty state when navigating to a different service
  useEffect(() => {
    setMintedCred(null)
    setConfirmRotateOpen(false)
    setIsDirty(false)
  }, [serviceId])

  useEffect(() => {
    if (!data || isDirty) return
    setEnabled(data.enabled)
    setHostOverride(data.host_override ?? '')
    setDirectPort(data.direct_port ? String(data.direct_port) : '')
    setMaxConns(String(data.max_client_connections ?? 100))
    setCidrsText((data.allowed_cidrs ?? []).join('\n'))
  }, [data, isDirty])

  const saveMutation = useMutation({
    mutationFn: async () => {
      const cidrs = parseCidrLines(cidrsText)
      const trimmedPort = directPort.trim()
      const parsedPort = trimmedPort ? Number.parseInt(trimmedPort, 10) : null
      const portChanged =
        parsedPort !== null &&
        !Number.isNaN(parsedPort) &&
        parsedPort !== (data?.direct_port ?? null)
      const parsedMax = Number.parseInt(maxConns.trim(), 10)
      const res = await client.put<PublicEndpointStatus>({
        url: '/external-services/{id}/public-endpoint',
        path: { id: serviceId },
        body: {
          enabled,
          host_override: hostOverride.trim() || null,
          direct_port: portChanged ? parsedPort : null,
          max_client_connections: !Number.isNaN(parsedMax) ? parsedMax : 100,
          allowed_cidrs: cidrs,
        },
      })
      if (res.error || !res.data) {
        const detail =
          typeof res.error === 'object' && res.error && 'detail' in res.error
            ? String((res.error as { detail?: unknown }).detail)
            : isZh
              ? '保存公网访问配置失败'
              : 'Failed to update public endpoint'
        throw new Error(detail)
      }
      return res.data
    },
    onSuccess: (updated) => {
      setIsDirty(false)
      queryClient.setQueryData(queryKey, updated)
      toast.success(
        isZh ? '公网访问配置已保存并生效' : 'Public TLS endpoint saved and reconciled'
      )
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  const mintMutation = useMutation({
    mutationFn: async () => {
      const res = await client.post<MintCredentialResult>({
        url: '/external-services/{id}/public-endpoint/credentials',
        path: { id: serviceId },
      })
      if (res.error || !res.data) {
        const detail =
          typeof res.error === 'object' && res.error && 'detail' in res.error
            ? String((res.error as { detail?: unknown }).detail)
            : isZh
              ? '签发独立公网凭据失败'
              : 'Failed to mint public credentials'
        throw new Error(detail)
      }
      return res.data
    },
    onSuccess: (cred) => {
      setMintedCred(cred)
      void queryClient.invalidateQueries({ queryKey })
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  const pgvectorMutation = useMutation({
    mutationFn: async () => {
      const res = await client.post<EnablePgvectorResult>({
        url: '/external-services/{id}/extensions/pgvector',
        path: { id: serviceId },
      })
      if (res.error || !res.data) {
        const detail =
          typeof res.error === 'object' && res.error && 'detail' in res.error
            ? String((res.error as { detail?: unknown }).detail)
            : isZh
              ? '启用 pgvector 扩展失败'
              : 'Failed to enable pgvector extension'
        throw new Error(detail)
      }
      return res.data
    },
    onSuccess: (result) => {
      toast.success(result.message)
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(null), 1600)
    } catch {
      toast.error(isZh ? '复制失败' : 'Copy failed')
    }
  }

  const handleDownloadCa = async () => {
    setDownloadingCa(true)
    try {
      const res = await client.get<string>({
        url: '/external-services/{id}/public-endpoint/ca.pem',
        path: { id: serviceId },
        parseAs: 'text',
      })
      if (res.error || typeof res.data !== 'string') {
        throw new Error(
          isZh ? '下载 CA 证书失败，请先启用公网访问' : 'Failed to download CA certificate'
        )
      }
      const blob = new Blob([res.data], { type: 'application/x-pem-file' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'webcasa-ca.pem'
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Download failed')
    } finally {
      setDownloadingCa(false)
    }
  }

  const parsedCidrs = parseCidrLines(cidrsText)
  const hasWildcardCidr = parsedCidrs.some((c) => /\/0$/.test(c))

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe className="h-4 w-4 text-primary" />
              <span>
                {isZh
                  ? '公网安全访问（TLS Gateway）'
                  : 'Public TLS Access (DBaaS Gateway)'}
              </span>
              {data?.listening ? (
                <Badge variant="default" className="bg-emerald-600 text-white">
                  {isZh
                    ? `监听中 :${data.direct_port}`
                    : `Listening :${data.direct_port}`}
                </Badge>
              ) : (
                <Badge variant="outline">
                  {isZh ? '未对外暴露' : 'Private Only'}
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              {isZh
                ? '为 Vercel、外部应用或本地开发提供强制 TLS + IP 白名单的受控公网入口，底层数据库容器仍仅绑定 127.0.0.1。'
                : 'Expose a controlled, TLS-mandatory public endpoint with IP CIDR allowlisting for Vercel or external apps while keeping the database container loopback-only.'}
            </CardDescription>
          </div>
          {data?.supported && (
            <div className="flex items-center gap-2">
              <Label htmlFor={`pub-enable-${serviceId}`} className="text-xs text-muted-foreground">
                {enabled ? (isZh ? '已开启' : 'Enabled') : isZh ? '已关闭' : 'Disabled'}
              </Label>
              <Switch
                id={`pub-enable-${serviceId}`}
                checked={enabled}
                onCheckedChange={(v) => {
                  setEnabled(v)
                  setIsDirty(true)
                }}
              />
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{isZh ? '加载公网网关状态…' : 'Loading public endpoint status…'}</span>
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>{isZh ? '加载失败' : 'Load Failed'}</AlertTitle>
            <AlertDescription>{(error as Error).message}</AlertDescription>
          </Alert>
        ) : data && !data.supported ? (
          <Alert>
            <ShieldCheck className="h-4 w-4" />
            <AlertTitle>
              {isZh ? '当前服务暂不支持公网 TLS 网关' : 'Public TLS Gateway Unavailable'}
            </AlertTitle>
            <AlertDescription>
              {data.unsupported_reason ??
                (isZh
                  ? 'Phase 1A 仅支持本机托管的 standalone PostgreSQL 与 Redis。'
                  : 'Phase 1A supports control-plane local standalone PostgreSQL and Redis.')}
            </AlertDescription>
          </Alert>
        ) : (
          <>
            {data?.last_error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>{isZh ? '监听器异常' : 'Listener Error'}</AlertTitle>
                <AlertDescription>{data.last_error}</AlertDescription>
              </Alert>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor={`pub-host-${serviceId}`}>
                  {isZh ? '公网主机名 / IP（可选）' : 'Public Hostname / IP (Optional)'}
                </Label>
                <Input
                  id={`pub-host-${serviceId}`}
                  placeholder={data?.effective_host || 'db.example.com'}
                  value={hostOverride}
                  onChange={(e) => {
                    setHostOverride(e.target.value)
                    setIsDirty(true)
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`pub-port-${serviceId}`}>
                  {isZh ? '公网端口（15000–25000）' : 'Public Port (15000–25000)'}
                </Label>
                <Input
                  id={`pub-port-${serviceId}`}
                  type="number"
                  min={15000}
                  max={25000}
                  placeholder={isZh ? '留空自动分配' : 'Auto-assign'}
                  value={directPort}
                  onChange={(e) => {
                    setDirectPort(e.target.value)
                    setIsDirty(true)
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`pub-max-${serviceId}`}>
                  {isZh ? '最大并发连接（10–500）' : 'Max Connections (10–500)'}
                </Label>
                <Input
                  id={`pub-max-${serviceId}`}
                  type="number"
                  min={10}
                  max={500}
                  value={maxConns}
                  onChange={(e) => {
                    setMaxConns(e.target.value)
                    setIsDirty(true)
                  }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor={`pub-cidrs-${serviceId}`}>
                  {isZh
                    ? '允许访问的 IP / CIDR 白名单（每行一条，留空则拒绝全部）'
                    : 'Allowed IP / CIDR Allowlist (one per line; empty denies all)'}
                </Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsDirty(true)
                      setCidrsText((prev) =>
                        prev.includes('0.0.0.0/0')
                          ? prev
                          : prev.trim()
                            ? `${prev.trim()}\n0.0.0.0/0`
                            : '0.0.0.0/0'
                      )
                    }}
                  >
                    + 0.0.0.0/0 (IPv4)
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsDirty(true)
                      setCidrsText((prev) =>
                        prev.includes('::/0')
                          ? prev
                          : prev.trim()
                            ? `${prev.trim()}\n::/0`
                            : '::/0'
                      )
                    }}
                  >
                    + ::/0 (IPv6)
                  </Button>
                </div>
              </div>
              <Textarea
                id={`pub-cidrs-${serviceId}`}
                rows={3}
                className="font-mono text-xs"
                placeholder={'203.0.113.10/32\n198.51.100.0/24'}
                value={cidrsText}
                onChange={(e) => {
                  setCidrsText(e.target.value)
                  setIsDirty(true)
                }}
              />
              {hasWildcardCidr && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  {isZh
                    ? '注意：通配网段（0.0.0.0/0 或 ::/0）允许公网任意 IP 尝试建立 TLS 连接，请务必配合强密码与独立最小权限角色使用。'
                    : 'Warning: Wildcard CIDRs (0.0.0.0/0 or ::/0) allow TLS handshakes from any public IP. Always pair with strong least-privilege credentials.'}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {isZh ? '保存并应用网关配置' : 'Save & Reconcile Gateway'}
              </Button>

              {serviceType === 'postgres' && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (data?.public_role_name) {
                        setConfirmRotateOpen(true)
                      } else {
                        mintMutation.mutate()
                      }
                    }}
                    disabled={mintMutation.isPending || serviceStatus !== 'running'}
                  >
                    {mintMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <KeyRound className="mr-2 h-4 w-4" />
                    )}
                    {data?.public_role_name
                      ? isZh
                        ? `轮换角色密码 (${data.public_role_name})`
                        : `Rotate Role Password (${data.public_role_name})`
                      : isZh
                        ? '签发独立公网角色'
                        : 'Mint Public Role'}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => pgvectorMutation.mutate()}
                    disabled={pgvectorMutation.isPending || serviceStatus !== 'running'}
                  >
                    {pgvectorMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="mr-2 h-4 w-4" />
                    )}
                    {isZh ? '启用 pgvector 扩展' : 'Enable pgvector'}
                  </Button>
                </>
              )}

              {data?.enabled && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleDownloadCa()}
                  disabled={downloadingCa}
                >
                  {downloadingCa ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {isZh ? '下载 CA 证书' : 'Download CA PEM'}
                </Button>
              )}
            </div>

            {data?.enabled && data.direct_url_template && (
              <div className="space-y-3 rounded-lg border border-border/80 bg-muted/30 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    {isZh
                      ? `活跃连接：${data.active_connections} · 已拦截：${data.rejected_connections}`
                      : `Active: ${data.active_connections} · Rejected: ${data.rejected_connections}`}
                  </span>
                  {data.cert_fingerprint_sha256 && (
                    <span className="font-mono">
                      SHA256: {data.cert_fingerprint_sha256.slice(0, 16)}…
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium">
                      {isZh
                        ? '加密连接串模板（sslmode=require，密码已脱敏）'
                        : 'Encrypted Connection Template (masked)'}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() =>
                        handleCopy('direct', data.direct_url_template ?? '')
                      }
                    >
                      {copiedKey === 'direct' ? (
                        <Check className="mr-1 h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="mr-1 h-3 w-3" />
                      )}
                      {isZh ? '复制' : 'Copy'}
                    </Button>
                  </div>
                  <code className="block overflow-x-auto rounded bg-background px-2.5 py-2 font-mono text-xs">
                    {data.direct_url_template}
                  </code>
                </div>

                {serviceType === 'postgres' && data.verified_url_template && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium">
                        {isZh
                          ? 'CA 严格校验模板（推荐：verify-full，防中间人）'
                          : 'CA-Verified Template (Recommended: verify-full)'}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() =>
                          handleCopy('verified', data.verified_url_template ?? '')
                        }
                      >
                        {copiedKey === 'verified' ? (
                          <Check className="mr-1 h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="mr-1 h-3 w-3" />
                        )}
                        {isZh ? '复制' : 'Copy'}
                      </Button>
                    </div>
                    <code className="block overflow-x-auto rounded bg-background px-2.5 py-2 font-mono text-xs">
                      {data.verified_url_template}
                    </code>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>

      {/* One-time credential dialog (password shown once, never persisted) */}
      <Dialog
        open={mintedCred !== null}
        onOpenChange={(open) => {
          if (!open) setMintedCred(null)
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {isZh
                ? `公网应用凭据已生成（${serviceName}）`
                : `Public Credential Ready (${serviceName})`}
            </DialogTitle>
            <DialogDescription>
              {isZh
                ? '此密码仅展示一次且不会再次可查。请立即复制到你的 Vercel / 应用环境变量中。'
                : 'This password is shown once and cannot be retrieved again. Copy it to your Vercel or application environment variables now.'}
            </DialogDescription>
          </DialogHeader>
          {mintedCred && (
            <div className="space-y-3 py-2">
              <div className="space-y-1">
                <Label className="text-xs">{isZh ? '角色名' : 'Role'}</Label>
                <code className="block rounded bg-muted px-2.5 py-1.5 font-mono text-xs">
                  {mintedCred.role_name}
                </code>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">{isZh ? '一次性密码' : 'One-Time Password'}</Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() => handleCopy('pw', mintedCred.password)}
                  >
                    {copiedKey === 'pw' ? (
                      <Check className="mr-1 h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="mr-1 h-3 w-3" />
                    )}
                    {isZh ? '复制密码' : 'Copy'}
                  </Button>
                </div>
                <code className="block break-all rounded bg-muted px-2.5 py-1.5 font-mono text-xs">
                  {mintedCred.password}
                </code>
              </div>
              {mintedCred.verified_url && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">
                      {isZh
                        ? 'DATABASE_URL（推荐：verify-full CA 严格校验）'
                        : 'DATABASE_URL (Recommended: verify-full)'}
                    </Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs"
                      onClick={() =>
                        handleCopy('minted-verified-url', mintedCred.verified_url ?? '')
                      }
                    >
                      {copiedKey === 'minted-verified-url' ? (
                        <Check className="mr-1 h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="mr-1 h-3 w-3" />
                      )}
                      {isZh ? '复制' : 'Copy'}
                    </Button>
                  </div>
                  <code className="block break-all rounded bg-muted px-2.5 py-1.5 font-mono text-xs">
                    {mintedCred.verified_url}
                  </code>
                </div>
              )}
              {mintedCred.direct_url && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">DATABASE_URL (sslmode=require)</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs"
                      onClick={() =>
                        handleCopy('minted-url', mintedCred.direct_url ?? '')
                      }
                    >
                      {copiedKey === 'minted-url' ? (
                        <Check className="mr-1 h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="mr-1 h-3 w-3" />
                      )}
                      {isZh ? '复制连接串' : 'Copy URL'}
                    </Button>
                  </div>
                  <code className="block break-all rounded bg-muted px-2.5 py-1.5 font-mono text-xs">
                    {mintedCred.direct_url}
                  </code>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button type="button" onClick={() => setMintedCred(null)}>
              {isZh ? '我已安全保存' : 'I Have Saved It'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation dialog before rotating an active public role password */}
      <Dialog open={confirmRotateOpen} onOpenChange={setConfirmRotateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {isZh ? '确认轮换公网角色密码？' : 'Rotate Public Role Password?'}
            </DialogTitle>
            <DialogDescription>
              {isZh
                ? `轮换角色 ${data?.public_role_name ?? ''} 的密码会立即使旧密码失效，正在使用该连接串的 Vercel 或外部应用将无法建立新连接，直到你更新其环境变量。`
                : `Rotating password for role ${data?.public_role_name ?? ''} immediately invalidates the previous password. External apps using it will fail new connections until updated.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmRotateOpen(false)}
            >
              {isZh ? '取消' : 'Cancel'}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setConfirmRotateOpen(false)
                mintMutation.mutate()
              }}
            >
              {isZh ? '确认轮换' : 'Confirm Rotation'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
