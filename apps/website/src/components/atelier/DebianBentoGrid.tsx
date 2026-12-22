// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { FEATURES_LIST, type FeatureEntry } from '@/data/features-data';
import type { Locale } from '@/data/site-content';
import { ACCENT_HEX } from './AtelierChrome';
import { SolarIcon } from './SolarIcons';

function CardFooter({ feature, locale }: { feature: FeatureEntry; locale: Locale }) {
  const accent = ACCENT_HEX[feature.accent];
  return (
    <div className="relative z-10 mt-auto pt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SolarIcon name={feature.icon} size={20} style={{ color: accent.main }} />
          <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-[#15171C]">
            {feature.bentoTitle[locale]}
          </h3>
        </div>
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#525866] opacity-70 ring-1 ring-[#15171C]/[0.07] transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100 group-hover:text-[#15171C]"
          aria-hidden="true"
        >
          <SolarIcon name="arrowUpRight" size={14} />
        </span>
      </div>
      <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#5B6170]">
        {feature.bentoSubtitle[locale]}
      </p>
    </div>
  );
}

export function DebianBentoGrid({ locale }: { locale: Locale }) {
  const isZh = locale === 'zh';
  const [f0, f1, f2, f3, f4, f5, f6, f7, f8] = FEATURES_LIST;

  return (
    <div className="space-y-4">
      {/* Top Asymmetric Cluster: Left 7-col Heroic Card + Right 5-col Stacked Pair (mirrors ~/jietu/debian.png) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Module 1: Giant "2.0" Single-Binary Core Card */}
        <a
          href={`/${locale}/features/${f0.slug}/`}
          className="group relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-[24px] border border-[#15171C]/[0.07] bg-[#F4F5F9] p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#3B5BFD]/30 hover:bg-white hover:shadow-[0_20px_45px_rgba(21,23,28,0.06)] sm:p-8 lg:col-span-7 lg:row-span-2 lg:min-h-[456px]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 38% 36%, rgba(59, 91, 253, 0.14), rgba(59, 91, 253, 0.03) 50%, transparent 74%)',
          }}
        >
          <div className="flex flex-1 flex-col items-center justify-center py-6 select-none">
            <span className="font-geist text-[108px] font-bold leading-none tracking-[-0.06em] text-[#3B5BFD] transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.03] sm:text-[148px]">
              2.0
            </span>
            <span className="mt-3 rounded-full border border-[#3B5BFD]/20 bg-white/85 px-3.5 py-1 font-mono text-[11.5px] font-medium text-[#1F2D6B] shadow-2xs">
              webcasa + webcasa.db (Turso WAL)
            </span>
          </div>
          <CardFooter feature={f0} locale={locale} />
        </a>

        {/* Module 2: Strikethrough Evolution Card (debian.png sources.list -> debian.sources homage) */}
        <a
          href={`/${locale}/features/${f1.slug}/`}
          className="group relative flex min-h-[218px] flex-col justify-between overflow-hidden rounded-[24px] border border-[#15171C]/[0.07] bg-[#F5F6F9] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#D6336C]/30 hover:bg-white hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7 lg:col-span-5"
          style={{
            backgroundImage:
              'radial-gradient(circle at 52% 40%, rgba(214, 51, 108, 0.09), transparent 68%)',
          }}
        >
          <div className="flex flex-1 flex-wrap items-center justify-center gap-2.5 py-4 font-mono text-[15px] sm:text-[17px]">
            <span className="text-[#8B92A2] line-through decoration-[#D6336C] decoration-2">
              0.0.0.0 + CDN
            </span>
            <span className="text-[#9BA2B0]">&rarr;</span>
            <span className="font-semibold text-[#15171C]">127.0.0.1 + offline</span>
          </div>
          <CardFooter feature={f1} locale={locale} />
        </a>

        {/* Module 3: Three-Row Metric Evolution Card (debian.png kernel/python/gcc upgrade bars homage) */}
        <a
          href={`/${locale}/features/${f2.slug}/`}
          className="group relative flex min-h-[222px] flex-col justify-between overflow-hidden rounded-[24px] border border-[#15171C]/[0.07] bg-[#F5F6F9] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#0E8754]/30 hover:bg-white hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7 lg:col-span-5"
          style={{
            backgroundImage:
              'radial-gradient(circle at 52% 40%, rgba(14, 135, 84, 0.09), transparent 68%)',
          }}
        >
          <div className="mx-auto flex w-full max-w-[330px] flex-1 flex-col justify-center gap-2.5 py-2 font-mono text-[12px]">
            {[
              { k: 'swap', pct: 'w-[86%]', from: 'disk', to: '4.2ms' },
              { k: 'acme', pct: 'w-[92%]', from: 'HTTP', to: 'DNS-01' },
              { k: 'drop', pct: 'w-full', from: 'reload', to: '0 sock' },
            ].map((row) => (
              <div key={row.k} className="grid grid-cols-12 items-center gap-2">
                <span className="col-span-3 text-[#666D7C]">{row.k}</span>
                <div className="col-span-5 h-1.5 overflow-hidden rounded-full bg-[#15171C]/[0.08]">
                  <div className={`h-full rounded-full bg-[#0E8754] ${row.pct}`} />
                </div>
                <span className="col-span-4 text-right text-[11px] text-[#666D7C]">
                  {row.from} &rarr; <strong className="text-[#15171C]">{row.to}</strong>
                </span>
              </div>
            ))}
          </div>
          <CardFooter feature={f2} locale={locale} />
        </a>
      </div>

      {/* Middle Row: 3 Symmetric Micro-Visual Cards (Modules 4, 5, 6) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Module 4: Concentric Medallion Shield (Agentless SSH & TOFU) */}
        <a
          href={`/${locale}/features/${f3.slug}/`}
          className="group relative flex min-h-[246px] flex-col justify-between overflow-hidden rounded-[24px] border border-[#15171C]/[0.07] bg-[#F5F6F9] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#C2500A]/30 hover:bg-white hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 38%, rgba(194, 80, 10, 0.10), transparent 66%)',
          }}
        >
          <div className="flex flex-1 items-center justify-center py-4">
            <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[#C2500A]/25 bg-white/70 p-2 shadow-2xs transition-transform duration-500 group-hover:scale-105">
              <div className="flex h-full w-full items-center justify-center rounded-full bg-[#C2500A] text-white shadow-sm">
                <SolarIcon name="shieldCheck" size={30} />
              </div>
            </div>
          </div>
          <CardFooter feature={f3} locale={locale} />
        </a>

        {/* Module 5: Tactile Toggle Pill (MCP Human Approval Gate - debian.png tmpfs toggle homage) */}
        <a
          href={`/${locale}/features/${f4.slug}/`}
          className="group relative flex min-h-[246px] flex-col justify-between overflow-hidden rounded-[24px] border border-[#15171C]/[0.07] bg-[#F5F6F9] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#D6336C]/30 hover:bg-white hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7"
          style={{
            backgroundImage:
              'radial-gradient(circle at 55% 38%, rgba(214, 51, 108, 0.11), transparent 66%)',
          }}
        >
          <div className="flex flex-1 items-center justify-center gap-3.5 py-4">
            <span className="font-mono text-[13px] font-medium text-[#525866]">
              {isZh ? 'human_gate' : 'human_gate'}
            </span>
            <div className="flex h-10 w-18 items-center justify-end rounded-full bg-[#D6336C] p-1 shadow-[0_6px_18px_rgba(214,51,108,0.28)]">
              <span className="h-8 w-8 rounded-full bg-white shadow-sm transition-transform duration-300 group-hover:scale-95" />
            </div>
          </div>
          <CardFooter feature={f4} locale={locale} />
        </a>

        {/* Module 6: Precision Die Chip (Git, Compose & webcasa.json - debian.png riscv64 chip homage) */}
        <a
          href={`/${locale}/features/${f5.slug}/`}
          className="group relative flex min-h-[246px] flex-col justify-between overflow-hidden rounded-[24px] border border-[#15171C]/[0.07] bg-[#F5F6F9] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#3B5BFD]/30 hover:bg-white hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 38%, rgba(59, 91, 253, 0.10), transparent 66%)',
          }}
        >
          <div className="flex flex-1 items-center justify-center py-4">
            <div className="flex h-20 w-20 items-center justify-center rounded-[20px] border border-[#3B5BFD]/25 bg-white/85 shadow-[0_8px_22px_rgba(59,91,253,0.08)] transition-transform duration-500 group-hover:scale-105">
              <SolarIcon name="compose" size={32} className="text-[#3B5BFD]" />
            </div>
          </div>
          <CardFooter feature={f5} locale={locale} />
        </a>
      </div>

      {/* Bottom Row: 3 Symmetric Micro-Visual Cards (Modules 7, 8, 9) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Module 7: 4-Engine Managed Database Matrix */}
        <a
          href={`/${locale}/features/${f6.slug}/`}
          className="group relative flex min-h-[246px] flex-col justify-between overflow-hidden rounded-[24px] border border-[#15171C]/[0.07] bg-[#F5F6F9] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#0E8754]/30 hover:bg-white hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 38%, rgba(14, 135, 84, 0.10), transparent 66%)',
          }}
        >
          <div className="flex flex-1 items-center justify-center py-4">
            <div className="grid grid-cols-2 gap-2 font-mono text-[11.5px] font-semibold">
              {['PG 18', 'Redis', 'Mongo', 'MariaDB'].map((db) => (
                <span
                  key={db}
                  className="rounded-[10px] border border-[#0E8754]/20 bg-white/90 px-3 py-1.5 text-center text-[#15171C] shadow-2xs"
                >
                  {db}
                </span>
              ))}
            </div>
          </div>
          <CardFooter feature={f6} locale={locale} />
        </a>

        {/* Module 8: Golden Deployment Pinning & Restore Plan Diff */}
        <a
          href={`/${locale}/features/${f7.slug}/`}
          className="group relative flex min-h-[246px] flex-col justify-between overflow-hidden rounded-[24px] border border-[#15171C]/[0.07] bg-[#F5F6F9] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#C2500A]/30 hover:bg-white hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 38%, rgba(194, 80, 10, 0.10), transparent 66%)',
          }}
        >
          <div className="flex flex-1 items-center justify-center gap-2 py-4 font-mono text-[12px]">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#C2500A] px-3 py-1.5 font-semibold text-white shadow-xs">
              <SolarIcon name="pin" size={14} />
              <span>#18 Pinned</span>
            </span>
            <span className="text-[#8B92A2]">&rarr;</span>
            <span className="rounded-full border border-[#15171C]/12 bg-white px-3 py-1.5 font-medium text-[#15171C]">
              Restore Plan
            </span>
          </div>
          <CardFooter feature={f7} locale={locale} />
        </a>

        {/* Module 9: Live russh WebSocket PTY & Action Center */}
        <a
          href={`/${locale}/features/${f8.slug}/`}
          className="group relative flex min-h-[246px] flex-col justify-between overflow-hidden rounded-[24px] border border-[#15171C]/[0.07] bg-[#F5F6F9] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#3B5BFD]/30 hover:bg-white hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 38%, rgba(59, 91, 253, 0.10), transparent 66%)',
          }}
        >
          <div className="flex flex-1 items-center justify-center py-4">
            <div className="rounded-[14px] border border-[#15171C]/12 bg-[#15171C] px-4 py-3 font-mono text-[12px] text-white shadow-md">
              <span className="text-[#79C0FF]">russh</span>{' '}
              <span className="text-zinc-500">&gt;</span>{' '}
              <span className="text-[#FFA657]">docker</span>{' '}
              <span className="text-[#7EE787]">exec</span>{' '}
              <span className="text-[#D2A8FF]">-it</span>{' '}
              <span className="text-[#A5D6FF]">app</span> sh
            </div>
          </div>
          <CardFooter feature={f8} locale={locale} />
        </a>
      </div>
    </div>
  );
}
