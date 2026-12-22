// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Flavor parameterization and RDB header/compatibility validation for
//! RESP-compatible engines (Redis and Valkey).

use std::fmt;

use webcasa_providers_core::externalsvc::naming::{redis_container_name, valkey_container_name};
use webcasa_providers_core::externalsvc::ServiceType;

/// Repository of the default managed Valkey image.
pub const DEFAULT_VALKEY_REPOSITORY: &str = "valkey/valkey";
/// Floating tag of [`DEFAULT_VALKEY_REPOSITORY`] for new Valkey services.
pub const DEFAULT_VALKEY_TAG: &str = "8.1";
/// Default Docker image for Valkey services when none is specified.
pub const DEFAULT_VALKEY_IMAGE: &str = "valkey/valkey:8.1";

/// RESP engine flavor shared across Redis and Valkey providers, helpers, and
/// restore scripts.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum RespEngineFlavor {
    #[default]
    Redis,
    Valkey,
}

impl RespEngineFlavor {
    /// Map a [`ServiceType`] to its RESP flavor, if applicable.
    pub const fn from_service_type(service_type: ServiceType) -> Option<Self> {
        match service_type {
            ServiceType::Redis | ServiceType::Kv => Some(Self::Redis),
            ServiceType::Valkey => Some(Self::Valkey),
            _ => None,
        }
    }

    /// Map a lowercase or mixed-case engine string to its RESP flavor.
    pub fn from_engine_str(engine: &str) -> Option<Self> {
        if engine.eq_ignore_ascii_case("redis") || engine.eq_ignore_ascii_case("kv") {
            Some(Self::Redis)
        } else if engine.eq_ignore_ascii_case("valkey") {
            Some(Self::Valkey)
        } else {
            None
        }
    }

    pub const fn service_type(self) -> ServiceType {
        match self {
            Self::Redis => ServiceType::Redis,
            Self::Valkey => ServiceType::Valkey,
        }
    }

    pub const fn engine_name(self) -> &'static str {
        match self {
            Self::Redis => "redis",
            Self::Valkey => "valkey",
        }
    }

    pub const fn display_name(self) -> &'static str {
        match self {
            Self::Redis => "Redis",
            Self::Valkey => "Valkey",
        }
    }

    pub const fn cli_binary(self) -> &'static str {
        match self {
            Self::Redis => "redis-cli",
            Self::Valkey => "valkey-cli",
        }
    }

    pub const fn server_binary(self) -> &'static str {
        match self {
            Self::Redis => "redis-server",
            Self::Valkey => "valkey-server",
        }
    }

    pub const fn password_env_var(self) -> &'static str {
        match self {
            Self::Redis => "REDIS_PASSWORD",
            Self::Valkey => "VALKEY_PASSWORD",
        }
    }

    pub const fn owner(self) -> &'static str {
        match self {
            Self::Redis => "redis:redis",
            Self::Valkey => "valkey:valkey",
        }
    }

    pub fn container_name(self, instance_name: &str) -> String {
        match self {
            Self::Redis => redis_container_name(instance_name),
            Self::Valkey => valkey_container_name(instance_name),
        }
    }

    /// Data volume name for `instance_name`. Preserves existing Valkey
    /// `valkey_{name}_data` volumes and Redis `redis_data_{name}` volumes.
    pub fn volume_name(self, instance_name: &str) -> String {
        match self {
            Self::Redis => format!("redis_data_{instance_name}"),
            Self::Valkey => format!("valkey_{instance_name}_data"),
        }
    }

    /// Authentication environment variables for CLI invocations.
    ///
    /// Valkey 9.0+ reads `VALKEYCLI_AUTH` first and falls back to
    /// `REDISCLI_AUTH`; setting both covers Valkey 7.2, 8.1, and 9.2 cleanly.
    pub fn auth_env(self, password: &str) -> Vec<String> {
        if password.is_empty() {
            return Vec::new();
        }
        match self {
            Self::Redis => vec![format!("REDISCLI_AUTH={password}")],
            Self::Valkey => vec![
                format!("VALKEYCLI_AUTH={password}"),
                format!("REDISCLI_AUTH={password}"),
            ],
        }
    }

    /// Shell healthcheck command for newly provisioned containers.
    pub const fn healthcheck_cmd(self) -> &'static str {
        match self {
            Self::Redis => "redis-cli ping",
            Self::Valkey => "valkey-cli -a \"$VALKEY_PASSWORD\" ping | grep -q PONG",
        }
    }

    /// Default Docker image reference for this flavor.
    pub const fn default_image(self) -> &'static str {
        match self {
            Self::Redis => super::DEFAULT_REDIS_IMAGE,
            Self::Valkey => DEFAULT_VALKEY_IMAGE,
        }
    }

    /// Default `(repository, tag)` pair for this flavor.
    pub const fn default_repository_and_tag(self) -> (&'static str, &'static str) {
        match self {
            Self::Redis => (super::DEFAULT_REDIS_REPOSITORY, super::DEFAULT_REDIS_TAG),
            Self::Valkey => (DEFAULT_VALKEY_REPOSITORY, DEFAULT_VALKEY_TAG),
        }
    }
}

