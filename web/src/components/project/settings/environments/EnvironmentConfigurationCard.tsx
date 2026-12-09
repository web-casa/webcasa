// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { SettingsSection } from '@/components/ui/settings-section'
import {
  DEFAULT_STOP_TIMEOUT_SECONDS,
  hasStopTimeoutProblem,
  MAX_STOP_TIMEOUT_SECONDS,
  MIN_STOP_TIMEOUT_SECONDS,
  stopTimeoutProblem,
  stopTimeoutSeconds,
} from '@/lib/deployment-stop-timeout'

import {
  EnvironmentResponse,
  ProjectResponse,
  type LoadBalancingConfig,
} from '@/api/client'
import {
  updateEnvironmentSettingsMutation,
  adminListNodesOptions,
  listSshServersOptions,
} from '@/api/client/@tanstack/react-query.gen'
import type { NodeInfoResponse, SshServerView } from '@/api/client/types.gen'
import { BranchSelector } from '@/components/deployments/BranchSelector'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  buildPlacementPayload,
  isSshServerDeployable,
  targetSshServerIdToSelect,
  type TargetSshServerSelect,
} from '@/lib/environment-placement'
import { ComposePlacementPanel } from './ComposePlacementPanel'
import { projectHasGitRepo } from '@/lib/project-git'
import {
  environmentShieldModeToPayload,
  environmentShieldModeToSelect,
  exemptPathsToText,
  formatExemptPathsError,
  getShieldModes,
  parseExemptPathsText,
  shieldModeDescription,
  shieldModeLabel,
  validateExemptPathsError,
  type EnvironmentShieldModeSelect,
  type ExemptPathsValidationError,
} from '@/lib/shield'
import { nodeSchedulingRole, targetNodesHint } from '@/lib/node-role'
import { NodeRoleBadge } from '@/components/nodes/NodeRoleBadge'
import {
  buildLocationLabel,
  buildLocationToPayload,
  buildLocationToSelect,
  getBuildLocationLabels,
  type BuildLocationSelect,
} from '@/lib/build-location'
import { useI18n, type TranslateFn, type TranslationKey } from '@/i18n'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Clock,
  Cpu,
  Gauge,
  GitBranch,
  Hammer,
  KeyRound,
  Loader2,
  Moon,
  Network,
  Plus,
  Server,
  Shield,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router'
import { toast } from 'sonner'

interface EnvironmentConfigurationCardProps {
  project: ProjectResponse
  environment: EnvironmentResponse
  onUpdate: () => void
}

interface SecurityConfig {
  enabled?: boolean
  headers?: {
    preset?: string
    contentSecurityPolicy?: string
    xFrameOptions?: string
    strictTransportSecurity?: string
    referrerPolicy?: string
  }
  rateLimiting?: {
    maxRequestsPerMinute?: number
    maxRequestsPerHour?: number
    whitelistIps?: string[]
    blacklistIps?: string[]
  }
}

/** Select value for the tri-state environment HTTP→HTTPS redirect override. */
type ForceHttpsSelect = 'inherit' | 'always' | 'never'

/**
 * Map the environment's nullable `force_https` to the select value.
 * `null`/`undefined` → "inherit", which is NOT the same as "never": the proxy
 * default still redirects any host that has an active TLS certificate.
 */
function forceHttpsToSelect(
  value: boolean | null | undefined
): ForceHttpsSelect {
  if (value === true) return 'always'
  if (value === false) return 'never'
  return 'inherit'
}

/**
 * Map the select value back to the API payload. "inherit" sends `null` to clear
 * the override; "always"/"never" send the explicit boolean.
 */
function forceHttpsToPayload(value: ForceHttpsSelect): boolean | null {
  if (value === 'always') return true
  if (value === 'never') return false
  return null
}

function isValidHealthNumber(value: string, max: number): boolean {
  return (
    value.trim() !== '' &&
    Number.isInteger(Number(value)) &&
    Number(value) >= 1 &&
    Number(value) <= max
  )
}

function isValidProbePath(path: string): boolean {
  return (
    path === '' ||
    (path.startsWith('/') &&
      !path.startsWith('//') &&
      !path.includes('\\') &&
      !path.includes('#') &&
      new TextEncoder().encode(path).length <= 2048 &&
      !Array.from(path).some(
        (char) =>
          char.charCodeAt(0) < 32 ||
          (char.charCodeAt(0) >= 127 && char.charCodeAt(0) <= 159)
      ))
  )
}

function createHealthDraftSchema(t: TranslateFn) {
  const healthNumberDraft = (max: number) =>
    z
      .string()
      .refine(
        (value) => isValidHealthNumber(value, max),
        t('projectEnv.lb.err.wholeNumberRange', { max })
      )
  const probePathDraft = z
    .string()
    .refine(isValidProbePath, t('projectEnv.lb.err.probePath'))
  return z.object({
    path: probePathDraft,
    maxInFlightPerReplica: z.union([
      z.literal(''),
      healthNumberDraft(4294967295),
    ]),
    intervalSeconds: healthNumberDraft(3600),
    timeoutSeconds: healthNumberDraft(60),
    unhealthyThreshold: healthNumberDraft(100),
    healthyThreshold: healthNumberDraft(100),
  })
}

type HealthDrafts = z.infer<ReturnType<typeof createHealthDraftSchema>>

const HEALTH_DRAFT_FIELDS: ReadonlyArray<keyof HealthDrafts> = [
  'path',
  'maxInFlightPerReplica',
  'intervalSeconds',
  'timeoutSeconds',
  'unhealthyThreshold',
  'healthyThreshold',
]

function healthDraftValues(policy?: LoadBalancingConfig | null): HealthDrafts {
  const health = policy?.healthCheck
  return {
    path: health?.path ?? '',
    maxInFlightPerReplica: policy?.maxInFlightPerReplica?.toString() ?? '',
    intervalSeconds: String(health?.intervalSeconds ?? 2),
    timeoutSeconds: String(health?.timeoutSeconds ?? 2),
    unhealthyThreshold: String(health?.unhealthyThreshold ?? 3),
    healthyThreshold: String(health?.healthyThreshold ?? 2),
  }
}

