// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

'use client'

import {
  S3EndpointPreviewLine,
  S3PathStyleField,
} from '@/components/backups/S3EndpointHints'
import { createS3SourceMutation } from '@/api/client/@tanstack/react-query.gen'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { testS3ConnectionPreview } from '@/lib/s3-sources'
import { returnToFromSearch } from '@/lib/safe-return-to'
import { PageHeader } from '@/components/layout/PageContainer'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, PlugZap, Plus, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { useI18n } from '@/i18n'

interface NewS3Source {
  name: string
  bucket_name: string
  region: string
  access_key_id: string
  secret_key: string
  endpoint?: string
  force_path_style?: boolean
}

export function CreateS3Source() {
  const { t } = useI18n()
  usePageTitle(t('s3Create.pageTitle'))
  const navigate = useNavigate()
  // `?returnTo=` brings the operator back to the page that sent them here
  // (for example a database's Backups card) on save or cancel.
  const [searchParams] = useSearchParams()
  const returnTo = returnToFromSearch(searchParams) ?? '/backups'
  const [formData, setFormData] = useState<Partial<NewS3Source>>({
    force_path_style: false,
  })

  const createMutation = useMutation({
    ...createS3SourceMutation(),
    meta: {
      errorTitle: t('s3Create.createErrorTitle'),
    },
    onSuccess: () => {
      toast.success(t('s3Create.createdToast'))
      navigate(returnTo)
    },
  })

  const testConnectionMutation = useMutation({
    mutationFn: testS3ConnectionPreview,
    meta: { errorTitle: t('s3Create.testErrorTitle') },
    onSuccess: (result) => {
      if (result.ok) {
        toast.success(result.message || t('s3Create.testSuccessToast'))
      } else {
        toast.error(result.message || t('s3Create.testFailedToast'))
      }
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const handleTestConnection = () => {
    if (testConnectionMutation.isPending || createMutation.isPending) return

    const name = formData.name?.trim()
    const bucket_name = formData.bucket_name?.trim()
    const region = formData.region?.trim()
    const access_key_id = formData.access_key_id?.trim()
    const secret_key = formData.secret_key?.trim()

    if (!name || !bucket_name || !region || !access_key_id || !secret_key) {
      toast.error(t('s3Create.fillRequiredToTest'))
      return
    }
    testConnectionMutation.mutate({
      name,
      bucket_name,
      bucket_path: '/',
      region,
      access_key_id,
      secret_key,
      endpoint: formData.endpoint?.trim() || undefined,
      force_path_style: formData.force_path_style ?? undefined,
    })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (createMutation.isPending || testConnectionMutation.isPending) return

    const name = formData.name?.trim()
    const bucket_name = formData.bucket_name?.trim()
    const region = formData.region?.trim()
    const access_key_id = formData.access_key_id?.trim()
    const secret_key = formData.secret_key?.trim()

    if (!name || !bucket_name || !region || !access_key_id || !secret_key) {
      toast.error(t('s3Create.fillRequired'))
      return
    }

    createMutation.mutate({
      body: {
        ...(formData as NewS3Source),
        name,
        bucket_name,
        region,
        access_key_id,
        secret_key,
        endpoint: formData.endpoint?.trim() || undefined,
        bucket_path: '/',
      },
    })
  }

  const isFormValid =
    Boolean(formData.name?.trim()) &&
    Boolean(formData.bucket_name?.trim()) &&
    Boolean(formData.region?.trim()) &&
    Boolean(formData.access_key_id?.trim()) &&
    Boolean(formData.secret_key?.trim())

  return (
    <div className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex items-start gap-2">
        <Link
          to={returnTo}
          aria-label={t('common.back')}
          className="mt-2 flex items-center text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <PageHeader
          className="min-w-0 flex-1"
          title={t('s3Create.title')}
          description={t('s3Create.description')}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            {t('s3Create.cardTitle')}
          </CardTitle>
          <CardDescription>{t('s3Create.cardDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-1 md:col-span-2">
                <h2 className="font-medium">{t('s3Create.storageHeading')}</h2>
                <p className="text-sm text-muted-foreground">
                  {t('s3Create.storageDescription')}
                </p>
              </div>
              <div className="grid gap-2 md:col-span-2">
                <Label htmlFor="name">{t('s3Create.sourceNameLabel')}</Label>
                <Input
                  id="name"
                  placeholder={t('s3Create.sourceNamePlaceholder')}
                  value={formData.name || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="bucket">{t('s3Create.bucketNameLabel')}</Label>
                <Input
                  id="bucket"
                  placeholder={t('s3Create.bucketNamePlaceholder')}
                  value={formData.bucket_name || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, bucket_name: e.target.value })
                  }
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="region">{t('s3Create.regionLabel')}</Label>
                <Input
                  id="region"
                  placeholder="us-east-1"
                  value={formData.region || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, region: e.target.value })
                  }
                  required
                />
              </div>

              <div className="grid gap-2 md:col-span-2">
                <Label
                  htmlFor="endpoint"
                  className="flex items-baseline justify-between"
                >
                  <span>{t('s3Create.endpointLabel')}</span>
                  <span className="text-xs text-muted-foreground">
                    {t('s3Create.endpointOptional')}
                  </span>
                </Label>
                <Input
                  id="endpoint"
                  placeholder="http://rustfs.example.com:9000"
                  value={formData.endpoint || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, endpoint: e.target.value })
                  }
                />
                <S3EndpointPreviewLine endpoint={formData.endpoint} />
              </div>

              <div className="grid gap-2 md:col-span-2">
                <S3PathStyleField
                  id="forcePathStyle"
                  endpoint={formData.endpoint}
                  checked={formData.force_path_style || false}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, force_path_style: checked })
                  }
                />
              </div>

              <div className="space-y-1 border-t pt-5 md:col-span-2">
                <h2 className="font-medium">
                  {t('s3Create.credentialsHeading')}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {t('s3Create.credentialsDescription')}
                </p>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="accessKeyId">
                  {t('s3Create.accessKeyLabel')}
                </Label>
                <Input
                  id="accessKeyId"
                  type="password"
                  placeholder="AKIAXXXXXXXXXXXXXXXX"
                  value={formData.access_key_id || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, access_key_id: e.target.value })
                  }
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="secretKey">
                  {t('s3Create.secretKeyLabel')}
                </Label>
                <Input
                  id="secretKey"
                  type="password"
                  placeholder={t('s3Create.secretKeyPlaceholder')}
                  value={formData.secret_key || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, secret_key: e.target.value })
                  }
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate(returnTo)}
                disabled={
                  createMutation.isPending || testConnectionMutation.isPending
                }
              >
                {t('common.cancel')}
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleTestConnection}
                  disabled={
                    !isFormValid ||
                    testConnectionMutation.isPending ||
                    createMutation.isPending
                  }
                >
                  {testConnectionMutation.isPending ? (
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <PlugZap className="mr-2 h-4 w-4" />
                  )}
                  {testConnectionMutation.isPending
                    ? t('s3Create.testing')
                    : t('s3Create.testConnection')}
                </Button>
                <Button
                  type="submit"
                  disabled={
                    createMutation.isPending ||
                    testConnectionMutation.isPending ||
                    !isFormValid
                  }
                >
                  {createMutation.isPending
                    ? t('s3Create.creating')
                    : t('s3Create.submit')}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
