// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { ReadFailure } from '@/components/ui/read-failure'
import { isForbiddenRead } from '@/lib/read-failure'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  getAdminGateOptions,
  patchAdminGateMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Globe, Loader2, Lock, Save } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useI18n } from '@/i18n'
import { adminGateIsOpen, suggestedConsoleHost } from './admin-gate'

/** The hostname the admin is using right now, when rendered in a browser. */
function currentHostname(): string {
  return typeof window === 'undefined' ? '' : window.location.hostname
}

/**
 * Admin Gate management card.
 *
 * The admin gate is a defense-in-depth IP/host allowlist enforced *in front
 * of* the admin listener. This card lets a SettingsWrite user manage the
 * lists at runtime — but only when env vars haven't pinned the config.
 * When `WEBCASA_ADMIN_ALLOWED_IPS` (or its siblings) is set, the backend
 * returns `editable: false` and the UI renders read-only with a banner
 * explaining why.
 */
export function AdminGateCard() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const { data, isLoading, error, refetch } = useQuery(getAdminGateOptions())

  const [allowedIpsText, setAllowedIpsText] = useState('')
  const [allowedHostsText, setAllowedHostsText] = useState('')
  const [trustForwardedFor, setTrustForwardedFor] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [loadedData, setLoadedData] = useState(data)

  if (data !== loadedData) {
    setLoadedData(data)
    setAllowedIpsText((data?.allowed_ips ?? []).join('\n'))
    setAllowedHostsText((data?.allowed_hosts ?? []).join('\n'))
    setTrustForwardedFor(Boolean(data?.trust_forwarded_for))
    setDirty(false)
  }

  const updateMutation = useMutation({
    ...patchAdminGateMutation(),
    onSuccess: (next) => {
      queryClient.setQueryData(getAdminGateOptions().queryKey, next)
      setDirty(false)
      toast.success(t('adminGate.toastUpdated'))
    },
    onError: (err) => {
      const maybeDetail =
        err && typeof err === 'object' && 'detail' in err
          ? (err as { detail?: unknown }).detail
          : undefined
      toast.error(
        typeof maybeDetail === 'string'
          ? maybeDetail
          : t('adminGate.toastUpdateFailed')
      )
    },
  })

  if (isLoading) {
    return (
      <Card>
        <CardContent className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-8 w-1/2" />
        </CardContent>
      </Card>
    )
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent>
          <ReadFailure
            resource={t('adminGate.resource')}
            error={error}
            onRetry={isForbiddenRead(error) ? undefined : () => void refetch()}
          />
        </CardContent>
      </Card>
    )
  }

  const editable = data.editable === true
  const envOverride = data.source === 'env'
  const open = adminGateIsOpen(data)
  const suggestedHost = suggestedConsoleHost(currentHostname())

  const restrictToHost = (host: string) => {
    updateMutation.mutate({
      body: {
        allowed_ips: data.allowed_ips ?? [],
        allowed_hosts: [host],
        trust_forwarded_for: Boolean(data.trust_forwarded_for),
      },
    })
  }

  const onSubmit = () => {
    const allowed_ips = allowedIpsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
    const allowed_hosts = allowedHostsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
    updateMutation.mutate({
      body: {
        allowed_ips,
        allowed_hosts,
        trust_forwarded_for: trustForwardedFor,
      },
    })
  }

  return (
    <Card>
      <CardContent className="space-y-4">
        {envOverride && (
          <Alert>
            <Lock className="h-4 w-4" />
            <AlertTitle>{t('adminGate.envTitle')}</AlertTitle>
            <AlertDescription>
              <code>WEBCASA_ADMIN_ALLOWED_IPS</code> /{' '}
              <code>WEBCASA_ADMIN_ALLOWED_HOSTS</code> /{' '}
              <code>WEBCASA_ADMIN_TRUST_FORWARDED_FOR</code>
              {t('adminGate.envDescSuffix')}
            </AlertDescription>
          </Alert>
        )}

        {open && editable && (
          <Alert>
            <Globe className="h-4 w-4" />
            <AlertTitle>{t('adminGate.openTitle')}</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>
                {t('adminGate.openLead')}
                {suggestedHost ? (
                  <>
                    {t('adminGate.openRestrictPrefix')}
                    <code>{suggestedHost}</code>
                    {t('adminGate.openRestrictSuffix')}
                  </>
                ) : (
                  <>{t('adminGate.openNoHostHint')}</>
                )}
              </p>
              {suggestedHost && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  // The shortcut saves the stored rules plus this hostname;
                  // with unsaved edits below it would silently discard them.
                  disabled={updateMutation.isPending || dirty}
                  onClick={() => restrictToHost(suggestedHost)}
                >
                  {updateMutation.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {t('adminGate.onlyAnswerOn', { host: suggestedHost })}
                </Button>
              )}
              {suggestedHost && dirty && (
                <p className="text-xs text-muted-foreground">
                  {t('adminGate.saveFirstHint')}
                </p>
              )}
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <Label htmlFor="admin-gate-ips">
            {t('adminGate.allowedIpsLabel')}
          </Label>
          <Textarea
            id="admin-gate-ips"
            placeholder={'10.0.0.0/8\n203.0.113.5\n2001:db8::/32'}
            rows={4}
            value={allowedIpsText}
            disabled={!editable}
            onChange={(e) => {
              setAllowedIpsText(e.target.value)
              setDirty(true)
            }}
          />
          <p className="text-xs text-muted-foreground">
            {t('adminGate.allowedIpsHelp')}
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="admin-gate-hosts">
            {t('adminGate.allowedHostsLabel')}
          </Label>
          <Textarea
            id="admin-gate-hosts"
            placeholder={'admin.example.com\nconsole.internal'}
            rows={3}
            value={allowedHostsText}
            disabled={!editable}
            onChange={(e) => {
              setAllowedHostsText(e.target.value)
              setDirty(true)
            }}
          />
          <p className="text-xs text-muted-foreground">
            {t('adminGate.allowedHostsHelp')}
          </p>
        </div>

        <div className="flex items-start justify-between rounded-lg border p-3">
          <div className="space-y-0.5">
            <Label htmlFor="admin-gate-xff" className="text-sm">
              {t('adminGate.xffLabelPrefix')}
              <code className="text-xs">X-Forwarded-For</code>
              {t('adminGate.xffLabelSuffix')}
            </Label>
            <p className="text-xs text-muted-foreground max-w-prose">
              {t('adminGate.xffHelp')}
            </p>
          </div>
          <Switch
            id="admin-gate-xff"
            checked={trustForwardedFor}
            disabled={!editable}
            onCheckedChange={(checked) => {
              setTrustForwardedFor(checked)
              setDirty(true)
            }}
          />
        </div>

        {editable && dirty && (
          <div className="flex justify-end pt-2">
            <Button
              type="button"
              onClick={onSubmit}
              disabled={updateMutation.isPending}
              size="sm"
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('adminGate.saving')}
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  {t('common.save')}
                </>
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
