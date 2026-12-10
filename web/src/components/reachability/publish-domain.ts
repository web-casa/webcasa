// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// What the reachability banner's one-click Add domain decides from a plan,
// and how it describes the finished run (HTTPS and DNS).

import type { TranslateFn, TranslationKey } from '@/i18n'
import {
  addressAccessLabel,
  defaultOption,
  type AddressReachability,
  type PlanOption,
  type ReachabilityPlan,
  type RunState,
  type RunView,
} from '@/lib/reachability'
import { dnsHandling, RUN_STATE_LABELS } from '@/lib/reachability-page'

/** What one click on Add domain led to, before the run takes over. */
export type PublishOutcome =
  | { kind: 'started'; run: RunView; option: PlanOption }
  /** The plan changes a choice someone made: say what, and ask here. */
  | { kind: 'confirm'; planId: string; option: PlanOption; message: string }
  /** Nothing the banner can apply: why, in the server's words. */
  | { kind: 'blocked'; reason: string }

const RUN_STATE_KEYS: Record<RunState, TranslationKey> = {
  running: 'reachability.runState.running',
  succeeded: 'reachability.runState.succeeded',
  waiting: 'reachability.runState.waiting',
  failed: 'reachability.runState.failed',
  interrupted: 'reachability.runState.interrupted',
  recovering: 'reachability.runState.recovering',
  conflict: 'reachability.runState.conflict',
  undoing: 'reachability.runState.undoing',
  undo_paused: 'reachability.runState.undoPaused',
  undone: 'reachability.runState.undone',
}

/** Localized display label for a reachability setup run state. */
export function runStateLabel(state: RunState, t?: TranslateFn): string {
  if (!t) return RUN_STATE_LABELS[state]
  return t(RUN_STATE_KEYS[state])
}

const CDN_LABELS: Record<string, string> = {
  cloudflare: 'Cloudflare',
  bunny: 'bunny.net',
}

function localizedAudienceLabel(
  address: Pick<AddressReachability, 'audience' | 'network'>,
  t: TranslateFn
): string {
  switch (address.audience) {
    case 'public':
      return t('reachability.audience.public')
    case 'signed_in':
      return t('reachability.audience.signedIn')
    case 'tailnet_users':
      return t('reachability.audience.tailnetUsers')
    case 'unsupported':
      return t('reachability.audience.unsupported')
    case 'private': {
      const network = address.network
      if (!network) return t('reachability.audience.private')
      if (network === 'Tailscale' || network === '100.64.0.0/10') {
        return t('reachability.audience.privateTailscale')
      }
      return t('reachability.audience.privateNetwork', { network })
    }
  }
}

function localizedWayInLabel(
  wayIn: string | null | undefined,
  t: TranslateFn
): string {
  if (!wayIn) return t('reachability.wayIn.none')
  if (wayIn === 'direct') return t('reachability.wayIn.direct')
  if (wayIn === 'tunnel:new') return t('reachability.wayIn.newTunnel')
  if (wayIn === 'forwarded') return t('reachability.wayIn.forwarded')
  const [kind, name] = wayIn.split(':', 2)
  if (kind === 'tunnel') return t('reachability.wayIn.tunnel', { name })
  if (kind === 'cdn') {
    return t('reachability.wayIn.cdn', { name: CDN_LABELS[name] ?? name })
  }
  if (kind === 'private') {
    return t('reachability.wayIn.privateListener', { name })
  }
  if (kind === 'direct') {
    return name === 'control-plane'
      ? t('reachability.wayIn.controlPlane')
      : t('reachability.wayIn.directTarget', { name })
  }
  return wayIn
}

/**
 * Localized audience and way-in summary for an environment address.
 * Falls back to `addressAccessLabel` when `t` is omitted.
 */
export function formatAddressAccessLabel(
  address: Pick<
    AddressReachability,
    'audience' | 'network' | 'state' | 'way_in'
  >,
  t?: TranslateFn
): string {
  if (!t) return addressAccessLabel(address)
  const audience = localizedAudienceLabel(address, t)
  return address.state === 'unknown' && !address.way_in
    ? audience
    : `${audience} · ${localizedWayInLabel(address.way_in, t)}`
}

/**
 * The per-domain way in from a plan, and whether it can be applied as
 * planned. Only `existing_tunnel` is applied from the banner: it attaches
 * this address alone, never every environment's.
 */
