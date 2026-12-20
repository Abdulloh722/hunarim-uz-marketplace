import type {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductStatus,
  VerificationStatus,
} from '../types/marketplace';

export function formatUZS(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so'm`;
}

export function formatDateUz(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const months = [
    'yanvar',
    'fevral',
    'mart',
    'aprel',
    'may',
    'iyun',
    'iyul',
    'avgust',
    'sentabr',
    'oktabr',
    'noyabr',
    'dekabr',
  ];
  const day = date.getDate();
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month}, ${year}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/o['`’]/g, 'o')
    .replace(/g['`’]/g, 'g')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function getOrderStatusLabel(status: OrderStatus): string {
  const map: Record<OrderStatus, string> = {
    pending: 'Kutilmoqda',
    confirmed: 'Tasdiqlandi',
    preparing: 'Tayyorlanmoqda',
    ready_for_shipment: "Jo'natishga tayyor",
    shipped: "Yo'lda",
    delivered: 'Yetkazildi',
    cancelled: 'Bekor qilindi',
    refunded: 'Qaytarildi',
  };
  return map[status];
}

export function getVerificationStatusLabel(status: VerificationStatus): string {
  const map: Record<VerificationStatus, string> = {
    not_submitted: 'Yuborilmagan',
    pending: "Ko'rib chiqilmoqda",
    approved: 'Tasdiqlangan',
    rejected: 'Rad etilgan',
  };
  return map[status];
}

export function getProductStatusLabel(status: ProductStatus): string {
  const map: Record<ProductStatus, string> = {
    draft: 'Qoralama',
    pending_moderation: 'Tasdiqlash kutilmoqda',
    published: 'Faol',
    rejected: 'Rad etilgan',
    archived: 'Nofaol',
    out_of_stock: 'Tugagan',
  };
  return map[status];
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  const map: Record<PaymentMethod, string> = {
    click_sandbox: 'Click (Test rejimi)',
    payme_sandbox: 'Payme (Test rejimi)',
    uzum_sandbox: 'Uzum Bank (Test rejimi)',
    manual_transfer: "Karta orqali qo'lda to'lov",
    cash_on_delivery: 'Yetkazib berishda naqd',
  };
  return map[method];
}

export function getPaymentStatusLabel(status: PaymentStatus): string {
  const map: Record<PaymentStatus, string> = {
    unpaid: "To'lanmagan",
    initiated: 'Boshlangan',
    pending: 'Kutilmoqda',
    paid: "To'langan",
    failed: 'Xatolik',
    refunded: 'Qaytarilgan',
    cancelled: 'Bekor qilingan',
  };
  return map[status];
}

export const UZBEKISTAN_REGIONS = [
  'Toshkent shahri',
  'Toshkent viloyati',
  "Farg'ona viloyati",
  'Samarqand viloyati',
  'Buxoro viloyati',
  'Xorazm viloyati',
  'Namangan viloyati',
  'Andijon viloyati',
  'Qashqadaryo viloyati',
  'Surxondaryo viloyati',
  'Navoiy viloyati',
  'Jizzax viloyati',
  'Sirdaryo viloyati',
  "Qoraqalpog'iston Respublikasi",
] as const;