export function EnvironmentConfigurationCard({
  project,
  environment,
  onUpdate,
}: EnvironmentConfigurationCardProps) {
  const { t, locale } = useI18n()
  const buildLocationLabels = getBuildLocationLabels(t)
  const shieldModes = getShieldModes(t)
  const healthResolver = useMemo(
    () => zodResolver(createHealthDraftSchema(t)),
    [t]
  )
  const healthForm = useForm<HealthDrafts>({
    resolver: healthResolver,
    mode: 'onChange',
    defaultValues: healthDraftValues(
      environment.deployment_config?.loadBalancing
    ),
  })
  const { reset: resetHealthForm, trigger: triggerHealthForm } = healthForm
  const healthErrorsRef = useRef(healthForm.formState.errors)
  useEffect(() => {
    healthErrorsRef.current = healthForm.formState.errors
  })
  useEffect(() => {
    const clientFields = HEALTH_DRAFT_FIELDS.filter((field) => {
      const err = healthErrorsRef.current[field]
      return err && err.type !== 'server' && err.type !== 'manual'
    })
    if (clientFields.length > 0) {
      void triggerHealthForm(clientFields)
    }
  }, [locale, triggerHealthForm])
  const nodesQuery = useQuery({
    ...adminListNodesOptions(),
  })
  const activeNodes: NodeInfoResponse[] =
    nodesQuery.data?.nodes?.filter((n) => n.status === 'active') ?? []

  const sshServersQuery = useQuery({
    ...listSshServersOptions({ query: { page: 1, page_size: 100 } }),
  })
  const sshServers: SshServerView[] = sshServersQuery.data?.items ?? []
  const deployableSshServers = sshServers.filter(isSshServerDeployable)

  // CPU is stored as microcores in the API/DB (1_000_000 = 1 core).
  // Convert to cores for display so users can type "1", "0.5", "2".
  const microToCores = (u?: number | null): string =>
    u != null ? (u / 1_000_000).toString() : ''

  const [formData, setFormData] = useState({
    loadBalancing: (environment.deployment_config?.loadBalancing ??
      null) as LoadBalancingConfig | null,
    preferredNodeIds:
      environment.deployment_config?.loadBalancing?.preferredNodeIds?.join(
        ', '
      ) ?? '',
    branch: environment.branch ?? '',
    cpu_request: microToCores(environment.deployment_config?.cpuRequest),
    cpu_limit: microToCores(environment.deployment_config?.cpuLimit),
    memory_request:
      environment.deployment_config?.memoryRequest?.toString() ?? '',
    memory_limit: environment.deployment_config?.memoryLimit?.toString() ?? '',
    replicas: environment.deployment_config?.replicas?.toString() ?? '1',
    // Shield mode: 'inherit' (null → the project's mode) or a mode of its
    // own. The API still writes the legacy attack_mode column to match.
    shield_mode: environmentShieldModeToSelect(environment.shield_mode),
    shield_exempt_paths: exemptPathsToText(environment.shield_exempt_paths),
    force_https: forceHttpsToSelect(environment.force_https),
    protected: environment.protected ?? false,
    anti_affinity: environment.deployment_config?.antiAffinity ?? true,
    build_location: buildLocationToSelect(
      environment.deployment_config?.buildLocation
    ),
    target_nodes: (environment.deployment_config?.targetNodes ??
      []) as number[],
    target_ssh_server_id: targetSshServerIdToSelect(
      environment.deployment_config?.targetSshServerId
    ),
    target_labels: (environment.deployment_config?.targetLabels ??
      {}) as Record<string, string>,
    automatic_deploy: environment.deployment_config?.automaticDeploy ?? true,
    on_demand: environment.deployment_config?.onDemand ?? false,
    idle_timeout_seconds:
      environment.deployment_config?.idleTimeoutSeconds?.toString() ?? '300',
    wake_timeout_seconds:
      environment.deployment_config?.wakeTimeoutSeconds?.toString() ?? '30',
    request_timeout_seconds:
      environment.deployment_config?.requestTimeoutSeconds?.toString() ?? '',
    stop_timeout_seconds:
      environment.deployment_config?.stopTimeoutSeconds?.toString() ?? '',
    sse_idle_timeout_seconds:
      environment.deployment_config?.sseIdleTimeoutSeconds?.toString() ?? '',
    websocket_idle_timeout_seconds:
      environment.deployment_config?.websocketIdleTimeoutSeconds?.toString() ??
      '',
    max_concurrent_connections:
      environment.deployment_config?.maxConcurrentConnections?.toString() ?? '',
    password_enabled:
      environment.deployment_config?.security?.passwordProtection?.enabled ??
      false,
    password: '',
    security: {
      enabled: environment.deployment_config?.security?.enabled ?? false,
      headers: {
        preset: environment.deployment_config?.security?.headers?.preset ?? '',
        contentSecurityPolicy:
          environment.deployment_config?.security?.headers
            ?.contentSecurityPolicy ?? '',
        xFrameOptions:
          environment.deployment_config?.security?.headers?.xFrameOptions ?? '',
        strictTransportSecurity:
          environment.deployment_config?.security?.headers
            ?.strictTransportSecurity ?? '',
        referrerPolicy:
          environment.deployment_config?.security?.headers?.referrerPolicy ??
          '',
      },
      rateLimiting: {
        maxRequestsPerMinute:
          environment.deployment_config?.security?.rateLimiting
            ?.maxRequestsPerMinute ?? undefined,
        maxRequestsPerHour:
          environment.deployment_config?.security?.rateLimiting
            ?.maxRequestsPerHour ?? undefined,
      },
    } as SecurityConfig,
  })

  const routingDirty = useRef({ policy: false, nodes: false })
  const routingRevision = useRef({ policy: 0, nodes: 0 })
  const environmentId = useRef(environment.id)
  const { loadBalancing, preferredNodeIds } = formData
  const setLoadBalancing = (value: LoadBalancingConfig | null) => {
    routingRevision.current.policy += 1
    routingDirty.current.policy = true
    setFormData((previous) => ({ ...previous, loadBalancing: value }))
  }
  const setPreferredNodeIds = (value: string) => {
    routingRevision.current.nodes += 1
    routingDirty.current.nodes = true
    setFormData((previous) => ({ ...previous, preferredNodeIds: value }))
  }

  // Label editing state
  const [newLabelKey, setNewLabelKey] = useState('')
  const [newLabelValue, setNewLabelValue] = useState('')
  const [exemptPathsError, setExemptPathsError] =
    useState<ExemptPathsValidationError | null>(null)
  const [stopTimeoutInvalid, setStopTimeoutInvalid] = useState(false)
  const exemptPathsErrorText = exemptPathsError
    ? formatExemptPathsError(exemptPathsError, t)
    : null
  const stopTimeoutErrorText = stopTimeoutInvalid
    ? stopTimeoutProblem(formData.stop_timeout_seconds, t)
    : null

  // Sync form data when environment changes
  useEffect(() => {
    const changedIdentity = environmentId.current !== environment.id
    if (changedIdentity) {
      environmentId.current = environment.id
      routingDirty.current = { policy: false, nodes: false }
      setExemptPathsError(null)
      setStopTimeoutInvalid(false)
    }
    resetHealthForm(
      healthDraftValues(environment.deployment_config?.loadBalancing),
      {
        keepDirtyValues: !changedIdentity,
      }
    )
    const dirty = { ...routingDirty.current }

    setFormData((previous) => ({
      loadBalancing: dirty.policy
        ? previous.loadBalancing
        : ((environment.deployment_config?.loadBalancing ??
            null) as LoadBalancingConfig | null),
      preferredNodeIds: dirty.nodes
        ? previous.preferredNodeIds
        : (environment.deployment_config?.loadBalancing?.preferredNodeIds?.join(
            ', '
          ) ?? ''),
      branch: environment.branch ?? '',
      cpu_request: microToCores(environment.deployment_config?.cpuRequest),
      cpu_limit: microToCores(environment.deployment_config?.cpuLimit),
      memory_request:
        environment.deployment_config?.memoryRequest?.toString() ?? '',
      memory_limit:
        environment.deployment_config?.memoryLimit?.toString() ?? '',
      replicas: environment.deployment_config?.replicas?.toString() ?? '1',
      shield_mode: environmentShieldModeToSelect(environment.shield_mode),
      shield_exempt_paths: exemptPathsToText(environment.shield_exempt_paths),
      force_https: forceHttpsToSelect(environment.force_https),
      protected: environment.protected ?? false,
      anti_affinity: environment.deployment_config?.antiAffinity ?? true,
      build_location: buildLocationToSelect(
        environment.deployment_config?.buildLocation
      ),
      target_nodes: (environment.deployment_config?.targetNodes ??
        []) as number[],
      target_ssh_server_id: targetSshServerIdToSelect(
        environment.deployment_config?.targetSshServerId
      ),
      target_labels: (environment.deployment_config?.targetLabels ??
        {}) as Record<string, string>,
      automatic_deploy: environment.deployment_config?.automaticDeploy ?? true,
      on_demand: environment.deployment_config?.onDemand ?? false,
      idle_timeout_seconds:
        environment.deployment_config?.idleTimeoutSeconds?.toString() ?? '300',
      wake_timeout_seconds:
        environment.deployment_config?.wakeTimeoutSeconds?.toString() ?? '30',
      request_timeout_seconds:
        environment.deployment_config?.requestTimeoutSeconds?.toString() ?? '',
      stop_timeout_seconds:
        environment.deployment_config?.stopTimeoutSeconds?.toString() ?? '',
      sse_idle_timeout_seconds:
        environment.deployment_config?.sseIdleTimeoutSeconds?.toString() ?? '',
      websocket_idle_timeout_seconds:
        environment.deployment_config?.websocketIdleTimeoutSeconds?.toString() ??
        '',
      max_concurrent_connections:
        environment.deployment_config?.maxConcurrentConnections?.toString() ??
        '',
      password_enabled:
        environment.deployment_config?.security?.passwordProtection?.enabled ??
        false,
      password: '',
      security: {
        enabled: environment.deployment_config?.security?.enabled ?? false,
        headers: {
          preset:
            environment.deployment_config?.security?.headers?.preset ?? '',
          contentSecurityPolicy:
            environment.deployment_config?.security?.headers
              ?.contentSecurityPolicy ?? '',
          xFrameOptions:
            environment.deployment_config?.security?.headers?.xFrameOptions ??
            '',
          strictTransportSecurity:
            environment.deployment_config?.security?.headers
              ?.strictTransportSecurity ?? '',
          referrerPolicy:
            environment.deployment_config?.security?.headers?.referrerPolicy ??
            '',
        },
        rateLimiting: {
          maxRequestsPerMinute:
            environment.deployment_config?.security?.rateLimiting
              ?.maxRequestsPerMinute ?? undefined,
          maxRequestsPerHour:
            environment.deployment_config?.security?.rateLimiting
              ?.maxRequestsPerHour ?? undefined,
        },
      } as SecurityConfig,
    }))
  }, [environment, resetHealthForm])

  const updateEnvironmentSettings = useMutation({
    ...updateEnvironmentSettingsMutation(),
    meta: {
      errorTitle: t('projectEnv.config.updateErrorTitle'),
    },
    onMutate: () => ({
      environmentId: environmentId.current,
      revision: { ...routingRevision.current },
      healthDrafts: healthForm.getValues(),
    }),
    onSuccess: (updated, _variables, submitted) => {
      if (submitted?.environmentId === environmentId.current) {
        for (const field of ['policy', 'nodes'] as const) {
          if (routingRevision.current[field] === submitted.revision[field]) {
            routingDirty.current[field] = false
          }
        }
        const current = healthForm.getValues()
        for (const field of Object.keys(current) as Array<keyof HealthDrafts>) {
          // The successful write is the new baseline, even if a pending edit
          // returned to the previous default (which RHF considered clean).
          healthForm.resetField(field, {
            defaultValue: submitted.healthDrafts[field],
          })
          if (current[field] !== submitted.healthDrafts[field]) {
            healthForm.setValue(field, current[field], { shouldDirty: true })
          }
        }
      }
      toast.success(t('projectEnv.config.updateSuccessToast'))
      if (updated.placement_warning) {
        toast.warning(updated.placement_warning)
      }
      onUpdate()
    },
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    let routing = loadBalancing
    if (routing) {
      if (!(await healthForm.trigger())) return
      const drafts = healthForm.getValues()
      routing = {
        ...routing,
        maxInFlightPerReplica:
          drafts.maxInFlightPerReplica === ''
            ? null
            : Number(drafts.maxInFlightPerReplica),
        healthCheck: {
          ...defaultLoadBalancing.healthCheck!,
          ...routing.healthCheck,
          path: drafts.path || null,
          intervalSeconds: Number(drafts.intervalSeconds),
          timeoutSeconds: Number(drafts.timeoutSeconds),
          unhealthyThreshold: Number(drafts.unhealthyThreshold),
          healthyThreshold: Number(drafts.healthyThreshold),
        },
      }
    }
    if (routing?.strategy === 'preferred_nodes') {
      const ids = preferredNodeIds
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map(Number)
      if (
        ids.length > 100 ||
        new Set(ids).size !== ids.length ||
        !ids.every((n) => Number.isInteger(n) && n >= 0 && n <= 2147483647)
      ) {
        toast.error(t('projectEnv.lb.err.preferredNodeIds'))
        return
      }
      routing = { ...routing, preferredNodeIds: ids }
    }

    const exemptPaths = parseExemptPathsText(formData.shield_exempt_paths)
    const exemptProblem = validateExemptPathsError(exemptPaths)
    setExemptPathsError(exemptProblem)
    if (exemptProblem) return
    const stopTimeoutHasProblem = hasStopTimeoutProblem(
      formData.stop_timeout_seconds
    )
    setStopTimeoutInvalid(stopTimeoutHasProblem)
    if (stopTimeoutHasProblem) {
      const stopTimeoutMessage = stopTimeoutProblem(
        formData.stop_timeout_seconds,
        t
      )
      toast.error(t('projectEnv.stopTimeout.checkToastTitle'), {
        description: stopTimeoutMessage ?? undefined,
      })
      return
    }

    updateEnvironmentSettings.mutateAsync({
      path: {
        project_id: project.id,
        env_id: environment.id,
      },
      body: {
        branch: formData.branch.trim() !== '' ? formData.branch : null,
        cpu_request: formData.cpu_request
          ? Math.round(parseFloat(formData.cpu_request) * 1_000_000)
          : null,
        cpu_limit: formData.cpu_limit
          ? Math.round(parseFloat(formData.cpu_limit) * 1_000_000)
          : null,
        memory_request: formData.memory_request
          ? parseInt(formData.memory_request)
          : null,
        memory_limit: formData.memory_limit
          ? parseInt(formData.memory_limit)
          : null,
        load_balancing: routing,
        replicas: formData.replicas ? parseInt(formData.replicas) : null,
        // Exposed port is managed by EnvironmentPortOverrideCard under
        // Build & Deploy → Deploy, not this form — omit it so submitting
        // the rest of this form never clobbers that override.
        protected: formData.protected,
        automatic_deploy: formData.automatic_deploy,
        // null clears the override so the environment follows the project.
        shield_mode: environmentShieldModeToPayload(formData.shield_mode),
        shield_exempt_paths: exemptPaths,
        // Tri-state: null clears the override (inherit the proxy's
        // certificate-driven default), true/false force it.
        force_https: forceHttpsToPayload(formData.force_https),
        anti_affinity: formData.anti_affinity,
        // Tri-state: null clears the override (follow the project).
        build_location: buildLocationToPayload(formData.build_location),
        ...buildPlacementPayload({
          targetSshServer: formData.target_ssh_server_id,
          targetNodes: formData.target_nodes,
          targetLabels: formData.target_labels,
        }),
        on_demand: formData.on_demand,
        idle_timeout_seconds: formData.idle_timeout_seconds
          ? parseInt(formData.idle_timeout_seconds)
          : null,
        wake_timeout_seconds: formData.wake_timeout_seconds
          ? parseInt(formData.wake_timeout_seconds)
          : null,
        // Empty string clears the override (inherit the project/global
        // default, which itself defaults to "no timeout"). "0" is a valid,
        // distinct override meaning "explicitly no timeout for this
        // environment." Any nonzero value is clamped server-side to the
        // operator's global hard ceiling regardless of what's set here.
        request_timeout_seconds: formData.request_timeout_seconds
          ? parseInt(formData.request_timeout_seconds)
          : null,
        sse_idle_timeout_seconds: formData.sse_idle_timeout_seconds
          ? parseInt(formData.sse_idle_timeout_seconds)
          : null,
        websocket_idle_timeout_seconds: formData.websocket_idle_timeout_seconds
          ? parseInt(formData.websocket_idle_timeout_seconds)
          : null,
        // Same semantics as the timeout overrides above: empty string clears
        // the override (inherit service/global default, itself unlimited by
        // default), "0" is a valid, distinct override meaning "explicitly
        // unlimited for this environment."
        // Blank sends null, which clears the override so the environment
        // follows the project (or the 10-second default).
        stop_timeout_seconds: stopTimeoutSeconds(formData.stop_timeout_seconds),
        max_concurrent_connections: formData.max_concurrent_connections
          ? parseInt(formData.max_concurrent_connections)
          : null,
        security: formData.security,
        password: formData.password_enabled
          ? formData.password || null
          : formData.password_enabled === false &&
              environment.deployment_config?.security?.passwordProtection
                ?.enabled
            ? ''
            : null,
      },
    })
  }

  const hasGitRepo = projectHasGitRepo(project)
  const isComposeProject = project.preset === 'docker-compose'
  const composePlacementPanel = (
    <ComposePlacementPanel
      projectId={project.id}
      environmentId={environment.id}
      nodes={activeNodes}
      nodesLoaded={nodesQuery.isSuccess}
      nodesError={nodesQuery.error}
      onRetryNodes={() => void nodesQuery.refetch()}
      sshServers={deployableSshServers}
      sshServersLoaded={sshServersQuery.isSuccess || sshServersQuery.isError}
    />
  )

  return (
    <form onSubmit={handleSubmit}>
      <div className="space-y-3">
        {/* Git Configuration Section — only for projects that deploy from
                Git. A static-files, uploaded-source or Docker-image service has
                no branch to deploy from and no repository to push to, so both
                controls here are inapplicable rather than unconfigured. */}
        {hasGitRepo && (
          <SettingsSection
            id="setting-environment-git"
            title={t('projectEnv.git.title')}
            icon={GitBranch}
          >
            <div>
              <Label>{t('projectEnv.git.branchName')}</Label>
              <div className="mt-2">
                <BranchSelector
                  repoOwner={project.repo_owner || ''}
                  repoName={project.repo_name || ''}
                  connectionId={project.git_provider_connection_id || 0}
                  defaultBranch={project.main_branch}
                  value={formData.branch}
                  onChange={(branch) =>
                    setFormData((prev) => ({ ...prev, branch }))
                  }
                />
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {t('projectEnv.git.branchHelp')}
              </p>
            </div>

            {/* Deploy on push toggle */}
            <div className="flex items-start sm:items-center gap-3 p-3 border rounded-lg mt-4">
              <div className="flex-1 min-w-0">
                <Label
                  htmlFor="env-automatic-deploy"
                  className="text-sm font-medium"
                >
                  {t('projectEnv.git.deployOnPush')}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t('projectEnv.git.deployOnPushDesc')}
                </p>
              </div>
              <Switch
                id="env-automatic-deploy"
                checked={formData.automatic_deploy}
                onCheckedChange={(checked) =>
                  setFormData((prev) => ({
                    ...prev,
                    automatic_deploy: checked,
                  }))
                }
              />
            </div>
          </SettingsSection>
        )}

        {/* CPU Resources */}
        <SettingsSection
          id="setting-environment-resources"
          title={t('projectEnv.resources.title')}
          icon={Cpu}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="text-sm font-medium">
                {t('projectEnv.resources.cpuHeading')}
              </h3>
              <div className="space-y-4">
                <div>
                  <Label>{t('projectEnv.resources.cpuRequest')}</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0.01"
                    value={formData.cpu_request}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        cpu_request: e.target.value,
                      }))
                    }
                    placeholder={t(
                      'projectEnv.resources.cpuRequestPlaceholder'
                    )}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('projectEnv.resources.cpuRequestHelp')}
                  </p>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label>{t('projectEnv.resources.cpuLimit')}</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-auto px-1 py-0 text-xs text-muted-foreground"
                      disabled={formData.cpu_limit === ''}
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, cpu_limit: '' }))
                      }
                    >
                      {t('projectEnv.resources.noLimit')}
                    </Button>
                  </div>
                  <Input
                    type="number"
                    step="any"
                    min="0.01"
                    value={formData.cpu_limit}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        cpu_limit: e.target.value,
                      }))
                    }
                    placeholder={t('projectEnv.resources.noLimit')}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('projectEnv.resources.cpuLimitHelp')}
                  </p>
                </div>
              </div>
            </div>

            {/* Memory Resources */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium">
                {t('projectEnv.resources.memoryHeading')}
              </h3>
              <div className="space-y-4">
                <div>
                  <Label>{t('projectEnv.resources.memoryRequest')}</Label>
                  <Input
                    type="number"
                    value={formData.memory_request}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        memory_request: e.target.value,
                      }))
                    }
                    placeholder={t(
                      'projectEnv.resources.memoryRequestPlaceholder'
                    )}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('projectEnv.resources.memoryRequestHelp')}
                  </p>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label>{t('projectEnv.resources.memoryLimit')}</Label>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-auto px-1 py-0 text-xs text-muted-foreground"
                        disabled={formData.memory_limit === ''}
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            memory_limit: '',
                          }))
                        }
                      >
                        {t('projectEnv.resources.useDefault')}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-auto px-1 py-0 text-xs text-muted-foreground"
                        disabled={formData.memory_limit === '0'}
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            memory_limit: '0',
                          }))
                        }
                      >
                        {t('projectEnv.resources.uncapped')}
                      </Button>
                    </div>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    value={formData.memory_limit}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        memory_limit: e.target.value,
                      }))
                    }
                    placeholder={t('projectEnv.resources.useDefault')}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('projectEnv.resources.memoryLimitHelpBefore')}{' '}
                    <code>0</code> (
                    <strong>{t('projectEnv.resources.uncapped')}</strong>){' '}
                    {t('projectEnv.resources.memoryLimitHelpAfter')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </SettingsSection>

        {/* Scaling & Network */}
        <SettingsSection
          id="setting-environment-scaling"
          title={t('projectEnv.scaling.title')}
          icon={Network}
        >
          <LoadBalancingFields
            value={loadBalancing}
            healthForm={healthForm}
            onChange={setLoadBalancing}
            preferredNodeIds={preferredNodeIds}
            onPreferredNodeIdsChange={setPreferredNodeIds}
            id={String(environment.id)}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <Label>{t('projectEnv.scaling.replicas')}</Label>
              <Input
                type="number"
                min="1"
                value={formData.replicas}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    replicas: e.target.value,
                  }))
                }
                placeholder={t('projectEnv.scaling.replicasPlaceholder')}
              />
              <p className="text-xs text-muted-foreground mt-1">
                {t('projectEnv.scaling.replicasHelp')}
              </p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            {t('projectEnv.scaling.exposedPortBefore')}{' '}
            <strong>{t('projectEnv.scaling.exposedPortLocation')}</strong>
            {t('projectEnv.scaling.exposedPortAfter')}
          </p>
        </SettingsSection>

        {/* On-Demand (Scale-to-Zero) */}
        <SettingsSection
          id="setting-environment-scale-to-zero"
          title={t('projectEnv.scaleToZero.title')}
          icon={Moon}
        >
          <div className="space-y-4">
            <div className="flex items-start sm:items-center gap-3 p-3 border rounded-lg">
              <div className="flex-1 min-w-0">
                <Label htmlFor="env-on-demand" className="text-sm font-medium">
                  {t('projectEnv.scaleToZero.enable')}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t('projectEnv.scaleToZero.enableDesc')}
                </p>
              </div>
              <Switch
                id="env-on-demand"
                checked={formData.on_demand}
                onCheckedChange={(checked) =>
                  setFormData((prev) => ({
                    ...prev,
                    on_demand: checked,
                  }))
                }
              />
            </div>

            {formData.on_demand && (
              <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
                <div>
                  <Label>{t('projectEnv.scaleToZero.idleTimeout')}</Label>
                  <Input
                    type="number"
                    min="60"
                    max="86400"
                    value={formData.idle_timeout_seconds}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        idle_timeout_seconds: e.target.value,
                      }))
                    }
                    placeholder="300"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('projectEnv.scaleToZero.idleTimeoutHelp')}
                  </p>
                </div>
                <div>
                  <Label>{t('projectEnv.scaleToZero.wakeTimeout')}</Label>
                  <Input
                    type="number"
                    min="5"
                    max="120"
                    value={formData.wake_timeout_seconds}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        wake_timeout_seconds: e.target.value,
                      }))
                    }
                    placeholder="30"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('projectEnv.scaleToZero.wakeTimeoutHelp')}
                  </p>
                </div>
                {environment.sleeping && (
                  <div className="flex items-center gap-2 p-2 rounded-md bg-yellow-500/10 border border-yellow-500/20 text-yellow-700 dark:text-yellow-400 text-xs">
                    <Moon className="h-3.5 w-3.5" />
                    {t('projectEnv.scaleToZero.sleepingNotice')}
                  </div>
                )}
              </div>
            )}
          </div>
        </SettingsSection>

        {/* Request Timeouts */}
        <SettingsSection
          id="setting-environment-timeouts"
          title={t('projectEnv.timeouts.title')}
          icon={Clock}
        >
          <p className="text-xs text-muted-foreground mb-4">
            {t('projectEnv.timeouts.description')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label>{t('projectEnv.timeouts.regularHttp')}</Label>
              <Input
                type="number"
                min="0"
                max="86400"
                value={formData.request_timeout_seconds}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    request_timeout_seconds: e.target.value,
                  }))
                }
                placeholder={t('projectEnv.inherit')}
              />
            </div>
            <div>
              <Label>{t('projectEnv.timeouts.sseIdle')}</Label>
              <Input
                type="number"
                min="0"
                max="86400"
                value={formData.sse_idle_timeout_seconds}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    sse_idle_timeout_seconds: e.target.value,
                  }))
                }
                placeholder={t('projectEnv.inherit')}
              />
            </div>
            <div>
              <Label>{t('projectEnv.timeouts.wsIdle')}</Label>
              <Input
                type="number"
                min="0"
                max="86400"
                value={formData.websocket_idle_timeout_seconds}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    websocket_idle_timeout_seconds: e.target.value,
                  }))
                }
                placeholder={t('projectEnv.inherit')}
              />
            </div>
          </div>
        </SettingsSection>

        <SettingsSection
          id="setting-environment-stop-timeout"
          title={t('projectEnv.stopTimeout.title')}
          icon={Clock}
        >
          <p className="text-xs text-muted-foreground mb-4">
            {t('projectEnv.stopTimeout.description', {
              seconds: DEFAULT_STOP_TIMEOUT_SECONDS,
            })}
          </p>
          <div className="w-full sm:w-[200px]">
            <Label htmlFor="environment-stop-timeout">
              {t('projectEnv.stopTimeout.secondsLabel')}
            </Label>
            <Input
              id="environment-stop-timeout"
              type="number"
              min={MIN_STOP_TIMEOUT_SECONDS}
              max={MAX_STOP_TIMEOUT_SECONDS}
              value={formData.stop_timeout_seconds}
              aria-invalid={stopTimeoutErrorText !== null}
              onChange={(e) => {
                setStopTimeoutInvalid(false)
                setFormData((prev) => ({
                  ...prev,
                  stop_timeout_seconds: e.target.value,
                }))
              }}
              placeholder={t('projectEnv.inherit')}
            />
            {stopTimeoutErrorText && (
              <p className="mt-1 text-xs text-destructive">
                {stopTimeoutErrorText}
              </p>
            )}
          </div>
        </SettingsSection>

        {/* Concurrent Connection Limit */}
        <SettingsSection
          id="setting-environment-connection-limits"
          title={t('projectEnv.connectionLimits.title')}
          icon={Gauge}
        >
          <p className="text-xs text-muted-foreground mb-4">
            {t('projectEnv.connectionLimits.description')}
          </p>
          <div className="max-w-xs">
            <Label>{t('projectEnv.connectionLimits.maxLabel')}</Label>
            <Input
              type="number"
              min="0"
              value={formData.max_concurrent_connections}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  max_concurrent_connections: e.target.value,
                }))
              }
              placeholder={t('projectEnv.inherit')}
            />
          </div>
        </SettingsSection>

        {/* Build location: always visible so operators learn builds can
            move off the control plane, even before a worker has joined. */}
        <SettingsSection
          id="setting-environment-builds"
          title={t('projectEnv.builds.title')}
          icon={Hammer}
        >
          <div className="space-y-2">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex-1 min-w-0">
                <Label className="text-sm font-medium">
                  {t('projectEnv.builds.locationLabel')}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t('projectEnv.builds.locationDesc')}
                </p>
              </div>
              <Select
                value={formData.build_location}
                onValueChange={(value) =>
                  setFormData((prev) => ({
                    ...prev,
                    build_location: value as BuildLocationSelect,
                  }))
                }
              >
                <SelectTrigger className="w-full sm:w-[220px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inherit">
                    {t('projectEnv.builds.inheritFromProject', {
                      location: buildLocationLabel(
                        project.deployment_config?.buildLocation ??
                          'control_plane',
                        t
                      ),
                    })}
                  </SelectItem>
                  <SelectItem value="control_plane">
                    {buildLocationLabels.control_plane}
                  </SelectItem>
                  <SelectItem value="node">
                    {buildLocationLabels.node}
                  </SelectItem>
                  <SelectItem value="ci">{buildLocationLabels.ci}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('projectEnv.builds.roleHelpPart1')}{' '}
              <code>temps.sh/role=builder</code>{' '}
              {t('projectEnv.builds.roleHelpPart2')}{' '}
              <code>temps.sh/role=dedicated</code>{' '}
              {t('projectEnv.builds.roleHelpPart3')}{' '}
              <Link
                to="/settings/build-limits#ci-builder"
                className="underline"
              >
                {t('projectEnv.builds.configureCiBuilder')}
              </Link>
              .
            </p>
            {nodesQuery.isSuccess &&
              activeNodes.length === 0 &&
              (formData.build_location === 'inherit'
                ? project.deployment_config?.buildLocation
                : formData.build_location) !== 'ci' && (
                <p className="text-xs text-muted-foreground">
                  {t('projectEnv.builds.noWorkerNotice')}{' '}
                  <Link
                    to="/settings/nodes"
                    className="underline underline-offset-2"
                  >
                    {t('projectEnv.builds.addWorkerLink')}
                  </Link>
                </p>
              )}
          </div>
        </SettingsSection>

        {/* A Compose stack's placement stays visible when no worker is
            active, or the node list failed to load: the stack still lives
            somewhere, possibly on a node that just went offline. */}
        {isComposeProject && activeNodes.length === 0 && (
          <SettingsSection
            title={t('projectEnv.composePlacement.sectionTitle')}
            icon={Network}
          >
            {composePlacementPanel}
          </SettingsSection>
        )}

        {/* Agentless SSH server target — visible for both single-container
            and pure-image Docker Compose projects even when no cluster worker
            node is joined, so operators discover remote SSH deployment without
            needing to install a cluster agent. */}
        <SettingsSection
          id="setting-environment-ssh-target"
          title={t('projectEnv.sshTarget.title')}
          icon={Server}
        >
          <div className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex-1 min-w-0">
                <Label className="text-sm font-medium">
                  {t('projectEnv.sshTarget.label')}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {isComposeProject
                    ? t('projectEnv.sshTarget.descCompose')
                    : t('projectEnv.sshTarget.descDefault')}
                </p>
              </div>
              {sshServers.length > 0 && (
                <Select
                  value={formData.target_ssh_server_id}
                  onValueChange={(value) => {
                    const next = value as TargetSshServerSelect
                    setFormData((prev) => ({
                      ...prev,
                      target_ssh_server_id: next,
                      ...(next !== 'inherit'
                        ? { target_nodes: [], target_labels: {} }
                        : {}),
                    }))
                  }}
                >
                  <SelectTrigger className="w-full sm:w-[260px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="inherit">
                      {project.deployment_config?.targetSshServerId
                        ? t('projectEnv.sshTarget.inheritFromProject', {
                            id: project.deployment_config.targetSshServerId,
                          })
                        : t('projectEnv.sshTarget.localCluster')}
                    </SelectItem>
                    {sshServers.map((server) => {
                      const deployable = isSshServerDeployable(server)
                      const isCurrentlySelected =
                        formData.target_ssh_server_id === `${server.id}`
                      return (
                        <SelectItem
                          key={server.id}
                          value={`${server.id}`}
                          disabled={!deployable && !isCurrentlySelected}
                        >
                          {server.name} ({server.host})
                          {!deployable
                            ? server.status === 'host_key_mismatch'
                              ? t('projectEnv.sshTarget.hostKeyMismatchSuffix')
                              : t(
                                  'projectEnv.sshTarget.unverifiedHostKeySuffix'
                                )
                            : ''}
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              )}
            </div>

            {sshServersQuery.isSuccess && sshServers.length === 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg border border-dashed bg-muted/30">
                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    {t('projectEnv.sshTarget.emptyTitle')}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t('projectEnv.sshTarget.emptyDesc')}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  asChild
                  className="shrink-0"
                >
                  <Link to="/servers/ssh">
                    {t('projectEnv.sshTarget.configureButton')}
                  </Link>
                </Button>
              </div>
            )}

            {sshServersQuery.isSuccess &&
              sshServers.length > 0 &&
              deployableSshServers.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  {t('projectEnv.sshTarget.unverifiedBefore')}{' '}
                  <Link
                    to="/servers/ssh"
                    className="underline underline-offset-2"
                  >
                    {t('projectEnv.sshTarget.sshServersLink')}
                  </Link>{' '}
                  {t('projectEnv.sshTarget.unverifiedAfter')}
                </p>
              )}

            {sshServersQuery.isSuccess && deployableSshServers.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {t('projectEnv.sshTarget.manageBefore')}{' '}
                <Link
                  to="/servers/ssh"
                  className="underline underline-offset-2"
                >
                  {t('projectEnv.sshTarget.sshServersLink')}
                </Link>
                {t('projectEnv.sshTarget.manageAfter')}
              </p>
            )}

            {formData.target_ssh_server_id !== 'inherit' &&
              formData.on_demand && (
                <Alert>
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  <AlertTitle>
                    {t('projectEnv.sshTarget.onDemandConflictTitle')}
                  </AlertTitle>
                  <AlertDescription>
                    {t('projectEnv.sshTarget.onDemandConflictDesc')}
                  </AlertDescription>
                </Alert>
              )}
          </div>
        </SettingsSection>

        {/* Outside node scheduling, which is hidden with no active worker: a
            single-node install, or a failed node list, still needs this. */}
        {environment.placement_warning && (
          <Alert>
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>{t('projectEnv.placementWarning.title')}</AlertTitle>
            <AlertDescription>{environment.placement_warning}</AlertDescription>
          </Alert>
        )}

        {/* Node Scheduling */}
        {activeNodes.length > 0 && (
          <SettingsSection
            id="setting-environment-node-scheduling"
            title={t('projectEnv.nodeScheduling.title')}
            icon={Network}
          >
            <div className="space-y-4">
              {/* Protected environment toggle */}
              <div className="flex items-start sm:items-center gap-3 p-3 border rounded-lg">
                <div className="flex-1 min-w-0">
                  <Label
                    htmlFor="env-protected"
                    className="text-sm font-medium flex items-center gap-1.5"
                  >
                    <Shield className="h-4 w-4 shrink-0" />
                    {t('projectEnv.nodeScheduling.protected')}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {t('projectEnv.nodeScheduling.protectedDesc')}
                  </p>
                </div>
                <Switch
                  id="env-protected"
                  checked={formData.protected}
                  onCheckedChange={(checked) =>
                    setFormData((prev) => ({
                      ...prev,
                      protected: checked,
                    }))
                  }
                />
              </div>

              {/* Anti-affinity toggle */}
              <div className="flex items-start sm:items-center gap-3 p-3 border rounded-lg">
                <div className="flex-1 min-w-0">
                  <Label
                    htmlFor="env-anti-affinity"
                    className="text-sm font-medium"
                  >
                    {t('projectEnv.nodeScheduling.antiAffinity')}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {t('projectEnv.nodeScheduling.antiAffinityDesc')}
                  </p>
                </div>
                <Switch
                  id="env-anti-affinity"
                  checked={formData.anti_affinity}
                  onCheckedChange={(checked) =>
                    setFormData((prev) => ({
                      ...prev,
                      anti_affinity: checked,
                    }))
                  }
                />
              </div>

              {/* Target nodes */}
              <div>
                <Label className="text-sm font-medium">
                  {t('projectEnv.nodeScheduling.targetNodes')}
                </Label>
                <p className="text-xs text-muted-foreground mb-2">
                  {isComposeProject
                    ? t('projectEnv.nodeScheduling.targetNodesComposeDesc')
                    : targetNodesHint(activeNodes, t)}
                </p>
                {isComposeProject && (
                  <div className="mb-2">{composePlacementPanel}</div>
                )}
                <div className="space-y-2">
                  {activeNodes.map((node) => {
                    const isSelected = formData.target_nodes.includes(node.id)
                    return (
                      <label
                        key={node.id}
                        className="flex items-center gap-3 p-2 border rounded-lg cursor-pointer hover:bg-muted/50"
                      >
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(checked) => {
                            setFormData((prev) => ({
                              ...prev,
                              target_ssh_server_id: checked
                                ? 'inherit'
                                : prev.target_ssh_server_id,
                              target_nodes: checked
                                ? [...prev.target_nodes, node.id]
                                : prev.target_nodes.filter(
                                    (id) => id !== node.id
                                  ),
                            }))
                          }}
                        />
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-medium">
                            {node.name}
                          </span>
                          <span className="text-xs text-muted-foreground ml-2">
                            {node.private_address}
                          </span>
                          {nodeSchedulingRole(node.labels) === 'dedicated' && (
                            <p className="text-xs text-muted-foreground">
                              {t('projectEnv.nodeScheduling.dedicatedNote')}
                            </p>
                          )}
                        </div>
                        <NodeRoleBadge
                          labels={node.labels}
                          className="text-[10px] shrink-0"
                        />
                        <Badge
                          variant="secondary"
                          className="text-[10px] shrink-0"
                        >
                          {node.role}
                        </Badge>
                      </label>
                    )
                  })}
                </div>
                {formData.target_nodes.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="mt-1 text-xs"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        target_nodes: [],
                      }))
                    }
                  >
                    {t('projectEnv.nodeScheduling.clearSelection')}
                  </Button>
                )}
              </div>

              {/* Target Labels */}
              <div>
                <Label className="text-sm font-medium">
                  {t('projectEnv.nodeScheduling.labelSelectors')}
                </Label>
                <p className="text-xs text-muted-foreground mb-2">
                  {t('projectEnv.nodeScheduling.labelSelectorsDesc')}
                </p>

                {/* Existing labels */}
                {Object.entries(formData.target_labels).length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {Object.entries(formData.target_labels).map(
                      ([key, value]) => (
                        <Badge
                          key={key}
                          variant="secondary"
                          className="gap-1 pr-1"
                        >
                          {key}={value}
                          <button
                            aria-label={t(
                              'projectEnv.nodeScheduling.removeLabelAria'
                            )}
                            type="button"
                            className="ml-1 hover:text-destructive"
                            onClick={() => {
                              setFormData((prev) => {
                                const labels = { ...prev.target_labels }
                                delete labels[key]
                                return { ...prev, target_labels: labels }
                              })
                            }}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      )
                    )}
                  </div>
                )}

                {/* Add label */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    placeholder={t(
                      'projectEnv.nodeScheduling.labelKeyPlaceholder'
                    )}
                    value={newLabelKey}
                    onChange={(e) => setNewLabelKey(e.target.value)}
                    className="flex-1"
                  />
                  <Input
                    placeholder={t(
                      'projectEnv.nodeScheduling.labelValuePlaceholder'
                    )}
                    value={newLabelValue}
                    onChange={(e) => setNewLabelValue(e.target.value)}
                    className="flex-1"
                  />
                  <Button
                    aria-label={t('projectEnv.nodeScheduling.addLabelAria')}
                    type="button"
                    variant="outline"
                    size="icon"
                    className="shrink-0 self-end sm:self-auto"
                    disabled={!newLabelKey.trim() || !newLabelValue.trim()}
                    onClick={() => {
                      if (newLabelKey.trim() && newLabelValue.trim()) {
                        setFormData((prev) => ({
                          ...prev,
                          target_labels: {
                            ...prev.target_labels,
                            [newLabelKey.trim()]: newLabelValue.trim(),
                          },
                        }))
                        setNewLabelKey('')
                        setNewLabelValue('')
                      }
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </SettingsSection>
        )}

        {/* Security Configuration */}
        <SettingsSection
          id="setting-environment-security"
          title={t('projectEnv.security.title')}
          icon={Shield}
        >
          <div className="space-y-4">
            <div className="space-y-3 p-3 border rounded-lg">
              <div className="flex items-start sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <Label
                    htmlFor="env-shield-mode"
                    className="text-sm font-medium"
                  >
                    {t('projectEnv.security.shieldMode')}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {formData.shield_mode === 'inherit'
                      ? t('projectEnv.security.shieldFollowsService', {
                          mode: shieldModeLabel(
                            project.shield_mode,
                            t
                          ).toLowerCase(),
                          description: shieldModeDescription(
                            project.shield_mode,
                            t
                          ),
                        })
                      : shieldModeDescription(formData.shield_mode, t)}
                  </p>
                </div>
                <Select
                  value={formData.shield_mode}
                  onValueChange={(value) =>
                    setFormData((prev) => ({
                      ...prev,
                      shield_mode: value as EnvironmentShieldModeSelect,
                    }))
                  }
                >
                  <SelectTrigger
                    id="env-shield-mode"
                    className="w-full sm:w-[180px]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="inherit">
                      {t('projectEnv.security.shieldInherit', {
                        mode: shieldModeLabel(project.shield_mode, t),
                      })}
                    </SelectItem>
                    {shieldModes.map((mode) => (
                      <SelectItem key={mode.value} value={mode.value}>
                        {mode.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="env-shield-exempt-paths"
                  className="text-sm font-medium"
                >
                  {t('projectEnv.security.exemptPaths')}
                </Label>
                <Textarea
                  id="env-shield-exempt-paths"
                  value={formData.shield_exempt_paths}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      shield_exempt_paths: e.target.value,
                    }))
                  }
                  rows={3}
                  spellCheck={false}
                  className="font-mono text-xs"
                  placeholder={'/api/*\n/webhooks/incoming'}
                  aria-invalid={exemptPathsErrorText ? 'true' : undefined}
                  aria-describedby="env-shield-exempt-paths-help"
                />
                <p
                  id="env-shield-exempt-paths-help"
                  className={
                    exemptPathsErrorText
                      ? 'text-xs text-destructive'
                      : 'text-xs text-muted-foreground'
                  }
                >
                  {exemptPathsErrorText ??
                    t('projectEnv.security.exemptPathsHelp')}
                </p>
              </div>
            </div>

            <div className="flex items-start sm:items-center gap-3 p-3 border rounded-lg">
              <div className="flex-1 min-w-0">
                <Label className="text-sm font-medium">
                  {t('projectEnv.security.forceHttps')}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t('projectEnv.security.forceHttpsDesc')}
                </p>
              </div>
              <Select
                value={formData.force_https}
                onValueChange={(value) =>
                  setFormData((prev) => ({
                    ...prev,
                    force_https: value as ForceHttpsSelect,
                  }))
                }
              >
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inherit">
                    {t('projectEnv.security.forceHttpsInherit')}
                  </SelectItem>
                  <SelectItem value="always">
                    {t('projectEnv.security.forceHttpsAlways')}
                  </SelectItem>
                  <SelectItem value="never">
                    {t('projectEnv.security.forceHttpsNever')}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-start sm:items-center gap-3 p-3 border rounded-lg">
              <div className="flex-1 min-w-0">
                <Label
                  htmlFor="env-security-headers"
                  className="text-sm font-medium"
                >
                  {t('projectEnv.security.headers')}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t('projectEnv.security.headersDesc')}
                </p>
              </div>
              <Switch
                id="env-security-headers"
                checked={formData.security?.enabled ?? false}
                onCheckedChange={(checked) =>
                  setFormData((prev) => ({
                    ...prev,
                    security: {
                      ...prev.security,
                      enabled: checked,
                    },
                  }))
                }
              />
            </div>

            {formData.security?.enabled && (
              <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
                <div>
                  <Label>{t('projectEnv.security.headerPreset')}</Label>
                  <Select
                    value={formData.security?.headers?.preset ?? ''}
                    onValueChange={(value) =>
                      setFormData((prev) => ({
                        ...prev,
                        security: {
                          ...prev.security,
                          headers: {
                            ...prev.security?.headers,
                            preset: value,
                          },
                        },
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue
                        placeholder={t(
                          'projectEnv.security.headerPresetPlaceholder'
                        )}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="strict">
                        {t('projectEnv.security.headerPresetStrict')}
                      </SelectItem>
                      <SelectItem value="moderate">
                        {t('projectEnv.security.headerPresetModerate')}
                      </SelectItem>
                      <SelectItem value="permissive">
                        {t('projectEnv.security.headerPresetPermissive')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('projectEnv.security.headerPresetHelp')}
                  </p>
                </div>
              </div>
            )}

            {/* Password Protection */}
            <div className="flex items-start sm:items-center gap-3 p-3 border rounded-lg">
              <div className="flex-1 min-w-0">
                <Label
                  htmlFor="env-password-protection"
                  className="text-sm font-medium flex items-center gap-1.5"
                >
                  <KeyRound className="h-4 w-4 shrink-0" />
                  {t('projectEnv.security.passwordProtection')}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t('projectEnv.security.passwordProtectionDesc')}
                </p>
              </div>
              <Switch
                id="env-password-protection"
                checked={formData.password_enabled}
                onCheckedChange={(checked) =>
                  setFormData((prev) => ({
                    ...prev,
                    password_enabled: checked,
                    password: checked ? prev.password : '',
                  }))
                }
              />
            </div>

            {formData.password_enabled && (
              <div className="space-y-3 p-4 border rounded-lg bg-muted/30">
                <div>
                  <Label>{t('projectEnv.security.password')}</Label>
                  <Input
                    type="password"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        password: e.target.value,
                      }))
                    }
                    placeholder={
                      environment.deployment_config?.security
                        ?.passwordProtection?.enabled
                        ? t('projectEnv.security.passwordKeepPlaceholder')
                        : t('projectEnv.security.passwordEnterPlaceholder')
                    }
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {environment.deployment_config?.security?.passwordProtection
                      ?.enabled
                      ? t('projectEnv.security.passwordKeepHelp')
                      : t('projectEnv.security.passwordSetHelp')}
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-4 p-4 border rounded-lg">
              <h4 className="text-sm font-medium">
                {t('projectEnv.security.rateLimiting')}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>{t('projectEnv.security.maxReqPerMin')}</Label>
                  <Input
                    type="number"
                    value={
                      formData.security?.rateLimiting?.maxRequestsPerMinute ??
                      ''
                    }
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        security: {
                          ...prev.security,
                          rateLimiting: {
                            ...prev.security?.rateLimiting,
                            maxRequestsPerMinute: e.target.value
                              ? parseInt(e.target.value)
                              : undefined,
                          },
                        },
                      }))
                    }
                    placeholder={t(
                      'projectEnv.security.maxReqPerMinPlaceholder'
                    )}
                  />
                </div>
                <div>
                  <Label>{t('projectEnv.security.maxReqPerHour')}</Label>
                  <Input
                    type="number"
                    value={
                      formData.security?.rateLimiting?.maxRequestsPerHour ?? ''
                    }
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        security: {
                          ...prev.security,
                          rateLimiting: {
                            ...prev.security?.rateLimiting,
                            maxRequestsPerHour: e.target.value
                              ? parseInt(e.target.value)
                              : undefined,
                          },
                        },
                      }))
                    }
                    placeholder={t(
                      'projectEnv.security.maxReqPerHourPlaceholder'
                    )}
                  />
                </div>
              </div>
            </div>
          </div>
        </SettingsSection>

        <Button
          type="submit"
          size="sm"
          className="w-full sm:w-auto"
          disabled={updateEnvironmentSettings.isPending}
        >
          {updateEnvironmentSettings.isPending && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          {t('projectEnv.config.saveChanges')}
        </Button>
      </div>
    </form>
  )
}

