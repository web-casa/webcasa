// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { AdminOnlyNote } from '@/components/ui/admin-only-note'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  createIpAccessControlMutation,
  deleteIpAccessControlMutation,
  listIpAccessControlOptions,
  updateIpAccessControlMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { IpAccessControlResponse } from '@/api/client/types.gen'
import { Ban, Plus, Shield, Trash2, Edit, Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, type FieldErrors } from 'react-hook-form'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ReadFailure } from '@/components/ui/read-failure'
import { isForbiddenRead } from '@/lib/read-failure'
import { problemDetail } from '@/lib/api-problem'
import {
  confirmationFlag,
  ipRuleConfirmation,
  type IpRuleConfirmation,
} from '@/lib/proxy-write-problems'
import { useCurrentUserRole } from '@/hooks/useCurrentUserRole'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { useI18n, type TranslateFn } from '@/i18n'
import { toast } from 'sonner'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

function createIpAccessControlSchema(t: TranslateFn) {
  return z.object({
    // IPv4/IPv6 + CIDR format is validated server-side (temps_proxy's
    // IpAccessControlService parses via ipnetwork::IpNetwork); a client-side
    // regex here would either reject valid IPv6 forms or need to reimplement
    // that parser, so invalid input surfaces via the mutation's error toast.
    ip_address: z.string().min(1, t('settingsIpAccess.validation.ipRequired')),
    action: z.enum(['block', 'allow'], {
      message: t('settingsIpAccess.validation.actionRequired'),
    }),
    reason: z.string().optional(),
  })
}

type IpAccessControlFormData = z.infer<
  ReturnType<typeof createIpAccessControlSchema>
>

function clientErrorFields(
  errors: FieldErrors<IpAccessControlFormData>
): Array<keyof IpAccessControlFormData> {
  const fields: Array<keyof IpAccessControlFormData> = []
  for (const key of ['ip_address', 'action', 'reason'] as const) {
    const err = errors[key]
    if (err && err.type !== 'server' && err.type !== 'manual') {
      fields.push(key)
    }
  }
  return fields
}

/** Stable fallback so memoised lists do not recompute on every render. */
const NO_RULES: IpAccessControlResponse[] = []

/**
 * A save the server holds back until the operator confirms it: a block range
 * broader than /8 (IPv4) or /16 (IPv6), or one that matches their own address.
 * `resubmit` repeats the same request with the flag that answers it.
 */
interface PendingConfirmation {
  kind: IpRuleConfirmation
  detail: string | null
  fallback: 'create' | 'edit'
  resubmit: () => void
}

function confirmationCopy(
  kind: IpRuleConfirmation,
  t: TranslateFn
): { title: string; action: string } {
  switch (kind) {
    case 'broad_range':
      return {
        title: t('settingsIpAccess.confirm.broadRangeTitle'),
        action: t('settingsIpAccess.confirm.broadRangeAction'),
      }
    case 'lockout':
      return {
        title: t('settingsIpAccess.confirm.lockoutTitle'),
        action: t('settingsIpAccess.confirm.lockoutAction'),
      }
  }
}

