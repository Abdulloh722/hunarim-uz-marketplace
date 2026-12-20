import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, WifiOff, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import {
  resolveNetworkBannerNotice,
  type NetworkBannerNotice,
} from '../../utils/networkStatus';

export function NetworkStatusBanner() {
  const { refreshUser } = useAuth();
  const { t } = useLanguage();
  const { catalogSyncing, syncError, clearSyncError, refreshData } = useMarketplace();
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showReconnected, setShowReconnected] = useState(false);
  const [dismissedNotice, setDismissedNotice] = useState<NetworkBannerNotice>(null);
  const wasOfflineRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const handleOffline = () => {
      wasOfflineRef.current = true;
      setShowReconnected(false);
      setDismissedNotice(null);
      setIsOnline(false);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };

    const handleOnline = () => {
      setIsOnline(true);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setDismissedNotice(null);
        setShowReconnected(true);
        void refreshUser();
        void refreshData();
        if (hideTimerRef.current !== null) {
          window.clearTimeout(hideTimerRef.current);
        }
        hideTimerRef.current = window.setTimeout(() => {
          setShowReconnected(false);
          setDismissedNotice(null);
          hideTimerRef.current = null;
        }, 4500);
      } else {
        setDismissedNotice(null);
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [refreshData, refreshUser]);

  const activeBanner = resolveNetworkBannerNotice(isOnline, showReconnected, dismissedNotice);

  if (activeBanner === 'offline') {
    return (
      <div
        role="status"
        aria-live="assertive"
        data-testid="network-offline-banner"
        className="sticky top-0 inset-x-0 z-[100] bg-[#92400e] text-white border-b border-amber-600/60 shadow-md banner-slide-enter"
      >
        <div className="max-w-[1280px] mx-auto px-4 py-2 flex items-center justify-between gap-3 text-xs sm:text-sm font-medium">
          <div className="flex-1 flex items-center justify-center gap-2.5 min-w-0">
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{t('common.offlineBanner')}</span>
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 opacity-90" aria-hidden="true" />
          </div>
          <button
            type="button"
            onClick={() => setDismissedNotice('offline')}
            aria-label={t('common.dismissBanner')}
            data-testid="dismiss-offline-banner"
            className="shrink-0 inline-flex items-center justify-center w-7 h-7 rounded-md text-white/90 hover:text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/90 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  if (activeBanner === 'reconnected') {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="network-online-banner"
        className="sticky top-0 inset-x-0 z-[100] bg-[#15803d] text-white border-b border-emerald-600/60 shadow-md banner-slide-enter"
      >
        <div className="max-w-[1280px] mx-auto px-4 py-2 flex items-center justify-between gap-3 text-xs sm:text-sm font-medium">
          <div className="flex-1 flex items-center justify-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{t('common.reconnectedBanner')}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (hideTimerRef.current !== null) {
                window.clearTimeout(hideTimerRef.current);
                hideTimerRef.current = null;
              }
              setDismissedNotice('reconnected');
            }}
            aria-label={t('common.dismissBanner')}
            data-testid="dismiss-online-banner"
            className="shrink-0 inline-flex items-center justify-center w-7 h-7 rounded-md text-white/90 hover:text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/90 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  if (syncError) {
    return (
      <div
        role="alert"
        data-testid="network-sync-error-banner"
        className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-md z-[85] rounded-lg bg-white dark:bg-[#171a20] border border-amber-300 dark:border-amber-800/70 shadow-lg p-3.5 flex items-start gap-3 page-enter"
      >
        <AlertTriangle className="w-4 h-4 text-[#b45309] dark:text-[#fbbf24] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-xs text-[#14171d] dark:text-[#f4f4f0] font-medium leading-relaxed">{syncError}</p>
          <button
            type="button"
            disabled={catalogSyncing}
            onClick={() => void refreshData()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1d4e89] hover:bg-[#153b68] disabled:opacity-50 text-white text-xs font-medium active:scale-95 transition-all"
          >
            {catalogSyncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>{catalogSyncing ? t('common.loading') : t('common.retry')}</span>
          </button>
        </div>
        <button
          type="button"
          onClick={clearSyncError}
          aria-label={t('common.dismissBanner')}
          className="p-1 rounded text-[#525866] hover:text-[#14171d] dark:text-[#a1a7b3] dark:hover:text-[#f4f4f0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return null;
}
