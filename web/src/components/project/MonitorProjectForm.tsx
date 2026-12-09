// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  createProjectMutation,
  getProjectsQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useI18n } from '@/i18n'

export function MonitorProjectForm({ onCreated }: { onCreated?: () => void }) {
  const { t } = useI18n()
  const [name, setName] = useState('')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const create = useMutation({
    ...createProjectMutation(),
    onSuccess: async (project) => {
      await queryClient.invalidateQueries({ queryKey: getProjectsQueryKey() })
      if (onCreated) onCreated()
      else navigate(`/projects/${project.slug}/integrations`)
    },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim() || create.isPending) return
    create.mutate({ body: { name: name.trim(), source_type: 'external' } })
  }
  return (
    <form
      onSubmit={submit}
      className="space-y-6 rounded-lg border bg-card p-5"
      aria-label={t('projectMonitorForm.formAria')}
    >
      <div>
        <h2 className="text-lg font-semibold">
          {t('projectMonitorForm.title')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('projectMonitorForm.description')}
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="monitor-project-name">
          {t('projectMonitorForm.nameLabel')}
        </Label>
        <Input
          id="monitor-project-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t('projectMonitorForm.namePlaceholder')}
          required
          maxLength={100}
          autoComplete="off"
          disabled={create.isPending}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {t('projectMonitorForm.nextStepHint')}
      </p>
      {create.isError && (
        <Alert variant="destructive">
          <AlertDescription>
            {create.error instanceof Error
              ? create.error.message
              : t('projectMonitorForm.createErrorFallback')}
          </AlertDescription>
        </Alert>
      )}
      <Button type="submit" disabled={!name.trim() || create.isPending}>
        {create.isPending
          ? t('projectMonitorForm.creating')
          : t('projectMonitorForm.submit')}
      </Button>
    </form>
  )
}
