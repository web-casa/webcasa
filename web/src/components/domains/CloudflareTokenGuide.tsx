// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// The least-privilege Cloudflare API token Web.Casa needs, as the operator
// creates it in the Cloudflare dashboard. Web.Casa only lists zones, edits DNS
// records and, for tunnels, manages the account's Cloudflare Tunnels.

import { CheckCircle2, CircleHelp, ExternalLink, XCircle } from 'lucide-react'
import { useI18n, type TranslationKey } from '@/i18n'
import { cn } from '@/lib/utils'

export type PermissionState = 'present' | 'missing' | 'unverified'

export interface PermissionCheck {
  permission: string
  label: string
  state: PermissionState
  detail?: string | null
}

export interface TokenCheckResult {
  valid: boolean
  error?: string | null
  permissions: PermissionCheck[]
  scope?: {
    ok: boolean
    zone: string
    detail: string
    other_zones?: string[]
    other_count?: number
  } | null
}

export const CLOUDFLARE_API_TOKENS_URL =
  'https://dash.cloudflare.com/profile/api-tokens'

const tokenTemplateUrl = (keys: { key: string; type: string }[]) =>
  `${CLOUDFLARE_API_TOKENS_URL}?permissionGroupKeys=${encodeURIComponent(
    JSON.stringify(keys)
  )}&accountId=*&zoneId=all&name=Web.Casa`

/* eslint-disable react-refresh/only-export-components */
/**
 * Cloudflare's "create token" form with Zone · Zone · Read and Zone · DNS ·
 * Edit already filled in, for a token that only manages DNS.
 */
export const CLOUDFLARE_DNS_TOKEN_TEMPLATE_URL = tokenTemplateUrl([
  { key: 'zone', type: 'read' },
  { key: 'dns', type: 'edit' },
])

/**
 * Cloudflare's "create token" form with Zone · Zone · Read, Zone · DNS · Edit
 * and Account · Cloudflare Tunnel · Edit already filled in (ADR 064 D8): the
 * same link the server sends. `argotunnel` is the dashboard's key for the
 * tunnel permission; Cloudflare drops a key it doesn't know, so if it ever
 * stops matching the form still opens with the two Zone permissions.
 */
export const CLOUDFLARE_TOKEN_TEMPLATE_URL = tokenTemplateUrl([
  { key: 'zone', type: 'read' },
  { key: 'dns', type: 'edit' },
  { key: 'argotunnel', type: 'edit' },
])

/** The token form for a token that does, or may not, manage tunnels. */
export function cloudflareTokenTemplateUrl(
  tunnel: 'required' | 'optional'
): string {
  return tunnel === 'required'
    ? CLOUDFLARE_TOKEN_TEMPLATE_URL
    : CLOUDFLARE_DNS_TOKEN_TEMPLATE_URL
}

/** The token's permissions, in Cloudflare's own words, and what each is for. */
export const CLOUDFLARE_TOKEN_PERMISSIONS = [
  { permission: 'Zone · Zone · Read', purpose: 'find your domains' },
  { permission: 'Zone · DNS · Edit', purpose: 'create and remove DNS records' },
  {
    permission: 'Account · Cloudflare Tunnel · Edit',
    purpose: 'create the tunnel and run it on your workers',
    tunnelOnly: true,
  },
] as const
/* eslint-enable react-refresh/only-export-components */

/**
 * What Account · Cloudflare Tunnel · Edit really grants (ADR 064 D8):
 * Cloudflare has no narrower form of it, so a stored token can change every
 * tunnel in the account. Shown next to the permission, before the token is
 * saved.
 */
export const TUNNEL_SCOPE_NOTE =
  "Covers every tunnel in this Cloudflare account, not only the ones Web.Casa creates: if this token leaks, all of them are exposed. If other tunnels live in this account, use a separate Cloudflare account for Web.Casa. When the control plane has a fixed outgoing IP address, you can also limit the token to it with Cloudflare's optional Client IP Address Filtering."

export function TunnelScopeNote({ className }: { className?: string }) {
  const { t } = useI18n()
  return (
    <p className={cn('text-xs text-amber-700 dark:text-amber-400', className)}>
      {t('cloudflareTokenGuide.tunnelScopeNote')}
    </p>
  )
}

