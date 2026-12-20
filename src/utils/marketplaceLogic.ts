import type {
  ArtisanProfile,
  ArtisanShop,
  CartItem,
  DeliveryMethod,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentRecord,
  Product,
  ProductFilterOptions,
  ProductStatus,
  Profile,
  UserRole,
} from '../types/marketplace';
import {
  evaluatePaymentWebhookDecision,
  isOnlinePaymentProvider,
} from '../payments/paymentCore';

export interface CartValidationResult {
  valid: boolean;
  errors: string[];
  subtotalUzs: number;
  totalItems: number;
}

export function getShippingFeeUzs(method: DeliveryMethod, subtotalUzs: number, freeThresholdUzs = 650000): number {
  if (method === 'pickup') return 0;
  if (subtotalUzs >= freeThresholdUzs) return 0;
  return method === 'postal' ? 25000 : 35000;
}

export function validateAndSummarizeCart(
  cartItems: CartItem[],
  products: Product[]
): CartValidationResult {
  const errors: string[] = [];
  let subtotalUzs = 0;
  let totalItems = 0;

  if (cartItems.length === 0) {
    return { valid: false, errors: ["Savat bo'sh"], subtotalUzs: 0, totalItems: 0 };
  }

  for (const item of cartItems) {
    const product = products.find((p) => p.id === item.productId);
    if (!product) {
      errors.push(`Mahsulot topilmadi (${item.productId})`);
      continue;
    }
    if (product.status !== 'published') {
      errors.push(`"${product.name}" hozirda sotuvda emas`);
      continue;
    }
    const qty = Math.floor(Number(item.quantity));
    if (!Number.isFinite(qty) || qty <= 0) {
      errors.push(`"${product.name}" miqdori kamida 1 bo'lishi kerak`);
      continue;
    }
    if (qty > product.stockQuantity) {
      errors.push(`"${product.name}" omborda faqat ${product.stockQuantity} dona qolgan`);
      continue;
    }
    const unitPrice = Number(product.priceUzs);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      errors.push(`"${product.name}" narxi noto'g'ri`);
      continue;
    }
    subtotalUzs += unitPrice * qty;
    totalItems += qty;
  }

  return {
    valid: errors.length === 0,
    errors,
    subtotalUzs,
    totalItems,
  };
}

export interface SplitArtisanGroup {
  artisanId: string;
  shopName: string;
  items: Array<{ product: Product; quantity: number; lineTotalUzs: number }>;
  subtotalUzs: number;
  shippingFeeUzs: number;
  totalUzs: number;
}

export function splitCartByArtisan(
  cartItems: CartItem[],
  products: Product[],
  shops: ArtisanShop[],
  deliveryMethod: DeliveryMethod,
  freeShippingThresholdUzs = 650000
): SplitArtisanGroup[] {
  const groups = new Map<string, SplitArtisanGroup>();

  for (const item of cartItems) {
    const product = products.find((p) => p.id === item.productId);
    if (!product) continue;

    const unitPrice = Number(product.priceUzs);
    const qty = Math.floor(Number(item.quantity));
    if (!Number.isFinite(unitPrice) || unitPrice <= 0 || !Number.isFinite(qty) || qty <= 0) {
      continue;
    }

    let group = groups.get(product.artisanId);
    if (!group) {
      const shop = shops.find((s) => s.artisanId === product.artisanId);
      group = {
        artisanId: product.artisanId,
        shopName: shop?.shopName ?? 'Hunarmand ustaxonasi',
        items: [],
        subtotalUzs: 0,
        shippingFeeUzs: 0,
        totalUzs: 0,
      };
      groups.set(product.artisanId, group);
    }

    const lineTotalUzs = unitPrice * qty;
    group.items.push({ product, quantity: qty, lineTotalUzs });
    group.subtotalUzs += lineTotalUzs;
  }

  return Array.from(groups.values()).map((group) => {
    const shippingFeeUzs = getShippingFeeUzs(deliveryMethod, group.subtotalUzs, freeShippingThresholdUzs);
    return {
      ...group,
      shippingFeeUzs,
      totalUzs: group.subtotalUzs + shippingFeeUzs,
    };
  });
}

