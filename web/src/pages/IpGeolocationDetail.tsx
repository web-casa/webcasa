// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect } from 'react'
import { useParams } from 'react-router'
import { useGoBack } from '@/hooks/useGoBack'
import { Button, PageState } from '@temps-sdk/ds'
import { ArrowLeft, Globe } from 'lucide-react'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'

export default function IpGeolocationDetail() {
  const { t } = useI18n()
  const { ip } = useParams<{ ip: string }>()
  const goBack = useGoBack('/proxy-logs')
  const { setBreadcrumbs } = useBreadcrumbs()

  usePageTitle(
    ip ? t('ipGeoDetail.pageTitleWithIp', { ip }) : t('ipGeoDetail.pageTitle')
  )

  useEffect(() => {
    setBreadcrumbs([{ label: t('ipGeoDetail.breadcrumb') }])
  }, [setBreadcrumbs, t])

  const backAction = (
    <Button onClick={() => goBack()} variant="ghost" size="sm">
      <ArrowLeft className="mr-2 h-4 w-4" />
      {t('common.back')}
    </Button>
  )

  return (
    <PageState
      variant="empty"
      icon={Globe}
      title={t('ipGeoDetail.unavailableTitle')}
      description={
        ip
          ? t('ipGeoDetail.unavailableDescriptionWithIp', { ip })
          : t('ipGeoDetail.unavailableDescription')
      }
      action={backAction}
    />
  )
}
