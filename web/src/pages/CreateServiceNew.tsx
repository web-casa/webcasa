// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { createAndLinkDescription } from '@/lib/service-link-copy'
import {
  adminListNodesOptions,
  createServiceMutation,
  startRestoreMutation,
  listS3SourcesOptions,
  getProjectOptions,
  getProviderMetadataOptions,
  getProvidersMetadataOptions,
  getServiceTypeParametersOptions,
} from '@/api/client/@tanstack/react-query.gen'
import {
  ClusterMemberRequest,
  CreatableServiceTypeRoute,
  NodeInfoResponse,
  ServiceTypeRoute,
  SourceBackupEntry,
} from '@/api/client/types.gen'
import { PageHeader } from '@/components/layout/PageContainer'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n, type TranslationKey } from '@/i18n'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { localizeProviderDescription } from '@/lib/service-schema-i18n'
import { JsonSchemaForm } from '@/components/forms/JsonSchemaForm'
import { useServiceTypePreset } from '@/components/forms/ServiceTypePresets'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { serviceCreationDefaults } from '@/lib/service-creation-defaults'
import { handleServiceCreateError } from '@/lib/service-create-error'
import { placementNeedsClusterDns } from '@/lib/cluster-dns'
import {
  CONTROL_PLANE_PLACEMENT,
  placementNodeId,
  standalonePlacement,
} from '@/lib/service-placement'
import { useNodeCapability } from '@/hooks/useNodeCapability'
import { ClusterDnsOffNotice } from '@/components/settings/ClusterDnsOffNotice'
import {
  serviceCreateHref,
  serviceProjectId,
  serviceProjectLink,
} from '@/lib/service-project-link'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  ArchiveRestore,
  ArrowLeft,
  CheckCircle2,
  Database,
  Link2,
  Plus,
  Server,
  Trash2,
} from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { creationBackupHref } from '@/lib/creation-backup-schedule'
import { CreationBackupSetup } from '@/components/storage/CreationBackupSetup'
import { CreationBackupSource } from '@/components/storage/CreationBackupSource'
import {
  createFromBackupRestore,
  restoreRunHref,
  restoreSelectionHref,
} from '@/lib/create-from-backup'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { restoreRunQuery } from '@/pages/service-restore/restore-queries'
import { restoreRequestFailure } from '@/pages/service-restore/restore-state'

/** Service types that support HA cluster topology */
const CLUSTER_SERVICE_TYPES: ServiceTypeRoute[] = ['postgres']
const CREATABLE_SERVICE_TYPES: CreatableServiceTypeRoute[] = [
  'postgres',
  'mariadb',
  'mysql',
  'wodenbase',
  'mongodb',
  'redis',
  'valkey',
]

/** Removed legacy managed types that show a guided migration card instead of a blank page. */
const REMOVED_MANAGED_SERVICE_TYPES = new Set([
  's3',
  'rustfs',
  'blob',
  'minio',
  'kv',
])

/** Service types a new service can be restored into from a backup. */
const RESTORABLE_SERVICE_TYPES: CreatableServiceTypeRoute[] = [
  'mariadb',
  'mongodb',
  'mysql',
  'postgres',
  'redis',
  'valkey',
  'wodenbase',
]

type StartFrom = 'empty' | 'backup'

/** A service created to restore `backup` from storage source `sourceId` into. */
interface RestoreTarget {
  id: number
  name: string
  backup: SourceBackupEntry
  sourceId: number
}

const DEFAULT_CLUSTER_ROLES: Record<string, string[]> = {
  postgres: ['monitor', 'replica'],
}

const ROLE_LABEL_KEYS: Record<string, TranslationKey> = {
  monitor: 'serviceCreate.cluster.role.monitor',
  replica: 'serviceCreate.cluster.role.replica',
}

const ROLE_DESCRIPTION_KEYS: Record<string, TranslationKey> = {
  monitor: 'serviceCreate.cluster.roleDesc.monitor',
  replica: 'serviceCreate.cluster.roleDesc.replica',
}

type ServiceNameError =
  | { kind: 'key'; key: 'serviceCreate.error.chooseUniqueName' }
  | { kind: 'server'; message: string }

