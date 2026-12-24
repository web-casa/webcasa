// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { SITE_META, type Locale } from '@/data/site-content';
import { FEATURES_LIST, type AccentTone } from '@/data/features-data';
import { COMPARISONS_LIST, SOLUTIONS_LIST } from '@/data/seo-pages-data';
import {
  buildSwitchLocalePath,
  DOC_MEGA_GROUPS,
  FEATURE_MEGA_GROUPS,
  getMegaNavEntries,
  ONE_LINE_INSTALL_CMD,
  type MegaMenuKey,
} from '@/data/navigation-data';
import { SolarIcon } from './SolarIcons';

export const ACCENT_HEX: Record<AccentTone, { main: string; soft: string; border: string }> = {
  blue: {
    main: '#3B5BFD',
    soft: 'rgba(59, 91, 253, 0.10)',
    border: 'rgba(59, 91, 253, 0.22)',
  },
  emerald: {
    main: '#0E8754',
    soft: 'rgba(14, 135, 84, 0.10)',
    border: 'rgba(14, 135, 84, 0.22)',
  },
  amber: {
    main: '#C2500A',
    soft: 'rgba(194, 80, 10, 0.10)',
    border: 'rgba(194, 80, 10, 0.22)',
  },
  rose: {
    main: '#D6336C',
    soft: 'rgba(214, 51, 108, 0.10)',
    border: 'rgba(214, 51, 108, 0.22)',
  },
};

