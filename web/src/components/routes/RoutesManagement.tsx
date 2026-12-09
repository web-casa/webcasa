// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

'use client'

import {
  deleteRoute,
  ListRoutesResponse,
  RouteResponse,
  updateRoute,
} from '@/api/client'
import { AdminOnlyNote } from '@/components/ui/admin-only-note'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CreateActionButton } from '@/components/ui/create-action-button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { NumberInput } from '@/components/ui/number-input'
import { ReadFailure } from '@/components/ui/read-failure'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import {
  Globe,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Router,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { useCurrentUserRole } from '@/hooks/useCurrentUserRole'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { useI18n, type TranslateFn } from '@/i18n'

interface RoutesManagementProps {
  routes?: ListRoutesResponse
  isLoading: boolean
  /** The route list read's error. A failed read is never an empty list. */
  error?: unknown
  /** Whether the route list is being re-read (drives the Retry button). */
  retrying?: boolean
  reloadRoutes: () => void
}

const createEditRouteSchema = (t: TranslateFn) =>
  z.object({
    domain: z.string().min(1, t('routesPage.validation.domainRequired')),
    host: z.string().min(1, t('routesPage.validation.hostRequired')),
    port: z
      .number({ message: t('routesPage.validation.portRequired') })
      .min(1, t('routesPage.validation.portRequired'))
      .max(65535, t('routesPage.validation.portMax')),
  })

type EditRouteFormData = z.infer<ReturnType<typeof createEditRouteSchema>>

export function RoutesManagement({
  routes,
  isLoading,
  error,
  retrying = false,
  reloadRoutes,
}: RoutesManagementProps) {
  const { t, locale } = useI18n()
  // Checked before the empty branch: a refused or failed read must not claim
  // no routes are configured and invite the operator to add one.
  const readFailed = error != null
  // Adding a route needs the load balancer write permission; offering it to a
  // role that cannot use it just leads to a refusal.
  const canManageRoutes = useIsInstanceAdmin()
  const currentRole = useCurrentUserRole()
  const [routeToDelete, setRouteToDelete] = useState<string | null>(null)
  const [editRoute, setEditRoute] = useState<RouteResponse | null>(null)

  const updateRouteMutation = useMutation({
    mutationFn: (data: { domain: string; host: string; port: number }) =>
      updateRoute({
        path: { domain: data.domain },
        body: {
          enabled: true,
          host: data.host,
          port: data.port,
        },
        throwOnError: true,
      }),
    meta: {
      errorTitle: t('routesPage.updateErrorTitle'),
    },
    onSuccess: () => {
      setEditRoute(null)
      toast.success(t('routesPage.updatedToast'))
      reloadRoutes()
    },
  })

  const deleteRouteMutation = useMutation({
    mutationFn: (domain: string) =>
      deleteRoute({ path: { domain }, throwOnError: true }),
    meta: {
      errorTitle: t('routesPage.deleteErrorTitle'),
    },
    onSuccess: () => {
      toast.success(t('routesPage.deletedToast'))
      reloadRoutes()
      setRouteToDelete(null)
    },
  })

  const editResolver = useMemo(() => zodResolver(createEditRouteSchema(t)), [t])

  const editForm = useForm<EditRouteFormData>({
    resolver: editResolver,
    defaultValues: {
      domain: '',
      host: '',
      port: 80,
    },
  })

  useEffect(() => {
    const errorFields = Object.keys(editForm.formState.errors) as Array<
      keyof EditRouteFormData
    >
    if (errorFields.length > 0) {
      void editForm.trigger(errorFields)
    }
    // Re-validate only currently errored fields when switching language.
  }, [locale, editForm])

  useEffect(() => {
    if (editRoute) {
      editForm.reset({
        domain: editRoute.domain,
        host: editRoute.host,
        port: editRoute.port,
      })
    }
  }, [editRoute, editForm])

  const onEditSubmit = async (data: EditRouteFormData) => {
    await updateRouteMutation.mutateAsync({
      domain: data.domain,
      host: data.host,
      port: data.port,
    })
    editForm.reset()
  }

  const formatRouteType = (routeType: string) => {
    if (routeType === 'tls') {
      return (
        <Badge variant="outline" className="gap-1">
          <Lock className="h-3 w-3" />
          TLS/SNI
        </Badge>
      )
    }
    return (
      <Badge variant="secondary" className="gap-1">
        <Globe className="h-3 w-3" />
        HTTP
      </Badge>
    )
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">{t('routesPage.title')}</h2>
          <p className="text-sm text-muted-foreground">
            {t('routesPage.description')}
          </p>
        </div>
        {canManageRoutes && (
          <CreateActionButton
            to="/settings/load-balancer/add"
            label={t('routesPage.addRoute')}
          />
        )}
      </div>

      {!canManageRoutes && (
        <AdminOnlyNote
          action={t('routesPage.adminAction')}
          role={currentRole}
        />
      )}

      {readFailed && !!routes?.length && (
        <ReadFailure
          resource={t('routesPage.readFailureResource')}
          error={error}
          cached
          onRetry={reloadRoutes}
          retrying={retrying}
        />
      )}

      {isLoading ? (
        <Card>
          <div className="p-4 space-y-4">
            {[...Array(3)].map((_, i) => (
              <div
                key={i}
                className="flex items-center justify-between py-4 animate-pulse"
              >
                <div className="space-y-2">
                  <div className="h-4 w-48 bg-muted rounded" />
                  <div className="h-4 w-32 bg-muted rounded" />
                </div>
                <div className="h-8 w-8 bg-muted rounded" />
              </div>
            ))}
          </div>
        </Card>
      ) : readFailed && !routes?.length ? (
        <ReadFailure
          resource={t('routesPage.readFailureResource')}
          error={error}
          onRetry={reloadRoutes}
          retrying={retrying}
        />
      ) : !routes?.length ? (
        <EmptyState
          size="compact"
          icon={Router}
          title={t('routesPage.emptyTitle')}
          description={t('routesPage.emptyDescription')}
          action={
            canManageRoutes ? (
              <Button asChild>
                <Link to="/settings/load-balancer/add">
                  <Plus className="mr-2 h-4 w-4" />
                  {t('routesPage.addRoute')}
                </Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <div className="divide-y">
            {routes.map((route) => (
              <div
                key={route.id}
                className="flex items-center justify-between p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-medium">{route.domain}</h3>
                        {formatRouteType(route.route_type)}
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        <span className="font-mono">
                          {route.host}:{route.port}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
                <div className="ml-4">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreHorizontal className="h-4 w-4" />
                        <span className="sr-only">
                          {t('routesPage.openMenuSr')}
                        </span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setEditRoute(route)}>
                        <Pencil className="mr-2 h-4 w-4" />
                        {t('common.edit')}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setRouteToDelete(route.domain)}
                        className="text-destructive"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        {t('common.delete')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Edit Dialog */}
      <Dialog
        open={!!editRoute}
        onOpenChange={(open) => !open && setEditRoute(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('routesPage.editDialogTitle')}</DialogTitle>
          </DialogHeader>
          <Form {...editForm}>
            <form
              onSubmit={editForm.handleSubmit(onEditSubmit)}
              className="space-y-6"
            >
              <FormField
                control={editForm.control}
                name="domain"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('routesPage.domainLabel')}</FormLabel>
                    <FormControl>
                      <Input disabled {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editForm.control}
                name="host"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('routesPage.hostLabel')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t('routesPage.hostPlaceholder')}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editForm.control}
                name="port"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('routesPage.portLabel')}</FormLabel>
                    <FormControl>
                      <NumberInput
                        placeholder="8080"
                        min={1}
                        max={65535}
                        step={1}
                        name={field.name}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        value={field.value}
                        onValueChange={(value) =>
                          field.onChange(value ?? Number.NaN)
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end">
                <Button type="submit" disabled={updateRouteMutation.isPending}>
                  {updateRouteMutation.isPending
                    ? t('routesPage.saving')
                    : t('common.save')}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={routeToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setRouteToDelete(null)
        }}
        resourceType={t('routesPage.deleteResourceType')}
        resourceName={routeToDelete ?? ''}
        consequences={t('routesPage.deleteConsequences')}
        isPending={deleteRouteMutation.isPending}
        onConfirm={() => {
          if (routeToDelete) deleteRouteMutation.mutate(routeToDelete)
        }}
      />
    </div>
  )
}
