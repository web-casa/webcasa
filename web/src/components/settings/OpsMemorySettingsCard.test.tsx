// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test, afterEach } from 'bun:test'
import { cleanup, render, waitFor } from '@testing-library/react'
import { OpsMemorySettingsCard } from './OpsMemorySettingsCard'

const originalFetch = globalThis.fetch

afterEach(() => {
  cleanup()
  globalThis.fetch = originalFetch
})

describe('OpsMemorySettingsCard', () => {
  test('renders local vector space capability and escapes untrusted memory HTML as plain text', async () => {
    const xssTitle = '<img src=x onerror=alert(1)>'
    const xssContent = '<script>window.__pwned = true</script>Runbook body'

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('/api/ops-memory/capability')) {
        return new Response(
          JSON.stringify({
            configured: true,
            mode: 'local_hash_384',
            active_embedding_space: 'local_hash_v1',
            total_memories: 1,
            out_of_space_memories: 0,
            reason: null,
            setup_path: null,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      }
      if (url.includes('/api/ops-memory/embedding-settings')) {
        return new Response(
          JSON.stringify({
            enabled: false,
            provider_base_url: null,
            model: null,
            has_api_key: false,
            dimensions: 384,
            consent_acknowledged: false,
            consent_valid_for_target: false,
            active_embedding_space: 'local_hash_v1',
            updated_at: null,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      }
      if (url.includes('/api/ops-memory?')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 1,
                project_id: null,
                category: 'runbook',
                title: xssTitle,
                content: xssContent,
                embedding_space: 'local_hash_v1',
                created_at: '2026-12-04T00:00:00Z',
                updated_at: '2026-12-04T00:00:00Z',
              },
            ],
            total: 1,
            page: 1,
            page_size: 10,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      }
      return new Response('{}', { status: 404 })
    }) as typeof fetch

    const { container, findByText } = render(<OpsMemorySettingsCard />)

    await findByText('local_hash_v1')
    await waitFor(() => {
      expect(container.textContent).toContain(xssTitle)
      expect(container.textContent).toContain(xssContent)
    })

    // XSS guard: untrusted memory text must NEVER create script or img DOM elements.
    expect(container.querySelectorAll('script').length).toBe(0)
    expect(container.querySelectorAll('img').length).toBe(0)
  })
})
