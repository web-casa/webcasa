#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

# Install or upgrade the single-binary Web.Casa 2.0 server on Linux
# (Ubuntu 24.04+ / Debian 13+, x86_64 & aarch64).
#
# Fail-closed integrity contract:
# - Remote downloads ALWAYS require a matching SHA-256 checksum (either provided
#   via WEBCASA_SHA256 or fetched from the release's `<asset>.sha256` file) BEFORE
#   extraction or execution as root.
# - Local binary installs (`WEBCASA_BINARY=/path/to/webcasa`) also verify
#   `WEBCASA_SHA256` when provided.
#
# Usage:
#   WEBCASA_VERSION=v2.0.0-alpha.1 sudo ./scripts/install.sh
#   curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/v2/scripts/install.sh | sudo WEBCASA_VERSION=v2.0.0-alpha.1 bash
#   WEBCASA_PROFILE=control-plane WEBCASA_VERSION=v2.0.0-alpha.1 sudo ./scripts/install.sh
#   WEBCASA_BINARY=/path/to/webcasa sudo ./scripts/install.sh

set -euo pipefail

TMP_DIR=""
BOOTSTRAP_DROPIN_DIR="/run/systemd/system/webcasa.service.d"
BOOTSTRAP_DROPIN_FILE="${BOOTSTRAP_DROPIN_DIR}/10-bootstrap.conf"
GENERATED_PW_FILE=""

cleanup() {
  if [[ -n "${TMP_DIR}" && -d "${TMP_DIR}" ]]; then
    rm -rf "${TMP_DIR}"
  fi
  if [[ -n "${GENERATED_PW_FILE}" && -f "${GENERATED_PW_FILE}" ]]; then
    rm -f "${GENERATED_PW_FILE}"
  fi
  if [[ -f "${BOOTSTRAP_DROPIN_FILE}" ]]; then
    rm -f "${BOOTSTRAP_DROPIN_FILE}"
    rmdir "${BOOTSTRAP_DROPIN_DIR}" 2>/dev/null || true
    systemctl daemon-reload 2>/dev/null || true
  fi
}

trap cleanup EXIT

read_env_value() {
  local file="$1"
  local key="$2"
  if [[ ! -f "${file}" ]]; then
    return 0
  fi
  awk -F= -v k="${key}" '$1 == k { sub(/^[^=]*=/, ""); print; exit }' "${file}"
}

upsert_env_value() {
  local file="$1"
  local key="$2"
  local value="$3"
  local tmp_env
  tmp_env="$(mktemp "${TMP_DIR}/webcasa.env.XXXXXX")"
  if [[ -f "${file}" ]]; then
    awk -F= -v k="${key}" '$1 != k { print }' "${file}" > "${tmp_env}"
  fi
  printf '%s=%s\n' "${key}" "${value}" >> "${tmp_env}"
  install -m 0640 "${tmp_env}" "${file}"
}

extract_unit_flag() {
  local unit="$1"
  local flag="$2"
  if [[ ! -f "${unit}" ]]; then
    return 0
  fi
  awk -v f="${flag}" '
    /^ExecStart=/ {
      for (i = 1; i < NF; i++) {
        if ($i == f) { print $(i + 1); exit }
      }
    }
  ' "${unit}"
}