/// RDB header magic prefix.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RdbMagic {
    Redis,
    Valkey,
}

impl RdbMagic {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Redis => "REDIS",
            Self::Valkey => "VALKEY",
        }
    }
}

/// Parsed RDB snapshot header (`REDISxxxx` 9 bytes or `VALKEYxxx` 9 bytes).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct RdbHeader {
    pub magic: RdbMagic,
    pub version: u32,
}

impl fmt::Display for RdbHeader {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self.magic {
            RdbMagic::Redis => write!(f, "REDIS{:04}", self.version),
            RdbMagic::Valkey => write!(f, "VALKEY{:03}", self.version),
        }
    }
}

/// Error returned by [`parse_rdb_header`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RdbHeaderError {
    TooShort {
        len: usize,
        min_len: usize,
    },
    InvalidMagic {
        prefix: String,
    },
    InvalidVersion {
        magic: &'static str,
        raw: String,
        expected_digits: usize,
    },
}

impl fmt::Display for RdbHeaderError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::TooShort { len, min_len } => write!(
                f,
                "RDB header is too short: got {len} bytes, expected at least {min_len}"
            ),
            Self::InvalidMagic { prefix } => write!(
                f,
                "Invalid RDB header magic '{prefix}': expected 'REDIS' or 'VALKEY'"
            ),
            Self::InvalidVersion {
                magic,
                raw,
                expected_digits,
            } => write!(
                f,
                "Invalid {magic} RDB version bytes '{raw}': expected {expected_digits} ASCII digits"
            ),
        }
    }
}

impl std::error::Error for RdbHeaderError {}

/// Parse the leading 9-byte RDB header from `bytes`:
/// - `REDISxxxx` (5-byte magic + 4 ASCII digits, e.g. `REDIS0011`)
/// - `VALKEYxxx` (6-byte magic + 3 ASCII digits, e.g. `VALKEY080`, `VALKEY081`)
///
/// Official Valkey 9.0–9.2 snapshots write 9 bytes (`VALKEY081\xfa...`); a
/// 10th ASCII digit (e.g. a bogus 4-digit `VALKEY0081`) is rejected rather
/// than silently truncated.
pub fn parse_rdb_header(bytes: &[u8]) -> Result<RdbHeader, RdbHeaderError> {
    if bytes.starts_with(b"VALKEY") {
        if bytes.len() < 9 {
            return Err(RdbHeaderError::TooShort {
                len: bytes.len(),
                min_len: 9,
            });
        }
        if bytes.get(9).is_some_and(u8::is_ascii_digit) {
            return Err(RdbHeaderError::InvalidVersion {
                magic: RdbMagic::Valkey.as_str(),
                raw: String::from_utf8_lossy(&bytes[6..10]).into_owned(),
                expected_digits: 3,
            });
        }
        let version = parse_ascii_digits(RdbMagic::Valkey, &bytes[6..9], 3)?;
        Ok(RdbHeader {
            magic: RdbMagic::Valkey,
            version,
        })
    } else if bytes.starts_with(b"REDIS") {
        if bytes.len() < 9 {
            return Err(RdbHeaderError::TooShort {
                len: bytes.len(),
                min_len: 9,
            });
        }
        let version = parse_ascii_digits(RdbMagic::Redis, &bytes[5..9], 4)?;
        Ok(RdbHeader {
            magic: RdbMagic::Redis,
            version,
        })
    } else if bytes.len() < 5 {
        Err(RdbHeaderError::TooShort {
            len: bytes.len(),
            min_len: 5,
        })
    } else if bytes.len() == 5 && bytes == b"VALKE" {
        Err(RdbHeaderError::TooShort {
            len: bytes.len(),
            min_len: 9,
        })
    } else {
        let end = bytes.len().min(6);
        let prefix = String::from_utf8_lossy(&bytes[..end]).into_owned();
        Err(RdbHeaderError::InvalidMagic { prefix })
    }
}

