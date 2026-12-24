// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { SolarIconName } from '@/components/atelier/SolarIcons';
import type { AccentTone } from './features-data';
import type { FaqItem, Locale } from './site-content';

export type ShipStepId = 'ship-code' | 'public-https' | 'data-secrets' | 'grow-monetize';
export type PlaybookId = 'ai-saas' | 'paid-api' | 'digital-goods';

export interface ShipAiStep {
  id: ShipStepId;
  stepNum: string;
  accent: AccentTone;
  pastelBg: string;
  accentText: string;
  icon: SolarIconName;
  tabLabel: Record<Locale, string>;
  headline: Record<Locale, string>;
  story: Record<Locale, string>;
  localhostPain: Record<Locale, string>;
  webcasaWin: Record<Locale, string>;
  highlights: Record<Locale, string[]>;
  demoTitle: Record<Locale, string>;
  demoSubtitle: Record<Locale, string>;
}

export interface VisibilityCard {
  id: string;
  accent: AccentTone;
  pastelBg: string;
  accentText: string;
  icon: SolarIconName;
  stat: Record<Locale, string>;
  title: Record<Locale, string>;
  body: Record<Locale, string>;
}

export interface MonetizationPlaybook {
  id: PlaybookId;
  accent: AccentTone;
  pastelBg: string;
  accentText: string;
  icon: SolarIconName;
  tabLabel: Record<Locale, string>;
  headline: Record<Locale, string>;
  summary: Record<Locale, string>;
  stack: Record<Locale, string[]>;
  monetizationFlow: Record<Locale, string[]>;
  vpsBudget: Record<Locale, string>;
  webcasaEdge: Record<Locale, string>;
  docHref: (locale: Locale) => string;
  docLabel: Record<Locale, string>;
}

export interface ProfitComparison {
  paidUsers: number;
  arpuUsd: number;
  monthlyRevenueUsd: number;
  cloudPaaSCostUsd: number;
  webcasaVpsCostUsd: number;
  monthlySavingsUsd: number;
  annualSavingsUsd: number;
  cloudKeepPct: number;
  webcasaKeepPct: number;
  breakEvenUsers: number;
  vpsTierLabel: Record<Locale, string>;
}

export const AI_BUILDER_TOOLS = [
  'Cursor',
  'Claude Code',
  'Lovable',
  'v0',
  'Windsurf',
  'Bolt',
] as const;

/**
 * Pure, deterministic estimator comparing a typical metered Cloud PaaS stack
 * (Pro seat + managed database + cache + usage/egress scaling) against a flat
 * VPS running Web.Casa 2.0 (~62 MB RSS control plane, $0 platform tax).
 */
export function computeIndieProfitComparison(
  rawPaidUsers: number,
  rawArpuUsd: number,
): ProfitComparison {
  const paidUsers = Math.max(10, Math.min(2000, Math.round(rawPaidUsers)));
  const arpuUsd = Math.max(5, Math.min(200, Math.round(rawArpuUsd)));
  const monthlyRevenueUsd = paidUsers * arpuUsd;

  const cloudPaaSCostUsd = Math.round(45 + paidUsers * 0.28 + Math.floor(paidUsers / 250) * 20);

  let webcasaVpsCostUsd = 6;
  let vpsTierLabel: Record<Locale, string> = {
    zh: '入门 2 vCPU / 4 GB VPS（Web.Casa 仅占 ~62 MB）',
    en: 'Entry 2 vCPU / 4 GB VPS (Web.Casa uses ~62 MB)',
  };

  if (paidUsers > 600) {
    webcasaVpsCostUsd = 24;
    vpsTierLabel = {
      zh: '进阶 8 vCPU / 16 GB VPS（含应用 + 数据库 + 备份）',
      en: 'Scale 8 vCPU / 16 GB VPS (app + DB + backups)',
    };
  } else if (paidUsers > 150) {
    webcasaVpsCostUsd = 12;
    vpsTierLabel = {
      zh: '主力 4 vCPU / 8 GB VPS（从容支撑数百付费用户）',
      en: 'Core 4 vCPU / 8 GB VPS (headroom for hundreds of customers)',
    };
  }

  const monthlySavingsUsd = Math.max(0, cloudPaaSCostUsd - webcasaVpsCostUsd);
  const annualSavingsUsd = monthlySavingsUsd * 12;
  const breakEvenUsers = Math.max(1, Math.ceil(webcasaVpsCostUsd / arpuUsd));

  const cloudKeepPct = Math.max(
    0,
    Math.min(100, Math.round(((monthlyRevenueUsd - cloudPaaSCostUsd) / monthlyRevenueUsd) * 1000) / 10),
  );
  const webcasaKeepPct = Math.max(
    0,
    Math.min(100, Math.round(((monthlyRevenueUsd - webcasaVpsCostUsd) / monthlyRevenueUsd) * 1000) / 10),
  );

  return {
    paidUsers,
    arpuUsd,
    monthlyRevenueUsd,
    cloudPaaSCostUsd,
    webcasaVpsCostUsd,
    monthlySavingsUsd,
    annualSavingsUsd,
    cloudKeepPct,
    webcasaKeepPct,
    breakEvenUsers,
    vpsTierLabel,
  };
}

