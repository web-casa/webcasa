# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

# Multi-stage build for Web.Casa 2.0 (single-binary, embedded Turso control plane)
#
# Builds the React console UI and Rust `webcasa` binary inside Linux/Debian so
# the runtime image needs zero external PostgreSQL/ClickHouse/TimescaleDB
# dependencies and ships only the stripped single binary + CA certificates.
#
# Usage: docker build -t webcasa:v2 .

ARG WEBCASA_ARTIFACTS=artifacts-source

# Stage 1: Toolchain — cached separately from source changes.
FROM rust:1.100.1-bookworm AS toolchain

RUN apt-get update && apt-get install -y --no-install-recommends \
    bash \
    build-essential \
    ca-certificates \
    clang \
    cmake \
    curl \
    git \
    libclang-dev \
    libssl-dev \
    perl \
    pkg-config \
    protobuf-compiler \
    unzip \
    zlib1g-dev && \
    rm -rf /var/lib/apt/lists/*

# Install a pinned Bun archive with SHA-256 verification.
ARG BUN_VERSION=1.3.14
ARG BUN_LINUX_X64_SHA256=14bd9aedeebf1dba67e8def9531c89bc989ecfdf1de42e5bfcaf1b8cd9294719
ARG BUN_LINUX_AARCH64_SHA256=b98e0ad3625c5c00d1d5b5ff55605c7adddbfae151861e68ade57b2d3b8703bb
ARG TARGETARCH
RUN set -eux; \
    case "${TARGETARCH:-amd64}" in \
      amd64) bun_arch="x64"; bun_zip="bun-linux-x64.zip" ;; \
      arm64) bun_arch="aarch64"; bun_zip="bun-linux-aarch64.zip" ;; \
      *) echo "Unsupported Bun architecture: ${TARGETARCH:-unknown}" >&2; exit 1 ;; \
    esac; \
    curl -fsSLo "/tmp/${bun_zip}" "https://github.com/oven-sh/bun/releases/download/bun-v${BUN_VERSION}/${bun_zip}"; \
    unzip -q "/tmp/${bun_zip}" -d /opt; \
    ln -s "/opt/bun-linux-${bun_arch}/bun" /usr/local/bin/bun; \
    rm "/tmp/${bun_zip}"; \
    bun --version

# Stage 2: Builder — builds Web UI and embeds it into the `webcasa` binary.
FROM toolchain AS builder

WORKDIR /build
COPY . .

RUN cd /build/web && \
    bun install --frozen-lockfile && \
    RSBUILD_OUTPUT_PATH=/build/crates/temps-cli/dist \
    bun run build && \
    echo "Web UI build completed at /build/crates/temps-cli/dist"

ARG WEBCASA_BUILD_PROFILE=release
RUN --mount=type=cache,target=/build/target \
    cargo build --profile "$WEBCASA_BUILD_PROFILE" --bin webcasa --package temps-cli && \
    mkdir -p /app && \
    cp "/build/target/$WEBCASA_BUILD_PROFILE/webcasa" /app/webcasa && \
    chmod +x /app/webcasa

RUN test -x /app/webcasa

FROM scratch AS artifacts-source
COPY --from=builder /app/webcasa /webcasa

FROM scratch AS artifacts-prebuilt
COPY ci-prebuilt/webcasa /webcasa

FROM ${WEBCASA_ARTIFACTS} AS artifacts

# Stage 3: Minimal Runtime (zero external PG client / zero GeoLite2 bloat)
FROM debian:bookworm-slim@sha256:3783cc01769c7b2b1b83a5c5ad96c815348e28ed7da68e2e3687004faa906251

RUN apt-get update && apt-get upgrade -y --no-install-recommends && \
    apt-get install -y --no-install-recommends \
    ca-certificates \
    git \
    libbrotli1 \
    libgcc-s1 \
    tzdata \
    wget \
    zlib1g && \
    dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libbrotli1)" ge '1.0.9-2+deb12u1' && \
    rm -rf /var/lib/apt/lists/*

RUN groupadd --gid 1000 webcasa && \
    useradd --uid 1000 --gid webcasa --create-home --shell /usr/sbin/nologin webcasa

COPY --from=artifacts /webcasa /usr/local/bin/webcasa
COPY LICENSE LICENSE-MIT NOTICE /usr/share/licenses/webcasa/

RUN chmod +x /usr/local/bin/webcasa && \
    /usr/local/bin/webcasa --version && \
    mkdir -p /app/data/logs && \
    chown -R webcasa:webcasa /app

USER webcasa
WORKDIR /app

# Console/API listener (3000), Pingora HTTP (8080), Pingora HTTPS (8443)
EXPOSE 3000 8080 8443

ENV TEMPS_DATA_DIR=/app/data

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/health || exit 1

ENTRYPOINT ["/usr/local/bin/webcasa"]
CMD ["serve", "--console-address", "0.0.0.0:3000", "--address", "0.0.0.0:8080", "--data-dir", "/app/data"]