main() {
  local INSTALL_BIN="/usr/local/bin/webcasa"
  local DATA_DIR="${WEBCASA_DATA_DIR:-/var/lib/webcasa}"
  local CONFIG_DIR="/etc/webcasa"
  local ENV_FILE="${CONFIG_DIR}/webcasa.env"
  local SERVICE_FILE="/etc/systemd/system/webcasa.service"
  local REPO="${WEBCASA_REPO:-web-casa/webcasa}"

  if [[ "${EUID}" -ne 0 ]]; then
    echo "Please run as root (e.g. via sudo)." >&2
    exit 1
  fi

  local missing_cmds=()
  for cmd in curl tar sha256sum systemctl; do
    if ! command -v "${cmd}" >/dev/null 2>&1; then
      missing_cmds+=("${cmd}")
    fi
  done
  if [[ "${#missing_cmds[@]}" -gt 0 ]]; then
    echo "Missing required command(s): ${missing_cmds[*]}" >&2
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

  # Preserve existing serve profile across upgrades unless explicitly overridden.
  local PROFILE="${WEBCASA_PROFILE:-}"
  if [[ -z "${PROFILE}" ]]; then
    PROFILE="$(read_env_value "${ENV_FILE}" "WEBCASA_PROFILE")"
  fi
  if [[ -z "${PROFILE}" ]]; then
    PROFILE="$(extract_unit_flag "${SERVICE_FILE}" "--profile")"
  fi
  if [[ -z "${PROFILE}" ]]; then
    PROFILE="full"
  fi

  case "${PROFILE}" in
    full|control-plane) ;;
    *)
      echo "Unsupported WEBCASA_PROFILE '${PROFILE}' (expected 'full' or 'control-plane')." >&2
      exit 1
      ;;
  esac

  if [[ "${PROFILE}" == "full" ]]; then
    if [[ ! -S /var/run/docker.sock ]] && ! command -v docker >/dev/null 2>&1; then
      echo "Profile 'full' requires a running local Docker daemon (/var/run/docker.sock not found)." >&2
      echo "Install/start Docker first, or re-run with WEBCASA_PROFILE=control-plane for Docker-free SSH management." >&2
      exit 1
    fi
  fi

  # Preserve existing admin console bind address across upgrades; default to loopback on
  # fresh installs so admin credentials are never exposed over plaintext HTTP on public
  # interfaces. Using ADR-051 two-listener mode (`--console-admin-address` + separate
  # `--console-address` for public callbacks/health) ensures Pingora's :8080 fallback
  # never forwards unmatched public requests to `/api/auth/login` or the admin SPA.
  local CONSOLE_ADDRESS="${WEBCASA_CONSOLE_ADDRESS:-}"
  if [[ -z "${CONSOLE_ADDRESS}" ]]; then
    CONSOLE_ADDRESS="$(read_env_value "${ENV_FILE}" "WEBCASA_CONSOLE_ADDRESS")"
  fi
  if [[ -z "${CONSOLE_ADDRESS}" ]]; then
    CONSOLE_ADDRESS="$(extract_unit_flag "${SERVICE_FILE}" "--console-admin-address")"
  fi
  if [[ -z "${CONSOLE_ADDRESS}" ]]; then
    CONSOLE_ADDRESS="$(extract_unit_flag "${SERVICE_FILE}" "--console-address")"
  fi
  if [[ -z "${CONSOLE_ADDRESS}" ]]; then
    CONSOLE_ADDRESS="127.0.0.1:3000"
  fi
  if [[ "${CONSOLE_ADDRESS}" =~ [[:space:]\'\"\\] ]] || [[ ! "${CONSOLE_ADDRESS}" =~ :[0-9]+$ ]]; then
    echo "Invalid WEBCASA_CONSOLE_ADDRESS '${CONSOLE_ADDRESS}' (expected host:port, e.g. 127.0.0.1:3000)." >&2
    exit 1
  fi
  local CONSOLE_PORT="${CONSOLE_ADDRESS##*:}"
  local CONSOLE_HOST="${CONSOLE_ADDRESS%:*}"
  local PROBE_HOST="${CONSOLE_HOST}"
  if [[ -z "${PROBE_HOST}" || "${PROBE_HOST}" == "0.0.0.0" || "${PROBE_HOST}" == "[::]" ]]; then
    PROBE_HOST="127.0.0.1"
  fi

  local PUBLIC_CONSOLE_ADDRESS="${WEBCASA_PUBLIC_CONSOLE_ADDRESS:-}"
  if [[ -z "${PUBLIC_CONSOLE_ADDRESS}" ]]; then
    PUBLIC_CONSOLE_ADDRESS="$(read_env_value "${ENV_FILE}" "WEBCASA_PUBLIC_CONSOLE_ADDRESS")"
  fi
  if [[ -z "${PUBLIC_CONSOLE_ADDRESS}" ]]; then
    local EXISTING_PUBLIC
    EXISTING_PUBLIC="$(extract_unit_flag "${SERVICE_FILE}" "--console-address")"
    if [[ -n "${EXISTING_PUBLIC}" && "${EXISTING_PUBLIC}" != "${CONSOLE_ADDRESS}" ]]; then
      PUBLIC_CONSOLE_ADDRESS="${EXISTING_PUBLIC}"
    fi
  fi
  if [[ -z "${PUBLIC_CONSOLE_ADDRESS}" ]]; then
    local DEFAULT_PUBLIC_PORT=$((CONSOLE_PORT + 1))
    if (( DEFAULT_PUBLIC_PORT > 65535 )); then
      DEFAULT_PUBLIC_PORT=$((CONSOLE_PORT - 1))
    fi
    PUBLIC_CONSOLE_ADDRESS="127.0.0.1:${DEFAULT_PUBLIC_PORT}"
  fi
  if [[ "${PUBLIC_CONSOLE_ADDRESS}" =~ [[:space:]\'\"\\] ]] || [[ ! "${PUBLIC_CONSOLE_ADDRESS}" =~ :[0-9]+$ ]]; then
    echo "Invalid WEBCASA_PUBLIC_CONSOLE_ADDRESS '${PUBLIC_CONSOLE_ADDRESS}' (expected host:port, e.g. 127.0.0.1:3001)." >&2
    exit 1
  fi
  if [[ "${PUBLIC_CONSOLE_ADDRESS}" == "${CONSOLE_ADDRESS}" ]]; then
    echo "WEBCASA_PUBLIC_CONSOLE_ADDRESS must differ from WEBCASA_CONSOLE_ADDRESS (${CONSOLE_ADDRESS})." >&2
    exit 1
  fi
  local PUBLIC_PORT="${PUBLIC_CONSOLE_ADDRESS##*:}"
  local PUBLIC_HOST="${PUBLIC_CONSOLE_ADDRESS%:*}"
  local PUBLIC_PROBE_HOST="${PUBLIC_HOST}"
  if [[ -z "${PUBLIC_PROBE_HOST}" || "${PUBLIC_PROBE_HOST}" == "0.0.0.0" || "${PUBLIC_PROBE_HOST}" == "[::]" ]]; then
    PUBLIC_PROBE_HOST="127.0.0.1"
  fi

  local ARCH ASSET_ARCH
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
    local VERSION="${WEBCASA_VERSION:-latest}"
    local ASSET_NAME="webcasa-${ASSET_ARCH}.tar.gz"
    local BASE_URL TARBALL_URL SHA_URL EXPECTED_SHA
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
  local INSTALLED_VERSION
  INSTALLED_VERSION="$("${TMP_DIR}/webcasa" --version)"
  echo "Verified binary: ${INSTALLED_VERSION}"

  mkdir -p "${DATA_DIR}" "${CONFIG_DIR}"
  chmod 0750 "${DATA_DIR}" "${CONFIG_DIR}"

  # First-boot admin bootstrap for unattended systemd startup on a fresh data directory.
  local BOOTSTRAP_EMAIL=""
  local BOOTSTRAP_PW_FILE=""
  local GENERATED_PW=""
  if [[ ! -f "${DATA_DIR}/data/webcasa.db" ]]; then
    if [[ -n "${TEMPS_ADMIN_EMAIL:-}" || -n "${TEMPS_ADMIN_PASSWORD_FILE:-}" ]]; then
      if [[ -z "${TEMPS_ADMIN_EMAIL:-}" || -z "${TEMPS_ADMIN_PASSWORD_FILE:-}" ]]; then
        echo "TEMPS_ADMIN_EMAIL and TEMPS_ADMIN_PASSWORD_FILE must be set together for fresh installs." >&2
        exit 1
      fi
      if [[ ! -r "${TEMPS_ADMIN_PASSWORD_FILE}" ]]; then
        echo "TEMPS_ADMIN_PASSWORD_FILE is not readable: ${TEMPS_ADMIN_PASSWORD_FILE}" >&2
        exit 1
      fi
      BOOTSTRAP_EMAIL="${TEMPS_ADMIN_EMAIL}"
      BOOTSTRAP_PW_FILE="${TEMPS_ADMIN_PASSWORD_FILE}"
    else
      BOOTSTRAP_EMAIL="${WEBCASA_ADMIN_EMAIL:-admin@webcasa.local}"
      GENERATED_PW_FILE="${CONFIG_DIR}/.bootstrap-admin-password"
      local RAND_HEX
      RAND_HEX="$(od -An -N12 -tx1 /dev/urandom | tr -d ' \n')"
      GENERATED_PW="Wc!${RAND_HEX}aA1"
      (umask 077 && printf '%s\n' "${GENERATED_PW}" > "${GENERATED_PW_FILE}")
      BOOTSTRAP_PW_FILE="${GENERATED_PW_FILE}"
    fi
  fi

  if systemctl is-active --quiet webcasa 2>/dev/null; then
    systemctl stop webcasa
  fi

  install -m 0755 "${TMP_DIR}/webcasa" "${INSTALL_BIN}"

  upsert_env_value "${ENV_FILE}" "WEBCASA_PROFILE" "${PROFILE}"
  upsert_env_value "${ENV_FILE}" "WEBCASA_CONSOLE_ADDRESS" "${CONSOLE_ADDRESS}"
  upsert_env_value "${ENV_FILE}" "WEBCASA_PUBLIC_CONSOLE_ADDRESS" "${PUBLIC_CONSOLE_ADDRESS}"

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
EnvironmentFile=-${ENV_FILE}
ExecStart=${INSTALL_BIN} serve --profile ${PROFILE} --console-admin-address ${CONSOLE_ADDRESS} --console-address ${PUBLIC_CONSOLE_ADDRESS} --address 0.0.0.0:8080 --data-dir ${DATA_DIR}
Restart=on-failure
RestartSec=3
TimeoutStopSec=30
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
UNIT
  chmod 0644 "${SERVICE_FILE}"

  if [[ -n "${BOOTSTRAP_EMAIL}" && -n "${BOOTSTRAP_PW_FILE}" ]]; then
    mkdir -p "${BOOTSTRAP_DROPIN_DIR}"
    cat > "${BOOTSTRAP_DROPIN_FILE}" <<DROPIN
[Service]
Environment="TEMPS_ADMIN_EMAIL=${BOOTSTRAP_EMAIL}"
Environment="TEMPS_ADMIN_PASSWORD_FILE=${BOOTSTRAP_PW_FILE}"
DROPIN
    chmod 0600 "${BOOTSTRAP_DROPIN_FILE}"
  fi

  systemctl daemon-reload
  systemctl enable --now webcasa

  local READY=0
  for _ in $(seq 1 30); do
    if curl -fsS --max-time 2 "http://${PUBLIC_PROBE_HOST}:${PUBLIC_PORT}/readyz" >/dev/null 2>&1 \
      && curl -fsS --max-time 2 "http://${PROBE_HOST}:${CONSOLE_PORT}/" >/dev/null 2>&1; then
      READY=1
      break
    fi
    sleep 1
  done

  if [[ "${READY}" -ne 1 ]]; then
    echo "Service webcasa.service failed to become ready (public http://${PUBLIC_PROBE_HOST}:${PUBLIC_PORT}/readyz, admin http://${PROBE_HOST}:${CONSOLE_PORT}/) within 30s." >&2
    systemctl --no-pager status webcasa >&2 || true
    journalctl -u webcasa -n 30 --no-pager >&2 || true
    exit 1
  fi

  echo "Web.Casa installed to ${INSTALL_BIN} (profile: ${PROFILE}, data dir: ${DATA_DIR})."
  echo "Service webcasa.service is active and ready (admin: http://${PROBE_HOST}:${CONSOLE_PORT}, public health: http://${PUBLIC_PROBE_HOST}:${PUBLIC_PORT}/readyz)"
  if [[ -n "${GENERATED_PW}" ]]; then
    echo "Initial admin created (change immediately after first sign-in):"
    echo "  Email:    ${BOOTSTRAP_EMAIL}"
    echo "  Password: ${GENERATED_PW}"
  fi
  echo "Console access (loopback-safe via SSH tunnel): ssh -L ${CONSOLE_PORT}:127.0.0.1:${CONSOLE_PORT} root@<server-ip>"
  echo "capabilities_url=https://web.casa/docs/capabilities"
}

main "$@"
