// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { ProjectSelect } from '@/components/project/ProjectSelect'
import { useQuery } from '@tanstack/react-query'
import { getEnvironmentsOptions } from '@/api/client/@tanstack/react-query.gen'
import { useState, useEffect, useMemo, useRef } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AlertCircle, Copy, Check, Shield, Key } from 'lucide-react'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import type { CreateApiKeyRequest } from '@/api/client'
import { useI18n, type TranslateFn } from '@/i18n'
import { useApiKeyPermissions } from './useApiKeyPermissions'

function createFormSchema(t: TranslateFn) {
  return z.object({
    project_id: z.number().int().positive().nullable(),
    environment_id: z.number().int().positive().nullable(),
    name: z.string().min(1, t('apiKeysModal.create.validation.nameRequired')),
    expires_at: z
      .string()
      .optional()
      .refine(
        (val) => {
          if (!val) return true
          const expirationDate = new Date(val)
          const today = new Date()
          today.setHours(0, 0, 0, 0)
          return expirationDate > today
        },
        { message: t('apiKeysModal.create.validation.expiresAfterToday') }
      ),
  })
}

type FormValues = z.infer<ReturnType<typeof createFormSchema>>

interface ApiKeyCreateModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: CreateApiKeyRequest) => void
  isPending: boolean
  newKeySecret: string | null
  onKeySecretDismiss: () => void
}

