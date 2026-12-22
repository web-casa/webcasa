// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FEATURES_LIST, type FeatureEntry } from '@/data/features-data';
import { getComparisonBySlug, getSolutionBySlug } from '@/data/seo-pages-data';
import type { Locale } from '@/data/site-content';
import { ACCENT_HEX, AtelierShell } from './AtelierChrome';
import { DebianBentoGrid } from './DebianBentoGrid';
import { HighlightedCode } from './HighlightedCode';
import { ProductWindowFrame } from './ProductShowcase';
import { SolarIcon } from './SolarIcons';

export function FeaturesHubView({
  locale,
  currentPath,
}: {
  locale: Locale;
  currentPath: string;
}) {
  const isZh = locale === 'zh';

  return (
    <AtelierShell locale={locale} currentPath={currentPath}>
      <section className="pt-14 pb-24 md:pt-20 md:pb-32">
        <div className="mx-auto max-w-[1220px] px-4 sm:px-8">
          <nav className="flex items-center gap-2 text-[13px] text-[#666D7C]">
            <a href={`/${locale}/`} className="hover:text-[#15171C]">
              {isZh ? '首页' : 'Home'}
            </a>
            <span>/</span>
            <span className="font-medium text-[#15171C]">
              {isZh ? '核心功能全景' : 'Core Capabilities'}
            </span>
          </nav>

          <div className="mt-6 max-w-[780px]">
            <h1
              className={`edition-display font-editorial font-normal leading-[1.1] tracking-[-0.03em] text-[#15171C] ${
                isZh ? 'text-[32px] sm:text-[46px]' : 'text-[38px] sm:text-[52px]'
              }`}
            >
              {isZh
                ? '一个精简二进制，九项生产级能力'
                : 'Nine production subsystems in one binary'}
            </h1>
            <p className="mt-4 text-[17px] leading-[1.65] text-[#525866]">
              {isZh
                ? '从嵌入式 Turso 控制面存储、Cloudflare Pingora 边缘网关、纯 Rust 无 Agent SSH 编排到人工审批级 MCP AI 运维，每一项能力均拥有独立的技术深度拆解。'
                : 'Explore how embedded Turso storage, Cloudflare Pingora routing, agentless russh orchestration, and human-approved MCP AI operations fit inside a 62 MB RAM budget.'}
            </p>
          </div>

          <div className="mt-14">
            <DebianBentoGrid locale={locale} />
          </div>
        </div>
      </section>
    </AtelierShell>
  );
}

