// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { useI18n, type TranslationKey } from '@/i18n'
import {
  previewPathStyle,
  previewS3Endpoint,
  type PathStyleReason,
} from '@/lib/s3-endpoint'

const PATH_STYLE_REASON_KEYS: Record<PathStyleReason, TranslationKey> = {
  ip_address_endpoint: 's3Hints.reasonIpEndpoint',
  managed_object_store: 's3Hints.reasonManagedStore',
  configured: 's3Hints.reasonConfigured',
}

/** One line under the endpoint field: the URL every client will receive. */
export function S3EndpointPreviewLine({
  endpoint,
}: {
  endpoint: string | null | undefined
}) {
  const { t } = useI18n()
  const preview = previewS3Endpoint(endpoint)
  if (!(endpoint ?? '').trim()) return null
  if (!preview) {
    return (
      <p className="text-xs text-destructive">{t('s3Hints.invalidEndpoint')}</p>
    )
  }
  return (
    <p
      className="text-xs text-muted-foreground [overflow-wrap:anywhere]"
      data-testid="s3-endpoint-preview"
    >
      {t('s3Hints.previewPrefix')}
      <span className="font-mono">{preview.url}</span>
      {preview.scheme === 'http' ? t('s3Hints.overHttp') : t('s3Hints.overTls')}
      {preview.explicitScheme
        ? t('s3Hints.explicitSuffix')
        : t('s3Hints.implicitSuffix')}
    </p>
  )
}

/**
 * The path-style checkbox with the value clients will actually use. When an
 * IP endpoint or a managed store forces it, the box is shown ticked and
 * locked, with the reason, so an unticked box can never silently produce
 * `<bucket>.<ip>` requests.
 */
export function S3PathStyleField({
  id,
  endpoint,
  checked,
  onCheckedChange,
  managedObjectStore = false,
}: {
  id: string
  endpoint: string | null | undefined
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  managedObjectStore?: boolean
}) {
  const { t } = useI18n()
  // Whether the endpoint forces path style is decided without the
  // operator's value: a box already ticked on an IP endpoint is still
  // locked, so it can never be unticked into a value that cannot apply.
  const constraint = previewPathStyle(endpoint, false, managedObjectStore)
  const forced = constraint.reason !== 'configured'
  const effective = forced
    ? constraint
    : previewPathStyle(endpoint, checked, managedObjectStore)
  return (
    <Label htmlFor={id} className="flex items-center space-x-2">
      <Checkbox
        id={id}
        checked={effective.forcePathStyle}
        disabled={forced}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <div>
        <span>{t('s3Hints.forcePathStyle')}</span>
        <p
          className="text-xs text-muted-foreground"
          data-testid="s3-path-style-reason"
        >
          {forced
            ? t(PATH_STYLE_REASON_KEYS[effective.reason])
            : t('s3Hints.pathStyleDefaultHelp')}
        </p>
      </div>
    </Label>
  )
}
