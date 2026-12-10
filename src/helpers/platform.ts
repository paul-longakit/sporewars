import { useEffect, useState } from 'react';

export type LayoutMode = 'phone' | 'compact' | 'desktop';

export interface PlatformLayout {
  viewportWidth: number;
  viewportHeight: number;
  isTouch: boolean;
  isPhone: boolean;
  isCompactDesktop: boolean;
  isPortrait: boolean;
  layoutMode: LayoutMode;
}

export function classifyPlatform(input: {
  width: number;
  height: number;
  coarsePointer: boolean;
  maxTouchPoints: number;
}): PlatformLayout {
  const width = Math.max(1, Math.round(input.width));
  const height = Math.max(1, Math.round(input.height));
  const isTouch = input.coarsePointer || input.maxTouchPoints > 0;
  const shortSide = Math.min(width, height);
  const longSide = Math.max(width, height);

  const isPhone =
    (isTouch && shortSide <= 540) ||
    (!isTouch && shortSide <= 460 && longSide <= 960);
  const isCompactDesktop = !isPhone && (width < 1100 || height < 680);
  const isPortrait = height > width;
  const layoutMode: LayoutMode = isPhone ? 'phone' : isCompactDesktop ? 'compact' : 'desktop';

  return {
    viewportWidth: width,
    viewportHeight: height,
    isTouch,
    isPhone,
    isCompactDesktop,
    isPortrait,
    layoutMode,
  };
}

function readCurrentPlatform(): PlatformLayout {
  if (typeof window === 'undefined') {
    return classifyPlatform({
      width: 1280,
      height: 720,
      coarsePointer: false,
      maxTouchPoints: 0,
    });
  }
  const vv = window.visualViewport;
  const width = vv?.width ?? window.innerWidth;
  const height = vv?.height ?? window.innerHeight;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const maxTouchPoints = navigator.maxTouchPoints ?? 0;
  return classifyPlatform({ width, height, coarsePointer, maxTouchPoints });
}

export function usePlatformLayout(): PlatformLayout {
  const [layout, setLayout] = useState<PlatformLayout>(readCurrentPlatform);

  useEffect(() => {
    let rafId = 0;
    const scheduleUpdate = () => {
      if (rafId !== 0) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const next = readCurrentPlatform();
        setLayout((prev) =>
          prev.viewportWidth === next.viewportWidth &&
          prev.viewportHeight === next.viewportHeight &&
          prev.isTouch === next.isTouch &&
          prev.layoutMode === next.layoutMode &&
          prev.isPortrait === next.isPortrait
            ? prev
            : next
        );
      });
    };

    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('orientationchange', scheduleUpdate);
    window.visualViewport?.addEventListener('resize', scheduleUpdate);
    const mq = window.matchMedia?.('(pointer: coarse)');
    mq?.addEventListener?.('change', scheduleUpdate);

    return () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('orientationchange', scheduleUpdate);
      window.visualViewport?.removeEventListener('resize', scheduleUpdate);
      mq?.removeEventListener?.('change', scheduleUpdate);
    };
  }, []);

  return layout;
}

export function hapticTick(pattern: number | number[] = 10): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported / blocked vibration
  }
}
