import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { MarketplaceSeedState } from '../data/seedData';
import { isSupabaseConfigured } from '../lib/supabase';
import { loadState, marketplaceService, saveState } from '../services/marketplaceService';
import {
  fetchAllOrdersForAdminInSupabase,
  fetchAllProfilesForAdminInSupabase,
  fetchPendingListingsForAdminInSupabase,
  fetchPublicCatalogFromSupabase,
  fetchUserCartFromSupabase,
  fetchUserListingsFromSupabase,
  fetchOrdersForCurrentUserInSupabase,
  persistUserCartToSupabase,
  subscribeToPublicCatalogRealtimeUpdates,
  subscribeToUserRealtimeUpdates,
} from '../services/supabaseSync';
import type { CartItem, Order, Product, Profile } from '../types/marketplace';
import {
  isVerifiedAdmin,
  mergeArtisansPreservingProfile,
  mergeCartItems,
  mergeProfilesForAdmin,
  mergeShopsPreservingData,
  reconcileProductsOnSync,
  reconcileUserCartOnSync,
} from '../utils/marketplaceLogic';
import { formatNetworkErrorMessage, withRequestTimeout } from '../utils/networkStatus';
import { useAuth } from './AuthContext';

const GUEST_CART_KEY = 'hunarim_uz_guest_cart_v1';
const THEME_KEY = 'hunarim_uz_theme_v1';

interface MarketplaceContextValue {
  data: MarketplaceSeedState;
  cart: CartItem[];
  catalogSyncing: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  favorites: string[];
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  refreshData: () => Promise<void>;
  addToCart: (productId: string, quantity?: number) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  toggleFavorite: (productId: string, explicitUserId?: string) => void;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

function readGuestCartFromStorage(): CartItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function readThemeFromStorage(): 'light' | 'dark' {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function safeSetStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore restricted storage errors (e.g. private iframes)
  }
}

function safeRemoveStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore restricted storage errors
  }
}

function mergeById<T extends { id: string }>(base: T[], incoming: T[]): T[] {
  if (incoming.length === 0) return base;
  const map = new Map<string, T>();
  for (const item of base) map.set(item.id, item);
  for (const item of incoming) map.set(item.id, item);
  return Array.from(map.values());
}

