import test from 'node:test';
import assert from 'node:assert/strict';
import { infoPagesContent } from './infoPagesContent';
import {
  DEFAULT_LANGUAGE,
  getLocalizedOrderStatus,
  getLocalizedPaymentMethod,
  getLocalizedPaymentStatus,
  getLocalizedProductStatus,
  getLocalizedVerificationStatus,
  normalizeLanguage,
  resolveTranslation,
  translations,
} from './translations';

test('normalizeLanguage validates supported locales and falls back to uz', () => {
  assert.equal(normalizeLanguage('uz'), 'uz');
  assert.equal(normalizeLanguage('en'), 'en');
  assert.equal(normalizeLanguage('ru'), 'ru');
  assert.equal(normalizeLanguage('fr'), DEFAULT_LANGUAGE);
  assert.equal(normalizeLanguage(null), DEFAULT_LANGUAGE);
  assert.equal(normalizeLanguage(undefined), DEFAULT_LANGUAGE);
});

test('resolveTranslation returns localized text for loading, nav, and product actions', () => {
  assert.equal(resolveTranslation('uz', 'common.loading'), 'Yuklanmoqda...');
  assert.equal(resolveTranslation('en', 'common.loading'), 'Loading...');
  assert.equal(resolveTranslation('ru', 'common.loading'), 'Загрузка...');

  assert.equal(resolveTranslation('uz', 'product.messageArtisan'), 'Ustaga yozish');
  assert.equal(resolveTranslation('en', 'product.messageArtisan'), 'Message artisan');
  assert.equal(resolveTranslation('ru', 'product.messageArtisan'), 'Написать мастеру');

  assert.equal(resolveTranslation('uz', 'product.callArtisan'), "Qo'ng'iroq qilish");
  assert.equal(resolveTranslation('en', 'product.callArtisan'), 'Call artisan');
  assert.equal(resolveTranslation('ru', 'product.callArtisan'), 'Позвонить');
});

test('resolveTranslation interpolates placeholders and safely handles missing keys', () => {
  assert.equal(resolveTranslation('en', 'nav.cartAria', { count: 3 }), 'Cart (3 items)');
  assert.equal(resolveTranslation('ru', 'product.inStock', { count: 5 }), 'В наличии (5 шт.)');
  assert.equal(resolveTranslation('en', 'nonexistent.deep.key'), 'nonexistent.deep.key');
});

test('all three translation dictionaries keep matching top-level and nested key parity', () => {
  const collectKeys = (obj: Record<string, unknown>, prefix = ''): string[] => {
    const out: string[] = [];
    for (const [k, v] of Object.entries(obj)) {
      const full = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object') {
        out.push(...collectKeys(v as Record<string, unknown>, full));
      } else {
        out.push(full);
      }
    }
    return out.sort();
  };

  const uzKeys = collectKeys(translations.uz as unknown as Record<string, unknown>);
  const enKeys = collectKeys(translations.en as unknown as Record<string, unknown>);
  const ruKeys = collectKeys(translations.ru as unknown as Record<string, unknown>);

  assert.deepEqual(enKeys, uzKeys);
  assert.deepEqual(ruKeys, uzKeys);
});

test('localized status helpers map every status across uz, en, and ru', () => {
  assert.equal(getLocalizedProductStatus('uz', 'published'), 'Faol');
  assert.equal(getLocalizedProductStatus('en', 'published'), 'Active');
  assert.equal(getLocalizedProductStatus('ru', 'published'), 'Активен');

  assert.equal(getLocalizedOrderStatus('en', 'delivered'), 'Delivered');
  assert.equal(getLocalizedVerificationStatus('ru', 'approved'), 'Подтверждён');
  assert.equal(getLocalizedPaymentMethod('en', 'cash_on_delivery'), 'Cash on delivery');
  assert.equal(getLocalizedPaymentStatus('ru', 'paid'), 'Оплачен');
});

test('infoPagesContent has structural parity, non-placeholder legal/shipping/artisan FAQ copy, and pre-launch legal notice in UZ/EN/RU', () => {
  const forbiddenPlaceholder = /\b(lorem ipsum|todo|tbd|replace_me|coming soon)\b/i;

  for (const lang of ['uz', 'en', 'ru'] as const) {
    const content = infoPagesContent[lang];
    assert.ok(content.terms.sections.length >= 6, `${lang} terms sections`);
    assert.ok(content.privacy.sections.length >= 5, `${lang} privacy sections`);
    assert.ok(content.shippingReturns.methods.length >= 3, `${lang} shipping methods`);
    assert.ok(content.shippingReturns.sections.length >= 4, `${lang} shipping sections`);
    assert.ok(content.faq.buyerItems.length >= 4, `${lang} buyer FAQ items`);
    assert.ok(content.faq.artisanItems.length >= 5, `${lang} artisan FAQ items`);
    assert.ok(content.common.preLaunchEntityNote.length > 40, `${lang} pre-launch legal entity notice`);

    const serialized = JSON.stringify(content);
    assert.equal(forbiddenPlaceholder.test(serialized), false, `${lang} contains placeholder text`);
  }

  assert.equal(infoPagesContent.en.terms.sections.length, infoPagesContent.uz.terms.sections.length);
  assert.equal(infoPagesContent.ru.terms.sections.length, infoPagesContent.uz.terms.sections.length);
  assert.equal(infoPagesContent.en.privacy.sections.length, infoPagesContent.uz.privacy.sections.length);
  assert.equal(infoPagesContent.ru.privacy.sections.length, infoPagesContent.uz.privacy.sections.length);
  assert.equal(infoPagesContent.en.faq.artisanItems.length, infoPagesContent.uz.faq.artisanItems.length);
  assert.equal(infoPagesContent.ru.faq.artisanItems.length, infoPagesContent.uz.faq.artisanItems.length);
});
