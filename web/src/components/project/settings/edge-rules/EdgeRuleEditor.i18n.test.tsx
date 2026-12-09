// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import type { ProjectResponse } from '@/api/client'
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import type { ApiRule } from './api'
import { EdgeRuleEditor } from './EdgeRuleEditor'
import { EdgeRulesPage } from './EdgeRulesPage'
import { LIMITS } from './fields'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

const project = { id: 1, slug: 'web' } as ProjectResponse

function LocaleControls() {
  const { setPreference } = useI18n()
  return (
    <div>
      <button type="button" onClick={() => setPreference('zh-CN')}>
        switch-zh
      </button>
      <button type="button" onClick={() => setPreference('en')}>
        switch-en
      </button>
    </div>
  )
}

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
}

function redirectRule(overrides: Partial<ApiRule> = {}): ApiRule {
  return {
    id: 7,
    revision: 1,
    name: 'Legacy Redirect Rule',
    enabled: true,
    mode: 'enforce',
    environment_id: null,
    expression: {
      combinator: 'all',
      children: [
        {
          kind: 'condition',
          field: 'path',
          op: 'starts_with',
          values: ['admin-no-slash'],
        },
        {
          kind: 'condition',
          field: 'header',
          key: 'X-Forwarded-For',
          op: 'exists',
          values: [],
        },
      ],
    },
    action: { type: 'redirect', status: 302, target: '/x/{host}' },
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    hits: 12,
    last_hit_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    ...overrides,
  }
}

