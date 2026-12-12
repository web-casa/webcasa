// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Offline X.509 certificate chain inspection for 2027-03 readiness.
//!
//! This module inspects the locally stored PEM chain (`domains.certificate`)
//! without making any network calls or touching private keys. It deliberately
//! reports what can be proved from the stored PEM alone and marks browser trust
//! store validation, CT/SCT compliance and revocation status as
//! `not_checked_offline`.

use chrono::{DateTime, TimeZone, Utc};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use x509_parser::extensions::ParsedExtension;
use x509_parser::pem::Pem;
use x509_parser::public_key::PublicKey;
use x509_parser::x509::{AlgorithmIdentifier, X509Name};

/// Maximum PEM payload size accepted for offline audit (256 KiB).
pub const MAX_AUDIT_PEM_BYTES: usize = 256 * 1024;

/// Maximum number of `CERTIFICATE` PEM blocks parsed per domain.
pub const MAX_AUDIT_CHAIN_CERTS: usize = 16;

/// CA/B Forum phased maximum validity cutoffs (UTC midnight).
/// - 2026-03-15: 200 days
/// - 2027-03-15: 100 days (also Chrome Root Program `serverAuth`-only EKU cutoff)
/// - 2029-03-15: 47 days
fn cabf_2026_cutoff() -> DateTime<Utc> {
    Utc.with_ymd_and_hms(2026, 3, 15, 0, 0, 0)
        .single()
        .unwrap_or(DateTime::<Utc>::UNIX_EPOCH)
}

fn cabf_2027_cutoff() -> DateTime<Utc> {
    Utc.with_ymd_and_hms(2027, 3, 15, 0, 0, 0)
        .single()
        .unwrap_or(DateTime::<Utc>::UNIX_EPOCH)
}

fn cabf_2029_cutoff() -> DateTime<Utc> {
    Utc.with_ymd_and_hms(2029, 3, 15, 0, 0, 0)
        .single()
        .unwrap_or(DateTime::<Utc>::UNIX_EPOCH)
}

/// Overall offline inspection outcome for a domain certificate.
///
/// Intentionally avoids a `compliant` label that could be mistaken for full
/// Chrome Root Store / CT / revocation verification.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, ToSchema, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum CertAuditStatus {
    /// Offline PEM checks completed with no warnings or failures.
    NoFindings,
    /// Certificate is active, but has upcoming policy or renewal items to review.
    Attention,
    /// Certificate is expired, malformed, or uses weak cryptography.
    ActionRequired,
    /// Stored data could not be evaluated conclusively.
    Unknown,
    /// Domain has no issued certificate stored yet.
    Unissued,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, ToSchema, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum CertFindingSeverity {
    Info,
    Attention,
    ActionRequired,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq, Eq)]
pub struct CertAuditFinding {
    /// Stable machine-readable finding code for i18n rendering and automation.
    pub code: String,
    pub severity: CertFindingSeverity,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq, Eq)]
pub struct CertChainEntrySummary {
    pub subject: String,
    pub issuer: String,
    pub public_key_algorithm: String,
    pub signature_algorithm: String,
    pub is_ca: bool,
    pub not_before: DateTime<Utc>,
    pub not_after: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq, Eq)]
pub struct CertAuditLimitations {
    pub trust_store_verification: String,
    pub ct_sct_verification: String,
    pub revocation_check: String,
    pub validity_uses_not_before_approximation: bool,
}

