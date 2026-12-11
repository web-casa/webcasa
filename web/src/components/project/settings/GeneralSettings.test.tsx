// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import type { ProjectResponse, UserResponse } from '@/api/client'
import { AuthContext } from '@/contexts/AuthContext-shared'
import { GeneralSettings } from './GeneralSettings'

const project = {
  id: 7,
  name: 'Sample App',
  slug: 'sample-app',
  main_branch: 'main',
  source_type: 'git',
  cross_project_trace_sharing: true,
  error_source_context_enabled: false,
  serves_own_temps_api: false,
} as unknown as ProjectResponse

function render(role?: string): string {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <AuthContext.Provider
        value={
          role === undefined
            ? undefined
            : {
                user: { id: 1, role } as unknown as UserResponse,
                isLoading: false,
                error: null,
                logout: async () => {},
                refetch: () => {},
              }
        }
      >
        <MemoryRouter>
          <GeneralSettings project={project} refetch={() => undefined} />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>
  )
}

/** Visible text of the `<label for="id">` that points at `id`, if any. */
function labelFor(markup: string, id: string): string | undefined {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(
    `<label[^>]*\\bfor="${escaped}"[^>]*>([\\s\\S]*?)</label>`
  ).exec(markup)
  if (!match) return undefined
  return match[1]
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** The tag that carries `name="..."`, as an attribute map. */
function inputNamed(
  markup: string,
  name: string
): Record<string, string> | undefined {
  const tag = new RegExp(`<input\\b[^>]*\\bname="${name}"[^>]*>`).exec(markup)
  if (!tag) return undefined
  const attrs: Record<string, string> = {}
  for (const [, key, value] of tag[0].matchAll(/([\w:-]+)="([^"]*)"/g)) {
    attrs[key] = value
  }
  return attrs
}

test('service name and slug inputs are named by their visible labels', () => {
  const markup = render()

  const nameInput = inputNamed(markup, 'name')
  const slugInput = inputNamed(markup, 'slug')
  expect(nameInput?.id).toBeTruthy()
  expect(slugInput?.id).toBeTruthy()
  expect(nameInput?.id).not.toEqual(slugInput?.id)

  // getByLabelText resolves exactly this: label[for] -> control#id.
  expect(labelFor(markup, nameInput?.id ?? '')).toBe('Service name')
  expect(labelFor(markup, slugInput?.id ?? '')).toBe('Service slug')
})

test('removed telemetry switches and OpenTelemetry hints do not appear', () => {
  const markup = render()

  for (const removedId of [
    'performance-metrics',
    'session-recording',
    'cross-project-trace-sharing',
    'error-source-context',
    'serves-own-temps-api',
  ]) {
    expect(markup).not.toContain(`id="${removedId}"`)
  }
  expect(markup).not.toContain('OpenTelemetry')
})

/** The tag of the "Delete service" button. */
function deleteButton(markup: string): string | undefined {
  return /<button\b[^>]*>(?:(?!<\/button>)[\s\S])*Delete service<\/button>/.exec(
    markup
  )?.[0]
}

test('an admin can delete the service and sees no restriction note', () => {
  const markup = render('admin')
  expect(deleteButton(markup)).toBeTruthy()
  expect(deleteButton(markup)).not.toContain('disabled=""')
  expect(markup).not.toContain('data-admin-only-note')
})

test.each(['user', 'reader', 'platform_admin'])(
  'a %s cannot delete the service and is told why before typing anything',
  (role) => {
    const markup = render(role)
    expect(deleteButton(markup)).toContain('disabled=""')
    expect(markup).toContain('data-admin-only-note')
    expect(markup).toContain('Only administrators can delete a service.')
    expect(markup).toContain(`Your role is &quot;${role}&quot;.`)
  }
)

test('the delete button stays disabled while the session is unknown', () => {
  expect(deleteButton(render())).toContain('disabled=""')
})
