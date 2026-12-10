import React, { useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import { UNIT_STATS } from '../game/config';
import type { PrepTool, SelectionMode, UnitKind } from '../game/types';
import { hapticTick, type LayoutMode } from '../helpers/platform';
import { UnitTooltip } from './UnitTooltip';
import { UpgradeIconSvg, UtilityIconSvg } from './woodlandSvg';

interface BottomPrepBarProps {
  layoutMode: LayoutMode;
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
const MODE_ORDER: SelectionMode[] = ['single', 'row', 'col', 'batch'];
const MODE_LABEL: Record<SelectionMode, string> = {
  single: '1X',
  row: 'ROW',
  col: 'COL',
  batch: 'ALL',
};

const UNIT_META: Record<
  UnitKind,
  { headerGrad: string; sprite: string; hotkey: string; shortLabel: string }
> = {
  swordsman: {
    headerGrad: 'linear-gradient(180deg, var(--wl-crimson-hi), var(--wl-crimson-lo))',
    sprite: './assets/units/swordsman.png',
    hotkey: '1',
    shortLabel: 'SWORDS',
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

export const BottomPrepBar: React.FC<BottomPrepBarProps> = React.memo(({
  layoutMode,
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
  const isPhone = layoutMode === 'phone';
  const [hoveredUnit, setHoveredUnit] = useState<UnitKind | null>(null);
  const [touchPopoverUnit, setTouchPopoverUnit] = useState<UnitKind | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);
  const totalBudget = spirits + coins;

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const cycleMode = () => {
    const idx = MODE_ORDER.indexOf(selectionMode);
    const next = MODE_ORDER[(idx + 1) % MODE_ORDER.length];
    soundEngine.play('ui_confirm');
    onSelectMode(next);
  };

  return (
    <div className="hud-bottom-dock">
      {isPhone && touchPopoverUnit && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 34,
          }}
          onPointerDown={() => setTouchPopoverUnit(null)}
        >
          <UnitTooltip kind={touchPopoverUnit} mode="popover" />
        </div>
      )}

      {/* LEFT ISLAND: UNIT DECK */}
      <div className="wl-island" style={{ gap: isPhone ? 4 : 6 }}>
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
              onPointerDown={(e) => {
                if (e.pointerType !== 'touch') return;
                longPressTriggeredRef.current = false;
                clearLongPress();
                longPressTimerRef.current = setTimeout(() => {
                  longPressTimerRef.current = null;
                  longPressTriggeredRef.current = true;
                  hapticTick(14);
                  setTouchPopoverUnit(kind);
                }, 380);
              }}
              onPointerUp={clearLongPress}
              onPointerCancel={clearLongPress}
              onPointerLeave={clearLongPress}
              onClick={() => {
                if (longPressTriggeredRef.current) {
                  longPressTriggeredRef.current = false;
                  return;
                }
                setTouchPopoverUnit(null);
                soundEngine.play('ui_confirm');
                onSelectTool(kind);
              }}
              onMouseEnter={() => {
                if (isPhone) return;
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
              {!isPhone && hoveredUnit === kind && (
                <UnitTooltip kind={kind} align={kind === 'swordsman' ? 'left' : 'center'} />
              )}

              {!isPhone && (
                <span
                  style={{
                    position: 'absolute',
                    top: -6,
                    left: -5,
                    width: 18,
                    height: 18,
                    borderRadius: 6,
                    background: isSelected ? 'var(--wl-amber-hi)' : 'var(--wl-ink)',
                    border: `1.5px solid ${isSelected ? 'var(--wl-ink)' : 'var(--wl-sticker)'}`,
                    color: isSelected ? 'var(--wl-ink)' : 'var(--wl-sticker)',
                    fontFamily: 'var(--wl-font-mono)',
                    fontSize: 10.5,
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 2,
                  }}
                >
                  {meta.hotkey}
                </span>
              )}

              <div
                style={{
                  width: '100%',
                  borderRadius: 8,
                  background: 'linear-gradient(180deg, var(--wl-parchment-hi), var(--wl-parchment-lo))',
                  border: '1.5px solid var(--wl-ink)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  paddingBottom: 3,
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: isPhone ? 5 : undefined,
                    background: meta.headerGrad,
                    borderBottom: '1.5px solid var(--wl-ink)',
                    padding: isPhone ? 0 : '1.5px 3px',
                    textAlign: 'center',
                    fontFamily: 'var(--wl-font-display)',
                    fontSize: 9,
                    fontWeight: 800,
                    color: 'var(--wl-sticker)',
                    letterSpacing: 0.3,
                  }}
                >
                  {!isPhone && meta.shortLabel}
                </div>

                <div
                  style={{
                    height: isPhone ? 30 : 38,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '1px 0',
                  }}
                >
                  <img
                    src={meta.sprite}
                    alt={stat.label}
                    width={isPhone ? 28 : 34}
                    height={isPhone ? 28 : 34}
                    draggable={false}
                    style={{ objectFit: 'contain', filter: 'drop-shadow(0 2px 2px rgba(20,14,11,0.3))' }}
                  />
                </div>

                <div
                  style={{
                    background: canAfford
                      ? 'linear-gradient(180deg, var(--wl-amber-hi), var(--wl-amber-lo))'
                      : 'linear-gradient(180deg, var(--wl-stone-hi), var(--wl-stone-lo))',
                    border: '1.5px solid var(--wl-ink)',
                    borderRadius: 999,
                    padding: isPhone ? '0px 6px' : '0.5px 8px',
                    fontFamily: 'var(--wl-font-display)',
                    fontSize: isPhone ? 10.5 : 11.5,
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
          style={{ width: isPhone ? 48 : 66 }}
          onClick={() => {
            setTouchPopoverUnit(null);
            soundEngine.play('ui_confirm');
            onSelectTool('sell');
          }}
          title="Click a unit to refund 100% Spirits (or right-click / long-press)"
          role="button"
          tabIndex={0}
        >
          {!isPhone && (
            <span
              style={{
                position: 'absolute',
                top: -6,
                left: -5,
                width: 18,
                height: 18,
                borderRadius: 6,
                background: activeTool === 'sell' ? 'var(--wl-amber-hi)' : 'var(--wl-ink)',
                border: `1.5px solid ${activeTool === 'sell' ? 'var(--wl-ink)' : 'var(--wl-sticker)'}`,
                color: activeTool === 'sell' ? 'var(--wl-ink)' : 'var(--wl-sticker)',
                fontFamily: 'var(--wl-font-mono)',
                fontSize: 10.5,
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 2,
              }}
            >
              4
            </span>
          )}

          <div
            style={{
              width: '100%',
              borderRadius: 8,
              background: 'linear-gradient(180deg, var(--wl-parchment-hi), var(--wl-parchment-lo))',
              border: '1.5px solid var(--wl-ink)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              paddingBottom: 3,
            }}
          >
            <div
              style={{
                width: '100%',
                height: isPhone ? 5 : undefined,
                background: 'linear-gradient(180deg, var(--wl-stone-hi), var(--wl-stone-lo))',
                borderBottom: '1.5px solid var(--wl-ink)',
                padding: isPhone ? 0 : '1.5px 3px',
                textAlign: 'center',
                fontFamily: 'var(--wl-font-display)',
                fontSize: 9,
                fontWeight: 800,
                color: 'var(--wl-sticker)',
              }}
            >
              {!isPhone && 'REFUND'}
            </div>

            <div
              style={{
                height: isPhone ? 30 : 38,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src="./assets/icons/ghost.png"
                alt="Refund"
                width={isPhone ? 24 : 28}
                height={isPhone ? 24 : 28}
                draggable={false}
                style={{ objectFit: 'contain' }}
              />
            </div>

            <div
              style={{
                background: '#231A15',
                borderRadius: 999,
                padding: isPhone ? '0px 5px' : '0.5px 7px',
                fontFamily: 'var(--wl-font-display)',
                fontSize: isPhone ? 9.5 : 10.5,
                fontWeight: 800,
                color: 'var(--wl-spirit)',
              }}
            >
              100%
            </div>
          </div>
        </div>
      </div>

      {/* CENTER ISLAND: BATCH SWITCHER + PLACEMENT MODE + MERGE */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        {batchCount > 1 && (
          <div className="wl-island" style={{ padding: '3px 7px', borderRadius: 999, gap: 4 }}>
            {Array.from({ length: batchCount }, (_, i) => (
              <button
                key={i}
                className={`wl-btn ${selectedBatchIdx === i ? 'wl-btn-amber' : 'wl-btn-parchment'}`}
                style={{ minHeight: 24, padding: '2px 8px', fontSize: 11 }}
                onClick={() => {
                  soundEngine.play('ui_confirm');
                  onFocusBatch(i);
                }}
              >
                {isPhone ? `B${i + 1}` : `Batch ${i + 1}`}
              </button>
            ))}
          </div>
        )}

        <div className="wl-island" style={{ gap: isPhone ? 4 : 5 }}>
          {isPhone || layoutMode === 'compact' ? (
            <button
              className="wl-btn wl-btn-parchment"
              onClick={cycleMode}
              title="Tap to cycle placement mode (1X / ROW / COL / ALL)"
              style={{ minHeight: 34, padding: '4px 9px', fontSize: 11.5 }}
            >
              <UtilityIconSvg kind="mode" size={14} />
              <span>{MODE_LABEL[selectionMode]}</span>
            </button>
          ) : (
            MODE_ORDER.map((mode) => (
              <button
                key={mode}
                className={`wl-btn ${selectionMode === mode ? 'wl-btn-amber' : 'wl-btn-parchment'}`}
                style={{
                  minHeight: 32,
                  padding: '4px 9px',
                  fontSize: 11,
                }}
                onClick={() => {
                  soundEngine.play('ui_confirm');
                  onSelectMode(mode);
                }}
              >
                {MODE_LABEL[mode]}
              </button>
            ))
          )}

          <button
            className={`wl-btn ${mergeableCount > 0 ? 'wl-btn-violet' : 'wl-btn-stone'}`}
            onClick={onMerge}
            disabled={mergeableCount === 0}
            title="Merge identical units (1.0 -> 1.5 -> 2.0)"
            style={{ minHeight: isPhone ? 34 : 32, padding: isPhone ? '4px 9px' : '4px 10px', fontSize: isPhone ? 11.5 : 12 }}
          >
            <UpgradeIconSvg kind="star" size={14} />
            {(!isPhone || mergeableCount > 0) && <span>MERGE</span>}
            {mergeableCount > 0 && (
              <span
                style={{
                  background: 'var(--wl-ink)',
                  color: 'var(--wl-amber-hi)',
                  borderRadius: 999,
                  padding: '0 6px',
                  fontSize: 10.5,
                }}
              >
                {mergeableCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* RIGHT ISLAND: UPGRADES & START WAVE */}
      <div className="wl-island" style={{ gap: isPhone ? 5 : 7 }}>
        <div style={{ position: 'relative' }}>
          <button
            className="wl-btn wl-btn-amber"
            onClick={() => {
              soundEngine.play('ui_confirm');
              onOpenUpgrades();
            }}
            style={{ minHeight: isPhone ? 36 : 38, padding: isPhone ? '5px 10px' : '6px 12px', fontSize: isPhone ? 11.5 : 13 }}
          >
            <UpgradeIconSvg kind="castle" size={16} />
            <span>{isPhone ? 'UPG' : 'UPGRADES'}</span>
          </button>
          {affordableUpgradesCount > 0 && (
            <span className="wl-tab-badge" style={{ top: -7, right: -6 }}>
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
          style={{
            minHeight: isPhone ? 36 : 40,
            padding: isPhone ? '5px 12px' : '7px 16px',
            fontSize: isPhone ? 12.5 : 14.5,
          }}
        >
          {isPhone ? 'WAVE ▶' : 'START WAVE'}
        </button>
      </div>
    </div>
  );
});
