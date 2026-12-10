// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  getEnvironments,
  getProjectDeliverySettings,
  updateProjectDeliverySettings,
} from '@/api/client'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n, type TranslateFn } from '@/i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { type FieldPath, useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { deliveryError, requireDeliveryData } from './delivery-errors'
import {
  deliveryProfilePickerQueryKey,
  deliveryProfileQueryKey,
  fetchDeliveryProfile,
  fetchDeliveryProfilePicker,
  includeDeliveryProfile,
  isDeliveryProfileListTruncated,
  overridesForProviderChoice,
  unlistedOverrideProfileIds,
  type DeliveryProfileOption,
} from './delivery-queries'
import {
  DeliveryProfileLimitNote,
  DeliveryProfileSelect,
} from './DeliveryProfileSelect'
import { DeliveryProviderChoice } from './DeliveryProviderChoice'
import type { DeliveryProviderChoiceValue } from './DeliveryProviderChoice'

function createDefaultsSchema(t: TranslateFn) {
  const invalidSelection = t(
    'domainDelivery.projectSettings.validation.invalidSelection'
  )
  return z.object({
    project: z.string({ error: invalidSelection }),
    environments: z.record(z.string(), z.string({ error: invalidSelection })),
  })
}

type DefaultsForm = z.infer<ReturnType<typeof createDefaultsSchema>>

function collectClientErrorPaths(
  errors: Record<string, unknown>,
  prefix = ''
): string[] {
  const paths: string[] = []
  for (const [key, value] of Object.entries(errors)) {
    if (!value || typeof value !== 'object') continue
    const path = prefix ? `${prefix}.${key}` : key
    if (
      'type' in value &&
      typeof (value as { type?: unknown }).type === 'string'
    ) {
      const errType = (value as { type: string }).type
      if (errType !== 'server' && errType !== 'manual') {
        paths.push(path)
      }
    } else {
      paths.push(
        ...collectClientErrorPaths(value as Record<string, unknown>, path)
      )
    }
  }
  return paths
}

