// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Turso `F32_BLOB(384)` AI Ops Memory service with strict row-level tenant isolation,
//! vector-space isolation, keyword-only degradation, and batched reindexing.

use std::collections::HashSet;
use std::sync::Arc;

use chrono::{DateTime, Utc};
use sea_orm::{ConnectionTrait, DatabaseBackend, DatabaseConnection, Statement, Value};
use serde::{Deserialize, Serialize};
use webcasa_core::EncryptionService;
use utoipa::ToSchema;
use zeroize::Zeroizing;

use crate::embedding::{
    compute_consent_target_hash, compute_embedding_space, fetch_external_embedding,
    format_vector32_literal, local_hash_embedding, validate_external_embedding_endpoint,
    EMBEDDING_DIM, LOCAL_EMBEDDING_SPACE,
};
use crate::error::OpsMemoryError;

const MAX_TITLE_LEN: usize = 200;
const MAX_CONTENT_LEN: usize = 16 * 1024;
const MAX_SEARCH_LIMIT: u64 = 50;
const KEYWORD_CANDIDATE_CAP: i64 = 200;

/// Row-level authorization scope computed by handlers / MCP extension from `AuthContext`.
#[derive(Debug, Clone)]
pub enum MemoryAccessScope {
    /// Administrator holding `SystemRead` (non-deployment token): can read global + all projects.
    GlobalAdmin,
    /// Project-scoped principal: can ONLY access rows where `project_id IN allowed_project_ids`.
    ProjectsOnly(Vec<i32>),
}

/// Public masked view of `ai_ops_embedding_settings`.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct EmbeddingSettingsView {
    pub enabled: bool,
    pub provider_base_url: Option<String>,
    pub model: Option<String>,
    pub has_api_key: bool,
    pub dimensions: i32,
    pub consent_acknowledged: bool,
    pub consent_valid_for_target: bool,
    pub active_embedding_space: String,
    pub updated_at: Option<DateTime<Utc>>,
}

/// Capability & onboarding state for the console UI.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct OpsMemoryCapabilityView {
    pub configured: bool,
    pub mode: String,
    pub active_embedding_space: String,
    pub total_memories: u64,
    pub out_of_space_memories: u64,
    pub reason: Option<String>,
    pub setup_path: Option<String>,
}

/// Input to update `ai_ops_embedding_settings`.
#[derive(Debug, Clone)]
pub struct UpdateEmbeddingSettingsInput {
    pub enabled: bool,
    pub provider_base_url: Option<String>,
    pub model: Option<String>,
    pub api_key: Option<Zeroizing<String>>,
    pub consent_acknowledged: bool,
}

/// Public view of one AI ops memory record.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct OpsMemoryView {
    pub id: i32,
    pub project_id: Option<i32>,
    pub category: String,
    pub title: String,
    pub content: String,
    pub metadata: Option<serde_json::Value>,
    pub embedding_space: String,
    pub created_by_user_id: Option<i32>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// Ranked hybrid search result item.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct OpsMemorySearchHit {
    pub memory: OpsMemoryView,
    pub score: f64,
    pub match_mode: String,
}

/// Search response reporting vector-space mode and degradation status.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct OpsMemorySearchResponse {
    pub hits: Vec<OpsMemorySearchHit>,
    pub active_embedding_space: String,
    pub degraded_to_keyword: bool,
}

/// Reindex summary returned by `POST /api/ops-memory/reindex`.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct ReindexSummary {
    pub target_embedding_space: String,
    pub reindexed: u64,
    pub failed: u64,
    pub remaining: u64,
    /// Cursor ID of the last inspected row in this batch; pass as `after_id` on the
    /// next request to avoid starving later records if an earlier row fails repeatedly.
    pub next_cursor_id: Option<i32>,
    pub failed_ids: Vec<i32>,
}

/// Input for recording a new ops memory.
#[derive(Debug, Clone)]
pub struct RecordMemoryInput {
    pub project_id: Option<i32>,
    pub category: String,
    pub title: String,
    pub content: String,
    pub metadata: Option<serde_json::Value>,
}

struct StoredEmbeddingSettings {
    enabled: bool,
    provider_base_url: Option<String>,
    model: Option<String>,
    encrypted_api_key: Option<String>,
    consent_acknowledged: bool,
    consent_target_hash: Option<String>,
    updated_at: Option<DateTime<Utc>>,
}

impl StoredEmbeddingSettings {
    fn is_external_active(&self) -> Option<(&str, &str, &str)> {
        if !self.enabled || !self.consent_acknowledged {
            return None;
        }
        let base_url = self.provider_base_url.as_deref()?.trim();
        let model = self.model.as_deref()?.trim();
        let enc_key = self.encrypted_api_key.as_deref()?;
        if base_url.is_empty() || model.is_empty() || enc_key.is_empty() {
            return None;
        }
        let expected_hash = compute_consent_target_hash(base_url, model);
        if self.consent_target_hash.as_deref() != Some(expected_hash.as_str()) {
            return None;
        }
        Some((base_url, model, enc_key))
    }

