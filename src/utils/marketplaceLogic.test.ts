import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateArtisanNetEarnings,
  canArtisanTransitionOrder,
  canCustomerCancelOrder,
  canUserAccessRoute,
  canViewProductDetail,
  filterAndSortProducts,
  isUuid,
  isValidEmail,
  isVerifiedAdmin,
  mergeArtisansPreservingProfile,
  mergeCartItems,
  mergeProfilesForAdmin,
  mergeShopsPreservingData,
  parseVerifiedProfileRole,
  reconcilePaymentCallback,
  reconcileProductsOnSync,
  reconcileUserCartOnSync,
  sanitizeReturnTo,
  splitCartByArtisan,
  validateAndSummarizeCart,
} from './marketplaceLogic';
import { slugify } from './format';
import { buildSupabaseCheckoutRpcParams } from '../services/supabaseSync';
import type { ArtisanProfile, ArtisanShop, Order, PaymentRecord, Product, Profile } from '../types/marketplace';

const mockArtisans: ArtisanProfile[] = [
  {
    id: 'art-1',
    userId: 'u-art-1',
    username: 'rishton-usta',
    fullName: 'Alisher Nazirov',
    phone: '+998901112233',
    craftSpecialty: 'Kulolchilik',
    experienceYears: 20,
    region: "Farg'ona viloyati",
    district: 'Rishton',
    bio: 'Rishton kulolchiligi ustasi',
    verificationStatus: 'approved',
    isFeatured: true,
    ratingAvg: 4.9,
    reviewsCount: 18,
    createdAt: '2026-01-10T00:00:00Z',
  },
  {
    id: 'art-2',
    userId: 'u-art-2',
    username: 'margilon-ipak',
    fullName: 'Muborak Rahimova',
    phone: '+998902223344',
    craftSpecialty: 'Ipak to‘quvchilik',
    experienceYears: 14,
    region: "Farg'ona viloyati",
    district: "Marg'ilon",
    bio: 'Xonatlas ustasi',
    verificationStatus: 'approved',
    isFeatured: true,
    ratingAvg: 4.8,
    reviewsCount: 12,
    createdAt: '2026-01-12T00:00:00Z',
  },
];

const mockShops: ArtisanShop[] = [
  {
    id: 'shop-1',
    artisanId: 'art-1',
    shopName: 'Rishton Moviy Sopol',
    shopSlug: 'rishton-moviy-sopol',
    description: '',
    city: 'Rishton',
    deliveryPolicy: '',
    returnPolicy: '',
    isActive: true,
  },
  {
    id: 'shop-2',
    artisanId: 'art-2',
    shopName: "Marg'ilon Ipak Ustaxonasi",
    shopSlug: 'margilon-ipak-ustaxonasi',
    description: '',
    city: "Marg'ilon",
    deliveryPolicy: '',
    returnPolicy: '',
    isActive: true,
  },
];

const mockProducts: Product[] = [
  {
    id: 'prod-1',
    artisanId: 'art-1',
    shopId: 'shop-1',
    categoryId: 'cat-1',
    name: 'Rishton lagan',
    slug: 'rishton-lagan',
    description: 'Sopol lagan',
    priceUzs: 450000,
    stockQuantity: 4,
    materials: 'Loy, tabiiy sir',
    handmadeNote: "Qo'l mehnati",
    productionDays: 3,
    shippingInfo: 'Qadoqlangan',
    region: "Farg'ona viloyati",
    status: 'published',
    isFeatured: true,
    images: [],
    viewsCount: 100,
    salesCount: 25,
    ratingAvg: 4.9,
    reviewsCount: 10,
    createdAt: '2026-02-01T00:00:00Z',
  },
  {
    id: 'prod-2',
    artisanId: 'art-2',
    shopId: 'shop-2',
    categoryId: 'cat-2',
    name: "Marg'ilon adras",
    slug: 'margilon-adras',
    description: 'Ipak mato',
    priceUzs: 700000,
    stockQuantity: 2,
    materials: 'Ipak, paxta',
    handmadeNote: "Qo'l mehnati",
    productionDays: 5,
    shippingInfo: 'Qadoqlangan',
    region: "Farg'ona viloyati",
    status: 'published',
    isFeatured: false,
    images: [],
    viewsCount: 80,
    salesCount: 15,
    ratingAvg: 4.8,
    reviewsCount: 5,
    createdAt: '2026-02-05T00:00:00Z',
  },
];