export function MarketplaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [data, setData] = useState<MarketplaceSeedState>(() => loadState());
  const [guestCart, setGuestCart] = useState<CartItem[]>(() => readGuestCartFromStorage());
  const [catalogSyncing, setCatalogSyncing] = useState<boolean>(isSupabaseConfigured);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => readThemeFromStorage());

  const hydratedCartUserRef = useRef<string | null>(null);
  const syncRequestIdRef = useRef(0);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    safeSetStorage(THEME_KEY, theme);
  }, [theme]);

  const syncWithSupabase = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setCatalogSyncing(false);
      setSyncError(null);
      return;
    }
    const requestId = ++syncRequestIdRef.current;
    setCatalogSyncing(true);
    try {
      const isAdmin = Boolean(user && isVerifiedAdmin(user));
      const currentShops = loadState().shops;
      const [remoteCatalog, ownData, adminAllProducts, adminAllProfiles, remoteOrders] = await withRequestTimeout(
        Promise.all([
          fetchPublicCatalogFromSupabase(),
          user ? fetchUserListingsFromSupabase(user.id) : Promise.resolve(null),
          isAdmin ? fetchPendingListingsForAdminInSupabase() : Promise.resolve(null as Product[] | null),
          isAdmin ? fetchAllProfilesForAdminInSupabase() : Promise.resolve(null as Profile[] | null),
          user ? fetchOrdersForCurrentUserInSupabase(currentShops) : Promise.resolve(null as Order[] | null),
        ]),
        12000,
        "Serverdan ma'lumotlarni yuklash vaqti tugadi. Qayta urinib ko'ring."
      );
      if (requestId !== syncRequestIdRef.current) return;

      if (!remoteCatalog) {
        setSyncError(
          typeof navigator !== 'undefined' && !navigator.onLine
            ? "Internet aloqasi uzildi. Aloqa tiklangach qayta urinib ko'ring."
            : "Ma'lumotlarni serverdan yuklab bo'lmadi. Qayta urinib ko'ring."
        );
      } else {
        setSyncError(null);
      }

      // Always read the latest snapshot AFTER awaits so concurrent cart/favorite writes are never clobbered
      const snapshot = loadState();
      let nextCategories = snapshot.categories;
      let nextArtisans = snapshot.artisans;
      let nextShops = snapshot.shops;
      let nextProducts = snapshot.products;
      let nextOrders = snapshot.orders;

      if (remoteCatalog) {
        if (remoteCatalog.categories.length > 0) nextCategories = remoteCatalog.categories;
        if (remoteCatalog.artisans.length > 0) {
          nextArtisans = mergeArtisansPreservingProfile(nextArtisans, remoteCatalog.artisans);
        }
        if (remoteCatalog.shops.length > 0) {
          nextShops = mergeShopsPreservingData(nextShops, remoteCatalog.shops);
        }
      }
      if (ownData?.artisan) {
        nextArtisans = mergeArtisansPreservingProfile(nextArtisans, [ownData.artisan]);
      }
      if (ownData?.shop) {
        nextShops = mergeShopsPreservingData(nextShops, [ownData.shop]);
      }

      nextProducts = reconcileProductsOnSync({
        baseProducts: snapshot.products,
        remotePublishedProducts: remoteCatalog?.products,
        ownProducts: ownData?.products,
        adminAllProducts,
        seedOverrides: remoteCatalog?.seedOverrides,
        remoteSyncSucceeded: Boolean(remoteCatalog),
      });

      if (remoteOrders && remoteOrders.length > 0) {
        const shopByArtisan = new Map(nextShops.map((s) => [s.artisanId, s.shopName]));
        const enrichedOrders = (remoteOrders as Order[]).map((ord) => ({
          ...ord,
          shopName: shopByArtisan.get(ord.artisanId) ?? ord.shopName,
        }));
        nextOrders = mergeById(nextOrders, enrichedOrders);
      }

      const nextProfiles = mergeProfilesForAdmin({
        baseProfiles: snapshot.profiles,
        remoteProfiles: adminAllProfiles,
        currentUser: user,
        artisans: nextArtisans,
        orders: nextOrders,
      });

      const updated: MarketplaceSeedState = {
        ...snapshot,
        profiles: nextProfiles,
        categories: nextCategories,
        artisans: nextArtisans,
        shops: nextShops,
        products: nextProducts,
        orders: nextOrders,
      };
      saveState(updated);
      setData(updated);
    } catch (err) {
      if (requestId !== syncRequestIdRef.current) return;
      setSyncError(
        formatNetworkErrorMessage(err, typeof navigator !== 'undefined' ? navigator.onLine : true)
      );
    } finally {
      if (requestId === syncRequestIdRef.current) {
        setCatalogSyncing(false);
      }
    }
  }, [user]);

  const refreshData = useCallback(async () => {
    const snapshot = marketplaceService.getSnapshot();
    const reconciled: MarketplaceSeedState = {
      ...snapshot,
      profiles: mergeProfilesForAdmin({
        baseProfiles: snapshot.profiles,
        currentUser: user,
        artisans: snapshot.artisans,
        orders: snapshot.orders,
      }),
    };
    saveState(reconciled);
    setData(reconciled);
    if (isSupabaseConfigured) {
      await syncWithSupabase();
    }
  }, [syncWithSupabase, user]);

  useEffect(() => {
    if (!user) return;
    const snapshot = loadState();
    const reconciledProfiles = mergeProfilesForAdmin({
      baseProfiles: snapshot.profiles,
      currentUser: user,
      artisans: snapshot.artisans,
      orders: snapshot.orders,
    });
    const updated: MarketplaceSeedState = {
      ...snapshot,
      profiles: reconciledProfiles,
    };
    saveState(updated);
    setData(updated);
  }, [user]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void syncWithSupabase();
  }, [syncWithSupabase]);

  // 1. Synchronously merge guest cart into signed-in user's cart without wiping existing items
  useEffect(() => {
    if (!user) return;

    const pendingGuest = readGuestCartFromStorage();
    const currentGuest = pendingGuest.length > 0 ? pendingGuest : guestCart;
    if (currentGuest.length === 0) return;

    const latest = loadState();
    const currentUserCart = latest.cartsByUser?.[user.id] ?? [];
    const mergedNow = reconcileUserCartOnSync({
      guestCart: currentGuest,
      localUserCart: currentUserCart,
      remoteCart: null,
      products: latest.products,
    });
    const updatedState: MarketplaceSeedState = {
      ...latest,
      cartsByUser: {
        ...(latest.cartsByUser ?? {}),
        [user.id]: mergedNow,
      },
    };
    saveState(updatedState);
    setData(updatedState);
    safeRemoveStorage(GUEST_CART_KEY);
    setGuestCart([]);
    if (isSupabaseConfigured) {
      void persistUserCartToSupabase(user.id, mergedNow);
    }
  }, [user, guestCart]);

  // 2. Hydrate remote Supabase cart once per signed-in user without aborting on guestCart clear
  useEffect(() => {
    if (!user) {
      hydratedCartUserRef.current = null;
      return;
    }
    if (!isSupabaseConfigured || hydratedCartUserRef.current === user.id) {
      return;
    }

    hydratedCartUserRef.current = user.id;
    let active = true;
    void (async () => {
      const remoteCart = await fetchUserCartFromSupabase(user.id);
      if (!active) return;

      // Never overwrite local cart when remote Supabase returns [] (e.g. seed products or fresh account)
      if (!remoteCart || remoteCart.length === 0) {
        const latestLocal = loadState().cartsByUser?.[user.id] ?? [];
        if (latestLocal.length > 0) {
          void persistUserCartToSupabase(user.id, latestLocal);
        }
        return;
      }

      const latest = loadState();
      const mergedWithRemote = reconcileUserCartOnSync({
        guestCart: [],
        localUserCart: latest.cartsByUser?.[user.id] ?? [],
        remoteCart,
        products: latest.products,
      });
      const updatedState: MarketplaceSeedState = {
        ...latest,
        cartsByUser: {
          ...(latest.cartsByUser ?? {}),
          [user.id]: mergedWithRemote,
        },
      };
      saveState(updatedState);
      setData(updatedState);
    })();

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user) return;
    return subscribeToUserRealtimeUpdates(user.id, refreshData);
  }, [user, refreshData]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const unsubscribe = subscribeToPublicCatalogRealtimeUpdates(refreshData);
    let lastFocusRefresh = Date.now();
    const handleFocusOrVisible = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastFocusRefresh < 3000) return;
      lastFocusRefresh = now;
      void syncWithSupabase();
    };
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    return () => {
      unsubscribe();
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [refreshData, syncWithSupabase]);

  const cart: CartItem[] = useMemo(() => {
    if (!user) return guestCart;
    const userCart = data.cartsByUser?.[user.id] ?? [];
    if (guestCart.length > 0) {
      return mergeCartItems(guestCart, userCart, data.products);
    }
    return userCart;
  }, [user, data.cartsByUser, data.products, guestCart]);

  const favorites: string[] = user ? data.favoritesByUser?.[user.id] ?? [] : [];

  const persistCart = (nextCart: CartItem[]) => {
    if (user) {
      const latest = loadState();
      const next: MarketplaceSeedState = {
        ...latest,
        cartsByUser: {
          ...(latest.cartsByUser ?? {}),
          [user.id]: nextCart,
        },
      };
      saveState(next);
      setData(next);
      if (guestCart.length > 0) {
        safeRemoveStorage(GUEST_CART_KEY);
        setGuestCart([]);
      }
      if (isSupabaseConfigured) {
        void persistUserCartToSupabase(user.id, nextCart);
      }
    } else {
      safeSetStorage(GUEST_CART_KEY, JSON.stringify(nextCart));
      setGuestCart(nextCart);
    }
  };

  const addToCart = (productId: string, quantity = 1) => {
    if (!Number.isFinite(quantity) || quantity <= 0) return;
    const product = data.products.find((p) => p.id === productId);
    if (!product || product.status !== 'published' || product.stockQuantity <= 0) return;
    const existing = cart.find((c) => c.productId === productId);
    const nextQty = Math.min(product.stockQuantity, (existing?.quantity ?? 0) + Math.floor(quantity));
    if (nextQty <= 0) return;
    const nextCart = existing
      ? cart.map((c) => (c.productId === productId ? { ...c, quantity: nextQty } : c))
      : [...cart, { productId, quantity: nextQty }];
    persistCart(nextCart);
  };

  const updateCartQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      persistCart(cart.filter((c) => c.productId !== productId));
      return;
    }
    const product = data.products.find((p) => p.id === productId);
    const capped = product ? Math.min(product.stockQuantity, quantity) : quantity;
    persistCart(cart.map((c) => (c.productId === productId ? { ...c, quantity: capped } : c)));
  };

  const removeFromCart = (productId: string) => {
    persistCart(cart.filter((c) => c.productId !== productId));
  };

  const clearCart = () => persistCart([]);

  const toggleFavorite = (productId: string, explicitUserId?: string) => {
    const targetUserId = explicitUserId ?? user?.id;
    if (!targetUserId) return;
    marketplaceService.toggleFavorite(targetUserId, productId);
    refreshData();
  };

  return (
    <MarketplaceContext.Provider
      value={{
        data,
        cart,
        catalogSyncing,
        syncError,
        clearSyncError: () => setSyncError(null),
        favorites,
        theme,
        toggleTheme: () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light')),
        refreshData,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        toggleFavorite,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace(): MarketplaceContextValue {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) throw new Error('useMarketplace must be used within MarketplaceProvider');
  return ctx;
}
