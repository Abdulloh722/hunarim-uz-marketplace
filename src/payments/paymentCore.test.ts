import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCanonicalWebhookMessage,
  buildProviderCheckoutUrl,
  convertTiyinToUzs,
  evaluatePaymentWebhookDecision,
  getProviderConfig,
  hmacSha256Hex,
  isSandboxModeAllowed,
  isValidSafePaymentUrl,
  md5Hex,
  validateUzsAmount,
  verifyIncomingWebhook,
} from './paymentCore';

function makeEnv(map: Record<string, string>) {
  return (name: string) => map[name];
}

const NOW_MS = Date.parse('2026-12-20T01:00:00.000Z');
const FRESH_TS = '2026-12-20T00:59:30.000Z';
const STALE_TS = '2026-12-19T22:00:00.000Z';

test('md5Hex matches standard RFC 1321 test vectors for Click signing', () => {
  assert.equal(md5Hex(''), 'd41d8cd98f00b204e9800998ecf8427e');
  assert.equal(md5Hex('abc'), '900150983cd24fb0d6963f7d28e17f72');
  assert.equal(md5Hex('message digest'), 'f96b697d7cb7938d525a2f31aaf161d0');
});

test('validateUzsAmount and convertTiyinToUzs enforce positive integer UZS sums', () => {
  assert.equal(validateUzsAmount(485000).valid, true);
  assert.equal(validateUzsAmount(0).valid, false);
  assert.equal(validateUzsAmount(-5000).valid, false);
  assert.equal(validateUzsAmount(100.5).valid, false);
  assert.equal(validateUzsAmount('485000').valid, false);

  assert.deepEqual(convertTiyinToUzs(48500000), { valid: true, value: 485000 });
  assert.equal(convertTiyinToUzs(48500050).valid, false);
  assert.equal(convertTiyinToUzs(-100).valid, false);
});

test('sandbox mode is allowed only when explicitly enabled outside production', () => {
  assert.equal(isSandboxModeAllowed(makeEnv({ PAYMENT_SANDBOX_MODE: 'true', APP_ENV: 'production' })), false);
  assert.equal(isSandboxModeAllowed(makeEnv({ PAYMENT_SANDBOX_MODE: 'true', DENO_ENV: 'production' })), false);
  assert.equal(isSandboxModeAllowed(makeEnv({ PAYMENT_SANDBOX_MODE: 'false', APP_ENV: 'development' })), false);
  assert.equal(isSandboxModeAllowed(makeEnv({ PAYMENT_SANDBOX_MODE: 'true', APP_ENV: 'development' })), true);

  const prodUnconfigured = getProviderConfig('uzum', makeEnv({ PAYMENT_SANDBOX_MODE: 'true', APP_ENV: 'production' }));
  assert.equal(prodUnconfigured.mode, 'unconfigured');
});

test('verifyIncomingWebhook returns 503 when provider secret is missing and never accepts unverified callbacks', async () => {
  const res = await verifyIncomingWebhook({
    rawBody: '{}',
    body: {
      provider: 'click',
      event_id: 'evt-1',
      transaction_ref: 'TX-HNR-1',
      checkout_id: 'chk-1',
      amount_uzs: 150000,
      currency: 'UZS',
      action: 'complete',
      timestamp: FRESH_TS,
    },
    headers: {},
    getEnv: makeEnv({ APP_ENV: 'production' }),
    nowMs: NOW_MS,
  });
  assert.equal(res.valid, false);
  assert.equal(res.httpStatus, 503);
  assert.equal(res.code, 'PROVIDER_NOT_CONFIGURED');
});

