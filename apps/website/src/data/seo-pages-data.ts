// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { ProductScreenId } from '@/components/atelier/ProductShowcase';
import type { FaqItem, Locale } from './site-content';
import type { AccentTone, FeatureIconKey } from './features-data';

export interface ComparisonRow {
  dimension: string;
  webcasa: string;
  other: string;
}

export interface ComparisonEntry {
  slug: string;
  competitorName: string;
  accent: AccentTone;
  icon: FeatureIconKey;
  productScreens: [ProductScreenId, ProductScreenId];
  seoTitle: Record<Locale, string>;
  seoDesc: Record<Locale, string>;
  cardSummary: Record<Locale, string>;
  h1: Record<Locale, string>;
  lead: Record<Locale, string>;
  rows: Record<Locale, ComparisonRow[]>;
  whenChooseOther: Record<Locale, string[]>;
  whenChooseWebcasa: Record<Locale, string[]>;
  migrationSteps: Record<Locale, { title: string; body: string }[]>;
  faqs: Record<Locale, FaqItem[]>;
  relatedFeatures: string[];
}

export interface SolutionEntry {
  slug: string;
  accent: AccentTone;
  icon: FeatureIconKey;
  productScreen: ProductScreenId;
  seoTitle: Record<Locale, string>;
  seoDesc: Record<Locale, string>;
  cardTitle: Record<Locale, string>;
  cardSummary: Record<Locale, string>;
  h1: Record<Locale, string>;
  lead: Record<Locale, string>;
  budgetTitle: Record<Locale, string>;
  budgetItems: Record<Locale, { item: string; spec: string; note: string }[]>;
  steps: Record<Locale, { title: string; body: string }[]>;
  codeLang: 'shellscript' | 'json';
  codeSnippet: string;
  faqs: Record<Locale, FaqItem[]>;
  relatedFeatures: string[];
}

