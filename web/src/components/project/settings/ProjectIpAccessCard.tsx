// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Per-project / per-environment IP allow or deny list.
 *
 * One list per scope. An environment list replaces the project-wide list for
 * that environment; an environment without its own list inherits the
 * project's. The same component serves both scopes so the two never drift.
 */
import {
  deleteEnvironmentIpAccess,
  deleteProjectIpAccess,
  getEnvironmentIpAccess,
  getProjectIpAccess,
  putEnvironmentIpAccess,
  putProjectIpAccess,
  testEnvironmentIpAccess,
  testProjectIpAccess,
} from '@/api/client'
import {
  getEnvironmentIpAccessQueryKey,
  getProjectIpAccessQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  ProjectIpAccessDetail,
  SetProjectIpAccessRequest,
  TestProjectIpAccessResponse,
} from '@/api/client/types.gen'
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
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import { SettingsSection } from '@/components/ui/settings-section'
import { ErrorAlert } from '@/components/utils/ErrorAlert'
import { useI18n, type TranslateFn } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CircleAlert,
  Loader2,
  Network,
  Plus,
  Search,
  Trash2,
  UserRound,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  Controller,
  type FieldErrors,
  type FieldPath,
  useFieldArray,
  useForm,
  useWatch,
} from 'react-hook-form'
import { toast } from 'sonner'
import {
  MAX_CIDRS,
  MAX_DESCRIPTION_LENGTH,
  TAILSCALE_PRESETS,
  createIpAccessFormSchema,
  hasAllPresets,
  hostCidr,
  modeLabel,
  initialFormMode,
  missingPresets,
  policySummary,
  presetsFit,
  probeDraft,
  probeScope,
  showsEntries,
  entriesToSave,
  fixesOwnList,
  isLockoutError,
  monitorBlockSettingsPath,
  withMonitorEntries,
  type IpAccessFormValues,
  type IpAccessFormMode,
  type IpAccessMode,
} from './ip-access'
import { allowMonitor, allowMonitorNotice } from './allow-monitor'

interface ProjectIpAccessCardProps {
  projectId: number
  /**
   * Slug of the project, for the link to the project list when that list,
   * not this environment's, is what refuses the uptime monitor.
   */
  projectSlug?: string
  /** Set to manage one environment's list instead of the project-wide one. */
  environmentId?: number
  /**
   * Name of the project (or environment) this list belongs to, shown when
   * removing it is confirmed. Falls back to the numeric id.
   */
  scopeName?: string
}

function isClientError(error: { type?: unknown } | undefined): boolean {
  return (
    error !== undefined &&
    error.type !== 'server' &&
    error.type !== 'manual' &&
    error.type !== 'root'
  )
}

function collectClientErrorPaths(
  errors: FieldErrors<IpAccessFormValues>
): FieldPath<IpAccessFormValues>[] {
  const paths: FieldPath<IpAccessFormValues>[] = []
  if (isClientError(errors.mode)) {
    paths.push('mode')
  }
  const cidrsErr = errors.cidrs
  if (cidrsErr) {
    if (Array.isArray(cidrsErr)) {
      cidrsErr.forEach((row, index) => {
        if (!row) return
        if (isClientError(row.cidr)) {
          paths.push(`cidrs.${index}.cidr`)
        }
        if (isClientError(row.description)) {
          paths.push(`cidrs.${index}.description`)
        }
      })
    }
    const listErr = cidrsErr as {
      type?: unknown
      message?: unknown
      root?: { type?: unknown; message?: unknown }
    }
    if (
      (listErr.message && isClientError(listErr)) ||
      (listErr.root?.message && isClientError(listErr.root))
    ) {
      paths.push('cidrs')
    }
  }
  return paths
}

function getModeOptions(
  isEnvironment: boolean,
  t: TranslateFn
): { value: IpAccessFormMode; hint: string }[] {
  const modes: { value: IpAccessFormMode; hint: string }[] = [
    { value: 'disabled', hint: t('projectIpAccess.mode.disabled.hint') },
    { value: 'allow', hint: t('projectIpAccess.mode.allow.hint') },
    { value: 'deny', hint: t('projectIpAccess.mode.deny.hint') },
  ]
  if (isEnvironment) {
    return [
      { value: 'inherit', hint: t('projectIpAccess.mode.inherit.hint') },
      ...modes,
    ]
  }
  return modes
}

