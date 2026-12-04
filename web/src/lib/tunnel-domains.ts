// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// Which tunnels can carry a domain (ADR 058 D10). Tunnel ingress was pruned
// from this build, so queries resolve cleanly to an empty list while keeping
// helper signatures intact for any callers.

import { queryOptions } from '@tanstack/react-query'

export interface ConnectorNodeView {
  driver?: string | null
  last_error?: string | null
  node_id: number
  node_name: string
  ready_connections?: number | null
  reported_at?: string | null
  state: string
}

export interface PublicationView {
  hostname: string
  last_error?: string | null
  published_at?: string | null
  state: string
}

export interface ConnectorView {
  auto_publish: boolean
  created_at: string
  dns_provider_id?: number | null
  dns_target?: string | null
  domain: string
  edge_port: number
  environment_hosts: boolean
  external_id?: string | null
  host_suffix?: string | null
  id: number
  last_error?: string | null
  name: string
  nodes: ConnectorNodeView[]
  provider: string
  publications: PublicationView[]
  status: string
}

export interface HostnameCandidate {
  auto_publish: boolean
  connector_id: number
  domain: string
  name: string
}

export type HostnameMode = 'automatic' | 'tunnel' | 'off'

export interface HostnameView {
  candidates: HostnameCandidate[]
  chosen_connector_id?: number | null
  connector_id?: number | null
  connector_name?: string | null
  detail: string
  hostname: string
  mode: HostnameMode
  published_at?: string | null
  retry_dns_connector_id?: number | null
  served_by_workers: boolean
  state: string
}

export const MAX_TUNNELS = 500

export function allTunnelsOptions() {
  return queryOptions<ConnectorView[]>({
    queryKey: ['ingress-connectors', 'all'],
    queryFn: async () => [],
    enabled: false,
  })
}

/** `*.Example.com.` → `example.com`; `App.example.com` → `app.example.com`. */
export function baseHost(host: string): string {
  return host.trim().toLowerCase().replace(/\.$/, '').replace(/^\*\./, '')
}

export function tunnelsCovering(
  host: string,
  connectors: ConnectorView[]
): ConnectorView[] {
  const base = baseHost(host)
  if (!base) return []
  return connectors
    .filter((c) => {
      const domain = baseHost(c.domain)
      return base === domain || base.endsWith(`.${domain}`)
    })
    .sort((a, b) => b.domain.length - a.domain.length || a.id - b.id)
}

export function levelsBelow(host: string, connector: ConnectorView): number {
  const base = baseHost(host)
  const domain = baseHost(connector.domain)
  const own =
    base === domain ? 0 : base.slice(0, -domain.length - 1).split('.').length
  return host.trim().startsWith('*.') ? own + 1 : own
}

export const TUNNEL_PREFIX = 'tunnel:'

export function tunnelChoice(connectorId: number): string {
  return `${TUNNEL_PREFIX}${connectorId}`
}

export function chosenTunnel(value: string | undefined): number | null {
  if (!value?.startsWith(TUNNEL_PREFIX)) return null
  const id = Number(value.slice(TUNNEL_PREFIX.length))
  return Number.isInteger(id) ? id : null
}
