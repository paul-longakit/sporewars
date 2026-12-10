import React from 'react';
import { soundEngine } from '../game/audio';
import { getLevelDef } from '../game/levels';
import type { HudSnapshot } from '../game/types';
import type { LayoutMode } from '../helpers/platform';
import {
  CoinIconSvg,
  CommanderMorelPortraitSvg,
  MushroomDividerSvg,
  RibbonHeaderSvg,
  SpiritIconSvg,
  UtilityIconSvg,
} from './woodlandSvg';

interface MainMenuProps {
  hud: HudSnapshot;
  layoutMode?: LayoutMode;
  onPlay: () => void;
  onOpenStageSelect: () => void;
  onOpenSettings: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  hud,
  layoutMode = 'desktop',
  onPlay,
  onOpenStageSelect,
  onOpenSettings,
}) => {
  const levelDef = getLevelDef(hud.level);
  const isPhone = layoutMode === 'phone';

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 35,
        background: 'radial-gradient(circle at 50% 42%, rgba(25, 34, 24, 0.34), rgba(14, 18, 14, 0.72))',
        backdropFilter: 'blur(2px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="wl-modal-frame"
        style={{ width: isPhone ? 'min(440px, 92vw)' : 'min(450px, 94vw)', marginTop: isPhone ? 12 : 18 }}
      >
        <div className="wl-rivet" style={{ top: 10, left: 10 }} />
        <div className="wl-rivet" style={{ top: 10, right: 10 }} />
        <div className="wl-rivet" style={{ bottom: 10, left: 10 }} />
        <div className="wl-rivet" style={{ bottom: 10, right: 10 }} />

        {/* Overlapping Commander Morel Medallion & Title Ribbon */}
        <div
          style={{
            position: 'absolute',
            top: isPhone ? -24 : -38,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            zIndex: 3,
          }}
        >
          <div style={{ filter: 'drop-shadow(0 5px 8px rgba(20,14,11,0.45))' }}>
            <CommanderMorelPortraitSvg size={isPhone ? 46 : 68} />
          </div>
          <div style={{ marginTop: isPhone ? -8 : -11 }}>
            <RibbonHeaderSvg
              title="SPOREWARS"
              tone="crimson"
              width={isPhone ? 230 : 295}
              height={isPhone ? 36 : 44}
            />
          </div>
        </div>

        <div
          className="wl-modal-body"
          style={{
            padding: isPhone ? '42px 16px 12px' : '62px 24px 20px',
            alignItems: 'center',
            textAlign: 'center',
            gap: isPhone ? 7 : 10,
          }}
        >
          <div
            style={{
              fontFamily: 'var(--wl-font-display)',
              fontSize: 13.5,
              fontWeight: 800,
              letterSpacing: 1,
              color: 'var(--wl-timber-lo)',
              textTransform: 'uppercase',
            }}
          >
            Defend the Mushroom Castle
          </div>

          <MushroomDividerSvg width={340} />

          {/* Current Stage Badge */}
          <div
            style={{
              width: '100%',
              background: 'var(--wl-parchment-inset)',
              border: '2px solid var(--wl-parchment-border)',
              borderRadius: 12,
              padding: '9px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontFamily: 'var(--wl-font-display)', fontSize: 13, color: 'var(--wl-timber-lo)' }}>
                CURRENT CAMPAIGN
              </div>
              <div style={{ fontFamily: 'var(--wl-font-display)', fontSize: 16, fontWeight: 800 }}>
                Stage {hud.level}: {levelDef.name}
              </div>
            </div>
            <span
              style={{
                background: 'var(--wl-ink)',
                color: 'var(--wl-amber-hi)',
                borderRadius: 999,
                padding: '4px 10px',
                fontFamily: 'var(--wl-font-mono)',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {hud.highestLevelCleared}/5 CLEARED
            </span>
          </div>

          {/* Primary Menu Buttons (#hud-buttons) */}
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
            <button
              className="wl-btn wl-btn-emerald"
              style={{ width: '100%', minHeight: 50, fontSize: 18 }}
              onClick={() => {
                soundEngine.play('ui_confirm');
                onPlay();
              }}
            >
              {hud.highestLevelCleared > 0 || hud.coins > 40 ? 'CONTINUE CAMPAIGN' : 'PLAY STAGE 1'}
            </button>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="wl-btn wl-btn-amber"
                style={{ flex: 1, minHeight: 44, fontSize: 14.5 }}
                onClick={() => {
                  soundEngine.play('ui_confirm');
                  onOpenStageSelect();
                }}
              >
                SELECT STAGE
              </button>

              <button
                className="wl-btn wl-btn-parchment"
                style={{ flex: 1, minHeight: 44, fontSize: 14.5 }}
                onClick={() => {
                  soundEngine.play('ui_confirm');
                  onOpenSettings();
                }}
              >
                <UtilityIconSvg kind="settings" size={17} />
                SETTINGS
              </button>
            </div>
          </div>

          {/* Economy Footer Strip */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 14,
              marginTop: 4,
              flexWrap: 'wrap',
            }}
          >
            <div className="wl-pill">
              <SpiritIconSvg size={20} />
              <span>{hud.spirits} Spirits</span>
            </div>
            <div className="wl-pill">
              <CoinIconSvg size={20} />
              <span>{hud.coins} Coins</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
