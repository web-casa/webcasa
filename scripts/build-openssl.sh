#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0
#
# Build a pinned, SHA-256 verified OpenSSL 4.1.x static library so every
# Web.Casa release binary and Docker image embeds a current, supported OpenSSL
# with full ML-KEM (X25519MLKEM768 / SecP256r1MLKEM768) and ML-DSA support,
# without depending on the host distribution's libssl version.

set -euo pipefail

OPENSSL_VERSION="${OPENSSL_VERSION:-4.1.1}"
OPENSSL_SHA256="${OPENSSL_SHA256:-cb6a1080edd2f71fd0cf785d57df479fe67998aa166151f407cb50e50db8fc62}"
OPENSSL_URL="https://github.com/openssl/openssl/releases/download/openssl-${OPENSSL_VERSION}/openssl-${OPENSSL_VERSION}.tar.gz"

ARCH="$(uname -m)"
PREFIX="${1:-${OPENSSL_DIR:-/tmp/webcasa-openssl-${OPENSSL_VERSION}-${ARCH}}}"
STAMP_FILE="${PREFIX}/.webcasa-openssl-${OPENSSL_VERSION}-${ARCH}.ok"

if [[ -f "${STAMP_FILE}" && -f "${PREFIX}/lib/libssl.a" && -f "${PREFIX}/lib/libcrypto.a" ]]; then
  echo "Using cached OpenSSL ${OPENSSL_VERSION} static libraries at ${PREFIX}"
  exit 0
fi

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "${WORK_DIR}"' EXIT

TARBALL="${WORK_DIR}/openssl-${OPENSSL_VERSION}.tar.gz"
echo "Downloading OpenSSL ${OPENSSL_VERSION} from ${OPENSSL_URL}..."
curl -fsSL --retry 3 --retry-delay 2 -o "${TARBALL}" "${OPENSSL_URL}"

echo "${OPENSSL_SHA256}  ${TARBALL}" | sha256sum -c -

tar -xzf "${TARBALL}" -C "${WORK_DIR}"
cd "${WORK_DIR}/openssl-${OPENSSL_VERSION}"

mkdir -p "${PREFIX}"
NPROC="$(nproc 2>/dev/null || getconf _NPROCESSORS_ONLN || echo 4)"

./Configure \
  no-shared \
  no-tests \
  no-docs \
  no-apps \
  no-zlib \
  -fPIC \
  --prefix="${PREFIX}" \
  --libdir=lib

make -j"${NPROC}" build_sw
make install_sw

touch "${STAMP_FILE}"
echo "Built OpenSSL ${OPENSSL_VERSION} static libraries at ${PREFIX}"