export function publishDecision(
  plan: ReachabilityPlan,
  address: string,
  t?: TranslateFn
):
  | Exclude<PublishOutcome, { kind: 'started' }>
  | { kind: 'apply'; planId: string; option: PlanOption } {
  const option = defaultOption(
    plan.options.filter((o) => o.kind === 'existing_tunnel')
  )
  if (!option)
    return {
      kind: 'blocked',
      reason:
        plan.blocked?.reason ??
        plan.address_error ??
        (t
          ? t('reachability.publish.noTunnel', { address })
          : `No tunnel can publish ${address}.`),
    }
  const missing = option.fields.filter((f) => f.required && f.key !== 'address')
  if (missing.length) {
    const separator = t ? t('reachability.publish.listSeparator') : ', '
    const fields = missing.map((f) => f.label).join(separator)
    return {
      kind: 'blocked',
      reason: t
        ? t('reachability.publish.missingFields', { address, fields })
        : `Publishing ${address} also needs: ${fields}.`,
    }
  }
  if (!plan.plan_id)
    return {
      kind: 'blocked',
      reason: t
        ? t('reachability.publish.planNotSaved', { address })
        : `The plan for ${address} was not saved. Try again.`,
    }
  // The banner always plans a public address, so an audience step means the
  // address is signed-in or private today and this would open it to anyone:
  // the planner's warning names the address and says so.
  const opens = option.steps.some((s) => s.kind === 'set_audience')
    ? (option.warnings[0] ??
      (t
        ? t('reachability.publish.opensToAnyone', { address })
        : `${address} is not public now. Adding it here makes it open to anyone.`))
    : null
  const message = [option.confirmation, opens].filter(Boolean).join(' ')
  if (message) return { kind: 'confirm', planId: plan.plan_id, option, message }
  return { kind: 'apply', planId: plan.plan_id, option }
}

function localizedDnsHandling(
  option: Pick<PlanOption, 'kind' | 'way_in' | 'steps'>,
  t?: TranslateFn
): string {
  if (!t) return dnsHandling(option).replace(/\.$/, '')
  const kinds = new Set<string>(option.steps.map((s) => s.kind))
  if (kinds.has('show_dns_record')) return t('reachability.delivery.dnsManual')
  if (kinds.has('set_dns_record') || kinds.has('manage_domain')) {
    return t('reachability.delivery.dnsManaged')
  }
  if (option.way_in.startsWith('tunnel:')) {
    return t('reachability.delivery.dnsTunnel')
  }
  if (option.kind.startsWith('tailscale_')) {
    return t('reachability.delivery.dnsTailscale')
  }
  return t('reachability.delivery.dnsNoChange')
}

/**
 * How visitors get HTTPS and DNS for a run, from its steps: what the
 * banner shows next to the live URL.
 */
export function deliveryStatus(
  run: Pick<RunView, 'steps'>,
  option: Pick<PlanOption, 'kind' | 'way_in' | 'steps' | 'fields'>,
  t?: TranslateFn
): string {
  const step = (kind: string) => run.steps.find((s) => s.kind === kind)
  const cert = step('issue_certificate')
  const https = cert
    ? cert.status === 'done'
      ? t
        ? t('reachability.delivery.certIssued')
        : 'Certificate issued'
      : cert.status === 'failed'
        ? cert.detail
          ? t
            ? t('reachability.delivery.certFailedDetail', {
                detail: cert.detail,
              })
            : `Certificate failed: ${cert.detail}`
          : t
            ? t('reachability.delivery.certFailed')
            : 'Certificate failed'
        : t
          ? t('reachability.delivery.certPending')
          : 'Certificate pending'
    : option.way_in.startsWith('tunnel:')
      ? cloudflareCovers(option)
        ? t
          ? t('reachability.delivery.httpsCloudflare')
          : 'HTTPS by Cloudflare'
        : t
          ? t('reachability.delivery.noHttpsCloudflare')
          : "No HTTPS: Cloudflare's free certificate does not cover it"
      : 'HTTPS'
  const record = step('wait_for_publication') ?? step('set_dns_record')
  const dns =
    record?.status === 'done'
      ? t
        ? t('reachability.delivery.dnsPublished')
        : 'DNS published'
      : record?.status === 'failed'
        ? record.detail
          ? t
            ? t('reachability.delivery.dnsFailedDetail', {
                detail: record.detail,
              })
            : `DNS not published: ${record.detail}`
          : t
            ? t('reachability.delivery.dnsFailed')
            : 'DNS not published'
        : localizedDnsHandling(option, t)
  return `${https} · ${dns}`
}

/**
 * Whether Cloudflare's free certificate covers a tunnel option's address.
 * The planner leaves HTTPS only out of the `http_policy` choices exactly
 * when it does not (a hostname more than one level below the zone).
 */
function cloudflareCovers(option: Pick<PlanOption, 'fields'>): boolean {
  const field = option.fields.find((f) => f.key === 'http_policy')
  if (!field || field.kind.type !== 'choice') return true
  return field.kind.choices.some((c) => c.value === 'https_only')
}
