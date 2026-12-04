// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Shared row-level authorization helpers for AI Ops Memory across REST and MCP.
//!
//! Security invariants:
//! - Global rows (`project_id IS NULL`) are strictly reserved for instance-level
//!   administrators (`SystemRead` for reads, `SystemAdmin` for writes) holding an
//!   unscoped, non-deployment-token credential.
//! - Scoped API keys (`ApiKeyScope`) and deployment tokens are strictly confined
//!   to their bound `project_id`.
//! - When a [`ProjectAccessChecker`] plugin is installed, non-instance-admins are
//!   fail-closed checked against the checker for every project ID.

use std::sync::Arc;

use temps_authz::{AuthContext, Permission};
use temps_core::ProjectAccessChecker;

use crate::error::OpsMemoryError;
use crate::memory::{MemoryAccessScope, OpsMemoryService};

/// Resolve the row-level read scope for `auth`, optionally narrowed to `requested_project_id`.
pub async fn resolve_read_scope(
    auth: &AuthContext,
    memory_service: &OpsMemoryService,
    project_access_checker: Option<&Arc<dyn ProjectAccessChecker>>,
    requested_project_id: Option<i32>,
) -> Result<MemoryAccessScope, OpsMemoryError> {
    if !auth.has_permission(&Permission::ProjectsRead) && !auth.has_permission(&Permission::SystemRead)
    {
        return Err(OpsMemoryError::Forbidden {
            scope: "ops_memory:read".to_string(),
            reason: "Missing projects:read or system:read permission".to_string(),
        });
    }

    // 1. Project-confined credentials (deployment tokens & project-scoped API keys)
    //    can NEVER access global rows or other projects.
    if let Some(bound_pid) = auth.project_id() {
        if let Some(req_pid) = requested_project_id {
            if req_pid != bound_pid {
                return Err(OpsMemoryError::Forbidden {
                    scope: format!("project:{req_pid}"),
                    reason: format!("Credential is confined to project {bound_pid}"),
                });
            }
        }
        if let Some(checker) = project_access_checker {
            if !auth.is_instance_admin() && !auth.is_deployment_token() {
                let allowed = checker
                    .user_can_access_project(auth.user_id(), bound_pid)
                    .await
                    .map_err(|e| OpsMemoryError::Forbidden {
                        scope: format!("project:{bound_pid}"),
                        reason: format!("Project access check failed closed: {e}"),
                    })?;
                if !allowed {
                    return Ok(MemoryAccessScope::ProjectsOnly(Vec::new()));
                }
            }
        }
        return Ok(MemoryAccessScope::ProjectsOnly(vec![bound_pid]));
    }

    // 2. Unscoped instance-level readers (`SystemRead`) can view global + all project memories.
    if auth.has_permission(&Permission::SystemRead) && !auth.is_deployment_token() {
        return Ok(MemoryAccessScope::GlobalAdmin);
    }

    // 3. Non-admin users / unscoped non-SystemRead API keys: project rows only (never NULL).
    if let Some(req_pid) = requested_project_id {
        if let Some(checker) = project_access_checker {
            let allowed = checker
                .user_can_access_project(auth.user_id(), req_pid)
                .await
                .map_err(|e| OpsMemoryError::Forbidden {
                    scope: format!("project:{req_pid}"),
                    reason: format!("Project access check failed closed: {e}"),
                })?;
            if !allowed {
                return Err(OpsMemoryError::Forbidden {
                    scope: format!("project:{req_pid}"),
                    reason: format!("User lacks access to project {req_pid}"),
                });
            }
        }
        return Ok(MemoryAccessScope::ProjectsOnly(vec![req_pid]));
    }

    // No explicit project filter: inspect distinct project IDs present in `ai_ops_memory`
    // and filter through `ProjectAccessChecker` (fail-closed on checker errors).
    let all_pids = memory_service.distinct_project_ids().await?;
    if all_pids.is_empty() {
        return Ok(MemoryAccessScope::ProjectsOnly(Vec::new()));
    }

    let allowed_pids = if let Some(checker) = project_access_checker {
        let map = checker
            .user_can_access_projects(auth.user_id(), &all_pids)
            .await
            .map_err(|e| OpsMemoryError::Forbidden {
                scope: "projects:batch".to_string(),
                reason: format!("Project access check failed closed: {e}"),
            })?;
        all_pids
            .into_iter()
            .filter(|pid| map.get(pid).copied().unwrap_or(false))
            .collect()
    } else {
        all_pids
    };

    Ok(MemoryAccessScope::ProjectsOnly(allowed_pids))
}

