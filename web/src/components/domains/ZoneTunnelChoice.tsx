// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

const TUNNEL_FOR_DNS: Record<string, string> = {
  cloudflare: 'cloudflare_tunnel',
}

export type ZoneTunnel = {
  mode: 'direct' | 'tunnel'
  nodeIds: number[]
}

export const NO_ZONE_TUNNEL: ZoneTunnel = { mode: 'direct', nodeIds: [] }

export function tunnelKindFor(providerType: string): string | undefined {
  return TUNNEL_FOR_DNS[providerType.toLowerCase()]
}

export function tunnelNameFor(zone: string): string {
  return zone
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

export function ZoneTunnelChoice(_props: {
  providerType: string
  value: ZoneTunnel
  onChange: (value: ZoneTunnel) => void
}) {
  return null
}
