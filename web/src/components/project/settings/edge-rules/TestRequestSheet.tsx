// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { useI18n, type TranslateFn, type TranslationKey } from '@/i18n'
import { cn } from '@/lib/utils'
import { Status, type StatusTone } from '@temps-sdk/ds'
import { useMemo, useState } from 'react'
import {
  evaluateRules,
  type Decision,
  type RuleOutcome,
  type SampleRequest,
} from './evaluate'
import { localizedBotClasses, localizedContinents } from './fields'
import type { EdgeRule } from './types'

export interface EnvironmentOption {
  id: number
  name: string
}

const ANY_ENVIRONMENT = 'any'
const NO_CONTINENT = 'unknown'

const DEFAULT_SAMPLE: SampleRequest = {
  method: 'GET',
  url: 'https://app.example.com/wp-login.php',
  ip: '198.51.100.20',
  country: 'US',
  continent: 'NA',
  asn: '',
  isHostingProvider: false,
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)',
  headers: '',
  ja4: '',
  botClass: 'human',
  environmentId: null,
  challengeCleared: false,
}

const OUTCOME_LABEL_KEYS: Record<RuleOutcome, TranslationKey> = {
  disabled: 'projectEdgeRules.test.outcome.disabled',
  other_environment: 'projectEdgeRules.test.outcome.other_environment',
  not_reached: 'projectEdgeRules.test.outcome.not_reached',
  no_match: 'projectEdgeRules.test.outcome.no_match',
  ambiguous_path: 'projectEdgeRules.test.outcome.ambiguous_path',
  logged: 'projectEdgeRules.test.outcome.logged',
  challenge_passed: 'projectEdgeRules.test.outcome.challenge_passed',
  decided: 'projectEdgeRules.test.outcome.decided',
  untestable: 'projectEdgeRules.test.outcome.untestable',
}

function decisionSummary(
  decision: Decision,
  ruleName: (id: string) => string,
  t: TranslateFn
): { tone: StatusTone; label: string; detail: string } {
  switch (decision.kind) {
    case 'forward':
      return {
        tone: 'ok',
        label: t('projectEdgeRules.test.decision.forward.label'),
        detail: t('projectEdgeRules.test.decision.forward.detail'),
      }
    case 'unknown':
      return {
        tone: 'warn',
        label: t('projectEdgeRules.test.decision.unknown.label'),
        detail: t('projectEdgeRules.test.decision.unknown.detail', {
          name: ruleName(decision.ruleId),
        }),
      }
    case 'allow':
      return {
        tone: 'ok',
        label: t('projectEdgeRules.test.decision.allow.label'),
        detail: t('projectEdgeRules.test.decision.allow.detail', {
          name: ruleName(decision.ruleId),
        }),
      }
    case 'block':
      return {
        tone: 'error',
        label: t('projectEdgeRules.test.decision.block.label', {
          status: decision.status,
        }),
        detail: t('projectEdgeRules.test.decision.block.detail', {
          name: ruleName(decision.ruleId),
          status: decision.status,
        }),
      }
    case 'challenge':
      return {
        tone: 'warn',
        label: t('projectEdgeRules.test.decision.challenge.label'),
        detail: t('projectEdgeRules.test.decision.challenge.detail', {
          name: ruleName(decision.ruleId),
        }),
      }
    case 'redirect':
      return {
        tone: 'idle',
        label: t('projectEdgeRules.test.decision.redirect.label', {
          status: decision.status,
        }),
        detail: t('projectEdgeRules.test.decision.redirect.detail', {
          name: ruleName(decision.ruleId),
          location: decision.location,
        }),
      }
  }
}

interface TestRequestSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  rules: EdgeRule[]
  environments: EnvironmentOption[]
  /** Rule being edited; highlighted in the trace. */
  focusRuleId?: string
}

