// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

pub mod cert_audit;
pub mod errors;
pub mod models;
pub mod providers;
pub mod repository;
pub mod service;

// Re-export main types
pub use cert_audit::{
    audit_domain_certificate, CertAuditFinding, CertAuditLimitations, CertAuditStatus,
    CertChainEntrySummary, CertFindingSeverity, DomainCertificateAudit,
};
pub use errors::{BuilderError, ProviderError, RepositoryError, TlsError};
pub use models::{
    AcmeAccount, Certificate, CertificateFilter, CertificateStatus, ChallengeData,
    ChallengeStrategy, ChallengeType, DnsChallengeData, ProvisioningResult, ValidationResult,
};
pub use providers::{CertificateProvider, LetsEncryptProvider};
pub use repository::{CertificateRepository, DefaultCertificateRepository};
pub use service::{TlsService, TlsServiceBuilder};
