// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  type CreateApiKeyRequest,
  type CreateApiKeyResponse,
} from '@/api/client'
import { createApiKeyMutation } from '@/api/client/@tanstack/react-query.gen'
import { useApiKeyPermissions } from '@/components/api-keys/useApiKeyPermissions'
import { PageHeader } from '@/components/layout/PageContainer'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { CopyButton } from '@/components/ui/copy-button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'
import { ProjectSelect } from '@/components/project/ProjectSelect'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { getEnvironmentsOptions } from '@/api/client/@tanstack/react-query.gen'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { invalidateApiKeyQueries } from '@/lib/api-key-queries'
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  Key,
  Shield,
  ChevronRight,
  Edit,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useCurrentUserRole } from '@/hooks/useCurrentUserRole'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { sensitiveActionErrorMessage } from '@/lib/sensitiveActionProblem'
import {
  canGrantPermission,
  canGrantRole,
  permissionCeiling,
} from './api-key-ceiling'
import { earliestExpiryDate, expiryFromDateInput } from './api-key-expiry'
import { useI18n, type TranslateFn, type TranslationKey } from '@/i18n'

const API_KEY_ROLE_LABEL_KEYS = new Map<string, TranslationKey>([
  ['admin', 'apiKeyCreate.role.admin.label'],
  ['platform_admin', 'apiKeyCreate.role.platform_admin.label'],
  ['user', 'apiKeyCreate.role.user.label'],
  ['reader', 'apiKeyCreate.role.reader.label'],
  ['api_reader', 'apiKeyCreate.role.api_reader.label'],
  ['custom', 'apiKeyCreate.role.custom.label'],
  ['metrics_ingest', 'apiKeyCreate.role.metrics_ingest.label'],
])

const API_KEY_ROLE_DESC_KEYS = new Map<string, TranslationKey>([
  ['admin', 'apiKeyCreate.role.admin.desc'],
  ['platform_admin', 'apiKeyCreate.role.platform_admin.desc'],
  ['user', 'apiKeyCreate.role.user.desc'],
  ['reader', 'apiKeyCreate.role.reader.desc'],
  ['api_reader', 'apiKeyCreate.role.api_reader.desc'],
  ['custom', 'apiKeyCreate.role.custom.desc'],
  ['metrics_ingest', 'apiKeyCreate.role.metrics_ingest.desc'],
])

const API_KEY_CATEGORY_KEYS = new Map<string, TranslationKey>([
  ['projects', 'apiKeyCreate.category.projects'],
  ['deployments', 'apiKeyCreate.category.deployments'],
  ['domains', 'apiKeyCreate.category.domains'],
  ['environments', 'apiKeyCreate.category.environments'],
  ['analytics', 'apiKeyCreate.category.analytics'],
  ['users', 'apiKeyCreate.category.users'],
  ['system', 'apiKeyCreate.category.system'],
  ['secrets', 'apiKeyCreate.category.secrets'],
  ['api_keys', 'apiKeyCreate.category.api_keys'],
  ['audit', 'apiKeyCreate.category.audit'],
  ['backups', 'apiKeyCreate.category.backups'],
  ['cluster', 'apiKeyCreate.category.cluster'],
  ['services', 'apiKeyCreate.category.services'],
  ['external_services', 'apiKeyCreate.category.external_services'],
  ['notifications', 'apiKeyCreate.category.notifications'],
  ['webhooks', 'apiKeyCreate.category.webhooks'],
  ['monitoring', 'apiKeyCreate.category.monitoring'],
  ['logs', 'apiKeyCreate.category.logs'],
  ['nodes', 'apiKeyCreate.category.nodes'],
  ['dns', 'apiKeyCreate.category.dns'],
  ['teams', 'apiKeyCreate.category.teams'],
  ['general', 'apiKeyCreate.category.general'],
])