fn parse_ascii_digits(
    magic: RdbMagic,
    digits: &[u8],
    expected_digits: usize,
) -> Result<u32, RdbHeaderError> {
    if digits.len() != expected_digits || !digits.iter().all(u8::is_ascii_digit) {
        return Err(RdbHeaderError::InvalidVersion {
            magic: magic.as_str(),
            raw: String::from_utf8_lossy(digits).into_owned(),
            expected_digits,
        });
    }
    let raw = std::str::from_utf8(digits).map_err(|_| RdbHeaderError::InvalidVersion {
        magic: magic.as_str(),
        raw: String::from_utf8_lossy(digits).into_owned(),
        expected_digits,
    })?;
    raw.parse::<u32>()
        .map_err(|_| RdbHeaderError::InvalidVersion {
            magic: magic.as_str(),
            raw: raw.to_string(),
            expected_digits,
        })
}

/// Extract the server version for `flavor` from an `INFO server` response.
///
/// For Valkey, reads `valkey_version:` first and falls back to `redis_version:`.
pub fn parse_info_server_version(info: &str, flavor: RespEngineFlavor) -> Option<String> {
    let find = |prefix: &str| {
        info.lines()
            .map(|line| line.trim_end_matches('\r'))
            .find_map(|line| line.strip_prefix(prefix))
            .map(str::trim)
            .filter(|v| !v.is_empty())
            .map(ToString::to_string)
    };
    match flavor {
        RespEngineFlavor::Valkey => find("valkey_version:").or_else(|| find("redis_version:")),
        RespEngineFlavor::Redis => find("redis_version:"),
    }
}

/// Parsed major.minor engine version.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct EngineVersion {
    pub major: u32,
    pub minor: u32,
}

impl fmt::Display for EngineVersion {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}.{}", self.major, self.minor)
    }
}

/// Parse a server version string such as `"7.2.7"`, `"8.1"`, `"9.2.2"`, or `"v9.0-rc1"`.
pub fn parse_engine_version(raw: &str) -> Option<EngineVersion> {
    let trimmed = raw.trim().trim_start_matches(['v', 'V']);
    let mut parts = trimmed.split('.');
    let major_str = parts.next()?;
    let major = major_str
        .chars()
        .take_while(char::is_ascii_digit)
        .collect::<String>()
        .parse::<u32>()
        .ok()?;
    let minor = match parts.next() {
        Some(minor_part) => minor_part
            .chars()
            .take_while(char::is_ascii_digit)
            .collect::<String>()
            .parse::<u32>()
            .ok()?,
        None => 0,
    };
    Some(EngineVersion { major, minor })
}