export function AtelierHeader({
  locale,
  currentPath,
}: {
  locale: Locale;
  currentPath: string;
}) {
  const isZh = locale === 'zh';
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<MegaMenuKey | null>(null);
  const [openedBy, setOpenedBy] = useState<'hover' | 'click' | 'keyboard' | null>(null);
  const [featureGroup, setFeatureGroup] = useState<'core' | 'deploy' | 'ops'>('core');
  const [docGroup, setDocGroup] = useState<'start' | 'platform' | 'ops'>('start');
  const [copiedCmd, setCopiedCmd] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const triggerRefs = useRef<Partial<Record<MegaMenuKey, HTMLButtonElement | null>>>({});

  const normalized = currentPath.endsWith('/') ? currentPath : `${currentPath}/`;
  const switchLocalePath = buildSwitchLocalePath(currentPath, locale);

  const megaEntries = getMegaNavEntries(locale);

  const cancelClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const closeMenu = (restoreFocus = false) => {
    cancelClose();
    const prevKey = openMenu;
    setOpenMenu(null);
    setOpenedBy(null);
    if (restoreFocus && prevKey) {
      triggerRefs.current[prevKey]?.focus();
    }
  };

  const handleMenuEnter = (key: MegaMenuKey) => {
    cancelClose();
    if (openedBy === 'click' || openedBy === 'keyboard') {
      setOpenMenu(key);
      return;
    }
    setOpenMenu(key);
    setOpenedBy('hover');
  };

  const handleMenuLeave = () => {
    if (openedBy === 'click' || openedBy === 'keyboard') return;
    if (panelRef.current?.contains(document.activeElement)) return;
    cancelClose();
    closeTimerRef.current = window.setTimeout(() => {
      if (panelRef.current?.contains(document.activeElement)) return;
      setOpenMenu(null);
      setOpenedBy(null);
    }, 140);
  };

  const handleTriggerClick = (key: MegaMenuKey, isKeyboard: boolean) => {
    cancelClose();
    if (openMenu === key && (openedBy === 'click' || openedBy === 'keyboard')) {
      setOpenMenu(null);
      setOpenedBy(null);
      return;
    }
    setOpenMenu(key);
    setOpenedBy(isKeyboard ? 'keyboard' : 'click');
    if (isKeyboard) {
      window.requestAnimationFrame(() => {
        panelRef.current?.querySelector<HTMLElement>('button, a[href]')?.focus();
      });
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (openMenu) {
          const prevKey = openMenu;
          setOpenMenu(null);
          setOpenedBy(null);
          triggerRefs.current[prevKey]?.focus();
        }
        setMobileOpen(false);
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
        setOpenedBy(null);
        setMobileOpen(false);
      }
    };
    const mq = window.matchMedia('(min-width: 1024px)');
    const onViewportChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    mq.addEventListener('change', onViewportChange);
    return () => {
      cancelClose();
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      mq.removeEventListener('change', onViewportChange);
    };
  }, [openMenu]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyInstallCmd = async () => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(ONE_LINE_INSTALL_CMD);
      setCopiedCmd(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedCmd(false);
        copyTimerRef.current = null;
      }, 1600);
    } catch {
      setCopiedCmd(false);
    }
  };

  const activeFeatureGroup =
    FEATURE_MEGA_GROUPS.find((g) => g.id === featureGroup) ?? FEATURE_MEGA_GROUPS[0];
  const activeDocGroup =
    DOC_MEGA_GROUPS.find((g) => g.id === docGroup) ?? DOC_MEGA_GROUPS[0];

  const mobileNavItems = [
    ...megaEntries.map((item) => ({
      href: item.href,
      label: item.label,
      active: normalized.includes(`/${item.key}/`),
    })),
    {
      href: `/${locale}/ship-ai-apps/`,
      label: isZh ? 'localhost:3000 上线变现' : 'Ship AI Apps to Revenue',
      active: normalized.includes('/ship-ai-apps/'),
    },
    {
      href: `/${locale}/dbaas/`,
      label: isZh ? '自托管 DBaaS' : 'Self-Hosted DBaaS',
      active: normalized.includes('/dbaas/'),
    },
    {
      href: `/${locale}/install/`,
      label: isZh ? '安装指南' : 'Install',
      active: normalized.includes('/install/'),
    },
  ];

  return (
    <header
      ref={headerRef}
      onMouseLeave={handleMenuLeave}
      onBlur={(e) => {
        if (openMenu && !headerRef.current?.contains(e.relatedTarget as Node | null)) {
          closeMenu(false);
        }
      }}
      className="sticky top-0 z-30 border-b border-[#15171C]/[0.07] bg-[#F7F8FA]/90 backdrop-blur-xl"
    >
      <div className="mx-auto flex h-[68px] max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-8">
        <a href={`/${locale}/`} className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
          <img src="/webcasa-icon.svg" alt="Web.Casa" width={28} height={28} className="h-7 w-7 rounded-[7px]" />
          <span className="font-editorial text-[22px] tracking-[-0.02em] text-[#15171C]">
            Web.Casa
          </span>
        </a>

        <nav
          aria-label={isZh ? '主导航' : 'Primary navigation'}
          className="hidden items-center gap-1 text-[14px] font-medium lg:mr-auto lg:ml-6 lg:flex xl:ml-14 xl:gap-2"
        >
          {megaEntries.map((item) => {
            const isCurrent = normalized.includes(`/${item.key}/`);
            const isOpen = openMenu === item.key;
            return (
              <button
                key={item.key}
                ref={(el) => {
                  triggerRefs.current[item.key] = el;
                }}
                type="button"
                aria-expanded={isOpen}
                aria-haspopup="true"
                aria-controls={isOpen ? 'atelier-megamenu-panel' : undefined}
                onMouseEnter={() => handleMenuEnter(item.key)}
                onFocus={() => {
                  if (openMenu && openMenu !== item.key) {
                    setOpenMenu(item.key);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setOpenMenu(item.key);
                    setOpenedBy('keyboard');
                    window.requestAnimationFrame(() => {
                      panelRef.current?.querySelector<HTMLElement>('button, a[href]')?.focus();
                    });
                  }
                }}
                onClick={(e) => handleTriggerClick(item.key, e.detail === 0)}
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[10px] px-2.5 py-2 transition-colors xl:px-3 ${
                  isOpen
                    ? 'bg-[#15171C]/[0.06] font-semibold text-[#3B5BFD]'
                    : isCurrent
                      ? 'font-semibold text-[#3B5BFD]'
                      : 'text-[#3A3F4B] hover:bg-[#15171C]/[0.04] hover:text-[#15171C]'
                }`}
              >
                <span>{item.label}</span>
                <SolarIcon
                  name="chevronDown"
                  size={13}
                  className={`transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-[#3B5BFD]' : 'opacity-55'
                  }`}
                />
              </button>
            );
          })}
          <a
            href={`/${locale}/install/`}
            onMouseEnter={() => {
              if (openedBy === 'hover') closeMenu(false);
            }}
            className={`shrink-0 whitespace-nowrap rounded-[10px] px-2.5 py-2 transition-colors xl:px-3 ${
              normalized.includes('/install/')
                ? 'font-semibold text-[#3B5BFD]'
                : 'text-[#3A3F4B] hover:bg-[#15171C]/[0.04] hover:text-[#15171C]'
            }`}
          >
            {isZh ? '安装指南' : 'Install'}
          </a>
        </nav>

        <div className="hidden shrink-0 items-center gap-2 lg:flex xl:gap-2.5">
          <a
            href={switchLocalePath}
            className="inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[13px] font-medium text-[#525866] transition-colors hover:bg-[#15171C]/[0.05] hover:text-[#15171C]"
          >
            <SolarIcon name="globe" size={16} className="text-[#3B5BFD]" />
            <span>{isZh ? 'EN' : '中文'}</span>
          </a>
          <a
            href={SITE_META.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[13px] font-medium text-[#525866] transition-colors hover:text-[#15171C]"
          >
            <span>GitHub</span>
            <SolarIcon name="arrowUpRight" size={14} />
          </a>
          <a
            href={`/${locale}/install/`}
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#15171C] px-4 py-2 text-[13px] font-medium text-white transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-[#272B35] active:scale-[0.98]"
          >
            <SolarIcon name="bolt" size={15} className="text-[#8EA2FF]" />
            <span>{isZh ? '安装 v2.0' : 'Install v2.0'}</span>
          </a>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-controls={mobileOpen ? 'atelier-mobile-nav' : undefined}
          aria-label={isZh ? '切换导航菜单' : 'Toggle menu'}
          className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-[#15171C]/10 bg-white text-[#15171C] lg:hidden"
        >
          <SolarIcon name={mobileOpen ? 'close' : 'menu'} size={19} />
        </button>
      </div>

      {/* Desktop Split Sidebar Inspector MegaMenu */}
      <AnimatePresence>
        {openMenu && (
          <motion.div
            ref={panelRef}
            id="atelier-megamenu-panel"
            key="atelier-split-megamenu"
            initial={{ opacity: 0, y: -8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onMouseEnter={cancelClose}
            className="pointer-events-none absolute inset-x-0 top-[68px] z-40 hidden justify-center px-6 pt-2 lg:flex"
          >
            <div className="pointer-events-auto grid w-full max-w-[1060px] grid-cols-12 overflow-hidden rounded-[20px] border border-[#15171C]/[0.1] bg-white shadow-[0_26px_64px_-16px_rgba(21,23,28,0.18)]">
              {/* Left Sidebar Rail */}
              <div className="col-span-4 flex flex-col justify-between border-r border-[#15171C]/[0.08] bg-[#F7F8FA] p-4">
                {openMenu === 'features' && (
                  <div className="space-y-1.5" role="tablist" aria-orientation="vertical" aria-label={isZh ? '核心功能分层' : 'Feature layers'}>
                    <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#646B7A]">
                      {isZh ? '按架构分层浏览' : 'Browse by Layer'}
                    </div>
                    {FEATURE_MEGA_GROUPS.map((g) => {
                      const active = featureGroup === g.id;
                      return (
                        <button
                          key={g.id}
                          id={`atelier-tab-features-${g.id}`}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          aria-controls="atelier-tabpanel-features"
                          onMouseEnter={() => setFeatureGroup(g.id)}
                          onFocus={() => setFeatureGroup(g.id)}
                          onClick={() => setFeatureGroup(g.id)}
                          className={`w-full rounded-[12px] px-3 py-2.5 text-left transition-all ${
                            active
                              ? 'bg-white shadow-xs ring-1 ring-[#15171C]/[0.08]'
                              : 'hover:bg-white/70'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[13px] font-semibold text-[#15171C]">
                            <span>{g.label[locale]}</span>
                            <SolarIcon
                              name="arrowRight"
                              size={13}
                              className={active ? 'text-[#3B5BFD]' : 'opacity-30'}
                            />
                          </div>
                          <div className="mt-0.5 text-[11.5px] leading-[1.4] text-[#646B7A]">
                            {g.desc[locale]}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {openMenu === 'docs' && (
                  <div className="space-y-1.5" role="tablist" aria-orientation="vertical" aria-label={isZh ? '文档章节' : 'Doc chapters'}>
                    <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#646B7A]">
                      {isZh ? '文档章节目录' : 'Documentation Chapters'}
                    </div>
                    {DOC_MEGA_GROUPS.map((g) => {
                      const active = docGroup === g.id;
                      return (
                        <button
                          key={g.id}
                          id={`atelier-tab-docs-${g.id}`}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          aria-controls="atelier-tabpanel-docs"
                          onMouseEnter={() => setDocGroup(g.id)}
                          onFocus={() => setDocGroup(g.id)}
                          onClick={() => setDocGroup(g.id)}
                          className={`w-full rounded-[12px] px-3 py-2.5 text-left transition-all ${
                            active
                              ? 'bg-white shadow-xs ring-1 ring-[#15171C]/[0.08]'
                              : 'hover:bg-white/70'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[13px] font-semibold text-[#15171C]">
                            <span>{g.label[locale]}</span>
                            <SolarIcon
                              name="arrowRight"
                              size={13}
                              className={active ? 'text-[#3B5BFD]' : 'opacity-30'}
                            />
                          </div>
                          <div className="mt-0.5 text-[11.5px] leading-[1.4] text-[#646B7A]">
                            {g.desc[locale]}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {(openMenu === 'solutions' || openMenu === 'compare') && (
                  <div className="p-2">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#3B5BFD]">
                      {openMenu === 'solutions'
                        ? isZh
                          ? '生产场景蓝图'
                          : 'SOLUTIONS'
                        : isZh
                          ? '架构选型对比'
                          : 'COMPARE'}
                    </div>
                    <p className="mt-2 font-editorial text-[22px] leading-[1.2] text-[#15171C]">
                      {openMenu === 'solutions'
                        ? isZh
                          ? '按团队规模与基础设施选型'
                          : 'Matched to your infra'
                        : isZh
                          ? '透明、可复现的横向对比'
                          : 'Transparent benchmarks'}
                    </p>
                    <p className="mt-2 text-[12px] leading-[1.6] text-[#5C6373]">
                      {isZh
                        ? '每一份页面均附带可复现命令、真实内存占用实测与完整迁移步骤。'
                        : 'Every guide ships with reproducible commands, real RAM footprints, and migration steps.'}
                    </p>
                  </div>
                )}

                {/* Sidebar Bottom Utility */}
                <div className="mt-4 border-t border-[#15171C]/[0.07] pt-3.5 px-1">
                  <button
                    type="button"
                    onClick={handleCopyInstallCmd}
                    className="flex w-full items-center justify-between gap-2 rounded-[10px] border border-[#15171C]/[0.09] bg-white px-3 py-2 text-left font-mono text-[11px] text-[#3A3F4B] transition-colors hover:border-[#3B5BFD]/35"
                  >
                    <span className="truncate">
                      <span className="text-[#3B5BFD]">$</span> curl -fsSL .../install.sh | sudo bash
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-sans text-[10.5px] font-medium text-[#525866]">
                      <SolarIcon
                        name={copiedCmd ? 'check' : 'copy'}
                        size={13}
                        className={copiedCmd ? 'text-[#0E8754]' : 'opacity-70'}
                      />
                      {copiedCmd ? (isZh ? '已复制' : 'Copied') : isZh ? '复制' : 'Copy'}
                    </span>
                  </button>
                  <div className="mt-2.5 flex items-center justify-between px-1 text-[11.5px]">
                    <span className="font-mono text-[#7A8294]">{SITE_META.releaseTag}</span>
                    <a
                      href={`/${locale}/${openMenu}/`}
                      onClick={() => closeMenu(false)}
                      className="inline-flex items-center gap-1 font-semibold text-[#3B5BFD] hover:underline"
                    >
                      <span>{isZh ? '查看全部' : 'View all'}</span>
                      <SolarIcon name="arrowRight" size={12} />
                    </a>
                  </div>
                </div>
              </div>

              {/* Right Detail Stage */}
              <div className="col-span-8 p-5">
                {openMenu === 'features' && (
                  <div
                    id="atelier-tabpanel-features"
                    role="tabpanel"
                    aria-labelledby={`atelier-tab-features-${activeFeatureGroup.id}`}
                    className="grid grid-cols-2 gap-3"
                  >
                    {activeFeatureGroup.items.map((f) => {
                      const tone = ACCENT_HEX[f.accent];
                      return (
                        <a
                          key={f.slug}
                          href={`/${locale}/features/${f.slug}/`}
                          onClick={() => closeMenu(false)}
                          className="group rounded-[14px] border border-[#15171C]/[0.07] p-4 transition-all hover:border-[#3B5BFD]/35 hover:bg-[#F7F8FA]/70"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px]"
                              style={{ backgroundColor: tone.soft, color: tone.main }}
                            >
                              <SolarIcon name={f.icon} size={17} />
                            </span>
                            <span className="text-[13.5px] font-semibold text-[#15171C] group-hover:text-[#3B5BFD]">
                              {f.bentoTitle[locale]}
                            </span>
                          </div>
                          <p className="mt-2.5 text-[12px] leading-[1.55] text-[#5C6373]">
                            {f.bentoSubtitle[locale]}
                          </p>
                        </a>
                      );
                    })}
                  </div>
                )}

                {openMenu === 'solutions' && (
                  <div className="space-y-3">
                    <a
                      href={`/${locale}/ship-ai-apps/`}
                      onClick={() => closeMenu(false)}
                      className="group flex items-center justify-between gap-3 rounded-[14px] border border-[#3B5BFD]/25 bg-[#E6EBFF]/60 p-4 transition-all hover:border-[#3B5BFD]/45 hover:bg-[#E6EBFF]/90"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-white text-[#2A43CF] shadow-2xs">
                          <SolarIcon name="stars" size={18} />
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[14px] font-semibold text-[#15171C] group-hover:text-[#2A43CF]">
                              {isZh
                                ? '从 localhost:3000 上线公网并盈利变现'
                                : 'Ship AI-Built localhost:3000 to Revenue'}
                            </span>
                            <span className="rounded-full bg-[#3B5BFD] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                              New
                            </span>
                          </div>
                          <p className="mt-0.5 text-[12px] text-[#454B59]">
                            {isZh
                              ? 'AI 写完的应用 5 分钟配齐自有域名 HTTPS、数据库与支付 Webhook 闭环'
                              : 'Turn Cursor & Claude Code apps into public HTTPS products with billing webhooks'}
                          </p>
                        </div>
                      </div>
                      <SolarIcon name="arrowRight" size={16} className="shrink-0 text-[#2A43CF]" />
                    </a>
                    <div className="grid grid-cols-12 gap-3">
                      <a
                        href={`/${locale}/dbaas/`}
                        onClick={() => closeMenu(false)}
                        className="group col-span-8 flex items-center justify-between gap-3 rounded-[14px] border border-[#0E8754]/25 bg-[#E0F4E9]/55 p-4 transition-all hover:border-[#0E8754]/45 hover:bg-[#E0F4E9]/85"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-white text-[#0B6E44] shadow-2xs">
                            <SolarIcon name="database" size={18} />
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-[14px] font-semibold text-[#15171C] group-hover:text-[#0B6E44]">
                                {isZh ? '自托管 DBaaS（7 大引擎）' : 'Self-Hosted DBaaS (7 Engines)'}
                              </span>
                              <span className="rounded-full bg-[#0E8754] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                                DBaaS
                              </span>
                            </div>
                            <p className="mt-0.5 text-[12px] text-[#454B59]">
                              {isZh
                                ? '强制 TLS、PgDog、TTL 分支、AI 只读 SQL 与全引擎 S3 备份'
                                : 'Mandatory TLS, PgDog, TTL branching, RO SQL & S3 backups'}
                            </p>
                          </div>
                        </div>
                        <SolarIcon name="arrowRight" size={16} className="shrink-0 text-[#0B6E44]" />
                      </a>
                      <a
                        href={`/${locale}/dbaas/wodenbase/`}
                        onClick={() => closeMenu(false)}
                        className="group col-span-4 flex flex-col justify-between rounded-[14px] border border-[#C2500A]/25 bg-[#FFEBDD]/55 p-4 transition-all hover:border-[#C2500A]/45 hover:bg-[#FFEBDD]/85"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#15171C] group-hover:text-[#A14006]">
                            <img src="/icons/wodenbase.svg" alt="" width={18} height={18} className="h-[18px] w-[18px] shrink-0 object-contain" />
                            <span>WodenBase</span>
                          </span>
                          <SolarIcon name="arrowUpRight" size={14} className="shrink-0 text-[#A14006]" />
                        </div>
                        <p className="mt-1.5 text-[12px] leading-[1.45] text-[#454B59]">
                          {isZh ? 'MySQL 协议 + 原生 S3 备份与可选 REST/MCP' : 'MySQL protocol + native S3 & opt-in REST/MCP'}
                        </p>
                      </a>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {SOLUTIONS_LIST.map((s) => {
                        const tone = ACCENT_HEX[s.accent];
                        return (
                          <a
                            key={s.slug}
                            href={`/${locale}/solutions/${s.slug}/`}
                            onClick={() => closeMenu(false)}
                            className="group rounded-[14px] border border-[#15171C]/[0.07] p-4 transition-all hover:border-[#3B5BFD]/35 hover:bg-[#F7F8FA]/70"
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px]"
                                style={{ backgroundColor: tone.soft, color: tone.main }}
                              >
                                <SolarIcon name={s.icon} size={17} />
                              </span>
                              <span className="text-[13.5px] font-semibold text-[#15171C] group-hover:text-[#3B5BFD]">
                                {s.cardTitle[locale]}
                              </span>
                            </div>
                            <p className="mt-2 line-clamp-2 text-[12px] leading-[1.55] text-[#5C6373]">
                              {s.cardSummary[locale]}
                            </p>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}

                {openMenu === 'compare' && (
                  <div className="grid grid-cols-2 gap-3">
                    {COMPARISONS_LIST.map((c) => {
                      const tone = ACCENT_HEX[c.accent];
                      return (
                        <a
                          key={c.slug}
                          href={`/${locale}/compare/${c.slug}/`}
                          onClick={() => closeMenu(false)}
                          className="group rounded-[14px] border border-[#15171C]/[0.07] p-4 transition-all hover:border-[#3B5BFD]/35 hover:bg-[#F7F8FA]/70"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#15171C] group-hover:text-[#3B5BFD]">
                              <span
                                className="flex h-7 w-7 items-center justify-center rounded-[8px]"
                                style={{ backgroundColor: tone.soft, color: tone.main }}
                              >
                                <SolarIcon name={c.icon} size={15} />
                              </span>
                              Web.Casa vs {c.competitorName}
                            </span>
                            <SolarIcon
                              name="arrowUpRight"
                              size={14}
                              className="text-[#8E95A5] group-hover:text-[#3B5BFD]"
                            />
                          </div>
                          <p className="mt-2 line-clamp-2 text-[12px] leading-[1.55] text-[#5C6373]">
                            {c.cardSummary[locale]}
                          </p>
                        </a>
                      );
                    })}
                  </div>
                )}

                {openMenu === 'docs' && (
                  <div
                    id="atelier-tabpanel-docs"
                    role="tabpanel"
                    aria-labelledby={`atelier-tab-docs-${activeDocGroup.id}`}
                    className="grid grid-cols-2 gap-3"
                  >
                    {activeDocGroup.items.map((d) => {
                      const tone = ACCENT_HEX[d.accent];
                      return (
                        <a
                          key={d.title.en}
                          href={d.href(locale)}
                          onClick={() => closeMenu(false)}
                          className="group rounded-[14px] border border-[#15171C]/[0.07] p-4 transition-all hover:border-[#3B5BFD]/35 hover:bg-[#F7F8FA]/70"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px]"
                              style={{ backgroundColor: tone.soft, color: tone.main }}
                            >
                              <SolarIcon name={d.icon} size={16} />
                            </span>
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="truncate text-[13.5px] font-semibold text-[#15171C] group-hover:text-[#3B5BFD]">
                                {d.title[locale]}
                              </span>
                              {d.badge && (
                                <span className="shrink-0 rounded-full bg-[#3B5BFD]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#3B5BFD]">
                                  {d.badge}
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="mt-2 line-clamp-2 text-[12px] leading-[1.55] text-[#5C6373]">
                            {d.desc[locale]}
                          </p>
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            id="atelier-mobile-nav"
            aria-label={isZh ? '移动端导航' : 'Mobile navigation'}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="border-b border-[#15171C]/10 bg-white px-4 py-5 lg:hidden"
          >
            <div className="flex flex-col gap-3 text-[15px] font-medium">
              {mobileNavItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={item.active ? 'text-[#3B5BFD]' : 'text-[#15171C]'}
                >
                  {item.label}
                </a>
              ))}
              <a
                href={SITE_META.repoUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center gap-1.5 text-[#15171C]"
              >
                <span>GitHub</span>
                <SolarIcon name="arrowUpRight" size={15} className="text-[#525866]" />
              </a>
              <div className="mt-2 flex items-center justify-between border-t border-[#15171C]/10 pt-3">
                <a href={switchLocalePath} className="inline-flex items-center gap-1.5 text-sm text-[#525866]">
                  <SolarIcon name="globe" size={16} className="text-[#3B5BFD]" />
                  <span>{isZh ? 'Switch to English' : '切换为简体中文'}</span>
                </a>
                <a
                  href={`/${locale}/install/`}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-[9px] bg-[#15171C] px-4 py-2 text-xs font-medium text-white"
                >
                  {isZh ? '安装 v2.0' : 'Install v2.0'}
                </a>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

export function AtelierFooter({
  locale,
  showInstallDock = true,
}: {
  locale: Locale;
  showInstallDock?: boolean;
}) {
  const isZh = locale === 'zh';
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyInstall = async () => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(ONE_LINE_INSTALL_CMD);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <footer className="overflow-hidden border-t border-[#15171C]/[0.08] bg-white">
      {/* Pre-Footer Terminal Install Dock (from Variant 02) */}
      {showInstallDock && (
        <div className="border-b border-[#15171C]/[0.07] bg-[#F7F8FA]">
          <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 py-7 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#15171C] sm:text-[17px]">
                {isZh
                  ? '一行命令，在你的 Linux 服务器上启动 Web.Casa 2.0'
                  : 'Deploy Web.Casa 2.0 on your Linux server with one command'}
              </h2>
              <p className="mt-1 text-[13px] text-[#525866]">
                {isZh
                  ? '单二进制零外部依赖 · 自动配置 OpenSSL 4.1.1 后量子 TLS'
                  : 'Single binary, zero external runtime · Built-in OpenSSL 4.1.1 PQC TLS'}
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="flex min-w-0 items-center gap-2.5 rounded-[10px] bg-[#15171C] py-2 pr-2 pl-3.5 text-[#F3F5F9] shadow-xs">
                <code className="max-w-[260px] truncate font-mono text-[11.5px] sm:max-w-[340px] xl:max-w-[420px]">
                  <span className="mr-1.5 select-none text-[#5B78FF]">$</span>
                  {ONE_LINE_INSTALL_CMD}
                </code>
                <button
                  type="button"
                  onClick={handleCopyInstall}
                  className="shrink-0 rounded-[6px] bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/20"
                >
                  {copied ? (isZh ? '已复制' : 'Copied') : isZh ? '复制' : 'Copy'}
                </button>
              </div>
              <a
                href={`/${locale}/docs/getting-started/quick-start/`}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-[#3B5BFD] px-4 py-2.5 text-[13px] font-medium text-white transition-opacity hover:opacity-92"
              >
                <span>{isZh ? '阅读快速开始' : 'Quick Start'}</span>
                <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Editorial Top Body (from Variant 04, refined typography & clean 3-column sitemap) */}
      <div className="mx-auto max-w-[1240px] px-4 pt-14 pb-10 sm:px-8 sm:pt-16">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Brand & Editorial Statement */}
          <div className="lg:col-span-5">
            <a href={`/${locale}/`} className="inline-flex items-center gap-2.5">
              <img src="/webcasa-icon.svg" alt="Web.Casa" className="h-7 w-7 rounded-[7px]" />
              <span className="font-editorial text-[21px] text-[#15171C]">Web.Casa</span>
            </a>

            {isZh ? (
              <p className="mt-4 font-editorial text-[25px] leading-[1.35] tracking-[-0.015em] text-[#15171C] sm:text-[29px]">
                把一台 Linux 服务器，
                <br />
                变成可托付给 AI 的私有云。
              </p>
            ) : (
              <p className="mt-4 font-editorial text-[27px] leading-[1.2] tracking-[-0.02em] text-[#15171C] sm:text-[31px]">
                Turn any Linux server
                <br />
                into an AI-ready private cloud.
              </p>
            )}

            <p className="mt-3 max-w-[36ch] text-[13px] leading-[1.65] text-[#525866]">
              {isZh
                ? '单二进制自托管 Rust PaaS：内嵌 Turso、Pingora 后量子反代、无 Agent SSH 与人机共审 MCP。'
                : 'Single-binary self-hosted Rust PaaS uniting embedded Turso, Pingora PQC proxy, agentless SSH, and human-gated MCP.'}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <a
                href={SITE_META.repoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#15171C] px-3.5 py-1.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90"
              >
                <span>GitHub</span>
                <SolarIcon name="arrowUpRight" size={13} />
              </a>
              <a
                href={SITE_META.releaseUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#15171C]/12 bg-[#F7F8FA] px-3.5 py-1.5 font-mono text-[11.5px] text-[#525866] transition-colors hover:border-[#15171C]/25 hover:text-[#15171C]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                <span>{SITE_META.releaseTag}</span>
              </a>
            </div>
          </div>

          {/* Balanced 3-Column Sitemap */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            {/* Column 1: Core Capabilities (curated 5 + all) */}
            <div>
              <h3 className="text-[12px] font-semibold tracking-[0.04em] text-[#15171C]">
                {isZh ? '产品能力' : 'Product'}
              </h3>
              <ul className="mt-4 space-y-2.5 text-[13px] text-[#525866]">
                {FEATURES_LIST.slice(0, 5).map((f) => (
                  <li key={f.slug}>
                    <a
                      href={`/${locale}/features/${f.slug}/`}
                      className="transition-colors hover:text-[#15171C]"
                    >
                      {f.bentoTitle[locale]}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href={`/${locale}/dbaas/`}
                    className="font-medium text-[#0B6E44] transition-colors hover:text-[#15171C]"
                  >
                    {isZh ? '自托管 DBaaS（7 引擎）' : 'Self-Hosted DBaaS (7 Engines)'}
                  </a>
                </li>
                <li>
                  <a
                    href={`/${locale}/dbaas/wodenbase/`}
                    className="transition-colors hover:text-[#15171C]"
                  >
                    {isZh ? 'WodenBase 托管专题' : 'Managed WodenBase'}
                  </a>
                </li>
                <li>
                  <a
                    href={`/${locale}/features/`}
                    className="font-medium text-[#3B5BFD] transition-colors hover:text-[#15171C]"
                  >
                    {isZh ? '全部 9 项能力 →' : 'All 9 capabilities →'}
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 2: Solutions & Docs */}
            <div>
              <h3 className="text-[12px] font-semibold tracking-[0.04em] text-[#15171C]">
                {isZh ? '方案与文档' : 'Solutions & Docs'}
              </h3>
              <ul className="mt-4 space-y-2.5 text-[13px] text-[#525866]">
                <li>
                  <a
                    href={`/${locale}/ship-ai-apps/`}
                    className="font-medium text-[#2A43CF] transition-colors hover:text-[#15171C]"
                  >
                    {isZh ? '从 localhost:3000 上线变现' : 'Ship AI Apps to Revenue'}
                  </a>
                </li>
                {SOLUTIONS_LIST.map((s) => (
                  <li key={s.slug}>
                    <a
                      href={`/${locale}/solutions/${s.slug}/`}
                      className="transition-colors hover:text-[#15171C]"
                    >
                      {s.cardTitle[locale]}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href={`/${locale}/docs/`}
                    className="font-medium text-[#15171C] transition-colors hover:text-[#3B5BFD]"
                  >
                    {isZh ? 'v2.0 官方文档中心' : 'v2.0 Documentation'}
                  </a>
                </li>
                <li>
                  <a
                    href={`/${locale}/install/`}
                    className="transition-colors hover:text-[#15171C]"
                  >
                    {isZh ? 'Linux 安装与加固' : 'Install & Hardening'}
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 3: Comparisons & Ecosystem */}
            <div className="col-span-2 sm:col-span-1">
              <h3 className="text-[12px] font-semibold tracking-[0.04em] text-[#15171C]">
                {isZh ? '选型对比与归档' : 'Compare & Archive'}
              </h3>
              <ul className="mt-4 space-y-2.5 text-[13px] text-[#525866]">
                {COMPARISONS_LIST.map((c) => (
                  <li key={c.slug}>
                    <a
                      href={`/${locale}/compare/${c.slug}/`}
                      className="transition-colors hover:text-[#15171C]"
                    >
                      vs {c.competitorName}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href={SITE_META.v1Url}
                    target="_blank"
                    rel="noreferrer"
                    className="transition-colors hover:text-[#15171C]"
                  >
                    Web.Casa v1 (Caddy)
                  </a>
                </li>
                <li>
                  <a href="/llms.txt" className="transition-colors hover:text-[#15171C]">
                    llms.txt
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Oversized Architectural Brand Wordmark (from Variant 04) */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative mx-auto max-w-[1360px] overflow-hidden px-4 text-center select-none"
      >
        <span className="block translate-y-[16%] bg-gradient-to-b from-[#15171C]/[0.10] to-[#15171C]/[0.02] bg-clip-text font-editorial text-[clamp(4.75rem,15.5vw,14rem)] leading-[0.84] tracking-[-0.04em] text-transparent">
          Web.Casa
        </span>
      </div>

      {/* Clean Single-Row Bottom Legal Strip */}
      <div className="relative z-10 border-t border-[#15171C]/[0.07] bg-white">
        <div className="mx-auto flex max-w-[1240px] flex-col items-start justify-between gap-3 px-4 py-5 text-[12px] text-[#666D7C] sm:flex-row sm:items-center sm:px-8">
          <span>
            {isZh
              ? 'MIT OR Apache-2.0 双许可开源 · Web.Casa Contributors'
              : 'Dual-licensed under MIT OR Apache-2.0 · Web.Casa Contributors'}
          </span>
          <div className="flex flex-wrap items-center gap-5">
            <a
              href={SITE_META.releaseUrl}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[#525866] transition-colors hover:text-[#15171C]"
            >
              {SITE_META.releaseTag}
            </a>
            <a
              href={SITE_META.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-[#15171C]"
            >
              GitHub
            </a>
            <a
              href={SITE_META.issuesUrl}
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-[#15171C]"
            >
              {isZh ? '问题反馈' : 'Issues'}
            </a>
            <a href="/llms.txt" className="transition-colors hover:text-[#15171C]">
              llms.txt
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function AtelierShell({
  locale,
  currentPath,
  children,
  showInstallDock = true,
}: {
  locale: Locale;
  currentPath: string;
  children: ReactNode;
  showInstallDock?: boolean;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-[100dvh] bg-[#F7F8FA] font-geist text-[#15171C]">
        <AtelierHeader locale={locale} currentPath={currentPath} />
        <main>{children}</main>
        <AtelierFooter locale={locale} showInstallDock={showInstallDock} />
      </div>
    </MotionConfig>
  );
}
