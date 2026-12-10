// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { ApiKeyResponse, UpdateApiKeyRequest } from '@/api/client'
import { useI18n, type TranslateFn } from '@/i18n'

interface ApiKeyEditModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  apiKey: ApiKeyResponse | null
  onSubmit: (id: number, data: UpdateApiKeyRequest) => void
  isPending: boolean
}

function formatScopeText(
  apiKey: ApiKeyResponse | null,
  t: TranslateFn
): string {
  if (!apiKey?.project_id) {
    return t('apiKeysModal.scope.accountWide')
  }
  if (apiKey.environment_id) {
    return t('apiKeysModal.scope.projectEnv', {
      projectId: apiKey.project_id,
      environmentId: apiKey.environment_id,
    })
  }
  return t('apiKeysModal.scope.projectAllEnvs', {
    projectId: apiKey.project_id,
  })
}

export function ApiKeyEditModal({
  open,
  onOpenChange,
  apiKey,
  onSubmit,
  isPending,
}: ApiKeyEditModalProps) {
  const { t, tPlural, formatDate } = useI18n()

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!apiKey) return

    const formData = new FormData(e.currentTarget)
    const data: UpdateApiKeyRequest = {
      name: formData.get('name') as string,
      is_active: formData.get('is_active') === 'on',
      expires_at: formData.get('expires_at')
        ? new Date(formData.get('expires_at') as string).toISOString()
        : null,
    }
    onSubmit(apiKey.id, data)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle>{t('apiKeysModal.edit.title')}</DialogTitle>
          <DialogDescription>
            {t('apiKeysModal.edit.description')}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">
                {t('apiKeysModal.fields.nameLabel')}
              </Label>
              <Input
                id="edit-name"
                name="name"
                defaultValue={apiKey?.name}
                required
              />
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="edit-is_active"
                name="is_active"
                defaultChecked={apiKey?.is_active}
              />
              <Label htmlFor="edit-is_active">
                {t('apiKeysModal.edit.activeLabel')}
              </Label>
            </div>

            <p className="text-sm text-muted-foreground">
              {t('apiKeysModal.edit.scopeNote', {
                scope: formatScopeText(apiKey, t),
              })}
            </p>
            <div className="space-y-2">
              <Label htmlFor="edit-expires_at">
                {t('apiKeysModal.fields.expirationLabel')}
              </Label>
              <Input
                id="edit-expires_at"
                name="expires_at"
                type="date"
                defaultValue={
                  apiKey?.expires_at
                    ? new Date(apiKey.expires_at).toISOString().split('T')[0]
                    : ''
                }
                min={new Date().toISOString().split('T')[0]}
              />
            </div>

            {apiKey && (
              <>
                <div className="space-y-2">
                  <Label>{t('apiKeysModal.edit.keyInfoLabel')}</Label>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p>
                      {t('apiKeysModal.edit.prefixLabel')}{' '}
                      <code className="bg-muted px-1 py-0.5 rounded">
                        {apiKey.key_prefix}...
                      </code>
                    </p>
                    <div>
                      {t('apiKeysModal.edit.roleLabel')}{' '}
                      <Badge variant="outline">{apiKey.role_type}</Badge>
                    </div>
                    <p>
                      {t('apiKeysModal.edit.createdLabel')}{' '}
                      {formatDate(apiKey.created_at, 'date') || '—'}
                    </p>
                    {apiKey.last_used_at && (
                      <p>
                        {t('apiKeysModal.edit.lastUsedLabel')}{' '}
                        {formatDate(apiKey.last_used_at, 'date') || '—'}
                      </p>
                    )}
                  </div>
                </div>

                {apiKey.permissions && apiKey.permissions.length > 0 && (
                  <div className="space-y-2">
                    <Label>{t('apiKeysModal.edit.permissionsLabel')}</Label>
                    <ScrollArea className="h-[150px] border rounded-md p-3">
                      <div className="flex flex-wrap gap-1">
                        {apiKey.permissions.map((permission) => (
                          <Badge
                            key={permission}
                            variant="secondary"
                            className="text-xs"
                          >
                            {permission}
                          </Badge>
                        ))}
                      </div>
                    </ScrollArea>
                    <p className="text-xs text-muted-foreground">
                      {tPlural(
                        apiKey.permissions.length,
                        'apiKeysModal.edit.permissionsAssigned.one',
                        'apiKeysModal.edit.permissionsAssigned.other'
                      )}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? t('apiKeysModal.edit.saving') : t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