test('validateAndSummarizeCart checks stock and calculates subtotal accurately', () => {
  const validResult = validateAndSummarizeCart(
    [
      { productId: 'prod-1', quantity: 2 },
      { productId: 'prod-2', quantity: 1 },
    ],
    mockProducts
  );
  assert.equal(validResult.valid, true);
  assert.equal(validResult.subtotalUzs, 1600000);
  assert.equal(validResult.totalItems, 3);

  const overStock = validateAndSummarizeCart([{ productId: 'prod-2', quantity: 5 }], mockProducts);
  assert.equal(overStock.valid, false);
  assert.match(overStock.errors[0], /faqat 2 dona qolgan/);
});

test('splitCartByArtisan separates multi-artisan cart into per-artisan orders and applies free shipping threshold', () => {
  const groups = splitCartByArtisan(
    [
      { productId: 'prod-1', quantity: 1 }, // 450,000 -> shipping 35,000
      { productId: 'prod-2', quantity: 1 }, // 700,000 -> >= 650,000 -> free shipping 0
    ],
    mockProducts,
    mockShops,
    'courier',
    650000
  );

  assert.equal(groups.length, 2);
  const g1 = groups.find((g) => g.artisanId === 'art-1')!;
  const g2 = groups.find((g) => g.artisanId === 'art-2')!;
  assert.equal(g1.shippingFeeUzs, 35000);
  assert.equal(g1.totalUzs, 485000);
  assert.equal(g2.shippingFeeUzs, 0);
  assert.equal(g2.totalUzs, 700000);
});

test('filterAndSortProducts filters by search query and sorts by price ascending', () => {
  const result = filterAndSortProducts(mockProducts, mockArtisans, {
    search: 'adras',
    sortBy: 'price_asc',
  });
  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'prod-2');

  const allAsc = filterAndSortProducts(mockProducts, mockArtisans, { sortBy: 'price_asc' });
  assert.equal(allAsc[0].id, 'prod-1');
  assert.equal(allAsc[1].id, 'prod-2');
});

test('RBAC and order state transition rules prevent unauthorized transitions', () => {
  assert.equal(canUserAccessRoute('visitor', 'customer'), false);
  assert.equal(canUserAccessRoute('customer', 'artisan'), false);
  assert.equal(canUserAccessRoute('artisan', 'artisan'), true);
  assert.equal(canUserAccessRoute('admin', 'admin'), true);

  assert.equal(canArtisanTransitionOrder('pending', 'confirmed'), true);
  assert.equal(canArtisanTransitionOrder('pending', 'delivered'), false);
  assert.equal(
    canCustomerCancelOrder({ status: 'pending' } as Order),
    true
  );
  assert.equal(
    canCustomerCancelOrder({ status: 'shipped' } as Order),
    false
  );
});