function ClusterMemberConfig({
  members,
  onMembersChange,
  nodes,
  serviceType,
}: {
  members: ClusterMemberRequest[]
  onMembersChange: (members: ClusterMemberRequest[]) => void
  nodes: NodeInfoResponse[]
  serviceType: string
}) {
  const { t } = useI18n()
  const roles = DEFAULT_CLUSTER_ROLES[serviceType] || []

  const addMember = () => {
    // First member is the singleton monitor; everything after is a
    // replica (one of which pg_auto_failover will elect as primary).
    const hasMonitor = members.some((m) => m.role === 'monitor')
    const defaultRole = hasMonitor ? 'replica' : 'monitor'
    onMembersChange([...members, { role: defaultRole, node_id: null }])
  }

  const removeMember = (index: number) => {
    onMembersChange(members.filter((_, i) => i !== index))
  }

  const updateMember = (
    index: number,
    field: keyof ClusterMemberRequest,
    value: string | number | null
  ) => {
    const updated = [...members]
    if (field === 'node_id') {
      updated[index] = {
        ...updated[index],
        node_id: value === null ? null : Number(value),
      }
    } else {
      updated[index] = { ...updated[index], [field]: value as string }
    }
    onMembersChange(updated)
  }

  // Validation: a viable HA cluster needs the monitor + at least 2
  // replicas. With only one replica there's nothing for failover to
  // promote to.
  const hasMonitor = members.some((m) => m.role === 'monitor')
  const replicaCount = members.filter((m) => m.role === 'replica').length
  const hasEnoughReplicas = replicaCount >= 2
  const allHaveNodes = members.every((m) => m.node_id !== null)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <Label>{t('serviceCreate.cluster.membersLabel')}</Label>
          <p className="text-sm text-muted-foreground">
            {t('serviceCreate.cluster.membersHint')}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={addMember}>
          <Plus className="h-4 w-4 mr-1" />
          {t('serviceCreate.cluster.addMember')}
        </Button>
      </div>

      {members.length === 0 && (
        <div className="text-sm text-muted-foreground text-center py-4 border border-dashed rounded-md">
          {t('serviceCreate.cluster.noMembers')}
        </div>
      )}

      <div className="space-y-3">
        {members.map((member, index) => (
          <div
            key={index}
            className="flex items-start gap-3 p-3 border rounded-lg bg-muted/30"
          >
            <div className="flex items-center justify-center h-8 w-8 rounded-full bg-primary/10 text-primary text-xs font-medium flex-shrink-0 mt-1">
              {index + 1}
            </div>

            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">
                  {t('serviceCreate.cluster.roleLabel')}
                </Label>
                <Select
                  value={member.role}
                  onValueChange={(v) => updateMember(index, 'role', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((role) => (
                      <SelectItem key={role} value={role}>
                        {ROLE_LABEL_KEYS[role] ? (
                          t(ROLE_LABEL_KEYS[role])
                        ) : (
                          <span className="capitalize">{role}</span>
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {ROLE_DESCRIPTION_KEYS[member.role] && (
                  <p className="text-xs text-muted-foreground">
                    {t(ROLE_DESCRIPTION_KEYS[member.role])}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">
                  {t('serviceCreate.cluster.nodeLabel')}
                </Label>
                <Select
                  value={
                    member.node_id !== null && member.node_id !== undefined
                      ? String(member.node_id)
                      : 'control-plane'
                  }
                  onValueChange={(v) =>
                    updateMember(
                      index,
                      'node_id',
                      v === 'control-plane' ? null : Number(v)
                    )
                  }
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={t('serviceCreate.cluster.selectNode')}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="control-plane">
                      <div className="flex items-center gap-2">
                        <Server className="h-3 w-3" />
                        {t('serviceCreate.placement.controlPlane')}
                      </div>
                    </SelectItem>
                    {nodes.map((node) => (
                      <SelectItem key={node.id} value={String(node.id)}>
                        <div className="flex items-center gap-2">
                          <Server className="h-3 w-3" />
                          {node.name}
                          <span className="text-muted-foreground text-xs">
                            ({node.private_address})
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button
              aria-label={t('serviceCreate.cluster.removeMember')}
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 flex-shrink-0 mt-1 text-muted-foreground hover:text-destructive"
              onClick={() => removeMember(index)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>

      {members.length > 0 && (!hasMonitor || !hasEnoughReplicas) && (
        <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
          {t('serviceCreate.cluster.requirementsPrefix')}{' '}
          <span
            className={hasMonitor ? 'line-through opacity-50' : 'font-medium'}
          >
            {t('serviceCreate.cluster.requirementMonitor')}
          </span>
          ,{' '}
          <span
            className={
              hasEnoughReplicas ? 'line-through opacity-50' : 'font-medium'
            }
          >
            {t('serviceCreate.cluster.requirementReplicas')}
          </span>{' '}
          {t('serviceCreate.cluster.requirementsSuffix')}
        </div>
      )}

      {hasMonitor && hasEnoughReplicas && !allHaveNodes && (
        <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
          {t('serviceCreate.cluster.sameMachineWarning')}
        </div>
      )}

      {hasMonitor && hasEnoughReplicas && allHaveNodes && (
        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-200">
          {t('serviceCreate.cluster.configValid')}
        </div>
      )}
    </div>
  )
}

export function CreateService() {
  const { t, locale } = useI18n()
  const isZh = locale === 'zh-CN'
  usePageTitle(t('serviceCreate.title'))
  const navigate = useNavigate()
  const [backupDestination, setBackupDestination] = useState('later')
  const destinations = useQuery({ ...listS3SourcesOptions(), retry: false })
  const [searchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const requestedServiceType = searchParams.get('type')
  const projectId = serviceProjectId(searchParams.get('project_id'))
  const serviceType = CREATABLE_SERVICE_TYPES.includes(
    requestedServiceType as CreatableServiceTypeRoute
  )
    ? (requestedServiceType as CreatableServiceTypeRoute)
    : null
  const { setBreadcrumbs } = useBreadcrumbs()

  const projectQuery = useQuery({
    ...getProjectOptions({ path: { id: projectId ?? 0 } }),
    enabled: projectId !== null,
    retry: false,
  })

  const [serviceNameOverride, setServiceNameOverride] = useState<string | null>(
    null
  )
  const [nameError, setNameError] = useState<ServiceNameError | null>(null)
  const resolvedNameError = nameError
    ? nameError.kind === 'key'
      ? t(nameError.key)
      : nameError.message
    : null
  const nameInput = useRef<HTMLInputElement>(null)
  const supportsCluster = useMemo(
    () =>
      serviceType !== null &&
      CLUSTER_SERVICE_TYPES.includes(serviceType as ServiceTypeRoute),
    [serviceType]
  )
  const [topology, setTopology] = useState<'standalone' | 'cluster'>(
    'standalone'
  )
  // What the user picked; `null` until they pick, so the default can follow
  // the capability and the worker list once they load.
  const [chosenNodeId, setChosenNodeId] = useState<string | null>(null)
  const [clusterMembers, setClusterMembers] = useState<ClusterMemberRequest[]>(
    []
  )

  const preset = useServiceTypePreset(serviceType)

  // Starting from a backup: the service is created, then the backup is
  // restored into it (see lib/create-from-backup.ts). `?from=backup` opens
  // the page with it chosen.
  const supportsRestore =
    serviceType !== null && RESTORABLE_SERVICE_TYPES.includes(serviceType)
  const [chosenStartFrom, setStartFrom] = useState<StartFrom>(
    searchParams.get('from') === 'backup' ? 'backup' : 'empty'
  )
  const startFrom: StartFrom = supportsRestore ? chosenStartFrom : 'empty'
  const [chosenRestoreSourceId, setRestoreSourceId] = useState<number>()
  const restoreSourceId =
    chosenRestoreSourceId ??
    (
      destinations.data?.find((source) => source.is_default) ??
      destinations.data?.[0]
    )?.id
  // The pick is kept with its engine and source. Choosing another source
  // clears it, and so does opening the page for another engine.
  const [restorePick, setRestorePick] = useState<{
    engine: string
    sourceId: number
    backup: SourceBackupEntry
  } | null>(null)
  if (restorePick && restorePick.engine !== serviceType) {
    setRestorePick(null)
  }
  const restoreBackup =
    restorePick &&
    restorePick.engine === serviceType &&
    restorePick.sourceId === restoreSourceId
      ? restorePick.backup
      : null
  // A service created for a restore that has not started yet (verification
  // dismissed): the restore is retried for it, never a second service.
  const [createdForRestore, setCreatedForRestore] =
    useState<RestoreTarget | null>(null)
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()

  // Standalone services can be placed on any active worker. PostgreSQL also
  // uses this list to configure its optional HA topology.
  const { data: nodesResponse } = useQuery({
    ...adminListNodesOptions(),
    enabled: !!serviceType,
  })
  const nodes = useMemo(
    () =>
      (nodesResponse?.nodes ?? []).filter(
        (n: NodeInfoResponse) => n.status === 'active' && n.role === 'worker'
      ),
    [nodesResponse]
  )
  const hasWorkerNodes = useMemo(() => nodes.length > 0, [nodes])
  const capability = useNodeCapability()
  const placement = useMemo(
    () =>
      standalonePlacement(
        chosenNodeId,
        capability.data?.local_workloads,
        nodes.map((node: NodeInfoResponse) => node.id)
      ),
    [chosenNodeId, capability.data?.local_workloads, nodes]
  )
  const standaloneNodeId = placement.value

  // When switching to cluster topology, pre-populate default members:
  //   - 1 monitor on the control plane (node_id = null)
  //   - 1 replica per active worker node, pinned to that node
  //
  // Operators can still tweak afterward, but the default lays out a
  // true-HA cluster with one data member per machine. We require at
  // least 2 replicas for a viable failover quorum; with 0 or 1 worker
  // nodes we fall back to the previous single-replica scaffold and
  // surface the warning blocks below.
  const selectTopology = (nextTopology: 'standalone' | 'cluster') => {
    setTopology(nextTopology)
    if (nextTopology === 'standalone') {
      setClusterMembers([])
      return
    }

    if (clusterMembers.length > 0 || !serviceType) return
    if (!DEFAULT_CLUSTER_ROLES[serviceType]) return

    // A control plane that runs no containers cannot hold the monitor.
    const monitorNodeId = placement.offerControlPlane
      ? null
      : (nodes[0]?.id ?? null)
    const seeded: ClusterMemberRequest[] = [
      { role: 'monitor', node_id: monitorNodeId },
      ...nodes.map((node) => ({ role: 'replica', node_id: node.id })),
    ]
    setClusterMembers(seeded)
  }

  useEffect(() => {
    setBreadcrumbs([
      { label: t('serviceCreate.databasesBreadcrumb'), href: '/storage' },
      { label: t('serviceCreate.title'), href: '/storage/create' },
    ])
  }, [setBreadcrumbs, t])

  // Fetch provider metadata for display
  const { data: providerMetadata } = useQuery({
    ...getProviderMetadataOptions({
      path: {
        service_type: serviceType || '',
      },
    }),
    enabled: !!serviceType,
  })

  // Fetch JSON Schema for the selected service type
  const {
    data: jsonSchema,
    isLoading: isLoadingSchema,
    isError: isSchemaError,
    refetch: refetchSchema,
  } = useQuery({
    ...getServiceTypeParametersOptions({
      path: {
        service_type: serviceType || '',
      },
      // The parameters depend on the storage engine picked in the preset.
      query: preset.backend ? { backend: preset.backend } : undefined,
    }),
    enabled: !!serviceType,
    // Keep the form on screen while the other engine's schema loads.
    placeholderData: keepPreviousData,
  })

  const creationDefaults = useMemo(
    () => serviceCreationDefaults(jsonSchema),
    [jsonSchema]
  )
  const serviceName = serviceNameOverride ?? creationDefaults?.name ?? ''

  const startRestoreMut = useMutation({
    ...startRestoreMutation(),
    retry: false,
  })

  // Every value the restore uses is the one submitted, carried in `target`,
  // never read from a later render.
  const startRestoreInto = (target: RestoreTarget) => {
    startRestoreMut.mutate(
      {
        path: { id: target.id },
        body: createFromBackupRestore(target.backup, target.sourceId),
      },
      {
        onSuccess: (run) => {
          queryClient.setQueryData(restoreRunQuery(run.id).queryKey, run)
          setCreatedForRestore(null)
          toast.success(t('serviceCreate.restore.startedToast'))
          navigate(restoreRunHref(target.id, run.id))
        },
        onError: (error, variables) => {
          if (handleSensitiveActionError(error, () => startRestoreInto(target)))
            return
          toast.error(t('serviceCreate.restore.startFailedTitle'), {
            description: restoreRequestFailure(
              error,
              'start',
              !!variables.body.backup_location,
              t
            ),
          })
          setCreatedForRestore(null)
          navigate(
            restoreSelectionHref(target.id, target.sourceId, target.backup)
          )
        },
      }
    )
  }

  const createServiceMut = useMutation({
    ...createServiceMutation(),
    meta: {
      errorTitle: t('serviceCreate.failedToCreate'),
    },
    onError: (error, _variables, _onMutateResult, context) => {
      const fallback = t('serviceCreate.error.chooseUniqueName')
      handleServiceCreateError(
        error,
        context,
        (message) => {
          setNameError(
            message === fallback
              ? { kind: 'key', key: 'serviceCreate.error.chooseUniqueName' }
              : { kind: 'server', message }
          )
          nameInput.current?.focus()
        },
        t
      )
    },
  })
  const submitting = createServiceMut.isPending || startRestoreMut.isPending

  const handleSubmit = async (
    parameterValues: Record<string, string | null | number>
  ) => {
    if (!serviceName.trim()) {
      toast.error(t('serviceCreate.form.serviceNameRequired'))
      return
    }
    if (!serviceType) {
      toast.error(t('serviceCreate.error.selectSupportedType'))
      return
    }
    if (createdForRestore) {
      startRestoreInto(createdForRestore)
      return
    }
    if (startFrom === 'backup' && !restoreBackup) {
      toast.error(t('serviceCreate.error.chooseBackupToRestore'))
      return
    }
    if (topology === 'standalone' && standaloneNodeId === null) {
      // Never fall back to another machine than the one chosen.
      toast.error(
        placement.chosenUnavailable
          ? t('serviceCreate.error.chosenMachineUnavailableNode')
          : t('serviceCreate.error.chooseMachineService')
      )
      return
    }

    // Keep numbers as numbers, convert null to empty strings
    const cleanedParameters: Record<string, any> = {}
    Object.entries(parameterValues).forEach(([key, value]) => {
      if (value === null) {
        cleanedParameters[key] = ''
      } else {
        // Keep the original type (string or number)
        cleanedParameters[key] = value
      }
    })

    // For cluster topology, remove standalone-only params so the backend uses HA defaults
    if (topology === 'cluster') {
      delete cleanedParameters['docker_image']
      delete cleanedParameters['host']
      delete cleanedParameters['port']
    }

    // What was submitted: the choices on screen may change while the service
    // is being created.
    const submittedBackup = startFrom === 'backup' ? restoreBackup : null
    const submittedSourceId = restoreSourceId
    const submittedDestination = backupDestination

    let data
    try {
      data = await createServiceMut.mutateAsync({
        body: {
          service_type: serviceType,
          name: serviceName,
          parameters: cleanedParameters,
          ...serviceProjectLink(projectId),
          ...(topology === 'standalone' && {
            node_id: placementNodeId(standaloneNodeId),
          }),
          ...(topology === 'cluster' && {
            topology: 'cluster',
            members: clusterMembers,
          }),
        },
      })
    } catch {
      // Reported by the mutation's onError.
      return
    }

    if (submittedBackup && submittedSourceId !== undefined) {
      const target: RestoreTarget = {
        id: data.id,
        name: data.name,
        backup: submittedBackup,
        sourceId: submittedSourceId,
      }
      setCreatedForRestore(target)
      startRestoreInto(target)
      return
    }
    if (data.status === 'creating') {
      toast.success(t('serviceCreate.clusterCreationStarted'))
    } else {
      toast.success(t('serviceCreate.createdSuccessfully'))
    }
    navigate(creationBackupHref(data.id, submittedDestination))
  }

  const { data: providers, isLoading: isLoadingProviders } = useQuery({
    ...getProvidersMetadataOptions(),
    enabled: !serviceType,
  })

  const normalizedRequestedType = requestedServiceType?.toLowerCase() ?? ''
  if (
    !serviceType &&
    REMOVED_MANAGED_SERVICE_TYPES.has(normalizedRequestedType)
  ) {
    return (
      <div className="flex-1 overflow-auto">
        <div className="w-full max-w-2xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <Link to="/storage">
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              {t('serviceCreate.backToDatabases')}
            </Button>
          </Link>

          <Card>
            <CardHeader>
              <CardTitle>
                {isZh
                  ? '托管对象存储 / KV 已从 Web.Casa 2.0 移除'
                  : 'Managed S3 / RustFS / KV is not included in Web.Casa 2.0'}
              </CardTitle>
              <CardDescription>
                {isZh
                  ? '为了保持单机部署轻量可靠，Web.Casa 2.0 不再内置托管 S3 / RustFS / Blob / KV 容器。如需为数据库配置 S3 兼容备份存储（如 Cloudflare R2、AWS S3、阿里云 OSS、自建 MinIO/RustFS），请前往备份中心添加外部 S3 存储源；如需键值缓存，请创建 Redis 或 Valkey。'
                  : 'To keep Web.Casa 2.0 lean and reliable, managed S3 / RustFS / Blob / KV containers have been removed. To configure S3-compatible backup storage (Cloudflare R2, AWS S3, or self-hosted MinIO/RustFS), add an external S3 source in Backups. For key-value caching, create a Redis or Valkey service.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/backups">
                  {isZh ? '配置外部 S3 备份源' : 'Configure external S3 backup source'}
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/storage/create">
                  {isZh ? '选择托管数据库' : 'Choose a managed database'}
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  if (!serviceType) {
    return (
      <div className="flex-1 overflow-auto">
        <div className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <div className="space-y-1">
            <Link to="/storage">
              <Button variant="ghost" size="sm" className="gap-2 -ml-2 mb-2">
                <ArrowLeft className="h-4 w-4" />
                {t('serviceCreate.backToDatabases')}
              </Button>
            </Link>
            <PageHeader
              title={t('serviceCreate.title')}
              description={t('serviceCreate.chooseTypeToStart')}
            />
          </div>
          {isLoadingProviders ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => (
                <div
                  key={i}
                  className="h-24 bg-muted animate-pulse rounded-lg"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {providers?.map((provider) => (
                <button
                  key={provider.service_type}
                  type="button"
                  onClick={() =>
                    navigate(
                      serviceCreateHref(provider.service_type, projectId)
                    )
                  }
                  className="flex items-center gap-4 rounded-lg border p-4 text-left hover:bg-accent transition-colors"
                >
                  <div
                    className="flex items-center justify-center rounded-md p-2 shrink-0"
                    style={{ backgroundColor: provider.color }}
                  >
                    <img
                      src={provider.icon_url}
                      alt={provider.display_name}
                      width={28}
                      height={28}
                      className="brightness-0 invert"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium">{provider.display_name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {localizeProviderDescription(
                        provider.service_type,
                        provider.description,
                        t
                      )}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  if (isLoadingSchema) {
    return (
      <div className="flex-1 overflow-auto">
        <div className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <div className="space-y-4">
            <div className="h-8 w-1/3 bg-muted animate-pulse rounded" />
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="h-4 w-1/4 bg-muted animate-pulse rounded" />
                  <div className="h-10 bg-muted animate-pulse rounded" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (isSchemaError || !jsonSchema) {
    return (
      <div className="flex-1 overflow-auto">
        <div className="w-full max-w-2xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <Link to="/storage/create">
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              {t('serviceCreate.backToDatabases')}
            </Button>
          </Link>
          <Alert variant="destructive">
            <AlertTitle>
              {isZh
                ? '无法加载该数据库的配置表单'
                : 'Unable to load configuration schema'}
            </AlertTitle>
            <AlertDescription className="mt-2 space-y-3">
              <p>
                {isZh
                  ? '获取服务参数定义失败，请检查后端服务状态后重试，或返回重新选择数据库类型。'
                  : 'Failed to load service parameters from the server. Check backend availability and retry, or return to pick another database.'}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => refetchSchema()}
              >
                {isZh ? '重试加载' : 'Retry'}
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Header with provider info */}
        <div className="space-y-4">
          <Link to="/storage">
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              {t('serviceCreate.backToDatabases')}
            </Button>
          </Link>

          {providerMetadata && (
            <div className="flex items-center gap-4">
              <div
                className="flex items-center justify-center rounded-md p-3"
                style={{ backgroundColor: providerMetadata.color }}
              >
                <img
                  src={providerMetadata.icon_url}
                  alt={t('serviceCreate.providerLogoAlt', {
                    name: providerMetadata.display_name,
                  })}
                  width={40}
                  height={40}
                  className="rounded-md brightness-0 invert"
                />
              </div>
              <PageHeader
                className="min-w-0 flex-1"
                title={t('serviceCreate.createServiceTitle', {
                  name: providerMetadata.display_name,
                })}
                description={localizeProviderDescription(
                  providerMetadata.service_type,
                  providerMetadata.description,
                  t
                )}
              />
            </div>
          )}
        </div>

        {projectId !== null && (
          <Alert>
            <Link2 className="size-4" />
            <AlertTitle>
              {t('serviceCreate.createAndLinkTitle', {
                name:
                  projectQuery.data?.name ??
                  t('serviceCreate.serviceFallback', { id: projectId }),
              })}
            </AlertTitle>
            <AlertDescription>
              {createAndLinkDescription(serviceType ?? '', t)}
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <Label htmlFor="serviceName">
            {t('serviceCreate.serviceNameLabel')}
            <span className="text-destructive ml-1">*</span>
          </Label>
          <Input
            id="serviceName"
            ref={nameInput}
            value={serviceName}
            onChange={(e) => {
              setServiceNameOverride(e.target.value)
              setNameError(null)
            }}
            placeholder={`my-${serviceType}`}
            disabled={createdForRestore !== null}
            aria-invalid={!!resolvedNameError || !serviceName.trim()}
            aria-describedby="serviceName-description"
          />
          {resolvedNameError ? (
            <p
              id="serviceName-description"
              role="alert"
              className="text-sm text-destructive"
            >
              {resolvedNameError}
            </p>
          ) : !serviceName.trim() ? (
            <p
              id="serviceName-description"
              className="text-sm text-destructive"
            >
              {t('serviceCreate.form.serviceNameRequired')}
            </p>
          ) : null}
        </div>

        {supportsRestore && (
          <StartFromChoice
            value={startFrom}
            disabled={submitting || createdForRestore !== null}
            onChange={(next) => {
              setStartFrom(next)
              if (next === 'backup') {
                // A restore lands on one server; the backup schedule is
                // set up from the service page once its data is back.
                selectTopology('standalone')
                setBackupDestination('later')
              }
            }}
          />
        )}

        {startFrom === 'backup' && (
          <CreationBackupSource
            engine={serviceType}
            engineName={providerMetadata?.display_name ?? serviceType}
            sources={destinations}
            sourceId={restoreSourceId}
            onSourceChange={(id) => {
              setRestoreSourceId(id)
              setRestorePick(null)
            }}
            disabled={submitting || createdForRestore !== null}
            selected={restoreBackup}
            onSelect={(backup) =>
              restoreSourceId !== undefined &&
              setRestorePick({
                engine: serviceType,
                sourceId: restoreSourceId,
                backup,
              })
            }
          />
        )}

        {createdForRestore && (
          <Alert>
            <AlertTitle>
              {t('serviceCreate.restore.pendingTitle', {
                name: createdForRestore.name,
              })}
            </AlertTitle>
            <AlertDescription>
              {t('serviceCreate.restore.pendingPrefix')}{' '}
              <Link
                to={`/storage/${createdForRestore.id}/restore`}
                className="underline"
              >
                {t('serviceCreate.restore.pendingLink')}
              </Link>
              {t('serviceCreate.restore.pendingSuffix')}
            </AlertDescription>
          </Alert>
        )}

        {/* Type-specific preset (version/engine pills) */}
        {topology === 'standalone' && preset.ui}

        {topology === 'standalone' &&
          placement.chosenUnavailable &&
          !placement.noTarget && (
            <Alert variant="destructive">
              <AlertTitle>
                {t('serviceCreate.placement.chosenUnavailableTitle')}
              </AlertTitle>
              <AlertDescription>
                {t('serviceCreate.placement.chosenUnavailableDescription')}
              </AlertDescription>
            </Alert>
          )}
        {topology === 'standalone' && placement.noTarget && (
          <Alert variant="destructive">
            <AlertTitle>
              {t('serviceCreate.placement.noTargetServiceTitle')}
            </AlertTitle>
            <AlertDescription>
              {t('serviceCreate.placement.noTargetPrefix')}{' '}
              <Link to="/servers/ssh" className="underline">
                {t('serviceCreate.placement.joinWorkerLink')}
              </Link>{' '}
              {t('serviceCreate.placement.noTargetSuffix')}
            </AlertDescription>
          </Alert>
        )}

        <ServicePreviewCard
          serviceName={serviceName}
          serviceType={serviceType}
          topology={supportsCluster ? topology : 'standalone'}
          schema={jsonSchema as any}
          dockerImageOverride={preset.overrides.docker_image}
          presetOwnsImage={preset.ownedFields.includes('docker_image')}
          nodeLabel={
            topology === 'cluster'
              ? null
              : standaloneNodeId === CONTROL_PLANE_PLACEMENT
                ? t('serviceCreate.placement.controlPlane')
                : (nodes.find((node) => String(node.id) === standaloneNodeId)
                    ?.name ?? null)
          }
          backup={startFrom === 'backup' ? restoreBackup : undefined}
        />

        <JsonSchemaForm
          schema={jsonSchema as any}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/storage')}
          submitText={
            createdForRestore
              ? t('serviceCreate.restoreTheBackup')
              : startFrom === 'backup'
                ? t('serviceCreate.createAndRestore')
                : serviceName.trim()
                  ? t('serviceCreate.createNamed', {
                      name: serviceName.trim(),
                    })
                  : t('serviceCreate.createDatabase')
          }
          submitDisabled={
            (backupDestination !== 'later' &&
              !destinations.data?.some(
                (source) => String(source.id) === backupDestination
              )) ||
            !serviceName.trim() ||
            !!preset.error ||
            (startFrom === 'backup' && !restoreBackup) ||
            (topology === 'standalone' && standaloneNodeId === null)
          }
          isSubmitting={submitting}
          serviceType={serviceType}
          managedByTemps
          allFieldsAdvanced
          advancedLabel={t('serviceCreate.advancedSettings')}
          advancedContent={
            <AdvancedPlacement
              showTopology={
                supportsCluster && hasWorkerNodes && startFrom === 'empty'
              }
              topology={topology}
              onTopologyChange={selectTopology}
              clusterMembers={clusterMembers}
              onClusterMembersChange={setClusterMembers}
              nodes={nodes}
              serviceType={serviceType}
              standaloneNodeId={standaloneNodeId}
              onNodeChange={setChosenNodeId}
              offerControlPlane={placement.offerControlPlane}
              showClusterDnsNotice={
                hasWorkerNodes &&
                placementNeedsClusterDns(
                  topology === 'cluster'
                    ? {
                        topology: 'cluster',
                        memberNodeIds: clusterMembers.map((m) => m.node_id),
                      }
                    : {
                        topology: 'standalone',
                        nodeId: placementNodeId(standaloneNodeId),
                      }
                )
              }
              backups={
                startFrom === 'empty' ? (
                  <CreationBackupSetup
                    query={destinations}
                    destination={backupDestination}
                    onDestinationChange={setBackupDestination}
                  />
                ) : null
              }
            />
          }
          fieldOverrides={
            topology === 'standalone' ? preset.overrides : undefined
          }
          presetOwnedFields={
            topology === 'standalone' ? preset.ownedFields : undefined
          }
          hiddenFields={
            topology === 'cluster' ? ['host', 'port', 'docker_image'] : []
          }
        />
        {verificationDialog}
      </div>
    </div>
  )
}

const START_FROM_OPTIONS: {
  value: StartFrom
  labelKey: TranslationKey
  detailKey: TranslationKey
  icon: typeof Database
}[] = [
  {
    value: 'empty',
    labelKey: 'serviceCreate.startFrom.empty.label',
    detailKey: 'serviceCreate.startFrom.empty.detail',
    icon: Database,
  },
  {
    value: 'backup',
    labelKey: 'serviceCreate.startFrom.backup.label',
    detailKey: 'serviceCreate.startFrom.backup.detail',
    icon: ArchiveRestore,
  },
]

function StartFromChoice({
  value,
  disabled,
  onChange,
}: {
  value: StartFrom
  disabled: boolean
  onChange: (value: StartFrom) => void
}) {
  const { t } = useI18n()

  return (
    <div className="space-y-2">
      <Label id="start-from-label">{t('serviceCreate.startFrom.label')}</Label>
      <RadioGroup
        aria-labelledby="start-from-label"
        value={value}
        onValueChange={(next) => onChange(next as StartFrom)}
        disabled={disabled}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {START_FROM_OPTIONS.map((option) => {
          const Icon = option.icon
          const id = `start-from-${option.value}`
          return (
            <label
              key={option.value}
              htmlFor={id}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border-2 p-4 transition-colors has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 ${
                option.value === value
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-muted-foreground/50'
              }`}
            >
              <RadioGroupItem id={id} value={option.value} className="mt-0.5" />
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="space-y-1">
                <span className="block text-sm font-medium">
                  {t(option.labelKey)}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {t(option.detailKey)}
                </span>
              </span>
            </label>
          )
        })}
      </RadioGroup>
    </div>
  )
}

function AdvancedPlacement({
  showTopology,
  topology,
  onTopologyChange,
  clusterMembers,
  onClusterMembersChange,
  nodes,
  serviceType,
  standaloneNodeId,
  onNodeChange,
  offerControlPlane,
  showClusterDnsNotice,
  backups,
}: {
  showTopology: boolean
  topology: 'standalone' | 'cluster'
  onTopologyChange: (topology: 'standalone' | 'cluster') => void
  clusterMembers: ClusterMemberRequest[]
  onClusterMembersChange: (members: ClusterMemberRequest[]) => void
  nodes: NodeInfoResponse[]
  serviceType: ServiceTypeRoute
  standaloneNodeId: string | null
  onNodeChange: (nodeId: string) => void
  offerControlPlane: boolean
  showClusterDnsNotice: boolean
  backups: ReactNode
}) {
  const { t } = useI18n()

  return (
    <>
      {showTopology && (
        <div className="space-y-3">
          <Label>{t('serviceCreate.topology.label')}</Label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onTopologyChange('standalone')}
              className={`flex flex-col gap-1.5 rounded-lg border-2 p-4 text-left transition-colors ${
                topology === 'standalone'
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-muted-foreground/50'
              }`}
            >
              <span className="text-sm font-medium">
                {t('serviceCreate.topology.standalone.label')}
              </span>
              <span className="text-xs text-muted-foreground">
                {t('serviceCreate.topology.standalone.detail')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onTopologyChange('cluster')}
              className={`flex flex-col gap-1.5 rounded-lg border-2 p-4 text-left transition-colors ${
                topology === 'cluster'
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-muted-foreground/50'
              }`}
            >
              <span className="text-sm font-medium">
                {t('serviceCreate.topology.cluster.label')}
              </span>
              <span className="text-xs text-muted-foreground">
                {t('serviceCreate.topology.cluster.detail')}
              </span>
            </button>
          </div>
          {topology === 'cluster' && (
            <ClusterMemberConfig
              members={clusterMembers}
              onMembersChange={onClusterMembersChange}
              nodes={nodes}
              serviceType={serviceType}
            />
          )}
        </div>
      )}

      {topology === 'standalone' && (
        <div className="space-y-2">
          <Label htmlFor="deployment-node">
            {t('serviceCreate.placement.deploymentNode')}
          </Label>
          <Select
            value={standaloneNodeId ?? undefined}
            onValueChange={onNodeChange}
          >
            <SelectTrigger id="deployment-node">
              <SelectValue
                placeholder={t('serviceCreate.cluster.selectNode')}
              />
            </SelectTrigger>
            <SelectContent>
              {offerControlPlane && (
                <SelectItem value={CONTROL_PLANE_PLACEMENT}>
                  <div className="flex items-center gap-2">
                    <Server className="h-3 w-3" />
                    {t('serviceCreate.placement.controlPlane')}
                  </div>
                </SelectItem>
              )}
              {nodes.map((node) => (
                <SelectItem key={node.id} value={String(node.id)}>
                  <div className="flex items-center gap-2">
                    <Server className="h-3 w-3" />
                    {node.name}
                    <span className="text-muted-foreground text-xs">
                      ({node.private_address})
                    </span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {showClusterDnsNotice && (
        <ClusterDnsOffNotice
          title={t('serviceCreate.clusterDns.unreachableTitle')}
        >
          {topology === 'cluster'
            ? t('serviceCreate.clusterDns.clusterBody')
            : t('serviceCreate.clusterDns.standaloneBody')}
        </ClusterDnsOffNotice>
      )}

      {backups}
    </>
  )
}

interface ServicePreviewCardProps {
  serviceName: string
  serviceType: ServiceTypeRoute
  topology: 'standalone' | 'cluster'
  schema: {
    properties: Record<string, { default?: string | null }>
  } | null
  dockerImageOverride?: string
  presetOwnsImage?: boolean
  /** The machine it runs on; `null` when not decided or a cluster. */
  nodeLabel: string | null
  /** Starting from a backup: the one chosen, `null` while none is. */
  backup?: SourceBackupEntry | null
}

function ServicePreviewCard({
  serviceName,
  serviceType,
  topology,
  schema,
  dockerImageOverride,
  presetOwnsImage,
  nodeLabel,
  backup,
}: ServicePreviewCardProps) {
  const { t, formatDate } = useI18n()
  const displayName = serviceName.trim() || t('serviceCreate.preview.unnamed')
  let dockerImage: string | null
  if (topology === 'cluster' && serviceType === 'postgres') {
    // Must match DEFAULT_CLUSTER_IMAGE in
    // crates/webcasa-providers-postgres/src/postgres_cluster.rs.
    // Backend ignores this string — it's preview-only — but keep it
    // in sync so operators see what'll actually run.
    dockerImage = 'ghcr.io/web-casa/postgres-ha:18-bookworm-walg'
  } else if (presetOwnsImage) {
    // Preset owns the field — show what it resolved to, or a placeholder.
    dockerImage = dockerImageOverride || t('serviceCreate.preview.customNotSet')
  } else {
    dockerImage = schema?.properties?.docker_image?.default ?? null
  }

  const highlights: { label: string; value: string }[] = []
  if (backup !== undefined) {
    highlights.push({
      label: t('serviceCreate.preview.dataLabel'),
      value: backup
        ? t('serviceCreate.preview.backupValue', {
            name: backup.origin_service_name || backup.name,
            date: formatDate(backup.created_at, 'dateTimeSeconds'),
          })
        : t('serviceCreate.preview.chooseBackup'),
    })
  }
  if (nodeLabel) {
    highlights.push({
      label: t('serviceCreate.placement.runsOn'),
      value: nodeLabel,
    })
  }
  if (topology === 'cluster') {
    highlights.push({
      label: t('serviceCreate.topology.label'),
      value: t('serviceCreate.topology.cluster.label'),
    })
  }
  if (dockerImage) {
    highlights.push({
      label: t('serviceCreate.preview.imageLabel'),
      value: dockerImage,
    })
  }
  highlights.push({
    label: t('serviceCreate.preview.portLabel'),
    value: t('serviceCreate.preview.autoAssigned'),
  })
  highlights.push({
    label: t('serviceCreate.preview.passwordLabel'),
    value: t('serviceCreate.preview.autoGenerated'),
  })

  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <div className="flex items-start gap-3">
        <CheckCircle2 className="h-5 w-5 text-emerald-500 flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0 space-y-2">
          <div>
            <p className="text-sm">
              {t('serviceCreate.preview.willCreatePrefix')}{' '}
              <span className="font-mono font-medium">{displayName}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {t('serviceCreate.preview.changeHint')}
            </p>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs">
            {highlights.map((h) => (
              <div key={h.label} className="flex gap-1.5">
                <dt className="text-muted-foreground">
                  {t('serviceCreate.preview.labelColon', { label: h.label })}
                </dt>
                <dd className="font-mono truncate" title={h.value}>
                  {h.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  )
}
