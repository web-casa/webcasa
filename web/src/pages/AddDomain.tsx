// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  listDnsProviders,
  listManagedDomains,
  type DnsProviderResponse,
  type ManagedDomainResponse,
} from '@/api/client'
import { createDomainMutation } from '@/api/client/@tanstack/react-query.gen'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { PageContainer, Wizard } from '@webcasa/ds'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle, Globe, Info, Shield } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { useEnterSubmit } from '@/hooks/useEnterSubmit'
import { certificateChoices } from '@/lib/reachability'

export interface DnsProviderWithZones {
  provider: Pick<
    DnsProviderResponse,
    'id' | 'name' | 'provider_type' | 'is_active'
  >
  domains: Array<
    Pick<ManagedDomainResponse, 'domain' | 'auto_manage' | 'verified'>
  >
}

/**
 * Normalize a user-supplied domain for zone matching and DNS guidance
 * (lowercased, trimmed, trailing dot removed, leading `*.` stripped).
 */
export function normalizeBaseDomain(rawDomain: string): string {
  return rawDomain.trim().toLowerCase().replace(/^\*\./, '').replace(/\.+$/, '')
}

export type DnsProviderMatch =
  | { kind: 'matched'; providerName: string }
  | { kind: 'ambiguous'; providerNames: string[] }
  | { kind: 'none' }

/**
 * Find the most specific active, non-manual DNS provider whose verified
 * auto-managed zone covers `rawDomain`. When multiple distinct providers claim
 * the exact same longest zone, returns `ambiguous` (matching backend
 * `AmbiguousManagedDomain` semantics) instead of silently picking one.
 */
export function matchAutoManagedDnsProvider(
  rawDomain: string,
  entries: DnsProviderWithZones[] | undefined
): DnsProviderMatch {
  const normalized = normalizeBaseDomain(rawDomain)
  if (!normalized || !entries || entries.length === 0) return { kind: 'none' }

  let bestZoneLen = -1
  const bestProviders = new Map<number, string>()

  for (const entry of entries) {
    if (
      !entry.provider.is_active ||
      entry.provider.provider_type === 'manual'
    ) {
      continue
    }
    for (const zoneRow of entry.domains) {
      if (!zoneRow.auto_manage || !zoneRow.verified) continue
      const zone = normalizeBaseDomain(zoneRow.domain)
      if (!zone) continue
      const matches = normalized === zone || normalized.endsWith(`.${zone}`)
      if (!matches) continue
      if (zone.length > bestZoneLen) {
        bestZoneLen = zone.length
        bestProviders.clear()
        bestProviders.set(entry.provider.id, entry.provider.name)
      } else if (zone.length === bestZoneLen) {
        bestProviders.set(entry.provider.id, entry.provider.name)
      }
    }
  }

  if (bestProviders.size === 0) return { kind: 'none' }
  const names = [...bestProviders.values()]
  if (names.length === 1) {
    return { kind: 'matched', providerName: names[0] }
  }
  return { kind: 'ambiguous', providerNames: names }
}

export interface DnsRecordGuidance {
  recordType: 'A' | 'A / CNAME' | 'TXT'
  recordName: string
  isWildcard: boolean
}

/**
 * Deterministic, honest DNS record guidance for HTTP-01 and DNS-01.
 * Never fabricates unknown IPs or unissued ACME TXT challenge tokens.
 */
export function buildDnsRecordGuidance(
  rawDomain: string,
  challengeType: string
): DnsRecordGuidance | null {
  const trimmed = rawDomain.trim().toLowerCase().replace(/\.+$/, '')
  if (!trimmed) return null
  const isWildcard = trimmed.startsWith('*.')
  const base = normalizeBaseDomain(trimmed)
  if (!base) return null

  if (challengeType === 'dns-01') {
    return {
      recordType: 'TXT',
      recordName: `_acme-challenge.${base}`,
      isWildcard,
    }
  }

  if (challengeType === 'http-01') {
    const labelCount = base.split('.').filter(Boolean).length
    return {
      recordType: labelCount <= 2 ? 'A' : 'A / CNAME',
      recordName: base,
      isWildcard,
    }
  }

  return null
}

