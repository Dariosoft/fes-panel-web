const DEFAULT_API_BASE_URL = 'https://api.friendly-e-shop.duckdns.org';

declare global {
  interface Window {
    __APP_CONFIG__?: { apiBaseUrl?: string };
  }
}

export const environment = {
  apiBaseUrl:
    (typeof window !== 'undefined' && window.__APP_CONFIG__?.apiBaseUrl) ||
    DEFAULT_API_BASE_URL,
};
