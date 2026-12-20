import { useEffect, useRef, useState } from 'react';
import { Check, Heart, ShoppingBag } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useAuthPrompt } from '../../context/AuthModalContext';
import { useLanguage } from '../../context/LanguageContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import type { Product } from '../../types/marketplace';
import { formatUZS } from '../../utils/format';
import { CraftImage } from './CraftVisuals';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { data, favorites, toggleFavorite, addToCart } = useMarketplace();
  const { user } = useAuth();
  const { openAuthPrompt } = useAuthPrompt();
  const { t } = useLanguage();
  const location = useLocation();
  const artisan = data.artisans.find((a) => a.id === product.artisanId);
  const category = data.categories.find((c) => c.id === product.categoryId);
  const isFav = favorites.includes(product.id);
  const [justAdded, setJustAdded] = useState(false);
  const addedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const handleAddToCart = () => {
    addToCart(product.id, 1);
    setJustAdded(true);
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
    }
    addedTimerRef.current = window.setTimeout(() => {
      setJustAdded(false);
      addedTimerRef.current = null;
    }, 1200);
  };

  const handleFavoriteClick = () => {
    if (user) {
      toggleFavorite(product.id);
      return;
    }
    openAuthPrompt({
      title: "Sevimlilarga qo'shish",
      message: "Mahsulotni sevimlilarga saqlash uchun tizimga kiring yoki ro'yxatdan o'ting.",
      returnTo: `${location.pathname}${location.search}`,
      onSuccess: (signedInUser) => toggleFavorite(product.id, signedInUser.id),
    });
  };

  return (
    <article className="group flex flex-col bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] rounded-lg overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-md hover:border-[#d4d0c5] dark:hover:border-[#343b49]">
      <div className="relative aspect-[4/3] bg-[#f3f2ee] dark:bg-[#1e222a] overflow-hidden">
        <Link to={`/products/${product.slug}`} className="block w-full h-full">
          <CraftImage
            src={product.images[0]}
            alt={t('product.imageAlt', {
              name: product.name,
              category: category?.name ?? t('product.craftFallback'),
              region: product.region,
            })}
            fallbackLabel={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
        </Link>
        <button
          type="button"
          onClick={handleFavoriteClick}
          aria-label={
            isFav
              ? `${product.name} — ${t('product.removeFavorite')}`
              : `${product.name} — ${t('product.addFavorite')}`
          }
          className="absolute top-3 right-3 w-10 h-10 rounded-md bg-white/90 dark:bg-[#171a20]/90 border border-[#e4e2da] dark:border-[#272c36] flex items-center justify-center text-[#14171d] dark:text-[#f4f4f0] hover:text-[#1d4e89] transition-all active:scale-95"
        >
          <Heart className={`w-4 h-4 ${isFav ? 'fill-[#b91c1c] text-[#b91c1c]' : ''}`} />
        </button>
      </div>

      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          <p className="text-xs text-[#525866] dark:text-[#a1a7b3] mb-1.5 truncate">
            {category?.name ?? t('product.craftFallback')} · {product.region.replace(' viloyati', '')}
          </p>
          <h3 className="text-base font-semibold text-[#14171d] dark:text-[#f4f4f0] leading-snug line-clamp-2">
            <Link to={`/products/${product.slug}`} className="hover:text-[#1d4e89] dark:hover:text-[#4b83c9] transition-colors">
              {product.name}
            </Link>
          </h3>
          {artisan && (
            <p className="text-xs text-[#525866] dark:text-[#a1a7b3] mt-1 truncate">
              {t('product.masterLabel')}: {artisan.fullName}
            </p>
          )}
        </div>

        <div className="pt-3 border-t border-[#e4e2da] dark:border-[#272c36] flex items-center justify-between gap-2">
          <div>
            <p className="font-mono-tabular text-[15px] font-semibold text-[#14171d] dark:text-[#f4f4f0]">
              {formatUZS(product.priceUzs)}
            </p>
            <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
              {product.stockQuantity > 0
                ? t('product.inStock', { count: product.stockQuantity })
                : t('product.outOfStock')}
            </p>
          </div>

          <button
            type="button"
            disabled={product.stockQuantity <= 0}
            onClick={handleAddToCart}
            aria-label={`${product.name} — ${t('product.addToCart')}`}
            className={`px-3.5 py-2 min-h-10 rounded-md disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all active:scale-95 ${
              justAdded
                ? 'bg-[#15803d] hover:bg-[#15803d]'
                : 'bg-[#1d4e89] hover:bg-[#153b68]'
            }`}
          >
            {justAdded ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
            <span>{justAdded ? t('product.addedShort') : t('product.addToCartShort')}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
