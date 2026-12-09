// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  createNotificationRouteMutation,
  getNotificationRouteOptions,
  listNotificationProvidersOptions,
  listNotificationRoutesQueryKey,
  updateNotificationRouteMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { RouteTestButton } from '@/components/monitoring/RouteTestButton'
import type { NotificationProviderResponse } from '@/api/client/types.gen'
import {
  configuredSlackChannel,
  severities,
  severityLabels,
  severityRangeLabel,
} from '@/components/monitoring/notificationRouteUtils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { EmptyState } from '@/components/ui/empty-state'
import { ReadFailure } from '@/components/ui/read-failure'
import { isVerifiedNotFound } from '@/lib/read-failure'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { PageHeader } from '@/components/layout/PageContainer'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n, type TranslationKey } from '@/i18n'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, BellRing, Route as RouteIcon } from 'lucide-react'
import { FormEvent, useEffect, useMemo, useState } from 'react'
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router'
import {
  locationPath,
  returnNavigation,
  safeReturnTo,
  withReturnTo,
} from '@/lib/safe-return-to'
import { toast } from 'sonner'

type RouteDraft = {
  name: string
  enabled: boolean
  min_severity: string
  max_severity: string
  provider_ids: number[]
}

type RouteFieldErrors = {
  name?: 'required'
  providers?: 'required'
}

const SEVERITY_LABEL_KEYS: Record<string, TranslationKey> = {
  debug: 'notifications.severity.debug',
  info: 'notifications.severity.info',
  warning: 'notifications.severity.warning',
  error: 'notifications.severity.error',
  critical: 'notifications.severity.critical',
  emergency: 'notifications.severity.emergency',
}

// Ids of the elements focus can move to when a field is invalid.
const ROUTE_NAME_ID = 'route-name'
const ROUTE_NAME_ERROR_ID = 'route-name-error'
const ROUTE_PROVIDERS_ERROR_ID = 'route-providers-error'
const ROUTE_FIRST_PROVIDER_ID = 'route-provider-first'
const ROUTE_ADD_PROVIDER_ID = 'route-add-provider'
const ROUTE_PROVIDERS_FAILURE_ID = 'route-providers-failure'

const emptyDraft = (): RouteDraft => ({
  name: '',
  enabled: true,
  min_severity: 'debug',
  max_severity: 'emergency',
  provider_ids: [],
})

