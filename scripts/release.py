#!/usr/bin/env python3
"""Build local artifacts by default. Only publish writes to GitHub."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import tempfile

from badge_distribution import JS, REPO, encode, fetch, manifest, sha, version

ROOT = Path(__file__).resolve().parents[1]
REMOTE = "https://github.com/" + REPO + ".git"
UPDATER = "update-app-store-badge.py"


def command(*args):
    return subprocess.check_output(args, cwd=ROOT, text=True).strip()


def git(*args):
    return command("git", *args)


def artifacts(commit):
    def read(path):
        return subprocess.check_output(["git", "show", f"{commit}:{path}"], cwd=ROOT)

    ver = version(json.loads(read("package.json"))["version"])
    files = {JS: read(JS), UPDATER: read("scripts/badge_distribution.py"), "LICENSE": read("LICENSE")}
    files["manifest.json"] = encode(manifest(ver, commit, files[JS]))
    files["SHA256SUMS"] = "".join(f"{sha(data)}  {name}\n" for name, data in files.items()).encode()
    return "v" + ver, files


def write_assets(folder, files):
    folder.mkdir(parents=True, exist_ok=False)
    for name, data in files.items():
        (folder / name).write_bytes(data)


def verify(tag, files):
    for name, expected in files.items():
        actual = fetch(f"https://github.com/{REPO}/releases/download/{tag}/{name}")
        if expected != actual:
            raise ValueError(f"published asset differs: {name}")
    print("verified", tag, *files)


def preflight(commit, tag):
    if git("branch", "--show-current") != "main" or git("status", "--porcelain"):
        raise ValueError("publish requires a clean main checkout")
    for option in ([], ["--push"]):
        if git("remote", "get-url", *option, "--all", "origin") not in (
            REMOTE, f"git@github.com:{REPO}.git"
        ):
            raise ValueError("unexpected origin")
    git("fetch", "origin", "--no-tags", "main")
    if any(git("rev-parse", ref) != commit for ref in ("HEAD", "FETCH_HEAD", "origin/main")):
        raise ValueError("source differs from origin/main")
    ref = "refs/tags/" + tag
    if git("tag", "--list", tag) or git("ls-remote", "--tags", "origin", ref):
        raise ValueError("existing tag; inspect release state before recovery")
    if command("gh", "api", f"repos/{REPO}", "--jq", ".permissions.push") != "true":
        raise ValueError("GitHub CLI account lacks repository write access")
    tags = command("gh", "api", f"repos/{REPO}/releases", "--paginate", "--jq", ".[].tag_name")
    if tag in tags.splitlines():
        raise ValueError("release or draft already exists; inspect it before recovery")


def publish(commit, tag, files, notes):
    preflight(commit, tag)
    with tempfile.TemporaryDirectory() as work:
        folder = Path(work) / tag
        write_assets(folder, files)
        body = f"Source commit: {commit}\n\n" + notes
        ref = "refs/tags/" + tag
        git("tag", "-a", tag, commit, "-m", f"App Store Badge {tag}")
        git("push", "--no-follow-tags", "origin", f"{ref}:{ref}")
        remote = git("ls-remote", "--tags", "origin", ref + "^{}")
        if remote.split() != [commit, ref + "^{}"]:
            raise ValueError("remote annotated tag does not resolve to the source commit")
        print(command("gh", "release", "create", tag, "--repo", REPO, "--verify-tag",
                      "--target", commit, "--title", tag, "--notes", body,
                      *(str(folder / name) for name in files)))
        verify(tag, files)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    build = commands.add_parser("build", help="build committed HEAD into a new directory")
    build.add_argument("--out", type=Path)
    commands.add_parser("verify", help="compare GitHub assets to committed HEAD")
    send = commands.add_parser("publish", help="push an annotated tag and publish a GitHub Release")
    send.add_argument("--commit", required=True)
    send.add_argument("--notes", type=Path, required=True)
    commit = git("rev-parse", "HEAD")
    args = parser.parse_args()
    if args.action in ("build", "publish") and git("status", "--porcelain"):
        raise ValueError("use a clean checkout; uncommitted files are not release inputs")
    tag, files = artifacts(commit)
    print(tag, commit, flush=True)
    if args.action == "build":
        folder = args.out or ROOT / "dist" / tag
        write_assets(folder, files)
        print(folder)
    elif args.action == "verify":
        verify(tag, files)
    else:
        notes = args.notes.read_text(encoding="utf-8").strip()
        if args.commit != commit or not notes:
            raise ValueError("specify the exact HEAD SHA and nonempty release notes")
        publish(commit, tag, files, notes)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, KeyError, subprocess.CalledProcessError) as error:
        sys.exit(f"Stopped: {error}. If publishing, inspect local/remote tags, drafts and assets before retrying.")
