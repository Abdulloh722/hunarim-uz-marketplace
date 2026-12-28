import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  PackagePlus,
  PlusCircle,
  Trash2,
  Upload,
} from 'lucide-react';
import { OrderDetailsModal } from '../../components/orders/OrderDetailsModal';
import type { Order } from '../../types/marketplace';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DeleteAccountSection } from '../../components/auth/DeleteAccountSection';
import { DashboardLayout, type SidebarNavItem } from '../../components/layout/DashboardLayout';
import { CraftImage } from '../../components/ui/CraftVisuals';
import { GlowingField } from '../../components/ui/GlowingInput';
import { ListingImageUploader } from '../../components/ui/ListingImageUploader';
import { ListingRowCard } from '../../components/ui/ListingRowCard';
import {
  NetworkErrorCard,
  PageLoadingSpinner,
  TableSkeletonRows,
} from '../../components/ui/LoadingStates';
import { SeoHead } from '../../components/ui/SeoHead';
import { StatusLabel } from '../../components/ui/StatusLabel';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useToast } from '../../context/ToastContext';
import { marketplaceService } from '../../services/marketplaceService';
import { uploadMarketplaceFile } from '../../services/supabaseSync';
import type { DeliveryMethod, OrderStatus } from '../../types/marketplace';
import {
  formatDateUz,
  formatUZS,
  getOrderStatusLabel,
  getProductStatusLabel,
  getVerificationStatusLabel,
  UZBEKISTAN_REGIONS,
} from '../../utils/format';
import {
  formatDeliveryOptionsLabel,
  formatUzPhoneMask,
  isArtisanProfileComplete,
  validateArtisanProfileForm,
  validateImageFileMetadata,
  validateProductListingForm,
  type ValidationErrors,
} from '../../utils/listingValidation';
import {
  calculateArtisanNetEarnings,
  canArtisanTransitionOrder,
  sanitizeReturnTo,
} from '../../utils/marketplaceLogic';
import { getDistrictsForRegion } from '../../utils/uzbekistanLocations';

const ARTISAN_NAV_LABELS = {
  uz: [
    'Boshqaruv paneli',
    "Mening e'lonlarim",
    "E'lon joylashtirish",
    'Hunarmand profili',
    'Tasdiqlash',
    "Do'konim",
    'Buyurtmalar',
    'Xabarlar',
    'Sharhlar',
    'Tahlillar',
    'Daromadlar',
    'Profil va sozlamalar',
  ],
  en: [
    'Dashboard',
    'My Listings',
    'Post Listing',
    'Artisan Profile',
    'Verification',
    'My Shop',
    'Orders',
    'Messages',
    'Reviews',
    'Analytics',
    'Earnings',
    'Profile & Settings',
  ],
  ru: [
    'Панель управления',
    'Мои объявления',
    'Добавить объявление',
    'Профиль мастера',
    'Верификация',
    'Мой магазин',
    'Заказы',
    'Сообщения',
    'Отзывы',
    'Аналитика',
    'Доходы',
    'Профиль и настройки',
  ],
} as const;

const ARTISAN_OVERVIEW_COPY = {
  uz: {
    productsCount: 'Mahsulotlar soni',
    orders: 'Buyurtmalar',
    netEarnings: 'Sof daromad',
    avgRating: "O'rtacha baho",
    recentOrders: "So'nggi buyurtmalar",
    viewAll: 'Barchasi',
    noOrders: 'Hozircha buyurtmalar kelib tushmagan.',
  },
  en: {
    productsCount: 'Products',
    orders: 'Orders',
    netEarnings: 'Net Earnings',
    avgRating: 'Average Rating',
    recentOrders: 'Recent Orders',
    viewAll: 'View All',
    noOrders: 'No orders received yet.',
  },
  ru: {
    productsCount: 'Товары',
    orders: 'Заказы',
    netEarnings: 'Чистый доход',
    avgRating: 'Средний рейтинг',
    recentOrders: 'Последние заказы',
    viewAll: 'Все',
    noOrders: 'Заказов пока нет.',
  },
} as const;

const WORKSHOP_PREFIX = {
  uz: 'Ustaxona',
  en: 'Workshop',
  ru: 'Мастерская',
} as const;

const VERIFICATION_PREFIX = {
  uz: 'Tasdiqlash',
  en: 'Verification',
  ru: 'Верификация',
} as const;

const VERIFICATION_LABEL_MAP = {
  en: {
    'Yuborilmagan': 'Not submitted',
    'Tekshirilmoqda': 'Under review',
    'Tasdiqlangan': 'Verified',
    'Rad etilgan': 'Rejected',
  },
  ru: {
    'Yuborilmagan': 'Не отправлена',
    'Tekshirilmoqda': 'На проверке',
    'Tasdiqlangan': 'Подтверждена',
    'Rad etilgan': 'Отклонена',
  },
} as const;

function getVerificationLabelByLang(status: Parameters<typeof getVerificationStatusLabel>[0], lang: string): string {
  const base = getVerificationStatusLabel(status);
  if (lang === 'en' || lang === 'ru') {
    return VERIFICATION_LABEL_MAP[lang][base as keyof (typeof VERIFICATION_LABEL_MAP)['en']] ?? base;
  }
  return base;
}

