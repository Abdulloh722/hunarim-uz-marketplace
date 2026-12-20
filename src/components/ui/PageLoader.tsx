import { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';

export interface PageLoaderProps {
  /** Override loading text; defaults to localized common.loading */
  label?: string;
  /** Override helper subtitle; defaults to localized common.pleaseWait */
  subtitle?: string;
  /** Render as a viewport-centered backdrop-blurred overlay (no layout shift) */
  overlay?: boolean;
  /** Render full viewport height container (for initial/route gates) */
  fullScreen?: boolean;
  /** Toggle visibility when used as a controlled overlay */
  active?: boolean;
  /** Safety timeout (ms) after which an overlay automatically dismisses so it never hangs */
  maxDurationMs?: number;
  /** Optional callback invoked if the safety timeout triggers */
  onTimeout?: () => void;
}

export function PageLoader({
  label,
  subtitle,
  overlay = false,
  fullScreen = false,
  active = true,
  maxDurationMs = 8000,
  onTimeout,
}: PageLoaderProps) {
  const { t } = useLanguage();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (!active) {
      setTimedOut(false);
      return;
    }
    if (!overlay || maxDurationMs <= 0) return;

    setTimedOut(false);
    const timer = window.setTimeout(() => {
      setTimedOut(true);
      onTimeout?.();
    }, maxDurationMs);

    return () => window.clearTimeout(timer);
  }, [active, overlay, maxDurationMs, onTimeout]);

  if (!active || (overlay && timedOut)) {
    return null;
  }

  const displayLabel = label ?? t('common.loading');
  const displaySubtitle = subtitle ?? t('common.pleaseWait');

  const spinnerContent = (
    <div className="flex flex-col items-center justify-center gap-3.5 text-center px-6 py-5 rounded-xl bg-white/90 dark:bg-[#171a20]/90 border border-[#e4e2da]/90 dark:border-[#272c36]/90 shadow-sm">
      <div className="relative h-11 w-11 flex items-center justify-center" aria-hidden="true">
        <span className="absolute inset-0 rounded-full border-[3px] border-[#e4e2da] dark:border-[#272c36]" />
        <span className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-[#1d4e89] border-r-[#1d4e89]/60 dark:border-t-[#7db3f5] dark:border-r-[#7db3f5]/60 animate-spin" />
      </div>
      <div className="space-y-0.5">
        <p className="text-sm font-semibold text-[#14171d] dark:text-[#f4f4f0]">{displayLabel}</p>
        <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">{displaySubtitle}</p>
      </div>
    </div>
  );

  if (overlay) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        data-testid="page-loader-overlay"
        className="fixed inset-0 z-[70] flex items-center justify-center bg-[#faf9f6]/75 dark:bg-[#101216]/75 backdrop-blur-sm modal-backdrop-enter pointer-events-none"
      >
        {spinnerContent}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={
        fullScreen
          ? 'min-h-screen flex items-center justify-center bg-[#faf9f6] dark:bg-[#101216] px-4 page-enter'
          : 'py-16 flex items-center justify-center px-4 page-enter'
      }
    >
      {spinnerContent}
    </div>
  );
}