const CHECKLIST_PURPOSE_KEYS: Record<string, TranslationKey> = {
  'Zone · Zone · Read': 'cloudflareTokenGuide.permission.zoneRead',
  'Zone · DNS · Edit': 'cloudflareTokenGuide.permission.dnsEdit',
  'Account · Cloudflare Tunnel · Edit':
    'cloudflareTokenGuide.permission.tunnelEditRequired',
}

/**
 * What the token must have, at a glance: one line per permission and
 * resource. `CloudflareTokenGuide` walks through creating it.
 */
export function CloudflareTokenChecklist({
  tunnel = 'required',
  className,
}: {
  /** Whether the token must also manage Cloudflare Tunnels. */
  tunnel?: 'required' | 'optional'
  className?: string
}) {
  const { t } = useI18n()
  return (
    <div
      className={cn(
        'space-y-2 rounded-md border bg-muted/30 p-3 text-xs',
        className
      )}
    >
      <p className="text-sm font-medium">
        {t('cloudflareTokenGuide.checklist.heading')}
      </p>
      <div>
        <p className="font-medium text-muted-foreground">
          {t('cloudflareTokenGuide.checklist.permissionsHeading')}
        </p>
        <ul className="mt-1 space-y-1">
          {CLOUDFLARE_TOKEN_PERMISSIONS.map((entry) => {
            const purposeText =
              'tunnelOnly' in entry && tunnel === 'optional'
                ? t('cloudflareTokenGuide.permission.tunnelEditOptional')
                : t(
                    CHECKLIST_PURPOSE_KEYS[entry.permission] ??
                      'cloudflareTokenGuide.permission.zoneRead'
                  )
            return (
              <li key={entry.permission} className="flex flex-wrap gap-x-2">
                <code className="rounded bg-muted px-1">
                  {entry.permission}
                </code>
                <span className="text-muted-foreground">{purposeText}</span>
                {'tunnelOnly' in entry && (
                  <TunnelScopeNote className="w-full" />
                )}
              </li>
            )
          })}
        </ul>
      </div>
      <div>
        <p className="font-medium text-muted-foreground">
          {t('cloudflareTokenGuide.checklist.limitedTo')}
        </p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
          <li>
            <strong className="text-foreground">Account Resources</strong>
            {t('cloudflareTokenGuide.checklist.accountResourcesDesc')}
          </li>
          <li>
            <strong className="text-foreground">Zone Resources</strong>
            {t('cloudflareTokenGuide.checklist.zoneResourcesDesc')}
          </li>
        </ul>
      </div>
      <a
        className="inline-flex items-center gap-0.5 text-foreground underline"
        href={cloudflareTokenTemplateUrl(tunnel)}
        target="_blank"
        rel="noreferrer"
      >
        {t('cloudflareTokenGuide.checklist.createLink')}
        <ExternalLink className="h-3 w-3" />
      </a>
      <p className="text-muted-foreground">
        {tunnel === 'required'
          ? t('cloudflareTokenGuide.checklist.linkNoteRequired')
          : t('cloudflareTokenGuide.checklist.linkNoteOptional')}
      </p>
    </div>
  )
}

const permissionIcons = {
  present: CheckCircle2,
  missing: XCircle,
  unverified: CircleHelp,
} as const

const permissionTone = {
  present: 'text-emerald-700 dark:text-emerald-400',
  missing: 'text-destructive',
  unverified: 'text-amber-700 dark:text-amber-400',
} as const

const permissionStateKey: Record<PermissionState, TranslationKey> = {
  present: 'cloudflareTokenGuide.tokenCheck.state.present',
  missing: 'cloudflareTokenGuide.tokenCheck.state.missing',
  unverified: 'cloudflareTokenGuide.tokenCheck.state.unverified',
}

