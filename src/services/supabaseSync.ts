import { getSupabaseClient } from '../lib/supabase';
import type {
  ArtisanProfile,
  ArtisanProfileFormData,
  ArtisanShop,
  Category,
  DeliveryMethod,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductListingFormData,
  ProductStatus,
  Profile,
} from '../types/marketplace';
import { slugify } from '../utils/format';
import { normalizeUzPhone, validateImageFileMetadata } from '../utils/listingValidation';
import {
  isUuid,
  parseVerifiedProfileRole,
  type SeedProductModerationOverride,
} from '../utils/marketplaceLogic';
import {
  isValidSafePaymentUrl,
  mapPaymentMethodToProvider,
  type PaymentSessionResult,
} from '../payments/paymentCore';

export interface SupabaseCheckoutRpcParams {
  p_customer_name: string;
  p_customer_phone: string;
  p_delivery_region: string;
  p_delivery_address: string;
  p_delivery_method: DeliveryMethod;
  p_payment_method: PaymentMethod;
  p_items: Array<{ product_id: string; quantity: number }>;
  p_idempotency_key: string;
}

export function buildSupabaseCheckoutRpcParams(input: {
  customerName: string;
  customerPhone: string;
  deliveryRegion: string;
  deliveryAddress: string;
  deliveryMethod: DeliveryMethod;
  paymentMethod: PaymentMethod;
  cartItems: Array<{ productId: string; quantity: number }>;
  idempotencyKey: string;
}): SupabaseCheckoutRpcParams {
  return {
    p_customer_name: input.customerName.trim(),
    p_customer_phone: input.customerPhone.trim(),
    p_delivery_region: input.deliveryRegion,
    p_delivery_address: input.deliveryAddress.trim(),
    p_delivery_method: input.deliveryMethod,
    p_payment_method: input.paymentMethod,
    p_items: input.cartItems.map((c) => ({ product_id: c.productId, quantity: c.quantity })),
    p_idempotency_key: input.idempotencyKey,
  };
}

function mapSupabaseArtisan(a: Record<string, unknown>): ArtisanProfile {
  return {
    id: String(a.id),
    userId: String(a.user_id),
    username: String(a.username),
    fullName: String(a.full_name || a.username || 'Hunarmand'),
    phone: typeof a.phone === 'string' ? a.phone : '',
    craftSpecialty: String(a.craft_specialty ?? ''),
    experienceYears: Number(a.experience_years ?? 1),
    region: String(a.region ?? 'Toshkent shahri'),
    district: String(a.district ?? ''),
    bio: String(a.bio ?? ''),
    avatarUrl: typeof a.avatar_url === 'string' ? a.avatar_url : undefined,
    telegramUsername: typeof a.telegram_username === 'string' ? a.telegram_username : undefined,
    instagramUrl: typeof a.instagram_url === 'string' ? a.instagram_url : undefined,
    verificationStatus: (a.verification_status as ArtisanProfile['verificationStatus']) ?? 'not_submitted',
    isFeatured: Boolean(a.is_featured),
    ratingAvg: Number(a.rating_avg ?? 0),
    reviewsCount: Number(a.reviews_count ?? 0),
    createdAt: String(a.created_at ?? new Date().toISOString()),
  };
}

function mapSupabaseShop(s: Record<string, unknown>): ArtisanShop {
  return {
    id: String(s.id),
    artisanId: String(s.artisan_id),
    shopName: String(s.shop_name),
    shopSlug: String(s.shop_slug),
    description: String(s.description ?? ''),
    bannerUrl: typeof s.banner_url === 'string' ? s.banner_url : undefined,
    logoUrl: typeof s.logo_url === 'string' ? s.logo_url : undefined,
    city: String(s.city ?? ''),
    deliveryPolicy: String(s.delivery_policy ?? "O'zbekiston bo'ylab 2-5 ish kunida yetkazib beriladi"),
    returnPolicy: String(s.return_policy ?? '7 kun ichida qaytarish imkoniyati'),
    isActive: Boolean(s.is_active ?? true),
  };
}

function mapSupabaseProduct(p: Record<string, unknown>): Product {
  const rawImages = Array.isArray(p.product_images)
    ? (p.product_images as Array<Record<string, unknown>>)
    : [];
  const imgs = [...rawImages]
    .sort((x, y) => Number(x.sort_order ?? 0) - Number(y.sort_order ?? 0))
    .map((img) => String(img.image_url));

  const deliveryOptions = Array.isArray(p.delivery_options)
    ? (p.delivery_options as DeliveryMethod[])
    : undefined;

  return {
    id: String(p.id),
    artisanId: String(p.artisan_id),
    shopId: String(p.shop_id),
    categoryId: String(p.category_id),
    name: String(p.name),
    slug: String(p.slug),
    description: String(p.description ?? ''),
    priceUzs: Number(p.price_uzs),
    stockQuantity: Number(p.stock_quantity ?? 0),
    madeToOrder: Boolean(p.made_to_order),
    materials: String(p.materials ?? ''),
    dimensions: typeof p.dimensions === 'string' ? p.dimensions : undefined,
    weightGrams: typeof p.weight_grams === 'number' ? p.weight_grams : undefined,
    handmadeNote: String(p.handmade_note ?? "Qo'lda tayyorlangan"),
    productionDays: Number(p.production_days ?? 3),
    leadTimeText: typeof p.lead_time_text === 'string' ? p.lead_time_text : undefined,
    deliveryOptions,
    shippingInfo: String(p.shipping_info ?? "O'zbekiston bo'ylab yetkazib beriladi"),
    region: String(p.region ?? 'Toshkent shahri'),
    status: (p.status as ProductStatus) ?? 'pending_moderation',
    moderationNote: typeof p.moderation_note === 'string' ? p.moderation_note : undefined,
    rejectionReason: typeof p.rejection_reason === 'string' ? p.rejection_reason : undefined,
    isFeatured: Boolean(p.is_featured),
    images: imgs,
    viewsCount: Number(p.views_count ?? 0),
    salesCount: Number(p.sales_count ?? 0),
    ratingAvg: Number(p.rating_avg ?? 0),
    reviewsCount: Number(p.reviews_count ?? 0),
    createdAt: String(p.created_at ?? new Date().toISOString()),
  };
}

