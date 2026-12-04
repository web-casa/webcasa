// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect } from 'react'
import { useParams } from 'react-router'
import { useGoBack } from '@/hooks/useGoBack'
import { Button, PageState } from '@temps-sdk/ds'
import { ArrowLeft, Globe } from 'lucide-react'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'

export default function IpGeolocationDetail() {
  const { ip } = useParams<{ ip: string }>()
  const goBack = useGoBack('/proxy-logs')
  const { setBreadcrumbs } = useBreadcrumbs()

  usePageTitle(`IP Geolocation - ${ip}`)

  useEffect(() => {
    setBreadcrumbs([{ label: 'IP geolocation' }])
  }, [setBreadcrumbs])

  const backAction = (
    <Button onClick={() => goBack()} variant="ghost" size="sm">
      <ArrowLeft className="mr-2 h-4 w-4" />
      Back
    </Button>
  )

  return (
    <PageState
      variant="empty"
      icon={Globe}
      title="IP geolocation unavailable"
      description={`Geolocation lookup is not enabled in this build${ip ? ` (${ip})` : ''}.`}
      action={backAction}
    />
  )
}
