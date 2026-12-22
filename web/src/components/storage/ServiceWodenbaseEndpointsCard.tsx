// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Settings,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import { toast } from 'sonner'
import { revealServiceParameter } from '@/api/client/sdk.gen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ScrollRegion } from '@/components/ui/scroll-region'
import { useI18n } from '@/i18n'

const DEFAULT_REST_PORT = '8739'
const MCP_KEY_PLACEHOLDER = '<YOUR_MCP_API_KEY>'

export interface ServiceWodenbaseEndpointsCardProps {
  serviceId: number
  serviceName: string
  serviceType: string
  currentParameters?: Record<string, unknown> | null
  onOpenEdit?: () => void
}

function readBooleanParam(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') return value.trim().toLowerCase() === 'true'
  return false
}

function readNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function readRestPort(value: unknown): string {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 65535) {
    return String(value)
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (/^\d+$/.test(trimmed)) {
      const parsed = Number.parseInt(trimmed, 10)
      if (parsed > 0 && parsed <= 65535) {
        return String(parsed)
      }
    }
  }
  return DEFAULT_REST_PORT
}

export function ServiceWodenbaseEndpointsCard(
  props: ServiceWodenbaseEndpointsCardProps
) {
  if (props.serviceType !== 'wodenbase') {
    return null
  }
  return (
    <ServiceWodenbaseEndpointsCardInner key={props.serviceId} {...props} />
  )
}