export function ProjectDeliverySettings({ projectId }: { projectId: number }) {
  const { t, locale, formatNumber } = useI18n()
  const client = useQueryClient()
  const profiles = useQuery({
    queryKey: deliveryProfilePickerQueryKey,
    queryFn: fetchDeliveryProfilePicker,
  })
  const environments = useQuery({
    queryKey: ['delivery-environments', projectId],
    queryFn: async () =>
      requireDeliveryData(
        await getEnvironments({ path: { project_id: projectId } }),
        t
      ),
  })
  const settings = useQuery({
    queryKey: ['delivery-settings', projectId],
    queryFn: async () =>
      requireDeliveryData(
        await getProjectDeliverySettings({ path: { project_id: projectId } }),
        t
      ),
  })
  const resolver = useMemo(() => zodResolver(createDefaultsSchema(t)), [t])
  const form = useForm<DefaultsForm>({
    resolver,
    defaultValues: { project: '', environments: {} },
  })
  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    const clientErrorFields = collectClientErrorPaths(
      form.formState.errors as Record<string, unknown>
    )
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields as Array<FieldPath<DefaultsForm>>)
    }
  }, [locale, form])
  const hasMultipleEnvironments = (environments.data?.length ?? 0) > 1
  const overrideCount =
    environments.data?.filter((environment) =>
      settings.data?.environment_overrides.some(
        (override) =>
          override.environment_id === environment.id &&
          override.profile_id != null
      )
    ).length ?? 0
  useEffect(() => {
    if (settings.data && environments.data)
      form.reset({
        project:
          settings.data.default_profile_id == null
            ? ''
            : String(settings.data.default_profile_id),
        environments: Object.fromEntries(
          environments.data.map((environment) => {
            const profileId = settings.data.environment_overrides.find(
              (row) => row.environment_id === environment.id
            )?.profile_id
            return [
              `env_${environment.id}`,
              profileId == null ? '' : String(profileId),
            ]
          })
        ),
      })
  }, [settings.data, environments.data, form])
  const save = useMutation({
    mutationFn: async (values: DefaultsForm) =>
      requireDeliveryData(
        await updateProjectDeliverySettings({
          path: { project_id: projectId },
          body: {
            default_profile_id: values.project ? Number(values.project) : null,
            environment_overrides: (environments.data ?? []).map(
              (environment) => ({
                environment_id: environment.id,
                profile_id:
                  hasMultipleEnvironments &&
                  values.environments[`env_${environment.id}`]
                    ? Number(values.environments[`env_${environment.id}`])
                    : null,
              })
            ),
          },
        }),
        t
      ),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['delivery-settings', projectId] })
      toast.success(t('domainDelivery.projectSettings.toastSaved'))
    },
  })
  // Overrides can use profiles outside the first page by name. Load those by
  // ID, so the pickers can name them and a provider switch knows their kind.
  const overrideProfiles = useQueries({
    queries: unlistedOverrideProfileIds(
      settings.data?.environment_overrides ?? [],
      profiles.data?.items ?? []
    ).map((profileId) => ({
      queryKey: deliveryProfileQueryKey(profileId),
      queryFn: () => fetchDeliveryProfile(profileId),
    })),
  })
  // The first page of profiles by name, plus the project default and the
  // override profiles that fall outside that page.
  const profileOptions = [
    settings.data?.effective_default_profile,
    ...overrideProfiles.map((query) => query.data),
  ].reduce<DeliveryProfileOption[]>(
    (options, extra) => includeDeliveryProfile(options, extra),
    profiles.data?.items ?? []
  )
  const profilesTruncated =
    profiles.data !== undefined && isDeliveryProfileListTruncated(profiles.data)
  const cloudflareProfile = profileOptions.find(
    (profile) => profile.provider_kind === 'cloudflare'
  )
  const bunnyProfile = profileOptions.find(
    (profile) => profile.provider_kind === 'bunny'
  )
  const selectedProvider: DeliveryProviderChoiceValue =
    settings.data?.effective_default_profile?.provider_kind === 'cloudflare'
      ? 'cloudflare'
      : settings.data?.effective_default_profile?.provider_kind === 'bunny'
        ? 'bunny'
        : 'none'
  const setProvider = useMutation({
    mutationFn: async (selected: DeliveryProviderChoiceValue) => {
      const chosenProfile =
        selected === 'cloudflare'
          ? cloudflareProfile
          : selected === 'bunny'
            ? bunnyProfile
            : undefined
      if (selected !== 'none' && !chosenProfile) {
        const provider = selected === 'cloudflare' ? 'Cloudflare' : 'Bunny'
        throw new Error(
          t('domainDelivery.projectSettings.errorMissingProfile', { provider })
        )
      }
      const environmentOverrides = overridesForProviderChoice(
        settings.data?.environment_overrides ?? [],
        selected,
        hasMultipleEnvironments,
        (profileId) =>
          profileOptions.find((profile) => profile.id === profileId)
            ?.provider_kind
      )
      // Never clear an override without knowing whether it pins a CDN.
      if ('unknownProfileId' in environmentOverrides)
        throw new Error(
          t('domainDelivery.projectSettings.errorUnknownOverrideProfile', {
            id: environmentOverrides.unknownProfileId,
          })
        )
      return requireDeliveryData(
        await updateProjectDeliverySettings({
          path: { project_id: projectId },
          body: {
            default_profile_id: chosenProfile?.id ?? null,
            environment_overrides: environmentOverrides.overrides,
          },
        }),
        t
      )
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['delivery-settings', projectId] })
      toast.success(t('domainDelivery.projectSettings.toastProviderUpdated'))
    },
    onError: (error: Error) => toast.error(deliveryError(error, t)),
  })
  const chooseProvider = (selected: DeliveryProviderChoiceValue) => {
    if (selected === selectedProvider) return
    const candidates =
      selected === 'none'
        ? []
        : profileOptions.filter((profile) => profile.provider_kind === selected)
    if (candidates.length > 1 || (profilesTruncated && candidates.length > 0)) {
      // Never guess between profiles of the same provider: the user picks
      // the exact one in the Project default field below. A partial list
      // may hide more of them, so it is never taken as the only one.
      const provider = selected === 'cloudflare' ? 'Cloudflare' : 'Bunny'
      toast.info(
        profilesTruncated
          ? t('domainDelivery.projectSettings.toastMultipleTruncated', {
              provider,
            })
          : t('domainDelivery.projectSettings.toastMultipleCandidates', {
              count: formatNumber(candidates.length),
              provider,
            })
      )
      form.setFocus('project')
      return
    }
    setProvider.mutate(selected)
  }
  const pending =
    profiles.isPending || environments.isPending || settings.isPending
  const error = profiles.error ?? environments.error ?? settings.error
  return (
    <section
      className="space-y-5 border-b pb-6"
      aria-labelledby="delivery-defaults-title"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h3 id="delivery-defaults-title" className="font-semibold">
            {t('domainDelivery.projectSettings.title')}
          </h3>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {t('domainDelivery.projectSettings.description')}
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/delivery-profiles">
            {t('domainDelivery.projectSettings.manageProfiles')}
          </Link>
        </Button>
      </div>
      <div className="space-y-3">
        <div>
          <p className="font-medium">
            {t('domainDelivery.projectSettings.providerTitle')}
          </p>
          <p className="text-sm text-muted-foreground">
            {t('domainDelivery.projectSettings.providerDescription')}
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <Link className="text-sm underline" to="/dns-providers">
              {t('domainDelivery.projectSettings.manageDnsProviders')}
            </Link>
            {!cloudflareProfile && (
              <Link className="text-sm underline" to="/delivery-profiles">
                {t('domainDelivery.projectSettings.createCloudflareProfile')}
              </Link>
            )}
            {!bunnyProfile && (
              <Link className="text-sm underline" to="/delivery-profiles">
                {t('domainDelivery.projectSettings.createBunnyProfile')}
              </Link>
            )}
          </div>
        </div>
        <DeliveryProviderChoice
          value={selectedProvider}
          onChange={chooseProvider}
          cloudflareConfigured={!!cloudflareProfile}
          bunnyConfigured={!!bunnyProfile}
          disabled={pending || !!error || setProvider.isPending}
        />
        <DeliveryProfileLimitNote listing={profiles.data} />
      </div>
      {pending ? (
        <Skeleton className="h-24 w-full" />
      ) : error ? (
        <Alert variant="destructive">
          <AlertDescription>
            {deliveryError(error, t)}{' '}
            <Button
              variant="link"
              onClick={() => {
                profiles.refetch()
                environments.refetch()
                settings.refetch()
              }}
            >
              {t('common.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : profileOptions.length === 0 ? (
        <div className="bg-muted/40 p-4 text-sm">
          {t('domainDelivery.projectSettings.emptyProfiles')}{' '}
          <Link
            className="font-medium underline underline-offset-4"
            to="/delivery-profiles"
          >
            {t('domainDelivery.projectSettings.setupProfileLink')}
          </Link>
        </div>
      ) : (
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit((values) => save.mutate(values))}
            className="space-y-4 border-t pt-5"
          >
            <FormField
              control={form.control}
              name="project"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('domainDelivery.projectSettings.projectDefaultLabel')}
                  </FormLabel>
                  <FormControl>
                    <DeliveryProfileSelect
                      profiles={profileOptions}
                      value={field.value}
                      onChange={field.onChange}
                      inheritLabel={t(
                        'domainDelivery.projectSettings.noManagedDefault'
                      )}
                      disabled={save.isPending}
                      triggerRef={field.ref}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {hasMultipleEnvironments && (
              <Collapsible className="group border-t pt-5">
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="flex w-full items-start justify-between gap-4 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="space-y-1">
                      <span className="block font-medium">
                        {t('domainDelivery.projectSettings.envOverridesTitle')}
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        {t(
                          'domainDelivery.projectSettings.envOverridesDescription'
                        )}
                        {overrideCount > 0 &&
                          ` ${t(
                            'domainDelivery.projectSettings.envOverridesConfigured',
                            { count: formatNumber(overrideCount) }
                          )}`}
                      </span>
                    </span>
                    <ChevronDown className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="pt-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {environments.data?.map((environment) => (
                      <FormField
                        key={environment.id}
                        control={form.control}
                        name={`environments.env_${environment.id}`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{environment.name}</FormLabel>
                            <FormControl>
                              <DeliveryProfileSelect
                                profiles={profileOptions}
                                value={field.value ?? ''}
                                onChange={field.onChange}
                                inheritLabel={t(
                                  'domainDelivery.projectSettings.inheritProjectDefault'
                                )}
                                disabled={save.isPending}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            )}
            {save.isError && (
              <Alert variant="destructive">
                <AlertDescription>
                  {deliveryError(save.error, t)}
                </AlertDescription>
              </Alert>
            )}
            <Button
              type="submit"
              variant="outline"
              disabled={save.isPending || !form.formState.isDirty}
            >
              {save.isPending
                ? t('domainDelivery.projectSettings.saving')
                : t('domainDelivery.projectSettings.saveDefaults')}
            </Button>
          </form>
        </Form>
      )}
    </section>
  )
}
