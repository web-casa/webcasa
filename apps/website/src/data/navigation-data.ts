// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { FEATURES_LIST, type AccentTone, type FeatureEntry } from './features-data';
import { SITE_META, type Locale } from './site-content';
import type { SolarIconName } from '@/components/atelier/SolarIcons';

export type MegaMenuKey = 'features' | 'solutions' | 'compare' | 'docs';

export interface DocNavItem {
  title: Record<Locale, string>;
  desc: Record<Locale, string>;
  href: (locale: Locale) => string;
  icon: SolarIconName;
  accent: AccentTone;
  badge?: string;
}

export interface DocNavGroup {
  id: 'start' | 'platform' | 'ops';
  label: Record<Locale, string>;
  desc: Record<Locale, string>;
  items: DocNavItem[];
}

export interface FeatureNavGroup {
  id: 'core' | 'deploy' | 'ops';
  label: Record<Locale, string>;
  desc: Record<Locale, string>;
  items: FeatureEntry[];
}

/** Single-line install command derived from SITE_META.installFullCmd (single source of truth). */
export const ONE_LINE_INSTALL_CMD = SITE_META.installFullCmd.replace(/\s*\\\n\s*/g, ' ');

/** Build locale-switched path safely with fallback when pathname lacks a locale prefix. */
export function buildSwitchLocalePath(pathname: string, locale: Locale): string {
  const normalized = pathname.endsWith('/') ? pathname : `${pathname}/`;
  const isZh = locale === 'zh';
  if (/^\/(en|zh)\//.test(normalized)) {
    return isZh ? normalized.replace(/^\/zh\//, '/en/') : normalized.replace(/^\/en\//, '/zh/');
  }
  return isZh ? '/en/' : '/zh/';
}

const FEATURES_BY_SLUG = new Map<string, FeatureEntry>(
  FEATURES_LIST.map((entry) => [entry.slug, entry]),
);

function pickFeatures(slugs: readonly string[]): FeatureEntry[] {
  return slugs
    .map((slug) => FEATURES_BY_SLUG.get(slug))
    .filter((entry): entry is FeatureEntry => Boolean(entry));
}

export const FEATURE_MEGA_GROUPS: FeatureNavGroup[] = [
  {
    id: 'core',
    label: { zh: '控制面与边缘网关', en: 'Control Plane & Edge' },
    desc: { zh: '单二进制内核、离线安全与 Pingora 反代', en: 'Single binary, offline shield & Pingora' },
    items: pickFeatures([
      'single-binary-turso',
      'security-and-offline-console',
      'pingora-reverse-proxy',
    ]),
  },
  {
    id: 'deploy',
    label: { zh: '多机部署与数据库', en: 'Fleet & Managed DBaaS' },
    desc: { zh: '无 Agent SSH、Compose、DBaaS 与分支', en: 'Agentless SSH, Compose, DBaaS & branching' },
    items: pickFeatures([
      'agentless-ssh',
      'mcp-ai-ops',
      'compose-and-git',
      'managed-databases',
    ]),
  },
  {
    id: 'ops',
    label: { zh: '运维终端与回滚', en: 'Terminal & Recovery' },
    desc: { zh: '版本置顶、恢复计划与浏览器 PTY', en: 'Deployment pinning, restore & browser PTY' },
    items: pickFeatures([
      'restore-plan-and-pinning',
      'browser-pty-and-action-center',
    ]),
  },
];

export const DOC_MEGA_GROUPS: DocNavGroup[] = [
  {
    id: 'start',
    label: { zh: '入门与安装', en: 'Getting Started' },
    desc: { zh: '快速启动、系统要求、校验安装与首个应用', en: 'Quick start, requirements, installer & first deploy' },
    items: [
      {
        title: { zh: '5 分钟快速上手', en: '5-Minute Quick Start' },
        desc: { zh: '一条命令启动控制面，完成首个 HTTPS 应用上线', en: 'Boot the control plane and ship your first HTTPS app' },
        href: (l) => `/${l}/docs/getting-started/quick-start/`,
        icon: 'bolt',
        accent: 'blue',
        badge: 'Start',
      },
      {
        title: { zh: '安装、校验与升级', en: 'Install, Verify & Upgrade' },
        desc: { zh: 'SHA-256 强校验脚本、纯控制面模式与 GHCR 镜像', en: 'Fail-closed SHA-256 installer, control-plane profile & GHCR' },
        href: (l) => `/${l}/docs/getting-started/installation/`,
        icon: 'fileTerminal',
        accent: 'emerald',
      },
      {
        title: { zh: '系统要求与兼容性', en: 'System Requirements' },
        desc: { zh: 'Ubuntu 24.04+ / Debian 13+、GLIBC 与 2 GB 内存预算', en: 'Ubuntu 24.04+ / Debian 13+, GLIBC & 2 GB RAM budget' },
        href: (l) => `/${l}/docs/getting-started/requirements/`,
        icon: 'checklist',
        accent: 'amber',
      },
      {
        title: { zh: '首个生产应用部署', en: 'First Production Deploy' },
        desc: { zh: '绑定域名、自动签发 TLS 证书与零停机切换', en: 'Bind a domain, auto-provision TLS & zero-downtime cutover' },
        href: (l) => `/${l}/docs/getting-started/first-deploy/`,
        icon: 'route',
        accent: 'blue',
      },
    ],
  },
  {
    id: 'platform',
    label: { zh: '核心架构与数据库', en: 'Platform & DBaaS' },
    desc: { zh: 'Turso 架构、Compose、无 Agent SSH 与 DBaaS', en: 'Turso architecture, Compose, SSH fleet & DBaaS' },
    items: [
      {
        title: { zh: '单二进制与 Turso 架构', en: 'Single-Binary & Turso Architecture' },
        desc: { zh: '嵌入式 WAL 存储、Pingora 代理与轻量控制面设计', en: 'Embedded WAL engine, Pingora proxy & lean control plane' },
        href: (l) => `/${l}/docs/concepts/architecture/`,
        icon: 'binary',
        accent: 'blue',
      },
      {
        title: { zh: 'Git、Dockerfile 与 Compose', en: 'Git, Dockerfile & Compose' },
        desc: { zh: '自动构建、webcasa.json 声明式部署与静态站托管', en: 'Auto builds, declarative webcasa.json & static sites' },
        href: (l) => `/${l}/docs/deployments/docker-compose/`,
        icon: 'compose',
        accent: 'amber',
      },
      {
        title: { zh: '无 Agent SSH 多机纳管', en: 'Agentless SSH Fleet' },
        desc: { zh: '纯 Rust russh 引擎、两阶段 TOFU 指纹锁定与远程 PTY', en: 'Pure-Rust russh, two-stage TOFU pinning & browser PTY' },
        href: (l) => `/${l}/docs/ssh-fleet/onboarding-tofu/`,
        icon: 'ssh',
        accent: 'emerald',
      },
      {
        title: { zh: '托管数据库、DBaaS 与分支', en: 'Managed Databases & Branching' },
        desc: { zh: '7 引擎公网 TLS、PgDog、TTL 分支、PostgREST 与 S3 备份', en: '7-engine public TLS, PgDog, TTL branching, PostgREST & S3' },
        href: (l) => `/${l}/docs/databases/public-dbaas-and-branching/`,
        icon: 'database',
        accent: 'rose',
        badge: 'DBaaS',
      },
      {
        title: { zh: '托管 WodenBase 1.1.5', en: 'Managed WodenBase 1.1.5' },
        desc: { zh: 'MySQL 8.0 协议、强制 STARTTLS、原生 S3 备份与可选 REST/MCP', en: 'MySQL 8.0 wire, STARTTLS, native S3 backups & opt-in REST/MCP' },
        href: (l) => `/${l}/docs/databases/wodenbase/`,
        icon: 'bolt',
        accent: 'amber',
        badge: 'New',
      },
    ],
  },
  {
    id: 'ops',
    label: { zh: 'AI MCP 与安全运维', en: 'AI MCP & Security' },
    desc: { zh: 'MCP 客户端接入、审批队列、安全加固与排障', en: 'MCP clients, approval queue, hardening & troubleshooting' },
    items: [
      {
        title: { zh: 'AI MCP 客户端接入', en: 'Connecting MCP Clients' },
        desc: { zh: '配置 Claude Code / Codex / Cursor、自治分级与诊断自检', en: 'Connect Claude Code / Codex / Cursor & run live self-test' },
        href: (l) => `/${l}/docs/ai-mcp/connecting-clients/`,
        icon: 'mcp',
        accent: 'blue',
        badge: 'MCP',
      },
      {
        title: { zh: 'MCP 工具清单与人工审批', en: 'MCP Tools & Human Approvals' },
        desc: { zh: '只读/受控写入分离、禁止 Key 自批与行动中心审核', en: 'Read/guarded write split, non-self-approval & action center' },
        href: (l) => `/${l}/docs/ai-mcp/tools-and-approvals/`,
        icon: 'key',
        accent: 'amber',
      },
      {
        title: { zh: '安全加固与版本置顶回滚', en: 'Security Hardening & Pinning' },
        desc: { zh: 'ALTCHA 登录防护、离线监听与不可变版本置顶回滚', en: 'ALTCHA shield, loopback console & pinned rollback' },
        href: (l) => `/${l}/docs/operations/security-hardening/`,
        icon: 'shieldCheck',
        accent: 'emerald',
      },
      {
        title: { zh: 'CLI、环境变量与排障参考', en: 'CLI, Env & Troubleshooting' },
        desc: { zh: '完整命令行参数、端口说明与常见问题排查手册', en: 'Full CLI flags, ports reference & diagnostics handbook' },
        href: (l) => `/${l}/docs/reference/cli-env-and-troubleshooting/`,
        icon: 'terminal',
        accent: 'blue',
      },
    ],
  },
];

export function getMegaNavEntries(locale: Locale) {
  const isZh = locale === 'zh';
  return [
    { key: 'features' as const, label: isZh ? '核心功能' : 'Features', href: `/${locale}/features/` },
    { key: 'solutions' as const, label: isZh ? '场景方案' : 'Solutions', href: `/${locale}/solutions/` },
    { key: 'compare' as const, label: isZh ? '选型对比' : 'Compare', href: `/${locale}/compare/` },
    { key: 'docs' as const, label: isZh ? '帮助文档' : 'Docs', href: `/${locale}/docs/` },
  ];
}