test('reconcilePaymentCallback enforces signature, amount check, and idempotency', () => {
  const payment: PaymentRecord = {
    id: 'pay-1',
    checkoutId: 'chk-1',
    checkoutReference: 'HNR-2026-001',
    provider: 'click',
    transactionRef: 'TX-1',
    idempotencyKey: 'idem-1',
    amountUzs: 485000,
    status: 'initiated',
    signatureVerified: false,
    createdAt: '2026-02-01T00:00:00Z',
  };

  const badSig = reconcilePaymentCallback(payment, 485000, false, 'complete');
  assert.equal(badSig.accepted, false);

  const badAmt = reconcilePaymentCallback(payment, 1000, true, 'complete');
  assert.equal(badAmt.accepted, false);

  const ok = reconcilePaymentCallback(payment, 485000, true, 'complete');
  assert.equal(ok.accepted, true);
  assert.equal(ok.nextStatus, 'paid');

  const idempotentRepeat = reconcilePaymentCallback({ ...payment, status: 'paid' }, 485000, true, 'complete');
  assert.equal(idempotentRepeat.accepted, true);
  assert.equal(idempotentRepeat.idempotent, true);
});

test('calculateArtisanNetEarnings excludes cancelled orders and deducts platform commission', () => {
  const orders = [
    { subtotalUzs: 500000, status: 'delivered' },
    { subtotalUzs: 300000, status: 'cancelled' },
  ] as Order[];
  const earnings = calculateArtisanNetEarnings(orders, 7);
  assert.equal(earnings.grossUzs, 500000);
  assert.equal(earnings.commissionUzs, 35000);
  assert.equal(earnings.netUzs, 465000);
});

test('buildSupabaseCheckoutRpcParams maps checkout payload cleanly for SQL RPC', () => {
  const params = buildSupabaseCheckoutRpcParams({
    customerName: ' Dilnoza Karimova ',
    customerPhone: ' +998904121890 ',
    deliveryRegion: 'Toshkent shahri',
    deliveryAddress: ' Chilonzor 5-12 ',
    deliveryMethod: 'courier',
    paymentMethod: 'click_sandbox',
    cartItems: [{ productId: 'prod-1', quantity: 2 }],
    idempotencyKey: 'idem-123',
  });
  assert.equal(params.p_customer_name, 'Dilnoza Karimova');
  assert.equal(params.p_delivery_address, 'Chilonzor 5-12');
  assert.deepEqual(params.p_items, [{ product_id: 'prod-1', quantity: 2 }]);
  assert.equal(params.p_idempotency_key, 'idem-123');
});

test('slugify handles Uzbek Latin apostrophes and isValidEmail checks formatting', () => {
  assert.equal(slugify("O'zbekiston Qo'l Mehnati"), 'ozbekiston-qol-mehnati');
  assert.equal(slugify("Marg'ilon G'ijduvon"), 'margilon-gijduvon');
  assert.equal(isValidEmail('xaridor@hunarim.uz'), true);
  assert.equal(isValidEmail('not-an-email'), false);
});

test('mergeCartItems merges guest cart into user cart while respecting stock caps', () => {
  const merged = mergeCartItems(
    [
      { productId: 'prod-1', quantity: 3 },
      { productId: 'prod-2', quantity: 5 },
    ],
    [{ productId: 'prod-1', quantity: 2 }],
    mockProducts
  );
  assert.deepEqual(merged, [
    { productId: 'prod-1', quantity: 4 },
    { productId: 'prod-2', quantity: 2 },
  ]);
});

test('parseVerifiedProfileRole, isVerifiedAdmin, and sanitizeReturnTo enforce safe auth boundaries', () => {
  assert.equal(parseVerifiedProfileRole('admin'), 'admin');
  assert.equal(parseVerifiedProfileRole('artisan'), 'artisan');
  assert.equal(parseVerifiedProfileRole('superadmin'), 'customer');
  assert.equal(parseVerifiedProfileRole(undefined), 'customer');

  assert.equal(isVerifiedAdmin({ role: 'admin' }), true);
  assert.equal(isVerifiedAdmin({ role: 'customer' }), false);
  assert.equal(isVerifiedAdmin(null), false);

  assert.equal(sanitizeReturnTo('/checkout'), '/checkout');
  assert.equal(sanitizeReturnTo('/products/rishton-lagan'), '/products/rishton-lagan');
  assert.equal(sanitizeReturnTo('https://evil.example/phish'), '/');
  assert.equal(sanitizeReturnTo('//evil.example'), '/');
  assert.equal(sanitizeReturnTo('/admin'), '/');
  assert.equal(sanitizeReturnTo('/login'), '/');
});

