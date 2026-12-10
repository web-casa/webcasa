// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { HighlightedCode } from '@/components/ui/code-block'
import { AuditLogUserInfo } from '@/api/client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TableCell, TableRow } from '@/components/ui/table'
import { useI18n, type I18nContextValue, type TranslationKey } from '@/i18n'
import { pluginAuditActor } from '@/lib/plugin-audit-actor'
import {
  VISITOR_ENRICHED_OPERATION,
  deploymentTokenAuditActor,
  type DeploymentTokenAuditActor,
} from '@/lib/visitor-enrich-audit'
import { groupHref } from '@/lib/terminology'
import { cn } from '@/lib/utils'
import { ChevronDown, ChevronRight, KeyRound, Plug } from 'lucide-react'
import { ReactNode, useState } from 'react'
import { Link } from 'react-router'
import {
  type AuditLogItemProps,
  humanize,
  categorize,
  CATEGORY_META,
  getCategoryLabel,
  getVaultAuditLabel,
  formatDeploymentTokenLabel,
} from './AuditLogItem-shared'
import { IpLink } from '@/components/data-display/IpLink'

type AuditI18n = Pick<I18nContextValue, 't' | 'tPlural'>

const LINK_SENTINEL = '\uE000LINK\uE001'
const MAX_LISTED_VISITOR_KEYS = 3
const MAX_VISITOR_KEY_LENGTH = 40

function truncateDisplay(value: string, maxLength = 80): string {
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value
}

function get<T>(
  data: Record<string, unknown> | undefined,
  key: string
): T | undefined {
  return data?.[key] as T | undefined
}

function injectNode(text: string, node: ReactNode): ReactNode {
  const index = text.indexOf(LINK_SENTINEL)
  if (index === -1) return text
  return (
    <>
      {text.slice(0, index)}
      {node}
      {text.slice(index + LINK_SENTINEL.length)}
    </>
  )
}

function projectLink(slug: string): ReactNode {
  return (
    <Link to={`/projects/${slug}`} className="text-primary hover:underline">
      {slug}
    </Link>
  )
}

/** A project (group) by slug; linked unless it no longer exists. */
function groupRef(
  slug: string | undefined,
  linked: boolean,
  t: AuditI18n['t']
): ReactNode {
  if (!slug) return t('auditItem.group.aProject')
  if (!linked) return t('auditItem.group.projectNamed', { slug })
  return (
    <>
      {t('auditItem.group.projectPrefix')}
      <Link to={groupHref(slug)} className="text-primary hover:underline">
        {slug}
      </Link>
    </>
  )
}

/**
 * Project group events. They carry the group's slug, and service ids (not
 * slugs) for the services involved.
 */
