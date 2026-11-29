import { useState, useEffect } from 'react';

const PENDING_SYNC_KEY = 'kareem_pending_offline_sync';

export function getPendingOfflineSync(): boolean {
  try {
    return localStorage.getItem(PENDING_SYNC_KEY) === '1';
  } catch {
    return false;
  }
}

export function setPendingOfflineSync(pending: boolean): void {
  try {
    if (pending) {
      localStorage.setItem(PENDING_SYNC_KEY, '1');
    } else {
      localStorage.removeItem(PENDING_SYNC_KEY);
    }
    window.dispatchEvent(new CustomEvent('kareem-pending-sync-changed', { detail: pending }));
  } catch {}
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [hasPendingSync, setHasPendingSync] = useState<boolean>(() => getPendingOfflineSync());
  const [offlineReady, setOfflineReady] = useState<boolean>(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handlePendingChanged = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      setHasPendingSync(Boolean(detail));
    };
    const handleOfflineReady = () => setOfflineReady(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('kareem-pending-sync-changed', handlePendingChanged);
    window.addEventListener('pwa-offline-ready', handleOfflineReady);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('kareem-pending-sync-changed', handlePendingChanged);
      window.removeEventListener('pwa-offline-ready', handleOfflineReady);
    };
  }, []);

  return {
    isOnline,
    hasPendingSync,
    offlineReady
  };
}
