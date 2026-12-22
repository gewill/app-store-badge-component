const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const api = require('..');
const id = '6445909382';

test('neutral links preserve explicit storefront and campaign parameters', () => {
  assert.equal(api.createAppStoreLink({ appId: id }), 'https://apps.apple.com/app/id' + id);
  const href = 'https://apps.apple.com/cn/app/id123?pt=10&ct=hero%20A&mt=8';
  assert.equal(api.createAppStoreLink({ href }), href);
  assert.match(api.createAppStoreBadgeHtml({ href }), /pt=10&amp;ct=hero%20A&amp;mt=8/);
  for (const href of ['javascript:alert(1)', 'https://apps.apple.com.example/', 'https://a@apps.apple.com/']) {
    assert.throws(() => api.createAppStoreBadgeHtml({ href }), TypeError);
  }
  assert.equal(api.createAppStoreLink({ appId: 'abc' }), '#');
});

test('aliases, regional preferences and supported resource combinations', () => {
  for (const [input, output] of Object.entries({
    zh_Hant_HK: 'zh-hk', 'zh-Hant-TW': 'zh-tw', 'zh-Hans': 'zh-cn', hi: 'hi-in',
    pt: 'pt-pt', 'pt-BR': 'pt-br', 'nb-NO': 'no-no', ja: 'ja-jp', 'fr-CA': 'fr-ca'
  })) assert.equal(api.resolveAppStoreBadgeLocale(['unknown', input]), output);
  assert.match(api.createAppStoreBadgeUrl({ platform: 'mac', locale: 'zh-TW' }), /mac-app-store\/black\/zh-hk$/);
  assert.match(api.createAppStoreBadgeUrl({ locale: 'cs', theme: 'white' }), /white\/en-us$/);
  assert.match(api.createAppStoreBadgeUrl({ locale: 'ja', releaseDate: '1&2' }), /ja-jp\?releaseDate=1%262$/);
  for (const platform of ['app', 'mac']) {
    for (const theme of ['white', 'black']) {
      const locales = api.getSupportedAppStoreBadgeLocales();
      for (const locale of locales) {
        const dest = api.resolveAppStoreBadgeLocaleForTheme(locale, theme, platform);
        assert.ok(locales.includes(dest));
        assert.equal(api.resolveAppStoreBadgeLocaleForTheme(dest, theme, platform), dest);
      }
    }
  }
});

