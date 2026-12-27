const PANEL_ROOT_PATH = '/';

function currentOrigin(): string | null {
  const location = globalThis.location;
  return location?.origin ?? null;
}

function isRejectedPrefix(value: string): boolean {
  return value.startsWith('//') || value.startsWith('/\\');
}

export function safePanelPath(value: string | null | undefined): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const candidate = value.trim();
  if (!candidate.startsWith('/') || isRejectedPrefix(candidate)) {
    return null;
  }

  return candidate;
}

function sameOriginPanelPath(value: string, origin: string): string | null {
  if (isRejectedPrefix(value)) {
    return null;
  }

  try {
    const url = new URL(value);
    if (url.origin !== origin) {
      return null;
    }
    return safePanelPath(`${url.pathname}${url.search}${url.hash}`);
  } catch {
    return null;
  }
}

export function resolveReturnPath(
  value: string | null | undefined,
  fallback: string = PANEL_ROOT_PATH,
): string {
  const safeFallback = safePanelPath(fallback) ?? PANEL_ROOT_PATH;
  const direct = safePanelPath(value);
  if (direct) {
    return direct;
  }

  if (typeof value !== 'string') {
    return safeFallback;
  }

  const origin = currentOrigin();
  if (!origin) {
    return safeFallback;
  }

  return sameOriginPanelPath(value.trim(), origin) ?? safeFallback;
}
