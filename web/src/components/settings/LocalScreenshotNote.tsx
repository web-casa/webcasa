// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useI18n } from '@/i18n'

/**
 * What the local screenshot service does on this server, shown beside the
 * provider choice: it runs a browser here, limits what a page can reach, and
 * may run without Chromium's own sandbox.
 */
export function LocalScreenshotNote() {
  const { t } = useI18n()
  return (
    <p id="screenshot-local-note" className="text-sm text-muted-foreground">
      {t('settingsPage.screenshots.localNote')}
    </p>
  )
}
