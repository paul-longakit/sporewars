import React, { useState } from 'react';
import { soundEngine } from '../game/audio';
import { UNIT_STATS } from '../game/config';
import type { PrepTool, SelectionMode, UnitKind } from '../game/types';
import { UnitTooltip } from './UnitTooltip';
import { UpgradeIconSvg } from './woodlandSvg';

interface BottomPrepBarProps {
  activeTool: PrepTool;
  selectionMode: SelectionMode;
  mergeableCount: number;
  affordableUpgradesCount: number;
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

const UNIT_META: Record<
  UnitKind,
  { headerGrad: string; sprite: string; hotkey: string; shortLabel: string }
> = {
  swordsman: {
    headerGrad: 'linear-gradient(180deg, var(--wl-crimson-hi), var(--wl-crimson-lo))',
    sprite: './assets/units/swordsman.png',
    hotkey: '1',
    shortLabel: 'SWORDSMAN',
  },
  archer: {
    headerGrad: 'linear-gradient(180deg, var(--wl-emerald-hi), var(--wl-emerald-lo))',
    sprite: './assets/units/archer.png',
    hotkey: '2',
    shortLabel: 'ARCHER',
  },
  knight: {
    headerGrad: 'linear-gradient(180deg, var(--wl-violet-hi), var(--wl-violet-lo))',
    sprite: './assets/units/knight.png',
    hotkey: '3',
    shortLabel: 'KNIGHT',
  },
};

export const BottomPrepBar: React.FC<BottomPrepBarProps> = ({
  activeTool,
  selectionMode,
  mergeableCount,
  affordableUpgradesCount,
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
  const [hoveredUnit, setHoveredUnit] = useState<UnitKind | null>(null);
  const totalBudget = spirits + coins;

  return (
    <>
      {batchCount > 1 && (
        <div
          className="wl-sticker"
          style={{
            position: 'absolute',
            bottom: 152,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            gap: 6,
            zIndex: 21,
            background: 'linear-gradient(180deg, var(--wl-timber-hi), var(--wl-timber-lo))',
            padding: '5px 10px',
            borderRadius: 999,
          }}
        >
          {Array.from({ length: batchCount }, (_, i) => (
            <button
              key={i}
              className={`wl-btn ${selectedBatchIdx === i ? 'wl-btn-amber' : 'wl-btn-parchment'}`}
              style={{ minHeight: 28, padding: '3px 11px', fontSize: 12 }}
              onClick={() => {
                soundEngine.play('ui_confirm');
                onFocusBatch(i);
              }}
            >
              Batch {i + 1}
            </button>
          ))}
        </div>
      )}

      <div className="bottom-bar">
        {/* Unit Deployment Deck (#hud-unit-deck) */}
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 9, flexWrap: 'wrap' }}>
          {UNIT_ORDER.map((kind) => {
            const stat = UNIT_STATS[kind];
            const meta = UNIT_META[kind];
            const canAfford = totalBudget >= stat.cost;
            const isSelected = activeTool === kind;

            return (
              <div
                key={kind}
                className={`wl-unit-card ${isSelected ? 'selected' : ''} ${
                  !canAfford ? 'unaffordable' : ''
                }`}
                onClick={() => {
                  soundEngine.play('ui_confirm');
                  onSelectTool(kind);
                }}
                onMouseEnter={() => {
                  soundEngine.play('ui_hover');
                  setHoveredUnit(kind);
                }}
                onMouseLeave={() => setHoveredUnit((prev) => (prev === kind ? null : prev))}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectTool(kind);
                  }
                }}
              >
                {hoveredUnit === kind && (
                  <UnitTooltip kind={kind} align={kind === 'swordsman' ? 'left' : 'center'} />
                )}

                {/* Hotkey Badge */}
                <span
                  style={{
                    position: 'absolute',
                    top: -7,
                    left: -6,
                    width: 21,
                    height: 21,
                    borderRadius: 7,
                    background: isSelected ? 'var(--wl-amber-hi)' : 'var(--wl-ink)',
                    border: `2px solid ${isSelected ? 'var(--wl-ink)' : 'var(--wl-sticker)'}`,
                    color: isSelected ? 'var(--wl-ink)' : 'var(--wl-sticker)',
                    fontFamily: 'var(--wl-font-mono)',
                    fontSize: 11.5,
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 2,
                  }}
                >
                  {meta.hotkey}
                </span>

                {/* Parchment Card Interior */}
                <div
                  style={{
                    width: '100%',
                    borderRadius: 9,
                    background: 'linear-gradient(180deg, var(--wl-parchment-hi), var(--wl-parchment-lo))',
                    border: '2px solid var(--wl-ink)',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    paddingBottom: 4,
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      background: meta.headerGrad,
                      borderBottom: '1.8px solid var(--wl-ink)',
                      padding: '2px 4px',
                      textAlign: 'center',
                      fontFamily: 'var(--wl-font-display)',
                      fontSize: 10,
                      fontWeight: 800,
                      color: 'var(--wl-sticker)',
                      letterSpacing: 0.3,
                    }}
                  >
                    {meta.shortLabel}
                  </div>

                  <div
                    style={{
                      height: 46,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '2px 0',
                    }}
                  >
                    <img
                      src={meta.sprite}
                      alt={stat.label}
                      width={42}
                      height={42}
                      style={{ objectFit: 'contain', filter: 'drop-shadow(0 2px 2px rgba(20,14,11,0.35))' }}
                    />
                  </div>

                  <div
                    style={{
                      background: canAfford
                        ? 'linear-gradient(180deg, var(--wl-amber-hi), var(--wl-amber-lo))'
                        : 'linear-gradient(180deg, var(--wl-stone-hi), var(--wl-stone-lo))',
                      border: '1.8px solid var(--wl-ink)',
                      borderRadius: 999,
                      padding: '1px 10px',
                      fontFamily: 'var(--wl-font-display)',
                      fontSize: 12,
                      fontWeight: 800,
                      color: 'var(--wl-ink)',
                    }}
                  >
                    {stat.cost}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Refund Tool Card */}
          <div
            className={`wl-unit-card ${activeTool === 'sell' ? 'selected' : ''}`}
            style={{ width: 82 }}
            onClick={() => {
              soundEngine.play('ui_confirm');
              onSelectTool('sell');
            }}
            title="Click a unit to refund 100% Spirits (or right-click)"
            role="button"
            tabIndex={0}
          >
            <span
              style={{
                position: 'absolute',
                top: -7,
                left: -6,
                width: 21,
                height: 21,
                borderRadius: 7,
                background: activeTool === 'sell' ? 'var(--wl-amber-hi)' : 'var(--wl-ink)',
                border: `2px solid ${activeTool === 'sell' ? 'var(--wl-ink)' : 'var(--wl-sticker)'}`,
                color: activeTool === 'sell' ? 'var(--wl-ink)' : 'var(--wl-sticker)',
                fontFamily: 'var(--wl-font-mono)',
                fontSize: 11.5,
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 2,
              }}
            >
              4
            </span>

            <div
              style={{
                width: '100%',
                borderRadius: 9,
                background: 'linear-gradient(180deg, var(--wl-parchment-hi), var(--wl-parchment-lo))',
                border: '2px solid var(--wl-ink)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                paddingBottom: 4,
              }}
            >
              <div
                style={{
                  width: '100%',
                  background: 'linear-gradient(180deg, var(--wl-stone-hi), var(--wl-stone-lo))',
                  borderBottom: '1.8px solid var(--wl-ink)',
                  padding: '2px 4px',
                  textAlign: 'center',
                  fontFamily: 'var(--wl-font-display)',
                  fontSize: 10,
                  fontWeight: 800,
                  color: 'var(--wl-sticker)',
                }}
              >
                REFUND
              </div>

              <div
                style={{
                  height: 46,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <img
                  src="./assets/icons/ghost.png"
                  alt="Refund"
                  width={32}
                  height={32}
                  style={{ objectFit: 'contain' }}
                />
              </div>

              <div
                style={{
                  background: '#231A15',
                  borderRadius: 999,
                  padding: '1px 8px',
                  fontFamily: 'var(--wl-font-display)',
                  fontSize: 11,
                  fontWeight: 800,
                  color: 'var(--wl-spirit)',
                }}
              >
                100%
              </div>
            </div>
          </div>
        </div>

        {/* Selection Mode Pills & Merge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {(['single', 'row', 'col', 'batch'] as SelectionMode[]).map((mode) => (
            <button
              key={mode}
              className={`wl-btn ${selectionMode === mode ? 'wl-btn-amber' : 'wl-btn-parchment'}`}
              style={{
                textTransform: 'uppercase',
                minHeight: 34,
                padding: '5px 10px',
                fontSize: 11.5,
              }}
              onClick={() => {
                soundEngine.play('ui_confirm');
                onSelectMode(mode);
              }}
            >
              {mode}
            </button>
          ))}

          <button
            className={`wl-btn ${mergeableCount > 0 ? 'wl-btn-violet' : 'wl-btn-stone'}`}
            onClick={() => {
              onMerge();
            }}
            disabled={mergeableCount === 0}
            title="Merge identical units (1.0 -> 1.5 -> 2.0)"
            style={{ minHeight: 36, padding: '6px 12px', fontSize: 13 }}
          >
            <UpgradeIconSvg kind="star" size={16} />
            <span>MERGE</span>
            {mergeableCount > 0 && (
              <span
                style={{
                  background: 'var(--wl-ink)',
                  color: 'var(--wl-amber-hi)',
                  borderRadius: 999,
                  padding: '1px 7px',
                  fontSize: 11,
                }}
              >
                {mergeableCount}
              </span>
            )}
          </button>
        </div>

        {/* Upgrades & Start Wave */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ position: 'relative' }}>
            <button
              className="wl-btn wl-btn-amber"
              onClick={() => {
                soundEngine.play('ui_confirm');
                onOpenUpgrades();
              }}
              style={{ minHeight: 42, padding: '7px 14px' }}
            >
              <UpgradeIconSvg kind="castle" size={18} />
              <span>UPGRADES</span>
            </button>
            {affordableUpgradesCount > 0 && (
              <span className="wl-tab-badge" style={{ top: -7, right: -7 }}>
                {affordableUpgradesCount}
              </span>
            )}
          </div>

          <button
            className="wl-btn wl-btn-emerald"
            onClick={() => {
              soundEngine.play('ui_confirm');
              onStartWave();
            }}
            disabled={totalPlacedUnits === 0}
            title={totalPlacedUnits === 0 ? 'Place at least 1 mushroom first' : 'Launch Wave!'}
            style={{ minHeight: 44, padding: '8px 20px', fontSize: 15.5 }}
          >
            START WAVE
          </button>
        </div>
      </div>
    </>
  );
};
