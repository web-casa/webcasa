// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, fireEvent, render } from '@testing-library/react'
import type { DeploymentResponse } from '@/api/client'
import { DeploymentStatusBadge } from '@/components/deployment/DeploymentStatusBadge'
import { I18nProvider, useI18n } from '@/i18n'
import { installBrowserWindow } from '@/test/dom'
import {
  JobLogNoticeBar,
  JobLogPlaceholder,
  JobLogTruncationNote,
} from './JobLogStatus'

installBrowserWindow()

afterEach(() => {
  cleanup()
})

function LocaleSwitcher() {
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

describe('Deployment components live language switching', () => {
  test('updates status badge and job log notices across en -> zh-CN -> en', () => {
    const deployment = {
      id: 42,
      status: 'completed',
      started_at: '2026-01-01T00:00:00Z',
      finished_at: '2026-01-01T00:00:12Z',
    } as DeploymentResponse

    const view = render(
      <I18nProvider initialPreference="en">
        <LocaleSwitcher />
        <DeploymentStatusBadge deployment={deployment} />
        <JobLogNoticeBar notice="polling" onRetry={() => {}} />
        <JobLogTruncationNote firstLine={25} missingLines={3} />
        <JobLogPlaceholder
          body="error"
          jobStatus="failure"
          detail={null}
          onRetry={() => {}}
        />
      </I18nProvider>
    )

    expect(view.container.textContent).toContain('completed')
    expect(view.container.textContent).toContain('Live stream unavailable')
    expect(view.container.textContent).toContain('3 lines are missing')
    expect(view.container.textContent).toContain("Couldn't load the logs")

    fireEvent.click(view.getByText('switch-zh'))

    expect(view.container.textContent).toContain('已完成')
    expect(view.container.textContent).toContain('实时日志流暂不可用')
    expect(view.container.textContent).toContain('缺失 3 行')
    expect(view.container.textContent).toContain('无法加载此阶段的日志')

    fireEvent.click(view.getByText('switch-en'))

    expect(view.container.textContent).toContain('completed')
    expect(view.container.textContent).toContain('Live stream unavailable')
  })
})