const defaultLoadBalancing: LoadBalancingConfig = {
  strategy: 'round_robin',
  preferredNodeIds: [],
  maxInFlightPerReplica: null,
  healthCheck: {
    enabled: false,
    path: null,
    intervalSeconds: 2,
    timeoutSeconds: 2,
    unhealthyThreshold: 3,
    healthyThreshold: 2,
  },
}

const HEALTH_NUMERIC_FIELDS: ReadonlyArray<
  readonly [
    (
      | 'intervalSeconds'
      | 'timeoutSeconds'
      | 'unhealthyThreshold'
      | 'healthyThreshold'
    ),
    TranslationKey,
    number,
  ]
> = [
  ['intervalSeconds', 'projectEnv.lb.intervalSeconds', 3600],
  ['timeoutSeconds', 'projectEnv.lb.timeoutSeconds', 60],
  ['unhealthyThreshold', 'projectEnv.lb.unhealthyThreshold', 100],
  ['healthyThreshold', 'projectEnv.lb.healthyThreshold', 100],
]

function LoadBalancingFields({
  healthForm,
  value,
  onChange,
  preferredNodeIds,
  onPreferredNodeIdsChange,
  id,
}: {
  healthForm: UseFormReturn<HealthDrafts>
  value: LoadBalancingConfig | null
  onChange: (value: LoadBalancingConfig | null) => void
  preferredNodeIds: string
  onPreferredNodeIdsChange: (value: string) => void
  id: string
}) {
  const { t } = useI18n()
  const policy = value ?? defaultLoadBalancing
  const health = policy.healthCheck ?? defaultLoadBalancing.healthCheck!
  const invalidPath = !isValidProbePath(healthForm.watch('path'))
  const limitDraft = healthForm.watch('maxInFlightPerReplica')
  const invalidLimit =
    limitDraft !== '' && !isValidHealthNumber(limitDraft, 4294967295)
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor={`lb-${id}`}>{t('projectEnv.lb.requestRouting')}</Label>
        <Select
          value={value ? policy.strategy : 'inherit'}
          onValueChange={(v) =>
            onChange(
              v === 'inherit'
                ? null
                : { ...policy, strategy: v as LoadBalancingConfig['strategy'] }
            )
          }
        >
          <SelectTrigger id={`lb-${id}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="inherit">
              {t('projectEnv.lb.strategy.inherit')}
            </SelectItem>
            <SelectItem value="round_robin">
              {t('projectEnv.lb.strategy.roundRobin')}
            </SelectItem>
            <SelectItem value="preferred_nodes">
              {t('projectEnv.lb.strategy.preferredNodes')}
            </SelectItem>
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">
          {t('projectEnv.lb.requestRoutingHelp')}
        </p>
      </div>
      {value && (
        <>
          {policy.strategy === 'preferred_nodes' && (
            <>
              <Label htmlFor={`lb-nodes-${id}`}>
                {t('projectEnv.lb.preferredNodeIds')}
              </Label>
              <Input
                id={`lb-nodes-${id}`}
                value={preferredNodeIds}
                placeholder="3, 5"
                onChange={(e) => onPreferredNodeIdsChange(e.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                {t('projectEnv.lb.preferredNodeIdsHelp')}
              </p>
            </>
          )}
          {(policy.strategy === 'preferred_nodes' || invalidLimit) && (
            <>
              <Label htmlFor={`lb-limit-${id}`}>
                {t('projectEnv.lb.maxInFlight')}
              </Label>
              <Input
                id={`lb-limit-${id}`}
                type="number"
                min={1}
                placeholder={t('projectEnv.lb.unlimited')}
                aria-invalid={
                  !!healthForm.formState.errors.maxInFlightPerReplica
                }
                {...healthForm.register('maxInFlightPerReplica')}
              />
              {healthForm.formState.errors.maxInFlightPerReplica && (
                <p role="alert" className="text-sm text-destructive">
                  {healthForm.formState.errors.maxInFlightPerReplica.message}
                </p>
              )}
              {policy.strategy !== 'preferred_nodes' && (
                <p className="text-sm text-muted-foreground">
                  {t('projectEnv.lb.overflowOnlyPreferred')}
                </p>
              )}
            </>
          )}
          <div className="flex items-center gap-2">
            <Switch
              id={`lb-health-${id}`}
              checked={health.enabled}
              onCheckedChange={(enabled) =>
                onChange({ ...policy, healthCheck: { ...health, enabled } })
              }
            />
            <Label htmlFor={`lb-health-${id}`}>
              {t('projectEnv.lb.activeHealthChecks')}
            </Label>
          </div>
          <p className="text-sm text-muted-foreground">
            {t('projectEnv.lb.activeHealthChecksHelp')}
          </p>
          {(health.enabled ||
            invalidPath ||
            Object.keys(healthForm.formState.errors).length > 0) && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor={`lb-path-${id}`}>
                  {t('projectEnv.lb.probePath')}
                </Label>
                <Input
                  id={`lb-path-${id}`}
                  placeholder={t('projectEnv.lb.probePathPlaceholder')}
                  {...healthForm.register('path')}
                  aria-invalid={!!healthForm.formState.errors.path}
                  aria-describedby={`lb-path-${id}-error`}
                />
                {healthForm.formState.errors.path && (
                  <p
                    id={`lb-path-${id}-error`}
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {healthForm.formState.errors.path.message}
                  </p>
                )}
              </div>
              {HEALTH_NUMERIC_FIELDS.map(([key, labelKey, max]) => (
                <div key={key} className="space-y-2">
                  <Label htmlFor={`lb-${key}-${id}`}>{t(labelKey)}</Label>
                  <Input
                    id={`lb-${key}-${id}`}
                    type="number"
                    min={1}
                    max={max}
                    {...healthForm.register(key)}
                    aria-invalid={!!healthForm.formState.errors[key]}
                    aria-describedby={`lb-${key}-${id}-error`}
                  />
                  {healthForm.formState.errors[key] && (
                    <p
                      id={`lb-${key}-${id}-error`}
                      role="alert"
                      className="text-sm text-destructive"
                    >
                      {healthForm.formState.errors[key]?.message}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
