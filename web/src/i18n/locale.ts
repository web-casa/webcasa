// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { en, type TranslationDictionary, type TranslationKey } from './locales/en'
import { zhCN } from './locales/zh-CN'

export type Locale = 'en' | 'zh-CN'
export type LocalePreference = 'auto' | Locale
export type InterpolationValues = Record<string, string | number>

export const LOCALE_STORAGE_KEY = 'webcasa.locale'

const DICTIONARIES: Record<Locale, TranslationDictionary> = {
  en,
  'zh-CN': zhCN,
}

/**
 * Resolve a stored preference + browser language list into an active locale.
 * Any Chinese language tag (`zh`, `zh-CN`, `zh-Hans`, `zh-TW`, `zh-HK`, ...)
 * resolves to Simplified Chinese (`zh-CN`); everything else defaults to `en`.
 */
export function resolveLocale(
  preference: LocalePreference,
  navigatorLanguages?: readonly string[] | null
): Locale {
  if (preference === 'en' || preference === 'zh-CN') {
    return preference
  }
  const candidates =
    navigatorLanguages && navigatorLanguages.length > 0
      ? navigatorLanguages
      : typeof navigator !== 'undefined'
        ? navigator.languages && navigator.languages.length > 0
          ? navigator.languages
          : navigator.language
            ? [navigator.language]
            : []
        : []

  for (const tag of candidates) {
    if (typeof tag !== 'string') continue
    const normalized = tag.trim()
    if (/^zh(?:\b|[-_])/i.test(normalized)) {
      return 'zh-CN'
    }
    if (/^en(?:\b|[-_])/i.test(normalized)) {
      return 'en'
    }
  }
  return 'en'
}

export function loadLocalePreference(): LocalePreference {
  if (typeof window === 'undefined') return 'auto'
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY)
    if (stored === 'en' || stored === 'zh-CN' || stored === 'auto') {
      return stored
    }
  } catch {
    // Ignore storage failures in restricted browser modes.
  }
  return 'auto'
}

export function saveLocalePreference(preference: LocalePreference): void {
  if (typeof window === 'undefined') return
  try {
    if (preference === 'auto') {
      window.localStorage.removeItem(LOCALE_STORAGE_KEY)
    } else {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, preference)
    }
  } catch {
    // Ignore storage failures in restricted browser modes.
  }
}

export function formatMessage(
  template: string,
  values?: InterpolationValues
): string {
  if (!values) return template
  return template.replace(/\{\{(\w+)\}\}/g, (match, token: string) => {
    if (Object.prototype.hasOwnProperty.call(values, token)) {
      const value = values[token]
      if (value !== undefined && value !== null) {
        return String(value)
      }
    }
    return match
  })
}

export function translate(
  locale: Locale,
  key: TranslationKey,
  values?: InterpolationValues
): string {
  const dict = DICTIONARIES[locale] ?? en
  const template = dict[key] ?? en[key] ?? key
  return formatMessage(template, values)
}

/**
 * Display-layer label mapping for static English navigation registries and
 * settings groups. Stored in a Map (immune to Object.prototype collisions like
 * "constructor" / "toString") and matched case-insensitively on trimmed labels.
 */
