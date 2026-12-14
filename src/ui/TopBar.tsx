import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import type { HudSnapshot } from '../game/types';
import type { LayoutMode } from '../helpers/platform';
import {
  CastleEmblemSvg,
  CoinIconSvg,
  MushroomCapIconSvg,
  SpiritIconSvg,
  UtilityIconSvg,
} from './woodlandSvg';

export interface PillArrivalPulse {
  seq: number;
  delta: number;
}

interface TopBarProps {
  hud: HudSnapshot;
  layoutMode: LayoutMode;
  isFullscreen: boolean;
  canFullscreen: boolean;
  coinPillRef?: React.RefObject<HTMLSpanElement | null>;
  spiritPillRef?: React.RefObject<HTMLSpanElement | null>;
  coinArrival?: PillArrivalPulse;
  spiritArrival?: PillArrivalPulse;
  onToggleMute: () => void;
  onToggleSpeed: () => void;
  onToggleFullscreen: () => void;
  onOpenPause: () => void;
}

function useAnimatedNumber(target: number, durationMs = 260): number {
  const [display, setDisplay] = useState(target);
  const displayRef = useRef(target);
  displayRef.current = display;

  useEffect(() => {
    const startVal = displayRef.current;
    if (startVal === target) return;
    if (Math.abs(target - startVal) > 500) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const ease = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + (target - startVal) * ease);
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return display;
}

function useArrivalFeedback(arrival?: PillArrivalPulse): { popKey: number; deltaSum: number } {
  const [popKey, setPopKey] = useState(0);
  const [deltaSum, setDeltaSum] = useState(0);
  const lastTimeRef = useRef(0);
  const clearTimerRef = useRef<number | null>(null);
  const prevSeqRef = useRef(0);

  useEffect(() => {
    if (!arrival || arrival.seq === 0 || arrival.seq === prevSeqRef.current) return;
    prevSeqRef.current = arrival.seq;
    const now = performance.now();
    const withinWindow = now - lastTimeRef.current < 650;
    lastTimeRef.current = now;
    setPopKey((k) => k + 1);
    setDeltaSum((prev) => (withinWindow ? prev + arrival.delta : arrival.delta));

    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
    }
    clearTimerRef.current = window.setTimeout(() => {
      setDeltaSum(0);
      clearTimerRef.current = null;
    }, 950);
  }, [arrival]);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current);
      }
    };
  }, []);

  return { popKey, deltaSum };
}

