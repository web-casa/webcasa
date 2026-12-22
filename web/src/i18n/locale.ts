// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { TranslationDictionary, TranslationKey } from './locales/en'

export type Locale = 'en' | 'zh-CN'
export type LocalePreference = 'auto' | Locale
export type InterpolationValues = Record<string, string | number>

export const LOCALE_STORAGE_KEY = 'webcasa.locale'

export type LocaleLoader = (locale: Locale) => Promise<TranslationDictionary>

const LOADED_DICTIONARIES: Partial<Record<Locale, TranslationDictionary>> = {}
const LOADING_DICTIONARIES: Partial<
  Record<Locale, Promise<TranslationDictionary>>
> = {}
let customLocaleLoader: LocaleLoader | null = null

export function registerLocaleDictionary(
  locale: Locale,
  dict: TranslationDictionary
): void {
  LOADED_DICTIONARIES[locale] = dict
}

export function setLocaleLoaderForTest(loader: LocaleLoader | null): void {
  customLocaleLoader = loader
}

export function resetLocaleDictionariesForTest(): void {
  delete LOADED_DICTIONARIES.en
  delete LOADED_DICTIONARIES['zh-CN']
  delete LOADING_DICTIONARIES.en
  delete LOADING_DICTIONARIES['zh-CN']
  customLocaleLoader = null
}

/**
 * Retained for compatibility with entry points; `translate()` intentionally
 * avoids cross-language runtime fallbacks so requesting `'en'` never yields
 * `'zh-CN'` strings.
 */
export function setActiveRuntimeLocale(_locale: Locale): void {
  // No-op by design.
}

export function isLocaleLoaded(locale: Locale): boolean {
  return LOADED_DICTIONARIES[locale] !== undefined
}

