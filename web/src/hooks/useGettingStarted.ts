// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import {
  localizeLaterReason,
  type StepKey,
} from '@/components/welcome/onboarding'
import { useOnboarding } from '@/components/welcome/useOnboarding'
import { useI18n } from '@/i18n'
import { TEMPS_ADDRESS_SETTINGS_PATH } from '@/lib/control-plane-reach'
import { useActivationSignals } from './useActivationSignals'
import { useManualHarnessCompletion } from './useManualHarnessCompletion'

const DISMISSED_KEY = 'temps_getting_started_dismissed'

export interface GettingStartedItem {
  key: string
  label: string
  description: string
  done: boolean
  href: string
  cta: string
  /** Why the welcome flow's matching step was left for later, if it was. */
  laterReason?: string
}

/** The welcome flow's step each checklist item continues. */
const WELCOME_STEP: Partial<Record<string, StepKey>> = {
  deploy: 'app',
  ai: 'agents',
  domain: 'reach',
}

export function useGettingStarted() {
  const { t, locale } = useI18n()
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(DISMISSED_KEY) === 'true'
  )

  const signals = useActivationSignals()
  const manualHarness = useManualHarnessCompletion()
  const onboarding = useOnboarding()
  const laterReason = (key: string) => {
    const step = WELCOME_STEP[key]
    const raw = step
      ? onboarding.data?.later?.find((l) => l.step === step)?.reason
      : undefined
    return step && raw ? localizeLaterReason(step, raw, locale) : raw
  }

  const allItems: GettingStartedItem[] = [
    {
      key: 'deploy',
      label: t('setup.step.deploy.label'),
      description: t('setup.step.deploy.desc'),
      done: signals.firstDeploySucceeded,
      href: '/projects/new?source=templates',
      cta: t('setup.step.deploy.cta'),
    },
    {
      key: 'ai',
      label: t('setup.step.ai.label'),
      description: t('setup.step.ai.desc'),
      done: signals.aiHarnessConfigured || manualHarness.completed,
      href: '/setup/ai',
      cta: t('setup.step.ai.cta'),
    },
    {
      key: 'git',
      label: t('setup.step.git.label'),
      description: t('setup.step.git.desc'),
      done: signals.gitConnected,
      href: '/git-providers/add',
      cta: t('setup.step.git.cta'),
    },
    {
      key: 'domain',
      label: t('setup.step.domain.label'),
      description: t('setup.step.domain.desc'),
      done: signals.appsReachable,
      href: '/settings#preview-domain',
      cta: t('setup.step.domain.cta'),
    },
    {
      key: 'temps-address',
      label: t('setup.step.externalUrl.label'),
      description: t('setup.step.externalUrl.desc'),
      done: signals.appsReachTemps,
      href: TEMPS_ADDRESS_SETTINGS_PATH,
      cta: t('setup.step.externalUrl.cta'),
    },
    {
      key: 'notifications',
      label: t('setup.step.notifications.label'),
      description: t('setup.step.notifications.desc'),
      done: signals.notificationsConfigured,
      href: '/settings/notifications',
      cta: t('setup.step.notifications.cta'),
    },
    {
      key: 'dns',
      label: t('setup.step.dns.label'),
      description: t('setup.step.dns.desc'),
      done: signals.dnsProviderConnected,
      href: '/dns-providers/add',
      cta: t('setup.step.dns.cta'),
    },
    {
      key: 'database',
      label: t('setup.step.database.label'),
      description: t('setup.step.database.desc'),
      done: signals.hasDatabase,
      href: '/storage/create',
      cta: t('setup.step.database.cta'),
    },
    {
      key: 'backups',
      label: t('setup.step.backups.label'),
      description: t('setup.step.backups.desc'),
      done: signals.backupsConfigured,
      href: '/backups',
      cta: t('setup.step.backups.cta'),
    },
    {
      key: 'team',
      label: t('setup.step.team.label'),
      description: t('setup.step.team.desc'),
      done: signals.teamInvited,
      href: '/settings/users',
      cta: t('setup.step.team.cta'),
    },
  ]

  // A step this role cannot read is left out rather than shown as "to do":
  // nothing was checked, so neither answer would be true.
  const items = allItems
    .filter(
      (item) =>
        !(
          item.key === 'temps-address' &&
          (signals.unreadable.controlPlaneReach ||
            signals.unreadable.externalUrl)
        ) &&
        !(item.key === 'dns' && signals.unreadable.dnsProviders) &&
        !(item.key === 'team' && signals.unreadable.team)
    )
    .map((item) => {
      const reason = item.done ? undefined : laterReason(item.key)
      return reason ? { ...item, laterReason: reason } : item
    })

  const completedCount = items.filter((i) => i.done).length
  const totalCount = items.length
  const allDone = completedCount === totalCount
  const canDismiss = completedCount >= 1
  const visible = signals.isLoaded && !allDone && !dismissed

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, 'true')
    setDismissed(true)
  }

  return {
    items,
    completedCount,
    totalCount,
    allDone,
    canDismiss,
    dismissed,
    dismiss,
    visible,
    isLoaded: signals.isLoaded,
    markHarnessCompleted: manualHarness.markCompleted,
    /** The welcome flow has not been finished or skipped. */
    welcomeOpen: onboarding.isSuccess && !onboarding.data.completed_at,
  }
}
