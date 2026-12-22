#!/usr/bin/env python3
"""Install pinned browser badges. Copy this file alone for standalone use."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import signal
import stat
import threading
import sys
import tempfile
from urllib.request import Request, urlopen

REPO = "gewill/app-store-badge-component"
API = f"https://api.github.com/repos/{REPO}"
JS = "app-store-badge.js"
LOCK = "app-store-badge.lock.json"
DEST = "assets/js/" + JS
LIMIT = 2 * 1024 * 1024


def version(value):
    if not isinstance(value, str) or not re.fullmatch(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}", value):
        raise ValueError(f"expected stable X.Y.Z version, got {value!r}")
    return value


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(obj):
    return (json.dumps(obj, indent=2, sort_keys=True) + "\n").encode()


def manifest(ver, commit, data):
    if not isinstance(commit, str) or not re.fullmatch("[a-f0-9]{40}", commit):
        raise ValueError("invalid source commit")
    return dict(component="app-store-badge-component", repository=REPO,
                version=version(ver), commit=commit, sha256=sha(data))


def fetch(url):
    with urlopen(Request(url, headers={"User-Agent": "app-store-badge-updater"}), timeout=20) as response:
        data = response.read(LIMIT + 1)
        if not response.url.startswith("https://") or len(data) > LIMIT:
            raise ValueError("invalid or oversized response")
        return data


def latest():
    tag = json.loads(fetch(API + "/releases/latest"))["tag_name"]
    if not tag.startswith("v"):
        raise ValueError("unexpected release tag")
    return version(tag[1:])


def load_release(ver, directory=None):
    tag = "v" + version(ver)
    base = f"https://github.com/{REPO}/releases/download/{tag}/"

    def read(name):
        return (directory / name).read_bytes() if directory else fetch(base + name)

    info = json.loads(read("manifest.json"))
    data = read(JS)
    if not data or info != manifest(ver, info["commit"], data):
        raise ValueError("release version, repository or SHA-256 mismatch")
    if not directory:
        commit = json.loads(fetch(API + "/commits/" + tag))["sha"]
        if commit != info["commit"] or data != fetch(f"https://raw.githubusercontent.com/{REPO}/{commit}/{JS}"):
            raise ValueError("release does not match tagged source")
    return info, data


def file_at(root, relative):
    path = Path(relative)
    if path.is_absolute() or not path.parts or ".." in path.parts or any(part.lower() == ".git" for part in path.parts):
        raise ValueError(f"unsafe site path: {relative}")
    target = root / path
    if target.resolve() != target or (target.exists() and not target.is_file()):
        raise ValueError(f"symlink or non-file: {target}")
    return target


def existing(path):
    return path.read_bytes() if path.exists() else None


def lock(info, references):
    if not isinstance(references, list) or not all(isinstance(r, str) for r in references):
        raise ValueError("invalid template references")
    return dict(info, references=sorted(set(references)), url=f"/{DEST}?v={info['version']}-{info['sha256'][:12]}")


def inspect(root):
    if not root.is_dir():
        raise ValueError(f"site directory missing: {root}")
    data = existing(file_at(root, DEST))
    raw = existing(file_at(root, LOCK))
    if raw is None:
        if data is not None:
            raise ValueError(f"unmanaged file: {root / DEST}")
        return None, data, raw
    current = json.loads(raw)
    if not data or current != lock(manifest(current["version"], current["commit"], data),
                                   current["references"]):
        raise ValueError(f"missing or modified asset / invalid lock: {root}")
    return current, data, raw


def template_changes(root, current, new_lock):
    registered = current["references"] if current else []
    base = ("/" + DEST).encode()
    pattern = rb"""((?<![\w:-])src\s*=\s*(["']))(""" + re.escape(base) + rb"""(?:\?[^"']*)?)\2"""
    for reference in new_lock["references"]:
        path = file_at(root, reference)
        before = path.read_bytes()
        previous = current["url"].encode() if reference in registered else base

        def pin(match):
            url = match[3]
            if url not in (base, previous):
                raise ValueError(f"unexpected badge URL in {path}")
            return match[1] + new_lock["url"].encode() + match[2]

        after, count = re.subn(pattern, pin, before)
        if not count:
            raise ValueError(f"expected src={previous} in {path}")
        yield path, before, after


def plan(root, references, release, snapshot):
    current, data, raw = snapshot
    info, new_data = release
    registered = current["references"] if current else []
    new_lock = lock(info, registered + references)
    if current and current["version"] == info["version"] and current != lock(info, registered):
        raise ValueError(f"refusing changed release for {info['version']}")
    changes = [(root / DEST, data, new_data), (root / LOCK, raw, encode(new_lock))]
    changes.extend(template_changes(root, current, new_lock))
    return [change for change in changes if change[1] != change[2]]


def replace(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    mode = stat.S_IMODE(path.stat().st_mode) if path.exists() else 0o644
    stream = tempfile.NamedTemporaryFile(dir=path.parent, delete=False)
    temp = Path(stream.name)
    try:
        with stream:
            stream.write(data)
        temp.chmod(mode)
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)


def apply(changes):
    done = []
    try:
        for path, before, after in changes:
            if path.resolve() != path or existing(path) != before:
                raise ValueError(f"changed since preflight: {path}")
            done.append((path, before, after))
            replace(path, after)
    except (Exception, KeyboardInterrupt):
        main_thread = threading.current_thread() is threading.main_thread()
        if main_thread:
            previous_handler = signal.signal(signal.SIGINT, signal.SIG_IGN)
        try:
            for path, before, after in reversed(done):
                try:
                    if path.resolve() != path:
                        raise ValueError("path changed")
                    actual = existing(path)
                    if actual == before:
                        continue
                    if actual != after:
                        raise ValueError("concurrent edit")
                    if before is None:
                        path.unlink()
                    else:
                        replace(path, before)
                except (OSError, ValueError) as error:
                    print(f"ROLLBACK FAILED: {path}: {error}", file=sys.stderr)
        finally:
            if main_thread:
                signal.signal(signal.SIGINT, previous_handler)
        raise


def sites(args):
    if args.site:
        if args.name or args.all:
            raise ValueError("--site cannot be combined with a name or --all")
        return [(str(args.site), args.site.resolve(), args.reference)]
    if args.reference:
        raise ValueError("--reference requires --site")
    config = args.config.resolve()
    entries = json.loads(config.read_text(encoding="utf-8"))
    if not isinstance(entries, dict) or not entries:
        raise ValueError("expected a nonempty site registry")
    if args.name and args.all:
        raise ValueError("choose one site or --all")
    if args.action == "update" and not (args.name or args.all):
        raise ValueError("select a name, --site or --all")
    result = []
    for name in ([args.name] if args.name else entries):
        entry = entries[name]
        refs = entry.get("references", [])
        if not isinstance(refs, list) or not all(isinstance(r, str) for r in refs):
            raise ValueError(f"invalid references: {name}")
        result.append((name, (config.parent / entry["root"]).resolve(), refs))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["status", "check", "update"])
    parser.add_argument("name", nargs="?")
    parser.add_argument("--config", type=Path, default=Path("sites.local.json"))
    parser.add_argument("--site", type=Path, help="single site root without a registry")
    parser.add_argument("--reference", action="append", default=[], help="relative template with a managed src")
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--version")
    parser.add_argument("--from-dir", type=Path, help="trusted offline release directory")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    if args.action == "update" and not args.version and not args.dry_run:
        parser.error("writes require an explicit --version X.Y.Z")
    if args.action == "status" and (args.version or args.from_dir):
        parser.error("status is local only")
    targets = sites(args)
    if len({root for _, root, _ in targets}) != len(targets):
        raise ValueError("duplicate site roots")
    release = None
    if args.action != "status":
        ver = args.version or (json.loads((args.from_dir / "manifest.json").read_bytes())["version"]
                               if args.from_dir else latest())
        release = load_release(ver, args.from_dir)
    changes = []
    failed = False
    for name, root, refs in targets:
        try:
            snapshot = inspect(root)
            current = snapshot[0]
            installed = current["version"] if current else "uninstalled"
            if not release:
                if current:
                    if any(before != after for _, before, after in template_changes(root, current, current)):
                        raise ValueError("unpinned template reference; run update to pin it")
                print(name, installed)
                continue
            pending = plan(root, refs, release, snapshot)
            target = release[0]["version"]
            print(name, installed, "->", target, "change" if pending else "current")
            if args.action == "update":
                for path, _, _ in pending:
                    print("  ", path)
                changes.extend(pending)
        except (OSError, ValueError, KeyError, TypeError) as error:
            print(f"{name}: {error}", file=sys.stderr)
            failed = True
    if failed:
        raise ValueError("preflight failed; no files written")
    if len({item[0] for item in changes}) != len(changes):
        raise ValueError("duplicate destination in batch")
    if args.action == "update":
        if not args.dry_run:
            apply(changes)
        print("planned" if args.dry_run else "updated", len(changes), "files")


def run():
    try:
        main()
    except (OSError, ValueError, TypeError, KeyError, AttributeError) as error:
        sys.exit(f"error: {error}")


if __name__ == "__main__":
    if Path(__file__).name == "update-app-store-badge.py" and sys.argv[1:2] == ["--version"]:
        sys.argv[1:1] = ["update", "--site", str(Path(__file__).resolve().parents[1])]
    run()