const IP_ACCESS_SECTION_ID = 'ip-access'

export function ProjectIpAccessCard({
  projectId,
  projectSlug,
  environmentId,
  scopeName,
}: ProjectIpAccessCardProps) {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const isEnvironment = environmentId !== undefined

  const queryKey = isEnvironment
    ? getEnvironmentIpAccessQueryKey({
        path: { project_id: projectId, environment_id: environmentId },
      })
    : getProjectIpAccessQueryKey({ path: { project_id: projectId } })

  const policyQuery = useQuery({
    queryKey,
    queryFn: async (): Promise<ProjectIpAccessDetail> => {
      const result = isEnvironment
        ? await getEnvironmentIpAccess({
            path: { project_id: projectId, environment_id: environmentId },
            throwOnError: true,
          })
        : await getProjectIpAccess({
            path: { project_id: projectId },
            throwOnError: true,
          })
      return result.data
    },
  })
  const policy = policyQuery.data

  const unconfiguredValues: IpAccessFormValues = {
    mode: isEnvironment ? 'inherit' : 'disabled',
    cidrs: [],
  }
  const valuesFor = (saved: ProjectIpAccessDetail): IpAccessFormValues => ({
    mode: initialFormMode(saved, isEnvironment),
    cidrs: saved.cidrs.map((entry) => ({
      cidr: entry.cidr,
      description: entry.description ?? '',
    })),
  })

  const resolver = useMemo(() => zodResolver(createIpAccessFormSchema(t)), [t])

  const form = useForm<IpAccessFormValues>({
    resolver,
    // What an unconfigured scope looks like; the effect below swaps in the
    // saved policy once it has loaded.
    defaultValues: unconfiguredValues,
  })
  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: 'cidrs',
  })

  const errorsRef = useRef(form.formState.errors)
  useEffect(() => {
    errorsRef.current = form.formState.errors
  })
  useEffect(() => {
    const clientPaths = collectClientErrorPaths(errorsRef.current)
    if (clientPaths.length > 0) {
      void form.trigger(clientPaths)
    }
  }, [locale, form])

  // Load the saved policy into the form when it first arrives or the scope
  // changes. A later change to the server copy (another operator, the CLI)
  // never overwrites edits that have not been saved: the draft is kept and
  // the operator is told the saved list moved. This card's own save and
  // remove reset the form explicitly instead.
  const isDirty = form.formState.isDirty
  const dirtyRef = useRef(isDirty)
  // Declared before the load effect below so the ref is current when it runs.
  useEffect(() => {
    dirtyRef.current = isDirty
  }, [isDirty])
  const loadedScopeRef = useRef<string | null>(null)
  const [changedElsewhere, setChangedElsewhere] = useState(false)
  const savedAt = policy?.updated_at ?? null
  const hasPolicy = policy !== undefined
  const scopeKey = `${projectId}/${environmentId ?? 'project'}`
  useEffect(() => {
    if (!policy) return
    const sameScope = loadedScopeRef.current === scopeKey
    if (sameScope && dirtyRef.current) {
      setChangedElsewhere(true)
      return
    }
    loadedScopeRef.current = scopeKey
    setChangedElsewhere(false)
    form.reset(valuesFor(policy))
    // `policy` identity changes on every refetch; the timestamp and scope
    // identify a genuinely different saved version.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPolicy, savedAt, scopeKey])

  const mode = useWatch({ control: form.control, name: 'mode' })
  const currentCidrs = useWatch({ control: form.control, name: 'cidrs' })

  // A save refused because it would lock the operator out, and how to
  // send it again with the lockout acknowledged. Keep raw error so fallback
  // wording re-translates on locale switch.
  const [lockout, setLockout] = useState<{
    error: unknown
    confirm: () => void
  } | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [probe, setProbe] = useState('')
  const [probeResult, setProbeResult] =
    useState<TestProjectIpAccessResponse | null>(null)
  // Remember only the draft snapshot key where probing failed validation;
  // derive the localized error message during render so locale switches
  // re-translate it immediately without storing translated text in state.
  const [probeDraftInvalidKey, setProbeDraftInvalidKey] = useState<
    string | null
  >(null)
  const draftKey = JSON.stringify({ mode, cidrs: currentCidrs })
  const visibleProbeDraftError = useMemo(() => {
    if (probeDraftInvalidKey === null || probeDraftInvalidKey !== draftKey) {
      return null
    }
    const checked = probeDraft({ mode, cidrs: currentCidrs }, t)
    return checked.kind === 'invalid' ? checked.message : null
  }, [probeDraftInvalidKey, draftKey, mode, currentCidrs, t])

  const save = useMutation({
    mutationFn: async (body: SetProjectIpAccessRequest) => {
      const result = isEnvironment
        ? await putEnvironmentIpAccess({
            path: { project_id: projectId, environment_id: environmentId },
            body,
            throwOnError: true,
          })
        : await putProjectIpAccess({
            path: { project_id: projectId },
            body,
            throwOnError: true,
          })
      return result.data
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKey, saved)
      form.reset(valuesFor(saved))
      setChangedElsewhere(false)
      setLockout(null)
      setProbeResult(null)
      toast.success(
        saved.mode === 'disabled'
          ? t('projectIpAccess.toast.savedNotEnforced')
          : t('projectIpAccess.toast.saved')
      )
    },
    onError: (error, body) => {
      if (isLockoutError(error)) {
        setLockout({
          error,
          confirm: () => save.mutate({ ...body, acknowledge_lockout: true }),
        })
        return
      }
      toast.error(problemDetail(error, t('projectIpAccess.toast.saveFailed')))
    },
  })

  const remove_ = useMutation({
    mutationFn: async () => {
      if (isEnvironment) {
        await deleteEnvironmentIpAccess({
          path: { project_id: projectId, environment_id: environmentId },
          throwOnError: true,
        })
      } else {
        await deleteProjectIpAccess({
          path: { project_id: projectId },
          throwOnError: true,
        })
      }
    },
    onSuccess: () => {
      setConfirmRemove(false)
      setProbeResult(null)
      // Back to an unconfigured scope; the refetch below confirms it.
      form.reset(unconfiguredValues)
      setChangedElsewhere(false)
      queryClient.invalidateQueries({ queryKey })
      toast.success(
        isEnvironment
          ? t('projectIpAccess.toast.removedEnvironment')
          : t('projectIpAccess.toast.removedProject')
      )
    },
    onError: (error) => {
      setConfirmRemove(false)
      toast.error(problemDetail(error, t('projectIpAccess.toast.removeFailed')))
    },
  })

  const probeMutation = useMutation({
    mutationFn: async ({
      body,
      viaProject,
    }: {
      body: {
        ip: string
        mode?: IpAccessMode
        cidrs?: { cidr: string; description?: string | null }[]
      }
      viaProject: boolean
    }) => {
      const result =
        isEnvironment && !viaProject
          ? await testEnvironmentIpAccess({
              path: { project_id: projectId, environment_id: environmentId },
              body,
              throwOnError: true,
            })
          : await testProjectIpAccess({
              path: { project_id: projectId },
              body,
              throwOnError: true,
            })
      return result.data
    },
    onSuccess: setProbeResult,
    onError: (error) => {
      setProbeResult(null)
      toast.error(problemDetail(error, t('projectIpAccess.probe.failed')))
    },
  })

  const toRequest = (
    values: { mode: IpAccessMode; cidrs: IpAccessFormValues['cidrs'] },
    acknowledgeLockout: boolean
  ): SetProjectIpAccessRequest => ({
    mode: values.mode,
    cidrs: entriesToSave(values.mode, values.cidrs).map((entry) => ({
      cidr: entry.cidr.trim(),
      description: entry.description?.trim() ? entry.description.trim() : null,
    })),
    acknowledge_lockout: acknowledgeLockout,
  })

  const onSubmit = form.handleSubmit((values) => {
    if (values.mode === 'inherit') {
      // "Follow the project list" is the absence of a row, not a mode, so
      // saving it deletes the list: confirm like the Remove button does.
      setConfirmRemove(true)
      return
    }
    save.mutate(toRequest({ ...values, mode: values.mode }, false))
  })

  const runProbe = () => {
    const address = probe.trim()
    if (!address) return
    const values = form.getValues()
    // Evaluate the draft as shown so the answer matches what Save would do.
    // A draft that cannot be evaluated is reported, never swapped for the
    // saved list.
    const draft = probeDraft(values, t)
    if (draft.kind === 'invalid') {
      setProbeResult(null)
      setProbeDraftInvalidKey(
        JSON.stringify({ mode: values.mode, cidrs: values.cidrs })
      )
      return
    }
    setProbeDraftInvalidKey(null)
    probeMutation.mutate({
      // An environment set to follow the project is governed by the project's
      // stored list, whatever override it holds today.
      viaProject: probeScope(isEnvironment, values.mode) === 'project',
      body:
        draft.kind === 'draft'
          ? { ip: address, mode: draft.mode, cidrs: draft.cidrs }
          : { ip: address },
    })
  }

  const yourIp = policy?.your_ip ?? null
  const canAddPresets = !hasAllPresets(currentCidrs, TAILSCALE_PRESETS)
  const presetsHaveRoom = presetsFit(currentCidrs, TAILSCALE_PRESETS)
  const yourIpListed =
    yourIp !== null &&
    currentCidrs.some((entry) => entry.cidr.trim() === hostCidr(yourIp))
  const atLimit = fields.length >= MAX_CIDRS
  const cidrsError =
    form.formState.errors.cidrs?.message ??
    form.formState.errors.cidrs?.root?.message

  const addPresets = () => {
    // All or nothing: a half-applied preset is worse than none, and going
    // past the limit leaves a draft the form cannot save.
    if (!presetsFit(currentCidrs, TAILSCALE_PRESETS)) return
    missingPresets(currentCidrs, TAILSCALE_PRESETS).forEach((preset) =>
      append({ cidr: preset.cidr, description: preset.description ?? '' })
    )
  }

  // The saved list (for an environment that follows the project, the
  // project's) refuses Temps' own uptime monitor. Allowing it here saves the
  // saved list plus the monitor's entries, so it waits for a clean form.
  const monitorBlock = policy?.uptime_monitor_block ?? null
  const allowMonitorHere =
    monitorBlock !== null &&
    fixesOwnList(monitorBlock, isEnvironment) &&
    monitorBlock.suggested_cidrs.length > 0
  // Entries the list would need to drop before the monitor's fit.
  const monitorOverflow =
    policy && monitorBlock
      ? Math.max(
          0,
          withMonitorEntries(policy.cidrs, monitorBlock).length -
            policy.max_cidrs
        )
      : 0
  const allowMonitorMutation = useMutation({
    mutationFn: (acknowledgeLockout: boolean) => {
      if (!monitorBlock) {
        return Promise.reject(
          new Error(t('projectIpAccess.monitor.nothingBlocks'))
        )
      }
      return allowMonitor(monitorBlock, acknowledgeLockout)
    },
    onSuccess: (outcome) => {
      setLockout(null)
      if (outcome.kind === 'saved') {
        queryClient.setQueryData(queryKey, outcome.saved)
        form.reset(valuesFor(outcome.saved))
        setChangedElsewhere(false)
        setProbeResult(null)
        toast.success(t('projectIpAccess.monitor.toastAllowed'))
        return
      }
      queryClient.invalidateQueries({ queryKey })
      if (outcome.kind === 'already-allowed') {
        toast.success(allowMonitorNotice(outcome, t))
      } else {
        toast.error(allowMonitorNotice(outcome, t))
      }
    },
    onError: (error) => {
      if (isLockoutError(error)) {
        setLockout({
          error,
          confirm: () => allowMonitorMutation.mutate(true),
        })
        return
      }
      toast.error(
        problemDetail(error, t('projectIpAccess.monitor.toastFailed'))
      )
    },
  })

  const title = isEnvironment
    ? t('projectIpAccess.title.environment')
    : t('projectIpAccess.title.project')
  // Other sections and the uptime monitor link here (Shield entries, a
  // monitor the list refuses). Each settings page shows one such card.
  const sectionId = IP_ACCESS_SECTION_ID
  const description = isEnvironment
    ? t('projectIpAccess.description.environment')
    : t('projectIpAccess.description.project')

  if (policyQuery.isPending) {
    return (
      <SettingsSection
        id={sectionId}
        title={title}
        description={description}
        icon={Network}
      >
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      </SettingsSection>
    )
  }

  if (policyQuery.isError || !policy) {
    return (
      <SettingsSection
        id={sectionId}
        title={title}
        description={description}
        icon={Network}
      >
        <ErrorAlert
          title={t('projectIpAccess.loadError.title')}
          description={problemDetail(
            policyQuery.error,
            t('projectIpAccess.loadError.fallback')
          )}
          retry={() => policyQuery.refetch()}
          retrying={policyQuery.isFetching}
        />
      </SettingsSection>
    )
  }

  const modeOptions = getModeOptions(isEnvironment, t)

  return (
    <SettingsSection
      id={sectionId}
      title={title}
      description={description}
      icon={Network}
    >
      <p className="text-sm text-muted-foreground">
        <a
          href="/settings/security#trusted-proxy-cidrs"
          className="underline underline-offset-4"
        >
          {t('projectIpAccess.trustedProxiesLink')}
        </a>{' '}
        {t('projectIpAccess.trustedProxiesSuffix')}
      </p>
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={policy.mode === 'disabled' ? 'secondary' : 'default'}>
            {isEnvironment && !policy.configured
              ? t('projectIpAccess.badge.followsProject')
              : policySummary(policy.mode, policy.cidrs.length, t)}
          </Badge>
          {isEnvironment && !policy.configured && (
            <span className="text-sm text-muted-foreground">
              {t('projectIpAccess.noOwnListHint')}
            </span>
          )}
        </div>

        {changedElsewhere && (
          <Alert>
            <CircleAlert className="h-4 w-4" />
            <AlertTitle>
              {t('projectIpAccess.changedElsewhere.title')}
            </AlertTitle>
            <AlertDescription>
              {isEnvironment
                ? t('projectIpAccess.changedElsewhere.descriptionEnvironment')
                : t('projectIpAccess.changedElsewhere.descriptionProject')}
            </AlertDescription>
          </Alert>
        )}

        {monitorBlock && (
          <Alert>
            <CircleAlert className="h-4 w-4" />
            <AlertTitle>{t('projectIpAccess.monitor.blockTitle')}</AlertTitle>
            <AlertDescription className="space-y-3">
              <p className="[overflow-wrap:anywhere]">{monitorBlock.message}</p>
              {allowMonitorHere ? (
                <>
                  {monitorOverflow > 0 && (
                    <p>
                      {monitorOverflow === 1
                        ? t('projectIpAccess.monitor.overflowOne', {
                            count: monitorOverflow,
                          })
                        : t('projectIpAccess.monitor.overflowOther', {
                            count: monitorOverflow,
                          })}
                    </p>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => allowMonitorMutation.mutate(false)}
                    disabled={
                      isDirty ||
                      monitorOverflow > 0 ||
                      save.isPending ||
                      allowMonitorMutation.isPending
                    }
                    title={
                      isDirty
                        ? t('projectIpAccess.monitor.saveOrDiscardFirst')
                        : t('projectIpAccess.monitor.addTitle', {
                            cidrs: monitorBlock.suggested_cidrs.join(', '),
                            description: monitorBlock.suggested_description,
                          })
                    }
                  >
                    {allowMonitorMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {t('projectIpAccess.monitor.allowButton')}
                  </Button>
                </>
              ) : !fixesOwnList(monitorBlock, isEnvironment) && projectSlug ? (
                <Button asChild type="button" size="sm" variant="outline">
                  <Link
                    to={monitorBlockSettingsPath(projectSlug, monitorBlock)}
                  >
                    {t('projectIpAccess.monitor.projectListLink')}
                  </Link>
                </Button>
              ) : null}
            </AlertDescription>
          </Alert>
        )}

        {/* Locked while "Allow monitor" saves: its result replaces the form,
            so an edit made meanwhile would be lost. */}
        <fieldset
          disabled={allowMonitorMutation.isPending}
          className="m-0 min-w-0 space-y-5 border-0 p-0"
        >
          <Controller
            control={form.control}
            name="mode"
            render={({ field }) => (
              <RadioGroup
                value={field.value}
                onValueChange={field.onChange}
                className={
                  isEnvironment
                    ? 'grid grid-cols-1 gap-2 md:grid-cols-2'
                    : 'grid grid-cols-1 gap-2 md:grid-cols-3'
                }
                aria-label={t('projectIpAccess.modeAria')}
              >
                {modeOptions.map((option) => (
                  <Label
                    key={option.value}
                    htmlFor={`ip-access-mode-${option.value}`}
                    className="flex cursor-pointer items-start gap-3 rounded-md border p-3 font-normal has-[[data-state=checked]]:border-primary"
                  >
                    <RadioGroupItem
                      id={`ip-access-mode-${option.value}`}
                      value={option.value}
                      className="mt-0.5"
                    />
                    <span className="space-y-0.5">
                      <span className="block text-sm font-medium">
                        {modeLabel(option.value, t)}
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        {option.hint}
                      </span>
                    </span>
                  </Label>
                ))}
              </RadioGroup>
            )}
          />

          {showsEntries(mode) && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>
                  {t('projectIpAccess.entries.heading')}{' '}
                  <span className="font-normal text-muted-foreground">
                    ({fields.length} / {MAX_CIDRS})
                  </span>
                </Label>
                <div className="flex flex-wrap gap-2">
                  {yourIp && !yourIpListed && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={atLimit}
                      onClick={() =>
                        append({
                          cidr: hostCidr(yourIp),
                          description: t(
                            'projectIpAccess.entries.myCurrentAddress'
                          ),
                        })
                      }
                    >
                      <UserRound className="mr-2 h-4 w-4" />
                      {t('projectIpAccess.entries.addMyIp', { ip: yourIp })}
                    </Button>
                  )}
                  {canAddPresets && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={atLimit || !presetsHaveRoom}
                      title={
                        presetsHaveRoom
                          ? undefined
                          : t('projectIpAccess.entries.presetsNoRoomTitle', {
                              needed: missingPresets(
                                currentCidrs,
                                TAILSCALE_PRESETS
                              ).length,
                              max: MAX_CIDRS,
                            })
                      }
                      onClick={addPresets}
                    >
                      <Network className="mr-2 h-4 w-4" />
                      {t('projectIpAccess.entries.addTailscale')}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={atLimit}
                    onClick={() => append({ cidr: '', description: '' })}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    {t('projectIpAccess.entries.addRange')}
                  </Button>
                </div>
              </div>

              {fields.length === 0 ? (
                <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                  {mode === 'allow'
                    ? t('projectIpAccess.entries.emptyAllow')
                    : t('projectIpAccess.entries.emptyDeny')}
                </p>
              ) : (
                <ul className="space-y-2">
                  {fields.map((field, index) => {
                    const rowErrors = form.formState.errors.cidrs?.[index]
                    return (
                      <li
                        key={field.id}
                        className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
                      >
                        <div className="space-y-1">
                          <Input
                            aria-label={t('projectIpAccess.entries.cidrAria', {
                              index: index + 1,
                            })}
                            aria-invalid={rowErrors?.cidr ? true : undefined}
                            placeholder="203.0.113.0/24"
                            className="font-mono"
                            {...form.register(`cidrs.${index}.cidr` as const)}
                          />
                          {rowErrors?.cidr?.message && (
                            <p className="text-sm text-destructive">
                              {rowErrors.cidr.message}
                            </p>
                          )}
                        </div>
                        <div className="space-y-1">
                          <Input
                            aria-label={t('projectIpAccess.entries.noteAria', {
                              index: index + 1,
                            })}
                            aria-invalid={
                              rowErrors?.description ? true : undefined
                            }
                            placeholder={t(
                              'projectIpAccess.entries.notePlaceholder'
                            )}
                            maxLength={MAX_DESCRIPTION_LENGTH}
                            {...form.register(
                              `cidrs.${index}.description` as const
                            )}
                          />
                          {rowErrors?.description?.message && (
                            <p className="text-sm text-destructive">
                              {rowErrors.description.message}
                            </p>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={t('projectIpAccess.entries.removeAria', {
                            index: index + 1,
                          })}
                          onClick={() => remove(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
              {cidrsError && (
                <p className="text-sm text-destructive" role="alert">
                  {cidrsError}
                </p>
              )}
            </div>
          )}

          {mode !== 'disabled' && mode !== 'inherit' && yourIp && (
            <Alert>
              <CircleAlert className="h-4 w-4" />
              <AlertTitle>
                {t('projectIpAccess.yourAddress.title', { ip: yourIp })}
              </AlertTitle>
              <AlertDescription>
                {isEnvironment
                  ? t('projectIpAccess.yourAddress.descriptionEnvironment')
                  : t('projectIpAccess.yourAddress.descriptionProject')}
              </AlertDescription>
            </Alert>
          )}

          {/* Off lets every address through: there is nothing to try. */}
          {mode !== 'disabled' && (
            <>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1 space-y-1">
                  <Label
                    htmlFor={`ip-access-probe-${environmentId ?? 'project'}`}
                  >
                    {t('projectIpAccess.probe.label')}
                  </Label>
                  <Input
                    id={`ip-access-probe-${environmentId ?? 'project'}`}
                    value={probe}
                    placeholder="100.101.102.103"
                    className="font-mono"
                    onChange={(event) => setProbe(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        runProbe()
                      }
                    }}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={probe.trim() === '' || probeMutation.isPending}
                  onClick={runProbe}
                >
                  <Search className="mr-2 h-4 w-4" />
                  {probeMutation.isPending
                    ? t('projectIpAccess.probe.checking')
                    : t('projectIpAccess.probe.check')}
                </Button>
              </div>
              {visibleProbeDraftError && (
                <p className="text-sm text-destructive" role="alert">
                  {t('projectIpAccess.probe.fixDraftPrefix', {
                    message: visibleProbeDraftError,
                  })}
                </p>
              )}
              {probeResult && (
                <p
                  className={
                    probeResult.allowed
                      ? 'text-sm text-foreground'
                      : 'text-sm text-destructive'
                  }
                  role="status"
                >
                  {probeResult.allowed
                    ? t('projectIpAccess.probe.allowed')
                    : t('projectIpAccess.probe.blocked')}{' '}
                  — {probeResult.reason}
                </p>
              )}
            </>
          )}
        </fieldset>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            disabled={
              !form.formState.isDirty ||
              save.isPending ||
              // A save sent while "Allow monitor" runs would replace the
              // list without the entry it is adding.
              allowMonitorMutation.isPending
            }
          >
            {save.isPending
              ? t('projectIpAccess.actions.saving')
              : t('projectIpAccess.actions.save')}
          </Button>
          {policy.configured && (
            <Button
              type="button"
              variant="outline"
              disabled={remove_.isPending}
              onClick={() => setConfirmRemove(true)}
            >
              {isEnvironment
                ? t('projectIpAccess.actions.useProjectList')
                : t('projectIpAccess.actions.removeList')}
            </Button>
          )}
          {form.formState.isDirty && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                const saved = valuesFor(policy)
                form.reset(saved)
                replace(saved.cidrs)
                setChangedElsewhere(false)
              }}
            >
              {t('projectIpAccess.actions.discard')}
            </Button>
          )}
        </div>
      </form>

      <AlertDialog
        open={lockout !== null}
        onOpenChange={(open) => {
          if (!open) setLockout(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('projectIpAccess.lockout.title')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {lockout
                ? problemDetail(
                    lockout.error,
                    t('projectIpAccess.lockout.fallbackDetail')
                  )
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t('projectIpAccess.lockout.keepEditing')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                lockout?.confirm()
              }}
            >
              {t('projectIpAccess.lockout.saveAnyway')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ConfirmDeleteDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        verb={t('projectIpAccess.remove.verb')}
        confirmLabel={
          isEnvironment
            ? t('projectIpAccess.actions.useProjectList')
            : t('projectIpAccess.actions.removeList')
        }
        resourceType={
          isEnvironment
            ? t('projectIpAccess.remove.resourceTypeEnvironment')
            : t('projectIpAccess.remove.resourceTypeProject')
        }
        resourceName={
          scopeName ?? (isEnvironment ? `#${environmentId}` : `#${projectId}`)
        }
        consequences={
          isEnvironment
            ? t('projectIpAccess.remove.consequencesEnvironment')
            : t('projectIpAccess.remove.consequencesProject')
        }
        isPending={remove_.isPending}
        onConfirm={() => remove_.mutate()}
      />
    </SettingsSection>
  )
}
