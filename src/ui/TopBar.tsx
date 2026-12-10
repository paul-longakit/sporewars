import React from 'react';
import { soundEngine } from '../game/audio';
import type { HudSnapshot } from '../game/types';
import {
  CastleEmblemSvg,
  CoinIconSvg,
  MushroomCapIconSvg,
  SpiritIconSvg,
  UtilityIconSvg,
} from './woodlandSvg';

interface TopBarProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onToggleSpeed: () => void;
  onOpenPause: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  hud,
  onToggleMute,
  onToggleSpeed,
  onOpenPause,
}) => {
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
      {/* 1A. CASTLE HP + RESOURCE PILLS CLUSTER (#hud-top-left) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minWidth: 230 }}>
        {/* Timber Castle HP Bar with overlapping Castle Medallion */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            paddingLeft: 20,
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: 0,
              zIndex: 2,
              filter: 'drop-shadow(0 3px 6px rgba(20,14,11,0.42))',
            }}
          >
            <CastleEmblemSvg size={44} />
          </div>

          <div
            className="wl-sticker"
            style={{
              width: 242,
              height: 34,
              borderRadius: 12,
              background: 'linear-gradient(180deg, var(--wl-timber-hi), var(--wl-timber-lo))',
              padding: '4px 10px 4px 28px',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                position: 'relative',
                flex: 1,
                height: 20,
                borderRadius: 7,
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
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: 2,
                    left: 3,
                    right: 3,
                    height: 5,
                    borderRadius: 999,
                    background: 'rgba(255, 255, 255, 0.32)',
                  }}
                />
              </div>

              <div
                className="wl-text-stroke"
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: 'var(--wl-font-display)',
                  fontSize: 12.5,
                  fontWeight: 800,
                }}
              >
                {Math.ceil(hud.fortressHp)} / {hud.fortressMaxHp}
              </div>
            </div>
          </div>
        </div>

        {/* Sub-row: Coins, Spirits, Army Count Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', paddingLeft: 12 }}>
          <div className="wl-pill" title="Spore Coins (earned from defeated bugs)">
            <CoinIconSvg size={20} />
            <span>{hud.coins}</span>
          </div>

          <div className="wl-pill" title="Spore Spirits (100% death refund)">
            <SpiritIconSvg size={20} />
            <span>{hud.spirits}</span>
          </div>

          <div
            className="wl-pill"
            title={hud.phase === 'battle' ? 'Active Mushroom Soldiers' : 'Placed Units / Courtyard Slots'}
          >
            <MushroomCapIconSvg size={20} />
            <span>
              {hud.phase === 'battle'
                ? hud.aliveMushrooms
                : `${hud.unitCapUsed}/${hud.unitCapMax}`}
            </span>
          </div>
        </div>
      </div>

      {/* 1B. CENTER WAVE PROGRESS BANNER (#hud-wave-banner) */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          minWidth: 265,
          maxWidth: 360,
          flex: '0 1 330px',
        }}
      >
        <div
          className="wl-sticker"
          style={{
            width: '100%',
            borderRadius: 15,
            background: 'linear-gradient(180deg, var(--wl-timber-hi), var(--wl-timber-lo))',
            padding: 5,
          }}
        >
          <div
            style={{
              background: 'linear-gradient(180deg, var(--wl-parchment-hi), var(--wl-parchment-lo))',
              border: '2px solid var(--wl-ink)',
              borderRadius: 10,
              padding: '5px 10px 7px',
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  fontFamily: 'var(--wl-font-display)',
                  fontSize: 13.5,
                  fontWeight: 800,
                  color: 'var(--wl-ink)',
                  whiteSpace: 'nowrap',
                }}
              >
                STAGE {hud.level}/5 • {hud.levelName.toUpperCase()}
              </span>

              {hud.phase === 'battle' && hud.pendingBatches > 0 ? (
                <span
                  style={{
                    background: 'var(--wl-ink)',
                    color: 'var(--wl-amber-hi)',
                    borderRadius: 999,
                    padding: '2px 8px',
                    fontFamily: 'var(--wl-font-mono)',
                    fontSize: 11,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}
                >
                  BATCH {hud.nextBatchTimer.toFixed(1)}s
                </span>
              ) : hud.phase === 'battle' ? (
                <span
                  style={{
                    background: 'var(--wl-ink)',
                    color: 'var(--wl-sticker)',
                    borderRadius: 999,
                    padding: '2px 8px',
                    fontFamily: 'var(--wl-font-mono)',
                    fontSize: 11,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}
                >
                  WAVE {hud.subWavesSpawned}/{hud.totalSubWaves}
                </span>
              ) : null}
            </div>

            {hud.phase === 'battle' ? (
              <div
                style={{
                  position: 'relative',
                  height: 11,
                  borderRadius: 999,
                  background: '#3B291E',
                  border: '1.8px solid var(--wl-ink)',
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
            ) : (
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: 'var(--wl-timber-lo)',
                  textAlign: 'center',
                }}
              >
                {hud.levelSubtitle}
              </div>
            )}
          </div>
        </div>

        {hud.phase === 'battle' && (
          <div
            style={{
              marginTop: -6,
              padding: '2px 12px',
              borderRadius: 999,
              background: hud.boss
                ? 'linear-gradient(180deg, var(--wl-violet-hi), var(--wl-violet-lo))'
                : 'linear-gradient(180deg, var(--wl-crimson-hi), var(--wl-crimson-lo))',
              border: '2px solid var(--wl-ink)',
              color: hud.boss ? 'var(--wl-amber-hi)' : 'var(--wl-sticker)',
              fontFamily: 'var(--wl-font-display)',
              fontSize: 10.5,
              fontWeight: 800,
              letterSpacing: 0.5,
              boxShadow: '0 2px 6px rgba(20,14,11,0.35)',
            }}
          >
            {hud.boss ? 'BOSS ACTIVE!' : `${hud.aliveBugs} BUGS REMAINING`}
          </div>
        )}
      </div>

      {/* 1C. UTILITY & SPEED CONTROLS (#hud-top-right) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <button
          className="wl-icon-btn"
          onClick={() => {
            soundEngine.play('ui_confirm');
            onOpenPause();
          }}
          title="Pause (Esc)"
          aria-label="Pause"
        >
          <span className="wl-icon-btn-inner">
            <UtilityIconSvg kind="pause" size={18} />
          </span>
        </button>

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
            <UtilityIconSvg kind="speed" size={18} />
          </span>
          <span
            style={{
              position: 'absolute',
              bottom: -7,
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'var(--wl-ink)',
              color: hud.gameSpeed === 2 ? 'var(--wl-amber-hi)' : 'var(--wl-sticker)',
              borderRadius: 999,
              padding: '0 6px',
              fontFamily: 'var(--wl-font-display)',
              fontSize: 10,
              fontWeight: 800,
              lineHeight: '15px',
            }}
          >
            {hud.gameSpeed}X
          </span>
        </button>

        <button
          className="wl-icon-btn"
          onClick={() => {
            onToggleMute();
          }}
          title={hud.muted ? 'Unmute Sound' : 'Mute Sound'}
          aria-label="Toggle Sound"
        >
          <span className="wl-icon-btn-inner">
            <UtilityIconSvg kind={hud.muted ? 'audioMuted' : 'audio'} size={18} />
          </span>
        </button>

        <button
          className="wl-icon-btn"
          onClick={() => {
            soundEngine.play('ui_confirm');
            onOpenPause();
          }}
          title="Settings & Audio"
          aria-label="Settings"
        >
          <span className="wl-icon-btn-inner">
            <UtilityIconSvg kind="settings" size={18} />
          </span>
        </button>
      </div>
    </div>
  );
};
