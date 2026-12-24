// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useId, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { SHARED_FAQ, SITE_META, TECH_LOGOS, type Locale } from '@/data/site-content';
import { COMPARISONS_LIST, SOLUTIONS_LIST } from '@/data/seo-pages-data';
import { ACCENT_HEX, AtelierShell } from '@/components/atelier/AtelierChrome';
import { DbaasHomepageSection } from '@/components/atelier/DbaasHomepageSection';
import { DebianBentoGrid } from '@/components/atelier/DebianBentoGrid';
import { HighlightedCode } from '@/components/atelier/HighlightedCode';
import {
  ConsolePanoramicShowcase,
  ProductWindowFrame,
} from '@/components/atelier/ProductShowcase';
import { SolarIcon } from '@/components/atelier/SolarIcons';

interface Props {
  locale: Locale;
}

type CubeColor = 'blue' | 'emerald' | 'amber' | 'rose' | 'ink' | 'plain';

const CUBE_PALETTE: Record<
  CubeColor,
  { top: string; hi: string; left: string; right: string; glow: string; badge: string }
> = {
  blue: { top: '#3B5BFD', hi: '#7F95FF', left: '#E9EDFF', right: '#B4C1FF', glow: 'rgba(59, 91, 253, 0.20)', badge: '#3B5BFD' },
  emerald: { top: '#0E8754', hi: '#3DBB85', left: '#E3F6EC', right: '#A5DCC0', glow: 'rgba(14, 135, 84, 0.20)', badge: '#0E8754' },
  amber: { top: '#C2500A', hi: '#F08A45', left: '#FFEDE1', right: '#F6BE98', glow: 'rgba(194, 80, 10, 0.20)', badge: '#C2500A' },
  rose: { top: '#D6336C', hi: '#F27BA3', left: '#FFE8F0', right: '#F5B0C8', glow: 'rgba(214, 51, 108, 0.20)', badge: '#D6336C' },
  ink: { top: '#15171C', hi: '#4A5162', left: '#EDEFF5', right: '#B9BFCE', glow: 'rgba(21, 23, 28, 0.16)', badge: '#15171C' },
  plain: { top: '#DCE1EC', hi: '#FFFFFF', left: '#FFFFFF', right: '#D5DAE6', glow: 'rgba(21, 23, 28, 0.10)', badge: '#525866' },
};

