// Supabase Edge Function: OTP Send & Verify Service (Email / SMS)
// Enforces CSPRNG generation, salted SHA-256 hashing, TTL, max attempts,
// single-use consumption, resend cooldowns, and destination/IP/user rate limits.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  buildCorsHeaders,
  handleCorsPreflight,
  isUuidString,
} from '../_shared/cors.ts';
import {
  createEskizSmsAdapter,
  createSmtpEmailAdapter,
  evaluateOtpRateLimit,
  generateRandomHexSalt,
  generateSecureOtpCode,
  hashOtpCode,
  isOtpPreviewModeAllowed,
  normalizeOtpChannel,
  normalizeOtpDestination,
  normalizeOtpDigits,
  OTP_POLICY,
  sha256Hex,
  verifyOtpCodeHash,
  type OtpPurpose,
} from '../_shared/otp.ts';

const RESET_TOKEN_TTL_MS = 10 * 60 * 1000;

function toBase64Url(input: Uint8Array): string {
  return btoa(String.fromCharCode(...input))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const bin = atob(padded);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function signResetToken(email: string, secret: string): Promise<string> {
  const payload = toBase64Url(
    new TextEncoder().encode(JSON.stringify({ email: email.toLowerCase(), exp: Date.now() + RESET_TOKEN_TTL_MS }))
  );
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)));
  return `${payload}.${toBase64Url(sig)}`;
}

async function verifyResetToken(token: string, secret: string): Promise<string | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sigB64] = parts;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const ok = await crypto.subtle.verify(
    'HMAC',
    key,
    fromBase64Url(sigB64),
    new TextEncoder().encode(payload)
  );
  if (!ok) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as {
      email?: string;
      exp?: number;
    };
    if (!parsed.email || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed.email.toLowerCase();
  } catch {
    return null;
  }
}

const getEnv = (name: string) => Deno.env.get(name);

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  req?: Request
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...(req ? buildCorsHeaders(req, getEnv) : {}),
    },
  });
}

function getClientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for') ?? '';
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('cf-connecting-ip') ?? req.headers.get('x-real-ip') ?? 'unknown';
}

function normalizePurpose(value: unknown): OtpPurpose {
  if (value === 'login' || value === 'reset_password') return value;
  return 'verify_account';
}

function normalizeLocale(value: unknown): 'uz' | 'en' | 'ru' {
  if (value === 'en' || value === 'ru') return value;
  return 'uz';
}