test('isUuid validates PostgreSQL UUID format and rejects demo/seed IDs such as prod-7', () => {
  assert.equal(isUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isUuid('A1B2C3D4-E5F6-7890-ABCD-EF1234567890'), true);
  assert.equal(isUuid('prod-7'), false);
  assert.equal(isUuid('prod-1'), false);
  assert.equal(isUuid('art-1'), false);
  assert.equal(isUuid(''), false);
  assert.equal(isUuid(null), false);
  assert.equal(isUuid(undefined), false);
});

test('reconcileUserCartOnSync preserves local/seed cart when remoteCart is empty and merges guest+remote safely', () => {
  // 1. Seed/local cart must NOT be wiped to [] when Supabase returns []
  const preserved = reconcileUserCartOnSync({
    guestCart: [],
    localUserCart: [{ productId: 'prod-1', quantity: 2 }],
    remoteCart: [],
    products: mockProducts,
  });
  assert.deepEqual(preserved, [{ productId: 'prod-1', quantity: 2 }]);

  // 2. Guest cart merges cleanly even if remoteCart is []
  const mergedGuest = reconcileUserCartOnSync({
    guestCart: [{ productId: 'prod-2', quantity: 1 }],
    localUserCart: [{ productId: 'prod-1', quantity: 1 }],
    remoteCart: [],
    products: mockProducts,
  });
  assert.deepEqual(mergedGuest, [
    { productId: 'prod-1', quantity: 1 },
    { productId: 'prod-2', quantity: 1 },
  ]);

  // 3. Remote items not in localUserCart are added while keeping local quantities
  const mergedRemote = reconcileUserCartOnSync({
    guestCart: [],
    localUserCart: [{ productId: 'prod-1', quantity: 3 }],
    remoteCart: [
      { productId: 'prod-1', quantity: 1 },
      { productId: 'prod-2', quantity: 2 },
    ],
    products: mockProducts,
  });
  assert.deepEqual(mergedRemote, [
    { productId: 'prod-1', quantity: 3 },
    { productId: 'prod-2', quantity: 2 },
  ]);
});

test('splitCartByArtisan handles stringified prices and delivery method switching accurately', () => {
  const stringPriceProduct = {
    ...mockProducts[0],
    priceUzs: '420000' as unknown as number,
  };
  const courierGroups = splitCartByArtisan(
    [{ productId: 'prod-1', quantity: 1 }],
    [stringPriceProduct],
    mockShops,
    'courier',
    650000
  );
  assert.equal(courierGroups.length, 1);
  assert.equal(courierGroups[0].subtotalUzs, 420000);
  assert.equal(courierGroups[0].shippingFeeUzs, 35000);
  assert.equal(courierGroups[0].totalUzs, 455000);

  const pickupGroups = splitCartByArtisan(
    [{ productId: 'prod-1', quantity: 1 }],
    [stringPriceProduct],
    mockShops,
    'pickup',
    650000
  );
  assert.equal(pickupGroups[0].shippingFeeUzs, 0);
  assert.equal(pickupGroups[0].totalUzs, 420000);
});

