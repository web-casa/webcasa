// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react'
import {
  adminListNodesOptions,
  getServiceTypeParametersOptions,
  nodeCapabilityGetOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { client } from '@/api/client/client.gen'
import type { ExternalServiceInfo } from '@/api/client/types.gen'
import { I18nProvider, LOCALE_STORAGE_KEY } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { CreateServiceForm } from './CreateServiceForm'
import { EditServiceForm } from './EditServiceForm'
import {
  buildCreateParamDefaults,
  buildEditParamDefaults,
  buildServiceParamZodSchema,
  extractServiceParamFields,
  serializeCreateServiceParameters,
  serializeEditServiceParameters,
} from './service-form-params'

installBrowserWindow()

const spies: Array<{ mockRestore: () => void }> = []

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  while (spies.length > 0) {
    spies.pop()?.mockRestore()
  }
})

const SAMPLE_MYSQL_SERVICE: ExternalServiceInfo = {
  id: 77,
  name: 'app-mysql',
  service_type: 'mysql',
  status: 'running',
  topology: 'standalone',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  })
}

function seedCreateQueries(queryClient: QueryClient, schema: unknown) {
  queryClient.setQueryData(
    getServiceTypeParametersOptions({
      path: { service_type: 'mysql' },
    }).queryKey,
    schema
  )
  queryClient.setQueryData(adminListNodesOptions().queryKey, {
    nodes: [],
    total: 0,
  })
  queryClient.setQueryData(nodeCapabilityGetOptions().queryKey, {
    active_worker_nodes: 0,
    can_manage_nodes: true,
    local_workloads: true,
    schedulable: true,
    setup_path: '/settings/nodes',
  })
}

describe('service-form-params pure helpers', () => {
  test('extracts boolean types without stringifying defaults', () => {
    const fields = extractServiceParamFields({
      type: 'object',
      required: ['flag_req'],
      properties: {
        flag_req: { type: 'boolean', default: false },
        flag_opt_true: { type: ['boolean', 'null'], default: true },
        flag_unset: { type: 'boolean' },
        port: { type: 'integer', default: 3306 },
      },
    })

    expect(fields).toEqual([
      {
        name: 'flag_req',
        description: '',
        default_value: undefined,
        default_boolean: false,
        required: true,
        encrypted: false,
        validation_pattern: undefined,
        enum_values: undefined,
        type: 'boolean',
        x_editable: true,
      },
      {
        name: 'flag_opt_true',
        description: '',
        default_value: undefined,
        default_boolean: true,
        required: false,
        encrypted: false,
        validation_pattern: undefined,
        enum_values: undefined,
        type: 'boolean',
        x_editable: true,
      },
      {
        name: 'flag_unset',
        description: '',
        default_value: undefined,
        default_boolean: undefined,
        required: false,
        encrypted: false,
        validation_pattern: undefined,
        enum_values: undefined,
        type: 'boolean',
        x_editable: true,
      },
      {
        name: 'port',
        description: '',
        default_value: '3306',
        default_boolean: undefined,
        required: false,
        encrypted: false,
        validation_pattern: undefined,
        enum_values: undefined,
        type: 'number',
        x_editable: true,
      },
    ])

    const zodShape = buildServiceParamZodSchema(fields, {
      invalidFormat: (f) => `invalid:${f}`,
      fieldRequired: (f) => `required:${f}`,
    })
    expect(zodShape.flag_req.safeParse(false).success).toBe(true)
    expect(zodShape.flag_req.safeParse(true).success).toBe(true)
    expect(zodShape.flag_req.safeParse(undefined).success).toBe(false)
    expect(zodShape.flag_req.safeParse('false').success).toBe(false)
    expect(zodShape.flag_unset.safeParse(undefined).success).toBe(true)
    expect(zodShape.flag_unset.safeParse(false).success).toBe(true)

    expect(buildCreateParamDefaults(fields!)).toEqual({
      flag_req: false,
      flag_opt_true: true,
      flag_unset: undefined,
      port: '3306',
    })
    expect(
      buildEditParamDefaults(fields!, {
        flag_req: false,
        flag_opt_true: true,
      })
    ).toEqual({
      flag_req: false,
      flag_opt_true: true,
      flag_unset: undefined,
      port: '',
    })

    // Also accepts stringified "true" / "false" values from OpenAPI payloads.
    expect(
      buildEditParamDefaults(fields!, {
        flag_req: 'false',
        flag_opt_true: 'TRUE',
        flag_unset: 'invalid',
      })
    ).toEqual({
      flag_req: false,
      flag_opt_true: true,
      flag_unset: undefined,
      port: '',
    })
  })

  test('strictly distinguishes false, undefined, and unmodified in serialization', () => {
    const fields = extractServiceParamFields({
      properties: {
        a: { type: 'boolean' },
        b: { type: 'boolean' },
        c: { type: 'boolean' },
        d: { type: 'boolean' },
      },
    })!

    expect(
      serializeCreateServiceParameters(fields, {
        a: false,
        b: true,
        c: undefined,
        d: 'false',
      })
    ).toEqual({ a: false, b: true })

    const dirty = new Set(['a', 'b', 'c'])
    expect(
      serializeEditServiceParameters(
        fields,
        { a: false, b: true, c: undefined, d: false },
        (name) => dirty.has(name)
      )
    ).toEqual({ a: false, b: true })
  })
})