function describeGroupEvent(
  op: string,
  data: Record<string, unknown> | undefined,
  { t, tPlural }: AuditI18n
): ReactNode | undefined {
  const group = get<string>(data, 'group_slug')
  const serviceId = get<number>(data, 'project_id')
  const serviceIds = get<number[]>(data, 'project_ids') ?? []
  const variable = get<string>(data, 'variable_key')
  const repository = get<string>(data, 'repository')
  const route = get<string>(data, 'path_route')
  const service =
    serviceId != null
      ? t('auditItem.group.serviceWithId', { id: serviceId })
      : t('auditItem.group.aService')
  const services = (n: number) =>
    tPlural(
      n,
      'auditItem.group.serviceCount.one',
      'auditItem.group.serviceCount.other'
    )
  const template = get<string>(data, 'template')
  const run = get<number>(data, 'instantiation_id')
  const templateLabel = template
    ? t('auditItem.group.templateNamed', { name: template })
    : t('auditItem.group.aTemplate')
  const runLabel =
    run != null
      ? t('auditItem.group.templateRun', { template: templateLabel, run })
      : templateLabel

  switch (op) {
    case 'TEMPLATE_INSTANTIATION_STARTED':
      return group
        ? injectNode(
            t('auditItem.group.templateStartedIn', {
              run: runLabel,
              group: LINK_SENTINEL,
            }),
            groupRef(group, true, t)
          )
        : t('auditItem.group.templateStarted', { run: runLabel })
    case 'TEMPLATE_INSTANTIATION_RETRIED':
      return group
        ? injectNode(
            t('auditItem.group.templateRetriedIn', {
              run: runLabel,
              group: LINK_SENTINEL,
            }),
            groupRef(group, true, t)
          )
        : t('auditItem.group.templateRetried', { run: runLabel })
    case 'PROJECT_GROUP_CREATED':
      return serviceIds.length > 0
        ? injectNode(
            t('auditItem.group.createdWithServices', {
              group: LINK_SENTINEL,
              services: services(serviceIds.length),
            }),
            groupRef(group, true, t)
          )
        : injectNode(
            t('auditItem.group.created', { group: LINK_SENTINEL }),
            groupRef(group, true, t)
          )
    case 'PROJECT_GROUP_UPDATED':
      return injectNode(
        t('auditItem.group.updated', { group: LINK_SENTINEL }),
        groupRef(group, true, t)
      )
    case 'PROJECT_GROUP_DELETED': {
      const deletedGroup = groupRef(group, false, t) as string
      return serviceIds.length > 0
        ? t('auditItem.group.deletedUngrouped', {
            group: deletedGroup,
            services: services(serviceIds.length),
          })
        : t('auditItem.group.deleted', { group: deletedGroup })
    }
    case 'PROJECT_GROUP_PROJECT_ADDED': {
      const previous = get<number>(data, 'previous_group_id')
      return previous != null
        ? injectNode(
            t('auditItem.group.serviceAddedMoved', {
              service,
              group: LINK_SENTINEL,
              previous,
            }),
            groupRef(group, true, t)
          )
        : injectNode(
            t('auditItem.group.serviceAdded', {
              service,
              group: LINK_SENTINEL,
            }),
            groupRef(group, true, t)
          )
    }
    case 'PROJECT_GROUP_PROJECT_REMOVED':
      return injectNode(
        t('auditItem.group.serviceRemoved', {
          service,
          group: LINK_SENTINEL,
        }),
        groupRef(group, true, t)
      )
    case 'PROJECT_GROUP_ENV_VAR_CREATED':
      return variable
        ? injectNode(
            t('auditItem.group.envVarCreatedNamed', {
              variable,
              group: LINK_SENTINEL,
            }),
            groupRef(group, true, t)
          )
        : injectNode(
            t('auditItem.group.envVarCreated', { group: LINK_SENTINEL }),
            groupRef(group, true, t)
          )
    case 'PROJECT_GROUP_ENV_VAR_UPDATED':
      return variable
        ? injectNode(
            t('auditItem.group.envVarUpdatedNamed', {
              variable,
              group: LINK_SENTINEL,
            }),
            groupRef(group, true, t)
          )
        : injectNode(
            t('auditItem.group.envVarUpdated', { group: LINK_SENTINEL }),
            groupRef(group, true, t)
          )
    case 'PROJECT_GROUP_ENV_VAR_DELETED':
      return variable
        ? injectNode(
            t('auditItem.group.envVarDeletedNamed', {
              variable,
              group: LINK_SENTINEL,
            }),
            groupRef(group, true, t)
          )
        : injectNode(
            t('auditItem.group.envVarDeleted', { group: LINK_SENTINEL }),
            groupRef(group, true, t)
          )
    case 'PROJECT_GROUP_REPOSITORY_SET':
      if (repository && serviceIds.length > 0) {
        return injectNode(
          t('auditItem.group.repoSetWithRepoAndServices', {
            group: LINK_SENTINEL,
            repository,
            services: services(serviceIds.length),
          }),
          groupRef(group, true, t)
        )
      }
      if (repository) {
        return injectNode(
          t('auditItem.group.repoSetWithRepo', {
            group: LINK_SENTINEL,
            repository,
          }),
          groupRef(group, true, t)
        )
      }
      if (serviceIds.length > 0) {
        return injectNode(
          t('auditItem.group.repoSetWithServices', {
            group: LINK_SENTINEL,
            services: services(serviceIds.length),
          }),
          groupRef(group, true, t)
        )
      }
      return injectNode(
        t('auditItem.group.repoSet', { group: LINK_SENTINEL }),
        groupRef(group, true, t)
      )
    case 'PROJECT_GROUP_REPOSITORY_CLEARED':
      return injectNode(
        t('auditItem.group.repoCleared', { group: LINK_SENTINEL }),
        groupRef(group, true, t)
      )
    case 'PROJECT_GROUP_PROJECT_FOLLOWS_REPOSITORY':
      return injectNode(
        t('auditItem.group.followsRepo', {
          service,
          group: LINK_SENTINEL,
        }),
        groupRef(group, true, t)
      )
    case 'PROJECT_GROUP_PROJECT_UNFOLLOWS_REPOSITORY':
      return injectNode(
        t('auditItem.group.unfollowsRepo', {
          service,
          group: LINK_SENTINEL,
        }),
        groupRef(group, true, t)
      )
    case 'PROJECT_GROUP_ROUTE_ADDED':
      return route
        ? injectNode(
            t('auditItem.group.routeAddedNamed', {
              route,
              group: LINK_SENTINEL,
            }),
            groupRef(group, true, t)
          )
        : injectNode(
            t('auditItem.group.routeAdded', { group: LINK_SENTINEL }),
            groupRef(group, true, t)
          )
    case 'PROJECT_GROUP_ROUTE_REMOVED':
      return route
        ? injectNode(
            t('auditItem.group.routeRemovedNamed', {
              route,
              group: LINK_SENTINEL,
            }),
            groupRef(group, true, t)
          )
        : injectNode(
            t('auditItem.group.routeRemoved', { group: LINK_SENTINEL }),
            groupRef(group, true, t)
          )
    default:
      return undefined
  }
}

const PREVIEW_RETIRED_REASON_KEYS: Record<string, TranslationKey> = {
  branch_deleted: 'auditItem.preview.reason.branch_deleted',
  pull_request_closed: 'auditItem.preview.reason.pull_request_closed',
  pull_request_merged: 'auditItem.preview.reason.pull_request_merged',
}

function describePreviewRetired(
  data: Record<string, unknown> | undefined,
  t: AuditI18n['t']
): string {
  const branch = get<string>(data, 'branch')
  const kind = get<{ kind?: string }>(data, 'reason')?.kind
  const subject = branch
    ? t('auditItem.preview.branchSubject', { branch })
    : t('auditItem.preview.genericSubject')
  const reasonKey =
    kind &&
    Object.prototype.hasOwnProperty.call(PREVIEW_RETIRED_REASON_KEYS, kind)
      ? PREVIEW_RETIRED_REASON_KEYS[kind]
      : undefined
  return reasonKey
    ? t('auditItem.preview.retiredWithReason', {
        subject,
        reason: t(reasonKey),
      })
    : t('auditItem.preview.retired', { subject })
}

