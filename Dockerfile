# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

# Multi-stage build for Web.Casa 2.0 (single-binary, embedded Turso control plane)
#
# Builds the React console UI and Rust `webcasa` binary inside Linux/Debian so
# the runtime image needs zero external PostgreSQL/ClickHouse/TimescaleDB
# dependencies and ships only the stripped single binary + CA certificates.
#
# Usage:
#   docker build -t webcasa:v2 .
#   # Control-plane mode (default, no Docker socket required):
#   docker run -p 3000:3000 -p 8080:8080 -v webcasa_data:/app/data webcasa:v2
#   # Full local-workloads mode (mount Docker socket with matching socket GID):
#   docker run -p 3000:3000 -p 8080:8080 -v webcasa_data:/app/data \
#     -v /var/run/docker.sock:/var/run/docker.sock \
#     --group-add "$(stat -c '%g' /var/run/docker.sock)" \
#     webcasa:v2 serve --profile full --console-address 0.0.0.0:3000 --address 0.0.0.0:8080 --data-dir /app/data

ARG WEBCASA_ARTIFACTS=artifacts-source

# Stage 1: Toolchain — cached separately from source changes.
# Docker Hub has not published `rust:1.101.0-bookworm` yet, so start from the
# latest bookworm base image and install the pinned 1.101.0 compiler via rustup
# to stay aligned with rust-toolchain.toml and CI.
FROM rust:1.100.1-bookworm AS toolchain

RUN rustup toolchain install 1.101.0 --profile minimal && \
    rustup default 1.101.0 && \
    rustc --version && cargo --version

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

# Install a pinned Bun archive and verify its official SHA-256 checksum before extraction.
ARG BUN_VERSION=1.5.0
ARG BUN_LINUX_X64_SHA256=a88270d43012c3dd0bf41f1977af753851c383b179c889ae1dba822c43533b8e
ARG BUN_LINUX_AARCH64_SHA256=24f0230bcb70747cf48920197a22ba4e057d67636381a3a764b6a77f7062f159
ARG TARGETARCH
RUN set -eux; \
    case "${TARGETARCH:-amd64}" in \
      amd64) bun_arch="x64"; bun_zip="bun-linux-x64.zip"; bun_sha256="${BUN_LINUX_X64_SHA256}" ;; \
      arm64) bun_arch="aarch64"; bun_zip="bun-linux-aarch64.zip"; bun_sha256="${BUN_LINUX_AARCH64_SHA256}" ;; \
      *) echo "Unsupported Bun architecture: ${TARGETARCH:-unknown}" >&2; exit 1 ;; \
    esac; \
    curl -fsSLo "/tmp/${bun_zip}" "https://github.com/oven-sh/bun/releases/download/bun-v${BUN_VERSION}/${bun_zip}"; \
    echo "${bun_sha256}  /tmp/${bun_zip}" | sha256sum -c -; \
    unzip -q "/tmp/${bun_zip}" -d /opt; \
    ln -s "/opt/bun-linux-${bun_arch}/bun" /usr/local/bin/bun; \
    rm "/tmp/${bun_zip}"; \
    bun --version

# Stage 2: Builder — builds Web UI and embeds it into the `webcasa` binary.
FROM toolchain AS builder

WORKDIR /build
COPY scripts/build-openssl.sh /tmp/build-openssl.sh
RUN bash /tmp/build-openssl.sh /opt/openssl-4.1.1 && rm -f /tmp/build-openssl.sh

COPY . .

RUN cd /build/web && \
    bun install --frozen-lockfile && \
    RSBUILD_OUTPUT_PATH=/build/crates/webcasa-cli/dist \
    bun run build && \
    echo "Web UI build completed at /build/crates/webcasa-cli/dist"

ARG WEBCASA_BUILD_PROFILE=release
RUN --mount=type=cache,target=/build/target \
    OPENSSL_NO_VENDOR=1 \
    OPENSSL_STATIC=1 \
    OPENSSL_DIR=/opt/openssl-4.1.1 \
    cargo build --profile "$WEBCASA_BUILD_PROFILE" --bin webcasa --package webcasa-cli && \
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
# Defaults to `control-plane` so the container starts cleanly as non-root UID 1000
# without requiring a mounted Docker socket; override CMD with `--profile full`
# and `--group-add <docker_gid>` when running local Docker workloads inside a container.
CMD ["serve", "--profile", "control-plane", "--console-address", "0.0.0.0:3000", "--address", "0.0.0.0:8080", "--data-dir", "/app/data"]
