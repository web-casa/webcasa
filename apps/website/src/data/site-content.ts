// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export type Locale = 'en' | 'zh';
export type EditionId = 'atelier' | 'canvas' | 'exchange';

export const SITE_META = {
  url: 'https://web.casa',
  releaseTag: 'v2.0.0-rc.10',
  repoUrl: 'https://github.com/web-casa/webcasa',
  releaseUrl: 'https://github.com/web-casa/webcasa/releases/tag/v2.0.0-rc.10',
  issuesUrl: 'https://github.com/web-casa/webcasa/issues',
  v1Url: 'https://v1.web.casa',
  docsUrl: 'https://web.casa/en/docs/',
  installFullCmd: `curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/v2/scripts/install.sh \\
  | sudo WEBCASA_VERSION=v2.0.0-rc.10 bash`,
  installControlCmd: `curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/v2/scripts/install.sh \\
  | sudo WEBCASA_PROFILE=control-plane WEBCASA_VERSION=v2.0.0-rc.10 bash`,
  dockerControlCmd: `docker run -d --name webcasa --restart unless-stopped \\
  -p 127.0.0.1:3000:3000 -p 8080:8080 \\
  -v webcasa_data:/app/data \\
  ghcr.io/web-casa/webcasa:v2.0.0-rc.10`,
} as const;

export const TECH_LOGOS = [
  { name: 'Rust', src: '/icons/rust.svg' },
  { name: 'Turso libSQL', src: '/icons/libsql.svg' },
  { name: 'Docker', src: '/icons/docker.svg' },
  { name: 'PostgreSQL', src: '/icons/postgresql.svg' },
  { name: 'MySQL', src: '/icons/mysql.svg' },
  { name: 'MariaDB', src: '/icons/mariadb.svg' },
  { name: 'Redis', src: '/icons/redis.svg' },
  { name: 'Valkey', src: '/icons/valkey.svg' },
  { name: 'MongoDB', src: '/icons/mongodb.svg' },
  { name: 'WodenBase', src: '/icons/wodenbase.svg' },
  { name: 'Ubuntu', src: '/icons/Ubuntu.svg' },
  { name: 'Astro', src: '/icons/astro.svg' },
  { name: 'Next.js', src: '/icons/nextjs.svg' },
  { name: 'Go', src: '/icons/go.svg' },
  { name: 'Python', src: '/icons/python.svg' },
  { name: 'Anthropic Claude', src: '/icons/anthropic.svg' },
  { name: 'OpenAI Codex', src: '/icons/openai.svg' },
  { name: 'DeepSeek', src: '/icons/deepseek.svg' },
] as const;

export interface FaqItem {
  q: string;
  a: string;
}

export const SHARED_FAQ: Record<Locale, FaqItem[]> = {
  en: [
    {
      q: 'Does Web.Casa 2.0 require PostgreSQL, Redis, or ClickHouse to boot?',
      a: 'No. The entire control plane runs on an embedded Turso database with WAL persistence and F32_BLOB(384) vector memory inside a single stripped Rust binary. A 1 vCPU / 2 GB Linux VPS runs every feature comfortably.',
    },
    {
      q: 'How do remote servers connect without installing a remote agent?',
      a: 'Web.Casa connects over standard SSH using pure-Rust russh. Host fingerprints are locked via two-stage TOFU pinning, credentials stay encrypted at rest with AES-256-GCM, and Compose secrets mount isolated per service.',
    },
    {
      q: 'Can Claude Code or Codex mutate production servers on their own?',
      a: 'High-risk SSH actions requested through the built-in /mcp endpoint enter an independent human approval queue. MCP API keys are cryptographically blocked from self-approving destructive mutations.',
    },
    {
      q: 'What happens when a remote container restarts on a new dynamic port?',
      a: 'A batched 60-second SSH health monitor detects port drift automatically, updates the upstream peer table, and hot-reloads Pingora routes with zero dropped connections.',
    },
    {
      q: 'Where is Web.Casa v1 (the Caddy control panel)?',
      a: 'Web.Casa v1 remains archived and accessible at v1.web.casa. Web.Casa 2.0 is a ground-up Rust architecture built around Pingora, embedded Turso, and multi-host Docker orchestration.',
    },
  ],
  zh: [
    {
      q: '运行 Web.Casa 2.0 控制面需要额外部署 PostgreSQL 或 ClickHouse 吗？',
      a: '完全不需要。控制面基于单二进制内置的嵌入式 Turso 数据库（WAL 持久化 + F32_BLOB(384) 向量记忆），1 vCPU / 2 GB 内存的轻量 Linux VPS 即可流畅运行全部特性。',
    },
    {
      q: '无 Agent SSH 多机部署如何在远端不装守护进程的前提下保证安全？',
      a: '底层采用纯 Rust 的 russh 引擎直连标准 SSH，强制执行两阶段 TOFU 主机指纹锁定与 SSRF 防护，私钥凭据经 AES-256-GCM 静态加密，Compose 密钥按服务独立隔离至 /run/secrets。',
    },
    {
      q: '接入内置 /mcp 服务的 Claude Code 或 Codex 会不会误删生产环境？',
      a: '高危 SSH 变更请求会进入独立的人工审批队列。系统在权限层强制禁止 MCP API Key 自批自执行，必须在控制台行动中心由管理员确认后才会下发。',
    },
    {
      q: '远端容器重启后如果动态映射端口发生变化，反代会中断吗？',
      a: '内置的 60 秒批量 SSH 容器巡检器会自动捕获动态端口漂移，实时重写上游节点表并触发 Pingora 零停机路由热重载。',
    },
    {
      q: '原有的 Web.Casa v1（Caddy 轻量面板）去哪了？',
      a: 'Web.Casa v1 已完整归档保留在 v1.web.casa。Web.Casa 2.0 是基于 Rust、Pingora、嵌入式 Turso 与无 Agent 多机编排重构的新一代自托管 PaaS。',
    },
  ],
};

