// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useI18n, type TranslateFn } from '@/i18n'
import { Brain, RefreshCw, Search, ShieldAlert, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

export interface OpsMemoryCapability {
  configured: boolean
  mode: string
  active_embedding_space: string
  total_memories: number
  out_of_space_memories: number
  reason?: string | null
  setup_path?: string | null
}

export interface EmbeddingSettings {
  enabled: boolean
  provider_base_url?: string | null
  model?: string | null
  has_api_key: boolean
  dimensions: number
  consent_acknowledged: boolean
  consent_valid_for_target: boolean
  active_embedding_space: string
  updated_at?: string | null
}

export interface OpsMemoryItem {
  id: number
  project_id?: number | null
  category: string
  title: string
  content: string
  embedding_space: string
  created_at: string
  updated_at: string
}

export interface OpsMemorySearchHit {
  memory: OpsMemoryItem
  score: number
  match_mode: string
}

class HttpStatusError extends Error {
  constructor(public readonly status: number) {
    super(`Request failed with HTTP ${status}`)
  }
}

function formatApiError(
  err: unknown,
  t: TranslateFn,
  fallbackKey:
    | 'settingsOpsMemory.loadFailed'
    | 'settingsOpsMemory.settingsSaveFailed'
    | 'settingsOpsMemory.reindexFailed'
    | 'settingsOpsMemory.searchFailed'
    | 'settingsOpsMemory.recordFailed'
    | 'settingsOpsMemory.deleteFailed'
): string {
  if (err instanceof HttpStatusError) {
    return t('settingsOpsMemory.requestFailedHttp', { status: err.status })
  }
  if (err instanceof Error && err.message) {
    return err.message
  }
  return t(fallbackKey)
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  })
  if (!res.ok) {
    let detail: string | null = null
    try {
      const problem = (await res.json()) as { detail?: string; title?: string }
      if (problem.detail) detail = problem.detail
      else if (problem.title) detail = problem.title
    } catch {
      // ignore non-JSON error body
    }
    if (detail) throw new Error(detail)
    throw new HttpStatusError(res.status)
  }
  if (res.status === 204) {
    return undefined as T
  }
  return (await res.json()) as T
}

interface OpsMemorySnapshot {
  capability: OpsMemoryCapability
  memories: OpsMemoryItem[]
  settings: EmbeddingSettings | null
}

async function fetchOpsMemorySnapshot(): Promise<OpsMemorySnapshot> {
  const [capability, listResp] = await Promise.all([
    apiJson<OpsMemoryCapability>('/api/ops-memory/capability'),
    apiJson<{ items: OpsMemoryItem[] }>('/api/ops-memory?page=1&page_size=10'),
  ])

  let settings: EmbeddingSettings | null = null
  try {
    settings = await apiJson<EmbeddingSettings>(
      '/api/ops-memory/embedding-settings'
    )
  } catch {
    // Non-settings-readers still see capability and project-scoped memories.
  }

  return { capability, memories: listResp.items, settings }
}

