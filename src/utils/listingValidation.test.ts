import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatUzPhoneMask,
  isArtisanProfileComplete,
  isValidInstagramUrl,
  isValidTelegramHandle,
  isValidUzPhone,
  normalizeUzPhone,
  toListingStatus,
  toProductStatus,
  validateArtisanProfileForm,
  validateImageFileMetadata,
  validateProductListingForm,
} from './listingValidation';
import { getDistrictsForRegion } from './uzbekistanLocations';

test('Uzbek phone mask and normalization validate +998XXXXXXXXX cleanly', () => {
  assert.equal(normalizeUzPhone('+998 90 123 45 67'), '+998901234567');
  assert.equal(normalizeUzPhone('901234567'), '+998901234567');
  assert.equal(formatUzPhoneMask('998901234567'), '+998 90 123 45 67');
  assert.equal(isValidUzPhone('+998901234567'), true);
  assert.equal(isValidUzPhone('+99890123'), false);
});

test('Artisan profile validation checks required fields, bio limit, and social formats', () => {
  const invalid = validateArtisanProfileForm({
    fullName: 'Al',
    shopName: 'S',
    phone: '+99890',
    region: 'Unknown',
    district: '',
    specialty: '',
    experienceYears: 2,
    bio: 'x'.repeat(501),
    telegramUsername: 'bad handle!',
    instagramUrl: 'https://evil.example/foo',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.shopName);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.region);
  assert.ok(invalid.errors.district);
  assert.ok(invalid.errors.specialty);
  assert.ok(invalid.errors.bio);
  assert.ok(invalid.errors.telegramUsername);
  assert.ok(invalid.errors.instagramUrl);

  const valid = validateArtisanProfileForm({
    fullName: 'Azizbek Karimov',
    shopName: 'Rishton Sopol Ustaxonasi',
    phone: '+998 90 555 44 33',
    region: "Farg'ona viloyati",
    district: 'Rishton tumani',
    specialty: 'Kulolchilik',
    experienceYears: 8,
    bio: "Olti avlodlik kulolchilik an'analarini davom ettiraman.",
    telegramUsername: '@rishton_sopol',
    instagramUrl: 'https://instagram.com/rishton.sopol',
  });
  assert.equal(valid.valid, true);
  assert.equal(isValidTelegramHandle('https://t.me/rishton_sopol'), true);
  assert.equal(isValidInstagramUrl('@rishton.sopol'), true);
});

test('Product listing validation enforces lengths, positive integer price, 1..5 images, and delivery options', () => {
  const bad = validateProductListingForm({
    title: 'Abc',
    categoryId: '',
    priceUzs: -100,
    stockQuantity: 0,
    madeToOrder: false,
    images: [],
    description: 'Juda qisqa',
    leadTimeText: '',
    deliveryOptions: [],
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.title);
  assert.ok(bad.errors.categoryId);
  assert.ok(bad.errors.priceUzs);
  assert.ok(bad.errors.stockQuantity);
  assert.ok(bad.errors.images);
  assert.ok(bad.errors.description);
  assert.ok(bad.errors.leadTimeText);
  assert.ok(bad.errors.deliveryOptions);

  const goodMadeToOrder = validateProductListingForm({
    title: 'Rishton moviy lagan (36 sm)',
    categoryId: 'cat-1',
    priceUzs: 450000,
    stockQuantity: 0,
    madeToOrder: true,
    images: ['https://example.com/1.jpg'],
    description: 'Tabiiy ishqorli sir bilan qoplangan va qolda naqshlangan lagan.',
    leadTimeText: 'Buyurtmaga 5 kunda tayyorlanadi',
    deliveryOptions: ['pickup', 'postal'],
  });
  assert.equal(goodMadeToOrder.valid, true);
});

test('Image metadata validation enforces MIME type and size caps for avatar (2MB) and product (5MB)', () => {
  assert.equal(
    validateImageFileMetadata({ type: 'image/jpeg', size: 1024 * 1024, name: 'photo.jpg' }, 'avatar'),
    null
  );
  assert.ok(
    validateImageFileMetadata({ type: 'image/png', size: 3 * 1024 * 1024, name: 'big.png' }, 'avatar')
  );
  assert.ok(
    validateImageFileMetadata({ type: 'application/pdf', size: 5000, name: 'doc.pdf' }, 'product')
  );
  assert.ok(
    validateImageFileMetadata({ type: 'image/webp', size: 6 * 1024 * 1024, name: 'huge.webp' }, 'product')
  );
});

test('Profile completeness, district lookup, and listing status mapping work deterministically', () => {
  assert.equal(isArtisanProfileComplete(undefined), false);
  assert.equal(
    isArtisanProfileComplete({
      id: 'a1',
      userId: 'u1',
      username: 'usta',
      fullName: 'Dilshod',
      phone: '+998901234567',
      craftSpecialty: 'Kulolchilik',
      experienceYears: 5,
      region: "Farg'ona viloyati",
      district: 'Rishton tumani',
      bio: '',
      verificationStatus: 'not_submitted',
      isFeatured: false,
      ratingAvg: 0,
      reviewsCount: 0,
      createdAt: '2026-01-01T00:00:00Z',
    }),
    true
  );

  assert.ok(getDistrictsForRegion("Farg'ona viloyati").includes('Rishton tumani'));
  assert.equal(toListingStatus('pending_moderation'), 'pending');
  assert.equal(toListingStatus('published'), 'approved');
  assert.equal(toListingStatus('archived'), 'inactive');
  assert.equal(toProductStatus('pending'), 'pending_moderation');
  assert.equal(toProductStatus('approved'), 'published');

  // When artisan_profiles row lacks full_name / phone (unmigrated DB column), fallback to user profile
  const partialRemoteArtisan = {
    id: '550e8400-e29b-41d4-a716-446655440001',
    userId: '550e8400-e29b-41d4-a716-446655440000',
    username: 'rishton-ustaxona',
    fullName: 'rishton-ustaxona',
    phone: '',
    craftSpecialty: 'Kulolchilik',
    experienceYears: 5,
    region: "Farg'ona viloyati",
    district: 'Rishton tumani',
    bio: '',
    verificationStatus: 'not_submitted' as const,
    isFeatured: false,
    ratingAvg: 0,
    reviewsCount: 0,
    createdAt: '2026-01-01T00:00:00Z',
  };
  assert.equal(isArtisanProfileComplete(partialRemoteArtisan, null), false);
  assert.equal(
    isArtisanProfileComplete(partialRemoteArtisan, null, {
      fullName: 'Dilshod Karimov',
      phone: '+998901234567',
    }),
    true
  );
  assert.equal(
    isArtisanProfileComplete(partialRemoteArtisan, {
      id: 'shop-1',
      artisanId: partialRemoteArtisan.id,
      shopName: 'Ab',
      shopSlug: 'ab',
      description: '',
      city: 'Rishton',
      deliveryPolicy: '',
      returnPolicy: '',
      isActive: true,
    }, {
      fullName: 'Dilshod Karimov',
      phone: '+998901234567',
    }),
    false
  );
});

