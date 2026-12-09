// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  createOidcRoleMappingMutation,
  deleteOidcRoleMappingMutation,
  listOidcRoleMappingsOptions,
  listOidcRoleMappingsQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import type { OidcRoleMappingResponse } from '@/api/client/types.gen'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { Input } from '@/components/ui/input'
import { NumberInput } from '@/components/ui/number-input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useI18n } from '@/i18n'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Loader2, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { rolePriorityError } from '@/lib/oidc-role-priority'

function nextDefaultPriority(existing: OidcRoleMappingResponse[]): number {
  if (existing.length === 0) return 100
  return Math.max(...existing.map((mapping) => mapping.priority)) + 10
}

export function OidcRoleMappingsCard({
  providerId,
  defaultRole,
  readOnly = false,
}: {
  providerId: number
  readOnly?: boolean
  defaultRole: string
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const queryKey = listOidcRoleMappingsQueryKey({
    path: { provider_id: providerId },
  })
  const mappingsQuery = useQuery(
    listOidcRoleMappingsOptions({ path: { provider_id: providerId } })
  )
  const mappings = useMemo(() => mappingsQuery.data ?? [], [mappingsQuery.data])

  const [draftGroup, setDraftGroup] = useState('')
  const [draftRole, setDraftRole] = useState<'admin' | 'user'>('user')
  // Empty while editing; an empty priority means "use the suggested one".
  const [draftPriority, setDraftPriority] = useState<number | undefined>(100)
  const [mappingToRemove, setMappingToRemove] =
    useState<OidcRoleMappingResponse | null>(null)

  const suggestedPriority = useMemo(
    () => nextDefaultPriority(mappings),
    [mappings]
  )

  const createMapping = useMutation({
    ...createOidcRoleMappingMutation(),
    onSuccess: async () => {
      toast.success(
        t('settingsOidc.roleMappings.toastAdded', {
          group: draftGroup,
          role: draftRole,
        })
      )
      setDraftGroup('')
      setDraftPriority(nextDefaultPriority(mappings) + 10)
      await queryClient.invalidateQueries({ queryKey })
    },
    onError: (error, variables) => {
      if (
        handleSensitiveActionError(error, () => createMapping.mutate(variables))
      ) {
        return
      }
      toast.error(
        error instanceof Error
          ? error.message
          : t('settingsOidc.roleMappings.toastAddFailed')
      )
    },
  })

  const deleteMapping = useMutation({
    ...deleteOidcRoleMappingMutation(),
    onSuccess: async () => {
      toast.success(t('settingsOidc.roleMappings.toastRemoved'))
      await queryClient.invalidateQueries({ queryKey })
    },
    onError: (error, variables) => {
      if (
        handleSensitiveActionError(error, () => deleteMapping.mutate(variables))
      ) {
        return
      }
      toast.error(
        error instanceof Error
          ? error.message
          : t('settingsOidc.roleMappings.toastDeleteFailed')
      )
    },
    onSettled: () => setMappingToRemove(null),
  })

  const handleAdd = () => {
    const idpGroup = draftGroup.trim()
    if (!idpGroup) return
    const priorityError = rolePriorityError(draftPriority)
    if (priorityError) {
      toast.error(
        draftPriority !== undefined
          ? t('settingsOidc.roleMappings.priorityWholeNumber', {
              value: draftPriority,
            })
          : priorityError
      )
      return
    }
    createMapping.mutate({
      path: { provider_id: providerId },
      body: {
        idp_group: idpGroup,
        priority: draftPriority ?? suggestedPriority,
        role: draftRole,
      },
    })
  }

  return (
    <>
      {verificationDialog}
      <Card>
        <CardHeader>
          <CardTitle>{t('settingsOidc.roleMappings.title')}</CardTitle>
          <CardDescription>
            {t('settingsOidc.roleMappings.descPrefix')}
            <code className="rounded bg-muted px-1">*</code>
            {t('settingsOidc.roleMappings.descSuffix', { defaultRole })}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {mappingsQuery.isLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t('settingsOidc.roleMappings.loading')}
            </div>
          ) : mappings.length === 0 ? (
            <div className="rounded-md border p-3 text-sm text-muted-foreground">
              {t('settingsOidc.roleMappings.empty', { defaultRole })}
            </div>
          ) : (
            <div className="space-y-2">
              {mappings.map((mapping) => (
                <div
                  key={mapping.id}
                  className="flex items-center gap-2 rounded-lg border p-2"
                >
                  <span className="w-12 text-xs text-muted-foreground">
                    #{mapping.priority}
                  </span>
                  <code className="flex-1 rounded bg-muted px-2 py-1 font-mono text-xs">
                    {mapping.idp_group}
                  </code>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  <span className="w-20 rounded bg-primary/10 px-2 py-1 text-center font-mono text-xs text-primary">
                    {mapping.role}
                  </span>
                  <Button
                    aria-label={t('settingsOidc.roleMappings.removeAria')}
                    variant="ghost"
                    size="sm"
                    disabled={readOnly || deleteMapping.isPending}
                    onClick={() => setMappingToRemove(mapping)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-3 border-t pt-4">
            <div className="grid items-end gap-2 md:grid-cols-[auto_1fr_auto_auto]">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">
                  {t('settingsOidc.roleMappings.priorityLabel')}
                </label>
                <NumberInput
                  className="w-24"
                  step={1}
                  placeholder={String(suggestedPriority)}
                  value={draftPriority}
                  onValueChange={setDraftPriority}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">
                  {t('settingsOidc.roleMappings.idpGroupLabel')}
                </label>
                <Input
                  value={draftGroup}
                  onChange={(event) => setDraftGroup(event.target.value)}
                  placeholder={t(
                    'settingsOidc.roleMappings.idpGroupPlaceholder'
                  )}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">
                  {t('settingsOidc.roleMappings.roleLabel')}
                </label>
                <Select
                  value={draftRole}
                  onValueChange={(value: 'admin' | 'user') =>
                    setDraftRole(value)
                  }
                >
                  <SelectTrigger className="w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">
                      {t('settingsOidc.roleMappings.roleAdmin')}
                    </SelectItem>
                    <SelectItem value="user">
                      {t('settingsOidc.roleMappings.roleUser')}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={handleAdd}
                disabled={
                  readOnly || createMapping.isPending || !draftGroup.trim()
                }
              >
                <Plus className="mr-2 h-4 w-4" />
                {t('common.add')}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <ConfirmDeleteDialog
        open={mappingToRemove !== null}
        onOpenChange={(open) => {
          if (!open) setMappingToRemove(null)
        }}
        resourceType={t('settingsOidc.roleMappings.deleteResourceType')}
        resourceName={
          mappingToRemove
            ? `${mappingToRemove.idp_group} → ${mappingToRemove.role}`
            : ''
        }
        verb={t('settingsOidc.roleMappings.deleteVerb')}
        consequences={t('settingsOidc.roleMappings.deleteConsequences', {
          group: mappingToRemove?.idp_group ?? '',
          role: mappingToRemove?.role ?? '',
          defaultRole,
        })}
        isPending={deleteMapping.isPending}
        onConfirm={() => {
          if (mappingToRemove)
            deleteMapping.mutate({
              path: { mapping_id: mappingToRemove.id },
            })
        }}
      />
    </>
  )
}
