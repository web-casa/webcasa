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
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { ExternalServiceInfo } from '@/api/client/types.gen'
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  translate,
  useI18n,
  type TranslateFn,
} from '@/i18n'
import {
  isLegacyMinioEngine,
  s3EngineId,
  s3EngineLabel,
  s3MigrationSupported,
} from '@/lib/s3-engine'
import { installBrowserWindow } from '@/test/dom'
import { jsonResponse, mockApi } from '@/test/fetch-mock'
import { EditServiceForm } from './EditServiceForm'
import { MigrateS3Dialog } from './MigrateS3Dialog'
import { TriggerBackupDialog } from './TriggerBackupDialog'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

function LanguageControls() {
  const { setPreference } = useI18n()
  return (
    <div>
      <button
        type="button"
        data-testid="switch-zh"
        onClick={() => setPreference('zh-CN')}
      >
        switch-zh
      </button>
      <button
        type="button"
        data-testid="switch-en"
        onClick={() => setPreference('en')}
      >
        switch-en
      </button>
    </div>
  )
}

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
}

const SAMPLE_POSTGRES_SERVICE: ExternalServiceInfo = {
  id: 42,
  name: 'orders-db',
  service_type: 'postgres',
  status: 'running',
  topology: 'standalone',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('s3-engine identity and localization decoupling', () => {
  const enT: TranslateFn = (key, values) => translate('en', key, values)
  const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)

  test('localizes legacy MinIO display label while keeping migration support locale-independent', () => {
    expect(s3EngineId('minio', {})).toBe('minio')
    expect(s3EngineId('s3', { backend: 'minio' })).toBe('minio')
    expect(s3EngineId('s3', { backend: 'garage' })).toBe('garage')
    expect(s3EngineId('s3', {})).toBe('rustfs')
    expect(s3EngineId('postgres', {})).toBeNull()

    expect(isLegacyMinioEngine('minio', {})).toBe(true)
    expect(isLegacyMinioEngine('s3', { backend: 'minio' })).toBe(true)
    expect(isLegacyMinioEngine('s3', { backend: 'garage' })).toBe(false)
    expect(isLegacyMinioEngine('s3', {})).toBe(false)

    // Default (no t) and English preserve 'MinIO (legacy)'
    expect(s3EngineLabel('minio', {})).toBe('MinIO (legacy)')
    expect(s3EngineLabel('minio', {}, enT)).toBe('MinIO (legacy)')
    expect(s3EngineLabel('s3', { backend: 'minio' }, enT)).toBe(
      'MinIO (legacy)'
    )
    // Chinese translates legacy suffix while keeping product names intact
    expect(s3EngineLabel('minio', {}, zhT)).toBe('MinIO（旧版）')
    expect(s3EngineLabel('s3', { backend: 'minio' }, zhT)).toBe('MinIO（旧版）')
    expect(s3EngineLabel('s3', {}, zhT)).toBe('RustFS')
    expect(s3EngineLabel('s3', { backend: 'garage' }, zhT)).toBe('Garage')

    // Capability checks never depend on the localized label
    expect(s3MigrationSupported('s3', {})).toBe(true)
    expect(s3MigrationSupported('s3', { backend: 'garage' })).toBe(true)
    expect(s3MigrationSupported('minio', {})).toBe(false)
    expect(s3MigrationSupported('s3', { backend: 'minio' })).toBe(false)
    expect(s3MigrationSupported('postgres', {})).toBe(false)
  })
})

describe('EditServiceForm i18n live re-validation', () => {
  test('re-translates dynamic parameter and envText Zod errors across en -> zh-CN -> en without clearing inputs', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const api = mockApi({
      'GET /external-services/types/postgres/parameters': () =>
        jsonResponse({
          properties: {
            max_connections: {
              type: 'string',
              pattern: '^\\d+$',
              description: 'Maximum concurrent connections',
            },
            env: {
              type: ['object', 'null'],
              description: 'Extra container variables.',
              examples: [{ TZ: 'UTC' }],
            },
          },
          required: ['max_connections'],
        }),
    })

    try {
      const view = render(
        <QueryClientProvider client={makeQueryClient()}>
          <I18nProvider>
            <LanguageControls />
            <EditServiceForm
              service={SAMPLE_POSTGRES_SERVICE}
              currentParameters={{ max_connections: '100' }}
              onCancel={() => {}}
              onSuccess={() => {}}
            />
          </I18nProvider>
        </QueryClientProvider>
      )

      const maxConnInput = (await view.findByLabelText(
        /max_connections/
      )) as HTMLInputElement
      const envTextarea = (await view.findByLabelText(
        'Container environment overrides'
      )) as HTMLTextAreaElement

      await act(async () => {
        fireEvent.change(maxConnInput, { target: { value: 'abc' } })
        fireEvent.change(envTextarea, { target: { value: 'BROKEN_LINE' } })
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain(
          'Invalid format for max_connections'
        )
        expect(view.container.textContent).toContain(
          'Line 1: expected KEY=VALUE'
        )
      })

      // Switch to zh-CN: errors and labels update live, typed values stay intact
      await act(async () => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain('容器环境变量覆盖')
        expect(view.container.textContent).toContain('max_connections 格式无效')
        expect(view.container.textContent).toContain(
          '第 1 行：应为 KEY=VALUE 格式'
        )
      })
      expect(maxConnInput.value).toBe('abc')
      expect(envTextarea.value).toBe('BROKEN_LINE')

      // Switch back to en: errors return to English, typed values stay intact
      await act(async () => {
        fireEvent.click(view.getByTestId('switch-en'))
      })

      await waitFor(() => {
        expect(view.container.textContent).toContain(
          'Invalid format for max_connections'
        )
        expect(view.container.textContent).toContain(
          'Line 1: expected KEY=VALUE'
        )
      })
      expect(maxConnInput.value).toBe('abc')
      expect(envTextarea.value).toBe('BROKEN_LINE')
    } finally {
      api.restore()
    }
  })
})

