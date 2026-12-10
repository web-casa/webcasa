// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod/v4'
import { toast } from 'sonner'
import { AlertTriangle, ArrowRight, Loader2, Trash2 } from 'lucide-react'
import {
  createGroupRouteMutation,
  deleteGroupRouteMutation,
  listGroupRoutesOptions,
  listGroupRoutesQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  EnvironmentResponse,
  GroupRouteResponse,
  ProjectGroupResponse,
} from '@/api/client'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useI18n, type TranslateFn } from '@/i18n'
import { getErrorMessage } from '@/utils/errorHandling'
import { RouteAddresses } from './GroupRoutesSummary'
import { useServiceEnvironments } from './service-urls'

const DEFAULT_PREFIX = '/api'

function createRouteSchema(t: TranslateFn) {
  return z.object({
    source: z.string().min(1, t('groupRoutes.validation.sourceRequired')),
    target: z.string().min(1, t('groupRoutes.validation.targetRequired')),
    prefix: z
      .string()
      .trim()
      .min(1, t('groupRoutes.validation.prefixRequired')),
    strip: z.boolean(),
  })
}

type RouteValues = z.infer<ReturnType<typeof createRouteSchema>>

/**
 * Path routes (ADR 050): a service's domains hand a path such as `/api` to
 * another service of the project, so an app that calls a same-origin API
 * works without CORS or a second domain.
 */
