// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  updateComposeSecurity,
  type ComposeSecurityCheckDefinition,
  type UpdateComposeSecurityData,
} from '@/api/client'
import { getComposeSecurityOptions } from '@/api/client/@tanstack/react-query.gen'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ShieldAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useI18n } from '@/i18n'
import {
  filterComposeSecurityChecks,
  type SecurityCheckStatusFilter,
} from '@/lib/compose-security-filter'
import { scrollToElementId } from '@/lib/scroll-to-element'

export function ComposeSecuritySettings({
  projectId,
  focusCheck,
}: {
  projectId: number
  focusCheck?: string | null
}) {
  const { t } = useI18n()
  const [legacyAcknowledged, setLegacyAcknowledged] = useState(false)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] =
    useState<SecurityCheckStatusFilter>('all')
  // A deep link to a check opens the panel filtered to it. Adjusted during
  // render when `focusCheck` changes, so the panel is already open by the time
  // the effect below scrolls to it.
  const [appliedFocusCheck, setAppliedFocusCheck] = useState<
    string | null | undefined
  >(undefined)
  if (focusCheck !== appliedFocusCheck) {
    setAppliedFocusCheck(focusCheck)
    if (focusCheck) {
      setOpen(true)
      setSearch(focusCheck)
      setStatusFilter('all')
    }
  }
  useEffect(() => {
    if (!focusCheck) return
    scrollToElementId('compose-security', { behavior: 'smooth' })
  }, [focusCheck])
  const [pending, setPending] = useState<ComposeSecurityCheckDefinition | null>(
    null
  )
  const [acknowledged, setAcknowledged] = useState(false)
  const queryClient = useQueryClient()
  const options = getComposeSecurityOptions({ path: { id: projectId } })
  const query = useQuery(options)
  const mutation = useMutation({
    retry: false,
    mutationFn: async (request: {
      path: UpdateComposeSecurityData['path']
      body: UpdateComposeSecurityData['body']
    }) => {
      // Problem Details responses omit their status field; preserve the HTTP status.
      const result = await updateComposeSecurity({
        ...request,
        throwOnError: false,
        responseStyle: 'fields',
      })
      if (!result.data) {
        throw Object.assign(
          new Error('Could not save Compose security settings'),
          { status: result.response?.status }
        )
      }
      return result.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(options.queryKey, data)
      setPending(null)
      setAcknowledged(false)
      toast.success(t('composeSecurity.toast.saved'))
    },
    onError: (error) => {
      setPending(null)
      setAcknowledged(false)
      setLegacyAcknowledged(false)
      if ((error as { status?: number })?.status === 409) {
        toast.error(t('composeSecurity.toast.conflict'))
        void query.refetch()
      } else {
        toast.error(t('composeSecurity.toast.saveFailed'))
      }
    },
  })
  const canEdit = query.data?.can_edit ?? false
  const disabled = query.data?.policy.disabled_checks ?? []
  const checks = query.data?.checks ?? []
  const filtered = filterComposeSecurityChecks(
    checks,
    disabled,
    search,
    statusFilter
  )
  const groups = [...new Set(filtered.map((check) => check.group))]
  const saveCheck = (
    check: ComposeSecurityCheckDefinition,
    enforce: boolean
  ) => {
    if (!query.data || !query.data.can_edit) return
    const next = enforce
      ? disabled.filter((id) => id !== check.id)
      : [...new Set([...disabled, check.id])]
    mutation.mutate({
      path: { id: projectId },
      body: {
        policy: { disabled_checks: next },
        expected_policy: query.data.policy,
        acknowledge_risks: !enforce && acknowledged,
      },
    })
  }

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="rounded-lg border"
      id="compose-security"
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-start gap-3 p-4 text-left"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 space-y-1">
            <span className="block text-sm font-medium">
              {t('composeSecurity.title')}
            </span>
            <span className="block text-xs text-muted-foreground">
              {t('composeSecurity.description')}
            </span>
          </span>
          {disabled.length > 0 && (
            <Badge variant="destructive">
              {t('composeSecurity.disabledBadge', { count: disabled.length })}
            </Badge>
          )}
          <ChevronDown
            className={`mt-0.5 h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </CollapsibleTrigger>
      {query.data?.legacy_migration_pending && (
        <p
          role="note"
          className="px-4 pb-4 text-sm text-amber-700 dark:text-amber-400"
        >
          {t('composeSecurity.legacyWarning')}
        </p>
      )}
      <CollapsibleContent className="space-y-4 border-t p-4">
        <p className="text-sm text-muted-foreground">
          {t('composeSecurity.intro')}
        </p>
        {query.isPending && (
          <div className="space-y-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}
        {query.isError && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-2 text-sm"
          >
            {t('composeSecurity.loadError')}
            <Button
              variant="outline"
              size="sm"
              onClick={() => void query.refetch()}
            >
              {t('common.retry')}
            </Button>
          </div>
        )}
        {query.data && (
          <>
            {!query.data.can_edit && (
              <p className="text-sm text-muted-foreground">
                {t('composeSecurity.adminOnlyNote')}
              </p>
            )}
            {query.data.legacy_migration_pending && canEdit && (
              <div className="space-y-2 rounded-md border p-3">
                <label className="flex items-start gap-2 text-sm">
                  <Checkbox
                    checked={legacyAcknowledged}
                    onCheckedChange={(checked) =>
                      setLegacyAcknowledged(checked === true)
                    }
                    disabled={mutation.isPending}
                  />
                  {t('composeSecurity.legacyAcknowledgeLabel')}
                </label>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!legacyAcknowledged || mutation.isPending}
                  onClick={() => {
                    if (!query.data) return
                    mutation.mutate({
                      path: { id: projectId },
                      body: {
                        policy: query.data.policy,
                        expected_policy: query.data.policy,
                        acknowledge_risks: false,
                        acknowledge_legacy_migration: true,
                      },
                    })
                  }}
                >
                  {t('composeSecurity.completeLegacyMigration')}
                </Button>
              </div>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                aria-label={t('composeSecurity.searchAria')}
                placeholder={t('composeSecurity.searchPlaceholder')}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="sm:flex-1"
              />
              <Select
                value={statusFilter}
                onValueChange={(value) =>
                  setStatusFilter(value as SecurityCheckStatusFilter)
                }
              >
                <SelectTrigger
                  aria-label={t('composeSecurity.statusFilterAria')}
                  className="w-full sm:w-44"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {t('composeSecurity.filterAll')}
                  </SelectItem>
                  <SelectItem value="enabled">
                    {t('composeSecurity.filterEnabled')}
                  </SelectItem>
                  <SelectItem value="disabled">
                    {t('composeSecurity.filterDisabled')}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            {filtered.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {t('composeSecurity.emptyFilter')}
              </p>
            )}
            {groups.map((group) => (
              <section key={group} aria-label={group} className="space-y-2">
                <h4 className="text-sm font-medium">{group}</h4>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('composeSecurity.colCheck')}</TableHead>
                      <TableHead className="w-28 text-right">
                        {t('composeSecurity.colEnforced')}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered
                      .filter((check) => check.group === group)
                      .map((check) => {
                        const enforced = !disabled.includes(check.id)
                        return (
                          <TableRow key={check.id}>
                            <TableCell className="whitespace-normal">
                              <label
                                htmlFor={`compose-check-${check.id}`}
                                className="text-sm font-medium"
                              >
                                {check.label}
                              </label>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {t('composeSecurity.whenDisabled', {
                                  consequence: check.consequence,
                                })}
                              </p>
                            </TableCell>
                            <TableCell className="text-right">
                              <Switch
                                id={`compose-check-${check.id}`}
                                checked={enforced}
                                disabled={!canEdit || mutation.isPending}
                                onCheckedChange={(checked) => {
                                  if (checked) saveCheck(check, true)
                                  else {
                                    setAcknowledged(false)
                                    setPending(check)
                                  }
                                }}
                              />
                              <span
                                className={`mt-1 block text-xs ${enforced ? 'text-muted-foreground' : 'text-destructive'}`}
                              >
                                {enforced
                                  ? t('composeSecurity.filterEnabled')
                                  : t('composeSecurity.filterDisabled')}
                              </span>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                  </TableBody>
                </Table>
              </section>
            ))}
          </>
        )}
      </CollapsibleContent>
      <AlertDialog
        open={pending !== null}
        onOpenChange={(value) => {
          if (!value && !mutation.isPending) {
            setPending(null)
            setAcknowledged(false)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('composeSecurity.confirm.title')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('composeSecurity.confirm.description', {
                label: pending?.label ?? '',
                consequence: pending?.consequence ?? '',
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex items-start gap-2">
            <Checkbox
              id="acknowledge-compose-security"
              checked={acknowledged}
              onCheckedChange={(value) => setAcknowledged(value === true)}
              disabled={mutation.isPending}
            />
            <label htmlFor="acknowledge-compose-security" className="text-sm">
              {t('composeSecurity.confirm.acknowledge')}
            </label>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutation.isPending}>
              {t('composeSecurity.confirm.keepEnabled')}
            </AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={!acknowledged || mutation.isPending}
              onClick={() => {
                if (pending) saveCheck(pending, false)
              }}
            >
              {mutation.isPending
                ? t('composeSecurity.confirm.saving')
                : t('composeSecurity.confirm.disableButton')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Collapsible>
  )
}
