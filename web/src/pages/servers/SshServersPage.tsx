// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { PageContainer } from '@temps-sdk/ds'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
} from '@temps-sdk/ui'
import {
  CheckCircle2,
  KeyRound,
  Plus,
  RefreshCw,
  Server,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'

export interface RemoteContainerSummary {
  id: string
  name: string
  image: string
  state: string
  status: string
}

export interface ServerInspection {
  hostname: string
  os: string
  kernel: string
  arch: string
  cpu_cores: number
  uptime_seconds: number
  load_average: string
  memory_total_bytes: number
  memory_used_bytes: number
  memory_available_bytes: number
  disk_total_bytes: number
  disk_used_bytes: number
  disk_available_bytes: number
  docker_version: string | null
  containers: RemoteContainerSummary[]
}

export interface SshServerView {
  id: number
  name: string
  host: string
  port: number
  username: string
  auth_type: 'private_key' | 'password'
  has_credential: boolean
  has_passphrase: boolean
  host_key_algorithm: string | null
  host_key_fingerprint: string | null
  host_key_verified_at: string | null
  published_bind_ip?: string | null
  allow_public_port_bind?: boolean
  compose_root_dir?: string | null
  config_version: number
  status: string
  last_error: string | null
  last_inspected_at: string | null
  inspection: ServerInspection | null
  tags: string[]
  created_at: string
  updated_at: string
}

export interface SshActionApprovalView {
  id: string
  server_id: number
  server_name: string | null
  action_type: string
  payload_sha256: string
  summary: Record<string, unknown>
  requested_by_user_id: number
  requested_via: string
  status: string
  approved_by_user_id: number | null
  approved_at: string | null
  result: {
    exit_code: number
    stdout: string
    stderr: string
    truncated: boolean
  } | null
  error_message: string | null
  expires_at: string
  created_at: string
  updated_at: string
}

interface ProbedHostKey {
  algorithm: string
  fingerprint: string
}

interface SshServersPageProps {
  apiBase?: string
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  let val = bytes
  let idx = 0
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024
    idx += 1
  }
  return `${val.toFixed(val >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`
}

function statusVariant(
  status: string
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'online':
    case 'executed':
    case 'approved':
      return 'default'
    case 'offline':
    case 'auth_failed':
    case 'host_key_mismatch':
    case 'rejected':
    case 'expired':
      return 'destructive'
    default:
      return 'secondary'
  }
}

async function readProblemDetail(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: string; title?: string }
    return body.detail || body.title || `HTTP ${res.status}`
  } catch {
    return `HTTP ${res.status}`
  }
}

