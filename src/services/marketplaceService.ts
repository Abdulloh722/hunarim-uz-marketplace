import { INITIAL_SEED_STATE, type MarketplaceSeedState } from '../data/seedData';
import { getSupabaseClient } from '../lib/supabase';
import type {
  Address,
  ArtisanProfile,
  ArtisanProfileFormData,
  ArtisanShop,
  ArtisanVerification,
  Category,
  Conversation,
  DeliveryMethod,
  Message,
  Order,
  OrderStatus,
  PaymentMethod,
  PlatformSettings,
  Product,
  ProductListingFormData,
  ProductStatus,
  Profile,
  ReportItem,
  Review,
  SupportTicket,
} from '../types/marketplace';
import { slugify } from '../utils/format';
import {
  normalizeUzPhone,
  validateArtisanProfileForm,
  validateProductListingForm,
} from '../utils/listingValidation';
import {
  canArtisanTransitionOrder,
  canCustomerCancelOrder,
  isSandboxPaymentMethod,
  isUuid,
  isValidEmail,
  isVerifiedAdmin,
  mergeProfilesForAdmin,
  parseVerifiedProfileRole,
  splitCartByArtisan,
  validateAndSummarizeCart,
} from '../utils/marketplaceLogic';
import {
  buildSupabaseCheckoutRpcParams,
  deleteProductListingInSupabase,
  initiatePaymentSessionInSupabase,
  moderateProductListingInSupabase,
  setProductListingStatusByOwnerInSupabase,
  updateProfileAccountStatusByAdminInSupabase,
  upsertProductListingInSupabase,
  saveArtisanOnboardingInSupabase,
} from './supabaseSync';
import {
  evaluatePaymentWebhookDecision,
  isOnlinePaymentProvider,
  mapPaymentMethodToProvider,
  type PaymentSessionResult,
} from '../payments/paymentCore';

const STORE_KEY = 'hunarim_uz_marketplace_state_v1';
const AUTH_SESSION_KEY = 'hunarim_uz_auth_session_v1';

function cloneSeed(): MarketplaceSeedState {
  return JSON.parse(JSON.stringify(INITIAL_SEED_STATE)) as MarketplaceSeedState;
}