export const COMPARISONS_LIST: ComparisonEntry[] = [
  {
    slug: 'coolify-alternative',
    competitorName: 'Coolify',
    accent: 'blue',
    icon: 'binary',
    productScreens: ['projects', 'databases'],
    seoTitle: {
      en: 'Lightweight Coolify Alternative: Single-Binary Rust PaaS | Web.Casa 2.0',
      zh: '轻量级 Coolify 替代方案对比：单二进制 Rust 自托管 PaaS | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Compare Web.Casa 2.0 vs Coolify for self-hosted deployments: embedded Turso (< 64 MB RAM) vs multi-container PHP/Postgres/Redis stack, Pingora proxy, and built-in MCP AI Ops.',
      zh: '深度对比 Web.Casa 2.0 与 Coolify：嵌入式 Turso 单二进制（空载 < 64 MB）对比 PHP+Postgres+Redis+Soketi 多容器控制面、Pingora 反代以及原生内置 8 工具 MCP 运维服务。',
    },
    cardSummary: {
      en: 'Single Rust binary (< 64 MB RAM) with embedded Turso & native /mcp vs multi-container control plane.',
      zh: '62 MB 单二进制内嵌 Turso 与原生 /mcp，对比多容器 PHP + Postgres + Redis 控制面。',
    },
    h1: {
      en: 'A 62 MB single-binary alternative for lean VPS hosts',
      zh: '62 MB 单二进制控制面，把内存还给业务容器',
    },
    lead: {
      en: 'Coolify pioneered accessible self-hosted PaaS for indie developers with a huge community catalog. Web.Casa 2.0 takes a radically leaner systems approach: one stripped Rust binary with embedded Turso, Cloudflare Pingora, and native human-gated MCP AI operations.',
      zh: 'Coolify 拥有极其丰富的社区模板生态，推动了自托管 PaaS 的普及；而 Web.Casa 2.0 选择了一条极致精简的系统工程路线：单个精简 Rust 二进制内嵌 Turso、Pingora 反代与人工审批级 MCP AI 运维。',
    },
    rows: {
      en: [
        {
          dimension: 'Control-Plane Architecture',
          webcasa: '1 stripped Rust binary (embedded Turso WAL)',
          other: 'Multi-container stack (Laravel, PostgreSQL, Redis, Realtime)',
        },
        {
          dimension: 'Idle Control-Plane RAM',
          webcasa: '~62 MB RSS (runs on 1 vCPU / 2 GB VPS)',
          other: 'Typically 800 MB to 1.5 GB+ across control containers',
        },
        {
          dimension: 'Edge Reverse Proxy',
          webcasa: 'Built-in Cloudflare Pingora (lock-free memory route swaps)',
          other: 'External Traefik or Caddy proxy container',
        },
        {
          dimension: 'Remote Server Connection',
          webcasa: 'Agentless pure-Rust russh + 2-stage TOFU + 60s port-drift heal',
          other: 'SSH orchestration from PHP worker containers',
        },
        {
          dimension: 'Built-in MCP AI DevOps',
          webcasa: '8 native /mcp tools + 384-d vector recall + human approval gate',
          other: 'Not built into core binary',
        },
        {
          dimension: 'Bilingual Offline Console',
          webcasa: '100% English & Simplified Chinese with self-hosted offline fonts',
          other: ' primarily English community UI',
        },
      ],
      zh: [
        {
          dimension: '控制面底层架构',
          webcasa: '单个精简 Rust 二进制（内嵌 Turso WAL 数据库）',
          other: '多容器组合栈（PHP Laravel + PostgreSQL + Redis + Soketi）',
        },
        {
          dimension: '控制面空载内存开销',
          webcasa: '约 62 MB（1 vCPU / 2 GB VPS 充裕运行）',
          other: '控制面多容器通常占用 800 MB 至 1.5 GB+',
        },
        {
          dimension: '边缘反向代理引擎',
          webcasa: '内置 Cloudflare Pingora（无锁内存路由表原子热切换）',
          other: '独立运行的 Traefik 或 Caddy 容器',
        },
        {
          dimension: '远端多机纳管机制',
          webcasa: '纯 Rust russh 无 Agent 直连 + 双阶段 TOFU + 60s 端口漂移自愈',
          other: '由后台队列容器发起 SSH 命令管理',
        },
        {
          dimension: '原生 MCP AI 运维闭环',
          webcasa: '内置 /mcp 8 大工具 + 384 维向量故障记忆 + 强制人工独立审批',
          other: '核心未内置原生 MCP 审批网关',
        },
        {
          dimension: '中英双语与离线体验',
          webcasa: '100% 原生中英双语 + 本地自托管离线字体（0 外部 CDN）',
          other: '以英文界面为主',
        },
      ],
    },
    whenChooseOther: {
      en: [
        'You run a large 8 GB+ server and prioritize browsing hundreds of pre-packaged community one-click templates.',
        'Your team prefers customizing a PHP / Laravel control-plane codebase.',
      ],
      zh: [
        '你的服务器内存在 8 GB 以上，且首要诉求是直接点选上百种社区贡献的现成应用模板。',
        '你的运维团队更熟悉 PHP / Laravel 技术栈的二次定制。',
      ],
    },
    whenChooseWebcasa: {
      en: [
        'You want maximum RAM left for real workloads on 2 GB to 4 GB Linux VPS instances.',
        'You operate remote SSH Docker hosts and want automatic dynamic port-drift self-healing into Pingora.',
        'Your workflow uses Claude Code, Codex, or Cursor and requires human-approved /mcp production safeguards.',
      ],
      zh: [
        '你希望在 2 GB 至 4 GB 的高性价比 VPS 上把 95% 的内存留给真实业务容器。',
        '你跨多台 Linux 主机部署容器/Compose，需要两阶段 TOFU 指纹锁定与 60 秒端口漂移自愈。',
        '你日常使用 Claude Code、Codex 或 Cursor，需要带人工独立审批门禁的原生 /mcp 运维闭环。',
      ],
    },
    migrationSteps: {
      en: [
        {
          title: 'Install Web.Casa 2.0 in control-plane or full mode',
          body: 'Run the fail-closed SHA-256 installer on a clean Ubuntu 24.04+ or Debian 13+ host.',
        },
        {
          title: 'Attach existing Docker hosts via TOFU SSH',
          body: 'Register your workload servers over standard SSH without installing any agent or disrupting running containers.',
        },
        {
          title: 'Verify DNS-01 TLS on staging, then cut over DNS',
          body: 'Import your Compose stacks or Git repos, issue Let\'s Encrypt certificates, and switch DNS records cleanly.',
        },
      ],
      zh: [
        {
          title: '在控制节点一键执行 SHA-256 校验安装',
          body: '在 Ubuntu 24.04+ 或 Debian 13+ 主机上启动单个 webcasa 服务，无需初始化任何外部数据库。',
        },
        {
          title: '通过两阶段 TOFU SSH 无感挂载既有服务器',
          body: '直连现有 Docker 主机并核验公钥指纹，无需在目标主机安装守护进程或中断在途业务。',
        },
        {
          title: '预检签发证书并平滑切换流量',
          body: '导入 Git 仓库或 Compose 栈，完成健康检查与证书签发后平滑切换域名解析。',
        },
      ],
    },
    faqs: {
      en: [
        {
          q: 'Is Web.Casa 2.0 open source like Coolify?',
          a: 'Yes. Web.Casa 2.0 is dual-licensed under MIT OR Apache-2.0 with zero seat limits or host count restrictions.',
        },
      ],
      zh: [
        {
          q: 'Web.Casa 2.0 也像 Coolify 一样完全免费开源吗？',
          a: '是的。Web.Casa 2.0 采用 MIT OR Apache-2.0 双许可开源，无任何主机数量、席位或功能锁限制。',
        },
      ],
    },
    relatedFeatures: ['single-binary-turso', 'agentless-ssh', 'mcp-ai-ops'],
  },
  {
    slug: 'dokploy-alternative',
    competitorName: 'Dokploy',
    accent: 'emerald',
    icon: 'ssh',
    productScreens: ['ssh-servers', 'deployments-pin'],
    seoTitle: {
      en: 'Agentless Dokploy Alternative without Docker Swarm | Web.Casa 2.0',
      zh: '无需 Docker Swarm 的轻量 Dokploy 替代方案对比 | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Compare Web.Casa 2.0 vs Dokploy: agentless SSH multi-host orchestration without Docker Swarm, embedded Turso vs Postgres+Redis, and Pingora edge routing.',
      zh: '客观对比 Web.Casa 2.0 与 Dokploy：纯标准 SSH 无 Agent 多机编排（无需组建 Docker Swarm）、嵌入式 Turso 单二进制对比 Node+Postgres+Redis+Traefik 架构。',
    },
    cardSummary: {
      en: 'Multi-host Docker over standard SSH without Swarm setup, backed by Pingora & embedded Turso.',
      zh: '无需初始化 Docker Swarm 即可标准 SSH 跨机部署，内置 Pingora 与嵌入式 Turso。',
    },
    h1: {
      en: 'Multi-host Docker over standard SSH, without Swarm',
      zh: '无需组建 Swarm，纯 SSH 直连编排多机容器',
    },
    lead: {
      en: 'Dokploy delivers a clean Node.js deployment dashboard built on Postgres, Redis, Traefik, and Docker Swarm. Web.Casa 2.0 eliminates both the multi-container control plane and Swarm cluster coupling in favor of one Rust binary and pure-Rust russh.',
      zh: 'Dokploy 提供了优秀的现代部署体验，但其底层依赖 Node.js、PostgreSQL、Redis、Traefik 以及 Docker Swarm 集群模式。Web.Casa 2.0 则将控制面与反代收敛为单个 Rust 二进制，直接通过标准 SSH 编排独立 Docker 主机。',
    },
    rows: {
      en: [
        {
          dimension: 'Multi-Node Mechanism',
          webcasa: 'Standard SSH (russh) to plain Docker hosts (zero Swarm required)',
          other: 'Docker Swarm cluster join / remote setup',
        },
        {
          dimension: 'Control-Plane Storage',
          webcasa: 'Embedded Turso file (<data_dir>/data/webcasa.db)',
          other: 'Dedicated PostgreSQL + Redis containers',
        },
        {
          dimension: 'Reverse Proxy Plane',
          webcasa: 'Embedded Rust Pingora with 4.2 ms atomic peer swaps',
          other: 'Traefik container',
        },
        {
          dimension: 'Rollback Safeguards',
          webcasa: 'Golden Deployment Pinning + full Restore Plan diff preview',
          other: 'Standard deployment history rollback',
        },
        {
          dimension: 'AI Agent Integration',
          webcasa: 'Built-in 8-tool /mcp server with mandatory human approval',
          other: 'External API / manual scripting',
        },
      ],
      zh: [
        {
          dimension: '多节点纳管模式',
          webcasa: '标准 SSH 直连普通 Docker 主机（无需开启 Docker Swarm）',
          other: '依赖 Docker Swarm 集群节点加入或远端配置',
        },
        {
          dimension: '控制面数据存储',
          webcasa: '单文件嵌入式 Turso（零外部数据库容器）',
          other: '需常驻 PostgreSQL 与 Redis 容器',
        },
        {
          dimension: '边缘反向代理',
          webcasa: '编译内置 Cloudflare Pingora（4.2 ms 内存无锁切换）',
          other: '独立 Traefik 容器',
        },
        {
          dimension: '回滚防呆与保护',
          webcasa: '黄金版本固定（防 GC 误删）+ Restore Plan 差异比对预检',
          other: '常规历史记录重部署/回滚',
        },
        {
          dimension: 'AI 运维协议支持',
          webcasa: '原生内置 8 工具 /mcp 端点 + 高危操作强制人工批准',
          other: '依赖常规 REST API 自行封装',
        },
      ],
    },
    whenChooseOther: {
      en: [
        'Your infrastructure already standardizes on Docker Swarm overlay services.',
        'Your team prefers extending a TypeScript / Next.js backend stack.',
      ],
      zh: [
        '你的既有基础设施已经围绕 Docker Swarm 服务模型深度构建。',
        '你的团队希望直接基于 TypeScript / Node.js 源码做内部定制。',
      ],
    },
    whenChooseWebcasa: {
      en: [
        'You want plain, independent Docker hosts managed over SSH without Swarm overlay complexity.',
        'You need a single-binary control plane that runs without local Docker in control-plane mode.',
        'You want full Chinese/English bilingual support and human-approved MCP AI DevOps.',
      ],
      zh: [
        '你希望远端主机保持干净独立的原生 Docker 与 Docker Compose，不引入 Swarm 状态耦合。',
        '你需要在跳板机以无本机 Docker 的 control-plane 模式轻量遥控多台业务机。',
        '你需要开箱即用的 100% 中英双语离线界面与原生 MCP AI 运维闭环。',
      ],
    },
    migrationSteps: {
      en: [
        {
          title: 'Boot Web.Casa 2.0 alongside your fleet',
          body: 'Deploy the single binary on a 2 GB control VPS in under two minutes.',
        },
        {
          title: 'Connect standalone Docker servers via SSH',
          body: 'Pin host keys with TOFU and deploy Compose stacks with per-service 0400 /run/secrets.',
        },
        {
          title: 'Pin your golden release in Web.Casa',
          body: 'Lock verified deployments against GC and monitor dynamic ports automatically.',
        },
      ],
      zh: [
        {
          title: '两分钟拉起单二进制控制节点',
          body: '在任意 2 GB 轻量主机完成 SHA-256 校验安装。',
        },
        {
          title: '以纯 SSH 模式接入独立 Docker 节点',
          body: '完成 TOFU 公钥锁定，直接下发单容器或隔离密钥的 Docker Compose 栈。',
        },
        {
          title: '开启黄金版本固定与自动巡检',
          body: '固定生产稳定版镜像并交由 60 秒巡检器守护上游端口。',
        },
      ],
    },
    faqs: {
      en: [
        {
          q: 'Does Web.Casa support Docker Compose deployments on remote SSH servers?',
          a: 'Yes. Web.Casa supports remote pure-image Compose stacks with control-plane instance namespacing and per-service /run/secrets isolation.',
        },
      ],
      zh: [
        {
          q: '不开启 Swarm 的情况下，Web.Casa 能跨远端 SSH 主机部署 Docker Compose 栈吗？',
          a: '完全支持，并且会自动为每个控制面实例隔离命名空间，按服务独立挂载 0400 权限的 /run/secrets 密钥文件。',
        },
      ],
    },
    relatedFeatures: ['agentless-ssh', 'restore-plan-and-pinning', 'pingora-reverse-proxy'],
  },
  {
    slug: 'caprover-dokku-alternative',
    competitorName: 'Dokku & CapRover',
    accent: 'amber',
    icon: 'compose',
    productScreens: ['new-project', 'projects'],
    seoTitle: {
      en: 'Modern Multi-Host Dokku & CapRover Alternative in Rust | Web.Casa 2.0',
      zh: '现代多主机 Dokku 与 CapRover 替代方案对比 | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Outgrowing single-node Dokku or Swarm-bound CapRover? Discover how Web.Casa 2.0 brings multi-host SSH orchestration, bilingual UI, and MCP AI Ops in one Rust binary.',
      zh: '当单机 Dokku 或绑定 Swarm 的 CapRover 难以满足跨主机协同与现代可观测需求时，了解 Web.Casa 2.0 如何以单二进制实现跨机编排与 AI 运维。',
    },
    cardSummary: {
      en: 'Keep Dokku-class lightness while gaining a full bilingual UI, multi-host SSH, and Restore Plan diffs.',
      zh: '延续 Dokku 级极简资源占用，同时获得现代双语控制台、跨主机 SSH 编排与还原预检。',
    },
    h1: {
      en: 'Dokku-class frugality with multi-host UI and MCP Ops',
      zh: '延续 Dokku 级轻量，补齐多机可视化与 AI 运维',
    },
    lead: {
      en: 'Dokku is beloved for staying tiny on a single VPS, while CapRover added a friendly web UI over Docker Swarm. Web.Casa 2.0 bridges both worlds: a 62 MB single-binary footprint with first-class multi-host SSH, Compose stacks, and live browser PTY terminals.',
      zh: 'Dokku 因单机极致轻量深受极客喜爱，CapRover 则在 Swarm 之上提供了早期 Web 界面。Web.Casa 2.0 同时兼顾两者优势：保持 ~62 MB 极低内存占用，同时提供多机无 Agent 编排、托管数据库与浏览器实时容器终端。',
    },
    rows: {
      en: [
        {
          dimension: 'Multi-Server Support',
          webcasa: 'First-class agentless SSH fleet management from one console',
          other: 'Dokku: single-host focused; CapRover: requires Docker Swarm',
        },
        {
          dimension: 'Web Console & Terminal',
          webcasa: 'Full bilingual React console + Action Center + WebSocket PTY',
          other: 'Dokku: CLI-only core; CapRover: classic single-language SPA',
        },
        {
          dimension: 'Database Backups',
          webcasa: 'Built-in encrypted S3 backup policies, preflight & guided restore',
          other: 'Plugin scripts or manual cron jobs',
        },
        {
          dimension: 'AI DevOps Readiness',
          webcasa: 'Native /mcp server with 8 tools & human approval workflow',
          other: 'None built in',
        },
      ],
      zh: [
        {
          dimension: '多服务器扩展能力',
          webcasa: '一套控制台通过无 Agent SSH 统一纳管多台独立主机',
          other: 'Dokku 聚焦单机；CapRover 强依赖 Docker Swarm',
        },
        {
          dimension: '可视化与容器交互终端',
          webcasa: '全量中英双语控制台 + 全局行动中心 + 浏览器直连 PTY 终端',
          other: 'Dokku 核心纯命令行；CapRover 为早期单语界面',
        },
        {
          dimension: '托管数据库备份恢复',
          webcasa: '内置加密 S3 备份策略、连通预检与可视化恢复向导',
          other: '需额外安装插件或手写定时脚本',
        },
        {
          dimension: 'AI Agent 协同能力',
          webcasa: '编译内置 /mcp 8 大工具与人工独立审批流',
          other: '无原生支持',
        },
      ],
    },
    whenChooseOther: {
      en: [
        'You strictly want a pure bash/CLI single-server git-push workflow with zero web UI (Dokku).',
      ],
      zh: [
        '你只需要纯命令行 Git Push 管理单台个人机器，完全不需要任何 Web 控制台（Dokku）。',
      ],
    },
    whenChooseWebcasa: {
      en: [
        'You manage two or more VPS instances across providers and want one low-RAM control plane.',
        'You need visual Restore Plan rollback diffs, managed database backups, and browser PTY access.',
      ],
      zh: [
        '你手头有两台以上跨云厂商的 VPS，希望用一个超低内存的控制面集中编排与巡检。',
        '你需要直观的回滚差异预检、托管数据库 S3 备份与浏览器直连排障终端。',
      ],
    },
    migrationSteps: {
      en: [
        {
          title: 'Deploy Web.Casa 2.0 on your primary or bastion VPS',
          body: 'Uses ~62 MB RAM so it coexists peacefully on modest hardware.',
        },
        {
          title: 'Add webcasa.json or import existing Dockerfiles',
          body: 'Point projects at your Git repositories or Compose definitions.',
        },
        {
          title: 'Cut over domains with zero-downtime Let\'s Encrypt TLS',
          body: 'Validate via staging certificates first, then switch DNS.',
        },
      ],
      zh: [
        {
          title: '在主节点或轻量跳板机部署 Web.Casa 2.0',
          body: '仅约 62 MB 常驻内存，不挤压原有应用资源。',
        },
        {
          title: '接入 Git 仓库或现有 Dockerfile / Compose',
          body: '离线自动识别构建预设与暴露端口。',
        },
        {
          title: '签发证书并无损切流',
          body: '通过 Pingora 完成自动 HTTPS 终结与平滑切换。',
        },
      ],
    },
    faqs: {
      en: [
        {
          q: 'Does Web.Casa support pure static websites without spinning up a container per site?',
          a: 'Yes. Static presets map directly to ProjectType::Static so static frontends consume zero container overhead.',
        },
      ],
      zh: [
        {
          q: '部署纯静态前端网站需要为每个站点跑一个 Nginx 容器吗？',
          a: '不需要！Static 预设直接映射为 ProjectType::Static，零额外容器开销。',
        },
      ],
    },
    relatedFeatures: ['compose-and-git', 'managed-databases', 'browser-pty-and-action-center'],
  },
  {
    slug: 'nginx-proxy-manager-caddy-upgrade',
    competitorName: 'Nginx Proxy Manager & Web.Casa v1',
    accent: 'rose',
    icon: 'route',
    productScreens: ['domains-tls', 'security-gate'],
    seoTitle: {
      en: 'Upgrade from Nginx Proxy Manager or Caddy Panel to Full PaaS | Web.Casa 2.0',
      zh: '从 Nginx Proxy Manager 或 Web.Casa v1 升级到全栈自托管 PaaS | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Move beyond manual container ports and reverse-proxy-only panels. Combine Pingora auto-HTTPS, Git/Compose builds, managed databases, and MCP AI Ops in one binary.',
      zh: '不止于手填反代端口。将 Pingora 自动 HTTPS、Git/Compose 自动构建、无 Agent 多机 SSH、托管数据库备份与 MCP AI 运维统一在单个二进制中。',
    },
    cardSummary: {
      en: 'Stop wiring manual ports into a proxy GUI. Unify builds, SSH hosts, databases, and Pingora TLS.',
      zh: '告别手动启动容器再填反代端口的割裂工作流，统一构建、多机 SSH、数据库与 Pingora TLS。',
    },
    h1: {
      en: 'Beyond proxy panels: unify builds, hosts, and TLS',
      zh: '不止于反代面板，打通构建、多机与数据库闭环',
    },
    lead: {
      en: 'Reverse-proxy GUIs like Nginx Proxy Manager (and our own archived Web.Casa v1 for Caddy) solve TLS certificates, but still leave you SSHing into servers manually to build images, rotate secrets, back up Postgres, and fix drifted ports. Web.Casa 2.0 closes the entire loop.',
      zh: '像 Nginx Proxy Manager（以及归档于 v1.web.casa 的初代 Caddy 面板）解决了证书可视化，但你依然需要手工 SSH 登录每台服务器拉代码、管密钥、写数据库备份脚本、修端口变化。Web.Casa 2.0 用同样轻量的单二进制打通了完整生命周期。',
    },
    rows: {
      en: [
        {
          dimension: 'Core Scope',
          webcasa: 'Full PaaS: Git/Compose builds + Pingora TLS + Managed DBs + SSH + MCP',
          other: 'Reverse proxy & TLS forwarding GUI only',
        },
        {
          dimension: 'Dynamic Container Port Drift',
          webcasa: 'Automatically detected every 60s and healed in Pingora',
          other: 'Breaks upstream until you manually edit the port in the UI',
        },
        {
          dimension: 'Secrets & Rollbacks',
          webcasa: 'AES-256-GCM secrets, Golden Pinning & Restore Plan diffs',
          other: 'Managed manually outside the panel',
        },
        {
          dimension: 'Resource Overhead',
          webcasa: 'Single Rust binary (~62 MB RSS)',
          other: 'NPM: Node + Python + Nginx/SQLite-or-MySQL container (~200 MB+)',
        },
      ],
      zh: [
        {
          dimension: '能力边界',
          webcasa: '全栈 PaaS：Git/Compose 构建 + Pingora 反代 + 托管数据库 + 多机 SSH + MCP',
          other: '仅管理反向代理转发与证书申请',
        },
        {
          dimension: '容器重启端口变化',
          webcasa: '60 秒巡检自动识别最新动态端口并无损热刷路由表',
          other: '网关直接 502，需人工登录后台手改转发端口',
        },
        {
          dimension: '密钥与版本回滚',
          webcasa: 'AES-256-GCM 静态加密、0400 密钥隔离、版本固定与还原方案比对',
          other: '完全依赖面板外手工维护 .env 与镜像标签',
        },
        {
          dimension: '自身资源占用',
          webcasa: '单个精简 Rust 二进制（约 62 MB）',
          other: 'NPM 需运行含 Node + Nginx 的复合容器（约 200 MB+）',
        },
      ],
    },
    whenChooseOther: {
      en: [
        'You only run static LAN appliances (like NAS or Home Assistant) and never build apps or manage Docker containers.',
      ],
      zh: [
        '你只在家庭内网转发固定 IP 的软路由/NAS 硬件设备，完全不涉及容器部署与应用生命周期管理。',
      ],
    },
    whenChooseWebcasa: {
      en: [
        'You deploy web apps, APIs, Compose stacks, or databases on Linux VPS servers and want automatic TLS without manual port juggling.',
        'You are upgrading from Web.Casa v1 and want multi-host SSH orchestration plus 8-tool MCP AI Ops.',
      ],
      zh: [
        '你在云主机或独立服务器上运行 Web 应用、API、Compose 栈与数据库，希望发布即自动配好路由与证书。',
        '你是 Web.Casa v1 用户，希望升级获得跨主机无 Agent 纳管、托管数据库备份与原生 MCP AI 运维能力。',
      ],
    },
    migrationSteps: {
      en: [
        {
          title: 'Keep v1 reference docs handy at v1.web.casa',
          body: 'Web.Casa v1 remains archived online while v2.0 runs cleanly on fresh data directories.',
        },
        {
          title: 'Install Web.Casa 2.0 and import workloads',
          body: 'Register local or remote Docker workloads and configure DNS credentials once.',
        },
        {
          title: 'Enable Let\'s Encrypt and retire manual proxy port rules',
          body: 'Let Pingora and the 60s health loop manage upstream ports automatically.',
        },
      ],
      zh: [
        {
          title: '旧版 v1 文档继续保留在 v1.web.casa',
          body: 'v2.0 为全新 Rust 架构，使用独立 /var/lib/webcasa 数据目录干净启动。',
        },
        {
          title: '导入容器项目与加密 DNS 凭据',
          body: '一次性接入项目与托管数据库，不再手工维护零散端口映射。',
        },
        {
          title: '交由 Pingora 与 60s 巡检自动接管流量',
          body: '自动签发续期证书并在容器重启时自动同步动态端口。',
        },
      ],
    },
    faqs: {
      en: [
        {
          q: 'Can Web.Casa 2.0 still proxy to external upstream services?',
          a: 'Yes, alongside full lifecycle management for static sites, Dockerfiles, Compose stacks, and managed databases.',
        },
      ],
      zh: [
        {
          q: 'Web.Casa v1 还会保留访问吗？',
          a: '会的，初代 Caddy 面板官网与文档已永久归档于 https://v1.web.casa 供存量用户查阅。',
        },
      ],
    },
    relatedFeatures: ['pingora-reverse-proxy', 'security-and-offline-console', 'single-binary-turso'],
  },
];

