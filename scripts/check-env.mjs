#!/usr/bin/env node
/**
 * Deployment environment check for hunarim.uz (Vercel / CI).
 * Never prints secret or key values — reports variable names and status only.
 *
 * Usage:
 *   node scripts/check-env.mjs           # audit current env (warn only if optional/dev)
 *   node scripts/check-env.mjs --strict  # exit 1 if required production VITE_* vars are missing/invalid
 */
import fs from 'node:fs';
import path from 'node:path';

const strict = process.argv.includes('--strict');

function loadDotEnvIfPresent(filename) {
  const fullPath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(fullPath)) return {};
  const out = {};
  const content = fs.readFileSync(fullPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

const fileEnv = {
  ...loadDotEnvIfPresent('.env'),
  ...loadDotEnvIfPresent('.env.local'),
  ...loadDotEnvIfPresent('.env.production'),
};

const env = { ...fileEnv, ...process.env };

const PLACEHOLDERS = ['YOUR_NEW_PROJECT_REF', 'YOUR_NEW_SUPABASE_ANON_KEY', 'YOUR_PROJECT_REF', 'YOUR_SUPABASE_ANON_KEY'];
const ACCEPTED_PROJECTS = new Set(['hunarim-uz', 'hunarim-uz-production']);
const errors = [];
const warnings = [];

function isPlaceholder(val) {
  return PLACEHOLDERS.some((p) => val.toUpperCase().includes(p));
}

function isServiceRoleKey(val) {
  if (!val) return false;
  if (val.startsWith('sb_secret_')) return true;
  const parts = val.split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

// 1. Check required public client variables
const supabaseUrl = (env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (env.VITE_SUPABASE_ANON_KEY || '').trim();
const projectName = (env.VITE_SUPABASE_PROJECT_NAME || '').trim();
const appUrl = (env.VITE_APP_URL || '').trim();
const sentryDsn = (env.VITE_SENTRY_DSN || '').trim();

if (!supabaseUrl || isPlaceholder(supabaseUrl)) {
  errors.push('VITE_SUPABASE_URL is missing or contains a placeholder.');
} else if (!supabaseUrl.startsWith('https://')) {
  errors.push('VITE_SUPABASE_URL must start with https:// for production.');
}

if (!supabaseAnonKey || isPlaceholder(supabaseAnonKey)) {
  errors.push('VITE_SUPABASE_ANON_KEY is missing or contains a placeholder.');
} else if (isServiceRoleKey(supabaseAnonKey)) {
  errors.push('VITE_SUPABASE_ANON_KEY must be a public anon key, NOT a privileged server key.');
}

if (!projectName) {
  warnings.push('VITE_SUPABASE_PROJECT_NAME is unset (recommended: "hunarim-uz-production").');
} else if (!ACCEPTED_PROJECTS.has(projectName)) {
  errors.push('VITE_SUPABASE_PROJECT_NAME is not an allowed hunarim.uz project identifier.');
}

if (!appUrl) {
  warnings.push('VITE_APP_URL is unset (recommended: "https://hunarim.uz").');
} else if (!appUrl.startsWith('https://') && strict) {
  errors.push('VITE_APP_URL must start with https:// in production.');
}

if (sentryDsn && !sentryDsn.startsWith('https://')) {
  errors.push('VITE_SENTRY_DSN must start with https:// when set.');
}

// 2. Ensure NO server-only secret was accidentally prefixed with VITE_
const forbiddenVitePatterns = ['SERVICE_ROLE', 'SECRET', 'PRIVATE', 'PASSWORD', 'SMTP_PASS', 'ESKIZ_PASSWORD', 'API_KEY'];
for (const key of Object.keys(env)) {
  if (!key.startsWith('VITE_')) continue;
  const upper = key.toUpperCase();
  if (forbiddenVitePatterns.some((pat) => upper.includes(pat))) {
    errors.push(`Forbidden client-exposed variable name detected: ${key} (remove the VITE_ prefix and move to server/Edge Function secrets).`);
  }
}

console.log('hunarim.uz Environment Check');
console.log('----------------------------');
if (warnings.length > 0) {
  for (const w of warnings) console.warn(`WARN:  ${w}`);
}
if (errors.length > 0) {
  for (const e of errors) console.error(`ERROR: ${e}`);
  if (strict) {
    process.exit(1);
  }
  console.log('Run with --strict in CI / Vercel production builds to fail on errors.');
} else {
  console.log('OK: All checked VITE_* client variables passed validation.');
}
