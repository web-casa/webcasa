// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import { OnboardingChoices } from '@/components/onboarding/OnboardingChoices'
import type { SampleDeployNavigationState } from '@/components/first-deploy/SampleDeployCard'
import { SampleDeployTracker } from '@/components/first-deploy/SampleDeployTracker'
import { WorkerNodeRequiredBanner } from '@/components/nodes/WorkerNodeRequiredBanner'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'
import { FIRST_DEPLOY_PATH } from '@/lib/first-deploy'

/** Feature entry points, preserving existing sample-deployment tracking links. */
export function GetStarted() {
  const { t } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const projectSlug = searchParams.get('project')?.trim() || null
  const startError = (location.state as SampleDeployNavigationState | null)
    ?.startError

  useEffect(() => {
    setBreadcrumbs(
      projectSlug
        ? [
            {
              label: t('getStarted.breadcrumbFirstApp'),
              href: FIRST_DEPLOY_PATH,
            },
            { label: projectSlug },
          ]
        : [{ label: t('getStarted.breadcrumb') }]
    )
  }, [projectSlug, setBreadcrumbs, t])

  usePageTitle(
    projectSlug
      ? t('getStarted.breadcrumbFirstApp')
      : t('getStarted.breadcrumb')
  )

  return (
    <PageContainer innerClassName="space-y-6">
      <PageHeader
        title={
          projectSlug
            ? t('getStarted.breadcrumbFirstApp')
            : t('getStarted.titleFirst')
        }
        description={
          projectSlug ? t('getStarted.trackingDescription') : undefined
        }
      />

      {projectSlug ? (
        <>
          <WorkerNodeRequiredBanner context="apps" />
          <SampleDeployTracker
            projectSlug={projectSlug}
            startError={startError}
          />
          <p className="text-sm text-muted-foreground">
            {t('getStarted.wantSomethingElse')}
            <Link
              className="underline underline-offset-4"
              to={FIRST_DEPLOY_PATH}
            >
              {t('getStarted.exploreOtherFeatures')}
            </Link>
            .
          </p>
        </>
      ) : (
        <OnboardingChoices showHeading={false} />
      )}
    </PageContainer>
  )
}
