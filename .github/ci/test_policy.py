"""Prueba las decisiones de CI con datos sintéticos, sin Docker ni red."""
import io
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tarfile
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from contextlib import nullcontext

import ghcr
import policy


def result(artifact, kind, name, packages, **fields):
    return {"SchemaVersion": 2, "ArtifactType": artifact,
            "Results": [{"Class": kind, "Type": name, "Target": fields.pop("target", name),
                         "Packages": packages, **fields}]}


def package(name, version="1"):
    return {"Name": name, "Version": version}


def vulnerability(severity):
    return {"Severity": severity, "VulnerabilityID": "CVE-2099-0001", "PkgName": "nginx",
            "InstalledVersion": "1", "FixedVersion": ""}


class SecurityTests(unittest.TestCase):
    def test_blocks_high_without_fix_and_critical_and_reports_other_levels(self):
        for severity in policy.SEVERITIES:
            with self.subTest(severity=severity):
                report = result("container_image", "os-pkgs", "alpine", [package("nginx")],
                                Vulnerabilities=[vulnerability(severity)])
                output = policy.evaluate(report, "image")
                self.assertEqual(output["passed"], severity not in ("HIGH", "CRITICAL"))
                self.assertEqual(output["severities"][severity], 1)

    def test_secrets_are_counted_without_raw_content(self):
        report = result("container_image", "os-pkgs", "alpine", [package("nginx")],
                        Secrets=[{"Match": "synthetic-private-value"}])
        output = policy.evaluate(report, "image")
        self.assertFalse(output["passed"])
        self.assertEqual(output["secrets"], 1)
        self.assertNotIn("synthetic-private-value", json.dumps(output))

    def test_rejects_missing_os_inventory_and_unexpected_severity(self):
        for report in (
            result("filesystem", "os-pkgs", "alpine", [package("nginx")]),
            result("container_image", "os-pkgs", "alpine", [package("busybox")]),
            result("container_image", "os-pkgs", "alpine", [package("nginx")],
                   Vulnerabilities=[vulnerability("UNEXPECTED")]),
        ):
            with self.assertRaises(ValueError):
                policy.evaluate(report, "image")

    def test_npm_compares_direct_transitive_dev_and_alias_and_tolerates_conditional_absence(self):
        lock = {"lockfileVersion": 3, "packages": {
            "": {},
            "node_modules/@angular/core": {"version": "22.3.0"},
            "node_modules/@angular/core/node_modules/transitive": {"version": "1"},
            "node_modules/tool": {"version": "1", "dev": True},
            "node_modules/alias": {"version": "1", "name": "real-package"},
            "node_modules/native-darwin": {"version": "1", "os": ["darwin"]},
            "node_modules/optional": {"version": "1", "optional": True},
        }}
        inventory = [package("@angular/core", "22.3.0"), package("transitive"), package("tool"),
                     package("real-package"), package("tool")]
        report = result("filesystem", "lang-pkgs", "npm", inventory, target="/input/package-lock.json")
        output = policy.evaluate(report, "npm", lock)
        self.assertEqual(output["coverage"], {"inventariadas": 4, "requeridas": 4, "condicionales_ausentes": 2})
        report["Results"][0]["Vulnerabilities"] = [vulnerability("HIGH")]
        self.assertFalse(policy.evaluate(report, "npm", lock)["passed"])
        for item in (package("transitive"), package("tool")):
            incomplete = [entry for entry in inventory if entry != item]
            report["Results"][0]["Packages"] = incomplete
            with self.assertRaisesRegex(ValueError, "Faltan 1 dependencias"):
                policy.evaluate(report, "npm", lock)
        report["Results"][0]["Target"] = "/input/package.json"
        with self.assertRaisesRegex(ValueError, "Inventario npm"):
            policy.evaluate(report, "npm", lock)

    def test_report_distinguishes_invalid_and_scanner_errors_without_raw_output(self):
        with TemporaryDirectory() as directory:
            private = Path(directory)
            (private / "reports").mkdir()
            (private / "reports/image.json").write_text('{"synthetic-private-value": !}')
            with patch.object(policy, "OUTPUT", private), patch.object(policy, "summary"):
                with self.assertRaises(ValueError):
                    policy.scan_report(private)
            raw = (private / "trivy-report.json").read_text()
            report = json.loads(raw)
            self.assertEqual(report["analyses"]["image"]["result"], "invalid_report")
            self.assertEqual(report["analyses"]["npm"]["result"], "scanner_error")
            self.assertNotIn("synthetic-private-value", raw)

    def test_buildx_missing_metadata_is_a_warning(self):
        with TemporaryDirectory() as directory, patch.object(policy, "summary") as summary:
            policy.report_bases(Path(directory) / "missing.json")
            self.assertEqual(summary.call_count, 2)
            self.assertTrue(all(call.args[0].startswith("Advertencia") for call in summary.call_args_list))