function resolveRolePrecedence(
  profileRole: unknown,
  extraRoles?: string[]
): Profile['role'] {
  const roles = new Set<string>();
  if (typeof profileRole === 'string') roles.add(profileRole);
  for (const r of extraRoles ?? []) {
    if (typeof r === 'string') roles.add(r);
  }
  if (roles.has('admin')) return 'admin';
  if (roles.has('artisan')) return 'artisan';
  return parseVerifiedProfileRole(profileRole);
}

function mapSupabaseProfile(
  row: Record<string, unknown>,
  extraRoles?: string[]
): Profile {
  const email = typeof row.email === 'string' ? row.email.trim().toLowerCase() : '';
  const rawName = typeof row.full_name === 'string' ? row.full_name.trim() : '';
  return {
    id: String(row.id),
    fullName: rawName || (email ? email.split('@')[0] : 'Foydalanuvchi'),
    email,
    phone: typeof row.phone === 'string' ? row.phone : '',
    avatarUrl: typeof row.avatar_url === 'string' ? row.avatar_url : undefined,
    region: typeof row.region === 'string' && row.region.trim() ? row.region : 'Toshkent shahri',
    role: resolveRolePrecedence(row.role, extraRoles),
    accountStatus:
      row.account_status === 'suspended' || row.account_status === 'pending'
        ? row.account_status
        : 'active',
    emailVerified: Boolean(row.email_verified),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error("Faylni o'qib bo'lmadi"));
    reader.readAsDataURL(file);
  });
}

const SEED_MODERATION_SETTINGS_KEY = 'seed_product_moderation_overrides';

function parseSeedOverrides(rawValue: unknown): Record<string, SeedProductModerationOverride> {
  if (!rawValue || typeof rawValue !== 'object' || Array.isArray(rawValue)) return {};
  const result: Record<string, SeedProductModerationOverride> = {};
  for (const [id, entry] of Object.entries(rawValue as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const status = rec.status as ProductStatus | undefined;
    if (
      status === 'draft' ||
      status === 'pending_moderation' ||
      status === 'published' ||
      status === 'rejected' ||
      status === 'archived' ||
      status === 'out_of_stock'
    ) {
      result[id] = {
        status,
        isFeatured: status === 'published' ? Boolean(rec.isFeatured) : false,
        rejectionReason: typeof rec.rejectionReason === 'string' ? rec.rejectionReason : undefined,
        moderationNote: typeof rec.moderationNote === 'string' ? rec.moderationNote : undefined,
        updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : undefined,
      };
    }
  }
  return result;
}

export async function fetchPublicCatalogFromSupabase(): Promise<{
  categories: Category[];
  artisans: ArtisanProfile[];
  shops: ArtisanShop[];
  products: Product[];
  seedOverrides: Record<string, SeedProductModerationOverride>;
} | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const [catRes, artRes, shopRes, prodRes, settingsRes] = await Promise.all([
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order'),
      supabase.from('artisan_profiles').select('*'),
      supabase.from('artisan_shops').select('*').eq('is_active', true),
      supabase.from('products').select('*, product_images(image_url, sort_order)').eq('status', 'published'),
      supabase
        .from('platform_settings')
        .select('value')
        .eq('key', SEED_MODERATION_SETTINGS_KEY)
        .maybeSingle(),
    ]);

    if (catRes.error || artRes.error || shopRes.error || prodRes.error) {
      return null;
    }

    const categories: Category[] = (catRes.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      iconName: c.icon_name,
      sortOrder: c.sort_order,
      isActive: c.is_active,
    }));

    const artisans = (artRes.data ?? []).map((a) => mapSupabaseArtisan(a as Record<string, unknown>));
    const shops = (shopRes.data ?? []).map((s) => mapSupabaseShop(s as Record<string, unknown>));
    const products = (prodRes.data ?? []).map((p) => mapSupabaseProduct(p as Record<string, unknown>));
    const seedOverrides = parseSeedOverrides(settingsRes.data?.value);

    return { categories, artisans, shops, products, seedOverrides };
  } catch {
    return null;
  }
}