export const SHIP_AI_STEPS: ShipAiStep[] = [
  {
    id: 'ship-code',
    stepNum: '01',
    accent: 'blue',
    pastelBg: '#E6EBFF',
    accentText: '#2A43CF',
    icon: 'codeSquare',
    tabLabel: {
      zh: '01 交出代码',
      en: '01 Hand over code',
    },
    headline: {
      zh: 'AI 写完的项目，推上去或拖进来就能自动跑起来',
      en: 'Push from Git or drop a build—zero Nginx hand-crafting',
    },
    story: {
      zh: '不用现学复杂的 Linux 运维脚本。无论是 Next.js、Vite 前端，还是 Python、Node.js 全栈，连上仓库或拖入构建包，Web.Casa 自动识别框架、完成打包、健康体检并常驻运行。',
      en: 'Skip hand-tuned Nginx configs and boilerplate ops. Connect Git, deploy Compose, or drop a static bundle—Web.Casa builds, health-checks, and runs it 24/7.',
    },
    localhostPain: {
      zh: '只在自己电脑里临时运行，一合盖就断线，换台手机都打不开。',
      en: 'Stuck on your laptop—dead the moment you close the lid.',
    },
    webcasaWin: {
      zh: '24 小时跑在你的 Linux 服务器上，每次推送自动构建并平滑接管流量。',
      en: 'Runs 24/7 on your Linux VPS with automated builds and zero-downtime swaps.',
    },
    highlights: {
      zh: [
        '支持 Git 自动构建、Docker Compose 多容器与零容器静态站',
        '全程可视化控制台点选操作，告别手写反向代理配置',
        '上线前自动健康检查，构建异常绝不顶掉正在赚钱的旧版本',
      ],
      en: [
        'Supports Git builds, multi-container Compose, and zero-container static sites',
        'Visual dashboard controls—no hand-editing reverse proxy configs',
        'Automated health checks keep broken builds from touching live users',
      ],
    },
    demoTitle: {
      zh: '自动化构建与上线流水线',
      en: 'Automated build & cutover pipeline',
    },
    demoSubtitle: {
      zh: '实时动画：从 AI 编辑器推送到容器绿灯上线',
      en: 'Live flow: from AI editor push to healthy container',
    },
  },
  {
    id: 'public-https',
    stepNum: '02',
    accent: 'emerald',
    pastelBg: '#E0F4E9',
    accentText: '#0B6E44',
    icon: 'globe',
    tabLabel: {
      zh: '02 公网 HTTPS',
      en: '02 Public HTTPS',
    },
    headline: {
      zh: '绑定域名秒出绿锁，收款回调与分享卡片立刻畅通',
      en: 'Bind your domain, get automatic TLS, unlock real webhooks',
    },
    story: {
      zh: '把域名指向服务器 IP，内置的 Cloudflare Pingora 边缘网关自动申请并续期 HTTPS 证书。外网访客直接打开，微信/支付宝、Stripe、Creem 的支付回调也能稳稳送达。',
      en: 'Point your domain at your VPS. Built-in Cloudflare Pingora automatically provisions and renews TLS—so visitors see a padlock and payment webhooks deliver cleanly.',
    },
    localhostPain: {
      zh: '临时内网穿透链接难记、断连频繁，浏览器报不安全，支付平台直接拒绝回调。',
      en: 'Temporary tunnel URLs break, look untrustworthy, and fail payment webhooks.',
    },
    webcasaWin: {
      zh: '独立品牌域名 + 自动 HTTPS 绿锁，新版本切换毫秒无锁热更新，不掉在线请求。',
      en: 'Your own branded domain, automatic TLS, and lock-free route cutovers.',
    },
    highlights: {
      zh: [
        '内置 Cloudflare Pingora，毫秒级内存无锁路由切换，零停机发版',
        '自动签发与续期 Let’s Encrypt 证书，支持泛域名与后量子 TLS',
        '品牌域名配合正常抓取的 OG 卡片，发帖转发点击率更高',
      ],
      en: [
        'Cloudflare Pingora swaps routes in memory with zero dropped requests',
        'Automatic Let’s Encrypt issuance, renewal, and wildcard support',
        'Branded URLs + crawlable social OG cards lift launch click-through',
      ],
    },
    demoTitle: {
      zh: 'Pingora 边缘绿锁与无损流量切换',
      en: 'Pingora automatic TLS & zero-downtime routing',
    },
    demoSubtitle: {
      zh: '实时动画：公网访客与支付回调经由加密网关直达应用',
      en: 'Live flow: global traffic & billing webhooks routed over TLS 1.3',
    },
  },
  {
    id: 'data-secrets',
    stepNum: '03',
    accent: 'amber',
    pastelBg: '#FFEBDD',
    accentText: '#A14006',
    icon: 'database',
    tabLabel: {
      zh: '03 数据库与密钥',
      en: '03 Data & secrets',
    },
    headline: {
      zh: '一键装上托管数据库，密钥加密保险箱、订单天天备份',
      en: 'Provision a real database, lock keys in a vault, back up to S3',
    },
    story: {
      zh: '做演示可以用假数据，但只要开始收第一笔钱，用户账号、额度余额和订单记录绝对不能丢。点一下拉起 PostgreSQL、WodenBase 或 Redis，密钥自动加密保管，订单每天自动备份上云。',
      en: 'Mock data works for demos, never for paying buyers. Provision Postgres, WodenBase, or Redis in one click, lock API keys behind AES-256-GCM, and stream nightly snapshots to S3 or R2.',
    },
    localhostPain: {
      zh: '本地文件存在自己硬盘里，密钥到处明文复制，机器一重装用户数据全没了。',
      en: 'Local files and plaintext keys leave customer records one crash away from loss.',
    },
    webcasaWin: {
      zh: '7 大托管数据库一键部署，密钥 AES-256-GCM 加密存储，定时流式备份到 S3 / R2。',
      en: '7 managed engines, AES-256-GCM encrypted secrets, and scheduled S3/R2 backups.',
    },
    highlights: {
      zh: [
        '内置 PostgreSQL、WodenBase、MySQL、MariaDB、Redis、Valkey、MongoDB',
        '大模型 API Key 与支付签名密钥加密落盘，运行日志自动脱敏防泄露',
        '定时自动备份到 Cloudflare R2 / S3，几分钱换来订单全量兜底',
      ],
      en: [
        '7 engines built in: Postgres, WodenBase, MySQL, MariaDB, Redis, Valkey, MongoDB',
        'LLM and payment secrets encrypted at rest and automatically scrubbed in logs',
        'Nightly backups to Cloudflare R2 or S3 protect customer data for pennies',
      ],
    },
    demoTitle: {
      zh: '加密保险箱 + 托管库 + 云端备份闭环',
      en: 'Encrypted vault + managed DB + cloud backup loop',
    },
    demoSubtitle: {
      zh: '实时动画：密钥自动脱敏封存，数据定时加密流向 S3 / R2',
      en: 'Live flow: sealed secrets & continuous encrypted snapshots',
    },
  },
  {
    id: 'grow-monetize',
    stepNum: '04',
    accent: 'rose',
    pastelBg: '#FFE9F0',
    accentText: '#B51F55',
    icon: 'mcp',
    tabLabel: {
      zh: '04 传播与持续收款',
      en: '04 Grow & monetize',
    },
    headline: {
      zh: '放心发帖拉新、高频发版，出错秒回滚、AI 帮你盯线上',
      en: 'Promote boldly, roll back in one click, let AI watch ops via MCP',
    },
    story: {
      zh: '发帖到小红书、知乎、X 或 Product Hunt 后，最怕流量一来扛不住，或改 Bug 把付费用户搞崩。黄金版本置顶让你随时 1 秒撤回；还能把 Cursor / Claude Code 接回内置 MCP 帮你看日志，高危操作必须你点批准。',
      en: 'Once your launch post trends on Product Hunt, X, or Reddit, uptime equals revenue. Pin golden releases for instant rollback, and connect Cursor or Claude Code to /mcp so AI reads logs while human approval gates every mutation.',
    },
    localhostPain: {
      zh: '用户反馈报错时两眼一抹黑，改完代码不敢发版，怕把正在付款的老客户搞挂。',
      en: 'Flying blind on customer errors and afraid to ship updates during live checkouts.',
    },
    webcasaWin: {
      zh: '黄金版本置顶防误删，一键秒级无损回滚；MCP 人机共审运维，一人也能稳如小团队。',
      en: 'Golden release pinning, instant diffed rollbacks, and human-gated AI ops.',
    },
    highlights: {
      zh: [
        '黄金版本置顶保护，发版异常 1 秒无损切回，绝不丢在途订单',
        '原生 MCP 服务让 AI 直接读线上日志排障，写操作必须人工点批准',
        '流量暴涨时用无 Agent SSH 随时加第二台服务器，零云厂商锁定',
      ],
      en: [
        'Pin golden builds and roll back cleanly in seconds if a deploy regresses',
        'Built-in /mcp lets your AI inspect live logs while blocking unapproved writes',
        'Scale out later over agentless SSH to extra VPS hosts with zero lock-in',
      ],
    },
    demoTitle: {
      zh: '增长收款飞轮与 1 秒安全回滚演示',
      en: 'Growth flywheel, instant rollback & gated AI ops',
    },
    demoSubtitle: {
      zh: '点击下方按钮，亲自体验「新版本异常 → 秒回滚黄金版」与 AI 审批',
      en: 'Click below to test instant golden-version rollback & AI approval gate',
    },
  },
];