Deno.serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req, getEnv);
  if (preflight) return preflight;

  const reply = (body: Record<string, unknown>, status = 200) => jsonResponse(body, status, req);

  if (req.method !== 'POST') {
    return reply({ ok: false, code: 'METHOD_NOT_ALLOWED', error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return reply({ ok: false, code: 'SERVER_MISCONFIGURED', error: 'Service temporarily unavailable' }, 500);
  }

  const rawText = await req.text();
  if (!rawText || rawText.length > 8192) {
    return reply({ ok: false, code: 'INVALID_PAYLOAD', error: 'Invalid request body size' }, 400);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return reply({ ok: false, code: 'INVALID_PAYLOAD', error: 'Request JSON must be an object' }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return reply({ ok: false, code: 'INVALID_JSON', error: 'Invalid JSON payload' }, 400);
  }

  const action = body.action;
  if (action !== 'send' && action !== 'verify' && action !== 'reset_password') {
    return reply(
      { ok: false, code: 'INVALID_ACTION', error: 'Action must be "send", "verify", or "reset_password".' },
      400
    );
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const pepper = (Deno.env.get('OTP_HASH_PEPPER') ?? '').trim();
  const tokenSecret = pepper || serviceKey;

  // Resolve authenticated user ID if Bearer token was sent (optional for signup/login flows)
  let callerUserId: string | null = null;
  const authHeader = req.headers.get('Authorization') ?? '';
  if (authHeader.startsWith('Bearer ')) {
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userRes } = await callerClient.auth.getUser();
    callerUserId = userRes?.user?.id ?? null;
  }

  if (action === 'send') {
    const channel = normalizeOtpChannel(body.channel);
    const rawDestination = typeof body.destination === 'string' ? body.destination : '';
    const destCheck = normalizeOtpDestination(channel, rawDestination);
    if (!destCheck.valid || !destCheck.value) {
      return reply({ ok: false, code: 'INVALID_DESTINATION', error: destCheck.error }, 400);
    }

    const digits = normalizeOtpDigits(typeof body.digits === 'number' ? body.digits : undefined);
    const purpose = normalizePurpose(body.purpose);
    const locale = normalizeLocale(body.locale);
    const nowMs = Date.now();
    const windowStartIso = new Date(nowMs - OTP_POLICY.rateWindowMs).toISOString();
    const destinationHash = await sha256Hex(`${channel}:${destCheck.value}:${pepper}`);
    const ipHash = await sha256Hex(`${getClientIp(req)}:${pepper}`);

    const [destCountRes, ipCountRes, userCountRes, lastSendRes] = await Promise.all([
      admin
        .from('otp_rate_events')
        .select('id', { count: 'exact', head: true })
        .eq('destination_hash', destinationHash)
        .eq('event_type', 'send')
        .gte('created_at', windowStartIso),
      admin
        .from('otp_rate_events')
        .select('id', { count: 'exact', head: true })
        .eq('ip_hash', ipHash)
        .eq('event_type', 'send')
        .gte('created_at', windowStartIso),
      callerUserId
        ? admin
            .from('otp_rate_events')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', callerUserId)
            .eq('event_type', 'send')
            .gte('created_at', windowStartIso)
        : Promise.resolve({ count: 0 }),
      admin
        .from('otp_rate_events')
        .select('created_at')
        .eq('destination_hash', destinationHash)
        .eq('event_type', 'send')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const lastSendAtMs = lastSendRes.data?.created_at ? Date.parse(String(lastSendRes.data.created_at)) : null;
    const rateDecision = evaluateOtpRateLimit(
      {
        recentDestinationSends: destCountRes.count ?? 0,
        recentIpSends: ipCountRes.count ?? 0,
        recentUserSends: userCountRes.count ?? 0,
        lastDestinationSendAtMs: lastSendAtMs && Number.isFinite(lastSendAtMs) ? lastSendAtMs : null,
      },
      nowMs
    );

    if (!rateDecision.allowed) {
      await admin.from('otp_rate_events').insert({
        channel,
        destination_hash: destinationHash,
        ip_hash: ipHash,
        user_id: callerUserId,
        event_type: 'send_blocked',
      });
      return reply(
        {
          ok: false,
          code: 'RATE_LIMITED',
          reason: rateDecision.reason,
          retryAfterMs: rateDecision.retryAfterMs,
          error: 'Too many verification code requests. Please wait before trying again.',
        },
        429
      );
    }

    const adapter =
      channel === 'sms'
        ? createEskizSmsAdapter((name) => Deno.env.get(name))
        : createSmtpEmailAdapter((name) => Deno.env.get(name));

    const previewAllowed = isOtpPreviewModeAllowed((name) => Deno.env.get(name));
    if (!adapter.isConfigured() && !previewAllowed) {
      return reply(
        {
          ok: false,
          code: channel === 'sms' ? 'SMS_PROVIDER_NOT_CONFIGURED' : 'EMAIL_PROVIDER_NOT_CONFIGURED',
          mode: 'unconfigured',
          provider: adapter.providerName,
          error:
            channel === 'sms'
              ? 'SMS provider is not configured yet.'
              : 'Email SMTP provider is not configured yet.',
        },
        503
      );
    }

    const code = generateSecureOtpCode(digits);
    const salt = generateRandomHexSalt(16);
    const codeHash = await hashOtpCode(code, salt, pepper);
    const expiresAtMs = nowMs + OTP_POLICY.expiryMs;
    const resendAvailableAtMs = nowMs + OTP_POLICY.resendCooldownMs;

    await admin
      .from('otp_challenges')
      .update({ invalidated_at: new Date(nowMs).toISOString() })
      .eq('destination_hash', destinationHash)
      .eq('channel', channel)
      .is('consumed_at', null)
      .is('invalidated_at', null);

    let deliveryMode: 'live' | 'preview' = 'live';
    if (adapter.isConfigured()) {
      const delivery = await adapter.send({
        channel,
        destination: destCheck.value,
        code,
        expiresInMinutes: Math.round(OTP_POLICY.expiryMs / 60000),
        purpose,
        locale,
      });
      if (!delivery.ok) {
        return reply(
          {
            ok: false,
            code: delivery.code,
            mode: delivery.mode,
            provider: delivery.provider,
            error: delivery.error ?? 'Failed to deliver verification code.',
          },
          delivery.httpStatus
        );
      }
    } else {
      deliveryMode = 'preview';
    }

    const { data: inserted, error: insertErr } = await admin
      .from('otp_challenges')
      .insert({
        user_id: callerUserId,
        channel,
        destination: destCheck.value,
        destination_hash: destinationHash,
        purpose,
        code_hash: codeHash,
        code_salt: salt,
        digits,
        attempts: 0,
        max_attempts: OTP_POLICY.maxAttempts,
        delivery_mode: deliveryMode,
        provider_name: adapter.providerName,
        ip_hash: ipHash,
        resend_available_at: new Date(resendAvailableAtMs).toISOString(),
        expires_at: new Date(expiresAtMs).toISOString(),
      })
      .select('id')
      .single();

    if (insertErr || !inserted) {
      return reply({ ok: false, code: 'DB_ERROR', error: 'Failed to store OTP challenge.' }, 500);
    }

    await admin.from('otp_rate_events').insert({
      channel,
      destination_hash: destinationHash,
      ip_hash: ipHash,
      user_id: callerUserId,
      event_type: 'send',
    });

    return reply(
      {
        ok: true,
        challengeId: String(inserted.id),
        channel,
        destination: destCheck.value,
        digits,
        expiresAt: expiresAtMs,
        resendAvailableAt: resendAvailableAtMs,
        maxAttempts: OTP_POLICY.maxAttempts,
        deliveryMode,
        provider: adapter.providerName,
        ...(deliveryMode === 'preview' && previewAllowed ? { previewCode: code } : {}),
      },
      200
    );
  }

  if (action === 'reset_password') {
    const resetToken = typeof body.reset_token === 'string' ? body.reset_token.trim() : '';
    const newPassword = typeof body.password === 'string' ? body.password : '';

    if (!resetToken || newPassword.length < 6) {
      return reply(
        { ok: false, code: 'INVALID_INPUT', error: 'Valid token and password (min 6 chars) are required.' },
        400
      );
    }

    const verifiedEmail = await verifyResetToken(resetToken, tokenSecret);
    if (!verifiedEmail) {
      return reply(
        { ok: false, code: 'INVALID_RESET_TOKEN', error: 'Reset session expired. Request a new code.' },
        401
      );
    }

    const { data: usersData, error: listErr } = await admin.auth.admin.listUsers();
    if (listErr || !usersData?.users) {
      return reply({ ok: false, code: 'DB_ERROR', error: 'Failed to look up user.' }, 500);
    }

    const targetUser = usersData.users.find((u) => u.email?.toLowerCase() === verifiedEmail);
    if (!targetUser) {
      return reply({ ok: false, code: 'USER_NOT_FOUND', error: 'No account found for this email.' }, 404);
    }

    const { error: updateErr } = await admin.auth.admin.updateUserById(targetUser.id, {
      password: newPassword,
    });
    if (updateErr) {
      return reply({ ok: false, code: 'UPDATE_FAILED', error: updateErr.message }, 500);
    }

    return reply({ ok: true, message: 'Password updated successfully.' }, 200);
  }

  // action === 'verify'
  const challengeId = typeof body.challenge_id === 'string' ? body.challenge_id.trim() : '';
  const rawCode = typeof body.code === 'string' ? body.code.replace(/[\s-]+/g, '').trim() : '';
  if (!isUuidString(challengeId) || !/^\d{4,6}$/.test(rawCode)) {
    return reply({ ok: false, code: 'INVALID_FORMAT', error: 'Invalid challenge ID or code format.' }, 400);
  }

  const { data: challenge, error: challengeErr } = await admin
    .from('otp_challenges')
    .select('id, purpose, destination, digits, code_hash, code_salt, attempts, max_attempts, expires_at, consumed_at, invalidated_at')
    .eq('id', challengeId)
    .maybeSingle();

  if (challengeErr || !challenge) {
    return reply({ ok: false, reason: 'missing_challenge', error: 'OTP challenge not found.' }, 404);
  }

  if (rawCode.length !== Number(challenge.digits)) {
    return reply(
      {
        ok: false,
        reason: 'invalid_format',
        error: `Code must be ${challenge.digits} digits.`,
      },
      400
    );
  }

  const hashMatched = await verifyOtpCodeHash({
    candidateCode: rawCode,
    salt: String(challenge.code_salt),
    expectedHash: String(challenge.code_hash),
    pepper,
  });

  const rpcRes = await admin.rpc('record_otp_verify_outcome', {
    p_challenge_id: challengeId,
    p_hash_matched: hashMatched,
  });

  if (rpcRes.error || !rpcRes.data || typeof rpcRes.data !== 'object') {
    return reply({ ok: false, code: 'DB_ERROR', error: 'Failed to verify OTP challenge.' }, 500);
  }

  const outcome = rpcRes.data as Record<string, unknown>;
  const statusCode = typeof outcome.status_code === 'number' ? outcome.status_code : outcome.ok ? 200 : 400;

  let resetToken: string | undefined;
  if (Boolean(outcome.ok) && String(challenge.purpose) === 'reset_password') {
    const destEmail = String(outcome.destination ?? challenge.destination ?? '').trim().toLowerCase();
    if (destEmail) {
      resetToken = await signResetToken(destEmail, tokenSecret);
    }
  }

  return reply(
    {
      ok: Boolean(outcome.ok),
      reason: outcome.reason,
      attempts: outcome.attempts,
      maxAttempts: outcome.max_attempts,
      attemptsRemaining: outcome.attempts_remaining,
      channel: outcome.channel,
      destination: outcome.destination,
      purpose: challenge.purpose,
      ...(resetToken ? { resetToken } : {}),
    },
    statusCode
  );
});