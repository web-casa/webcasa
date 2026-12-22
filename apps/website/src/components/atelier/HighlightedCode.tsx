// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { SHIKI_DARK_MAP, SHIKI_LIGHT_MAP } from '@/data/shiki-cache';

export function HighlightedCode({
  code,
  variant = 'dark',
  className = '',
}: {
  code: string;
  variant?: 'dark' | 'light';
  className?: string;
}) {
  const html = variant === 'dark' ? SHIKI_DARK_MAP[code] : SHIKI_LIGHT_MAP[code];

  if (html) {
    return (
      <div
        className={`wc-shiki overflow-x-auto font-mono text-[13px] leading-[1.72] ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <pre
      className={`overflow-x-auto font-mono text-[13px] leading-[1.72] ${
        variant === 'dark' ? 'text-zinc-100' : 'text-[#15171C]'
      } ${className}`}
    >
      <code>{code}</code>
    </pre>
  );
}
