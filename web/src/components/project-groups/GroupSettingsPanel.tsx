// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod/v4'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Boxes,
  FolderGit2,
  FolderPen,
  GitBranch,
  Settings2,
  Trash2,
  Waypoints,
  type LucideIcon,
} from 'lucide-react'
import {
  deleteProjectGroupMutation,
  listConnectionsOptions,
  listGitProvidersOptions,
  listGroupEnvVarsOptions,
  removeProjectFromGroupMutation,
  updateProjectGroupMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { ProjectGroupResponse } from '@/api/client'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/PageContainer'
import { SaveRow } from '@temps-sdk/ds'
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
import { Textarea } from '@/components/ui/textarea'
import { SettingsSection } from '@/components/ui/settings-section'
import { SectionNavLayout } from '@/components/layout/SectionNavLayout'
import { useI18n, type TranslateFn, type TranslationKey } from '@/i18n'
import { getErrorMessage } from '@/utils/errorHandling'
import { groupHref, groupSettingsHref, serviceCount } from '@/lib/terminology'
import { useInvalidateGroups } from './useProjectGroups'
import { DisconnectRepositoryDialog } from './DisconnectRepositoryDialog'
import { GroupRoutesSettings } from './GroupRoutesSettings'
import { ServicePresetIcon } from './ServicePresetIcon'
import { ProviderLogo } from '@/components/git/ProviderLogo'
import { ServiceIcon } from '@/components/project/ServiceIcon'
import { formatProjectPresetLabel } from '@/components/dashboard/project-card-data'

type SettingsPage = 'general' | 'repository' | 'routes' | 'services'

/** Same shape as a service's settings: a page per concern, beside a nav. */
const SETTINGS_PAGE_DEFS: {
  key: SettingsPage
  titleKey: TranslationKey
  icon: LucideIcon
}[] = [
  { key: 'general', titleKey: 'groupSettings.nav.general', icon: Settings2 },
  {
    key: 'repository',
    titleKey: 'groupSettings.nav.repository',
    icon: FolderGit2,
  },
  { key: 'routes', titleKey: 'groupSettings.nav.routes', icon: Waypoints },
  { key: 'services', titleKey: 'groupSettings.nav.services', icon: Boxes },
]

interface GroupSettingsPanelProps {
  group: ProjectGroupResponse
  /** Opens the dialog that connects or changes the project's repository. */
  onConnectRepository: () => void
}

export function GroupSettingsPanel({
  group,
  onConnectRepository,
}: GroupSettingsPanelProps) {
  const { locale, t, tPlural } = useI18n()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const settingsPages = useMemo(
    () =>
      SETTINGS_PAGE_DEFS.map((p) => ({
        key: p.key,
        title: t(p.titleKey),
        icon: p.icon,
      })),
    [t]
  )
  const requested = searchParams.get('section')
  const page: SettingsPage =
    settingsPages.find((p) => p.key === requested)?.key ?? 'general'
  const invalidate = useInvalidateGroups()
  const [removing, setRemoving] = useState<{ id: number; name: string } | null>(
    null
  )
  const [confirmDelete, setConfirmDelete] = useState(false)

  const vars = useQuery({
    ...listGroupEnvVarsOptions({ path: { group_id: group.id } }),
    retry: false,
  })
  const varCount = vars.data?.length ?? 0

  const remove = useMutation({
    ...removeProjectFromGroupMutation(),
    meta: { errorTitle: t('groupSettings.removeService.errorTitle') },
  })
  const destroy = useMutation({
    ...deleteProjectGroupMutation(),
    meta: { errorTitle: t('groupSettings.deleteGroup.errorTitle') },
  })

  const removeService = async () => {
    if (!removing) return
    try {
      await remove.mutateAsync({
        path: { group_id: group.id, project_id: removing.id },
      })
      await invalidate()
      toast.success(
        t('groupSettings.removeService.toastSuccess', { name: removing.name })
      )
    } catch {
      // The app-wide mutation handler already toasts this failure.
    } finally {
      setRemoving(null)
    }
  }

  const deleteGroup = async () => {
    try {
      await destroy.mutateAsync({ path: { group_id: group.id } })
      await invalidate()
      toast.success(
        t('groupSettings.deleteGroup.toastSuccess', { name: group.name })
      )
      navigate('/projects')
    } catch {
      // The app-wide mutation handler already toasts this failure.
      setConfirmDelete(false)
    }
  }

  // Follows the server's values (a save, another tab, a refetch): a new set
  // of them remounts the form, discarding unsaved edits.
  const identity = (
    <GroupIdentityForm
      key={[group.name, group.slug, group.description ?? ''].join('\u0000')}
      group={group}
    />
  )

  const sentenceSep = locale === 'zh-CN' ? '' : ' '
  const deleteConsequences = [
    group.projects.length > 0
      ? t('groupSettings.deleteGroup.consequencesServices', {
          serviceCount: serviceCount(group.projects.length, t, locale),
        })
      : '',
    varCount > 0
      ? tPlural(
          varCount,
          'groupSettings.deleteGroup.consequencesVars.one',
          'groupSettings.deleteGroup.consequencesVars.other'
        )
      : t('groupSettings.deleteGroup.consequencesNoVars'),
  ]
    .filter(Boolean)
    .join(sentenceSep)

  const deleteSummary = [
    group.projects.length > 0
      ? t('groupSettings.deleteGroup.summaryServices', {
          serviceCount: serviceCount(group.projects.length, t, locale),
        })
      : t('groupSettings.deleteGroup.summaryNoServices'),
    varCount > 0
      ? tPlural(
          varCount,
          'groupSettings.deleteGroup.summaryVars.one',
          'groupSettings.deleteGroup.summaryVars.other'
        )
      : '',
  ]
    .filter(Boolean)
    .join(sentenceSep)

  const deletion = (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{deleteSummary}</p>
      <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
        {t('groupSettings.deleteGroup.button')}
      </Button>
    </div>
  )

  const services = (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {t('groupSettings.services.description')}
      </p>
      {group.projects.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('groupSettings.services.empty')}
        </p>
      ) : (
        <div className="divide-y rounded-lg border">
          {group.projects.map((p) => (
            <div key={p.id} className="flex items-center gap-3 px-3 py-2">
              <ServiceIcon service={p} size="sm" />
              <Link
                to={`/projects/${p.slug}`}
                className="min-w-0 flex-1 truncate text-sm font-medium hover:underline"
              >
                {p.name}
              </Link>
              <span className="hidden shrink-0 items-center gap-1.5 text-xs text-muted-foreground sm:flex">
                <ServicePresetIcon
                  preset={p.preset}
                  className="size-4 rounded"
                />
                {formatProjectPresetLabel(p.preset, t)}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRemoving({ id: p.id, name: p.name })}
              >
                {t('groupSettings.services.removeButton')}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )

  const content: Record<SettingsPage, ReactNode> = {
    general: (
      <>
        <SettingsSection
          title={t('groupSettings.sections.identity')}
          icon={FolderPen}
          defaultOpen
        >
          {identity}
        </SettingsSection>
        <SettingsSection
          title={t('groupSettings.deleteGroup.button')}
          icon={Trash2}
        >
          {deletion}
        </SettingsSection>
      </>
    ),
    repository: (
      <SettingsSection
        title={t('groupSettings.sections.repository')}
        icon={FolderGit2}
        defaultOpen
      >
        <RepositorySettings group={group} onConnect={onConnectRepository} />
      </SettingsSection>
    ),
    routes: (
      <SettingsSection
        title={t('groupSettings.nav.routes')}
        icon={Waypoints}
        defaultOpen
      >
        <GroupRoutesSettings group={group} />
      </SettingsSection>
    ),
    services: (
      <SettingsSection
        title={t('groupSettings.sections.servicesCount', {
          count: group.projects.length,
        })}
        icon={Boxes}
        defaultOpen
      >
        {services}
      </SettingsSection>
    ),
  }

  return (
    <SectionNavLayout
      title={t('nav.settings')}
      links={settingsPages.map((p) => ({
        key: p.key,
        title: p.title,
        icon: p.icon,
        to: { search: `?section=${p.key}` },
        active: p.key === page,
      }))}
    >
      <div className="min-w-0 space-y-4">
        <PageHeader title={settingsPages.find((p) => p.key === page)?.title} />
        {/* Keyed so each page opens with its own sections' default state. */}
        <div key={page} className="space-y-4">
          {content[page]}
        </div>
      </div>

      <ConfirmDeleteDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null)
        }}
        resourceType={t('groupSettings.removeService.resourceType')}
        resourceName={removing?.name ?? ''}
        verb={t('groupSettings.services.removeButton')}
        confirmLabel={t('groupSettings.removeService.confirmLabel')}
        consequences={t('groupSettings.removeService.consequences', {
          groupName: group.name,
        })}
        irreversible={false}
        isPending={remove.isPending}
        onConfirm={() => void removeService()}
      />

      <ConfirmDeleteDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        resourceType={t('groupSettings.deleteGroup.resourceType')}
        resourceName={group.name}
        consequences={deleteConsequences}
        isPending={destroy.isPending}
        onConfirm={() => void deleteGroup()}
      />
    </SectionNavLayout>
  )
}

