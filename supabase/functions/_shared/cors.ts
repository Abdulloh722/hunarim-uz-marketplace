// Shared CORS allowlist, origin validation, and safe request helpers for hunarim.uz Edge Functions.
// Zero Node/DOM/Deno globals — safe across Supabase Edge Functions and node:test.

export type EnvGetter = (name: string) => string | undefined;

const DEFAULT_ALLOWED_HOST_PATTERNS: readonly RegExp[] = [
  /^hunarim\.uz$/i,
  /^www\.hunarim\.uz$/i,
  /^[a-z0-9-]+\.hunarim\.uz$/i,
  /^[a-z0-9-]+\.vercel\.app$/i,
];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuidString(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function isProductionRuntime(getEnv: EnvGetter): boolean {
  const env = (getEnv('APP_ENV') ?? getEnv('DENO_ENV') ?? getEnv('NODE_ENV') ?? '')
    .trim()
    .toLowerCase();
  return env === 'production' || env === 'prod';
}

function getExtraAllowedOrigins(getEnv: EnvGetter): Set<string> {
  const set = new Set<string>();
  const appUrl = (getEnv('APP_URL') ?? '').trim();
  if (appUrl) {
    try {
      set.add(new URL(appUrl).origin.toLowerCase());
    } catch {
      // Ignore malformed APP_URL safely
    }
  }
  const extra = (getEnv('CORS_ALLOWED_ORIGINS') ?? '').trim();
  if (extra) {
    for (const part of extra.split(',')) {
      const cleaned = part.trim();
      if (!cleaned) continue;
      try {
        set.add(new URL(cleaned).origin.toLowerCase());
      } catch {
        // Ignore malformed entry safely
      }
    }
  }
  return set;
}

export function isAllowedOrigin(origin: string | null | undefined, getEnv: EnvGetter): boolean {
  if (!origin) return false;
  let parsed: URL;
  try {
    parsed = new URL(origin.trim());
  } catch {
    return false;
  }

  const normalizedOrigin = parsed.origin.toLowerCase();
  if (getExtraAllowedOrigins(getEnv).has(normalizedOrigin)) {
    return true;
  }

  if (parsed.protocol === 'https:') {
    if (DEFAULT_ALLOWED_HOST_PATTERNS.some((re) => re.test(parsed.hostname))) {
      return true;
    }
  }

  if (!isProductionRuntime(getEnv)) {
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
  }

  return false;
}

export function buildCorsHeaders(
  req: Request,
  getEnv: EnvGetter,
  methods = 'POST, OPTIONS'
): Record<string, string> {
  const origin = req.headers.get('Origin');
  const headers: Record<string, string> = {
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Max-Age': '86400',
  };

  if (origin && isAllowedOrigin(origin, getEnv)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

export function handleCorsPreflight(
  req: Request,
  getEnv: EnvGetter,
  methods = 'POST, OPTIONS'
): Response | null {
  if (req.method !== 'OPTIONS') return null;
  const origin = req.headers.get('Origin');
  if (origin && !isAllowedOrigin(origin, getEnv)) {
    return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json', 'Vary': 'Origin' },
    });
  }
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(req, getEnv, methods),
  });
}

export function isTrustedRedirectUrl(rawUrl: string | undefined, getEnv: EnvGetter): boolean {
  if (!rawUrl) return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.username || parsed.password) return false;
  return isAllowedOrigin(parsed.origin, getEnv);
}
