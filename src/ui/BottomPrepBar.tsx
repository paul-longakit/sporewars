import React from 'react';
import { UNIT_STATS } from '../game/config';
import type { PrepTool, SelectionMode, UnitKind } from '../game/types';

interface BottomPrepBarProps {
  activeTool: PrepTool;
  selectionMode: SelectionMode;
  mergeableCount: number;
  spirits: number;
  coins: number;
  totalPlacedUnits: number;
  batchCount: number;
  selectedBatchIdx: number;
  onFocusBatch: (idx: number) => void;
  onSelectTool: (tool: PrepTool) => void;
  onSelectMode: (mode: SelectionMode) => void;
  onMerge: () => void;
  onOpenUpgrades: () => void;
  onStartWave: () => void;
}

const UNIT_ORDER: UnitKind[] = ['swordsman', 'archer', 'knight'];
const UNIT_ICONS: Record<UnitKind, string> = {
  swordsman: './assets/icons/sword.png',
  archer: './assets/icons/bow.png',
  knight: './assets/icons/shield.png',
};

export const BottomPrepBar: React.FC<BottomPrepBarProps> = ({
  activeTool,
  selectionMode,
  mergeableCount,
  spirits,
  coins,
  totalPlacedUnits,
  batchCount,
  selectedBatchIdx,
  onFocusBatch,
  onSelectTool,
  onSelectMode,
  onMerge,
  onOpenUpgrades,
  onStartWave,
}) => {
  const totalBudget = spirits + coins;

  return (
    <>
      {batchCount > 1 && (
        <div
          style={{
            position: 'absolute',
            bottom: 108,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            gap: 6,
            zIndex: 21,
            background: 'rgba(18, 24, 20, 0.85)',
            padding: '5px 10px',
            borderRadius: 999,
            border: '1px solid rgba(255,255,255,0.16)',
          }}
        >
          {Array.from({ length: batchCount }, (_, i) => (
            <button
              key={i}
              className={`hud-btn ${selectedBatchIdx === i ? 'active' : ''}`}
              style={{ minHeight: 26, padding: '2px 10px', fontSize: 12 }}
              onClick={() => onFocusBatch(i)}
            >
              Batch {i + 1}
            </button>
          ))}
        </div>
      )}
      <div className="bottom-bar">
      {/* Unit Shop */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        {UNIT_ORDER.map((kind) => {
          const stat = UNIT_STATS[kind];
          const canAfford = totalBudget >= stat.cost;
          return (
            <button
              key={kind}
              className={`hud-btn ${activeTool === kind ? 'active' : ''}`}
              onClick={() => onSelectTool(kind)}
              title={stat.shortDesc}
              style={{ opacity: canAfford ? 1 : 0.65 }}
            >
              <img src={UNIT_ICONS[kind]} alt="" width={16} height={16} />
              <span>{stat.label}</span>
              <span style={{ color: '#facc15', fontSize: 12 }}>{stat.cost}</span>
            </button>
          );
        })}

        <button
          className={`hud-btn ${activeTool === 'sell' ? 'active' : ''}`}
          onClick={() => onSelectTool('sell')}
          title="Click a unit to refund 100% Spirits (or right-click)"
        >
          Refund
        </button>
      </div>

      {/* Selection Tools & Merge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        {(['single', 'row', 'col', 'batch'] as SelectionMode[]).map((mode) => (
          <button
            key={mode}
            className={`hud-btn ${selectionMode === mode ? 'active' : ''}`}
            onClick={() => onSelectMode(mode)}
            style={{ textTransform: 'capitalize', padding: '6px 10px', fontSize: 12 }}
          >
            {mode}
          </button>
        ))}

        <button
          className={`hud-btn ${mergeableCount > 0 ? 'merge-ready' : ''}`}
          onClick={onMerge}
          disabled={mergeableCount === 0}
          title="Merge identical units (1.0 -> 1.5 -> 2.0)"
        >
          <img src="./assets/icons/star-coin.png" alt="" width={15} height={15} />
          <span>Merge</span>
          {mergeableCount > 0 && (
            <span
              style={{
                background: 'rgba(0,0,0,0.35)',
                borderRadius: 999,
                padding: '1px 6px',
                fontSize: 11,
              }}
            >
              {mergeableCount}
            </span>
          )}
        </button>
      </div>

      {/* Upgrades & Start Wave */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button className="hud-btn" onClick={onOpenUpgrades}>
          <img src="./assets/icons/tower.png" alt="" width={15} height={15} />
          Upgrades
        </button>
        <button
          className="hud-btn cta"
          onClick={onStartWave}
          disabled={totalPlacedUnits === 0}
          title={totalPlacedUnits === 0 ? 'Place at least 1 mushroom first' : 'Launch Wave!'}
        >
          <img src="./assets/icons/double.png" alt="" width={15} height={15} style={{ filter: 'brightness(0)' }} />
          START WAVE
        </button>
      </div>
    </div>
    </>
  );
};
