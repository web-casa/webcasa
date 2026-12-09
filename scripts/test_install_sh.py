#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

"""Behavioral regression tests for helper functions in scripts/install.sh."""

from __future__ import annotations

import subprocess
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
INSTALL_SH = ROOT / "scripts/install.sh"


def run_helper(snippet: str, args: list[str] | None = None) -> subprocess.CompletedProcess[str]:
    cmd = [
        "bash",
        "-euo",
        "pipefail",
        "-c",
        f'source "{INSTALL_SH}"\n{snippet}',
        "install_test",
        *(args or []),
    ]
    return subprocess.run(cmd, capture_output=True, text=True, check=False)


class InstallScriptHelperTests(unittest.TestCase):
    def test_validate_host_port_accepts_valid_ipv4_hostname_and_bracketed_ipv6(self) -> None:
        valid = [
            "127.0.0.1:1",
            "127.0.0.1:3000",
            "0.0.0.0:65535",
            "localhost:8080",
            "[::1]:3000",
            "[::]:3001",
            "[fe80::1]:443",
        ]
        for addr in valid:
            with self.subTest(addr=addr):
                res = run_helper('validate_host_port "WEBCASA_CONSOLE_ADDRESS" "$1"', [addr])
                self.assertEqual(res.returncode, 0, f"{addr} failed: {res.stderr}")

    def test_validate_host_port_rejects_malformed_hosts_and_overflow_ports(self) -> None:
        invalid = [
            ":3000",
            "::1:3000",
            "[::1:3000",
            "[::1]]:3000",
            "[not-ipv6]:3000",
            "127.0.0.1:0",
            "127.0.0.1:00080",
            "127.0.0.1:65536",
            "127.0.0.1:18446744073709551617",
            "127.0.0.1:abc",
            "127.0.0.1:3000 ",
            '127.0.0.1:3000"extra',
            "127.0.0.1:3000\nExecStart=/bin/true",
        ]
        for addr in invalid:
            with self.subTest(addr=addr):
                res = run_helper('validate_host_port "WEBCASA_CONSOLE_ADDRESS" "$1"', [addr])
                self.assertNotEqual(res.returncode, 0, f"expected {addr!r} to be rejected")

    def test_systemd_env_validation_and_percent_escaping(self) -> None:
        for bad in [
            'admin"quoted@example.com',
            r"admin\slash@example.com",
            "line1\nline2",
            "tab\tchar",
        ]:
            with self.subTest(bad=bad):
                res = run_helper('validate_systemd_env_value "TEMPS_ADMIN_EMAIL" "$1"', [bad])
                self.assertNotEqual(res.returncode, 0, f"expected {bad!r} to be rejected")

        res = run_helper(
            'validate_systemd_env_value "TEMPS_ADMIN_EMAIL" "$1"\n'
            'validate_systemd_env_value "TEMPS_ADMIN_PASSWORD_FILE" "$2"\n'
            'render_bootstrap_dropin "$1" "$2"',
            ["ops%u@example.com", "/run/secrets/admin%i.pw"],
        )
        self.assertEqual(res.returncode, 0, res.stderr)
        self.assertIn('Environment="TEMPS_ADMIN_EMAIL=ops%%u@example.com"', res.stdout)
        self.assertIn('Environment="TEMPS_ADMIN_PASSWORD_FILE=/run/secrets/admin%%i.pw"', res.stdout)

    def test_render_systemd_unit_respects_profile_dependencies_and_two_listener_flags(self) -> None:
        full = run_helper(
            'render_systemd_unit "/usr/local/bin/webcasa" "full" "127.0.0.1:3000" "127.0.0.1:3001" "/var/lib/webcasa" "/etc/webcasa/webcasa.env"'
        )
        self.assertEqual(full.returncode, 0, full.stderr)
        self.assertIn("After=network-online.target docker.service", full.stdout)
        self.assertIn("Wants=network-online.target docker.service", full.stdout)
        self.assertIn(
            "--console-admin-address 127.0.0.1:3000 --console-address 127.0.0.1:3001",
            full.stdout,
        )

        cp = run_helper(
            'render_systemd_unit "/usr/local/bin/webcasa" "control-plane" "127.0.0.1:3000" "127.0.0.1:3001" "/var/lib/webcasa" "/etc/webcasa/webcasa.env"'
        )
        self.assertEqual(cp.returncode, 0, cp.stderr)
        self.assertIn("After=network-online.target\n", cp.stdout)
        self.assertIn("Wants=network-online.target\n", cp.stdout)
        self.assertNotIn("docker.service", cp.stdout)

    def test_diagnose_missing_docker_socket_only_suggests_reboot_when_newer_kernel_has_xt_addrtype(
        self,
    ) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            running = "6.12.0-264.16.1.el10_1.x86_64"
            older = "6.12.0-264.10.1.el10_1.x86_64"
            newer = "6.12.0-264.24.1.el10_1.x86_64"

            # 1. No docker installed
            res_no_docker = run_helper('diagnose_missing_docker_socket 0 "$1" "$2"', [str(root), running])
            self.assertEqual(res_no_docker.returncode, 0)
            self.assertIn("Install and start Docker first", res_no_docker.stderr)
            self.assertNotIn("Reboot into the newer kernel", res_no_docker.stderr)

            # 2. Only an older kernel exists (even with xt_addrtype) -> must NOT suggest rebooting
            (root / running).mkdir()
            older_mod = root / older / "kernel/net/netfilter"
            older_mod.mkdir(parents=True)
            (older_mod / "xt_addrtype.ko.xz").write_bytes(b"")
            res_older = run_helper('diagnose_missing_docker_socket 1 "$1" "$2"', [str(root), running])
            self.assertEqual(res_older.returncode, 0)
            self.assertNotIn("Reboot into the newer kernel", res_older.stderr)
            self.assertIn("systemctl status docker", res_older.stderr)

            # 3. Newer kernel exists WITHOUT xt_addrtype -> must NOT suggest rebooting
            (root / newer).mkdir()
            res_newer_no_mod = run_helper(
                'diagnose_missing_docker_socket 1 "$1" "$2"', [str(root), running]
            )
            self.assertEqual(res_newer_no_mod.returncode, 0)
            self.assertNotIn("Reboot into the newer kernel", res_newer_no_mod.stderr)

            # 4. Newer kernel exists WITH xt_addrtype -> SHOULD suggest rebooting
            newer_mod = root / newer / "kernel/net/netfilter"
            newer_mod.mkdir(parents=True)
            (newer_mod / "xt_addrtype.ko.xz").write_bytes(b"")
            res_newer_mod = run_helper(
                'diagnose_missing_docker_socket 1 "$1" "$2"', [str(root), running]
            )
            self.assertEqual(res_newer_mod.returncode, 0)
            self.assertIn("Reboot into the newer kernel", res_newer_mod.stderr)
            self.assertIn(newer, res_newer_mod.stderr)

            # 5. Running kernel has xt_addrtype built-in via modules.builtin -> neutral hint
            (root / running / "modules.builtin").write_text(
                "kernel/net/netfilter/xt_addrtype.ko\n", encoding="utf-8"
            )
            res_builtin = run_helper(
                'diagnose_missing_docker_socket 1 "$1" "$2"', [str(root), running]
            )
            self.assertEqual(res_builtin.returncode, 0)
            self.assertNotIn("Reboot into the newer kernel", res_builtin.stderr)


if __name__ == "__main__":
    unittest.main()
