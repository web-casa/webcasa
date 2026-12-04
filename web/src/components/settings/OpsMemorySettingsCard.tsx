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
    let detail = `Request failed with HTTP ${res.status}`
    try {
      const problem = (await res.json()) as { detail?: string; title?: string }
      if (problem.detail) detail = problem.detail
      else if (problem.title) detail = problem.title
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(detail)
  }
  if (res.status === 204) {
    return undefined as T
  }
  return (await res.json()) as T
}

export function OpsMemorySettingsCard() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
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
  const [searchHits, setSearchHits] = useState<OpsMemorySearchHit[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState('runbook')
  const [newContent, setNewContent] = useState('')
  const [recording, setRecording] = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [cap, listResp] = await Promise.all([
        apiJson<OpsMemoryCapability>('/api/ops-memory/capability'),
        apiJson<{ items: OpsMemoryItem[] }>('/api/ops-memory?page=1&page_size=10'),
      ])
      setCapability(cap)
      setMemories(listResp.items)

      try {
        const emb = await apiJson<EmbeddingSettings>(
          '/api/ops-memory/embedding-settings'
        )
        setSettings(emb)
        setExternalEnabled(emb.enabled)
        setBaseUrl(emb.provider_base_url ?? '')
        setModel(emb.model ?? 'text-embedding-3-small')
        setConsentChecked(emb.consent_acknowledged)
      } catch {
        // Non-settings-readers still see capability and project-scoped memories.
        setSettings(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load AI ops memory')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const handleSaveSettings = async () => {
    if (externalEnabled && !consentChecked) {
      toast.error(
        'Please acknowledge outbound data transmission consent before enabling an external embedding provider.'
      )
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
      toast.success('Embedding settings saved')
      await loadAll()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update embedding settings'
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
        `Reindexed ${res.reindexed} memories (${res.remaining} remaining, ${res.failed} failed)`
      )
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reindex memories')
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
      toast.error(err instanceof Error ? err.message : 'Search failed')
    } finally {
      setSearching(false)
    }
  }

  const handleRecord = async () => {
    if (!newTitle.trim() || !newContent.trim()) {
      toast.error('Title and content are required')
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
      toast.success('Ops memory recorded into Turso vector store')
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record memory')
    } finally {
      setRecording(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await apiJson<void>(`/api/ops-memory/${id}`, { method: 'DELETE' })
      toast.success('Memory deleted')
      setSearchHits((prev) =>
        prev ? prev.filter((hit) => hit.memory.id !== id) : null
      )
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete memory')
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

  if (error) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Alert variant="destructive">
            <ShieldAlert className="h-4 w-4" />
            <AlertTitle>Unable to load AI Ops Memory</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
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
              AI Ops Memory (Turso F32_BLOB Vector Store)
            </CardTitle>
            <CardDescription>
              Embedded 384-dimension vector memory shared with MCP tools
              (<code className="text-xs">webcasa_memory_search</code> /{' '}
              <code className="text-xs">webcasa_memory_record</code>). Works
              locally out-of-the-box with zero external API calls.
            </CardDescription>
          </div>
          {capability ? (
            <Badge variant="secondary">{capability.active_embedding_space}</Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {capability ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-xs">
            <div className="space-y-0.5">
              <div className="font-medium">
                Mode: <span className="font-mono">{capability.mode}</span> ·{' '}
                {capability.total_memories} stored memories
              </div>
              {capability.out_of_space_memories > 0 ? (
                <p className="text-muted-foreground">
                  {capability.out_of_space_memories} memories belong to a
                  previous embedding space and currently use keyword fallback
                  until reindexed.
                </p>
              ) : (
                <p className="text-muted-foreground">
                  All stored memories match the active vector space.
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
                Reindex memories
              </Button>
            ) : null}
          </div>
        ) : null}

        {settings ? (
          <div className="space-y-4 rounded-lg border p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <Label htmlFor="ops-memory-external-enabled" className="text-sm">
                  Optional external OpenAI-compatible embedding provider
                </Label>
                <p className="text-xs text-muted-foreground max-w-prose">
                  Off by default. Enable only if you want higher semantic recall
                  using an external HTTPS embedding endpoint (strictly blocks
                  plain HTTP and private/loopback/metadata IPs).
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
                      HTTPS Base URL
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
                      Embedding model (384 dimensions)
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
                    API Key {settings.has_api_key ? '(encrypted key stored — leave blank to keep)' : '(stored encrypted at rest)'}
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
                    I explicitly consent to sending AI ops memory records and
                    search queries to the configured external HTTPS embedding
                    endpoint above.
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
                Save embedding settings
              </Button>
            </div>
          </div>
        ) : null}

        <div className="space-y-3 rounded-lg border p-4">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-sm">Search &amp; Record Ops Memory</Label>
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Search runbooks, incidents, server notes..."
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
              Search
            </Button>
          </div>

          {searchHits ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{searchHits.length} search results</span>
                <button
                  type="button"
                  className="underline"
                  onClick={() => setSearchHits(null)}
                >
                  Clear search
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
                        aria-label={`Delete memory ${hit.memory.title}`}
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
                Recent memories ({memories.length})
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
                      aria-label={`Delete memory ${item.title}`}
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
              No ops memories recorded yet. Add a runbook or incident note below
              or connect an MCP agent.
            </p>
          )}

          <div className="space-y-2 border-t pt-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <Input
                className="sm:col-span-2"
                placeholder="Memory title (e.g. Redis maxmemory recovery runbook)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
              <Input
                placeholder="Category (runbook, incident, server, note)"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
              />
            </div>
            <Textarea
              rows={2}
              placeholder="Operational note, remediation steps, or host context..."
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
                Record memory
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