export async function fetchUserListingsFromSupabase(userId: string): Promise<{
  artisan: ArtisanProfile | null;
  shop: ArtisanShop | null;
  products: Product[];
} | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(userId)) return null;

  try {
    const [{ data: artRow, error: artErr }, { data: profileRow }] = await Promise.all([
      supabase.from('artisan_profiles').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('profiles').select('full_name, phone, region, avatar_url').eq('id', userId).maybeSingle(),
    ]);

    if (artErr || !artRow) return null;
    const rawArtisan = artRow as Record<string, unknown>;
    const artisan = mapSupabaseArtisan({
      ...rawArtisan,
      full_name: rawArtisan.full_name || profileRow?.full_name,
      phone: rawArtisan.phone || profileRow?.phone,
      region: rawArtisan.region || profileRow?.region,
      avatar_url: rawArtisan.avatar_url || profileRow?.avatar_url,
    });

    const [{ data: shopRow }, { data: prodRows, error: prodErr }] = await Promise.all([
      supabase.from('artisan_shops').select('*').eq('artisan_id', artisan.id).maybeSingle(),
      supabase
        .from('products')
        .select('*, product_images(image_url, sort_order)')
        .eq('artisan_id', artisan.id)
        .order('created_at', { ascending: false }),
    ]);

    if (prodErr) return null;
    return {
      artisan,
      shop: shopRow ? mapSupabaseShop(shopRow as Record<string, unknown>) : null,
      products: (prodRows ?? []).map((p) => mapSupabaseProduct(p as Record<string, unknown>)),
    };
  } catch {
    return null;
  }
}

export async function fetchPendingListingsForAdminInSupabase(): Promise<Product[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('products')
      .select('*, product_images(image_url, sort_order)')
      .order('created_at', { ascending: false });

    if (error || !data) return null;
    return data.map((p) => mapSupabaseProduct(p as Record<string, unknown>));
  } catch {
    return null;
  }
}

export async function fetchAllProfilesForAdminInSupabase(): Promise<Profile[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const [rpcRes, rolesRes] = await Promise.all([
      supabase.rpc('admin_list_all_profiles'),
      supabase.from('user_roles').select('user_id, role'),
    ]);

    const rolesByUser = new Map<string, string[]>();
    if (!rolesRes.error && Array.isArray(rolesRes.data)) {
      for (const r of rolesRes.data as Array<{ user_id?: string; role?: string }>) {
        if (!r.user_id || !r.role) continue;
        const list = rolesByUser.get(r.user_id) ?? [];
        list.push(r.role);
        rolesByUser.set(r.user_id, list);
      }
    }

    if (!rpcRes.error && Array.isArray(rpcRes.data)) {
      return (rpcRes.data as Array<Record<string, unknown>>).map((row) =>
        mapSupabaseProfile(row, rolesByUser.get(String(row.id)))
      );
    }

    const { data: rows, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, phone, avatar_url, region, role, account_status, email_verified, created_at')
      .order('created_at', { ascending: false });

    if (error || !rows) return null;
    return (rows as Array<Record<string, unknown>>).map((row) =>
      mapSupabaseProfile(row, rolesByUser.get(String(row.id)))
    );
  } catch {
    return null;
  }
}

export async function fetchOrdersForCurrentUserInSupabase(
  shops: ArtisanShop[] = []
): Promise<Order[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('orders')
      .select(
        '*, checkouts(checkout_reference, customer_name, customer_phone, delivery_region, delivery_address, delivery_method, payment_method), order_items(*)'
      )
      .order('created_at', { ascending: false });

    if (error || !data) return null;

    const shopNameByArtisanId = new Map<string, string>();
    for (const s of shops) {
      shopNameByArtisanId.set(s.artisanId, s.shopName);
    }

    return (data as Array<Record<string, unknown>>).map((o) => {
      const rawCheckout = (
        Array.isArray(o.checkouts) ? o.checkouts[0] : o.checkouts
      ) as Record<string, unknown> | null | undefined;
      const rawItems = Array.isArray(o.order_items)
        ? (o.order_items as Array<Record<string, unknown>>)
        : [];
      const rawHistory = Array.isArray(o.status_history)
        ? (o.status_history as Array<Record<string, unknown>>)
        : [];
      const artisanId = String(o.artisan_id ?? '');

      return {
        id: String(o.id),
        orderNumber: String(o.order_number ?? ''),
        checkoutId: String(o.checkout_id ?? ''),
        checkoutReference: String(rawCheckout?.checkout_reference ?? ''),
        customerId: String(o.customer_id ?? ''),
        customerName: String(rawCheckout?.customer_name ?? 'Xaridor'),
        customerPhone: String(rawCheckout?.customer_phone ?? ''),
        deliveryRegion: String(rawCheckout?.delivery_region ?? 'Toshkent shahri'),
        deliveryAddress: String(rawCheckout?.delivery_address ?? ''),
        deliveryMethod: (rawCheckout?.delivery_method as DeliveryMethod) ?? 'courier',
        artisanId,
        shopName: shopNameByArtisanId.get(artisanId) ?? 'Hunarmand ustaxonasi',
        status: (o.status as OrderStatus) ?? 'pending',
        paymentStatus: (o.payment_status as PaymentStatus) ?? 'unpaid',
        paymentMethod: (rawCheckout?.payment_method as PaymentMethod) ?? 'cash_on_delivery',
        subtotalUzs: Number(o.subtotal_uzs ?? 0),
        shippingFeeUzs: Number(o.shipping_fee_uzs ?? 0),
        totalUzs: Number(o.total_uzs ?? 0),
        customerNote: typeof o.customer_note === 'string' ? o.customer_note : undefined,
        items: rawItems.map((item) => ({
          id: String(item.id),
          productId: String(item.product_id),
          productName: String(item.product_name ?? 'Mahsulot'),
          unitPriceUzs: Number(item.unit_price_uzs ?? 0),
          quantity: Number(item.quantity ?? 1),
          lineTotalUzs: Number(item.line_total_uzs ?? 0),
        })),
        statusHistory: rawHistory.map((h) => ({
          status: (h.status as OrderStatus) ?? 'pending',
          at: String(h.at ?? o.created_at ?? new Date().toISOString()),
          note: String(h.note ?? ''),
        })),
        createdAt: String(o.created_at ?? new Date().toISOString()),
        updatedAt: String(o.updated_at ?? o.created_at ?? new Date().toISOString()),
      };
    });
  } catch {
    return null;
  }
}

