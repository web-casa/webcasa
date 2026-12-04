// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

#![allow(missing_docs)]

use std::collections::HashMap;
use std::future::Future;
use std::path::{Path, PathBuf};
use std::pin::Pin;
use std::sync::Arc;

use futures_util::Stream;
use sea_query::Value as SeaValue;
use tokio::sync::{Mutex, OwnedMutexGuard, OwnedRwLockReadGuard, RwLock};
use tracing::instrument;

use crate::{
    error::*, AccessMode, ColIdx, DatabaseConnection, DatabaseConnectionType, DatabaseTransaction,
    DbBackend, DbErr, ExecResult, ExecResultHolder, InnerConnection, IsolationLevel, QueryResult,
    QueryResultRow, Statement, TransactionError, TryGetError,
};

/// Default WAL size threshold (32 MiB) before triggering an automatic `TRUNCATE` checkpoint.
pub const DEFAULT_WAL_CHECKPOINT_THRESHOLD_BYTES: u64 = 32 * 1024 * 1024;

/// Offload a Turso operation from Tokio async workers so synchronous pread/pwrite/fsync calls
/// inside `turso_core` cannot starve HTTP / timer / heartbeat polling (ePHPm production rule #1).
pub(crate) async fn offload_turso<F, T>(fut: F) -> T
where
    F: Future<Output = T>,
{
    match tokio::runtime::Handle::try_current() {
        Ok(handle) if handle.runtime_flavor() == tokio::runtime::RuntimeFlavor::MultiThread => {
            tokio::task::block_in_place(|| handle.block_on(fut))
        }
        _ => fut.await,
    }
}

/// Convert a `turso::Error` into `DbErr::Query`.
fn turso_query_err(err: turso::Error) -> DbErr {
    DbErr::Query(RuntimeErr::Internal(err.to_string()))
}

/// Convert a `turso::Error` into `DbErr::Exec`.
fn turso_exec_err(err: turso::Error) -> DbErr {
    DbErr::Exec(RuntimeErr::Internal(err.to_string()))
}

/// Convert a `turso::Error` into `DbErr::Conn`.
fn turso_conn_err(err: turso::Error) -> DbErr {
    DbErr::Conn(RuntimeErr::Internal(err.to_string()))
}

/// Execution result returned by Turso.
#[derive(Clone, Debug, Default)]
pub struct TursoExecResult {
    pub last_insert_id: u64,
    pub rows_affected: u64,
}

impl From<TursoExecResult> for ExecResult {
    fn from(res: TursoExecResult) -> Self {
        Self {
            result: ExecResultHolder::Turso(res),
        }
    }
}

/// Row returned by Turso, retaining original dynamic column names & `turso::Value`s so
/// `TryGetable` decodes accurately against the target Rust type `T`.
#[derive(Clone, Debug)]
pub struct TursoRow {
    columns: Arc<Vec<String>>,
    col_index: Arc<HashMap<String, usize>>,
    values: Vec<turso::Value>,
}

impl TursoRow {
    pub fn column_names(&self) -> Vec<String> {
        self.columns.as_ref().clone()
    }

    pub fn values(&self) -> &[turso::Value] {
        &self.values
    }

    pub fn columns(&self) -> &[String] {
        &self.columns
    }

    pub fn get_raw<I: ColIdx>(&self, idx: I) -> Result<&turso::Value, TryGetError> {
        let pos = if let Some(name) = idx.as_str() {
            *self
                .col_index
                .get(name)
                .ok_or_else(|| TryGetError::DbErr(query_err(format!("Column not found: {name}"))))?
        } else if let Some(&i) = idx.as_usize() {
            if i >= self.values.len() {
                return Err(TryGetError::DbErr(query_err(format!(
                    "Column index {i} out of bounds (len {})",
                    self.values.len()
                ))));
            }
            i
        } else {
            return Err(TryGetError::DbErr(query_err(format!(
                "Invalid column index {idx:?}"
            ))));
        };

        Ok(&self.values[pos])
    }

    pub fn try_get<T: TursoFromValue, I: ColIdx>(&self, idx: I) -> Result<T, TryGetError> {
        let raw = self.get_raw(idx)?;
        if matches!(raw, turso::Value::Null) {
            return Err(TryGetError::Null(format!("{idx:?}")));
        }
        T::from_turso_value(raw).map_err(|msg| TryGetError::DbErr(type_err(msg)))
    }

    #[cfg(feature = "postgres-array")]
    pub fn try_get_json_array<T: serde::de::DeserializeOwned, I: ColIdx>(
        &self,
        idx: I,
    ) -> Result<Vec<T>, TryGetError> {
        let raw = self.get_raw(idx)?;
        match raw {
            turso::Value::Null => Err(TryGetError::Null(format!("{idx:?}"))),
            turso::Value::Text(s) => {
                let trimmed = s.trim();
                // Compatibility with PostgreSQL array column defaults such as `DEFAULT '{}'`.
                if trimmed.is_empty() || trimmed == "{}" {
                    return Ok(Vec::new());
                }
                if let Ok(vec) = serde_json::from_str::<Vec<T>>(trimmed) {
                    return Ok(vec);
                }
                // Fallback for simple PostgreSQL array literals like `{a,b}` or `{"a","b"}`.
                if let Some(inner) = trimmed.strip_prefix('{').and_then(|v| v.strip_suffix('}')) {
                    let elements: Vec<serde_json::Value> = inner
                        .split(',')
                        .map(|part| {
                            let item = part.trim();
                            if item.starts_with('"') && item.ends_with('"') {
                                serde_json::from_str::<serde_json::Value>(item)
                                    .unwrap_or_else(|_| serde_json::Value::String(item.to_string()))
                            } else if let Ok(n) = item.parse::<i64>() {
                                serde_json::Value::Number(n.into())
                            } else if item == "true" {
                                serde_json::Value::Bool(true)
                            } else if item == "false" {
                                serde_json::Value::Bool(false)
                            } else {
                                serde_json::Value::String(item.to_string())
                            }
                        })
                        .collect();
                    if let Ok(vec) = serde_json::from_value::<Vec<T>>(serde_json::Value::Array(elements)) {
                        return Ok(vec);
                    }
                }
                serde_json::from_str::<Vec<T>>(trimmed).map_err(|e| {
                    TryGetError::DbErr(type_err(format!("Cannot decode JSON array from '{s}': {e}")))
                })
            }
            other => Err(TryGetError::DbErr(type_err(format!(
                "Cannot decode JSON array from {other:?}"
            )))),
        }
    }
}