export const VISIBILITY_CARDS: VisibilityCard[] = [
  {
    id: 'shareable-trust',
    accent: 'blue',
    pastelBg: '#E6EBFF',
    accentText: '#2A43CF',
    icon: 'globe',
    stat: {
      zh: '独立域名 + 自动绿锁',
      en: 'Custom domain + TLS',
    },
    title: {
      zh: '发到哪里都能直接点开、自带专业信任感',
      en: 'Links people actually trust and share',
    },
    body: {
      zh: '不管是发朋友圈、小红书、即刻、V2EX 还是 Product Hunt，一个带 HTTPS 绿锁的自有域名和完整 OG 预览卡片，比临时穿透域名转化率高出一个量级。',
      en: 'Whether you launch on Product Hunt, X, or Reddit, a clean custom domain with valid HTTPS and crawlable OG cards converts curious clicks into signups.',
    },
  },
  {
    id: 'webhook-ready',
    accent: 'emerald',
    pastelBg: '#E0F4E9',
    accentText: '#0B6E44',
    icon: 'shieldCheck',
    stat: {
      zh: '公网 HTTPS Webhook',
      en: 'Production webhooks',
    },
    title: {
      zh: '打通收款闭环的最后一道门槛',
      en: 'Unlock Stripe, LemonSqueezy & Creem checkouts',
    },
    body: {
      zh: 'Stripe、Creem、LemonSqueezy、微信/支付宝都需要公网稳定 HTTPS 回调来开通会员或发放额度。Web.Casa 让你 5 分钟具备完整生产级收款端点。',
      en: 'Every payment provider requires a reliable public HTTPS webhook to unlock seats and credits. Web.Casa gives your app a rock-solid billing endpoint in minutes.',
    },
  },
  {
    id: 'margin-first',
    accent: 'amber',
    pastelBg: '#FFEBDD',
    accentText: '#A14006',
    icon: 'binary',
    stat: {
      zh: '控制面仅 ~62 MB 内存',
      en: '~62 MB control plane',
    },
    title: {
      zh: '把 95% 以上的营收留在自己口袋里',
      en: 'Keep 95%+ of your revenue instead of paying cloud taxes',
    },
    body: {
      zh: '一台 $5–$10/月 的入门 VPS 就能同时跑下 Web.Casa、Next.js/Python 应用和托管数据库。哪怕文章突然爆火带来十倍流量，也不会一觉醒来收到天价账单。',
      en: 'One flat $6/month VPS runs Web.Casa, your app, and your database together. When a launch post goes viral, you celebrate new customers instead of dreading an overage bill.',
    },
  },
  {
    id: 'sleep-peacefully',
    accent: 'rose',
    pastelBg: '#FFE9F0',
    accentText: '#B51F55',
    icon: 'pin',
    stat: {
      zh: '零停机 + 一键秒回滚',
      en: 'Zero-downtime + rollback',
    },
    title: {
      zh: '高频跟 AI 迭代功能，但绝不把付费用户搞挂',
      en: 'Ship fast with AI without breaking paying users',
    },
    body: {
      zh: '每次改完代码推送即可平滑上线；万一新代码有 Bug，置顶的黄金版本一秒切回，配合每日 S3 自动备份，一个人也能交付团队级的线上稳定性。',
      en: 'Push new features all day with Pingora zero-downtime swaps. If an AI edit introduces a regression, roll back to your pinned golden build in one click.',
    },
  },
];

