import * as implementation from './app-store-badge.js';

const api = implementation.default || window.AppStoreBadge;
export const {
  createAppStoreBadgeUrl, createAppStoreLink, createAppStoreBadgeHtml,
  getSupportedAppStoreBadgeLocales, renderAppStoreBadge, resolveAppStoreBadgeLocale,
  resolveAppStoreBadgeLocaleForTheme, resolveAppStoreBadgeTheme
} = api;
export default api;
