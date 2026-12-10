// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  deleteGitProviderMutation,
  completeConnectionReauthorizationMutation,
  getGitProviderOptions,
  getProviderConnectionsOptions,
  getProviderConnectionsQueryKey,
  listConnectionsQueryKey,
  syncRepositoriesMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { ProviderResponse } from '@/api/client/types.gen'
import { readReauthorizationCallback } from '@/components/git/reauthorization'
import { ConnectionsCompactList } from '@/components/git/ConnectionsCompactList'
import {
  CredentialsEditorDialog,
  providerHasEditableCredentials,
} from '@/components/git-providers/CredentialsEditorDialog'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { FeedbackAlert } from '@/components/ui/feedback-alert'
import { ReadFailure } from '@/components/ui/read-failure'
import { Skeleton } from '@/components/ui/skeleton'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { useFeedback } from '@/hooks/useFeedback'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useI18n } from '@/i18n'
import {
  Button,
  Callout,
  CopyAction,
  Detail,
  PageState,
  Status,
  fmtDateTime,
  fmtRelativeTime,
  type DetailFact,
  type StatusTone,
} from '@temps-sdk/ds'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowLeft,
  Database,
  EllipsisVertical,
  ExternalLink,
  Globe,
  Key,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import GithubIcon from '@/icons/Github'
import { ProviderLogo } from '@/components/git/ProviderLogo'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { isGitHubApp, isGitLabOAuth } from '@/lib/provider'
import { gitInstallationPollingOptions } from '@/lib/git-installation-polling'
import { isVerifiedNotFound } from '@/lib/read-failure'
import {
  authMethodDisplayName,
  providerDisplayName,
} from '@/lib/git-connection'