impl From<TursoRow> for QueryResult {
    fn from(row: TursoRow) -> Self {
        QueryResult {
            row: QueryResultRow::Turso(row),
        }
    }
}

/// Target-type-aware decoder from `turso::Value`.
pub trait TursoFromValue: Sized {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String>;
}

impl TursoFromValue for bool {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Integer(i) => Ok(*i != 0),
            turso::Value::Text(s) => match s.to_ascii_lowercase().as_str() {
                "1" | "true" | "t" => Ok(true),
                "0" | "false" | "f" => Ok(false),
                _ => Err(format!("Cannot decode bool from text '{s}'")),
            },
            other => Err(format!("Cannot decode bool from {other:?}")),
        }
    }
}

macro_rules! impl_turso_int {
    ($($t:ty),* $(,)?) => {
        $(
            impl TursoFromValue for $t {
                fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
                    match val {
                        turso::Value::Integer(i) => <$t>::try_from(*i)
                            .map_err(|e| format!("Integer {i} out of range for {}: {e}", stringify!($t))),
                        turso::Value::Real(f) => {
                            if !f.is_finite()
                                || f.fract() != 0.0
                                || *f < (i64::MIN as f64)
                                || *f >= 9_223_372_036_854_775_808.0
                            {
                                return Err(format!(
                                    "Real {f} cannot be losslessly decoded as {}",
                                    stringify!($t)
                                ));
                            }
                            <$t>::try_from(*f as i64).map_err(|e| {
                                format!("Real {f} out of range for {}: {e}", stringify!($t))
                            })
                        }
                        other => Err(format!("Cannot decode {} from {other:?}", stringify!($t))),
                    }
                }
            }
        )*
    };
}

impl_turso_int!(i8, i16, i32, i64, u8, u16, u32, u64);

impl TursoFromValue for f32 {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Real(f) => Ok(*f as f32),
            turso::Value::Integer(i) => Ok(*i as f32),
            other => Err(format!("Cannot decode f32 from {other:?}")),
        }
    }
}

impl TursoFromValue for f64 {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Real(f) => Ok(*f),
            turso::Value::Integer(i) => Ok(*i as f64),
            other => Err(format!("Cannot decode f64 from {other:?}")),
        }
    }
}

impl TursoFromValue for String {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Text(s) => Ok(s.clone()),
            turso::Value::Integer(i) => Ok(i.to_string()),
            turso::Value::Real(f) => Ok(f.to_string()),
            turso::Value::Blob(b) => {
                String::from_utf8(b.clone()).map_err(|e| format!("Invalid UTF-8 blob: {e}"))
            }
            other => Err(format!("Cannot decode String from {other:?}")),
        }
    }
}

impl TursoFromValue for Vec<u8> {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Blob(b) => Ok(b.clone()),
            turso::Value::Text(s) => Ok(s.as_bytes().to_vec()),
            other => Err(format!("Cannot decode Vec<u8> from {other:?}")),
        }
    }
}

#[cfg(feature = "with-json")]
impl TursoFromValue for serde_json::Value {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Text(s) => serde_json::from_str(s)
                .map_err(|e| format!("Cannot parse JSON from text '{s}': {e}")),
            turso::Value::Blob(b) => serde_json::from_slice(b)
                .map_err(|e| format!("Cannot parse JSON from blob: {e}")),
            other => Err(format!("Cannot decode JSON from {other:?}")),
        }
    }
}

#[cfg(feature = "with-chrono")]
fn parse_chrono_utc(s: &str) -> Result<chrono::DateTime<chrono::Utc>, String> {
    if let Ok(dt) = chrono::DateTime::parse_from_rfc3339(s) {
        return Ok(dt.with_timezone(&chrono::Utc));
    }
    for fmt in [
        "%Y-%m-%d %H:%M:%S%.f%:z",
        "%Y-%m-%d %H:%M:%S%.f%#z",
        "%Y-%m-%dT%H:%M:%S%.f%:z",
        "%Y-%m-%d %H:%M:%S%.f UTC",
        "%Y-%m-%d %H:%M:%S%.f",
        "%Y-%m-%dT%H:%M:%S%.f",
        "%Y-%m-%d %H:%M:%S",
    ] {
        if let Ok(dt) = chrono::DateTime::parse_from_str(s, fmt) {
            return Ok(dt.with_timezone(&chrono::Utc));
        }
        if let Ok(ndt) = chrono::NaiveDateTime::parse_from_str(s, fmt) {
            return Ok(chrono::DateTime::<chrono::Utc>::from_naive_utc_and_offset(
                ndt,
                chrono::Utc,
            ));
        }
    }
    Err(format!("Cannot parse DateTime<Utc> from '{s}'"))
}

#[cfg(feature = "with-chrono")]
impl TursoFromValue for chrono::DateTime<chrono::Utc> {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Text(s) => parse_chrono_utc(s),
            turso::Value::Integer(ts) => chrono::DateTime::<chrono::Utc>::from_timestamp(*ts, 0)
                .ok_or_else(|| format!("Invalid unix timestamp {ts}")),
            other => Err(format!("Cannot decode DateTime<Utc> from {other:?}")),
        }
    }
}

#[cfg(feature = "with-chrono")]
impl TursoFromValue for chrono::DateTime<chrono::FixedOffset> {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Text(s) => {
                if let Ok(dt) = chrono::DateTime::parse_from_rfc3339(s) {
                    return Ok(dt);
                }
                let utc = parse_chrono_utc(s)?;
                Ok(utc.fixed_offset())
            }
            turso::Value::Integer(ts) => chrono::DateTime::<chrono::Utc>::from_timestamp(*ts, 0)
                .map(|dt| dt.fixed_offset())
                .ok_or_else(|| format!("Invalid unix timestamp {ts}")),
            other => Err(format!(
                "Cannot decode DateTime<FixedOffset> from {other:?}"
            )),
        }
    }
}

#[cfg(feature = "with-chrono")]
impl TursoFromValue for chrono::DateTime<chrono::Local> {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        let utc = chrono::DateTime::<chrono::Utc>::from_turso_value(val)?;
        Ok(utc.with_timezone(&chrono::Local))
    }
}

