// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! 384-dimensional vector embedding engine for Turso `F32_BLOB(384)`:
//! - Zero-dependency deterministic local hybrid hashing (`local_hash_v1`) by default
//! - Optional OpenAI-compatible external `/v1/embeddings` provider with strict
//!   HTTPS-only, SSRF/DNS-rebinding IP binding, no-redirect, and size/timeout bounds

use std::net::{IpAddr, SocketAddr};
use std::time::Duration;

use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use url::Url;

use crate::error::OpsMemoryError;

pub const EMBEDDING_DIM: usize = 384;
pub const LOCAL_EMBEDDING_SPACE: &str = "local_hash_v1";
pub const MAX_EMBEDDING_REQUEST_BYTES: usize = 64 * 1024;
pub const MAX_EMBEDDING_RESPONSE_BYTES: usize = 256 * 1024;
const EMBEDDING_HTTP_TIMEOUT: Duration = Duration::from_secs(10);
const DNS_TIMEOUT: Duration = Duration::from_secs(5);

/// Deterministic, zero-dependency 384-dimensional feature-hashing vector suitable for
/// embedded Turso `F32_BLOB(384)` hybrid recall (supports ASCII words and CJK bigrams).
pub fn local_hash_embedding(text: &str) -> Vec<f32> {
    let mut vec = vec![0.0f32; EMBEDDING_DIM];
    let normalized = text.to_lowercase();

    // Tokenize ASCII words + CJK characters & bigrams.
    let mut tokens: Vec<String> = Vec::new();
    let mut ascii_buf = String::new();
    let mut cjk_chars: Vec<char> = Vec::new();

    for ch in normalized.chars() {
        if ch.is_ascii_alphanumeric() || ch == '_' || ch == '-' {
            ascii_buf.push(ch);
            if !cjk_chars.is_empty() {
                push_cjk_ngrams(&cjk_chars, &mut tokens);
                cjk_chars.clear();
            }
        } else {
            if !ascii_buf.is_empty() {
                tokens.push(std::mem::take(&mut ascii_buf));
            }
            if !ch.is_whitespace() && !ch.is_ascii_punctuation() {
                cjk_chars.push(ch);
            } else if !cjk_chars.is_empty() {
                push_cjk_ngrams(&cjk_chars, &mut tokens);
                cjk_chars.clear();
            }
        }
    }
    if !ascii_buf.is_empty() {
        tokens.push(ascii_buf);
    }
    if !cjk_chars.is_empty() {
        push_cjk_ngrams(&cjk_chars, &mut tokens);
    }

    if tokens.is_empty() {
        vec[0] = 1.0;
        return vec;
    }

    for token in &tokens {
        accumulate_hashed_feature(&mut vec, token, 1.0);
        // Character trigrams for partial/stem matching on ASCII words.
        if token.is_ascii() && token.len() >= 4 {
            let bytes = token.as_bytes();
            for win in bytes.windows(3) {
                if let Ok(tri) = std::str::from_utf8(win) {
                    accumulate_hashed_feature(&mut vec, tri, 0.35);
                }
            }
        }
    }

    l2_normalize(&mut vec);
    vec
}

fn push_cjk_ngrams(chars: &[char], out: &mut Vec<String>) {
    for &c in chars {
        out.push(c.to_string());
    }
    for pair in chars.windows(2) {
        let mut s = String::with_capacity(8);
        s.push(pair[0]);
        s.push(pair[1]);
        out.push(s);
    }
}

fn accumulate_hashed_feature(vec: &mut [f32], feature: &str, weight: f32) {
    let digest = Sha256::digest(feature.as_bytes());
    let bucket_a = u16::from_le_bytes([digest[0], digest[1]]) as usize % EMBEDDING_DIM;
    let sign_a = if digest[2] & 1 == 0 { 1.0f32 } else { -1.0f32 };
    let bucket_b = u16::from_le_bytes([digest[3], digest[4]]) as usize % EMBEDDING_DIM;
    let sign_b = if digest[5] & 1 == 0 { 1.0f32 } else { -1.0f32 };
    vec[bucket_a] += sign_a * weight;
    vec[bucket_b] += sign_b * (weight * 0.5);
}

fn l2_normalize(vec: &mut [f32]) {
    let norm_sq: f64 = vec.iter().map(|v| (*v as f64) * (*v as f64)).sum();
    let norm = norm_sq.sqrt();
    if norm > 1e-12 && norm.is_finite() {
        for v in vec.iter_mut() {
            *v = ((*v as f64) / norm) as f32;
        }
    } else if let Some(first) = vec.first_mut() {
        *first = 1.0;
    }
}

