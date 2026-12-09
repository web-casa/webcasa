// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { ReadFailure } from '@/components/ui/read-failure'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import {
  getApiKeyOptions,
  getApiKeyQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import { deleteApiKey, activateApiKey, deactivateApiKey } from '@/api/client'
import { useApiKeyPermissions } from '@/components/api-keys/useApiKeyPermissions'
import { usePageTitle } from '@/hooks/usePageTitle'
import { isVerifiedNotFound } from '@/lib/read-failure'
import { invalidateApiKeyQueries } from '@/lib/api-key-queries'
import {
  Button,
  Callout,
  Detail,
  PageState,
  Status,
  fmtDateTime,
  fmtRelativeTime,
  type DetailFact,
  type StatusTone,
} from '@temps-sdk/ds'
import { ArrowLeft, Check, Key, Shield, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { useI18n, type TranslateFn } from '@/i18n'

// Helper component to display permissions with show more/less functionality
interface PermissionsDisplayProps {
  permissions: string[]
}

function PermissionsDisplay({ permissions }: PermissionsDisplayProps) {
  const { t } = useI18n()
  const [showAll, setShowAll] = useState(false)
  const displayPermissions = showAll ? permissions : permissions.slice(0, 10)
  const hasMore = permissions.length > 10

  return (
    <>
      <div className="mt-2 flex flex-wrap gap-2">
        {displayPermissions.map((permission: string) => (
          <Badge key={permission} variant="secondary">
            {permission}
          </Badge>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {permissions.length === 1
            ? t('apiKeyCreate.totalPermissionsOne', {
                count: permissions.length,
              })
            : t('apiKeyCreate.totalPermissionsOther', {
                count: permissions.length,
              })}
        </p>
        {hasMore && (
          <Button
            variant="ghost"
            size="sm"
            className="h-auto p-0 text-sm"
            onClick={() => setShowAll(!showAll)}
          >
            {showAll
              ? t('apiKeyDetail.showLess')
              : t('apiKeyDetail.showMore', { count: permissions.length - 10 })}
          </Button>
        )}
      </div>
    </>
  )
}

function apiKeyVerdict(
  apiKey: { is_active: boolean },
  t: TranslateFn
): {
  tone: StatusTone
  label: string
} {
  return apiKey.is_active
    ? { tone: 'ok', label: t('apiKeyDetail.statusActive') }
    : { tone: 'idle', label: t('apiKeyDetail.statusInactive') }
}

function apiKeyFacts(
  apiKey: {
    id: number
    role_type: string
    created_at: string
    last_used_at?: string | null
    expires_at?: string | null
  },
  t: TranslateFn
): DetailFact[] {
  return [
    {
      label: t('apiKeyDetail.factId'),
      value: <span className="font-mono">{apiKey.id}</span>,
    },
    {
      label: t('apiKeyDetail.factAccessLevel'),
      value:
        apiKey.role_type === 'custom'
          ? t('apiKeyDetail.customPermissions')
          : apiKey.role_type,
    },
    {
      label: t('apiKeyDetail.factCreated'),
      value: (
        <span title={fmtDateTime(apiKey.created_at)}>
          {fmtRelativeTime(apiKey.created_at)}
        </span>
      ),
    },
    {
      label: t('apiKeyDetail.factLastUsed'),
      value: apiKey.last_used_at ? (
        <span title={fmtDateTime(apiKey.last_used_at)}>
          {fmtRelativeTime(apiKey.last_used_at)}
        </span>
      ) : (
        t('apiKeyDetail.never')
      ),
    },
    {
      label: t('apiKeyDetail.factExpires'),
      value: apiKey.expires_at ? (
        <span title={fmtDateTime(apiKey.expires_at)}>
          {fmtRelativeTime(apiKey.expires_at)}
        </span>
      ) : (
        t('apiKeyDetail.never')
      ),
    },
  ]
}

function ApiKeyDetailSkeleton({ backAction }: { backAction: React.ReactNode }) {
  return (
    <Detail
      embedded
      title={<Skeleton className="h-7 w-48" />}
      actions={backAction}
      facts={[0, 1, 2, 3, 4].map(() => ({
        label: <Skeleton className="h-3 w-16" />,
        value: <Skeleton className="h-4 w-24" />,
      }))}
      main={
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-2 h-4 w-64" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-14 w-full rounded-lg" />
            <Skeleton className="h-14 w-full rounded-lg" />
          </CardContent>
        </Card>
      }
    />
  )
}

export default function ApiKeyDetail() {
  const { t } = useI18n()
  usePageTitle(t('apiKeyDetail.pageTitle'))
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const queryClient = useQueryClient()
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const apiKeyId = Number(id)
  const validId = Number.isInteger(apiKeyId) && apiKeyId > 0
  // The generated options throw the server's Problem Details on a non-2xx
  // response. A hand-written queryFn returning `response.data` resolved to
  // `undefined` instead, and react-query replaced the server's reason with
  // its own "data is undefined" error.
  const apiKeyKey = getApiKeyQueryKey({ path: { id: apiKeyId } })
  const apiKeyQuery = useQuery({
    ...getApiKeyOptions({ path: { id: apiKeyId } }),
    enabled: validId,
  })
  const {
    data: apiKey,
    isLoading,
    error: apiKeyError,
    refetch: refetchApiKey,
  } = apiKeyQuery

  useEffect(() => {
    if (apiKey && apiKeyError) {
      toast.error(t('apiKeyDetail.refreshError'), {
        action: {
          label: t('common.retry'),
          onClick: () => void refetchApiKey(),
        },
      })
    }
  }, [apiKey, apiKeyError, refetchApiKey, t])

  const { data: permissionsData } = useApiKeyPermissions()

  const deleteMutation = useMutation({
    mutationFn: () =>
      deleteApiKey({ path: { id: parseInt(id!) }, throwOnError: true }),
    meta: {
      errorTitle: t('apiKeyDetail.deleteErrorTitle'),
    },
    onSuccess: () => {
      invalidateApiKeyQueries(queryClient)
      toast.success(t('apiKeyDetail.deletedToast'))
      navigate('/settings/keys')
    },
  })

  const activateMutation = useMutation({
    mutationFn: () =>
      activateApiKey({ path: { id: parseInt(id!) }, throwOnError: true }),
    meta: {
      errorTitle: t('apiKeyDetail.activateErrorTitle'),
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: apiKeyKey })
      invalidateApiKeyQueries(queryClient)
      toast.success(t('apiKeyDetail.activatedToast'))
    },
  })

  const deactivateMutation = useMutation({
    mutationFn: () =>
      deactivateApiKey({ path: { id: parseInt(id!) }, throwOnError: true }),
    meta: {
      errorTitle: t('apiKeyDetail.deactivateErrorTitle'),
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: apiKeyKey })
      invalidateApiKeyQueries(queryClient)
      toast.success(t('apiKeyDetail.deactivatedToast'))
    },
  })

  const backAction = (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => navigate('/settings/keys')}
    >
      <ArrowLeft className="mr-2 h-4 w-4" />
      {t('apiKeyDetail.backToKeys')}
    </Button>
  )

  if (isLoading) {
    return <ApiKeyDetailSkeleton backAction={backAction} />
  }

  if (!apiKey && apiKeyError && !isVerifiedNotFound(apiKeyError)) {
    return (
      <div className="space-y-4">
        <ReadFailure
          resource={t('apiKeyDetail.readFailureResource')}
          error={apiKeyError}
          onRetry={() => void refetchApiKey()}
          retrying={apiKeyQuery.isFetching}
        />
        {backAction}
      </div>
    )
  }

  if (!apiKey) {
    return (
      <PageState
        variant="empty"
        icon={Key}
        title={t('apiKeyDetail.notFoundTitle')}
        description={t('apiKeyDetail.notFoundDescription')}
        action={backAction}
      />
    )
  }

  const verdict = apiKeyVerdict(apiKey, t)

  return (
    <Detail
      embedded
      title={apiKey.name}
      description={t('apiKeyDetail.description')}
      verdict={<Status tone={verdict.tone} label={verdict.label} />}
      actions={
        <>
          {backAction}
          {apiKey.is_active ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => deactivateMutation.mutate()}
              busy={deactivateMutation.isPending}
              busyLabel={t('apiKeyDetail.deactivating')}
            >
              <X className="mr-2 h-4 w-4" />
              {t('apiKeyDetail.deactivate')}
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => activateMutation.mutate()}
              busy={activateMutation.isPending}
              busyLabel={t('apiKeyDetail.activating')}
            >
              <Check className="mr-2 h-4 w-4" />
              {t('apiKeyDetail.activate')}
            </Button>
          )}
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setConfirmingDelete(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            {t('common.delete')}
          </Button>
          <ConfirmDeleteDialog
            open={confirmingDelete}
            onOpenChange={setConfirmingDelete}
            resourceType={t('apiKeyDetail.deleteResourceType')}
            resourceName={apiKey.name}
            consequences={t('apiKeyDetail.deleteConsequences', {
              prefix: apiKey.key_prefix,
            })}
            isPending={deleteMutation.isPending}
            onConfirm={() => deleteMutation.mutate()}
          />
        </>
      }
      facts={apiKeyFacts(apiKey, t)}
      main={
        <>
          {apiKeyError && (
            <ReadFailure
              resource={t('apiKeyDetail.readFailureResource')}
              error={apiKeyError}
              cached
              onRetry={() => apiKeyQuery.refetch()}
              retrying={apiKeyQuery.isFetching}
            />
          )}
          {!apiKey.is_active && (
            <Callout tone="warning" title={t('apiKeyDetail.inactiveTitle')}>
              {t('apiKeyDetail.inactiveDescription')}
            </Callout>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                {t('apiKeyDetail.permissionsCardTitle')}
              </CardTitle>
              <CardDescription>
                {t('apiKeyDetail.permissionsCardDescription')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label className="text-muted-foreground">
                  {t('apiKeyDetail.permissionsLabel')}
                </Label>
                <p className="mb-2 mt-1 text-xs text-muted-foreground">
                  {t('apiKeyDetail.permissionsImmutableNote')}
                </p>
                <PermissionsDisplay
                  permissions={
                    apiKey.role_type === 'custom' && apiKey.permissions
                      ? apiKey.permissions
                      : permissionsData?.roles.find(
                          (r) => r.name === apiKey.role_type
                        )?.permissions || []
                  }
                />
              </div>
            </CardContent>
          </Card>
        </>
      }
    />
  )
}
