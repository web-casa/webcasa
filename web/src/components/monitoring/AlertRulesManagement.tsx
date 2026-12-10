// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { PageHeader } from '@/components/layout/PageContainer'
import { client } from '@/api/client/client.gen'
import { getProjectsOptions } from '@/api/client/@tanstack/react-query.gen'
import { Button } from '@/components/ui/button'

export interface AlertRuleResponse {
  id: number
  project_id: number
  name: string
  enabled: boolean
  trigger_type: string
  trigger_config?: Record<string, unknown> | null
  cooldown_minutes: number
  notification_priority: string
  error_level_filter?: string | null
  created_at?: string
  updated_at?: string
}
import { CreateActionButton } from '@/components/ui/create-action-button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  EllipsisVertical,
  Plus,
  ShieldAlert,
} from 'lucide-react'
import { useI18n, type TranslateFn, type TranslationKey } from '@/i18n'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'

const TRIGGER_TYPE_KEYS: Record<string, TranslationKey> = {
  new_issue: 'alertRulesMgmt.trigger.newIssue',
  regression: 'alertRulesMgmt.trigger.regression',
  frequency: 'alertRulesMgmt.trigger.frequency',
  new_user: 'alertRulesMgmt.trigger.newUser',
  user_count: 'alertRulesMgmt.trigger.userCount',
  status_change: 'alertRulesMgmt.trigger.statusChange',
}

const PRIORITY_KEYS: Record<string, TranslationKey> = {
  Critical: 'alertRulesMgmt.priority.critical',
  High: 'alertRulesMgmt.priority.high',
  Normal: 'alertRulesMgmt.priority.normal',
  Low: 'alertRulesMgmt.priority.low',
}

function triggerTypeLabel(type: string, t: TranslateFn): string {
  const key = TRIGGER_TYPE_KEYS[type]
  return key ? t(key) : type
}

function priorityLabel(priority: string, t: TranslateFn): string {
  const key = PRIORITY_KEYS[priority]
  return key ? t(key) : priority
}

function priorityVariant(
  priority: string
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (priority) {
    case 'Critical':
      return 'destructive'
    case 'High':
      return 'default'
    case 'Normal':
      return 'secondary'
    default:
      return 'outline'
  }
}

function formatConfigValue(
  value: unknown,
  formatNumber: (value: number) => string
): string {
  if (typeof value === 'number') return formatNumber(value)
  return String(value ?? '—')
}

function renderTriggerConfig(
  rule: AlertRuleResponse,
  t: TranslateFn,
  formatNumber: (value: number) => string
) {
  const config = (rule.trigger_config ?? {}) as Record<string, unknown>
  switch (rule.trigger_type) {
    case 'frequency':
      return (
        <p>
          {t('alertRulesMgmt.triggerConfig.frequency', {
            count: formatConfigValue(config.count, formatNumber),
            window: formatConfigValue(config.window_minutes, formatNumber),
          })}
        </p>
      )
    case 'user_count':
      return (
        <p>
          {t('alertRulesMgmt.triggerConfig.userCount', {
            threshold: formatConfigValue(config.threshold, formatNumber),
          })}
        </p>
      )
    default:
      return null
  }
}

interface AlertRulesManagementProps {
  projectId?: number
}