/// Validate that a candidate vector has exact dimension `384`, all finite values,
/// non-zero magnitude, and return its L2-normalized copy.
pub fn validate_and_normalize_embedding(raw: &[f32]) -> Result<Vec<f32>, OpsMemoryError> {
    if raw.len() != EMBEDDING_DIM {
        return Err(OpsMemoryError::Validation {
            field: "embedding",
            reason: format!(
                "Expected embedding of dimension {EMBEDDING_DIM}, received {}",
                raw.len()
            ),
        });
    }
    if raw.iter().any(|v| !v.is_finite()) {
        return Err(OpsMemoryError::Validation {
            field: "embedding",
            reason: "Embedding contains NaN or infinite components".to_string(),
        });
    }
    let norm_sq: f64 = raw.iter().map(|v| (*v as f64) * (*v as f64)).sum();
    if norm_sq <= 1e-12 || !norm_sq.is_finite() {
        return Err(OpsMemoryError::Validation {
            field: "embedding",
            reason: "Embedding vector norm must be non-zero".to_string(),
        });
    }
    let mut normalized = raw.to_vec();
    l2_normalize(&mut normalized);
    Ok(normalized)
}

/// Serialize a validated 384-d float slice into the JSON array text expected by Turso `vector32(?)`.
pub fn format_vector32_literal(vec: &[f32]) -> String {
    let mut s = String::with_capacity(vec.len() * 10 + 2);
    s.push('[');
    for (i, v) in vec.iter().enumerate() {
        if i > 0 {
            s.push(',');
        }
        use std::fmt::Write as _;
        let _ = write!(&mut s, "{v:.6}");
    }
    s.push(']');
    s
}

/// Canonical vector-space tag isolating external embedding spaces from local hashing
/// and from one another so incompatible vectors are never compared.
pub fn compute_embedding_space(base_url: &str, model: &str) -> String {
    let normalized_url = base_url.trim().trim_end_matches('/').to_lowercase();
    let normalized_model = model.trim();
    let url_hash = hex::encode(&Sha256::digest(normalized_url.as_bytes())[..8]);
    format!("external:{url_hash}:{normalized_model}:{EMBEDDING_DIM}")
}

/// Target hash bound to admin consent so changing base URL or model requires fresh consent.
pub fn compute_consent_target_hash(base_url: &str, model: &str) -> String {
    let normalized_url = base_url.trim().trim_end_matches('/').to_lowercase();
    let normalized_model = model.trim();
    hex::encode(Sha256::digest(
        format!("{normalized_url}\n{normalized_model}").as_bytes(),
    ))
}

