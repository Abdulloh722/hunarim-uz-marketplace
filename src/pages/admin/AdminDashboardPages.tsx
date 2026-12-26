import { OrderDetailsModal } from '../../components/orders/OrderDetailsModal';
import type { Order } from '../../types/marketplace';
import { useEffect, useState } from 'react';
import { AlertTriangle, Archive, ArrowLeft, Check, Loader2, RefreshCw, Search, Star, X } from 'lucide-react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { DashboardLayout, type SidebarNavItem } from '../../components/layout/DashboardLayout';
import { AccessDeniedView } from '../../components/ui/AccessDeniedView';
import { CraftImage } from '../../components/ui/CraftVisuals';
import { GlowingField } from '../../components/ui/GlowingInput';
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
import { fetchSingleProductByIdFromSupabase } from '../../services/supabaseSync';
import type { Product, ProductStatus, ReportItem } from '../../types/marketplace';
import {
  formatDateUz,
  formatUZS,
  getOrderStatusLabel,
  getPaymentStatusLabel,
  getProductStatusLabel,
  getVerificationStatusLabel,
} from '../../utils/format';
import { formatDeliveryOptionsLabel } from '../../utils/listingValidation';
import { isVerifiedAdmin } from '../../utils/marketplaceLogic';

type AdminLang = 'uz' | 'en' | 'ru';

const ADMIN_COPY = {
  workspaceTitle: {
    uz: 'Boshqaruv markazi',
    en: 'Control Center',
    ru: 'Центр управления',
  },
  loadingAdmin: {
    uz: 'Admin panel yuklanmoqda...',
    en: 'Loading admin panel...',
    ru: 'Загрузка панели администратора...',
  },
  navOverview: { uz: 'Umumiy statistika', en: 'Overview', ru: 'Обзор' },
  navVerifications: { uz: 'Tasdiqlashlar', en: 'Verifications', ru: 'Верификации' },
  navArtisans: { uz: 'Hunarmandlar', en: 'Artisans', ru: 'Мастера' },
  navProducts: { uz: 'Mahsulotlar', en: 'Products', ru: 'Товары' },
  navCategories: { uz: 'Kategoriyalar', en: 'Categories', ru: 'Категории' },
  navOrders: { uz: 'Buyurtmalar', en: 'Orders', ru: 'Заказы' },
  navUsers: { uz: 'Foydalanuvchilar', en: 'Users', ru: 'Пользователи' },
  navFeatured: { uz: 'Tanlanganlar', en: 'Featured', ru: 'Избранные' },
  navReports: { uz: 'Shikoyatlar', en: 'Reports', ru: 'Жалобы' },
  navSupport: { uz: "Qo'llab-quvvatlash", en: 'Support', ru: 'Поддержка' },
  navAuditLogs: { uz: 'Audit jurnali', en: 'Audit Logs', ru: 'Журнал аудита' },
  navSettings: { uz: 'Sozlamalar', en: 'Settings', ru: 'Настройки' },
  overviewBreadcrumb: { uz: 'Admin / Statistika', en: 'Admin / Overview', ru: 'Админ / Статистика' },
  overviewSeoTitle: {
    uz: 'Admin boshqaruv paneli',
    en: 'Admin Dashboard',
    ru: 'Панель администратора',
  },
  overviewHeading: {
    uz: 'Platforma statistikasi',
    en: 'Platform Statistics',
    ru: 'Статистика платформы',
  },
  usersLabel: { uz: 'Foydalanuvchilar', en: 'Users', ru: 'Пользователи' },
  artisansLabel: { uz: 'Hunarmandlar', en: 'Artisans', ru: 'Мастера' },
  pendingVerificationsLabel: {
    uz: 'Tasdiqlash kutayotgan',
    en: 'Pending verification',
    ru: 'Ожидают проверки',
  },
  publishedProductsLabel: {
    uz: 'Sotuvdagi mahsulotlar',
    en: 'Published products',
    ru: 'Товары в продаже',
  },
  totalOrdersLabel: { uz: 'Jami buyurtmalar', en: 'Total orders', ru: 'Всего заказов' },
  salesVolumeLabel: { uz: 'Savdo hajmi', en: 'Sales volume', ru: 'Объём продаж' },
  openReportsLabel: { uz: 'Ochiq shikoyatlar', en: 'Open reports', ru: 'Открытые жалобы' },
  auditEntriesLabel: { uz: 'Audit yozuvlari', en: 'Audit entries', ru: 'Записи аудита' },
  recentActionsTitle: {
    uz: "So'nggi ma'muriy harakatlar",
    en: 'Recent Admin Actions',
    ru: 'Последние действия администратора',
  },
  noActionsText: {
    uz: "{adminText('noActionsText', language)}",
    en: 'No actions yet.',
    ru: 'Действий пока нет.',
  },

  usersSubtitle: {
    uz: "Ro'yxatdan o'tgan barcha foydalanuvchilar, hunarmandlar va buyurtma bergan xaridorlar",
    en: 'All registered users, artisans, and customers who placed orders',
    ru: 'Все зарегистрированные пользователи, мастера и покупатели с заказами',
  },
  userDetailsSubtitle: {
    uz: 'Foydalanuvchi profili va hisob holati tafsilotlari',
    en: 'User profile and account status details',
    ru: 'Детали профиля пользователя и статуса аккаунта',
  },
  allUsersLink: {
    uz: 'Barcha foydalanuvchilar',
    en: 'All users',
    ru: 'Все пользователи',
  },
  refreshLabel: {
    uz: 'Yangilash',
    en: 'Refresh',
    ru: 'Обновить',
  },
  filterAll: { uz: 'Barchasi', en: 'All', ru: 'Все' },
  filterArtisan: { uz: 'Hunarmand', en: 'Artisan', ru: 'Мастер' },
  filterCustomer: { uz: 'Xaridor', en: 'Customer', ru: 'Покупатель' },
  searchUsersPlaceholder: {
    uz: 'Ism, email yoki telefon...',
    en: 'Name, email, or phone...',
    ru: 'Имя, email или телефон...',
  },
  searchUsersAria: {
    uz: 'Foydalanuvchini qidirish',
    en: 'Search users',
    ru: 'Поиск пользователей',
  },
  notProvided: {
    uz: 'Kiritilmagan',
    en: 'Not provided',
    ru: 'Не указано',
  },
  phoneLabel: { uz: 'Telefon', en: 'Phone', ru: 'Телефон' },
  regionLabel: { uz: 'Hudud', en: 'Region', ru: 'Регион' },
  joinedDateLabel: { uz: "Qo'shilgan sana", en: 'Joined date', ru: 'Дата регистрации' },
  defaultRegion: {
    uz: 'Toshkent shahri',
    en: 'Tashkent',
    ru: 'Ташкент',
  },
} as const;

function adminText(key: keyof typeof ADMIN_COPY, lang: string): string {
  const safeLang: AdminLang = lang === 'en' || lang === 'ru' ? lang : 'uz';
  return ADMIN_COPY[key][safeLang];
}

