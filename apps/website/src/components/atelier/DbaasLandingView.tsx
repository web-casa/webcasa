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
        ['7 大引擎', 'PG / MySQL / MariaDB 等原生托管', '#0E8754'],
        ['128 MiB', 'PgDog 隔离连接池内存硬上限', '#2A43CF'],
        ['15m – 30d', '流式分支自动过期回收 TTL', '#C2500A'],
        ['0 裸露端口', '默认私网，公网必经 TLS + CIDR', '#D6336C'],
      ]
    : [
        ['7 engines', 'PG, MySQL, MariaDB & 4 more managed', '#0E8754'],
        ['128 MiB', 'hard RAM cap for PgDog pooling', '#2A43CF'],
        ['15m – 30d', 'auto-reaping TTL for branches', '#C2500A'],
        ['0 raw ports', 'private default; TLS + CIDR public', '#D6336C'],
      ];

  const relatedDocs = isZh
    ? [
        {
          title: '自托管 DBaaS 完整配置指南',
          desc: '公网强制 TLS、PgDog、灰云域名、分支克隆与只读 SQL 全流程。',
          href: '/zh/docs/databases/public-dbaas-and-branching/',
          icon: 'database' as const,
        },
        {
          title: '7 引擎供给与配额参考',
          desc: '各引擎默认预设版本、端口、容器配额与私网环境变量关联。',
          href: '/zh/docs/databases/provisioning/',
          icon: 'bolt' as const,
        },
        {
          title: 'S3 定时备份与向导式恢复',
          desc: '配置 S3 / R2 / MinIO 四步预检、Protect 锁定与恢复演练。',
          href: '/zh/docs/databases/s3-backups-restore/',
          icon: 'history' as const,
        },
        {
          title: '托管数据库架构拆解',
          desc: '私网桥接、host.docker.internal 注入与 AES-256-GCM 凭据加密。',
          href: '/zh/features/managed-databases/',
          icon: 'shieldCheck' as const,
        },
      ]
    : [
        {
          title: 'Self-Hosted DBaaS Setup Guide',
          desc: 'Public TLS, PgDog, DNS-Only hostnames, TTL branches & read-only SQL.',
          href: '/en/docs/databases/public-dbaas-and-branching/',
          icon: 'database' as const,
        },
        {
          title: '7-Engine Provisioning Reference',
          desc: 'Console version presets, ports, resource limits & private app linking.',
          href: '/en/docs/databases/provisioning/',
          icon: 'bolt' as const,
        },
        {
          title: 'S3 Backups & Guided Restore',
          desc: 'AWS S3, R2 & MinIO 4-step preflights, Protect locks & restore drills.',
          href: '/en/docs/databases/s3-backups-restore/',
          icon: 'history' as const,
        },
        {
          title: 'Managed Databases Architecture',
          desc: 'Private bridges, AES-256-GCM credential storage & runtime isolation.',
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
            className="flex flex-wrap items-center gap-2 text-[14px] text-[#525866]"
          >
            <a href={`/${locale}/`} className="hover:text-[#15171C]">
              {isZh ? '首页' : 'Home'}
            </a>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[#15171C]">
              {isZh ? '自托管 DBaaS' : 'Self-Hosted DBaaS'}
            </span>
          </nav>

          <div className="mt-7 max-w-[820px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#0E8754]/25 bg-white/90 px-3.5 py-1.5 font-mono text-[13px] font-semibold text-[#0B6E44] shadow-2xs">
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

            <p className="mt-5 max-w-[58ch] text-[17px] leading-[1.7] text-[#454B59] sm:text-[18px]">
              {isZh
                ? '告别按量计费的云数据库账单，也绝不把数据库端口裸露到公网。一台 2 GB+ Linux 主机即可运行强制 TLS 网关、PgDog 连接池、TTL 分支克隆与全引擎 S3 备份。'
                : 'Skip per-GB cloud database bills without exposing raw database ports. Turn any 2 GB+ Linux host into a zero-trust DBaaS with mandatory public TLS, PgDog pooling, TTL branching, and S3 backups.'}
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
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 py-3 text-[15px] font-medium text-[#2A43CF] hover:underline"
              >
                <span>{isZh ? '阅读 DBaaS 文档' : 'Read DBaaS Docs'}</span>
                <SolarIcon name="arrowUpRight" size={14} />
              </a>
            </div>
          </div>

          {/* Key Proof Figures — uniform single-line descriptions */}
          <dl className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {heroStats.map(([value, label, color]) => (
              <div
                key={value}
                className="flex flex-col-reverse justify-end gap-1.5 rounded-[18px] border border-[#15171C]/[0.08] bg-white/95 px-5 py-5 shadow-[0_8px_24px_rgba(21,23,28,0.04)]"
              >
                <dt className="text-[14px] leading-[1.5] text-[#454B59]">{label}</dt>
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
          <div className="max-w-[740px]">
            <h2 className="wc-phrase edition-h2 font-editorial text-[28px] font-normal leading-[1.14] tracking-[-0.025em] text-[#15171C] sm:text-[40px]">
              {isZh
                ? '从外部应用到数据库容器的四道零信任防线'
                : 'Four zero-trust layers between external apps and your database'}
            </h2>
            <p className="mt-3 text-[16px] leading-[1.68] text-[#454B59]">
              {isZh
                ? '无论客户端来自 Vercel、Cloudflare Workers 还是远端节点，Web.Casa 绝不直接放行容器原始端口。'
                : 'Whether traffic arrives from Vercel, Cloudflare Workers, or remote hosts, Web.Casa never exposes raw container ports.'}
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
                    className="inline-flex w-fit rounded-full px-3 py-0.5 font-mono text-[12.5px] font-semibold"
                    style={{ backgroundColor: tone.soft, color: tone.main }}
                  >
                    {isZh ? `第 ${item.step} 层` : `STEP ${item.step}`}
                  </span>
                  <h3 className="mt-4 text-[17.5px] font-semibold tracking-[-0.015em] text-[#15171C]">
                    {item.label[locale]}
                  </h3>
                  <p className="mt-2.5 text-[14.5px] leading-[1.65] text-[#454B59]">
                    {item.detail[locale]}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 3: 7-Engine Capability Matrix (Desktop 6-Col No-Wrap Table + Mobile Card List) & Interactive Code Switcher */}
      <section id="matrix" className="scroll-mt-24 border-b border-[#15171C]/[0.07] bg-[#F7F8FA] py-20 md:py-28">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
          <div className="max-w-[760px]">
            <h2 className="wc-phrase edition-h2 font-editorial text-[28px] font-normal leading-[1.14] tracking-[-0.025em] text-[#15171C] sm:text-[42px]">
              {isZh
                ? '7 大数据库引擎，按协议实事求是列出能力边界'
                : 'Seven managed engines, mapped honestly by protocol'}
            </h2>
            <p className="mt-3 text-[16px] leading-[1.68] text-[#454B59]">
              {isZh
                ? '点击任意引擎名称即可在下方查看专属进阶能力、默认版本与连接示例。'
                : 'Select any engine name to inspect its version presets, exclusive capabilities, and connection snippet below.'}
            </p>
          </div>

          {/* Desktop 6-Column Crisp Single-Line Table (xl and above — zero horizontal overflow) */}
          <div className="mt-10 hidden overflow-hidden rounded-[22px] border border-[#15171C]/[0.09] bg-white shadow-[0_16px_42px_rgba(21,23,28,0.04)] xl:block">
            <div
              role="region"
              tabIndex={0}
              aria-label={isZh ? '7 大数据库引擎能力对比表' : '7-engine DBaaS capability comparison table'}
              className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#3B5BFD]"
            >
              <table className="w-full border-collapse text-left text-[14px]">
                <caption className="sr-only">
                  {isZh
                    ? 'Web.Casa 2.0 七大托管数据库引擎在公网 TLS、S3 备份、数据浏览器、AI 只读 SQL 与 TTL 分支上的支持情况'
                    : 'Comparison of Web.Casa 2.0 capabilities across PostgreSQL, MySQL, MariaDB, Redis, Valkey, MongoDB, and WodenBase'}
                </caption>
                <thead>
                  <tr className="border-b border-[#15171C]/[0.08] bg-[#FAFBFD] text-[13px] font-semibold text-[#3A3F4B]">
                    <th scope="col" className="whitespace-nowrap px-6 py-4">
                      {isZh ? '引擎与端口' : 'Engine & Port'}
                    </th>
                    <th scope="col" className="whitespace-nowrap px-5 py-4">
                      {isZh ? '公网强制 TLS' : 'Public TLS'}
                    </th>
                    <th scope="col" className="whitespace-nowrap px-5 py-4">
                      {isZh ? 'S3 备份 / 恢复' : 'S3 Backups'}
                    </th>
                    <th scope="col" className="whitespace-nowrap px-5 py-4">
                      {isZh ? '数据浏览器' : 'Data Explorer'}
                    </th>
                    <th scope="col" className="whitespace-nowrap px-5 py-4">
                      {isZh ? 'AI 只读 SQL' : 'AI Read-Only'}
                    </th>
                    <th scope="col" className="whitespace-nowrap px-6 py-4">
                      {isZh ? 'TTL 分支克隆' : 'TTL Branching'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#15171C]/[0.06]">
                  {DBAAS_ENGINES.map((item) => {
                    const isActive = activeEngine.id === item.id;
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isActive ? 'bg-[#EEF1FF]/70' : 'hover:bg-[#F7F8FA]'
                        }`}
                      >
                        <th scope="row" className="whitespace-nowrap px-6 py-4 font-normal">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => selectEngine(item.id)}
                              className="group flex items-center gap-3 text-left"
                            >
                              <img
                                src={item.iconSrc}
                                alt=""
                                width={22}
                                height={22}
                                className="h-[22px] w-[22px] shrink-0 object-contain"
                              />
                              <span className="text-[15px] font-semibold text-[#15171C] group-hover:text-[#2A43CF]">
                                {item.name}
                              </span>
                              <span className="rounded-md bg-[#ECEEF4] px-2 py-0.5 font-mono text-[12.5px] text-[#3A3F4B]">
                                v{item.shortVersion} · :{item.ports}
                              </span>
                            </button>
                            {item.id === 'wodenbase' && (
                              <a
                                href={`/${locale}/dbaas/wodenbase/`}
                                className="rounded-full bg-[#FFEBDD] px-2 py-0.5 text-[12px] font-semibold text-[#A14006] transition-colors hover:bg-[#FFD9BD]"
                              >
                                {isZh ? '专题 →' : 'Guide →'}
                              </a>
                            )}
                          </div>
                        </th>
                        <td className="whitespace-nowrap px-5 py-4">
                          {item.capabilities.publicTlsShort ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0F4E9] px-2.5 py-1 text-[13px] font-semibold text-[#0B6E44]">
                              <SolarIcon name="check" size={14} className="shrink-0" />
                              <span>{item.capabilities.publicTlsShort[locale]}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-[#ECEEF4] px-2.5 py-1 text-[13px] font-medium text-[#454B59]">
                              {isZh ? '仅私网 / SSH' : 'Private / SSH'}
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 font-medium text-[#15171C]">
                          <span className="inline-flex items-center gap-1.5">
                            <SolarIcon name="check" size={15} className="shrink-0 text-[#0E8754]" />
                            <span>{item.capabilities.s3BackupShort[locale]}</span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#0B6E44]">
                            <SolarIcon name="check" size={15} className="shrink-0" />
                            <span>{isZh ? '内置' : 'Built-in'}</span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          {item.capabilities.readonlySqlShort ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6EBFF] px-2.5 py-1 text-[13px] font-semibold text-[#2A43CF]">
                              <SolarIcon name="check" size={14} className="shrink-0" />
                              <span>{item.capabilities.readonlySqlShort[locale]}</span>
                            </span>
                          ) : (
                            <span className="text-[#525866]">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          {item.capabilities.branchingShort ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFEBDD] px-2.5 py-1 text-[13px] font-semibold text-[#A14006]">
                              <SolarIcon name="check" size={14} className="shrink-0" />
                              <span>{item.capabilities.branchingShort[locale]}</span>
                            </span>
                          ) : (
                            <span className="text-[#525866]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Concise, Readable Scope & Release Notes */}
            <div className="space-y-1.5 border-t border-[#15171C]/[0.08] bg-[#FAFBFD] px-6 py-4 text-[13.5px] leading-[1.6] text-[#454B59]">
              <p>
                <strong className="font-semibold text-[#15171C]">
                  {isZh ? '拓扑适用范围：' : 'Topology scope: '}
                </strong>
                {isZh
                  ? '公网强制 TLS 限控制面本机单实例（不含远端 Worker / HA 集群 / 导入容器）；MySQL、Valkey 与 WodenBase 的 S3 备份目前限本机单实例，其余 4 引擎同时支持 Worker 节点。'
                  : 'Public TLS applies to control-plane local standalone instances (excludes workers, HA clusters & imports). MySQL, Valkey & WodenBase S3 backups are standalone local; PG, MariaDB, Redis & MongoDB also support workers.'}
              </p>
              <p>
                <strong className="font-semibold text-[#15171C]">
                  {isZh ? '版本发布状态：' : 'Release availability: '}
                </strong>
                {isZh
                  ? `${SITE_META.releaseTag} 已包含 PG / MariaDB / Redis / MongoDB；MySQL、Valkey 全栈对齐与 WodenBase 1.1.3 已合入 v2 分支，随下一版 v2.0.0-rc 发布。`
                  : `${SITE_META.releaseTag} ships PG, MariaDB, Redis & MongoDB; full MySQL/Valkey parity and WodenBase 1.1.3 are on the v2 branch for the next v2.0.0-rc release.`}
              </p>
            </div>
          </div>

          {/* Mobile & Tablet Clean Card Grid (< xl) — zero cramped table scrolling & valid HTML */}
          <div className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:hidden">
            {DBAAS_ENGINES.map((item, idx) => {
              const isActive = activeEngine.id === item.id;
              const isLastOdd =
                idx === DBAAS_ENGINES.length - 1 && DBAAS_ENGINES.length % 2 === 1;
              return (
                <div
                  key={item.id}
                  role="group"
                  aria-label={item.name}
                  className={`flex flex-col rounded-[18px] border p-4 text-left transition-all ${
                    isLastOdd ? 'sm:col-span-2' : ''
                  } ${
                    isActive
                      ? 'border-[#3B5BFD] bg-white shadow-[0_12px_28px_rgba(59,91,253,0.12)]'
                      : 'border-[#15171C]/[0.09] bg-white hover:border-[#15171C]/25'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      aria-pressed={isActive}
                      aria-controls={LANDING_TABPANEL_ID}
                      onClick={() => selectEngine(item.id)}
                      className="group flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B5BFD]"
                    >
                      <img src={item.iconSrc} alt="" width={22} height={22} className="h-[22px] w-[22px] shrink-0 object-contain" />
                      <span className="text-[16px] font-semibold text-[#15171C] group-hover:text-[#2A43CF]">
                        {item.name}
                      </span>
                    </button>
                    <div className="flex items-center gap-2">
                      {item.id === 'wodenbase' && (
                        <a
                          href={`/${locale}/dbaas/wodenbase/`}
                          className="rounded-full bg-[#FFEBDD] px-2.5 py-0.5 text-[12px] font-semibold text-[#A14006] transition-colors hover:bg-[#FFD9BD]"
                        >
                          {isZh ? '专题 →' : 'Guide →'}
                        </a>
                      )}
                      <span className="rounded-md bg-[#ECEEF4] px-2 py-0.5 font-mono text-[12.5px] text-[#3A3F4B]">
                        v{item.shortVersion} · :{item.ports}
                      </span>
                    </div>
                  </div>

                  <dl
                    className={`mt-3.5 grid grid-cols-2 gap-2 text-[13.5px] ${
                      isLastOdd ? 'sm:grid-cols-4' : ''
                    }`}
                  >
                    <div className="rounded-[10px] bg-[#F7F8FA] px-3 py-2">
                      <dt className="text-[12px] text-[#525866]">{isZh ? '公网 TLS' : 'Public TLS'}</dt>
                      <dd className="mt-0.5 font-semibold text-[#15171C]">
                        {item.capabilities.publicTlsShort
                          ? item.capabilities.publicTlsShort[locale]
                          : isZh
                            ? '仅私网 / SSH'
                            : 'Private / SSH'}
                      </dd>
                    </div>
                    <div className="rounded-[10px] bg-[#F7F8FA] px-3 py-2">
                      <dt className="text-[12px] text-[#525866]">{isZh ? 'S3 备份' : 'S3 Backups'}</dt>
                      <dd className="mt-0.5 font-semibold text-[#15171C]">{item.capabilities.s3BackupShort[locale]}</dd>
                    </div>
                    <div className="rounded-[10px] bg-[#F7F8FA] px-3 py-2">
                      <dt className="text-[12px] text-[#525866]">{isZh ? 'AI 只读 SQL' : 'AI Read-Only'}</dt>
                      <dd className="mt-0.5 font-semibold text-[#15171C]">
                        {item.capabilities.readonlySqlShort ? item.capabilities.readonlySqlShort[locale] : '—'}
                      </dd>
                    </div>
                    <div className="rounded-[10px] bg-[#F7F8FA] px-3 py-2">
                      <dt className="text-[12px] text-[#525866]">{isZh ? 'TTL 分支' : 'TTL Branching'}</dt>
                      <dd className="mt-0.5 font-semibold text-[#15171C]">
                        {item.capabilities.branchingShort ? item.capabilities.branchingShort[locale] : '—'}
                      </dd>
                    </div>
                  </dl>
                </div>
              );
            })}

            <div className="space-y-1.5 rounded-[16px] border border-[#15171C]/[0.08] bg-white px-4 py-3.5 text-[13.5px] leading-[1.6] text-[#454B59] sm:col-span-2">
              <p>
                <strong className="font-semibold text-[#15171C]">
                  {isZh ? '拓扑适用范围：' : 'Topology scope: '}
                </strong>
                {isZh
                  ? '公网强制 TLS 限控制面本机单实例；MySQL / Valkey / WodenBase 备份限本机单实例。'
                  : 'Public TLS applies to control-plane local standalone instances; MySQL/Valkey/WodenBase backups are local standalone.'}
              </p>
              <p>
                <strong className="font-semibold text-[#15171C]">
                  {isZh ? '版本状态：' : 'Release: '}
                </strong>
                {isZh
                  ? `${SITE_META.releaseTag} 含 PG / MariaDB / Redis / MongoDB；MySQL / Valkey 对齐与 WodenBase 位于 v2 分支待下个 rc 发布。`
                  : `${SITE_META.releaseTag} ships PG/MariaDB/Redis/MongoDB; MySQL/Valkey parity & WodenBase are on v2 for the next rc.`}
              </p>
            </div>
          </div>

          {/* Interactive Engine Detail & Connection Snippet Switcher */}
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
                      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] px-3.5 py-2 text-[13.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8EA2FF] ${
                        selected
                          ? 'bg-white text-[#15171C]'
                          : 'bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12] hover:text-white'
                      }`}
                    >
                      <img
                        src={item.iconSrc}
                        alt=""
                        width={16}
                        height={16}
                        className={`h-4 w-4 shrink-0 object-contain ${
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
                className="inline-flex shrink-0 self-start items-center gap-1.5 rounded-[9px] border border-white/15 bg-white/10 px-3.5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-white/20 lg:self-auto"
              >
                <SolarIcon name={isCopied ? 'check' : 'copy'} size={14} />
                <span aria-live="polite">
                  {isCopied ? (isZh ? '已复制命令' : 'Copied') : isZh ? '复制示例' : 'Copy snippet'}
                </span>
              </button>
            </div>

            <div
              role="tabpanel"
              id={LANDING_TABPANEL_ID}
              aria-labelledby={`landing-dbaas-tab-${activeEngine.id}`}
              className="grid grid-cols-1 items-start gap-6 p-5 sm:p-8 lg:grid-cols-12"
            >
              <div className="lg:col-span-5">
                <div className="font-mono text-[13px] text-[#9AB0FF]">
                  {activeEngine.name} · {activeEngine.defaultVersion[locale]}
                </div>
                <h3 className="mt-2 text-[20px] font-semibold leading-[1.3] text-white">
                  {activeEngine.codeTitle[locale]}
                </h3>
                <p className="mt-2.5 text-[14.5px] leading-[1.68] text-zinc-300">
                  {activeEngine.capabilities.special[locale]}
                </p>
                <ul className="mt-4 space-y-2.5 text-[14px] leading-[1.6] text-zinc-200">
                  {activeEngine.highlights[locale].map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2">
                      <SolarIcon name="check" size={16} className="mt-0.5 shrink-0 text-[#3DBB85]" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
                {activeEngine.id === 'wodenbase' && (
                  <a
                    href={`/${locale}/dbaas/wodenbase/`}
                    className="mt-5 inline-flex items-center gap-1.5 rounded-[9px] border border-white/15 bg-white/10 px-3.5 py-2 text-[13.5px] font-medium text-white transition-colors hover:bg-white/20"
                  >
                    <span>{isZh ? '查看 WodenBase 独立专题页' : 'Explore WodenBase dedicated page'}</span>
                    <SolarIcon name="arrowRight" size={14} className="text-[#9AB0FF]" />
                  </a>
                )}
              </div>

              <div className="rounded-[14px] border border-white/10 bg-[#0D0F14] p-5 sm:p-6 lg:col-span-7">
                <HighlightedCode
                  code={activeEngine.codeSnippet}
                  variant="dark"
                  ariaLabel={activeEngine.codeTitle[locale]}
                  className="text-[13px]"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Four Deep DBaaS Architectural Pillars */}
      <section className="border-b border-[#15171C]/[0.07] bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
          <div className="max-w-[740px]">
            <h2 className="wc-phrase edition-h2 font-editorial text-[28px] font-normal leading-[1.14] tracking-[-0.025em] text-[#15171C] sm:text-[42px]">
              {isZh
                ? '四大自托管 DBaaS 工程支柱'
                : 'Four engineering pillars built for production databases'}
            </h2>
            <p className="mt-3 text-[16px] leading-[1.68] text-[#454B59]">
              {isZh
                ? '每项 Sidecar 与网关均内置内存上限、最小权限与 Fail-Closed 默认策略，适配 2 GB 小主机到多机集群。'
                : 'Every sidecar and gateway ships with hard memory caps, least-privilege roles, and fail-closed defaults.'}
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {DBAAS_PILLARS.map((pillar) => {
              const tone = ACCENT_HEX[pillar.accent];
              return (
                <div
                  key={pillar.badge.en}
                  className="flex flex-col rounded-[22px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-7 sm:p-8"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
                      style={{ backgroundColor: tone.soft, color: tone.main }}
                    >
                      <SolarIcon name={pillar.icon} size={19} />
                    </span>
                    <span
                      className="font-mono text-[12.5px] font-semibold tracking-[0.1em]"
                      style={{ color: tone.main }}
                    >
                      {pillar.badge[locale]}
                    </span>
                  </div>
                  <h3 className="mt-4 font-editorial text-[24px] leading-[1.26] text-[#15171C] sm:text-[26px]">
                    {pillar.title[locale]}
                  </h3>
                  <p className="mt-3 text-[15px] leading-[1.7] text-[#454B59]">
                    {pillar.body[locale]}
                  </p>
                  <ul className="mt-5 space-y-2.5 border-t border-[#15171C]/[0.07] pt-5 text-[14.5px] leading-[1.62] text-[#15171C]">
                    {pillar.bullets[locale].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <SolarIcon name="check" size={16} className="mt-1 shrink-0 text-[#0E8754]" />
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

          <div className="mt-10 divide-y divide-[#15171C]/[0.08] rounded-[20px] border border-[#15171C]/[0.08] bg-white px-6 sm:px-8">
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
                      <span className="text-[16.5px] font-medium text-[#15171C] sm:text-[17.5px]">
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
                        <p className="pt-3.5 pr-8 text-[15px] leading-[1.75] text-[#454B59]">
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
                className="group flex flex-col justify-between rounded-[18px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-6 transition-all hover:-translate-y-0.5 hover:border-[#3B5BFD]/35 hover:bg-white hover:shadow-[0_14px_30px_rgba(21,23,28,0.05)]"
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
                  <h3 className="mt-4 text-[16px] font-semibold text-[#15171C] group-hover:text-[#2A43CF]">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-[1.6] text-[#454B59]">{card.desc}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>
    </AtelierShell>
  );
}
