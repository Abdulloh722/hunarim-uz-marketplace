import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OTP_CONFIG,
  canResendOtp,
  createOtpChallenge,
  formatOtpCountdown,
  generateOtpCode,
  getOtpAttemptsRemaining,
  getOtpRemainingMs,
  getOtpResendRemainingMs,
  isOtpExpired,
  isOtpLocked,
  normalizeOtpDestination,
  regenerateOtpChallenge,
  sanitizeOtpInput,
  verifyOtpInput,
} from './otpVerification';
import {
  OTP_POLICY,
  createEskizSmsAdapter,
  createSmtpEmailAdapter,
  evaluateOtpRateLimit,
  generateRandomHexSalt,
  hashOtpCode,
  isOtpPreviewModeAllowed,
  verifyOtpCodeHash,
} from '../../supabase/functions/_shared/otp';

function makeEnv(map: Record<string, string | undefined>) {
  return (name: string) => map[name];
}

test('generateOtpCode generates 4-digit and 6-digit numeric codes within valid bounds', () => {
  for (let i = 0; i < 20; i += 1) {
    const code6 = generateOtpCode(6);
    assert.match(code6, /^\d{6}$/);
    const num6 = Number(code6);
    assert.ok(num6 >= 100000 && num6 <= 999999);

    const code4 = generateOtpCode(4);
    assert.match(code4, /^\d{4}$/);
    const num4 = Number(code4);
    assert.ok(num4 >= 1000 && num4 <= 9999);
  }
});

test('createOtpChallenge uses default 5-minute expiry, 60s cooldown, and normalizes email', () => {
  const now = 1_700_000_000_000;
  const challenge = createOtpChallenge({
    email: '  Foydalanuvchi@Hunarim.UZ ',
    fullName: 'Alisher',
    accountType: 'artisan',
    now,
  });

  assert.equal(challenge.email, 'foydalanuvchi@hunarim.uz');
  assert.equal(challenge.destination, 'foydalanuvchi@hunarim.uz');
  assert.equal(challenge.channel, 'email');
  assert.equal(challenge.digits, OTP_CONFIG.defaultDigits);
  assert.equal(challenge.expiresAt - challenge.createdAt, OTP_CONFIG.expiryMs);
  assert.equal(challenge.resendAvailableAt - challenge.createdAt, OTP_CONFIG.resendCooldownMs);
  assert.equal(challenge.maxAttempts, OTP_CONFIG.maxAttempts);
  assert.equal(challenge.attempts, 0);
  assert.equal(challenge.verified, false);
  assert.equal(challenge.consumed, false);
  assert.equal(getOtpRemainingMs(challenge, now + 60_000), 240_000);
  assert.equal(formatOtpCountdown(240_000), '04:00');
  assert.equal(canResendOtp(challenge, now + 30_000), false);
  assert.equal(getOtpResendRemainingMs(challenge, now + 30_000), 30_000);
  assert.equal(canResendOtp(challenge, now + OTP_CONFIG.resendCooldownMs), true);
});

test('verifyOtpInput handles missing, invalid format, wrong code, expired code, and valid code', () => {
  const now = 1_700_000_000_000;
  const challenge = createOtpChallenge({
    email: 'test@hunarim.uz',
    digits: 6,
    now,
  });
  assert.ok(challenge.code);

  const missing = verifyOtpInput(null, '123456', now);
  assert.equal(missing.valid, false);
  assert.equal(missing.reason, 'missing_challenge');

  const badFormat = verifyOtpInput(challenge, '12ab', now + 1000);
  assert.equal(badFormat.valid, false);
  assert.equal(badFormat.reason, 'invalid_format');

  const wrongCode =
    challenge.code === '000000'
      ? '111111'
      : challenge.code === '999999'
        ? '111111'
        : '999999';
  const mismatch = verifyOtpInput(challenge, wrongCode, now + 1000);
  assert.equal(mismatch.valid, false);
  assert.equal(mismatch.reason, 'mismatch');
  assert.equal(mismatch.attemptsRemaining, OTP_CONFIG.maxAttempts - 1);
  assert.equal(mismatch.updatedChallenge?.attempts, 1);

  const expired = verifyOtpInput(challenge, challenge.code, now + OTP_CONFIG.expiryMs + 1);
  assert.equal(expired.valid, false);
  assert.equal(expired.reason, 'expired');
  assert.match(expired.message ?? '', /Kod muddati tugadi/);

  assert.equal(sanitizeOtpInput(' 123-456 '), '123456');
  const spacedValid = verifyOtpInput(
    challenge,
    `${challenge.code.slice(0, 3)} ${challenge.code.slice(3)}`,
    now + 10_000
  );
  assert.equal(spacedValid.valid, true);
  assert.equal(spacedValid.updatedChallenge?.verified, true);
  assert.equal(spacedValid.updatedChallenge?.consumed, true);
  assert.equal(spacedValid.updatedChallenge?.code, undefined);
});

