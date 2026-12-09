// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Button } from '@temps-sdk/ds'
import { Badge, Card, CardContent, CardHeader } from '@temps-sdk/ui'
import { useI18n, type TranslationKey } from '@/i18n'
import { Activity, ArrowRight, Box, Clock, Mail, Rocket } from 'lucide-react'
import { Link } from 'react-router'

const choices: ReadonlyArray<{
  titleKey: TranslationKey
  icon: typeof Rocket
  estimateKey: TranslationKey
  descriptionKey: TranslationKey
  prerequisiteKey: TranslationKey
  actionKey: TranslationKey
  href: string
}> = [
  {
    titleKey: 'getStarted.choiceDeployTitle',
    icon: Rocket,
    estimateKey: 'getStarted.choiceDeployEstimate',
    descriptionKey: 'getStarted.choiceDeployDesc',
    prerequisiteKey: 'getStarted.choiceDeployPrereq',
    actionKey: 'getStarted.choiceDeployAction',
    href: '/projects/new?source=templates',
  },
  {
    titleKey: 'getStarted.choiceEmailTitle',
    icon: Mail,
    estimateKey: 'getStarted.choiceEmailEstimate',
    descriptionKey: 'getStarted.choiceEmailDesc',
    prerequisiteKey: 'getStarted.choiceEmailPrereq',
    actionKey: 'getStarted.choiceEmailAction',
    href: '/email',
  },
  {
    titleKey: 'getStarted.choiceSandboxTitle',
    icon: Box,
    estimateKey: 'getStarted.choiceSandboxEstimate',
    descriptionKey: 'getStarted.choiceSandboxDesc',
    prerequisiteKey: 'getStarted.choiceSandboxPrereq',
    actionKey: 'getStarted.choiceSandboxAction',
    href: '/sandboxes?new=sandbox',
  },
  {
    titleKey: 'getStarted.choiceMonitorTitle',
    icon: Activity,
    estimateKey: 'getStarted.choiceMonitorEstimate',
    descriptionKey: 'getStarted.choiceMonitorDesc',
    prerequisiteKey: 'getStarted.choiceMonitorPrereq',
    actionKey: 'getStarted.choiceMonitorAction',
    href: '/projects/new?source=monitor',
  },
]

/** Navigation only: each feature's existing flow owns setup and progress. */
export function OnboardingChoices({
  showHeading = true,
}: {
  showHeading?: boolean
}) {
  const { t } = useI18n()
  const ChoiceHeading = showHeading ? 'h3' : 'h2'
  return (
    <section
      aria-label={t('getStarted.sectionAria')}
      className="min-w-0 space-y-4"
    >
      {showHeading && (
        <h2 className="text-lg font-semibold tracking-tight">
          {t('getStarted.titleFirst')}
        </h2>
      )}
      <nav
        aria-label={t('getStarted.navAria')}
        className="grid gap-4 md:grid-cols-2"
      >
        {choices.map((choice) => (
          <Card key={choice.href} className="flex min-w-0 flex-col">
            <CardHeader className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <choice.icon className="size-5 shrink-0" aria-hidden />
                <ChoiceHeading className="text-base font-semibold">
                  {t(choice.titleKey)}
                </ChoiceHeading>
                <Badge variant="outline" className="gap-1.5 sm:ml-auto">
                  <Clock className="size-3" aria-hidden />
                  <span>
                    <span className="sr-only">
                      {t('getStarted.effortSrPrefix')}
                    </span>
                    {t(choice.estimateKey)}
                  </span>
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {t(choice.descriptionKey)}
              </p>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col items-start gap-4">
              <p className="text-sm text-muted-foreground">
                {t(choice.prerequisiteKey)}
              </p>
              <Button asChild className="mt-auto min-h-11">
                <Link to={choice.href}>
                  {t(choice.actionKey)}{' '}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </nav>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {t('getStarted.effortDisclaimer')}
      </p>
      <div className="flex flex-wrap items-center gap-4 border-t pt-4 text-sm">
        <Link to="/resources" className="underline underline-offset-4">
          {t('getStarted.justExploring')}
        </Link>
        <Link
          to="/projects/new"
          className="text-muted-foreground underline underline-offset-4"
        >
          {t('getStarted.otherWays')}
        </Link>
      </div>
    </section>
  )
}
