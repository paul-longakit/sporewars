import React from 'react';
import { soundEngine } from '../game/audio';
import type { ProjectedMapNode } from '../game/campaignMap3d';
import {
  CoinIconSvg,
  RibbonHeaderSvg,
  SpiritIconSvg,
} from './woodlandSvg';

interface CampaignMapOverlayProps {
  nodes: ProjectedMapNode[];
  coins: number;
  spirits: number;
  highestLevelCleared: number;
  onSelectStage: (level: number) => void;
  onBackToMenu: () => void;
}

export const CampaignMapOverlay: React.FC<CampaignMapOverlayProps> = ({
  nodes,
  coins,
  spirits,
  highestLevelCleared,
  onSelectStage,
  onBackToMenu,
}) => {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 25,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Top Bar */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 14,
          right: 14,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          pointerEvents: 'none',
        }}
      >
        <button
          className="wl-btn wl-btn-stone"
          style={{ pointerEvents: 'auto', minHeight: 40, padding: '6px 14px', fontSize: 13 }}
          onClick={() => {
            soundEngine.play('ui_back');
            onBackToMenu();
          }}
        >
          <span>← MENU</span>
        </button>

        <div style={{ pointerEvents: 'none', filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.45))' }}>
          <RibbonHeaderSvg title="CAMPAIGN MAP" tone="crimson" width={240} height={40} />
        </div>

        <div style={{ display: 'flex', gap: 8, pointerEvents: 'auto' }}>
          <div className="wl-pill">
            <SpiritIconSvg size={16} />
            <span>{spirits}</span>
          </div>
          <div className="wl-pill">
            <CoinIconSvg size={16} />
            <span>{coins}</span>
          </div>
        </div>
      </div>

      {/* Projected 2.5D Stage Nodes (Levels 1–5) */}
      {nodes.map((node) => {
        if (!node.visible) return null;
        const badgeBg = !node.unlocked
          ? 'linear-gradient(180deg, #64748b, #334155)'
          : node.isCurrent
          ? 'linear-gradient(180deg, #facc15, #ca8a04)'
          : node.cleared
          ? 'linear-gradient(180deg, #4ade80, #16a34a)'
          : 'linear-gradient(180deg, #38bdf8, #0284c7)';

        return (
          <button
            key={node.level}
            disabled={!node.unlocked}
            onClick={(e) => {
              e.stopPropagation();
              if (!node.unlocked) return;
              soundEngine.play('ui_confirm');
              onSelectStage(node.level);
            }}
            style={{
              position: 'absolute',
              left: node.x,
              top: node.y,
              transform: 'translate(-50%, -100%)',
              pointerEvents: 'auto',
              cursor: node.unlocked ? 'pointer' : 'not-allowed',
              border: 'none',
              background: 'transparent',
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
              opacity: node.unlocked ? 1 : 0.72,
              transition: 'transform 0.12s ease',
            }}
          >
            <div
              style={{
                width: node.level === 5 ? 54 : 46,
                height: node.level === 5 ? 54 : 46,
                borderRadius: '50%',
                background: badgeBg,
                border: '3px solid #1e1b18',
                boxShadow: node.isCurrent
                  ? '0 0 0 4px rgba(250, 204, 21, 0.45), 0 6px 14px rgba(0,0,0,0.5)'
                  : '0 6px 12px rgba(0,0,0,0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--wl-font-display)',
                fontWeight: 900,
                fontSize: node.level === 5 ? 22 : 19,
                color: '#1e1b18',
              }}
            >
              {node.unlocked ? node.level : '🔒'}
            </div>
            <div
              style={{
                background: 'rgba(20, 16, 13, 0.88)',
                border: '1.5px solid rgba(250, 204, 21, 0.5)',
                borderRadius: 10,
                padding: '3px 10px',
                color: '#fef3c7',
                fontFamily: 'var(--wl-font-display)',
                fontSize: 12,
                fontWeight: 800,
                whiteSpace: 'nowrap',
                boxShadow: '0 4px 10px rgba(0,0,0,0.4)',
              }}
            >
              {node.cleared ? '★ ' : ''}Stage {node.level}: {node.name}
            </div>
          </button>
        );
      })}

      {/* Bottom Swipe Hint */}
      <div
        style={{
          position: 'absolute',
          bottom: 14,
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(18, 14, 11, 0.78)',
          border: '1.5px solid rgba(255, 237, 213, 0.25)',
          borderRadius: 999,
          padding: '6px 16px',
          color: '#fde68a',
          fontFamily: 'var(--wl-font-display)',
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: 0.4,
          pointerEvents: 'none',
        }}
      >
        ↕ Drag or Swipe Up / Down to explore Stages 1–5 ({highestLevelCleared}/5 Cleared)
      </div>
    </div>
  );
};
