// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { startContainer, stopContainer, restartContainer } from '@/api/client'
import {
  listContainersOptions,
  getContainerDetailOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  trackLocalOperation,
  VIEW_IN_OPERATIONS_ACTION,
} from '@/components/operations/operations-tray-store'
import { getErrorMessage } from '@/utils/errorHandling'
import { translate, useI18n, type TranslateFn } from '@/i18n'

type ContainerAction = 'start' | 'stop' | 'restart'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/**
 * The toast for a failed container action. The API answers with a Problem
 * whose `detail` says why (a microVM cannot be started by hand, for one), so
 * read that rather than an `Error`'s `message`, which a Problem does not have.
 */
// eslint-disable-next-line react-refresh/only-export-components -- pure helper co-located for ContainerActionDialog.test.ts
export function containerActionErrorMessage(
  action: ContainerAction,
  error: unknown,
  t: TranslateFn = defaultT
): string {
  const detail = getErrorMessage(error, t('containerAction.error.unknown'))
  switch (action) {
    case 'start':
      return t('containerAction.error.start', { detail })
    case 'stop':
      return t('containerAction.error.stop', { detail })
    case 'restart':
      return t('containerAction.error.restart', { detail })
  }
}

interface ContainerActionDialogProps {
  projectId: string
  environmentId: string
  action: 'start' | 'stop' | 'restart' | null
  containerId: string | null
  onClose: () => void
  onSuccess?: () => void
}

export function ContainerActionDialog({
  projectId,
  environmentId,
  action,
  containerId,
  onClose,
  onSuccess,
}: ContainerActionDialogProps) {
  const { t } = useI18n()
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: async ({
      containerId,
      action,
    }: {
      containerId: string
      action: 'start' | 'stop' | 'restart'
    }) => {
      const baseParams = {
        path: {
          project_id: parseInt(projectId),
          environment_id: parseInt(environmentId),
          container_id: containerId,
        },
      }

      if (action === 'start') {
        const { data } = await startContainer({
          ...baseParams,
          throwOnError: true,
        })
        return data
      } else if (action === 'stop') {
        const { data } = await stopContainer({
          ...baseParams,
          throwOnError: true,
        })
        return data
      } else if (action === 'restart') {
        const { data } = await restartContainer({
          ...baseParams,
          throwOnError: true,
        })
        return data
      }
      throw new Error(`Invalid action: ${action}`)
    },
    // A restart has no persisted record, so it is shown in the operations
    // tray as a client-only entry while the request is in flight and removed
    // when it settles. It does not survive a refresh.
    onMutate: ({ action, containerId }) => {
      if (action !== 'restart') return undefined
      return {
        untrack: trackLocalOperation({
          title: t('containerAction.restartingTitle'),
          context: containerId.slice(0, 12),
        }),
        toastId: toast.loading(t('containerAction.restartingToast'), {
          action: VIEW_IN_OPERATIONS_ACTION,
        }),
      }
    },
    onSettled: (_data, _error, _variables, context) => {
      context?.untrack()
    },
    onSuccess: (_, { action, containerId }, context) => {
      // Invalidate the containers list
      queryClient.invalidateQueries({
        queryKey: listContainersOptions({
          path: {
            project_id: parseInt(projectId),
            environment_id: parseInt(environmentId),
          },
        }).queryKey,
      })

      // Invalidate the specific container detail
      queryClient.invalidateQueries({
        queryKey: getContainerDetailOptions({
          path: {
            project_id: parseInt(projectId),
            environment_id: parseInt(environmentId),
            container_id: containerId,
          },
        }).queryKey,
      })

      const successMessage =
        action === 'start'
          ? t('containerAction.success.start')
          : action === 'stop'
            ? t('containerAction.success.stop')
            : t('containerAction.success.restart')
      toast.success(successMessage, {
        id: context?.toastId,
      })
      onSuccess?.()
    },
    onError: (error, { action }, context) => {
      if (context) toast.dismiss(context.toastId)
      toast.error(containerActionErrorMessage(action, error, t))
    },
  })

  const actionTitles = {
    start: t('containerAction.title.start'),
    stop: t('containerAction.title.stop'),
    restart: t('containerAction.title.restart'),
  }

  const actionDescriptions = {
    start: t('containerAction.description.start'),
    stop: t('containerAction.description.stop'),
    restart: t('containerAction.description.restart'),
  }

  const handleConfirm = () => {
    if (!action || !containerId) return
    // `onError` reports a failure; only a success closes the dialog here.
    mutation.mutate({ containerId, action }, { onSuccess: onClose })
  }

  return (
    <AlertDialog open={!!action} onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {action ? actionTitles[action] : ''}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {action ? actionDescriptions[action] : ''}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex justify-end gap-3">
          <AlertDialogCancel disabled={mutation.isPending}>
            {t('common.cancel')}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              // An action button closes the dialog on click; keep it open so
              // a refusal is read against the action that caused it.
              event.preventDefault()
              handleConfirm()
            }}
            disabled={mutation.isPending}
            className={
              action === 'stop' || action === 'restart'
                ? 'bg-destructive hover:bg-destructive/90'
                : ''
            }
          >
            {mutation.isPending
              ? t('containerAction.processing')
              : t('containerAction.confirm')}
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