export default function GitProviderDetail() {
  const { locale, t } = useI18n()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { feedback, showSuccess, showError, clearFeedback } = useFeedback()
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [showCredentialsDialog, setShowCredentialsDialog] = useState(false)
  const queryClient = useQueryClient()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()

  const providerId = parseInt(id || '0', 10)

  const providerQuery = useQuery({
    ...getGitProviderOptions({ path: { provider_id: providerId } }),
    retry: false,
    enabled: !!id && !isNaN(providerId),
  })
  const { data: provider, isLoading, error } = providerQuery
  const providerMissing = isVerifiedNotFound(error)

  const {
    data: connections,
    isLoading: connectionsLoading,
    refetch: refetchConnections,
  } = useQuery({
    // Provider-scoped endpoint, not the caller's own connection list: the
    // per-user list hides connections owned by someone else (or by nobody),
    // and those are exactly the ones that block deleting the provider. Showing
    // "No connections found" next to "cannot delete, it has 1 connection" left
    // the user with nothing to act on.
    ...getProviderConnectionsOptions({ path: { provider_id: providerId } }),
    retry: false,
    enabled: !!provider,
    select: (data) => data || [],
    ...gitInstallationPollingOptions(provider ? [provider] : undefined),
  })

  // Connection state shows up in two places: this provider-scoped list and the
  // per-user list the dashboard renders. Refresh both together so neither goes
  // stale after a sync or a delete.
  const invalidateConnectionQueries = () => {
    queryClient.invalidateQueries({
      queryKey: getProviderConnectionsQueryKey({
        path: { provider_id: providerId },
      }),
    })
    queryClient.invalidateQueries({ queryKey: listConnectionsQueryKey({}) })
  }

  const completeReauthorization = useMutation({
    ...completeConnectionReauthorizationMutation(),
    onSuccess: () => {
      showSuccess(t('gitProviderDetail.reauthorize.success'))
      invalidateConnectionQueries()
    },
    onError: (error, variables) => {
      if (
        handleSensitiveActionError(error, () =>
          completeReauthorization.mutate(variables)
        )
      )
        return
      const problem = error as { detail?: string; message?: string }
      showError(
        t('gitProviderDetail.reauthorize.failed', {
          detail:
            problem.detail ??
            problem.message ??
            t('gitProviderDetail.reauthorize.tryAgain'),
        })
      )
    },
  })
  const callbackHandled = useRef(false)
  const { mutate: finishReauthorization } = completeReauthorization
  useEffect(() => {
    if (callbackHandled.current) return
    const callback = readReauthorizationCallback(window.location.hash)
    if (!callback) return
    callbackHandled.current = true
    window.history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search
    )
    finishReauthorization({ body: callback })
  }, [finishReauthorization])

  const syncMutation = useMutation({
    ...syncRepositoriesMutation(),
    meta: {
      errorTitle: t('gitProviderDetail.sync.errorTitle'),
    },
    // The server flips `syncing=true` at the very start of the request, so a
    // refetch kicked off the moment we fire the mutation will see the row
    // already in its syncing state. Without this the user saw nothing change
    // until the full sync finished (potentially minutes on 20k-repo orgs).
    onMutate: () => {
      invalidateConnectionQueries()
    },
    onSuccess: () => {
      // 202 = sync started, not finished. The background task updates
      // `syncing` / `synced_repository_count` on the connection row as it
      // progresses; the periodic refetch on this page surfaces that.
      showSuccess(t('gitProviderDetail.sync.started'))
      refetchConnections()
      invalidateConnectionQueries()
    },
    onError: (error: any) => {
      // The backend's drop-guard resets `syncing=false` on failure too, so
      // refresh the list to clear any stale "syncing" spinner.
      invalidateConnectionQueries()

      // Surface the failure. RFC 7807 Problem Details puts the human
      // message in `detail`; fall back to `title` then `message`.
      const detail =
        error?.detail ||
        error?.title ||
        error?.message ||
        t('gitProviderDetail.unknownError')
      showError(t('gitProviderDetail.sync.startFailed', { detail }))
    },
  })

  const deleteMutation = useMutation({
    ...deleteGitProviderMutation(),
    onSuccess: () => {
      toast.success(t('gitProviderDetail.delete.success'))
      queryClient.invalidateQueries({ queryKey: ['listGitProviders'] })
      queryClient.invalidateQueries({ queryKey: ['listConnections'] })
      navigate('/git-providers')
    },
    onError: (error, variables) => {
      if (
        handleSensitiveActionError(error, () =>
          deleteMutation.mutate(variables)
        )
      ) {
        setShowDeleteDialog(false)
        return
      }
      // Failures that aren't a step-up challenge surface via toast.
      // RFC 7807 Problem Details puts the human message in `detail`.
      const problem = error as {
        detail?: string
        title?: string
        message?: string
      }
      const detail =
        problem.detail ||
        problem.title ||
        problem.message ||
        t('gitProviderDetail.unknownError')
      toast.error(t('gitProviderDetail.delete.failed', { detail }))
    },
    onSettled: () => setShowDeleteDialog(false),
  })

  const handleDelete = () => {
    if (!provider) return
    deleteMutation.mutate({ path: { provider_id: provider.id } })
  }

  const handleSyncRepositories = (connectionId: number) => {
    syncMutation.mutate({
      path: { connection_id: connectionId },
    })
  }

  const handleAuthorize = async () => {
    if (!provider) return

    try {
      // Call the OAuth authorize endpoint which will redirect to the OAuth provider
      const url = `/api/git-providers/${provider.id}/oauth/authorize`
      window.open(url, '_blank', 'noopener,noreferrer')
      showSuccess(t('gitProviderDetail.authorize.opening'))
    } catch (error: any) {
      showError(
        t('gitProviderDetail.authorize.failed', {
          detail: error?.message || t('gitProviderDetail.unknownError'),
        })
      )
    }
  }

  const handleInstallGitHubApp = (provider: ProviderResponse) => {
    // For GitHub App providers, construct the installation URL directly
    if (isGitHubApp(provider)) {
      // Extract GitHub App URL from provider name or use default GitHub
      const baseUrl = provider.base_url
      if (!baseUrl) {
        toast.error(t('gitProviderDetail.githubApp.baseUrlMissing'))
        return
      }

      // Open GitHub App installation page in new tab
      const installUrl = `${baseUrl}/installations/new`
      window.open(installUrl, '_blank', 'noopener,noreferrer')

      showSuccess(t('gitProviderDetail.githubApp.openingInstall'))
    }
  }

  useEffect(() => {
    if (provider) {
      setBreadcrumbs([
        {
          label: t('gitProviderDetail.breadcrumbParent'),
          href: '/git-providers',
        },
        { label: provider.name },
      ])
    }
  }, [provider, setBreadcrumbs, t])

  // Detect GitHub App creation from query parameter
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search)
    if (searchParams.has('github_app_created')) {
      // Show success message
      toast.success(t('gitProviderDetail.githubApp.createdTitle'), {
        description: t('gitProviderDetail.githubApp.createdDescription'),
        duration: 5000,
      })

      // Clean up the query param from the URL
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [t])

  usePageTitle(
    provider
      ? t('gitProviderDetail.pageTitleWithName', { name: provider.name })
      : t('gitProviderDetail.pageTitle')
  )

  const backAction = (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => navigate('/git-providers')}
    >
      <ArrowLeft className="mr-2 h-4 w-4" />
      {t('common.back')}
    </Button>
  )

  if (isLoading) {
    return (
      <Detail
        title={<Skeleton className="h-7 w-48" />}
        actions={backAction}
        facts={[0, 1, 2, 3, 4].map(() => ({
          label: <Skeleton className="h-3 w-16" />,
          value: <Skeleton className="h-4 w-24" />,
        }))}
        main={<Skeleton className="h-64 w-full" />}
      />
    )
  }

  // Only a verified 404 (or an id that cannot name a provider) proves the
  // provider is missing. A refused or failed read says nothing about it, so
  // it gets the read-failure state instead of "not found".
  if (error && !providerMissing && !provider) {
    return (
      <div className="space-y-4 p-4 sm:p-6">
        <ReadFailure
          resource={t('gitProviderDetail.resourceName')}
          error={error}
          onRetry={() => providerQuery.refetch()}
          retrying={providerQuery.isFetching}
        />
        {backAction}
      </div>
    )
  }

  if (providerMissing || !provider) {
    return (
      <PageState
        variant="failed"
        icon={AlertTriangle}
        title={t('gitProviderDetail.notFound.title')}
        description={t('gitProviderDetail.notFound.description')}
        action={backAction}
      />
    )
  }

  const getProviderIcon = () => (
    <ProviderLogo
      providerType={provider.provider_type}
      className="h-4 w-4 shrink-0"
    />
  )

  const getProviderDisplayName = () =>
    providerDisplayName(provider.provider_type, t)

  const getAuthMethodDisplayName = () =>
    authMethodDisplayName(provider.auth_method, t)

  const verdict: { tone: StatusTone; label: string } = provider.is_active
    ? { tone: 'ok', label: t('gitProviderDetail.status.active') }
    : { tone: 'idle', label: t('gitProviderDetail.status.inactive') }

  const facts: DetailFact[] = [
    {
      label: t('gitProviderDetail.fact.type'),
      value: (
        <span className="inline-flex items-center gap-1.5">
          {getProviderIcon()}
          {getProviderDisplayName()}
        </span>
      ),
    },
    {
      label: t('gitProviderDetail.fact.authMethod'),
      value: getAuthMethodDisplayName(),
    },
    ...(provider.base_url
      ? [
          {
            label: t('gitProviderDetail.fact.baseUrl'),
            value: (
              <span className="inline-flex min-w-0 items-center gap-1">
                <Globe className="h-3 w-3 shrink-0 text-muted-foreground" />
                <span className="truncate font-mono">{provider.base_url}</span>
                <CopyAction value={provider.base_url} />
              </span>
            ),
          },
        ]
      : []),
    {
      label: t('gitProviderDetail.fact.created'),
      value: (
        <span title={fmtDateTime(provider.created_at, locale)}>
          {fmtRelativeTime(provider.created_at, undefined, locale)}
        </span>
      ),
    },
    {
      label: t('gitProviderDetail.fact.updated'),
      value: (
        <span title={fmtDateTime(provider.updated_at, locale)}>
          {fmtRelativeTime(provider.updated_at, undefined, locale)}
        </span>
      ),
    },
  ]

  const detail = (
    <Detail
      title={provider.name}
      verdict={
        <>
          <Status tone={verdict.tone} label={verdict.label} />
          {provider.is_default && (
            <Badge variant="outline">
              {t('gitProviderDetail.badge.default')}
            </Badge>
          )}
        </>
      }
      actions={
        <>
          {backAction}
          {isGitHubApp(provider) && (
            <Button
              onClick={() => handleInstallGitHubApp(provider)}
              className="gap-2"
            >
              <ExternalLink className="h-4 w-4" />
              {t('gitProviderDetail.action.installGithubApp')}
            </Button>
          )}
          {isGitLabOAuth(provider) && (
            <Button onClick={handleAuthorize} className="gap-2">
              <ExternalLink className="h-4 w-4" />
              {t('gitProviderDetail.action.authorize')}
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9">
                <EllipsisVertical className="h-4 w-4" />
                <span className="sr-only">
                  {t('gitProviderDetail.action.menuSr')}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {providerHasEditableCredentials(provider) && (
                <DropdownMenuItem
                  onSelect={(e) => {
                    e.preventDefault()
                    setShowCredentialsDialog(true)
                  }}
                >
                  <Key className="mr-2 h-4 w-4" />
                  {t('gitProviderDetail.action.editCredentials')}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={(e) => {
                  e.preventDefault()
                  setShowDeleteDialog(true)
                }}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {t('gitProviderDetail.action.deleteProvider')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      }
      facts={facts}
      main={
        <>
          {completeReauthorization.isPending && (
            <p role="status" className="text-sm text-muted-foreground">
              {t('gitProviderDetail.reauthorize.completing')}
            </p>
          )}
          {/* Feedback Alert */}
          <FeedbackAlert feedback={feedback} onDismiss={clearFeedback} />

          {error && (
            <ReadFailure
              resource={t('gitProviderDetail.resourceName')}
              error={error}
              cached
              onRetry={() => providerQuery.refetch()}
              retrying={providerQuery.isFetching}
            />
          )}

          {/* GitHub App Instructions - Only show if no connections */}
          {isGitHubApp(provider) &&
            (!connections || connections.length === 0) && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <GithubIcon className="h-5 w-5" />
                    {t('gitProviderDetail.githubAppSetup.title')}
                  </CardTitle>
                  <CardDescription>
                    {t('gitProviderDetail.githubAppSetup.description')}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <h4 className="font-medium mb-2">
                      {t(
                        'gitProviderDetail.githubAppSetup.installRequiredTitle'
                      )}
                    </h4>
                    <p className="text-sm text-muted-foreground mb-3">
                      {t(
                        'gitProviderDetail.githubAppSetup.installRequiredBody'
                      )}
                    </p>
                    <Button
                      onClick={() => handleInstallGitHubApp(provider)}
                      className="gap-2"
                    >
                      <ExternalLink className="h-4 w-4" />
                      {t('gitProviderDetail.action.installGithubApp')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

          {/* Security Notice for PAT */}
          {provider.auth_method === 'token' && (
            <Callout tone="info" title={t('gitProviderDetail.patNotice.title')}>
              {t('gitProviderDetail.patNotice.body')}
            </Callout>
          )}

          {/* Git Connections */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 py-3">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <Database className="h-4 w-4 text-muted-foreground" />
                {t('gitProviderDetail.connections.title')}
                {connections && connections.length > 0 && (
                  <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                    {connections.length}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {connectionsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin" />
                  <span className="ml-2">
                    {t('gitProviderDetail.connections.loading')}
                  </span>
                </div>
              ) : !connections?.length ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Database className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium mb-2">
                    {t('gitProviderDetail.connections.emptyTitle')}
                  </p>
                  <p className="text-sm mb-4">
                    {t('gitProviderDetail.connections.emptyDescription')}
                  </p>
                  {isGitHubApp(provider) && (
                    <Button
                      onClick={() => handleInstallGitHubApp(provider)}
                      className="gap-2"
                    >
                      <ExternalLink className="h-4 w-4" />
                      {t('gitProviderDetail.action.installGithubApp')}
                    </Button>
                  )}
                  {isGitLabOAuth(provider) && (
                    <Button onClick={handleAuthorize} className="gap-2">
                      <ExternalLink className="h-4 w-4" />
                      {t('gitProviderDetail.action.authorize')}
                    </Button>
                  )}
                </div>
              ) : (
                <ConnectionsCompactList
                  variant="single-line"
                  connections={connections}
                  provider={provider}
                  onSyncRepository={handleSyncRepositories}
                  isSyncing={syncMutation.isPending}
                  onConnectionDeleted={refetchConnections}
                />
              )}
            </CardContent>
          </Card>
        </>
      }
    />
  )

  return (
    <>
      {detail}

      {/* Edit Credentials Dialog */}
      <CredentialsEditorDialog
        provider={provider}
        open={showCredentialsDialog}
        onOpenChange={setShowCredentialsDialog}
      />

      {verificationDialog}

      <ConfirmDeleteDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        resourceType={t('gitProviderDetail.delete.resourceType')}
        resourceName={provider.name}
        consequences={t('gitProviderDetail.delete.consequences', {
          count: connections?.length ?? 0,
        })}
        confirmLabel={t('gitProviderDetail.action.deleteProvider')}
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </>
  )
}
