// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { ConnectorView } from '@/lib/tunnel-domains'

export interface EnvironmentHostView {
  environment_id: number
  hostname: string
  state: string
}

export interface EnvironmentHostsResponse {
  confirm_token: string
  enabled: boolean
  hosts: EnvironmentHostView[]
}

export function TunnelEnvironmentHostsView(_props: {
  connector: ConnectorView
  data: EnvironmentHostsResponse
  onToggle?: (enabled: boolean) => void
  isPending?: boolean
}) {
  return null
}

export function WithdrawnEnvironmentHosts(_props: { connector: ConnectorView }) {
  return null
}

export function TunnelEnvironmentHosts(_props: { connector: ConnectorView }) {
  return null
}