/// Validate an external embedding base URL against SSRF, scheme, and DNS-rebinding rules.
/// Returns `(parsed_endpoint_url, host_string, validated_socket_addr)`.
pub async fn validate_external_embedding_endpoint(
    base_url: &str,
) -> Result<(Url, String, SocketAddr), OpsMemoryError> {
    let trimmed = base_url.trim().trim_end_matches('/');
    let mut parsed = Url::parse(trimmed).map_err(|e| OpsMemoryError::Validation {
        field: "provider_base_url",
        reason: format!("Invalid URL: {e}"),
    })?;

    if parsed.scheme() != "https" {
        return Err(OpsMemoryError::BlockedEndpoint {
            url: trimmed.to_string(),
            reason: "Only https:// endpoints are permitted for external embedding providers"
                .to_string(),
        });
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return Err(OpsMemoryError::BlockedEndpoint {
            url: trimmed.to_string(),
            reason: "Embedded credentials in URL are forbidden".to_string(),
        });
    }
    let Some(host) = parsed.host_str().map(str::to_string) else {
        return Err(OpsMemoryError::Validation {
            field: "provider_base_url",
            reason: "URL must include a hostname".to_string(),
        });
    };
    let port = parsed.port_or_known_default().unwrap_or(443);

    let candidate_ips: Vec<IpAddr> = if let Ok(ip) = host.trim_matches(['[', ']']).parse::<IpAddr>() {
        vec![ip]
    } else {
        let lookup =
            tokio::time::timeout(DNS_TIMEOUT, tokio::net::lookup_host((host.as_str(), port))).await;
        let addrs: Vec<SocketAddr> = match lookup {
            Ok(Ok(iter)) => iter.collect(),
            Ok(Err(_)) | Err(_) => {
                return Err(OpsMemoryError::BlockedEndpoint {
                    url: trimmed.to_string(),
                    reason: "Hostname could not be resolved".to_string(),
                });
            }
        };
        if addrs.is_empty() {
            return Err(OpsMemoryError::BlockedEndpoint {
                url: trimmed.to_string(),
                reason: "Hostname resolved to no addresses".to_string(),
            });
        }
        addrs.into_iter().map(|a| a.ip()).collect()
    };

    let mut validated = Vec::with_capacity(candidate_ips.len());
    for ip in candidate_ips {
        let canonical = ip.to_canonical();
        if is_blocked_outbound_ip(canonical) {
            return Err(OpsMemoryError::BlockedEndpoint {
                url: trimmed.to_string(),
                reason: "Resolved IP belongs to a private, loopback, link-local, or reserved range"
                    .to_string(),
            });
        }
        // Also enforce shared control-plane mesh/metadata rules.
        let addr_str = SocketAddr::new(canonical, port).to_string();
        let socket_addr = webcasa_network::mesh::parse_endpoint(&addr_str).map_err(|_| {
            OpsMemoryError::BlockedEndpoint {
                url: trimmed.to_string(),
                reason: "Resolved IP is refused by outbound SSRF policy".to_string(),
            }
        })?;
        validated.push(socket_addr);
    }

    let pinned = validated
        .iter()
        .find(|a| a.is_ipv4())
        .or_else(|| validated.first())
        .copied()
        .ok_or_else(|| OpsMemoryError::BlockedEndpoint {
            url: trimmed.to_string(),
            reason: "No valid public IP resolved".to_string(),
        })?;

    // Normalize path to `/embeddings` if caller passed a base URL like `https://api.openai.com/v1`.
    let path = parsed.path().trim_end_matches('/');
    if !path.ends_with("/embeddings") {
        let new_path = if path.is_empty() {
            "/v1/embeddings".to_string()
        } else {
            format!("{path}/embeddings")
        };
        parsed.set_path(&new_path);
    }

    Ok((parsed, host, pinned))
}

fn is_blocked_outbound_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => {
            v4.is_loopback()
                || v4.is_private()
                || v4.is_link_local()
                || v4.is_broadcast()
                || v4.is_documentation()
                || v4.is_multicast()
                || v4.is_unspecified()
                || (v4.octets()[0] == 100 && (v4.octets()[1] & 0b1100_0000) == 64) // CGNAT 100.64.0.0/10
        }
        IpAddr::V6(v6) => {
            v6.is_loopback()
                || v6.is_unspecified()
                || v6.is_multicast()
                || (v6.segments()[0] & 0xfe00) == 0xfc00 // ULA fc00::/7
                || (v6.segments()[0] & 0xffc0) == 0xfe80 // link-local fe80::/10
        }
    }
}

#[derive(Serialize)]
struct OpenAiEmbeddingRequest<'a> {
    model: &'a str,
    input: &'a str,
    dimensions: usize,
}

#[derive(Deserialize)]
struct OpenAiEmbeddingResponse {
    data: Vec<OpenAiEmbeddingDatum>,
}

#[derive(Deserialize)]
struct OpenAiEmbeddingDatum {
    embedding: Vec<f32>,
}

