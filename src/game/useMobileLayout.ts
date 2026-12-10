import { useEffect, useState } from 'react';

export interface MobileLayoutInfo {
  isPhoneViewport: boolean;
  isTouchDevice: boolean;
  isMobileMode: boolean;
  isPortrait: boolean;
  isLandscapePhone: boolean;
  viewportWidth: number;
  viewportHeight: number;
}

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;
  return coarse || (hasTouch && Math.min(window.innerWidth, window.innerHeight) <= 1024);
}

function computeLayoutInfo(): MobileLayoutInfo {
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const h = typeof window !== 'undefined' ? window.innerHeight : 720;
  const isTouch = detectTouchDevice();
  const isPhone = w < 900 || (isTouch && Math.min(w, h) < 600);
  const isPortrait = h > w;
  const isLandscapePhone = !isPortrait && (isPhone || (isTouch && h < 560));

  return {
    isPhoneViewport: isPhone,
    isTouchDevice: isTouch,
    isMobileMode: isPhone || isTouch,
    isPortrait,
    isLandscapePhone,
    viewportWidth: w,
    viewportHeight: h,
  };
}

export function useMobileLayout(): MobileLayoutInfo {
  const [info, setInfo] = useState<MobileLayoutInfo>(() => computeLayoutInfo());

  useEffect(() => {
    let delayedTimer: ReturnType<typeof setTimeout> | null = null;
    const update = () => setInfo(computeLayoutInfo());
    const handleOrientation = () => {
      update();
      if (delayedTimer) clearTimeout(delayedTimer);
      delayedTimer = setTimeout(update, 120);
    };

    const mql = window.matchMedia?.('(pointer: coarse)');
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', handleOrientation);
    mql?.addEventListener?.('change', update);
    return () => {
      if (delayedTimer) clearTimeout(delayedTimer);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', handleOrientation);
      mql?.removeEventListener?.('change', update);
    };
  }, []);

  return info;
}
