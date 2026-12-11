// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  addTeamMemberMutation,
  createUserMutation,
  getApiKeyPermissionsOptions,
  listTeamsOptions,
} from '@/api/client/@tanstack/react-query.gen'
import type { TeamRole } from '@/api/client'
import { RolePermissionDetails } from '@/components/users/RolePermissionDetails'
import { TeamFieldHint } from '@/components/users/TeamFieldHint'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { PageHeader } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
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
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { useI18n, type TranslationKey } from '@/i18n'
import { usePageTitle } from '@/hooks/usePageTitle'
import {
  PASSWORD_REQUIREMENTS,
  createPasswordSchema,
  generateCompliantPassword,
  passwordRequirementResults,
} from '@/lib/password-policy'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Check,
  Circle,
  Eye,
  EyeOff,
  Loader2,
  WandSparkles,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { reportSubmitFailure } from '@/lib/unhandled-rejections'

function createCreateUserSchema(t: (key: TranslationKey) => string) {
  return z.object({
    name: z.string().min(3, t('users.err.nameMin')),
    email: z.email(t('users.err.invalidEmail')),
    password: createPasswordSchema(t),
    role: z.enum(['user', 'admin']),
    mustChangePassword: z.boolean(),
    teamId: z.string(),
    teamRole: z.enum(['owner', 'admin', 'deployer', 'viewer']),
  })
}

type CreateUserFormData = {
  name: string
  email: string
  password: string
  role: 'user' | 'admin'
  mustChangePassword: boolean
  teamId: string
  teamRole: 'owner' | 'admin' | 'deployer' | 'viewer'
}

const ROLE_OPTIONS = [
  {
    value: 'user' as const,
    labelKey: 'createUser.role.user.label' as TranslationKey,
    descriptionKey: 'createUser.role.user.desc' as TranslationKey,
  },
  {
    value: 'admin' as const,
    labelKey: 'createUser.role.admin.label' as TranslationKey,
    descriptionKey: 'createUser.role.admin.desc' as TranslationKey,
  },
]

const TEAM_ROLE_OPTIONS: Array<{
  value: TeamRole
  labelKey: TranslationKey
  descriptionKey: TranslationKey
}> = [
  {
    value: 'viewer',
    labelKey: 'createUser.teamRole.viewer.label',
    descriptionKey: 'createUser.teamRole.viewer.desc',
  },
  {
    value: 'deployer',
    labelKey: 'createUser.teamRole.deployer.label',
    descriptionKey: 'createUser.teamRole.deployer.desc',
  },
  {
    value: 'admin',
    labelKey: 'createUser.teamRole.admin.label',
    descriptionKey: 'createUser.teamRole.admin.desc',
  },
  {
    value: 'owner',
    labelKey: 'createUser.teamRole.owner.label',
    descriptionKey: 'createUser.teamRole.owner.desc',
  },
]

