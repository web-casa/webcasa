# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

"""Exercise scripts/install.sh contracts and runtime behavior without network access or root."""

import hashlib
import io
import os
from pathlib import Path
import shutil
import stat
import subprocess
import tarfile
import tempfile
import unittest


INSTALLER = Path(__file__).resolve().parents[2] / "scripts" / "install.sh"
CAPABILITIES_URL = "https://web.casa/docs/capabilities"
REAL_TAR = shutil.which("tar") or "/usr/bin/tar"


def run_sourced(body: str, env=None) -> subprocess.CompletedProcess:
    script = f'set -euo pipefail\nsource "{INSTALLER}"\n{body}\n'
    return subprocess.run(
        ["bash", "-c", script],
        capture_output=True,
        text=True,
        env=env,
        timeout=30,
    )


def build_fixture_tarball(path: Path, version_output: str = "webcasa 2.0.0-test") -> str:
    """Create a valid .tar.gz containing an executable `webcasa` binary and return its SHA-256."""
    payload = (
        "#!/usr/bin/env bash\n"
        'if [[ "${1:-}" == "--version" ]]; then\n'
        f'  echo "{version_output}"\n'
        "  exit 0\n"
        "fi\n"
        "exit 0\n"
    ).encode("utf-8")
    with tarfile.open(path, "w:gz") as tf:
        info = tarfile.TarInfo(name="webcasa")
        info.size = len(payload)
        info.mode = 0o755
        tf.addfile(info, io.BytesIO(payload))
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write_executable(path: Path, content: str) -> None:
    path.write_text(content, encoding="utf-8")
    path.chmod(path.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)


def render_sandboxed_installer(root: Path) -> tuple[Path, dict[str, Path]]:
    """Redirect only root-owned paths and the EUID guard in a temp copy of scripts/install.sh."""
    paths = {
        "install_bin": root / "usr_local_bin" / "webcasa",
        "data_dir": root / "var_lib_webcasa",
        "config_dir": root / "etc_webcasa",
        "service_file": root / "etc_systemd_system" / "webcasa.service",
        "dropin_dir": root / "run_systemd_system" / "webcasa.service.d",
        "tmp_root": root / "tmp",
    }
    paths["install_bin"].parent.mkdir(parents=True, exist_ok=True)
    paths["service_file"].parent.mkdir(parents=True, exist_ok=True)
    paths["tmp_root"].mkdir(parents=True, exist_ok=True)

    source = INSTALLER.read_text(encoding="utf-8")
    replacements = [
        (
            'BOOTSTRAP_DROPIN_DIR="/run/systemd/system/webcasa.service.d"',
            f'BOOTSTRAP_DROPIN_DIR="{paths["dropin_dir"]}"',
        ),
        (
            '  local INSTALL_BIN="/usr/local/bin/webcasa"',
            f'  local INSTALL_BIN="{paths["install_bin"]}"',
        ),
        (
            '  local DATA_DIR="${WEBCASA_DATA_DIR:-/var/lib/webcasa}"',
            f'  local DATA_DIR="${{WEBCASA_DATA_DIR:-{paths["data_dir"]}}}"',
        ),
        (
            '  local CONFIG_DIR="/etc/webcasa"',
            f'  local CONFIG_DIR="{paths["config_dir"]}"',
        ),
        (
            '  local SERVICE_FILE="/etc/systemd/system/webcasa.service"',
            f'  local SERVICE_FILE="{paths["service_file"]}"',
        ),
        (
            '  if [[ "${EUID}" -ne 0 ]]; then',
            "  if false; then",
        ),
    ]
    for old, new in replacements:
        if source.count(old) != 1:
            raise AssertionError(
                f"expected exactly 1 occurrence of {old!r} in scripts/install.sh, found {source.count(old)}"
            )
        source = source.replace(old, new, 1)

    sandboxed = root / "install_sandboxed.sh"
    write_executable(sandboxed, source)
    return sandboxed, paths