const domainWizardSchema = z.object({
  domain: z
    .string()
    .min(1, 'Domain is required')
    .regex(
      /^(\*\.)?[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/,
      'Invalid domain format (e.g., example.com or *.example.com)'
    ),
  challengeType: z
    .string()
    .regex(/^(http-01|dns-01)$/, 'Choose how it gets HTTPS'),
})

type DomainWizardFormData = z.infer<typeof domainWizardSchema>

export function AddDomain() {
  const { setBreadcrumbs } = useBreadcrumbs()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [step, setStep] = useState<'domain' | 'challenge' | 'confirm'>('domain')

  useEffect(() => {
    setBreadcrumbs([
      { label: 'Domains', href: '/domains' },
      { label: 'Add domain' },
    ])
  }, [setBreadcrumbs])

  usePageTitle(t('addDomain.title'))

  const form = useForm<DomainWizardFormData>({
    resolver: zodResolver(domainWizardSchema),
    defaultValues: {
      domain: '',
      challengeType: 'http-01',
    },
  })

  const dnsCoverageQuery = useQuery<DnsProviderWithZones[]>({
    queryKey: ['addDomain', 'dnsProvidersCoverage'],
    queryFn: async () => {
      const providersRes = await listDnsProviders({ throwOnError: true })
      const providers = providersRes.data ?? []
      const activeAutoProviders = providers.filter(
        (p) => p.is_active && p.provider_type !== 'manual'
      )
      if (activeAutoProviders.length === 0) return []
      return Promise.all(
        activeAutoProviders.map(async (provider) => {
          const domainsRes = await listManagedDomains({
            path: { id: provider.id },
            throwOnError: true,
          })
          return {
            provider,
            domains: domainsRes.data ?? [],
          }
        })
      )
    },
    retry: false,
    staleTime: 60_000,
  })

  const http01Available: boolean | undefined = undefined

  const createDomain = useMutation({
    ...createDomainMutation(),
    meta: {
      errorTitle: 'Failed to create domain',
    },
    onSuccess: (data) => {
      toast.success(
        'Domain created successfully! Continue with SSL provisioning.'
      )
      // Navigate to domain detail page to complete the wizard
      navigate(`/domains/${data.id}`)
    },
  })

  const handleNext = () => {
    if (step === 'domain') {
      form.trigger('domain').then((valid) => {
        if (valid) {
          const domain = form.getValues('domain')
          if (domain.startsWith('*.')) {
            // Let's Encrypt issues wildcards only through DNS-01.
            form.setValue('challengeType', 'dns-01')
          }
          setStep('challenge')
        }
      })
    } else if (step === 'challenge') {
      form.trigger('challengeType').then((valid) => {
        if (valid) setStep('confirm')
      })
    }
  }

  const handleBack = () => {
    if (step === 'challenge') setStep('domain')
    else if (step === 'confirm') setStep('challenge')
  }

  const handleSubmit = async (data: DomainWizardFormData) => {
    await createDomain.mutateAsync({
      body: {
        domain: data.domain,
        challenge_type: data.challengeType,
      },
    })
  }

  const watchedValues = useWatch({ control: form.control })
  const dnsLookup: 'loading' | 'failed' | 'ready' = dnsCoverageQuery.isLoading
    ? 'loading'
    : dnsCoverageQuery.isError
      ? 'failed'
      : 'ready'
  const dnsMatch: DnsProviderMatch =
    dnsLookup === 'ready'
      ? matchAutoManagedDnsProvider(
          watchedValues.domain ?? '',
          dnsCoverageQuery.data
        )
      : { kind: 'none' }
  const dnsProviderName: string | null =
    dnsMatch.kind === 'matched' ? dnsMatch.providerName : null
  const ambiguousDnsProviders: string[] =
    dnsMatch.kind === 'ambiguous' ? dnsMatch.providerNames : []
  const dns01Writer = (
    <Dns01Writer
      lookup={dnsLookup}
      provider={dnsProviderName}
      ambiguousProviders={ambiguousDnsProviders}
      setupPath="/dns-providers"
      retrying={dnsCoverageQuery.isFetching}
      onRetry={() => void dnsCoverageQuery.refetch()}
    />
  )
  const submitting = createDomain.isPending
  const dnsGuidance = buildDnsRecordGuidance(
    watchedValues.domain ?? '',
    watchedValues.challengeType ?? ''
  )

  const handleEnterSubmit = useEnterSubmit(() => {
    if (step === 'confirm') {
      form.handleSubmit(handleSubmit)()
    } else {
      handleNext()
    }
  })

  return (
    <PageContainer width="form">
      <div onKeyDown={handleEnterSubmit}>
        <Wizard
          fullWidth
          title={t('addDomain.title')}
          currentStep={step}
          steps={[
            { id: 'domain', label: t('addDomain.step.domain') },
            { id: 'challenge', label: t('addDomain.step.challenge') },
            { id: 'confirm', label: t('addDomain.step.confirm') },
          ]}
        >
          <div>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(handleSubmit)}
                className="space-y-6"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && step !== 'confirm') {
                    e.preventDefault()
                    handleNext()
                  }
                }}
              >
                {/* Step 1: Domain */}
                {step === 'domain' && (
                  <div className="space-y-4">
                    <FormField
                      control={form.control}
                      name="domain"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            {t('addDomain.field.domainLabel')}
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder="example.com or *.example.com"
                              autoFocus
                            />
                          </FormControl>
                          <FormDescription>
                            {t('addDomain.field.domainDesc')}
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Alert>
                      <Info className="h-4 w-4" />
                      <AlertDescription>
                        {t('addDomain.alert.dnsRequired')}
                      </AlertDescription>
                    </Alert>

                    <div className="flex justify-between gap-2 border-t pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => navigate('/domains')}
                      >
                        {t('common.cancel')}
                      </Button>
                      <Button type="button" onClick={handleNext}>
                        {t('addDomain.action.next')}
                      </Button>
                    </div>
                  </div>
                )}

                {/* Step 2: Challenge Type */}
                {step === 'challenge' && (
                  <div className="space-y-4">
                    <FormField
                      control={form.control}
                      name="challengeType"
                      render={({ field }) => {
                        const isWildcard =
                          watchedValues.domain?.startsWith('*.')
                        const choices = certificateChoices({
                          coveringTunnels: 0,
                          wildcard: !!isWildcard,
                          http01Available,
                        })
                        return (
                          <FormItem className="space-y-4">
                            <FormLabel>
                              {t('addDomain.challenge.label')}
                            </FormLabel>
                            <FormDescription>
                              {isWildcard
                                ? t('addDomain.challenge.wildcardDesc')
                                : t('addDomain.challenge.defaultDesc')}
                            </FormDescription>
                            <FormControl>
                              <RadioGroup
                                onValueChange={field.onChange}
                                value={field.value}
                                className="grid gap-4"
                              >
                                {choices.showHttp01 && (
                                  <Card
                                    className={`relative cursor-pointer border-2 transition-colors ${field.value === 'http-01' ? 'border-primary' : 'border-border hover:border-primary/50'}`}
                                  >
                                    <label className="flex cursor-pointer items-start gap-4 p-4">
                                      <RadioGroupItem
                                        value="http-01"
                                        id="http-01"
                                        className="mt-1"
                                      />
                                      <div className="flex-1 space-y-2">
                                        <div className="flex items-center gap-2">
                                          <Globe className="h-5 w-5 text-primary" />
                                          <div className="font-semibold">
                                            {t(
                                              'addDomain.challenge.http01Title'
                                            )}
                                            {choices.recommended ===
                                              'http-01' &&
                                              ` ${t('addDomain.challenge.recommended')}`}
                                          </div>
                                        </div>
                                        <p className="text-sm text-muted-foreground">
                                          {t('addDomain.challenge.http01Desc')}
                                        </p>
                                        <div className="space-y-1 text-sm">
                                          <div className="flex items-center gap-2 text-green-700 dark:text-green-600">
                                            <CheckCircle className="h-4 w-4" />
                                            <span>
                                              {t(
                                                'addDomain.challenge.http01Bullet1'
                                              )}
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-2 text-green-700 dark:text-green-600">
                                            <CheckCircle className="h-4 w-4" />
                                            <span>
                                              {t(
                                                'addDomain.challenge.http01Bullet2'
                                              )}
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-2 text-green-700 dark:text-green-600">
                                            <CheckCircle className="h-4 w-4" />
                                            <span>
                                              {t(
                                                'addDomain.challenge.http01Bullet3'
                                              )}
                                            </span>
                                          </div>
                                        </div>
                                      </div>
                                    </label>
                                  </Card>
                                )}

                                <Card
                                  className={`relative cursor-pointer border-2 transition-colors ${field.value === 'dns-01' ? 'border-primary' : 'border-border hover:border-primary/50'}`}
                                >
                                  <label className="flex cursor-pointer items-start gap-4 p-4">
                                    <RadioGroupItem
                                      value="dns-01"
                                      id="dns-01"
                                      className="mt-1"
                                    />
                                    <div className="flex-1 space-y-2">
                                      <div className="flex items-center gap-2">
                                        <Shield className="h-5 w-5 text-primary" />
                                        <div className="font-semibold">
                                          {t('addDomain.challenge.dns01Title')}
                                          {choices.recommended === 'dns-01' &&
                                            ` ${t('addDomain.challenge.recommended')}`}
                                        </div>
                                      </div>
                                      <p className="text-sm text-muted-foreground">
                                        {t('addDomain.challenge.dns01Desc')}
                                      </p>
                                      <div className="space-y-1 text-sm">
                                        <div className="flex items-center gap-2 text-green-700 dark:text-green-600">
                                          <CheckCircle className="h-4 w-4" />
                                          <span>
                                            {t(
                                              'addDomain.challenge.dns01Bullet1'
                                            )}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-2 text-green-700 dark:text-green-600">
                                          <CheckCircle className="h-4 w-4" />
                                          <span>
                                            {t(
                                              'addDomain.challenge.dns01Bullet2'
                                            )}
                                          </span>
                                        </div>
                                        {dns01Writer}
                                      </div>
                                    </div>
                                  </label>
                                </Card>
                                {choices.http01Note && (
                                  <p className="text-sm text-muted-foreground">
                                    {choices.http01Note}
                                  </p>
                                )}
                              </RadioGroup>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )
                      }}
                    />

                    <div className="flex justify-between gap-2 border-t pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleBack}
                      >
                        {t('addDomain.action.back')}
                      </Button>
                      <Button type="button" onClick={handleNext}>
                        {t('addDomain.action.next')}
                      </Button>
                    </div>
                  </div>
                )}

                {/* Step 3: Confirm */}
                {step === 'confirm' && (
                  <div className="space-y-4">
                    <div className="rounded-lg bg-muted p-4 space-y-3">
                      <h3 className="font-semibold">
                        {t('addDomain.confirm.reviewTitle')}
                      </h3>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-muted-foreground">
                            {t('addDomain.confirm.domain')}
                          </span>
                          <span className="font-medium font-mono">
                            {watchedValues.domain}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-muted-foreground">
                            {t('addDomain.confirm.challengeType')}
                          </span>
                          <span className="font-medium">
                            {watchedValues.challengeType === 'http-01'
                              ? t('addDomain.confirm.http01Auto')
                              : dnsProviderName
                                ? t('addDomain.confirm.dns01Through', {
                                    provider: dnsProviderName,
                                  })
                                : dnsLookup === 'ready'
                                  ? t('addDomain.confirm.dns01Manual')
                                  : 'DNS-01'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {dnsGuidance && (
                      <div className="rounded-lg border p-4 space-y-3">
                        <div className="text-sm font-medium">
                          {t('addDomain.confirm.dnsPreviewTitle')}
                        </div>
                        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
                          <dt className="text-muted-foreground">
                            {t('addDomain.confirm.recordType')}
                          </dt>
                          <dd className="font-mono font-medium">
                            {dnsGuidance.recordType}
                          </dd>
                          <dt className="text-muted-foreground">
                            {t('addDomain.confirm.recordName')}
                          </dt>
                          <dd className="font-mono break-all">
                            {dnsGuidance.recordName}
                          </dd>
                          <dt className="text-muted-foreground">
                            {t('addDomain.confirm.recordValue')}
                          </dt>
                          <dd className="text-foreground">
                            {watchedValues.challengeType === 'http-01'
                              ? t('addDomain.confirm.http01Target')
                              : t('addDomain.confirm.dns01ValuePending')}
                          </dd>
                        </dl>
                        {watchedValues.challengeType === 'http-01' ? (
                          <p className="text-xs text-muted-foreground">
                            {t('addDomain.confirm.http01ProxyNote')}
                          </p>
                        ) : dnsLookup !== 'ready' ||
                          ambiguousDnsProviders.length > 0 ? (
                          dns01Writer
                        ) : dnsProviderName ? (
                          <p className="text-xs text-emerald-700 dark:text-emerald-400">
                            {t('addDomain.confirm.dns01AutoHint', {
                              provider: dnsProviderName,
                            })}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            {t('addDomain.confirm.dns01ManualHint')}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex justify-between gap-2 border-t pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleBack}
                      >
                        {t('addDomain.action.back')}
                      </Button>
                      <Button type="submit" disabled={submitting}>
                        {createDomain.isPending
                          ? t('addDomain.confirm.submitCreating')
                          : t('addDomain.confirm.submitCreate')}
                      </Button>
                    </div>
                  </div>
                )}
              </form>
            </Form>
          </div>
        </Wizard>
      </div>
    </PageContainer>
  )
}

/**
 * Who writes the DNS-01 TXT record: Web.Casa through a DNS provider that
 * auto-manages a verified zone for the domain, or the operator by hand.
 * While the lookup is out or has failed it says so, never "by hand".
 */
export function Dns01Writer({
  lookup,
  provider,
  ambiguousProviders = [],
  setupPath,
  retrying,
  onRetry,
}: {
  lookup: 'loading' | 'failed' | 'ready'
  provider: string | null
  ambiguousProviders?: string[]
  setupPath: string | null
  retrying: boolean
  onRetry: () => void
}) {
  const { t } = useI18n()
  if (lookup === 'loading') {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Info className="h-4 w-4" />
        <span>{t('addDomain.dns01.checking')}</span>
      </div>
    )
  }
  if (lookup === 'failed') {
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-destructive">
        <AlertTriangle className="h-4 w-4" />
        <span>{t('addDomain.dns01.checkFailed')}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7"
          disabled={retrying}
          // Inside the option's <label>, which would otherwise name it.
          aria-label="Retry the DNS provider check"
          // Enter and Space activate this button; the wizard's own Enter
          // handlers must not see them and advance instead.
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
          }}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onRetry()
          }}
        >
          {retrying ? t('common.loading') : t('common.retry')}
        </Button>
      </div>
    )
  }
  if (ambiguousProviders.length > 0) {
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-amber-700 dark:text-amber-400">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>
          {t('addDomain.dns01.ambiguous', {
            providers: ambiguousProviders.join(', '),
          })}
        </span>
        {setupPath && (
          <Link
            to={setupPath}
            className="text-primary underline underline-offset-4"
            onClick={(e) => e.stopPropagation()}
          >
            {t('addDomain.dns01.connectProvider')}
          </Link>
        )}
      </div>
    )
  }
  if (provider) {
    return (
      <div className="flex items-center gap-2 text-green-700 dark:text-green-600">
        <CheckCircle className="h-4 w-4" />
        <span>{t('addDomain.dns01.managedBy', { provider })}</span>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-yellow-700 dark:text-yellow-600">
      <Info className="h-4 w-4" />
      <span>{t('addDomain.dns01.manual')}</span>
      {setupPath && (
        <Link
          to={setupPath}
          className="text-primary underline underline-offset-4"
          onClick={(e) => e.stopPropagation()}
        >
          {t('addDomain.dns01.connectProvider')}
        </Link>
      )}
    </div>
  )
}