    fn active_space(&self) -> String {
        if let Some((url, model, _)) = self.is_external_active() {
            compute_embedding_space(url, model)
        } else {
            LOCAL_EMBEDDING_SPACE.to_string()
        }
    }
}

pub struct OpsMemoryService {
    db: Arc<DatabaseConnection>,
    encryption: Arc<EncryptionService>,
}

impl OpsMemoryService {
    pub fn new(db: Arc<DatabaseConnection>, encryption: Arc<EncryptionService>) -> Self {
        Self { db, encryption }
    }

    async fn load_embedding_settings(&self) -> Result<StoredEmbeddingSettings, OpsMemoryError> {
        let row = self
            .db
            .query_one_raw(Statement::from_string(
                DatabaseBackend::Sqlite,
                "SELECT enabled, provider_base_url, model, encrypted_api_key,
                        consent_acknowledged, consent_target_hash, updated_at
                 FROM ai_ops_embedding_settings WHERE id = 1"
                    .to_string(),
            ))
            .await
            .map_err(|e| OpsMemoryError::Database {
                operation: "load_embedding_settings",
                source: e,
            })?;

        let Some(row) = row else {
            return Ok(StoredEmbeddingSettings {
                enabled: false,
                provider_base_url: None,
                model: None,
                encrypted_api_key: None,
                consent_acknowledged: false,
                consent_target_hash: None,
                updated_at: None,
            });
        };

        let enabled: i64 = row.try_get("", "enabled").unwrap_or(0);
        let provider_base_url: Option<String> = row.try_get("", "provider_base_url").ok();
        let model: Option<String> = row.try_get("", "model").ok();
        let encrypted_api_key: Option<String> = row.try_get("", "encrypted_api_key").ok();
        let consent_acknowledged: i64 = row.try_get("", "consent_acknowledged").unwrap_or(0);
        let consent_target_hash: Option<String> = row.try_get("", "consent_target_hash").ok();
        let updated_at: Option<String> = row.try_get("", "updated_at").ok();

        Ok(StoredEmbeddingSettings {
            enabled: enabled != 0,
            provider_base_url,
            model,
            encrypted_api_key,
            consent_acknowledged: consent_acknowledged != 0,
            consent_target_hash,
            updated_at: updated_at.as_deref().map(parse_rfc3339_utc),
        })
    }

    pub async fn get_embedding_settings(&self) -> Result<EmbeddingSettingsView, OpsMemoryError> {
        let s = self.load_embedding_settings().await?;
        let consent_valid_for_target = match (s.provider_base_url.as_deref(), s.model.as_deref()) {
            (Some(u), Some(m)) if !u.trim().is_empty() && !m.trim().is_empty() => {
                s.consent_acknowledged
                    && s.consent_target_hash.as_deref()
                        == Some(compute_consent_target_hash(u, m).as_str())
            }
            _ => false,
        };
        Ok(EmbeddingSettingsView {
            enabled: s.enabled,
            provider_base_url: s.provider_base_url.clone(),
            model: s.model.clone(),
            has_api_key: s.encrypted_api_key.is_some(),
            dimensions: EMBEDDING_DIM as i32,
            consent_acknowledged: s.consent_acknowledged,
            consent_valid_for_target,
            active_embedding_space: s.active_space(),
            updated_at: s.updated_at,
        })
    }

