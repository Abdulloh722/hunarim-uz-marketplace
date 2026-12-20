import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastPayload {
  type: ToastType;
  title: string;
  description?: string;
}

interface ToastItem extends ToastPayload {
  id: string;
}

interface ToastContextValue {
  toasts: ToastItem[];
  showToast: (toast: ToastPayload) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((payload: ToastPayload) => {
    const id = `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...payload, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, showToast, dismissToast }}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Bildirishnomalar"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-[90] flex sm:w-full sm:max-w-sm flex-col gap-2.5 pointer-events-none"
    >
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : toast.type === 'error' ? (
            <XCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
          ) : (
            <Info className="h-5 w-5 shrink-0 text-[#1d4e89] dark:text-[#7db3f5]" />
          );

        return (
          <div
            key={toast.id}
            role="status"
            className="toast-enter pointer-events-auto flex items-start gap-3 rounded-[4px] border border-[#e6e2da] bg-white p-4 shadow-[0_12px_30px_-8px_rgba(16,18,22,0.16)] dark:border-[#2a2f3a] dark:bg-[#1a1d24]"
          >
            {icon}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#101216] dark:text-[#f3f2ee]">{toast.title}</p>
              {toast.description && (
                <p className="mt-1 text-xs leading-relaxed text-[#525866] dark:text-[#a2a8b5]">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Yopish"
              className="rounded p-1 text-[#525866] transition-colors hover:bg-[#f4f1ea] hover:text-[#101216] dark:text-[#a2a8b5] dark:hover:bg-[#232730] dark:hover:text-[#f3f2ee]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
