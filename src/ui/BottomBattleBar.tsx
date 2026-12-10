import React, { useRef } from 'react';
import { soundEngine } from '../game/audio';
import type { HudSnapshot } from '../game/types';
import { BeetleEmblemSvg, CastleEmblemSvg, MushroomCapIconSvg } from './woodlandSvg';

interface BottomBattleBarProps {
  hud: HudSnapshot;
  onRadarSeek: (normX: number) => void;
  onToggleAutoFocus: () => void;
  onToggleSpeed: () => void;
}

export const BottomBattleBar: React.FC<BottomBattleBarProps> = ({
  hud,
  onRadarSeek,
  onToggleAutoFocus,
  onToggleSpeed,
}) => {
  const radarRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const handlePointer = (clientX: number) => {
    const el = radarRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const normX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onRadarSeek(normX);
  };

  return (
    <div className="bottom-bar" style={{ flexWrap: 'nowrap', padding: '8px 14px' }}>
      {/* Squad vs Swarm Counters */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 112 }}>
        <div className="wl-pill" style={{ padding: '3px 9px 3px 5px', fontSize: 13 }} title="Alive Mushrooms">
          <MushroomCapIconSvg size={18} />
          <span>{hud.aliveMushrooms}</span>
        </div>
        <div className="wl-pill" style={{ padding: '3px 9px 3px 5px', fontSize: 13 }} title="Alive Bugs">
          <BeetleEmblemSvg size={18} />
          <span style={{ color: 'var(--wl-crimson-lo)' }}>{hud.aliveBugs}</span>
        </div>
      </div>

      {/* Upgraded Battlefield Minimap Radar (#hud-minimap) */}
      <div
        ref={radarRef}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          handlePointer(e.clientX);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) handlePointer(e.clientX);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        style={{
          position: 'relative',
          flex: 1,
          height: 44,
          background: 'linear-gradient(180deg, #2D2622, #3B312B 50%, #251F1B)',
          border: '2.5px solid var(--wl-ink)',
          borderRadius: 999,
          overflow: 'hidden',
          cursor: 'grab',
          touchAction: 'none',
          boxShadow: 'inset 0 2px 6px rgba(0, 0, 0, 0.55)',
        }}
        title="Click or drag to pan across the battlefield"
      >
        {/* Subtle Dirt Lane Strip */}
        <div
          style={{
            position: 'absolute',
            left: 34,
            right: 34,
            top: 10,
            bottom: 10,
            borderRadius: 6,
            background: 'linear-gradient(180deg, rgba(120, 91, 62, 0.42), rgba(89, 66, 44, 0.42))',
            pointerEvents: 'none',
          }}
        />

        {/* Dashed Quarter Distance Markers */}
        {[25, 50, 75].map((pct) => (
          <div
            key={pct}
            style={{
              position: 'absolute',
              left: `${pct}%`,
              top: 5,
              bottom: 5,
              borderLeft: '1.5px dashed rgba(250, 246, 238, 0.16)',
              pointerEvents: 'none',
            }}
          />
        ))}

        {/* Left Endcap: Stone Castle Marker */}
        <div
          style={{
            position: 'absolute',
            left: 4,
            top: '50%',
            transform: 'translateY(-50%)',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        >
          <CastleEmblemSvg size={32} />
        </div>

        {/* Right Endcap: Swarm Lair Marker */}
        <div
          style={{
            position: 'absolute',
            right: 4,
            top: '50%',
            transform: 'translateY(-50%)',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        >
          <BeetleEmblemSvg size={30} />
        </div>

        {/* Unit & Bug Blips */}
        {hud.radarDots.map((dot, idx) => {
          const isBoss = dot.large && dot.team === 'bug';
          const size = dot.large ? 9 : 5;
          return (
            <div
              key={idx}
              style={{
                position: 'absolute',
                left: `${dot.xNorm * 100}%`,
                top: `${18 + dot.yNorm * 64}%`,
                width: size,
                height: size,
                borderRadius: '50%',
                transform: 'translate(-50%, -50%)',
                background:
                  dot.team === 'mushroom'
                    ? '#73C966'
                    : isBoss
                    ? '#EC624E'
                    : '#B37EE0',
                border: isBoss ? '1.8px solid #FAF6EE' : '1.2px solid #231A15',
                animation: isBoss ? 'wl-boss-pulse 1.2s infinite' : undefined,
                zIndex: isBoss ? 3 : 1,
                pointerEvents: 'none',
              }}
            />
          );
        })}

        {/* Warm Spore Amber Camera Viewport Frame */}
        <div
          style={{
            position: 'absolute',
            left: `${hud.viewportNorm.start * 100}%`,
            width: `${hud.viewportNorm.width * 100}%`,
            top: 2,
            bottom: 2,
            border: '3px solid #F4C158',
            borderRadius: 10,
            background: 'rgba(229, 169, 60, 0.16)',
            boxShadow: '0 0 0 1px rgba(250, 246, 238, 0.65), 0 0 10px rgba(229, 169, 60, 0.5)',
            pointerEvents: 'none',
            zIndex: 4,
          }}
        />
      </div>

      {/* Camera Auto-Focus & Speed */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          className={`wl-btn ${hud.autoFocus ? 'wl-btn-emerald' : 'wl-btn-parchment'}`}
          style={{ minHeight: 36, padding: '6px 12px', fontSize: 12.5 }}
          onClick={() => {
            soundEngine.play('ui_confirm');
            onToggleAutoFocus();
          }}
        >
          AUTO-FOCUS: {hud.autoFocus ? 'ON' : 'OFF'}
        </button>

        <button
          className={`wl-btn ${hud.gameSpeed === 2 ? 'wl-btn-amber' : 'wl-btn-parchment'}`}
          style={{ minHeight: 36, minWidth: 52, padding: '6px 10px', fontSize: 13 }}
          onClick={() => {
            soundEngine.play('ui_confirm');
            onToggleSpeed();
          }}
        >
          {hud.gameSpeed}X
        </button>
      </div>
    </div>
  );
};