const API_KEY_PERM_DESC_KEYS = new Map<string, TranslationKey>([
  ['projects:read', 'apiKeyCreate.perm.projects:read'],
  ['projects:write', 'apiKeyCreate.perm.projects:write'],
  ['projects:delete', 'apiKeyCreate.perm.projects:delete'],
  ['projects:create', 'apiKeyCreate.perm.projects:create'],
  ['deployments:read', 'apiKeyCreate.perm.deployments:read'],
  ['deployments:write', 'apiKeyCreate.perm.deployments:write'],
  ['deployments:delete', 'apiKeyCreate.perm.deployments:delete'],
  ['deployments:create', 'apiKeyCreate.perm.deployments:create'],
  ['domains:read', 'apiKeyCreate.perm.domains:read'],
  ['domains:write', 'apiKeyCreate.perm.domains:write'],
  ['domains:delete', 'apiKeyCreate.perm.domains:delete'],
  ['domains:create', 'apiKeyCreate.perm.domains:create'],
  ['environments:read', 'apiKeyCreate.perm.environments:read'],
  ['environments:write', 'apiKeyCreate.perm.environments:write'],
  ['environments:delete', 'apiKeyCreate.perm.environments:delete'],
  ['environments:create', 'apiKeyCreate.perm.environments:create'],
  ['analytics:read', 'apiKeyCreate.perm.analytics:read'],
  ['analytics:write', 'apiKeyCreate.perm.analytics:write'],
  ['users:read', 'apiKeyCreate.perm.users:read'],
  ['users:write', 'apiKeyCreate.perm.users:write'],
  ['users:delete', 'apiKeyCreate.perm.users:delete'],
  ['users:create', 'apiKeyCreate.perm.users:create'],
  ['system:admin', 'apiKeyCreate.perm.system:admin'],
  ['system:read', 'apiKeyCreate.perm.system:read'],
  ['secrets:read', 'apiKeyCreate.perm.secrets:read'],
  ['api_keys:read', 'apiKeyCreate.perm.api_keys:read'],
  ['api_keys:write', 'apiKeyCreate.perm.api_keys:write'],
  ['api_keys:delete', 'apiKeyCreate.perm.api_keys:delete'],
  ['api_keys:create', 'apiKeyCreate.perm.api_keys:create'],
  ['audit:read', 'apiKeyCreate.perm.audit:read'],
  ['backups:read', 'apiKeyCreate.perm.backups:read'],
  ['backups:write', 'apiKeyCreate.perm.backups:write'],
  ['backups:delete', 'apiKeyCreate.perm.backups:delete'],
  ['backups:create', 'apiKeyCreate.perm.backups:create'],
  ['cluster:ca_rotate', 'apiKeyCreate.perm.cluster:ca_rotate'],
])

function localizeRoleLabel(
  name: string,
  locale: string,
  t: TranslateFn
): string {
  if (locale === 'en') return name
  const key = API_KEY_ROLE_LABEL_KEYS.get(name.trim().toLowerCase())
  return key ? t(key) : name
}

function localizeRoleDescription(
  name: string,
  fallback: string,
  locale: string,
  t: TranslateFn
): string {
  if (locale === 'en' && fallback) return fallback
  const key = API_KEY_ROLE_DESC_KEYS.get(name.trim().toLowerCase())
  return key ? t(key) : fallback
}

function localizePermissionCategory(
  category: string,
  locale: string,
  t: TranslateFn
): string {
  if (locale === 'en') return category
  const key = API_KEY_CATEGORY_KEYS.get(category.trim().toLowerCase())
  return key ? t(key) : category
}

function localizePermissionDescription(
  name: string,
  fallback: string,
  locale: string,
  t: TranslateFn
): string {
  if (locale === 'en' && fallback) return fallback
  const key = API_KEY_PERM_DESC_KEYS.get(name.trim().toLowerCase())
  return key ? t(key) : fallback
}

