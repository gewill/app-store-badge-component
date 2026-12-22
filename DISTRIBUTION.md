# Website distribution

Use Python 3.9+ and the standard library. The browser file is unchanged by installation. A site needs neither Python nor access to GitHub at runtime. Apple's image CDN is still used unless you provide a local image.

## Manage sites from this checkout

Copy [sites.example.json](sites.example.json) to the ignored `sites.local.json` and replace the example paths with existing site directories. Relative paths resolve from the registry file. Run these commands from the component checkout, or supply `--config /path/to/sites.local.json`.

```sh
python3 scripts/manage-sites.py status
python3 scripts/manage-sites.py check
python3 scripts/manage-sites.py update Demo --version 1.3.0 --dry-run
python3 scripts/manage-sites.py update Demo --version 1.3.0
python3 scripts/manage-sites.py update --all --dry-run
python3 scripts/manage-sites.py update --all --version 1.3.0
```

- `status` works offline. It checks the local lock, JS and registered template URLs.
- `check` compares against GitHub's latest stable release. Use `--version X.Y.Z` to compare a specific release. Updates available are reported as changes. A nonzero exit means a validation or operational error.
- `update` installs, upgrades or rolls back to the exact version requested. Select one name, `--all` or a single directory. Writes require an explicit stable version without a leading v. A preview can omit the version to use the latest release.
- Roll back by passing an older published version that has the same distribution format. Older source-only commits such as 1.2.0 have no such assets. To restore a site from before its first installation, revert the site's installation commit.
- Review and commit the site changes together. The manager never commits, pushes, builds or deploys a website.

## One site without a registry

From this checkout, replace the path below with the website root. Omit `--reference` if your generator reads the lock file.

```sh
python3 scripts/manage-sites.py update --site /path/to/site --version 1.3.0 \
  --reference templates/home.html --dry-run
```

Alternatively, after verifying a Release bundle, copy its standalone `update-app-store-badge.py` into the website's `scripts/` directory. This shortcut takes the website root from the script location. Put `--version` first.

```sh
python3 scripts/update-app-store-badge.py --version 1.3.0 --reference templates/home.html --dry-run
python3 scripts/update-app-store-badge.py --version 1.3.0 --reference templates/home.html
```

The updater never updates itself. Review a new updater separately before replacing it.

## Cache and ownership

The installer manages `assets/js/app-store-badge.js` and `app-store-badge.lock.json` under the selected root. It refuses to overwrite an unmanaged JS file, a locally edited asset or an inconsistent lock. For an existing copy, review its diff and move it aside under version control before the first install.

For generated sites, use the lock's `url` field in the site template. It has the form `/assets/js/app-store-badge.js?v=1.3.0-<first 12 SHA-256 digits>`. Configure the site's cache to include the query string in the cache key. Rebuild generated pages before deploying.

For static templates, list files in `references` or repeat `--reference`. Start with this exact root-relative URL.

```html
<script src="/assets/js/app-store-badge.js" defer></script>
```

The manager replaces matching quoted `src` values in the listed files only. A bare URL added later is flagged by `status` and pinned by the next update. Unexpected query strings stop the update. It remembers those paths in the lock across upgrades and rollbacks. New paths are added to the saved list. To retire a template, remove its path from both the registry and lock. This is a text substitution, so keep unrelated examples out of managed files. See [browser examples](README.md#browser) for the component markup.

## Integrity and recovery

Online installs check the repository, version, SHA-256, tag commit and exact JS bytes from that source commit. GitHub and the repository maintainers are the trust boundary. Checksums cannot authenticate an untrusted bundle on their own.

Use `--from-dir /trusted/bundle` on `check` or `update` for an offline rehearsal. This reads `manifest.json` and the JS locally and checks the hash without contacting GitHub. Verify the full bundle before using its updater.

The manager validates the whole selection before writing. Each file is replaced via a temporary file in the same directory. On a caught write error, completed replacements are undone in reverse order unless their contents have changed again. Avoid concurrent writers. A power failure or forced termination can interrupt rollback. Check the site diff and restore the JS, template and lock together from the last known good site revision if necessary. Empty directories may remain.

## Prepare a GitHub Release

No npm publication is involved. The following build uses the committed version in `package.json` and requires a clean checkout. Run it on the reviewed, synchronized main commit. Use a new output directory for each build.

```sh
npm run test:distribution
python3 scripts/release.py build
(cd dist/v1.3.0 && shasum -a 256 -c SHA256SUMS)
python3 scripts/manage-sites.py update --site /path/to/sandbox --version 1.3.0 \
  --from-dir dist/v1.3.0 --dry-run
```

The bundle contains the classic JS file, the standalone Python updater, LICENSE, manifest.json and SHA256SUMS. The manifest ties the runtime to its Git commit. Check the sandbox installation, the applicable component tests and the release notes before publishing. Inspect tag and Release triggers and obtain publication approval separately. Keep the notes outside the checkout or use a committed file.

### Authorized publication only

```sh
python3 scripts/release.py publish --commit FULL_REVIEWED_SHA --notes /path/to/notes.md
python3 scripts/release.py verify
```

Publication requires Git, authenticated GitHub CLI access and a clean main matching origin/main. It checks the GitHub CLI account for repository write access and checks for existing tags and releases, creates an annotated tag at the supplied SHA, pushes only that tag, checks the remote commit, creates a GitHub Release and compares each downloaded asset with the committed build. The separate verify command repeats the asset comparison from HEAD.

If any step fails, inspect the local tag, remote tag, draft, public release and uploaded assets before acting. A failed command can leave a tag or draft behind. The publish command refuses an existing tag or release. Recover the original draft manually after verifying the source and missing attachments. Never move a published tag. Use a new version to correct published files.