    pub async fn get_capability(&self) -> Result<OpsMemoryCapabilityView, OpsMemoryError> {
        let s = self.load_embedding_settings().await?;
        let active_space = s.active_space();
        let total: i64 = self
            .db
            .query_one_raw(Statement::from_string(
                DatabaseBackend::Sqlite,
                "SELECT COUNT(*) AS cnt FROM ai_ops_memory".to_string(),
            ))
            .await
            .map_err(|e| OpsMemoryError::Database {
                operation: "count_ops_memories",
                source: e,
            })?
            .and_then(|r| r.try_get("", "cnt").ok())
            .unwrap_or(0);

        let out_of_space: i64 = self
            .db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT COUNT(*) AS cnt FROM ai_ops_memory WHERE embedding_space != ?1 OR embedding IS NULL",
                [active_space.clone().into()],
            ))
            .await
            .map_err(|e| OpsMemoryError::Database {
                operation: "count_out_of_space_memories",
                source: e,
            })?
            .and_then(|r| r.try_get("", "cnt").ok())
            .unwrap_or(0);

        let is_external = s.is_external_active().is_some();
        Ok(OpsMemoryCapabilityView {
            configured: true,
            mode: if is_external {
                "external_openai_compatible".to_string()
            } else {
                "local_hybrid_384".to_string()
            },
            active_embedding_space: active_space,
            total_memories: total.max(0) as u64,
            out_of_space_memories: out_of_space.max(0) as u64,
            reason: if !is_external {
                Some(
                    "Using built-in zero-dependency 384-d local Turso vector search. Configure an \
                     HTTPS OpenAI-compatible embedding provider in MCP settings for neural semantic search."
                        .to_string(),
                )
            } else {
                None
            },
            setup_path: Some("/settings/mcp-server".to_string()),
        })
    }

    pub async fn update_embedding_settings(
        &self,
        input: UpdateEmbeddingSettingsInput,
    ) -> Result<EmbeddingSettingsView, OpsMemoryError> {
        let existing = self.load_embedding_settings().await?;

        let provider_base_url = input
            .provider_base_url
            .map(|u| u.trim().trim_end_matches('/').to_string())
            .filter(|u| !u.is_empty());
        let model = input
            .model
            .map(|m| m.trim().to_string())
            .filter(|m| !m.is_empty());

        let encrypted_api_key = match input.api_key {
            Some(key) if !key.trim().is_empty() => Some(
                self.encryption
                    .encrypt_string(key.as_str())
                    .map_err(|e| OpsMemoryError::Crypto {
                        operation: "encrypt_embedding_api_key",
                        reason: e.to_string(),
                    })?,
            ),
            _ => existing.encrypted_api_key,
        };

        let mut consent_target_hash = existing.consent_target_hash;
        if input.enabled {
            let Some(ref url) = provider_base_url else {
                return Err(OpsMemoryError::Validation {
                    field: "provider_base_url",
                    reason: "provider_base_url is required when external embeddings are enabled"
                        .to_string(),
                });
            };
            let Some(ref model_name) = model else {
                return Err(OpsMemoryError::Validation {
                    field: "model",
                    reason: "model is required when external embeddings are enabled".to_string(),
                });
            };
            if encrypted_api_key.is_none() {
                return Err(OpsMemoryError::Validation {
                    field: "api_key",
                    reason: "api_key is required when external embeddings are enabled".to_string(),
                });
            }
            if !input.consent_acknowledged {
                return Err(OpsMemoryError::Validation {
                    field: "consent_acknowledged",
                    reason: "Administrator must acknowledge that ops memory text will be sent to \
                             the external embedding endpoint before enabling"
                        .to_string(),
                });
            }
            // Validate URL against HTTPS + SSRF policy right away.
            let _ = validate_external_embedding_endpoint(url).await?;
            consent_target_hash = Some(compute_consent_target_hash(url, model_name));
        } else if !input.consent_acknowledged {
            consent_target_hash = None;
        }

        let now = Utc::now().to_rfc3339();
        self.db
            .execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "INSERT INTO ai_ops_embedding_settings (
                    id, enabled, provider_base_url, model, encrypted_api_key,
                    dimensions, consent_acknowledged, consent_target_hash, updated_at
                 ) VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                 ON CONFLICT(id) DO UPDATE SET
                    enabled = excluded.enabled,
                    provider_base_url = excluded.provider_base_url,
                    model = excluded.model,
                    encrypted_api_key = excluded.encrypted_api_key,
                    dimensions = excluded.dimensions,
                    consent_acknowledged = excluded.consent_acknowledged,
                    consent_target_hash = excluded.consent_target_hash,
                    updated_at = excluded.updated_at",
                [
                    (if input.enabled { 1i64 } else { 0i64 }).into(),
                    provider_base_url.into(),
                    model.into(),
                    encrypted_api_key.into(),
                    (EMBEDDING_DIM as i64).into(),
                    (if input.consent_acknowledged { 1i64 } else { 0i64 }).into(),
                    consent_target_hash.into(),
                    now.into(),
                ],
            ))
            .await
            .map_err(|e| OpsMemoryError::Database {
                operation: "upsert_embedding_settings",
                source: e,
            })?;

        self.get_embedding_settings().await
    }

    /// Compute embedding vector for `text` in the active vector space.
    /// Returns `(embedding_space, Option<Vec<f32>>)`: when external embeddings are active
    /// and transiently fail, returns `None` instead of mixing incompatible local hash vectors.
    async fn embed_for_active_space(&self, text: &str) -> Result<(String, Option<Vec<f32>>), OpsMemoryError> {
        let settings = self.load_embedding_settings().await?;
        if let Some((base_url, model, enc_key)) = settings.is_external_active() {
            let space = compute_embedding_space(base_url, model);
            let api_key = Zeroizing::new(self.encryption.decrypt_string(enc_key).map_err(|e| {
                OpsMemoryError::Crypto {
                    operation: "decrypt_embedding_api_key",
                    reason: e.to_string(),
                }
            })?);
            match fetch_external_embedding(base_url, model, api_key.as_str(), text).await {
                Ok(vec) => Ok((space, Some(vec))),
                Err(err) => {
                    tracing::warn!(%err, space = %space, "External embedding failed; falling back without cross-space mixing");
                    Ok((space, None))
                }
            }
        } else {
            Ok((
                LOCAL_EMBEDDING_SPACE.to_string(),
                Some(local_hash_embedding(text)),
            ))
        }
    }

    /// Persist an AI ops memory record with its Turso `F32_BLOB(384)` embedding.
    pub async fn record_memory(
        &self,
        input: RecordMemoryInput,
        actor_user_id: i32,
    ) -> Result<OpsMemoryView, OpsMemoryError> {
        let title = input.title.trim().to_string();
        let content = input.content.trim().to_string();
        let category = normalize_category(&input.category)?;

        if title.is_empty() || title.len() > MAX_TITLE_LEN {
            return Err(OpsMemoryError::Validation {
                field: "title",
                reason: format!("Title must be between 1 and {MAX_TITLE_LEN} characters"),
            });
        }
        if content.is_empty() || content.len() > MAX_CONTENT_LEN {
            return Err(OpsMemoryError::Validation {
                field: "content",
                reason: format!("Content must be between 1 and {MAX_CONTENT_LEN} bytes"),
            });
        }

        let embed_input = format!("{category}\n{title}\n{content}");
        let (embedding_space, maybe_vec) = self.embed_for_active_space(&embed_input).await?;
        let metadata_json = input
            .metadata
            .as_ref()
            .map(serde_json::to_string)
            .transpose()
            .map_err(|e| OpsMemoryError::Validation {
                field: "metadata",
                reason: e.to_string(),
            })?;
        let now = Utc::now().to_rfc3339();

        let row = if let Some(vec) = maybe_vec {
            let vec_literal = format_vector32_literal(&vec);
            self.db
                .query_one_raw(Statement::from_sql_and_values(
                    DatabaseBackend::Sqlite,
                    "INSERT INTO ai_ops_memory (
                        project_id, kind, title, content, metadata_json,
                        embedding, embedding_space, created_by_user_id, created_at, updated_at
                     ) VALUES (?1, ?2, ?3, ?4, ?5, vector32(?6), ?7, ?8, ?9, ?9)
                     RETURNING id",
                    [
                        input.project_id.into(),
                        category.into(),
                        title.into(),
                        content.into(),
                        metadata_json.into(),
                        vec_literal.into(),
                        embedding_space.into(),
                        Some(actor_user_id).into(),
                        now.into(),
                    ],
                ))
                .await
        } else {
            self.db
                .query_one_raw(Statement::from_sql_and_values(
                    DatabaseBackend::Sqlite,
                    "INSERT INTO ai_ops_memory (
                        project_id, kind, title, content, metadata_json,
                        embedding, embedding_space, created_by_user_id, created_at, updated_at
                     ) VALUES (?1, ?2, ?3, ?4, ?5, NULL, ?6, ?7, ?8, ?8)
                     RETURNING id",
                    [
                        input.project_id.into(),
                        category.into(),
                        title.into(),
                        content.into(),
                        metadata_json.into(),
                        embedding_space.into(),
                        Some(actor_user_id).into(),
                        now.into(),
                    ],
                ))
                .await
        }
        .map_err(|e| OpsMemoryError::Database {
            operation: "insert_ops_memory",
            source: e,
        })?;

        let id: i32 = row
            .ok_or_else(|| OpsMemoryError::Database {
                operation: "insert_ops_memory_returning",
                source: sea_orm::DbErr::Custom("INSERT RETURNING returned no row".to_string()),
            })?
            .try_get("", "id")
            .map_err(|e| OpsMemoryError::Database {
                operation: "decode_inserted_memory_id",
                source: e,
            })?;

        self.get_memory_by_id_unchecked(id).await
    }

    /// Return distinct non-null `project_id` values present in `ai_ops_memory`
    /// so row-level authorization can batch-check project access without running SQL in handlers.
    pub async fn distinct_project_ids(&self) -> Result<Vec<i32>, OpsMemoryError> {
        let rows = self
            .db
            .query_all_raw(Statement::from_string(
                DatabaseBackend::Sqlite,
                "SELECT DISTINCT project_id FROM ai_ops_memory WHERE project_id IS NOT NULL ORDER BY project_id ASC"
                    .to_string(),
            ))
            .await
            .map_err(|e| OpsMemoryError::Database {
                operation: "distinct_memory_project_ids",
                source: e,
            })?;
        let mut ids = Vec::with_capacity(rows.len());
        for row in rows {
            if let Ok(pid) = row.try_get::<i32>("", "project_id") {
                ids.push(pid);
            }
        }
        Ok(ids)
    }

    async fn get_memory_by_id_unchecked(&self, memory_id: i32) -> Result<OpsMemoryView, OpsMemoryError> {
        let row = self
            .db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT id, project_id, kind, title, content, metadata_json,
                        embedding_space, created_by_user_id, created_at, updated_at
                 FROM ai_ops_memory WHERE id = ?1",
                [memory_id.into()],
            ))
            .await
            .map_err(|e| OpsMemoryError::Database {
                operation: "get_ops_memory",
                source: e,
            })?
            .ok_or(OpsMemoryError::NotFound { memory_id })?;
        decode_memory_row(&row)
    }

    /// List memories visible to `scope`, optionally narrowed to one `project_id`.
    pub async fn list_memories(
        &self,
        scope: &MemoryAccessScope,
        project_id_filter: Option<i32>,
        page: u64,
        page_size: u64,
    ) -> Result<(Vec<OpsMemoryView>, u64), OpsMemoryError> {
        let page = page.max(1);
        let page_size = page_size.clamp(1, 100);
        let offset = (page - 1) * page_size;

        let Some((where_sql, base_values)) = build_scope_where(scope, project_id_filter, 1)? else {
            return Ok((Vec::new(), 0));
        };

        let count_sql = format!("SELECT COUNT(*) AS cnt FROM ai_ops_memory WHERE {where_sql}");
        let total: i64 = self
            .db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                count_sql,
                base_values.clone(),
            ))
            .await
            .map_err(|e| OpsMemoryError::Database {
                operation: "count_scoped_ops_memories",
                source: e,
            })?
            .and_then(|r| r.try_get("", "cnt").ok())
            .unwrap_or(0);

        let limit_idx = base_values.len() + 1;
        let offset_idx = base_values.len() + 2;
        let list_sql = format!(
            "SELECT id, project_id, kind, title, content, metadata_json,
                    embedding_space, created_by_user_id, created_at, updated_at
             FROM ai_ops_memory
             WHERE {where_sql}
             ORDER BY created_at DESC, id DESC
             LIMIT ?{limit_idx} OFFSET ?{offset_idx}"
        );
        let mut list_values = base_values;
        list_values.push((page_size as i64).into());
        list_values.push((offset as i64).into());

        let rows = self
            .db
            .query_all_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                list_sql,
                list_values,
            ))
            .await
            .map_err(|e| OpsMemoryError::Database {
                operation: "list_scoped_ops_memories",
                source: e,
            })?;

        let mut items = Vec::with_capacity(rows.len());
        for row in rows {
            items.push(decode_memory_row(&row)?);
        }
        Ok((items, total.max(0) as u64))
    }

    /// Hybrid vector + keyword search using Turso native `vector_distance_cos` STRICTLY
    /// within rows matching `active_embedding_space`, plus bounded keyword fallback for
    /// out-of-space rows or transient external embedding failures.
    pub async fn search_memories(
        &self,
        scope: &MemoryAccessScope,
        project_id_filter: Option<i32>,
        query: &str,
        limit: u64,
    ) -> Result<OpsMemorySearchResponse, OpsMemoryError> {
        let query = query.trim();
        if query.is_empty() {
            return Err(OpsMemoryError::Validation {
                field: "query",
                reason: "Search query must not be empty".to_string(),
            });
        }
        let limit = limit.clamp(1, MAX_SEARCH_LIMIT) as usize;

        let (active_space, maybe_qvec) = self.embed_for_active_space(query).await?;
        let degraded_to_keyword = maybe_qvec.is_none();

        let Some((scope_where, scope_values)) = build_scope_where(scope, project_id_filter, 1)?
        else {
            return Ok(OpsMemorySearchResponse {
                hits: Vec::new(),
                active_embedding_space: active_space,
                degraded_to_keyword,
            });
        };

        let mut scored: Vec<OpsMemorySearchHit> = Vec::new();
        let mut seen_ids: HashSet<i32> = HashSet::new();

        // 1. Vector similarity search strictly isolated to `embedding_space = active_space`.
        if let Some(qvec) = maybe_qvec {
            let q_literal = format_vector32_literal(&qvec);
            let q_idx = scope_values.len() + 1;
            let space_idx = scope_values.len() + 2;
            let lim_idx = scope_values.len() + 3;
            let sql = format!(
                "SELECT id, project_id, kind, title, content, metadata_json,
                        embedding_space, created_by_user_id, created_at, updated_at,
                        vector_distance_cos(embedding, vector32(?{q_idx})) AS dist
                 FROM ai_ops_memory
                 WHERE ({scope_where})
                   AND embedding_space = ?{space_idx}
                   AND embedding IS NOT NULL
                 ORDER BY dist ASC
                 LIMIT ?{lim_idx}"
            );
            let mut vals = scope_values.clone();
            vals.push(q_literal.into());
            vals.push(active_space.clone().into());
            vals.push(((limit * 3).min(150) as i64).into());

            let rows = self
                .db
                .query_all_raw(Statement::from_sql_and_values(
                    DatabaseBackend::Sqlite,
                    sql,
                    vals,
                ))
                .await
                .map_err(|e| OpsMemoryError::Database {
                    operation: "vector_search_ops_memories",
                    source: e,
                })?;

            for row in rows {
                let mem = decode_memory_row(&row)?;
                let dist: f64 = row.try_get("", "dist").unwrap_or(1.0);
                let vec_sim = (1.0 - dist).clamp(-1.0, 1.0);
                let kw_score = keyword_overlap_score(query, &mem.title, &mem.content);
                // Hybrid blend: 70% vector similarity + 30% exact keyword overlap.
                let score = 0.7 * vec_sim + 0.3 * kw_score;
                seen_ids.insert(mem.id);
                scored.push(OpsMemorySearchHit {
                    memory: mem,
                    score,
                    match_mode: "hybrid_vector".to_string(),
                });
            }
        }

        // 2. Bounded keyword fallback for out-of-space / NULL-embedding rows or external outages.
        let lim_idx = scope_values.len() + 1;
        let kw_sql = format!(
            "SELECT id, project_id, kind, title, content, metadata_json,
                    embedding_space, created_by_user_id, created_at, updated_at
             FROM ai_ops_memory
             WHERE ({scope_where})
             ORDER BY created_at DESC, id DESC
             LIMIT ?{lim_idx}"
        );
        let mut kw_vals = scope_values;
        kw_vals.push(KEYWORD_CANDIDATE_CAP.into());

        let kw_rows = self
            .db
            .query_all_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                kw_sql,
                kw_vals,
            ))
            .await
            .map_err(|e| OpsMemoryError::Database {
                operation: "keyword_fallback_ops_memories",
                source: e,
            })?;

        for row in kw_rows {
            let mem = decode_memory_row(&row)?;
            if seen_ids.contains(&mem.id) {
                continue;
            }
            let kw_score = keyword_overlap_score(query, &mem.title, &mem.content);
            if kw_score > 0.0 {
                seen_ids.insert(mem.id);
                scored.push(OpsMemorySearchHit {
                    memory: mem,
                    score: kw_score * 0.65,
                    match_mode: "keyword_fallback".to_string(),
                });
            }
        }

        scored.sort_by(|a, b| {
            b.score
                .partial_cmp(&a.score)
                .unwrap_or(std::cmp::Ordering::Equal)
        });
        scored.truncate(limit);

        Ok(OpsMemorySearchResponse {
            hits: scored,
            active_embedding_space: active_space,
            degraded_to_keyword,
        })
    }

    /// Delete one memory record enforcing row-level `scope` in the `DELETE ... WHERE` predicate.
    pub async fn delete_memory(
        &self,
        memory_id: i32,
        scope: &MemoryAccessScope,
    ) -> Result<(), OpsMemoryError> {
        let Some((scope_where, mut vals)) = build_scope_where(scope, None, 2)? else {
            return Err(OpsMemoryError::Forbidden {
                scope: format!("memory:{memory_id}"),
                reason: "Caller has no authorized scope to delete this memory".to_string(),
            });
        };
        let mut all_vals = Vec::with_capacity(vals.len() + 1);
        all_vals.push(memory_id.into());
        all_vals.append(&mut vals);

        let sql = format!("DELETE FROM ai_ops_memory WHERE id = ?1 AND ({scope_where})");
        let exec = self
            .db
            .execute_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                sql,
                all_vals,
            ))
            .await
            .map_err(|e| OpsMemoryError::Database {
                operation: "delete_ops_memory",
                source: e,
            })?;

        if exec.rows_affected() == 0 {
            return Err(OpsMemoryError::NotFound { memory_id });
        }
        Ok(())
    }

    /// Re-embed up to `batch_size` records with `id > after_id` whose
    /// `embedding_space != active_space` or `embedding IS NULL`.
    pub async fn reindex_memories(
        &self,
        batch_size: u64,
        after_id: Option<i32>,
    ) -> Result<ReindexSummary, OpsMemoryError> {
        let batch = batch_size.clamp(1, 100) as i64;
        let cursor = after_id.unwrap_or(0).max(0);
        let settings = self.load_embedding_settings().await?;
        let target_space = settings.active_space();

        let rows = self
            .db
            .query_all_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT id, kind, title, content
                 FROM ai_ops_memory
                 WHERE id > ?1 AND (embedding_space != ?2 OR embedding IS NULL)
                 ORDER BY id ASC
                 LIMIT ?3",
                [cursor.into(), target_space.clone().into(), batch.into()],
            ))
            .await
            .map_err(|e| OpsMemoryError::Database {
                operation: "select_memories_for_reindex",
                source: e,
            })?;

        let mut reindexed = 0u64;
        let mut failed = 0u64;
        let mut failed_ids = Vec::new();
        let mut last_id: Option<i32> = None;
        let now = Utc::now().to_rfc3339();

        for row in rows {
            let id: i32 = row.try_get("", "id").unwrap_or(0);
            last_id = Some(id);
            let category: String = row.try_get("", "kind").unwrap_or_default();
            let title: String = row.try_get("", "title").unwrap_or_default();
            let content: String = row.try_get("", "content").unwrap_or_default();
            let text = format!("{category}\n{title}\n{content}");

            let (space, maybe_vec) = self.embed_for_active_space(&text).await?;
            if let Some(vec) = maybe_vec {
                let literal = format_vector32_literal(&vec);
                match self
                    .db
                    .execute_raw(Statement::from_sql_and_values(
                        DatabaseBackend::Sqlite,
                        "UPDATE ai_ops_memory
                         SET embedding = vector32(?1), embedding_space = ?2, updated_at = ?3
                         WHERE id = ?4",
                        [literal.into(), space.into(), now.clone().into(), id.into()],
                    ))
                    .await
                {
                    Ok(_) => reindexed += 1,
                    Err(_) => {
                        failed += 1;
                        failed_ids.push(id);
                    }
                }
            } else {
                failed += 1;
                failed_ids.push(id);
            }
        }

        let remaining: i64 = self
            .db
            .query_one_raw(Statement::from_sql_and_values(
                DatabaseBackend::Sqlite,
                "SELECT COUNT(*) AS cnt FROM ai_ops_memory
                 WHERE embedding_space != ?1 OR embedding IS NULL",
                [target_space.clone().into()],
            ))
            .await
            .map_err(|e| OpsMemoryError::Database {
                operation: "count_remaining_reindex",
                source: e,
            })?
            .and_then(|r| r.try_get("", "cnt").ok())
            .unwrap_or(0);

        Ok(ReindexSummary {
            target_embedding_space: target_space,
            reindexed,
            failed,
            remaining: remaining.max(0) as u64,
            next_cursor_id: last_id,
            failed_ids,
        })
    }
}

