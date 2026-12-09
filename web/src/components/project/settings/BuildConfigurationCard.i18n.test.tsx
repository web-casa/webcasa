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
import type { PresetResponse, ProjectResponse } from '@/api/client'
import { PresetContext } from '@/contexts/PresetContext-shared'
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from '@/i18n'
import type { BuildConfigurationPatch } from '@/lib/build-configuration-form'
import { installBrowserWindow } from '@/test/dom'
import { BuildConfigurationCard } from './BuildConfigurationCard'
import { DeployDefaultsCard } from './DeployDefaultsCard'
import { DockerfileRuntimeSettings } from './DockerfileRuntimeSettings'

installBrowserWindow()

afterEach(() => {
  cleanup()
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
})

const catalog = [
  {
    slug: 'dockerfile',
    label: 'Dockerfile',
    project_type: 'container',
    description: 'Build with a Dockerfile',
  },
  {
    slug: 'nextjs',
    label: 'Next.js',
    project_type: 'server',
    description: 'A React framework',
  },
] as unknown as PresetResponse[]

const baseProject = {
  id: 7,
  preset: 'dockerfile',
  directory: './apps/web',
  main_branch: 'main',
  source_type: 'git',
  pull_only_root_directory: false,
  preset_config: {
    preset: 'dockerfile',
    dockerfilePath: 'Dockerfile',
    command: ['python', '-m', 'worker'],
    entrypoint: ['/app/start'],
  },
  deployment_config: {
    stopTimeoutSeconds: null,
  },
} as unknown as ProjectResponse

function LanguageControls() {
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

function renderBuildConfig(
  onSave: (patch: BuildConfigurationPatch) => Promise<void>
) {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  return render(
    <I18nProvider>
      <PresetContext.Provider
        value={{
          presets: catalog,
          isLoading: false,
          error: null,
          getPresetBySlug: (slug) => catalog.find((item) => item.slug === slug),
        }}
      >
        <LanguageControls />
        <BuildConfigurationCard
          project={baseProject}
          saving={false}
          onSave={onSave}
          detectedPresets={undefined}
          isDetecting={false}
          isRefreshingDetection={false}
          detectionError={null}
        />
      </PresetContext.Provider>
    </I18nProvider>
  )
}

test('BuildConfigurationCard switches labels live across en -> zh-CN -> en and keeps unsaved user input', async () => {
  const view = renderBuildConfig(async () => {})

  expect(view.container.textContent).toContain('Build configuration')
  expect(view.container.textContent).toContain(
    'Must exist in the repository on branch main; it is checked when you save.'
  )

  const dirInput = view.getByLabelText('Root directory') as HTMLInputElement
  const dockerfileInput = view.getByLabelText(
    'Dockerfile path'
  ) as HTMLInputElement

  await act(async () => {
    fireEvent.change(dirInput, { target: { value: './apps/custom' } })
    fireEvent.change(dockerfileInput, {
      target: { value: 'docker/prod.Dockerfile' },
    })
  })

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain('构建配置')
    expect(view.container.textContent).toContain('根目录')
    expect(view.container.textContent).toContain(
      '必须存在于分支 main 的仓库中；保存时将进行校验。'
    )
  })
  expect(dirInput.value).toBe('./apps/custom')
  expect(dockerfileInput.value).toBe('docker/prod.Dockerfile')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain('Build configuration')
    expect(view.container.textContent).toContain('Root directory')
    expect(view.container.textContent).toContain(
      'Must exist in the repository on branch main; it is checked when you save.'
    )
  })
  expect(dirInput.value).toBe('./apps/custom')
  expect(dockerfileInput.value).toBe('docker/prod.Dockerfile')
})

test('BuildConfigurationCard preserves server directory error across en -> zh-CN -> en switches', async () => {
  const serverReason =
    "Root directory 'apps/missing' does not exist on branch 'main'"
  const view = renderBuildConfig(async () => {
    throw { detail: serverReason }
  })

  const dirInput = view.getByLabelText('Root directory') as HTMLInputElement
  await act(async () => {
    fireEvent.change(dirInput, { target: { value: 'apps/missing' } })
  })
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Save' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(serverReason)
  })

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain('构建配置')
  })
  expect(view.container.textContent).toContain(serverReason)
  expect(dirInput.value).toBe('apps/missing')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain('Build configuration')
  })
  expect(view.container.textContent).toContain(serverReason)
  expect(dirInput.value).toBe('apps/missing')
})

