#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

# Install or upgrade the single-binary Web.Casa 2.0 server on Linux
# (Ubuntu 24.04+ / Debian 13+ / Rocky Linux 10+, x86_64 & aarch64).
#
# Fail-closed integrity contract:
# - Remote downloads ALWAYS require a matching SHA-256 checksum (either provided
#   via WEBCASA_SHA256 or fetched from the release's `<asset>.sha256` file) BEFORE
#   extraction or execution as root.
# - Local binary installs (`WEBCASA_BINARY=/path/to/webcasa`) also verify
#   `WEBCASA_SHA256` when provided.
#
# Usage:
#   WEBCASA_VERSION=v2.0.0-rc.10 sudo ./scripts/install.sh
#   curl -fsSL https://raw.githubusercontent.com/web-casa/webcasa/v2/scripts/install.sh | sudo WEBCASA_VERSION=v2.0.0-rc.10 bash
#   WEBCASA_PROFILE=control-plane WEBCASA_VERSION=v2.0.0-rc.10 sudo ./scripts/install.sh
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
  local env_tmp_dir="${TMP_DIR:-/tmp}"
  local tmp_env
  tmp_env="$(mktemp "${env_tmp_dir}/webcasa.env.XXXXXX")"
  if [[ -f "${file}" ]]; then
    awk -F= -v k="${key}" '$1 != k { print }' "${file}" > "${tmp_env}"
  fi
  printf '%s=%s\n' "${key}" "${value}" >> "${tmp_env}"
  install -m 0640 "${tmp_env}" "${file}"
  rm -f "${tmp_env}"
}

remove_env_key() {
  local file="$1"
  local key="$2"
  if [[ ! -f "${file}" ]]; then
    return 0
  fi
  local env_tmp_dir="${TMP_DIR:-/tmp}"
  local tmp_env
  tmp_env="$(mktemp "${env_tmp_dir}/webcasa.env.XXXXXX")"
  awk -F= -v k="${key}" '$1 != k { print }' "${file}" > "${tmp_env}"
  install -m 0640 "${tmp_env}" "${file}"
  rm -f "${tmp_env}"
}

persist_tls_listener_env() {
  local file="$1"
  local tls_addr="$2"
  if [[ -n "${tls_addr}" ]]; then
    upsert_env_value "${file}" "WEBCASA_TLS_ADDRESS" "${tls_addr}"
    remove_env_key "${file}" "WEBCASA_INSTALL_TLS_DISABLED"
  else
    remove_env_key "${file}" "WEBCASA_TLS_ADDRESS"
    upsert_env_value "${file}" "WEBCASA_INSTALL_TLS_DISABLED" "1"
  fi
}

extract_exec_start_binary() {
  local unit="$1"
  if [[ ! -f "${unit}" ]]; then
    return 0
  fi
  awk '
    /^ExecStart=/ {
      val = substr($0, length("ExecStart=") + 1)
      sub(/^[[:space:]]+/, "", val)
      while (val ~ /^[-@+!:]/) {
        val = substr(val, 2)
      }
      split(val, parts, /[[:space:]]+/)
      print parts[1]
      exit
    }
  ' "${unit}"
}

extract_unit_flag() {
  local unit="$1"
  local flag="$2"
  if [[ ! -f "${unit}" ]]; then
    return 0
  fi
  awk -v f="${flag}" '
    /^ExecStart=/ {
      prefix = f "="
      for (i = 1; i <= NF; i++) {
        if ($i == f && i < NF) { print $(i + 1); exit }
        if (index($i, prefix) == 1) {
          print substr($i, length(prefix) + 1)
          exit
        }
      }
    }
  ' "${unit}"
}

