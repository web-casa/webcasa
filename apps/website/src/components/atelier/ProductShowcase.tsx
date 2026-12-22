// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import type { Locale } from '@/data/site-content';
import { SolarIcon, type SolarIconName } from './SolarIcons';

export type ProductScreenId =
  | 'projects'
  | 'ssh-servers'
  | 'mcp-ops'
  | 'databases'
  | 'domains-tls'
  | 'deployments-pin'
  | 'action-center'
  | 'security-gate'
  | 'new-project';

export interface ProductScreenMeta {
  id: ProductScreenId;
  icon: SolarIconName;
  urlPath: string;
  hasDark: boolean;
  tabLabel: Record<Locale, string>;
  title: Record<Locale, string>;
  caption: Record<Locale, string>;
  highlights: Record<Locale, string[]>;
  featureSlug: string;
}

export const PRODUCT_SCREENS: Record<ProductScreenId, ProductScreenMeta> = {
  projects: {
    id: 'projects',
    icon: 'binary',
    urlPath: '127.0.0.1:3000/projects',
    hasDark: true,
    tabLabel: {
      zh: '项目与多负载',
      en: 'Projects & Apps',
    },
    title: {
      zh: '统一管理静态站点、Dockerfile 与 Compose 多服务栈',
      en: 'Unified control over Static sites, Dockerfiles, and Compose stacks',
    },
    caption: {
      zh: '真实 Atelier 控制台：单二进制同时监控各项目健康度、实时请求趋势与生产域名状态',
      en: 'Live Atelier console tracking health probes, traffic sparklines, and production domains in 62 MB RAM',
    },
    highlights: {
      zh: ['零外部数据库（嵌入式 Turso WAL）', '实时健康探针与 24h 流量微折线', '通透画廊侧栏 + 100% 中英双语切换'],
      en: ['Embedded Turso WAL (0 external DBs)', 'Live health dots & 24h traffic sparklines', '100% bilingual Atelier UI'],
    },
    featureSlug: 'single-binary-turso',
  },
  'ssh-servers': {
    id: 'ssh-servers',
    icon: 'ssh',
    urlPath: '127.0.0.1:3000/servers/ssh',
    hasDark: true,
    tabLabel: {
      zh: '无 Agent SSH',
      en: 'Agentless SSH',
    },
    title: {
      zh: '零远端守护进程，标准 SSH 纳管跨云 Linux 节点',
      en: 'Zero remote agents: inspect & orchestrate Linux hosts over pure SSH',
    },
    caption: {
      zh: '展示 TOFU ED25519 公钥指纹锁定、远端 CPU/内存/磁盘水位、活跃容器列表及待审批的 MCP 变更工单',
      en: 'Two-stage TOFU host-key verification, live CPU/RAM/disk telemetry, running containers, and MCP approval queue',
    },
    highlights: {
      zh: ['两阶段 TOFU 指纹核验防劫持', '远端宿主机 0 MB Agent 内存占用', '60 秒容器动态端口漂移自动自愈'],
      en: ['2-stage TOFU SHA-256 host-key pinning', '0 MB remote daemon overhead', '60s automatic port-drift reconciliation'],
    },
    featureSlug: 'agentless-ssh',
  },
  'mcp-ops': {
    id: 'mcp-ops',
    icon: 'mcp',
    urlPath: '127.0.0.1:3000/settings/mcp-server',
    hasDark: true,
    tabLabel: {
      zh: 'MCP 与向量记忆',
      en: 'MCP & Memory',
    },
    title: {
      zh: '原生内置 /mcp 服务端与本地 384 维运维经验向量库',
      en: 'Native /mcp server & embedded Turso F32_BLOB(384) incident memory',
    },
    caption: {
      zh: '一键接入 Claude Code、Codex 与 Cursor，精细分离只读诊断与需人工审批的写请求，并沉淀本地排障记忆',
      en: 'Connect Claude Code, Codex, or Cursor in one command with separate write-proposal gates and local vector recall',
    },
    highlights: {
      zh: ['7 款主流 AI 编码客户端一键接入命令', '出站诊断自动清洗敏感环境变量', '本地 F32_BLOB(384) 故障根因语义检索'],
      en: ['1-line setup for Claude Code, Codex & Cursor', 'Automatic secret redaction on diagnostics', 'Local 384-d cosine incident recall'],
    },
    featureSlug: 'mcp-ai-ops',
  },
  databases: {
    id: 'databases',
    icon: 'database',
    urlPath: '127.0.0.1:3000/storage',
    hasDark: true,
    tabLabel: {
      zh: '托管数据库',
      en: 'Managed DBs',
    },
    title: {
      zh: '一键拉起 PostgreSQL 18、Redis、MongoDB 与 MariaDB',
      en: 'One-click PostgreSQL 18, Redis, MongoDB & MariaDB with S3 backups',
    },
    caption: {
      zh: '实时采集各数据库容器 CPU/内存开销、健康心跳与持续归档备份状态，内置表结构数据浏览器',
      en: 'Live CPU & memory telemetry, continuous S3 archive status, and automatic host.docker.internal wiring',
    },
    highlights: {
      zh: ['自动注入 host.docker.internal 网关', '实时监控内存占用与健康探针', '支持 S3 / R2 加密定时快照与恢复'],
      en: ['Automatic host-gateway container DNS', 'Real-time CPU & memory footprint', 'Encrypted S3/R2 scheduled backups'],
    },
    featureSlug: 'managed-databases',
  },
  'domains-tls': {
    id: 'domains-tls',
    icon: 'route',
    urlPath: '127.0.0.1:3000/domains',
    hasDark: true,
    tabLabel: {
      zh: 'Pingora 域名证书',
      en: 'Domains & TLS',
    },
    title: {
      zh: '内置 Cloudflare Pingora 网关与泛域名自动 HTTPS',
      en: 'Embedded Cloudflare Pingora edge routing & wildcard Let\'s Encrypt',
    },
    caption: {
      zh: '统一管理 HTTP-01 单域名与 DNS-01 泛域名（*.example.com）证书签发、到期预警与 4.2 ms 无锁路由热切换',
      en: 'Manage HTTP-01 and DNS-01 wildcard (*.example.com) TLS 1.3 certificates with 4.2 ms lock-free route swaps',
    },
    highlights: {
      zh: ['原生支持 *.example.com 泛域名签发', '4.2 ms 内存无锁路由表热更新', '证书到期自动续签与状态巡检'],
      en: ['Wildcard *.example.com via DNS-01', '4.2 ms ArcSwap zero-drop cutovers', 'Automated renewal & expiry tracking'],
    },
    featureSlug: 'pingora-reverse-proxy',
  },
  'deployments-pin': {
    id: 'deployments-pin',
    icon: 'pin',
    urlPath: '127.0.0.1:3000/projects/billing-api/deployments',
    hasDark: true,
    tabLabel: {
      zh: '版本固定与回滚',
      en: 'Pin & Rollback',
    },
    title: {
      zh: '黄金发布版本一键固定，回滚前完整预览还原方案',
      en: 'Pin golden deployments against GC and audit every rollback diff',
    },
    caption: {
      zh: '清晰追踪每次 Git 提交哈希、非 root 运行用户安全审计、Pinned 黄金版本保护与零停机一键回滚',
      en: 'Track Git commit hashes, non-root image user checks, Pinned GC protection, and zero-downtime rollbacks',
    },
    highlights: {
      zh: ['Pinned 锁定防止磁盘清理误删镜像', '自动检测容器是否以非 root 安全运行', '配合 Restore Plan 预检消除盲目回滚'],
      en: ['Pinned builds survive Docker disk pruning', 'Automatic non-root container UID audit', 'Restore Plan diff preview before cutover'],
    },
    featureSlug: 'restore-plan-and-pinning',
  },
  'action-center': {
    id: 'action-center',
    icon: 'terminal',
    urlPath: '127.0.0.1:3000/projects#action-center',
    hasDark: false,
    tabLabel: {
      zh: '全局待办与异常中心',
      en: 'Global Action Center',
    },
    title: {
      zh: '跨项目统一行动中心抽屉，一处审阅 MCP 请求与告警',
      en: 'Unified cross-project Action Center for MCP sign-off & incident triage',
    },
    caption: {
      zh: '无需在多个项目间来回切换，右上角随时呼出待办抽屉审批 AI 远端变更、查看证书续签与延迟恢复记录',
      en: 'Slide open Action Center from any screen to approve MCP SSH proposals and triage alerts in two clicks',
    },
    highlights: {
      zh: ['强制拦截 MCP API Key 越权自批', '按严重级别聚合跨项目告警与证书状态', '一键跳转对应主机或开启浏览器 PTY'],
      en: ['Blocks MCP tokens from self-approving', 'Aggregates SSH approvals, alarms & TLS', '1-click jump to host or browser PTY'],
    },
    featureSlug: 'browser-pty-and-action-center',
  },
  'security-gate': {
    id: 'security-gate',
    icon: 'shield',
    urlPath: '127.0.0.1:3000/settings/security',
    hasDark: false,
    tabLabel: {
      zh: '回环门禁与安全加固',
      en: 'Loopback Gate & Security',
    },
    title: {
      zh: '管理员访问门禁、可信代理边界与严格 HTTP 安全头',
      en: 'Admin loopback access gate, trusted proxy CIDRs & strict HSTS/CSP',
    },
    caption: {
      zh: '默认仅信任 127.0.0.1 回环访问，可视化配置允许的主机名、IP 网段、速率限制与严格安全响应头',
      en: 'Locked to 127.0.0.1 by default with configurable host/IP allowlists, rate limits, and strict security headers',
    },
    highlights: {
      zh: ['默认 127.0.0.1 回环保护免暴露公网', '内置 HSTS / CSP / X-Frame 安全头预设', '乐观并发版本号（Revision）防配置覆盖'],
      en: ['127.0.0.1 loopback protection by default', 'Built-in strict HSTS & CSP presets', 'Optimistic revision guard on every save'],
    },
    featureSlug: 'security-and-offline-console',
  },
  'new-project': {
    id: 'new-project',
    icon: 'compose',
    urlPath: '127.0.0.1:3000/projects/new',
    hasDark: false,
    tabLabel: {
      zh: '新建与多源导入向导',
      en: 'New Project & Import',
    },
    title: {
      zh: '从 Git 仓库、Docker 镜像、模板或压缩包快速创建服务',
      en: 'Deploy from Git repositories, Docker images, templates, or archives',
    },
    caption: {
      zh: '支持离线识别仓库根目录 webcasa.json 预设，并在创建阶段一步直选本机或远端无 Agent SSH 目标服务器',
      en: 'Auto-detects declarative webcasa.json presets offline and targets local Docker or remote SSH hosts directly',
    },
    highlights: {
      zh: ['离线解析 webcasa.json 与 EXPOSE 端口', '原生支持零容器 Static 静态站点预设', '支持从既有平台平滑迁移导入负载'],
      en: ['Offline webcasa.json & EXPOSE detection', 'Zero-container Static frontend preset', 'Guided import & multi-source deployment'],
    },
    featureSlug: 'compose-and-git',
  },
};

