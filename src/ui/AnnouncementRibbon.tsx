import React from 'react';
import { RibbonHeaderSvg, type RibbonTone } from './woodlandSvg';

export interface RibbonAnnouncement {
  id: number;
  title: string;
  tone: RibbonTone;
}

export const AnnouncementRibbon: React.FC<{
  announcement: RibbonAnnouncement | null;
  layoutMode?: 'phone' | 'compact' | 'desktop';
}> = ({ announcement, layoutMode = 'desktop' }) => {
  if (!announcement) return null;
  const isPhone = layoutMode === 'phone';

  return (
    <div
      key={announcement.id}
      style={{
        position: 'absolute',
        top: isPhone ? 52 : 76,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 25,
        pointerEvents: 'none',
        animation: 'wl-ribbon-in 2.4s ease forwards',
      }}
    >
      <div style={{ filter: 'drop-shadow(0 6px 12px rgba(20,14,11,0.45))' }}>
        <RibbonHeaderSvg
          title={announcement.title}
          tone={announcement.tone}
          width={isPhone ? 290 : 370}
          height={isPhone ? 42 : 50}
        />
      </div>
    </div>
  );
};
