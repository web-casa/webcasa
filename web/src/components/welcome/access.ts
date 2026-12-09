// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * How people reach the apps on this box, chosen in the order of ADR-064: who
 * first, then the way in, then the address. Every option is one Temps already
 * designs for: a public wildcard on open ports (ADR-018, -058 `direct`), a
 * Cloudflare Tunnel connector (ADR-058 D3, ADR-107), and a private Tailscale
 * listener with your domain or the tailnet name (ADR-064 D5, ADR-065).
 *
 * Pure: the facts come from `GET /platform/host-facts`.
 */

import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, vars) => translate('en', key, vars)

export type Audience = 'public' | 'private'
export type WayIn = 'tunnel' | 'direct' | 'tailnet_domain' | 'tailnet_name'
export type Naming = 'wildcard' | 'per_app'

/** What Temps read about the box before asking anything. */
export interface BoxFacts {
  publicIp: string | null
  /** Whether ports 80 and 443 answer from the internet; `null` when not checked. */
  inbound: boolean | null
  lanIp: string | null
  tailscale: {
    ip: string
    machine: string | null
    tailnet: string | null
  } | null
  /**
   * The private network this box would serve private apps on (ADR-115 D8):
   * Tailscale, WireGuard, NetBird, the LAN… `null` when it is on none it
   * can use.
   */
  privateNetwork: PrivateNetwork | null
  /**
   * Why this control plane serves no private address at all, when the
   * server says so (a console running without its proxy): the private ways
   * say this instead of offering a plan its save would refuse.
   */
  privateUnavailable?: string | null
}

/** A private network of this box, as the private-ingress status lists it. */
export interface PrivateNetwork {
  /** `Tailscale` or the interface (`wg0`). */
  label: string
  address: string
  /** What the consent's `listen` is: `tailscale`, or the address. */
  listen: string
  /** Who can connect: `10.8.0.0/24`. */
  admit: string[]
  /** The network of a consent given before, which saving keeps as it is. */
  consented?: boolean
  /** When that consent was given or last changed: saving checks it is still the one. */
  consentAt?: string
}

/** The subset of `PrivateNetworkOption` the access step reads. */
export interface PrivateNetworkLike {
  interface: string
  address: string
  tailscale: boolean
  admit: string[]
  problem?: string | null
}

/** The first network this box can serve private apps on (Tailscale first, as the server orders them). */
export function privateNetworkOf(
  networks: PrivateNetworkLike[]
): PrivateNetwork | null {
  const usable = networks.find((n) => !n.problem && n.admit.length > 0)
  if (!usable) return null
  return {
    label: usable.tailscale ? 'Tailscale' : usable.interface,
    address: usable.address,
    listen: usable.tailscale ? 'tailscale' : usable.address,
    admit: usable.admit,
  }
}

/** The subset of `HostFacts` the access step reads. */
export interface HostFactsLike {
  public_ip?: string | null
  lan_ip?: string | null
  inbound: { checked: boolean; reachable?: boolean | null }
  tailscale: {
    running: boolean
    ip?: string | null
    machine?: string | null
    tailnet?: string | null
  }
}

/** The subset of the private-ingress status the access step reads. */
export interface PrivateIngressLike {
  available: boolean
  error?: string | null
  networks: PrivateNetworkLike[]
  /** The consent already given, if any. */
  consent?: PrivateConsentLike | null
}

/** The subset of the stored consent the access step reads. */
export interface PrivateConsentLike {
  listen: string
  admit?: string[]
  updated_at: string
}

/**
 * The network a consent given before serves on, with the ranges it admits:
 * the wizard keeps that consent, so its plan (the DNS record's address, who
 * may connect) is about that network, not the first one listed. No network,
 * and why, when this machine does not list the one the consent names, or
 * refuses to serve it (it overlaps a container network, Docker cannot be
 * listed): the plan would point DNS at an address nothing serves.
 */
