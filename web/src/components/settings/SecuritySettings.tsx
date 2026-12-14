// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SettingsSection } from '@/components/ui/settings-section'
import { RateLimitFields } from '@/components/settings/RateLimitFields'
import { getRateLimitingDescription } from '@/components/settings/rate-limiting'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { useI18n, type TranslateFn } from '@/i18n'
import { Gauge, Info, ListFilter, ShieldCheck } from 'lucide-react'
import { useMemo } from 'react'
import {
  Control,
  Controller,
  UseFormRegister,
  UseFormSetValue,
} from 'react-hook-form'
import { IpAccessControl } from './IpAccessControl'

function buildSecurityPresetDescriptions(
  t: TranslateFn
): Record<string, { title: string; description: string; details: string[] }> {
  return {
    strict: {
      title: t('settingsSecurity.headers.preset.strict.title'),
      description: t('settingsSecurity.headers.preset.strict.description'),
      details: [
        t('settingsSecurity.headers.preset.strict.detail1'),
        t('settingsSecurity.headers.preset.strict.detail2'),
        t('settingsSecurity.headers.preset.strict.detail3'),
        t('settingsSecurity.headers.preset.strict.detail4'),
        t('settingsSecurity.headers.preset.strict.detail5'),
      ],
    },
    moderate: {
      title: t('settingsSecurity.headers.preset.moderate.title'),
      description: t('settingsSecurity.headers.preset.moderate.description'),
      details: [
        t('settingsSecurity.headers.preset.moderate.detail1'),
        t('settingsSecurity.headers.preset.moderate.detail2'),
        t('settingsSecurity.headers.preset.moderate.detail3'),
        t('settingsSecurity.headers.preset.moderate.detail4'),
        t('settingsSecurity.headers.preset.moderate.detail5'),
      ],
    },
    permissive: {
      title: t('settingsSecurity.headers.preset.permissive.title'),
      description: t('settingsSecurity.headers.preset.permissive.description'),
      details: [
        t('settingsSecurity.headers.preset.permissive.detail1'),
        t('settingsSecurity.headers.preset.permissive.detail2'),
        t('settingsSecurity.headers.preset.permissive.detail3'),
        t('settingsSecurity.headers.preset.permissive.detail4'),
        t('settingsSecurity.headers.preset.permissive.detail5'),
      ],
    },
    custom: {
      title: t('settingsSecurity.headers.preset.custom.title'),
      description: t('settingsSecurity.headers.preset.custom.description'),
      details: [
        t('settingsSecurity.headers.preset.custom.detail1'),
        t('settingsSecurity.headers.preset.custom.detail2'),
        t('settingsSecurity.headers.preset.custom.detail3'),
        t('settingsSecurity.headers.preset.custom.detail4'),
      ],
    },
    disabled: {
      title: t('settingsSecurity.headers.preset.disabled.title'),
      description: t('settingsSecurity.headers.preset.disabled.description'),
      details: [
        t('settingsSecurity.headers.preset.disabled.detail1'),
        t('settingsSecurity.headers.preset.disabled.detail2'),
        t('settingsSecurity.headers.preset.disabled.detail3'),
        t('settingsSecurity.headers.preset.disabled.detail4'),
      ],
    },
  }
}

export interface SecurityHeadersSettings {
  enabled: boolean
  preset: string
  content_security_policy: string | null
  x_frame_options: string
  x_content_type_options: string
  x_xss_protection: string
  strict_transport_security: string
  referrer_policy: string
  permissions_policy: string | null
}

export interface RateLimitSettings {
  enabled: boolean
  max_requests_per_minute: number
  max_requests_per_hour: number
  whitelist_ips: string[]
  blacklist_ips: string[]
}

export interface AuthCaptchaSettingsForm {
  enabled: boolean
  mode: 'always' | 'after_failures'
  difficulty: 'low' | 'standard' | 'high'
  failure_threshold: number
}

export interface SecuritySettingsFormData {
  security_headers: SecurityHeadersSettings
  rate_limiting: RateLimitSettings
  expose_platform_identity: boolean
  tls_pqc_policy: 'pqc_preferred' | 'classical_only'
  auth_captcha: AuthCaptchaSettingsForm
  trust_loopback_forwarded_ip: boolean
  /** Edited by SecurityPage itself, like the networks below. */
  loopback_ja4_header: string
  /** Edited by SecurityPage itself; carried here so both share one form. */
  trusted_private_networks_text: string
  trusted_proxy_cidrs_text: string
}

interface SecuritySettingsProps {
  control: Control<SecuritySettingsFormData>
  register: UseFormRegister<SecuritySettingsFormData>
  setValue: UseFormSetValue<SecuritySettingsFormData>
  securityHeaders: SecurityHeadersSettings | undefined
  rateLimiting: RateLimitSettings | undefined
}