export const TopBar: React.FC<TopBarProps> = React.memo(({
  hud,
  layoutMode,
  isFullscreen,
  canFullscreen,
  coinPillRef,
  spiritPillRef,
  coinArrival,
  spiritArrival,
  onToggleMute,
  onToggleSpeed,
  onToggleFullscreen,
  onOpenPause,
}) => {
  const animatedCoins = useAnimatedNumber(hud.coins);
  const animatedSpirits = useAnimatedNumber(hud.spirits);
  const coinFb = useArrivalFeedback(coinArrival);
  const spiritFb = useArrivalFeedback(spiritArrival);
  const isPhone = layoutMode === 'phone';
  const hpPct = Math.max(0, Math.min(100, (hud.fortressHp / Math.max(1, hud.fortressMaxHp)) * 100));
  const hpGradient =
    hpPct > 55
      ? 'linear-gradient(180deg, var(--wl-emerald-hi), var(--wl-emerald) 55%, var(--wl-emerald-lo))'
      : hpPct > 25
      ? 'linear-gradient(180deg, var(--wl-amber-hi), var(--wl-amber) 55%, var(--wl-amber-lo))'
      : 'linear-gradient(180deg, var(--wl-crimson-hi), var(--wl-crimson) 55%, var(--wl-crimson-lo))';

  const waveProgressPct =
    hud.totalBugsInLevel > 0
      ? Math.max(0, Math.min(100, (hud.bugsKilledThisRun / hud.totalBugsInLevel) * 100))
      : 0;

  return (
    <div className="top-bar">
      {/* 1A. SINGLE-ROW CASTLE HP + RESOURCE ISLAND */}
      <div className="wl-island" style={{ gap: isPhone ? 5 : 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <CastleEmblemSvg size={isPhone ? 24 : 28} />
          <div
            style={{
              position: 'relative',
              width: isPhone ? 94 : 142,
              height: isPhone ? 18 : 22,
              borderRadius: 999,
              background: '#2A1D16',
              border: '1.8px solid var(--wl-ink)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${hpPct}%`,
                height: '100%',
                background: hpGradient,
                transition: 'width 0.14s ease',
              }}
            />
            <div
              className="wl-text-stroke"
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--wl-font-display)',
                fontSize: isPhone ? 10.5 : 11.5,
                fontWeight: 800,
              }}
            >
              {isPhone ? Math.ceil(hud.fortressHp) : `${Math.ceil(hud.fortressHp)}/${hud.fortressMaxHp}`}
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: isPhone ? 4 : 6,
            borderLeft: '1.5px solid rgba(250, 246, 238, 0.22)',
            paddingLeft: isPhone ? 5 : 7,
          }}
        >
          <span
            ref={coinPillRef}
            key={coinFb.popKey > 0 ? `coin-${coinFb.popKey}` : 'coin-base'}
            className={`wl-pill ${coinFb.popKey > 0 ? 'wl-pill-pop-coin' : ''}`}
            style={{
              position: 'relative',
              padding: isPhone ? '1px 6px 1px 4px' : '2px 8px 2px 5px',
              fontSize: isPhone ? 11 : 12.5,
              fontVariantNumeric: 'tabular-nums',
            }}
            title="Spore Coins"
          >
            <CoinIconSvg size={isPhone ? 14 : 16} />
            <span>{animatedCoins}</span>
            {coinFb.deltaSum > 0 && (
              <span key={`cd-${coinFb.popKey}`} className="wl-hud-delta is-coin">
                +{coinFb.deltaSum}
              </span>
            )}
          </span>

          <span
            ref={spiritPillRef}
            key={spiritFb.popKey > 0 ? `spirit-${spiritFb.popKey}` : 'spirit-base'}
            className={`wl-pill ${spiritFb.popKey > 0 ? 'wl-pill-pop-spirit' : ''}`}
            style={{
              position: 'relative',
              padding: isPhone ? '1px 6px 1px 4px' : '2px 8px 2px 5px',
              fontSize: isPhone ? 11 : 12.5,
              fontVariantNumeric: 'tabular-nums',
            }}
            title="Spore Spirits (100% death refund)"
          >
            <SpiritIconSvg size={isPhone ? 14 : 16} />
            <span>{animatedSpirits}</span>
            {spiritFb.deltaSum > 0 && (
              <span key={`sd-${spiritFb.popKey}`} className="wl-hud-delta is-spirit">
                +{spiritFb.deltaSum}
              </span>
            )}
          </span>

          <span
            className="wl-pill"
            style={{
              padding: isPhone ? '1px 6px 1px 4px' : '2px 8px 2px 5px',
              fontSize: isPhone ? 11 : 12.5,
            }}
            title={hud.phase === 'battle' ? 'Active Mushroom Soldiers' : 'Placed Units / Courtyard Slots'}
          >
            <MushroomCapIconSvg size={isPhone ? 14 : 16} />
            <span>
              {hud.phase === 'battle'
                ? hud.aliveMushrooms
                : `${hud.unitCapUsed}/${hud.unitCapMax}`}
            </span>
          </span>
        </div>
      </div>

      {/* 1B. COMPACT CENTER STAGE / WAVE ISLAND */}
      <div
        className="wl-island"
        style={{
          padding: isPhone ? '3px 7px' : '4px 10px',
          minWidth: 0,
          flex: '0 1 auto',
          maxWidth: isPhone ? 230 : 320,
        }}
      >
        <div
          style={{
            width: '100%',
            background: 'linear-gradient(180deg, var(--wl-parchment-hi), var(--wl-parchment-lo))',
            border: '1.8px solid var(--wl-ink)',
            borderRadius: 9,
            padding: isPhone ? '2px 7px' : '3px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <span
              style={{
                fontFamily: 'var(--wl-font-display)',
                fontSize: isPhone ? 11 : 12.5,
                fontWeight: 800,
                color: 'var(--wl-ink)',
                whiteSpace: 'nowrap',
              }}
            >
              {isPhone
                ? `S${hud.level} • ${hud.phase === 'battle' ? `W${hud.subWavesSpawned}/${hud.totalSubWaves}` : hud.levelName.toUpperCase()}`
                : `STAGE ${hud.level}/5 • ${hud.levelName.toUpperCase()}`}
            </span>

            {hud.phase === 'battle' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {hud.pendingBatches > 0 && (
                  <span
                    style={{
                      background: 'var(--wl-ink)',
                      color: 'var(--wl-amber-hi)',
                      borderRadius: 999,
                      padding: '1px 6px',
                      fontFamily: 'var(--wl-font-mono)',
                      fontSize: isPhone ? 9.5 : 10.5,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {hud.aliveMushrooms >= 100 && hud.nextBatchTimer <= 0.05
                      ? 'CAP'
                      : isPhone
                      ? `${hud.nextBatchTimer.toFixed(0)}s`
                      : `COL ${hud.nextBatchTimer.toFixed(1)}s`}
                  </span>
                )}
                <span
                  style={{
                    background: hud.boss ? 'var(--wl-violet)' : 'var(--wl-crimson)',
                    border: '1.5px solid var(--wl-ink)',
                    color: hud.boss ? 'var(--wl-amber-hi)' : 'var(--wl-sticker)',
                    borderRadius: 999,
                    padding: '1px 6px',
                    fontFamily: 'var(--wl-font-display)',
                    fontSize: isPhone ? 9.5 : 10.5,
                    fontWeight: 800,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {hud.boss ? 'BOSS!' : `${hud.aliveBugs} BUGS`}
                </span>
              </div>
            )}
          </div>

          {hud.phase === 'battle' && (
            <div
              style={{
                height: 5,
                borderRadius: 999,
                background: '#3B291E',
                border: '1px solid var(--wl-ink)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${waveProgressPct}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: 'linear-gradient(90deg, var(--wl-amber), var(--wl-amber-hi))',
                  transition: 'width 0.16s ease',
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* 1C. DEDUPLICATED UTILITY ISLAND */}
      <div className="wl-island" style={{ gap: isPhone ? 5 : 6 }}>
        {hud.phase === 'battle' && (
          <button
            className={`wl-icon-btn ${hud.gameSpeed === 2 ? 'is-amber' : ''}`}
            onClick={() => {
              onToggleSpeed();
              soundEngine.play('ui_confirm');
            }}
            title="Toggle Battle Speed (1x / 2x)"
            aria-label="Toggle Speed"
          >
            <span className="wl-icon-btn-inner">
              <UtilityIconSvg kind="speed" size={isPhone ? 14 : 16} />
            </span>
            <span
              style={{
                position: 'absolute',
                bottom: -6,
                left: '50%',
                transform: 'translateX(-50%)',
                background: 'var(--wl-ink)',
                color: hud.gameSpeed === 2 ? 'var(--wl-amber-hi)' : 'var(--wl-sticker)',
                borderRadius: 999,
                padding: '0 5px',
                fontFamily: 'var(--wl-font-display)',
                fontSize: 9.5,
                fontWeight: 800,
                lineHeight: '13px',
              }}
            >
              {hud.gameSpeed}X
            </span>
          </button>
        )}

        <button
          className="wl-icon-btn"
          onClick={onToggleMute}
          title={hud.muted ? 'Unmute Sound' : 'Mute Sound'}
          aria-label="Toggle Sound"
        >
          <span className="wl-icon-btn-inner">
            <UtilityIconSvg kind={hud.muted ? 'audioMuted' : 'audio'} size={isPhone ? 14 : 16} />
          </span>
        </button>

        {canFullscreen && (
          <button
            className="wl-icon-btn"
            onClick={() => {
              soundEngine.play('ui_confirm');
              onToggleFullscreen();
            }}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          >
            <span className="wl-icon-btn-inner">
              <UtilityIconSvg
                kind={isFullscreen ? 'exitFullscreen' : 'fullscreen'}
                size={isPhone ? 14 : 16}
              />
            </span>
          </button>
        )}

        <button
          className="wl-icon-btn"
          onClick={() => {
            soundEngine.play('ui_confirm');
            onOpenPause();
          }}
          title="Pause & Settings (Esc)"
          aria-label="Pause and Settings"
        >
          <span className="wl-icon-btn-inner">
            <UtilityIconSvg
              kind={hud.phase === 'battle' ? 'pause' : 'settings'}
              size={isPhone ? 14 : 16}
            />
          </span>
        </button>
      </div>
    </div>
  );
});
