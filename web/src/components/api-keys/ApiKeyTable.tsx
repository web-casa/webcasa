// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  MoreHorizontal,
  Key,
  Shield,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getApiKeyPermissionsOptions } from '@/api/client/@tanstack/react-query.gen'
import type { ApiKeyResponse } from '@/api/client'
import { DataTable, type DataTableColumn } from '@webcasa/ds'
import { ReadFailure } from '@/components/ui/read-failure'
import { useI18n, type TranslateFn } from '@/i18n'

interface ApiKeyTableProps {
  apiKeys: ApiKeyResponse[] | undefined
  isLoading: boolean
  /** The list read's error. A failed read is never an empty list. */
  error?: unknown
  onRetry: () => void
  retrying: boolean
  onView: (key: ApiKeyResponse) => void
  onEdit: (key: ApiKeyResponse) => void
  onDelete: (key: ApiKeyResponse) => void
  onActivate: (id: number) => void
  onDeactivate: (id: number) => void
  onTightenToGuarded?: (key: ApiKeyResponse) => void
  onDowngradeToReadonly?: (key: ApiKeyResponse) => void
  onCreateClick: () => void
}

function hasStoredAutonomousMode(key: ApiKeyResponse): boolean {
  return !!key.mcp_autonomy_mode && key.mcp_autonomy_mode !== 'guarded'
}

function isEffectiveAutonomous(key: ApiKeyResponse): boolean {
  if (!hasStoredAutonomousMode(key)) return false
  if (
    key.mcp_autonomy_expires_at &&
    new Date(key.mcp_autonomy_expires_at) <= new Date()
  ) {
    return false
  }
  return true
}

// Component for showing permissions with expandable list
function PermissionsDisplay({ apiKey }: { apiKey: ApiKeyResponse }) {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(false)

  const { data: permissionsData } = useQuery({
    ...getApiKeyPermissionsOptions({}),
  })

  // Get role-based permissions if not custom
  const rolePermissions =
    apiKey.role_type !== 'custom'
      ? permissionsData?.roles.find((r) => r.name === apiKey.role_type)
          ?.permissions || []
      : []

  // Use custom permissions or role permissions
  const allPermissions =
    apiKey.role_type === 'custom' && apiKey.permissions
      ? apiKey.permissions
      : rolePermissions

  if (!allPermissions || allPermissions.length === 0) {
    return <Badge variant="outline">{apiKey.role_type}</Badge>
  }

  const displayPermissions = expanded
    ? allPermissions
    : allPermissions.slice(0, 10)
  const hasMore = allPermissions.length > 10

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="flex items-center gap-1">
          <Shield className="h-3 w-3" />
          <Badge variant="outline" className="cursor-help">
            {apiKey.role_type === 'custom'
              ? t('apiKeysModal.table.customRole')
              : apiKey.role_type}{' '}
            ({allPermissions.length})
          </Badge>
        </div>
      </TooltipTrigger>
      <TooltipContent className="max-w-md" side="left">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-xs">
              {apiKey.role_type === 'custom'
                ? t('apiKeysModal.table.customPermissionsHeading')
                : t('apiKeysModal.table.rolePermissionsHeading', {
                    role: apiKey.role_type,
                  })}
            </p>
            {hasMore && (
              <Button
                variant="ghost"
                size="sm"
                className="h-4 px-1"
                aria-label={
                  expanded
                    ? t('apiKeysModal.table.showFewerPermissions')
                    : t('apiKeysModal.table.showAllPermissions')
                }
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </Button>
            )}
          </div>
          <div className="text-xs space-y-0.5 max-h-60 overflow-y-auto">
            {displayPermissions.map((p) => (
              <div key={p}>• {p}</div>
            ))}
            {!expanded && hasMore && (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground text-xs h-auto p-0 mt-1"
                onClick={() => setExpanded(true)}
              >
                {t('apiKeysModal.table.morePermissions', {
                  count: allPermissions.length - 10,
                })}
              </Button>
            )}
          </div>
        </div>
      </TooltipContent>
    </Tooltip>
  )
}

function scopeLabel(key: ApiKeyResponse, t: TranslateFn) {
  if (!key.project_id) {
    return t('apiKeysModal.scope.accountWide')
  }
  if (key.environment_id) {
    return t('apiKeysModal.scope.projectEnv', {
      projectId: key.project_id,
      environmentId: key.environment_id,
    })
  }
  return t('apiKeysModal.scope.projectAllEnvs', {
    projectId: key.project_id,
  })
}

