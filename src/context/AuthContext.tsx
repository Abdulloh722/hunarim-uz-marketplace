import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { clientEnv } from '../config/env';
import { getSupabaseClient } from '../lib/supabase';
import { MarketplaceAuthError, marketplaceService } from '../services/marketplaceService';
import { sendOtpViaSupabase, verifyOtpViaSupabase } from '../services/supabaseSync';
import type { Profile, UserRole } from '../types/marketplace';
import {
  clearOtpChallengeFromSession,
  createOtpChallenge,
  getOtpResendRemainingMs,
  loadOtpChallengeFromSession,
  normalizeOtpChannel,
  normalizeOtpDestination,
  normalizeOtpDigits,
  OTP_CONFIG,
  regenerateOtpChallenge,
  saveOtpChallengeToSession,
  verifyOtpInput,
  type OtpChallenge,
  type OtpChannel,
  type OtpDeliveryMode,
  type OtpDigitLength,
  type OtpPurpose,
  type OtpVerificationReason,
} from '../utils/otpVerification';

const RESET_TOKEN_STORAGE_KEY = 'hunarim_reset_token';

export interface VerifyOtpCompletionResult {
  verified: boolean;
  reason?: OtpVerificationReason;
  attemptsRemaining?: number;
  signedInUser?: Profile;
  needsManualPasswordLogin?: boolean;
  emailConfirmedError?: boolean;
  resetToken?: string;
  error?: string;
  email: string;
  accountType: 'customer' | 'artisan';
  returnTo?: string;
}

export interface RequestOtpResult {
  ok: boolean;
  challenge?: OtpChallenge;
  reason?: OtpVerificationReason;
  deliveryMode?: OtpDeliveryMode;
  retryAfterMs?: number;
  provider?: string;
  code?: string;
  error?: string;
}

export interface RequestOtpInput {
  email?: string;
  phone?: string;
  channel?: OtpChannel;
  destination?: string;
  digits?: OtpDigitLength;
  accountType?: 'customer' | 'artisan';
  purpose?: OtpPurpose;
  locale?: 'uz' | 'en' | 'ru';
  returnTo?: string;
}

