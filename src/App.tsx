import { lazy, Suspense } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthPromptModal } from './components/auth/AuthPromptModal';
import { AccessDeniedView } from './components/ui/AccessDeniedView';
import { NetworkStatusBanner } from './components/ui/NetworkStatusBanner';
import { PageLoader } from './components/ui/PageLoader';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthModalProvider } from './context/AuthModalContext';
import { LanguageProvider } from './context/LanguageContext';
import { MarketplaceProvider } from './context/MarketplaceContext';
import { ToastProvider } from './context/ToastContext';
import { HomePage } from './pages/public/HomePage';
import { canUserAccessRoute, isVerifiedAdmin } from './utils/marketplaceLogic';

// Route-level code splitting for leaner initial bundle & smooth Suspense transitions
const ProductsPage = lazy(() =>
  import('./pages/public/ProductsPage').then((m) => ({ default: m.ProductsPage }))
);
const ProductDetailPage = lazy(() =>
  import('./pages/public/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const CategoriesPage = lazy(() =>
  import('./pages/public/CategoriesAndArtisansPages').then((m) => ({ default: m.CategoriesPage }))
);
const CategoryProductsPage = lazy(() =>
  import('./pages/public/CategoriesAndArtisansPages').then((m) => ({ default: m.CategoryProductsPage }))
);
const ArtisansPage = lazy(() =>
  import('./pages/public/CategoriesAndArtisansPages').then((m) => ({ default: m.ArtisansPage }))
);
const ArtisanShopPage = lazy(() =>
  import('./pages/public/CategoriesAndArtisansPages').then((m) => ({ default: m.ArtisanShopPage }))
);
const FeaturedPage = lazy(() =>
  import('./pages/public/CategoriesAndArtisansPages').then((m) => ({ default: m.FeaturedPage }))
);
const SearchPage = lazy(() =>
  import('./pages/public/CategoriesAndArtisansPages').then((m) => ({ default: m.SearchPage }))
);

const CartPage = lazy(() =>
  import('./pages/shopping/CartAndCheckoutPages').then((m) => ({ default: m.CartPage }))
);
const CheckoutPage = lazy(() =>
  import('./pages/shopping/CartAndCheckoutPages').then((m) => ({ default: m.CheckoutPage }))
);

const loadInfo = () => import('./pages/public/InfoPages');
const AboutPage = lazy(() => loadInfo().then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => loadInfo().then((m) => ({ default: m.ContactPage })));
const FaqPage = lazy(() => loadInfo().then((m) => ({ default: m.FaqPage })));
const HelpPage = lazy(() => loadInfo().then((m) => ({ default: m.HelpPage })));
const HowItWorksPage = lazy(() => loadInfo().then((m) => ({ default: m.HowItWorksPage })));
const TermsPage = lazy(() => loadInfo().then((m) => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() => loadInfo().then((m) => ({ default: m.PrivacyPage })));
const SellerGuidePage = lazy(() => loadInfo().then((m) => ({ default: m.SellerGuidePage })));
const BuyerGuidePage = lazy(() => loadInfo().then((m) => ({ default: m.BuyerGuidePage })));
const ReportPage = lazy(() => loadInfo().then((m) => ({ default: m.ReportPage })));
const NotFoundPage = lazy(() => loadInfo().then((m) => ({ default: m.NotFoundPage })));

const loadAuth = () => import('./pages/auth/AuthPages');
const RegisterPage = lazy(() => loadAuth().then((m) => ({ default: m.RegisterPage })));
const LoginPage = lazy(() => loadAuth().then((m) => ({ default: m.LoginPage })));
const ForgotPasswordPage = lazy(() => loadAuth().then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => loadAuth().then((m) => ({ default: m.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => loadAuth().then((m) => ({ default: m.VerifyEmailPage })));
const AuthCallbackPage = lazy(() => loadAuth().then((m) => ({ default: m.AuthCallbackPage })));

const loadCustomer = () => import('./pages/customer/CustomerDashboardPages');
const CustomerOverviewPage = lazy(() => loadCustomer().then((m) => ({ default: m.CustomerOverviewPage })));
const CustomerProfileAndSettingsPage = lazy(() =>
  loadCustomer().then((m) => ({ default: m.CustomerProfileAndSettingsPage }))
);
const CustomerOrdersPage = lazy(() => loadCustomer().then((m) => ({ default: m.CustomerOrdersPage })));
const CustomerOrderDetailPage = lazy(() =>
  loadCustomer().then((m) => ({ default: m.CustomerOrderDetailPage }))
);
const CustomerFavoritesPage = lazy(() => loadCustomer().then((m) => ({ default: m.CustomerFavoritesPage })));
const CustomerAddressesPage = lazy(() => loadCustomer().then((m) => ({ default: m.CustomerAddressesPage })));
const CustomerMessagesPage = lazy(() => loadCustomer().then((m) => ({ default: m.CustomerMessagesPage })));
const CustomerNotificationsPage = lazy(() =>
  loadCustomer().then((m) => ({ default: m.CustomerNotificationsPage }))
);
const CustomerReviewsPage = lazy(() => loadCustomer().then((m) => ({ default: m.CustomerReviewsPage })));

const loadArtisan = () => import('./pages/artisan/ArtisanDashboardPages');
const ArtisanOverviewPage = lazy(() => loadArtisan().then((m) => ({ default: m.ArtisanOverviewPage })));
const ArtisanOnboardingPage = lazy(() => loadArtisan().then((m) => ({ default: m.ArtisanOnboardingPage })));
const ArtisanVerificationPage = lazy(() => loadArtisan().then((m) => ({ default: m.ArtisanVerificationPage })));
const ArtisanShopManagePage = lazy(() => loadArtisan().then((m) => ({ default: m.ArtisanShopManagePage })));
const ArtisanProductsPage = lazy(() => loadArtisan().then((m) => ({ default: m.ArtisanProductsPage })));
const ArtisanProductFormPage = lazy(() => loadArtisan().then((m) => ({ default: m.ArtisanProductFormPage })));
const ArtisanProductDetailPage = lazy(() => loadArtisan().then((m) => ({ default: m.ArtisanProductDetailPage })));
const ArtisanOrdersPage = lazy(() => loadArtisan().then((m) => ({ default: m.ArtisanOrdersPage })));
const ArtisanOrderDetailPage = lazy(() => loadArtisan().then((m) => ({ default: m.ArtisanOrderDetailPage })));
const ArtisanMessagesPage = lazy(() => loadArtisan().then((m) => ({ default: m.ArtisanMessagesPage })));
const ArtisanReviewsAndAnalyticsPage = lazy(() =>
  loadArtisan().then((m) => ({ default: m.ArtisanReviewsAndAnalyticsPage }))
);

const loadAdmin = () => import('./pages/admin/AdminDashboardPages');
const AdminOverviewPage = lazy(() => loadAdmin().then((m) => ({ default: m.AdminOverviewPage })));
const AdminUsersAndArtisansPage = lazy(() =>
  loadAdmin().then((m) => ({ default: m.AdminUsersAndArtisansPage }))
);
const AdminVerificationsPage = lazy(() => loadAdmin().then((m) => ({ default: m.AdminVerificationsPage })));
const AdminProductsAndFeaturedPage = lazy(() =>
  loadAdmin().then((m) => ({ default: m.AdminProductsAndFeaturedPage }))
);
const AdminCategoriesPage = lazy(() => loadAdmin().then((m) => ({ default: m.AdminCategoriesPage })));
const AdminOrdersAndPaymentsPage = lazy(() =>
  loadAdmin().then((m) => ({ default: m.AdminOrdersAndPaymentsPage }))
);
const AdminReportsAndSupportPage = lazy(() =>
  loadAdmin().then((m) => ({ default: m.AdminReportsAndSupportPage }))
);
const AdminAuditAndSettingsPage = lazy(() =>
  loadAdmin().then((m) => ({ default: m.AdminAuditAndSettingsPage }))
);

const queryClient = new QueryClient();

function AppHydrationOverlay() {
  const { loading } = useAuth();
  return <PageLoader overlay active={loading} maxDurationMs={6000} />;
}

function ProtectedRoute({
  requiredRole,
  children,
}: {
  requiredRole: 'customer' | 'artisan' | 'admin';
  children: React.ReactNode;
}) {
  const { user, role, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return <PageLoader fullScreen />;
  }
  if (!user) {
    if (requiredRole === 'admin') {
      return <Navigate to="/login" replace />;
    }
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />;
  }
  if (requiredRole === 'admin' && !isVerifiedAdmin(user)) {
    return <AccessDeniedView />;
  }
  if (!canUserAccessRoute(role, requiredRole)) {
    return <Navigate to={role === 'artisan' ? '/artisan' : '/account'} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthProvider>
          <MarketplaceProvider>
            <ToastProvider>
              <BrowserRouter>
                <AuthModalProvider>
                  <AppHydrationOverlay />
                  <NetworkStatusBanner />
                  <AuthPromptModal />
                  <Suspense fallback={<PageLoader overlay maxDurationMs={8000} />}>
                    <Routes>
                      {/* Public Marketplace Routes */}
                      <Route path="/" element={<HomePage />} />
                      <Route path="/products" element={<ProductsPage />} />
                      <Route path="/products/:slug" element={<ProductDetailPage />} />
                      <Route path="/categories" element={<CategoriesPage />} />
                      <Route path="/categories/:slug" element={<CategoryProductsPage />} />
                      <Route path="/artisans" element={<ArtisansPage />} />
                      <Route path="/artisans/:username" element={<ArtisanShopPage />} />
                      <Route path="/featured" element={<FeaturedPage />} />
                      <Route path="/search" element={<SearchPage />} />
                      <Route path="/about" element={<AboutPage />} />
                      <Route path="/contact" element={<ContactPage />} />
                      <Route path="/faq" element={<FaqPage />} />
                      <Route path="/help" element={<HelpPage />} />
                      <Route path="/how-it-works" element={<HowItWorksPage />} />
                      <Route path="/terms" element={<TermsPage />} />
                      <Route path="/privacy" element={<PrivacyPage />} />
                      <Route path="/seller-guide" element={<SellerGuidePage />} />
                      <Route path="/buyer-guide" element={<BuyerGuidePage />} />
                      <Route path="/report" element={<ReportPage />} />
                      <Route path="/cart" element={<CartPage />} />
                      <Route path="/checkout" element={<CheckoutPage />} />

                      {/* Auth Routes */}
                      <Route path="/register" element={<RegisterPage />} />
                      <Route path="/login" element={<LoginPage />} />
                      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                      <Route path="/reset-password" element={<ResetPasswordPage />} />
                      <Route path="/verify-email" element={<VerifyEmailPage />} />
                      <Route path="/auth/register" element={<RegisterPage />} />
                      <Route path="/auth/login" element={<LoginPage />} />
                      <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
                      <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
                      <Route path="/auth/verify-email" element={<VerifyEmailPage />} />
                      <Route path="/auth/callback" element={<AuthCallbackPage />} />

                      {/* Customer Dashboard Routes */}
                      <Route path="/account" element={<ProtectedRoute requiredRole="customer"><CustomerOverviewPage /></ProtectedRoute>} />
                      <Route path="/account/profile" element={<ProtectedRoute requiredRole="customer"><CustomerProfileAndSettingsPage section="profile" /></ProtectedRoute>} />
                      <Route path="/account/orders" element={<ProtectedRoute requiredRole="customer"><CustomerOrdersPage /></ProtectedRoute>} />
                      <Route path="/account/orders/:id" element={<ProtectedRoute requiredRole="customer"><CustomerOrderDetailPage /></ProtectedRoute>} />
                      <Route path="/account/favorites" element={<ProtectedRoute requiredRole="customer"><CustomerFavoritesPage /></ProtectedRoute>} />
                      <Route path="/account/addresses" element={<ProtectedRoute requiredRole="customer"><CustomerAddressesPage /></ProtectedRoute>} />
                      <Route path="/account/messages" element={<ProtectedRoute requiredRole="customer"><CustomerMessagesPage /></ProtectedRoute>} />
                      <Route path="/account/notifications" element={<ProtectedRoute requiredRole="customer"><CustomerNotificationsPage /></ProtectedRoute>} />
                      <Route path="/account/reviews" element={<ProtectedRoute requiredRole="customer"><CustomerReviewsPage /></ProtectedRoute>} />
                      <Route path="/account/settings" element={<ProtectedRoute requiredRole="customer"><CustomerProfileAndSettingsPage section="settings" /></ProtectedRoute>} />
                      <Route path="/account/security" element={<ProtectedRoute requiredRole="customer"><CustomerProfileAndSettingsPage section="security" /></ProtectedRoute>} />

                      {/* Shared Artisan Onboarding & Listings Routes */}
                      <Route path="/dashboard/onboarding" element={<ProtectedRoute requiredRole="customer"><ArtisanOnboardingPage /></ProtectedRoute>} />
                      <Route path="/dashboard/listings" element={<ProtectedRoute requiredRole="customer"><ArtisanProductsPage /></ProtectedRoute>} />
                      <Route path="/dashboard/listings/new" element={<ProtectedRoute requiredRole="customer"><ArtisanProductFormPage /></ProtectedRoute>} />
                      <Route path="/dashboard/listings/:id" element={<ProtectedRoute requiredRole="customer"><ArtisanProductDetailPage /></ProtectedRoute>} />
                      <Route path="/dashboard/listings/:id/edit" element={<ProtectedRoute requiredRole="customer"><ArtisanProductFormPage /></ProtectedRoute>} />

                      {/* Artisan Dashboard Routes */}
                      <Route path="/artisan" element={<ProtectedRoute requiredRole="artisan"><ArtisanOverviewPage /></ProtectedRoute>} />
                      <Route path="/artisan/onboarding" element={<ProtectedRoute requiredRole="customer"><ArtisanOnboardingPage /></ProtectedRoute>} />
                      <Route path="/artisan/verification" element={<ProtectedRoute requiredRole="artisan"><ArtisanVerificationPage /></ProtectedRoute>} />
                      <Route path="/artisan/shop" element={<ProtectedRoute requiredRole="artisan"><ArtisanShopManagePage /></ProtectedRoute>} />
                      <Route path="/artisan/shop/edit" element={<ProtectedRoute requiredRole="artisan"><ArtisanShopManagePage editMode /></ProtectedRoute>} />
                      <Route path="/artisan/products" element={<ProtectedRoute requiredRole="customer"><ArtisanProductsPage /></ProtectedRoute>} />
                      <Route path="/artisan/products/create" element={<ProtectedRoute requiredRole="customer"><ArtisanProductFormPage /></ProtectedRoute>} />
                      <Route path="/artisan/products/:id" element={<ProtectedRoute requiredRole="customer"><ArtisanProductDetailPage /></ProtectedRoute>} />
                      <Route path="/artisan/products/:id/edit" element={<ProtectedRoute requiredRole="customer"><ArtisanProductFormPage /></ProtectedRoute>} />
                      <Route path="/artisan/orders" element={<ProtectedRoute requiredRole="artisan"><ArtisanOrdersPage /></ProtectedRoute>} />
                      <Route path="/artisan/orders/:id" element={<ProtectedRoute requiredRole="artisan"><ArtisanOrderDetailPage /></ProtectedRoute>} />
                      <Route path="/artisan/messages" element={<ProtectedRoute requiredRole="artisan"><ArtisanMessagesPage /></ProtectedRoute>} />
                      <Route path="/artisan/reviews" element={<ProtectedRoute requiredRole="artisan"><ArtisanReviewsAndAnalyticsPage mode="reviews" /></ProtectedRoute>} />
                      <Route path="/artisan/analytics" element={<ProtectedRoute requiredRole="artisan"><ArtisanReviewsAndAnalyticsPage mode="analytics" /></ProtectedRoute>} />
                      <Route path="/artisan/earnings" element={<ProtectedRoute requiredRole="artisan"><ArtisanReviewsAndAnalyticsPage mode="earnings" /></ProtectedRoute>} />
                      <Route path="/artisan/settings" element={<ProtectedRoute requiredRole="artisan"><CustomerProfileAndSettingsPage section="settings" layout="artisan" /></ProtectedRoute>} />
                      <Route path="/artisan/profile" element={<ProtectedRoute requiredRole="artisan"><CustomerProfileAndSettingsPage section="profile" layout="artisan" /></ProtectedRoute>} />
                      <Route path="/artisan/security" element={<ProtectedRoute requiredRole="artisan"><CustomerProfileAndSettingsPage section="security" layout="artisan" /></ProtectedRoute>} />

                      {/* Admin Panel Routes */}
                      <Route path="/admin" element={<ProtectedRoute requiredRole="admin"><AdminOverviewPage /></ProtectedRoute>} />
                      <Route path="/admin/users" element={<ProtectedRoute requiredRole="admin"><AdminUsersAndArtisansPage mode="users" /></ProtectedRoute>} />
                      <Route path="/admin/users/:id" element={<ProtectedRoute requiredRole="admin"><AdminUsersAndArtisansPage mode="users" /></ProtectedRoute>} />
                      <Route path="/admin/artisans" element={<ProtectedRoute requiredRole="admin"><AdminUsersAndArtisansPage mode="artisans" /></ProtectedRoute>} />
                      <Route path="/admin/artisans/:id" element={<ProtectedRoute requiredRole="admin"><AdminUsersAndArtisansPage mode="artisans" /></ProtectedRoute>} />
                      <Route path="/admin/verifications" element={<ProtectedRoute requiredRole="admin"><AdminVerificationsPage /></ProtectedRoute>} />
                      <Route path="/admin/products" element={<ProtectedRoute requiredRole="admin"><AdminProductsAndFeaturedPage /></ProtectedRoute>} />
                      <Route path="/admin/products/:id" element={<ProtectedRoute requiredRole="admin"><AdminProductsAndFeaturedPage /></ProtectedRoute>} />
                      <Route path="/admin/categories" element={<ProtectedRoute requiredRole="admin"><AdminCategoriesPage /></ProtectedRoute>} />
                      <Route path="/admin/orders" element={<ProtectedRoute requiredRole="admin"><AdminOrdersAndPaymentsPage /></ProtectedRoute>} />
                      <Route path="/admin/orders/:id" element={<ProtectedRoute requiredRole="admin"><AdminOrdersAndPaymentsPage /></ProtectedRoute>} />
                      <Route path="/admin/reviews" element={<ProtectedRoute requiredRole="admin"><AdminReportsAndSupportPage mode="reviews" /></ProtectedRoute>} />
                      <Route path="/admin/reports" element={<ProtectedRoute requiredRole="admin"><AdminReportsAndSupportPage mode="reports" /></ProtectedRoute>} />
                      <Route path="/admin/content" element={<ProtectedRoute requiredRole="admin"><AdminAuditAndSettingsPage mode="content" /></ProtectedRoute>} />
                      <Route path="/admin/featured" element={<ProtectedRoute requiredRole="admin"><AdminProductsAndFeaturedPage featuredOnly /></ProtectedRoute>} />
                      <Route path="/admin/support" element={<ProtectedRoute requiredRole="admin"><AdminReportsAndSupportPage mode="support" /></ProtectedRoute>} />
                      <Route path="/admin/analytics" element={<ProtectedRoute requiredRole="admin"><AdminOverviewPage /></ProtectedRoute>} />
                      <Route path="/admin/audit-logs" element={<ProtectedRoute requiredRole="admin"><AdminAuditAndSettingsPage mode="audit" /></ProtectedRoute>} />
                      <Route path="/admin/settings" element={<ProtectedRoute requiredRole="admin"><AdminAuditAndSettingsPage mode="settings" /></ProtectedRoute>} />

                      {/* 404 */}
                      <Route path="/404" element={<NotFoundPage />} />
                      <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                  </Suspense>
                </AuthModalProvider>
              </BrowserRouter>
            </ToastProvider>
          </MarketplaceProvider>
        </AuthProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
