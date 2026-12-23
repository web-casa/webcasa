// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react';
import { SITE_META, type Locale } from '@/data/site-content';
import { AtelierShell } from './AtelierChrome';
import { HighlightedCode } from './HighlightedCode';
import { ProductWindowFrame } from './ProductShowcase';
import { SolarIcon } from './SolarIcons';

export function InstallGuideView({
  locale,
  currentPath,
}: {
  locale: Locale;
  currentPath: string;
}) {
  const isZh = locale === 'zh';
  const [tab, setTab] = useState<'full' | 'control' | 'docker'>('full');
  const [copied, setCopied] = useState(false);

  const cmd =
    tab === 'full'
      ? SITE_META.installFullCmd
      : tab === 'control'
        ? SITE_META.installControlCmd
        : SITE_META.dockerControlCmd;

  const copyCmd = async () => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const envVars = isZh
    ? [
        ['WEBCASA_VERSION', '指定安装的发行标签（默认 latest，或锁定如 v2.0.0）'],
        ['WEBCASA_PROFILE', 'full（默认，需本机运行 Docker）或 control-plane（纯控制面，无需本机 Docker）'],
        ['WEBCASA_DATA_DIR', '持久化数据目录，默认为 /var/lib/webcasa（升级自动保留）'],
        ['WEBCASA_CONSOLE_ADDRESS', '管理控制台监听地址，默认安全锁定为 127.0.0.1:3000'],
        ['WEBCASA_SHA256', '可选手动指定 64 位 SHA-256 哈希，跳过下载在线 .sha256 文件'],
      ]
    : [
        ['WEBCASA_VERSION', 'Release tag to install or upgrade to (defaults to latest, or pin e.g. v2.0.0)'],
        ['WEBCASA_PROFILE', 'full (default, requires local Docker) or control-plane (zero local Docker)'],
        ['WEBCASA_DATA_DIR', 'Persistent data directory, defaults to /var/lib/webcasa'],
        ['WEBCASA_CONSOLE_ADDRESS', 'Admin listener address, safely bound to 127.0.0.1:3000 by default'],
        ['WEBCASA_SHA256', 'Optional explicit 64-char SHA-256 digest instead of fetching .sha256'],
      ];

  return (
    <AtelierShell locale={locale} currentPath={currentPath}>
      <section className="pt-14 pb-20 md:pt-20 md:pb-28">
        <div className="mx-auto max-w-[1040px] px-4 sm:px-8">
          <nav className="flex items-center gap-2 text-[13px] text-[#666D7C]">
            <a href={`/${locale}/`} className="hover:text-[#15171C]">
              {isZh ? '首页' : 'Home'}
            </a>
            <span>/</span>
            <span className="font-medium text-[#15171C]">
              {isZh ? '安装与加固指南' : 'Install & Hardening'}
            </span>
          </nav>

          <h1 className="edition-display mt-5 font-editorial text-[32px] font-normal leading-[1.12] tracking-[-0.03em] text-[#15171C] sm:text-[46px]">
            {isZh
              ? '90 秒完成 SHA-256 强校验部署'
              : 'Deploy in 90 seconds with SHA-256 verification'}
          </h1>

          <p className="mt-4 max-w-[62ch] text-[17px] leading-[1.65] text-[#525866]">
            {isZh
              ? '支持 Ubuntu 24.04+ 与 Debian 13+（x86_64 与 aarch64，GLIBC <= 2.39）。安装器在解压与以 root 执行前强制校验哈希，自动初始化嵌入式 Turso 并等待 /readyz 就绪。'
              : 'Built for Ubuntu 24.04+ and Debian 13+ on x86_64 and aarch64 (GLIBC <= 2.39). The installer verifies cryptographic checksums before extraction and waits for /readyz.'}
          </p>

          {/* Interactive Command Box */}
          <div className="mt-10 rounded-[24px] border border-[#15171C]/10 bg-[#15171C] p-6 text-white shadow-[0_24px_60px_rgba(21,23,28,0.16)] sm:p-9">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex max-w-full shrink-0 items-center gap-0.5 overflow-x-auto rounded-[10px] bg-white/[0.08] p-1">
                {(
                  [
                    ['full', isZh ? '完整模式' : 'Full Profile'],
                    ['control', isZh ? '纯控制面' : 'Control-Plane'],
                    ['docker', isZh ? 'Docker 镜像' : 'Docker GHCR'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTab(k)}
                    className={`shrink-0 whitespace-nowrap rounded-[8px] px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                      tab === k ? 'bg-white text-[#15171C]' : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={copyCmd}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] border border-white/15 bg-white/10 px-3.5 py-1.5 text-[12.5px] font-medium text-white transition-all hover:bg-white/20 active:scale-[0.97]"
              >
                <SolarIcon
                  name={copied ? 'check' : 'copy'}
                  size={15}
                  className={copied ? 'text-emerald-400' : 'text-[#8EA2FF]'}
                />
                <span>{copied ? (isZh ? '已复制' : 'Copied') : isZh ? '复制命令' : 'Copy command'}</span>
              </button>
            </div>

            <div className="mt-5 rounded-[14px] border border-white/10 bg-[#0D0F13] p-5">
              <HighlightedCode code={cmd} />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-zinc-400">
              <span>
                {isZh
                  ? '升级既有实例时直接重复运行同一命令，profile 与监听配置会自动保留。'
                  : 'Re-run the same command to upgrade in place; your profile and data directory are preserved.'}
              </span>
              <a
                href={SITE_META.releaseUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-white underline decoration-white/30 underline-offset-4 hover:decoration-white"
              >
                <span>GitHub Release {SITE_META.releaseTag}</span>
                <SolarIcon name="arrowUpRight" size={14} />
              </a>
            </div>
          </div>

          {/* Step 2: Safe Loopback Access */}
          <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-[20px] border border-[#15171C]/[0.08] bg-white p-7">
              <div className="flex items-center gap-2.5">
                <SolarIcon name="shield" size={22} className="text-[#0E8754]" />
                <h2 className="font-editorial text-[23px] text-[#15171C]">
                  {isZh ? '1. 通过 SSH 隧道安全打开控制台' : '1. Open console via SSH loopback tunnel'}
                </h2>
              </div>
              <p className="mt-2.5 text-[14px] leading-[1.65] text-[#525866]">
                {isZh
                  ? '默认管理面仅监听 127.0.0.1:3000，无需在云安全组开放 3000 端口，直接在本地终端建立转发：'
                  : 'Because the admin console binds to 127.0.0.1:3000 out of the box, forward it locally without opening firewall ports:'}
              </p>
              <div className="mt-4 rounded-[12px] border border-[#15171C]/[0.07] bg-[#F4F5F8] p-3.5">
                <HighlightedCode
                  variant="light"
                  className="text-[12px]"
                  code={`ssh -L 3000:127.0.0.1:3000 ubuntu@<your-server-ip>\n# Open http://127.0.0.1:3000`}
                />
              </div>
            </div>

            <div className="rounded-[20px] border border-[#15171C]/[0.08] bg-white p-7">
              <div className="flex items-center gap-2.5">
                <SolarIcon name="pulse" size={22} className="text-[#3B5BFD]" />
                <h2 className="font-editorial text-[23px] text-[#15171C]">
                  {isZh ? '2. 核验服务与健康探针' : '2. Verify systemd status & health probes'}
                </h2>
              </div>
              <p className="mt-2.5 text-[14px] leading-[1.65] text-[#525866]">
                {isZh
                  ? '安装完成后可随时通过 systemd 与内置健康检查端口验证控制面状态：'
                  : 'Confirm the active binary version and readiness listener right after boot:'}
              </p>
              <div className="mt-4 rounded-[12px] border border-[#15171C]/[0.07] bg-[#F4F5F8] p-3.5">
                <HighlightedCode
                  variant="light"
                  className="text-[12px]"
                  code={`systemctl is-active webcasa.service\ncurl -fsS http://127.0.0.1:3001/readyz`}
                />
              </div>
            </div>
          </div>

          {/* Real Console Preview After Tunneling */}
          <div className="mt-14">
            <h2 className="mb-5 font-editorial text-[24px] text-[#15171C] sm:text-[28px]">
              {isZh
                ? '访问 http://127.0.0.1:3000 后即刻呈现的真实工作台'
                : 'What greets you immediately at http://127.0.0.1:3000'}
            </h2>
            <ProductWindowFrame
              screenId="projects"
              locale={locale}
              allowThemeToggle
            />
          </div>

          {/* Installer Environment Reference */}
          <div className="mt-14 rounded-[22px] border border-[#15171C]/[0.08] bg-white p-7 sm:p-9">
            <h2 className="font-editorial text-[26px] text-[#15171C]">
              {isZh ? '安装脚本可选参数参考' : 'Installer environment options'}
            </h2>
            <div className="mt-5 divide-y divide-[#15171C]/[0.08]">
              {envVars.map(([k, desc]) => (
                <div key={k} className="flex flex-col gap-1.5 py-3.5 sm:flex-row sm:items-center sm:gap-6">
                  <code className="w-60 shrink-0 font-mono text-[13px] font-semibold text-[#3B5BFD]">
                    {k}
                  </code>
                  <span className="text-[14px] text-[#525866]">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </AtelierShell>
  );
}
