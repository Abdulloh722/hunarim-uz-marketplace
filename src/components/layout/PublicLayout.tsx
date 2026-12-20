import { useState, type ReactNode } from 'react';
import { Menu, Moon, PlusCircle, Search, ShoppingBag, Sun, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useAuthPrompt } from '../../context/AuthModalContext';
import { useLanguage } from '../../context/LanguageContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { marketplaceService } from '../../services/marketplaceService';
import { isVerifiedAdmin } from '../../utils/marketplaceLogic';
import { GlowingField } from '../ui/GlowingInput';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';

export function PublicLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { openAuthPrompt } = useAuthPrompt();
  const { t } = useLanguage();
  const { cart, theme, toggleTheme } = useMarketplace();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMessage, setNewsletterMessage] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterError('');
    setNewsletterMessage('');
    try {
      marketplaceService.subscribeNewsletter(newsletterEmail);
      setNewsletterMessage(t('footer.subscribedOk'));
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterError(err instanceof Error ? err.message : t('footer.invalidEmail'));
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const dashboardPath = isVerifiedAdmin(user)
    ? '/admin'
    : user?.role === 'artisan'
    ? '/artisan'
    : '/account';

  const handlePostListingClick = () => {
    setMobileMenuOpen(false);
    if (!user) {
      openAuthPrompt({
        title: t('nav.postListing'),
        message: "Hunarmand sifatida mahsulotingizni joylashtirish uchun tizimga kiring yoki ro'yxatdan o'ting.",
        defaultTab: 'register',
        returnTo: '/dashboard/listings/new',
      });
      return;
    }
    navigate('/dashboard/listings/new');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/products');
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6] dark:bg-[#101216] text-[#14171d] dark:text-[#f4f4f0]">
      <header className="sticky top-0 z-40 bg-[#faf9f6]/95 dark:bg-[#101216]/95 backdrop-blur border-b border-[#e4e2da] dark:border-[#272c36]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 lg:gap-5">
          <Link
            to="/"
            className="font-display text-2xl font-bold tracking-tight text-[#14171d] dark:text-[#f4f4f0] whitespace-nowrap shrink-0"
          >
            Hunarim.uz
          </Link>

          <nav aria-label={t('nav.mainAria')} className="hidden lg:flex items-center gap-4 text-sm font-medium text-[#525866] dark:text-[#a1a7b3]">
            <Link to="/products" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0] transition-colors whitespace-nowrap shrink-0">
              {t('nav.products')}
            </Link>
            <Link to="/artisans" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0] transition-colors whitespace-nowrap shrink-0">
              {t('nav.artisans')}
            </Link>
            <Link to="/categories" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0] transition-colors whitespace-nowrap shrink-0">
              {t('nav.categories')}
            </Link>
            <Link to="/featured" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0] transition-colors whitespace-nowrap shrink-0">
              {t('nav.featured')}
            </Link>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:inline-flex shrink-0">
              <LanguageSwitcher compact />
            </div>

            <button
              type="button"
              onClick={handlePostListingClick}
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 min-h-10 rounded-md border border-[#1d4e89] text-[#1d4e89] dark:border-amber-400/50 dark:text-amber-300 hover:bg-[#eef4fb] dark:hover:bg-amber-400/10 text-xs font-semibold transition-all active:scale-95 whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span>{t('nav.postListing')}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? t('nav.themeToLight') : t('nav.themeToDark')}
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-[#525866] dark:text-[#a1a7b3] hover:text-[#14171d] dark:hover:text-[#f4f4f0] transition-all active:scale-95 shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              to="/cart"
              aria-label={t('nav.cartAria', { count: cartCount })}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-9 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium text-[#14171d] dark:text-[#f4f4f0] hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a] transition-all active:scale-95 whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="font-mono-tabular">{t('nav.cart')} ({cartCount})</span>
            </Link>

            <Link
              to={user ? dashboardPath : '/login'}
              className="hidden sm:inline-flex items-center px-3.5 py-2 min-h-9 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium transition-all active:scale-95 whitespace-nowrap shrink-0"
            >
              {user ? t('nav.account') : t('nav.login')}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#e4e2da] dark:border-[#272c36] transition-transform active:scale-95 shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#e4e2da] dark:border-[#272c36] bg-[#faf9f6] dark:bg-[#101216] px-4 py-4 space-y-4 mobile-menu-enter">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#525866] dark:text-[#a1a7b3]">{t('nav.language')}</span>
              <div className="flex items-center gap-2">
                <LanguageSwitcher />
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'dark' ? t('nav.themeToLight') : t('nav.themeToDark')}
                  className="sm:hidden inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-[#525866] dark:text-[#a1a7b3]"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <form onSubmit={handleSearch} className="flex gap-2">
              <label htmlFor="mobile-search-input" className="sr-only">
                {t('nav.searchPlaceholder')}
              </label>
              <GlowingField className="flex-1">
                <input
                  id="mobile-search-input"
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t('nav.searchPlaceholder')}
                  className="w-full min-h-11 px-3 rounded-md bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] text-sm"
                />
              </GlowingField>
              <button
                type="submit"
                aria-label={t('common.search')}
                className="px-4 min-h-11 rounded-md bg-[#1d4e89] text-white text-sm font-medium"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>
            <nav className="grid grid-cols-2 gap-2 text-sm font-medium">
              <Link to="/products" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-3 rounded-md hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]">
                {t('nav.products')}
              </Link>
              <Link to="/artisans" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-3 rounded-md hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]">
                {t('nav.artisans')}
              </Link>
              <Link to="/categories" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-3 rounded-md hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]">
                {t('nav.categories')}
              </Link>
              <Link to="/featured" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-3 rounded-md hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]">
                {t('nav.featured')}
              </Link>
              <button
                type="button"
                onClick={handlePostListingClick}
                className="py-2.5 px-3 rounded-md border border-[#1d4e89] text-[#1d4e89] dark:text-[#7db3f5] font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <PlusCircle className="w-4 h-4 shrink-0" />
                <span>{t('nav.postListing')}</span>
              </button>
              <Link to={user ? dashboardPath : '/login'} onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-3 rounded-md bg-[#1d4e89] text-white text-center">
                {user ? t('nav.account') : t('nav.login')}
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main key={location.pathname} className="flex-1 page-enter">{children}</main>

      <footer className="border-t border-[#e4e2da] dark:border-[#272c36] bg-[#f3f2ee] dark:bg-[#171a20] mt-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <p className="font-display text-2xl font-bold text-[#14171d] dark:text-[#f4f4f0]">Hunarim.uz</p>
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-3 leading-relaxed">
              {t('footer.description')}
            </p>
            <form onSubmit={handleNewsletterSubmit} className="mt-4 space-y-2">
              <label htmlFor="footer-newsletter" className="block text-xs font-semibold text-[#14171d] dark:text-[#f4f4f0]">
                {t('footer.newsletterLabel')}
              </label>
              <div className="flex gap-2">
                <GlowingField className="flex-1 min-w-0">
                  <input
                    id="footer-newsletter"
                    type="email"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder={t('footer.newsletterPlaceholder')}
                    className="w-full min-w-0 min-h-9 px-3 rounded-md bg-white dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-xs"
                  />
                </GlowingField>
                <button
                  type="submit"
                  className="px-3 py-1.5 min-h-9 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium whitespace-nowrap"
                >
                  {t('footer.subscribe')}
                </button>
              </div>
              {newsletterError && <p className="text-xs text-[#b91c1c] dark:text-[#f87171]">{newsletterError}</p>}
              {newsletterMessage && <p className="text-xs text-[#15803d] dark:text-[#4ade80]">{newsletterMessage}</p>}
            </form>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#14171d] dark:text-[#f4f4f0] mb-3">{t('footer.marketplaceHeading')}</h3>
            <ul className="space-y-2 text-sm text-[#525866] dark:text-[#a1a7b3]">
              <li><Link to="/products" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.allProducts')}</Link></li>
              <li><Link to="/categories" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('nav.categories')}</Link></li>
              <li><Link to="/artisans" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.artisansDir')}</Link></li>
              <li><Link to="/featured" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.featuredItems')}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#14171d] dark:text-[#f4f4f0] mb-3">{t('footer.guidesHeading')}</h3>
            <ul className="space-y-2 text-sm text-[#525866] dark:text-[#a1a7b3]">
              <li><Link to="/how-it-works" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.howItWorks')}</Link></li>
              <li><Link to="/seller-guide" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.sellerGuide')}</Link></li>
              <li><Link to="/buyer-guide" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.buyerGuide')}</Link></li>
              <li><Link to="/shipping" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.shipping')}</Link></li>
              <li><Link to="/faq" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.faq')}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#14171d] dark:text-[#f4f4f0] mb-3">{t('footer.companyHeading')}</h3>
            <ul className="space-y-2 text-sm text-[#525866] dark:text-[#a1a7b3]">
              <li><Link to="/about" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.about')}</Link></li>
              <li><Link to="/contact" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.contact')}</Link></li>
              <li><Link to="/help" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.helpCenter')}</Link></li>
              <li><Link to="/report" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.reportIssue')}</Link></li>
              <li><Link to="/terms" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.terms')}</Link></li>
              <li><Link to="/privacy" className="hover:text-[#14171d] dark:hover:text-[#f4f4f0]">{t('footer.privacy')}</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#e4e2da] dark:border-[#272c36]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#525866] dark:text-[#a1a7b3]">
            <p>{t('footer.copyright', { year: new Date().getFullYear() })}</p>
            <p>{t('footer.tagline')}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
