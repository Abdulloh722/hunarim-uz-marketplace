import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCorsHeaders,
  handleCorsPreflight,
  isAllowedOrigin,
  isTrustedRedirectUrl,
  isUuidString,
} from '../../supabase/functions/_shared/cors';
import { validateImageFileMetadata } from './listingValidation';

function makeEnv(map: Record<string, string | undefined>) {
  return (name: string) => map[name];
}

test('isAllowedOrigin permits .uz, Vercel previews, configured APP_URL, and dev localhost only', () => {
  const prodEnv = makeEnv({
    APP_ENV: 'production',
    APP_URL: 'https://shop.hunarim.uz',
    CORS_ALLOWED_ORIGINS: 'https://staging.example.uz',
  });
  assert.equal(isAllowedOrigin('https://hunarim.uz', prodEnv), true);
  assert.equal(isAllowedOrigin('https://www.hunarim.uz', prodEnv), true);
  assert.equal(isAllowedOrigin('https://hunarim-preview.vercel.app', prodEnv), true);
  assert.equal(isAllowedOrigin('https://shop.hunarim.uz', prodEnv), true);
  assert.equal(isAllowedOrigin('https://staging.example.uz', prodEnv), true);

  assert.equal(isAllowedOrigin('http://localhost:3000', prodEnv), false);
  assert.equal(isAllowedOrigin('https://evil.example.com', prodEnv), false);
  assert.equal(isAllowedOrigin('https://hunarim.uz.evil.com', prodEnv), false);
  assert.equal(isAllowedOrigin('javascript:alert(1)', prodEnv), false);

  const devEnv = makeEnv({ APP_ENV: 'development' });
  assert.equal(isAllowedOrigin('http://localhost:3000', devEnv), true);
  assert.equal(isAllowedOrigin('http://127.0.0.1:5173', devEnv), true);
});

test('buildCorsHeaders never emits wildcard origin and rejects disallowed OPTIONS preflights', () => {
  const env = makeEnv({ APP_ENV: 'production' });

  const allowedReq = new Request('https://api.example/fn', {
    method: 'OPTIONS',
    headers: { Origin: 'https://hunarim.uz' },
  });
  const okPreflight = handleCorsPreflight(allowedReq, env);
  assert.ok(okPreflight);
  assert.equal(okPreflight.status, 204);
  assert.equal(okPreflight.headers.get('Access-Control-Allow-Origin'), 'https://hunarim.uz');

  const blockedReq = new Request('https://api.example/fn', {
    method: 'OPTIONS',
    headers: { Origin: 'https://attacker.com' },
  });
  const blockedPreflight = handleCorsPreflight(blockedReq, env);
  assert.ok(blockedPreflight);
  assert.equal(blockedPreflight.status, 403);
  assert.equal(blockedPreflight.headers.get('Access-Control-Allow-Origin'), null);

  const postNoOrigin = new Request('https://api.example/fn', { method: 'POST' });
  const headers = buildCorsHeaders(postNoOrigin, env);
  assert.equal(headers['Access-Control-Allow-Origin'], undefined);
  assert.equal(headers['Vary'], 'Origin');
});

test('isTrustedRedirectUrl blocks open redirects and credentials in URLs', () => {
  const env = makeEnv({ APP_ENV: 'production', APP_URL: 'https://hunarim.uz' });
  assert.equal(isTrustedRedirectUrl('https://hunarim.uz/account/orders', env), true);
  assert.equal(isTrustedRedirectUrl('https://hunarim-git.vercel.app/account/orders', env), true);
  assert.equal(isTrustedRedirectUrl('https://evil.com/phish', env), false);
  assert.equal(isTrustedRedirectUrl('https://user:pass@hunarim.uz/account', env), false);
  assert.equal(isTrustedRedirectUrl('javascript:alert(1)', env), false);
});

test('isUuidString validates standard UUID strings', () => {
  assert.equal(isUuidString('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isUuidString('../etc/passwd'), false);
  assert.equal(isUuidString('prod-7'), false);
});

test('validateImageFileMetadata enforces strict MIME + extension pairing and rejects empty/SVG files', () => {
  assert.equal(
    validateImageFileMetadata({ type: 'image/jpeg', size: 1024, name: 'lagan.jpg' }, 'product'),
    null
  );
  assert.equal(
    validateImageFileMetadata({ type: 'image/png', size: 1024, name: 'avatar.png' }, 'avatar'),
    null
  );
  assert.notEqual(
    validateImageFileMetadata({ type: 'text/html', size: 1024, name: 'fake.png' }, 'product'),
    null
  );
  assert.notEqual(
    validateImageFileMetadata({ type: 'image/svg+xml', size: 512, name: 'xss.svg' }, 'product'),
    null
  );
  assert.notEqual(
    validateImageFileMetadata({ type: 'image/jpeg', size: 1024, name: 'shell.php' }, 'product'),
    null
  );
  assert.notEqual(
    validateImageFileMetadata({ type: 'image/png', size: 0, name: 'empty.png' }, 'product'),
    null
  );
  assert.notEqual(
    validateImageFileMetadata({ type: 'image/png', size: 3 * 1024 * 1024, name: 'big.png' }, 'avatar'),
    null
  );
});
