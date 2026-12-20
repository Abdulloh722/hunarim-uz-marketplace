#!/usr/bin/env node
/**
 * Static client-bundle secret hygiene check for hunarim.uz.
 * Ensures no server-only secret env variable names or forbidden VITE_ secret
 * prefixes appear in src/ (non-test code) or the built dist/ bundle.
 * Never prints matched secret values.
 */
import fs from 'node:fs';
import path from 'node:path';

const SERVER_ONLY_NAMES = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'CLICK_SECRET_KEY',
  'PAYME_KEY',
  'PAYME_TEST_KEY',
  'UZUM_SECRET_KEY',
  'UZUM_API_KEY',
  'ESKIZ_PASSWORD',
  'SMTP_PASS',
  'SMTP_HTTP_API_KEY',
  'OTP_HASH_PEPPER',
  'CORS_ALLOWED_ORIGINS',
];

const FORBIDDEN_VITE_REGEX =
  /\bVITE_[A-Z0-9_]*(SERVICE_ROLE|SECRET|PRIVATE|PASSWORD|SMTP_PASS|ESKIZ_PASSWORD|API_KEY)[A-Z0-9_]*\b/g;

const HIGH_CONFIDENCE_TOKEN_REGEX =
  /\b(sk-[a-zA-Z0-9_-]{24,}|ghp_[a-zA-Z0-9]{30,}|sb_secret_[a-zA-Z0-9_-]{16,}|AIza[0-9A-Za-z_-]{35})\b/;

const TEXT_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.jsx', '.html', '.css', '.json']);

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      walk(full, out);
    } else if (TEXT_EXTENSIONS.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

const root = process.cwd();
const findings = [];

const scanTargets = [
  { label: 'src', dir: path.join(root, 'src'), skipTests: true },
  { label: 'dist', dir: path.join(root, 'dist'), skipTests: false },
];

for (const target of scanTargets) {
  if (!fs.existsSync(target.dir)) continue;
  for (const file of walk(target.dir)) {
    if (target.skipTests && /\.test\.tsx?$/.test(file)) continue;
    const rel = path.relative(root, file);
    const content = fs.readFileSync(file, 'utf8');

    for (const secretName of SERVER_ONLY_NAMES) {
      if (content.includes(secretName)) {
        findings.push(`${rel}: references server-only secret identifier "${secretName}"`);
      }
    }

    const viteMatches = content.match(FORBIDDEN_VITE_REGEX);
    if (viteMatches && viteMatches.length > 0) {
      const unique = [...new Set(viteMatches)];
      findings.push(`${rel}: forbidden client VITE_ variable name(s): ${unique.join(', ')}`);
    }

    if (HIGH_CONFIDENCE_TOKEN_REGEX.test(content)) {
      findings.push(`${rel}: potential hardcoded credential/token pattern detected`);
    }
  }
}

// Check .env.example for accidental VITE_ secret prefixes
const envExamplePath = path.join(root, '.env.example');
if (fs.existsSync(envExamplePath)) {
  const envExample = fs.readFileSync(envExamplePath, 'utf8');
  for (const rawLine of envExample.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const key = line.split('=')[0].trim();
    if (key.startsWith('VITE_') && FORBIDDEN_VITE_REGEX.test(`${key}`)) {
      findings.push(`.env.example: forbidden client VITE_ variable name "${key}"`);
    }
    FORBIDDEN_VITE_REGEX.lastIndex = 0;
  }
}

console.log('hunarim.uz Secret Hygiene Check');
console.log('-------------------------------');
if (findings.length > 0) {
  for (const f of findings) console.error(`ERROR: ${f}`);
  process.exit(1);
}
console.log('OK: No server-only secret names, forbidden VITE_ prefixes, or token leaks found in src/ or dist/.');
