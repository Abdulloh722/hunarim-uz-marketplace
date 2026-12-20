export type UserRole = 'visitor' | 'customer' | 'artisan' | 'admin';

export type AccountStatus = 'active' | 'suspended' | 'pending';

export type VerificationStatus = 'not_submitted' | 'pending' | 'approved' | 'rejected';

export type ProductStatus =
  | 'draft'
  | 'pending_moderation'
  | 'published'
  | 'rejected'
  | 'archived'
  | 'out_of_stock';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready_for_shipment'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export type PaymentMethod =
  | 'click_sandbox'
  | 'payme_sandbox'
  | 'uzum_sandbox'
  | 'manual_transfer'
  | 'cash_on_delivery';

export type PaymentStatus = 'unpaid' | 'initiated' | 'pending' | 'paid' | 'failed' | 'refunded' | 'cancelled';

export type ListingStatus = 'pending' | 'approved' | 'rejected' | 'inactive';

export type DeliveryMethod = 'courier' | 'pickup' | 'postal';

export interface ArtisanProfileFormData {
  fullName: string;
  shopName: string;
  phone: string;
  region: string;
  district: string;
  specialty: string;
  experienceYears: number;
  bio: string;
  avatarUrl?: string;
  telegramUsername?: string;
  instagramUrl?: string;
}

export interface ProductListingFormData {
  id?: string;
  title: string;
  categoryId: string;
  priceUzs: number;
  stockQuantity: number;
  madeToOrder: boolean;
  images: string[];
  description: string;
  leadTimeText: string;
  deliveryOptions: DeliveryMethod[];
  materials?: string;
  dimensions?: string;
  weightGrams?: number;
  handmadeNote?: string;
  region?: string;
}

export interface Profile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  region: string;
  role: Exclude<UserRole, 'visitor'>;
  accountStatus: AccountStatus;
  emailVerified: boolean;
  createdAt: string;
}

export interface ArtisanProfile {
  id: string;
  userId: string;
  username: string;
  fullName: string;
  phone: string;
  craftSpecialty: string;
  experienceYears: number;
  region: string;
  district: string;
  bio: string;
  avatarUrl?: string;
  telegramUsername?: string;
  instagramUrl?: string;
  verificationStatus: VerificationStatus;
  isFeatured: boolean;
  ratingAvg: number;
  reviewsCount: number;
  createdAt: string;
}

export interface ArtisanVerification {
  id: string;
  artisanId: string;
  documentType: string;
  documentNumber: string;
  documentFileName: string;
  notes?: string;
  status: Exclude<VerificationStatus, 'not_submitted'>;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface ArtisanShop {
  id: string;
  artisanId: string;
  shopName: string;
  shopSlug: string;
  description: string;
  bannerUrl?: string;
  logoUrl?: string;
  city: string;
  deliveryPolicy: string;
  returnPolicy: string;
  isActive: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  iconName: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Product {
  id: string;
  artisanId: string;
  shopId: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  priceUzs: number;
  stockQuantity: number;
  madeToOrder?: boolean;
  materials: string;
  dimensions?: string;
  weightGrams?: number;
  handmadeNote: string;
  productionDays: number;
  leadTimeText?: string;
  deliveryOptions?: DeliveryMethod[];
  shippingInfo: string;
  region: string;
  status: ProductStatus;
  moderationNote?: string;
  rejectionReason?: string;
  isFeatured: boolean;
  images: string[];
  viewsCount: number;
  salesCount: number;
  ratingAvg: number;
  reviewsCount: number;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface Address {
  id: string;
  userId: string;
  label: string;
  recipientName: string;
  phone: string;
  region: string;
  district: string;
  streetAddress: string;
  postalCode?: string;
  isDefault: boolean;
}

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  unitPriceUzs: number;
  quantity: number;
  lineTotalUzs: number;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  at: string;
  note: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  checkoutId: string;
  checkoutReference: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  deliveryRegion: string;
  deliveryAddress: string;
  deliveryMethod: DeliveryMethod;
  artisanId: string;
  shopName: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  subtotalUzs: number;
  shippingFeeUzs: number;
  totalUzs: number;
  customerNote?: string;
  items: OrderItem[];
  statusHistory: OrderStatusEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  checkoutId: string;
  checkoutReference: string;
  provider: 'click' | 'payme' | 'uzum' | 'manual' | 'cash_on_delivery';
  transactionRef: string;
  idempotencyKey: string;
  amountUzs: number;
  status: PaymentStatus;
  signatureVerified: boolean;
  createdAt: string;
  reconciledAt?: string;
}

export interface Review {
  id: string;
  productId: string;
  artisanId: string;
  customerId: string;
  customerName: string;
  orderId?: string;
  rating: number;
  comment: string;
  isPublished: boolean;
  createdAt: string;
}

export interface Conversation {
  id: string;
  customerId: string;
  customerName: string;
  artisanId: string;
  artisanName: string;
  shopName: string;
  productId?: string;
  productName?: string;
  lastMessageAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  category: 'order' | 'verification' | 'moderation' | 'message' | 'system';
  title: string;
  body: string;
  linkUrl?: string;
  isRead: boolean;
  createdAt: string;
}

export interface ReportItem {
  id: string;
  reporterId?: string;
  reporterName: string;
  targetType: 'product' | 'artisan' | 'review' | 'order' | 'other';
  targetId?: string;
  reason: string;
  description: string;
  status: 'open' | 'in_review' | 'resolved' | 'dismissed';
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId?: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'open' | 'answered' | 'closed';
  adminReply?: string;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  note?: string;
  createdAt: string;
}

export interface PlatformSettings {
  commissionPercent: number;
  freeShippingThresholdUzs: number;
  announcementText: string;
  featuredBannerHeadline: string;
}

export interface ProductFilterOptions {
  search?: string;
  categoryId?: string;
  region?: string;
  minPrice?: number;
  maxPrice?: number;
  onlyInStock?: boolean;
  onlyFeatured?: boolean;
  sortBy?: 'newest' | 'price_asc' | 'price_desc' | 'popular';
}
