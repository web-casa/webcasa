// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Button, type ButtonProps } from '@/components/ui/button'
import { CopyButton } from '@/components/ui/copy-button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useI18n } from '@/i18n'
import { useState } from 'react'

const INSTALLATIONS = [
  { id: 'apt', label: 'Ubuntu / Debian' },
  { id: 'rpm', label: 'Fedora / RHEL' },
  { id: 'desktop', label: 'Docker Desktop' },
  { id: 'container', label: 'Web.Casa in Docker' },
] as const

type Installation = (typeof INSTALLATIONS)[number]['id']

// The plugin package exists only in Docker's repository, which a host running
// its distribution's own Docker does not have: add it when it is missing. The
// package lists are refreshed before that check, and a Docker source that is
// already configured is never added again, since it may use another key and two
// keys for one repository break apt. apt lists the sources (--print-uris), so a
// backup or a disabled file does not count as configured. The distribution's Compose package owns
// the same file, so one transaction replaces it: a failed download leaves it in
// place. Docker itself and its containers are left alone.
const COMMANDS = {
  apt: `sudo sh -c '
set -e
. /etc/os-release
apt-get update
if [ -z "$(apt-cache madison docker-compose-plugin)" ]; then
  if apt-get update --print-uris | grep -q "//download[.]docker[.]com/"; then
    echo "The Docker repository configured in /etc/apt could not be reached or does not offer docker-compose-plugin for this system." >&2
    exit 1
  fi
  apt-get install -y ca-certificates curl
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL "https://download.docker.com/linux/$ID/gpg" -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/$ID $VERSION_CODENAME stable" > /etc/apt/sources.list.d/docker.list
  apt-get update
fi
# "package-" removes it in the same step that installs the plugin.
old=
for p in docker-compose docker-compose-v2; do
  if dpkg -s "$p" >/dev/null 2>&1; then old="$old $p-"; fi
done
apt-get install -y --no-install-recommends docker-compose-plugin $old
'`,
  rpm: `sudo sh -c '
set -e
. /etc/os-release
case "$ID" in fedora|rhel|centos) os=$ID ;; *) os=centos ;; esac
if [ ! -e /etc/yum.repos.d/docker-ce.repo ]; then
  curl -fsSL "https://download.docker.com/linux/$os/docker-ce.repo" -o /etc/yum.repos.d/docker-ce.repo
fi
if rpm -q docker-compose >/dev/null 2>&1; then
  dnf swap -y --refresh --setopt=install_weak_deps=False docker-compose docker-compose-plugin
else
  dnf install -y --refresh --setopt=install_weak_deps=False docker-compose-plugin
fi
'`,
}

interface ComposeUpgradeHelpProps {
  version?: string | null
  minimumVersion?: string
  variant?: ButtonProps['variant']
  className?: string
}

/** Shared recovery path from the platform banner and deployment diagnostics. */
export function ComposeUpgradeHelp({
  version,
  minimumVersion = '2.35.0',
  variant = 'outline',
  className,
}: ComposeUpgradeHelpProps) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [installation, setInstallation] = useState<Installation>('apt')
  const command =
    installation === 'apt' || installation === 'rpm'
      ? COMMANDS[installation]
      : null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant={variant} className={className}>
          {t('projectComposeCheck.upgrade.title')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('projectComposeCheck.upgrade.title')}</DialogTitle>
          <DialogDescription>
            {t('projectComposeCheck.upgrade.description', { minimumVersion })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          {version && (
            <p>
              {t('projectComposeCheck.upgrade.detectedVersion')}{' '}
              <span className="font-mono">{version}</span>
            </p>
          )}
          <div className="space-y-2">
            <p className="font-medium">
              {t('projectComposeCheck.upgrade.step1Title')}
            </p>
            <div
              role="group"
              aria-label={t('projectComposeCheck.upgrade.installationAria')}
              className="flex flex-wrap gap-2"
            >
              {INSTALLATIONS.map(({ id, label }) => (
                <Button
                  key={id}
                  size="sm"
                  variant={installation === id ? 'secondary' : 'outline'}
                  aria-pressed={installation === id}
                  onClick={() => setInstallation(id)}
                >
                  {id === 'container'
                    ? t('projectComposeCheck.upgrade.install.container')
                    : label}
                </Button>
              ))}
            </div>
          </div>

          {command && (
            <div className="space-y-2">
              <p>{t('projectComposeCheck.upgrade.linuxNote')}</p>
              <Command
                value={command}
                label={t('projectComposeCheck.upgrade.copyUpdateCommand')}
              />
              <p className="text-muted-foreground">
                {t('projectComposeCheck.upgrade.otherDistroBefore')}{' '}
                <a
                  href="https://docs.docker.com/compose/install/linux/#install-using-the-repository"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4"
                >
                  {t('projectComposeCheck.upgrade.otherDistroRepoLink')}
                </a>
                {t('projectComposeCheck.upgrade.otherDistroMid')}{' '}
                <a
                  href="https://docs.docker.com/compose/install/linux/#install-the-plugin-manually"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4"
                >
                  {t('projectComposeCheck.upgrade.otherDistroManualLink')}
                </a>
                {t('projectComposeCheck.upgrade.otherDistroAfter')}
              </p>
            </div>
          )}

          {installation === 'desktop' && (
            <p>
              {t('projectComposeCheck.upgrade.desktopBefore')}{' '}
              <a
                href="https://docs.docker.com/desktop/setup/install/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                {t('projectComposeCheck.upgrade.desktopLink')}
              </a>
              {t('projectComposeCheck.upgrade.desktopAfter')}
            </p>
          )}

          {installation === 'container' && (
            <p>
              {t('projectComposeCheck.upgrade.containerBefore')}{' '}
              <a
                href="https://docs.docker.com/compose/install/linux/#install-the-plugin-manually"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                {t('projectComposeCheck.upgrade.containerLink')}
              </a>
              {t('projectComposeCheck.upgrade.containerAfter')}
            </p>
          )}

          <div className="space-y-2">
            <p className="font-medium">
              {t('projectComposeCheck.upgrade.step2Title')}
            </p>
            <p className="text-muted-foreground">
              {t('projectComposeCheck.upgrade.step2Desc', { minimumVersion })}
            </p>
            <Command
              value="docker compose version"
              label={t('projectComposeCheck.upgrade.copyVersionCommand')}
            />
          </div>
          <div className="space-y-2">
            <p className="font-medium">
              {t('projectComposeCheck.upgrade.step3Title')}
            </p>
            <p className="text-muted-foreground">
              {t('projectComposeCheck.upgrade.step3Desc')}
            </p>
          </div>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{t('common.close')}</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Command({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex items-start gap-2 rounded-md border bg-muted/40 px-3 py-2">
      <code className="min-w-0 flex-1 whitespace-pre-wrap break-all font-mono text-xs">
        {value}
      </code>
      <CopyButton value={value} label={label} minimal className="shrink-0" />
    </div>
  )
}
