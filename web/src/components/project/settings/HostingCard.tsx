// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Globe, Loader2, Server } from 'lucide-react'
import type { Hosting, ProjectResponse } from '@/api/client'
import { setProjectHosting } from '@/api/client/sdk.gen'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ChoiceList, type Choice } from '@/components/ui/choice-list'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/utils/errorHandling'

/** Whether Temps runs this service's app or only observes it. */
export function HostingCard({
  project,
  refetch,
}: {
  project: ProjectResponse
  refetch: () => void
}) {
  const { t } = useI18n()
  const options = useMemo<Choice<Hosting>[]>(
    () => [
      {
        value: 'hosted',
        label: t('projectDeploy.hosting.hostedLabel'),
        description: t('projectDeploy.hosting.hostedDescription'),
        icon: Server,
      },
      {
        value: 'external',
        label: t('projectDeploy.hosting.externalLabel'),
        description: t('projectDeploy.hosting.externalDescription'),
        icon: Globe,
      },
    ],
    [t]
  )
  const current = project.hosting
  const [selected, setSelected] = useState<Hosting>(current)
  const [saving, setSaving] = useState(false)
  // Follow changes made elsewhere (the analytics page's "Mark as External",
  // another tab, a refetch after saving). Adjusted while rendering, so the
  // card never paints the stale choice.
  const [syncedCurrent, setSyncedCurrent] = useState(current)
  if (syncedCurrent !== current) {
    setSyncedCurrent(current)
    setSelected(current)
  }

  const save = async () => {
    setSaving(true)
    try {
      await setProjectHosting({
        path: { id: project.id },
        body: { hosting: selected },
        throwOnError: true,
      })
      toast.success(
        selected === 'external'
          ? t('projectDeploy.hosting.toastExternal', { name: project.name })
          : t('projectDeploy.hosting.toastHosted', { name: project.name })
      )
      refetch()
    } catch (err) {
      toast.error(getErrorMessage(err, t('projectDeploy.hosting.toastError')))
    } finally {
      setSaving(false)
    }
  }

  const changed = selected !== current
  return (
    <Card id="setting-where-it-runs" className="scroll-mt-4">
      <CardHeader>
        <CardTitle>{t('projectDeploy.hosting.title')}</CardTitle>
        <CardDescription>
          {t('projectDeploy.hosting.description')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChoiceList
          label={t('projectDeploy.hosting.title')}
          value={selected}
          onValueChange={setSelected}
          choices={options}
          disabled={saving}
        />
      </CardContent>
      <CardFooter>
        <p>
          {changed && selected === 'external' ? (
            <>
              {t('projectDeploy.hosting.externalHintBefore')}{' '}
              <Link
                className="underline"
                to={`/projects/${project.slug}/analytics`}
              >
                {t('projectDeploy.hosting.analyticsLink')}
              </Link>
              {t('projectDeploy.hosting.externalHintAfter')}
            </>
          ) : changed ? (
            t('projectDeploy.hosting.hostedHint')
          ) : null}
        </p>
        <Button
          size="sm"
          onClick={() => void save()}
          disabled={!changed || saving}
        >
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t('common.save')}
        </Button>
      </CardFooter>
    </Card>
  )
}
