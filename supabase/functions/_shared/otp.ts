// Shared OTP core and SMS/Email provider adapters for hunarim.uz.
// Zero Node/DOM/Deno globals — safe across Supabase Edge Functions, React, and node:test.

export type OtpChannel = 'email' | 'sms';
export type OtpPurpose = 'verify_account' | 'login' | 'reset_password';
export type OtpDigitLength = 4 | 6;
export type OtpDeliveryMode = 'live' | 'preview' | 'unconfigured';
export type OtpEnvReader = (name: string) => string | undefined;
export type OtpFetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export const OTP_POLICY = {
  defaultDigits: 6 as OtpDigitLength,
  expiryMs: 5 * 60 * 1000, // 5 minutes
  resendCooldownMs: 60 * 1000, // 60 seconds
  maxAttempts: 5,
  maxSendsPerDestinationPerHour: 5,
  maxSendsPerIpPerHour: 10,
  maxSendsPerUserPerHour: 6,
  rateWindowMs: 60 * 60 * 1000, // 1 hour
} as const;

export interface OtpDeliveryRequest {
  channel: OtpChannel;
  destination: string;
  code: string;
  expiresInMinutes: number;
  purpose: OtpPurpose;
  locale: 'uz' | 'en' | 'ru';
}

export interface OtpDeliveryResult {
  ok: boolean;
  provider: string;
  mode: OtpDeliveryMode;
  httpStatus: number;
  code: string;
  error?: string;
}

export interface OtpDeliveryAdapter {
  readonly channel: OtpChannel;
  readonly providerName: string;
  isConfigured(): boolean;
  send(request: OtpDeliveryRequest): Promise<OtpDeliveryResult>;
}

export interface OtpRateLimitSnapshot {
  recentDestinationSends: number;
  recentIpSends: number;
  recentUserSends: number;
  lastDestinationSendAtMs: number | null;
}

export interface OtpRateLimitDecision {
  allowed: boolean;
  reason?: 'cooldown' | 'destination_limit' | 'ip_limit' | 'user_limit';
  retryAfterMs: number;
  httpStatus: number;
}

export function normalizeOtpDigits(digits?: number): OtpDigitLength {
  return digits === 4 ? 4 : 6;
}

export function normalizeOtpChannel(channel?: unknown): OtpChannel {
  return channel === 'sms' ? 'sms' : 'email';
}