export async function updateProfileAccountStatusByAdminInSupabase(
  profileId: string,
  accountStatus: 'active' | 'suspended'
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(profileId)) return { ok: true };

  try {
    const { error } = await supabase
      .from('profiles')
      .update({ account_status: accountStatus })
      .eq('id', profileId);
    if (error) {
      return { ok: false, error: error.message };
    }
    const email = typeof payload.email === 'string' ? payload.email.trim() : '';
    return { ok: true, ...(email ? { email } : {}) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Foydalanuvchi holatini yangilab bo'lmadi",
    };
  }
}

export async function fetchSingleProductByIdFromSupabase(productId: string): Promise<Product | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(productId)) return null;

  try {
    const { data, error } = await supabase
      .from('products')
      .select('*, product_images(image_url, sort_order)')
      .eq('id', productId)
      .maybeSingle();

    if (error || !data) return null;
    return mapSupabaseProduct(data as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function saveArtisanOnboardingInSupabase(
  userId: string,
  payload: ArtisanProfileFormData
): Promise<{ artisan: ArtisanProfile; shop: ArtisanShop } | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(userId)) return null;

  const cleanName = payload.fullName.trim();
  const cleanShop = payload.shopName.trim();
  const cleanPhone = normalizeUzPhone(payload.phone);
  const cleanDistrict = payload.district.trim();
  const cleanSpecialty = payload.specialty.trim();
  const cleanBio = payload.bio.trim();

  try {
    const { data: rpcResult, error: rpcErr } = await supabase.rpc('upsert_artisan_onboarding', {
      p_full_name: cleanName,
      p_shop_name: cleanShop,
      p_phone: cleanPhone,
      p_region: payload.region,
      p_district: cleanDistrict,
      p_specialty: cleanSpecialty,
      p_bio: cleanBio,
      p_avatar_url: payload.avatarUrl ?? null,
      p_telegram_username: payload.telegramUsername?.trim() || null,
      p_instagram_url: payload.instagramUrl?.trim() || null,
      p_experience_years: payload.experienceYears || 1,
    });

    if (rpcErr || !rpcResult) {
      // Fallback: update base tables directly in case RPC migration 0006 isn't applied yet
      await supabase
        .from('profiles')
        .update({
          full_name: cleanName,
          phone: cleanPhone,
          region: payload.region,
          ...(payload.avatarUrl ? { avatar_url: payload.avatarUrl } : {}),
        })
        .eq('id', userId);

      const baseSlug = `${slugify(cleanShop || cleanName) || 'ustaxona'}-${userId.slice(0, 6)}`;
      const { data: existingArt } = await supabase
        .from('artisan_profiles')
        .select('id, username')
        .eq('user_id', userId)
        .maybeSingle();

      const artPayloadBase = {
        user_id: userId,
        username: (existingArt?.username as string | undefined) || baseSlug,
        craft_specialty: cleanSpecialty,
        experience_years: Math.max(0, payload.experienceYears || 1),
        region: payload.region,
        district: cleanDistrict,
        bio: cleanBio,
        avatar_url: payload.avatarUrl ?? null,
      };

      let artRow: Record<string, unknown> | null = null;
      const extAttempt = await supabase
        .from('artisan_profiles')
        .upsert(
          {
            ...artPayloadBase,
            full_name: cleanName,
            phone: cleanPhone,
            telegram_username: payload.telegramUsername?.trim() || null,
            instagram_url: payload.instagramUrl?.trim() || null,
          },
          { onConflict: 'user_id' }
        )
        .select('*')
        .maybeSingle();

      if (!extAttempt.error && extAttempt.data) {
        artRow = extAttempt.data as Record<string, unknown>;
      } else {
        const baseAttempt = await supabase
          .from('artisan_profiles')
          .upsert(artPayloadBase, { onConflict: 'user_id' })
          .select('*')
          .maybeSingle();
        if (!baseAttempt.error && baseAttempt.data) {
          artRow = baseAttempt.data as Record<string, unknown>;
        }
      }

      if (artRow?.id) {
        await supabase
          .from('artisan_shops')
          .upsert(
            {
              artisan_id: String(artRow.id),
              shop_name: cleanShop,
              shop_slug: (existingArt?.username as string | undefined) || baseSlug,
              description: cleanBio,
              city: cleanDistrict,
              logo_url: payload.avatarUrl ?? null,
            },
            { onConflict: 'artisan_id' }
          );
      }
    }

    const synced = await fetchUserListingsFromSupabase(userId);
    if (!synced?.artisan || !synced.shop) return null;

    return {
      artisan: {
        ...synced.artisan,
        fullName: cleanName,
        phone: cleanPhone,
        craftSpecialty: cleanSpecialty,
        region: payload.region,
        district: cleanDistrict,
        bio: cleanBio,
        ...(payload.avatarUrl ? { avatarUrl: payload.avatarUrl } : {}),
      },
      shop: {
        ...synced.shop,
        shopName: cleanShop,
        city: cleanDistrict,
      },
    };
  } catch {
    return null;
  }
}