const ZH_REGISTRY_LABEL_ENTRIES: ReadonlyArray<readonly [string, string]> = [
  // Primary & server navigation
  ['Projects', '项目'],
  ['Server', '服务器'],
  ['Servers', '服务器列表'],
  ['Nodes', '节点'],
  ['SSH Servers', 'SSH 服务器'],
  ['Databases', '数据库'],
  ['Domains', '域名'],
  ['Certificates', '证书'],
  ['Backups', '备份'],
  ['Alerts', '提醒'],
  ['Alarms', '告警'],
  ['Monitors', '监控'],
  ['Audit Log', '审计日志'],
  ['Audit Logs', '审计日志'],
  ['Setup', '初始化引导'],
  ['Settings', '设置'],
  ['Overview', '总览'],
  ['Accounts', '账户'],
  ['Account', '账户'],
  ['Plugins', '插件'],
  // Server navigation sub-tabs & add actions
  ['Rules', '告警规则'],
  ['Events', '告警事件'],
  ['Channels', '通知渠道'],
  ['Preferences', '偏好设置'],
  ['This server', '本机服务器'],
  ['Delivery', '发布策略'],
  ['Git', 'Git 集成'],
  ['Proxy', '反向代理'],
  ['Traffic', '流量监控'],
  ['Requests', '请求日志'],
  ['AI', 'AI 能力'],
  ['Connect', 'AI 连接'],
  ['Agent', 'AI 助手'],
  ['Create service', '新建服务'],
  ['Add server', '添加服务器'],
  ['Add database', '添加数据库'],
  ['Add domain', '添加域名'],
  // Settings navigation groups & items
  ['Connections', '外部连接'],
  ['Access', '访问控制'],
  ['Platform', '平台配置'],
  ['Security', '安全防护'],
  ['Instance', '实例配置'],
  ['Data', '数据与监控'],
  ['Infrastructure', '基础设施'],
  ['Integrations', '集成服务'],
  ['Observability', '可观测性'],
  ['Git Providers', 'Git 服务商'],
  ['Git Sources', 'Git 源'],
  ['DNS Providers', 'DNS 服务商'],
  ['DNS', 'DNS 配置'],
  ['Email', '邮件服务'],
  ['Notifications', '通知渠道'],
  ['Users', '用户管理'],
  ['Teams', '团队'],
  ['Sign-in', '登录方式'],
  ['API Keys', 'API 密钥'],
  ['MCP Server', 'MCP 服务'],
  ['AI Gateway', 'AI 网关'],
  ['Shield proposals', '安全防护提案'],
  ['Rate Limits', '限流策略'],
  ['Rate limiting', '限流策略'],
  ['On-demand TLS', '按需 TLS'],
  ['Version', '版本信息'],
  ['Load balancer', '负载均衡'],
  ['Traefik discovery', 'Traefik 服务发现'],
  ['Limits', '资源限制'],
  ['Builds', '构建限制'],
  ['Request timeouts', '请求超时'],
  ['Health checks', '健康检查'],
  ['Metrics collection', '指标采集'],
  ['Disk monitoring', '磁盘监控'],
  ['Network', '网络配置'],
  ['Storage', '存储管理'],
  ['Backup Destinations', '备份目标'],
  ['Docker Registry', '镜像仓库'],
  ['Updates', '系统更新'],
  ['Delivery Profiles', '发布配置'],
  ['Web.Casa capabilities', 'Web.Casa 能力清单'],
  // Breadcrumbs & common section tabs
  ['Deployments', '部署记录'],
  ['Environments', '环境'],
  ['Environment Variables', '环境变量'],
  ['Logs', '日志'],
  ['Metrics', '监控指标'],
  ['Analytics', '流量分析'],
  ['Routes', '路由'],
  ['Webhooks', 'Webhook'],
  ['General', '常规设置'],
  ['Cron Jobs', '定时任务'],
  ['HTTP Checks', 'HTTP 健康检查'],
  // Command palette actions
  ['Toggle theme', '切换浅色/深色主题'],
  ['Operations', '后台任务'],
]

const ZH_REGISTRY_LABELS_EXACT = new Map<string, string>(
  ZH_REGISTRY_LABEL_ENTRIES
)
const ZH_REGISTRY_LABELS_NORMALIZED = new Map<string, string>(
  ZH_REGISTRY_LABEL_ENTRIES.map(([k, v]) => [k.trim().toLowerCase(), v])
)

export function translateDisplayLabel(locale: Locale, label: string): string {
  if (locale === 'en') return label
  const exact = ZH_REGISTRY_LABELS_EXACT.get(label)
  if (exact !== undefined) return exact
  return ZH_REGISTRY_LABELS_NORMALIZED.get(label.trim().toLowerCase()) ?? label
}

export { en, zhCN }
export type { TranslationDictionary, TranslationKey }