export const EDITION_META: Record<
  EditionId,
  {
    num: string;
    labelEn: string;
    labelZh: string;
    inspiredBy: string;
    title: Record<Locale, string>;
    description: Record<Locale, string>;
  }
> = {
  atelier: {
    num: '01',
    labelEn: 'Atelier Isometric',
    labelZh: '建筑等轴测协同版',
    inspiredBy: 'Roundtable',
    title: {
      en: 'Web.Casa 2.0 | Self-hosted PaaS where operators and AI agents share one control plane',
      zh: 'Web.Casa 2.0 | 人类工程师与 AI Agent 同场协同的单二进制自托管 PaaS',
    },
    description: {
      en: 'One stripped Rust binary uniting an embedded Turso control plane, Pingora TLS proxy, agentless SSH multi-host deployments, and human-approved MCP AI operations.',
      zh: '单个精简 Rust 二进制，融汇嵌入式 Turso 控制面、Pingora 自动 HTTPS 反代、无 Agent SSH 多机部署与人工审批级 MCP AI 运维闭环。',
    },
  },
  canvas: {
    num: '02',
    labelEn: 'Swiss Halftone',
    labelZh: '瑞士点阵网格画布版',
    inspiredBy: 'Glif',
    title: {
      en: 'Web.Casa 2.0 | Single-binary Rust PaaS with Pingora, Turso, and agentless SSH',
      zh: 'Web.Casa 2.0 | 内置 Turso、Pingora 与无 Agent SSH 的单二进制 Rust PaaS',
    },
    description: {
      en: 'Deploy Git, Dockerfile, and Docker Compose workloads across any Linux host from one 130 MB archive. Zero external control-plane database required.',
      zh: '无需外部控制面数据库，以单个 Rust 二进制跨任意 Linux 主机编排 Git、Dockerfile、Docker Compose 与托管数据库。',
    },
  },
  exchange: {
    num: '03',
    labelEn: 'Precision Ledger',
    labelZh: '精密晶片与实时账本版',
    inspiredBy: 'Merridian',
    title: {
      en: 'Web.Casa 2.0 | Precision single-binary infrastructure for multi-host deployments',
      zh: 'Web.Casa 2.0 | 90 秒就绪的精密单二进制多机部署与边缘反代平台',
    },
    description: {
      en: 'From fresh Ubuntu or Debian VPS to Let\'s Encrypt HTTPS, TOFU-pinned SSH hosts, and 8-tool MCP telemetry in under two minutes.',
      zh: '从全新 Ubuntu / Debian 裸机到 Let\'s Encrypt 自动签发、TOFU 指纹锁定 SSH 节点与 8 工具 MCP 运维可观测，全程不到两分钟。',
    },
  },
};
