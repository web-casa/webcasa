// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { addProjectToGroupMutation } from '@/api/client/@tanstack/react-query.gen'
import type { ProjectGroupResponse } from '@/api/client'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/utils/errorHandling'
import { ServicePicker, type PickedService } from './ServicePicker'
import { newServiceInGroupHref } from './useJoinGroupAfterCreate'
import { useOpenSession } from './useOpenSession'
import { useInvalidateGroups } from './useProjectGroups'

interface AddServicesDialogProps {
  group: ProjectGroupResponse
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Adds existing services to a project, or points at creating a new one. */
export function AddServicesDialog({
  group,
  open,
  onOpenChange,
}: AddServicesDialogProps) {
  // Each opening remounts the form, so it never shows a previous selection.
  const session = useOpenSession(open)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <AddServicesForm
          key={session}
          group={group}
          open={open}
          onOpenChange={onOpenChange}
        />
      </DialogContent>
    </Dialog>
  )
}

function AddServicesForm({
  group,
  open,
  onOpenChange,
}: AddServicesDialogProps) {
  const { t, tPlural } = useI18n()
  const invalidate = useInvalidateGroups()
  const [selected, setSelected] = useState<PickedService[]>([])
  const [error, setError] = useState<string | null>(null)
  const add = useMutation({ ...addProjectToGroupMutation() })

  const members = useMemo(
    () => new Set(group.projects.map((p) => p.id)),
    [group.projects]
  )

  const submit = async () => {
    setError(null)
    const failures: string[] = []
    // Sequential so a failure names exactly which service it was.
    for (const service of selected) {
      try {
        await add.mutateAsync({
          path: { group_id: group.id, project_id: service.id },
          // What the picker told the user: a service of another project
          // moves here.
          query: service.moves ? { move: true } : undefined,
        })
      } catch (err) {
        failures.push(
          `${service.name}: ${getErrorMessage(
            err,
            t('projectGroups.addServices.itemErrorFallback'),
            t
          )}`
        )
      }
    }
    await invalidate()
    const added = selected.length - failures.length
    if (added > 0) {
      toast.success(
        tPlural(
          added,
          'projectGroups.addServices.toastAdded.one',
          'projectGroups.addServices.toastAdded.other',
          { group: group.name }
        )
      )
    }
    if (failures.length > 0) {
      setError(failures.join('\n'))
      setSelected([])
      return
    }
    onOpenChange(false)
  }

  const submitLabel =
    selected.length === 0
      ? t('projectGroups.card.addServices')
      : tPlural(
          selected.length,
          'projectGroups.addServices.submitCount.one',
          'projectGroups.addServices.submitCount.other'
        )

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {t('projectGroups.addServices.title', { group: group.name })}
        </DialogTitle>
        <DialogDescription>
          {t('projectGroups.addServices.description')}
        </DialogDescription>
      </DialogHeader>

      <ServicePicker
        enabled={open}
        excludeIds={members}
        selected={selected}
        onChange={setSelected}
        emptyMessage={
          group.projects.length > 0
            ? t('projectGroups.addServices.emptyAllAdded')
            : t('projectGroups.addServices.emptyNoneYet')
        }
      />
      <p className="text-sm text-muted-foreground">
        {t('projectGroups.addServices.createPromptBefore')}
        <Link
          to={newServiceInGroupHref(group.id)}
          className="font-medium text-foreground underline"
        >
          {t('projectGroups.addServices.createLink')}
        </Link>
        {t('projectGroups.addServices.createPromptAfter', {
          group: group.name,
        })}
      </p>

      {error && (
        <p
          role="alert"
          className="whitespace-pre-line text-sm font-medium text-destructive"
        >
          {error}
        </p>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          {t('common.cancel')}
        </Button>
        <Button
          onClick={() => void submit()}
          disabled={selected.length === 0 || add.isPending}
        >
          {add.isPending ? t('groupRoutes.form.adding') : submitLabel}
        </Button>
      </DialogFooter>
    </>
  )
}