test('verifyOtpInput enforces single-use replay protection', () => {
  const now = 1_700_000_000_000;
  const challenge = createOtpChallenge({
    email: 'replay@hunarim.uz',
    digits: 6,
    now,
  });
  const code = challenge.code!;
  const first = verifyOtpInput(challenge, code, now + 1000);
  assert.equal(first.valid, true);
  assert.ok(first.updatedChallenge);

  const replay = verifyOtpInput(first.updatedChallenge, code, now + 2000);
  assert.equal(replay.valid, false);
  assert.equal(replay.reason, 'already_used');
});

test('verifyOtpInput locks challenge after maxAttempts failed tries', () => {
  const now = 1_700_000_000_000;
  let current = createOtpChallenge({
    email: 'lock@hunarim.uz',
    digits: 6,
    maxAttempts: 3,
    now,
  });
  const wrongCode = current.code === '111111' ? '222222' : '111111';

  const a1 = verifyOtpInput(current, wrongCode, now + 1000);
  assert.equal(a1.reason, 'mismatch');
  assert.equal(a1.attemptsRemaining, 2);
  current = a1.updatedChallenge!;

  const a2 = verifyOtpInput(current, wrongCode, now + 2000);
  assert.equal(a2.reason, 'mismatch');
  assert.equal(a2.attemptsRemaining, 1);
  current = a2.updatedChallenge!;

  const a3 = verifyOtpInput(current, wrongCode, now + 3000);
  assert.equal(a3.reason, 'max_attempts');
  assert.equal(a3.attemptsRemaining, 0);
  current = a3.updatedChallenge!;
  assert.equal(isOtpLocked(current), true);
  assert.equal(getOtpAttemptsRemaining(current), 0);

  // Even the correct code must be rejected once locked
  const afterLock = verifyOtpInput(current, current.code!, now + 4000);
  assert.equal(afterLock.valid, false);
  assert.equal(afterLock.reason, 'max_attempts');
});

test('live server challenge never populates plaintext code client-side', () => {
  const live = createOtpChallenge({
    email: 'live@hunarim.uz',
    deliveryMode: 'live',
    serverChallengeId: 'srv-123',
    providerName: 'smtp_http_relay',
  });
  assert.equal(live.code, undefined);
  assert.equal(live.deliveryMode, 'live');
  assert.equal(live.serverChallengeId, 'srv-123');
});

test('regenerateOtpChallenge invalidates old code and resets expiry timer', () => {
  const t0 = 1_700_000_000_000;
  const first = createOtpChallenge({
    email: 'user@hunarim.uz',
    digits: 4,
    now: t0,
  });
  const t1 = t0 + OTP_CONFIG.expiryMs + 5_000;
  assert.equal(isOtpExpired(first, t1), true);

  const next = regenerateOtpChallenge(first, undefined, t1);
  assert.notEqual(next.id, first.id);
  assert.notEqual(next.code, first.code);
  assert.equal(next.digits, 4);
  assert.equal(isOtpExpired(next, t1 + 1000), false);
  assert.equal(next.expiresAt, t1 + OTP_CONFIG.expiryMs);

  const oldCodeCheck = verifyOtpInput(next, first.code!, t1 + 1000);
  assert.equal(oldCodeCheck.valid, false);

  const newCodeCheck = verifyOtpInput(next, next.code!, t1 + 1000);
  assert.equal(newCodeCheck.valid, true);
});

test('normalizeOtpDestination normalizes emails and Uzbekistan SMS phones', () => {
  assert.deepEqual(normalizeOtpDestination('email', ' User@Hunarim.UZ '), {
    valid: true,
    value: 'user@hunarim.uz',
  });
  assert.equal(normalizeOtpDestination('email', 'not-an-email').valid, false);

  assert.deepEqual(normalizeOtpDestination('sms', '90 123-45-67'), {
    valid: true,
    value: '+998901234567',
  });
  assert.deepEqual(normalizeOtpDestination('sms', '+998 (93) 555 00 11'), {
    valid: true,
    value: '+998935550011',
  });
  assert.equal(normalizeOtpDestination('sms', '12345').valid, false);
});

