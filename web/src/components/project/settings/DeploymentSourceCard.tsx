// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0
import { HighlightedCode } from '@/components/ui/code-block'

import { ProjectResponse } from '@/api/client'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { ChoiceList, type Choice } from '@/components/ui/choice-list'
import {
  ArrowRight,
  Container,
  FileArchive,
  GitBranch,
  Loader2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useI18n } from '@/i18n'
import { settingsSectionHref } from '@/lib/project-settings-sections'
import { toast } from 'sonner'

type SourceType =
  'git' | 'docker_image' | 'static_files' | 'uploaded_source' | 'manual'

/**
 * The source types this card can switch a project *to*.
 *
 * `uploaded_source` is deliberately absent: it is what `drop` sets when it
 * creates a project, and a project should gain the ability to take archives
 * through the alternate-sources opt-in below — which keeps its existing source
 * intact — rather than by being converted into an upload-only project.
 */
type PickableSourceType = 'git' | 'docker_image' | 'static_files'

function isPickable(value: SourceType): value is PickableSourceType {
  return value === 'git' || value === 'docker_image' || value === 'static_files'
}

/**
 * Choose how a project is built and deployed.
 *
 * - Switching to **Docker image** / **Static files** is a one-click change
 *   (`PATCH /projects/{id}/source`).
 * - Switching to **Git** needs a repository + provider connection, so it hands
 *   off to the Git settings page (which has the full repo/branch/preset picker
 *   and flips `source_type` to `git` on save).
 */
export function DeploymentSourceCard({
  project,
  refetch,
}: {
  project: ProjectResponse
  refetch: () => void
}) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const sourceLabels: Record<SourceType, string> = useMemo(
    () => ({
      git: t('projectDeploy.source.label.git'),
      docker_image: t('projectDeploy.source.label.dockerImage'),
      static_files: t('projectDeploy.source.label.staticFiles'),
      uploaded_source: t('projectDeploy.source.label.uploadedSource'),
      manual: t('projectDeploy.source.label.manual'),
    }),
    [t]
  )
  const sourceTypes = useMemo<Choice<PickableSourceType>[]>(
    () => [
      {
        value: 'git',
        label: t('projectDeploy.source.option.git.label'),
        description: t('projectDeploy.source.option.git.description'),
        icon: GitBranch,
      },
      {
        value: 'docker_image',
        label: t('projectDeploy.source.option.dockerImage.label'),
        description: t('projectDeploy.source.option.dockerImage.description'),
        icon: Container,
      },
      {
        value: 'static_files',
        label: t('projectDeploy.source.option.staticFiles.label'),
        description: t('projectDeploy.source.option.staticFiles.description'),
        icon: FileArchive,
      },
    ],
    [t]
  )
  const current = (project.source_type ?? 'git') as SourceType
  const [selected, setSelected] = useState<PickableSourceType>(
    isPickable(current) ? current : 'docker_image'
  )
  const [switching, setSwitching] = useState(false)
  const [savingAlternates, setSavingAlternates] = useState(false)
  const allowsAlternates = project.allow_alternate_sources === true
  // An uploaded-source project already accepts archives by definition, so the
  // opt-in would be a no-op control — say so rather than offering a dead toggle.
  const alternatesAreImplicit = current === 'uploaded_source'

  const selectedMeta = sourceTypes.find((item) => item.value === selected)
  const isCurrent = selected === current
  // A repository can already be configured even when the source type isn't
  // git — in that case "switch to Git" is a direct flip, not a fresh setup.
  const hasGitConfig =
    !!project.repo_owner &&
    !!project.repo_name &&
    project.repo_owner !== 'unknown' &&
    project.repo_name !== 'unknown'

  const setAlternates = async (allow: boolean) => {
    setSavingAlternates(true)
    try {
      const res = await fetch(`/api/projects/${project.id}/alternate-sources`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ allow_alternate_sources: allow }),
      })
      if (!res.ok) {
        const d = (await res.json().catch(() => null)) as {
          detail?: string
        } | null
        throw new Error(
          d?.detail || t('projectDeploy.source.toast.alternatesFailed')
        )
      }
      toast.success(
        allow
          ? t('projectDeploy.source.toast.alternatesEnabled')
          : t('projectDeploy.source.toast.alternatesDisabled')
      )
      refetch()
    } catch (e) {
      toast.error(
        (e as { message?: string })?.message ||
          t('projectDeploy.source.toast.alternatesFailed')
      )
    } finally {
      setSavingAlternates(false)
    }
  }

  const switchTo = async () => {
    setSwitching(true)
    try {
      const res = await fetch(`/api/projects/${project.id}/source`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source_type: selected }),
      })
      if (!res.ok) {
        const d = (await res.json().catch(() => null)) as {
          detail?: string
        } | null
        throw new Error(
          d?.detail || t('projectDeploy.source.toast.changeFailed')
        )
      }
      toast.success(
        t('projectDeploy.source.toast.changed', {
          label: selectedMeta?.label ?? '',
        })
      )
      refetch()
    } catch (e) {
      toast.error(
        (e as { message?: string })?.message ||
          t('projectDeploy.source.toast.changeFailedShort')
      )
    } finally {
      setSwitching(false)
    }
  }

  return (
    <>
      <Card id="setting-deployment-source" className="scroll-mt-4">
        <CardHeader>
          <CardTitle>{t('projectDeploy.source.title')}</CardTitle>
          <CardDescription>
            {t('projectDeploy.source.description')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChoiceList
            label={t('projectDeploy.source.title')}
            value={selected}
            onValueChange={setSelected}
            choices={sourceTypes}
            disabled={switching}
          />
        </CardContent>
        <CardFooter>
          <p>
            {isPickable(current)
              ? isCurrent
                ? null
                : t('projectDeploy.source.footerPending', {
                    source: sourceLabels[current],
                  })
              : t('projectDeploy.source.footerUnpickable', {
                  source: sourceLabels[current],
                })}
          </p>
          {selected === 'git' && !isCurrent && !hasGitConfig ? (
            // No repository configured yet — hand off to the Repository
            // section, whose save configures the repo and flips it to Git.
            <Button
              size="sm"
              onClick={() =>
                navigate(
                  settingsSectionHref(project.slug, 'delivery', 'repository')
                )
              }
            >
              {t('projectDeploy.source.setupRepository')}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={switchTo}
              disabled={isCurrent || switching}
            >
              {switching && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('common.save')}
            </Button>
          )}
        </CardFooter>
      </Card>

      <Card id="setting-alternate-sources" className="scroll-mt-4">
        <CardHeader className="flex-row items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <CardTitle>
              {t('projectDeploy.source.otherSources.title')}
            </CardTitle>
            <CardDescription>
              {t('projectDeploy.source.otherSources.description', {
                source: sourceLabels[current],
              })}
            </CardDescription>
          </div>
          <Switch
            checked={alternatesAreImplicit || allowsAlternates}
            disabled={savingAlternates || alternatesAreImplicit}
            onCheckedChange={setAlternates}
            aria-label={t('projectDeploy.source.otherSources.switchAria')}
          />
        </CardHeader>
        <CardContent>
          <HighlightedCode
            language="bash"
            code={`bunx @temps-sdk/cli drop ./ --project ${project.slug}`}
            className="block break-all rounded bg-muted px-3 py-2 text-xs"
          />
        </CardContent>
        <CardFooter>
          <p>
            {alternatesAreImplicit
              ? t('projectDeploy.source.otherSources.implicitHint')
              : t('projectDeploy.source.otherSources.defaultHint')}
          </p>
        </CardFooter>
      </Card>
    </>
  )
}
