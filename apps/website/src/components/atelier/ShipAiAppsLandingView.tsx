// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AI_BUILDER_TOOLS,
  MONETIZATION_PLAYBOOKS,
  SHIP_AI_FAQ,
  SHIP_AI_STEPS,
  VISIBILITY_CARDS,
  computeIndieProfitComparison,
  type PlaybookId,
  type ShipStepId,
} from '@/data/ship-ai-apps-data';
import { SITE_META, type Locale } from '@/data/site-content';
import { ONE_LINE_INSTALL_CMD } from '@/data/navigation-data';
import { AtelierShell } from './AtelierChrome';
import { resolveTablistKeyNextIndex } from './dbaas-tablist';
import { SolarIcon } from './SolarIcons';

const STEP_TABPANEL_ID = 'ship-ai-step-tabpanel';
const PLAYBOOK_TABPANEL_ID = 'ship-ai-playbook-tabpanel';

const PAID_USER_PRESETS = [20, 120, 500, 1500] as const;
const ARPU_PRESETS = [9, 19, 29] as const;

const LIVE_RECEIPTS_ZH = [
  { channel: '小红书种草访客', plan: 'Pro 月付会员', amount: '+$19', tag: 'Stripe 回调成功' },
  { channel: 'Product Hunt 推荐', plan: '年度团队套餐', amount: '+$149', tag: 'Creem 回调成功' },
  { channel: '知乎专栏自然流量', plan: 'AI 额度加油包', amount: '+$29', tag: '微信/支付宝入账' },
  { channel: 'X / 即刻分享卡片', plan: 'Pro 自动续费', amount: '+$19', tag: '实时入账' },
] as const;

const LIVE_RECEIPTS_EN = [
  { channel: 'Product Hunt launch', plan: 'Pro Monthly Seat', amount: '+$19', tag: 'Stripe webhook OK' },
  { channel: 'X / Indie Hackers', plan: 'Annual Founder Plan', amount: '+$149', tag: 'LemonSqueezy OK' },
  { channel: 'Organic Google SEO', plan: 'AI Credit Top-Up', amount: '+$29', tag: 'Paddle settled' },
  { channel: 'Shared OG Link', plan: 'Pro Auto-Renewal', amount: '+$19', tag: 'Live checkout' },
] as const;