export function consentedNetwork(
  consent: PrivateConsentLike,
  networks: PrivateNetworkLike[]
): { network: PrivateNetwork | null; problem: string | null } {
  const onTailscale = consent.listen === 'tailscale'
  const where = onTailscale ? 'Tailscale' : consent.listen
  const option = networks.find((n) =>
    onTailscale ? n.tailscale : n.address === consent.listen
  )
  if (!option) {
    return {
      network: null,
      problem: `The private-ingress consent serves on ${where}, which this machine does not list as one of its private networks now. Change the consent in Settings, then come back.`,
    }
  }
  if (option.problem) {
    return {
      network: null,
      problem: `This machine refuses to serve private addresses on ${where}, as its consent asks: ${option.problem}`,
    }
  }
  // Empty admits the network's own ranges, which its option lists.
  const admit = consent.admit?.length ? consent.admit : option.admit
  if (admit.length === 0) {
    return {
      network: null,
      problem: `The private-ingress consent on ${where} admits no range this machine can serve. Change it in Settings, then come back.`,
    }
  }
  return {
    network: {
      label: onTailscale ? 'Tailscale' : option.interface,
      address: option.address,
      listen: consent.listen,
      admit,
      consented: true,
      consentAt: consent.updated_at,
    },
    problem: null,
  }
}

/** Said when the server reports no reason of its own. */
export const PRIVATE_UNAVAILABLE =
  'This console runs without its proxy, so it serves no private addresses. Run temps serve with both in one process, or serve them from a worker.'

export function factsFromHost(
  host: HostFactsLike,
  privateIngress?: PrivateIngressLike
): BoxFacts {
  const tailscale =
    host.tailscale.running && host.tailscale.ip
      ? {
          ip: host.tailscale.ip,
          machine: host.tailscale.machine ?? null,
          tailnet: host.tailscale.tailnet ?? null,
        }
      : null
  const consented =
    privateIngress?.available && privateIngress.consent
      ? consentedNetwork(privateIngress.consent, privateIngress.networks)
      : null
  const unavailable =
    privateIngress && !privateIngress.available
      ? privateIngress.error || PRIVATE_UNAVAILABLE
      : (consented?.problem ?? null)
  return {
    publicIp: host.public_ip ?? null,
    lanIp: host.lan_ip ?? null,
    inbound: host.inbound.checked ? (host.inbound.reachable ?? null) : null,
    tailscale,
    // A console without its proxy serves nothing privately, whatever
    // networks the host is on. Otherwise the server's list; before its
    // first pass lists any (or when the status could not be read),
    // Tailscale is the one private network the host facts can name.
    privateNetwork: unavailable
      ? null
      : consented
        ? consented.network
        : privateIngress?.networks.length
          ? privateNetworkOf(privateIngress.networks)
          : tailscale && {
              label: 'Tailscale',
              address: tailscale.ip,
              listen: 'tailscale',
              admit: ['100.64.0.0/10', 'fd7a:115c:a1e0::/48'],
            },
    privateUnavailable: unavailable,
  }
}

export interface AccessChoice {
  audience: Audience
  way: WayIn
  naming: Naming
  /** With a wildcard, the base domain (apps.example.com); per app, the first app's full name. */
  domain: string
  /** A Cloudflare API token, when the way in needs one. Sent once to create the DNS provider; the console keeps no copy. */
  token: string
}

export interface WayOption {
  way: WayIn
  audience: Audience
  label: string
  detail: string
  available: boolean
  recommended: boolean
  /** What the box's facts say about this option, good or bad. */
  note?: string
}

export function getAudiences(
  t: TranslateFn = defaultT
): Array<{ id: Audience; label: string; detail: string }> {
  return [
    {
      id: 'public',
      label: t('welcome.reach.audiencePublicLabel'),
      detail: t('welcome.reach.audiencePublicDetail'),
    },
    {
      id: 'private',
      label: t('welcome.reach.audiencePrivateLabel'),
      detail: t('welcome.reach.audiencePrivateDetail'),
    },
  ]
}

export const AUDIENCES: Array<{ id: Audience; label: string; detail: string }> =
  getAudiences()

export const NO_PRIVATE_NETWORK = translate(
  'en',
  'welcome.reach.noPrivateNetwork'
)

