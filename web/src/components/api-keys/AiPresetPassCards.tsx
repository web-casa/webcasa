// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Eye, Rocket, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { getProjectsOptions } from '@/api/client/@tanstack/react-query.gen'
import { invalidateApiKeyQueries } from '@/lib/api-key-queries'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n } from '@/i18n'

type AiTokenPreset =
  'readonly_troubleshoot' | 'project_deploy' | 'security_audit'

interface CreatedPresetResponse {
  id: number
  name: string
  api_key: string
  expires_at: string | null
  project_id: number | null
}

async function mintPresetPass(payload: {
  preset: AiTokenPreset
  project_id?: number
}): Promise<CreatedPresetResponse> {
  const res = await fetch('/api/api-keys/presets', {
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
  return (await res.json()) as CreatedPresetResponse
}

export function AiPresetPassCards() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [selectedProjectId, setSelectedProjectId] = useState<string>('')
  const [mintedKey, setMintedKey] = useState<CreatedPresetResponse | null>(null)

  const projectsQuery = useQuery({
    ...getProjectsOptions({ query: { page: 1, per_page: 100 } }),
  })
  const projects = projectsQuery.data?.projects ?? []

  const mintMutation = useMutation({
    mutationFn: mintPresetPass,
    onSuccess: (created) => {
      setMintedKey(created)
      invalidateApiKeyQueries(queryClient)
    },
    onError: (err: Error) => {
      toast.error(err.message || t('apiKeys.presets.mintFailed'))
    },
  })

  const handleMint = (preset: AiTokenPreset) => {
    if (preset === 'project_deploy') {
      const pid = Number(selectedProjectId)
      if (!pid || Number.isNaN(pid)) {
        toast.error(t('apiKeys.presets.selectProjectFirst'))
        return
      }
      mintMutation.mutate({ preset, project_id: pid })
      return
    }
    mintMutation.mutate({ preset })
  }

  const handleCopy = async () => {
    if (!mintedKey) return
    await navigator.clipboard.writeText(mintedKey.api_key)
    toast.success(t('apiKeys.presets.copied'))
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t('apiKeys.presets.title')}
          </CardTitle>
          <CardDescription>{t('apiKeys.presets.subtitle')}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 grid-cols-1 md:grid-cols-3">
          {/* Read-Only Troubleshoot */}
          <div className="flex flex-col justify-between gap-3 rounded-lg border p-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <Eye className="h-4 w-4 text-sky-500" />
                  {t('apiKeys.presets.readonly.title')}
                </span>
                <Badge variant="secondary">2h</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {t('apiKeys.presets.readonly.desc')}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={mintMutation.isPending}
              onClick={() => handleMint('readonly_troubleshoot')}
            >
              {mintMutation.isPending
                ? t('apiKeys.presets.minting')
                : t('apiKeys.presets.mintBtn')}
            </Button>
          </div>

          {/* Single-Project Deploy */}
          <div className="flex flex-col justify-between gap-3 rounded-lg border p-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <Rocket className="h-4 w-4 text-emerald-500" />
                  {t('apiKeys.presets.deploy.title')}
                </span>
                <Badge variant="secondary">2h</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {t('apiKeys.presets.deploy.desc')}
              </p>
              <Select
                value={selectedProjectId}
                onValueChange={setSelectedProjectId}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue
                    placeholder={t('apiKeys.presets.projectPlaceholder')}
                  />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name} (#{p.id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={mintMutation.isPending || !selectedProjectId}
              onClick={() => handleMint('project_deploy')}
            >
              {mintMutation.isPending
                ? t('apiKeys.presets.minting')
                : t('apiKeys.presets.mintBtn')}
            </Button>
          </div>

          {/* Security & PQC Audit */}
          <div className="flex flex-col justify-between gap-3 rounded-lg border p-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <ShieldCheck className="h-4 w-4 text-amber-500" />
                  {t('apiKeys.presets.audit.title')}
                </span>
                <Badge variant="secondary">4h</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {t('apiKeys.presets.audit.desc')}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={mintMutation.isPending}
              onClick={() => handleMint('security_audit')}
            >
              {mintMutation.isPending
                ? t('apiKeys.presets.minting')
                : t('apiKeys.presets.mintBtn')}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={mintedKey !== null}
        onOpenChange={(open) => {
          if (!open) setMintedKey(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('apiKeys.presets.createdTitle')}</DialogTitle>
            <DialogDescription>
              {t('apiKeys.presets.createdHint')}
            </DialogDescription>
          </DialogHeader>
          {mintedKey && (
            <div className="space-y-3">
              <div className="rounded-md bg-muted p-3 font-mono text-xs break-all select-all">
                {mintedKey.api_key}
              </div>
              <div className="flex justify-end">
                <Button size="sm" variant="outline" onClick={handleCopy}>
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  {t('apiKeys.presets.copyBtn')}
                </Button>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setMintedKey(null)}>
              {t('apiKeys.presets.closeBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
