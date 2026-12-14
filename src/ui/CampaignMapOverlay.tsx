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
  isTouch?: boolean;
  edgeScrollDir?: -1 | 0 | 1;
  onBackToMenu: () => void;
}

export const CampaignMapOverlay: React.FC<CampaignMapOverlayProps> = ({
  nodes,
  coins,
  spirits,
  highestLevelCleared,
  isTouch = false,
  edgeScrollDir = 0,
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

      {/* Desktop RTS Top/Bottom Edge-Scroll Indicators */}
      {!isTouch && edgeScrollDir === -1 && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 44,
            background: 'linear-gradient(180deg, rgba(250, 204, 21, 0.28), transparent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fef08a',
            fontFamily: 'var(--wl-font-display)',
            fontSize: 13,
            fontWeight: 900,
            pointerEvents: 'none',
          }}
        >
          ▲
        </div>
      )}
      {!isTouch && edgeScrollDir === 1 && (
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: 44,
            background: 'linear-gradient(0deg, rgba(250, 204, 21, 0.28), transparent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fef08a',
            fontFamily: 'var(--wl-font-display)',
            fontSize: 13,
            fontWeight: 900,
            pointerEvents: 'none',
          }}
        >
          ▼
        </div>
      )}

      {/* Projected 2.5D Tower Nameplates (non-blocking so clicks hit the 3D towers directly) */}
      {nodes.map((node) => {
        if (!node.visible) return null;
        const isHighlighted = node.hovered && node.unlocked;
        const borderCol = !node.unlocked
          ? 'rgba(148, 163, 184, 0.45)'
          : isHighlighted
          ? '#fde047'
          : node.isCurrent
          ? 'rgba(250, 204, 21, 0.75)'
          : node.cleared
          ? 'rgba(74, 222, 128, 0.65)'
          : 'rgba(56, 189, 248, 0.65)';

        return (
          <div
            key={node.level}
            style={{
              position: 'absolute',
              left: node.x,
              top: node.y,
              transform: `translate(-50%, -125%) scale(${isHighlighted ? 1.07 : 1})`,
              pointerEvents: 'none',
              opacity: node.unlocked ? 1 : 0.68,
              transition: 'transform 0.12s ease',
            }}
          >
            <div
              style={{
                background: isHighlighted ? 'rgba(32, 24, 16, 0.94)' : 'rgba(20, 16, 13, 0.86)',
                border: `2px solid ${borderCol}`,
                borderRadius: 10,
                padding: '3px 10px',
                color: node.unlocked ? '#fef3c7' : '#cbd5e1',
                fontFamily: 'var(--wl-font-display)',
                fontSize: 12,
                fontWeight: 800,
                whiteSpace: 'nowrap',
                boxShadow: isHighlighted
                  ? '0 0 12px rgba(250, 204, 21, 0.45), 0 4px 10px rgba(0,0,0,0.45)'
                  : '0 4px 10px rgba(0,0,0,0.4)',
              }}
            >
              {!node.unlocked ? '🔒 ' : node.cleared ? '★ ' : node.isCurrent ? '▶ ' : ''}
              Stage {node.level}: {node.name}
            </div>
          </div>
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
        {isTouch
          ? `↕ Swipe Up / Down · Tap a Tower to deploy (${highestLevelCleared}/5 Cleared)`
          : `🖱 Move cursor to top/bottom edge to scroll · Click a Tower to deploy (${highestLevelCleared}/5 Cleared)`}
      </div>
    </div>
  );
};
