// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { Locale, TranslateFn, TranslationKey } from '@/i18n'

const CATEGORY_KEYS: Record<string, TranslationKey> = {
  deployment: 'projectWebhooks.category.deployment',
  deployments: 'projectWebhooks.category.deployment',
  project: 'projectWebhooks.category.project',
  projects: 'projectWebhooks.category.project',
  domain: 'projectWebhooks.category.domain',
  domains: 'projectWebhooks.category.domain',
  backup: 'projectWebhooks.category.backup',
  backups: 'projectWebhooks.category.backup',
  email: 'projectWebhooks.category.email',
  emails: 'projectWebhooks.category.email',
}

const EVENT_KEYS: Record<
  string,
  { label: TranslationKey; desc: TranslationKey }
> = {
  'deployment.created': {
    label: 'projectWebhooks.event.deployment.created.label',
    desc: 'projectWebhooks.event.deployment.created.desc',
  },
  'deployment.succeeded': {
    label: 'projectWebhooks.event.deployment.succeeded.label',
    desc: 'projectWebhooks.event.deployment.succeeded.desc',
  },
  'deployment.failed': {
    label: 'projectWebhooks.event.deployment.failed.label',
    desc: 'projectWebhooks.event.deployment.failed.desc',
  },
  'deployment.cancelled': {
    label: 'projectWebhooks.event.deployment.cancelled.label',
    desc: 'projectWebhooks.event.deployment.cancelled.desc',
  },
  'deployment.ready': {
    label: 'projectWebhooks.event.deployment.ready.label',
    desc: 'projectWebhooks.event.deployment.ready.desc',
  },
  'project.created': {
    label: 'projectWebhooks.event.project.created.label',
    desc: 'projectWebhooks.event.project.created.desc',
  },
  'project.deleted': {
    label: 'projectWebhooks.event.project.deleted.label',
    desc: 'projectWebhooks.event.project.deleted.desc',
  },
  'domain.created': {
    label: 'projectWebhooks.event.domain.created.label',
    desc: 'projectWebhooks.event.domain.created.desc',
  },
  'domain.provisioned': {
    label: 'projectWebhooks.event.domain.provisioned.label',
    desc: 'projectWebhooks.event.domain.provisioned.desc',
  },
  'backup.started': {
    label: 'projectWebhooks.event.backup.started.label',
    desc: 'projectWebhooks.event.backup.started.desc',
  },
  'backup.completed': {
    label: 'projectWebhooks.event.backup.completed.label',
    desc: 'projectWebhooks.event.backup.completed.desc',
  },
  'backup.failed': {
    label: 'projectWebhooks.event.backup.failed.label',
    desc: 'projectWebhooks.event.backup.failed.desc',
  },
  'email.delivered': {
    label: 'projectWebhooks.event.email.delivered.label',
    desc: 'projectWebhooks.event.email.delivered.desc',
  },
  'email.bounced': {
    label: 'projectWebhooks.event.email.bounced.label',
    desc: 'projectWebhooks.event.email.bounced.desc',
  },
  'email.complained': {
    label: 'projectWebhooks.event.email.complained.label',
    desc: 'projectWebhooks.event.email.complained.desc',
  },
}

function defaultEventLabel(eventType: string): string {
  return eventType
    .split('.')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

export function localizeWebhookEventCategory(
  category: string,
  locale: Locale,
  t: TranslateFn
): string {
  if (locale === 'en') return category
  const key = CATEGORY_KEYS[category.toLowerCase()]
  return key ? t(key) : category
}

export function localizeWebhookEventLabel(
  eventType: string,
  locale: Locale,
  t: TranslateFn
): string {
  if (locale === 'en') return defaultEventLabel(eventType)
  const entry = EVENT_KEYS[eventType]
  return entry ? t(entry.label) : defaultEventLabel(eventType)
}

export function localizeWebhookEventDescription(
  eventType: string,
  fallback: string,
  locale: Locale,
  t: TranslateFn
): string {
  if (locale === 'en') return fallback
  const entry = EVENT_KEYS[eventType]
  return entry ? t(entry.desc) : fallback
}