def run_sandboxed_installer(
    *,
    arch: str = "x86_64",
    curl_mode: str = "happy",
    extra_env: dict[str, str] | None = None,
) -> dict:
    """Execute the real scripts/install.sh flow inside an isolated temp directory with PATH shims."""
    with tempfile.TemporaryDirectory(prefix="webcasa-install-rt-") as temporary:
        root = Path(temporary)
        fake_bin = root / "fake_bin"
        fake_bin.mkdir(parents=True)
        tarball = root / "fixture.tar.gz"
        tarball_sha = build_fixture_tarball(tarball)

        curl_log = root / "curl.log"
        tar_log = root / "tar.log"
        systemctl_log = root / "systemctl.log"

        write_executable(
            fake_bin / "uname",
            f"""#!/usr/bin/env bash
if [[ "${{1:-}}" == "-m" ]]; then
  echo "{arch}"
  exit 0
fi
if [[ "${{1:-}}" == "-r" ]]; then
  echo "6.8.0-test"
  exit 0
fi
exec /usr/bin/uname "$@"
""",
        )

        write_executable(
            fake_bin / "curl",
            f"""#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "{curl_log}"
out=""
url=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    -o)
      out="$2"
      shift 2
      ;;
    http://*|https://*)
      url="$1"
      shift
      ;;
    *)
      shift
      ;;
  esac
done

case "{curl_mode}" in
  download_fail)
    if [[ "$url" == *.tar.gz ]]; then
      echo "simulated curl failure for $url" >&2
      exit 22
    fi
    ;;
esac

if [[ "$url" == *.tar.gz.sha256 ]]; then
  case "{curl_mode}" in
    missing_sha)
      echo "simulated 404 for $url" >&2
      exit 22
      ;;
    wrong_sha)
      printf '%s  %s\\n' "0000000000000000000000000000000000000000000000000000000000000000" "$(basename "${{url%.sha256}}")" > "$out"
      exit 0
      ;;
    invalid_sha)
      printf 'not-a-valid-sha256\\n' > "$out"
      exit 0
      ;;
    happy)
      printf '%s  %s\\n' "{tarball_sha}" "$(basename "${{url%.sha256}}")" > "$out"
      exit 0
      ;;
  esac
fi

if [[ "$url" == *.tar.gz ]]; then
  cp "{tarball}" "$out"
  exit 0
fi

if [[ "$url" == http://127.0.0.1:*/readyz || "$url" == http://127.0.0.1:*/ ]]; then
  exit 0
fi

echo "unexpected curl invocation: url=$url out=$out" >&2
exit 99
""",
        )

        write_executable(
            fake_bin / "tar",
            f"""#!/usr/bin/env bash
printf '%s\\n' "$*" >> "{tar_log}"
exec "{REAL_TAR}" "$@"
""",
        )

        write_executable(
            fake_bin / "systemctl",
            f"""#!/usr/bin/env bash
printf '%s\\n' "$*" >> "{systemctl_log}"
if [[ "${{1:-}}" == "is-active" ]]; then
  exit 1
fi
exit 0
""",
        )

        write_executable(
            fake_bin / "journalctl",
            "#!/usr/bin/env bash\nexit 0\n",
        )

        sandboxed, paths = render_sandboxed_installer(root)
        env = {
            k: v
            for k, v in os.environ.items()
            if not k.startswith("WEBCASA_") and not k.startswith("TEMPS_")
        }
        env["PATH"] = f"{fake_bin}:{env.get('PATH', '/usr/bin:/bin')}"
        env["TMPDIR"] = str(paths["tmp_root"])
        env["WEBCASA_PROFILE"] = "control-plane"
        if extra_env:
            env.update(extra_env)

        proc = subprocess.run(
            ["bash", str(sandboxed)],
            capture_output=True,
            text=True,
            env=env,
            timeout=30,
        )

        installed_bin = paths["install_bin"]
        installed_exists = installed_bin.exists()
        installed_exec = installed_exists and os.access(installed_bin, os.X_OK)
        installed_version = ""
        if installed_exec:
            ver_proc = subprocess.run(
                [str(installed_bin), "--version"],
                capture_output=True,
                text=True,
                timeout=10,
            )
            installed_version = ver_proc.stdout.strip()

        service_text = (
            paths["service_file"].read_text(encoding="utf-8")
            if paths["service_file"].exists()
            else ""
        )
        env_file = paths["config_dir"] / "webcasa.env"
        env_text = env_file.read_text(encoding="utf-8") if env_file.exists() else ""

        return {
            "returncode": proc.returncode,
            "stdout": proc.stdout,
            "stderr": proc.stderr,
            "curl_log": curl_log.read_text(encoding="utf-8") if curl_log.exists() else "",
            "tar_invoked": tar_log.exists(),
            "tar_log": tar_log.read_text(encoding="utf-8") if tar_log.exists() else "",
            "systemctl_log": (
                systemctl_log.read_text(encoding="utf-8") if systemctl_log.exists() else ""
            ),
            "installed_exists": installed_exists,
            "installed_exec": installed_exec,
            "installed_version": installed_version,
            "service_text": service_text,
            "env_text": env_text,
            "tarball_sha": tarball_sha,
            "dropin_cleaned": not (paths["dropin_dir"] / "10-bootstrap.conf").exists(),
        }


