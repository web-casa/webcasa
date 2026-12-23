# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

# Multi-architecture runtime image for WodenBase (MySQL-protocol-compatible
# database written in Rust).
#
# Upstream project: https://github.com/yzsind/wodenbase (Apache-2.0)
# Release assets are downloaded from the official upstream GitHub release and
# verified against manually reviewed SHA-256 digests pinned below.
#
# Build (single arch):
#   docker build -t ghcr.io/web-casa/wodenbase:1.1.4 images/wodenbase
#
# Build (multi-arch):
#   docker buildx build --platform linux/amd64,linux/arm64 \
#     -t ghcr.io/web-casa/wodenbase:1.1.4 --push images/wodenbase

ARG WODENBASE_VERSION=1.1.4
# Manually reviewed SHA-256 digests for upstream v1.1.4 Linux release archives.
ARG WODENBASE_SHA256_AMD64=26e956f946f7f1dcfcb84a3f21ac853ab1fb12083383a3ed0c21c4462af8dde7
ARG WODENBASE_SHA256_ARM64=6c0a84252a671e05ab2e025861b696dd7e75d034db90bb1e831ac29051b90fd9

FROM --platform=$BUILDPLATFORM debian:bookworm-slim AS downloader

ARG WODENBASE_VERSION
ARG WODENBASE_SHA256_AMD64
ARG WODENBASE_SHA256_ARM64
ARG TARGETARCH

RUN set -eux; \
    apt-get update; \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      ca-certificates \
      curl; \
    WB_TARGET_ARCH="${TARGETARCH:-$(uname -m)}"; \
    case "${WB_TARGET_ARCH}" in \
      amd64|x86_64) \
        WB_ARCH="x86_64"; \
        EXPECTED_SHA256="${WODENBASE_SHA256_AMD64}" \
        ;; \
      arm64|aarch64) \
        WB_ARCH="arm64"; \
        EXPECTED_SHA256="${WODENBASE_SHA256_ARM64}" \
        ;; \
      *) \
        echo "Unsupported WodenBase architecture: ${WB_TARGET_ARCH}" >&2; \
        exit 1 \
        ;; \
    esac; \
    ARCHIVE_NAME="wodenbase-${WODENBASE_VERSION}-linux-${WB_ARCH}"; \
    ARCHIVE_URL="https://github.com/yzsind/wodenbase/releases/download/v${WODENBASE_VERSION}/${ARCHIVE_NAME}.tar.gz"; \
    curl --fail --show-error --location --proto '=https' --tlsv1.2 --retry 3 \
      "${ARCHIVE_URL}" \
      -o /tmp/wodenbase.tar.gz; \
    echo "${EXPECTED_SHA256}  /tmp/wodenbase.tar.gz" | sha256sum --strict --check -; \
    mkdir -p /tmp/extract; \
    tar -xzf /tmp/wodenbase.tar.gz -C /tmp/extract; \
    WB_DIR="/tmp/extract/${ARCHIVE_NAME}"; \
    test -d "${WB_DIR}"; \
    install -d /out/bin /out/licenses; \
    install -m 0755 "${WB_DIR}/wodenbase" /out/bin/wodenbase; \
    install -m 0755 "${WB_DIR}/wodenbase-backup" /out/bin/wodenbase-backup; \
    install -m 0755 "${WB_DIR}/wodenbase-cli" /out/bin/wodenbase-cli; \
    cp "${WB_DIR}/LICENSE" /out/licenses/LICENSE; \
    cp -r "${WB_DIR}/third-party" /out/licenses/third-party; \
    rm -rf /tmp/wodenbase.tar.gz /tmp/extract; \
    apt-get purge -y --auto-remove curl; \
    rm -rf /var/lib/apt/lists/*

FROM debian:bookworm-slim

ARG WODENBASE_VERSION

LABEL org.opencontainers.image.title="Web.Casa WodenBase" \
      org.opencontainers.image.description="WodenBase MySQL-protocol-compatible database image built from pinned upstream releases" \
      org.opencontainers.image.source="https://github.com/yzsind/wodenbase" \
      org.opencontainers.image.version="${WODENBASE_VERSION}" \
      org.opencontainers.image.licenses="Apache-2.0"

RUN set -eux; \
    apt-get update; \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      ca-certificates \
      libgcc-s1 \
      mariadb-client \
      tzdata; \
    rm -rf /var/lib/apt/lists/*; \
    groupadd --gid 10001 wodenbase; \
    useradd \
      --uid 10001 \
      --gid 10001 \
      --home-dir /var/lib/wodenbase \
      --no-create-home \
      --no-log-init \
      --shell /usr/sbin/nologin \
      wodenbase; \
    install -d -m 0755 /etc/wodenbase /usr/share/licenses/wodenbase; \
    install -d -m 0750 -o 10001 -g 10001 /etc/wodenbase/tls; \
    install -d -m 0700 -o 10001 -g 10001 /var/lib/wodenbase /var/lib/wodenbase-backup

COPY --from=downloader --chmod=0755 /out/bin/wodenbase /usr/local/bin/wodenbase
COPY --from=downloader --chmod=0755 /out/bin/wodenbase-backup /usr/local/bin/wodenbase-backup
COPY --from=downloader --chmod=0755 /out/bin/wodenbase-cli /usr/local/bin/wodenbase-cli
COPY --from=downloader /out/licenses/ /usr/share/licenses/wodenbase/
COPY --chmod=0755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
COPY --chmod=0644 wodenbase.cnf /etc/wodenbase/wodenbase.cnf

RUN set -eux; \
    /usr/local/bin/wodenbase --version; \
    /usr/local/bin/wodenbase backup --help; \
    /usr/local/bin/wodenbase-backup --help; \
    /usr/local/bin/wodenbase-cli --version; \
    mysql --version

USER 10001:10001
WORKDIR /var/lib/wodenbase

EXPOSE 8738 8739
STOPSIGNAL SIGTERM

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
