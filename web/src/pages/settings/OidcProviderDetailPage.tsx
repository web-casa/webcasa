// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  deleteOidcProviderMutation,
  listOidcProviderUsersOptions,
  listOidcProvidersOptions,
  listOidcProvidersQueryKey,
  testOidcProviderMutation,
  updateOidcProviderMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  OidcProviderResponse,
  OidcProviderUserResponse,
  OidcTestConnectionResponse,
} from '@/api/client/types.gen'
import { OidcProviderForm } from '@/components/settings/OidcProviderForm'
import { OidcRoleMappingsCard } from '@/components/settings/OidcRoleMappingsCard'
import {
  formatOidcTemplateLabel,
  getOidcRedirectUri,
  isOidcEditFormValid,
  problemMessage,
  providerToFormValues,
} from '@/components/settings/oidc-provider-constants'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { PageHeader } from '@/components/layout/PageContainer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ReadFailure } from '@/components/ui/read-failure'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  Cloud,
  KeyRound,
  ShieldCheck,
  Trash2,
  Users as UsersIcon,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { ScrollRegion } from '@/components/ui/scroll-region'
import { ResponsivePagination } from '@/components/ui/responsive-pagination'

type TestConnectionResultState =
  | { kind: 'response'; response: OidcTestConnectionResponse }
  | { kind: 'error'; detail: string | null }