test('verifyIncomingWebhook validates Click native MD5 signature and rejects tampered amounts', async () => {
  const env = makeEnv({
    CLICK_SECRET_KEY: 'click-live-secret',
    CLICK_SERVICE_ID: '12345',
  });
  const signTime = '2026-12-20 01:00:00';
  const validSign = md5Hex(`990112345click-live-secretTX-HNR-7prep-12500001${signTime}`);

  const ok = await verifyIncomingWebhook({
    rawBody: '',
    body: {
      click_trans_id: '9901',
      service_id: '12345',
      merchant_trans_id: 'TX-HNR-7',
      merchant_prepare_id: 'prep-1',
      amount: 250000,
      action: 1,
      error: 0,
      sign_time: signTime,
      sign_string: validSign,
    },
    headers: {},
    getEnv: env,
    nowMs: NOW_MS,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.event?.provider, 'click');
  assert.equal(ok.event?.amountUzs, 250000);
  assert.equal(ok.event?.action, 'complete');
  assert.equal(ok.event?.signatureScheme, 'click_md5');

  const tampered = await verifyIncomingWebhook({
    rawBody: '',
    body: {
      click_trans_id: '9901',
      service_id: '12345',
      merchant_trans_id: 'TX-HNR-7',
      merchant_prepare_id: 'prep-1',
      amount: 1000,
      action: 1,
      error: 0,
      sign_time: signTime,
      sign_string: validSign,
    },
    headers: {},
    getEnv: env,
    nowMs: NOW_MS,
  });
  assert.equal(tampered.valid, false);
  assert.equal(tampered.httpStatus, 401);
  assert.equal(tampered.code, 'INVALID_SIGNATURE');
});

test('verifyIncomingWebhook validates Payme Basic Auth and converts tiyin to UZS', async () => {
  const env = makeEnv({ PAYME_SECRET_KEY: 'payme-secret-xyz' });
  const validAuth = `Basic ${Buffer.from('Paycom:payme-secret-xyz').toString('base64')}`;

  const ok = await verifyIncomingWebhook({
    rawBody: '',
    body: {
      jsonrpc: '2.0',
      id: 1,
      method: 'PerformTransaction',
      params: {
        id: 'pm-tx-42',
        amount: 32000000,
        account: { transaction_ref: 'TX-HNR-42' },
      },
    },
    headers: { Authorization: validAuth },
    getEnv: env,
    nowMs: NOW_MS,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.event?.provider, 'payme');
  assert.equal(ok.event?.amountUzs, 320000);
  assert.equal(ok.event?.action, 'complete');

  const badAuth = await verifyIncomingWebhook({
    rawBody: '',
    body: {
      jsonrpc: '2.0',
      id: 1,
      method: 'PerformTransaction',
      params: {
        id: 'pm-tx-42',
        amount: 32000000,
        account: { transaction_ref: 'TX-HNR-42' },
      },
    },
    headers: { Authorization: `Basic ${Buffer.from('Paycom:wrong').toString('base64')}` },
    getEnv: env,
    nowMs: NOW_MS,
  });
  assert.equal(badAuth.valid, false);
  assert.equal(badAuth.httpStatus, 401);
});

test('verifyIncomingWebhook validates Uzum HMAC-SHA256, rejects stale timestamps and non-UZS currencies', async () => {
  const secret = 'uzum-hmac-secret';
  const env = makeEnv({ UZUM_WEBHOOK_SECRET: secret });

  const canonical = buildCanonicalWebhookMessage({
    provider: 'uzum',
    eventId: 'uz-evt-100',
    transactionRef: 'TX-HNR-100',
    checkoutId: 'chk-100',
    amountUzs: 175000,
    currency: 'UZS',
    action: 'complete',
    timestamp: FRESH_TS,
  });
  const sig = await hmacSha256Hex(canonical, secret);

  const ok = await verifyIncomingWebhook({
    rawBody: '',
    body: {
      provider: 'uzum',
      event_id: 'uz-evt-100',
      transaction_ref: 'TX-HNR-100',
      checkout_id: 'chk-100',
      amount_uzs: 175000,
      currency: 'UZS',
      action: 'complete',
      timestamp: FRESH_TS,
      signature: sig,
    },
    headers: {},
    getEnv: env,
    nowMs: NOW_MS,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.event?.provider, 'uzum');
  assert.equal(ok.event?.amountUzs, 175000);

  const stale = await verifyIncomingWebhook({
    rawBody: '',
    body: {
      provider: 'uzum',
      event_id: 'uz-evt-101',
      transaction_ref: 'TX-HNR-100',
      checkout_id: 'chk-100',
      amount_uzs: 175000,
      currency: 'UZS',
      action: 'complete',
      timestamp: STALE_TS,
      signature: sig,
    },
    headers: {},
    getEnv: env,
    nowMs: NOW_MS,
  });
  assert.equal(stale.valid, false);
  assert.equal(stale.httpStatus, 401);
  assert.equal(stale.code, 'STALE_TIMESTAMP');

  const wrongCurrency = await verifyIncomingWebhook({
    rawBody: '',
    body: {
      provider: 'uzum',
      event_id: 'uz-evt-102',
      transaction_ref: 'TX-HNR-100',
      checkout_id: 'chk-100',
      amount_uzs: 175000,
      currency: 'USD',
      action: 'complete',
      timestamp: FRESH_TS,
      signature: sig,
    },
    headers: {},
    getEnv: env,
    nowMs: NOW_MS,
  });
  assert.equal(wrongCurrency.valid, false);
  assert.equal(wrongCurrency.httpStatus, 400);
});

test('evaluatePaymentWebhookDecision enforces idempotency, order total verification, and terminal state guards', () => {
  const baseEvent = {
    provider: 'uzum' as const,
    eventId: 'evt-uz-1',
    transactionRef: 'TX-1',
    checkoutId: 'chk-1',
    action: 'complete' as const,
    amountUzs: 500000,
    currency: 'UZS' as const,
    timestamp: FRESH_TS,
    signatureScheme: 'hmac_sha256' as const,
    rawSummary: {},
  };

  // Duplicate event_id returns idempotent success
  const dupEvent = evaluatePaymentWebhookDecision({
    payment: { id: 'p1', provider: 'uzum', checkoutId: 'chk-1', amountUzs: 500000, status: 'pending' },
    storedOrdersTotalUzs: 500000,
    orders: [{ id: 'o1', status: 'pending', paymentStatus: 'pending' }],
    event: baseEvent,
    signatureVerified: true,
    processedEventIds: new Set(['uzum:evt-uz-1']),
  });
  assert.equal(dupEvent.accepted, true);
  assert.equal(dupEvent.idempotent, true);

  // Stored order total mismatch is rejected even if payment row matches
  const orderMismatch = evaluatePaymentWebhookDecision({
    payment: { id: 'p1', provider: 'uzum', checkoutId: 'chk-1', amountUzs: 500000, status: 'pending' },
    storedOrdersTotalUzs: 550000,
    orders: [{ id: 'o1', status: 'pending', paymentStatus: 'pending' }],
    event: baseEvent,
    signatureVerified: true,
  });
  assert.equal(orderMismatch.accepted, false);
  assert.equal(orderMismatch.code, 'AMOUNT_MISMATCH');

  // Terminal payment state (refunded) cannot be overwritten by stale complete event
  const overwriteRefunded = evaluatePaymentWebhookDecision({
    payment: { id: 'p1', provider: 'uzum', checkoutId: 'chk-1', amountUzs: 500000, status: 'refunded' },
    storedOrdersTotalUzs: 500000,
    orders: [{ id: 'o1', status: 'refunded', paymentStatus: 'refunded' }],
    event: { ...baseEvent, eventId: 'evt-uz-stale' },
    signatureVerified: true,
  });
  assert.equal(overwriteRefunded.accepted, false);
  assert.equal(overwriteRefunded.httpStatus, 409);
  assert.equal(overwriteRefunded.code, 'TERMINAL_STATE');

  // Terminal order state (cancelled) blocks late payment completion
  const overwriteCancelledOrder = evaluatePaymentWebhookDecision({
    payment: { id: 'p1', provider: 'uzum', checkoutId: 'chk-1', amountUzs: 500000, status: 'pending' },
    storedOrdersTotalUzs: 500000,
    orders: [{ id: 'o1', status: 'cancelled', paymentStatus: 'unpaid' }],
    event: { ...baseEvent, eventId: 'evt-uz-late' },
    signatureVerified: true,
  });
  assert.equal(overwriteCancelledOrder.accepted, false);
  assert.equal(overwriteCancelledOrder.httpStatus, 409);
  assert.equal(overwriteCancelledOrder.code, 'ORDER_TERMINAL_STATE');

  // Paid payment cannot be cancelled directly (must refund)
  const cancelPaid = evaluatePaymentWebhookDecision({
    payment: { id: 'p1', provider: 'uzum', checkoutId: 'chk-1', amountUzs: 500000, status: 'paid' },
    storedOrdersTotalUzs: 500000,
    orders: [{ id: 'o1', status: 'confirmed', paymentStatus: 'paid' }],
    event: { ...baseEvent, eventId: 'evt-uz-cancel', action: 'cancel' },
    signatureVerified: true,
  });
  assert.equal(cancelPaid.accepted, false);
  assert.equal(cancelPaid.httpStatus, 409);

  // Refund on paid payment transitions both payment and order cleanly
  const refundOk = evaluatePaymentWebhookDecision({
    payment: { id: 'p1', provider: 'uzum', checkoutId: 'chk-1', amountUzs: 500000, status: 'paid' },
    storedOrdersTotalUzs: 500000,
    orders: [{ id: 'o1', status: 'confirmed', paymentStatus: 'paid' }],
    event: { ...baseEvent, eventId: 'evt-uz-refund', action: 'refund' },
    signatureVerified: true,
  });
  assert.equal(refundOk.accepted, true);
  assert.equal(refundOk.nextPaymentStatus, 'refunded');
  assert.equal(refundOk.nextOrderStatus, 'refunded');
});

test('buildProviderCheckoutUrl and isValidSafePaymentUrl reject unsafe schemes and handle unconfigured mode', () => {
  assert.equal(isValidSafePaymentUrl('javascript:alert(1)'), false);
  assert.equal(isValidSafePaymentUrl('data:text/html,hi'), false);
  assert.equal(isValidSafePaymentUrl('http://payme.uz/checkout', false), false);
  assert.equal(isValidSafePaymentUrl('https://checkout.paycom.uz', false), true);

  const unconfigured = buildProviderCheckoutUrl({
    provider: 'uzum',
    transactionRef: 'TX-HNR-9',
    amountUzs: 200000,
    returnUrl: 'https://hunarim.uz/account/orders',
    getEnv: makeEnv({}),
  });
  assert.equal(unconfigured.mode, 'unconfigured');
  assert.equal(unconfigured.paymentUrl, null);

  const clickLive = buildProviderCheckoutUrl({
    provider: 'click',
    transactionRef: 'TX-HNR-10',
    amountUzs: 200000,
    returnUrl: 'https://hunarim.uz/account/orders',
    getEnv: makeEnv({
      CLICK_SECRET_KEY: 's',
      CLICK_MERCHANT_ID: 'm1',
      CLICK_SERVICE_ID: 's1',
      CLICK_CHECKOUT_URL: 'https://my.click.uz/services/pay',
    }),
  });
  assert.equal(clickLive.mode, 'live');
  assert.match(clickLive.paymentUrl ?? '', /^https:\/\/my\.click\.uz\/services\/pay\?/);
  assert.match(clickLive.paymentUrl ?? '', /amount=200000/);

  const paymeLive = buildProviderCheckoutUrl({
    provider: 'payme',
    transactionRef: 'TX-HNR-11',
    amountUzs: 200000,
    returnUrl: 'https://hunarim.uz/account/orders',
    getEnv: makeEnv({
      PAYME_SECRET_KEY: 's',
      PAYME_MERCHANT_ID: 'pm1',
      PAYME_CHECKOUT_URL: 'https://checkout.paycom.uz',
    }),
  });
  assert.equal(paymeLive.mode, 'live');
  assert.match(paymeLive.paymentUrl ?? '', /^https:\/\/checkout\.paycom\.uz\//);
});
