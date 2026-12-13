// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Same-origin CSRF protection for interactive browser session endpoints.

use axum::http::{HeaderMap, StatusCode};
use webcasa_core::problemdetails::{self, Problem};

/// Verifies that a state-changing browser-session request originates from the
/// same site/origin.
///
/// Checks both `Sec-Fetch-Site` (when present) and `Origin` against `Host`
/// (when both are present). Requests lacking browser fetch metadata headers
/// (e.g. non-browser clients in unit tests) pass through, because interactive
/// endpoints independently enforce `auth.is_session() && auth.session_id().is_some()`.
pub fn verify_same_origin_csrf(headers: &HeaderMap) -> Result<(), Problem> {
    if let Some(site) = headers
        .get("sec-fetch-site")
        .and_then(|v| v.to_str().ok())
    {
        if !matches!(site, "same-origin" | "same-site" | "none") {
            return Err(problemdetails::new(StatusCode::FORBIDDEN)
                .with_title("Cross-Site Request Blocked")
                .with_detail(format!(
                    "Cross-site requests are forbidden for this endpoint (Sec-Fetch-Site: {site})."
                )));
        }
    }

    if let Some(origin) = headers.get("origin").and_then(|v| v.to_str().ok()) {
        let host = headers
            .get("host")
            .and_then(|v| v.to_str().ok())
            .unwrap_or_default();
        if !host.is_empty() {
            let expected_http = format!("http://{host}");
            let expected_https = format!("https://{host}");
            if origin != expected_http && origin != expected_https {
                return Err(problemdetails::new(StatusCode::FORBIDDEN)
                    .with_title("Origin Mismatch")
                    .with_detail("Cross-origin requests are not permitted for this endpoint."));
            }
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::HeaderValue;

    #[test]
    fn allows_same_origin_and_matching_origin_host() {
        let mut headers = HeaderMap::new();
        headers.insert("sec-fetch-site", HeaderValue::from_static("same-origin"));
        headers.insert("host", HeaderValue::from_static("panel.example.com"));
        headers.insert(
            "origin",
            HeaderValue::from_static("https://panel.example.com"),
        );
        assert!(verify_same_origin_csrf(&headers).is_ok());
    }

    #[test]
    fn rejects_cross_site_sec_fetch_site() {
        let mut headers = HeaderMap::new();
        headers.insert("sec-fetch-site", HeaderValue::from_static("cross-site"));
        let err = verify_same_origin_csrf(&headers).expect_err("cross-site must be rejected");
        assert_eq!(err.status_code, StatusCode::FORBIDDEN);
    }

    #[test]
    fn rejects_mismatched_origin_header() {
        let mut headers = HeaderMap::new();
        headers.insert("sec-fetch-site", HeaderValue::from_static("same-origin"));
        headers.insert("host", HeaderValue::from_static("panel.example.com"));
        headers.insert("origin", HeaderValue::from_static("https://evil.example"));
        let err = verify_same_origin_csrf(&headers).expect_err("mismatched origin must fail");
        assert_eq!(err.status_code, StatusCode::FORBIDDEN);
    }
}
