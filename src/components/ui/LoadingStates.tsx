import { AlertTriangle, Loader2, RefreshCw, WifiOff } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { PageLoader } from './PageLoader';

export function PageLoadingSpinner({
  label,
  fullScreen = false,
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  return <PageLoader label={label} fullScreen={fullScreen} />;
}

export function CatalogSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div
      aria-label="Mahsulotlar yuklanmoqda"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`prod-skel-${idx}`}
          className="flex flex-col bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] rounded-lg overflow-hidden"
        >
          <div className="aspect-[4/3] skeleton-shimmer" />
          <div className="p-4 space-y-3">
            <div className="h-3 w-2/5 rounded skeleton-shimmer" />
            <div className="space-y-1.5">
              <div className="h-4 w-5/6 rounded skeleton-shimmer" />
              <div className="h-4 w-2/3 rounded skeleton-shimmer" />
            </div>
            <div className="h-3 w-1/2 rounded skeleton-shimmer" />
            <div className="pt-3 border-t border-[#e4e2da] dark:border-[#272c36] flex items-center justify-between gap-2">
              <div className="space-y-1.5">
                <div className="h-4 w-24 rounded skeleton-shimmer" />
                <div className="h-3 w-20 rounded skeleton-shimmer" />
              </div>
              <div className="h-10 w-24 rounded-md skeleton-shimmer" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ArtisanDirectorySkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div
      aria-label="Hunarmandlar yuklanmoqda"
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`art-skel-${idx}`}
          className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4"
        >
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-md shrink-0 skeleton-shimmer" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 rounded skeleton-shimmer" />
              <div className="h-3 w-1/2 rounded skeleton-shimmer" />
              <div className="h-3 w-24 rounded skeleton-shimmer" />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="h-3 w-full rounded skeleton-shimmer" />
            <div className="h-3 w-4/5 rounded skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-label="Jadval yuklanmoqda" className="space-y-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={`row-skel-${idx}`}
          className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <div className="w-16 h-14 rounded-md shrink-0 skeleton-shimmer" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-48 max-w-full rounded skeleton-shimmer" />
              <div className="h-3 w-72 max-w-full rounded skeleton-shimmer" />
            </div>
          </div>
          <div className="h-8 w-24 rounded-md shrink-0 skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function NetworkErrorCard({
  title,
  message,
  onRetry,
  retrying = false,
  offline = false,
}: {
  title?: string;
  message?: string;
  onRetry: () => void;
  retrying?: boolean;
  offline?: boolean;
}) {
  const { t } = useLanguage();
  const resolvedTitle = title ?? t('common.networkErrorTitle');
  const resolvedMessage = message ?? t('common.networkErrorMessage');
  return (
    <div
      role="alert"
      className="p-6 sm:p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] text-center space-y-3.5 page-enter"
    >
      <div className="mx-auto w-11 h-11 rounded-full bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 flex items-center justify-center text-[#b45309] dark:text-[#fbbf24]">
        {offline ? <WifiOff className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
      </div>
      <div className="space-y-1 max-w-md mx-auto">
        <h2 className="text-base font-semibold text-[#14171d] dark:text-[#f4f4f0]">{resolvedTitle}</h2>
        <p className="text-xs sm:text-sm text-[#525866] dark:text-[#a1a7b3]">{resolvedMessage}</p>
      </div>
      <button
        type="button"
        disabled={retrying}
        onClick={onRetry}
        className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-10 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-50 text-white text-xs font-medium active:scale-95 transition-all"
      >
        {retrying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
        <span>{retrying ? t('common.retrying') : t('common.retry')}</span>
      </button>
    </div>
  );
}