test('EdgeRuleEditor re-translates labels, condition builder, RHF action errors, node issues, and warnings across en -> zh-CN -> en while preserving inputs and protocol tokens', async () => {
  const patches: Array<Record<string, unknown>> = []
  const stored = redirectRule()
  const api = mockApi({
    'GET /projects/1/edge-rules': () => jsonResponse({ rules: [stored] }),
    'GET /projects/1/environments': () => jsonResponse([]),
    'PATCH /projects/1/edge-rules/7': async (request) => {
      const body = (await request.json()) as Record<string, unknown>
      patches.push(body)
      return jsonResponse({ ...stored, ...body, revision: 2 })
    },
  })

  try {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter
            initialEntries={['/projects/web/settings/edge-rules/7']}
          >
            <BreadcrumbProvider>
              <LocaleControls />
              <Routes>
                <Route
                  path="/projects/web/settings/edge-rules/:ruleId"
                  element={<EdgeRuleEditor project={project} />}
                />
                <Route
                  path="/projects/web/settings/edge-rules"
                  element={<div data-testid="list-landing">list</div>}
                />
              </Routes>
            </BreadcrumbProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    // Wait for editor to mount in English
    const saveButton = await view.findByRole('button', { name: 'Save rule' })
    expect(view.container.textContent).toContain('If')
    expect(view.container.textContent).toContain('Then')
    expect(view.container.textContent).toContain('Path')
    expect(view.container.textContent).toContain('starts with')
    expect(view.container.textContent).toContain('Redirect')
    expect(view.container.textContent).toContain('Check before enforcing')
    expect(view.container.textContent).toContain(
      'X-Forwarded-For is set by the client and can be forged.'
    )

    // Untouched form must not expose validation errors when toggling language
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    await waitFor(() => {
      expect(view.getByRole('button', { name: '保存规则' })).toBeTruthy()
    })
    expect(view.container.textContent).not.toContain('未知占位符')
    expect(view.container.textContent).not.toContain('以 / 开头的路径')

    // Switch back to en before triggering validation
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })
    await waitFor(() => {
      expect(view.getByRole('button', { name: 'Save rule' })).toBeTruthy()
    })

    const nameInput = document.getElementById('rule-name') as HTMLInputElement
    const targetInput = document.getElementById(
      'redirect-target'
    ) as HTMLInputElement
    const valueInput = view.getByLabelText('Value') as HTMLInputElement

    expect(view.container.textContent).toContain(
      'X-Forwarded-For is set by the client and can be forged.'
    )
    expect(nameInput.value).toBe('Legacy Redirect Rule')
    expect(valueInput.value).toBe('admin-no-slash')
    expect(targetInput.value).toBe('/x/{host}')

    // Submit to trigger BOTH validation paths:
    // (a) RHF resolver error on action (`Unknown placeholder {host}...`)
    // (b) expression.ts node issue (`admin-no-slash is not a path starting with /.`)
    await act(async () => {
      fireEvent.click(saveButton)
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'Unknown placeholder {host}. Use {path} or {query}.'
      )
      expect(view.container.textContent).toContain(
        'admin-no-slash is not a path starting with /.'
      )
      expect(view.container.textContent).toContain(
        'Fix the highlighted fields to save the rule.'
      )
    })

    // Switch en -> zh-CN: both RHF error and node issue re-translate immediately;
    // user inputs and saved rule name stay untouched
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        '未知占位符 {host}，请使用 {path} 或 {query}。'
      )
      expect(view.container.textContent).toContain(
        'admin-no-slash 不是以 / 开头的路径。'
      )
      expect(view.container.textContent).toContain(
        '请先修正高亮标出的字段后再保存规则。'
      )
    })
    expect(view.container.textContent).toContain('如果')
    expect(view.container.textContent).toContain('那么')
    expect(view.container.textContent).toContain('路径')
    expect(view.container.textContent).toContain('前缀为')
    expect(view.container.textContent).toContain('重定向')
    expect(view.container.textContent).toContain('强制执行前请确认')
    expect(view.container.textContent).toContain(
      'X-Forwarded-For 由客户端发送且容易伪造。'
    )
    expect(nameInput.value).toBe('Legacy Redirect Rule')
    expect(valueInput.value).toBe('admin-no-slash')
    expect(targetInput.value).toBe('/x/{host}')

    // Switch zh-CN -> en: both validation paths revert cleanly to English
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain(
        'Unknown placeholder {host}. Use {path} or {query}.'
      )
      expect(view.container.textContent).toContain(
        'admin-no-slash is not a path starting with /.'
      )
    })
    expect(view.container.textContent).toContain(
      'X-Forwarded-For is set by the client and can be forged.'
    )
    expect(nameInput.value).toBe('Legacy Redirect Rule')
    expect(valueInput.value).toBe('admin-no-slash')
    expect(targetInput.value).toBe('/x/{host}')

    // Fix inputs while in zh-CN and submit: protocol tokens remain canonical
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    await waitFor(() => {
      expect(view.getByRole('button', { name: '保存规则' })).toBeTruthy()
    })

    fireEvent.change(valueInput, { target: { value: '/docs' } })
    fireEvent.change(targetInput, {
      target: { value: 'https://docs.example.com{path}' },
    })

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: '保存规则' }))
    })

    await waitFor(() => expect(patches).toHaveLength(1))
    expect(patches[0]).toMatchObject({
      revision: 1,
      name: 'Legacy Redirect Rule',
      mode: 'enforce',
      action: {
        type: 'redirect',
        status: 302,
        target: 'https://docs.example.com{path}',
      },
      expression: {
        combinator: 'all',
        children: [
          {
            kind: 'condition',
            field: 'path',
            op: 'starts_with',
            values: ['/docs'],
          },
          {
            kind: 'condition',
            field: 'header',
            key: 'X-Forwarded-For',
            op: 'exists',
            values: [],
          },
        ],
      },
    })
  } finally {
    api.restore()
  }
})

