// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

interface CloudSuppliedUrlNoteProps {
  /** The saved external URL. */
  current?: string | null
  /** Legacy supplied external URL field (retired with Cloud SaaS). */
  supplied?: string | null
}

/**
 * Retired Cloud SaaS URL note; Web.Casa 2.0 is 100% self-hosted.
 */
export function CloudSuppliedUrlNote(_props: CloudSuppliedUrlNoteProps) {
  return null
}
