// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { ProjectResponse } from '@/api/client'
import { listDeliveriesOptions } from '@/api/client/@tanstack/react-query.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CopyButton } from '@/components/ui/copy-button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n } from '@/i18n'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, Clock, XCircle } from 'lucide-react'

interface DeliveryDetailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: ProjectResponse
  webhookId: number
  deliveryId: number
}

export function DeliveryDetailDialog({
  open,
  onOpenChange,
  project,
  webhookId,
  deliveryId,
}: DeliveryDetailDialogProps) {
  const { t, formatDate } = useI18n()
  const { data: deliveries, isLoading } = useQuery({
    ...listDeliveriesOptions({
      path: {
        project_id: project.id,
        webhook_id: webhookId,
      },
      query: {
        limit: 100,
      },
    }),
    enabled: open,
  })

  const delivery = deliveries?.find((d) => d.id === deliveryId)

  if (isLoading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl max-h-[90vh]">
          <DialogHeader>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-96 mt-2" />
          </DialogHeader>
          <div className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  if (!delivery) {
    return null
  }

  const duration = delivery.delivered_at
    ? Math.round(
        (new Date(delivery.delivered_at).getTime() -
          new Date(delivery.created_at).getTime()) /
          1000
      )
    : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            {t('projectWebhooks.delivery.title')}
            {delivery.success ? (
              <Badge
                variant="outline"
                className="gap-1 border-green-500/50 text-green-700 dark:text-green-600 bg-green-50 dark:bg-green-950"
              >
                <CheckCircle2 className="h-3 w-3" />
                {t('projectWebhooks.delivery.success')}
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="gap-1 border-red-500/50 text-red-700 dark:text-red-600 bg-red-50 dark:bg-red-950"
              >
                <XCircle className="h-3 w-3" />
                {t('projectWebhooks.delivery.failed')}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {t('projectWebhooks.delivery.description')}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[calc(90vh-120px)]">
          <div className="space-y-6 pr-4">
            {/* Overview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">
                  {t('projectWebhooks.delivery.eventType')}
                </div>
                <div className="font-mono text-sm">{delivery.event_type}</div>
              </div>
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">
                  {t('projectWebhooks.delivery.eventId')}
                </div>
                <div className="flex items-center gap-2">
                  <code className="text-xs bg-muted px-1.5 py-0.5 rounded flex-1">
                    {delivery.event_id}
                  </code>
                  <CopyButton
                    value={delivery.event_id}
                    className="h-6 w-6 p-0"
                  />
                </div>
              </div>
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">
                  {t('projectWebhooks.delivery.timestamp')}
                </div>
                <div className="flex items-center gap-1 text-sm">
                  <Clock className="h-3 w-3 text-muted-foreground" />
                  {formatDate(delivery.created_at, 'dateTime')}
                </div>
              </div>
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">
                  {t('projectWebhooks.delivery.duration')}
                </div>
                <div className="text-sm">
                  {duration !== null
                    ? t('projectWebhooks.delivery.durationSeconds', {
                        seconds: duration,
                      })
                    : t('projectWebhooks.delivery.na')}
                </div>
              </div>
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">
                  {t('projectWebhooks.delivery.statusCode')}
                </div>
                <div className="font-mono text-sm">
                  {delivery.status_code || t('projectWebhooks.delivery.na')}
                </div>
              </div>
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">
                  {t('projectWebhooks.delivery.attemptNumber')}
                </div>
                <div className="text-sm">{delivery.attempt_number}</div>
              </div>
            </div>

            <Separator />

            {/* Error Message */}
            {delivery.error_message && (
              <>
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium mb-2">
                    <AlertCircle className="h-4 w-4 text-red-600" />
                    {t('projectWebhooks.delivery.errorMessage')}
                  </div>
                  <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-lg p-3">
                    <code className="text-sm text-red-900 dark:text-red-300 whitespace-pre-wrap">
                      {delivery.error_message}
                    </code>
                  </div>
                </div>
                <Separator />
              </>
            )}

            {!delivery.error_message && (
              <div className="text-center py-8 text-muted-foreground text-sm">
                {t('projectWebhooks.delivery.noResponseData')}
              </div>
            )}

            {/* Metadata */}
            <Separator />
            <div>
              <div className="text-sm font-medium mb-2">
                {t('projectWebhooks.delivery.metadataTitle')}
              </div>
              <div className="text-xs text-muted-foreground space-y-1">
                <div>
                  {t('projectWebhooks.delivery.deliveryId')}{' '}
                  <code>{delivery.id}</code>
                </div>
                <div>
                  {t('projectWebhooks.delivery.webhookId')}{' '}
                  <code>{delivery.webhook_id}</code>
                </div>
                {delivery.delivered_at && (
                  <div>
                    {t('projectWebhooks.delivery.deliveredAt', {
                      date: formatDate(delivery.delivered_at, 'dateTime'),
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </ScrollArea>

        <div className="flex justify-end pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.close')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
