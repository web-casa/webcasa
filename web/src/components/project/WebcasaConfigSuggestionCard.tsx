// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { WebcasaConfig, WebcasaConfigSuggestion } from '@/api/client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  GitCommit,
  X,
} from 'lucide-react'

interface WebcasaConfigSuggestionCardProps {
  suggestion: WebcasaConfigSuggestion | null | undefined
  appliedCommitKey: string | null
  dismissed: boolean
  onApply: (config: WebcasaConfig, commitKey: string) => void
  onDismiss: () => void
}

export function suggestionCommitKey(
  suggestion: WebcasaConfigSuggestion
): string {
  return `${suggestion.source_path}:${suggestion.commit_sha ?? 'unpinned'}`
}

/**
 * Displays commit-bound advisory configuration read from a repository's
 * `webcasa.json`. Nothing is persisted or applied automatically — the user
 * must explicitly inspect and confirm before copying values into the form.
 */
export function WebcasaConfigSuggestionCard({
  suggestion,
  appliedCommitKey,
  dismissed,
  onApply,
  onDismiss,
}: WebcasaConfigSuggestionCardProps) {
  const { t } = useI18n()

  if (!suggestion || dismissed) return null

  const commitKey = suggestionCommitKey(suggestion)
  const isApplied = appliedCommitKey === commitKey
  const validationErrors = suggestion.validation_errors ?? []
  const configConflicts = suggestion.config_conflicts ?? []
  const config = suggestion.config ?? null
  const isPinnedToCommit = Boolean(suggestion.commit_sha?.trim())
  const applicableFieldLabels: string[] = []
  if (config?.preset) applicableFieldLabels.push(t('webcasaConfig.field.preset'))
  if (config?.port != null) applicableFieldLabels.push(t('webcasaConfig.field.port'))
  if (config?.install_command) {
    applicableFieldLabels.push(t('webcasaConfig.field.installCommand'))
  }
  if (config?.build_command) {
    applicableFieldLabels.push(t('webcasaConfig.field.buildCommand'))
  }
  if (config?.output_directory) {
    applicableFieldLabels.push(t('webcasaConfig.field.outputDirectory'))
  }
  if (config?.env && config.env.length > 0) {
    applicableFieldLabels.push(t('webcasaConfig.field.env'))
  }
  const hasInformationalFields = Boolean(
    config?.start_command || config?.healthcheck_path
  )
  const hasRequiredEnvVars = Boolean(config?.env?.some((e) => e.required))

  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <FileCode2 className="size-4 text-primary" />
            <p className="text-sm font-medium">{t('webcasaConfig.title')}</p>
            <Badge variant="outline" className="font-mono text-xs">
              {t('webcasaConfig.sourceLabel', { path: suggestion.source_path })}
            </Badge>
            <Badge
              variant="secondary"
              className="flex items-center gap-1 font-mono text-xs"
            >
              <GitCommit className="size-3" />
              {suggestion.commit_sha
                ? t('webcasaConfig.commitLabel', {
                    sha: suggestion.commit_sha.slice(0, 7),
                  })
                : t('webcasaConfig.unpinnedBranch')}
            </Badge>
            {isApplied && (
              <Badge
                variant="secondary"
                className="flex items-center gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs"
              >
                <CheckCircle2 className="size-3" />
                {t('webcasaConfig.appliedBadge')}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {t('webcasaConfig.reviewNotice')}
          </p>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          aria-label={t('webcasaConfig.dismissAction')}
          onClick={onDismiss}
        >
          <X className="size-4" />
        </Button>
      </div>

      {validationErrors.length > 0 ? (
        <div className="space-y-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="size-4 shrink-0" />
            <span>{t('webcasaConfig.invalidTitle')}</span>
          </div>
          <ul className="list-disc space-y-1 pl-5">
            {validationErrors.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
          <p className="text-muted-foreground">{t('webcasaConfig.invalidHint')}</p>
        </div>
      ) : config ? (
        <>
          {configConflicts.length > 0 && (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <div className="space-y-0.5">
                <p className="font-medium">{t('webcasaConfig.conflictTitle')}</p>
                <p>
                  {t('webcasaConfig.conflictDescription', {
                    files: configConflicts.join(', '),
                  })}
                </p>
              </div>
            </div>
          )}

          <dl className="grid grid-cols-1 gap-2 rounded-md border bg-background p-3 text-xs sm:grid-cols-2">
            {config.preset && (
              <div>
                <dt className="text-muted-foreground">
                  {t('webcasaConfig.field.preset')}
                </dt>
                <dd className="font-mono font-medium">{config.preset}</dd>
              </div>
            )}
            {config.port != null && (
              <div>
                <dt className="text-muted-foreground">
                  {t('webcasaConfig.field.port')}
                </dt>
                <dd className="font-mono font-medium">{config.port}</dd>
              </div>
            )}
            {config.install_command && (
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">
                  {t('webcasaConfig.field.installCommand')}
                </dt>
                <dd className="truncate font-mono" title={config.install_command}>
                  {config.install_command}
                </dd>
              </div>
            )}
            {config.build_command && (
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">
                  {t('webcasaConfig.field.buildCommand')}
                </dt>
                <dd className="truncate font-mono" title={config.build_command}>
                  {config.build_command}
                </dd>
              </div>
            )}
            {config.start_command && (
              <div className="sm:col-span-2">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <span>{t('webcasaConfig.field.startCommand')}</span>
                  <Badge variant="outline" className="text-[10px] font-normal">
                    {t('webcasaConfig.referenceOnlyBadge')}
                  </Badge>
                </dt>
                <dd className="truncate font-mono" title={config.start_command}>
                  {config.start_command}
                </dd>
              </div>
            )}
            {config.output_directory && (
              <div>
                <dt className="text-muted-foreground">
                  {t('webcasaConfig.field.outputDirectory')}
                </dt>
                <dd className="font-mono">{config.output_directory}</dd>
              </div>
            )}
            {config.healthcheck_path && (
              <div>
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <span>{t('webcasaConfig.field.healthcheckPath')}</span>
                  <Badge variant="outline" className="text-[10px] font-normal">
                    {t('webcasaConfig.referenceOnlyBadge')}
                  </Badge>
                </dt>
                <dd className="font-mono">{config.healthcheck_path}</dd>
              </div>
            )}
            {config.env && config.env.length > 0 && (
              <div className="sm:col-span-2 space-y-1">
                <dt className="text-muted-foreground">
                  {t('webcasaConfig.field.env')}
                </dt>
                <dd className="flex flex-wrap gap-1.5">
                  {config.env.map((envVar) => (
                    <Badge
                      key={envVar.key}
                      variant="outline"
                      title={envVar.description ?? undefined}
                      className="font-mono text-[11px]"
                    >
                      {envVar.key}
                      {envVar.required
                        ? ` (${t('webcasaConfig.envRequired')})`
                        : ''}
                    </Badge>
                  ))}
                </dd>
              </div>
            )}
          </dl>

          {isApplied && (
            <div className="space-y-1 rounded-md border border-emerald-500/30 bg-emerald-500/5 p-2.5 text-xs text-muted-foreground">
              {applicableFieldLabels.length > 0 && (
                <p className="font-medium text-emerald-700 dark:text-emerald-300">
                  {t('webcasaConfig.appliedFieldsSummary', {
                    fields: applicableFieldLabels.join(', '),
                  })}
                </p>
              )}
              {hasInformationalFields && (
                <p>{t('webcasaConfig.appliedInformationalNote')}</p>
              )}
              {hasRequiredEnvVars && (
                <p>{t('webcasaConfig.appliedRequiredEnvNote')}</p>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onDismiss}
            >
              {t('webcasaConfig.dismissAction')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={
                isApplied || !isPinnedToCommit || applicableFieldLabels.length === 0
              }
              onClick={() => onApply(config, commitKey)}
            >
              {isApplied
                ? t('webcasaConfig.appliedBadge')
                : t('webcasaConfig.applyAction')}
            </Button>
          </div>
        </>
      ) : null}
    </div>
  )
}
