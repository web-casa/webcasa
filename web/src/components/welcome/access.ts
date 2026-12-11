// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * How visitors reach apps on this Web.Casa 2.0 server:
 * - Public direct HTTPS (`direct`): built-in Pingora reverse proxy on ports
 *   80 and 443 with automatic Let's Encrypt ACME HTTP-01 / DNS-01 wildcard
 *   certificates.
 * - Local / LAN access for now (`local_later`): defer setting a public domain
 *   during initial setup; operators can configure domains and DNS-01 wildcard
 *   certificates anytime under Domains settings.
 *
 * Pure: the facts come from `GET /platform/host-facts`.
 */

import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, vars) => translate('en', key, vars)

export type Audience = 'public'
export type WayIn = 'direct'
export type ReachMode = 'direct' | 'local_later'
export type Naming = 'wildcard' | 'per_app'

/** What Web.Casa read about the machine before asking anything. */
export interface BoxFacts {
  publicIp: string | null
  /** Whether ports 80 and 443 answer from the internet; `null` when not checked. */
  inbound: boolean | null
  lanIp: string | null
}

/** The subset of `HostFacts` the access step reads. */
export interface HostFactsLike {
  public_ip?: string | null
  lan_ip?: string | null
  inbound: { checked: boolean; reachable?: boolean | null }
}

export function factsFromHost(host: HostFactsLike): BoxFacts {
  return {
    publicIp: host.public_ip ?? null,
    lanIp: host.lan_ip ?? null,
    inbound: host.inbound.checked ? (host.inbound.reachable ?? null) : null,
  }
}

export interface AccessChoice {
  audience: Audience
  mode: ReachMode
  way: WayIn
  naming: Naming
  /** With a wildcard, the base domain (apps.example.com); per app, the first app's full name. */
  domain: string
}

export interface ReachModeOption {
  mode: ReachMode
  label: string
  detail: string
  available: boolean
  recommended: boolean
  note?: string
}

export function reachModesFor(
  facts: BoxFacts,
  t: TranslateFn = defaultT
): ReachModeOption[] {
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
      mode: 'direct',
      label: t('welcome.reach.wayDirectLabel'),
      detail: t('welcome.reach.wayDirectDetail', { ip }),
      available: true,
      recommended: facts.inbound !== false,
      note: directNote,
    },
    {
      mode: 'local_later',
      label: t('welcome.reach.modeLocalLabel'),
      detail: t('welcome.reach.modeLocalDetail'),
      available: true,
      recommended: facts.inbound === false,
      note: facts.lanIp
        ? t('welcome.reach.modeLocalLanNote', { lanIp: facts.lanIp })
        : undefined,
    },
  ]
}

/**
 * Public suffixes of two labels, under which anyone registers a domain: under
 * them the zone is the last three labels (example.co.uk), never the suffix
 * itself (co.uk).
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

/** The registrable domain: the last two labels, or three under a two-label public suffix. */
export function zoneOf(domain: string): string {
  const labels = domain.split('.')
  const lastTwo = labels.slice(-2).join('.')
  if (labels.length > 2 && TWO_LABEL_SUFFIXES.has(lastTwo.toLowerCase())) {
    return labels.slice(-3).join('.')
  }
  return lastTwo
}

/** The two ways to name apps on direct public HTTPS. */
export function namingsFor(
  t: TranslateFn = defaultT
): Array<{ id: Naming; label: string; detail: string; example: string }> {
  return [
    {
      id: 'wildcard',
      label: t('welcome.reach.namingWildcardLabel'),
      detail: t('welcome.reach.namingWildcardDetailDirect'),
      example: 'shop.apps.example.com, panel.apps.example.com',
    },
    {
      id: 'per_app',
      label: t('welcome.reach.namingPerAppLabel'),
      detail: t('welcome.reach.namingPerAppDetailDirect'),
      example: 'shop.com, api.example.org',
    },
  ]
}

