#!/usr/bin/env node

const fs = require('node:fs');
const https = require('node:https');
const vm = require('node:vm');

const releaseDate = process.env.APP_STORE_BADGE_RELEASE_DATE || '1681171200';
const concurrency = Number(process.env.APP_STORE_BADGE_CHECK_CONCURRENCY || 6);
const themes = ['black', 'white'];
const source = fs.readFileSync('./app-store-badge.js', 'utf8');

const context = {
  window: {},
  document: {
    title: 'My App',
    getElementById: () => null
  },
  navigator: {
    languages: ['en-US'],
    language: 'en-US'
  }
};

vm.createContext(context);
vm.runInContext(source, context);

const badge = context.window.AppStoreBadge;
const locales = badge.getSupportedAppStoreBadgeLocales();

function head(url) {
  return new Promise((resolve, reject) => {
    const request = https.request(url, {
      method: 'HEAD',
      timeout: 15000,
      headers: {
        Accept: 'image/svg+xml,image/*,*/*;q=0.8',
        'User-Agent': 'Mozilla/5.0 Apple-CDN-Badge-Check/1.0'
      }
    }, response => {
      response.resume();
      resolve({
        statusCode: response.statusCode,
        contentType: response.headers['content-type'] || ''
      });
    });

    request.on('timeout', () => {
      request.destroy(new Error(`timeout: ${url}`));
    });
    request.on('error', reject);
    request.end();
  });
}

(async () => {
  const failures = [];
  const checks = [];

  for (const locale of locales) {
    for (const theme of themes) {
      checks.push({ theme, locale, url: badge.createAppStoreBadgeUrl({ theme, locale, releaseDate }) });
    }
  }

  let nextIndex = 0;

  async function worker() {
    while (nextIndex < checks.length) {
      const check = checks[nextIndex];
      nextIndex += 1;

      try {
        const result = await head(check.url);
        const ok = result.statusCode >= 200 &&
          result.statusCode < 300 &&
          result.contentType.includes('image/svg+xml');

        if (!ok) {
          failures.push(`${check.theme}/${check.locale}: ${result.statusCode} ${result.contentType}`);
        }
      } catch (error) {
        failures.push(`${check.theme}/${check.locale}: ${error.message}`);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));

  if (failures.length > 0) {
    console.error('Apple CDN badge checks failed:');
    for (const failure of failures) {
      console.error(`- ${failure}`);
    }
    process.exit(1);
  }

  console.log(`Apple CDN badge checks passed for ${locales.length} locales x ${themes.length} themes.`);
})();
