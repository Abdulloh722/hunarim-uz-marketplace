export class RequestTimeoutError extends Error {
  constructor(message = "So'rov vaqti tugadi. Internet aloqasini tekshirib, qayta urinib ko'ring.") {
    super(message);
    this.name = 'RequestTimeoutError';
  }
}

export async function withRequestTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 12000,
  timeoutMessage?: string
): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return promise;
  }

  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timerId = setTimeout(() => {
      reject(new RequestTimeoutError(timeoutMessage));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
}

export function isNetworkError(error: unknown, isNavigatorOnline = true): boolean {
  if (!isNavigatorOnline) return true;
  if (error instanceof RequestTimeoutError) return true;
  if (!(error instanceof Error)) return false;

  const text = `${error.name} ${error.message}`.toLowerCase();
  return (
    text.includes('failed to fetch') ||
    text.includes('networkerror') ||
    text.includes('network request failed') ||
    text.includes('load failed') ||
    text.includes('timeout') ||
    text.includes('err_internet_disconnected') ||
    text.includes('offline')
  );
}

export function formatNetworkErrorMessage(error: unknown, isNavigatorOnline = true): string {
  if (!isNavigatorOnline) {
    return 'Internet aloqasi uzildi. Aloqa tiklangach qayta urinib ko‘ring.';
  }
  if (error instanceof RequestTimeoutError) {
    return error.message;
  }
  if (isNetworkError(error, isNavigatorOnline)) {
    return "Tarmoqqa ulanishda muammo yuz berdi. Internet aloqasini tekshirib, qayta urinib ko'ring.";
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return "Ma'lumotlarni yuklashda xatolik yuz berdi.";
}

export type NetworkBannerNotice = 'offline' | 'reconnected' | null;

export function resolveNetworkBannerNotice(
  isOnline: boolean,
  showReconnected: boolean,
  dismissedNotice: NetworkBannerNotice
): NetworkBannerNotice {
  const currentNotice: NetworkBannerNotice = !isOnline
    ? 'offline'
    : showReconnected
    ? 'reconnected'
    : null;
  if (currentNotice === null) return null;
  return dismissedNotice === currentNotice ? null : currentNotice;
}

