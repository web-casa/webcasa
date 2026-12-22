#!/bin/sh
# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0
set -eu

case "${1:-}" in
  backup | admin | --help | -h | --version | -V)
    exec /usr/local/bin/wodenbase "$@"
    ;;
  wodenbase-backup | wodenbase-cli)
    bin="/usr/local/bin/$1"
    shift
    exec "$bin" "$@"
    ;;
esac

has_config=0
for arg in "$@"; do
  case "$arg" in
    --config | --config=*)
      has_config=1
      break
      ;;
  esac
done

if [ "$has_config" -eq 0 ] && [ -f /etc/wodenbase/wodenbase.cnf ]; then
  set -- --config /etc/wodenbase/wodenbase.cnf "$@"
fi

exec /usr/local/bin/wodenbase "$@"
