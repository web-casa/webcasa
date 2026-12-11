// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Link } from 'react-router'
import { AlertTriangle } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Checkbox } from '@/components/ui/checkbox'
import { CopyButton } from '@/components/ui/copy-button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n, type TranslationKey } from '@/i18n'
import type { WorkerInstall, WorkerOs } from '@/lib/worker-join-script'

const OS_CHOICES: {
  value: WorkerOs
  labelKey: TranslationKey
  descriptionKey: TranslationKey
}[] = [
  {
    value: 'linux',
    labelKey: 'nodesJoin.script.os.linuxLabel',
    descriptionKey: 'nodesJoin.script.os.linuxDescription',
  },
  {
    value: 'macos',
    labelKey: 'nodesJoin.script.os.macosLabel',
    descriptionKey: 'nodesJoin.script.os.macosDescription',
  },
]

/**
 * Which machine is being added, asked before anyone creates a command: a
 * Linux worker installs and runs as root, a Mac (ADR 090) as the user whose
 * Docker app holds its containers. Both dial this server, so neither needs
 * an address this server can reach.
 */
export function WorkerOsChoice({
  value,
  onChange,
}: {
  value: WorkerOs
  onChange: (value: WorkerOs) => void
}) {
  const { t } = useI18n()
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">
        {t('nodesJoin.script.os.legend')}
      </legend>
      <RadioGroup
        value={value}
        onValueChange={(next) => onChange(next as WorkerOs)}
        className="gap-2"
      >
        {OS_CHOICES.map((choice) => (
          <div key={choice.value} className="flex items-start gap-2">
            <RadioGroupItem
              id={`join-os-${choice.value}`}
              value={choice.value}
              className="mt-0.5"
            />
            <Label
              htmlFor={`join-os-${choice.value}`}
              className="grid gap-0.5 font-normal"
            >
              <span className="text-sm">{t(choice.labelKey)}</span>
              <span className="text-xs text-muted-foreground">
                {t(choice.descriptionKey)}
              </span>
            </Label>
          </div>
        ))}
      </RadioGroup>
      <p className="text-xs text-muted-foreground">
        {t('nodesJoin.script.os.windowsPrefix')}
        <code>webcasa join --private-address &lt;ip&gt;</code>
        {t('nodesJoin.script.os.windowsMiddle')}
        <strong>{t('nodesJoin.addWorker.otherWays')}</strong>
        {t('nodesJoin.script.os.windowsSuffix')}
      </p>
    </fieldset>
  )
}

/**
 * `webcasa join` refuses a machine that is already a worker of another
 * control plane unless it gets `--force`. The choice is explicit because
 * moving the machine takes it away from its old cluster.
 */
export function ForceJoinOption({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  const { t } = useI18n()
  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2">
        <Checkbox
          id="join-force"
          checked={checked}
          onCheckedChange={(next) => onChange(next === true)}
          className="mt-0.5"
        />
        <Label htmlFor="join-force" className="grid gap-0.5 font-normal">
          <span className="text-sm">{t('nodesJoin.script.force.label')}</span>
          <span className="text-xs text-muted-foreground">
            {t('nodesJoin.script.force.descBefore')}
            <code>webcasa join</code>
            {t('nodesJoin.script.force.descMiddle')}
            <code>--force</code>
            {t('nodesJoin.script.force.descAfter')}
          </span>
        </Label>
      </div>
      {checked && (
        <Alert className="border-amber-500/30 bg-amber-500/5">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertTitle className="text-amber-700 dark:text-amber-400">
            {t('nodesJoin.script.force.warningTitle')}
          </AlertTitle>
          <AlertDescription className="text-amber-700 dark:text-amber-300">
            {t('nodesJoin.script.force.warningDescription')}
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}

/** The command to paste on the new machine, and which release it installs. */
export function WorkerJoinScript({
  command,
  install,
  pending = false,
  os = 'linux',
}: {
  command: string
  install: WorkerInstall
  /** Still reading the server's release, so the pin is not known yet. */
  pending?: boolean
  os?: WorkerOs
}) {
  const { t } = useI18n()
  if (pending) {
    return (
      <div className="space-y-2" aria-busy="true">
        <p className="text-sm text-muted-foreground">
          {t('nodesJoin.script.pending')}
        </p>
        <Skeleton className="h-20 w-full" />
      </div>
    )
  }
  return (
    <div className="space-y-2">
      {os === 'macos' ? (
        <p className="text-sm text-muted-foreground">
          {t('nodesJoin.script.pasteMacBefore')}
          <code>sudo</code>
          {t('nodesJoin.script.pasteMacAfter')}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t('nodesJoin.script.pasteLinuxBefore')}
          <code>sudo</code>
          {t('nodesJoin.script.pasteLinuxMiddle')}
          <code>sudo -H</code>
          {t('nodesJoin.script.pasteLinuxAfter')}
        </p>
      )}
      <div className="flex items-start gap-2 rounded-md bg-muted px-3 py-2 font-mono text-xs">
        <pre
          tabIndex={0}
          className="min-w-0 flex-1 overflow-x-auto whitespace-pre"
        >
          {command}
        </pre>
        <CopyButton minimal className="h-6 w-6 shrink-0" value={command} />
      </div>
      <WorkerInstallNote install={install} />
    </div>
  )
}

/** Which release an install command takes, and why. */
export function WorkerInstallNote({ install }: { install: WorkerInstall }) {
  const { t } = useI18n()
  switch (install.kind) {
    case 'release':
      return (
        <p className="text-xs text-muted-foreground">
          {t('nodesJoin.script.install.releaseBefore')}
          <code>{install.tag}</code>
          {t('nodesJoin.script.install.releaseAfter')}
        </p>
      )
    case 'nightly':
      return (
        <p className="text-xs text-muted-foreground">
          {t('nodesJoin.script.install.nightlyBefore')}
          <code>{install.after}</code>
          {t('nodesJoin.script.install.nightlyMiddle')}
          <code>{install.after}</code>
          {t('nodesJoin.script.install.nightlyAfter')}
        </p>
      )
    default:
      return <UnpinnedInstallNote />
  }
}

/** Said wherever an install could not be pinned to this server's release. */
export function UnpinnedInstallNote() {
  const { t } = useI18n()
  return (
    <p className="text-xs text-amber-700 dark:text-amber-300">
      {t('nodesJoin.script.install.unpinnedBefore')}
      <Link to="/settings/version" className="font-medium underline">
        {t('nodesJoin.script.install.versionPageLink')}
      </Link>
      {t('nodesJoin.script.install.unpinnedMiddle')}
      <code>bash -s -- &lt;version&gt;</code>
      {t('nodesJoin.script.install.unpinnedAfter')}
    </p>
  )
}
