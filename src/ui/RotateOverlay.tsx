import React from 'react';
import { UtilityIconSvg } from './woodlandSvg';

interface RotateOverlayProps {
  canFullscreen: boolean;
  onEnterLandscape: () => void;
}

export const RotateOverlay: React.FC<RotateOverlayProps> = ({
  canFullscreen,
  onEnterLandscape,
}) => (
  <div
    className="modal-backdrop"
    style={{
      zIndex: 80,
      background: 'rgba(14, 18, 14, 0.86)',
      backdropFilter: 'blur(6px)',
    }}
  >
    <div
      className="wl-modal-frame"
      style={{ width: 'min(340px, 90vw)', padding: 12 }}
    >
      <div
        className="wl-modal-body"
        style={{
          padding: '24px 18px',
          alignItems: 'center',
          textAlign: 'center',
          gap: 12,
        }}
      >
        <div style={{ animation: 'wl-rotate-hint 2.2s ease-in-out infinite' }}>
          <UtilityIconSvg kind="rotatePhone" size={56} />
        </div>

        <div
          style={{
            fontFamily: 'var(--wl-font-display)',
            fontSize: 19,
            fontWeight: 800,
            color: 'var(--wl-ink)',
          }}
        >
          ROTATE TO LANDSCAPE
        </div>

        <div
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--wl-timber-lo)',
            lineHeight: 1.4,
          }}
        >
          SporeWars is built for wide horizontal battles. Rotate your phone to continue.
        </div>

        {canFullscreen && (
          <button
            className="wl-btn wl-btn-emerald"
            style={{ width: '100%', minHeight: 42, marginTop: 4 }}
            onClick={onEnterLandscape}
          >
            ENTER LANDSCAPE FULLSCREEN
          </button>
        )}
      </div>
    </div>
  </div>
);