#[cfg(feature = "with-chrono")]
impl TursoFromValue for chrono::NaiveDateTime {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Text(s) => {
                for fmt in [
                    "%Y-%m-%d %H:%M:%S%.f",
                    "%Y-%m-%dT%H:%M:%S%.f",
                    "%Y-%m-%d %H:%M:%S",
                    "%Y-%m-%dT%H:%M:%S",
                ] {
                    if let Ok(ndt) = chrono::NaiveDateTime::parse_from_str(s, fmt) {
                        return Ok(ndt);
                    }
                }
                parse_chrono_utc(s).map(|dt| dt.naive_utc())
            }
            other => Err(format!("Cannot decode NaiveDateTime from {other:?}")),
        }
    }
}

#[cfg(feature = "with-chrono")]
impl TursoFromValue for chrono::NaiveDate {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Text(s) => chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d")
                .map_err(|e| format!("Cannot parse NaiveDate from '{s}': {e}")),
            other => Err(format!("Cannot decode NaiveDate from {other:?}")),
        }
    }
}

#[cfg(feature = "with-chrono")]
impl TursoFromValue for chrono::NaiveTime {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Text(s) => chrono::NaiveTime::parse_from_str(s, "%H:%M:%S%.f")
                .or_else(|_| chrono::NaiveTime::parse_from_str(s, "%H:%M:%S"))
                .map_err(|e| format!("Cannot parse NaiveTime from '{s}': {e}")),
            other => Err(format!("Cannot decode NaiveTime from {other:?}")),
        }
    }
}

#[cfg(feature = "with-uuid")]
impl TursoFromValue for uuid::Uuid {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Text(s) => {
                uuid::Uuid::parse_str(s).map_err(|e| format!("Invalid UUID '{s}': {e}"))
            }
            turso::Value::Blob(b) => {
                uuid::Uuid::from_slice(b).map_err(|e| format!("Invalid UUID blob: {e}"))
            }
            other => Err(format!("Cannot decode Uuid from {other:?}")),
        }
    }
}

#[cfg(feature = "with-rust_decimal")]
impl TursoFromValue for rust_decimal::Decimal {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        use std::str::FromStr;
        match val {
            turso::Value::Text(s) => {
                rust_decimal::Decimal::from_str(s).map_err(|e| format!("Invalid Decimal '{s}': {e}"))
            }
            turso::Value::Integer(i) => Ok(rust_decimal::Decimal::from(*i)),
            turso::Value::Real(f) => rust_decimal::Decimal::try_from(*f)
                .map_err(|e| format!("Invalid Decimal from f64 {f}: {e}")),
            other => Err(format!("Cannot decode Decimal from {other:?}")),
        }
    }
}

#[cfg(feature = "with-bigdecimal")]
impl TursoFromValue for bigdecimal::BigDecimal {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        use std::str::FromStr;
        match val {
            turso::Value::Text(s) => bigdecimal::BigDecimal::from_str(s)
                .map_err(|e| format!("Invalid BigDecimal '{s}': {e}")),
            turso::Value::Integer(i) => Ok(bigdecimal::BigDecimal::from(*i)),
            turso::Value::Real(f) => bigdecimal::BigDecimal::try_from(*f)
                .map_err(|e| format!("Invalid BigDecimal from f64 {f}: {e}")),
            other => Err(format!("Cannot decode BigDecimal from {other:?}")),
        }
    }
}

#[cfg(feature = "with-time")]
impl TursoFromValue for time::OffsetDateTime {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Text(s) => {
                time::OffsetDateTime::parse(s, &time::format_description::well_known::Rfc3339)
                    .map_err(|e| format!("Cannot parse OffsetDateTime from '{s}': {e}"))
            }
            turso::Value::Integer(ts) => time::OffsetDateTime::from_unix_timestamp(*ts)
                .map_err(|e| format!("Invalid unix timestamp {ts}: {e}")),
            other => Err(format!("Cannot decode OffsetDateTime from {other:?}")),
        }
    }
}

#[cfg(feature = "with-time")]
impl TursoFromValue for time::PrimitiveDateTime {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        if let turso::Value::Text(s) = val {
            for pattern in [
                "[year]-[month]-[day] [hour]:[minute]:[second].[subsecond]",
                "[year]-[month]-[day] [hour]:[minute]:[second]",
                "[year]-[month]-[day]T[hour]:[minute]:[second].[subsecond]",
                "[year]-[month]-[day]T[hour]:[minute]:[second]",
            ] {
                if let Ok(fmt) = time::format_description::parse_borrowed::<2>(pattern) {
                    if let Ok(dt) = time::PrimitiveDateTime::parse(s, &fmt) {
                        return Ok(dt);
                    }
                }
            }
        }
        let odt = time::OffsetDateTime::from_turso_value(val)?;
        Ok(time::PrimitiveDateTime::new(odt.date(), odt.time()))
    }
}

#[cfg(feature = "with-time")]
impl TursoFromValue for time::Date {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Text(s) => {
                let fmt = time::format_description::parse_borrowed::<2>("[year]-[month]-[day]")
                    .map_err(|e| e.to_string())?;
                time::Date::parse(s, &fmt).map_err(|e| format!("Cannot parse Date '{s}': {e}"))
            }
            other => Err(format!("Cannot decode time::Date from {other:?}")),
        }
    }
}

#[cfg(feature = "with-time")]
impl TursoFromValue for time::Time {
    fn from_turso_value(val: &turso::Value) -> Result<Self, String> {
        match val {
            turso::Value::Text(s) => {
                for pattern in [
                    "[hour]:[minute]:[second].[subsecond]",
                    "[hour]:[minute]:[second]",
                ] {
                    if let Ok(fmt) = time::format_description::parse_borrowed::<2>(pattern) {
                        if let Ok(t) = time::Time::parse(s, &fmt) {
                            return Ok(t);
                        }
                    }
                }
                Err(format!("Cannot parse Time '{s}'"))
            }
            other => Err(format!("Cannot decode time::Time from {other:?}")),
        }
    }
}