describe('MigrateS3Dialog i18n live re-validation', () => {
  test('re-translates required source validation error across en -> zh-CN -> en', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const api = mockApi({
      'GET /external-services': () =>
        jsonResponse([
          {
            id: 2,
            name: 'source-rustfs',
            service_type: 's3',
            status: 'running',
            node_id: null,
          },
        ]),
    })

    try {
      const view = render(
        <QueryClientProvider client={makeQueryClient()}>
          <I18nProvider>
            <LanguageControls />
            <MigrateS3Dialog
              open
              onOpenChange={() => {}}
              serviceId={1}
              serviceName="target-garage"
            />
          </I18nProvider>
        </QueryClientProvider>
      )

      const submitBtn = await waitFor(() =>
        view.getByRole('button', { name: 'Copy data' })
      )
      expect(document.body.textContent).toContain(
        'Migrate data into target-garage'
      )

      await act(async () => {
        fireEvent.click(submitBtn)
      })

      await waitFor(() => {
        expect(document.body.textContent).toContain(
          'Choose the service to copy from'
        )
      })

      // Switch to zh-CN
      await act(async () => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })

      await waitFor(() => {
        expect(document.body.textContent).toContain(
          '将数据迁移到 target-garage'
        )
        expect(document.body.textContent).toContain('请选择要复制数据的源服务')
      })

      // Switch back to en
      await act(async () => {
        fireEvent.click(view.getByTestId('switch-en'))
      })

      await waitFor(() => {
        expect(document.body.textContent).toContain(
          'Choose the service to copy from'
        )
      })
    } finally {
      api.restore()
    }
  })
})

describe('TriggerBackupDialog bilingual rendering', () => {
  test('renders destination list, backup types, and restart notice in both en and zh-CN', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const api = mockApi({
      'GET /backups/s3-sources': () =>
        jsonResponse([
          {
            id: 10,
            name: 'primary-r2',
            bucket_name: 'backups-bucket',
            bucket_path: 'pg',
            is_default: true,
          },
        ]),
      'GET /backups/external-services/7/run-preflight': () =>
        jsonResponse({
          engine: 'postgres_walg',
          restarts_database: true,
          reason: null,
        }),
    })

    try {
      const view = render(
        <QueryClientProvider client={makeQueryClient()}>
          <MemoryRouter>
            <I18nProvider>
              <LanguageControls />
              <TriggerBackupDialog
                open
                onOpenChange={() => {}}
                serviceId={7}
                serviceName="orders-db"
              />
            </I18nProvider>
          </MemoryRouter>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(document.body.textContent).toContain('Trigger backup')
        expect(document.body.textContent).toContain('Storage destination')
        expect(document.body.textContent).toContain('Backup type')
        expect(document.body.textContent).toContain(
          'This backup restarts the database'
        )
        expect(document.body.textContent).toContain(
          'This backup restarts the database to turn on WAL archiving.'
        )
        expect(document.body.textContent).toContain(
          'I understand orders-db will restart, and its connections will drop briefly'
        )
      })

      await act(async () => {
        fireEvent.click(view.getByTestId('switch-zh'))
      })

      await waitFor(() => {
        expect(document.body.textContent).toContain('触发备份')
        expect(document.body.textContent).toContain('存储目标')
        expect(document.body.textContent).toContain('备份类型')
        expect(document.body.textContent).toContain('本次备份将重启数据库')
        expect(document.body.textContent).toContain(
          '本次备份将重启数据库以开启 WAL 归档。'
        )
        expect(document.body.textContent).toContain(
          '我了解 orders-db 将重启，且其连接会短暂中断'
        )
        expect(document.body.textContent).toContain('开始备份')
      })
    } finally {
      api.restore()
    }
  })
})
