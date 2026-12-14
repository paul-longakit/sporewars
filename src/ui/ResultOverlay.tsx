import React from 'react';
import { soundEngine } from '../game/audio';
import type { HudSnapshot } from '../game/types';
import { BeetleEmblemSvg, MasteryStarSvg, RibbonHeaderSvg } from './woodlandSvg';

interface ResultOverlayProps {
  hud: HudSnapshot;
  onReturnToPrep: () => void;
  onReturnToMap: () => void;
  onReplayStage: () => void;
  onQuitToMenu: () => void;
}

function getDefeatTip(level: number): string {
  switch (level) {
    case 1:
      return 'TIP: Place Swordsmen in front and Archers behind to 1-hit Swarmers!';
    case 2:
      return 'TIP: Tank Beetles block Swordsmen — deploy Knights to pierce their armor!';
    case 3:
      return 'TIP: Spread melee units out and use Archers to snipe Acid Beetles!';
    case 4:
      return 'TIP: Unlock a second Batch & Wall Archers in Upgrades before Wave 4!';
    default:
      return 'TIP: Combine Knights, Archers, and Tower Mages to bring down Spiky Boss!';
  }
}

export const ResultOverlay: React.FC<ResultOverlayProps> = ({
  hud,
  onReturnToPrep,
  onReturnToMap,
  onReplayStage,
}) => {
  if (hud.phase !== 'victory' && hud.phase !== 'defeat') return null;
  const isVictory = hud.phase === 'victory';

  const integrityPct = Math.max(
    0,
    Math.min(100, Math.round((hud.fortressHp / Math.max(1, hud.fortressMaxHp)) * 100))
  );
  const stars = isVictory ? (integrityPct >= 85 ? 3 : integrityPct >= 50 ? 2 : 1) : 0;

  return (
    <div className="modal-backdrop">
      <div
        className={`wl-modal-frame ${isVictory ? '' : 'is-stone'}`}
        style={{ width: 'min(474px, 94vw)', marginTop: 20 }}
      >
        <div className={`wl-rivet ${isVictory ? '' : 'is-stone'}`} style={{ top: 10, left: 10 }} />
        <div className={`wl-rivet ${isVictory ? '' : 'is-stone'}`} style={{ top: 10, right: 10 }} />
        <div className={`wl-rivet ${isVictory ? '' : 'is-stone'}`} style={{ bottom: 10, left: 10 }} />
        <div className={`wl-rivet ${isVictory ? '' : 'is-stone'}`} style={{ bottom: 10, right: 10 }} />

        <div
          style={{
            position: 'absolute',
            top: -26,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 2,
          }}
        >
          <RibbonHeaderSvg
            title={isVictory ? 'STAGE VICTORY!' : 'CASTLE FALLEN'}
            tone={isVictory ? 'emerald' : 'crimson'}
            width={340}
            height={50}
          />
        </div>

        <div
          className="wl-modal-body wl-scroll"
          style={{ padding: '26px 18px 16px', alignItems: 'center', textAlign: 'center', gap: 11, overflowY: 'auto' }}
        >
          {isVictory ? (
            /* 3 Mastery Stars Row (#prop-star-row) */
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 12 }}>
              <MasteryStarSvg filled={stars >= 1} size={44} />
              <div style={{ marginBottom: 6 }}>
                <MasteryStarSvg filled={stars >= 2} size={56} />
              </div>
              <MasteryStarSvg filled={stars >= 3} size={44} />
            </div>
          ) : (
            <BeetleEmblemSvg size={64} />
          )}

          {/* Recessed Stat Ledger */}
          <div
            style={{
              width: '100%',
              background: 'var(--wl-parchment-inset)',
              border: '2px solid var(--wl-parchment-border)',
              borderRadius: 14,
              padding: '10px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <LedgerRow label="BUGS DEFEATED" value={`${hud.bugsKilledThisRun}`} />
            <div style={{ height: 1.5, background: '#C5A97C' }} />
            <LedgerRow
              label="CASTLE INTEGRITY"
              value={`${integrityPct}%`}
              valueColor={isVictory ? 'var(--wl-emerald-lo)' : 'var(--wl-crimson-lo)'}
            />
            <div style={{ height: 1.5, background: '#C5A97C' }} />
            <LedgerRow
              label="SPIRITS REFUNDED"
              value={`+${hud.spiritsRefundedThisRun} S`}
              valueColor="#0369a1"
            />
            <div style={{ height: 1.5, background: '#C5A97C' }} />
            <LedgerRow
              label="COINS EARNED"
              value={`+${hud.coinsEarnedThisRun} C`}
              valueColor="var(--wl-amber-lo)"
            />
            {isVictory && (
              <>
                <div style={{ height: 1.5, background: '#C5A97C' }} />
                <LedgerRow
                  label="SURVIVORS RETURNED"
                  value={`${hud.survivorsReturned}`}
                  valueColor="var(--wl-emerald-lo)"
                />
              </>
            )}
          </div>

          {!isVictory && (
            <div
              style={{
                width: '100%',
                background: '#3B291E',
                border: '2px solid var(--wl-ink)',
                borderRadius: 12,
                padding: '9px 12px',
                fontSize: 12.5,
                fontWeight: 700,
                color: 'var(--wl-amber-hi)',
              }}
            >
              {getDefeatTip(hud.level)}
            </div>
          )}

          {/* Dual Action Footer */}
          <div style={{ width: '100%', display: 'flex', gap: 12 }}>
            {isVictory ? (
              <>
                <button
                  className="wl-btn wl-btn-parchment"
                  style={{ flex: 1 }}
                  onClick={() => {
                    soundEngine.play('ui_confirm');
                    onReplayStage();
                  }}
                >
                  REPLAY
                </button>
                <button
                  className="wl-btn wl-btn-emerald"
                  style={{ flex: 1.2 }}
                  onClick={() => {
                    soundEngine.play('ui_confirm');
                    onReturnToMap();
                  }}
                >
                  RETURN TO MAP
                </button>
              </>
            ) : (
              <>
                <button
                  className="wl-btn wl-btn-parchment"
                  style={{ flex: 1 }}
                  onClick={() => {
                    soundEngine.play('ui_back');
                    onReturnToMap();
                  }}
                >
                  RETURN TO MAP
                </button>
                <button
                  className="wl-btn wl-btn-crimson"
                  style={{ flex: 1.2 }}
                  onClick={() => {
                    soundEngine.play('ui_confirm');
                    onReturnToPrep();
                  }}
                >
                  RETRY PREP
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const LedgerRow: React.FC<{
  label: string;
  value: string;
  valueColor?: string;
}> = ({ label, value, valueColor = 'var(--wl-ink)' }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--wl-timber-lo)' }}>{label}</span>
    <span
      style={{
        fontFamily: 'var(--wl-font-display)',
        fontSize: 15.5,
        fontWeight: 800,
        color: valueColor,
      }}
    >
      {value}
    </span>
  </div>
);
