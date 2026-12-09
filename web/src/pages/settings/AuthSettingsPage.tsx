// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  deleteOidcProviderMutation,
  listOidcProvidersOptions,
  listOidcProvidersQueryKey,
  updateOidcProviderMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { OidcProviderResponse } from '@/api/client/types.gen'
import {
  formatOidcTemplateLabel,
  problemMessage,
} from '@/components/settings/oidc-provider-constants'
import { PageHeader } from '@/components/layout/PageContainer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { ReadFailure } from '@/components/ui/read-failure'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ChevronRight,
  Cloud,
  EllipsisVertical,
  KeyRound,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react'
import type { ComponentType, SVGProps } from 'react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { SiAuth0, SiGoogle, SiKeycloak, SiOkta } from 'react-icons/si'
import { toast } from 'sonner'

function providerIcon(
  template?: string
): ComponentType<SVGProps<SVGSVGElement>> {
  switch (template) {
    case 'keycloak':
      return SiKeycloak
    case 'okta':
      return SiOkta
    case 'auth0':
      return SiAuth0
    case 'google':
      return SiGoogle
    case 'azure-ad':
      return Cloud
    case 'temps_cloud':
      return Cloud
    case 'generic':
    default:
      return Lock
  }
}

export function AuthSettingsPage() {
  const { t } = useI18n()
  usePageTitle(t('settingsAuth.pageTitle'))
  const { setBreadcrumbs } = useBreadcrumbs()
  const queryClient = useQueryClient()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const [deleteTarget, setDeleteTarget] = useState<OidcProviderResponse | null>(
    null
  )

  const providersQuery = useQuery(listOidcProvidersOptions())

  const updateProvider = useMutation({
    ...updateOidcProviderMutation(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: listOidcProvidersQueryKey(),
      })
    },
    onError: (error, variables) => {
      if (
        handleSensitiveActionError(error, () =>
          updateProvider.mutate(variables)
        )
      ) {
        return
      }
      toast.error(problemMessage(error, t('settingsAuth.toast.updateFailed')))
    },
  })

  const deleteProvider = useMutation({
    ...deleteOidcProviderMutation(),
    onSuccess: async () => {
      toast.success(t('settingsAuth.toast.removed'))
      setDeleteTarget(null)
      await queryClient.invalidateQueries({
        queryKey: listOidcProvidersQueryKey(),
      })
    },
    onError: (error) => {
      setDeleteTarget(null)
      toast.error(problemMessage(error, t('settingsAuth.toast.deleteFailed')))
    },
  })

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: t('settingsAuth.pageTitle') },
    ])
  }, [setBreadcrumbs, t])

  const providers = providersQuery.data ?? []
  // The "no providers" empty state is a statement about the installation, so
  // it needs a read that succeeded. A refused or failed read knows nothing.
  const providersUnknown =
    providersQuery.isError && providersQuery.data === undefined

  const handleToggle = (provider: OidcProviderResponse, enabled: boolean) => {
    updateProvider.mutate({
      path: { provider_id: provider.id },
      body: { enabled },
    })
  }

  const managedByCloudTooltip = t('settingsAuth.managedByCloudTooltip')

  return (
    <div className="space-y-6">
      {verificationDialog}
      <PageHeader
        title={t('settingsAuth.pageTitle')}
        description={t('settingsAuth.description')}
        actions={
          !providersQuery.isLoading && providers.length > 0 ? (
            <Button asChild>
              <Link to="/settings/auth/new">
                <Plus className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">
                  {t('settingsAuth.addProvider')}
                </span>
                <span className="sm:hidden">{t('common.add')}</span>
              </Link>
            </Button>
          ) : undefined
        }
      />

      {providersQuery.isError && (
        <ReadFailure
          resource={t('settingsAuth.resource')}
          error={providersQuery.error}
          cached={!providersUnknown}
          onRetry={() => void providersQuery.refetch()}
          retrying={providersQuery.isFetching}
        />
      )}

      {providersUnknown ? null : providersQuery.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((idx) => (
            <Skeleton key={idx} className="h-14 w-full rounded-md" />
          ))}
        </div>
      ) : providers.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5" />
              {t('settingsAuth.cardTitle')}
            </CardTitle>
            <CardDescription>
              {t('settingsAuth.cardDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border border-dashed p-8 text-center">
              <KeyRound className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium">
                {t('settingsAuth.emptyTitle')}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('settingsAuth.emptyDescription')}
              </p>
              <Button asChild className="mt-4">
                <Link to="/settings/auth/new">
                  {t('settingsAuth.addProvider')}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="divide-y rounded-md border">
          {providers.map((provider) => {
            const Icon = providerIcon(provider.template)
            const togglingThis =
              updateProvider.isPending &&
              updateProvider.variables?.path?.provider_id === provider.id
            return (
              <div
                key={provider.id}
                className="flex items-center gap-3 px-3 py-2.5"
              >
                <Link
                  to={`/settings/auth/providers/${provider.id}`}
                  className="flex min-w-0 flex-1 items-center gap-3 hover:opacity-80"
                  aria-label={t('settingsAuth.editProviderAria', {
                    name: provider.name,
                  })}
                >
                  <Icon
                    className="h-5 w-5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        {provider.name}
                      </span>
                      <Badge variant="outline" className="shrink-0">
                        {formatOidcTemplateLabel(provider.template, t)}
                      </Badge>
                      {provider.managed_by_cloud && (
                        <Badge className="shrink-0 gap-1">
                          <Cloud className="h-3 w-3" aria-hidden="true" />
                          {t('settingsAuth.managedByCloudBadge')}
                        </Badge>
                      )}
                      {!provider.enabled && (
                        <Badge variant="secondary" className="shrink-0">
                          {t('settingsAuth.disabledBadge')}
                        </Badge>
                      )}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {provider.issuer_url}
                    </p>
                  </div>
                </Link>
                <div className="flex shrink-0 items-center gap-2">
                  {provider.managed_by_cloud ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span tabIndex={0}>
                          <Switch
                            checked={provider.enabled}
                            disabled
                            aria-label={t('settingsAuth.managedByCloudAria', {
                              name: provider.name,
                            })}
                          />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>{managedByCloudTooltip}</TooltipContent>
                    </Tooltip>
                  ) : (
                    <Switch
                      checked={provider.enabled}
                      disabled={togglingThis}
                      onCheckedChange={(checked) =>
                        handleToggle(provider, checked)
                      }
                      aria-label={
                        provider.enabled
                          ? t('settingsAuth.disableProviderAria', {
                              name: provider.name,
                            })
                          : t('settingsAuth.enableProviderAria', {
                              name: provider.name,
                            })
                      }
                    />
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={t('settingsAuth.providerActionsAria')}
                      >
                        <EllipsisVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link to={`/settings/auth/providers/${provider.id}`}>
                          {provider.managed_by_cloud
                            ? t('settingsAuth.viewAction')
                            : t('settingsAuth.configureAction')}
                        </Link>
                      </DropdownMenuItem>
                      {provider.managed_by_cloud ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span>
                              <DropdownMenuItem
                                disabled
                                className="text-destructive focus:text-destructive"
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                {t('common.delete')}
                              </DropdownMenuItem>
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="left">
                            {managedByCloudTooltip}
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onSelect={(event) => {
                            event.preventDefault()
                            setDeleteTarget(provider)
                          }}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          {t('common.delete')}
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Link
                    to={`/settings/auth/providers/${provider.id}`}
                    className="text-muted-foreground hover:text-foreground"
                    aria-label={t('settingsAuth.openProviderAria', {
                      name: provider.name,
                    })}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        resourceType={t('settingsAuth.delete.resourceType')}
        resourceName={deleteTarget?.name ?? ''}
        consequences={t('settingsAuth.delete.consequences')}
        confirmLabel={t('settingsAuth.delete.confirmLabel')}
        isPending={deleteProvider.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            deleteProvider.mutate({
              path: { provider_id: deleteTarget.id },
            })
          }
        }}
      />
    </div>
  )
}
