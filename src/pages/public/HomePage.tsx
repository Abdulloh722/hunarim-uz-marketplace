import { useState, type ReactNode } from 'react';
import {
  Amphora,
  ArrowRight,
  Flower2,
  Gem,
  Hexagon,
  Layers,
  PlusCircle,
  Search,
  Sword,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { CraftImage } from '../../components/ui/CraftVisuals';
import { GlowingField } from '../../components/ui/GlowingInput';
import {
  ArtisanDirectorySkeletonGrid,
  CatalogSkeletonGrid,
  NetworkErrorCard,
} from '../../components/ui/LoadingStates';
import { ProductCard } from '../../components/ui/ProductCard';
import { SeoHead } from '../../components/ui/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useAuthPrompt } from '../../context/AuthModalContext';
import { useLanguage } from '../../context/LanguageContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { getAppBaseUrl } from '../../config/env';
import { HERO_ATELIER_IMAGE } from '../../data/seedData';
import { filterAndSortProducts } from '../../utils/marketplaceLogic';

const DEFAULT_HERO_HEADLINE =
  "O'zbekiston ustalarining asl qo'l mehnati — to'g'ridan-to'g'ri ustaxonadan";

function CategoryCraftIcon({ slug }: { slug: string }): ReactNode {
  const s = slug.toLowerCase();
  const cls = 'w-6 h-6 text-amber-600 dark:text-amber-300 transition-transform duration-200 group-hover:scale-105';
  if (s.includes('kulol')) return <Amphora className={cls} strokeWidth={1.5} aria-hidden="true" />;
  if (s.includes('ipak') || s.includes('adras')) return <Layers className={cls} strokeWidth={1.5} aria-hidden="true" />;
  if (s.includes('kashta') || s.includes('soz') || s.includes('so-z')) return <Flower2 className={cls} strokeWidth={1.5} aria-hidden="true" />;
  if (s.includes('pichoq') || s.includes('temir')) return <Sword className={cls} strokeWidth={1.5} aria-hidden="true" />;
  if (s.includes('yogoch') || s.includes('oyma')) return <Hexagon className={cls} strokeWidth={1.5} aria-hidden="true" />;
  return <Gem className={cls} strokeWidth={1.5} aria-hidden="true" />;
}

export function HomePage() {
  const { user } = useAuth();
  const { openAuthPrompt } = useAuthPrompt();
  const { t } = useLanguage();
  const { data, catalogSyncing, syncError, refreshData } = useMarketplace();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCollection, setActiveCollection] = useState<'featured' | 'newest' | 'popular'>('featured');
  const navigate = useNavigate();

  const handleBecomeArtisan = () => {
    if (!user) {
      openAuthPrompt({
        title: "Hunarmand sifatida qo'shilish",
        message: "O'z ustaxonangizni ochish va e'lon joylashtirish uchun tizimga kiring yoki ro'yxatdan o'ting.",
        defaultTab: 'register',
        returnTo: '/dashboard/listings/new',
      });
      return;
    }
    navigate('/dashboard/listings/new');
  };

  const handleScrollToCatalog = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const el = document.getElementById('catalog');
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const publishedProducts = filterAndSortProducts(data.products, data.artisans, { sortBy: 'newest' });
  const popularProducts = filterAndSortProducts(data.products, data.artisans, { sortBy: 'popular' });
  const featuredProducts = publishedProducts.filter((p) => p.isFeatured);
  const displayedProducts =
    activeCollection === 'newest'
      ? publishedProducts.slice(0, 6)
      : activeCollection === 'popular'
      ? popularProducts.slice(0, 6)
      : (featuredProducts.length > 0 ? featuredProducts : publishedProducts).slice(0, 6);
  const featuredArtisans = data.artisans.filter((a) => a.verificationStatus === 'approved').slice(0, 3);
  const workshopCount = data.artisans.length > 0 ? data.artisans.length : 8;

  const heroTitle =
    !data.settings.featuredBannerHeadline ||
    data.settings.featuredBannerHeadline === DEFAULT_HERO_HEADLINE
      ? t('home.heroTitle')
      : data.settings.featuredBannerHeadline;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/products');
  };

  const siteUrl = getAppBaseUrl();

  return (
    <PublicLayout>
      <SeoHead
        title={t('home.seoTitle')}
        description={t('home.seoDescription')}
        canonicalPath="/"
        image={HERO_ATELIER_IMAGE}
        imageAlt={t('home.heroImageAlt')}
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'Hunarim.uz',
          url: `${siteUrl}/`,
          potentialAction: {
            '@type': 'SearchAction',
            target: `${siteUrl}/search?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        }}
      />

      {/* Section 1: Unified Dark Editorial Hero */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-5 pb-7 lg:pt-6 lg:pb-8">
        <div className="relative overflow-hidden rounded-2xl bg-[#0B0F17] border border-amber-500/20 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.65)] dark:shadow-[0_0_55px_-18px_rgba(245,158,11,0.22),0_24px_60px_-24px_rgba(0,0,0,0.8)]">
          {/* Subtle right-side full-bleed workshop photography */}
          <div className="absolute inset-0 lg:left-[28%] pointer-events-none select-none">
            <CraftImage
              src={HERO_ATELIER_IMAGE}
              alt={t('home.heroImageAlt')}
              priority
              className="w-full h-full object-cover object-center lg:object-[62%_center]"
            />
          </div>

          {/* Seamless horizontal gradient scrim blending photo into #0B0F17 left panel */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#0B0F17]/78 lg:bg-transparent pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0B0F17] via-[#0B0F17]/92 lg:via-[#0B0F17]/80 to-[#0B0F17]/20 lg:to-transparent pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0B0F17]/85 via-transparent to-[#0B0F17]/30 pointer-events-none"
          />

          {/* Subtle traditional Uzbek geometric girih texture along left panel and transition */}
          <svg
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-full lg:w-[68%] h-full opacity-[0.11] pointer-events-none text-amber-300"
            preserveAspectRatio="xMinYMid slice"
          >
            <defs>
              <pattern id="uz-girih-pattern" width="72" height="72" patternUnits="userSpaceOnUse">
                <path
                  d="M36 4 L44 20 L62 12 L52 28 L68 36 L52 44 L62 60 L44 52 L36 68 L28 52 L10 60 L20 44 L4 36 L20 28 L10 12 L28 20 Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.9"
                />
                <circle cx="36" cy="36" r="10" fill="none" stroke="currentColor" strokeWidth="0.7" />
                <circle cx="36" cy="36" r="2.2" fill="currentColor" fillOpacity="0.6" />
                <path
                  d="M0 36 H4 M68 36 H72 M36 0 V4 M36 68 V72"
                  stroke="currentColor"
                  strokeWidth="0.7"
                />
              </pattern>
              <linearGradient id="uz-girih-fade" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="white" stopOpacity="0.9" />
                <stop offset="68%" stopColor="white" stopOpacity="0.75" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </linearGradient>
              <mask id="uz-girih-mask">
                <rect width="100%" height="100%" fill="url(#uz-girih-fade)" />
              </mask>
            </defs>
            <rect width="100%" height="100%" fill="url(#uz-girih-pattern)" mask="url(#uz-girih-mask)" />
          </svg>

          {/* Subtle golden inner hairline frame */}
          <div
            aria-hidden="true"
            className="hidden sm:block absolute inset-2.5 rounded-xl border border-amber-400/15 pointer-events-none"
          />

          {/* Left Editorial Content */}
          <div className="relative z-10 w-full lg:w-[60%] xl:w-[55%] p-6 sm:p-9 lg:p-10 xl:p-11 flex flex-col justify-between min-h-[390px] lg:min-h-[430px]">
            <div>
              {/* Live Workshop Pill Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg sm:rounded-full bg-white/[0.06] border border-amber-400/25 backdrop-blur-sm text-xs font-medium text-amber-100/95 mb-4">
                <svg
                  width="15"
                  height="10"
                  viewBox="0 0 15 10"
                  className="rounded-[2px] shrink-0 overflow-hidden"
                  aria-hidden="true"
                >
                  <rect width="15" height="3.1" y="0" fill="#0099b5" />
                  <rect width="15" height="0.45" y="3.1" fill="#ce1126" />
                  <rect width="15" height="2.9" y="3.55" fill="#ffffff" />
                  <rect width="15" height="0.45" y="6.45" fill="#ce1126" />
                  <rect width="15" height="3.1" y="6.9" fill="#1eb53a" />
                </svg>
                <span>{t('home.badge', { count: workshopCount })}</span>
              </div>

              {/* Editorial Serif Headline */}
              <h1 className="font-display text-3xl sm:text-5xl lg:text-[54px] font-semibold text-[#f7f4ec] leading-[1.06] tracking-tight text-balance">
                {heroTitle}
              </h1>

              {/* Subtitle */}
              <p className="text-sm sm:text-base text-slate-300/90 mt-5 leading-relaxed max-w-xl">
                {t('home.subhead')}
              </p>

              {/* Integrated Search Bar */}
              <form onSubmit={handleSearch} className="mt-7 flex flex-col sm:flex-row gap-2.5 max-w-xl">
                <label htmlFor="hero-search" className="sr-only">
                  {t('home.searchLabel')}
                </label>
                <GlowingField className="flex-1 rounded-lg">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10"
                    aria-hidden="true"
                  />
                  <input
                    id="hero-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('home.searchPlaceholder')}
                    className="w-full min-h-12 pl-10 pr-4 rounded-lg bg-[#121824]/95 border border-white/15 text-sm text-[#f7f4ec] placeholder:text-slate-400 focus:outline-none focus:border-transparent"
                  />
                </GlowingField>
                <button
                  type="submit"
                  className="px-6 py-3 min-h-12 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-semibold whitespace-nowrap transition-all active:scale-95 shadow-[0_6px_22px_-6px_rgba(251,191,36,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0F17] cursor-pointer"
                >
                  {t('home.searchButton')}
                </button>
              </form>

              {/* Secondary Actions */}
              <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-3">
                <a
                  href="#catalog"
                  onClick={handleScrollToCatalog}
                  className="inline-flex items-center gap-2 text-sm font-medium text-amber-300 hover:text-amber-200 transition-colors group"
                >
                  <span>{t('home.browseCatalog')}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={handleBecomeArtisan}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 opacity-80" aria-hidden="true" />
                  <span>{t('home.openShop')}</span>
                </button>
              </div>
            </div>

            {/* Trust Metrics Row */}
            <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs sm:text-[13px] text-slate-300/85 tabular-nums">
              <span className="whitespace-nowrap">
                <strong className="font-semibold text-amber-300">1 200+</strong>{' '}
                {t('home.trustArtisans')}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-slate-500">
                •
              </span>
              <span className="whitespace-nowrap">
                <strong className="font-semibold text-amber-300">8 500+</strong>{' '}
                {t('home.trustItems')}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-slate-500">
                •
              </span>
              <span className="whitespace-nowrap">
                <strong className="font-semibold text-amber-300">100%</strong>{' '}
                {t('home.trustAuthenticity')}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Categories Strip */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 lg:py-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div className="flex items-start gap-3.5">
            <span
              aria-hidden="true"
              className="w-1 h-11 rounded-full bg-amber-500 dark:bg-amber-400 shrink-0 mt-1"
            />
            <div>
              <h2 className="font-display text-3xl sm:text-[34px] font-semibold text-[#14171d] dark:text-[#f4f4f0] leading-tight">
                {t('home.categoriesTitle')}
              </h2>
              <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
                {t('home.categoriesSubtitle')}
              </p>
            </div>
          </div>
          <Link
            to="/categories"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1d4e89] dark:text-[#6aa3ec] hover:underline whitespace-nowrap shrink-0"
          >
            <span>{t('home.viewAllLink')}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 stagger-grid">
          {data.categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/categories/${cat.slug}`}
              className="group p-4 sm:p-5 rounded-xl bg-white dark:bg-[#111622] border border-[#e4e2da] dark:border-white/[0.08] hover:border-amber-500/50 dark:hover:border-amber-400/50 hover:shadow-[0_10px_28px_-14px_rgba(245,158,11,0.35)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <div className="w-11 h-11 rounded-lg bg-amber-50 dark:bg-amber-400/[0.09] border border-amber-200/70 dark:border-amber-400/20 flex items-center justify-center shrink-0">
                <CategoryCraftIcon slug={cat.slug} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#14171d] dark:text-[#f4f4f0] leading-snug">
                  {cat.name}
                </h3>
                <p className="text-xs text-[#525866] dark:text-[#9ca3af] mt-1 line-clamp-2 leading-relaxed">
                  {cat.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Section 3: Curated Handmade Products Tabs */}
      <section
        id="catalog"
        className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 border-t border-[#e4e2da] dark:border-white/[0.08] scroll-mt-20"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-3xl font-semibold text-[#14171d] dark:text-[#f4f4f0]">
              {t('home.collectionTitle')}
            </h2>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
              {data.settings.announcementText}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label={t('home.collectionTitle')}
              className="inline-flex p-1 rounded-lg bg-[#f3f2ee] dark:bg-[#111622] border border-[#e4e2da] dark:border-white/[0.08]"
            >
              {[
                { id: 'featured' as const, label: t('home.tabFeatured') },
                { id: 'newest' as const, label: t('home.tabNewest') },
                { id: 'popular' as const, label: t('home.tabPopular') },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeCollection === tab.id}
                  onClick={() => setActiveCollection(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all active:scale-95 whitespace-nowrap cursor-pointer ${
                    activeCollection === tab.id
                      ? 'bg-white dark:bg-[#1e2638] text-[#14171d] dark:text-amber-300 border border-[#e4e2da] dark:border-amber-400/30'
                      : 'text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0] border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <Link
              to="/products"
              className="text-sm font-medium text-[#1d4e89] dark:text-[#6aa3ec] hover:underline whitespace-nowrap"
            >
              {t('home.allProducts')}
            </Link>
          </div>
        </div>

        {catalogSyncing && displayedProducts.length === 0 ? (
          <CatalogSkeletonGrid count={6} />
        ) : syncError && displayedProducts.length === 0 ? (
          <NetworkErrorCard
            message={syncError}
            onRetry={() => void refreshData()}
            retrying={catalogSyncing}
          />
        ) : (
          <div key={activeCollection} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 stagger-grid">
            {displayedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Section 4: Master Artisans & Become an Artisan CTA */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 border-t border-[#e4e2da] dark:border-white/[0.08]">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-3xl font-semibold text-[#14171d] dark:text-[#f4f4f0]">
              {t('home.mastersTitle')}
            </h2>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
              {t('home.mastersSubtitle')}
            </p>
          </div>
          <Link
            to="/artisans"
            className="text-sm font-medium text-[#1d4e89] dark:text-[#6aa3ec] hover:underline whitespace-nowrap"
          >
            {t('home.artisansCatalog')}
          </Link>
        </div>

        {catalogSyncing && featuredArtisans.length === 0 ? (
          <ArtisanDirectorySkeletonGrid count={3} />
        ) : (
          <div
            className={`grid grid-cols-1 gap-6 stagger-grid ${
              featuredArtisans.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
            }`}
          >
            {featuredArtisans.map((artisan) => {
              const shop = data.shops.find((s) => s.artisanId === artisan.id);
              return (
                <Link
                  key={artisan.id}
                  to={`/artisans/${artisan.username}`}
                  className="p-6 rounded-xl bg-white dark:bg-[#111622] border border-[#e4e2da] dark:border-white/[0.08] hover:border-amber-500/50 dark:hover:border-amber-400/45 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#f3f2ee] dark:bg-[#1b2233] shrink-0">
                      <CraftImage
                        src={artisan.avatarUrl}
                        alt={t('catalog.artisanAvatarAlt', {
                          name: artisan.fullName,
                          specialty: artisan.craftSpecialty,
                          region: artisan.district || artisan.region,
                        })}
                        fallbackLabel={artisan.fullName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[#14171d] dark:text-[#f4f4f0] truncate">
                        {shop?.shopName ?? artisan.fullName}
                      </h3>
                      <p className="text-xs text-[#525866] dark:text-[#a1a7b3] truncate">
                        {artisan.fullName} · {artisan.district}
                      </p>
                      <p className="text-xs text-[#9a6b2f] dark:text-amber-300/90 mt-1 tabular-nums">
                        {t('home.experienceRating', { years: artisan.experienceYears, rating: artisan.ratingAvg.toFixed(1) })}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-[#525866] dark:text-[#a1a7b3] line-clamp-2">{artisan.bio}</p>
                </Link>
              );
            })}
          </div>
        )}

        <div className="mt-10 p-6 sm:p-10 rounded-xl bg-white dark:bg-[#111622] border border-[#e4e2da] dark:border-amber-400/15 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#14171d] dark:text-[#f4f4f0]">
              {t('home.ctaTitle')}
            </h3>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-2 leading-relaxed">
              {t('home.ctaBody')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleBecomeArtisan}
            className="px-5 py-3 min-h-11 rounded-lg bg-[#1d4e89] hover:bg-[#153b68] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 text-sm font-semibold whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer"
          >
            {t('home.ctaButton')}
          </button>
        </div>
      </section>
    </PublicLayout>
  );
}
