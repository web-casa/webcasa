// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { getFeatureBySlug, type FeatureEntry } from '@/data/features-data';
import type { Locale } from '@/data/site-content';
import { ACCENT_HEX } from './AtelierChrome';
import { SolarIcon } from './SolarIcons';

function requireFeature(slug: string): FeatureEntry {
  const entry = getFeatureBySlug(slug);
  if (!entry) {
    throw new Error(`DebianBentoGrid missing required feature slug: ${slug}`);
  }
  return entry;
}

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
  const f0 = requireFeature('single-binary-turso');
  const f1 = requireFeature('security-and-offline-console');
  const f2 = requireFeature('pingora-reverse-proxy');
  const f3 = requireFeature('agentless-ssh');
  const f4 = requireFeature('mcp-ai-ops');
  const f5 = requireFeature('compose-and-git');
  const f6 = requireFeature('managed-databases');
  const f7 = requireFeature('restore-plan-and-pinning');
  const f8 = requireFeature('browser-pty-and-action-center');

  return (
    <div className="space-y-4">
      {/* Top Asymmetric Cluster: Left 7-col Heroic Card + Right 5-col Stacked Pair (mirrors ~/jietu/debian.png) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Module 1: Giant "2.0" Single-Binary Core Card */}
        <a
          href={`/${locale}/features/${f0.slug}/`}
          className="group relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-[24px] border border-transparent bg-[#E6EBFF] p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#3B5BFD]/30 hover:shadow-[0_20px_45px_rgba(21,23,28,0.06)] sm:p-8 lg:col-span-7 lg:row-span-2 lg:min-h-[456px]"
        >
          <div className="flex flex-1 flex-col justify-center py-6 select-none">
            <span className="text-[64px] font-semibold leading-none tracking-[-0.05em] text-[#3B5BFD] sm:text-[104px]">
              62 MB
            </span>
            <span className="mt-3 text-[16px] text-[#454B59]">
              {isZh ? '控制面、数据库和反向代理加在一起的空载内存' : 'Idle memory for the console, database and proxy combined'}
            </span>
            {/* Proportional to 310 / 62 / 1,676 of 2,048 MB (rounded to ~1,670 MB in copy) */}
            <div className="mt-8 flex h-12 overflow-hidden rounded-[12px]" aria-hidden="true">
              <span className="bg-[#B9C1D3]" style={{ width: '15.1%' }} />
              <span className="bg-[#C2500A]" style={{ width: '3%' }} />
              <span className="flex-1 bg-[#3B5BFD]" />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-[#454B59]">
              {(isZh
                ? [['#B9C1D3', '系统与 Docker 约 310 MB'], ['#C2500A', 'Web.Casa'], ['#3B5BFD', '2 GB 主机上留给应用约 1,670 MB']]
                : [['#B9C1D3', 'Linux and Docker, about 310 MB'], ['#C2500A', 'Web.Casa'], ['#3B5BFD', 'About 1,670 MB left for apps on a 2 GB host']]
              ).map(([color, label]) => (
                <span key={label} className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: color }} />
                  {label}
                </span>
              ))}
            </div>
          </div>
          <CardFooter feature={f0} locale={locale} />
        </a>

        {/* Module 2: Strikethrough Evolution Card (debian.png sources.list -> debian.sources homage) */}
        <a
          href={`/${locale}/features/${f1.slug}/`}
          className="group relative flex min-h-[218px] flex-col justify-between overflow-hidden rounded-[24px] border border-transparent bg-[#FFE9F0] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#D6336C]/30 hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7 lg:col-span-5"
        >
          <div className="flex flex-1 flex-wrap items-center justify-center gap-2.5 py-4 font-mono text-[15px] sm:text-[17px]">
            <span className="text-[#5B6170] line-through decoration-[#D6336C] decoration-2">
              {isZh ? '后台暴露公网' : 'Public admin port'}
            </span>
            <span className="text-[#5B6170]">&rarr;</span>
            <span className="font-semibold text-[#15171C]">{isZh ? '只在本机 127.0.0.1' : '127.0.0.1 only'}</span>
          </div>
          <CardFooter feature={f1} locale={locale} />
        </a>

        {/* Module 3: Three-Row Metric Evolution Card (debian.png kernel/python/gcc upgrade bars homage) */}
        <a
          href={`/${locale}/features/${f2.slug}/`}
          className="group relative flex min-h-[222px] flex-col justify-between overflow-hidden rounded-[24px] border border-transparent bg-[#E0F4E9] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#0E8754]/30 hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7 lg:col-span-5"
        >
          <div className="flex flex-1 flex-col justify-center gap-2 py-2 text-[13px]">
            {['app.example.com', '*.example.com'].map((host) => (
              <div key={host} className="flex items-center justify-between gap-3 rounded-[10px] bg-white px-3.5 py-2.5 shadow-[0_4px_14px_rgba(14,135,84,0.10)]">
                <span className="min-w-0 truncate font-mono text-[#15171C]">{host}</span>
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#0E8754]">
                  <SolarIcon name="shieldCheck" size={16} />
                  {isZh ? '证书自动续期' : 'Auto-renewing'}
                </span>
              </div>
            ))}
          </div>
          <CardFooter feature={f2} locale={locale} />
        </a>
      </div>

      {/* Lower 6 Symmetric Micro-Visual Cards (Modules 4–9): 2x3 on tablets, 3x2 on desktop */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Module 4: Concentric Medallion Shield (Agentless SSH & TOFU) */}
        <a
          href={`/${locale}/features/${f3.slug}/`}
          className="group relative flex min-h-[246px] flex-col justify-between overflow-hidden rounded-[24px] border border-transparent bg-[#FFEBDD] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#C2500A]/30 hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7"
        >
          <div className="flex flex-1 flex-col justify-center gap-2 py-2 text-[13px]">
            {['eu-frankfurt-01', 'us-east-02', 'ap-singapore-03'].map((host) => (
              <div key={host} className="flex items-center gap-2.5 rounded-[10px] bg-white px-3.5 py-2 shadow-[0_4px_14px_rgba(194,80,10,0.10)]">
                <SolarIcon name="ssh" size={17} className="text-[#C2500A]" />
                <span className="min-w-0 flex-1 truncate font-mono text-[#15171C]">{host}</span>
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#0E8754]" />
              </div>
            ))}
          </div>
          <CardFooter feature={f3} locale={locale} />
        </a>

        {/* Module 5: Tactile Toggle Pill (MCP Human Approval Gate - debian.png tmpfs toggle homage) */}
        <a
          href={`/${locale}/features/${f4.slug}/`}
          className="group relative flex min-h-[246px] flex-col justify-between overflow-hidden rounded-[24px] border border-transparent bg-[#FFE9F0] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#D6336C]/30 hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7"
        >
          <div className="flex flex-1 items-center py-2">
            <div className="w-full rounded-[12px] bg-white p-4 shadow-[0_8px_22px_rgba(214,51,108,0.14)]">
              <div className="text-[13px] font-semibold text-[#15171C]">
                {isZh ? 'AI 申请重启 worker' : 'AI wants to restart worker'}
              </div>
              <div className="mt-3 flex gap-2 text-[13px] font-semibold" aria-hidden="true">
                <span className="rounded-[8px] bg-[#D6336C] px-3.5 py-1.5 text-white">{isZh ? '批准' : 'Approve'}</span>
                <span className="rounded-[8px] bg-[#ECEEF3] px-3.5 py-1.5 text-[#15171C]">{isZh ? '拒绝' : 'Reject'}</span>
              </div>
            </div>
          </div>
          <CardFooter feature={f4} locale={locale} />
        </a>

        {/* Module 6: Precision Die Chip (Git, Compose & webcasa.json - debian.png riscv64 chip homage) */}
        <a
          href={`/${locale}/features/${f5.slug}/`}
          className="group relative flex min-h-[246px] flex-col justify-between overflow-hidden rounded-[24px] border border-transparent bg-[#E6EBFF] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#3B5BFD]/30 hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7"
        >
          <div className="grid flex-1 grid-cols-2 content-center gap-2 py-2 text-[13px] font-medium text-[#15171C]">
            {(
              [
                ['codeSquare', isZh ? 'Git 仓库' : 'Git repo'],
                ['box', 'Dockerfile'],
                ['compose', 'Compose'],
                ['windowFrame', isZh ? '静态站点' : 'Static site'],
              ] as const
            ).map(([icon, label]) => (
              <span key={label} className="flex min-w-0 items-center gap-1.5 rounded-[10px] bg-white px-2.5 py-2.5 shadow-[0_4px_14px_rgba(59,91,253,0.10)]">
                <SolarIcon name={icon} size={18} className="text-[#3B5BFD]" />
                <span className="truncate">{label}</span>
              </span>
            ))}
          </div>
          <CardFooter feature={f5} locale={locale} />
        </a>

        {/* Module 7: 7-Engine Self-Hosted DBaaS Matrix */}
        <a
          href={`/${locale}/dbaas/`}
          className="group relative flex min-h-[246px] flex-col justify-between overflow-hidden rounded-[24px] border border-transparent bg-[#E0F4E9] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#0E8754]/30 hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7"
        >
          <div className="flex flex-1 flex-wrap content-center gap-1.5 py-2 text-[12.5px] font-medium text-[#15171C]">
            {[
              ['postgresql', 'PostgreSQL'],
              ['mysql', 'MySQL'],
              ['mariadb', 'MariaDB'],
              ['redis', 'Redis'],
              ['valkey', 'Valkey'],
              ['mongodb', 'MongoDB'],
              ['wodenbase', 'WodenBase'],
            ].map(([icon, label]) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 rounded-[9px] bg-white px-2.5 py-1.5 shadow-[0_4px_12px_rgba(14,135,84,0.10)]"
              >
                <img src={`/icons/${icon}.svg`} alt="" width={16} height={16} className="h-4 w-4 shrink-0 object-contain" />
                <span>{label}</span>
              </span>
            ))}
          </div>
          <CardFooter feature={f6} locale={locale} />
        </a>

        {/* Module 8: Golden Deployment Pinning & Restore Plan Diff */}
        <a
          href={`/${locale}/features/${f7.slug}/`}
          className="group relative flex min-h-[246px] flex-col justify-between overflow-hidden rounded-[24px] border border-transparent bg-[#FFEBDD] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#C2500A]/30 hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7"
        >
          <div className="flex flex-1 flex-wrap items-center justify-center gap-2 py-4 font-mono text-[12px]">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#C2500A] px-3 py-1.5 font-semibold text-white shadow-xs">
              <SolarIcon name="pin" size={14} />
              <span>#18 Pinned</span>
            </span>
            <span className="text-[#5B6170]">&rarr;</span>
            <span className="rounded-full border border-[#15171C]/12 bg-white px-3 py-1.5 font-medium text-[#15171C]">
              Restore Plan
            </span>
          </div>
          <CardFooter feature={f7} locale={locale} />
        </a>

        {/* Module 9: Live russh WebSocket PTY & Action Center */}
        <a
          href={`/${locale}/features/${f8.slug}/`}
          className="group relative flex min-h-[246px] flex-col justify-between overflow-hidden rounded-[24px] border border-transparent bg-[#E6EBFF] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-[#3B5BFD]/30 hover:shadow-[0_18px_40px_rgba(21,23,28,0.05)] sm:p-7"
        >
          <div className="flex flex-1 items-center justify-center py-4">
            <div className="max-w-full overflow-x-auto whitespace-nowrap rounded-[14px] border border-[#15171C]/12 bg-[#15171C] px-4 py-3 font-mono text-[12px] text-white shadow-md">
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