export function domainField(
  choice: Pick<AccessChoice, 'naming'>,
  t: TranslateFn = defaultT
): {
  label: string
  placeholder: string
} {
  if (choice.naming === 'per_app') {
    return {
      label: t('welcome.reach.domainFieldPerApp'),
      placeholder: 'hello.example.com',
    }
  }
  return {
    label: t('welcome.reach.domainFieldGeneric'),
    placeholder: 'apps.example.com',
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

/** The DNS name to point at this server: the wildcard, or the single app's hostname. */
export function recordName(
  choice: Pick<AccessChoice, 'naming' | 'domain'>
): string {
  const clean = choice.domain.trim().toLowerCase()
  if (choice.naming === 'per_app') return clean
  return `*.${clean}`
}

/** What is wrong with the domain or name. */
export function nameProblem(
  choice: Pick<AccessChoice, 'naming' | 'domain'>,
  t: TranslateFn = defaultT
): string | null {
  const problem = domainProblem(choice.domain, t)
  if (problem) {
    return choice.naming === 'per_app' && !choice.domain.trim()
      ? t('welcome.reach.nameProblemPerAppEmpty')
      : problem.reason
  }
  return null
}

/** Everything wrong with the choice, in words. Empty when it can go ahead. */
export function accessProblems(
  choice: AccessChoice,
  t: TranslateFn = defaultT
): string[] {
  if (choice.mode === 'local_later') return []
  const problem = nameProblem(choice, t)
  return problem ? [problem] : []
}

/** Where an app lands with this choice. */
export function appAddress(
  app: string,
  choice: Pick<AccessChoice, 'mode' | 'naming' | 'domain'> | null,
  facts: BoxFacts
): string {
  const lan = (facts.lanIp ?? '127.0.0.1').replace(/\./g, '-')
  if (!choice || choice.mode === 'local_later') {
    return `${app}.${lan}.sslip.io`
  }
  const clean = choice.domain.trim().toLowerCase()
  if (choice.naming === 'per_app') return clean
  return `${app}.${clean}`
}

/** Who can open an app, in one line. */
export function whoCanReach(
  choice: Pick<AccessChoice, 'mode'> | null,
  facts: BoxFacts,
  t: TranslateFn = defaultT
): string {
  if (!choice || choice.mode === 'local_later') {
    return t('welcome.reach.whoLocalOnly', {
      lanSuffix: facts.lanIp ? ` (${facts.lanIp})` : '',
    })
  }
  return t('welcome.reach.audiencePublicLabel')
}

export interface DnsRecord {
  type: string
  name: string
  value: string
  by: 'you' | 'temps'
}

export interface AccessPlan {
  who: string
  example: string
  consoleUrl: string | null
  records: DnsRecord[]
  you: string[]
  temps: string[]
  caveats: string[]
}

export function accessPlan(
  choice: AccessChoice,
  facts: BoxFacts,
  t: TranslateFn = defaultT
): AccessPlan {
  const name = recordName(choice)
  const perApp = choice.naming === 'per_app'
  const eachNew = perApp ? [t('welcome.reach.planEachNewApp')] : []
  const suggestedConsole =
    choice.mode === 'direct' && !perApp && choice.domain.trim()
      ? consoleOrigin(choice, facts, '')
      : null

  return {
    who: whoCanReach(choice, facts, t),
    example: appAddress('hello', choice, facts),
    consoleUrl: suggestedConsole || null,
    records: [
      {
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

/** The step's one-line summary for the setup list. */
export function accessSummary(
  choice: AccessChoice | null,
  facts: BoxFacts,
  t: TranslateFn = defaultT
): string {
  if (!choice || choice.mode === 'local_later') {
    return 'Later · local / LAN access only'
  }
  const wayLabel = t('welcome.reach.wayDirectLabel')
  return `Public · ${wayLabel} · ${
    choice.naming === 'per_app'
      ? 'a name per app'
      : appAddress('*', choice, facts)
  }`
}

/** Where the console itself is suggested to be reached under a wildcard domain. */
export function consoleOrigin(
  choice: Pick<AccessChoice, 'mode' | 'way' | 'naming' | 'domain'> | null,
  _facts: BoxFacts,
  current: string
): string {
  if (
    choice &&
    choice.mode === 'direct' &&
    choice.way === 'direct' &&
    choice.naming === 'wildcard' &&
    choice.domain.trim()
  ) {
    return `https://panel.${choice.domain.trim().toLowerCase()}`
  }
  return current
}

/** Starts on what fits the machine best: direct HTTPS unless inbound probe proved unreachable. */
export function initialChoice(facts: BoxFacts): AccessChoice {
  const mode: ReachMode = facts.inbound === false ? 'local_later' : 'direct'
  return {
    audience: 'public',
    mode,
    way: 'direct',
    naming: 'wildcard',
    domain: '',
  }
}

export type AccessStage = 'way' | 'naming' | 'domain' | 'confirm'

export function stagesFor(mode: ReachMode): AccessStage[] {
  if (mode === 'local_later') return ['way']
  return ['way', 'naming', 'domain', 'confirm']
}

/** What stops this screen from moving on; only its own question counts. */
export function stageProblems(
  choice: AccessChoice,
  stage: AccessStage,
  t: TranslateFn = defaultT
): string[] {
  if (stage === 'way' || stage === 'naming') return []
  if (stage === 'domain') {
    const problem = nameProblem(choice, t)
    return problem ? [problem] : []
  }
  return accessProblems(choice, t)
}

/** The `default_reach` record the server stores for a direct public HTTPS choice. */
export function defaultReachFor(
  choice: Pick<AccessChoice, 'naming' | 'domain'>
): {
  audience: Audience
  way: WayIn
  naming: Naming
  domain: string | null
} {
  return {
    audience: 'public',
    way: 'direct',
    naming: choice.naming,
    domain:
      choice.naming === 'wildcard' ? choice.domain.trim().toLowerCase() : null,
  }
}