impl Default for CertAuditLimitations {
    fn default() -> Self {
        Self {
            trust_store_verification: "not_checked_offline".to_string(),
            ct_sct_verification: "not_checked_offline".to_string(),
            revocation_check: "not_checked_offline".to_string(),
            validity_uses_not_before_approximation: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, PartialEq, Eq)]
pub struct DomainCertificateAudit {
    pub domain_id: i32,
    pub domain: String,
    pub domain_status: String,
    pub audit_status: CertAuditStatus,
    pub leaf_key_algorithm: Option<String>,
    pub leaf_signature_algorithm: Option<String>,
    pub issuer_cn: Option<String>,
    pub issuer_org: Option<String>,
    pub chain_length: usize,
    pub chain_entries: Vec<CertChainEntrySummary>,
    pub not_before: Option<DateTime<Utc>>,
    pub not_after: Option<DateTime<Utc>>,
    pub validity_days: Option<i64>,
    pub days_remaining: Option<i64>,
    pub eku_has_server_auth: Option<bool>,
    pub eku_has_client_auth: Option<bool>,
    pub findings: Vec<CertAuditFinding>,
    pub limitations: CertAuditLimitations,
}

/// Inspect a domain's stored certificate PEM chain at `now`.
pub fn audit_domain_certificate(
    domain_id: i32,
    domain: &str,
    domain_status: &str,
    certificate_pem: Option<&str>,
    now: DateTime<Utc>,
) -> DomainCertificateAudit {
    let limitations = CertAuditLimitations::default();
    let Some(pem_str) = certificate_pem.map(str::trim).filter(|s| !s.is_empty()) else {
        return DomainCertificateAudit {
            domain_id,
            domain: domain.to_string(),
            domain_status: domain_status.to_string(),
            audit_status: CertAuditStatus::Unissued,
            leaf_key_algorithm: None,
            leaf_signature_algorithm: None,
            issuer_cn: None,
            issuer_org: None,
            chain_length: 0,
            chain_entries: Vec::new(),
            not_before: None,
            not_after: None,
            validity_days: None,
            days_remaining: None,
            eku_has_server_auth: None,
            eku_has_client_auth: None,
            findings: Vec::new(),
            limitations,
        };
    };

    if pem_str.len() > MAX_AUDIT_PEM_BYTES {
        return error_audit(
            domain_id,
            domain,
            domain_status,
            "pem_size_exceeded",
            format!(
                "Stored certificate PEM exceeds maximum audit size ({} bytes > {} bytes)",
                pem_str.len(),
                MAX_AUDIT_PEM_BYTES
            ),
            limitations,
        );
    }

    let mut pem_blocks: Vec<Pem> = Vec::new();
    for item in Pem::iter_from_buffer(pem_str.as_bytes()) {
        match item {
            Ok(pem) => {
                if pem.label.eq_ignore_ascii_case("CERTIFICATE") {
                    if pem_blocks.len() >= MAX_AUDIT_CHAIN_CERTS {
                        return error_audit(
                            domain_id,
                            domain,
                            domain_status,
                            "chain_too_long",
                            format!(
                                "Certificate chain exceeds maximum of {} blocks",
                                MAX_AUDIT_CHAIN_CERTS
                            ),
                            limitations,
                        );
                    }
                    pem_blocks.push(pem);
                }
            }
            Err(e) => {
                return error_audit(
                    domain_id,
                    domain,
                    domain_status,
                    "invalid_pem",
                    format!("Failed to decode PEM block: {}", e),
                    limitations,
                );
            }
        }
    }

    if pem_blocks.is_empty() {
        return error_audit(
            domain_id,
            domain,
            domain_status,
            "invalid_pem",
            "No CERTIFICATE PEM blocks found in stored certificate data".to_string(),
            limitations,
        );
    }

    let mut parsed_certs = Vec::with_capacity(pem_blocks.len());
    for (idx, block) in pem_blocks.iter().enumerate() {
        match block.parse_x509() {
            Ok(cert) => parsed_certs.push(cert),
            Err(e) => {
                return error_audit(
                    domain_id,
                    domain,
                    domain_status,
                    "invalid_x509",
                    format!("Failed to parse X.509 certificate #{}: {}", idx + 1, e),
                    limitations,
                );
            }
        }
    }

    // Identify the leaf certificate: prefer the first non-CA certificate, falling
    // back to index 0 if all entries have CA=true (e.g. self-signed CA cert).
    let leaf_index = parsed_certs
        .iter()
        .position(|c| !is_ca_cert(c))
        .unwrap_or(0);

    let mut chain_entries = Vec::with_capacity(parsed_certs.len());
    for cert in &parsed_certs {
        let nb = timestamp_to_utc(cert.validity().not_before.timestamp());
        let na = timestamp_to_utc(cert.validity().not_after.timestamp());
        chain_entries.push(CertChainEntrySummary {
            subject: format_x509_name_short(cert.subject()),
            issuer: format_x509_name_short(cert.issuer()),
            public_key_algorithm: describe_public_key(cert),
            signature_algorithm: describe_signature_algorithm(&cert.signature_algorithm),
            is_ca: is_ca_cert(cert),
            not_before: nb,
            not_after: na,
        });
    }

    let leaf = &parsed_certs[leaf_index];
    let leaf_summary = &chain_entries[leaf_index];
    let not_before = leaf_summary.not_before;
    let not_after = leaf_summary.not_after;
    let validity_secs = (not_after - not_before).num_seconds();
    let validity_days = validity_secs / 86_400;
    let remaining_secs = (not_after - now).num_seconds();
    let days_remaining = if remaining_secs >= 0 {
        remaining_secs / 86_400
    } else {
        -(((-remaining_secs) + 86_399) / 86_400)
    };

    let issuer_cn = extract_rdn_attr(leaf.issuer(), &x509_parser::oid_registry::OID_X509_COMMON_NAME);
    let issuer_org = extract_rdn_attr(
        leaf.issuer(),
        &x509_parser::oid_registry::OID_X509_ORGANIZATION_NAME,
    );

    let (eku_has_server_auth, eku_has_client_auth) = extract_eku_flags(leaf);

    let findings = evaluate_certificate_findings(
        &parsed_certs,
        leaf,
        leaf_index,
        not_before,
        not_after,
        now,
        validity_secs,
        validity_days,
        remaining_secs,
        days_remaining,
        eku_has_server_auth,
        eku_has_client_auth,
    );

    let audit_status = if findings
        .iter()
        .any(|f| f.severity == CertFindingSeverity::ActionRequired)
    {
        CertAuditStatus::ActionRequired
    } else if findings
        .iter()
        .any(|f| f.severity == CertFindingSeverity::Attention)
    {
        CertAuditStatus::Attention
    } else {
        CertAuditStatus::NoFindings
    };

    DomainCertificateAudit {
        domain_id,
        domain: domain.to_string(),
        domain_status: domain_status.to_string(),
        audit_status,
        leaf_key_algorithm: Some(leaf_summary.public_key_algorithm.clone()),
        leaf_signature_algorithm: Some(leaf_summary.signature_algorithm.clone()),
        issuer_cn,
        issuer_org,
        chain_length: chain_entries.len(),
        chain_entries,
        not_before: Some(not_before),
        not_after: Some(not_after),
        validity_days: Some(validity_days),
        days_remaining: Some(days_remaining),
        eku_has_server_auth,
        eku_has_client_auth,
        findings,
        limitations,
    }
}

#[allow(clippy::too_many_arguments, reason = "pure offline evaluation helper over parsed X.509 metrics")]
fn evaluate_certificate_findings(
    parsed_certs: &[x509_parser::certificate::X509Certificate<'_>],
    leaf: &x509_parser::certificate::X509Certificate<'_>,
    leaf_index: usize,
    not_before: DateTime<Utc>,
    not_after: DateTime<Utc>,
    now: DateTime<Utc>,
    validity_secs: i64,
    validity_days: i64,
    remaining_secs: i64,
    days_remaining: i64,
    eku_has_server_auth: Option<bool>,
    eku_has_client_auth: Option<bool>,
) -> Vec<CertAuditFinding> {
    let mut findings: Vec<CertAuditFinding> = Vec::new();

    if leaf_index != 0 {
        findings.push(CertAuditFinding {
            code: "chain_order_unexpected".to_string(),
            severity: CertFindingSeverity::Attention,
            detail: format!(
                "Leaf certificate appeared at position {} instead of position 1 in the stored PEM bundle",
                leaf_index + 1
            ),
        });
    }

    // 1. Expiration & not-yet-valid checks (leaf + intermediates)
    if now < not_before {
        findings.push(CertAuditFinding {
            code: "certificate_not_yet_valid".to_string(),
            severity: CertFindingSeverity::ActionRequired,
            detail: format!(
                "Leaf certificate is not valid until {}",
                not_before.format("%Y-%m-%d %H:%M:%S UTC")
            ),
        });
    } else if now >= not_after {
        findings.push(CertAuditFinding {
            code: "certificate_expired".to_string(),
            severity: CertFindingSeverity::ActionRequired,
            detail: format!(
                "Certificate expired on {} ({} days ago)",
                not_after.format("%Y-%m-%d"),
                days_remaining.abs()
            ),
        });
    } else {
        // Renewal window: min(30 days, 1/3 of actual lifetime)
        let lifetime_third_secs = (validity_secs / 3).max(0);
        let window_secs = lifetime_third_secs.min(30 * 86_400);
        if remaining_secs <= window_secs {
            findings.push(CertAuditFinding {
                code: "renewal_due".to_string(),
                severity: CertFindingSeverity::Attention,
                detail: format!(
                    "Certificate has {} days remaining and is inside its renewal window",
                    days_remaining
                ),
            });
        }
    }

    for (idx, cert) in parsed_certs.iter().enumerate() {
        if idx == leaf_index {
            continue;
        }
        let cert_nb = timestamp_to_utc(cert.validity().not_before.timestamp());
        let cert_na = timestamp_to_utc(cert.validity().not_after.timestamp());
        if now < cert_nb {
            findings.push(CertAuditFinding {
                code: "intermediate_certificate_not_yet_valid".to_string(),
                severity: CertFindingSeverity::ActionRequired,
                detail: format!(
                    "Chain certificate #{} is not valid until {}",
                    idx + 1,
                    cert_nb.format("%Y-%m-%d %H:%M:%S UTC")
                ),
            });
        } else if now >= cert_na {
            findings.push(CertAuditFinding {
                code: "intermediate_certificate_expired".to_string(),
                severity: CertFindingSeverity::ActionRequired,
                detail: format!(
                    "Chain certificate #{} expired on {}",
                    idx + 1,
                    cert_na.format("%Y-%m-%d")
                ),
            });
        }
    }

    // 2. Weak signature algorithm on any non-root certificate in the chain
    for (idx, cert) in parsed_certs.iter().enumerate() {
        let is_self_signed_root = is_ca_cert(cert) && cert.subject() == cert.issuer();
        if !is_self_signed_root && is_weak_signature(&cert.signature_algorithm) {
            findings.push(CertAuditFinding {
                code: "weak_signature_algorithm".to_string(),
                severity: CertFindingSeverity::ActionRequired,
                detail: format!(
                    "Certificate #{} uses deprecated signature algorithm {}",
                    idx + 1,
                    describe_signature_algorithm(&cert.signature_algorithm)
                ),
            });
        }
    }

    // 3. Weak leaf public key size (RSA < 2048)
    if let Some(rsa_bits) = rsa_key_bits(leaf) {
        if rsa_bits < 2048 {
            findings.push(CertAuditFinding {
                code: "weak_key_size".to_string(),
                severity: CertFindingSeverity::ActionRequired,
                detail: format!(
                    "Leaf RSA key size ({} bits) is below the 2048-bit minimum",
                    rsa_bits
                ),
            });
        }
    }

    // 4. CA/B Forum phased validity ceiling check (exact seconds, approximated from notBefore)
    let active_max_days = if not_before >= cabf_2029_cutoff() {
        47
    } else if not_before >= cabf_2027_cutoff() {
        100
    } else if not_before >= cabf_2026_cutoff() {
        200
    } else {
        398
    };

    if validity_secs > active_max_days * 86_400 {
        findings.push(CertAuditFinding {
            code: "validity_exceeds_current_limit".to_string(),
            severity: CertFindingSeverity::Attention,
            detail: format!(
                "Approximate validity ({} days) exceeds the {}-day CA/B Forum limit for this issuance period",
                validity_days, active_max_days
            ),
        });
    } else if validity_secs > 100 * 86_400 && now < cabf_2027_cutoff() {
        findings.push(CertAuditFinding {
            code: "validity_prepare_2027_100d".to_string(),
            severity: CertFindingSeverity::Info,
            detail: format!(
                "Validity is {} days; CA/B Forum reduces maximum public TLS validity to 100 days on 2027-03-15",
                validity_days
            ),
        });
    } else if validity_secs > 47 * 86_400 && now < cabf_2029_cutoff() {
        findings.push(CertAuditFinding {
            code: "validity_prepare_2029_47d".to_string(),
            severity: CertFindingSeverity::Info,
            detail: format!(
                "Validity is {} days (within current limits); CA/B Forum reduces maximum validity to 47 days on 2029-03-15",
                validity_days
            ),
        });
    }

    // 5. Chrome Root Program 2027-03-15 serverAuth-only EKU policy
    if eku_has_server_auth.is_none() {
        findings.push(CertAuditFinding {
            code: "eku_missing".to_string(),
            severity: CertFindingSeverity::Attention,
            detail: "Leaf certificate has no Extended Key Usage extension; Chrome Root Program requires serverAuth-only EKU on public TLS subscriber certificates starting 2027-03-15".to_string(),
        });
    } else if eku_has_server_auth != Some(true) {
        findings.push(CertAuditFinding {
            code: "eku_missing_server_auth".to_string(),
            severity: CertFindingSeverity::Attention,
            detail: "Leaf certificate EKU extension does not include serverAuth".to_string(),
        });
    } else if eku_has_client_auth == Some(true) || leaf_has_non_server_auth_eku(leaf) {
        findings.push(CertAuditFinding {
            code: "eku_contains_client_auth".to_string(),
            severity: CertFindingSeverity::Attention,
            detail: "Leaf certificate includes non-serverAuth EKU purposes (such as clientAuth); Chrome Root Program requires serverAuth-only subscriber certificates starting 2027-03-15 (consider ACME 'tlsserver' or 'shortlived' profile)".to_string(),
        });
    }

    // 6. Single-certificate PEM note (not an automatic failure since trust
    //    anchors are omitted and intermediates may be fetched externally)
    if parsed_certs.len() == 1 && !is_ca_cert(leaf) {
        findings.push(CertAuditFinding {
            code: "intermediate_not_present_in_pem".to_string(),
            severity: CertFindingSeverity::Info,
            detail: "Stored PEM contains only the leaf certificate; intermediate CA chain could not be inspected offline".to_string(),
        });
    }

    findings
}

fn error_audit(
    domain_id: i32,
    domain: &str,
    domain_status: &str,
    code: &str,
    detail: String,
    limitations: CertAuditLimitations,
) -> DomainCertificateAudit {
    DomainCertificateAudit {
        domain_id,
        domain: domain.to_string(),
        domain_status: domain_status.to_string(),
        audit_status: CertAuditStatus::ActionRequired,
        leaf_key_algorithm: None,
        leaf_signature_algorithm: None,
        issuer_cn: None,
        issuer_org: None,
        chain_length: 0,
        chain_entries: Vec::new(),
        not_before: None,
        not_after: None,
        validity_days: None,
        days_remaining: None,
        eku_has_server_auth: None,
        eku_has_client_auth: None,
        findings: vec![CertAuditFinding {
            code: code.to_string(),
            severity: CertFindingSeverity::ActionRequired,
            detail,
        }],
        limitations,
    }
}

fn timestamp_to_utc(ts: i64) -> DateTime<Utc> {
    Utc.timestamp_opt(ts, 0)
        .single()
        .unwrap_or(DateTime::<Utc>::UNIX_EPOCH)
}

fn is_ca_cert(cert: &x509_parser::certificate::X509Certificate<'_>) -> bool {
    cert.basic_constraints()
        .ok()
        .flatten()
        .map(|bc| bc.value.ca)
        .unwrap_or(false)
}

fn extract_eku_flags(
    cert: &x509_parser::certificate::X509Certificate<'_>,
) -> (Option<bool>, Option<bool>) {
    for ext in cert.extensions() {
        if let ParsedExtension::ExtendedKeyUsage(eku) = ext.parsed_extension() {
            return (Some(eku.server_auth), Some(eku.client_auth));
        }
    }
    (None, None)
}

fn leaf_has_non_server_auth_eku(cert: &x509_parser::certificate::X509Certificate<'_>) -> bool {
    for ext in cert.extensions() {
        if let ParsedExtension::ExtendedKeyUsage(eku) = ext.parsed_extension() {
            return eku.any
                || eku.client_auth
                || eku.code_signing
                || eku.email_protection
                || eku.time_stamping
                || eku.ocsp_signing
                || !eku.other.is_empty();
        }
    }
    false
}

fn extract_rdn_attr(name: &X509Name<'_>, oid: &x509_parser::oid_registry::Oid<'_>) -> Option<String> {
    name.iter_by_oid(oid)
        .next()
        .and_then(|attr| attr.as_str().ok())
        .map(|s| s.to_string())
}

fn format_x509_name_short(name: &X509Name<'_>) -> String {
    if let Some(cn) = extract_rdn_attr(name, &x509_parser::oid_registry::OID_X509_COMMON_NAME) {
        return cn;
    }
    if let Some(org) = extract_rdn_attr(
        name,
        &x509_parser::oid_registry::OID_X509_ORGANIZATION_NAME,
    ) {
        return org;
    }
    name.to_string()
}

fn rsa_key_bits(cert: &x509_parser::certificate::X509Certificate<'_>) -> Option<usize> {
    if let Ok(PublicKey::RSA(rsa)) = cert.public_key().parsed() {
        return Some(rsa.key_size());
    }
    None
}

fn describe_public_key(cert: &x509_parser::certificate::X509Certificate<'_>) -> String {
    let spki = cert.public_key();
    let alg_oid = spki.algorithm.algorithm.to_id_string();
    match alg_oid.as_str() {
        "1.2.840.113549.1.1.1" => match spki.parsed() {
            Ok(PublicKey::RSA(rsa)) => format!("RSA-{}", rsa.key_size()),
            _ => "RSA".to_string(),
        },
        "1.2.840.10045.2.1" => {
            let curve_oid = spki
                .algorithm
                .parameters
                .as_ref()
                .and_then(|p| p.as_oid().ok())
                .map(|o| o.to_id_string());
            match curve_oid.as_deref() {
                Some("1.2.840.10045.3.1.7") => "ECDSA P-256".to_string(),
                Some("1.3.132.0.34") => "ECDSA P-384".to_string(),
                Some("1.3.132.0.35") => "ECDSA P-521".to_string(),
                Some(other) => format!("ECDSA ({other})"),
                None => "ECDSA".to_string(),
            }
        }
        "1.3.101.112" => "Ed25519".to_string(),
        "1.3.101.113" => "Ed448".to_string(),
        other => format!("OID {other}"),
    }
}

fn describe_signature_algorithm(alg: &AlgorithmIdentifier<'_>) -> String {
    match alg.algorithm.to_id_string().as_str() {
        "1.2.840.10045.4.3.2" => "ecdsa-with-SHA256".to_string(),
        "1.2.840.10045.4.3.3" => "ecdsa-with-SHA384".to_string(),
        "1.2.840.10045.4.3.4" => "ecdsa-with-SHA512".to_string(),
        "1.2.840.113549.1.1.11" => "sha256WithRSAEncryption".to_string(),
        "1.2.840.113549.1.1.12" => "sha384WithRSAEncryption".to_string(),
        "1.2.840.113549.1.1.13" => "sha512WithRSAEncryption".to_string(),
        "1.2.840.113549.1.1.10" => "RSASSA-PSS".to_string(),
        "1.3.101.112" => "Ed25519".to_string(),
        "1.3.101.113" => "Ed448".to_string(),
        "1.2.840.113549.1.1.5" | "1.3.14.3.2.29" => "sha1WithRSAEncryption".to_string(),
        "1.2.840.10045.4.1" => "ecdsa-with-SHA1".to_string(),
        "1.2.840.113549.1.1.4" => "md5WithRSAEncryption".to_string(),
        other => format!("OID {other}"),
    }
}

fn is_weak_signature(alg: &AlgorithmIdentifier<'_>) -> bool {
    matches!(
        alg.algorithm.to_id_string().as_str(),
        "1.2.840.113549.1.1.4" // md5WithRSAEncryption
            | "1.2.840.113549.1.1.5" // sha1WithRSAEncryption
            | "1.3.14.3.2.29" // sha1WithRSA (obsolete OID)
            | "1.2.840.10045.4.1" // ecdsa-with-SHA1
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use rcgen::{
        BasicConstraints, CertificateParams, DistinguishedName, DnType, ExtendedKeyUsagePurpose,
        IsCa, Issuer, KeyPair,
    };

    fn make_chain(
        key_alg: &'static rcgen::SignatureAlgorithm,
        not_before: DateTime<Utc>,
        not_after: DateTime<Utc>,
        ekus: Vec<ExtendedKeyUsagePurpose>,
        include_intermediate: bool,
    ) -> String {
        let mut ca_params = CertificateParams::default();
        let mut ca_dn = DistinguishedName::new();
        ca_dn.push(DnType::CommonName, "Test Intermediate CA");
        ca_dn.push(DnType::OrganizationName, "Example CA");
        ca_params.distinguished_name = ca_dn;
        ca_params.is_ca = IsCa::Ca(BasicConstraints::Unconstrained);
        let ca_key = KeyPair::generate_for(&rcgen::PKCS_ECDSA_P384_SHA384).unwrap();
        let ca_cert = ca_params.self_signed(&ca_key).unwrap();
        let issuer = Issuer::from_params(&ca_params, &ca_key);

        let mut leaf_params = CertificateParams::new(vec!["app.example.test".to_string()]).unwrap();
        let mut leaf_dn = DistinguishedName::new();
        leaf_dn.push(DnType::CommonName, "app.example.test");
        leaf_params.distinguished_name = leaf_dn;
        leaf_params.not_before = time::OffsetDateTime::from_unix_timestamp(not_before.timestamp()).unwrap();
        leaf_params.not_after = time::OffsetDateTime::from_unix_timestamp(not_after.timestamp()).unwrap();
        leaf_params.extended_key_usages = ekus;
        let leaf_key = KeyPair::generate_for(key_alg).unwrap();
        let leaf_cert = leaf_params.signed_by(&leaf_key, &issuer).unwrap();

        if include_intermediate {
            format!("{}\n{}", leaf_cert.pem(), ca_cert.pem())
        } else {
            leaf_cert.pem()
        }
    }

    #[test]
    fn unissued_domain_returns_unissued_status() {
        let now = Utc.with_ymd_and_hms(2026, 12, 12, 0, 0, 0).unwrap();
        let audit = audit_domain_certificate(1, "unissued.test", "pending", None, now);
        assert_eq!(audit.audit_status, CertAuditStatus::Unissued);
        assert_eq!(audit.chain_length, 0);
        assert!(audit.findings.is_empty());
        assert_eq!(
            audit.limitations.trust_store_verification,
            "not_checked_offline"
        );
    }

    #[test]
    fn modern_short_lived_p384_server_auth_only_has_no_findings() {
        let now = Utc.with_ymd_and_hms(2026, 12, 12, 0, 0, 0).unwrap();
        let pem = make_chain(
            &rcgen::PKCS_ECDSA_P384_SHA384,
            now - chrono::Duration::days(1),
            now + chrono::Duration::days(6),
            vec![ExtendedKeyUsagePurpose::ServerAuth],
            true,
        );
        let audit = audit_domain_certificate(10, "app.example.test", "active", Some(&pem), now);
        assert_eq!(audit.audit_status, CertAuditStatus::NoFindings);
        assert_eq!(audit.leaf_key_algorithm.as_deref(), Some("ECDSA P-384"));
        assert_eq!(audit.chain_length, 2);
        assert_eq!(audit.issuer_cn.as_deref(), Some("Test Intermediate CA"));
        assert_eq!(audit.eku_has_server_auth, Some(true));
        assert_eq!(audit.eku_has_client_auth, Some(false));
        assert!(audit.findings.is_empty());
    }

    #[test]
    fn p256_leaf_is_not_flagged_as_non_compliant() {
        let now = Utc.with_ymd_and_hms(2026, 12, 12, 0, 0, 0).unwrap();
        let pem = make_chain(
            &rcgen::PKCS_ECDSA_P256_SHA256,
            now - chrono::Duration::days(2),
            now + chrono::Duration::days(40),
            vec![ExtendedKeyUsagePurpose::ServerAuth],
            true,
        );
        let audit = audit_domain_certificate(11, "p256.example.test", "active", Some(&pem), now);
        assert_eq!(audit.audit_status, CertAuditStatus::NoFindings);
        assert_eq!(audit.leaf_key_algorithm.as_deref(), Some("ECDSA P-256"));
    }

    #[test]
    fn rsa_2048_leaf_with_server_and_client_auth_flags_eku_attention() {
        let now = Utc.with_ymd_and_hms(2026, 12, 12, 0, 0, 0).unwrap();
        let pem = make_chain(
            &rcgen::PKCS_RSA_SHA256,
            now - chrono::Duration::days(5),
            now + chrono::Duration::days(85),
            vec![
                ExtendedKeyUsagePurpose::ServerAuth,
                ExtendedKeyUsagePurpose::ClientAuth,
            ],
            true,
        );
        let audit = audit_domain_certificate(12, "eku.example.test", "active", Some(&pem), now);
        assert_eq!(audit.audit_status, CertAuditStatus::Attention);
        assert_eq!(audit.leaf_key_algorithm.as_deref(), Some("RSA-2048"));
        assert!(audit
            .findings
            .iter()
            .any(|f| f.code == "eku_contains_client_auth"));
        // 90-day cert in late 2026 must NOT be flagged as exceeding the current 200-day limit
        assert!(!audit
            .findings
            .iter()
            .any(|f| f.code == "validity_exceeds_current_limit"));
    }

    #[test]
    fn expired_certificate_flags_action_required() {
        let now = Utc.with_ymd_and_hms(2026, 12, 12, 0, 0, 0).unwrap();
        let pem = make_chain(
            &rcgen::PKCS_ECDSA_P256_SHA256,
            now - chrono::Duration::days(95),
            now - chrono::Duration::days(5),
            vec![ExtendedKeyUsagePurpose::ServerAuth],
            true,
        );
        let audit = audit_domain_certificate(13, "expired.test", "active", Some(&pem), now);
        assert_eq!(audit.audit_status, CertAuditStatus::ActionRequired);
        assert!(audit
            .findings
            .iter()
            .any(|f| f.code == "certificate_expired"));
    }

    #[test]
    fn cert_exceeding_2027_100d_limit_flags_attention() {
        let issued = Utc.with_ymd_and_hms(2027, 4, 1, 0, 0, 0).unwrap();
        let now = issued + chrono::Duration::days(10);
        let pem = make_chain(
            &rcgen::PKCS_ECDSA_P384_SHA384,
            issued,
            issued + chrono::Duration::days(120),
            vec![ExtendedKeyUsagePurpose::ServerAuth],
            true,
        );
        let audit = audit_domain_certificate(14, "long.test", "active", Some(&pem), now);
        assert_eq!(audit.audit_status, CertAuditStatus::Attention);
        assert!(audit
            .findings
            .iter()
            .any(|f| f.code == "validity_exceeds_current_limit"));
    }

    #[test]
    fn leaf_only_pem_reports_info_without_false_failure() {
        let now = Utc.with_ymd_and_hms(2026, 12, 12, 0, 0, 0).unwrap();
        let pem = make_chain(
            &rcgen::PKCS_ECDSA_P384_SHA384,
            now - chrono::Duration::days(1),
            now + chrono::Duration::days(30),
            vec![ExtendedKeyUsagePurpose::ServerAuth],
            false,
        );
        let audit = audit_domain_certificate(15, "leafonly.test", "active", Some(&pem), now);
        assert_eq!(audit.audit_status, CertAuditStatus::NoFindings);
        assert_eq!(audit.chain_length, 1);
        assert!(audit
            .findings
            .iter()
            .any(|f| f.code == "intermediate_not_present_in_pem"));
    }

    #[test]
    fn malformed_and_oversized_pems_are_rejected_cleanly() {
        let now = Utc.with_ymd_and_hms(2026, 12, 12, 0, 0, 0).unwrap();
        let malformed =
            audit_domain_certificate(16, "bad.test", "active", Some("not-a-pem"), now);
        assert_eq!(malformed.audit_status, CertAuditStatus::ActionRequired);
        assert!(malformed.findings.iter().any(|f| f.code == "invalid_pem"));

        let oversized_str = "A".repeat(MAX_AUDIT_PEM_BYTES + 1);
        let oversized =
            audit_domain_certificate(17, "huge.test", "active", Some(&oversized_str), now);
        assert_eq!(oversized.audit_status, CertAuditStatus::ActionRequired);
        assert!(oversized
            .findings
            .iter()
            .any(|f| f.code == "pem_size_exceeded"));
    }

    #[test]
    fn not_yet_valid_intermediate_flags_action_required() {
        let now = Utc.with_ymd_and_hms(2026, 12, 12, 0, 0, 0).unwrap();

        let mut ca_params = CertificateParams::default();
        let mut ca_dn = DistinguishedName::new();
        ca_dn.push(DnType::CommonName, "Future Intermediate CA");
        ca_params.distinguished_name = ca_dn;
        ca_params.is_ca = IsCa::Ca(BasicConstraints::Unconstrained);
        ca_params.not_before =
            time::OffsetDateTime::from_unix_timestamp((now + chrono::Duration::days(10)).timestamp())
                .unwrap();
        ca_params.not_after =
            time::OffsetDateTime::from_unix_timestamp((now + chrono::Duration::days(365)).timestamp())
                .unwrap();
        let ca_key = KeyPair::generate_for(&rcgen::PKCS_ECDSA_P384_SHA384).unwrap();
        let ca_cert = ca_params.self_signed(&ca_key).unwrap();
        let issuer = Issuer::from_params(&ca_params, &ca_key);

        let mut leaf_params = CertificateParams::new(vec!["future-ca.test".to_string()]).unwrap();
        leaf_params.not_before =
            time::OffsetDateTime::from_unix_timestamp((now - chrono::Duration::days(1)).timestamp())
                .unwrap();
        leaf_params.not_after =
            time::OffsetDateTime::from_unix_timestamp((now + chrono::Duration::days(30)).timestamp())
                .unwrap();
        leaf_params.extended_key_usages = vec![ExtendedKeyUsagePurpose::ServerAuth];
        let leaf_key = KeyPair::generate_for(&rcgen::PKCS_ECDSA_P384_SHA384).unwrap();
        let leaf_cert = leaf_params.signed_by(&leaf_key, &issuer).unwrap();

        let pem = format!("{}\n{}", leaf_cert.pem(), ca_cert.pem());
        let audit = audit_domain_certificate(18, "future-ca.test", "active", Some(&pem), now);
        assert_eq!(audit.audit_status, CertAuditStatus::ActionRequired);
        assert!(audit
            .findings
            .iter()
            .any(|f| f.code == "intermediate_certificate_not_yet_valid"));
    }
}
