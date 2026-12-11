// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Shared environment scope filter for proxy-backed analytics commands.
 */

import { fieldFlags } from '../../lib/endpoint.js'

const ENVIRONMENT = { kind: 'int', help: 'Only this environment of the project (an ID)' } as const

/** `--environment-id` filter for reports that scope to one environment. */
export const ENVIRONMENT_FILTER = fieldFlags<{ environment_id?: number }>({ environment_id: ENVIRONMENT }, 'query')
