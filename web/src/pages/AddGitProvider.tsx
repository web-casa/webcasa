// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/PageContainer'
import { GitProviderFlow } from '@/components/git-providers/GitProviderFlow'
import { ArrowLeft } from 'lucide-react'
import { useFeedback } from '@/hooks/useFeedback'
import { FeedbackAlert } from '@/components/ui/feedback-alert'
import { useI18n } from '@/i18n'

export function AddGitProvider() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { feedback, showSuccess, clearFeedback } = useFeedback()

  useEffect(() => {
    setBreadcrumbs([
      { label: t('gitSources.title'), href: '/git-providers' },
      { label: t('addGitProvider.breadcrumb') },
    ])
  }, [setBreadcrumbs, t])

  usePageTitle(t('addGitProvider.title'))

  const handleSuccess = () => {
    showSuccess(t('addGitProvider.successFeedback'))
    setTimeout(() => {
      navigate('/git-providers')
    }, 1500)
  }

  const handleCancel = () => {
    navigate('/git-providers')
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="flex items-start gap-4">
          <Button
            aria-label={t('common.back')}
            variant="ghost"
            size="icon"
            onClick={() => navigate('/git-providers')}
            className="shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <PageHeader
            className="min-w-0 flex-1"
            title={t('addGitProvider.title')}
            description={t('addGitProvider.description')}
          />
        </div>

        {/* Feedback Alert */}
        <FeedbackAlert feedback={feedback} onDismiss={clearFeedback} />

        <GitProviderFlow
          onSuccess={handleSuccess}
          onCancel={handleCancel}
          mode="settings"
        />
      </div>
    </div>
  )
}
