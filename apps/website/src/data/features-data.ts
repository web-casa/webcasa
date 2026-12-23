// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { ProductScreenId } from '@/components/atelier/ProductShowcase';
import type { FaqItem, Locale } from './site-content';

export type FeatureIconKey =
  | 'binary'
  | 'shield'
  | 'route'
  | 'ssh'
  | 'mcp'
  | 'compose'
  | 'database'
  | 'pin'
  | 'terminal';

export type AccentTone = 'blue' | 'emerald' | 'amber' | 'rose';

export interface FeaturePillar {
  title: string;
  body: string;
}

export interface FeatureMetric {
  label: string;
  value: string;
  note: string;
}

export interface FeatureEntry {
  slug: string;
  icon: FeatureIconKey;
  accent: AccentTone;
  productScreen: ProductScreenId;
  bentoSlot: 'hero' | 'topRight1' | 'topRight2' | 'grid';
  bentoTitle: Record<Locale, string>;
  bentoSubtitle: Record<Locale, string>;
  seoTitle: Record<Locale, string>;
  seoDesc: Record<Locale, string>;
  h1: Record<Locale, string>;
  lead: Record<Locale, string>;
  metrics: Record<Locale, FeatureMetric[]>;
  pillars: Record<Locale, FeaturePillar[]>;
  codeTitle: Record<Locale, string>;
  codeLang: 'shellscript' | 'json';
  codeSnippet: string;
  faqs: Record<Locale, FaqItem[]>;
  relatedSolutions: string[];
  relatedComparisons: string[];
}

