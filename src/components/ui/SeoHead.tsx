import { useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import type { Language } from '../../i18n/translations';
import { buildSeoMetadata } from '../../utils/seo';

export interface SeoHeadProps {
  title: string;
  description?: string;
  canonicalPath?: string;
  image?: string;
  imageAlt?: string;
  ogType?: 'website' | 'product' | 'article';
  noIndex?: boolean;
  robotsContent?: string;
  lang?: Language;
  structuredData?: Record<string, unknown>;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let tag = document.querySelector(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function syncAlternateLocales(locales: string[]) {
  document
    .querySelectorAll('meta[property="og:locale:alternate"][data-seo-managed="true"]')
    .forEach((el) => el.remove());

  const existingStatic = Array.from(
    document.querySelectorAll('meta[property="og:locale:alternate"]')
  );
  if (existingStatic.length > 0) {
    existingStatic.forEach((el) => el.remove());
  }

  for (const locale of locales) {
    const tag = document.createElement('meta');
    tag.setAttribute('property', 'og:locale:alternate');
    tag.setAttribute('content', locale);
    tag.setAttribute('data-seo-managed', 'true');
    document.head.appendChild(tag);
  }
}

export function SeoHead({
  title,
  description,
  canonicalPath,
  image,
  imageAlt,
  ogType = 'website',
  noIndex = false,
  robotsContent,
  lang,
  structuredData,
}: SeoHeadProps) {
  const { language } = useLanguage();
  const activeLang = lang ?? language;

  useEffect(() => {
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
    const meta = buildSeoMetadata({
      title,
      description,
      canonicalPath,
      image,
      imageAlt,
      ogType,
      noIndex,
      robotsContent,
      lang: activeLang,
      currentPath,
    });

    document.documentElement.lang = meta.lang;
    document.title = meta.title;

    upsertMeta('name', 'description', meta.description);
    upsertMeta('name', 'robots', meta.robots);

    upsertMeta('property', 'og:site_name', meta.ogSiteName);
    upsertMeta('property', 'og:title', meta.ogTitle);
    upsertMeta('property', 'og:description', meta.ogDescription);
    upsertMeta('property', 'og:type', meta.ogType);
    upsertMeta('property', 'og:url', meta.ogUrl);
    upsertMeta('property', 'og:locale', meta.ogLocale);
    syncAlternateLocales(meta.ogAlternateLocales);
    upsertMeta('property', 'og:image', meta.ogImage);
    upsertMeta('property', 'og:image:alt', meta.ogImageAlt);

    upsertMeta('name', 'twitter:card', meta.twitterCard);
    upsertMeta('name', 'twitter:title', meta.twitterTitle);
    upsertMeta('name', 'twitter:description', meta.twitterDescription);
    upsertMeta('name', 'twitter:image', meta.twitterImage);
    upsertMeta('name', 'twitter:image:alt', meta.twitterImageAlt);

    const canonicalLink = document.querySelector('link[rel="canonical"]');
    if (meta.canonicalUrl) {
      if (canonicalLink) {
        canonicalLink.setAttribute('href', meta.canonicalUrl);
      } else {
        const link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        link.setAttribute('href', meta.canonicalUrl);
        document.head.appendChild(link);
      }
    } else if (canonicalLink) {
      canonicalLink.remove();
    }

    const scriptId = 'hunarim-jsonld';
    const existingScript = document.getElementById(scriptId);
    if (existingScript) existingScript.remove();
    if (structuredData) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(structuredData).replace(/</g, '\\u003c');
      document.head.appendChild(script);
    }
  }, [
    title,
    description,
    canonicalPath,
    image,
    imageAlt,
    ogType,
    noIndex,
    robotsContent,
    activeLang,
    structuredData,
  ]);

  return null;
}
