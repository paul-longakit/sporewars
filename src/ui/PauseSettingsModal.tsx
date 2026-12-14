import React from 'react';
import { soundEngine } from '../game/audio';
import type { GamePhase, GameSettings, GraphicsQuality } from '../game/types';
import { UtilityIconSvg } from './woodlandSvg';

interface PauseSettingsModalProps {
  context: 'menu' | 'playing';
  phase: GamePhase;
  settings: GameSettings;
  canFullscreen?: boolean;
  onClose: () => void;
  onChangeVolume: (vol: number) => void;
  onToggleMuted: () => void;
  onToggleAutoFocus: () => void;
  onToggleFloatingNumbers: () => void;
  onToggleSpeed: () => void;
  onChangeQuality?: (quality: GraphicsQuality) => void;
  onToggleAutoFullscreen?: () => void;
  onOpenDev: () => void;
  onAbandonWave?: () => void;
  onReturnToMap?: () => void;
  onQuitToMenu?: () => void;
}

export const PauseSettingsModal: React.FC<PauseSettingsModalProps> = ({
  context,
  phase,
  settings,
  canFullscreen = false,
  onClose,
  onChangeVolume,
  onToggleMuted,
  onToggleAutoFocus,
  onToggleFloatingNumbers,
  onToggleSpeed,
  onChangeQuality,
  onToggleAutoFullscreen,
  onOpenDev,
  onAbandonWave,
  onReturnToMap,
  onQuitToMenu,
}) => {
  const volPct = Math.round(settings.sfxVolume * 100);
  const title = context === 'menu' ? 'SETTINGS & AUDIO' : 'PAUSED & SETTINGS';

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
        style={{ width: 'min(480px, 94vw)', marginTop: 18 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wl-rivet" style={{ top: 10, left: 10 }} />
        <div className="wl-rivet" style={{ top: 10, right: 10 }} />
        <div className="wl-rivet" style={{ bottom: 10, left: 10 }} />
        <div className="wl-rivet" style={{ bottom: 10, right: 10 }} />

        {/* Top Dark Timber Pill Header */}
        <div
          style={{
            position: 'absolute',
            top: -22,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'linear-gradient(180deg, var(--wl-timber-dark-hi), var(--wl-timber-dark-lo))',
            border: '3px solid var(--wl-ink)',
            boxShadow: '0 0 0 2.5px var(--wl-sticker), 0 4px 10px rgba(20,14,11,0.4)',
            borderRadius: 15,
            padding: '7px 26px',
            fontFamily: 'var(--wl-font-display)',
            fontSize: 18,
            fontWeight: 800,
            color: 'var(--wl-sticker)',
            whiteSpace: 'nowrap',
            zIndex: 2,
          }}
        >
          {title}
        </div>

        {/* Close X Button */}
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

        <div className="wl-modal-body wl-scroll" style={{ padding: '22px 18px 16px', gap: 11, overflowY: 'auto' }}>
          {/* SFX Volume Slider (#prop-slider-sfx) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontFamily: 'var(--wl-font-display)', fontSize: 14, fontWeight: 800 }}>
                SFX VOLUME
              </span>
              <span style={{ fontFamily: 'var(--wl-font-mono)', fontSize: 13.5, fontWeight: 700, color: 'var(--wl-timber-lo)' }}>
                {settings.muted ? 'MUTED' : `${volPct}%`}
              </span>
            </div>
            <input
              type="range"
              className="wl-slider"
              min={0}
              max={100}
              value={volPct}
              onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
              onMouseUp={() => soundEngine.play('ui_confirm')}
              onTouchEnd={() => soundEngine.play('ui_confirm')}
            />
          </div>

          {/* Toggle Rows (#prop-toggle-on / #prop-toggle-off) */}
          <SettingToggleRow
            label="SOUND AUDIO"
            on={!settings.muted}
            onToggle={() => {
              onToggleMuted();
              soundEngine.play('ui_confirm');
            }}
          />
          <SettingToggleRow
            label="FLOATING NUMBERS"
            on={settings.showFloatingNumbers}
            onToggle={() => {
              onToggleFloatingNumbers();
              soundEngine.play('ui_confirm');
            }}
          />
          <SettingToggleRow
            label="AUTO-FOCUS CAMERA"
            on={settings.autoFocus}
            onToggle={() => {
              onToggleAutoFocus();
              soundEngine.play('ui_confirm');
            }}
          />
          {canFullscreen && onToggleAutoFullscreen && (
            <SettingToggleRow
              label="AUTO FULLSCREEN"
              on={settings.autoFullscreen}
              onToggle={() => {
                onToggleAutoFullscreen();
                soundEngine.play('ui_confirm');
              }}
            />
          )}

          {onChangeQuality && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <span style={{ fontFamily: 'var(--wl-font-display)', fontSize: 13.5, fontWeight: 800 }}>
                GRAPHICS QUALITY
              </span>
              <div style={{ display: 'flex', gap: 5 }}>
                {(['auto', 'high', 'low'] as const).map((q) => (
                  <button
                    key={q}
                    className={`wl-btn ${settings.graphicsQuality === q ? 'wl-btn-amber' : 'wl-btn-parchment'}`}
                    style={{ minHeight: 30, padding: '3px 10px', fontSize: 11.5, textTransform: 'uppercase' }}
                    onClick={() => {
                      onChangeQuality(q);
                      soundEngine.play('ui_confirm');
                    }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Battle Speed & Dev Tools Row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              paddingTop: 4,
              borderTop: '1.5px solid #C5A97C',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: 'var(--wl-font-display)', fontSize: 13.5, fontWeight: 800 }}>
                BATTLE SPEED
              </span>
              <button
                className={`wl-btn ${settings.gameSpeed === 2 ? 'wl-btn-amber' : 'wl-btn-parchment'}`}
                style={{ minHeight: 32, padding: '4px 12px', fontSize: 13 }}
                onClick={() => {
                  onToggleSpeed();
                  soundEngine.play('ui_confirm');
                }}
              >
                {settings.gameSpeed}X
              </button>
            </div>

            <button
              className="wl-btn wl-btn-stone"
              style={{ minHeight: 32, padding: '4px 12px', fontSize: 12 }}
              onClick={() => {
                soundEngine.play('ui_confirm');
                onOpenDev();
              }}
              title="Open Playtest & Balance Drawer (F9)"
            >
              <UtilityIconSvg kind="dev" size={14} />
              DEV TOOLS
            </button>
          </div>

          {/* Footer Action Buttons */}
          <div style={{ display: 'flex', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
            {context === 'menu' ? (
              <button
                className="wl-btn wl-btn-emerald"
                style={{ flex: 1 }}
                onClick={() => {
                  soundEngine.play('ui_confirm');
                  onClose();
                }}
              >
                DONE
              </button>
            ) : (
              <>
                {onReturnToMap && (
                  <button
                    className="wl-btn wl-btn-parchment"
                    style={{ flex: 1, minWidth: 110 }}
                    onClick={() => {
                      soundEngine.play('ui_back');
                      onReturnToMap();
                    }}
                  >
                    CAMPAIGN MAP
                  </button>
                )}
                {onQuitToMenu && (
                  <button
                    className="wl-btn wl-btn-parchment"
                    style={{ flex: 1, minWidth: 110 }}
                    onClick={() => {
                      soundEngine.play('ui_back');
                      onQuitToMenu();
                    }}
                  >
                    MAIN MENU
                  </button>
                )}
                {phase === 'battle' && onAbandonWave && (
                  <button
                    className="wl-btn wl-btn-crimson"
                    style={{ flex: 1, minWidth: 120 }}
                    onClick={() => {
                      soundEngine.play('ui_error');
                      onAbandonWave();
                    }}
                  >
                    ABANDON WAVE
                  </button>
                )}
                <button
                  className="wl-btn wl-btn-emerald"
                  style={{ flex: 1.2, minWidth: 120 }}
                  onClick={() => {
                    soundEngine.play('ui_confirm');
                    onClose();
                  }}
                >
                  RESUME
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const SettingToggleRow: React.FC<{
  label: string;
  on: boolean;
  onToggle: () => void;
}> = ({ label, on, onToggle }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
    <span style={{ fontFamily: 'var(--wl-font-display)', fontSize: 14, fontWeight: 800 }}>
      {label}
    </span>
    <button
      type="button"
      className={`wl-toggle ${on ? 'on' : ''}`}
      onClick={onToggle}
      aria-pressed={on}
    >
      <span className="wl-toggle-knob" />
      <span
        style={{
          width: '100%',
          textAlign: on ? 'left' : 'right',
          paddingLeft: on ? 3 : 0,
          paddingRight: on ? 0 : 2,
        }}
      >
        {on ? 'ON' : 'OFF'}
      </span>
    </button>
  </div>
);
