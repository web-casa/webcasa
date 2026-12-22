// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { PageContainer } from '@webcasa/ds'
import { SolarIcon } from '@/components/icons/SolarIcon'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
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
} from '@webcasa/ui'
import {
  CheckCircle2,
  Eye,
  KeyRound,
  Network,
  PlugZap,
  Plus,
  RefreshCw,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { SshApprovalResultDialog } from '@/components/servers/SshApprovalResultDialog'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useI18n } from '@/i18n'
import {
  formatSshApprovalSummary,
  isSshApprovalFailed,
} from '@/lib/ssh-approval-format'

export interface RemoteContainerSummary {
  id: string
  name: string
  image: string
  state: string
  status: string
}

export interface ListeningPortSummary {
  protocol: string
  address: string
  port: number
}

export type ListeningPortsStatus = 'ok' | 'truncated' | 'unavailable'

export interface SshConnectionTestOutcome {
  reachable: boolean
  host_key_matched: boolean
  auth_ok: boolean
  hostname: string | null
  os: string | null
  docker_version: string | null
  error_code:
    | 'host_key_mismatch'
    | 'auth_failed'
    | 'unreachable'
    | 'timeout'
    | 'policy_rejected'
    | 'invalid_input'
    | 'connection_error'
    | null
  error_summary: string | null
}

export interface SshServerDeletionPreview {
  server_id: number
  server_name: string
  active_container_count: number
  active_compose_placement_count: number
  bound_project_count: number
  bound_projects: Array<{ id: number; name: string; slug: string }>
  bound_environment_count: number
  bound_environments: Array<{
    project_id: number
    environment_id: number
    name: string
  }>
  pending_approval_count: number
  truncated: boolean
  can_delete: boolean
  blocking_reasons: string[]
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
  listening_tcp_ports?: ListeningPortSummary[]
  listening_ports_status?: ListeningPortsStatus
  ssh_kex_algorithm?: string | null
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

const APPROVALS_PAGE_SIZE = 20
export const UNKNOWN_STATUS_POLL_INTERVAL_MS = 5_000
export const UNKNOWN_STATUS_POLL_MAX_ATTEMPTS = 6

const APPROVAL_STATUS_FILTERS = [
  'all',
  'pending',
  'approved',
  'executed',
  'failed',
  'rejected',
  'expired',
] as const

type ApprovalStatusFilter = (typeof APPROVAL_STATUS_FILTERS)[number]

export function serverStatusBadgeVariant(
  status: string
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'online':
      return 'default'
    case 'offline':
    case 'auth_failed':
    case 'host_key_mismatch':
      return 'destructive'
    case 'unknown':
    case 'pending_verification':
    default:
      return 'secondary'
  }
}

