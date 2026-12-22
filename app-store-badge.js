(function() {
  'use strict';

  const BASE = 'https://toolbox.marketingtools.apple.com/api/v2/badges/';
  const DEFAULT_LOCALE = 'en-us';
  const DARK = '(prefers-color-scheme: dark)';
  const MISSING_MAC = new Set([
    'ar-ar', 'az-tr', 'bg-bg', 'cs-cz', 'el-gr', 'et-ee', 'hu-hu', 'lt-lt',
    'lv-lv', 'mt-mt', 'pl-pl', 'ro-ro', 'sk-sk', 'sl-si'
  ]);
  const LABELS = {
    ar: 'تنزيل من %s', da: 'Hent i %s', de: 'Im %s laden', en: 'Download on the %s',
    es: 'Descargar en %s', fi: 'Lataa %s ‑kaupasta', fr: 'Télécharger dans l’%s',
    hi: '%s से डाउनलोड करें', id: 'Unduh di %s', it: 'Scarica su %s',
    ja: '%s からダウンロード', ko: '%s에서 다운로드', nl: 'Download in de %s',
    no: 'Last ned fra %s', pl: 'Pobierz z %s', pt: 'Baixar na %s', 'pt-pt': 'Descarregar na %s',
    ru: 'Загрузить в %s', sv: 'Hämta i %s', th: 'ดาวน์โหลดบน %s',
    tr: '%s’dan indirin', 'zh-cn': '在 %s 下载', 'zh-tw': '在 %s 下載', 'zh-hk': '在 %s 下載'
  };

  const LOCALE_MAP = {
    'ar': 'ar-ar',
    'ar-ar': 'ar-ar',
    'ar-sa': 'ar-ar',
    'az': 'az-tr',
    'az-tr': 'az-tr',
    'bg': 'bg-bg',
    'bg-bg': 'bg-bg',
    'bn': 'bn-in',
    'bn-in': 'bn-in',
    'ca': 'ca-es',
    'ca-es': 'ca-es',
    'cs': 'cs-cz',
    'cs-cz': 'cs-cz',
    'da': 'da-dk',
    'da-dk': 'da-dk',
    'de': 'de-de',
    'de-de': 'de-de',
    'el': 'el-gr',
    'el-gr': 'el-gr',
    'en': 'en-us',
    'en-au': 'en-us',
    'en-ca': 'en-us',
    'en-gb': 'en-us',
    'en-us': 'en-us',
    'es': 'es-es',
    'es-es': 'es-es',
    'es-mx': 'es-mx',
    'et': 'et-ee',
    'et-ee': 'et-ee',
    'fil': 'tl-ph',
    'fi': 'fi-fi',
    'fi-fi': 'fi-fi',
    'fr': 'fr-fr',
    'fr-ca': 'fr-ca',
    'fr-fr': 'fr-fr',
    'gu': 'gu-in',
    'gu-in': 'gu-in',
    'he': 'he-il',
    'he-il': 'he-il',
    'hi': 'hi-in',
    'hi-in': 'hi-in',
    'hr': 'hr-hr',
    'hr-hr': 'hr-hr',
    'hu': 'hu-hu',
    'hu-hu': 'hu-hu',
    'id': 'id-id',
    'id-id': 'id-id',
    'it': 'it-it',
    'it-it': 'it-it',
    'iw': 'he-il',
    'ja': 'ja-jp',
    'ja-jp': 'ja-jp',
    'kn': 'kn-in',
    'kn-in': 'kn-in',
    'ko': 'ko-kr',
    'ko-kr': 'ko-kr',
    'lt': 'lt-lt',
    'lt-lt': 'lt-lt',
    'lv': 'lv-lv',
    'lv-lv': 'lv-lv',
    'ml': 'ml-in',
    'ml-in': 'ml-in',
    'mr': 'mr-in',
    'mr-in': 'mr-in',
    'ms': 'ms-my',
    'ms-my': 'ms-my',
    'mt': 'mt-mt',
    'mt-mt': 'mt-mt',
    'nb': 'no-no',
    'nn': 'no-no',
    'nl': 'nl-nl',
    'nl-nl': 'nl-nl',
    'no': 'no-no',
    'no-no': 'no-no',
    'or': 'or-in',
    'or-in': 'or-in',
    'pa': 'pa-in',
    'pa-in': 'pa-in',
    'pl': 'pl-pl',
    'pl-pl': 'pl-pl',
    'pt': 'pt-pt',
    'pt-br': 'pt-br',
    'pt-pt': 'pt-pt',
    'ro': 'ro-ro',
    'ro-ro': 'ro-ro',
    'ru': 'ru-ru',
    'ru-ru': 'ru-ru',
    'sk': 'sk-sk',
    'sk-sk': 'sk-sk',
    'sl': 'sl-si',
    'sl-si': 'sl-si',
    'sl-sl': 'sl-sl',
    'sv': 'sv-se',
    'sv-se': 'sv-se',
    'ta': 'ta-in',
    'ta-in': 'ta-in',
    'te': 'te-in',
    'te-in': 'te-in',
    'th': 'th-th',
    'th-th': 'th-th',
    'tl': 'tl-ph',
    'tl-ph': 'tl-ph',
    'tr': 'tr-tr',
    'tr-tr': 'tr-tr',
    'uk': 'uk-ua',
    'uk-ua': 'uk-ua',
    'ur': 'ur-in',
    'ur-in': 'ur-in',
    'vi': 'vi-vn',
    'vi-vn': 'vi-vn',
    'zh': 'zh-cn',
    'zh-cn': 'zh-cn',
    'zh-hans': 'zh-cn',
    'zh-hant': 'zh-tw',
    'zh-hk': 'zh-hk',
    'zh-mo': 'zh-hk',
    'zh-sg': 'zh-cn',
    'zh-tw': 'zh-tw'
  };

  function resolveAppStoreBadgeLocale(languages) {
    const candidates = Array.isArray(languages) && languages.length ? languages : [
      typeof document !== 'undefined' && document.documentElement.lang,
      ...(typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : [])
    ];
    for (const language of candidates) {
      const code = String(language || '').trim().toLowerCase().replace(/_/g, '-');
      if (Object.prototype.hasOwnProperty.call(LOCALE_MAP, code)) return LOCALE_MAP[code];
      if (/^zh-hant-(hk|mo)\b/.test(code)) return 'zh-hk';
      if (/^zh-hant\b/.test(code)) return 'zh-tw';
      const base = code.split('-')[0];
      if (Object.prototype.hasOwnProperty.call(LOCALE_MAP, base)) return LOCALE_MAP[base];
    }
    return DEFAULT_LOCALE;
  }

  function resolveAppStoreBadgeTheme(scheme) {
    if (scheme === 'dark' || scheme === 'white') return 'white';
    if (scheme === 'light' || scheme === 'black') return 'black';
    return typeof window !== 'undefined' && window.matchMedia && window.matchMedia(DARK).matches ? 'white' : 'black';
  }

  function getSupportedAppStoreBadgeLocales() {
    return [...new Set(Object.values(LOCALE_MAP))].sort();
  }

  function resolveAppStoreBadgeLocaleForTheme(locale, theme, platform) {
    const code = resolveAppStoreBadgeLocale([locale]);
    if (platform === 'mac' && code === 'zh-tw') return 'zh-hk';
    if (code === 'hi-in' || (platform === 'mac' && MISSING_MAC.has(code)) ||
        (code === 'cs-cz' && resolveAppStoreBadgeTheme(theme) === 'white')) return DEFAULT_LOCALE;
    return code;
  }

  function createAppStoreBadgeUrl({ theme = 'black', locale, platform, releaseDate } = {}) {
    const color = resolveAppStoreBadgeTheme(theme);
    const code = resolveAppStoreBadgeLocaleForTheme(locale, color, platform);
    const product = platform === 'mac' ? 'mac-app-store' : 'app-store';
    const query = releaseDate ? '?releaseDate=' + encodeURIComponent(releaseDate) : '';
    return BASE + 'download-on-the-' + product + '/' + color + '/' + code + query;
  }

  function createAppStoreLink({ appId, appName, href } = {}) {
    if (href) {
      try {
        const url = new URL(href);
        if (url.origin === 'https://apps.apple.com' && !url.username && !url.password &&
            /^https:\/\/apps\.apple\.com\//i.test(href) && !/[\s\\\x00-\x1f]/.test(href)) return String(href);
      } catch { /* Use the numeric ID when the override is invalid. */ }
    }
    const id = String(appId || '').trim();
    if (!/^\d+$/.test(id)) return '#';
    const slug = String(appName || '').toLowerCase().replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return 'https://apps.apple.com/app/' + (slug ? slug + '/' : '') + 'id' + id;
  }

  function asset(value) {
    if (!value) return '';
    const src = String(value);
    if (/^[a-z][a-z0-9+.-]*:|^\/\/|[\\\x00-\x20]/i.test(src)) {
      throw new TypeError('Use a relative or root-relative badge path');
    }
    return src;
  }

  // A single plan keeps static HTML and client rendering in sync.
  function plan(opts) {
    const href = createAppStoreLink(opts);
    if (href === '#') return null;
    const locale = resolveAppStoreBadgeLocale(opts.locale ? [opts.locale] : undefined);
    const theme = resolveAppStoreBadgeTheme(opts.theme);
    const label = LABELS[locale] || LABELS[locale.split('-')[0]] || LABELS.en;
    const alt = opts.alt || label.replace('%s', opts.platform === 'mac' ? 'Mac App Store' : 'App Store');
    const local = asset(opts.src);
    const backup = asset(opts.fallbackSrc);
    const url = (color, code) => createAppStoreBadgeUrl({ ...opts, theme: color, locale: code });
    const sources = local ? [local, backup] :
      [url(theme, locale), backup, url(theme, DEFAULT_LOCALE), url('black', DEFAULT_LOCALE)];
    const link = { href, target: opts.target || '_blank', rel: opts.rel || 'noopener noreferrer' };
    const image = { alt, decoding: 'async' };
    if (opts.loading) image.loading = opts.loading;
    for (const key of ['width', 'height']) {
      if (/^[1-9]\d*$/.test(String(opts[key]))) image[key] = opts[key];
    }
    return { link, image, sources: [...new Set(sources.filter(Boolean))] };
  }

  function attributes(values) {
    return Object.entries(values).map(([key, value]) => {
      const escaped = String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
        .replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return ' ' + key + '="' + escaped + '"';
    }).join('');
  }

  function definedOptions(options) {
    const values = { ...options };
    for (const key of Object.keys(values)) {
      if (values[key] === undefined) delete values[key];
    }
    return values;
  }

  function createAppStoreBadgeHtml(options = {}) {
    const badge = plan({ locale: DEFAULT_LOCALE, theme: 'black', ...definedOptions(options) });
    if (!badge) throw new TypeError('A numeric appId or an App Store href is required');
    return '<a' + attributes(badge.link) + '><img' +
      attributes({ ...badge.image, src: badge.sources[0] }) + '></a>';
  }

  const attrs = {
    'app-id': 'appId', 'app-name': 'appName', 'release-date': 'releaseDate',
    'fallback-src': 'fallbackSrc', locale: 'locale', theme: 'theme', platform: 'platform',
    alt: 'alt', loading: 'loading', target: 'target', rel: 'rel', href: 'href',
    src: 'src', width: 'width', height: 'height',
    appid: 'appId', appname: 'appName', releasedate: 'releaseDate'
  };

  function readOptions(element) {
    const options = {};
    for (const [name, key] of Object.entries(attrs)) {
      const value = element.getAttribute(name);
      if (value !== null && options[key] === undefined) options[key] = value;
    }
    return options;
  }

  function renderAppStoreBadge(target, options) {
    if (!target) return null;
    let current = { ...readOptions(target), ...definedOptions(options) };
    const link = document.createElement('a');
    const handle = { element: target, link, update };

    function update(changes) {
      const next = { ...current, ...changes };
      const badge = plan(next);
      if (!badge) return null;
      current = next;
      Object.assign(link, badge.link);
      const image = document.createElement('img');
      Object.assign(image, badge.image);
      let index = 0;
      image.onerror = () => {
        if (handle.image !== image) return;
        if (++index < badge.sources.length) image.src = badge.sources[index];
        else link.textContent = badge.image.alt;
      };
      handle.image = image;
      link.textContent = '';
      link.appendChild(image);
      image.src = badge.sources[0];
      return handle;
    }

    if (!update()) return null;
    target.textContent = '';
    target.appendChild(link);
    return handle;
  }

  if (typeof customElements !== 'undefined' && !customElements.get('app-store-badge')) {
    class AppStoreBadgeElement extends HTMLElement {
      static get observedAttributes() { return Object.keys(attrs); }

      connectedCallback() {
        this._media = window.matchMedia && window.matchMedia(DARK);
        this._onTheme = () => {
          if (!['black', 'white', 'light', 'dark'].includes(this.getAttribute('theme'))) {
            if (this._badge) this._badge.update();
          }
        };
        if (this._media && this._media.addEventListener) this._media.addEventListener('change', this._onTheme);
        else if (this._media) this._media.addListener(this._onTheme);
        this._render();
      }

      disconnectedCallback() {
        if (this._media && this._media.removeEventListener) this._media.removeEventListener('change', this._onTheme);
        else if (this._media) this._media.removeListener(this._onTheme);
        this._media = null;
      }

      attributeChangedCallback(name, before, after) {
        if (this.isConnected && before !== after && this._onTheme) this._render();
      }

      _render() {
        const options = readOptions(this);
        for (const key of ['appId', 'appName', 'releaseDate']) {
          if (options[key] == null) options[key] = this[key];
        }
        const badge = renderAppStoreBadge(this, options);
        if (!badge && this._badge) this.textContent = '';
        this._badge = badge;
      }
    }
    customElements.define('app-store-badge', AppStoreBadgeElement);
  }

  const api = {
    createAppStoreBadgeUrl, createAppStoreLink, createAppStoreBadgeHtml,
    getSupportedAppStoreBadgeLocales, renderAppStoreBadge, resolveAppStoreBadgeLocale,
    resolveAppStoreBadgeLocaleForTheme, resolveAppStoreBadgeTheme
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.AppStoreBadge = api;
})();
