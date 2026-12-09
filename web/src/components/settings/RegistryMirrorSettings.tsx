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
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useI18n } from '@/i18n'
import { Container, Info } from 'lucide-react'
import { UseFormRegisterReturn } from 'react-hook-form'

interface RegistryMirrorSettingsProps {
  /**
   * The result of the host form's `register('registry_mirror_prefix')` call,
   * not the `register` function itself -- keeps this component decoupled
   * from the host page's full form-values type, which react-hook-form's
   * `Control`/`UseFormRegister` generics otherwise require to match exactly.
   */
  prefixField: UseFormRegisterReturn<'registry_mirror_prefix'>
  /** Current watched value, for the live example below the input. */
  currentPrefix: string | null | undefined
}

/**
 * Distinct from `DockerRegistrySettings` above: that one authenticates pulls
 * to one *named* private registry a user's own image reference already
 * points at. This rewrites Temps' own generated, otherwise-anonymous
 * `docker.io` references (autopack's `FROM node:22-slim`) for operators whose
 * internal registry is a path-prefixing reverse proxy rather than a
 * `registry-mirrors`-compatible pull-through cache.
 */
export function RegistryMirrorSettings({
  prefixField,
  currentPrefix,
}: RegistryMirrorSettingsProps) {
  const { t } = useI18n()
  const example = currentPrefix?.trim()
    ? currentPrefix.trim()
    : 'registry.example.com/docker'

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Container className="h-5 w-5" />
          {t('settingsRegistry.mirror.title')}
        </CardTitle>
        <CardDescription>
          {t('settingsRegistry.mirror.descPrefix')}
          <code>FROM node:22-slim</code>
          {t('settingsRegistry.mirror.descSuffix')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="registry-mirror-prefix">
            {t('settingsRegistry.mirror.prefixLabel')}
          </Label>
          <Input
            id="registry-mirror-prefix"
            type="text"
            placeholder="registry.example.com/docker"
            autoComplete="off"
            {...prefixField}
          />
          <p className="text-sm text-muted-foreground">
            <code>node:22-slim</code>
            {t('settingsRegistry.mirror.exampleMiddle')}
            <code>{example}/node:22-slim</code>
            {t('settingsRegistry.mirror.exampleSuffix')}
          </p>
        </div>

        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            {t('settingsRegistry.mirror.infoBeforeStrong')}
            <strong>{t('settingsRegistry.mirror.infoStrong')}</strong>
            {t('settingsRegistry.mirror.infoAfterStrong')}
            <code>registry-mirrors</code>
            {t('settingsRegistry.mirror.infoIn')}
            <code>/etc/docker/daemon.json</code>
            {t('settingsRegistry.mirror.infoBeforeLink')}
            <a
              href="https://temps.sh/docs/configure-a-docker-registry-mirror"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              {t('settingsRegistry.mirror.infoLink')}
            </a>
            {t('settingsRegistry.mirror.infoAfterLink')}
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  )
}
