import { useEffect, useState } from 'react';
import { Hammer } from 'lucide-react';

interface CraftImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  priority?: boolean;
}

function isSafeImageSrc(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function CraftImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  priority = false,
}: CraftImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed || !isSafeImageSrc(src)) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#f3f2ee] dark:bg-[#1e222a] text-[#525866] dark:text-[#a1a7b3] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Hammer className="w-7 h-7 mb-2 opacity-60" />
        <span className="text-xs font-medium leading-snug max-w-[180px]">{fallbackLabel ?? alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function CategoryOrnament({ slug }: { slug: string }) {
  const pathD =
    slug === 'kulolchilik'
      ? 'M22 18h20l-3 10c4 4 5 12-1 18H26c-6-6-5-14-1-18l-3-10Z'
      : slug === 'ipak-va-adras'
      ? 'M18 20c8 6 20-6 28 0v24c-8-6-20 6-28 0V20Z'
      : slug === 'kashtachilik'
      ? 'M32 14l5 13 13 5-13 5-5 13-5-13-13-5 13-5 5-13Z'
      : slug === 'pichoqchilik'
      ? 'M18 46L39 25l5-7c2 3 1 9-3 13L22 50l-4-4ZM16 48l6-6'
      : slug === 'yogoch-oymakorligi'
      ? 'M32 16l11 5 5 11-5 11-11 5-11-5-5-11 5-11 11-5Zm0 8v16M24 32h16'
      : 'M26 16h12l-2 8c5 3 7 10 3 17H25c-4-7-2-14 3-17l-2-8Zm12 10h6c2 0 3 4 0 7l-4 3';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="w-10 h-10 text-[#1d4e89] dark:text-[#4b83c9]"
    >
      <circle cx="32" cy="32" r="26" stroke="currentColor" strokeWidth="1.25" strokeOpacity="0.35" />
      <path
        d={pathD}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
