import { useEffect, useRef, useState } from 'react';
import { Heart, MessageSquare, Phone, ShoppingBag, Star } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { CraftImage } from '../../components/ui/CraftVisuals';
import { PageLoadingSpinner } from '../../components/ui/LoadingStates';
import { ProductCard } from '../../components/ui/ProductCard';
import { SeoHead } from '../../components/ui/SeoHead';
import { StatusLabel } from '../../components/ui/StatusLabel';
import { useAuth } from '../../context/AuthContext';
import { useAuthPrompt } from '../../context/AuthModalContext';
import { useLanguage } from '../../context/LanguageContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { getLocalizedProductStatus } from '../../i18n/translations';
import { marketplaceService } from '../../services/marketplaceService';
import { formatDateUz, formatUZS } from '../../utils/format';
import { formatDeliveryOptionsLabel } from '../../utils/listingValidation';
import { canViewProductDetail } from '../../utils/marketplaceLogic';
import { EmptyArtisanCategoriesState } from '../../components/common/EmptyArtisanCategoriesState';

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { openAuthPrompt } = useAuthPrompt();
  const { language, t } = useLanguage();
  const { data, favorites, toggleFavorite, addToCart, refreshData, catalogSyncing } = useMarketplace();

  const rawProduct = data.products.find((p) => p.slug === slug);
  const product = canViewProductDetail(rawProduct, user, data.artisans) ? rawProduct : undefined;
  const isPubliclyPublished = product?.status === 'published';
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [qty, setQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const [messageOpen, setMessageOpen] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [messageNotice, setMessageNotice] = useState('');

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');
  const addedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setActiveImageIdx(0);
    setSlideDir(1);
    setQty(1);
    setAddedFeedback(false);
    setMessageOpen(false);
    setMessageText('');
    setMessageNotice('');
    setReviewError('');
    setReviewSuccess('');
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
      addedTimerRef.current = null;
    }
  }, [slug]);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  if (!product && catalogSyncing) {
    return (
      <PublicLayout>
        <PageLoadingSpinner label={t('product.loadingLabel')} />
      </PublicLayout>
    );
  }

  if (!product) {
    return (
      <PublicLayout>
        <div className="max-w-[900px] mx-auto px-4 py-12">
          <EmptyArtisanCategoriesState
            variant="products"
            title={t('product.notFoundTitle')}
            subtitle="Bu mahsulot o‘chirilgan yoki vaqtincha mavjud emas."
            ctaLabel={t('common.backToCatalog')}
            ctaTo="/products"
          />
        </div>
      </PublicLayout>
    );
  }

  const artisan = data.artisans.find((a) => a.id === product.artisanId);
  const artisanPhone = (artisan?.phone ?? '').replace(/[^+\d]/g, '');
  const hasArtisanPhone = /\d/.test(artisanPhone);
  const shop = data.shops.find((s) => s.id === product.shopId);
  const category = data.categories.find((c) => c.id === product.categoryId);
  const reviews = data.reviews.filter((r) => r.productId === product.id && r.isPublished);
  const related = data.products
    .filter((p) => p.id !== product.id && p.status === 'published' && p.categoryId === product.categoryId)
    .slice(0, 3);
  const isFav = favorites.includes(product.id);

  const handleAddToCart = () => {
    if (!isPubliclyPublished) return;
    addToCart(product.id, qty);
    setAddedFeedback(true);
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
    }
    addedTimerRef.current = window.setTimeout(() => {
      setAddedFeedback(false);
      addedTimerRef.current = null;
    }, 2000);
  };

  const handleBuyNow = () => {
    if (!isPubliclyPublished || product.stockQuantity <= 0) return;
    addToCart(product.id, qty);
    if (user) {
      navigate('/checkout');
      return;
    }
    openAuthPrompt({
      title: 'Buyurtmani rasmiylashtirish',
      message: "Buyurtmani rasmiylashtirish uchun tizimga kiring yoki ro'yxatdan o'ting.",
      returnTo: '/checkout',
    });
  };

  const handleFavoriteClick = () => {
    if (user) {
      toggleFavorite(product.id);
      return;
    }
    openAuthPrompt({
      title: "Sevimlilarga qo'shish",
      message: "Mahsulotni sevimlilarga saqlash uchun tizimga kiring yoki ro'yxatdan o'ting.",
      returnTo: location.pathname,
      onSuccess: (signedInUser) => toggleFavorite(product.id, signedInUser.id),
    });
  };

  const handleOpenMessage = () => {
    if (!user) {
      openAuthPrompt({
        title: 'Sotuvchi bilan yozishish',
        message: "Hunarmandga xabar yozish uchun tizimga kiring yoki ro'yxatdan o'ting.",
        returnTo: location.pathname,
      });
      return;
    }
    setMessageOpen((v) => !v);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthPrompt({
        title: 'Sotuvchi bilan yozishish',
        message: "Hunarmandga xabar yozish uchun tizimga kiring yoki ro'yxatdan o'ting.",
        returnTo: location.pathname,
      });
      return;
    }
    if (!messageText.trim() || !artisan) return;
    marketplaceService.sendMessage({
      senderId: user.id,
      senderName: user.fullName,
      customerId: user.id,
      customerName: user.fullName,
      artisanId: artisan.id,
      productId: product.id,
      productName: product.name,
      body: messageText,
    });
    refreshData();
    setMessageText('');
    setMessageNotice(t('product.messageSent'));
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess('');
    if (!user) {
      openAuthPrompt({
        title: t('product.leaveReviewTitle'),
        message: "Mahsulot haqida sharh qoldirish uchun tizimga kiring yoki ro'yxatdan o'ting.",
        returnTo: location.pathname,
      });
      return;
    }
    if (reviewComment.trim().length < 5) {
      setReviewError(t('product.reviewMinError'));
      return;
    }
    try {
      marketplaceService.submitReview({
        productId: product.id,
        customerId: user.id,
        customerName: user.fullName,
        rating: reviewRating,
        comment: reviewComment,
      });
      refreshData();
      setReviewComment('');
      setReviewSuccess(t('product.reviewSuccess'));
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  return (
    <PublicLayout>
      <SeoHead
        title={product.name}
        description={product.description.slice(0, 155)}
        canonicalPath={`/products/${product.slug}`}
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: product.description,
          offers: {
            '@type': 'Offer',
            priceCurrency: 'UZS',
            price: product.priceUzs,
            availability: product.stockQuantity > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          },
        }}
      />

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
        <nav aria-label="Yo'l xaritasi" className="text-xs text-[#525866] dark:text-[#a1a7b3] mb-6 flex items-center gap-2">
          <Link to="/" className="hover:underline">{t('product.breadcrumbHome')}</Link>
          <span>/</span>
          <Link to="/products" className="hover:underline">{t('product.breadcrumbProducts')}</Link>
          {category && (
            <>
              <span>/</span>
              <Link to={`/categories/${category.slug}`} className="hover:underline">{category.name}</Link>
            </>
          )}
          <span>/</span>
          <span className="text-[#14171d] dark:text-[#f4f4f0] truncate">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Gallery */}
          <div className="lg:col-span-7 space-y-3 lg:sticky lg:top-24">
            <div
              tabIndex={0}
              onKeyDown={(e) => {
                if (product.images.length <= 1) return;
                if (e.key === 'ArrowLeft') { setSlideDir(-1); setActiveImageIdx((i) => (i === 0 ? product.images.length - 1 : i - 1)); }
                if (e.key === 'ArrowRight') { setSlideDir(1); setActiveImageIdx((i) => (i === product.images.length - 1 ? 0 : i + 1)); }
              }}
              className="relative aspect-[4/3] rounded-lg overflow-hidden bg-[#f3f2ee] dark:bg-[#1e222a] border border-[#e4e2da] dark:border-[#272c36] focus:outline-none">
              <div
                key={`${activeImageIdx}-${product.images[activeImageIdx] ?? ''}`}
                className={`w-full h-full transition-all duration-300 ease-out motion-reduce:transition-none ${
                  slideDir === 1 ? 'animate-[fadeSlideInRight_280ms_ease-out]' : 'animate-[fadeSlideInLeft_280ms_ease-out]'
                }`}
              >
                <CraftImage
                  src={product.images[activeImageIdx] ?? product.images[0]}
                  alt={product.name}
                  fallbackLabel={product.name}
                  className="w-full h-full object-cover"
                />
              </div>
              {product.images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => { setSlideDir(-1); setActiveImageIdx((i) => (i === 0 ? product.images.length - 1 : i - 1)); }}
                    aria-label={language === 'en' ? 'Previous image' : language === 'ru' ? 'Предыдущее фото' : 'Oldingi rasm'}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 dark:bg-[#171a20]/90 text-[#111318] dark:text-white border border-black/10 dark:border-white/15 flex items-center justify-center shadow transition hover:scale-105"
                  >
                    &lt;
                  </button>
                  <button
                    type="button"
                    onClick={() => { setSlideDir(1); setActiveImageIdx((i) => (i === product.images.length - 1 ? 0 : i + 1)); }}
                    aria-label={language === 'en' ? 'Next image' : language === 'ru' ? 'Следующее фото' : 'Keyingi rasm'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 dark:bg-[#171a20]/90 text-[#111318] dark:text-white border border-black/10 dark:border-white/15 flex items-center justify-center shadow transition hover:scale-105"
                  >
                    &gt;
                  </button>
                  <span className="absolute right-3 bottom-3 px-2.5 py-0.5 rounded-full bg-black/70 text-white text-xs font-mono-tabular">
                    {activeImageIdx + 1}/{product.images.length}
                  </span>
                </>
              )}
            </div>
            {product.images.length > 1 && (
              <div className="flex gap-3">
                {product.images.map((img, i) => (
                  <button
                    key={img + i}
                    type="button"
                    onClick={() => { setSlideDir(i >= activeImageIdx ? 1 : -1); setActiveImageIdx(i); }}
                    aria-label={`${product.name} surat ${i + 1}`}
                    className={`w-24 aspect-[4/3] rounded-md overflow-hidden border ${
                      i === activeImageIdx ? 'border-[#1d4e89]' : 'border-[#e4e2da] dark:border-[#272c36]'
                    }`}
                  >
                    <CraftImage src={img} alt={`${product.name} ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contiguous Purchase Module */}
          <div className="lg:col-span-5 bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] rounded-lg p-6 space-y-5">
            <div>
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
                {category?.name ?? t('product.craftFallback')} · {product.region}
              </p>
              <h1 className="font-display text-3xl font-semibold text-[#14171d] dark:text-[#f4f4f0] mt-1">
                {product.name}
              </h1>
              <div className="mt-3 flex items-center justify-between gap-4">
                <p className="font-mono-tabular text-2xl font-bold text-[#14171d] dark:text-[#f4f4f0]">
                  {formatUZS(product.priceUzs)}
                </p>
                <StatusLabel
                  label={
                    product.stockQuantity > 0
                      ? t('product.inStock', { count: product.stockQuantity })
                      : product.madeToOrder
                      ? t('product.madeToOrder')
                      : t('product.outOfStock')
                  }
                  tone={product.stockQuantity > 0 ? 'success' : product.madeToOrder ? 'warning' : 'danger'}
                />
              </div>
            </div>

            {!isPubliclyPublished && (
              <div className="p-3 rounded-md bg-[#b91c1c]/10 border border-[#b91c1c]/30 text-xs text-[#991b1b] dark:text-[#fca5a5]">
                {t('product.statusBanner', { status: getLocalizedProductStatus(language, product.status) })}
              </div>
            )}

            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] leading-relaxed">{product.description}</p>

            <div className="pt-4 border-t border-[#e4e2da] dark:border-[#272c36] space-y-3">
              <div className="flex items-center gap-3">
                <label htmlFor="pdp-qty" className="text-xs font-medium text-[#525866] dark:text-[#a1a7b3]">
                  {t('product.qtyLabel')}
                </label>
                <input
                  id="pdp-qty"
                  type="number"
                  min={1}
                  max={Math.max(1, product.stockQuantity)}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Math.min(product.stockQuantity || 1, Number(e.target.value) || 1)))}
                  className="w-20 min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] font-mono-tabular text-sm"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={!isPubliclyPublished || product.stockQuantity <= 0}
                  onClick={handleAddToCart}
                  className="flex-1 min-h-11 px-4 py-2.5 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-40 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all active:scale-95 whitespace-nowrap"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{addedFeedback ? t('product.addedToCart') : t('product.addToCart')}</span>
                </button>
                <button
                  type="button"
                  disabled={!isPubliclyPublished || product.stockQuantity <= 0}
                  onClick={handleBuyNow}
                  className="px-4 py-2.5 min-h-11 rounded-md border border-[#1d4e89] text-[#1d4e89] dark:text-[#4b83c9] hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a] disabled:opacity-40 text-sm font-medium whitespace-nowrap transition-all active:scale-95"
                >
                  {t('product.buyNow')}
                </button>
                <button
                  type="button"
                  onClick={handleFavoriteClick}
                  aria-label={isFav ? t('product.removeFavorite') : t('product.addFavorite')}
                  className="w-11 h-11 shrink-0 rounded-md border border-[#e4e2da] dark:border-[#272c36] flex items-center justify-center hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a] transition-all active:scale-95"
                >
                  <Heart className={`w-4 h-4 ${isFav ? 'fill-[#b91c1c] text-[#b91c1c]' : ''}`} />
                </button>
              </div>
            </div>

            <dl className="pt-4 border-t border-[#e4e2da] dark:border-[#272c36] space-y-2 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-[#525866] dark:text-[#a1a7b3]">{t('product.materials')}</dt>
                <dd className="text-right font-medium">{product.materials}</dd>
              </div>
              {product.dimensions && (
                <div className="flex justify-between gap-4">
                  <dt className="text-[#525866] dark:text-[#a1a7b3]">{t('product.dimensions')}</dt>
                  <dd className="text-right font-medium">{product.dimensions}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-[#525866] dark:text-[#a1a7b3]">{t('product.handmadeMethod')}</dt>
                <dd className="text-right font-medium">{product.handmadeNote}</dd>
              </div>
              {product.leadTimeText && (
                <div className="flex justify-between gap-4">
                  <dt className="text-[#525866] dark:text-[#a1a7b3]">{t('product.leadTime')}</dt>
                  <dd className="text-right font-medium">{product.leadTimeText}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-[#525866] dark:text-[#a1a7b3]">{t('product.delivery')}</dt>
                <dd className="text-right font-medium">
                  {product.deliveryOptions && product.deliveryOptions.length > 0
                    ? formatDeliveryOptionsLabel(product.deliveryOptions)
                    : product.shippingInfo}
                </dd>
              </div>
            </dl>

            {artisan && (
              <div className="pt-4 border-t border-[#e4e2da] dark:border-[#272c36] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/artisans/${artisan.username}`}
                      className="text-sm font-semibold text-[#14171d] dark:text-[#f4f4f0] hover:underline"
                    >
                      {shop?.shopName ?? artisan.fullName}
                    </Link>
                    <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
                      {artisan.fullName} · {artisan.district}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleOpenMessage}
                      className="w-full px-3 py-2 min-h-10 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]"
                    >
                      <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                      {t('product.messageArtisan')}
                    </button>
                    {hasArtisanPhone ? (
                      <a
                        href={`tel:${artisanPhone}`}
                        className="w-full px-3 py-2 min-h-10 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]"
                      >
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        {t('product.callArtisan')}
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="w-full px-3 py-2 min-h-10 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap opacity-50 cursor-not-allowed"
                      >
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        {t('product.noPhone')}
                      </button>
                    )}
                  </div>
                </div>

                {messageOpen && (
                  <form onSubmit={handleSendMessage} className="space-y-2 pt-2">
                    <textarea
                      rows={3}
                      required
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      placeholder={t('product.messagePlaceholder')}
                      className="w-full p-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 min-h-10 rounded-md bg-[#1d4e89] text-white text-xs font-medium"
                    >
                      {t('product.sendMessage')}
                    </button>
                    {messageNotice && <p className="text-xs text-[#15803d] dark:text-[#4ade80]">{messageNotice}</p>}
                  </form>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Reviews */}
        <section className="mt-12 pt-8 border-t border-[#e4e2da] dark:border-[#272c36] grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-2xl font-semibold">{t('product.reviewsTitle', { count: reviews.length })}</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">{t('product.noReviews')}</p>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]"
                >
                  <div className="flex items-center justify-between text-xs text-[#525866] dark:text-[#a1a7b3] mb-2">
                    <span className="font-semibold text-[#14171d] dark:text-[#f4f4f0]">{rev.customerName}</span>
                    <span>{formatDateUz(rev.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-1 text-[#9a6b2f] mb-2">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm">{rev.comment}</p>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-5">
            <form
              onSubmit={handleReviewSubmit}
              className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-3"
            >
              <h3 className="text-base font-semibold">{t('product.leaveReviewTitle')}</h3>
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
                {t('product.leaveReviewNote')}
              </p>
              <div>
                <label htmlFor="review-rating" className="block text-xs font-medium mb-1">
                  {t('product.ratingLabel')}
                </label>
                <select
                  id="review-rating"
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                >
                  <option value={5}>{t('product.rating5')}</option>
                  <option value={4}>{t('product.rating4')}</option>
                  <option value={3}>{t('product.rating3')}</option>
                  <option value={2}>{t('product.rating2')}</option>
                  <option value={1}>{t('product.rating1')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="review-comment" className="block text-xs font-medium mb-1">
                  {t('product.commentLabel')}
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder={t('product.commentPlaceholder')}
                  className="w-full p-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
              </div>
              {reviewError && <p className="text-xs text-[#b91c1c] dark:text-[#f87171]">{reviewError}</p>}
              {reviewSuccess && <p className="text-xs text-[#15803d] dark:text-[#4ade80]">{reviewSuccess}</p>}
              <button
                type="submit"
                className="px-4 py-2 min-h-10 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium transition-all active:scale-95"
              >
                {t('product.submitReview')}
              </button>
            </form>
          </div>
        </section>

        {related.length > 0 && (
          <section className="mt-12 pt-8 border-t border-[#e4e2da] dark:border-[#272c36]">
            <h2 className="font-display text-2xl font-semibold mb-6">{t('product.relatedTitle')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 stagger-grid">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </PublicLayout>
  );
}
