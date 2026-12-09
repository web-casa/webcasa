// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useI18n } from '@/i18n'

interface CloudSuppliedUrlNoteProps {
  /** The saved external URL. */
  current: string | null | undefined
  /** The one Temps Cloud last supplied to the control plane it hosts. */
  supplied: string | null | undefined
}

/**
 * Under the External URL field of a control plane Temps Cloud hosts: whether
 * the saved value is Cloud's, and how to switch between it and one's own.
 * Nothing on a self-hosted instance.
 */
export function CloudSuppliedUrlNote({
  current,
  supplied,
}: CloudSuppliedUrlNoteProps) {
  const { t } = useI18n()
  if (!supplied) return null
  const note =
    current === supplied
      ? t('settingsPage.cloudUrl.managed')
      : !current?.trim()
        ? t('settingsPage.cloudUrl.unset')
        : t('settingsPage.cloudUrl.custom', { supplied })
  return (
    <p className="mt-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">
      {note}
    </p>
  )
}