/**
 * The ways in this version of Temps can set up. Private ways need the
 * tailnet listener (ADR-064 D5), which is not built yet: they are shown, with
 * that said, but cannot be picked.
 */
export const SERVED_WAYS: readonly WayIn[] = [
  'tunnel',
  'direct',
  'tailnet_domain',
]
export const NOT_YET_SERVED = translate('en', 'welcome.reach.notYetServed')

function tailnetName(facts: BoxFacts): string | null {
  const ts = facts.tailscale
  return ts?.machine && ts.tailnet ? `${ts.machine}.${ts.tailnet}` : null
}

export function waysFor(
  audience: Audience,
  facts: BoxFacts,
  t: TranslateFn = defaultT
): WayOption[] {
  if (audience === 'public') {
    const ip = facts.publicIp ?? t('welcome.reach.publicAddressFallback')
    const directNote =
      facts.inbound === true
        ? t('welcome.reach.directNoteReachable')
        : facts.inbound === false
          ? t('welcome.reach.directNoteUnreachable', {
              lanSuffix: facts.lanIp
                ? t('welcome.reach.directNoteLanSuffix', {
                    lanIp: facts.lanIp,
                  })
                : '',
            })
          : t('welcome.reach.directNoteUnchecked', { ip })
    return [
      {
        way: 'tunnel',
        audience,
        label: t('welcome.reach.wayTunnelLabel'),
        detail: t('welcome.reach.wayTunnelDetail'),
        available: true,
        recommended: facts.inbound !== true,
        note:
          facts.inbound === true ? undefined : t('welcome.reach.wayTunnelNote'),
      },
      {
        way: 'direct',
        audience,
        label: t('welcome.reach.wayDirectLabel'),
        detail: t('welcome.reach.wayDirectDetail', { ip }),
        available: true,
        recommended: facts.inbound === true,
        note: directNote,
      },
    ]
  }
  const ts = facts.tailscale
  const net = facts.privateNetwork
  const name = tailnetName(facts)
  return [
    {
      way: 'tailnet_domain',
      audience,
      label: t('welcome.reach.wayTailnetDomainLabel'),
      detail: net
        ? t('welcome.reach.wayTailnetDomainDetail', {
            label: net.label,
            address: net.address,
          })
        : t('welcome.reach.wayTailnetDomainDetailGeneric'),
      available: net !== null && SERVED_WAYS.includes('tailnet_domain'),
      recommended: net !== null && SERVED_WAYS.includes('tailnet_domain'),
      note: !net
        ? (facts.privateUnavailable ?? t('welcome.reach.noPrivateNetwork'))
        : SERVED_WAYS.includes('tailnet_domain')
          ? undefined
          : t('welcome.reach.notYetServed'),
    },
    {
      way: 'tailnet_name',
      audience,
      label: t('welcome.reach.wayTailnetNameLabel'),
      detail: name
        ? t('welcome.reach.wayTailnetNameDetail', { name })
        : t('welcome.reach.wayTailnetNameDetailGeneric'),
      available:
        ts !== null && name !== null && SERVED_WAYS.includes('tailnet_name'),
      recommended: false,
      note: !ts
        ? t('welcome.reach.tailscaleMissing')
        : !SERVED_WAYS.includes('tailnet_name')
          ? t('welcome.reach.notYetServed')
          : name
            ? t('welcome.reach.wayTailnetNameNote')
            : t('welcome.reach.wayTailnetMagicDnsNote'),
    },
  ]
}

/**
 * Whether any way in can serve this audience on this box, and if not, why:
 * the first screen says it there instead of leading to a screen where nothing
 * can be picked.
 */
export function audienceStatus(
  audience: Audience,
  facts: BoxFacts,
  t: TranslateFn = defaultT
): { available: boolean; note?: string } {
  const ways = waysFor(audience, facts, t)
  if (ways.some((w) => w.available)) return { available: true }
  return { available: false, note: ways[0]?.note }
}

/**
 * The DNS provider a tailnet domain needs, made from the pasted token: Temps
 * adds the private record and answers the certificate's DNS challenge with it.
 */
