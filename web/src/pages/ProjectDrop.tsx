// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  deployFromStatic,
  deployFromUploadedSource,
  getEnvironments,
  inspectDropArchive,
  uploadStaticBundle,
  updateProjectSettings,
  type DropInspectionResponse,
  type EnvironmentResponse,
  type ProjectResponse,
} from '@/api/client'
import { DetectedPresetCard } from '@/components/drop/DetectedPresetCard'
import { DropLeftOutNotice } from '@/components/drop/DropLeftOutNotice'
import { DetectedPresetGrid } from '@/components/drop/DetectedPresetGrid'
import { DropNoProjectFound } from '@/components/drop/DropNoProjectFound'
import { DropZone } from '@/components/drop/DropZone'
import { UploadQueueNotice } from '@/components/drop/UploadQueueNotice'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { usePageTitle } from '@/hooks/usePageTitle'
import { usePlatformFeatures } from '@/hooks/usePlatformFeatures'
import {
  htmlRootCandidates,
  isDropArchive,
  type DropFile,
  type DropLeftOutPath,
} from '@/lib/drop-archive'
import { dropErrorMessage } from '@/lib/drop-files'
import { sourceArchiveUploadsSupported } from '@/lib/platform-capabilities'
import {
  dropDetectionGap,
  prepareAndInspectDrop,
} from '@/lib/drop-preset-detection'
import { cn } from '@/lib/utils'
import { FolderOpen, Loader2, UploadCloud, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import {
  initialUploadEnvironment,
  pendingUploadEnvironments,
  projectUploadSearch,
} from '@/lib/project-deploy-action'
import { useI18n, type I18nContextValue } from '@/i18n'

type Stage =
  'idle' | 'packing' | 'detecting' | 'saving' | 'uploading' | 'deploying'

function stageLabel(
  t: I18nContextValue['t'],
  stage: Stage,
  detectedLabel?: string,
  hasFiles = false
): string {
  switch (stage) {
    case 'packing':
      return t('drop.stagePacking')
    case 'detecting':
      return t('drop.stageDetecting')
    case 'saving':
      return t('drop.stageSaving')
    case 'uploading':
      return t('drop.stageUploadingSource')
    case 'deploying':
      return t('drop.stageDeploying')
    default:
      if (detectedLabel)
        return t('drop.stageDeployLabel', { label: detectedLabel })
      return hasFiles
        ? t('drop.stageRetryDetection')
        : t('drop.stageSelectSourceFiles')
  }
}

/**
 * Deploy a new source archive into an **existing** project — the same gesture
 * as `/drop`, but targeting a project that already exists instead of creating
 * one.
 *
 * This replaced a plain `<input type="file">` dialog that accepted only a
 * `.zip` and did no detection. That was a worse experience than the front-door
 * `/drop` page for the exact users most likely to repeat the action, so both
 * paths now share `DropZone` and the same detect-then-deploy flow: folder,
 * single HTML file, or ZIP.
 *
 * **What this page may change about the project:** the build `directory` and
 * `preset` only, and only when the user picks a candidate that differs from
 * what the project already has. Port, resource limits, environment variables,
 * domains and every other setting are deliberately left alone — re-uploading
 * source is not an invitation to silently re-provision the service.
 */
export function ProjectDrop({ project }: { project: ProjectResponse }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const platformFeatures = usePlatformFeatures()
  const sourceUploadsSupported = sourceArchiveUploadsSupported(
    platformFeatures.data
  )
  const sourceUploadsUnavailable =
    platformFeatures.data !== undefined && !sourceUploadsSupported
  const [files, setFiles] = useState<DropFile[]>([])
  const [rootPage, setRootPage] = useState('')
  const [stage, setStage] = useState<Stage>('idle')
  const [error, setError] = useState<string | null>(null)
  // Files Temps looks for, once inspection found nothing it can build.
  const [detectionGap, setDetectionGap] = useState<string[] | null>(null)
  const [preparedArchive, setPreparedArchive] = useState<File | null>(null)
  const [inspection, setInspection] = useState<DropInspectionResponse | null>(
    null
  )
  // What the upload left out; shown alongside `inspection` only.
  const [leftOut, setLeftOut] = useState<{
    paths: DropLeftOutPath[]
    fileCount: number
  }>({ paths: [], fileCount: 0 })
  const [candidateIndex, setCandidateIndex] = useState('0')
  const [environments, setEnvironments] = useState<EnvironmentResponse[]>([])
  const [environmentId, setEnvironmentId] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedEnvironment = searchParams.get('environment')
  const pendingIds = searchParams.getAll('pending')
  // The deploy this page just started, while more environments are waiting.
  const [startedDeploy, setStartedDeploy] = useState<{
    environmentName: string
    href: string
  } | null>(null)
  const detectionRunRef = useRef(0)
  const detectionAbortRef = useRef<AbortController | null>(null)

  usePageTitle(t('drop.projectDropTitle', { name: project.name }))

  const isBusy = stage !== 'idle'
  const htmlPages = useMemo(() => htmlRootCandidates(files), [files])
  const hasRootIndex = htmlPages.some((p) => p.toLowerCase() === 'index.html')
  const isArchive = files.length === 1 && isDropArchive(files[0].file.name)
  const candidate = inspection?.candidates[Number(candidateIndex)]
  const stillToDeploy = pendingUploadEnvironments(
    environments,
    pendingIds,
    Number(environmentId)
  )

  // Environments are needed before the first deploy; production is the sane
  // default so the common case is zero clicks.
  useEffect(() => {
    let cancelled = false
    getEnvironments({ path: { project_id: project.id } })
      .then((result) => {
        if (cancelled) return
        const list = result.data || []
        setEnvironments(list)
        const initial = initialUploadEnvironment(list, requestedEnvironment)
        if (initial) setEnvironmentId(String(initial.id))
      })
      .catch((caught) => {
        if (!cancelled) setError(dropErrorMessage(caught))
      })
    return () => {
      cancelled = true
    }
  }, [project.id, requestedEnvironment])

  useEffect(
    () => () => {
      detectionAbortRef.current?.abort()
    },
    []
  )

  const inspectArchive = async (archive: File, signal?: AbortSignal) => {
    const response = await inspectDropArchive({
      throwOnError: true,
      body: { file: archive },
      signal,
    })
    return response.data
  }

  async function detectSelection(
    nextFiles: DropFile[],
    nextRootPage: string,
    runId: number
  ) {
    detectionAbortRef.current?.abort()
    const controller = new AbortController()
    detectionAbortRef.current = controller
    try {
      setStage('packing')
      const result = await prepareAndInspectDrop(
        nextFiles,
        nextRootPage || undefined,
        (archive) => inspectArchive(archive, controller.signal),
        {
          signal: controller.signal,
          onArchivePrepared: (archive) => {
            if (detectionRunRef.current !== runId) return
            setPreparedArchive(archive)
            setStage('detecting')
          },
        }
      )
      if (detectionRunRef.current !== runId) return
      setPreparedArchive(result.archive)
      setInspection(result.inspection)
      setLeftOut({ paths: result.leftOut, fileCount: result.leftOutFileCount })
      const current = (project.directory || '.').replace(/^\.\/+/, '') || '.'
      const match = result.inspection.candidates.findIndex(
        (candidate) => (candidate.directory || '.') === current
      )
      setCandidateIndex(String(match >= 0 ? match : 0))
      setStage('idle')
    } catch (caught) {
      if (detectionRunRef.current !== runId) return
      setError(dropErrorMessage(caught))
      setDetectionGap(dropDetectionGap(caught))
      setPreparedArchive(null)
      setInspection(null)
      setStage('idle')
    } finally {
      if (detectionAbortRef.current === controller) {
        detectionAbortRef.current = null
      }
    }
  }

  const select = (next: DropFile[]) => {
    const runId = ++detectionRunRef.current
    detectionAbortRef.current?.abort()
    detectionAbortRef.current = null
    setFiles(next)
    setError(null)
    setDetectionGap(null)
    setPreparedArchive(null)
    setInspection(null)
    setCandidateIndex('0')
    setStage('idle')
    const candidates = htmlRootCandidates(next)
    const hasIndex = candidates.some((p) => p.toLowerCase() === 'index.html')
    const nextRootPage = hasIndex ? '' : candidates[0] || ''
    setRootPage(nextRootPage)
    if (next.length > 0) {
      void detectSelection(next, nextRootPage, runId)
    }
  }

  // With environments still waiting, stay here on the next one, keeping the
  // files: the same source usually goes to all of them.
  const afterDeployStarted = (deployedTo: number, href: string) => {
    const remaining = pendingUploadEnvironments(
      environments,
      pendingIds,
      deployedTo
    )
    const next = remaining[0]
    if (!next) {
      navigate(href)
      return
    }
    setStartedDeploy({
      environmentName:
        environments.find(({ id }) => id === deployedTo)?.name ??
        t('drop.theEnvironment'),
      href,
    })
    setEnvironmentId(String(next.id))
    setSearchParams(
      projectUploadSearch(
        next.id,
        remaining.map(({ id }) => id)
      ),
      { replace: true }
    )
    setStage('idle')
  }

  const run = async () => {
    if (!sourceUploadsSupported) return
    if (files.length === 0 || isBusy || !environmentId) return
    setError(null)
    try {
      if (!preparedArchive || !inspection) {
        const runId = ++detectionRunRef.current
        await detectSelection(files, rootPage, runId)
        return
      }

      if (!candidate) throw new Error(t('drop.chooseDetectedApp'))

      // Only persist directory/preset, and only when they actually changed.
      const currentDirectory =
        (project.directory || '.').replace(/^\.\/+/, '') || '.'
      const nextDirectory = candidate.directory || '.'
      if (
        nextDirectory !== currentDirectory ||
        candidate.preset !== project.preset
      ) {
        setStage('saving')
        await updateProjectSettings({
          throwOnError: true,
          path: { project_id: project.id },
          body: { directory: nextDirectory, preset: candidate.preset },
        })
      }

      const targetEnvironment = Number(environmentId)

      if (candidate.isStatic) {
        setStage('uploading')
        const uploadResponse = await uploadStaticBundle({
          throwOnError: true,
          path: { project_id: project.id },
          body: { file: preparedArchive },
        })
        const bundle = uploadResponse.data
        if (!bundle) throw new Error(t('drop.staticNoBundle'))

        setStage('deploying')
        await deployFromStatic({
          throwOnError: true,
          path: { project_id: project.id, environment_id: targetEnvironment },
          body: { static_bundle_id: bundle.id },
        })
        afterDeployStarted(
          targetEnvironment,
          `/projects/${project.slug}/deployments?autoRefresh=true`
        )
        return
      }

      setStage('uploading')
      const response = await deployFromUploadedSource({
        throwOnError: true,
        path: { project_id: project.id, environment_id: targetEnvironment },
        body: { file: preparedArchive },
      })
      const deployment = response.data
      if (!deployment) throw new Error(t('drop.sourceNoResult'))
      afterDeployStarted(
        targetEnvironment,
        `/projects/${project.slug}/deployments/${deployment.id}`
      )
    } catch (caught) {
      setError(dropErrorMessage(caught))
      setStage('idle')
    }
  }

  return (
    <div className="space-y-6">
      {sourceUploadsUnavailable && (
        <Alert>
          <AlertTitle>{t('drop.sourceUploadsNeedStorageTitle')}</AlertTitle>
          <AlertDescription>
            {t('drop.uploadsNeedStorageDesc')}
          </AlertDescription>
        </Alert>
      )}
      <header className="border-b pb-6">
        <p className="mb-2 font-mono text-xs uppercase tracking-[0.28em] text-primary">
          {t('drop.kickerRepoOptional')}
        </p>
        {/* h2, not h1 — the project shell already renders the page's h1. */}
        <h2 className="text-balance text-xl font-semibold tracking-tight">
          {t('drop.uploadNewSourceHeading')}
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          {t('drop.projectDropDescStart')}
          <span className="font-medium text-foreground">{project.name}</span>
          {t('drop.projectDropDescEnd')}
        </p>
      </header>

      <UploadQueueNotice
        started={startedDeploy}
        next={environments.find(({ id }) => String(id) === environmentId)}
        after={stillToDeploy}
        pending={pendingIds.length > 0}
      />

      <div className="grid gap-6">
        <>
          {files.length === 0 ? (
            <div className="animate-in fade-in-0 zoom-in-95 motion-reduce:animate-none">
              <DropZone
                files={files}
                onSelect={select}
                onError={setError}
                disabled={isBusy || !sourceUploadsSupported}
              />
            </div>
          ) : (
            <aside className="relative flex min-h-[28rem] animate-in flex-col rounded-[2rem] border bg-card p-6 shadow-sm fade-in-0 motion-reduce:animate-none sm:p-7">
              <button
                type="button"
                className="absolute right-5 top-5 z-10 rounded-full border bg-background p-2 text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => select([])}
                disabled={['saving', 'uploading', 'deploying'].includes(stage)}
                aria-label={t('drop.clearSelectedAria')}
              >
                <X className="size-4" />
              </button>
              <div className="flex items-center justify-between border-b pb-5">
                <div>
                  <p className="font-mono text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
                    {t('drop.cardKicker')}
                  </p>
                  <h2 className="mt-1 text-xl font-semibold">
                    {t('drop.configureUpload')}
                  </h2>
                </div>
                <div
                  className={cn(
                    'mr-12 size-2.5 rounded-full',
                    files.length ? 'bg-emerald-500' : 'bg-muted-foreground/30'
                  )}
                />
              </div>

              <div className="flex-1 space-y-6 py-6">
                <div className="space-y-2">
                  <Label>{t('deployments.environmentLabel')}</Label>
                  <Select
                    value={environmentId}
                    onValueChange={setEnvironmentId}
                    disabled={isBusy}
                  >
                    <SelectTrigger>
                      <SelectValue
                        placeholder={t(
                          'deployments.selectEnvironmentPlaceholder'
                        )}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {environments.map((env) => (
                        <SelectItem key={env.id} value={String(env.id)}>
                          {env.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {!isArchive && !hasRootIndex && htmlPages.length > 0 && (
                  <div className="space-y-2">
                    <Label>{t('drop.rootPageLabel')}</Label>
                    <Select
                      value={rootPage}
                      onValueChange={(value) => {
                        const runId = ++detectionRunRef.current
                        setRootPage(value)
                        setPreparedArchive(null)
                        setInspection(null)
                        setError(null)
                        setDetectionGap(null)
                        void detectSelection(files, value, runId)
                      }}
                      disabled={isBusy}
                    >
                      <SelectTrigger>
                        <SelectValue
                          placeholder={t('drop.rootPagePlaceholder')}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {htmlPages.map((page) => (
                          <SelectItem key={page} value={page}>
                            {page}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {inspection && inspection.candidates.length > 1 && (
                  <div className="space-y-2">
                    <Label>{t('drop.detectedAppsLabel')}</Label>
                    <DetectedPresetGrid
                      candidates={inspection.candidates}
                      selectedIndex={Number(candidateIndex)}
                      onSelect={(index) => setCandidateIndex(String(index))}
                      disabled={isBusy}
                    />
                  </div>
                )}

                {/* Once nothing deployable was found, "Temps will identify the
                    framework" is no longer true; the gap notice replaces it. */}
                {!detectionGap &&
                  (!inspection || inspection.candidates.length === 1) && (
                    <DetectedPresetCard
                      candidate={candidate}
                      isDetecting={stage === 'packing' || stage === 'detecting'}
                      phase={stage === 'packing' ? 'packing' : 'detecting'}
                    />
                  )}

                {inspection && (
                  <DropLeftOutNotice
                    leftOut={leftOut.paths}
                    fileCount={leftOut.fileCount}
                  />
                )}

                <div className="rounded-xl border bg-muted/35 p-4 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">
                      {t('drop.buildDirectoryLabel')}
                    </span>
                    <span className="font-medium">
                      {candidate
                        ? candidate.directory || '.'
                        : project.directory || '.'}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">
                      {t('drop.presetLabel')}
                    </span>
                    <span className="font-medium">
                      {candidate
                        ? candidate.label
                        : detectionGap
                          ? t('drop.nothingDetected')
                          : t('drop.pendingDetection')}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">
                      {t('drop.uploadLimitLabel')}
                    </span>
                    <span className="font-medium">
                      {t('drop.uploadLimitValue')}
                    </span>
                  </div>
                </div>

                {detectionGap ? (
                  <DropNoProjectFound supportedFiles={detectionGap} />
                ) : (
                  error && (
                    <div
                      role="alert"
                      className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm leading-6 text-destructive"
                    >
                      {error}
                    </div>
                  )
                )}
              </div>

              <Button
                size="lg"
                className="h-12 w-full"
                disabled={
                  files.length === 0 ||
                  isBusy ||
                  (!detectionGap && !environmentId)
                }
                onClick={detectionGap ? () => select([]) : run}
              >
                {isBusy ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : detectionGap ? (
                  <FolderOpen className="mr-2 size-4" />
                ) : (
                  <UploadCloud className="mr-2 size-4" />
                )}
                {detectionGap
                  ? t('drop.chooseDifferentFiles')
                  : stageLabel(t, stage, candidate?.label, files.length > 0)}
              </Button>
            </aside>
          )}
        </>
      </div>
    </div>
  )
}