export function FeatureDetailView({
  locale,
  feature,
  currentPath,
}: {
  locale: Locale;
  feature: FeatureEntry;
  currentPath: string;
}) {
  const isZh = locale === 'zh';
  const accent = ACCENT_HEX[feature.accent];
  const [copied, setCopied] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const currentIdx = FEATURES_LIST.findIndex((f) => f.slug === feature.slug);
  const prevFeature = FEATURES_LIST[(currentIdx - 1 + FEATURES_LIST.length) % FEATURES_LIST.length];
  const nextFeature = FEATURES_LIST[(currentIdx + 1) % FEATURES_LIST.length];

  const linkedSolutions = feature.relatedSolutions
    .map((s) => getSolutionBySlug(s))
    .filter((v): v is NonNullable<typeof v> => Boolean(v));
  const linkedComparisons = feature.relatedComparisons
    .map((c) => getComparisonBySlug(c))
    .filter((v): v is NonNullable<typeof v> => Boolean(v));

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(feature.codeSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <AtelierShell locale={locale} currentPath={currentPath}>
      {/* Hero Section */}
      <section className="border-b border-[#15171C]/[0.07] bg-white pt-12 pb-20 md:pt-18 md:pb-24">
        <div className="mx-auto max-w-[1140px] px-4 sm:px-8">
          <nav className="flex flex-wrap items-center gap-2 text-[13px] text-[#666D7C]">
            <a href={`/${locale}/`} className="hover:text-[#15171C]">
              {isZh ? '首页' : 'Home'}
            </a>
            <span>/</span>
            <a href={`/${locale}/features/`} className="hover:text-[#15171C]">
              {isZh ? '核心功能' : 'Features'}
            </a>
            <span>/</span>
            <span className="font-medium text-[#15171C]">{feature.bentoTitle[locale]}</span>
          </nav>

          <div className="mt-8 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div
                className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[12px] font-semibold"
                style={{
                  backgroundColor: accent.soft,
                  borderColor: accent.border,
                  color: accent.main,
                }}
              >
                <SolarIcon name={feature.icon} size={17} />
                <span>{feature.bentoTitle[locale]}</span>
              </div>

              <h1
                className={`edition-display mt-5 font-editorial font-normal leading-[1.12] tracking-[-0.03em] text-[#15171C] ${
                  isZh ? 'text-[30px] sm:text-[44px]' : 'text-[34px] sm:text-[48px]'
                }`}
              >
                {feature.h1[locale]}
              </h1>

              <p className="mt-5 max-w-[62ch] text-[16.5px] leading-[1.68] text-[#525866]">
                {feature.lead[locale]}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href={`/${locale}/install/`}
                  className="inline-flex items-center gap-2 rounded-[10px] bg-[#15171C] px-5 py-2.5 text-[13.5px] font-medium text-white transition-all hover:bg-[#272B35] active:scale-[0.98]"
                >
                  <SolarIcon name="bolt" size={16} className="text-[#8EA2FF]" />
                  <span>{isZh ? '立即安装体验' : 'Install Web.Casa 2.0'}</span>
                </a>
                <a
                  href={`/${locale}/features/`}
                  className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#15171C]/14 bg-[#F7F8FA] px-5 py-2.5 text-[13.5px] font-medium text-[#15171C] transition-colors hover:bg-[#ECEEF2]"
                >
                  <span>{isZh ? '浏览全部九项功能' : 'All 9 capabilities'}</span>
                </a>
              </div>
            </div>

            {/* Architectural Isometric Medallion Emblem */}
            <div className="lg:col-span-4">
              <div
                className="flex flex-col items-center justify-center rounded-[26px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-10 text-center shadow-[inset_0_1px_0_#fff]"
                style={{
                  backgroundImage: `radial-gradient(circle at 50% 42%, ${accent.soft}, transparent 72%)`,
                }}
              >
                <div
                  className="flex h-22 w-22 items-center justify-center rounded-[24px] bg-white shadow-[0_14px_34px_rgba(21,23,28,0.08)] ring-1"
                  style={{ color: accent.main, borderColor: accent.border }}
                >
                  <SolarIcon name={feature.icon} size={42} />
                </div>
                <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.16em] text-[#666D7C]">
                  MODULE 0{currentIdx + 1} / 09
                </p>
                <p className="mt-1.5 text-balance text-[13.5px] font-medium leading-[1.55] text-[#15171C]">
                  {feature.bentoSubtitle[locale]}
                </p>
              </div>
            </div>
          </div>

          {/* 3 Verified Benchmark Metrics */}
          <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {feature.metrics[locale].map((m) => (
              <div
                key={m.label}
                className="rounded-[20px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-6"
              >
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#666D7C]">
                  {m.label}
                </p>
                <p
                  className="mt-2 font-editorial text-[32px] leading-none tracking-[-0.02em]"
                  style={{ color: accent.main }}
                >
                  {m.value}
                </p>
                <p className="mt-2 text-[13px] text-[#525866]">{m.note}</p>
              </div>
            ))}
          </div>

          {/* Dedicated @2x Real Product Console Screen for This Module */}
          <div className="mt-12">
            <ProductWindowFrame
              screenId={feature.productScreen}
              locale={locale}
              allowThemeToggle
              priority
            />
          </div>
        </div>
      </section>

      {/* 3 Deep Engineering Pillars */}
      <section className="py-20 md:py-28">
        <div className="mx-auto max-w-[1140px] px-4 sm:px-8">
          <h2 className="edition-h2 font-editorial text-[30px] font-normal text-[#15171C] sm:text-[42px]">
            {isZh ? '核心架构设计与安全不变量' : 'Architectural pillars & safety invariants'}
          </h2>

          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
            {feature.pillars[locale].map((p, idx) => (
              <div
                key={p.title}
                className="rounded-[22px] border border-[#15171C]/[0.08] bg-white p-7 shadow-[0_10px_30px_rgba(21,23,28,0.03)]"
              >
                <span
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full font-mono text-[12px] font-bold"
                  style={{ backgroundColor: accent.soft, color: accent.main }}
                >
                  0{idx + 1}
                </span>
                <h3 className="mt-5 font-editorial text-[23px] leading-[1.2] text-[#15171C]">
                  {p.title}
                </h3>
                <p className="mt-3 text-[14.5px] leading-[1.68] text-[#525866]">{p.body}</p>
              </div>
            ))}
          </div>

          {/* Real Production Code / Verification Panel */}
          <div className="mt-14 rounded-[24px] border border-[#15171C]/10 bg-[#15171C] p-6 text-white shadow-[0_24px_55px_rgba(21,23,28,0.14)] sm:p-9">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <SolarIcon name="fileTerminal" size={19} className="shrink-0 text-[#8EA2FF]" />
                <span className="text-[14px] font-medium text-zinc-200">
                  {feature.codeTitle[locale]}
                </span>
                <span className="rounded-md bg-white/[0.08] px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wider text-zinc-400">
                  {feature.codeLang === 'json' ? 'json' : 'bash'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-white/15 bg-white/10 px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-white/20"
              >
                <SolarIcon
                  name={copied ? 'check' : 'copy'}
                  size={14}
                  className={copied ? 'text-emerald-400' : 'text-[#8EA2FF]'}
                />
                <span>{copied ? (isZh ? '已复制' : 'Copied') : isZh ? '复制' : 'Copy'}</span>
              </button>
            </div>
            <div className="mt-5 rounded-[14px] border border-white/[0.07] bg-[#0D0F13] p-4 sm:p-5">
              <HighlightedCode code={feature.codeSnippet} />
            </div>
          </div>
        </div>
      </section>

      {/* Related Solutions & Comparisons Cross-Link Mesh */}
      <section className="border-t border-[#15171C]/[0.07] bg-white py-20">
        <div className="mx-auto max-w-[1140px] px-4 sm:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            <div>
              <h2 className="font-editorial text-[24px] text-[#15171C]">
                {isZh ? '适用场景方案' : 'Related deployment blueprints'}
              </h2>
              <div className="mt-4 space-y-3">
                {linkedSolutions.map((s) => (
                  <a
                    key={s.slug}
                    href={`/${locale}/solutions/${s.slug}/`}
                    className="group flex items-center justify-between rounded-[16px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-4 transition-colors hover:border-[#15171C]/20 hover:bg-white"
                  >
                    <div>
                      <p className="text-[15px] font-semibold text-[#15171C]">{s.cardTitle[locale]}</p>
                      <p className="mt-0.5 text-[13px] text-[#525866]">{s.cardSummary[locale]}</p>
                    </div>
                    <SolarIcon name="arrowRight" size={16} className="shrink-0 text-[#3B5BFD]" />
                  </a>
                ))}
              </div>
            </div>

            <div>
              <h2 className="font-editorial text-[24px] text-[#15171C]">
                {isZh ? '相关开源架构对比' : 'Related architecture comparisons'}
              </h2>
              <div className="mt-4 space-y-3">
                {linkedComparisons.map((c) => (
                  <a
                    key={c.slug}
                    href={`/${locale}/compare/${c.slug}/`}
                    className="group flex items-center justify-between rounded-[16px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-4 transition-colors hover:border-[#15171C]/20 hover:bg-white"
                  >
                    <div>
                      <p className="text-[15px] font-semibold text-[#15171C]">
                        Web.Casa 2.0 vs {c.competitorName}
                      </p>
                      <p className="mt-0.5 text-[13px] text-[#525866]">{c.cardSummary[locale]}</p>
                    </div>
                    <SolarIcon name="arrowRight" size={16} className="shrink-0 text-[#3B5BFD]" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Module-specific FAQ */}
          <div className="mt-16">
            <h2 className="font-editorial text-[28px] text-[#15171C]">
              {isZh ? '技术细节问答' : 'Module FAQ'}
            </h2>
            <div className="mt-6 divide-y divide-[#15171C]/10 border-y border-[#15171C]/10">
              {feature.faqs[locale].map((faq, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={faq.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-4.5 text-left"
                    >
                      <span className="font-editorial text-[19px] text-[#15171C]">{faq.q}</span>
                      <SolarIcon
                        name="chevronDown"
                        size={19}
                        className={`shrink-0 text-[#525866] transition-transform duration-300 ${
                          open ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {open && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.24 }}
                          className="overflow-hidden"
                        >
                          <p className="pb-4.5 text-[14.5px] leading-[1.68] text-[#525866]">{faq.a}</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sequential Prev / Next Feature Switcher */}
          <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <a
              href={`/${locale}/features/${prevFeature.slug}/`}
              className="flex items-center gap-3 rounded-[18px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-5 transition-colors hover:border-[#15171C]/22 hover:bg-white"
            >
              <SolarIcon name="arrowLeft" size={18} className="text-[#525866]" />
              <div>
                <p className="text-[11.5px] text-[#666D7C]">{isZh ? '上一模块' : 'Previous module'}</p>
                <p className="text-[15px] font-semibold text-[#15171C]">{prevFeature.bentoTitle[locale]}</p>
              </div>
            </a>

            <a
              href={`/${locale}/features/${nextFeature.slug}/`}
              className="flex items-center justify-end gap-3 rounded-[18px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-5 text-right transition-colors hover:border-[#15171C]/22 hover:bg-white"
            >
              <div>
                <p className="text-[11.5px] text-[#666D7C]">{isZh ? '下一模块' : 'Next module'}</p>
                <p className="text-[15px] font-semibold text-[#15171C]">{nextFeature.bentoTitle[locale]}</p>
              </div>
              <SolarIcon name="arrowRight" size={18} className="text-[#525866]" />
            </a>
          </div>
        </div>
      </section>
    </AtelierShell>
  );
}
