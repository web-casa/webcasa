// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { createContext, useContext } from 'react'
import type { PluginManifest, ResolvedNavEntry } from '@/types/plugins'

export interface PluginsContextType {
  /**
   * All loaded external plugin manifests.
   *
   * For navigation use the `*NavEntries` below instead: a manifest's own
   * `nav[].path` is the plugin's internal route and does not match the
   * console's router.
   */
  plugins: PluginManifest[]
  /** Whether the initial fetch is still loading */
  isLoading: boolean
  /** Nav entries for the platform sidebar section, sorted by order */
  platformNavEntries: ResolvedNavEntry[]
  /** Nav entries for the settings sidebar section, sorted by order */
  settingsNavEntries: ResolvedNavEntry[]
  /** Nav entries for the project detail sidebar, sorted by order */
  projectNavEntries: ResolvedNavEntry[]
  /** Get a plugin manifest by name */
  getPlugin: (name: string) => PluginManifest | undefined
}

const EMPTY_PLUGINS_LIST = Object.freeze([]) as unknown as PluginManifest[]
const EMPTY_NAV_ENTRIES = Object.freeze([]) as unknown as ResolvedNavEntry[]

const EMPTY_PLUGINS_CONTEXT: PluginsContextType = Object.freeze({
  plugins: EMPTY_PLUGINS_LIST,
  isLoading: false,
  platformNavEntries: EMPTY_NAV_ENTRIES,
  settingsNavEntries: EMPTY_NAV_ENTRIES,
  projectNavEntries: EMPTY_NAV_ENTRIES,
  getPlugin: () => undefined,
})

export const PluginsContext = createContext<PluginsContextType>(
  EMPTY_PLUGINS_CONTEXT
)

export function usePluginsContext() {
  return useContext(PluginsContext)
}