export function IpAccessControl() {
  const { t, locale } = useI18n()
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editingRule, setEditingRule] =
    useState<IpAccessControlResponse | null>(null)
  const [deletingRule, setDeletingRule] =
    useState<IpAccessControlResponse | null>(null)
  const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(
    null
  )
  // Changing the instance-wide block list is an administrator action; other
  // roles keep the read-only list.
  const canManageRules = useIsInstanceAdmin()
  const currentRole = useCurrentUserRole()

  const {
    data: cachedRules,
    isLoading,
    isFetching,
    error: readError,
    refetch,
  } = useQuery(listIpAccessControlOptions())
  const rules = cachedRules ?? NO_RULES
  // A refused or failed read is not an empty rule list: the zero-rule view
  // would invite an Add IP Rule that the server also refuses. A failed
  // *refresh* (e.g. the refetch after a mutation) keeps the last-known rules
  // on screen with the failure beside them instead of replacing them.
  const readFailed = readError != null
  const showFailureOnly = readFailed && cachedRules === undefined

  const createMutation = useMutation({
    ...createIpAccessControlMutation(),
    onSuccess: async () => {
      await refetch()
      toast.success(t('settingsIpAccess.toast.created'))
      setIsCreateDialogOpen(false)
      setConfirmation(null)
    },
    onError: (error, variables) => {
      const kind = ipRuleConfirmation(error)
      if (kind) {
        setConfirmation({
          kind,
          detail: problemDetail(error, '') || null,
          fallback: 'create',
          resubmit: () =>
            createMutation.mutate({
              ...variables,
              body: { ...variables.body, [confirmationFlag(kind)]: true },
            }),
        })
        return
      }
      setConfirmation(null)
      toast.error(
        problemDetail(error, t('settingsIpAccess.toast.createFailed'))
      )
    },
  })

  const updateMutation = useMutation({
    ...updateIpAccessControlMutation(),
    onSuccess: async () => {
      await refetch()
      toast.success(t('settingsIpAccess.toast.updated'))
      setIsEditDialogOpen(false)
      setEditingRule(null)
      setConfirmation(null)
    },
    onError: (error, variables) => {
      const kind = ipRuleConfirmation(error)
      if (kind) {
        setConfirmation({
          kind,
          detail: problemDetail(error, '') || null,
          fallback: 'edit',
          resubmit: () =>
            updateMutation.mutate({
              ...variables,
              body: { ...variables.body, [confirmationFlag(kind)]: true },
            }),
        })
        return
      }
      setConfirmation(null)
      toast.error(
        problemDetail(error, t('settingsIpAccess.toast.updateFailed'))
      )
    },
  })

  const deleteMutation = useMutation({
    ...deleteIpAccessControlMutation(),
    onSuccess: async () => {
      await refetch()
      toast.success(t('settingsIpAccess.toast.deleted'))
      setDeletingRule(null)
    },
    onError: (error) => {
      toast.error(
        problemDetail(error, t('settingsIpAccess.toast.deleteFailed'))
      )
    },
  })

  const resolver = useMemo(
    () => zodResolver(createIpAccessControlSchema(t)),
    [t]
  )

  const {
    register: registerCreate,
    handleSubmit: handleSubmitCreate,
    formState: { errors: createErrors },
    reset: resetCreate,
    setValue: setCreateValue,
    trigger: triggerCreate,
  } = useForm<IpAccessControlFormData>({
    resolver,
    defaultValues: {
      action: 'block',
    },
  })

  const {
    register: registerEdit,
    handleSubmit: handleSubmitEdit,
    formState: { errors: editErrors },
    reset: resetEdit,
    setValue: setEditValue,
    trigger: triggerEdit,
  } = useForm<IpAccessControlFormData>({
    resolver,
  })

  const createErrorsRef = useRef(createErrors)
  const editErrorsRef = useRef(editErrors)
  useEffect(() => {
    createErrorsRef.current = createErrors
    editErrorsRef.current = editErrors
  })
  useEffect(() => {
    const createFields = clientErrorFields(createErrorsRef.current)
    if (createFields.length > 0) {
      void triggerCreate(createFields)
    }
    const editFields = clientErrorFields(editErrorsRef.current)
    if (editFields.length > 0) {
      void triggerEdit(editFields)
    }
  }, [locale, triggerCreate, triggerEdit])

  const onCreateSubmit = (data: IpAccessControlFormData) => {
    createMutation.mutate({
      body: {
        ip_address: data.ip_address,
        action: data.action,
        reason: data.reason || null,
      },
    })
  }

  const onEditSubmit = (data: IpAccessControlFormData) => {
    if (!editingRule) return

    updateMutation.mutate({
      path: { id: editingRule.id },
      body: {
        ip_address:
          data.ip_address !== editingRule.ip_address
            ? data.ip_address
            : undefined,
        action: data.action !== editingRule.action ? data.action : undefined,
        reason:
          data.reason !== editingRule.reason ? data.reason || null : undefined,
      },
    })
  }

  const handleEdit = (rule: IpAccessControlResponse) => {
    setEditingRule(rule)
    resetEdit({
      ip_address: rule.ip_address,
      action: rule.action as 'block' | 'allow',
      reason: rule.reason || '',
    })
    setIsEditDialogOpen(true)
  }

  const handleDelete = (rule: IpAccessControlResponse) => {
    setDeletingRule(rule)
  }

  const confirmDelete = () => {
    if (deletingRule === null) return
    deleteMutation.mutate({ path: { id: deletingRule.id } })
  }

  const handleCreateDialogOpen = (open: boolean) => {
    setIsCreateDialogOpen(open)
    if (!open) {
      resetCreate({ ip_address: '', action: 'block', reason: '' })
    }
  }

  const handleEditDialogOpen = (open: boolean) => {
    setIsEditDialogOpen(open)
    if (!open) {
      setEditingRule(null)
    }
  }

  const blockedRules = useMemo(
    () => rules?.filter((r) => r.action === 'block'),
    [rules]
  )
  const allowedRules = useMemo(
    () => rules?.filter((r) => r.action === 'allow'),
    [rules]
  )

  const currentConfirmationCopy = confirmation
    ? confirmationCopy(confirmation.kind, t)
    : null

  return (
    <Card>
      <CardContent className="space-y-6">
        {!showFailureOnly &&
          (canManageRules ? (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleCreateDialogOpen(true)}
              >
                <Plus className="h-4 w-4 mr-2" />
                {t('settingsIpAccess.addRule')}
              </Button>
            </div>
          ) : (
            <AdminOnlyNote
              action={t('settingsIpAccess.adminOnlyAction')}
              role={currentRole}
            />
          ))}

        {showFailureOnly ? (
          <ReadFailure
            resource={t('settingsIpAccess.resource')}
            error={readError}
            onRetry={
              isForbiddenRead(readError) ? undefined : () => void refetch()
            }
            retrying={isFetching}
            embedded
          />
        ) : isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <div className="space-y-6">
            {readFailed && (
              <ReadFailure
                resource={t('settingsIpAccess.resource')}
                error={readError}
                cached
                onRetry={
                  isForbiddenRead(readError) ? undefined : () => void refetch()
                }
                retrying={isFetching}
                embedded
              />
            )}
            {/* Blocked IPs Section */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Ban className="h-4 w-4 text-destructive" />
                <Label className="text-base font-semibold">
                  {t('settingsIpAccess.blockedHeading', {
                    count: blockedRules.length,
                  })}
                </Label>
              </div>
              <p className="text-sm text-muted-foreground mb-3">
                {t('settingsIpAccess.blockedHelp')}
              </p>
              <div className="space-y-2">
                {blockedRules.length === 0 ? (
                  <div className="text-sm text-muted-foreground py-4 text-center border border-dashed rounded-md">
                    {t('settingsIpAccess.blockedEmpty')}
                  </div>
                ) : (
                  blockedRules.map((rule) => (
                    <div
                      key={rule.id}
                      className="flex items-center justify-between p-3 border rounded-md"
                    >
                      <div className="flex-1">
                        <div className="font-mono text-sm font-medium">
                          {rule.ip_address}
                        </div>
                        {rule.reason && (
                          <div className="text-xs text-muted-foreground mt-1">
                            {rule.reason}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {canManageRules && (
                          <>
                            <Button
                              aria-label={t('settingsIpAccess.editRuleAria')}
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEdit(rule)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              aria-label={t('settingsIpAccess.deleteRuleAria')}
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(rule)}
                              disabled={deleteMutation.isPending}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Allowed IPs Section */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Shield className="h-4 w-4 text-green-600" />
                <Label className="text-base font-semibold">
                  {t('settingsIpAccess.allowedHeading', {
                    count: allowedRules.length,
                  })}
                </Label>
              </div>
              <p className="text-sm text-muted-foreground mb-3">
                {t('settingsIpAccess.allowedHelp')}
              </p>
              <div className="space-y-2">
                {allowedRules.length === 0 ? (
                  <div className="text-sm text-muted-foreground py-4 text-center border border-dashed rounded-md">
                    {t('settingsIpAccess.allowedEmpty')}
                  </div>
                ) : (
                  allowedRules.map((rule) => (
                    <div
                      key={rule.id}
                      className="flex items-center justify-between p-3 border rounded-md"
                    >
                      <div className="flex-1">
                        <div className="font-mono text-sm font-medium">
                          {rule.ip_address}
                        </div>
                        {rule.reason && (
                          <div className="text-xs text-muted-foreground mt-1">
                            {rule.reason}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {canManageRules && (
                          <>
                            <Button
                              aria-label={t('settingsIpAccess.editRuleAria')}
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEdit(rule)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              aria-label={t('settingsIpAccess.deleteRuleAria')}
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(rule)}
                              disabled={deleteMutation.isPending}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Create Dialog */}
        <Dialog open={isCreateDialogOpen} onOpenChange={handleCreateDialogOpen}>
          <DialogContent>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                e.stopPropagation()
                handleSubmitCreate(onCreateSubmit)(e)
              }}
            >
              <DialogHeader>
                <DialogTitle>
                  {t('settingsIpAccess.createDialogTitle')}
                </DialogTitle>
                <DialogDescription>
                  {t('settingsIpAccess.createDialogDesc')}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="create-ip">
                    {t('settingsIpAccess.ipLabel')}
                  </Label>
                  <Input
                    id="create-ip"
                    placeholder={t('settingsIpAccess.ipPlaceholder')}
                    aria-invalid={createErrors.ip_address ? true : undefined}
                    aria-describedby={
                      createErrors.ip_address ? 'create-ip-error' : undefined
                    }
                    {...registerCreate('ip_address')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        e.stopPropagation()
                        handleSubmitCreate(onCreateSubmit)(e)
                      }
                    }}
                  />
                  {createErrors.ip_address && (
                    <p
                      id="create-ip-error"
                      className="text-sm text-destructive"
                    >
                      {createErrors.ip_address.message}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {t('settingsIpAccess.ipHelp')}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="create-action">
                    {t('settingsIpAccess.actionLabel')}
                  </Label>
                  <Select
                    defaultValue="block"
                    onValueChange={(value) =>
                      setCreateValue('action', value as 'block' | 'allow')
                    }
                  >
                    <SelectTrigger id="create-action">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="block">
                        {t('settingsIpAccess.actionBlock')}
                      </SelectItem>
                      <SelectItem value="allow">
                        {t('settingsIpAccess.actionAllow')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="create-reason">
                    {t('settingsIpAccess.reasonLabel')}
                  </Label>
                  <Textarea
                    id="create-reason"
                    placeholder={t('settingsIpAccess.reasonPlaceholder')}
                    {...registerCreate('reason')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault()
                        e.stopPropagation()
                        handleSubmitCreate(onCreateSubmit)(e)
                      }
                    }}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleCreateDialogOpen(false)}
                >
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t('settingsIpAccess.creating')}
                    </>
                  ) : (
                    t('settingsIpAccess.createSubmit')
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={handleEditDialogOpen}>
          <DialogContent>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                e.stopPropagation()
                handleSubmitEdit(onEditSubmit)(e)
              }}
            >
              <DialogHeader>
                <DialogTitle>
                  {t('settingsIpAccess.editDialogTitle')}
                </DialogTitle>
                <DialogDescription>
                  {t('settingsIpAccess.editDialogDesc')}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-ip">
                    {t('settingsIpAccess.ipLabel')}
                  </Label>
                  <Input
                    id="edit-ip"
                    placeholder={t('settingsIpAccess.ipPlaceholder')}
                    aria-invalid={editErrors.ip_address ? true : undefined}
                    aria-describedby={
                      editErrors.ip_address ? 'edit-ip-error' : undefined
                    }
                    {...registerEdit('ip_address')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        e.stopPropagation()
                        handleSubmitEdit(onEditSubmit)(e)
                      }
                    }}
                  />
                  {editErrors.ip_address && (
                    <p id="edit-ip-error" className="text-sm text-destructive">
                      {editErrors.ip_address.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-action">
                    {t('settingsIpAccess.actionLabel')}
                  </Label>
                  <Select
                    value={editingRule?.action}
                    onValueChange={(value) =>
                      setEditValue('action', value as 'block' | 'allow')
                    }
                  >
                    <SelectTrigger id="edit-action">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="block">
                        {t('settingsIpAccess.actionBlock')}
                      </SelectItem>
                      <SelectItem value="allow">
                        {t('settingsIpAccess.actionAllow')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-reason">
                    {t('settingsIpAccess.reasonLabel')}
                  </Label>
                  <Textarea
                    id="edit-reason"
                    placeholder={t('settingsIpAccess.reasonPlaceholder')}
                    {...registerEdit('reason')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault()
                        e.stopPropagation()
                        handleSubmitEdit(onEditSubmit)(e)
                      }
                    }}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleEditDialogOpen(false)}
                >
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t('settingsIpAccess.updating')}
                    </>
                  ) : (
                    t('settingsIpAccess.updateSubmit')
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <AlertDialog
          open={confirmation !== null}
          onOpenChange={(open) => {
            if (!open) setConfirmation(null)
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {currentConfirmationCopy ? currentConfirmationCopy.title : ''}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {confirmation
                  ? (confirmation.detail ??
                    t(
                      confirmation.fallback === 'create'
                        ? 'settingsIpAccess.confirm.createDetailFallback'
                        : 'settingsIpAccess.confirm.editDetailFallback'
                    ))
                  : ''}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>
                {t('settingsIpAccess.confirm.keepEditing')}
              </AlertDialogCancel>
              <AlertDialogAction onClick={() => confirmation?.resubmit()}>
                {currentConfirmationCopy ? currentConfirmationCopy.action : ''}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <ConfirmDeleteDialog
          open={deletingRule !== null}
          onOpenChange={(open) => {
            if (!open) setDeletingRule(null)
          }}
          resourceType={
            deletingRule?.action === 'allow'
              ? t('settingsIpAccess.deleteAllowType')
              : t('settingsIpAccess.deleteBlockType')
          }
          resourceName={deletingRule?.ip_address ?? ''}
          consequences={
            deletingRule?.action === 'allow'
              ? t('settingsIpAccess.deleteAllowConsequences')
              : t('settingsIpAccess.deleteBlockConsequences')
          }
          isPending={deleteMutation.isPending}
          onConfirm={confirmDelete}
        />
      </CardContent>
    </Card>
  )
}