export function dnsProviderFor(
  choice: Pick<AccessChoice, 'way' | 'domain' | 'token'>
) {
  if (!needsToken(choice.way)) return null
  const zone = zoneOf(choice.domain.trim().toLowerCase())
  return {
    name: `Cloudflare · ${zone}`,
    provider_type: 'cloudflare' as const,
    description: `Private addresses on ${zone}, added during setup`,
    credentials: {
      type: 'cloudflare' as const,
      api_token: choice.token.trim(),
      account_id: null,
    },
  }
}

/**
 * Public suffixes of two labels, under which anyone registers a domain: under
 * them the zone is the last three labels (example.co.uk), never the suffix
 * itself (co.uk). The common ones only; the token check lists the real zones.
 */
const TWO_LABEL_SUFFIXES = new Set([
  'ac.uk',
  'co.uk',
  'gov.uk',
  'ltd.uk',
  'me.uk',
  'net.uk',
  'org.uk',
  'plc.uk',
  'sch.uk',
  'com.au',
  'net.au',
  'org.au',
  'edu.au',
  'gov.au',
  'id.au',
  'asn.au',
  'co.nz',
  'net.nz',
  'org.nz',
  'ac.nz',
  'govt.nz',
  'co.jp',
  'ne.jp',
  'or.jp',
  'ac.jp',
  'go.jp',
  'co.kr',
  'or.kr',
  'co.in',
  'net.in',
  'org.in',
  'firm.in',
  'gen.in',
  'ind.in',
  'co.za',
  'org.za',
  'web.za',
  'co.il',
  'org.il',
  'co.id',
  'or.id',
  'web.id',
  'com.br',
  'net.br',
  'org.br',
  'com.mx',
  'org.mx',
  'com.ar',
  'com.co',
  'com.pe',
  'com.cn',
  'net.cn',
  'org.cn',
  'com.hk',
  'org.hk',
  'com.tw',
  'org.tw',
  'com.sg',
  'org.sg',
  'com.my',
  'com.ph',
  'com.vn',
  'co.th',
  'in.th',
  'com.tr',
  'com.ua',
  'com.pl',
  'com.es',
  'com.pt',
  'co.at',
  'or.at',
  'com.eg',
  'com.sa',
  'com.ng',
  'co.ke',
])

/** The registrable domain: the last two labels, or three under a two-label public suffix. The token check lists the real zones. */
export function zoneOf(domain: string): string {
  const labels = domain.split('.')
  const lastTwo = labels.slice(-2).join('.')
  if (labels.length > 2 && TWO_LABEL_SUFFIXES.has(lastTwo.toLowerCase())) {
    return labels.slice(-3).join('.')
  }
  return lastTwo
}

/** Whether a wildcard under this domain is deeper than Cloudflare's free certificate covers. */
export function nestedForCloudflare(domain: string): boolean {
  return domain.split('.').length > zoneOf(domain).split('.').length
}

/**
 * Cloudflare's free certificate covers one level under the zone, so a tunnel on a nested domain puts
 * apps at app-sub.example.com instead of app.sub.example.com (ADR 068 D3, `host_suffix`). Temps applies
 * it rather than asking.
 */
export function flatNames(
  choice: Pick<AccessChoice, 'way' | 'domain' | 'naming'>
): boolean {
  return (
    choice.way === 'tunnel' &&
    choice.naming === 'wildcard' &&
    nestedForCloudflare(choice.domain)
  )
}

export function flatNote(
  choice: Pick<AccessChoice, 'way' | 'domain' | 'naming'>,
  t: TranslateFn = defaultT
): string | null {
  if (!flatNames(choice)) return null
  const zone = zoneOf(choice.domain)
  return t('welcome.reach.flatNote', {
    zone,
    sub: choice.domain.split('.')[0],
  })
}

export const needsDomain = (way: WayIn) => way !== 'tailnet_name'
/**
 * Whether this flow asks for a Cloudflare token itself. A tunnel's token is
 * pasted on the tunnel setup page (`/nodes/ingress`), which also picks the
 * zone and the workers, so it is never asked for twice.
 */
