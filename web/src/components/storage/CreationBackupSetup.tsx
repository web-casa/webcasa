// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { S3SourceResponse } from '@/api/client/types.gen'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n } from '@/i18n'
import { Link } from 'react-router'

export function CreationBackupSetup({
  query,
  destination,
  onDestinationChange,
}: {
  query: {
    isPending: boolean
    isError: boolean
    data?: Pick<S3SourceResponse, 'id' | 'name'>[]
    refetch: () => unknown
  }
  destination: string
  onDestinationChange: (value: string) => void
}) {
  const { t } = useI18n()

  return (
    <div className="space-y-3">
      <Label htmlFor="backup-destination">
        {t('serviceCreate.backupSetup.label')}
      </Label>
      {query.isError && (
        <Alert>
          <AlertTitle>
            {t('serviceCreate.backupSetup.unavailableTitle')}
          </AlertTitle>
          <AlertDescription>
            {t('serviceCreate.backupSetup.unavailablePrefix')}{' '}
            <Button
              type="button"
              variant="link"
              onClick={() => void query.refetch()}
            >
              {t('serviceCreate.backupSetup.unavailableRetry')}
            </Button>
            {t('serviceCreate.backupSetup.unavailableSuffix')}
          </AlertDescription>
        </Alert>
      )}
      {query.isPending && !query.data ? (
        <Skeleton className="h-10 w-full" />
      ) : !query.data ? null : !query.data.length ? (
        <Alert>
          <AlertTitle>{t('serviceCreate.backupSetup.emptyTitle')}</AlertTitle>
          <AlertDescription>
            {t('serviceCreate.backupSetup.emptyPrefix')}{' '}
            <Link
              to="/backups/s3-sources/new"
              className="underline"
              target="_blank"
              rel="noreferrer"
            >
              {t('serviceCreate.backupSetup.createDestination')}
            </Link>{' '}
            <Button
              type="button"
              variant="link"
              onClick={() => void query.refetch()}
            >
              {t('serviceCreate.backupSetup.refreshDestinations')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {t('serviceCreate.backupSetup.description')}
          </p>
          <Select value={destination} onValueChange={onDestinationChange}>
            <SelectTrigger id="backup-destination">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="later">
                {t('serviceCreate.backupSetup.later')}
              </SelectItem>
              {query.data.map((source) => (
                <SelectItem key={source.id} value={String(source.id)}>
                  {source.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      )}
      {destination !== 'later' && (
        <Button
          type="button"
          variant="outline"
          onClick={() => onDestinationChange('later')}
        >
          {t('serviceCreate.backupSetup.later')}
        </Button>
      )}
    </div>
  )
}
