// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { DropEnvironmentVariable } from '@/lib/drop-environment-variables'
import { Eye, EyeOff, KeyRound, Plus, Trash2 } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useState } from 'react'

let nextVariableId = 0

function createVariableId(): string {
  nextVariableId += 1
  return `drop-env-${nextVariableId}`
}

export function DropEnvironmentVariables({
  variables,
  onChange,
  disabled = false,
}: {
  variables: DropEnvironmentVariable[]
  onChange: (variables: DropEnvironmentVariable[]) => void
  disabled?: boolean
}) {
  const { t } = useI18n()
  const [visibleValues, setVisibleValues] = useState<Set<string>>(new Set())

  const update = (id: string, field: 'key' | 'value', value: string) => {
    onChange(
      variables.map((variable) =>
        variable.id === id ? { ...variable, [field]: value } : variable
      )
    )
  }

  const setSecret = (id: string, isSecret: boolean) => {
    onChange(
      variables.map((variable) =>
        variable.id === id ? { ...variable, isSecret } : variable
      )
    )
  }

  const add = () => {
    onChange([
      ...variables,
      { id: createVariableId(), key: '', value: '', isSecret: false },
    ])
  }

  const remove = (id: string) => {
    onChange(variables.filter((variable) => variable.id !== id))
    setVisibleValues((current) => {
      const next = new Set(current)
      next.delete(id)
      return next
    })
  }

  const toggleVisible = (id: string) => {
    setVisibleValues((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <section className="space-y-3 rounded-xl border bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <KeyRound className="mt-0.5 size-4 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">{t('drop.envVarsLabel')}</p>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
              {t('drop.envVarsHint')}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={add}
          disabled={disabled}
        >
          <Plus className="mr-1.5 size-3.5" /> {t('drop.addVariable')}
        </Button>
      </div>

      {variables.length > 0 && (
        <div className="space-y-3 border-t pt-3">
          {variables.map((variable, index) => {
            const valueVisible = visibleValues.has(variable.id)
            return (
              <div
                key={variable.id}
                className="grid gap-2 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)_auto] sm:items-end"
              >
                <div className="space-y-1.5">
                  <Label htmlFor={`drop-env-key-${variable.id}`}>
                    {index === 0 ? (
                      t('drop.envKeyLabel')
                    ) : (
                      <span className="sr-only">{t('drop.envKeyLabel')}</span>
                    )}
                  </Label>
                  <Input
                    id={`drop-env-key-${variable.id}`}
                    value={variable.key}
                    placeholder="API_URL"
                    autoComplete="off"
                    spellCheck={false}
                    disabled={disabled}
                    onChange={(event) =>
                      update(variable.id, 'key', event.target.value)
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`drop-env-value-${variable.id}`}>
                    {index === 0 ? (
                      t('drop.envValueLabel')
                    ) : (
                      <span className="sr-only">{t('drop.envValueLabel')}</span>
                    )}
                  </Label>
                  <div className="relative">
                    <Input
                      id={`drop-env-value-${variable.id}`}
                      type={valueVisible ? 'text' : 'password'}
                      value={variable.value}
                      placeholder={t('drop.envValuePlaceholder')}
                      autoComplete="new-password"
                      disabled={disabled}
                      className="pr-10"
                      onChange={(event) =>
                        update(variable.id, 'value', event.target.value)
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 size-9"
                      onClick={() => toggleVisible(variable.id)}
                      disabled={disabled}
                      aria-label={
                        valueVisible
                          ? t('drop.hideValueAria')
                          : t('drop.showValueAria')
                      }
                    >
                      {valueVisible ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </Button>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => remove(variable.id)}
                  disabled={disabled}
                  aria-label={t('drop.removeVariableAria', {
                    name:
                      variable.key ||
                      t('drop.variableFallbackName', { index: index + 1 }),
                  })}
                >
                  <Trash2 className="size-4" />
                </Button>
                <div className="flex items-center gap-2 sm:col-span-3">
                  <Checkbox
                    id={`drop-env-secret-${variable.id}`}
                    checked={variable.isSecret}
                    disabled={disabled}
                    onCheckedChange={(checked) =>
                      setSecret(variable.id, checked === true)
                    }
                  />
                  <Label
                    htmlFor={`drop-env-secret-${variable.id}`}
                    className="text-xs font-normal text-muted-foreground"
                  >
                    {t('drop.secretLabel')}
                  </Label>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
