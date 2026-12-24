import { Link, useParams, useSearchParams } from 'react-router-dom';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { EmptyArtisanCategoriesState } from '../../components/common/EmptyArtisanCategoriesState';
import { CategoryOrnament, CraftImage } from '../../components/ui/CraftVisuals';
import {
  ArtisanDirectorySkeletonGrid,
  NetworkErrorCard,
  PageLoadingSpinner,
} from '../../components/ui/LoadingStates';
import { ProductCard } from '../../components/ui/ProductCard';
import { SeoHead } from '../../components/ui/SeoHead';
import { StatusLabel } from '../../components/ui/StatusLabel';
import { useMarketplace } from '../../context/MarketplaceContext';
import { ProductsPage } from './ProductsPage';

export function CategoriesPage() {
  const { data } = useMarketplace();

  return (
    <PublicLayout>
      <SeoHead
        title="Barcha kategoriyalar"
        description="Kulolchilik, ipak va adras, kashtachilik, pichoqchilik, yog'och o'ymakorligi va miskarlik."
        canonicalPath="/categories"
      />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">Hunarmandchilik kategoriyalari</h1>
        <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-2">
          Har bir yo'nalish bo'yicha tasdiqlangan ustalar mahsulotlarini ko'ring.
        </p>

        {data.categories.length === 0 ? (
          <EmptyArtisanCategoriesState />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-8 stagger-grid">
            {data.categories.map((cat) => {
              const count = data.products.filter((p) => p.categoryId === cat.id && p.status === 'published').length;
              return (
                <Link
                  key={cat.id}
                  to={`/categories/${cat.slug}`}
                  className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] hover:border-[#1d4e89] hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <CategoryOrnament slug={cat.slug} />
                    <span className="font-mono-tabular text-xs text-[#525866] dark:text-[#a1a7b3]">{count} ta mahsulot</span>
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold">{cat.name}</h2>
                    <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">{cat.description}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}

export function CategoryProductsPage() {
  const { slug } = useParams();
  return <ProductsPage defaultCategorySlug={slug} />;
}

export function FeaturedPage() {
  return <ProductsPage defaultFeatured />;
}

export function SearchPage() {
  const [params] = useSearchParams();
  return <ProductsPage initialQuery={params.get('q') ?? ''} />;
}

export function ArtisansPage() {
  {catalogSyncing && data.artisans.length === 0 ? (
          <div className="mt-8">
            <ArtisanDirectorySkeletonGrid count={6} />
          </div>
        ) : syncError && data.artisans.length === 0 ? (
          <div className="mt-8">
            <NetworkErrorCard
              message={syncError}
              onRetry={() => void refreshData()}
              retrying={catalogSyncing}
            />
          </div>
        ) : data.artisans.length === 0 ? (
          <EmptyArtisanCategoriesState variant="artisans" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8 stagger-grid">
            {data.artisans.map((artisan) => {
              const shop = data.shops.find((s) => s.artisanId === artisan.id);
              const productCount = data.products.filter(
                (p) => p.artisanId === artisan.id && p.status === 'published'
              ).length;
              return (
                <Link
                  key={artisan.id}
                  to={`/artisans/${artisan.username}`}
                  className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] hover:border-[#1d4e89] hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-md overflow-hidden bg-[#f3f2ee] dark:bg-[#1e222a] shrink-0">
                      <CraftImage
                        src={artisan.avatarUrl}
                        alt={artisan.fullName}
                        fallbackLabel={artisan.fullName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold truncate">{shop?.shopName ?? artisan.fullName}</h2>
                      <p className="text-xs text-[#525866] dark:text-[#a1a7b3] truncate">
                        {artisan.fullName} · {artisan.region}
                      </p>
                      <div className="mt-1">
                        <StatusLabel
                          label={artisan.verificationStatus === 'approved' ? 'Tasdiqlangan usta' : 'Tekshiruvda'}
                          tone={artisan.verificationStatus === 'approved' ? 'success' : 'warning'}
                        />
                      </div>
                    </div>
                  </div>
                  <p className="text-sm text-[#525866] dark:text-[#a1a7b3] line-clamp-2">{artisan.bio}</p>
                  <p className="text-xs font-mono-tabular text-[#525866] dark:text-[#a1a7b3]">
                    {artisan.craftSpecialty} · {productCount} ta mahsulot
                  </p>
                </Link>
              );
            })}
          </div>
        )}

  return (
    <PublicLayout>
      <SeoHead
        title="Hunarmandlar katalogi"
        description="O'zbekistonning turli viloyatlaridagi mohir ustalar va ularning rasmiy do'konlari."
        canonicalPath="/artisans"
      />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">O'zbekiston hunarmandlari</h1>
        <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-2">
          Har bir usta o'z yo'nalishi bo'yicha asl qo'l mehnati namunalarini yaratadi.
        </p>

        {catalogSyncing && data.artisans.length === 0 ? (
          <div className="mt-8">
            <ArtisanDirectorySkeletonGrid count={6} />
          </div>
        ) : syncError && data.artisans.length === 0 ? (
          <div className="mt-8">
            <NetworkErrorCard
              message={syncError}
              onRetry={() => void refreshData()}
              retrying={catalogSyncing}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8 stagger-grid">
            {data.artisans.map((artisan) => {
              const shop = data.shops.find((s) => s.artisanId === artisan.id);
              const productCount = data.products.filter(
                (p) => p.artisanId === artisan.id && p.status === 'published'
              ).length;
              return (
                <Link
                  key={artisan.id}
                  to={`/artisans/${artisan.username}`}
                  className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] hover:border-[#1d4e89] hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 flex flex-col justify-between gap-4"
                >
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-md overflow-hidden bg-[#f3f2ee] dark:bg-[#1e222a] shrink-0">
                    <CraftImage
                      src={artisan.avatarUrl}
                      alt={artisan.fullName}
                      fallbackLabel={artisan.fullName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold truncate">{shop?.shopName ?? artisan.fullName}</h2>
                    <p className="text-xs text-[#525866] dark:text-[#a1a7b3] truncate">
                      {artisan.fullName} · {artisan.region}
                    </p>
                    <div className="mt-1">
                      <StatusLabel
                        label={artisan.verificationStatus === 'approved' ? 'Tasdiqlangan usta' : 'Tekshiruvda'}
                        tone={artisan.verificationStatus === 'approved' ? 'success' : 'warning'}
                      />
                    </div>
                  </div>
                </div>
                <p className="text-sm text-[#525866] dark:text-[#a1a7b3] line-clamp-2">{artisan.bio}</p>
                <p className="text-xs font-mono-tabular text-[#525866] dark:text-[#a1a7b3]">
                  {artisan.craftSpecialty} · {productCount} ta mahsulot
                </p>
              </Link>
            );
          })}
        </div>
        )}
      </div>
    </PublicLayout>
  );
}

export function ArtisanShopPage() {
  const { username } = useParams();
  const { data, catalogSyncing } = useMarketplace();
  const artisan = data.artisans.find((a) => a.username === username);
  const shop = artisan ? data.shops.find((s) => s.artisanId === artisan.id) : undefined;

  if (!artisan && catalogSyncing) {
    return (
      <PublicLayout>
        <PageLoadingSpinner label="Ustaxona ma'lumotlari yuklanmoqda..." />
      </PublicLayout>
    );
  }

  if (!artisan) {
    return (
      <PublicLayout>
        <div className="max-w-[900px] mx-auto px-4 py-16 text-center">
          <h1 className="font-display text-3xl font-semibold">Ustaxona topilmadi</h1>
          <Link to="/artisans" className="inline-block mt-4 text-sm text-[#1d4e89] hover:underline">
            Ustalar katalogiga qaytish
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const shopName = shop?.shopName ?? artisan.fullName;
  const shopDescription = shop?.description || artisan.bio;
  const deliveryPolicy = shop?.deliveryPolicy || "O'zbekiston bo'ylab kuryer yoki pochta orqali yetkazib beriladi";
  const returnPolicy = shop?.returnPolicy || "Shikastlangan holda yetkazilsa 7 kun ichida qaytarish mumkin";
  const products = data.products.filter((p) => p.artisanId === artisan.id && p.status === 'published');

  return (
    <PublicLayout>
      <SeoHead
        title={`${shopName} — ${artisan.fullName}`}
        description={shopDescription}
        canonicalPath={`/artisans/${artisan.username}`}
      />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-10">
        <div className="p-6 sm:p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 flex flex-col sm:flex-row gap-5 items-start sm:items-center">
            <div className="w-24 h-24 rounded-lg overflow-hidden bg-[#f3f2ee] dark:bg-[#1e222a] shrink-0">
              <CraftImage
                src={artisan.avatarUrl}
                alt={artisan.fullName}
                fallbackLabel={artisan.fullName}
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-display text-3xl font-semibold">{shopName}</h1>
                <StatusLabel
                  label={artisan.verificationStatus === 'approved' ? 'Tasdiqlangan ustaxona' : 'Tekshiruvda'}
                  tone={artisan.verificationStatus === 'approved' ? 'success' : 'warning'}
                />
              </div>
              <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
                Usta: {artisan.fullName} · {artisan.region}, {artisan.district} · {artisan.experienceYears} yillik tajriba
              </p>
              <p className="text-sm mt-3 leading-relaxed">{shopDescription}</p>
            </div>
          </div>

          <div className="lg:col-span-4 lg:border-l border-[#e4e2da] dark:border-[#272c36] lg:pl-6 space-y-2 text-xs text-[#525866] dark:text-[#a1a7b3]">
            <p><strong className="text-[#14171d] dark:text-[#f4f4f0]">Yo'nalish:</strong> {artisan.craftSpecialty}</p>
            <p><strong className="text-[#14171d] dark:text-[#f4f4f0]">Yetkazish:</strong> {deliveryPolicy}</p>
            <p><strong className="text-[#14171d] dark:text-[#f4f4f0]">Qaytarish:</strong> {returnPolicy}</p>
          </div>
        </div>

        <section>
          <h2 className="font-display text-2xl font-semibold mb-6">
            Ustaxona mahsulotlari ({products.length})
          </h2>
          {products.length === 0 ? (
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">Hozircha sotuvda mahsulotlar yo'q.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 stagger-grid">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </section>
      </div>
    </PublicLayout>
  );
}
