// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { z } from 'zod'
import type { TranslateFn } from '@/i18n'
import {
  adminAttachEnvironmentVolume,
  adminCreateEnvironmentVolume,
  adminDeleteEnvironmentVolume,
  adminDetachEnvironmentVolume,
  adminEnvironmentVolumeStatus,
  adminListEnvironmentVolumes,
} from '@/api/client'
import type {
  AttachEnvironmentVolumeRequest,
  CreateEnvironmentVolumeRequest,
  DeletedEnvironmentVolumeResponse,
  EnvironmentVolumeListResponse,
  EnvironmentVolumeResponse,
  EnvironmentVolumeStatusResponse,
} from '@/api/client'
import { httpStatusOf } from '@/lib/http-error-status'

/** An environment volume; `attachment` is absent when detached. */
export type EnvironmentVolume = EnvironmentVolumeResponse

/** A page of an environment's volumes. */
export type EnvironmentVolumeList = EnvironmentVolumeListResponse

export type CreateEnvironmentVolume = CreateEnvironmentVolumeRequest

export type AttachEnvironmentVolume = AttachEnvironmentVolumeRequest

/** Whether the next deploy mounts the attached volumes, and why not. */
export type EnvironmentVolumeStatus = EnvironmentVolumeStatusResponse

/** The deleted volume, and whether its backing data was removed. */
export type DeletedEnvironmentVolume = DeletedEnvironmentVolumeResponse

/** The control plane's node id, where a volume lives by default. */
export const CONTROL_PLANE_NODE_ID = 0

// ── Query keys ──────────────────────────────────────────────────────────────

/** Prefix of every volume query of an environment (list pages and status). */
export function environmentVolumesQueryKey(environmentId: number) {
  return ['environment-volumes', environmentId] as const
}

export function environmentVolumeListQueryKey(
  environmentId: number,
  page: number,
  pageSize: number
) {
  return ['environment-volumes', environmentId, 'list', page, pageSize] as const
}

export function environmentVolumeStatusQueryKey(environmentId: number) {
  return ['environment-volumes', environmentId, 'status'] as const
}

// ── Requests ────────────────────────────────────────────────────────────────

export async function listEnvironmentVolumes(
  environmentId: number,
  page: number,
  pageSize: number
): Promise<EnvironmentVolumeList> {
  const { data } = await adminListEnvironmentVolumes({
    path: { environment_id: environmentId },
    query: { page, page_size: pageSize },
    throwOnError: true,
  })
  return data
}

export async function getEnvironmentVolumeStatus(
  environmentId: number
): Promise<EnvironmentVolumeStatus> {
  const { data } = await adminEnvironmentVolumeStatus({
    path: { environment_id: environmentId },
    throwOnError: true,
  })
  return data
}

export async function createEnvironmentVolume(
  environmentId: number,
  request: CreateEnvironmentVolume
): Promise<EnvironmentVolume> {
  const { data } = await adminCreateEnvironmentVolume({
    path: { environment_id: environmentId },
    body: createVolumeBody(request),
    throwOnError: true,
  })
  return data
}

export async function attachEnvironmentVolume(
  environmentId: number,
  volumeId: number,
  request: AttachEnvironmentVolume
): Promise<EnvironmentVolume> {
  const { data } = await adminAttachEnvironmentVolume({
    path: { environment_id: environmentId, volume_id: volumeId },
    body: {
      mount_path: request.mount_path.trim(),
      read_only: request.read_only ?? false,
    },
    throwOnError: true,
  })
  return data
}

export async function detachEnvironmentVolume(
  environmentId: number,
  volumeId: number
): Promise<EnvironmentVolume> {
  const { data } = await adminDetachEnvironmentVolume({
    path: { environment_id: environmentId, volume_id: volumeId },
    throwOnError: true,
  })
  return data
}

export async function deleteEnvironmentVolume(
  environmentId: number,
  volumeId: number
): Promise<DeletedEnvironmentVolume> {
  const { data } = await adminDeleteEnvironmentVolume({
    path: { environment_id: environmentId, volume_id: volumeId },
    throwOnError: true,
  })
  return data
}