export function AlertRulesManagement({
  projectId: fixedProjectId,
}: AlertRulesManagementProps = {}) {
  const { t, formatNumber } = useI18n()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(
    null
  )

  const { data: projects, isLoading: projectsLoading } = useQuery({
    ...getProjectsOptions(),
    enabled: !fixedProjectId,
  })

  const projectList = projects?.projects
  const projectId =
    fixedProjectId ?? selectedProjectId ?? projectList?.[0]?.id ?? null
  const selectedProject = projectList?.find(
    (project) => project.id === projectId
  )
  // Rules are per project, so outside a project the picker is always shown,
  // even with a single project, to make that scope explicit.
  const showProjectSelector = !fixedProjectId && (projectList?.length ?? 0) > 0

  const navigateToRule = (suffix: 'new' | `${number}/edit`) => {
    if (fixedProjectId) {
      navigate(suffix)
      return
    }

    if (!selectedProject) return
    navigate(`/projects/${selectedProject.slug}/errors/alert-rules/${suffix}`)
  }

  const { data: rules, isLoading: rulesLoading } = useQuery<
    AlertRuleResponse[]
  >({
    queryKey: [{ _id: 'listAlertRules', path: { project_id: projectId } }],
    queryFn: async ({ signal }) => {
      const { data } = await client.get<AlertRuleResponse[], unknown, true>({
        url: '/projects/{project_id}/error-alert-rules',
        path: { project_id: projectId! },
        signal,
        throwOnError: true,
      })
      return data
    },
    enabled: !!projectId,
  })

  const updateMutation = useMutation({
    mutationFn: async (input: {
      path: { project_id: number; rule_id: number }
      body: { enabled: boolean }
    }) => {
      const { data } = await client.put<AlertRuleResponse, unknown, true>({
        url: '/projects/{project_id}/error-alert-rules/{rule_id}',
        path: input.path,
        body: input.body,
        headers: { 'Content-Type': 'application/json' },
        throwOnError: true,
      })
      return data
    },
    meta: { errorTitle: t('alertRulesMgmt.error.updateFailed') },
    onSuccess: () => {
      queryClient.invalidateQueries({
        predicate: (query) =>
          (query.queryKey[0] as Record<string, unknown>)?._id ===
          'listAlertRules',
      })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (input: {
      path: { project_id: number; rule_id: number }
    }) => {
      await client.delete<unknown, unknown, true>({
        url: '/projects/{project_id}/error-alert-rules/{rule_id}',
        path: input.path,
        throwOnError: true,
      })
    },
    meta: { errorTitle: t('alertRulesMgmt.error.deleteFailed') },
    onSuccess: () => {
      toast.success(t('alertRulesMgmt.toast.deleted'))
      queryClient.invalidateQueries({
        predicate: (query) =>
          (query.queryKey[0] as Record<string, unknown>)?._id ===
          'listAlertRules',
      })
    },
  })

  const [ruleToDelete, setRuleToDelete] = useState<AlertRuleResponse | null>(
    null
  )

  // `mutate`, not `mutateAsync`: a failed delete is reported by the mutation's
  // error handler and must not also surface as an unhandled rejection.
  const handleConfirmDelete = () => {
    if (!projectId || !ruleToDelete) return
    deleteMutation.mutate({
      path: { project_id: projectId, rule_id: ruleToDelete.id },
    })
    setRuleToDelete(null)
  }

  const handleToggleEnabled = (rule: AlertRuleResponse) => {
    if (!projectId) return
    updateMutation.mutate({
      path: { project_id: projectId, rule_id: rule.id },
      body: { enabled: !rule.enabled },
    })
  }

  const hasRules = useMemo(() => rules && rules.length > 0, [rules])

  if (!fixedProjectId && projectsLoading) {
    return <RulesSkeleton />
  }

  if (!fixedProjectId && !projectList?.length) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title={t('alertRulesMgmt.emptyServices.title')}
        description={t('alertRulesMgmt.emptyServices.description')}
        action={
          <Button asChild>
            <Link to="/projects/new">
              <Plus className="h-4 w-4 mr-2" />
              {t('alertRulesMgmt.emptyServices.action')}
            </Link>
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-4">
      {fixedProjectId ? (
        <PageHeader
          title={t('alertRulesMgmt.projectHeader.title')}
          description={t('alertRulesMgmt.projectHeader.description')}
          actions={
            <CreateActionButton
              onClick={() => navigateToRule('new')}
              label={t('alertRulesMgmt.addRule')}
            />
          }
        />
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-medium">
              {t('alertRulesMgmt.globalHeader.title')}
            </h3>
            <p className="text-sm text-muted-foreground">
              {selectedProject ? (
                <>
                  {t('alertRulesMgmt.globalHeader.descriptionPrefix')}
                  <span className="font-medium text-foreground">
                    {selectedProject.name}
                  </span>
                  {t('alertRulesMgmt.globalHeader.descriptionSuffix')}
                </>
              ) : (
                t('alertRulesMgmt.globalHeader.descriptionNoProject')
              )}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {showProjectSelector && (
              <Select
                value={String(projectId)}
                onValueChange={(v) => setSelectedProjectId(Number(v))}
              >
                <SelectTrigger
                  className="w-full sm:w-[200px]"
                  aria-label={t('alertRulesMgmt.serviceSelectAria')}
                >
                  <SelectValue
                    placeholder={t('alertRulesMgmt.serviceSelectPlaceholder')}
                  />
                </SelectTrigger>
                <SelectContent>
                  {projectList!.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <CreateActionButton
              onClick={() => navigateToRule('new')}
              disabled={!projectId}
              label={t('alertRulesMgmt.addRule')}
            />
          </div>
        </div>
      )}

      {rulesLoading ? (
        <RulesGridSkeleton />
      ) : !hasRules ? (
        <EmptyState
          icon={AlertTriangle}
          title={t('alertRulesMgmt.emptyRules.title')}
          description={t('alertRulesMgmt.emptyRules.description')}
          action={
            <Button onClick={() => navigateToRule('new')}>
              <Plus className="h-4 w-4 mr-2" />
              {t('alertRulesMgmt.addRule')}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rules?.map((rule) => (
            <Card
              key={rule.id}
              className="cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => navigateToRule(`${rule.id}/edit`)}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div className="space-y-1 min-w-0 flex-1">
                  <CardTitle className="text-base font-medium leading-none truncate">
                    {rule.name}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {triggerTypeLabel(rule.trigger_type, t)}
                  </p>
                </div>
                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Switch
                    checked={rule.enabled}
                    onCheckedChange={() => handleToggleEnabled(rule)}
                    disabled={updateMutation.isPending}
                    aria-label={
                      rule.enabled
                        ? t('alertRulesMgmt.disableAria', { name: rule.name })
                        : t('alertRulesMgmt.enableAria', { name: rule.name })
                    }
                  />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={t('alertRulesMgmt.actionsAria', {
                          name: rule.name,
                        })}
                      >
                        <EllipsisVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => navigateToRule(`${rule.id}/edit`)}
                      >
                        {t('common.edit')}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={() => setRuleToDelete(rule)}
                      >
                        {t('common.delete')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={priorityVariant(rule.notification_priority)}>
                    {priorityLabel(rule.notification_priority, t)}
                  </Badge>
                  <Badge variant="outline">
                    {triggerTypeLabel(rule.trigger_type, t)}
                  </Badge>
                  {rule.error_level_filter && (
                    <Badge variant="secondary">{rule.error_level_filter}</Badge>
                  )}
                </div>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>
                    {t('alertRulesMgmt.cooldown', {
                      minutes: formatNumber(rule.cooldown_minutes),
                    })}
                  </p>
                  {renderTriggerConfig(rule, t, formatNumber)}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <ConfirmDeleteDialog
        open={ruleToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setRuleToDelete(null)
        }}
        resourceType={t('alertRulesMgmt.deleteResourceType')}
        resourceName={ruleToDelete?.name ?? ''}
        consequences={t('alertRulesMgmt.deleteConsequences')}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}

function RulesGridSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-32 w-full" />
      ))}
    </div>
  )
}

function RulesSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-9 w-[200px]" />
      </div>
      <RulesGridSkeleton />
    </div>
  )
}