/// Authorize recording a memory for `target_project_id` (`None` = global ops memory).
pub async fn authorize_record_memory(
    auth: &AuthContext,
    project_access_checker: Option<&Arc<dyn ProjectAccessChecker>>,
    target_project_id: Option<i32>,
) -> Result<(), OpsMemoryError> {
    if auth.is_deployment_token() {
        return Err(OpsMemoryError::Forbidden {
            scope: "ops_memory:write".to_string(),
            reason: "Deployment tokens cannot write AI ops memories".to_string(),
        });
    }

    match target_project_id {
        None => {
            if auth.project_id().is_some() || !auth.has_permission(&Permission::SystemAdmin) {
                return Err(OpsMemoryError::Forbidden {
                    scope: "global".to_string(),
                    reason: "Recording global ops memory (project_id=null) requires unscoped system:admin permission".to_string(),
                });
            }
            Ok(())
        }
        Some(pid) => {
            if pid <= 0 {
                return Err(OpsMemoryError::Validation {
                    field: "project_id",
                    reason: "project_id must be a positive integer".to_string(),
                });
            }
            if !auth.is_scoped_to_project(pid) {
                return Err(OpsMemoryError::Forbidden {
                    scope: format!("project:{pid}"),
                    reason: "API key scope does not permit writing to this project".to_string(),
                });
            }
            if !auth.has_permission(&Permission::ProjectsWrite)
                && !auth.has_permission(&Permission::SystemAdmin)
            {
                return Err(OpsMemoryError::Forbidden {
                    scope: format!("project:{pid}"),
                    reason: "Missing projects:write or system:admin permission".to_string(),
                });
            }
            if !auth.is_instance_admin() {
                if let Some(checker) = project_access_checker {
                    let allowed = checker
                        .user_can_access_project(auth.user_id(), pid)
                        .await
                        .map_err(|e| OpsMemoryError::Forbidden {
                            scope: format!("project:{pid}"),
                            reason: format!("Project access check failed closed: {e}"),
                        })?;
                    if !allowed {
                        return Err(OpsMemoryError::Forbidden {
                            scope: format!("project:{pid}"),
                            reason: format!("User lacks access to project {pid}"),
                        });
                    }
                    if let Some(perms) = checker
                        .effective_project_permissions(auth.user_id(), pid)
                        .await
                        .map_err(|e| OpsMemoryError::Forbidden {
                            scope: format!("project:{pid}"),
                            reason: format!("Project permission check failed closed: {e}"),
                        })?
                    {
                        if !perms.iter().any(|p| p == "projects:write") {
                            return Err(OpsMemoryError::Forbidden {
                                scope: format!("project:{pid}"),
                                reason: format!(
                                    "User lacks projects:write within project {pid}"
                                ),
                            });
                        }
                    }
                }
            }
            Ok(())
        }
    }
}

/// Resolve the row-level delete scope for `auth`.
pub async fn resolve_delete_scope(
    auth: &AuthContext,
    memory_service: &OpsMemoryService,
    project_access_checker: Option<&Arc<dyn ProjectAccessChecker>>,
) -> Result<MemoryAccessScope, OpsMemoryError> {
    if auth.is_deployment_token() {
        return Err(OpsMemoryError::Forbidden {
            scope: "ops_memory:delete".to_string(),
            reason: "Deployment tokens cannot delete AI ops memories".to_string(),
        });
    }
    if !auth.has_permission(&Permission::ProjectsWrite)
        && !auth.has_permission(&Permission::SystemAdmin)
    {
        return Err(OpsMemoryError::Forbidden {
            scope: "ops_memory:delete".to_string(),
            reason: "Missing projects:write or system:admin permission".to_string(),
        });
    }
    if let Some(bound_pid) = auth.project_id() {
        if !auth.is_instance_admin() {
            if let Some(checker) = project_access_checker {
                let allowed = checker
                    .user_can_access_project(auth.user_id(), bound_pid)
                    .await
                    .map_err(|e| OpsMemoryError::Forbidden {
                        scope: format!("project:{bound_pid}"),
                        reason: format!("Project access check failed closed: {e}"),
                    })?;
                if !allowed {
                    return Ok(MemoryAccessScope::ProjectsOnly(Vec::new()));
                }
            }
        }
        return Ok(MemoryAccessScope::ProjectsOnly(vec![bound_pid]));
    }
    if auth.has_permission(&Permission::SystemAdmin) {
        return Ok(MemoryAccessScope::GlobalAdmin);
    }

    let all_pids = memory_service.distinct_project_ids().await?;
    if all_pids.is_empty() {
        return Ok(MemoryAccessScope::ProjectsOnly(Vec::new()));
    }
    let allowed_pids = if let Some(checker) = project_access_checker {
        let perms_map = checker
            .effective_project_permissions_batch(auth.user_id(), &all_pids)
            .await
            .map_err(|e| OpsMemoryError::Forbidden {
                scope: "projects:delete_batch".to_string(),
                reason: format!("Project permission check failed closed: {e}"),
            })?;
        let access_map = checker
            .user_can_access_projects(auth.user_id(), &all_pids)
            .await
            .map_err(|e| OpsMemoryError::Forbidden {
                scope: "projects:delete_batch".to_string(),
                reason: format!("Project access check failed closed: {e}"),
            })?;
        all_pids
            .into_iter()
            .filter(|pid| {
                if !access_map.get(pid).copied().unwrap_or(false) {
                    return false;
                }
                match perms_map.get(pid) {
                    Some(Some(perms)) => perms.iter().any(|p| p == "projects:write"),
                    _ => true,
                }
            })
            .collect()
    } else {
        all_pids
    };

    Ok(MemoryAccessScope::ProjectsOnly(allowed_pids))
}
