#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dockerfile="$repo_root/Dockerfile.release"

grep -Fqx 'FROM debian:trixie-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0' "$dockerfile"
grep -Fqx 'ARG TARGETARCH' "$dockerfile"
grep -Fq 'COPY artifacts/${TARGETARCH}/webcasa /usr/local/bin/webcasa' "$dockerfile"
grep -Fq 'COPY LICENSE LICENSE-MIT NOTICE /usr/share/licenses/webcasa/' "$dockerfile"
grep -Fq '/usr/local/bin/webcasa --version' "$dockerfile"
grep -Fq 'http://127.0.0.1:3000/readyz' "$dockerfile"
grep -Fq 'useradd --uid 1000 --gid webcasa --create-home' "$dockerfile"
grep -Fq 'apt-get update && apt-get upgrade -y --no-install-recommends' "$dockerfile"
grep -Fq '    libbrotli1 \' "$dockerfile"
grep -Fq 'dpkg --compare-versions "$(dpkg-query -W -f='"'"'${Version}'"'"' libbrotli1)" ge '"'"'1.0.9-2+deb12u1'"'" "$dockerfile"

if grep -Eq 'FROM alpine|\bapk (add|update|upgrade)' "$dockerfile"; then
    echo 'Dockerfile.release must not use a musl/Alpine runtime for glibc release artifacts' >&2
    exit 1
fi

if grep -Eq 'postgresql-client|GeoLite2' "$dockerfile"; then
    echo 'Dockerfile.release must not include removed PostgreSQL client or GeoLite2 artifacts' >&2
    exit 1
fi

echo 'Dockerfile.release libc and runtime contract passed'
