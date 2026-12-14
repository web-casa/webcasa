// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { PageHeader, SaveRow } from '@webcasa/ds'
import { SettingsFormSkeleton } from '@/components/settings/SettingsFormSkeleton'
import { SettingsLoadFailure } from '@/components/settings/SettingsLoadFailure'
import { isForbiddenRead } from '@/lib/read-failure'
import {
  validateProxyRanges,
  parseProxyRanges,
} from '@/lib/trusted-proxy-ranges'
import { validateLoopbackJa4Header } from '@/lib/loopback-ja4-header'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { SettingsSection } from '@/components/ui/settings-section'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { AdminGateCard } from '@/components/settings/AdminGateCard'
import { SecurityBaselineCard } from '@/components/settings/SecurityBaselineCard'
import {
  SecuritySettings,
  type SecuritySettingsFormData as SecurityFormData,
} from '@/components/settings/SecuritySettings'
import { DEFAULT_RATE_LIMITING } from '@/components/settings/rate-limiting'
import { ShieldPlatformSettings } from '@/components/settings/ShieldPlatformSettings'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useSettingsPage, useUpdateSettings } from '@/hooks/useSettings'
import { useFormBaseRevision } from '@/hooks/useFormBaseRevision'
import { useI18n } from '@/i18n'
import { AlertCircle, LockKeyhole, Network, Shield } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'
function parseNetworkLines(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
}

