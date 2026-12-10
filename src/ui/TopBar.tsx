import React from 'react';
import type { HudSnapshot } from '../game/types';

interface TopBarProps {
  hud: HudSnapshot;
  runMode: 'host' | 'mock';
  onToggleMute: () => void;
  onToggleDev: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  hud,
  runMode,
  onToggleMute,
  onToggleDev,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.fortressHp / hud.fortressMaxHp) * 100));
  const hpColor = hpPct > 55 ? '#22c55e' : hpPct > 25 ? '#f59e0b' : '#ef4444';

  return (
    <div className="top-bar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div className="hud-pill">
          <span style={{ color: '#86efac' }}>LVL {hud.level}/5</span>
          <span style={{ color: '#cbd5e1', fontWeight: 500 }}>{hud.levelName}</span>
        </div>

        <div className="hud-pill" style={{ minWidth: 165 }}>
          <img src="./assets/icons/health.png" alt="" width={15} height={15} style={{ filter: 'brightness(0) invert(1)' }} />
          <span style={{ fontSize: 12, color: '#cbd5e1' }}>Fortress</span>
          <div
            style={{
              flex: 1,
              height: 8,
              background: 'rgba(255,255,255,0.14)',
              borderRadius: 999,
              overflow: 'hidden',
              minWidth: 74,
            }}
          >
            <div
              style={{
                width: `${hpPct}%`,
                height: '100%',
                background: hpColor,
                transition: 'width 0.15s ease',
              }}
            />
          </div>
          <span style={{ fontSize: 12, minWidth: 32, textAlign: 'right' }}>
            {Math.ceil(hud.fortressHp)}
          </span>
        </div>

        {hud.phase === 'battle' && hud.pendingBatches > 0 && (
          <div className="hud-pill" style={{ borderColor: 'rgba(56,189,248,0.45)' }}>
            <span style={{ color: '#38bdf8' }}>Next Batch:</span>
            <span>{hud.nextBatchTimer.toFixed(1)}s</span>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div className="hud-pill" title="Spore Spirits (100% death refund)">
          <img src="./assets/icons/ghost.png" alt="" width={16} height={16} />
          <span>{hud.spirits}</span>
          <span style={{ color: '#94a3b8', fontSize: 11 }}>Spirits</span>
        </div>

        <div className="hud-pill" title="Spore Coins (earned from bugs)">
          <img src="./assets/icons/coin.png" alt="" width={16} height={16} />
          <span>{hud.coins}</span>
          <span style={{ color: '#94a3b8', fontSize: 11 }}>Coins</span>
        </div>

        <button className="hud-btn" onClick={onToggleMute} title="Toggle Sound">
          {hud.muted ? '🔇' : '🔊'}
        </button>

        <button
          className="hud-btn"
          onClick={onToggleDev}
          style={{ fontSize: 11, padding: '6px 9px', color: '#94a3b8' }}
          title="Playtest & Balance Tools"
        >
          Dev ({runMode === 'host' ? 'RUN' : 'Mock'})
        </button>
      </div>
    </div>
  );
};
