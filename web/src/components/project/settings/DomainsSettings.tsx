// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { PageHeader } from '@/components/layout/PageContainer'
import {
  CustomDomainResponse,
  ProjectResponse,
  type DomainDeliveryBindingResponse,
} from '@/api/client'
import {
  deleteCustomDomainMutation,
  listCustomDomainsForProjectOptions,
  listCustomDomainsForProjectQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { RefreshButton } from '@/components/ui/refresh-button'
import { Skeleton } from '@/components/ui/skeleton'
import { DomainDeliveryBindings } from '@/components/domains/DomainDeliveryBindings'
import { DomainDeliverySetup } from '@/components/domains/DomainDeliverySetup'
import { ProjectDeliverySettings } from '@/components/domains/ProjectDeliverySettings'
import { deliveryError } from '@/components/domains/delivery-errors'
import { CustomDomainRow } from '@/components/domains/CustomDomainParts'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { KbdBadge } from '@/components/ui/kbd-badge'
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut'
import { useI18n } from '@/i18n'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ChevronDown, EllipsisVertical, Globe } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AddDomainDialog } from './AddDomainDialog'
import { EditDomainDialog } from './EditDomainDialog'

interface DomainsSettingsProps {
  project: ProjectResponse
}

export function DomainsSettings({ project }: DomainsSettingsProps) {
  const { t } = useI18n()
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editingDomain, setEditingDomain] = useState<
    CustomDomainResponse | undefined
  >()
  const [domainToDelete, setDomainToDelete] =
    useState<CustomDomainResponse | null>(null)
  const [deliveryOpen, setDeliveryOpen] = useState(false)
  // Bumped per opening so the always-mounted dialog starts from a fresh form
  // and preview for each target, without conditional mounting.
  const [deliverySession, setDeliverySession] = useState(0)
  const [deliveryTarget, setDeliveryTarget] = useState<{
    hostname: string
    environmentId?: number
    binding?: DomainDeliveryBindingResponse
  }>({ hostname: '' })
  const configureDelivery = (
    hostname = '',
    environmentId?: number,
    binding?: DomainDeliveryBindingResponse
  ) => {
    setDeliveryTarget({ hostname, environmentId, binding })
    setDeliverySession((session) => session + 1)
    setDeliveryOpen(true)
  }

  useKeyboardShortcut({
    key: 'n',
    callback: () => setIsAddDialogOpen(true),
  })

  const {
    data: customDomains,
    refetch: refetchCustomDomains,
    isPending,
    error,
  } = useQuery({
    ...listCustomDomainsForProjectOptions({
      path: {
        project_id: project.id,
      },
    }),
  })

  const refreshDomains = () => {
    void refetchCustomDomains()
  }

  const deleteDomain = useMutation({
    ...deleteCustomDomainMutation(),
    meta: {
      errorTitle: t('projectDomains.toast.deleteFailed'),
    },
    onSuccess: () => {
      toast.success(t('projectDomains.toast.deleted'))
      refreshDomains()
    },
  })

  const handleAddSuccess = () => {
    setIsAddDialogOpen(false)
    refreshDomains()
  }

  const handleEditSuccess = () => {
    setIsEditDialogOpen(false)
    setEditingDomain(undefined)
    refreshDomains()
  }

  const handleDelete = (domainId: number) => {
    deleteDomain.mutate({
      path: {
        project_id: project.id,
        domain_id: domainId,
      },
    })
  }
  const domains = customDomains?.domains ?? []
  const domainMenu = (domain: CustomDomainResponse) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="-my-1 h-8 w-8 shrink-0"
          aria-label={t('projectDomains.actionsAria', {
            domain: domain.domain,
          })}
        >
          <EllipsisVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => {
            setEditingDomain(domain)
            setIsEditDialogOpen(true)
          }}
        >
          {t('common.edit')}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() =>
            configureDelivery(domain.domain, domain.environment?.id)
          }
        >
          {t('projectDomains.configureDelivery')}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive"
          onClick={() => setDomainToDelete(domain)}
        >
          {t('common.delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('projectDomains.title')}
        actions={
          <>
            <RefreshButton
              queryKeys={[
                listCustomDomainsForProjectQueryKey({
                  path: { project_id: project.id },
                }),
                // The managed-delivery rows under DNS and CDN, not its form.
                ['delivery-bindings', project.id],
              ]}
            />
            <Button onClick={() => setIsAddDialogOpen(true)}>
              {t('projectDomains.addDomain')}
              <KbdBadge keys={['N']} className="ml-2 hidden sm:inline-flex" />
            </Button>
          </>
        }
      />

      {error && (
        <Alert variant="destructive">
          <AlertDescription>
            {deliveryError(error)}{' '}
            <Button variant="link" onClick={() => refetchCustomDomains()}>
              {t('common.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : domains.length > 0 ? (
        <ul className="divide-y rounded-lg border">
          {domains.map((domain) => (
            <CustomDomainRow
              key={domain.id}
              domain={domain}
              menu={domainMenu}
            />
          ))}
        </ul>
      ) : (
        !error && (
          <EmptyState
            size="compact"
            icon={Globe}
            title={t('projectDomains.emptyTitle')}
            description={t('projectDomains.emptyDescription')}
            action={
              <Button onClick={() => setIsAddDialogOpen(true)}>
                {t('projectDomains.addDomain')}
                <KbdBadge keys={['N']} className="ml-2 hidden sm:inline-flex" />
              </Button>
            }
          />
        )
      )}

      <Collapsible className="border-t pt-6">
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="group w-full justify-between px-0">
            {t('projectDomains.dnsCdnTitle')}
            <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
          </Button>
        </CollapsibleTrigger>
        <p className="text-sm text-muted-foreground">
          {t('projectDomains.dnsCdnDescription')}
        </p>
        <CollapsibleContent
          role="region"
          aria-label={t('projectDomains.dnsCdnTitle')}
          className="space-y-6 pt-4"
        >
          <Button variant="outline" onClick={() => configureDelivery()}>
            {t('projectDomains.configureDelivery')}
          </Button>
          <ProjectDeliverySettings projectId={project.id} />
          <DomainDeliveryBindings
            projectId={project.id}
            onConfigure={configureDelivery}
          />
        </CollapsibleContent>
      </Collapsible>

      <AddDomainDialog
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        project={project}
        onSuccess={handleAddSuccess}
      />

      <DomainDeliverySetup
        key={deliverySession}
        projectId={project.id}
        open={deliveryOpen}
        onOpenChange={(open) => {
          setDeliveryOpen(open)
          if (!open) refreshDomains()
        }}
        initialHostname={deliveryTarget.hostname}
        initialEnvironmentId={deliveryTarget.environmentId}
        initialBinding={deliveryTarget.binding}
      />

      <EditDomainDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        project={project}
        domain={editingDomain}
        onSuccess={handleEditSuccess}
      />

      <ConfirmDeleteDialog
        open={domainToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setDomainToDelete(null)
        }}
        resourceType={t('projectDomains.delete.resourceType')}
        resourceName={domainToDelete?.domain ?? ''}
        consequences={t('projectDomains.delete.consequences', {
          slug: project.slug,
        })}
        onConfirm={() => {
          if (domainToDelete) handleDelete(domainToDelete.id)
          setDomainToDelete(null)
        }}
      />
    </div>
  )
}
