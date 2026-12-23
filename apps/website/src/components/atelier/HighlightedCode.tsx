// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { SHIKI_DARK_MAP, SHIKI_LIGHT_MAP } from '@/data/shiki-cache';

function lookupCachedHtml(map: Record<string, string>, code: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(map, code) ? map[code] : undefined;
}

export function HighlightedCode({
  code,
  variant = 'dark',
  className = '',
  ariaLabel = 'Code example',
}: {
  code: string;
  variant?: 'dark' | 'light';
  className?: string;
  ariaLabel?: string;
}) {
  const html = lookupCachedHtml(variant === 'dark' ? SHIKI_DARK_MAP : SHIKI_LIGHT_MAP, code);

  if (html) {
    return (
      <div
        role="region"
        aria-label={ariaLabel}
        tabIndex={0}
        className={`wc-shiki overflow-x-auto font-mono text-[13px] leading-[1.72] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8EA2FF] ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <pre
      role="region"
      aria-label={ariaLabel}
      tabIndex={0}
      className={`overflow-x-auto font-mono text-[13px] leading-[1.72] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8EA2FF] ${
        variant === 'dark' ? 'text-zinc-100' : 'text-[#15171C]'
      } ${className}`}
    >
      <code>{code}</code>
    </pre>
  );
}