function IsoCube({
  color = 'plain',
  size = 86,
  active = false,
  glyph,
}: {
  color?: CubeColor;
  size?: number;
  active?: boolean;
  glyph?: 'code' | 'shield' | 'db' | 'route' | 'ssh' | 'mcp';
}) {
  const palette = CUBE_PALETTE[color];
  const gradientId = useId();
  return (
    <svg
      width={size}
      height={size * 1.08}
      viewBox="0 0 100 108"
      fill="none"
      aria-hidden="true"
      className="select-none transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
      style={{ transform: active ? 'translateY(-6px)' : 'translateY(0px)' }}
    >
      <defs>
        <linearGradient id={gradientId} x1="10" y1="10" x2="80" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor={palette.hi} />
          <stop offset="0.75" stopColor={palette.top} />
        </linearGradient>
      </defs>
      <polygon points="50,66 98,91 50,108 2,91" fill={palette.glow} />
      <polygon
        points="50,6 90,28 50,50 10,28"
        fill={`url(#${gradientId})`}
        stroke="#15171C"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <polygon
        points="10,28 50,50 50,94 10,72"
        fill={palette.left}
        stroke="#15171C"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <polygon
        points="50,50 90,28 90,72 50,94"
        fill={palette.right}
        stroke="#15171C"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M50 50V94" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1.2" transform="translate(1.4 0)" />
      <g transform="translate(-7.5 -15.25) scale(1.25)">
      {glyph === 'code' && (
        <path
          d="M24 54L19 57L24 64M35 58L40 61L35 68M31 53L28 69"
          stroke="#15171C"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {glyph === 'route' && (
        <path
          d="M22 52L36 60M36 60L31 54M36 60L31 64M37 68L23 60M23 60L28 56M23 60L28 66"
          stroke="#15171C"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {glyph === 'db' && (
        <g stroke="#15171C" strokeWidth="1.4">
          <ellipse cx="30" cy="54" rx="8" ry="4" transform="skewY(26) translate(0,-13)" />
          <path d="M22 51V63C22 66 38 74 38 71V59" />
        </g>
      )}
      {glyph === 'shield' && (
        <path
          d="M30 50L38 55V64C38 69 34 72 30 73C26 70 22 65 22 60V51L30 50Z"
          stroke="#15171C"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}
      {glyph === 'ssh' && (
        <path
          d="M22 54L29 61L22 65M31 67L39 71"
          stroke="#15171C"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {glyph === 'mcp' && (
        <g stroke="#15171C" strokeWidth="1.5" strokeLinecap="round">
          <line x1="23" y1="64" x2="23" y2="56" />
          <line x1="28" y1="67" x2="28" y2="54" />
          <line x1="33" y1="70" x2="33" y2="60" />
          <line x1="38" y1="73" x2="38" y2="57" />
        </g>
      )}
      </g>
    </svg>
  );
}

function CursorPill({
  label,
  color,
  align = 'right',
}: {
  label: string;
  color: CubeColor;
  align?: 'left' | 'right';
}) {
  const bg = CUBE_PALETTE[color].badge;
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap select-none ${
        align === 'left' ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 14 14"
        fill="none"
        aria-hidden="true"
        className={align === 'left' ? 'scale-x-[-1]' : ''}
      >
        <path
          d="M1.5 1.5L12.5 5.6L7.4 7.6L5.5 12.6L1.5 1.5Z"
          fill={bg}
          stroke="#FFFFFF"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="rounded-[6px] px-2 py-0.5 font-geist text-[12px] font-semibold tracking-tight text-white shadow-sm"
        style={{ backgroundColor: bg }}
      >
        {label}
      </span>
    </span>
  );
}

export function AtelierEdition({ locale }: Props) {
  const isZh = locale === 'zh';
  const [activeOrbNode, setActiveOrbNode] = useState<number>(0);
  const [activeLayer, setActiveLayer] = useState<number>(0);
  const [approvalDone, setApprovalDone] = useState(false);
  const [driftHealed, setDriftHealed] = useState(true);
  const [installTab, setInstallTab] = useState<'full' | 'control' | 'docker'>('full');
  const [copied, setCopied] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const orbNodes = isZh
    ? [
        {
          id: 0,
          title: 'Pingora 边缘网关',
          actor: 'HTTPS 网关',
          color: 'emerald' as CubeColor,
          glyph: 'shield' as const,
          metric: '路由热重载 4.2 ms · Let\'s Encrypt 自动签发',
        },
        {
          id: 1,
          title: 'Claude Code (/mcp)',
          actor: 'AI 助手',
          color: 'blue' as CubeColor,
          glyph: 'code' as const,
          metric: '正在执行 webcasa_project_diagnose · 只读脱敏',
        },
        {
          id: 2,
          title: '远端 SSH 节点 01',
          actor: '远端服务器',
          color: 'amber' as CubeColor,
          glyph: 'ssh' as const,
          metric: 'TOFU 指纹已锁定 · Compose /run/secrets 隔离',
        },
        {
          id: 3,
          title: '运维审批席',
          actor: '人工审批',
          color: 'rose' as CubeColor,
          glyph: 'mcp' as const,
          metric: '人工独立审批门禁 · 阻断 API Key 自批高危变更',
        },
        {
          id: 4,
          title: '嵌入式 Turso 核心',
          actor: '内置数据库',
          color: 'ink' as CubeColor,
          glyph: 'db' as const,
          metric: '单文件 webcasa.db + F32_BLOB(384) 故障向量记忆',
        },
        {
          id: 5,
          title: '端口漂移巡检器',
          actor: '端口自愈',
          color: 'plain' as CubeColor,
          glyph: 'route' as const,
          metric: '容器重启端口漂移自动同步至 Pingora 上游表',
        },
      ]
    : [
        {
          id: 0,
          title: 'Pingora Edge Proxy',
          actor: 'HTTPS gateway',
          color: 'emerald' as CubeColor,
          glyph: 'shield' as const,
          metric: 'Route reload in 4.2 ms with automated Let\'s Encrypt',
        },
        {
          id: 1,
          title: 'Claude Code (/mcp)',
          actor: 'AI agent',
          color: 'blue' as CubeColor,
          glyph: 'code' as const,
          metric: 'Calling webcasa_project_diagnose with redacted secrets',
        },
        {
          id: 2,
          title: 'Agentless SSH Host',
          actor: 'Remote host',
          color: 'amber' as CubeColor,
          glyph: 'ssh' as const,
          metric: 'TOFU host-key pinned with isolated /run/secrets mounts',
        },
        {
          id: 3,
          title: 'Operator Approval Seat',
          actor: 'Human approval',
          color: 'rose' as CubeColor,
          glyph: 'mcp' as const,
          metric: 'Human-in-the-loop gate blocks MCP self-approval',
        },
        {
          id: 4,
          title: 'Embedded Turso Store',
          actor: 'Built-in database',
          color: 'ink' as CubeColor,
          glyph: 'db' as const,
          metric: 'Local webcasa.db + F32_BLOB(384) vector incident memory',
        },
        {
          id: 5,
          title: 'Port-Drift Healer',
          actor: 'Port self-healing',
          color: 'plain' as CubeColor,
          glyph: 'route' as const,
          metric: 'Reconciles dynamic Docker ports directly into Pingora',
        },
      ];

  const layers = isZh
    ? [
        {
          num: '01',
          name: 'Pingora 边缘流量层',
          summary: '零停机 SNI/TLS 终结、泛域名路由与动态端口自愈。',
          color: '#0E8754',
          tint: '#E6F5EE',
          href: '/zh/features/pingora-reverse-proxy/',
          logTitle: '边缘路由状态表',
          rows: [
            ['09:41:02', 'app.example.com -> ssh-eu-01:32784 (TLS 1.3 就绪)'],
            ['09:41:18', '检测到容器重启：端口 32784 变更为 32791'],
            ['09:41:18', '原子交换 CachedPeerTable，0 个活跃连接中断'],
          ],
        },
        {
          num: '02',
          name: '嵌入式 Turso 控制与向量记忆层',
          summary: '零外部 Postgres/ClickHouse 依赖，单文件承载状态与 384 维语义经验。',
          color: '#3B5BFD',
          tint: '#E8ECFF',
          href: '/zh/features/single-binary-turso/',
          logTitle: 'Turso WAL + F32_BLOB(384) 索引',
          rows: [
            ['webcasa.db', '控制面常驻内存 < 64 MB · 适配 1 vCPU / 2 GB 主机'],
            ['vector_ops', '召回相似故障：OOM 退出码 137 -> 建议提升 memory_limit'],
            ['encryption', 'AES-256-GCM 静态加密所有 SSH 私钥与 DNS 凭据'],
          ],
        },
        {
          num: '03',
          name: '纯 Rust russh 无 Agent 执行层',
          summary: '不向远端植入任何守护进程，基于标准 SSH 编排单容器与 Compose 栈。',
          color: '#C2500A',
          tint: '#FCECE3',
          href: '/zh/features/agentless-ssh/',
          logTitle: '远端无 Agent 执行审计流',
          rows: [
            ['TOFU 锁定', 'SHA256:9f8e...3c1a 主机公钥双阶段校验通过'],
            ['密钥隔离', '按服务写入 0400 权限 /run/secrets，严禁明文落入命令行'],
            ['WebSocket PTY', '浏览器直连 docker exec 交互终端，空闲自动回收'],
          ],
        },
      ]
    : [
        {
          num: '01',
          name: 'Pingora Edge Traffic Plane',
          summary: 'Zero-downtime SNI routing, Let\'s Encrypt TLS, and port-drift healing.',
          color: '#0E8754',
          tint: '#E6F5EE',
          href: '/en/features/pingora-reverse-proxy/',
          logTitle: 'Live Edge Route Table',
          rows: [
            ['09:41:02', 'app.example.com -> ssh-eu-01:32784 (TLS 1.3 active)'],
            ['09:41:18', 'Detected container restart: port 32784 shifted to 32791'],
            ['09:41:18', 'Swapped CachedPeerTable atomically with 0 dropped sockets'],
          ],
        },
        {
          num: '02',
          name: 'Embedded Turso & Vector Memory Plane',
          summary: 'No external Postgres or ClickHouse. One WAL database plus 384-d incident recall.',
          color: '#3B5BFD',
          tint: '#E8ECFF',
          href: '/en/features/single-binary-turso/',
          logTitle: 'Turso WAL + F32_BLOB(384) Ledger',
          rows: [
            ['webcasa.db', 'Control-plane footprint < 64 MB on a 1 vCPU / 2 GB VPS'],
            ['vector_ops', 'Recalled prior exit-137 incident and surfaced memory cap fix'],
            ['encryption', 'AES-256-GCM encrypts every SSH key and DNS token at rest'],
          ],
        },
        {
          num: '03',
          name: 'Pure-Rust russh Execution Plane',
          summary: 'Orchestrates single containers and Docker Compose over SSH with zero remote daemon.',
          color: '#C2500A',
          tint: '#FCECE3',
          href: '/en/features/agentless-ssh/',
          logTitle: 'Agentless Execution Transcript',
          rows: [
            ['TOFU Pin', 'Verified host fingerprint SHA256:9f8e...3c1a before session auth'],
            ['Secrets', 'Mounted per-service 0400 /run/secrets files outside CLI args'],
            ['Browser PTY', 'Streamed live WebSocket docker exec shell with idle eviction'],
          ],
        },
      ];

  const currentInstallCmd =
    installTab === 'full'
      ? SITE_META.installFullCmd
      : installTab === 'control'
        ? SITE_META.installControlCmd
        : SITE_META.dockerControlCmd;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentInstallCmd);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <AtelierShell locale={locale} currentPath={`/${locale}/`} showInstallDock={false}>
      {/* SECTION 1: Architectural Isometric Ring Hero */}
      <section className="wc-hero relative overflow-hidden pt-6 pb-16 md:pb-24">
        <div className="mx-auto max-w-[1260px] px-4 sm:px-8">
          <div className="relative mx-auto flex flex-col items-center justify-center py-12 xl:mb-8 xl:min-h-[580px]">
            <svg
              className="pointer-events-none absolute inset-0 hidden h-full w-full xl:block"
              viewBox="0 0 1200 560"
              preserveAspectRatio="none"
              fill="none"
              aria-hidden="true"
            >
              <ellipse cx="600" cy="290" rx="500" ry="250" stroke="#3B5BFD" strokeOpacity="0.35" strokeWidth="1.4" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
            </svg>

            <div className="hidden xl:block">
              {(
                [
                  [4, 'left-[13%] top-[3%]', 84],
                  [1, 'left-0 top-[36%]', 108],
                  [2, 'left-[11%] bottom-[1%]', 96],
                  [0, 'right-[13%] top-[3%]', 84],
                  [3, 'right-0 top-[36%]', 108],
                  [5, 'right-[11%] bottom-[1%]', 96],
                ] as const
              ).map(([id, position, size]) => {
                const node = orbNodes[id];
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={activeOrbNode === id}
                    onMouseEnter={() => setActiveOrbNode(id)}
                    onFocus={() => setActiveOrbNode(id)}
                    onClick={() => setActiveOrbNode(id)}
                    className={`absolute flex flex-col items-center gap-1.5 rounded-xl ${position}`}
                  >
                    <IsoCube color={node.color} size={size} active={activeOrbNode === id} glyph={node.glyph} />
                    <span
                      className="whitespace-nowrap rounded-[7px] px-2.5 py-1 text-[13px] font-semibold leading-none text-white"
                      style={{ backgroundColor: CUBE_PALETTE[node.color].badge }}
                    >
                      {node.actor}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Central Hero Stack */}
            <div className="relative z-10 mx-auto w-full min-w-0 max-w-[650px] text-center">
              <h1
                className={`edition-display font-editorial font-normal leading-[1.06] tracking-[-0.03em] text-[#15171C] ${
                  isZh
                    ? 'text-[38px] sm:text-[56px] lg:text-[64px]'
                    : 'text-[42px] sm:text-[58px] lg:text-[66px]'
                }`}
              >
                {isZh ? (
                  <>
                    <span className="whitespace-nowrap">单二进制自托管，</span>
                    <br />
                    <span className="whitespace-nowrap">与 AI 同场协同</span>
                  </>
                ) : (
                  <>
                    Self-hosting, finally
                    <br />
                    <span className="inline-block pr-1 pb-1 italic leading-[1.12]">multiplayer</span>{' '}
                    with AI
                  </>
                )}
              </h1>

              <p className="mx-auto mt-5 max-w-[34em] text-[16px] leading-[1.7] text-[#454B59] sm:text-[18px]">
                {isZh
                  ? '一次安装，就有应用部署、自动 HTTPS、托管数据库和多服务器管理。AI 帮你查问题、写方案，高危操作由你批准后才执行。'
                  : 'One install gives you app deploys, automatic HTTPS, managed databases and multi-server control. AI finds the problem and drafts the fix. Risky changes wait for your approval.'}
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <a
                  href={`/${locale}/install/`}
                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-[#3B5BFD] px-7 py-3.5 text-[16px] font-medium text-white shadow-[0_12px_28px_rgba(59,91,253,0.32)] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:bg-[#2A43CF] active:scale-[0.98]"
                >
                  <SolarIcon name="bolt" size={18} />
                  <span>{isZh ? '安装 v2.0' : 'Install v2.0'}</span>
                </a>
                <a
                  href={`/${locale}/features/`}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#15171C]/14 bg-white px-7 py-3.5 text-[16px] font-medium text-[#15171C] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:border-[#15171C]/30 hover:bg-[#FAFBFD] active:scale-[0.98]"
                >
                  <span>{isZh ? '探索九大功能' : 'Explore 9 capabilities'}</span>
                  <SolarIcon name="arrowRight" size={16} className="text-[#3B5BFD]" />
                </a>
              </div>

              <div
                aria-live="polite"
                className="mx-auto mt-8 inline-flex max-w-full items-center gap-2.5 rounded-2xl border border-[#15171C]/10 bg-white px-4 py-2.5 text-left shadow-[0_6px_24px_rgba(21,23,28,0.05)] sm:rounded-full sm:py-2"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: CUBE_PALETTE[orbNodes[activeOrbNode].color].badge }}
                />
                <span className="min-w-0 break-words font-mono text-[12px] leading-[1.5] text-[#3A3F4B] sm:truncate">
                  <strong className="font-semibold text-[#15171C]">
                    {orbNodes[activeOrbNode].title}:
                  </strong>{' '}
                  {orbNodes[activeOrbNode].metric}
                </span>
              </div>
            </div>

            <div className="mt-10 grid w-full grid-cols-3 gap-3 sm:grid-cols-6 xl:hidden">
              {orbNodes.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  aria-pressed={activeOrbNode === node.id}
                  onClick={() => setActiveOrbNode(node.id)}
                  className={`flex flex-col items-center rounded-2xl border p-3 transition-colors ${
                    activeOrbNode === node.id
                      ? 'border-[#15171C]/25 bg-white'
                      : 'border-[#15171C]/8 bg-white/50'
                  }`}
                >
                  <IsoCube color={node.color} size={58} active={activeOrbNode === node.id} glyph={node.glyph} />
                  <span className="mt-1 text-[13px] font-medium leading-[1.3] text-[#15171C]">{node.actor}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div id="console-preview" className="relative scroll-mt-24">
          <ConsolePanoramicShowcase locale={locale} />
        </div>
      </section>

      {/* SECTION 2: Standalone Real SVG Logo Marquee */}
      <section
        aria-label={isZh ? '原生支持的技术栈与 AI 模型生态' : 'Supported runtime and AI ecosystem'}
        className="border-y border-[#15171C]/[0.07] bg-white pb-8"
      >
        <dl className="mx-auto grid max-w-[1220px] grid-cols-2 gap-x-6 gap-y-8 px-4 py-12 sm:px-8 lg:grid-cols-4">
          {(isZh
            ? [
                ['~62 MB', '控制面空载内存', '#3B5BFD'],
                ['0', '个外部数据库要维护', '#0E8754'],
                ['0', '个 Agent 装到远端服务器', '#C2500A'],
                ['8', '个内置 AI 运维工具（按需启用）', '#D6336C'],
              ]
            : [
                ['~62 MB', 'idle memory for the control plane', '#3B5BFD'],
                ['0', 'external databases to maintain', '#0E8754'],
                ['0', 'agents installed on remote hosts', '#C2500A'],
                ['8', 'AI operations tools built in (opt-in)', '#D6336C'],
              ]
          ).map(([value, label, color]) => (
            <div key={label} className="flex flex-col-reverse justify-end gap-1">
              <dt className="text-[15px] leading-[1.5] text-[#525866]">{label}</dt>
              <dd className="text-[40px] font-semibold leading-none tracking-[-0.03em] sm:text-[52px]" style={{ color }}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <div className="overflow-hidden">
          <div className="wc-marquee-track items-center gap-14 px-7">
            {[...TECH_LOGOS, ...TECH_LOGOS].map((logo, idx) => (
              <div
                key={`${logo.name}-${idx}`}
                className="flex h-8 shrink-0 items-center justify-center opacity-70 grayscale transition-all duration-300 hover:opacity-100 hover:grayscale-0"
              >
                <img src={logo.src} alt={logo.name} className="h-6 w-auto object-contain" decoding="async" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3: NEW debian.png-inspired 9-Module Asymmetric Bento Grid (each links to its own deep landing page) */}
      <section id="capabilities" className="bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1220px] px-4 sm:px-8">
          <div className="mx-auto max-w-[840px] text-center">
            <h2 className="wc-phrase edition-h2 text-balance font-editorial text-[30px] font-normal leading-[1.1] tracking-[-0.025em] text-[#15171C] sm:text-[44px]">
              {isZh
                ? '九项核心工程，重塑私有化部署'
                : 'Nine systems breakthroughs in one binary'}
            </h2>
            <p className="mx-auto mt-4 max-w-[58ch] text-[16px] leading-[1.65] text-[#525866]">
              {isZh
                ? '点击任意功能卡片，深入阅读该子系统的架构原理、安全边界与真实生产配置示例。'
                : 'Select any capability module below to explore its deep-dive architecture, security invariants, and real CLI examples.'}
            </p>
          </div>

          <div className="mt-14">
            <DebianBentoGrid locale={locale} />
          </div>
        </div>
      </section>

      {/* SECTION 3B: Self-Hosted DBaaS 7-Engine Interactive Showcase */}
      <DbaasHomepageSection locale={locale} />

      {/* SECTION 4: Architectural Seat Comparison (Legacy Stack vs Shared Web.Casa Control Plane) */}
      <section className="border-t border-[#15171C]/[0.07] bg-[#EEF1FF] py-20 md:py-28">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-8">
          <div className="mx-auto max-w-[840px] text-center">
            <h2 className="wc-phrase edition-h2 text-balance font-editorial text-[30px] font-normal leading-[1.1] tracking-[-0.025em] text-[#15171C] sm:text-[44px]">
              {isZh
                ? '告别五个外部组件，控制面归于一处'
                : 'Five heavy daemons, collapsed into one room'}
            </h2>
            <p className="mx-auto mt-4 max-w-[56ch] text-[16px] leading-[1.65] text-[#525866]">
              {isZh
                ? '维护控制面本身不该比跑业务容器更吃内存。Web.Casa 2.0 把数据库、反代、远端 SSH 与 AI 审批收束进同一个席位视图。'
                : 'Running your control plane should never consume more RAM than your apps. Web.Casa 2.0 collapses external databases and remote agents into one shared room.'}
            </p>
          </div>

          <div className="mt-12 overflow-hidden rounded-[24px] border border-[#3B5BFD]/20 bg-white shadow-[0_28px_60px_-20px_rgba(59,91,253,0.28)]">
            <div className="grid grid-cols-1 items-center gap-6 bg-[#F4F5F8] p-6 sm:p-10 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h3 className="font-editorial text-[24px] text-[#15171C]">
                  {isZh ? '传统开源 PaaS 部署' : 'Legacy PaaS stack'}
                </h3>
                <p className="mt-1 text-[13px] text-[#666D7C]">
                  {isZh
                    ? '仅 1 人孤立排查 · 4 个额外外部数据库/守护进程'
                    : '1 isolated operator + 4 external control-plane services'}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 lg:col-span-8">
                <div className="flex flex-col items-center">
                  <IsoCube color="ink" size={64} glyph="ssh" />
                  <span className="mt-1 font-mono text-[12px] text-[#15171C]">
                    {isZh ? '你 (孤立)' : 'You'}
                  </span>
                </div>
                {(isZh
                  ? ['外部 Postgres', '外部 Redis', 'ClickHouse', '主机 Agent', '无审批的 AI']
                  : ['Ext Postgres', 'Ext Redis', 'ClickHouse', 'Host Agent', 'Unchecked AI']
                ).map((ghost) => (
                  <div key={ghost} className="flex flex-col items-center opacity-75">
                    <IsoCube color="plain" size={64} />
                    <span className="mt-1 font-mono text-[12px] text-[#666D7C]">{ghost}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 items-center gap-6 border-t border-[#3B5BFD]/20 p-6 sm:p-10 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h3 className="font-editorial text-[24px] text-[#15171C]">
                  {isZh ? '在 Web.Casa 2.0 中' : 'In Web.Casa 2.0'}
                </h3>
                <p className="mt-1 text-[13px] text-[#0E8754]">
                  {isZh
                    ? '6 席同场协同 · 0 外部控制面数据库 · 0 远端 Agent'
                    : '6 coordinated actors, 0 external DBs, 0 remote agents'}
                </p>
                <button
                  type="button"
                  onClick={() => setDriftHealed((v) => !v)}
                  className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#15171C]/12 bg-[#F7F8FA] px-3.5 py-1.5 text-[12px] font-medium text-[#15171C] transition-colors hover:bg-[#ECEEF2]"
                >
                  <SolarIcon
                    name="pulse"
                    size={15}
                    className={driftHealed ? 'text-[#0E8754]' : 'text-[#C2500A]'}
                  />
                  <span>
                    {driftHealed
                      ? isZh
                        ? '模拟远端容器端口漂移'
                        : 'Simulate remote port drift'
                      : isZh
                        ? '点击触发 60s 巡检自愈'
                        : 'Trigger 60s Pingora self-heal'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6 lg:col-span-8">
                {[
                  { label: isZh ? 'Ops 管理员' : 'Ops Lead', c: 'blue' as CubeColor, g: 'mcp' as const },
                  { label: 'Claude /mcp', c: 'amber' as CubeColor, g: 'code' as const },
                  { label: 'Codex /mcp', c: 'rose' as CubeColor, g: 'code' as const },
                  {
                    label: driftHealed ? 'Pingora 200' : isZh ? '端口已漂移' : 'Drift 32791',
                    c: (driftHealed ? 'emerald' : 'amber') as CubeColor,
                    g: 'shield' as const,
                  },
                  { label: 'Turso WAL', c: 'ink' as CubeColor, g: 'db' as const },
                  { label: 'russh Host', c: 'plain' as CubeColor, g: 'ssh' as const },
                ].map((seat) => (
                  <div key={seat.label} className="flex flex-col items-center">
                    <CursorPill label={seat.label} color={seat.c} />
                    <div className="mt-1.5">
                      <IsoCube color={seat.c} size={66} active={!driftHealed && seat.g === 'shield'} glyph={seat.g} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: Three Layers, One Binary (Exploded 3D Isometric Stack) */}
      <section
        id="architecture"
        className="border-y border-[#15171C]/[0.07] bg-white py-20 md:py-28"
      >
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
          <div className="mx-auto max-w-[720px] text-center">
            <h2 className="wc-phrase edition-h2 mt-3 font-editorial text-[30px] font-normal leading-[1.1] tracking-[-0.025em] text-[#15171C] sm:text-[44px]">
              {isZh ? '三层精密引擎，凝于单一二进制' : 'Three planes, compiled into one binary'}
            </h2>
            <p className="mx-auto mt-4 max-w-[54ch] text-[16px] leading-[1.65] text-[#525866]">
              {isZh
                ? '点击任一切片查看数据如何在边缘代理、嵌入式 Turso 存储与纯 Rust SSH 执行层之间闭环流转。'
                : 'Select any plane below to inspect how TLS traffic, Turso vector state, and agentless SSH execution interlock.'}
            </p>
          </div>

          <div className="mt-16 grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="relative rounded-[24px] border border-[#3B5BFD]/15 bg-[#EEF1FF] p-6 sm:p-10">
                <svg viewBox="0 0 560 404" className="w-full select-none" aria-label="Isometric architecture stack">
                  {[2, 1, 0].map((idx) => {
                    const yOffset = idx === 0 ? 22 : idx === 1 ? 132 : 242;
                    const isSelected = activeLayer === idx;
                    const lift = isSelected ? -8 : 0;
                    const layer = layers[idx];
                    return (
                      <g
                        key={layer.num}
                        onClick={() => setActiveLayer(idx)}
                        className="cursor-pointer transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
                        style={{
                          transform: `translateY(${lift}px)`,
                          opacity: isSelected ? 1 : 0.88,
                        }}
                      >
                        <polygon
                          points={`280,${yOffset + 122} 495,${yOffset + 62} 495,${yOffset + 76} 280,${yOffset + 136}`}
                          fill={layer.color}
                          fillOpacity={isSelected ? 1 : 0.45}
                          stroke="#15171C"
                          strokeWidth="1.3"
                          strokeLinejoin="round"
                        />
                        <polygon
                          points={`65,${yOffset + 62} 280,${yOffset + 122} 280,${yOffset + 136} 65,${yOffset + 76}`}
                          fill="#E3E6EE"
                          stroke="#15171C"
                          strokeWidth="1.3"
                          strokeLinejoin="round"
                        />
                        <polygon
                          points={`280,${yOffset} 495,${yOffset + 62} 280,${yOffset + 122} 65,${yOffset + 62}`}
                          fill={isSelected ? layer.tint : '#FFFFFF'}
                          stroke={isSelected ? layer.color : '#15171C'}
                          strokeWidth={isSelected ? '2' : '1.3'}
                          strokeLinejoin="round"
                        />
                        <circle cx="280" cy={yOffset + 46} r="14" fill="#FFFFFF" stroke={layer.color} />
                        <text
                          x="280"
                          y={yOffset + 50}
                          textAnchor="middle"
                          fill={layer.color}
                          fontSize="11"
                          fontFamily="monospace"
                          fontWeight="700"
                        >
                          {layer.num}
                        </text>
                        <text
                          x="280"
                          y={yOffset + 76}
                          textAnchor="middle"
                          fill="#15171C"
                          fontSize="13"
                          fontWeight="600"
                        >
                          {layer.name}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                <div className="mt-4 rounded-[16px] border border-[#15171C]/10 bg-white p-4 sm:p-5">
                  <div className="flex items-center justify-between border-b border-[#15171C]/[0.07] pb-2.5">
                    <span className="font-mono text-[12px] font-semibold text-[#15171C]">
                      {layers[activeLayer].logTitle}
                    </span>
                    <a
                      href={layers[activeLayer].href}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[12px] font-medium transition-opacity hover:opacity-80"
                      style={{
                        backgroundColor: layers[activeLayer].tint,
                        color: layers[activeLayer].color,
                      }}
                    >
                      <span>{isZh ? '阅读架构专页' : 'Read deep dive'}</span>
                      <SolarIcon name="arrowUpRight" size={12} />
                    </a>
                  </div>
                  <div className="mt-3 space-y-2 font-mono text-[12px]">
                    {layers[activeLayer].rows.map(([k, v]) => (
                      <div key={k + v} className="flex flex-col gap-1 sm:flex-row sm:gap-4">
                        <span className="w-28 shrink-0 text-[#666D7C]">{k}</span>
                        <span className="text-[#15171C]">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-5">
              {layers.map((layer, idx) => {
                const selected = activeLayer === idx;
                return (
                  <div
                    key={layer.num}
                    onClick={() => setActiveLayer(idx)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setActiveLayer(idx);
                    }}
                    role="button"
                    tabIndex={0}
                    className={`w-full cursor-pointer rounded-[18px] border p-6 text-left transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                      selected
                        ? 'border-[#15171C]/25 bg-[#F7F8FA] shadow-[0_12px_30px_rgba(21,23,28,0.06)]'
                        : 'border-[#15171C]/[0.08] bg-white hover:border-[#15171C]/18'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[12px] font-bold" style={{ color: layer.color }}>
                          {layer.num}
                        </span>
                        <h3 className="font-editorial text-[22px] text-[#15171C]">{layer.name}</h3>
                      </div>
                      <a
                        href={layer.href}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={layer.name}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-[#15171C]/10 bg-white text-[#525866] hover:text-[#15171C]"
                      >
                        <SolarIcon name="arrowUpRight" size={14} />
                      </a>
                    </div>
                    <p className="mt-2 text-[14px] leading-[1.6] text-[#525866]">{layer.summary}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: Three Ways Into Production (Interactive MCP & Approval Diorama Cards) */}
      <section id="workflows" className="py-20 md:py-28">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
          <div className="max-w-[680px]">
            <h2 className="text-balance edition-h2 font-editorial text-[30px] font-normal leading-[1.1] tracking-[-0.025em] text-[#15171C] sm:text-[44px]">
              {isZh ? 'AI 参与生产运维的三种受控方式' : 'Three controlled ways AI enters production'}
            </h2>
            <p className="mt-4 text-[16px] leading-[1.65] text-[#525866]">
              {isZh
                ? '内置 /mcp 端点开放 8 个原生工具：诊断完全自动脱敏，高危 SSH 操作强制人工拍板，版本还原具备完整计划预览。'
                : 'The built-in /mcp endpoint ships 8 native tools: diagnostics redact secrets automatically, while mutations pause for human sign-off.'}
            </p>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-7 lg:grid-cols-3">
            <div className="flex flex-col">
              <div className="relative flex h-[290px] flex-col justify-between overflow-hidden rounded-[20px] bg-[#E4EAFF] p-5">
                <div className="rounded-[12px] bg-white p-4 shadow-[0_10px_24px_-8px_rgba(21,23,28,0.18)]">
                  <div className="flex items-center justify-between text-[12px] font-semibold text-[#15171C]">
                    <span>webcasa_memory_search</span>
                    <span className="font-mono text-[12px] text-[#3B5BFD]">0.94 cosine</span>
                  </div>
                  <p className="mt-1.5 text-[12px] text-[#525866]">
                    {isZh
                      ? '命中历史记录：PostgreSQL 连接池耗尽 -> 启用 PgBouncer 事务池'
                      : 'Matched incident #14: Postgres max_connections -> tune pool size'}
                  </p>
                </div>
                <div className="flex items-end justify-between px-3 pt-2">
                  <CursorPill label="Claude /mcp" color="blue" />
                  <IsoCube color="amber" size={104} glyph="db" />
                  <CursorPill label="Turso 384d" color="ink" align="left" />
                </div>
              </div>
              <h3 className="mt-5 font-editorial text-[24px] text-[#15171C]">
                {isZh ? '向量记忆召回诊断' : 'Diagnose with vector recall'}
              </h3>
              <p className="mt-2 text-[14px] leading-[1.65] text-[#525866]">
                {isZh
                  ? '每一次排障结论都可写入 Turso F32_BLOB(384) 向量库，下次类似告警出现时由 Agent 秒级关联历史根因。'
                  : 'Store incident resolutions inside Turso F32_BLOB(384) vectors so coding agents recall past root causes in milliseconds.'}
              </p>
            </div>

            <div className="flex flex-col">
              <div className="relative flex h-[290px] flex-col justify-between overflow-hidden rounded-[20px] bg-[#FFE4EC] p-5">
                <div className="rounded-[12px] bg-white p-4 shadow-[0_10px_24px_-8px_rgba(214,51,108,0.35)]">
                  <div className="flex items-center justify-between text-[12px] font-semibold text-[#D6336C]">
                    <span>webcasa_ssh_request_action</span>
                    <span className="font-mono text-[12px]">
                      {approvalDone ? (isZh ? '已批准' : 'EXECUTED') : isZh ? '待人工审批' : 'LOCKED'}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[12px] text-[#15171C]">
                    docker compose -p billing restart worker
                  </p>
                  <button
                    type="button"
                    onClick={() => setApprovalDone((v) => !v)}
                    className={`mt-2.5 inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1 text-[12px] font-semibold transition-all active:scale-[0.98] ${
                      approvalDone
                        ? 'bg-[#0E8754] text-white'
                        : 'bg-[#15171C] text-white hover:bg-[#2B2F3A]'
                    }`}
                  >
                    <SolarIcon name="shieldCheck" size={14} />
                    <span>
                      {approvalDone
                        ? isZh
                          ? '已通过 russh 下发（点击重置）'
                          : 'Approved & dispatched (reset)'
                        : isZh
                          ? '点击体验人工独立批准'
                          : 'Approve as human operator'}
                    </span>
                  </button>
                </div>

                <div className="flex items-end justify-between px-3">
                  <span className="rounded-full bg-[#E6F5EE] px-2.5 py-1 font-mono text-[12px] font-medium text-[#0E8754]">
                    {approvalDone
                      ? isZh
                        ? '审计日志已落盘'
                        : 'Audit logged'
                      : isZh
                        ? '禁止 API Key 自批'
                        : 'Self-approve blocked'}
                  </span>
                  <IsoCube color={approvalDone ? 'emerald' : 'rose'} size={104} glyph="shield" />
                </div>
              </div>
              <h3 className="mt-5 font-editorial text-[24px] text-[#15171C]">
                {isZh ? '高危变更独立审批' : 'Gate mutations mid-run'}
              </h3>
              <p className="mt-2 text-[14px] leading-[1.65] text-[#525866]">
                {isZh
                  ? 'MCP 密钥在权限模型上被严格禁止批准自身发起的 SSH 写操作，所有生产变更尽在控制台行动中心掌控之中。'
                  : 'MCP tokens cannot approve their own SSH action requests. Every production mutation waits for an operator click in Action Center.'}
              </p>
            </div>

            <div className="flex flex-col">
              <div className="relative flex h-[290px] flex-col justify-between overflow-hidden rounded-[20px] bg-[#DDF3E7] p-5">
                <div className="rounded-[12px] bg-white p-4 shadow-[0_10px_24px_-8px_rgba(21,23,28,0.18)]">
                  <div className="flex items-center justify-between text-[12px] font-semibold text-[#15171C]">
                    <span>Restore Plan #42</span>
                    <span className="rounded bg-[#15171C] px-2 py-0.5 font-mono text-[12px] text-white">
                      Pinned
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12px] text-[#525866]">
                    {isZh
                      ? '镜像摘要、环境变量快照与端口策略在回滚前完整比对'
                      : 'Diffs image digest, scoped secrets, and health checks before rollback'}
                  </p>
                </div>
                <div className="flex items-end justify-between px-3">
                  <IsoCube color="amber" size={84} glyph="code" />
                  <span className="mb-9 whitespace-nowrap rounded-full bg-[#15171C] px-2.5 py-1 text-[12px] font-medium text-white">
                    {isZh ? '流量不中断' : 'No downtime'}
                  </span>
                  <IsoCube color="emerald" size={84} glyph="route" />
                </div>
              </div>
              <h3 className="mt-5 font-editorial text-[24px] text-[#15171C]">
                {isZh ? '版本固定与还原方案' : 'Pin and restore cleanly'}
              </h3>
              <p className="mt-2 text-[14px] leading-[1.65] text-[#525866]">
                {isZh
                  ? '固定关键黄金版本免受镜像清理回收，回滚前自动生成还原影响预览，切换完成后自动热刷边缘网关。'
                  : 'Pin golden deployments against garbage collection, preview exact restore diffs, and cut over through Pingora atomically.'}
              </p>
            </div>
          </div>

          {/* 2-Up Real Console Close-Up: MCP Endpoint Config + Global Action Center Drawer */}
          <div className="mt-16 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ProductWindowFrame
              screenId="mcp-ops"
              locale={locale}
              allowThemeToggle
              customCaption={
                isZh
                  ? '真实界面：开启 /mcp 服务与写操作审批门禁'
                  : 'Live screen: enabling /mcp & write-proposal gates'
              }
            />
            <ProductWindowFrame
              screenId="action-center"
              locale={locale}
              customCaption={
                isZh
                  ? '真实界面：全局待办与异常中心聚合待审批 MCP 请求'
                  : 'Live screen: Global Action Center triaging MCP SSH requests'
              }
            />
          </div>
        </div>
      </section>

      {/* SECTION 7: High-Intent Solutions & Architecture Comparisons Directory */}
      <section className="border-t border-[#15171C]/[0.07] bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
          <div className="grid grid-cols-1 gap-14 lg:grid-cols-12">
            {/* Solutions Column */}
            <div className="lg:col-span-6">
              <div className="flex items-center justify-between">
                <h2 className="edition-h2 font-editorial text-[30px] font-normal text-[#15171C] sm:text-[38px]">
                  {isZh ? '典型生产场景方案' : 'Deployment blueprints'}
                </h2>
                <a
                  href={`/${locale}/solutions/`}
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-[#3B5BFD] hover:underline"
                >
                  <span>{isZh ? '查看全部' : 'View all'}</span>
                  <SolarIcon name="arrowRight" size={14} />
                </a>
              </div>
              <div className="mt-6 space-y-3.5">
                <a
                  href={`/${locale}/ship-ai-apps/`}
                  className="group flex items-start justify-between gap-4 rounded-[18px] border border-[#3B5BFD]/25 bg-[#E6EBFF]/55 p-5 transition-all duration-300 hover:border-[#3B5BFD]/45 hover:bg-[#E6EBFF]/80 hover:shadow-[0_10px_28px_rgba(42,67,207,0.08)]"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-white text-[#2A43CF] ring-1 ring-[#3B5BFD]/15">
                      <SolarIcon name="stars" size={21} />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[16px] font-semibold text-[#15171C]">
                          {isZh
                            ? '把 AI 开发的 localhost:3000 部署到公网并变现'
                            : 'Deploy AI-built localhost:3000 to public HTTPS & revenue'}
                        </h3>
                        <span className="rounded-full bg-[#3B5BFD] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-white">
                          New
                        </span>
                      </div>
                      <p className="mt-1 text-[13.5px] leading-[1.55] text-[#454B59]">
                        {isZh
                          ? '4 步上线演示 + 独立开发者利润计算器 + 3 套真实收款剧本，让世界看到你的作品。'
                          : 'Interactive localhost-to-live demo, indie profit calculator, and 3 monetization playbooks.'}
                      </p>
                    </div>
                  </div>
                  <SolarIcon
                    name="arrowUpRight"
                    size={16}
                    className="mt-1 text-[#2A43CF] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  />
                </a>
                {SOLUTIONS_LIST.map((sol) => {
                  const accent = ACCENT_HEX[sol.accent];
                  return (
                    <a
                      key={sol.slug}
                      href={`/${locale}/solutions/${sol.slug}/`}
                      className="group flex items-start justify-between gap-4 rounded-[18px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-5 transition-all duration-300 hover:border-[#15171C]/20 hover:bg-white hover:shadow-[0_10px_28px_rgba(21,23,28,0.04)]"
                    >
                      <div className="flex items-start gap-3.5">
                        <div
                          className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-white ring-1 ring-[#15171C]/[0.06]"
                          style={{ color: accent.main }}
                        >
                          <SolarIcon name={sol.icon} size={21} />
                        </div>
                        <div>
                          <h3 className="text-[16px] font-semibold text-[#15171C]">
                            {sol.cardTitle[locale]}
                          </h3>
                          <p className="mt-1 text-[13.5px] leading-[1.55] text-[#525866]">
                            {sol.cardSummary[locale]}
                          </p>
                        </div>
                      </div>
                      <SolarIcon
                        name="arrowUpRight"
                        size={16}
                        className="mt-1 text-[#666D7C] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#15171C]"
                      />
                    </a>
                  );
                })}
              </div>
            </div>

            {/* Comparisons Column */}
            <div className="lg:col-span-6">
              <div className="flex items-center justify-between">
                <h2 className="edition-h2 font-editorial text-[30px] font-normal text-[#15171C] sm:text-[38px]">
                  {isZh ? '开源选型架构对比' : 'Architecture comparisons'}
                </h2>
                <a
                  href={`/${locale}/compare/`}
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-[#3B5BFD] hover:underline"
                >
                  <span>{isZh ? '查看全部' : 'View all'}</span>
                  <SolarIcon name="arrowRight" size={14} />
                </a>
              </div>
              <div className="mt-6 space-y-3.5">
                {COMPARISONS_LIST.map((comp) => {
                  const accent = ACCENT_HEX[comp.accent];
                  return (
                    <a
                      key={comp.slug}
                      href={`/${locale}/compare/${comp.slug}/`}
                      className="group flex items-start justify-between gap-4 rounded-[18px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-5 transition-all duration-300 hover:border-[#15171C]/20 hover:bg-white hover:shadow-[0_10px_28px_rgba(21,23,28,0.04)]"
                    >
                      <div className="flex items-start gap-3.5">
                        <div
                          className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-white ring-1 ring-[#15171C]/[0.06]"
                          style={{ color: accent.main }}
                        >
                          <SolarIcon name={comp.icon} size={21} />
                        </div>
                        <div>
                          <h3 className="text-[16px] font-semibold text-[#15171C]">
                            Web.Casa 2.0 vs {comp.competitorName}
                          </h3>
                          <p className="mt-1 text-[13.5px] leading-[1.55] text-[#525866]">
                            {comp.cardSummary[locale]}
                          </p>
                        </div>
                      </div>
                      <SolarIcon
                        name="arrowUpRight"
                        size={16}
                        className="mt-1 text-[#666D7C] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#15171C]"
                      />
                    </a>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: Fail-Closed Install Studio (#install) */}
      <section id="install" className="py-20 md:py-28">
        <div className="mx-auto max-w-[1040px] px-4 sm:px-8">
          <div className="rounded-[26px] border border-[#15171C]/10 bg-[#15171C] p-6 text-white shadow-[0_28px_70px_rgba(21,23,28,0.18)] sm:p-12">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div className="min-w-0">
                <span className="font-mono text-[12px] uppercase tracking-[0.18em] text-[#8EA2FF]">
                  {SITE_META.releaseTag} · x86_64 &amp; aarch64
                </span>
                <h2 className="wc-phrase edition-h2 mt-2 font-editorial text-[28px] font-normal leading-[1.15] text-white sm:text-[38px]">
                  {isZh ? '一行命令，校验通过才安装' : 'One command, verified before it installs'}
                </h2>
              </div>

              <div className="inline-flex max-w-full shrink-0 items-center gap-0.5 self-start overflow-x-auto rounded-[10px] bg-white/[0.08] p-1 lg:self-auto">
                {(
                  [
                    ['full', isZh ? '完整模式' : 'Full Profile'],
                    ['control', isZh ? '纯控制面' : 'Control-Plane'],
                    ['docker', isZh ? 'Docker 镜像' : 'Docker GHCR'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setInstallTab(key)}
                    className={`shrink-0 whitespace-nowrap rounded-[8px] px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                      installTab === key ? 'bg-white text-[#15171C]' : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-7 rounded-[16px] border border-white/12 bg-[#0D0F13] p-4 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <HighlightedCode code={currentInstallCmd} className="min-w-0 flex-1" />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border border-white/15 bg-white/10 px-3 py-1.5 text-[12px] font-medium text-white transition-all hover:bg-white/20 active:scale-[0.97]"
                >
                  <SolarIcon
                    name={copied ? 'check' : 'copy'}
                    size={15}
                    className={copied ? 'text-emerald-400' : 'text-[#8EA2FF]'}
                  />
                  <span>{copied ? (isZh ? '已复制' : 'Copied') : isZh ? '复制' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 text-[13px] text-zinc-400">
              <span>
                {isZh
                  ? '支持 Ubuntu 24.04+ 与 Debian 13+（GLIBC <= 2.39）· 解压前强制校验 SHA-256 并等待 /readyz 就绪'
                  : 'Ubuntu 24.04+ & Debian 13+ (GLIBC <= 2.39). Enforces fail-closed SHA-256 verification before root extraction.'}
              </span>
              <a
                href={`/${locale}/install/`}
                className="inline-flex items-center gap-1 font-medium text-white underline decoration-white/30 underline-offset-4 hover:decoration-white"
              >
                <span>{isZh ? '查看完整安装与安全加固指南' : 'Read full install & hardening guide'}</span>
                <SolarIcon name="arrowUpRight" size={14} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 9: FAQ */}
      <section id="faq" className="border-t border-[#15171C]/[0.07] bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[840px] px-4 sm:px-8">
          <h2 className="edition-h2 text-center font-editorial text-[30px] font-normal tracking-[-0.025em] text-[#15171C] sm:text-[42px]">
            {isZh ? '工程师最常确认的五个问题' : 'Questions infrastructure teams ask first'}
          </h2>

          <div className="mt-12 divide-y divide-[#15171C]/10 border-y border-[#15171C]/10">
            {SHARED_FAQ[locale].map((item, idx) => {
              const open = openFaq === idx;
              const btnId = `home-faq-btn-${idx}`;
              const panelId = `home-faq-panel-${idx}`;
              return (
                <div key={item.q}>
                  <h3 className="m-0">
                    <button
                      id={btnId}
                      type="button"
                      aria-expanded={open}
                      aria-controls={open ? panelId : undefined}
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-5 text-left"
                    >
                      <span className="font-editorial text-[20px] text-[#15171C] sm:text-[22px]">
                        {item.q}
                      </span>
                      <SolarIcon
                        name="chevronDown"
                        size={20}
                        className={`shrink-0 text-[#525866] transition-transform duration-300 ${
                          open ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={btnId}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 text-[15px] leading-[1.7] text-[#525866]">{item.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </AtelierShell>
  );
}