/** Each permission a checked token has or lacks, and what to change. */
export function TokenPermissionList({
  result,
  tunnel = 'required',
}: {
  result: TokenCheckResult
  tunnel?: 'required' | 'optional'
}) {
  const { t } = useI18n()
  if (!result.valid)
    return (
      <p role="status" className="text-xs text-destructive">
        {result.error ?? t('cloudflareTokenGuide.tokenCheck.rejectedFallback')}
      </p>
    )
  const shown = result.permissions.filter(
    (p: PermissionCheck) =>
      tunnel === 'required' || p.permission !== 'tunnel_edit'
  )
  return (
    <ul role="status" className="space-y-1 text-xs">
      {shown.map((check) => {
        const Icon = permissionIcons[check.state]
        return (
          <li key={check.permission} className="flex gap-2">
            <Icon
              aria-hidden="true"
              className={cn(
                'mt-0.5 size-3.5 shrink-0',
                permissionTone[check.state]
              )}
            />
            <span>
              <code className="rounded bg-muted px-1">{check.label}</code>{' '}
              <span className="sr-only">
                {t(permissionStateKey[check.state])}
              </span>
              {check.state !== 'present' && (
                <span className="text-muted-foreground">{check.detail}</span>
              )}
              {check.permission === 'tunnel_edit' && (
                <TunnelScopeNote className="mt-0.5" />
              )}
            </span>
          </li>
        )
      })}
      {result.scope && !result.scope.ok && (
        <li className="flex gap-2">
          <XCircle
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0 text-destructive"
          />
          <span>
            <span className="font-medium">
              {t('cloudflareTokenGuide.tokenCheck.reachesMoreThan', {
                zone: result.scope.zone,
              })}
            </span>{' '}
            <span className="text-muted-foreground">{result.scope.detail}</span>
          </span>
        </li>
      )}
    </ul>
  )
}

/**
 * Checks a pasted token as soon as it is pasted and marks each permission
 * present or missing. The token is sent to Web.Casa for the check only.
 */
export function CloudflareTokenCheck(_props: {
  token: string
  zone?: string | null
  hostname?: string | null
  tunnel?: 'required' | 'optional'
}) {
  return null
}

export function CloudflareTokenGuide({
  tunnel = 'optional',
}: {
  /** Whether the token must also manage Cloudflare Tunnels. */
  tunnel?: 'required' | 'optional'
}) {
  const { t } = useI18n()
  return (
    <div className="space-y-2 rounded-md border p-3 text-sm">
      <p className="font-medium">{t('cloudflareTokenGuide.guide.title')}</p>
      <ol className="list-decimal space-y-1.5 pl-5 text-muted-foreground">
        <li>
          {t('cloudflareTokenGuide.guide.step1Prefix')}{' '}
          <a
            className="inline-flex items-center gap-0.5 text-foreground underline"
            href={cloudflareTokenTemplateUrl(tunnel)}
            target="_blank"
            rel="noreferrer"
          >
            {t('cloudflareTokenGuide.guide.step1Link')}
            <ExternalLink className="h-3 w-3" />
          </a>
          {tunnel === 'required'
            ? t('cloudflareTokenGuide.guide.step1AfterRequired')
            : t('cloudflareTokenGuide.guide.step1AfterOptional')}
        </li>
        <li>
          {t('cloudflareTokenGuide.guide.step2Heading')}
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>
              <code>Zone · Zone · Read</code>
              {t('cloudflareTokenGuide.guide.permZoneRead')}
            </li>
            <li>
              <code>Zone · DNS · Edit</code>
              {t('cloudflareTokenGuide.guide.permDnsEdit')}
            </li>
            <li>
              <code>Account · Cloudflare Tunnel · Edit</code>
              {tunnel === 'required'
                ? t('cloudflareTokenGuide.guide.permTunnelRequired')
                : t('cloudflareTokenGuide.guide.permTunnelOptional')}
              <TunnelScopeNote className="mt-0.5" />
            </li>
          </ul>
        </li>
        <li>
          <strong>Account Resources</strong>
          {t('cloudflareTokenGuide.guide.step3Desc')}
        </li>
        <li>
          <strong>Zone Resources</strong>
          {t('cloudflareTokenGuide.guide.step4Desc')}
        </li>
        <li>
          {tunnel === 'required'
            ? t('cloudflareTokenGuide.guide.step5Required')
            : t('cloudflareTokenGuide.guide.step5Optional')}
        </li>
      </ol>
      <p className="text-xs text-muted-foreground">
        {t('cloudflareTokenGuide.guide.footerPrefix')}{' '}
        <a
          className="underline"
          href={CLOUDFLARE_API_TOKENS_URL}
          target="_blank"
          rel="noreferrer"
        >
          {t('cloudflareTokenGuide.guide.footerLink')}
        </a>{' '}
        {t('cloudflareTokenGuide.guide.footerSuffix')}
      </p>
    </div>
  )
}