function getAdminNav(lang: string): SidebarNavItem[] {
  return [
    { label: adminText('navOverview', lang), to: '/admin', end: true },
    { label: adminText('navVerifications', lang), to: '/admin/verifications' },
    { label: adminText('navArtisans', lang), to: '/admin/artisans' },
    { label: adminText('navProducts', lang), to: '/admin/products' },
    { label: adminText('navCategories', lang), to: '/admin/categories' },
    { label: adminText('navOrders', lang), to: '/admin/orders' },
    { label: adminText('navUsers', lang), to: '/admin/users' },
    { label: adminText('navFeatured', lang), to: '/admin/featured' },
    { label: adminText('navReports', lang), to: '/admin/reports' },
    { label: adminText('navSupport', lang), to: '/admin/support' },
    { label: adminText('navAuditLogs', lang), to: '/admin/audit-logs' },
    { label: adminText('navSettings', lang), to: '/admin/settings' },
  ];
}

function formatAdminDate(iso: string, lang: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return formatDateUz(iso);
  if (lang === 'en' || lang === 'ru') {
    const locale = lang === 'en' ? 'en-US' : 'ru-RU';
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }
  const monthsUz = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
  return `${date.getDate()} ${monthsUz[date.getMonth()]}, ${date.getFullYear()}`;
}

