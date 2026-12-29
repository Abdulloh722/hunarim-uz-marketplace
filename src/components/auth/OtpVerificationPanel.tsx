import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth, type RequestOtpResult } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { MarketplaceAuthError } from '../../services/marketplaceService';
import type { Profile } from '../../types/marketplace';
import { isValidEmail } from '../../utils/marketplaceLogic';
import {
  formatOtpCountdown,
  getOtpAttemptsRemaining,
  getOtpRemainingMs,
  getOtpResendRemainingMs,
  isOtpExpired,
  isOtpLocked,
  normalizeOtpDestination,
  OTP_CONFIG,
  type OtpChannel,
  type OtpDigitLength,
  type OtpVerificationReason,
} from '../../utils/otpVerification';
import { GlowingField } from '../ui/GlowingInput';

interface OtpVerificationPanelProps {
  initialEmail?: string;
  returnTo?: string;
  purpose?: string;
  compact?: boolean;
  onAuthenticated: (
    user: Profile,
    meta: { accountType: 'customer' | 'artisan'; returnTo?: string }
  ) => void;
  onSwitchToLogin?: (email?: string) => void;
}

export function OtpVerificationPanel({
  initialEmail = '',
  returnTo,
  purpose,
  compact = false,
  onAuthenticated,
  onSwitchToLogin,
}: OtpVerificationPanelProps) {
  const {
    otpChallenge,
    hasPendingCredentials,
    requestOtpChallenge,
    verifyOtpAndComplete,
    login,
  } = useAuth();
  const { language, t } = useLanguage();
  const { showToast } = useToast();

  const otpInputRef = useRef<HTMLInputElement | null>(null);

  const [otpInput, setOtpInput] = useState('');
  const [channel, setChannel] = useState<OtpChannel>(otpChallenge?.channel ?? 'email');
  const [coldEmail, setColdEmail] = useState(initialEmail);
  const [coldPhone, setColdPhone] = useState('');
  const [selectedDigits, setSelectedDigits] = useState<OtpDigitLength>(
    otpChallenge?.digits ?? OTP_CONFIG.defaultDigits
  );
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [manualPasswordMode, setManualPasswordMode] = useState<{
    email: string;
    accountType: 'customer' | 'artisan';
    returnTo?: string;
    emailConfirmedBlocked?: boolean;
  } | null>(null);
  const [manualPassword, setManualPassword] = useState('');
  const [showManualPassword, setShowManualPassword] = useState(false);

  useEffect(() => {
    if (!otpChallenge && initialEmail && !coldEmail) {
      setColdEmail(initialEmail);
    }
  }, [initialEmail, otpChallenge, coldEmail]);

  useEffect(() => {
    if (!otpChallenge) return;
    setChannel(otpChallenge.channel);
    setSelectedDigits(otpChallenge.digits);
    setNowTick(Date.now());
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpChallenge]);

  useEffect(() => {
    if (otpChallenge && !manualPasswordMode) {
      otpInputRef.current?.focus();
    }
  }, [otpChallenge?.id, manualPasswordMode]);

  const remainingMs = getOtpRemainingMs(otpChallenge, nowTick);
  const resendRemainingMs = getOtpResendRemainingMs(otpChallenge, nowTick);
  const expired = otpChallenge ? isOtpExpired(otpChallenge, nowTick) : false;
  const locked = otpChallenge ? isOtpLocked(otpChallenge) : false;
  const alreadyUsed = Boolean(otpChallenge?.verified || otpChallenge?.consumed);
  const attemptsRemaining = getOtpAttemptsRemaining(otpChallenge);

  const mapOtpError = (
    reason?: OtpVerificationReason,
    opts?: {
      digits?: OtpDigitLength;
      attemptsRemaining?: number;
      retryAfterMs?: number;
      channel?: OtpChannel;
      fallback?: string;
    }
  ): string => {
    switch (reason) {
      case 'expired':
        return t('otp.errExpired');
      case 'invalid_format':
        return t('otp.errInvalidFormat', { digits: opts?.digits ?? otpChallenge?.digits ?? 6 });
      case 'mismatch':
        return t('otp.errMismatch', { count: opts?.attemptsRemaining ?? attemptsRemaining });
      case 'max_attempts':
        return t('otp.errMaxAttempts');
      case 'already_used':
        return t('otp.errAlreadyUsed');
      case 'rate_limited':
        return t('otp.errRateLimited', {
          time: formatOtpCountdown(opts?.retryAfterMs ?? OTP_CONFIG.resendCooldownMs),
        });
      case 'unconfigured':
        return opts?.channel === 'sms'
          ? t('otp.errUnconfiguredSms')
          : t('otp.errUnconfiguredEmail');
      default:
        return opts?.fallback || t('otp.errGeneric');
    }
  };

  const handleDispatchResult = (res: RequestOtpResult, targetChannel: OtpChannel) => {
    if (!res.ok || !res.challenge) {
      setErrorMessage(
        mapOtpError(res.reason, {
          retryAfterMs: res.retryAfterMs,
          channel: targetChannel,
          fallback: res.error,
        })
      );
      return;
    }
    setOtpInput('');
    setCopied(false);
    setManualPasswordMode(null);
    setNowTick(Date.now());
    if (res.deliveryMode === 'live') {
      showToast({
        type: 'success',
        title: t('otp.toastSent', { destination: res.challenge.destination }),
      });
    } else {
      showToast({
        type: 'success',
        title: t('otp.toastCreated', { digits: res.challenge.digits }),
      });
    }
    window.setTimeout(() => otpInputRef.current?.focus(), 0);
  };

  const handleCopyCode = async () => {
    if (!otpChallenge?.code) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(otpChallenge.code);
      } else {
        const area = document.createElement('textarea');
        area.value = otpChallenge.code;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      setCopied(true);
      showToast({ type: 'success', title: t('otp.toastCopied') });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast({ type: 'info', title: t('otp.toastCopyFallback') });
    }
  };

  const handleSendColdCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (channel === 'email') {
      const trimmed = coldEmail.trim();
      if (!isValidEmail(trimmed)) {
        setErrorMessage(t('otp.errInvalidEmail'));
        return;
      }
      setSending(true);
      try {
        const res = await requestOtpChallenge({
          channel: 'email',
          email: trimmed,
          destination: trimmed,
          digits: selectedDigits,
          locale: language,
          returnTo,
        });
        handleDispatchResult(res, 'email');
      } finally {
        setSending(false);
      }
      return;
    }

    const phoneCheck = normalizeOtpDestination('sms', coldPhone);
    if (!phoneCheck.valid || !phoneCheck.value) {
      setErrorMessage(t('otp.errInvalidPhone'));
      return;
    }
    setSending(true);
    try {
      const res = await requestOtpChallenge({
        channel: 'sms',
        phone: phoneCheck.value,
        destination: phoneCheck.value,
        email: coldEmail.trim() || undefined,
        digits: selectedDigits,
        locale: language,
        returnTo,
      });
      handleDispatchResult(res, 'sms');
    } finally {
      setSending(false);
    }
  };

  const handleRegenerateCode = async (overrides?: { digits?: OtpDigitLength; channel?: OtpChannel }) => {
    if (!otpChallenge || sending) return;
    if (resendRemainingMs > 0 && !overrides?.channel && !overrides?.digits) {
      setErrorMessage(t('otp.errRateLimited', { time: formatOtpCountdown(resendRemainingMs) }));
      return;
    }
    const targetChannel = overrides?.channel ?? otpChallenge.channel;
    const targetDigits = overrides?.digits ?? selectedDigits;
    const targetDest =
      targetChannel === 'sms'
        ? otpChallenge.phone || (otpChallenge.channel === 'sms' ? otpChallenge.destination : coldPhone)
        : otpChallenge.email;

    if (!targetDest) {
      setChannel(targetChannel);
      return;
    }

    setErrorMessage('');
    setSending(true);
    try {
      const res = await requestOtpChallenge({
        channel: targetChannel,
        email: otpChallenge.email,
        phone: targetChannel === 'sms' ? targetDest : otpChallenge.phone,
        destination: targetDest,
        digits: targetDigits,
        accountType: otpChallenge.accountType,
        locale: language,
        returnTo: returnTo ?? otpChallenge.returnTo,
      });
      if (overrides?.digits) setSelectedDigits(overrides.digits);
      handleDispatchResult(res, targetChannel);
    } finally {
      setSending(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (alreadyUsed) {
      setErrorMessage(t('otp.errAlreadyUsed'));
      return;
    }
    if (locked) {
      setErrorMessage(t('otp.errMaxAttempts'));
      return;
    }
    setSubmitting(true);
    try {
      const result = await verifyOtpAndComplete(otpInput);
      if (!result.verified) {
        setErrorMessage(
          mapOtpError(result.reason, {
            attemptsRemaining: result.attemptsRemaining,
            fallback: result.error,
          })
        );
        return;
      }

      const targetReturnTo = result.returnTo ?? returnTo;
      const challengePurpose = (otpChallenge as { purpose?: string } | null)?.purpose;
      const isResetPasswordFlow =
        purpose === 'reset_password' ||
        challengePurpose === 'reset_password' ||
        Boolean(targetReturnTo && targetReturnTo.startsWith('/reset-password'));

      if (result.signedInUser) {
        showToast({ type: 'success', title: t('otp.toastVerified') });
        onAuthenticated(result.signedInUser, {
          accountType: result.accountType,
          returnTo: targetReturnTo,
        });
        return;
      }

      if (isResetPasswordFlow) {
        showToast({ type: 'success', title: t('otp.toastVerified') });
        window.location.assign(targetReturnTo || '/reset-password');
        return;
      }

      setManualPasswordMode({
        email: result.email,
        accountType: result.accountType,
        returnTo: result.returnTo ?? returnTo,
        emailConfirmedBlocked: Boolean(result.emailConfirmedError),
      });
      if (result.emailConfirmedError && result.error) {
        setErrorMessage(result.error);
      } else {
        showToast({ type: 'success', title: t('otp.toastVerifiedManual') });
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t('otp.errGeneric'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualPasswordMode) return;
    const isReset =
      purpose === 'reset_password' ||
      (otpChallenge as { purpose?: string } | null)?.purpose === 'reset_password' ||
      Boolean(manualPasswordMode.returnTo?.startsWith('/reset-password'));
    if (isReset) {
      window.location.assign(manualPasswordMode.returnTo || '/reset-password');
      return;
    }
    setErrorMessage('');
    if (manualPassword.length < 6) {
      setErrorMessage(t('otp.passwordMinError'));
      return;
    }
    setSubmitting(true);
    try {
      const signedIn = await login(manualPasswordMode.email, manualPassword);
      showToast({ type: 'success', title: t('otp.toastVerified') });
      onAuthenticated(signedIn, {
        accountType: manualPasswordMode.accountType,
        returnTo: manualPasswordMode.returnTo ?? returnTo,
      });
    } catch (err) {
      if (err instanceof MarketplaceAuthError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(err instanceof Error ? err.message : t('otp.errGeneric'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (manualPasswordMode) {
    return (
      <div className={compact ? 'space-y-4' : 'space-y-5'}>
        <div className="p-3.5 rounded-md bg-[#f0fdf4] dark:bg-[#14532d]/25 border border-[#bbf7d0] dark:border-[#166534] flex items-start gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#15803d] dark:text-[#4ade80] shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-semibold text-[#14532d] dark:text-[#dcfce7]">
              {t('otp.manualTitle')}
            </p>
            <p className="text-[#166534] dark:text-[#bbf7d0]">
              {manualPasswordMode.emailConfirmedBlocked
                ? t('otp.manualEmailConfirmBlocked')
                : t('otp.manualPasswordPrompt')}
            </p>
          </div>
        </div>

        <form onSubmit={handleManualLoginSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="verified-login-email" className="block text-xs font-medium mb-1">
              {t('otp.channelEmail')}
            </label>
            <input
              id="verified-login-email"
              type="email"
              value={manualPasswordMode.email}
              readOnly
              className="w-full min-h-10 px-3 rounded-md bg-[#f3f2ee] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm text-[#525866] dark:text-[#a1a7b3]"
            />
          </div>

          <div>
            <label htmlFor="verified-login-password" className="block text-xs font-medium mb-1">
              {t('otp.passwordLabel')}
            </label>
            <GlowingField>
              <input
                id="verified-login-password"
                type={showManualPassword ? 'text' : 'password'}
                autoFocus
                required
                minLength={6}
                value={manualPassword}
                onChange={(e) => setManualPassword(e.target.value)}
                placeholder={t('otp.passwordPlaceholder')}
                className="w-full min-h-10 pl-3 pr-10 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
              />
              <button
                type="button"
                onClick={() => setShowManualPassword((v) => !v)}
                aria-label={showManualPassword ? t('otp.passwordHide') : t('otp.passwordShow')}
                className="absolute inset-y-0 right-0 z-10 px-3 flex items-center text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0]"
              >
                {showManualPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </GlowingField>
          </div>

          {errorMessage && (
            <p role="alert" className="text-xs text-[#b91c1c] dark:text-[#f87171]">
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="w-full min-h-11 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{submitting ? t('otp.manualSubmitting') : t('otp.manualSubmit')}</span>
          </button>
        </form>
      </div>
    );
  }

  if (!otpChallenge) {
    return (
      <div className={compact ? 'space-y-4' : 'space-y-5'}>
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-semibold text-[#14171d] dark:text-[#f4f4f0]">
            {t('otp.coldTitle')}
          </h2>
          <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
            {t('otp.coldSubtitle')}
          </p>
        </div>

        <form onSubmit={handleSendColdCode} className="space-y-4">
          <div>
            <span className="block text-xs font-medium mb-1.5">{t('otp.channelLabel')}</span>
            <div className="grid grid-cols-2 gap-2.5" role="group" aria-label={t('otp.channelLabel')}>
              <button
                type="button"
                aria-pressed={channel === 'email'}
                onClick={() => {
                  setChannel('email');
                  setErrorMessage('');
                }}
                className={`min-h-10 px-3 rounded-md border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                  channel === 'email'
                    ? 'bg-[#1d4e89] text-white border-[#1d4e89]'
                    : 'bg-[#faf9f6] dark:bg-[#101216] border-[#e4e2da] dark:border-[#272c36] text-[#14171d] dark:text-[#f4f4f0]'
                }`}
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('otp.channelEmail')}</span>
              </button>
              <button
                type="button"
                aria-pressed={channel === 'sms'}
                onClick={() => {
                  setChannel('sms');
                  setErrorMessage('');
                }}
                className={`min-h-10 px-3 rounded-md border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                  channel === 'sms'
                    ? 'bg-[#1d4e89] text-white border-[#1d4e89]'
                    : 'bg-[#faf9f6] dark:bg-[#101216] border-[#e4e2da] dark:border-[#272c36] text-[#14171d] dark:text-[#f4f4f0]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('otp.channelSms')}</span>
              </button>
            </div>
          </div>

          {channel === 'email' ? (
            <div>
              <label htmlFor="otp-cold-email" className="block text-xs font-medium mb-1">
                {t('otp.emailLabel')}
              </label>
              <GlowingField>
                <input
                  id="otp-cold-email"
                  type="email"
                  required
                  value={coldEmail}
                  onChange={(e) => setColdEmail(e.target.value)}
                  placeholder={t('otp.emailPlaceholder')}
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
              </GlowingField>
            </div>
          ) : (
            <div>
              <label htmlFor="otp-cold-phone" className="block text-xs font-medium mb-1">
                {t('otp.phoneLabel')}
              </label>
              <GlowingField>
                <input
                  id="otp-cold-phone"
                  type="tel"
                  inputMode="tel"
                  required
                  value={coldPhone}
                  onChange={(e) => setColdPhone(e.target.value)}
                  placeholder={t('otp.phonePlaceholder')}
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
              </GlowingField>
            </div>
          )}

          <div>
            <span className="block text-xs font-medium mb-1.5">{t('otp.codeLengthLabel')}</span>
            <div className="grid grid-cols-2 gap-2.5">
              {([6, 4] as const).map((len) => (
                <button
                  key={len}
                  type="button"
                  aria-pressed={selectedDigits === len}
                  onClick={() => setSelectedDigits(len)}
                  className={`min-h-9 px-3 rounded-md border text-xs font-medium transition-colors ${
                    selectedDigits === len
                      ? 'bg-[#1d4e89] text-white border-[#1d4e89]'
                      : 'bg-[#faf9f6] dark:bg-[#101216] border-[#e4e2da] dark:border-[#272c36] text-[#14171d] dark:text-[#f4f4f0]'
                  }`}
                >
                  {t('otp.digitsOption', { digits: len })}
                </button>
              ))}
            </div>
          </div>

          {errorMessage && (
            <p role="alert" className="text-xs text-[#b91c1c] dark:text-[#f87171]">
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={sending}
            aria-busy={sending}
            className="w-full min-h-11 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <KeyRound className="w-4 h-4" aria-hidden="true" />}
            <span>{sending ? t('otp.sendingCode') : t('otp.sendCode')}</span>
          </button>
        </form>

        {onSwitchToLogin && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => onSwitchToLogin(coldEmail)}
              className="text-xs text-[#1d4e89] dark:text-[#4b83c9] hover:underline"
            >
              {t('otp.backToLogin')}
            </button>
          </div>
        )}
      </div>
    );
  }

  const showPreviewCode = otpChallenge.deliveryMode === 'preview' && Boolean(otpChallenge.code);

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      <div className="space-y-1.5">
        <h2 className="font-display text-2xl font-semibold text-[#14171d] dark:text-[#f4f4f0]">
          {t('otp.activeTitle')}
        </h2>
        <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
          {showPreviewCode
            ? t('otp.activeSubtitlePreview', {
                destination: otpChallenge.destination,
                digits: otpChallenge.digits,
              })
            : t('otp.activeSubtitleLive', {
                destination: otpChallenge.destination,
                digits: otpChallenge.digits,
              })}{' '}
          {hasPendingCredentials ? t('otp.autoLoginHint') : t('otp.manualLoginHint')}
        </p>
      </div>

      {/* Status + optional preview box (only rendered in explicit preview mode) */}
      {showPreviewCode ? (
        <div
          data-testid="generated-otp-box"
          className="p-4 rounded-lg bg-[#faf9f6] dark:bg-[#101216] border border-[#d6d3c9] dark:border-[#2e3440] space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525866] dark:text-[#a1a7b3]">
            <span>{t('otp.previewLabel')}</span>
            <span
              data-testid="otp-countdown"
              aria-live="polite"
              className={`font-mono font-medium ${
                expired ? 'text-[#b91c1c] dark:text-[#f87171]' : 'text-[#1d4e89] dark:text-[#60a5fa]'
              }`}
            >
              {expired
                ? t('otp.countdownExpired')
                : t('otp.countdownValid', { time: formatOtpCountdown(remainingMs) })}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <output
              aria-label={t('otp.previewLabel')}
              data-testid="generated-otp-code"
              className="font-mono text-2xl sm:text-3xl font-bold tracking-[0.26em] text-[#14171d] dark:text-[#f4f4f0] select-all"
            >
              {otpChallenge.code}
            </output>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (otpChallenge.code) {
                    setOtpInput(otpChallenge.code);
                    setErrorMessage('');
                    otpInputRef.current?.focus();
                  }
                }}
                className="min-h-9 px-3 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium transition-colors"
              >
                {t('otp.fillCode')}
              </button>
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-9 px-3 rounded-md border border-[#e4e2da] dark:border-[#272c36] bg-white dark:bg-[#171a20] text-xs font-medium text-[#14171d] dark:text-[#f4f4f0] hover:border-[#1d4e89] flex items-center gap-1.5 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#15803d]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? t('otp.copiedCode') : t('otp.copyCode')}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-3.5 rounded-lg bg-[#faf9f6] dark:bg-[#101216] border border-[#d6d3c9] dark:border-[#2e3440] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#14171d] dark:text-[#f4f4f0]">
            {otpChallenge.channel === 'sms' ? (
              <MessageSquare className="w-3.5 h-3.5 text-[#1d4e89] dark:text-[#60a5fa]" aria-hidden="true" />
            ) : (
              <Mail className="w-3.5 h-3.5 text-[#1d4e89] dark:text-[#60a5fa]" aria-hidden="true" />
            )}
            <span>
              {t('otp.liveBadge', {
                channel: otpChallenge.channel === 'sms' ? t('otp.channelSms') : t('otp.channelEmail'),
              })}
            </span>
          </span>
          <span
            data-testid="otp-countdown"
            aria-live="polite"
            className={`font-mono font-medium ${
              expired ? 'text-[#b91c1c] dark:text-[#f87171]' : 'text-[#1d4e89] dark:text-[#60a5fa]'
            }`}
          >
            {expired
              ? t('otp.countdownExpired')
              : t('otp.countdownValid', { time: formatOtpCountdown(remainingMs) })}
          </span>
        </div>
      )}

      {(expired || locked || alreadyUsed) && (
        <div
          role="alert"
          className="p-3 rounded-md bg-[#fef2f2] dark:bg-[#7f1d1d]/25 border border-[#fecaca] dark:border-[#991b1b] text-xs text-[#b91c1c] dark:text-[#fca5a5] flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {alreadyUsed
              ? t('otp.errAlreadyUsed')
              : locked
                ? t('otp.errMaxAttempts')
                : t('otp.errExpired')}
          </span>
        </div>
      )}

      <form onSubmit={handleVerifySubmit} className="space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label htmlFor="otp-code-input" className="block text-xs font-medium">
              {t('otp.codeInputLabel', { digits: otpChallenge.digits })}
            </label>
            <span
              data-testid="otp-attempts-remaining"
              className={`text-[11px] font-medium ${
                attemptsRemaining <= 2
                  ? 'text-[#b91c1c] dark:text-[#f87171]'
                  : 'text-[#525866] dark:text-[#a1a7b3]'
              }`}
            >
              {t('otp.attemptsLeft', { count: attemptsRemaining })}
            </span>
          </div>
          <GlowingField>
            <input
              ref={otpInputRef}
              id="otp-code-input"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={otpChallenge.digits}
              disabled={submitting || locked || alreadyUsed}
              value={otpInput}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, otpChallenge.digits);
                setOtpInput(digitsOnly);
                if (errorMessage) setErrorMessage('');
              }}
              placeholder={otpChallenge.digits === 4 ? t('otp.codePlaceholder4') : t('otp.codePlaceholder6')}
              className="w-full min-h-11 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] font-mono text-lg tracking-[0.25em] text-center disabled:opacity-60"
            />
          </GlowingField>
        </div>

        {errorMessage && (
          <p role="alert" className="text-xs text-[#b91c1c] dark:text-[#f87171]">
            {errorMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || locked || alreadyUsed}
          aria-busy={submitting}
          className="w-full min-h-11 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all active:scale-95"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          <span>
            {submitting
              ? t('otp.verifying')
              : hasPendingCredentials
                ? t('otp.verifyAndLogin')
                : t('otp.verifyCode')}
          </span>
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#e4e2da] dark:border-[#272c36] text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={sending || resendRemainingMs > 0}
            aria-busy={sending}
            onClick={() => void handleRegenerateCode()}
            className="inline-flex items-center gap-1.5 text-[#1d4e89] dark:text-[#60a5fa] font-medium hover:underline disabled:opacity-50 disabled:no-underline"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${sending ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>
              {resendRemainingMs > 0
                ? t('otp.resendCooldown', { time: formatOtpCountdown(resendRemainingMs) })
                : t('otp.resendCode')}
            </span>
          </button>
          <span className="text-[#9ca3af]">|</span>
          <button
            type="button"
            disabled={sending || resendRemainingMs > 0}
            onClick={() => {
              const nextDigits: OtpDigitLength = selectedDigits === 6 ? 4 : 6;
              void handleRegenerateCode({ digits: nextDigits });
            }}
            className="text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0] hover:underline disabled:opacity-50 disabled:no-underline"
          >
            {selectedDigits === 6 ? t('otp.switchTo4') : t('otp.switchTo6')}
          </button>
        </div>

        {onSwitchToLogin && (
          <button
            type="button"
            onClick={() => onSwitchToLogin(otpChallenge.email)}
            className="text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0] hover:underline"
          >
            {t('otp.loginPageLink')}
          </button>
        )}
      </div>
    </div>
  );
}
