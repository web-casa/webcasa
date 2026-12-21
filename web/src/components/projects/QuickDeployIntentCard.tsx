// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import {
  ChevronDown,
  ChevronRight,
  Database,
  Rocket,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useI18n } from '@/i18n'

interface ExistingServiceCandidate {
  id: number
  name: string
  service_type: string
  status: string
}

interface DatabaseRequirement {
  service_type: string
  reason: string
  existing_candidates: ExistingServiceCandidate[]
}

interface DeployIntentPlanResponse {
  source_kind: string
  suggested_name: string
  detected_runtime: string
  build_strategy: string
  exposed_port: number
  required_databases: DatabaseRequirement[]
  suggested_env_keys: string[]
  summary: string
  warnings: string[]
}

async function requestDeployPlan(payload: {
  repo_url?: string
  compose_yaml?: string
  docker_image?: string
}): Promise<DeployIntentPlanResponse> {
  const res = await fetch('/api/deployments/plan', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try {
      const body = (await res.json()) as { detail?: string; title?: string }
      detail = body.detail || body.title || detail
    } catch {
      // keep fallback
    }
    throw new Error(detail)
  }
  return (await res.json()) as DeployIntentPlanResponse
}

export function QuickDeployIntentCard() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [expanded, setExpanded] = useState(false)
  const [mode, setMode] = useState<'repo' | 'compose' | 'image'>('repo')
  const [repoUrl, setRepoUrl] = useState('')
  const [composeYaml, setComposeYaml] = useState('')
  const [dockerImage, setDockerImage] = useState('')
  const [plan, setPlan] = useState<DeployIntentPlanResponse | null>(null)
  const requestSeqRef = useRef(0)

  const invalidatePendingPlan = () => {
    requestSeqRef.current += 1
    setPlan(null)
  }

  const planMutation = useMutation({
    mutationFn: async ({
      seq,
      payload,
    }: {
      seq: number
      payload: {
        repo_url?: string
        compose_yaml?: string
        docker_image?: string
      }
    }) => {
      const data = await requestDeployPlan(payload)
      return { seq, data }
    },
    onSuccess: ({ seq, data }) => {
      if (seq !== requestSeqRef.current) return
      setPlan(data)
    },
    onError: (err: Error, vars) => {
      if (vars.seq !== requestSeqRef.current) return
      toast.error(err.message || t('projects.quickIntent.planFailed'))
    },
  })

  const handleGenerate = () => {
    const seq = ++requestSeqRef.current
    if (mode === 'repo') {
      planMutation.mutate({ seq, payload: { repo_url: repoUrl.trim() } })
    } else if (mode === 'compose') {
      planMutation.mutate({ seq, payload: { compose_yaml: composeYaml } })
    } else {
      planMutation.mutate({
        seq,
        payload: { docker_image: dockerImage.trim() },
      })
    }
  }

  const handleProceed = () => {
    if (!plan) return
    if (mode === 'repo' && repoUrl.trim()) {
      const params = new URLSearchParams({
        source: 'git-url',
        repo: repoUrl.trim(),
      })
      navigate(`/projects/new?${params.toString()}`, {
        state: { intentPlan: plan },
      })
      return
    }
    navigate('/projects/new?source=manual', {
      state: {
        intentPlan: plan,
        sourceMode: mode,
        dockerImage: mode === 'image' ? dockerImage.trim() : undefined,
        composeYaml: mode === 'compose' ? composeYaml : undefined,
      },
    })
  }

  return (
    <Card className="border-dashed">
      <CardContent className="p-4 space-y-4">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex w-full items-center justify-between text-left"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
            <span className="text-sm font-medium">
              {t('projects.quickIntent.title')}
            </span>
            <span className="hidden sm:inline text-xs text-muted-foreground truncate">
              {t('projects.quickIntent.subtitle')}
            </span>
          </div>
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          )}
        </button>

        {expanded && (
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant={mode === 'repo' ? 'default' : 'outline'}
                onClick={() => {
                  setMode('repo')
                  invalidatePendingPlan()
                }}
              >
                {t('projects.quickIntent.modeRepo')}
              </Button>
              <Button
                size="sm"
                variant={mode === 'compose' ? 'default' : 'outline'}
                onClick={() => {
                  setMode('compose')
                  invalidatePendingPlan()
                }}
              >
                {t('projects.quickIntent.modeCompose')}
              </Button>
              <Button
                size="sm"
                variant={mode === 'image' ? 'default' : 'outline'}
                onClick={() => {
                  setMode('image')
                  invalidatePendingPlan()
                }}
              >
                {t('projects.quickIntent.modeImage')}
              </Button>
            </div>

            {mode === 'repo' && (
              <Input
                value={repoUrl}
                onChange={(e) => {
                  setRepoUrl(e.target.value)
                  invalidatePendingPlan()
                }}
                placeholder="https://github.com/owner/repo"
              />
            )}
            {mode === 'compose' && (
              <Textarea
                rows={5}
                value={composeYaml}
                onChange={(e) => {
                  setComposeYaml(e.target.value)
                  invalidatePendingPlan()
                }}
                placeholder="services:\n  web:\n    image: node:22\n    ports:\n      - '3000:3000'"
                className="font-mono text-xs"
              />
            )}
            {mode === 'image' && (
              <Input
                value={dockerImage}
                onChange={(e) => {
                  setDockerImage(e.target.value)
                  invalidatePendingPlan()
                }}
                placeholder="ghcr.io/org/app:latest"
              />
            )}

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                disabled={planMutation.isPending}
                onClick={handleGenerate}
              >
                {planMutation.isPending
                  ? t('projects.quickIntent.planning')
                  : t('projects.quickIntent.planBtn')}
              </Button>
            </div>

            {plan && (
              <div className="rounded-lg border bg-muted/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">
                      {plan.suggested_name}
                    </span>
                    <Badge variant="secondary">{plan.detected_runtime}</Badge>
                    <Badge variant="outline">:{plan.exposed_port}</Badge>
                  </div>
                  <Button size="sm" onClick={handleProceed}>
                    <Rocket className="mr-1.5 h-3.5 w-3.5" />
                    {t('projects.quickIntent.proceedBtn')}
                  </Button>
                </div>

                <p className="text-xs text-muted-foreground">{plan.summary}</p>

                {plan.required_databases.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium flex items-center gap-1.5">
                      <Database className="h-3.5 w-3.5" />
                      {t('projects.quickIntent.detectedDbs')}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {plan.required_databases.map((db) => (
                        <Badge
                          key={db.service_type}
                          variant="outline"
                          className="text-xs"
                        >
                          {db.service_type}
                          {db.existing_candidates.length > 0
                            ? ` (${t('projects.quickIntent.reusableCount', {
                                count: String(db.existing_candidates.length),
                              })})`
                            : ''}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {plan.warnings.length > 0 && (
                  <ul className="list-disc pl-4 text-xs text-amber-700 dark:text-amber-400 space-y-0.5">
                    {plan.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
