// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { ProjectResponse } from '@/api/client'
import { useI18n } from '@/i18n'
import {
  createContainerRuntimeSchema,
  parseRuntimeArguments,
} from '@/lib/container-runtime-overrides'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button, Field, FormErrors, SettingsGroup } from '@temps-sdk/ds'
import { Textarea } from '@temps-sdk/ui'
import { useEffect, useMemo, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

interface DockerfileRuntimeSettingsProps {
  project: ProjectResponse
  saving: boolean
  onSave: (overrides: {
    preset_config: Record<string, unknown>
  }) => Promise<void>
}

export function DockerfileRuntimeSettings(
  props: DockerfileRuntimeSettingsProps
) {
  return <DockerfileRuntimeForm key={props.project.id} {...props} />
}

const RUNTIME_FIELDS = ['command', 'entrypoint'] as const

function DockerfileRuntimeForm({
  project,
  saving,
  onSave,
}: DockerfileRuntimeSettingsProps) {
  const { t, locale } = useI18n()
  const config = (project.preset_config ?? {}) as Record<string, unknown>
  const resolver = useMemo(
    () => zodResolver(createContainerRuntimeSchema(t)),
    [t]
  )
  const formValues = useMemo(
    () => ({
      command: config.command == null ? '' : JSON.stringify(config.command),
      entrypoint:
        config.entrypoint == null ? '' : JSON.stringify(config.entrypoint),
    }),
    [config.command, config.entrypoint]
  )
  const form = useForm({
    resolver,
    resetOptions: { keepDirtyValues: true },
    values: formValues,
  })
  const formErrors = form.formState.errors
  const formErrorsRef = useRef(formErrors)
  useEffect(() => {
    formErrorsRef.current = formErrors
  })
  useEffect(() => {
    const clientFields: Array<(typeof RUNTIME_FIELDS)[number]> = []
    for (const key of RUNTIME_FIELDS) {
      const err = formErrorsRef.current[key]
      if (err && err.type !== 'server' && err.type !== 'manual') {
        clientFields.push(key)
      }
    }
    if (clientFields.length > 0) {
      void form.trigger(clientFields)
    }
  }, [locale, form])

  const busy = saving || form.formState.isSubmitting
  const errors = {
    [t('projectBuild.startup.errorLabelCommand')]: formErrors.command?.message,
    [t('projectBuild.startup.errorLabelEntrypoint')]:
      formErrors.entrypoint?.message,
    [t('projectBuild.startup.errorLabelSave')]: formErrors.root?.message,
  }
  return (
    <SettingsGroup
      id="setting-container-startup"
      title={t('projectBuild.startup.title')}
      description={t('projectBuild.startup.description')}
    >
      <form
        className="space-y-5"
        onSubmit={form.handleSubmit(async (values) => {
          if (saving) return
          try {
            await onSave({
              preset_config: {
                ...config,
                command: parseRuntimeArguments(values.command, t),
                entrypoint: parseRuntimeArguments(values.entrypoint, t),
              },
            })
            form.reset(values)
            toast.success(t('projectBuild.startup.toastSaved'))
          } catch {
            form.setError('root', {
              type: 'server',
              message: t('projectBuild.startup.saveError'),
            })
          }
        })}
      >
        <Field
          label={t('projectBuild.startup.commandLabel')}
          optional
          description={t('projectBuild.startup.commandDescription')}
          error={formErrors.command?.message}
        >
          {(props) => (
            <Textarea
              {...props}
              {...form.register('command')}
              readOnly={busy}
              className="font-mono"
              placeholder='["python", "-m", "worker"]'
            />
          )}
        </Field>
        <Field
          label={t('projectBuild.startup.entrypointLabel')}
          optional
          description={t('projectBuild.startup.entrypointDescription')}
          error={formErrors.entrypoint?.message}
        >
          {(props) => (
            <Textarea
              {...props}
              {...form.register('entrypoint')}
              readOnly={busy}
              className="font-mono"
              placeholder='["/app/entrypoint.sh"]'
            />
          )}
        </Field>
        <FormErrors errors={errors} />
        <div className="flex justify-end border-t pt-3">
          <Button
            type="submit"
            busy={busy}
            busyLabel={t('projectBuild.startup.saving')}
            aria-disabled={!form.formState.isDirty}
            className={
              !form.formState.isDirty
                ? 'pointer-events-none opacity-50'
                : undefined
            }
            onClick={(event) => {
              if (!form.formState.isDirty) event.preventDefault()
            }}
          >
            {t('projectBuild.startup.saveButton')}
          </Button>
        </div>
      </form>
    </SettingsGroup>
  )
}
