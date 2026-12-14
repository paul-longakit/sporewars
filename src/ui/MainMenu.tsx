import React, { useState } from 'react';
import { soundEngine } from '../game/audio';
import type { LayoutMode } from '../helpers/platform';
import {
  CommanderMorelPortraitSvg,
  RibbonHeaderSvg,
  UtilityIconSvg,
} from './woodlandSvg';

interface MainMenuProps {
  layoutMode?: LayoutMode;
  onPlay: () => void;
  onOpenSettings: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  layoutMode = 'desktop',
  onPlay,
  onOpenSettings,
}) => {
  const [creditsOpen, setCreditsOpen] = useState(false);
  const isPhone = layoutMode === 'phone';

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 35,
        background:
          'linear-gradient(180deg, rgba(12, 18, 12, 0.42) 0%, rgba(12, 18, 12, 0.12) 48%, rgba(12, 18, 12, 0.52) 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: isPhone ? '18px 16px 22px' : '32px 24px 40px',
        pointerEvents: 'auto',
      }}
    >
      {/* Title Banner floating cleanly over live Constant Warfare */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          filter: 'drop-shadow(0 8px 16px rgba(0, 0, 0, 0.55))',
        }}
      >
        <CommanderMorelPortraitSvg size={isPhone ? 52 : 74} />
        <div style={{ marginTop: isPhone ? -8 : -10 }}>
          <RibbonHeaderSvg
            title="SPOREWARS"
            tone="crimson"
            width={isPhone ? 250 : 340}
            height={isPhone ? 40 : 52}
          />
        </div>
        <div
          style={{
            marginTop: 6,
            background: 'rgba(18, 14, 11, 0.72)',
            border: '1.5px solid rgba(250, 204, 21, 0.45)',
            borderRadius: 999,
            padding: '4px 14px',
            fontFamily: 'var(--wl-font-display)',
            fontSize: isPhone ? 11 : 13,
            fontWeight: 800,
            letterSpacing: 1.2,
            color: '#fef3c7',
            textTransform: 'uppercase',
          }}
        >
          Constant Warfare
        </div>
      </div>

      {/* Simple 3-Button Menu: Play, Settings, Credits */}
      <div
        style={{
          width: isPhone ? 'min(260px, 84vw)' : 290,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <button
          className="wl-btn wl-btn-emerald"
          style={{ width: '100%', minHeight: isPhone ? 48 : 54, fontSize: isPhone ? 18 : 20 }}
          onClick={() => {
            soundEngine.play('ui_confirm');
            onPlay();
          }}
        >
          <UtilityIconSvg kind="play" size={20} />
          <span>PLAY</span>
        </button>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            className="wl-btn wl-btn-stone"
            style={{ flex: 1, minHeight: 44, fontSize: 14 }}
            onClick={() => {
              soundEngine.play('ui_confirm');
              onOpenSettings();
            }}
          >
            <UtilityIconSvg kind="settings" size={16} />
            <span>SETTINGS</span>
          </button>

          <button
            className="wl-btn wl-btn-amber"
            style={{ flex: 1, minHeight: 44, fontSize: 14 }}
            onClick={() => {
              soundEngine.play('ui_confirm');
              setCreditsOpen(true);
            }}
          >
            <span>CREDITS</span>
          </button>
        </div>
      </div>

      {/* Credits Modal */}
      {creditsOpen && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 50 }}
          onClick={() => {
            soundEngine.play('ui_back');
            setCreditsOpen(false);
          }}
        >
          <div
            className="wl-modal-frame"
            style={{ width: 'min(400px, 90vw)', marginTop: 18 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="wl-rivet" style={{ top: 10, left: 10 }} />
            <div className="wl-rivet" style={{ top: 10, right: 10 }} />
            <div className="wl-rivet" style={{ bottom: 10, left: 10 }} />
            <div className="wl-rivet" style={{ bottom: 10, right: 10 }} />

            <div
              style={{
                position: 'absolute',
                top: -24,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 2,
              }}
            >
              <RibbonHeaderSvg title="CREDITS" tone="crimson" width={220} height={42} />
            </div>

            <button
              className="wl-close-btn"
              aria-label="Close Credits"
              onClick={() => {
                soundEngine.play('ui_back');
                setCreditsOpen(false);
              }}
            >
              <UtilityIconSvg kind="close" size={18} />
            </button>

            <div
              className="wl-modal-body"
              style={{
                padding: '30px 22px 22px',
                textAlign: 'center',
                gap: 12,
                color: 'var(--wl-ink)',
              }}
            >
              <div style={{ fontFamily: 'var(--wl-font-display)', fontSize: 18, fontWeight: 900 }}>
                SPOREWARS
              </div>
              <div style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--wl-timber-lo)' }}>
                A Mushroom Kingdom 2.5D Auto-Battler &amp; Castle Defense Game.
              </div>
              <div
                style={{
                  background: 'var(--wl-parchment-inset)',
                  border: '2px solid var(--wl-parchment-border)',
                  borderRadius: 10,
                  padding: '10px 14px',
                  fontSize: 12.5,
                  lineHeight: 1.6,
                  textAlign: 'left',
                }}
              >
                <div><strong>Engine:</strong> React + Three.js + TypeScript</div>
                <div><strong>3D Castle &amp; Nature Assets:</strong> Kenney Castle Kit (CC0)</div>
                <div><strong>Audio:</strong> Web Audio Procedural Synth</div>
              </div>
              <button
                className="wl-btn wl-btn-stone"
                style={{ minHeight: 40, padding: '6px 22px' }}
                onClick={() => {
                  soundEngine.play('ui_back');
                  setCreditsOpen(false);
                }}
              >
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