export function ApiKeyTable({
  apiKeys,
  isLoading,
  error,
  onRetry,
  retrying,
  onView,
  onEdit,
  onDelete,
  onActivate,
  onDeactivate,
  onTightenToGuarded,
  onDowngradeToReadonly,
  onCreateClick,
}: ApiKeyTableProps) {
  const { t, locale, formatDate } = useI18n()
  const isZh = locale === 'zh-CN'
  const hasKeys = !!apiKeys && apiKeys.length > 0
  const readFailed = error != null

  // Check the read before the empty branch: a refused or failed read must not
  // tell the user they have no keys and invite them to create the first one.
  if (readFailed && !hasKeys) {
    return (
      <ReadFailure
        resource={t('apiKeysModal.table.resource')}
        error={error}
        onRetry={onRetry}
        retrying={retrying}
      />
    )
  }

  if (!isLoading && !hasKeys) {
    return (
      <div className="flex flex-col items-center justify-center py-12 space-y-4">
        <div className="rounded-full bg-muted p-4">
          <Key className="h-8 w-8 text-muted-foreground" />
        </div>
        <div className="text-center space-y-2">
          <h3 className="text-lg font-semibold">
            {t('apiKeysModal.table.emptyTitle')}
          </h3>
          <p className="text-sm text-muted-foreground max-w-sm">
            {t('apiKeysModal.table.emptyDescription')}
          </p>
        </div>
        <Button onClick={onCreateClick}>
          {t('apiKeysModal.table.emptyCta')}
        </Button>
      </div>
    )
  }

  const columns: DataTableColumn<ApiKeyResponse>[] = [
    {
      key: 'name',
      header: t('apiKeysModal.table.col.name'),
      className: 'whitespace-normal [overflow-wrap:anywhere]',
      render: (key) => (
        <button
          onClick={() => onView(key)}
          className="hover:underline cursor-pointer text-left font-medium"
        >
          {key.name}
          <span className="block @3xl:hidden text-xs font-normal text-muted-foreground">
            {scopeLabel(key, t)}
          </span>
        </button>
      ),
    },
    {
      key: 'key_prefix',
      header: t('apiKeysModal.table.col.keyPrefix'),
      className: 'hidden @5xl:table-cell',
      render: (key) => (
        <code className="text-xs bg-muted px-1 py-0.5 rounded">
          {key.key_prefix}...
        </code>
      ),
    },
    {
      key: 'permissions',
      header: t('apiKeysModal.table.col.accessLevel'),
      className: 'hidden @xl:table-cell',
      render: (key) => <PermissionsDisplay apiKey={key} />,
    },
    {
      key: 'project_id',
      header: t('apiKeysModal.table.col.scope'),
      className: 'hidden @3xl:table-cell',
      render: (key) =>
        key.project_id ? (
          <span className="text-xs">{scopeLabel(key, t)}</span>
        ) : (
          scopeLabel(key, t)
        ),
    },
    {
      key: 'status',
      header: t('apiKeysModal.table.col.status'),
      render: (key) => {
        const activeAutonomous = isEffectiveAutonomous(key)
        const mode = key.mcp_autonomy_mode
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={key.is_active ? 'default' : 'secondary'}>
              {key.is_active
                ? t('apiKeysModal.table.statusActive')
                : t('apiKeysModal.table.statusInactive')}
            </Badge>
            {activeAutonomous && mode === 'autonomous_no_delete' && (
              <Badge
                variant="outline"
                className="border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[11px]"
              >
                {isZh ? '全自助(禁删)' : 'Autonomous (No Delete)'}
              </Badge>
            )}
            {activeAutonomous && mode === 'autonomous_full' && (
              <Badge
                variant="destructive"
                className="text-[11px]"
              >
                {isZh ? '完全全自助(含删除)' : 'Full Autonomous'}
              </Badge>
            )}
            {!activeAutonomous && hasStoredAutonomousMode(key) && (
              <Badge variant="outline" className="text-[11px] text-muted-foreground">
                {isZh ? '全自助已过期(审批中)' : 'Autonomy Expired (Guarded)'}
              </Badge>
            )}
          </div>
        )
      },
    },
    {
      key: 'created_at',
      header: t('apiKeysModal.table.col.created'),
      className: 'hidden @7xl:table-cell',
      render: (key) => formatDate(key.created_at, 'date') || '—',
    },
    {
      key: 'last_used_at',
      header: t('apiKeysModal.table.col.lastUsed'),
      className: 'hidden @7xl:table-cell',
      render: (key) =>
        key.last_used_at
          ? formatDate(key.last_used_at, 'dateTime') || '—'
          : t('apiKeysModal.table.neverUsed'),
    },
    {
      key: 'expires_at',
      header: t('apiKeysModal.table.col.expires'),
      className: 'hidden @5xl:table-cell',
      render: (key) =>
        key.expires_at ? (
          <span
            className={
              new Date(key.expires_at) < new Date() ? 'text-destructive' : ''
            }
          >
            {formatDate(key.expires_at, 'date') || '—'}
          </span>
        ) : (
          t('apiKeysModal.table.neverExpires')
        ),
    },
    {
      key: 'actions',
      header: t('apiKeysModal.table.col.actions'),
      className: 'text-right',
      render: (key) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              aria-label={t('apiKeysModal.table.openMenuAria')}
              variant="ghost"
              size="sm"
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onView(key)}>
              {t('apiKeysModal.table.actionViewDetails')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onEdit(key)}>
              {t('common.edit')}
            </DropdownMenuItem>
            {onTightenToGuarded && hasStoredAutonomousMode(key) && (
              <DropdownMenuItem onClick={() => onTightenToGuarded(key)}>
                {isZh ? '一键转为审批模式' : 'Switch to Guarded Mode'}
              </DropdownMenuItem>
            )}
            {onDowngradeToReadonly &&
              key.role_type !== 'reader' &&
              key.role_type !== 'api_reader' && (
                <DropdownMenuItem onClick={() => onDowngradeToReadonly(key)}>
                  {isZh ? '一键降为只读' : 'Downgrade to Read-Only'}
                </DropdownMenuItem>
              )}
            {key.is_active ? (
              <DropdownMenuItem onClick={() => onDeactivate(key.id)}>
                {t('apiKeysModal.table.actionDeactivate')}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={() => onActivate(key.id)}>
                {t('apiKeysModal.table.actionActivate')}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              className="text-destructive"
              onClick={() => onDelete(key)}
            >
              {t('common.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  return (
    <TooltipProvider>
      {readFailed && (
        <div className="mb-4">
          <ReadFailure
            resource={t('apiKeysModal.table.resource')}
            error={error}
            cached
            onRetry={onRetry}
            retrying={retrying}
          />
        </div>
      )}
      <DataTable<ApiKeyResponse>
        columns={columns}
        rows={apiKeys ?? []}
        rowKey={(key) => key.id}
        isLoading={isLoading}
      />
    </TooltipProvider>
  )
}