// ── Pure helpers ────────────────────────────────────────────────────────────

/** Whether the server refused the call for lack of permission (HTTP 403). */
export function isPermissionDenied(error: unknown): boolean {
  return httpStatusOf(error) === 403
}

/**
 * The body of a create request: a trimmed name, and `size_mb` only when it
 * is a positive whole number (the server takes it as an optional `u64`).
 */
export function createVolumeBody(
  request: CreateEnvironmentVolume
): CreateEnvironmentVolume {
  const size = request.size_mb
  return {
    name: request.name.trim(),
    size_mb:
      typeof size === 'number' && Number.isInteger(size) && size > 0
        ? size
        : null,
    retain_on_delete: request.retain_on_delete ?? false,
  }
}

/**
 * Why a volume name would be refused, mirroring `validate_name` in
 * `temps-workload-volumes`, or `null` when it is acceptable. The server is
 * the authority; this only spares a round trip.
 */
export function volumeNameError(name: string, t?: TranslateFn): string | null {
  const value = name.trim()
  if (value.length < 2 || value.length > 64) {
    return t ? t('projectEnvVolumes.err.nameLength') : 'Use 2 to 64 characters.'
  }
  if (!/^[a-z0-9][a-z0-9_.-]*$/.test(value)) {
    return t
      ? t('projectEnvVolumes.err.namePattern')
      : 'Use lowercase letters, digits, "_", "." or "-", starting with a letter or digit.'
  }
  return null
}

/**
 * Why a mount path would be refused (absolute, without `.` or `..`
 * segments), or `null`. Reserved paths such as `/proc` are left to the
 * server, whose refusal names the rule.
 */
export function mountPathError(path: string, t?: TranslateFn): string | null {
  const value = path.trim()
  if (!value.startsWith('/')) {
    return t
      ? t('projectEnvVolumes.err.mountAbsolute')
      : 'The mount path must be absolute, e.g. /data.'
  }
  if (value === '/') {
    return t
      ? t('projectEnvVolumes.err.mountRoot')
      : 'A volume cannot be mounted over the root directory.'
  }
  if (value.split('/').some((segment) => segment === '.' || segment === '..')) {
    return t
      ? t('projectEnvVolumes.err.mountDotSegments')
      : 'The mount path must not contain "." or ".." segments.'
  }
  return null
}

/** What the next deployment needs before it mounts attached volumes. */
export const VOLUMES_REQUIREMENT =
  'Volumes are mounted only when the environment runs one replica and the data lives on the control plane.'

/**
 * Why the next deployment would not mount volumes, in the user's terms. The
 * workload mode is an internal migration setting the console does not show,
 * so the server's reason, which names it, is not repeated here.
 */
export function volumeBlockerText(
  status: EnvironmentVolumeStatus,
  t?: TranslateFn
): string {
  if (status.workload_mode !== 'enforce') {
    return t
      ? t('projectEnvVolumes.blocker.notEnforced')
      : "This environment's deployments do not mount volumes yet."
  }
  return (
    status.reason ??
    (t ? t('projectEnvVolumes.requirement') : VOLUMES_REQUIREMENT)
  )
}

// ── Volume forms ────────────────────────────────────────────────────────────

export function createCreateVolumeFormSchema(t?: TranslateFn) {
  return z.object({
    name: z
      .string()
      .trim()
      .superRefine((value, ctx) => {
        const error = volumeNameError(value, t)
        if (error) ctx.addIssue({ code: 'custom', message: error })
      }),
    sizeMb: z
      .string()
      .trim()
      .refine(
        (value) => value === '' || (/^\d+$/.test(value) && Number(value) > 0),
        t
          ? t('projectEnvVolumes.err.sizeMb')
          : 'Size must be a whole number of megabytes, or empty for no limit'
      ),
    retainOnDelete: z.boolean(),
  })
}

export const createVolumeFormSchema = createCreateVolumeFormSchema()