export function CreateUser() {
  const { t } = useI18n()
  usePageTitle(t('createUser.title'))
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { setBreadcrumbs } = useBreadcrumbs()
  const [showPassword, setShowPassword] = useState(false)
  const [teamAssignmentFailure, setTeamAssignmentFailure] = useState<{
    userId: number
    teamId: number
    role: TeamRole
  } | null>(null)
  const pendingTeamAssignment = useRef<{
    teamId: number
    role: TeamRole
  } | null>(null)

  useEffect(() => {
    setBreadcrumbs([
      { label: t('createUser.breadcrumbUsers'), href: '/settings/users' },
      { label: t('createUser.title') },
    ])
  }, [setBreadcrumbs, t])

  const permissionsQuery = useQuery({
    ...getApiKeyPermissionsOptions({}),
  })
  const teamsQuery = useQuery(
    listTeamsOptions({ query: { page: 1, page_size: 100 } })
  )

  const teamsStatus = teamsQuery.isPending
    ? 'pending'
    : teamsQuery.isError
      ? 'error'
      : teamsQuery.data?.teams.length
        ? 'available'
        : 'empty'

  const createUserSchema = useMemo(() => createCreateUserSchema(t), [t])

  const form = useForm<CreateUserFormData>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: 'user',
      mustChangePassword: true,
      teamId: '',
      teamRole: 'viewer',
    },
  })
  useEffect(() => {
    if (form.formState.isSubmitted) void form.trigger()
  }, [t, form])

  const password = useWatch({ control: form.control, name: 'password' })
  const selectedRole = useWatch({ control: form.control, name: 'role' })
  const selectedTeamId = useWatch({ control: form.control, name: 'teamId' })
  const selectedTeamRole = useWatch({ control: form.control, name: 'teamRole' })
  const requirementResults = passwordRequirementResults(password)

  // Used right after the account is created and again on retry; either way the
  // account already exists, which is what the operator needs to know. The
  // banner below the form keeps the retry guidance on screen.
  const addTeamMember = useMutation({
    ...addTeamMemberMutation(),
    meta: {
      errorTitle: t('createUser.toast.teamAssignFailed'),
    },
  })

  const createUser = useMutation({
    ...createUserMutation(),
    meta: { errorTitle: t('createUser.toast.createFailed') },
    onSuccess: async (createdUser) => {
      const teamAssignment = pendingTeamAssignment.current
      if (teamAssignment) {
        try {
          await addTeamMember.mutateAsync({
            path: { team_id: teamAssignment.teamId },
            body: {
              user_id: createdUser.user.id,
              role: teamAssignment.role,
            },
          })
          toast.success(t('createUser.toast.createdAndAdded'))
        } catch {
          setTeamAssignmentFailure({
            userId: createdUser.user.id,
            teamId: teamAssignment.teamId,
            role: teamAssignment.role,
          })
          await queryClient.invalidateQueries({ queryKey: ['listUsers'] })
          return
        }
      } else {
        toast.success(t('createUser.toast.created'))
      }
      await queryClient.invalidateQueries({ queryKey: ['listUsers'] })
      navigate('/settings/users')
    },
  })

  const handleSubmit = async (data: CreateUserFormData) => {
    if (teamAssignmentFailure) return
    pendingTeamAssignment.current = data.teamId
      ? { teamId: Number(data.teamId), role: data.teamRole }
      : null
    try {
      await createUser.mutateAsync({
        body: {
          username: data.name,
          email: data.email,
          password: data.password,
          roles: [data.role],
          must_change_password: data.mustChangePassword,
        },
      })
    } catch (error) {
      // The mutation's error handler already shows the failure toast with the
      // server's reason. Letting the rejection reach react-hook-form's submit
      // handler would also surface it as an unhandled rejection, thrown as a
      // bare object with no message or stack.
      reportSubmitFailure(error)
    }
  }

  const retryTeamAssignment = async () => {
    if (!teamAssignmentFailure) return
    try {
      await addTeamMember.mutateAsync({
        path: { team_id: teamAssignmentFailure.teamId },
        body: {
          user_id: teamAssignmentFailure.userId,
          role: teamAssignmentFailure.role,
        },
      })
      setTeamAssignmentFailure(null)
      toast.success(t('createUser.toast.addedToTeam'))
      navigate('/settings/users')
    } catch {
      // The app-wide mutation handler already toasts this failure.
    }
  }

  const selectedRoleAvailable = permissionsQuery.data?.roles.some(
    (role) => role.name === selectedRole
  )

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Button type="button" variant="ghost" size="sm" asChild>
          <Link to="/settings/users">
            <ArrowLeft className="size-4 shrink-0" />
            {t('createUser.backToUsers')}
          </Link>
        </Button>
        <PageHeader
          title={t('createUser.title')}
          description={t('createUser.description')}
        />
      </div>

      <Form {...form}>
        <form
          onSubmit={(event) => {
            void form.handleSubmit(handleSubmit)(event)
          }}
          className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(20rem,2fr)] lg:items-start"
        >
          <div className="min-w-0 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>{t('createUser.accountDetailsTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('createUser.nameLabel')}</FormLabel>
                        <FormControl>
                          <Input
                            placeholder={t('createUser.namePlaceholder')}
                            autoComplete="name"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('createUser.emailLabel')}</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder={t('createUser.emailPlaceholder')}
                            autoComplete="email"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('createUser.tempPasswordLabel')}</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showPassword ? 'text' : 'password'}
                            placeholder={t(
                              'createUser.tempPasswordPlaceholder'
                            )}
                            autoComplete="new-password"
                            className="pr-20"
                            {...field}
                          />
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="absolute inset-y-0 right-10 text-muted-foreground hover:text-foreground"
                                onClick={() => {
                                  field.onChange(generateCompliantPassword())
                                  setShowPassword(true)
                                }}
                                aria-label={t(
                                  'createUser.generatePasswordAria'
                                )}
                              >
                                <WandSparkles className="size-4 shrink-0" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              {t('createUser.generatePasswordTooltip')}
                            </TooltipContent>
                          </Tooltip>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="absolute inset-y-0 right-0"
                            onClick={() =>
                              setShowPassword((visible) => !visible)
                            }
                          >
                            {showPassword ? (
                              <EyeOff className="size-4 shrink-0" />
                            ) : (
                              <Eye className="size-4 shrink-0" />
                            )}
                            <span className="sr-only">
                              {showPassword
                                ? t('createUser.hidePassword')
                                : t('createUser.showPassword')}
                            </span>
                          </Button>
                        </div>
                      </FormControl>
                      <FormDescription>
                        {t('createUser.passwordRequirementsHint')}
                      </FormDescription>
                      <FormMessage />
                      <ul role="list" className="grid gap-2 sm:grid-cols-2">
                        {PASSWORD_REQUIREMENTS.map((requirement, index) => {
                          const met = requirementResults[index]?.met ?? false
                          return (
                            <li
                              key={requirement.id}
                              className="flex items-baseline gap-2 text-base text-muted-foreground sm:text-sm"
                            >
                              {met ? (
                                <Check className="size-4 h-lh shrink-0 stroke-emerald-600" />
                              ) : (
                                <Circle className="size-4 h-lh shrink-0 stroke-muted-foreground" />
                              )}
                              <div>{t(requirement.labelKey)}</div>
                            </li>
                          )
                        })}
                      </ul>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="mustChangePassword"
                  render={({ field }) => (
                    <FormItem className="rounded-lg bg-muted/50 p-4">
                      <div className="flex items-start gap-3">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <div className="min-w-0 space-y-1">
                          <FormLabel>
                            {t('createUser.requirePasswordChangeLabel')}
                          </FormLabel>
                          <FormDescription className="text-pretty text-base sm:text-sm">
                            {t('createUser.requirePasswordChangeDesc')}
                          </FormDescription>
                        </div>
                      </div>
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('createUser.roleCardTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <RadioGroup
                          value={field.value}
                          onValueChange={field.onChange}
                          className="grid gap-3 sm:grid-cols-2"
                        >
                          {ROLE_OPTIONS.map((role) => (
                            <Label
                              key={role.value}
                              htmlFor={`role-${role.value}`}
                              className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/60 p-4 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
                            >
                              <RadioGroupItem
                                id={`role-${role.value}`}
                                value={role.value}
                                className="shrink-0"
                              />
                              <div className="min-w-0 space-y-1">
                                <div className="font-medium">
                                  {t(role.labelKey)}
                                </div>
                                <p className="text-pretty text-base font-normal text-muted-foreground sm:text-sm">
                                  {t(role.descriptionKey)}
                                </p>
                              </div>
                            </Label>
                          ))}
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('createUser.teamCardTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="teamId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('createUser.teamLabel')}</FormLabel>
                        <Select
                          value={field.value || '__none__'}
                          onValueChange={(value) =>
                            field.onChange(value === '__none__' ? '' : value)
                          }
                          disabled={teamsQuery.isLoading || teamsQuery.isError}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue
                                placeholder={
                                  teamsQuery.isLoading
                                    ? t('createUser.loadingTeams')
                                    : t('createUser.noTeam')
                                }
                              />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="__none__">
                              {t('createUser.noTeam')}
                            </SelectItem>
                            {teamsQuery.data?.teams.map((team) => (
                              <SelectItem key={team.id} value={String(team.id)}>
                                {team.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormDescription
                          className={
                            teamsQuery.isError ? 'text-destructive' : undefined
                          }
                        >
                          <TeamFieldHint status={teamsStatus} />
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="teamRole"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('createUser.teamRoleLabel')}</FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                          disabled={!selectedTeamId}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {TEAM_ROLE_OPTIONS.map((role) => (
                              <SelectItem key={role.value} value={role.value}>
                                {t(role.labelKey)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          {(() => {
                            const matched = TEAM_ROLE_OPTIONS.find(
                              (role) => role.value === selectedTeamRole
                            )
                            return matched ? t(matched.descriptionKey) : null
                          })()}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {selectedTeamId && (
                  <div className="rounded-lg border border-border/60 bg-muted/40 p-4 text-sm text-muted-foreground">
                    {t('createUser.teamRoleNotice')}
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              {teamAssignmentFailure ? (
                <Alert className="w-full text-left">
                  <AlertTitle>
                    {t('createUser.pendingTeamAlertTitle')}
                  </AlertTitle>
                  <AlertDescription className="space-y-3">
                    <p>{t('createUser.pendingTeamAlertBody')}</p>
                    <div className="flex flex-wrap gap-3">
                      <Button
                        type="button"
                        onClick={retryTeamAssignment}
                        disabled={addTeamMember.isPending}
                      >
                        {addTeamMember.isPending && (
                          <Loader2 className="size-4 shrink-0 animate-spin" />
                        )}
                        {t('createUser.retryTeamAssignment')}
                      </Button>
                      <Button type="button" variant="outline" asChild>
                        <Link to="/settings/users">
                          {t('createUser.finishWithoutTeam')}
                        </Link>
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              ) : (
                <>
                  <Button type="button" variant="outline" asChild>
                    <Link to="/settings/users">{t('common.cancel')}</Link>
                  </Button>
                  <Button
                    type="submit"
                    disabled={
                      createUser.isPending ||
                      addTeamMember.isPending ||
                      permissionsQuery.isLoading ||
                      permissionsQuery.isError ||
                      !selectedRoleAvailable
                    }
                  >
                    {createUser.isPending && (
                      <Loader2 className="size-4 shrink-0 animate-spin" />
                    )}
                    {createUser.isPending
                      ? t('createUser.creating')
                      : t('createUser.title')}
                  </Button>
                </>
              )}
            </div>
          </div>

          <Card className="min-w-0 lg:sticky lg:top-4">
            <CardHeader>
              <CardTitle>
                {t('createUser.accessCardTitle', {
                  role:
                    selectedRole === 'admin'
                      ? t('createUser.role.admin.label')
                      : t('createUser.role.user.label'),
                })}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <RolePermissionDetails roleNames={[selectedRole]} />
            </CardContent>
          </Card>
        </form>
      </Form>
    </div>
  )
}
