// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Copy, ShieldCheck, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useI18n } from '@/i18n'

interface DiagnosticBundleResponse {
  project_id: number
  project_name: string
  project_slug: string
  environment_name: string | null
  deployment_state: string | null
  deployment_slug: string | null
  redaction_disclaimer: string
  markdown_prompt: string
}

async function fetchDiagnosticBundle(
  projectId: number
): Promise<DiagnosticBundleResponse> {
  const res = await fetch(`/api/projects/${projectId}/diagnostic-bundle`, {
    credentials: 'include',
  })
  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try {
      const body = (await res.json()) as { detail?: string; title?: string }
      detail = body.detail || body.title || detail
    } catch {
      // keep status text
    }
    throw new Error(detail)
  }
  return (await res.json()) as DiagnosticBundleResponse
}

export function DiagnosticBundleDialog({
  projectId,
  projectName,
}: {
  projectId: number
  projectName: string
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [bundle, setBundle] = useState<DiagnosticBundleResponse | null>(null)

  const loadMutation = useMutation({
    mutationFn: () => fetchDiagnosticBundle(projectId),
    onSuccess: (data) => {
      setBundle(data)
      setOpen(true)
    },
    onError: (err: Error) => {
      toast.error(err.message || t('projects.diagnosticBundle.loadFailed'))
    },
  })

  const handleCopy = async () => {
    if (!bundle) return
    await navigator.clipboard.writeText(bundle.markdown_prompt)
    toast.success(t('projects.diagnosticBundle.copied'))
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={loadMutation.isPending}
        onClick={() => loadMutation.mutate()}
        className="h-8 gap-1.5 text-xs"
      >
        <Sparkles className="h-3.5 w-3.5 text-amber-500" />
        {loadMutation.isPending
          ? t('projects.diagnosticBundle.loading')
          : t('projects.diagnosticBundle.triggerBtn')}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              {t('projects.diagnosticBundle.dialogTitle', {
                name: projectName,
              })}
            </DialogTitle>
            <DialogDescription>
              {t('projects.diagnosticBundle.disclaimer')}
            </DialogDescription>
          </DialogHeader>

          {bundle && (
            <div className="space-y-3">
              <pre
                tabIndex={0}
                className="max-h-96 overflow-auto rounded-md border bg-muted/60 p-3 text-xs font-mono whitespace-pre-wrap break-words"
              >
                {bundle.markdown_prompt}
              </pre>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t('projects.diagnosticBundle.closeBtn')}
            </Button>
            <Button onClick={handleCopy} disabled={!bundle}>
              <Copy className="mr-1.5 h-4 w-4" />
              {t('projects.diagnosticBundle.copyBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