export const needsToken = (way: WayIn) => way === 'tailnet_domain'

/** The two ways to name apps, said for this way in: who adds each record differs. */
export function namingsFor(
  way: WayIn,
  t: TranslateFn = defaultT
): Array<{ id: Naming; label: string; detail: string; example: string }> {
  const temps = way !== 'direct'
  return [
    {
      id: 'wildcard',
      label: t('welcome.reach.namingWildcardLabel'),
      detail: temps
        ? t('welcome.reach.namingWildcardDetailTemps')
        : t('welcome.reach.namingWildcardDetailDirect'),
      example: 'shop.apps.example.com, api.apps.example.com',
    },
    {
      id: 'per_app',
      label: t('welcome.reach.namingPerAppLabel'),
      detail: temps
        ? t('welcome.reach.namingPerAppDetailTemps')
        : t('welcome.reach.namingPerAppDetailDirect'),
      example: 'shop.com, api.example.org',
    },
  ]
}

export function domainField(
  choice: Pick<AccessChoice, 'way' | 'naming'>,
  t: TranslateFn = defaultT
): {
  label: string
  placeholder: string
} {
  if (choice.naming === 'per_app')
    return {
      label: t('welcome.reach.domainFieldPerApp'),
      placeholder: 'hello.example.com',
    }
  if (choice.way === 'tunnel')
    return {
      label: t('welcome.reach.domainFieldCloudflare'),
      placeholder: 'example.com',
    }
  return {
    label: t('welcome.reach.domainFieldGeneric'),
    placeholder:
      choice.way === 'direct' ? 'apps.example.com' : 'home.example.com',
  }
}

/** Null when it is a usable domain; otherwise why not, and what probably was meant. */
export function domainProblem(
  input: string,
  t: TranslateFn = defaultT
): { reason: string; suggestion?: string } | null {
  const domain = input.trim()
  if (!domain) return { reason: t('welcome.reach.domainProblemEmpty') }
  const bare = domain
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^\*\./, '')
  if (bare !== domain)
    return {
      reason: t('welcome.reach.domainProblemBare'),
      suggestion: bare || undefined,
    }
  if (!/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(domain)) {
    return {
      reason: t('welcome.reach.domainProblemInvalid'),
    }
  }
  // The server's limits (`domain_problem`): refused there, the provider
  // and consent written before it would be left behind.
  if (domain.length > 253)
    return { reason: t('welcome.reach.domainProblemTooLong') }
  const long = domain.split('.').find((label) => label.length > 63)
  if (long)
    return {
      reason: t('welcome.reach.domainProblemLabelTooLong', {
        label: long.slice(0, 20),
      }),
    }
  return null
}

/** The DNS name each way in points: the wildcard, or the one app's name. */
export function recordName(choice: AccessChoice): string {
  if (choice.naming === 'per_app') return choice.domain
  return flatNames(choice) ? `*.${zoneOf(choice.domain)}` : `*.${choice.domain}`
}

/** What is wrong with the domain or name for this way in. */
export function nameProblem(
  choice: AccessChoice,
  t: TranslateFn = defaultT
): string | null {
  const problem = domainProblem(choice.domain, t)
  if (problem) {
    return choice.naming === 'per_app' && !choice.domain.trim()
      ? t('welcome.reach.nameProblemPerAppEmpty')
      : problem.reason
  }
  if (
    choice.way === 'tunnel' &&
    choice.naming === 'per_app' &&
    choice.domain.split('.').length >
      zoneOf(choice.domain).split('.').length + 1
  ) {
    const zone = zoneOf(choice.domain)
    const [first, ...rest] = choice.domain.split('.')
    const middle = rest.slice(0, rest.length - zone.split('.').length)
    return t('welcome.reach.nameProblemTunnelDepth', {
      zone,
      first,
      middle: middle.join('-'),
    })
  }
  return null
}

/** The Cloudflare token's permissions for each way in. Least privilege: DNS only, unless it runs a tunnel. */
export function tokenPermissions(way: WayIn): string[] {
  const dns = ['Zone · Zone · Read', 'Zone · DNS · Edit']
  return way === 'tunnel' ? [...dns, 'Account · Cloudflare Tunnel · Edit'] : dns
}

