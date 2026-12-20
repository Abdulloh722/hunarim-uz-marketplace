import {
  generateSecureOtpCode,
  normalizeOtpChannel,
  normalizeOtpDestination,
  normalizeOtpDigits,
  normalizeUzSmsPhone,
  OTP_POLICY,
  type OtpChannel,
  type OtpDeliveryMode,
  type OtpDigitLength,
  type OtpPurpose,
} from '../../supabase/functions/_shared/otp';

export {
  normalizeOtpChannel,
  normalizeOtpDestination,
  normalizeOtpDigits,
  normalizeUzSmsPhone,
  OTP_POLICY,
  type OtpChannel,
  type OtpDeliveryMode,
  type OtpDigitLength,
  type OtpPurpose,
};

export const OTP_CONFIG: {
  defaultDigits: OtpDigitLength;
  expiryMs: number;
  resendCooldownMs: number;
  maxAttempts: number;
  defaultChannel: OtpChannel;
} = {
  defaultDigits: OTP_POLICY.defaultDigits,
  expiryMs: OTP_POLICY.expiryMs,
  resendCooldownMs: OTP_POLICY.resendCooldownMs,
  maxAttempts: OTP_POLICY.maxAttempts,
  defaultChannel: 'email',
};

export const OTP_STORAGE_KEY = 'hunarim_uz_pending_otp_v1';

export type OtpVerificationReason =
  | 'missing_challenge'
  | 'invalid_format'
  | 'expired'
  | 'mismatch'
  | 'max_attempts'
  | 'already_used'
  | 'rate_limited'
  | 'unconfigured'
  | 'server_error';

export interface OtpChallenge {
  id: string;
  channel: OtpChannel;
  destination: string;
  email: string;
  fullName?: string;
  phone?: string;
  accountType: 'customer' | 'artisan';
  /** Present only in explicit non-production preview mode; never populated for live server OTPs. */
  code?: string;
  digits: OtpDigitLength;
  createdAt: number;
  expiresAt: number;
  resendAvailableAt: number;
  attempts: number;
  maxAttempts: number;
  verified: boolean;
  verifiedAt?: number;
  consumed: boolean;
  deliveryMode: OtpDeliveryMode;
  providerName?: string;
  serverChallengeId?: string;
  returnTo?: string;
}

export interface OtpVerificationResult {
  valid: boolean;
  reason?: OtpVerificationReason;
  message?: string;
  attemptsRemaining?: number;
  updatedChallenge?: OtpChallenge;
}

export function generateOtpCode(digits: OtpDigitLength = OTP_CONFIG.defaultDigits): string {
  return generateSecureOtpCode(digits);
}

function createChallengeId(): string {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return `otp-${cryptoObj.randomUUID()}`;
  }
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(8);
    cryptoObj.getRandomValues(bytes);
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `otp-${Date.now().toString(36)}-${hex}`;
  }
  throw new Error('Cryptographically secure random generator is unavailable.');
}

export function createOtpChallenge(input: {
  email: string;
  channel?: OtpChannel;
  destination?: string;
  fullName?: string;
  phone?: string;
  accountType?: 'customer' | 'artisan';
  digits?: OtpDigitLength;
  returnTo?: string;
  now?: number;
  expiryMs?: number;
  resendCooldownMs?: number;
  maxAttempts?: number;
  deliveryMode?: OtpDeliveryMode;
  providerName?: string;
  serverChallengeId?: string;
  code?: string;
}): OtpChallenge {
  const now = input.now ?? Date.now();
  const digits = normalizeOtpDigits(input.digits ?? OTP_CONFIG.defaultDigits);
  const expiryMs = input.expiryMs ?? OTP_CONFIG.expiryMs;
  const resendCooldownMs = input.resendCooldownMs ?? OTP_CONFIG.resendCooldownMs;
  const maxAttempts = input.maxAttempts ?? OTP_CONFIG.maxAttempts;
  const channel = normalizeOtpChannel(input.channel ?? OTP_CONFIG.defaultChannel);
  const normalizedEmail = input.email.trim().toLowerCase();
  const rawDestination =
    input.destination ??
    (channel === 'sms' ? input.phone ?? normalizedEmail : normalizedEmail);
  const normalizedDest = normalizeOtpDestination(channel, rawDestination);
  const destination = normalizedDest.value ?? rawDestination.trim();
  const deliveryMode: OtpDeliveryMode = input.deliveryMode ?? 'preview';

  const code =
    deliveryMode === 'live'
      ? undefined
      : input.code ?? generateOtpCode(digits);

  return {
    id: input.serverChallengeId ?? createChallengeId(),
    channel,
    destination,
    email: normalizedEmail,
    fullName: input.fullName?.trim() || undefined,
    phone: input.phone?.trim() || (channel === 'sms' ? destination : undefined),
    accountType: input.accountType === 'artisan' ? 'artisan' : 'customer',
    code,
    digits,
    createdAt: now,
    expiresAt: now + expiryMs,
    resendAvailableAt: now + resendCooldownMs,
    attempts: 0,
    maxAttempts,
    verified: false,
    consumed: false,
    deliveryMode,
    providerName: input.providerName,
    serverChallengeId: input.serverChallengeId,
    returnTo: input.returnTo || undefined,
  };
}

