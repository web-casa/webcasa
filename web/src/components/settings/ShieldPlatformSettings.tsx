// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  getShieldSettingsOptions,
  listShieldProposalsOptions,
  getShieldSettingsQueryKey,
  updateShieldSettingsMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { ShieldEntriesPanel } from '@/components/shield/ShieldEntriesPanel'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { ReadFailure } from '@/components/ui/read-failure'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { useI18n } from '@/i18n'

/**
 * The platform's part of Shield (ADR 066): whether what one service's
 * visitors did counts for every service (D9), and the entries that apply to
 * every service. Each service picks its own mode in its Security settings.
 */
export function ShieldPlatformSettings() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const settings = useQuery({ ...getShieldSettingsOptions() })
  const update = useMutation({
    ...updateShieldSettingsMutation(),
    meta: { errorTitle: t('settingsShield.platform.updateErrorTitle') },
    onSuccess: (saved) => {
      queryClient.setQueryData(getShieldSettingsQueryKey(), saved)
      toast.success(
        saved.share_observations
          ? t('settingsShield.platform.toastEnabled')
          : t('settingsShield.platform.toastDisabled')
      )
    },
  })
  // Default on, as the server's default is.
  const sharing = settings.data?.share_observations ?? true

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        {t('settingsShield.platform.intro')}
      </p>

      <div className="space-y-2">
        {settings.error ? (
          <ReadFailure
            resource={t('settingsShield.platform.resource')}
            error={settings.error}
            cached={settings.data !== undefined}
            onRetry={() => settings.refetch()}
            retrying={settings.isFetching}
            embedded
          />
        ) : settings.data === undefined ? (
          <Skeleton
            role="status"
            aria-label={t('settingsShield.platform.loadingAria')}
            className="h-12 w-full"
          />
        ) : (
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-0.5">
              <Label htmlFor="shield-share-observations">
                {t('settingsShield.platform.learnLabel')}
              </Label>
              <p className="text-sm text-muted-foreground">
                {t('settingsShield.platform.learnHelp')}
              </p>
            </div>
            <Switch
              id="shield-share-observations"
              checked={sharing}
              disabled={update.isPending}
              onCheckedChange={(checked) =>
                update.mutate({ body: { share_observations: checked } })
              }
            />
          </div>
        )}
      </div>

      <Separator />

      <div className="space-y-3">
        <h3 className="text-sm font-medium">
          {t('settingsShield.platform.proposalsHeading')}
        </h3>
        <ShieldProposalsSummary />
      </div>

      <Separator />

      <div className="space-y-3">
        <h3 className="text-sm font-medium">
          {t('settingsShield.platform.entriesHeading')}
        </h3>
        <ShieldEntriesPanel scope={{ kind: 'platform' }} />
      </div>
    </div>
  )
}

/**
 * How many proposals wait for review, with the way to the page that
 * decides them. Only the count is read here.
 */
function ShieldProposalsSummary() {
  const { t, tPlural, formatNumber } = useI18n()
  const pending = useQuery({
    ...listShieldProposalsOptions({
      query: { status: 'pending', page: 1, page_size: 1 },
    }),
  })
  const count = pending.data?.total
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="max-w-3xl text-sm text-muted-foreground">
        {count === undefined
          ? t('settingsShield.platform.summaryUnknown')
          : count === 0
            ? t('settingsShield.platform.summaryEmpty')
            : tPlural(
                count,
                'settingsShield.platform.summaryPendingOne',
                'settingsShield.platform.summaryPendingOther',
                { count: formatNumber(count) }
              )}
      </p>
      <Button asChild size="sm" variant={count ? 'default' : 'outline'}>
        <Link to="/settings/shield-proposals">
          {t('settingsShield.platform.reviewProposals')}
        </Link>
      </Button>
    </div>
  )
}
