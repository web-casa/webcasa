// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Globe,
  KeyRound,
  Link2,
  Loader2,
  ShieldCheck,
  Sparkles,
  Unlink,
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
import { ScrollRegion } from '@/components/ui/scroll-region'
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
  has_public_role_password: boolean
  direct_url_template?: string | null
  verified_url_template?: string | null
  pooled_supported: boolean
  pooled_enabled: boolean
  pooled_listening: boolean
  pooled_port?: number | null
  pooler_engine: string
  pool_mode: string
  default_pool_size: number
  pooled_url_template?: string | null
  pooled_verified_url_template?: string | null
  pooled_active_connections: number
  pooled_rejected_connections: number
  cert_fingerprint_sha256?: string | null
  cert_subject_alt_names: string[]
  cert_not_after?: string | null
  active_connections: number
  rejected_connections: number
  last_error?: string | null
  pgvector_image_ready: boolean
  dns_auto_manage_available: boolean
  managed_dns_hostname?: string | null
  managed_dns_record_type?: string | null
  managed_dns_target_ip?: string | null
}

interface MintCredentialResult {
  service_id: number
  role_name: string
  password: string
  direct_url?: string | null
  verified_url?: string | null
  pooled_url?: string | null
  pooled_verified_url?: string | null
  pooler_sync_warning?: string | null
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
  /** Backend-computed capability flag (`capabilities.supports_public_endpoint`). */
  supported?: boolean
  /** Reason shown when the backend marks public endpoints unavailable. */
  unsupportedReason?: string | null
}

function parseStrictUint(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (!/^\d+$/.test(trimmed)) return Number.NaN
  return Number.parseInt(trimmed, 10)
}