export function SecuritySettings({
  control,
  register,
  setValue,
  securityHeaders,
  rateLimiting,
}: SecuritySettingsProps) {
  const { t } = useI18n()
  const presetDescriptions = useMemo(
    () => buildSecurityPresetDescriptions(t),
    [t]
  )

  return (
    // Follows other groups on the Security page: draw the rule its first
    // group drops.
    <div className="space-y-6 border-t pt-8">
      <SettingsSection
        title={t('settingsSecurity.headers.title')}
        icon={ShieldCheck}
        description={t('settingsSecurity.headers.description')}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="security-headers-enabled">
                {t('settingsSecurity.headers.enableLabel')}
              </Label>
              <p className="text-sm text-muted-foreground">
                {t('settingsSecurity.headers.enableDesc')}
              </p>
            </div>
            <Switch
              id="security-headers-enabled"
              checked={securityHeaders?.enabled}
              onCheckedChange={(checked) =>
                setValue('security_headers.enabled', checked, {
                  shouldDirty: true,
                })
              }
            />
          </div>

          {securityHeaders?.enabled && (
            <>
              <Separator />
              <div className="space-y-2">
                <Label htmlFor="security-preset">
                  {t('settingsSecurity.headers.presetLabel')}
                </Label>
                <Controller
                  name="security_headers.preset"
                  control={control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="security-preset">
                        <SelectValue
                          placeholder={t(
                            'settingsSecurity.headers.presetPlaceholder'
                          )}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="strict">
                          {t('settingsSecurity.headers.optionStrict')}
                        </SelectItem>
                        <SelectItem value="moderate">
                          {t('settingsSecurity.headers.optionModerate')}
                        </SelectItem>
                        <SelectItem value="permissive">
                          {t('settingsSecurity.headers.optionPermissive')}
                        </SelectItem>
                        <SelectItem value="custom">
                          {t('settingsSecurity.headers.optionCustom')}
                        </SelectItem>
                        <SelectItem value="disabled">
                          {t('settingsSecurity.headers.optionDisabled')}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                <p className="text-sm text-muted-foreground">
                  {t('settingsSecurity.headers.presetHelp')}
                </p>
              </div>

              {securityHeaders?.preset &&
                presetDescriptions[securityHeaders.preset] && (
                  <div className="rounded-lg border bg-muted/50 p-4 space-y-3">
                    <div className="flex items-start gap-2">
                      <Info className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                      <div className="space-y-2 flex-1">
                        <div>
                          <h4 className="font-semibold text-sm">
                            {presetDescriptions[securityHeaders.preset].title}
                          </h4>
                          <p className="text-sm text-muted-foreground mt-1">
                            {
                              presetDescriptions[securityHeaders.preset]
                                .description
                            }
                          </p>
                        </div>
                        <div className="space-y-1">
                          {presetDescriptions[
                            securityHeaders.preset
                          ].details.map((detail, index) => (
                            <div
                              key={index}
                              className="text-xs text-muted-foreground flex items-start gap-2"
                            >
                              <span className="text-primary mt-0.5">•</span>
                              <span>{detail}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

              {securityHeaders?.preset === 'custom' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="csp">
                      {t('settingsSecurity.headers.cspLabel')}
                    </Label>
                    <Input
                      id="csp"
                      placeholder="default-src 'self'; script-src 'self'"
                      {...register('security_headers.content_security_policy')}
                    />
                    <p className="text-sm text-muted-foreground">
                      {t('settingsSecurity.headers.cspHelp')}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="x-frame-options">X-Frame-Options</Label>
                      <Input
                        id="x-frame-options"
                        placeholder="DENY"
                        {...register('security_headers.x_frame_options')}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="x-content-type-options">
                        X-Content-Type-Options
                      </Label>
                      <Input
                        id="x-content-type-options"
                        placeholder="nosniff"
                        {...register('security_headers.x_content_type_options')}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="x-xss-protection">X-XSS-Protection</Label>
                      <Input
                        id="x-xss-protection"
                        placeholder="1; mode=block"
                        {...register('security_headers.x_xss_protection')}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="referrer-policy">Referrer-Policy</Label>
                      <Input
                        id="referrer-policy"
                        placeholder="strict-origin-when-cross-origin"
                        {...register('security_headers.referrer_policy')}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="hsts">Strict-Transport-Security</Label>
                      <Input
                        id="hsts"
                        placeholder="max-age=31536000; includeSubDomains"
                        {...register(
                          'security_headers.strict_transport_security'
                        )}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="permissions-policy">
                        Permissions-Policy
                      </Label>
                      <Input
                        id="permissions-policy"
                        placeholder="geolocation=(), microphone=()"
                        {...register('security_headers.permissions_policy')}
                      />
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </SettingsSection>

      <SettingsSection
        id="rate-limiting"
        title={t('settingsSecurity.rateLimiting.title')}
        icon={Gauge}
        description={getRateLimitingDescription(t)}
      >
        <RateLimitFields
          value={rateLimiting}
          onChange={(next) =>
            setValue('rate_limiting', next, { shouldDirty: true })
          }
        />
      </SettingsSection>

      <SettingsSection
        id="ip-access"
        title={t('settingsSecurity.ipAccess.title')}
        description={t('settingsSecurity.ipAccess.description')}
        icon={ListFilter}
      >
        <IpAccessControl />
      </SettingsSection>
    </div>
  )
}
