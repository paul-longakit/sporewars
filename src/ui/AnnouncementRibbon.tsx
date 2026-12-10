import React from 'react';
import { RibbonHeaderSvg, type RibbonTone } from './woodlandSvg';

export interface RibbonAnnouncement {
  id: number;
  title: string;
  tone: RibbonTone;
}

export const AnnouncementRibbon: React.FC<{ announcement: RibbonAnnouncement | null }> = ({
  announcement,
}) => {
  if (!announcement) return null;

  return (
    <div
      key={announcement.id}
      style={{
        position: 'absolute',
        top: 158,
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
          width={390}
          height={54}
        />
      </div>
    </div>
  );
};
