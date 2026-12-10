import React from 'react';
import type { HudSnapshot } from '../game/types';

interface ResultOverlayProps {
  hud: HudSnapshot;
  onReturnToPrep: () => void;
}

export const ResultOverlay: React.FC<ResultOverlayProps> = ({ hud, onReturnToPrep }) => {
  if (hud.phase !== 'victory' && hud.phase !== 'defeat') return null;
  const isVictory = hud.phase === 'victory';

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ width: 'min(420px, 92vw)', padding: 22, textAlign: 'center', gap: 14 }}>
        <div
          style={{
            fontSize: 24,
            fontWeight: 800,
            color: isVictory ? '#4ade80' : '#f87171',
          }}
        >
          {isVictory ? 'Victory!' : 'Fortress Breached'}
        </div>
        <div style={{ fontSize: 13, color: '#cbd5e1' }}>
          {isVictory
            ? 'All bug waves eliminated. Surviving mushrooms returned to your courtyard.'
            : 'You kept all earned Spirits & Coins. Rebuild and push back!'}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 8,
            background: 'rgba(255,255,255,0.05)',
            padding: 12,
            borderRadius: 12,
            fontSize: 13,
          }}
        >
          <div>Bugs Defeated</div>
          <div style={{ fontWeight: 700 }}>{hud.bugsKilledThisRun}</div>
          <div>Spirits Refunded</div>
          <div style={{ fontWeight: 700, color: '#38bdf8' }}>+{hud.spiritsRefundedThisRun}</div>
          <div>Coins Earned</div>
          <div style={{ fontWeight: 700, color: '#facc15' }}>+{hud.coinsEarnedThisRun}</div>
          <div>Survivors Returned</div>
          <div style={{ fontWeight: 700, color: '#4ade80' }}>{hud.survivorsReturned}</div>
        </div>

        <button className="hud-btn cta" onClick={onReturnToPrep} style={{ width: '100%' }}>
          Return to Castle Prep
        </button>
      </div>
    </div>
  );
};