export function SecurityPage() {
  const { t, locale } = useI18n()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { data: settings, isLoading, error, refetch } = useSettingsPage()

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isDirty, isSubmitting, isValid, dirtyFields },
    reset,
    setValue,
    trigger,
  } = useForm<SecurityFormData>({
    mode: 'onChange',
    defaultValues: {
      security_headers: {
        enabled: true,
        preset: 'moderate',
        content_security_policy: null,
        x_frame_options: 'SAMEORIGIN',
        x_content_type_options: 'nosniff',
        x_xss_protection: '1; mode=block',
        strict_transport_security: 'max-age=31536000; includeSubDomains',
        referrer_policy: 'strict-origin-when-cross-origin',
        permissions_policy: null,
      },
      rate_limiting: DEFAULT_RATE_LIMITING,
      expose_platform_identity: false,
      tls_pqc_policy: 'pqc_preferred',
      auth_captcha: {
        enabled: true,
        mode: 'always',
        difficulty: 'standard',
        failure_threshold: 3,
      },
      trust_loopback_forwarded_ip: false,
      loopback_ja4_header: '',
      trusted_private_networks_text: '',
      trusted_proxy_cidrs_text: '',
    },
  })

  // A refetch merges into unsaved edits (below); the save still sends the
  // revision those edits started from, so it cannot overwrite another
  // admin's change to the same field.
  const { baseRevision, adopt } = useFormBaseRevision(
    isDirty,
    settings?.revision
  )
  // After a refused save, "Load latest" keeps the edits (the refetch below
  // merges around them) and bases them on the settings just loaded.
  const updateSettings = useUpdateSettings({
    baseRevision,
    onLatestLoaded: (latest) => adopt(latest.revision),
  })

  const exposePlatformIdentity = useWatch({
    control,
    name: 'expose_platform_identity',
  })
  const tlsPqcPolicy = useWatch({
    control,
    name: 'tls_pqc_policy',
  })
  const authCaptcha = useWatch({
    control,
    name: 'auth_captcha',
  })
  const securityHeaders = useWatch({ control, name: 'security_headers' })
  const rateLimiting = useWatch({ control, name: 'rate_limiting' })
  const trustLoopbackForwardedIp = useWatch({
    control,
    name: 'trust_loopback_forwarded_ip',
  })

  const errorsRef = useRef(errors)
  useEffect(() => {
    errorsRef.current = errors
  })
  useEffect(() => {
    const fields: Array<'trusted_proxy_cidrs_text' | 'loopback_ja4_header'> = []
    for (const key of [
      'trusted_proxy_cidrs_text',
      'loopback_ja4_header',
    ] as const) {
      const err = errorsRef.current[key]
      if (err && err.type !== 'server' && err.type !== 'manual') {
        fields.push(key)
      }
    }
    if (fields.length > 0) {
      void trigger(fields)
    }
  }, [locale, trigger])

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: t('settingsSecurity.pageTitle') },
    ])
  }, [setBreadcrumbs, t])

  usePageTitle(t('settingsSecurity.pageTitle'))

  // A refetch updates only the fields the user has not touched, so unsaved
  // edits survive it; a save resets the form itself first (onSubmit).
  useEffect(() => {
    if (settings) {
      reset(
        {
          security_headers: settings.security_headers || {
            enabled: true,
            preset: 'moderate',
            content_security_policy: null,
            x_frame_options: 'SAMEORIGIN',
            x_content_type_options: 'nosniff',
            x_xss_protection: '1; mode=block',
            strict_transport_security: 'max-age=31536000; includeSubDomains',
            referrer_policy: 'strict-origin-when-cross-origin',
            permissions_policy: null,
          },
          rate_limiting: settings.rate_limiting || DEFAULT_RATE_LIMITING,
          expose_platform_identity: settings.expose_platform_identity,
          tls_pqc_policy: settings.tls_pqc_policy ?? 'pqc_preferred',
          auth_captcha: settings.auth_captcha ?? {
            enabled: true,
            mode: 'always',
            difficulty: 'standard',
            failure_threshold: 3,
          },
          trust_loopback_forwarded_ip: settings.trust_loopback_forwarded_ip,
          loopback_ja4_header: settings.loopback_ja4_header ?? '',
          trusted_proxy_cidrs_text: (settings.trusted_proxy_cidrs ?? []).join(
            '\n'
          ),
          trusted_private_networks_text: (
            settings.trusted_private_networks ?? []
          ).join('\n'),
        },
        { keepDirtyValues: true }
      )
    }
  }, [settings, reset])

  const onSubmit = async (data: SecurityFormData) => {
    const {
      trusted_private_networks_text,
      trusted_proxy_cidrs_text,
      loopback_ja4_header,
      ...rest
    } = data
    try {
      const saved = await updateSettings.mutateAsync({
        ...rest,
        ...(dirtyFields.trusted_proxy_cidrs_text
          ? { trusted_proxy_cidrs: parseProxyRanges(trusted_proxy_cidrs_text) }
          : {}),
        loopback_ja4_header: loopback_ja4_header.trim() || null,
        trusted_private_networks: parseNetworkLines(
          trusted_private_networks_text
        ),
      })
      // The server normalizes entries (bare IPs gain /32, host bits are
      // cleared). Resetting with the saved values leaves nothing dirty, so
      // the refetch's reset above then shows the stored form everywhere and
      // the textarea ends up showing what is enforced.
      reset({
        ...data,
        trusted_proxy_cidrs_text: (saved.trusted_proxy_cidrs ?? []).join('\n'),
        loopback_ja4_header: saved.loopback_ja4_header ?? '',
        trusted_private_networks_text: (
          saved.trusted_private_networks ?? []
        ).join('\n'),
      })
      toast.success(t('settingsSecurity.savedToast'))
    } catch {
      // useUpdateSettings already surfaces the server's validation detail.
    }
  }

  if (isLoading) {
    return <SettingsFormSkeleton label={t('settingsSecurity.loadingLabel')} />
  }

  if (error) {
    return (
      <SettingsLoadFailure
        error={error}
        onRetry={isForbiddenRead(error) ? undefined : () => void refetch()}
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('settingsSecurity.pageTitle')} />
      <SecurityBaselineCard />
      <SettingsSection
        title={t('settingsSecurity.adminGateTitle')}
        description={t('settingsSecurity.adminGateDesc')}
        icon={LockKeyhole}
      >
        <AdminGateCard />
      </SettingsSection>
      {/* Outside the form below: Shield settings save as they change. */}
      <SettingsSection
        id="shield"
        title={t('settingsSecurity.shieldTitle')}
        description={t('settingsSecurity.shieldDesc')}
        icon={Shield}
      >
        <ShieldPlatformSettings />
      </SettingsSection>
      {/* The rule a group draws above itself is dropped for the first group in
          a container, so the form draws the one between Shield and its groups. */}
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6 border-t pt-8"
      >
        <SettingsSection
          id="setting-response-branding"
          title={t('settingsSecurity.responsePrivacyTitle')}
          icon={Shield}
        >
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="expose-platform-identity">
              {t('settingsSecurity.exposeBrandingLabel')}
            </Label>
            <Switch
              id="expose-platform-identity"
              checked={exposePlatformIdentity}
              onCheckedChange={(checked) =>
                setValue('expose_platform_identity', checked, {
                  shouldDirty: true,
                })
              }
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {t('settingsSecurity.exposeBrandingHelp')}
          </p>
        </SettingsSection>
        <SettingsSection
          title={t('settingsSecurity.tlsPqcTitle')}
          description={t('settingsSecurity.tlsPqcDesc')}
          icon={Shield}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="tls-pqc-policy-switch">
                {t('settingsSecurity.tlsPqcPreferredLabel')}
              </Label>
              <Switch
                id="tls-pqc-policy-switch"
                checked={tlsPqcPolicy !== 'classical_only'}
                onCheckedChange={(checked) =>
                  setValue(
                    'tls_pqc_policy',
                    checked ? 'pqc_preferred' : 'classical_only',
                    { shouldDirty: true }
                  )
                }
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {t('settingsSecurity.tlsPqcHelp')}
            </p>
            <div>
              <Link
                to="/settings/pqc"
                className="text-sm font-medium text-primary hover:underline"
              >
                {t('settings.pqc.openOverview')} →
              </Link>
            </div>
          </div>
        </SettingsSection>
        <SettingsSection
          title={
            locale === 'zh-CN'
              ? '登录人机验证（ALTCHA PoW）'
              : 'Login Proof-of-Work Verification (ALTCHA)'
          }
          description={
            locale === 'zh-CN'
              ? '完全自托管、零第三方外联的本地工作量证明，自动拦截针对登录与找回密码接口的撞库与暴力脚本。'
              : 'Self-hosted, zero-external-network proof-of-work challenge protecting login and password reset endpoints.'
          }
          icon={Shield}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="auth-captcha-enabled">
                {locale === 'zh-CN'
                  ? '启用登录与找回密码人机验证'
                  : 'Enable login & password-reset PoW verification'}
              </Label>
              <Switch
                id="auth-captcha-enabled"
                checked={authCaptcha?.enabled ?? true}
                onCheckedChange={(checked) =>
                  setValue('auth_captcha.enabled', checked, {
                    shouldDirty: true,
                  })
                }
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {locale === 'zh-CN'
                ? '正常浏览器打开登录页时会在后台无感完成计算（约 0.3–0.6 秒）；不影响 OIDC SSO、CLI 设备流或 API Key / MCP 调用。关闭或降低强度需实例管理员权限。'
                : 'Normal browsers solve the challenge silently in the background (~0.3–0.6s). Does not affect OIDC SSO, CLI device flow, or API Key / MCP requests. Disabling or weakening requires instance administrator privileges.'}
            </p>
            {(authCaptcha?.enabled ?? true) && (
              <div className="grid gap-4 pt-1 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="auth-captcha-mode">
                    {locale === 'zh-CN' ? '触发模式' : 'Trigger Mode'}
                  </Label>
                  <Select
                    value={authCaptcha?.mode ?? 'always'}
                    onValueChange={(value: 'always' | 'after_failures') =>
                      setValue('auth_captcha.mode', value, {
                        shouldDirty: true,
                      })
                    }
                  >
                    <SelectTrigger id="auth-captcha-mode">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="always">
                        {locale === 'zh-CN'
                          ? '始终验证（推荐）'
                          : 'Always verify (Recommended)'}
                      </SelectItem>
                      <SelectItem value="after_failures">
                        {locale === 'zh-CN'
                          ? '连续失败后触发'
                          : 'Trigger after failed attempts'}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="auth-captcha-difficulty">
                    {locale === 'zh-CN' ? '计算难度' : 'Difficulty'}
                  </Label>
                  <Select
                    value={authCaptcha?.difficulty ?? 'standard'}
                    onValueChange={(value: 'low' | 'standard' | 'high') =>
                      setValue('auth_captcha.difficulty', value, {
                        shouldDirty: true,
                      })
                    }
                  >
                    <SelectTrigger id="auth-captcha-difficulty">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">
                        {locale === 'zh-CN' ? '低（最快 · ~0.15s）' : 'Low (Fastest · ~0.15s)'}
                      </SelectItem>
                      <SelectItem value="standard">
                        {locale === 'zh-CN'
                          ? '标准（推荐 · ~0.4s）'
                          : 'Standard (Recommended · ~0.4s)'}
                      </SelectItem>
                      <SelectItem value="high">
                        {locale === 'zh-CN'
                          ? '高（强防刷 · ~1.0s）'
                          : 'High (Strongest · ~1.0s)'}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {authCaptcha?.mode === 'after_failures' && (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="auth-captcha-threshold">
                      {locale === 'zh-CN'
                        ? '连续失败阈值（1–20 次）'
                        : 'Failed Attempts Threshold (1–20)'}
                    </Label>
                    <Input
                      id="auth-captcha-threshold"
                      type="number"
                      min={1}
                      max={20}
                      className="max-w-[160px]"
                      value={authCaptcha?.failure_threshold ?? 3}
                      onChange={(e) => {
                        const parsed = Number.parseInt(e.target.value, 10)
                        if (!Number.isNaN(parsed)) {
                          setValue(
                            'auth_captcha.failure_threshold',
                            Math.min(20, Math.max(1, parsed)),
                            { shouldDirty: true }
                          )
                        }
                      }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </SettingsSection>
        <SettingsSection
          title={t('settingsSecurity.proxyClientIpTitle')}
          description={t('settingsSecurity.proxyClientIpDesc')}
          icon={LockKeyhole}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="trust-loopback-forwarded-ip">
                {t('settingsSecurity.trustLoopbackLabel')}
              </Label>
              <Switch
                id="trust-loopback-forwarded-ip"
                checked={trustLoopbackForwardedIp}
                onCheckedChange={(checked) =>
                  setValue('trust_loopback_forwarded_ip', checked, {
                    shouldDirty: true,
                  })
                }
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {t('settingsSecurity.trustLoopbackHelp')}
            </p>
            <div
              id="setting-trusted-proxy-cidrs"
              className="space-y-3 scroll-mt-24"
            >
              <Label htmlFor="trusted-proxy-cidrs">
                {t('settingsSecurity.trustedProxyCidrsLabel')}
              </Label>
              <Textarea
                id="trusted-proxy-cidrs"
                placeholder={'10.20.0.0/16\n2001:db8:1::/48'}
                className="font-mono text-sm"
                aria-invalid={
                  errors.trusted_proxy_cidrs_text ? true : undefined
                }
                aria-describedby={
                  errors.trusted_proxy_cidrs_text
                    ? 'trusted-proxy-error'
                    : undefined
                }
                {...register('trusted_proxy_cidrs_text', {
                  validate: (value) => validateProxyRanges(value, t),
                })}
              />
              {errors.trusted_proxy_cidrs_text && (
                <p
                  id="trusted-proxy-error"
                  className="text-xs text-destructive"
                >
                  {errors.trusted_proxy_cidrs_text.message}
                </p>
              )}
              <p className="text-sm text-muted-foreground">
                {t('settingsSecurity.trustedProxyCidrsHelp')}
              </p>
            </div>
            <Label htmlFor="loopback-ja4-header">
              {t('settingsSecurity.ja4HeaderLabel')}
            </Label>
            <Input
              id="loopback-ja4-header"
              className="font-mono text-sm"
              placeholder="x-ja4"
              aria-invalid={errors.loopback_ja4_header ? true : undefined}
              aria-describedby={
                errors.loopback_ja4_header ? 'loopback-ja4-error' : undefined
              }
              {...register('loopback_ja4_header', {
                validate: (value) => validateLoopbackJa4Header(value, t),
              })}
            />
            {errors.loopback_ja4_header && (
              <p id="loopback-ja4-error" className="text-xs text-destructive">
                {errors.loopback_ja4_header.message}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              {t('settingsSecurity.ja4HeaderHelp')}
            </p>
          </div>
        </SettingsSection>
        <SettingsSection
          id="trusted-private-network-settings"
          title={t('settingsSecurity.trustedPrivateNetworksTitle')}
          description={t('settingsSecurity.trustedPrivateNetworksDesc')}
          icon={Network}
        >
          <div className="space-y-3">
            <Label htmlFor="trusted-private-networks">
              {t('settingsSecurity.trustedPrivateNetworksLabel')}
            </Label>
            <Textarea
              id="trusted-private-networks"
              rows={4}
              className="font-mono text-sm"
              placeholder={'192.168.1.20\n10.0.0.5/32\nfd12::5/128'}
              {...register('trusted_private_networks_text')}
            />
            <p className="text-sm text-muted-foreground">
              {t('settingsSecurity.trustedPrivateNetworksHelp1')}
            </p>
            <p className="text-sm text-muted-foreground">
              {t('settingsSecurity.trustedPrivateNetworksHelp2Prefix')}
              <code>/32</code>
              {t('settingsSecurity.trustedPrivateNetworksHelp2Mid')}
              <code>/128</code>
              {t('settingsSecurity.trustedPrivateNetworksHelp2Suffix')}
            </p>
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>
                {t('settingsSecurity.trustedPrivateNetworksWarnTitle')}
              </AlertTitle>
              <AlertDescription>
                {t('settingsSecurity.trustedPrivateNetworksWarnDesc')}
              </AlertDescription>
            </Alert>
          </div>
        </SettingsSection>
        <SecuritySettings
          control={control}
          register={register}
          setValue={setValue}
          securityHeaders={securityHeaders}
          rateLimiting={rateLimiting}
        />
        <SaveRow
          sticky
          dirty={isDirty}
          saving={isSubmitting}
          disabled={!isValid}
        />
      </form>
    </div>
  )
}