fn normalize_category(raw: &str) -> Result<String, OpsMemoryError> {
    let trimmed = raw.trim().to_ascii_lowercase();
    if trimmed.is_empty() || trimmed.len() > 64 {
        return Err(OpsMemoryError::Validation {
            field: "category",
            reason: "Category must be between 1 and 64 characters".to_string(),
        });
    }
    let valid = trimmed
        .bytes()
        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || matches!(b, b'_' | b'-'));
    if !valid {
        return Err(OpsMemoryError::Validation {
            field: "category",
            reason: "Category may only contain lowercase letters, digits, '_' and '-'".to_string(),
        });
    }
    Ok(trimmed)
}

/// Build a parameterized SQL `WHERE` clause enforcing `MemoryAccessScope`.
/// Returns `Ok(None)` when the caller has zero authorized rows (empty result).
fn build_scope_where(
    scope: &MemoryAccessScope,
    project_id_filter: Option<i32>,
    start_param_idx: usize,
) -> Result<Option<(String, Vec<Value>)>, OpsMemoryError> {
    match scope {
        MemoryAccessScope::GlobalAdmin => {
            if let Some(pid) = project_id_filter {
                Ok(Some((
                    format!("project_id = ?{start_param_idx}"),
                    vec![pid.into()],
                )))
            } else {
                Ok(Some(("1 = 1".to_string(), Vec::new())))
            }
        }
        MemoryAccessScope::ProjectsOnly(allowed) => {
            if let Some(pid) = project_id_filter {
                if !allowed.contains(&pid) {
                    return Err(OpsMemoryError::Forbidden {
                        scope: format!("project:{pid}"),
                        reason: "Caller does not have access to this project's ops memories"
                            .to_string(),
                    });
                }
                Ok(Some((
                    format!("project_id = ?{start_param_idx}"),
                    vec![pid.into()],
                )))
            } else {
                if allowed.is_empty() {
                    return Ok(None);
                }
                let placeholders: Vec<String> = (0..allowed.len())
                    .map(|i| format!("?{}", start_param_idx + i))
                    .collect();
                let vals: Vec<Value> = allowed.iter().map(|pid| (*pid).into()).collect();
                Ok(Some((
                    format!("project_id IN ({})", placeholders.join(", ")),
                    vals,
                )))
            }
        }
    }
}