export const FEATURES_LIST: FeatureEntry[] = [
  {
    slug: 'single-binary-turso',
    icon: 'binary',
    accent: 'blue',
    productScreen: 'projects',
    bentoSlot: 'hero',
    bentoTitle: {
      en: 'Web.Casa 2.0 Single-Binary Core',
      zh: 'Web.Casa 2.0 单二进制内核',
    },
    bentoSubtitle: {
      en: 'Stripped Rust binary with embedded Turso WAL & < 64 MB idle RAM',
      zh: '精简 Rust 可执行文件，内嵌 Turso WAL 存储，空载常驻 < 64 MB',
    },
    seoTitle: {
      en: 'Single-Binary Self-Hosted PaaS with Embedded Turso | Web.Casa 2.0',
      zh: '单二进制自托管 PaaS 与嵌入式 Turso 控制面架构 | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Run a complete multi-host PaaS control plane from one stripped Rust binary backed by embedded Turso WAL storage. Fits comfortably on a 1 vCPU / 2 GB Linux VPS.',
      zh: '单个精简 Rust 二进制即可运行完整多机 PaaS 控制面，底层采用嵌入式 Turso WAL 数据库，在 1 vCPU / 2 GB 轻量 Linux VPS 上流畅运行。',
    },
    h1: {
      en: 'One stripped Rust binary, zero external control databases',
      zh: '单个 Rust 二进制，零外部控制面数据库',
    },
    lead: {
      en: 'Traditional open-source PaaS platforms consume 1.2 GB to 2.5 GB of RAM before you deploy your first container because they boot external PostgreSQL, Redis, and realtime broker containers. Web.Casa 2.0 compiles the API, React console, Pingora proxy, and Turso WAL engine into one executable.',
      zh: '传统开源 PaaS 在部署第一个业务容器前往往先吃掉 1.2 GB 至 2.5 GB 内存，用于维持外部 PostgreSQL、Redis 与消息队列容器。Web.Casa 2.0 将控制面 API、双语控制台、Pingora 反代与嵌入式 Turso WAL 存储融合进单个可执行文件。',
    },
    metrics: {
      en: [
        { label: 'Control-Plane RSS', value: '62 MB', note: 'Measured idle footprint on Ubuntu 24.04' },
        { label: 'Minimum Host Target', value: '1 vCPU / 2 GB', note: 'Leaves headroom for real app containers' },
        { label: 'Max GLIBC Symbol', value: '<= 2.39', note: 'Runs natively on Ubuntu 24.04+ & Debian 13+' },
      ],
      zh: [
        { label: '控制面常驻内存', value: '62 MB', note: 'Ubuntu 24.04 实测空载内存占用' },
        { label: '最低主机规格', value: '1 vCPU / 2 GB', note: '把宝贵内存留给真实业务工作负载' },
        { label: 'GLIBC 符号上限', value: '<= 2.39', note: '原生兼容 Ubuntu 24.04+ 与 Debian 13+' },
      ],
    },
    pillars: {
      en: [
        {
          title: 'Embedded Turso with WAL Persistence',
          body: 'State lives in <data_dir>/data/webcasa.db via the native sea-orm 2.x Turso driver. Concurrent reads never block deployment status writes, and upgrading the server is a single binary swap.',
        },
        {
          title: 'Native F32_BLOB(384) Vector Memory',
          body: 'Operational postmortems and incident fixes are indexed directly inside the same embedded Turso file, enabling sub-10ms cosine similarity recall without running a separate vector database.',
        },
        {
          title: 'Two Runtime Profiles in One Archive',
          body: 'Boot in full mode when the local host runs Docker, or boot in control-plane mode on a tiny bastion VPS with zero local Docker installed to orchestrate remote SSH hosts.',
        },
      ],
      zh: [
        {
          title: '嵌入式 Turso + WAL 事务持久化',
          body: '全部控制面元数据落盘于 <data_dir>/data/webcasa.db（基于 sea-orm 2.x 原生 Turso 驱动）。高并发读取绝不阻塞部署状态写入，版本升级只需原子替换单个二进制。',
        },
        {
          title: '内置 F32_BLOB(384) 运维向量记忆',
          body: '排障经验与故障根因直接以 384 维浮点向量索引在同一本地数据库文件内，无需额外部署 Qdrant 或 pgvector 即可实现毫秒级语义召回。',
        },
        {
          title: 'Full 与 Control-Plane 双模式合一',
          body: '本机装有 Docker 时以 full 模式管理本机与远端容器；在无 Docker 的轻量跳板机上以 control-plane 模式启动，零容器开销遥控整组 SSH 集群。',
        },
      ],
    },
    codeTitle: {
      en: 'Inspect the installed single-binary layout & active systemd unit',
      zh: '核验单二进制安装布局与本地嵌入式数据文件',
    },
    codeLang: 'shellscript',
    codeSnippet: `# Verify stripped Rust binary & embedded Turso WAL database
/usr/local/bin/webcasa --version
ls -lh /var/lib/webcasa/data/webcasa.db*

# Probe local health readiness listener
curl -fsS http://127.0.0.1:3001/readyz`,
    faqs: {
      en: [
        {
          q: 'How do I back up the Web.Casa 2.0 control plane?',
          a: 'Because configuration, encrypted credentials, and audit history live inside /var/lib/webcasa/data/webcasa.db, backing up or migrating the control plane only requires snapshotting one data directory.',
        },
        {
          q: 'Can my applications still use PostgreSQL, Redis, or MariaDB?',
          a: 'Yes. Zero external database means the control plane itself needs none. For your workloads, Web.Casa provisions one-click managed PostgreSQL, Redis, MongoDB, and MariaDB containers.',
        },
      ],
      zh: [
        {
          q: '单二进制架构下如何备份或迁移控制面？',
          a: '所有配置、AES-256-GCM 静态加密凭据与审计历史均收敛在 /var/lib/webcasa/data/ 目录中，快照备份该目录即可完整迁移控制面。',
        },
        {
          q: '控制面不用 Postgres，我的业务应用还能一键部署 Postgres 和 Redis 吗？',
          a: '完全可以。“零外部数据库”指控制面自身不消耗额外数据库容器；你的业务项目依然可以在控制台一键创建托管 PostgreSQL、Redis、MongoDB 与 MariaDB。',
        },
      ],
    },
    relatedSolutions: ['low-memory-vps-paas', 'self-hosted-vercel-railway-alternative'],
    relatedComparisons: ['coolify-alternative', 'dokploy-alternative'],
  },
  {
    slug: 'security-and-offline-console',
    icon: 'shield',
    accent: 'rose',
    productScreen: 'security-gate',
    bentoSlot: 'topRight1',
    bentoTitle: {
      en: 'Zero-Daemon & Offline Security',
      zh: '零外联双语控制台与静态加密',
    },
    bentoSubtitle: {
      en: '127.0.0.1 loopback default, AES-256-GCM secrets & self-hosted fonts',
      zh: '默认 127.0.0.1 回环保护、AES-256-GCM 静态加密与 100% 离线字体',
    },
    seoTitle: {
      en: 'Air-Gapped Offline Bilingual Console & AES-256-GCM Security | Web.Casa',
      zh: '零外联中英双语控制台与 AES-256-GCM 安全加固设计 | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Secure by default: loopback-bound admin listener, fail-closed SHA-256 installer, AES-256-GCM credential encryption at rest, and 100% self-hosted bilingual UI assets.',
      zh: '默认安全：管理端绑定 127.0.0.1 回环地址、安装器 SHA-256 闭环校验、全量凭据 AES-256-GCM 静态加密，以及 100% 本地离线中英双语控制台。',
    },
    h1: {
      en: 'Loopback by default, 100% offline bilingual console',
      zh: '默认回环保护，100% 零外联离线控制台',
    },
    lead: {
      en: 'Most self-hosted dashboards expose an unencrypted HTTP login port on 0.0.0.0 immediately after install and pull fonts or icons from third-party CDNs. Web.Casa 2.0 locks the admin listener to loopback by default and bundles every font and icon inside the binary.',
      zh: '许多面板在安装完成后直接将明文 HTTP 登录口暴露在公网 0.0.0.0，并在浏览器加载第三方 CDN 字体。Web.Casa 2.0 默认仅绑定本机回环 127.0.0.1:3000，且将全站双语界面与可变字体 100% 内嵌于单个二进制中。',
    },
    metrics: {
      en: [
        { label: 'External CDN Requests', value: '0', note: 'Fonts, icons & scripts embedded offline' },
        { label: 'At-Rest Cipher', value: 'AES-256-GCM', note: 'SSH keys, passphrases, DNS & S3 tokens' },
        { label: 'Default Admin Bind', value: '127.0.0.1:3000', note: 'Eliminates plaintext public credential exposure' },
      ],
      zh: [
        { label: '第三方外部请求', value: '0', note: '字体、矢量图标与前端脚本全量内嵌' },
        { label: '静态落盘加密', value: 'AES-256-GCM', note: '覆盖 SSH 私钥、口令、DNS 与 S3 令牌' },
        { label: '默认管理端监听', value: '127.0.0.1:3000', note: '杜绝公网明文 HTTP 暴露管理员登录态' },
      ],
    },
    pillars: {
      en: [
        {
          title: 'Fail-Closed SHA-256 Release Installer',
          body: 'scripts/install.sh verifies the release archive against its SHA-256 digest before extracting or executing a single byte as root, and preserves your profile across upgrades.',
        },
        {
          title: 'AES-256-GCM Encryption Service & Masked DTOs',
          body: 'Stored SSH private keys, S3 backup keys, and DNS API tokens are encrypted at rest and never returned in API responses after creation.',
        },
        {
          title: 'Complete English & Simplified Chinese Atelier UI',
          body: 'Switch languages live across all 60+ console screens without page reloads or external translation calls.',
        },
      ],
      zh: [
        {
          title: 'SHA-256 Fail-Closed 强校验安装流',
          body: '官方 install.sh 在解压与以 root 权限启动前强制核验发行包 SHA-256 摘要，校验失败立即中止，并在升级时自动保留既有监听策略。',
        },
        {
          title: 'AES-256-GCM 静态加密与只写脱敏响应',
          body: 'SSH 私钥、密码短语、DNS 凭据与对象存储密钥全部通过 EncryptionService 加密存储；API 响应仅返回 has_credential 布尔掩码，永不回传明文。',
        },
        {
          title: '全量中英双语与 Atelier 本地视觉',
          body: '超过 60 个业务视图与移动端界面支持中英文即时切换，内置 Inter 与 Space Mono 本地 woff2 字体，内网隔离环境同样高清渲染。',
        },
      ],
    },
    codeTitle: {
      en: 'Access the loopback-protected console over an SSH tunnel',
      zh: '通过安全 SSH 隧道访问默认回环保护的管理控制台',
    },
    codeLang: 'shellscript',
    codeSnippet: `# Connect from your workstation without opening port 3000 on the public firewall
ssh -L 3000:127.0.0.1:3000 ubuntu@203.0.113.10

# Optional: pin an explicit SHA-256 digest during installation
curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/v2/scripts/install.sh \\
  | sudo WEBCASA_VERSION=v2.0.0-rc.10 WEBCASA_SHA256=<64-hex-digest> bash`,
    faqs: {
      en: [
        {
          q: 'Can I expose the Web.Casa console over a custom HTTPS domain?',
          a: 'Yes. Front the console with HTTPS and configure trusted proxy boundaries in Platform Settings so TLS terminates cleanly before any session cookie is issued.',
        },
        {
          q: 'Does the console work inside restricted corporate or domestic networks?',
          a: 'Yes. Every JavaScript chunk, stylesheet, icon, and variable font is served directly by the webcasa binary with zero Google Fonts or external CDN dependencies.',
        },
      ],
      zh: [
        {
          q: '如果不想每次拨 SSH 隧道，可以通过自定义 HTTPS 域名访问控制台吗？',
          a: '可以。你可以为控制台绑定受信任的 HTTPS 域名并配置可信代理边界，确保管理员凭据全程仅在加密 TLS 信道传输。',
        },
        {
          q: '在无公网或跨境受限网络环境下，控制台会出现字体或图标加载卡顿吗？',
          a: '完全不会。控制台静态资源与字体 100% 由 webcasa 二进制本地直出，无任何外部字体或第三方图标 CDN 请求。',
        },
      ],
    },
    relatedSolutions: ['low-memory-vps-paas', 'ai-agent-mcp-devops'],
    relatedComparisons: ['nginx-proxy-manager-caddy-upgrade'],
  },
  {
    slug: 'pingora-reverse-proxy',
    icon: 'route',
    accent: 'emerald',
    productScreen: 'domains-tls',
    bentoSlot: 'topRight2',
    bentoTitle: {
      en: 'Pingora Edge & Auto HTTPS',
      zh: 'Pingora 高性能反代与自动 HTTPS',
    },
    bentoSubtitle: {
      en: '4.2 ms lock-free route swaps, HTTP-01 & DNS-01 wildcard Let\'s Encrypt',
      zh: '4.2 ms 无锁路由热重载，原生支持 HTTP-01 与 DNS-01 泛域名证书',
    },
    seoTitle: {
      en: 'Pingora Rust Reverse Proxy with Automated Let\'s Encrypt TLS | Web.Casa',
      zh: '基于 Cloudflare Pingora 的零停机反向代理与自动 HTTPS | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Built-in Cloudflare Pingora reverse proxy with lock-free ArcSwap route reloads, custom and wildcard domains, and automated Let\'s Encrypt HTTP-01 & DNS-01 certificates.',
      zh: '内置基于 Cloudflare Pingora 的 Rust 边缘反向代理，采用 ArcSwap 无锁路由表原子切换，原生支持自定义域名与 DNS-01 泛域名证书自动签发续期。',
    },
    h1: {
      en: 'Built-in Pingora edge proxy with 4.2 ms route swaps',
      zh: '内置 Pingora 边缘引擎，毫秒级无锁切流',
    },
    lead: {
      en: 'Instead of spawning a separate Nginx or Traefik container and reloading config files on disk, Web.Casa embeds a memory-safe Rust Pingora proxy plane that swaps upstream route tables in memory using lock-free atomic pointers.',
      zh: '无需额外部署 Nginx 或 Traefik 容器并反复重写磁盘配置文件。Web.Casa 内置内存安全的 Rust Pingora 流量平面，通过无锁原子指针在内存中瞬时切换上游路由表。',
    },
    metrics: {
      en: [
        { label: 'Route Table Swap', value: '4.2 ms', note: 'Lock-free ArcSwap peer table update' },
        { label: 'Dropped Requests', value: '0', note: 'In-flight HTTP & WebSocket streams finish cleanly' },
        { label: 'ACME Challenges', value: 'HTTP-01 / DNS-01', note: 'Supports wildcard *.example.com TLS' },
      ],
      zh: [
        { label: '路由表热切换耗时', value: '4.2 ms', note: '基于 ArcSwap 无锁原子指针交换' },
        { label: '发布期断流请求', value: '0', note: '存量 HTTP 与 WebSocket 长连接平滑排空' },
        { label: 'ACME 签发协议', value: 'HTTP-01 / DNS-01', note: '原生支持 *.example.com 泛域名证书' },
      ],
    },
    pillars: {
      en: [
        {
          title: 'Lock-Free Hot Path Architecture',
          body: 'Incoming requests never touch a database query or a mutex lock. Pingora reads from an in-memory CachedPeerTable updated asynchronously by deployment events.',
        },
        {
          title: 'Automated Let\'s Encrypt & Staging Verification',
          body: 'Test domain DNS challenges safely against Let\'s Encrypt Staging before promoting to Production certificates, with automated renewal scheduling.',
        },
        {
          title: 'Seamless Local & Remote SSH Upstreams',
          body: 'Route traffic identically to local Docker containers, static build directories, or containers running on remote agentless SSH hosts.',
        },
      ],
      zh: [
        {
          title: '无锁高并发转发热路径',
          body: '转发路径绝不执行同步数据库查询或 Mutex 锁竞争，直接读取内存 CachedPeerTable，轻松应对高并发突发流量。',
        },
        {
          title: 'Let\'s Encrypt Staging 预演与自动续期',
          body: '支持先通过 Let\'s Encrypt 测试环境核验 DNS-01 解析生效，再一键签发正式生产证书，避免触发公网签发速率限制。',
        },
        {
          title: '统一路由本机静态站点、容器与远端 SSH 节点',
          body: '无论是本机零容器静态产物（ProjectType::Static），还是远端 SSH 主机上的 Compose 服务，均可挂载至同一套域名与 TLS 策略下。',
        },
      ],
    },
    codeTitle: {
      en: 'Zero-downtime cutover lifecycle during a blue-green deployment',
      zh: '蓝绿部署过程中的 Pingora 零停机流量原子切换验证',
    },
    codeLang: 'shellscript',
    codeSnippet: `# 1. Probe new container health before touching live Pingora routes
curl -fsS http://127.0.0.1:32791/healthz

# 2. Verify TLS 1.3 + zero-drop atomic route cutover on the edge
curl -sI https://app.example.com | grep -E "HTTP/|server:"`,
    faqs: {
      en: [
        {
          q: 'Does Pingora support WebSocket upgrades and Server-Sent Events (SSE)?',
          a: 'Yes. WebSockets, gRPC/HTTP2 streams, and SSE responses stream directly through Pingora without buffering delays.',
        },
        {
          q: 'Can I issue wildcard TLS certificates via Cloudflare DNS?',
          a: 'Yes. Add an encrypted DNS provider credential once and issue *.yourdomain.com certificates automatically over DNS-01.',
        },
      ],
      zh: [
        {
          q: '内置 Pingora 反代支持 WebSocket 与流式 AI SSE 输出吗？',
          a: '原生支持。WebSocket 升级握手与 AI 应用常见的 Server-Sent Events 流式响应均可无缓冲直通转发。',
        },
        {
          q: '支持通过 Cloudflare API 自动签发泛域名证书吗？',
          a: '支持。配置静态加密保存的 DNS 凭据后，即可通过 DNS-01 自动完成 *.yourdomain.com 泛域名签发与到期续签。',
        },
      ],
    },
    relatedSolutions: ['self-hosted-vercel-railway-alternative', 'low-memory-vps-paas'],
    relatedComparisons: ['nginx-proxy-manager-caddy-upgrade', 'dokploy-alternative'],
  },
  {
    slug: 'agentless-ssh',
    icon: 'ssh',
    accent: 'amber',
    productScreen: 'ssh-servers',
    bentoSlot: 'grid',
    bentoTitle: {
      en: 'Agentless SSH Multi-Host',
      zh: '无 Agent SSH 多机编排与自愈',
    },
    bentoSubtitle: {
      en: 'Pure-Rust russh, two-stage TOFU host-key pinning & 60s port-drift heal',
      zh: '纯 Rust russh 直连、两阶段 TOFU 指纹锁定与 60s 端口漂移自愈',
    },
    seoTitle: {
      en: 'Agentless Multi-Server Docker Deployment over SSH | Web.Casa 2.0',
      zh: '无 Agent SSH 多服务器 Docker 与 Compose 部署架构 | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Orchestrate single containers and Docker Compose stacks across any Linux server over standard SSH with pure-Rust russh, TOFU host-key pinning, and 60s port-drift self-healing.',
      zh: '无需在目标主机安装任何 Agent 或加入 Swarm。通过纯 Rust russh 标准 SSH 纳管任意 Linux Docker 主机，内置 TOFU 指纹锁定与 60 秒动态端口漂移自愈。',
    },
    h1: {
      en: 'Scale across Linux hosts with zero remote agents',
      zh: '纯 SSH 纳管多机容器，远端零 Agent 植入',
    },
    lead: {
      en: 'Cluster agents break during OS upgrades, consume memory on small nodes, and expand your attack surface. Web.Casa 2.0 speaks standard SSH directly from Rust using russh, enforcing cryptographic host-key verification and automatic deletion impact previews.',
      zh: '传统远端 Agent 守护进程不仅占用小规格节点内存，还容易在系统升级时断联失控。Web.Casa 2.0 基于纯 Rust 的 russh 直接通过标准 SSH 协议编排远端容器，无需在目标机器植入任何二进制。',
    },
    metrics: {
      en: [
        { label: 'Remote Daemon RAM', value: '0 MB', note: 'Nothing installed on worker Linux hosts' },
        { label: 'Port-Drift Watchdog', value: '60 s', note: 'Batched SSH health & dynamic port sync' },
        { label: 'Host Identity Guard', value: '2-Stage TOFU', note: 'Explicit fingerprint confirmation before auth' },
      ],
      zh: [
        { label: '远端 Agent 内存开销', value: '0 MB', note: '目标 Linux 服务器零守护进程植入' },
        { label: '端口漂移自愈周期', value: '60 秒', note: '批量巡检容器状态并自动热刷 Pingora' },
        { label: '主机身份防中间人', value: '两阶段 TOFU', note: '先探测核验公钥指纹，锁定后才发凭据' },
      ],
    },
    pillars: {
      en: [
        {
          title: 'Two-Stage TOFU Fingerprint Pinning & SSRF Guards',
          body: 'Probe the remote server ED25519/RSA host key first, confirm its SHA-256 fingerprint in the UI, and pin it permanently so MITM mismatches abort immediately.',
        },
        {
          title: '60-Second Batched Health & Dynamic Port Self-Healing',
          body: 'If a remote container restarts after a host reboot and Docker assigns a new ephemeral host port, Web.Casa detects the shift within 60s and updates Pingora routes automatically.',
        },
        {
          title: 'Point-in-Time Deletion Impact Preview',
          body: 'Before removing an SSH host, Web.Casa inspects active containers, Compose placements, and bound environments inside a transaction to prevent orphaned workloads.',
        },
      ],
      zh: [
        {
          title: '两阶段 TOFU 指纹锁定与 SSRF 防护',
          body: '接入主机时先在免认证阶段抓取远端公钥 SHA-256 指纹供管理员核验锁定；后续每次握手严格比对指纹，彻底阻断中间人劫持。',
        },
        {
          title: '60 秒批量巡检与动态端口漂移自愈',
          body: '当远端宿主机重启导致容器动态映射端口变化时，60 秒巡检器会自动识别最新端口并热重载 Pingora 上游表，无需人工介入修复。',
        },
        {
          title: '节点移除前实时影响预检（Deletion Preview）',
          body: '移除 SSH 节点前自动统计活跃容器、Compose 部署栈与绑定环境数量，存在在途负载时安全阻断误删。',
        },
      ],
    },
    codeTitle: {
      en: 'How remote Compose secrets stay off the process command line',
      zh: '远端无 Agent Compose 部署的按服务密钥文件隔离机制',
    },
    codeLang: 'shellscript',
    codeSnippet: `# Namespaced directory on remote SSH host (0400 secrets isolated per service)
stat -c "%a %U:%G %n" /var/lib/webcasa-remote/inst_01/billing/secrets/*.env
# -> 400 ops:ops /var/lib/webcasa-remote/inst_01/billing/secrets/web.env
# -> 400 ops:ops /var/lib/webcasa-remote/inst_01/billing/secrets/worker.env

docker compose -f /var/lib/webcasa-remote/inst_01/billing/docker-compose.yml ps`,
    faqs: {
      en: [
        {
          q: 'Can two different Web.Casa control planes share one remote SSH Docker host?',
          a: 'Yes. Remote Compose directories and container labels are namespaced per control-plane instance so separate environments never collide.',
        },
        {
          q: 'Do I need root SSH login enabled on the target server?',
          a: 'No. Any non-root Linux user with permission to access the Docker daemon (or configured SSH user) works cleanly with ED25519 private keys.',
        },
      ],
      zh: [
        {
          q: '两套独立的 Web.Casa 控制面可以共用同一台远端 SSH 主机吗？',
          a: '可以。远端工作目录与容器标签均带有控制面实例级命名空间隔离，互不覆盖。',
        },
        {
          q: '远端服务器必须开启 root SSH 登录吗？',
          a: '不需要。正如标准加固实践，使用普通运维账号（如 ubuntu / ops）配合 ED25519 私钥认证即可安全完成全部容器编排。',
        },
      ],
    },
    relatedSolutions: ['agentless-multi-server-docker', 'low-memory-vps-paas'],
    relatedComparisons: ['dokploy-alternative', 'caprover-dokku-alternative'],
  },
  {
    slug: 'mcp-ai-ops',
    icon: 'mcp',
    accent: 'rose',
    productScreen: 'mcp-ops',
    bentoSlot: 'grid',
    bentoTitle: {
      en: '8-Tool MCP AI Operations',
      zh: '内置 /mcp AI 运维与人工审批',
    },
    bentoSubtitle: {
      en: 'Native Claude/Codex /mcp endpoint with non-bypassable human approval',
      zh: '原生内置 8 大 MCP 工具，敏感信息自动脱敏，高危变更强制人工批准',
    },
    seoTitle: {
      en: 'Built-in MCP Server for AI DevOps with Human Approval Gates | Web.Casa',
      zh: '内置 MCP AI 运维服务器与人工独立审批安全闭环 | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Connect Claude Code, OpenAI Codex, or Cursor directly to Web.Casa /mcp. Includes 8 native DevOps tools, Turso vector incident memory, secret redaction, and mandatory human sign-off.',
      zh: '无需外部桥接脚本，将 Claude Code、Codex 或 Cursor 直连 Web.Casa /mcp。提供 8 个原生运维工具、Turso 向量故障记忆、自动脱敏与不可绕过的人工审批门禁。',
    },
    h1: {
      en: 'Real context for coding agents, human gates on root',
      zh: '开放 AI 排障视野，高危变更由人类拍板',
    },
    lead: {
      en: 'Handing raw SSH keys to an autonomous coding agent is a production outage waiting to happen. Web.Casa 2.0 exposes a structured, RBAC-scoped /mcp endpoint where diagnostics redact secrets automatically and mutations wait for a human operator click.',
      zh: '把生产服务器裸 SSH 私钥直接交给 AI Agent 极易酿成删库与断网事故。Web.Casa 2.0 在内核层原生提供项目级 RBAC 隔离的 /mcp 服务：只读诊断自动抹除密钥，写操作强制进入人工审批队列。',
    },
    metrics: {
      en: [
        { label: 'Native MCP Tools', value: '8', note: 'Built directly into crates/webcasa-mcp' },
        { label: 'Vector Embedding Dim', value: '384-d', note: 'F32_BLOB(384) incident similarity search' },
        { label: 'Self-Approval Policy', value: 'Forbidden', note: 'MCP API tokens cannot approve own actions' },
      ],
      zh: [
        { label: '原生内置 MCP 工具', value: '8 个', note: '由 crates/webcasa-mcp 编译内置' },
        { label: '故障记忆向量维度', value: '384 维', note: 'Turso F32_BLOB(384) 余弦相似度检索' },
        { label: 'API Key 自批策略', value: '严格禁止', note: '权限层强制拦截 MCP 令牌自批写请求' },
      ],
    },
    pillars: {
      en: [
        {
          title: 'Complete 8-Tool Diagnostic & Planning Surface',
          body: 'Includes ssh_list_servers, ssh_inspect_server, ssh_request_action, memory_record, memory_search, project_diagnose, verify_production, and deploy_plan.',
        },
        {
          title: 'Cryptographic Separation of Proposal and Approval',
          body: 'When an agent invokes webcasa_ssh_request_action, the command enters Action Center as pending. Only an interactive human console session can approve execution.',
        },
        {
          title: 'Automatic Environment & Log Secret Redaction',
          body: 'Before any diagnostic payload reaches an external LLM, Web.Casa scrubs secret environment values, tokens, and connection strings.',
        },
      ],
      zh: [
        {
          title: '8 个覆盖巡检、诊断、记忆与规划的原生原语',
          body: '完整涵盖主机列表、远端资源巡检、SSH 变更申请、故障记忆写入、语义记忆检索、项目综合诊断、生产健康核验与部署计划预演。',
        },
        {
          title: '提案权与批准权在会话层彻底分离',
          body: 'Agent 调用 webcasa_ssh_request_action 后仅生成待审批工单并推送至控制台行动中心；只有真实管理员登录会话才能点击放行。',
        },
        {
          title: '出站诊断负载全自动敏感脱敏',
          body: '在将配置或日志摘要返回给外部大模型前，自动清洗密钥型环境变量、连接串密码与授权令牌。',
        },
      ],
    },
    codeTitle: {
      en: 'Connect Claude Code or Cursor to your Web.Casa /mcp endpoint',
      zh: '在 Claude Code 或 Cursor 中配置直连 Web.Casa /mcp 服务',
    },
    codeLang: 'json',
    codeSnippet: `{
  "mcpServers": {
    "webcasa": {
      "url": "http://127.0.0.1:3000/mcp",
      "headers": {
        "Authorization": "Bearer wc_mcp_scoped_project_token"
      }
    }
  }
}`,
    faqs: {
      en: [
        {
          q: 'Can I restrict an MCP API key to a single project?',
          a: 'Yes. MCP tokens enforce strict project-scoped RBAC so a frontend repo agent cannot inspect unrelated billing or database projects.',
        },
        {
          q: 'Does semantic memory require an external embedding API?',
          a: 'Vector storage uses embedded Turso F32_BLOB(384) columns locally with deterministic recall and zero external vector database.',
        },
      ],
      zh: [
        {
          q: '可以把某个 MCP API Key 限制在单个项目范围内吗？',
          a: '可以。MCP 密钥遵循严格的项目级 RBAC 作用域校验，跨项目越权访问会被立即返回 403 Problem 响应。',
        },
        {
          q: '运维经验向量检索需要额外部署向量数据库吗？',
          a: '不需要，直接存储在本地嵌入式 Turso 的 F32_BLOB(384) 列中，开箱即用。',
        },
      ],
    },
    relatedSolutions: ['ai-agent-mcp-devops', 'agentless-multi-server-docker'],
    relatedComparisons: ['coolify-alternative', 'dokploy-alternative'],
  },
  {
    slug: 'compose-and-git',
    icon: 'compose',
    accent: 'blue',
    productScreen: 'new-project',
    bentoSlot: 'grid',
    bentoTitle: {
      en: 'Git, Compose & webcasa.json',
      zh: 'Git / Compose 与 webcasa.json',
    },
    bentoSubtitle: {
      en: 'Offline preset detection, direct SSH target picker & /run/secrets',
      zh: '离线识别项目预设、新建直选 SSH 部署目标与服务级密钥隔离',
    },
    seoTitle: {
      en: 'Git, Dockerfile & Docker Compose Deployments with webcasa.json | Web.Casa',
      zh: 'Git、Dockerfile 与 Docker Compose 零配置多机部署 | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Deploy static sites, Dockerfiles, and multi-service Docker Compose stacks locally or to remote SSH servers with declarative webcasa.json auto-detection.',
      zh: '支持静态站点、Dockerfile 与多服务 Docker Compose 栈一键部署至本机或远端 SSH 节点，原生支持离线 webcasa.json 声明式配置自动识别。',
    },
    h1: {
      en: 'From static builds to multi-service Compose stacks',
      zh: '静态站点到 Compose 多服务栈，一套流水线交付',
    },
    lead: {
      en: 'Select a Git repository or paste a Compose manifest, pick local Docker or any registered SSH host right in the creation wizard, and let Web.Casa handle build presets, ports, and secret isolation.',
      zh: '连接 Git 仓库或导入 Docker Compose 编排，在创建向导中直接点选本机或任意已纳管 SSH 服务器，构建预设、端口校验与密钥挂载全自动就位。',
    },
    metrics: {
      en: [
        { label: 'Supported Workloads', value: 'Static / Docker / Compose', note: 'Unified domain & TLS lifecycle' },
        { label: 'Config Discovery', value: 'Offline', note: 'Reads webcasa.json & Dockerfile EXPOSE' },
        { label: 'Secret File Mode', value: '0400', note: 'Scoped per Compose service' },
      ],
      zh: [
        { label: '原生支持负载形态', value: '静态 / 容器 / Compose', note: '共享统一域名、TLS 与审计模型' },
        { label: '仓库配置探测', value: '离线解析', note: '自动识别 webcasa.json 与 Dockerfile 端口' },
        { label: '密钥挂载权限', value: '0400 只读', note: '按 Compose 子服务严格隔离' },
      ],
    },
    pillars: {
      en: [
        {
          title: 'Declarative webcasa.json Suggestion Card',
          body: 'Commit a webcasa.json file in your repo to pre-populate preset, build command, output directory, port, and required secret keys with commit-SHA change tracking.',
        },
        {
          title: 'First-Class Static Site Preset (ProjectType::Static)',
          body: 'Frontend sites built with Astro, Vite, React, or Next.js static export serve directly with zero wasted container RAM.',
        },
        {
          title: 'Direct SSH Target Selector at Project Creation',
          body: 'Bind an environment to a remote SSH host from day one without deploying locally first and migrating later.',
        },
      ],
      zh: [
        {
          title: '声明式 webcasa.json 智能识别与变更防串扰',
          body: '在代码库放置 webcasa.json 即可自动建议构建命令、产物目录、端口与所需环境变量键名；切换分支或目录时自动清理旧上下文。',
        },
        {
          title: '原生零容器静态部署（ProjectType::Static）',
          body: 'Astro、Vite、React 等纯静态构建产物无需常驻 Nginx 子容器，由边缘层直接高速分发，极度节省内存。',
        },
        {
          title: '新建项目一步直选远端 SSH 目标主机',
          body: '创建应用时即可直接指定目标 SSH 服务器，并对不支持的预设给出即时清晰的交互原因提示。',
        },
      ],
    },
    codeTitle: {
      en: 'Example declarative webcasa.json in your repository root',
      zh: '仓库根目录下的声明式 webcasa.json 示例',
    },
    codeLang: 'json',
    codeSnippet: `{
  "preset": "astro",
  "install_command": "bun install --frozen-lockfile",
  "build_command": "bun run build",
  "output_directory": "dist",
  "env": [
    { "key": "PUBLIC_API_ORIGIN" }
  ]
}`,
    faqs: {
      en: [
        {
          q: 'Does Web.Casa warn when my configured port differs from Dockerfile EXPOSE?',
          a: 'Yes. The project configurator parses EXPOSE statements and highlights port mismatches before you trigger a build.',
        },
      ],
      zh: [
        {
          q: '如果填写的服务端口与 Dockerfile 里的 EXPOSE 不一致会有提示吗？',
          a: '会。配置器会自动解析 Dockerfile 的 EXPOSE 端口并在部署前给出端口不匹配预警，避免上线后 502。',
        },
      ],
    },
    relatedSolutions: ['self-hosted-vercel-railway-alternative', 'agentless-multi-server-docker'],
    relatedComparisons: ['coolify-alternative', 'caprover-dokku-alternative'],
  },
  {
    slug: 'managed-databases',
    icon: 'database',
    accent: 'emerald',
    productScreen: 'databases',
    bentoSlot: 'grid',
    bentoTitle: {
      en: '7-Engine Self-Hosted DBaaS',
      zh: '7 引擎自托管 DBaaS 与备份',
    },
    bentoSubtitle: {
      en: 'PostgreSQL, MySQL, MariaDB, Redis, Valkey, MongoDB & WodenBase with TLS, PgDog & S3',
      zh: 'PG / MySQL / MariaDB / Redis / Valkey / Mongo / WodenBase，支持公网 TLS、分支与 S3 备份',
    },
    seoTitle: {
      en: '7-Engine Self-Hosted DBaaS: PostgreSQL, MySQL, MariaDB, Redis, Valkey, MongoDB & WodenBase | Web.Casa 2.0',
      zh: '7 大引擎自托管 DBaaS：PostgreSQL、MySQL、MariaDB、Redis、Valkey、MongoDB 与 WodenBase | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Provision PostgreSQL, MySQL, MariaDB, Redis, Valkey, MongoDB, and WodenBase services with mandatory public TLS, PgDog pooling, TTL branching, engine-enforced read-only SQL, and S3 backups with AES-256-GCM encrypted credentials.',
      zh: '在自有 Linux 服务器上一键供给 7 大托管数据库引擎，内置强制 TLS 公网网关、PgDog 连接池、流式 TTL 分支、AI 引擎级只读 SQL、数据浏览器与 S3 备份恢复（凭据 AES-256-GCM 静态加密）。',
    },
    h1: {
      en: '7-engine managed databases & zero-trust self-hosted DBaaS',
      zh: '自有服务器 7 引擎托管数据库与零信任 DBaaS',
    },
    lead: {
      en: 'Spin up PostgreSQL 18, MySQL 8.4, MariaDB 11.4, Redis 8.2, Valkey 8.1, MongoDB 8, or WodenBase 1.1.3 with private bridge/host-gateway networking, mandatory public TLS gateways, PgDog pooling, TTL branching, engine-enforced read-only SQL, and S3 backups. (MySQL/Valkey full DBaaS parity & WodenBase are on the v2 branch for the next rc release.)',
      zh: '一键供给 PostgreSQL 18、MySQL 8.4、MariaDB 11.4、Redis 8.2、Valkey 8.1、MongoDB 8 与 WodenBase 1.1.3，内置私网直连、强制 TLS 公网网关、PgDog 连接池、TTL 分支克隆、AI 只读 SQL 与全引擎 S3 备份恢复（MySQL/Valkey 全栈对齐与 WodenBase 位于 v2 分支，随下个 rc 版本发布）。',
    },
    metrics: {
      en: [
        { label: 'Supported Engines', value: '7 Engines', note: 'PG, MySQL, MariaDB, Redis, Valkey, Mongo & WodenBase' },
        { label: 'Public TLS Gateway', value: '6 Engines', note: 'Local standalone STARTTLS / Implicit TLS + fail-closed CIDR' },
        { label: 'Backup Credentials', value: 'AES-256-GCM', note: 'S3/R2 credentials encrypted at rest; enable bucket SSE for archives' },
      ],
      zh: [
        { label: '原生托管引擎', value: '7 大引擎', note: 'PG / MySQL / MariaDB / Redis / Valkey / Mongo / WodenBase' },
        { label: '公网强制 TLS 网关', value: '6 引擎支持', note: '控制面本机单实例强制 TLS + 空 CIDR 拒连 + 灰云域名' },
        { label: '备份凭据静态加密', value: 'AES-256-GCM', note: 'S3/R2 凭据静态加密落库；归档建议开启存储桶侧 SSE 加密' },
      ],
    },
    pillars: {
      en: [
        {
          title: 'Private host-gateway + Mandatory Public TLS & PgDog',
          body: 'Keep containers private over host.docker.internal by default, or enable protocol-aware public TLS with fail-closed CIDR allowlists, DNS-Only SAN certificates, and PgDog Pooled/Direct URIs for PostgreSQL.',
        },
        {
          title: 'TTL Branching, PostgREST, Edge HTTP SQL & S3 Backups',
          body: 'Stream-clone PostgreSQL or MariaDB branches with 15m–30d auto-reaping TTLs, enable PostgREST or Edge HTTP SQL on port 443, and run preflighted S3/R2 backups across all 7 engines (including native wodenbase-backup).',
        },
        {
          title: 'Built-in Data Explorer & Engine-Enforced AI Read-Only SQL',
          body: 'Browse tables, collections, and keys across all 7 engines in the offline console, and expose engine-enforced read-only SQL, Performance Advisor, or WodenBase loopback REST/MCP (8739) safely.',
        },
      ],
      zh: [
        {
          title: '默认私网直连 + 可选强制 TLS 公网网关与 PgDog',
          body: '同机容器默认通过 host.docker.internal 私网访问；对外开放时强制经过 CIDR 白名单、协议感知 TLS 网关与 Cloudflare 灰云域名，PostgreSQL 另提供 PgDog Pooled/Direct 双连接串。',
        },
        {
          title: '流式 TTL 分支、PostgREST/Edge HTTP SQL 与全引擎 S3 备份',
          body: '支持 PostgreSQL / MariaDB 容器间流式克隆分支与 15 分钟至 30 天 TTL 自动回收，PG 支持 443 复用 PostgREST 与 Edge HTTP SQL，全 7 引擎均支持 S3/R2 四步预检备份与向导式恢复（WodenBase 走原生 wodenbase-backup）。',
        },
        {
          title: '内置双语数据浏览器与引擎级强制只读 SQL',
          body: '7 引擎统一内置控制台数据浏览器与实时指标监控；4 大 SQL 引擎在数据库角色与协议层硬锁只读边界，PG 提供性能体检顾问与 Studio Lite，WodenBase 支持可选回环 8739 REST/MCP。',
        },
      ],
    },
    codeTitle: {
      en: 'Application container connecting to a co-located managed Postgres instance',
      zh: '业务容器通过自动映射网关连接同机托管 PostgreSQL 示例',
    },
    codeLang: 'shellscript',
    codeSnippet: `# Automatically resolvable inside every Web.Casa app container on Linux
export DATABASE_URL="postgresql://app_user:***@host.docker.internal:5432/app_prod?sslmode=prefer"
pg_isready -h host.docker.internal -p 5432 -U app_user`,
    faqs: {
      en: [
        {
          q: 'Do managed databases expose ports to the public internet by default?',
          a: 'You control port binding explicitly, keeping database ports private to local or internal networks while apps reach them over host-gateway.',
        },
      ],
      zh: [
        {
          q: '托管数据库需要向公网开放端口才能给同机业务容器使用吗？',
          a: '不需要。同机业务容器通过自动注入的 host.docker.internal 即可安全访问，无需将数据库端口暴露在公网防火墙上。',
        },
      ],
    },
    relatedSolutions: ['low-memory-vps-paas', 'self-hosted-vercel-railway-alternative'],
    relatedComparisons: ['coolify-alternative', 'dokploy-alternative'],
  },
  {
    slug: 'restore-plan-and-pinning',
    icon: 'pin',
    accent: 'amber',
    productScreen: 'deployments-pin',
    bentoSlot: 'grid',
    bentoTitle: {
      en: 'Deployment Pinning & Restore Plan',
      zh: '黄金版本固定与还原方案预检',
    },
    bentoSubtitle: {
      en: 'Protect golden builds from GC & preview exact diffs before rollback',
      zh: '锁定关键版本免受镜像清理，回滚前完整预览镜像、密钥与状态差异',
    },
    seoTitle: {
      en: 'Zero-Downtime Rollbacks, Deployment Pinning & Restore Plan | Web.Casa',
      zh: '容器黄金版本固定（Pinning）与零停机还原方案预检 | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Eliminate blind production rollbacks. Pin known-good deployments against Docker garbage collection and inspect full Restore Plan diffs before cutting traffic over.',
      zh: '告别盲目生产回滚。将稳定部署标记为固定黄金版本（防 Docker 垃圾回收清理），并在执行回滚前生成完整的 Restore Plan 影响预览。',
    },
    h1: {
      en: 'Pin golden releases and preview every rollback diff',
      zh: '锁定黄金版本，回滚前完整预检状态差异',
    },
    lead: {
      en: 'Housekeeping jobs on busy VPS disks often prune old images right before you need to roll back, and blind rollbacks silently overwrite newer environment variables. Web.Casa solves both with Deployment Pinning and Restore Plan.',
      zh: '小硬盘 VPS 上的定时镜像清理常常在最需要回滚时把旧镜像删光，而盲目点回滚又容易静默覆盖新增的环境变量。Web.Casa 2.0 用“版本固定 + 还原方案预检”彻底解决这两大痛点。',
    },
    metrics: {
      en: [
        { label: 'GC Protection', value: 'Pinned Flag', note: 'Docker housekeeping skips pinned images' },
        { label: 'Pre-Rollback Audit', value: 'Restore Plan', note: 'Diffs image, env keys, ports & state' },
        { label: 'Invalid State Orphans', value: '0', note: 'Transactional precheck returns clean HTTP 400' },
      ],
      zh: [
        { label: '镜像防误删保护', value: 'Pinned 锁定', note: 'Docker 自动清理任务跳过已固定版本' },
        { label: '回滚前差异透视', value: 'Restore Plan', note: '完整对比镜像摘要、环境变量与端口' },
        { label: '非法状态脏记录', value: '0 残留', note: '状态机前置校验，拒绝为不可回滚栈产生孤儿记录' },
      ],
    },
    pillars: {
      en: [
        {
          title: 'One-Click Golden Release Pinning',
          body: 'Pin any verified release from the deployment record screen so automated disk housekeeping preserves its artifacts indefinitely.',
        },
        {
          title: 'Comprehensive Restore Plan Preview',
          body: 'Inspect exactly what will change before confirming a rollback, with clear state validation for single-container vs Compose workloads.',
        },
        {
          title: 'Atomic Pingora Traffic Re-Pointing',
          body: 'Once the replacement container passes health checks, Pingora switches traffic back in milliseconds.',
        },
      ],
      zh: [
        {
          title: '一键固定黄金发布版本（Deployment Pinning）',
          body: '大促或重大变更前将当前稳定版一键固定，自动化磁盘回收策略会永久保留其关联镜像产物。',
        },
        {
          title: '回滚前全维度还原方案（Restore Plan）比对',
          body: '执行回滚前直观展示目标版本与当前环境的配置差异，并对不支持直接镜像回滚的部署类型提前给出明确语义提示。',
        },
        {
          title: '健康探针就绪后再原子切流',
          body: '旧版本容器重新拉起并通过健康检查后，才触发 Pingora 路由表热切换，确保回滚过程零报错页面。',
        },
      ],
    },
    codeTitle: {
      en: 'Typed Restore Plan API contract before executing a rollback',
      zh: '回滚执行前的类型化 Restore Plan 预检接口调用',
    },
    codeLang: 'shellscript',
    codeSnippet: `# 1. Pin verified golden deployment #18 against Docker image pruning
curl -fsS -X POST http://127.0.0.1:3000/api/projects/4/deployments/18/pin -H "Authorization: Bearer $WC_TOKEN"

# 2. Preview exact image, port & secret diff before triggering rollback
curl -fsS http://127.0.0.1:3000/api/projects/4/deployments/18/restore-plan -H "Authorization: Bearer $WC_TOKEN"`,
    faqs: {
      en: [
        {
          q: 'Are pin and rollback actions recorded in the audit log?',
          a: 'Yes. Every pin, unpin, and rollback write records the authenticated operator, timestamp, project scope, and deployment ID.',
        },
      ],
      zh: [
        {
          q: '固定版本与执行回滚会记录到安全审计日志吗？',
          a: '会。每一次固定、取消固定与回滚操作均完整记录操作人身份、时间戳、所属项目与部署 ID。',
        },
      ],
    },
    relatedSolutions: ['ai-agent-mcp-devops', 'self-hosted-vercel-railway-alternative'],
    relatedComparisons: ['coolify-alternative', 'dokploy-alternative'],
  },
  {
    slug: 'browser-pty-and-action-center',
    icon: 'terminal',
    accent: 'blue',
    productScreen: 'action-center',
    bentoSlot: 'grid',
    bentoTitle: {
      en: 'WebSocket PTY & Action Center',
      zh: 'WebSocket 容器终端与行动中心',
    },
    bentoSubtitle: {
      en: 'Live russh docker exec terminal & unified cross-project ops inbox',
      zh: '浏览器直连远端 docker exec 交互终端 + 跨项目审批与异常抽屉',
    },
    seoTitle: {
      en: 'In-Browser WebSocket PTY Container Terminal & Action Center | Web.Casa',
      zh: '浏览器直连 WebSocket 容器 PTY 终端与全局行动中心 | Web.Casa 2.0',
    },
    seoDesc: {
      en: 'Open interactive PTY shells inside local or remote SSH containers right from your browser, and triage MCP approvals and deployment alerts from one Action Center drawer.',
      zh: '无需打开本地终端跳板，直接在浏览器内进入本机或远端 SSH 容器交互式 PTY Shell，并通过全局行动中心一处处理 MCP 审批与故障告警。',
    },
    h1: {
      en: 'Unified Action Center and live browser container PTY',
      zh: '行动中心秒级响应，浏览器直达远端容器终端',
    },
    lead: {
      en: 'Stop hunting across five project tabs to find which deployment failed or which MCP SSH action is waiting for review. Action Center aggregates every pending decision, while the russh WebSocket PTY drops you directly into the target container.',
      zh: '无需在十几个项目标签页之间来回翻找待处理的 AI 审批或失败构建。顶部全局行动中心抽屉实时汇总待办决策，配合基于 russh 的浏览器 PTY 终端一键直达现场。',
    },
    metrics: {
      en: [
        { label: 'Remote PTY Transport', value: 'WebSocket + russh', note: 'Window resize sync & idle eviction' },
        { label: 'Session Safeguards', value: 'Concurrency Capped', note: 'Prevents runaway exec exhaustion' },
        { label: 'Ops Triage Surface', value: 'Action Center', note: 'Unified MCP approvals, alerts & failures' },
      ],
      zh: [
        { label: '远端终端传输栈', value: 'WebSocket + russh', note: '支持行列尺寸实时同步与空闲超时回收' },
        { label: '资源防耗尽保护', value: '并发会话限流', note: '防止僵尸 exec 进程耗尽远端句柄' },
        { label: '全局运维工作台', value: '行动中心抽屉', note: '统一聚合 MCP 审批、失败部署与节点告警' },
      ],
    },
    pillars: {
      en: [
        {
          title: 'Zero-Agent Remote Container Shell',
          body: 'Streams interactive TTY frames over an authenticated WebSocket straight into russh and docker exec on the remote host.',
        },
        {
          title: 'Cross-Project Action Center Drawer',
          body: 'Review pending MCP SSH action proposals, failed builds, and unhealthy host alerts from anywhere in the console.',
        },
        {
          title: 'Strict RBAC & Audit Trail on Every Session',
          body: 'Opening a container terminal requires explicit project-scoped permissions and logs session lifecycle events.',
        },
      ],
      zh: [
        {
          title: '零远端守护进程的浏览器交互式 TTY',
          body: '前端终端帧经鉴权 WebSocket 直通控制面 russh 加密通道与远端 docker exec，输入响应干脆跟手。',
        },
        {
          title: '跨项目统一行动中心（Action Center）',
          body: '无论身处哪个页面，随时唤出行动中心即可一键批准/拒绝 MCP 请求或跳转至异常部署现场。',
        },
        {
          title: '会话级权限守卫与超时自动清理',
          body: '每次开启终端均经过严格项目作用域鉴权，并在连接断开或闲置超时后自动清理远端伪终端资源。',
        },
      ],
    },
    codeTitle: {
      en: 'End-to-end encrypted browser PTY path without a remote agent',
      zh: '无远端 Agent 的浏览器容器终端端到端加密交互示例',
    },
    codeLang: 'shellscript',
    codeSnippet: `# Authenticated WebSocket streams TTY frames straight into TOFU-pinned russh
# Browser xterm <-> Web.Casa /api/.../pty <-> russh SSH channel <-> remote container
docker exec -it webcasa-proj-4-web-1 /bin/sh -c "ps aux && env | wc -l"`,
    faqs: {
      en: [
        {
          q: 'What happens if I close my laptop while a browser container terminal is open?',
          a: 'Idle timeout and WebSocket disconnect handlers tear down the underlying SSH channel cleanly so orphaned shells never linger.',
        },
      ],
      zh: [
        {
          q: '如果直接合上电脑或关闭标签页，远端容器里会残留僵尸 shell 进程吗？',
          a: '不会。WebSocket 断连回调与空闲超时计时器会立即关闭底层 russh 通道，干净释放远端资源。',
        },
      ],
    },
    relatedSolutions: ['agentless-multi-server-docker', 'ai-agent-mcp-devops'],
    relatedComparisons: ['dokploy-alternative', 'nginx-proxy-manager-caddy-upgrade'],
  },
];

export function getFeatureBySlug(slug: string): FeatureEntry | undefined {
  return FEATURES_LIST.find((f) => f.slug === slug);
}