export function OpsMemorySettingsCard() {
  const { t } = useI18n()
  const [loading, setLoading] = useState(true)
  // Store the raw caught error rather than a pre-translated string so live
  // locale switches re-translate fallback/HTTP messages cleanly.
  const [loadError, setLoadError] = useState<unknown>(null)
  const [capability, setCapability] = useState<OpsMemoryCapability | null>(null)
  const [settings, setSettings] = useState<EmbeddingSettings | null>(null)
  const [memories, setMemories] = useState<OpsMemoryItem[]>([])

  // Embedding form state
  const [externalEnabled, setExternalEnabled] = useState(false)
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('text-embedding-3-small')
  const [apiKey, setApiKey] = useState('')
  const [consentChecked, setConsentChecked] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [reindexing, setReindexing] = useState(false)
  const [reindexCursor, setReindexCursor] = useState<number | null>(null)

  // Quick search & record state
  const [searchQuery, setSearchQuery] = useState('')
  const [searchHits, setSearchHits] = useState<OpsMemorySearchHit[] | null>(
    null
  )
  const [searching, setSearching] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState('runbook')
  const [newContent, setNewContent] = useState('')
  const [recording, setRecording] = useState(false)

  const applySnapshot = useCallback((snapshot: OpsMemorySnapshot) => {
    setCapability(snapshot.capability)
    setMemories(snapshot.memories)
    setSettings(snapshot.settings)
    if (snapshot.settings) {
      setExternalEnabled(snapshot.settings.enabled)
      setBaseUrl(snapshot.settings.provider_base_url ?? '')
      setModel(snapshot.settings.model ?? 'text-embedding-3-small')
      setConsentChecked(snapshot.settings.consent_acknowledged)
    }
    setLoadError(null)
  }, [])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const snapshot = await fetchOpsMemorySnapshot()
      applySnapshot(snapshot)
    } catch (err) {
      setLoadError(err ?? new Error(''))
    } finally {
      setLoading(false)
    }
  }, [applySnapshot])

  useEffect(() => {
    let active = true
    fetchOpsMemorySnapshot()
      .then((snapshot) => {
        if (!active) return
        applySnapshot(snapshot)
      })
      .catch((err: unknown) => {
        if (!active) return
        setLoadError(err ?? new Error(''))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [applySnapshot])

  const handleSaveSettings = async () => {
    if (externalEnabled && !consentChecked) {
      toast.error(t('settingsOpsMemory.consentRequired'))
      return
    }
    setSavingSettings(true)
    try {
      const updated = await apiJson<EmbeddingSettings>(
        '/api/ops-memory/embedding-settings',
        {
          method: 'PUT',
          body: JSON.stringify({
            enabled: externalEnabled,
            provider_base_url: externalEnabled ? baseUrl.trim() : null,
            model: externalEnabled ? model.trim() : null,
            api_key: apiKey.trim() ? apiKey.trim() : undefined,
            consent_acknowledged: consentChecked,
          }),
        }
      )
      setSettings(updated)
      setApiKey('')
      setReindexCursor(null)
      toast.success(t('settingsOpsMemory.settingsSaved'))
      await loadAll()
    } catch (err) {
      toast.error(
        formatApiError(err, t, 'settingsOpsMemory.settingsSaveFailed')
      )
    } finally {
      setSavingSettings(false)
    }
  }

  const handleReindex = async () => {
    setReindexing(true)
    try {
      const res = await apiJson<{
        reindexed: number
        failed: number
        remaining: number
        next_cursor_id?: number | null
      }>('/api/ops-memory/reindex', {
        method: 'POST',
        body: JSON.stringify({
          batch_size: 50,
          after_id: reindexCursor,
        }),
      })
      setReindexCursor(res.remaining > 0 ? (res.next_cursor_id ?? null) : null)
      toast.success(
        t('settingsOpsMemory.reindexedToast', {
          reindexed: res.reindexed,
          remaining: res.remaining,
          failed: res.failed,
        })
      )
      await loadAll()
    } catch (err) {
      toast.error(formatApiError(err, t, 'settingsOpsMemory.reindexFailed'))
    } finally {
      setReindexing(false)
    }
  }

  const handleSearch = async () => {
    const q = searchQuery.trim()
    if (!q) {
      setSearchHits(null)
      return
    }
    setSearching(true)
    try {
      const res = await apiJson<{ hits: OpsMemorySearchHit[] }>(
        '/api/ops-memory/search',
        {
          method: 'POST',
          body: JSON.stringify({ query: q, limit: 10 }),
        }
      )
      setSearchHits(res.hits)
    } catch (err) {
      toast.error(formatApiError(err, t, 'settingsOpsMemory.searchFailed'))
    } finally {
      setSearching(false)
    }
  }

  const handleRecord = async () => {
    if (!newTitle.trim() || !newContent.trim()) {
      toast.error(t('settingsOpsMemory.titleContentRequired'))
      return
    }
    setRecording(true)
    try {
      await apiJson<OpsMemoryItem>('/api/ops-memory', {
        method: 'POST',
        body: JSON.stringify({
          category: newCategory,
          title: newTitle.trim(),
          content: newContent.trim(),
        }),
      })
      setNewTitle('')
      setNewContent('')
      setSearchHits(null)
      toast.success(t('settingsOpsMemory.recordedToast'))
      await loadAll()
    } catch (err) {
      toast.error(formatApiError(err, t, 'settingsOpsMemory.recordFailed'))
    } finally {
      setRecording(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await apiJson<void>(`/api/ops-memory/${id}`, { method: 'DELETE' })
      toast.success(t('settingsOpsMemory.deletedToast'))
      setSearchHits((prev) =>
        prev ? prev.filter((hit) => hit.memory.id !== id) : null
      )
      await loadAll()
    } catch (err) {
      toast.error(formatApiError(err, t, 'settingsOpsMemory.deleteFailed'))
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    )
  }

  if (loadError) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Alert variant="destructive">
            <ShieldAlert className="h-4 w-4" />
            <AlertTitle>{t('settingsOpsMemory.errorTitle')}</AlertTitle>
            <AlertDescription>
              {formatApiError(loadError, t, 'settingsOpsMemory.loadFailed')}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <Brain className="h-4 w-4" />
              {t('settingsOpsMemory.cardTitle')}
            </CardTitle>
            <CardDescription>
              {t('settingsOpsMemory.cardDescPrefix')}
              <code className="text-xs">webcasa_memory_search</code> /{' '}
              <code className="text-xs">webcasa_memory_record</code>
              {t('settingsOpsMemory.cardDescSuffix')}
            </CardDescription>
          </div>
          {capability ? (
            <Badge variant="secondary">
              {capability.active_embedding_space}
            </Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {capability ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-xs">
            <div className="space-y-0.5">
              <div className="font-medium">
                {t('settingsOpsMemory.modePrefix')}
                <span className="font-mono">{capability.mode}</span> ·{' '}
                {t('settingsOpsMemory.storedCount', {
                  count: capability.total_memories,
                })}
              </div>
              {capability.out_of_space_memories > 0 ? (
                <p className="text-muted-foreground">
                  {t('settingsOpsMemory.outOfSpace', {
                    count: capability.out_of_space_memories,
                  })}
                </p>
              ) : (
                <p className="text-muted-foreground">
                  {t('settingsOpsMemory.allInSpace')}
                </p>
              )}
            </div>
            {settings ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={reindexing}
                onClick={() => void handleReindex()}
              >
                <RefreshCw
                  className={`mr-1.5 h-3.5 w-3.5 ${reindexing ? 'animate-spin' : ''}`}
                />
                {t('settingsOpsMemory.reindexButton')}
              </Button>
            ) : null}
          </div>
        ) : null}

        {settings ? (
          <div className="space-y-4 rounded-lg border p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <Label
                  htmlFor="ops-memory-external-enabled"
                  className="text-sm"
                >
                  {t('settingsOpsMemory.externalLabel')}
                </Label>
                <p className="text-xs text-muted-foreground max-w-prose">
                  {t('settingsOpsMemory.externalDesc')}
                </p>
              </div>
              <Switch
                id="ops-memory-external-enabled"
                checked={externalEnabled}
                onCheckedChange={setExternalEnabled}
              />
            </div>

            {externalEnabled ? (
              <div className="space-y-3 pt-1">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="ops-memory-base-url" className="text-xs">
                      {t('settingsOpsMemory.baseUrlLabel')}
                    </Label>
                    <Input
                      id="ops-memory-base-url"
                      placeholder="https://api.openai.com/v1"
                      value={baseUrl}
                      onChange={(e) => setBaseUrl(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ops-memory-model" className="text-xs">
                      {t('settingsOpsMemory.modelLabel')}
                    </Label>
                    <Input
                      id="ops-memory-model"
                      placeholder="text-embedding-3-small"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ops-memory-api-key" className="text-xs">
                    {settings.has_api_key
                      ? t('settingsOpsMemory.apiKeyLabelSaved')
                      : t('settingsOpsMemory.apiKeyLabelNew')}
                  </Label>
                  <Input
                    id="ops-memory-api-key"
                    type="password"
                    autoComplete="off"
                    placeholder={settings.has_api_key ? '••••••••' : 'sk-...'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                  />
                </div>
                <div className="flex items-start gap-2 rounded-md bg-muted/40 p-3">
                  <Checkbox
                    id="ops-memory-consent"
                    checked={consentChecked}
                    onCheckedChange={(checked) =>
                      setConsentChecked(checked === true)
                    }
                  />
                  <Label
                    htmlFor="ops-memory-consent"
                    className="text-xs leading-relaxed font-normal cursor-pointer"
                  >
                    {t('settingsOpsMemory.consentLabel')}
                  </Label>
                </div>
              </div>
            ) : null}

            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                disabled={savingSettings}
                onClick={() => void handleSaveSettings()}
              >
                {t('settingsOpsMemory.saveSettings')}
              </Button>
            </div>
          </div>
        ) : null}

        <div className="space-y-3 rounded-lg border p-4">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-sm">
              {t('settingsOpsMemory.searchAndRecordLabel')}
            </Label>
          </div>
          <div className="flex gap-2">
            <Input
              placeholder={t('settingsOpsMemory.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSearch()
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={searching}
              onClick={() => void handleSearch()}
            >
              <Search className="mr-1.5 h-3.5 w-3.5" />
              {t('common.search')}
            </Button>
          </div>

          {searchHits ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {t('settingsOpsMemory.searchResultsCount', {
                    count: searchHits.length,
                  })}
                </span>
                <button
                  type="button"
                  className="underline"
                  onClick={() => setSearchHits(null)}
                >
                  {t('settingsOpsMemory.clearSearch')}
                </button>
              </div>
              {searchHits.map((hit) => (
                <div
                  key={hit.memory.id}
                  className="rounded-md border p-3 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge variant="outline">{hit.memory.category}</Badge>
                      <span className="font-medium truncate">
                        {hit.memory.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="secondary">
                        {hit.match_mode} ({hit.score.toFixed(2)})
                      </Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={t('settingsOpsMemory.deleteMemoryAria', {
                          title: hit.memory.title,
                        })}
                        onClick={() => void handleDelete(hit.memory.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <p className="text-muted-foreground whitespace-pre-wrap break-words">
                    {hit.memory.content}
                  </p>
                </div>
              ))}
            </div>
          ) : memories.length > 0 ? (
            <div className="space-y-2">
              <div className="text-xs text-muted-foreground">
                {t('settingsOpsMemory.recentMemories', {
                  count: memories.length,
                })}
              </div>
              {memories.map((item) => (
                <div
                  key={item.id}
                  className="rounded-md border p-3 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge variant="outline">{item.category}</Badge>
                      <span className="font-medium truncate">{item.title}</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={t('settingsOpsMemory.deleteMemoryAria', {
                        title: item.title,
                      })}
                      onClick={() => void handleDelete(item.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <p className="text-muted-foreground whitespace-pre-wrap break-words">
                    {item.content}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {t('settingsOpsMemory.emptyMemories')}
            </p>
          )}

          <div className="space-y-2 border-t pt-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <Input
                className="sm:col-span-2"
                placeholder={t('settingsOpsMemory.titlePlaceholder')}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
              <Input
                placeholder={t('settingsOpsMemory.categoryPlaceholder')}
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
              />
            </div>
            <Textarea
              rows={2}
              placeholder={t('settingsOpsMemory.contentPlaceholder')}
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
            />
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                disabled={recording}
                onClick={() => void handleRecord()}
              >
                {t('settingsOpsMemory.recordButton')}
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