class SmokeTests(unittest.TestCase):
    def test_header_directives_are_independent_of_order_and_line_splitting(self):
        headers = {"referrer-policy": ["strict-origin"], "cache-control": ["public, immutable", "max-age=31536000"]}
        self.assertEqual(policy.check_response((200, headers, b"body", 0), 200, "bundle", "immutable")[1], b"body")
        with self.assertRaisesRegex(ValueError, "HTTP 200.*esperado 404"):
            policy.check_response((200, headers, b"body", 0), 404, "API")

    def test_complete_smoke_and_reserved_route_failure(self):
        index = b'<gtog-root></gtog-root><script src="main-X6TYGRQX.js"></script><link href="styles-UO7H2SVG.css">'
        def response(_base, route, _directory):
            status, cache, body = 200, "no-cache", index
            if route == "/healthz":
                cache, body = "no-store", b"ok"
            elif route == "/config/mapbox.json":
                cache, body = "no-store", b'{"schemaVersion":1}'
            elif route.startswith(("/brand/", "/api/", "/actuator/", "/v3/", "/swagger-", "/config/")):
                status, cache, body = 404, "no-store", b"missing"
            elif route.endswith((".js", ".css")):
                cache, body = "public, max-age=31536000, immutable", b"asset"
            elif route.endswith(".woff2"):
                cache, body = "public, max-age=3600", b"font"
            return status, {"referrer-policy": ["strict-origin"], "content-type": ["application/json"],
                            "cache-control": [cache]}, body, 0
        with patch.object(policy, "http", side_effect=response), patch.object(policy, "summary"):
            policy.smoke("http://127.0.0.1:8081", Path("."), "fixture")

        def incorrect(base, route, directory):
            return response(base, "/" if route == "/api/auth/me" else route, directory)
        with patch.object(policy, "http", side_effect=incorrect), self.assertRaisesRegex(ValueError, "Smoke API"):
            policy.smoke("http://127.0.0.1:8081", Path("."), "fixture")

    def test_private_log_content_is_blocking_and_not_echoed(self):
        marker = policy.MARKERS["referer"]
        with patch.object(policy.subprocess, "check_output", return_value=marker.encode()):
            with self.assertRaises(ValueError) as error:
                policy.check_logs("fixture")
        self.assertNotIn(marker, str(error.exception))


