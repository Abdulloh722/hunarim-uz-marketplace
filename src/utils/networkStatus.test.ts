import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatNetworkErrorMessage,
  isNetworkError,
  RequestTimeoutError,
  resolveNetworkBannerNotice,
  withRequestTimeout,
} from './networkStatus';

test('withRequestTimeout resolves fast promises and clears timer cleanly', async () => {
  const result = await withRequestTimeout(Promise.resolve('ok'), 200);
  assert.equal(result, 'ok');
});

test('withRequestTimeout rejects with RequestTimeoutError when promise exceeds deadline', async () => {
  const slow = new Promise<string>((resolve) => {
    setTimeout(() => resolve('late'), 80);
  });
  await assert.rejects(
    () => withRequestTimeout(slow, 15, 'Maxsus timeout'),
    (err: unknown) => err instanceof RequestTimeoutError && err.message === 'Maxsus timeout'
  );
});

test('isNetworkError detects offline state, timeouts, and fetch failures', () => {
  assert.equal(isNetworkError(new Error('Anything'), false), true);
  assert.equal(isNetworkError(new RequestTimeoutError(), true), true);
  assert.equal(isNetworkError(new TypeError('Failed to fetch'), true), true);
  assert.equal(isNetworkError(new Error('Validation error'), true), false);
});

test('formatNetworkErrorMessage returns clear Uzbek messages for offline, timeout, and generic errors', () => {
  assert.match(formatNetworkErrorMessage(new Error('x'), false), /Internet aloqasi uzildi/);
  assert.match(formatNetworkErrorMessage(new RequestTimeoutError(), true), /vaqti tugadi/);
  assert.match(formatNetworkErrorMessage(new TypeError('Failed to fetch'), true), /Tarmoqqa ulanishda muammo/);
  assert.equal(formatNetworkErrorMessage(new Error('Server 500'), true), 'Server 500');
});

test('resolveNetworkBannerNotice supports dismissal per state and shows new transitions immediately', () => {
  assert.equal(resolveNetworkBannerNotice(true, false, null), null);
  assert.equal(resolveNetworkBannerNotice(false, false, null), 'offline');
  assert.equal(resolveNetworkBannerNotice(false, false, 'offline'), null);
  // Transitioning from dismissed offline -> reconnected MUST show the new reconnected alert
  assert.equal(resolveNetworkBannerNotice(true, true, 'offline'), 'reconnected');
  assert.equal(resolveNetworkBannerNotice(true, true, 'reconnected'), null);
  // Transitioning from dismissed reconnected -> offline MUST show the new offline alert
  assert.equal(resolveNetworkBannerNotice(false, false, 'reconnected'), 'offline');
});
