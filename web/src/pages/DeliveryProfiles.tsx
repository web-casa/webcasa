// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  createDeliveryProfile,
  deleteDeliveryProfile,
  listDeliveryProfiles,
  getDeliveryCapabilities,
} from '@/api/client'
import {
  deliveryError,
  requireDeliveryData,
} from '@/components/domains/delivery-errors'
import {
  DELIVERY_PROFILES_QUERY_ROOT,
  deliveryCapabilitiesQueryKey,
  deliveryPageCount,
  deliveryProfilePickerQueryKey,
  fetchDeliveryProfilePicker,
  mayHaveDeliveryProfileOfKind,
} from '@/components/domains/delivery-queries'
import { DeliveryProviderChoice } from '@/components/domains/DeliveryProviderChoice'
import type { DeliveryProviderChoiceValue } from '@/components/domains/DeliveryProviderChoice'
import { CloudflareIcon } from '@/components/icons/DnsProviderIcons'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  getPlatformSettings,
  updatePlatformSettings,
} from '@/api/platformSettings'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { ResponsivePagination } from '@/components/ui/responsive-pagination'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { useI18n, type TranslateFn } from '@/i18n'
import { ReadFailure } from '@/components/ui/read-failure'
import { isForbiddenRead } from '@/lib/read-failure'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { Globe, Plus, Trash2 } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import { RecordLink, RecordRow } from '@temps-sdk/ds'
import { toast } from 'sonner'
import { z } from 'zod'

function createDeliveryProfileSchema(t: TranslateFn) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, t('deliveryProfiles.validation.nameRequired'))
        .max(100, t('deliveryProfiles.validation.nameMax')),
      provider_kind: z.enum(['direct', 'cloudflare', 'bunny']),
      bunny_pull_zone_id: z.string().optional(),
      bunny_api_key: z.string().optional(),
    })
    .superRefine((data, ctx) => {
      if (data.provider_kind !== 'bunny') return
      const pullZoneId = data.bunny_pull_zone_id?.trim() ?? ''
      const apiKey = data.bunny_api_key?.trim() ?? ''
      if (!pullZoneId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['bunny_pull_zone_id'],
          message: t('deliveryProfiles.validation.bunnyPullZoneRequired'),
        })
      } else if (
        !Number.isSafeInteger(Number(pullZoneId)) ||
        Number(pullZoneId) <= 0
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['bunny_pull_zone_id'],
          message: t('deliveryProfiles.validation.bunnyPullZonePositive'),
        })
      }
      if (!apiKey) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['bunny_api_key'],
          message: t('deliveryProfiles.validation.bunnyApiKeyRequired'),
        })
      }
    })
}
type ProfileForm = z.infer<ReturnType<typeof createDeliveryProfileSchema>>

const PROFILES_PAGE_SIZE = 20

