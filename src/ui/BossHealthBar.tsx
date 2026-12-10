import React from 'react';
import { BeetleEmblemSvg } from './woodlandSvg';

interface BossHealthBarProps {
  boss: { name: string; hp: number; maxHp: number } | null;
  layoutMode?: 'phone' | 'compact' | 'desktop';
}

export const BossHealthBar: React.FC<BossHealthBarProps> = ({ boss, layoutMode = 'desktop' }) => {
  if (!boss) return null;
  const pct = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100));
  const isPhone = layoutMode === 'phone';

  return (
    <div
      style={{
        position: 'absolute',
        top: isPhone ? 46 : 62,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 19,
        pointerEvents: 'none',
        width: isPhone ? 'min(320px, 68vw)' : 'min(400px, 84vw)',
      }}
    >
      <div
        className="wl-sticker"
        style={{
          position: 'relative',
          background: 'linear-gradient(180deg, var(--wl-violet-hi), var(--wl-violet) 55%, var(--wl-violet-lo))',
          borderRadius: 14,
          padding: '6px 12px 8px 34px',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: -20,
            top: '50%',
            transform: 'translateY(-50%)',
            filter: 'drop-shadow(0 3px 6px rgba(20,14,11,0.45))',
          }}
        >
          <BeetleEmblemSvg size={44} />
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 4,
          }}
        >
          <span
            style={{
              fontFamily: 'var(--wl-font-display)',
              fontSize: 12,
              fontWeight: 800,
              color: 'var(--wl-amber-hi)',
              letterSpacing: 0.6,
              textTransform: 'uppercase',
            }}
          >
            {boss.name}
          </span>
          <span
            style={{
              fontFamily: 'var(--wl-font-mono)',
              fontSize: 12,
              fontWeight: 700,
              color: 'var(--wl-sticker)',
            }}
          >
            {boss.hp} / {boss.maxHp}
          </span>
        </div>

        <div
          style={{
            position: 'relative',
            height: 15,
            borderRadius: 999,
            background: 'var(--wl-ink)',
            padding: 2,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              borderRadius: 999,
              background: 'linear-gradient(180deg, var(--wl-crimson-hi), var(--wl-crimson-lo))',
              transition: 'width 0.12s ease',
              position: 'relative',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: 2,
                left: 4,
                right: 4,
                height: 3.5,
                borderRadius: 999,
                background: 'rgba(255, 196, 186, 0.45)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
