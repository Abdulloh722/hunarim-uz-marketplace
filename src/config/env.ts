export const DEFAULT_APP_URL = 'https://hunarim.uz';

export interface ClientEnvConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseProjectName: string;
  appUrl: string;
  resolvedAppUrl: string;
  sentryDsn: string;
  isProduction: boolean;
  isSupabaseConfigured: boolean;
  errors: string[];
  warnings: string[];
}

export interface ValidateClientEnvOptions {
  isProduction?: boolean;
  strict?: boolean;
}

type RawClientEnv = Record<string, string | boolean | undefined>;

const ACCEPTED_PROJECT_NAMES = new Set(['hunarim-uz', 'hunarim-uz-production']);

const PLACEHOLDER_PATTERNS = [
  'YOUR_NEW_PROJECT_REF',
  'YOUR_NEW_SUPABASE_ANON_KEY',
  'YOUR_PROJECT_REF',
  'YOUR_SUPABASE_ANON_KEY',
  'REPLACE_ME',
  'EXAMPLE',
];

function readTrimmed(raw: RawClientEnv, key: string): string {
  const val = raw[key];
  return typeof val === 'string' ? val.trim() : '';
}

function isPlaceholder(value: string): boolean {
  const upper = value.toUpperCase();
  return PLACEHOLDER_PATTERNS.some((pattern) => upper.includes(pattern));
}

export function normalizeAppUrl(raw?: string): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed || isPlaceholder(trimmed)) {
    return DEFAULT_APP_URL;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return DEFAULT_APP_URL;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return cleanPath && cleanPath !== '/' ? `${parsed.origin}${cleanPath}` : parsed.origin;
  } catch {
    return DEFAULT_APP_URL;
  }
}

function isLocalhostUrl(parsed: URL): boolean {
  return (
    parsed.hostname === 'localhost' ||
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname === '::1'
  );
}

function validateUrl(
  key: string,
  value: string,
  options: { requireHttps: boolean; allowEmpty: boolean }
): string | null {
  if (!value) {
    return options.allowEmpty ? null : `${key} is required.`;
  }
  if (isPlaceholder(value)) {
    return `${key} still contains a placeholder value.`;
  }
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return `${key} is not a valid URL.`;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return `${key} must use https:// (or http:// in local development).`;
  }
  if (options.requireHttps && parsed.protocol !== 'https:' && !isLocalhostUrl(parsed)) {
    return `${key} must use https:// in production.`;
  }
  return null;
}

function isPrivilegedSupabaseKey(value: string): boolean {
  if (!value) return false;
  if (value.startsWith('sb_secret_')) return true;
  const parts = value.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const decodeBase64 =
      typeof globalThis.atob === 'function'
        ? (input: string) => globalThis.atob(input)
        : (input: string) => Buffer.from(input, 'base64').toString('utf8');
    const payload = JSON.parse(decodeBase64(padded)) as { role?: unknown };
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

export function validateClientEnv(
  raw: RawClientEnv,
  options: ValidateClientEnvOptions = {}
): ClientEnvConfig {
  const isProduction = Boolean(options.isProduction);
  const errors: string[] = [];
  const warnings: string[] = [];

  const supabaseUrl = readTrimmed(raw, 'VITE_SUPABASE_URL');
  const supabaseAnonKey = readTrimmed(raw, 'VITE_SUPABASE_ANON_KEY');
  const supabaseProjectName = readTrimmed(raw, 'VITE_SUPABASE_PROJECT_NAME');
  const appUrl = readTrimmed(raw, 'VITE_APP_URL');
  const sentryDsn = readTrimmed(raw, 'VITE_SENTRY_DSN');

  // Strict required-variable checks
  const supabaseUrlErr = validateUrl('VITE_SUPABASE_URL', supabaseUrl, {
    requireHttps: isProduction,
    allowEmpty: !isProduction,
  });
  if (supabaseUrlErr) {
    errors.push(supabaseUrlErr);
  }

  if (!supabaseAnonKey) {
    if (isProduction) {
      errors.push('VITE_SUPABASE_ANON_KEY is required.');
    }
  } else if (isPlaceholder(supabaseAnonKey)) {
    errors.push('VITE_SUPABASE_ANON_KEY still contains a placeholder value.');
  } else if (isPrivilegedSupabaseKey(supabaseAnonKey)) {
    errors.push(
      'VITE_SUPABASE_ANON_KEY must be a public anon/publishable key, not a privileged server key.'
    );
  }

  // Optional project isolation guard (matches existing workspace isolation behavior)
  if (supabaseProjectName && !ACCEPTED_PROJECT_NAMES.has(supabaseProjectName)) {
    errors.push('VITE_SUPABASE_PROJECT_NAME is not an allowed hunarim.uz project identifier.');
  } else if (!supabaseProjectName && supabaseUrl && supabaseAnonKey) {
    warnings.push(
      'VITE_SUPABASE_PROJECT_NAME is unset. Set it to "hunarim-uz" or "hunarim-uz-production" to enforce strict project isolation.'
    );
  }

  // Optional public app URL
  const appUrlErr = validateUrl('VITE_APP_URL', appUrl, {
    requireHttps: isProduction,
    allowEmpty: true,
  });
  if (appUrlErr) {
    errors.push(appUrlErr);
  }

  // Optional monitoring DSN (strictly https://)
  const sentryErr = validateUrl('VITE_SENTRY_DSN', sentryDsn, {
    requireHttps: true,
    allowEmpty: true,
  });
  if (sentryErr) {
    errors.push(sentryErr);
  }

  const hasValidProjectIsolation =
    !supabaseProjectName || ACCEPTED_PROJECT_NAMES.has(supabaseProjectName);

  const isSupabaseConfigured = Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      !supabaseUrlErr &&
      !isPlaceholder(supabaseAnonKey) &&
      !isPrivilegedSupabaseKey(supabaseAnonKey) &&
      hasValidProjectIsolation
  );

  if (options.strict && errors.length > 0) {
    throw new Error(
      `[hunarim.uz] Invalid client environment configuration: ${errors.join(' ')}`
    );
  }

  return {
    supabaseUrl: isSupabaseConfigured ? supabaseUrl : '',
    supabaseAnonKey: isSupabaseConfigured ? supabaseAnonKey : '',
    supabaseProjectName,
    appUrl,
    resolvedAppUrl: normalizeAppUrl(appUrlErr ? '' : appUrl),
    sentryDsn,
    isProduction,
    isSupabaseConfigured,
    errors,
    warnings,
  };
}

export function getAppBaseUrl(): string {
  return clientEnv.resolvedAppUrl;
}

function readViteMetaEnv(): RawClientEnv {
  try {
    const meta = (import.meta as unknown as { env?: RawClientEnv }).env;
    return meta ?? {};
  } catch {
    return {};
  }
}

const rawMetaEnv = readViteMetaEnv();
const isProdRuntime = rawMetaEnv.PROD === true || rawMetaEnv.MODE === 'production';
const isStrictRuntime = isProdRuntime && rawMetaEnv.VITE_STRICT_ENV === 'true';

export const clientEnv: ClientEnvConfig = validateClientEnv(rawMetaEnv, {
  isProduction: isProdRuntime,
  strict: isStrictRuntime,
});

// Surface clear, non-leaking diagnostics in production without printing variable values.
if (clientEnv.isProduction && clientEnv.errors.length > 0 && typeof console !== 'undefined') {
  console.error(
    `[hunarim.uz] Missing or invalid public environment variables: ${clientEnv.errors.join(' ')}`
  );
}