/// Request a 384-d embedding from an OpenAI-compatible HTTPS endpoint with strict
/// IP pinning, disabled redirects, bounded request/response sizes, and redacted errors.
pub async fn fetch_external_embedding(
    base_url: &str,
    model: &str,
    api_key: &str,
    text: &str,
) -> Result<Vec<f32>, OpsMemoryError> {
    let (endpoint_url, host, pinned_addr) = validate_external_embedding_endpoint(base_url).await?;

    let req_body = serde_json::to_vec(&OpenAiEmbeddingRequest {
        model,
        input: text,
        dimensions: EMBEDDING_DIM,
    })
    .map_err(|e| OpsMemoryError::Validation {
        field: "content",
        reason: e.to_string(),
    })?;
    if req_body.len() > MAX_EMBEDDING_REQUEST_BYTES {
        return Err(OpsMemoryError::Validation {
            field: "content",
            reason: format!(
                "Embedding request exceeds maximum size of {} KiB",
                MAX_EMBEDDING_REQUEST_BYTES / 1024
            ),
        });
    }

    let client = reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(EMBEDDING_HTTP_TIMEOUT)
        .resolve(&host, pinned_addr)
        .build()
        .map_err(|e| OpsMemoryError::EmbeddingProvider {
            endpoint: host.clone(),
            reason: sanitize_provider_error(&e.to_string(), api_key),
        })?;

    let response = client
        .post(endpoint_url.clone())
        .header(reqwest::header::CONTENT_TYPE, "application/json")
        .bearer_auth(api_key)
        .body(req_body)
        .send()
        .await
        .map_err(|e| OpsMemoryError::EmbeddingProvider {
            endpoint: host.clone(),
            reason: sanitize_provider_error(&e.to_string(), api_key),
        })?;

    if response.status().is_redirection() {
        return Err(OpsMemoryError::BlockedEndpoint {
            url: endpoint_url.to_string(),
            reason: "External embedding redirects are forbidden by outbound SSRF policy"
                .to_string(),
        });
    }
    if !response.status().is_success() {
        return Err(OpsMemoryError::EmbeddingProvider {
            endpoint: host.clone(),
            reason: format!("Provider returned HTTP {}", response.status().as_u16()),
        });
    }

    let mut buf = Vec::new();
    let mut stream = response.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let bytes = chunk.map_err(|e| OpsMemoryError::EmbeddingProvider {
            endpoint: host.clone(),
            reason: sanitize_provider_error(&e.to_string(), api_key),
        })?;
        if buf.len().saturating_add(bytes.len()) > MAX_EMBEDDING_RESPONSE_BYTES {
            return Err(OpsMemoryError::EmbeddingProvider {
                endpoint: host.clone(),
                reason: format!(
                    "Provider response exceeded {} KiB limit",
                    MAX_EMBEDDING_RESPONSE_BYTES / 1024
                ),
            });
        }
        buf.extend_from_slice(&bytes);
    }

    let parsed: OpenAiEmbeddingResponse =
        serde_json::from_slice(&buf).map_err(|e| OpsMemoryError::EmbeddingProvider {
            endpoint: host.clone(),
            reason: format!("Invalid embedding JSON response: {e}"),
        })?;
    let first = parsed
        .data
        .into_iter()
        .next()
        .ok_or_else(|| OpsMemoryError::EmbeddingProvider {
            endpoint: host,
            reason: "Provider returned empty data array".to_string(),
        })?;

    validate_and_normalize_embedding(&first.embedding)
}

fn sanitize_provider_error(raw: &str, api_key: &str) -> String {
    if !api_key.is_empty() && raw.contains(api_key) {
        raw.replace(api_key, "[REDACTED]")
    } else {
        raw.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn local_hash_embedding_produces_normalized_384_vector() {
        let v1 = local_hash_embedding("nginx deployment failed with 502 bad gateway");
        let v2 = local_hash_embedding("nginx deployment 502 gateway error");
        let v3 = local_hash_embedding("completely unrelated billing invoice tax");
        assert_eq!(v1.len(), EMBEDDING_DIM);
        let sim_close: f32 = v1.iter().zip(&v2).map(|(a, b)| a * b).sum();
        let sim_far: f32 = v1.iter().zip(&v3).map(|(a, b)| a * b).sum();
        assert!(
            sim_close > sim_far,
            "expected similar ops notes ({sim_close}) to score higher than unrelated ({sim_far})"
        );
    }

    #[test]
    fn validate_embedding_rejects_nan_and_wrong_dimension() {
        assert!(validate_and_normalize_embedding(&[1.0, 2.0]).is_err());
        let mut with_nan = vec![0.1f32; EMBEDDING_DIM];
        with_nan[10] = f32::NAN;
        assert!(validate_and_normalize_embedding(&with_nan).is_err());
    }

    #[tokio::test]
    async fn external_endpoint_blocks_http_loopback_private_and_metadata() {
        for bad in [
            "http://api.openai.com/v1",
            "https://127.0.0.1/v1",
            "https://169.254.169.254/latest/meta-data",
            "https://192.168.1.5/v1",
            "https://[::1]/v1",
            "https://user:pass@api.openai.com/v1",
        ] {
            let err = validate_external_embedding_endpoint(bad)
                .await
                .expect_err("unsafe endpoint must be blocked");
            assert!(
                matches!(err, OpsMemoryError::BlockedEndpoint { .. }),
                "expected BlockedEndpoint for {bad}, got {err:?}"
            );
        }
    }
}