function createIdentitySchema(t: TranslateFn) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t('groupSettings.identity.validation.nameRequired')),
    slug: z
      .string()
      .trim()
      .min(1, t('groupSettings.identity.validation.slugRequired')),
    description: z.string().trim(),
  })
}

type IdentityValues = z.infer<ReturnType<typeof createIdentitySchema>>

/** Name, address and description of the project. */
function GroupIdentityForm({ group }: { group: ProjectGroupResponse }) {
  const { locale, t } = useI18n()
  const navigate = useNavigate()
  const invalidate = useInvalidateGroups()
  const update = useMutation({ ...updateProjectGroupMutation() })

  const resolver = useMemo(() => zodResolver(createIdentitySchema(t)), [t])

  const form = useForm<IdentityValues>({
    resolver,
    defaultValues: {
      name: group.name,
      slug: group.slug,
      description: group.description ?? '',
    },
  })

  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    const clientErrorFields = (
      Object.entries(form.formState.errors) as Array<
        [keyof IdentityValues | 'root', { type?: string } | undefined]
      >
    )
      .filter(
        ([field, err]) =>
          field !== 'root' &&
          err &&
          err.type !== 'server' &&
          err.type !== 'manual'
      )
      .map(([field]) => field as keyof IdentityValues)
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields)
    }
  }, [locale, form])

  const [name, slug, description] = useWatch({
    control: form.control,
    name: ['name', 'slug', 'description'],
  })
  const dirty =
    name.trim() !== group.name ||
    slug.trim() !== group.slug ||
    description.trim() !== (group.description ?? '')

  const [submitError, setSubmitError] = useState<unknown>(null)

  const save = async (values: IdentityValues) => {
    setSubmitError(null)
    try {
      const updated = await update.mutateAsync({
        path: { group_id: group.id },
        body: {
          name: values.name,
          slug: values.slug,
          description: values.description,
        },
      })
      await invalidate()
      toast.success(t('groupSettings.identity.toastUpdated'))
      if (updated.slug !== group.slug) {
        navigate(groupSettingsHref(updated.slug, 'general'), {
          replace: true,
        })
      }
    } catch (err) {
      setSubmitError(err)
    }
  }

  const rootErrorMessage =
    submitError !== null
      ? getErrorMessage(
          submitError,
          t('groupSettings.identity.errorFallback'),
          t
        )
      : form.formState.errors.root?.message

  return (
    <Form {...form}>
      <form
        onSubmit={(event) => void form.handleSubmit(save)(event)}
        className="max-w-2xl space-y-4"
      >
        <p className="text-sm text-muted-foreground">
          {t('groupSettings.identity.description')}
        </p>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="group-settings-name">
                {t('projectGroups.create.nameLabel')}
              </FormLabel>
              <FormControl>
                <Input {...field} id="group-settings-name" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="slug"
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="group-settings-slug">
                {t('groupSettings.identity.slugLabel')}
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  id="group-settings-slug"
                  className="font-mono"
                  onChange={(e) => field.onChange(e.target.value.toLowerCase())}
                />
              </FormControl>
              <FormDescription className="text-xs">
                {t('groupSettings.identity.slugHint', {
                  path: groupHref(slug.trim() || group.slug),
                })}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="group-settings-description">
                {t('projectGroups.create.descriptionLabel')}
              </FormLabel>
              <FormControl>
                <Textarea {...field} id="group-settings-description" rows={2} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {rootErrorMessage && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {rootErrorMessage}
          </p>
        )}
        <SaveRow dirty={dirty} saving={update.isPending} />
      </form>
    </Form>
  )
}

