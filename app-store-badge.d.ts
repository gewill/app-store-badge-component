export type Platform = 'app' | 'mac';
export type Theme = 'black' | 'white' | 'auto' | 'dark' | 'light';
export interface BadgeOptions {
  appId?: string | number;
  appName?: string;
  href?: string;
  platform?: Platform;
  locale?: string;
  theme?: Theme;
  releaseDate?: string | number;
  alt?: string;
  src?: string;
  fallbackSrc?: string;
  loading?: 'lazy' | 'eager';
  width?: number;
  height?: number;
  target?: string;
  rel?: string;
}
export interface BadgeHandle {
  element: HTMLElement;
  link: HTMLAnchorElement;
  image: HTMLImageElement;
  update(options?: BadgeOptions): BadgeHandle | null;
}
export function createAppStoreBadgeUrl(options?: BadgeOptions): string;
export function createAppStoreLink(options?: BadgeOptions): string;
export function createAppStoreBadgeHtml(options: BadgeOptions): string;
export function getSupportedAppStoreBadgeLocales(): string[];
export function renderAppStoreBadge(target: HTMLElement | null, options?: BadgeOptions): BadgeHandle | null;
export function resolveAppStoreBadgeLocale(languages?: readonly string[]): string;
export function resolveAppStoreBadgeLocaleForTheme(locale: string, theme?: Theme, platform?: Platform): string;
export function resolveAppStoreBadgeTheme(scheme?: Theme): 'black' | 'white';
declare global {
  interface Window {
    AppStoreBadge: typeof import('./app-store-badge.js');
  }
}
