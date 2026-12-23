// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { DBAAS_ENGINES, type DbaasEngineId } from '@/data/dbaas-data';
import type { Locale } from '@/data/site-content';
import {
  resolveTablistKeyNextIndex,
  shouldApplyCopyConfirmation,
} from './dbaas-tablist';
import { HighlightedCode } from './HighlightedCode';
import { SolarIcon, type SolarIconName } from './SolarIcons';

const HOME_TABPANEL_ID = 'home-dbaas-tabpanel';

export function DbaasHomepageSection({ locale }: { locale: Locale }) {
  const isZh = locale === 'zh';
  const [activeId, setActiveId] = useState<DbaasEngineId>('postgres');
  const [copiedEngineId, setCopiedEngineId] = useState<DbaasEngineId | null>(null);
  const activeIdRef = useRef<DbaasEngineId>(activeId);
  const copyTimerRef = useRef<number | null>(null);
  const tabRefs = useRef<Partial<Record<DbaasEngineId, HTMLButtonElement | null>>>({});

  activeIdRef.current = activeId;

  const engine = DBAAS_ENGINES.find((item) => item.id === activeId) ?? DBAAS_ENGINES[0];
  const isCopied = copiedEngineId === engine.id;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const selectEngine = (nextId: DbaasEngineId, moveFocus = false) => {
    activeIdRef.current = nextId;
    setActiveId(nextId);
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

  const handleCopy = async () => {
    if (!navigator.clipboard?.writeText) return;
    const targetId = engine.id;
    const snippet = engine.codeSnippet;
    try {
      await navigator.clipboard.writeText(snippet);
      if (!shouldApplyCopyConfirmation(targetId, activeIdRef.current)) return;
      setCopiedEngineId(targetId);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedEngineId((prev) => (prev === targetId ? null : prev));
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      if (shouldApplyCopyConfirmation(targetId, activeIdRef.current)) {
        setCopiedEngineId(null);
      }
    }
  };

  const quickHighlights: Array<{
    icon: SolarIconName;
    bg: string;
    accent: string;
    title: string;
    desc: string;
  }> = isZh
    ? [
        {
          icon: 'shieldCheck',
          bg: '#E0F4E9',
          accent: '#0E8754',
          title: '强制 TLS + 灰云域名',
          desc: '空 CIDR 白名单默认拒连，一键绑定 DNS-Only 并自动续签 SAN 证书',
        },
        {
          icon: 'bolt',
          bg: '#E6EBFF',
          accent: '#2A43CF',
          title: 'PgDog 连接池 + PostgREST',
          desc: '128 MiB 隔离连接池签发 Pooled/Direct，443 复用 Edge HTTP SQL',
        },
        {
          icon: 'history',
          bg: '#FFEBDD',
          accent: '#C2500A',
          title: '流式分支 + TTL 自动回收',
          desc: 'PG / MariaDB 容器间流式克隆，15 分钟至 30 天到期自动清理',
        },
        {
          icon: 'mcp',
          bg: '#FFE9F0',
          accent: '#D6336C',
          title: '引擎层只读 SQL + S3 备份',
          desc: '最小权限只读角色 + 5s 超时，全 7 引擎覆盖四步预检 S3 备份',
        },
      ]
    : [
        {
          icon: 'shieldCheck',
          bg: '#E0F4E9',
          accent: '#0E8754',
          title: 'Mandatory TLS + DNS-Only',
          desc: 'Fail-closed CIDR allowlists with one-click grey-cloud SAN certificates',
        },
        {
          icon: 'bolt',
          bg: '#E6EBFF',
          accent: '#2A43CF',
          title: 'PgDog Pooler + PostgREST',
          desc: '128 MiB Pooled/Direct URIs plus Edge HTTP SQL over existing port 443',
        },
        {
          icon: 'history',
          bg: '#FFEBDD',
          accent: '#C2500A',
          title: 'Streaming TTL Branches',
          desc: 'Container-to-container PG & MariaDB clones auto-reaped after 15m–30d',
        },
        {
          icon: 'mcp',
          bg: '#FFE9F0',
          accent: '#D6336C',
          title: 'Engine RO SQL + S3 Backups',
          desc: 'Engine-enforced read-only roles plus preflighted S3/R2 backups on all 7',
        },
      ];

  const capabilityStatusRows = [
    {
      label: isZh ? '公网强制 TLS' : 'Public TLS',
      value: engine.capabilities.publicTls
        ? engine.capabilities.publicTls[locale]
        : isZh
          ? '私网回环 / SSH 隧道'
          : 'Private / SSH tunnel',
      enabled: Boolean(engine.capabilities.publicTls),
    },
    {
      label: isZh ? 'S3 备份恢复' : 'S3 Backups',
      value: engine.capabilities.s3Backup[locale],
      enabled: true,
    },
    {
      label: isZh ? 'AI 引擎只读 SQL' : 'AI Read-Only SQL',
      value: engine.capabilities.readonlySql
        ? engine.capabilities.readonlySql[locale]
        : isZh
          ? '内置数据浏览器'
          : 'Data Explorer',
      enabled: Boolean(engine.capabilities.readonlySql),
    },
    {
      label: isZh ? 'TTL 分支克隆' : 'TTL Branching',
      value: engine.capabilities.branching
        ? engine.capabilities.branching[locale]
        : isZh
          ? '按需独立创建'
          : 'Standalone only',
      enabled: Boolean(engine.capabilities.branching),
    },
  ];

  return (
    <section
      id="dbaas"
      aria-labelledby="dbaas-section-heading"
      className="border-t border-[#15171C]/[0.07] bg-[#F7F8FA] py-20 md:py-28"
    >
      <div className="mx-auto max-w-[1220px] px-4 sm:px-8">
        {/* Section Header */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-[740px]">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#0E8754]/20 bg-[#E0F4E9] px-3 py-1 font-mono text-[12px] font-semibold text-[#0B6E44]">
              <SolarIcon name="database" size={14} />
              <span>{isZh ? '自托管 DBaaS · 7 大数据库引擎' : 'SELF-HOSTED DBAAS · 7 ENGINES'}</span>
            </span>
            <h2
              id="dbaas-section-heading"
              className="wc-phrase edition-h2 mt-4 font-editorial text-[30px] font-normal leading-[1.1] tracking-[-0.025em] text-[#15171C] sm:text-[44px]"
            >
              {isZh
                ? '自有服务器上的零信任自托管 DBaaS'
                : 'Zero-trust self-hosted DBaaS on your own server'}
            </h2>
            <p className="mt-3.5 max-w-[60ch] text-[16px] leading-[1.68] text-[#454B59]">
              {isZh
                ? '把前端部署在 Vercel、Cloudflare Workers 或多台 VPS，却不想为按量数据库买单？在 2 GB 主机上就能跑起强制 TLS、PgDog 连接池、TTL 分支克隆与全 7 引擎 S3 定时备份（凭据 AES-256-GCM 静态加密）。'
                : 'Running apps on Vercel, Cloudflare Workers, or your own fleet without per-GB managed DB bills? Get mandatory public TLS, PgDog pooling, TTL branching, and S3 backups (with AES-256-GCM encrypted credentials) across 7 engines — even on a 2 GB VPS.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={`/${locale}/dbaas/`}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-[10px] bg-[#15171C] px-5 py-3 text-[14px] font-medium text-white shadow-[0_8px_20px_rgba(21,23,28,0.12)] transition-all hover:-translate-y-0.5 hover:bg-[#252932]"
            >
              <span>{isZh ? '探索 DBaaS 完整架构' : 'Explore Self-Hosted DBaaS'}</span>
              <SolarIcon name="arrowRight" size={16} className="text-[#8EA2FF]" />
            </a>
            <a
              href={`/${locale}/docs/databases/public-dbaas-and-branching/`}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#15171C]/14 bg-white px-4 py-3 text-[14px] font-medium text-[#15171C] transition-colors hover:border-[#15171C]/30 hover:bg-[#FAFBFD]"
            >
              <span>{isZh ? '阅读 DBaaS 文档' : 'DBaaS Docs'}</span>
              <SolarIcon name="arrowUpRight" size={14} className="text-[#525866]" />
            </a>
          </div>
        </div>

        {/* Interactive 7-Engine Explorer Card */}
        <div className="mt-10 overflow-hidden rounded-[24px] border border-[#15171C]/[0.08] bg-white shadow-[0_20px_54px_rgba(21,23,28,0.05)]">
          {/* 7-Engine Tab Bar */}
          <div className="border-b border-[#15171C]/[0.07] bg-[#FAFBFD] px-4 py-3 sm:px-6">
            <div
              role="tablist"
              aria-orientation="horizontal"
              aria-label={isZh ? '选择数据库引擎查看 DBaaS 能力' : 'Select a database engine to inspect DBaaS capabilities'}
              className="flex items-center gap-2 overflow-x-auto py-1"
            >
              {DBAAS_ENGINES.map((item, idx) => {
                const selected = item.id === engine.id;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      tabRefs.current[item.id] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`home-dbaas-tab-${item.id}`}
                    tabIndex={selected ? 0 : -1}
                    aria-selected={selected}
                    aria-controls={selected ? HOME_TABPANEL_ID : undefined}
                    onClick={() => selectEngine(item.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-[11px] border px-3.5 py-2 text-[13.5px] font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B5BFD] ${
                      selected
                        ? 'border-[#15171C] bg-[#15171C] text-white shadow-[0_6px_16px_rgba(21,23,28,0.14)]'
                        : 'border-[#15171C]/10 bg-white text-[#454B59] hover:border-[#15171C]/25 hover:text-[#15171C]'
                    }`}
                  >
                    <img
                      src={item.iconSrc}
                      alt=""
                      width={18}
                      height={18}
                      className={`h-[18px] w-[18px] shrink-0 object-contain ${
                        selected ? 'rounded-[4px] bg-white p-[1.5px]' : ''
                      }`}
                    />
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Engine Detail + Code Panel */}
          <div
            role="tabpanel"
            id={HOME_TABPANEL_ID}
            aria-labelledby={`home-dbaas-tab-${engine.id}`}
            className="grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-12"
          >
            {/* Left Info Column */}
            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[#15171C]/10 bg-[#F7F8FA] p-2">
                    <img src={engine.iconSrc} alt={engine.name} width={24} height={24} className="h-6 w-6 object-contain" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-[#15171C]">
                        {engine.name}
                      </h3>
                      <span className="rounded-full bg-[#ECEEF4] px-2.5 py-0.5 font-mono text-[12px] font-medium text-[#3A3F4B]">
                        {engine.defaultVersion[locale]}
                      </span>
                      <span className="rounded-full border border-[#15171C]/10 px-2.5 py-0.5 font-mono text-[12px] text-[#525866]">
                        :{engine.ports}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[13px] text-[#525866]">{engine.category[locale]}</p>
                  </div>
                </div>

                <p className="mt-4 text-[14.5px] leading-[1.68] text-[#454B59]">
                  {engine.tagline[locale]}
                </p>

                {/* Honest Per-Engine Capability Chips (explicit text/icon badges, not color-only dots) */}
                <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {capabilityStatusRows.map((row) => (
                    <div
                      key={row.label}
                      className="rounded-[12px] border border-[#15171C]/[0.07] bg-[#F7F8FA] px-3.5 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[12px] text-[#454B59]">
                        <span>{row.label}</span>
                        {row.enabled ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E0F4E9] px-2 py-0.5 text-[11px] font-semibold text-[#0B6E44]">
                            <SolarIcon name="check" size={11} />
                            <span>{isZh ? '支持' : 'Supported'}</span>
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-[#ECEEF4] px-2 py-0.5 text-[11px] font-medium text-[#3A3F4B]">
                            {isZh ? '不适用' : 'N/A'}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 text-[13px] font-semibold text-[#15171C]">
                        {row.value}
                      </div>
                    </div>
                  ))}
                </div>

                <ul className="mt-5 space-y-2 text-[13.5px] leading-[1.6] text-[#454B59]">
                  {engine.highlights[locale].map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <SolarIcon name="check" size={16} className="mt-0.5 shrink-0 text-[#0E8754]" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Right Terminal Snippet Column */}
            <div className="flex flex-col justify-between lg:col-span-6">
              <div className="flex h-full flex-col overflow-hidden rounded-[18px] border border-[#15171C]/12 bg-[#15171C] text-white shadow-[0_18px_40px_rgba(21,23,28,0.16)]">
                <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-white/[0.04] px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <SolarIcon name="terminal" size={15} className="shrink-0 text-[#8EA2FF]" />
                    <span className="truncate font-mono text-[12px] text-zinc-200">
                      {engine.codeTitle[locale]}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border border-white/15 bg-white/10 px-2.5 py-1 text-[12px] font-medium text-white transition-colors hover:bg-white/20"
                  >
                    <SolarIcon name={isCopied ? 'check' : 'copy'} size={13} />
                    <span>{isCopied ? (isZh ? '已复制' : 'Copied') : isZh ? '复制' : 'Copy'}</span>
                  </button>
                </div>

                <div className="flex-1 p-5">
                  <HighlightedCode
                    code={engine.codeSnippet}
                    variant="dark"
                    ariaLabel={engine.codeTitle[locale]}
                    className="text-[12.5px]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-white/[0.03] px-5 py-3 text-[12.5px] text-zinc-300">
                  <span>{engine.capabilities.special[locale]}</span>
                  <a
                    href={`/${locale}/dbaas/#matrix`}
                    className="inline-flex shrink-0 items-center gap-1 font-medium text-[#9AB0FF] hover:underline"
                  >
                    <span>{isZh ? '对比 7 引擎完整矩阵' : 'Compare all 7 engines'}</span>
                    <span aria-hidden="true">→</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom 4 Pastel DBaaS Capability Cards */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {quickHighlights.map((item) => (
            <a
              key={item.title}
              href={`/${locale}/dbaas/`}
              className="group flex flex-col justify-between rounded-[20px] border border-transparent p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#15171C]/15 hover:shadow-[0_14px_32px_rgba(21,23,28,0.06)]"
              style={{ backgroundColor: item.bg }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SolarIcon name={item.icon} size={19} style={{ color: item.accent }} />
                  <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[#15171C]">
                    {item.title}
                  </h3>
                </div>
                <SolarIcon
                  name="arrowUpRight"
                  size={15}
                  className="shrink-0 text-[#454B59] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#15171C]"
                />
              </div>
              <p className="mt-2.5 text-[13px] leading-[1.58] text-[#454B59]">{item.desc}</p>
            </a>
          ))}
        </div>

        <p className="mt-4 text-[12.5px] leading-[1.6] text-[#525866]">
          {isZh
            ? '注：公网强制 TLS 网关适用于控制面本机单实例数据库。MySQL / Valkey 全栈 DBaaS 对齐与 WodenBase 1.1.3 已合入 v2 分支，随下一版 v2.0.0-rc 发布。'
            : 'Note: Public TLS gateways apply to control-plane local standalone databases. Full MySQL/Valkey DBaaS parity and WodenBase 1.1.3 are on the v2 branch for the next v2.0.0-rc release.'}
        </p>
      </div>
    </section>
  );
}
