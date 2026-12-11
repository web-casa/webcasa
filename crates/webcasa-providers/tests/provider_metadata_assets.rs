// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

use std::path::Path;
use webcasa_providers::handlers::types::{ProviderMetadata, ServiceTypeRoute};

#[test]
fn every_provider_icon_url_resolves_to_a_bundled_local_asset() {
    let public_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../web/public");
    let mut all = ProviderMetadata::get_all();
    for alias in [
        ServiceTypeRoute::Rustfs,
        ServiceTypeRoute::Kv,
        ServiceTypeRoute::Blob,
    ] {
        if let Some(meta) = ProviderMetadata::get_by_type(&alias) {
            all.push(meta);
        }
    }
    for provider in all {
        assert!(
            provider.icon_url.starts_with("/providers/"),
            "provider {:?} icon_url must be a local /providers/ asset, got {}",
            provider.service_type,
            provider.icon_url
        );
        let asset_path = public_dir.join(provider.icon_url.trim_start_matches('/'));
        assert!(
            asset_path.is_file(),
            "provider {:?} icon_url {} is missing on disk at {}",
            provider.service_type,
            provider.icon_url,
            asset_path.display()
        );
    }
}
