import type {
  ArtisanProfile,
  ArtisanProfileFormData,
  ArtisanShop,
  DeliveryMethod,
  ListingStatus,
  ProductListingFormData,
  ProductStatus,
} from '../types/marketplace';
import { UZBEKISTAN_REGIONS } from './format';

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_PRODUCT_IMAGES_COUNT = 5;

export interface ValidationErrors {
  [field: string]: string | undefined;
}

export function normalizeUzPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.startsWith('998')) {
    return `+${digits.slice(0, 12)}`;
  }
  if (digits.length === 9) {
    return `+998${digits}`;
  }
  return `+998${digits.slice(0, 9)}`;
}

export function formatUzPhoneMask(input: string): string {
  const normalized = normalizeUzPhone(input);
  const local = normalized.replace(/^\+998/, '').slice(0, 9);
  if (local.length === 0) return '+998 ';
  const p1 = local.slice(0, 2);
  const p2 = local.slice(2, 5);
  const p3 = local.slice(5, 7);
  const p4 = local.slice(7, 9);
  return ['+998', p1, p2, p3, p4].filter(Boolean).join(' ');
}

export function isValidUzPhone(input: string): boolean {
  return /^\+998\d{9}$/.test(normalizeUzPhone(input));
}

export function isValidTelegramHandle(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return true;
  if (/^https?:\/\/(www\.)?(t\.me|telegram\.me)\/[a-zA-Z0-9_]{4,32}\/?$/i.test(trimmed)) {
    return true;
  }
  return /^@?[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(trimmed);
}

export function isValidInstagramUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return true;
  if (/^https?:\/\/(www\.)?instagram\.com\/[a-zA-Z0-9._]{1,30}\/?(\?.*)?$/i.test(trimmed)) {
    return true;
  }
  return /^@[a-zA-Z0-9._]{1,30}$/.test(trimmed);
}

export function validateImageFileMetadata(
  file: { type: string; size: number; name?: string },
  kind: 'avatar' | 'product'
): string | null {
  const allowed = new Set<string>(ALLOWED_IMAGE_MIME_TYPES);
  const fileName = (file.name ?? '').trim().toLowerCase();
  const hasAllowedExt = /\.(jpe?g|png|webp)$/.test(fileName);
  const normalizedType = file.type.trim().toLowerCase();

  if (normalizedType) {
    if (!allowed.has(normalizedType)) {
      return 'Faqat JPG, JPEG, PNG yoki WEBP formatidagi rasmlar qabul qilinadi';
    }
    if (fileName && !hasAllowedExt) {
      return 'Faqat JPG, JPEG, PNG yoki WEBP formatidagi rasmlar qabul qilinadi';
    }
  } else if (!hasAllowedExt) {
    return 'Faqat JPG, JPEG, PNG yoki WEBP formatidagi rasmlar qabul qilinadi';
  }

  const maxBytes = kind === 'avatar' ? MAX_AVATAR_BYTES : MAX_PRODUCT_IMAGE_BYTES;
  if (file.size <= 0) {
    return "Bo'sh fayl yuklab bo'lmaydi";
  }
  if (file.size > maxBytes) {
    const mb = kind === 'avatar' ? 2 : 5;
    return `Rasm hajmi ${mb} MB dan oshmasligi kerak`;
  }
  return null;
}

