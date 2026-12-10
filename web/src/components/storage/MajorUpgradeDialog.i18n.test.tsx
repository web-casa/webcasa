// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { BreadcrumbProvider } from '@/contexts/BreadcrumbContext'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import { MajorUpgradeDetail } from '@/pages/MajorUpgradeDetail'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { EditResourceLimitsDialog } from './EditResourceLimitsDialog'
import { MajorUpgradeDialog } from './MajorUpgradeDialog'
import { resourceUpdateMessages } from './resource-limits-feedback'
import { ServiceResourcesPanel } from './ServiceResourcesPanel'
import { UpgradeServiceDialog } from './UpgradeServiceDialog'

installBrowserWindow()

const originalFetch = globalThis.fetch

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  document.documentElement.lang = 'en'
  globalThis.fetch = originalFetch
})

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

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
}

describe('MajorUpgradeDialog live i18n', () => {
  test('re-translates Zod validation and OS mismatch live across en -> zh-CN -> en without losing user input', async () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeClient()}>
          <MemoryRouter>
            <LocaleControls />
            <MajorUpgradeDialog
              open
              onOpenChange={() => {}}
              serviceId={12}
              serviceName="prod-pg-main"
              currentImage="postgres:16-bookworm"
            />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    )

    const body = within(document.body)
    expect(body.getByText('Major Version Upgrade — prod-pg-main')).toBeTruthy()
    expect(body.getByText('Detected: PostgreSQL 16 (bookworm)')).toBeTruthy()

    const imageInput = body.getByLabelText('Target image') as HTMLInputElement
    expect(imageInput.value).toBe('postgres:17-bookworm')

    // Clear target image and submit to trigger Zod client validation
    await act(async () => {
      fireEvent.change(imageInput, { target: { value: '' } })
      fireEvent.click(body.getByRole('button', { name: 'Start Upgrade' }))
    })

    await waitFor(() => {
      expect(body.getByText('Target image is required')).toBeTruthy()
    })

    // Switch en -> zh-CN: error re-translates live and cleared input is preserved
    await act(async () => {
      fireEvent.click(view.getByText('switch-zh'))
    })

    await waitFor(() => {
      expect(body.getByText('请填写目标镜像')).toBeTruthy()
    })
    expect(body.getByText('主版本升级 — prod-pg-main')).toBeTruthy()
    expect(body.getByText('已检测到：PostgreSQL 16（bookworm）')).toBeTruthy()
    expect(imageInput.value).toBe('')

    // Type an incompatible alpine image to test OS mismatch warning & input preservation
    await act(async () => {
      fireEvent.change(imageInput, { target: { value: 'postgres:17-alpine' } })
    })

    await waitFor(() => {
      expect(
        body.getByText(
          '操作系统系列不匹配：bookworm → alpine。跨系统系列升级会损坏 PGDATA，后端会拒绝该操作。'
        )
      ).toBeTruthy()
    })
    expect(imageInput.value).toBe('postgres:17-alpine')

    // Switch zh-CN -> en: reverts cleanly while preserving custom typed image
    await act(async () => {
      fireEvent.click(view.getByText('switch-en'))
    })

    await waitFor(() => {
      expect(
        body.getByText(
          'OS family mismatch: bookworm → alpine. Cross-OS upgrades corrupt PGDATA and are rejected by the backend.'
        )
      ).toBeTruthy()
    })
    expect(imageInput.value).toBe('postgres:17-alpine')
  })
})

