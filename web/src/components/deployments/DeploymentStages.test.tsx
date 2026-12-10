// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
import { cleanup, render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { DeploymentResponse, ProjectResponse } from '@/api/client'
import { getDeploymentJobsQueryKey } from '@/api/client/@tanstack/react-query.gen'
import { AiAssistantProvider } from '@/components/ai/AiAssistantContext'
import { I18nProvider } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import { DeploymentStages } from './DeploymentStages'

installBrowserWindow()
afterEach(cleanup)

const mockProject = {
  id: 1,
  slug: 'demo-app',
  name: 'demo-app',
} as ProjectResponse

const mockDeployment = {
  id: 42,
  project_id: 1,
  environment_id: 1,
  status: 'failed',
} as DeploymentResponse

function makeQueryClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  })
  client.setQueryData(
    getDeploymentJobsQueryKey({
      path: { deployment_id: 42, project_id: 1 },
    }),
    {
      jobs: [
        {
          id: 100,
          deployment_id: 42,
          job_id: 'deploy_container',
          job_type: 'DeployImageJob',
          name: 'Deploy Container',
          description: 'Start container',
          status: 'failure',
          execution_order: 1,
          started_at: '2026-12-10T08:00:00Z',
          finished_at: '2026-12-10T08:00:05Z',
        },
      ],
    }
  )
  return client
}

test('DeploymentStages renders without crashing when AiAssistantProvider is absent and hides AI debug button', () => {
  const client = makeQueryClient()
  const screen = render(
    <I18nProvider initialPreference="zh-CN">
      <QueryClientProvider client={client}>
        <DeploymentStages project={mockProject} deployment={mockDeployment} />
      </QueryClientProvider>
    </I18nProvider>
  )

  expect(screen.getByText('Deploy Container')).toBeTruthy()
  expect(
    screen.queryByRole('button', { name: 'AI 排查' })
  ).toBeNull()
})

test('DeploymentStages shows the AI debug button for failed stages when AiAssistantProvider is mounted', () => {
  const client = makeQueryClient()
  const screen = render(
    <I18nProvider initialPreference="zh-CN">
      <AiAssistantProvider>
        <QueryClientProvider client={client}>
          <DeploymentStages project={mockProject} deployment={mockDeployment} />
        </QueryClientProvider>
      </AiAssistantProvider>
    </I18nProvider>
  )

  expect(screen.getByText('Deploy Container')).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'AI 排查' })
  ).toBeTruthy()
})
