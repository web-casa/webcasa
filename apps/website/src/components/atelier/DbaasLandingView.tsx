// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  DBAAS_ENGINES,
  DBAAS_FAQ,
  DBAAS_PILLARS,
  DBAAS_SECURITY_PIPELINE,
  type DbaasEngineId,
} from '@/data/dbaas-data';
import { SITE_META, type Locale } from '@/data/site-content';
import { ACCENT_HEX, AtelierShell } from './AtelierChrome';
import {
  resolveTablistKeyNextIndex,
  shouldApplyCopyConfirmation,
} from './dbaas-tablist';
import { HighlightedCode } from './HighlightedCode';
import { ProductWindowFrame } from './ProductShowcase';
import { SolarIcon } from './SolarIcons';

const LANDING_TABPANEL_ID = 'landing-dbaas-tabpanel';

export function DbaasLandingView({
  locale,
  currentPath,
}: {
  locale: Locale;
  currentPath: string;
}) {
  const isZh = locale === 'zh';
  const [activeEngineId, setActiveEngineId] = useState<DbaasEngineId>('postgres');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [copiedEngineId, setCopiedEngineId] = useState<DbaasEngineId | null>(null);
  const activeEngineIdRef = useRef<DbaasEngineId>(activeEngineId);
  const copyTimerRef = useRef<number | null>(null);
  const tabRefs = useRef<Partial<Record<DbaasEngineId, HTMLButtonElement | null>>>({});

  activeEngineIdRef.current = activeEngineId;

  const activeEngine =
    DBAAS_ENGINES.find((item) => item.id === activeEngineId) ?? DBAAS_ENGINES[0];
  const isCopied = copiedEngineId === activeEngine.id;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const selectEngine = (nextId: DbaasEngineId, moveFocus = false) => {
    activeEngineIdRef.current = nextId;
    setActiveEngineId(nextId);
    setCopiedEngineId(null);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    if (moveFocus) {
      tabRefs.current[nextId]?.focus();
    }
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const nextIndex = resolveTablistKeyNextIndex(event.key, index, DBAAS_ENGINES.length);
    if (nextIndex === null) return;
    event.preventDefault();
    const nextEngine = DBAAS_ENGINES[nextIndex];
    if (nextEngine) {
      selectEngine(nextEngine.id, true);
    }
  };

  const handleCopySnippet = async () => {
    if (!navigator.clipboard?.writeText) return;
    const targetId = activeEngine.id;
    const snippet = activeEngine.codeSnippet;
    try {
      await navigator.clipboard.writeText(snippet);
      if (!shouldApplyCopyConfirmation(targetId, activeEngineIdRef.current)) return;
      setCopiedEngineId(targetId);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedEngineId((prev) => (prev === targetId ? null : prev));
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      if (shouldApplyCopyConfirmation(targetId, activeEngineIdRef.current)) {
        setCopiedEngineId(null);
      }
    }
  };

  const heroStats = isZh
    ? [
        ['7 大引擎', 'PG / MySQL / MariaDB / Redis / Valkey / Mongo / WodenBase', '#0E8754'],
        ['128 MiB', 'PgDog 隔离连接池硬内存上限', '#2A43CF'],
        ['15m – 30d', '流式分支自动过期 TTL 回收窗口', '#C2500A'],
        ['0 裸露端口', '默认私网隔离，公网必经强制 TLS + CIDR', '#D6336C'],
      ]
    : [
        ['7 engines', 'PG, MySQL, MariaDB, Redis, Valkey, Mongo & WodenBase', '#0E8754'],
        ['128 MiB', 'hard RAM cap for isolated PgDog pooling', '#2A43CF'],
        ['15m – 30d', 'auto-reaping TTL window for database branches', '#C2500A'],
        ['0 raw ports', 'private by default; mandatory TLS + CIDR when public', '#D6336C'],
      ];

  const relatedDocs = isZh
    ? [
        {
          title: '自托管 DBaaS 完整配置指南',
          desc: '公网强制 TLS、PgDog、Cloudflare DNS-Only、分支克隆与 AI 只读 SQL 全流程手册。',
          href: '/zh/docs/databases/public-dbaas-and-branching/',
          icon: 'database' as const,
        },
        {
          title: '7 引擎供给与容器配额参考',
          desc: '查看各数据库引擎的默认预设版本、端口、容器资源上限与私网自动关联。',
          href: '/zh/docs/databases/provisioning/',
          icon: 'bolt' as const,
        },
        {
          title: 'S3 定时备份与向导式恢复',
          desc: '配置 AWS S3 / Cloudflare R2 / MinIO 四步预检、Protect 快照锁定与恢复演练。',
          href: '/zh/docs/databases/s3-backups-restore/',
          icon: 'history' as const,
        },
        {
          title: '托管数据库架构深度拆解',
          desc: '从私网桥接、host.docker.internal 注入到 AES-256-GCM 凭据加密的底层实现。',
          href: '/zh/features/managed-databases/',
          icon: 'shieldCheck' as const,
        },
      ]
    : [
        {
          title: 'Self-Hosted DBaaS Setup Guide',
          desc: 'Step-by-step setup for mandatory public TLS, PgDog, DNS-Only domains, TTL branches & read-only SQL.',
          href: '/en/docs/databases/public-dbaas-and-branching/',
          icon: 'database' as const,
        },
        {
          title: '7-Engine Provisioning & Limits Reference',
          desc: 'Default console presets, ports, container resource limits, and private app linking.',
          href: '/en/docs/databases/provisioning/',
          icon: 'bolt' as const,
        },
        {
          title: 'S3 Scheduled Backups & Guided Restore',
          desc: 'Configure AWS S3, Cloudflare R2, or MinIO with 4-step preflights, Protect locks, and restore drills.',
          href: '/en/docs/databases/s3-backups-restore/',
          icon: 'history' as const,
        },
        {
          title: 'Managed Databases Architecture Deep Dive',
          desc: 'Inside private bridge networking, AES-256-GCM secret masking, and runtime isolation.',
          href: '/en/features/managed-databases/',
          icon: 'shieldCheck' as const,
        },
      ];

  return (
    <AtelierShell locale={locale} currentPath={currentPath}>
      {/* SECTION 1: Hero & Real Console Preview */}
      <section className="wc-hero border-b border-[#15171C]/[0.07] pt-12 pb-20 md:pt-16 md:pb-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
          <nav
            aria-label={isZh ? '面包屑导航' : 'Breadcrumb'}
            className="flex flex-wrap items-center gap-2 text-[13px] text-[#525866]"
          >
            <a href={`/${locale}/`} className="hover:text-[#15171C]">
              {isZh ? '首页' : 'Home'}
            </a>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[#15171C]">
              {isZh ? '自托管 DBaaS' : 'Self-Hosted DBaaS'}
            </span>
          </nav>

          <div className="mt-7 max-w-[860px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#0E8754]/25 bg-white/90 px-3.5 py-1.5 font-mono text-[12px] font-semibold text-[#0B6E44] shadow-2xs">
              <SolarIcon name="database" size={15} />
              <span>
                {isZh
                  ? 'WEB.CASA 2.0 · 7 大引擎自托管 DBAAS'
                  : 'WEB.CASA 2.0 · 7-ENGINE SELF-HOSTED DBAAS'}
              </span>
            </div>

            <h1
              className={`wc-phrase edition-display mt-5 font-editorial font-normal leading-[1.08] tracking-[-0.03em] text-[#15171C] ${
                isZh ? 'text-[34px] sm:text-[50px] lg:text-[58px]' : 'text-[38px] sm:text-[54px] lg:text-[62px]'
              }`}
            >
              {isZh
                ? '自有服务器上的自托管 DBaaS，7 大引擎统一零信任治理'
                : 'Self-hosted DBaaS on your own server, across 7 engines'}
            </h1>

            <p className="mt-5 max-w-[64ch] text-[16px] leading-[1.7] text-[#454B59] sm:text-[18px]">
              {isZh
                ? '无需为 Neon、Supabase 或托管云数据库支付按量账单，也不必裸露 5432/3306/6379 端口。Web.Casa 2.0 在轻量 Linux 主机上内建强制 TLS 网关、PgDog Serverless 连接池、流式 TTL 分支、PostgREST/Edge HTTP SQL、AI 引擎级只读 SQL 与全引擎 S3 备份恢复（凭据 AES-256-GCM 静态加密）。'
                : 'Skip per-GB managed database bills without exposing raw database ports to the internet. Web.Casa 2.0 turns any 2 GB+ Linux host into a zero-trust DBaaS with mandatory public TLS, PgDog pooling, streaming TTL branches, PostgREST/Edge HTTP SQL, engine-enforced AI read-only SQL, and S3 backups across 7 engines.'}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={`/${locale}/install/`}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-[10px] bg-[#3B5BFD] px-6 py-3.5 text-[15px] font-medium text-white shadow-[0_12px_28px_rgba(59,91,253,0.3)] transition-all hover:-translate-y-0.5 hover:bg-[#2A43CF]"
              >
                <SolarIcon name="bolt" size={17} />
                <span>{isZh ? '安装 Web.Casa 2.0' : 'Install Web.Casa 2.0'}</span>
              </a>
              <a
                href="#matrix"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#15171C]/15 bg-white px-5 py-3.5 text-[15px] font-medium text-[#15171C] transition-colors hover:border-[#15171C]/35 hover:bg-[#FAFBFD]"
              >
                <span>{isZh ? '查看 7 引擎能力矩阵' : 'Compare 7 engines'}</span>
                <SolarIcon name="arrowRight" size={15} className="text-[#2A43CF]" />
              </a>
              <a
                href={`/${locale}/docs/databases/public-dbaas-and-branching/`}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 py-3 text-[14.5px] font-medium text-[#2A43CF] hover:underline"
              >
                <span>{isZh ? '阅读完整 DBaaS 文档' : 'Read DBaaS Docs'}</span>
                <SolarIcon name="arrowUpRight" size={14} />
              </a>
            </div>
          </div>

          {/* Key Proof Figures */}
          <dl className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {heroStats.map(([value, label, color]) => (
              <div
                key={value}
                className="flex flex-col-reverse justify-end gap-1 rounded-[18px] border border-[#15171C]/[0.08] bg-white/95 p-5 shadow-[0_8px_24px_rgba(21,23,28,0.04)]"
              >
                <dt className="text-[13px] leading-[1.55] text-[#454B59]">{label}</dt>
                <dd
                  className="text-[28px] font-semibold leading-none tracking-[-0.03em] sm:text-[32px]"
                  style={{ color }}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          {/* Real Console Database View */}
          <div className="mt-12">
            <ProductWindowFrame
              screenId="databases"
              locale={locale}
              priority={true}
              customCaption={
                isZh
                  ? 'Web.Casa 2.0 控制台：统一管理托管数据库实例、公网 TLS 端点、数据浏览器与 S3 备份策略'
                  : 'Web.Casa 2.0 Console: manage database engines, public TLS endpoints, Data Explorer, and S3 backups in one place'
              }
            />
          </div>
        </div>
      </section>

      {/* SECTION 2: Zero-Trust Public Connection Pipeline */}
      <section className="border-b border-[#15171C]/[0.07] bg-white py-20 md:py-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
          <div className="max-w-[760px]">
            <span className="font-mono text-[12px] font-semibold uppercase tracking-[0.16em] text-[#2A43CF]">
              ZERO-TRUST NETWORKING
            </span>
            <h2 className="wc-phrase edition-h2 mt-3 font-editorial text-[28px] font-normal leading-[1.12] tracking-[-0.025em] text-[#15171C] sm:text-[40px]">
              {isZh
                ? '从外部应用到数据库容器的四道零信任防线'
                : 'Four zero-trust layers between external apps and your database'}
            </h2>
            <p className="mt-3 text-[16px] leading-[1.68] text-[#454B59]">
              {isZh
                ? '无论客户端来自 Vercel、Cloudflare Workers 还是远端计算节点，Web.Casa 绝不直接放行容器原始端口。'
                : 'Whether traffic arrives from Vercel, Cloudflare Workers, or remote worker hosts, Web.Casa never exposes raw container ports directly.'}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {DBAAS_SECURITY_PIPELINE.map((item) => {
              const tone = ACCENT_HEX[item.accent];
              return (
                <div
                  key={item.step}
                  className="flex flex-col rounded-[20px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-6"
                >
                  <span
                    className="inline-flex w-fit rounded-full px-2.5 py-0.5 font-mono text-[12px] font-semibold"
                    style={{ backgroundColor: tone.soft, color: tone.main }}
                  >
                    {isZh ? `第 ${item.step} 层` : `STEP ${item.step}`}
                  </span>
                  <h3 className="mt-4 text-[17px] font-semibold tracking-[-0.015em] text-[#15171C]">
                    {item.label[locale]}
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-[1.62] text-[#454B59]">
                    {item.detail[locale]}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 3: 7-Engine Interactive Code & Full Verified Capability Matrix */}
      <section id="matrix" className="scroll-mt-24 border-b border-[#15171C]/[0.07] bg-[#F7F8FA] py-20 md:py-28">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
          <div className="max-w-[780px]">
            <span className="font-mono text-[12px] font-semibold uppercase tracking-[0.16em] text-[#0B6E44]">
              7 ENGINES · HONEST CAPABILITY MATRIX
            </span>
            <h2 className="wc-phrase edition-h2 mt-3 font-editorial text-[28px] font-normal leading-[1.12] tracking-[-0.025em] text-[#15171C] sm:text-[42px]">
              {isZh
                ? '7 大数据库引擎，按协议实事求是列出能力边界'
                : 'Seven managed engines, mapped honestly by protocol capability'}
            </h2>
            <p className="mt-3 text-[16px] leading-[1.68] text-[#454B59]">
              {isZh
                ? '每个引擎的能力都严格对照 Web.Casa 2.0 后端实现列出，不把 PostgreSQL 专属能力模糊吹嘘成全引擎通用。'
                : 'Every checkmark reflects actual backend implementation in Web.Casa 2.0 — PostgreSQL-only gateways, branching engines, and WodenBase native endpoints are clearly distinguished.'}
            </p>
          </div>

          {/* Full 7-Engine Comparison Table */}
          <div className="mt-10 overflow-hidden rounded-[22px] border border-[#15171C]/[0.09] bg-white shadow-[0_16px_42px_rgba(21,23,28,0.04)]">
            <div
              role="region"
              tabIndex={0}
              aria-label={isZh ? '7 大数据库引擎能力对比表（支持横向滚动）' : '7-engine DBaaS capability comparison table (horizontally scrollable)'}
              className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#3B5BFD]"
            >
              <table className="w-full min-w-[860px] border-collapse text-left text-[13px]">
                <caption className="sr-only">
                  {isZh
                    ? 'Web.Casa 2.0 七大托管数据库引擎在公网 TLS、S3 备份、数据浏览器、AI 只读 SQL 与 TTL 分支上的支持情况'
                    : 'Comparison of Web.Casa 2.0 capabilities across PostgreSQL, MySQL, MariaDB, Redis, Valkey, MongoDB, and WodenBase'}
                </caption>
                <thead>
                  <tr className="border-b border-[#15171C]/[0.08] bg-[#FAFBFD] text-[12px] font-semibold text-[#3A3F4B]">
                    <th scope="col" className="px-5 py-4">
                      {isZh ? '引擎与默认端口' : 'Engine & Ports'}
                    </th>
                    <th scope="col" className="px-4 py-4">
                      {isZh ? '公网强制 TLS + CIDR' : 'Public TLS + CIDR'}
                    </th>
                    <th scope="col" className="px-4 py-4">
                      {isZh ? 'S3 备份 / 恢复' : 'S3 Backup / Restore'}
                    </th>
                    <th scope="col" className="px-4 py-4">
                      {isZh ? '数据浏览器' : 'Data Explorer'}
                    </th>
                    <th scope="col" className="px-4 py-4">
                      {isZh ? 'AI 引擎只读 SQL' : 'AI Read-Only SQL'}
                    </th>
                    <th scope="col" className="px-4 py-4">
                      {isZh ? 'TTL 分支克隆' : 'TTL Branching'}
                    </th>
                    <th scope="col" className="px-5 py-4">
                      {isZh ? '引擎专属进阶能力' : 'Engine-Specific Highlights'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#15171C]/[0.06]">
                  {DBAAS_ENGINES.map((item) => (
                    <tr
                      key={item.id}
                      className={`transition-colors hover:bg-[#F7F8FA]/80 ${
                        activeEngine.id === item.id ? 'bg-[#EEF1FF]/45' : ''
                      }`}
                    >
                      <th scope="row" className="px-5 py-4 font-normal">
                        <button
                          type="button"
                          onClick={() => selectEngine(item.id)}
                          className="flex items-center gap-2.5 text-left hover:text-[#2A43CF]"
                        >
                          <img
                            src={item.iconSrc}
                            alt=""
                            width={20}
                            height={20}
                            className="h-5 w-5 shrink-0 object-contain"
                          />
                          <div>
                            <div className="font-semibold text-[#15171C]">{item.name}</div>
                            <div className="font-mono text-[11.5px] text-[#525866]">
                              {item.defaultVersion[locale]} · :{item.ports}
                            </div>
                          </div>
                        </button>
                      </th>
                      <td className="px-4 py-4">
                        {item.capabilities.publicTls ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#0B6E44]">
                            <SolarIcon name="check" size={15} className="shrink-0" />
                            <span>{item.capabilities.publicTls[locale]}</span>
                          </span>
                        ) : (
                          <span className="text-[#454B59]">
                            {isZh ? '私网 / SSH 隧道' : 'Private / SSH tunnel'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#15171C]">
                          <SolarIcon name="check" size={15} className="shrink-0 text-[#0E8754]" />
                          <span>{item.capabilities.s3Backup[locale]}</span>
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex items-center gap-1 font-medium text-[#0B6E44]">
                          <SolarIcon name="check" size={15} className="shrink-0" />
                          <span>{isZh ? '内置' : 'Built-in'}</span>
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        {item.capabilities.readonlySql ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#2A43CF]">
                            <SolarIcon name="check" size={15} className="shrink-0" />
                            <span>{item.capabilities.readonlySql[locale]}</span>
                          </span>
                        ) : (
                          <span className="text-[#525866]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        {item.capabilities.branching ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#A14006]">
                            <SolarIcon name="check" size={15} className="shrink-0" />
                            <span>{item.capabilities.branching[locale]}</span>
                          </span>
                        ) : (
                          <span className="text-[#525866]">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-[12.5px] leading-[1.55] text-[#454B59]">
                        {item.capabilities.special[locale]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Honest Deployment Topology & Release Scope Callout */}
            <div className="border-t border-[#15171C]/[0.08] bg-[#FAFBFD] px-5 py-4 text-[12.5px] leading-[1.65] text-[#454B59]">
              <p>
                <strong className="font-semibold text-[#15171C]">
                  {isZh ? '拓扑适用范围：' : 'Topology scope: '}
                </strong>
                {isZh
                  ? '公网强制 TLS 网关当前仅适用于控制面本机托管的单实例数据库（不支持纯 control-plane 无本地工作负载模式、远端 Worker 节点、HA 集群或外部导入容器）。S3 备份方面，PostgreSQL / MariaDB / Redis / MongoDB 同时支持本机与远端 Worker 节点，MySQL / Valkey / WodenBase 当前仅支持本机单实例。'
                  : 'Public TLS gateways currently apply to control-plane local standalone databases (remote worker nodes, HA clusters, externally imported containers, and control-plane-only profiles without local workloads are excluded). S3 backups support both local and worker nodes for PostgreSQL, MariaDB, Redis, and MongoDB, while MySQL, Valkey, and WodenBase currently back up standalone local instances.'}
              </p>
              <p className="mt-1.5">
                <strong className="font-semibold text-[#15171C]">
                  {isZh ? '版本发布状态：' : 'Release availability: '}
                </strong>
                {isZh
                  ? `当前发行标签 ${SITE_META.releaseTag} 已包含 PostgreSQL / MariaDB / Redis / MongoDB 托管与 PG/MariaDB/Redis 公网 TLS、PgDog、分支克隆、PostgREST 及 Edge HTTP SQL；MySQL / Valkey 全栈对齐与 WodenBase 1.1.3 已合入 v2 分支，随下一版 v2.0.0-rc 发布。`
                  : `The latest tagged release (${SITE_META.releaseTag}) ships PostgreSQL, MariaDB, Redis, and MongoDB with PG/MariaDB/Redis Public TLS, PgDog, branching, PostgREST, and Edge HTTP SQL; full MySQL/Valkey DBaaS parity and WodenBase 1.1.3 are on the v2 branch for the next v2.0.0-rc release.`}
              </p>
            </div>
          </div>

          {/* Interactive Connection & CLI Snippet Switcher */}
          <div className="mt-8 overflow-hidden rounded-[22px] border border-[#15171C]/12 bg-[#15171C] text-white shadow-[0_24px_60px_rgba(21,23,28,0.16)]">
            <div className="flex flex-col justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center">
              <div
                role="tablist"
                aria-orientation="horizontal"
                aria-label={isZh ? '切换数据库引擎连接示例' : 'Switch engine connection snippet'}
                className="flex items-center gap-1.5 overflow-x-auto py-1"
              >
                {DBAAS_ENGINES.map((item, idx) => {
                  const selected = item.id === activeEngine.id;
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        tabRefs.current[item.id] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`landing-dbaas-tab-${item.id}`}
                      tabIndex={selected ? 0 : -1}
                      aria-selected={selected}
                      aria-controls={selected ? LANDING_TABPANEL_ID : undefined}
                      onClick={() => selectEngine(item.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8EA2FF] ${
                        selected
                          ? 'bg-white text-[#15171C]'
                          : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12] hover:text-white'
                      }`}
                    >
                      <img
                        src={item.iconSrc}
                        alt=""
                        width={15}
                        height={15}
                        className={`h-[15px] w-[15px] shrink-0 object-contain ${
                          selected ? '' : 'rounded-[3px] bg-white p-[1px]'
                        }`}
                      />
                      <span>{item.name}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleCopySnippet}
                className="inline-flex shrink-0 self-start items-center gap-1.5 rounded-[9px] border border-white/15 bg-white/10 px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-white/20 lg:self-auto"
              >
                <SolarIcon name={isCopied ? 'check' : 'copy'} size={14} />
                <span>{isCopied ? (isZh ? '已复制命令' : 'Copied') : isZh ? '复制示例' : 'Copy snippet'}</span>
              </button>
            </div>

            <div
              role="tabpanel"
              id={LANDING_TABPANEL_ID}
              aria-labelledby={`landing-dbaas-tab-${activeEngine.id}`}
              className="grid grid-cols-1 gap-6 p-5 sm:p-7 lg:grid-cols-12"
            >
              <div className="lg:col-span-5">
                <div className="font-mono text-[12px] text-[#9AB0FF]">
                  {activeEngine.name} · {activeEngine.defaultVersion[locale]}
                </div>
                <h3 className="mt-1.5 text-[19px] font-semibold text-white">
                  {activeEngine.codeTitle[locale]}
                </h3>
                <p className="mt-2.5 text-[13.5px] leading-[1.65] text-zinc-300">
                  {activeEngine.tagline[locale]}
                </p>
                <ul className="mt-4 space-y-2 text-[13px] leading-[1.6] text-zinc-200">
                  {activeEngine.highlights[locale].map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2">
                      <SolarIcon name="check" size={15} className="mt-0.5 shrink-0 text-[#3DBB85]" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[14px] border border-white/10 bg-[#0D0F14] p-4 sm:p-5 lg:col-span-7">
                <HighlightedCode
                  code={activeEngine.codeSnippet}
                  variant="dark"
                  ariaLabel={activeEngine.codeTitle[locale]}
                  className="text-[12.5px]"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Four Deep DBaaS Architectural Pillars */}
      <section className="border-b border-[#15171C]/[0.07] bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
          <div className="max-w-[760px]">
            <h2 className="wc-phrase edition-h2 font-editorial text-[28px] font-normal leading-[1.12] tracking-[-0.025em] text-[#15171C] sm:text-[42px]">
              {isZh
                ? '四大自托管 DBaaS 工程支柱'
                : 'Four engineering pillars built for real production databases'}
            </h2>
            <p className="mt-3 text-[16px] leading-[1.68] text-[#454B59]">
              {isZh
                ? '每一项 Sidecar 与网关都经过内存硬上限、最小权限与失败关闭（Fail-Closed）约束，适配从 2 GB 小主机到多机集群。'
                : 'Every sidecar and gateway ships with hard memory caps, least-privilege roles, and fail-closed defaults designed for 2 GB VPS hosts up to multi-server fleets.'}
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {DBAAS_PILLARS.map((pillar) => {
              const tone = ACCENT_HEX[pillar.accent];
              return (
                <div
                  key={pillar.badge.en}
                  className="flex flex-col rounded-[22px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-6 sm:p-8"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
                      style={{ backgroundColor: tone.soft, color: tone.main }}
                    >
                      <SolarIcon name={pillar.icon} size={19} />
                    </span>
                    <span
                      className="font-mono text-[12px] font-semibold tracking-[0.12em]"
                      style={{ color: tone.main }}
                    >
                      {pillar.badge[locale]}
                    </span>
                  </div>
                  <h3 className="mt-4 font-editorial text-[23px] leading-[1.25] text-[#15171C] sm:text-[26px]">
                    {pillar.title[locale]}
                  </h3>
                  <p className="mt-3 text-[14.5px] leading-[1.68] text-[#454B59]">
                    {pillar.body[locale]}
                  </p>
                  <ul className="mt-5 space-y-2.5 border-t border-[#15171C]/[0.07] pt-5 text-[13.5px] leading-[1.6] text-[#15171C]">
                    {pillar.bullets[locale].map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <SolarIcon name="check" size={16} className="mt-0.5 shrink-0 text-[#0E8754]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 5: DBaaS FAQ */}
      <section id="faq" className="border-b border-[#15171C]/[0.07] bg-[#F7F8FA] py-20 md:py-24">
        <div className="mx-auto max-w-[880px] px-4 sm:px-8">
          <h2 className="wc-phrase edition-h2 text-center font-editorial text-[28px] font-normal tracking-[-0.025em] text-[#15171C] sm:text-[40px]">
            {isZh ? '关于自托管 DBaaS 的常见问题' : 'Frequently asked questions about Self-Hosted DBaaS'}
          </h2>

          <div className="mt-10 divide-y divide-[#15171C]/[0.08] rounded-[20px] border border-[#15171C]/[0.08] bg-white px-5 sm:px-7">
            {DBAAS_FAQ[locale].map((item, idx) => {
              const isOpen = openFaq === idx;
              const btnId = `dbaas-faq-btn-${idx}`;
              const panelId = `dbaas-faq-panel-${idx}`;
              return (
                <div key={item.q} className="py-5">
                  <h3 className="m-0">
                    <button
                      id={btnId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={isOpen ? panelId : undefined}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 text-left"
                    >
                      <span className="text-[16px] font-medium text-[#15171C] sm:text-[17px]">
                        {item.q}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#15171C]/12 text-[16px] text-[#525866] transition-transform duration-300 ${
                          isOpen ? 'rotate-45 bg-[#15171C] text-white' : 'bg-white'
                        }`}
                      >
                        +
                      </span>
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={btnId}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pt-3 pr-8 text-[14.5px] leading-[1.72] text-[#454B59]">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 6: Related Deep-Dive Guides */}
      <section className="bg-white py-20 md:py-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
          <h2 className="edition-h2 font-editorial text-[26px] font-normal tracking-[-0.02em] text-[#15171C] sm:text-[34px]">
            {isZh ? '继续深入阅读 DBaaS 文档与架构' : 'Continue into DBaaS docs & architecture'}
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {relatedDocs.map((card) => (
              <a
                key={card.href}
                href={card.href}
                className="group flex flex-col justify-between rounded-[18px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-5 transition-all hover:-translate-y-0.5 hover:border-[#3B5BFD]/35 hover:bg-white hover:shadow-[0_14px_30px_rgba(21,23,28,0.05)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white text-[#2A43CF] shadow-2xs ring-1 ring-[#15171C]/[0.06]">
                      <SolarIcon name={card.icon} size={18} />
                    </span>
                    <SolarIcon
                      name="arrowUpRight"
                      size={15}
                      className="text-[#525866] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#2A43CF]"
                    />
                  </div>
                  <h3 className="mt-4 text-[15.5px] font-semibold text-[#15171C] group-hover:text-[#2A43CF]">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-[1.6] text-[#454B59]">{card.desc}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>
    </AtelierShell>
  );
}