export function NotificationRouteForm() {
  const { t } = useI18n()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  // Set when a task sent the user here to add a route first.
  const returnTo = safeReturnTo(searchParams.get('returnTo'))
  const queryClient = useQueryClient()
  const { setBreadcrumbs } = useBreadcrumbs()
  const routeId = Number.parseInt(id || '0', 10)
  const isEditing = Boolean(id)

  usePageTitle(
    isEditing
      ? t('notificationRouteForm.pageTitleEdit')
      : t('notificationRouteForm.pageTitleCreate')
  )

  const {
    data: providers,
    isLoading: providersLoading,
    isError: providersError,
    error: providersReadError,
    refetch: refetchProviders,
    isFetching: providersFetching,
  } = useQuery({
    ...listNotificationProvidersOptions({ query: { page_size: 100 } }),
  })
  const {
    data: route,
    isLoading: routeLoading,
    isError: routeError,
    error: routeReadError,
    refetch: refetchRoute,
    isFetching: routeFetching,
  } = useQuery({
    ...getNotificationRouteOptions({ path: { id: routeId } }),
    enabled: isEditing && Number.isInteger(routeId) && routeId > 0,
  })
  const [draftChanges, setDraftChanges] = useState<Partial<RouteDraft>>({})
  const [fieldErrors, setFieldErrors] = useState<RouteFieldErrors>({})
  const baseDraft = useMemo<RouteDraft>(
    () =>
      route
        ? {
            name: route.name,
            enabled: route.enabled,
            min_severity: route.min_severity,
            max_severity: route.max_severity,
            provider_ids: route.provider_ids,
          }
        : emptyDraft(),
    [route]
  )
  const draft = useMemo(
    () => ({ ...baseDraft, ...draftChanges }),
    [baseDraft, draftChanges]
  )
  const setDraft = (update: (current: RouteDraft) => RouteDraft) => {
    setDraftChanges((current) => update({ ...baseDraft, ...current }))
  }

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      {
        label: t('notificationRouteForm.breadcrumbRoutes'),
        href: '/settings/notifications?tab=routes',
      },
      {
        label: isEditing
          ? route?.name || t('notificationRouteForm.breadcrumbEditFallback')
          : t('notifications.routes.createRoute'),
      },
    ])
  }, [isEditing, route?.name, setBreadcrumbs, t])

  const providerById = useMemo(
    () =>
      new Map(
        (providers || []).map((provider: NotificationProviderResponse) => [
          provider.id,
          provider,
        ])
      ),
    [providers]
  )

  const returnToRoutes = () =>
    returnTo
      ? navigate(returnTo, returnNavigation())
      : navigate('/settings/notifications?tab=routes')
  const onSaved = async (message: string) => {
    await queryClient.invalidateQueries({
      queryKey: listNotificationRoutesQueryKey(),
    })
    toast.success(message)
    returnToRoutes()
  }

  const createMutation = useMutation({
    ...createNotificationRouteMutation(),
    meta: { errorTitle: t('notificationRouteForm.createErrorTitle') },
    onSuccess: () => onSaved(t('notificationRouteForm.createdToast')),
  })
  const updateMutation = useMutation({
    ...updateNotificationRouteMutation(),
    meta: { errorTitle: t('notificationRouteForm.updateErrorTitle') },
    onSuccess: () => onSaved(t('notificationRouteForm.updatedToast')),
  })

  const toggleProvider = (providerId: number, checked: boolean) => {
    setFieldErrors((current) => ({ ...current, providers: undefined }))
    setDraft((current) => ({
      ...current,
      provider_ids: checked
        ? [...current.provider_ids, providerId]
        : current.provider_ids.filter((candidate) => candidate !== providerId),
    }))
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Report every missing field at once, each next to its own control.
    const errors: RouteFieldErrors = {}
    if (!draft.name.trim()) {
      errors.name = 'required'
    }
    if (draft.provider_ids.length === 0) {
      errors.providers = 'required'
    }
    setFieldErrors(errors)
    if (errors.name || errors.providers) {
      // Destinations render above the name (`order-first`), so the first
      // invalid field on screen is the destinations list.
      // Which control stands for the destinations depends on whether the
      // providers loaded, so take the first one that is actually on the page.
      const candidates = errors.providers
        ? [
            ROUTE_FIRST_PROVIDER_ID,
            ROUTE_ADD_PROVIDER_ID,
            ROUTE_PROVIDERS_FAILURE_ID,
            ROUTE_NAME_ID,
          ]
        : [ROUTE_NAME_ID]
      candidates
        .map((id) => document.getElementById(id))
        .find((element) => element !== null)
        ?.focus()
      return
    }

    if (isEditing) {
      updateMutation.mutate({
        path: { id: routeId },
        body: draft,
      })
    } else {
      createMutation.mutate({ body: draft })
    }
  }

  const isLoading = providersLoading || (isEditing && routeLoading)
  const isSaving = createMutation.isPending || updateMutation.isPending

  const nameErrorMessage = fieldErrors.name
    ? t('notificationRouteForm.validation.nameRequired')
    : undefined
  const providersErrorMessage = fieldErrors.providers
    ? t('notificationRouteForm.validation.providersRequired')
    : undefined

  // "Not found" only for an id that can never exist or a verified 404. A
  // failed or refused read (5xx, network, 401/403) is reported as such.
  if (
    (routeError && isVerifiedNotFound(routeReadError)) ||
    (isEditing && (!Number.isInteger(routeId) || routeId <= 0))
  ) {
    return (
      <div className="w-full min-w-0 space-y-6">
        <EmptyState
          icon={RouteIcon}
          title={t('notificationRouteForm.notFoundTitle')}
          description={t('notificationRouteForm.notFoundDescription')}
          action={
            <Button onClick={returnToRoutes}>
              {t('notificationRouteForm.backToRoutes')}
            </Button>
          }
        />
      </div>
    )
  }

  if (routeError && !route) {
    return (
      <div className="w-full min-w-0 space-y-4">
        <ReadFailure
          resource={t('notificationRouteForm.readFailureResource')}
          error={routeReadError}
          onRetry={() => refetchRoute()}
          retrying={routeFetching}
        />
        <Button variant="outline" onClick={returnToRoutes}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          {returnTo
            ? t('common.back')
            : t('notificationRouteForm.backToRoutes')}
        </Button>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="w-full min-w-0 space-y-6">
        <div className="space-y-4">
          <Button variant="ghost" className="-ml-3" onClick={returnToRoutes}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {returnTo
              ? t('common.back')
              : t('notificationRouteForm.backToRoutes')}
          </Button>
          <PageHeader
            title={
              isEditing
                ? t('notificationRouteForm.pageTitleEdit')
                : t('notificationRouteForm.pageTitleCreate')
            }
            description={t('notificationRouteForm.description')}
            actions={
              isEditing && route ? (
                <RouteTestButton routeId={route.id} routeName={route.name} />
              ) : undefined
            }
          />
          {routeError && route && (
            <ReadFailure
              resource={t('notificationRouteForm.readFailureResource')}
              error={routeReadError}
              cached
              onRetry={() => refetchRoute()}
              retrying={routeFetching}
            />
          )}
        </div>

        <form onSubmit={save}>
          <div className="grid gap-6">
            <Card>
              <CardHeader>
                <CardTitle>{t('notificationRouteForm.configTitle')}</CardTitle>
                <CardDescription>
                  {t('notificationRouteForm.configDescription')}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                <div className="space-y-2">
                  <Label htmlFor={ROUTE_NAME_ID}>
                    {t('notificationRouteForm.nameLabel')}
                  </Label>
                  <Input
                    id={ROUTE_NAME_ID}
                    value={draft.name}
                    placeholder={t('notificationRouteForm.namePlaceholder')}
                    disabled={isLoading}
                    aria-invalid={nameErrorMessage ? true : undefined}
                    aria-describedby={
                      nameErrorMessage ? ROUTE_NAME_ERROR_ID : undefined
                    }
                    onChange={(event) => {
                      setFieldErrors((current) => ({
                        ...current,
                        name: undefined,
                      }))
                      setDraft((current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }}
                  />
                  {nameErrorMessage && (
                    <p
                      id={ROUTE_NAME_ERROR_ID}
                      className="text-sm font-medium text-destructive"
                    >
                      {nameErrorMessage}
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <Label>{t('notificationRouteForm.severityRangeLabel')}</Label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">
                        {t('notificationRouteForm.severityFrom')}
                      </p>
                      <Select
                        value={draft.min_severity}
                        disabled={isLoading}
                        onValueChange={(min_severity) =>
                          setDraft((current) => ({
                            ...current,
                            min_severity,
                            max_severity:
                              severities.indexOf(min_severity) >
                              severities.indexOf(current.max_severity)
                                ? min_severity
                                : current.max_severity,
                          }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {severities.map((severity) => (
                            <SelectItem key={severity} value={severity}>
                              {SEVERITY_LABEL_KEYS[severity]
                                ? t(SEVERITY_LABEL_KEYS[severity])
                                : severityLabels[severity]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">
                        {t('notificationRouteForm.severityThrough')}
                      </p>
                      <Select
                        value={draft.max_severity}
                        disabled={isLoading}
                        onValueChange={(max_severity) =>
                          setDraft((current) => ({
                            ...current,
                            min_severity:
                              severities.indexOf(max_severity) <
                              severities.indexOf(current.min_severity)
                                ? max_severity
                                : current.min_severity,
                            max_severity,
                          }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {severities.map((severity) => (
                            <SelectItem key={severity} value={severity}>
                              {SEVERITY_LABEL_KEYS[severity]
                                ? t(SEVERITY_LABEL_KEYS[severity])
                                : severityLabels[severity]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Badge variant="secondary">
                    {severityRangeLabel(
                      draft.min_severity,
                      draft.max_severity,
                      t
                    )}
                  </Badge>
                </div>

                <div className="order-first space-y-3">
                  <div>
                    <Label>
                      {t('notificationRouteForm.destinationsLabel')}
                    </Label>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t('notificationRouteForm.destinationsDescription')}
                    </p>
                  </div>
                  {providersError && !providers ? (
                    <div id={ROUTE_PROVIDERS_FAILURE_ID} tabIndex={-1}>
                      <ReadFailure
                        resource={t(
                          'notifications.providers.readFailureResource'
                        )}
                        error={providersReadError}
                        onRetry={() => refetchProviders()}
                        retrying={providersFetching}
                      />
                    </div>
                  ) : !providersLoading && providers?.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-6 text-center">
                      <BellRing className="mx-auto mb-3 h-6 w-6 text-muted-foreground" />
                      <p className="font-medium">
                        {t('notificationRouteForm.noProvidersTitle')}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {t('notificationRouteForm.noProvidersDescription')}
                      </p>
                      <Button
                        id={ROUTE_ADD_PROVIDER_ID}
                        type="button"
                        variant="outline"
                        className="mt-4"
                        aria-describedby={
                          providersErrorMessage
                            ? ROUTE_PROVIDERS_ERROR_ID
                            : undefined
                        }
                        onClick={() =>
                          navigate(
                            withReturnTo(
                              '/settings/notifications/new',
                              locationPath(location)
                            )
                          )
                        }
                      >
                        {t('notifications.routes.addProvider')}
                      </Button>
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {providers?.map((provider, index) => {
                        const selected = draft.provider_ids.includes(
                          provider.id
                        )
                        const channel = configuredSlackChannel(provider)
                        return (
                          <label
                            key={provider.id}
                            className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors hover:bg-muted/40"
                          >
                            <Checkbox
                              id={
                                index === 0
                                  ? ROUTE_FIRST_PROVIDER_ID
                                  : undefined
                              }
                              className="mt-0.5"
                              checked={selected}
                              disabled={isLoading}
                              aria-invalid={
                                providersErrorMessage ? true : undefined
                              }
                              aria-describedby={
                                providersErrorMessage
                                  ? ROUTE_PROVIDERS_ERROR_ID
                                  : undefined
                              }
                              onCheckedChange={(checked) =>
                                toggleProvider(provider.id, checked === true)
                              }
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">
                                {provider.name}
                              </span>
                              <span className="mt-1 block text-xs capitalize text-muted-foreground">
                                {provider.provider_type}
                                {channel ? ` · ${channel}` : ''}
                              </span>
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  )}
                  {providersErrorMessage && (
                    <p
                      id={ROUTE_PROVIDERS_ERROR_ID}
                      className="text-sm font-medium text-destructive"
                    >
                      {providersErrorMessage}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {t('notificationRouteForm.deliveryTitle')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <Label htmlFor="route-enabled">
                        {t('notificationRouteForm.routeEnabledLabel')}
                      </Label>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t('notificationRouteForm.routeEnabledDescription')}
                      </p>
                    </div>
                    <Switch
                      id="route-enabled"
                      checked={draft.enabled}
                      disabled={isLoading}
                      onCheckedChange={(enabled) =>
                        setDraft((current) => ({ ...current, enabled }))
                      }
                    />
                  </div>
                  <div className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
                    {t('notificationRouteForm.deliveryBehaviorNote')}
                  </div>
                  {draft.provider_ids.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {t('notificationRouteForm.selectedDestinations')}
                      </p>
                      {draft.provider_ids.map((providerId) => (
                        <div key={providerId} className="text-sm">
                          {providerById.get(providerId)?.name ||
                            t('notifications.routes.providerFallback', {
                              id: providerId,
                            })}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <div className="flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="sm:min-w-28"
                  onClick={returnToRoutes}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="submit"
                  className="sm:min-w-36"
                  disabled={isLoading || isSaving}
                >
                  {isSaving
                    ? t('notificationRouteForm.saving')
                    : isEditing
                      ? t('common.save')
                      : t('notificationRouteForm.createSubmit')}
                </Button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