export function validateArtisanProfileForm(input: ArtisanProfileFormData): {
  valid: boolean;
  errors: ValidationErrors;
} {
  const errors: ValidationErrors = {};
  const fullName = input.fullName.trim();
  const shopName = input.shopName.trim();
  const district = input.district.trim();
  const specialty = input.specialty.trim();
  const bio = input.bio.trim();

  if (fullName.length < 3 || fullName.length > 100) {
    errors.fullName = "Ism va familiya 3 dan 100 belgigacha bo'lishi kerak";
  }
  if (shopName.length < 3 || shopName.length > 100) {
    errors.shopName = "Ustaxona nomi 3 dan 100 belgigacha bo'lishi kerak";
  }
  if (!isValidUzPhone(input.phone)) {
    errors.phone = "Telefon raqam +998XXXXXXXXX formatida bo'lishi kerak";
  }
  if (!UZBEKISTAN_REGIONS.includes(input.region as (typeof UZBEKISTAN_REGIONS)[number])) {
    errors.region = 'Viloyatni tanlang';
  }
  if (district.length < 2) {
    errors.district = 'Tuman yoki shaharni tanlang';
  }
  if (specialty.length < 2) {
    errors.specialty = "Mutaxassislik yo'nalishini tanlang";
  }
  if (bio.length > 500) {
    errors.bio = "Bio matni 500 belgidan oshmasligi kerak";
  }
  if (input.telegramUsername && !isValidTelegramHandle(input.telegramUsername)) {
    errors.telegramUsername = "Telegram username noto'g'ri (masalan: @ustaxona yoki https://t.me/ustaxona)";
  }
  if (input.instagramUrl && !isValidInstagramUrl(input.instagramUrl)) {
    errors.instagramUrl = "Instagram havolasi noto'g'ri (masalan: https://instagram.com/ustaxona)";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateProductListingForm(input: ProductListingFormData): {
  valid: boolean;
  errors: ValidationErrors;
} {
  const errors: ValidationErrors = {};
  const title = input.title.trim();
  const description = input.description.trim();
  const leadTimeText = input.leadTimeText.trim();

  if (title.length < 5 || title.length > 120) {
    errors.title = "Mahsulot nomi 5 dan 120 belgigacha bo'lishi kerak";
  }
  if (!input.categoryId.trim()) {
    errors.categoryId = 'Kategoriyani tanlang';
  }
  if (!Number.isInteger(input.priceUzs) || input.priceUzs <= 0) {
    errors.priceUzs = "Narx 0 dan katta butun son bo'lishi kerak";
  }
  if (!Number.isInteger(input.stockQuantity) || input.stockQuantity < 0) {
    errors.stockQuantity = "Miqdor 0 yoki undan katta butun son bo'lishi kerak";
  }
  if (!input.madeToOrder && input.stockQuantity === 0) {
    errors.stockQuantity = "Omborda kamida 1 dona kiriting yoki 'Buyurtma asosida' tugmasini yoqing";
  }
  if (input.images.length < 1 || input.images.length > MAX_PRODUCT_IMAGES_COUNT) {
    errors.images = `Kamida 1 ta, ko'pi bilan ${MAX_PRODUCT_IMAGES_COUNT} ta rasm yuklang`;
  }
  if (description.length < 20 || description.length > 2000) {
    errors.description = "Tavsif 20 dan 2000 belgigacha bo'lishi kerak";
  }
  if (leadTimeText.length < 3 || leadTimeText.length > 120) {
    errors.leadTimeText = 'Tayyorlash yoki yetkazib berish muddatini kiriting';
  }
  if (!Array.isArray(input.deliveryOptions) || input.deliveryOptions.length === 0) {
    errors.deliveryOptions = 'Kamida bitta yetkazib berish usulini tanlang';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function isArtisanProfileComplete(
  artisan: ArtisanProfile | undefined | null,
  shop?: ArtisanShop | null,
  profileFallback?: { fullName?: string; phone?: string } | null
): boolean {
  if (!artisan) return false;
  const effectiveName =
    artisan.fullName.trim() && artisan.fullName.trim() !== artisan.username
      ? artisan.fullName.trim()
      : profileFallback?.fullName?.trim() || artisan.fullName.trim();
  if (effectiveName.length < 3) return false;

  const effectivePhone = isValidUzPhone(artisan.phone)
    ? artisan.phone
    : profileFallback?.phone ?? '';
  if (!isValidUzPhone(effectivePhone)) return false;

  if (!artisan.region.trim() || !artisan.district.trim()) return false;
  if (!artisan.craftSpecialty.trim()) return false;
  if (shop && shop.shopName.trim().length < 3) return false;
  return true;
}

export function toListingStatus(status: ProductStatus): ListingStatus {
  if (status === 'published') return 'approved';
  if (status === 'rejected') return 'rejected';
  if (status === 'archived' || status === 'out_of_stock' || status === 'draft') return 'inactive';
  return 'pending';
}

export function toProductStatus(status: ListingStatus): ProductStatus {
  if (status === 'approved') return 'published';
  if (status === 'rejected') return 'rejected';
  if (status === 'inactive') return 'archived';
  return 'pending_moderation';
}

export function formatDeliveryOptionsLabel(options?: DeliveryMethod[]): string {
  if (!options || options.length === 0) return 'Kuryer, Pochta';
  const labels: Record<DeliveryMethod, string> = {
    pickup: "O'zi olib ketish",
    postal: 'BTS / pochta',
    courier: 'Kuryer orqali',
  };
  return options.map((o) => labels[o]).join(', ');
}
