// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { cn } from '@/lib/utils'

interface WebCasaMarkProps {
  className?: string
  /** Render the framed tile badge (default) or a bare glyph. */
  framed?: boolean
}

/**
 * Web.Casa Olive Studio brand mark: architectural roofline housing a live
 * sage-olive core, representing a calm self-hosted home for workloads.
 */
export function WebCasaMark({
  className,
  framed = true,
}: WebCasaMarkProps) {
  if (!framed) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={cn('size-5 shrink-0', className)}
      >
        <path
          d="M3.5 10.5L12 4L20.5 10.5V19C20.5 19.83 19.83 20.5 19 20.5H5C4.17 20.5 3.5 19.83 3.5 19V10.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect
          x="9"
          y="12"
          width="6"
          height="5.5"
          rx="1.25"
          className="fill-[var(--brand-accent-bright)]"
        />
      </svg>
    )
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-[var(--sidebar)] text-[var(--sidebar-foreground)] shadow-xs',
        className
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" className="size-[62%]">
        <path
          d="M3.5 10.5L12 4L20.5 10.5V19C20.5 19.83 19.83 20.5 19 20.5H5C4.17 20.5 3.5 19.83 3.5 19V10.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect
          x="9"
          y="12"
          width="6"
          height="5.5"
          rx="1.25"
          className="fill-[var(--brand-accent-bright)]"
        />
      </svg>
    </span>
  )
}
