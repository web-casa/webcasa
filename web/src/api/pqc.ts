// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { client } from '@/api/client/client.gen'
import { errorWithStatus } from '@/lib/http-error-status'
import type { TlsPqcPolicy } from '@/api/platformSettings'

export type AcmeKeyAlgorithm = 'ecdsa_p384' | 'ecdsa_p256' | 'rsa_2048'
export type AcmeProfile = 'default' | 'tlsserver' | 'shortlived'

export type ProxyTlsRuntimeStatus =
  | 'observed_in_process'
  | 'unknown_split_topology'
  | 'tls_listener_disabled'

export interface ProxyTlsRuntimeSnapshot {
  status: ProxyTlsRuntimeStatus
  openssl_version: string | null
  openssl_supports_mlkem: boolean | null
  effective_policy: string | null
  effective_groups: string | null
  tls_listener_enabled: boolean
  observed_at: string | null
}

export interface PqcRuntimeResponse {
  configured_policy: TlsPqcPolicy
  acme_key_algorithm: AcmeKeyAlgorithm
  acme_profile: AcmeProfile
  proxy_runtime: ProxyTlsRuntimeSnapshot
  outbound_rustls_pqc_capable: boolean
}

export type CertAuditStatus =
  | 'no_findings'
  | 'attention'
  | 'action_required'
  | 'unknown'
  | 'unissued'

export type CertFindingSeverity = 'info' | 'attention' | 'action_required'

export interface CertAuditFinding {
  code: string
  severity: CertFindingSeverity
  detail: string
}

export interface CertChainEntrySummary {
  subject: string
  issuer: string
  public_key_algorithm: string
  signature_algorithm: string
  is_ca: boolean
  not_before: string
  not_after: string
}

export interface CertAuditLimitations {
  trust_store_verification: string
  ct_sct_verification: string
  revocation_check: string
  validity_uses_not_before_approximation: boolean
}

export interface DomainCertificateAudit {
  domain_id: number
  domain: string
  domain_status: string
  audit_status: CertAuditStatus
  leaf_key_algorithm: string | null
  leaf_signature_algorithm: string | null
  issuer_cn: string | null
  issuer_org: string | null
  chain_length: number
  chain_entries: CertChainEntrySummary[]
  not_before: string | null
  not_after: string | null
  validity_days: number | null
  days_remaining: number | null
  eku_has_server_auth: boolean | null
  eku_has_client_auth: boolean | null
  findings: CertAuditFinding[]
  limitations: CertAuditLimitations
}

export interface CertificateAuditSummary {
  total_domains: number
  no_findings_count: number
  attention_count: number
  action_required_count: number
  unknown_count: number
  unissued_count: number
}

export interface DomainCertificateAuditListResponse {
  summary: CertificateAuditSummary
  items: DomainCertificateAudit[]
  total: number
  page: number
  page_size: number
}

export type LocalTlsProbeStatus =
  | 'ok'
  | 'certificate_unavailable'
  | 'listener_disabled'
  | 'unsupported_topology'
  | 'handshake_failed'
  | 'timeout'
  | 'rate_limited'

export type PqcNegotiationState = 'hybrid_pqc' | 'classical_only' | 'unknown'

export interface LocalTlsProbeOutcome {
  domain: string
  status: LocalTlsProbeStatus
  pqc_status: PqcNegotiationState
  protocol: string | null
  cipher: string | null
  negotiated_group: string | null
  peer_trust_verified: boolean
  detail: string | null
  probed_at: string
}

export async function fetchPqcRuntime(): Promise<PqcRuntimeResponse> {
  const result = await client.get<PqcRuntimeResponse, unknown, false>({
    url: '/security/pqc-runtime',
  })
  if (result.error) {
    throw errorWithStatus(
      'Failed to load PQC runtime summary',
      result.response?.status
    )
  }
  return result.data as PqcRuntimeResponse
}

export async function fetchDomainCertificateAudits(
  page = 1,
  pageSize = 20
): Promise<DomainCertificateAuditListResponse> {
  const result = await client.get<
    DomainCertificateAuditListResponse,
    unknown,
    false
  >({
    url: '/domains/certificate-audit',
    query: { page, page_size: pageSize },
  })
  if (result.error) {
    throw errorWithStatus(
      'Failed to load domain certificate audit',
      result.response?.status
    )
  }
  return result.data as DomainCertificateAuditListResponse
}

export async function runDomainPqcProbe(
  domainId: number
): Promise<LocalTlsProbeOutcome> {
  const result = await client.post<LocalTlsProbeOutcome, unknown, false>({
    url: `/domains/${domainId}/pqc-probe`,
  })
  if (result.error) {
    throw errorWithStatus(
      'Failed to run loopback TLS PQC probe',
      result.response?.status
    )
  }
  return result.data as LocalTlsProbeOutcome
}