function formatDateByLang(value: string, lang: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return formatDateUz(value);
  const locale = lang === 'en' ? 'en-US' : lang === 'ru' ? 'ru-RU' : 'uz-UZ';
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function localizeWorkshopName(name: string, lang: string): string {
  if (lang === 'en') {
    return name.replace(/\bustaxonasi\b/gi, 'Workshop').trim();
  }
  if (lang === 'ru') {
    return name.replace(/\bustaxonasi\b/gi, 'мастерская').trim();
  }
  return name;
}

export function getArtisanNav(lang: string): SidebarNavItem[] {
  const key = lang === 'en' || lang === 'ru' ? lang : 'uz';
  const labels = ARTISAN_NAV_LABELS[key];
  const routes: Array<{ to: string; end?: boolean }> = [
    { to: '/artisan', end: true },
    { to: '/dashboard/listings' },
    { to: '/dashboard/listings/new' },
    { to: '/dashboard/onboarding' },
    { to: '/artisan/verification' },
    { to: '/artisan/shop' },
    { to: '/artisan/orders' },
    { to: '/artisan/messages' },
    { to: '/artisan/reviews' },
    { to: '/artisan/analytics' },
    { to: '/artisan/earnings' },
    { to: '/artisan/profile' },
  ];
  return routes.map((r, i) => ({ label: labels[i], ...r }));
}

function useCurrentArtisan() {
  const { user } = useAuth();
  const { data } = useMarketplace();
  const artisan = user ? data.artisans.find((a) => a.userId === user.id) : undefined;
  const shop = artisan ? data.shops.find((s) => s.artisanId === artisan.id) : undefined;
  return { user, artisan, shop, data };
}

export function ArtisanOverviewPage() {
  const { language } = useLanguage();
  const copy = ARTISAN_OVERVIEW_COPY[language === 'en' || language === 'ru' ? language : 'uz'];
  const { artisan, shop, data } = useCurrentArtisan();
  if (!artisan) {
    return (
      <DashboardLayout workspaceTitle="Hunarmand paneli" breadcrumb={`${WORKSHOP_PREFIX[language === 'en' || language === 'ru' ? language : 'uz']} / Boshlash`} navItems={getArtisanNav(language)}>
        <div className="p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
          <h1 className="font-display text-3xl font-semibold">Ustaxona profilini yakunlang</h1>
          <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
            Mahsulot qo'shish va buyurtmalar qabul qilish uchun boshlang'ich ma'lumotlarni kiriting.
          </p>
          <Link to="/dashboard/onboarding" className="inline-block px-5 py-2.5 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
            Sozlashni boshlash
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const myProducts = data.products.filter((p) => p.artisanId === artisan.id);
  const myOrders = data.orders.filter((o) => o.artisanId === artisan.id);
  const earnings = calculateArtisanNetEarnings(myOrders, data.settings.commissionPercent);

  return (
    <DashboardLayout
      workspaceTitle="Hunarmand paneli"
      breadcrumb={`${WORKSHOP_PREFIX[language === 'en' || language === 'ru' ? language : 'uz']} / ${localizeWorkshopName(shop?.shopName ?? artisan.fullName, language)}`}
      navItems={getArtisanNav(language)}
      primaryAction={{ label: "E'lon joylashtirish", to: '/dashboard/listings/new' }}
    >
      <SeoHead title="Hunarmand boshqaruv paneli" />
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold">{localizeWorkshopName(shop?.shopName ?? artisan.fullName, language)}</h1>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
              {artisan.craftSpecialty} · {artisan.region}, {artisan.district}
            </p>
          </div>
          <StatusLabel
            label={`${VERIFICATION_PREFIX[language === 'en' || language === 'ru' ? language : 'uz']}: ${getVerificationLabelByLang(artisan.verificationStatus, language)}`}
            tone={
              artisan.verificationStatus === 'approved'
                ? 'success'
                : artisan.verificationStatus === 'rejected'
                ? 'danger'
                : 'warning'
            }
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: copy.productsCount, value: String(myProducts.length) },
            { label: copy.orders, value: String(myOrders.length) },
            { label: copy.netEarnings, value: formatUZS(earnings.netUzs) },
            { label: copy.avgRating, value: `${artisan.ratingAvg.toFixed(1)} / 5` },
          ].map((stat) => (
            <div key={stat.label} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">{stat.label}</p>
              <p className="font-mono-tabular text-xl font-semibold mt-1">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{copy.recentOrders}</h2>
            <Link to="/artisan/orders" className="text-xs text-[#1d4e89] hover:underline">{copy.viewAll}</Link>
          </div>
          {myOrders.length === 0 ? (
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">{copy.noOrders}</p>
          ) : (
            <div className="divide-y divide-[#e4e2da] dark:divide-[#272c36] text-sm">
              {myOrders.slice(0, 5).map((order) => (
                <div key={order.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Link to={`/artisan/orders/${order.id}`} className="font-mono-tabular font-semibold hover:underline">
                      {order.orderNumber}
                    </Link>
                    <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
                      {order.customerName} · {formatDateByLang(order.createdAt, language)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <StatusLabel
                      label={getOrderStatusLabel(order.status)}
                      tone={order.status === 'delivered' ? 'success' : order.status === 'cancelled' ? 'danger' : 'warning'}
                    />
                    <span className="font-mono-tabular font-semibold">{formatUZS(order.totalUzs)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

export function ArtisanOnboardingPage() {
  const { language } = useLanguage();
  const { user, refreshUser } = useAuth();
  const { artisan, shop, data } = useCurrentArtisan();
  const { refreshData } = useMarketplace();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const rawReturnTo = sanitizeReturnTo(searchParams.get('returnTo'), '/dashboard/listings/new');
  const returnTo =
    rawReturnTo.startsWith('/dashboard/onboarding') || rawReturnTo.startsWith('/artisan/onboarding')
      ? '/dashboard/listings/new'
      : rawReturnTo;
  const firstTime = searchParams.get('firstTime') === '1';

  const initialRegion = artisan?.region || user?.region || "Farg'ona viloyati";
  const initialDistricts = getDistrictsForRegion(initialRegion);

  const [fullName, setFullName] = useState(artisan?.fullName ?? user?.fullName ?? '');
  const [shopName, setShopName] = useState(shop?.shopName ?? '');
  const [phone, setPhone] = useState(formatUzPhoneMask(artisan?.phone || user?.phone || '+998'));
  const [region, setRegion] = useState(initialRegion);
  const [district, setDistrict] = useState(artisan?.district || initialDistricts[0] || '');
  const [specialty, setSpecialty] = useState(
    artisan?.craftSpecialty || data.categories[0]?.name || 'Kulolchilik'
  );
  const [experienceYears, setExperienceYears] = useState(artisan?.experienceYears ?? 3);
  const [bio, setBio] = useState(artisan?.bio ?? '');
  const [avatarUrl, setAvatarUrl] = useState(artisan?.avatarUrl ?? user?.avatarUrl ?? '');
  const [telegramUsername, setTelegramUsername] = useState(artisan?.telegramUsername ?? '');
  const [instagramUrl, setInstagramUrl] = useState(artisan?.instagramUrl ?? '');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    if (!artisan) return;
    setFullName((prev) => prev || (artisan.fullName !== artisan.username ? artisan.fullName : '') || user?.fullName || '');
    if (shop?.shopName) {
      setShopName((prev) => prev || shop.shopName);
    }
    if (artisan.phone) {
      setPhone((prev) => (prev.replace(/\D/g, '').length <= 3 ? formatUzPhoneMask(artisan.phone) : prev));
    }
  }, [artisan, shop, user?.fullName]);

  useEffect(() => {
    const districts = getDistrictsForRegion(region);
    if (!districts.includes(district)) {
      setDistrict(districts[0] ?? '');
    }
  }, [region, district]);

  if (!user) return null;

  const districtOptions = getDistrictsForRegion(region);
  const specialtyOptions = [
    ...data.categories.map((c) => c.name),
    "Boshqa an'anaviy hunarmandchilik",
  ];
  if (specialty && !specialtyOptions.includes(specialty)) {
    specialtyOptions.unshift(specialty);
  }

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError('');
    const metaErr = validateImageFileMetadata(file, 'avatar');
    if (metaErr) {
      setAvatarError(metaErr);
      return;
    }
    setAvatarUploading(true);
    try {
      const uploaded = await uploadMarketplaceFile('artisan-avatars', user.id, file);
      if (uploaded.publicUrl) {
        setAvatarUrl(uploaded.publicUrl);
      }
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Rasmni yuklashda xatolik');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const payload = {
      fullName,
      shopName,
      phone,
      region,
      district,
      specialty,
      experienceYears: Number(experienceYears) || 0,
      bio,
      avatarUrl: avatarUrl || undefined,
      telegramUsername: telegramUsername.trim() || undefined,
      instagramUrl: instagramUrl.trim() || undefined,
    };

    const validation = validateArtisanProfileForm(payload);
    setErrors(validation.errors);
    if (!validation.valid) return;

    setSubmitting(true);
    try {
      await marketplaceService.saveArtisanOnboardingAndShop(user.id, payload);
      await refreshUser();
      await refreshData();
      showToast({
        type: 'success',
        title: 'Hunarmand profili saqlandi',
        description: "Endi mahsulotlaringizni e'lon sifatida joylashtirishingiz mumkin.",
      });
      navigate(returnTo, { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Ma'lumotlarni saqlashda xatolik yuz berdi";
      setSubmitError(message);
      showToast({ type: 'error', title: 'Xatolik', description: message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      workspaceTitle={user.role === 'artisan' ? 'Hunarmand paneli' : 'Kabinet'}
      breadcrumb="Kabinet / Hunarmand profilini to'ldirish"
      navItems={getArtisanNav(language)}
    >
      <SeoHead title="Hunarmand profilini to'ldirish" />
      <div className="max-w-[780px] space-y-6">
        <div>
          <h1 className="font-display text-3xl font-semibold">Hunarmand profilini to'ldirish</h1>
          <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
            Ushbu ma'lumotlar ustaxona sahifangizda xaridorlarga ko'rinadi. Keyinchalik istalgan vaqt tahrirlashingiz mumkin.
          </p>
        </div>

        {firstTime && (
          <div className="rounded-md border border-[#1d4e89]/30 bg-[#eef4fb] dark:bg-[#162233] p-4 text-sm text-[#14171d] dark:text-[#f4f4f0]">
            Birinchi e'loningizni joylashtirishdan oldin hunarmand va ustaxona ma'lumotlaringizni bir marta to'ldiring.
          </div>
        )}

        <form
          onSubmit={handleSave}
          noValidate
          className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-5"
        >
          {/* Avatar */}
          <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-[#e4e2da] dark:border-[#272c36]">
            <div className="w-16 h-16 rounded-md overflow-hidden border border-[#e4e2da] dark:border-[#272c36] bg-[#f3f2ee] dark:bg-[#1e222a] shrink-0">
              <CraftImage
                src={avatarUrl || undefined}
                alt={fullName || 'Hunarmand'}
                fallbackLabel={fullName || user.fullName}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="artisan-avatar-upload"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium cursor-pointer hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]"
              >
                {avatarUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>{avatarUploading ? 'Yuklanmoqda...' : 'Profil rasmi / logo yuklash (ixtiyoriy)'}</span>
              </label>
              <input
                id="artisan-avatar-upload"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <p className="text-[11px] text-[#525866] dark:text-[#a1a7b3]">
                JPG, PNG yoki WEBP formatda, maksimal hajmi 2 MB.
              </p>
              {avatarError && <p className="text-xs text-[#b91c1c] dark:text-[#f87171]">{avatarError}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="art-fullname" className="block text-xs font-medium mb-1">
                To'liq ism / familiya *
              </label>
              <GlowingField>
                <input
                  id="art-fullname"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Masalan: Alisher Nazirov"
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
              </GlowingField>
              {errors.fullName && <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.fullName}</p>}
            </div>

            <div>
              <label htmlFor="art-shopname" className="block text-xs font-medium mb-1">
                Ustaxona / brend nomi *
              </label>
              <GlowingField>
                <input
                  id="art-shopname"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="Masalan: Rishton Moviy Sopol"
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
              </GlowingField>
              {errors.shopName && <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.shopName}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="art-phone" className="block text-xs font-medium mb-1">
                Telefon raqam (+998XXXXXXXXX) *
              </label>
              <GlowingField>
                <input
                  id="art-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(formatUzPhoneMask(e.target.value))}
                  placeholder="+998 90 123 45 67"
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm font-mono-tabular"
                />
              </GlowingField>
              {errors.phone && <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.phone}</p>}
            </div>

            <div>
              <label htmlFor="art-specialty" className="block text-xs font-medium mb-1">
                Hunarmandchilik yo'nalishi *
              </label>
              <GlowingField>
                <select
                  id="art-specialty"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                >
                  {specialtyOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </GlowingField>
              {errors.specialty && <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.specialty}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="art-region" className="block text-xs font-medium mb-1">
                Viloyat / shahar *
              </label>
              <GlowingField>
                <select
                  id="art-region"
                  value={region}
                  onChange={(e) => {
                    const nextRegion = e.target.value;
                    setRegion(nextRegion);
                    setDistrict(getDistrictsForRegion(nextRegion)[0] ?? '');
                  }}
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                >
                  {UZBEKISTAN_REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </GlowingField>
              {errors.region && <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.region}</p>}
            </div>

            <div>
              <label htmlFor="art-district" className="block text-xs font-medium mb-1">
                Tuman / shahar *
              </label>
              <GlowingField>
                <select
                  id="art-district"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                >
                  {districtOptions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </GlowingField>
              {errors.district && <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.district}</p>}
            </div>

            <div>
              <label htmlFor="art-exp" className="block text-xs font-medium mb-1">
                Tajriba (yil)
              </label>
              <GlowingField>
                <input
                  id="art-exp"
                  type="number"
                  min={0}
                  max={80}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(Number(e.target.value))}
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm font-mono-tabular"
                />
              </GlowingField>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="art-bio" className="block text-xs font-medium">
                Ustaxona haqida qisqacha (ixtiyoriy, maks. 500 belgi)
              </label>
              <span className="font-mono-tabular text-[11px] text-[#525866] dark:text-[#a1a7b3]">
                {bio.length} / 500
              </span>
            </div>
            <GlowingField>
              <textarea
                id="art-bio"
                rows={3}
                maxLength={500}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Oilaviy an'analar, ishlatiladigan materiallar va ustaxona tarixi haqida..."
                className="w-full p-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
              />
            </GlowingField>
            {errors.bio && <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.bio}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="art-tg" className="block text-xs font-medium mb-1">
                Telegram username (ixtiyoriy)
              </label>
              <GlowingField>
                <input
                  id="art-tg"
                  value={telegramUsername}
                  onChange={(e) => setTelegramUsername(e.target.value)}
                  placeholder="@ustaxona"
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
              </GlowingField>
              {errors.telegramUsername && (
                <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.telegramUsername}</p>
              )}
            </div>

            <div>
              <label htmlFor="art-ig" className="block text-xs font-medium mb-1">
                Instagram havola (ixtiyoriy)
              </label>
              <GlowingField>
                <input
                  id="art-ig"
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  placeholder="https://instagram.com/ustaxona"
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
              </GlowingField>
              {errors.instagramUrl && (
                <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.instagramUrl}</p>
              )}
            </div>
          </div>

          {submitError && (
            <p className="text-xs font-medium text-[#b91c1c] dark:text-[#f87171]">{submitError}</p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <Link
              to="/dashboard/listings"
              className="px-4 py-2.5 min-h-10 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium"
            >
              Mening e'lonlarim
            </Link>
            <button
              type="submit"
              disabled={submitting || avatarUploading}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-10 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-50 text-white text-xs font-semibold transition-all active:scale-95"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Saqlanmoqda...' : "Saqlash va davom etish"}</span>
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}

export function ArtisanVerificationPage() {
  const { language } = useLanguage();
  const { user, artisan, data } = useCurrentArtisan();
  const { refreshData } = useMarketplace();
  const [docType, setDocType] = useState('Hunarmand uyushmasi guvohnomasi');
  const [docNumber, setDocNumber] = useState('');
  const [docFileName, setDocFileName] = useState('guvohnoma.pdf');
  const [uploadError, setUploadError] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!artisan || !user) return null;
  const verifications = data.verifications.filter((v) => v.artisanId === artisan.id);

  const handleDocFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const uploaded = await uploadMarketplaceFile('verification-documents', user.id, file);
      setDocFileName(uploaded.path.split('/').pop() ?? file.name);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Faylni yuklashda xatolik');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docNumber.trim()) return;
    marketplaceService.submitArtisanVerification(artisan.id, {
      documentType: docType,
      documentNumber: docNumber,
      documentFileName: docFileName,
      notes,
    });
    refreshData();
    setSubmitted(true);
    setDocNumber('');
  };

  return (
    <DashboardLayout workspaceTitle="Hunarmand paneli" breadcrumb={`${WORKSHOP_PREFIX[language === 'en' || language === 'ru' ? language : 'uz']} / Tasdiqlash`} navItems={getArtisanNav(language)}>
      <SeoHead title="Hunarmandni tasdiqlash" />
      <div className="max-w-[760px] space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-semibold">Hunarmandlikni tasdiqlash</h1>
          <StatusLabel
            label={getVerificationLabelByLang(artisan.verificationStatus, language)}
            tone={
              artisan.verificationStatus === 'approved'
                ? 'success'
                : artisan.verificationStatus === 'rejected'
                ? 'danger'
                : 'warning'
            }
          />
        </div>

        <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
          Yuborilgan hujjatlar maxfiy saqlanadi va faqat Hunarim.uz ma'muriyati tomonidan ko'rib chiqiladi.
        </p>

        <form onSubmit={handleSubmit} className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Hujjat turi</label>
            <select value={docType} onChange={(e) => setDocType(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm">
              <option>Hunarmand uyushmasi guvohnomasi</option>
              <option>Yakka tartibdagi tadbirkor guvohnomasi</option>
              <option>O'zini o'zi band qilgan shaxs ma'lumotnomasi</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Guvohnoma raqami</label>
              <input required value={docNumber} onChange={(e) => setDocNumber(e.target.value)} placeholder="Masalan: HN-2026-0912" className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm font-mono-tabular" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Hujjat fayli (maks. 5 MB)</label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleDocFileChange}
                className="w-full text-xs pt-2"
              />
              <p className="text-[11px] text-[#525866] dark:text-[#a1a7b3] mt-1">Tanlangan fayl: {docFileName}</p>
            </div>
          </div>
          {uploadError && <p className="text-xs text-[#b91c1c]">{uploadError}</p>}
          <div>
            <label className="block text-xs font-medium mb-1">Qo'shimcha izoh</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full p-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
          </div>
          {submitted && <p className="text-xs text-[#15803d]">Hujjatlar tekshiruvga yuborildi.</p>}
          <button type="submit" className="px-5 py-2.5 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
            Tasdiqlashga yuborish
          </button>
        </form>

        {verifications.length > 0 && (
          <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-3">
            <h2 className="text-sm font-semibold">Yuborilgan arizalar tarixi</h2>
            {verifications.map((v) => (
              <div key={v.id} className="text-xs flex justify-between gap-4 py-2 border-t border-[#e4e2da] dark:border-[#272c36]">
                <div>
                  <p className="font-semibold">{v.documentType} ({v.documentNumber})</p>
                  {v.rejectionReason && <p className="text-[#b91c1c] mt-0.5">Sabab: {v.rejectionReason}</p>}
                </div>
                <StatusLabel
                  label={getVerificationLabelByLang(v.status, language)}
                  tone={v.status === 'approved' ? 'success' : v.status === 'rejected' ? 'danger' : 'warning'}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export function ArtisanShopManagePage({ editMode = false }: { editMode?: boolean }) {
  const { language } = useLanguage();
  const { artisan, shop } = useCurrentArtisan();
  if (!artisan || !shop) return <ArtisanOnboardingPage />;
  if (editMode) return <ArtisanOnboardingPage />;

  return (
    <DashboardLayout
      workspaceTitle="Hunarmand paneli"
      breadcrumb={`${WORKSHOP_PREFIX[language === 'en' || language === 'ru' ? language : 'uz']} / Do'konim`}
      navItems={getArtisanNav(language)}
      primaryAction={{ label: "Do'konni tahrirlash", to: '/artisan/shop/edit' }}
    >
      <SeoHead title={shop.shopName} />
      <div className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-semibold">{shop.shopName}</h1>
          <Link to={`/artisans/${artisan.username}`} className="text-xs font-medium text-[#1d4e89] hover:underline">
            Ommaviy sahifani ko'rish
          </Link>
        </div>
        <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">{shop.description}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#e4e2da] dark:border-[#272c36] text-xs">
          <p><strong>Shahar/Tuman:</strong> {shop.city}</p>
          <p><strong>Yetkazib berish:</strong> {shop.deliveryPolicy}</p>
        </div>
        <DeleteAccountSection role="artisan" />
      </div>
    </DashboardLayout>
  );
}

export function ArtisanProductsPage() {
  const { language } = useLanguage();
  const { user, artisan, shop, data } = useCurrentArtisan();
  const { catalogSyncing, syncError, refreshData } = useMarketplace();
  const { showToast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  if (!user) return null;

  const profileComplete = isArtisanProfileComplete(artisan, shop, user);
  const myProducts = artisan ? data.products.filter((p) => p.artisanId === artisan.id) : [];

  const handleToggleActive = async (productId: string) => {
    if (!artisan) return;
    setBusyId(productId);
    try {
      const updated = await marketplaceService.toggleArtisanProductActive(artisan.id, productId);
      refreshData();
      showToast({
        type: 'info',
        title:
          updated.status === 'archived'
            ? "E'lon nofaol holatga o'tkazildi"
            : "E'lon qayta faollashtirildi",
        description:
          updated.status === 'archived'
            ? "Endi u ommaviy katalogda ko'rinmaydi."
            : "E'lon moderatsiyaga yuborildi (Tasdiqlash kutilmoqda).",
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Xatolik',
        description: err instanceof Error ? err.message : "Holatni o'zgartirib bo'lmadi",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!artisan || !deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await marketplaceService.deleteArtisanProduct(artisan.id, deleteTarget.id);
      refreshData();
      showToast({
        type: 'success',
        title: "E'lon o'chirildi",
        description: `"${deleteTarget.name}" ro'yxatingizdan olib tashlandi.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Xatolik',
        description: err instanceof Error ? err.message : "E'lonni o'chirib bo'lmadi",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardLayout
      workspaceTitle={user.role === 'artisan' ? 'Hunarmand paneli' : 'Kabinet'}
      breadcrumb="Kabinet / Mening e'lonlarim"
      navItems={getArtisanNav(language)}
      primaryAction={{ label: "E'lon joylashtirish", to: '/dashboard/listings/new' }}
    >
      <SeoHead title="Mening e'lonlarim" />
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold">Mening e'lonlarim ({myProducts.length})</h1>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
              Joylashtirilgan barcha mahsulotlaringiz va ularning moderatsiya holati.
            </p>
          </div>
          <Link
            to="/dashboard/listings/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-10 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-semibold"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Yangi e'lon qo'shish</span>
          </Link>
        </div>

        {!profileComplete && (
          <div className="p-5 rounded-lg border border-[#1d4e89]/30 bg-[#eef4fb] dark:bg-[#162233] flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold">Hunarmand profilingiz hali to'liq to'ldirilmagan</p>
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3] mt-0.5">
                E'lon joylashtirishdan oldin ustaxona va bog'lanish ma'lumotlarini kiriting.
              </p>
            </div>
            <Link
              to="/dashboard/onboarding?returnTo=%2Fdashboard%2Flistings%2Fnew"
              className="px-4 py-2 rounded-md bg-[#1d4e89] text-white text-xs font-medium"
            >
              Profilni to'ldirish
            </Link>
          </div>
        )}

        {catalogSyncing && myProducts.length === 0 ? (
          <TableSkeletonRows rows={4} />
        ) : syncError && myProducts.length === 0 ? (
          <NetworkErrorCard
            message={syncError}
            onRetry={() => void refreshData()}
            retrying={catalogSyncing}
          />
        ) : myProducts.length === 0 ? (
          <div className="p-10 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-md bg-[#f3f2ee] dark:bg-[#1e222a] flex items-center justify-center text-[#1d4e89]">
              <PackagePlus className="w-6 h-6" />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h2 className="font-display text-2xl font-semibold">Birinchi e'loningizni qo'shing</h2>
              <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
                Qo'l mehnati buyumlaringiz rasmlarini va narxlarini joylashtiring. Moderator tasdiqlagach mahsulotingiz bozorda ko'rinadi.
              </p>
            </div>
            <Link
              to="/dashboard/listings/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-10 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-semibold transition-all active:scale-95"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Birinchi e'loningizni qo'shing</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-3 stagger-grid">
            {myProducts.map((p) => {
              const cat = data.categories.find((c) => c.id === p.categoryId);
              const isInactive = p.status === 'archived' || p.status === 'out_of_stock';
              const tone =
                p.status === 'published'
                  ? 'success'
                  : p.status === 'rejected'
                  ? 'danger'
                  : isInactive
                  ? 'neutral'
                  : 'warning';
              const reasonText = p.rejectionReason || p.moderationNote;
              const metaParts = [
                cat?.name ?? 'Hunarmandchilik',
                p.madeToOrder ? 'Buyurtma asosida' : `Omborda: ${p.stockQuantity} dona`,
                p.leadTimeText || '',
                formatDateByLang(p.createdAt, language),
              ].filter(Boolean);

              return (
                <ListingRowCard
                  key={p.id}
                  testId={`artisan-listing-row-${p.id}`}
                  to={`/dashboard/listings/${p.id}`}
                  title={p.name}
                  image={p.images[0]}
                  priceText={formatUZS(p.priceUzs)}
                  statusLabel={getProductStatusLabel(p.status)}
                  statusTone={tone}
                  metaText={metaParts.join(' · ')}
                  description={p.description}
                  noticeText={p.status === 'rejected' ? reasonText : undefined}
                  ctaLabel="Ochish"
                  actions={
                    <>
                      <Link
                        to={`/dashboard/listings/${p.id}/edit`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-8 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Tahrirlash</span>
                      </Link>
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => void handleToggleActive(p.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-8 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a] disabled:opacity-50"
                      >
                        {isInactive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{isInactive ? 'Faollashtirish' : 'Nofaol qilish'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => setDeleteTarget({ id: p.id, name: p.name })}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-8 rounded-md border border-[#b91c1c]/40 text-[#b91c1c] dark:text-[#f87171] text-xs font-medium hover:bg-rose-50 dark:hover:bg-rose-950/20 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>O'chirish</span>
                      </button>
                    </>
                  }
                />
              );
            })}
          </div>
        )}
      </div>

      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-listing-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 modal-backdrop-enter"
        >
          <div className="w-full max-w-md rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] p-6 space-y-4 shadow-xl modal-panel-enter">
            <h2 id="delete-listing-title" className="font-display text-xl font-semibold">
              E'lonni o'chirishni tasdiqlang
            </h2>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
              <strong>"{deleteTarget.name}"</strong> e'loni butunlay o'chiriladi. Ushbu amalni qaytarib bo'lmaydi.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#b91c1c] hover:bg-[#991b1b] text-white text-xs font-semibold disabled:opacity-50"
              >
                {busyId === deleteTarget.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Ha, o'chirish</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

export function ArtisanProductDetailPage() {
  const { language } = useLanguage();
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, artisan, shop, data } = useCurrentArtisan();
  const { refreshData } = useMarketplace();
  const { showToast } = useToast();
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const product = artisan ? data.products.find((p) => p.id === id && p.artisanId === artisan.id) : undefined;
  if (!artisan || !product) {
    return (
      <DashboardLayout
        workspaceTitle={user.role === 'artisan' ? 'Hunarmand paneli' : 'Kabinet'}
        breadcrumb="Mening e'lonlarim / Topilmadi"
        navItems={getArtisanNav(language)}
      >
        <div className="p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
          <h1 className="font-display text-2xl font-semibold">E'lon topilmadi</h1>
          <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
            Ushbu e'lon mavjud emas yoki o'chirilgan.
          </p>
          <Link to="/dashboard/listings" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1d4e89] hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Mening e'lonlarimga qaytish</span>
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const category = data.categories.find((c) => c.id === product.categoryId);
  const images = product.images.length > 0 ? product.images : [undefined];
  const safeImageIndex = Math.min(activeImageIndex, images.length - 1);
  const isInactive = product.status === 'archived' || product.status === 'out_of_stock';
  const tone =
    product.status === 'published'
      ? 'success'
      : product.status === 'rejected'
      ? 'danger'
      : isInactive
      ? 'neutral'
      : 'warning';
  const reasonText = product.rejectionReason || product.moderationNote;

  const handleToggleActive = async () => {
    setBusy(true);
    try {
      const updated = await marketplaceService.toggleArtisanProductActive(artisan.id, product.id);
      refreshData();
      showToast({
        type: 'info',
        title: updated.status === 'archived' ? "E'lon nofaol qilindi" : "E'lon moderatsiyaga yuborildi",
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Xatolik',
        description: err instanceof Error ? err.message : "Holatni o'zgartirib bo'lmadi",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await marketplaceService.deleteArtisanProduct(artisan.id, product.id);
      refreshData();
      showToast({ type: 'success', title: "E'lon o'chirildi" });
      navigate('/dashboard/listings', { replace: true });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Xatolik',
        description: err instanceof Error ? err.message : "E'lonni o'chirib bo'lmadi",
      });
      setBusy(false);
    }
  };

  return (
    <DashboardLayout
      workspaceTitle={user.role === 'artisan' ? 'Hunarmand paneli' : 'Kabinet'}
      breadcrumb={`Mening e'lonlarim / ${product.name}`}
      navItems={getArtisanNav(language)}
    >
      <SeoHead title={product.name} />
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <Link
              to="/dashboard/listings"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1d4e89] dark:text-[#7db3f5] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Mening e'lonlarimga qaytish</span>
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold">{product.name}</h1>
              <StatusLabel label={getProductStatusLabel(product.status)} tone={tone} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/dashboard/listings/${product.id}/edit`}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-9 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-semibold"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Tahrirlash</span>
            </Link>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleActive()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-9 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium"
            >
              {isInactive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{isInactive ? 'Faollashtirish' : 'Nofaol qilish'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDelete()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-9 rounded-md border border-[#b91c1c]/40 text-[#b91c1c] dark:text-[#f87171] text-xs font-medium"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>O'chirish</span>
            </button>
          </div>
        </div>

        {product.status === 'rejected' && reasonText && (
          <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 flex items-start gap-2.5 text-sm text-[#991b1b] dark:text-[#fca5a5]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong>Rad etish / bekor qilish sababi:</strong> {reasonText}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 p-4 sm:p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-3">
            <div className="aspect-[4/3] rounded-md overflow-hidden border border-[#e4e2da] dark:border-[#272c36] bg-[#f3f2ee] dark:bg-[#1e222a]">
              <CraftImage
                src={images[safeImageIndex]}
                alt={product.name}
                fallbackLabel={product.name}
                className="w-full h-full object-cover"
              />
            </div>
            {images.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {images.map((src, idx) => (
                  <button
                    key={`${product.id}-art-thumb-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    className={`w-16 h-14 rounded-md overflow-hidden border-2 ${
                      safeImageIndex === idx
                        ? 'border-[#1d4e89]'
                        : 'border-[#e4e2da] dark:border-[#272c36] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <CraftImage src={src} alt={`${product.name} ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-3">
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">Narx</p>
              <p className="font-mono-tabular text-2xl font-bold text-[#1d4e89] dark:text-[#7db3f5]">
                {formatUZS(product.priceUzs)}
              </p>
              <p className="text-sm text-[#525866] dark:text-[#a1a7b3] leading-relaxed whitespace-pre-line pt-2 border-t border-[#e4e2da] dark:border-[#272c36]">
                {product.description}
              </p>
            </div>

            <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-2 text-xs">
              <p><strong>Do'kon:</strong> {localizeWorkshopName(shop?.shopName ?? artisan.fullName, language)}</p>
              <p><strong>Kategoriya:</strong> {category?.name ?? product.categoryId}</p>
              <p><strong>Mavjudligi:</strong> {product.madeToOrder ? 'Buyurtma asosida' : `Omborda: ${product.stockQuantity} dona`}</p>
              <p><strong>Tayyorlash muddati:</strong> {product.leadTimeText || `${product.productionDays} kun`}</p>
              <p><strong>Yetkazib berish:</strong> {formatDeliveryOptionsLabel(product.deliveryOptions)}</p>
              {product.materials && <p><strong>Materiallar:</strong> {product.materials}</p>}
              {product.dimensions && <p><strong>O'lchamlar:</strong> {product.dimensions}</p>}
              <p><strong>Joylashtirilgan:</strong> <span className="font-mono-tabular">{formatDateByLang(product.createdAt, language)}</span></p>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

const DELIVERY_OPTION_LIST: Array<{ id: DeliveryMethod; label: string }> = [
  { id: 'pickup', label: "O'zi olib ketish" },
  { id: 'postal', label: 'BTS / pochta' },
  { id: 'courier', label: 'Kuryer orqali' },
];

export function ArtisanProductFormPage() {
  const { language } = useLanguage();
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { loading: authLoading } = useAuth();
  const { user, artisan, shop, data } = useCurrentArtisan();
  const { catalogSyncing, refreshData } = useMarketplace();
  const { showToast } = useToast();

  const existing = id ? data.products.find((p) => p.id === id && p.artisanId === artisan?.id) : undefined;

  const [title, setTitle] = useState(existing?.name ?? '');
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? data.categories[0]?.id ?? 'cat-1');
  const [priceUzs, setPriceUzs] = useState<string>(existing ? String(existing.priceUzs) : '');
  const [madeToOrder, setMadeToOrder] = useState<boolean>(existing?.madeToOrder ?? false);
  const [stockQuantity, setStockQuantity] = useState<string>(
    existing ? String(existing.stockQuantity) : '1'
  );
  const [images, setImages] = useState<string[]>(existing?.images ?? []);
  const [description, setDescription] = useState(existing?.description ?? '');
  const [leadTimeText, setLeadTimeText] = useState(existing?.leadTimeText ?? '2-4 ish kuni');
  const [deliveryOptions, setDeliveryOptions] = useState<DeliveryMethod[]>(
    existing?.deliveryOptions && existing.deliveryOptions.length > 0
      ? existing.deliveryOptions
      : ['courier', 'postal']
  );
  const [materials, setMaterials] = useState(existing?.materials ?? '');
  const [dimensions, setDimensions] = useState(existing?.dimensions ?? '');
  const [handmadeNote, setHandmadeNote] = useState(
    existing?.handmadeNote ?? "100% qo'l mehnati asosida tayyorlangan"
  );
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!existing && data.categories.length > 0 && !data.categories.some((c) => c.id === categoryId)) {
      setCategoryId(data.categories[0].id);
    }
  }, [existing, data.categories, categoryId]);

  if (!user) return null;

  const profileComplete = isArtisanProfileComplete(artisan, shop, user);

  if (!profileComplete && (authLoading || catalogSyncing)) {
    return (
      <DashboardLayout
        workspaceTitle={user.role === 'artisan' ? 'Hunarmand paneli' : 'Kabinet'}
        breadcrumb="Mening e'lonlarim / Yangi e'lon"
        navItems={getArtisanNav(language)}
      >
        <PageLoadingSpinner label="Hunarmand profili tekshirilmoqda..." />
      </DashboardLayout>
    );
  }

  if (!profileComplete) {
    const returnTo = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/dashboard/onboarding?firstTime=1&returnTo=${returnTo}`} replace />;
  }

  if (id && !existing) {
    return (
      <DashboardLayout
        workspaceTitle="Hunarmand paneli"
        breadcrumb="Mening e'lonlarim / Topilmadi"
        navItems={getArtisanNav(language)}
      >
        <div className="p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
          <h1 className="font-display text-2xl font-semibold">E'lon topilmadi</h1>
          <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
            Ushbu e'lon mavjud emas yoki sizga tegishli emas.
          </p>
          <Link to="/dashboard/listings" className="inline-block text-xs font-medium text-[#1d4e89] hover:underline">
            Mening e'lonlarimga qaytish
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const parsedPrice = Number(priceUzs.replace(/\D/g, ''));
  const parsedStock = Number(stockQuantity);

  const toggleDeliveryOption = (option: DeliveryMethod) => {
    setDeliveryOptions((prev) =>
      prev.includes(option) ? prev.filter((item) => item !== option) : [...prev, option]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!artisan) return;
    setSubmitError('');

    const payload = {
      id: existing?.id,
      title,
      categoryId,
      priceUzs: Number.isFinite(parsedPrice) ? Math.trunc(parsedPrice) : 0,
      stockQuantity: Number.isFinite(parsedStock) ? Math.trunc(parsedStock) : 0,
      madeToOrder,
      images,
      description,
      leadTimeText,
      deliveryOptions,
      materials,
      dimensions,
      handmadeNote,
      region: artisan.region,
    };

    const validation = validateProductListingForm(payload);
    setErrors(validation.errors);
    if (!validation.valid) return;

    setSubmitting(true);
    try {
      await marketplaceService.saveProductListing(artisan.id, payload);
      await refreshData();
      showToast({
        type: 'success',
        title: existing ? "E'lon yangilandi va tekshiruvga yuborildi" : "E'lon moderatsiyaga yuborildi",
        description: "Admin tasdiqlaganidan so'ng mahsulotingiz katalogda ko'rinadi.",
      });
      navigate('/dashboard/listings');
    } catch (err) {
      const msg = err instanceof Error ? err.message : "E'lonni saqlashda xatolik yuz berdi";
      setSubmitError(msg);
      showToast({ type: 'error', title: 'Xatolik', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      workspaceTitle="Hunarmand paneli"
      breadcrumb={existing ? "Mening e'lonlarim / Tahrirlash" : "Mening e'lonlarim / Yangi e'lon"}
      navItems={getArtisanNav(language)}
    >
      <SeoHead title={existing ? "E'lonni tahrirlash" : "Yangi e'lon joylashtirish"} />
      <div className="max-w-[820px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold">
              {existing ? "E'lonni tahrirlash" : "Yangi e'lon joylashtirish"}
            </h1>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
              Ustaxona: <strong>{shop?.shopName ?? artisan?.fullName}</strong> · {artisan?.region}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            className="px-4 py-2 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium"
          >
            {previewOpen ? 'Formaga qaytish' : "Oldindan ko'rish"}
          </button>
        </div>

        <div className="rounded-md border border-[#b45309]/30 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3 text-xs text-[#92400e] dark:text-[#fcd34d]">
          E'lon yuborilgach, admin tekshiruvidan so'ng katalogda chiqadi (<strong>Tasdiqlash kutilmoqda</strong>).
        </div>

        {previewOpen ? (
          <div className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
            <div className="aspect-[4/3] max-w-[440px] rounded-md overflow-hidden bg-[#f3f2ee] dark:bg-[#1e222a]">
              <CraftImage
                src={images[0]}
                alt={title || 'Mahsulot'}
                fallbackLabel={title || 'Mahsulot'}
                className="w-full h-full object-cover"
              />
            </div>
            <h2 className="font-display text-2xl font-semibold">{title || 'Mahsulot nomi'}</h2>
            <p className="font-mono-tabular text-lg font-bold">
              {parsedPrice > 0 ? formatUZS(parsedPrice) : "0 so'm"}
            </p>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] whitespace-pre-line">
              {description || 'Tavsif kiritilmagan'}
            </p>
            <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
              Yetkazib berish: {formatDeliveryOptionsLabel(deliveryOptions)} · {leadTimeText}
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-5"
          >
            <div>
              <label htmlFor="listing-title" className="block text-xs font-medium mb-1">
                Mahsulot nomi (5–120 belgi) *
              </label>
              <GlowingField>
                <input
                  id="listing-title"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Masalan: Rishton ko'k naqshli katta sopol lagan (38 sm)"
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
              </GlowingField>
              {errors.title && <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.title}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="listing-cat" className="block text-xs font-medium mb-1">
                  Kategoriya *
                </label>
                <GlowingField>
                  <select
                    id="listing-cat"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                  >
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </GlowingField>
                {errors.categoryId && (
                  <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.categoryId}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="listing-price" className="block text-xs font-medium">
                    Narx (UZS) *
                  </label>
                  {parsedPrice > 0 && (
                    <span className="font-mono-tabular text-xs font-semibold text-[#1d4e89] dark:text-[#7db3f5]">
                      {formatUZS(parsedPrice)}
                    </span>
                  )}
                </div>
                <GlowingField>
                  <input
                    id="listing-price"
                    type="number"
                    min={1000}
                    step={1000}
                    value={priceUzs}
                    onChange={(e) => setPriceUzs(e.target.value)}
                    placeholder="Masalan: 350000"
                    className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm font-mono-tabular"
                  />
                </GlowingField>
                {errors.priceUzs && (
                  <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.priceUzs}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div>
                <label htmlFor="listing-stock" className="block text-xs font-medium mb-1">
                  Ombordagi soni (dona) *
                </label>
                <GlowingField>
                  <input
                    id="listing-stock"
                    type="number"
                    min={0}
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                    className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm font-mono-tabular"
                  />
                </GlowingField>
                {errors.stockQuantity && (
                  <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.stockQuantity}</p>
                )}
              </div>

              <div className="pt-5">
                <label className="flex items-center gap-3 cursor-pointer rounded-md border border-[#e4e2da] dark:border-[#272c36] bg-[#faf9f6] dark:bg-[#101216] px-3.5 py-2.5 min-h-10">
                  <input
                    type="checkbox"
                    checked={madeToOrder}
                    onChange={(e) => setMadeToOrder(e.target.checked)}
                    className="h-4 w-4 accent-[#1d4e89]"
                  />
                  <span className="text-xs font-medium">Buyurtma asosida tayyorlanadi</span>
                </label>
              </div>
            </div>

            <ListingImageUploader
              userId={user.id}
              images={images}
              onChange={setImages}
              error={errors.images}
            />

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="listing-desc" className="block text-xs font-medium">
                  Batafsil tavsif (20–2000 belgi) *
                </label>
                <span className="font-mono-tabular text-[11px] text-[#525866] dark:text-[#a1a7b3]">
                  {description.length} / 2000
                </span>
              </div>
              <GlowingField>
                <textarea
                  id="listing-desc"
                  rows={5}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mahsulotning tayyorlanish jarayoni, naqsh ma'nosi, parvarish qilish bo'yicha maslahatlar..."
                  className="w-full p-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
              </GlowingField>
              {errors.description && (
                <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.description}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="listing-lead" className="block text-xs font-medium mb-1">
                  Tayyorlash / yetkazib berish muddati *
                </label>
                <GlowingField>
                  <input
                    id="listing-lead"
                    value={leadTimeText}
                    onChange={(e) => setLeadTimeText(e.target.value)}
                    placeholder="Masalan: 3-5 ish kuni"
                    className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                  />
                </GlowingField>
                {errors.leadTimeText && (
                  <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.leadTimeText}</p>
                )}
              </div>

              <div>
                <span className="block text-xs font-medium mb-1">Yetkazib berish usullari *</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {DELIVERY_OPTION_LIST.map((opt) => (
                    <label
                      key={opt.id}
                      className="flex items-center gap-2 rounded-md border border-[#e4e2da] dark:border-[#272c36] bg-[#faf9f6] dark:bg-[#101216] px-2.5 py-2 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={deliveryOptions.includes(opt.id)}
                        onChange={() => toggleDeliveryOption(opt.id)}
                        className="h-3.5 w-3.5 accent-[#1d4e89]"
                      />
                      <span className="truncate">{opt.label}</span>
                    </label>
                  ))}
                </div>
                {errors.deliveryOptions && (
                  <p className="mt-1 text-xs text-[#b91c1c] dark:text-[#f87171]">{errors.deliveryOptions}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#e4e2da] dark:border-[#272c36]">
              <div>
                <label htmlFor="listing-mat" className="block text-xs font-medium mb-1">
                  Materiallar (ixtiyoriy)
                </label>
                <GlowingField>
                  <input
                    id="listing-mat"
                    value={materials}
                    onChange={(e) => setMaterials(e.target.value)}
                    placeholder="Masalan: Qizil loy, tabiiy sir"
                    className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                  />
                </GlowingField>
              </div>
              <div>
                <label htmlFor="listing-dim" className="block text-xs font-medium mb-1">
                  O'lchamlari (ixtiyoriy)
                </label>
                <GlowingField>
                  <input
                    id="listing-dim"
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                    placeholder="Masalan: 36 sm diametr"
                    className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                  />
                </GlowingField>
              </div>
              <div>
                <label htmlFor="listing-note" className="block text-xs font-medium mb-1">
                  Qo'l mehnati haqida qayd
                </label>
                <GlowingField>
                  <input
                    id="listing-note"
                    value={handmadeNote}
                    onChange={(e) => setHandmadeNote(e.target.value)}
                    className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                  />
                </GlowingField>
              </div>
            </div>

            {submitError && (
              <p className="text-xs font-medium text-[#b91c1c] dark:text-[#f87171]">{submitError}</p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Link
                to="/dashboard/listings"
                className="px-4 py-2.5 min-h-10 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium"
              >
                Bekor qilish
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-10 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-50 text-white text-xs font-semibold transition-all active:scale-95"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {submitting
                    ? 'Yuborilmoqda...'
                    : existing
                    ? "O'zgarishlarni tekshiruvga yuborish"
                    : "E'lonni tekshiruvga yuborish"}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </DashboardLayout>
  );
}

export function ArtisanOrdersPage() {
  const { language } = useLanguage();
  const { artisan, data } = useCurrentArtisan();
  if (!artisan) return null;
  const orders = data.orders.filter((o) => o.artisanId === artisan.id);
  const [modalOrder, setModalOrder] = useState<Order | null>(null);
  return (
    <DashboardLayout workspaceTitle="Hunarmand paneli" breadcrumb={`${WORKSHOP_PREFIX[language === 'en' || language === 'ru' ? language : 'uz']} / Buyurtmalar`} navItems={getArtisanNav(language)}>
      <SeoHead title="Ustaxona buyurtmalari" />
      <h1 className="font-display text-3xl font-semibold mb-6">Kiruvchi buyurtmalar ({orders.length})</h1>
      <div className="space-y-4">
        {orders.map((order) => (
          <Link
            key={order.id}
            to={`/artisan/orders/${order.id}`}
            className="block p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] hover:border-[#1d4e89]"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-mono-tabular text-sm font-semibold">{order.orderNumber}</p>
                <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
                  {order.customerName} · {order.deliveryRegion} · {formatDateByLang(order.createdAt, language)}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <StatusLabel
                  label={getOrderStatusLabel(order.status)}
                  tone={order.status === 'delivered' ? 'success' : order.status === 'cancelled' ? 'danger' : 'warning'}
                />
                <span className="font-mono-tabular text-sm font-semibold">{formatUZS(order.totalUzs)}</span>
                <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setModalOrder(order);
                    }}
                    className="rounded-md border border-[#e4e2da] dark:border-[#272c36] px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    To‘liq ma’lumot
                  </button>
              </div>
            </div>
          </Link>
        ))}
      </div>
      <OrderDetailsModal
        order={modalOrder}
        role="artisan"
        onClose={() => setModalOrder(null)}
      />
    </DashboardLayout>
  );
}

export function ArtisanOrderDetailPage() {
  const { language } = useLanguage();
  const { id } = useParams();
  const { artisan, data } = useCurrentArtisan();
  const { refreshData } = useMarketplace();
  if (!artisan) return null;

  const order = data.orders.find((o) => o.id === id && o.artisanId === artisan.id);
  if (!order) {
    return (
      <DashboardLayout workspaceTitle="Hunarmand paneli" breadcrumb={`${WORKSHOP_PREFIX[language === 'en' || language === 'ru' ? language : 'uz']} / Buyurtma`} navItems={getArtisanNav(language)}>
        <p className="text-sm">Buyurtma topilmadi.</p>
      </DashboardLayout>
    );
  }

  const nextOptions: OrderStatus[] = (
    ['confirmed', 'preparing', 'ready_for_shipment', 'shipped', 'delivered', 'cancelled'] as OrderStatus[]
  ).filter((s) => canArtisanTransitionOrder(order.status, s));

  return (
    <DashboardLayout workspaceTitle="Hunarmand paneli" breadcrumb={`Buyurtmalar / ${order.orderNumber}`} navItems={getArtisanNav(language)}>
      <SeoHead title={`Buyurtma ${order.orderNumber}`} />
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-semibold">Buyurtma {order.orderNumber}</h1>
          <StatusLabel label={getOrderStatusLabel(order.status)} tone={order.status === 'delivered' ? 'success' : 'warning'} />
        </div>

        <div className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
          <p className="text-sm"><strong>Xaridor:</strong> {order.customerName} ({order.customerPhone})</p>
          <p className="text-sm"><strong>Manzil:</strong> {order.deliveryRegion}, {order.deliveryAddress}</p>
          <div className="divide-y divide-[#e4e2da] dark:divide-[#272c36] text-sm pt-2">
            {order.items.map((item) => (
              <div key={item.id} className="py-2 flex justify-between">
                <span>{item.productName} × {item.quantity}</span>
                <span className="font-mono-tabular font-semibold">{formatUZS(item.lineTotalUzs)}</span>
              </div>
            ))}
          </div>

          {nextOptions.length > 0 && (
            <div className="pt-4 border-t border-[#e4e2da] dark:border-[#272c36] flex flex-wrap gap-2">
              {nextOptions.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={async () => {
                    try {
                      await marketplaceService.updateArtisanOrderStatus(
                        artisan.id,
                        order.id,
                        st,
                        getOrderStatusLabel(st),
                      );
                      refreshData();
                    } catch (err) {
                      console.error(err);
                    }
                  }}
                  className="px-4 py-2 rounded-md bg-[#1d4e89] text-white text-xs font-medium"
                >
                  {getOrderStatusLabel(st)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

export function ArtisanMessagesPage() {
  const { language } = useLanguage();
  const { user, artisan, data } = useCurrentArtisan();
  const { refreshData } = useMarketplace();
  const [selectedId, setSelectedId] = useState('');
  const [reply, setReply] = useState('');

  if (!user || !artisan) return null;
  const convs = data.conversations.filter((c) => c.artisanId === artisan.id);
  const active = convs.find((c) => c.id === selectedId) ?? convs[0];
  const msgs = active ? data.messages.filter((m) => m.conversationId === active.id) : [];

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !reply.trim()) return;
    marketplaceService.sendMessage({
      senderId: user.id,
      senderName: artisan.fullName,
      customerId: active.customerId,
      customerName: active.customerName,
      artisanId: artisan.id,
      productId: active.productId,
      productName: active.productName,
      body: reply,
    });
    refreshData();
    setReply('');
  };

  return (
    <DashboardLayout workspaceTitle="Hunarmand paneli" breadcrumb={`${WORKSHOP_PREFIX[language === 'en' || language === 'ru' ? language : 'uz']} / Xabarlar`} navItems={getArtisanNav(language)}>
      <SeoHead title="Xaridorlar bilan xabarlar" />
      <h1 className="font-display text-3xl font-semibold mb-6">Xabarlar</h1>
      {convs.length === 0 ? (
        <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">Hozircha xabarlar yo'q.</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            {convs.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`w-full text-left p-4 rounded-lg border ${
                  active?.id === c.id ? 'border-[#1d4e89]' : 'border-[#e4e2da] dark:border-[#272c36]'
                } bg-white dark:bg-[#171a20]`}
              >
                <p className="text-sm font-semibold">{c.customerName}</p>
                <p className="text-xs text-[#525866] dark:text-[#a1a7b3] truncate">{c.productName ?? 'Umumiy savol'}</p>
              </button>
            ))}
          </div>
          <div className="lg:col-span-8 p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] flex flex-col justify-between min-h-[360px]">
            <div className="space-y-3 mb-4">
              {msgs.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-md text-sm max-w-[85%] ${
                    m.senderId === user.id ? 'ml-auto bg-[#1d4e89] text-white' : 'bg-[#f3f2ee] dark:bg-[#1e222a]'
                  }`}
                >
                  <p className="text-xs opacity-80 mb-1">{m.senderName}</p>
                  <p>{m.body}</p>
                </div>
              ))}
            </div>
            <form onSubmit={handleSend} className="flex gap-2">
              <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Javob yozing..." className="flex-1 min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
              <button type="submit" className="px-4 py-2 rounded-md bg-[#1d4e89] text-white text-xs font-medium">Yuborish</button>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

export function ArtisanReviewsAndAnalyticsPage({ mode }: { mode: 'reviews' | 'analytics' | 'earnings' }) {
  const { language } = useLanguage();
  const { artisan, data } = useCurrentArtisan();
  if (!artisan) return null;

  const reviews = data.reviews.filter((r) => r.artisanId === artisan.id);
  const products = data.products.filter((p) => p.artisanId === artisan.id);
  const orders = data.orders.filter((o) => o.artisanId === artisan.id);
  const earnings = calculateArtisanNetEarnings(orders, data.settings.commissionPercent);

  return (
    <DashboardLayout
      workspaceTitle="Hunarmand paneli"
      breadcrumb={`${WORKSHOP_PREFIX[language === 'en' || language === 'ru' ? language : 'uz']} / ${mode === 'reviews' ? (language === 'en' ? 'Reviews' : language === 'ru' ? 'Отзывы' : 'Sharhlar') : mode === 'analytics' ? (language === 'en' ? 'Analytics' : language === 'ru' ? 'Аналитика' : 'Tahlillar') : (language === 'en' ? 'Earnings' : language === 'ru' ? 'Доходы' : 'Daromadlar')}`}
      navItems={getArtisanNav(language)}
    >
      <SeoHead title="Ustaxona tahlillari" />
      {mode === 'reviews' && (
        <div className="space-y-4">
          <h1 className="font-display text-3xl font-semibold">Xaridorlar sharhlari ({reviews.length})</h1>
          {reviews.map((r) => (
            <div key={r.id} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <p className="text-sm font-semibold">{r.customerName} · {r.rating}/5</p>
              <p className="text-sm mt-1">{r.comment}</p>
            </div>
          ))}
        </div>
      )}

      {mode === 'analytics' && (
        <div className="space-y-6">
          <h1 className="font-display text-3xl font-semibold">Savdo ko'rsatkichlari</h1>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">Jami ko'rishlar</p>
              <p className="font-mono-tabular text-2xl font-semibold mt-1">
                {products.reduce((s, p) => s + p.viewsCount, 0)}
              </p>
            </div>
            <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">Sotilgan dona</p>
              <p className="font-mono-tabular text-2xl font-semibold mt-1">
                {products.reduce((s, p) => s + p.salesCount, 0)}
              </p>
            </div>
            <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">O'rtacha reyting</p>
              <p className="font-mono-tabular text-2xl font-semibold mt-1">{artisan.ratingAvg.toFixed(1)}</p>
            </div>
          </div>
        </div>
      )}

      {mode === 'earnings' && (
        <div className="space-y-6">
          <h1 className="font-display text-3xl font-semibold">Moliyaviy hisobot</h1>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">Yalpi savdo</p>
              <p className="font-mono-tabular text-2xl font-semibold mt-1">{formatUZS(earnings.grossUzs)}</p>
            </div>
            <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">Platforma komissiyasi ({data.settings.commissionPercent}%)</p>
              <p className="font-mono-tabular text-2xl font-semibold mt-1">{formatUZS(earnings.commissionUzs)}</p>
            </div>
            <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">Sof usta daromadi</p>
              <p className="font-mono-tabular text-2xl font-semibold mt-1 text-[#15803d]">{formatUZS(earnings.netUzs)}</p>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
