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

    def test_version_examples_reference_v200_ga_and_main_branch(self) -> None:
        text = INSTALL_SH.read_text(encoding="utf-8")
        self.assertIn("WEBCASA_VERSION=v2.0.1", text)
        self.assertIn("/web-casa/webcasa/main/scripts/install.sh", text)
        self.assertNotIn("v2.0.0-rc.10", text)
        self.assertNotIn("v2.0.0-beta.1", text)

    def test_proc_net_tcp_port_in_use_matches_exact_listening_port(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tcp = Path(td) / "tcp"
            tcp6 = Path(td) / "tcp6"
            tcp.write_text(
                "  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode\n"
                "   0: 00000000:0050 00000000:0000 0A 00000000:00000000 00:00000000 00000000     0        0 1234\n"
                "   1: 0100007F:1F90 00000000:0000 0A 00000000:00000000 00:00000000 00000000     0        0 1235\n"
                "   2: 00000000:01BB 00000000:0000 06 00000000:00000000 00:00000000 00000000     0        0 1236\n",
                encoding="utf-8",
            )
            tcp6.write_text(
                "  sl  local_address                         remote_address                        st\n"
                "   0: 00000000000000000000000000000000:01bb 00000000000000000000000000000000:0000 0A\n",
                encoding="utf-8",
            )
            # 80 listening in tcp -> busy
            self.assertEqual(
                run_helper('proc_net_tcp_port_in_use 80 "$1" "$2"', [str(tcp), str(tcp6)]).returncode,
                0,
            )
            # 443 in TIME_WAIT (06) in tcp, LISTEN (0A) lowercase hex in tcp6 -> busy
            self.assertEqual(
                run_helper('proc_net_tcp_port_in_use 443 "$1" "$2"', [str(tcp), str(tcp6)]).returncode,
                0,
            )
            # 8080 listening -> busy
            self.assertEqual(
                run_helper('proc_net_tcp_port_in_use 8080 "$1" "$2"', [str(tcp), str(tcp6)]).returncode,
                0,
            )
            # 8443 free -> returncode 1
            self.assertEqual(
                run_helper('proc_net_tcp_port_in_use 8443 "$1" "$2"', [str(tcp), str(tcp6)]).returncode,
                1,
            )

    def test_port_is_in_use_fallback_order_with_mocked_ss(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            bin_dir = Path(td)
            ss = bin_dir / "ss"
            ss.write_text(
                "#!/usr/bin/env bash\n"
                "echo 'LISTEN 0 128 0.0.0.0:80 0.0.0.0:*'\n"
                "echo 'LISTEN 0 128 [::]:8080 [::]:*'\n",
                encoding="utf-8",
            )
            ss.chmod(0o755)
            env_prefix = f'export PATH="{bin_dir}:$PATH"\n'
            self.assertEqual(run_helper(env_prefix + "port_is_in_use 80").returncode, 0)
            self.assertEqual(run_helper(env_prefix + "port_is_in_use 8080").returncode, 0)
            self.assertEqual(run_helper(env_prefix + "port_is_in_use 443").returncode, 1)

    def test_resolve_listeners_and_render_unit_for_free_busy_and_upgrade_scenarios(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            missing_unit = root / "missing.service"
            missing_env = root / "missing.env"

            # Scenario 1: Fresh install with ports 80 and 443 free -> auto HTTPS + CAP_NET_BIND_SERVICE
            res_free = run_helper(
                'resolve_proxy_listeners "$1" "$2" "" "" 0 0',
                [str(missing_unit), str(missing_env)],
            )
            self.assertEqual(res_free.returncode, 0, res_free.stderr)
            lines = res_free.stdout.splitlines()
            self.assertEqual(lines, ["0.0.0.0:80", "0.0.0.0:443", "auto_tls", ""])

            unit_tls = run_helper(
                'render_systemd_unit "/usr/local/bin/webcasa" "full" "127.0.0.1:3000" "127.0.0.1:3001" '
                '"/var/lib/webcasa" "/etc/webcasa/webcasa.env" "0.0.0.0:80" "0.0.0.0:443"'
            )
            self.assertEqual(unit_tls.returncode, 0, unit_tls.stderr)
            self.assertIn("AmbientCapabilities=CAP_NET_BIND_SERVICE", unit_tls.stdout)
            self.assertIn("CapabilityBoundingSet=CAP_NET_BIND_SERVICE", unit_tls.stdout)
            self.assertIn("--address 0.0.0.0:80 --tls-address 0.0.0.0:443", unit_tls.stdout)

            # Scenario 2: Fresh install with port 80 occupied -> fallback to 8080 without TLS
            res_busy = run_helper(
                'resolve_proxy_listeners "$1" "$2" "" "" 1 0',
                [str(missing_unit), str(missing_env)],
            )
            self.assertEqual(res_busy.returncode, 0, res_busy.stderr)
            self.assertEqual(res_busy.stdout.splitlines(), ["0.0.0.0:8080", "", "fallback", "80"])

            unit_fallback = run_helper(
                'render_systemd_unit "/usr/local/bin/webcasa" "full" "127.0.0.1:3000" "127.0.0.1:3001" '
                '"/var/lib/webcasa" "/etc/webcasa/webcasa.env" "0.0.0.0:8080" ""'
            )
            self.assertEqual(unit_fallback.returncode, 0, unit_fallback.stderr)
            self.assertIn("--address 0.0.0.0:8080 --data-dir /var/lib/webcasa", unit_fallback.stdout)
            self.assertNotIn("--tls-address", unit_fallback.stdout)
            self.assertNotIn("CAP_NET_BIND_SERVICE", unit_fallback.stdout)

            # Explicit WEBCASA_TLS_ADDRESS=disabled
            res_disabled = run_helper(
                'resolve_proxy_listeners "$1" "$2" "0.0.0.0:8080" "disabled" 0 0',
                [str(missing_unit), str(missing_env)],
            )
            self.assertEqual(res_disabled.returncode, 0, res_disabled.stderr)
            self.assertEqual(res_disabled.stdout.splitlines(), ["0.0.0.0:8080", "", "explicit", ""])

            # Scenario 3: Upgrade preserves existing --tls-address, --address, Environment=, and custom ExecStart flags
            existing_unit = root / "webcasa.service"
            existing_unit.write_text(
                "[Unit]\n"
                "Description=Web.Casa 2.0 Control Plane\n"
                "After=network-online.target docker.service\n"
                "Wants=network-online.target docker.service\n\n"
                "[Service]\n"
                "Type=simple\n"
                "Environment=TEMPS_DATA_DIR=/srv/webcasa\n"
                "EnvironmentFile=-/etc/webcasa/webcasa.env\n"
                "Environment=RUST_LOG=info,webcasa_proxy=debug\n"
                "ExecStart=/usr/local/bin/webcasa serve --profile=control-plane --console-admin-address 127.0.0.1:3000 "
                "--console-address 127.0.0.1:3001 --address 0.0.0.0:80 --tls-address=0.0.0.0:443 "
                "--data-dir /srv/webcasa --disable-https-redirect --console-ingress-address 127.0.0.1:8082\n"
                "User=webcasa\n",
                encoding="utf-8",
            )
            res_upgrade = run_helper(
                'resolve_proxy_listeners "$1" "$2" "" "" 1 1',
                [str(existing_unit), str(missing_env)],
            )
            self.assertEqual(res_upgrade.returncode, 0, res_upgrade.stderr)
            self.assertEqual(
                res_upgrade.stdout.splitlines(),
                ["0.0.0.0:80", "0.0.0.0:443", "preserved", ""],
            )
            extra_env = run_helper('extract_extra_unit_env_lines "$1"', [str(existing_unit)])
            self.assertEqual(extra_env.stdout.strip(), "Environment=RUST_LOG=info,webcasa_proxy=debug")
            extra_args = run_helper('extract_extra_exec_args "$1"', [str(existing_unit)])
            self.assertEqual(
                extra_args.stdout.strip(),
                "--disable-https-redirect --console-ingress-address 127.0.0.1:8082",
            )
            self.assertEqual(
                run_helper('extract_unit_flag "$1" "--profile"', [str(existing_unit)]).stdout.strip(),
                "control-plane",
            )
            self.assertEqual(
                run_helper('extract_unit_flag "$1" "--data-dir"', [str(existing_unit)]).stdout.strip(),
                "/srv/webcasa",
            )
            self.assertEqual(
                run_helper('unit_has_custom_directives "$1"', [str(existing_unit)]).returncode,
                0,
            )

            rendered_upgrade = run_helper(
                'render_systemd_unit "/usr/local/bin/webcasa" "control-plane" "127.0.0.1:3000" "127.0.0.1:3001" '
                '"/srv/webcasa" "/etc/webcasa/webcasa.env" "0.0.0.0:80" "0.0.0.0:443" "$1" "$2"',
                [extra_env.stdout.rstrip("\n"), extra_args.stdout.rstrip("\n")],
            )
            self.assertEqual(rendered_upgrade.returncode, 0, rendered_upgrade.stderr)
            self.assertIn("Environment=RUST_LOG=info,webcasa_proxy=debug", rendered_upgrade.stdout)
            self.assertIn("AmbientCapabilities=CAP_NET_BIND_SERVICE", rendered_upgrade.stdout)
            self.assertIn(
                "--address 0.0.0.0:80 --tls-address 0.0.0.0:443 --data-dir /srv/webcasa "
                "--disable-https-redirect --console-ingress-address 127.0.0.1:8082",
                rendered_upgrade.stdout,
            )

    def test_persist_tls_listener_env_never_writes_disabled_value(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            scratch = root / "tmp"
            scratch.mkdir()
            env_file = root / "webcasa.env"
            missing_unit = root / "missing.service"

            # Legacy broken file containing WEBCASA_TLS_ADDRESS=disabled
            env_file.write_text(
                "WEBCASA_HTTP_ADDRESS=0.0.0.0:8080\n"
                "WEBCASA_TLS_ADDRESS=disabled\n",
                encoding="utf-8",
            )

            # Fallback / disabled TLS must remove WEBCASA_TLS_ADDRESS and record installer-only key
            res_disable = run_helper(
                'TMP_DIR="$1"\npersist_tls_listener_env "$2" ""',
                [str(scratch), str(env_file)],
            )
            self.assertEqual(res_disable.returncode, 0, res_disable.stderr)
            content = env_file.read_text(encoding="utf-8")
            self.assertNotIn("WEBCASA_TLS_ADDRESS=disabled", content)
            self.assertNotIn("WEBCASA_TLS_ADDRESS=", content)
            self.assertIn("WEBCASA_INSTALL_TLS_DISABLED=1", content)

            # resolve_proxy_listeners respects WEBCASA_INSTALL_TLS_DISABLED=1 (does not re-enable TLS)
            res_resolve_disabled = run_helper(
                'resolve_proxy_listeners "$1" "$2" "" "" 0 0',
                [str(missing_unit), str(env_file)],
            )
            self.assertEqual(res_resolve_disabled.returncode, 0, res_resolve_disabled.stderr)
            self.assertEqual(
                res_resolve_disabled.stdout.splitlines(),
                ["0.0.0.0:8080", "", "explicit", ""],
            )

            # Re-enabling TLS writes WEBCASA_TLS_ADDRESS and removes WEBCASA_INSTALL_TLS_DISABLED
            scratch.mkdir(exist_ok=True)
            res_enable = run_helper(
                'TMP_DIR="$1"\npersist_tls_listener_env "$2" "0.0.0.0:443"',
                [str(scratch), str(env_file)],
            )
            self.assertEqual(res_enable.returncode, 0, res_enable.stderr)
            enabled_content = env_file.read_text(encoding="utf-8")
            self.assertIn("WEBCASA_TLS_ADDRESS=0.0.0.0:443", enabled_content)
            self.assertNotIn("WEBCASA_INSTALL_TLS_DISABLED", enabled_content)

            # Also ensure install.sh never writes WEBCASA_TLS_ADDRESS=disabled
            self.assertNotIn('"WEBCASA_TLS_ADDRESS" "disabled"', INSTALL_SH.read_text(encoding="utf-8"))

    def test_plain_and_override_upgrades_preserve_custom_systemd_directives(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            scratch = root / "tmp"
            scratch.mkdir()
            service_file = root / "webcasa.service"
            env_file = root / "webcasa.env"
            original_unit = (
                "[Unit]\n"
                "Description=Custom Web.Casa Unit\n"
                "After=network-online.target docker.service\n"
                "Wants=network-online.target docker.service\n\n"
                "[Service]\n"
                "Type=simple\n"
                "User=webcasa\n"
                "Group=webcasa\n"
                "SupplementaryGroups=docker\n"
                "ProtectSystem=strict\n"
                "PrivateTmp=true\n"
                "NoNewPrivileges=true\n"
                "ReadWritePaths=/srv/webcasa\n"
                "Environment=TEMPS_DATA_DIR=/srv/webcasa\n"
                f"EnvironmentFile=-{env_file}\n"
                "EnvironmentFile=-/etc/webcasa/custom.env\n"
                "Environment=RUST_LOG=info,webcasa_proxy=debug\n"
                "ExecStart=/usr/local/bin/webcasa serve --profile full --console-admin-address 127.0.0.1:3000 "
                "--console-address 127.0.0.1:3001 --address 0.0.0.0:80 --tls-address 0.0.0.0:443 "
                "--data-dir /srv/webcasa --disable-https-redirect\n"
                "Restart=on-failure\n"
                "RestartSec=3\n"
                "LimitNOFILE=65536\n\n"
                "[Install]\n"
                "WantedBy=multi-user.target\n"
            )
            service_file.write_text(original_unit, encoding="utf-8")

            # 1. Plain upgrade (no explicit override, same ExecStart binary): preserved byte-for-byte
            res_plain = run_helper(
                'update_systemd_unit "$1" "/usr/local/bin/webcasa" "0" "full" "127.0.0.1:3000" '
                '"127.0.0.1:3001" "/srv/webcasa" "$2" "0.0.0.0:80" "0.0.0.0:443" "$3"',
                [str(service_file), str(env_file), str(scratch)],
            )
            self.assertEqual(res_plain.returncode, 0, res_plain.stderr)
            self.assertEqual(res_plain.stdout.splitlines()[0], "preserved")
            self.assertEqual(service_file.read_text(encoding="utf-8"), original_unit)
            self.assertEqual(list(root.glob("webcasa.service.bak.*")), [])

            # 2. Explicit override upgrade (e.g. WEBCASA_HTTP_ADDRESS=0.0.0.0:8080):
            #    updates requested flag, backs up prior unit, AND preserves User/Group/hardening/extra env
            res_override = run_helper(
                'update_systemd_unit "$1" "/usr/local/bin/webcasa" "1" "full" "127.0.0.1:3000" '
                '"127.0.0.1:3001" "/srv/webcasa" "$2" "0.0.0.0:8080" "0.0.0.0:443" "$3"',
                [str(service_file), str(env_file), str(scratch)],
            )
            self.assertEqual(res_override.returncode, 0, res_override.stderr)
            out_lines = res_override.stdout.splitlines()
            self.assertEqual(out_lines[0], "updated")
            backup_path = Path(out_lines[1])
            self.assertTrue(backup_path.is_file())
            self.assertEqual(backup_path.read_text(encoding="utf-8"), original_unit)

            updated = service_file.read_text(encoding="utf-8")
            self.assertIn("--address 0.0.0.0:8080 --tls-address 0.0.0.0:443", updated)
            self.assertIn("User=webcasa", updated)
            self.assertIn("Group=webcasa", updated)
            self.assertIn("SupplementaryGroups=docker", updated)
            self.assertIn("ProtectSystem=strict", updated)
            self.assertIn("PrivateTmp=true", updated)
            self.assertIn("NoNewPrivileges=true", updated)
            self.assertIn("ReadWritePaths=/srv/webcasa", updated)
            self.assertIn("EnvironmentFile=-/etc/webcasa/custom.env", updated)
            self.assertIn("Environment=RUST_LOG=info,webcasa_proxy=debug", updated)
            self.assertIn("--disable-https-redirect", updated)
            self.assertIn("AmbientCapabilities=CAP_NET_BIND_SERVICE", updated)
            self.assertIn("CapabilityBoundingSet=CAP_NET_BIND_SERVICE", updated)


if __name__ == "__main__":
    unittest.main()
