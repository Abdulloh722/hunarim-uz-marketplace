import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_APP_URL, normalizeAppUrl } from '../config/env';
import {
  buildCanonicalUrl,
  buildSeoMetadata,
  formatSeoTitle,
  normalizeCanonicalPath,
  resolveSeoImageUrl,
} from './seo';

test('normalizeAppUrl defaults to https://hunarim.uz and respects valid VITE_APP_URL values', () => {
  assert.equal(normalizeAppUrl(undefined), DEFAULT_APP_URL);
  assert.equal(normalizeAppUrl(''), DEFAULT_APP_URL);
  assert.equal(normalizeAppUrl('https://YOUR_PROJECT_REF.example.com'), DEFAULT_APP_URL);
  assert.equal(normalizeAppUrl('https://hunarim.uz/'), 'https://hunarim.uz');
  assert.equal(normalizeAppUrl('https://staging.hunarim.uz/'), 'https://staging.hunarim.uz');
  assert.equal(normalizeAppUrl('http://localhost:3000/'), 'http://localhost:3000');
  assert.equal(normalizeAppUrl('ftp://hunarim.uz'), DEFAULT_APP_URL);
  assert.equal(normalizeAppUrl('not-a-url'), DEFAULT_APP_URL);
});

test('normalizeCanonicalPath and buildCanonicalUrl reject unsafe paths and strip query/hash', () => {
  assert.equal(normalizeCanonicalPath('/'), '/');
  assert.equal(normalizeCanonicalPath('/products/'), '/products');
  assert.equal(normalizeCanonicalPath('/products?sort=newest#top'), '/products');
  assert.equal(normalizeCanonicalPath('//evil.com'), undefined);
  assert.equal(normalizeCanonicalPath('products'), undefined);

  assert.equal(buildCanonicalUrl('/', 'https://hunarim.uz'), 'https://hunarim.uz/');
  assert.equal(buildCanonicalUrl('/products', 'https://staging.hunarim.uz/'), 'https://staging.hunarim.uz/products');
  assert.equal(buildCanonicalUrl('//evil.com', 'https://hunarim.uz'), undefined);
});

test('resolveSeoImageUrl resolves relative paths and falls back to default OG image on data URLs', () => {
  assert.equal(
    resolveSeoImageUrl('/assets/rishton.jpg', 'https://hunarim.uz'),
    'https://hunarim.uz/assets/rishton.jpg'
  );
  assert.equal(
    resolveSeoImageUrl('https://cdn.hunarim.uz/items/1.jpg', 'https://hunarim.uz'),
    'https://cdn.hunarim.uz/items/1.jpg'
  );
  assert.equal(
    resolveSeoImageUrl('data:image/png;base64,AAA', 'https://hunarim.uz'),
    'https://hunarim.uz/og-image.jpg'
  );
  assert.equal(resolveSeoImageUrl(undefined, 'https://staging.hunarim.uz'), 'https://staging.hunarim.uz/og-image.jpg');
});

test('formatSeoTitle avoids duplicate Hunarim.uz suffix', () => {
  assert.equal(formatSeoTitle('Mahsulotlar'), 'Mahsulotlar | Hunarim.uz');
  assert.equal(formatSeoTitle('Hunarim.uz — Bosh sahifa'), 'Hunarim.uz — Bosh sahifa');
});

test('buildSeoMetadata outputs localized OpenGraph, Twitter, canonical, and robots metadata', () => {
  const ruMeta = buildSeoMetadata({
    title: 'Условия использования',
    description: 'Публичная оферта площадки Hunarim.uz.',
    canonicalPath: '/terms',
    lang: 'ru',
    baseUrl: 'https://staging.hunarim.uz/',
  });

  assert.equal(ruMeta.lang, 'ru');
  assert.equal(ruMeta.ogLocale, 'ru_RU');
  assert.deepEqual(ruMeta.ogAlternateLocales, ['uz_UZ', 'en_US']);
  assert.equal(ruMeta.canonicalUrl, 'https://staging.hunarim.uz/terms');
  assert.equal(ruMeta.ogUrl, 'https://staging.hunarim.uz/terms');
  assert.equal(ruMeta.ogImage, 'https://staging.hunarim.uz/og-image.jpg');
  assert.equal(ruMeta.twitterCard, 'summary_large_image');
  assert.equal(ruMeta.twitterTitle, 'Условия использования | Hunarim.uz');
  assert.equal(ruMeta.robots, 'index, follow');

  const privateMeta = buildSeoMetadata({
    title: 'Admin panel',
    noIndex: true,
    lang: 'en',
  });
  assert.equal(privateMeta.lang, 'en');
  assert.equal(privateMeta.ogLocale, 'en_US');
  assert.equal(privateMeta.canonicalUrl, undefined);
  assert.equal(privateMeta.robots, 'noindex, nofollow');
});