test('mergeArtisansPreservingProfile deduplicates by userId, prefers UUID id, and preserves populated fields over empty remote values', () => {
  const localCompleted: ArtisanProfile = {
    id: 'artisan-local-1',
    userId: '550e8400-e29b-41d4-a716-446655440000',
    username: 'rishton-ustaxona',
    fullName: 'Dilshod Karimov',
    phone: '+998901234567',
    craftSpecialty: 'Kulolchilik',
    experienceYears: 7,
    region: "Farg'ona viloyati",
    district: 'Rishton tumani',
    bio: 'Oilaviy sopol ustaxonasi',
    verificationStatus: 'not_submitted',
    isFeatured: false,
    ratingAvg: 0,
    reviewsCount: 0,
    createdAt: '2026-02-01T00:00:00Z',
  };

  const remotePartial: ArtisanProfile = {
    id: '550e8400-e29b-41d4-a716-446655440099',
    userId: '550e8400-e29b-41d4-a716-446655440000',
    username: 'rishton-ustaxona',
    fullName: 'rishton-ustaxona',
    phone: '',
    craftSpecialty: '',
    experienceYears: 0,
    region: "Farg'ona viloyati",
    district: '',
    bio: '',
    verificationStatus: 'not_submitted',
    isFeatured: false,
    ratingAvg: 0,
    reviewsCount: 0,
    createdAt: '2026-02-01T00:00:00Z',
  };

  const merged = mergeArtisansPreservingProfile([localCompleted], [remotePartial]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, '550e8400-e29b-41d4-a716-446655440099');
  assert.equal(merged[0].fullName, 'Dilshod Karimov');
  assert.equal(merged[0].phone, '+998901234567');
  assert.equal(merged[0].craftSpecialty, 'Kulolchilik');
  assert.equal(merged[0].district, 'Rishton tumani');
  assert.equal(merged[0].bio, 'Oilaviy sopol ustaxonasi');
});

test('mergeShopsPreservingData deduplicates by artisanId and keeps non-empty shop fields', () => {
  const localShop: ArtisanShop = {
    id: 'shop-local-1',
    artisanId: '550e8400-e29b-41d4-a716-446655440099',
    shopName: 'Rishton Sopol Ustaxonasi',
    shopSlug: 'rishton-sopol-ustaxonasi',
    description: 'Moviy sopol buyumlar',
    city: 'Rishton tumani',
    deliveryPolicy: 'Kuryer',
    returnPolicy: '7 kun',
    isActive: true,
  };
  const remoteShop: ArtisanShop = {
    id: '550e8400-e29b-41d4-a716-446655440123',
    artisanId: '550e8400-e29b-41d4-a716-446655440099',
    shopName: '',
    shopSlug: 'rishton-sopol-ustaxonasi',
    description: '',
    city: '',
    deliveryPolicy: 'Kuryer',
    returnPolicy: '7 kun',
    isActive: true,
  };

  const merged = mergeShopsPreservingData([localShop], [remoteShop]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, '550e8400-e29b-41d4-a716-446655440123');
  assert.equal(merged[0].shopName, 'Rishton Sopol Ustaxonasi');
  assert.equal(merged[0].description, 'Moviy sopol buyumlar');
  assert.equal(merged[0].city, 'Rishton tumani');
});