export const MONETIZATION_PLAYBOOKS: MonetizationPlaybook[] = [
  {
    id: 'ai-saas',
    accent: 'blue',
    pastelBg: '#E6EBFF',
    accentText: '#2A43CF',
    icon: 'stars',
    tabLabel: {
      zh: 'AI 小工具 / SaaS 订阅',
      en: 'AI Micro-SaaS & Subscriptions',
    },
    headline: {
      zh: '用 AI 写一个解决垂直痛点的 Web 应用，按月或按额度收费',
      en: 'Turn a weekend Cursor or Lovable app into recurring MRR',
    },
    summary: {
      zh: '例如 AI 简历优化、PDF 发票提取、社媒配图生成器、行业知识库问答。前端交互 + 后端 API + 用户与额度表全部跑在同一台机器上，延迟低、维护极简。',
      en: 'Think AI resume polishers, invoice extractors, niche copy generators, or workflow dashboards—frontend, API, auth, and billing database on one lean box.',
    },
    stack: {
      zh: ['Next.js / Nuxt / SvelteKit', 'PostgreSQL 或 WodenBase', 'Stripe / Creem / 支付宝微信回调'],
      en: ['Next.js / Remix / SvelteKit', 'Managed PostgreSQL or WodenBase', 'Stripe / LemonSqueezy / Paddle'],
    },
    monetizationFlow: {
      zh: [
        '访客在自定义 HTTPS 域名免费体验 3 次，看到真实结果产生付费意愿',
        '点击升级套餐，支付完成瞬间通过公网 Webhook 自动给账户加额度',
        '每天定时 S3/R2 备份用户与订单库，发版用零停机切换不丢在途订单',
      ],
      en: [
        'Visitors try 3 free runs on your branded HTTPS domain with instant social proof',
        'Checkout fires a verified webhook to /api/webhooks/billing and unlocks Pro credits',
        'Automated S3/R2 backups protect every subscription record while zero-downtime deploys keep checkout live',
      ],
    },
    vpsBudget: {
      zh: '2 vCPU / 4 GB VPS · 约 $6/月（支撑首 100+ 付费用户）',
      en: '2 vCPU / 4 GB VPS · ~$6/mo (headroom for your first 100+ paying users)',
    },
    webcasaEdge: {
      zh: '省去 Vercel Pro + 托管 Postgres 叠加账单，首月收 1 单即可覆盖全年服务器成本。',
      en: 'Skip stacked PaaS + DB subscriptions—your very first subscriber covers the server for months.',
    },
    docHref: (locale) => `/${locale}/docs/getting-started/first-deploy/`,
    docLabel: {
      zh: '查看 5 分钟首个应用上线指南',
      en: 'Read the 5-minute first deploy guide',
    },
  },
  {
    id: 'paid-api',
    accent: 'emerald',
    pastelBg: '#E0F4E9',
    accentText: '#0B6E44',
    icon: 'bolt',
    tabLabel: {
      zh: '付费 API / Agent / 机器人',
      en: 'Paid APIs, Agents & Bots',
    },
    headline: {
      zh: '把常驻后台的 Python / Node 服务跑起来，按调用或席位变现',
      en: 'Run long-lived Python/Node agents and APIs without timeout limits',
    },
    summary: {
      zh: '很多 AI 工作流、网页抓取、定时监控、Telegram / 飞书 / 微信机器人需要长连接或几十秒执行时间，Serverless 经常 10 秒超时；在 Web.Casa 上容器常驻运行，天然无冷启动、无函数超时焦虑。',
      en: 'AI agents, scrapers, scheduled monitors, and Slack/Telegram/Discord bots need long-lived processes and background queues that Serverless functions time out on.',
    },
    stack: {
      zh: ['FastAPI / Hono / Bun Worker', 'Redis / Valkey 队列与限流', 'Docker Compose 多服务编排'],
      en: ['FastAPI / Hono / Bun Workers', 'Managed Redis / Valkey queues', 'Docker Compose multi-service stack'],
    },
    monetizationFlow: {
      zh: [
        '给付费客户发放专属 API Key，使用 Redis / Valkey 统计调用次数与并发限流',
        '用 Docker Compose 一键把 API 服务、异步 Worker 和缓存跑在同一内网',
        '通过浏览器 PTY 或 MCP 实时排查慢请求与异常任务，无需登录裸机 SSH',
      ],
      en: [
        'Issue customer API keys and meter quotas cleanly with managed Redis or Valkey',
        'Deploy API, background worker, and queue together over a private Compose network',
        'Inspect live worker logs via browser PTY or read-only MCP without babysitting SSH',
      ],
    },
    vpsBudget: {
      zh: '2 vCPU / 4 GB VPS · 约 $6–$10/月（常驻运行无冷启动）',
      en: '2 vCPU / 4 GB VPS · ~$6–$10/mo (always-on, zero cold starts)',
    },
    webcasaEdge: {
      zh: '彻底告别 10 秒函数超时与高昂执行时长计费，长任务与流式 SSE 输出丝滑稳定。',
      en: 'No 10-second function timeouts or per-GB-second bills—ideal for streaming SSE and agent loops.',
    },
    docHref: (locale) => `/${locale}/docs/deployments/docker-compose/`,
    docLabel: {
      zh: '查看 Docker Compose 多服务部署手册',
      en: 'Read the Docker Compose guide',
    },
  },
  {
    id: 'digital-goods',
    accent: 'amber',
    pastelBg: '#FFEBDD',
    accentText: '#A14006',
    icon: 'box',
    tabLabel: {
      zh: '数字商品 / 工具站 / 内容变现',
      en: 'Digital Goods & Content Tools',
    },
    headline: {
      zh: '把免费小工具、模板站或程序化 SEO 站做到极致，靠广告、赞助和商品变现',
      en: 'Launch fast static tools, templates & SEO hubs with zero bandwidth anxiety',
    },
    summary: {
      zh: 'AI 特别擅长快速做出高颜值计算器、格式转换工具、垂直导航站或付费电子书落地页。Web.Casa 的静态站模式甚至不启动业务容器，直接由 Pingora 从磁盘高速直出，单机轻松扛住高并发传播流量。',
      en: 'AI excels at building high-craft calculators, converters, niche directories, and template storefronts. Web.Casa serves static sites straight from Pingora with zero container overhead.',
    },
    stack: {
      zh: ['Astro / Vite / Next.js 静态导出', '零容器 Pingora 磁盘直出', '广告 / 联盟分佣 / 爱发电 / Gumroad'],
      en: ['Astro / Vite / Static Next.js', 'Zero-container Pingora edge serving', 'Ads / Affiliates / Gumroad / LemonSqueezy'],
    },
    monetizationFlow: {
      zh: [
        '静态产物秒级上线，全球访客首屏极速打开，天然利于搜索引擎收录与社媒转发',
        '一个 VPS 可同时托管十几个独立小工具站点，每个绑定独立域名与免费 HTTPS',
        '靠免费工具聚拢精准自然流量，再承接付费模板、源码或主产品转化',
      ],
      en: [
        'Instant static builds with sub-second TTFB keep SEO rankings and share previews sharp',
        'Host a whole portfolio of 10+ micro-tools on one VPS, each with its own domain and TLS',
        'Turn organic tool traffic into digital product sales, sponsorships, or SaaS leads',
      ],
    },
    vpsBudget: {
      zh: '1–2 vCPU / 2 GB VPS · 约 $4–$6/月（一台可挂 10+ 站点）',
      en: '1–2 vCPU / 2 GB VPS · ~$4–$6/mo (host 10+ micro-sites on one box)',
    },
    webcasaEdge: {
      zh: '零容器静态直出不吃内存，流量暴涨也不怕按 GB 收取的带宽超额账单。',
      en: 'Zero container RAM per static site and predictable VPS bandwidth even when a post trends.',
    },
    docHref: (locale) => `/${locale}/docs/deployments/static-sites/`,
    docLabel: {
      zh: '查看零容器静态站点托管文档',
      en: 'Read the zero-container static sites guide',
    },
  },
];