class InstallerContractTests(unittest.TestCase):
    def test_static_release_and_integrity_contract(self):
        source = INSTALLER.read_text(encoding="utf-8")
        self.assertIn('local REPO="${WEBCASA_REPO:-web-casa/webcasa}"', source)
        self.assertIn('local INSTALL_BIN="/usr/local/bin/webcasa"', source)
        self.assertIn('local ASSET_NAME="webcasa-${ASSET_ARCH}.tar.gz"', source)
        self.assertIn(f'echo "capabilities_url={CAPABILITIES_URL}"', source)
        self.assertIn('echo "${EXPECTED_SHA}  ${TMP_DIR}/${ASSET_NAME}" | sha256sum -c -', source)
        # Fail-closed: checksum check must happen before tarball extraction.
        self.assertLess(
            source.index("sha256sum -c -"),
            source.index('tar -xzf "${TMP_DIR}/${ASSET_NAME}"'),
        )
        self.assertIn("Refusing to execute unverified download", source)
        # Keep docs and tests honest: install.sh verifies SHA-256 only (no cosign/gh).
        self.assertNotIn("cosign verify-blob", source)
        self.assertNotIn("gh attestation verify", source)

    def test_non_root_execution_is_refused(self):
        if subprocess.check_output(["id", "-u"], text=True).strip() == "0":
            self.skipTest("already running as root")
        result = subprocess.run(
            ["bash", str(INSTALLER)],
            capture_output=True,
            text=True,
            timeout=30,
        )
        self.assertEqual(result.returncode, 1)
        self.assertIn("Please run as root", result.stderr)