/// Extract a major.minor version from a Docker image reference such as
/// `"valkey/valkey:9.2-alpine"` or `"docker.io/valkey/valkey:8.1@sha256:..."`.
pub fn extract_image_version(image: &str) -> Option<EngineVersion> {
    let without_digest = image.split('@').next().unwrap_or(image);
    let last_segment = without_digest.rsplit('/').next().unwrap_or(without_digest);
    let (_, tag) = last_segment.split_once(':')?;
    if tag.eq_ignore_ascii_case("latest") {
        return None;
    }
    parse_engine_version(tag)
}

/// Error returned by [`validate_rdb_restore_compatibility`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RdbCompatibilityError {
    CrossEngine {
        source_engine: String,
        target_engine: String,
    },
    MagicMismatch {
        magic: &'static str,
        target_engine: String,
    },
    UnsupportedRedisFormatForValkey {
        version: u32,
    },
    UnknownValkeyFormat {
        version: u32,
    },
    TargetVersionTooOld {
        header: RdbHeader,
        required_min: &'static str,
        target_version: String,
    },
    UnknownTargetVersion {
        header: RdbHeader,
        required_min: &'static str,
    },
}

impl fmt::Display for RdbCompatibilityError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::CrossEngine {
                source_engine,
                target_engine,
            } => write!(
                f,
                "Cross-engine RDB restore is forbidden: source engine '{source_engine}' cannot be restored into target engine '{target_engine}'"
            ),
            Self::MagicMismatch {
                magic,
                target_engine,
            } => write!(
                f,
                "RDB header magic '{magic}' is incompatible with target engine '{target_engine}'"
            ),
            Self::UnsupportedRedisFormatForValkey { version } => write!(
                f,
                "RDB header 'REDIS{version:04}' uses a non-OSS Redis format (> 11) and cannot be restored into Valkey"
            ),
            Self::UnknownValkeyFormat { version } => write!(
                f,
                "RDB header 'VALKEY{version:03}' uses an unsupported or unknown Valkey format version (supported: 80, 81)"
            ),
            Self::TargetVersionTooOld {
                header,
                required_min,
                target_version,
            } => write!(
                f,
                "RDB snapshot '{header}' requires target Valkey >= {required_min}, but target version is '{target_version}'"
            ),
            Self::UnknownTargetVersion {
                header,
                required_min,
            } => write!(
                f,
                "RDB snapshot '{header}' requires target Valkey >= {required_min}, but target Valkey version could not be determined (fail-closed)"
            ),
        }
    }
}

impl std::error::Error for RdbCompatibilityError {}

/// Validate whether an RDB snapshot produced by `source_engine` with
/// `rdb_header` can safely be restored into `target_engine` at
/// `target_version`.
///
/// Valkey admission rules (from `valkey/9.2.2/src/rdb.h`):
/// - `REDIS` `v <= 11` → compatible with Valkey `>= 7.2`
/// - `REDIS` `12..=79` (and any `> 11`) → rejected (non-OSS Redis format)
/// - `VALKEY` `v == 80` → requires Valkey `>= 9.0`
/// - `VALKEY` `v == 81` → requires Valkey `>= 9.2`
/// - `VALKEY` `v < 80` or `v > 81` → rejected (unknown/unsupported format)
pub fn validate_rdb_restore_compatibility(
    source_engine: &str,
    rdb_header: &RdbHeader,
    target_engine: &str,
    target_version: Option<&str>,
) -> Result<(), RdbCompatibilityError> {
    let source_flavor = RespEngineFlavor::from_engine_str(source_engine);
    let target_flavor = RespEngineFlavor::from_engine_str(target_engine);
    let (Some(src), Some(dst)) = (source_flavor, target_flavor) else {
        return Err(RdbCompatibilityError::CrossEngine {
            source_engine: source_engine.to_string(),
            target_engine: target_engine.to_string(),
        });
    };
    if src != dst {
        return Err(RdbCompatibilityError::CrossEngine {
            source_engine: source_engine.to_string(),
            target_engine: target_engine.to_string(),
        });
    }

    match dst {
        RespEngineFlavor::Redis => {
            if rdb_header.magic != RdbMagic::Redis {
                return Err(RdbCompatibilityError::MagicMismatch {
                    magic: rdb_header.magic.as_str(),
                    target_engine: dst.engine_name().to_string(),
                });
            }
            Ok(())
        }
        RespEngineFlavor::Valkey => {
            let parsed_target = target_version.and_then(parse_engine_version);
            match (rdb_header.magic, rdb_header.version) {
                (RdbMagic::Redis, v) if v <= 11 => require_min_valkey_version(
                    *rdb_header,
                    EngineVersion { major: 7, minor: 2 },
                    "7.2",
                    parsed_target,
                    target_version,
                ),
                (RdbMagic::Redis, version) => {
                    Err(RdbCompatibilityError::UnsupportedRedisFormatForValkey { version })
                }
                (RdbMagic::Valkey, 80) => require_min_valkey_version(
                    *rdb_header,
                    EngineVersion { major: 9, minor: 0 },
                    "9.0",
                    parsed_target,
                    target_version,
                ),
                (RdbMagic::Valkey, 81) => require_min_valkey_version(
                    *rdb_header,
                    EngineVersion { major: 9, minor: 2 },
                    "9.2",
                    parsed_target,
                    target_version,
                ),
                (RdbMagic::Valkey, version) => {
                    Err(RdbCompatibilityError::UnknownValkeyFormat { version })
                }
            }
        }
    }
}

