import type {
  Address,
  ArtisanProfile,
  ArtisanShop,
  ArtisanVerification,
  AuditLogItem,
  Category,
  Conversation,
  Message,
  NotificationItem,
  Order,
  PaymentRecord,
  PlatformSettings,
  Product,
  Profile,
  ReportItem,
  Review,
  SupportTicket,
} from '../types/marketplace';

export const HERO_ATELIER_IMAGE = '/src/assets/images/hero_uzbek_craft_atelier_1797474856693.jpg';
export const IMG_RISHTON_CERAMIC = '/src/assets/images/product_rishton_ceramic_1797474856479.jpg';
export const IMG_MARGILAN_IKAT = '/src/assets/images/product_margilan_ikat_1797474857491.jpg';
export const IMG_BUXORO_SUZANI = '/src/assets/images/product_buxoro_suzani_1797474857446.jpg';
export const IMG_CHUST_PICHOQ = '/src/assets/images/product_chust_pichoq_1797474858038.jpg';
export const IMG_ARTISAN_PORTRAIT = '/src/assets/images/artisan_portrait_master_1797474858534.jpg';

export interface MarketplaceSeedState {
  profiles: Profile[];
  artisans: ArtisanProfile[];
  verifications: ArtisanVerification[];
  shops: ArtisanShop[];
  categories: Category[];
  products: Product[];
  favoritesByUser: Record<string, string[]>;
  cartsByUser: Record<string, Array<{ productId: string; quantity: number }>>;
  addresses: Address[];
  orders: Order[];
  payments: PaymentRecord[];
  reviews: Review[];
  conversations: Conversation[];
  messages: Message[];
  notifications: NotificationItem[];
  reports: ReportItem[];
  supportTickets: SupportTicket[];
  auditLogs: AuditLogItem[];
  settings: PlatformSettings;
}

export const INITIAL_SEED_STATE: MarketplaceSeedState = {
  profiles: [],
  artisans: [],
  verifications: [],
  shops: [],
  categories: [],
  products: [],
  favoritesByUser: {},
  cartsByUser: {},
  addresses: [],
  orders: [],
  payments: [],
  reviews: [],
  conversations: [],
  messages: [],
  notifications: [],
  reports: [],
  supportTickets: [],
  auditLogs: [],
  settings: {} as PlatformSettings,
};
