// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { ProjectResponse } from '@/api/client'
import { updateProjectDeploymentConfigMutation } from '@/api/client/@tanstack/react-query.gen'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n, type TranslateFn } from '@/i18n'
import { getBuildLocationLabels } from '@/lib/build-location'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { useForm, useFormState, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import {
  configuredProbeType,
  createHealthProbeFormSchema,
  healthConfigFromForm,
} from './health-probe'
import {
  DEFAULT_STOP_TIMEOUT_SECONDS,
  MAX_STOP_TIMEOUT_SECONDS,
  MIN_STOP_TIMEOUT_SECONDS,
  stopTimeoutProblem,
  stopTimeoutSeconds,
} from '@/lib/deployment-stop-timeout'

function createDeployDefaultsSchema(t: TranslateFn) {
  return z
    .object({
      cpuRequest: z.string().optional(),
      cpuLimit: z.string().optional(),
      memoryRequest: z.string().optional(),
      memoryLimit: z.string().optional(),
      replicas: z.string().optional(),
      port: z.string().optional(),
      healthCheckTimeout: z
        .string()
        .optional()
        .refine(
          (value) =>
            !value ||
            value.trim() === '' ||
            (Number.isInteger(Number(value)) &&
              Number(value) >= 30 &&
              Number(value) <= 3600),
          { message: t('projectDeploy.defaults.healthCheckTimeoutError') }
        ),
      stopTimeout: z
        .string()
        .optional()
        .superRefine((value, ctx) => {
          const problem = stopTimeoutProblem(value, t)
          if (problem) ctx.addIssue({ code: 'custom', message: problem })
        }),
      buildLocation: z.enum(['control_plane', 'node', 'ci']),
    })
    .and(createHealthProbeFormSchema(t))
}

type FormValues = z.infer<ReturnType<typeof createDeployDefaultsSchema>>

/**
 * The settings this page saves separately, each from its own card. A card
 * sends only its own fields, so saving one never writes another card's
 * unsaved (or stale) values.
 */
type Group = 'resources' | 'health' | 'build'

const GROUP_FIELDS: Record<Group, (keyof FormValues)[]> = {
  resources: [
    'cpuRequest',
    'cpuLimit',
    'memoryRequest',
    'memoryLimit',
    'replicas',
  ],
  health: [
    'port',
    'probeType',
    'healthPath',
    'stableFor',
    'probeTimeout',
    'probeInterval',
    'probeCommand',
    'healthCheckTimeout',
    'stopTimeout',
  ],
  build: ['buildLocation'],
}

const ALL_DEPLOY_DEFAULT_FIELDS: ReadonlyArray<keyof FormValues> = [
  ...GROUP_FIELDS.resources,
  ...GROUP_FIELDS.health,
  ...GROUP_FIELDS.build,
]

/** Blank input means "no override" — send null rather than 0/NaN. */
function optionalInt(value: string | undefined): number | null {
  return value && value.trim() !== '' ? parseInt(value, 10) : null
}

/** CPU is entered in cores and stored in millionths of a core. */
function optionalCores(value: string | undefined): number | null {
  return value && value.trim() !== ''
    ? Math.round(parseFloat(value) * 1_000_000)
    : null
}

/**
 * Resource, health-check and build defaults for every environment, one setting
 * card each.
 *
 * Submits only the fields it owns. `update_project_deployment_config` applies
 * `if let Some(..)` per field, so the monitoring toggles this card does not
 * render are left untouched rather than reset — which is what makes it safe to
 * split the old single "Default Deployment Configuration" form across tabs.
 */
export function DeployDefaultsCard({
  project,
  refetch,
}: {
  project: ProjectResponse
  refetch: () => void
}) {
  const { t, locale } = useI18n()
  const buildLocationLabels = useMemo(() => getBuildLocationLabels(t), [t])
  const probeExamples = useMemo(
    () => ({
      auto: t('projectDeploy.probe.example.auto'),
      http: t('projectDeploy.probe.example.http'),
      tcp: t('projectDeploy.probe.example.tcp'),
      process: t('projectDeploy.probe.example.process'),
      exec: t('projectDeploy.probe.example.exec'),
    }),
    [t]
  )
  const savedMessages: Record<Group, string> = {
    resources: t('projectDeploy.defaults.savedResources'),
    health: t('projectDeploy.defaults.savedHealth'),
    build: t('projectDeploy.defaults.savedBuild'),
  }
  const updateDeploymentConfig = useMutation({
    ...updateProjectDeploymentConfigMutation(),
    meta: { errorTitle: t('projectDeploy.defaults.errorTitle') },
  })

  const resolver = useMemo(
    () => zodResolver(createDeployDefaultsSchema(t)),
    [t]
  )

  const form = useForm<FormValues>({
    resolver,
    defaultValues: {
      cpuRequest:
        project?.deployment_config?.cpuRequest != null
          ? (project.deployment_config.cpuRequest / 1_000_000).toString()
          : '',
      cpuLimit:
        project?.deployment_config?.cpuLimit != null
          ? (project.deployment_config.cpuLimit / 1_000_000).toString()
          : '',
      memoryRequest:
        project?.deployment_config?.memoryRequest?.toString() ?? '',
      memoryLimit: project?.deployment_config?.memoryLimit?.toString() ?? '',
      replicas: project?.deployment_config?.replicas?.toString() ?? '',
      port: project?.deployment_config?.exposedPort?.toString() ?? '',
      healthCheckTimeout:
        project?.deployment_config?.healthCheckTimeoutSeconds?.toString() ?? '',
      stopTimeout:
        project?.deployment_config?.stopTimeoutSeconds?.toString() ?? '',
      probeType: configuredProbeType(project.deployment_config?.health),
      stableFor: project.deployment_config?.health?.stable_for ?? 15,
      probeTimeout: project.deployment_config?.health?.timeout ?? 5,
      probeInterval: project.deployment_config?.health?.interval ?? 30,
      probeCommand: JSON.stringify(
        project.deployment_config?.health?.command ?? []
      ),
      healthPath: project.deployment_config?.health?.path ?? '/',
      buildLocation:
        project?.deployment_config?.buildLocation ?? 'control_plane',
    },
  })

  const formErrors = form.formState.errors
  const formErrorsRef = useRef(formErrors)
  useEffect(() => {
    formErrorsRef.current = formErrors
  })
  useEffect(() => {
    const clientFields: Array<keyof FormValues> = []
    for (const key of ALL_DEPLOY_DEFAULT_FIELDS) {
      const err = formErrorsRef.current[key]
      if (err && err.type !== 'server' && err.type !== 'manual') {
        clientFields.push(key)
      }
    }
    if (clientFields.length > 0) {
      void form.trigger(clientFields)
    }
  }, [locale, form])

  const probeType = useWatch({ control: form.control, name: 'probeType' })

  const [saving, setSaving] = useState<Group | null>(null)
  const { dirtyFields } = useFormState({ control: form.control })
  const isDirty = (group: Group) =>
    GROUP_FIELDS[group].some((name) => dirtyFields[name])

  const bodyFor = (group: Group, values: FormValues) => {
    switch (group) {
      case 'resources':
        return {
          cpuRequest: optionalCores(values.cpuRequest),
          cpuLimit: optionalCores(values.cpuLimit),
          memoryRequest: optionalInt(values.memoryRequest),
          memoryLimit: optionalInt(values.memoryLimit),
          replicas: optionalInt(values.replicas),
        }
      case 'health':
        return {
          exposedPort: optionalInt(values.port),
          healthCheckTimeoutSeconds:
            optionalInt(values.healthCheckTimeout) ?? 300,
          // Blank sends nothing for a project that never set one, so saving
          // the port does not pin today's default. The API cannot clear a
          // stored value, so blanking one resets it to the default.
          stopTimeoutSeconds:
            stopTimeoutSeconds(values.stopTimeout) ??
            (project.deployment_config?.stopTimeoutSeconds != null
              ? DEFAULT_STOP_TIMEOUT_SECONDS
              : undefined),
          health: healthConfigFromForm(values),
        }
      case 'build':
        return { buildLocation: values.buildLocation }
    }
  }

  const save = (group: Group) => async (event: FormEvent) => {
    event.preventDefault()
    if (!project?.id) return
    const fields = GROUP_FIELDS[group]
    if (!(await form.trigger(fields))) {
      toast.error(t('projectDeploy.defaults.checkHighlighted'))
      return
    }
    const values = form.getValues()
    setSaving(group)
    try {
      await updateDeploymentConfig.mutateAsync({
        path: { project_id: project.id },
        body: bodyFor(group, values),
      })
    } catch {
      // The mutation's errorTitle already explains the failure.
      return
    } finally {
      setSaving(null)
    }
    for (const name of fields) {
      form.resetField(name, { defaultValue: values[name] })
    }
    toast.success(savedMessages[group])
    refetch()
  }

  const footer = (group: Group, hint: ReactNode) => (
    <CardFooter>
      <p>{hint}</p>
      <Button
        type="submit"
        size="sm"
        disabled={!isDirty(group) || saving !== null}
      >
        {saving === group && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {t('common.save')}
      </Button>
    </CardFooter>
  )

  return (
    <Form {...form}>
      <form
        id="setting-resource-limits"
        className="scroll-mt-4"
        onSubmit={save('resources')}
      >
        <Card>
          <CardHeader>
            <CardTitle>{t('projectDeploy.defaults.resourcesTitle')}</CardTitle>
            <CardDescription>
              {t('projectDeploy.defaults.resourcesDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="cpuRequest"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('projectDeploy.defaults.cpuRequestLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        step="any"
                        min="0.01"
                        placeholder={t(
                          'projectDeploy.defaults.cpuRequestPlaceholder'
                        )}
                      />
                    </FormControl>
                    <FormDescription className="text-muted-foreground">
                      {t('projectDeploy.defaults.cpuRequestDesc')}
                    </FormDescription>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="cpuLimit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('projectDeploy.defaults.cpuLimitLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        step="any"
                        min="0.01"
                        placeholder={t(
                          'projectDeploy.defaults.cpuLimitPlaceholder'
                        )}
                      />
                    </FormControl>
                    <FormDescription className="text-muted-foreground">
                      {t('projectDeploy.defaults.cpuLimitDesc')}
                    </FormDescription>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="memoryRequest"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('projectDeploy.defaults.memoryRequestLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        min="1"
                        placeholder={t(
                          'projectDeploy.defaults.memoryRequestPlaceholder'
                        )}
                      />
                    </FormControl>
                    <FormDescription className="text-muted-foreground">
                      {t('projectDeploy.defaults.memoryRequestDesc')}
                    </FormDescription>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="memoryLimit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('projectDeploy.defaults.memoryLimitLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        min="0"
                        placeholder={t(
                          'projectDeploy.defaults.memoryLimitPlaceholder'
                        )}
                      />
                    </FormControl>
                    <FormDescription className="text-muted-foreground">
                      {t('projectDeploy.defaults.memoryLimitDescBefore')}{' '}
                      <code>0</code>{' '}
                      {t('projectDeploy.defaults.memoryLimitDescAfter')}
                    </FormDescription>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="replicas"
                render={({ field }) => (
                  <FormItem
                    id="setting-replicas-and-port"
                    className="scroll-mt-4"
                  >
                    <FormLabel>
                      {t('projectDeploy.defaults.replicasLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        min="1"
                        placeholder={t(
                          'projectDeploy.defaults.replicasPlaceholder'
                        )}
                      />
                    </FormControl>
                    <FormDescription className="text-muted-foreground">
                      {t('projectDeploy.defaults.replicasDesc')}
                    </FormDescription>
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
          {footer('resources', t('projectDeploy.defaults.resourcesHint'))}
        </Card>
      </form>

      <form
        id="setting-port-and-health"
        className="scroll-mt-4"
        onSubmit={save('health')}
      >
        <Card>
          <CardHeader>
            <CardTitle>{t('projectDeploy.defaults.portHealthTitle')}</CardTitle>
            <CardDescription>
              {t('projectDeploy.defaults.portHealthDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="port"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('projectDeploy.defaults.portLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        min="1"
                        max="65535"
                        placeholder={t(
                          'projectDeploy.defaults.portPlaceholder'
                        )}
                      />
                    </FormControl>
                    <FormDescription className="text-muted-foreground">
                      {t('projectDeploy.defaults.portDesc')}
                    </FormDescription>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="probeType"
                render={({ field }) => (
                  <FormItem id="health-probe" className="scroll-mt-4">
                    <FormLabel>
                      {t('projectDeploy.defaults.probeLabel')}
                    </FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="auto">
                          {t('projectDeploy.defaults.probeOption.auto')}
                        </SelectItem>
                        <SelectItem value="http">
                          {t('projectDeploy.defaults.probeOption.http')}
                        </SelectItem>
                        <SelectItem value="tcp">
                          {t('projectDeploy.defaults.probeOption.tcp')}
                        </SelectItem>
                        <SelectItem value="process">
                          {t('projectDeploy.defaults.probeOption.process')}
                        </SelectItem>
                        <SelectItem value="exec">
                          {t('projectDeploy.defaults.probeOption.exec')}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      {probeExamples[field.value]}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {probeType === 'http' && (
                <FormField
                  control={form.control}
                  name="healthPath"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('projectDeploy.defaults.httpPathLabel')}
                      </FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="/ready" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              {(probeType === 'process' || probeType === 'auto') && (
                <FormField
                  control={form.control}
                  name="stableFor"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('projectDeploy.defaults.stableForLabel')}
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          onChange={(event) =>
                            field.onChange(event.target.valueAsNumber)
                          }
                          type="number"
                          min="1"
                          max="3600"
                        />
                      </FormControl>
                      <FormDescription>
                        {t('projectDeploy.defaults.stableForDesc')}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              {probeType === 'exec' && (
                <FormField
                  control={form.control}
                  name="probeCommand"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('projectDeploy.defaults.probeCommandLabel')}
                      </FormLabel>
                      <FormControl>
                        <Input {...field} placeholder='["redis-cli", "ping"]' />
                      </FormControl>
                      <FormDescription>
                        {t('projectDeploy.defaults.probeCommandDesc')}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              {(probeType === 'exec' || probeType === 'tcp') && (
                <>
                  <FormField
                    control={form.control}
                    name="probeTimeout"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('projectDeploy.defaults.probeTimeoutLabel')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            onChange={(event) =>
                              field.onChange(event.target.valueAsNumber)
                            }
                            type="number"
                            min="1"
                            max="300"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="probeInterval"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('projectDeploy.defaults.probeIntervalLabel')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            onChange={(event) =>
                              field.onChange(event.target.valueAsNumber)
                            }
                            type="number"
                            min="1"
                            max="3600"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}
              <FormField
                control={form.control}
                name="healthCheckTimeout"
                render={({ field }) => (
                  <FormItem id="startup-timeout">
                    <FormLabel>
                      {t('projectDeploy.defaults.startupTimeoutLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        min="30"
                        max="3600"
                        placeholder="300"
                      />
                    </FormControl>
                    <FormDescription className="text-muted-foreground">
                      {t('projectDeploy.defaults.startupTimeoutDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="stopTimeout"
                render={({ field }) => (
                  <FormItem id="stop-timeout">
                    <FormLabel>
                      {t('projectDeploy.defaults.stopTimeoutLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        min={MIN_STOP_TIMEOUT_SECONDS}
                        max={MAX_STOP_TIMEOUT_SECONDS}
                        placeholder={String(DEFAULT_STOP_TIMEOUT_SECONDS)}
                      />
                    </FormControl>
                    <FormDescription className="text-muted-foreground">
                      {t('projectDeploy.defaults.stopTimeoutDesc', {
                        defaultSeconds: DEFAULT_STOP_TIMEOUT_SECONDS,
                      })}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
          {footer('health', t('projectDeploy.defaults.healthHint'))}
        </Card>
      </form>

      <form
        id="setting-build-location"
        className="scroll-mt-4"
        onSubmit={save('build')}
      >
        <Card>
          <CardHeader>
            <CardTitle>
              {t('projectDeploy.defaults.buildLocationTitle')}
            </CardTitle>
            <CardDescription>
              {t('projectDeploy.defaults.buildLocationDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FormField
              control={form.control}
              name="buildLocation"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="sr-only">
                    {t('projectDeploy.defaults.buildLocationTitle')}
                  </FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full sm:w-[240px]">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="control_plane">
                        {buildLocationLabels.control_plane}
                      </SelectItem>
                      <SelectItem value="node">
                        {buildLocationLabels.node}
                      </SelectItem>
                      <SelectItem value="ci">
                        {buildLocationLabels.ci}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
          </CardContent>
          {footer(
            'build',
            <>
              {t('projectDeploy.defaults.buildLocationHintBefore')}{' '}
              <a href="/settings/build-limits#ci-builder" className="underline">
                {t('projectDeploy.defaults.configureCiBuilder')}
              </a>
              {t('projectDeploy.defaults.buildLocationHintAfter')}
            </>
          )}
        </Card>
      </form>
    </Form>
  )
}
