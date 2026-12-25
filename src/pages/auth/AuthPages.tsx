import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { OtpVerificationPanel } from '../../components/auth/OtpVerificationPanel';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { GlowingField } from '../../components/ui/GlowingInput';
import { SeoHead } from '../../components/ui/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { MarketplaceAuthError } from '../../services/marketplaceService';
import { resetPasswordViaSupabase } from '../../services/supabaseSync';
import type { Profile } from '../../types/marketplace';
import { isVerifiedAdmin, sanitizeReturnTo } from '../../utils/marketplaceLogic';

const RESET_TOKEN_STORAGE_KEY = 'hunarim_reset_token';

const loginSchema = z.object({
  email: z.string().email("To'g'ri email manzilini kiriting"),
  password: z.string().min(6, "Parol kamida 6 ta belgidan iborat bo'lishi kerak"),
});

const registerSchema = z
  .object({
    fullName: z.string().min(3, "Ism-familiya kamida 3 ta harf bo'lishi kerak"),
    email: z.string().email("To'g'ri email manzilini kiriting"),
    phone: z.string().min(9, "Telefon raqamini to'g'ri kiriting"),
    password: z.string().min(6, "Parol kamida 6 ta belgidan iborat bo'lishi kerak"),
    confirmPassword: z.string().min(6, 'Parolni tasdiqlang'),
    accountType: z.enum(['customer', 'artisan']),
    acceptTerms: z.boolean().refine((v) => v, 'Foydalanish shartlariga rozilik berish shart'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Parollar mos kelmadi',
    path: ['confirmPassword'],
  });

type AuthLang = 'uz' | 'en' | 'ru';

const AUTH_COPY = {
  loginTitle: { uz: 'Tizimga kirish', en: 'Sign in', ru: 'Вход в аккаунт' },
  loginSubtitle: {
    uz: 'Hisobingizga kiring va xaridlaringizni davom ettiring.',
    en: 'Sign in to your account and continue shopping.',
    ru: 'Войдите в аккаунт и продолжите покупки.',
  },
  loginError: {
    uz: 'Kirishda xatolik yuz berdi',
    en: 'Sign-in error occurred',
    ru: 'Ошибка при входе',
  },
  passwordLabel: { uz: 'Parol', en: 'Password', ru: 'Пароль' },
  hidePassword: { uz: 'Parolni yashirish', en: 'Hide password', ru: 'Скрыть пароль' },
  showPassword: { uz: "Parolni ko'rsatish", en: 'Show password', ru: 'Показать пароль' },
  checking: { uz: 'Tekshirilmoqda...', en: 'Checking...', ru: 'Проверка...' },
  signIn: { uz: 'Kirish', en: 'Sign in', ru: 'Войти' },
  forgotPassword: { uz: 'Parolni unutdingizmi?', en: 'Forgot password?', ru: 'Забыли пароль?' },
  register: { uz: "Ro'yxatdan o'tish", en: 'Sign up', ru: 'Регистрация' },
  registerError: {
    uz: "Ro'yxatdan o'tishda xatolik",
    en: 'Registration error',
    ru: 'Ошибка регистрации',
  },
  confirmPassword: { uz: 'Parolni tasdiqlang', en: 'Confirm password', ru: 'Подтвердите пароль' },
  goToLoginPage: { uz: "{authText('goToLoginPage', language)}", en: 'Go to sign-in page', ru: 'Перейти на страницу входа' },
  creating: { uz: 'Yaratilmoqda...', en: 'Creating...', ru: 'Создание...' },
  haveAccount: { uz: 'Hisobingiz bormi?', en: 'Already have an account?', ru: 'Уже есть аккаунт?' },
  resetTitle: { uz: 'Parolni tiklash', en: 'Reset password', ru: 'Восстановление пароля' },
  backToLoginPage: { uz: "{authText('backToLoginPage', language)}", en: 'Back to sign-in page', ru: 'Вернуться ко входу' },
  resetFailed: {
    uz: 'Parolni yangilab bo‘lmadi. Qayta OTP tasdiqlang.',
    en: 'Could not update password. Verify OTP again.',
    ru: 'Не удалось обновить пароль. Повторно подтвердите OTP.',
  },
  passwordUpdated: { uz: 'Parol muvaffaqiyatli yangilandi.', en: 'Password updated successfully.', ru: 'Пароль успешно обновлён.' },
  saving: { uz: 'Saqlanmoqda...', en: 'Saving...', ru: 'Сохранение...' },
  savePassword: { uz: 'Parolni saqlash', en: 'Save password', ru: 'Сохранить пароль' },
  loginPageLink: { uz: 'Kirish sahifasi', en: 'Sign-in page', ru: 'Страница входа' },
} as const;

function authText(key: keyof typeof AUTH_COPY, lang: string): string {
  const safeLang: AuthLang = lang === 'en' || lang === 'ru' ? lang : 'uz';
  return AUTH_COPY[key][safeLang];
}

function redirectByRole(role: Profile['role']): string {
  if (role === 'admin') return '/admin';
  if (role === 'artisan') return '/artisan';
  return '/';
}

export function LoginPage() {
  const { language } = useLanguage();
  const { login } = useAuth();
  const { refreshData } = useMarketplace();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const returnTo = params.get('returnTo');
  const initialEmail = params.get('email') ?? '';
  const verifiedBanner = params.get('verified') === '1';
  const [serverError, setServerError] = useState('');
  const [emailNotConfirmedFor, setEmailNotConfirmedFor] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: initialEmail, password: '' },
  });

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError('');
    setEmailNotConfirmedFor('');
    try {
      const user = await login(values.email, values.password);
      refreshData();
      if (isVerifiedAdmin(user)) {
        navigate('/admin', { replace: true });
        return;
      }
      const target = returnTo ? sanitizeReturnTo(returnTo, redirectByRole(user.role)) : redirectByRole(user.role);
      navigate(target, { replace: true });
    } catch (err) {
      if (err instanceof MarketplaceAuthError && err.code === 'EMAIL_NOT_CONFIRMED') {
        setEmailNotConfirmedFor(values.email.trim());
      }
      setServerError(err instanceof Error ? err.message : authText('loginError', language));
    }
  };

  const registerHref = returnTo ? `/register?returnTo=${encodeURIComponent(returnTo)}` : '/register';
  const verifyHref = `/verify-email?email=${encodeURIComponent(emailNotConfirmedFor)}${
    returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ''
  }`;

  return (
    <PublicLayout>
      <SeoHead title={authText('loginTitle', language)} canonicalPath="/login" />
      <div className="w-full max-w-[460px] mx-auto px-4 py-12 overflow-x-hidden">
        <div className="min-w-0 p-6 sm:p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-6">
          <div>
            <h1 className="font-display text-3xl font-semibold">{authText('loginTitle', language)}</h1>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
              {authText('loginSubtitle', language)}
            </p>
          </div>

          {verifiedBanner && (
            <div className="p-3 rounded-md bg-[#f0fdf4] dark:bg-[#14532d]/25 border border-[#bbf7d0] dark:border-[#166534] text-xs text-[#166534] dark:text-[#bbf7d0]">
              Tasdiqlash kodi qabul qilindi. Endi email va parolingiz bilan tizimga kiring.
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="min-w-0">
              <label htmlFor="login-email" className="block text-xs font-medium mb-1">
                Email
              </label>
              <GlowingField>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  {...register('email')}
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
              </GlowingField>
              {errors.email && <p className="text-xs text-[#b91c1c] mt-1">{errors.email.message}</p>}
            </div>

            <div className="min-w-0">
              <label htmlFor="login-password" className="block text-xs font-medium mb-1">
                Parol
              </label>
              <GlowingField>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  {...register('password')}
                  className="w-full min-h-10 pl-3 pr-10 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? authText('hidePassword', language) : authText('showPassword', language)}
                  className="absolute inset-y-0 right-0 z-10 px-3 flex items-center text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </GlowingField>
              {errors.password && <p className="text-xs text-[#b91c1c] mt-1">{errors.password.message}</p>}
            </div>

            {serverError && (
              <div role="alert" className="space-y-2">
                <p className="text-xs text-[#b91c1c] dark:text-[#f87171]">{serverError}</p>
                {emailNotConfirmedFor && (
                  <Link
                    to={verifyHref}
                    className="inline-flex items-center justify-center min-h-9 px-3 rounded-md border border-[#1d4e89] text-[#1d4e89] dark:text-[#60a5fa] text-xs font-medium hover:bg-[#1d4e89]/5"
                  >
                    Tasdiqlash sahifasiga o'tish
                  </Link>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-11 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{isSubmitting ? authText('checking', language) : authText('signIn', language)}</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <Link to="/forgot-password" className="text-[#1d4e89] dark:text-[#4b83c9] hover:underline">
              Parolni unutdingizmi?
            </Link>
            <Link to={registerHref} className="text-[#1d4e89] dark:text-[#4b83c9] hover:underline">
              Ro'yxatdan o'tish
            </Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function RegisterPage() {
  const { language } = useLanguage();
  const { register: registerUser } = useAuth();
  const { refreshData } = useMarketplace();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialType = params.get('role') === 'artisan' ? 'artisan' : 'customer';
  const returnTo = params.get('returnTo');
  const [serverError, setServerError] = useState('');
  const [registerErrorCode, setRegisterErrorCode] = useState<MarketplaceAuthError['code'] | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      accountType: initialType,
      acceptTerms: false,
    },
  });

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setServerError('');
    setRegisterErrorCode(null);
    try {
      const res = await registerUser({
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
        password: values.password,
        accountType: values.accountType,
        returnTo: returnTo ?? undefined,
      });
      refreshData();
      if (res.requiresEmailVerification) {
        const nextUrl = returnTo ? `/verify-email?returnTo=${encodeURIComponent(returnTo)}` : '/verify-email';
        navigate(nextUrl, { replace: true });
        return;
      }
      if (returnTo) {
        navigate(sanitizeReturnTo(returnTo, '/'), { replace: true });
      } else {
        navigate(values.accountType === 'artisan' ? '/artisan/onboarding' : '/', { replace: true });
      }
    } catch (err) {
      if (err instanceof MarketplaceAuthError) {
        setRegisterErrorCode(err.code);
      }
      setServerError(err instanceof Error ? err.message : authText('registerError', language));
    }
  };

  const loginHref = returnTo ? `/login?returnTo=${encodeURIComponent(returnTo)}` : '/login';
  const recoveryLoginHref = (() => {
    const qp = new URLSearchParams();
    const typedEmail = getValues('email').trim();
    if (typedEmail) qp.set('email', typedEmail);
    if (returnTo) qp.set('returnTo', returnTo);
    const qs = qp.toString();
    return qs ? `/login?${qs}` : '/login';
  })();

  return (
    <PublicLayout>
      <SeoHead title={authText('register', language)} canonicalPath="/register" />
      <div className="w-full max-w-[520px] mx-auto px-4 py-12 overflow-x-hidden">
        <div className="min-w-0 p-6 sm:p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-6">
          <div>
            <h1 className="font-display text-3xl font-semibold">{authText('register', language)}</h1>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
              Yangi xaridor yoki hunarmand hisobini yarating.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="min-w-0">
              <span className="block text-xs font-medium mb-1.5">Hisob turi</span>
              <div className="grid grid-cols-2 gap-3">
                <label className="min-w-0 flex items-center gap-2 p-3 rounded-md border border-[#e4e2da] dark:border-[#272c36] cursor-pointer text-sm">
                  <input type="radio" value="customer" {...register('accountType')} />
                  <span className="truncate">Xaridor</span>
                </label>
                <label className="min-w-0 flex items-center gap-2 p-3 rounded-md border border-[#e4e2da] dark:border-[#272c36] cursor-pointer text-sm">
                  <input type="radio" value="artisan" {...register('accountType')} />
                  <span className="truncate">Hunarmand</span>
                </label>
              </div>
            </div>

            <div className="min-w-0">
              <label htmlFor="reg-name" className="block text-xs font-medium mb-1">To'liq ism-familiya</label>
              <GlowingField>
                <input id="reg-name" {...register('fullName')} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
              </GlowingField>
              {errors.fullName && <p className="text-xs text-[#b91c1c] mt-1">{errors.fullName.message}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <label htmlFor="reg-email" className="block text-xs font-medium mb-1">Email</label>
                <GlowingField>
                  <input id="reg-email" type="email" {...register('email')} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
                </GlowingField>
                {errors.email && <p className="text-xs text-[#b91c1c] mt-1">{errors.email.message}</p>}
              </div>
              <div className="min-w-0">
                <label htmlFor="reg-phone" className="block text-xs font-medium mb-1">Telefon raqami</label>
                <GlowingField>
                  <input id="reg-phone" placeholder="+998 90 123 45 67" {...register('phone')} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
                </GlowingField>
                {errors.phone && <p className="text-xs text-[#b91c1c] mt-1">{errors.phone.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <label htmlFor="reg-pass" className="block text-xs font-medium mb-1">{authText('passwordLabel', language)}</label>
                <GlowingField>
                  <input
                    id="reg-pass"
                    type={showPassword ? 'text' : 'password'}
                    {...register('password')}
                    className="w-full min-h-10 pl-3 pr-10 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? authText('hidePassword', language) : authText('showPassword', language)}
                    className="absolute inset-y-0 right-0 z-10 px-3 flex items-center text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </GlowingField>
                {errors.password && <p className="text-xs text-[#b91c1c] mt-1">{errors.password.message}</p>}
              </div>
              <div className="min-w-0">
                <label htmlFor="reg-pass2" className="block text-xs font-medium mb-1">{authText('confirmPassword', language)}</label>
                <GlowingField>
                  <input
                    id="reg-pass2"
                    type={showConfirmPassword ? 'text' : 'password'}
                    {...register('confirmPassword')}
                    className="w-full min-h-10 pl-3 pr-10 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={showConfirmPassword ? authText('hidePassword', language) : authText('showPassword', language)}
                    className="absolute inset-y-0 right-0 z-10 px-3 flex items-center text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0]"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </GlowingField>
                {errors.confirmPassword && <p className="text-xs text-[#b91c1c] mt-1">{errors.confirmPassword.message}</p>}
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs cursor-pointer">
              <input type="checkbox" {...register('acceptTerms')} className="mt-0.5 shrink-0" />
              <span className="break-words">
                <Link to="/terms" className="text-[#1d4e89] underline">Foydalanish shartlari</Link> va{' '}
                <Link to="/privacy" className="text-[#1d4e89] underline">maxfiylik siyosati</Link> bilan tanishdim va roziman.
              </span>
            </label>
            {errors.acceptTerms && <p className="text-xs text-[#b91c1c]">{errors.acceptTerms.message}</p>}
            {serverError && (
              <div role="alert" className="p-3 rounded-md bg-[#fef2f2] dark:bg-[#7f1d1d]/20 border border-[#fecaca] dark:border-[#991b1b] space-y-2">
                <p className="text-xs text-[#b91c1c] dark:text-[#fca5a5]">{serverError}</p>
                {(registerErrorCode === 'RATE_LIMIT' || registerErrorCode === 'USER_EXISTS') && (
                  <Link
                    to={recoveryLoginHref}
                    className="inline-flex items-center justify-center min-h-8 px-3 rounded-md bg-white dark:bg-[#171a20] border border-[#1d4e89] text-[#1d4e89] dark:text-[#7db3f5] text-xs font-medium hover:bg-[#1d4e89]/5"
                  >
                    {authText('goToLoginPage', language)}
                  </Link>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-11 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{isSubmitting ? authText('creating', language) : authText('register', language)}</span>
            </button>
          </form>

          <p className="text-xs text-center text-[#525866] dark:text-[#a1a7b3]">
            {authText('haveAccount', language)} <Link to={loginHref} className="text-[#1d4e89] hover:underline">{authText('signIn', language)}</Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ForgotPasswordPage() {
  const { language } = useLanguage();
  const { requestOtpChallenge } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const normalizedEmail = email.trim().toLowerCase();
  const verifyUrl = `/verify-email?email=${encodeURIComponent(normalizedEmail)}&purpose=reset_password&returnTo=${encodeURIComponent('/reset-password')}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSent(false);
    setSubmitting(true);
    try {
      const res = await requestOtpChallenge({
        email: normalizedEmail,
        channel: 'email',
        purpose: 'reset_password',
      });
      if (res.ok) {
        setSent(true);
        navigate(verifyUrl, { replace: true });
      } else {
        setError(res.error || 'Kod yuborishda xatolik yuz berdi.');
      }
    } catch {
      setError("Tarmoq xatoligi. Qayta urinib ko'ring.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <SeoHead title={authText('resetTitle', language)} canonicalPath="/forgot-password" />
      <div className="w-full max-w-[460px] mx-auto px-4 py-12 overflow-x-hidden">
        <div className="min-w-0 p-6 sm:p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
          <h1 className="font-display text-3xl font-semibold">{authText('resetTitle', language)}</h1>
          <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
            Ro'yxatdan o'tgan email manzilingizni kiriting — 6 xonali tasdiqlash kodini yuboramiz.
          </p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <GlowingField>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email manzili"
                className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
              />
            </GlowingField>
            {error && (
              <p role="alert" className="text-xs text-[#b91c1c] dark:text-[#f87171]">
                {error}
              </p>
            )}
            {sent && (
              <p className="text-xs text-[#15803d] dark:text-[#4ade80]">
                6 xonali tasdiqlash kodi email manzilingizga yuborildi.{' '}
                <Link to={verifyUrl} className="underline">
                  Kodni kiritish sahifasi
                </Link>
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-10 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{submitting ? 'Yuborilmoqda...' : 'Tasdiqlash kodini yuborish'}</span>
            </button>
          </form>
          <p className="text-xs text-center text-[#525866] dark:text-[#a1a7b3]">
            <Link to="/login" className="text-[#1d4e89] dark:text-[#4b83c9] hover:underline">
              {authText('backToLoginPage', language)}
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ResetPasswordPage() {
  const { language } = useLanguage();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDone(false);
    setSubmitting(true);
    try {
      let resetToken = '';
      try {
        resetToken = sessionStorage.getItem(RESET_TOKEN_STORAGE_KEY) ?? '';
      } catch {
        resetToken = '';
      }

      if (!resetToken) {
        setError('Tasdiqlash muddati tugagan yoki topilmadi. Qaytadan 6 xonali kod oling.');
        return;
      }

      const res = await resetPasswordViaSupabase({ resetToken, password });
      if (!res.ok) {
        setError(res.error || authText('resetFailed', language));
        return;
      }

      try {
        sessionStorage.removeItem(RESET_TOKEN_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      setDone(true);
    } catch {
      setError('Tarmoq xatoligi. Qayta urinib ko‘ring.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <SeoHead title="Yangi parol o'rnatish" canonicalPath="/reset-password" />
      <div className="w-full max-w-[460px] mx-auto px-4 py-12 overflow-x-hidden">
        <div className="min-w-0 p-6 sm:p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
          <h1 className="font-display text-3xl font-semibold">Yangi parol o'rnatish</h1>
          <form onSubmit={handleSubmit} className="space-y-4">
            <GlowingField>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Yangi parol (kamida 6 belgi)"
                className="w-full min-h-10 pl-3 pr-10 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? authText('hidePassword', language) : authText('showPassword', language)}
                className="absolute inset-y-0 right-0 z-10 px-3 flex items-center text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </GlowingField>
            {error && (
              <p role="alert" className="text-xs text-[#b91c1c] dark:text-[#f87171]">
                {error}
              </p>
            )}
            {done && (
              <p className="text-xs text-[#15803d] dark:text-[#4ade80]">
                {authText('passwordUpdated', language)} <Link to="/login" className="underline">{authText('loginTitle', language)}</Link>
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-10 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{submitting ? authText('saving', language) : authText('savePassword', language)}</span>
            </button>
          </form>
        </div>
      </div>
    </PublicLayout>
  );
}

export function VerifyEmailPage() {
  const { language } = useLanguage();
  const { refreshData } = useMarketplace();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialEmail = params.get('email') ?? '';
  const returnTo = params.get('returnTo') ?? undefined;

  return (
    <PublicLayout>
      <SeoHead title="Hisobni tasdiqlash" canonicalPath="/verify-email" />
      <div className="w-full max-w-[500px] mx-auto px-4 py-12 overflow-x-hidden">
        <div className="min-w-0 p-6 sm:p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
          <OtpVerificationPanel
            initialEmail={initialEmail}
            returnTo={returnTo}
            onAuthenticated={(signedInUser, meta) => {
              refreshData();
              if (isVerifiedAdmin(signedInUser)) {
                navigate('/admin', { replace: true });
                return;
              }
              const targetReturnTo = meta.returnTo ?? returnTo;
              if (targetReturnTo) {
                navigate(sanitizeReturnTo(targetReturnTo, '/'), { replace: true });
                return;
              }
              if (meta.accountType === 'artisan' || signedInUser.role === 'artisan') {
                navigate('/artisan/onboarding', { replace: true });
                return;
              }
              navigate('/', { replace: true });
            }}
            onSwitchToLogin={(emailForLogin) => {
              const qp = new URLSearchParams();
              if (emailForLogin) qp.set('email', emailForLogin);
              if (returnTo) qp.set('returnTo', returnTo);
              const qs = qp.toString();
              navigate(qs ? `/login?${qs}` : '/login');
            }}
          />
        </div>
      </div>
    </PublicLayout>
  );
}

export function AuthCallbackPage() {
  const { language } = useLanguage();
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (user) {
      navigate(redirectByRole(user.role), { replace: true });
    }
  }, [user, navigate]);

  return (
    <PublicLayout>
      <div className="w-full max-w-[480px] mx-auto px-4 py-16 text-center space-y-4 overflow-x-hidden">
        <h1 className="font-display text-3xl font-semibold">Sessiya tasdiqlandi</h1>
        <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
          Hisobingiz tekshirilmoqda. Zarurat bo'lsa, kirish sahifasiga o'ting.
        </p>
        <Link to="/login" className="inline-block px-5 py-2.5 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
          Kirish sahifasi
        </Link>
      </div>
    </PublicLayout>
  );
}