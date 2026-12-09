// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useMemo, useRef } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Callout, Field, SaveRow } from '@temps-sdk/ds'
import type { HealthcheckOverrides } from '@/api/client/types.gen'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/i18n'
import {
  createHealthcheckFormSchema,
  formValuesOf,
  HEALTHCHECK_FIELDS,
  healthcheckFieldLabel,
  overridesOf,
  type HealthcheckField,
  type HealthcheckFormValues,
  type InheritedHealthcheck,
} from '@/lib/service-healthcheck'

export interface HealthcheckOverridesFormProps {
  /** The saved overrides (null = inherit). */
  overrides: HealthcheckOverrides
  /**
   * What an empty field falls back to, one entry per engine the values apply
   * to. The first entry's values are shown as placeholders.
   */
  inherited: InheritedHealthcheck[]
  /** Shown as each placeholder's source, e.g. "the instance default". */
  inheritedFrom: string
  saving: boolean
  disabled?: boolean
  submitLabel?: string
  onSave: (overrides: HealthcheckOverrides) => void
  /** Told whether the form has unsaved edits. */
  onDirtyChange?: (dirty: boolean) => void
  /** Why the last save failed, shown beside Save until the next edit. */
  saveError?: string | null
  /** Told when a field changes, to clear `saveError`. */
  onEdit?: () => void
}

/** Five optional healthcheck values; an empty field inherits. */
export function HealthcheckOverridesForm({
  overrides,
  inherited,
  inheritedFrom,
  saving,
  disabled = false,
  submitLabel,
  onSave,
  onDirtyChange,
  saveError,
  onEdit,
}: HealthcheckOverridesFormProps) {
  const { t, locale } = useI18n()
  const resolver = useMemo(
    () => zodResolver(createHealthcheckFormSchema(inherited, t)),
    [inherited, t]
  )
  const saved = useMemo(() => formValuesOf(overrides), [overrides])
  const {
    register,
    handleSubmit,
    reset,
    trigger,
    formState: { errors, isDirty },
  } = useForm<HealthcheckFormValues>({
    resolver,
    defaultValues: saved,
  })

  const errorsRef = useRef(errors)
  useEffect(() => {
    errorsRef.current = errors
  })
  useEffect(() => {
    const clientFields: HealthcheckField[] = []
    for (const spec of HEALTHCHECK_FIELDS) {
      const err = errorsRef.current[spec.field]
      if (err && err.type !== 'server' && err.type !== 'manual') {
        clientFields.push(spec.field)
      }
    }
    if (clientFields.length > 0) {
      void trigger(clientFields)
    }
  }, [locale, trigger])

  // What this form last sent, so its own save coming back is told apart
  // from a refetch of someone else's.
  const submitted = useRef<HealthcheckFormValues | null>(null)
  useEffect(() => {
    // A refetch (another operator's save, a status change) keeps the fields
    // being edited and updates the rest; this form's own save makes it clean.
    const ownSave =
      submitted.current !== null && sameValues(submitted.current, saved)
    if (ownSave) submitted.current = null
    reset(saved, { keepDirtyValues: !ownSave })
  }, [saved, reset])

  const save = (overrides: HealthcheckOverrides) => {
    submitted.current = formValuesOf(overrides)
    onSave(overrides)
  }

  useEffect(() => {
    onDirtyChange?.(isDirty)
  }, [isDirty, onDirtyChange])

  const placeholderOf = inherited[0]?.timings
  const hasOverride = Object.values(saved).some((v) => v !== '')

  return (
    <form
      className="space-y-4"
      aria-label={t('settingsHealthchecks.form.ariaLabel')}
      // A typed change, not a reset after a refetch or save.
      onChange={onEdit}
      onSubmit={(event) =>
        void handleSubmit((values) => save(overridesOf(values)))(event)
      }
    >
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {HEALTHCHECK_FIELDS.map((spec) => {
          const baseLabel = healthcheckFieldLabel(spec.field, t)
          const fieldLabel =
            spec.unit === 's'
              ? t('settingsHealthchecks.fieldWithSeconds', { label: baseLabel })
              : baseLabel
          return (
            <Field
              key={spec.field}
              label={fieldLabel}
              error={errors[spec.field]?.message}
            >
              {(props) => (
                <Input
                  {...props}
                  inputMode="numeric"
                  autoComplete="off"
                  disabled={disabled || saving}
                  placeholder={
                    placeholderOf
                      ? String(placeholderOf[spec.field])
                      : undefined
                  }
                  title={t('settingsHealthchecks.form.inputTitle', {
                    inheritedFrom,
                    min: spec.min,
                    max: spec.max,
                    unit: spec.unit,
                  })}
                  {...register(spec.field)}
                />
              )}
            </Field>
          )
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        {t('settingsHealthchecks.form.emptyHint', { inheritedFrom })}
      </p>
      {isDirty ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={saving}
          onClick={() => reset(saved)}
        >
          {t('settingsHealthchecks.form.discard')}
        </Button>
      ) : hasOverride ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || saving}
          onClick={() => save(overridesOf(formValuesOf(undefined)))}
        >
          {t('settingsHealthchecks.form.clearOverrides')}
        </Button>
      ) : null}
      {saveError ? (
        <Callout
          tone="error"
          title={t('settingsHealthchecks.form.saveErrorTitle')}
        >
          {saveError}
        </Callout>
      ) : null}
      <SaveRow
        dirty={isDirty}
        saving={saving}
        disabled={disabled}
        label={submitLabel ?? t('common.save')}
        hint={isDirty ? t('settingsHealthchecks.applyOnRecreate') : undefined}
      />
    </form>
  )
}

function sameValues(a: HealthcheckFormValues, b: HealthcheckFormValues) {
  return HEALTHCHECK_FIELDS.every((spec) => a[spec.field] === b[spec.field])
}