describe('UpgradeServiceDialog live i18n', () => {
  test('re-translates Zod validation live across en -> zh-CN -> en and submits verbatim Docker image tags', async () => {
    let submittedBody: unknown = null
    const api = mockApi({
      'POST /external-services/9/upgrade': async (req) => {
        submittedBody = await req.json()
        return jsonResponse({ id: 9 })
      },
    })

    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <QueryClientProvider client={makeClient()}>
            <MemoryRouter>
              <LocaleControls />
              <UpgradeServiceDialog
                open
                onOpenChange={() => {}}
                serviceId={9}
                serviceName="orders-pg"
                currentImage="postgres:17-bookworm"
                serviceType="postgres"
              />
            </MemoryRouter>
          </QueryClientProvider>
        </I18nProvider>
      )

      const body = within(document.body)
      expect(body.getByText('Upgrade orders-pg')).toBeTruthy()

      const customInput = body.getByPlaceholderText(
        'e.g. postgres:18-bookworm'
      ) as HTMLInputElement

      // Type an invalid image format and submit to trigger Zod regex error
      await act(async () => {
        fireEvent.change(customInput, { target: { value: 'bad image:18' } })
        fireEvent.click(body.getByRole('button', { name: 'Upgrade service' }))
      })

      await waitFor(() => {
        expect(
          body.getAllByText(
            'Invalid Docker image format. Example: postgres:18-bookworm'
          ).length
        ).toBeGreaterThan(0)
      })

      // Switch en -> zh-CN: validation re-translates live and typed input stays intact
      await act(async () => {
        fireEvent.click(view.getByText('switch-zh'))
      })

      await waitFor(() => {
        expect(
          body.getAllByText('Docker 镜像格式无效，例如：postgres:18-bookworm')
            .length
        ).toBeGreaterThan(0)
      })
      expect(body.getByText('升级 orders-pg')).toBeTruthy()
      expect(customInput.value).toBe('bad image:18')

      // Switch zh-CN -> en: reverts cleanly while keeping user input
      await act(async () => {
        fireEvent.click(view.getByText('switch-en'))
      })

      await waitFor(() => {
        expect(
          body.getAllByText(
            'Invalid Docker image format. Example: postgres:18-bookworm'
          ).length
        ).toBeGreaterThan(0)
      })
      expect(customInput.value).toBe('bad image:18')

      // Switch back to zh-CN and submit a valid Docker image tag — payload must stay untouched
      await act(async () => {
        fireEvent.click(view.getByText('switch-zh'))
      })
      await act(async () => {
        fireEvent.change(customInput, {
          target: { value: 'gotempsh/postgres-walg:18-bookworm' },
        })
      })
      await act(async () => {
        fireEvent.click(body.getByRole('button', { name: '升级服务' }))
      })

      await waitFor(() => {
        expect(submittedBody).toEqual({
          docker_image: 'gotempsh/postgres-walg:18-bookworm',
        })
      })
    } finally {
      api.restore()
    }
  })
})