export type CreateVolumeFormValues = z.infer<typeof createVolumeFormSchema>

export function toCreateVolumeRequest(
  values: CreateVolumeFormValues
): CreateEnvironmentVolume {
  const size = values.sizeMb.trim()
  return createVolumeBody({
    name: values.name,
    size_mb: size === '' ? null : Number(size),
    retain_on_delete: values.retainOnDelete,
  })
}

export function createAttachVolumeFormSchema(t?: TranslateFn) {
  return z.object({
    mountPath: z
      .string()
      .trim()
      .superRefine((value, ctx) => {
        const error = mountPathError(value, t)
        if (error) ctx.addIssue({ code: 'custom', message: error })
      }),
    readOnly: z.boolean(),
  })
}

export const attachVolumeFormSchema = createAttachVolumeFormSchema()

export type AttachVolumeFormValues = z.infer<typeof attachVolumeFormSchema>

/** Where a volume's data lives, for a sentence. */
export function volumeLocation(
  volume: EnvironmentVolume,
  t?: TranslateFn
): string {
  if (volume.node_id == null) {
    return t
      ? t('projectEnvVolumes.location.notCreated')
      : 'not created on a node yet'
  }
  if (volume.node_id === CONTROL_PLANE_NODE_ID) {
    return t
      ? t('projectEnvVolumes.location.controlPlane')
      : 'on the control plane'
  }
  return t
    ? t('projectEnvVolumes.location.onNode', { nodeId: volume.node_id })
    : `on node ${volume.node_id}`
}

/**
 * What deleting a volume does to its data, for the confirmation dialog:
 * whether the backing data is retained (`retain_on_delete`) or removed.
 */
export function volumeDeleteConsequence(
  volume: EnvironmentVolume,
  t?: TranslateFn
): string {
  const base = volume.retain_on_delete
    ? t
      ? t('projectEnvVolumes.deleteConsequence.retained', {
          location: volumeLocation(volume, t),
        })
      : `The volume record is removed, but its data is retained (retain on delete is set) and stays ${volumeLocation(volume)}.`
    : volume.node_id == null
      ? t
        ? t('projectEnvVolumes.deleteConsequence.neverCreated')
        : 'The volume was never created on a node, so there is no data to remove.'
      : volume.node_id === CONTROL_PLANE_NODE_ID
        ? t
          ? t('projectEnvVolumes.deleteConsequence.controlPlane')
          : 'Its Docker volume and all the data in it are removed from the control plane.'
        : t
          ? t('projectEnvVolumes.deleteConsequence.workerNode', {
              nodeId: volume.node_id,
            })
          : `The record is removed, but its data on node ${volume.node_id} is kept: this release cannot remove it there, so remove the Docker volume on that node by hand.`

  if (!volume.attachment) return base

  const attached = t
    ? t('projectEnvVolumes.deleteConsequence.attachedNote', {
        mountPath: volume.attachment.mount_path,
      })
    : `It is attached at ${volume.attachment.mount_path}: if a running replica still mounts it, the delete is refused until you detach it and redeploy.`

  return t
    ? t('projectEnvVolumes.deleteConsequence.withAttached', { base, attached })
    : `${base} ${attached}`
}

/** The toast after a delete: whether the backing data went with it. */
export function volumeDeletedMessage(
  result: DeletedEnvironmentVolume,
  t?: TranslateFn
): string {
  if (result.backing_removed) {
    return t
      ? t('projectEnvVolumes.toast.deletedWithData', {
          name: result.volume.name,
        })
      : `Deleted volume ${result.volume.name} and the data in it`
  }
  if (result.backing_kept_reason) {
    return t
      ? t('projectEnvVolumes.toast.deletedKeptWithReason', {
          name: result.volume.name,
          reason: result.backing_kept_reason,
        })
      : `Deleted volume ${result.volume.name}; its data was kept: ${result.backing_kept_reason}`
  }
  return t
    ? t('projectEnvVolumes.toast.deleted', { name: result.volume.name })
    : `Deleted volume ${result.volume.name}`
}
