# app-store-badge-component

A zero-dependency Web Component that renders Apple App Store badge images from the official [Apple Marketing Toolbox](https://developer.apple.com/app-store/marketing/guidelines/) CDN.

```html
<app-store-badge app-id="6445909382"></app-store-badge>
```

## Features

- **Automatic locale** — detects browser language, falls back to `<html lang>`, maps to 42 Apple CDN locales
- **Automatic theme** — respects `prefers-color-scheme` (black / white badge)
- **Fallback chain** — if a localized badge fails to load, falls back to `en-us`, then `black/en-us`
- **Lightweight** — zero dependencies, ~5 KB minified
- **Framework-agnostic** — works as a Web Component or via the JS API

## Installation

```html
<script src="https://cdn.example.com/app-store-badge.js" defer></script>
```

Or copy `app-store-badge.js` into your project and reference it locally.

## Usage

### Web Component

```html
<script src="/path/to/app-store-badge.js" defer></script>

<!-- Basic -->
<app-store-badge app-id="6445909382"></app-store-badge>

<!-- With optional attributes -->
<app-store-badge
  app-id="6445909382"
  release-date="1681171200"
  locale="ja"
  loading="lazy">
</app-store-badge>
```

| Attribute | Default | Description |
|-----------|---------|-------------|
| `app-id` | — | Your Apple App ID (required) |
| `release-date` | — | Unix timestamp for the badge's release date query param |
| `locale` | auto | Locale override (e.g. `"ja"`, `"de"`, `"zh-Hans"`) |
| `loading` | — | `"lazy"` to defer loading offscreen |
| `theme` | auto | `"black"` or `"white"` to override OS theme |
| `app-name` | — | Override the app name in the App Store link |
| `alt` | `"Download on the App Store"` | Badge image alt text |

### JS API

```js
// Generate a badge URL
var url = window.AppStoreBadge.createAppStoreBadgeUrl({
  theme: 'black',
  locale: 'ja-jp',
  releaseDate: '1681171200'
});

// Generate an App Store link
var link = window.AppStoreBadge.createAppStoreLink({
  appId: '6445909382',
  appName: 'My App'
});

// Resolve locale from browser/navigator
var locale = window.AppStoreBadge.resolveAppStoreBadgeLocale();

// Resolve theme from color scheme
var theme = window.AppStoreBadge.resolveAppStoreBadgeTheme();

// Render directly into an element
var badge = window.AppStoreBadge.renderAppStoreBadge(
  document.getElementById('my-badge'),
  { appId: '6445909382' }
);

// Update badge (e.g. on language/theme change)
badge.update({ locale: 'de-de', theme: 'white' });
```

## API Reference

### `resolveAppStoreBadgeLocale(languages?)`
Returns the Apple CDN locale code (e.g. `"ja-jp"`, `"zh-cn"`).

- If called with an array of language codes, maps the first match through `LOCALE_MAP`
- Otherwise reads from `<html lang>`, then `navigator.languages`
- Falls back to `"en-us"`

### `resolveAppStoreBadgeTheme(colorScheme?)`
Returns `"black"` or `"white"` based on system `prefers-color-scheme`.

### `createAppStoreBadgeUrl(options)`
Returns the full Apple CDN badge URL.

| Option | Default | Description |
|--------|---------|-------------|
| `theme` | `"black"` | `"black"` or `"white"` |
| `locale` | `"en-us"` | Apple CDN locale code |
| `releaseDate` | — | Optional release date query param |

### `createAppStoreLink(options)`
Returns an App Store link with campaign tracking params.

| Option | Default | Description |
|--------|---------|-------------|
| `appId` | — | Your Apple App ID (required) |
| `appName` | auto-derived | Slug used in the App Store URL |

### `renderAppStoreBadge(target, options)`
Renders the badge into a DOM element. Returns a `{ element, link, image, update }` handle.

### `getSupportedAppStoreBadgeLocales()`
Returns a sorted array of all supported Apple CDN locale codes.

## Validation

Validate that your configured locale/theme combinations exist on Apple's CDN:

```bash
node check-app-store-badges.js
```

This issues HEAD requests for every supported locale in both themes and reports failures.

## Trademark Notice

App Store badges are served directly from Apple's Marketing Toolbox CDN. Apple, the Apple logo, App Store, and related marks are trademarks of Apple Inc. This project is an independent wrapper around Apple's Marketing Toolbox badge service and is not affiliated with or endorsed by Apple.

## License

MIT
