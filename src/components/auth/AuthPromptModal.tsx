import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Loader2, X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../../context/AuthContext';
import { useAuthPrompt } from '../../context/AuthModalContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { MarketplaceAuthError } from '../../services/marketplaceService';
import { isVerifiedAdmin, sanitizeReturnTo } from '../../utils/marketplaceLogic';
import { GlowingField } from '../ui/GlowingInput';
import { OtpVerificationPanel } from './OtpVerificationPanel';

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

export function AuthPromptModal() {
  const { isOpen, options, closeAuthPrompt } = useAuthPrompt();
  const { login, register: registerUser, generateNewOtp } = useAuth();
  const { refreshData } = useMarketplace();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'login' | 'register' | 'verify'>('login');
  const [serverError, setServerError] = useState('');
  const [registerErrorCode, setRegisterErrorCode] = useState<MarketplaceAuthError['code'] | null>(null);
  const [emailNotConfirmedFor, setEmailNotConfirmedFor] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTab(options.defaultTab ?? 'login');
      setServerError('');
      setRegisterErrorCode(null);
      setEmailNotConfirmedFor('');
    }
  }, [isOpen, options.defaultTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthPrompt();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeAuthPrompt]);

  const loginForm = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const regForm = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      accountType: 'customer',
      acceptTerms: false,
    },
  });

  if (!isOpen) return null;

  const title =
    tab === 'verify'
      ? 'Hisobni tasdiqlash'
      : (options.title ?? 'Davom etish uchun tizimga kiring');
  const message =
    tab === 'verify'
      ? "Sayt ichida yaratilgan kodni kiriting — so'ngra email va parolingiz bilan tizimga kirasiz."
      : (options.message ?? "Buyurtmani rasmiylashtirish uchun tizimga kiring yoki ro'yxatdan o'ting.");

  const completeAuthNavigation = (userRole: 'customer' | 'artisan' | 'admin', customReturnTo?: string) => {
    closeAuthPrompt();
    if (isVerifiedAdmin({ role: userRole })) {
      navigate('/admin', { replace: true });
      return;
    }
    const target = customReturnTo ?? options.returnTo;
    if (target) {
      navigate(sanitizeReturnTo(target, '/'));
    }
  };

  const handleLoginSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError('');
    setEmailNotConfirmedFor('');
    try {
      const signedInUser = await login(values.email, values.password);
      refreshData();
      options.onSuccess?.(signedInUser);
      loginForm.reset();
      completeAuthNavigation(signedInUser.role);
    } catch (err) {
      if (err instanceof MarketplaceAuthError && err.code === 'EMAIL_NOT_CONFIRMED') {
        setEmailNotConfirmedFor(values.email.trim());
      }
      setServerError(err instanceof Error ? err.message : 'Kirishda xatolik yuz berdi');
    }
  };

  const handleRegisterSubmit = async (values: z.infer<typeof registerSchema>) => {
    setServerError('');
    setRegisterErrorCode(null);
    try {
      const res = await registerUser({
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
        password: values.password,
        accountType: values.accountType,
        returnTo: options.returnTo,
      });
      refreshData();
      regForm.reset();
      if (res.requiresEmailVerification) {
        setTab('verify');
        return;
      }
      options.onSuccess?.(res.user);
      if (!options.returnTo && values.accountType === 'artisan') {
        closeAuthPrompt();
        navigate('/artisan/onboarding');
        return;
      }
      completeAuthNavigation(res.user.role);
    } catch (err) {
      if (err instanceof MarketplaceAuthError) {
        setRegisterErrorCode(err.code);
      }
      setServerError(err instanceof Error ? err.message : "Ro'yxatdan o'tishda xatolik");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px] modal-backdrop-enter"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-prompt-title"
    >
      <div className="relative w-full max-w-[460px] max-h-[90vh] overflow-y-auto rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] p-6 sm:p-7 space-y-5 shadow-xl modal-panel-enter">
        <button
          type="button"
          onClick={closeAuthPrompt}
          aria-label="Oynani yopish"
          className="absolute top-4 right-4 w-9 h-9 rounded-md border border-[#e4e2da] dark:border-[#272c36] flex items-center justify-center text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0]"
        >
          <X className="w-4 h-4" />
        </button>

        {tab !== 'verify' && (
          <div className="pr-8">
            <h2 id="auth-prompt-title" className="font-display text-2xl font-semibold text-[#14171d] dark:text-[#f4f4f0]">
              {title}
            </h2>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">{message}</p>
          </div>
        )}

        {tab === 'verify' && <h2 id="auth-prompt-title" className="sr-only">{title}</h2>}

        {tab !== 'verify' && (
          <div
            role="tablist"
            aria-label="Kirish yoki ro'yxatdan o'tish"
            className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#f3f2ee] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => {
                setTab('login');
                setServerError('');
                setEmailNotConfirmedFor('');
              }}
              className={`py-2 px-3 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'login'
                  ? 'bg-white dark:bg-[#171a20] text-[#14171d] dark:text-[#f4f4f0] border border-[#e4e2da] dark:border-[#272c36]'
                  : 'text-[#525866] dark:text-[#a1a7b3]'
              }`}
            >
              Tizimga kirish
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              onClick={() => {
                setTab('register');
                setServerError('');
                setEmailNotConfirmedFor('');
              }}
              className={`py-2 px-3 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'register'
                  ? 'bg-white dark:bg-[#171a20] text-[#14171d] dark:text-[#f4f4f0] border border-[#e4e2da] dark:border-[#272c36]'
                  : 'text-[#525866] dark:text-[#a1a7b3]'
              }`}
            >
              Ro'yxatdan o'tish
            </button>
          </div>
        )}

        {tab === 'verify' ? (
          <OtpVerificationPanel
            compact
            returnTo={options.returnTo}
            onAuthenticated={(signedInUser, meta) => {
              refreshData();
              options.onSuccess?.(signedInUser);
              if (!options.returnTo && !meta.returnTo && meta.accountType === 'artisan') {
                closeAuthPrompt();
                navigate('/artisan/onboarding');
                return;
              }
              completeAuthNavigation(signedInUser.role, meta.returnTo);
            }}
            onSwitchToLogin={(emailForLogin) => {
              if (emailForLogin) {
                loginForm.setValue('email', emailForLogin);
              }
              setTab('login');
              setServerError('');
            }}
          />
        ) : tab === 'login' ? (
          <form onSubmit={loginForm.handleSubmit(handleLoginSubmit)} className="space-y-4">
            <div>
              <label htmlFor="modal-login-email" className="block text-xs font-medium mb-1">
                Email
              </label>
              <GlowingField>
                <input
                  id="modal-login-email"
                  type="email"
                  autoComplete="email"
                  {...loginForm.register('email')}
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
              </GlowingField>
              {loginForm.formState.errors.email && (
                <p className="text-xs text-[#b91c1c] mt-1">{loginForm.formState.errors.email.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="modal-login-password" className="block text-xs font-medium mb-1">
                Parol
              </label>
              <GlowingField>
                <input
                  id="modal-login-password"
                  type={showLoginPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  {...loginForm.register('password')}
                  className="w-full min-h-10 pl-3 pr-10 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((v) => !v)}
                  aria-label={showLoginPassword ? 'Parolni yashirish' : "Parolni ko'rsatish"}
                  className="absolute inset-y-0 right-0 z-10 px-3 flex items-center text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0]"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </GlowingField>
              {loginForm.formState.errors.password && (
                <p className="text-xs text-[#b91c1c] mt-1">{loginForm.formState.errors.password.message}</p>
              )}
            </div>

            {serverError && (
              <div role="alert" className="space-y-2">
                <p className="text-xs text-[#b91c1c] dark:text-[#f87171]">{serverError}</p>
                {emailNotConfirmedFor && (
                  <button
                    type="button"
                    onClick={() => {
                      generateNewOtp({
                        email: emailNotConfirmedFor,
                        returnTo: options.returnTo,
                      });
                      setTab('verify');
                      setServerError('');
                    }}
                    className="inline-flex items-center justify-center min-h-9 px-3 rounded-md border border-[#1d4e89] text-[#1d4e89] dark:text-[#60a5fa] text-xs font-medium hover:bg-[#1d4e89]/5"
                  >
                    Sayt ichidagi kod bilan tasdiqlash
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loginForm.formState.isSubmitting}
              className="w-full min-h-11 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              {loginForm.formState.isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{loginForm.formState.isSubmitting ? 'Tekshirilmoqda...' : 'Kirish'}</span>
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <Link
                to="/forgot-password"
                onClick={closeAuthPrompt}
                className="text-[#1d4e89] dark:text-[#4b83c9] hover:underline"
              >
                Parolni unutdingizmi?
              </Link>
              <button
                type="button"
                onClick={() => setTab('register')}
                className="text-[#1d4e89] dark:text-[#4b83c9] hover:underline"
              >
                Hisob yaratish
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={regForm.handleSubmit(handleRegisterSubmit)} className="space-y-3.5">
            <div>
              <span className="block text-xs font-medium mb-1">Hisob turi</span>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex items-center gap-2 p-2.5 rounded-md border border-[#e4e2da] dark:border-[#272c36] cursor-pointer text-xs">
                  <input type="radio" value="customer" {...regForm.register('accountType')} />
                  <span>Xaridor</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded-md border border-[#e4e2da] dark:border-[#272c36] cursor-pointer text-xs">
                  <input type="radio" value="artisan" {...regForm.register('accountType')} />
                  <span>Hunarmand</span>
                </label>
              </div>
            </div>

            <div>
              <label htmlFor="modal-reg-name" className="block text-xs font-medium mb-1">
                To'liq ism-familiya
              </label>
              <GlowingField>
                <input
                  id="modal-reg-name"
                  {...regForm.register('fullName')}
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
              </GlowingField>
              {regForm.formState.errors.fullName && (
                <p className="text-xs text-[#b91c1c] mt-1">{regForm.formState.errors.fullName.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="modal-reg-email" className="block text-xs font-medium mb-1">
                  Email
                </label>
                <GlowingField>
                  <input
                    id="modal-reg-email"
                    type="email"
                    {...regForm.register('email')}
                    className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                  />
                </GlowingField>
                {regForm.formState.errors.email && (
                  <p className="text-xs text-[#b91c1c] mt-1">{regForm.formState.errors.email.message}</p>
                )}
              </div>
              <div>
                <label htmlFor="modal-reg-phone" className="block text-xs font-medium mb-1">
                  Telefon raqami
                </label>
                <GlowingField>
                  <input
                    id="modal-reg-phone"
                    placeholder="+998 90 123 45 67"
                    {...regForm.register('phone')}
                    className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                  />
                </GlowingField>
                {regForm.formState.errors.phone && (
                  <p className="text-xs text-[#b91c1c] mt-1">{regForm.formState.errors.phone.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="modal-reg-pass" className="block text-xs font-medium mb-1">
                  Parol
                </label>
                <GlowingField>
                  <input
                    id="modal-reg-pass"
                    type={showRegPassword ? 'text' : 'password'}
                    {...regForm.register('password')}
                    className="w-full min-h-10 pl-3 pr-10 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword((v) => !v)}
                    aria-label={showRegPassword ? 'Parolni yashirish' : "Parolni ko'rsatish"}
                    className="absolute inset-y-0 right-0 z-10 px-3 flex items-center text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0]"
                  >
                    {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </GlowingField>
                {regForm.formState.errors.password && (
                  <p className="text-xs text-[#b91c1c] mt-1">{regForm.formState.errors.password.message}</p>
                )}
              </div>
              <div>
                <label htmlFor="modal-reg-pass2" className="block text-xs font-medium mb-1">
                  Parolni tasdiqlang
                </label>
                <GlowingField>
                  <input
                    id="modal-reg-pass2"
                    type={showRegConfirm ? 'text' : 'password'}
                    {...regForm.register('confirmPassword')}
                    className="w-full min-h-10 pl-3 pr-10 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegConfirm((v) => !v)}
                    aria-label={showRegConfirm ? 'Parolni yashirish' : "Parolni ko'rsatish"}
                    className="absolute inset-y-0 right-0 z-10 px-3 flex items-center text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0]"
                  >
                    {showRegConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </GlowingField>
                {regForm.formState.errors.confirmPassword && (
                  <p className="text-xs text-[#b91c1c] mt-1">{regForm.formState.errors.confirmPassword.message}</p>
                )}
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs cursor-pointer">
              <input type="checkbox" {...regForm.register('acceptTerms')} className="mt-0.5" />
              <span>
                <Link to="/terms" onClick={closeAuthPrompt} className="text-[#1d4e89] underline">
                  Foydalanish shartlari
                </Link>{' '}
                va{' '}
                <Link to="/privacy" onClick={closeAuthPrompt} className="text-[#1d4e89] underline">
                  maxfiylik siyosati
                </Link>{' '}
                bilan tanishdim va roziman.
              </span>
            </label>
            {regForm.formState.errors.acceptTerms && (
              <p className="text-xs text-[#b91c1c]">{regForm.formState.errors.acceptTerms.message}</p>
            )}
            {serverError && (
              <div role="alert" className="p-3 rounded-md bg-[#fef2f2] dark:bg-[#7f1d1d]/20 border border-[#fecaca] dark:border-[#991b1b] space-y-2">
                <p className="text-xs text-[#b91c1c] dark:text-[#fca5a5]">{serverError}</p>
                {(registerErrorCode === 'RATE_LIMIT' || registerErrorCode === 'USER_EXISTS') && (
                  <button
                    type="button"
                    onClick={() => {
                      const typedEmail = regForm.getValues('email').trim();
                      if (typedEmail) {
                        loginForm.setValue('email', typedEmail);
                      }
                      setTab('login');
                      setServerError('');
                      setRegisterErrorCode(null);
                    }}
                    className="inline-flex items-center justify-center min-h-8 px-3 rounded-md bg-white dark:bg-[#171a20] border border-[#1d4e89] text-[#1d4e89] dark:text-[#7db3f5] text-xs font-medium hover:bg-[#1d4e89]/5"
                  >
                    Kirish oynasiga o'tish
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={regForm.formState.isSubmitting}
              className="w-full min-h-11 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              {regForm.formState.isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{regForm.formState.isSubmitting ? 'Yaratilmoqda...' : "Ro'yxatdan o'tish"}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
