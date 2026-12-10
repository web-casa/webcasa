// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useI18n } from '@/i18n'
import { Link } from 'react-router'

/**
 * The note under the Team field of the Create user form. An empty team list
 * is the common state of a new instance; saying only "Optional" leaves the
 * select with a single "No team" entry and no way to tell why.
 */
export function TeamFieldHint({
  status,
}: {
  status: 'pending' | 'error' | 'empty' | 'available'
}) {
  const { t } = useI18n()

  switch (status) {
    case 'error':
      return <>{t('teamUsers.teamHint.error')}</>
    case 'empty':
      return (
        <>
          {t('teamUsers.teamHint.emptyBeforeLink')}
          <Link className="underline underline-offset-4" to="/settings/teams">
            {t('teamUsers.teamHint.createTeamLink')}
          </Link>
          {t('teamUsers.teamHint.emptyAfterLink')}
        </>
      )
    case 'pending':
    case 'available':
      return <>{t('teamUsers.teamHint.available')}</>
  }
}