export function normalizeOtpEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeUzSmsPhone(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 9 && /^[0-9]{9}$/.test(digits)) {
    return `+998${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('998')) {
    return `+${digits}`;
  }
  return null;
}

export function normalizeOtpDestination(
  channel: OtpChannel,
  rawDestination: string
): { valid: boolean; value: string | null; error?: string } {
  const trimmed = rawDestination.trim();
  if (channel === 'email') {
    const email = normalizeOtpEmail(trimmed);
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    return valid
      ? { valid: true, value: email }
      : { valid: false, value: null, error: 'Invalid email address.' };
  }
  const phone = normalizeUzSmsPhone(trimmed);
  return phone
    ? { valid: true, value: phone }
    : { valid: false, value: null, error: 'Invalid Uzbekistan phone number (+998XXXXXXXXX).' };
}

export function generateSecureOtpCode(digits: OtpDigitLength = OTP_POLICY.defaultDigits): string {
  const normalizedDigits = normalizeOtpDigits(digits);
  const min = normalizedDigits === 4 ? 1000 : 100000;
  const max = normalizedDigits === 4 ? 9999 : 999999;
  const span = max - min + 1;

  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Cryptographically secure random generator is unavailable.');
  }

  const arr = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / span) * span;
  let rand = 0;
  do {
    cryptoObj.getRandomValues(arr);
    rand = arr[0];
  } while (rand >= limit);
  return String(min + (rand % span));
}

export function generateRandomHexSalt(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  const maxLen = Math.max(normA.length, normB.length);
  let diff = normA.length ^ normB.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < normA.length ? normA.charCodeAt(i) : 0;
    const cb = i < normB.length ? normB.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

export async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashOtpCode(
  code: string,
  salt: string,
  pepper = ''
): Promise<string> {
  return sha256Hex(`${salt}:${code.trim()}:${pepper}`);
}

export async function verifyOtpCodeHash(input: {
  candidateCode: string;
  salt: string;
  expectedHash: string;
  pepper?: string;
}): Promise<boolean> {
  if (!input.candidateCode || !input.salt || !input.expectedHash) return false;
  const computed = await hashOtpCode(input.candidateCode, input.salt, input.pepper ?? '');
  return timingSafeEqualHex(computed, input.expectedHash);
}

export function isOtpPreviewModeAllowed(getEnv: OtpEnvReader): boolean {
  const explicitPreview = (getEnv('OTP_PREVIEW_MODE') ?? '').trim().toLowerCase() === 'true';
  if (!explicitPreview) return false;
  const runtimeEnv = (getEnv('APP_ENV') ?? getEnv('DENO_ENV') ?? getEnv('NODE_ENV') ?? '')
    .trim()
    .toLowerCase();
  return runtimeEnv !== 'production' && runtimeEnv !== 'prod';
}

export function evaluateOtpRateLimit(
  snapshot: OtpRateLimitSnapshot,
  nowMs = Date.now()
): OtpRateLimitDecision {
  if (snapshot.lastDestinationSendAtMs !== null) {
    const elapsed = nowMs - snapshot.lastDestinationSendAtMs;
    if (elapsed < OTP_POLICY.resendCooldownMs) {
      return {
        allowed: false,
        reason: 'cooldown',
        retryAfterMs: Math.max(0, OTP_POLICY.resendCooldownMs - elapsed),
        httpStatus: 429,
      };
    }
  }

  if (snapshot.recentDestinationSends >= OTP_POLICY.maxSendsPerDestinationPerHour) {
    return {
      allowed: false,
      reason: 'destination_limit',
      retryAfterMs: OTP_POLICY.rateWindowMs,
      httpStatus: 429,
    };
  }

  if (snapshot.recentIpSends >= OTP_POLICY.maxSendsPerIpPerHour) {
    return {
      allowed: false,
      reason: 'ip_limit',
      retryAfterMs: OTP_POLICY.rateWindowMs,
      httpStatus: 429,
    };
  }

  if (snapshot.recentUserSends >= OTP_POLICY.maxSendsPerUserPerHour) {
    return {
      allowed: false,
      reason: 'user_limit',
      retryAfterMs: OTP_POLICY.rateWindowMs,
      httpStatus: 429,
    };
  }

  return {
    allowed: true,
    retryAfterMs: 0,
    httpStatus: 200,
  };
}

export function buildOtpMessage(req: OtpDeliveryRequest): { subject: string; text: string } {
  if (req.locale === 'en') {
    return {
      subject: 'Hunarim.uz verification code',
      text: `Your Hunarim.uz verification code is: ${req.code}. It expires in ${req.expiresInMinutes} minutes. Do not share this code with anyone.`,
    };
  }
  if (req.locale === 'ru') {
    return {
      subject: 'Код подтверждения Hunarim.uz',
      text: `Ваш код подтверждения Hunarim.uz: ${req.code}. Код действителен ${req.expiresInMinutes} минут. Никому не сообщайте этот код.`,
    };
  }
  return {
    subject: 'Hunarim.uz tasdiqlash kodi',
    text: `Hunarim.uz tasdiqlash kodingiz: ${req.code}. Kod ${req.expiresInMinutes} daqiqa amal qiladi. Uni hech kimga bermang.`,
  };
}

export function createEskizSmsAdapter(
  getEnv: OtpEnvReader,
  fetchFn: OtpFetchLike = fetch
): OtpDeliveryAdapter {
  const email = (getEnv('ESKIZ_EMAIL') ?? '').trim();
  const password = (getEnv('ESKIZ_PASSWORD') ?? '').trim();
  const sender = (getEnv('ESKIZ_SENDER') ?? '4546').trim() || '4546';
  const baseUrl = (getEnv('ESKIZ_API_BASE_URL') ?? 'https://notify.eskiz.uz/api')
    .trim()
    .replace(/\/$/, '');

  return {
    channel: 'sms',
    providerName: 'eskiz',
    isConfigured: () => Boolean(email && password),
    async send(request: OtpDeliveryRequest): Promise<OtpDeliveryResult> {
      if (!email || !password) {
        return {
          ok: false,
          provider: 'eskiz',
          mode: 'unconfigured',
          httpStatus: 503,
          code: 'SMS_PROVIDER_NOT_CONFIGURED',
          error: 'SMS delivery provider (Eskiz) is not configured yet.',
        };
      }

      const normalizedPhone = normalizeUzSmsPhone(request.destination);
      if (!normalizedPhone) {
        return {
          ok: false,
          provider: 'eskiz',
          mode: 'live',
          httpStatus: 400,
          code: 'INVALID_PHONE',
          error: 'Invalid Uzbekistan phone number.',
        };
      }

      try {
        const authRes = await fetchFn(`${baseUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        if (!authRes.ok) {
          return {
            ok: false,
            provider: 'eskiz',
            mode: 'live',
            httpStatus: 502,
            code: 'SMS_AUTH_FAILED',
            error: 'SMS provider authentication failed.',
          };
        }
        const authJson = (await authRes.json()) as { data?: { token?: string } };
        const token = authJson?.data?.token ?? '';
        if (!token) {
          return {
            ok: false,
            provider: 'eskiz',
            mode: 'live',
            httpStatus: 502,
            code: 'SMS_AUTH_FAILED',
            error: 'SMS provider returned no session token.',
          };
        }

        const msg = buildOtpMessage(request);
        const smsRes = await fetchFn(`${baseUrl}/message/sms/send`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            mobile_phone: normalizedPhone.replace(/^\+/, ''),
            message: msg.text,
            from: sender,
          }),
        });

        if (!smsRes.ok) {
          return {
            ok: false,
            provider: 'eskiz',
            mode: 'live',
            httpStatus: 502,
            code: 'SMS_DELIVERY_FAILED',
            error: 'Failed to send verification SMS.',
          };
        }

        return {
          ok: true,
          provider: 'eskiz',
          mode: 'live',
          httpStatus: 200,
          code: 'SENT',
        };
      } catch {
        return {
          ok: false,
          provider: 'eskiz',
          mode: 'live',
          httpStatus: 502,
          code: 'SMS_DELIVERY_FAILED',
          error: 'SMS provider is currently unreachable.',
        };
      }
    },
  };
}

