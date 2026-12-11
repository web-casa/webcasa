# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

# MySQL + WAL-G image for Temps MySQL backup/restore
# Based on mysql:X (Oracle Linux), adds WAL-G binary (MySQL variant) for S3-native backups.
# Official MySQL images use Oracle Linux (microdnf, not apt-get).
#
# Build (single arch):
#   docker build --build-arg MYSQL_VERSION=8.4 -t ghcr.io/gotempsh/mysql-walg:8.4 .
#
# Build (multi-arch):
#   docker buildx build --platform linux/amd64,linux/arm64 \
#     --build-arg MYSQL_VERSION=8.4 -t ghcr.io/gotempsh/mysql-walg:8.4 --push .

ARG MYSQL_VERSION=8.4

FROM mysql:${MYSQL_VERSION}

ARG WALG_VERSION=v3.0.8
ARG TARGETARCH

# Install WAL-G binary (MySQL variant) from GitHub releases.
# Official mysql:8.4 / mysql:9.7 / mysql:26.10 images are Oracle Linux-based and use microdnf.
RUN set -eux; \
    microdnf install -y --setopt=install_weak_deps=0 ca-certificates gzip tar; \
    if ! command -v curl >/dev/null 2>&1; then \
      microdnf install -y --setopt=install_weak_deps=0 curl-minimal; \
    fi; \
    WALG_ARCH="${TARGETARCH}"; \
    case "$WALG_ARCH" in \
      amd64) ;; \
      arm64) WALG_ARCH="aarch64" ;; \
      *) echo "Unsupported WAL-G architecture: $WALG_ARCH" >&2; exit 1 ;; \
    esac; \
    curl --fail --show-error --location --proto '=https' --tlsv1.2 --retry 3 \
      "https://github.com/wal-g/wal-g/releases/download/${WALG_VERSION}/wal-g-mysql-24.04-${WALG_ARCH}.tar.gz" \
      -o /tmp/wal-g.tar.gz; \
    tar -xzf /tmp/wal-g.tar.gz -C /usr/local/bin/; \
    mv /usr/local/bin/wal-g-mysql-* /usr/local/bin/wal-g 2>/dev/null || true; \
    chmod +x /usr/local/bin/wal-g; \
    rm -f /tmp/wal-g.tar.gz; \
    microdnf clean all; \
    rm -rf /var/cache/yum /var/cache/dnf; \
    wal-g --version; \
    mysqld --version
