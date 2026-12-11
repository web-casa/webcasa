// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

#[test]
fn managed_service_extra_hosts_maps_host_gateway() {
    assert_eq!(
        webcasa_providers_core::utils::managed_service_extra_hosts(),
        Some(vec!["host.docker.internal:host-gateway".to_string()])
    );
}
