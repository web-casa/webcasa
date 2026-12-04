// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

export type EgressMode = 'internet' | 'restricted'
export type SandboxPreviewAccess = 'temps_login' | 'password' | 'public'

export interface SandboxEgressPolicy {
  mode?: EgressMode
  rules?: unknown[]
}

export interface SandboxRoute {
  port: number
  subdomain: string
  url: string
}

export interface SandboxInner {
  agent_run_id?: number | null
  allow_docker: boolean
  backend?: string | null
  createdAt: number
  cwd: string
  disk_size_mb?: number | null
  egress_policy: SandboxEgressPolicy
  egress_recording: boolean
  id: string
  image?: string | null
  lifecycle: string
  memory: number
  name: string
  node_id?: number | null
  node_name: string
  preview_access: SandboxPreviewAccess
  preview_allowed_cidrs: string[]
  preview_password_hint?: string | null
  preview_url_template: string
  project_id?: number | null
  region: string
  requestedAt: number
  runtime: string
  source_repo_url?: string | null
  status: string
  timeout: number
  updatedAt: number
  vcpus: number
}

export interface SandboxResponse {
  routes: SandboxRoute[]
  sandbox: SandboxInner
}

export interface JobSummaryResponse {
  cmd: string
  exit_code?: number | null
  id: string
  reason?: string | null
  started_at: string
  status: string
}

export type SandboxView = {
  id: string
  name: string
  status: string
  image: string | null
  backend?: string | null
  disk_size_mb?: number | null
  work_dir: string
  created_at: string
  expires_at: string
  preview_url_template: string
  preview_password_hint?: string | null
  /** Who may open the preview URLs; `temps_login` by default. */
  preview_access: SandboxPreviewAccess
  /** Client CIDRs allowed to open previews. Empty = any address. */
  preview_allowed_cidrs: string[]
  /** Where the sandbox may connect to. */
  egress_policy: SandboxEgressPolicy
  /**
   * `'ephemeral'` or `'workspace'` (ADR-036). A workspace suspends on idle
   * like an ephemeral sandbox but wakes on the next access instead of
   * erroring, so `expires_at` means "suspends at" rather than "dies at".
   */
  lifecycle?: string
  project_id?: number | null
  source_repo_url?: string | null
  /** Worker node hosting the sandbox (ADR-048). `null` = control plane. */
  node_id: number | null
  /** Hosting node name; `control-plane` for control-plane sandboxes. */
  node_name: string
}

/** Name the API uses for the control plane. */
export const CONTROL_PLANE_NODE_NAME = 'control-plane'

/** Is this sandbox a persistent workspace? Absent lifecycle = ephemeral. */
export function isWorkspace(s: Pick<SandboxView, 'lifecycle'>): boolean {
  return s.lifecycle === 'workspace'
}

/**
 * Whether the sandbox belongs in the destructive Expired view. Workspace
 * deadlines suspend compute only; their persistent files remain live.
 */
export function isSandboxExpired(
  s: Pick<SandboxView, 'lifecycle' | 'status' | 'expires_at'>,
  now: number
): boolean {
  if (s.status === 'destroyed') return true
  if (isWorkspace(s)) return false
  return new Date(s.expires_at).getTime() <= now
}

export type JobSummary = JobSummaryResponse

// Flatten `@vercel/sandbox`-compatible `{ sandbox, routes }` into the
// view shape our UI has always consumed. Also translate epoch-ms
// `createdAt` + idle `timeout` (ms) into ISO `created_at` / `expires_at`
// so existing `new Date(...)` call sites keep working unchanged.
export function toSandboxView(inner: SandboxInner): SandboxView {
  const createdMs = inner.createdAt
  const expiresMs = createdMs + inner.timeout
  return {
    id: inner.id,
    name: inner.name,
    status: inner.status,
    image: inner.image ?? null,
    backend: inner.backend ?? null,
    disk_size_mb: inner.disk_size_mb ?? null,
    work_dir: inner.cwd,
    created_at: new Date(createdMs).toISOString(),
    expires_at: new Date(expiresMs).toISOString(),
    preview_url_template: inner.preview_url_template,
    preview_password_hint: inner.preview_password_hint ?? undefined,
    preview_access: inner.preview_access,
    preview_allowed_cidrs: inner.preview_allowed_cidrs,
    egress_policy: inner.egress_policy,
    lifecycle: inner.lifecycle,
    project_id: inner.project_id ?? null,
    source_repo_url: inner.source_repo_url ?? null,
    node_id: inner.node_id ?? null,
    node_name: inner.node_name ?? CONTROL_PLANE_NODE_NAME,
  }
}

export function sandboxFromResponse(resp: SandboxResponse): SandboxView {
  return toSandboxView(resp.sandbox)
}

export function jobLogsUrl(sandboxId: string, jobId: string): string {
  return `/api/v1/sandboxes/${encodeURIComponent(sandboxId)}/jobs/${encodeURIComponent(jobId)}/logs`
}

/** Node pages (`/settings/nodes/...`) need settings access. */
export function canViewNodes(role: string | undefined): boolean {
  return role === 'admin' || role === 'platform_admin'
}

/**
 * Changing sandbox placement, listing a node's sandboxes and evicting a node
 * are admin-only on the server (they touch other users' sandboxes).
 */
export function canManageSandboxPlacement(role: string | undefined): boolean {
  return role === 'admin'
}
