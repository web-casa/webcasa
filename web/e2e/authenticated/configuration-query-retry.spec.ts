// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type {
  AcmeOrderResponse,
  DnsProviderResponse,
  DomainResponse,
  ListRenewalAttemptsResponse,
} from '../../src/api/client'
import { expect, test } from '../fixtures'

const timestamp = '2026-01-01T00:00:00Z'

test('Retry DNS providers restores the configured provider and clears the lookup error', async ({
  page,
  consoleErrors,
  httpFailures,
}) => {
  const domain: DomainResponse = {
    id: 42,
    domain: 'app.example.test',
    status: 'pending',
    verification_method: 'dns-01',
    is_wildcard: false,
    created_at: timestamp,
    updated_at: timestamp,
  }
  const order: AcmeOrderResponse = {
    id: 43,
    domain_id: domain.id,
    status: 'pending',
    identifiers: [],
    authorizations: {
      challenge_type: 'dns-01',
      dns_txt_records: [
        { name: '_acme-challenge.app.example.test', value: 'challenge-value' },
      ],
    },
    order_url: 'https://acme.example.test/order/43',
    email: 'operator@example.test',
    created_at: domain.created_at,
    updated_at: domain.updated_at,
  }
  const provider: DnsProviderResponse = {
    id: 44,
    name: 'Configured DNS',
    provider_type: 'cloudflare',
    credentials: {},
    flat_hostnames_supported: true,
    is_active: true,
    created_at: timestamp,
    updated_at: timestamp,
  }
  await page.route(/\/api\/domains\/42$/, (route) =>
    route.fulfill({ json: domain })
  )
  await page.route(/\/api\/domains\/42\/order$/, (route) =>
    route.fulfill({ json: { order, reason: null } })
  )
  const renewalHistory: ListRenewalAttemptsResponse = {
    attempts: [],
    page: 1,
    page_size: 10,
    total: 0,
  }
  await page.route(
    /\/api\/domains\/app\.example\.test\/renewal-attempts(?:\?.*)?$/,
    (route) => route.fulfill({ json: renewalHistory })
  )
  await page.route(
    /\/api\/projects\/custom-domains\/by-host\/app\.example\.test$/,
    (route) => route.fulfill({ json: { custom_domain: null } })
  )
  let requests = 0
  let recover = false
  await page.route(/\/api\/dns-providers(?:\?.*)?$/, async (route) => {
    requests += 1
    await route.fulfill(
      recover
        ? { json: [provider] }
        : {
            status: 503,
            json: {
              title: 'Service Unavailable',
              detail: 'Temporary provider lookup failure',
            },
          }
    )
  })

  await page.goto('/domains/42')
  await expect(
    page.getByRole('heading', { name: domain.domain, exact: true })
  ).toBeVisible({ timeout: 60_000 })
  const retry = page.getByRole('button', {
    name: 'Retry DNS providers',
    exact: true,
  })
  await expect(
    page.getByRole('alert').filter({ hasText: 'Could not load DNS providers' })
  ).toBeVisible({ timeout: 30_000 })
  await expect(retry).toHaveAttribute('aria-disabled', 'false')
  await expect(
    page.getByText('Value: challenge-value', { exact: true })
  ).toBeVisible()
  const beforeRetry = requests
  expect(beforeRetry).toBeGreaterThan(0)

  recover = true
  await retry.click()

  const select = page
    .getByRole('combobox')
    .filter({ hasText: 'Select provider' })
  await expect(select).toBeVisible()
  await expect(retry).toHaveCount(0)
  await expect(
    page.getByRole('alert').filter({ hasText: 'Could not load DNS providers' })
  ).toHaveCount(0)
  await select.click()
  await page
    .getByRole('option', { name: 'Configured DNS (cloudflare)', exact: true })
    .click()
  await expect(page.getByRole('combobox')).toContainText('Configured DNS')
  await expect(
    page.getByRole('button', { name: 'Auto-create', exact: true })
  ).toBeVisible()
  await expect.poll(() => requests).toBeGreaterThan(beforeRetry)
  expect(
    httpFailures.filter(
      (failure) =>
        !(
          failure.startsWith('503 ') &&
          /\/api\/dns-providers(?:\?.*)?$/.test(failure)
        )
    )
  ).toEqual([])
  expect(consoleErrors).toEqual([])
})
