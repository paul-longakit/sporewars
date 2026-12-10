import { useCallback, useEffect, useRef, useState } from 'react';

type FullscreenDoc = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void>;
};

type FullscreenEl = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void>;
};

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDoc;
  const el = document.documentElement as FullscreenEl;
  const enabled = Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
  const hasMethod = Boolean(el?.requestFullscreen || el?.webkitRequestFullscreen);
  return enabled && hasMethod;
}

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDoc;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export async function requestFullscreenAndLockLandscape(
  shouldLockLandscape: boolean
): Promise<boolean> {
  if (!isFullscreenSupported()) return false;
  const el = document.documentElement as FullscreenEl;
  try {
    if (el.requestFullscreen) {
      await el.requestFullscreen();
    } else if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
    }
    if (shouldLockLandscape) {
      const orientation = screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };
      await orientation?.lock?.('landscape')?.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export async function exitFullscreenSafe(): Promise<void> {
  if (typeof document === 'undefined') return;
  const doc = document as FullscreenDoc;
  try {
    if (doc.exitFullscreen) await doc.exitFullscreen();
    else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
  } catch {
    // Ignore
  }
}

export function useAutoFullscreen(options: { enabled: boolean; isTouch: boolean }) {
  const { enabled, isTouch } = options;
  const canFullscreen = isFullscreenSupported();
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => Boolean(getFullscreenElement()));
  const wasFullscreenRef = useRef<boolean>(Boolean(getFullscreenElement()));
  const userDismissedRef = useRef<boolean>(false);

  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(getFullscreenElement());
      if (wasFullscreenRef.current && !active) {
        userDismissedRef.current = true;
      }
      wasFullscreenRef.current = active;
      setIsFullscreen(active);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  useEffect(() => {
    if (!enabled || !canFullscreen || isFullscreen || userDismissedRef.current) return;

    const onFirstGesture = () => {
      if (userDismissedRef.current || getFullscreenElement()) return;
      void requestFullscreenAndLockLandscape(isTouch);
    };

    window.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true, once: true });
    window.addEventListener('keydown', onFirstGesture, { capture: true, passive: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture, { capture: true });
      window.removeEventListener('keydown', onFirstGesture, { capture: true });
    };
  }, [enabled, canFullscreen, isFullscreen, isTouch]);

  const enterFullscreen = useCallback(async () => {
    userDismissedRef.current = false;
    await requestFullscreenAndLockLandscape(isTouch);
  }, [isTouch]);

  const toggleFullscreen = useCallback(async () => {
    if (getFullscreenElement()) {
      userDismissedRef.current = true;
      await exitFullscreenSafe();
    } else {
      await enterFullscreen();
    }
  }, [enterFullscreen]);

  return {
    isFullscreen,
    canFullscreen,
    toggleFullscreen,
    enterFullscreen,
  };
}
