import { getAppBaseUrl, normalizeAppUrl } from '../config/env';
import { DEFAULT_LANGUAGE, normalizeLanguage, type Language } from '../i18n/translations';

export const SITE_NAME = 'Hunarim.uz';
export const DEFAULT_OG_IMAGE_PATH = '/og-image.jpg';

export const DEFAULT_META_BY_LANG: Record<
  Language,
  { title: string; description: string; ogImageAlt: string }
> = {
  uz: {
    title: "Hunarim.uz — O'zbekiston qo'l mehnati mahsulotlari savdo maydoni",
    description:
      "Rishton kulolchiligi, Marg'ilon ipak gazlamalari, Buxoro so'zanasi, Chust pichoqlari va o'zbek ustalarining asl qo'l mehnati buyumlari savdo maydoni.",
    ogImageAlt: "Hunarim.uz — O'zbekiston hunarmandlari ustaxonasi va asl qo'l mehnati buyumlari",
  },
  en: {
    title: 'Hunarim.uz — Authentic Uzbek Handmade Craft Marketplace',
    description:
      'Discover Rishton ceramics, Margilan handwoven silk and adras, Bukhara suzani embroidery, and Chust knives straight from verified Uzbek artisans.',
    ogImageAlt: 'Hunarim.uz — Traditional Uzbek artisan workshop with ceramics, woodcarving, and silk',
  },
  ru: {
    title: 'Hunarim.uz — Маркетплейс подлинной ручной работы мастеров Узбекистана',
    description:
      'Риштанская керамика, маргиланский шёлк и адрас, бухарское сюзане и чустские ножи напрямую от проверенных мастеров Узбекистана.',
    ogImageAlt: 'Hunarim.uz — Мастерская ремесленников Узбекистана с керамикой, резьбой и тканями',
  },
};

export const OG_LOCALE_BY_LANG: Record<Language, string> = {
  uz: 'uz_UZ',
  en: 'en_US',
  ru: 'ru_RU',
};

export interface BuildSeoMetadataInput {
  title: string;
  description?: string;
  canonicalPath?: string;
  image?: string;
  imageAlt?: string;
  ogType?: 'website' | 'product' | 'article';
  noIndex?: boolean;
  robotsContent?: string;
  lang?: Language;
  baseUrl?: string;
  currentPath?: string;
}

export interface ResolvedSeoMetadata {
  lang: Language;
  title: string;
  description: string;
  canonicalUrl?: string;
  ogTitle: string;
  ogDescription: string;
  ogType: 'website' | 'product' | 'article';
  ogUrl: string;
  ogSiteName: string;
  ogLocale: string;
  ogAlternateLocales: string[];
  ogImage: string;
  ogImageAlt: string;
  twitterCard: 'summary_large_image';
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
  twitterImageAlt: string;
  robots: string;
}

export function formatSeoTitle(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return DEFAULT_META_BY_LANG[DEFAULT_LANGUAGE].title;
  return trimmed.includes(SITE_NAME) ? trimmed : `${trimmed} | ${SITE_NAME}`;
}

export function normalizeCanonicalPath(rawPath?: string): string | undefined {
  if (!rawPath || typeof rawPath !== 'string') return undefined;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return undefined;
  }
  const withoutHash = trimmed.split('#')[0] ?? '/';
  const withoutQuery = withoutHash.split('?')[0] ?? '/';
  if (withoutQuery === '/' || withoutQuery === '') return '/';
  return withoutQuery.replace(/\/+$/, '') || '/';
}

export function buildCanonicalUrl(canonicalPath?: string, baseUrl?: string): string | undefined {
  const cleanPath = normalizeCanonicalPath(canonicalPath);
  if (!cleanPath) return undefined;
  const normalizedBase = normalizeAppUrl(baseUrl ?? getAppBaseUrl());
  return cleanPath === '/' ? `${normalizedBase}/` : `${normalizedBase}${cleanPath}`;
}

export function resolveSeoImageUrl(image?: string, baseUrl?: string): string {
  const normalizedBase = normalizeAppUrl(baseUrl ?? getAppBaseUrl());
  const trimmed = typeof image === 'string' ? image.trim() : '';
  if (!trimmed || trimmed.startsWith('data:')) {
    return `${normalizedBase}${DEFAULT_OG_IMAGE_PATH}`;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return `${normalizedBase}${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fall back to default OG image
  }
  return `${normalizedBase}${DEFAULT_OG_IMAGE_PATH}`;
}

export function buildSeoMetadata(input: BuildSeoMetadataInput): ResolvedSeoMetadata {
  const lang = normalizeLanguage(input.lang ?? DEFAULT_LANGUAGE);
  const defaults = DEFAULT_META_BY_LANG[lang];
  const baseUrl = normalizeAppUrl(input.baseUrl ?? getAppBaseUrl());

  const title = formatSeoTitle(input.title);
  const description = (input.description ?? '').trim() || defaults.description;
  const canonicalUrl = buildCanonicalUrl(input.canonicalPath, baseUrl);
  const fallbackPathUrl = buildCanonicalUrl(input.currentPath ?? '/', baseUrl) ?? `${baseUrl}/`;
  const ogUrl = canonicalUrl ?? fallbackPathUrl;
  const ogImage = resolveSeoImageUrl(input.image, baseUrl);
  const ogImageAlt = (input.imageAlt ?? '').trim() || defaults.ogImageAlt;
  const ogLocale = OG_LOCALE_BY_LANG[lang];
  const ogAlternateLocales = (Object.keys(OG_LOCALE_BY_LANG) as Language[])
    .filter((code) => code !== lang)
    .map((code) => OG_LOCALE_BY_LANG[code]);

  const robots = (input.robotsContent ?? '').trim()
    ? input.robotsContent!.trim()
    : input.noIndex
      ? 'noindex, nofollow'
      : 'index, follow';

  return {
    lang,
    title,
    description,
    canonicalUrl,
    ogTitle: title,
    ogDescription: description,
    ogType: input.ogType ?? 'website',
    ogUrl,
    ogSiteName: SITE_NAME,
    ogLocale,
    ogAlternateLocales,
    ogImage,
    ogImageAlt,
    twitterCard: 'summary_large_image',
    twitterTitle: title,
    twitterDescription: description,
    twitterImage: ogImage,
    twitterImageAlt: ogImageAlt,
    robots,
  };
}
