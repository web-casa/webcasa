#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

# Install or upgrade the single-binary Web.Casa 2.0 server on Linux.
#
# Fail-closed integrity contract:
# - Remote downloads ALWAYS require a matching SHA-256 checksum (either provided
#   via WEBCASA_SHA256 or fetched from the release's `<asset>.sha256` file) BEFORE
#   extraction or execution as root.
# - Local binary installs (`WEBCASA_BINARY=/path/to/webcasa`) also verify
#   `WEBCASA_SHA256` when provided.
#
# Usage:
#   WEBCASA_BINARY=/path/to/webcasa sudo ./scripts/install.sh
#   WEBCASA_VERSION=v2.0.0-alpha.1 sudo ./scripts/install.sh

set -euo pipefail

INSTALL_BIN="/usr/local/bin/webcasa"
DATA_DIR="${WEBCASA_DATA_DIR:-/var/lib/webcasa}"
CONFIG_DIR="/etc/webcasa"
SERVICE_FILE="/etc/systemd/system/webcasa.service"
REPO="${WEBCASA_REPO:-web-casa/webcasa}"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Please run as root (e.g. via sudo)." >&2
  exit 1
fi

case "${DATA_DIR}" in
  /*) ;;
  *)
    echo "WEBCASA_DATA_DIR must be an absolute path: ${DATA_DIR}" >&2
    exit 1
    ;;
esac

if [[ "${DATA_DIR}" =~ [[:space:]\'\"\\] ]]; then
  echo "WEBCASA_DATA_DIR must not contain whitespace or quote characters: ${DATA_DIR}" >&2
  exit 1
fi

ARCH="$(uname -m)"
case "${ARCH}" in
  x86_64|amd64) ASSET_ARCH="linux-x86_64" ;;
  aarch64|arm64) ASSET_ARCH="linux-aarch64" ;;
  *)
    echo "Unsupported architecture: ${ARCH}" >&2
    exit 1
    ;;
esac

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "${TMP_DIR}"' EXIT

if [[ -n "${WEBCASA_BINARY:-}" ]]; then
  if [[ ! -f "${WEBCASA_BINARY}" ]]; then
    echo "WEBCASA_BINARY does not exist: ${WEBCASA_BINARY}" >&2
    exit 1
  fi
  cp "${WEBCASA_BINARY}" "${TMP_DIR}/webcasa"
  if [[ -n "${WEBCASA_SHA256:-}" ]]; then
    echo "${WEBCASA_SHA256}  ${TMP_DIR}/webcasa" | sha256sum -c -
  fi
else
  VERSION="${WEBCASA_VERSION:-latest}"
  ASSET_NAME="webcasa-${ASSET_ARCH}.tar.gz"
  if [[ "${VERSION}" == "latest" ]]; then
    BASE_URL="https://github.com/${REPO}/releases/latest/download"
  else
    BASE_URL="https://github.com/${REPO}/releases/download/${VERSION}"
  fi
  TARBALL_URL="${BASE_URL}/${ASSET_NAME}"
  SHA_URL="${TARBALL_URL}.sha256"

  echo "Downloading ${TARBALL_URL}..."
  curl -fsSL --retry 3 -o "${TMP_DIR}/${ASSET_NAME}" "${TARBALL_URL}"

  if [[ -n "${WEBCASA_SHA256:-}" ]]; then
    EXPECTED_SHA="${WEBCASA_SHA256}"
  else
    echo "Downloading checksum ${SHA_URL}..."
    curl -fsSL --retry 3 -o "${TMP_DIR}/${ASSET_NAME}.sha256" "${SHA_URL}"
    EXPECTED_SHA="$(awk 'NR==1 {print $1}' "${TMP_DIR}/${ASSET_NAME}.sha256")"
  fi

  if [[ ! "${EXPECTED_SHA}" =~ ^[0-9a-fA-F]{64}$ ]]; then
    echo "Refusing to execute unverified download: invalid or missing SHA-256 checksum." >&2
    exit 1
  fi

  echo "${EXPECTED_SHA}  ${TMP_DIR}/${ASSET_NAME}" | sha256sum -c -
  tar -xzf "${TMP_DIR}/${ASSET_NAME}" -C "${TMP_DIR}" webcasa
fi

if [[ ! -f "${TMP_DIR}/webcasa" ]]; then
  echo "Extracted release archive did not contain 'webcasa' binary." >&2
  exit 1
fi

chmod 0755 "${TMP_DIR}/webcasa"
"${TMP_DIR}/webcasa" --version

mkdir -p "${DATA_DIR}" "${CONFIG_DIR}"
chmod 0750 "${DATA_DIR}" "${CONFIG_DIR}"

if systemctl is-active --quiet webcasa 2>/dev/null; then
  systemctl stop webcasa
fi

install -m 0755 "${TMP_DIR}/webcasa" "${INSTALL_BIN}"

cat > "${SERVICE_FILE}" <<UNIT
# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

[Unit]
Description=Web.Casa 2.0 Control Plane (Embedded Turso + Pingora Proxy)
After=network-online.target docker.service
Wants=network-online.target docker.service

[Service]
Type=simple
Environment=TEMPS_DATA_DIR=${DATA_DIR}
EnvironmentFile=-/etc/webcasa/webcasa.env
ExecStart=${INSTALL_BIN} serve --console-address 0.0.0.0:3000 --address 0.0.0.0:8080 --data-dir ${DATA_DIR}
Restart=on-failure
RestartSec=3
TimeoutStopSec=30
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
UNIT
chmod 0644 "${SERVICE_FILE}"

systemctl daemon-reload
systemctl enable --now webcasa
echo "Web.Casa installed to ${INSTALL_BIN} (data dir: ${DATA_DIR}) and started via systemd (webcasa.service)."
echo "capabilities_url=https://web.casa/docs/capabilities"