/** Animated Hero Flow Diagram: blocked packets on localhost vs flowing traffic + payments on Web.Casa */
function HeroFlowVisualizer({
  locale,
  mode,
  receiptIdx,
  onSwitchMode,
}: {
  locale: Locale;
  mode: 'live' | 'local';
  receiptIdx: number;
  onSwitchMode: (next: 'live' | 'local') => void;
}) {
  const isZh = locale === 'zh';
  const receipts = isZh ? LIVE_RECEIPTS_ZH : LIVE_RECEIPTS_EN;
  const activeReceipt = receipts[receiptIdx % receipts.length];
  const simulatedTotal = 1840 + receiptIdx * 19;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left 7 cols: Animated Browser & Traffic/Barrier Theatre */}
      <div className="overflow-hidden rounded-[22px] border border-[#15171C]/12 bg-white shadow-[0_14px_34px_rgba(21,23,28,0.07)] lg:col-span-7">
        {/* Browser Chrome */}
        <div className="flex items-center gap-3 border-b border-[#15171C]/[0.08] bg-[#F7F8FA] px-4 py-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E2E6EF]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#E2E6EF]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#E2E6EF]" />
          </div>
          <motion.div
            layout
            className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-[9px] border px-3 py-1.5 font-mono text-[13px] transition-colors ${
              mode === 'live'
                ? 'border-[#0E8754]/25 bg-[#E0F4E9]/60 text-[#0B6E44]'
                : 'border-[#C2500A]/25 bg-[#FFEBDD]/75 text-[#A14006]'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2 truncate">
              <motion.span
                key={mode}
                initial={{ scale: 0.7, rotate: -12 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              >
                <SolarIcon name={mode === 'live' ? 'shieldCheck' : 'terminal'} size={15} />
              </motion.span>
              <span className="truncate font-semibold">
                {mode === 'live' ? 'https://app.yourdomain.com' : 'http://localhost:3000'}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-white/90 px-2.5 py-0.5 font-sans text-[11px] font-semibold">
              {mode === 'live'
                ? isZh
                  ? '绿锁 HTTPS · 全球直连'
                  : 'TLS 1.3 · Global'
                : isZh
                  ? '仅本机 127.0.0.1'
                  : '127.0.0.1 only'}
            </span>
          </motion.div>
        </div>

        {/* Animated Stage Body */}
        <div className="p-5 sm:p-6">
          <AnimatePresence mode="wait">
            {mode === 'local' ? (
              <motion.div
                key="hero-local-anim"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="space-y-5"
              >
                {/* Animated Blocked Traffic Lanes */}
                <div className="rounded-[18px] border border-[#C2500A]/20 bg-[#FFF8F3] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2 text-[13px] font-semibold text-[#A14006]">
                    <span>{isZh ? '外部访客与支付回调正在尝试访问…' : 'Visitors & payment webhooks trying to connect…'}</span>
                    <span className="rounded-full bg-[#FFEBDD] px-2.5 py-0.5 font-mono text-[11.5px]">
                      ERR_REFUSED
                    </span>
                  </div>

                  <div className="mt-4 space-y-3">
                    {(isZh
                      ? [
                          { label: '小红书 / 微信好友点开链接', delay: 0 },
                          { label: 'Stripe / 微信支付 Webhook 回调', delay: 0.6 },
                          { label: 'Google / 搜索引擎抓取页面', delay: 1.2 },
                        ]
                      : [
                          { label: 'Product Hunt & X visitors', delay: 0 },
                          { label: 'Stripe / LemonSqueezy webhook', delay: 0.6 },
                          { label: 'Google & social OG crawler', delay: 1.2 },
                        ]
                    ).map((lane) => (
                      <div key={lane.label} className="grid grid-cols-12 items-center gap-2">
                        <span className="col-span-5 truncate text-[12.5px] font-medium text-[#454B59]">
                          {lane.label}
                        </span>
                        <div className="relative col-span-5 h-7 overflow-hidden rounded-full bg-white px-2 ring-1 ring-[#C2500A]/15">
                          <motion.span
                            aria-hidden="true"
                            className="absolute top-1/2 left-2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-[#C2500A]"
                            animate={{
                              x: ['0%', '340%', '260%', '0%'],
                              opacity: [0.3, 1, 0.9, 0.2],
                            }}
                            transition={{
                              duration: 2.2,
                              delay: lane.delay,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }}
                          />
                          {/* Localhost Wall */}
                          <span
                            aria-hidden="true"
                            className="absolute top-1 right-2 bottom-1 w-1 rounded-full bg-[#D6336C]"
                          />
                        </div>
                        <span className="col-span-2 text-right font-mono text-[11.5px] font-semibold text-[#B51F55]">
                          {isZh ? '拦截' : 'Blocked'}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#C2500A]/15 pt-3 text-[12.5px] text-[#7A3508]">
                    <span>
                      {isZh
                        ? '笔记本合盖 = 立刻断网停服 · 0 曝光 · 0 收入'
                        : 'Laptop lid closed = instant outage · 0 reach · $0 revenue'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSwitchMode('live')}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-[13px] bg-[#15171C] px-5 py-3.5 text-[14.5px] font-medium text-white transition-all hover:bg-[#2A43CF] sm:w-auto"
                >
                  <SolarIcon name="bolt" size={16} className="text-[#8EA2FF]" />
                  <span>
                    {isZh
                      ? '点击体验：用 Web.Casa 一键推上公网 HTTPS →'
                      : 'Click to watch it go live on Web.Casa HTTPS →'}
                  </span>
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="hero-live-anim"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="space-y-5"
              >
                {/* Live Animated 4-Node Pipeline */}
                <div className="rounded-[18px] bg-[#F7F8FA] p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#0B6E44]">
                      <motion.span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full bg-[#0E8754]"
                        animate={{ scale: [1, 1.45, 1], opacity: [1, 0.5, 1] }}
                        transition={{ duration: 1.6, repeat: Infinity }}
                      />
                      <span>
                        {isZh
                          ? '全链路实时畅通：访客 → Pingora 绿锁 → 你的应用 → 支付入账'
                          : 'Live pipeline: Visitors → Pingora TLS → Your AI App → Checkout'}
                      </span>
                    </span>
                    <span className="font-mono text-[12px] font-semibold text-[#2A43CF]">
                      38 ms · 99.98%
                    </span>
                  </div>

                  {/* Animated Nodes + Travelling Light Pulses */}
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {(isZh
                      ? [
                          { icon: 'globe' as const, title: '全球访客', sub: '小红书 / X / SEO', bg: '#E6EBFF', fg: '#2A43CF' },
                          { icon: 'shieldCheck' as const, title: 'Pingora 网关', sub: '自动 HTTPS 绿锁', bg: '#E0F4E9', fg: '#0B6E44' },
                          { icon: 'binary' as const, title: '你的 AI 应用', sub: '24×7 常驻在线', bg: '#FFEBDD', fg: '#A14006' },
                          { icon: 'stars' as const, title: '收款 & 数据库', sub: 'Webhook 秒入账', bg: '#FFE9F0', fg: '#B51F55' },
                        ]
                      : [
                          { icon: 'globe' as const, title: 'Visitors', sub: 'PH / X / Google', bg: '#E6EBFF', fg: '#2A43CF' },
                          { icon: 'shieldCheck' as const, title: 'Pingora TLS', sub: 'Auto Let’s Encrypt', bg: '#E0F4E9', fg: '#0B6E44' },
                          { icon: 'binary' as const, title: 'Your AI App', sub: '24/7 Zero-Downtime', bg: '#FFEBDD', fg: '#A14006' },
                          { icon: 'stars' as const, title: 'Paid Revenue', sub: 'Webhooks + DB', bg: '#FFE9F0', fg: '#B51F55' },
                        ]
                    ).map((node, idx) => (
                      <motion.div
                        key={node.title}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.08 }}
                        className="relative rounded-[14px] bg-white p-3 shadow-2xs ring-1 ring-[#15171C]/[0.06]"
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="flex h-8 w-8 items-center justify-center rounded-[9px]"
                            style={{ backgroundColor: node.bg, color: node.fg }}
                          >
                            <SolarIcon name={node.icon} size={16} />
                          </span>
                          <motion.span
                            aria-hidden="true"
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: node.fg }}
                            animate={{ opacity: [0.25, 1, 0.25], scale: [0.85, 1.25, 0.85] }}
                            transition={{
                              duration: 1.8,
                              delay: idx * 0.35,
                              repeat: Infinity,
                            }}
                          />
                        </div>
                        <div className="mt-2.5 text-[13.5px] font-semibold text-[#15171C]">
                          {node.title}
                        </div>
                        <div className="mt-0.5 text-[12px] text-[#525866]">{node.sub}</div>
                      </motion.div>
                    ))}
                  </div>

                  {/* Continuous Animated Energy Track */}
                  <div
                    aria-hidden="true"
                    className="relative mt-4 h-2 overflow-hidden rounded-full bg-[#E5E8F0]"
                  >
                    <motion.div
                      className="absolute inset-y-0 w-1/3 rounded-full bg-gradient-to-r from-[#3B5BFD] via-[#0E8754] to-[#D6336C]"
                      animate={{ x: ['-100%', '340%'] }}
                      transition={{ duration: 2.6, repeat: Infinity, ease: 'linear' }}
                    />
                  </div>
                </div>

                {/* Live Animated Payment Notification Ticker */}
                <div className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#0E8754]/20 bg-[#E0F4E9]/45 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-semibold text-[#0B6E44]">
                      {isZh ? '实时模拟入账播报' : 'Live simulated checkout stream'}
                    </div>
                    <div className="mt-1 min-h-[26px] overflow-hidden">
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={activeReceipt.channel}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -12 }}
                          transition={{ duration: 0.28 }}
                          className="flex flex-wrap items-center gap-2 text-[14px]"
                        >
                          <span className="font-mono font-bold text-[#0B6E44]">
                            {activeReceipt.amount}
                          </span>
                          <span className="font-semibold text-[#15171C]">
                            {activeReceipt.plan}
                          </span>
                          <span className="text-[#525866]">· {activeReceipt.channel}</span>
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  </div>
                  <div className="shrink-0 rounded-[12px] bg-white px-3.5 py-2 text-right shadow-2xs">
                    <div className="text-[11px] text-[#525866]">
                      {isZh ? '本月累计净入账' : 'Monthly MRR demo'}
                    </div>
                    <div className="font-mono text-[18px] font-bold text-[#0B6E44]">
                      ${simulatedTotal.toLocaleString('en-US')}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#525866]">
                  <span>
                    {isZh
                      ? '固定 VPS 成本仅 $6/月 · Web.Casa 开源抽成 $0'
                      : 'Flat $6/mo VPS · $0 Web.Casa platform tax'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSwitchMode('local')}
                    className="font-medium text-[#2A43CF] hover:underline"
                  >
                    {isZh ? '切回 localhost:3000 看痛点对比' : 'Compare against localhost:3000'}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Right 5 cols: 3 Animated Outcome Tiles */}
      <div className="flex flex-col justify-between gap-4 lg:col-span-5">
        <div className="rounded-[22px] bg-[#E6EBFF] p-6">
          <div className="flex items-center justify-between">
            <div className="font-mono text-[38px] font-bold leading-none tracking-[-0.04em] text-[#2A43CF]">
              5 min
            </div>
            <motion.span
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#2A43CF] shadow-2xs"
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
            >
              <SolarIcon name="bolt" size={20} />
            </motion.span>
          </div>
          <h3 className="mt-2.5 text-[17px] font-semibold text-[#15171C]">
            {isZh ? '从本地端口到自有域名 HTTPS' : 'From localhost to branded HTTPS'}
          </h3>
          <p className="mt-1 text-[14px] leading-[1.6] text-[#454B59]">
            {isZh
              ? '免写 Nginx 配置、免手工续期证书，AI 写完一下午就能直接对外展示并收款。'
              : 'Zero Nginx boilerplate or manual cert renewals—ship and monetize the same afternoon.'}
          </p>
        </div>

        <div className="rounded-[22px] bg-[#E0F4E9] p-6">
          <div className="flex items-center justify-between">
            <div className="font-mono text-[38px] font-bold leading-none tracking-[-0.04em] text-[#0B6E44]">
              ~62 MB
            </div>
            <div className="w-24">
              <div className="h-2.5 overflow-hidden rounded-full bg-white/80">
                <motion.div
                  className="h-full rounded-full bg-[#0E8754]"
                  initial={{ width: '0%' }}
                  animate={{ width: '16%' }}
                  transition={{ duration: 1.1, ease: 'easeOut' }}
                />
              </div>
              <div className="mt-1 text-right font-mono text-[11px] font-semibold text-[#0B6E44]">
                1.5% / 4 GB
              </div>
            </div>
          </div>
          <h3 className="mt-2.5 text-[17px] font-semibold text-[#15171C]">
            {isZh ? '单二进制轻装运行，小服务器也能赚钱' : 'Single-binary footprint fits a $6 VPS'}
          </h3>
          <p className="mt-1 text-[14px] leading-[1.6] text-[#454B59]">
            {isZh
              ? '控制面内嵌 Turso 与 Pingora，把内存和带宽留给你的 AI 应用与真实付费用户。'
              : 'Embedded Turso and Pingora leave nearly all RAM free for your app and paying users.'}
          </p>
        </div>

        <div className="rounded-[22px] bg-[#15171C] p-6 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[14px] text-[#8EA2FF]">
              {isZh ? '收款链路就绪' : 'Monetization ready'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[12px] text-[#7BE3B5]">
              <motion.span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#7BE3B5]"
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              />
              <span>{isZh ? '0% 平台抽成' : '0% platform tax'}</span>
            </span>
          </div>
          <p className="mt-2.5 text-[15px] leading-[1.6] text-white/85">
            {isZh
              ? '支持 Stripe、Creem、LemonSqueezy、微信/支付宝公网回调，用户越多、单客成本越低。'
              : 'Ready for Stripe, LemonSqueezy, Paddle & Creem webhooks—your margin expands as you grow.'}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Step 01 Animated Visual Demo: Auto-detect -> Build -> Healthcheck -> Live 24/7 */
function StepBuildDemo({ locale }: { locale: Locale }) {
  const isZh = locale === 'zh';
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPhase((prev) => (prev + 1) % 4);
    }, 1500);
    return () => window.clearInterval(id);
  }, []);

  const stages = isZh
    ? [
        { label: '收到 AI 项目推送', detail: '自动识别 Next.js + API', pct: '100%' },
        { label: '云端自动构建镜像', detail: '缓存加速 · 免手写配置', pct: '100%' },
        { label: '启动前健康检查', detail: 'HTTP 200 体检通过', pct: '100%' },
        { label: '24×7 常驻接管流量', detail: '合盖不掉线 · 随时访问', pct: 'LIVE' },
      ]
    : [
        { label: 'AI repo received', detail: 'Auto-detected Next.js + API', pct: '100%' },
        { label: 'Clean container build', detail: 'Cached layers · zero Nginx', pct: '100%' },
        { label: 'Health probe verified', detail: 'HTTP 200 ready check passed', pct: '100%' },
        { label: 'Live 24/7 on VPS', detail: 'Zero-downtime traffic active', pct: 'LIVE' },
      ];

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between rounded-[14px] border border-white/10 bg-white/[0.06] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#3B5BFD]/25 text-[#8EA2FF]">
            <SolarIcon name="codeSquare" size={17} />
          </span>
          <div>
            <div className="text-[13.5px] font-semibold text-white">ai-saas-app</div>
            <div className="text-[12px] text-white/60">
              {isZh ? '来自 Cursor / Claude Code 推送' : 'Pushed from Cursor / Claude Code'}
            </div>
          </div>
        </div>
        <motion.span
          className="rounded-full bg-[#3B5BFD]/25 px-2.5 py-1 font-mono text-[11.5px] font-semibold text-[#A5B6FF]"
          animate={{ opacity: [0.65, 1, 0.65] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        >
          {phase === 3 ? (isZh ? '已上线' : 'LIVE') : isZh ? '自动部署中' : 'SHIPPING'}
        </motion.span>
      </div>

      <div className="space-y-2.5">
        {stages.map((st, idx) => {
          const done = idx <= phase;
          const active = idx === phase;
          return (
            <motion.div
              key={st.label}
              animate={{
                scale: active ? 1.015 : 1,
                borderColor: active ? 'rgba(142,162,255,0.55)' : 'rgba(255,255,255,0.08)',
              }}
              transition={{ duration: 0.25 }}
              className="rounded-[14px] border bg-[#0D1017] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold transition-colors ${
                      done
                        ? 'bg-[#0E8754] text-white'
                        : 'bg-white/10 text-white/45'
                    }`}
                  >
                    {done ? '✓' : idx + 1}
                  </span>
                  <span className={`text-[13.5px] font-medium ${done ? 'text-white' : 'text-white/55'}`}>
                    {st.label}
                  </span>
                </div>
                <span
                  className={`font-mono text-[11.5px] font-semibold ${
                    done ? 'text-[#7BE3B5]' : 'text-white/35'
                  }`}
                >
                  {done ? st.pct : '…'}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[#3B5BFD] to-[#3DBB85]"
                  animate={{ width: done ? '100%' : '8%' }}
                  transition={{ duration: 0.55, ease: 'easeOut' }}
                />
              </div>
              <div className="mt-1.5 text-[12px] text-white/55">{st.detail}</div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/** Step 02 Animated Visual Demo: Auto TLS Padlock + Pingora Zero-Downtime Cutover */
function StepHttpsDemo({ locale }: { locale: Locale }) {
  const isZh = locale === 'zh';
  return (
    <div className="space-y-4">
      {/* Animated Padlock Banner */}
      <div className="rounded-[16px] border border-[#3DBB85]/30 bg-[#0E8754]/15 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <motion.span
              className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#0E8754] text-white"
              animate={{ scale: [1, 1.08, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <SolarIcon name="shieldCheck" size={20} />
            </motion.span>
            <div>
              <div className="font-mono text-[14px] font-bold text-[#7BE3B5]">
                https://app.yourdomain.com
              </div>
              <div className="text-[12px] text-white/75">
                {isZh ? 'Let’s Encrypt 自动签发与自动续期' : 'Auto-issued & auto-renewed Let’s Encrypt TLS'}
              </div>
            </div>
          </div>
          <span className="rounded-full bg-[#7BE3B5]/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#7BE3B5]">
            TLS 1.3
          </span>
        </div>
      </div>

      {/* Animated Traffic Stream through Pingora */}
      <div className="rounded-[16px] border border-white/10 bg-[#0D1017] p-4">
        <div className="flex items-center justify-between text-[12.5px] text-white/75">
          <span>{isZh ? 'Pingora 零停机路由实时流量' : 'Pingora lock-free live routing'}</span>
          <span className="font-mono text-[#7BE3B5]">0 dropped</span>
        </div>

        <div className="mt-4 space-y-3">
          {(isZh
            ? [
                { src: '全球访客打开网站', dst: '应用容器 v2', color: '#8EA2FF', delay: 0 },
                { src: 'Stripe / Creem 回调', dst: '收款接口 200 OK', color: '#7BE3B5', delay: 0.7 },
                { src: '小红书 / X 抓 OG 图', dst: '精美分享卡片', color: '#F6BE98', delay: 1.4 },
              ]
            : [
                { src: 'Global user visits', dst: 'App container v2', color: '#8EA2FF', delay: 0 },
                { src: 'Stripe / Paddle webhook', dst: 'Billing 200 OK', color: '#7BE3B5', delay: 0.7 },
                { src: 'X / PH link preview', dst: 'Rich OG card', color: '#F6BE98', delay: 1.4 },
              ]
          ).map((flow) => (
            <div key={flow.src} className="grid grid-cols-12 items-center gap-2 text-[12px]">
              <span className="col-span-4 truncate text-white/80">{flow.src}</span>
              <div className="relative col-span-4 h-6 overflow-hidden rounded-full bg-white/[0.06]">
                <motion.span
                  aria-hidden="true"
                  className="absolute top-1/2 left-0 h-2 w-7 -translate-y-1/2 rounded-full"
                  style={{ backgroundColor: flow.color }}
                  animate={{ x: ['-40%', '480%'] }}
                  transition={{
                    duration: 1.9,
                    delay: flow.delay,
                    repeat: Infinity,
                    ease: 'linear',
                  }}
                />
              </div>
              <span
                className="col-span-4 truncate text-right font-medium"
                style={{ color: flow.color }}
              >
                {flow.dst}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Share Preview Mini Card */}
      <div className="rounded-[14px] border border-white/10 bg-white/[0.05] p-3.5 text-[12.5px] text-white/80">
        <div className="flex items-center gap-2 font-semibold text-white">
          <SolarIcon name="globe" size={15} className="text-[#8EA2FF]" />
          <span>{isZh ? '社媒发帖效果预览：专业域名 + 绿色锁头' : 'Social share preview: trusted branded domain'}</span>
        </div>
        <p className="mt-1 text-white/60">
          {isZh
            ? '不再是奇怪的随机穿透网址，用户放心点击注册并绑定支付方式。'
            : 'No suspicious tunnel links—buyers feel confident signing up and entering a card.'}
        </p>
      </div>
    </div>
  );
}

/** Step 03 Animated Visual Demo: Secret Encryption Vault + Managed DB + Cloud S3 Backup */
function StepVaultBackupDemo({ locale }: { locale: Locale }) {
  const isZh = locale === 'zh';
  return (
    <div className="space-y-4">
      {/* Secret Encryption Vault */}
      <div className="rounded-[16px] border border-white/10 bg-[#0D1017] p-4">
        <div className="flex items-center justify-between text-[12.5px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#F6BE98]">
            <SolarIcon name="key" size={15} />
            <span>{isZh ? 'AES-256-GCM 密钥保险箱' : 'AES-256-GCM Secret Vault'}</span>
          </span>
          <span className="font-mono text-[11px] text-white/55">
            {isZh ? '日志自动脱敏' : 'Log-scrubbed'}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            { name: 'LLM_API_KEY', status: isZh ? '已加密封存' : 'Encrypted' },
            { name: 'WEBHOOK_SECRET', status: isZh ? '已加密封存' : 'Encrypted' },
          ].map((sec, idx) => (
            <motion.div
              key={sec.name}
              animate={{ borderColor: ['rgba(246,190,152,0.18)', 'rgba(246,190,152,0.55)', 'rgba(246,190,152,0.18)'] }}
              transition={{ duration: 2.6, delay: idx * 0.9, repeat: Infinity }}
              className="rounded-[11px] border bg-white/[0.04] px-3 py-2.5"
            >
              <div className="truncate font-mono text-[12px] text-white">{sec.name}</div>
              <div className="mt-1 flex items-center gap-1 text-[11.5px] text-[#7BE3B5]">
                <span>🔒</span>
                <span>{sec.status}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Managed DB -> Animated Snapshot Stream -> S3/R2 */}
      <div className="rounded-[16px] border border-white/10 bg-[#0D1017] p-4">
        <div className="grid grid-cols-11 items-center gap-2">
          <div className="col-span-4 rounded-[12px] bg-[#FFEBDD]/12 p-3 text-center ring-1 ring-[#F6BE98]/25">
            <SolarIcon name="database" size={20} className="mx-auto text-[#F6BE98]" />
            <div className="mt-1.5 text-[12.5px] font-semibold text-white">
              {isZh ? '托管数据库' : 'Managed DB'}
            </div>
            <div className="text-[11px] text-white/60">PG / WodenBase</div>
          </div>

          <div className="relative col-span-3 flex flex-col items-center">
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="absolute inset-y-0 w-1/2 rounded-full bg-[#3DBB85]"
                animate={{ x: ['-100%', '220%'] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              />
            </div>
            <span className="mt-2 font-mono text-[10.5px] text-[#7BE3B5]">
              {isZh ? '定时加密备份' : 'Auto snapshot'}
            </span>
          </div>

          <div className="col-span-4 rounded-[12px] bg-[#0E8754]/18 p-3 text-center ring-1 ring-[#7BE3B5]/25">
            <SolarIcon name="shieldCheck" size={20} className="mx-auto text-[#7BE3B5]" />
            <div className="mt-1.5 text-[12.5px] font-semibold text-white">S3 / R2</div>
            <div className="text-[11px] text-[#B7F2D7]">
              {isZh ? '一键可恢复' : '1-click restore'}
            </div>
          </div>
        </div>
      </div>

      {/* 7 Engines Pill Strip */}
      <div className="flex flex-wrap gap-1.5">
        {['PostgreSQL', 'WodenBase', 'MySQL', 'MariaDB', 'Redis', 'Valkey', 'MongoDB'].map(
          (engine) => (
            <span
              key={engine}
              className="rounded-full bg-white/10 px-2.5 py-1 text-[11.5px] font-medium text-white/85"
            >
              {engine}
            </span>
          ),
        )}
      </div>
    </div>
  );
}

/** Step 04 Animated Visual Demo: Interactive 1-Second Rollback + Human-Gated MCP AI Ops */
function StepGrowthMcpDemo({ locale }: { locale: Locale }) {
  const isZh = locale === 'zh';
  const [releaseState, setReleaseState] = useState<'healthy' | 'buggy' | 'restored'>('healthy');
  const [mcpApproved, setMcpApproved] = useState(false);

  return (
    <div className="space-y-4">
      {/* Interactive Rollback Mini Simulator */}
      <div className="rounded-[16px] border border-white/10 bg-[#0D1017] p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white">
            <SolarIcon name="pin" size={16} className="text-[#F27BA3]" />
            <span>{isZh ? '黄金版本置顶 · 秒级回滚演练' : 'Pinned golden release · Rollback drill'}</span>
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
              releaseState === 'buggy'
                ? 'bg-[#D6336C]/25 text-[#FF9EC0]'
                : 'bg-[#0E8754]/25 text-[#7BE3B5]'
            }`}
          >
            {releaseState === 'buggy'
              ? isZh
                ? 'v1.4 报错'
                : 'v1.4 Error'
              : releaseState === 'restored'
                ? isZh
                  ? '已秒切回 v1.3'
                  : 'Restored v1.3'
                : isZh
                  ? 'v1.3 稳定收款'
                  : 'v1.3 Healthy'}
          </span>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={releaseState}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="mt-3 rounded-[12px] bg-white/[0.05] p-3 text-[12.5px] leading-[1.6] text-white/80"
          >
            {releaseState === 'healthy' &&
              (isZh
                ? '当前置顶版本 v1.3 运行稳定，支付接口 100% 正常。点击下方按钮模拟一次 AI 改坏代码。'
                : 'Pinned build v1.3 is serving checkouts cleanly. Click below to simulate a faulty AI deploy.')}
            {releaseState === 'buggy' &&
              (isZh
                ? '检测到新发版 v1.4 结账页报错！置顶黄金版本 v1.3 完好保存在本机，可立即无损切回。'
                : 'Regression detected in v1.4 checkout! Your pinned v1.3 build is ready for instant cutover.')}
            {releaseState === 'restored' &&
              (isZh
                ? '1 秒内已通过 Pingora 无锁切回 v1.3，正在付款的用户完全无感知！'
                : 'Pingora cut traffic back to v1.3 in under 1 second—zero dropped checkouts!')}
          </motion.div>
        </AnimatePresence>

        <div className="mt-3 flex flex-wrap gap-2">
          {releaseState !== 'buggy' ? (
            <button
              type="button"
              onClick={() => setReleaseState('buggy')}
              className="rounded-[9px] bg-[#D6336C]/25 px-3 py-1.5 text-[12.5px] font-semibold text-[#FFB3CE] transition-colors hover:bg-[#D6336C]/35"
            >
              {isZh ? '模拟发版翻车' : 'Simulate bad deploy'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setReleaseState('restored')}
              className="rounded-[9px] bg-[#0E8754] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#12A166]"
            >
              {isZh ? '一键 1 秒回滚到黄金版 v1.3' : 'Roll back to pinned v1.3 now'}
            </button>
          )}
        </div>
      </div>

      {/* Interactive Human-Gated MCP AI Ops */}
      <div className="rounded-[16px] border border-white/10 bg-[#0D1017] p-4">
        <div className="flex items-center justify-between gap-2 text-[12.5px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#8EA2FF]">
            <SolarIcon name="mcp" size={16} />
            <span>{isZh ? 'AI 助手（MCP）巡检提议' : 'AI Ops (/mcp) proposal'}</span>
          </span>
          <span className="font-mono text-[11px] text-white/55">
            {mcpApproved ? (isZh ? '已批准执行' : 'Approved') : isZh ? '等待你确认' : 'Human gate'}
          </span>
        </div>
        <p className="mt-2 text-[12.5px] leading-[1.6] text-white/80">
          {isZh
            ? '“我检查了线上日志，发现并发上涨导致缓存命中率下降，建议重启 worker 并扩容连接池，是否批准？”'
            : '“I inspected live logs: traffic spiked 4× after your launch post. Restart worker with higher pool size?”'}
        </p>
        <button
          type="button"
          onClick={() => setMcpApproved((v) => !v)}
          className={`mt-3 inline-flex items-center gap-1.5 rounded-[9px] px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
            mcpApproved
              ? 'bg-[#0E8754] text-white'
              : 'bg-white text-[#15171C] hover:bg-[#E6EBFF]'
          }`}
        >
          <SolarIcon name="shieldCheck" size={14} />
          <span>
            {mcpApproved
              ? isZh
                ? '已人工批准并写入审计日志（点此重置）'
                : 'Approved & audit-logged (reset)'
              : isZh
                ? '点击亲自批准 AI 执行'
                : 'Approve as human founder'}
          </span>
        </button>
      </div>
    </div>
  );
}

export function ShipAiAppsLandingView({
  locale,
  currentPath,
}: {
  locale: Locale;
  currentPath: string;
}) {
  const isZh = locale === 'zh';

  // Section 1: Hero interactive mode & live simulated receipt ticker
  const [stageMode, setStageMode] = useState<'live' | 'local'>('live');
  const [receiptIdx, setReceiptIdx] = useState(0);

  // Section 2: 4-step journey + optional auto-play tour
  const [activeStepId, setActiveStepId] = useState<ShipStepId>('ship-code');
  const [autoPlaySteps, setAutoPlaySteps] = useState(false);
  const stepTabRefs = useRef<Partial<Record<ShipStepId, HTMLButtonElement | null>>>({});

  // Section 4: Profit calculator
  const [paidUsers, setPaidUsers] = useState<number>(120);
  const [arpuUsd, setArpuUsd] = useState<number>(19);

  // Section 5: Monetization playbooks
  const [activePlaybookId, setActivePlaybookId] = useState<PlaybookId>('ai-saas');
  const playbookTabRefs = useRef<Partial<Record<PlaybookId, HTMLButtonElement | null>>>({});

  // Section 6: FAQ + single-line install copy
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [copiedInstall, setCopiedInstall] = useState(false);
  const installCopyTimerRef = useRef<number | null>(null);

  const activeStep =
    SHIP_AI_STEPS.find((item) => item.id === activeStepId) ?? SHIP_AI_STEPS[0];
  const activePlaybook =
    MONETIZATION_PLAYBOOKS.find((item) => item.id === activePlaybookId) ??
    MONETIZATION_PLAYBOOKS[0];
  const profit = computeIndieProfitComparison(paidUsers, arpuUsd);

  useEffect(() => {
    if (stageMode !== 'live') return;
    const id = window.setInterval(() => {
      setReceiptIdx((prev) => prev + 1);
    }, 3200);
    return () => window.clearInterval(id);
  }, [stageMode]);

  useEffect(() => {
    if (!autoPlaySteps) return;
    const id = window.setInterval(() => {
      setActiveStepId((prev) => {
        const idx = SHIP_AI_STEPS.findIndex((s) => s.id === prev);
        const next = SHIP_AI_STEPS[(idx + 1) % SHIP_AI_STEPS.length];
        return next ? next.id : 'ship-code';
      });
    }, 5200);
    return () => window.clearInterval(id);
  }, [autoPlaySteps]);

  useEffect(() => {
    return () => {
      if (installCopyTimerRef.current !== null) {
        window.clearTimeout(installCopyTimerRef.current);
      }
    };
  }, []);

  const selectStep = (nextId: ShipStepId, moveFocus = false) => {
    setAutoPlaySteps(false);
    setActiveStepId(nextId);
    if (moveFocus) {
      stepTabRefs.current[nextId]?.focus();
    }
  };

  const handleStepKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const nextIndex = resolveTablistKeyNextIndex(event.key, index, SHIP_AI_STEPS.length);
    if (nextIndex === null) return;
    event.preventDefault();
    const nextItem = SHIP_AI_STEPS[nextIndex];
    if (nextItem) {
      selectStep(nextItem.id, true);
    }
  };

  const handlePlaybookKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const nextIndex = resolveTablistKeyNextIndex(
      event.key,
      index,
      MONETIZATION_PLAYBOOKS.length,
    );
    if (nextIndex === null) return;
    event.preventDefault();
    const nextItem = MONETIZATION_PLAYBOOKS[nextIndex];
    if (nextItem) {
      setActivePlaybookId(nextItem.id);
      playbookTabRefs.current[nextItem.id]?.focus();
    }
  };

  const handleCopyInstall = async () => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(ONE_LINE_INSTALL_CMD);
      setCopiedInstall(true);
      if (installCopyTimerRef.current !== null) {
        window.clearTimeout(installCopyTimerRef.current);
      }
      installCopyTimerRef.current = window.setTimeout(() => {
        setCopiedInstall(false);
        installCopyTimerRef.current = null;
      }, 1800);
    } catch {
      setCopiedInstall(false);
    }
  };

  const formatUsd = (value: number) => `$${value.toLocaleString('en-US')}`;

  return (
    <AtelierShell locale={locale} currentPath={currentPath}>
      <div className="bg-white text-[#15171C]">
        {/* SECTION 1: Hero & Animated localhost:3000 -> Public HTTPS Revenue Theatre */}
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
              <a href={`/${locale}/solutions/`} className="hover:text-[#15171C]">
                {isZh ? '场景方案' : 'Solutions'}
              </a>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-[#15171C]">
                {isZh ? '从 localhost:3000 上线变现' : 'Ship AI Apps to Revenue'}
              </span>
            </nav>

            <div className="mt-6 max-w-[940px]">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full bg-[#E6EBFF] px-3.5 py-1.5 text-[13.5px] font-semibold text-[#2A43CF]">
                <SolarIcon name="stars" size={16} />
                <span>
                  {isZh
                    ? `Web.Casa ${SITE_META.releaseTag} · AI 应用上线变现指南`
                    : `Web.Casa ${SITE_META.releaseTag} · Ship & Monetize AI Apps`}
                </span>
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
                    别让 AI 写好的好产品，
                    <br className="hidden sm:inline" />
                    永远困在 <span className="font-mono text-[#2A43CF]">localhost:3000</span>
                  </>
                ) : (
                  <>
                    Your AI built it on{' '}
                    <span className="font-mono text-[#2A43CF]">localhost:3000</span>.
                    <br className="hidden sm:inline" />
                    Now let the world pay for it.
                  </>
                )}
              </h1>

              <p className="mt-4 max-w-[62ch] text-[17px] leading-[1.7] text-[#454B59]">
                {isZh
                  ? '用 Cursor、Claude Code 或 Lovable 一下午就能做出惊艳原型，但跑在自己电脑里的网页没人打得开，也接不到支付回调。Web.Casa 2.0 把一台普通 Linux 服务器变成你的公网产品基地：自动 HTTPS、托管数据库、加密密钥与零停机发版，让你把更多营收留在自己口袋。'
                  : 'AI tools get you from idea to working app in an afternoon—but localhost dies when your laptop sleeps and rejects every payment webhook. Web.Casa 2.0 turns one flat-rate Linux VPS into your public HTTPS home with managed databases, encrypted secrets, and zero-downtime deploys.'}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href={`/${locale}/install/`}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-[12px] bg-[#15171C] px-6 py-3.5 text-[15px] font-medium text-white transition-colors hover:bg-[#272B35]"
                >
                  <SolarIcon name="bolt" size={16} className="text-[#8EA2FF]" />
                  <span>{isZh ? '5 分钟装上 Web.Casa 2.0' : 'Install Web.Casa 2.0'}</span>
                </a>
                <a
                  href="#profit-calculator"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[12px] border border-[#15171C]/14 bg-[#F7F8FA] px-5 py-3.5 text-[15px] font-medium text-[#15171C] transition-colors hover:bg-white"
                >
                  <span>{isZh ? '算算多留多少利润' : 'Estimate profit saved'}</span>
                  <SolarIcon name="arrowRight" size={14} />
                </a>
                <a
                  href="#four-steps"
                  className="inline-flex items-center gap-1 whitespace-nowrap px-3 py-3 text-[15px] font-medium text-[#2A43CF] hover:underline"
                >
                  <span>{isZh ? '看 4 步动画演示' : 'Watch the 4-step demo'}</span>
                  <SolarIcon name="arrowRight" size={14} />
                </a>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2 text-[13px] text-[#525866]">
                <span>{isZh ? '适配你顺手的 AI 开发工具：' : 'Works with your AI coding stack:'}</span>
                {AI_BUILDER_TOOLS.map((tool) => (
                  <span
                    key={tool}
                    className="rounded-full border border-[#15171C]/10 bg-[#F7F8FA] px-3 py-0.5 font-medium text-[#15171C]"
                  >
                    {tool}
                  </span>
                ))}
              </div>
            </div>

            {/* Interactive Animated Transformation Stage */}
            <div className="mt-11 rounded-[28px] border border-[#15171C]/10 bg-[#F7F8FA] p-5 sm:p-8">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-[19px] font-semibold text-[#15171C]">
                    {isZh
                      ? '实时动画对比：困在「仅本机可见」 vs 跑通「公网自动收款」'
                      : 'Live animated comparison: trapped on localhost vs. earning on Web.Casa'}
                  </h2>
                  <p className="mt-1 text-[14px] text-[#525866]">
                    {isZh
                      ? '同一份 AI 生成的产品，点一下右侧开关，看看流量与支付回调如何从“全被拦截”变成“实时入账”。'
                      : 'Exact same AI-built app—flip the switch to watch blocked requests turn into live global checkouts.'}
                  </p>
                </div>

                <div
                  role="group"
                  aria-label={isZh ? '切换演示环境状态' : 'Toggle live preview environment'}
                  className="inline-flex shrink-0 items-center gap-1 self-start rounded-[14px] border border-[#15171C]/10 bg-white p-1.5 shadow-2xs sm:self-auto"
                >
                  <button
                    type="button"
                    aria-pressed={stageMode === 'local'}
                    onClick={() => setStageMode('local')}
                    className={`rounded-[10px] px-3.5 py-2 text-[13.5px] font-medium transition-all ${
                      stageMode === 'local'
                        ? 'bg-[#C2500A] text-white shadow-xs'
                        : 'text-[#525866] hover:bg-[#F7F8FA] hover:text-[#15171C]'
                    }`}
                  >
                    <span className="font-mono">localhost:3000</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={stageMode === 'live'}
                    onClick={() => setStageMode('live')}
                    className={`inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-[13.5px] font-medium transition-all ${
                      stageMode === 'live'
                        ? 'bg-[#0E8754] text-white shadow-xs'
                        : 'text-[#525866] hover:bg-[#F7F8FA] hover:text-[#15171C]'
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full bg-current opacity-85" />
                    <span>{isZh ? '已上线公网 HTTPS' : 'Live on Web.Casa'}</span>
                  </button>
                </div>
              </div>

              <div className="mt-6">
                <HeroFlowVisualizer
                  locale={locale}
                  mode={stageMode}
                  receiptIdx={receiptIdx}
                  onSwitchMode={setStageMode}
                />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: 4-Step Animated Visual Journey (Zero Code Walls!) */}
        <section id="four-steps" className="border-b border-[#15171C]/[0.07] bg-[#F7F8FA] py-20 md:py-24">
          <div className="mx-auto max-w-[1220px] px-4 sm:px-8">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div className="max-w-[740px]">
                <h2 className="font-editorial text-[32px] font-normal leading-[1.15] tracking-[-0.025em] text-[#15171C] sm:text-[42px]">
                  {isZh
                    ? '4 步动画演练：把 localhost:3000 变成持续收款的在线产品'
                    : 'Four animated steps from localhost:3000 to recurring revenue'}
                </h2>
                <p className="mt-3 text-[16px] leading-[1.68] text-[#454B59]">
                  {isZh
                    ? '无需啃晦涩的运维代码，点击下面任意步骤，直接看清每个环节是怎么自动跑起来的。'
                    : 'No walls of config boilerplate—click any stage to watch how Web.Casa automates each step.'}
                </p>
              </div>

              <button
                type="button"
                aria-pressed={autoPlaySteps}
                onClick={() => setAutoPlaySteps((v) => !v)}
                className={`inline-flex shrink-0 items-center gap-2 self-start rounded-full border px-4 py-2 text-[13.5px] font-semibold transition-all lg:self-auto ${
                  autoPlaySteps
                    ? 'border-[#2A43CF] bg-[#E6EBFF] text-[#2A43CF]'
                    : 'border-[#15171C]/14 bg-white text-[#15171C] hover:border-[#15171C]/30'
                }`}
              >
                <span aria-hidden="true">{autoPlaySteps ? '❚❚' : '▶'}</span>
                <span>
                  {autoPlaySteps
                    ? isZh
                      ? '暂停自动轮播'
                      : 'Pause auto-tour'
                    : isZh
                      ? '自动播放全流程'
                      : 'Auto-play tour'}
                </span>
              </button>
            </div>

            {/* Accessible Horizontal Tablist */}
            <div
              role="tablist"
              aria-orientation="horizontal"
              aria-label={isZh ? 'AI 应用上线 4 个阶段' : 'Four steps to ship AI apps'}
              className="mt-8 grid grid-cols-2 gap-2.5 lg:grid-cols-4"
            >
              {SHIP_AI_STEPS.map((step, index) => {
                const selected = step.id === activeStep.id;
                return (
                  <button
                    key={step.id}
                    ref={(el) => {
                      stepTabRefs.current[step.id] = el;
                    }}
                    id={`ship-step-tab-${step.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={STEP_TABPANEL_ID}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => selectStep(step.id)}
                    onKeyDown={(event) => handleStepKeyDown(event, index)}
                    className={`flex items-center gap-3 rounded-[16px] border px-4 py-3.5 text-left transition-all ${
                      selected
                        ? 'border-[#15171C] bg-[#15171C] text-white shadow-sm'
                        : 'border-[#15171C]/10 bg-white text-[#15171C] hover:border-[#15171C]/25'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${
                        selected ? 'bg-white/15 text-white' : ''
                      }`}
                      style={
                        selected
                          ? undefined
                          : { backgroundColor: step.pastelBg, color: step.accentText }
                      }
                    >
                      <SolarIcon name={step.icon} size={18} />
                    </span>
                    <span className="text-[14.5px] font-semibold leading-snug">
                      {step.tabLabel[locale]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Step Tabpanel: Story Left + Bespoke Animated Visual Demo Right */}
            <div
              id={STEP_TABPANEL_ID}
              role="tabpanel"
              aria-labelledby={`ship-step-tab-${activeStep.id}`}
              className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12"
            >
              {/* Left 6 cols: Story + Before/After */}
              <div className="flex flex-col justify-between rounded-[26px] border border-[#15171C]/[0.08] bg-white p-7 sm:p-8 lg:col-span-6">
                <div>
                  <span
                    className="inline-block rounded-full px-3 py-1 font-mono text-[13px] font-bold"
                    style={{
                      backgroundColor: activeStep.pastelBg,
                      color: activeStep.accentText,
                    }}
                  >
                    STEP {activeStep.stepNum}
                  </span>

                  <h3 className="mt-4 font-editorial text-[26px] leading-[1.2] text-[#15171C] sm:text-[31px]">
                    {activeStep.headline[locale]}
                  </h3>

                  <p className="mt-3 text-[15.5px] leading-[1.7] text-[#454B59]">
                    {activeStep.story[locale]}
                  </p>

                  <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-[16px] bg-[#F7F8FA] p-4">
                      <div className="text-[13px] font-semibold text-[#666D7C]">
                        {isZh ? '停在 localhost 时' : 'Stuck on localhost'}
                      </div>
                      <p className="mt-1.5 text-[14px] leading-[1.6] text-[#454B59]">
                        {activeStep.localhostPain[locale]}
                      </p>
                    </div>
                    <div
                      className="rounded-[16px] p-4"
                      style={{ backgroundColor: activeStep.pastelBg }}
                    >
                      <div
                        className="text-[13px] font-semibold"
                        style={{ color: activeStep.accentText }}
                      >
                        {isZh ? '接入 Web.Casa 2.0 后' : 'Live on Web.Casa 2.0'}
                      </div>
                      <p className="mt-1.5 text-[14px] leading-[1.6] text-[#15171C]">
                        {activeStep.webcasaWin[locale]}
                      </p>
                    </div>
                  </div>
                </div>

                <ul className="mt-6 space-y-2.5 border-t border-[#15171C]/[0.07] pt-5">
                  {activeStep.highlights[locale].map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 text-[14.5px] leading-[1.6] text-[#15171C]"
                    >
                      <SolarIcon name="check" size={18} className="mt-0.5 text-[#0E8754]" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Right 6 cols: Interactive Animated Demo Stage */}
              <div className="flex flex-col justify-between rounded-[26px] bg-[#15171C] p-6 text-white sm:p-7 lg:col-span-6">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[15px] font-semibold text-white">
                        {activeStep.demoTitle[locale]}
                      </div>
                      <div className="mt-0.5 text-[13px] text-white/60">
                        {activeStep.demoSubtitle[locale]}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 font-mono text-[12px] text-[#8EA2FF]">
                      {activeStep.stepNum}/04
                    </span>
                  </div>

                  <div className="mt-5">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeStep.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.24 }}
                      >
                        {activeStep.id === 'ship-code' && <StepBuildDemo locale={locale} />}
                        {activeStep.id === 'public-https' && <StepHttpsDemo locale={locale} />}
                        {activeStep.id === 'data-secrets' && <StepVaultBackupDemo locale={locale} />}
                        {activeStep.id === 'grow-monetize' && <StepGrowthMcpDemo locale={locale} />}
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/10 pt-4 text-[13px] text-white/65">
                  <span aria-live="polite">
                    {isZh
                      ? '支持左右方向键切换步骤，或点右上角自动轮播'
                      : 'Use Left/Right arrows to step through, or hit Auto-play'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const idx = SHIP_AI_STEPS.findIndex((s) => s.id === activeStep.id);
                      const next = SHIP_AI_STEPS[(idx + 1) % SHIP_AI_STEPS.length];
                      if (next) selectStep(next.id);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#8EA2FF] hover:text-white"
                  >
                    <span>{isZh ? '看下一步' : 'Next step'}</span>
                    <SolarIcon name="arrowRight" size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: Why People Discover, Trust & Pay for Your App (Animated Micro-Motion Bento) */}
        <section className="border-b border-[#15171C]/[0.07] bg-white py-20 md:py-24">
          <div className="mx-auto max-w-[1220px] px-4 sm:px-8">
            <div className="max-w-[740px]">
              <h2 className="font-editorial text-[32px] font-normal leading-[1.15] tracking-[-0.025em] text-[#15171C] sm:text-[42px]">
                {isZh
                  ? '被更多人看到，才谈得上成交与复购'
                  : 'Built to be discovered, trusted, and paid for'}
              </h2>
              <p className="mt-3 text-[16px] leading-[1.68] text-[#454B59]">
                {isZh
                  ? '独立产品赚钱不只靠写完功能，更靠稳定可访问的链接、可靠的收款回调与低到可以忽略的固定成本。'
                  : 'Shipping code is only half the battle. Discovery, checkout reliability, and healthy unit economics turn side projects into real businesses.'}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
              {VISIBILITY_CARDS.map((card, idx) => (
                <motion.div
                  key={card.id}
                  whileHover={{ y: -4 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                  className="flex flex-col justify-between rounded-[26px] p-7 sm:p-8"
                  style={{ backgroundColor: card.pastelBg }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[13.5px] font-semibold shadow-2xs"
                      style={{ color: card.accentText }}
                    >
                      <SolarIcon name={card.icon} size={16} />
                      <span>{card.stat[locale]}</span>
                    </span>
                    <motion.span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: card.accentText }}
                      animate={{ scale: [1, 1.4, 1], opacity: [0.45, 1, 0.45] }}
                      transition={{ duration: 2.2, delay: idx * 0.4, repeat: Infinity }}
                    />
                  </div>
                  <div className="mt-7">
                    <h3 className="text-[22px] font-semibold leading-[1.3] text-[#15171C]">
                      {card.title[locale]}
                    </h3>
                    <p className="mt-2.5 text-[15px] leading-[1.68] text-[#454B59]">
                      {card.body[locale]}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4: Interactive Indie Profit Margin Calculator */}
        <section
          id="profit-calculator"
          className="border-b border-[#15171C]/[0.07] bg-[#F7F8FA] py-20 md:py-24"
        >
          <div className="mx-auto max-w-[1220px] px-4 sm:px-8">
            <div className="max-w-[760px]">
              <h2 className="font-editorial text-[32px] font-normal leading-[1.15] tracking-[-0.025em] text-[#15171C] sm:text-[42px]">
                {isZh
                  ? '独立开发者利润留存计算器：别让云账单吃掉你的辛苦钱'
                  : 'Indie profit calculator: keep your margin as traffic grows'}
              </h2>
              <p className="mt-3 text-[16px] leading-[1.68] text-[#454B59]">
                {isZh
                  ? '拖动下面的付费用户滑块，实时对比「常见云 PaaS + 托管库按量叠加账单」与「固定月租 VPS + 0 抽成 Web.Casa 2.0」，看看一年能多留多少纯利润。'
                  : 'Slide your paying customer count to watch stacked cloud PaaS bills shrink against a predictable VPS running zero-tax Web.Casa 2.0.'}
              </p>
            </div>

            <div className="mt-9 grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left 5 cols: Controls */}
              <div className="flex flex-col justify-between rounded-[26px] border border-[#15171C]/[0.08] bg-white p-7 sm:p-8 lg:col-span-5">
                <div className="space-y-7">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <label
                        htmlFor="paid-users-range"
                        className="text-[15px] font-semibold text-[#15171C]"
                      >
                        {isZh ? '月付费用户数' : 'Monthly paying customers'}
                      </label>
                      <span className="font-mono text-[26px] font-bold text-[#2A43CF]">
                        {profit.paidUsers.toLocaleString('en-US')}
                      </span>
                    </div>
                    <input
                      id="paid-users-range"
                      type="range"
                      min={10}
                      max={2000}
                      step={10}
                      value={paidUsers}
                      onChange={(e) => setPaidUsers(Number(e.target.value))}
                      className="mt-4 h-2.5 w-full cursor-pointer accent-[#2A43CF]"
                    />
                    <div className="mt-3 flex flex-wrap gap-2">
                      {PAID_USER_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setPaidUsers(preset)}
                          className={`rounded-full px-3 py-1 font-mono text-[12.5px] font-medium transition-colors ${
                            paidUsers === preset
                              ? 'bg-[#15171C] text-white'
                              : 'bg-[#F7F8FA] text-[#525866] hover:bg-[#E6EBFF] hover:text-[#2A43CF]'
                          }`}
                        >
                          {preset}
                          {isZh ? ' 人' : ' users'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[15px] font-semibold text-[#15171C]">
                      {isZh ? '客单价（月订阅均价）' : 'Average monthly price (ARPU)'}
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2.5">
                      {ARPU_PRESETS.map((price) => (
                        <button
                          key={price}
                          type="button"
                          aria-pressed={arpuUsd === price}
                          onClick={() => setArpuUsd(price)}
                          className={`rounded-[12px] border py-2.5 font-mono text-[15px] font-semibold transition-all ${
                            arpuUsd === price
                              ? 'border-[#15171C] bg-[#15171C] text-white'
                              : 'border-[#15171C]/12 bg-[#F7F8FA] text-[#15171C] hover:border-[#15171C]/30'
                          }`}
                        >
                          ${price}
                          <span className="font-sans text-[12px] font-normal opacity-80">
                            {isZh ? '/月' : '/mo'}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-7 space-y-2 rounded-[16px] bg-[#E0F4E9] p-4 text-[13.5px] leading-[1.6] text-[#0B6E44]">
                  <div>
                    <span className="font-semibold">
                      {isZh ? '推荐配置：' : 'Recommended VPS: '}
                    </span>
                    <span>{profit.vpsTierLabel[locale]}</span>
                  </div>
                  <div className="font-medium text-[#15171C]">
                    {isZh
                      ? `只需 ${profit.breakEvenUsers} 位付费用户，就能覆盖整月服务器成本！`
                      : `Just ${profit.breakEvenUsers} paying customer${profit.breakEvenUsers > 1 ? 's' : ''} covers your entire monthly server bill.`}
                  </div>
                </div>
              </div>

              {/* Right 7 cols: Live Animated Output Stage */}
              <div className="flex flex-col justify-between rounded-[26px] bg-[#15171C] p-7 text-white sm:p-8 lg:col-span-7">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-[18px] bg-white/[0.06] p-5">
                    <div className="text-[13.5px] text-white/70">
                      {isZh ? '预估月营收（MRR）' : 'Estimated monthly revenue'}
                    </div>
                    <motion.div
                      key={profit.monthlyRevenueUsd}
                      initial={{ scale: 0.96, opacity: 0.7 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.18 }}
                      className="mt-1.5 font-mono text-[34px] font-bold tracking-[-0.03em] text-white"
                    >
                      {formatUsd(profit.monthlyRevenueUsd)}
                      <span className="text-[15px] font-normal text-white/60">
                        {isZh ? '/月' : '/mo'}
                      </span>
                    </motion.div>
                  </div>

                  <div className="rounded-[18px] bg-[#0E8754]/22 p-5 ring-1 ring-[#7BE3B5]/25">
                    <div className="text-[13.5px] text-[#B7F2D7]">
                      {isZh ? '使用 Web.Casa 每年多留利润' : 'Extra profit kept per year'}
                    </div>
                    <motion.div
                      key={profit.annualSavingsUsd}
                      initial={{ scale: 0.95, opacity: 0.75 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                      className="mt-1.5 font-mono text-[34px] font-bold tracking-[-0.03em] text-[#7BE3B5]"
                      aria-live="polite"
                    >
                      +{formatUsd(profit.annualSavingsUsd)}
                      <span className="text-[15px] font-normal text-[#B7F2D7]">
                        {isZh ? '/年' : '/yr'}
                      </span>
                    </motion.div>
                  </div>
                </div>

                {/* Spring-Animated Proportional Cost Bars */}
                <div className="mt-7 space-y-5">
                  <div>
                    <div className="flex items-baseline justify-between gap-2 text-[14px]">
                      <span className="text-white/85">
                        {isZh
                          ? '常见海外云 PaaS + 托管数据库 + 超额流量（估算）'
                          : 'Typical Cloud PaaS + Managed DB + Usage Overages'}
                      </span>
                      <span className="font-mono font-semibold text-[#F6BE98]">
                        {formatUsd(profit.cloudPaaSCostUsd)}
                        {isZh ? '/月' : '/mo'} · {isZh ? '留存' : 'keep'} {profit.cloudKeepPct}%
                      </span>
                    </div>
                    <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-white/10">
                      <motion.div
                        className="h-full rounded-full bg-[#F08A45]"
                        animate={{ width: '100%' }}
                        transition={{ type: 'spring', stiffness: 220, damping: 28 }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between gap-2 text-[14px]">
                      <span className="font-semibold text-white">
                        {isZh
                          ? '自有 Linux VPS + Web.Casa 2.0（开源 $0 授权）'
                          : 'Your Own Linux VPS + Web.Casa 2.0 ($0 Open Source)'}
                      </span>
                      <span className="font-mono font-semibold text-[#7BE3B5]">
                        {formatUsd(profit.webcasaVpsCostUsd)}
                        {isZh ? '/月' : '/mo'} · {isZh ? '留存' : 'keep'} {profit.webcasaKeepPct}%
                      </span>
                    </div>
                    <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-white/10">
                      <motion.div
                        className="h-full rounded-full bg-[#3DBB85]"
                        animate={{
                          width: `${Math.max(4, Math.round((profit.webcasaVpsCostUsd / Math.max(1, profit.cloudPaaSCostUsd)) * 100))}%`,
                        }}
                        transition={{ type: 'spring', stiffness: 220, damping: 28 }}
                      />
                    </div>
                  </div>
                </div>

                <p className="mt-6 border-t border-white/10 pt-4 text-[13px] leading-[1.6] text-white/60">
                  {isZh
                    ? '说明：云 PaaS 估算按常见「Pro 席位 $20 + 托管数据库 $25 + 随付费用户与流量增长的计算/带宽超额」保守建模；未计入支付渠道手续费与大模型 Token 成本。'
                    : 'Model note: illustrative cloud baseline combines a $20 Pro seat, $25 hosted DB, and modest per-user compute/egress scaling; excludes payment processor fees and LLM API tokens.'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: 3 Monetization Playbooks (Animated Flow Switcher) */}
        <section className="border-b border-[#15171C]/[0.07] bg-white py-20 md:py-24">
          <div className="mx-auto max-w-[1220px] px-4 sm:px-8">
            <div className="max-w-[760px]">
              <h2 className="font-editorial text-[32px] font-normal leading-[1.15] tracking-[-0.025em] text-[#15171C] sm:text-[42px]">
                {isZh
                  ? '3 类最容易跑通正现金流的 AI 产品变现剧本'
                  : 'Three proven monetization playbooks you can launch this week'}
              </h2>
              <p className="mt-3 text-[16px] leading-[1.68] text-[#454B59]">
                {isZh
                  ? '不管你做的是 SaaS、API 还是轻量工具站，都可以直接套用对应的部署组合。'
                  : 'Pick the business model that fits what your AI just built and deploy the exact stack on Web.Casa.'}
              </p>
            </div>

            <div
              role="tablist"
              aria-orientation="horizontal"
              aria-label={isZh ? '变现剧本分类' : 'Monetization playbooks'}
              className="mt-8 flex flex-wrap gap-2.5"
            >
              {MONETIZATION_PLAYBOOKS.map((pb, index) => {
                const selected = pb.id === activePlaybook.id;
                return (
                  <button
                    key={pb.id}
                    ref={(el) => {
                      playbookTabRefs.current[pb.id] = el;
                    }}
                    id={`ship-playbook-tab-${pb.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={PLAYBOOK_TABPANEL_ID}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActivePlaybookId(pb.id)}
                    onKeyDown={(event) => handlePlaybookKeyDown(event, index)}
                    className={`inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-[14.5px] font-semibold transition-all ${
                      selected
                        ? 'border-[#15171C] bg-[#15171C] text-white'
                        : 'border-[#15171C]/12 bg-[#F7F8FA] text-[#15171C] hover:border-[#15171C]/30'
                    }`}
                  >
                    <SolarIcon name={pb.icon} size={16} />
                    <span>{pb.tabLabel[locale]}</span>
                  </button>
                );
              })}
            </div>

            <div
              id={PLAYBOOK_TABPANEL_ID}
              role="tabpanel"
              aria-labelledby={`ship-playbook-tab-${activePlaybook.id}`}
              className="mt-5"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={activePlaybook.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.22 }}
                  className="grid grid-cols-1 gap-5 lg:grid-cols-12"
                >
                  <div
                    className="flex flex-col justify-between rounded-[26px] p-7 sm:p-8 lg:col-span-7"
                    style={{ backgroundColor: activePlaybook.pastelBg }}
                  >
                    <div>
                      <h3 className="font-editorial text-[26px] leading-[1.2] text-[#15171C] sm:text-[31px]">
                        {activePlaybook.headline[locale]}
                      </h3>
                      <p className="mt-3 text-[15.5px] leading-[1.7] text-[#454B59]">
                        {activePlaybook.summary[locale]}
                      </p>

                      <div className="mt-6 flex flex-wrap gap-2">
                        {activePlaybook.stack[locale].map((chip) => (
                          <span
                            key={chip}
                            className="rounded-full bg-white px-3.5 py-1.5 text-[13.5px] font-medium text-[#15171C] shadow-2xs"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-7 rounded-[18px] bg-white/90 p-5">
                      <div
                        className="text-[13.5px] font-semibold"
                        style={{ color: activePlaybook.accentText }}
                      >
                        {isZh ? '起步预算与优势' : 'Starter budget & edge'}
                      </div>
                      <div className="mt-1 font-mono text-[14.5px] font-semibold text-[#15171C]">
                        {activePlaybook.vpsBudget[locale]}
                      </div>
                      <p className="mt-1.5 text-[14px] leading-[1.6] text-[#454B59]">
                        {activePlaybook.webcasaEdge[locale]}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between rounded-[26px] border border-[#15171C]/[0.08] bg-[#F7F8FA] p-7 sm:p-8 lg:col-span-5">
                    <div>
                      <h4 className="text-[18px] font-semibold text-[#15171C]">
                        {isZh ? '从访客到入账的完整闭环' : 'How visitors turn into revenue'}
                      </h4>
                      <ol className="relative mt-5 space-y-5">
                        {activePlaybook.monetizationFlow[locale].map((item, idx) => (
                          <motion.li
                            key={item}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.1 }}
                            className="relative flex items-start gap-3.5"
                          >
                            <div className="relative flex flex-col items-center">
                              <motion.span
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[13px] font-bold"
                                style={{
                                  backgroundColor: activePlaybook.pastelBg,
                                  color: activePlaybook.accentText,
                                }}
                                animate={{ scale: [1, 1.08, 1] }}
                                transition={{
                                  duration: 2.4,
                                  delay: idx * 0.6,
                                  repeat: Infinity,
                                }}
                              >
                                {idx + 1}
                              </motion.span>
                            </div>
                            <span className="text-[14.5px] leading-[1.65] text-[#15171C]">
                              {item}
                            </span>
                          </motion.li>
                        ))}
                      </ol>
                    </div>

                    <div className="mt-7 border-t border-[#15171C]/[0.08] pt-5">
                      <a
                        href={activePlaybook.docHref(locale)}
                        className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#2A43CF] hover:underline"
                      >
                        <span>{activePlaybook.docLabel[locale]}</span>
                        <SolarIcon name="arrowRight" size={15} />
                      </a>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* SECTION 6: FAQ + Closing Launch Card */}
        <section className="bg-[#F7F8FA] py-20 md:py-24">
          <div className="mx-auto max-w-[1040px] px-4 sm:px-8">
            <h2 className="font-editorial text-[32px] font-normal leading-[1.15] tracking-[-0.025em] text-[#15171C] sm:text-[40px]">
              {isZh ? '独立开发者最常问的 5 个问题' : 'Five questions solo builders ask before launching'}
            </h2>

            <div className="mt-8 space-y-3">
              {SHIP_AI_FAQ[locale].map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="overflow-hidden rounded-[18px] border border-[#15171C]/[0.08] bg-white"
                  >
                    <button
                      id={`ship-ai-faq-btn-${idx}`}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`ship-ai-faq-panel-${idx}`}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-[16px] font-semibold text-[#15171C] transition-colors hover:bg-[#F7F8FA]/60"
                    >
                      <span>{item.q}</span>
                      <SolarIcon
                        name="chevronDown"
                        size={18}
                        className={`text-[#525866] transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <div
                      id={`ship-ai-faq-panel-${idx}`}
                      role="region"
                      aria-labelledby={`ship-ai-faq-btn-${idx}`}
                      hidden={!isOpen}
                      className="border-t border-[#15171C]/[0.06] px-6 py-4 text-[15px] leading-[1.7] text-[#454B59]"
                    >
                      {item.a}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Closing Launch CTA Card (only 1 copyable one-liner on the whole page) */}
            <div className="mt-14 rounded-[26px] bg-[#15171C] p-7 text-white shadow-[0_24px_60px_rgba(21,23,28,0.16)] sm:p-10">
              <h2 className="font-editorial text-[28px] font-normal leading-[1.18] sm:text-[36px]">
                {isZh
                  ? '今晚就把你的 localhost:3000 推向全世界'
                  : 'Ship your localhost:3000 to the world tonight'}
              </h2>
              <p className="mt-3 max-w-[58ch] text-[15.5px] leading-[1.68] text-white/75">
                {isZh
                  ? 'MIT / Apache-2.0 双许可开源，一行校验命令即可安装到 Ubuntu 24.04+ 或 Debian 13+，5 分钟完成首个 HTTPS 应用上线。'
                  : 'Dual-licensed under MIT / Apache-2.0. One verified command on Ubuntu 24.04+ or Debian 13+ gets your first HTTPS product online in 5 minutes.'}
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-[12px] border border-white/15 bg-[#0D1017] px-4 py-3">
                  <code className="truncate font-mono text-[13px] text-[#E6EDF3]">
                    <span className="mr-2 select-none text-[#8EA2FF]">$</span>
                    {ONE_LINE_INSTALL_CMD}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyInstall}
                    className="shrink-0 rounded-[8px] bg-white/12 px-3 py-1.5 text-[12.5px] font-medium text-white transition-colors hover:bg-white/22"
                  >
                    {copiedInstall
                      ? isZh
                        ? '已复制'
                        : 'Copied'
                      : isZh
                        ? '复制命令'
                        : 'Copy'}
                  </button>
                </div>
                <a
                  href={`/${locale}/docs/getting-started/first-deploy/`}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[12px] bg-[#3B5BFD] px-5 py-3.5 text-[14.5px] font-medium text-white transition-opacity hover:opacity-92"
                >
                  <span>{isZh ? '开始首个部署' : 'First deploy guide'}</span>
                  <SolarIcon name="arrowRight" size={15} />
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>
    </AtelierShell>
  );
}
