import React from 'react';

import type { PerfStats } from '../game/renderer3d';

interface DevDrawerProps {
  open: boolean;
  perfStats?: PerfStats;
  onClose: () => void;
  onJumpLevel: (lvl: number) => void;
  onAddCurrency: (spirits: number, coins: number) => void;
  onAddBatch: () => void;
  onRunDuel: (preset: '1v1' | '1v10' | '3v1') => void;
  onResetSave: () => void;
}

export const DevDrawer: React.FC<DevDrawerProps> = ({
  open,
  perfStats,
  onClose,
  onJumpLevel,
  onAddCurrency,
  onAddBatch,
  onRunDuel,
  onResetSave,
}) => {
  if (!open) return null;

  return (
    <div
      style={{
        position: 'absolute',
        top: 56,
        right: 12,
        width: 245,
        background: 'rgba(18, 24, 20, 0.95)',
        border: '1px solid rgba(255,255,255,0.18)',
        borderRadius: 14,
        padding: 12,
        zIndex: 35,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        fontSize: 12,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
        <span>Playtest Tools</span>
        <button className="hud-btn" onClick={onClose} style={{ padding: '2px 8px', minHeight: 24 }}>
          ✕
        </button>
      </div>

      {perfStats && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            background: 'rgba(255,255,255,0.06)',
            padding: '5px 8px',
            borderRadius: 8,
            fontSize: 11,
            color: '#86efac',
          }}
        >
          <span>{perfStats.fps} FPS</span>
          <span>{perfStats.drawCalls} Draws</span>
          <span>{perfStats.triangles} Tris</span>
        </div>
      )}

      <div style={{ color: '#94a3b8' }}>Jump to Level:</div>
      <div style={{ display: 'flex', gap: 4 }}>
        {[1, 2, 3, 4, 5].map((l) => (
          <button key={l} className="hud-btn" style={{ flex: 1, padding: '4px 0' }} onClick={() => onJumpLevel(l)}>
            {l}
          </button>
        ))}
      </div>

      <button className="hud-btn" onClick={() => onAddCurrency(500, 500)}>
        +500 Spirits & +500 Coins
      </button>

      <button className="hud-btn" onClick={onAddBatch}>
        +1 Batch (Expand Left)
      </button>

      <div style={{ color: '#94a3b8' }}>Balance Duels:</div>
      <div style={{ display: 'flex', gap: 4 }}>
        <button className="hud-btn" style={{ flex: 1, fontSize: 11 }} onClick={() => onRunDuel('1v1')}>
          1v1
        </button>
        <button className="hud-btn" style={{ flex: 1, fontSize: 11 }} onClick={() => onRunDuel('1v10')}>
          1v10
        </button>
        <button className="hud-btn" style={{ flex: 1, fontSize: 11 }} onClick={() => onRunDuel('3v1')}>
          3v1
        </button>
      </div>

      <button
        className="hud-btn"
        style={{ borderColor: 'rgba(239,68,68,0.5)', color: '#fca5a5' }}
        onClick={onResetSave}
      >
        Reset Save
      </button>
    </div>
  );
};
