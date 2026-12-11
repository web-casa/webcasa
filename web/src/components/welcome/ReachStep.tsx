// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { useUpdateSettings } from '@/hooks/useSettings'
import { useI18n, type TranslationKey } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { Button, Callout, Field } from '@webcasa/ds'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import {
  accessPlan,
  domainField,
  domainProblem,
  initialChoice,
  namingsFor,
  reachModesFor,
  stageProblems,
  stagesFor,
  type AccessChoice,
  type AccessStage,
  type BoxFacts,
  type ReachMode,
} from './access'
import { ChoiceList } from './ChoiceList'
import { getLaterReasons } from './onboarding'
import { saveReach } from './reach-save'
import { useUpdateOnboarding } from './useOnboarding'

const STAGE_TITLE_KEY: Record<AccessStage, TranslationKey> = {
  way: 'welcome.reachStage.way',
  naming: 'welcome.reachStage.naming',
  domain: 'welcome.reachStage.domain',
  confirm: 'welcome.reachStage.confirm',
}

/**
 * Step 2: configure direct public HTTPS via built-in Pingora + automatic ACME /
 * DNS-01 certificates, or defer public domain setup for local/LAN access now.
 */
export function ReachStep({
  facts,
  onContinue,
}: {
  facts: BoxFacts
  onContinue: () => void
}) {
  const { t, locale } = useI18n()
  const [choice, setChoice] = useState<AccessChoice>(() => initialChoice(facts))
  const [stage, setStage] = useState<AccessStage>('way')
  const [touched, setTouched] = useState(false)
  const updateSettings = useUpdateSettings()
  const updateOnboarding = useUpdateOnboarding()

  const stages = stagesFor(choice.mode)
  const index = stages.indexOf(stage)
  const problems = stageProblems(choice, stage, t)
  const set = (patch: Partial<AccessChoice>) =>
    setChoice((c) => ({ ...c, ...patch }))

  const save = useMutation({
    mutationFn: () =>
      saveReach(choice, {
        setPreviewDomain: (domain) =>
          updateSettings.mutateAsync({ preview_domain: domain }),
        recordReach: (reach) =>
          updateOnboarding.mutateAsync({
            default_reach: reach,
            done: ['reach'],
          }),
      }),
    onSuccess: () => onContinue(),
  })

  const later = useMutation({
    mutationFn: () =>
      updateOnboarding.mutateAsync({
        later: [{ step: 'reach', reason: getLaterReasons(locale).reach }],
      }),
    onSuccess: onContinue,
  })

  const next = () => {
    if (stage === 'way' && choice.mode === 'local_later') {
      later.mutate()
      return
    }
    setTouched(true)
    if (problems.length) return
    setTouched(false)
    const following = stages[index + 1]
    if (following) setStage(following)
  }

  const back = () => {
    setTouched(false)
    const previous = stages[index - 1]
    if (previous) setStage(previous)
  }

  const modes = reachModesFor(facts, t)
  const plan = stage === 'confirm' ? accessPlan(choice, facts, t) : null
  const field = domainField(choice, t)
  const domainHint = domainProblem(choice.domain, t)

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold">{t(STAGE_TITLE_KEY[stage])}</h2>

      {stage === 'way' && (
        <ChoiceList<ReachMode>
          label={t(STAGE_TITLE_KEY.way)}
          value={choice.mode}
          onChange={(mode) => set({ mode })}
          choices={modes.map((m) => ({
            id: m.mode,
            label: m.label,
            detail: m.detail,
            note: m.note,
            disabled: !m.available,
            badge:
              m.recommended && m.available ? (
                <Badge variant="secondary">{t('welcome.recommended')}</Badge>
              ) : undefined,
          }))}
        />
      )}

      {stage === 'naming' && (
        <ChoiceList
          label={t(STAGE_TITLE_KEY.naming)}
          columns={2}
          value={choice.naming}
          onChange={(naming) => set({ naming })}
          choices={namingsFor(t).map((n) => ({
            id: n.id,
            label: n.label,
            detail: n.detail,
            note: n.example,
          }))}
        />
      )}

      {stage === 'domain' && (
        <div className="space-y-3">
          <Field label={field.label} error={touched ? problems[0] : undefined}>
            {(props) => (
              <Input
                {...props}
                autoFocus
                value={choice.domain}
                placeholder={field.placeholder}
                onChange={(e) => set({ domain: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && next()}
              />
            )}
          </Field>
          {domainHint?.suggestion ? (
            <Button
              variant="link"
              className="h-auto p-0"
              onClick={() => set({ domain: domainHint.suggestion ?? '' })}
            >
              {t('welcome.useDomain', { domain: domainHint.suggestion })}
            </Button>
          ) : null}
        </div>
      )}

      {plan && (
        <div className="space-y-4">
          <dl
            className={
              plan.consoleUrl
                ? 'grid grid-cols-1 gap-3 sm:grid-cols-3'
                : 'grid grid-cols-1 gap-3 sm:grid-cols-2'
            }
          >
            <div className="rounded-lg border p-3">
              <dt className="text-xs text-muted-foreground">
                {t('welcome.planWhoTitle')}
              </dt>
              <dd className="mt-1 text-sm font-medium">{plan.who}</dd>
            </div>
            <div className="rounded-lg border p-3">
              <dt className="text-xs text-muted-foreground">
                {t('welcome.planFirstAppTitle')}
              </dt>
              <dd className="mt-1 text-sm font-medium [overflow-wrap:anywhere]">
                {plan.example}
              </dd>
            </div>
            {plan.consoleUrl && (
              <div className="rounded-lg border p-3">
                <dt className="text-xs text-muted-foreground">
                  {t('welcome.planConsoleUrlTitle')}
                </dt>
                <dd className="mt-1 text-sm font-medium [overflow-wrap:anywhere]">
                  {plan.consoleUrl}
                </dd>
              </div>
            )}
          </dl>
          {plan.records.length > 0 && (
            <div className="rounded-lg border">
              <div className="border-b px-3 py-2 text-xs text-muted-foreground">
                {t('welcome.planDnsHeading')}
              </div>
              {plan.records.map((r) => (
                <div
                  key={r.name}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 font-mono text-xs"
                >
                  <span>{r.type}</span>
                  <span className="[overflow-wrap:anywhere]">{r.name}</span>
                  <span className="text-muted-foreground">→</span>
                  <span className="[overflow-wrap:anywhere]">{r.value}</span>
                  <span className="ml-auto font-sans text-muted-foreground">
                    {r.by === 'you'
                      ? t('welcome.planYouAddIt')
                      : t('welcome.planTempsAddsIt')}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <PlanList title={t('welcome.planYouHeading')} items={plan.you} />
            <PlanList
              title={t('welcome.planTempsHeading')}
              items={plan.temps}
            />
          </div>
          {plan.caveats.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              {plan.caveats.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {touched && stage !== 'domain' && problems.length > 0 && (
        <Callout tone="warning">{problems[0]}</Callout>
      )}
      {(save.isError || later.isError) && (
        <Callout tone="error" title={t('welcome.notSavedTitle')}>
          {problemDetail(
            save.error ?? later.error,
            t('welcome.saveChoiceErrorFallback')
          )}
        </Callout>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {stage === 'confirm' ? (
          <Button
            busy={save.isPending}
            busyLabel={t('welcome.saving')}
            disabled={later.isPending}
            onClick={() => {
              if (problems.length > 0) {
                setTouched(true)
                return
              }
              save.mutate()
            }}
          >
            {choice.naming === 'wildcard'
              ? t('welcome.useDomain', {
                  domain: choice.domain.trim().toLowerCase(),
                })
              : t('common.save')}
          </Button>
        ) : stage === 'way' && choice.mode === 'local_later' ? (
          <Button
            busy={later.isPending}
            busyLabel={t('welcome.saving')}
            disabled={save.isPending}
            onClick={next}
          >
            {t('welcome.skipPublicDomainNow')}
          </Button>
        ) : (
          <Button disabled={later.isPending} onClick={next}>
            {t('common.continue')}
          </Button>
        )}
        {index > 0 && (
          <Button variant="outline" disabled={save.isPending} onClick={back}>
            {t('common.back')}
          </Button>
        )}
        {!(stage === 'way' && choice.mode === 'local_later') && (
          <Button
            variant="ghost"
            busy={later.isPending}
            busyLabel={t('welcome.saving')}
            disabled={save.isPending}
            onClick={() => later.mutate()}
          >
            {t('welcome.doThisLater')}
          </Button>
        )}
      </div>
    </div>
  )
}

function PlanList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-lg border p-3">
      <h3 className="text-xs text-muted-foreground">{title}</h3>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ol>
    </div>
  )
}