export function loadLocaleDictionary(
  locale: Locale
): Promise<TranslationDictionary> {
  const loaded = LOADED_DICTIONARIES[locale]
  if (loaded) return Promise.resolve(loaded)
  const inflight = LOADING_DICTIONARIES[locale]
  if (inflight) return inflight

  const loader: LocaleLoader =
    customLocaleLoader ??
    ((target) =>
      target === 'zh-CN'
        ? import('./locales/zh-CN').then((m) => m.zhCN)
        : import('./locales/en').then((m) => m.en))

  const promise = loader(locale)
    .then((dict) => {
      LOADED_DICTIONARIES[locale] = dict
      delete LOADING_DICTIONARIES[locale]
      return dict
    })
    .catch((err) => {
      delete LOADING_DICTIONARIES[locale]
      throw err
    })

  LOADING_DICTIONARIES[locale] = promise
  return promise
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
  const template =
    LOADED_DICTIONARIES[locale]?.[key] ?? LOADED_DICTIONARIES.en?.[key] ?? key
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
  ['Worker nodes', '工作节点'],
  ['S3 sources', 'S3 存储源'],
  ['domain', '域名'],
  ['DNS provider', 'DNS 服务商'],
  ['user', '用户'],
  ['team', '团队'],
  ['API key', 'API 密钥'],
  ['SSH Servers', 'SSH 服务器'],
  ['Databases', '数据库'],
  ['Domains', '域名'],
  ['Certificates', '证书'],
  ['Backups', '备份'],
  ['Alerts', '告警'],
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
  ['Post-Quantum (PQC)', '后量子安全 (PQC)'],
  ['Post-Quantum Security (PQC)', '后量子密码安全总览 (PQC)'],
  ['AI Approvals', 'AI 审批队列'],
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
  ['Application', '应用'],
  ['Build', '构建'],
  ['Deploy tokens', '部署令牌'],
  ['Protection', '访问保护'],
  ['Schedule', '定时调度'],
  ['Variables', '环境变量'],
  ['Service', '服务'],
  // Command palette actions
  ['Toggle theme', '切换浅色/深色主题'],
  ['Operations', '后台任务'],
  // ConfirmDeleteDialog verbs & confirm button labels
  ['Delete', '删除'],
  ['Remove', '移除'],
  ['Revoke', '吊销'],
  ['Detach', '解绑'],
  ['Drain', '排空'],
  ['Unlink', '取消关联'],
  ['Purge', '清理'],
  ['Disconnect', '断开连接'],
  ['Regenerate', '重新生成'],
  ['Enforce', '强制启用'],
  ['Delete source', '删除存储源'],
  ['Remove managed DNS', '移除托管 DNS'],
  ['Remove anyway', '强制移除'],
  ['Remove node', '移除节点'],
  ['Remove route', '移除路由'],
  ['Remove from project', '从项目移除'],
  ['Remove variable', '移除变量'],
  ['Delete environment', '删除环境'],
  ['Purge cache', '清理缓存'],
  ['Revoke access', '吊销访问权限'],
  ['Use project list', '改用项目名单'],
  ['Remove list', '移除名单'],
  ['Use database', '使用此数据库'],
  ['Delete provider', '删除提供商'],
  ['Drain node', '排空节点'],
  ['Delete permanently', '永久删除'],
  ['Remove zone', '移除区域'],
  ['Remove provider', '移除提供商'],
  ['Delete schedule', '删除备份计划'],
  ['Detach service', '解绑服务'],
  ['Delete team', '删除团队'],
  // ConfirmDeleteDialog & ReadFailure resource labels
  ['S3 source', 'S3 存储源'],
  ['service', '服务'],
  ['Services', '服务'],
  ['node', '节点'],
  ['project', '项目'],
  ['cluster member', '集群成员'],
  ['team member', '团队成员'],
  ['SSO provider', 'SSO 提供商'],
  ['SSO providers', 'SSO 提供商'],
  ['git provider', 'Git 服务商'],
  ['git connection', 'Git 连接'],
  ['git connections', 'Git 连接'],
  ['backup', '备份'],
  ['backup schedule', '备份计划'],
  ['delivery profile', '发布配置'],
  ['managed zone', '托管 DNS 区域'],
  ['join token', '加入令牌'],
  ['bypass token', '绕过令牌'],
  ['bypass tokens', '绕过令牌'],
  ['alert rule', '告警规则'],
  ['alert rules', '告警规则'],
  ['Platform alert rules', '平台告警规则'],
  ['notification route', '通知路由'],
  ['notification routes', '通知路由'],
  ['notification provider', '通知渠道'],
  ['notification providers', '通知渠道'],
  ['repository', '代码仓库'],
  ['database service', '数据库服务'],
  ['route', '路由'],
  ['shared variable', '共享变量'],
  ['edge rule', '边缘规则'],
  ['edge rules', '边缘规则'],
  ['environment', '环境'],
  ['volume', '存储卷'],
  ['custom domain', '自定义域名'],
  ['environment variable', '环境变量'],
  ['environment variables', '环境变量'],
  ['check', '健康检查'],
  ['internal access', '内部访问权限'],
  ['webhook', 'Webhook'],
  ['role mapping rule', '角色映射规则'],
  ['Shield entry', 'Shield 名单条目'],
  ['Shield entries', 'Shield 名单条目'],
  ['Shield events', 'Shield 安全事件'],
  ['Shield lookup', 'Shield 查询'],
  ['Shield summary', 'Shield 概览'],
  ['Shield settings', 'Shield 设置'],
  ['storage service', '存储服务'],
  ['managed DNS for', '托管 DNS'],
  ['asset cache of environment', '环境静态资源缓存'],
  ['access for team', '团队访问权限'],
  ['expired backups of', '过期备份'],
  ['Node metrics', '节点监控指标'],
  ['Data on this page', '当前页面数据'],
  ['Platform settings', '平台设置'],
  ['Certificate settings', '证书设置'],
  ['Certificate order', '证书签发任务'],
  ['Cluster network', '集群网络'],
  ['Scheduling resources', '调度资源'],
  ['Network policy mode', '网络策略模式'],
  ['Proxy log', '代理日志'],
  ['DNS query log', 'DNS 查询日志'],
  ['DNS records', 'DNS 记录'],
  ['DNS traffic', 'DNS 流量'],
  ['DNS resolvers', 'DNS 解析器'],
  ['Admin access gate', '管理员访问门禁'],
  ['Reach check for deployed apps', '应用可达性检查'],
  ['IP access control rules', 'IP 访问控制规则'],
  ['MCP server settings', 'MCP 服务设置'],
  ['import history', '导入历史'],
  ['import availability', '导入可用性'],
  ['import', '数据导入'],
  ['Version and update status', '版本与更新状态'],
  ['Delivery capabilities', '发布能力'],
  ['Attached databases', '已关联数据库'],
  ['email provider', '邮件提供商'],
  // AdminOnlyNote actions & roles
  ['add or change routes', '新增或修改通知路由'],
  ['add or change providers', '新增或修改通知渠道'],
  ['delete a service', '删除服务'],
  ['add, edit or remove routes', '新增、编辑或删除路由'],
  ['add, edit or remove IP rules', '新增、编辑或删除 IP 规则'],
  ['add, edit or remove users', '新增、编辑或删除用户'],
  ['add, test or delete DNS providers', '新增、测试或删除 DNS 服务商'],
  ['create or delete teams', '创建或删除团队'],
  ['set up this install', '初始化此实例'],
  ['admin', '管理员'],
  ['administrator', '管理员'],
  ['viewer', '只读成员'],
  ['deployer', '部署员'],
  ['owner', '所有者'],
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

export type { TranslationDictionary, TranslationKey }
