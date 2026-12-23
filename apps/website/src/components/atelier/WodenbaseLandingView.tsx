// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  WODENBASE_ACCOUNTS,
  WODENBASE_BACKUP_STEPS,
  WODENBASE_COMPARE_ROWS,
  WODENBASE_FAQ,
  WODENBASE_SCENARIOS,
  WODENBASE_VOLUMES,
  type WodenbaseScenarioId,
} from '@/data/wodenbase-data';
import { SITE_META, type Locale } from '@/data/site-content';
import { AtelierShell } from './AtelierChrome';
import {
  resolveTablistKeyNextIndex,
  shouldApplyCopyConfirmation,
} from './dbaas-tablist';
import { HighlightedCode } from './HighlightedCode';
import { SolarIcon } from './SolarIcons';

const TABPANEL_ID = 'wodenbase-scenario-tabpanel';

export function WodenbaseLandingView({
  locale,
  currentPath,
}: {
  locale: Locale;
  currentPath: string;
}) {
  const isZh = locale === 'zh';
  const [activeId, setActiveId] = useState<WodenbaseScenarioId>('mysql-tls');
  const [copiedId, setCopiedId] = useState<WodenbaseScenarioId | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const activeIdRef = useRef<WodenbaseScenarioId>(activeId);
  const copyTimerRef = useRef<number | null>(null);
  const tabRefs = useRef<Partial<Record<WodenbaseScenarioId, HTMLButtonElement | null>>>({});

  activeIdRef.current = activeId;

  const activeScenario =
    WODENBASE_SCENARIOS.find((item) => item.id === activeId) ?? WODENBASE_SCENARIOS[0];
  const isCopied = copiedId === activeScenario.id;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const selectScenario = (nextId: WodenbaseScenarioId, moveFocus = false) => {
    activeIdRef.current = nextId;
    setActiveId(nextId);
    setCopiedId(null);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    if (moveFocus) {
      tabRefs.current[nextId]?.focus();
    }
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const nextIndex = resolveTablistKeyNextIndex(event.key, index, WODENBASE_SCENARIOS.length);
    if (nextIndex === null) return;
    event.preventDefault();
    const nextItem = WODENBASE_SCENARIOS[nextIndex];
    if (nextItem) {
      selectScenario(nextItem.id, true);
    }
  };

  const handleCopy = async () => {
    if (!navigator.clipboard?.writeText) return;
    const targetId = activeScenario.id;
    const snippet = activeScenario.codeSnippet;
    try {
      await navigator.clipboard.writeText(snippet);
      if (!shouldApplyCopyConfirmation(targetId, activeIdRef.current)) return;
      setCopiedId(targetId);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId((prev) => (prev === targetId ? null : prev));
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      if (shouldApplyCopyConfirmation(targetId, activeIdRef.current)) {
        setCopiedId(null);
      }
    }
  };

  return (
    <AtelierShell locale={locale} currentPath={currentPath}>
      <div className="bg-white text-[#15171C]">
        {/* SECTION 1: Hero & Asymmetric Pastel Bento Showcase */}
        <section className="border-b border-[#15171C]/[0.07] pt-10 pb-20 md:pt-14 md:pb-24">
          <div className="mx-auto max-w-[1220px] px-4 sm:px-8">
            <nav
              aria-label={isZh ? '面包屑导航' : 'Breadcrumb'}
              className="flex flex-wrap items-center gap-2 text-[14px] text-[#525866]"
            >
              <a href={`/${locale}/`} className="hover:text-[#15171C]">
                {isZh ? '首页' : 'Home'}
              </a>
              <span aria-hidden="true">/</span>
              <a href={`/${locale}/dbaas/`} className="hover:text-[#15171C]">
                {isZh ? '自托管 DBaaS' : 'Self-Hosted DBaaS'}
              </a>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-[#15171C]">WodenBase</span>
            </nav>

            <div className="mt-6 max-w-[920px]">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FFEBDD] px-3.5 py-1.5 text-[13.5px] font-semibold text-[#A14006]">
                <img
                  src="/icons/wodenbase.svg"
                  alt=""
                  width={18}
                  height={18}
                  className="h-[18px] w-[18px] object-contain"
                />
                <span>WodenBase 1.1.3</span>
              </div>

              <h1
                className={`mt-5 font-editorial font-normal leading-[1.1] tracking-[-0.03em] text-[#15171C] ${
                  isZh
                    ? 'text-[34px] sm:text-[48px] lg:text-[54px]'
                    : 'text-[38px] sm:text-[54px] lg:text-[60px]'
                }`}
              >
                {isZh ? (
                  <>
                    像 MySQL 一样好连，
                    <br className="hidden sm:inline" />
                    自带隔离、备份与可选 REST/MCP
                  </>
                ) : (
                  'Speaks MySQL, ships isolated with native S3 & opt-in REST/MCP'
                )}
              </h1>

              <p className="mt-4 max-w-[58ch] text-[17px] leading-[1.7] text-[#454B59]">
                {isZh
                  ? '在 Web.Casa 2.0 中一键拉起多架构 WodenBase，自动配齐四账号隔离、三独立卷、内存水位与强制 STARTTLS 网关。'
                  : 'Spin up multi-arch WodenBase inside Web.Casa 2.0 with four isolated accounts, three non-root volumes, bounded RAM guardrails, and mandatory STARTTLS.'}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href={`/${locale}/install/`}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-[12px] bg-[#15171C] px-6 py-3.5 text-[15px] font-medium text-white transition-colors hover:bg-[#272B35]"
                >
                  <SolarIcon name="bolt" size={16} className="text-[#8EA2FF]" />
                  <span>{isZh ? '安装 Web.Casa 2.0' : 'Install Web.Casa 2.0'}</span>
                </a>
                <a
                  href={`/${locale}/docs/databases/wodenbase/`}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[12px] border border-[#15171C]/14 bg-[#F7F8FA] px-5 py-3.5 text-[15px] font-medium text-[#15171C] transition-colors hover:bg-white"
                >
                  <span>{isZh ? '阅读完整手册' : 'WodenBase Docs'}</span>
                  <SolarIcon name="arrowUpRight" size={14} />
                </a>
                <a
                  href="#scenarios"
                  className="inline-flex items-center gap-1 whitespace-nowrap px-3 py-3 text-[15px] font-medium text-[#2A43CF] hover:underline"
                >
                  <span>{isZh ? '查看连接示例' : 'Connection snippets'}</span>
                  <SolarIcon name="arrowRight" size={14} />
                </a>
              </div>
            </div>

            {/* 5-Tile Asymmetric Tactile Pastel Bento Grid */}
            <div className="mt-11 space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Tile 1 (7 cols, 2 rows): Giant :8738 MySQL Wire + Memory Bar */}
                <div className="flex flex-col justify-between rounded-[26px] bg-[#FFEBDD] p-7 sm:p-8 lg:col-span-7 lg:row-span-2">
                  <div>
                    <span className="font-mono text-[64px] font-bold leading-none tracking-[-0.05em] text-[#C2500A] sm:text-[88px]">
                      :8738
                    </span>
                    <h2 className="mt-3 text-[22px] font-semibold text-[#15171C]">
                      {isZh
                        ? '原生 MySQL 8.0 线协议 · 开箱兼容主流客户端'
                        : 'MySQL 8.0 wire protocol out of the box'}
                    </h2>
                    <p className="mt-2 max-w-[48ch] text-[15px] leading-[1.68] text-[#454B59]">
                      {isZh
                        ? '默认配置 mysql_native_password，直接使用 mysql CLI、DataGrip、Prisma 或 Drizzle 连接；公网入口强制 STARTTLS + VERIFY_IDENTITY。'
                        : 'Uses mysql_native_password by default for mysql CLI, DataGrip, Prisma & Drizzle, with mandatory STARTTLS + VERIFY_IDENTITY on public endpoints.'}
                    </p>
                  </div>

                  {/* Proportional Memory Bar Visual */}
                  <div className="mt-8 rounded-[16px] bg-white/90 p-5 shadow-[0_6px_18px_rgba(194,80,10,0.08)]">
                    <div className="flex items-baseline justify-between gap-2 text-[14px]">
                      <span className="font-semibold text-[#15171C]">
                        {isZh ? '自动内存与 Tokio 并发守卫' : 'Automatic RAM & Tokio worker guardrails'}
                      </span>
                      <span className="font-mono text-[13px] font-semibold text-[#C2500A]">
                        256 MiB → 512 MiB
                      </span>
                    </div>
                    <div
                      className="mt-3 flex h-4 overflow-hidden rounded-full bg-[#ECEEF4]"
                      aria-hidden="true"
                    >
                      <span className="bg-[#C2500A]" style={{ width: '50%' }} />
                      <span className="bg-[#F4A261]" style={{ width: '35%' }} />
                    </div>
                    <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-[13px] text-[#525866]">
                      <span>WB_MEMORY_TARGET (256M)</span>
                      <span>
                        {isZh
                          ? 'WB_MEMORY_LIMIT (512M) · Tokio 1–8 线程'
                          : 'WB_MEMORY_LIMIT (512M) · 1–8 Tokio workers'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Tile 2 (5 cols): 4 Scoped Accounts Pill Visual */}
                <div className="flex flex-col justify-between rounded-[26px] bg-[#E6EBFF] p-6 sm:p-7 lg:col-span-5">
                  <div className="grid grid-cols-2 gap-2">
                    {WODENBASE_ACCOUNTS.map((acct) => (
                      <div
                        key={acct.name}
                        className="rounded-[12px] bg-white px-3.5 py-3 shadow-[0_4px_12px_rgba(42,67,207,0.08)]"
                      >
                        <code className="font-mono text-[13.5px] font-bold text-[#2A43CF]">
                          {acct.name}
                        </code>
                        <div className="mt-0.5 text-[12.5px] text-[#454B59]">
                          {acct.badge[locale]}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-5">
                    <h3 className="text-[18px] font-semibold text-[#15171C]">
                      {isZh ? '4 账号严格分权，root 不出容器' : '4 isolated roles, root stays local'}
                    </h3>
                    <p className="mt-1 text-[14px] leading-[1.6] text-[#454B59]">
                      {isZh
                        ? '初始化即建 app / wc_mcp / wc_metrics，首次只读查询按需建 wc_ro；MCP 密钥永不注入业务容器。'
                        : 'Provisions app, wc_mcp & wc_metrics at init and wc_ro lazily on first read-only query; MCP keys never enter app containers.'}
                    </p>
                  </div>
                </div>

                {/* Tile 3 (5 cols): Opt-In 8739 HTTPS REST / MCP Toggle Tile */}
                <div className="flex flex-col justify-between rounded-[26px] bg-[#FFE9F0] p-6 sm:p-7 lg:col-span-5">
                  <div className="rounded-[14px] bg-white p-4 shadow-[0_6px_16px_rgba(214,51,108,0.10)]">
                    <div className="flex items-center justify-between text-[13.5px] font-semibold text-[#15171C]">
                      <span className="font-mono">127.0.0.1:&lt;rest_port&gt;</span>
                      <span className="rounded-full bg-[#FFE9F0] px-2.5 py-0.5 text-[12px] font-semibold text-[#B51F55]">
                        {isZh ? '需 Server TLS' : 'TLS Required'}
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2 font-mono text-[12.5px] text-[#454B59]">
                      <span className="rounded-[7px] bg-[#F7F8FA] px-2.5 py-1">POST /api/v1/sql</span>
                      <span className="rounded-[7px] bg-[#F7F8FA] px-2.5 py-1">
                        POST /mcp (wc_mcp)
                      </span>
                    </div>
                  </div>
                  <div className="mt-5">
                    <h3 className="text-[18px] font-semibold text-[#15171C]">
                      {isZh
                        ? '可选 8739 HTTPS REST 与只读 MCP'
                        : 'Opt-in 8739 HTTPS REST & read-only MCP'}
                    </h3>
                    <p className="mt-1 text-[14px] leading-[1.6] text-[#454B59]">
                      {isZh
                        ? '默认关闭；容器内监听私有网桥 8739，宿主机仅映射 127.0.0.1 回环端口。'
                        : 'Disabled by default; listens on the private Docker bridge inside the container and binds strictly to host loopback.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottom Row: 2 Wide Tiles (7 + 5) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="flex flex-col justify-between rounded-[26px] bg-[#E0F4E9] p-6 sm:p-7 lg:col-span-7">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {WODENBASE_VOLUMES.map((vol) => (
                      <div
                        key={vol.name}
                        className="rounded-[12px] bg-white p-3.5 shadow-[0_4px_12px_rgba(14,135,84,0.08)]"
                      >
                        <code className="block truncate font-mono text-[12.5px] font-bold text-[#0B6E44]">
                          {vol.name}
                        </code>
                        <div className="mt-1 text-[13px] font-medium text-[#15171C]">
                          {vol.badge[locale]}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-5">
                    <h3 className="text-[18px] font-semibold text-[#15171C]">
                      {isZh
                        ? '三独立非 root 卷 + 原生 wodenbase-backup S3 备份'
                        : 'Three non-root volumes + native wodenbase-backup to S3'}
                    </h3>
                    <p className="mt-1 text-[14px] leading-[1.6] text-[#454B59]">
                      {isZh
                        ? '先在独立备份卷生成原生库与未压缩 bundle，再边流式 gzip 压缩边分片上传 S3/R2（建议预留约 2 倍数据集空间）。'
                        : 'Stages native repo + uncompressed bundle on /var/lib/wodenbase-backup, then streams gzip chunks to S3 (reserve ~2× dataset headroom).'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-[26px] bg-[#F3F4F8] p-6 sm:p-7 lg:col-span-5">
                  <div className="flex flex-wrap gap-2 font-mono text-[13px] font-semibold">
                    <span className="rounded-[10px] bg-white px-3.5 py-2 text-[#15171C] shadow-2xs">
                      linux/amd64
                    </span>
                    <span className="rounded-[10px] bg-white px-3.5 py-2 text-[#15171C] shadow-2xs">
                      linux/arm64
                    </span>
                    <span className="rounded-[10px] bg-white px-3.5 py-2 text-[#2A43CF] shadow-2xs">
                      SHA-256 verified
                    </span>
                  </div>
                  <div className="mt-5">
                    <h3 className="text-[18px] font-semibold text-[#15171C]">
                      {isZh
                        ? '多架构 GHCR 镜像，开箱支持 ARM VPS'
                        : 'Multi-arch GHCR image ready for ARM servers'}
                    </h3>
                    <p className="mt-1 text-[14px] leading-[1.6] text-[#454B59]">
                      {isZh
                        ? `位于 v2 分支（${SITE_META.releaseTag} 之后下个 rc 发布）；公网 TLS 与原生备份适用于控制面本机单实例。`
                        : `On v2 for the next rc after ${SITE_META.releaseTag}. Public TLS & native S3 backups apply to standalone local instances.`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: Interactive 4-Mode Code Card */}
        <section
          id="scenarios"
          className="scroll-mt-24 border-b border-[#15171C]/[0.07] bg-[#F7F8FA] py-20 md:py-24"
        >
          <div className="mx-auto max-w-[1220px] px-4 sm:px-8">
            <h2 className="font-editorial text-[30px] font-normal tracking-[-0.025em] text-[#15171C] sm:text-[40px]">
              {isZh ? '按场景切换连接示例' : 'Switch connection examples by workflow'}
            </h2>
            <p className="mt-3 max-w-[62ch] text-[16px] leading-[1.68] text-[#454B59]">
              {isZh
                ? '涵盖标准 MySQL STARTTLS 直连、关联项目环境变量自动注入、宿主机回环 HTTPS REST SQL 与只读 MCP。'
                : 'Copy-ready examples for standard MySQL STARTTLS, linked app environment injection, host-loopback HTTPS REST SQL, and read-only MCP.'}
            </p>

            <div className="mt-8 overflow-hidden rounded-[24px] border border-[#15171C]/12 bg-[#15171C] text-white shadow-[0_20px_54px_rgba(21,23,28,0.14)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-3.5 sm:px-6">
                <div
                  role="tablist"
                  aria-orientation="horizontal"
                  aria-label={isZh ? '切换 WodenBase 场景示例' : 'Switch WodenBase scenario'}
                  className="flex items-center gap-1.5 overflow-x-auto"
                >
                  {WODENBASE_SCENARIOS.map((item, idx) => {
                    const selected = item.id === activeScenario.id;
                    return (
                      <button
                        key={item.id}
                        ref={(el) => {
                          tabRefs.current[item.id] = el;
                        }}
                        type="button"
                        role="tab"
                        id={`wodenbase-tab-${item.id}`}
                        tabIndex={selected ? 0 : -1}
                        aria-selected={selected}
                        aria-controls={selected ? TABPANEL_ID : undefined}
                        onClick={() => selectScenario(item.id)}
                        onKeyDown={(e) => handleTabKeyDown(e, idx)}
                        className={`shrink-0 whitespace-nowrap rounded-[10px] px-3.5 py-2 text-[13.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8EA2FF] ${
                          selected
                            ? 'bg-white text-[#15171C]'
                            : 'bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]'
                        }`}
                      >
                        {item.tabLabel[locale]}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-[10px] border border-white/15 bg-white/10 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-white/20"
                >
                  <SolarIcon name={isCopied ? 'check' : 'copy'} size={14} />
                  <span aria-live="polite">
                    {isCopied ? (isZh ? '已复制' : 'Copied') : isZh ? '复制示例' : 'Copy'}
                  </span>
                </button>
              </div>

              <div
                role="tabpanel"
                id={TABPANEL_ID}
                aria-labelledby={`wodenbase-tab-${activeScenario.id}`}
                className="grid grid-cols-1 items-start gap-6 p-6 sm:p-8 lg:grid-cols-12"
              >
                <div className="lg:col-span-5">
                  <div className="font-mono text-[13px] text-[#FFB27D]">
                    {activeScenario.portBadge}
                  </div>
                  <h3 className="mt-2 text-[20px] font-semibold text-white">
                    {activeScenario.title[locale]}
                  </h3>
                  <p className="mt-2.5 text-[14.5px] leading-[1.7] text-zinc-300">
                    {activeScenario.summary[locale]}
                  </p>
                  <ul className="mt-4 space-y-2 text-[14px] text-zinc-200">
                    {activeScenario.bullets[locale].map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <SolarIcon
                          name="check"
                          size={16}
                          className="mt-0.5 shrink-0 text-[#3DBB85]"
                        />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-[16px] border border-white/10 bg-[#0D0F14] p-5 sm:p-6 lg:col-span-7">
                  <HighlightedCode
                    code={activeScenario.codeSnippet}
                    variant="dark"
                    ariaLabel={activeScenario.codeTitle[locale]}
                    className="text-[13px]"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: Native Backup Lifecycle & Engine Comparison */}
        <section className="border-b border-[#15171C]/[0.07] bg-white py-20 md:py-24">
          <div className="mx-auto max-w-[1220px] px-4 sm:px-8">
            <h2 className="font-editorial text-[30px] font-normal tracking-[-0.025em] text-[#15171C] sm:text-[38px]">
              {isZh
                ? '原生 wodenbase-backup 备份与安全恢复'
                : 'Native wodenbase-backup & guided S3 recovery'}
            </h2>
            <p className="mt-3 max-w-[64ch] text-[16px] leading-[1.68] text-[#454B59]">
              {isZh
                ? '控制面本机单实例原生执行在线备份并流式分片上传至 S3 / R2 / MinIO，执行恢复时自动校验归档完整性与加密密钥指纹。'
                : 'Control-plane standalone instances run online native backups and stream multipart gzip archives to S3/R2/MinIO with integrity and key-fingerprint verification on restore.'}
            </p>

            <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-3">
              {WODENBASE_BACKUP_STEPS.map((st) => (
                <div key={st.step} className="rounded-[22px] bg-[#F7F8FA] p-6">
                  <span className="font-mono text-[13px] font-bold text-[#A14006]">{st.step}</span>
                  <h3 className="mt-2 text-[17.5px] font-semibold text-[#15171C]">
                    {st.title[locale]}
                  </h3>
                  <p className="mt-2 text-[14.5px] leading-[1.68] text-[#454B59]">
                    {st.desc[locale]}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-16">
              <h2 className="font-editorial text-[30px] font-normal tracking-[-0.025em] text-[#15171C] sm:text-[38px]">
                {isZh
                  ? 'WodenBase、MySQL\u00A08.4 与 PostgreSQL\u00A018 对比'
                  : 'WodenBase vs MySQL\u00A08.4 vs PostgreSQL\u00A018'}
              </h2>

              <div className="mt-8 hidden overflow-hidden rounded-[22px] border border-[#15171C]/[0.09] lg:block">
                <div
                  role="region"
                  tabIndex={0}
                  aria-label={isZh ? '引擎对比表' : 'Engine comparison table'}
                  className="overflow-x-auto"
                >
                  <table className="w-full border-collapse text-left text-[14.5px]">
                    <caption className="sr-only">
                      {isZh
                        ? 'WodenBase、MySQL 8.4 与 PostgreSQL 18 对比'
                        : 'WodenBase vs MySQL 8.4 vs PostgreSQL 18'}
                    </caption>
                    <thead>
                      <tr className="border-b border-[#15171C]/[0.08] bg-[#FAFBFD] text-[13.5px] font-semibold text-[#3A3F4B]">
                        <th scope="col" className="whitespace-nowrap px-6 py-4">
                          {isZh ? '对比维度' : 'Dimension'}
                        </th>
                        <th
                          scope="col"
                          className="whitespace-nowrap bg-[#FFEBDD]/70 px-6 py-4 text-[#A14006]"
                        >
                          WodenBase 1.1.3
                        </th>
                        <th scope="col" className="whitespace-nowrap px-6 py-4">
                          MySQL 8.4 LTS
                        </th>
                        <th scope="col" className="whitespace-nowrap px-6 py-4">
                          PostgreSQL 18
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#15171C]/[0.06]">
                      {WODENBASE_COMPARE_ROWS.map((row) => (
                        <tr key={row.dimension.en}>
                          <th
                            scope="row"
                            className="whitespace-nowrap px-6 py-4 font-semibold text-[#15171C]"
                          >
                            {row.dimension[locale]}
                          </th>
                          <td className="whitespace-nowrap bg-[#FFEBDD]/30 px-6 py-4 font-semibold text-[#15171C]">
                            {row.wodenbase[locale]}
                          </td>
                          <td className="whitespace-nowrap px-6 py-4 text-[#454B59]">
                            {row.mysql[locale]}
                          </td>
                          <td className="whitespace-nowrap px-6 py-4 text-[#454B59]">
                            {row.postgres[locale]}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:hidden">
                {WODENBASE_COMPARE_ROWS.map((row) => (
                  <div key={row.dimension.en} className="rounded-[18px] bg-[#F7F8FA] p-4">
                    <div className="text-[14.5px] font-semibold text-[#15171C]">
                      {row.dimension[locale]}
                    </div>
                    <dl className="mt-3 space-y-1.5 text-[14px]">
                      <div className="flex justify-between gap-2 rounded-[8px] bg-[#FFEBDD] px-3 py-1.5">
                        <dt className="font-semibold text-[#A14006]">WodenBase</dt>
                        <dd className="font-semibold">{row.wodenbase[locale]}</dd>
                      </div>
                      <div className="flex justify-between gap-2 px-3 py-1">
                        <dt className="text-[#525866]">MySQL 8.4</dt>
                        <dd>{row.mysql[locale]}</dd>
                      </div>
                      <div className="flex justify-between gap-2 px-3 py-1">
                        <dt className="text-[#525866]">PostgreSQL 18</dt>
                        <dd>{row.postgres[locale]}</dd>
                      </div>
                    </dl>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: FAQ & Upstream Attribution */}
        <section id="faq" className="bg-[#F7F8FA] py-20 md:py-24">
          <div className="mx-auto max-w-[960px] px-4 sm:px-8">
            <h2 className="text-center font-editorial text-[30px] font-normal tracking-[-0.025em] text-[#15171C] sm:text-[38px]">
              {isZh ? '关于托管 WodenBase 的常见问题' : 'Frequently asked questions'}
            </h2>

            <div className="mt-10 divide-y divide-[#15171C]/[0.08] rounded-[20px] border border-[#15171C]/[0.08] bg-white px-6 sm:px-8">
              {WODENBASE_FAQ[locale].map((item, idx) => {
                const isOpen = openFaq === idx;
                const btnId = `wodenbase-faq-btn-${idx}`;
                const panelId = `wodenbase-faq-panel-${idx}`;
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
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[16px] transition-transform duration-300 ${
                            isOpen
                              ? 'rotate-45 border-[#15171C] bg-[#15171C] text-white'
                              : 'border-[#15171C]/20 bg-transparent text-[#454B59]'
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
                          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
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

            <div className="mt-8 flex flex-col justify-between gap-4 rounded-[20px] border border-[#15171C]/[0.08] bg-white p-6 lg:flex-row lg:items-center">
              <p className="shrink-0 text-[14px] text-[#454B59]">
                {isZh
                  ? '上游 Apache-2.0 开源项目驱动'
                  : 'Powered by Apache-2.0 WodenBase'}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={`/${locale}/docs/databases/wodenbase/`}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#15171C] px-4 py-2.5 text-[14.5px] font-medium text-white transition-colors hover:bg-[#272B35]"
                >
                  <span>{isZh ? '阅读 WodenBase 手册' : 'WodenBase Docs'}</span>
                  <SolarIcon name="arrowRight" size={15} />
                </a>
                <a
                  href={`/${locale}/dbaas/`}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#15171C]/18 bg-white px-4 py-2.5 text-[14.5px] font-medium text-[#15171C] transition-colors hover:bg-[#F7F8FA]"
                >
                  <span>{isZh ? '返回 7 引擎总览' : 'All 7 DBaaS Engines'}</span>
                </a>
                <a
                  href="https://github.com/yzsind/wodenbase"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 whitespace-nowrap px-2.5 py-2 text-[14px] font-medium text-[#2A43CF] hover:underline"
                >
                  <span>yzsind/wodenbase</span>
                  <SolarIcon name="arrowUpRight" size={14} />
                </a>
                <a
                  href="https://wodenbase.com/zh-cn/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 whitespace-nowrap px-2.5 py-2 text-[14px] font-medium text-[#2A43CF] hover:underline"
                >
                  <span>wodenbase.com</span>
                  <SolarIcon name="arrowUpRight" size={14} />
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>
    </AtelierShell>
  );
}
