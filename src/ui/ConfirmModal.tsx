import React from 'react';
import { soundEngine } from '../game/audio';

interface ConfirmModalProps {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  message,
  confirmLabel = 'CONFIRM',
  cancelLabel = 'CANCEL',
  onConfirm,
  onCancel,
}) => (
  <div
    className="modal-backdrop"
    style={{ zIndex: 60 }}
    onClick={() => {
      soundEngine.play('ui_back');
      onCancel();
    }}
  >
    <div
      className="wl-modal-frame"
      style={{ width: 'min(370px, 92vw)' }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="wl-rivet" style={{ top: 10, left: 10 }} />
      <div className="wl-rivet" style={{ top: 10, right: 10 }} />
      <div className="wl-rivet" style={{ bottom: 10, left: 10 }} />
      <div className="wl-rivet" style={{ bottom: 10, right: 10 }} />

      <div className="wl-modal-body" style={{ padding: '20px 18px', textAlign: 'center', gap: 12 }}>
        <div
          style={{
            fontFamily: 'var(--wl-font-display)',
            fontSize: 20,
            fontWeight: 800,
            color: 'var(--wl-ink)',
          }}
        >
          {title}
        </div>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--wl-timber-lo)', lineHeight: 1.4 }}>
          {message}
        </div>

        <div style={{ height: 2, background: '#C5A97C', margin: '4px 6px', borderRadius: 2 }} />

        <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
          <button
            className="wl-btn wl-btn-stone"
            style={{ flex: 1 }}
            onClick={() => {
              soundEngine.play('ui_back');
              onCancel();
            }}
          >
            {cancelLabel}
          </button>
          <button
            className="wl-btn wl-btn-crimson"
            style={{ flex: 1 }}
            onClick={() => {
              soundEngine.play('ui_confirm');
              onConfirm();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  </div>
);
