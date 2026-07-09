(function() {
  'use strict';

  var BADGE_BASE_URL = 'https://toolbox.marketingtools.apple.com/api/v2/badges/download-on-the-app-store';
  var DEFAULT_LOCALE = 'en-us';
  var DEFAULT_THEME = 'black';
  var FALLBACK_ALT = 'Download on the App Store';
  var THEME_LOCALE_FALLBACKS = {
    white: {
      'cs-cz': DEFAULT_LOCALE
    }
  };

  var LOCALE_MAP = {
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

  function normalizeLanguageCode(language) {
    return String(language || '').trim().toLowerCase().replace(/_/g, '-');
  }

  function resolveAppStoreBadgeLocale(languages) {
    var candidates = languages;

    if (!Array.isArray(candidates) || candidates.length === 0) {
      if (typeof document !== 'undefined') {
        var htmlLang = document.documentElement.getAttribute('lang');
        if (htmlLang) {
          candidates = [htmlLang];
        }
      }
    }

    if (!Array.isArray(candidates) || candidates.length === 0) {
      if (typeof navigator !== 'undefined') {
        candidates = navigator.languages || [navigator.language || navigator.userLanguage];
      } else {
        candidates = [];
      }
    }

    for (var i = 0; i < candidates.length; i += 1) {
      var code = normalizeLanguageCode(candidates[i]);
      if (!code) continue;

      if (LOCALE_MAP[code]) return LOCALE_MAP[code];

      if (code.indexOf('zh-hans') === 0) return 'zh-cn';
      if (code.indexOf('zh-hant') === 0) return 'zh-tw';

      var baseCode = code.split('-')[0];
      if (LOCALE_MAP[baseCode]) return LOCALE_MAP[baseCode];
    }

    return DEFAULT_LOCALE;
  }

  function resolveAppStoreBadgeTheme(colorScheme) {
    if (colorScheme === 'dark') return 'white';
    if (colorScheme === 'light') return 'black';

    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'white' : 'black';
    }

    return DEFAULT_THEME;
  }

  function getSupportedAppStoreBadgeLocales() {
    var seen = {};
    return Object.keys(LOCALE_MAP)
      .map(function(key) {
        return LOCALE_MAP[key];
      })
      .filter(function(locale) {
        if (seen[locale]) return false;
        seen[locale] = true;
        return true;
      })
      .sort();
  }

  function resolveAppStoreBadgeLocaleForTheme(locale, theme) {
    var normalizedLocale = locale || DEFAULT_LOCALE;
    var normalizedTheme = theme || DEFAULT_THEME;
    var themeFallbacks = THEME_LOCALE_FALLBACKS[normalizedTheme] || {};
    return themeFallbacks[normalizedLocale] || normalizedLocale;
  }

  function createAppStoreBadgeUrl(options) {
    var opts = options || {};
    var theme = opts.theme || DEFAULT_THEME;
    var locale = resolveAppStoreBadgeLocaleForTheme(opts.locale || DEFAULT_LOCALE, theme);
    var url = BADGE_BASE_URL + '/' + encodeURIComponent(theme) + '/' + encodeURIComponent(locale);

    if (opts.releaseDate) {
      url += '?releaseDate=' + encodeURIComponent(opts.releaseDate);
    }

    return url;
  }

  function createAppStoreLink(options) {
    var opts = options || {};
    var appId = String(opts.appId || '').trim();
    var fallbackName = 'app';

    if (typeof document !== 'undefined') {
      var brandNode = document.getElementById('app-name');
      fallbackName = (brandNode && brandNode.textContent) || document.title.split('-')[0] || fallbackName;
    }

    var appName = String(opts.appName || fallbackName)
      .trim()
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'app';

    if (!appId) return '#';

    return 'https://apps.apple.com/us/app/' + appName + '/id' + encodeURIComponent(appId) +
      '?itscg=30200&itsct=apps_box_badge&mttnsubad=' + encodeURIComponent(appId);
  }

  function renderAppStoreBadge(target, options) {
    if (!target) return null;

    var opts = options || {};
    var appId = String(opts.appId || '').trim();
    if (!appId) return null;

    var link = document.createElement('a');
    var image = document.createElement('img');
    var appName = opts.appName || target.getAttribute('app-name') || target.getAttribute('appname');
    var releaseDate = opts.releaseDate || target.getAttribute('release-date') || '';
    var rawLocale = opts.locale || target.getAttribute('locale');
    var locale = rawLocale ? resolveAppStoreBadgeLocale([rawLocale]) : resolveAppStoreBadgeLocale();
    var theme = opts.theme || target.getAttribute('theme') || resolveAppStoreBadgeTheme();
    var fallbackStep = 0;

    link.href = createAppStoreLink({ appId: appId, appName: appName });
    link.target = opts.target || target.getAttribute('target') || '_blank';
    link.rel = opts.rel || target.getAttribute('rel') || 'noopener noreferrer';
    image.alt = opts.alt || target.getAttribute('alt') || FALLBACK_ALT;
    image.decoding = 'async';
    if (opts.loading || target.getAttribute('loading')) {
      image.loading = opts.loading || target.getAttribute('loading');
    }

    function setBadge(nextTheme, nextLocale) {
      theme = nextTheme || theme;
      locale = nextLocale || locale;
      image.src = createAppStoreBadgeUrl({
        theme: theme,
        locale: locale,
        releaseDate: releaseDate
      });
    }

    image.addEventListener('error', function() {
      if (fallbackStep === 0 && locale !== DEFAULT_LOCALE) {
        fallbackStep = 1;
        setBadge(theme, DEFAULT_LOCALE);
        return;
      }

      if (fallbackStep < 2 && (theme !== DEFAULT_THEME || locale !== DEFAULT_LOCALE)) {
        fallbackStep = 2;
        setBadge(DEFAULT_THEME, DEFAULT_LOCALE);
      }
    });

    link.appendChild(image);
    target.textContent = '';
    target.appendChild(link);
    setBadge(theme, locale);

    return {
      element: target,
      link: link,
      image: image,
      update: function(nextOptions) {
        var next = nextOptions || {};
        fallbackStep = 0;
        releaseDate = next.releaseDate || releaseDate;
        setBadge(next.theme || theme, next.locale || locale);
      }
    };
  }

  if (typeof HTMLElement !== 'undefined' && typeof customElements !== 'undefined') {
    class AppStoreBadgeElement extends HTMLElement {
      connectedCallback() {
        var appId = this.getAttribute('app-id') || this.getAttribute('appid') || this.appId;
        if (!appId) return;

        this._badge = renderAppStoreBadge(this, {
          appId: appId,
          appName: this.getAttribute('app-name') || this.getAttribute('appname') || this.appName,
          releaseDate: this.getAttribute('release-date') || this.getAttribute('releasedate') || this.releaseDate,
          alt: this.getAttribute('alt'),
          loading: this.getAttribute('loading')
        });

        if (!this._themeMedia && window.matchMedia) {
          this._themeMedia = window.matchMedia('(prefers-color-scheme: dark)');
          this._themeListener = this._handleThemeChange.bind(this);
          if (this._themeMedia.addEventListener) {
            this._themeMedia.addEventListener('change', this._themeListener);
          } else if (this._themeMedia.addListener) {
            this._themeMedia.addListener(this._themeListener);
          }
        }
      }

      disconnectedCallback() {
        if (!this._themeMedia || !this._themeListener) return;
        if (this._themeMedia.removeEventListener) {
          this._themeMedia.removeEventListener('change', this._themeListener);
        } else if (this._themeMedia.removeListener) {
          this._themeMedia.removeListener(this._themeListener);
        }
      }

      _handleThemeChange(event) {
        if (!this._badge) return;
        this._badge.update({
          theme: event.matches ? 'white' : 'black',
          locale: resolveAppStoreBadgeLocale()
        });
      }
    }

    if (!customElements.get('app-store-badge')) {
      customElements.define('app-store-badge', AppStoreBadgeElement);
    }
  }

  window.AppStoreBadge = {
    createAppStoreBadgeUrl: createAppStoreBadgeUrl,
    createAppStoreLink: createAppStoreLink,
    getSupportedAppStoreBadgeLocales: getSupportedAppStoreBadgeLocales,
    renderAppStoreBadge: renderAppStoreBadge,
    resolveAppStoreBadgeLocale: resolveAppStoreBadgeLocale,
    resolveAppStoreBadgeLocaleForTheme: resolveAppStoreBadgeLocaleForTheme,
    resolveAppStoreBadgeTheme: resolveAppStoreBadgeTheme
  };
})();
