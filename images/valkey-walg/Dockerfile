# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

# Valkey + WAL-G image for Temps Valkey backup/restore
# Based on valkey/valkey:X-bookworm (Debian), adds WAL-G binary (Redis-protocol compatible)
# for S3-native backups.
#
# Build (single arch):
#   docker build --build-arg VALKEY_VERSION=8.1 -t ghcr.io/gotempsh/valkey-walg:8.1-bookworm .
#
# Build (multi-arch):
#   docker buildx build --platform linux/amd64,linux/arm64 \
#     --build-arg VALKEY_VERSION=8.1 -t ghcr.io/gotempsh/valkey-walg:8.1-bookworm --push .
#
# WAL-G Valkey backup works via the Redis-compatible protocol:
#   1. Running WALG_STREAM_CREATE_COMMAND (valkey-cli --rdb /dev/stdout) to create RDB snapshot
#   2. Compressing and uploading the stream to S3

ARG VALKEY_VERSION=8.1

FROM valkey/valkey:${VALKEY_VERSION}-bookworm

ARG WALG_VERSION=v3.0.8
ARG TARGETARCH

# Install WAL-G binary (Redis variant, protocol-compatible with Valkey) from GitHub releases.
RUN set -eux; \
    apt-get update && apt-get install -y --no-install-recommends curl ca-certificates; \
    WALG_ARCH="${TARGETARCH}"; \
    case "$WALG_ARCH" in \
      amd64) ;; \
      arm64) WALG_ARCH="aarch64" ;; \
      *) echo "Unsupported WAL-G architecture: $WALG_ARCH" >&2; exit 1 ;; \
    esac; \
    curl --fail --show-error --location --proto '=https' --tlsv1.2 --retry 3 \
      "https://github.com/wal-g/wal-g/releases/download/${WALG_VERSION}/wal-g-redis-24.04-${WALG_ARCH}.tar.gz" \
      -o /tmp/wal-g.tar.gz; \
    tar -xzf /tmp/wal-g.tar.gz -C /usr/local/bin/; \
    mv /usr/local/bin/wal-g-redis-* /usr/local/bin/wal-g 2>/dev/null || true; \
    chmod +x /usr/local/bin/wal-g; \
    rm -f /tmp/wal-g.tar.gz; \
    apt-get purge -y curl; \
    apt-get autoremove -y; \
    rm -rf /var/lib/apt/lists/*; \
    wal-g --version; \
    valkey-cli --version; \
    valkey-server --version
