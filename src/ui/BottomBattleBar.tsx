import React, { useRef } from 'react';
import { soundEngine } from '../game/audio';
import type { HudSnapshot } from '../game/types';
import type { LayoutMode } from '../helpers/platform';
import { BeetleEmblemSvg, CastleEmblemSvg } from './woodlandSvg';

interface BottomBattleBarProps {
  hud: HudSnapshot;
  layoutMode: LayoutMode;
  onRadarSeek: (normX: number) => void;
  onToggleAutoFocus: () => void;
}

export const BottomBattleBar: React.FC<BottomBattleBarProps> = React.memo(({
  hud,
  layoutMode,
  onRadarSeek,
  onToggleAutoFocus,
}) => {
  const isPhone = layoutMode === 'phone';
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
    <div className="hud-bottom-dock is-centered">
      <div className="wl-island" style={{ gap: isPhone ? 6 : 8, padding: isPhone ? '4px 7px' : '5px 9px' }}>
        {/* Compact Battlefield Minimap Radar */}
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
            width: isPhone ? 'min(420px, 58vw)' : 'min(520px, 54vw)',
            height: isPhone ? 28 : 34,
            background: 'linear-gradient(180deg, #2D2622, #3B312B 50%, #251F1B)',
            border: '2px solid var(--wl-ink)',
            borderRadius: 999,
            overflow: 'hidden',
            cursor: 'grab',
            touchAction: 'none',
            boxShadow: 'inset 0 2px 5px rgba(0, 0, 0, 0.55)',
          }}
          title="Click or drag to pan across the battlefield"
        >
          <div
            style={{
              position: 'absolute',
              left: 26,
              right: 26,
              top: 7,
              bottom: 7,
              borderRadius: 5,
              background: 'linear-gradient(180deg, rgba(120, 91, 62, 0.42), rgba(89, 66, 44, 0.42))',
              pointerEvents: 'none',
            }}
          />

          {[25, 50, 75].map((pct) => (
            <div
              key={pct}
              style={{
                position: 'absolute',
                left: `${pct}%`,
                top: 4,
                bottom: 4,
                borderLeft: '1px dashed rgba(250, 246, 238, 0.16)',
                pointerEvents: 'none',
              }}
            />
          ))}

          <div
            style={{
              position: 'absolute',
              left: 3,
              top: '50%',
              transform: 'translateY(-50%)',
              pointerEvents: 'none',
              zIndex: 2,
            }}
          >
            <CastleEmblemSvg size={isPhone ? 22 : 26} />
          </div>

          <div
            style={{
              position: 'absolute',
              right: 3,
              top: '50%',
              transform: 'translateY(-50%)',
              pointerEvents: 'none',
              zIndex: 2,
            }}
          >
            <BeetleEmblemSvg size={isPhone ? 20 : 24} />
          </div>

          {hud.radarDots.map((dot, idx) => {
            const isBoss = dot.large && dot.team === 'bug';
            const size = dot.large ? 8 : 4.5;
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
                  border: isBoss ? '1.5px solid #FAF6EE' : '1px solid #231A15',
                  animation: isBoss ? 'wl-boss-pulse 1.2s infinite' : undefined,
                  zIndex: isBoss ? 3 : 1,
                  pointerEvents: 'none',
                }}
              />
            );
          })}

          <div
            style={{
              position: 'absolute',
              left: `${hud.viewportNorm.start * 100}%`,
              width: `${hud.viewportNorm.width * 100}%`,
              top: 2,
              bottom: 2,
              border: '2.5px solid #F4C158',
              borderRadius: 8,
              background: 'rgba(229, 169, 60, 0.16)',
              pointerEvents: 'none',
              zIndex: 4,
            }}
          />
        </div>

        <button
          className={`wl-btn ${hud.autoFocus ? 'wl-btn-emerald' : 'wl-btn-parchment'}`}
          style={{
            minHeight: isPhone ? 28 : 32,
            padding: isPhone ? '3px 8px' : '4px 10px',
            fontSize: isPhone ? 10.5 : 11.5,
          }}
          onClick={() => {
            soundEngine.play('ui_confirm');
            onToggleAutoFocus();
          }}
        >
          {isPhone ? (hud.autoFocus ? 'AUTO' : 'MANUAL') : `AUTO-FOCUS: ${hud.autoFocus ? 'ON' : 'OFF'}`}
        </button>
      </div>
    </div>
  );
});