test('mergeProfilesForAdmin merges Supabase profiles, keeps admin role over stale artisan, and includes artisan/order users', () => {
  const adminUuid = '11111111-1111-4111-8111-111111111111';
  const jorabekUuid = '22222222-2222-4222-8222-222222222222';
  const orderOnlyCustomerUuid = '33333333-3333-4333-8333-333333333333';
  const artisanOnlyUuid = '44444444-4444-4444-8444-444444444444';

  const baseProfiles: Profile[] = [
    {
      id: 'user-customer-1',
      fullName: 'Dilnoza Karimova',
      email: 'xaridor@hunarim.uz',
      phone: '+998904121890',
      region: 'Toshkent shahri',
      role: 'customer',
      accountStatus: 'active',
      emailVerified: true,
      createdAt: '2026-09-12T09:00:00Z',
    },
    {
      // Stale local record showing artisan instead of admin
      id: 'user-local-abdulloh',
      fullName: 'Abdulloh',
      email: 'abdullohww77@gmail.com',
      phone: '',
      region: 'Toshkent shahri',
      role: 'artisan',
      accountStatus: 'active',
      emailVerified: true,
      createdAt: '2026-11-01T10:00:00Z',
    },
  ];

  const remoteProfiles: Profile[] = [
    {
      id: adminUuid,
      fullName: 'Abdulloh Admin',
      email: 'abdullohww77@gmail.com',
      phone: '+998901110000',
      region: 'Toshkent shahri',
      role: 'admin',
      accountStatus: 'active',
      emailVerified: true,
      createdAt: '2026-11-01T10:00:00Z',
    },
    {
      id: jorabekUuid,
      fullName: 'Jorabek',
      email: 'jorabek28@gmail.com',
      phone: '+998912223344',
      region: 'Samarqand viloyati',
      role: 'customer',
      accountStatus: 'active',
      emailVerified: true,
      createdAt: '2026-12-17T12:00:00Z',
    },
  ];

  const extraArtisan: ArtisanProfile = {
    id: 'art-extra',
    userId: artisanOnlyUuid,
    username: 'buxoro-usta',
    fullName: 'Sardor Miskar',
    phone: '+998935556677',
    craftSpecialty: 'Miskarlik',
    experienceYears: 8,
    region: 'Buxoro viloyati',
    district: 'Buxoro',
    bio: '',
    verificationStatus: 'pending',
    isFeatured: false,
    ratingAvg: 0,
    reviewsCount: 0,
    createdAt: '2026-12-16T08:00:00Z',
  };

  // Also test that an artisan entry linked to admin does NOT downgrade admin to artisan
  const adminArtisanEntry: ArtisanProfile = {
    ...extraArtisan,
    id: 'art-admin',
    userId: adminUuid,
  };

  const extraOrder = {
    id: 'ord-extra',
    customerId: orderOnlyCustomerUuid,
    customerName: 'Madina Xaridor',
    customerPhone: '+998998887766',
    deliveryRegion: 'Andijon viloyati',
    createdAt: '2026-12-18T09:00:00Z',
  } as Order;

  const merged = mergeProfilesForAdmin({
    baseProfiles,
    remoteProfiles,
    currentUser: remoteProfiles[0],
    artisans: [extraArtisan, adminArtisanEntry],
    orders: [extraOrder],
  });

  // No duplicate abdullohww77@gmail.com row
  const abdullohMatches = merged.filter((p) => p.email === 'abdullohww77@gmail.com');
  assert.equal(abdullohMatches.length, 1);
  assert.equal(abdullohMatches[0].id, adminUuid);
  assert.equal(abdullohMatches[0].role, 'admin');

  // Registered user jorabek28@gmail.com is included
  const jorabek = merged.find((p) => p.email === 'jorabek28@gmail.com');
  assert.ok(jorabek);
  assert.equal(jorabek.fullName, 'Jorabek');
  assert.equal(jorabek.role, 'customer');

  // Artisan without explicit profile row and order-only customer are reconciled
  const artUser = merged.find((p) => p.id === artisanOnlyUuid);
  assert.ok(artUser);
  assert.equal(artUser.role, 'artisan');
  assert.equal(artUser.fullName, 'Sardor Miskar');

  const ordUser = merged.find((p) => p.id === orderOnlyCustomerUuid);
  assert.ok(ordUser);
  assert.equal(ordUser.role, 'customer');
  assert.equal(ordUser.fullName, 'Madina Xaridor');
});

