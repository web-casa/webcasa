// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { deliveryError } from '@/components/domains/delivery-errors'
import {
  deliveryProfileQueryKey,
  fetchDeliveryProfile,
} from '@/components/domains/delivery-queries'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { formatLocalizedDate, useI18n } from '@/i18n'
import { Detail, type DetailFact } from '@temps-sdk/ds'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router'

export default function DeliveryProfileDetail() {
  const { locale, t } = useI18n()
  const { id } = useParams<{ id: string }>()
  const profileId = Number(id)
  const validId = Number.isSafeInteger(profileId) && profileId > 0
  const { setBreadcrumbs } = useBreadcrumbs()
  const profileQuery = useQuery({
    queryKey: deliveryProfileQueryKey(profileId),
    // A missing profile resolves to null so the page can say it does not
    // exist, rather than retrying the 404 and reporting a failure.
    queryFn: () => fetchDeliveryProfile(profileId),
    enabled: validId,
  })
  const profile = profileQuery.data ?? undefined

  usePageTitle(profile?.name ?? t('deliveryProfiles.detail.defaultTitle'))
  useEffect(() => {
    setBreadcrumbs([
      { label: t('deliveryProfiles.title'), href: '/delivery-profiles' },
      { label: profile?.name ?? t('deliveryProfiles.detail.defaultTitle') },
    ])
  }, [profile?.name, setBreadcrumbs, t])

  const back = (
    <Button variant="outline" asChild>
      <Link to="/delivery-profiles">
        <ArrowLeft className="mr-2 size-4" />
        {t('deliveryProfiles.detail.backToProfiles')}
      </Link>
    </Button>
  )

  if (validId && profileQuery.isPending) {
    return (
      <PageContainer>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-36 w-full" />
      </PageContainer>
    )
  }
  if (profileQuery.isError) {
    return (
      <PageContainer>
        <Alert variant="destructive">
          <AlertDescription>
            {deliveryError(profileQuery.error, t)}{' '}
            <Button variant="link" onClick={() => profileQuery.refetch()}>
              {t('common.retry')}
            </Button>
          </AlertDescription>
        </Alert>
        {back}
      </PageContainer>
    )
  }
  if (!profile) {
    return (
      <PageContainer>
        <PageHeader
          title={t('deliveryProfiles.detail.notFoundTitle')}
          description={
            validId
              ? t('deliveryProfiles.detail.notFoundById', { id: profileId })
              : t('deliveryProfiles.detail.invalidId', { id: id ?? '' })
          }
          actions={back}
        />
      </PageContainer>
    )
  }

  const providerDetailHidden = t('deliveryProfiles.detail.hiddenDetail')
  const delivery =
    profile.provider_kind === 'cloudflare'
      ? t('deliveryProfiles.kind.cloudflare')
      : profile.provider_kind === 'bunny'
        ? t('deliveryProfiles.kind.bunny')
        : t('deliveryProfiles.detail.directToTempsOrigin')
  const facts: DetailFact[] = [
    { label: t('deliveryProfiles.table.colDelivery'), value: delivery },
    {
      label: t('deliveryProfiles.detail.factCreated'),
      value: formatLocalizedDate(locale, profile.created_at, 'date'),
    },
    { label: t('deliveryProfiles.detail.factProfileId'), value: profile.id },
  ]

  return (
    <Detail
      title={profile.name}
      description={t('deliveryProfiles.detail.description')}
      actions={back}
      facts={facts}
      main={
        <Card>
          <CardHeader>
            <CardTitle>
              {t('deliveryProfiles.table.colConfiguration')}
            </CardTitle>
            <CardDescription>
              {t('deliveryProfiles.detail.configDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 text-sm">
            {profile.provider_kind === 'bunny' ? (
              <>
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="font-medium">
                      {t('deliveryProfiles.dialog.pullZoneIdLabel')}
                    </dt>
                    <dd className="mt-1 text-muted-foreground">
                      {profile.bunny_pull_zone_id ?? providerDetailHidden}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium">
                      {t('deliveryProfiles.detail.pullZoneHostname')}
                    </dt>
                    <dd className="mt-1 break-all text-muted-foreground">
                      {profile.bunny_hostname ?? providerDetailHidden}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium">
                      {t('deliveryProfiles.detail.apiKey')}
                    </dt>
                    <dd className="mt-1 text-muted-foreground">
                      {t('deliveryProfiles.detail.apiKeyStored')}
                    </dd>
                  </div>
                </dl>
                <p className="text-muted-foreground">
                  {t('deliveryProfiles.detail.bunnyVerifiedNote')}
                </p>
              </>
            ) : (
              <>
                <dl>
                  <dt className="font-medium">
                    {t('deliveryProfiles.detail.dnsConnection')}
                  </dt>
                  <dd className="mt-1 text-muted-foreground">
                    {t('deliveryProfiles.detail.dnsConnectionDesc')}
                  </dd>
                </dl>
                <p className="text-muted-foreground">
                  {profile.provider_kind === 'cloudflare'
                    ? t('deliveryProfiles.detail.cloudflareNote')
                    : t('deliveryProfiles.detail.directNote')}
                </p>
                {profile.provider_kind === 'cloudflare' && (
                  <Button variant="outline" asChild>
                    <Link to="/dns-providers">
                      {t('deliveryProfiles.action.manageDnsProviders')}
                    </Link>
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>
      }
    />
  )
}