function describePermissionDenialLocalized(
  data: Record<string, unknown> | undefined,
  t: AuditI18n['t']
): string {
  const method = get<string>(data, 'method')
  const route = get<string>(data, 'route')
  const authSource = get<string>(data, 'auth_source')
  const attemptCount = get<number>(data, 'attempt_count')
  const target =
    [method, route].filter(Boolean).join(' ') ||
    t('auditItem.permissionDenied.aRequest')
  const source = authSource ? authSource.toLowerCase().replace(/_/g, ' ') : ''
  const hasMultipleAttempts = Boolean(attemptCount && attemptCount > 1)

  if (source && hasMultipleAttempts) {
    return t('auditItem.permissionDenied.withSourceAndAttempts', {
      target,
      source,
      count: attemptCount as number,
    })
  }
  if (source) {
    return t('auditItem.permissionDenied.withSource', { target, source })
  }
  if (hasMultipleAttempts) {
    return t('auditItem.permissionDenied.withAttempts', {
      target,
      count: attemptCount as number,
    })
  }
  return t('auditItem.permissionDenied.base', { target })
}

function asPlainRecord(data: unknown): Record<string, unknown> | null {
  if (typeof data === 'string') {
    try {
      return asPlainRecord(JSON.parse(data))
    } catch {
      return null
    }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  return data as Record<string, unknown>
}

function readFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function formatVisitorKeyList(
  names: unknown,
  reportedTotal: unknown,
  { t, tPlural }: AuditI18n
): string | null {
  const keys = Array.isArray(names)
    ? names.filter(
        (entry): entry is string =>
          typeof entry === 'string' && entry.length > 0
      )
    : []
  const reported = readFiniteNumber(reportedTotal)
  const total =
    reported != null && reported > keys.length ? reported : keys.length
  if (total === 0) return null

  const listed = keys
    .slice(0, MAX_LISTED_VISITOR_KEYS)
    .map((k) => truncateDisplay(k, MAX_VISITOR_KEY_LENGTH))
  if (listed.length === 0) {
    return tPlural(
      total,
      'auditItem.visitor.keyCount.one',
      'auditItem.visitor.keyCount.other'
    )
  }

  const remaining = total - listed.length
  return (
    remaining > 0
      ? [...listed, t('auditItem.visitor.moreKeys', { count: remaining })]
      : listed
  ).join(', ')
}

function describeVisitorEnrichmentLocalized(
  data: unknown,
  i18n: AuditI18n
): string {
  const { t } = i18n
  const record = asPlainRecord(data)
  const visitorRowId = readFiniteNumber(record?.visitor_row_id)
  const subject =
    visitorRowId != null
      ? t('auditItem.visitor.subjectWithId', { id: visitorRowId })
      : t('auditItem.visitor.subjectGeneric')

  const set = formatVisitorKeyList(
    record?.custom_data_keys,
    record?.custom_data_key_count,
    i18n
  )
  const removed = formatVisitorKeyList(
    record?.removed_keys,
    record?.removed_key_count,
    i18n
  )

  if (set && removed) {
    return t('auditItem.visitor.enrichedSetAndRemoved', {
      subject,
      set,
      removed,
    })
  }
  if (set) return t('auditItem.visitor.enrichedSet', { subject, set })
  if (removed) return t('auditItem.visitor.removedData', { subject, removed })
  return t('auditItem.visitor.enriched', { subject })
}

function describe(
  op: string,
  data: Record<string, unknown> | undefined,
  user: AuditLogUserInfo | undefined,
  i18n: AuditI18n
): ReactNode {
  const { t } = i18n
  if (
    op.startsWith('PROJECT_GROUP_') ||
    op.startsWith('TEMPLATE_INSTANTIATION_')
  ) {
    const described = describeGroupEvent(op, data, i18n)
    if (described !== undefined) return described
  }
  const slug = get<string>(data, 'slug')
  const name = get<string>(data, 'name')
  const projectSlug = get<string>(data, 'project_slug')
  const scope = get<string>(data, 'scope') // "global" | "project"
  // The API's "project" scope is a single service in console wording.
  const scopeLabel =
    !scope || scope === 'project'
      ? t('auditItem.op.scopeService')
      : scope === 'global'
        ? t('auditItem.op.scopeGlobal')
        : scope
  const serviceName = get<string>(data, 'service_name')
  const sourceName = get<string>(data, 'source_name')
  const username = get<string>(data, 'username')
  const role = get<string>(data, 'role')
  const status = get<string>(data, 'status')
  const backupId = get<string | number>(data, 'backup_id')
  const secretName = get<string>(data, 'secret_name')
  const domain = get<string>(data, 'domain')
  const imageRef = get<string>(data, 'image_ref')
  const containerId = get<string>(data, 'container_id')
  const action = get<string>(data, 'action')
  const agentSlug = get<string>(data, 'agent_slug')
  const webhookName = get<string>(data, 'webhook_name')
  const providerName = get<string>(data, 'provider_name')
  const sessionId = get<string | number>(data, 'session_id')
  const attemptedEmail = get<string>(data, 'attempted_email')
  const displayedAttemptedEmail = attemptedEmail
    ? truncateDisplay(attemptedEmail)
    : undefined
  const failureReason = get<string>(data, 'reason')

  const vaultLabel = getVaultAuditLabel(op, t)
  if (vaultLabel) return vaultLabel
  switch (op) {
    case 'EXTERNAL_PLUGIN_HOST_OPERATION_ALLOWED':
    case 'EXTERNAL_PLUGIN_HOST_OPERATION_DENIED':
    case 'EXTERNAL_PLUGIN_HOST_OPERATION_SUCCEEDED':
    case 'EXTERNAL_PLUGIN_HOST_OPERATION_FAILED': {
      const operation =
        typeof data?.operation === 'string'
          ? humanize(
              data.operation.replace(/([a-z0-9])([A-Z])/g, '$1_$2')
            ).toLowerCase()
          : t('auditItem.op.pluginHostOperationFallback')
      if (op.endsWith('_DENIED')) {
        return t('auditItem.op.pluginHostDenied', { operation })
      }
      if (op.endsWith('_SUCCEEDED')) {
        return t('auditItem.op.pluginHostCompleted', { operation })
      }
      if (op.endsWith('_FAILED')) {
        return t('auditItem.op.pluginHostFailed', { operation })
      }
      return t('auditItem.op.pluginHostAllowed', { operation })
    }
    case 'EXTERNAL_PLUGIN_GRANTS_CHANGED':
      return t('auditItem.op.pluginGrantsChanged')
    case 'EXTERNAL_PLUGIN_GRANTS_CHANGE_REQUESTED':
      return t('auditItem.op.pluginGrantsChangeRequested')
    case 'EXTERNAL_PLUGIN_INSTALL_GRANTS_APPROVED':
      return t('auditItem.op.pluginInstallGrantsApproved')
    // Auth
    case 'LOGIN_SUCCESS':
      return t('auditItem.op.loginSuccess')
    case 'LOGIN_FAILURE': {
      const prettyReason = failureReason
        ? humanize(failureReason).toLowerCase()
        : ''
      if (displayedAttemptedEmail && prettyReason) {
        return t('auditItem.op.loginFailureForReason', {
          email: displayedAttemptedEmail,
          reason: prettyReason,
        })
      }
      if (displayedAttemptedEmail) {
        return t('auditItem.op.loginFailureFor', {
          email: displayedAttemptedEmail,
        })
      }
      if (prettyReason) {
        return t('auditItem.op.loginFailureReason', { reason: prettyReason })
      }
      return t('auditItem.op.loginFailure')
    }
    case 'PERMISSION_DENIED':
      return describePermissionDenialLocalized(data, t)
    case 'USER_LOGOUT':
      return t('auditItem.op.userLogout')
    case 'AUTH_INITIATED':
      return t('auditItem.op.authInitiated')
    case 'AUTH_CALLBACK_SUCCESS':
      return t('auditItem.op.authCallbackSuccess')
    case 'AUTH_CALLBACK_FAILURE':
      return t('auditItem.op.authCallbackFailure')

    // Users
    case 'USER_CREATED':
      return username
        ? t('auditItem.op.userCreatedNamed', { username })
        : t('auditItem.op.userCreated')
    case 'USER_UPDATED':
      return username
        ? t('auditItem.op.userUpdatedNamed', { username })
        : t('auditItem.op.userUpdated')
    case 'USER_DELETED':
      return username
        ? t('auditItem.op.userDeletedNamed', { username })
        : t('auditItem.op.userDeleted')
    case 'USER_RESTORED':
      return username
        ? t('auditItem.op.userRestoredNamed', { username })
        : t('auditItem.op.userRestored')
    case 'ROLE_ASSIGNED':
      return username
        ? t('auditItem.op.roleAssignedNamed', {
            role: role ?? t('auditItem.op.unknownValue'),
            username,
          })
        : t('auditItem.op.roleAssigned', {
            role: role ?? t('auditItem.op.unknownValue'),
          })
    case 'ROLE_REMOVED':
      return username
        ? t('auditItem.op.roleRemovedNamed', {
            role: role ?? t('auditItem.op.unknownValue'),
            username,
          })
        : t('auditItem.op.roleRemoved', {
            role: role ?? t('auditItem.op.unknownValue'),
          })
    case 'ADMIN_PASSWORD_RESET':
      return t('auditItem.op.adminPasswordReset', {
        username: username ?? t('auditItem.op.aUser'),
      })

    // MFA
    case 'MFA_SETUP_STARTED':
      return t('auditItem.op.mfaSetupStarted', {
        name: user?.name ?? t('auditItem.op.defaultUser'),
      })
    case 'MFA_ENABLED':
      return t('auditItem.op.mfaEnabled', {
        name: user?.name ?? t('auditItem.op.defaultUser'),
      })
    case 'MFA_DISABLED':
      return t('auditItem.op.mfaDisabled', {
        name: user?.name ?? t('auditItem.op.defaultUser'),
      })
    case 'MFA_VERIFIED':
      return t('auditItem.op.mfaVerified', {
        name: user?.name ?? t('auditItem.op.defaultUser'),
      })
    case 'MFA_VERIFICATION_FAILED':
      return t('auditItem.op.mfaVerificationFailed')

    // External services
    case 'EXTERNAL_SERVICE_CREATED':
      return serviceName
        ? t('auditItem.op.extServiceCreatedNamed', { name: serviceName })
        : t('auditItem.op.extServiceCreated')
    case 'EXTERNAL_SERVICE_UPDATED':
      return serviceName
        ? t('auditItem.op.extServiceUpdatedNamed', { name: serviceName })
        : t('auditItem.op.extServiceUpdated')
    case 'EXTERNAL_SERVICE_DELETED':
      return serviceName
        ? t('auditItem.op.extServiceDeletedNamed', { name: serviceName })
        : t('auditItem.op.extServiceDeleted')
    case 'EXTERNAL_SERVICE_STATUS_CHANGED':
      return serviceName
        ? t('auditItem.op.extServiceStatusChangedNamed', {
            name: serviceName,
            status: status ?? t('auditItem.op.unknownValue'),
          })
        : t('auditItem.op.extServiceStatusChanged', {
            status: status ?? t('auditItem.op.unknownValue'),
          })
    case 'EXTERNAL_SERVICE_PROJECT_LINKED':
      return projectSlug
        ? injectNode(
            t('auditItem.op.extServiceLinked', { project: LINK_SENTINEL }),
            projectLink(projectSlug)
          )
        : t('auditItem.op.extServiceLinkedGeneric')
    case 'EXTERNAL_SERVICE_PROJECT_UNLINKED':
      return projectSlug
        ? injectNode(
            t('auditItem.op.extServiceUnlinked', { project: LINK_SENTINEL }),
            projectLink(projectSlug)
          )
        : t('auditItem.op.extServiceUnlinkedGeneric')

    // Projects
    case 'PROJECT_CREATED':
      return projectSlug
        ? injectNode(
            t('auditItem.op.projectCreated', { project: LINK_SENTINEL }),
            projectLink(projectSlug)
          )
        : t('auditItem.op.projectCreatedGeneric')
    case 'PROJECT_UPDATED':
      return projectSlug
        ? injectNode(
            t('auditItem.op.projectUpdated', { project: LINK_SENTINEL }),
            projectLink(projectSlug)
          )
        : t('auditItem.op.projectUpdatedGeneric')
    case 'PROJECT_DELETED':
      return t('auditItem.op.projectDeleted', {
        slug: projectSlug ?? t('auditItem.op.unknownValue'),
      })
    case 'PROJECT_GITHUB_UPDATED':
      return projectSlug
        ? injectNode(
            t('auditItem.op.projectGithubUpdated', { project: LINK_SENTINEL }),
            projectLink(projectSlug)
          )
        : t('auditItem.op.projectGithubUpdatedGeneric')
    case 'PROJECT_SETTINGS_UPDATED':
      return projectSlug
        ? injectNode(
            t('auditItem.op.projectSettingsUpdated', {
              project: LINK_SENTINEL,
            }),
            projectLink(projectSlug)
          )
        : t('auditItem.op.projectSettingsUpdatedGeneric')
    case 'ENVIRONMENT_SETTINGS_UPDATED':
      return projectSlug
        ? injectNode(
            t('auditItem.op.envSettingsUpdated', { project: LINK_SENTINEL }),
            projectLink(projectSlug)
          )
        : t('auditItem.op.envSettingsUpdatedGeneric')

    // Backups
    case 'S3_SOURCE_CREATED':
      return sourceName
        ? t('auditItem.op.s3SourceCreatedNamed', { name: sourceName })
        : t('auditItem.op.s3SourceCreated')
    case 'S3_SOURCE_UPDATED':
      return sourceName
        ? t('auditItem.op.s3SourceUpdatedNamed', { name: sourceName })
        : t('auditItem.op.s3SourceUpdated')
    case 'S3_SOURCE_DELETED':
      return sourceName
        ? t('auditItem.op.s3SourceDeletedNamed', { name: sourceName })
        : t('auditItem.op.s3SourceDeleted')
    case 'BACKUP_SCHEDULE_STATUS_CHANGED':
      return t('auditItem.op.backupScheduleStatusChanged', {
        status: status ?? t('auditItem.op.unknownValue'),
      })
    case 'BACKUP_RUN':
      return backupId != null
        ? t('auditItem.op.backupRunWithId', { id: backupId })
        : t('auditItem.op.backupRun')

    // Pipeline
    case 'PIPELINE_TRIGGERED':
      return projectSlug
        ? injectNode(
            t('auditItem.op.pipelineTriggered', { project: LINK_SENTINEL }),
            projectLink(projectSlug)
          )
        : t('auditItem.op.pipelineTriggeredGeneric')

    // Skills (new)
    case 'SKILL_CREATED':
      return slug
        ? t('auditItem.op.skillCreatedNamed', { scope: scopeLabel, slug })
        : t('auditItem.op.skillCreated', { scope: scopeLabel })
    case 'SKILL_UPDATED':
      return slug
        ? t('auditItem.op.skillUpdatedNamed', { scope: scopeLabel, slug })
        : t('auditItem.op.skillUpdated', { scope: scopeLabel })
    case 'SKILL_DELETED':
      return slug
        ? t('auditItem.op.skillDeletedNamed', { scope: scopeLabel, slug })
        : t('auditItem.op.skillDeleted', { scope: scopeLabel })
    case 'SKILL_UPLOADED':
      return slug
        ? t('auditItem.op.skillUploadedNamed', { scope: scopeLabel, slug })
        : t('auditItem.op.skillUploaded', { scope: scopeLabel })

    // MCP servers (new)
    case 'MCP_CREATED':
      return slug
        ? t('auditItem.op.mcpCreatedNamed', { scope: scopeLabel, slug })
        : t('auditItem.op.mcpCreated', { scope: scopeLabel })
    case 'MCP_UPDATED':
      return slug
        ? t('auditItem.op.mcpUpdatedNamed', { scope: scopeLabel, slug })
        : t('auditItem.op.mcpUpdated', { scope: scopeLabel })
    case 'MCP_DELETED':
      return slug
        ? t('auditItem.op.mcpDeletedNamed', { scope: scopeLabel, slug })
        : t('auditItem.op.mcpDeleted', { scope: scopeLabel })

    // Secrets
    case 'SECRET_UPSERTED':
      return secretName
        ? t('auditItem.op.secretUpsertedNamed', { name: secretName })
        : t('auditItem.op.secretUpserted')
    case 'SECRET_DELETED':
      return secretName
        ? t('auditItem.op.secretDeletedNamed', { name: secretName })
        : t('auditItem.op.secretDeleted')

    // Auth extras
    case 'PASSWORD_RESET':
      return t('auditItem.op.passwordReset')
    case 'EMAIL_VERIFIED':
      return t('auditItem.op.emailVerified')

    // Projects / environments extras
    case 'DEPLOYMENT_CONFIG_UPDATED':
      return projectSlug
        ? injectNode(
            t('auditItem.op.deploymentConfigUpdated', {
              project: LINK_SENTINEL,
            }),
            projectLink(projectSlug)
          )
        : t('auditItem.op.deploymentConfigUpdatedGeneric')
    case 'ENVIRONMENT_DELETED':
      return t('auditItem.op.environmentDeleted')
    case 'PREVIEW_ENVIRONMENT_RETIRED':
      return describePreviewRetired(data, t)
    case 'ENVIRONMENT_SLEEP_STATE_CHANGED':
      return status
        ? t('auditItem.op.environmentSleepStateChangedWithStatus', { status })
        : t('auditItem.op.environmentSleepStateChanged')

    // Deployments
    case 'DEPLOYMENT_ROLLBACK':
      return t('auditItem.op.deploymentRollback')
    case 'DEPLOYMENT_PAUSED':
      return t('auditItem.op.deploymentPaused')
    case 'DEPLOYMENT_RESUMED':
      return t('auditItem.op.deploymentResumed')
    case 'DEPLOYMENT_CANCELLED':
      return t('auditItem.op.deploymentCancelled')
    case 'DEPLOYMENT_TEARDOWN':
      return t('auditItem.op.deploymentTeardown')
    case 'DEPLOYMENT_PROMOTED':
      return t('auditItem.op.deploymentPromoted')
    case 'ENVIRONMENT_TEARDOWN':
      return t('auditItem.op.environmentTeardown')
    case 'DEPLOYMENT_OPERATION_EXECUTED':
      return action
        ? t('auditItem.op.deploymentOperationWithAction', { action })
        : t('auditItem.op.deploymentOperation')
    case 'DEPLOY_FROM_IMAGE':
      return imageRef
        ? t('auditItem.op.deployFromImageNamed', { image: imageRef })
        : t('auditItem.op.deployFromImage')
    case 'DEPLOY_FROM_STATIC':
      return t('auditItem.op.deployFromStatic')
    case 'DEPLOY_FROM_IMAGE_UPLOAD':
      return t('auditItem.op.deployFromImageUpload')
    case 'STATIC_BUNDLE_UPLOADED':
      return t('auditItem.op.staticBundleUploaded')
    case 'STATIC_BUNDLE_DELETED':
      return t('auditItem.op.staticBundleDeleted')
    case 'EXTERNAL_IMAGE_REGISTERED':
      return imageRef
        ? t('auditItem.op.externalImageRegisteredNamed', { image: imageRef })
        : t('auditItem.op.externalImageRegistered')
    case 'EXTERNAL_IMAGE_PUSHED':
      return imageRef
        ? t('auditItem.op.externalImagePushedNamed', { image: imageRef })
        : t('auditItem.op.externalImagePushed')
    case 'EXTERNAL_IMAGE_DELETED':
      return t('auditItem.op.externalImageDeleted')

    // Containers
    case 'CONTAINER_ACTION': {
      const verb = action ?? t('auditItem.op.containerActionFallback')
      return containerId
        ? t('auditItem.op.containerActionOnContainer', {
            verb,
            container: containerId.slice(0, 12),
          })
        : t('auditItem.op.containerAction', { verb })
    }

    // Workspaces
    case 'WORKSPACE_TERMINAL_ATTACHED':
      return sessionId != null
        ? t('auditItem.op.workspaceAttachedWithSession', { session: sessionId })
        : t('auditItem.op.workspaceAttached')
    case 'WORKSPACE_TERMINAL_DETACHED':
      return sessionId != null
        ? t('auditItem.op.workspaceDetachedWithSession', { session: sessionId })
        : t('auditItem.op.workspaceDetached')

    // Agents & Autofixer
    case 'AGENT_CREATED': {
      const agentName = agentSlug || name
      return agentName
        ? t('auditItem.op.agentCreatedNamed', { name: agentName })
        : t('auditItem.op.agentCreated')
    }
    case 'AGENT_UPDATED': {
      const agentName = agentSlug || name
      return agentName
        ? t('auditItem.op.agentUpdatedNamed', { name: agentName })
        : t('auditItem.op.agentUpdated')
    }
    case 'AGENT_DELETED': {
      const agentName = agentSlug || name
      return agentName
        ? t('auditItem.op.agentDeletedNamed', { name: agentName })
        : t('auditItem.op.agentDeleted')
    }
    case 'AGENT_RUN_TRIGGERED':
      return agentSlug
        ? t('auditItem.op.agentRunTriggeredNamed', { name: agentSlug })
        : t('auditItem.op.agentRunTriggered')
    case 'AUTOFIXER_ANALYSIS_STARTED':
      return t('auditItem.op.autofixerAnalysisStarted')
    case 'AUTOFIXER_FIX_STARTED':
      return t('auditItem.op.autofixerFixStarted')
    case 'AUTOFIXER_PR_CREATED':
      return t('auditItem.op.autofixerPrCreated')

    // Domains
    case 'DOMAIN_CREATED':
      return domain
        ? t('auditItem.op.domainCreatedNamed', { domain })
        : t('auditItem.op.domainCreated')
    case 'DOMAIN_DELETED':
      return domain
        ? t('auditItem.op.domainDeletedNamed', { domain })
        : t('auditItem.op.domainDeleted')
    case 'DOMAIN_PROVISIONED':
      return domain
        ? t('auditItem.op.domainProvisionedNamed', { domain })
        : t('auditItem.op.domainProvisioned')
    case 'DOMAIN_RENEWED':
      return domain
        ? t('auditItem.op.domainRenewedNamed', { domain })
        : t('auditItem.op.domainRenewed')
    case 'DOMAIN_ORDER_CREATED':
      return domain
        ? t('auditItem.op.domainOrderCreatedNamed', { domain })
        : t('auditItem.op.domainOrderCreated')
    case 'DOMAIN_ORDER_FINALIZED':
      return domain
        ? t('auditItem.op.domainOrderFinalizedNamed', { domain })
        : t('auditItem.op.domainOrderFinalized')
    case 'DOMAIN_ORDER_CANCELLED':
      return domain
        ? t('auditItem.op.domainOrderCancelledNamed', { domain })
        : t('auditItem.op.domainOrderCancelled')
    case 'DNS_CHALLENGE_SETUP':
      return domain
        ? t('auditItem.op.dnsChallengeSetupNamed', { domain })
        : t('auditItem.op.dnsChallengeSetup')

    // Email
    case 'EMAIL_DOMAIN_CREATED':
      return domain
        ? t('auditItem.op.emailDomainCreatedNamed', { domain })
        : t('auditItem.op.emailDomainCreated')
    case 'EMAIL_DOMAIN_VERIFIED':
      return domain
        ? t('auditItem.op.emailDomainVerifiedNamed', { domain })
        : t('auditItem.op.emailDomainVerified')
    case 'EMAIL_DOMAIN_DELETED':
      return domain
        ? t('auditItem.op.emailDomainDeletedNamed', { domain })
        : t('auditItem.op.emailDomainDeleted')
    case 'EMAIL_PROVIDER_CREATED':
      return providerName
        ? t('auditItem.op.emailProviderCreatedNamed', { name: providerName })
        : t('auditItem.op.emailProviderCreated')
    case 'EMAIL_PROVIDER_TESTED':
      return providerName
        ? t('auditItem.op.emailProviderTestedNamed', { name: providerName })
        : t('auditItem.op.emailProviderTested')
    case 'EMAIL_PROVIDER_DELETED':
      return providerName
        ? t('auditItem.op.emailProviderDeletedNamed', { name: providerName })
        : t('auditItem.op.emailProviderDeleted')
    case 'EMAIL_SENT':
      return t('auditItem.op.emailSent')

    // Webhooks
    case 'WEBHOOK_CREATED':
      return webhookName
        ? t('auditItem.op.webhookCreatedNamed', { name: webhookName })
        : t('auditItem.op.webhookCreated')
    case 'WEBHOOK_UPDATED':
      return webhookName
        ? t('auditItem.op.webhookUpdatedNamed', { name: webhookName })
        : t('auditItem.op.webhookUpdated')
    case 'WEBHOOK_DELETED':
      return webhookName
        ? t('auditItem.op.webhookDeletedNamed', { name: webhookName })
        : t('auditItem.op.webhookDeleted')
    case 'WEBHOOK_DELIVERY_RETRIED':
      return t('auditItem.op.webhookDeliveryRetried')

    // Notifications
    case 'NOTIFICATION_PROVIDER_CREATED':
      return providerName
        ? t('auditItem.op.notifProviderCreatedNamed', { name: providerName })
        : t('auditItem.op.notifProviderCreated')
    case 'NOTIFICATION_PROVIDER_UPDATED':
      return providerName
        ? t('auditItem.op.notifProviderUpdatedNamed', { name: providerName })
        : t('auditItem.op.notifProviderUpdated')
    case 'NOTIFICATION_PROVIDER_TESTED':
      return providerName
        ? t('auditItem.op.notifProviderTestedNamed', { name: providerName })
        : t('auditItem.op.notifProviderTested')
    case 'NOTIFICATION_PROVIDER_DELETED':
      return providerName
        ? t('auditItem.op.notifProviderDeletedNamed', { name: providerName })
        : t('auditItem.op.notifProviderDeleted')
    case 'NOTIFICATION_PREFERENCES_UPDATED':
      return t('auditItem.op.notifPrefsUpdated')
    case 'NOTIFICATION_PREFERENCES_DELETED':
      return t('auditItem.op.notifPrefsDeleted')
    case 'WEEKLY_DIGEST_TRIGGERED':
      return t('auditItem.op.weeklyDigestTriggered')

    // Storage
    case 'BLOB_SERVICE_ENABLED':
      return t('auditItem.op.blobEnabled')
    case 'BLOB_SERVICE_UPDATED':
      return t('auditItem.op.blobUpdated')
    case 'BLOB_SERVICE_DISABLED':
      return t('auditItem.op.blobDisabled')
    case 'KV_SERVICE_ENABLED':
      return t('auditItem.op.kvEnabled')
    case 'KV_SERVICE_UPDATED':
      return t('auditItem.op.kvUpdated')
    case 'KV_SERVICE_DISABLED':
      return t('auditItem.op.kvDisabled')

    // Analytics
    case VISITOR_ENRICHED_OPERATION:
      return describeVisitorEnrichmentLocalized(data, i18n)

    // Platform
    case 'SETTINGS_UPDATED':
      return t('auditItem.op.settingsUpdated')
    case 'JOIN_TOKEN_GENERATED':
      return t('auditItem.op.joinTokenGenerated')
    case 'JOIN_TOKEN_REVOKED':
      return t('auditItem.op.joinTokenRevoked')
    case 'LOGS_PURGED':
      return t('auditItem.op.logsPurged')

    default: {
      // Graceful fallback: turn UNKNOWN_OP into "Unknown Op"
      const pretty = humanize(op)
      const target = name || slug || serviceName || sourceName
      return target
        ? `${pretty}: ${target}`
        : pretty || t('auditItem.op.fallbackOperation')
    }
  }
}

/**
 * Who performed the action. Records written by a non-user actor (a plugin, or
 * a deployment token enriching a visitor) carry their identity in the payload —
 * showing "system" for those would hide which credential did the write.
 */
function actorCell(
  user: AuditLogUserInfo | undefined,
  pluginActor: { id: string; name: string } | null,
  tokenActor: DeploymentTokenAuditActor | null,
  t: AuditI18n['t']
): ReactNode {
  if (pluginActor) {
    return (
      <div title={t('auditItem.actor.pluginTitle', { id: pluginActor.id })}>
        <span className="inline-flex items-center gap-1.5">
          <Plug className="size-3.5" aria-hidden="true" />
          {pluginActor.name}
        </span>
        <span className="block text-xs text-muted-foreground">
          {user
            ? t('auditItem.actor.pluginActingFor', { name: user.name })
            : t('auditItem.actor.plugin')}
        </span>
      </div>
    )
  }
  if (tokenActor) {
    return (
      <div
        title={
          tokenActor.id != null
            ? t('auditItem.actor.deploymentTokenIdTitle', {
                id: tokenActor.id,
              })
            : t('auditItem.actor.deploymentToken')
        }
      >
        <span className="inline-flex items-center gap-1.5">
          <KeyRound className="size-3.5" aria-hidden="true" />
          {formatDeploymentTokenLabel(tokenActor, t)}
        </span>
        <span className="block text-xs text-muted-foreground">
          {tokenActor.id != null
            ? t('auditItem.actor.tokenId', { id: tokenActor.id })
            : t('auditItem.actor.noUserAccount')}
        </span>
      </div>
    )
  }
  return (
    user?.name ?? (
      <span className="text-muted-foreground italic">
        {t('auditItem.actor.system')}
      </span>
    )
  )
}

export function AuditLogItemRow({
  operation_type,
  audit_date,
  user,
  ip_address,
  data,
}: AuditLogItemProps) {
  const { t, tPlural, formatDate } = useI18n()
  const [expanded, setExpanded] = useState(false)
  const category = categorize(operation_type)
  const meta = CATEGORY_META[category]
  const Icon = meta.icon
  const hasData = data && Object.keys(data).length > 0
  const pluginActor = pluginAuditActor(operation_type, data)
  // A deployment token has no `users` row, so it only stands in where the
  // record genuinely has no user attached.
  const tokenActor = user
    ? null
    : deploymentTokenAuditActor(operation_type, data)
  const location = ip_address
    ? [ip_address.city, ip_address.country].filter(Boolean).join(', ')
    : ''

  return (
    <>
      <TableRow
        className={cn(hasData && 'cursor-pointer')}
        onClick={() => hasData && setExpanded((e) => !e)}
      >
        <TableCell className="w-8 pr-0">
          {hasData ? (
            expanded ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )
          ) : null}
        </TableCell>
        <TableCell className="w-[110px]">
          <Badge
            variant="secondary"
            className={cn('gap-1 font-medium', meta.tone)}
          >
            <Icon className="h-3 w-3" />
            {getCategoryLabel(category, t)}
          </Badge>
        </TableCell>
        <TableCell className="min-w-0">
          <div className="font-medium text-sm">
            {describe(operation_type, data, user, { t, tPlural })}
          </div>
          <div className="text-xs text-muted-foreground font-mono mt-0.5">
            {operation_type}
          </div>
          {pluginActor && (
            <div className="mt-1 text-xs text-muted-foreground md:hidden">
              {t('auditItem.actor.pluginMobile', { name: pluginActor.name })}
            </div>
          )}
          {tokenActor && (
            <div className="mt-1 text-xs text-muted-foreground md:hidden">
              {formatDeploymentTokenLabel(tokenActor, t)}
            </div>
          )}
        </TableCell>
        <TableCell className="hidden md:table-cell text-sm">
          {actorCell(user, pluginActor, tokenActor, t)}
        </TableCell>
        <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
          {ip_address ? (
            <div className="flex flex-col">
              <IpLink ip={ip_address.ip} />
              {location && <span className="text-xs">{location}</span>}
            </div>
          ) : (
            <span className="italic">—</span>
          )}
        </TableCell>
        <TableCell className="text-right text-sm text-muted-foreground whitespace-nowrap">
          {formatDate(audit_date, 'dateTime') || '—'}
        </TableCell>
        <TableCell className="w-8 pl-0">
          {hasData && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={(e) => {
                e.stopPropagation()
                setExpanded((x) => !x)
              }}
            >
              {expanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
              <span className="sr-only">{t('auditItem.toggleDetails')}</span>
            </Button>
          )}
        </TableCell>
      </TableRow>
      {expanded && hasData && (
        <TableRow className="bg-muted/30 hover:bg-muted/30">
          <TableCell />
          <TableCell colSpan={6} className="py-3">
            <div className="space-y-1.5 text-sm">
              {Object.entries(data).map(([key, value]) => (
                <div
                  key={key}
                  className="flex flex-col gap-1 sm:flex-row sm:gap-3"
                >
                  <span className="font-medium text-muted-foreground sm:w-[160px] sm:shrink-0">
                    {key}
                  </span>
                  <pre className="flex-1 whitespace-pre-wrap break-all font-mono text-xs">
                    <HighlightedCode
                      code={
                        typeof value === 'object'
                          ? JSON.stringify(value, null, 2)
                          : String(value)
                      }
                      language={'json'}
                    />
                  </pre>
                </div>
              ))}
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  )
}