fn require_min_valkey_version(
    header: RdbHeader,
    min: EngineVersion,
    min_label: &'static str,
    parsed_target: Option<EngineVersion>,
    raw_target: Option<&str>,
) -> Result<(), RdbCompatibilityError> {
    match parsed_target {
        Some(tv) if tv >= min => Ok(()),
        Some(tv) => Err(RdbCompatibilityError::TargetVersionTooOld {
            header,
            required_min: min_label,
            target_version: raw_target.unwrap_or(&tv.to_string()).to_string(),
        }),
        None => Err(RdbCompatibilityError::UnknownTargetVersion {
            header,
            required_min: min_label,
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn flavor_properties_preserve_valkey_volume_name_and_dual_auth_env() {
        let redis = RespEngineFlavor::Redis;
        assert_eq!(redis.cli_binary(), "redis-cli");
        assert_eq!(redis.owner(), "redis:redis");
        assert_eq!(redis.service_type(), ServiceType::Redis);
        assert_eq!(redis.container_name("cache"), "redis-cache");
        assert_eq!(redis.volume_name("cache"), "redis_data_cache");
        assert_eq!(redis.auth_env("pw"), vec!["REDISCLI_AUTH=pw"]);
        assert!(redis.auth_env("").is_empty());

        let valkey = RespEngineFlavor::Valkey;
        assert_eq!(valkey.cli_binary(), "valkey-cli");
        assert_eq!(valkey.owner(), "valkey:valkey");
        assert_eq!(valkey.service_type(), ServiceType::Valkey);
        assert_eq!(valkey.container_name("cache"), "valkey-cache");
        assert_eq!(valkey.volume_name("cache"), "valkey_cache_data");
        assert_eq!(
            valkey.auth_env("pw"),
            vec!["VALKEYCLI_AUTH=pw", "REDISCLI_AUTH=pw"]
        );
        assert!(valkey.auth_env("").is_empty());
    }

    #[test]
    fn parse_rdb_header_handles_redis_and_valkey_headers() {
        assert_eq!(
            parse_rdb_header(b"REDIS0011\xfa"),
            Ok(RdbHeader {
                magic: RdbMagic::Redis,
                version: 11
            })
        );
        assert_eq!(
            parse_rdb_header(b"REDIS0012"),
            Ok(RdbHeader {
                magic: RdbMagic::Redis,
                version: 12
            })
        );
        assert_eq!(
            parse_rdb_header(b"VALKEY080\xfa"),
            Ok(RdbHeader {
                magic: RdbMagic::Valkey,
                version: 80
            })
        );
        assert_eq!(
            parse_rdb_header(b"VALKEY081\xfa\x0av"),
            Ok(RdbHeader {
                magic: RdbMagic::Valkey,
                version: 81
            })
        );
        assert_eq!(
            parse_rdb_header(b"VALKEY081"),
            Ok(RdbHeader {
                magic: RdbMagic::Valkey,
                version: 81
            })
        );
        assert_eq!(
            RdbHeader {
                magic: RdbMagic::Valkey,
                version: 81
            }
            .to_string(),
            "VALKEY081"
        );
        assert_eq!(
            RdbHeader {
                magic: RdbMagic::Redis,
                version: 11
            }
            .to_string(),
            "REDIS0011"
        );
        // Reject 4-digit bogus VALKEY0081 so it is never misparsed as version 8.
        assert!(matches!(
            parse_rdb_header(b"VALKEY0081\xfa"),
            Err(RdbHeaderError::InvalidVersion {
                magic: "VALKEY",
                expected_digits: 3,
                ..
            })
        ));
        assert!(matches!(
            parse_rdb_header(b"REDIS001"),
            Err(RdbHeaderError::TooShort { len: 8, min_len: 9 })
        ));
        assert!(matches!(
            parse_rdb_header(b"VALKEY08"),
            Err(RdbHeaderError::TooShort { len: 8, min_len: 9 })
        ));
        assert!(matches!(
            parse_rdb_header(b"VALKE"),
            Err(RdbHeaderError::TooShort { len: 5, min_len: 9 })
        ));
        assert!(matches!(
            parse_rdb_header(b"NOPE123456"),
            Err(RdbHeaderError::InvalidMagic { .. })
        ));
        assert!(matches!(
            parse_rdb_header(b"VALKEY08A"),
            Err(RdbHeaderError::InvalidVersion {
                magic: "VALKEY",
                expected_digits: 3,
                ..
            })
        ));
        assert_eq!(
            parse_info_server_version(
                "redis_version:7.2.4\r\nvalkey_version:9.2.2\r\n",
                RespEngineFlavor::Valkey
            ),
            Some("9.2.2".to_string())
        );
        assert_eq!(
            parse_info_server_version("redis_version:8.0.1\r\n", RespEngineFlavor::Redis),
            Some("8.0.1".to_string())
        );
    }

    #[test]
    fn validate_rdb_restore_compatibility_enforces_engine_and_version_map() {
        let redis_11 = RdbHeader {
            magic: RdbMagic::Redis,
            version: 11,
        };
        let redis_12 = RdbHeader {
            magic: RdbMagic::Redis,
            version: 12,
        };
        let redis_79 = RdbHeader {
            magic: RdbMagic::Redis,
            version: 79,
        };
        let valkey_80 = RdbHeader {
            magic: RdbMagic::Valkey,
            version: 80,
        };
        let valkey_81 = RdbHeader {
            magic: RdbMagic::Valkey,
            version: 81,
        };
        let valkey_82 = RdbHeader {
            magic: RdbMagic::Valkey,
            version: 82,
        };

        // Cross-engine strictly refused
        assert!(matches!(
            validate_rdb_restore_compatibility("redis", &redis_11, "valkey", Some("8.1")),
            Err(RdbCompatibilityError::CrossEngine { .. })
        ));
        assert!(matches!(
            validate_rdb_restore_compatibility("valkey", &valkey_80, "redis", Some("8.0")),
            Err(RdbCompatibilityError::CrossEngine { .. })
        ));
        assert!(matches!(
            validate_rdb_restore_compatibility("redis", &valkey_80, "redis", Some("8.0")),
            Err(RdbCompatibilityError::MagicMismatch { .. })
        ));

        // 8.1 (REDIS0011) -> 7.2 / 8.1 / 9.2 allowed, < 7.2 and unknown (None) rejected
        for target in ["7.2", "8.1", "9.2"] {
            assert!(
                validate_rdb_restore_compatibility("valkey", &redis_11, "valkey", Some(target))
                    .is_ok(),
                "REDIS0011 -> {target}"
            );
        }
        assert!(matches!(
            validate_rdb_restore_compatibility("valkey", &redis_11, "valkey", Some("7.0")),
            Err(RdbCompatibilityError::TargetVersionTooOld {
                required_min: "7.2",
                ..
            })
        ));
        assert!(matches!(
            validate_rdb_restore_compatibility("valkey", &redis_11, "valkey", None),
            Err(RdbCompatibilityError::UnknownTargetVersion {
                required_min: "7.2",
                ..
            })
        ));

        // REDIS0012..=0079 rejected for Valkey
        assert!(matches!(
            validate_rdb_restore_compatibility("valkey", &redis_12, "valkey", Some("9.2")),
            Err(RdbCompatibilityError::UnsupportedRedisFormatForValkey { version: 12 })
        ));
        assert!(matches!(
            validate_rdb_restore_compatibility("valkey", &redis_79, "valkey", Some("9.2")),
            Err(RdbCompatibilityError::UnsupportedRedisFormatForValkey { version: 79 })
        ));

        // VALKEY0080 (9.0/9.1) -> 9.0/9.1/9.2 allowed, 7.2/8.1/unknown rejected
        assert!(validate_rdb_restore_compatibility("valkey", &valkey_80, "valkey", Some("9.0")).is_ok());
        assert!(validate_rdb_restore_compatibility("valkey", &valkey_80, "valkey", Some("9.1.0")).is_ok());
        assert!(validate_rdb_restore_compatibility("valkey", &valkey_80, "valkey", Some("9.2.2")).is_ok());
        assert!(matches!(
            validate_rdb_restore_compatibility("valkey", &valkey_80, "valkey", Some("8.1")),
            Err(RdbCompatibilityError::TargetVersionTooOld { required_min: "9.0", .. })
        ));
        assert!(matches!(
            validate_rdb_restore_compatibility("valkey", &valkey_80, "valkey", Some("7.2")),
            Err(RdbCompatibilityError::TargetVersionTooOld { required_min: "9.0", .. })
        ));
        assert!(matches!(
            validate_rdb_restore_compatibility("valkey", &valkey_80, "valkey", None),
            Err(RdbCompatibilityError::UnknownTargetVersion { required_min: "9.0", .. })
        ));

        // VALKEY0081 (9.2) -> 9.2 allowed, 7.2/8.1/9.0/9.1/unknown rejected
        assert!(validate_rdb_restore_compatibility("valkey", &valkey_81, "valkey", Some("9.2")).is_ok());
        assert!(validate_rdb_restore_compatibility("valkey", &valkey_81, "valkey", Some("9.2.2")).is_ok());
        for old in ["7.2", "8.1", "9.0", "9.1"] {
            assert!(matches!(
                validate_rdb_restore_compatibility("valkey", &valkey_81, "valkey", Some(old)),
                Err(RdbCompatibilityError::TargetVersionTooOld { required_min: "9.2", .. })
            ));
        }
        assert!(matches!(
            validate_rdb_restore_compatibility("valkey", &valkey_81, "valkey", None),
            Err(RdbCompatibilityError::UnknownTargetVersion { required_min: "9.2", .. })
        ));

        // VALKEY > 81 fail-closed
        assert!(matches!(
            validate_rdb_restore_compatibility("valkey", &valkey_82, "valkey", Some("9.2")),
            Err(RdbCompatibilityError::UnknownValkeyFormat { version: 82 })
        ));
    }

    #[test]
    fn extract_image_version_parses_valkey_tags() {
        assert_eq!(
            extract_image_version("valkey/valkey:7.2"),
            Some(EngineVersion { major: 7, minor: 2 })
        );
        assert_eq!(
            extract_image_version("valkey/valkey:8.1-alpine"),
            Some(EngineVersion { major: 8, minor: 1 })
        );
        assert_eq!(
            extract_image_version("docker.io/valkey/valkey:9.2.2@sha256:deadbeef"),
            Some(EngineVersion { major: 9, minor: 2 })
        );
        assert_eq!(extract_image_version("valkey/valkey:latest"), None);
    }
}