/// Convert a `sea_query::Value` into a native `turso::Value` for SQL parameter binding.
pub(crate) fn sea_value_to_turso(val: &SeaValue) -> turso::Value {
    match val {
        SeaValue::Bool(opt) => opt.map(|b| turso::Value::Integer(if b { 1 } else { 0 })).unwrap_or(turso::Value::Null),
        SeaValue::TinyInt(opt) => opt.map(|v| turso::Value::Integer(v as i64)).unwrap_or(turso::Value::Null),
        SeaValue::SmallInt(opt) => opt.map(|v| turso::Value::Integer(v as i64)).unwrap_or(turso::Value::Null),
        SeaValue::Int(opt) => opt.map(|v| turso::Value::Integer(v as i64)).unwrap_or(turso::Value::Null),
        SeaValue::BigInt(opt) => opt.map(turso::Value::Integer).unwrap_or(turso::Value::Null),
        SeaValue::TinyUnsigned(opt) => opt.map(|v| turso::Value::Integer(v as i64)).unwrap_or(turso::Value::Null),
        SeaValue::SmallUnsigned(opt) => opt.map(|v| turso::Value::Integer(v as i64)).unwrap_or(turso::Value::Null),
        SeaValue::Unsigned(opt) => opt.map(|v| turso::Value::Integer(v as i64)).unwrap_or(turso::Value::Null),
        SeaValue::BigUnsigned(opt) => opt.map(|v| turso::Value::Integer(v as i64)).unwrap_or(turso::Value::Null),
        SeaValue::Float(opt) => opt.map(|v| turso::Value::Real(v as f64)).unwrap_or(turso::Value::Null),
        SeaValue::Double(opt) => opt.map(turso::Value::Real).unwrap_or(turso::Value::Null),
        SeaValue::String(opt) => opt.as_ref().map(|s| turso::Value::Text(s.clone())).unwrap_or(turso::Value::Null),
        SeaValue::Char(opt) => opt.map(|c| turso::Value::Text(c.to_string())).unwrap_or(turso::Value::Null),
        SeaValue::Bytes(opt) => opt.as_ref().map(|b| turso::Value::Blob(b.clone())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-json")]
        SeaValue::Json(opt) => opt.as_ref().map(|j| turso::Value::Text(j.to_string())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-chrono")]
        SeaValue::ChronoDate(opt) => opt.as_ref().map(|d| turso::Value::Text(d.format("%Y-%m-%d").to_string())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-chrono")]
        SeaValue::ChronoTime(opt) => opt.as_ref().map(|t| turso::Value::Text(t.format("%H:%M:%S%.f").to_string())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-chrono")]
        SeaValue::ChronoDateTime(opt) => opt.as_ref().map(|dt| turso::Value::Text(dt.format("%Y-%m-%d %H:%M:%S%.f").to_string())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-chrono")]
        SeaValue::ChronoDateTimeUtc(opt) => opt.as_ref().map(|dt| turso::Value::Text(dt.to_rfc3339())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-chrono")]
        SeaValue::ChronoDateTimeLocal(opt) => opt.as_ref().map(|dt| turso::Value::Text(dt.to_rfc3339())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-chrono")]
        SeaValue::ChronoDateTimeWithTimeZone(opt) => opt.as_ref().map(|dt| turso::Value::Text(dt.to_rfc3339())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-time")]
        SeaValue::TimeDate(opt) => opt.as_ref().map(|d| turso::Value::Text(d.to_string())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-time")]
        SeaValue::TimeTime(opt) => opt.as_ref().map(|t| turso::Value::Text(t.to_string())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-time")]
        SeaValue::TimeDateTime(opt) => opt.as_ref().map(|dt| turso::Value::Text(dt.to_string())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-time")]
        SeaValue::TimeDateTimeWithTimeZone(opt) => opt
            .as_ref()
            .map(|dt| {
                turso::Value::Text(
                    dt.format(&time::format_description::well_known::Rfc3339)
                        .unwrap_or_else(|_| dt.to_string()),
                )
            })
            .unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-uuid")]
        SeaValue::Uuid(opt) => opt.as_ref().map(|u| turso::Value::Text(u.to_string())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-rust_decimal")]
        SeaValue::Decimal(opt) => opt.as_ref().map(|d| turso::Value::Text(d.to_string())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-bigdecimal")]
        SeaValue::BigDecimal(opt) => opt.as_ref().map(|d| turso::Value::Text(d.to_string())).unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-ipnetwork")]
        SeaValue::IpNetwork(opt) => opt
            .as_ref()
            .map(|ip| turso::Value::Text(ip.to_string()))
            .unwrap_or(turso::Value::Null),
        #[cfg(feature = "with-mac_address")]
        SeaValue::MacAddress(opt) => opt
            .as_ref()
            .map(|mac| turso::Value::Text(mac.to_string()))
            .unwrap_or(turso::Value::Null),
        #[cfg(feature = "postgres-array")]
        SeaValue::Array(_, opt) => opt
            .as_ref()
            .map(|items| {
                let json_items: Vec<serde_json::Value> =
                    items.iter().map(sea_value_to_json).collect();
                turso::Value::Text(
                    serde_json::to_string(&json_items).unwrap_or_else(|_| "[]".to_string()),
                )
            })
            .unwrap_or(turso::Value::Null),
        #[allow(unreachable_patterns)]
        _ => turso::Value::Null,
    }
}

#[cfg(feature = "postgres-array")]
fn sea_value_to_json(val: &SeaValue) -> serde_json::Value {
    match val {
        SeaValue::Bool(opt) => opt.map(serde_json::Value::Bool).unwrap_or(serde_json::Value::Null),
        #[cfg(feature = "with-json")]
        SeaValue::Json(opt) => opt
            .as_ref()
            .map(|j| (**j).clone())
            .unwrap_or(serde_json::Value::Null),
        other => match sea_value_to_turso(other) {
            turso::Value::Null => serde_json::Value::Null,
            turso::Value::Integer(i) => serde_json::Value::from(i),
            turso::Value::Real(f) => serde_json::Value::from(f),
            turso::Value::Text(s) => serde_json::Value::String(s),
            turso::Value::Blob(b) => serde_json::Value::from(b),
        },
    }
}

fn extract_params(stmt: &Statement) -> Vec<turso::Value> {
    match &stmt.values {
        Some(values) => values.0.iter().map(sea_value_to_turso).collect(),
        None => Vec::new(),
    }
}

/// Detect whether a SQL statement mutates state (including `INSERT/UPDATE/DELETE ... RETURNING`).
fn is_write_statement(sql: &str) -> bool {
    let trimmed = sql.trim_start();
    // Skip leading single-line SQL comments if any.
    let s = trimmed
        .lines()
        .find(|line| {
            let t = line.trim();
            !t.is_empty() && !t.starts_with("--")
        })
        .unwrap_or(trimmed)
        .trim_start();

    let first_word = s
        .split(|c: char| !c.is_ascii_alphanumeric() && c != '_')
        .next()
        .unwrap_or("")
        .to_ascii_uppercase();

    match first_word.as_str() {
        "SELECT" | "EXPLAIN" | "VALUES" => false,
        "PRAGMA" => s.contains('='),
        _ => true,
    }
}

/// Convert PostgreSQL-style numbered placeholders (`$1`, `$2`, ...) outside SQL string literals,
/// quoted identifiers, and line comments into SQLite/Turso indexed placeholders (`?1`, `?2`, ...).
/// Fast path returns `Cow::Borrowed` with zero allocation when no `$` appears in `sql`.
fn normalize_sql_placeholders<'a>(sql: &'a str) -> std::borrow::Cow<'a, str> {
    if !sql.contains('$') {
        return std::borrow::Cow::Borrowed(sql);
    }
    let bytes = sql.as_bytes();
    let mut out = String::with_capacity(sql.len());
    let mut last_flush = 0usize;
    let mut i = 0usize;
    let mut in_single = false;
    let mut in_double = false;
    let mut in_line_comment = false;

    while i < bytes.len() {
        let b = bytes[i];
        if in_line_comment {
            if b == b'\n' {
                in_line_comment = false;
            }
            i += 1;
            continue;
        }
        if in_single {
            if b == b'\'' {
                if i + 1 < bytes.len() && bytes[i + 1] == b'\'' {
                    i += 2;
                    continue;
                }
                in_single = false;
            }
            i += 1;
            continue;
        }
        if in_double {
            if b == b'"' {
                if i + 1 < bytes.len() && bytes[i + 1] == b'"' {
                    i += 2;
                    continue;
                }
                in_double = false;
            }
            i += 1;
            continue;
        }
        if b == b'-' && i + 1 < bytes.len() && bytes[i + 1] == b'-' {
            in_line_comment = true;
            i += 2;
            continue;
        }
        if b == b'\'' {
            in_single = true;
            i += 1;
            continue;
        }
        if b == b'"' {
            in_double = true;
            i += 1;
            continue;
        }
        if b == b'$' && i + 1 < bytes.len() && bytes[i + 1].is_ascii_digit() {
            let prev_is_ident =
                i > 0 && (bytes[i - 1].is_ascii_alphanumeric() || bytes[i - 1] == b'_');
            if !prev_is_ident {
                out.push_str(&sql[last_flush..i]);
                out.push('?');
                last_flush = i + 1;
            }
        }
        i += 1;
    }

    if last_flush == 0 {
        std::borrow::Cow::Borrowed(sql)
    } else {
        out.push_str(&sql[last_flush..]);
        std::borrow::Cow::Owned(out)
    }
}

async fn run_query_on_conn(
    conn: &turso::Connection,
    stmt: &Statement,
) -> Result<Vec<TursoRow>, DbErr> {
    let params = extract_params(stmt);
    let sql = normalize_sql_placeholders(stmt.sql.as_str());
    offload_turso(async {
        let mut rows = conn.query(sql.as_ref(), params).await.map_err(turso_query_err)?;
        let col_names = rows.column_names();
        let col_count = col_names.len();
        let mut col_index = HashMap::with_capacity(col_count);
        for (i, name) in col_names.iter().enumerate() {
            col_index.entry(name.clone()).or_insert(i);
        }
        let columns = Arc::new(col_names);
        let col_index = Arc::new(col_index);

        let mut out = Vec::new();
        while let Some(row) = rows.next().await.map_err(turso_query_err)? {
            let mut vals = Vec::with_capacity(col_count);
            for i in 0..col_count {
                vals.push(row.get_value(i).map_err(turso_query_err)?);
            }
            out.push(TursoRow {
                columns: Arc::clone(&columns),
                col_index: Arc::clone(&col_index),
                values: vals,
            });
        }
        Ok(out)
    })
    .await
}

async fn run_execute_on_conn(
    conn: &turso::Connection,
    stmt: &Statement,
) -> Result<TursoExecResult, DbErr> {
    let params = extract_params(stmt);
    let sql = normalize_sql_placeholders(stmt.sql.as_str());
    offload_turso(async {
        let rows_affected = conn.execute(sql.as_ref(), params).await.map_err(turso_exec_err)?;
        let last_insert_id = conn.last_insert_rowid().max(0) as u64;
        Ok(TursoExecResult {
            last_insert_id,
            rows_affected,
        })
    })
    .await
}

async fn run_execute_unprepared_on_conn(
    conn: &turso::Connection,
    sql: &str,
) -> Result<TursoExecResult, DbErr> {
    offload_turso(async {
        conn.execute_batch(sql).await.map_err(turso_exec_err)?;
        let last_insert_id = conn.last_insert_rowid().max(0) as u64;
        Ok(TursoExecResult {
            last_insert_id,
            rows_affected: 0,
        })
    })
    .await
}

fn wal_file_path(db_path: &Path) -> PathBuf {
    let mut os = db_path.as_os_str().to_os_string();
    os.push("-wal");
    PathBuf::from(os)
}

struct TursoPoolInner {
    db: Arc<turso::Database>,
    /// Application-level write / transaction serializer (prevents SQLITE_BUSY & busy_timeout CPU spin).
    write_lock: Arc<Mutex<()>>,
    /// Shared/exclusive WAL checkpoint gate (ePHPm pattern: reads/writes take read permit,
    /// `PRAGMA wal_checkpoint(TRUNCATE)` takes write permit so WAL never grows unbounded).
    wal_gate: Arc<RwLock<()>>,
    db_path: Option<PathBuf>,
    wal_threshold_bytes: u64,
    metric_callback: Option<crate::metric::Callback>,
}

impl std::fmt::Debug for TursoPoolInner {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("TursoPoolInner")
            .field("db_path", &self.db_path)
            .field("wal_threshold_bytes", &self.wal_threshold_bytes)
            .finish()
    }
}

/// SeaORM connection pool wrapper around an embedded Rust `turso::Database`.
#[derive(Clone, Debug)]
pub struct TursoPoolConnection {
    inner: Arc<TursoPoolInner>,
}

/// Exclusive per-transaction Turso connection holding write & WAL-gate permits for strict isolation.
pub struct TursoTxConnection {
    conn: turso::Connection,
    pool: TursoPoolConnection,
    depth: usize,
    pending_savepoint_rollbacks: usize,
    needs_rollback: bool,
    write_guard: Option<OwnedMutexGuard<()>>,
    wal_read_guard: Option<OwnedRwLockReadGuard<()>>,
}

impl std::fmt::Debug for TursoTxConnection {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("TursoTxConnection")
            .field("depth", &self.depth)
            .field("pending_savepoint_rollbacks", &self.pending_savepoint_rollbacks)
            .field("needs_rollback", &self.needs_rollback)
            .finish()
    }
}

impl Drop for TursoTxConnection {
    fn drop(&mut self) {
        if self.needs_rollback && self.depth > 0 {
            let conn = self.conn.clone();
            // Rollback synchronously on current thread / block_in_place before guards release.
            if let Ok(handle) = tokio::runtime::Handle::try_current() {
                if handle.runtime_flavor() == tokio::runtime::RuntimeFlavor::MultiThread {
                    let _ = tokio::task::block_in_place(|| {
                        handle.block_on(async {
                            let _ = conn.execute("ROLLBACK", ()).await;
                        })
                    });
                }
            }
        }
    }
}

impl TursoTxConnection {
    /// Roll back and release any nested savepoints whose `DatabaseTransaction` handles were dropped
    /// without an explicit `commit()` or `rollback()`, before continuing on an enclosing handle.
    async fn flush_pending_savepoints(&mut self) -> Result<(), DbErr> {
        while self.pending_savepoint_rollbacks > 0 && self.depth > 1 {
            let target_depth = self.depth - 1;
            let rollback_sql = format!("ROLLBACK TO SAVEPOINT sea_orm_sp_{target_depth}");
            offload_turso(async { self.conn.execute(&rollback_sql, ()).await })
                .await
                .map_err(turso_query_err)?;
            let release_sql = format!("RELEASE SAVEPOINT sea_orm_sp_{target_depth}");
            offload_turso(async { self.conn.execute(&release_sql, ()).await })
                .await
                .map_err(turso_query_err)?;
            self.depth = target_depth;
            self.pending_savepoint_rollbacks -= 1;
        }
        Ok(())
    }

    pub(crate) async fn begin_nested(&mut self) -> Result<(), DbErr> {
        self.flush_pending_savepoints().await?;
        let sp = format!("SAVEPOINT sea_orm_sp_{}", self.depth);
        offload_turso(async { self.conn.execute(&sp, ()).await })
            .await
            .map_err(turso_query_err)?;
        self.depth += 1;
        Ok(())
    }

    pub(crate) async fn commit(&mut self) -> Result<(), DbErr> {
        self.flush_pending_savepoints().await?;
        if self.depth == 0 {
            return Ok(());
        }
        if self.depth > 1 {
            let target_depth = self.depth - 1;
            let sql = format!("RELEASE SAVEPOINT sea_orm_sp_{target_depth}");
            offload_turso(async { self.conn.execute(&sql, ()).await })
                .await
                .map_err(turso_query_err)?;
            self.depth = target_depth;
            return Ok(());
        }
        offload_turso(async { self.conn.execute("COMMIT", ()).await })
            .await
            .map_err(turso_query_err)?;
        self.depth = 0;
        self.needs_rollback = false;
        // Release transaction locks BEFORE running maybe_auto_checkpoint (which acquires wal_gate.write()).
        let _ = self.write_guard.take();
        let _ = self.wal_read_guard.take();
        self.pool.maybe_auto_checkpoint().await;
        Ok(())
    }

    pub(crate) async fn rollback(&mut self) -> Result<(), DbErr> {
        self.flush_pending_savepoints().await?;
        if self.depth == 0 {
            return Ok(());
        }
        if self.depth > 1 {
            let target_depth = self.depth - 1;
            let sql = format!("ROLLBACK TO SAVEPOINT sea_orm_sp_{target_depth}");
            offload_turso(async { self.conn.execute(&sql, ()).await })
                .await
                .map_err(turso_query_err)?;
            let release = format!("RELEASE SAVEPOINT sea_orm_sp_{target_depth}");
            offload_turso(async { self.conn.execute(&release, ()).await })
                .await
                .map_err(turso_query_err)?;
            self.depth = target_depth;
            return Ok(());
        }
        offload_turso(async { self.conn.execute("ROLLBACK", ()).await })
            .await
            .map_err(turso_query_err)?;
        self.depth = 0;
        self.needs_rollback = false;
        let _ = self.write_guard.take();
        let _ = self.wal_read_guard.take();
        Ok(())
    }

    pub(crate) fn start_rollback(&mut self) {
        if self.depth > self.pending_savepoint_rollbacks + 1 {
            // An inner nested transaction handle was dropped without commit/rollback.
            self.pending_savepoint_rollbacks += 1;
        } else if self.depth > 0 {
            self.needs_rollback = true;
        }
    }

    pub(crate) async fn execute(&mut self, stmt: Statement) -> Result<ExecResult, DbErr> {
        self.flush_pending_savepoints().await?;
        run_execute_on_conn(&self.conn, &stmt)
            .await
            .map(Into::into)
    }

    pub(crate) async fn execute_unprepared(&mut self, sql: &str) -> Result<ExecResult, DbErr> {
        self.flush_pending_savepoints().await?;
        run_execute_unprepared_on_conn(&self.conn, sql)
            .await
            .map(Into::into)
    }

    pub(crate) async fn query_one(&mut self, stmt: Statement) -> Result<Option<QueryResult>, DbErr> {
        self.flush_pending_savepoints().await?;
        let rows = run_query_on_conn(&self.conn, &stmt).await?;
        Ok(rows.into_iter().next().map(Into::into))
    }

    pub(crate) async fn query_all(&mut self, stmt: Statement) -> Result<Vec<QueryResult>, DbErr> {
        self.flush_pending_savepoints().await?;
        let rows = run_query_on_conn(&self.conn, &stmt).await?;
        Ok(rows.into_iter().map(Into::into).collect())
    }

    pub(crate) fn fetch(
        &mut self,
        stmt: &Statement,
    ) -> Pin<Box<dyn Stream<Item = Result<QueryResult, DbErr>> + Send + '_>> {
        let stmt = stmt.clone();
        let conn = self.conn.clone();
        Box::pin(async_stream::try_stream! {
            let rows = run_query_on_conn(&conn, &stmt).await?;
            for row in rows {
                yield row.into();
            }
        })
    }
}

/// Connector for embedded Rust Turso Database (`turso://...`, `sqlite://...`, or file path).
#[derive(Debug)]
pub struct TursoConnector;

impl TursoConnector {
    pub fn accepts(url: &str) -> bool {
        url.starts_with("turso://")
            || url.starts_with("turso:")
            || url.starts_with("sqlite://")
            || url.starts_with("sqlite:")
            || url == ":memory:"
    }

    fn normalize_path(url: &str) -> (String, Option<PathBuf>) {
        let raw = url
            .strip_prefix("turso://")
            .or_else(|| url.strip_prefix("turso:"))
            .or_else(|| url.strip_prefix("sqlite://"))
            .or_else(|| url.strip_prefix("sqlite:"))
            .unwrap_or(url);

        // Strip optional query string (e.g. ?mode=rwc)
        let path_part = raw.split('?').next().unwrap_or(raw);
        if path_part.is_empty() || path_part == ":memory:" {
            (":memory:".to_string(), None)
        } else {
            (path_part.to_string(), Some(PathBuf::from(path_part)))
        }
    }

    /// Connect to a local embedded Turso database with production defaults (WAL, foreign_keys=ON,
    /// busy_timeout=0, 32 MiB WAL checkpoint threshold).
    pub async fn connect_path(path: impl AsRef<str>) -> Result<DatabaseConnection, DbErr> {
        Self::connect_with_wal_threshold(path, DEFAULT_WAL_CHECKPOINT_THRESHOLD_BYTES).await
    }

    /// Connect with a custom WAL auto-checkpoint threshold (useful for tests & tight VPS budgets).
    pub async fn connect_with_wal_threshold(
        url_or_path: impl AsRef<str>,
        wal_threshold_bytes: u64,
    ) -> Result<DatabaseConnection, DbErr> {
        let (path_str, db_path) = Self::normalize_path(url_or_path.as_ref());

        if let Some(ref p) = db_path {
            if let Some(parent) = p.parent() {
                if !parent.as_os_str().is_empty() {
                    std::fs::create_dir_all(parent).map_err(|e| {
                        conn_err(format!(
                            "Failed to create parent directory {}: {e}",
                            parent.display()
                        ))
                    })?;
                }
            }
        }

        let db = offload_turso(async {
            turso::Builder::new_local(&path_str)
                .build()
                .await
                .map_err(turso_conn_err)
        })
        .await?;

        // Single-threaded initialization pragma sequence before concurrent traffic starts
        // (avoids Turso page-1 concurrent initialization assert, enforces WAL & busy_timeout=0).
        let init_conn = db.connect().map_err(turso_conn_err)?;
        offload_turso(async {
            let _ = init_conn.busy_timeout(std::time::Duration::ZERO);
            if db_path.is_some() {
                let mut rows = init_conn
                    .query("PRAGMA journal_mode = WAL", ())
                    .await
                    .map_err(turso_conn_err)?;
                while rows.next().await.map_err(turso_conn_err)?.is_some() {}
            }
            init_conn
                .execute("PRAGMA foreign_keys = ON", ())
                .await
                .map_err(turso_conn_err)?;
            Ok::<_, DbErr>(())
        })
        .await?;

        let pool = TursoPoolConnection {
            inner: Arc::new(TursoPoolInner {
                db: Arc::new(db),
                write_lock: Arc::new(Mutex::new(())),
                wal_gate: Arc::new(RwLock::new(())),
                db_path,
                wal_threshold_bytes,
                metric_callback: None,
            }),
        };

        Ok(DatabaseConnectionType::TursoPoolConnection(pool).into())
    }

    pub async fn connect(opt: crate::ConnectOptions) -> Result<DatabaseConnection, DbErr> {
        Self::connect_path(&opt.url).await
    }
}

impl TursoPoolConnection {
    /// Expose the underlying native `Arc<turso::Database>` for direct Vector / CDC / custom queries.
    pub fn raw_database(&self) -> Arc<turso::Database> {
        Arc::clone(&self.inner.db)
    }

    /// Current `-wal` file size in bytes (0 if in-memory or missing).
    pub fn wal_size_bytes(&self) -> u64 {
        let Some(ref p) = self.inner.db_path else {
            return 0;
        };
        std::fs::metadata(wal_file_path(p))
            .map(|m| m.len())
            .unwrap_or(0)
    }

    async fn open_conn(&self) -> Result<turso::Connection, DbErr> {
        let conn = self.inner.db.connect().map_err(turso_conn_err)?;
        offload_turso(async {
            let _ = conn.busy_timeout(std::time::Duration::ZERO);
            conn.execute("PRAGMA foreign_keys = ON", ())
                .await
                .map_err(turso_conn_err)?;
            Ok::<_, DbErr>(())
        })
        .await?;
        Ok(conn)
    }

    async fn maybe_auto_checkpoint(&self) {
        let Some(ref p) = self.inner.db_path else {
            return;
        };
        let wal_len = std::fs::metadata(wal_file_path(p))
            .map(|m| m.len())
            .unwrap_or(0);
        if wal_len >= self.inner.wal_threshold_bytes {
            let _ = self.checkpoint_truncate().await;
        }
    }

    /// Exclusively drain all active reads/writes via `wal_gate` and truncate `-wal` to 0 bytes
    /// (ePHPm `wal_gate` + `db_shutdown` pattern).
    pub async fn checkpoint_truncate(&self) -> Result<(i64, i64, i64), DbErr> {
        if self.inner.db_path.is_none() {
            return Ok((0, 0, 0));
        }
        let _wal_write = self.inner.wal_gate.write().await;
        let _write_guard = self.inner.write_lock.lock().await;
        let conn = self.open_conn().await?;

        offload_turso(async {
            let mut rows = conn
                .query("PRAGMA wal_checkpoint(TRUNCATE)", ())
                .await
                .map_err(turso_query_err)?;
            if let Some(row) = rows.next().await.map_err(turso_query_err)? {
                let busy = match row.get_value(0).unwrap_or(turso::Value::Integer(0)) {
                    turso::Value::Integer(v) => v,
                    _ => 0,
                };
                let log = match row.get_value(1).unwrap_or(turso::Value::Integer(0)) {
                    turso::Value::Integer(v) => v,
                    _ => 0,
                };
                let ckpt = match row.get_value(2).unwrap_or(turso::Value::Integer(0)) {
                    turso::Value::Integer(v) => v,
                    _ => 0,
                };
                return Ok((busy, log, ckpt));
            }
            Ok((0, 0, 0))
        })
        .await
    }

    #[instrument(level = "trace")]
    pub async fn execute(&self, stmt: Statement) -> Result<ExecResult, DbErr> {
        let res = {
            let _wal_read = self.inner.wal_gate.read().await;
            let _write_guard = self.inner.write_lock.lock().await;
            let conn = self.open_conn().await?;
            run_execute_on_conn(&conn, &stmt).await?
        };
        self.maybe_auto_checkpoint().await;
        Ok(res.into())
    }

    #[instrument(level = "trace")]
    pub async fn execute_unprepared(&self, sql: &str) -> Result<ExecResult, DbErr> {
        let res = {
            let _wal_read = self.inner.wal_gate.read().await;
            let _write_guard = self.inner.write_lock.lock().await;
            let conn = self.open_conn().await?;
            run_execute_unprepared_on_conn(&conn, sql).await?
        };
        self.maybe_auto_checkpoint().await;
        Ok(res.into())
    }

    #[instrument(level = "trace")]
    pub async fn query_one(&self, stmt: Statement) -> Result<Option<QueryResult>, DbErr> {
        let is_write = is_write_statement(&stmt.sql);
        let rows = {
            let _wal_read = self.inner.wal_gate.read().await;
            let _write_guard = if is_write {
                Some(self.inner.write_lock.lock().await)
            } else {
                None
            };
            let conn = self.open_conn().await?;
            run_query_on_conn(&conn, &stmt).await?
        };
        if is_write {
            self.maybe_auto_checkpoint().await;
        }
        Ok(rows.into_iter().next().map(Into::into))
    }

    #[instrument(level = "trace")]
    pub async fn query_all(&self, stmt: Statement) -> Result<Vec<QueryResult>, DbErr> {
        let is_write = is_write_statement(&stmt.sql);
        let rows = {
            let _wal_read = self.inner.wal_gate.read().await;
            let _write_guard = if is_write {
                Some(self.inner.write_lock.lock().await)
            } else {
                None
            };
            let conn = self.open_conn().await?;
            run_query_on_conn(&conn, &stmt).await?
        };
        if is_write {
            self.maybe_auto_checkpoint().await;
        }
        Ok(rows.into_iter().map(Into::into).collect())
    }

    pub async fn stream(&self, stmt: Statement) -> Result<crate::QueryStream, DbErr> {
        Ok(crate::QueryStream::build(
            stmt,
            InnerConnection::TursoPool(self.clone()),
            self.inner.metric_callback.clone(),
        ))
    }

    pub(crate) fn fetch(
        &self,
        stmt: &Statement,
    ) -> Pin<Box<dyn Stream<Item = Result<QueryResult, DbErr>> + Send + '_>> {
        let stmt = stmt.clone();
        Box::pin(async_stream::try_stream! {
            let rows = self.query_all(stmt).await?;
            for row in rows {
                yield row;
            }
        })
    }

    #[instrument(level = "trace")]
    pub async fn begin(
        &self,
        _isolation_level: Option<IsolationLevel>,
        _access_mode: Option<AccessMode>,
    ) -> Result<DatabaseTransaction, DbErr> {
        let wal_read_guard = Arc::clone(&self.inner.wal_gate).read_owned().await;
        let write_guard = Arc::clone(&self.inner.write_lock).lock_owned().await;
        let conn = self.open_conn().await?;
        offload_turso(async { conn.execute("BEGIN IMMEDIATE", ()).await })
            .await
            .map_err(turso_query_err)?;

        let tx_conn = TursoTxConnection {
            conn,
            pool: self.clone(),
            depth: 1,
            pending_savepoint_rollbacks: 0,
            needs_rollback: true,
            write_guard: Some(write_guard),
            wal_read_guard: Some(wal_read_guard),
        };

        DatabaseTransaction::new_turso(tx_conn, self.inner.metric_callback.clone())
    }

    #[instrument(level = "trace", skip(callback))]
    pub async fn transaction<F, T, E>(
        &self,
        callback: F,
        isolation_level: Option<IsolationLevel>,
        access_mode: Option<AccessMode>,
    ) -> Result<T, TransactionError<E>>
    where
        F: for<'b> FnOnce(
                &'b DatabaseTransaction,
            ) -> Pin<Box<dyn Future<Output = Result<T, E>> + Send + 'b>>
            + Send,
        T: Send,
        E: std::fmt::Display + std::fmt::Debug + Send,
    {
        let tx = self
            .begin(isolation_level, access_mode)
            .await
            .map_err(TransactionError::Connection)?;
        let res = tx.run(callback).await;
        if res.is_ok() {
            self.maybe_auto_checkpoint().await;
        }
        res
    }

    pub fn set_metric_callback<F>(&mut self, callback: F)
    where
        F: Fn(&crate::metric::Info<'_>) + Send + Sync + 'static,
    {
        if let Some(inner) = Arc::get_mut(&mut self.inner) {
            inner.metric_callback = Some(Arc::new(callback));
        }
    }

    pub async fn ping(&self) -> Result<(), DbErr> {
        let _ = self
            .query_one(Statement::from_string(DbBackend::Sqlite, "SELECT 1"))
            .await?;
        Ok(())
    }

    /// Graceful shutdown: flush and truncate `-wal` to zero bytes (ePHPm `db_shutdown` pattern).
    pub async fn close_by_ref(&self) -> Result<(), DbErr> {
        for _ in 0..10 {
            let (busy, _, _) = self.checkpoint_truncate().await?;
            if busy == 0 && self.wal_size_bytes() == 0 {
                return Ok(());
            }
            tokio::time::sleep(std::time::Duration::from_millis(20)).await;
        }
        Ok(())
    }
}
