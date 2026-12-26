import { useEffect, useRef, useState } from 'react';
import { Loader2, Minus, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { CraftImage } from '../../components/ui/CraftVisuals';
import { GlowingField } from '../../components/ui/GlowingInput';
import { PageLoadingSpinner } from '../../components/ui/LoadingStates';
import { SeoHead } from '../../components/ui/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useAuthPrompt } from '../../context/AuthModalContext';
import { useLanguage } from '../../context/LanguageContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { getLocalizedPaymentMethod } from '../../i18n/translations';
import { marketplaceService } from '../../services/marketplaceService';
import type { DeliveryMethod, Order, PaymentMethod } from '../../types/marketplace';
import type { PaymentSessionResult } from '../../payments/paymentCore';
import { formatUZS, UZBEKISTAN_REGIONS } from '../../utils/format';
import { splitCartByArtisan, validateAndSummarizeCart } from '../../utils/marketplaceLogic';

export function CartPage() {
  const { user } = useAuth();
  const { openAuthPrompt } = useAuthPrompt();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { data, cart, updateCartQuantity, removeFromCart, clearCart } = useMarketplace();
  const summary = validateAndSummarizeCart(cart, data.products);
  const resolvedItems = cart.filter((item) => data.products.some((p) => p.id === item.productId));

  const handleProceedToCheckout = () => {
    if (!summary.valid) return;
    if (user) {
      navigate('/checkout');
      return;
    }
    openAuthPrompt({
      title: 'Buyurtmani rasmiylashtirish',
      message: "Buyurtmani rasmiylashtirish uchun tizimga kiring yoki ro'yxatdan o'ting. Savatingizdagi mahsulotlar saqlab qolinadi.",
      returnTo: '/checkout',
    });
  };

  return (
    <PublicLayout>
      <SeoHead title={t('cart.pageTitle')} canonicalPath="/cart" />
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold mb-6">{t('cart.pageTitle')}</h1>

        {cart.length === 0 ? (
          <div className="p-12 text-center rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
            <p className="text-base font-semibold">{t('cart.emptyTitle')}</p>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
              {t('cart.emptySubtitle')}
            </p>
            <Link to="/products" className="inline-block px-5 py-2.5 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
              {t('cart.browseProducts')}
            </Link>
          </div>
        ) : resolvedItems.length === 0 ? (
          <div className="p-12 text-center rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
            <p className="text-base font-semibold">{t('checkout.notFoundTitle')}</p>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
              {t('checkout.notFoundSubtitle')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={clearCart}
                className="px-5 py-2.5 rounded-md border border-[#b91c1c]/40 text-[#b91c1c] dark:text-[#f87171] hover:bg-[#b91c1c]/10 text-xs font-medium cursor-pointer"
              >
                {t('common.delete')}
              </button>
              <Link to="/products" className="inline-block px-5 py-2.5 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
                {t('cart.browseProducts')}
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-4 stagger-grid">
              {resolvedItems.map((item) => {
                const product = data.products.find((p) => p.id === item.productId);
                if (!product) return null;
                const shop = data.shops.find((s) => s.id === product.shopId);
                return (
                  <div
                    key={item.productId}
                    className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-all duration-200 hover:shadow-sm"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-20 h-16 rounded-md overflow-hidden bg-[#f3f2ee] shrink-0">
                        <CraftImage src={product.images[0]} alt={product.name} className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <Link to={`/products/${product.slug}`} className="text-sm font-semibold hover:underline">
                          {product.name}
                        </Link>
                        <p className="text-xs text-[#525866] dark:text-[#a1a7b3] mt-0.5">
                          {shop?.shopName} · {t('cart.stockLabel', { count: product.stockQuantity })}
                        </p>
                        <p className="font-mono-tabular text-sm font-semibold mt-1">{formatUZS(product.priceUzs)}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <div className="inline-flex items-center border border-[#e4e2da] dark:border-[#272c36] rounded-md">
                        <button
                          type="button"
                          aria-label={`${product.name} -1`}
                          onClick={() => updateCartQuantity(product.id, item.quantity - 1)}
                          className="w-9 h-9 flex items-center justify-center hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a] active:scale-95 transition-transform"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-10 text-center font-mono-tabular text-sm">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`${product.name} +1`}
                          onClick={() => updateCartQuantity(product.id, item.quantity + 1)}
                          className="w-9 h-9 flex items-center justify-center hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a] active:scale-95 transition-transform"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        aria-label={`${product.name} remove`}
                        onClick={() => removeFromCart(product.id)}
                        className="w-9 h-9 rounded-md border border-[#e4e2da] dark:border-[#272c36] flex items-center justify-center text-[#b91c1c] hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a] active:scale-95 transition-transform"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="lg:col-span-4 p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
              <h2 className="text-base font-semibold">{t('cart.summaryTitle')}</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#525866] dark:text-[#a1a7b3]">{t('cart.itemsCount')}</span>
                  <span className="font-mono-tabular">{summary.totalItems} {t('common.pieces')}</span>
                </div>
                <div className="flex justify-between font-semibold text-base pt-2 border-t border-[#e4e2da] dark:border-[#272c36]">
                  <span>{t('cart.total')}</span>
                  <span className="font-mono-tabular">{formatUZS(summary.subtotalUzs)}</span>
                </div>
              </div>
              {!summary.valid && (
                <div className="text-xs text-[#b91c1c] space-y-1">
                  {summary.errors.map((err) => (
                    <p key={err}>{err}</p>
                  ))}
                </div>
              )}
              <button
                type="button"
                disabled={!summary.valid}
                onClick={handleProceedToCheckout}
                className="block w-full text-center py-3 rounded-md text-sm font-medium bg-[#1d4e89] hover:bg-[#153b68] disabled:bg-[#e4e2da] disabled:text-[#525866] disabled:cursor-not-allowed text-white transition-all active:scale-95"
              >
                {t('cart.proceedCheckout')}
              </button>
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}

export function CheckoutPage() {
  const { user } = useAuth();
  const { openAuthPrompt } = useAuthPrompt();
  const { language, t } = useLanguage();
  const { data, cart, catalogSyncing, clearCart, refreshData } = useMarketplace();

  const savedAddress = user ? data.addresses.find((a) => a.userId === user.id && a.isDefault) : undefined;
  const [customerName, setCustomerName] = useState(user?.fullName ?? '');
  const [customerPhone, setCustomerPhone] = useState(savedAddress?.phone ?? user?.phone ?? '');
  const [deliveryRegion, setDeliveryRegion] = useState(savedAddress?.region ?? user?.region ?? 'Toshkent shahri');
  const [deliveryAddress, setDeliveryAddress] = useState(
    savedAddress ? `${savedAddress.district}, ${savedAddress.streetAddress}` : ''
  );
  const [deliveryMethod] = useState<DeliveryMethod>('courier');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('click_sandbox');
  const [customerNote, setCustomerNote] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState<{
    checkoutReference: string;
    createdOrders: Order[];
    paymentSession: PaymentSessionResult;
  } | null>(null);

  const prefilledForUserRef = useRef<string | null>(null);
  const addressPrefilledRef = useRef<boolean>(Boolean(savedAddress));
  const checkoutAttemptKeyRef = useRef<{ signature: string; key: string } | null>(null);

  useEffect(() => {
    if (!user) {
      prefilledForUserRef.current = null;
      addressPrefilledRef.current = false;
      return;
    }
    if (prefilledForUserRef.current !== user.id) {
      prefilledForUserRef.current = user.id;
      setCustomerName((prev) => prev || user.fullName || '');
      setCustomerPhone((prev) => prev || savedAddress?.phone || user.phone || '');
      if (savedAddress) {
        setDeliveryRegion((prev) => prev || savedAddress.region);
      }
    }
    if (savedAddress && !addressPrefilledRef.current) {
      addressPrefilledRef.current = true;
      setDeliveryAddress((prev) => prev || `${savedAddress.district}, ${savedAddress.streetAddress}`);
      setCustomerPhone((prev) => prev || savedAddress.phone || '');
    }
  }, [user, savedAddress]);

  const splitGroups = splitCartByArtisan(
    cart,
    data.products,
    data.shops,
    deliveryMethod,
    data.settings.freeShippingThresholdUzs
  );
  const itemsSubtotal = splitGroups.reduce((sum, g) => sum + g.subtotalUzs, 0);
  const totalShipping = splitGroups.reduce((sum, g) => sum + g.shippingFeeUzs, 0);
  const grandTotal = splitGroups.reduce((sum, g) => sum + g.totalUzs, 0);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');
    if (!user) {
      openAuthPrompt({
        title: 'Buyurtmani rasmiylashtirish',
        message: "Buyurtmani rasmiylashtirish uchun tizimga kiring yoki ro'yxatdan o'ting.",
        returnTo: '/checkout',
      });
      return;
    }
    if (!customerName.trim() || !customerPhone.trim() || !deliveryAddress.trim()) {
      setError(t('checkout.fillAllError'));
      return;
    }
    setIsSubmitting(true);
    try {
      const cartSig = `${user.id}:${paymentMethod}:${deliveryMethod}:${cart
        .map((c) => `${c.productId}x${c.quantity}`)
        .sort()
        .join(',')}`;
      if (!checkoutAttemptKeyRef.current || checkoutAttemptKeyRef.current.signature !== cartSig) {
        checkoutAttemptKeyRef.current = {
          signature: cartSig,
          key: `checkout-${user.id}-${crypto.randomUUID()}`,
        };
      }
      const result = await marketplaceService.placeMultiArtisanCheckout({
        customerId: user.id,
        customerName,
        customerPhone,
        deliveryRegion,
        deliveryAddress,
        deliveryMethod,
        paymentMethod,
        customerNote,
        cartItems: cart,
        idempotencyKey: checkoutAttemptKeyRef.current.key,
      });
      checkoutAttemptKeyRef.current = null;
      clearCart();
      refreshData();
      setCompletedReceipt(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Buyurtmani rasmiylashtirishda xatolik');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (completedReceipt) {
    return (
      <PublicLayout>
        <SeoHead title="Buyurtma tasdiqlandi" />
        <div className="max-w-[760px] mx-auto px-4 py-12">
          <div className="p-6 sm:p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-5">
            <p className="text-xs font-mono-tabular text-[#15803d] dark:text-[#4ade80]">
              {completedReceipt.checkoutReference}
            </p>
            <h1 className="font-display text-3xl font-semibold">{t('checkout.confirmedTitle')}</h1>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
              {t('checkout.confirmedSubtitle')}
            </p>

            <div className="space-y-3">
              {completedReceipt.createdOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-mono-tabular text-sm font-semibold">{ord.orderNumber}</p>
                    <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
                      {ord.shopName || 'Hunarmand ustaxonasi'} · {getLocalizedPaymentMethod(language, ord.paymentMethod ?? 'cash_on_delivery')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono-tabular text-sm font-semibold">{formatUZS(ord.totalUzs)}</p>
                    <Link to={`/account/orders/${ord.id}`} className="text-xs text-[#1d4e89] hover:underline">
                      {t('checkout.trackOrder')}
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {completedReceipt.paymentSession.paymentUrl ? (
              <div className="p-4 rounded-md bg-[#eff6ff] dark:bg-[#142235] border border-[#1d4e89]/30 space-y-3">
                <p className="text-xs font-semibold text-[#1d4e89] dark:text-[#93c5fd]">
                  {t('checkout.paymentSessionTitle')}
                </p>
                <a
                  href={completedReceipt.paymentSession.paymentUrl}
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium transition-colors"
                >
                  {t('checkout.paymentRedirectButton')}
                </a>
              </div>
            ) : completedReceipt.paymentSession.mode === 'sandbox' ||
              completedReceipt.paymentSession.mode === 'unconfigured' ? (
              <div className="p-4 rounded-md bg-amber-50/80 dark:bg-amber-500/10 border border-amber-500/30 space-y-1">
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                  {t('checkout.paymentSessionTitle')} ({completedReceipt.paymentSession.provider.toUpperCase()} · {completedReceipt.paymentSession.mode})
                </p>
                <p className="text-xs text-amber-900/80 dark:text-amber-200/80">
                  {t('checkout.paymentPendingPreview')}
                </p>
              </div>
            ) : null}

            <div className="flex gap-3 pt-2">
              <Link to="/account/orders" className="px-5 py-2.5 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
                {t('checkout.goOrders')}
              </Link>
              <Link to="/products" className="px-5 py-2.5 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium">
                {t('checkout.continueShopping')}
              </Link>
            </div>
          </div>
        </div>
      </PublicLayout>
    );
  }

  if (cart.length === 0) {
    return (
      <PublicLayout>
        <SeoHead title={t('checkout.pageTitle')} canonicalPath="/checkout" />
        <div className="max-w-[760px] mx-auto px-4 py-12">
          <div className="p-8 sm:p-10 text-center rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold">{t('checkout.emptyTitle')}</h1>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] max-w-md mx-auto">
              {t('checkout.emptySubtitle')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link to="/products" className="px-5 py-2.5 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium">
                {t('cart.browseProducts')}
              </Link>
              <Link to="/cart" className="px-5 py-2.5 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium">
                {t('checkout.backToCart')}
              </Link>
            </div>
          </div>
        </div>
      </PublicLayout>
    );
  }

  if (splitGroups.length === 0 && catalogSyncing) {
    return (
      <PublicLayout>
        <SeoHead title={t('checkout.pageTitle')} canonicalPath="/checkout" />
        <PageLoadingSpinner label={t('checkout.loadingCart')} />
      </PublicLayout>
    );
  }

  if (splitGroups.length === 0) {
    return (
      <PublicLayout>
        <SeoHead title={t('checkout.pageTitle')} canonicalPath="/checkout" />
        <div className="max-w-[760px] mx-auto px-4 py-12">
          <div className="p-8 text-center rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
            <h1 className="font-display text-2xl font-semibold">{t('checkout.notFoundTitle')}</h1>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
              {t('checkout.notFoundSubtitle')}
            </p>
            <Link to="/cart" className="inline-block px-5 py-2.5 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
              {t('checkout.backToCart')}
            </Link>
          </div>
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <SeoHead title={t('checkout.pageTitle')} canonicalPath="/checkout" />
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-10">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold mb-6">{t('checkout.pageTitle')}</h1>

        {!user && (
          <div className="p-4 mb-6 rounded-md bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm">{t('checkout.authNotice')}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  openAuthPrompt({
                    title: t('checkout.pageTitle'),
                    message: t('checkout.authNotice'),
                    returnTo: '/checkout',
                    defaultTab: 'login',
                  })
                }
                className="px-4 py-2 rounded-md bg-[#1d4e89] text-white text-xs font-medium whitespace-nowrap"
              >
                {t('checkout.signIn')}
              </button>
              <button
                type="button"
                onClick={() =>
                  openAuthPrompt({
                    title: t('checkout.register'),
                    message: t('checkout.authNotice'),
                    returnTo: '/checkout',
                    defaultTab: 'register',
                  })
                }
                className="px-4 py-2 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium whitespace-nowrap"
              >
                {t('checkout.register')}
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
              <h2 className="text-base font-semibold">{t('checkout.step1Title')}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="chk-name" className="block text-xs font-medium mb-1">{t('checkout.fullName')}</label>
                  <GlowingField>
                    <input id="chk-name" required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
                  </GlowingField>
                </div>
                <div>
                  <label htmlFor="chk-phone" className="block text-xs font-medium mb-1">{t('checkout.phone')}</label>
                  <GlowingField>
                    <input id="chk-phone" required value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
                  </GlowingField>
                </div>
              </div>
              <div>
                <label htmlFor="chk-region" className="block text-xs font-medium mb-1">{t('checkout.region')}</label>
                <GlowingField>
                  <select id="chk-region" value={deliveryRegion} onChange={(e) => setDeliveryRegion(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm">
                    {UZBEKISTAN_REGIONS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </GlowingField>
              </div>
              <div>
                <label htmlFor="chk-addr" className="block text-xs font-medium mb-1">{t('checkout.address')}</label>
                <GlowingField>
                  <input id="chk-addr" required value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} placeholder={t('checkout.addressPlaceholder')} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
                </GlowingField>
              </div>
              <div>
                <label htmlFor="chk-note" className="block text-xs font-medium mb-1">{t('checkout.noteLabel')}</label>
                <GlowingField>
                  <textarea id="chk-note" rows={2} value={customerNote} onChange={(e) => setCustomerNote(e.target.value)} className="w-full p-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
                </GlowingField>
              </div>
            </div>

          </div>

          <div className="lg:col-span-5 p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-5">
            <h2 className="text-base font-semibold">{t('checkout.orderSummaryTitle', { count: splitGroups.length })}</h2>
            <div className="space-y-4">
              {splitGroups.map((group) => (
                <div key={group.artisanId} className="pb-4 border-b border-[#e4e2da] dark:border-[#272c36] space-y-2 text-xs">
                  <p className="font-semibold text-sm">{group.shopName}</p>
                  {group.items.map((item) => (
                    <div key={item.product.id} className="flex justify-between gap-3 text-[#525866] dark:text-[#a1a7b3]">
                      <span>{item.product.name} × {item.quantity}</span>
                      <span className="font-mono-tabular whitespace-nowrap shrink-0">{formatUZS(item.lineTotalUzs)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between text-[#525866] dark:text-[#a1a7b3]">
                    <span>{t('checkout.delivery')}</span>
                    <span className="font-mono-tabular">{group.shippingFeeUzs === 0 ? t('common.free') : formatUZS(group.shippingFeeUzs)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-xs text-[#525866] dark:text-[#a1a7b3]">
              <div className="flex justify-between">
                <span>{t('checkout.itemsPrice')}</span>
                <span className="font-mono-tabular">{formatUZS(itemsSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>{t('checkout.delivery')}</span>
                <span className="font-mono-tabular">{totalShipping === 0 ? t('common.free') : formatUZS(totalShipping)}</span>
              </div>
            </div>

            <div className="flex justify-between items-center text-base font-semibold pt-2 border-t border-[#e4e2da] dark:border-[#272c36]">
              <span>{t('checkout.grandTotal')}</span>
              <span data-testid="checkout-grand-total" className="font-mono-tabular">{formatUZS(grandTotal)}</span>
            </div>

            {error && <p className="text-xs text-[#b91c1c] dark:text-[#f87171]">{error}</p>}

            <div className="space-y-2">
              <p className="text-xs font-medium text-[#525866] dark:text-[#a1a7b3]">
                {language === 'en' ? 'Payment method' : language === 'ru' ? 'Способ оплаты' : "To'lov usuli"}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(
                  [
                    {
                      id: 'click_sandbox',
                      label: 'Click',
                      hint: language === 'en' ? 'Card / Click Pass' : language === 'ru' ? 'Карта / Click Pass' : 'Karta / Click Pass',
                    },
                    {
                      id: 'payme_sandbox',
                      label: 'Payme',
                      hint: language === 'en' ? 'Card payment' : language === 'ru' ? 'Оплата картой' : 'Karta orqali',
                    },
                    {
                      id: 'uzum_sandbox',
                      label: 'Uzum',
                      hint: language === 'en' ? 'Uzum Bank / Installment' : language === 'ru' ? 'Uzum Bank / Рассрочка' : 'Uzum Bank / Nasiya',
                    },
                    {
                      id: 'cash_on_delivery',
                      label: getLocalizedPaymentMethod(language, 'cash_on_delivery'),
                      hint: language === 'en' ? 'Pay courier' : language === 'ru' ? 'Наличными курьеру' : 'Kuryerga topshirish',
                    },
                  ] as Array<{ id: PaymentMethod; label: string; hint: string }>
                ).map((opt) => {
                  const active = paymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentMethod(opt.id)}
                      aria-pressed={active}
                      className={`w-full min-h-[56px] px-3.5 py-2.5 rounded-lg border text-left transition flex items-center justify-between gap-3 ${
                        active
                          ? 'bg-[#1d4e89]/25 border-[#3b82f6] text-white ring-1 ring-[#3b82f6]/50'
                          : 'bg-white dark:bg-[#141820] text-[#111318] dark:text-[#d4d8e1] border-[#e4e2da] dark:border-[#272c36] hover:border-[#3b82f6]/70 dark:hover:bg-[#1a1f29]'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-medium leading-snug truncate">
                          {opt.label}
                        </span>
                        <span className="block text-[11px] text-[#6b7280] dark:text-[#8d95a5] leading-tight truncate">
                          {opt.hint}
                        </span>
                      </span>
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          active ? 'bg-[#60a5fa]' : 'border border-[#9ca3af] dark:border-[#525a6a]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || cart.length === 0 || splitGroups.length === 0}
              className="w-full min-h-11 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-40 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{isSubmitting ? t('checkout.submitting') : t('checkout.confirmButton')}</span>
            </button>
          </div>
        </form>
      </div>
    </PublicLayout>
  );
}
