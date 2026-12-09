// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { ProjectResponse } from '@/api/client'
import { PageHeader } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ReadFailure } from '@/components/ui/read-failure'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { useI18n, type TranslateFn, type TranslationKey } from '@/i18n'
import { cn } from '@/lib/utils'
import { Button as BusyButton, Callout } from '@temps-sdk/ds'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, FileQuestion, FlaskConical } from 'lucide-react'
import { ActionIcon } from './action-icons'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Controller,
  useForm,
  useWatch,
  type FieldError,
  type FieldErrors,
  type FieldPath,
  type Resolver,
} from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { ConditionBuilder } from './ConditionBuilder'
import {
  autoName,
  describeAction,
  emptyDraft,
  ruleWarnings,
  updatePatch,
  validateRule,
  withAutoName,
} from './expression'
import {
  actionDescription,
  actionLabel,
  LIMITS,
  localizedActions,
} from './fields'
import { edgeRulesPath, useProjectEnvironments } from './shared'
import { edgeRulesOptions, useCreateEdgeRule, useUpdateEdgeRule } from './store'
import { TestRequestSheet, type EnvironmentOption } from './TestRequestSheet'
import type {
  ActionType,
  ConditionGroup,
  EdgeRule,
  EdgeRuleDraft,
  RedirectStatus,
  RuleAction,
} from './types'

const ALL_ENVIRONMENTS = 'all'
const DRAFT_ID = '__draft__'

const BLOCK_STATUSES: Array<{ value: number; labelKey: TranslationKey }> = [
  { value: 403, labelKey: 'projectEdgeRules.status.block.403' },
  { value: 404, labelKey: 'projectEdgeRules.status.block.404' },
  { value: 401, labelKey: 'projectEdgeRules.status.block.401' },
  { value: 400, labelKey: 'projectEdgeRules.status.block.400' },
  { value: 410, labelKey: 'projectEdgeRules.status.block.410' },
  { value: 429, labelKey: 'projectEdgeRules.status.block.429' },
  { value: 451, labelKey: 'projectEdgeRules.status.block.451' },
]

const REDIRECT_STATUSES: Array<{
  value: RedirectStatus
  labelKey: TranslationKey
}> = [
  { value: 302, labelKey: 'projectEdgeRules.status.redirect.302' },
  { value: 307, labelKey: 'projectEdgeRules.status.redirect.307' },
  { value: 301, labelKey: 'projectEdgeRules.status.redirect.301' },
  { value: 308, labelKey: 'projectEdgeRules.status.redirect.308' },
]

function defaultAction(type: ActionType): RuleAction {
  switch (type) {
    case 'block':
      return { type, status: 403, body: '' }
    case 'redirect':
      return { type, target: '', status: 302 }
    case 'allow':
    case 'challenge':
    case 'log':
      return { type }
  }
}

function toDraft(rule: EdgeRule): EdgeRuleDraft {
  return {
    name: rule.name,
    enabled: rule.enabled,
    mode: rule.mode,
    environmentId: rule.environmentId,
    expression: rule.expression,
    action: rule.action,
  }
}

// Naming is optional: a blank name becomes a description of the rule.
// `stored` is the expression the rule was loaded with (see `validateRule`).
const resolverFor =
  (
    stored: ConditionGroup | undefined,
    t: TranslateFn
  ): Resolver<EdgeRuleDraft> =>
  async (raw) => {
    const values = withAutoName(raw)
    const issues = validateRule(values, stored, t)
    if (issues.length === 0) return { values, errors: {} }
    const errors: Record<string, FieldError> = {}
    const nameIssue = issues.find((i) => i.target === 'name')
    if (nameIssue)
      errors.name = { type: 'validate', message: nameIssue.message }
    const actionIssues = issues.filter((i) => i.target === 'action')
    if (actionIssues.length)
      errors.action = {
        type: 'validate',
        message: actionIssues.map((i) => i.message).join(' '),
      }
    if (issues.some((i) => i.target !== 'name' && i.target !== 'action'))
      errors.expression = {
        type: 'validate',
        message: t('projectEdgeRules.editor.fixConditions'),
      }
    return { values: {}, errors: errors as FieldErrors<EdgeRuleDraft> }
  }