export default function DeliveryProfiles() {
  const { locale, t } = useI18n()
  usePageTitle(t('deliveryProfiles.title'))
  const { setBreadcrumbs } = useBreadcrumbs()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{
    id: number
    name: string
  } | null>(null)
  const [page, setPage] = useState(1)
  const listQuery = {
    page,
    page_size: PROFILES_PAGE_SIZE,
    sort_by: 'created_at',
    sort_order: 'desc',
  }
  const profiles = useQuery({
    queryKey: [DELIVERY_PROFILES_QUERY_ROOT, 'list', listQuery],
    queryFn: async () =>
      requireDeliveryData(await listDeliveryProfiles({ query: listQuery }), t),
    // Keep the current rows on screen while the next page loads.
    placeholderData: keepPreviousData,
  })
  // Whether a profile of each kind exists anywhere, not only on the page
  // being viewed: the new-project default below depends on it.
  const profileCatalog = useQuery({
    queryKey: deliveryProfilePickerQueryKey,
    queryFn: fetchDeliveryProfilePicker,
  })
  const total = profiles.data?.total ?? 0
  const totalPages = deliveryPageCount(total, PROFILES_PAGE_SIZE)
  // Deleting the last profile on the last page leaves it past the end: move
  // to the last page that still has rows rather than showing an empty one.
  if (profiles.data && !profiles.isPlaceholderData && page > totalPages)
    setPage(totalPages)
  const rows = profiles.data?.items ?? []
  const loadingRows = profiles.isPending || (total > 0 && rows.length === 0)
  // `GET /settings` needs `settings:read`. A role without it is told so
  // below at once instead of after the request has been refused and retried.
  const canReadSettings = useIsInstanceAdmin()
  const platformSettings = useQuery({
    queryKey: ['platform-settings'],
    queryFn: getPlatformSettings,
    enabled: canReadSettings,
  })
  const saveDefault = useMutation({
    mutationFn: (provider: DeliveryProviderChoiceValue) =>
      updatePlatformSettings({
        cloudflare_new_projects: provider === 'cloudflare',
        bunny_new_projects: provider === 'bunny',
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['platform-settings'] })
      toast.success(t('deliveryProfiles.toast.defaultUpdated'))
    },
    onError: (error: Error) => toast.error(error.message),
  })
  const resolver = useMemo(
    () => zodResolver(createDeliveryProfileSchema(t)),
    [t]
  )
  const form = useForm<ProfileForm>({
    resolver,
    defaultValues: {
      name: '',
      provider_kind: 'direct',
      bunny_pull_zone_id: '',
      bunny_api_key: '',
    },
  })
  // Re-translate active client-side validation messages on locale switch
  // without overwriting backend refusal errors (`type: 'server'`) or resetting input.
  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    const clientErrorFields = (
      Object.entries(form.formState.errors) as Array<
        [keyof ProfileForm, { type?: string } | undefined]
      >
    )
      .filter(
        ([, err]) => err && err.type !== 'server' && err.type !== 'manual'
      )
      .map(([field]) => field)
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields)
    }
  }, [locale, form])
  const providerKind = useWatch({
    control: form.control,
    name: 'provider_kind',
  })
  const capabilities = useQuery({
    queryKey: deliveryCapabilitiesQueryKey,
    queryFn: async () =>
      requireDeliveryData(await getDeliveryCapabilities(), t),
  })
  const selectedCapability = capabilities.data?.find(
    (capability) => capability.provider_kind === providerKind
  )
  const cloudflareReady = Boolean(
    mayHaveDeliveryProfileOfKind(profileCatalog.data, 'cloudflare') &&
    capabilities.data?.some(
      (capability) =>
        capability.provider_kind === 'cloudflare' && capability.configured
    )
  )
  const bunnyReady = Boolean(
    mayHaveDeliveryProfileOfKind(profileCatalog.data, 'bunny') &&
    capabilities.data?.some(
      (capability) =>
        capability.provider_kind === 'bunny' && capability.configured
    )
  )
  const create = useMutation({
    mutationFn: async (body: ProfileForm) => {
      return requireDeliveryData(
        await createDeliveryProfile({
          body: {
            name: body.name,
            provider_kind: body.provider_kind,
            bunny_pull_zone_id:
              body.provider_kind === 'bunny'
                ? Number(body.bunny_pull_zone_id)
                : null,
            bunny_api_key:
              body.provider_kind === 'bunny' ? body.bunny_api_key : null,
          },
        }),
        t
      )
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: [DELIVERY_PROFILES_QUERY_ROOT] })
      // Newest first: the new profile is at the top of the first page.
      setPage(1)
      setOpen(false)
      form.reset()
      toast.success(t('deliveryProfiles.toast.created'))
    },
  })
  const remove = useMutation({
    mutationFn: async (profile_id: number) => {
      const response = await deleteDeliveryProfile({ path: { profile_id } })
      if (response.error) throw new Error(deliveryError(response.error, t))
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: [DELIVERY_PROFILES_QUERY_ROOT] })
      setDeleteTarget(null)
      toast.success(t('deliveryProfiles.toast.deleted'))
    },
  })
  useEffect(
    () => setBreadcrumbs([{ label: t('deliveryProfiles.title') }]),
    [setBreadcrumbs, t]
  )
  return (
    <PageContainer>
      <PageHeader
        title={t('deliveryProfiles.title')}
        description={t('deliveryProfiles.description')}
        actions={
          <Button
            onClick={() => {
              create.reset()
              setOpen(true)
            }}
          >
            <Plus className="mr-2 size-4" />
            {t('deliveryProfiles.action.create')}
          </Button>
        }
      />
      <div className="flex flex-col justify-between gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium">
            {t('deliveryProfiles.dnsBanner.title')}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('deliveryProfiles.dnsBanner.descPrefix')}{' '}
            <Link className="underline" to="/dns-providers/add?provider=bunny">
              {t('deliveryProfiles.dnsBanner.connectBunnyLink')}
            </Link>{' '}
            {t('deliveryProfiles.dnsBanner.descSuffix')}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/dns-providers">
            {t('deliveryProfiles.action.manageDnsProviders')}
          </Link>
        </Button>
      </div>
      <section className="space-y-4 border-b pb-6">
        <div>
          <p className="font-medium">
            {t('deliveryProfiles.defaultSection.title')}
          </p>
          <p className="text-sm text-muted-foreground">
            {t('deliveryProfiles.defaultSection.description')}
          </p>
          {(!canReadSettings || platformSettings.isError) && (
            <p className="text-sm text-muted-foreground">
              {t('deliveryProfiles.defaultSection.adminRequired')}
            </p>
          )}
          {capabilities.isError && (
            <div className="mt-2">
              <ReadFailure
                resource={t('deliveryProfiles.resource.capabilities')}
                error={capabilities.error}
                onRetry={
                  isForbiddenRead(capabilities.error)
                    ? undefined
                    : () => void capabilities.refetch()
                }
              />
            </div>
          )}
          {capabilities.isSuccess && !cloudflareReady && (
            <p className="text-sm text-muted-foreground">
              {t('deliveryProfiles.defaultSection.cloudflareNotReady')}
            </p>
          )}
          {capabilities.isSuccess && !bunnyReady && (
            <p className="text-sm text-muted-foreground">
              <Button
                type="button"
                variant="link"
                className="h-auto p-0"
                onClick={() => {
                  create.reset()
                  form.reset({
                    name: '',
                    provider_kind: 'bunny',
                    bunny_pull_zone_id: '',
                    bunny_api_key: '',
                  })
                  setOpen(true)
                }}
              >
                {t('deliveryProfiles.defaultSection.setupBunnyLink')}
              </Button>{' '}
              {t('deliveryProfiles.defaultSection.bunnyNotReadySuffix')}
            </p>
          )}
        </div>
        <DeliveryProviderChoice
          value={
            platformSettings.data?.cloudflare_new_projects
              ? 'cloudflare'
              : platformSettings.data?.bunny_new_projects
                ? 'bunny'
                : 'none'
          }
          onChange={(selected) => saveDefault.mutate(selected)}
          cloudflareConfigured={cloudflareReady}
          bunnyConfigured={bunnyReady}
          disabled={
            !canReadSettings ||
            platformSettings.isPending ||
            platformSettings.isError ||
            saveDefault.isPending
          }
        />
      </section>
      <div
        className="rounded-lg border bg-card text-card-foreground"
        aria-busy={loadingRows || profiles.isPlaceholderData}
      >
        {profiles.isError && (
          <div className={rows.length > 0 ? 'border-b p-4' : 'p-4'}>
            <Alert variant="destructive">
              <AlertDescription>
                {deliveryError(profiles.error, t)}{' '}
                <Button variant="link" onClick={() => profiles.refetch()}>
                  {t('common.retry')}
                </Button>
              </AlertDescription>
            </Alert>
          </div>
        )}
        {loadingRows ? (
          <ProfilesTable>
            <ProfileSkeletonRows />
          </ProfilesTable>
        ) : rows.length > 0 ? (
          <ProfilesTable
            bodyClassName={
              profiles.isPlaceholderData
                ? 'opacity-60 transition-opacity'
                : undefined
            }
          >
            {rows.map((profile) => (
              <RecordRow key={profile.id}>
                <TableCell>
                  <div className="flex min-w-0 items-center gap-3">
                    {profile.provider_kind === 'cloudflare' ? (
                      <CloudflareIcon className="size-5 shrink-0 text-[#f48120]" />
                    ) : profile.provider_kind === 'bunny' ? (
                      <img
                        src="/providers/bunny-official.svg"
                        alt=""
                        className="size-5 shrink-0"
                      />
                    ) : (
                      <Globe className="size-5 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <RecordLink
                        to={`/delivery-profiles/${profile.id}`}
                        aria-label={t(
                          'deliveryProfiles.table.viewDetailsAria',
                          {
                            name: profile.name,
                          }
                        )}
                      >
                        {profile.name}
                      </RecordLink>
                      <p className="text-xs text-muted-foreground sm:hidden">
                        {profile.provider_kind === 'bunny'
                          ? t('deliveryProfiles.kind.bunny')
                          : profile.provider_kind === 'cloudflare'
                            ? t('deliveryProfiles.kind.cloudflare')
                            : t('deliveryProfiles.kind.directShort')}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {profile.provider_kind === 'bunny'
                    ? t('deliveryProfiles.kind.bunny')
                    : profile.provider_kind === 'cloudflare'
                      ? t('deliveryProfiles.kind.cloudflare')
                      : t('deliveryProfiles.kind.directOrigin')}
                </TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">
                  {profile.provider_kind !== 'bunny'
                    ? t('deliveryProfiles.config.dnsPerDomain')
                    : profile.bunny_pull_zone_id == null
                      ? t('deliveryProfiles.config.pullZonePermission')
                      : t('deliveryProfiles.config.pullZoneId', {
                          id: profile.bunny_pull_zone_id,
                        })}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('deliveryProfiles.table.deleteAria', {
                      name: profile.name,
                    })}
                    onClick={() => {
                      remove.reset()
                      setDeleteTarget({ id: profile.id, name: profile.name })
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </TableCell>
              </RecordRow>
            ))}
          </ProfilesTable>
        ) : profiles.data ? (
          <EmptyState
            size="compact"
            icon={Globe}
            title={t('deliveryProfiles.empty.title')}
            description={t('deliveryProfiles.empty.description')}
            action={
              <Button onClick={() => setOpen(true)}>
                {t('deliveryProfiles.action.create')}
              </Button>
            }
          />
        ) : null}
      </div>
      {profiles.data && totalPages > 1 && (
        <ResponsivePagination
          page={page}
          pageSize={PROFILES_PAGE_SIZE}
          total={total}
          totalPages={totalPages}
          onPageChange={setPage}
          ariaLabel={t('deliveryProfiles.paginationAria')}
        />
      )}
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!create.isPending) setOpen(value)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('deliveryProfiles.dialog.title')}</DialogTitle>
            <DialogDescription>
              {t('deliveryProfiles.dialog.description')}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form
              className="space-y-5"
              onSubmit={form.handleSubmit((body) => create.mutate(body))}
            >
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('deliveryProfiles.dialog.nameLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t(
                          'deliveryProfiles.dialog.namePlaceholder'
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="provider_kind"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('deliveryProfiles.dialog.deliveryLabel')}
                    </FormLabel>
                    <FormControl>
                      <div className="grid grid-cols-3 gap-2">
                        {capabilities.data?.map((capability) => (
                          <button
                            key={capability.provider_kind}
                            type="button"
                            disabled={!capability.supported}
                            aria-pressed={
                              field.value === capability.provider_kind
                            }
                            onClick={() =>
                              field.onChange(capability.provider_kind)
                            }
                            className={`flex min-h-24 min-w-0 flex-col justify-between rounded-lg border p-3 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${field.value === capability.provider_kind ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:bg-muted'}`}
                          >
                            {capability.provider_kind === 'bunny' && (
                              <img
                                src="/providers/bunny-official.svg"
                                alt=""
                                className="size-7"
                              />
                            )}
                            {capability.provider_kind === 'cloudflare' && (
                              <>
                                <img
                                  src="/providers/cloudflare-official.png"
                                  alt=""
                                  className="h-7 w-20 object-contain object-left dark:hidden"
                                />
                                <CloudflareIcon className="hidden size-7 dark:block" />
                              </>
                            )}
                            {capability.provider_kind === 'direct' && (
                              <Globe className="size-6" aria-hidden="true" />
                            )}
                            <span className="font-medium leading-tight">
                              {capability.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {selectedCapability && (
                <div className="rounded-md bg-muted/40 p-3 text-xs text-muted-foreground">
                  <p className="font-medium text-foreground">
                    {t('deliveryProfiles.dialog.requirementsTitle', {
                      name: selectedCapability.name,
                    })}
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4">
                    {selectedCapability.requirements.map((requirement) => (
                      <li key={requirement}>{requirement}</li>
                    ))}
                  </ul>
                </div>
              )}
              {providerKind === 'bunny' && (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    {t('deliveryProfiles.dialog.bunnyDescription')}
                  </p>
                  <FormField
                    control={form.control}
                    name="bunny_pull_zone_id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('deliveryProfiles.dialog.pullZoneIdLabel')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            inputMode="numeric"
                            placeholder="12345"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="bunny_api_key"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('deliveryProfiles.dialog.bunnyApiKeyLabel')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="password"
                            autoComplete="off"
                            placeholder={t(
                              'deliveryProfiles.dialog.bunnyApiKeyPlaceholder'
                            )}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}
              {capabilities.isPending && <Skeleton className="h-24 w-full" />}
              {capabilities.isError && (
                <Alert variant="destructive">
                  <AlertDescription>
                    {deliveryError(capabilities.error, t)}{' '}
                    <Button
                      type="button"
                      variant="link"
                      onClick={() => capabilities.refetch()}
                    >
                      {t('common.retry')}
                    </Button>
                  </AlertDescription>
                </Alert>
              )}
              {capabilities.data
                ?.filter(
                  (capability) =>
                    capability.provider_kind !== 'bunny' &&
                    !capability.configured &&
                    capability.setup_path
                )
                .map((capability) => (
                  <p
                    key={capability.provider_kind}
                    className="text-sm text-muted-foreground"
                  >
                    <Link
                      className="underline"
                      to={capability.setup_path ?? '/dns-providers'}
                    >
                      {t('deliveryProfiles.dialog.setupCapabilityLink', {
                        name: capability.name,
                      })}
                    </Link>{' '}
                    {t('deliveryProfiles.dialog.setupCapabilitySuffix')}
                  </p>
                ))}
              {create.isError && (
                <Alert variant="destructive">
                  <AlertDescription>
                    {deliveryError(create.error, t)}
                  </AlertDescription>
                </Alert>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={create.isPending}
                  onClick={() => setOpen(false)}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  disabled={create.isPending || !capabilities.isSuccess}
                  type="submit"
                >
                  {create.isPending
                    ? t('deliveryProfiles.dialog.creating')
                    : t('deliveryProfiles.action.create')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        onOpenChange={(value) => {
          if (!value) setDeleteTarget(null)
        }}
        resourceType={t('deliveryProfiles.delete.resourceType')}
        resourceName={deleteTarget?.name ?? ''}
        consequences={
          <>
            {t('deliveryProfiles.delete.consequences')}
            {remove.isError ? (
              <span className="mt-2 block text-destructive">
                {deliveryError(remove.error, t)}
              </span>
            ) : null}
          </>
        }
        isPending={remove.isPending}
        onConfirm={() => {
          if (deleteTarget !== null) remove.mutate(deleteTarget.id)
        }}
      />
    </PageContainer>
  )
}

function ProfilesTable({
  children,
  bodyClassName,
}: {
  children: ReactNode
  bodyClassName?: string
}) {
  const { t } = useI18n()
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('deliveryProfiles.table.colProfile')}</TableHead>
          <TableHead className="hidden sm:table-cell">
            {t('deliveryProfiles.table.colDelivery')}
          </TableHead>
          <TableHead className="hidden md:table-cell">
            {t('deliveryProfiles.table.colConfiguration')}
          </TableHead>
          <TableHead className="w-16 text-right">
            {t('deliveryProfiles.table.colActions')}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className={bodyClassName}>{children}</TableBody>
    </Table>
  )
}

/** Placeholder rows with the same columns as a loaded profile row. */
function ProfileSkeletonRows() {
  return Array.from({ length: 3 }, (_, index) => (
    <TableRow key={index}>
      <TableCell>
        <div className="flex items-center gap-3">
          <Skeleton className="size-5 shrink-0 rounded-full" />
          <Skeleton className="h-4 w-40" />
        </div>
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        <Skeleton className="h-4 w-28" />
      </TableCell>
      <TableCell className="hidden md:table-cell">
        <Skeleton className="h-4 w-48" />
      </TableCell>
      <TableCell className="text-right">
        <Skeleton className="ml-auto size-8" />
      </TableCell>
    </TableRow>
  ))
}
