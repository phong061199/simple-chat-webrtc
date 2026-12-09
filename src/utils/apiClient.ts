const SERVER_URL_STORAGE_KEY = 'simple_chat_api_base_url';

let runtimeResolvedServerUrl: string | null = null;

export function getConfiguredServerUrl(): string {
  if (runtimeResolvedServerUrl) {
    return runtimeResolvedServerUrl;
  }
  try {
    const saved = localStorage.getItem(SERVER_URL_STORAGE_KEY);
    if (saved && saved.trim()) {
      return saved.trim().replace(/\/+$/, '');
    }
  } catch {
    // Ignore storage read errors
  }
  return '';
}

export function setConfiguredServerUrl(url: string): string {
  const clean = url.trim().replace(/\/+$/, '');
  runtimeResolvedServerUrl = clean;
  try {
    if (clean) {
      localStorage.setItem(SERVER_URL_STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(SERVER_URL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage write errors
  }
  return clean;
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const custom = getConfiguredServerUrl();
  if (custom) {
    return `${custom}${normalized}`;
  }
  return normalized;
}

export function wsUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const custom = getConfiguredServerUrl();
  if (custom) {
    return `${custom.replace(/^http/i, 'ws')}${normalized}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${normalized}`;
}