export function AdminOverviewPage() {
  const { language } = useLanguage();
  const { user, loading } = useAuth();
  const { data } = useMarketplace();
  if (loading) return <PageLoadingSpinner fullScreen label={adminText('loadingAdmin', language)} />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isVerifiedAdmin(user)) return <AccessDeniedView />;

  const pendingVerifications = data.verifications.filter((v) => v.status === 'pending').length;
  const pendingProducts = data.products.filter((p) => p.status === 'pending_moderation').length;
  const publishedProducts = data.products.filter((p) => p.status === 'published').length;
  const salesVolume = data.orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalUzs, 0);

  return (
    <DashboardLayout workspaceTitle={adminText('workspaceTitle', language)} breadcrumb={adminText('overviewBreadcrumb', language)} navItems={getAdminNav(language)}>
      <SeoHead title={adminText('overviewSeoTitle', language)} />
      <div className="space-y-8">
        <h1 className="font-display text-3xl font-semibold">{adminText('overviewHeading', language)}</h1>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: adminText('usersLabel', language), value: data.profiles.length },
            { label: adminText('artisansLabel', language), value: data.artisans.length },
            { label: 'Tasdiqlash kutayotgan', value: pendingProducts + pendingVerifications },
            { label: adminText('publishedProductsLabel', language), value: `${publishedProducts} / ${data.products.length}` },
            { label: adminText('totalOrdersLabel', language), value: data.orders.length },
            { label: adminText('salesVolumeLabel', language), value: formatUZS(salesVolume) },
            { label: 'Ochiq shikoyatlar', value: data.reports.filter((r) => r.status === 'open').length },
            { label: adminText('auditEntriesLabel', language), value: data.auditLogs.length },
          ].map((stat) => (
            <div key={stat.label} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">{stat.label}</p>
              <p className="font-mono-tabular text-xl font-semibold mt-1">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-3">
          <h2 className="text-base font-semibold">{adminText('recentActionsTitle', language)}</h2>
          <div className="divide-y divide-[#e4e2da] dark:divide-[#272c36] text-xs">
            {data.auditLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="py-2.5 flex justify-between gap-4">
                <span>
                  <strong>{log.actorName}</strong> · {log.action} ({log.entityType}) {log.note ? `— ${log.note}` : ''}
                </span>
                <span className="font-mono-tabular text-[#525866] shrink-0">{formatAdminDate(log.createdAt, language)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

export function AdminVerificationsPage() {
  const { language } = useLanguage();
  const { user, loading } = useAuth();
  const { data, catalogSyncing, syncError, refreshData } = useMarketplace();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'listings' | 'artisans'>('listings');
  const [verificationRejectionNotes, setVerificationRejectionNotes] = useState<Record<string, string>>({});

  if (loading) return <PageLoadingSpinner fullScreen label={adminText('loadingAdmin', language)} />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isVerifiedAdmin(user)) return <AccessDeniedView />;

  const pendingProducts = data.products.filter((p) => p.status === 'pending_moderation');
  const pendingVerifications = data.verifications.filter((v) => v.status === 'pending');

  return (
    <DashboardLayout workspaceTitle={adminText('workspaceTitle', language)} breadcrumb="Admin / Tasdiqlashlar" navItems={getAdminNav(language)}>
      <SeoHead title="Tasdiqlashlar — e'lonlar va hunarmandlar" />
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold">Tasdiqlashlar</h1>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
              Yangi e'lon ustiga bosing — batafsil sahifada barcha ma'lumotlarni ko'rib tasdiqlang yoki rad eting.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Tasdiqlash bo'limlari"
            className="inline-flex p-1 rounded-md bg-[#f3f2ee] dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'listings'}
              onClick={() => setActiveTab('listings')}
              className={`px-3.5 py-2 rounded text-xs font-medium whitespace-nowrap ${
                activeTab === 'listings'
                  ? 'bg-white dark:bg-[#232832] text-[#14171d] dark:text-[#f4f4f0] border border-[#e4e2da] dark:border-[#343b49]'
                  : 'text-[#525866] dark:text-[#a1a7b3] border border-transparent'
              }`}
            >
              Yangi e'lonlar ({pendingProducts.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'artisans'}
              onClick={() => setActiveTab('artisans')}
              className={`px-3.5 py-2 rounded text-xs font-medium whitespace-nowrap ${
                activeTab === 'artisans'
                  ? 'bg-white dark:bg-[#232832] text-[#14171d] dark:text-[#f4f4f0] border border-[#e4e2da] dark:border-[#343b49]'
                  : 'text-[#525866] dark:text-[#a1a7b3] border border-transparent'
              }`}
            >
              Hunarmand hujjatlari ({pendingVerifications.length})
            </button>
          </div>
        </div>

        {activeTab === 'listings' ? (
          catalogSyncing && pendingProducts.length === 0 ? (
            <TableSkeletonRows rows={5} />
          ) : syncError && pendingProducts.length === 0 ? (
            <NetworkErrorCard
              message={syncError}
              onRetry={() => void refreshData()}
              retrying={catalogSyncing}
            />
          ) : pendingProducts.length === 0 ? (
            <div className="p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] text-center text-sm text-[#525866] dark:text-[#a1a7b3]">
              Hozircha tasdiqlash kutilayotgan yangi e'lonlar mavjud emas.
            </div>
          ) : (
            <div className="space-y-3 stagger-grid">
              {pendingProducts.map((p) => {
                const artisan = data.artisans.find((a) => a.id === p.artisanId);
                const shop = data.shops.find((s) => s.id === p.shopId);
                const cat = data.categories.find((c) => c.id === p.categoryId);
                const metaParts = [
                  cat?.name ?? 'Hunarmandchilik',
                  shop?.shopName ?? artisan?.fullName ?? 'Hunarmand',
                  p.region,
                  p.madeToOrder ? 'Buyurtma asosida' : `Ombor: ${p.stockQuantity} dona`,
                  formatDateUz(p.createdAt),
                ].filter(Boolean);

                return (
                  <ListingRowCard
                    key={p.id}
                    testId={`admin-verification-row-${p.id}`}
                    to={`/admin/products/${p.id}?from=verifications`}
                    title={p.name}
                    image={p.images[0]}
                    priceText={formatUZS(p.priceUzs)}
                    statusLabel={getProductStatusLabel(p.status)}
                    statusTone="warning"
                    metaText={metaParts.join(' · ')}
                    description={p.description}
                    ctaLabel="Ko'rib chiqish"
                  />
                );
              })}
            </div>
          )
        ) : (
          <div className="space-y-4">
            {data.verifications.map((ver) => {
              const artisan = data.artisans.find((a) => a.id === ver.artisanId);
              return (
                <div key={ver.id} className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-semibold">{artisan?.fullName ?? ver.artisanId}</h2>
                      <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
                        {ver.documentType} · Raqam: <span className="font-mono-tabular">{ver.documentNumber}</span> · Fayl: {ver.documentFileName}
                      </p>
                    </div>
                    <StatusLabel
                      label={getVerificationStatusLabel(ver.status)}
                      tone={ver.status === 'approved' ? 'success' : ver.status === 'rejected' ? 'danger' : 'warning'}
                    />
                  </div>
                  {ver.notes && <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">{ver.notes}</p>}

                  {ver.status === 'pending' && (
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          marketplaceService.adminReviewVerification(user, ver.id, true);
                          refreshData();
                          showToast({ type: 'success', title: 'Hunarmand tasdiqlandi' });
                        }}
                        className="px-4 py-2 rounded-md bg-[#15803d] text-white text-xs font-medium"
                      >
                        Tasdiqlash
                      </button>
                      <input
                        value={verificationRejectionNotes[ver.id] ?? ''}
                        onChange={(e) =>
                          setVerificationRejectionNotes((prev) => ({ ...prev, [ver.id]: e.target.value }))
                        }
                        placeholder="Rad etish sababi (ixtiyoriy)"
                        className="min-h-9 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          marketplaceService.adminReviewVerification(
                            user,
                            ver.id,
                            false,
                            verificationRejectionNotes[ver.id]
                          );
                          refreshData();
                          showToast({ type: 'info', title: 'Ariza rad etildi' });
                        }}
                        className="px-4 py-2 rounded-md border border-[#b91c1c] text-[#b91c1c] text-xs font-medium"
                      >
                        Rad etish
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

function getUserRoleDisplay(role: 'customer' | 'artisan' | 'admin'): {
  label: string;
  tone: 'info' | 'warning' | 'neutral';
} {
  if (role === 'admin') return { label: 'Admin', tone: 'info' };
  if (role === 'artisan') return { label: 'Hunarmand', tone: 'warning' };
  return { label: 'Xaridor', tone: 'neutral' };
}

export function AdminUsersAndArtisansPage({ mode }: { mode: 'users' | 'artisans' }) {
  const { language } = useLanguage();
  const { user, loading } = useAuth();
  const { data, catalogSyncing, syncError, refreshData } = useMarketplace();
  const { showToast } = useToast();
  const { id } = useParams();
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'admin' | 'artisan' | 'customer'>('all');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  if (loading) return <PageLoadingSpinner fullScreen label={adminText('loadingAdmin', language)} />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isVerifiedAdmin(user)) return <AccessDeniedView />;

  if (mode === 'users') {
    const selected = id ? data.profiles.find((p) => p.id === id) : undefined;
    const normalizedQuery = userSearch.trim().toLowerCase();
    const filteredProfiles = selected
      ? [selected]
      : data.profiles.filter((p) => {
          if (userRoleFilter !== 'all' && p.role !== userRoleFilter) return false;
          if (!normalizedQuery) return true;
          const haystack = `${p.fullName} ${p.email} ${p.phone} ${p.region} ${p.role}`.toLowerCase();
          return haystack.includes(normalizedQuery);
        });

    const roleCounts = {
      all: data.profiles.length,
      admin: data.profiles.filter((p) => p.role === 'admin').length,
      artisan: data.profiles.filter((p) => p.role === 'artisan').length,
      customer: data.profiles.filter((p) => p.role === 'customer').length,
    };

    const handleToggleStatus = async (targetUserId: string, nextStatus: 'active' | 'suspended') => {
      setBusyUserId(targetUserId);
      try {
        await marketplaceService.adminSetAccountStatus(user, targetUserId, nextStatus);
        await refreshData();
        showToast({
          type: 'success',
          title: nextStatus === 'suspended' ? "Foydalanuvchi to'xtatildi" : 'Foydalanuvchi tiklandi',
        });
      } catch (err) {
        showToast({
          type: 'error',
          title: err instanceof Error ? err.message : "Holatni o'zgartirishda xatolik",
        });
      } finally {
        setBusyUserId(null);
      }
    };

    return (
      <DashboardLayout workspaceTitle={adminText('workspaceTitle', language)} breadcrumb={adminText('navUsers', language)} navItems={getAdminNav(language)}>
        <SeoHead title={adminText('navUsers', language)} />
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl font-semibold">
                {selected ? selected.fullName : `${adminText('navUsers', language)} (${data.profiles.length})`}
              </h1>
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3] mt-1">
                {selected ? adminText('userDetailsSubtitle', language) : adminText('usersSubtitle', language)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {selected && (
                <Link
                  to="/admin/users"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium text-[#1d4e89] dark:text-[#7db3f5] hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {adminText('allUsersLink', language)}
                </Link>
              )}
              <button
                type="button"
                disabled={catalogSyncing}
                onClick={() => void refreshData()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium hover:border-[#1d4e89] disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${catalogSyncing ? 'animate-spin' : ''}`} />
                <span>{adminText('refreshLabel', language)}</span>
              </button>
            </div>
          </div>

          {!selected && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {([
                  { id: 'all', label: `${adminText('filterAll', language)} (${roleCounts.all})` },
                  { id: 'admin', label: `Admin (${roleCounts.admin})` },
                  { id: 'artisan', label: `${adminText('filterArtisan', language)} (${roleCounts.artisan})` },
                  { id: 'customer', label: `${adminText('filterCustomer', language)} (${roleCounts.customer})` },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setUserRoleFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                      userRoleFilter === tab.id
                        ? 'bg-[#1d4e89] text-white border-[#1d4e89]'
                        : 'bg-white dark:bg-[#171a20] text-[#525866] dark:text-[#a1a7b3] border-[#e4e2da] dark:border-[#272c36] hover:border-[#1d4e89]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="w-full md:w-72">
                <GlowingField>
                  <div className="relative flex items-center">
                    <Search className="w-4 h-4 text-[#525866] dark:text-[#a1a7b3] absolute left-3 z-10 pointer-events-none" />
                    <input
                      type="search"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder={adminText('searchUsersPlaceholder', language)}
                      aria-label={adminText('searchUsersAria', language)}
                      className="w-full min-h-9 pl-9 pr-3 rounded-md bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] text-xs outline-none"
                    />
                  </div>
                </GlowingField>
              </div>
            </div>
          )}

          {selected && (
            <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <p className="text-[#525866] dark:text-[#a1a7b3]">Email</p>
                <p className="font-medium mt-0.5 break-all">{selected.email || adminText('notProvided', language)}</p>
              </div>
              <div>
                <p className="text-[#525866] dark:text-[#a1a7b3]">{adminText('phoneLabel', language)}</p>
                <p className="font-mono-tabular font-medium mt-0.5">{selected.phone || adminText('notProvided', language)}</p>
              </div>
              <div>
                <p className="text-[#525866] dark:text-[#a1a7b3]">{adminText('regionLabel', language)}</p>
                <p className="font-medium mt-0.5">{selected.region || adminText('defaultRegion', language)}</p>
              </div>
              <div>
                <p className="text-[#525866] dark:text-[#a1a7b3]">{adminText('joinedDateLabel', language)}</p>
                <p className="font-mono-tabular font-medium mt-0.5">{formatAdminDate(selected.createdAt, language)}</p>
              </div>
            </div>
          )}

          {catalogSyncing && data.profiles.length === 0 ? (
            <TableSkeletonRows rows={6} />
          ) : syncError && data.profiles.length === 0 ? (
            <NetworkErrorCard
              message={syncError}
              onRetry={() => void refreshData()}
              retrying={catalogSyncing}
            />
          ) : filteredProfiles.length === 0 ? (
            <div className="p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] text-center text-sm text-[#525866] dark:text-[#a1a7b3]">
              Mos keluvchi foydalanuvchi topilmadi.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#e4e2da] dark:border-[#272c36] text-xs text-[#525866] dark:text-[#a1a7b3]">
                  <tr>
                    <th className="py-3 px-4">Ism</th>
                    <th className="py-3 px-4">Email / Aloqa</th>
                    <th className="py-3 px-4">Rol</th>
                    <th className="py-3 px-4">Holat</th>
                    <th className="py-3 px-4 text-right">Boshqarish</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e2da] dark:divide-[#272c36]">
                  {filteredProfiles.map((p) => {
                    const roleDisplay = getUserRoleDisplay(p.role);
                    const isBusy = busyUserId === p.id;
                    return (
                      <tr key={p.id} data-testid={`admin-user-row-${p.id}`}>
                        <td className="py-3 px-4 font-medium">
                          <Link to={`/admin/users/${p.id}`} className="hover:underline">
                            {p.fullName}
                          </Link>
                          <p className="text-[11px] font-normal text-[#525866] dark:text-[#a1a7b3] mt-0.5">
                            {p.region || 'Toshkent shahri'} · {formatDateUz(p.createdAt)}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p className="font-medium break-all">{p.email || "Email kiritilmagan"}</p>
                          {p.phone && (
                            <p className="font-mono-tabular text-[#525866] dark:text-[#a1a7b3] mt-0.5">
                              {p.phone}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs" data-role={p.role}>
                          <StatusLabel label={roleDisplay.label} tone={roleDisplay.tone} />
                        </td>
                        <td className="py-3 px-4">
                          <StatusLabel
                            label={p.accountStatus === 'active' ? 'Faol' : 'Bloklangan'}
                            tone={p.accountStatus === 'active' ? 'success' : 'danger'}
                          />
                        </td>
                        <td className="py-3 px-4 text-right">
                          {p.role !== 'admin' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleToggleStatus(
                                  p.id,
                                  p.accountStatus === 'active' ? 'suspended' : 'active'
                                )
                              }
                              className="text-xs font-medium text-[#1d4e89] dark:text-[#7db3f5] hover:underline disabled:opacity-50"
                            >
                              {isBusy
                                ? 'Saqlanmoqda...'
                                : p.accountStatus === 'active'
                                ? "To'xtatish"
                                : 'Tiklash'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </DashboardLayout>
    );
  }

  const selectedArtisan = id ? data.artisans.find((a) => a.id === id) : undefined;
  const displayedArtisans = selectedArtisan ? [selectedArtisan] : data.artisans;

  return (
    <DashboardLayout workspaceTitle={adminText('workspaceTitle', language)} breadcrumb="Admin / Hunarmandlar" navItems={getAdminNav(language)}>
      <SeoHead title="Hunarmandlar boshqaruvi" />
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="font-display text-3xl font-semibold">
          {selectedArtisan ? selectedArtisan.fullName : `Hunarmandlar (${data.artisans.length})`}
        </h1>
        {selectedArtisan && (
          <Link to="/admin/artisans" className="text-xs font-medium text-[#1d4e89] hover:underline">
            Barcha hunarmandlarga qaytish
          </Link>
        )}
      </div>

      {selectedArtisan && (
        <div className="mb-6 p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-2 text-xs">
          <p><strong>Yo'nalish:</strong> {selectedArtisan.craftSpecialty} · {selectedArtisan.experienceYears} yil tajriba</p>
          <p><strong>Hudud:</strong> {selectedArtisan.region}, {selectedArtisan.district}</p>
          <p><strong>Biografiya:</strong> {selectedArtisan.bio || "Kiritilmagan"}</p>
        </div>
      )}

      <div className="space-y-3">
        {displayedArtisans.map((a) => (
          <div key={a.id} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] flex flex-wrap items-center justify-between gap-4">
            <div>
              <Link to={`/admin/artisans/${a.id}`} className="font-semibold text-sm hover:underline">
                {a.fullName} (@{a.username})
              </Link>
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">{a.craftSpecialty} · {a.region}</p>
            </div>
            <div className="flex items-center gap-4">
              <StatusLabel
                label={getVerificationStatusLabel(a.verificationStatus)}
                tone={a.verificationStatus === 'approved' ? 'success' : 'warning'}
              />
              <button
                type="button"
                onClick={() => {
                  marketplaceService.adminToggleFeaturedArtisan(user, a.id);
                  refreshData();
                }}
                className="px-3 py-1.5 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium"
              >
                {a.isFeatured ? 'Tanlangandan olish' : 'Tanlangan qilish'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </DashboardLayout>
  );
}

function getProductTone(status: ProductStatus): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'published') return 'success';
  if (status === 'rejected') return 'danger';
  if (status === 'archived' || status === 'out_of_stock' || status === 'draft') return 'neutral';
  return 'warning';
}

export function AdminProductsAndFeaturedPage({ featuredOnly = false }: { featuredOnly?: boolean }) {
  const { language } = useLanguage();
  const { user, loading } = useAuth();
  const { data, catalogSyncing, syncError, refreshData } = useMarketplace();
  const { showToast } = useToast();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<'all' | ProductStatus>('all');
  const [remoteProduct, setRemoteProduct] = useState<Product | null>(null);
  const [fetchingProduct, setFetchingProduct] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [reasonInput, setReasonInput] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const contextProduct = id ? data.products.find((p) => p.id === id) : undefined;
  const selectedProduct = contextProduct ?? (remoteProduct?.id === id ? remoteProduct : undefined);

  useEffect(() => {
    setActiveImageIndex(0);
  }, [id]);

  useEffect(() => {
    if (!selectedProduct) return;
    setReasonInput(selectedProduct.rejectionReason ?? selectedProduct.moderationNote ?? '');
  }, [selectedProduct?.id, selectedProduct?.rejectionReason, selectedProduct?.moderationNote]);

  useEffect(() => {
    if (!id || contextProduct) {
      if (!id) setRemoteProduct(null);
      return;
    }
    let active = true;
    setFetchingProduct(true);
    void fetchSingleProductByIdFromSupabase(id).then((fetched) => {
      if (!active) return;
      setRemoteProduct(fetched);
      setFetchingProduct(false);
    });
    return () => {
      active = false;
    };
  }, [id, contextProduct]);

  if (loading) return <PageLoadingSpinner fullScreen label={adminText('loadingAdmin', language)} />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isVerifiedAdmin(user)) return <AccessDeniedView />;

  const handleModerate = async (productId: string, nextStatus: ProductStatus, note?: string) => {
    setBusyAction(`${productId}:${nextStatus}`);
    try {
      const updated = await marketplaceService.adminModerateProduct(user, productId, nextStatus, note);
      setRemoteProduct(updated);
      refreshData();
      if (nextStatus === 'published') {
        setReasonInput('');
        showToast({
          type: 'success',
          title: "E'lon tasdiqlandi",
          description: `"${updated.name}" endi ommaviy katalogda faol ko'rinadi.`,
        });
      } else if (nextStatus === 'rejected') {
        showToast({
          type: 'info',
          title: "E'lon bekor qilindi / rad etildi",
          description: `"${updated.name}" katalogdan olindi va sabab muallifga yuborildi.`,
        });
      } else {
        showToast({
          type: 'info',
          title: `Holat yangilandi: ${getProductStatusLabel(nextStatus)}`,
        });
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Xatolik',
        description: err instanceof Error ? err.message : "Amalni bajarib bo'lmadi",
      });
    } finally {
      setBusyAction(null);
    }
  };

  if (id) {
    const cameFromVerifications = searchParams.get('from') === 'verifications';
    const backHref = cameFromVerifications ? '/admin/verifications' : '/admin/products';
    const backLabel = cameFromVerifications
      ? 'Tasdiqlashlarga qaytish'
      : 'Barcha mahsulotlarga qaytish';

    if (fetchingProduct && !selectedProduct) {
      return (
        <DashboardLayout
          workspaceTitle={adminText('workspaceTitle', language)}
          breadcrumb="Admin / Mahsulot tafsilotlari"
          navItems={getAdminNav(language)}
        >
          <PageLoadingSpinner label="E'lon ma'lumotlari yuklanmoqda..." />
        </DashboardLayout>
      );
    }

    if (!selectedProduct) {
      return (
        <DashboardLayout
          workspaceTitle={adminText('workspaceTitle', language)}
          breadcrumb="Admin / E'lon topilmadi"
          navItems={getAdminNav(language)}
        >
          <div className="p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
            <h1 className="font-display text-2xl font-semibold">E'lon topilmadi</h1>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
              Ushbu e'lon o'chirilgan yoki mavjud emas.
            </p>
            <Link
              to={backHref}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1d4e89] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{backLabel}</span>
            </Link>
          </div>
        </DashboardLayout>
      );
    }

    const artisan = data.artisans.find((a) => a.id === selectedProduct.artisanId);
    const shop = data.shops.find((s) => s.id === selectedProduct.shopId);
    const category = data.categories.find((c) => c.id === selectedProduct.categoryId);
    const images = selectedProduct.images.length > 0 ? selectedProduct.images : [undefined];
    const safeImageIndex = Math.min(activeImageIndex, images.length - 1);
    const currentReason = selectedProduct.rejectionReason || selectedProduct.moderationNote;

    return (
      <DashboardLayout
        workspaceTitle={adminText('workspaceTitle', language)}
        breadcrumb={`Admin / Moderatsiya / ${selectedProduct.name}`}
        navItems={getAdminNav(language)}
      >
        <SeoHead title={`${selectedProduct.name} — Moderatsiya`} />
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <Link
                to={backHref}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1d4e89] dark:text-[#7db3f5] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{backLabel}</span>
              </Link>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14171d] dark:text-[#f4f4f0]">
                  {selectedProduct.name}
                </h1>
                <StatusLabel
                  label={getProductStatusLabel(selectedProduct.status)}
                  tone={getProductTone(selectedProduct.status)}
                />
              </div>
            </div>

            <div className="text-right">
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">E'lon narxi</p>
              <p className="font-mono-tabular text-2xl font-bold text-[#1d4e89] dark:text-[#7db3f5]">
                {formatUZS(selectedProduct.priceUzs)}
              </p>
            </div>
          </div>

          {selectedProduct.status === 'rejected' && currentReason && (
            <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 flex items-start gap-2.5 text-sm text-[#991b1b] dark:text-[#fca5a5]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold">Bekor qilish / rad etish sababi:</strong>{' '}
                {currentReason}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-5">
              <div className="p-4 sm:p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-3">
                <div className="aspect-[4/3] rounded-md overflow-hidden border border-[#e4e2da] dark:border-[#272c36] bg-[#f3f2ee] dark:bg-[#1e222a]">
                  <CraftImage
                    src={images[safeImageIndex]}
                    alt={selectedProduct.name}
                    fallbackLabel={selectedProduct.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                {images.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {images.map((src, idx) => (
                      <button
                        key={`${selectedProduct.id}-thumb-${idx}`}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        className={`w-16 h-14 rounded-md overflow-hidden border-2 transition-colors ${
                          safeImageIndex === idx
                            ? 'border-[#1d4e89]'
                            : 'border-[#e4e2da] dark:border-[#272c36] opacity-75 hover:opacity-100'
                        }`}
                      >
                        <CraftImage
                          src={src}
                          alt={`${selectedProduct.name} ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-3">
                <h2 className="text-base font-semibold">Mahsulot tavsifi</h2>
                <p className="text-sm text-[#525866] dark:text-[#a1a7b3] leading-relaxed whitespace-pre-line">
                  {selectedProduct.description || "Tavsif kiritilmagan."}
                </p>
              </div>

              <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-3">
                <h2 className="text-base font-semibold">Texnik xususiyatlar va yetkazib berish</h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-[#525866] dark:text-[#a1a7b3]">Kategoriya</dt>
                    <dd className="font-medium mt-0.5">{category?.name ?? selectedProduct.categoryId}</dd>
                  </div>
                  <div>
                    <dt className="text-[#525866] dark:text-[#a1a7b3]">Hudud</dt>
                    <dd className="font-medium mt-0.5">{selectedProduct.region}</dd>
                  </div>
                  <div>
                    <dt className="text-[#525866] dark:text-[#a1a7b3]">Mavjudligi</dt>
                    <dd className="font-medium mt-0.5">
                      {selectedProduct.madeToOrder
                        ? 'Buyurtma asosida tayyorlanadi'
                        : `Omborda: ${selectedProduct.stockQuantity} dona`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866] dark:text-[#a1a7b3]">Tayyorlash / yetkazib berish muddati</dt>
                    <dd className="font-medium mt-0.5">
                      {selectedProduct.leadTimeText || `${selectedProduct.productionDays} ish kuni`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866] dark:text-[#a1a7b3]">Yetkazib berish usullari</dt>
                    <dd className="font-medium mt-0.5">
                      {formatDeliveryOptionsLabel(selectedProduct.deliveryOptions)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866] dark:text-[#a1a7b3]">Materiallar</dt>
                    <dd className="font-medium mt-0.5">{selectedProduct.materials || "Kiritilmagan"}</dd>
                  </div>
                  {selectedProduct.dimensions && (
                    <div>
                      <dt className="text-[#525866] dark:text-[#a1a7b3]">O'lchamlar</dt>
                      <dd className="font-medium mt-0.5">{selectedProduct.dimensions}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-[#525866] dark:text-[#a1a7b3]">Joylashtirilgan sana</dt>
                    <dd className="font-mono-tabular font-medium mt-0.5">
                      {formatDateUz(selectedProduct.createdAt)}
                    </dd>
                  </div>
                </dl>
                {selectedProduct.handmadeNote && (
                  <p className="pt-2 border-t border-[#e4e2da] dark:border-[#272c36] text-xs text-[#525866] dark:text-[#a1a7b3]">
                    <strong>Qo'l mehnati qaydi:</strong> {selectedProduct.handmadeNote}
                  </p>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div
                data-testid="admin-moderation-panel"
                className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold">Moderatsiya qarori</h2>
                  <StatusLabel
                    label={getProductStatusLabel(selectedProduct.status)}
                    tone={getProductTone(selectedProduct.status)}
                  />
                </div>

                <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
                  Tasdiqlangan e'lon darhol ommaviy katalogda chiqadi. Bekor qilish / rad etish bosilganda e'lon katalogdan olinadi va muallif kabinetida sababi ko'rinadi.
                </p>

                <div>
                  <label htmlFor="admin-moderation-reason" className="block text-xs font-medium mb-1">
                    Bekor qilish / rad etish sababi (ixtiyoriy)
                  </label>
                  <textarea
                    id="admin-moderation-reason"
                    rows={3}
                    value={reasonInput}
                    onChange={(e) => setReasonInput(e.target.value)}
                    placeholder="Masalan: Rasmlar xira, narx noto'g'ri yoki tavsif to'liq yozilmagan (bo'sh qoldirilsa standart izoh qo'yiladi)..."
                    className="w-full p-2.5 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleModerate(selectedProduct.id, 'published')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-10 rounded-md bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold disabled:opacity-50 transition-all active:scale-95"
                  >
                    {busyAction === `${selectedProduct.id}:published` ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    <span>Tasdiqlash</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleModerate(selectedProduct.id, 'rejected', reasonInput)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-10 rounded-md bg-[#b91c1c] hover:bg-[#991b1b] text-white text-xs font-semibold disabled:opacity-50 transition-all active:scale-95"
                  >
                    {busyAction === `${selectedProduct.id}:rejected` ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <X className="w-4 h-4" />
                    )}
                    <span>Bekor qilish / Rad etish</span>
                  </button>
                </div>

                <div className="pt-3 border-t border-[#e4e2da] dark:border-[#272c36] flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleModerate(selectedProduct.id, 'archived')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-9 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a] disabled:opacity-50 transition-all active:scale-95"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Arxivlash</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      marketplaceService.adminToggleFeaturedProduct(user, selectedProduct.id);
                      refreshData();
                      showToast({
                        type: 'info',
                        title: selectedProduct.isFeatured
                          ? 'Tanlanganlardan olib tashlandi'
                          : "Tanlanganlarga qo'shildi",
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-9 rounded-md border border-[#1d4e89]/40 text-[#1d4e89] dark:text-[#7db3f5] text-xs font-medium hover:bg-[#eef4fb] dark:hover:bg-[#162233] transition-all active:scale-95"
                  >
                    <Star className="w-3.5 h-3.5" />
                    <span>
                      {selectedProduct.isFeatured ? 'Tanlangandan olish' : "Tanlanganlarga qo'shish"}
                    </span>
                  </button>
                </div>
              </div>

              <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-2.5 text-xs">
                <h2 className="text-sm font-semibold">Hunarmand va ustaxona</h2>
                <p>
                  <strong>Usta:</strong> {artisan?.fullName ?? 'Hunarmand'}{' '}
                  {artisan?.username ? `(@${artisan.username})` : ''}
                </p>
                {shop && (
                  <p>
                    <strong>Do'kon:</strong> {shop.shopName} ({shop.city})
                  </p>
                )}
                {artisan && (
                  <>
                    <p>
                      <strong>Manzil:</strong> {artisan.region}
                      {artisan.district ? `, ${artisan.district}` : ''}
                    </p>
                    {artisan.phone && (
                      <p>
                        <strong>Telefon:</strong>{' '}
                        <span className="font-mono-tabular">{artisan.phone}</span>
                      </p>
                    )}
                    <div className="pt-1 flex items-center justify-between gap-2">
                      <StatusLabel
                        label={getVerificationStatusLabel(artisan.verificationStatus)}
                        tone={artisan.verificationStatus === 'approved' ? 'success' : 'warning'}
                      />
                      <Link
                        to={`/admin/artisans/${artisan.id}`}
                        className="text-[#1d4e89] dark:text-[#7db3f5] font-medium hover:underline"
                      >
                        Hunarmand profili →
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const baseList = featuredOnly
    ? data.products.filter((p) => p.isFeatured)
    : data.products;

  const list =
    !featuredOnly && statusFilter !== 'all'
      ? baseList.filter((p) => p.status === statusFilter)
      : baseList;

  const filterTabs: Array<{ id: 'all' | ProductStatus; label: string; count: number }> = [
    { id: 'all', label: 'Barchasi', count: baseList.length },
    {
      id: 'pending_moderation',
      label: 'Kutilmoqda',
      count: baseList.filter((p) => p.status === 'pending_moderation').length,
    },
    {
      id: 'published',
      label: 'Chop etilgan',
      count: baseList.filter((p) => p.status === 'published').length,
    },
    {
      id: 'rejected',
      label: 'Rad etilgan',
      count: baseList.filter((p) => p.status === 'rejected').length,
    },
    {
      id: 'archived',
      label: 'Arxivlangan',
      count: baseList.filter((p) => p.status === 'archived').length,
    },
  ];

  return (
    <DashboardLayout
      workspaceTitle={adminText('workspaceTitle', language)}
      breadcrumb={featuredOnly ? 'Admin / Tanlanganlar' : 'Admin / Mahsulotlar'}
      navItems={getAdminNav(language)}
    >
      <SeoHead title="Mahsulotlar moderatsiyasi" />
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold">
              {featuredOnly
                ? `Tanlangan mahsulotlar (${list.length})`
                : `Mahsulotlar (${list.length})`}
            </h1>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
              Har bir e'lon ustiga bosib to'liq sahifasini oching, tasdiqlang yoki rad eting.
            </p>
          </div>
        </div>

        {!featuredOnly && (
          <div className="flex flex-wrap gap-1.5">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-[#1d4e89] text-white border-[#1d4e89]'
                    : 'bg-white dark:bg-[#171a20] text-[#525866] dark:text-[#a1a7b3] border-[#e4e2da] dark:border-[#272c36] hover:border-[#1d4e89]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        )}

        {catalogSyncing && list.length === 0 ? (
          <TableSkeletonRows rows={5} />
        ) : syncError && list.length === 0 ? (
          <NetworkErrorCard
            message={syncError}
            onRetry={() => void refreshData()}
            retrying={catalogSyncing}
          />
        ) : list.length === 0 ? (
          <div className="p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] text-center text-sm text-[#525866] dark:text-[#a1a7b3]">
            Ushbu bo'limda mahsulotlar topilmadi.
          </div>
        ) : (
          <div className="space-y-3 stagger-grid">
            {list.map((p) => {
              const artisan = data.artisans.find((a) => a.id === p.artisanId);
              const shop = data.shops.find((s) => s.id === p.shopId);
              const cat = data.categories.find((c) => c.id === p.categoryId);
              const metaParts = [
                cat?.name ?? 'Hunarmandchilik',
                shop?.shopName ?? artisan?.fullName ?? 'Hunarmand',
                p.region,
                p.madeToOrder ? 'Buyurtma asosida' : `Ombor: ${p.stockQuantity}`,
                formatDateUz(p.createdAt),
              ].filter(Boolean);

              return (
                <ListingRowCard
                  key={p.id}
                  testId={`admin-product-row-${p.id}`}
                  to={`/admin/products/${p.id}`}
                  title={p.name}
                  image={p.images[0]}
                  priceText={formatUZS(p.priceUzs)}
                  statusLabel={getProductStatusLabel(p.status)}
                  statusTone={getProductTone(p.status)}
                  metaText={metaParts.join(' · ')}
                  description={p.description}
                  noticeText={
                    p.status === 'rejected' ? p.rejectionReason || p.moderationNote : undefined
                  }
                  ctaLabel="Ochish"
                  actions={
                    <button
                      type="button"
                      onClick={() => {
                        marketplaceService.adminToggleFeaturedProduct(user, p.id);
                        refreshData();
                      }}
                      className={`px-2.5 py-1.5 min-h-8 rounded-md text-xs font-medium border ${
                        p.isFeatured
                          ? 'bg-[#1d4e89] text-white border-[#1d4e89]'
                          : 'border-[#e4e2da] dark:border-[#272c36] text-[#525866] dark:text-[#a1a7b3] hover:border-[#1d4e89]'
                      }`}
                    >
                      {p.isFeatured ? 'Tanlangan ✓' : 'Tanlash'}
                    </button>
                  }
                />
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export function AdminCategoriesPage() {
  const { language } = useLanguage();
  const { user, loading } = useAuth();
  const { data, refreshData } = useMarketplace();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  if (loading) return <PageLoadingSpinner fullScreen label={adminText('loadingAdmin', language)} />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isVerifiedAdmin(user)) return <AccessDeniedView />;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    marketplaceService.adminSaveCategory(user, {
      name: name.trim(),
      slug: '',
      description: description.trim(),
      iconName: 'Shapes',
      sortOrder: data.categories.length + 1,
      isActive: true,
    });
    refreshData();
    setName('');
    setDescription('');
  };

  return (
    <DashboardLayout workspaceTitle={adminText('workspaceTitle', language)} breadcrumb="Admin / Kategoriyalar" navItems={getAdminNav(language)}>
      <SeoHead title="Kategoriyalarni boshqarish" />
      <h1 className="font-display text-3xl font-semibold mb-6">Kategoriyalar</h1>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          {data.categories.map((c) => (
            <div key={c.id} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <p className="font-semibold text-sm">{c.name}</p>
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3] mt-1">{c.description}</p>
            </div>
          ))}
        </div>
        <form onSubmit={handleAdd} className="lg:col-span-5 p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-3 self-start">
          <h2 className="text-base font-semibold">Yangi kategoriya qo'shish</h2>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Kategoriya nomi" className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Tavsif" className="w-full p-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
          <button type="submit" className="px-4 py-2 rounded-md bg-[#1d4e89] text-white text-xs font-medium">Qo'shish</button>
        </form>
      </div>
    </DashboardLayout>
  );
}

export function AdminOrdersAndPaymentsPage() {
  const { language } = useLanguage();
  const { user, loading } = useAuth();
  const { data, refreshData } = useMarketplace();
  const { id } = useParams();
  if (loading) return <PageLoadingSpinner fullScreen label={adminText('loadingAdmin', language)} />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isVerifiedAdmin(user)) return <AccessDeniedView />;
  const selectedOrder = id ? data.orders.find((o) => o.id === id) : undefined;
  const displayedOrders = selectedOrder ? [selectedOrder] : data.orders;
  const [modalOrder, setModalOrder] = useState<Order | null>(null);

  return (
    <DashboardLayout workspaceTitle={adminText('workspaceTitle', language)} breadcrumb="Admin / Buyurtmalar va to'lovlar" navItems={getAdminNav(language)}>
      <SeoHead title="Buyurtmalar va to'lovlar" />
      <div className="space-y-8">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <h1 className="font-display text-3xl font-semibold">
              {selectedOrder ? `Buyurtma ${selectedOrder.orderNumber}` : `Buyurtmalar (${data.orders.length})`}
            </h1>
            {selectedOrder && (
              <Link to="/admin/orders" className="text-xs font-medium text-[#1d4e89] hover:underline">
                Barcha buyurtmalarga qaytish
              </Link>
            )}
          </div>

          {selectedOrder && (
            <div className="mb-4 p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-2 text-xs">
              <p><strong>Manzil:</strong> {selectedOrder.deliveryRegion}, {selectedOrder.deliveryAddress}</p>
              <p><strong>Telefon:</strong> {selectedOrder.customerPhone}</p>
              <div className="pt-2 border-t border-[#e4e2da] dark:border-[#272c36] space-y-1">
                {selectedOrder.items.map((item) => (
                  <p key={item.id}>{item.productName} × {item.quantity} — {formatUZS(item.lineTotalUzs)}</p>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">  {/*   1236 - qator */ }
            {displayedOrders.map((o) => (
              <div key={o.id} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] flex flex-wrap items-center justify-between gap-4 text-sm">
                <div>
                  <Link to={`/admin/orders/${o.id}`} className="font-mono-tabular font-semibold hover:underline">
                    {o.orderNumber} · {o.checkoutReference}
                  </Link>
                  <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">{o.customerName} → {o.shopName}</p>
                <div className="flex items-center gap-3">
                  <StatusLabel label={getOrderStatusLabel(o.status)} tone={o.status === 'delivered' ? 'success' : 'warning'} />
                  <button
                    type="button"
                    onClick={() => setModalOrder(o)}
                    className="font-mono-tabular font-semibold hover:text-[#1d4e89] hover:underline"
                    title="Buyurtma tafsilotlarini ko'rish"
                  >
                    {formatUZS(o.totalUzs)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalOrder(o)}
                    className="rounded-md border border-[#e4e2da] dark:border-[#272c36] px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    To‘liq ma’lumot
                  </button>
                </div>
                </div>
              </div>
            ))}
          </div>
        </div>     {/* 1252-qator vs code da ochilgandagi */}

        <div>
          <h2 className="font-display text-2xl font-semibold mb-4">To'lov yozuvlari va qayta tekshirish ({data.payments.length})</h2>
          <div className="space-y-3">
            {data.payments.map((pay) => (
              <div key={pay.id} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] flex flex-wrap items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-mono-tabular font-semibold">{pay.transactionRef} ({pay.provider})</p>
                  <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
                    {formatUZS(pay.amountUzs)} · Imzo: {pay.signatureVerified ? 'Tasdiqlangan' : 'Kutilmoqda'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusLabel label={getPaymentStatusLabel(pay.status)} tone={pay.status === 'paid' ? 'success' : pay.status === 'refunded' || pay.status === 'cancelled' ? 'danger' : 'warning'} />
                  {(pay.provider === 'click' || pay.provider === 'payme' || pay.provider === 'uzum') &&
                    (pay.status === 'initiated' || pay.status === 'pending') && (
                      <button
                        type="button"
                        onClick={() => {
                          marketplaceService.adminSimulatePaymentWebhook(user, pay.id, 'complete');
                          refreshData();
                        }}
                        className="px-3 py-1.5 rounded-md bg-[#15803d] text-white text-xs"
                      >
                        To'lovni tasdiqlash (Webhook)
                      </button>
                    )}
                  {(pay.provider === 'click' || pay.provider === 'payme' || pay.provider === 'uzum') &&
                    pay.status === 'paid' && (
                      <button
                        type="button"
                        onClick={() => {
                          marketplaceService.adminSimulatePaymentWebhook(user, pay.id, 'refund');
                          refreshData();
                        }}
                        className="px-3 py-1.5 rounded-md border border-[#b91c1c] text-[#b91c1c] text-xs"
                      >
                        Qaytarish (Refund)
                      </button>
                    )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <OrderDetailsModal
        order={modalOrder}
        role="admin"
        onClose={() => setModalOrder(null)}
      />
    </DashboardLayout>
  );
}

export function AdminReportsAndSupportPage({ mode }: { mode: 'reports' | 'support' | 'reviews' }) {
  const { language } = useLanguage();
  const { user, loading } = useAuth();
  const { data, refreshData } = useMarketplace();
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  if (loading) return <PageLoadingSpinner fullScreen label={adminText('loadingAdmin', language)} />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isVerifiedAdmin(user)) return <AccessDeniedView />;

  return (
    <DashboardLayout
      workspaceTitle={adminText('workspaceTitle', language)}
      breadcrumb={`Admin / ${mode === 'reports' ? 'Shikoyatlar' : mode === 'support' ? "Qo'llab-quvvatlash" : 'Sharhlar'}`}
      navItems={getAdminNav(language)}
    >
      <SeoHead title="Moderatsiya va murojaatlar" />
      {mode === 'reports' && (
        <div className="space-y-4">
          <h1 className="font-display text-3xl font-semibold">Shikoyatlar ({data.reports.length})</h1>
          {data.reports.map((r) => (
            <div key={r.id} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-2">
              <div className="flex justify-between">
                <p className="font-semibold text-sm">{r.reason} ({r.targetType})</p>
                <span className="text-xs font-mono-tabular">{r.status}</span>
              </div>
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">{r.description}</p>
              <div className="flex gap-2">
                {(['in_review', 'resolved', 'dismissed'] as ReportItem['status'][]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      marketplaceService.adminUpdateReportStatus(user, r.id, st);
                      refreshData();
                    }}
                    className="px-3 py-1 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs"
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {mode === 'support' && (
        <div className="space-y-4">
          <h1 className="font-display text-3xl font-semibold">Qo'llab-quvvatlash murojaatlari</h1>
          {data.supportTickets.map((t) => (
            <div key={t.id} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-2">
              <p className="font-semibold text-sm">{t.subject} — {t.name} ({t.email})</p>
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">{t.message}</p>
              {t.adminReply && <p className="text-xs text-[#15803d]">Javob: {t.adminReply}</p>}
              <div className="flex gap-2 pt-1">
                <input
                  value={replyText[t.id] ?? ''}
                  onChange={(e) => setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))}
                  placeholder="Javob yozing..."
                  className="flex-1 min-h-9 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!replyText[t.id]?.trim()) return;
                    marketplaceService.adminReplySupportTicket(user, t.id, replyText[t.id]);
                    refreshData();
                  }}
                  className="px-3 py-1.5 rounded-md bg-[#1d4e89] text-white text-xs"
                >
                  Javob berish
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {mode === 'reviews' && (
        <div className="space-y-4">
          <h1 className="font-display text-3xl font-semibold">Sharhlar ({data.reviews.length})</h1>
          {data.reviews.map((r) => (
            <div key={r.id} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <p className="text-sm font-semibold">{r.customerName} · {r.rating}/5</p>
              <p className="text-xs mt-1">{r.comment}</p>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}

export function AdminAuditAndSettingsPage({ mode }: { mode: 'audit' | 'settings' | 'content' }) {
  const { language } = useLanguage();
  const { user, loading } = useAuth();
  const { data, refreshData } = useMarketplace();
  const [commission, setCommission] = useState(data.settings.commissionPercent);
  const [threshold, setThreshold] = useState(data.settings.freeShippingThresholdUzs);
  const [announcement, setAnnouncement] = useState(data.settings.announcementText);
  const [headline, setHeadline] = useState(data.settings.featuredBannerHeadline);
  const [saved, setSaved] = useState(false);

  if (loading) return <PageLoadingSpinner fullScreen label={adminText('loadingAdmin', language)} />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isVerifiedAdmin(user)) return <AccessDeniedView />;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    marketplaceService.adminUpdatePlatformSettings(user, {
      commissionPercent: Number(commission),
      freeShippingThresholdUzs: Number(threshold),
      announcementText: announcement,
      featuredBannerHeadline: headline,
    });
    refreshData();
    setSaved(true);
  };

  return (
    <DashboardLayout
      workspaceTitle={adminText('workspaceTitle', language)}
      breadcrumb={`Admin / ${mode === 'audit' ? 'Audit jurnali' : mode === 'content' ? 'Kontent' : 'Sozlamalar'}`}
      navItems={getAdminNav(language)}
    >
      <SeoHead title="Tizim sozlamalari" />
      {mode === 'audit' ? (
        <div className="space-y-4">
          <h1 className="font-display text-3xl font-semibold">Audit jurnali</h1>
          <div className="rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] divide-y divide-[#e4e2da] dark:divide-[#272c36] text-xs">
            {data.auditLogs.map((log) => (
              <div key={log.id} className="p-4 flex justify-between gap-4">
                <div>
                  <p className="font-semibold">{log.action} ({log.entityType}: {log.entityId})</p>
                  <p className="text-[#525866] dark:text-[#a1a7b3]">{log.actorName} {log.note ? `· ${log.note}` : ''}</p>
                </div>
                <span className="font-mono-tabular shrink-0">{formatAdminDate(log.createdAt, language)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="max-w-[640px] p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
          <h1 className="font-display text-3xl font-semibold">Platforma kontenti va sozlamalari</h1>
          <div>
            <label className="block text-xs font-medium mb-1">Bosh sahifa sarlavhasi</label>
            <input value={headline} onChange={(e) => setHeadline(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Yetkazish e'loni matni</label>
            <input value={announcement} onChange={(e) => setAnnouncement(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Komissiya (%)</label>
              <input type="number" min={0} max={50} value={commission} onChange={(e) => setCommission(Number(e.target.value))} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm font-mono-tabular" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Bepul yetkazish chegarasi (UZS)</label>
              <input type="number" min={0} step={50000} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm font-mono-tabular" />
            </div>
          </div>
          {saved && <p className="text-xs text-[#15803d]">Sozlamalar saqlandi.</p>}
          <button type="submit" className="px-5 py-2.5 rounded-md bg-[#1d4e89] text-white text-xs font-medium">Saqlash</button>
        </form>
      )}
    </DashboardLayout>
  );
}
