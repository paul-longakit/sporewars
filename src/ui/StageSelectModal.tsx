import React, { useState } from 'react';
import { soundEngine } from '../game/audio';
import { LEVELS } from '../game/levels';
import {
  BeetleEmblemSvg,
  CoinIconSvg,
  RibbonHeaderSvg,
  UtilityIconSvg,
} from './woodlandSvg';

interface StageSelectModalProps {
  currentLevel: number;
  highestLevelCleared: number;
  onSelectLevel: (level: number) => void;
  onClose: () => void;
}

export const StageSelectModal: React.FC<StageSelectModalProps> = ({
  currentLevel,
  highestLevelCleared,
  onSelectLevel,
  onClose,
}) => {
  const maxUnlocked = Math.min(LEVELS.length, highestLevelCleared + 1);
  const [picked, setPicked] = useState<number>(Math.min(currentLevel, maxUnlocked));
  const selectedDef = LEVELS.find((l) => l.level === picked) ?? LEVELS[0];

  const enemySummary = Array.from(
    new Set(selectedDef.subWaves.flatMap((w) => w.groups.map((g) => g.kind)))
  );

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 50 }}
      onClick={() => {
        soundEngine.play('ui_back');
        onClose();
      }}
    >
      <div
        className="wl-modal-frame"
        style={{ width: 'min(620px, 95vw)', marginTop: 18 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wl-rivet" style={{ top: 10, left: 10 }} />
        <div className="wl-rivet" style={{ top: 10, right: 10 }} />
        <div className="wl-rivet" style={{ bottom: 10, left: 10 }} />
        <div className="wl-rivet" style={{ bottom: 10, right: 10 }} />

        <div
          style={{
            position: 'absolute',
            top: -26,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 2,
          }}
        >
          <RibbonHeaderSvg title="WORLD MAP — STAGES" tone="crimson" width={320} height={46} />
        </div>

        <button
          className="wl-close-btn"
          aria-label="Close"
          onClick={() => {
            soundEngine.play('ui_back');
            onClose();
          }}
        >
          <UtilityIconSvg kind="close" size={18} />
        </button>

        <div className="wl-modal-body wl-scroll" style={{ padding: '24px 18px 16px', gap: 12, overflowY: 'auto' }}>
          {/* Winding 5-Stage Node Path (#prop-map-nodes) */}
          <div
            style={{
              position: 'relative',
              background: 'var(--wl-parchment-inset)',
              border: '2px solid var(--wl-parchment-border)',
              borderRadius: 16,
              padding: '20px 16px',
            }}
          >
            <svg
              viewBox="0 0 500 64"
              preserveAspectRatio="none"
              style={{
                position: 'absolute',
                left: 36,
                right: 36,
                top: '50%',
                transform: 'translateY(-50%)',
                width: 'calc(100% - 72px)',
                height: 46,
                pointerEvents: 'none',
              }}
              aria-hidden="true"
            >
              <path
                d="M 10 32 Q 70 6, 130 32 T 250 32 T 370 32 T 490 32"
                fill="none"
                stroke="#A68B60"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray="10 8"
              />
            </svg>

            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                zIndex: 1,
              }}
            >
              {LEVELS.map((lvl) => {
                const isCompleted = lvl.level <= highestLevelCleared;
                const isUnlocked = lvl.level <= maxUnlocked;
                const isSelected = lvl.level === picked;
                const isBoss = lvl.level === 5;

                let bg = 'linear-gradient(180deg, var(--wl-stone-hi), var(--wl-stone-lo))';
                if (isSelected) {
                  bg = 'linear-gradient(180deg, var(--wl-amber-hi), var(--wl-amber-lo))';
                } else if (isCompleted) {
                  bg = 'linear-gradient(180deg, var(--wl-emerald-hi), var(--wl-emerald-lo))';
                } else if (isBoss && isUnlocked) {
                  bg = 'linear-gradient(180deg, var(--wl-crimson-hi), var(--wl-crimson-lo))';
                } else if (isUnlocked) {
                  bg = 'linear-gradient(180deg, var(--wl-parchment-hi), var(--wl-parchment-lo))';
                }

                return (
                  <button
                    key={lvl.level}
                    disabled={!isUnlocked}
                    onClick={() => {
                      soundEngine.play('ui_confirm');
                      setPicked(lvl.level);
                    }}
                    style={{
                      width: isSelected ? 58 : 50,
                      height: isSelected ? 58 : 50,
                      borderRadius: '50%',
                      background: bg,
                      border: '3px solid var(--wl-ink)',
                      boxShadow: isSelected
                        ? '0 0 0 3px var(--wl-sticker), 0 0 16px rgba(229,169,60,0.85)'
                        : '0 0 0 2.5px var(--wl-sticker), 0 4px 8px rgba(20,14,11,0.35)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: isUnlocked ? 'pointer' : 'not-allowed',
                      fontFamily: 'var(--wl-font-display)',
                      fontSize: 20,
                      fontWeight: 800,
                      color: isSelected ? 'var(--wl-ink)' : 'var(--wl-sticker)',
                      transition: 'transform 0.12s ease',
                    }}
                    title={isUnlocked ? `Stage ${lvl.level}: ${lvl.name}` : `Clear Stage ${lvl.level - 1} to unlock`}
                  >
                    {!isUnlocked ? (
                      <UtilityIconSvg kind="lock" size={20} />
                    ) : isBoss && !isCompleted ? (
                      <BeetleEmblemSvg size={34} />
                    ) : isCompleted && !isSelected ? (
                      <UtilityIconSvg kind="check" size={22} />
                    ) : (
                      lvl.level
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Stage Dossier */}
          <div
            style={{
              background: 'var(--wl-parchment-inset)',
              border: '2px solid var(--wl-parchment-border)',
              borderRadius: 14,
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <div style={{ fontFamily: 'var(--wl-font-display)', fontSize: 18, fontWeight: 800 }}>
                  STAGE {selectedDef.level}: {selectedDef.name.toUpperCase()}
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--wl-timber-lo)', marginTop: 2 }}>
                  {selectedDef.subtitle}
                </div>
              </div>
              <div className="wl-pill" title="Stage Clear Bonus">
                <CoinIconSvg size={20} />
                <span>+{selectedDef.clearBonusCoins}</span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--wl-timber-lo)' }}>
                SCOUTED SWARM:
              </span>
              {enemySummary.map((kind) => (
                <span
                  key={kind}
                  style={{
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: kind === 'spiky_boss' ? 'var(--wl-crimson)' : 'var(--wl-violet)',
                    border: '2px solid var(--wl-ink)',
                    color: 'var(--wl-sticker)',
                    fontFamily: 'var(--wl-font-display)',
                    fontSize: 11,
                    fontWeight: 800,
                    textTransform: 'uppercase',
                  }}
                >
                  {kind === 'spiky_boss' ? 'Spiky Boss' : kind}
                </span>
              ))}
              <span
                style={{
                  marginLeft: 'auto',
                  fontFamily: 'var(--wl-font-mono)',
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--wl-timber-lo)',
                }}
              >
                {selectedDef.subWaves.length} WAVES
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              className="wl-btn wl-btn-parchment"
              style={{ flex: 0.7 }}
              onClick={() => {
                soundEngine.play('ui_back');
                onClose();
              }}
            >
              BACK
            </button>
            <button
              className="wl-btn wl-btn-emerald"
              style={{ flex: 1.5, fontSize: 16 }}
              onClick={() => {
                soundEngine.play('ui_confirm');
                onSelectLevel(selectedDef.level);
              }}
            >
              MARCH TO STAGE {selectedDef.level}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
