// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { toast } from 'sonner'
import { en } from '@/i18n/locales/en'
import { zhCN } from '@/i18n/locales/zh-CN'
import type { TriggerDigestResponse } from '@/api/client/types.gen'
import { notifyWeeklyDigestTriggerResult } from './weekly-digest-trigger'

function makeTranslator(dict: Record<string, string>) {
  return (key: string, params?: Record<string, string | number>) => {
    let text = dict[key] ?? key
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.split(`{{${k}}}`).join(String(v))
      }
    }
    return text
  }
}

afterEach(() => {
  toast.dismiss()
})

describe('notifyWeeklyDigestTriggerResult', () => {
  const tEn = makeTranslator(en)
  const tZh = makeTranslator(zhCN)

  test('warns honestly when no notification channels are configured in en and zh-CN', () => {
    const warnSpy = spyOn(toast, 'warning')
    const successSpy = spyOn(toast, 'success')
    const response: TriggerDigestResponse = {
      success: false,
      message: 'No notification channels configured',
      delivered_channels: 0,
      has_data: true,
      skipped_reason: 'no_channels',
    }

    expect(notifyWeeklyDigestTriggerResult(response, tEn)).toBe('warning')
    expect(warnSpy).toHaveBeenCalledWith(
      'No notification channels are configured or enabled, so the weekly digest was not delivered.'
    )
    expect(notifyWeeklyDigestTriggerResult(response, tZh)).toBe('warning')
    expect(warnSpy).toHaveBeenCalledWith(
      '当前未配置或未启用任何通知渠道，每周摘要未能投递。'
    )
    expect(successSpy).not.toHaveBeenCalled()
    warnSpy.mockRestore()
    successSpy.mockRestore()
  })

  test('shows localized info toast when skipped_reason is no_data even with English backend message', () => {
    const infoSpy = spyOn(toast, 'info')
    const successSpy = spyOn(toast, 'success')
    const response: TriggerDigestResponse = {
      success: false,
      message: 'No data available for the past 7 days',
      delivered_channels: 0,
      has_data: false,
      skipped_reason: 'no_data',
    }

    expect(notifyWeeklyDigestTriggerResult(response, tEn)).toBe('info')
    expect(infoSpy).toHaveBeenCalledWith(
      'No activity data was found for the past 7 days, so the weekly digest was skipped.'
    )
    expect(notifyWeeklyDigestTriggerResult(response, tZh)).toBe('info')
    expect(infoSpy).toHaveBeenCalledWith(
      '过去 7 天内暂无可汇总的活动数据，已跳过本次每周摘要发送。'
    )
    expect(successSpy).not.toHaveBeenCalled()
    infoSpy.mockRestore()
    successSpy.mockRestore()
  })

  test('warns with localized aggregation_failed message even when has_data is false', () => {
    const warnSpy = spyOn(toast, 'warning')
    const infoSpy = spyOn(toast, 'info')
    const response: TriggerDigestResponse = {
      success: false,
      message: 'Failed to aggregate weekly digest data',
      delivered_channels: 0,
      has_data: false,
      skipped_reason: 'aggregation_failed',
    }

    expect(notifyWeeklyDigestTriggerResult(response, tEn)).toBe('warning')
    expect(warnSpy).toHaveBeenCalledWith(
      'Failed to aggregate weekly digest data, so the weekly digest was not sent.'
    )
    expect(notifyWeeklyDigestTriggerResult(response, tZh)).toBe('warning')
    expect(warnSpy).toHaveBeenCalledWith(
      '汇总每周摘要数据失败，本次未能发送每周摘要。'
    )
    expect(infoSpy).not.toHaveBeenCalled()
    warnSpy.mockRestore()
    infoSpy.mockRestore()
  })

  test('warns with localized delivery_failed message in zh-CN even when backend message is English', () => {
    const warnSpy = spyOn(toast, 'warning')
    const successSpy = spyOn(toast, 'success')
    const response: TriggerDigestResponse = {
      success: false,
      message: 'All notification channel deliveries failed',
      delivered_channels: 0,
      has_data: true,
      skipped_reason: 'delivery_failed',
    }

    expect(notifyWeeklyDigestTriggerResult(response, tEn)).toBe('warning')
    expect(warnSpy).toHaveBeenCalledWith(
      'Failed to deliver the weekly digest to notification channels.'
    )
    expect(notifyWeeklyDigestTriggerResult(response, tZh)).toBe('warning')
    expect(warnSpy).toHaveBeenCalledWith('向通知渠道投递每周摘要失败。')
    expect(successSpy).not.toHaveBeenCalled()
    warnSpy.mockRestore()
    successSpy.mockRestore()
  })

  test('warns with localized no-channels message when success is true but delivered_channels is 0', () => {
    const warnSpy = spyOn(toast, 'warning')
    const successSpy = spyOn(toast, 'success')
    const response: TriggerDigestResponse = {
      success: true,
      message: 'Digest generated but nothing delivered',
      delivered_channels: 0,
    }

    expect(notifyWeeklyDigestTriggerResult(response, tEn)).toBe('warning')
    expect(warnSpy).toHaveBeenCalledWith(
      'No notification channels are configured or enabled, so the weekly digest was not delivered.'
    )
    expect(notifyWeeklyDigestTriggerResult(response, tZh)).toBe('warning')
    expect(warnSpy).toHaveBeenCalledWith(
      '当前未配置或未启用任何通知渠道，每周摘要未能投递。'
    )
    expect(successSpy).not.toHaveBeenCalled()
    warnSpy.mockRestore()
    successSpy.mockRestore()
  })

  test('falls back to backend message or localized default for unknown success: false reasons', () => {
    const warnSpy = spyOn(toast, 'warning')
    expect(
      notifyWeeklyDigestTriggerResult(
        { success: false, message: 'Custom server reason' },
        tEn
      )
    ).toBe('warning')
    expect(warnSpy).toHaveBeenCalledWith('Custom server reason')

    expect(
      notifyWeeklyDigestTriggerResult({ success: false, message: '   ' }, tZh)
    ).toBe('warning')
    expect(warnSpy).toHaveBeenCalledWith('每周摘要未能投递到任何通知渠道。')
    warnSpy.mockRestore()
  })

  test('shows success toast with delivered_channels count in en and zh-CN', () => {
    const successSpy = spyOn(toast, 'success')
    const response: TriggerDigestResponse = {
      success: true,
      message: 'Weekly digest generated and sent successfully',
      delivered_channels: 2,
      has_data: true,
      skipped_reason: null,
    }

    expect(notifyWeeklyDigestTriggerResult(response, tEn)).toBe('success')
    expect(successSpy).toHaveBeenCalledWith(
      'Weekly digest sent to 2 notification channel(s).'
    )

    expect(notifyWeeklyDigestTriggerResult(response, tZh)).toBe('success')
    expect(successSpy).toHaveBeenCalledWith('每周摘要已发送至 2 个通知渠道。')
    successSpy.mockRestore()
  })

  test('falls back to generic success message for legacy responses without delivered_channels', () => {
    const successSpy = spyOn(toast, 'success')
    const response: TriggerDigestResponse = {
      success: true,
      message: 'Weekly digest generated and sent successfully',
    }

    expect(notifyWeeklyDigestTriggerResult(response, tEn)).toBe('success')
    expect(successSpy).toHaveBeenCalledWith('Weekly digest sent successfully.')
    successSpy.mockRestore()
  })
})
