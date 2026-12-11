// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { SetupStep } from './provision.js'

// Web.Casa 2.0 is purely self-hosted with no cloud telemetry collector.
// Always acts as a safe no-op and makes zero external network requests.
export function setupTelemetry(_enabled: boolean, _version: string, _send: typeof fetch = fetch) {
  return {
    record(_step: SetupStep, _status: 'started' | 'completed' | 'failed') {
      // Safe no-op: no telemetry events collected or transmitted.
    },
    async flush() {
      // Safe no-op: never contacts external telemetry endpoints.
    },
  }
}