class InstallerRuntimeBehaviorTests(unittest.TestCase):
    def test_arch_mapping_and_latest_happy_path_x86_64(self):
        res = run_sandboxed_installer(arch="x86_64", curl_mode="happy")
        self.assertEqual(res["returncode"], 0, res["stderr"])
        self.assertIn(
            "https://github.com/web-casa/webcasa/releases/latest/download/webcasa-linux-x86_64.tar.gz",
            res["curl_log"],
        )
        self.assertIn(
            "https://github.com/web-casa/webcasa/releases/latest/download/webcasa-linux-x86_64.tar.gz.sha256",
            res["curl_log"],
        )
        self.assertTrue(res["tar_invoked"])
        self.assertIn("webcasa-linux-x86_64.tar.gz", res["tar_log"])
        self.assertTrue(res["installed_exists"])
        self.assertTrue(res["installed_exec"])
        self.assertEqual(res["installed_version"], "webcasa 2.0.0-test")
        self.assertIn("daemon-reload", res["systemctl_log"])
        self.assertIn("enable --now webcasa", res["systemctl_log"])
        self.assertIn("WEBCASA_PROFILE=control-plane", res["env_text"])
        self.assertIn("--console-admin-address 127.0.0.1:3000", res["service_text"])
        self.assertIn(f"capabilities_url={CAPABILITIES_URL}", res["stdout"])
        self.assertTrue(res["dropin_cleaned"])

    def test_arch_mapping_and_pinned_version_aarch64(self):
        res = run_sandboxed_installer(
            arch="aarch64",
            curl_mode="happy",
            extra_env={"WEBCASA_VERSION": "v2.0.0-rc.7"},
        )
        self.assertEqual(res["returncode"], 0, res["stderr"])
        self.assertIn(
            "https://github.com/web-casa/webcasa/releases/download/v2.0.0-rc.7/webcasa-linux-aarch64.tar.gz",
            res["curl_log"],
        )
        self.assertIn(
            "https://github.com/web-casa/webcasa/releases/download/v2.0.0-rc.7/webcasa-linux-aarch64.tar.gz.sha256",
            res["curl_log"],
        )
        self.assertNotIn("/releases/latest/", res["curl_log"])
        self.assertTrue(res["installed_exists"])
        self.assertTrue(res["installed_exec"])
        self.assertEqual(res["installed_version"], "webcasa 2.0.0-test")

    def test_download_failure_aborts_without_extract_or_install(self):
        res = run_sandboxed_installer(arch="x86_64", curl_mode="download_fail")
        self.assertNotEqual(res["returncode"], 0)
        self.assertFalse(res["tar_invoked"], f"tar should not run on download failure: {res['tar_log']}")
        self.assertFalse(res["installed_exists"], "binary should not be installed on download failure")
        self.assertNotIn("enable --now webcasa", res["systemctl_log"])

    def test_missing_sha256_aborts_before_extract_or_install(self):
        res = run_sandboxed_installer(arch="x86_64", curl_mode="missing_sha")
        self.assertNotEqual(res["returncode"], 0)
        self.assertFalse(res["tar_invoked"], f"tar should not run when .sha256 is missing: {res['tar_log']}")
        self.assertFalse(res["installed_exists"], "binary should not be installed when .sha256 is missing")
        self.assertNotIn("enable --now webcasa", res["systemctl_log"])

    def test_wrong_sha256_aborts_before_extract_or_install(self):
        res = run_sandboxed_installer(arch="x86_64", curl_mode="wrong_sha")
        self.assertNotEqual(res["returncode"], 0)
        self.assertFalse(res["tar_invoked"], f"tar should not run on checksum mismatch: {res['tar_log']}")
        self.assertFalse(res["installed_exists"], "binary should not be installed on checksum mismatch")
        self.assertNotIn("enable --now webcasa", res["systemctl_log"])

    def test_invalid_sha256_format_aborts_before_extract_or_install(self):
        res = run_sandboxed_installer(arch="x86_64", curl_mode="invalid_sha")
        self.assertNotEqual(res["returncode"], 0)
        self.assertIn("Refusing to execute unverified download", res["stderr"])
        self.assertFalse(res["tar_invoked"], f"tar should not run on invalid checksum: {res['tar_log']}")
        self.assertFalse(res["installed_exists"], "binary should not be installed on invalid checksum")


