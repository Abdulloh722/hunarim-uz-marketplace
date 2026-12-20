import { useEffect, useMemo, useState } from 'react';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { GlowingField } from '../../components/ui/GlowingInput';
import { CatalogSkeletonGrid, NetworkErrorCard } from '../../components/ui/LoadingStates';
import { ProductCard } from '../../components/ui/ProductCard';
import { SeoHead } from '../../components/ui/SeoHead';
import { useLanguage } from '../../context/LanguageContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import type { ProductFilterOptions } from '../../types/marketplace';
import { UZBEKISTAN_REGIONS } from '../../utils/format';
import { filterAndSortProducts } from '../../utils/marketplaceLogic';

const PAGE_SIZE = 6;

export function ProductsPage({
  defaultFeatured = false,
  defaultCategorySlug,
  initialQuery = '',
  isSearchPage = false,
}: {
  defaultFeatured?: boolean;
  defaultCategorySlug?: string;
  initialQuery?: string;
  isSearchPage?: boolean;
}) {
  const { t } = useLanguage();
  const { data, catalogSyncing, syncError, refreshData } = useMarketplace();
  const initialCategory = defaultCategorySlug
    ? data.categories.find((c) => c.slug === defaultCategorySlug)?.id ?? ''
    : '';

  const [search, setSearch] = useState(initialQuery);
  const [categoryId, setCategoryId] = useState(initialCategory);
  const [region, setRegion] = useState('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [sortBy, setSortBy] = useState<ProductFilterOptions['sortBy']>('newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setSearch(initialQuery);
    setPage(1);
  }, [initialQuery]);

  useEffect(() => {
    if (!defaultCategorySlug) {
      if (initialQuery) return;
      setCategoryId('');
      setPage(1);
      return;
    }
    const matched = data.categories.find((c) => c.slug === defaultCategorySlug)?.id ?? '';
    setCategoryId(matched);
    setPage(1);
  }, [defaultCategorySlug, data.categories, initialQuery]);

  const filtered = useMemo(() => {
    return filterAndSortProducts(data.products, data.artisans, {
      search,
      categoryId: categoryId || undefined,
      region: region || undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      onlyInStock,
      onlyFeatured: defaultFeatured || undefined,
      sortBy,
    });
  }, [data.products, data.artisans, search, categoryId, region, maxPrice, onlyInStock, defaultFeatured, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const activeCategory = data.categories.find((c) => c.id === categoryId);
  const resolvedCanonicalPath = defaultFeatured
    ? '/featured'
    : isSearchPage
    ? '/search'
    : defaultCategorySlug
    ? `/categories/${activeCategory?.slug ?? defaultCategorySlug}`
    : '/products';

  return (
    <PublicLayout>
      <SeoHead
        title={
          isSearchPage
            ? t('catalog.seoTitleSearch')
            : defaultFeatured
            ? t('catalog.seoTitleFeatured')
            : activeCategory
            ? activeCategory.name
            : t('catalog.seoTitleAll')
        }
        description={activeCategory?.description || t('catalog.seoDescription')}
        canonicalPath={resolvedCanonicalPath}
        noIndex={isSearchPage}
        robotsContent={isSearchPage ? 'noindex, follow' : undefined}
      />

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
        <div className="mb-8">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#14171d] dark:text-[#f4f4f0]">
            {defaultFeatured
              ? t('catalog.titleFeatured')
              : activeCategory
              ? activeCategory.name
              : t('catalog.titleAll')}
          </h1>
          <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-2">
            {t('catalog.foundPrefix')}{' '}
            <span className="font-mono-tabular font-semibold">{filtered.length}</span>{' '}
            {t('catalog.foundSuffix')}
          </p>
        </div>

        {/* Filter bar */}
        <div className="p-4 sm:p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2">
            <label htmlFor="catalog-search" className="block text-xs font-medium text-[#525866] dark:text-[#a1a7b3] mb-1">
              {t('catalog.searchLabel')}
            </label>
            <GlowingField>
              <input
                id="catalog-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t('catalog.searchPlaceholder')}
                className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
              />
            </GlowingField>
          </div>

          <div>
            <label htmlFor="catalog-category" className="block text-xs font-medium text-[#525866] dark:text-[#a1a7b3] mb-1">
              {t('catalog.categoryLabel')}
            </label>
            <GlowingField>
              <select
                id="catalog-category"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setPage(1);
                }}
                className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
              >
                <option value="">{t('common.all')}</option>
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </GlowingField>
          </div>

          <div>
            <label htmlFor="catalog-region" className="block text-xs font-medium text-[#525866] dark:text-[#a1a7b3] mb-1">
              {t('catalog.regionLabel')}
            </label>
            <GlowingField>
              <select
                id="catalog-region"
                value={region}
                onChange={(e) => {
                  setRegion(e.target.value);
                  setPage(1);
                }}
                className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
              >
                <option value="">{t('catalog.allRegions')}</option>
                {UZBEKISTAN_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </GlowingField>
          </div>

          <div>
            <label htmlFor="catalog-max-price" className="block text-xs font-medium text-[#525866] dark:text-[#a1a7b3] mb-1">
              {t('catalog.maxPriceLabel')}
            </label>
            <GlowingField>
              <input
                id="catalog-max-price"
                type="number"
                min={0}
                step={50000}
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                placeholder={t('catalog.maxPricePlaceholder')}
                className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm font-mono-tabular"
              />
            </GlowingField>
          </div>

          <div>
            <label htmlFor="catalog-sort" className="block text-xs font-medium text-[#525866] dark:text-[#a1a7b3] mb-1">
              {t('catalog.sortLabel')}
            </label>
            <GlowingField>
              <select
                id="catalog-sort"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as ProductFilterOptions['sortBy']);
                  setPage(1);
                }}
                className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
              >
                <option value="newest">{t('catalog.sortNewest')}</option>
                <option value="popular">{t('catalog.sortPopular')}</option>
                <option value="price_asc">{t('catalog.sortPriceAsc')}</option>
                <option value="price_desc">{t('catalog.sortPriceDesc')}</option>
              </select>
            </GlowingField>
          </div>

          <div className="sm:col-span-2 lg:col-span-6 flex items-center justify-between pt-2 border-t border-[#e4e2da] dark:border-[#272c36]">
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={onlyInStock}
                onChange={(e) => {
                  setOnlyInStock(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-[#e4e2da]"
              />
              <span>{t('catalog.onlyInStock')}</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryId('');
                setRegion('');
                setMaxPrice('');
                setOnlyInStock(false);
                setSortBy('newest');
                setPage(1);
              }}
              className="text-xs font-medium text-[#1d4e89] dark:text-[#4b83c9] hover:underline"
            >
              {t('catalog.clearFilters')}
            </button>
          </div>
        </div>

        {catalogSyncing && pageItems.length === 0 ? (
          <CatalogSkeletonGrid count={6} />
        ) : syncError && pageItems.length === 0 ? (
          <NetworkErrorCard
            message={syncError}
            onRetry={() => void refreshData()}
            retrying={catalogSyncing}
          />
        ) : pageItems.length === 0 ? (
          <div className="p-12 text-center rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] page-enter">
            <p className="text-base font-semibold">{t('catalog.emptyTitle')}</p>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
              {t('catalog.emptySubtitle')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 stagger-grid">
            {pageItems.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-2">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                className={`w-10 h-10 rounded-md text-sm font-mono-tabular border transition-all active:scale-95 ${
                  p === currentPage
                    ? 'bg-[#1d4e89] text-white border-[#1d4e89]'
                    : 'bg-white dark:bg-[#171a20] border-[#e4e2da] dark:border-[#272c36] hover:border-[#1d4e89]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