export function loadState(): MarketplaceSeedState {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) {
      const seed = cloneSeed();
      localStorage.setItem(STORE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<MarketplaceSeedState>;
    const seed = cloneSeed();
    return {
      ...seed,
      ...parsed,
      favoritesByUser: parsed.favoritesByUser ?? {},
      cartsByUser: parsed.cartsByUser ?? seed.cartsByUser,
      settings: { ...seed.settings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return cloneSeed();
  }
}

export function saveState(state: MarketplaceSeedState): void {
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

function syncLocalProfileRecord(profile: Profile): void {
  try {
    const state = loadState();
    state.profiles = mergeProfilesForAdmin({
      baseProfiles: state.profiles,
      currentUser: profile,
      artisans: state.artisans,
      orders: state.orders,
    });
    saveState(state);
  } catch {
    // Ignore storage quota issues
  }
}

async function resolveSupabaseUserRole(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
  userId: string,
  profileRole: unknown
): Promise<Profile['role']> {
  const parsed = parseVerifiedProfileRole(profileRole);
  if (parsed === 'admin') return 'admin';
  try {
    const { data: roleRows } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId);
    const roles = (roleRows ?? []).map((r) => String((r as { role?: string }).role ?? ''));
    if (roles.includes('admin')) return 'admin';
    if (roles.includes('artisan') || parsed === 'artisan') return 'artisan';
  } catch {
    // Fallback to parsed profileRole
  }
  return parsed;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export type AuthErrorCode =
  | 'EMAIL_NOT_CONFIRMED'
  | 'INVALID_CREDENTIALS'
  | 'USER_EXISTS'
  | 'RATE_LIMIT'
  | 'ACCOUNT_SUSPENDED'
  | 'GENERIC';

export class MarketplaceAuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(message: string, code: AuthErrorCode = 'GENERIC') {
    super(message);
    this.name = 'MarketplaceAuthError';
    this.code = code;
  }
}

function mapSupabaseAuthError(err: { message?: string; code?: string } | null | undefined): {
  message: string;
  code: AuthErrorCode;
} {
  const rawMessage = err?.message ?? '';
  const rawCode = err?.code ?? '';

  if (rawCode === 'email_not_confirmed' || /email not confirmed/i.test(rawMessage)) {
    return {
      code: 'EMAIL_NOT_CONFIRMED',
      message:
        "Hisobingiz yaratilgan, lekin Supabase sozlamasida 'Confirm email' yoqilgani sababli kirish cheklangan. Sayt sozlamasida 'Confirm email' o'chirilgach darhol kirishingiz mumkin.",
    };
  }
  if (rawCode === 'invalid_credentials' || /invalid login credentials/i.test(rawMessage)) {
    return {
      code: 'INVALID_CREDENTIALS',
      message: "Email yoki parol noto'g'ri. Iltimos, tekshirib qayta kiriting.",
    };
  }
  if (/user already registered/i.test(rawMessage) || /already been registered/i.test(rawMessage)) {
    return {
      code: 'USER_EXISTS',
      message: "Bu email bilan hisob allaqachon mavjud. Kirish sahifasidan foydalaning.",
    };
  }
  if (/rate limit/i.test(rawMessage) || /too many requests/i.test(rawMessage)) {
    return {
      code: 'RATE_LIMIT',
      message:
        "Hozir ro'yxatdan o'tish so'rovlari juda ko'p bo'ldi. Biroz kuting yoki allaqachon hisobingiz bo'lsa, Kirish tugmasidan foydalaning.",
    };
  }
  return {
    code: 'GENERIC',
    message: rawMessage || 'Autentifikatsiya jarayonida xatolik yuz berdi',
  };
}

export const marketplaceService = {
  getSnapshot(): MarketplaceSeedState {
    return loadState();
  },

  async login(
    email: string,
    password: string
  ): Promise<{ user: Profile; error?: string; errorCode?: AuthErrorCode }> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error || !data.user) {
        const mapped = mapSupabaseAuthError(error);
        return {
          user: null as unknown as Profile,
          error: mapped.message,
          errorCode: mapped.code,
        };
      }
      const { data: profileRow, error: profileErr } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, avatar_url, region, role, account_status, email_verified, created_at')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profileErr || !profileRow) {
        await supabase.auth.signOut();
        return {
          user: null as unknown as Profile,
          error: "Profil ma'lumotlari topilmadi",
          errorCode: 'GENERIC',
        };
      }
      if (profileRow.account_status === 'suspended') {
        await supabase.auth.signOut();
        return {
          user: null as unknown as Profile,
          error: "Hisobingiz vaqtincha bloklangan. Qo'llab-quvvatlashga murojaat qiling.",
          errorCode: 'ACCOUNT_SUSPENDED',
        };
      }

      const resolvedRole = await resolveSupabaseUserRole(supabase, data.user.id, profileRow.role);
      const profile: Profile = {
        id: profileRow.id,
        fullName: profileRow.full_name || data.user.email?.split('@')[0] || 'Foydalanuvchi',
        email: profileRow.email ?? data.user.email ?? email,
        phone: profileRow.phone ?? '',
        avatarUrl: profileRow.avatar_url ?? undefined,
        region: profileRow.region ?? 'Toshkent shahri',
        role: resolvedRole,
        accountStatus: (profileRow.account_status as Profile['accountStatus']) ?? 'active',
        emailVerified: Boolean(profileRow.email_verified || data.user.email_confirmed_at),
        createdAt: profileRow.created_at ?? data.user.created_at,
      };
      syncLocalProfileRecord(profile);
      return { user: profile };
    }

    const state = loadState();
    const user = state.profiles.find((p) => p.email.toLowerCase() === email.trim().toLowerCase());
    if (!user || password.length < 6) {
      return {
        user: null as unknown as Profile,
        error: "Email yoki parol noto'g'ri",
        errorCode: 'INVALID_CREDENTIALS',
      };
    }
    if (user.accountStatus === 'suspended') {
      return {
        user: null as unknown as Profile,
        error: "Hisobingiz vaqtincha bloklangan. Qo'llab-quvvatlashga murojaat qiling.",
        errorCode: 'ACCOUNT_SUSPENDED',
      };
    }
    localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({ userId: user.id }));
    return { user };
  },

  async register(input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    accountType: 'customer' | 'artisan';
  }): Promise<{ user: Profile; requiresEmailVerification: boolean }> {
    const safeAccountType: 'customer' | 'artisan' =
      input.accountType === 'artisan' ? 'artisan' : 'customer';

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: input.email.trim(),
        password: input.password,
        options: {
          data: {
            full_name: input.fullName.trim(),
            phone: input.phone.trim(),
            account_type: safeAccountType,
          },
        },
      });
      if (error || !data.user) {
        const mapped = mapSupabaseAuthError(error);
        throw new MarketplaceAuthError(mapped.message, mapped.code);
      }

      if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new MarketplaceAuthError(
          "Bu email manzil bilan avval ro'yxatdan o'tilgan. Kirish sahifasidan foydalaning.",
          'USER_EXISTS'
        );
      }

      let resolvedRole: Profile['role'] = safeAccountType;
      if (data.session) {
        const { data: profileRow } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .maybeSingle();
        if (profileRow?.role) {
          resolvedRole = parseVerifiedProfileRole(profileRow.role);
        }
        // Pause immediate session so the user verifies the in-site OTP code first, then signs in via email + password
        await supabase.auth.signOut();
      }

      const registeredProfile: Profile = {
        id: data.user.id,
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        region: 'Toshkent shahri',
        role: resolvedRole,
        accountStatus: 'active',
        emailVerified: Boolean(data.user.email_confirmed_at),
        createdAt: new Date().toISOString(),
      };
      syncLocalProfileRecord(registeredProfile);

      return {
        user: registeredProfile,
        requiresEmailVerification: true,
      };
    }

    const state = loadState();
    const exists = state.profiles.some((p) => p.email.toLowerCase() === input.email.trim().toLowerCase());
    if (exists) {
      throw new MarketplaceAuthError("Bu email manzil bilan avval ro'yxatdan o'tilgan", 'USER_EXISTS');
    }

    const newUser: Profile = {
      id: uid('user'),
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      region: 'Toshkent shahri',
      role: safeAccountType,
      accountStatus: 'active',
      emailVerified: false,
      createdAt: new Date().toISOString(),
    };
    state.profiles.push(newUser);

    if (safeAccountType === 'artisan') {
      const username = `${slugify(input.fullName)}-${Math.random().toString(36).slice(2, 5)}`;
      const artisanId = uid('artisan');
      state.artisans.push({
        id: artisanId,
        userId: newUser.id,
        username,
        fullName: newUser.fullName,
        phone: newUser.phone,
        craftSpecialty: "An'anaviy hunarmandchilik",
        experienceYears: 1,
        region: 'Toshkent shahri',
        district: 'Markaz',
        bio: '',
        verificationStatus: 'not_submitted',
        isFeatured: false,
        ratingAvg: 0,
        reviewsCount: 0,
        createdAt: newUser.createdAt,
      });
      state.shops.push({
        id: uid('shop'),
        artisanId,
        shopName: `${newUser.fullName} ustaxonasi`,
        shopSlug: username,
        description: '',
        city: 'Toshkent',
        deliveryPolicy: "O'zbekiston bo'ylab 2-5 ish kunida yetkazib beriladi",
        returnPolicy: '7 kun ichida qaytarish imkoniyati',
        isActive: true,
      });
    }

    saveState(state);
    return { user: newUser, requiresEmailVerification: true };
  },

  async markEmailVerified(email: string): Promise<void> {
    const normalized = email.trim().toLowerCase();
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { data } = await supabase.auth.getUser();
        if (data.user && (data.user.email ?? '').toLowerCase() === normalized) {
          await supabase.from('profiles').update({ email_verified: true }).eq('id', data.user.id);
        }
      } catch {
        // Non-blocking sync
      }
      return;
    }

    const state = loadState();
    const idx = state.profiles.findIndex((p) => p.email.toLowerCase() === normalized);
    if (idx !== -1 && !state.profiles[idx].emailVerified) {
      state.profiles[idx] = { ...state.profiles[idx], emailVerified: true };
      saveState(state);
    }
  },

  async logout(): Promise<void> {
    localStorage.removeItem(AUTH_SESSION_KEY);
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
  },

  async deleteAccount(): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error("Supabase klienti topilmadi.");
    }

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      throw new Error("Sessiya topilmadi. Qayta tizimga kiring.");
    }

    const res = await fetch(
      "https://ptcnpfxvtkaloabuegaw.supabase.co/functions/v1/delete-account",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || "Profilni o'chirib bo'lmadi.");
    }

    localStorage.removeItem(AUTH_SESSION_KEY);
    await supabase.auth.signOut();
  },

  async getCurrentSessionUser(): Promise<Profile | null> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return null;
      const { data: profileRow, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, avatar_url, region, role, account_status, email_verified, created_at')
        .eq('id', data.user.id)
        .maybeSingle();

      if (error || !profileRow || profileRow.account_status === 'suspended') {
        return null;
      }

      const resolvedRole = await resolveSupabaseUserRole(supabase, data.user.id, profileRow.role);
      const sessionProfile: Profile = {
        id: profileRow.id,
        fullName: profileRow.full_name || data.user.email?.split('@')[0] || 'Foydalanuvchi',
        email: profileRow.email ?? data.user.email ?? '',
        phone: profileRow.phone ?? '',
        avatarUrl: profileRow.avatar_url ?? undefined,
        region: profileRow.region ?? 'Toshkent shahri',
        role: resolvedRole,
        accountStatus: (profileRow.account_status as Profile['accountStatus']) ?? 'active',
        emailVerified: Boolean(profileRow.email_verified || data.user.email_confirmed_at),
        createdAt: profileRow.created_at ?? data.user.created_at,
      };
      syncLocalProfileRecord(sessionProfile);
      return sessionProfile;
    }

    try {
      const raw = localStorage.getItem(AUTH_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { userId?: string };
      if (!parsed.userId) return null;
      const state = loadState();
      return state.profiles.find((p) => p.id === parsed.userId) ?? null;
    } catch {
      return null;
    }
  },

  async updateProfile(
    userId: string,
    patch: Partial<Pick<Profile, 'fullName' | 'phone' | 'region' | 'avatarUrl'>>
  ): Promise<Profile> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const updates: Record<string, string | undefined> = {};
      if (typeof patch.fullName === 'string') updates.full_name = patch.fullName.trim();
      if (typeof patch.phone === 'string') updates.phone = patch.phone.trim();
      if (typeof patch.region === 'string') updates.region = patch.region;
      if (typeof patch.avatarUrl === 'string') updates.avatar_url = patch.avatarUrl;

      const { data: updated, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', userId)
        .select('id, full_name, email, phone, avatar_url, region, role, account_status, email_verified, created_at')
        .single();

      if (error || !updated) {
        throw new Error(error?.message ?? 'Profilni yangilashda xatolik yuz berdi');
      }

      return {
        id: updated.id,
        fullName: updated.full_name,
        email: updated.email,
        phone: updated.phone ?? '',
        avatarUrl: updated.avatar_url ?? undefined,
        region: updated.region ?? 'Toshkent shahri',
        role: parseVerifiedProfileRole(updated.role),
        accountStatus: (updated.account_status as Profile['accountStatus']) ?? 'active',
        emailVerified: Boolean(updated.email_verified),
        createdAt: updated.created_at,
      };
    }

    const state = loadState();
    const idx = state.profiles.findIndex((p) => p.id === userId);
    if (idx === -1) throw new Error('Foydalanuvchi topilmadi');
    state.profiles[idx] = { ...state.profiles[idx], ...patch };
    saveState(state);
    return state.profiles[idx];
  },

  toggleFavorite(userId: string, productId: string): string[] {
    const state = loadState();
    const current = new Set(state.favoritesByUser[userId] ?? []);
    if (current.has(productId)) {
      current.delete(productId);
    } else {
      current.add(productId);
    }
    state.favoritesByUser[userId] = Array.from(current);
    saveState(state);
    return state.favoritesByUser[userId];
  },

  saveAddress(userId: string, address: Omit<Address, 'id' | 'userId'>): Address {
    const state = loadState();
    if (address.isDefault) {
      state.addresses = state.addresses.map((a) => (a.userId === userId ? { ...a, isDefault: false } : a));
    }
    const created: Address = { ...address, id: uid('addr'), userId };
    state.addresses.unshift(created);
    saveState(state);
    return created;
  },

  deleteAddress(userId: string, addressId: string): void {
    const state = loadState();
    state.addresses = state.addresses.filter((a) => !(a.id === addressId && a.userId === userId));
    saveState(state);
  },

  async placeMultiArtisanCheckout(input: {
    customerId: string;
    customerName: string;
    customerPhone: string;
    deliveryRegion: string;
    deliveryAddress: string;
    deliveryMethod: DeliveryMethod;
    paymentMethod: PaymentMethod;
    customerNote?: string;
    cartItems: Array<{ productId: string; quantity: number }>;
    idempotencyKey: string;
  }): Promise<{
    checkoutReference: string;
    createdOrders: Order[];
    paymentSession: PaymentSessionResult;
  }> {
    const supabase = getSupabaseClient();
    const canUseRemoteCheckout =
      Boolean(supabase) &&
      isUuid(input.customerId) &&
      input.cartItems.every((c) => isUuid(c.productId));
    if (supabase && canUseRemoteCheckout) {
      const rpcParams = buildSupabaseCheckoutRpcParams(input);
      const { data: checkoutId, error: rpcError } = await supabase.rpc('create_marketplace_checkout', rpcParams);
      if (rpcError || !checkoutId) {
        throw new Error(rpcError?.message ?? "Buyurtmani serverda rasmiylashtirishda xatolik yuz berdi");
      }
      const [{ data: checkoutRow }, { data: orderRows }] = await Promise.all([
        supabase.from('checkouts').select('checkout_reference').eq('id', checkoutId).single(),
        supabase.from('orders').select('*, order_items(*)').eq('checkout_id', checkoutId),
      ]);
      const checkoutReference = checkoutRow?.checkout_reference ?? `HNR-${String(checkoutId).slice(0, 8).toUpperCase()}`;
      const createdOrders: Order[] = (orderRows ?? []).map((o) => ({
        id: o.id,
        orderNumber: o.order_number,
        checkoutId: o.checkout_id,
        checkoutReference,
        customerId: o.customer_id,
        customerName: o.customer_name,
        customerPhone: o.customer_phone,
        deliveryRegion: o.delivery_region,
        deliveryAddress: o.delivery_address,
        deliveryMethod: o.delivery_method,
        artisanId: o.artisan_id,
        shopName: o.shop_name ?? 'Hunarmand ustaxonasi',
        status: o.status,
        paymentStatus: o.payment_status,
        paymentMethod: o.payment_method,
        subtotalUzs: Number(o.subtotal_uzs),
        shippingFeeUzs: Number(o.shipping_fee_uzs),
        totalUzs: Number(o.total_uzs),
        customerNote: o.customer_note ?? undefined,
        items: Array.isArray(o.order_items)
          ? o.order_items.map((item: Record<string, unknown>) => ({
              id: String(item.id),
              productId: String(item.product_id),
              productName: String(item.product_name),
              unitPriceUzs: Number(item.unit_price_uzs),
              quantity: Number(item.quantity),
              lineTotalUzs: Number(item.line_total_uzs),
            }))
          : [],
        statusHistory: [{ status: o.status, at: o.created_at, note: 'Buyurtma rasmiylashtirildi' }],
        createdAt: o.created_at,
        updatedAt: o.updated_at,
      }));
      const totalUzs = createdOrders.reduce((sum, o) => sum + o.totalUzs, 0);
      const returnUrl =
        typeof window !== 'undefined' ? `${window.location.origin}/account/orders` : 'https://hunarim.uz/account/orders';
      const paymentSession = await initiatePaymentSessionInSupabase({
        checkoutId: String(checkoutId),
        checkoutReference,
        paymentMethod: input.paymentMethod,
        amountUzs: totalUzs,
        returnUrl,
      });
      return { checkoutReference, createdOrders, paymentSession };
    }

    const state = loadState();
    const existingPayment = state.payments.find((p) => p.idempotencyKey === input.idempotencyKey);
    if (existingPayment) {
      const existingOrders = state.orders.filter((o) => o.checkoutId === existingPayment.checkoutId);
      return {
        checkoutReference: existingPayment.checkoutReference,
        createdOrders: existingOrders,
        paymentSession: {
          provider: existingPayment.provider,
          mode:
            existingPayment.provider === 'manual' || existingPayment.provider === 'cash_on_delivery'
              ? 'manual'
              : 'sandbox',
          paymentUrl: null,
          checkoutReference: existingPayment.checkoutReference,
          amountUzs: existingPayment.amountUzs,
          currency: 'UZS',
        },
      };
    }

    const validation = validateAndSummarizeCart(input.cartItems, state.products);
    if (!validation.valid) {
      throw new Error(validation.errors[0]);
    }

    const groups = splitCartByArtisan(
      input.cartItems,
      state.products,
      state.shops,
      input.deliveryMethod,
      state.settings.freeShippingThresholdUzs
    );

    const checkoutId = uid('chk');
    const checkoutReference = `HNR-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;
    const now = new Date().toISOString();

    const createdOrders: Order[] = [];
    let grandTotal = 0;

    for (const group of groups) {
      const orderId = uid('ord');
      const orderNumber = `ORD-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

      for (const line of group.items) {
        const prodIdx = state.products.findIndex((p) => p.id === line.product.id);
        if (prodIdx === -1) throw new Error('Mahsulot topilmadi');
        if (state.products[prodIdx].stockQuantity < line.quantity) {
          throw new Error(`"${state.products[prodIdx].name}" omborda yetarli emas`);
        }
        state.products[prodIdx].stockQuantity -= line.quantity;
        state.products[prodIdx].salesCount += line.quantity;
        if (state.products[prodIdx].stockQuantity === 0) {
          state.products[prodIdx].status = 'out_of_stock';
        }
      }

      const initialPaymentStatus = isSandboxPaymentMethod(input.paymentMethod) ? 'pending' : 'unpaid';

      const order: Order = {
        id: orderId,
        orderNumber,
        checkoutId,
        checkoutReference,
        customerId: input.customerId,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        deliveryRegion: input.deliveryRegion,
        deliveryAddress: input.deliveryAddress,
        deliveryMethod: input.deliveryMethod,
        artisanId: group.artisanId,
        shopName: group.shopName,
        status: 'pending',
        paymentStatus: initialPaymentStatus,
        paymentMethod: input.paymentMethod,
        subtotalUzs: group.subtotalUzs,
        shippingFeeUzs: group.shippingFeeUzs,
        totalUzs: group.totalUzs,
        customerNote: input.customerNote,
        items: group.items.map((item) => ({
          id: uid('oi'),
          productId: item.product.id,
          productName: item.product.name,
          unitPriceUzs: item.product.priceUzs,
          quantity: item.quantity,
          lineTotalUzs: item.lineTotalUzs,
        })),
        statusHistory: [
          {
            status: 'pending',
            at: now,
            note: 'Buyurtma rasmiylashtirildi',
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      state.orders.unshift(order);
      createdOrders.push(order);
      grandTotal += group.totalUzs;

      const artisan = state.artisans.find((a) => a.id === group.artisanId);
      if (artisan) {
        state.notifications.unshift({
          id: uid('notif'),
          userId: artisan.userId,
          category: 'order',
          title: `Yangi buyurtma: ${orderNumber}`,
          body: `${input.customerName} sizning "${group.shopName}" do'koningizdan buyurtma berdi.`,
          linkUrl: `/artisan/orders/${order.id}`,
          isRead: false,
          createdAt: now,
        });
      }
    }

    const provider = mapPaymentMethodToProvider(input.paymentMethod);
    state.payments.unshift({
      id: uid('pay'),
      checkoutId,
      checkoutReference,
      provider,
      transactionRef: `TX-${checkoutReference}`,
      idempotencyKey: input.idempotencyKey,
      amountUzs: grandTotal,
      status: input.paymentMethod === 'cash_on_delivery' ? 'initiated' : 'pending',
      signatureVerified: false,
      createdAt: now,
    });

    state.cartsByUser[input.customerId] = [];
    saveState(state);

    const paymentSession: PaymentSessionResult = {
      provider,
      mode: provider === 'manual' || provider === 'cash_on_delivery' ? 'manual' : 'sandbox',
      paymentUrl: null,
      checkoutReference,
      amountUzs: grandTotal,
      currency: 'UZS',
      message:
        provider === 'manual' || provider === 'cash_on_delivery'
          ? undefined
          : 'Sandbox/preview mode active. Payment stays pending until verified webhook confirmation.',
    };

    return { checkoutReference, createdOrders, paymentSession };
  },

  async cancelCustomerOrder(customerId: string, orderId: string, reason: string): Promise<Order> {
    const state = loadState();
    const order = state.orders.find((o) => o.id === orderId && o.customerId === customerId);
    if (!order) throw new Error('Buyurtma topilmadi');
    if (!canCustomerCancelOrder(order)) {
      throw new Error("Tayyorlanish yoki jo'natish bosqichidagi buyurtmani bekor qilib bo'lmaydi");
    }

    const wasAlreadyCancelled = order.status === 'cancelled';
    let remoteRestored = false;

    const supabase = getSupabaseClient();
      if (!wasAlreadyCancelled && supabase && isUuid(order.id)) {
      const { error } = await supabase.rpc('cancel_order_and_restore_stock', {
        p_order_id: order.id,
        p_reason: reason || 'Xaridor tomonidan bekor qilindi',
      });
      if (error) throw error;
      remoteRestored = true;
    }

    const now = new Date().toISOString();
    const wasPaid = order.paymentStatus === 'paid';
    const baseNote = reason || 'Xaridor tomonidan bekor qilindi';
    const cancelNote = wasPaid ? `${baseNote} (to'lovni qaytarish / refund kutilmoqda)` : baseNote;

    order.status = 'cancelled';
    order.updatedAt = now;
    if (!wasAlreadyCancelled) {
      order.statusHistory.push({
        status: 'cancelled',
        at: now,
        note: cancelNote,
      });

      if (!remoteRestored) {
        for (const item of order.items) {
          const prod = state.products.find((p) => p.id === item.productId);
          if (prod) {
            prod.stockQuantity += item.quantity;
            if (prod.status === 'out_of_stock') prod.status = 'published';
          }
        }
      }
    }

    saveState(state);
    return order;
  },

  async updateArtisanOrderStatus(
    artisanId: string,
    orderId: string,
    nextStatus: OrderStatus,
    note?: string,
  ): Promise<Order> {
    const state = loadState();
    const order = state.orders.find((o) => o.id === orderId && o.artisanId === artisanId);
    if (!order) throw new Error('Buyurtma topilmadi');
    if (!canArtisanTransitionOrder(order.status, nextStatus)) {
      throw new Error("Buyurtma holatini bu bosqichga o'tkazib bo'lmaydi");
    }

    const wasAlreadyCancelled = order.status === 'cancelled';
    let remoteRestored = false;

    const supabase = getSupabaseClient();
    if (
      nextStatus === 'cancelled' &&
      !wasAlreadyCancelled &&
      supabase && isUuid(order.id)
    ) {
      const { error } = await supabase.rpc('cancel_order_and_restore_stock', {
        p_order_id: order.id,
        p_reason: note ?? 'Usta tomonidan bekor qilindi',
      });
      if (error) throw error;
      remoteRestored = true;
    }

    const now = new Date().toISOString();
    order.status = nextStatus;
    order.updatedAt = now;
    order.statusHistory.push({
      status: nextStatus,
      at: now,
      note: note ?? `Holat yangilandi: ${nextStatus}`,
    });

    if (nextStatus === 'cancelled' && !wasAlreadyCancelled && !remoteRestored) {
      for (const item of order.items) {
        const prod = state.products.find((p) => p.id === item.productId);
        if (prod) {
          prod.stockQuantity += item.quantity;
          if (prod.status === 'out_of_stock') prod.status = 'published';
        }
      }
    }

    saveState(state);
    return order;
  },

  submitReview(input: {
    productId: string;
    customerId: string;
    customerName: string;
    rating: number;
    comment: string;
  }): Review {
    const state = loadState();
    const product = state.products.find((p) => p.id === input.productId);
    if (!product) throw new Error('Mahsulot topilmadi');

    const deliveredOrder = state.orders.find(
      (o) =>
        o.customerId === input.customerId &&
        o.status === 'delivered' &&
        o.items.some((i) => i.productId === input.productId)
    );
    if (!deliveredOrder) {
      throw new Error("Sharh qoldirish uchun ushbu mahsulotni xarid qilib, qabul qilgan bo'lishingiz kerak");
    }

    const review: Review = {
      id: uid('rev'),
      productId: product.id,
      artisanId: product.artisanId,
      customerId: input.customerId,
      customerName: input.customerName,
      orderId: deliveredOrder.id,
      rating: input.rating,
      comment: input.comment.trim(),
      isPublished: true,
      createdAt: new Date().toISOString(),
    };

    state.reviews.unshift(review);
    const productReviews = state.reviews.filter((r) => r.productId === product.id && r.isPublished);
    product.reviewsCount = productReviews.length;
    product.ratingAvg = Number(
      (productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length).toFixed(1)
    );

    saveState(state);
    return review;
  },

  async saveArtisanOnboardingAndShop(
    userId: string,
    payload: ArtisanProfileFormData & { shopDescription?: string }
  ): Promise<{ artisan: ArtisanProfile; shop: ArtisanShop }> {
    const validation = validateArtisanProfileForm(payload);
    if (!validation.valid) {
      const firstErr = Object.values(validation.errors).find(Boolean);
      throw new Error(firstErr ?? "Hunarmand profili ma'lumotlarini tekshiring");
    }

    const normalizedPhone = normalizeUzPhone(payload.phone);
    const remote = await saveArtisanOnboardingInSupabase(userId, payload);

    const state = loadState();
    const existingForUser = state.artisans.filter((a) => a.userId === userId);
    let artisan = existingForUser.find((a) => isUuid(a.id)) ?? existingForUser[0];
    const username =
      remote?.artisan.username || slugify(payload.shopName || payload.fullName) || `usta-${Date.now()}`;

    if (!artisan) {
      artisan = remote?.artisan ?? {
        id: uid('artisan'),
        userId,
        username,
        fullName: payload.fullName.trim(),
        phone: normalizedPhone,
        craftSpecialty: payload.specialty.trim(),
        experienceYears: payload.experienceYears || 1,
        region: payload.region,
        district: payload.district.trim(),
        bio: payload.bio.trim(),
        avatarUrl: payload.avatarUrl,
        telegramUsername: payload.telegramUsername?.trim() || undefined,
        instagramUrl: payload.instagramUrl?.trim() || undefined,
        verificationStatus: 'not_submitted',
        isFeatured: false,
        ratingAvg: 0,
        reviewsCount: 0,
        createdAt: new Date().toISOString(),
      };
    } else {
      artisan = {
        ...artisan,
        ...(remote?.artisan ?? {}),
        id: remote?.artisan.id ?? artisan.id,
        userId,
        fullName: payload.fullName.trim(),
        phone: normalizedPhone,
        region: payload.region,
        district: payload.district.trim(),
        craftSpecialty: payload.specialty.trim(),
        experienceYears: payload.experienceYears || artisan.experienceYears || 1,
        bio: payload.bio.trim(),
        telegramUsername: payload.telegramUsername?.trim() || undefined,
        instagramUrl: payload.instagramUrl?.trim() || undefined,
        ...(payload.avatarUrl ? { avatarUrl: payload.avatarUrl } : {}),
      };
    }

    const oldArtisanIds = new Set(existingForUser.map((a) => a.id));
    oldArtisanIds.add(artisan.id);
    state.artisans = [artisan, ...state.artisans.filter((a) => a.userId !== userId)];

    const existingShop = state.shops.find((s) => oldArtisanIds.has(s.artisanId));
    const shopDescription =
      payload.shopDescription?.trim() ||
      payload.bio.trim() ||
      `${payload.shopName.trim()} — milliy hunarmandchilik ustaxonasi`;

    const shop: ArtisanShop = existingShop
      ? {
          ...existingShop,
          ...(remote?.shop ?? {}),
          id: remote?.shop.id ?? existingShop.id,
          artisanId: artisan.id,
          shopName: payload.shopName.trim(),
          shopSlug: remote?.shop.shopSlug || slugify(payload.shopName) || existingShop.shopSlug,
          description: shopDescription,
          city: payload.district.trim(),
        }
      : remote?.shop ?? {
          id: uid('shop'),
          artisanId: artisan.id,
          shopName: payload.shopName.trim(),
          shopSlug: slugify(payload.shopName),
          description: shopDescription,
          city: payload.district.trim(),
          deliveryPolicy: "O'zbekiston bo'ylab 2-5 ish kunida yetkazib beriladi",
          returnPolicy: '7 kun ichida qaytarish imkoniyati',
          isActive: true,
        };

    state.shops = [shop, ...state.shops.filter((s) => !oldArtisanIds.has(s.artisanId))];

    const profileIdx = state.profiles.findIndex((p) => p.id === userId);
    if (profileIdx !== -1) {
      state.profiles[profileIdx].fullName = payload.fullName.trim();
      state.profiles[profileIdx].phone = normalizedPhone;
      state.profiles[profileIdx].region = payload.region;
      if (payload.avatarUrl) state.profiles[profileIdx].avatarUrl = payload.avatarUrl;
      if (state.profiles[profileIdx].role === 'customer') {
        state.profiles[profileIdx].role = 'artisan';
      }
    }

    saveState(state);
    return { artisan, shop };
  },

  submitArtisanVerification(
    artisanId: string,
    input: { documentType: string; documentNumber: string; documentFileName: string; notes?: string }
  ): ArtisanVerification {
    const state = loadState();
    const artisan = state.artisans.find((a) => a.id === artisanId);
    if (!artisan) throw new Error('Hunarmand profili topilmadi');

    artisan.verificationStatus = 'pending';
    const verification: ArtisanVerification = {
      id: uid('ver'),
      artisanId,
      documentType: input.documentType,
      documentNumber: input.documentNumber,
      documentFileName: input.documentFileName,
      notes: input.notes,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    state.verifications.unshift(verification);

    const adminUsers = state.profiles.filter((p) => p.role === 'admin');
    for (const adm of adminUsers) {
      state.notifications.unshift({
        id: uid('notif'),
        userId: adm.id,
        category: 'verification',
        title: 'Yangi tasdiqlash arizasi',
        body: `${artisan.fullName} hunarmand sifatida tasdiqlash hujjatlarini yubordi.`,
        linkUrl: '/admin/verifications',
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }

    saveState(state);
    return verification;
  },

  async saveProductListing(artisanId: string, input: ProductListingFormData): Promise<Product> {
    const validation = validateProductListingForm(input);
    if (!validation.valid) {
      const firstErr = Object.values(validation.errors).find(Boolean);
      throw new Error(firstErr ?? "E'lon maydonlarini to'g'ri to'ldiring");
    }

    const state = loadState();
    const artisan = state.artisans.find((a) => a.id === artisanId);
    const shop = state.shops.find((s) => s.artisanId === artisanId);
    if (!artisan || !shop) {
      throw new Error("Avval hunarmand profilingizni to'ldiring");
    }

    const region = input.region?.trim() || artisan.region;
    const remoteProduct = await upsertProductListingInSupabase(artisanId, shop.id, input, region);

    // Zero-Spam rule: newly created or edited listings ALWAYS enter pending_moderation
    const forcedStatus: ProductStatus = 'pending_moderation';
    const deliverySummary =
      input.deliveryOptions.length > 0
        ? input.deliveryOptions
            .map((d) => (d === 'pickup' ? "O'zi olib ketish" : d === 'postal' ? 'BTS / pochta' : 'Kuryer orqali'))
            .join(', ')
        : "O'zbekiston bo'ylab yetkazib beriladi";

    if (input.id) {
      const idx = state.products.findIndex((p) => p.id === input.id && p.artisanId === artisanId);
      if (idx === -1 && !remoteProduct) throw new Error("E'lon topilmadi");
      const base = idx !== -1 ? state.products[idx] : remoteProduct!;
      const updatedProduct: Product = {
        ...base,
        ...(remoteProduct ?? {}),
        categoryId: input.categoryId,
        name: input.title.trim(),
        slug: remoteProduct?.slug || slugify(input.title) || base.slug,
        description: input.description.trim(),
        priceUzs: input.priceUzs,
        stockQuantity: input.madeToOrder ? Math.max(0, input.stockQuantity) : Math.max(1, input.stockQuantity),
        madeToOrder: input.madeToOrder,
        materials: input.materials?.trim() || base.materials || "Tabiiy hunarmandchilik materiallari",
        dimensions: input.dimensions?.trim() || undefined,
        weightGrams: input.weightGrams,
        handmadeNote: input.handmadeNote?.trim() || base.handmadeNote || "100% qo'lda tayyorlangan",
        leadTimeText: input.leadTimeText.trim(),
        deliveryOptions: [...input.deliveryOptions],
        shippingInfo: `${input.leadTimeText.trim()} · ${deliverySummary}`,
        region,
        images: [...input.images],
        status: forcedStatus,
        rejectionReason: undefined,
        moderationNote: undefined,
      };
      if (idx !== -1) {
        state.products[idx] = updatedProduct;
      } else {
        state.products.unshift(updatedProduct);
      }
      saveState(state);
      return updatedProduct;
    }

    const created: Product = remoteProduct
      ? { ...remoteProduct, status: forcedStatus, rejectionReason: undefined, moderationNote: undefined }
      : {
          id: uid('prod'),
          artisanId,
          shopId: shop.id,
          categoryId: input.categoryId,
          name: input.title.trim(),
          slug: `${slugify(input.title)}-${Math.random().toString(36).slice(2, 6)}`,
          description: input.description.trim(),
          priceUzs: input.priceUzs,
          stockQuantity: input.madeToOrder ? Math.max(0, input.stockQuantity) : Math.max(1, input.stockQuantity),
          madeToOrder: input.madeToOrder,
          materials: input.materials?.trim() || "Tabiiy hunarmandchilik materiallari",
          dimensions: input.dimensions?.trim() || undefined,
          weightGrams: input.weightGrams,
          handmadeNote: input.handmadeNote?.trim() || "100% qo'lda tayyorlangan",
          productionDays: 3,
          leadTimeText: input.leadTimeText.trim(),
          deliveryOptions: [...input.deliveryOptions],
          shippingInfo: `${input.leadTimeText.trim()} · ${deliverySummary}`,
          region,
          status: forcedStatus,
          isFeatured: false,
          images: [...input.images],
          viewsCount: 0,
          salesCount: 0,
          ratingAvg: 0,
          reviewsCount: 0,
          createdAt: new Date().toISOString(),
        };

    state.products.unshift(created);
    saveState(state);
    return created;
  },

  async toggleArtisanProductActive(artisanId: string, productId: string): Promise<Product> {
    const state = loadState();
    const prod = state.products.find((p) => p.id === productId && p.artisanId === artisanId);
    if (!prod) throw new Error("E'lon topilmadi");
    const nextStatus: 'archived' | 'pending_moderation' =
      prod.status === 'archived' || prod.status === 'out_of_stock' ? 'pending_moderation' : 'archived';
    prod.status = nextStatus;
    if (nextStatus === 'pending_moderation') {
      prod.rejectionReason = undefined;
      prod.moderationNote = undefined;
    }
    saveState(state);
    await setProductListingStatusByOwnerInSupabase(artisanId, productId, nextStatus);
    return prod;
  },

  async deleteArtisanProduct(artisanId: string, productId: string): Promise<void> {
    const state = loadState();
    const prod = state.products.find((p) => p.id === productId && p.artisanId === artisanId);
    if (!prod) throw new Error("E'lon topilmadi yoki sizga tegishli emas");
    state.products = state.products.filter((p) => !(p.id === productId && p.artisanId === artisanId));
    saveState(state);
    await deleteProductListingInSupabase(artisanId, productId);
  },

  sendMessage(input: {
    senderId: string;
    senderName: string;
    customerId: string;
    customerName: string;
    artisanId: string;
    productId?: string;
    productName?: string;
    body: string;
  }): { conversation: Conversation; message: Message } {
    const state = loadState();
    const artisan = state.artisans.find((a) => a.id === input.artisanId);
    const shop = state.shops.find((s) => s.artisanId === input.artisanId);
    if (!artisan) throw new Error('Hunarmand topilmadi');

    let conv = state.conversations.find(
      (c) =>
        c.customerId === input.customerId &&
        c.artisanId === input.artisanId &&
        (c.productId ?? '') === (input.productId ?? '')
    );

    const now = new Date().toISOString();
    if (!conv) {
      conv = {
        id: uid('conv'),
        customerId: input.customerId,
        customerName: input.customerName,
        artisanId: input.artisanId,
        artisanName: artisan.fullName,
        shopName: shop?.shopName ?? artisan.fullName,
        productId: input.productId,
        productName: input.productName,
        lastMessageAt: now,
      };
      state.conversations.unshift(conv);
    } else {
      conv.lastMessageAt = now;
    }

    const msg: Message = {
      id: uid('msg'),
      conversationId: conv.id,
      senderId: input.senderId,
      senderName: input.senderName,
      body: input.body.trim(),
      isRead: false,
      createdAt: now,
    };
    state.messages.push(msg);

    const recipientUserId = input.senderId === input.customerId ? artisan.userId : input.customerId;
    state.notifications.unshift({
      id: uid('notif'),
      userId: recipientUserId,
      category: 'message',
      title: `Yangi xabar: ${input.senderName}`,
      body: input.body.trim().slice(0, 90),
      linkUrl: input.senderId === input.customerId ? '/artisan/messages' : '/account/messages',
      isRead: false,
      createdAt: now,
    });

    saveState(state);
    return { conversation: conv, message: msg };
  },

  markNotificationRead(userId: string, notificationId?: string): void {
    const state = loadState();
    state.notifications = state.notifications.map((n) => {
      if (n.userId !== userId) return n;
      if (!notificationId || n.id === notificationId) {
        return { ...n, isRead: true };
      }
      return n;
    });
    saveState(state);
  },

  submitReport(input: {
    reporterId?: string;
    reporterName: string;
    targetType: ReportItem['targetType'];
    targetId?: string;
    reason: string;
    description: string;
  }): ReportItem {
    const state = loadState();
    const report: ReportItem = {
      id: uid('rep'),
      reporterId: input.reporterId,
      reporterName: input.reporterName,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      description: input.description,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    state.reports.unshift(report);
    saveState(state);
    return report;
  },

  submitSupportTicket(input: {
    userId?: string;
    name: string;
    email: string;
    subject: string;
    message: string;
  }): SupportTicket {
    const state = loadState();
    const ticket: SupportTicket = {
      id: uid('sup'),
      userId: input.userId,
      name: input.name,
      email: input.email,
      subject: input.subject,
      message: input.message,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    state.supportTickets.unshift(ticket);
    saveState(state);
    return ticket;
  },

  // SERVER-VERIFIED ADMIN OPERATIONS
  adminReviewVerification(actor: Profile, verificationId: string, approve: boolean, rejectionReason?: string): void {
    if (!isVerifiedAdmin(actor)) throw new Error("Faqat ma'muriyat vakili tasdiqlay oladi");
    const state = loadState();
    const ver = state.verifications.find((v) => v.id === verificationId);
    if (!ver) throw new Error('Ariza topilmadi');
    const artisan = state.artisans.find((a) => a.id === ver.artisanId);
    if (!artisan) throw new Error('Hunarmand topilmadi');

    const now = new Date().toISOString();
    ver.status = approve ? 'approved' : 'rejected';
    ver.rejectionReason = approve ? undefined : rejectionReason ?? 'Hujjatlar talabga javob bermadi';
    ver.reviewedBy = actor.id;
    ver.reviewedAt = now;
    artisan.verificationStatus = approve ? 'approved' : 'rejected';

    state.notifications.unshift({
      id: uid('notif'),
      userId: artisan.userId,
      category: 'verification',
      title: approve ? 'Hunarmandlik arizangiz tasdiqlandi' : 'Hunarmandlik arizangiz rad etildi',
      body: approve
        ? "Tabriklaymiz! Do'koningiz tasdiqlangan usta maqomini oldi."
        : ver.rejectionReason ?? 'Hujjatlarni qayta tekshirib yuboring.',
      linkUrl: '/artisan/verification',
      isRead: false,
      createdAt: now,
    });

    state.auditLogs.unshift({
      id: uid('aud'),
      actorId: actor.id,
      actorName: actor.fullName,
      action: approve ? 'verify_artisan' : 'reject_artisan',
      entityType: 'artisan',
      entityId: artisan.id,
      note: approve ? 'Ariza tasdiqlandi' : ver.rejectionReason,
      createdAt: now,
    });

    saveState(state);
  },

  async adminModerateProduct(
    actor: Profile,
    productId: string,
    nextStatus: ProductStatus,
    note?: string
  ): Promise<Product> {
    if (!isVerifiedAdmin(actor)) throw new Error("Ruxsat yo'q");
    const trimmedNote = note?.trim();
    const effectiveReason =
      nextStatus === 'rejected'
        ? trimmedNote || "Moderator tomonidan bekor qilindi / rad etildi"
        : undefined;

    const remoteRes = await moderateProductListingInSupabase(productId, nextStatus, effectiveReason);
    if (!remoteRes.ok) {
      throw new Error(remoteRes.error ?? "Bazadagi e'lon holatini yangilab bo'lmadi");
    }

    const state = loadState();
    let product = state.products.find((p) => p.id === productId);
    if (!product && remoteRes.product) {
      product = { ...remoteRes.product };
      state.products.unshift(product);
    }
    if (!product) {
      throw new Error('Mahsulot topilmadi');
    }

    if (remoteRes.product) {
      Object.assign(product, remoteRes.product);
    }
    product.status = nextStatus;
    if (nextStatus !== 'published') {
      product.isFeatured = false;
    }
    product.moderationNote = effectiveReason;
    product.rejectionReason = nextStatus === 'rejected' ? effectiveReason : undefined;

    const artisan = state.artisans.find((a) => a.id === product.artisanId);
    const now = new Date().toISOString();

    if (artisan) {
      const title =
        nextStatus === 'published'
          ? `E'loningiz tasdiqlandi: ${product.name}`
          : nextStatus === 'rejected'
          ? `E'loningiz rad etildi: ${product.name}`
          : `Mahsulot holati yangilandi: ${product.name}`;
      const body =
        nextStatus === 'published'
          ? "E'loningiz moderator tekshiruvidan o'tdi va endi katalogda ko'rinadi."
          : nextStatus === 'rejected'
          ? `Sabab: ${effectiveReason}`
          : effectiveReason ?? `Mahsulotingiz holati yangilandi.`;

      state.notifications.unshift({
        id: uid('notif'),
        userId: artisan.userId,
        category: 'moderation',
        title,
        body,
        linkUrl: '/dashboard/listings',
        isRead: false,
        createdAt: now,
      });
    }

    state.auditLogs.unshift({
      id: uid('aud'),
      actorId: actor.id,
      actorName: actor.fullName,
      action: 'moderate_product',
      entityType: 'product',
      entityId: productId,
      note: `${nextStatus}${effectiveReason ? ` — ${effectiveReason}` : ''}`,
      createdAt: now,
    });
    saveState(state);
    return product;
  },

  adminToggleFeaturedProduct(actor: Profile, productId: string): void {
    if (!isVerifiedAdmin(actor)) throw new Error("Ruxsat yo'q");
    const state = loadState();
    const product = state.products.find((p) => p.id === productId);
    if (!product) throw new Error('Mahsulot topilmadi');
    product.isFeatured = !product.isFeatured;
    state.auditLogs.unshift({
      id: uid('aud'),
      actorId: actor.id,
      actorName: actor.fullName,
      action: 'toggle_featured_product',
      entityType: 'product',
      entityId: productId,
      note: product.isFeatured ? 'Tanlanganlarga qo‘shildi' : 'Tanlanganlardan olindi',
      createdAt: new Date().toISOString(),
    });
    saveState(state);
  },

  adminToggleFeaturedArtisan(actor: Profile, artisanId: string): void {
    if (!isVerifiedAdmin(actor)) throw new Error("Ruxsat yo'q");
    const state = loadState();
    const artisan = state.artisans.find((a) => a.id === artisanId);
    if (!artisan) throw new Error('Hunarmand topilmadi');
    artisan.isFeatured = !artisan.isFeatured;
    state.auditLogs.unshift({
      id: uid('aud'),
      actorId: actor.id,
      actorName: actor.fullName,
      action: 'toggle_featured_artisan',
      entityType: 'artisan',
      entityId: artisanId,
      note: artisan.isFeatured ? 'Tanlangan ustalarga qo‘shildi' : 'Tanlangan ustalardan olindi',
      createdAt: new Date().toISOString(),
    });
    saveState(state);
  },

  async adminSetAccountStatus(
    actor: Profile,
    targetUserId: string,
    status: 'active' | 'suspended'
  ): Promise<void> {
    if (!isVerifiedAdmin(actor)) throw new Error("Ruxsat yo'q");

    const remoteRes = await updateProfileAccountStatusByAdminInSupabase(targetUserId, status);
    if (!remoteRes.ok) {
      throw new Error(remoteRes.error ?? "Foydalanuvchi holatini yangilab bo'lmadi");
    }

    const state = loadState();
    const profile = state.profiles.find((p) => p.id === targetUserId);
    if (!profile) throw new Error('Foydalanuvchi topilmadi');
    profile.accountStatus = status;
    state.auditLogs.unshift({
      id: uid('aud'),
      actorId: actor.id,
      actorName: actor.fullName,
      action: status === 'suspended' ? 'suspend_account' : 'restore_account',
      entityType: 'profile',
      entityId: targetUserId,
      note: `Hisob holati: ${status}`,
      createdAt: new Date().toISOString(),
    });
    saveState(state);
  },

  adminSaveCategory(actor: Profile, category: Omit<Category, 'id'> & { id?: string }): void {
    if (!isVerifiedAdmin(actor)) throw new Error("Ruxsat yo'q");
    const state = loadState();
    if (category.id) {
      const idx = state.categories.findIndex((c) => c.id === category.id);
      if (idx !== -1) state.categories[idx] = { ...state.categories[idx], ...category };
    } else {
      state.categories.push({ ...category, id: uid('cat'), slug: slugify(category.name) });
    }
    state.auditLogs.unshift({
      id: uid('aud'),
      actorId: actor.id,
      actorName: actor.fullName,
      action: 'manage_category',
      entityType: 'category',
      entityId: category.id ?? category.name,
      note: category.name,
      createdAt: new Date().toISOString(),
    });
    saveState(state);
  },

  adminUpdateReportStatus(actor: Profile, reportId: string, status: ReportItem['status']): void {
    if (!isVerifiedAdmin(actor)) throw new Error("Ruxsat yo'q");
    const state = loadState();
    const rep = state.reports.find((r) => r.id === reportId);
    if (rep) rep.status = status;
    state.auditLogs.unshift({
      id: uid('aud'),
      actorId: actor.id,
      actorName: actor.fullName,
      action: 'update_report',
      entityType: 'report',
      entityId: reportId,
      note: status,
      createdAt: new Date().toISOString(),
    });
    saveState(state);
  },

  adminReplySupportTicket(actor: Profile, ticketId: string, reply: string): void {
    if (!isVerifiedAdmin(actor)) throw new Error("Ruxsat yo'q");
    const state = loadState();
    const ticket = state.supportTickets.find((t) => t.id === ticketId);
    if (ticket) {
      ticket.adminReply = reply;
      ticket.status = 'answered';
    }
    saveState(state);
  },

  adminUpdatePlatformSettings(actor: Profile, settings: PlatformSettings): void {
    if (!isVerifiedAdmin(actor)) throw new Error("Ruxsat yo'q");
    const state = loadState();
    state.settings = settings;
    state.auditLogs.unshift({
      id: uid('aud'),
      actorId: actor.id,
      actorName: actor.fullName,
      action: 'update_platform_settings',
      entityType: 'settings',
      entityId: 'global',
      note: `Komissiya: ${settings.commissionPercent}%`,
      createdAt: new Date().toISOString(),
    });
    saveState(state);
  },

  adminSimulatePaymentWebhook(actor: Profile, paymentId: string, action: 'complete' | 'refund'): void {
    if (!isVerifiedAdmin(actor)) throw new Error("Ruxsat yo'q");
    const state = loadState();
    const payment = state.payments.find((p) => p.id === paymentId);
    if (!payment) throw new Error("To'lov yozuvi topilmadi");
    if (!isOnlinePaymentProvider(payment.provider)) {
      throw new Error("Ushbu to'lov usuli webhook orqali boshqarilmaydi");
    }
    const checkoutOrders = state.orders.filter((o) => o.checkoutId === payment.checkoutId);
    const storedOrdersTotalUzs = checkoutOrders.reduce((sum, o) => sum + o.totalUzs, 0);
    const decision = evaluatePaymentWebhookDecision({
      payment: {
        id: payment.id,
        provider: payment.provider,
        checkoutId: payment.checkoutId,
        amountUzs: payment.amountUzs,
        currency: 'UZS',
        status: payment.status,
      },
      storedOrdersTotalUzs,
      orders: checkoutOrders.map((o) => ({
        id: o.id,
        status: o.status,
        paymentStatus: o.paymentStatus,
      })),
      event: {
        provider: payment.provider,
        eventId: `admin-sim:${payment.id}:${action}`,
        transactionRef: payment.transactionRef,
        checkoutId: payment.checkoutId,
        action,
        amountUzs: payment.amountUzs,
        currency: 'UZS',
        timestamp: new Date().toISOString(),
        signatureScheme: 'hmac_sha256',
        rawSummary: {},
      },
      signatureVerified: true,
    });
    if (!decision.accepted) {
      throw new Error(decision.reason ?? "To'lov holatini o'zgartirib bo'lmaydi");
    }
    if (decision.idempotent) {
      return;
    }

    const now = new Date().toISOString();
    payment.status = decision.nextPaymentStatus;
    payment.signatureVerified = true;
    payment.reconciledAt = now;

    state.orders = state.orders.map((o) =>
      o.checkoutId === payment.checkoutId && o.status !== 'refunded' && o.status !== 'cancelled'
        ? {
            ...o,
            paymentStatus: decision.nextOrderPaymentStatus ?? o.paymentStatus,
            ...(decision.nextOrderStatus ? { status: decision.nextOrderStatus } : {}),
            updatedAt: now,
          }
        : o
    );

    state.auditLogs.unshift({
      id: uid('aud'),
      actorId: actor.id,
      actorName: actor.fullName,
      action: `payment_${action}`,
      entityType: 'payment',
      entityId: paymentId,
      note: payment.transactionRef,
      createdAt: now,
    });
    saveState(state);
  },

  subscribeNewsletter(email: string): { email: string; subscribedAt: string } {
    const normalized = email.trim().toLowerCase();
    if (!isValidEmail(normalized)) {
      throw new Error("To'g'ri email manzilini kiriting");
    }
    const key = 'hunarim_uz_newsletter_v1';
    let list: Array<{ email: string; subscribedAt: string }> = [];
    try {
      const raw = localStorage.getItem(key);
      list = raw ? (JSON.parse(raw) as Array<{ email: string; subscribedAt: string }>) : [];
    } catch {
      list = [];
    }
    const existing = list.find((item) => item.email === normalized);
    if (existing) return existing;
    const created = { email: normalized, subscribedAt: new Date().toISOString() };
    list.unshift(created);
    localStorage.setItem(key, JSON.stringify(list));
    return created;
  },
};