function parseCidrLines(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

interface EndpointFormDraft {
  enabled: boolean
  hostOverride: string
  directPort: string
  initialDirectPort: number | null
  maxConns: string
  cidrsText: string
  pooledEnabled: boolean
  pooledPort: string
  initialPooledPort: number | null
  poolMode: 'transaction' | 'session'
  defaultPoolSize: string
}

interface DnsFormDraft {
  hostname: string
  targetIp: string
}

function endpointDraftFromStatus(data?: PublicEndpointStatus): EndpointFormDraft {
  return {
    enabled: data?.enabled ?? false,
    hostOverride: data?.host_override ?? '',
    directPort: data?.direct_port ? String(data.direct_port) : '',
    initialDirectPort: data?.direct_port ?? null,
    maxConns: String(data?.max_client_connections ?? 100),
    cidrsText: (data?.allowed_cidrs ?? []).join('\n'),
    pooledEnabled: Boolean(data?.pooled_enabled),
    pooledPort: data?.pooled_port ? String(data.pooled_port) : '',
    initialPooledPort: data?.pooled_port ?? null,
    poolMode: data?.pool_mode === 'session' ? 'session' : 'transaction',
    defaultPoolSize: String(data?.default_pool_size ?? 20),
  }
}

function dnsDraftFromStatus(data?: PublicEndpointStatus): DnsFormDraft {
  return {
    hostname: data?.managed_dns_hostname ?? '',
    targetIp: data?.managed_dns_target_ip ?? '',
  }
}

export function ServicePublicEndpointCard(props: ServicePublicEndpointCardProps) {
  return <ServicePublicEndpointCardInner key={props.serviceId} {...props} />
}

function ServicePublicEndpointCardInner({
  serviceId,
  serviceName,
  serviceType,
  serviceStatus,
  supported,
  unsupportedReason,
}: ServicePublicEndpointCardProps) {
  const { locale } = useI18n()
  const isZh = locale === 'zh-CN'
  const queryClient = useQueryClient()
  const isMysqlFamily =
    serviceType === 'mariadb' ||
    serviceType === 'mysql' ||
    serviceType === 'wodenbase'
  const isRespFamily = serviceType === 'redis' || serviceType === 'valkey'
  const displayEngineName =
    serviceType === 'wodenbase'
      ? 'WodenBase'
      : serviceType === 'mysql'
        ? 'MySQL'
        : 'MariaDB'

  const queryKey = ['external-service-public-endpoint', serviceId]

  const { data, isLoading, error } = useQuery({
    queryKey,
    enabled: supported !== false,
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

  const [draft, setDraft] = useState<EndpointFormDraft | null>(null)
  const formVersionRef = useRef(0)
  const updateDraft = (patch: Partial<EndpointFormDraft>) => {
    formVersionRef.current += 1
    setDraft((prev) => ({ ...(prev ?? endpointDraftFromStatus(data)), ...patch }))
  }
  const [dnsDraft, setDnsDraft] = useState<DnsFormDraft | null>(null)
  const dnsVersionRef = useRef(0)
  const updateDnsDraft = (patch: Partial<DnsFormDraft>) => {
    dnsVersionRef.current += 1
    setDnsDraft((prev) => ({ ...(prev ?? dnsDraftFromStatus(data)), ...patch }))
  }
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [mintedCred, setMintedCred] = useState<MintCredentialResult | null>(null)
  const [confirmRotateOpen, setConfirmRotateOpen] = useState(false)
  const [downloadingCa, setDownloadingCa] = useState(false)

  const form = draft ?? endpointDraftFromStatus(data)
  const {
    enabled,
    hostOverride,
    directPort,
    maxConns,
    cidrsText,
    pooledEnabled,
    pooledPort,
    poolMode,
    defaultPoolSize,
  } = form
  const dnsForm = dnsDraft ?? dnsDraftFromStatus(data)
  const { hostname: dnsHostname, targetIp: dnsTargetIp } = dnsForm

  const saveMutation = useMutation({
    mutationFn: async () => {
      const submittedVersion = formVersionRef.current
      const snapshot = draft ?? endpointDraftFromStatus(data)
      const cidrs = parseCidrLines(snapshot.cidrsText)
      const parsedPort = parseStrictUint(snapshot.directPort)
      if (parsedPort !== null && (Number.isNaN(parsedPort) || parsedPort < 15000 || parsedPort > 25000)) {
        throw new Error(
          isZh ? '直连端口必须是 15000–25000 之间的整数' : 'Direct port must be an integer between 15000 and 25000'
        )
      }
      const portChanged =
        parsedPort !== null && parsedPort !== snapshot.initialDirectPort
      const parsedPooledPort = parseStrictUint(snapshot.pooledPort)
      if (
        parsedPooledPort !== null &&
        (Number.isNaN(parsedPooledPort) || parsedPooledPort < 15000 || parsedPooledPort > 25000)
      ) {
        throw new Error(
          isZh ? '连接池端口必须是 15000–25000 之间的整数' : 'Pooled port must be an integer between 15000 and 25000'
        )
      }
      const pooledPortChanged =
        parsedPooledPort !== null && parsedPooledPort !== snapshot.initialPooledPort
      const parsedMax = parseStrictUint(snapshot.maxConns)
      if (parsedMax === null || Number.isNaN(parsedMax) || parsedMax < 10 || parsedMax > 500) {
        throw new Error(
          isZh ? '最大并发连接必须是 10–500 之间的整数' : 'Max connections must be an integer between 10 and 500'
        )
      }
      const parsedPoolSize = parseStrictUint(snapshot.defaultPoolSize)
      if (
        serviceType === 'postgres' &&
        snapshot.pooledEnabled &&
        (parsedPoolSize === null || Number.isNaN(parsedPoolSize) || parsedPoolSize < 5 || parsedPoolSize > 100)
      ) {
        throw new Error(
          isZh ? '后端连接池大小必须是 5–100 之间的整数' : 'Pool size must be an integer between 5 and 100'
        )
      }
      const res = await client.put<PublicEndpointStatus>({
        url: '/external-services/{id}/public-endpoint',
        path: { id: serviceId },
        body: {
          enabled: snapshot.enabled,
          host_override: snapshot.hostOverride.trim() || null,
          direct_port: portChanged ? parsedPort : null,
          max_client_connections: parsedMax,
          allowed_cidrs: cidrs,
          ...(serviceType === 'postgres'
            ? {
                pooled_enabled: snapshot.pooledEnabled,
                pooled_port: pooledPortChanged ? parsedPooledPort : null,
                pool_mode: snapshot.poolMode,
                default_pool_size: parsedPoolSize ?? 20,
              }
            : {}),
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
      return { updated: res.data, submittedVersion }
    },
    onSuccess: ({ updated, submittedVersion }) => {
      if (formVersionRef.current === submittedVersion) {
        setDraft(null)
      }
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

  const bindDnsMutation = useMutation({
    mutationFn: async () => {
      const submittedVersion = dnsVersionRef.current
      const snapshot = dnsDraft ?? dnsDraftFromStatus(data)
      const res = await client.post<PublicEndpointStatus>({
        url: '/external-services/{id}/public-endpoint/dns',
        path: { id: serviceId },
        body: {
          hostname: snapshot.hostname.trim(),
          target_ip: snapshot.targetIp.trim(),
        },
      })
      if (res.error || !res.data) {
        const detail =
          typeof res.error === 'object' && res.error && 'detail' in res.error
            ? String((res.error as { detail?: unknown }).detail)
            : isZh
              ? '绑定自定义域名 DNS 失败'
              : 'Failed to bind custom DNS record'
        throw new Error(detail)
      }
      return { updated: res.data, submittedVersion }
    },
    onSuccess: ({ updated, submittedVersion }) => {
      if (dnsVersionRef.current === submittedVersion) {
        setDnsDraft(null)
      }
      queryClient.setQueryData(queryKey, updated)
      toast.success(
        isZh
          ? 'DNS-Only 记录已自动创建并签入 TLS 证书 SAN'
          : 'DNS-Only record provisioned and TLS SAN updated'
      )
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const unbindDnsMutation = useMutation({
    mutationFn: async () => {
      const submittedVersion = dnsVersionRef.current
      const res = await client.delete<PublicEndpointStatus>({
        url: '/external-services/{id}/public-endpoint/dns',
        path: { id: serviceId },
      })
      if (res.error || !res.data) {
        throw new Error(isZh ? '移除托管 DNS 记录失败' : 'Failed to remove managed DNS record')
      }
      return { updated: res.data, submittedVersion }
    },
    onSuccess: ({ updated, submittedVersion }) => {
      if (dnsVersionRef.current === submittedVersion) {
        setDnsDraft(null)
      }
      queryClient.setQueryData(queryKey, updated)
      toast.success(isZh ? '已清理托管 DNS 记录' : 'Managed DNS record removed')
    },
    onError: (err: Error) => toast.error(err.message),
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
                    ? `直连监听 :${data.direct_port}`
                    : `Direct :${data.direct_port}`}
                </Badge>
              ) : (
                <Badge variant="outline">
                  {isZh ? '未对外暴露' : 'Private Only'}
                </Badge>
              )}
              {data?.pooled_listening && data.pooled_port && (
                <Badge variant="secondary" className="bg-sky-600 text-white">
                  {isZh
                    ? `PgDog 连接池 :${data.pooled_port}`
                    : `Pooled :${data.pooled_port}`}
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              {isZh
                ? '为 Vercel、外部应用或本地开发提供强制 TLS + IP 白名单的受控公网入口，底层数据库容器仍仅绑定 127.0.0.1。'
                : 'Expose a controlled, TLS-mandatory public endpoint with IP CIDR allowlisting for Vercel or external apps while keeping the database container loopback-only.'}
              {serviceType === 'wodenbase' && (
                <span className="mt-1 block text-xs text-muted-foreground">
                  {isZh
                    ? '注意：公网端点仅通过租用端口转发容器内部 8738 MySQL 协议（强制 TLS）；8739 REST / MCP 接口不对外暴露，仅限内网与本机 loopback 访问。'
                    : "Note: Public endpoints only expose the container's internal MySQL protocol (port 8738) over mandatory TLS via the leased public port; port 8739 REST / MCP is never exposed publicly and remains internal/loopback-only."}
                </span>
              )}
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
                  updateDraft({ enabled: v })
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
        ) : supported === false || (data && !data.supported) ? (
          <Alert>
            <ShieldCheck className="h-4 w-4" />
            <AlertTitle>
              {isZh ? '当前服务暂不支持公网 TLS 网关' : 'Public TLS Gateway Unavailable'}
            </AlertTitle>
            <AlertDescription>
              {unsupportedReason ??
                data?.unsupported_reason ??
                (isZh
                  ? '公网 TLS 网关仅支持本机托管的 standalone PostgreSQL、MariaDB、MySQL、WodenBase、Redis 与 Valkey。'
                  : 'Public TLS gateway supports control-plane local standalone PostgreSQL, MariaDB, MySQL, WodenBase, Redis, and Valkey.')}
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
                    updateDraft({ hostOverride: e.target.value })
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
                    updateDraft({ directPort: e.target.value })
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
                    updateDraft({ maxConns: e.target.value })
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
                      formVersionRef.current += 1
                      setDraft((prev) => {
                        const base = prev ?? endpointDraftFromStatus(data)
                        const current = base.cidrsText
                        const next = current.includes('0.0.0.0/0')
                          ? current
                          : current.trim()
                            ? `${current.trim()}\n0.0.0.0/0`
                            : '0.0.0.0/0'
                        return { ...base, cidrsText: next }
                      })
                    }}
                  >
                    + 0.0.0.0/0 (IPv4)
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      formVersionRef.current += 1
                      setDraft((prev) => {
                        const base = prev ?? endpointDraftFromStatus(data)
                        const current = base.cidrsText
                        const next = current.includes('::/0')
                          ? current
                          : current.trim()
                            ? `${current.trim()}\n::/0`
                            : '::/0'
                        return { ...base, cidrsText: next }
                      })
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
                  updateDraft({ cidrsText: e.target.value })
                }}
              />
              {hasWildcardCidr && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  {isZh
                    ? '注意：通配网段（0.0.0.0/0 或 ::/0）允许公网任意 IP 尝试建立 TLS 连接，请务必配合强密码与独立最小权限角色使用。'
                    : 'Warning: Wildcard CIDRs (0.0.0.0/0 or ::/0) allow TLS handshakes from any public IP. Always pair with strong least-privilege credentials.'}
                </p>
              )}
            </div>

            {serviceType === 'postgres' && data?.pooled_supported && (
              <div className="space-y-3 rounded-lg border border-border/80 bg-muted/20 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <span>
                        {isZh
                          ? 'PgDog 隔离连接池（Vercel / Serverless 推荐）'
                          : 'PgDog Isolated Connection Pooler (Serverless Ready)'}
                      </span>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        pgdog
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {isZh
                        ? '独立 Docker 网络隔离运行，提供高并发 Pooled (DATABASE_URL) + 迁移专用 Direct (DIRECT_URL) 双连接串。'
                        : 'Runs in a dedicated per-service isolated Docker network, exposing Pooled (DATABASE_URL) + Direct (DIRECT_URL) dual connection strings.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label
                      htmlFor={`pub-pool-enable-${serviceId}`}
                      className="text-xs text-muted-foreground"
                    >
                      {pooledEnabled
                        ? isZh
                          ? '已开启'
                          : 'Enabled'
                        : isZh
                          ? '已关闭'
                          : 'Disabled'}
                    </Label>
                    <Switch
                      id={`pub-pool-enable-${serviceId}`}
                      checked={pooledEnabled}
                      disabled={!enabled}
                      onCheckedChange={(v) => {
                        updateDraft({ pooledEnabled: v })
                      }}
                    />
                  </div>
                </div>

                {pooledEnabled && !data.has_public_role_password && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    {isZh
                      ? '开启连接池前请先点击下方「签发独立公网角色」生成最小权限账号。'
                      : 'Mint a dedicated public role below before enabling the PgDog connection pooler.'}
                  </p>
                )}

                {pooledEnabled && (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`pub-pool-mode-${serviceId}`}>
                        {isZh ? '池化模式' : 'Pool Mode'}
                      </Label>
                      <select
                        id={`pub-pool-mode-${serviceId}`}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
                        value={poolMode}
                        onChange={(e) => {
                          updateDraft({
                            poolMode:
                              e.target.value === 'session'
                                ? 'session'
                                : 'transaction',
                          })
                        }}
                      >
                        <option value="transaction">
                          {isZh ? 'transaction（推荐 Serverless）' : 'transaction (Serverless)'}
                        </option>
                        <option value="session">
                          {isZh ? 'session（兼容预处理/会话变量）' : 'session'}
                        </option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`pub-pool-size-${serviceId}`}>
                        {isZh ? '后端连接池大小（5–100）' : 'Pool Size (5–100)'}
                      </Label>
                      <Input
                        id={`pub-pool-size-${serviceId}`}
                        type="number"
                        min={5}
                        max={100}
                        value={defaultPoolSize}
                        onChange={(e) => {
                          updateDraft({ defaultPoolSize: e.target.value })
                        }}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`pub-pool-port-${serviceId}`}>
                        {isZh ? 'Pooled 端口（可选）' : 'Pooled Port (Optional)'}
                      </Label>
                      <Input
                        id={`pub-pool-port-${serviceId}`}
                        type="number"
                        min={15000}
                        max={25000}
                        placeholder={isZh ? '留空自动分配' : 'Auto-assign'}
                        value={pooledPort}
                        onChange={(e) => {
                          updateDraft({ pooledPort: e.target.value })
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Custom DB Domain One-Click DNS-Only Binding (DBaaS Phase 2) */}
            <div className="space-y-2.5 rounded-lg border border-border/80 bg-muted/20 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Link2 className="h-4 w-4 text-primary" />
                    <span>
                      {isZh
                        ? '自定义数据库域名一键 DNS 绑定（DNS-Only + 自动签发 SAN）'
                        : 'Custom Database Domain (One-Click DNS-Only + Auto TLS SAN)'}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {isZh
                      ? '自动在托管 DNS 中创建纯 TCP 直连（灰云非代理）A/AAAA 记录，并将域名签入网关证书 SAN。'
                      : 'Provisions a DNS-Only (unproxied) A/AAAA record in your managed DNS zone and adds the FQDN to the gateway TLS SAN.'}
                  </p>
                </div>
                {data?.managed_dns_hostname && (
                  <Badge variant="default" className="bg-emerald-600 text-white font-mono text-[11px]">
                    {data.managed_dns_record_type} {data.managed_dns_hostname}
                  </Badge>
                )}
              </div>

              {data?.dns_auto_manage_available ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    placeholder="pg-prod.yourdomain.com"
                    value={dnsHostname}
                    onChange={(e) => updateDnsDraft({ hostname: e.target.value })}
                  />
                  <Input
                    placeholder={isZh ? '服务器公网 IPv4 / IPv6' : 'Server Public IPv4 / IPv6'}
                    value={dnsTargetIp}
                    onChange={(e) => updateDnsDraft({ targetIp: e.target.value })}
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={
                        bindDnsMutation.isPending || !dnsHostname.trim() || !dnsTargetIp.trim()
                      }
                      onClick={() => bindDnsMutation.mutate()}
                    >
                      {bindDnsMutation.isPending && (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      )}
                      {isZh ? '一键绑定 DNS' : 'Bind DNS'}
                    </Button>
                    {data.managed_dns_hostname && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={unbindDnsMutation.isPending}
                        onClick={() => unbindDnsMutation.mutate()}
                      >
                        <Unlink className="mr-1 h-3.5 w-3.5" />
                        {isZh ? '解绑' : 'Unbind'}
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-background/80 px-3 py-2 text-xs text-muted-foreground">
                  <span>
                    {isZh
                      ? '尚未配置托管 DNS Provider（如 Cloudflare）。配置后即可一键自动创建数据库域名 A/AAAA 记录；你仍可在上方手动填写主机名。'
                      : 'No active managed DNS provider configured yet. Configure one to auto-provision DNS-Only A/AAAA records, or enter a hostname manually above.'}
                  </span>
                  <Link
                    to="/settings/dns"
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {isZh ? '前往 DNS 设置 →' : 'Configure DNS →'}
                  </Link>
                </div>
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
                      ? `直连活跃：${data.active_connections} · 已拦截：${data.rejected_connections}${
                          data.pooled_enabled
                            ? ` ｜ 连接池活跃：${data.pooled_active_connections} · 已拦截：${data.pooled_rejected_connections}`
                            : ''
                        }`
                      : `Direct active: ${data.active_connections} · rejected: ${data.rejected_connections}${
                          data.pooled_enabled
                            ? ` | Pooled active: ${data.pooled_active_connections} · rejected: ${data.pooled_rejected_connections}`
                            : ''
                        }`}
                  </span>
                  {data.cert_fingerprint_sha256 && (
                    <span className="font-mono">
                      SHA256: {data.cert_fingerprint_sha256.slice(0, 16)}…
                    </span>
                  )}
                </div>

                {serviceType === 'postgres' &&
                  data.pooled_enabled &&
                  data.pooled_verified_url_template && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-sky-700 dark:text-sky-400">
                          {isZh
                            ? 'Pooled 连接池模板 — DATABASE_URL（推荐 Vercel / Prisma / Drizzle）'
                            : 'Pooled Connection Template — DATABASE_URL (Recommended for Serverless)'}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() =>
                              handleCopy(
                                'env-dual',
                                `DATABASE_URL="${data.pooled_verified_url_template}"\nDIRECT_URL="${data.verified_url_template ?? data.direct_url_template ?? ''}"`
                              )
                            }
                          >
                            {copiedKey === 'env-dual' ? (
                              <Check className="mr-1 h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="mr-1 h-3 w-3" />
                            )}
                            {isZh ? '复制 .env 双变量' : 'Copy .env Pair'}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() =>
                              handleCopy(
                                'pooled-verified',
                                data.pooled_verified_url_template ?? ''
                              )
                            }
                          >
                            {copiedKey === 'pooled-verified' ? (
                              <Check className="mr-1 h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="mr-1 h-3 w-3" />
                            )}
                            {isZh ? '复制' : 'Copy'}
                          </Button>
                        </div>
                      </div>
                      <ScrollRegion className="rounded bg-background px-2.5 py-2">
                        <code className="block w-max font-mono text-xs">
                          {data.pooled_verified_url_template}
                        </code>
                      </ScrollRegion>
                    </div>
                  )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium">
                      {isMysqlFamily
                        ? isZh
                          ? `${displayEngineName} 强制 TLS 模板（ssl-mode=REQUIRED，密码已脱敏）`
                          : `${displayEngineName} TLS Template (ssl-mode=REQUIRED, masked)`
                        : isRespFamily
                          ? isZh
                            ? `${serviceType === 'valkey' ? 'Valkey' : 'Redis'} 隐式 TLS 模板（rediss://，密码已脱敏）`
                            : `${serviceType === 'valkey' ? 'Valkey' : 'Redis'} Implicit TLS Template (rediss://, masked)`
                          : data.pooled_enabled
                            ? isZh
                              ? 'Direct 直连模板 — DIRECT_URL（用于数据库迁移）'
                              : 'Direct Connection Template — DIRECT_URL (for migrations)'
                            : isZh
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
                  <ScrollRegion className="rounded bg-background px-2.5 py-2">
                    <code className="block w-max font-mono text-xs">
                      {data.direct_url_template}
                    </code>
                  </ScrollRegion>
                </div>

                {(serviceType === 'postgres' ||
                  isMysqlFamily ||
                  serviceType === 'valkey') &&
                  data.verified_url_template && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium">
                          {isMysqlFamily
                            ? isZh
                              ? 'CA 严格校验模板（推荐：VERIFY_IDENTITY，防中间人）'
                              : 'CA-Verified Template (Recommended: VERIFY_IDENTITY)'
                            : serviceType === 'valkey'
                              ? isZh
                                ? 'Valkey 原生 TLS 模板（valkeys://，密码已脱敏）'
                                : 'Valkey Native TLS Template (valkeys://, masked)'
                              : isZh
                                ? 'Direct CA 严格校验模板（推荐：verify-full，防中间人）'
                                : 'Direct CA-Verified Template (Recommended: verify-full)'}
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
                      <ScrollRegion className="rounded bg-background px-2.5 py-2">
                        <code className="block w-max font-mono text-xs">
                          {data.verified_url_template}
                        </code>
                      </ScrollRegion>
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
              {mintedCred.pooler_sync_warning && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>
                    {isZh ? '连接池同步告警（新密码已生效）' : 'Pooler Sync Warning (Password Active)'}
                  </AlertTitle>
                  <AlertDescription className="text-xs">
                    {mintedCred.pooler_sync_warning}
                  </AlertDescription>
                </Alert>
              )}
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
              {mintedCred.pooled_verified_url && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-sky-700 dark:text-sky-400">
                      {isZh
                        ? 'DATABASE_URL（Pooled 连接池 · verify-full，推荐）'
                        : 'DATABASE_URL (Pooled · verify-full, Recommended)'}
                    </Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs"
                      onClick={() =>
                        handleCopy(
                          'minted-pooled-verified',
                          mintedCred.pooled_verified_url ?? ''
                        )
                      }
                    >
                      {copiedKey === 'minted-pooled-verified' ? (
                        <Check className="mr-1 h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="mr-1 h-3 w-3" />
                      )}
                      {isZh ? '复制' : 'Copy'}
                    </Button>
                  </div>
                  <code className="block break-all rounded bg-muted px-2.5 py-1.5 font-mono text-xs">
                    {mintedCred.pooled_verified_url}
                  </code>
                </div>
              )}
              {mintedCred.verified_url && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">
                      {mintedCred.pooled_verified_url
                        ? isZh
                          ? 'DIRECT_URL（直连迁移 · verify-full）'
                          : 'DIRECT_URL (Direct Migrations · verify-full)'
                        : isZh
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
              {mintedCred.pooled_verified_url && mintedCred.verified_url && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() =>
                    handleCopy(
                      'minted-env-pair',
                      `DATABASE_URL="${mintedCred.pooled_verified_url}"\nDIRECT_URL="${mintedCred.verified_url}"`
                    )
                  }
                >
                  {copiedKey === 'minted-env-pair' ? (
                    <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {isZh
                    ? '一键复制 Vercel / Prisma .env 双变量（含密码）'
                    : 'Copy Vercel / Prisma .env Pair (with password)'}
                </Button>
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