class InstallerHelperTests(unittest.TestCase):
    def test_validate_host_port_accepts_ipv4_and_bracketed_ipv6(self):
        for value in ("127.0.0.1:3000", "0.0.0.0:8080", "localhost:65535", "[::1]:3000", "[::]:8080"):
            with self.subTest(value=value):
                result = run_sourced(f'validate_host_port WEBCASA_CONSOLE_ADDRESS "{value}"')
                self.assertEqual(result.returncode, 0, result.stderr)

    def test_validate_host_port_rejects_malformed_values(self):
        for value in ("", "3000", ":3000", "127.0.0.1:0", "127.0.0.1:65536",
                      "127.0.0.1:03000", "::1:3000", "bad host:3000", "127.0.0.1:abc"):
            with self.subTest(value=value):
                result = run_sourced(f'validate_host_port WEBCASA_CONSOLE_ADDRESS "{value}"')
                self.assertNotEqual(result.returncode, 0, f"expected rejection for {value!r}")

    def test_escape_systemd_env_value_doubles_percent(self):
        result = run_sourced('escape_systemd_env_value "100%ready%n"')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout, "100%%ready%%n")

    def test_validate_systemd_env_value_rejects_quotes_and_backslashes(self):
        for bad in ('a"b', r"a\b"):
            with self.subTest(bad=bad):
                result = run_sourced(f"validate_systemd_env_value TEST {bad!r}")
                self.assertNotEqual(result.returncode, 0)

    def test_render_systemd_unit_for_full_and_control_plane_profiles(self):
        full = run_sourced(
            'render_systemd_unit /usr/local/bin/webcasa full 127.0.0.1:3000 127.0.0.1:3001 /var/lib/webcasa /etc/webcasa/webcasa.env'
        )
        self.assertEqual(full.returncode, 0, full.stderr)
        self.assertIn("After=network-online.target docker.service", full.stdout)
        self.assertIn("ExecStart=/usr/local/bin/webcasa serve --profile full --console-admin-address 127.0.0.1:3000 --console-address 127.0.0.1:3001 --address 0.0.0.0:8080 --data-dir /var/lib/webcasa", full.stdout)

        cp = run_sourced(
            'render_systemd_unit /usr/local/bin/webcasa control-plane 127.0.0.1:3000 127.0.0.1:3001 /var/lib/webcasa /etc/webcasa/webcasa.env'
        )
        self.assertEqual(cp.returncode, 0, cp.stderr)
        self.assertIn("After=network-online.target\n", cp.stdout)
        self.assertNotIn("docker.service", cp.stdout)

    def test_render_bootstrap_dropin_escapes_percent_specifiers(self):
        result = run_sourced('render_bootstrap_dropin "admin%1@example.com" "/etc/webcasa/pw%file"')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('Environment="TEMPS_ADMIN_EMAIL=admin%%1@example.com"', result.stdout)
        self.assertIn('Environment="TEMPS_ADMIN_PASSWORD_FILE=/etc/webcasa/pw%%file"', result.stdout)

    def test_env_and_unit_helpers_preserve_existing_configuration(self):
        with tempfile.TemporaryDirectory(prefix="webcasa-install-test-") as temporary:
            root = Path(temporary)
            env_file = root / "webcasa.env"
            unit_file = root / "webcasa.service"
            unit_file.write_text(
                "[Service]\nExecStart=/usr/local/bin/webcasa serve --profile control-plane --console-admin-address 127.0.0.1:4000\n",
                encoding="utf-8",
            )
            body = f'''
TMP_DIR="{root}"
upsert_env_value "{env_file}" WEBCASA_PROFILE control-plane
upsert_env_value "{env_file}" WEBCASA_CONSOLE_ADDRESS 127.0.0.1:4000
upsert_env_value "{env_file}" WEBCASA_PROFILE full
printf 'profile=%s\\n' "$(read_env_value "{env_file}" WEBCASA_PROFILE)"
printf 'addr=%s\\n' "$(read_env_value "{env_file}" WEBCASA_CONSOLE_ADDRESS)"
printf 'flag_profile=%s\\n' "$(extract_unit_flag "{unit_file}" --profile)"
printf 'flag_addr=%s\\n' "$(extract_unit_flag "{unit_file}" --console-admin-address)"
'''
            result = run_sourced(body)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("profile=full\n", result.stdout)
            self.assertIn("addr=127.0.0.1:4000\n", result.stdout)
            self.assertIn("flag_profile=control-plane\n", result.stdout)
            self.assertIn("flag_addr=127.0.0.1:4000\n", result.stdout)

    def test_diagnose_missing_docker_socket_hints_about_newer_kernel_with_xt_addrtype(self):
        with tempfile.TemporaryDirectory(prefix="webcasa-kernel-test-") as temporary:
            modules_root = Path(temporary)
            (modules_root / "6.1.0-1").mkdir(parents=True)
            newer = modules_root / "6.1.0-2" / "kernel" / "net" / "netfilter"
            newer.mkdir(parents=True)
            (newer / "xt_addrtype.ko.zst").write_bytes(b"")
            result = run_sourced(
                f'diagnose_missing_docker_socket 1 "{modules_root}" "6.1.0-1"'
            )
            self.assertEqual(result.returncode, 0)
            self.assertIn("lacks xt_addrtype", result.stderr)
            self.assertIn("6.1.0-2", result.stderr)
            self.assertIn("WEBCASA_PROFILE=control-plane", result.stderr)


if __name__ == "__main__":
    unittest.main()
