# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

# Valkey + WAL-G image for Web.Casa Valkey backup/restore
# Based on valkey/valkey:X-trixie (Debian), adds WAL-G binary (Redis-protocol compatible)
# for S3-native backups. Trixie is used across 7.2, 8.1, and 9.2 because Valkey 9.2+
# dropped Debian bookworm tags upstream.
#
# Build (single arch):
#   docker build --build-arg VALKEY_VERSION=8.1 -t ghcr.io/web-casa/valkey-walg:8.1-trixie .
#
# Build (multi-arch):
#   docker buildx build --platform linux/amd64,linux/arm64 \
#     --build-arg VALKEY_VERSION=8.1 -t ghcr.io/web-casa/valkey-walg:8.1-trixie --push .
#
# WAL-G Valkey backup works via the Redis-compatible protocol:
#   1. Running WALG_STREAM_CREATE_COMMAND (valkey-cli --rdb /dev/stdout) to create RDB snapshot
#   2. Compressing and uploading the stream to S3

ARG VALKEY_VERSION=8.1

FROM valkey/valkey:${VALKEY_VERSION}-trixie

ARG WALG_VERSION=v3.0.8
ARG TARGETARCH

# Install WAL-G binary (Redis variant, protocol-compatible with Valkey) from GitHub releases.
RUN set -eux; \
    apt-get update && apt-get install -y --no-install-recommends curl ca-certificates; \
    WALG_ARCH="${TARGETARCH:-$(uname -m)}"; \
    case "$WALG_ARCH" in \
      amd64|x86_64) WALG_ARCH="amd64" ;; \
      arm64|aarch64) WALG_ARCH="aarch64" ;; \
      *) echo "Unsupported WAL-G architecture: ${TARGETARCH:-$(uname -m)}" >&2; exit 1 ;; \
    esac; \
    WALG_MEMBER="wal-g-redis-24.04-${WALG_ARCH}"; \
    curl --fail --show-error --location --proto '=https' --tlsv1.2 --retry 3 \
      "https://github.com/wal-g/wal-g/releases/download/${WALG_VERSION}/${WALG_MEMBER}.tar.gz" \
      -o /tmp/wal-g.tar.gz; \
    tar -xzf /tmp/wal-g.tar.gz -C /tmp "${WALG_MEMBER}"; \
    test -f "/tmp/${WALG_MEMBER}"; \
    install -m 0755 "/tmp/${WALG_MEMBER}" /usr/local/bin/wal-g; \
    rm -f /tmp/wal-g.tar.gz "/tmp/${WALG_MEMBER}"; \
    apt-get purge -y curl; \
    rm -rf /var/lib/apt/lists/*; \
    wal-g --version; \
    valkey-cli --version; \
    valkey-server --version