test('salted SHA-256 OTP hashing verifies matching code and rejects wrong code/pepper', async () => {
  const salt = generateRandomHexSalt(16);
  const hash = await hashOtpCode('482910', salt, 'secret-pepper');
  assert.equal(hash.length, 64);
  assert.notEqual(hash, '482910');

  assert.equal(
    await verifyOtpCodeHash({
      candidateCode: '482910',
      salt,
      expectedHash: hash,
      pepper: 'secret-pepper',
    }),
    true
  );
  assert.equal(
    await verifyOtpCodeHash({
      candidateCode: '482911',
      salt,
      expectedHash: hash,
      pepper: 'secret-pepper',
    }),
    false
  );
  assert.equal(
    await verifyOtpCodeHash({
      candidateCode: '482910',
      salt,
      expectedHash: hash,
      pepper: 'wrong-pepper',
    }),
    false
  );
});

test('evaluateOtpRateLimit enforces cooldown, destination, IP, and user limits', () => {
  const now = 1_700_000_000_000;

  assert.equal(
    evaluateOtpRateLimit(
      {
        recentDestinationSends: 0,
        recentIpSends: 0,
        recentUserSends: 0,
        lastDestinationSendAtMs: null,
      },
      now
    ).allowed,
    true
  );

  const cooldown = evaluateOtpRateLimit(
    {
      recentDestinationSends: 1,
      recentIpSends: 1,
      recentUserSends: 1,
      lastDestinationSendAtMs: now - 15_000,
    },
    now
  );
  assert.equal(cooldown.allowed, false);
  assert.equal(cooldown.reason, 'cooldown');
  assert.equal(cooldown.httpStatus, 429);
  assert.equal(cooldown.retryAfterMs, OTP_POLICY.resendCooldownMs - 15_000);

  const destLimit = evaluateOtpRateLimit(
    {
      recentDestinationSends: OTP_POLICY.maxSendsPerDestinationPerHour,
      recentIpSends: 1,
      recentUserSends: 1,
      lastDestinationSendAtMs: now - OTP_POLICY.resendCooldownMs - 1000,
    },
    now
  );
  assert.equal(destLimit.allowed, false);
  assert.equal(destLimit.reason, 'destination_limit');

  const ipLimit = evaluateOtpRateLimit(
    {
      recentDestinationSends: 1,
      recentIpSends: OTP_POLICY.maxSendsPerIpPerHour,
      recentUserSends: 1,
      lastDestinationSendAtMs: now - OTP_POLICY.resendCooldownMs - 1000,
    },
    now
  );
  assert.equal(ipLimit.allowed, false);
  assert.equal(ipLimit.reason, 'ip_limit');

  const userLimit = evaluateOtpRateLimit(
    {
      recentDestinationSends: 1,
      recentIpSends: 1,
      recentUserSends: OTP_POLICY.maxSendsPerUserPerHour,
      lastDestinationSendAtMs: now - OTP_POLICY.resendCooldownMs - 1000,
    },
    now
  );
  assert.equal(userLimit.allowed, false);
  assert.equal(userLimit.reason, 'user_limit');
});

test('isOtpPreviewModeAllowed strictly blocks preview mode in production', () => {
  assert.equal(
    isOtpPreviewModeAllowed(makeEnv({ OTP_PREVIEW_MODE: 'true', APP_ENV: 'production' })),
    false
  );
  assert.equal(
    isOtpPreviewModeAllowed(makeEnv({ OTP_PREVIEW_MODE: 'true', DENO_ENV: 'prod' })),
    false
  );
  assert.equal(
    isOtpPreviewModeAllowed(makeEnv({ OTP_PREVIEW_MODE: 'true', NODE_ENV: 'production' })),
    false
  );
  assert.equal(
    isOtpPreviewModeAllowed(makeEnv({ OTP_PREVIEW_MODE: 'false', APP_ENV: 'development' })),
    false
  );
  assert.equal(
    isOtpPreviewModeAllowed(makeEnv({ OTP_PREVIEW_MODE: 'true', APP_ENV: 'development' })),
    true
  );
});

