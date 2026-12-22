#!/usr/bin/env node
const badge = require('./app-store-badge.js');
const releaseDate = process.env.APP_STORE_BADGE_RELEASE_DATE;
const concurrency = Number(process.env.APP_STORE_BADGE_CHECK_CONCURRENCY || 6);
if (!Number.isSafeInteger(concurrency) || concurrency < 1 || concurrency > 16) {
  throw new RangeError('Concurrency must be an integer from 1 to 16');
}

const checks = [];
for (const platform of ['app', 'mac']) {
  for (const theme of ['black', 'white']) {
    for (const locale of badge.getSupportedAppStoreBadgeLocales()) {
      const url = new URL(badge.createAppStoreBadgeUrl({ platform, theme, locale, releaseDate }));
      const effective = url.pathname.split('/').pop();
      url.pathname = url.pathname.replace(/[^/]+$/, locale);
      checks.push({ name: [platform, theme, locale].join('/'), url, effective, locale });
    }
  }
}

async function worker() {
  while (checks.length) {
    const check = checks.shift();
    try {
      const response = await fetch(check.url, { signal: AbortSignal.timeout(15000) });
      const svg = response.ok && response.headers.get('content-type')?.includes('image/svg+xml') &&
        /<svg\b/.test(await response.text());
      if (svg && check.locale === check.effective) {
        direct++;
      } else if (response.status === 404 && check.locale !== check.effective) {
        console.log(check.name, '404 ->', check.effective);
        fallbacks++;
      } else {
        throw new Error('HTTP ' + response.status + (svg ? ' (remove obsolete fallback)' : ' (expected SVG or known 404)'));
      }
    } catch (error) {
      console.error(check.name, error.message);
      process.exitCode = 1;
    }
  }
}

// Each effective destination is itself a direct entry in this matrix.
let direct = 0;
let fallbacks = 0;
Promise.all(Array.from({ length: concurrency }, worker)).then(() => {
  console.log(direct, 'direct SVGs,', fallbacks, 'known fallbacks');
});