export function OidcProviderDetailPage() {
  const { t } = useI18n()
  usePageTitle(t('settingsOidc.detail.pageTitle'))
  const params = useParams<{ providerId: string }>()
  const providerId = Number(params.providerId)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const [testResultState, setTestResultState] =
    useState<TestConnectionResultState | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const providersQuery = useQuery(listOidcProvidersOptions())
  const provider: OidcProviderResponse | undefined =
    providersQuery.data?.find((p) => p.id === providerId) ?? undefined

  const [usersPage, setUsersPage] = useState(1)
  const usersQuery = useQuery({
    ...listOidcProviderUsersOptions({
      path: { provider_id: providerId },
      query: { page: usersPage, page_size: PROVIDER_USERS_PER_PAGE },
    }),
    enabled: Number.isFinite(providerId) && providerId > 0,
    placeholderData: keepPreviousData,
  })

  const redirectUri = useMemo(() => getOidcRedirectUri(), [])

  const updateProvider = useMutation({
    ...updateOidcProviderMutation(),
    onSuccess: async () => {
      toast.success(t('settingsOidc.create.savedToast'))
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
      await queryClient.invalidateQueries({
        queryKey: listOidcProvidersQueryKey(),
      })
      navigate('/settings/auth')
    },
    onError: (error) => {
      setDeleteOpen(false)
      toast.error(problemMessage(error, t('settingsAuth.toast.deleteFailed')))
    },
  })

  const testProvider = useMutation({
    ...testOidcProviderMutation(),
    onSuccess: (response) => {
      setTestResultState(response ? { kind: 'response', response } : null)
    },
    onError: (error) => {
      const detail = problemMessage(error, '')
      setTestResultState({ kind: 'error', detail: detail || null })
    },
  })

  const testResult: OidcTestConnectionResponse | null = useMemo(() => {
    if (!testResultState) return null
    if (testResultState.kind === 'response') return testResultState.response
    return {
      success: false,
      message:
        testResultState.detail ?? t('settingsOidc.detail.connectionTestFailed'),
    }
  }, [testResultState, t])

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: t('settingsAuth.pageTitle'), href: '/settings/auth' },
      { label: provider?.name ?? t('settingsOidc.detail.breadcrumbFallback') },
    ])
  }, [setBreadcrumbs, provider?.name, t])

  if (!Number.isFinite(providerId) || providerId <= 0) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>{t('settingsOidc.detail.invalidTitle')}</AlertTitle>
          <AlertDescription>
            {t('settingsOidc.detail.invalidDescription')}
          </AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => navigate('/settings/auth')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          {t('settingsOidc.detail.backButton')}
        </Button>
      </div>
    )
  }

  if (providersQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  if (!provider) {
    // "Not found" is only provable from a list read that succeeded and lacks
    // this id. A failed or refused list read says nothing about the provider.
    return (
      <div className="space-y-4">
        {providersQuery.isError ? (
          <ReadFailure
            resource={t('settingsOidc.detail.resource')}
            error={providersQuery.error}
            onRetry={() => providersQuery.refetch()}
            retrying={providersQuery.isFetching}
          />
        ) : (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{t('settingsOidc.detail.notFoundTitle')}</AlertTitle>
            <AlertDescription>
              {t('settingsOidc.detail.notFoundDescription')}
            </AlertDescription>
          </Alert>
        )}
        <Button variant="outline" onClick={() => navigate('/settings/auth')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          {t('settingsOidc.detail.backButton')}
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {verificationDialog}
      <div>
        <div className="flex items-start gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/settings/auth')}
            aria-label={t('settingsOidc.detail.backButton')}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <PageHeader
            className="min-w-0 flex-1"
            title={provider.name}
            verdict={
              <>
                <Badge variant="outline">
                  {formatOidcTemplateLabel(provider.template, t)}
                </Badge>
                {provider.managed_by_cloud && (
                  <Badge className="gap-1">
                    <Cloud className="h-3 w-3" aria-hidden="true" />
                    {t('settingsAuth.managedByCloudBadge')}
                  </Badge>
                )}
                {!provider.enabled && (
                  <Badge variant="secondary">
                    {t('settingsAuth.disabledBadge')}
                  </Badge>
                )}
              </>
            }
            description={provider.issuer_url}
          />
        </div>
      </div>

      {/* A failed refresh keeps the last-known settings on screen, but they
          may have changed: say so and offer Retry rather than present them
          as current. */}
      {providersQuery.isError && (
        <ReadFailure
          resource={t('settingsOidc.detail.resource')}
          error={providersQuery.error}
          cached
          onRetry={() => providersQuery.refetch()}
          retrying={providersQuery.isFetching}
        />
      )}

      <ProviderEditor
        provider={provider}
        redirectUri={redirectUri}
        onSave={(body) =>
          updateProvider.mutate({ path: { provider_id: provider.id }, body })
        }
        saving={updateProvider.isPending}
        onTest={() => {
          setTestResultState(null)
          testProvider.mutate({ path: { provider_id: provider.id } })
        }}
        testing={testProvider.isPending}
        onDelete={() => setDeleteOpen(true)}
        deleting={deleteProvider.isPending}
        testResult={testResult}
      />

      <OidcRoleMappingsCard
        readOnly={provider.managed_by_cloud}
        providerId={provider.id}
        defaultRole={provider.default_role}
      />

      <UsersForProviderCard
        loading={usersQuery.isLoading}
        error={
          usersQuery.error
            ? problemMessage(
                usersQuery.error,
                t('settingsOidc.detail.usersLoadErrorFallback')
              )
            : null
        }
        users={usersQuery.data?.items ?? []}
        page={usersPage}
        total={usersQuery.data?.total ?? 0}
        onPageChange={setUsersPage}
      />

      <ConfirmDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        resourceType={t('settingsAuth.delete.resourceType')}
        resourceName={provider.name}
        consequences={t('settingsAuth.delete.consequences')}
        confirmLabel={t('settingsAuth.delete.confirmLabel')}
        isPending={deleteProvider.isPending}
        onConfirm={() =>
          deleteProvider.mutate({ path: { provider_id: provider.id } })
        }
      />
    </div>
  )
}

function ProviderEditor({
  provider,
  redirectUri,
  onSave,
  saving,
  onTest,
  testing,
  onDelete,
  deleting,
  testResult,
}: {
  provider: OidcProviderResponse
  redirectUri: string
  onSave: (body: {
    name: string
    issuer_url: string
    client_id: string
    client_secret?: string
    scopes: string
    enabled: boolean
    jit_provisioning: boolean
    template: string
    group_claim: string
    role_claim: string
    default_role: string
    trust_idp_email: boolean
  }) => void
  saving: boolean
  onTest: () => void
  testing: boolean
  onDelete: () => void
  deleting: boolean
  testResult: OidcTestConnectionResponse | null
}) {
  const { t } = useI18n()
  const [form, setForm] = useState(() => providerToFormValues(provider))
  const [loadedProviderId, setLoadedProviderId] = useState(provider.id)

  if (provider.id !== loadedProviderId) {
    setLoadedProviderId(provider.id)
    setForm(providerToFormValues(provider))
  }

  const handleSubmit = () => {
    if (!isOidcEditFormValid(form)) {
      toast.error(t('settingsOidc.detail.editRequiredError'))
      return
    }
    onSave({
      name: form.name.trim(),
      issuer_url: form.issuer_url.trim(),
      client_id: form.client_id.trim(),
      ...(form.client_secret.trim().length > 0
        ? { client_secret: form.client_secret }
        : {}),
      scopes: form.scopes.trim(),
      enabled: form.enabled,
      jit_provisioning: form.jit_provisioning,
      template: form.template,
      group_claim: form.group_claim.trim(),
      role_claim: form.role_claim.trim(),
      default_role: form.default_role,
      trust_idp_email: form.trust_idp_email,
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="h-5 w-5" />
          {t('settingsOidc.detail.connectionTitle')}
        </CardTitle>
        <CardDescription>
          {t('settingsOidc.detail.connectionDescription')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <OidcProviderForm
          mode="edit"
          value={form}
          onChange={setForm}
          redirectUri={redirectUri}
          onCancel={() => setForm(providerToFormValues(provider))}
          onSubmit={handleSubmit}
          submitting={saving}
          submitLabel={t('common.save')}
          disabled={provider.managed_by_cloud}
          footer={
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onTest}
                  disabled={testing}
                >
                  {testing
                    ? t('settingsOidc.detail.testing')
                    : t('settingsOidc.detail.testConnection')}
                </Button>
                {provider.managed_by_cloud ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>
                        <Button type="button" variant="destructive" disabled>
                          <Trash2 className="mr-2 h-4 w-4" />
                          {t('settingsAuth.delete.confirmLabel')}
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      {t('settingsAuth.managedByCloudTooltip')}
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={onDelete}
                    disabled={deleting}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    {t('settingsAuth.delete.confirmLabel')}
                  </Button>
                )}
              </div>
              {testResult && (
                <Alert variant={testResult.success ? 'default' : 'destructive'}>
                  <AlertTitle>
                    {testResult.success
                      ? t('settingsOidc.detail.connectionOk')
                      : t('settingsOidc.detail.connectionFailed')}
                  </AlertTitle>
                  <AlertDescription>{testResult.message}</AlertDescription>
                </Alert>
              )}
            </div>
          }
        />
      </CardContent>
    </Card>
  )
}

/** Users listed per page on a provider, newest first. */
const PROVIDER_USERS_PER_PAGE = 20

function UsersForProviderCard({
  loading,
  error,
  users,
  page,
  total,
  onPageChange,
}: {
  loading: boolean
  error: string | null
  users: OidcProviderUserResponse[]
  page: number
  total: number
  onPageChange: (page: number) => void
}) {
  const { t, formatDate } = useI18n()
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UsersIcon className="h-5 w-5" />
          {t('settingsOidc.detail.usersTitle')}
        </CardTitle>
        <CardDescription>
          {t('settingsOidc.detail.usersDescription')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((idx) => (
              <Skeleton key={idx} className="h-12 w-full rounded-md" />
            ))}
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>
              {t('settingsOidc.detail.usersLoadErrorTitle')}
            </AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : users.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <UsersIcon className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-medium">
              {t('settingsOidc.detail.usersEmptyTitle')}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('settingsOidc.detail.usersEmptyDescription')}
            </p>
          </div>
        ) : (
          <>
            <ScrollRegion
              regionLabel={t('settingsOidc.detail.usersScrollLabel')}
            >
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase text-muted-foreground">
                    <th className="px-2 py-2 font-medium">
                      {t('settingsOidc.detail.colUser')}
                    </th>
                    <th className="px-2 py-2 font-medium">
                      {t('settingsOidc.detail.colSubject')}
                    </th>
                    <th className="hidden px-2 py-2 font-medium md:table-cell">
                      {t('settingsOidc.detail.colFirstSeen')}
                    </th>
                    <th className="px-2 py-2 text-right font-medium">
                      {t('settingsOidc.detail.colStatus')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td className="px-2 py-2">
                        <Link
                          to={`/settings/users/${user.id}`}
                          className="hover:underline"
                        >
                          <div className="font-medium">{user.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {user.email}
                          </div>
                        </Link>
                      </td>
                      <td className="px-2 py-2 font-mono text-xs text-muted-foreground">
                        {user.oidc_subject ?? '—'}
                      </td>
                      <td className="hidden px-2 py-2 text-xs text-muted-foreground md:table-cell">
                        {formatDate(user.created_at, 'dateTime') ||
                          user.created_at}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          {user.mfa_enabled && (
                            <Badge variant="outline" className="gap-1">
                              <ShieldCheck className="h-3 w-3" />
                              {t('settingsOidc.detail.badgeMfa')}
                            </Badge>
                          )}
                          {!user.email_verified && (
                            <Badge variant="secondary">
                              {t('settingsOidc.detail.badgeUnverified')}
                            </Badge>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
            {total > PROVIDER_USERS_PER_PAGE && (
              <ResponsivePagination
                page={page}
                pageSize={PROVIDER_USERS_PER_PAGE}
                total={total}
                totalPages={Math.ceil(total / PROVIDER_USERS_PER_PAGE)}
                onPageChange={onPageChange}
                ariaLabel={t('settingsOidc.detail.usersPaginationAria')}
              />
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