export const SOLUTIONS_LIST: SolutionEntry[] = [
  {
    slug: 'low-memory-vps-paas',
    accent: 'blue',
    icon: 'binary',
    productScreen: 'projects',
    seoTitle: {
      en: 'Self-Hosted PaaS for 2GB RAM VPS: Run More Apps in Less Memory | Web.Casa',
      zh: '2GB 小内存 VPS 自托管 PaaS 最佳实践：把 95% 内存留给业务 | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Deploy a full self-hosted PaaS with auto-HTTPS, Git builds, and managed Postgres on a 1 vCPU / 2 GB Linux VPS. Web.Casa 2.0 uses ~62 MB RAM with zero external control DBs.',
      zh: '在 1 vCPU / 2 GB 轻量云主机上跑满全栈应用与自动 HTTPS。Web.Casa 2.0 控制面仅占约 62 MB 内存，无需外挂 Postgres 或 Redis 控制容器。',
    },
    cardTitle: {
      en: 'Self-Hosted PaaS on 2 GB VPS',
      zh: '2GB 小内存 VPS 自托管 PaaS',
    },
    cardSummary: {
      en: 'How to fit TLS edge routing, control plane, Postgres, and 4 web apps on one $5 Linux VPS without OOM kills.',
      zh: '如何在单台百元级 2GB 内存 Linux 主机上同时稳定运行控制面、反代、数据库与多个 Web 服务而不触发 OOM。',
    },
    h1: {
      en: 'Run full-stack PaaS on a 2 GB VPS in 62 MB RAM',
      zh: '2 GB 云主机跑满全栈应用，控制面仅占 62 MB',
    },
    lead: {
      en: 'Developers buy $4 to $8 Linux VPS instances to ship side projects and micro-SaaS apps economically, only to watch heavy multi-container PaaS panels trigger Linux OOM-killer during the first build. Web.Casa 2.0 is architected specifically against a 1 vCPU / 2 GB budget.',
      zh: '独立开发者与小团队购买 2 GB 轻量 VPS 是为了高性价比上线产品，但传统多容器 PaaS 面板刚装好就吃掉大半内存，第一次拉镜像构建便触发 OOM 死机。Web.Casa 2.0 将“1 vCPU / 2 GB 稳定运行全功能”作为硬性架构指标。',
    },
    budgetTitle: {
      en: 'Real-world 2,048 MB RAM allocation on Ubuntu 24.04',
      zh: '单台 2,048 MB 内存 Ubuntu 24.04 主机真实内存分配账本',
    },
    budgetItems: {
      en: [
        { item: 'Linux Kernel, systemd & Dockerd', spec: '~310 MB', note: 'Baseline Ubuntu 24.04 LTS overhead' },
        { item: 'Web.Casa 2.0 (API + Turso + Pingora + UI)', spec: '~62 MB', note: 'Single stripped Rust binary, 0 external DBs' },
        { item: 'Static Frontend Sites (Astro / React)', spec: '0 MB extra', note: 'Served via ProjectType::Static without Nginx containers' },
        { item: 'Managed PostgreSQL 18 + 3 App Containers', spec: '~1,670 MB available', note: 'Over 80% of host RAM stays dedicated to your workloads' },
      ],
      zh: [
        { item: 'Linux 内核、systemd 与 Docker 守护进程', spec: '~310 MB', note: 'Ubuntu 24.04 LTS 基础系统开销' },
        { item: 'Web.Casa 2.0（控制面 + Turso + Pingora + UI）', spec: '~62 MB', note: '单个 Rust 二进制，0 外部控制面数据库' },
        { item: '多个纯静态前端站点（Astro / Vite）', spec: '0 MB 额外容器', note: 'ProjectType::Static 原生分发，免拉起冗余 Nginx 容器' },
        { item: '业务容器与托管 PostgreSQL 可用余量', spec: '~1,670 MB 可用', note: '超过 80% 的物理内存真正服务于你的业务代码' },
      ],
    },
    steps: {
      en: [
        {
          title: 'Use Static presets for frontends',
          body: 'Deploy marketing sites and docs as ProjectType::Static so they consume zero per-site container memory.',
        },
        {
          title: 'Offload builds or scale out seamlessly via Control-Plane mode',
          body: 'When traffic grows, attach a second $5 worker VPS over agentless SSH without reinstalling your control plane.',
        },
        {
          title: 'Pin one golden build and let housekeeping reclaim disk',
          body: 'Pin your active production release so automated Docker cleanup safely frees unused layers on 20-40 GB SSDs.',
        },
      ],
      zh: [
        {
          title: '前端项目优先采用原生 Static 预设',
          body: '将博客、官网与文档编译为静态产物直出，彻底省去每个站点一个 Web 容器的内存底噪。',
        },
        {
          title: '负载增长时零迁移横向挂载第 2 台 SSH 机器',
          body: '无需重装控制面，输入新机器 SSH 信息完成 TOFU 指纹锁定即可把新容器调度过去。',
        },
        {
          title: '配合版本固定（Pinning）安全释放小容量 SSD',
          body: '锁定当前黄金版本后放心开启镜像清理，避免 40 GB 云盘被陈旧构建层塞满。',
        },
      ],
    },
    codeLang: 'shellscript',
    codeSnippet: `curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/v2/scripts/install.sh \\
  | sudo WEBCASA_VERSION=v2.0.0-rc.10 bash`,
    faqs: {
      en: [
        {
          q: 'Does running on ARM64 VPS instances (like Hetzner CAX or Oracle ARM) work out of the box?',
          a: 'Yes. Every Web.Casa 2.0 release publishes native stripped linux-x86_64 and linux-aarch64 binaries plus multi-arch GHCR images.',
        },
      ],
      zh: [
        {
          q: '支持甲骨文 ARM、Hetzner CAX 等 ARM64 架构的高性价比 VPS 吗？',
          a: '原生支持。每次发版均同步构建经过 GLIBC <= 2.39 校验的 linux-x86_64 与 linux-aarch64 原生二进制及多架构镜像。',
        },
      ],
    },
    relatedFeatures: ['single-binary-turso', 'compose-and-git', 'restore-plan-and-pinning'],
  },
  {
    slug: 'agentless-multi-server-docker',
    accent: 'amber',
    icon: 'ssh',
    productScreen: 'ssh-servers',
    seoTitle: {
      en: 'Multi-Server Docker Management over SSH (Zero Agent, Zero K8s) | Web.Casa',
      zh: '无 Agent 多服务器 Docker 集中管理：告别 K8s 与 Swarm 复杂度 | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Manage Docker containers and Compose stacks across Hetzner, OVH, AWS, and bare-metal servers from one control plane over pure SSH without Kubernetes or remote agents.',
      zh: '跨不同云厂商与裸金属机房集中编排多台 Linux Docker 服务器。无需 Kubernetes、无需 Swarm、无需远端 Agent，纯标准 SSH 即可安全纳管。',
    },
    cardTitle: {
      en: 'Agentless Multi-Server Docker',
      zh: '无 Agent 跨机房 Docker 编排',
    },
    cardSummary: {
      en: 'Orchestrate 2 to 50 independent Linux hosts across regions without Kubernetes or Swarm overlay fragility.',
      zh: '跨多云与裸金属机房管理多台独立 Docker 主机，无需承受 K8s 或跨公网 Swarm Overlay 网络的脆弱性。',
    },
    h1: {
      en: 'Multi-cloud Docker fleets without Kubernetes overhead',
      zh: '跨云编排多台 Docker 主机，告别 K8s 运维重担',
    },
    lead: {
      en: 'Running Docker Swarm or Kubernetes control planes across public internet links between different providers frequently suffers from split-brain quorum loss. Web.Casa treats every server as an independent, self-contained Docker host orchestrated cleanly over TOFU-pinned SSH.',
      zh: '在不同云厂商的公网链路之间强组 Kubernetes 或 Docker Swarm 极易因网络抖动引发脑裂与Overlay断网。Web.Casa 2.0 让每台远端服务器保持最纯粹独立的原生 Docker 状态，通过加密 SSH 安全下发编排与巡检。',
    },
    budgetTitle: {
      en: 'Architecture comparison for a 5-server cross-provider fleet',
      zh: '5 节点跨云厂商集群的运维复杂度对比',
    },
    budgetItems: {
      en: [
        { item: 'Control-Plane Node (`control-plane` profile)', spec: '0 local Docker needed', note: '48 MB RAM bastion orchestrates all 5 hosts' },
        { item: 'Worker Host Requirement', spec: 'OpenSSH + Docker', note: 'Zero custom kernel modules or agent daemons' },
        { item: 'Network Partition Behavior', spec: 'Workloads keep running', note: 'No etcd quorum loss or Swarm raft stalls' },
        { item: 'Container Port Drift Recovery', spec: '60s Auto-Reconcile', note: 'Updates Pingora peer table automatically' },
      ],
      zh: [
        { item: '控制节点（control-plane 纯控制模式）', spec: '本机 0 Docker 依赖', note: '48 MB 内存跳板机即可统管全部远端节点' },
        { item: '业务节点准入要求', spec: '仅标准 SSH + Docker', note: '零私有内核模块、零远端常驻 Agent' },
        { item: '公网抖动时故障隔离性', spec: '业务容器照常独立运行', note: '彻底不存在 etcd 仲裁丢失或 Raft 脑裂风险' },
        { item: '重启后动态端口同步', spec: '60 秒自动巡检自愈', note: '自动修正 Pingora 边缘网关转发目标' },
      ],
    },
    steps: {
      en: [
        {
          title: 'Boot Web.Casa in Docker-free control-plane mode',
          body: 'Keep your management plane isolated from workload containers.',
        },
        {
          title: 'Probe and lock each server ED25519 fingerprint',
          body: 'Verify the host key once via two-stage TOFU before storing AES-256-GCM credentials.',
        },
        {
          title: 'Deploy, inspect metrics, and open browser PTY shells anywhere',
          body: 'Target any registered SSH host right from the project configurator.',
        },
      ],
      zh: [
        {
          title: '以无 Docker 的 control-plane 模式独立部署控制面',
          body: '控制面与业务执行面物理隔离，架构清晰稳固。',
        },
        {
          title: '执行双阶段 TOFU 主机公钥指纹锁定',
          body: '先探测指纹确认机器身份，再静态加密保存 SSH 私钥。',
        },
        {
          title: '在创建向导一键选定目标主机并随时打开浏览器 PTY',
          body: '像操作本机容器一样查看远端状态、挂载隔离密钥与进入交互终端。',
        },
      ],
    },
    codeLang: 'shellscript',
    codeSnippet: `curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/v2/scripts/install.sh \\
  | sudo WEBCASA_PROFILE=control-plane WEBCASA_VERSION=v2.0.0-rc.10 bash`,
    faqs: {
      en: [
        {
          q: 'What prevents accidental deletion of an SSH server that still runs production apps?',
          a: 'Web.Casa runs a transactional deletion-preview check and blocks removal whenever active containers, Compose stacks, or bound environments reference the host.',
        },
      ],
      zh: [
        {
          q: '如何防止运维人员误删仍在跑生产容器的 SSH 服务器记录？',
          a: '删除弹窗与后端事务层均强制执行实时引用预检，只要存在活跃容器、Compose 栈或环境绑定便自动阻断删除。',
        },
      ],
    },
    relatedFeatures: ['agentless-ssh', 'browser-pty-and-action-center', 'security-and-offline-console'],
  },
  {
    slug: 'ai-agent-mcp-devops',
    accent: 'rose',
    icon: 'mcp',
    productScreen: 'action-center',
    seoTitle: {
      en: 'Safe MCP Server for AI DevOps: Claude Code & Codex Operations | Web.Casa',
      zh: 'AI Agent 生产运维最佳实践：Claude Code / Codex 安全接入 MCP | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Let Claude Code, Codex, and Cursor diagnose outages, recall vector incident memory, and plan deployments via /mcp while enforcing human approval on every SSH mutation.',
      zh: '让 Claude Code、Codex 与 Cursor 通过原生 /mcp 秒级诊断生产故障并检索历史向量经验，同时对一切高危 SSH 写操作实施强制人工独立审批。',
    },
    cardTitle: {
      en: 'Human-Gated MCP AI DevOps',
      zh: '受控的 Claude / Codex MCP 运维',
    },
    cardSummary: {
      en: 'Connect coding agents to live infrastructure telemetry with automatic secret redaction and non-bypassable human approval.',
      zh: '打通编码 Agent 到生产遥测的最后一公里：自动脱敏密钥、向量经验记忆、杜绝 AI 越权自批。',
    },
    h1: {
      en: 'Safe production MCP ops for Claude Code and Codex',
      zh: '让 Claude 与 Codex 安全值班，杜绝越权操作',
    },
    lead: {
      en: 'AI coding agents excel at correlating logs, health probes, and past postmortems, yet giving them unrestricted shell execution on production hosts violates basic change control. Web.Casa builds a formal MCP governance boundary directly into the PaaS control plane.',
      zh: 'AI 编码助手极擅长关联分析构建报错、容器探针与历史排障记录，但绝不能因此向它敞开不受控的生产 root shell。Web.Casa 2.0 将符合变更审计规范的 MCP 治理边界直接内建于 PaaS 核心之中。',
    },
    budgetTitle: {
      en: 'Three-tier MCP permission & safety boundary',
      zh: 'Web.Casa /mcp 三级安全权限治理模型',
    },
    budgetItems: {
      en: [
        { item: 'Read & Diagnose (`project_diagnose`, `ssh_inspect`)', spec: 'Auto-Redacted', note: 'Strips secret env values and tokens before output' },
        { item: 'Incident Memory (`memory_record`, `memory_search`)', spec: 'Turso F32_BLOB(384)', note: 'Persists team debugging knowledge locally' },
        { item: 'Deployment Planning (`deploy_plan`, `verify_production`)', spec: 'Read-Only Dry Run', note: 'Validates readiness without mutating state' },
        { item: 'Remote Mutation (`ssh_request_action`)', spec: 'Human Approval Gate', note: 'MCP API key cannot self-approve; operator clicks in UI' },
      ],
      zh: [
        { item: '只读巡检与诊断（project_diagnose / ssh_inspect）', spec: '自动敏感脱敏', note: '返回大模型前自动抹除密钥与连接口令' },
        { item: '组织排障记忆（memory_record / memory_search）', spec: '本地 384 维向量', note: '经验沉淀在本地 Turso，数据不出私域存储' },
        { item: '发布规划与生产核验（deploy_plan / verify_production）', spec: '零副作用预检', note: '核验健康探针与还原就绪度' },
        { item: '远端变更申请（ssh_request_action）', spec: '强制人工独立批准', note: '禁止 API Key 自批，必须由管理员在行动中心放行' },
      ],
    },
    steps: {
      en: [
        {
          title: 'Mint a project-scoped MCP token',
          body: 'Scope the token exclusively to the service your coding agent maintains.',
        },
        {
          title: 'Add the /mcp endpoint to Claude Code, Codex, or Cursor',
          body: 'Zero wrapper binaries or Python bridge scripts to maintain.',
        },
        {
          title: 'Review and approve high-risk proposals in Action Center',
          body: 'Every approved action executes over TOFU-pinned russh with a permanent audit record.',
        },
      ],
      zh: [
        {
          title: '签发绑定特定项目作用域的 MCP 访问密钥',
          body: '最小权限隔离，防止单一仓库 Agent 触碰其他业务线。',
        },
        {
          title: '在 Claude Code / Codex / Cursor 填入 /mcp 地址',
          body: '无需额外安装 Python 或 Node 本地桥接进程。',
        },
        {
          title: '在控制台行动中心一键审阅并放行变更',
          body: '所有批准与执行结果全程写入结构化安全审计日志。',
        },
      ],
    },
    codeLang: 'shellscript',
    codeSnippet: `# Register Web.Casa native /mcp endpoint in Claude Code with a project-scoped token
claude mcp add --transport http webcasa http://127.0.0.1:3000/mcp \\
  --header "Authorization: Bearer wc_mcp_scoped_project_token"`,
    faqs: {
      en: [
        {
          q: 'Can an attacker who steals an MCP token execute arbitrary SSH commands immediately?',
          a: 'No. Because MCP tokens are cryptographically barred from approving ssh_request_action proposals, destructive SSH mutations cannot execute without an independent human operator session.',
        },
      ],
      zh: [
        {
          q: '假如开发者的本地 MCP Token 不慎泄露，攻击者能直接通过它执行高危 SSH 命令吗？',
          a: '不能。因为权限内核硬性禁止 MCP Token 批准 ssh_request_action 工单，没有控制台管理员的独立会话确认，任何高危 SSH 写请求都无法落地执行。',
        },
      ],
    },
    relatedFeatures: ['mcp-ai-ops', 'browser-pty-and-action-center', 'security-and-offline-console'],
  },
  {
    slug: 'self-hosted-vercel-railway-alternative',
    accent: 'emerald',
    icon: 'route',
    productScreen: 'deployments-pin',
    seoTitle: {
      en: 'Open-Source Self-Hosted Vercel & Railway Alternative | Web.Casa 2.0',
      zh: '开源私有化 Vercel 与 Railway 替代方案：可预测成本与数据主权 | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Replace per-seat and bandwidth overage bills with your own Linux hardware. Get Git deployments, wildcard Let\'s Encrypt HTTPS, managed Postgres/Redis, and instant rollbacks.',
      zh: '告别按席位计费与高昂流量账单。在自有 Linux 服务器上获得 Git 自动构建、泛域名自动 HTTPS、一键托管 Postgres/Redis 与零停机版本回滚。',
    },
    cardTitle: {
      en: 'Self-Hosted Vercel & Railway Alternative',
      zh: '开源私有化 Vercel / Railway 替代',
    },
    cardSummary: {
      en: 'Cloud-grade Git deploys, preview domains, managed databases, and pinned rollbacks with flat VPS pricing.',
      zh: '以固定低廉的自有服务器成本，获得云平台级 Git 部署、泛域名 TLS、托管数据库与秒级回滚。',
    },
    h1: {
      en: 'Cloud developer workflow at fixed VPS economics',
      zh: '云平台级 Git 研发流，固定服务器成本与数据主权',
    },
    lead: {
      en: 'Managed PaaS platforms feel magical until team seats, background workers, and database egress multiply your monthly bill tenfold. Web.Casa 2.0 gives your team Git-driven deployments, Pingora edge TLS, and managed databases on hardware you own.',
      zh: '托管云平台在起步阶段非常省心，但随着团队人数增加、后台常驻任务增多与数据库流量飙升，月度账单往往成倍膨胀。Web.Casa 2.0 让你在自有云主机或本地机房服务器上一键复刻现代云研发流。',
    },
    budgetTitle: {
      en: 'What your team gets out of the box (MIT OR Apache-2.0)',
      zh: '开箱即得的私有化云平台能力清单（MIT OR Apache-2.0）',
    },
    budgetItems: {
      en: [
        { item: 'Team Seats & Projects', spec: 'Unlimited ($0)', note: 'RBAC, audit logs, and bilingual UI included' },
        { item: 'Frontend & Full-Stack Builds', spec: 'Static / Docker / Compose', note: 'Auto-detected via webcasa.json' },
        { item: 'Edge TLS & Wildcard Domains', spec: 'Cloudflare Pingora', note: 'Zero-downtime swaps + Let\'s Encrypt DNS-01' },
        { item: 'Stateful Backing Services', spec: 'PG / Redis / Mongo / MariaDB', note: 'With encrypted S3 backup & restore policies' },
      ],
      zh: [
        { item: '团队成员席位与项目数', spec: '无限制（$0 开源）', note: '内置完整 RBAC 权限、审计日志与中英双语界面' },
        { item: '前端与全栈构建支持', spec: '静态 / 容器 / Compose', note: '支持 webcasa.json 声明式零配置识别' },
        { item: '边缘网关与泛域名证书', spec: '内置 Pingora 引擎', note: '4.2 ms 无锁切流 + DNS-01 泛域名自动续签' },
        { item: '有状态数据库与缓存', spec: 'PG / Redis / Mongo / MariaDB', note: '自带宿主机网关映射与加密 S3 备份策略' },
      ],
    },
    steps: {
      en: [
        {
          title: 'Provision one Linux VPS or bare-metal node',
          body: 'Install Web.Casa 2.0 in 90 seconds with fail-closed SHA-256 verification.',
        },
        {
          title: 'Connect Git repositories and one-click databases',
          body: 'Ship Astro/Next frontends, Rust/Go/Python APIs, and Postgres on the same private network.',
        },
        {
          title: 'Scale horizontally over SSH whenever you grow',
          body: 'Attach additional database or compute servers over standard SSH with zero vendor lock-in.',
        },
      ],
      zh: [
        {
          title: '准备一台或多台任意厂商的 Linux 服务器',
          body: '90 秒内通过官方一键脚本完成 SHA-256 校验安装。',
        },
        {
          title: '连接代码仓库并一键拉起同机托管数据库',
          body: '前端、API 与数据库在同机内网低延迟直连，免除跨云公网流量费。',
        },
        {
          title: '随业务增长通过无 Agent SSH 弹性扩机',
          body: '随时挂载新计算节点，无任何厂商锁定。',
        },
      ],
    },
    codeLang: 'shellscript',
    codeSnippet: `# Install full self-hosted PaaS on Ubuntu 24.04+ or Debian 13+
curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/v2/scripts/install.sh \\
  | sudo WEBCASA_VERSION=v2.0.0-rc.10 bash`,
    faqs: {
      en: [
        {
          q: 'Are there any enterprise license walls on RBAC, audit logs, or MCP tools in Web.Casa 2.0?',
          a: 'No. The entire Web.Casa 2.0 binary is open source under MIT OR Apache-2.0.',
        },
      ],
      zh: [
        {
          q: 'RBAC 团队权限、审计日志或 MCP AI 运维功能有商业付费墙吗？',
          a: '没有任何付费墙。Web.Casa 2.0 全部核心能力均以 MIT OR Apache-2.0 双许可完整开源。',
        },
      ],
    },
    relatedFeatures: ['pingora-reverse-proxy', 'managed-databases', 'compose-and-git'],
  },
];

export function getComparisonBySlug(slug: string): ComparisonEntry | undefined {
  return COMPARISONS_LIST.find((c) => c.slug === slug);
}

export function getSolutionBySlug(slug: string): SolutionEntry | undefined {
  return SOLUTIONS_LIST.find((s) => s.slug === slug);
}