interface AuthContextValue {
  user: Profile | null;
  role: UserRole;
  loading: boolean;
  otpChallenge: OtpChallenge | null;
  hasPendingCredentials: boolean;
  login: (email: string, password: string) => Promise<Profile>;
  register: (input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    accountType: 'customer' | 'artisan';
    returnTo?: string;
    otpDigits?: OtpDigitLength;
  }) => Promise<{ user: Profile; requiresEmailVerification: boolean; otpChallenge: OtpChallenge }>;
  generateNewOtp: (input?: {
    email?: string;
    digits?: OtpDigitLength;
    accountType?: 'customer' | 'artisan';
    returnTo?: string;
  }) => OtpChallenge;
  requestOtpChallenge: (input: RequestOtpInput) => Promise<RequestOtpResult>;
  verifyOtpAndComplete: (codeInput: string) => Promise<VerifyOtpCompletionResult>;
  clearOtpChallenge: () => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isStrictOtpEnv(): boolean {
  try {
    const meta = (import.meta as unknown as { env?: Record<string, string | boolean | undefined> }).env;
    return clientEnv.isProduction && meta?.VITE_STRICT_ENV === 'true';
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [otpChallenge, setOtpChallenge] = useState<OtpChallenge | null>(() => loadOtpChallengeFromSession());
  const [hasPendingCredentials, setHasPendingCredentials] = useState(false);

  // Kept strictly in React memory (never persisted to localStorage/sessionStorage)
  const pendingCredentialsRef = useRef<{ email: string; password: string } | null>(null);
  const suppressAuthEventsRef = useRef(false);

  const refreshUser = useCallback(async () => {
    const current = await marketplaceService.getCurrentSessionUser();
    setUser(current);
  }, []);

  useEffect(() => {
    let mounted = true;
    marketplaceService
      .getCurrentSessionUser()
      .then((u) => {
        if (mounted) {
          setUser(u);
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const supabase = getSupabaseClient();
    const authSub = supabase?.auth.onAuthStateChange((_event, session) => {
      if (!mounted || suppressAuthEventsRef.current) return;
      if (!session) {
        setUser(null);
        return;
      }
      void marketplaceService.getCurrentSessionUser().then((u) => {
        if (mounted && !suppressAuthEventsRef.current) setUser(u);
      });
    });

    return () => {
      mounted = false;
      authSub?.data.subscription.unsubscribe();
    };
  }, []);

  const clearOtpChallenge = useCallback(() => {
    clearOtpChallengeFromSession();
    setOtpChallenge(null);
    pendingCredentialsRef.current = null;
    setHasPendingCredentials(false);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await marketplaceService.login(email, password);
    if (res.error) {
      throw new MarketplaceAuthError(res.error, res.errorCode ?? 'GENERIC');
    }
    setUser(res.user);
    pendingCredentialsRef.current = null;
    setHasPendingCredentials(false);
    clearOtpChallengeFromSession();
    setOtpChallenge(null);
    await marketplaceService.markEmailVerified(res.user.email);
    return res.user;
  }, []);

  const register = useCallback(
    async (input: {
      fullName: string;
      email: string;
      phone: string;
      password: string;
      accountType: 'customer' | 'artisan';
      returnTo?: string;
      otpDigits?: OtpDigitLength;
    }) => {
      suppressAuthEventsRef.current = true;
      try {
        const res = await marketplaceService.register(input);
        const normalizedEmail = input.email.trim().toLowerCase();
        pendingCredentialsRef.current = {
          email: normalizedEmail,
          password: input.password,
        };
        setHasPendingCredentials(true);

        const challenge = createOtpChallenge({
          email: normalizedEmail,
          channel: 'email',
          destination: normalizedEmail,
          fullName: input.fullName,
          phone: input.phone,
          accountType: input.accountType,
          digits: input.otpDigits ?? OTP_CONFIG.defaultDigits,
          returnTo: input.returnTo,
          deliveryMode: 'preview',
        });
        saveOtpChallengeToSession(challenge);
        setOtpChallenge(challenge);
        setUser(null);

        return {
          user: res.user,
          requiresEmailVerification: true,
          otpChallenge: challenge,
        };
      } finally {
        suppressAuthEventsRef.current = false;
      }
    },
    []
  );

  const generateNewOtp = useCallback(
    (input?: {
      email?: string;
      digits?: OtpDigitLength;
      accountType?: 'customer' | 'artisan';
      returnTo?: string;
    }): OtpChallenge => {
      const targetEmail = (input?.email || otpChallenge?.email || '').trim().toLowerCase();
      const next = regenerateOtpChallenge(
        otpChallenge && (!targetEmail || otpChallenge.email === targetEmail) ? otpChallenge : null,
        {
          email: targetEmail,
          channel: 'email',
          destination: targetEmail,
          fullName: otpChallenge?.fullName,
          phone: otpChallenge?.phone,
          accountType: input?.accountType ?? otpChallenge?.accountType ?? 'customer',
          digits: input?.digits ?? otpChallenge?.digits ?? OTP_CONFIG.defaultDigits,
          returnTo: input?.returnTo ?? otpChallenge?.returnTo,
          deliveryMode: 'preview',
        }
      );
      saveOtpChallengeToSession(next);
      setOtpChallenge(next);
      return next;
    },
    [otpChallenge]
  );

  const requestOtpChallenge = useCallback(
    async (input: RequestOtpInput): Promise<RequestOtpResult> => {
      const channel = normalizeOtpChannel(input.channel ?? otpChallenge?.channel ?? OTP_CONFIG.defaultChannel);
      const digits = normalizeOtpDigits(input.digits ?? otpChallenge?.digits ?? OTP_CONFIG.defaultDigits);
      const email = (input.email ?? otpChallenge?.email ?? '').trim().toLowerCase();
      const rawDestination =
        input.destination ?? (channel === 'sms' ? input.phone ?? otpChallenge?.phone ?? '' : email);
      const destCheck = normalizeOtpDestination(channel, rawDestination);

      if (!destCheck.valid || !destCheck.value) {
        return {
          ok: false,
          reason: 'invalid_format',
          error: destCheck.error ?? 'Invalid destination.',
        };
      }

      const now = Date.now();
      if (
        otpChallenge &&
        otpChallenge.channel === channel &&
        otpChallenge.destination === destCheck.value
      ) {
        const retryAfterMs = getOtpResendRemainingMs(otpChallenge, now);
        if (retryAfterMs > 0) {
          return {
            ok: false,
            reason: 'rate_limited',
            retryAfterMs,
            error: 'Please wait before requesting another code.',
          };
        }
      }

      const serverRes = await sendOtpViaSupabase({
        channel,
        destination: destCheck.value,
        digits,
        purpose: input.purpose ?? 'verify_account',
        locale: input.locale ?? 'uz',
      });

      if (serverRes.ok && serverRes.challengeId) {
        const mode: OtpDeliveryMode =
          serverRes.deliveryMode === 'preview' ? 'preview' : 'live';
        const challenge = createOtpChallenge({
          email: channel === 'email' ? destCheck.value : email,
          channel,
          destination: serverRes.destination || destCheck.value,
          fullName: otpChallenge?.fullName,
          phone: channel === 'sms' ? destCheck.value : input.phone ?? otpChallenge?.phone,
          accountType: input.accountType ?? otpChallenge?.accountType ?? 'customer',
          digits: serverRes.digits ?? digits,
          returnTo: input.returnTo ?? otpChallenge?.returnTo,
          now,
          expiryMs:
            typeof serverRes.expiresAt === 'number'
              ? Math.max(1000, serverRes.expiresAt - now)
              : OTP_CONFIG.expiryMs,
          resendCooldownMs:
            typeof serverRes.resendAvailableAt === 'number'
              ? Math.max(0, serverRes.resendAvailableAt - now)
              : OTP_CONFIG.resendCooldownMs,
          maxAttempts: serverRes.maxAttempts ?? OTP_CONFIG.maxAttempts,
          deliveryMode: mode,
          providerName: serverRes.provider,
          serverChallengeId: serverRes.challengeId,
          code: mode === 'preview' ? serverRes.previewCode : undefined,
        });
        saveOtpChallengeToSession(challenge);
        setOtpChallenge(challenge);
        return {
          ok: true,
          challenge,
          deliveryMode: mode,
          provider: serverRes.provider,
        };
      }

      if (!serverRes.unreachable) {
        if (serverRes.code === 'RATE_LIMITED') {
          return {
            ok: false,
            reason: 'rate_limited',
            retryAfterMs: serverRes.retryAfterMs ?? OTP_CONFIG.resendCooldownMs,
            code: serverRes.code,
            error: serverRes.error,
          };
        }
        if (
          serverRes.deliveryMode === 'unconfigured' ||
          serverRes.code === 'SMS_PROVIDER_NOT_CONFIGURED' ||
          serverRes.code === 'EMAIL_PROVIDER_NOT_CONFIGURED' ||
          serverRes.code === 'EMAIL_RELAY_REQUIRED'
        ) {
          return {
            ok: false,
            reason: 'unconfigured',
            deliveryMode: 'unconfigured',
            provider: serverRes.provider,
            code: serverRes.code,
            error: serverRes.error,
          };
        }
        return {
          ok: false,
          reason: 'server_error',
          code: serverRes.code,
          error: serverRes.error,
        };
      }

      // Edge Function is unreachable (e.g., not deployed yet).
      // Strictly disallow client preview bypass in strict production environments.
      if (isStrictOtpEnv()) {
        return {
          ok: false,
          reason: 'unconfigured',
          deliveryMode: 'unconfigured',
          code: 'OTP_ENDPOINT_UNAVAILABLE',
          error: serverRes.error,
        };
      }

      const fallbackChallenge = regenerateOtpChallenge(
        otpChallenge &&
          otpChallenge.channel === channel &&
          otpChallenge.destination === destCheck.value
          ? otpChallenge
          : null,
        {
          email: channel === 'email' ? destCheck.value : email,
          channel,
          destination: destCheck.value,
          fullName: otpChallenge?.fullName,
          phone: channel === 'sms' ? destCheck.value : input.phone ?? otpChallenge?.phone,
          accountType: input.accountType ?? otpChallenge?.accountType ?? 'customer',
          digits,
          returnTo: input.returnTo ?? otpChallenge?.returnTo,
          deliveryMode: 'preview',
        },
        now
      );
      saveOtpChallengeToSession(fallbackChallenge);
      setOtpChallenge(fallbackChallenge);
      return {
        ok: true,
        challenge: fallbackChallenge,
        deliveryMode: 'preview',
        provider: 'local_preview',
      };
    },
    [otpChallenge]
  );

  const finalizeVerifiedChallenge = useCallback(
    async (
      verifiedChallenge: OtpChallenge,
      resetToken?: string
    ): Promise<VerifyOtpCompletionResult> => {
      saveOtpChallengeToSession(verifiedChallenge);
      setOtpChallenge(verifiedChallenge);
      if (verifiedChallenge.email) {
        await marketplaceService.markEmailVerified(verifiedChallenge.email);
      }

      const pendingCreds = pendingCredentialsRef.current;
      if (pendingCreds && pendingCreds.email === verifiedChallenge.email) {
        try {
          const signedInUser = await login(pendingCreds.email, pendingCreds.password);
          return {
            verified: true,
            signedInUser,
            resetToken,
            email: verifiedChallenge.email,
            accountType: verifiedChallenge.accountType,
            returnTo: verifiedChallenge.returnTo,
          };
        } catch (err) {
          if (err instanceof MarketplaceAuthError && err.code === 'EMAIL_NOT_CONFIRMED') {
            return {
              verified: true,
              emailConfirmedError: true,
              resetToken,
              error: err.message,
              email: verifiedChallenge.email,
              accountType: verifiedChallenge.accountType,
              returnTo: verifiedChallenge.returnTo,
            };
          }
          return {
            verified: true,
            needsManualPasswordLogin: true,
            resetToken,
            error: err instanceof Error ? err.message : undefined,
            email: verifiedChallenge.email,
            accountType: verifiedChallenge.accountType,
            returnTo: verifiedChallenge.returnTo,
          };
        }
      }

      return {
        verified: true,
        needsManualPasswordLogin: true,
        resetToken,
        email: verifiedChallenge.email,
        accountType: verifiedChallenge.accountType,
        returnTo: verifiedChallenge.returnTo,
      };
    },
    [login]
  );
 
  const verifyOtpAndComplete = useCallback(
    async (codeInput: string): Promise<VerifyOtpCompletionResult> => {
      const email = otpChallenge?.email ?? '';
      const accountType = otpChallenge?.accountType ?? 'customer';
      const returnTo = otpChallenge?.returnTo;

      if (!otpChallenge) {
        return {
          verified: false,
          reason: 'missing_challenge',
          error: 'Faol tasdiqlash kodi topilmadi. Yangi kod yarating.',
          email,
          accountType,
          returnTo,
        };
      }

      // Server-backed challenge verification via Edge Function
      if (otpChallenge.serverChallengeId) {
        if (otpChallenge.verified || otpChallenge.consumed) {
          return {
            verified: false,
            reason: 'already_used',
            attemptsRemaining: 0,
            email,
            accountType,
            returnTo,
          };
        }

        const sanitized = codeInput.replace(/[\s-]+/g, '').trim();
        const digitRegex = otpChallenge.digits === 4 ? /^\d{4}$/ : /^\d{6}$/;
        if (!digitRegex.test(sanitized)) {
          return {
            verified: false,
            reason: 'invalid_format',
            email,
            accountType,
            returnTo,
          };
        }

        const serverRes = await verifyOtpViaSupabase({
          challengeId: otpChallenge.serverChallengeId,
          code: sanitized,
        });

        if (!serverRes.ok) {
          const nextAttempts =
            typeof serverRes.attempts === 'number'
              ? serverRes.attempts
              : serverRes.reason === 'mismatch'
                ? otpChallenge.attempts + 1
                : otpChallenge.attempts;
          const updated: OtpChallenge = {
            ...otpChallenge,
            attempts: nextAttempts,
            maxAttempts: serverRes.maxAttempts ?? otpChallenge.maxAttempts,
            consumed: serverRes.reason === 'already_used' ? true : otpChallenge.consumed,
          };
          saveOtpChallengeToSession(updated);
          setOtpChallenge(updated);
          return {
            verified: false,
            reason: serverRes.reason ?? 'server_error',
            attemptsRemaining: serverRes.attemptsRemaining,
            error: serverRes.error,
            email,
            accountType,
            returnTo,
          };
        }

        if (serverRes.resetToken) {
          try {
            sessionStorage.setItem(RESET_TOKEN_STORAGE_KEY, serverRes.resetToken);
            if (email) {
              sessionStorage.setItem('hunarim_reset_email', email.trim().toLowerCase());
            }
          } catch {
            // ignore storage errors
          }
        }

        const verifiedChallenge: OtpChallenge = {
          ...otpChallenge,
          verified: true,
          consumed: true,
          verifiedAt: Date.now(),
          code: undefined,
        };
        return finalizeVerifiedChallenge(verifiedChallenge, serverRes.resetToken);
      }

      // Local hardened preview challenge verification
      const check = verifyOtpInput(otpChallenge, codeInput);
      if (!check.valid || !check.updatedChallenge) {
        if (check.updatedChallenge) {
          saveOtpChallengeToSession(check.updatedChallenge);
          setOtpChallenge(check.updatedChallenge);
        }
        return {
          verified: false,
          reason: check.reason,
          attemptsRemaining: check.attemptsRemaining,
          error: check.message ?? "Tasdiqlash kodi noto'g'ri",
          email,
          accountType,
          returnTo,
        };
      }

      return finalizeVerifiedChallenge(check.updatedChallenge);
    },
    [finalizeVerifiedChallenge, otpChallenge]
  );

  const logout = useCallback(async () => {
    await marketplaceService.logout();
    setUser(null);
    pendingCredentialsRef.current = null;
    setHasPendingCredentials(false);
    clearOtpChallengeFromSession();
    setOtpChallenge(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user ? user.role : 'visitor',
        loading,
        otpChallenge,
        hasPendingCredentials,
        login,
        register,
        generateNewOtp,
        requestOtpChallenge,
        verifyOtpAndComplete,
        clearOtpChallenge,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}