export function tokenProblem(
  token: string,
  t: TranslateFn = defaultT
): string | null {
  const trimmed = token.trim()
  if (!trimmed) return t('welcome.reach.tokenProblemEmpty')
  if (!/^[A-Za-z0-9_-]{40}$/.test(trimmed))
    return t('welcome.reach.tokenProblemFormat')
  return null
}

/** Every way in, public first; what fits the box best leads. */
export function allWays(
  facts: BoxFacts,
  t: TranslateFn = defaultT
): WayOption[] {
  return [...waysFor('public', facts, t), ...waysFor('private', facts, t)].sort(
    (a, b) =>
      Number(b.recommended && b.available) -
      Number(a.recommended && a.available)
  )
}

/** Everything wrong with the choice, in words. Empty when it can go ahead. */
export function accessProblems(
  choice: AccessChoice,
  facts: BoxFacts,
  t: TranslateFn = defaultT
): string[] {
  const problems: string[] = []
  const option = waysFor(choice.audience, facts, t).find(
    (o) => o.way === choice.way
  )
  if (!option) return [t('welcome.reach.problemPickWay')]
  if (!option.available)
    problems.push(
      option.note ??
        t('welcome.reach.problemOptionUnavailable', { label: option.label })
    )
  if (needsDomain(choice.way)) {
    const problem = nameProblem(choice, t)
    if (problem) problems.push(problem)
  }
  if (needsToken(choice.way)) {
    const problem = tokenProblem(choice.token, t)
    if (problem) problems.push(problem)
  }
  return problems
}

/** Where an app lands with this choice. */
export function appAddress(
  app: string,
  choice: AccessChoice | null,
  facts: BoxFacts
): string {
  const lan = (facts.lanIp ?? '127.0.0.1').replace(/\./g, '-')
  if (!choice) return `${app}.${lan}.sslip.io`
  if (choice.way === 'tailnet_name')
    return tailnetName(facts) ?? 'the tailnet name'
  if (choice.naming === 'per_app') return choice.domain
  if (flatNames(choice))
    return `${app}-${choice.domain.split('.')[0]}.${zoneOf(choice.domain)}`
  return `${app}.${choice.domain}`
}

/** Who can open an app, in one line. */
export function whoCanReach(
  choice: AccessChoice | null,
  facts: BoxFacts,
  t: TranslateFn = defaultT
): string {
  if (!choice)
    return t('welcome.reach.whoLocalOnly', {
      lanSuffix: facts.lanIp ? ` (${facts.lanIp})` : '',
    })
  if (choice.audience === 'public')
    return t('welcome.reach.audiencePublicLabel')
  if (choice.way === 'tailnet_domain' && facts.privateNetwork)
    return t('welcome.reach.whoPrivateNet', {
      admit: facts.privateNetwork.admit.join(', '),
    })
  return t('welcome.reach.whoTailnet')
}

export interface DnsRecord {
  type: string
  name: string
  value: string
  /** Who adds it: you at your DNS provider, or Temps through the token. */
  by: 'you' | 'temps'
}

export interface AccessPlan {
  who: string
  example: string
  records: DnsRecord[]
  you: string[]
  temps: string[]
  /** What it costs or exposes, said up front. */
  caveats: string[]
}

/**
 * What a private way in leaves as it was. It serves the names it sets up on
 * the private network only; every app still gets its generated addresses,
 * one per environment and one per deployment, which this step does not
 * change. They answer wherever this box answers from the internet.
 */
export function generatedAddressesCaveat(
  facts: BoxFacts,
  t: TranslateFn = defaultT
): string {
  const where =
    facts.inbound === false
      ? t('welcome.reach.generatedCaveatUnreachable')
      : t('welcome.reach.generatedCaveatPublic')
  return t('welcome.reach.generatedCaveatBase', { where })
}

