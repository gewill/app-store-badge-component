import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import badge_distribution as dist
import release


class DistributionTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.base = Path(temp.name).resolve()
        self.a = self.base / "a"
        self.b = self.base / "b"
        self.a.mkdir()
        self.b.mkdir()
        self.html = self.a / "index.html"
        self.html.write_bytes(b'<script src="/assets/js/app-store-badge.js" defer></script>\r\n')
        (self.base / "sites.local.json").write_bytes(dist.encode({
            "A": {"root": "a", "references": ["index.html"]}, "B": {"root": "b"}
        }))
        for ver, code in [("1.3.0", b"first"), ("1.3.1", b"second")]:
            folder = self.base / ver
            folder.mkdir()
            (folder / dist.JS).write_bytes(code)
            (folder / "manifest.json").write_bytes(dist.encode(dist.manifest(ver, dist.sha(code)[:40], code)))

    def cli(self, *args, ok=True, script=ROOT / "scripts/manage-sites.py", cwd=None):
        result = subprocess.run([sys.executable, script, *args], cwd=cwd or self.base,
                                capture_output=True, text=True, timeout=10)
        self.assertEqual(result.returncode == 0, ok, result.stdout + result.stderr)
        return result.stdout + result.stderr

    def update(self, name, ver, *args, ok=True):
        return self.cli("update", name, "--version", ver, "--from-dir", ver, *args, ok=ok)

    def test_install_check_dry_run_upgrade_and_rollback(self):
        original = self.html.read_bytes()
        self.assertIn("uninstalled", self.cli("status"))
        self.assertIn("planned 5", self.cli("update", "--all", "--dry-run", "--from-dir", "1.3.0"))
        self.assertEqual(original, self.html.read_bytes())
        self.assertFalse((self.a / "assets").exists())
        self.update("A", "1.3.0")
        self.assertFalse((self.b / dist.LOCK).exists())
        first = dist.inspect(self.a)
        self.assertIn(first[0]["url"].encode(), self.html.read_bytes())
        self.assertTrue(self.html.read_bytes().endswith(b"\r\n"))
        self.assertIn("updated 0", self.update("A", "1.3.0"))
        self.assertIn("1.3.0 -> 1.3.1", self.cli("check", "--from-dir", "1.3.1"))
        self.assertEqual(dist.inspect(self.a), first)
        self.update("--all", "1.3.1")
        self.assertIn(b"?v=1.3.1-", self.html.read_bytes())
        self.assertEqual((self.b / dist.DEST).read_bytes(), b"second")
        self.update("A", "1.3.0")
        self.assertEqual(dist.inspect(self.a), first)
        self.assertIn(first[0]["url"].encode(), self.html.read_bytes())

    def test_pinned_templates_follow_standalone_updates(self):
        self.update("A", "1.3.0")
        self.cli("update", "--site", "a", "--version", "1.3.1", "--from-dir", "1.3.1")
        self.assertIn(b"?v=1.3.1-", self.html.read_bytes())
        self.html.write_bytes(b"manual change")
        self.cli("status", "A", ok=False)
        self.update("A", "1.3.0", ok=False)
        self.assertEqual(dist.inspect(self.a)[1], b"second")

    def test_mixed_cache_references(self):
        original = self.html.read_bytes()
        self.update("A", "1.3.0")
        self.html.write_bytes(self.html.read_bytes() + original)
        self.cli("status", "A", ok=False)
        self.assertIn("change", self.cli("check", "A", "--from-dir", "1.3.0"))
        self.update("A", "1.3.1")
        self.assertEqual(self.html.read_bytes().count(b"?v=1.3.1-"), 2)
        self.html.write_bytes(self.html.read_bytes().replace(b"?v=", b"?other=", 1))
        self.update("A", "1.3.0", ok=False)
        self.assertEqual(dist.inspect(self.a)[1], b"second")

    def test_interrupt_after_atomic_replacement(self):
        before = self.html.read_bytes()
        real = dist.replace

        def interrupt(path, data):
            real(path, data)
            if data == b"new":
                raise KeyboardInterrupt

        with patch.object(dist, "replace", side_effect=interrupt):
            with self.assertRaises(KeyboardInterrupt):
                dist.apply([(self.html, before, b"new")])
        self.assertEqual(self.html.read_bytes(), before)

    def test_bad_release_and_version_never_write(self):
        self.cli("update", "--all", "--from-dir", "1.3.0", ok=False)
        self.cli("update", "A", "--from-dir", "1.3.0", "--version", "../other", ok=False)
        self.cli("update", "A", "--from-dir", "1.3.0", "--version", "1.3.1", ok=False)
        (self.base / "1.3.0" / dist.JS).write_bytes(b"tampered")
        self.assertIn("SHA-256", self.update("A", "1.3.0", ok=False))
        self.assertFalse((self.a / dist.LOCK).exists())

    def test_preflight_blocks_entire_batch(self):
        target = self.b / dist.DEST
        target.parent.mkdir(parents=True)
        target.write_bytes(b"unmanaged")
        self.update("--all", "1.3.0", ok=False)
        self.assertFalse((self.a / dist.LOCK).exists())
        self.assertEqual(target.read_bytes(), b"unmanaged")
        target.unlink()
        self.update("--all", "1.3.0")
        target.write_bytes(b"manual edits")
        self.update("--all", "1.3.1", ok=False)
        self.assertEqual(dist.inspect(self.a)[1], b"first")
        self.assertEqual(target.read_bytes(), b"manual edits")

    def test_refuses_path_escape_and_stale_reference(self):
        (self.b / "assets").symlink_to(self.a)
        self.update("B", "1.3.0", ok=False)
        self.cli("update", "--site", "a", "--reference", "../outside",
                 "--version", "1.3.0", "--from-dir", "1.3.0", ok=False)
        self.html.write_text('<script data-src="/assets/js/app-store-badge.js"></script>')
        self.update("A", "1.3.0", ok=False)
        self.assertFalse((self.a / dist.DEST).exists())

    def test_write_failure_restores_existing_and_new_files(self):
        old = self.html.read_bytes()
        new = self.b / "new"
        with patch.object(dist.os, "replace", side_effect=self.fail_once()):
            with self.assertRaises(OSError):
                dist.apply([(self.html, old, b"new"), (new, None, b"x"), (self.a / "last", None, b"y")])
        self.assertEqual(self.html.read_bytes(), old)
        self.assertFalse(new.exists())
        self.assertEqual(list(self.a.iterdir()), [self.html])

    def fail_once(self):
        real = dist.os.replace

        def replace(src, dst):
            if dst.name == "last":
                raise OSError("simulated disk error")
            real(src, dst)
        return replace

    def test_online_source_verification(self):
        ver = "1.3.0"
        info, data = dist.load_release(ver, self.base / ver)
        responses = [dist.encode({"tag_name": "v" + ver}), dist.encode(info), data,
                     dist.encode({"sha": info["commit"]}), data]
        with patch.object(dist, "fetch", side_effect=responses):
            self.assertEqual(dist.load_release(dist.latest()), (info, data))
        with patch.object(dist, "fetch", side_effect=responses[1:-1] + [b"wrong"]):
            with self.assertRaises(ValueError):
                dist.load_release(ver)

    def test_failed_upload_stops_before_verification(self):
        with patch.object(release, "preflight"), patch.object(release, "git") as git, \
                patch.object(release, "command", side_effect=subprocess.CalledProcessError(1, "gh")) as gh, \
                patch.object(release, "verify") as verify:
            git.side_effect = ["", "", "abc refs/tags/v1.3.0^{}"]
            with self.assertRaises(subprocess.CalledProcessError):
                release.publish("abc", "v1.3.0", {"asset": b"data"}, "fixture")
            gh.assert_called_once()
            verify.assert_not_called()
            self.assertEqual(git.call_count, 3)

    def test_packaging_and_isolated_tag(self):
        env = patch.dict(os.environ, {"GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1"})
        env.start()
        self.addCleanup(env.stop)
        repo = self.base / "source"
        repo.mkdir()
        for name in ["package.json", dist.JS, "LICENSE", ".gitignore"]:
            shutil.copy(ROOT / name, repo)
        shutil.copytree(ROOT / "scripts", repo / "scripts", ignore=shutil.ignore_patterns("__pycache__"))
        with patch.object(release, "ROOT", repo):
            git = release.git
            git("init", "-q", "-b", "main")
            git("add", ".")
            git("-c", "user.name=Test", "-c", "user.email=test@example.invalid",
                "-c", "commit.gpgsign=false", "commit", "-qm", "fixture")
            commit = git("rev-parse", "HEAD")
            tag, files = release.artifacts(commit)
            folder = self.base / "bundle"
            self.cli("build", "--out", folder, script=repo / "scripts/release.py", cwd=repo)
            self.assertEqual(files, {f.name: f.read_bytes() for f in folder.iterdir()})
            for line in files["SHA256SUMS"].decode().splitlines():
                digest, name = line.split()
                self.assertEqual(digest, dist.sha(files[name]))
            (self.b / "scripts").mkdir()
            installer = self.b / "scripts" / release.UPDATER
            shutil.copy(folder / release.UPDATER, installer)
            self.cli("--version", tag[1:], "--from-dir", folder, script=installer)
            self.assertEqual((self.b / dist.DEST).read_bytes(), (repo / dist.JS).read_bytes())
            self.assertEqual(dist.inspect(self.b)[0]["commit"], commit)
            (repo / dist.JS).write_bytes(b"changed")
            self.cli("build", script=repo / "scripts/release.py", cwd=repo, ok=False)
            git("restore", dist.JS)
            git("init", "-q", "--bare", str(self.base / "remote.git"))
            git("remote", "add", "origin", str(self.base / "remote.git"))
            git("push", "-qu", "origin", "main")
            with self.assertRaisesRegex(ValueError, "unexpected origin"):
                release.preflight(commit, tag)
            git("config", "user.name", "Test")
            git("config", "user.email", "test@example.invalid")
            git("config", "tag.gpgSign", "false")
            real_command = release.command

            def local_only(*args):
                if args[0] == "git":
                    return real_command(*args)
                if args[:2] == ("gh", "api"):
                    return "true" if args[-1] == ".permissions.push" else ""
                self.assertEqual(args[:4], ("gh", "release", "create", tag))
                self.assertIn("--verify-tag", args)
                self.assertIn(commit, args)
                return "simulated release"

            with patch.object(release, "REMOTE", str(self.base / "remote.git")), \
                    patch.object(release, "command", side_effect=local_only), \
                    patch.object(release, "fetch", side_effect=lambda url: files[url.split("/")[-1]]):
                with patch.object(release, "command", side_effect=lambda *args: real_command(*args)
                                  if args[0] == "git" else "false"):
                    with self.assertRaisesRegex(ValueError, "write access"):
                        release.publish(commit, tag, files, "fixture")
                self.assertEqual(git("tag", "--list"), "")
                release.publish(commit, tag, files, "fixture")
                self.assertEqual(git("cat-file", "-t", tag), "tag")
                self.assertEqual(git("rev-parse", tag + "^{}"), commit)
                with self.assertRaisesRegex(ValueError, "existing tag"):
                    release.publish(commit, tag, files, "fixture")