test('static markup escapes attributes and works entirely with local assets', () => {
  const html = api.createAppStoreBadgeHtml({ appId: id, platform: 'mac', src: '/assets/mac.svg',
    alt: 'a" onerror="bad<script>&', height: 40, loading: 'lazy' });
  assert.match(html, /src="\/assets\/mac.svg"/);
  assert.match(html, /height="40"/);
  assert.match(html, /a&quot; onerror=&quot;bad&lt;script&gt;&amp;/);
  assert.doesNotMatch(html, /marketingtools|<script| onerror="/);
  for (const src of ['javascript:alert(1)', '//example.org/a', '/\\evil', 'https://example.org/a']) {
    assert.throws(() => api.createAppStoreBadgeHtml({ appId: id, src }), TypeError);
  }
  assert.match(api.createAppStoreBadgeHtml({ appId: id, locale: 'hi' }), /डाउनलोड/);
  assert.match(api.createAppStoreBadgeHtml({ appId: id, locale: 'zh-Hans', platform: 'mac' }), /在 Mac App Store 下载/);
});

// Small DOM doubles exercise lifecycle methods without launching a browser.
function fixture(legacy = false) {
  class Element {
    attrs = { 'app-id': id };
    isConnected = true;
    getAttribute(name) { return this.attrs[name] ?? null; }
    appendChild(child) { this.child = child; }
  }
  let Component;
  const listeners = new Set();
  const media = {
    matches: false,
    addEventListener: (_, fn) => listeners.add(fn),
    removeEventListener: (_, fn) => listeners.delete(fn)
  };
  const context = {
    URL, HTMLElement: Element, window: { matchMedia: () => media },
    document: { createElement: () => new Element(), documentElement: { lang: 'en' } },
    customElements: { get: () => Component, define: (_, cls) => { Component = cls; } }
  };
  vm.createContext(context);
  if (legacy) {
    vm.runInContext('delete Object.hasOwn', context);
    media.addListener = fn => listeners.add(fn);
    media.removeListener = fn => listeners.delete(fn);
    delete media.addEventListener;
    delete media.removeEventListener;
  }
  vm.runInContext(fs.readFileSync(require.resolve('..'), 'utf8'), context);
  return { component: new Component(), media, listeners, document: context.document, api: context.window.AppStoreBadge };
}

test('fixed theme, explicit locale, late attributes and reconnect', () => {
  const { component: el, media, listeners } = fixture();
  el.attrs.locale = 'ja';
  el.attrs.theme = 'black';
  el.connectedCallback();
  media.matches = true;
  listeners.forEach(fn => fn());
  assert.match(el.child.child.src, /black\/ja-jp$/);
  delete el.attrs.theme;
  el.attributeChangedCallback('theme', 'black', null);
  assert.match(el.child.child.src, /white\/ja-jp$/);
  el.disconnectedCallback();
  assert.equal(listeners.size, 0);
  el.connectedCallback();
  assert.equal(listeners.size, 1);
  media.matches = false;
  listeners.forEach(fn => fn());
  assert.match(el.child.child.src, /black\/ja-jp$/);
  el.attrs['app-id'] = '123';
  el.attributeChangedCallback('app-id', id, '123');
  assert.match(el.child.href, /id123$/);
});

test('fallback paths are finite, stale errors ignored, updates restore requested locale', () => {
  const { api, component } = fixture();
  const handle = api.renderAppStoreBadge(component, { theme: 'white', locale: 'ja', fallbackSrc: '/ja.svg' });
  const old = handle.image;
  old.onerror();
  assert.equal(old.src, '/ja.svg');
  old.onerror();
  assert.match(old.src, /white\/en-us$/);
  old.onerror();
  assert.match(old.src, /black\/en-us$/);
  old.onerror();
  assert.match(handle.link.textContent, /ダウンロード/);
  handle.update({ theme: 'black' });
  assert.match(handle.image.src, /black\/ja-jp$/);
  handle.update({ locale: 'de', appId: '456' });
  old.onerror();
  assert.match(handle.image.src, /black\/de-de$/);
  assert.match(handle.link.href, /id456$/);
  handle.update({ src: 'badge.svg', fallbackSrc: '' });
  handle.image.onerror();
  assert.match(handle.link.textContent, /laden/);
});

test('ESM and CommonJS produce identical markup', async () => {
  const esm = await import('app-store-badge-component');
  const options = { appId: id, locale: 'zh-Hant', theme: 'white', platform: 'mac' };
  assert.equal(esm.default, api);
  assert.equal(esm.createAppStoreBadgeHtml(options), api.createAppStoreBadgeHtml(options));
});

test('legacy browser APIs support rendering and theme updates', () => {
  const { component, media, listeners } = fixture(true);
  component.attrs.locale = 'ja';
  component.connectedCallback();
  assert.match(component.child.child.src, /black\/ja-jp$/);
  media.matches = true;
  listeners.forEach(fn => fn());
  assert.match(component.child.child.src, /white\/ja-jp$/);
  component.disconnectedCallback();
  assert.equal(listeners.size, 0);
});

test('undefined options preserve build defaults and element attributes', () => {
  const { api, component, document, media } = fixture();
  document.documentElement.lang = 'fr';
  media.matches = true;
  const options = { appId: id, locale: undefined, theme: undefined };
  assert.match(api.createAppStoreBadgeHtml(options), /black\/en-us"/);
  component.attrs.locale = 'ja';
  component.attrs.theme = 'black';
  const handle = api.renderAppStoreBadge(component, options);
  assert.match(handle.image.src, /black\/ja-jp$/);
  handle.update({ locale: undefined });
  assert.match(handle.image.src, /black\/fr-fr$/);
});