extract_extra_unit_env_lines() {
  local unit="$1"
  if [[ ! -f "${unit}" ]]; then
    return 0
  fi
  awk '
    /^Environment=/ {
      val = substr($0, length("Environment=") + 1)
      if (val ~ /^"?TEMPS_DATA_DIR=/) next
      print
    }
  ' "${unit}"
}

extract_extra_unit_service_lines() {
  local unit="$1"
  local env_file="${2:-/etc/webcasa/webcasa.env}"
  if [[ ! -f "${unit}" ]]; then
    return 0
  fi
  awk -v ef="${env_file}" '
    /^\[.*\]$/ {
      in_service = ($0 == "[Service]")
      next
    }
    !in_service { next }
    /^[[:space:]]*($|#|;)/ { next }
    /^Type=/ { next }
    /^Environment="?TEMPS_DATA_DIR=/ { next }
    /^EnvironmentFile=/ {
      val = substr($0, length("EnvironmentFile=") + 1)
      if (val == ef || val == "-" ef) next
      print
      next
    }
    /^ExecStart=/ { next }
    /^Restart=/ { next }
    /^RestartSec=/ { next }
    /^TimeoutStopSec=/ { next }
    /^LimitNOFILE=/ { next }
    /^AmbientCapabilities=CAP_NET_BIND_SERVICE[[:space:]]*$/ { next }
    /^CapabilityBoundingSet=CAP_NET_BIND_SERVICE[[:space:]]*$/ { next }
    { print }
  ' "${unit}"
}

extract_extra_exec_args() {
  local unit="$1"
  if [[ ! -f "${unit}" ]]; then
    return 0
  fi
  awk '
    function is_managed(tok) {
      return tok == "--profile" ||
             tok == "--console-admin-address" ||
             tok == "--console-address" ||
             tok == "--address" ||
             tok == "--tls-address" ||
             tok == "--data-dir"
    }
    function is_managed_eq(tok) {
      return index(tok, "--profile=") == 1 ||
             index(tok, "--console-admin-address=") == 1 ||
             index(tok, "--console-address=") == 1 ||
             index(tok, "--address=") == 1 ||
             index(tok, "--tls-address=") == 1 ||
             index(tok, "--data-dir=") == 1
    }
    /^ExecStart=/ {
      out = ""
      start = 2
      if (NF >= 2 && $2 == "serve") {
        start = 3
      }
      for (i = start; i <= NF; i++) {
        tok = $i
        if (is_managed(tok)) {
          i++
          continue
        }
        if (is_managed_eq(tok)) {
          continue
        }
        out = (out == "" ? tok : out " " tok)
      }
      print out
      exit
    }
  ' "${unit}"
}

unit_has_custom_directives() {
  local unit="$1"
  local env_file="${2:-/etc/webcasa/webcasa.env}"
  if [[ ! -f "${unit}" ]]; then
    return 1
  fi
  local extra_service extra_args
  extra_service="$(extract_extra_unit_service_lines "${unit}" "${env_file}")"
  extra_args="$(extract_extra_exec_args "${unit}")"
  if [[ -n "${extra_service}" || -n "${extra_args}" ]]; then
    return 0
  fi
  awk -v ef="${env_file}" '
    /^[[:space:]]*($|#|;)/ { next }
    /^\[(Unit|Service|Install)\]$/ { next }
    /^Description=/ { next }
    /^After=/ { next }
    /^Wants=/ { next }
    /^Type=/ { next }
    /^Environment="?TEMPS_DATA_DIR=/ { next }
    /^EnvironmentFile=/ {
      val = substr($0, length("EnvironmentFile=") + 1)
      if (val == ef || val == "-" ef) next
      found = 1; exit 0
    }
    /^ExecStart=/ { next }
    /^Restart=/ { next }
    /^RestartSec=/ { next }
    /^TimeoutStopSec=/ { next }
    /^LimitNOFILE=/ { next }
    /^AmbientCapabilities=CAP_NET_BIND_SERVICE[[:space:]]*$/ { next }
    /^CapabilityBoundingSet=CAP_NET_BIND_SERVICE[[:space:]]*$/ { next }
    /^WantedBy=/ { next }
    { found = 1; exit 0 }
    END { exit (found ? 0 : 1) }
  ' "${unit}"
}

should_preserve_existing_unit() {
  local service_file="$1"
  local install_bin="$2"
  local has_explicit_override="$3"
  if [[ ! -f "${service_file}" ]]; then
    return 1
  fi
  if [[ "${has_explicit_override}" == "1" ]]; then
    return 1
  fi
  local exec_bin
  exec_bin="$(extract_exec_start_binary "${service_file}")"
  if [[ "${exec_bin}" == "${install_bin}" ]]; then
    return 0
  fi
  return 1
}

is_truthy_flag() {
  local lower
  lower="$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')"
  case "${lower}" in
    1|true|yes|on) return 0 ;;
    *) return 1 ;;
  esac
}

is_tls_disabled_value() {
  local lower
  lower="$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')"
  case "${lower}" in
    disabled|none|off) return 0 ;;
    *) return 1 ;;
  esac
}

