import { useCallback, useEffect, useState } from 'react';

export type ColorMode = 'light' | 'dark';

const STORAGE_KEY = 'kareem_color_mode_v1';

function systemMode(): ColorMode {
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function storedMode(): ColorMode | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === 'light' || raw === 'dark' ? raw : null;
  } catch {
    return null;
  }
}

/**
 * الوضع الليلي/النهاري.
 * - أول مرة: بيتبع إعداد الجهاز (system).
 * - بعد أول ضغطة على الزرار: بيتحفظ ويبقى هو الافتراضي.
 * - بيحط data-mode على <html> و<body> فالتوكنز بتتغيّر في الحال.
 */
export function useColorMode() {
  const [mode, setMode] = useState<ColorMode>(() => storedMode() ?? systemMode());
  const [isExplicit, setIsExplicit] = useState<boolean>(() => storedMode() !== null);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-mode', mode);
    document.body.setAttribute('data-mode', mode);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mode === 'light' ? '#f7f5f0' : '#0a0f14');
  }, [mode]);

  useEffect(() => {
    if (isExplicit) return;
    let mq: MediaQueryList | null = null;
    try {
      mq = window.matchMedia('(prefers-color-scheme: light)');
    } catch {
      return;
    }
    const onChange = () => setMode(systemMode());
    mq.addEventListener?.('change', onChange);
    return () => mq?.removeEventListener?.('change', onChange);
  }, [isExplicit]);

  const toggle = useCallback(() => {
    setMode((current) => {
      const next: ColorMode = current === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {}
      return next;
    });
    setIsExplicit(true);
  }, []);

  return { mode, toggle, followsSystem: !isExplicit };
}