export const HOMEPAGE_SHOWCASE_TABS: ProductScreenId[] = [
  'projects',
  'ssh-servers',
  'mcp-ops',
  'databases',
  'domains-tls',
  'deployments-pin',
];

export function getProductImageSrc(
  screenId: ProductScreenId,
  locale: Locale,
  theme: 'light' | 'dark' = 'light'
): string {
  const meta = PRODUCT_SCREENS[screenId];
  const effectiveTheme = meta.hasDark ? theme : 'light';
  return `/product/${screenId}-${locale}-${effectiveTheme}.webp`;
}

export function ProductWindowFrame({
  screenId,
  locale,
  defaultTheme = 'light',
  allowThemeToggle = false,
  priority = false,
  compact = false,
  customCaption,
}: {
  screenId: ProductScreenId;
  locale: Locale;
  defaultTheme?: 'light' | 'dark';
  allowThemeToggle?: boolean;
  priority?: boolean;
  compact?: boolean;
  customCaption?: string;
}) {
  const isZh = locale === 'zh';
  const meta = PRODUCT_SCREENS[screenId];
  const [theme, setTheme] = useState<'light' | 'dark'>(
    meta.hasDark ? defaultTheme : 'light'
  );
  const [zoomed, setZoomed] = useState(false);

  const activeTheme = meta.hasDark ? theme : 'light';
  const src = getProductImageSrc(screenId, locale, activeTheme);
  const caption = customCaption ?? meta.caption[locale];

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!zoomed) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomed(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [zoomed]);

  return (
    <>
      <figure
        className={`group relative rounded-[22px] border p-2 transition-all duration-300 sm:rounded-[26px] sm:p-3 ${
          activeTheme === 'dark'
            ? 'border-[#15171C]/20 bg-[#1B1E24] shadow-[0_26px_70px_rgba(21,23,28,0.18)]'
            : 'border-[#15171C]/[0.09] bg-[#ECEFF4] shadow-[0_24px_65px_rgba(21,23,28,0.08)]'
        }`}
      >
        <div
          className={`overflow-hidden rounded-[15px] border sm:rounded-[18px] ${
            activeTheme === 'dark'
              ? 'border-white/10 bg-[#141714]'
              : 'border-[#15171C]/[0.09] bg-white'
          }`}
        >
          {/* Window Chrome Bar */}
          <div
            className={`flex items-center justify-between gap-2 border-b px-3.5 py-2 sm:px-4 ${
              activeTheme === 'dark'
                ? 'border-white/10 bg-[#181B17] text-zinc-300'
                : 'border-[#15171C]/[0.07] bg-[#F8F9FB] text-[#525866]'
            }`}
          >
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className={`h-2.5 w-2.5 rounded-full ${activeTheme === 'dark' ? 'bg-white/20' : 'bg-[#D0D5DF]'}`} />
              <span className={`h-2.5 w-2.5 rounded-full ${activeTheme === 'dark' ? 'bg-white/20' : 'bg-[#D0D5DF]'}`} />
              <span className="h-2.5 w-2.5 rounded-full bg-[#3B5BFD]/75" />
            </div>

            <div
              className={`flex min-w-0 items-center gap-1.5 rounded-full border px-3 py-0.5 font-mono text-[11px] ${
                activeTheme === 'dark'
                  ? 'border-white/10 bg-white/[0.05] text-zinc-300'
                  : 'border-[#15171C]/[0.08] bg-white text-[#3A3F4B]'
              }`}
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0E8754]" />
              <span className="truncate">{meta.urlPath}</span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {allowThemeToggle && meta.hasDark && (
                <button
                  type="button"
                  onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                    activeTheme === 'dark'
                      ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                      : 'border-[#15171C]/12 bg-white text-[#15171C] hover:bg-[#F2F4F8]'
                  }`}
                  title={isZh ? '切换控制台浅色/深色主题' : 'Toggle Light/Dark console theme'}
                >
                  <SolarIcon name={activeTheme === 'dark' ? 'sun' : 'moon'} size={13} />
                  <span className="hidden sm:inline">
                    {activeTheme === 'dark'
                      ? isZh
                        ? '浅色'
                        : 'Light'
                      : isZh
                        ? '深色'
                        : 'Dark'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setZoomed(true)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  activeTheme === 'dark'
                    ? 'border-white/15 bg-white/10 text-zinc-200 hover:bg-white/20'
                    : 'border-[#15171C]/12 bg-white text-[#15171C] hover:bg-[#F2F4F8]'
                }`}
              >
                <SolarIcon name="zoomIn" size={13} />
                <span className="hidden sm:inline">{isZh ? '放大' : 'Zoom'}</span>
              </button>
            </div>
          </div>

          {/* Retina @2x Product Screenshot */}
          <button
            type="button"
            onClick={() => setZoomed(true)}
            aria-label={
              isZh
                ? `放大查看真实产品界面：${meta.title.zh}`
                : `Zoom real product UI: ${meta.title.en}`
            }
            className="relative block w-full cursor-zoom-in overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B5BFD] focus-visible:ring-inset"
          >
            <img
              src={src}
              alt={meta.title[locale]}
              width={2560}
              height={1600}
              loading={priority ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : undefined}
              decoding="async"
              className="block aspect-[16/10] w-full object-cover object-top transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.006]"
            />
          </button>
        </div>

        {!compact && caption && (
          <figcaption
            className={`mt-2.5 flex flex-wrap items-center justify-between gap-2 px-2 text-[12.5px] ${
              activeTheme === 'dark' ? 'text-zinc-300' : 'text-[#525866]'
            }`}
          >
            <span>{caption}</span>
            <span className="font-mono text-[11px] opacity-75">
              {isZh ? 'Web.Casa 2.0 真实控制台实拍 (@2x)' : 'Authentic Web.Casa 2.0 Console (@2x)'}
            </span>
          </figcaption>
        )}
      </figure>

      {/* Full-Screen Retina @2x Lightbox (portaled to document.body to escape ancestor stacking contexts) */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {zoomed && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setZoomed(false)}
                className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0D0F13]/88 p-3 backdrop-blur-md sm:p-8"
                role="dialog"
                aria-modal="true"
                aria-label={meta.title[locale]}
              >
                <motion.div
                  initial={{ scale: 0.96, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.97, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative flex max-h-[94vh] w-full max-w-[1440px] flex-col overflow-hidden rounded-[20px] border border-white/15 bg-[#15171C] shadow-[0_32px_90px_rgba(0,0,0,0.55)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white sm:px-6">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <SolarIcon name={meta.icon} size={18} className="text-[#8EA2FF]" />
                      <span className="truncate text-[14px] font-semibold">
                        {meta.title[locale]}
                      </span>
                      <span className="hidden rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] text-zinc-300 md:inline">
                        {meta.urlPath}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {meta.hasDark && (
                        <button
                          type="button"
                          onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[12px] font-medium text-white hover:bg-white/20"
                        >
                          <SolarIcon name={activeTheme === 'dark' ? 'sun' : 'moon'} size={14} />
                          <span>
                            {activeTheme === 'dark'
                              ? isZh
                                ? '切换浅色界面'
                                : 'Switch to Light'
                              : isZh
                                ? '切换深色界面'
                                : 'Switch to Dark'}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setZoomed(false)}
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[12px] font-medium text-white hover:bg-white/20"
                      >
                        <SolarIcon name="close" size={15} />
                        <span>{isZh ? '关闭 (Esc)' : 'Close (Esc)'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="overflow-auto p-2 sm:p-4">
                    <img
                      src={src}
                      alt={meta.title[locale]}
                      width={2560}
                      height={1600}
                      className="mx-auto block h-auto max-h-[82vh] w-auto rounded-[12px]"
                    />
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}

export function ConsolePanoramicShowcase({ locale }: { locale: Locale }) {
  const isZh = locale === 'zh';
  const [activeTab, setActiveTab] = useState<ProductScreenId>('projects');
  const [consoleTheme, setConsoleTheme] = useState<'light' | 'dark'>('light');

  const meta = PRODUCT_SCREENS[activeTab];
  const src = getProductImageSrc(activeTab, locale, consoleTheme);
  const [zoomed, setZoomed] = useState(false);

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!zoomed) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomed(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [zoomed]);

  return (
    <div className="mx-auto max-w-[1220px] px-4 sm:px-8">
      <h2 className="sr-only">{isZh ? '真实控制台界面' : 'The real console'}</h2>
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label={isZh ? '控制台模块视图' : 'Console module views'}
          className="flex min-w-0 items-center gap-2 overflow-x-auto py-2"
        >
          {HOMEPAGE_SHOWCASE_TABS.map((id) => {
            const item = PRODUCT_SCREENS[id];
            const selected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(id)}
                className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] border px-4 py-2.5 text-[13.5px] font-medium transition-all duration-200 ${
                  selected
                    ? 'border-[#15171C] bg-[#15171C] text-white shadow-[0_8px_20px_rgba(21,23,28,0.12)]'
                    : 'border-[#15171C]/10 bg-white text-[#525866] hover:border-[#15171C]/25 hover:text-[#15171C]'
                }`}
              >
                <SolarIcon
                  name={item.icon}
                  size={17}
                  className={selected ? 'text-[#8EA2FF]' : 'text-[#3B5BFD]'}
                />
                <span>{item.tabLabel[locale]}</span>
              </button>
            );
          })}
        </div>

        {/* Atelier Light / Dark Theme Switcher */}
        <div
          role="group"
          aria-label={isZh ? '控制台主题切换' : 'Console theme'}
          className="inline-flex shrink-0 self-start rounded-full border border-[#15171C]/12 bg-white p-1 shadow-2xs lg:self-auto"
        >
          <button
            type="button"
            aria-pressed={consoleTheme === 'light'}
            onClick={() => setConsoleTheme('light')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-all ${
              consoleTheme === 'light'
                ? 'bg-[#15171C] text-white shadow-xs'
                : 'text-[#525866] hover:text-[#15171C]'
            }`}
          >
            <SolarIcon name="sun" size={15} />
            <span>{isZh ? '浅色' : 'Light'}</span>
          </button>
          <button
            type="button"
            aria-pressed={consoleTheme === 'dark'}
            onClick={() => setConsoleTheme('dark')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-all ${
              consoleTheme === 'dark'
                ? 'bg-[#15171C] text-white shadow-xs'
                : 'text-[#525866] hover:text-[#15171C]'
            }`}
          >
            <SolarIcon name="moon" size={15} />
            <span>{isZh ? '深色' : 'Dark'}</span>
          </button>
        </div>
      </div>

      {/* Double-Bezel Stage */}
      <div
        className={`mt-4 rounded-[24px] border p-2.5 transition-colors duration-300 sm:rounded-[28px] sm:p-4 ${
          consoleTheme === 'dark'
            ? 'border-[#15171C]/25 bg-[#1B1E24] shadow-[0_30px_80px_rgba(21,23,28,0.18)]'
            : 'border-[#3B5BFD]/20 bg-[#DCE3FF] shadow-[0_40px_90px_-30px_rgba(59,91,253,0.45)]'
        }`}
      >
        <div
          className={`overflow-hidden rounded-[16px] border sm:rounded-[20px] ${
            consoleTheme === 'dark'
              ? 'border-white/10 bg-[#141714]'
              : 'border-[#15171C]/[0.09] bg-white'
          }`}
        >
          {/* Browser Chrome */}
          <div
            className={`flex items-center justify-between gap-3 border-b px-4 py-2.5 ${
              consoleTheme === 'dark'
                ? 'border-white/10 bg-[#181B17] text-zinc-300'
                : 'border-[#15171C]/[0.07] bg-[#F8F9FB] text-[#525866]'
            }`}
          >
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className={`h-2.5 w-2.5 rounded-full ${consoleTheme === 'dark' ? 'bg-white/20' : 'bg-[#D0D5DF]'}`} />
              <span className={`h-2.5 w-2.5 rounded-full ${consoleTheme === 'dark' ? 'bg-white/20' : 'bg-[#D0D5DF]'}`} />
              <span className="h-2.5 w-2.5 rounded-full bg-[#3B5BFD]" />
            </div>

            <div
              className={`flex min-w-0 items-center gap-2 rounded-full border px-3.5 py-1 font-mono text-[11.5px] ${
                consoleTheme === 'dark'
                  ? 'border-white/10 bg-white/[0.05] text-zinc-200'
                  : 'border-[#15171C]/[0.08] bg-white text-[#15171C]'
              }`}
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0E8754]" />
              <span className="truncate">{meta.urlPath}</span>
            </div>

            <button
              type="button"
              onClick={() => setZoomed(true)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors ${
                consoleTheme === 'dark'
                  ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                  : 'border-[#15171C]/12 bg-white text-[#15171C] hover:bg-[#F2F4F8]'
              }`}
            >
              <SolarIcon name="zoomIn" size={14} />
              <span>{isZh ? '点击全屏放大' : 'Zoom @2x'}</span>
            </button>
          </div>

          {/* Screenshot Image */}
          <button
            type="button"
            onClick={() => setZoomed(true)}
            className="block w-full cursor-zoom-in overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B5BFD] focus-visible:ring-inset"
            aria-label={meta.title[locale]}
          >
            <img
              key={src}
              src={src}
              alt={meta.title[locale]}
              width={2560}
              height={1600}
              loading="eager"
              decoding="async"
              fetchPriority={activeTab === 'projects' && consoleTheme === 'light' ? 'high' : 'auto'}
              className="block aspect-[16/10] w-full object-cover object-top"
            />
          </button>
        </div>

        {/* Bottom Highlight Bar */}
        <div
          className={`mt-3.5 flex flex-col justify-between gap-4 px-2 py-1 lg:flex-row lg:items-center ${
            consoleTheme === 'dark' ? 'text-zinc-200' : 'text-[#15171C]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
            {meta.highlights[locale].map((h) => (
              <span key={h} className="inline-flex items-center gap-1.5">
                <SolarIcon
                  name="check"
                  size={16}
                  className={consoleTheme === 'dark' ? 'text-[#8EA2FF]' : 'text-[#0E8754]'}
                />
                <span>{h}</span>
              </span>
            ))}
          </div>

          <a
            href={`/${locale}/features/${meta.featureSlug}/`}
            className={`inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold hover:underline ${
              consoleTheme === 'dark' ? 'text-[#9AB0FF]' : 'text-[#2A43CF]'
            }`}
          >
            <span>{isZh ? '深入了解该模块架构' : 'Explore module architecture'}</span>
            <SolarIcon name="arrowRight" size={15} />
          </a>
        </div>
      </div>

      {/* Lightbox for Panoramic Showcase (portaled to document.body to escape ancestor stacking contexts) */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {zoomed && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setZoomed(false)}
                className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0D0F13]/88 p-3 backdrop-blur-md sm:p-8"
                role="dialog"
                aria-modal="true"
                aria-label={meta.title[locale]}
              >
                <motion.div
                  initial={{ scale: 0.96, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.97, opacity: 0 }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative flex max-h-[94vh] w-full max-w-[1440px] flex-col overflow-hidden rounded-[20px] border border-white/15 bg-[#15171C] shadow-2xl"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white sm:px-6">
                    <div className="flex items-center gap-2.5">
                      <SolarIcon name={meta.icon} size={18} className="text-[#8EA2FF]" />
                      <span className="text-[14px] font-semibold">{meta.title[locale]}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConsoleTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[12px] font-medium text-white hover:bg-white/20"
                      >
                        <SolarIcon name={consoleTheme === 'dark' ? 'sun' : 'moon'} size={14} />
                        <span>
                          {consoleTheme === 'dark'
                            ? isZh
                              ? '切换浅色'
                              : 'Light mode'
                            : isZh
                              ? '切换深色'
                              : 'Dark mode'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoomed(false)}
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[12px] font-medium text-white hover:bg-white/20"
                      >
                        <SolarIcon name="close" size={15} />
                        <span>{isZh ? '关闭 (Esc)' : 'Close (Esc)'}</span>
                      </button>
                    </div>
                  </div>
                  <div className="overflow-auto p-2 sm:p-4">
                    <img
                      src={src}
                      alt={meta.title[locale]}
                      width={2560}
                      height={1600}
                      className="mx-auto block h-auto max-h-[82vh] w-auto rounded-[12px]"
                    />
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
