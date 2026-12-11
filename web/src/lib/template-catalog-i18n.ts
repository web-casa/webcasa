// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { TranslateFn, TranslationKey } from '@/i18n'

const TEMPLATE_DESC_KEYS = new Map<string, TranslationKey>([
  ['browserless', 'templateCatalog.desc.browserless'],
  ['keycloak', 'templateCatalog.desc.keycloak'],
  ['nextjs-docs-template', 'templateCatalog.desc.nextjs-docs-template'],
  ['nextjs-saas-starter', 'templateCatalog.desc.nextjs-saas-starter'],
  ['observability-starter', 'templateCatalog.desc.observability-starter'],
  ['restate-workflow-engine', 'templateCatalog.desc.restate-workflow-engine'],
  ['temporal-workflow-engine', 'templateCatalog.desc.temporal-workflow-engine'],
])

const TEMPLATE_TAG_KEYS = new Map<string, TranslationKey>([
  ['browser-automation', 'templateCatalog.tag.browser-automation'],
  ['chromium', 'templateCatalog.tag.chromium'],
  ['playwright', 'templateCatalog.tag.playwright'],
  ['puppeteer', 'templateCatalog.tag.puppeteer'],
  ['scraping', 'templateCatalog.tag.scraping'],
  ['authentication', 'templateCatalog.tag.authentication'],
  ['identity', 'templateCatalog.tag.identity'],
  ['security', 'templateCatalog.tag.security'],
  ['sso', 'templateCatalog.tag.sso'],
  ['docs', 'templateCatalog.tag.docs'],
  ['nextjs', 'templateCatalog.tag.nextjs'],
  ['typescript', 'templateCatalog.tag.typescript'],
  ['tailwind', 'templateCatalog.tag.tailwind'],
  ['documentation', 'templateCatalog.tag.documentation'],
  ['saas', 'templateCatalog.tag.saas'],
  ['fullstack', 'templateCatalog.tag.fullstack'],
  ['demo', 'templateCatalog.tag.demo'],
  ['observability', 'templateCatalog.tag.observability'],
  ['analytics', 'templateCatalog.tag.analytics'],
  ['getting-started', 'templateCatalog.tag.getting-started'],
  ['workflows', 'templateCatalog.tag.workflows'],
  ['restate', 'templateCatalog.tag.restate'],
  ['temporal', 'templateCatalog.tag.temporal'],
  ['durable-execution', 'templateCatalog.tag.durable-execution'],
])

const TEMPLATE_ENV_DESC_KEYS = new Map<string, TranslationKey>([
  ['TOKEN', 'templateCatalog.env.TOKEN'],
  ['EXTERNAL', 'templateCatalog.env.EXTERNAL'],
  ['CONCURRENT', 'templateCatalog.env.CONCURRENT'],
  ['KC_DB', 'templateCatalog.env.KC_DB'],
  [
    'KC_BOOTSTRAP_ADMIN_USERNAME',
    'templateCatalog.env.KC_BOOTSTRAP_ADMIN_USERNAME',
  ],
  [
    'KC_BOOTSTRAP_ADMIN_PASSWORD',
    'templateCatalog.env.KC_BOOTSTRAP_ADMIN_PASSWORD',
  ],
  ['KC_HOSTNAME_STRICT', 'templateCatalog.env.KC_HOSTNAME_STRICT'],
  ['KC_HTTP_ENABLED', 'templateCatalog.env.KC_HTTP_ENABLED'],
  ['KC_PROXY_HEADERS', 'templateCatalog.env.KC_PROXY_HEADERS'],
  ['NEXTAUTH_SECRET', 'templateCatalog.env.NEXTAUTH_SECRET'],
  ['NEXTAUTH_URL', 'templateCatalog.env.NEXTAUTH_URL'],
  ['STRIPE_SECRET_KEY', 'templateCatalog.env.STRIPE_SECRET_KEY'],
  ['STRIPE_WEBHOOK_SECRET', 'templateCatalog.env.STRIPE_WEBHOOK_SECRET'],
  ['STRIPE_PRICE_ID', 'templateCatalog.env.STRIPE_PRICE_ID'],
  ['ENGINE_USER', 'templateCatalog.env.ENGINE_USER'],
  ['ENGINE_PASSWORD', 'templateCatalog.env.ENGINE_PASSWORD'],
  ['DATABASE_PASSWORD', 'templateCatalog.env.DATABASE_PASSWORD'],
])

/**
 * Localize a built-in template description by slug, falling back to the
 * original YAML description for custom/unknown templates.
 */
export function localizeTemplateDescription(
  slug: string | undefined,
  fallback: string | null | undefined,
  t: TranslateFn
): string {
  if (!slug) return fallback ?? ''
  const key = TEMPLATE_DESC_KEYS.get(slug.trim().toLowerCase())
  return key ? t(key) : (fallback ?? '')
}

/**
 * Localize a built-in template tag for display only, preserving unknown tags.
 */
export function localizeTemplateTag(tag: string, t: TranslateFn): string {
  const key = TEMPLATE_TAG_KEYS.get(tag.trim().toLowerCase())
  return key ? t(key) : tag
}

/**
 * Localize a built-in template environment variable description by variable
 * name, falling back to the original YAML description for unknown variables.
 */
export function localizeTemplateEnvDescription(
  varName: string,
  fallback: string | undefined,
  t: TranslateFn
): string | undefined {
  const key = TEMPLATE_ENV_DESC_KEYS.get(varName.trim())
  return key ? t(key) : fallback
}