export async function upsertProductListingInSupabase(
  artisanId: string,
  shopId: string,
  payload: ProductListingFormData,
  region: string
): Promise<Product | null> {
  const supabase = getSupabaseClient();
  if (
    !supabase ||
    !isUuid(artisanId) ||
    !isUuid(shopId) ||
    !isUuid(payload.categoryId) ||
    (payload.id && !isUuid(payload.id))
  ) {
    return null;
  }

  try {
    const baseSlug = slugify(payload.title) || `mahsulot-${Date.now()}`;
    const record = {
      artisan_id: artisanId,
      shop_id: shopId,
      category_id: payload.categoryId,
      name: payload.title.trim(),
      description: payload.description.trim(),
      price_uzs: payload.priceUzs,
      stock_quantity: payload.madeToOrder ? Math.max(0, payload.stockQuantity) : Math.max(1, payload.stockQuantity),
      made_to_order: payload.madeToOrder,
      materials: payload.materials?.trim() || "An'anaviy tabiiy materiallar",
      dimensions: payload.dimensions?.trim() || null,
      weight_grams: payload.weightGrams ?? null,
      handmade_note: payload.handmadeNote?.trim() || "100% qo'l mehnati asosida tayyorlangan",
      production_days: 3,
      lead_time_text: payload.leadTimeText.trim(),
      delivery_options: payload.deliveryOptions,
      shipping_info: payload.leadTimeText.trim(),
      region,
      status: 'pending_moderation',
      rejection_reason: null,
      moderation_note: null,
    };

    let productId = payload.id;

    if (productId) {
      const { data: updated, error } = await supabase
        .from('products')
        .update(record)
        .eq('id', productId)
        .eq('artisan_id', artisanId)
        .select('*')
        .single();
      if (error || !updated) return null;
    } else {
      const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
      const { data: created, error } = await supabase
        .from('products')
        .insert({ ...record, slug: uniqueSlug })
        .select('*')
        .single();
      if (error || !created) return null;
      productId = String(created.id);
    }

    await supabase.from('product_images').delete().eq('product_id', productId);
    if (payload.images.length > 0) {
      await supabase.from('product_images').insert(
        payload.images.map((url, idx) => ({
          product_id: productId,
          image_url: url,
          sort_order: idx,
          is_primary: idx === 0,
        }))
      );
    }

    const { data: fullRow } = await supabase
      .from('products')
      .select('*, product_images(image_url, sort_order)')
      .eq('id', productId)
      .single();

    return fullRow ? mapSupabaseProduct(fullRow as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function setProductListingStatusByOwnerInSupabase(
  artisanId: string,
  productId: string,
  status: 'archived' | 'pending_moderation'
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(artisanId) || !isUuid(productId)) return false;

  try {
    const { error } = await supabase
      .from('products')
      .update({ status })
      .eq('id', productId)
      .eq('artisan_id', artisanId);
    return !error;
  } catch {
    return false;
  }
}

export async function deleteProductListingInSupabase(
  artisanId: string,
  productId: string
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(artisanId) || !isUuid(productId)) return false;

  try {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', productId)
      .eq('artisan_id', artisanId);
    return !error;
  } catch {
    return false;
  }
}

export async function moderateProductListingInSupabase(
  productId: string,
  status: ProductStatus,
  rejectionReason?: string
): Promise<{ ok: boolean; product?: Product; error?: string }> {
  const supabase = getSupabaseClient();
  const trimmedReason = rejectionReason?.trim() || null;
  const nextReason = status === 'rejected' ? trimmedReason : null;

  if (!supabase) return { ok: true };

  // Demo / non-UUID seed product: sync moderation status to platform_settings so other browsers hide it too
  if (!isUuid(productId)) {
    try {
      const { data: existingRow } = await supabase
        .from('platform_settings')
        .select('value')
        .eq('key', SEED_MODERATION_SETTINGS_KEY)
        .maybeSingle();
      const currentMap = parseSeedOverrides(existingRow?.value);
      const nextMap: Record<string, SeedProductModerationOverride> = {
        ...currentMap,
        [productId]: {
          status,
          isFeatured: status === 'published' ? currentMap[productId]?.isFeatured : false,
          rejectionReason: nextReason ?? undefined,
          moderationNote: nextReason ?? undefined,
          updatedAt: new Date().toISOString(),
        },
      };
      await supabase.from('platform_settings').upsert(
        {
          key: SEED_MODERATION_SETTINGS_KEY,
          value: nextMap,
        },
        { onConflict: 'key' }
      );
    } catch {
      // Best-effort override persistence for non-UUID seed records
    }
    return { ok: true, email: typeof payload.email === 'string' ? payload.email : undefined };
  }

  try {
    // Prefer atomic security-definer RPC so RLS / trigger checks never silently skip the update
    const rpcRes = await supabase.rpc('admin_moderate_product', {
      p_product_id: productId,
      p_status: status,
      p_reason: nextReason,
    });

    if (!rpcRes.error && Array.isArray(rpcRes.data) && rpcRes.data.length > 0) {
      const withImages = await fetchSingleProductByIdFromSupabase(productId);
      return {
        ok: true,
        product: withImages ?? mapSupabaseProduct(rpcRes.data[0] as Record<string, unknown>),
      };
    }

    if (rpcRes.error) {
      const msg = rpcRes.error.message.toLowerCase();
      // Authorization or business error from RPC must fail loudly instead of falling back
      if (msg.includes('administrator') || msg.includes('topilmadi') || msg.includes("noto'g'ri")) {
        return { ok: false, error: rpcRes.error.message };
      }
    }

    const updatePayload: Record<string, unknown> = {
      status,
      rejection_reason: nextReason,
      moderation_note: nextReason,
    };
    if (status !== 'published') {
      updatePayload.is_featured = false;
    }

    const { data, error } = await supabase
      .from('products')
      .update(updatePayload)
      .eq('id', productId)
      .select('*, product_images(image_url, sort_order)')
      .maybeSingle();

    if (error) {
      return { ok: false, error: error.message };
    }
    if (!data) {
      return {
        ok: false,
        error: "Bazadagi mahsulotni yangilab bo'lmadi (admin ruxsati yoki yozuv topilmadi).",
      };
    }
    return {
      ok: true,
      product: mapSupabaseProduct(data as Record<string, unknown>),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Moderatsiyada xatolik yuz berdi",
    };
  }
}

export async function uploadMarketplaceFile(
  bucket: 'product-images' | 'artisan-avatars' | 'shop-images' | 'verification-documents',
  userId: string,
  file: File
): Promise<{ path: string; publicUrl?: string }> {
  if (bucket === 'artisan-avatars' || bucket === 'product-images' || bucket === 'shop-images') {
    const validationError = validateImageFileMetadata(
      file,
      bucket === 'artisan-avatars' ? 'avatar' : 'product'
    );
    if (validationError) {
      throw new Error(validationError);
    }
  } else {
    const maxBytes = 5 * 1024 * 1024;
    const allowedDocTypes = new Set(['image/jpeg', 'image/png', 'application/pdf']);
    const allowedDocExt = /\.(jpe?g|png|pdf)$/i.test(file.name);
    if ((file.type && !allowedDocTypes.has(file.type.toLowerCase())) || !allowedDocExt) {
      throw new Error('Faqat JPG, PNG yoki PDF formatidagi hujjatlar qabul qilinadi');
    }
    if (file.size <= 0 || file.size > maxBytes) {
      throw new Error('Fayl hajmi 5 MB dan oshmasligi kerak');
    }
  }

  const supabase = getSupabaseClient();
  const safeFolder = isUuid(userId)
    ? userId
    : userId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'anonymous';
  const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.{2,}/g, '.')}`;
  const path = `${safeFolder}/${safeName}`;

  if (supabase && isUuid(userId)) {
    try {
      const { error } = await supabase.storage.from(bucket).upload(path, file, {
        upsert: false,
        contentType: file.type || undefined,
      });
      if (!error) {
        if (bucket !== 'verification-documents') {
          const { data } = supabase.storage.from(bucket).getPublicUrl(path);
          return { path, publicUrl: data.publicUrl };
        }
        return { path };
      }
      // In unmigrated preview environments where buckets are not yet created, degrade gracefully to DataURL for public image previews
      const msg = error.message.toLowerCase();
      if (!msg.includes('bucket') && !msg.includes('not found') && !msg.includes('fetch')) {
        throw new Error(error.message);
      }
    } catch (err) {
      if (err instanceof Error && !err.message.toLowerCase().includes('fetch') && !err.message.toLowerCase().includes('bucket') && !err.message.toLowerCase().includes('not found')) {
        throw err;
      }
    }
  }

  if (bucket !== 'verification-documents') {
    const dataUrl = await readFileAsDataUrl(file);
    return { path, publicUrl: dataUrl };
  }
  return { path };
}

export function subscribeToUserRealtimeUpdates(
  userId: string,
  onUpdate: () => void
): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};

  const channel = supabase
    .channel(`hunarim-user-${userId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
      onUpdate
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      onUpdate
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

export function subscribeToPublicCatalogRealtimeUpdates(onUpdate: () => void): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};

  const channel = supabase
    .channel('hunarim-public-catalog')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'products' },
      onUpdate
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'platform_settings' },
      onUpdate
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function fetchUserCartFromSupabase(
  userId: string
): Promise<Array<{ productId: string; quantity: number }> | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(userId)) return null;
  try {
    const { data: cartRow, error: cartErr } = await supabase
      .from('carts')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();
    if (cartErr || !cartRow) return cartErr ? null : [];

    const { data: items, error: itemsErr } = await supabase
      .from('cart_items')
      .select('product_id, quantity')
      .eq('cart_id', cartRow.id);
    if (itemsErr || !items) return null;

    return items.map((row) => ({
      productId: String(row.product_id),
      quantity: Number(row.quantity),
    }));
  } catch {
    return null;
  }
}

