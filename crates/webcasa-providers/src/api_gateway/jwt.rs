// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Strict fixed-algorithm (`HS256`) JWT minting and gateway verification for
//! PostgREST auto-REST endpoints, plus constant-time SHA-256 bearer token
//! verification for Edge HTTP SQL.

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use chrono::Utc;
use hmac::{Hmac, KeyInit, Mac};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

type HmacSha256 = Hmac<Sha256>;

pub const JWT_ISSUER: &str = "webcasa-dbaas";
pub const ROLE_ANON: &str = "wc_anon";
pub const ROLE_AUTHENTICATED: &str = "wc_authenticated";
pub const ROLE_SERVICE: &str = "wc_service_role";
pub const MAX_JWT_TTL_DAYS: i64 = 90;

pub const ALLOWED_POSTGREST_ROLES: &[&str] = &[ROLE_ANON, ROLE_AUTHENTICATED, ROLE_SERVICE];

#[derive(Debug, Clone, Serialize, Deserialize)]
struct JwtHeader {
    alg: String,
    typ: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct PostgrestJwtClaims {
    pub iss: String,
    pub aud: String,
    pub role: String,
    pub iat: i64,
    pub exp: i64,
}

#[derive(Debug, Clone, thiserror::Error, PartialEq, Eq)]
pub enum JwtVerifyError {
    #[error("Malformed JWT: expected three dot-separated segments")]
    Malformed,
    #[error("Unsupported JWT algorithm: only HS256 is accepted")]
    UnsupportedAlgorithm,
    #[error("Invalid JWT signature")]
    InvalidSignature,
    #[error("JWT has expired")]
    Expired,
    #[error("JWT issuer mismatch")]
    InvalidIssuer,
    #[error("JWT audience does not match target service")]
    InvalidAudience,
    #[error("JWT role '{0}' is not in the allowed PostgREST role allowlist")]
    DisallowedRole(String),
}

/// Canonical audience string bound to a specific managed service ID.
pub fn service_audience(service_id: i32) -> String {
    format!("service:{service_id}")
}

/// Mint a signed `HS256` JWT scoped to `service_id` and `role`.
pub fn mint_postgrest_jwt(
    secret: &[u8],
    service_id: i32,
    role: &str,
    ttl_seconds: i64,
) -> Result<(String, i64), JwtVerifyError> {
    if !ALLOWED_POSTGREST_ROLES.contains(&role) {
        return Err(JwtVerifyError::DisallowedRole(role.to_string()));
    }
    let now = Utc::now().timestamp();
    let bounded_ttl = ttl_seconds.clamp(60, MAX_JWT_TTL_DAYS * 86_400);
    let exp = now + bounded_ttl;

    let header = JwtHeader {
        alg: "HS256".to_string(),
        typ: "JWT".to_string(),
    };
    let claims = PostgrestJwtClaims {
        iss: JWT_ISSUER.to_string(),
        aud: service_audience(service_id),
        role: role.to_string(),
        iat: now,
        exp,
    };

    let header_json = serde_json::to_vec(&header).map_err(|_| JwtVerifyError::Malformed)?;
    let claims_json = serde_json::to_vec(&claims).map_err(|_| JwtVerifyError::Malformed)?;
    let signing_input = format!(
        "{}.{}",
        URL_SAFE_NO_PAD.encode(header_json),
        URL_SAFE_NO_PAD.encode(claims_json)
    );

    let mut mac =
        HmacSha256::new_from_slice(secret).map_err(|_| JwtVerifyError::InvalidSignature)?;
    mac.update(signing_input.as_bytes());
    let sig = URL_SAFE_NO_PAD.encode(mac.finalize().into_bytes());

    Ok((format!("{signing_input}.{sig}"), exp))
}

/// Verify a PostgREST JWT at the Web.Casa gateway before forwarding to the
/// sidecar. Enforces fixed `HS256`, constant-time MAC verification, exact
/// issuer, exact per-service audience, expiry, and explicit role allowlist.
pub fn verify_postgrest_jwt(
    token: &str,
    secret: &[u8],
    expected_service_id: i32,
) -> Result<PostgrestJwtClaims, JwtVerifyError> {
    let mut parts = token.split('.');
    let (Some(h_b64), Some(p_b64), Some(s_b64), None) =
        (parts.next(), parts.next(), parts.next(), parts.next())
    else {
        return Err(JwtVerifyError::Malformed);
    };

    let header_bytes = URL_SAFE_NO_PAD
        .decode(h_b64)
        .map_err(|_| JwtVerifyError::Malformed)?;
    let header: JwtHeader =
        serde_json::from_slice(&header_bytes).map_err(|_| JwtVerifyError::Malformed)?;
    if header.alg != "HS256" {
        return Err(JwtVerifyError::UnsupportedAlgorithm);
    }

    let sig_bytes = URL_SAFE_NO_PAD
        .decode(s_b64)
        .map_err(|_| JwtVerifyError::InvalidSignature)?;
    let signing_input = format!("{h_b64}.{p_b64}");
    let mut mac =
        HmacSha256::new_from_slice(secret).map_err(|_| JwtVerifyError::InvalidSignature)?;
    mac.update(signing_input.as_bytes());
    mac.verify_slice(&sig_bytes)
        .map_err(|_| JwtVerifyError::InvalidSignature)?;

    let payload_bytes = URL_SAFE_NO_PAD
        .decode(p_b64)
        .map_err(|_| JwtVerifyError::Malformed)?;
    let claims: PostgrestJwtClaims =
        serde_json::from_slice(&payload_bytes).map_err(|_| JwtVerifyError::Malformed)?;

    if claims.iss != JWT_ISSUER {
        return Err(JwtVerifyError::InvalidIssuer);
    }
    if claims.aud != service_audience(expected_service_id) {
        return Err(JwtVerifyError::InvalidAudience);
    }
    let now = Utc::now().timestamp();
    if claims.exp <= now {
        return Err(JwtVerifyError::Expired);
    }
    if !ALLOWED_POSTGREST_ROLES.contains(&claims.role.as_str()) {
        return Err(JwtVerifyError::DisallowedRole(claims.role));
    }

    Ok(claims)
}

/// Compute lowercase hex SHA-256 digest of a bearer token.
pub fn hash_bearer_token(token: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(token.as_bytes());
    hex::encode(hasher.finalize())
}

/// Constant-time comparison between a presented bearer token and a stored
/// lowercase hex SHA-256 hash.
pub fn verify_bearer_token_hash(presented_token: &str, expected_hex_hash: &str) -> bool {
    let actual = hash_bearer_token(presented_token);
    let a = actual.as_bytes();
    let b = expected_hex_hash.as_bytes();
    if a.len() != b.len() {
        return false;
    }
    let mut diff: u8 = 0;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mint_and_verify_valid_jwt() {
        let secret = b"0123456789abcdef0123456789abcdef";
        let (tok, exp) = mint_postgrest_jwt(secret, 42, ROLE_ANON, 3600).expect("mint");
        assert!(exp > Utc::now().timestamp());
        let claims = verify_postgrest_jwt(&tok, secret, 42).expect("verify");
        assert_eq!(claims.role, ROLE_ANON);
        assert_eq!(claims.aud, "service:42");
        assert_eq!(claims.iss, JWT_ISSUER);
    }

    #[test]
    fn rejects_cross_service_audience_and_wrong_secret() {
        let secret = b"0123456789abcdef0123456789abcdef";
        let (tok, _) = mint_postgrest_jwt(secret, 42, ROLE_SERVICE, 3600).expect("mint");
        assert_eq!(
            verify_postgrest_jwt(&tok, secret, 99),
            Err(JwtVerifyError::InvalidAudience)
        );
        assert_eq!(
            verify_postgrest_jwt(&tok, b"wrong-secret-0123456789abcdef012", 42),
            Err(JwtVerifyError::InvalidSignature)
        );
    }

    #[test]
    fn rejects_disallowed_role_and_alg_none() {
        let secret = b"0123456789abcdef0123456789abcdef";
        assert_eq!(
            mint_postgrest_jwt(secret, 1, "postgres", 3600),
            Err(JwtVerifyError::DisallowedRole("postgres".to_string()))
        );
        let h = URL_SAFE_NO_PAD.encode(r#"{"alg":"none","typ":"JWT"}"#);
        let p = URL_SAFE_NO_PAD.encode(
            r#"{"iss":"webcasa-dbaas","aud":"service:1","role":"wc_anon","iat":1,"exp":9999999999}"#,
        );
        let forged = format!("{h}.{p}.");
        assert_eq!(
            verify_postgrest_jwt(&forged, secret, 1),
            Err(JwtVerifyError::UnsupportedAlgorithm)
        );
    }

    #[test]
    fn constant_time_bearer_token_hash_check() {
        let tok = "wc_sql_deadbeef1234567890";
        let h = hash_bearer_token(tok);
        assert!(verify_bearer_token_hash(tok, &h));
        assert!(!verify_bearer_token_hash("wc_sql_wrong", &h));
    }
}
