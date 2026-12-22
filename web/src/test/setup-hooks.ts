// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach } from 'bun:test'
import { registerLocaleDictionary } from '../i18n/locale'
import { en } from '../i18n/locales/en'
import { zhCN } from '../i18n/locales/zh-CN'
import { restoreAllMockApis } from './mock-registry'

// Pre-register full locale dictionaries in Bun tests so synchronous unit tests
// keep translating immediately without bundling both locales into index.js.
registerLocaleDictionary('en', en)
registerLocaleDictionary('zh-CN', zhCN)

// Preloaded hooks apply to every test file: a failing assertion must not leave
// a test's fake API routes installed on the shared client.
afterEach(restoreAllMockApis)