export function createSmtpEmailAdapter(
  getEnv: OtpEnvReader,
  fetchFn: OtpFetchLike = fetch
): OtpDeliveryAdapter {
  const resendApiKey = (getEnv('RESEND_API_KEY') ?? '').trim();
  const mailFrom = (
    getEnv('MAIL_FROM') ??
    getEnv('SMTP_FROM') ??
    'Hunarim.uz <onboarding@resend.dev>'
  ).trim();

  const smtpHost = (getEnv('SMTP_HOST') ?? '').trim();
  const smtpUser = (getEnv('SMTP_USER') ?? '').trim();
  const smtpPass = (getEnv('SMTP_PASS') ?? '').trim();
  const smtpFrom = (getEnv('SMTP_FROM') ?? 'no-reply@hunarim.uz').trim();
  const smtpHttpEndpoint = (getEnv('SMTP_HTTP_ENDPOINT') ?? '').trim();
  const smtpHttpApiKey = (getEnv('SMTP_HTTP_API_KEY') ?? '').trim();

  const hasResend = Boolean(resendApiKey);
  const hasHttpRelay = Boolean(smtpHttpEndpoint && smtpHttpApiKey);
  const hasSmtpCreds = Boolean(smtpHost && smtpUser && smtpPass);

  return {
    channel: 'email',
    providerName: hasResend ? 'resend' : hasHttpRelay ? 'smtp_http_relay' : 'smtp',
    isConfigured: () => hasResend || hasHttpRelay || hasSmtpCreds,
    async send(request: OtpDeliveryRequest): Promise<OtpDeliveryResult> {
      const msg = buildOtpMessage(request);

      if (hasResend) {
        try {
          const res = await fetchFn('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: mailFrom,
              to: [request.destination],
              subject: msg.subject,
              text: msg.text,
              html: `<p>${msg.text}</p>`,
            }),
          });

          if (!res.ok) {
            return {
              ok: false,
              provider: 'resend',
              mode: 'live',
              httpStatus: 502,
              code: 'EMAIL_DELIVERY_FAILED',
              error: `Failed to send verification email via Resend (${res.status}).`,
            };
          }

          return {
            ok: true,
            provider: 'resend',
            mode: 'live',
            httpStatus: 200,
            code: 'SENT',
          };
        } catch {
          return {
            ok: false,
            provider: 'resend',
            mode: 'live',
            httpStatus: 502,
            code: 'EMAIL_DELIVERY_FAILED',
            error: 'Resend email provider is currently unreachable.',
          };
        }
      }

      if (!hasHttpRelay && !hasSmtpCreds) {
        return {
          ok: false,
          provider: 'smtp',
          mode: 'unconfigured',
          httpStatus: 503,
          code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
          error: 'Email provider is not configured yet.',
        };
      }

      if (hasHttpRelay) {
        try {
          const res = await fetchFn(smtpHttpEndpoint, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${smtpHttpApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: smtpFrom,
              to: [request.destination],
              subject: msg.subject,
              text: msg.text,
            }),
          });
          if (!res.ok) {
            return {
              ok: false,
              provider: 'smtp_http_relay',
              mode: 'live',
              httpStatus: 502,
              code: 'EMAIL_DELIVERY_FAILED',
              error: 'Failed to send verification email.',
            };
          }
          return {
            ok: true,
            provider: 'smtp_http_relay',
            mode: 'live',
            httpStatus: 200,
            code: 'SENT',
          };
        } catch {
          return {
            ok: false,
            provider: 'smtp_http_relay',
            mode: 'live',
            httpStatus: 502,
            code: 'EMAIL_DELIVERY_FAILED',
            error: 'Email provider is currently unreachable.',
          };
        }
      }

      // Raw TCP SMTP credentials are present, waiting for SMTP_HTTP_ENDPOINT relay in Edge runtime
      return {
        ok: false,
        provider: 'smtp',
        mode: 'unconfigured',
        httpStatus: 503,
        code: 'EMAIL_RELAY_REQUIRED',
        error: 'Configure RESEND_API_KEY or SMTP_HTTP_ENDPOINT for Edge Function email dispatch.',
      };
    },
  };
}