export default function ApiKeyCreate() {
  const { t, locale } = useI18n()
  usePageTitle(t('apiKeyCreate.pageTitle'))
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedReturnTo = searchParams.get('returnTo')
  const returnTo =
    requestedReturnTo?.startsWith('/') && !requestedReturnTo.startsWith('//')
      ? requestedReturnTo
      : '/settings/keys'
  const isHarnessSetup = returnTo === '/setup/ai'
  const [step, setStep] = useState(1)
  const [keyName, setKeyName] = useState(searchParams.get('name') ?? '')
  const [projectId, setProjectId] = useState<number | null>(null)
  const [environmentId, setEnvironmentId] = useState<number | null>(null)
  const environments = useQuery({
    ...getEnvironmentsOptions({ path: { project_id: projectId ?? 0 } }),
    enabled: projectId !== null,
  })
  const [expiresAt, setExpiresAt] = useState('')
  const [requestedRole, setSelectedRole] = useState<string>(
    searchParams.get('role') ?? ''
  )
  const [selectedPermissions, setSelectedPermissions] = useState<Set<string>>(
    new Set()
  )
  const [useCustomPermissions, setUseCustomPermissions] = useState(false)
  // The created key as the server stored it. The success summary reads from
  // this, never from the form: the form stays editable while the request is in
  // flight, so it may no longer describe the key that was created.
  const [createdKey, setCreatedKey] = useState<CreateApiKeyResponse | null>(
    null
  )
  const newKeySecret = createdKey?.api_key ?? null
  const [openCategories, setOpenCategories] = useState<Set<string>>(new Set())
  const isSubmittingRef = useRef(false)
  const resultHeadingRef = useRef<HTMLDivElement | null>(null)

  // The form unmounts when the key is created, which would drop keyboard focus
  // onto <body>. Move it to the result so the one-time secret is announced and
  // reachable without searching the page.
  useEffect(() => {
    if (newKeySecret) resultHeadingRef.current?.focus()
  }, [newKeySecret])

  const { data: permissionsData, isLoading: isLoadingPermissions } =
    useApiKeyPermissions()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const userRole = useCurrentUserRole()
  const ceiling = permissionCeiling(permissionsData?.roles, userRole)

  // A `?role=` link can preselect a role this user may not grant; treat it as
  // unselected instead of letting the wizard run to a refusal on the last step.
  const requestedRoleInfo = permissionsData?.roles.find(
    (r) => r.name === requestedRole
  )
  const selectedRole =
    requestedRoleInfo && !canGrantRole(requestedRoleInfo, ceiling)
      ? ''
      : requestedRole

  const queryClient = useQueryClient()
  const createMutation = useMutation({
    ...createApiKeyMutation(),
    meta: {
      errorTitle: t('apiKeyCreate.createErrorTitle'),
    },
    onSuccess: (response) => {
      setCreatedKey(response)
      void invalidateApiKeyQueries(queryClient)
      setStep(4) // Show success step
      toast.success(t('apiKeyCreate.createdToast'))
    },
    onError: (error, variables) => {
      if (
        handleSensitiveActionError(error, () =>
          createMutation.mutate(variables)
        )
      ) {
        return
      }
      toast.error(
        sensitiveActionErrorMessage(error, t('apiKeyCreate.createErrorTitle'))
      )
    },
  })

  const handleRoleSelect = (role: string) => {
    const info = permissionsData?.roles.find((r) => r.name === role)
    if (info && !canGrantRole(info, ceiling)) return
    setSelectedRole(role)
    setUseCustomPermissions(false)
    const selectedRoleInfo = permissionsData?.roles.find((r) => r.name === role)
    if (selectedRoleInfo?.permissions) {
      setSelectedPermissions(new Set(selectedRoleInfo.permissions))
    }
  }

  const togglePermission = (permission: string) => {
    const newPermissions = new Set(selectedPermissions)
    if (newPermissions.has(permission)) {
      newPermissions.delete(permission)
    } else {
      newPermissions.add(permission)
    }
    setSelectedPermissions(newPermissions)
    setUseCustomPermissions(true)
    setSelectedRole('')
  }

  const toggleCategory = (category: string) => {
    const newOpenCategories = new Set(openCategories)
    if (newOpenCategories.has(category)) {
      newOpenCategories.delete(category)
    } else {
      newOpenCategories.add(category)
    }
    setOpenCategories(newOpenCategories)
  }

  const toggleCategoryPermissions = (categoryPermissions: any[]) => {
    const categoryPermissionNames = categoryPermissions.map((p) => p.name)
    const allSelected = categoryPermissionNames.every((name) =>
      selectedPermissions.has(name)
    )

    const newPermissions = new Set(selectedPermissions)

    if (allSelected) {
      // Deselect all permissions in this category
      categoryPermissionNames.forEach((name) => newPermissions.delete(name))
    } else {
      // Select all permissions in this category
      categoryPermissionNames.forEach((name) => newPermissions.add(name))
    }

    setSelectedPermissions(newPermissions)
    setUseCustomPermissions(true)
    setSelectedRole('')
  }

  const handleSubmit = () => {
    const trimmedName = keyName.trim()
    if (!trimmedName || isSubmittingRef.current || createMutation.isPending) {
      return
    }
    if (expiresAt && expiresAt < earliestExpiryDate()) {
      toast.error(t('apiKeyCreate.invalidExpiryTitle'), {
        description: t('apiKeyCreate.invalidExpiryDescription'),
      })
      return
    }
    // A role chosen before the catalogue arrived can turn out to be one this
    // user may not grant. Go back to choosing instead of sending an empty role.
    if (!useCustomPermissions && !selectedRole) {
      setStep(2)
      return
    }
    isSubmittingRef.current = true

    const data: CreateApiKeyRequest = {
      name: trimmedName,
      project_id: projectId,
      environment_id: projectId === null ? null : environmentId,
      role_type: useCustomPermissions ? 'custom' : selectedRole,
      permissions: useCustomPermissions
        ? Array.from(selectedPermissions)
        : undefined,
      expires_at: expiryFromDateInput(expiresAt) ?? undefined,
    }
    createMutation.mutate(
      {
        body: data,
      },
      {
        onSettled: () => {
          isSubmittingRef.current = false
        },
      }
    )
  }

  const canProceed = () => {
    if (step === 1) return keyName.trim().length > 0
    if (step === 2)
      // Not before the catalogue is known: a role preselected from the link is
      // only checked against the user's own permissions once it has loaded.
      return (
        !isLoadingPermissions &&
        (selectedRole || (useCustomPermissions && selectedPermissions.size > 0))
      )
    return true
  }

  // Group permissions by category
  const permissionsByCategory = permissionsData?.permissions.reduce(
    (acc, perm) => {
      if (!canGrantPermission(perm.name, ceiling)) return acc
      if (!acc[perm.category]) {
        acc[perm.category] = []
      }
      acc[perm.category].push(perm)
      return acc
    },
    {} as Record<string, typeof permissionsData.permissions>
  )

  if (newKeySecret) {
    return (
      <div className="w-full min-w-0 space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <CardTitle
                  ref={resultHeadingRef}
                  tabIndex={-1}
                  className="text-2xl focus-visible:outline-none"
                >
                  {t('apiKeyCreate.createdCardTitle')}
                </CardTitle>
                <CardDescription>
                  {t('apiKeyCreate.createdCardDescription')}
                </CardDescription>
              </div>
              <div className="rounded-full bg-green-100 dark:bg-green-900/20 p-3">
                <Check className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {t('apiKeyCreate.copyWarning')}
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label>{t('apiKeyCreate.yourKeyLabel')}</Label>
              <div className="flex gap-2">
                <Input
                  aria-label={t('apiKeyCreate.yourKeyLabel')}
                  value={newKeySecret}
                  readOnly
                  className="font-mono text-sm"
                />
                <CopyButton
                  value={newKeySecret}
                  variant="outline"
                  size="icon"
                  label={t('apiKeyCreate.copyKeyLabel')}
                />
              </div>
            </div>

            <div className="space-y-4 p-4 bg-muted rounded-lg">
              <div className="text-sm">
                <strong>{t('apiKeyCreate.summaryName')}</strong>{' '}
                {createdKey?.name}
              </div>
              <div className="text-sm">
                <strong>{t('apiKeyCreate.summaryScope')}</strong>{' '}
                {apiKeyScopeLabel(
                  createdKey?.project_id ?? null,
                  createdKey?.environment_id ?? null,
                  t
                )}
              </div>
              <div className="text-sm">
                <strong>{t('apiKeyCreate.summaryAccessLevel')}</strong>{' '}
                {createdKey?.role_type === 'custom'
                  ? (createdKey.permissions?.length ?? 0) === 1
                    ? t('apiKeyCreate.summaryCustomPermissionsOne', {
                        count: createdKey.permissions?.length ?? 0,
                      })
                    : t('apiKeyCreate.summaryCustomPermissionsOther', {
                        count: createdKey.permissions?.length ?? 0,
                      })
                  : createdKey?.role_type}
              </div>
              {createdKey?.expires_at && (
                <div className="text-sm">
                  <strong>{t('apiKeyCreate.summaryExpires')}</strong>{' '}
                  {new Date(createdKey.expires_at).toLocaleDateString()}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3">
              {createdKey && (
                <Button
                  variant="outline"
                  onClick={() => navigate(`/settings/keys/${createdKey.id}`)}
                >
                  <Edit className="mr-2 h-4 w-4" />
                  {t('apiKeyCreate.editPermissions')}
                </Button>
              )}
              <Button onClick={() => navigate(returnTo)}>
                {isHarnessSetup
                  ? t('apiKeyCreate.continueHarness')
                  : t('apiKeyCreate.goToApiKeys')}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      {verificationDialog}
      <div className="flex items-start gap-4">
        <Button
          aria-label={t('common.back')}
          variant="ghost"
          size="icon"
          onClick={() => navigate(returnTo)}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <PageHeader
          className="min-w-0 flex-1"
          title={t('apiKeyCreate.title')}
          description={t('apiKeyCreate.description')}
        />
      </div>

      {isHarnessSetup && (
        <Alert className="border-primary/20 bg-primary/5">
          <Shield className="h-4 w-4" />
          <AlertDescription>{t('apiKeyCreate.harnessAlert')}</AlertDescription>
        </Alert>
      )}

      {/* Progress Steps */}
      <div className="flex items-center justify-center mb-8">
        {[
          { number: 1, name: t('apiKeyCreate.stepBasicInfo') },
          { number: 2, name: t('apiKeyCreate.stepPermissions') },
          { number: 3, name: t('apiKeyCreate.stepReview') },
        ].map((s, index) => (
          <div key={s.number} className="flex items-center">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  'w-10 h-10 rounded-full flex items-center justify-center font-medium mb-2',
                  step >= s.number
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                )}
              >
                {step > s.number ? <Check className="h-5 w-5" /> : s.number}
              </div>
              <span
                className={cn(
                  'text-xs font-medium whitespace-nowrap',
                  step >= s.number ? 'text-foreground' : 'text-muted-foreground'
                )}
              >
                {s.name}
              </span>
            </div>
            {index < 2 && (
              <div
                className={cn(
                  'w-24 h-1 mx-4 mb-6',
                  step > s.number ? 'bg-primary' : 'bg-muted'
                )}
              />
            )}
          </div>
        ))}
      </div>

      {/* Step 1: Basic Information */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>{t('apiKeyCreate.basicInfoTitle')}</CardTitle>
            <CardDescription>
              {t('apiKeyCreate.basicInfoDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (canProceed()) setStep(2)
              }}
              className="space-y-6"
            >
              <div className="space-y-2">
                <Label htmlFor="name">{t('apiKeyCreate.keyNameLabel')}</Label>
                <Input
                  id="name"
                  placeholder={t('apiKeyCreate.keyNamePlaceholder')}
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  className="max-w-md"
                  autoFocus
                />
                <p className="text-sm text-muted-foreground">
                  {t('apiKeyCreate.keyNameHelp')}
                </p>
              </div>

              <div className="space-y-2">
                <Label>{t('apiKeyCreate.deploymentScopeLabel')}</Label>
                <ProjectSelect
                  ariaLabel={t('apiKeyCreate.projectScopeAria')}
                  value={projectId}
                  allLabel={t('apiKeyCreate.accountWideAccess')}
                  onValueChange={(id) => {
                    setProjectId(id)
                    setEnvironmentId(null)
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  {t('apiKeyCreate.scopeHelp')}
                </p>
              </div>
              {projectId !== null && (
                <div className="space-y-2">
                  <Label htmlFor="environment-scope">
                    {t('apiKeyCreate.environmentScopeLabel')}
                  </Label>
                  <Select
                    value={
                      environmentId === null ? 'all' : String(environmentId)
                    }
                    onValueChange={(value) =>
                      setEnvironmentId(value === 'all' ? null : Number(value))
                    }
                  >
                    <SelectTrigger id="environment-scope">
                      <SelectValue
                        placeholder={t(
                          'apiKeyCreate.allEnvironmentsPlaceholder'
                        )}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        {t('apiKeyCreate.allEnvironmentsInProject')}
                      </SelectItem>
                      {environments.data?.map((env) => (
                        <SelectItem key={env.id} value={String(env.id)}>
                          {env.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {environments.isError && (
                    <div role="alert" className="text-sm text-destructive">
                      {t('apiKeyCreate.loadEnvironmentsError')}
                      <Button
                        type="button"
                        variant="link"
                        aria-disabled={environments.isFetching}
                        onClick={() => {
                          if (!environments.isFetching)
                            void environments.refetch()
                        }}
                      >
                        {t('common.retry')}
                      </Button>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="expires">
                  <Calendar className="inline h-4 w-4 mr-2" />
                  {t('apiKeyCreate.expirationLabel')}
                </Label>
                <Input
                  id="expires"
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  // Today would mean 00:00 UTC today: a key already expired.
                  min={earliestExpiryDate()}
                  className="max-w-md"
                />
                <p className="text-sm text-muted-foreground">
                  {t('apiKeyCreate.expirationHelp')}
                </p>
              </div>

              <div className="flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate(returnTo)}
                >
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={!canProceed()}>
                  {t('apiKeyCreate.nextPermissions')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Permissions */}
      {step === 2 && (
        <div className="space-y-6">
          {/* Predefined Roles */}
          <Card>
            <CardHeader>
              <CardTitle>
                <Shield className="inline h-5 w-5 mr-2" />
                {t('apiKeyCreate.chooseAccessTitle')}
              </CardTitle>
              <CardDescription>
                {t('apiKeyCreate.chooseAccessDescription')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingPermissions ? (
                <div className="text-center py-8">
                  {t('apiKeyCreate.loadingRoles')}
                </div>
              ) : (
                <div className="grid gap-4">
                  {permissionsData?.roles.map((role) => {
                    const grantable = canGrantRole(role, ceiling)
                    return (
                      <div
                        key={role.name}
                        aria-disabled={grantable ? undefined : true}
                        className={cn(
                          'p-4 rounded-lg border-2 transition-colors',
                          !grantable && 'cursor-not-allowed opacity-60',
                          grantable && 'cursor-pointer',
                          selectedRole === role.name
                            ? 'border-primary bg-primary/5'
                            : grantable
                              ? 'border-border hover:border-primary/50'
                              : 'border-border'
                        )}
                        onClick={() => handleRoleSelect(role.name)}
                      >
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <div className="font-medium">
                              {localizeRoleLabel(role.name, locale, t)}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {localizeRoleDescription(
                                role.name,
                                role.description,
                                locale,
                                t
                              )}
                            </div>
                            {!grantable && (
                              <div className="text-sm text-muted-foreground">
                                {userRole
                                  ? t('apiKeyCreate.roleUnavailableWithRole', {
                                      role: userRole,
                                    })
                                  : t('apiKeyCreate.roleUnavailable')}
                              </div>
                            )}
                            <div className="flex flex-wrap gap-1 mt-2">
                              {role.permissions.slice(0, 5).map((p) => (
                                <Badge
                                  key={p}
                                  variant="secondary"
                                  className="text-xs"
                                >
                                  {p}
                                </Badge>
                              ))}
                              {role.permissions.length > 5 && (
                                <Badge variant="outline" className="text-xs">
                                  {t('apiKeyCreate.moreBadge', {
                                    count: role.permissions.length - 5,
                                  })}
                                </Badge>
                              )}
                            </div>
                          </div>
                          <div className="mt-1">
                            <div
                              className={cn(
                                'w-5 h-5 rounded-full border-2',
                                selectedRole === role.name
                                  ? 'border-primary bg-primary'
                                  : 'border-muted-foreground'
                              )}
                            >
                              {selectedRole === role.name && (
                                <Check className="h-3 w-3 text-primary-foreground m-auto" />
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Custom Permissions */}
          <Card>
            <CardHeader>
              <CardTitle>
                <Key className="inline h-5 w-5 mr-2" />
                {t('apiKeyCreate.customPermissionsTitle')}
              </CardTitle>
              <CardDescription>
                {t('apiKeyCreate.customPermissionsDescription')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {permissionsByCategory &&
                Object.entries(permissionsByCategory).map(
                  ([category, perms]) => {
                    const categoryPermissions = perms as any[]
                    const allSelected = categoryPermissions.every((p) =>
                      selectedPermissions.has(p.name)
                    )
                    const someSelected = categoryPermissions.some((p) =>
                      selectedPermissions.has(p.name)
                    )

                    return (
                      <Collapsible
                        key={category}
                        open={openCategories.has(category)}
                        onOpenChange={() => toggleCategory(category)}
                      >
                        <div className="border rounded-lg">
                          {/* The select-all checkbox and the expander are
                              sibling controls: a trigger that is a `div`
                              wrapping a checkbox is unreachable from the
                              keyboard and nests one control in another. */}
                          <div className="flex items-center gap-3 p-4 hover:bg-muted/50">
                            <Checkbox
                              aria-label={t(
                                'apiKeyCreate.selectAllCategoryAria',
                                {
                                  category: localizePermissionCategory(
                                    category,
                                    locale,
                                    t
                                  ),
                                }
                              )}
                              checked={allSelected}
                              ref={(ref) => {
                                if (ref) {
                                  const element = ref as any
                                  element.indeterminate =
                                    someSelected && !allSelected
                                }
                              }}
                              onCheckedChange={() => {
                                toggleCategoryPermissions(categoryPermissions)
                              }}
                            />
                            <CollapsibleTrigger asChild>
                              <button
                                type="button"
                                className="flex flex-1 items-center justify-between gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <span>
                                  <span className="block text-sm font-medium">
                                    {localizePermissionCategory(
                                      category,
                                      locale,
                                      t
                                    )}
                                  </span>
                                  <span className="block text-xs text-muted-foreground">
                                    {categoryPermissions.length === 1
                                      ? t('apiKeyCreate.permissionCountOne', {
                                          count: categoryPermissions.length,
                                        })
                                      : t('apiKeyCreate.permissionCountOther', {
                                          count: categoryPermissions.length,
                                        })}
                                    {someSelected &&
                                      t('apiKeyCreate.selectedSuffix', {
                                        count: categoryPermissions.filter((p) =>
                                          selectedPermissions.has(p.name)
                                        ).length,
                                      })}
                                  </span>
                                </span>
                                <ChevronRight
                                  aria-hidden="true"
                                  className={cn(
                                    'h-4 w-4 transition-transform',
                                    openCategories.has(category) && 'rotate-90'
                                  )}
                                />
                              </button>
                            </CollapsibleTrigger>
                          </div>
                          <CollapsibleContent>
                            <div className="border-t p-4 space-y-3">
                              {categoryPermissions.map((perm: any) => (
                                <div
                                  key={perm.name}
                                  className="flex items-start space-x-3 p-2 rounded-lg hover:bg-muted/50"
                                >
                                  <Checkbox
                                    id={perm.name}
                                    checked={selectedPermissions.has(perm.name)}
                                    onCheckedChange={() =>
                                      togglePermission(perm.name)
                                    }
                                  />
                                  <div className="flex-1">
                                    <label
                                      htmlFor={perm.name}
                                      className="text-sm font-medium leading-none cursor-pointer"
                                    >
                                      {perm.name}
                                    </label>
                                    <p className="text-xs text-muted-foreground mt-1">
                                      {localizePermissionDescription(
                                        perm.name,
                                        perm.description,
                                        locale,
                                        t
                                      )}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </CollapsibleContent>
                        </div>
                      </Collapsible>
                    )
                  }
                )}
            </CardContent>
          </Card>

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(1)}>
              {t('common.back')}
            </Button>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => navigate(returnTo)}>
                {t('common.cancel')}
              </Button>
              <Button onClick={() => setStep(3)} disabled={!canProceed()}>
                {t('apiKeyCreate.nextReview')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Review and Create */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>{t('apiKeyCreate.reviewTitle')}</CardTitle>
            <CardDescription>
              {t('apiKeyCreate.reviewDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div>
                <Label className="text-muted-foreground">
                  {t('apiKeyCreate.reviewNameLabel')}
                </Label>
                <p className="font-medium">{keyName.trim()}</p>
              </div>

              <Separator />

              <div>
                <Label className="text-muted-foreground">
                  {t('apiKeyCreate.reviewScopeLabel')}
                </Label>
                <p>{apiKeyScopeLabel(projectId, environmentId, t)}</p>
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground">
                  {t('apiKeyCreate.reviewAccessLevelLabel')}
                </Label>
                <p className="font-medium">
                  {useCustomPermissions
                    ? t('apiKeyCreate.reviewCustomPermissions')
                    : selectedRole}
                </p>
              </div>

              <Separator />

              <div>
                <Label className="text-muted-foreground">
                  {t('apiKeyCreate.reviewPermissionsLabel')}
                </Label>
                <div className="flex flex-wrap gap-1 mt-2">
                  {Array.from(selectedPermissions)
                    .slice(0, 10)
                    .map((p) => (
                      <Badge key={p} variant="secondary" className="text-xs">
                        {p}
                      </Badge>
                    ))}
                  {selectedPermissions.size > 10 && (
                    <Badge variant="outline" className="text-xs">
                      {t('apiKeyCreate.moreBadge', {
                        count: selectedPermissions.size - 10,
                      })}
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground mt-2">
                  {selectedPermissions.size === 1
                    ? t('apiKeyCreate.totalPermissionsOne', {
                        count: selectedPermissions.size,
                      })
                    : t('apiKeyCreate.totalPermissionsOther', {
                        count: selectedPermissions.size,
                      })}
                </p>
              </div>

              {expiresAt && (
                <>
                  <Separator />
                  <div>
                    <Label className="text-muted-foreground">
                      {t('apiKeyCreate.reviewExpiresLabel')}
                    </Label>
                    <p className="font-medium">
                      {new Date(expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                </>
              )}
            </div>

            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {t('apiKeyCreate.reviewSecretNotice')}
              </AlertDescription>
            </Alert>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(2)}>
                {t('common.back')}
              </Button>
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => navigate(returnTo)}>
                  {t('common.cancel')}
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={createMutation.isPending}
                >
                  {createMutation.isPending
                    ? t('apiKeyCreate.creating')
                    : t('apiKeyCreate.createSubmit')}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function apiKeyScopeLabel(
  projectId: number | null,
  environmentId: number | null,
  t: TranslateFn
): string {
  if (projectId === null) return t('apiKeyCreate.scopeAccountWide')
  const environment =
    environmentId === null
      ? t('apiKeyCreate.allEnvironmentsPlaceholder')
      : t('apiKeyCreate.scopeEnvironment', { id: environmentId })
  return t('apiKeyCreate.scopeProject', { projectId, environment })
}