export const SHIP_AI_FAQ: Record<Locale, FaqItem[]> = {
  zh: [
    {
      q: '我主要用 Cursor / Claude Code 写代码，不懂 Nginx 和 Linux 运维能用吗？',
      a: '完全可以。安装 Web.Casa 2.0 只需一条校验命令，之后绑定域名、签发 HTTPS、配置加密环境变量、拉起数据库都在可视化控制台里点几下完成；你还可以把 Cursor / Claude Code 接入内置 `/mcp`，直接用自然语言查日志排障。',
    },
    {
      q: '一台几十块人民币/月（$5–$6）的 2 GB / 4 GB VPS 真的够跑吗？',
      a: '足够作为起步主力机。Web.Casa 2.0 是单二进制 Rust 控制面，内嵌 Turso 数据库，空载内存仅约 62 MB，不像传统多容器面板那样先吃掉 1 GB 内存。剩下的内存几乎全留给你的应用容器和数据库。',
    },
    {
      q: '怎么对接 Stripe、Creem、LemonSqueezy 或微信/支付宝收款？',
      a: '这些支付渠道的核心前提都是「公网可访问的 HTTPS Webhook URL + 安全保存回调签名密钥」。在 Web.Casa 里绑定好自有域名即可自动获得 Let’s Encrypt 证书，再把回调签名密钥填进加密环境变量即可完成闭环。',
    },
    {
      q: '发版时如果 AI 改坏了代码，会不会把正在付费的用户搞挂？',
      a: '不会轻易翻车。Web.Casa 会先完成新版本构建与健康检查，通过后才通过 Pingora 无锁切换流量；把稳定运行的线上版本「置顶」后，即使新发版出现业务异常，也可以在控制台里一键预览差异并秒级回滚。',
    },
    {
      q: '如果项目真的做大了、一台服务器不够用怎么办？',
      a: 'Web.Casa 2.0 内置无 Agent 的纯 Rust SSH 多机编排能力，随时买第二台更高配置的 VPS 填入 SSH 凭据即可纳管扩容；所有应用代码、容器和数据库备份都在你自己的机器与 S3 存储里，没有任何平台锁定。',
    },
  ],
  en: [
    {
      q: 'I build mostly with Cursor / Claude Code and barely know Nginx—is Web.Casa right for me?',
      a: 'Yes. One verified install command sets up Web.Casa 2.0 on your VPS. From there, custom domains, Let’s Encrypt HTTPS, encrypted secrets, and managed databases live in a clean web UI—and you can plug Cursor or Claude Code into /mcp to inspect live logs safely.',
    },
    {
      q: 'Can a $5–$6/month VPS really run my app and a real database?',
      a: 'Yes. Web.Casa 2.0 compiles to a single Rust binary with an embedded Turso store using ~62 MB of idle RAM—leaving nearly all of a 2 GB or 4 GB VPS free for your Next.js/Python app and managed Postgres, WodenBase, or Redis.',
    },
    {
      q: 'How do Stripe, LemonSqueezy, Paddle, or Creem webhooks work?',
      a: 'Payment providers just need a dependable public HTTPS endpoint and a safely stored signing secret. Bind your domain in Web.Casa for automatic TLS via Pingora, store your webhook secret as an AES-256-GCM encrypted env var, and point your provider at https://yourdomain.com/api/webhooks/billing.',
    },
    {
      q: 'What if an AI-generated edit breaks production while customers are checking out?',
      a: 'Web.Casa validates builds and health checks before Pingora swaps traffic atomically. Pin your working golden release so you can preview the restore plan and roll back in seconds if a deploy misbehaves.',
    },
    {
      q: 'What happens when my product grows past a single VPS?',
      a: 'Add another Linux server over agentless SSH directly from the same Web.Casa control plane—no agent daemons to maintain, and your code, containers, and S3 database backups stay 100% portable with zero vendor lock-in.',
    },
  ],
};
