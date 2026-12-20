import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_APP_URL, validateClientEnv } from './env';

function makeFakeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.signature`;
}

const VALID_ANON_JWT = makeFakeJwt({ role: 'anon', ref: 'hunarimuz' });
const PRIVILEGED_JWT = makeFakeJwt({ role: 'service_role', ref: 'hunarimuz' });

test('validateClientEnv accepts valid production configuration', () => {
  const cfg = validateClientEnv(
    {
      VITE_SUPABASE_URL: 'https://hunarimuzprod.supabase.co',
      VITE_SUPABASE_ANON_KEY: VALID_ANON_JWT,
      VITE_SUPABASE_PROJECT_NAME: 'hunarim-uz-production',
      VITE_APP_URL: 'https://hunarim.uz',
      VITE_SENTRY_DSN: 'https://public-dsn@o123456.ingest.sentry.io/123',
    },
    { isProduction: true, strict: true }
  );

  assert.equal(cfg.isSupabaseConfigured, true);
  assert.equal(cfg.errors.length, 0);
  assert.equal(cfg.warnings.length, 0);
  assert.equal(cfg.appUrl, 'https://hunarim.uz');
  assert.equal(cfg.resolvedAppUrl, 'https://hunarim.uz');
});

test('validateClientEnv falls back resolvedAppUrl to DEFAULT_APP_URL when VITE_APP_URL is unset', () => {
  const cfg = validateClientEnv(
    {
      VITE_SUPABASE_URL: 'https://hunarimuzprod.supabase.co',
      VITE_SUPABASE_ANON_KEY: VALID_ANON_JWT,
    },
    { isProduction: true }
  );
  assert.equal(cfg.appUrl, '');
  assert.equal(cfg.resolvedAppUrl, DEFAULT_APP_URL);
});

test('validateClientEnv fails fast in strict production mode with non-leaking error names', () => {
  assert.throws(
    () => validateClientEnv({}, { isProduction: true, strict: true }),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.match(err.message, /VITE_SUPABASE_URL/);
      assert.match(err.message, /VITE_SUPABASE_ANON_KEY/);
      return true;
    }
  );
});

test('validateClientEnv rejects placeholders and non-https URLs in production', () => {
  const cfg = validateClientEnv(
    {
      VITE_SUPABASE_URL: 'http://hunarimuzprod.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'YOUR_NEW_SUPABASE_ANON_KEY',
      VITE_APP_URL: 'http://hunarim.uz',
      VITE_SENTRY_DSN: 'http://o123456.ingest.sentry.io/1',
    },
    { isProduction: true }
  );

  assert.equal(cfg.isSupabaseConfigured, false);
  assert.equal(cfg.errors.length, 4);
});

test('validateClientEnv blocks privileged service_role JWT or sb_secret_ keys without leaking them', () => {
  assert.throws(
    () =>
      validateClientEnv(
        {
          VITE_SUPABASE_URL: 'https://hunarimuzprod.supabase.co',
          VITE_SUPABASE_ANON_KEY: PRIVILEGED_JWT,
        },
        { isProduction: true, strict: true }
      ),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.match(err.message, /public anon\/publishable key/);
      assert.equal(err.message.includes(PRIVILEGED_JWT), false);
      return true;
    }
  );

  const secretPrefixCfg = validateClientEnv(
    {
      VITE_SUPABASE_URL: 'https://hunarimuzprod.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'sb_secret_dummy_test_value',
    },
    { isProduction: true }
  );
  assert.equal(secretPrefixCfg.isSupabaseConfigured, false);
  assert.equal(secretPrefixCfg.errors.some((e) => e.includes('sb_secret_dummy_test_value')), false);
});

test('validateClientEnv allows localhost URLs in development mode and rejects unknown project names', () => {
  const devCfg = validateClientEnv(
    {
      VITE_SUPABASE_URL: 'http://localhost:54321',
      VITE_SUPABASE_ANON_KEY: VALID_ANON_JWT,
      VITE_SUPABASE_PROJECT_NAME: 'hunarim-uz',
      VITE_APP_URL: 'http://localhost:3000',
    },
    { isProduction: false }
  );
  assert.equal(devCfg.isSupabaseConfigured, true);
  assert.equal(devCfg.errors.length, 0);

  const wrongProject = validateClientEnv(
    {
      VITE_SUPABASE_URL: 'https://hunarimuzprod.supabase.co',
      VITE_SUPABASE_ANON_KEY: VALID_ANON_JWT,
      VITE_SUPABASE_PROJECT_NAME: 'other-unrelated-project',
    },
    { isProduction: true }
  );
  assert.equal(wrongProject.isSupabaseConfigured, false);
  assert.match(wrongProject.errors.join(' '), /VITE_SUPABASE_PROJECT_NAME/);
});
