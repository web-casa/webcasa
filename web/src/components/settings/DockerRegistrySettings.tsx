// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { AlertCircle, Key, Lock } from 'lucide-react'
import { Control, UseFormRegister, UseFormSetValue } from 'react-hook-form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useI18n } from '@/i18n'

export interface DockerRegistrySettings {
  enabled: boolean
  registry_url: string | null
  username: string | null
  password: string | null
  tls_verify: boolean
  ca_certificate: string | null
}

interface DockerRegistryFormValues {
  docker_registry: DockerRegistrySettings
  // Present only so this type matches `DockerRegistryPage`'s form values
  // exactly -- react-hook-form's `Control`/`UseFormRegister` generics require
  // an exact match, and the page also has a `RegistryMirrorSettings` section.
  // Unused by this component.
  registry_mirror_prefix: string | null
}

interface DockerRegistrySettingsProps {
  control: Control<DockerRegistryFormValues>
  register: UseFormRegister<DockerRegistryFormValues>
  setValue: UseFormSetValue<DockerRegistryFormValues>
  dockerRegistry: DockerRegistrySettings | undefined
}

export function DockerRegistrySettings({
  register,
  setValue,
  dockerRegistry,
}: DockerRegistrySettingsProps) {
  const { t } = useI18n()
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Key className="h-5 w-5" />
          {t('settingsRegistry.cardTitle')}
        </CardTitle>
        <CardDescription>{t('settingsRegistry.cardDesc')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="docker-registry-enabled">
              {t('settingsRegistry.enableLabel')}
            </Label>
            <p className="text-sm text-muted-foreground">
              {t('settingsRegistry.enableDesc')}
            </p>
          </div>
          <Switch
            id="docker-registry-enabled"
            checked={dockerRegistry?.enabled}
            onCheckedChange={(checked) =>
              setValue('docker_registry.enabled', checked, {
                shouldDirty: true,
              })
            }
          />
        </div>

        {dockerRegistry?.enabled && (
          <>
            <Separator />

            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {t('settingsRegistry.accessibilityNotice')}
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label htmlFor="registry-url">
                {t('settingsRegistry.urlLabel')}
              </Label>
              <Input
                id="registry-url"
                type="url"
                placeholder="https://registry.example.com"
                {...register('docker_registry.registry_url')}
              />
              <p className="text-sm text-muted-foreground">
                {t('settingsRegistry.urlHelp')}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="registry-username">
                  {t('settingsRegistry.usernameLabel')}
                </Label>
                <Input
                  id="registry-username"
                  type="text"
                  placeholder={t('settingsRegistry.usernamePlaceholder')}
                  autoComplete="off"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  {...register('docker_registry.username')}
                />
                <p className="text-sm text-muted-foreground">
                  {t('settingsRegistry.usernameHelp')}
                </p>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="registry-password"
                  className="flex items-center gap-2"
                >
                  <Lock className="h-4 w-4" />
                  {t('settingsRegistry.passwordLabel')}
                </Label>
                <Input
                  id="registry-password"
                  type="password"
                  placeholder="••••••••"
                  autoComplete="new-password"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  {...register('docker_registry.password')}
                />
                <p className="text-sm text-muted-foreground">
                  {t('settingsRegistry.passwordHelp')}
                </p>
              </div>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="tls-verify">
                  {t('settingsRegistry.tlsVerifyLabel')}
                </Label>
                <p className="text-sm text-muted-foreground">
                  {t('settingsRegistry.tlsVerifyDesc')}
                </p>
              </div>
              <Switch
                id="tls-verify"
                checked={dockerRegistry?.tls_verify ?? true}
                onCheckedChange={(checked) =>
                  setValue('docker_registry.tls_verify', checked, {
                    shouldDirty: true,
                  })
                }
              />
            </div>

            {!dockerRegistry?.tls_verify && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {t('settingsRegistry.tlsDisabledWarning')}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="ca-certificate">
                {t('settingsRegistry.caCertLabel')}
              </Label>
              <Textarea
                id="ca-certificate"
                placeholder="-----BEGIN CERTIFICATE-----&#10;MIIDXTCCAkWgAwIBAgIJAJC1/...&#10;-----END CERTIFICATE-----"
                className="font-mono text-sm"
                rows={6}
                {...register('docker_registry.ca_certificate')}
              />
              <p className="text-sm text-muted-foreground">
                {t('settingsRegistry.caCertHelp')}
              </p>
            </div>

            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>{t('settingsRegistry.tipsTitle')}</strong>
                <ul className="list-disc list-inside mt-2 space-y-1 text-xs">
                  <li>
                    <strong>{t('settingsRegistry.tipDockerHubTitle')}</strong>{' '}
                    {t('settingsRegistry.tipDockerHubBody')}
                  </li>
                  <li>
                    <strong>{t('settingsRegistry.tipPrivateTitle')}</strong>{' '}
                    {t('settingsRegistry.tipPrivateBody')}
                  </li>
                  <li>
                    <strong>{t('settingsRegistry.tipSelfSignedTitle')}</strong>{' '}
                    {t('settingsRegistry.tipSelfSignedBody')}
                  </li>
                  <li>
                    <strong>{t('settingsRegistry.tipAcrTitle')}</strong>{' '}
                    {t('settingsRegistry.tipAcrBody')}
                  </li>
                  <li>
                    <strong>{t('settingsRegistry.tipEcrTitle')}</strong>{' '}
                    {t('settingsRegistry.tipEcrBody')}
                  </li>
                </ul>
              </AlertDescription>
            </Alert>
          </>
        )}

        {!dockerRegistry?.enabled && (
          <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
            {t('settingsRegistry.disabledNotice')}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