describe('CreateServiceForm & EditServiceForm boolean tri-state end-to-end', () => {
  test('CreateServiceForm renders tri-state controls, sets false in one click, clears removed defaults on refresh, and preserves dirty edits', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const queryClient = makeQueryClient()
    const schema = {
      type: 'object',
      properties: {
        enable_tls: {
          type: 'boolean',
          default: false,
          description: 'Enable optional TLS flag',
        },
        auto_compact: {
          type: 'boolean',
          default: true,
          description: 'Compact automatically',
        },
        stale_default_flag: {
          type: 'boolean',
          default: true,
          description: 'Flag whose default disappears on refresh',
        },
        optional_flag: {
          type: 'boolean',
          description: 'Unset optional flag',
        },
      },
    }
    seedCreateQueries(queryClient, schema)

    let submittedBody: unknown
    spies.push(
      spyOn(client, 'post').mockImplementationOnce(async (opts: any) => {
        submittedBody = opts.body
        return {
          data: { id: 1, name: 'bool-svc', service_type: 'mysql' },
          response: new Response(null, { status: 201 }),
        } as any
      })
    )

    const view = render(
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <CreateServiceForm
            serviceType="mysql"
            onCancel={() => {}}
            onSuccess={() => {}}
          />
        </I18nProvider>
      </QueryClientProvider>
    )

    const nameInput = (await view.findByPlaceholderText(
      'my-mysql'
    )) as HTMLInputElement
    const tlsGroup = view.getByRole('group', { name: 'enable_tls' })
    const compactGroup = view.getByRole('group', { name: 'auto_compact' })
    const staleGroup = view.getByRole('group', { name: 'stale_default_flag' })
    const optionalGroup = view.getByRole('group', { name: 'optional_flag' })

    expect(
      within(tlsGroup).getByRole('button', { name: 'Off' }).getAttribute('aria-pressed')
    ).toBe('true')
    expect(
      within(compactGroup).getByRole('button', { name: 'On' }).getAttribute('aria-pressed')
    ).toBe('true')
    expect(
      within(staleGroup).getByRole('button', { name: 'On' }).getAttribute('aria-pressed')
    ).toBe('true')
    expect(
      within(optionalGroup)
        .getByRole('button', { name: 'Default' })
        .getAttribute('aria-pressed')
    ).toBe('true')
    expect(view.container.textContent).toContain('Unset (uses server default)')

    // Click Off on auto_compact directly (true -> false) and leave optional_flag at Default.
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'bool-svc' } })
      fireEvent.click(within(compactGroup).getByRole('button', { name: 'Off' }))
    })

    // Simulate async schema refresh:
    // - auto_compact stays dirty `false`
    // - stale_default_flag loses its default `true` and must clear to Default (`undefined`)
    await act(async () => {
      queryClient.setQueryData(
        getServiceTypeParametersOptions({
          path: { service_type: 'mysql' },
        }).queryKey,
        {
          ...schema,
          properties: {
            ...schema.properties,
            auto_compact: {
              type: 'boolean',
              default: true,
              description: 'Refreshed description',
            },
            stale_default_flag: {
              type: 'boolean',
              description: 'Flag default cleared',
            },
          },
        }
      )
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('Refreshed description')
    })
    expect(
      within(compactGroup).getByRole('button', { name: 'Off' }).getAttribute('aria-pressed')
    ).toBe('true')
    expect(
      within(staleGroup)
        .getByRole('button', { name: 'Default' })
        .getAttribute('aria-pressed')
    ).toBe('true')

    const submitButton = view.getByRole('button', { name: 'Create database' })
    await waitFor(() => {
      expect(submitButton.hasAttribute('disabled')).toBe(false)
    })

    await act(async () => {
      fireEvent.click(submitButton)
    })

    await waitFor(() => {
      expect(submittedBody).toBeDefined()
    })

    expect((submittedBody as { parameters: Record<string, unknown> }).parameters).toEqual({
      enable_tls: false,
      auto_compact: false,
    })
  })

  test('EditServiceForm supports one-click Off when unset with default=true, parses string booleans, clears removed defaults, and omits unmodified booleans', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const queryClient = makeQueryClient()
    const schema = {
      type: 'object',
      properties: {
        strict_mode: {
          type: 'boolean',
          description: 'Strict SQL mode',
        },
        unset_default_true: {
          type: 'boolean',
          default: true,
          description: 'Unset boolean defaulting to true',
        },
        stale_true: {
          type: 'boolean',
          description: 'Initially true, later absent',
        },
        untouched_false: {
          type: 'boolean',
          description: 'Already false and untouched',
        },
      },
    }
    queryClient.setQueryData(
      getServiceTypeParametersOptions({
        path: { service_type: 'mysql' },
      }).queryKey,
      schema
    )

    let submittedBody: unknown
    spies.push(
      spyOn(client, 'put').mockImplementationOnce(async (opts: any) => {
        submittedBody = opts.body
        return {
          data: SAMPLE_MYSQL_SERVICE,
          response: new Response(null, { status: 200 }),
        } as any
      })
    )

    const view = render(
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <EditServiceForm
            service={SAMPLE_MYSQL_SERVICE}
            currentParameters={{
              strict_mode: 'true',
              stale_true: true,
              untouched_false: 'false',
            }}
            onCancel={() => {}}
            onSuccess={() => {}}
          />
        </I18nProvider>
      </QueryClientProvider>
    )

    const strictGroup = await view.findByRole('group', { name: 'strict_mode' })
    const unsetDefaultTrueGroup = view.getByRole('group', {
      name: 'unset_default_true',
    })
    const staleGroup = view.getByRole('group', { name: 'stale_true' })
    const untouchedGroup = view.getByRole('group', { name: 'untouched_false' })

    expect(
      within(strictGroup).getByRole('button', { name: 'On' }).getAttribute('aria-pressed')
    ).toBe('true')
    expect(
      within(unsetDefaultTrueGroup)
        .getByRole('button', { name: 'Default' })
        .getAttribute('aria-pressed')
    ).toBe('true')
    expect(view.container.textContent).toContain('Default: On')
    expect(
      within(staleGroup).getByRole('button', { name: 'On' }).getAttribute('aria-pressed')
    ).toBe('true')
    expect(
      within(untouchedGroup)
        .getByRole('button', { name: 'Off' })
        .getAttribute('aria-pressed')
    ).toBe('true')

    // Click Off directly on unset_default_true (undefined -> false) in a single click!
    // Click Off on strict_mode (true -> false).
    await act(async () => {
      fireEvent.click(
        within(unsetDefaultTrueGroup).getByRole('button', { name: 'Off' })
      )
      fireEvent.click(within(strictGroup).getByRole('button', { name: 'Off' }))
    })
    expect(
      within(unsetDefaultTrueGroup)
        .getByRole('button', { name: 'Off' })
        .getAttribute('aria-pressed')
    ).toBe('true')
    expect(
      within(strictGroup).getByRole('button', { name: 'Off' }).getAttribute('aria-pressed')
    ).toBe('true')

    // Re-render with stale_true removed from currentParameters:
    // dirty strict_mode and unset_default_true must stay `false`,
    // clean stale_true must clear back to `Default`.
    view.rerender(
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <EditServiceForm
            service={SAMPLE_MYSQL_SERVICE}
            currentParameters={{
              strict_mode: 'true',
              untouched_false: 'false',
            }}
            onCancel={() => {}}
            onSuccess={() => {}}
          />
        </I18nProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(
        within(staleGroup)
          .getByRole('button', { name: 'Default' })
          .getAttribute('aria-pressed')
      ).toBe('true')
    })
    expect(
      within(strictGroup).getByRole('button', { name: 'Off' }).getAttribute('aria-pressed')
    ).toBe('true')
    expect(
      within(unsetDefaultTrueGroup)
        .getByRole('button', { name: 'Off' })
        .getAttribute('aria-pressed')
    ).toBe('true')

    const saveButton = view.getByRole('button', { name: 'Save' })
    await act(async () => {
      fireEvent.click(saveButton)
    })

    await waitFor(() => {
      expect(submittedBody).toBeDefined()
    })

    // Only the modified booleans are sent, strictly as boolean `false`.
    expect((submittedBody as { parameters: Record<string, unknown> }).parameters).toEqual({
      strict_mode: false,
      unset_default_true: false,
    })
  })
})
