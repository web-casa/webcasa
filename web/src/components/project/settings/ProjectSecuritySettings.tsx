// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { ProjectResponse } from '@/api/client'
import type { ShieldMode } from '@/api/client/types.gen'
import {
  updateProjectDeploymentConfigMutation,
  updateProjectSettingsMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useI18n } from '@/i18n'
import { getShieldModes } from '@/lib/shield'
import { ShieldEntriesPanel } from '@/components/shield/ShieldEntriesPanel'
import { ShieldWouldHaveCounts } from './ShieldWouldHaveCounts'
import { Button } from '@/components/ui/button'
import { SettingsSection } from '@/components/ui/settings-section'
import { SaveRow } from '@temps-sdk/ds'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import {
  Bot,
  ListChecks,
  ScanSearch,
  Shield,
  ShieldCheck,
  TrafficCone,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useForm, Controller, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { useMutation } from '@tanstack/react-query'

/** Sections other pages link to, such as an environment's Shield tab. */

interface ProjectSecuritySettingsProps {
  project: ProjectResponse
  refetch: () => void
}

interface SecurityHeadersConfig {
  preset?: string
  contentSecurityPolicy?: string
  xFrameOptions?: string
  strictTransportSecurity?: string
  referrerPolicy?: string
}

interface RateLimitConfig {
  maxRequestsPerMinute?: number
  maxRequestsPerHour?: number
  whitelistIps?: string[]
  blacklistIps?: string[]
}

interface SecurityConfig {
  enabled?: boolean
  headers?: SecurityHeadersConfig
  rateLimiting?: RateLimitConfig
}

interface FormData {
  security: SecurityConfig
  shield_mode: ShieldMode
  ai_alert_summaries_enabled?: boolean
  ai_api_traffic_summary_enabled?: boolean
  vulnerability_scanning_enabled?: boolean
}

export function ProjectSecuritySettings({
  project,
  refetch,
}: ProjectSecuritySettingsProps) {
  const { t } = useI18n()
  const shieldModes = getShieldModes(t)

  const updateDeploymentConfig = useMutation({
    ...updateProjectDeploymentConfigMutation(),
    meta: {
      errorTitle: t('projectSecurity.toast.updateSecurityFailed'),
    },
  })

  const updateProjectSettings = useMutation({
    ...updateProjectSettingsMutation(),
    meta: {
      errorTitle: t('projectSecurity.toast.updateSettingsFailed'),
    },
  })

  const {
    control,
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { isDirty, isSubmitting },
  } = useForm<FormData>({
    defaultValues: {
      shield_mode: project.shield_mode ?? 'log',
      ai_alert_summaries_enabled: project.ai_alert_summaries_enabled ?? false,
      ai_api_traffic_summary_enabled:
        project.ai_api_traffic_summary_enabled ?? false,
      vulnerability_scanning_enabled:
        project.vulnerability_scanning_enabled ?? false,
      security: {
        enabled: project.deployment_config?.security?.enabled ?? undefined,
        headers: {
          preset:
            project.deployment_config?.security?.headers?.preset ?? undefined,
          contentSecurityPolicy:
            project.deployment_config?.security?.headers
              ?.contentSecurityPolicy ?? undefined,
          xFrameOptions:
            project.deployment_config?.security?.headers?.xFrameOptions ??
            undefined,
          strictTransportSecurity:
            project.deployment_config?.security?.headers
              ?.strictTransportSecurity ?? undefined,
          referrerPolicy:
            project.deployment_config?.security?.headers?.referrerPolicy ??
            undefined,
        },
        rateLimiting: {
          maxRequestsPerMinute:
            project.deployment_config?.security?.rateLimiting
              ?.maxRequestsPerMinute ?? undefined,
          maxRequestsPerHour:
            project.deployment_config?.security?.rateLimiting
              ?.maxRequestsPerHour ?? undefined,
          whitelistIps:
            project.deployment_config?.security?.rateLimiting?.whitelistIps ??
            [],
          blacklistIps:
            project.deployment_config?.security?.rateLimiting?.blacklistIps ??
            [],
        },
      },
    },
  })

  // `defaultValues` are only read on mount, but this component stays mounted
  // when the route switches between two projects' settings pages. Without
  // this reset the form would still hold the previous project's toggles, and
  // Save would apply the old project's Shield mode / AI / vulnerability
  // scanning choices to the newly-selected project.
  //
  // Keyed on the project *identity*, not its values: a plain refetch of the
  // same project must not overwrite whatever the user is currently editing.
  const syncedProjectId = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (project?.id === undefined || syncedProjectId.current === project.id) {
      return
    }
    syncedProjectId.current = project.id
    reset({
      shield_mode: project.shield_mode ?? 'log',
      ai_alert_summaries_enabled: project.ai_alert_summaries_enabled ?? false,
      ai_api_traffic_summary_enabled:
        project.ai_api_traffic_summary_enabled ?? false,
      vulnerability_scanning_enabled:
        project.vulnerability_scanning_enabled ?? false,
      security: {
        enabled: project.deployment_config?.security?.enabled ?? undefined,
        headers: {
          preset:
            project.deployment_config?.security?.headers?.preset ?? undefined,
          contentSecurityPolicy:
            project.deployment_config?.security?.headers
              ?.contentSecurityPolicy ?? undefined,
          xFrameOptions:
            project.deployment_config?.security?.headers?.xFrameOptions ??
            undefined,
          strictTransportSecurity:
            project.deployment_config?.security?.headers
              ?.strictTransportSecurity ?? undefined,
          referrerPolicy:
            project.deployment_config?.security?.headers?.referrerPolicy ??
            undefined,
        },
        rateLimiting: {
          maxRequestsPerMinute:
            project.deployment_config?.security?.rateLimiting
              ?.maxRequestsPerMinute ?? undefined,
          maxRequestsPerHour:
            project.deployment_config?.security?.rateLimiting
              ?.maxRequestsPerHour ?? undefined,
          whitelistIps:
            project.deployment_config?.security?.rateLimiting?.whitelistIps ??
            [],
          blacklistIps:
            project.deployment_config?.security?.rateLimiting?.blacklistIps ??
            [],
        },
      },
    })
  }, [project, reset])

  const securityConfig = useWatch({ control, name: 'security' })
  const aiAlertSummariesEnabled = useWatch({
    control,
    name: 'ai_alert_summaries_enabled',
  })
  const aiApiTrafficSummaryEnabled = useWatch({
    control,
    name: 'ai_api_traffic_summary_enabled',
  })
  const vulnerabilityScanningEnabled = useWatch({
    control,
    name: 'vulnerability_scanning_enabled',
  })

  const onSubmit = async (data: FormData) => {
    if (!project?.id) return

    try {
      // Collect changed project-level settings (Shield mode + AI opt-ins).
      const projectSettings: {
        shield_mode?: ShieldMode
        ai_alert_summaries_enabled?: boolean
        ai_api_traffic_summary_enabled?: boolean
        vulnerability_scanning_enabled?: boolean
      } = {}
      if (data.shield_mode !== project.shield_mode) {
        projectSettings.shield_mode = data.shield_mode
      }
      if (
        (data.ai_alert_summaries_enabled ?? false) !==
        (project.ai_alert_summaries_enabled ?? false)
      ) {
        projectSettings.ai_alert_summaries_enabled =
          data.ai_alert_summaries_enabled
      }
      if (
        (data.ai_api_traffic_summary_enabled ?? false) !==
        (project.ai_api_traffic_summary_enabled ?? false)
      ) {
        projectSettings.ai_api_traffic_summary_enabled =
          data.ai_api_traffic_summary_enabled
      }
      if (
        (data.vulnerability_scanning_enabled ?? false) !==
        (project.vulnerability_scanning_enabled ?? false)
      ) {
        projectSettings.vulnerability_scanning_enabled =
          data.vulnerability_scanning_enabled
      }
      if (Object.keys(projectSettings).length > 0) {
        await toast.promise(
          updateProjectSettings.mutateAsync({
            path: { project_id: project.id },
            body: projectSettings,
          }),
          {
            loading: t('projectSecurity.toast.updatingSettings'),
            success: t('projectSecurity.toast.settingsUpdated'),
          }
        )
      }

      // Update deployment config (security headers and rate limiting)
      await toast.promise(
        updateDeploymentConfig.mutateAsync({
          path: { project_id: project.id },
          body: {
            security: data.security,
          },
        }),
        {
          loading: t('projectSecurity.toast.updatingSecurity'),
          success: t('projectSecurity.toast.securityUpdated'),
        }
      )

      // What was just saved is the new baseline: Save goes back to disabled.
      reset(data)
      refetch()
    } catch (error) {
      // Error already handled by toast.promise
      console.error('Failed to update settings:', error)
    }
  }

  const handleAddWhitelistIp = () => {
    const current = securityConfig?.rateLimiting?.whitelistIps || []
    setValue('security.rateLimiting.whitelistIps', [...current, ''], {
      shouldDirty: true,
    })
  }

  const handleRemoveWhitelistIp = (index: number) => {
    const current = securityConfig?.rateLimiting?.whitelistIps || []
    setValue(
      'security.rateLimiting.whitelistIps',
      current.filter((_, i) => i !== index),
      { shouldDirty: true }
    )
  }

  const handleUpdateWhitelistIp = (index: number, value: string) => {
    const current = securityConfig?.rateLimiting?.whitelistIps || []
    const updated = [...current]
    updated[index] = value
    setValue('security.rateLimiting.whitelistIps', updated, {
      shouldDirty: true,
    })
  }

  const handleAddBlacklistIp = () => {
    const current = securityConfig?.rateLimiting?.blacklistIps || []
    setValue('security.rateLimiting.blacklistIps', [...current, ''], {
      shouldDirty: true,
    })
  }

  const handleRemoveBlacklistIp = (index: number) => {
    const current = securityConfig?.rateLimiting?.blacklistIps || []
    setValue(
      'security.rateLimiting.blacklistIps',
      current.filter((_, i) => i !== index),
      { shouldDirty: true }
    )
  }

  const handleUpdateBlacklistIp = (index: number, value: string) => {
    const current = securityConfig?.rateLimiting?.blacklistIps || []
    const updated = [...current]
    updated[index] = value
    setValue('security.rateLimiting.blacklistIps', updated, {
      shouldDirty: true,
    })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Shield Card (ADR 066): replaces the Attack Mode card */}
      <SettingsSection
        id="shield"
        title={t('projectSecurity.shield.title')}
        description={t('projectSecurity.shield.description')}
        icon={Shield}
      >
        <div className="space-y-4">
          <Controller
            control={control}
            name="shield_mode"
            render={({ field }) => (
              <RadioGroup
                value={field.value}
                onValueChange={(value) => field.onChange(value as ShieldMode)}
                aria-label={t('projectSecurity.shield.modeAria')}
                className="gap-0 divide-y rounded-lg border"
              >
                {shieldModes.map((mode) => (
                  <div key={mode.value} className="flex items-start gap-3 p-3">
                    <RadioGroupItem
                      id={`shield-mode-${mode.value}`}
                      value={mode.value}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <Label htmlFor={`shield-mode-${mode.value}`}>
                        {mode.label}
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        {mode.description}
                      </p>
                    </div>
                  </div>
                ))}
              </RadioGroup>
            )}
          />
          <Separator />
          <ShieldWouldHaveCounts
            projectId={project.id}
            projectSlug={project.slug}
          />
        </div>
      </SettingsSection>

      {/* Saved as they change, apart from the form's Save row. */}
      <SettingsSection
        id="shield-entries"
        title={t('projectSecurity.shieldEntries.title')}
        description={t('projectSecurity.shieldEntries.description')}
        icon={ListChecks}
      >
        <ShieldEntriesPanel
          scope={{ kind: 'project', projectId: project.id }}
        />
      </SettingsSection>

      {/* AI Assistance Card */}
      <SettingsSection
        id="ai-assistance"
        title={t('projectSecurity.ai.title')}
        description={t('projectSecurity.ai.description')}
        icon={Bot}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="ai-alert-summaries">
                {t('projectSecurity.ai.alertSummariesLabel')}
              </Label>
              <p className="text-sm text-muted-foreground">
                {t('projectSecurity.ai.alertSummariesHelp')}
              </p>
            </div>
            <Switch
              id="ai-alert-summaries"
              checked={aiAlertSummariesEnabled ?? false}
              onCheckedChange={(checked) =>
                setValue('ai_alert_summaries_enabled', checked, {
                  shouldDirty: true,
                })
              }
            />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="ai-api-traffic-summary">
                {t('projectSecurity.ai.apiTrafficSummaryLabel')}
              </Label>
              <p className="text-sm text-muted-foreground">
                {t('projectSecurity.ai.apiTrafficSummaryHelp')}
              </p>
            </div>
            <Switch
              id="ai-api-traffic-summary"
              checked={aiApiTrafficSummaryEnabled ?? false}
              onCheckedChange={(checked) =>
                setValue('ai_api_traffic_summary_enabled', checked, {
                  shouldDirty: true,
                })
              }
            />
          </div>
        </div>
      </SettingsSection>

      {/* Vulnerability Scanning Card */}
      <SettingsSection
        id="vulnerability-scanning"
        title={t('projectSecurity.vuln.title')}
        description={t('projectSecurity.vuln.description')}
        icon={ScanSearch}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="vulnerability-scanning-enabled">
                {t('projectSecurity.vuln.enableLabel')}
              </Label>
              <p className="text-sm text-muted-foreground">
                {t('projectSecurity.vuln.enableHelp')}
              </p>
            </div>
            <Switch
              id="vulnerability-scanning-enabled"
              checked={vulnerabilityScanningEnabled ?? false}
              onCheckedChange={(checked) =>
                setValue('vulnerability_scanning_enabled', checked, {
                  shouldDirty: true,
                })
              }
            />
          </div>
        </div>
      </SettingsSection>

      {/* Security Headers Card */}
      <SettingsSection
        id="security-headers"
        title={t('projectSecurity.headers.title')}
        description={t('projectSecurity.headers.description')}
        icon={ShieldCheck}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="security-enabled">
                {t('projectSecurity.headers.enableLabel')}
              </Label>
              <p className="text-sm text-muted-foreground">
                {t('projectSecurity.headers.enableHelp')}
              </p>
            </div>
            <Switch
              id="security-enabled"
              checked={securityConfig?.enabled ?? false}
              onCheckedChange={(checked) =>
                setValue('security.enabled', checked, { shouldDirty: true })
              }
            />
          </div>

          {securityConfig?.enabled && (
            <>
              <Separator />
              <div className="space-y-2">
                <Label htmlFor="security-preset">
                  {t('projectSecurity.headers.presetLabel')}
                </Label>
                <Controller
                  name="security.headers.preset"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value || 'inherit'}
                      onValueChange={(value) => {
                        field.onChange(value === 'inherit' ? undefined : value)
                      }}
                    >
                      <SelectTrigger id="security-preset">
                        <SelectValue
                          placeholder={t(
                            'projectSecurity.headers.presetInherit'
                          )}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="inherit">
                          {t('projectSecurity.headers.presetInherit')}
                        </SelectItem>
                        <SelectItem value="strict">
                          {t('projectSecurity.headers.presetStrict')}
                        </SelectItem>
                        <SelectItem value="moderate">
                          {t('projectSecurity.headers.presetModerate')}
                        </SelectItem>
                        <SelectItem value="permissive">
                          {t('projectSecurity.headers.presetPermissive')}
                        </SelectItem>
                        <SelectItem value="custom">
                          {t('projectSecurity.headers.presetCustom')}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                <p className="text-sm text-muted-foreground">
                  {t('projectSecurity.headers.presetHelp')}
                </p>
              </div>

              {securityConfig?.headers?.preset === 'custom' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="csp">
                      {t('projectSecurity.headers.cspLabel')}
                    </Label>
                    <Input
                      id="csp"
                      placeholder={t('projectSecurity.headers.cspPlaceholder')}
                      {...register('security.headers.contentSecurityPolicy')}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="x-frame-options">X-Frame-Options</Label>
                      <Input
                        id="x-frame-options"
                        placeholder="DENY"
                        {...register('security.headers.xFrameOptions')}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="hsts">Strict-Transport-Security</Label>
                      <Input
                        id="hsts"
                        placeholder="max-age=31536000; includeSubDomains"
                        {...register(
                          'security.headers.strictTransportSecurity'
                        )}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="referrer-policy">Referrer-Policy</Label>
                      <Input
                        id="referrer-policy"
                        placeholder="strict-origin-when-cross-origin"
                        {...register('security.headers.referrerPolicy')}
                      />
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </SettingsSection>

      {/* Rate Limiting Card */}
      <SettingsSection
        id="rate-limiting"
        title={t('projectSecurity.rateLimit.title')}
        description={t('projectSecurity.rateLimit.description')}
        icon={TrafficCone}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="rate-limiting-enabled">
                {t('projectSecurity.rateLimit.enableLabel')}
              </Label>
              <p className="text-sm text-muted-foreground">
                {t('projectSecurity.rateLimit.enableHelp')}
              </p>
            </div>
            <Switch
              id="rate-limiting-enabled"
              checked={securityConfig?.enabled ?? false}
              onCheckedChange={(checked) =>
                setValue('security.enabled', checked, { shouldDirty: true })
              }
            />
          </div>

          {securityConfig?.enabled && (
            <>
              <Separator />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="max-requests-per-minute">
                    {t('projectSecurity.rateLimit.maxPerMinuteLabel')}
                  </Label>
                  <Input
                    id="max-requests-per-minute"
                    type="number"
                    min="1"
                    placeholder={t('projectSecurity.headers.presetInherit')}
                    {...register('security.rateLimiting.maxRequestsPerMinute', {
                      valueAsNumber: true,
                    })}
                  />
                  <p className="text-sm text-muted-foreground">
                    {t('projectSecurity.rateLimit.maxPerMinuteHelp')}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="max-requests-per-hour">
                    {t('projectSecurity.rateLimit.maxPerHourLabel')}
                  </Label>
                  <Input
                    id="max-requests-per-hour"
                    type="number"
                    min="1"
                    placeholder={t('projectSecurity.headers.presetInherit')}
                    {...register('security.rateLimiting.maxRequestsPerHour', {
                      valueAsNumber: true,
                    })}
                  />
                  <p className="text-sm text-muted-foreground">
                    {t('projectSecurity.rateLimit.maxPerHourHelp')}
                  </p>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <div>
                  <Label>{t('projectSecurity.rateLimit.whitelistLabel')}</Label>
                  <p className="text-sm text-muted-foreground mb-2">
                    {t('projectSecurity.rateLimit.whitelistHelp')}
                  </p>
                  <div className="space-y-2">
                    {(securityConfig?.rateLimiting?.whitelistIps || []).map(
                      (ip, index) => (
                        <div key={index} className="flex gap-2">
                          <Input
                            value={ip}
                            onChange={(e) =>
                              handleUpdateWhitelistIp(index, e.target.value)
                            }
                            placeholder={t(
                              'projectSecurity.rateLimit.ipPlaceholder'
                            )}
                          />
                          <Button
                            aria-label={t(
                              'projectSecurity.rateLimit.removeAllowlistAria'
                            )}
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => handleRemoveWhitelistIp(index)}
                          >
                            <Shield className="h-4 w-4" />
                          </Button>
                        </div>
                      )
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleAddWhitelistIp}
                    >
                      {t('projectSecurity.rateLimit.addWhitelist')}
                    </Button>
                  </div>
                </div>

                <div>
                  <Label>{t('projectSecurity.rateLimit.blacklistLabel')}</Label>
                  <p className="text-sm text-muted-foreground mb-2">
                    {t('projectSecurity.rateLimit.blacklistHelp')}
                  </p>
                  <div className="space-y-2">
                    {(securityConfig?.rateLimiting?.blacklistIps || []).map(
                      (ip, index) => (
                        <div key={index} className="flex gap-2">
                          <Input
                            value={ip}
                            onChange={(e) =>
                              handleUpdateBlacklistIp(index, e.target.value)
                            }
                            placeholder={t(
                              'projectSecurity.rateLimit.ipPlaceholder'
                            )}
                          />
                          <Button
                            aria-label={t(
                              'projectSecurity.rateLimit.removeBlocklistAria'
                            )}
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => handleRemoveBlacklistIp(index)}
                          >
                            <Shield className="h-4 w-4" />
                          </Button>
                        </div>
                      )
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleAddBlacklistIp}
                    >
                      {t('projectSecurity.rateLimit.addBlacklist')}
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </SettingsSection>

      <SaveRow
        sticky
        dirty={isDirty}
        saving={
          isSubmitting ||
          updateDeploymentConfig.isPending ||
          updateProjectSettings.isPending
        }
      />
    </form>
  )
}
