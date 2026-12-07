#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2024-2026 Temps Contributors
# SPDX-License-Identifier: MIT OR Apache-2.0

"""Contract tests ensuring distributed Web.Casa 2.0 artifacts retain attribution."""

from __future__ import annotations

import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
REQUIRED_FILES = {"LICENSE", "LICENSE-MIT", "NOTICE"}


class ReleaseAttributionTests(unittest.TestCase):
    def test_release_tarball_contains_binary_and_license_notice_files(self) -> None:
        workflow = (ROOT / ".github/workflows/release.yml").read_text(encoding="utf-8")
        commands = re.findall(
            r'tar -czf "webcasa-\$\{\{ matrix\.asset_arch \}\}\.tar\.gz" ([^\n]+)',
            workflow,
        )

        self.assertEqual(
            len(commands), 1, "expected matrix tar command for release targets"
        )
        members = set(commands[0].split())
        self.assertIn("webcasa", members)
        self.assertTrue(REQUIRED_FILES.issubset(members), commands[0])

    def test_release_images_contain_license_and_notice_files(self) -> None:
        for name in ("Dockerfile", "Dockerfile.release"):
            dockerfile = (ROOT / name).read_text(encoding="utf-8")
            self.assertIn(
                "COPY LICENSE LICENSE-MIT NOTICE /usr/share/licenses/webcasa/",
                dockerfile,
                f"{name} missing license attribution copy",
            )

    def test_installer_extracts_only_the_binary_and_verifies_sha256(self) -> None:
        installer = (ROOT / "scripts/install.sh").read_text(encoding="utf-8")
        self.assertIn(
            'tar -xzf "${TMP_DIR}/${ASSET_NAME}" -C "${TMP_DIR}" webcasa',
            installer,
        )
        self.assertIn("sha256sum -c -", installer)


if __name__ == "__main__":
    unittest.main()
