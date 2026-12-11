// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2, Server } from 'lucide-react'
import type { ProjectResponse } from '@/api/client'
import { setProjectHosting } from '@/api/client/sdk.gen'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/utils/errorHandling'

/**
 * Only rendered for legacy external services so operators can switch them to
 * Web.Casa hosted deployments (observability-only external mode is retired).
 */
export function HostingCard({
  project,
  refetch,
}: {
  project: ProjectResponse
  refetch: () => void
}) {
  const { t } = useI18n()
  const [saving, setSaving] = useState(false)

  if (project.hosting !== 'external') {
    return null
  }

  const switchToHosted = async () => {
    setSaving(true)
    try {
      await setProjectHosting({
        path: { id: project.id },
        body: { hosting: 'hosted' },
        throwOnError: true,
      })
      toast.success(
        t('projectDeploy.hosting.toastHosted', { name: project.name })
      )
      refetch()
    } catch (err) {
      toast.error(getErrorMessage(err, t('projectDeploy.hosting.toastError')))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="scroll-mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Server className="h-4 w-4 text-muted-foreground" />
          {t('projectDeploy.hosting.title')}
        </CardTitle>
        <CardDescription>
          {t('projectDeploy.hosting.hostedHint')}
        </CardDescription>
      </CardHeader>
      <CardFooter>
        <Button
          size="sm"
          onClick={() => void switchToHosted()}
          disabled={saving}
        >
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t('projectDeploy.hosting.hostedLabel')}
        </Button>
      </CardFooter>
    </Card>
  )
}
