// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { LucideIcon } from 'lucide-react'
import { createSolarNavIcon } from '@/components/icons/SolarIcon'

const CapabilitiesSolarIcon = createSolarNavIcon('book')

export const GITHUB_ISSUES_URL = 'https://github.com/web-casa/webcasa/issues'

/** One page listing what a self-hosted install supports; `install.sh` prints it too. */
export const CAPABILITIES_DOCS_URL = 'https://web.casa/docs/capabilities'

export interface SidebarHelpLink {
  id: string
  label: string
  href: string
  icon: LucideIcon
}

/** External links in the sidebar footer, in display order. */
export const SIDEBAR_HELP_LINKS: readonly SidebarHelpLink[] = [
  {
    id: 'capabilities',
    label: 'Web.Casa capabilities',
    href: CAPABILITIES_DOCS_URL,
    icon: CapabilitiesSolarIcon,
  },
]
