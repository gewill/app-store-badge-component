# app-store-badge-component

Zero-dependency App Store and Mac App Store badges. Use the Web Component for live updates or generate a plain link with an image at build time. See [Apple’s marketing guidelines](https://developer.apple.com/app-store/marketing/guidelines/) for artwork usage.

## Website distribution (1.3)

[Distribution guide](DISTRIBUTION.md) · [Example registry](sites.example.json)

Use Python 3.9+ to pin the browser script from a GitHub Release. The site serves its own copy. The updater records the source commit, SHA-256, cache URL and managed templates in `app-store-badge.lock.json`. No npm install is required.

```sh
python3 scripts/manage-sites.py status
python3 scripts/manage-sites.py check
python3 scripts/manage-sites.py update --all --version 1.3.0 --dry-run
```

Create `sites.local.json` first. Online examples require a published release with the matching assets. For local testing, use a trusted build directory as described in the guide.

## Browser

Copy `app-store-badge.js` to your site. Load it with `defer` so the fallback anchor has been parsed before the component upgrades.

```html
<script src="/assets/app-store-badge.js" defer></script>
<app-store-badge app-id="6445909382" locale="zh-Hans" height="40">
  <a href="https://apps.apple.com/app/id6445909382">在 App Store 下载</a>
</app-store-badge>

<app-store-badge app-id="1594180242" platform="mac" height="40">
  <a href="https://apps.apple.com/app/id1594180242">Download on the Mac App Store</a>
</app-store-badge>
```

The child anchor is visible if JavaScript never runs. The component replaces it on upgrade. Set the same destination on both the component and the child anchor when using campaign links.

## Static sites

Use Node.js 18+ from this checkout. CommonJS users can use `require('./app-store-badge.js')`. ES modules use the two files together.

```js
import { createAppStoreBadgeHtml } from './app-store-badge.mjs';

const html = createAppStoreBadgeHtml({
  platform: 'mac',
  href: 'https://apps.apple.com/app/id1594180242?pt=123&ct=homepage&mt=8',
  locale: 'zh-Hans',
  src: '/badges/mac-zh.svg',
  height: 40
});
console.log(html);
```

Insert the result as HTML. Attribute values are escaped, so supply raw URLs in JS and use `&amp;` in HTML attributes. Static output defaults to English and black. It contains one anchor and one image, with no runtime dependencies or error handlers. If the image fails, the anchor and image alt text remain. Omit `src` to use Apple's CDN. Local artwork is supplied and hosted by the site.

## Options

| HTML attribute | JS option | Behavior |
| --- | --- | --- |
| `app-id` | `appId` | Numeric Apple ID. Required unless a valid href is provided. Use strings for long IDs. |
| `href` | `href` | Absolute HTTPS URL on apps.apple.com. Preserves storefront and query parameters. Invalid URLs fall back to the ID. |
| `app-name` | `appName` | Optional slug for generated links. |
| `platform` | `platform` | `app` (default) or `mac`. |
| `locale` | `locale` | Explicit language, then document language, browser preferences and English for live badges. |
| `theme` | `theme` | `black`, `white` or `auto`. The component follows system appearance unless fixed. |
| `src` | `src` | Local relative or root-relative path. Disables Apple image requests. |
| `fallback-src` | `fallbackSrc` | Local backup after the first image error in live rendering. |
| `alt` | `alt` | Overrides the localized label. Untranslated labels use English. |
| `release-date` | `releaseDate` | Optional Unix timestamp for Apple image requests. |
| `loading` | `loading` | `lazy` or `eager`. |
| `width`, `height` | same | Positive integer pixels. Use the artwork’s aspect ratio. |
| `target`, `rel` | same | Default to `_blank` and `noopener noreferrer`. |

The component observes attribute changes. Set `theme` explicitly when the site has its own appearance switch. Use `pt-BR` for Brazilian Portuguese and `pt-PT` for Portugal. Plain `pt` maps to Portugal.

Known missing CDN variants resolve before loading. For example, Hindi uses an English image with a Hindi label unless you provide local artwork. Traditional Chinese Mac badges use the `zh-hk` resource. Live rendering retries a local backup, then English in the selected color and black English, skipping duplicates. Local-only mode skips all CDN retries. Exhausted retries display a text link.

## JavaScript API

The classic script exposes `window.AppStoreBadge`. The ES module exports the same functions individually and as a default object. TypeScript declarations are included.

```js
const badge = window.AppStoreBadge.renderAppStoreBadge(
  document.getElementById('download'), { appId: '6445909382' }
);
badge?.update({ locale: 'de', theme: 'white' });
```

- `renderAppStoreBadge(target, options)` returns null without a target or destination. The handle exposes `element`, `link`, `image` and `update(changes)`. Initial rendering ignores undefined options. On an existing handle, `update({ locale: undefined })` clears the override and resumes automatic language detection. Read `image` again after updates. Direct callers manage theme changes.
- `createAppStoreBadgeHtml(options)` throws if the destination is missing. Invalid local paths throw in both renderers.
- `createAppStoreLink(options)` returns the destination or `#` for invalid input.
- `createAppStoreBadgeUrl(options)` builds the Apple CDN URL only. Defaults to black English.
- `resolveAppStoreBadgeLocale(languages?)` maps an ordered list of language tags. Unsupported tags are skipped.
- `resolveAppStoreBadgeTheme(scheme?)` maps dark to white and light to black.
- `getSupportedAppStoreBadgeLocales()` lists recognized locale codes. Check `resolveAppStoreBadgeLocaleForTheme(locale, theme, platform)` for the effective resource.

## Migration from 1.0

**1.1 changes.** Generated links now use `https://apps.apple.com/app/id…` without the old US storefront, inferred page title or automatic tracking query. Pass the original full URL via `href` to retain attribution. Fixed theme and locale overrides survive appearance changes. Reconnecting resumes theme updates. Language aliases work on initial render and update.

**1.2 changes.** Adds Mac badges, static markup, local image paths, ESM, CommonJS and TypeScript declarations. The standalone browser script remains usable on its own.

## Verification

Run `npm test` for focused offline checks. Run `npm run check:badges` to fetch raw Apple SVGs for both platforms and colors. The checker reports known 404s separately, checks their destinations in the same matrix and fails on unexpected responses or obsolete mappings. Optional environment variables are `APP_STORE_BADGE_RELEASE_DATE` and `APP_STORE_BADGE_CHECK_CONCURRENCY` (1–16, default 6).

Open `index.html` for the demo. Code is licensed under [MIT](LICENSE).