export function accessPlan(
  choice: AccessChoice,
  facts: BoxFacts,
  t: TranslateFn = defaultT
): AccessPlan {
  const name = recordName(choice)
  const perApp = choice.naming === 'per_app'
  const zone = zoneOf(choice.domain)
  const base = {
    who: whoCanReach(choice, facts, t),
    example: appAddress('hello', choice, facts),
  }
  const eachNew = perApp ? [t('welcome.reach.planEachNewApp')] : []
  if (choice.way === 'direct') {
    return {
      ...base,
      records: [
        {
          // An IPv6 address is published in an AAAA record; an A record
          // holds IPv4 only, and DNS providers refuse anything else.
          type: facts.publicIp?.includes(':') ? 'AAAA' : 'A',
          name,
          value: facts.publicIp ?? t('welcome.reach.planPublicIpFallback'),
          by: 'you',
        },
      ],
      you: [
        perApp
          ? t('welcome.reach.planDirectYouPerApp')
          : t('welcome.reach.planDirectYouWildcard'),
        ...(facts.inbound === true
          ? []
          : [
              t('welcome.reach.planDirectYouPorts', {
                forward: facts.lanIp
                  ? t('welcome.reach.planDirectYouForward', {
                      lanIp: facts.lanIp,
                    })
                  : '',
              }),
            ]),
      ],
      temps: [
        perApp
          ? t('welcome.reach.planDirectTempsPerApp', { name })
          : t('welcome.reach.planDirectTempsWildcard', { name }),
        t('welcome.reach.planDirectTempsCert'),
      ],
      caveats: [...eachNew, t('welcome.reach.planDirectCaveatCt')],
    }
  }
  if (choice.way === 'tunnel') {
    return {
      ...base,
      records: [
        {
          type: 'CNAME',
          name,
          value: '<tunnel id>.cfargotunnel.com',
          by: 'temps',
        },
      ],
      you: [
        t('welcome.reach.planCfTokenYou', {
          scope: perApp ? t('welcome.reach.planZonesPerApp') : zone,
        }),
        t('welcome.reach.planTunnelYouPaste'),
      ],
      temps: [
        t('welcome.reach.planTunnelTempsCreate'),
        perApp
          ? t('welcome.reach.planTunnelTempsPointPerApp', { name })
          : t('welcome.reach.planTunnelTempsPointWildcard', { name }),
        t('welcome.reach.planTunnelTempsHttps'),
      ],
      caveats: [
        ...eachNew,
        t('welcome.reach.planTunnelCaveatPerm'),
        t('welcome.reach.planTunnelCaveatTraffic'),
        t('welcome.reach.planTunnelCaveatConsole'),
      ],
    }
  }
  if (choice.way === 'tailnet_domain') {
    return {
      ...base,
      records: [
        {
          type: facts.privateNetwork?.address.includes(':') ? 'AAAA' : 'A',
          name,
          value: facts.privateNetwork?.address ?? '',
          by: 'temps',
        },
      ],
      you: [
        t('welcome.reach.planCfTokenYou', {
          scope: perApp ? t('welcome.reach.planZonesPerApp') : zone,
        }),
        t('welcome.reach.planTailnetYouPaste'),
      ],
      temps: [
        t('welcome.reach.planTailnetTempsServe', {
          name,
          label: facts.privateNetwork?.label ?? '',
          address: facts.privateNetwork?.address ?? '',
          consented: facts.privateNetwork?.consented
            ? t('welcome.reach.planTailnetTempsConsented')
            : '',
        }),
        perApp
          ? t('welcome.reach.planTailnetTempsCertPerApp', { name })
          : t('welcome.reach.planTailnetTempsCertWildcard', { name }),
        t('welcome.reach.planTailnetTempsRefuse', {
          admit: facts.privateNetwork?.admit.join(', ') ?? '',
        }),
      ],
      caveats: [
        // Nothing moves a new app here by itself, and its generated
        // addresses keep serving it beside the private name.
        perApp
          ? t('welcome.reach.planTailnetCaveatAddPerApp')
          : t('welcome.reach.planTailnetCaveatAddWildcard', { name }),
        generatedAddressesCaveat(facts, t),
        ...eachNew,
        perApp
          ? t('welcome.reach.planTailnetCaveatRecordMany')
          : t('welcome.reach.planTailnetCaveatRecordOne'),
      ],
    }
  }
  return {
    ...base,
    records: [],
    you: [t('welcome.reach.planTailnetNameYou')],
    temps: [t('welcome.reach.planTailnetNameTemps', { example: base.example })],
    caveats: [
      t('welcome.reach.planTailnetNameCaveatOne'),
      generatedAddressesCaveat(facts, t),
      t('welcome.reach.planTailnetNameCaveatCt'),
    ],
  }
}