export async function persistUserCartToSupabase(
  userId: string,
  items: Array<{ productId: string; quantity: number }>
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(userId)) return;

  try {
    const { data: existingCart } = await supabase
      .from('carts')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    let cartId = existingCart?.id as string | undefined;
    if (!cartId) {
      const { data: created } = await supabase
        .from('carts')
        .insert({ user_id: userId })
        .select('id')
        .single();
      cartId = created?.id as string | undefined;
    }
    if (!cartId) return;

    await supabase.from('cart_items').delete().eq('cart_id', cartId);
    const uuidItems = items.filter((item) => isUuid(item.productId));
    if (uuidItems.length > 0) {
      await supabase.from('cart_items').insert(
        uuidItems.map((item) => ({
          cart_id: cartId,
          product_id: item.productId,
          quantity: item.quantity,
        }))
      );
    }
  } catch {
    // Graceful fallback when Supabase REST is unreachable
  }
}

export async function initiatePaymentSessionInSupabase(input: {
  checkoutId: string;
  checkoutReference: string;
  paymentMethod: PaymentMethod;
  amountUzs: number;
  returnUrl?: string;
}): Promise<PaymentSessionResult> {
  const provider = mapPaymentMethodToProvider(input.paymentMethod);
  if (provider === 'manual' || provider === 'cash_on_delivery') {
    return {
      provider,
      mode: 'manual',
      paymentUrl: null,
      checkoutReference: input.checkoutReference,
      amountUzs: input.amountUzs,
      currency: 'UZS',
    };
  }

  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(input.checkoutId)) {
    return {
      provider,
      mode: 'sandbox',
      paymentUrl: null,
      checkoutReference: input.checkoutReference,
      amountUzs: input.amountUzs,
      currency: 'UZS',
      message: 'Preview/sandbox mode active.',
    };
  }

  try {
    const { data, error } = await supabase.functions.invoke('create-payment-session', {
      body: {
        checkout_id: input.checkoutId,
        return_url: input.returnUrl,
      },
    });
    if (error || !data || typeof data !== 'object') {
      return {
        provider,
        mode: 'unconfigured',
        paymentUrl: null,
        checkoutReference: input.checkoutReference,
        amountUzs: input.amountUzs,
        currency: 'UZS',
        message: 'Payment gateway session endpoint is not configured yet.',
      };
    }
    const payload = data as Record<string, unknown>;
    const rawUrl = typeof payload.paymentUrl === 'string' ? payload.paymentUrl : null;
    const safeUrl = isValidSafePaymentUrl(rawUrl, false) ? rawUrl : null;
    return {
      provider,
      mode:
        payload.mode === 'live' || payload.mode === 'sandbox' || payload.mode === 'manual'
          ? payload.mode
          : 'unconfigured',
      paymentUrl: safeUrl,
      checkoutReference: String(payload.checkoutReference ?? input.checkoutReference),
      amountUzs: Number(payload.amountUzs ?? input.amountUzs),
      currency: 'UZS',
      message: typeof payload.message === 'string' ? payload.message : undefined,
    };
  } catch {
    return {
      provider,
      mode: 'unconfigured',
      paymentUrl: null,
      checkoutReference: input.checkoutReference,
      amountUzs: input.amountUzs,
      currency: 'UZS',
      message: 'Payment gateway is currently unreachable.',
    };
  }
}

