// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { getFeatureBySlug } from '@/data/features-data';
import {
  COMPARISONS_LIST,
  SOLUTIONS_LIST,
  type ComparisonEntry,
  type SolutionEntry,
} from '@/data/seo-pages-data';
import type { Locale } from '@/data/site-content';
import { ACCENT_HEX, AtelierShell } from './AtelierChrome';
import { HighlightedCode } from './HighlightedCode';
import { ProductWindowFrame } from './ProductShowcase';
import { SolarIcon } from './SolarIcons';

export function CompareHubView({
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
        <div className="mx-auto max-w-[1140px] px-4 sm:px-8">
          <nav className="flex items-center gap-2 text-[13px] text-[#666D7C]">
            <a href={`/${locale}/`} className="hover:text-[#15171C]">
              {isZh ? '首页' : 'Home'}
            </a>
            <span>/</span>
            <span className="font-medium text-[#15171C]">
              {isZh ? '开源架构选型对比' : 'Architecture Comparisons'}
            </span>
          </nav>

          <h1
            className={`edition-display mt-6 max-w-[880px] font-editorial font-normal leading-[1.12] tracking-[-0.03em] text-[#15171C] ${
              isZh ? 'text-[32px] sm:text-[46px]' : 'text-[36px] sm:text-[50px]'
            }`}
          >
            {isZh
              ? '透明客观的自托管 PaaS 架构选型'
              : 'Transparent PaaS architecture comparisons'}
          </h1>
          <p className="mt-4 max-w-[64ch] text-[17px] leading-[1.65] text-[#525866]">
            {isZh
              ? '每一款优秀的开源工具都有其最佳适用边界。我们基于公开架构事实，从控制面内存预算、反代引擎、多机 SSH 连接方式与 AI 运维治理四个维度提供客观选型参考。'
              : 'Every open-source deployment platform makes distinct systems trade-offs. Compare control-plane memory footprint, reverse-proxy design, multi-host orchestration, and AI governance side by side.'}
          </p>

          <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2">
            {COMPARISONS_LIST.map((item) => {
              const accent = ACCENT_HEX[item.accent];
              return (
                <a
                  key={item.slug}
                  href={`/${locale}/compare/${item.slug}/`}
                  className="group flex flex-col justify-between rounded-[24px] border border-[#15171C]/[0.08] bg-white p-7 shadow-[0_12px_32px_rgba(21,23,28,0.03)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#15171C]/22 hover:shadow-[0_18px_42px_rgba(21,23,28,0.06)] sm:p-8"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-[13px]"
                        style={{ backgroundColor: accent.soft, color: accent.main }}
                      >
                        <SolarIcon name={item.icon} size={23} />
                      </div>
                      <span className="rounded-full bg-[#F7F8FA] px-3 py-1 font-mono text-[11px] font-medium text-[#525866]">
                        vs {item.competitorName}
                      </span>
                    </div>
                    <h2 className="mt-6 font-editorial text-[25px] leading-[1.2] text-[#15171C]">
                      Web.Casa 2.0 vs {item.competitorName}
                    </h2>
                    <p className="mt-2.5 text-[14.5px] leading-[1.65] text-[#525866]">
                      {item.cardSummary[locale]}
                    </p>
                  </div>

                  <div className="mt-7 flex items-center gap-1.5 text-[13.5px] font-semibold text-[#3B5BFD]">
                    <span>{isZh ? '阅读完整架构对比表' : 'Read side-by-side matrix'}</span>
                    <SolarIcon
                      name="arrowRight"
                      size={15}
                      className="transition-transform duration-300 group-hover:translate-x-1"
                    />
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>
    </AtelierShell>
  );
}

export function CompareDetailView({
  locale,
  entry,
  currentPath,
}: {
  locale: Locale;
  entry: ComparisonEntry;
  currentPath: string;
}) {
  const isZh = locale === 'zh';
  const accent = ACCENT_HEX[entry.accent];
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const relatedFeatures = entry.relatedFeatures
    .map((s) => getFeatureBySlug(s))
    .filter((v): v is NonNullable<typeof v> => Boolean(v));

  return (
    <AtelierShell locale={locale} currentPath={currentPath}>
      <section className="border-b border-[#15171C]/[0.07] bg-white pt-12 pb-20 md:pt-18 md:pb-24">
        <div className="mx-auto max-w-[1100px] px-4 sm:px-8">
          <nav className="flex flex-wrap items-center gap-2 text-[13px] text-[#666D7C]">
            <a href={`/${locale}/`} className="hover:text-[#15171C]">
              {isZh ? '首页' : 'Home'}
            </a>
            <span>/</span>
            <a href={`/${locale}/compare/`} className="hover:text-[#15171C]">
              {isZh ? '选型对比' : 'Compare'}
            </a>
            <span>/</span>
            <span className="font-medium text-[#15171C]">vs {entry.competitorName}</span>
          </nav>

          <div
            className="mt-7 inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-[12px] font-semibold"
            style={{ backgroundColor: accent.soft, borderColor: accent.border, color: accent.main }}
          >
            <SolarIcon name={entry.icon} size={16} />
            <span>Web.Casa 2.0 vs {entry.competitorName}</span>
          </div>

          <h1
            className={`edition-display mt-5 max-w-[900px] font-editorial font-normal leading-[1.12] tracking-[-0.03em] text-[#15171C] ${
              isZh ? 'text-[30px] sm:text-[44px]' : 'text-[34px] sm:text-[48px]'
            }`}
          >
            {entry.h1[locale]}
          </h1>
          <p className="mt-5 max-w-[66ch] text-[16.5px] leading-[1.68] text-[#525866]">
            {entry.lead[locale]}
          </p>

          {/* Feature Comparison Matrix */}
          <div className="mt-12 overflow-hidden rounded-[22px] border border-[#15171C]/10 bg-[#F7F8FA]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left">
                <thead>
                  <tr className="border-b border-[#15171C]/10 bg-white text-[13px] font-semibold text-[#15171C]">
                    <th className="w-[26%] py-4 pl-6 pr-4">
                      {isZh ? '架构评估维度' : 'Architectural Dimension'}
                    </th>
                    <th className="w-[38%] bg-[#3B5BFD]/[0.04] px-5 py-4 text-[#3B5BFD]">
                      <div className="flex items-center gap-2">
                        <img src="/webcasa-icon.svg" alt="" className="h-5 w-5 rounded-[5px]" />
                        <span>Web.Casa 2.0</span>
                      </div>
                    </th>
                    <th className="w-[36%] py-4 pr-6 pl-5 text-[#525866]">{entry.competitorName}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#15171C]/[0.07] bg-white text-[14px]">
                  {entry.rows[locale].map((r) => (
                    <tr key={r.dimension}>
                      <td className="py-4 pl-6 pr-4 font-medium text-[#15171C]">{r.dimension}</td>
                      <td className="bg-[#3B5BFD]/[0.025] px-5 py-4 font-medium text-[#15171C]">
                        <div className="flex items-start gap-2">
                          <SolarIcon name="check" size={18} className="mt-0.5 shrink-0 text-[#0E8754]" />
                          <span>{r.webcasa}</span>
                        </div>
                      </td>
                      <td className="py-4 pr-6 pl-5 text-[#525866]">{r.other}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-[#15171C]/[0.07] bg-[#F7F8FA] px-4 py-2 font-mono text-[11px] text-[#666D7C] sm:hidden">
              <span>{isZh ? '左右滑动查看三列完整对比' : 'Swipe horizontally for all 3 columns'}</span>
              <span>&rarr;</span>
            </div>
          </div>
        </div>
      </section>

      {/* Balanced Decision Guide */}
      <section className="py-20 md:py-26">
        <div className="mx-auto max-w-[1100px] px-4 sm:px-8">
          {/* 2-Up Real Web.Casa 2.0 Console Preview */}
          <div className="mb-16">
            <h2 className="font-editorial text-[26px] text-[#15171C] sm:text-[32px]">
              {isZh ? 'Web.Casa 2.0 真实生产控制台界面' : 'Inside the Web.Casa 2.0 production console'}
            </h2>
            <p className="mt-2 text-[15px] text-[#525866]">
              {isZh
                ? '单二进制内置完整双语 Atelier 界面，点击任意截图可全屏放大核验细节。'
                : 'Shipped inside the single binary with zero external CDN requests. Click either screen to zoom @2x.'}
            </p>
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <ProductWindowFrame
                screenId={entry.productScreens[0]}
                locale={locale}
                allowThemeToggle
              />
              <ProductWindowFrame
                screenId={entry.productScreens[1]}
                locale={locale}
                allowThemeToggle
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-7 md:grid-cols-2">
            <div className="rounded-[22px] border border-[#15171C]/[0.08] bg-white p-7 sm:p-8">
              <h2 className="font-editorial text-[24px] text-[#15171C]">
                {isZh
                  ? `何时适合继续选择 ${entry.competitorName}`
                  : `When ${entry.competitorName} is a strong fit`}
              </h2>
              <ul className="mt-5 space-y-3.5 text-[14.5px] leading-[1.65] text-[#525866]">
                {entry.whenChooseOther[locale].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <SolarIcon name="checklist" size={19} className="mt-0.5 shrink-0 text-[#666D7C]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[22px] border border-[#3B5BFD]/25 bg-white p-7 shadow-[0_14px_38px_rgba(59,91,253,0.06)] sm:p-8">
              <h2 className="font-editorial text-[24px] text-[#15171C]">
                {isZh ? '何时 Web.Casa 2.0 更契合你' : 'When Web.Casa 2.0 is the better choice'}
              </h2>
              <ul className="mt-5 space-y-3.5 text-[14.5px] leading-[1.65] text-[#15171C]">
                {entry.whenChooseWebcasa[locale].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <SolarIcon name="check" size={19} className="mt-0.5 shrink-0 text-[#0E8754]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 3-Step Migration Path */}
          <div className="mt-16">
            <h2 className="font-editorial text-[28px] text-[#15171C] sm:text-[36px]">
              {isZh ? '三步平滑迁移路径' : 'Three-step zero-disruption adoption'}
            </h2>
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {entry.migrationSteps[locale].map((step, i) => (
                <div
                  key={step.title}
                  className="rounded-[20px] border border-[#15171C]/[0.08] bg-white p-6"
                >
                  <span className="font-mono text-[12px] font-bold text-[#3B5BFD]">0{i + 1}</span>
                  <h3 className="mt-3 font-editorial text-[21px] text-[#15171C]">{step.title}</h3>
                  <p className="mt-2 text-[14px] leading-[1.65] text-[#525866]">{step.body}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Related Core Features */}
          <div className="mt-16">
            <h2 className="font-editorial text-[26px] text-[#15171C]">
              {isZh ? '深入了解相关底层模块' : 'Explore the underlying capabilities'}
            </h2>
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              {relatedFeatures.map((f) => {
                const fa = ACCENT_HEX[f.accent];
                return (
                  <a
                    key={f.slug}
                    href={`/${locale}/features/${f.slug}/`}
                    className="group rounded-[18px] border border-[#15171C]/[0.08] bg-white p-5 transition-all hover:border-[#15171C]/22 hover:shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <SolarIcon name={f.icon} size={22} style={{ color: fa.main }} />
                      <SolarIcon name="arrowUpRight" size={15} className="text-[#666D7C]" />
                    </div>
                    <h3 className="mt-3.5 text-[15.5px] font-semibold text-[#15171C]">
                      {f.bentoTitle[locale]}
                    </h3>
                    <p className="mt-1 text-[13px] leading-[1.55] text-[#525866]">
                      {f.bentoSubtitle[locale]}
                    </p>
                  </a>
                );
              })}
            </div>
          </div>

          {/* FAQ + CTA */}
          <div className="mt-16">
            <h2 className="font-editorial text-[26px] text-[#15171C]">
              {isZh ? '常见选型疑问' : 'Selection FAQ'}
            </h2>
            <div className="mt-5 divide-y divide-[#15171C]/10 border-y border-[#15171C]/10">
              {entry.faqs[locale].map((faq, idx) => {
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

          <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-[24px] bg-[#15171C] p-8 text-white sm:flex-row sm:items-center sm:p-10">
            <div>
              <h2 className="font-editorial text-[24px] sm:text-[30px]">
                {isZh ? '在一台 2 GB 测试机上亲自实测对比' : 'Benchmark it yourself on a 2 GB Linux VPS'}
              </h2>
              <p className="mt-1.5 text-[14px] text-zinc-400">
                {isZh
                  ? '单二进制安装全程不到 90 秒，MIT OR Apache-2.0 永久免费开源。'
                  : 'Installs in 90 seconds with SHA-256 verification. MIT OR Apache-2.0 open source.'}
              </p>
            </div>
            <a
              href={`/${locale}/install/`}
              className="inline-flex shrink-0 items-center gap-2 rounded-[10px] bg-white px-5 py-3 text-[13.5px] font-semibold text-[#15171C] transition-transform hover:-translate-y-0.5"
            >
              <SolarIcon name="bolt" size={17} className="text-[#3B5BFD]" />
              <span>{isZh ? '获取一键安装命令' : 'Get install command'}</span>
            </a>
          </div>
        </div>
      </section>
    </AtelierShell>
  );
}

export function SolutionsHubView({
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
        <div className="mx-auto max-w-[1140px] px-4 sm:px-8">
          <nav className="flex items-center gap-2 text-[13px] text-[#666D7C]">
            <a href={`/${locale}/`} className="hover:text-[#15171C]">
              {isZh ? '首页' : 'Home'}
            </a>
            <span>/</span>
            <span className="font-medium text-[#15171C]">
              {isZh ? '场景解决方案' : 'Deployment Solutions'}
            </span>
          </nav>

          <h1
            className={`edition-display mt-6 max-w-[880px] font-editorial font-normal leading-[1.12] tracking-[-0.03em] text-[#15171C] ${
              isZh ? 'text-[32px] sm:text-[46px]' : 'text-[36px] sm:text-[50px]'
            }`}
          >
            {isZh
              ? '面向真实生产痛点的基础设施方案'
              : 'Reference blueprints for Linux fleets'}
          </h1>
          <p className="mt-4 max-w-[64ch] text-[17px] leading-[1.65] text-[#525866]">
            {isZh
              ? '无论你是在单台 2 GB 轻量云主机上高密度部署应用，还是跨机房通过无 Agent SSH 与 Claude/Codex 协同管理生产集群，这里都有经过实机验证的拓扑指南。'
              : 'Proven blueprints for running high-density 2 GB VPS hosts, multi-provider SSH fleets, and human-approved MCP AI operations.'}
          </p>

          <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2">
            {SOLUTIONS_LIST.map((sol) => {
              const accent = ACCENT_HEX[sol.accent];
              return (
                <a
                  key={sol.slug}
                  href={`/${locale}/solutions/${sol.slug}/`}
                  className="group flex flex-col justify-between rounded-[24px] border border-[#15171C]/[0.08] bg-white p-7 shadow-[0_12px_32px_rgba(21,23,28,0.03)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#15171C]/22 hover:shadow-[0_18px_42px_rgba(21,23,28,0.06)] sm:p-8"
                >
                  <div>
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-[13px]"
                      style={{ backgroundColor: accent.soft, color: accent.main }}
                    >
                      <SolarIcon name={sol.icon} size={23} />
                    </div>
                    <h2 className="mt-6 font-editorial text-[25px] leading-[1.2] text-[#15171C]">
                      {sol.cardTitle[locale]}
                    </h2>
                    <p className="mt-2.5 text-[14.5px] leading-[1.65] text-[#525866]">
                      {sol.cardSummary[locale]}
                    </p>
                  </div>

                  <div className="mt-7 flex items-center gap-1.5 text-[13.5px] font-semibold text-[#3B5BFD]">
                    <span>{isZh ? '查看架构账本与实施步骤' : 'View architecture blueprint'}</span>
                    <SolarIcon
                      name="arrowRight"
                      size={15}
                      className="transition-transform duration-300 group-hover:translate-x-1"
                    />
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>
    </AtelierShell>
  );
}

export function SolutionDetailView({
  locale,
  entry,
  currentPath,
}: {
  locale: Locale;
  entry: SolutionEntry;
  currentPath: string;
}) {
  const isZh = locale === 'zh';
  const accent = ACCENT_HEX[entry.accent];
  const [copied, setCopied] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const relatedFeatures = entry.relatedFeatures
    .map((s) => getFeatureBySlug(s))
    .filter((v): v is NonNullable<typeof v> => Boolean(v));

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(entry.codeSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <AtelierShell locale={locale} currentPath={currentPath}>
      <section className="border-b border-[#15171C]/[0.07] bg-white pt-12 pb-20 md:pt-18 md:pb-24">
        <div className="mx-auto max-w-[1100px] px-4 sm:px-8">
          <nav className="flex flex-wrap items-center gap-2 text-[13px] text-[#666D7C]">
            <a href={`/${locale}/`} className="hover:text-[#15171C]">
              {isZh ? '首页' : 'Home'}
            </a>
            <span>/</span>
            <a href={`/${locale}/solutions/`} className="hover:text-[#15171C]">
              {isZh ? '场景方案' : 'Solutions'}
            </a>
            <span>/</span>
            <span className="font-medium text-[#15171C]">{entry.cardTitle[locale]}</span>
          </nav>

          <div
            className="mt-7 inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-[12px] font-semibold"
            style={{ backgroundColor: accent.soft, borderColor: accent.border, color: accent.main }}
          >
            <SolarIcon name={entry.icon} size={16} />
            <span>{entry.cardTitle[locale]}</span>
          </div>

          <h1
            className={`edition-display mt-5 max-w-[900px] font-editorial font-normal leading-[1.12] tracking-[-0.03em] text-[#15171C] ${
              isZh ? 'text-[30px] sm:text-[44px]' : 'text-[34px] sm:text-[48px]'
            }`}
          >
            {entry.h1[locale]}
          </h1>
          <p className="mt-5 max-w-[66ch] text-[16.5px] leading-[1.68] text-[#525866]">
            {entry.lead[locale]}
          </p>

          {/* Resource / Governance Ledger */}
          <div className="mt-12 rounded-[22px] border border-[#15171C]/10 bg-[#F7F8FA] p-6 sm:p-8">
            <h2 className="font-editorial text-[24px] text-[#15171C]">
              {entry.budgetTitle[locale]}
            </h2>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {entry.budgetItems[locale].map((b) => (
                <div
                  key={b.item}
                  className="rounded-[16px] border border-[#15171C]/[0.07] bg-white p-5"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <span className="text-[14px] font-semibold text-[#15171C]">{b.item}</span>
                    <span
                      className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 font-mono text-[12px] font-semibold"
                      style={{ backgroundColor: accent.soft, color: accent.main }}
                    >
                      {b.spec}
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] text-[#525866]">{b.note}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Authentic Product Screen for This Solution Blueprint */}
          <div className="mt-12">
            <ProductWindowFrame
              screenId={entry.productScreen}
              locale={locale}
              allowThemeToggle
              priority
            />
          </div>
        </div>
      </section>

      <section className="py-20 md:py-26">
        <div className="mx-auto max-w-[1100px] px-4 sm:px-8">
          <h2 className="font-editorial text-[28px] text-[#15171C] sm:text-[38px]">
            {isZh ? '分步落地实施蓝图' : 'Step-by-step implementation blueprint'}
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {entry.steps[locale].map((s, i) => (
              <div
                key={s.title}
                className="rounded-[20px] border border-[#15171C]/[0.08] bg-white p-6"
              >
                <span className="font-mono text-[12px] font-bold" style={{ color: accent.main }}>
                  0{i + 1}
                </span>
                <h3 className="mt-3 font-editorial text-[21px] text-[#15171C]">{s.title}</h3>
                <p className="mt-2 text-[14px] leading-[1.65] text-[#525866]">{s.body}</p>
              </div>
            ))}
          </div>

          {/* Command Box */}
          <div className="mt-12 rounded-[22px] bg-[#15171C] p-6 text-white sm:p-8">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-2">
                <SolarIcon name="fileTerminal" size={17} className="text-[#8EA2FF]" />
                <span className="font-mono text-[12px] text-zinc-300">
                  {isZh ? '快速启动指令' : 'Quickstart snippet'}
                </span>
                <span className="rounded-md bg-white/[0.08] px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wider text-zinc-400">
                  {entry.codeLang === 'json' ? 'json' : 'bash'}
                </span>
              </div>
              <button
                type="button"
                onClick={copyCode}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-white/15 bg-white/10 px-3 py-1 text-[12px] font-medium text-white hover:bg-white/20"
              >
                <SolarIcon
                  name={copied ? 'check' : 'copy'}
                  size={14}
                  className={copied ? 'text-emerald-400' : 'text-[#8EA2FF]'}
                />
                <span>{copied ? (isZh ? '已复制' : 'Copied') : isZh ? '复制' : 'Copy'}</span>
              </button>
            </div>
            <div className="mt-4 rounded-[14px] border border-white/[0.07] bg-[#0D0F13] p-4 sm:p-5">
              <HighlightedCode code={entry.codeSnippet} />
            </div>
          </div>

          {/* Linked Feature Modules */}
          <div className="mt-16">
            <h2 className="font-editorial text-[26px] text-[#15171C]">
              {isZh ? '该方案依赖的核心模块' : 'Core capabilities powering this blueprint'}
            </h2>
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              {relatedFeatures.map((f) => {
                const fa = ACCENT_HEX[f.accent];
                return (
                  <a
                    key={f.slug}
                    href={`/${locale}/features/${f.slug}/`}
                    className="group rounded-[18px] border border-[#15171C]/[0.08] bg-white p-5 transition-all hover:border-[#15171C]/22 hover:shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <SolarIcon name={f.icon} size={22} style={{ color: fa.main }} />
                      <SolarIcon name="arrowUpRight" size={15} className="text-[#666D7C]" />
                    </div>
                    <h3 className="mt-3.5 text-[15.5px] font-semibold text-[#15171C]">
                      {f.bentoTitle[locale]}
                    </h3>
                    <p className="mt-1 text-[13px] leading-[1.55] text-[#525866]">
                      {f.bentoSubtitle[locale]}
                    </p>
                  </a>
                );
              })}
            </div>
          </div>

          {/* FAQ */}
          <div className="mt-16">
            <h2 className="font-editorial text-[26px] text-[#15171C]">
              {isZh ? '场景常见问答' : 'Blueprint FAQ'}
            </h2>
            <div className="mt-5 divide-y divide-[#15171C]/10 border-y border-[#15171C]/10">
              {entry.faqs[locale].map((faq, idx) => {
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
        </div>
      </section>
    </AtelierShell>
  );
}