export function filterAndSortProducts(
  products: Product[],
  artisans: ArtisanProfile[],
  options: ProductFilterOptions,
  includeNonPublished = false
): Product[] {
  const query = options.search?.trim().toLowerCase() ?? '';

  const filtered = products.filter((product) => {
    if (!includeNonPublished && product.status !== 'published') return false;
    if (options.categoryId && product.categoryId !== options.categoryId) return false;
    if (options.region && product.region !== options.region) return false;
    if (typeof options.minPrice === 'number' && product.priceUzs < options.minPrice) return false;
    if (typeof options.maxPrice === 'number' && product.priceUzs > options.maxPrice) return false;
    if (options.onlyInStock && product.stockQuantity <= 0) return false;
    if (options.onlyFeatured && !product.isFeatured) return false;

    if (query) {
      const artisan = artisans.find((a) => a.id === product.artisanId);
      const haystack = `${product.name} ${product.description} ${product.materials} ${product.region} ${
        artisan?.fullName ?? ''
      } ${artisan?.craftSpecialty ?? ''}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  switch (options.sortBy) {
    case 'price_asc':
      sorted.sort((a, b) => a.priceUzs - b.priceUzs);
      break;
    case 'price_desc':
      sorted.sort((a, b) => b.priceUzs - a.priceUzs);
      break;
    case 'popular':
      sorted.sort((a, b) => b.salesCount - a.salesCount || b.ratingAvg - a.ratingAvg);
      break;
    case 'newest':
    default:
      sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      break;
  }

  return sorted;
}

export function parseVerifiedProfileRole(role: unknown): 'customer' | 'artisan' | 'admin' {
  if (role === 'admin' || role === 'artisan' || role === 'customer') {
    return role;
  }
  return 'customer';
}

export function isVerifiedAdmin(user: { role?: unknown } | null | undefined): boolean {
  return Boolean(user && user.role === 'admin');
}

export function sanitizeReturnTo(returnTo: string | null | undefined, fallback = '/'): string {
  if (!returnTo || typeof returnTo !== 'string') return fallback;
  const trimmed = returnTo.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }
  if (trimmed.startsWith('/admin') || trimmed.startsWith('/login') || trimmed.startsWith('/register') || trimmed.startsWith('/auth/')) {
    return fallback;
  }
  return trimmed;
}

export function mergeCartItems(
  guestCart: CartItem[],
  userCart: CartItem[],
  products: Product[]
): CartItem[] {
  const merged = new Map<string, number>();

  for (const item of userCart) {
    if (item.quantity > 0) {
      merged.set(item.productId, item.quantity);
    }
  }

  for (const item of guestCart) {
    if (item.quantity <= 0) continue;
    const product = products.find((p) => p.id === item.productId);
    if (product && (product.status !== 'published' || product.stockQuantity <= 0)) {
      continue;
    }
    const existingQty = merged.get(item.productId) ?? 0;
    const combined = existingQty + item.quantity;
    const capped = product ? Math.min(product.stockQuantity, combined) : combined;
    if (capped > 0) {
      merged.set(item.productId, capped);
    }
  }

  return Array.from(merged.entries()).map(([productId, quantity]) => ({ productId, quantity }));
}

export function reconcileUserCartOnSync(input: {
  guestCart: CartItem[];
  localUserCart: CartItem[];
  remoteCart: CartItem[] | null;
  products: Product[];
}): CartItem[] {
  const { guestCart, localUserCart, remoteCart, products } = input;
  const base = new Map<string, number>();

  for (const item of localUserCart) {
    if (item.quantity > 0) {
      base.set(item.productId, item.quantity);
    }
  }

  if (remoteCart && remoteCart.length > 0) {
    for (const item of remoteCart) {
      if (item.quantity <= 0) continue;
      if (!base.has(item.productId)) {
        const product = products.find((p) => p.id === item.productId);
        if (product && (product.status !== 'published' || product.stockQuantity <= 0)) {
          continue;
        }
        const capped = product ? Math.min(product.stockQuantity, item.quantity) : item.quantity;
        if (capped > 0) {
          base.set(item.productId, capped);
        }
      }
    }
  }

  const combinedBase: CartItem[] = Array.from(base.entries()).map(([productId, quantity]) => ({
    productId,
    quantity,
  }));

  if (guestCart.length === 0) {
    return combinedBase;
  }
  return mergeCartItems(guestCart, combinedBase, products);
}

export function canUserAccessRoute(role: UserRole, requiredRole: 'customer' | 'artisan' | 'admin'): boolean {
  if (requiredRole === 'admin') return role === 'admin';
  if (role === 'admin') return true;
  if (requiredRole === 'customer') return role === 'customer' || role === 'artisan';
  return role === requiredRole;
}

export function canCustomerCancelOrder(order: Order): boolean {
  return order.status === 'pending' || order.status === 'confirmed';
}

export function canArtisanTransitionOrder(current: OrderStatus, next: OrderStatus): boolean {
  const transitions: Record<OrderStatus, OrderStatus[]> = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['preparing', 'cancelled'],
    preparing: ['ready_for_shipment'],
    ready_for_shipment: ['shipped'],
    shipped: ['delivered'],
    delivered: [],
    cancelled: [],
    refunded: [],
  };
  return transitions[current]?.includes(next) ?? false;
}

export function calculateArtisanNetEarnings(
  orders: Order[],
  commissionPercent: number
): { grossUzs: number; commissionUzs: number; netUzs: number } {
  const validOrders = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded');
  const grossUzs = validOrders.reduce((sum, o) => sum + o.subtotalUzs, 0);
  const commissionUzs = Math.round((grossUzs * commissionPercent) / 100);
  return {
    grossUzs,
    commissionUzs,
    netUzs: grossUzs - commissionUzs,
  };
}

export function reconcilePaymentCallback(
  payment: PaymentRecord,
  callbackAmountUzs: number,
  signatureValid: boolean,
  action: 'complete' | 'refund' | 'cancel'
): { accepted: boolean; idempotent: boolean; nextStatus: PaymentRecord['status']; reason?: string } {
  if (!isOnlinePaymentProvider(payment.provider)) {
    return {
      accepted: false,
      idempotent: false,
      nextStatus: payment.status,
      reason: "Ushbu to'lov usuli webhook orqali boshqarilmaydi",
    };
  }
  const decision = evaluatePaymentWebhookDecision({
    payment: {
      id: payment.id,
      provider: payment.provider,
      checkoutId: payment.checkoutId,
      amountUzs: payment.amountUzs,
      currency: 'UZS',
      status: payment.status,
    },
    storedOrdersTotalUzs: payment.amountUzs,
    orders: [],
    event: {
      provider: payment.provider,
      eventId: `${payment.provider}:${payment.transactionRef}:${action}`,
      transactionRef: payment.transactionRef,
      checkoutId: payment.checkoutId,
      action,
      amountUzs: callbackAmountUzs,
      currency: 'UZS',
      timestamp: new Date().toISOString(),
      signatureScheme: 'hmac_sha256',
      rawSummary: {},
    },
    signatureVerified: signatureValid,
  });
  return {
    accepted: decision.accepted,
    idempotent: decision.idempotent,
    nextStatus: decision.nextPaymentStatus,
    reason: decision.reason,
  };
}

export function isSandboxPaymentMethod(method: PaymentMethod): boolean {
  return (
    method === 'click_sandbox' ||
    method === 'payme_sandbox' ||
    method === 'uzum_sandbox' ||
    method === 'manual_transfer'
  );
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isUuid(value: string | null | undefined): boolean {
  if (!value || typeof value !== 'string') return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim());
}

export function mergeArtisansPreservingProfile(
  base: ArtisanProfile[],
  incoming: ArtisanProfile[]
): ArtisanProfile[] {
  const byUserId = new Map<string, ArtisanProfile>();
  for (const item of base) {
    byUserId.set(item.userId, item);
  }
  for (const inc of incoming) {
    const prev = byUserId.get(inc.userId) ?? base.find((b) => b.id === inc.id);
    if (!prev) {
      byUserId.set(inc.userId, inc);
      continue;
    }

    const incNameReal = inc.fullName.trim() && inc.fullName.trim() !== inc.username;
    const prevNameReal = prev.fullName.trim() && prev.fullName.trim() !== prev.username;
    const fullName = incNameReal
      ? inc.fullName
      : prevNameReal
      ? prev.fullName
      : inc.fullName || prev.fullName;

    const phone = inc.phone.trim() ? inc.phone : prev.phone;
    const craftSpecialty = inc.craftSpecialty.trim() ? inc.craftSpecialty : prev.craftSpecialty;
    const region = inc.region.trim() ? inc.region : prev.region;
    const district = inc.district.trim() ? inc.district : prev.district;
    const bio = inc.bio.trim() ? inc.bio : prev.bio;

    byUserId.set(inc.userId, {
      ...prev,
      ...inc,
      id: isUuid(inc.id) ? inc.id : prev.id,
      fullName,
      phone,
      craftSpecialty,
      region,
      district,
      bio,
      avatarUrl: inc.avatarUrl || prev.avatarUrl,
      telegramUsername: inc.telegramUsername || prev.telegramUsername,
      instagramUrl: inc.instagramUrl || prev.instagramUrl,
    });
  }
  return Array.from(byUserId.values());
}

export function mergeShopsPreservingData(
  base: ArtisanShop[],
  incoming: ArtisanShop[]
): ArtisanShop[] {
  const byArtisanId = new Map<string, ArtisanShop>();
  for (const item of base) {
    byArtisanId.set(item.artisanId, item);
  }
  for (const inc of incoming) {
    const prev = byArtisanId.get(inc.artisanId) ?? base.find((b) => b.id === inc.id);
    if (!prev) {
      byArtisanId.set(inc.artisanId, inc);
      continue;
    }
    byArtisanId.set(inc.artisanId, {
      ...prev,
      ...inc,
      id: isUuid(inc.id) ? inc.id : prev.id,
      shopName: inc.shopName.trim() ? inc.shopName : prev.shopName,
      description: inc.description.trim() ? inc.description : prev.description,
      city: inc.city.trim() ? inc.city : prev.city,
      logoUrl: inc.logoUrl || prev.logoUrl,
      bannerUrl: inc.bannerUrl || prev.bannerUrl,
    });
  }
  return Array.from(byArtisanId.values());
}

function normalizeProfileEmail(email: string | undefined | null): string {
  return (email ?? '').trim().toLowerCase();
}

function pickMergedRole(
  prevRole: Profile['role'],
  incRole: Profile['role'],
  incomingAuthoritative: boolean
): Profile['role'] {
  if (incomingAuthoritative) {
    return parseVerifiedProfileRole(incRole);
  }
  if (incRole === 'admin' || prevRole === 'admin') return 'admin';
  if (incRole === 'artisan' || prevRole === 'artisan') return 'artisan';
  return 'customer';
}

export function mergeProfilesForAdmin(input: {
  baseProfiles: Profile[];
  remoteProfiles?: Profile[] | null;
  currentUser?: Profile | null;
  artisans?: ArtisanProfile[];
  orders?: Order[];
}): Profile[] {
  const byId = new Map<string, Profile>();
  const idByEmail = new Map<string, string>();

  const upsertProfile = (candidate: Profile, incomingAuthoritative: boolean) => {
    const cleanEmail = normalizeProfileEmail(candidate.email);
    const emailMatchedId = cleanEmail ? idByEmail.get(cleanEmail) : undefined;
    const existing = byId.get(candidate.id) ?? (emailMatchedId ? byId.get(emailMatchedId) : undefined);

    if (!existing) {
      const normalized: Profile = {
        ...candidate,
        email: cleanEmail || candidate.email.trim(),
        fullName: candidate.fullName.trim() || (cleanEmail ? cleanEmail.split('@')[0] : 'Foydalanuvchi'),
        phone: candidate.phone?.trim() ?? '',
        region: candidate.region?.trim() || 'Toshkent shahri',
        role: parseVerifiedProfileRole(candidate.role),
        accountStatus: candidate.accountStatus ?? 'active',
        emailVerified: Boolean(candidate.emailVerified),
        createdAt: candidate.createdAt || new Date().toISOString(),
      };
      byId.set(normalized.id, normalized);
      if (cleanEmail) idByEmail.set(cleanEmail, normalized.id);
      return;
    }

    const nextId = isUuid(candidate.id) ? candidate.id : existing.id;
    if (nextId !== existing.id) {
      byId.delete(existing.id);
    }

    const prevEmail = normalizeProfileEmail(existing.email);
    const resolvedEmail = cleanEmail || prevEmail;

    const merged: Profile = {
      ...existing,
      ...candidate,
      id: nextId,
      fullName: candidate.fullName.trim() || existing.fullName,
      email: resolvedEmail,
      phone: candidate.phone?.trim() ? candidate.phone.trim() : existing.phone,
      avatarUrl: candidate.avatarUrl || existing.avatarUrl,
      region: candidate.region?.trim() ? candidate.region.trim() : existing.region,
      role: pickMergedRole(existing.role, parseVerifiedProfileRole(candidate.role), incomingAuthoritative),
      accountStatus: incomingAuthoritative
        ? candidate.accountStatus ?? existing.accountStatus
        : existing.accountStatus ?? candidate.accountStatus,
      emailVerified: Boolean(candidate.emailVerified || existing.emailVerified),
      createdAt: existing.createdAt || candidate.createdAt,
    };

    byId.set(nextId, merged);
    if (resolvedEmail) idByEmail.set(resolvedEmail, nextId);
  };

  for (const p of input.baseProfiles) {
    upsertProfile(p, false);
  }

  for (const remote of input.remoteProfiles ?? []) {
    upsertProfile(remote, true);
  }

  if (input.currentUser) {
    upsertProfile(input.currentUser, true);
  }

  for (const artisan of input.artisans ?? []) {
    if (!artisan.userId) continue;
    const existing = byId.get(artisan.userId);
    if (!existing) {
      byId.set(artisan.userId, {
        id: artisan.userId,
        fullName: artisan.fullName?.trim() || artisan.username || 'Hunarmand',
        email: '',
        phone: artisan.phone?.trim() ?? '',
        avatarUrl: artisan.avatarUrl,
        region: artisan.region?.trim() || 'Toshkent shahri',
        role: 'artisan',
        accountStatus: 'active',
        emailVerified: false,
        createdAt: artisan.createdAt || new Date().toISOString(),
      });
    } else {
      byId.set(artisan.userId, {
        ...existing,
        fullName: existing.fullName.trim() ? existing.fullName : artisan.fullName?.trim() || existing.fullName,
        phone: existing.phone.trim() ? existing.phone : artisan.phone?.trim() ?? '',
        region: existing.region.trim() ? existing.region : artisan.region?.trim() || existing.region,
        avatarUrl: existing.avatarUrl || artisan.avatarUrl,
        role: existing.role === 'customer' ? 'artisan' : existing.role,
      });
    }
  }

  for (const order of input.orders ?? []) {
    if (!order.customerId) continue;
    const existing = byId.get(order.customerId);
    if (!existing) {
      byId.set(order.customerId, {
        id: order.customerId,
        fullName: order.customerName?.trim() || 'Xaridor',
        email: '',
        phone: order.customerPhone?.trim() ?? '',
        region: order.deliveryRegion?.trim() || 'Toshkent shahri',
        role: 'customer',
        accountStatus: 'active',
        emailVerified: false,
        createdAt: order.createdAt || new Date().toISOString(),
      });
    } else {
      byId.set(order.customerId, {
        ...existing,
        fullName: existing.fullName.trim() ? existing.fullName : order.customerName?.trim() || existing.fullName,
        phone: existing.phone.trim() ? existing.phone : order.customerPhone?.trim() ?? '',
        region: existing.region.trim() ? existing.region : order.deliveryRegion?.trim() || existing.region,
      });
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export interface SeedProductModerationOverride {
  status: ProductStatus;
  isFeatured?: boolean;
  rejectionReason?: string;
  moderationNote?: string;
  updatedAt?: string;
}

export function reconcileProductsOnSync(input: {
  baseProducts: Product[];
  remotePublishedProducts?: Product[] | null;
  ownProducts?: Product[] | null;
  adminAllProducts?: Product[] | null;
  seedOverrides?: Record<string, SeedProductModerationOverride> | null;
  remoteSyncSucceeded: boolean;
}): Product[] {
  const {
    baseProducts,
    remotePublishedProducts,
    ownProducts,
    adminAllProducts,
    seedOverrides,
    remoteSyncSucceeded,
  } = input;

  const byId = new Map<string, Product>();

  if (!remoteSyncSucceeded) {
    for (const p of baseProducts) {
      byId.set(p.id, {
        ...p,
        isFeatured: p.status === 'published' ? Boolean(p.isFeatured) : false,
      });
    }
  } else {
    const publishedIds = new Set((remotePublishedProducts ?? []).map((p) => p.id));
    const ownIds = new Set((ownProducts ?? []).map((p) => p.id));
    const adminIds = new Set((adminAllProducts ?? []).map((p) => p.id));

    for (const p of baseProducts) {
      if (isUuid(p.id)) {
        if (publishedIds.has(p.id) || ownIds.has(p.id) || adminIds.has(p.id)) {
          byId.set(p.id, p);
        }
        continue;
      }

      const override = seedOverrides?.[p.id];
      if (override) {
        const nextStatus = override.status;
        byId.set(p.id, {
          ...p,
          status: nextStatus,
          isFeatured: nextStatus === 'published' ? Boolean(override.isFeatured ?? p.isFeatured) : false,
          rejectionReason: nextStatus === 'rejected' ? override.rejectionReason : undefined,
          moderationNote:
            override.moderationNote ?? (nextStatus === 'rejected' ? override.rejectionReason : undefined),
        });
      } else {
        byId.set(p.id, {
          ...p,
          isFeatured: p.status === 'published' ? Boolean(p.isFeatured) : false,
        });
      }
    }
  }

  for (const p of remotePublishedProducts ?? []) {
    byId.set(p.id, {
      ...p,
      isFeatured: p.status === 'published' ? Boolean(p.isFeatured) : false,
    });
  }

  for (const p of ownProducts ?? []) {
    byId.set(p.id, {
      ...p,
      isFeatured: p.status === 'published' ? Boolean(p.isFeatured) : false,
    });
  }

  for (const p of adminAllProducts ?? []) {
    byId.set(p.id, {
      ...p,
      isFeatured: p.status === 'published' ? Boolean(p.isFeatured) : false,
    });
  }

  return Array.from(byId.values());
}

export function canViewProductDetail(
  product: Product | undefined,
  currentUser: { id?: string; role?: unknown } | null | undefined,
  artisans: ArtisanProfile[]
): boolean {
  if (!product) return false;
  if (product.status === 'published') return true;
  if (isVerifiedAdmin(currentUser)) return true;
  if (currentUser?.id) {
    const ownArtisan = artisans.find((a) => a.userId === currentUser.id);
    if (ownArtisan && ownArtisan.id === product.artisanId) {
      return true;
    }
  }
  return false;
}