export interface OtpDispatchResponse {
  ok: boolean;
  unreachable?: boolean;
  challengeId?: string;
  channel: 'email' | 'sms';
  destination: string;
  digits?: 4 | 6;
  expiresAt?: number;
  resendAvailableAt?: number;
  maxAttempts?: number;
  deliveryMode?: 'live' | 'preview' | 'unconfigured';
  provider?: string;
  previewCode?: string;
  code?: string;
  reason?: string;
  retryAfterMs?: number;
  error?: string;
}

export interface OtpVerifyServerResponse {
  ok: boolean;
  unreachable?: boolean;
  reason?:
    | 'missing_challenge'
    | 'invalid_format'
    | 'expired'
    | 'mismatch'
    | 'max_attempts'
    | 'already_used'
    | 'server_error';
  attempts?: number;
  maxAttempts?: number;
  attemptsRemaining?: number;
  channel?: 'email' | 'sms';
  destination?: string;
  resetToken?: string;
  error?: string;
}

async function parseInvokeErrorBody(error: unknown): Promise<Record<string, unknown> | null> {
  if (!error || typeof error !== 'object') return null;
  const ctx = (error as { context?: unknown }).context;
  if (ctx && typeof (ctx as Response).json === 'function') {
    try {
      const json = await (ctx as Response).clone().json();
      if (json && typeof json === 'object' && !Array.isArray(json)) {
        return json as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function isFunctionUnreachableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const status = ((error as { context?: { status?: number } }).context)?.status;
  if (status === 404) return true;
  const msg = String((error as { message?: string }).message ?? '').toLowerCase();
  return (
    msg.includes('failed to send a request') ||
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('not found')
  );
}

export async function sendOtpViaSupabase(input: {
  channel: 'email' | 'sms';
  destination: string;
  digits: 4 | 6;
  purpose?: 'verify_account' | 'login' | 'reset_password';
  locale?: 'uz' | 'en' | 'ru';
}): Promise<OtpDispatchResponse> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      unreachable: true,
      channel: input.channel,
      destination: input.destination,
      code: 'SUPABASE_NOT_CONFIGURED',
      error: 'Supabase client is not configured.',
    };
  }

  try {
    const { data, error } = await supabase.functions.invoke('otp-service', {
      body: {
        action: 'send',
        channel: input.channel,
        destination: input.destination,
        digits: input.digits,
        purpose: input.purpose ?? 'verify_account',
        locale: input.locale ?? 'uz',
      },
    });

    if (error) {
      const parsed = await parseInvokeErrorBody(error);
      if (parsed) {
        return {
          ok: false,
          channel: input.channel,
          destination: input.destination,
          code: typeof parsed.code === 'string' ? parsed.code : 'OTP_SEND_FAILED',
          reason: typeof parsed.reason === 'string' ? parsed.reason : undefined,
          deliveryMode:
            parsed.mode === 'unconfigured' || parsed.mode === 'preview' || parsed.mode === 'live'
              ? parsed.mode
              : undefined,
          provider: typeof parsed.provider === 'string' ? parsed.provider : undefined,
          retryAfterMs: typeof parsed.retryAfterMs === 'number' ? parsed.retryAfterMs : undefined,
          error: typeof parsed.error === 'string' ? parsed.error : undefined,
        };
      }
      return {
        ok: false,
        unreachable: isFunctionUnreachableError(error),
        channel: input.channel,
        destination: input.destination,
        code: 'OTP_ENDPOINT_UNAVAILABLE',
        error: error.message || 'Verification service is temporarily unavailable.',
      };
    }

    if (!data || typeof data !== 'object') {
      return {
        ok: false,
        unreachable: true,
        channel: input.channel,
        destination: input.destination,
        code: 'INVALID_RESPONSE',
      };
    }

    const payload = data as Record<string, unknown>;
    return {
      ok: Boolean(payload.ok),
      challengeId: typeof payload.challengeId === 'string' ? payload.challengeId : undefined,
      channel: payload.channel === 'sms' ? 'sms' : 'email',
      destination: String(payload.destination ?? input.destination),
      digits: payload.digits === 4 ? 4 : 6,
      expiresAt: typeof payload.expiresAt === 'number' ? payload.expiresAt : undefined,
      resendAvailableAt:
        typeof payload.resendAvailableAt === 'number' ? payload.resendAvailableAt : undefined,
      maxAttempts: typeof payload.maxAttempts === 'number' ? payload.maxAttempts : undefined,
      deliveryMode:
        payload.deliveryMode === 'live' ||
        payload.deliveryMode === 'preview' ||
        payload.deliveryMode === 'unconfigured'
          ? payload.deliveryMode
          : undefined,
      provider: typeof payload.provider === 'string' ? payload.provider : undefined,
      previewCode: typeof payload.previewCode === 'string' ? payload.previewCode : undefined,
      code: typeof payload.code === 'string' ? payload.code : undefined,
      error: typeof payload.error === 'string' ? payload.error : undefined,
    };
  } catch {
    return {
      ok: false,
      unreachable: true,
      channel: input.channel,
      destination: input.destination,
      code: 'OTP_ENDPOINT_UNAVAILABLE',
      error: 'Verification service is currently unreachable.',
    };
  }
}

