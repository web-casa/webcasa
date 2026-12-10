// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { CopyButton } from '@/components/ui/copy-button'
import { usePlatformCapabilities } from '@/hooks/usePlatformCapabilities'
import { useSettings } from '@/hooks/useSettings'
import { useI18n } from '@/i18n'
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Globe,
  Info,
  Network,
  Router,
  Server,
} from 'lucide-react'

/**
 * Component that displays DNS configuration instructions based on the platform access mode
 * Shows the correct IP address to use for DNS records and mode-specific guidance.
 * It always renders something: a configured platform still adds new domains,
 * and the disclosure around it would otherwise open onto nothing.
 */
export function DNSConfigurationHelper() {
  const { t } = useI18n()
  const {
    accessMode,
    getDNSTargetIP,
    isOpenedThroughCloudflare,
    needsPortForwarding,
    isLoading,
    publicIP,
  } = usePlatformCapabilities()

  const { data: settings } = useSettings()

  const targetIP = getDNSTargetIP()

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('dnsHelper.title')}</CardTitle>
          <CardDescription>{t('dnsHelper.loadingDescription')}</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  // Opened through Cloudflare: that carries this console's hostname (and any
  // tunnel's names), not the domains served with Temps certificates.
  if (isOpenedThroughCloudflare()) {
    return (
      <Alert>
        <Cloud className="h-4 w-4" />
        <AlertTitle>{t('dnsHelper.cloudflare.title')}</AlertTitle>
        <AlertDescription className="space-y-3 mt-2">
          <p>{t('dnsHelper.cloudflare.description')}</p>
          {publicIP && (
            <div className="flex flex-wrap items-center gap-2">
              <span>{t('dnsHelper.detectedPublicIp')}</span>
              <code className="rounded border bg-background px-2 py-0.5 font-mono">
                {publicIP}
              </code>
              <CopyButton
                value={publicIP}
                className="h-8 px-3 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground"
              />
            </div>
          )}
          <p className="text-sm">{t('dnsHelper.cloudflare.portsNote')}</p>
        </AlertDescription>
      </Alert>
    )
  }

  // No public IP available
  if (!targetIP && accessMode !== 'local') {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('dnsHelper.unavailable.title')}</AlertTitle>
        <AlertDescription>
          {t('dnsHelper.unavailable.description')}
        </AlertDescription>
      </Alert>
    )
  }

  // The access mode describes how this browser reached the server, not how the
  // server is exposed: a platform with a public URL can still be opened locally.
  if (accessMode === 'local' && settings?.external_url) {
    return (
      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>{t('dnsHelper.localWithExternalUrl.title')}</AlertTitle>
        <AlertDescription className="space-y-3 mt-2">
          <p>
            {t('dnsHelper.localWithExternalUrl.descriptionPrefix')}{' '}
            <code className="font-mono">{settings.external_url}</code>
            {t('dnsHelper.localWithExternalUrl.descriptionSuffix')}
          </p>
          {publicIP && (
            <div className="flex flex-wrap items-center gap-2">
              <span>{t('dnsHelper.detectedPublicIp')}</span>
              <code className="rounded border bg-background px-2 py-0.5 font-mono">
                {publicIP}
              </code>
              <CopyButton
                value={publicIP}
                className="h-8 px-3 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground"
              />
            </div>
          )}
        </AlertDescription>
      </Alert>
    )
  }

  // Local mode - needs external setup
  if (accessMode === 'local') {
    return (
      <Alert className="border-yellow-200 dark:border-yellow-900 bg-yellow-50/50 dark:bg-yellow-950/10">
        <Server className="h-4 w-4 text-yellow-600" />
        <AlertTitle>{t('dnsHelper.localMode.title')}</AlertTitle>
        <AlertDescription className="space-y-2 mt-2">
          <p>{t('dnsHelper.localMode.description')}</p>
          <p className="text-sm">{t('dnsHelper.localMode.enablePrompt')}</p>
          <ul className="text-sm list-disc list-inside mt-2">
            <li>{t('dnsHelper.localMode.optionPortForwarding')}</li>
            <li>{t('dnsHelper.localMode.optionCloudflareTunnel')}</li>
            <li>{t('dnsHelper.localMode.optionVps')}</li>
          </ul>
        </AlertDescription>
      </Alert>
    )
  }

  // Direct or NAT mode with public IP
  if (targetIP) {
    const getAccessModeIcon = () => {
      switch (accessMode) {
        case 'direct':
          return <Globe className="h-5 w-5 text-green-600" />
        case 'nat':
          return <Router className="h-5 w-5 text-orange-600" />
        default:
          return <Network className="h-5 w-5 text-blue-600" />
      }
    }

    const getAccessModeBadgeColor = () => {
      switch (accessMode) {
        case 'direct':
          return 'bg-green-100 dark:bg-green-950/40 text-green-800 dark:text-green-400 border-green-200 dark:border-green-900'
        case 'nat':
          return 'bg-orange-100 dark:bg-orange-950/40 text-orange-800 dark:text-orange-400 border-orange-200 dark:border-orange-900'
        default:
          return 'bg-blue-100 dark:bg-blue-950/40 text-blue-800 dark:text-blue-400 border-blue-200 dark:border-blue-900'
      }
    }

    return (
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                {getAccessModeIcon()}
                {t('dnsHelper.title')}
              </CardTitle>
              <CardDescription>
                {t('dnsHelper.directCard.description')}
              </CardDescription>
            </div>
            <Badge variant="outline" className={getAccessModeBadgeColor()}>
              {accessMode === 'direct'
                ? t('dnsHelper.badge.direct')
                : t('dnsHelper.badge.nat')}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Public IP Display */}
          <div className="p-4 bg-muted/50 rounded-lg space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm font-medium">
                {t('dnsHelper.targetIpLabel')}
              </span>
              <div className="flex items-center gap-2">
                <code className="px-3 py-1 bg-background border rounded text-lg font-mono font-semibold">
                  {targetIP}
                </code>
                <CopyButton
                  value={targetIP}
                  className="h-8 px-3 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground"
                />
              </div>
            </div>

            {needsPortForwarding() && (
              <Alert className="border-orange-200 dark:border-orange-900 bg-orange-50/50 dark:bg-orange-950/10">
                <Router className="h-4 w-4 text-orange-600" />
                <AlertDescription>
                  <strong>{t('dnsHelper.portForwarding.title')}</strong>{' '}
                  {t('dnsHelper.portForwarding.description')}
                </AlertDescription>
              </Alert>
            )}
          </div>

          {/* DNS Record Examples */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium">
              {t('dnsHelper.examples.title')}
            </h4>
            <div className="space-y-2">
              <div className="p-3 bg-muted/30 rounded-md border">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">
                      {t('dnsHelper.examples.wildcardLabel')}
                    </div>
                    <code className="text-sm font-mono">
                      A *.yourdomain.com {targetIP}
                    </code>
                  </div>
                  <CopyButton
                    value={`A    *.yourdomain.com    ${targetIP}`}
                    className="h-8 w-8 p-0 hover:bg-accent hover:text-accent-foreground rounded-md"
                  />
                </div>
              </div>

              <div className="p-3 bg-muted/30 rounded-md border">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">
                      {t('dnsHelper.examples.rootLabel')}
                    </div>
                    <code className="text-sm font-mono">
                      A yourdomain.com {targetIP}
                    </code>
                  </div>
                  <CopyButton
                    value={`A    yourdomain.com      ${targetIP}`}
                    className="h-8 w-8 p-0 hover:bg-accent hover:text-accent-foreground rounded-md"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* TTL Recommendation */}
          <div className="p-3 bg-blue-50/50 dark:bg-blue-950/10 rounded-lg border border-blue-200 dark:border-blue-900">
            <div className="flex gap-2">
              <Info className="h-4 w-4 text-blue-600 mt-0.5" />
              <div className="space-y-1 text-sm">
                <p className="font-medium text-blue-900 dark:text-blue-100">
                  {t('dnsHelper.tips.title')}
                </p>
                <ul className="text-blue-800 dark:text-blue-200 list-disc list-inside space-y-0.5">
                  <li>{t('dnsHelper.tips.ttlSetup')}</li>
                  <li>{t('dnsHelper.tips.ttlStable')}</li>
                  <li>{t('dnsHelper.tips.propagation')}</li>
                  {needsPortForwarding() && (
                    <li className="text-orange-700 dark:text-orange-300 font-medium">
                      {t('dnsHelper.tips.portForwardingReminder')}
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </div>

          {/* SSL Certificate Note */}
          <div className="flex items-start gap-2 p-3 bg-green-50/50 dark:bg-green-950/10 rounded-lg border border-green-200 dark:border-green-900">
            <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5" />
            <div className="text-sm">
              <p className="text-green-900 dark:text-green-100">
                {t('dnsHelper.sslNote')}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return null
}