test('Eskiz SMS adapter returns 503 when secrets are missing and dispatches when configured', async () => {
  const unconfigured = createEskizSmsAdapter(makeEnv({}));
  assert.equal(unconfigured.isConfigured(), false);
  const missRes = await unconfigured.send({
    channel: 'sms',
    destination: '+998901234567',
    code: '123456',
    expiresInMinutes: 5,
    purpose: 'verify_account',
    locale: 'uz',
  });
  assert.equal(missRes.ok, false);
  assert.equal(missRes.mode, 'unconfigured');
  assert.equal(missRes.httpStatus, 503);
  assert.equal(missRes.code, 'SMS_PROVIDER_NOT_CONFIGURED');

  const calls: string[] = [];
  const okFetch = async (url: string) => {
    calls.push(url);
    if (url.endsWith('/auth/login')) {
      return new Response(JSON.stringify({ data: { token: 'tok-123' } }), { status: 200 });
    }
    return new Response(JSON.stringify({ status: 'waiting' }), { status: 200 });
  };
  const configured = createEskizSmsAdapter(
    makeEnv({
      ESKIZ_EMAIL: 'sms@hunarim.uz',
      ESKIZ_PASSWORD: 'test-password',
      ESKIZ_SENDER: '4546',
    }),
    okFetch
  );
  assert.equal(configured.isConfigured(), true);
  const okRes = await configured.send({
    channel: 'sms',
    destination: '+998901234567',
    code: '654321',
    expiresInMinutes: 5,
    purpose: 'verify_account',
    locale: 'en',
  });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.mode, 'live');
  assert.equal(calls.length, 2);

  const authFailAdapter = createEskizSmsAdapter(
    makeEnv({ ESKIZ_EMAIL: 'sms@hunarim.uz', ESKIZ_PASSWORD: 'bad' }),
    async () => new Response('Unauthorized', { status: 401 })
  );
  const authFailRes = await authFailAdapter.send({
    channel: 'sms',
    destination: '+998901234567',
    code: '654321',
    expiresInMinutes: 5,
    purpose: 'verify_account',
    locale: 'uz',
  });
  assert.equal(authFailRes.ok, false);
  assert.equal(authFailRes.code, 'SMS_AUTH_FAILED');
  assert.equal(authFailRes.httpStatus, 502);
});

test('SMTP Email adapter handles missing secrets, raw SMTP relay notice, and HTTP relay dispatch', async () => {
  const unconfigured = createSmtpEmailAdapter(makeEnv({}));
  assert.equal(unconfigured.isConfigured(), false);
  const missRes = await unconfigured.send({
    channel: 'email',
    destination: 'buyer@hunarim.uz',
    code: '123456',
    expiresInMinutes: 5,
    purpose: 'verify_account',
    locale: 'uz',
  });
  assert.equal(missRes.ok, false);
  assert.equal(missRes.httpStatus, 503);
  assert.equal(missRes.code, 'EMAIL_PROVIDER_NOT_CONFIGURED');

  const rawSmtpOnly = createSmtpEmailAdapter(
    makeEnv({
      SMTP_HOST: 'smtp.example.uz',
      SMTP_USER: 'mailer',
      SMTP_PASS: 'secret',
    })
  );
  const relayReq = await rawSmtpOnly.send({
    channel: 'email',
    destination: 'buyer@hunarim.uz',
    code: '123456',
    expiresInMinutes: 5,
    purpose: 'verify_account',
    locale: 'uz',
  });
  assert.equal(relayReq.ok, false);
  assert.equal(relayReq.httpStatus, 503);
  assert.equal(relayReq.code, 'EMAIL_RELAY_REQUIRED');

  const httpRelay = createSmtpEmailAdapter(
    makeEnv({
      SMTP_HTTP_ENDPOINT: 'https://relay.hunarim.uz/send',
      SMTP_HTTP_API_KEY: 'relay-key-123',
      SMTP_FROM: 'no-reply@hunarim.uz',
    }),
    async () => new Response(JSON.stringify({ ok: true }), { status: 200 })
  );
  const sent = await httpRelay.send({
    channel: 'email',
    destination: 'buyer@hunarim.uz',
    code: '654321',
    expiresInMinutes: 5,
    purpose: 'verify_account',
    locale: 'ru',
  });
  assert.equal(sent.ok, true);
  assert.equal(sent.mode, 'live');
  assert.equal(sent.provider, 'smtp_http_relay');
});