describe('MajorUpgradeDetail live i18n', () => {
  test('renders localized phases, second-precision timestamps, and preserves image/volume identifiers across locales', async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/logs')) {
        return jsonResponse({ log_id: 'log-42', content: '' })
      }
      return jsonResponse({
        id: 42,
        service_id: 7,
        from_version: '16',
        to_version: '17',
        from_image: 'gotempsh/postgres-walg:16-bookworm',
        to_image: 'gotempsh/postgres-walg:17-bookworm',
        status: 'completed',
        phase: 'completed',
        log_id: 'log-42',
        pre_upgrade_backup_id: 99,
        rollback_volume_name: 'pgdata_svc7_pre17',
        error_message: null,
        attempt: 1,
        started_at: '2026-10-12T08:15:45Z',
        finished_at: '2026-10-12T08:20:10Z',
        created_at: '2026-10-12T08:15:30Z',
      })
    }) as typeof fetch

    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeClient()}>
          <BreadcrumbProvider>
            <LocaleControls />
            <MemoryRouter initialEntries={['/storage/7/upgrades/42']}>
              <Routes>
                <Route
                  path="/storage/:id/upgrades/:upgradeId"
                  element={<MajorUpgradeDetail />}
                />
              </Routes>
            </MemoryRouter>
          </BreadcrumbProvider>
        </QueryClientProvider>
      </I18nProvider>
    )

    expect(await view.findByText('Major Upgrade #42')).toBeTruthy()
    expect(view.getByText('Pre-upgrade backup')).toBeTruthy()
    expect(view.getByText('pgdata_svc7_pre17')).toBeTruthy()

    // Operational timestamp title includes seconds (:45)
    const startedSpan = view.container.querySelector('span[title*=":45"]')
    expect(startedSpan).toBeTruthy()

    // Switch to zh-CN
    await act(async () => {
      fireEvent.click(view.getByText('switch-zh'))
    })

    expect(view.getByText('主版本升级 #42')).toBeTruthy()
    expect(view.getByText('升级前备份')).toBeTruthy()
    expect(view.getByText('运行 ANALYZE 更新统计信息')).toBeTruthy()
    expect(view.getByText('（暂无日志输出）')).toBeTruthy()
    // Protocol identifiers stay verbatim
    expect(view.getByText('gotempsh/postgres-walg:16-bookworm')).toBeTruthy()
    expect(view.getByText('gotempsh/postgres-walg:17-bookworm')).toBeTruthy()
    expect(view.getByText('pgdata_svc7_pre17')).toBeTruthy()
    expect(view.container.querySelector('span[title*=":45"]')).toBeTruthy()

    // Open rollback confirmation dialog in zh-CN
    await act(async () => {
      fireEvent.click(view.getByRole('button', { name: '回滚' }))
    })
    const body = within(document.body)
    expect(body.getByText('确认回滚此次升级？')).toBeTruthy()
    expect(body.getByText('保留升级后版本')).toBeTruthy()
  })
})