export function regenerateOtpChallenge(
  existing: OtpChallenge | null,
  fallbackInput?: {
    email: string;
    channel?: OtpChannel;
    destination?: string;
    fullName?: string;
    phone?: string;
    accountType?: 'customer' | 'artisan';
    digits?: OtpDigitLength;
    returnTo?: string;
    deliveryMode?: OtpDeliveryMode;
  },
  now: number = Date.now()
): OtpChallenge {
  const channel = normalizeOtpChannel(
    fallbackInput?.channel ?? existing?.channel ?? OTP_CONFIG.defaultChannel
  );
  const email = (existing?.email || fallbackInput?.email || '').trim().toLowerCase();
  const rawDestination =
    fallbackInput?.destination ??
    (channel === 'sms'
      ? fallbackInput?.phone ?? existing?.phone ?? (existing?.channel === 'sms' ? existing.destination : '')
      : email);
  const digits = normalizeOtpDigits(
    fallbackInput?.digits ?? existing?.digits ?? OTP_CONFIG.defaultDigits
  );
  const deliveryMode: OtpDeliveryMode = fallbackInput?.deliveryMode ?? 'preview';

  let nextCode: string | undefined;
  if (deliveryMode !== 'live') {
    nextCode = generateOtpCode(digits);
    if (existing?.code && nextCode === existing.code) {
      nextCode = generateOtpCode(digits);
    }
  }

  return createOtpChallenge({
    email,
    channel,
    destination: rawDestination || email,
    fullName: fallbackInput?.fullName?.trim() || existing?.fullName,
    phone: fallbackInput?.phone?.trim() || existing?.phone,
    accountType:
      fallbackInput?.accountType === 'artisan' || existing?.accountType === 'artisan'
        ? 'artisan'
        : 'customer',
    digits,
    returnTo: fallbackInput?.returnTo || existing?.returnTo,
    now,
    deliveryMode,
    code: nextCode,
  });
}

export function sanitizeOtpInput(rawCode: string): string {
  return rawCode.replace(/[\s-]+/g, '').trim();
}

export function getOtpRemainingMs(challenge: OtpChallenge | null, now: number = Date.now()): number {
  if (!challenge) return 0;
  return Math.max(0, challenge.expiresAt - now);
}

export function getOtpResendRemainingMs(
  challenge: OtpChallenge | null,
  now: number = Date.now()
): number {
  if (!challenge) return 0;
  const target =
    typeof challenge.resendAvailableAt === 'number'
      ? challenge.resendAvailableAt
      : challenge.createdAt + OTP_CONFIG.resendCooldownMs;
  return Math.max(0, target - now);
}

export function canResendOtp(challenge: OtpChallenge | null, now: number = Date.now()): boolean {
  if (!challenge) return true;
  return getOtpResendRemainingMs(challenge, now) === 0;
}

export function getOtpAttemptsRemaining(challenge: OtpChallenge | null): number {
  if (!challenge) return OTP_CONFIG.maxAttempts;
  const max = challenge.maxAttempts || OTP_CONFIG.maxAttempts;
  const used = Math.max(0, challenge.attempts || 0);
  return Math.max(0, max - used);
}

export function isOtpExpired(challenge: OtpChallenge | null, now: number = Date.now()): boolean {
  if (!challenge) return true;
  return now > challenge.expiresAt;
}

export function isOtpLocked(challenge: OtpChallenge | null): boolean {
  if (!challenge) return false;
  return getOtpAttemptsRemaining(challenge) === 0;
}

