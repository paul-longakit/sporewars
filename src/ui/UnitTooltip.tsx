import React from 'react';
import { UNIT_STATS } from '../game/config';
import type { UnitKind } from '../game/types';

interface UnitTooltipProps {
  kind: UnitKind;
  align?: 'left' | 'center';
  mode?: 'hover' | 'popover';
}

const ROLE_BADGE: Record<UnitKind, { label: string; color: string }> = {
  swordsman: { label: 'MELEE FRONTLINE', color: '#D94B38' },
  archer: { label: 'RANGED SNIPER', color: '#4F8C46' },
  knight: { label: 'ARMOR PIERCE', color: '#7E4EA8' },
};

export const UnitTooltip: React.FC<UnitTooltipProps> = ({
  kind,
  align = 'center',
  mode = 'hover',
}) => {
  const stat = UNIT_STATS[kind];
  const badge = ROLE_BADGE[kind];

  const hpPct = Math.min(100, (stat.hp / 380) * 100);
  const dmgPct = Math.min(100, (stat.dmg / 70) * 100);
  const rngPct = Math.min(100, (stat.range / 230) * 100);
  const spdPct = Math.min(100, (stat.speed / 85) * 100);

  const isPopover = mode === 'popover';

  return (
    <div
      className="wl-sticker"
      style={{
        position: isPopover ? 'fixed' : 'absolute',
        bottom: isPopover ? 'max(72px, calc(var(--sa-bottom) + 64px))' : 'calc(100% + 12px)',
        left: isPopover ? '50%' : align === 'left' ? 0 : '50%',
        transform: isPopover || align !== 'left' ? 'translateX(-50%)' : 'none',
        width: 230,
        borderRadius: 14,
        background: 'linear-gradient(180deg, var(--wl-timber-dark-hi), var(--wl-timber-dark-lo))',
        padding: '10px 12px',
        zIndex: 35,
        pointerEvents: 'none',
        textAlign: 'left',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <span
          style={{
            fontFamily: 'var(--wl-font-display)',
            fontSize: 14.5,
            fontWeight: 800,
            color: 'var(--wl-amber-hi)',
            textTransform: 'uppercase',
          }}
        >
          {stat.label}
        </span>
        <span
          style={{
            background: 'linear-gradient(180deg, var(--wl-amber-hi), var(--wl-amber-lo))',
            border: '1.8px solid var(--wl-ink)',
            borderRadius: 999,
            padding: '1px 8px',
            fontFamily: 'var(--wl-font-display)',
            fontSize: 11.5,
            fontWeight: 800,
            color: 'var(--wl-ink)',
          }}
        >
          {stat.cost}
        </span>
      </div>

      <div style={{ fontSize: 11.5, color: '#D8CCB8', marginTop: 3, lineHeight: 1.3 }}>
        {stat.shortDesc}
      </div>

      <div style={{ height: 1.5, background: '#6B4D3A', margin: '8px 0' }} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        <StatBar label="HP" value={stat.hp} pct={hpPct} fill="linear-gradient(90deg, #68AD5D, #4F8C46)" />
        <StatBar label="DMG" value={stat.dmg} pct={dmgPct} fill="linear-gradient(90deg, #EC624E, #D94B38)" />
        <StatBar label="RNG" value={stat.range} pct={rngPct} fill="linear-gradient(90deg, #9B6AC4, #7E4EA8)" />
        <StatBar label="SPD" value={stat.speed} pct={spdPct} fill="linear-gradient(90deg, #F4C158, #E5A93C)" />
      </div>

      <div
        style={{
          display: 'inline-block',
          marginTop: 8,
          padding: '2px 9px',
          borderRadius: 999,
          background: badge.color,
          border: '1.5px solid var(--wl-ink)',
          fontFamily: 'var(--wl-font-display)',
          fontSize: 10,
          fontWeight: 800,
          color: 'var(--wl-sticker)',
        }}
      >
        {badge.label}
      </div>
    </div>
  );
};

const StatBar: React.FC<{
  label: string;
  value: number;
  pct: number;
  fill: string;
}> = ({ label, value, pct, fill }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
    <span
      style={{
        width: 28,
        fontFamily: 'var(--wl-font-mono)',
        fontSize: 10.5,
        fontWeight: 700,
        color: 'var(--wl-sticker)',
      }}
    >
      {label}
    </span>
    <div
      style={{
        flex: 1,
        height: 9,
        borderRadius: 999,
        background: 'var(--wl-ink)',
        padding: 1.5,
        overflow: 'hidden',
      }}
    >
      <div style={{ width: `${pct}%`, height: '100%', borderRadius: 999, background: fill }} />
    </div>
    <span
      style={{
        width: 26,
        textAlign: 'right',
        fontFamily: 'var(--wl-font-mono)',
        fontSize: 10.5,
        fontWeight: 700,
        color: '#D8CCB8',
      }}
    >
      {value}
    </span>
  </div>
);