/**
 * Where the project's services deploy from. Connecting, changing and
 * disconnecting live here with the rest of the configuration; the overview
 * shows how each service relates to it.
 */
function RepositorySettings({
  group,
  onConnect,
}: {
  group: ProjectGroupResponse
  onConnect: () => void
}) {
  const { locale, t } = useI18n()
  const repo = group.repository
  const [disconnecting, setDisconnecting] = useState(false)
  const connectionId = repo?.git_provider_connection_id ?? null
  const connections = useQuery({
    ...listConnectionsOptions(),
    enabled: connectionId !== null,
  })
  const providers = useQuery({
    ...listGitProvidersOptions(),
    enabled: connectionId !== null,
  })
  const connection = (connections.data?.connections ?? []).find(
    (c) => c.id === connectionId
  )
  const provider = (providers.data ?? []).find(
    (p) => p.id === connection?.provider_id
  )
  const followers = group.projects.filter((p) => p.inherits_repository).length

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {t('groupSettings.repository.description')}
      </p>
      {repo ? (
        <div className="rounded-lg border">
          <div className="flex flex-wrap items-center gap-3 px-3 py-3">
            {repo.public_provider ? (
              <ProviderLogo
                providerType={repo.public_provider}
                className="size-5 shrink-0"
              />
            ) : provider ? (
              <ProviderLogo
                providerType={provider.provider_type}
                className="size-5 shrink-0"
              />
            ) : (
              <FolderGit2
                className="size-5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-sm font-medium">
                {repo.repo_owner}/{repo.repo_name}
              </p>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <GitBranch className="size-3" aria-hidden="true" />
                <span className="font-mono">{repo.main_branch}</span>
                {repo.public_provider && (
                  <span className="truncate">
                    {t('groupSettings.repository.publicHint')}
                  </span>
                )}
                {connection && (
                  <span className="truncate">
                    {provider
                      ? t('groupSettings.repository.viaProvider', {
                          account: connection.account_name,
                          provider: provider.name,
                        })
                      : t('groupSettings.repository.viaAccount', {
                          account: connection.account_name,
                        })}
                  </span>
                )}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={onConnect}>
              {t('groupSettings.repository.changeButton')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDisconnecting(true)}
            >
              {t('groupSettings.repository.disconnectButton')}
            </Button>
          </div>
          {connectionId === null && !repo.public_provider && (
            <div
              role="alert"
              className="flex items-center gap-2 border-t bg-destructive/5 px-3 py-2 text-sm"
            >
              <AlertTriangle className="size-4 shrink-0 text-destructive" />
              <p className="flex-1">
                {t('groupSettings.repository.connectionRemoved')}
              </p>
            </div>
          )}
          <p className="border-t px-3 py-2 text-xs text-muted-foreground">
            {followers === 0
              ? t('groupSettings.repository.noFollowers')
              : t('groupSettings.repository.followersCount', {
                  followers,
                  serviceCount: serviceCount(group.projects.length, t, locale),
                })}{' '}
            <Link
              to={groupHref(group.slug)}
              className="font-medium text-foreground hover:underline"
            >
              {t('groupSettings.repository.seeEachService')}
            </Link>
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-lg border border-dashed px-4 py-4 sm:flex-row sm:items-center">
          <p className="flex-1 text-sm text-muted-foreground">
            {t('groupSettings.repository.emptyPrefix')}
            <code>apps/web</code>
            {t('groupSettings.repository.emptyAnd')}
            <code>apps/api</code>
            {t('groupSettings.repository.emptySuffix')}
          </p>
          <Button size="sm" className="shrink-0" onClick={onConnect}>
            {t('groupSettings.repository.connectButton')}
          </Button>
        </div>
      )}
      <DisconnectRepositoryDialog
        group={group}
        open={disconnecting}
        onOpenChange={setDisconnecting}
      />
    </div>
  )
}
