// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Presets that cannot currently be deployed directly over agentless SSH
 * through the standard single-container deploy path.
 */
export const SSH_UNSUPPORTED_PRESETS = [
  'docker-compose',
  'static',
  'vite',
  'react',
  'docusaurus',
  'rsbuild',
  'custom',
] as const

/**
 * Returns true when a preset identifier (optionally carrying a `::path` suffix)
 * cannot be deployed directly to an agentless SSH server.
 */
export function isPresetUnsupportedForSsh(
  preset: string | null | undefined
): boolean {
  const presetName = preset?.split('::')[0]?.trim().toLowerCase()
  if (!presetName) return false
  return (SSH_UNSUPPORTED_PRESETS as readonly string[]).includes(presetName)
}

/**
 * Returns true when any preset in a multi-service template cannot be deployed
 * directly to an agentless SSH server.
 */
export function hasAnySshUnsupportedPreset(
  presets: ReadonlyArray<string | null | undefined>
): boolean {
  return presets.some((preset) => isPresetUnsupportedForSsh(preset))
}