test('reconcileProductsOnSync purges rejected UUID products from stale cache and respects seedOverrides', () => {
  const rejectedKnifeUuid = '99999999-9999-4999-8999-999999999991';
  const activePlateUuid = '99999999-9999-4999-8999-999999999992';

  const cachedRejectedKnife: Product = {
    ...mockProducts[0],
    id: rejectedKnifeUuid,
    artisanId: 'art-1',
    name: "Chust pichog'i (yangi)",
    slug: 'chust-pichogi-yangi',
    status: 'published',
    isFeatured: true,
  };
  const activePlate: Product = {
    ...mockProducts[0],
    id: activePlateUuid,
    name: 'Rishton lagan',
    slug: 'rishton-lagan',
    status: 'published',
    isFeatured: true,
  };
  const seedKnife: Product = {
    ...mockProducts[0],
    id: 'prod-4',
    name: 'Chust "Sardor" oshxona pichog‘i va charm qin',
    slug: 'chust-sardor-oshxona-pichogi',
    status: 'published',
    isFeatured: true,
  };

  // Scenario 1: Another user / browser has stale localStorage cache, Supabase only returns activePlate
  const syncedPublic = reconcileProductsOnSync({
    baseProducts: [cachedRejectedKnife, activePlate, seedKnife],
    remotePublishedProducts: [activePlate],
    seedOverrides: {
      'prod-4': {
        status: 'rejected',
        isFeatured: false,
        rejectionReason: "Sifatsiz suratlar sababli rad etildi",
      },
    },
    remoteSyncSucceeded: true,
  });

  // Stale UUID rejected product must be purged completely from public state
  assert.equal(syncedPublic.some((p) => p.id === rejectedKnifeUuid), false);
  // Seed product prod-4 overridden to rejected and unfeatured
  const syncedSeedKnife = syncedPublic.find((p) => p.id === 'prod-4');
  assert.ok(syncedSeedKnife);
  assert.equal(syncedSeedKnife.status, 'rejected');
  assert.equal(syncedSeedKnife.isFeatured, false);

  // Public filter excludes both rejected items even with onlyFeatured: true
  const publicCatalog = filterAndSortProducts(syncedPublic, mockArtisans, { sortBy: 'newest' });
  assert.deepEqual(publicCatalog.map((p) => p.id), [activePlateUuid]);
  const featuredCatalog = filterAndSortProducts(syncedPublic, mockArtisans, { onlyFeatured: true });
  assert.deepEqual(featuredCatalog.map((p) => p.id), [activePlateUuid]);

  // Scenario 2: Even when remotePublishedProducts is [] (zero published listings), stale UUID cache is cleared
  const syncedEmptyRemote = reconcileProductsOnSync({
    baseProducts: [cachedRejectedKnife],
    remotePublishedProducts: [],
    remoteSyncSucceeded: true,
  });
  assert.equal(syncedEmptyRemote.length, 0);

  // Scenario 3: Admin view retains rejected product in admin state while excluding from public filter
  const syncedAdmin = reconcileProductsOnSync({
    baseProducts: [cachedRejectedKnife],
    remotePublishedProducts: [],
    adminAllProducts: [{ ...cachedRejectedKnife, status: 'rejected', isFeatured: false }],
    remoteSyncSucceeded: true,
  });
  assert.equal(syncedAdmin.length, 1);
  assert.equal(syncedAdmin[0].status, 'rejected');
  assert.equal(filterAndSortProducts(syncedAdmin, mockArtisans, { sortBy: 'newest' }).length, 0);
});

test('canViewProductDetail blocks rejected/pending/draft products for public visitors and allows owner/admin', () => {
  const rejectedProduct: Product = {
    ...mockProducts[0],
    id: '99999999-9999-4999-8999-999999999991',
    artisanId: 'art-1',
    status: 'rejected',
  };

  assert.equal(canViewProductDetail(rejectedProduct, null, mockArtisans), false);
  assert.equal(
    canViewProductDetail(rejectedProduct, { id: 'other-user', role: 'customer' }, mockArtisans),
    false
  );
  assert.equal(
    canViewProductDetail(rejectedProduct, { id: 'u-art-1', role: 'artisan' }, mockArtisans),
    true
  );
  assert.equal(
    canViewProductDetail(rejectedProduct, { id: 'admin-1', role: 'admin' }, mockArtisans),
    true
  );
  assert.equal(
    canViewProductDetail({ ...rejectedProduct, status: 'published' }, null, mockArtisans),
    true
  );
});