is_privileged_port_address() {
  local value="$1"
  if [[ -z "${value}" || "${value}" != *:* ]]; then
    return 1
  fi
  local port="${value##*:}"
  if [[ ! "${port}" =~ ^[1-9][0-9]{0,4}$ ]]; then
    return 1
  fi
  (( 10#${port} < 1024 ))
}

proc_net_tcp_port_in_use() {
  local port="$1"
  shift
  if [[ ! "${port}" =~ ^[1-9][0-9]{0,4}$ ]] || (( 10#${port} > 65535 )); then
    return 2
  fi
  local target_hex
  target_hex="$(printf '%04X' "$((10#${port}))")"
  local files=("$@")
  if [[ "${#files[@]}" -eq 0 ]]; then
    files=("/proc/net/tcp" "/proc/net/tcp6")
  fi
  local read_any=0
  local file
  for file in "${files[@]}"; do
    if [[ ! -r "${file}" ]]; then
      continue
    fi
    read_any=1
    if awk -v target="${target_hex}" '
      NR > 1 && $4 == "0A" {
        addr = $2
        sub(/.*:/, "", addr)
        if (toupper(addr) == target) {
          found = 1
          exit 0
        }
      }
      END { exit (found ? 0 : 1) }
    ' "${file}"; then
      return 0
    fi
  done
  if [[ "${read_any}" -eq 1 ]]; then
    return 1
  fi
  return 2
}

port_is_in_use() {
  local port="$1"
  if [[ ! "${port}" =~ ^[1-9][0-9]{0,4}$ ]] || (( 10#${port} > 65535 )); then
    echo "Invalid port '${port}' for port_is_in_use." >&2
    return 2
  fi

  local out
  if command -v ss >/dev/null 2>&1; then
    if out="$(ss -H -ltn 2>/dev/null)"; then
      if printf '%s\n' "${out}" | awk -v p="${port}" '
        {
          addr = $4
          sub(/.*:/, "", addr)
          if (addr == p) { found = 1; exit 0 }
        }
        END { exit (found ? 0 : 1) }
      '; then
        return 0
      fi
      return 1
    fi
  fi

  if command -v netstat >/dev/null 2>&1; then
    if out="$(netstat -ltn 2>/dev/null)"; then
      if printf '%s\n' "${out}" | awk -v p="${port}" '
        /^tcp/ && ($6 == "LISTEN" || $NF == "LISTEN") {
          addr = $4
          sub(/.*:/, "", addr)
          if (addr == p) { found = 1; exit 0 }
        }
        END { exit (found ? 0 : 1) }
      '; then
        return 0
      fi
      return 1
    fi
  fi

  if command -v lsof >/dev/null 2>&1; then
    local lsof_rc=0
    local lsof_err_file
    lsof_err_file="$(mktemp)"
    out="$(lsof -nP -iTCP:"${port}" -sTCP:LISTEN 2>"${lsof_err_file}")" || lsof_rc=$?
    local lsof_err
    lsof_err="$(cat "${lsof_err_file}")"
    rm -f "${lsof_err_file}"
    if [[ "${lsof_rc}" -eq 0 && -n "${out}" ]]; then
      return 0
    fi
    if [[ "${lsof_rc}" -eq 1 && -z "${lsof_err}" ]]; then
      return 1
    fi
  fi

  proc_net_tcp_port_in_use "${port}"
}

resolve_proxy_listeners() {
  local service_file="$1"
  local env_file="$2"
  local http_override="$3"
  local tls_override="$4"
  local port80_busy="${5:-}"
  local port443_busy="${6:-}"

  local http_addr=""
  local tls_addr=""
  local has_http=0
  local has_tls=0
  local has_explicit=0

  if [[ -n "${http_override}" ]]; then
    http_addr="${http_override}"
    has_http=1
    has_explicit=1
  else
    local env_http unit_http
    env_http="$(read_env_value "${env_file}" "WEBCASA_HTTP_ADDRESS")"
    if [[ -n "${env_http}" ]]; then
      http_addr="${env_http}"
      has_http=1
      has_explicit=1
    else
      unit_http="$(extract_unit_flag "${service_file}" "--address")"
      if [[ -n "${unit_http}" ]]; then
        http_addr="${unit_http}"
        has_http=1
      fi
    fi
  fi

  if [[ -n "${tls_override}" ]]; then
    has_tls=1
    has_explicit=1
    if is_tls_disabled_value "${tls_override}"; then
      tls_addr=""
    else
      tls_addr="${tls_override}"
    fi
  else
    local env_tls env_tls_disabled unit_tls
    env_tls="$(read_env_value "${env_file}" "WEBCASA_TLS_ADDRESS")"
    env_tls_disabled="$(read_env_value "${env_file}" "WEBCASA_INSTALL_TLS_DISABLED")"
    if [[ -n "${env_tls}" ]]; then
      has_tls=1
      has_explicit=1
      if is_tls_disabled_value "${env_tls}"; then
        tls_addr=""
      else
        tls_addr="${env_tls}"
      fi
    elif is_truthy_flag "${env_tls_disabled}"; then
      has_tls=1
      has_explicit=1
      tls_addr=""
    else
      unit_tls="$(extract_unit_flag "${service_file}" "--tls-address")"
      if [[ -n "${unit_tls}" ]]; then
        if is_tls_disabled_value "${unit_tls}"; then
          tls_addr=""
        else
          tls_addr="${unit_tls}"
        fi
        has_tls=1
      fi
    fi
  fi

  local mode=""
  local busy_ports=""
  if [[ "${has_http}" -eq 1 || "${has_tls}" -eq 1 ]]; then
    if [[ "${has_http}" -eq 0 ]]; then
      http_addr="0.0.0.0:8080"
    fi
    if [[ "${has_explicit}" -eq 1 ]]; then
      mode="explicit"
    else
      mode="preserved"
    fi
  elif [[ -f "${service_file}" ]]; then
    http_addr="0.0.0.0:8080"
    tls_addr=""
    mode="upgrade_default"
  else
    local p80=0 p443=0
    if [[ -n "${port80_busy}" ]]; then
      p80="${port80_busy}"
    elif port_is_in_use 80; then
      p80=1
    else
      local rc=$?
      if [[ "${rc}" -eq 2 ]]; then
        p80=1
      fi
    fi
    if [[ -n "${port443_busy}" ]]; then
      p443="${port443_busy}"
    elif port_is_in_use 443; then
      p443=1
    else
      local rc=$?
      if [[ "${rc}" -eq 2 ]]; then
        p443=1
      fi
    fi

    if [[ "${p80}" -eq 0 && "${p443}" -eq 0 ]]; then
      http_addr="0.0.0.0:80"
      tls_addr="0.0.0.0:443"
      mode="auto_tls"
    else
      http_addr="0.0.0.0:8080"
      tls_addr=""
      mode="fallback"
      if [[ "${p80}" -ne 0 && "${p443}" -ne 0 ]]; then
        busy_ports="80, 443"
      elif [[ "${p80}" -ne 0 ]]; then
        busy_ports="80"
      else
        busy_ports="443"
      fi
    fi
  fi

  printf '%s\n%s\n%s\n%s\n' "${http_addr}" "${tls_addr}" "${mode}" "${busy_ports}"
}

validate_host_port() {
  local name="$1"
  local value="$2"
  if [[ "${value}" =~ [[:cntrl:][:space:]\'\"\\] ]] || [[ "${value}" != *:* ]]; then
    echo "Invalid ${name} '${value}' (expected host:port, e.g. 127.0.0.1:3000 or [::1]:3000)." >&2
    exit 1
  fi
  local host="${value%:*}"
  local port="${value##*:}"
  # Restrict to 1-5 decimal digits without leading zeroes so Bash arithmetic cannot overflow.
  if [[ ! "${port}" =~ ^[1-9][0-9]{0,4}$ ]] || (( 10#${port} > 65535 )); then
    echo "Invalid ${name} '${value}': port '${port}' must be a decimal integer between 1 and 65535." >&2
    exit 1
  fi
  if [[ -z "${host}" ]]; then
    echo "Invalid ${name} '${value}': missing bind host (e.g. 127.0.0.1:${port})." >&2
    exit 1
  fi
  if [[ "${host}" == \[*\] ]]; then
    local inner="${host#[}"
    inner="${inner%]}"
    if [[ -z "${inner}" || "${inner}" != *:* || ! "${inner}" =~ ^[0-9a-fA-F:.]+$ ]]; then
      echo "Invalid ${name} '${value}': malformed bracketed IPv6 host '${host}'." >&2
      exit 1
    fi
  elif [[ "${host}" == *:* || "${host}" == *\[* || "${host}" == *\]* ]]; then
    echo "Invalid ${name} '${value}': IPv6 hosts must be enclosed in brackets (e.g. [::1]:${port})." >&2
    exit 1
  elif [[ ! "${host}" =~ ^[A-Za-z0-9.-]+$ ]]; then
    echo "Invalid ${name} '${value}': unsupported characters in host '${host}'." >&2
    exit 1
  fi
}

validate_systemd_env_value() {
  local name="$1"
  local value="$2"
  if [[ "${value}" =~ [[:cntrl:]] || "${value}" == *'"'* || "${value}" == *'\'* ]]; then
    echo "Invalid ${name}: must not contain control characters, quotes, or backslashes." >&2
    exit 1
  fi
}

# systemd expands `%` specifiers inside Environment= directives; double literal `%` signs.
escape_systemd_env_value() {
  local value="$1"
  printf '%s' "${value//%/%%}"
}

kernel_has_xt_addrtype() {
  local mod_dir="$1"
  if [[ -e "${mod_dir}/kernel/net/netfilter/xt_addrtype.ko" ]] \
    || [[ -e "${mod_dir}/kernel/net/netfilter/xt_addrtype.ko.xz" ]] \
    || [[ -e "${mod_dir}/kernel/net/netfilter/xt_addrtype.ko.zst" ]]; then
    return 0
  fi
  if [[ -r "${mod_dir}/modules.builtin" ]] \
    && grep -Eq '(^|/)xt_addrtype\.ko$' "${mod_dir}/modules.builtin"; then
    return 0
  fi
  return 1
}

diagnose_missing_docker_socket() {
  local has_docker="$1"
  local modules_root="${2:-/lib/modules}"
  local running_kernel="${3:-$(uname -r)}"

  echo "Profile 'full' requires a running local Docker daemon (/var/run/docker.sock not found)." >&2
  if [[ "${has_docker}" != "1" ]]; then
    echo "Install and start Docker first, or re-run with WEBCASA_PROFILE=control-plane for Docker-free SSH management." >&2
    return 0
  fi

  local running_dir="${modules_root}/${running_kernel}"
  local newer_with_mod=()
  if [[ -d "${running_dir}" ]] && ! kernel_has_xt_addrtype "${running_dir}"; then
    local candidate_dir candidate_name
    for candidate_dir in "${modules_root}"/*; do
      [[ -d "${candidate_dir}" ]] || continue
      candidate_name="$(basename "${candidate_dir}")"
      [[ "${candidate_name}" != "${running_kernel}" ]] || continue
      # Only suggest rebooting when the candidate kernel sorts strictly newer than
      # running_kernel AND actually provides xt_addrtype.
      if [[ "$(printf '%s\n%s\n' "${running_kernel}" "${candidate_name}" | sort -V | tail -n1)" == "${candidate_name}" ]] \
        && kernel_has_xt_addrtype "${candidate_dir}"; then
        newer_with_mod+=("${candidate_name}")
      fi
    done
  fi

  if [[ "${#newer_with_mod[@]}" -gt 0 ]]; then
    echo "Hint: running kernel '${running_kernel}' lacks xt_addrtype while newer installed kernel(s) (${newer_with_mod[*]}) provide it (common on Rocky/RHEL after installing docker-ce). Reboot into the newer kernel and run 'systemctl enable --now docker'." >&2
  else
    echo "Docker is installed, but /var/run/docker.sock is not active. Check 'systemctl status docker' or start it with: systemctl enable --now docker" >&2
  fi
  echo "Alternatively, re-run with WEBCASA_PROFILE=control-plane for Docker-free SSH management." >&2
}

render_systemd_unit() {
  local install_bin="$1"
  local profile="$2"
  local console_address="$3"
  local public_console_address="$4"
  local data_dir="$5"
  local env_file="$6"
  local http_address="${7:-0.0.0.0:8080}"
  local tls_address="${8:-}"
  local extra_service_lines="${9:-}"
  local extra_exec_args="${10:-}"

  local unit_deps="network-online.target"
  if [[ "${profile}" == "full" ]]; then
    unit_deps="network-online.target docker.service"
  fi

  local exec_start="${install_bin} serve --profile ${profile} --console-admin-address ${console_address} --console-address ${public_console_address} --address ${http_address}"
  if [[ -n "${tls_address}" ]]; then
    exec_start="${exec_start} --tls-address ${tls_address}"
  fi
  exec_start="${exec_start} --data-dir ${data_dir}"
  if [[ -n "${extra_exec_args}" ]]; then
    exec_start="${exec_start} ${extra_exec_args}"
  fi

  cat <<UNIT
# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

[Unit]
Description=Web.Casa 2.0 Control Plane (Embedded Turso + Pingora Proxy)
After=${unit_deps}
Wants=${unit_deps}

[Service]
Type=simple
Environment=TEMPS_DATA_DIR=${data_dir}
EnvironmentFile=-${env_file}
UNIT
  if [[ -n "${extra_service_lines}" ]]; then
    printf '%s\n' "${extra_service_lines}"
  fi
  if is_privileged_port_address "${http_address}" || is_privileged_port_address "${tls_address}"; then
    if ! printf '%s\n' "${extra_service_lines}" | grep -q '^AmbientCapabilities='; then
      echo "AmbientCapabilities=CAP_NET_BIND_SERVICE"
    fi
    if ! printf '%s\n' "${extra_service_lines}" | grep -q '^CapabilityBoundingSet='; then
      echo "CapabilityBoundingSet=CAP_NET_BIND_SERVICE"
    fi
  fi
  cat <<UNIT_TAIL
ExecStart=${exec_start}
Restart=on-failure
RestartSec=3
TimeoutStopSec=30
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
UNIT_TAIL
}

update_systemd_unit() {
  local service_file="$1"
  local install_bin="$2"
  local has_explicit_override="$3"
  local profile="$4"
  local console_address="$5"
  local public_console_address="$6"
  local data_dir="$7"
  local env_file="$8"
  local http_address="$9"
  local tls_address="${10}"
  local tmp_dir="${11}"

  if should_preserve_existing_unit "${service_file}" "${install_bin}" "${has_explicit_override}"; then
    printf 'preserved\n\n'
    return 0
  fi

  local extra_service_lines=""
  local extra_exec_args=""
  if [[ -f "${service_file}" ]]; then
    extra_service_lines="$(extract_extra_unit_service_lines "${service_file}" "${env_file}")"
    extra_exec_args="$(extract_extra_exec_args "${service_file}")"
  fi

  local rendered_unit_file
  rendered_unit_file="$(mktemp "${tmp_dir}/webcasa.service.XXXXXX")"
  render_systemd_unit \
    "${install_bin}" \
    "${profile}" \
    "${console_address}" \
    "${public_console_address}" \
    "${data_dir}" \
    "${env_file}" \
    "${http_address}" \
    "${tls_address}" \
    "${extra_service_lines}" \
    "${extra_exec_args}" > "${rendered_unit_file}"

  local unit_backup_file=""
  if [[ -f "${service_file}" ]] && ! cmp -s "${service_file}" "${rendered_unit_file}"; then
    unit_backup_file="${service_file}.bak.$(date +%Y%m%d%H%M%S)"
    if [[ -e "${unit_backup_file}" ]]; then
      unit_backup_file="${unit_backup_file}.$$"
    fi
    cp -a "${service_file}" "${unit_backup_file}"
  fi

  install -m 0644 "${rendered_unit_file}" "${service_file}"
  rm -f "${rendered_unit_file}"
  if [[ -n "${unit_backup_file}" ]]; then
    printf 'updated\n%s\n' "${unit_backup_file}"
  else
    printf 'written\n\n'
  fi
}

render_bootstrap_dropin() {
  local email="$1"
  local pw_file="$2"
  local escaped_email escaped_pw_file
  escaped_email="$(escape_systemd_env_value "${email}")"
  escaped_pw_file="$(escape_systemd_env_value "${pw_file}")"
  cat <<DROPIN
[Service]
Environment="TEMPS_ADMIN_EMAIL=${escaped_email}"
Environment="TEMPS_ADMIN_PASSWORD_FILE=${escaped_pw_file}"
DROPIN
}

main() {
  local INSTALL_BIN="/usr/local/bin/webcasa"
  local CONFIG_DIR="/etc/webcasa"
  local ENV_FILE="${CONFIG_DIR}/webcasa.env"
  local SERVICE_FILE="/etc/systemd/system/webcasa.service"
  local REPO="${WEBCASA_REPO:-web-casa/webcasa}"

  local DATA_DIR="${WEBCASA_DATA_DIR:-}"
  if [[ -z "${DATA_DIR}" ]]; then
    DATA_DIR="$(read_env_value "${ENV_FILE}" "WEBCASA_DATA_DIR")"
  fi
  if [[ -z "${DATA_DIR}" ]]; then
    DATA_DIR="$(extract_unit_flag "${SERVICE_FILE}" "--data-dir")"
  fi
  if [[ -z "${DATA_DIR}" ]]; then
    DATA_DIR="/var/lib/webcasa"
  fi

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
    if [[ ! -S /var/run/docker.sock ]]; then
      local HAS_DOCKER=0
      if command -v docker >/dev/null 2>&1; then
        HAS_DOCKER=1
      fi
      diagnose_missing_docker_socket "${HAS_DOCKER}"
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
  validate_host_port "WEBCASA_CONSOLE_ADDRESS" "${CONSOLE_ADDRESS}"
  local CONSOLE_PORT="$((10#${CONSOLE_ADDRESS##*:}))"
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
  validate_host_port "WEBCASA_PUBLIC_CONSOLE_ADDRESS" "${PUBLIC_CONSOLE_ADDRESS}"
  if [[ "${PUBLIC_CONSOLE_ADDRESS}" == "${CONSOLE_ADDRESS}" ]]; then
    echo "WEBCASA_PUBLIC_CONSOLE_ADDRESS must differ from WEBCASA_CONSOLE_ADDRESS (${CONSOLE_ADDRESS})." >&2
    exit 1
  fi
  local PUBLIC_PORT="$((10#${PUBLIC_CONSOLE_ADDRESS##*:}))"
  local PUBLIC_HOST="${PUBLIC_CONSOLE_ADDRESS%:*}"
  local PUBLIC_PROBE_HOST="${PUBLIC_HOST}"
  if [[ -z "${PUBLIC_PROBE_HOST}" || "${PUBLIC_PROBE_HOST}" == "0.0.0.0" || "${PUBLIC_PROBE_HOST}" == "[::]" ]]; then
    PUBLIC_PROBE_HOST="127.0.0.1"
  fi

  local LISTENER_INFO=()
  while IFS= read -r line; do
    LISTENER_INFO+=("${line}")
  done < <(resolve_proxy_listeners \
    "${SERVICE_FILE}" \
    "${ENV_FILE}" \
    "${WEBCASA_HTTP_ADDRESS:-}" \
    "${WEBCASA_TLS_ADDRESS:-}")
  local HTTP_ADDRESS="${LISTENER_INFO[0]}"
  local TLS_ADDRESS="${LISTENER_INFO[1]:-}"
  local LISTENER_MODE="${LISTENER_INFO[2]}"
  local BUSY_PORTS="${LISTENER_INFO[3]:-}"

  validate_host_port "WEBCASA_HTTP_ADDRESS" "${HTTP_ADDRESS}"
  if [[ -n "${TLS_ADDRESS}" ]]; then
    validate_host_port "WEBCASA_TLS_ADDRESS" "${TLS_ADDRESS}"
    if [[ "${TLS_ADDRESS}" == "${HTTP_ADDRESS}" ]]; then
      echo "WEBCASA_TLS_ADDRESS must differ from WEBCASA_HTTP_ADDRESS (${HTTP_ADDRESS})." >&2
      exit 1
    fi
  fi
  local HTTP_PORT="$((10#${HTTP_ADDRESS##*:}))"

  local HAS_EXPLICIT_UNIT_OVERRIDE=0
  if [[ -n "${WEBCASA_PROFILE:-}" \
    || -n "${WEBCASA_HTTP_ADDRESS:-}" \
    || -n "${WEBCASA_TLS_ADDRESS:-}" \
    || -n "${WEBCASA_CONSOLE_ADDRESS:-}" \
    || -n "${WEBCASA_PUBLIC_CONSOLE_ADDRESS:-}" \
    || -n "${WEBCASA_DATA_DIR:-}" \
    || ( -n "${WEBCASA_REWRITE_UNIT:-}" && "${WEBCASA_REWRITE_UNIT}" != "0" && "${WEBCASA_REWRITE_UNIT}" != "false" ) ]]; then
    HAS_EXPLICIT_UNIT_OVERRIDE=1
  fi

  local HAD_CUSTOM_UNIT=0
  if [[ -f "${SERVICE_FILE}" ]]; then
    if unit_has_custom_directives "${SERVICE_FILE}" "${ENV_FILE}"; then
      HAD_CUSTOM_UNIT=1
    fi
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
      validate_systemd_env_value "TEMPS_ADMIN_EMAIL" "${BOOTSTRAP_EMAIL}"
      validate_systemd_env_value "TEMPS_ADMIN_PASSWORD_FILE" "${BOOTSTRAP_PW_FILE}"
    else
      BOOTSTRAP_EMAIL="${WEBCASA_ADMIN_EMAIL:-admin@webcasa.local}"
      validate_systemd_env_value "WEBCASA_ADMIN_EMAIL" "${BOOTSTRAP_EMAIL}"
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
  upsert_env_value "${ENV_FILE}" "WEBCASA_DATA_DIR" "${DATA_DIR}"
  upsert_env_value "${ENV_FILE}" "WEBCASA_HTTP_ADDRESS" "${HTTP_ADDRESS}"
  persist_tls_listener_env "${ENV_FILE}" "${TLS_ADDRESS}"

  local UNIT_UPDATE_INFO=()
  while IFS= read -r line; do
    UNIT_UPDATE_INFO+=("${line}")
  done < <(update_systemd_unit \
    "${SERVICE_FILE}" \
    "${INSTALL_BIN}" \
    "${HAS_EXPLICIT_UNIT_OVERRIDE}" \
    "${PROFILE}" \
    "${CONSOLE_ADDRESS}" \
    "${PUBLIC_CONSOLE_ADDRESS}" \
    "${DATA_DIR}" \
    "${ENV_FILE}" \
    "${HTTP_ADDRESS}" \
    "${TLS_ADDRESS}" \
    "${TMP_DIR}")
  local UNIT_ACTION="${UNIT_UPDATE_INFO[0]}"
  local UNIT_BACKUP_FILE="${UNIT_UPDATE_INFO[1]:-}"

  if [[ -n "${BOOTSTRAP_EMAIL}" && -n "${BOOTSTRAP_PW_FILE}" ]]; then
    mkdir -p "${BOOTSTRAP_DROPIN_DIR}"
    render_bootstrap_dropin "${BOOTSTRAP_EMAIL}" "${BOOTSTRAP_PW_FILE}" > "${BOOTSTRAP_DROPIN_FILE}"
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
  if [[ -n "${TLS_ADDRESS}" ]]; then
    echo "Proxy listeners: HTTP ${HTTP_ADDRESS}, HTTPS ${TLS_ADDRESS} (mode: ${LISTENER_MODE})."
  else
    echo "Proxy listener: HTTP ${HTTP_ADDRESS}, HTTPS disabled (mode: ${LISTENER_MODE})."
  fi
  echo "Service webcasa.service is active and ready (admin: http://${PROBE_HOST}:${CONSOLE_PORT}, public health: http://${PUBLIC_PROBE_HOST}:${PUBLIC_PORT}/readyz)"
  if [[ "${LISTENER_MODE}" == "auto_tls" ]]; then
    echo "Direct automatic HTTPS is enabled on ${TLS_ADDRESS} (HTTP redirect on ${HTTP_ADDRESS})."
  elif [[ "${LISTENER_MODE}" == "fallback" ]]; then
    echo ""
    echo "IMPORTANT: Port(s) ${BUSY_PORTS} already in use; direct HTTPS was NOT enabled."
    echo "Web.Casa is listening on HTTP ${HTTP_ADDRESS} instead. Choose one option:"
    echo "  1) Reverse proxy from your existing Nginx/Caddy to http://127.0.0.1:${HTTP_PORT}"
    echo "     (and admin console via SSH tunnel or loopback reverse proxy)."
    echo "  2) Free port(s) ${BUSY_PORTS}, then enable direct HTTPS via drop-in"
    echo "     /etc/systemd/system/webcasa.service.d/override.conf or re-run with:"
    echo "     WEBCASA_HTTP_ADDRESS=0.0.0.0:80 WEBCASA_TLS_ADDRESS=0.0.0.0:443"
    echo ""
  fi
  if [[ "${UNIT_ACTION}" == "preserved" ]]; then
    echo "Existing systemd unit preserved unchanged: ${SERVICE_FILE}."
    echo "Tip: pass WEBCASA_REWRITE_UNIT=1 or manage persistent overrides in /etc/systemd/system/webcasa.service.d/override.conf."
  elif [[ -n "${UNIT_BACKUP_FILE}" ]]; then
    echo "Existing systemd unit backed up to ${UNIT_BACKUP_FILE}."
    if [[ "${HAD_CUSTOM_UNIT}" -eq 1 ]]; then
      echo "Existing [Service] directives and custom ExecStart flags were preserved."
    fi
    echo "Tip: manage persistent overrides in /etc/systemd/system/webcasa.service.d/override.conf (never modified by install.sh)."
  fi
  if [[ -n "${GENERATED_PW}" ]]; then
    echo "Initial admin created (change immediately after first sign-in):"
    echo "  Email:    ${BOOTSTRAP_EMAIL}"
    echo "  Password: ${GENERATED_PW}"
  fi
  echo "Console access (loopback-safe via SSH tunnel): ssh -L ${CONSOLE_PORT}:127.0.0.1:${CONSOLE_PORT} root@<server-ip>"
  echo "capabilities_url=https://web.casa/docs/capabilities"
}

if [[ "${BASH_SOURCE[0]:-$0}" == "${0}" ]]; then
  main "$@"
fi
