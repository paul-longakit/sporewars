import React, { useRef } from 'react';
import type { HudSnapshot } from '../game/types';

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
    <div className="bottom-bar" style={{ flexWrap: 'nowrap' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 115 }}>
        <span style={{ fontSize: 12, color: '#38bdf8', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <img src="./assets/icons/sword.png" alt="" width={14} height={14} /> {hud.aliveMushrooms}
        </span>
        <span style={{ fontSize: 12, color: '#f87171', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <img src="./assets/icons/boss.png" alt="" width={14} height={14} /> {hud.aliveBugs}
        </span>
      </div>

      {/* Interactive Minimap Radar */}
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
          height: 36,
          background: 'rgba(10, 14, 12, 0.92)',
          border: '1px solid rgba(255,255,255,0.2)',
          borderRadius: 999,
          overflow: 'hidden',
          cursor: 'grab',
          touchAction: 'none',
        }}
        title="Click or drag to pan across the battlefield"
      >
        {/* Castle marker */}
        <div
          style={{
            position: 'absolute',
            left: '4.5%',
            top: 4,
            bottom: 4,
            width: 3,
            background: '#94a3b8',
            borderRadius: 2,
          }}
        />

        {/* Unit & Bug dots */}
        {hud.radarDots.map((dot, idx) => {
          const size = dot.large ? 8 : 4;
          return (
            <div
              key={idx}
              style={{
                position: 'absolute',
                left: `${dot.xNorm * 100}%`,
                top: `${15 + dot.yNorm * 70}%`,
                width: size,
                height: size,
                borderRadius: '50%',
                transform: 'translate(-50%, -50%)',
                background: dot.team === 'mushroom' ? '#38bdf8' : '#ef4444',
                boxShadow: dot.large ? '0 0 6px #ef4444' : undefined,
              }}
            />
          );
        })}

        {/* Glowing Green Viewport Box */}
        <div
          style={{
            position: 'absolute',
            left: `${hud.viewportNorm.start * 100}%`,
            width: `${hud.viewportNorm.width * 100}%`,
            top: 2,
            bottom: 2,
            border: '2px solid #22c55e',
            borderRadius: 999,
            background: 'rgba(34, 197, 94, 0.14)',
            boxShadow: '0 0 10px rgba(34, 197, 94, 0.55)',
            pointerEvents: 'none',
          }}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          className={`hud-btn ${hud.autoFocus ? 'active' : ''}`}
          onClick={onToggleAutoFocus}
        >
          Auto-Focus: {hud.autoFocus ? 'ON' : 'OFF'}
        </button>
        <button className="hud-btn" onClick={onToggleSpeed} style={{ minWidth: 52 }}>
          {hud.gameSpeed}x
        </button>
      </div>
    </div>
  );
};