test('BuildConfigurationCard preserves server root error across en -> zh-CN -> en switches', async () => {
  const serverReason = 'Dockerfile path cannot traverse above repository root'
  const view = renderBuildConfig(async () => {
    throw { detail: serverReason }
  })

  const dockerfileInput = view.getByLabelText(
    'Dockerfile path'
  ) as HTMLInputElement
  await act(async () => {
    fireEvent.change(dockerfileInput, { target: { value: '../Dockerfile' } })
  })
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Save' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(serverReason)
  })

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain('构建配置')
  })
  expect(view.container.textContent).toContain(serverReason)
  expect(dockerfileInput.value).toBe('../Dockerfile')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain('Build configuration')
  })
  expect(view.container.textContent).toContain(serverReason)
  expect(dockerfileInput.value).toBe('../Dockerfile')
})

test('DockerfileRuntimeSettings re-translates client Zod error and preserves server root error across en -> zh-CN -> en', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  let shouldFailSave = true
  const view = render(
    <I18nProvider>
      <LanguageControls />
      <DockerfileRuntimeSettings
        project={baseProject}
        saving={false}
        onSave={async () => {
          if (shouldFailSave) throw new Error('offline')
        }}
      />
    </I18nProvider>
  )

  const commandInput = view.getByLabelText(
    'Command (CMD)'
  ) as HTMLTextAreaElement

  // 1. Trigger client-side Zod error
  await act(async () => {
    fireEvent.change(commandInput, { target: { value: 'not-valid-json' } })
  })
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Save startup settings' }))
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'Enter a JSON array, for example ["python", "-m", "worker"]'
    )
  })

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain('容器启动项')
    expect(view.container.textContent).toContain(
      '请输入 JSON 数组，例如 ["python", "-m", "worker"]'
    )
  })
  expect(commandInput.value).toBe('not-valid-json')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain('Container startup')
    expect(view.container.textContent).toContain(
      'Enter a JSON array, for example ["python", "-m", "worker"]'
    )
  })
  expect(commandInput.value).toBe('not-valid-json')

  // 2. Now fix input and trigger server root error
  await act(async () => {
    fireEvent.change(commandInput, { target: { value: '["worker"]' } })
  })
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Save startup settings' }))
  })

  const expectedServerMsg =
    'Could not save container startup settings. Your edits have been kept; try again.'
  await waitFor(() => {
    expect(view.container.textContent).toContain(expectedServerMsg)
  })

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain('容器启动项')
  })
  expect(view.container.textContent).toContain(expectedServerMsg)
  expect(commandInput.value).toBe('["worker"]')

  shouldFailSave = false
})

test('DeployDefaultsCard re-translates stop timeout client validation error across en -> zh-CN -> en without clearing inputs', async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const view = render(
    <I18nProvider>
      <QueryClientProvider client={client}>
        <LanguageControls />
        <DeployDefaultsCard project={baseProject} refetch={() => {}} />
      </QueryClientProvider>
    </I18nProvider>
  )

  const stopInput = view.getByLabelText(
    'Stop timeout (seconds)'
  ) as HTMLInputElement

  await act(async () => {
    fireEvent.change(stopInput, { target: { value: '0' } })
  })
  await act(async () => {
    fireEvent.submit(stopInput.closest('form')!)
  })

  await waitFor(() => {
    expect(view.container.textContent).toContain(
      'Enter a whole number of seconds between 1 and 3600'
    )
  })

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-zh' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain('停止超时（秒）')
    expect(view.container.textContent).toContain(
      '请输入 1 到 3600 之间的整数秒数'
    )
  })
  expect(stopInput.value).toBe('0')

  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'switch-en' }))
  })
  await waitFor(() => {
    expect(view.container.textContent).toContain('Stop timeout (seconds)')
    expect(view.container.textContent).toContain(
      'Enter a whole number of seconds between 1 and 3600'
    )
  })
  expect(stopInput.value).toBe('0')
})