describe('resource-limits-feedback, ServiceResourcesPanel & EditResourceLimitsDialog i18n', () => {
  test('resourceUpdateMessages localizes zh-CN while preserving container names and server error details', () => {
    const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)

    const warnings = resourceUpdateMessages(
      {
        shm_not_applied: 'Refusing to replace service 3',
        applied: [
          { container_name: 'postgres-a-1', outcome: 'requires_recreate' },
          {
            container_name: 'postgres-a-2',
            outcome: 'failed',
            error: 'below current usage',
          },
        ],
      },
      zhT
    )
    expect(warnings.map((m) => m.title)).toEqual([
      '限制已保存，但共享内存大小未生效',
      '限制已保存，但部分容器拒绝了此次更新',
      '限制已保存 — 需要重启',
    ])
    expect(warnings[0].description).toBe('Refusing to replace service 3')
    expect(warnings[1].description).toBe('postgres-a-2: below current usage')

    const applied = resourceUpdateMessages(
      {
        applied: [
          { container_name: 'a', outcome: 'applied' },
          { container_name: 'b', outcome: 'stopped' },
          { container_name: 'c', outcome: 'missing' },
        ],
      },
      zhT
    )
    expect(applied).toEqual([
      {
        kind: 'success',
        title: '资源限制已生效',
        description: '1 个已即时生效 · 1 个将在下次启动生效 · 1 个尚未创建',
      },
    ])

    const empty = resourceUpdateMessages({ applied: [] }, zhT)
    expect(empty[0].title).toBe('资源限制已保存')
  })

  test('ServiceResourcesPanel updates labels and CPU units live across en -> zh-CN -> en', async () => {
    const api = mockApi({
      'GET /external-services/5/runtime': () =>
        jsonResponse({
          service_id: 5,
          topology: 'standalone',
          members: [
            {
              role: 'primary',
              container_name: 'service-postgres-0',
              container_id: 'abc',
              status: 'running',
              restart_count: 2,
              oom_killed: true,
              exit_code: 137,
              started_at: '2026-10-12T00:00:00Z',
              finished_at: '2026-10-12T00:01:00Z',
              image: null,
              resource_limits: {
                memory_mb: 32768,
                memory_swap_mb: null,
                nano_cpus: 6_000_000_000,
                cpu_shares: null,
                shm_size_mb: 256,
              },
            },
          ],
        }),
      'GET /external-services/5/stats': () =>
        jsonResponse({
          service_id: 5,
          topology: 'standalone',
          members: [
            {
              role: 'primary',
              container_name: 'service-postgres-0',
              cpu_percent: 14,
              memory_usage_bytes: 8_870_000_000,
              memory_limit_bytes: 34_359_738_368,
              memory_percent: 25.8,
              online_cpus: 16,
            },
          ],
        }),
    })

    try {
      const view = render(
        <I18nProvider initialPreference="en">
          <QueryClientProvider client={makeClient()}>
            <MemoryRouter>
              <LocaleControls />
              <ServiceResourcesPanel
                serviceId={5}
                serviceName="service-postgres"
              />
            </MemoryRouter>
          </QueryClientProvider>
        </I18nProvider>
      )

      expect(await view.findByText('0.14 / 6 cores')).toBeTruthy()
      expect(view.getByText('live')).toBeTruthy()
      expect(view.getByText('2 restarts')).toBeTruthy()
      expect(view.getByText('Last termination was an OOM kill')).toBeTruthy()

      // Switch en -> zh-CN
      await act(async () => {
        fireEvent.click(view.getByText('switch-zh'))
      })

      expect(view.getByText('0.14 / 6 核')).toBeTruthy()
      expect(view.getByText('实时')).toBeTruthy()
      expect(view.getByText('主节点')).toBeTruthy()
      expect(view.getByText('运行中')).toBeTruthy()
      expect(view.getByText('重启 2 次')).toBeTruthy()
      expect(view.getByText('上次终止原因为 OOM 内存溢出')).toBeTruthy()
      expect(view.getByText('service-postgres-0')).toBeTruthy()

      // Switch zh-CN -> en
      await act(async () => {
        fireEvent.click(view.getByText('switch-en'))
      })

      expect(view.getByText('0.14 / 6 cores')).toBeTruthy()
      expect(view.getByText('live')).toBeTruthy()
      expect(view.getByText('2 restarts')).toBeTruthy()
    } finally {
      api.restore()
    }
  })

  test('EditResourceLimitsDialog re-translates validation and unlimited hints live across en -> zh-CN -> en', async () => {
    const view = render(
      <I18nProvider initialPreference="en">
        <QueryClientProvider client={makeClient()}>
          <LocaleControls />
          <EditResourceLimitsDialog
            open
            onOpenChange={() => {}}
            serviceId={5}
            serviceName="service-postgres"
            currentLimits={null}
          />
        </QueryClientProvider>
      </I18nProvider>
    )

    const body = within(document.body)
    expect(body.getByText('Resource limits')).toBeTruthy()
    expect(
      body.getByText('Hard cap. Container is OOM-killed past this.')
    ).toBeTruthy()

    // Switch to zh-CN while memory is unlimited: must NOT show "remove limit" hint
    await act(async () => {
      fireEvent.click(view.getByText('switch-zh'))
    })

    expect(body.getByText('资源限制')).toBeTruthy()
    expect(
      body.getByText('硬性上限。超出该值时容器将被 OOM 终止。')
    ).toBeTruthy()
    expect(
      body.queryByText('开启开关以修改，或直接保存以移除此限制。')
    ).toBeNull()

    // Enable memory limit and set an invalid value (0)
    await act(async () => {
      fireEvent.click(body.getByRole('switch', { name: '内存' }))
    })
    const memoryInput = document.getElementById(
      'resource-memory-mb'
    ) as HTMLInputElement
    await act(async () => {
      fireEvent.change(memoryInput, { target: { value: '0' } })
    })

    expect(body.getByText('内存必须是大于 0 的 MiB 数值。')).toBeTruthy()

    // Switch zh-CN -> en: validation updates live and user value '0' is preserved
    await act(async () => {
      fireEvent.click(view.getByText('switch-en'))
    })

    expect(
      body.getByText('Memory must be a positive number of MiB.')
    ).toBeTruthy()
    expect(memoryInput.value).toBe('0')
  })
})
