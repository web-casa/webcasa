// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { PageHeader } from '@webcasa/ds'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listServices } from '@/api/client'
import { fetchAllSshServers } from '@/lib/ssh-servers'
import {
  fetchDomainCertificateAudits,
  fetchPqcRuntime,
  runDomainPqcProbe,
  type AcmeKeyAlgorithm,
  type AcmeProfile,
  type CertAuditStatus,
  type LocalTlsProbeOutcome,
} from '@/api/pqc'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useSettingsPage, useUpdateSettings } from '@/hooks/useSettings'
import { useI18n } from '@/i18n'
import { isForbiddenRead } from '@/lib/read-failure'
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Globe,
  LockKeyhole,
  RefreshCw,
  Server,
  Shield,
  ShieldCheck,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

function isHybridSshKex(kex: string | null | undefined): boolean {
  if (!kex) return false
  const lower = kex.toLowerCase()
  return lower.includes('mlkem') || lower.includes('sntrup')
}

export function PqcOverviewPage() {
  const { t } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const queryClient = useQueryClient()
  const [certPage, setCertPage] = useState(1)
  const pageSize = 20

  const [probeResults, setProbeResults] = useState<
    Record<number, LocalTlsProbeOutcome>
  >({})
  const [probingDomainId, setProbingDomainId] = useState<number | null>(null)

  const { data: settings } = useSettingsPage()
  const updateSettings = useUpdateSettings({
    baseRevision: settings?.revision,
  })

  const [draftKeyAlg, setDraftKeyAlg] = useState<AcmeKeyAlgorithm | null>(null)
  const [draftProfile, setDraftProfile] = useState<AcmeProfile | null>(null)

  usePageTitle(t('settings.pqc.title'))

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: t('settings.pqc.navTitle') },
    ])
  }, [setBreadcrumbs, t])

  const runtimeQuery = useQuery({
    queryKey: ['pqc-runtime'],
    queryFn: fetchPqcRuntime,
    retry: false,
  })

  const certAuditQuery = useQuery({
    queryKey: ['domain-certificate-audit', certPage, pageSize],
    queryFn: () => fetchDomainCertificateAudits(certPage, pageSize),
    retry: false,
  })

  const sshQuery = useQuery({
    queryKey: ['pqc-ssh-servers'],
    queryFn: ({ signal }) => fetchAllSshServers({ signal }),
    retry: false,
  })

  const dbQuery = useQuery({
    queryKey: ['pqc-managed-databases'],
    queryFn: async () => {
      const res = await listServices()
      if (res.error) {
        const err = new Error('Failed to load managed databases') as Error & {
          status?: number
        }
        err.status = res.response?.status
        throw err
      }
      return res.data ?? []
    },
    retry: false,
  })

  const selectedKeyAlg: AcmeKeyAlgorithm =
    draftKeyAlg ?? runtimeQuery.data?.acme_key_algorithm ?? 'ecdsa_p384'
  const selectedProfile: AcmeProfile =
    draftProfile ?? runtimeQuery.data?.acme_profile ?? 'default'

  const handleSaveAcmePolicy = async () => {
    if (!settings) return
    try {
      await updateSettings.mutateAsync({
        letsencrypt: {
          ...settings.letsencrypt,
          key_algorithm: selectedKeyAlg,
          profile: selectedProfile,
        },
      })
      setDraftKeyAlg(null)
      setDraftProfile(null)
      await queryClient.invalidateQueries({ queryKey: ['pqc-runtime'] })
      toast.success(t('settings.pqc.acme.saved'))
    } catch {
      toast.error(t('settings.pqc.acme.saveFailed'))
    }
  }

  const handleProbe = async (domainId: number) => {
    setProbingDomainId(domainId)
    try {
      const outcome = await runDomainPqcProbe(domainId)
      setProbeResults((prev) => ({ ...prev, [domainId]: outcome }))
    } catch {
      toast.error(t('settings.pqc.certs.probeFailed'))
    } finally {
      setProbingDomainId(null)
    }
  }

  const renderCertStatusBadge = (status: CertAuditStatus) => {
    switch (status) {
      case 'no_findings':
        return (
          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
            <CheckCircle2 className="mr-1 h-3 w-3" />
            {t('settings.pqc.certs.status.no_findings')}
          </Badge>
        )
      case 'attention':
        return (
          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
            <AlertTriangle className="mr-1 h-3 w-3" />
            {t('settings.pqc.certs.status.attention')}
          </Badge>
        )
      case 'action_required':
        return (
          <Badge variant="destructive">
            <AlertTriangle className="mr-1 h-3 w-3" />
            {t('settings.pqc.certs.status.action_required')}
          </Badge>
        )
      case 'unissued':
        return (
          <Badge variant="secondary">
            {t('settings.pqc.certs.status.unissued')}
          </Badge>
        )
      default:
        return (
          <Badge variant="outline">
            {t('settings.pqc.certs.status.unknown')}
          </Badge>
        )
    }
  }

  const renderProbeOutcome = (outcome: LocalTlsProbeOutcome) => {
    if (outcome.status === 'ok') {
      if (outcome.pqc_status === 'hybrid_pqc') {
        return (
          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
            <ShieldCheck className="mr-1 h-3 w-3" />
            {t('settings.pqc.certs.probeHybrid', {
              group: outcome.negotiated_group ?? 'ML-KEM',
            })}
          </Badge>
        )
      }
      if (outcome.pqc_status === 'classical_only') {
        return (
          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
            {t('settings.pqc.certs.probeClassical', {
              group: outcome.negotiated_group ?? 'Classical',
            })}
          </Badge>
        )
      }
      return (
        <Badge variant="outline">{t('settings.pqc.certs.probeUnknown')}</Badge>
      )
    }
    const statusLabels: Record<string, string> = {
      certificate_unavailable: t('settings.pqc.certs.probeUnavailable'),
      unsupported_topology: t('settings.pqc.certs.probeSplit'),
      listener_disabled: t('settings.pqc.certs.probeDisabled'),
      handshake_failed: t('settings.pqc.certs.probeFailed'),
      timeout: t('settings.pqc.certs.probeTimeout'),
      rate_limited: t('settings.pqc.certs.probeRateLimited'),
    }
    return (
      <Badge variant="secondary">
        {statusLabels[outcome.status] ?? t('settings.pqc.certs.probeFailed')}
      </Badge>
    )
  }

  const runtime = runtimeQuery.data
  const proxyRuntime = runtime?.proxy_runtime
  const sshServers = sshQuery.data?.items ?? []
  const sshTotal = sshQuery.data?.total ?? sshServers.length
  const sshTruncated = sshQuery.data?.truncated === true
  const sshHybridCount = sshServers.filter((s) =>
    isHybridSshKex(
      (s.inspection as { ssh_kex_algorithm?: string | null } | null | undefined)
        ?.ssh_kex_algorithm
    )
  ).length

  const certAudit = certAuditQuery.data
  const totalPages = certAudit
    ? Math.max(1, Math.ceil(certAudit.total / certAudit.page_size))
    : 1

  const ingressStatusLabel = !proxyRuntime
    ? t('settings.pqc.runtime.unknown')
    : proxyRuntime.status === 'observed_in_process'
      ? t('settings.pqc.stat.ingressObserved')
      : proxyRuntime.status === 'unknown_split_topology'
        ? t('settings.pqc.stat.ingressSplit')
        : t('settings.pqc.stat.ingressDisabled')

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('settings.pqc.title')}
        description={t('settings.pqc.description')}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void runtimeQuery.refetch()
              void certAuditQuery.refetch()
              void sshQuery.refetch()
              void dbQuery.refetch()
            }}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            {t('common.refresh')}
          </Button>
        }
      />

      {/* Top 4 Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('settings.pqc.stat.ingressTitle')}
            </CardTitle>
            <LockKeyhole className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isForbiddenRead(runtimeQuery.error) ? (
              <p className="text-sm text-muted-foreground">
                {t('settings.pqc.stat.permissionRestricted')}
              </p>
            ) : (
              <>
                <div className="text-lg font-semibold truncate">
                  {proxyRuntime?.openssl_version ??
                    t('settings.pqc.runtime.unknown')}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {ingressStatusLabel}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('settings.pqc.stat.certsTitle')}
            </CardTitle>
            <Globe className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isForbiddenRead(certAuditQuery.error) ? (
              <p className="text-sm text-muted-foreground">
                {t('settings.pqc.stat.permissionRestricted')}
              </p>
            ) : certAuditQuery.isError ? (
              <p className="text-sm text-destructive">
                {t('settings.pqc.stat.loadFailed')}
              </p>
            ) : (
              <>
                <div className="text-lg font-semibold">
                  {certAudit?.summary.total_domains ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {t('settings.pqc.stat.certsMeta', {
                    noFindings: certAudit?.summary.no_findings_count ?? 0,
                    attention: certAudit?.summary.attention_count ?? 0,
                    action: certAudit?.summary.action_required_count ?? 0,
                  })}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('settings.pqc.stat.sshTitle')}
            </CardTitle>
            <Server className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isForbiddenRead(sshQuery.error) ? (
              <p className="text-sm text-muted-foreground">
                {t('settings.pqc.stat.permissionRestricted')}
              </p>
            ) : sshQuery.isError ? (
              <p className="text-sm text-destructive">
                {t('settings.pqc.stat.loadFailed')}
              </p>
            ) : (
              <>
                <div className="text-lg font-semibold">
                  {sshHybridCount} / {sshServers.length}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {t('settings.pqc.stat.sshMeta', {
                    pqc: sshHybridCount,
                    total: sshServers.length,
                  })}
                </p>
                {sshTruncated && (
                  <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-400">
                    {t('settings.pqc.ssh.truncatedNotice', {
                      shown: sshServers.length,
                      total: sshTotal,
                    })}
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('settings.pqc.stat.dbTitle')}
            </CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isForbiddenRead(dbQuery.error) ? (
              <p className="text-sm text-muted-foreground">
                {t('settings.pqc.stat.permissionRestricted')}
              </p>
            ) : dbQuery.isError ? (
              <p className="text-sm text-destructive">
                {t('settings.pqc.stat.loadFailed')}
              </p>
            ) : (
              <>
                <div className="text-lg font-semibold">
                  {dbQuery.data?.length ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {t('settings.pqc.stat.dbMeta', {
                    total: dbQuery.data?.length ?? 0,
                  })}
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* TLS Runtime & ACME Policy */}
      {!isForbiddenRead(runtimeQuery.error) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4" />
              {t('settings.pqc.runtime.title')}
            </CardTitle>
            <CardDescription>{t('settings.pqc.runtime.desc')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 text-sm">
              <div className="rounded-lg border p-3 space-y-1">
                <div className="text-xs text-muted-foreground">
                  {t('settings.pqc.runtime.persistedPolicy')}
                </div>
                <div className="font-mono font-medium">
                  {runtime?.configured_policy ??
                    t('settings.pqc.runtime.unknown')}
                </div>
              </div>
              <div className="rounded-lg border p-3 space-y-1">
                <div className="text-xs text-muted-foreground">
                  {t('settings.pqc.runtime.effectivePolicy')}
                </div>
                <div className="font-mono font-medium">
                  {proxyRuntime?.effective_policy ??
                    t('settings.pqc.runtime.unknown')}
                </div>
              </div>
              <div className="rounded-lg border p-3 space-y-1">
                <div className="text-xs text-muted-foreground">
                  {t('settings.pqc.runtime.opensslVersion')}
                </div>
                <div className="font-mono font-medium truncate">
                  {proxyRuntime?.openssl_version ??
                    t('settings.pqc.runtime.unknown')}
                </div>
              </div>
              <div className="rounded-lg border p-3 space-y-1">
                <div className="text-xs text-muted-foreground">
                  {t('settings.pqc.runtime.outboundRustls')}
                </div>
                <div className="font-medium">
                  {runtime?.outbound_rustls_pqc_capable
                    ? t('settings.pqc.runtime.pqcSupported')
                    : t('settings.pqc.runtime.classicalOnly')}
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 pt-2 border-t">
              <div className="space-y-2">
                <Label htmlFor="acme-key-algorithm">
                  {t('settings.pqc.acme.keyAlgorithmLabel')}
                </Label>
                <Select
                  value={selectedKeyAlg}
                  onValueChange={(val) =>
                    setDraftKeyAlg(val as AcmeKeyAlgorithm)
                  }
                >
                  <SelectTrigger id="acme-key-algorithm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ecdsa_p384">
                      ECDSA P-384 (Default)
                    </SelectItem>
                    <SelectItem value="ecdsa_p256">ECDSA P-256</SelectItem>
                    <SelectItem value="rsa_2048">RSA-2048</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {t('settings.pqc.acme.keyAlgorithmHint')}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="acme-profile">
                  {t('settings.pqc.acme.profileLabel')}
                </Label>
                <Select
                  value={selectedProfile}
                  onValueChange={(val) => setDraftProfile(val as AcmeProfile)}
                >
                  <SelectTrigger id="acme-profile">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">
                      {t('settings.pqc.acme.profileDefault')}
                    </SelectItem>
                    <SelectItem value="tlsserver">
                      {t('settings.pqc.acme.profileTlsserver')}
                    </SelectItem>
                    <SelectItem value="shortlived">
                      {t('settings.pqc.acme.profileShortlived')}
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {t('settings.pqc.acme.profileHint')}
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                size="sm"
                onClick={handleSaveAcmePolicy}
                disabled={updateSettings.isPending || !settings}
              >
                {t('settings.pqc.acme.saveButton')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Domain Certificates 2027-03 Offline Audit */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">
              {t('settings.pqc.certs.title')}
            </CardTitle>
            <CardDescription>{t('settings.pqc.certs.desc')}</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/domains">{t('settings.pqc.certs.manageDomains')}</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {isForbiddenRead(certAuditQuery.error) ? (
            <p className="text-sm text-muted-foreground">
              {t('settings.pqc.stat.permissionRestricted')}
            </p>
          ) : !certAudit || certAudit.items.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              {t('settings.pqc.certs.empty')}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-4 font-medium">
                        {t('settings.pqc.certs.colDomain')}
                      </th>
                      <th className="py-2 pr-4 font-medium">
                        {t('settings.pqc.certs.colKey')}
                      </th>
                      <th className="py-2 pr-4 font-medium">
                        {t('settings.pqc.certs.colIssuer')}
                      </th>
                      <th className="py-2 pr-4 font-medium">
                        {t('settings.pqc.certs.colValidity')}
                      </th>
                      <th className="py-2 pr-4 font-medium">
                        {t('settings.pqc.certs.colStatus')}
                      </th>
                      <th className="py-2 font-medium text-right">
                        {t('settings.pqc.certs.colProbe')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {certAudit.items.map((item) => {
                      const probe = probeResults[item.domain_id]
                      return (
                        <tr key={item.domain_id} className="align-top">
                          <td className="py-3 pr-4 font-mono font-medium">
                            <div>{item.domain}</div>
                            {item.findings.length > 0 && (
                              <ul className="mt-1.5 space-y-1 text-xs font-sans text-muted-foreground">
                                {item.findings.map((f, idx) => (
                                  <li key={`${f.code}-${idx}`}>
                                    [{f.code}] {f.detail}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            <div>{item.leaf_key_algorithm ?? '—'}</div>
                            <div className="text-xs text-muted-foreground">
                              {item.leaf_signature_algorithm ?? ''}
                            </div>
                          </td>
                          <td className="py-3 pr-4">
                            <div>
                              {item.issuer_cn ?? item.issuer_org ?? '—'}
                            </div>
                            {item.chain_length > 0 && (
                              <div className="text-xs text-muted-foreground">
                                {t('settings.pqc.certs.chainCount', {
                                  count: item.chain_length,
                                })}
                              </div>
                            )}
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap">
                            {item.days_remaining != null &&
                            item.validity_days != null
                              ? t('settings.pqc.certs.daysRemaining', {
                                  days: item.days_remaining,
                                  total: item.validity_days,
                                })
                              : '—'}
                          </td>
                          <td className="py-3 pr-4">
                            {renderCertStatusBadge(item.audit_status)}
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex flex-col items-end gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={probingDomainId === item.domain_id}
                                onClick={() => handleProbe(item.domain_id)}
                              >
                                {probingDomainId === item.domain_id
                                  ? t('settings.pqc.certs.probing')
                                  : t('settings.pqc.certs.probeBtn')}
                              </Button>
                              {probe && renderProbeOutcome(probe)}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground">
                  <span>
                    {t('settings.pqc.certs.pageInfo', {
                      page: certPage,
                      totalPages,
                    })}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={certPage <= 1}
                      onClick={() => setCertPage((p) => Math.max(1, p - 1))}
                    >
                      {t('settings.pqc.certs.prevPage')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={certPage >= totalPages}
                      onClick={() => setCertPage((p) => p + 1)}
                    >
                      {t('settings.pqc.certs.nextPage')}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* SSH Nodes & Managed Databases */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="text-base">
                {t('settings.pqc.ssh.title')}
              </CardTitle>
              <CardDescription>{t('settings.pqc.ssh.desc')}</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/servers/ssh">{t('settings.pqc.ssh.manage')}</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {isForbiddenRead(sshQuery.error) ? (
              <p className="text-sm text-muted-foreground">
                {t('settings.pqc.stat.permissionRestricted')}
              </p>
            ) : sshServers.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">
                {t('settings.pqc.ssh.empty')}
              </p>
            ) : (
              <div className="space-y-2">
                {sshTruncated && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    {t('settings.pqc.ssh.truncatedNotice', {
                      shown: sshServers.length,
                      total: sshTotal,
                    })}
                  </p>
                )}
                <div className="divide-y text-sm">
                  {sshServers.slice(0, 10).map((srv) => {
                    const kex = (
                      srv.inspection as
                        | { ssh_kex_algorithm?: string | null }
                        | null
                        | undefined
                    )?.ssh_kex_algorithm
                    return (
                      <div
                        key={srv.id}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-medium truncate">{srv.name}</div>
                          <div className="text-xs font-mono text-muted-foreground truncate">
                            {kex ?? srv.host}
                          </div>
                        </div>
                        {isHybridSshKex(kex) ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 shrink-0">
                            {t('settings.pqc.ssh.hybridBadge')}
                          </Badge>
                        ) : kex ? (
                          <Badge variant="outline" className="shrink-0">
                            {t('settings.pqc.ssh.classicalBadge')}
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="shrink-0">
                            {t('settings.pqc.ssh.pendingBadge')}
                          </Badge>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="text-base">
                {t('settings.pqc.db.title')}
              </CardTitle>
              <CardDescription>{t('settings.pqc.db.desc')}</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/storage">{t('settings.pqc.db.manage')}</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {isForbiddenRead(dbQuery.error) ? (
              <p className="text-sm text-muted-foreground">
                {t('settings.pqc.stat.permissionRestricted')}
              </p>
            ) : !dbQuery.data || dbQuery.data.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">
                {t('settings.pqc.db.empty')}
              </p>
            ) : (
              <div className="divide-y text-sm">
                {dbQuery.data.slice(0, 10).map((svc) => (
                  <div
                    key={svc.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{svc.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {svc.service_type}
                      </div>
                    </div>
                    <Badge variant="outline" className="shrink-0">
                      {svc.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