export async function verifyOtpViaSupabase(input: {
  challengeId: string;
  code: string;
}): Promise<OtpVerifyServerResponse> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      unreachable: true,
      reason: 'server_error',
      error: 'Supabase client is not configured.',
    };
  }

  try {
    const { data, error } = await supabase.functions.invoke('otp-service', {
      body: {
        action: 'verify',
        challenge_id: input.challengeId,
        code: input.code,
      },
    });

    const normalizeReason = (val: unknown): OtpVerifyServerResponse['reason'] => {
      if (
        val === 'missing_challenge' ||
        val === 'invalid_format' ||
        val === 'expired' ||
        val === 'mismatch' ||
        val === 'max_attempts' ||
        val === 'already_used'
      ) {
        return val;
      }
      return 'server_error';
    };

    if (error) {
      const parsed = await parseInvokeErrorBody(error);
      if (parsed) {
        return {
          ok: false,
          reason: normalizeReason(parsed.reason),
          attempts: typeof parsed.attempts === 'number' ? parsed.attempts : undefined,
          maxAttempts: typeof parsed.maxAttempts === 'number' ? parsed.maxAttempts : undefined,
          attemptsRemaining:
            typeof parsed.attemptsRemaining === 'number' ? parsed.attemptsRemaining : undefined,
          error: typeof parsed.error === 'string' ? parsed.error : undefined,
        };
      }
      return {
        ok: false,
        unreachable: isFunctionUnreachableError(error),
        reason: 'server_error',
        error: error.message || 'Verification service is temporarily unavailable.',
      };
    }

    if (!data || typeof data !== 'object') {
      return { ok: false, reason: 'server_error' };
    }

    const payload = data as Record<string, unknown>;
    return {
      ok: Boolean(payload.ok),
      reason: payload.ok ? undefined : normalizeReason(payload.reason),
      attempts: typeof payload.attempts === 'number' ? payload.attempts : undefined,
      maxAttempts: typeof payload.maxAttempts === 'number' ? payload.maxAttempts : undefined,
      attemptsRemaining:
        typeof payload.attemptsRemaining === 'number' ? payload.attemptsRemaining : undefined,
      channel: payload.channel === 'sms' ? 'sms' : payload.channel === 'email' ? 'email' : undefined,
      destination: typeof payload.destination === 'string' ? payload.destination : undefined,
      resetToken: typeof payload.resetToken === 'string' ? payload.resetToken : undefined,
    };
  } catch {
    return {
      ok: false,
      unreachable: true,
      reason: 'server_error',
      error: 'Verification service is currently unreachable.',
    };
  }
}

export async function resetPasswordViaSupabase(input: {
  resetToken: string;
  password: string;
}): Promise<{ ok: boolean; email?: string; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  try {
    const { data, error } = await supabase.functions.invoke('otp-service', {
      body: {
        action: 'reset_password',
        reset_token: input.resetToken,
        password: input.password,
      },
    });

    if (error) {
      const parsed = await parseInvokeErrorBody(error);
      return {
        ok: false,
        error:
          (parsed && typeof parsed.error === 'string' ? parsed.error : null) ||
          error.message ||
          'Parolni yangilab bo‘lmadi.',
      };
    }

    if (!data || typeof data !== 'object') {
      return { ok: false, error: 'Serverdan noto‘g‘ri javob qaytdi.' };
    }

    const payload = data as Record<string, unknown>;
    if (!payload.ok) {
      return {
        ok: false,
        error: typeof payload.error === 'string' ? payload.error : 'Parolni yangilab bo‘lmadi.',
      };
    }

    const email = typeof payload.email === 'string' ? payload.email.trim() : undefined;
    return { ok: true, ...(email ? { email } : {}) };
  } catch {
    return { ok: false, error: 'Tarmoq xatoligi. Qayta urinib ko‘ring.' };
  }
}
export const fetchAllOrdersForAdminInSupabase = fetchOrdersForCurrentUserInSupabase;