export function TestRequestSheet({
  open,
  onOpenChange,
  rules,
  environments,
  focusRuleId,
}: TestRequestSheetProps) {
  const { t } = useI18n()
  const [sample, setSample] = useState<SampleRequest>(DEFAULT_SAMPLE)
  const set = <K extends keyof SampleRequest>(
    key: K,
    value: SampleRequest[K]
  ) => setSample((s) => ({ ...s, [key]: value }))
  const result = useMemo(() => evaluateRules(rules, sample), [rules, sample])
  const names = useMemo(
    () => new Map(rules.map((r) => [r.id, r.name])),
    [rules]
  )
  const continents = useMemo(() => localizedContinents(t), [t])
  const botClasses = useMemo(() => localizedBotClasses(t), [t])
  const ruleName = (id: string) =>
    names.get(id) || t('projectEdgeRules.test.untitledRule')
  const summary = decisionSummary(result.decision, ruleName, t)
  const { facts } = result

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{t('projectEdgeRules.test.title')}</SheetTitle>
          <SheetDescription>
            {t('projectEdgeRules.test.description')}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          <section aria-labelledby="test-result" className="space-y-3">
            <h3 id="test-result" className="text-sm font-semibold">
              {t('projectEdgeRules.test.resultHeading')}
            </h3>
            <div className="space-y-2" aria-live="polite">
              <Status tone={summary.tone} label={summary.label} />
              <p className="text-sm text-muted-foreground">{summary.detail}</p>
              {facts.path !== facts.rawPath && (
                <p className="text-xs text-muted-foreground">
                  {t('projectEdgeRules.test.normalizedPathPrefix')}{' '}
                  <code className="font-mono">{facts.path}</code>{' '}
                  {t('projectEdgeRules.test.normalizedPathMiddle')}{' '}
                  <code className="font-mono">{facts.rawPath}</code>
                  {t('projectEdgeRules.test.normalizedPathSuffix')}
                </p>
              )}
            </div>
            {rules.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t('projectEdgeRules.test.noRules')}
              </p>
            ) : (
              <ol className="divide-y rounded-lg border">
                {result.trace.map((step, index) => (
                  <li
                    key={step.ruleId}
                    className={cn(
                      'flex items-center justify-between gap-3 px-3 py-2 text-sm',
                      step.ruleId === focusRuleId && 'bg-muted/60'
                    )}
                  >
                    <span className="min-w-0 truncate">
                      <span className="text-muted-foreground">
                        {index + 1}.
                      </span>{' '}
                      {ruleName(step.ruleId)}
                      {step.ruleId === focusRuleId && (
                        <span className="text-muted-foreground">
                          {' '}
                          {t('projectEdgeRules.test.editingTag')}
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        'shrink-0 text-xs',
                        step.outcome === 'decided'
                          ? 'font-medium text-foreground'
                          : 'text-muted-foreground'
                      )}
                    >
                      {t(OUTCOME_LABEL_KEYS[step.outcome])}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <Separator />

          <section aria-labelledby="test-request" className="space-y-4">
            <h3 id="test-request" className="text-sm font-semibold">
              {t('projectEdgeRules.test.requestHeading')}
            </h3>
            <div className="grid grid-cols-[110px_1fr] gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="test-method">
                  {t('projectEdgeRules.test.methodLabel')}
                </Label>
                <Select
                  value={sample.method}
                  onValueChange={(v) => set('method', v)}
                >
                  <SelectTrigger id="test-method">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[
                      'GET',
                      'HEAD',
                      'POST',
                      'PUT',
                      'PATCH',
                      'DELETE',
                      'OPTIONS',
                    ].map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="test-url">
                  {t('projectEdgeRules.test.urlLabel')}
                </Label>
                <Input
                  id="test-url"
                  value={sample.url}
                  className="font-mono"
                  onChange={(e) => set('url', e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="test-headers">
                {t('projectEdgeRules.test.headersLabel')}
              </Label>
              <Textarea
                id="test-headers"
                rows={3}
                value={sample.headers}
                placeholder={'X-Api-Key: s3cret\nCookie: session=abc'}
                className="font-mono"
                onChange={(e) => set('headers', e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {t('projectEdgeRules.test.headersHint')}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="test-ua">
                {t('projectEdgeRules.test.userAgentLabel')}
              </Label>
              <Input
                id="test-ua"
                value={sample.userAgent}
                onChange={(e) => set('userAgent', e.target.value)}
              />
            </div>
          </section>

          <section aria-labelledby="test-client" className="space-y-4">
            <h3 id="test-client" className="text-sm font-semibold">
              {t('projectEdgeRules.test.clientHeading')}
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="test-ip">
                  {t('projectEdgeRules.test.ipLabel')}
                </Label>
                <Input
                  id="test-ip"
                  value={sample.ip}
                  className="font-mono"
                  onChange={(e) => set('ip', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="test-country">
                  {t('projectEdgeRules.test.countryLabel')}
                </Label>
                <Input
                  id="test-country"
                  value={sample.country}
                  maxLength={2}
                  placeholder="US"
                  onChange={(e) => set('country', e.target.value.toUpperCase())}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="test-continent">
                  {t('projectEdgeRules.test.continentLabel')}
                </Label>
                <Select
                  value={sample.continent || NO_CONTINENT}
                  onValueChange={(v) =>
                    set('continent', v === NO_CONTINENT ? '' : v)
                  }
                >
                  <SelectTrigger id="test-continent">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_CONTINENT}>
                      {t('common.unknown')}
                    </SelectItem>
                    {continents.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="test-asn">
                  {t('projectEdgeRules.test.asnLabel')}
                </Label>
                <Input
                  id="test-asn"
                  value={sample.asn}
                  placeholder="64496"
                  onChange={(e) => set('asn', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="test-bot">
                  {t('projectEdgeRules.test.botClassLabel')}
                </Label>
                <Select
                  value={sample.botClass}
                  onValueChange={(v) => set('botClass', v)}
                >
                  <SelectTrigger id="test-bot">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {botClasses.map((b) => (
                      <SelectItem key={b.value} value={b.value}>
                        {b.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="test-ja4">
                  {t('projectEdgeRules.test.ja4Label')}
                </Label>
                <Input
                  id="test-ja4"
                  value={sample.ja4}
                  className="font-mono"
                  onChange={(e) => set('ja4', e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="test-hosting"
                checked={sample.isHostingProvider}
                onCheckedChange={(v) => set('isHostingProvider', v === true)}
              />
              <Label htmlFor="test-hosting" className="font-normal">
                {t('projectEdgeRules.test.hostingLabel')}
              </Label>
            </div>
          </section>

          <section aria-labelledby="test-context" className="space-y-4 pb-6">
            <h3 id="test-context" className="text-sm font-semibold">
              {t('projectEdgeRules.test.contextHeading')}
            </h3>
            {environments.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="test-env">
                  {t('projectEdgeRules.test.environmentLabel')}
                </Label>
                <Select
                  value={
                    sample.environmentId === null
                      ? ANY_ENVIRONMENT
                      : String(sample.environmentId)
                  }
                  onValueChange={(v) =>
                    set(
                      'environmentId',
                      v === ANY_ENVIRONMENT ? null : Number(v)
                    )
                  }
                >
                  <SelectTrigger id="test-env">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY_ENVIRONMENT}>
                      {t('projectEdgeRules.test.anyEnvironment')}
                    </SelectItem>
                    {environments.map((env) => (
                      <SelectItem key={env.id} value={String(env.id)}>
                        {env.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Checkbox
                id="test-cleared"
                checked={sample.challengeCleared}
                onCheckedChange={(v) => set('challengeCleared', v === true)}
              />
              <Label htmlFor="test-cleared" className="font-normal">
                {t('projectEdgeRules.test.challengeClearedLabel')}
              </Label>
            </div>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  )
}