export function ApiKeyCreateModal({
  open,
  onOpenChange,
  onSubmit,
  isPending,
  newKeySecret,
  onKeySecretDismiss,
}: ApiKeyCreateModalProps) {
  const { t, tPlural, locale } = useI18n()
  const [copiedKey, setCopiedKey] = useState(false)
  const [selectedRole, setSelectedRole] = useState<string>('')
  const [selectedPermissions, setSelectedPermissions] = useState<Set<string>>(
    new Set()
  )
  const [useCustomPermissions, setUseCustomPermissions] = useState(false)

  const { data: permissionsData, isLoading: isLoadingPermissions } =
    useApiKeyPermissions()

  const resolver = useMemo(() => zodResolver(createFormSchema(t)), [t])

  const form = useForm<FormValues>({
    resolver,
    defaultValues: {
      project_id: null,
      environment_id: null,
      name: '',
      expires_at: '',
    },
  })

  const projectId = useWatch({ control: form.control, name: 'project_id' })
  const environments = useQuery({
    ...getEnvironmentsOptions({ path: { project_id: projectId ?? 0 } }),
    enabled: projectId !== null && open,
  })

  const handleCopyKey = async () => {
    if (newKeySecret) {
      await navigator.clipboard.writeText(newKeySecret)
      setCopiedKey(true)
      setTimeout(() => setCopiedKey(false), 2000)
    }
  }

  const handleFormSubmit = (values: FormValues) => {
    const data: CreateApiKeyRequest = {
      project_id: values.project_id,
      environment_id: values.environment_id,
      name: values.name,
      role_type: useCustomPermissions ? 'custom' : selectedRole,
      permissions: useCustomPermissions
        ? Array.from(selectedPermissions)
        : undefined,
      expires_at: values.expires_at
        ? new Date(values.expires_at).toISOString()
        : undefined,
    }
    onSubmit(data)
  }

  const handleClose = () => {
    if (newKeySecret) {
      onKeySecretDismiss()
    }
    form.reset()
    setSelectedRole('')
    setSelectedPermissions(new Set())
    setUseCustomPermissions(false)
    onOpenChange(false)
  }

  // Reset form when dialog opens
  useEffect(() => {
    if (open && !newKeySecret) {
      form.reset()
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedRole('')
      setSelectedPermissions(new Set())
      setUseCustomPermissions(false)
    }
  }, [open, newKeySecret, form])

  // Re-translate active client-side validation errors on live locale switch
  // without resetting form drafts, role/permission state, or server/manual errors.
  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    if (!open || newKeySecret) return
    const clientErrorFields = (
      Object.entries(form.formState.errors) as Array<
        [keyof FormValues, { type?: string } | undefined]
      >
    )
      .filter(
        ([, err]) => err && err.type !== 'server' && err.type !== 'manual'
      )
      .map(([key]) => key)
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields)
    }
  }, [locale, open, newKeySecret, form])

  const handleRoleChange = (role: string) => {
    setSelectedRole(role)
    setUseCustomPermissions(false)
    // Auto-select permissions based on role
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
  }

  // Group permissions by category
  const permissionsByCategory = permissionsData?.permissions.reduce(
    (acc, perm) => {
      if (!acc[perm.category]) {
        acc[perm.category] = []
      }
      acc[perm.category].push(perm)
      return acc
    },
    {} as Record<string, typeof permissionsData.permissions>
  )

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]">
        {newKeySecret ? (
          <>
            <DialogHeader>
              <DialogTitle>{t('apiKeysModal.create.createdTitle')}</DialogTitle>
              <DialogDescription>
                {t('apiKeysModal.create.createdDescription')}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {t('apiKeysModal.create.createdWarning')}
                </AlertDescription>
              </Alert>
              <div className="space-y-2">
                <Label htmlFor="created-api-key">
                  {t('apiKeysModal.create.yourApiKey')}
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="created-api-key"
                    aria-label={t('apiKeysModal.create.yourApiKey')}
                    value={newKeySecret}
                    readOnly
                    className="font-mono text-sm"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={t('apiKeysModal.create.copyAria')}
                    onClick={handleCopyKey}
                  >
                    {copiedKey ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleClose}>{t('common.done')}</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t('apiKeysModal.create.title')}</DialogTitle>
              <DialogDescription>
                {t('apiKeysModal.create.description')}
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleFormSubmit)}>
                <div className="space-y-4 py-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('apiKeysModal.fields.nameLabel')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder={t(
                              'apiKeysModal.create.namePlaceholder'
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
                    name="project_id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('apiKeysModal.create.deploymentScopeLabel')}
                        </FormLabel>
                        <ProjectSelect
                          ariaLabel={t('apiKeysModal.create.projectScopeAria')}
                          value={field.value}
                          allLabel={t('apiKeysModal.create.accountWideAccess')}
                          onValueChange={(id) => {
                            field.onChange(id)
                            form.setValue('environment_id', null)
                          }}
                        />
                        <p className="text-xs text-muted-foreground">
                          {t('apiKeysModal.create.deploymentScopeHelp')}
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {projectId !== null && (
                    <FormField
                      control={form.control}
                      name="environment_id"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            {t('apiKeysModal.create.environmentScopeLabel')}
                          </FormLabel>
                          <Select
                            value={
                              field.value === null ? 'all' : String(field.value)
                            }
                            onValueChange={(value) =>
                              field.onChange(
                                value === 'all' ? null : Number(value)
                              )
                            }
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue
                                  placeholder={t(
                                    'apiKeysModal.create.allEnvironmentsPlaceholder'
                                  )}
                                />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="all">
                                {t(
                                  'apiKeysModal.create.allEnvironmentsInProject'
                                )}
                              </SelectItem>
                              {environments.data?.map((env) => (
                                <SelectItem key={env.id} value={String(env.id)}>
                                  {env.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {environments.isError && (
                            <p
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {t('apiKeysModal.create.environmentsLoadError')}
                              <Button
                                type="button"
                                variant="link"
                                size="sm"
                                aria-disabled={environments.isFetching}
                                onClick={() => {
                                  if (!environments.isFetching)
                                    void environments.refetch()
                                }}
                              >
                                {t('common.retry')}
                              </Button>
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            {t('apiKeysModal.create.environmentScopeHelp')}
                          </p>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  <Tabs
                    defaultValue="role"
                    onValueChange={(v) =>
                      setUseCustomPermissions(v === 'custom')
                    }
                  >
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="role" icon={Shield}>
                        {t('apiKeysModal.create.tabPredefinedRole')}
                      </TabsTrigger>
                      <TabsTrigger value="custom" icon={Key}>
                        {t('apiKeysModal.create.tabCustomPermissions')}
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="role" className="space-y-4">
                      <div className="space-y-2">
                        <FormLabel>
                          {t('apiKeysModal.create.selectRoleLabel')}
                        </FormLabel>
                        {isLoadingPermissions ? (
                          <div className="text-sm text-muted-foreground">
                            {t('apiKeysModal.create.loadingRoles')}
                          </div>
                        ) : (
                          <Select
                            value={selectedRole}
                            onValueChange={handleRoleChange}
                          >
                            <SelectTrigger>
                              <SelectValue
                                placeholder={t(
                                  'apiKeysModal.create.selectRolePlaceholder'
                                )}
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {permissionsData?.roles.map((role) => (
                                <SelectItem key={role.name} value={role.name}>
                                  <div>
                                    <div className="font-medium">
                                      {role.name}
                                    </div>
                                    <div className="text-xs text-muted-foreground">
                                      {role.description}
                                    </div>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        {selectedRole && permissionsData && (
                          <div className="mt-2 p-3 bg-muted rounded-md">
                            <p className="text-sm font-medium mb-2">
                              {t('apiKeysModal.create.permissionsIncluded')}
                            </p>
                            <div className="text-xs text-muted-foreground space-y-1">
                              {permissionsData.roles
                                .find((r) => r.name === selectedRole)
                                ?.permissions.map((p) => (
                                  <div key={p}>• {p}</div>
                                ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </TabsContent>

                    <TabsContent value="custom" className="space-y-4">
                      <div className="space-y-2">
                        <FormLabel>
                          {t('apiKeysModal.create.selectPermissionsLabel')}
                        </FormLabel>
                        {isLoadingPermissions ? (
                          <div className="text-sm text-muted-foreground">
                            {t('apiKeysModal.create.loadingPermissions')}
                          </div>
                        ) : (
                          <ScrollArea className="h-[300px] border rounded-md p-3">
                            {permissionsByCategory &&
                              Object.entries(permissionsByCategory).map(
                                ([category, perms]) => (
                                  <div key={category} className="mb-4">
                                    <h4 className="font-medium text-sm mb-2">
                                      {category}
                                    </h4>
                                    <div className="space-y-2 ml-2">
                                      {perms.map((perm) => (
                                        <div
                                          key={perm.name}
                                          className="flex items-start space-x-2"
                                        >
                                          <Checkbox
                                            id={perm.name}
                                            checked={selectedPermissions.has(
                                              perm.name
                                            )}
                                            onCheckedChange={() =>
                                              togglePermission(perm.name)
                                            }
                                          />
                                          <div className="grid gap-1.5 leading-none">
                                            <label
                                              htmlFor={perm.name}
                                              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                            >
                                              {perm.name}
                                            </label>
                                            <p className="text-xs text-muted-foreground">
                                              {perm.description}
                                            </p>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )
                              )}
                          </ScrollArea>
                        )}
                        {selectedPermissions.size > 0 && (
                          <div className="text-xs text-muted-foreground">
                            {tPlural(
                              selectedPermissions.size,
                              'apiKeysModal.create.permissionsSelected.one',
                              'apiKeysModal.create.permissionsSelected.other'
                            )}
                          </div>
                        )}
                      </div>
                    </TabsContent>
                  </Tabs>

                  <FormField
                    control={form.control}
                    name="expires_at"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('apiKeysModal.fields.expirationLabel')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="date"
                            min={new Date().toISOString().split('T')[0]}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button
                    type="submit"
                    disabled={
                      isPending ||
                      (!useCustomPermissions && !selectedRole) ||
                      (useCustomPermissions && selectedPermissions.size === 0)
                    }
                  >
                    {isPending
                      ? t('apiKeysModal.create.creating')
                      : t('common.create')}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