test('EdgeRulesPage localizes empty-state templates, hit relative time, and keeps persisted template rule names canonical', async () => {
  const createdBodies: Array<Record<string, unknown>> = []
  const api = mockApi({
    'GET /projects/1/edge-rules': () => jsonResponse({ rules: [] }),
    'GET /projects/1/environments': () => jsonResponse([]),
    'POST /projects/1/edge-rules': async (request) => {
      const body = (await request.json()) as Record<string, unknown>
      createdBodies.push(body)
      return jsonResponse({
        ...redirectRule(),
        id: 10,
        name: body.name,
        mode: body.mode,
      })
    },
  })

  try {
    const view = render(
      <I18nProvider initialPreference="zh-CN">
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter initialEntries={['/projects/web/settings/edge-rules']}>
            <BreadcrumbProvider>
              <LocaleControls />
              <EdgeRulesPage project={project} />
            </BreadcrumbProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    // Empty state & template titles are shown in Chinese
    expect(await view.findByText('暂无边缘规则')).toBeTruthy()
    expect(view.getByText('拦截 CMS 与敏感文件探测')).toBeTruthy()

    // Adding a template sends the canonical persisted rule name
    await act(async () => {
      fireEvent.click(
        view.getByRole('button', { name: '添加示例：拦截 CMS 与敏感文件探测' })
      )
    })

    await waitFor(() => expect(createdBodies).toHaveLength(1))
    expect(createdBodies[0].name).toBe('Block CMS and secret-file probes')
    expect(createdBodies[0].mode).toBe('log_only')
  } finally {
    api.restore()
  }
})

test('EdgeRulesPage formats rule hit relative time in en and zh-CN without mutating saved rule names', async () => {
  const api = mockApi({
    'GET /projects/1/edge-rules': () =>
      jsonResponse({ rules: [redirectRule({ name: 'Keep Saved Name' })] }),
    'GET /projects/1/environments': () => jsonResponse([]),
  })

  try {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter initialEntries={['/projects/web/settings/edge-rules']}>
            <BreadcrumbProvider>
              <LocaleControls />
              <EdgeRulesPage project={project} />
            </BreadcrumbProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(await view.findByText('Keep Saved Name')).toBeTruthy()
    expect(view.container.textContent).toContain('12 matches')
    expect(view.container.textContent).toContain('hours ago')

    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })

    await waitFor(() => {
      expect(view.container.textContent).toContain('12 次命中')
      expect(view.container.textContent).toContain('小时前')
    })
    expect(view.container.textContent).toContain('Keep Saved Name')
    expect(view.container.textContent).not.toContain('hours ago')
  } finally {
    api.restore()
  }
})

test('EdgeRulesPage keeps duplicated rule names locale-independent across en and zh-CN including at the length limit', async () => {
  const maxLengthName = 'R'.repeat(LIMITS.nameLength)
  const createdNames: string[] = []
  const api = mockApi({
    'GET /projects/1/edge-rules': () =>
      jsonResponse({
        rules: [
          redirectRule({ id: 7, name: 'Admin Rule' }),
          redirectRule({ id: 8, name: maxLengthName }),
        ],
      }),
    'GET /projects/1/environments': () => jsonResponse([]),
    'POST /projects/1/edge-rules': async (request) => {
      const body = (await request.json()) as { name: string }
      createdNames.push(body.name)
      return jsonResponse({
        ...redirectRule(),
        id: 100 + createdNames.length,
        name: body.name,
        enabled: false,
      })
    },
  })

  try {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter initialEntries={['/projects/web/settings/edge-rules']}>
            <BreadcrumbProvider>
              <LocaleControls />
              <EdgeRulesPage project={project} />
            </BreadcrumbProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(await view.findByText('Admin Rule')).toBeTruthy()

    // Duplicate in English
    await act(async () => {
      fireEvent.pointerDown(
        view.getByRole('button', { name: 'More actions for Admin Rule' }),
        { button: 0, ctrlKey: false }
      )
    })
    await act(async () => {
      fireEvent.click(await view.findByText('Duplicate'))
    })

    // Switch to zh-CN and duplicate both normal and max-length rules
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
    })
    await waitFor(() => {
      expect(
        view.getByRole('button', { name: 'Admin Rule 的更多操作' })
      ).toBeTruthy()
    })

    await act(async () => {
      fireEvent.pointerDown(
        view.getByRole('button', { name: 'Admin Rule 的更多操作' }),
        { button: 0, ctrlKey: false }
      )
    })
    await act(async () => {
      fireEvent.click(await view.findByText('复制'))
    })

    await act(async () => {
      fireEvent.pointerDown(
        view.getByRole('button', { name: `${maxLengthName} 的更多操作` }),
        { button: 0, ctrlKey: false }
      )
    })
    await act(async () => {
      fireEvent.click(await view.findByText('复制'))
    })

    await waitFor(() => expect(createdNames).toHaveLength(3))
    expect(createdNames[0]).toBe('Copy of Admin Rule')
    expect(createdNames[1]).toBe('Copy of Admin Rule')
    expect(createdNames[2]).toBe(
      `Copy of ${maxLengthName}`.slice(0, LIMITS.nameLength)
    )
    expect(createdNames[2]).not.toBe(maxLengthName)
    expect(createdNames[2].length).toBe(LIMITS.nameLength)
  } finally {
    api.restore()
  }
})
