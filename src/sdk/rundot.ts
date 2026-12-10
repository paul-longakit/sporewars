import '@series-inc/rundot-game-sdk/api';
import RundotGameAPI from '@series-inc/rundot-game-sdk/api';

export interface RundotHostStatus {
  isHostReady: boolean;
  mode: 'host' | 'mock';
  playerName: string;
}

/**
 * Safely inspects RUN host readiness and fetches the cached player profile.
 * Never throws; degrades gracefully to mock mode outside the RUN host.
 */
export async function initRundotHost(): Promise<RundotHostStatus> {
  try {
    const hasContext = Boolean(RundotGameAPI?.context);
    if (!hasContext) {
      return { isHostReady: false, mode: 'mock', playerName: 'Commander' };
    }
    const profile = await Promise.resolve(RundotGameAPI.getProfile()).catch(() => null);
    const name =
      (profile as { username?: string; displayName?: string } | null)?.username ??
      (profile as { displayName?: string } | null)?.displayName ??
      'Commander';
    return {
      isHostReady: true,
      mode: 'host',
      playerName: name,
    };
  } catch {
    return { isHostReady: false, mode: 'mock', playerName: 'Commander' };
  }
}

/**
 * Subscribes to RUN lifecycles (onPause / onResume) with a browser
 * visibilitychange fallback. Returns an unsubscribe cleanup function.
 */
export function attachGameLifecycles(handlers: {
  onPause: () => void;
  onResume: () => void;
}): () => void {
  const unsubs: Array<() => void> = [];

  try {
    const p = RundotGameAPI.lifecycles.onPause(() => {
      handlers.onPause();
    });
    if (p && typeof p.unsubscribe === 'function') unsubs.push(() => p.unsubscribe());
  } catch {
    // Mock mode or older host
  }

  try {
    const r = RundotGameAPI.lifecycles.onResume(() => {
      handlers.onResume();
    });
    if (r && typeof r.unsubscribe === 'function') unsubs.push(() => r.unsubscribe());
  } catch {
    // Mock mode or older host
  }

  const onVisibility = () => {
    if (document.hidden) handlers.onPause();
    else handlers.onResume();
  };
  document.addEventListener('visibilitychange', onVisibility);
  unsubs.push(() => document.removeEventListener('visibilitychange', onVisibility));

  return () => {
    for (const fn of unsubs) {
      try {
        fn();
      } catch {
        // ignore
      }
    }
  };
}