export function GroupRoutesSettings({
  group,
}: {
  group: ProjectGroupResponse
}) {
  const { locale, t } = useI18n()
  const queryClient = useQueryClient()
  const path = { group_id: group.id }
  const routes = useQuery(listGroupRoutesOptions({ path }))
  const create = useMutation(createGroupRouteMutation())
  const remove = useMutation({
    ...deleteGroupRouteMutation(),
    meta: { errorTitle: t('groupRoutes.remove.errorTitle') },
  })

  const services = group.projects
  const environments = useServiceEnvironments(services.map((p) => p.id))
  const resolver = useMemo(() => zodResolver(createRouteSchema(t)), [t])
  const form = useForm<RouteValues>({
    resolver,
    defaultValues: {
      source: '',
      target: '',
      prefix: DEFAULT_PREFIX,
      strip: false,
    },
  })

  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    const clientErrorFields = (
      Object.entries(form.formState.errors) as Array<
        [keyof RouteValues | 'root', { type?: string } | undefined]
      >
    )
      .filter(
        ([field, err]) =>
          field !== 'root' &&
          err &&
          err.type !== 'server' &&
          err.type !== 'manual'
      )
      .map(([field]) => field as keyof RouteValues)
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields)
    }
  }, [locale, form])

  const [source, target, prefix] = useWatch({
    control: form.control,
    name: ['source', 'target', 'prefix'],
  })
  // Removing a route changes live traffic, so it is confirmed first.
  const [confirming, setConfirming] = useState<GroupRouteResponse | null>(null)

  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: listGroupRoutesQueryKey({ path }),
    })

  const [submitError, setSubmitError] = useState<unknown>(null)

  const add = async (values: RouteValues) => {
    setSubmitError(null)
    try {
      const created = await create.mutateAsync({
        path,
        body: {
          source_project_id: Number(values.source),
          target_project_id: Number(values.target),
          path_prefix: values.prefix,
          strip_prefix: values.strip,
        },
      })
      await refresh()
      toast.success(
        t('groupRoutes.add.toastSuccess', {
          source: created.source_project_name,
          prefix: created.path_prefix,
          target: created.target_project_name,
        })
      )
      // The services stay chosen: routes are often added in a row.
      form.setValue('prefix', DEFAULT_PREFIX)
      form.setValue('strip', false)
    } catch (err) {
      setSubmitError(err)
    }
  }

  const rootErrorMessage =
    submitError !== null
      ? getErrorMessage(submitError, t('groupRoutes.add.errorFallback'), t)
      : form.formState.errors.root?.message

  const removeRoute = async (route: GroupRouteResponse) => {
    try {
      await remove.mutateAsync({
        path: { group_id: group.id, route_id: route.id },
      })
      await refresh()
      toast.success(
        t('groupRoutes.remove.toastSuccess', {
          source: route.source_project_name,
          prefix: route.path_prefix,
        })
      )
    } catch {
      // The app-wide mutation handler already toasts this failure.
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm text-muted-foreground">
          {t('groupRoutes.descriptionIntroPrefix')}
          <code>/api</code>
          {t('groupRoutes.descriptionIntroSuffix')}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('groupRoutes.descriptionSecurity')}
        </p>
      </div>

      {routes.isLoading ? (
        <div
          role="status"
          className="divide-y rounded-lg border"
          aria-busy="true"
          aria-label={t('groupRoutes.loadingAria')}
        >
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center gap-2 px-3 py-2.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-12" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
      ) : routes.isError ? (
        <div
          role="alert"
          className="flex items-center gap-2 text-sm text-destructive"
        >
          <AlertTriangle className="size-4 shrink-0" />
          <span className="flex-1">
            {getErrorMessage(
              routes.error,
              t('groupRoutes.loadErrorFallback'),
              t
            )}
          </span>
          <Button variant="outline" size="sm" onClick={() => routes.refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : (routes.data ?? []).length > 0 ? (
        <div className="divide-y rounded-lg border">
          {(routes.data ?? []).map((route) => (
            <RouteRow
              key={route.id}
              route={route}
              slugOf={(id) => services.find((p) => p.id === id)?.slug}
              environmentsById={environments.byId}
              removing={
                remove.isPending && remove.variables?.path.route_id === route.id
              }
              onRemove={() => setConfirming(route)}
            />
          ))}
        </div>
      ) : null}

      <ConfirmDeleteDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open) setConfirming(null)
        }}
        resourceType={t('groupRoutes.remove.resourceType')}
        resourceName={confirming?.path_prefix ?? ''}
        verb={t('groupSettings.services.removeButton')}
        confirmLabel={t('groupRoutes.remove.confirmLabel')}
        consequences={t('groupRoutes.remove.consequences', {
          prefix: confirming?.path_prefix ?? '',
          source: confirming?.source_project_name ?? '',
          target: confirming?.target_project_name ?? '',
        })}
        irreversible={false}
        onConfirm={() => {
          const route = confirming
          setConfirming(null)
          if (route) void removeRoute(route)
        }}
      />

      {services.length < 2 ? (
        <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
          {t('groupRoutes.needTwoServices')}
        </p>
      ) : (
        <Form {...form}>
          <form
            onSubmit={(event) => void form.handleSubmit(add)(event)}
            className="space-y-3 rounded-lg border border-dashed px-4 py-4"
          >
            <div className="grid gap-3 sm:grid-cols-[1fr_8rem_1fr]">
              <FormField
                control={form.control}
                name="source"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel htmlFor="route-source">
                      {t('groupRoutes.form.sourceLabel')}
                    </FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger id="route-source">
                          <SelectValue
                            placeholder={t(
                              'groupRoutes.form.servicePlaceholder'
                            )}
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {services.map((p) => (
                          <SelectItem key={p.id} value={String(p.id)}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="prefix"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel htmlFor="route-prefix">
                      {t('groupRoutes.form.pathLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        id="route-prefix"
                        className="font-mono"
                        placeholder="/api"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="target"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel htmlFor="route-target">
                      {t('groupRoutes.form.targetLabel')}
                    </FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger id="route-target">
                          <SelectValue
                            placeholder={t(
                              'groupRoutes.form.servicePlaceholder'
                            )}
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {services
                          .filter((p) => String(p.id) !== source)
                          .map((p) => (
                            <SelectItem key={p.id} value={String(p.id)}>
                              {p.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="strip"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2 space-y-0">
                  <FormControl>
                    <Switch
                      id="route-strip"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <FormLabel htmlFor="route-strip" className="font-normal">
                    {t('groupRoutes.form.stripPrefixStart')}
                    <code>{prefix || DEFAULT_PREFIX}/users</code>
                    {t('groupRoutes.form.stripPrefixMiddle')}
                    <code>/users</code>
                    {t('groupRoutes.form.stripPrefixEnd')}
                  </FormLabel>
                </FormItem>
              )}
            />
            {rootErrorMessage && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {rootErrorMessage}
              </p>
            )}
            <Button
              type="submit"
              size="sm"
              disabled={
                !source || !target || source === target || create.isPending
              }
            >
              {create.isPending
                ? t('groupRoutes.form.adding')
                : t('groupRoutes.form.addButton')}
            </Button>
          </form>
        </Form>
      )}
    </div>
  )
}

function RouteRow({
  route,
  slugOf,
  environmentsById,
  removing,
  onRemove,
}: {
  route: GroupRouteResponse
  slugOf: (id: number) => string | undefined
  environmentsById: Map<number, EnvironmentResponse>
  removing: boolean
  onRemove: () => void
}) {
  const { t } = useI18n()
  const service = (id: number, name: string) => {
    const slug = slugOf(id)
    return slug ? (
      <Link to={`/projects/${slug}`} className="font-medium hover:underline">
        {name}
      </Link>
    ) : (
      <span className="font-medium">{name}</span>
    )
  }
  return (
    <div className="space-y-1 px-3 py-2">
      <div className="flex items-center gap-2 text-sm">
        {service(route.source_project_id, route.source_project_name)}
        <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
          {route.path_prefix}
        </code>
        <ArrowRight
          className="size-3.5 text-muted-foreground"
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 truncate">
          {service(route.target_project_id, route.target_project_name)}
        </span>
        {route.strip_prefix && (
          <span className="text-xs text-muted-foreground">
            {t('groupRoutes.prefixRemoved')}
          </span>
        )}
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('groupRoutes.remove.aria', {
            prefix: route.path_prefix,
          })}
          disabled={removing}
          onClick={onRemove}
        >
          {removing ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Trash2 className="size-4" />
          )}
        </Button>
      </div>
      <RouteAddresses route={route} environmentsById={environmentsById} />
    </div>
  )
}
