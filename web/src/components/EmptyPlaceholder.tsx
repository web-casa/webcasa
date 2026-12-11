// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { LucideIcon } from 'lucide-react'

interface EmptyPlaceholderProps {
  icon?: LucideIcon
  title: string
  description: string
  children?: React.ReactNode
}

export function EmptyPlaceholder({
  icon: Icon,
  title,
  description,
  children,
}: EmptyPlaceholderProps) {
  return (
    <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/65 p-8 text-center animate-in fade-in-50">
      {Icon && (
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-ring/15 bg-[var(--brand-tint)] text-[var(--status-info-fg)]">
          <Icon className="h-8 w-8" />
        </div>
      )}
      <h2 className="mt-6 text-xl font-semibold">{title}</h2>
      <p className="mt-2 text-center text-sm font-normal leading-6 text-muted-foreground">
        {description}
      </p>
      {children && <div className="mt-6">{children}</div>}
    </div>
  )
}
