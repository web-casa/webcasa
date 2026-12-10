// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { ScrollRegion } from '@/components/ui/scroll-region'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  ChevronRight,
  Globe,
  Loader2,
  Radar,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch, type FieldValues, type Path } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import {
  adminCheckNodePublicIngressMutation,
  adminGetNodeOptions,
  adminGetNodePublicIngressSettingsOptions,
  adminListNodesOptions,
  adminUpdateNodePublicIngressSettingsMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { allTunnelsOptions } from '@/lib/tunnel-domains'
import type {
  NodeInfoResponse,
  PublicIngressCheck,
  PublicIngressSettings,
} from '@/api/client/types.gen'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { CopyButton } from '@/components/ui/copy-button'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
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
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { WorkerIngressLease } from '@/components/nodes/WorkerIngressLease'
import { WorkerIngressSummary } from '@/components/nodes/WorkerIngressSummary'
import { WorkerTunnels } from '@/components/nodes/WorkerTunnels'
import { ingressSetupUrl } from '@/components/nodes/ingress-setup'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useFormBaseRevision } from '@/hooks/useFormBaseRevision'
import {
  formatLocalizedNumber,
  selectPluralKey,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { isStaleRevision } from '@/lib/stale-revision'
import { AUTOMATIC_LISTEN, ingressSaveBody } from './worker-ingress-save'
import {
  ALLOW_INGRESS_COMMANDS,
  PRIVATE_INGRESS_COMMAND,
  type AddressScope,
  addressScope,
  formatPrivateIngressSummary,
  formatScopeLabel,
  formatWorkerIngressStatus,
} from '@/lib/worker-ingress'

const AUTOMATIC = AUTOMATIC_LISTEN

function createPortSchema(t: TranslateFn) {
  return z
    .string()
    .trim()
    .regex(/^\d+$/, t('nodesIngress.card.validation.portNumber'))
    .refine(
      (p) => Number(p) >= 1 && Number(p) <= 65535,
      t('nodesIngress.card.validation.portRange')
    )
}

/** The open-ports settings, checked as the API checks them. */
function createDraftSchema(t: TranslateFn) {
  const port = createPortSchema(t)
  return z
    .object({
      enabled: z.boolean(),
      listen: z.string(),
      publicAddress: z
        .string()
        .trim()
        .refine(
          (a) => !a || addressScope(a) !== undefined,
          t('nodesIngress.card.validation.publicAddressIp')
        )
        .refine((a) => {
          const scope = a ? addressScope(a) : undefined
          return scope === undefined || scope === 'public'
        }, t('nodesIngress.card.validation.publicAddressPublic')),
      httpPort: port,
      httpsPort: port,
    })
    .refine((d) => d.httpPort.trim() !== d.httpsPort.trim(), {
      path: ['httpsPort'],
      message: t('nodesIngress.card.validation.portsDifferent'),
    })
}

type Draft = z.infer<ReturnType<typeof createDraftSchema>>

/** Collect dot-paths of active client-side errors (skipping server/manual). */
// eslint-disable-next-line react-refresh/only-export-components -- pure helper co-located with WorkerIngressCard for NodesIngress.i18n.test.tsx
export function collectClientErrorPaths<T extends FieldValues>(
  errorObj: unknown,
  prefix = ''
): Path<T>[] {
  if (!errorObj || typeof errorObj !== 'object') return []
  const record = errorObj as Record<string, unknown>
  if (typeof record.type === 'string') {
    if (prefix && record.type !== 'server' && record.type !== 'manual') {
      return [prefix as Path<T>]
    }
    return []
  }
  const paths: Path<T>[] = []
  for (const [key, value] of Object.entries(record)) {
    if (!value || key === 'ref') continue
    const next = prefix ? `${prefix}.${key}` : key
    paths.push(...collectClientErrorPaths<T>(value, next))
  }
  return paths
}

const EMPTY_DRAFT: Draft = {
  enabled: false,
  listen: AUTOMATIC,
  publicAddress: '',
  httpPort: '80',
  httpsPort: '443',
}

function draftFrom(settings: PublicIngressSettings): Draft {
  return {
    enabled: settings.enabled,
    listen: settings.listen_address ?? AUTOMATIC,
    publicAddress: settings.public_address ?? '',
    httpPort: String(settings.http_port),
    httpsPort: String(settings.https_port),
  }
}

export function WorkerIngressCard({ node }: { node: NodeInfoResponse }) {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const settingsQueryKey = adminGetNodePublicIngressSettingsOptions({
    path: { node_id: node.id },
  }).queryKey
  const settingsQuery = useQuery({
    ...adminGetNodePublicIngressSettingsOptions({
      path: { node_id: node.id },
    }),
    // The agent reports what it bound within seconds of a change.
    refetchInterval: 10_000,
  })
  const settings = settingsQuery.data
  const reported = useMemo(
    () => (settings ? draftFrom(settings) : undefined),
    [settings]
  )
  const draftSchema = useMemo(() => createDraftSchema(t), [t])
  const resolver = useMemo(() => zodResolver(draftSchema), [draftSchema])
  const form = useForm<Draft>({
    resolver,
    mode: 'onChange',
    defaultValues: EMPTY_DRAFT,
    // Follows what the worker reports, without overwriting the operator's
    // unsaved edits.
    values: reported,
    resetOptions: { keepDirtyValues: true },
  })
  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    const paths = collectClientErrorPaths<Draft>(form.formState.errors)
    if (paths.length > 0) {
      void form.trigger(paths)
    }
  }, [locale, form])
  // Refetches merge into unsaved edits (`keepDirtyValues`), but a save sends
  // the revision the edits started from: only a clean refresh, the re-read
  // after a refused save or a successful save moves it.
  const { baseRevision, adopt: adoptRevision } = useFormBaseRevision(
    form.formState.isDirty,
    settings?.revision
  )
  const watched = useWatch({ control: form.control })
  const draft: Draft | null = settings ? { ...EMPTY_DRAFT, ...watched } : null
  const [check, setCheck] = useState<PublicIngressCheck | null>(null)
  // Shared with WorkerTunnels' query, so no extra request.
  const connectorsQuery = useQuery(allTunnelsOptions())
  const tunnelHere = (connectorsQuery.data ?? []).some((c) =>
    c.nodes.some((n) => n.node_id === node.id)
  )
  // `null` until the operator opens or closes it: then the default applies.
  const [directOpen, setDirectOpen] = useState<boolean | null>(null)
  // The page reports how traffic gets in; changing it is a deliberate step.
  const [editing, setEditing] = useState(false)
  const [portsOpen, setPortsOpen] = useState(false)

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: settingsQueryKey }),
      queryClient.invalidateQueries({
        queryKey: adminGetNodeOptions({ path: { node_id: node.id } }).queryKey,
      }),
      queryClient.invalidateQueries({
        queryKey: adminListNodesOptions().queryKey,
      }),
    ])
  }

  const update = useMutation({
    ...adminUpdateNodePublicIngressSettingsMutation(),
    onSuccess: async (saved) => {
      toast.success(
        saved.enabled
          ? t('nodesIngress.card.saveSuccessEnabled')
          : t('nodesIngress.card.saveSuccessDisabled')
      )
      queryClient.setQueryData(settingsQueryKey, saved)
      form.reset(draftFrom(saved))
      setCheck(null)
      await refresh()
    },
    onError: (error, variables) => {
      if (handleSensitiveActionError(error, () => update.mutate(variables)))
        return
      if (isStaleRevision(error)) {
        // Re-read: the form keeps the operator's edited fields and shows the
        // other save for the rest, so saving again applies on top of it.
        void refresh().then(() =>
          adoptRevision(
            queryClient.getQueryData<PublicIngressSettings>(settingsQueryKey)
              ?.revision
          )
        )
        toast.error(t('nodesIngress.card.staleRevisionTitle'), {
          description: t('nodesIngress.card.staleRevisionDescription'),
        })
        return
      }
      toast.error(t('nodesIngress.card.saveErrorTitle'), {
        description: problemDetail(
          error,
          t('nodesIngress.common.checkPermissionsRetry')
        ),
      })
    },
  })

  const runCheck = useMutation({
    ...adminCheckNodePublicIngressMutation(),
    onSuccess: async (result) => {
      setCheck(result)
      await refresh()
    },
    onError: (error) =>
      toast.error(t('nodesIngress.card.checkErrorTitle'), {
        description: problemDetail(
          error,
          t('nodesIngress.card.checkErrorFallback')
        ),
      }),
  })

  const save = (next: Draft) =>
    update.mutate({
      path: { node_id: node.id },
      body: ingressSaveBody(next, baseRevision),
    })

  const state = formatWorkerIngressStatus(node, undefined, t)
  const automatic = settings?.interfaces.find((i) => i.default_route)
  const listenIp =
    draft && draft.listen !== AUTOMATIC ? draft.listen : automatic?.address
  const listenScope = listenIp ? addressScope(listenIp) : undefined
  const publicIp = draft?.publicAddress.trim() || undefined
  const publicScope = publicIp ? addressScope(publicIp) : undefined
  const dirty = form.formState.isDirty
  const { errors } = form.formState
  // A port the API would refuse opens the ports so the reason is visible.
  const portError = !!errors.httpPort || !!errors.httpsPort
  const saveDraft = form.handleSubmit((values) =>
    save({ ...values, enabled: true })
  )
  // The worker decides what may change here (ADR 058 D7). Agents that
  // predate modes report none and keep the old, console-managed behaviour.
  const mode = settings?.mode ?? null
  const workerOff = mode === 'off'
  // ADR 064 D5: the worker's owner chose to serve only its private network.
  const privateOnly = mode === 'private'
  const listenLocked = mode === 'off' || mode === 'fixed'
  const shownCheck = check ?? settings?.last_check ?? null
  // Tunnels expose a worker as much as open ports do, so they need the
  // same permission (ADR 058 D8).
  const tunnelsAllowed = mode === null || mode === 'delegated'
  // Without an address the internet can open connections to, a tunnel is
  // the only way in: lead with it.
  const tunnelFirst = listenScope !== 'public' && publicScope !== 'public'
  // What the server has saved, not the draft: the switch turns on only once
  // the save succeeds, and stays off if the settings are refused.
  const enabled = settings?.enabled ?? node.public_ingress_enabled
  // With a tunnel already carrying this worker, open ports are a second,
  // optional way in: keep their settings folded away unless asked for.
  const showDirectSettings = directOpen ?? (enabled && !tunnelHere)
  // A worker with no way in is not a finished state: lead with the choices
  // instead of a summary that says nothing works.
  const unconfigured =
    !!settings &&
    !workerOff &&
    !privateOnly &&
    connectorsQuery.isSuccess &&
    !tunnelHere &&
    !enabled
  const showEditor = editing || unconfigured
  const unsupportedCount = node.public_ingress_unsupported_route_count ?? 0

  const tunnels = (
    <section className="space-y-3" aria-labelledby={`tunnels-${node.id}`}>
      <div className="space-y-0.5">
        <h3 id={`tunnels-${node.id}`} className="text-sm font-medium">
          {t('nodesIngress.card.tunnelsHeading')}
        </h3>
        {!tunnelHere && (
          <p className="text-sm text-muted-foreground">
            {t('nodesIngress.card.tunnelsIntro')}{' '}
            <Link
              className="underline"
              to={ingressSetupUrl({ worker: node.id, via: 'tunnel' })}
            >
              {t('nodesIngress.card.tunnelsSetupLink')}
            </Link>
          </p>
        )}
      </div>
      {mode === 'fixed' ? (
        <p className="text-sm text-muted-foreground">
          {t('nodesIngress.card.tunnelsFixedModePrefix')}
          <code>{ALLOW_INGRESS_COMMANDS.delegated}</code>
          {t('nodesIngress.card.tunnelsFixedModeSuffix')}
        </p>
      ) : (
        <WorkerTunnels
          node={node}
          allowed={tunnelsAllowed}
          recommended={tunnelFirst}
        />
      )}
    </section>
  )

  return (
    <Card
      className={
        unconfigured ? 'border-amber-500/40 shadow-none' : 'shadow-none'
      }
      id="public-ingress"
    >
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Globe className="h-4 w-4" /> {t('nodesIngress.card.heading')}
            </div>
            {showEditor && (
              <p className="text-sm text-muted-foreground">
                {t('nodesIngress.card.introPrefix')}
                <Link className="underline" to="/domains">
                  {t('nodesIngress.card.introDomainsLink')}
                </Link>
                {t('nodesIngress.card.introSuffix')}
              </p>
            )}
          </div>
          {settings && !unconfigured && !privateOnly && (
            <Button
              size="sm"
              variant={editing ? 'default' : 'outline'}
              onClick={() => setEditing(!editing)}
            >
              {editing
                ? t('nodesIngress.card.done')
                : t('nodesIngress.card.change')}
            </Button>
          )}
        </div>

        {settingsQuery.isLoading && (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-4"
              >
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-full max-w-sm" />
              </div>
            ))}
          </div>
        )}

        {settings && privateOnly && (
          <div className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">
                {t('nodesIngress.card.privateOnlyBadge')}
              </Badge>
              {settings.private_on_tailscale && (
                <Badge variant="outline">
                  {t('nodesIngress.card.tailscaleDetectedBadge')}
                </Badge>
              )}
            </div>
            <p
              className={
                settings.private_listener
                  ? 'text-muted-foreground'
                  : 'text-destructive'
              }
            >
              {formatPrivateIngressSummary(settings, t)}
            </p>
            {!settings.private_listener && (
              <WorkerCommand
                command={PRIVATE_INGRESS_COMMAND}
                hint={t('nodesIngress.card.privateCommandHint')}
              />
            )}
            <p className="text-xs text-muted-foreground">
              {t('nodesIngress.card.privateFootnotePrefix')}
              <code>{ALLOW_INGRESS_COMMANDS.delegated}</code>
              {t('nodesIngress.card.privateFootnoteSuffix')}
            </p>
          </div>
        )}

        {settings && !showEditor && !privateOnly && (
          <WorkerIngressSummary
            node={node}
            settings={settings}
            onChange={() => setEditing(true)}
          />
        )}

        {settings && draft && showEditor && !privateOnly && (
          <div className="space-y-4">
            {unconfigured && (
              <Alert className="border-amber-500/30 bg-amber-500/5">
                <AlertDescription className="space-y-2 text-amber-700 dark:text-amber-300">
                  <p>{t('nodesIngress.card.unconfiguredBody')}</p>
                  <Button asChild size="sm">
                    <Link to={ingressSetupUrl({ worker: node.id })}>
                      {t('nodesIngress.card.unconfiguredAction')}
                    </Link>
                  </Button>
                </AlertDescription>
              </Alert>
            )}
            {!settings.agent_reports && (
              <Alert>
                <AlertDescription>
                  {t('nodesIngress.card.agentNotReportingPrefix')}
                  <code>--public-ingress-address</code>
                  {t('nodesIngress.card.agentNotReportingSuffix')}
                </AlertDescription>
              </Alert>
            )}
            {workerOff && (
              <Alert>
                <AlertDescription className="space-y-2">
                  <p>{t('nodesIngress.card.workerOffIntro')}</p>
                  <WorkerCommand
                    command={ALLOW_INGRESS_COMMANDS.delegated}
                    hint={t('nodesIngress.card.workerOffDelegatedHint')}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t('nodesIngress.card.workerOffFixedIntro')}
                  </p>
                  <WorkerCommand command={ALLOW_INGRESS_COMMANDS.fixed} />
                </AlertDescription>
              </Alert>
            )}

            {!workerOff && tunnelFirst && tunnels}

            {!workerOff && (
              <section
                className="space-y-4 border-t pt-4"
                aria-labelledby={`direct-${node.id}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <h3
                        id={`direct-${node.id}`}
                        className="text-sm font-medium"
                      >
                        {t('nodesIngress.card.directHeading')}
                      </h3>
                      <Badge variant="outline">{state.label}</Badge>
                    </div>
                    {!enabled ? (
                      <p className="text-sm text-muted-foreground">
                        {tunnelHere
                          ? t('nodesIngress.card.directNotNeededWithTunnel')
                          : t('nodesIngress.card.directIntro')}
                      </p>
                    ) : (
                      !showDirectSettings && (
                        <p className="text-sm" role="status">
                          {state.description}
                          {tunnelHere &&
                            node.public_ingress_last_error &&
                            t('nodesIngress.card.directTurnOffHint')}
                        </p>
                      )
                    )}
                  </div>
                  <Switch
                    aria-label={t('nodesIngress.card.directSwitchAria')}
                    checked={enabled}
                    disabled={!draft || update.isPending}
                    onCheckedChange={(on) => {
                      if (!draft || !settings) return
                      if (on) {
                        // Turning on saves the settings below: check them.
                        // Open, so a refused field shows its reason.
                        setDirectOpen(true)
                        void saveDraft()
                      } else {
                        // Turning off keeps the saved settings for next time.
                        save({ ...draftFrom(settings), enabled: false })
                      }
                    }}
                  />
                </div>
                <Collapsible
                  open={showDirectSettings}
                  onOpenChange={setDirectOpen}
                >
                  <CollapsibleTrigger className="group flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                    <ChevronRight className="h-4 w-4 transition-transform group-data-[state=open]:rotate-90" />
                    {t('nodesIngress.card.settingsTrigger')}
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-4 pt-3">
                    {mode === 'fixed' && (
                      <Alert>
                        <AlertDescription className="space-y-2">
                          <p>
                            {settings.listening_http
                              ? t('nodesIngress.card.fixedModeWithPorts', {
                                  http: settings.listening_http,
                                  https: settings.listening_https ?? '',
                                })
                              : t('nodesIngress.card.fixedModeWithoutPorts')}
                          </p>
                          <WorkerCommand command="temps agent ingress fixed --listen <address|auto> --http-port 80 --https-port 443" />
                          <WorkerCommand
                            command={ALLOW_INGRESS_COMMANDS.delegated}
                          />
                        </AlertDescription>
                      </Alert>
                    )}

                    <Form {...form}>
                      <form onSubmit={saveDraft} className="space-y-4">
                        <div className="grid gap-4 md:grid-cols-2">
                          <FormField
                            control={form.control}
                            name="listen"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>
                                  {t('nodesIngress.card.listenLabel')}
                                </FormLabel>
                                <Select
                                  value={field.value}
                                  onValueChange={field.onChange}
                                  disabled={listenLocked}
                                >
                                  <FormControl>
                                    <SelectTrigger>
                                      <SelectValue />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    <SelectItem value={AUTOMATIC}>
                                      {automatic
                                        ? t(
                                            'nodesIngress.card.listenAutomaticWithRoute',
                                            {
                                              name: automatic.name,
                                              address: automatic.address,
                                            }
                                          )
                                        : t(
                                            'nodesIngress.card.listenAutomatic'
                                          )}
                                    </SelectItem>
                                    {settings.interfaces.map((i) => (
                                      <SelectItem
                                        key={`${i.name}-${i.address}`}
                                        value={i.address}
                                      >
                                        {i.name} · {i.address} ·{' '}
                                        {formatScopeLabel(i.scope, t)}
                                      </SelectItem>
                                    ))}
                                    {field.value !== AUTOMATIC &&
                                      !settings.interfaces.some(
                                        (i) => i.address === field.value
                                      ) && (
                                        <SelectItem value={field.value}>
                                          {t(
                                            'nodesIngress.card.listenNotReported',
                                            { address: field.value }
                                          )}
                                        </SelectItem>
                                      )}
                                  </SelectContent>
                                </Select>
                                <FormDescription className="text-xs">
                                  {t('nodesIngress.card.listenDescription')}
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="publicAddress"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>
                                  {t('nodesIngress.card.publicAddressLabel')}
                                </FormLabel>
                                <FormControl>
                                  <Input
                                    placeholder={
                                      listenScope === 'public' && listenIp
                                        ? t(
                                            'nodesIngress.card.publicAddressSamePlaceholder',
                                            { address: listenIp }
                                          )
                                        : t(
                                            'nodesIngress.card.publicAddressRouterPlaceholder'
                                          )
                                    }
                                    {...field}
                                  />
                                </FormControl>
                                <FormDescription className="text-xs">
                                  {t(
                                    'nodesIngress.card.publicAddressDescription'
                                  )}
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <NetworkHint
                          listenIp={listenIp}
                          listenScope={listenScope}
                          publicIp={publicIp}
                          publicScope={publicScope}
                          httpPort={draft.httpPort}
                          httpsPort={draft.httpsPort}
                        />

                        <Collapsible
                          open={portsOpen || portError}
                          onOpenChange={setPortsOpen}
                        >
                          <CollapsibleTrigger className="group flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                            <ChevronRight className="h-4 w-4 transition-transform group-data-[state=open]:rotate-90" />
                            {t('nodesIngress.card.localPortsTrigger')}
                          </CollapsibleTrigger>
                          <CollapsibleContent className="grid gap-4 pt-3 md:grid-cols-2">
                            <FormField
                              control={form.control}
                              name="httpPort"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>
                                    {t('nodesIngress.card.httpPortLabel')}
                                  </FormLabel>
                                  <FormControl>
                                    <Input
                                      inputMode="numeric"
                                      disabled={listenLocked}
                                      {...field}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={form.control}
                              name="httpsPort"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>
                                    {t('nodesIngress.card.httpsPortLabel')}
                                  </FormLabel>
                                  <FormControl>
                                    <Input
                                      inputMode="numeric"
                                      disabled={listenLocked}
                                      {...field}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <p className="text-xs text-muted-foreground md:col-span-2">
                              {t('nodesIngress.card.localPortsHint')}
                            </p>
                          </CollapsibleContent>
                        </Collapsible>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="submit"
                            size="sm"
                            disabled={!dirty || update.isPending}
                          >
                            {update.isPending && (
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            {settings.enabled
                              ? t('nodesIngress.common.save')
                              : t('nodesIngress.card.saveAndTurnOn')}
                          </Button>
                          {dirty && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => form.reset(draftFrom(settings))}
                            >
                              {t('nodesIngress.card.discard')}
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={
                              !settings.enabled || runCheck.isPending || dirty
                            }
                            onClick={() =>
                              runCheck.mutate({ path: { node_id: node.id } })
                            }
                          >
                            {runCheck.isPending ? (
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                              <Radar className="mr-2 h-4 w-4" />
                            )}
                            {t('nodesIngress.card.checkReachability')}
                          </Button>
                        </div>
                      </form>
                    </Form>

                    {settings.enabled && <ListenerStatus settings={settings} />}
                    {shownCheck && <CheckResult check={shownCheck} />}
                  </CollapsibleContent>
                </Collapsible>
              </section>
            )}

            {!workerOff && !tunnelFirst && (
              <div className="border-t pt-4">{tunnels}</div>
            )}

            {!workerOff && (
              <WorkerIngressLease nodeId={node.id} settings={settings} />
            )}
          </div>
        )}

        {node.public_ingress_enabled &&
          (unsupportedCount > 0 ||
            node.public_ingress_unsupported_reasons.length > 0) && (
            <Alert>
              <AlertDescription className="space-y-2">
                <p>
                  {t(
                    selectPluralKey(
                      locale,
                      unsupportedCount,
                      'nodesIngress.card.unsupportedRoutes.one',
                      'nodesIngress.card.unsupportedRoutes.other'
                    ),
                    { count: formatLocalizedNumber(locale, unsupportedCount) }
                  )}
                </p>
                {node.public_ingress_unsupported_reasons.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5">
                    {node.public_ingress_unsupported_reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                )}
              </AlertDescription>
            </Alert>
          )}

        {showEditor && (
          <Collapsible>
            <CollapsibleTrigger className="group flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ChevronRight className="h-4 w-4 transition-transform group-data-[state=open]:rotate-90" />
              {t('nodesIngress.card.limitsTrigger')}
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-3">
              <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                <li>{t('nodesIngress.card.limitsItem1')}</li>
                <li>{t('nodesIngress.card.limitsItem2')}</li>
                <li>{t('nodesIngress.card.limitsItem3')}</li>
                <li>{t('nodesIngress.card.limitsItem4')}</li>
              </ul>
            </CollapsibleContent>
          </Collapsible>
        )}
      </CardContent>
      {verificationDialog}
    </Card>
  )
}

/** What the operator has to do on their network, from the two addresses. */
function NetworkHint({
  listenIp,
  listenScope,
  publicIp,
  publicScope,
  httpPort,
  httpsPort,
}: {
  listenIp?: string
  listenScope?: AddressScope
  publicIp?: string
  publicScope?: AddressScope
  httpPort: string
  httpsPort: string
}) {
  const { t } = useI18n()
  if (!listenIp) return null
  const http = `${listenIp}:${httpPort || 80}`
  const https = `${listenIp}:${httpsPort || 443}`
  if (publicScope === 'cgnat' || (!publicIp && listenScope === 'cgnat')) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {t('nodesIngress.card.networkHint.cgnat', {
            address: publicIp ?? listenIp,
          })}
        </AlertDescription>
      </Alert>
    )
  }
  if (publicScope === 'private' || publicScope === 'local') {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {t('nodesIngress.card.networkHint.privatePublicIp', {
            address: publicIp ?? '',
          })}
        </AlertDescription>
      </Alert>
    )
  }
  if (listenScope === 'private' && !publicIp) {
    return (
      <Alert>
        <AlertDescription>
          {t('nodesIngress.card.networkHint.behindRouterNoPublicIp', {
            listenIp,
            http,
            https,
          })}
        </AlertDescription>
      </Alert>
    )
  }
  if (listenScope === 'private' && publicScope === 'public') {
    return (
      <Alert>
        <AlertDescription>
          {t('nodesIngress.card.networkHint.behindNat', {
            publicIp: publicIp ?? '',
            http,
            https,
          })}
        </AlertDescription>
      </Alert>
    )
  }
  if (listenScope === 'public') {
    const target = publicIp ?? listenIp
    return (
      <p className="text-sm text-muted-foreground">
        {t('nodesIngress.card.networkHint.publicDirect', { target })}
      </p>
    )
  }
  return null
}

function ListenerStatus({ settings }: { settings: PublicIngressSettings }) {
  const { t } = useI18n()
  if (settings.listening_http && settings.listening_https) {
    return (
      <p className="flex items-center gap-2 text-sm">
        <CheckCircle2 className="h-4 w-4 text-green-600" />
        {t('nodesIngress.card.listener.listeningOn', {
          http: settings.listening_http,
          https: settings.listening_https,
        })}
      </p>
    )
  }
  const reason =
    settings.listener_error ??
    (settings.agent_reports
      ? t('nodesIngress.card.listener.waitingToBind')
      : null)
  if (!reason) return null
  return (
    <p className="flex items-start gap-2 text-sm">
      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
      <span>{reason}</span>
    </p>
  )
}

function CheckResult({ check }: { check: PublicIngressCheck }) {
  return (
    <Alert variant={check.ok ? 'default' : 'destructive'}>
      <AlertDescription className="space-y-2">
        <p className="font-medium">{check.summary}</p>
        {check.steps.length > 0 && (
          <ul className="space-y-1">
            {check.steps.map((step) => (
              <li key={step.step} className="flex items-start gap-2 text-sm">
                {step.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                )}
                <span>{step.message}</span>
              </li>
            ))}
          </ul>
        )}
      </AlertDescription>
    </Alert>
  )
}

function WorkerCommand({ command, hint }: { command: string; hint?: string }) {
  const { t } = useI18n()
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2 rounded-md bg-muted px-3 py-1.5 font-mono text-xs">
        <ScrollRegion
          className="min-w-0 flex-1 overflow-x-auto"
          regionLabel={t('nodesIngress.card.commandRegionLabel')}
        >
          <code className="whitespace-pre">{command}</code>
        </ScrollRegion>
        <CopyButton
          minimal
          className="h-6 w-6 shrink-0"
          value={command}
          label={t('nodesIngress.card.copyCommand')}
        />
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}
