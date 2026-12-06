#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

# Install or upgrade the single-binary Web.Casa 2.0 server on Linux.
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
else
  VERSION="${WEBCASA_VERSION:-latest}"
  if [[ "${VERSION}" == "latest" ]]; then
    URL="https://github.com/${REPO}/releases/latest/download/webcasa-${ASSET_ARCH}"
  else
    URL="https://github.com/${REPO}/releases/download/${VERSION}/webcasa-${ASSET_ARCH}"
  fi
  echo "Downloading ${URL}..."
  curl -fsSL --retry 3 -o "${TMP_DIR}/webcasa" "${URL}"
fi

chmod 0755 "${TMP_DIR}/webcasa"
"${TMP_DIR}/webcasa" --version

mkdir -p "${DATA_DIR}" "${CONFIG_DIR}"
chmod 0750 "${DATA_DIR}" "${CONFIG_DIR}"

if systemctl is-active --quiet webcasa 2>/dev/null; then
  systemctl stop webcasa
fi

install -m 0755 "${TMP_DIR}/webcasa" "${INSTALL_BIN}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [[ -f "${SCRIPT_DIR}/../deploy/webcasa.service" ]]; then
  install -m 0644 "${SCRIPT_DIR}/../deploy/webcasa.service" "${SERVICE_FILE}"
elif [[ ! -f "${SERVICE_FILE}" ]]; then
  cat > "${SERVICE_FILE}" <<'UNIT'
[Unit]
Description=Web.Casa 2.0 Control Plane (Embedded Turso + Pingora Proxy)
After=network-online.target docker.service
Wants=network-online.target docker.service

[Service]
Type=simple
Environment=TEMPS_DATA_DIR=/var/lib/webcasa
EnvironmentFile=-/etc/webcasa/webcasa.env
ExecStart=/usr/local/bin/webcasa serve --console-address 0.0.0.0:3000 --address 0.0.0.0:8080 --data-dir /var/lib/webcasa
Restart=on-failure
RestartSec=3
TimeoutStopSec=30
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
UNIT
fi

systemctl daemon-reload
systemctl enable --now webcasa
echo "Web.Casa installed to ${INSTALL_BIN} and started via systemd (webcasa.service)."
echo "capabilities_url=https://web.casa/docs/capabilities"