export function formatOtpCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function verifyOtpInput(
  challenge: OtpChallenge | null,
  rawCode: string,
  now: number = Date.now()
): OtpVerificationResult {
  if (!challenge || !challenge.destination) {
    return {
      valid: false,
      reason: 'missing_challenge',
      message: 'Faol tasdiqlash kodi topilmadi. Yangi kod yarating.',
    };
  }

  if (challenge.verified || challenge.consumed) {
    return {
      valid: false,
      reason: 'already_used',
      attemptsRemaining: 0,
      message: 'Bu tasdiqlash kodi avval ishlatilgan. Yangi kod oling.',
    };
  }

  if (!challenge.code && !challenge.serverChallengeId) {
    return {
      valid: false,
      reason: 'missing_challenge',
      message: 'Faol tasdiqlash kodi topilmadi. Yangi kod yarating.',
    };
  }

  const maxAttempts = challenge.maxAttempts || OTP_CONFIG.maxAttempts;
  const currentAttempts = Math.max(0, challenge.attempts || 0);
  if (currentAttempts >= maxAttempts) {
    return {
      valid: false,
      reason: 'max_attempts',
      attemptsRemaining: 0,
      message: "Urinishlar soni tugadi. Xavfsizlik uchun yangi kod oling.",
    };
  }

  const normalized = sanitizeOtpInput(rawCode);
  const expectedDigits = normalizeOtpDigits(challenge.digits);
  const digitRegex = expectedDigits === 4 ? /^\d{4}$/ : /^\d{6}$/;

  if (!digitRegex.test(normalized)) {
    return {
      valid: false,
      reason: 'invalid_format',
      attemptsRemaining: Math.max(0, maxAttempts - currentAttempts),
      message: `Tasdiqlash kodi ${expectedDigits} xonalik raqamlardan iborat bo'lishi kerak.`,
    };
  }

  if (isOtpExpired(challenge, now)) {
    return {
      valid: false,
      reason: 'expired',
      attemptsRemaining: Math.max(0, maxAttempts - currentAttempts),
      message: 'Kod muddati tugadi, yangi kod oling.',
    };
  }

  if (!challenge.code) {
    return {
      valid: false,
      reason: 'server_error',
      attemptsRemaining: Math.max(0, maxAttempts - currentAttempts),
      message: "Kod server orqali tekshirilishi kerak.",
    };
  }

  if (normalized !== challenge.code) {
    const nextAttempts = currentAttempts + 1;
    const attemptsRemaining = Math.max(0, maxAttempts - nextAttempts);
    const locked = attemptsRemaining === 0;
    return {
      valid: false,
      reason: locked ? 'max_attempts' : 'mismatch',
      attemptsRemaining,
      message: locked
        ? "Urinishlar soni tugadi. Xavfsizlik uchun yangi kod oling."
        : `Kiritilgan tasdiqlash kodi noto'g'ri. Qolgan urinishlar: ${attemptsRemaining}.`,
      updatedChallenge: {
        ...challenge,
        attempts: nextAttempts,
      },
    };
  }

  return {
    valid: true,
    attemptsRemaining: Math.max(0, maxAttempts - currentAttempts),
    updatedChallenge: {
      ...challenge,
      verified: true,
      consumed: true,
      verifiedAt: now,
      code: undefined,
    },
  };
}

export function saveOtpChallengeToSession(challenge: OtpChallenge | null): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    if (!challenge) {
      window.sessionStorage.removeItem(OTP_STORAGE_KEY);
      return;
    }
    const sanitized: OtpChallenge =
      challenge.deliveryMode === 'live'
        ? { ...challenge, code: undefined }
        : challenge;
    window.sessionStorage.setItem(OTP_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota or private-browsing failures safely
  }
}

export function loadOtpChallengeFromSession(): OtpChallenge | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(OTP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OtpChallenge>;
    if (
      !parsed ||
      typeof parsed.id !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.createdAt !== 'number' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      return null;
    }

    const deliveryMode: OtpDeliveryMode =
      parsed.deliveryMode === 'live' || parsed.deliveryMode === 'unconfigured'
        ? parsed.deliveryMode
        : 'preview';
    const hasServerId = typeof parsed.serverChallengeId === 'string' && parsed.serverChallengeId.length > 0;
    const hasPreviewCode = typeof parsed.code === 'string' && parsed.code.length > 0;
    if (!hasServerId && !hasPreviewCode && !parsed.verified && !parsed.consumed) {
      return null;
    }

    const digits = normalizeOtpDigits(parsed.digits);
    const channel = normalizeOtpChannel(parsed.channel);
    const destination =
      typeof parsed.destination === 'string' && parsed.destination.trim()
        ? parsed.destination
        : parsed.email;

    return {
      id: parsed.id,
      channel,
      destination,
      email: parsed.email,
      fullName: typeof parsed.fullName === 'string' ? parsed.fullName : undefined,
      phone: typeof parsed.phone === 'string' ? parsed.phone : undefined,
      accountType: parsed.accountType === 'artisan' ? 'artisan' : 'customer',
      code: deliveryMode === 'live' ? undefined : typeof parsed.code === 'string' ? parsed.code : undefined,
      digits,
      createdAt: parsed.createdAt,
      expiresAt: parsed.expiresAt,
      resendAvailableAt:
        typeof parsed.resendAvailableAt === 'number'
          ? parsed.resendAvailableAt
          : parsed.createdAt + OTP_CONFIG.resendCooldownMs,
      attempts: typeof parsed.attempts === 'number' ? Math.max(0, parsed.attempts) : 0,
      maxAttempts:
        typeof parsed.maxAttempts === 'number' && parsed.maxAttempts > 0
          ? parsed.maxAttempts
          : OTP_CONFIG.maxAttempts,
      verified: Boolean(parsed.verified),
      verifiedAt: typeof parsed.verifiedAt === 'number' ? parsed.verifiedAt : undefined,
      consumed: Boolean(parsed.consumed || parsed.verified),
      deliveryMode,
      providerName: typeof parsed.providerName === 'string' ? parsed.providerName : undefined,
      serverChallengeId: hasServerId ? parsed.serverChallengeId : undefined,
      returnTo: typeof parsed.returnTo === 'string' ? parsed.returnTo : undefined,
    };
  } catch {
    return null;
  }
}

export function clearOtpChallengeFromSession(): void {
  saveOtpChallengeToSession(null);
}