export function SshServersPage({ apiBase = '/api' }: SshServersPageProps) {
  const { setBreadcrumbs } = useBreadcrumbs()
  const [searchParams] = useSearchParams()
  const highlightedApprovalId = searchParams.get('approval')

  usePageTitle('SSH Servers')
  useEffect(() => {
    setBreadcrumbs([
      { label: 'Server', href: '/settings/nodes' },
      { label: 'SSH Servers', href: '/servers/ssh' },
    ])
  }, [setBreadcrumbs])

  const [servers, setServers] = useState<SshServerView[]>([])
  const [approvals, setApprovals] = useState<SshActionApprovalView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [inspectingId, setInspectingId] = useState<number | null>(null)
  const [selectedServer, setSelectedServer] = useState<SshServerView | null>(
    null
  )
  const [processingApprovalId, setProcessingApprovalId] = useState<
    string | null
  >(null)

  // Two-phase add server modal state
  const [addOpen, setAddOpen] = useState(false)
  const [name, setName] = useState('')
  const [host, setHost] = useState('')
  const [port, setPort] = useState('22')
  const [username, setUsername] = useState('')
  const [authType, setAuthType] = useState<'private_key' | 'password'>(
    'private_key'
  )
  const [credential, setCredential] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [publishedBindIp, setPublishedBindIp] = useState('')
  const [allowPublicPortBind, setAllowPublicPortBind] = useState(false)
  const [composeRootDir, setComposeRootDir] = useState('')
  const [probing, setProbing] = useState(false)
  const [probedKey, setProbedKey] = useState<ProbedHostKey | null>(null)
  const [keyConfirmed, setKeyConfirmed] = useState(false)
  const [saving, setSaving] = useState(false)

  // Edit registered SSH server Compose & port binding settings modal state
  const [editingServer, setEditingServer] = useState<SshServerView | null>(null)
  const [editName, setEditName] = useState('')
  const [editPublishedBindIp, setEditPublishedBindIp] = useState('')
  const [editAllowPublicPortBind, setEditAllowPublicPortBind] = useState(false)
  const [editComposeRootDir, setEditComposeRootDir] = useState('')
  const [updatingServer, setUpdatingServer] = useState(false)

  const openEditServer = (server: SshServerView) => {
    setEditingServer(server)
    setEditName(server.name)
    setEditPublishedBindIp(server.published_bind_ip ?? '')
    setEditAllowPublicPortBind(server.allow_public_port_bind === true)
    setEditComposeRootDir(server.compose_root_dir ?? '')
  }

  const handleUpdateServer = async () => {
    if (!editingServer) return
    setUpdatingServer(true)
    try {
      const res = await fetch(`${apiBase}/ssh-servers/${editingServer.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName.trim() || undefined,
          published_bind_ip: editPublishedBindIp.trim() || null,
          allow_public_port_bind: editAllowPublicPortBind,
          compose_root_dir: editComposeRootDir.trim() || null,
        }),
      })
      if (!res.ok) {
        throw new Error(await readProblemDetail(res))
      }
      toast.success(`Updated settings for ${editName.trim() || editingServer.name}`)
      setEditingServer(null)
      await loadAll()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update SSH server'
      )
    } finally {
      setUpdatingServer(false)
    }
  }

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [serversRes, approvalsRes] = await Promise.all([
        fetch(`${apiBase}/ssh-servers?page=1&page_size=100`, {
          credentials: 'include',
        }),
        fetch(`${apiBase}/ssh-servers/approvals?page=1&page_size=50`, {
          credentials: 'include',
        }),
      ])
      if (!serversRes.ok) {
        throw new Error(await readProblemDetail(serversRes))
      }
      const serversData = (await serversRes.json()) as {
        items: SshServerView[]
      }
      setServers(serversData.items ?? [])
      if (approvalsRes.ok) {
        const approvalsData = (await approvalsRes.json()) as {
          items: SshActionApprovalView[]
        }
        setApprovals(approvalsData.items ?? [])
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load SSH servers'
      )
    } finally {
      setLoading(false)
    }
  }, [apiBase])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const resetAddForm = () => {
    setName('')
    setHost('')
    setPort('22')
    setUsername('')
    setAuthType('private_key')
    setCredential('')
    setPassphrase('')
    setPublishedBindIp('')
    setAllowPublicPortBind(false)
    setComposeRootDir('')
    setProbedKey(null)
    setKeyConfirmed(false)
  }

  const handleProbeHostKey = async () => {
    const parsedPort = Number(port) || 22
    if (!host.trim()) {
      toast.error('Enter a hostname or IP address first')
      return
    }
    setProbing(true)
    setProbedKey(null)
    setKeyConfirmed(false)
    try {
      const res = await fetch(`${apiBase}/ssh-servers/probe-host-key`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ host: host.trim(), port: parsedPort }),
      })
      if (!res.ok) {
        throw new Error(await readProblemDetail(res))
      }
      const key = (await res.json()) as ProbedHostKey
      setProbedKey(key)
      toast.success('Fetched SSH host key fingerprint')
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to fetch SSH host key'
      )
    } finally {
      setProbing(false)
    }
  }

  const handleCreateServer = async () => {
    if (!probedKey || !keyConfirmed) {
      toast.error('Fetch and confirm the SSH host key fingerprint first')
      return
    }
    setSaving(true)
    try {
      const res = await fetch(`${apiBase}/ssh-servers`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          host: host.trim(),
          port: Number(port) || 22,
          username: username.trim(),
          auth_type: authType,
          credential,
          passphrase: passphrase || undefined,
          host_key_algorithm: probedKey.algorithm,
          host_key_fingerprint: probedKey.fingerprint,
          published_bind_ip: publishedBindIp.trim() || undefined,
          allow_public_port_bind: allowPublicPortBind,
          compose_root_dir: composeRootDir.trim() || undefined,
          tags: [],
        }),
      })
      if (!res.ok) {
        throw new Error(await readProblemDetail(res))
      }
      toast.success('SSH server added with pinned host key')
      setAddOpen(false)
      resetAddForm()
      await loadAll()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to add SSH server'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleInspect = async (server: SshServerView) => {
    setInspectingId(server.id)
    try {
      const res = await fetch(`${apiBase}/ssh-servers/${server.id}/inspect`, {
        method: 'POST',
        credentials: 'include',
      })
      if (!res.ok) {
        throw new Error(await readProblemDetail(res))
      }
      const updated = (await res.json()) as SshServerView
      setServers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      )
      setSelectedServer(updated)
      toast.success(`Inspected ${updated.name}`)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'SSH inspection failed'
      )
      await loadAll()
    } finally {
      setInspectingId(null)
    }
  }

  const handleDelete = async (server: SshServerView) => {
    try {
      const res = await fetch(`${apiBase}/ssh-servers/${server.id}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      if (!res.ok) {
        throw new Error(await readProblemDetail(res))
      }
      if (selectedServer?.id === server.id) {
        setSelectedServer(null)
      }
      toast.success(`Removed ${server.name}`)
      await loadAll()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to delete SSH server'
      )
    }
  }

  const handleApprovalDecision = async (
    approvalId: string,
    decision: 'approve' | 'reject'
  ) => {
    setProcessingApprovalId(approvalId)
    try {
      const res = await fetch(
        `${apiBase}/ssh-servers/approvals/${encodeURIComponent(approvalId)}/${decision}`,
        {
          method: 'POST',
          credentials: 'include',
        }
      )
      if (!res.ok) {
        throw new Error(await readProblemDetail(res))
      }
      toast.success(
        decision === 'approve'
          ? 'Approved and executed remote action'
          : 'Rejected remote action'
      )
      await loadAll()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : `Failed to ${decision} action`
      )
    } finally {
      setProcessingApprovalId(null)
    }
  }

  const pendingApprovals = useMemo(
    () => approvals.filter((a) => a.status === 'pending'),
    [approvals]
  )

  return (
    <PageContainer>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                SSH Servers
              </h1>
              <Badge
                variant="outline"
                className="border-primary/25 bg-[var(--brand-tint)] font-mono text-[11px] font-medium text-primary"
              >
                Agentless SSH
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Manage Linux hosts without installing an agent. Host keys are
              verified before credentials are sent, and high-risk remote Docker
              actions require interactive browser approval.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadAll()}
              disabled={loading}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add SSH server
            </Button>
          </div>
        </div>

        {error && (
          <Card className="border-destructive/50">
            <CardContent className="pt-6 text-sm text-destructive">
              {error}
            </CardContent>
          </Card>
        )}

        {pendingApprovals.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldAlert className="h-4 w-4 text-amber-500" />
                Pending Remote Action Approvals ({pendingApprovals.length})
              </CardTitle>
              <CardDescription>
                AI agents and API clients can propose remote Docker or Compose
                actions, but only an administrator in an interactive browser
                session can approve and run them.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {pendingApprovals.map((item) => {
                const isHighlighted = highlightedApprovalId === item.id
                return (
                  <div
                    key={item.id}
                    className={`rounded-md border p-4 space-y-2 ${
                      isHighlighted ? 'border-primary bg-muted/40' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{item.action_type}</Badge>
                        <span className="font-medium text-sm">
                          {item.server_name ?? `Server #${item.server_id}`}
                        </span>
                        <Badge variant="secondary">
                          via {item.requested_via}
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        Expires: {new Date(item.expires_at).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-muted-foreground break-all">
                      SHA-256: {item.payload_sha256}
                    </div>
                    {/* Plain-text JSON rendering only — never HTML-interpreted */}
                    <pre
                      tabIndex={0}
                      className="max-h-40 overflow-auto rounded bg-muted p-2 text-xs font-mono whitespace-pre-wrap break-words"
                    >
                      {JSON.stringify(item.summary, null, 2)}
                    </pre>
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        disabled={processingApprovalId === item.id}
                        onClick={() =>
                          void handleApprovalDecision(item.id, 'approve')
                        }
                      >
                        <CheckCircle2 className="mr-1.5 h-4 w-4" />
                        Approve and run
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={processingApprovalId === item.id}
                        onClick={() =>
                          void handleApprovalDecision(item.id, 'reject')
                        }
                      >
                        <XCircle className="mr-1.5 h-4 w-4" />
                        Reject action
                      </Button>
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        )}

        {!loading && servers.length === 0 ? (
          <Card className="relative overflow-hidden">
            <div className="wc-bg-grid" aria-hidden="true" />
            <CardContent className="relative z-10 flex flex-col items-center justify-center space-y-3.5 py-12 text-center">
              <div className="flex size-12 items-center justify-center rounded-xl border border-primary/20 bg-[var(--brand-tint)] text-primary">
                <Terminal className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-medium">No SSH servers yet</h2>
                <p className="max-w-md text-sm text-muted-foreground">
                  Connect any remote Linux host over SSH to inspect CPU, memory,
                  disk, and Docker containers with zero remote agents installed.
                </p>
              </div>
              <Button onClick={() => setAddOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add SSH server
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {servers.map((server) => (
              <Card
                key={server.id}
                className="wc-card-interactive hover:border-primary/40"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Server className="h-4 w-4 shrink-0 text-primary" />
                        <span className="truncate">{server.name}</span>
                      </CardTitle>
                      <CardDescription className="font-mono text-xs tabular-nums break-all">
                        {server.username}@{server.host}:{server.port}
                      </CardDescription>
                    </div>
                    <Badge variant={statusVariant(server.status)}>
                      {server.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {server.host_key_fingerprint ? (
                    <div className="flex items-center gap-2 rounded-md border border-border/70 bg-muted/50 px-2.5 py-1.5 font-mono text-xs text-muted-foreground break-all">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success-strong" />
                      <span>{server.host_key_fingerprint}</span>
                    </div>
                  ) : (
                    <div className="text-xs text-amber-700 dark:text-amber-400">
                      Host key unverified — probe and pin fingerprint before
                      inspecting.
                    </div>
                  )}

                  {(server.published_bind_ip ||
                    server.allow_public_port_bind ||
                    server.compose_root_dir) && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {server.published_bind_ip && (
                        <Badge variant="outline" className="font-mono text-[11px]">
                          bind: {server.published_bind_ip}
                        </Badge>
                      )}
                      {server.allow_public_port_bind && (
                        <Badge variant="secondary" className="text-[11px]">
                          public port bind enabled
                        </Badge>
                      )}
                      {server.compose_root_dir && (
                        <Badge variant="outline" className="font-mono text-[11px]">
                          compose: {server.compose_root_dir}
                        </Badge>
                      )}
                    </div>
                  )}

                  {server.inspection && (
                    <div className="grid grid-cols-2 gap-2 rounded-md bg-muted/50 p-3 text-xs">
                      <div>
                        <span className="text-muted-foreground">OS: </span>
                        <span>{server.inspection.os || 'Unknown'}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">CPU: </span>
                        <span>
                          {server.inspection.cpu_cores} cores (
                          {server.inspection.arch})
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Memory: </span>
                        <span>
                          {formatBytes(server.inspection.memory_used_bytes)} /{' '}
                          {formatBytes(server.inspection.memory_total_bytes)}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Disk: </span>
                        <span>
                          {formatBytes(server.inspection.disk_used_bytes)} /{' '}
                          {formatBytes(server.inspection.disk_total_bytes)}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-muted-foreground">Docker: </span>
                        <span>
                          {server.inspection.docker_version
                            ? `v${server.inspection.docker_version} (${server.inspection.containers.length} containers)`
                            : 'Not installed'}
                        </span>
                      </div>
                    </div>
                  )}

                  {server.last_error && (
                    <pre
                      tabIndex={0}
                      className="max-h-24 overflow-auto rounded bg-destructive/10 p-2 text-xs text-destructive whitespace-pre-wrap break-words"
                    >
                      {server.last_error}
                    </pre>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={
                          inspectingId === server.id ||
                          !server.host_key_fingerprint
                        }
                        onClick={() => void handleInspect(server)}
                      >
                        <RefreshCw
                          className={`mr-1.5 h-3.5 w-3.5 ${
                            inspectingId === server.id ? 'animate-spin' : ''
                          }`}
                        />
                        Inspect server
                      </Button>
                      {server.inspection && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelectedServer(server)}
                        >
                          View containers
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditServer(server)}
                      >
                        <Settings2 className="mr-1.5 h-3.5 w-3.5" />
                        Settings
                      </Button>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => void handleDelete(server)}
                    >
                      <Trash2 className="mr-1 h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Two-phase Add SSH Server Dialog */}
      <Dialog
        open={addOpen}
        onOpenChange={(open) => {
          setAddOpen(open)
          if (!open) resetAddForm()
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add SSH Server</DialogTitle>
            <DialogDescription>
              Step 1 fetches the remote SSH host key without sending any
              credentials. Verify the fingerprint before saving credentials in
              Step 2.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="ssh-host">Host or IP</Label>
                <Input
                  id="ssh-host"
                  placeholder="10.0.1.10"
                  value={host}
                  onChange={(e) => {
                    setHost(e.target.value)
                    setProbedKey(null)
                    setKeyConfirmed(false)
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ssh-port">Port</Label>
                <Input
                  id="ssh-port"
                  type="number"
                  min={1}
                  max={65535}
                  value={port}
                  onChange={(e) => {
                    setPort(e.target.value)
                    setProbedKey(null)
                    setKeyConfirmed(false)
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleProbeHostKey()}
                disabled={probing || !host.trim()}
              >
                <KeyRound className="mr-1.5 h-4 w-4" />
                {probing ? 'Fetching host key...' : 'Fetch host key'}
              </Button>
              {probedKey && (
                <Badge variant="secondary">{probedKey.algorithm}</Badge>
              )}
            </div>

            {probedKey && (
              <div className="rounded-md border bg-muted/40 p-3 space-y-2">
                <div className="text-xs font-medium">
                  Presented SSH Host Key Fingerprint
                </div>
                <div className="font-mono text-xs break-all">
                  {probedKey.fingerprint}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <Checkbox
                    id="ssh-host-key-confirm"
                    checked={keyConfirmed}
                    onCheckedChange={(checked) =>
                      setKeyConfirmed(checked === true)
                    }
                  />
                  <Label
                    htmlFor="ssh-host-key-confirm"
                    className="text-xs font-normal cursor-pointer"
                  >
                    I have verified this fingerprint matches the target server
                  </Label>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ssh-name">Display name</Label>
                <Input
                  id="ssh-name"
                  placeholder="edge-eu-01"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ssh-username">SSH username</Label>
                <Input
                  id="ssh-username"
                  placeholder="ops"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Authentication method</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={authType === 'private_key' ? 'default' : 'outline'}
                  onClick={() => setAuthType('private_key')}
                >
                  Private key
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={authType === 'password' ? 'default' : 'outline'}
                  onClick={() => setAuthType('password')}
                >
                  Password
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ssh-credential">
                {authType === 'private_key'
                  ? 'PEM / OpenSSH Private Key'
                  : 'SSH Password'}
              </Label>
              {authType === 'private_key' ? (
                <Textarea
                  id="ssh-credential"
                  rows={4}
                  placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                  value={credential}
                  onChange={(e) => setCredential(e.target.value)}
                />
              ) : (
                <Input
                  id="ssh-credential"
                  type="password"
                  value={credential}
                  onChange={(e) => setCredential(e.target.value)}
                />
              )}
            </div>

            {authType === 'private_key' && (
              <div className="space-y-1.5">
                <Label htmlFor="ssh-passphrase">
                  Key passphrase (optional)
                </Label>
                <Input
                  id="ssh-passphrase"
                  type="password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                />
              </div>
            )}

            <details className="rounded-md border p-3 text-xs space-y-3">
              <summary className="cursor-pointer font-medium text-foreground">
                Advanced Compose &amp; port binding (optional)
              </summary>
              <div className="space-y-3 pt-2">
                <div className="space-y-1">
                  <Label htmlFor="ssh-published-bind-ip" className="text-xs">
                    Private / VPN published bind IP
                  </Label>
                  <Input
                    id="ssh-published-bind-ip"
                    placeholder="10.0.1.10 or 100.64.0.12"
                    value={publishedBindIp}
                    onChange={(e) => setPublishedBindIp(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Optional RFC 1918 / Tailscale (100.64.0.0/10) / IPv6 ULA
                    interface used when publishing Compose ports and routing
                    proxy traffic. Defaults to the SSH host&apos;s private IP.
                  </p>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="ssh-compose-root-dir" className="text-xs">
                    Remote Compose root directory
                  </Label>
                  <Input
                    id="ssh-compose-root-dir"
                    placeholder="/opt/webcasa-managed/compose"
                    value={composeRootDir}
                    onChange={(e) => setComposeRootDir(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Leave empty to auto-select /opt/webcasa-managed/compose (for
                    root) or $HOME/.local/share/webcasa-managed/compose (for
                    non-root SSH users).
                  </p>
                </div>

                <div className="flex items-start gap-2">
                  <Checkbox
                    id="ssh-allow-public-port-bind"
                    checked={allowPublicPortBind}
                    onCheckedChange={(checked) =>
                      setAllowPublicPortBind(checked === true)
                    }
                  />
                  <Label
                    htmlFor="ssh-allow-public-port-bind"
                    className="text-[11px] font-normal leading-snug cursor-pointer"
                  >
                    Allow publishing Compose ports on a public-only SSH host
                    (opt-in). Only enable this if your host firewall restricts
                    ephemeral ports to the Web.Casa control plane.
                  </Label>
                </div>
              </div>
            </details>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                saving ||
                !probedKey ||
                !keyConfirmed ||
                !name.trim() ||
                !username.trim() ||
                !credential.trim()
              }
              onClick={() => void handleCreateServer()}
            >
              {saving ? 'Saving...' : 'Save SSH server'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Read-only Container Inspection Dialog (strict plain-text rendering) */}
      <Dialog
        open={selectedServer !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedServer(null)
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {selectedServer?.name} — Remote Containers
            </DialogTitle>
            <DialogDescription>
              Read-only snapshot from{' '}
              {selectedServer?.last_inspected_at
                ? new Date(selectedServer.last_inspected_at).toLocaleString()
                : 'latest inspection'}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-96 overflow-auto space-y-2">
            {selectedServer?.inspection?.containers.length ? (
              selectedServer.inspection.containers.map((c) => (
                <div
                  key={c.id}
                  className="rounded-md border p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-medium break-all">
                      {c.name}
                    </span>
                    <Badge
                      variant={c.state === 'running' ? 'default' : 'secondary'}
                    >
                      {c.state}
                    </Badge>
                  </div>
                  <div className="font-mono text-muted-foreground break-all">
                    {c.image}
                  </div>
                  <div className="text-muted-foreground">{c.status}</div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                No containers reported on this host.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit SSH Server Compose & Port Binding Settings Dialog */}
      <Dialog
        open={editingServer !== null}
        onOpenChange={(open) => {
          if (!open) setEditingServer(null)
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              SSH Server Settings — {editingServer?.name}
            </DialogTitle>
            <DialogDescription>
              Configure private/VPN port binding, remote Compose root directory,
              and public-host port opt-in without re-registering this server.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-ssh-name">Display name</Label>
              <Input
                id="edit-ssh-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-ssh-published-bind-ip">
                Private / VPN published bind IP (optional)
              </Label>
              <Input
                id="edit-ssh-published-bind-ip"
                placeholder="10.0.1.10 or 100.64.0.12 (leave empty for default)"
                value={editPublishedBindIp}
                onChange={(e) => setEditPublishedBindIp(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Leave blank to clear the override and automatically use the SSH
                host&apos;s resolved private IP. Running stacks continue serving
                on their bound IP until redeployed.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-ssh-compose-root-dir">
                Remote Compose root directory (optional)
              </Label>
              <Input
                id="edit-ssh-compose-root-dir"
                placeholder="/opt/webcasa-managed/compose (leave empty for default)"
                value={editComposeRootDir}
                onChange={(e) => setEditComposeRootDir(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Cannot be changed while active Compose placements still reside on
                this host.
              </p>
            </div>

            <div className="flex items-start gap-2 rounded-md border p-3">
              <Checkbox
                id="edit-ssh-allow-public-port-bind"
                checked={editAllowPublicPortBind}
                onCheckedChange={(checked) =>
                  setEditAllowPublicPortBind(checked === true)
                }
              />
              <Label
                htmlFor="edit-ssh-allow-public-port-bind"
                className="text-xs font-normal leading-snug cursor-pointer"
              >
                Allow publishing Compose ports on a public-only SSH host
                (opt-in). Only enable this if your host firewall restricts
                ephemeral ports to the Web.Casa control plane.
              </Label>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingServer(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={updatingServer || !editName.trim()}
              onClick={() => void handleUpdateServer()}
            >
              {updatingServer ? 'Saving...' : 'Save settings'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
