// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Global Action Center (`GET /system/action-items`).
//!
//! Lives in the application composition layer (`temps-cli`) so it aggregates
//! read-only action items across SSH approvals, alarms, failed deployments,
//! and certificate health without introducing cross-domain crate cycles.

mod handler;
mod plugin;
mod service;

pub(crate) use plugin::ActionCenterPlugin;
