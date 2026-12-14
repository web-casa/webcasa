// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { PageHeader } from '@/components/layout/PageContainer'

import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CreateActionButton } from '@/components/ui/create-action-button'
import { toast } from 'sonner'
import {
  deleteApiKey,
  activateApiKey,
  deactivateApiKey,
  updateApiKey,
  type ApiKeyResponse,
} from '@/api/client'
import { listApiKeysOptions } from '@/api/client/@tanstack/react-query.gen'
import { invalidateApiKeyQueries } from '@/lib/api-key-queries'
import { ApiKeyTable } from '@/components/api-keys'
import { AiPresetPassCards } from '@/components/api-keys/AiPresetPassCards'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { useI18n } from '@/i18n'
import { usePageTitle } from '@/hooks/usePageTitle'

export default function ApiKeys() {
  const { t, locale } = useI18n()
  const isZh = locale === 'zh-CN'
  usePageTitle(t('apiKeys.title'))
  const navigate = useNavigate()
  const [keyToDelete, setKeyToDelete] = useState<ApiKeyResponse | null>(null)
  const queryClient = useQueryClient()

  // The generated options throw the server's Problem Details on a non-2xx
  // response, so a refused or failed read reaches react-query as an error
  // instead of resolving to `undefined` and looking like an empty list.
  const apiKeysQuery = useQuery({
    ...listApiKeysOptions({ query: { page: 1, page_size: 100 } }),
  })
  const { data: apiKeysData, isLoading } = apiKeysQuery

  const apiKeys = apiKeysData?.api_keys

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      deleteApiKey({ path: { id }, throwOnError: true }),
    meta: {
      errorTitle: t('apiKeys.toast.deleteFailed'),
    },
    onSuccess: () => {
      invalidateApiKeyQueries(queryClient)
      setKeyToDelete(null)
      toast.success(t('apiKeys.toast.deleted'))
    },
  })

  // Activate mutation
  const activateMutation = useMutation({
    mutationFn: (id: number) =>
      activateApiKey({ path: { id }, throwOnError: true }),
    meta: {
      errorTitle: t('apiKeys.toast.activateFailed'),
    },
    onSuccess: () => {
      invalidateApiKeyQueries(queryClient)
      toast.success(t('apiKeys.toast.activated'))
    },
  })

  // Deactivate mutation
  const deactivateMutation = useMutation({
    mutationFn: (id: number) =>
      deactivateApiKey({ path: { id }, throwOnError: true }),
    meta: {
      errorTitle: t('apiKeys.toast.deactivateFailed'),
    },
    onSuccess: () => {
      invalidateApiKeyQueries(queryClient)
      toast.success(t('apiKeys.toast.deactivated'))
    },
  })

  // One-click in-place tighten to guarded approval mode
  const tightenGuardedMutation = useMutation({
    mutationFn: (key: ApiKeyResponse) =>
      updateApiKey({
        path: { id: key.id },
        body: { mcp_autonomy_mode: 'guarded' },
        throwOnError: true,
      }),
    onSuccess: () => {
      invalidateApiKeyQueries(queryClient)
      toast.success(
        isZh
          ? '已转为审批模式（原密钥不变，AI 客户端无需重新配置）'
          : 'Switched to guarded approval mode (existing key unchanged)'
      )
    },
    onError: (err: Error) => {
      toast.error(err.message || (isZh ? '切换模式失败' : 'Failed to update key'))
    },
  })

  // One-click in-place downgrade to read-only
  const downgradeReadonlyMutation = useMutation({
    mutationFn: (key: ApiKeyResponse) =>
      updateApiKey({
        path: { id: key.id },
        body: { downgrade_to_readonly: true },
        throwOnError: true,
      }),
    onSuccess: () => {
      invalidateApiKeyQueries(queryClient)
      toast.success(
        isZh
          ? '已原地降级为只读权限（原密钥不变，已退出全自助模式）'
          : 'Downgraded to read-only in place (existing key unchanged)'
      )
    },
    onError: (err: Error) => {
      toast.error(
        err.message || (isZh ? '降级失败' : 'Failed to downgrade key')
      )
    },
  })

  // Handlers
  const handleView = (key: ApiKeyResponse) => {
    navigate(`/settings/keys/${key.id}`)
  }

  const handleEdit = (key: ApiKeyResponse) => {
    navigate(`/settings/keys/${key.id}/edit`)
  }

  const handleDelete = (key: ApiKeyResponse) => {
    setKeyToDelete(key)
  }

  const handleCreateClick = () => {
    navigate('/settings/keys/new')
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <PageHeader
        title={t('apiKeys.title')}
        description={t('apiKeys.description')}
        actions={
          <CreateActionButton
            onClick={handleCreateClick}
            label={t('apiKeys.create')}
          />
        }
      />

      <AiPresetPassCards />

      {/* Statistics Cards */}
      {apiKeys && apiKeys.length > 0 && (
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-3 sm:gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">
                {t('apiKeys.stat.total')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{apiKeys.length}</div>
              <p className="text-xs text-muted-foreground">
                {t('apiKeys.stat.totalSub')}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">
                {t('apiKeys.stat.active')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {apiKeys.filter((k: ApiKeyResponse) => k.is_active).length}
              </div>
              <p className="text-xs text-muted-foreground">
                {t('apiKeys.stat.activeSub')}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">
                {t('apiKeys.stat.expiring')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {
                  apiKeys.filter((k: ApiKeyResponse) => {
                    if (!k.expires_at) return false
                    const daysUntilExpiry = Math.ceil(
                      (new Date(k.expires_at).getTime() -
                        new Date().getTime()) /
                        (1000 * 60 * 60 * 24)
                    )
                    return daysUntilExpiry > 0 && daysUntilExpiry <= 30
                  }).length
                }
              </div>
              <p className="text-xs text-muted-foreground">
                {t('apiKeys.stat.expiringSub')}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* API Keys Table */}
      <Card>
        <CardContent className="pt-6">
          <ApiKeyTable
            apiKeys={apiKeys}
            isLoading={isLoading}
            error={apiKeysQuery.isError ? apiKeysQuery.error : undefined}
            onRetry={() => apiKeysQuery.refetch()}
            retrying={apiKeysQuery.isFetching}
            onView={handleView}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onActivate={(id) => activateMutation.mutate(id)}
            onDeactivate={(id) => deactivateMutation.mutate(id)}
            onTightenToGuarded={(key) => tightenGuardedMutation.mutate(key)}
            onDowngradeToReadonly={(key) =>
              downgradeReadonlyMutation.mutate(key)
            }
            onCreateClick={handleCreateClick}
          />
        </CardContent>
      </Card>

      <ConfirmDeleteDialog
        open={keyToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setKeyToDelete(null)
        }}
        resourceType="API key"
        resourceName={keyToDelete?.name ?? ''}
        consequences={
          keyToDelete
            ? `Key ${keyToDelete.key_prefix}... (${keyToDelete.role_type}) stops working immediately; any application using it loses access.`
            : undefined
        }
        isPending={deleteMutation.isPending}
        onConfirm={() => {
          if (keyToDelete) deleteMutation.mutate(keyToDelete.id)
        }}
      />
    </div>
  )
}