function collectClientErrorFields(
  errors: FieldErrors<EdgeRuleDraft>
): Array<FieldPath<EdgeRuleDraft>> {
  const fields: Array<FieldPath<EdgeRuleDraft>> = []
  for (const key of ['name', 'action', 'expression'] as const) {
    const err = (errors as Record<string, FieldError | undefined>)[key]
    if (err && err.type !== 'server') {
      fields.push(key)
    }
  }
  return fields
}

interface EdgeRuleEditorProps {
  project: ProjectResponse
}

export function EdgeRuleEditor({ project }: EdgeRuleEditorProps) {
  const { t } = useI18n()
  const { ruleId } = useParams<{ ruleId: string }>()
  const { setBreadcrumbs } = useBreadcrumbs()
  const base = edgeRulesPath(project.slug)
  const rulesQuery = useQuery(edgeRulesOptions(project.id))
  const { environments } = useProjectEnvironments(project.id)
  const rules = useMemo(() => rulesQuery.data ?? [], [rulesQuery.data])
  const existing = ruleId ? rules.find((r) => r.id === ruleId) : undefined
  const missing = !!ruleId && rulesQuery.isSuccess && !existing

  const currentLabel = !ruleId
    ? t('projectEdgeRules.editor.newRule')
    : (existing?.name ??
      (missing
        ? t('projectEdgeRules.editor.notFoundBreadcrumb')
        : t('common.loading')))
  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.projects'), href: '/projects' },
      { label: project.slug, href: `/projects/${project.slug}/project` },
      { label: t('projectEdgeRules.page.title'), href: base },
      { label: currentLabel },
    ])
  }, [base, currentLabel, project.slug, setBreadcrumbs, t])

  if (ruleId && rulesQuery.isPending) {
    return (
      <div className="w-full min-w-0 space-y-6" aria-busy="true">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  if (ruleId && rulesQuery.isError) {
    return (
      <ReadFailure
        resource={t('projectEdgeRules.resource.singular')}
        error={rulesQuery.error}
        onRetry={() => void rulesQuery.refetch()}
        retrying={rulesQuery.isFetching}
      />
    )
  }
  if (missing) {
    return (
      <div className="rounded-lg border bg-card text-card-foreground">
        <EmptyState
          size="compact"
          icon={FileQuestion}
          title={t('projectEdgeRules.editor.notFoundTitle')}
          description={t('projectEdgeRules.editor.notFoundDescription', {
            ruleId: ruleId ?? '',
            projectSlug: project.slug,
          })}
          action={
            <Button asChild variant="outline">
              <Link to={base}>{t('projectEdgeRules.editor.backToList')}</Link>
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <RuleForm
      key={existing?.id ?? 'new'}
      project={project}
      base={base}
      existing={existing}
      rules={rules}
      environments={environments}
    />
  )
}

interface RuleFormProps {
  project: ProjectResponse
  base: string
  existing: EdgeRule | undefined
  rules: EdgeRule[]
  environments: EnvironmentOption[]
}

/** Whether a rule uses anything that lives behind "More options". */
function usesAdvanced(draft: EdgeRuleDraft): boolean {
  return (
    draft.environmentId !== null ||
    (draft.action.type === 'block' && draft.action.body.trim() !== '') ||
    draft.expression.combinator === 'none' ||
    draft.expression.children.some((c) => c.kind === 'group')
  )
}

function RuleForm({
  project,
  base,
  existing,
  rules,
  environments,
}: RuleFormProps) {
  const { locale, t, tPlural } = useI18n()
  const navigate = useNavigate()
  const createRule = useCreateEdgeRule(project.id)
  const updateRule = useUpdateEdgeRule(project.id)
  const [testOpen, setTestOpen] = useState(false)
  // The revision this form was loaded from. A background refetch can hand
  // `existing` a newer one; saving against that would silently overwrite
  // someone else's change instead of getting the server's 409.
  const [baseRevision] = useState(() => existing?.revision ?? 0)
  // The expression it was loaded with: saving it unchanged leaves it out of
  // the update, so a disabled rule stored without conditions can be renamed.
  const [baseExpression] = useState(() => existing?.expression)
  const resolver = useMemo(
    () => resolverFor(baseExpression, t),
    [baseExpression, t]
  )
  const defaults = useMemo(
    () => (existing ? toDraft(existing) : emptyDraft()),
    [existing]
  )
  const [advanced, setAdvanced] = useState(() => usesAdvanced(defaults))
  const {
    control,
    register,
    handleSubmit,
    setValue,
    trigger,
    formState: { errors, submitCount, isSubmitting },
  } = useForm<EdgeRuleDraft>({ defaultValues: defaults, resolver })

  const errorsRef = useRef(errors)
  useEffect(() => {
    errorsRef.current = errors
  })
  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    const clientFields = collectClientErrorFields(errorsRef.current)
    if (clientFields.length > 0) {
      void trigger(clientFields)
    }
  }, [locale, trigger])

  // useWatch, unlike watch(), returns a stable value React can memoize on.
  const values = useWatch({ control }) as EdgeRuleDraft
  const issues = useMemo(
    () => validateRule(withAutoName(values), baseExpression, t),
    [values, baseExpression, t]
  )
  const nodeIssues = useMemo(() => {
    const map = new Map<string, string[]>()
    if (submitCount === 0) return map
    for (const issue of issues) {
      if (issue.target === 'name' || issue.target === 'action') continue
      map.set(issue.target, [...(map.get(issue.target) ?? []), issue.message])
    }
    return map
  }, [issues, submitCount])
  const warnings = useMemo(() => ruleWarnings(values, t), [values, t])
  const suggestedName = autoName(values)

  // The tester sees the saved list with this draft in its place, so a rule
  // can be tried before it is saved.
  const testRules = useMemo(() => {
    const draftRule: EdgeRule = {
      ...withAutoName(values),
      id: existing?.id ?? DRAFT_ID,
      revision: existing?.revision ?? 0,
      createdAt: existing?.createdAt ?? '',
      updatedAt: existing?.updatedAt ?? '',
    }
    return existing
      ? rules.map((r) => (r.id === existing.id ? draftRule : r))
      : [...rules, draftRule]
  }, [existing, rules, values])

  const onSubmit = handleSubmit(async (draft) => {
    let saved: EdgeRule
    try {
      saved = existing
        ? await updateRule.mutateAsync({
            ruleId: existing.id,
            revision: baseRevision,
            patch: updatePatch(draft, baseExpression),
          })
        : await createRule.mutateAsync(draft)
    } catch {
      // The mutation's error toast explains it (a 409 says the rule changed
      // elsewhere); the form keeps the user's edits.
      return
    }
    toast.success(
      existing
        ? t('projectEdgeRules.toast.saved', { name: saved.name })
        : t('projectEdgeRules.toast.created', { name: saved.name }),
      {
        description:
          saved.mode === 'log_only'
            ? t('projectEdgeRules.toast.savedLogOnlyDescription')
            : t('projectEdgeRules.toast.savedEnforceDescription'),
      }
    )
    navigate(base)
  })

  const action = values.action
  const actionError = (errors as Record<string, FieldError | undefined>).action
  const position = existing
    ? rules.findIndex((r) => r.id === existing.id) + 1
    : rules.length + 1

  return (
    <form
      onSubmit={(e) => void onSubmit(e).catch(() => undefined)}
      className="w-full min-w-0 space-y-6"
      noValidate
    >
      <PageHeader
        title={existing ? existing.name : t('projectEdgeRules.editor.newRule')}
        description={t('projectEdgeRules.editor.positionDescription', {
          position,
          total: existing ? rules.length : rules.length + 1,
        })}
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => setTestOpen(true)}
          >
            <FlaskConical />
            {t('projectEdgeRules.editor.testButton')}
          </Button>
        }
      />

      <div className="divide-y rounded-lg border bg-card text-card-foreground">
        <section className="space-y-1.5 p-4 sm:px-6">
          <Label htmlFor="rule-name">
            {t('projectEdgeRules.editor.nameLabel')}{' '}
            <span className="font-normal text-muted-foreground">
              {t('projectEdgeRules.editor.optionalTag')}
            </span>
          </Label>
          <Input
            id="rule-name"
            maxLength={LIMITS.nameLength}
            placeholder={suggestedName}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'rule-name-error' : undefined}
            {...register('name')}
          />
          {errors.name && (
            <p id="rule-name-error" className="text-xs text-destructive">
              {errors.name.message}
            </p>
          )}
        </section>

        <section
          aria-labelledby="rule-when"
          className="grid gap-3 p-4 sm:grid-cols-[64px_1fr] sm:px-6"
        >
          <h2
            id="rule-when"
            className="pt-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
          >
            {t('projectEdgeRules.editor.ifHeading')}
          </h2>
          <Controller
            control={control}
            name="expression"
            render={({ field }) => (
              <ConditionBuilder
                value={field.value}
                onChange={field.onChange}
                issues={nodeIssues}
                advanced={advanced}
              />
            )}
          />
        </section>

        <section
          aria-labelledby="rule-then"
          className="grid gap-3 p-4 sm:grid-cols-[64px_1fr] sm:px-6"
        >
          <h2
            id="rule-then"
            className="pt-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
          >
            {t('projectEdgeRules.editor.thenHeading')}
          </h2>
          <div className="space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <ActionPicker
                value={action.type}
                onChange={(type) =>
                  type !== action.type &&
                  setValue('action', defaultAction(type), { shouldDirty: true })
                }
              />
              <ActionFields
                action={action}
                onChange={(next) =>
                  setValue('action', next, { shouldDirty: true })
                }
                invalid={!!actionError}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {actionDescription(action.type, t)}
              {action.type === 'redirect' && (
                <>
                  {' '}
                  <code className="font-mono">{'{path}'}</code>{' '}
                  {t('projectEdgeRules.editor.redirectPlaceholdersAnd')}{' '}
                  <code className="font-mono">{'{query}'}</code>{' '}
                  {t('projectEdgeRules.editor.redirectPlaceholdersSuffix')}
                </>
              )}
            </p>
            {actionError && (
              <p className="text-xs text-destructive">{actionError.message}</p>
            )}
          </div>
        </section>

        <Collapsible open={advanced} onOpenChange={setAdvanced}>
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-6"
            >
              <ChevronRight
                className={cn(
                  'size-4 transition-transform',
                  advanced && 'rotate-90'
                )}
                aria-hidden="true"
              />
              {t('projectEdgeRules.editor.moreOptions')}
              <span className="text-xs">
                {action.type === 'block'
                  ? t('projectEdgeRules.editor.moreOptionsHintWithBody')
                  : t('projectEdgeRules.editor.moreOptionsHint')}
              </span>
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent className="grid grid-cols-1 gap-4 px-4 pb-4 sm:px-6 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rule-environment">
                {t('projectEdgeRules.editor.appliesTo')}
              </Label>
              <Controller
                control={control}
                name="environmentId"
                render={({ field }) => (
                  <Select
                    value={
                      field.value === null
                        ? ALL_ENVIRONMENTS
                        : String(field.value)
                    }
                    onValueChange={(v) =>
                      field.onChange(v === ALL_ENVIRONMENTS ? null : Number(v))
                    }
                  >
                    <SelectTrigger id="rule-environment">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_ENVIRONMENTS}>
                        {t('projectEdgeRules.environment.all')}
                      </SelectItem>
                      {environments.map((env) => (
                        <SelectItem key={env.id} value={String(env.id)}>
                          {env.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            {action.type === 'block' && (
              <div className="space-y-1.5">
                <Label htmlFor="block-body">
                  {t('projectEdgeRules.editor.responseBody')}
                </Label>
                <Textarea
                  id="block-body"
                  rows={2}
                  maxLength={LIMITS.blockBodyBytes}
                  value={action.body}
                  placeholder="Forbidden"
                  onChange={(e) =>
                    setValue(
                      'action',
                      { ...action, body: e.target.value },
                      { shouldDirty: true }
                    )
                  }
                />
                <p className="text-xs text-muted-foreground">
                  {t('projectEdgeRules.editor.blockBodyHint', {
                    max: LIMITS.blockBodyBytes,
                  })}
                </p>
              </div>
            )}
            <p className="text-xs text-muted-foreground md:col-span-2">
              {t('projectEdgeRules.editor.groupTipPrefix')}{' '}
              <span className="font-medium">
                {t('projectEdgeRules.conditions.addGroup')}
              </span>{' '}
              {t('projectEdgeRules.editor.groupTipSuffix')}
            </p>
          </CollapsibleContent>
        </Collapsible>
      </div>

      {warnings.length > 0 && (
        <Callout
          tone="warning"
          title={t('projectEdgeRules.editor.warningsTitle')}
        >
          <ul className="list-disc space-y-1 pl-4">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </Callout>
      )}

      {submitCount > 0 && issues.length > 0 && (
        <p role="alert" className="text-sm text-destructive">
          {tPlural(
            issues.length,
            'projectEdgeRules.editor.fixHighlighted.one',
            'projectEdgeRules.editor.fixHighlighted.other'
          )}
        </p>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Controller
          control={control}
          name="mode"
          render={({ field }) => (
            <div className="flex items-start gap-3">
              <Switch
                id="rule-enforce"
                checked={field.value === 'enforce'}
                onCheckedChange={(on) =>
                  field.onChange(on ? 'enforce' : 'log_only')
                }
                className="mt-0.5"
              />
              <div>
                <Label htmlFor="rule-enforce">
                  {t('projectEdgeRules.editor.enforceLabel')}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {field.value === 'enforce'
                    ? t('projectEdgeRules.editor.enforceActiveDescription', {
                        action: describeAction(action, t),
                      })
                    : t('projectEdgeRules.editor.enforceOffDescription')}
                </p>
              </div>
            </div>
          )}
        />
        <div className="flex gap-2 sm:justify-end">
          <Button asChild variant="outline">
            <Link to={base}>{t('common.cancel')}</Link>
          </Button>
          <BusyButton
            type="submit"
            busy={isSubmitting}
            busyLabel={t('projectEdgeRules.editor.saving')}
          >
            {existing
              ? t('projectEdgeRules.editor.saveRule')
              : t('projectEdgeRules.editor.createRule')}
          </BusyButton>
        </div>
      </div>

      <TestRequestSheet
        open={testOpen}
        onOpenChange={setTestOpen}
        rules={testRules}
        environments={environments}
        focusRuleId={existing?.id ?? DRAFT_ID}
      />
    </form>
  )
}

function ActionPicker({
  value,
  onChange,
}: {
  value: ActionType
  onChange: (next: ActionType) => void
}) {
  const { t } = useI18n()
  const actions = useMemo(() => localizedActions(t), [t])
  const label = actionLabel(value, t)
  return (
    <>
      <Label htmlFor="rule-action" className="sr-only">
        {t('projectEdgeRules.editor.actionLabel')}
      </Label>
      <Select value={value} onValueChange={(v) => onChange(v as ActionType)}>
        <SelectTrigger id="rule-action" className="w-full sm:w-[180px]">
          <SelectValue>
            <span className="flex items-center gap-2">
              <ActionIcon type={value} />
              {label}
            </span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="w-[320px]">
          {actions.map((meta) => (
            <SelectItem key={meta.type} value={meta.type} className="py-2">
              <span className="flex items-start gap-2">
                <ActionIcon type={meta.type} className="mt-0.5" />
                <span>
                  <span className="block font-medium">{meta.label}</span>
                  <span className="block text-xs text-muted-foreground">
                    {meta.description}
                  </span>
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  )
}

/** The action's own settings, on the same line as the action. */
function ActionFields({
  action,
  onChange,
  invalid,
}: {
  action: RuleAction
  onChange: (next: RuleAction) => void
  invalid: boolean
}) {
  const { t } = useI18n()
  switch (action.type) {
    case 'block':
      return (
        <>
          <Label htmlFor="block-status" className="sr-only">
            {t('projectEdgeRules.editor.responseStatusLabel')}
          </Label>
          <Select
            value={String(action.status)}
            onValueChange={(v) => onChange({ ...action, status: Number(v) })}
          >
            <SelectTrigger id="block-status" className="w-full sm:w-[240px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BLOCK_STATUSES.map((s) => (
                <SelectItem key={s.value} value={String(s.value)}>
                  {t(s.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      )
    case 'redirect':
      return (
        <>
          <Label htmlFor="redirect-target" className="sr-only">
            {t('projectEdgeRules.editor.redirectToLabel')}
          </Label>
          <Input
            id="redirect-target"
            value={action.target}
            placeholder="https://docs.example.com{path}"
            className="min-w-0 flex-1 font-mono"
            aria-invalid={invalid}
            onChange={(e) => onChange({ ...action, target: e.target.value })}
          />
          <Label htmlFor="redirect-status" className="sr-only">
            {t('projectEdgeRules.editor.redirectStatusLabel')}
          </Label>
          <Select
            value={String(action.status)}
            onValueChange={(v) =>
              onChange({ ...action, status: Number(v) as RedirectStatus })
            }
          >
            <SelectTrigger id="redirect-status" className="w-full sm:w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {REDIRECT_STATUSES.map((s) => (
                <SelectItem key={s.value} value={String(s.value)}>
                  {t(s.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      )
    case 'allow':
    case 'challenge':
    case 'log':
      return null
  }
}