/** The step's one-line summary for the setup list. */
export function accessSummary(
  choice: AccessChoice | null,
  facts: BoxFacts
): string {
  if (!choice) return 'Later · this network only'
  const way =
    waysFor(choice.audience, facts).find((o) => o.way === choice.way)?.label ??
    choice.way
  if (choice.way === 'tailnet_name')
    return `Private · ${appAddress('', choice, facts)}`
  return `${choice.audience === 'public' ? 'Public' : 'Private'} · ${way} · ${choice.naming === 'per_app' ? 'a name per app' : appAddress('*', choice, facts)}`
}

/** Where the console itself is reached. A tunnel never carries it (ADR-107), so it stays on the network or tailnet. */
export function consoleOrigin(
  choice: AccessChoice | null,
  facts: BoxFacts,
  current: string
): string {
  if (
    choice &&
    choice.naming === 'wildcard' &&
    (choice.way === 'direct' || choice.way === 'tailnet_domain')
  )
    return `https://temps.${choice.domain}`
  const name = tailnetName(facts)
  if (name && choice?.way !== 'tailnet_name') return `https://${name}`
  return current
}

/** Starts on what fits the box best, so the common case is one click. */
export function initialChoice(facts: BoxFacts): AccessChoice {
  const ways = allWays(facts)
  const best = ways.find((w) => w.recommended && w.available) ?? ways[0]
  return {
    audience: best.audience,
    way: best.way,
    naming: best.way === 'tailnet_name' ? 'per_app' : 'wildcard',
    domain: '',
    token: '',
  }
}

/** One question per screen: who, how, then naming and domain if needed, then the token if needed, then the plan. */
export type AccessStage =
  'who' | 'way' | 'naming' | 'domain' | 'token' | 'confirm'

export function stagesFor(way: WayIn): AccessStage[] {
  return [
    'who',
    'way',
    ...(needsDomain(way) ? (['naming', 'domain'] as const) : []),
    ...(needsToken(way) ? (['token'] as const) : []),
    'confirm',
  ]
}

/** What stops this screen from moving on; only its own question counts. */
export function stageProblems(
  choice: AccessChoice,
  stage: AccessStage,
  facts: BoxFacts,
  t: TranslateFn = defaultT
): string[] {
  if (stage === 'naming') return []
  if (stage === 'who') {
    const status = audienceStatus(choice.audience, facts, t)
    return status.available
      ? []
      : [status.note ?? t('welcome.reach.problemNotAvailableOnBox')]
  }
  if (stage === 'way') {
    const option = allWays(facts, t).find((w) => w.way === choice.way)
    return option && !option.available
      ? [
          option.note ??
            t('welcome.reach.problemOptionUnavailable', {
              label: option.label,
            }),
        ]
      : []
  }
  if (stage === 'domain') {
    const problem = nameProblem(choice, t)
    return problem ? [problem] : []
  }
  if (stage === 'token') {
    const problem = tokenProblem(choice.token, t)
    return problem ? [problem] : []
  }
  return accessProblems(choice, facts, t)
}

/** The `default_reach` record the server stores for this choice. */
export function defaultReachFor(choice: AccessChoice): {
  audience: Audience
  way: WayIn
  naming: Naming
  domain: string | null
} {
  const naming = choice.way === 'tailnet_name' ? 'per_app' : choice.naming
  return {
    audience: choice.audience,
    way: choice.way,
    naming,
    domain:
      needsDomain(choice.way) && naming === 'wildcard'
        ? choice.domain.trim().toLowerCase()
        : null,
  }
}
