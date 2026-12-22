// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, it } from 'bun:test'
import { cleanup, render } from '@testing-library/react'
import { SshApprovalResultDialog } from './SshApprovalResultDialog'

afterEach(() => {
  cleanup()
})

describe('SshApprovalResultDialog', () => {
  it('shows error alert without empty stdout boxes when result is null', () => {
    const view = render(
      <SshApprovalResultDialog
        open
        onOpenChange={() => {}}
        approval={{
          id: 'appr-err-1',
          action_type: 'container_restart',
          server_id: 1,
          server_name: 'edge-1',
          status: 'failed',
          summary: { container: 'web' },
          error_message: 'SSH connection dropped',
          result: null,
        }}
      />
    )

    expect(view.getByRole('alert').textContent).toContain(
      'SSH connection dropped'
    )
    expect(view.queryByText('Standard output (stdout)')).toBeNull()
    expect(view.queryByText('No output recorded for this action.')).toBeNull()
  })

  it('shows noResultRecorded when neither result nor error_message is present', () => {
    const view = render(
      <SshApprovalResultDialog
        open
        onOpenChange={() => {}}
        approval={{
          id: 'appr-empty-1',
          action_type: 'container_restart',
          server_id: 1,
          server_name: 'edge-1',
          status: 'approved',
          summary: { container: 'web' },
          error_message: null,
          result: undefined,
        }}
      />
    )

    expect(view.getByText('Approved (executing)')).toBeTruthy()
    expect(view.getByText(/no.*output|no.*result/i)).toBeTruthy()
    expect(view.queryByText('Standard output (stdout)')).toBeNull()
  })

  it('constrains dialog height and makes body and error alert scrollable', () => {
    const view = render(
      <SshApprovalResultDialog
        open
        onOpenChange={() => {}}
        approval={{
          id: 'appr-scroll-1',
          action_type: 'container_logs',
          server_id: 1,
          server_name: 'edge-1',
          status: 'failed',
          summary: { container: 'api', tail: 100 },
          error_message: 'long error line\n'.repeat(40),
          result: {
            exit_code: 1,
            stdout: 'log line\n'.repeat(100),
            stderr: '',
            truncated: false,
          },
        }}
      />
    )

    const dialog = view.getByRole('dialog')
    expect(dialog.className).toContain('max-h-[calc(100vh-2rem)]')
    expect(dialog.className).toContain('flex-col')
    expect(dialog.className).toContain('overflow-hidden')
    const alertDesc = view.getByRole('alert').querySelector('.max-h-40')
    expect(alertDesc).toBeTruthy()
    expect(alertDesc?.className).toContain('overflow-auto')
  })
})