function ServiceWodenbaseEndpointsCardInner({
  serviceId,
  serviceName,
  currentParameters,
  onOpenEdit,
}: ServiceWodenbaseEndpointsCardProps) {
  const { t } = useI18n()

  // Strictly read only the non-secret listener flags and port.
  // Never read, display, or reveal `rest_encrypt_key`.
  const enableRest = readBooleanParam(currentParameters?.enable_rest)
  const enableMcp = readBooleanParam(currentParameters?.enable_mcp)
  const restPort = readRestPort(currentParameters?.rest_port)

  const hostRestUrl = `https://127.0.0.1:${restPort}/api/v1/sql`
  const containerName = readNonEmptyString(currentParameters?.container_name)
  const internalRestUrl = `https://${containerName ?? `wodenbase-${serviceName}`}:8739/api/v1/sql`
  const hostMcpUrl = `https://127.0.0.1:${restPort}/mcp`

  const [restKey, setRestKey] = useState<string | null>(null)
  const [mcpKey, setMcpKey] = useState<string | null>(null)
  const [prevEnableRest, setPrevEnableRest] = useState(enableRest)
  const [prevEnableMcp, setPrevEnableMcp] = useState(enableMcp)
  if (prevEnableRest !== enableRest) {
    setPrevEnableRest(enableRest)
    if (!enableRest) {
      setRestKey(null)
    }
  }
  if (prevEnableMcp !== enableMcp) {
    setPrevEnableMcp(enableMcp)
    if (!enableMcp) {
      setMcpKey(null)
    }
  }
  const [revealingRest, setRevealingRest] = useState(false)
  const [revealingMcp, setRevealingMcp] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        [`wodenbase-${serviceName}`]: {
          type: 'http',
          url: hostMcpUrl,
          headers: {
            Authorization: `Bearer ${mcpKey ?? MCP_KEY_PLACEHOLDER}`,
            Accept: 'application/json, text/event-stream',
          },
        },
      },
    },
    null,
    2
  )

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev))
      }, 1600)
    } catch {
      toast.error(t('serviceWodenbase.mcp.copyFailed'))
    }
  }

  const handleToggleRestKey = async () => {
    if (restKey !== null) {
      setRestKey(null)
      return
    }
    setRevealingRest(true)
    try {
      const res = await revealServiceParameter({
        path: { id: serviceId, param_name: 'rest_api_key' },
        throwOnError: true,
      })
      setRestKey(res.data.value)
    } catch {
      toast.error(t('serviceWodenbase.rest.revealFailed'))
    } finally {
      setRevealingRest(false)
    }
  }

  const handleToggleMcpKey = async () => {
    if (mcpKey !== null) {
      setMcpKey(null)
      return
    }
    setRevealingMcp(true)
    try {
      const res = await revealServiceParameter({
        path: { id: serviceId, param_name: 'mcp_api_key' },
        throwOnError: true,
      })
      setMcpKey(res.data.value)
    } catch {
      toast.error(t('serviceWodenbase.mcp.revealFailed'))
    } finally {
      setRevealingMcp(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              <Terminal className="h-4 w-4 text-primary" />
              <span>{t('serviceWodenbase.title')}</span>
            </CardTitle>
            <CardDescription>
              {t('serviceWodenbase.description')}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={enableRest ? 'default' : 'outline'}>
              REST:{' '}
              {enableRest
                ? t('serviceWodenbase.status.enabled')
                : t('serviceWodenbase.status.disabled')}
            </Badge>
            <Badge
              variant={enableMcp ? 'default' : 'outline'}
              className={
                enableMcp ? 'bg-teal-700 text-white hover:bg-teal-700' : ''
              }
            >
              MCP:{' '}
              {enableMcp
                ? t('serviceWodenbase.status.enabledReadonly')
                : t('serviceWodenbase.status.disabled')}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {!enableRest && !enableMcp ? (
          <div className="space-y-3 rounded-lg border border-dashed p-4">
            <div className="space-y-1">
              <h4 className="text-sm font-medium text-foreground">
                {t('serviceWodenbase.empty.title')}
              </h4>
              <p className="text-sm text-muted-foreground">
                {t('serviceWodenbase.empty.description')}
              </p>
            </div>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              <li>• {t('serviceWodenbase.empty.restSummary')}</li>
              <li>• {t('serviceWodenbase.empty.mcpSummary')}</li>
            </ul>
            {onOpenEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenEdit}
              >
                <Settings className="mr-1.5 h-3.5 w-3.5" />
                {t('serviceWodenbase.empty.editAction')}
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* REST SQL Panel */}
            <section className="space-y-3 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <KeyRound className="h-4 w-4 text-primary" />
                  <h4 className="text-sm font-medium">
                    {t('serviceWodenbase.rest.title')}
                  </h4>
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {t('serviceWodenbase.rest.badge')}
                  </Badge>
                </div>
                <Badge variant={enableRest ? 'default' : 'secondary'}>
                  {enableRest
                    ? t('serviceWodenbase.status.enabled')
                    : t('serviceWodenbase.status.disabled')}
                </Badge>
              </div>

              {enableRest ? (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          {t('serviceWodenbase.rest.hostUrlLabel')}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-xs"
                          onClick={() => void handleCopy('rest-host', hostRestUrl)}
                        >
                          {copiedId === 'rest-host' ? (
                            <Check className="mr-1 h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="mr-1 h-3 w-3" />
                          )}
                          {copiedId === 'rest-host'
                            ? t('serviceWodenbase.mcp.copied')
                            : t('serviceWodenbase.rest.copyUrl')}
                        </Button>
                      </div>
                      <ScrollRegion className="rounded bg-muted px-2.5 py-2">
                        <code className="block w-max font-mono text-xs">
                          {hostRestUrl}
                        </code>
                      </ScrollRegion>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          {t('serviceWodenbase.rest.internalUrlLabel')}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-xs"
                          onClick={() =>
                            void handleCopy('rest-internal', internalRestUrl)
                          }
                        >
                          {copiedId === 'rest-internal' ? (
                            <Check className="mr-1 h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="mr-1 h-3 w-3" />
                          )}
                          {copiedId === 'rest-internal'
                            ? t('serviceWodenbase.mcp.copied')
                            : t('serviceWodenbase.rest.copyUrl')}
                        </Button>
                      </div>
                      <ScrollRegion className="rounded bg-muted px-2.5 py-2">
                        <code className="block w-max font-mono text-xs">
                          {internalRestUrl}
                        </code>
                      </ScrollRegion>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {t('serviceWodenbase.rest.envNote')}
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={revealingRest}
                      onClick={() => void handleToggleRestKey()}
                    >
                      {revealingRest ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : restKey !== null ? (
                        <EyeOff className="mr-1.5 h-3.5 w-3.5" />
                      ) : (
                        <Eye className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      {restKey !== null
                        ? t('serviceWodenbase.rest.hideButton')
                        : t('serviceWodenbase.rest.revealButton')}
                    </Button>
                    {restKey !== null && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleCopy('rest-key', restKey)}
                      >
                        {copiedId === 'rest-key' ? (
                          <Check className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="mr-1 h-3.5 w-3.5" />
                        )}
                        {copiedId === 'rest-key'
                          ? t('serviceWodenbase.mcp.copied')
                          : t('serviceWodenbase.mcp.copyKey')}
                      </Button>
                    )}
                  </div>

                  {restKey !== null && (
                    <div className="space-y-1">
                      <span className="text-xs text-muted-foreground">
                        {t('serviceWodenbase.rest.keyLabel')}
                      </span>
                      <ScrollRegion className="rounded bg-muted px-2.5 py-2">
                        <code className="block w-max font-mono text-xs">
                          {restKey}
                        </code>
                      </ScrollRegion>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {t('serviceWodenbase.rest.disabledHint')}
                </p>
              )}
            </section>

            {/* Strictly Read-Only MCP Panel */}
            <section className="space-y-3 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  <h4 className="text-sm font-medium">
                    {t('serviceWodenbase.mcp.title')}
                  </h4>
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {t('serviceWodenbase.mcp.badge')}
                  </Badge>
                </div>
                <Badge
                  variant={enableMcp ? 'default' : 'secondary'}
                  className={
                    enableMcp ? 'bg-teal-700 text-white hover:bg-teal-700' : ''
                  }
                >
                  {enableMcp
                    ? t('serviceWodenbase.status.enabledReadonly')
                    : t('serviceWodenbase.status.disabled')}
                </Badge>
              </div>

              {enableMcp ? (
                <div className="space-y-3">
                  <Alert>
                    <ShieldCheck className="h-4 w-4" />
                    <AlertTitle>wc_ro</AlertTitle>
                    <AlertDescription>
                      {t('serviceWodenbase.mcp.isolationNote')}
                    </AlertDescription>
                  </Alert>

                  <div className="space-y-1">
                    <span className="text-xs font-medium text-muted-foreground">
                      {t('serviceWodenbase.mcp.endpointLabel')}
                    </span>
                    <ScrollRegion className="rounded bg-muted px-2.5 py-2">
                      <code className="block w-max font-mono text-xs">
                        {hostMcpUrl}
                      </code>
                    </ScrollRegion>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={revealingMcp}
                      onClick={() => void handleToggleMcpKey()}
                    >
                      {revealingMcp ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : mcpKey !== null ? (
                        <EyeOff className="mr-1.5 h-3.5 w-3.5" />
                      ) : (
                        <Eye className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      {mcpKey !== null
                        ? t('serviceWodenbase.mcp.hideButton')
                        : t('serviceWodenbase.mcp.revealButton')}
                    </Button>
                    {mcpKey !== null && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleCopy('mcp-key', mcpKey)}
                      >
                        {copiedId === 'mcp-key' ? (
                          <Check className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="mr-1 h-3.5 w-3.5" />
                        )}
                        {copiedId === 'mcp-key'
                          ? t('serviceWodenbase.mcp.copied')
                          : t('serviceWodenbase.mcp.copyKey')}
                      </Button>
                    )}
                  </div>

                  {mcpKey !== null && (
                    <div className="space-y-1">
                      <span className="text-xs text-muted-foreground">
                        {t('serviceWodenbase.mcp.keyLabel')}
                      </span>
                      <ScrollRegion className="rounded bg-muted px-2.5 py-2">
                        <code className="block w-max font-mono text-xs">
                          {mcpKey}
                        </code>
                      </ScrollRegion>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        {t('serviceWodenbase.mcp.configLabel')}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => void handleCopy('mcp-json', mcpSnippet)}
                      >
                        {copiedId === 'mcp-json' ? (
                          <Check className="mr-1 h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="mr-1 h-3 w-3" />
                        )}
                        {copiedId === 'mcp-json'
                          ? t('serviceWodenbase.mcp.copied')
                          : t('serviceWodenbase.mcp.copyConfig')}
                      </Button>
                    </div>
                    <ScrollRegion className="rounded bg-muted px-3 py-2.5">
                      <pre className="w-max font-mono text-xs leading-relaxed">
                        {mcpSnippet}
                      </pre>
                    </ScrollRegion>
                    <p className="text-xs text-muted-foreground">
                      {t('serviceWodenbase.mcp.headersNote')}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {t('serviceWodenbase.mcp.disabledHint')}
                </p>
              )}
            </section>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
