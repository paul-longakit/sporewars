import React from 'react';
import { soundEngine } from '../game/audio';
import type { PerfStats } from '../game/renderer3d';
import { UtilityIconSvg } from './woodlandSvg';

interface DevDrawerProps {
  open: boolean;
  runMode?: 'host' | 'mock';
  perfStats?: PerfStats;
  onClose: () => void;
  onJumpLevel: (lvl: number) => void;
  onAddCurrency: (spirits: number, coins: number) => void;
  onAddColumn: () => void;
  onRunDuel: (preset: '1v1' | '1v10' | '3v1') => void;
  onResetSave: () => void;
}

export const DevDrawer: React.FC<DevDrawerProps> = ({
  open,
  runMode = 'mock',
  perfStats,
  onClose,
  onJumpLevel,
  onAddCurrency,
  onAddColumn,
  onRunDuel,
  onResetSave,
}) => {
  if (!open) return null;

  return (
    <div
      className="wl-sticker"
      style={{
        position: 'absolute',
        top: 66,
        right: 14,
        width: 262,
        background: 'linear-gradient(180deg, var(--wl-timber-dark-hi), var(--wl-timber-dark-lo))',
        borderRadius: 18,
        padding: 13,
        zIndex: 55,
        display: 'flex',
        flexDirection: 'column',
        gap: 9,
        fontSize: 12,
        color: 'var(--wl-parchment)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontFamily: 'var(--wl-font-display)', fontSize: 13.5, color: 'var(--wl-amber-hi)' }}>
          PLAYTEST TOOLS ({runMode === 'host' ? 'RUN' : 'MOCK'})
        </span>
        <button
          className="wl-btn wl-btn-crimson"
          onClick={() => {
            soundEngine.play('ui_back');
            onClose();
          }}
          style={{ padding: '2px 7px', minHeight: 26 }}
        >
          <UtilityIconSvg kind="close" size={13} />
        </button>
      </div>

      {perfStats && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            background: '#231A15',
            padding: '6px 9px',
            borderRadius: 9,
            fontFamily: 'var(--wl-font-mono)',
            fontSize: 11,
            color: '#A6E09B',
          }}
        >
          <span>{perfStats.fps} FPS</span>
          <span>{perfStats.drawCalls} Draws</span>
          <span>{perfStats.triangles} Tris</span>
        </div>
      )}

      <div style={{ fontWeight: 700, color: '#D8CCB8' }}>Jump to Stage:</div>
      <div style={{ display: 'flex', gap: 5 }}>
        {[1, 2, 3, 4, 5].map((l) => (
          <button
            key={l}
            className="wl-btn wl-btn-parchment"
            style={{ flex: 1, minHeight: 30, padding: '3px 0', fontSize: 13 }}
            onClick={() => {
              soundEngine.play('ui_confirm');
              onJumpLevel(l);
            }}
          >
            {l}
          </button>
        ))}
      </div>

      <button
        className="wl-btn wl-btn-amber"
        style={{ minHeight: 32, fontSize: 12.5 }}
        onClick={() => {
          soundEngine.play('ui_confirm');
          onAddCurrency(500, 500);
        }}
      >
        +500 Spirits &amp; +500 Coins
      </button>

      <button
        className="wl-btn wl-btn-parchment"
        style={{ minHeight: 32, fontSize: 12.5 }}
        onClick={() => {
          soundEngine.play('ui_confirm');
          onAddColumn();
        }}
      >
        +1 Column (Expand Left)
      </button>

      <div style={{ fontWeight: 700, color: '#D8CCB8' }}>Balance Duels:</div>
      <div style={{ display: 'flex', gap: 5 }}>
        {(['1v1', '1v10', '3v1'] as const).map((preset) => (
          <button
            key={preset}
            className="wl-btn wl-btn-emerald"
            style={{ flex: 1, minHeight: 30, padding: '3px 0', fontSize: 12 }}
            onClick={() => {
              soundEngine.play('ui_confirm');
              onRunDuel(preset);
            }}
          >
            {preset}
          </button>
        ))}
      </div>

      <button
        className="wl-btn wl-btn-crimson"
        style={{ minHeight: 32, fontSize: 12.5 }}
        onClick={() => {
          soundEngine.play('ui_error');
          onResetSave();
        }}
      >
        Reset Save
      </button>
    </div>
  );
};
