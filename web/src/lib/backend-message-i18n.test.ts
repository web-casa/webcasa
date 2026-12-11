// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import { localizeBackendMessage } from './backend-message-i18n'

describe('localizeBackendMessage', () => {
  test('translates known control-plane reachability reason and fix in zh-CN', () => {
    const reason =
      'Containers use Web.Casa API endpoint http://host.docker.internal:8080/api, and a connection to it from inside a running container did not open (Name or service not known). Calls to the Web.Casa API from deployed apps are not arriving.'
    const zh = localizeBackendMessage(reason, 'zh-CN')
    expect(zh).toContain('http://host.docker.internal:8080/api')
    expect(zh).toContain('无法建立连接')
    expect(localizeBackendMessage(reason, 'en')).toBe(reason)

    const fix =
      'Check that host.docker.internal:8080 resolves to this machine from inside the Docker network and that the host firewall lets the app bridge reach that port.'
    const zhFix = localizeBackendMessage(fix, 'zh-CN')
    expect(zhFix).toContain('host.docker.internal:8080')
    expect(zhFix).toContain('Docker 网络内部')
  })

  test('translates known runtime probe and setcap messages in zh-CN', () => {
    expect(
      localizeBackendMessage(
        'The assigned replica failed its authorized runtime probe for the configured failure threshold',
        'zh-CN'
      )
    ).toContain('连续未通过健康检查')

    expect(
      localizeBackendMessage(
        'The image entrypoint was marked with setcap, and Web.Casa removes every Linux capability from project containers by default.',
        'zh-CN'
      )
    ).toContain('NET_BIND_SERVICE')
  })

  test('passes through custom or unrecognized server messages untouched', () => {
    const custom = 'Custom upstream diagnostic detail from operator'
    expect(localizeBackendMessage(custom, 'zh-CN')).toBe(custom)
    expect(localizeBackendMessage(null, 'zh-CN')).toBe('')
  })
})
