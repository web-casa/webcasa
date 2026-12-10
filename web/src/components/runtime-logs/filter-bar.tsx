// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { DateRangePicker } from '@/components/ui/date-range-picker'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n } from '@/i18n'

const TAIL_LINE_OPTIONS = [100, 500, 1000, 5000] as const

interface FilterBarProps {
  onStartDateChange: (date: Date | undefined) => void
  onEndDateChange: (date: Date | undefined) => void
  onTailLinesChange: (lines: number) => void
  startDate?: Date
  endDate?: Date
  tailLines?: number
}

export function FilterBar({
  onStartDateChange,
  onEndDateChange,
  onTailLinesChange,
  startDate,
  endDate,
  tailLines,
}: FilterBarProps) {
  const { t } = useI18n()

  return (
    <div className="flex flex-col sm:flex-row gap-4">
      <div className="grid gap-2">
        <Label className="text-foreground">
          {t('runtimeLogFilter.dateRange')}
        </Label>
        <DateRangePicker
          date={{ from: startDate, to: endDate }}
          onDateChange={(date) => {
            onStartDateChange(date?.from)
            onEndDateChange(date?.to)
          }}
        />
      </div>

      <div className="grid gap-2">
        <Label className="text-foreground">
          {t('runtimeLogFilter.tailLines')}
        </Label>
        <Select
          value={tailLines?.toString()}
          onValueChange={(value) => onTailLinesChange(Number(value))}
        >
          <SelectTrigger className="w-[180px] bg-background">
            <SelectValue placeholder={t('runtimeLogFilter.numberOfLines')} />
          </SelectTrigger>
          <SelectContent>
            {TAIL_LINE_OPTIONS.map((count) => (
              <SelectItem key={count} value={String(count)}>
                {t('runtimeLogFilter.lastLines', { count })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
