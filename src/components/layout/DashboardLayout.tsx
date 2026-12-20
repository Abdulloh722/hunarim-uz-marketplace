import { useState, type ReactNode } from 'react';
import { LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';

export interface SidebarNavItem {
  label: string;
  to: string;
  end?: boolean;
}

interface DashboardLayoutProps {
  workspaceTitle: string;
  breadcrumb: string;
  navItems: SidebarNavItem[];
  primaryAction?: { label: string; to: string };
  children: ReactNode;
}

export function DashboardLayout({
  workspaceTitle,
  breadcrumb,
  navItems,
  primaryAction,
  children,
}: DashboardLayoutProps) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const { theme, toggleTheme } = useMarketplace();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navContent = (
    <div className="flex flex-col h-full justify-between">
      <div>
        <div className="px-5 py-5 border-b border-[#e4e2da] dark:border-[#272c36]">
          <Link to="/" className="font-display text-2xl font-bold text-[#14171d] dark:text-[#f4f4f0]">
            Hunarim.uz
          </Link>
          <p className="text-xs text-[#525866] dark:text-[#a1a7b3] mt-1">{workspaceTitle}</p>
        </div>

        <nav aria-label={workspaceTitle} className="p-3 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `block px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#1d4e89] text-white'
                    : 'text-[#525866] dark:text-[#a1a7b3] hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a] hover:text-[#14171d] dark:hover:text-[#f4f4f0]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="p-4 border-t border-[#e4e2da] dark:border-[#272c36] space-y-3">
        <div className="lg:hidden">
          <LanguageSwitcher />
        </div>
        <div className="text-xs">
          <p className="font-semibold text-[#14171d] dark:text-[#f4f4f0] truncate">{user?.fullName}</p>
          <p className="text-[#525866] dark:text-[#a1a7b3] truncate">{user?.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/products"
            className="flex-1 text-center py-2 px-3 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]"
          >
            {t('nav.backToMarket')}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            aria-label={t('nav.logout')}
            className="p-2 min-h-9 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-[#b91c1c] hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#faf9f6] dark:bg-[#101216] text-[#14171d] dark:text-[#f4f4f0]">
      <aside className="hidden lg:block w-[260px] shrink-0 bg-white dark:bg-[#171a20] border-r border-[#e4e2da] dark:border-[#272c36]">
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[270px] bg-white dark:bg-[#171a20] border-r border-[#e4e2da] dark:border-[#272c36] h-full overflow-y-auto drawer-panel-enter">
            <div className="flex justify-end p-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Yon panelni yopish"
                className="p-2 rounded-md border border-[#e4e2da] dark:border-[#272c36] active:scale-95 transition-transform"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {navContent}
          </div>
          <button
            type="button"
            aria-label="Panelni yopish"
            className="flex-1 bg-black/40 modal-backdrop-enter"
            onClick={() => setDrawerOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-8 border-b border-[#e4e2da] dark:border-[#272c36] bg-white dark:bg-[#171a20] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Menyuni ochish"
              className="lg:hidden p-2 rounded-md border border-[#e4e2da] dark:border-[#272c36]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <p className="text-sm font-medium text-[#525866] dark:text-[#a1a7b3] truncate">{breadcrumb}</p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:inline-flex shrink-0">
              <LanguageSwitcher compact />
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('nav.themeToggle')}
              className="w-9 h-9 rounded-md border border-[#e4e2da] dark:border-[#272c36] flex items-center justify-center text-[#525866] dark:text-[#a1a7b3] active:scale-95 transition-all"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {primaryAction && (
              <Link
                to={primaryAction.to}
                className="px-4 py-2 min-h-9 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium inline-flex items-center whitespace-nowrap active:scale-95 transition-all"
              >
                {primaryAction.label}
              </Link>
            )}
          </div>
        </header>

        <main key={location.pathname} className="flex-1 p-4 sm:p-8 max-w-[1200px] w-full mx-auto page-enter">{children}</main>
      </div>
    </div>
  );
}