class PublicationTests(unittest.TestCase):
    revision = "a" * 40
    reference = f"{ghcr.IMAGE}:sha-{revision}"
    config_id = "sha256:" + "b" * 64
    layer = "sha256:" + "c" * 64
    digest = "sha256:" + "d" * 64

    def test_archive_hash_identity_and_tampering(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            archive, evidence = root / "frontend.tar", root / "identity.json"
            labels = {f"org.opencontainers.image.{key}": key for key in policy.OCI_KEYS}
            labels.update({"org.opencontainers.image.revision": self.revision,
                           "org.opencontainers.image.source": ghcr.SOURCE})
            config = {"os": "linux", "architecture": "amd64", "rootfs": {"diff_ids": [self.layer]},
                      "config": {"Labels": labels}}
            manifest = [{"RepoTags": [self.reference], "Config": "config.json", "Layers": ["layer.tar"]}]
            with tarfile.open(archive, "w") as tar:
                for name, value in (("manifest.json", manifest), ("config.json", config)):
                    raw = json.dumps(value).encode()
                    info = tarfile.TarInfo(name)
                    info.size = len(raw)
                    tar.addfile(info, io.BytesIO(raw))
            with patch.object(policy, "ARCHIVE", archive):
                identity = policy.archive_identity()
                identity.update(archive_sha=policy.file_sha(archive), run_id="123", validation_attempt="1")
                evidence.write_text(json.dumps(identity))
                with patch.object(ghcr, "ARCHIVE", archive), patch.object(ghcr, "IDENTITY", evidence), patch.dict(
                    os.environ, VALIDATED_ARCHIVE_SHA=identity["archive_sha"], GITHUB_RUN_ID="123", GITHUB_RUN_ATTEMPT="2"
                ):
                    self.assertEqual(ghcr.validated_archive(self.revision), identity)
                    with archive.open("ab") as file:
                        file.write(b"modified")
                    with self.assertRaisesRegex(ValueError, "SHA-256"):
                        ghcr.validated_archive(self.revision)

    def test_only_authenticated_manifest_unknown_is_an_available_tag(self):
        token = (200, {}, b'{"token":"synthetic"}')
        with patch.dict(os.environ, GITHUB_ACTOR="fixture", GH_TOKEN="synthetic"):
            for status, code in ((404, "MANIFEST_UNKNOWN"), (404, "NAME_UNKNOWN"), (403, "DENIED")):
                response = (status, {}, json.dumps({"errors": [{"code": code}]}).encode())
                with patch.object(ghcr, "request", side_effect=[token, response]):
                    if code == "MANIFEST_UNKNOWN":
                        self.assertIsNone(ghcr.manifest(self.revision))
                    else:
                        with self.assertRaisesRegex(ValueError, f"HTTP {status}"):
                            ghcr.manifest(self.revision)

    def test_verify_manifest_digest_from_the_response_bytes(self):
        token = (200, {}, b'{"token":"synthetic"}')
        manifest = {"schemaVersion": 2, "mediaType": sorted(ghcr.MANIFEST_TYPES)[0],
                    "config": {"digest": self.config_id}, "layers": [{"digest": self.layer}]}
        raw = json.dumps(manifest).encode()
        actual = "sha256:" + hashlib.sha256(raw).hexdigest()
        with patch.dict(os.environ, GITHUB_ACTOR="fixture", GH_TOKEN="synthetic"):
            for digest in (actual, self.config_id):
                with patch.object(ghcr, "request", side_effect=[token, (200, {"Docker-Content-Digest": digest}, raw)]):
                    if digest == actual:
                        self.assertEqual(ghcr.manifest(self.revision), {"config_id": self.config_id, "digest": actual})
                    else:
                        with self.assertRaisesRegex(ValueError, "Digest de manifiesto"):
                            ghcr.manifest(self.revision)

    def test_publish_refuses_existing_tag_and_verifies_new_digest(self):
        remote = {"config_id": self.config_id, "digest": self.digest}
        deployed = f"{ghcr.IMAGE}@{self.digest}"
        for existing in (True, False):
            with patch.dict(os.environ, GITHUB_ACTOR="fixture", GH_TOKEN="synthetic", GITHUB_RUN_ATTEMPT="1"), \
                 patch.object(ghcr, "validated_archive", return_value={"config_id": self.config_id}), \
                 patch.object(ghcr, "verify_docker_image") as verify, patch.object(ghcr, "docker") as docker, \
                 patch.object(ghcr, "manifest", side_effect=[remote] if existing else [None, remote, remote]), \
                 patch.object(ghcr, "docker_json", return_value=[{"RepoDigests": [deployed]}]), \
                 patch.object(ghcr.tempfile, "TemporaryDirectory", return_value=nullcontext("private")), \
                 patch.object(ghcr, "summary"), patch.object(ghcr, "write_json") as receipt:
                if existing:
                    with self.assertRaisesRegex(ValueError, "etiqueta ya existe"):
                        ghcr.publish(self.revision)
                    self.assertEqual([call.args[0] for call in docker.call_args_list], ["load", "login"])
                    receipt.assert_not_called()
                else:
                    ghcr.publish(self.revision)
                    self.assertEqual([call.args[0] for call in docker.call_args_list],
                                     ["load", "login", "push", "image", "pull"])
                    self.assertEqual(verify.call_args.args[0], deployed)
                    self.assertEqual(receipt.call_args.args[1]["digest"], self.digest)
                    self.assertNotIn("GH_TOKEN", docker.call_args.kwargs["env"])


class ShellTests(unittest.TestCase):
    def test_scanner_uses_private_writable_directories_and_read_only_inputs(self):
        script = Path(__file__).with_name("containers.sh").resolve()
        with TemporaryDirectory() as directory:
            root = Path(directory)
            archive = root / "gtog-frontend-ci/image/frontend.tar"
            archive.parent.mkdir(parents=True)
            archive.write_bytes(b"synthetic")
            digest = policy.file_sha(archive)
            commands = {
                "docker": ('printf "%s\\n" "$*" >> "$RUNNER_TEMP/calls"\n'
                           'case "$*" in *--version) echo "Version: 0.77.0" ;; esac\n'),
                "jq": f'printf "%s\\n" "{digest}"\n',
                "sha256sum": f'printf "%s  %s\\n" "{digest}" "$1"\n',
                "python3": ':\n',
            }
            for name, body in commands.items():
                shim = root / name
                shim.write_text("#!/bin/sh\n" + body)
                shim.chmod(0o700)
            revision = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
            env = dict(os.environ, PATH=f"{root}:{os.environ['PATH']}", RUNNER_TEMP=directory, GITHUB_RUN_ID="1",
                       GITHUB_RUN_ATTEMPT="1", GITHUB_SHA=revision, FRONTEND_IMAGE="example.invalid/frontend",
                       TRIVY_IMAGE="example.invalid/scanner", GITHUB_STEP_SUMMARY=str(root / "summary"))
            result = subprocess.run(["bash", str(script), "scan"], env=env, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            calls = (root / "calls").read_text().splitlines()
            scans = [line for line in calls if "--offline-scan" in line]
            self.assertEqual(len(scans), 2)
            for scan in scans:
                self.assertIn(f"--user {os.getuid()}:{os.getgid()}", scan)
                self.assertIn("--network none", scan)
                self.assertNotIn("docker.sock", scan)
            self.assertIn("dst=/image.tar,readonly", scans[0])
            self.assertIn("dst=/input,readonly", scans[1])
            for name in ("cache", "home", "tmp", "reports"):
                self.assertEqual((archive.parent.parent / "scan-private" / name).stat().st_mode & 0o777, 0o700)

    def test_cleanup_handles_synthetic_docker_failure_and_removes_private_files(self):
        script = Path(__file__).with_name("containers.sh").resolve()
        with TemporaryDirectory() as directory:
            root = Path(directory)
            shim = root / "docker"
            shim.write_text('#!/bin/sh\ncase "$1" in ps) echo fixture-id ;; rm) exit 1 ;; *) exit 99 ;; esac\n')
            shim.chmod(0o700)
            private = root / "gtog-frontend-ci/scan-private"
            private.mkdir(parents=True)
            env = dict(os.environ, PATH=f"{root}:{os.environ['PATH']}", RUNNER_TEMP=directory, GITHUB_RUN_ID="1",
                       GITHUB_RUN_ATTEMPT="1", GITHUB_SHA="a" * 40, FRONTEND_IMAGE="example.invalid/frontend",
                       GITHUB_STEP_SUMMARY=str(root / "summary"))
            result = subprocess.run(["bash", str(script), "cleanup"], env=env, capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("Publicación bloqueada", (root / "summary").read_text())
            self.assertFalse(private.exists())


if __name__ == "__main__":
    unittest.main()
