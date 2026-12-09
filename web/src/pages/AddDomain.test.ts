// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, it } from 'bun:test'
import {
  buildDnsRecordGuidance,
  matchAutoManagedDnsProvider,
  normalizeBaseDomain,
  type DnsProviderWithZones,
} from './AddDomain'

describe('AddDomain DNS provider matching & guidance', () => {
  const entries: DnsProviderWithZones[] = [
    {
      provider: {
        id: 1,
        name: 'Cloudflare Main',
        provider_type: 'cloudflare',
        is_active: true,
      },
      domains: [
        { domain: 'example.com', auto_manage: true, verified: true },
        { domain: 'unverified.org', auto_manage: true, verified: false },
        { domain: 'readonly.org', auto_manage: false, verified: true },
      ],
    },
    {
      provider: {
        id: 2,
        name: 'Route53 Subzone',
        provider_type: 'route53',
        is_active: true,
      },
      domains: [
        { domain: 'eu.example.com', auto_manage: true, verified: true },
      ],
    },
    {
      provider: {
        id: 3,
        name: 'Manual DNS',
        provider_type: 'manual',
        is_active: true,
      },
      domains: [{ domain: 'manual.test', auto_manage: true, verified: true }],
    },
    {
      provider: {
        id: 4,
        name: 'Disabled CF',
        provider_type: 'cloudflare',
        is_active: false,
      },
      domains: [{ domain: 'disabled.test', auto_manage: true, verified: true }],
    },
  ]

  it('normalizes wildcard and trailing-dot domains', () => {
    expect(normalizeBaseDomain('  *.App.Example.COM. ')).toBe(
      'app.example.com'
    )
  })

  it('matches the most specific active verified auto-managed zone and flags equal-specificity ambiguity', () => {
    expect(matchAutoManagedDnsProvider('example.com', entries)).toEqual({
      kind: 'matched',
      providerName: 'Cloudflare Main',
    })
    expect(matchAutoManagedDnsProvider('*.example.com', entries)).toEqual({
      kind: 'matched',
      providerName: 'Cloudflare Main',
    })
    expect(matchAutoManagedDnsProvider('api.eu.example.com', entries)).toEqual({
      kind: 'matched',
      providerName: 'Route53 Subzone',
    })
    // Equal-specificity duplicate zones must be flagged as ambiguous rather than picking the first.
    const ambiguousEntries: DnsProviderWithZones[] = [
      ...entries,
      {
        provider: {
          id: 5,
          name: 'DigitalOcean Duplicate',
          provider_type: 'digitalocean',
          is_active: true,
        },
        domains: [{ domain: 'example.com', auto_manage: true, verified: true }],
      },
    ]
    expect(matchAutoManagedDnsProvider('app.example.com', ambiguousEntries)).toEqual({
      kind: 'ambiguous',
      providerNames: ['Cloudflare Main', 'DigitalOcean Duplicate'],
    })
    // Must not match unverified, non-auto-manage, manual, or inactive providers.
    expect(matchAutoManagedDnsProvider('app.unverified.org', entries)).toEqual({
      kind: 'none',
    })
    expect(matchAutoManagedDnsProvider('app.readonly.org', entries)).toEqual({
      kind: 'none',
    })
    expect(matchAutoManagedDnsProvider('app.manual.test', entries)).toEqual({
      kind: 'none',
    })
    expect(matchAutoManagedDnsProvider('app.disabled.test', entries)).toEqual({
      kind: 'none',
    })
    expect(matchAutoManagedDnsProvider('notexample.com', entries)).toEqual({
      kind: 'none',
    })
  })

  it('builds honest HTTP-01 and DNS-01 guidance without fabricating IPs or TXT tokens', () => {
    expect(buildDnsRecordGuidance('example.com', 'http-01')).toEqual({
      recordType: 'A',
      recordName: 'example.com',
      isWildcard: false,
    })
    expect(buildDnsRecordGuidance('app.example.com', 'http-01')).toEqual({
      recordType: 'A / CNAME',
      recordName: 'app.example.com',
      isWildcard: false,
    })
    expect(buildDnsRecordGuidance('*.example.com', 'dns-01')).toEqual({
      recordType: 'TXT',
      recordName: '_acme-challenge.example.com',
      isWildcard: true,
    })
    expect(buildDnsRecordGuidance('api.example.com', 'dns-01')).toEqual({
      recordType: 'TXT',
      recordName: '_acme-challenge.api.example.com',
      isWildcard: false,
    })
    expect(buildDnsRecordGuidance('example.com', 'tunnel:3')).toBeNull()
  })
})
