// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  getDataImportAvailabilityOptions,
  getServiceOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { ReadFailure } from '@/components/ui/read-failure'
import { Skeleton } from '@/components/ui/skeleton'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n, type Locale } from '@/i18n'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, DatabaseZap, Info } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { DataImportForm } from './service-data-import/DataImportForm'
import { DataImportRunsCard } from './service-data-import/DataImportRunsCard'
import {
  availabilityView,
  importRunPath,
} from './service-data-import/import-state'

/**
 * Import data from an external database into a database of a managed
 * service. Reached from the service's Actions menu. Rendered for every
 * service type: when the engine (or the service's state) does not allow an
 * import, the page says why instead of the feature disappearing.
 */
export function ServiceDataImport() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialTarget = searchParams.get('target') ?? undefined
  const serviceId = Number(id)
  const validServiceId = Number.isSafeInteger(serviceId) && serviceId > 0
  const { setBreadcrumbs } = useBreadcrumbs()
  const { locale, t } = useI18n()

  const serviceQuery = useQuery({
    ...getServiceOptions({ path: { id: serviceId } }),
    enabled: validServiceId,
  })
  const availabilityQuery = useQuery({
    ...getDataImportAvailabilityOptions({ path: { id: serviceId } }),
    enabled: validServiceId,
  })

  const service = serviceQuery.data?.service
  usePageTitle(
    service
      ? t('serviceDataImport.pageTitleWithService', { name: service.name })
      : t('serviceDataImport.pageTitle')
  )
  useEffect(() => {
    if (!validServiceId) return
    setBreadcrumbs([
      { label: t('nav.databases'), href: '/storage' },
      {
        label:
          service?.name ??
          t('serviceDataImport.fallbackDatabaseName', { id: serviceId }),
        href: `/storage/${serviceId}`,
      },
      { label: t('serviceDataImport.breadcrumb') },
    ])
  }, [setBreadcrumbs, service?.name, serviceId, validServiceId, t])

  const availability = availabilityQuery.data
  const view = availabilityView(availability, t)

  return (
    <PageContainer>
      <PageHeader
        title={t('serviceDataImport.title')}
        description={
          service ? (
            <>
              {t('serviceDataImport.descriptionWithServicePrefix')}{' '}
              <strong>{service.name}</strong> ({service.service_type})
              {t('serviceDataImport.descriptionWithServiceSuffix')}
            </>
          ) : (
            t('serviceDataImport.descriptionFallback')
          )
        }
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link
              to={`/storage/${serviceId}`}
              aria-label={t('serviceDataImport.backToServiceAria')}
            >
              <ArrowLeft className="h-4 w-4 sm:mr-2" />
              <span className="max-sm:sr-only">
                {t('serviceDataImport.backToService')}
              </span>
            </Link>
          </Button>
        }
      />

      {/* A failed refresh keeps the form (and what was typed in it) and the
          history on screen; only a page that never loaded shows the error
          alone. */}
      {availabilityQuery.isError && availability && (
        <ReadFailure
          resource={t('serviceDataImport.readFailure.availability')}
          error={availabilityQuery.error}
          cached
          onRetry={() => void availabilityQuery.refetch()}
          retrying={availabilityQuery.isFetching}
        />
      )}
      {availabilityQuery.isError && !availability ? (
        <ReadFailure
          resource={t('serviceDataImport.readFailure.availability')}
          error={availabilityQuery.error}
          onRetry={() => void availabilityQuery.refetch()}
          retrying={availabilityQuery.isFetching}
        />
      ) : view.kind === 'loading' ? (
        <Card className="shadow-none">
          <CardHeader>
            <Skeleton className="h-6 w-64" />
            <Skeleton className="h-4 w-full max-w-xl" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-16 w-full" />
          </CardContent>
        </Card>
      ) : view.kind === 'unsupported' ? (
        <EmptyState
          icon={DatabaseZap}
          title={t('serviceDataImport.unsupported.title')}
          size="compact"
          description={
            <>
              {formatSentenceReason(view.reason, locale)}
              {t('serviceDataImport.unsupported.descriptionPrefix')}{' '}
              <Link to="/storage" className="underline">
                {t('nav.databases')}
              </Link>{' '}
              {t('serviceDataImport.unsupported.descriptionSuffix')}
            </>
          }
        />
      ) : (
        <div className="space-y-6">
          {view.kind === 'unavailable' && (
            <Alert variant="warning">
              <Info className="h-4 w-4" />
              <AlertTitle>
                {t('serviceDataImport.unavailable.title')}
              </AlertTitle>
              <AlertDescription>
                {formatSentenceReason(view.reason, locale)}
                {t('serviceDataImport.sentencePunctuation')}{' '}
                <Link to={`/storage/${serviceId}`} className="underline">
                  {t('serviceDataImport.unavailable.openService')}
                </Link>
              </AlertDescription>
            </Alert>
          )}
          {availability?.spec && (
            <DataImportForm
              serviceId={serviceId}
              serviceType={availability.service_type}
              spec={availability.spec}
              available={view.kind === 'ready'}
              defaultTimeoutMinutes={availability.default_timeout_minutes}
              maxTimeoutMinutes={availability.max_timeout_minutes}
              onStarted={(run) => navigate(importRunPath(serviceId, run.id))}
              initialTarget={initialTarget}
            />
          )}
          <DataImportRunsCard
            serviceId={serviceId}
            objectNoun={availability?.spec?.object_noun ?? 'table'}
          />
        </div>
      )}
    </PageContainer>
  )
}

function formatSentenceReason(text: string, locale: Locale): string {
  const trimmed = text.replace(/[.。]$/, '')
  if (locale === 'zh-CN') return trimmed
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
}