export function translateServerStatus(
  status: string,
  t: (key: Parameters<ReturnType<typeof useI18n>['t']>[0]) => string
): string {
  switch (status) {
    case 'online':
      return t('ssh.status.online')
    case 'offline':
      return t('ssh.status.offline')
    case 'unknown':
      return t('ssh.status.unknown')
    case 'pending_verification':
      return t('ssh.status.pending_verification')
    case 'auth_failed':
      return t('ssh.status.auth_failed')
    case 'host_key_mismatch':
      return t('ssh.status.host_key_mismatch')
    default:
      return status
  }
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
    case 'failed':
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
  const { t, formatDate } = useI18n()
  const tRef = useRef(t)
  useEffect(() => {
    tRef.current = t
  }, [t])
  const [searchParams] = useSearchParams()
  const highlightedApprovalId = searchParams.get('approval')

  usePageTitle(t('ssh.title'))
  useEffect(() => {
    setBreadcrumbs([
      {
        label: t('sshOps.breadcrumbServer'),
        href: '/settings/nodes',
        kind: 'static',
      },
      { label: t('ssh.title'), href: '/servers/ssh', kind: 'static' },
    ])
  }, [setBreadcrumbs, t])

  const [servers, setServers] = useState<SshServerView[]>([])
  const [approvals, setApprovals] = useState<SshActionApprovalView[]>([])
  const [approvalsTotal, setApprovalsTotal] = useState(0)
  const [approvalsPage, setApprovalsPage] = useState(1)
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0)
  const [approvalsLoading, setApprovalsLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [inspectingId, setInspectingId] = useState<number | null>(null)
  const [deletingServer, setDeletingServer] = useState<SshServerView | null>(
    null
  )
  const [deletePreviewState, setDeletePreviewState] = useState<{
    serverId: number
    retryNonce: number
    preview: SshServerDeletionPreview | null
    error: string | null
  } | null>(null)
  const [deletePreviewRetryNonce, setDeletePreviewRetryNonce] = useState(0)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [selectedServer, setSelectedServer] = useState<SshServerView | null>(
    null
  )
  const [processingApprovalId, setProcessingApprovalId] = useState<
    string | null
  >(null)
  const [approvalStatusFilter, setApprovalStatusFilter] =
    useState<ApprovalStatusFilter>('all')
  const [resultApproval, setResultApproval] =
    useState<SshActionApprovalView | null>(null)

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
  const [probedTarget, setProbedTarget] = useState<{
    host: string
    port: number
  } | null>(null)
  const [keyConfirmed, setKeyConfirmed] = useState(false)
  const [testingConnection, setTestingConnection] = useState(false)
  const [connectionTestResult, setConnectionTestResult] =
    useState<SshConnectionTestOutcome | null>(null)
  const [connectionTestError, setConnectionTestError] = useState<string | null>(
    null
  )
  const [saving, setSaving] = useState(false)
  const probeSeqRef = useRef(0)
  const probeAbortRef = useRef<AbortController | null>(null)
  const testSeqRef = useRef(0)
  const testAbortRef = useRef<AbortController | null>(null)
  const approvalsSeqRef = useRef(0)
  const unknownPollAttemptsRef = useRef(0)
  const unknownPollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [unknownPollEpoch, setUnknownPollEpoch] = useState(0)

  const invalidateConnectionTest = useCallback(() => {
    testSeqRef.current += 1
    testAbortRef.current?.abort()
    testAbortRef.current = null
    setTestingConnection(false)
    setConnectionTestResult(null)
    setConnectionTestError(null)
  }, [])

  const invalidatePendingProbe = useCallback(() => {
    probeSeqRef.current += 1
    probeAbortRef.current?.abort()
    probeAbortRef.current = null
    setProbing(false)
    setProbedKey(null)
    setProbedTarget(null)
    setKeyConfirmed(false)
    invalidateConnectionTest()
  }, [invalidateConnectionTest])

  useEffect(() => {
    return () => {
      probeAbortRef.current?.abort()
      testAbortRef.current?.abort()
      if (unknownPollTimerRef.current !== null) {
        clearTimeout(unknownPollTimerRef.current)
        unknownPollTimerRef.current = null
      }
    }
  }, [])

  // Fetch point-in-time deletion impact preview whenever the delete dialog opens.
  useEffect(() => {
    if (!deletingServer) {
      return
    }
    const serverId = deletingServer.id
    const retryNonce = deletePreviewRetryNonce
    const controller = new AbortController()
    void (async () => {
      try {
        const res = await fetch(
          `${apiBase}/ssh-servers/${serverId}/deletion-preview`,
          {
            credentials: 'include',
            signal: controller.signal,
          }
        )
        if (!res.ok) {
          throw new Error(await readProblemDetail(res))
        }
        const preview = (await res.json()) as SshServerDeletionPreview
        if (!controller.signal.aborted) {
          setDeletePreviewState({
            serverId,
            retryNonce,
            preview,
            error: null,
          })
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        if (!controller.signal.aborted) {
          setDeletePreviewState({
            serverId,
            retryNonce,
            preview: null,
            error:
              err instanceof Error ? err.message : t('ssh.deletePreviewError'),
          })
        }
      }
    })()
    return () => {
      controller.abort()
    }
  }, [apiBase, deletingServer, deletePreviewRetryNonce, t])

  const deletePreviewMatchesCurrent =
    deletingServer !== null &&
    deletePreviewState !== null &&
    deletePreviewState.serverId === deletingServer.id &&
    deletePreviewState.retryNonce === deletePreviewRetryNonce
  const deletePreview = deletePreviewMatchesCurrent
    ? deletePreviewState.preview
    : null
  const deletePreviewError = deletePreviewMatchesCurrent
    ? deletePreviewState.error
    : null
  const deletePreviewLoading =
    deletingServer !== null && !deletePreviewMatchesCurrent

  const deleteConfirmReady =
    deletingServer !== null &&
    deletingId === null &&
    !deletePreviewLoading &&
    !deletePreviewError &&
    deletePreview !== null &&
    deletePreview.server_id === deletingServer.id &&
    deletePreview.can_delete === true

  const probedTargetMatches =
    probedKey !== null &&
    probedTarget !== null &&
    probedTarget.host === host.trim() &&
    probedTarget.port === (Number(port) || 22)

  // Edit registered SSH server modal state
  const [editingServer, setEditingServer] = useState<SshServerView | null>(null)
  const [editName, setEditName] = useState('')
  const [editHost, setEditHost] = useState('')
  const [editPort, setEditPort] = useState('22')
  const [editUsername, setEditUsername] = useState('')
  const [editAuthType, setEditAuthType] = useState<'private_key' | 'password'>(
    'private_key'
  )
  const [editCredential, setEditCredential] = useState('')
  const [editPassphrase, setEditPassphrase] = useState('')
  const [editClearPassphrase, setEditClearPassphrase] = useState(false)
  const [editProbing, setEditProbing] = useState(false)
  const [editProbedKey, setEditProbedKey] = useState<ProbedHostKey | null>(null)
  const [editProbedTarget, setEditProbedTarget] = useState<{
    host: string
    port: number
  } | null>(null)
  const [editKeyConfirmed, setEditKeyConfirmed] = useState(false)
  const [editPublishedBindIp, setEditPublishedBindIp] = useState('')
  const [editAllowPublicPortBind, setEditAllowPublicPortBind] = useState(false)
  const [editComposeRootDir, setEditComposeRootDir] = useState('')
  const [updatingServer, setUpdatingServer] = useState(false)
  const editProbeSeqRef = useRef(0)
  const editProbeAbortRef = useRef<AbortController | null>(null)

  const invalidateEditProbe = useCallback(() => {
    editProbeSeqRef.current += 1
    editProbeAbortRef.current?.abort()
    editProbeAbortRef.current = null
    setEditProbing(false)
    setEditProbedKey(null)
    setEditProbedTarget(null)
    setEditKeyConfirmed(false)
  }, [])

  useEffect(() => {
    return () => {
      editProbeAbortRef.current?.abort()
    }
  }, [])

  const editParsedPort = Number(editPort)
  const editPortValid =
    Number.isInteger(editParsedPort) &&
    editParsedPort >= 1 &&
    editParsedPort <= 65535
  const editEndpointChanged =
    editingServer !== null &&
    (editHost.trim() !== editingServer.host ||
      editParsedPort !== editingServer.port)
  const editProbedTargetMatches =
    editProbedKey !== null &&
    editProbedTarget !== null &&
    editProbedTarget.host === editHost.trim() &&
    editProbedTarget.port === editParsedPort
  const editFingerprintPendingClear =
    editEndpointChanged && !(editProbedTargetMatches && editKeyConfirmed)
  const editAuthTypeChanged =
    editingServer !== null && editAuthType !== editingServer.auth_type
  const editAuthTypeChangedMissingCredential =
    editAuthTypeChanged && editCredential.trim().length === 0

  const openEditServer = (server: SshServerView) => {
    invalidateEditProbe()
    setEditingServer(server)
    setEditName(server.name)
    setEditHost(server.host)
    setEditPort(String(server.port))
    setEditUsername(server.username)
    setEditAuthType(server.auth_type)
    setEditCredential('')
    setEditPassphrase('')
    setEditClearPassphrase(false)
    setEditPublishedBindIp(server.published_bind_ip ?? '')
    setEditAllowPublicPortBind(server.allow_public_port_bind === true)
    setEditComposeRootDir(server.compose_root_dir ?? '')
  }

  const closeEditServer = () => {
    invalidateEditProbe()
    setEditCredential('')
    setEditPassphrase('')
    setEditClearPassphrase(false)
    setEditingServer(null)
  }

  const handleEditProbeHostKey = async () => {
    const targetHost = editHost.trim()
    if (!targetHost) {
      toast.error(t('ssh.edit.probeHostRequired'))
      return
    }
    if (!editPortValid) {
      toast.error(t('ssh.edit.invalidPort'))
      return
    }
    invalidateEditProbe()
    const seq = editProbeSeqRef.current
    const controller = new AbortController()
    editProbeAbortRef.current = controller
    setEditProbing(true)
    try {
      const res = await fetch(`${apiBase}/ssh-servers/probe-host-key`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ host: targetHost, port: editParsedPort }),
      })
      if (!res.ok) {
        throw new Error(await readProblemDetail(res))
      }
      const key = (await res.json()) as ProbedHostKey
      if (editProbeSeqRef.current !== seq) return
      setEditProbedKey(key)
      setEditProbedTarget({ host: targetHost, port: editParsedPort })
      toast.success(t('ssh.edit.probeSuccessToast'))
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      if (editProbeSeqRef.current !== seq) return
      toast.error(
        err instanceof Error ? err.message : t('ssh.edit.probeError')
      )
    } finally {
      if (editProbeSeqRef.current === seq) {
        editProbeAbortRef.current = null
        setEditProbing(false)
      }
    }
  }

  const handleUpdateServer = async () => {
    if (!editingServer) return
    if (!editPortValid) {
      toast.error(t('ssh.edit.invalidPort'))
      return
    }
    if (editAuthTypeChangedMissingCredential) {
      toast.error(t('ssh.edit.authTypeChangedCredentialRequired'))
      return
    }
    setUpdatingServer(true)
    try {
      const trimmedName = editName.trim()
      const trimmedHost = editHost.trim()
      const trimmedUsername = editUsername.trim()
      const payload: Record<string, unknown> = {
        name: trimmedName || undefined,
        published_bind_ip: editPublishedBindIp.trim() || null,
        allow_public_port_bind: editAllowPublicPortBind,
        compose_root_dir: editComposeRootDir.trim() || null,
      }
      if (trimmedHost && trimmedHost !== editingServer.host) {
        payload.host = trimmedHost
      }
      if (editParsedPort !== editingServer.port) {
        payload.port = editParsedPort
      }
      if (trimmedUsername && trimmedUsername !== editingServer.username) {
        payload.username = trimmedUsername
      }
      if (editAuthType !== editingServer.auth_type) {
        payload.auth_type = editAuthType
      }
      if (editCredential.trim().length > 0) {
        payload.credential = editCredential
      }
      if (editAuthType === 'private_key') {
        if (editClearPassphrase) {
          payload.passphrase = null
        } else if (editPassphrase.length > 0) {
          payload.passphrase = editPassphrase
        }
      }
      if (editProbedKey && editProbedTargetMatches && editKeyConfirmed) {
        payload.host_key_algorithm = editProbedKey.algorithm
        payload.host_key_fingerprint = editProbedKey.fingerprint
      }

      const res = await fetch(`${apiBase}/ssh-servers/${editingServer.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        throw new Error(await readProblemDetail(res))
      }
      const updated = (await res.json().catch(() => null)) as
        | Partial<SshServerView>
        | null
      toast.success(
        t('ssh.edit.updatedToast', {
          name: trimmedName || editingServer.name,
        })
      )
      closeEditServer()
      if (updated?.status === 'unknown') {
        unknownPollAttemptsRef.current = 0
        setUnknownPollEpoch((prev) => prev + 1)
      }
      await loadAll()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t('ssh.edit.updateError')
      )
    } finally {
      setUpdatingServer(false)
    }
  }

  const loadServers = useCallback(
    async (options?: {
      markLoading?: boolean
      signal?: AbortSignal
    }): Promise<boolean | undefined> => {
      if (options?.markLoading !== false) {
        setLoading(true)
        setError(null)
      }
      try {
        const serversRes = await fetch(`${apiBase}/ssh-servers?page=1&page_size=100`, {
          credentials: 'include',
          signal: options?.signal,
        })
        if (!serversRes.ok) {
          throw new Error(await readProblemDetail(serversRes))
        }
        const serversData = (await serversRes.json()) as {
          items: SshServerView[]
        }
        if (options?.signal?.aborted) return false
        const items = serversData.items ?? []
        setError(null)
        setServers(items)
        return items.some((server) => server.status === 'unknown')
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return false
        if (options?.signal?.aborted) return false
        setError(
          err instanceof Error ? err.message : tRef.current('sshOps.loadError')
        )
        return undefined
      } finally {
        if (!options?.signal?.aborted) {
          setLoading(false)
        }
      }
    },
    [apiBase]
  )

  const loadApprovals = useCallback(
    async (
      filter: ApprovalStatusFilter,
      page: number,
      options?: { markLoading?: boolean }
    ) => {
      const seq = approvalsSeqRef.current + 1
      approvalsSeqRef.current = seq
      if (options?.markLoading !== false) {
        setApprovalsLoading(true)
      }
      try {
        const statusParam =
          filter === 'all' ? '' : `status=${encodeURIComponent(filter)}&`
        const listPromise = fetch(
          `${apiBase}/ssh-servers/approvals?${statusParam}page=${page}&page_size=${APPROVALS_PAGE_SIZE}`,
          { credentials: 'include' }
        )
        const pendingPromise =
          filter === 'pending'
            ? null
            : fetch(
                `${apiBase}/ssh-servers/approvals?status=pending&page=1&page_size=1`,
                { credentials: 'include' }
              )

        const [approvalsRes, pendingRes] = await Promise.all([
          listPromise,
          pendingPromise,
        ])
        if (approvalsSeqRef.current !== seq) return

        if (approvalsRes.ok) {
          const approvalsData = (await approvalsRes.json()) as {
            items?: SshActionApprovalView[]
            total?: number
          }
          if (approvalsSeqRef.current !== seq) return
          const items = approvalsData.items ?? []
          const total =
            typeof approvalsData.total === 'number'
              ? approvalsData.total
              : items.length
          setApprovals(items)
          setApprovalsTotal(total)
          if (filter === 'pending') {
            setPendingApprovalCount(total)
          }
          if (items.length === 0 && total > 0 && page > 1) {
            setApprovalsPage(Math.max(1, Math.ceil(total / APPROVALS_PAGE_SIZE)))
          }
        }

        if (pendingRes?.ok) {
          const pendingData = (await pendingRes.json()) as {
            items?: SshActionApprovalView[]
            total?: number
          }
          if (approvalsSeqRef.current !== seq) return
          const pendingTotal =
            typeof pendingData.total === 'number'
              ? pendingData.total
              : (pendingData.items?.length ?? 0)
          setPendingApprovalCount(pendingTotal)
        }
      } finally {
        if (approvalsSeqRef.current === seq) {
          setApprovalsLoading(false)
        }
      }
    },
    [apiBase]
  )

  const loadAll = useCallback(async () => {
    await Promise.all([
      loadServers(),
      loadApprovals(approvalStatusFilter, approvalsPage),
    ])
  }, [loadServers, loadApprovals, approvalStatusFilter, approvalsPage])

  const hasUnknownServer = servers.some((server) => server.status === 'unknown')

  useEffect(() => {
    if (!hasUnknownServer) {
      unknownPollAttemptsRef.current = 0
      if (unknownPollTimerRef.current !== null) {
        clearTimeout(unknownPollTimerRef.current)
        unknownPollTimerRef.current = null
      }
      return
    }

    let cancelled = false
    const scheduleNext = () => {
      if (cancelled) return
      if (unknownPollAttemptsRef.current >= UNKNOWN_STATUS_POLL_MAX_ATTEMPTS) {
        return
      }
      unknownPollTimerRef.current = setTimeout(() => {
        unknownPollTimerRef.current = null
        if (cancelled) return
        unknownPollAttemptsRef.current += 1
        void loadServers({ markLoading: false }).then((stillUnknown) => {
          if (!cancelled && stillUnknown !== false) {
            scheduleNext()
          }
        })
      }, UNKNOWN_STATUS_POLL_INTERVAL_MS)
    }

    scheduleNext()
    return () => {
      cancelled = true
      if (unknownPollTimerRef.current !== null) {
        clearTimeout(unknownPollTimerRef.current)
        unknownPollTimerRef.current = null
      }
    }
  }, [hasUnknownServer, unknownPollEpoch, loadServers])

  useEffect(() => {
    const controller = new AbortController()
    void (async () => {
      try {
        const serversRes = await fetch(
          `${apiBase}/ssh-servers?page=1&page_size=100`,
          {
            credentials: 'include',
            signal: controller.signal,
          }
        )
        if (!serversRes.ok) {
          throw new Error(await readProblemDetail(serversRes))
        }
        const serversData = (await serversRes.json()) as {
          items: SshServerView[]
        }
        if (controller.signal.aborted) return
        setError(null)
        setServers(serversData.items ?? [])
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        if (controller.signal.aborted) return
        setError(
          err instanceof Error ? err.message : tRef.current('sshOps.loadError')
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    })()
    return () => {
      controller.abort()
    }
  }, [apiBase])

  useEffect(() => {
    const seq = approvalsSeqRef.current + 1
    approvalsSeqRef.current = seq
    const controller = new AbortController()
    void (async () => {
      try {
        const statusParam =
          approvalStatusFilter === 'all'
            ? ''
            : `status=${encodeURIComponent(approvalStatusFilter)}&`
        const listPromise = fetch(
          `${apiBase}/ssh-servers/approvals?${statusParam}page=${approvalsPage}&page_size=${APPROVALS_PAGE_SIZE}`,
          { credentials: 'include', signal: controller.signal }
        )
        const pendingPromise =
          approvalStatusFilter === 'pending'
            ? null
            : fetch(
                `${apiBase}/ssh-servers/approvals?status=pending&page=1&page_size=1`,
                { credentials: 'include', signal: controller.signal }
              )

        const [approvalsRes, pendingRes] = await Promise.all([
          listPromise,
          pendingPromise,
        ])
        if (approvalsSeqRef.current !== seq || controller.signal.aborted) return

        if (approvalsRes.ok) {
          const approvalsData = (await approvalsRes.json()) as {
            items?: SshActionApprovalView[]
            total?: number
          }
          if (approvalsSeqRef.current !== seq || controller.signal.aborted) {
            return
          }
          const items = approvalsData.items ?? []
          const total =
            typeof approvalsData.total === 'number'
              ? approvalsData.total
              : items.length
          setApprovals(items)
          setApprovalsTotal(total)
          if (approvalStatusFilter === 'pending') {
            setPendingApprovalCount(total)
          }
          if (items.length === 0 && total > 0 && approvalsPage > 1) {
            setApprovalsPage(
              Math.max(1, Math.ceil(total / APPROVALS_PAGE_SIZE))
            )
          }
        }

        if (pendingRes?.ok) {
          const pendingData = (await pendingRes.json()) as {
            items?: SshActionApprovalView[]
            total?: number
          }
          if (approvalsSeqRef.current !== seq || controller.signal.aborted) {
            return
          }
          const pendingTotal =
            typeof pendingData.total === 'number'
              ? pendingData.total
              : (pendingData.items?.length ?? 0)
          setPendingApprovalCount(pendingTotal)
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
      } finally {
        if (approvalsSeqRef.current === seq && !controller.signal.aborted) {
          setApprovalsLoading(false)
        }
      }
    })()
    return () => {
      controller.abort()
    }
  }, [apiBase, approvalStatusFilter, approvalsPage])

  const resetAddForm = () => {
    invalidatePendingProbe()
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
  }

  const handleProbeHostKey = async () => {
    const targetHost = host.trim()
    const targetPort = Number(port) || 22
    if (!targetHost) {
      toast.error(t('sshOps.probeHostRequired'))
      return
    }
    invalidatePendingProbe()
    const seq = probeSeqRef.current
    const controller = new AbortController()
    probeAbortRef.current = controller
    setProbing(true)
    try {
      const res = await fetch(`${apiBase}/ssh-servers/probe-host-key`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ host: targetHost, port: targetPort }),
      })
      if (!res.ok) {
        throw new Error(await readProblemDetail(res))
      }
      const key = (await res.json()) as ProbedHostKey
      if (probeSeqRef.current !== seq) return
      setProbedKey(key)
      setProbedTarget({ host: targetHost, port: targetPort })
      toast.success(t('sshOps.probeSuccessToast'))
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      if (probeSeqRef.current !== seq) return
      toast.error(err instanceof Error ? err.message : t('sshOps.probeError'))
    } finally {
      if (probeSeqRef.current === seq) {
        probeAbortRef.current = null
        setProbing(false)
      }
    }
  }

  const handleTestConnection = async () => {
    if (!probedKey || !keyConfirmed || !probedTargetMatches || !probedTarget) {
      toast.error(t('ssh.testRequiresHostKey'))
      return
    }
    if (!username.trim() || !credential.trim()) {
      return
    }
    invalidateConnectionTest()
    const seq = testSeqRef.current
    const controller = new AbortController()
    testAbortRef.current = controller
    setTestingConnection(true)
    try {
      const res = await fetch(`${apiBase}/ssh-servers/test-connection`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          host: probedTarget.host,
          port: probedTarget.port,
          username: username.trim(),
          auth_type: authType,
          credential,
          passphrase:
            authType === 'private_key' && passphrase ? passphrase : undefined,
          expected_host_key_fingerprint: probedKey.fingerprint,
        }),
      })
      if (!res.ok) {
        throw new Error(await readProblemDetail(res))
      }
      const outcome = (await res.json()) as SshConnectionTestOutcome
      if (testSeqRef.current !== seq) return
      setConnectionTestResult(outcome)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      if (testSeqRef.current !== seq) return
      setConnectionTestError(
        err instanceof Error ? err.message : t('ssh.testFailedTitle')
      )
    } finally {
      if (testSeqRef.current === seq) {
        testAbortRef.current = null
        setTestingConnection(false)
      }
    }
  }

  const handleCreateServer = async () => {
    if (!probedKey || !keyConfirmed) {
      toast.error(t('sshOps.createHostKeyRequired'))
      return
    }
    if (!probedTargetMatches || !probedTarget) {
      toast.error(t('ssh.hostChangedReprobe'))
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
          host: probedTarget.host,
          port: probedTarget.port,
          username: username.trim(),
          auth_type: authType,
          credential,
          passphrase:
            authType === 'private_key' ? passphrase || undefined : undefined,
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
      const created = (await res.json().catch(() => null)) as
        | Partial<SshServerView>
        | null
      toast.success(t('sshOps.createSuccessToast'))
      setAddOpen(false)
      resetAddForm()
      if (created?.status === 'unknown') {
        unknownPollAttemptsRef.current = 0
        setUnknownPollEpoch((prev) => prev + 1)
      }
      try {
        await loadAll()
      } catch (refreshErr) {
        console.warn('SSH server list refresh failed after create:', refreshErr)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('sshOps.createError'))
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
      toast.success(t('sshOps.inspectSuccessToast', { name: updated.name }))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('sshOps.inspectError'))
      await loadAll()
    } finally {
      setInspectingId(null)
    }
  }

  const handleDelete = async (server: SshServerView) => {
    if (deletingId === server.id) return
    setDeletingId(server.id)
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
      setDeletingServer(null)
      setDeletePreviewState(null)
      toast.success(t('sshOps.deleteSuccessToast', { name: server.name }))
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('sshOps.deleteError'))
    } finally {
      setDeletingId(null)
    }
  }

  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()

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
        let problemBody: Record<string, unknown> | null = null
        try {
          const parsed: unknown = await res.json()
          if (parsed && typeof parsed === 'object') {
            problemBody = parsed as Record<string, unknown>
          }
        } catch {
          // fallback below
        }
        if (problemBody) {
          const detail =
            (typeof problemBody.detail === 'string' && problemBody.detail) ||
            (typeof problemBody.title === 'string' && problemBody.title) ||
            `HTTP ${res.status}`
          throw Object.assign(new Error(detail), problemBody, {
            status: res.status,
          })
        }
        throw new Error(`HTTP ${res.status}`)
      }
      const payload = (await res
        .json()
        .catch(() => null)) as SshActionApprovalView | null
      if (decision === 'approve') {
        if (payload && isSshApprovalFailed(payload)) {
          const reason =
            payload.error_message?.trim() ||
            payload.result?.stderr?.trim() ||
            t('ssh.approval.defaultFailureReason')
          const exitCode = payload.result?.exit_code
          toast.error(
            typeof exitCode === 'number'
              ? t('ssh.approval.toastFailedWithCode', {
                  code: String(exitCode),
                  reason,
                })
              : t('ssh.approval.toastFailed', { reason })
          )
        } else {
          toast.success(t('ssh.approval.toastExecuted'))
        }
        if (payload) {
          setResultApproval(payload)
        }
      } else {
        toast.success(t('ssh.approval.toastRejected'))
      }
      await loadAll()
    } catch (err) {
      if (
        handleSensitiveActionError(err, () => {
          void handleApprovalDecision(approvalId, decision)
        })
      ) {
        return
      }
      toast.error(
        err instanceof Error
          ? err.message
          : decision === 'approve'
            ? t('sshOps.approvalApproveError')
            : t('sshOps.approvalRejectError')
      )
    } finally {
      setProcessingApprovalId(null)
    }
  }

  const totalApprovalPages = useMemo(
    () => Math.max(1, Math.ceil(approvalsTotal / APPROVALS_PAGE_SIZE)),
    [approvalsTotal]
  )

  const showApprovalsCard =
    approvals.length > 0 ||
    approvalsTotal > 0 ||
    pendingApprovalCount > 0 ||
    approvalStatusFilter !== 'all'

  const translateApprovalStatus = (status: string) => {
    switch (status) {
      case 'pending':
        return t('ssh.approval.status.pending')
      case 'approved':
        return t('ssh.approval.status.approved')
      case 'executed':
        return t('ssh.approval.status.executed')
      case 'failed':
        return t('ssh.approval.status.failed')
      case 'rejected':
        return t('ssh.approval.status.rejected')
      case 'expired':
        return t('ssh.approval.status.expired')
      default:
        return status
    }
  }

  const translateApprovalFilter = (filter: ApprovalStatusFilter) => {
    switch (filter) {
      case 'all':
        return t('ssh.approval.filter.all')
      case 'pending':
        return t('ssh.approval.filter.pending')
      case 'approved':
        return t('ssh.approval.filter.approved')
      case 'executed':
        return t('ssh.approval.filter.executed')
      case 'failed':
        return t('ssh.approval.filter.failed')
      case 'rejected':
        return t('ssh.approval.filter.rejected')
      case 'expired':
        return t('ssh.approval.filter.expired')
    }
  }

  return (
    <PageContainer>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                {t('ssh.title')}
              </h1>
              <Badge
                variant="outline"
                className="border-primary/25 bg-[var(--brand-tint)] font-mono text-[11px] font-medium text-primary"
              >
                {t('ssh.badgeAgentless')}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">{t('ssh.subtitle')}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadAll()}
              disabled={loading}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              {t('common.refresh')}
            </Button>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('ssh.addServer')}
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

        {showApprovalsCard && (
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  <ShieldAlert className="h-4 w-4 text-amber-500" />
                  {t('ssh.approvalsTitle', { count: approvalsTotal })}
                  {pendingApprovalCount > 0 && (
                    <Badge variant="default">
                      {t('ssh.approvalsPendingBadge', {
                        count: pendingApprovalCount,
                      })}
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription>
                  {t('ssh.pendingApprovalsDesc')}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {APPROVAL_STATUS_FILTERS.map((filter) => (
                  <Button
                    key={filter}
                    type="button"
                    size="sm"
                    variant={
                      approvalStatusFilter === filter ? 'default' : 'outline'
                    }
                    onClick={() => {
                      setApprovalsLoading(true)
                      setApprovalStatusFilter(filter)
                      setApprovalsPage(1)
                    }}
                  >
                    {translateApprovalFilter(filter)}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {approvals.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  {t('ssh.approvalsEmptyFilter')}
                </p>
              ) : (
                approvals.map((item) => {
                  const isHighlighted = highlightedApprovalId === item.id
                  const failed = isSshApprovalFailed(item)
                  const executedOk = !failed && item.status === 'executed'
                  const hasResult =
                    item.result != null ||
                    Boolean(item.error_message) ||
                    item.status === 'executed' ||
                    item.status === 'failed'
                  return (
                    <div
                      key={item.id}
                      className={`rounded-md border p-4 space-y-2 ${
                        isHighlighted ? 'border-primary bg-muted/40' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={
                              failed
                                ? 'destructive'
                                : executedOk
                                  ? 'default'
                                  : statusVariant(item.status)
                            }
                            className={
                              executedOk
                                ? 'bg-emerald-600 text-white hover:bg-emerald-600'
                                : undefined
                            }
                          >
                            {translateApprovalStatus(
                              failed ? 'failed' : item.status
                            )}
                          </Badge>
                          <Badge variant="outline">{item.action_type}</Badge>
                          <span className="font-medium text-sm">
                            {item.server_name ??
                              t('ssh.approval.serverFallback', {
                                id: item.server_id,
                              })}
                          </span>
                          <Badge variant="secondary">
                            {t('sshOps.requestedVia', {
                              source: item.requested_via,
                            })}
                          </Badge>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {t('ssh.expiresAt', {
                            time: formatDate(item.expires_at, 'dateTime') || '—',
                          })}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-foreground">
                        {formatSshApprovalSummary(item, t)}
                      </p>
                      <div className="text-xs font-mono text-muted-foreground break-all">
                        SHA-256: {item.payload_sha256}
                      </div>
                      {item.error_message && (
                        <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-1.5 text-xs text-destructive whitespace-pre-wrap break-words">
                          {item.error_message}
                        </div>
                      )}
                      {/* Plain-text JSON rendering only — never HTML-interpreted */}
                      <details className="text-xs">
                        <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
                          {t('ssh.approval.rawPayloadToggle')}
                        </summary>
                        <pre
                          tabIndex={0}
                          className="mt-1.5 max-h-40 overflow-auto rounded bg-muted p-2 text-xs font-mono whitespace-pre-wrap break-words"
                        >
                          {JSON.stringify(item.summary, null, 2)}
                        </pre>
                      </details>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {item.status === 'pending' && (
                          <>
                            <Button
                              size="sm"
                              disabled={processingApprovalId === item.id}
                              onClick={() =>
                                void handleApprovalDecision(item.id, 'approve')
                              }
                            >
                              <CheckCircle2 className="mr-1.5 h-4 w-4" />
                              {t('ssh.approveAndRun')}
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
                              {t('ssh.rejectAction')}
                            </Button>
                          </>
                        )}
                        {hasResult && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setResultApproval(item)}
                          >
                            <Eye className="mr-1.5 h-4 w-4" />
                            {t('ssh.approval.viewResult')}
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
              {approvalsTotal > APPROVALS_PAGE_SIZE && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {t('ssh.approvalsPageIndicator', {
                      page: String(approvalsPage),
                      total: String(totalApprovalPages),
                    })}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={approvalsPage <= 1 || approvalsLoading}
                      onClick={() => {
                        setApprovalsLoading(true)
                        setApprovalsPage((prev) => Math.max(1, prev - 1))
                      }}
                    >
                      {t('ssh.approvalsPrevPage')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        approvalsPage >= totalApprovalPages || approvalsLoading
                      }
                      onClick={() => {
                        setApprovalsLoading(true)
                        setApprovalsPage((prev) =>
                          Math.min(totalApprovalPages, prev + 1)
                        )
                      }}
                    >
                      {t('ssh.approvalsNextPage')}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {loading && servers.length === 0 ? (
          <div
            role="status"
            aria-label={t('common.loading')}
            className="grid gap-4 md:grid-cols-2"
          >
            <Skeleton className="h-48 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
        ) : !loading && !error && servers.length === 0 ? (
          <Card className="relative overflow-hidden">
            <div className="wc-bg-grid" aria-hidden="true" />
            <CardContent className="relative z-10 flex flex-col items-center justify-center space-y-3.5 py-12 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl border border-ring/20 bg-[var(--brand-tint)] text-[var(--status-info-fg)]">
                <SolarIcon name="terminal" size={24} />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-medium">{t('ssh.emptyTitle')}</h2>
                <p className="max-w-md text-sm text-muted-foreground">
                  {t('ssh.emptyDescription')}
                </p>
              </div>
              <Button onClick={() => setAddOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                {t('ssh.addServer')}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {servers.map((server) => (
              <Card
                key={server.id}
                className="wc-card-interactive rounded-[14px] shadow-2xs hover:border-ring/35 hover:shadow-sm"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <SolarIcon
                          name="servers"
                          size={18}
                          className="text-[var(--status-info-fg)]"
                        />
                        <span className="truncate">{server.name}</span>
                      </CardTitle>
                      <CardDescription className="font-mono text-xs tabular-nums break-all">
                        {server.username}@{server.host}:{server.port}
                      </CardDescription>
                    </div>
                    <Badge variant={serverStatusBadgeVariant(server.status)}>
                      {translateServerStatus(server.status, t)}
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
                      {t('ssh.hostKeyUnverified')}
                    </div>
                  )}

                  {(server.published_bind_ip ||
                    server.allow_public_port_bind ||
                    server.compose_root_dir) && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {server.published_bind_ip && (
                        <Badge
                          variant="outline"
                          className="font-mono text-[11px]"
                        >
                          {t('sshOps.badgeBind', {
                            ip: server.published_bind_ip,
                          })}
                        </Badge>
                      )}
                      {server.allow_public_port_bind && (
                        <Badge variant="secondary" className="text-[11px]">
                          {t('sshOps.badgePublicPortBind')}
                        </Badge>
                      )}
                      {server.compose_root_dir && (
                        <Badge
                          variant="outline"
                          className="font-mono text-[11px]"
                        >
                          {t('sshOps.badgeCompose', {
                            dir: server.compose_root_dir,
                          })}
                        </Badge>
                      )}
                    </div>
                  )}

                  {server.inspection && (
                    <div className="grid grid-cols-2 gap-2 rounded-md bg-muted/50 p-3 text-xs">
                      <div>
                        <span className="text-muted-foreground">
                          {t('sshOps.inspect.osLabel')}
                        </span>
                        <span>
                          {server.inspection.os || t('common.unknown')}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">
                          {t('sshOps.inspect.cpuLabel')}
                        </span>
                        <span>
                          {t('sshOps.inspect.cpuValue', {
                            cores: server.inspection.cpu_cores,
                            arch: server.inspection.arch,
                          })}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">
                          {t('sshOps.inspect.memoryLabel')}
                        </span>
                        <span>
                          {formatBytes(server.inspection.memory_used_bytes)} /{' '}
                          {formatBytes(server.inspection.memory_total_bytes)}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">
                          {t('sshOps.inspect.diskLabel')}
                        </span>
                        <span>
                          {formatBytes(server.inspection.disk_used_bytes)} /{' '}
                          {formatBytes(server.inspection.disk_total_bytes)}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-muted-foreground">
                          {t('sshOps.inspect.dockerLabel')}
                        </span>
                        <span>
                          {server.inspection.docker_version
                            ? t('sshOps.inspect.dockerValue', {
                                version: server.inspection.docker_version,
                                count: server.inspection.containers.length,
                              })
                            : t('sshOps.inspect.dockerNotInstalled')}
                        </span>
                      </div>
                      <div className="col-span-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-muted-foreground">
                          {t('ssh.kexLabel')}
                        </span>
                        {(() => {
                          const kex = server.inspection.ssh_kex_algorithm
                          if (!kex) {
                            return (
                              <Badge
                                variant="secondary"
                                className="px-1.5 py-0 text-[10px]"
                              >
                                {t('ssh.kexPending')}
                              </Badge>
                            )
                          }
                          const isHybridPqc =
                            kex.includes('mlkem') || kex.includes('sntrup')
                          return (
                            <>
                              <Badge
                                variant={isHybridPqc ? 'default' : 'outline'}
                                className={
                                  isHybridPqc
                                    ? 'bg-emerald-600 px-1.5 py-0 text-[10px] text-white hover:bg-emerald-600'
                                    : 'px-1.5 py-0 text-[10px]'
                                }
                              >
                                {isHybridPqc
                                  ? t('ssh.kexHybrid')
                                  : t('ssh.kexClassical')}
                              </Badge>
                              <code className="rounded bg-muted px-1 py-0.5 font-mono text-[10px] text-foreground">
                                {kex}
                              </code>
                            </>
                          )
                        })()}
                      </div>
                      <div className="col-span-2 border-t border-border/60 pt-2">
                        {server.inspection.listening_ports_status ===
                          'unavailable' ||
                        server.inspection.listening_ports_status ===
                          undefined ? (
                          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <Network className="h-3.5 w-3.5 shrink-0" />
                            <span>{t('ssh.portsUnavailable')}</span>
                          </div>
                        ) : (
                          <details className="group">
                            <summary className="flex cursor-pointer items-center justify-between gap-2 text-[11px] font-medium text-foreground">
                              <span className="inline-flex items-center gap-1.5">
                                <Network className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                {t('ssh.portsSectionTitle', {
                                  count:
                                    server.inspection.listening_tcp_ports
                                      ?.length ?? 0,
                                })}
                              </span>
                              {server.inspection.listening_ports_status ===
                                'truncated' && (
                                <Badge
                                  variant="secondary"
                                  className="px-1.5 py-0 text-[10px]"
                                >
                                  {t('ssh.portsTruncatedBadge')}
                                </Badge>
                              )}
                            </summary>
                            <div className="mt-2">
                              {server.inspection.listening_tcp_ports &&
                              server.inspection.listening_tcp_ports.length >
                                0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {server.inspection.listening_tcp_ports.map(
                                    (entry) => (
                                      <Badge
                                        key={`${entry.protocol}-${entry.address}-${entry.port}`}
                                        variant="outline"
                                        className="font-mono text-[11px] tabular-nums"
                                      >
                                        {entry.protocol} {entry.address}:
                                        {entry.port}
                                      </Badge>
                                    )
                                  )}
                                </div>
                              ) : (
                                <p className="text-[11px] text-muted-foreground">
                                  {t('ssh.portsEmpty')}
                                </p>
                              )}
                            </div>
                          </details>
                        )}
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
                        {inspectingId === server.id
                          ? t('ssh.inspecting')
                          : t('ssh.inspect')}
                      </Button>
                      {server.inspection && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelectedServer(server)}
                        >
                          {t('ssh.viewContainers')}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditServer(server)}
                      >
                        <Settings2 className="mr-1.5 h-3.5 w-3.5" />
                        {t('ssh.configure')}
                      </Button>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      disabled={deletingId === server.id}
                      onClick={() => {
                        setDeletePreviewState(null)
                        setDeletePreviewRetryNonce((prev) => prev + 1)
                        setDeletingServer(server)
                      }}
                    >
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                      {deletingId === server.id
                        ? t('ssh.deleting')
                        : t('common.delete')}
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
            <DialogTitle>{t('ssh.addDialogTitle')}</DialogTitle>
            <DialogDescription>{t('ssh.addDialogDesc')}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="ssh-host">{t('ssh.field.host')}</Label>
                <Input
                  id="ssh-host"
                  placeholder="10.0.1.10"
                  value={host}
                  onChange={(e) => {
                    setHost(e.target.value)
                    invalidatePendingProbe()
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ssh-port">{t('ssh.field.port')}</Label>
                <Input
                  id="ssh-port"
                  type="number"
                  min={1}
                  max={65535}
                  value={port}
                  onChange={(e) => {
                    setPort(e.target.value)
                    invalidatePendingProbe()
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
                {probing ? t('common.loading') : t('ssh.fetchHostKey')}
              </Button>
              {probedKey && (
                <Badge variant="secondary">{probedKey.algorithm}</Badge>
              )}
            </div>

            {probedKey && (
              <div className="rounded-md border bg-muted/40 p-3 space-y-2">
                <div className="text-xs font-medium">
                  {t('ssh.field.fingerprintTitle')}
                </div>
                <div className="font-mono text-xs break-all">
                  {probedKey.fingerprint}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <Checkbox
                    id="ssh-host-key-confirm"
                    checked={keyConfirmed}
                    onCheckedChange={(checked) => {
                      setKeyConfirmed(checked === true)
                      invalidateConnectionTest()
                    }}
                  />
                  <Label
                    htmlFor="ssh-host-key-confirm"
                    className="text-xs font-normal cursor-pointer"
                  >
                    {t('ssh.field.fingerprintConfirm')}
                  </Label>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ssh-name">{t('ssh.field.displayName')}</Label>
                <Input
                  id="ssh-name"
                  placeholder="edge-eu-01"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ssh-username">{t('ssh.field.username')}</Label>
                <Input
                  id="ssh-username"
                  placeholder="ops"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value)
                    invalidateConnectionTest()
                  }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label id="ssh-auth-method-label">
                {t('ssh.field.authMethod')}
              </Label>
              <div
                role="radiogroup"
                aria-labelledby="ssh-auth-method-label"
                className="flex gap-2"
              >
                <Button
                  type="button"
                  role="radio"
                  aria-checked={authType === 'private_key'}
                  size="sm"
                  variant={authType === 'private_key' ? 'default' : 'outline'}
                  onClick={() => {
                    setAuthType('private_key')
                    invalidateConnectionTest()
                  }}
                >
                  {t('ssh.field.privateKey')}
                </Button>
                <Button
                  type="button"
                  role="radio"
                  aria-checked={authType === 'password'}
                  size="sm"
                  variant={authType === 'password' ? 'default' : 'outline'}
                  onClick={() => {
                    setAuthType('password')
                    invalidateConnectionTest()
                  }}
                >
                  {t('ssh.field.password')}
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ssh-credential">
                {authType === 'private_key'
                  ? t('ssh.field.privateKeyLabel')
                  : t('ssh.field.passwordLabel')}
              </Label>
              {authType === 'private_key' ? (
                <Textarea
                  id="ssh-credential"
                  rows={4}
                  placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                  value={credential}
                  onChange={(e) => {
                    setCredential(e.target.value)
                    invalidateConnectionTest()
                  }}
                />
              ) : (
                <Input
                  id="ssh-credential"
                  type="password"
                  value={credential}
                  onChange={(e) => {
                    setCredential(e.target.value)
                    invalidateConnectionTest()
                  }}
                />
              )}
            </div>

            {authType === 'private_key' && (
              <div className="space-y-1.5">
                <Label htmlFor="ssh-passphrase">
                  {t('sshOps.field.passphraseLabel')}
                </Label>
                <Input
                  id="ssh-passphrase"
                  type="password"
                  value={passphrase}
                  onChange={(e) => {
                    setPassphrase(e.target.value)
                    invalidateConnectionTest()
                  }}
                />
              </div>
            )}

            {(connectionTestResult || connectionTestError) && (
              <div
                role="status"
                className={`rounded-md border p-3 text-xs space-y-1 ${
                  connectionTestResult &&
                  connectionTestResult.reachable &&
                  connectionTestResult.host_key_matched &&
                  connectionTestResult.auth_ok
                    ? 'border-emerald-500/40 bg-emerald-500/5'
                    : 'border-destructive/50 bg-destructive/10 text-destructive'
                }`}
              >
                {connectionTestError ? (
                  <>
                    <div className="font-medium">
                      {t('ssh.testFailedTitle')}
                    </div>
                    <p>{connectionTestError}</p>
                  </>
                ) : connectionTestResult &&
                  connectionTestResult.reachable &&
                  connectionTestResult.host_key_matched &&
                  connectionTestResult.auth_ok ? (
                  <>
                    <div className="flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>{t('ssh.testSuccessTitle')}</span>
                    </div>
                    <div className="text-muted-foreground space-y-0.5">
                      {(connectionTestResult.hostname ||
                        connectionTestResult.os) && (
                        <div className="font-mono">
                          {[
                            connectionTestResult.hostname,
                            connectionTestResult.os,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      )}
                      <div>
                        {connectionTestResult.docker_version
                          ? t('ssh.testDockerDetected', {
                              version: connectionTestResult.docker_version,
                            })
                          : t('ssh.testDockerUnavailable')}
                      </div>
                      <div>{t('ssh.testSuccessHint')}</div>
                    </div>
                  </>
                ) : connectionTestResult ? (
                  <>
                    <div className="flex items-center gap-2 font-medium">
                      <XCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{t('ssh.testFailedTitle')}</span>
                      {connectionTestResult.error_code && (
                        <Badge
                          variant="outline"
                          className="font-mono text-[10px]"
                        >
                          {connectionTestResult.error_code}
                        </Badge>
                      )}
                    </div>
                    {connectionTestResult.error_summary && (
                      <p>{connectionTestResult.error_summary}</p>
                    )}
                  </>
                ) : null}
              </div>
            )}

            <details className="rounded-md border p-3 text-xs space-y-3">
              <summary className="cursor-pointer font-medium text-foreground">
                {t('ssh.composeAdvanced.summary')}
              </summary>
              <div className="space-y-3 pt-2">
                <div className="space-y-1">
                  <Label htmlFor="ssh-published-bind-ip" className="text-xs">
                    {t('ssh.composeAdvanced.publishedBindIpLabel')}
                  </Label>
                  <Input
                    id="ssh-published-bind-ip"
                    placeholder={t('sshOps.placeholder.publishedBindIp')}
                    value={publishedBindIp}
                    onChange={(e) => setPublishedBindIp(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {t('ssh.composeAdvanced.publishedBindIpHint')}
                  </p>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="ssh-compose-root-dir" className="text-xs">
                    {t('ssh.composeAdvanced.rootDirLabel')}
                  </Label>
                  <Input
                    id="ssh-compose-root-dir"
                    placeholder="/opt/webcasa-managed/compose"
                    value={composeRootDir}
                    onChange={(e) => setComposeRootDir(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {t('ssh.composeAdvanced.rootDirHint')}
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
                    {t('ssh.composeAdvanced.allowPublicPortBindLabel')}
                  </Label>
                </div>
              </div>
            </details>
          </div>

          <DialogFooter className="flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={
                testingConnection ||
                saving ||
                !probedTargetMatches ||
                !keyConfirmed ||
                !username.trim() ||
                !credential.trim()
              }
              onClick={() => void handleTestConnection()}
            >
              <PlugZap className="mr-1.5 h-4 w-4" />
              {testingConnection
                ? t('ssh.testingConnection')
                : t('ssh.testConnection')}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddOpen(false)}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              disabled={
                saving ||
                !probedTargetMatches ||
                !keyConfirmed ||
                !name.trim() ||
                !username.trim() ||
                !credential.trim()
              }
              onClick={() => void handleCreateServer()}
            >
              {saving ? t('common.loading') : t('ssh.saveServer')}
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
              {t('ssh.containersTitle', { name: selectedServer?.name ?? '' })}
            </DialogTitle>
            <DialogDescription>
              {selectedServer?.last_inspected_at
                ? t('ssh.containersSnapshotFrom', {
                    time:
                      formatDate(
                        selectedServer.last_inspected_at,
                        'dateTime'
                      ) || '—',
                  })
                : t('ssh.containersSnapshotLatest')}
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
                {t('ssh.containersEmpty')}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit SSH Server Dialog */}
      <Dialog
        open={editingServer !== null}
        onOpenChange={(open) => {
          if (!open) closeEditServer()
        }}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {t('ssh.editDialogTitle')} — {editingServer?.name}
            </DialogTitle>
            <DialogDescription>{t('ssh.editDialogDesc')}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-ssh-name">
                  {t('ssh.field.displayName')}
                </Label>
                <Input
                  id="edit-ssh-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-ssh-username">
                  {t('ssh.field.username')}
                </Label>
                <Input
                  id="edit-ssh-username"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="edit-ssh-host">{t('ssh.field.host')}</Label>
                <Input
                  id="edit-ssh-host"
                  value={editHost}
                  onChange={(e) => {
                    setEditHost(e.target.value)
                    invalidateEditProbe()
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-ssh-port">{t('ssh.field.port')}</Label>
                <Input
                  id="edit-ssh-port"
                  type="number"
                  min={1}
                  max={65535}
                  value={editPort}
                  onChange={(e) => {
                    setEditPort(e.target.value)
                    invalidateEditProbe()
                  }}
                />
              </div>
            </div>

            {!editPortValid && (
              <p className="text-xs text-destructive">
                {t('ssh.edit.invalidPort')}
              </p>
            )}

            {/* Host Key Fingerprint & Re-verification */}
            <div className="rounded-md border bg-muted/30 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium">
                  {t('ssh.edit.currentFingerprintLabel')}
                </span>
                {editingServer?.host_key_algorithm && (
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {editingServer.host_key_algorithm}
                  </Badge>
                )}
              </div>
              {editingServer?.host_key_fingerprint ? (
                <div className="space-y-1">
                  <div
                    className={
                      editFingerprintPendingClear
                        ? 'flex items-center gap-2 font-mono text-xs text-amber-800 dark:text-amber-300 line-through decoration-amber-600/60 break-all'
                        : 'flex items-center gap-2 font-mono text-xs text-muted-foreground break-all'
                    }
                  >
                    {editFingerprintPendingClear ? (
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success-strong" />
                    )}
                    <span>{editingServer.host_key_fingerprint}</span>
                  </div>
                  {editFingerprintPendingClear && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400">
                      {t('ssh.edit.previousFingerprintWillClear')}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  {t('ssh.edit.noCurrentFingerprint')}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleEditProbeHostKey()}
                  disabled={editProbing || !editHost.trim() || !editPortValid}
                >
                  <KeyRound className="mr-1.5 h-4 w-4" />
                  {editProbing
                    ? t('common.loading')
                    : t('ssh.edit.fetchAndVerifyHostKey')}
                </Button>
                {editProbedKey && editProbedTargetMatches && (
                  <Badge variant="secondary">{editProbedKey.algorithm}</Badge>
                )}
              </div>

              {editProbedKey && editProbedTargetMatches && (
                <div className="rounded-md border bg-background p-2.5 space-y-2">
                  <div className="text-xs font-medium">
                    {t('ssh.edit.probedFingerprintTitle')}
                  </div>
                  <div className="font-mono text-xs break-all">
                    {editProbedKey.fingerprint}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <Checkbox
                      id="edit-ssh-host-key-confirm"
                      checked={editKeyConfirmed}
                      onCheckedChange={(checked) =>
                        setEditKeyConfirmed(checked === true)
                      }
                    />
                    <Label
                      htmlFor="edit-ssh-host-key-confirm"
                      className="text-xs font-normal cursor-pointer"
                    >
                      {t('ssh.edit.probedFingerprintConfirm')}
                    </Label>
                  </div>
                  {!editKeyConfirmed && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400">
                      {t('ssh.edit.probedUnconfirmedHint')}
                    </p>
                  )}
                </div>
              )}

              {editEndpointChanged &&
                !(editProbedTargetMatches && editKeyConfirmed) && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300"
                  >
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{t('ssh.edit.endpointChangedWarning')}</span>
                  </div>
                )}
            </div>

            {/* Auth Method & Optional Credential Rotation */}
            <div className="space-y-1.5">
              <Label id="edit-ssh-auth-method-label">
                {t('ssh.field.authMethod')}
              </Label>
              <div
                role="radiogroup"
                aria-labelledby="edit-ssh-auth-method-label"
                className="flex gap-2"
              >
                <Button
                  type="button"
                  role="radio"
                  aria-checked={editAuthType === 'private_key'}
                  size="sm"
                  variant={
                    editAuthType === 'private_key' ? 'default' : 'outline'
                  }
                  onClick={() => {
                    if (editAuthType !== 'private_key') {
                      setEditAuthType('private_key')
                      setEditCredential('')
                    }
                  }}
                >
                  {t('ssh.field.privateKey')}
                </Button>
                <Button
                  type="button"
                  role="radio"
                  aria-checked={editAuthType === 'password'}
                  size="sm"
                  variant={editAuthType === 'password' ? 'default' : 'outline'}
                  onClick={() => {
                    if (editAuthType !== 'password') {
                      setEditAuthType('password')
                      setEditCredential('')
                      setEditPassphrase('')
                      setEditClearPassphrase(false)
                    }
                  }}
                >
                  {t('ssh.field.password')}
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-ssh-credential">
                {editAuthType === 'private_key'
                  ? t('ssh.field.privateKeyLabel')
                  : t('ssh.field.passwordLabel')}
              </Label>
              {editAuthType === 'private_key' ? (
                <Textarea
                  id="edit-ssh-credential"
                  rows={3}
                  aria-invalid={editAuthTypeChangedMissingCredential}
                  placeholder={
                    editAuthTypeChanged
                      ? t('ssh.edit.authTypeChangedCredentialPlaceholder')
                      : t('ssh.edit.credentialPlaceholder')
                  }
                  value={editCredential}
                  onChange={(e) => setEditCredential(e.target.value)}
                />
              ) : (
                <Input
                  id="edit-ssh-credential"
                  type="password"
                  aria-invalid={editAuthTypeChangedMissingCredential}
                  placeholder={
                    editAuthTypeChanged
                      ? t('ssh.edit.authTypeChangedCredentialPlaceholder')
                      : t('ssh.edit.credentialPlaceholder')
                  }
                  value={editCredential}
                  onChange={(e) => setEditCredential(e.target.value)}
                />
              )}
              {editAuthTypeChangedMissingCredential && (
                <p role="alert" className="text-xs text-destructive">
                  {t('ssh.edit.authTypeChangedCredentialRequired')}
                </p>
              )}
            </div>

            {editAuthType === 'private_key' && (
              <div className="space-y-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-ssh-passphrase">
                    {t('ssh.edit.passphraseLabel')}
                  </Label>
                  <Input
                    id="edit-ssh-passphrase"
                    type="password"
                    disabled={editClearPassphrase}
                    placeholder={t('ssh.edit.passphrasePlaceholder')}
                    value={editPassphrase}
                    onChange={(e) => {
                      setEditPassphrase(e.target.value)
                      if (e.target.value.length > 0) {
                        setEditClearPassphrase(false)
                      }
                    }}
                  />
                  {editingServer?.has_passphrase && (
                    <p className="text-[11px] text-muted-foreground">
                      {t('ssh.edit.passphraseSetHint')}
                    </p>
                  )}
                </div>
                {editingServer?.has_passphrase && (
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="edit-ssh-clear-passphrase"
                      checked={editClearPassphrase}
                      onCheckedChange={(checked) => {
                        const shouldClear = checked === true
                        setEditClearPassphrase(shouldClear)
                        if (shouldClear) {
                          setEditPassphrase('')
                        }
                      }}
                    />
                    <Label
                      htmlFor="edit-ssh-clear-passphrase"
                      className="text-xs font-normal cursor-pointer"
                    >
                      {t('ssh.edit.clearPassphraseLabel')}
                    </Label>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="edit-ssh-published-bind-ip">
                {t('ssh.edit.publishedBindIpLabel')}
              </Label>
              <Input
                id="edit-ssh-published-bind-ip"
                placeholder={t('ssh.edit.publishedBindIpPlaceholder')}
                value={editPublishedBindIp}
                onChange={(e) => setEditPublishedBindIp(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {t('ssh.edit.publishedBindIpHint')}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-ssh-compose-root-dir">
                {t('ssh.edit.composeRootDirLabel')}
              </Label>
              <Input
                id="edit-ssh-compose-root-dir"
                placeholder={t('ssh.edit.composeRootDirPlaceholder')}
                value={editComposeRootDir}
                onChange={(e) => setEditComposeRootDir(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {t('ssh.edit.composeRootDirHint')}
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
                {t('ssh.edit.allowPublicPortBindLabel')}
              </Label>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeEditServer}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              disabled={
                updatingServer ||
                !editName.trim() ||
                !editHost.trim() ||
                !editUsername.trim() ||
                !editPortValid ||
                editAuthTypeChangedMissingCredential
              }
              onClick={() => void handleUpdateServer()}
            >
              {updatingServer ? t('common.loading') : t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Destructive SSH Server Removal Confirmation */}
      <AlertDialog
        open={deletingServer !== null}
        onOpenChange={(open) => {
          if (!open && deletingId === null) {
            setDeletingServer(null)
            setDeletePreviewState(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('ssh.deleteConfirmTitle', {
                name: deletingServer?.name ?? '',
              })}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>
                  {t('ssh.deleteConfirmDesc', {
                    target: deletingServer
                      ? `${deletingServer.username}@${deletingServer.host}:${deletingServer.port}`
                      : '',
                  })}
                </p>

                {deletePreviewLoading ? (
                  <div className="space-y-1.5 text-xs" role="status">
                    <p>{t('ssh.deletePreviewLoading')}</p>
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                ) : deletePreviewError ? (
                  <div className="space-y-2 rounded-md border border-amber-500/30 bg-amber-500/5 p-2.5 text-xs text-foreground">
                    <p>{deletePreviewError}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7"
                      onClick={() =>
                        setDeletePreviewRetryNonce((prev) => prev + 1)
                      }
                    >
                      <RefreshCw className="mr-1.5 h-3 w-3" />
                      {t('common.retry')}
                    </Button>
                  </div>
                ) : deletePreview &&
                  deletePreview.server_id === deletingServer?.id ? (
                  <div className="space-y-2 text-xs">
                    {!deletePreview.can_delete ? (
                      <div className="rounded-md border border-destructive/50 bg-destructive/10 p-2.5 text-destructive space-y-1.5">
                        <div className="font-semibold">
                          {t('ssh.deleteBlockedTitle')}
                        </div>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {deletePreview.blocking_reasons.map((reason) => (
                            <li key={reason}>{reason}</li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <div className="rounded-md border bg-muted/40 p-2.5 text-muted-foreground">
                        {t('ssh.deleteSafeHint')}
                      </div>
                    )}

                    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-md border bg-muted/30 p-2.5">
                      <dt className="text-muted-foreground">
                        {t('ssh.deleteActiveContainers')}
                      </dt>
                      <dd className="text-right font-mono tabular-nums text-foreground">
                        {deletePreview.active_container_count}
                      </dd>
                      <dt className="text-muted-foreground">
                        {t('ssh.deleteComposePlacements')}
                      </dt>
                      <dd className="text-right font-mono tabular-nums text-foreground">
                        {deletePreview.active_compose_placement_count}
                      </dd>
                      <dt className="text-muted-foreground">
                        {t('ssh.deleteBoundProjects')}
                      </dt>
                      <dd className="text-right font-mono tabular-nums text-foreground">
                        {deletePreview.bound_project_count}
                      </dd>
                      {deletePreview.bound_projects.length > 0 && (
                        <dd className="col-span-2 text-muted-foreground break-words">
                          {deletePreview.bound_projects
                            .map((p) => p.name)
                            .join(', ')}
                        </dd>
                      )}
                      <dt className="text-muted-foreground">
                        {t('ssh.deleteBoundEnvironments')}
                      </dt>
                      <dd className="text-right font-mono tabular-nums text-foreground">
                        {deletePreview.bound_environment_count}
                      </dd>
                      {deletePreview.bound_environments.length > 0 && (
                        <dd className="col-span-2 text-muted-foreground break-words">
                          {deletePreview.bound_environments
                            .map((e) => e.name)
                            .join(', ')}
                        </dd>
                      )}
                      <dt className="text-muted-foreground">
                        {t('ssh.deletePendingApprovals')}
                      </dt>
                      <dd className="text-right font-mono tabular-nums text-foreground">
                        {deletePreview.pending_approval_count}
                      </dd>
                    </dl>

                    <p className="text-[11px] text-muted-foreground">
                      {t('ssh.deletePreviewSnapshot')}
                    </p>
                  </div>
                ) : null}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingId !== null}>
              {t('common.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={!deleteConfirmReady}
              onClick={(e) => {
                e.preventDefault()
                if (deletingServer && deleteConfirmReady) {
                  void handleDelete(deletingServer)
                }
              }}
            >
              {deletingId !== null ? t('ssh.deleting') : t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <SshApprovalResultDialog
        approval={resultApproval}
        open={resultApproval !== null}
        onOpenChange={(open) => {
          if (!open) setResultApproval(null)
        }}
      />
      {verificationDialog}
    </PageContainer>
  )
}