fn keyword_overlap_score(query: &str, title: &str, content: &str) -> f64 {
    let q_lower = query.to_lowercase();
    let haystack = format!("{} {}", title.to_lowercase(), content.to_lowercase());
    if haystack.contains(&q_lower) {
        return 1.0;
    }
    let terms: Vec<&str> = q_lower
        .split(|c: char| c.is_whitespace() || c.is_ascii_punctuation())
        .filter(|t| t.len() >= 2)
        .collect();
    if terms.is_empty() {
        return 0.0;
    }
    let matched = terms.iter().filter(|t| haystack.contains(**t)).count();
    (matched as f64) / (terms.len() as f64)
}

fn parse_rfc3339_utc(raw: &str) -> DateTime<Utc> {
    DateTime::parse_from_rfc3339(raw)
        .map(|dt| dt.with_timezone(&Utc))
        .unwrap_or_else(|_| Utc::now())
}

fn decode_memory_row(row: &sea_orm::QueryResult) -> Result<OpsMemoryView, OpsMemoryError> {
    let decode_err = |source| OpsMemoryError::Database {
        operation: "decode_ops_memory_row",
        source,
    };
    let id: i32 = row.try_get("", "id").map_err(decode_err)?;
    let project_id: Option<i32> = row.try_get("", "project_id").map_err(decode_err)?;
    let category: String = row.try_get("", "kind").map_err(decode_err)?;
    let title: String = row.try_get("", "title").map_err(decode_err)?;
    let content: String = row.try_get("", "content").map_err(decode_err)?;
    let metadata_json: Option<String> = row.try_get("", "metadata_json").map_err(decode_err)?;
    let embedding_space: String = row.try_get("", "embedding_space").map_err(decode_err)?;
    let created_by_user_id: Option<i32> =
        row.try_get("", "created_by_user_id").map_err(decode_err)?;
    let created_at: String = row.try_get("", "created_at").map_err(decode_err)?;
    let updated_at: String = row.try_get("", "updated_at").map_err(decode_err)?;

    Ok(OpsMemoryView {
        id,
        project_id,
        category,
        title,
        content,
        metadata: metadata_json
            .as_deref()
            .and_then(|s| serde_json::from_str::<serde_json::Value>(s).ok()),
        embedding_space,
        created_by_user_id,
        created_at: parse_rfc3339_utc(&created_at),
        updated_at: parse_rfc3339_utc(&updated_at),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use sea_orm_migration::MigratorTrait;
    use tempfile::TempDir;

    async fn setup_memory_service() -> (TempDir, Arc<DatabaseConnection>, OpsMemoryService) {
        let dir = TempDir::new().expect("tempdir");
        let url = webcasa_database::default_database_url(dir.path());
        let db = Arc::new(
            webcasa_database::connect_pooled(&url)
                .await
                .expect("connect turso"),
        );
        webcasa_migrations::Migrator::up(db.as_ref(), None)
            .await
            .expect("migrations");
        let enc = Arc::new(
            EncryptionService::new(
                "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
            )
            .expect("enc"),
        );
        let svc = OpsMemoryService::new(db.clone(), enc);
        (dir, db, svc)
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn vector_search_tenant_isolation_and_cross_space_separation() {
        let (_dir, db, svc) = setup_memory_service().await;

        // Global admin memory (project_id = None)
        let global_mem = svc
            .record_memory(
                RecordMemoryInput {
                    project_id: None,
                    category: "incident".to_string(),
                    title: "Global Pingora TLS timeout fix".to_string(),
                    content: "Increased upstream connect timeout on edge proxy".to_string(),
                    metadata: None,
                },
                1,
            )
            .await
            .expect("record global");

        // Project 10 memory
        let p10_mem = svc
            .record_memory(
                RecordMemoryInput {
                    project_id: Some(10),
                    category: "deploy".to_string(),
                    title: "Nginx unprivileged port 8080".to_string(),
                    content: "Use nginxinc/nginx-unprivileged listening on 8080 under cap_drop ALL"
                        .to_string(),
                    metadata: None,
                },
                1,
            )
            .await
            .expect("record p10");

        // Project 20 memory (different tenant)
        let _p20_mem = svc
            .record_memory(
                RecordMemoryInput {
                    project_id: Some(20),
                    category: "deploy".to_string(),
                    title: "Project 20 secret rollout note".to_string(),
                    content: "Nginx unprivileged port 8080 custom cache config".to_string(),
                    metadata: None,
                },
                2,
            )
            .await
            .expect("record p20");

        // 1. Project 10 caller MUST NOT see Project 20 or global memories.
        let p10_scope = MemoryAccessScope::ProjectsOnly(vec![10]);
        let search_p10 = svc
            .search_memories(&p10_scope, None, "nginx unprivileged 8080", 10)
            .await
            .expect("search p10");
        assert_eq!(search_p10.hits.len(), 1);
        assert_eq!(search_p10.hits[0].memory.id, p10_mem.id);
        assert_eq!(search_p10.hits[0].match_mode, "hybrid_vector");

        // Cross-project filter returns Forbidden.
        let cross_err = svc
            .search_memories(&p10_scope, Some(20), "nginx", 10)
            .await
            .expect_err("cross-project search must be forbidden");
        assert!(matches!(cross_err, OpsMemoryError::Forbidden { .. }));

        // Cross-project delete cannot delete global or other-project records.
        let del_global = svc.delete_memory(global_mem.id, &p10_scope).await;
        assert!(matches!(del_global, Err(OpsMemoryError::NotFound { .. })));

        // 2. Simulate an out-of-space record (different embedding_space) and verify it does not
        // mix into vector_distance_cos, only keyword fallback, and reindex upgrades it.
        db.execute_raw(Statement::from_sql_and_values(
            DatabaseBackend::Sqlite,
            "UPDATE ai_ops_memory SET embedding_space = 'external:legacy:v0:384' WHERE id = ?1",
            [p10_mem.id.into()],
        ))
        .await
        .expect("change space");

        let cap = svc.get_capability().await.expect("cap");
        assert_eq!(cap.out_of_space_memories, 1);

        let fallback_res = svc
            .search_memories(&p10_scope, None, "nginx unprivileged", 10)
            .await
            .expect("fallback search");
        assert_eq!(fallback_res.hits.len(), 1);
        assert_eq!(fallback_res.hits[0].match_mode, "keyword_fallback");

        let reindex = svc.reindex_memories(10, None).await.expect("reindex");
        assert_eq!(reindex.reindexed, 1);
        assert_eq!(reindex.remaining, 0);
        assert_eq!(reindex.next_cursor_id, Some(p10_mem.id));
        assert!(reindex.failed_ids.is_empty());
    }
}
