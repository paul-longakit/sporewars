import React from 'react';

/**
 * Shared SVG <defs> ported from assets/hud/mushroom_castle_hud_sheet.svg.
 * Mounted once at the root of App so any inline SVG component can reference
 * Woodland gradients and paper-sticker filters.
 */
export const WoodlandSvgDefs: React.FC = () => (
  <svg
    width="0"
    height="0"
    aria-hidden="true"
    style={{ position: 'absolute', pointerEvents: 'none', overflow: 'hidden' }}
  >
    <defs>
      <filter id="wl-sticker" x="-10%" y="-10%" width="120%" height="126%">
        <feMorphology in="SourceAlpha" operator="dilate" radius="3.5" result="dilated" />
        <feFlood floodColor="#FAF6EE" result="whiteFill" />
        <feComposite in="whiteFill" in2="dilated" operator="in" result="whiteOutline" />
        <feDropShadow
          dx="0"
          dy="3.5"
          stdDeviation="3"
          floodColor="#140E0B"
          floodOpacity="0.42"
          result="shadowedOutline"
        />
        <feMerge>
          <feMergeNode in="shadowedOutline" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>

      <filter id="wl-sticker-sm" x="-14%" y="-14%" width="128%" height="132%">
        <feMorphology in="SourceAlpha" operator="dilate" radius="2.4" result="dilated" />
        <feFlood floodColor="#FAF6EE" result="whiteFill" />
        <feComposite in="whiteFill" in2="dilated" operator="in" result="whiteOutline" />
        <feDropShadow
          dx="0"
          dy="2"
          stdDeviation="1.8"
          floodColor="#140E0B"
          floodOpacity="0.36"
          result="shadowedOutline"
        />
        <feMerge>
          <feMergeNode in="shadowedOutline" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>

      <linearGradient id="wl-grad-parchment" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#F7ECD6" />
        <stop offset="100%" stopColor="#E3CCA2" />
      </linearGradient>

      <linearGradient id="wl-grad-timber" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#946544" />
        <stop offset="50%" stopColor="#7C5338" />
        <stop offset="100%" stopColor="#5A3A26" />
      </linearGradient>

      <linearGradient id="wl-grad-timber-dark" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#543827" />
        <stop offset="100%" stopColor="#362318" />
      </linearGradient>

      <linearGradient id="wl-grad-stone" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#A8ACB2" />
        <stop offset="55%" stopColor="#8E9298" />
        <stop offset="100%" stopColor="#646870" />
      </linearGradient>

      <linearGradient id="wl-grad-emerald" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#68AD5D" />
        <stop offset="50%" stopColor="#4F8C46" />
        <stop offset="100%" stopColor="#386832" />
      </linearGradient>

      <linearGradient id="wl-grad-crimson" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#EC624E" />
        <stop offset="50%" stopColor="#D94B38" />
        <stop offset="100%" stopColor="#A83222" />
      </linearGradient>

      <linearGradient id="wl-grad-amber" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#F4C158" />
        <stop offset="50%" stopColor="#E5A93C" />
        <stop offset="100%" stopColor="#BE7F1C" />
      </linearGradient>

      <linearGradient id="wl-grad-violet" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#9B6AC4" />
        <stop offset="50%" stopColor="#7E4EA8" />
        <stop offset="100%" stopColor="#58327A" />
      </linearGradient>
    </defs>
  </svg>
);

export const CastleEmblemSvg: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 68 68" aria-hidden="true">
    <circle cx="34" cy="34" r="31" fill="url(#wl-grad-timber)" stroke="#231A15" strokeWidth="3.5" />
    <circle cx="34" cy="34" r="24" fill="url(#wl-grad-parchment)" stroke="#231A15" strokeWidth="2.2" />
    <path
      d="M 20 48 L 20 26 L 24 26 L 24 30 L 29 30 L 29 26 L 39 26 L 39 30 L 44 30 L 44 26 L 48 26 L 48 48 Z"
      fill="url(#wl-grad-stone)"
      stroke="#231A15"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path d="M 30 48 L 30 39 A 4 4 0 0 1 38 39 L 38 48 Z" fill="#5A3A26" stroke="#231A15" strokeWidth="1.8" />
    <rect x="25" y="33" width="4" height="5" rx="1.5" fill="#231A15" />
    <rect x="39" y="33" width="4" height="5" rx="1.5" fill="#231A15" />
  </svg>
);

export const CoinIconSvg: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="13.5" fill="url(#wl-grad-amber)" stroke="#231A15" strokeWidth="2.4" />
    <circle cx="16" cy="16" r="8.2" fill="none" stroke="#FAF6EE" strokeWidth="1.6" strokeDasharray="3 2" />
    <text
      x="16"
      y="20.5"
      textAnchor="middle"
      fontFamily="'Trebuchet MS', sans-serif"
      fontWeight="800"
      fontSize="13"
      fill="#5A3A26"
    >
      C
    </text>
  </svg>
);

export const SpiritIconSvg: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="13.5" fill="url(#wl-grad-violet)" stroke="#231A15" strokeWidth="2.4" />
    <path d="M 16 7 L 22 16 L 16 25 L 10 16 Z" fill="#FAF6EE" fillOpacity="0.92" stroke="#231A15" strokeWidth="1.3" />
  </svg>
);

export const MushroomCapIconSvg: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <rect x="11.5" y="18" width="9" height="8.5" rx="3" fill="#EED2A8" stroke="#231A15" strokeWidth="2.1" />
    <path d="M 5 19 C 5 7, 27 7, 27 19 Z" fill="url(#wl-grad-crimson)" stroke="#231A15" strokeWidth="2.4" />
    <circle cx="12" cy="13.5" r="2.2" fill="#FAF6EE" />
    <circle cx="20" cy="14.5" r="1.8" fill="#FAF6EE" />
  </svg>
);

export const BeetleEmblemSvg: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <svg width={size} height={size} viewBox="0 0 56 56" aria-hidden="true">
    <circle cx="28" cy="28" r="25" fill="url(#wl-grad-crimson)" stroke="#231A15" strokeWidth="3.2" />
    <ellipse cx="28" cy="30" rx="13" ry="10.5" fill="url(#wl-grad-violet)" stroke="#231A15" strokeWidth="2.2" />
    <path
      d="M 18 22 L 13 15 M 28 20 L 28 13 M 38 22 L 43 15"
      stroke="#FAF6EE"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <circle cx="23" cy="30" r="2.2" fill="#F4C158" />
    <circle cx="33" cy="30" r="2.2" fill="#F4C158" />
  </svg>
);

export const CommanderMorelPortraitSvg: React.FC<{ size?: number }> = ({ size = 76 }) => (
  <svg width={size} height={size} viewBox="0 0 112 112" aria-hidden="true">
    <circle cx="56" cy="56" r="52" fill="url(#wl-grad-amber)" stroke="#231A15" strokeWidth="4" />
    <circle cx="56" cy="56" r="43" fill="#E6D2AB" stroke="#231A15" strokeWidth="2.4" />
    <g transform="translate(56, 61)">
      <rect x="-15" y="2" width="30" height="24" rx="9" fill="#EED2A8" stroke="#231A15" strokeWidth="2.8" />
      <rect x="-12" y="4" width="24" height="9" rx="4" fill="#231A15" />
      <circle cx="-5" cy="8.5" r="2.2" fill="#FAF6EE" />
      <circle cx="5" cy="8.5" r="2.2" fill="#FAF6EE" />
      <path d="M -31 4 C -31 -32, 31 -32, 31 4 Z" fill="url(#wl-grad-crimson)" stroke="#231A15" strokeWidth="3" />
      <circle cx="-13" cy="-12" r="4.8" fill="#FAF6EE" />
      <circle cx="10" cy="-14" r="4" fill="#FAF6EE" />
      <rect x="-26" y="-1" width="52" height="5" rx="2.5" fill="#F4C158" stroke="#231A15" strokeWidth="1.6" />
    </g>
  </svg>
);

export const MasteryStarSvg: React.FC<{ filled: boolean; size?: number }> = ({
  filled,
  size = 42,
}) => (
  <svg width={size} height={size} viewBox="0 0 68 68" aria-hidden="true">
    <polygon
      points="34,5 42.5,23 62,25.5 47.5,39 51,58.5 34,49 17,58.5 20.5,39 6,25.5 25.5,23"
      fill={filled ? 'url(#wl-grad-amber)' : '#C9B48C'}
      stroke="#231A15"
      strokeWidth="3.5"
      strokeLinejoin="round"
    />
  </svg>
);

export const MushroomDividerSvg: React.FC<{ width?: number | string }> = ({ width = '100%' }) => (
  <svg width={width} height="28" viewBox="0 0 480 28" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <line x1="12" y1="15" x2="210" y2="15" stroke="#A68B60" strokeWidth="3" strokeLinecap="round" />
    <line x1="270" y1="15" x2="468" y2="15" stroke="#A68B60" strokeWidth="3" strokeLinecap="round" />
    <rect x="234" y="18" width="12" height="7" rx="3" fill="#EED2A8" stroke="#231A15" strokeWidth="2" />
    <path d="M 222 19 C 222 3, 258 3, 258 19 Z" fill="url(#wl-grad-crimson)" stroke="#231A15" strokeWidth="2.4" />
    <circle cx="233" cy="12" r="2.4" fill="#FAF6EE" />
    <circle cx="245" cy="10" r="2" fill="#FAF6EE" />
  </svg>
);

export type RibbonTone = 'emerald' | 'crimson' | 'violet' | 'amber';

const RIBBON_GRAD: Record<RibbonTone, string> = {
  emerald: 'url(#wl-grad-emerald)',
  crimson: 'url(#wl-grad-crimson)',
  violet: 'url(#wl-grad-violet)',
  amber: 'url(#wl-grad-amber)',
};

export const RibbonHeaderSvg: React.FC<{
  title: string;
  tone?: RibbonTone;
  width?: number;
  height?: number;
}> = ({ title, tone = 'crimson', width = 340, height = 50 }) => {
  const grad = RIBBON_GRAD[tone];
  const textFill = tone === 'amber' ? '#231A15' : tone === 'violet' ? '#F4C158' : '#FAF6EE';
  const fontSize = title.length > 24 ? 15.5 : title.length > 18 ? 17.5 : 21;
  return (
    <svg width={width} height={height} viewBox="0 0 440 58" aria-hidden="true" style={{ display: 'block', maxWidth: '100%' }}>
      <path
        d="M 10 14 L 74 14 L 74 52 L 10 52 L 26 33 Z"
        fill={grad}
        stroke="#231A15"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M 430 14 L 366 14 L 366 52 L 430 52 L 414 33 Z"
        fill={grad}
        stroke="#231A15"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <rect x="56" y="3" width="328" height="48" rx="15" fill={grad} stroke="#231A15" strokeWidth="3.4" />
      <rect x="64" y="8" width="312" height="12" rx="6" fill="#FFFFFF" fillOpacity="0.22" />
      <text
        x="220"
        y="34"
        textAnchor="middle"
        fontFamily="'Trebuchet MS', 'Arial Rounded MT Bold', sans-serif"
        fontWeight="800"
        fontSize={fontSize}
        letterSpacing="0.6"
        fill={textFill}
        stroke={tone === 'amber' ? 'none' : '#231A15'}
        strokeWidth={tone === 'amber' ? 0 : 2.8}
        paintOrder="stroke"
      >
        {title}
      </text>
    </svg>
  );
};

export type UtilityIconKind =
  | 'pause'
  | 'play'
  | 'speed'
  | 'audio'
  | 'audioMuted'
  | 'settings'
  | 'close'
  | 'lock'
  | 'check'
  | 'dev'
  | 'fullscreen'
  | 'exitFullscreen'
  | 'rotatePhone'
  | 'mode';

export const UtilityIconSvg: React.FC<{ kind: UtilityIconKind; size?: number }> = ({
  kind,
  size = 20,
}) => {
  switch (kind) {
    case 'pause':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <rect x="5" y="4" width="5" height="16" rx="2" fill="#231A15" />
          <rect x="14" y="4" width="5" height="16" rx="2" fill="#231A15" />
        </svg>
      );
    case 'play':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M 6 4 L 20 12 L 6 20 Z" fill="#231A15" stroke="#231A15" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 'speed':
      return (
        <svg width={size} height={size} viewBox="0 0 28 24" aria-hidden="true">
          <path
            d="M 2 4 L 13 12 L 2 20 Z M 14 4 L 25 12 L 14 20 Z"
            fill="#231A15"
            stroke="#231A15"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'audio':
      return (
        <svg width={size} height={size} viewBox="0 0 26 24" aria-hidden="true">
          <path d="M 3 9 L 8 9 L 14 4 L 14 20 L 8 15 L 3 15 Z" fill="#231A15" />
          <path d="M 17.5 8 C 20.5 10, 20.5 14, 17.5 16" fill="none" stroke="#231A15" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M 21 5.5 C 25 9, 25 15, 21 18.5" fill="none" stroke="#231A15" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'audioMuted':
      return (
        <svg width={size} height={size} viewBox="0 0 26 24" aria-hidden="true">
          <path d="M 3 9 L 8 9 L 14 4 L 14 20 L 8 15 L 3 15 Z" fill="#646870" />
          <path d="M 18 8 L 24 16 M 24 8 L 18 16" stroke="#D94B38" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'settings':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="5" fill="none" stroke="#231A15" strokeWidth="3" />
          <g stroke="#231A15" strokeWidth="2.8" strokeLinecap="round">
            <line x1="12" y1="2.5" x2="12" y2="5" />
            <line x1="12" y1="19" x2="12" y2="21.5" />
            <line x1="2.5" y1="12" x2="5" y2="12" />
            <line x1="19" y1="12" x2="21.5" y2="12" />
            <line x1="5.3" y1="5.3" x2="7.2" y2="7.2" />
            <line x1="16.8" y1="16.8" x2="18.7" y2="18.7" />
            <line x1="18.7" y1="5.3" x2="16.8" y2="7.2" />
            <line x1="7.2" y1="16.8" x2="5.3" y2="18.7" />
          </g>
        </svg>
      );
    case 'close':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M 6 6 L 18 18 M 18 6 L 6 18" stroke="#FAF6EE" strokeWidth="3.4" strokeLinecap="round" />
        </svg>
      );
    case 'lock':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M 7.5 10 V 7 A 4.5 4.5 0 0 1 16.5 7 V 10" fill="none" stroke="#FAF6EE" strokeWidth="2.6" strokeLinecap="round" />
          <rect x="5" y="10" width="14" height="11" rx="3" fill="url(#wl-grad-amber)" stroke="#231A15" strokeWidth="2" />
          <circle cx="12" cy="15.5" r="1.8" fill="#231A15" />
        </svg>
      );
    case 'check':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M 5 12.5 L 10 17.5 L 19 7" fill="none" stroke="#FAF6EE" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'dev':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M 8 7 L 3 12 L 8 17 M 16 7 L 21 12 L 16 17 M 14 5 L 10 19" fill="none" stroke="#231A15" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'fullscreen':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M 4 9 V 4 H 9 M 15 4 H 20 V 9 M 20 15 V 20 H 15 M 9 20 H 4 V 15"
            fill="none"
            stroke="#231A15"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'exitFullscreen':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M 9 4 V 9 H 4 M 15 9 H 20 M 15 9 V 4 M 20 15 H 15 V 20 M 4 15 H 9 V 20"
            fill="none"
            stroke="#231A15"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'rotatePhone':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="14" y="6" width="20" height="34" rx="4" fill="#FAF6EE" stroke="#231A15" strokeWidth="3" />
          <rect x="17" y="10" width="14" height="22" rx="1.5" fill="#4F8C46" stroke="#231A15" strokeWidth="1.8" />
          <circle cx="24" cy="36" r="1.8" fill="#231A15" />
          <path
            d="M 8 24 A 16 16 0 0 1 18 10"
            fill="none"
            stroke="#F4C158"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <polygon points="18,6 22,12 14,13" fill="#F4C158" stroke="#231A15" strokeWidth="1.2" />
        </svg>
      );
    case 'mode':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="3" width="8" height="8" rx="2" fill="#231A15" />
          <rect x="13" y="3" width="8" height="8" rx="2" fill="none" stroke="#231A15" strokeWidth="2.2" />
          <rect x="3" y="13" width="8" height="8" rx="2" fill="none" stroke="#231A15" strokeWidth="2.2" />
          <rect x="13" y="13" width="8" height="8" rx="2" fill="none" stroke="#231A15" strokeWidth="2.2" />
        </svg>
      );
  }
};

export type UpgradeIconKind =
  | 'bow'
  | 'staff'
  | 'castle'
  | 'grid'
  | 'heart'
  | 'sword'
  | 'clock'
  | 'coin'
  | 'star';

export const UpgradeIconSvg: React.FC<{ kind: UpgradeIconKind; size?: number }> = ({
  kind,
  size = 36,
}) => {
  switch (kind) {
    case 'bow':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path d="M 16 10 C 34 18, 34 30, 16 38" fill="none" stroke="#FAF6EE" strokeWidth="3.6" strokeLinecap="round" />
          <line x1="16" y1="10" x2="16" y2="38" stroke="#231A15" strokeWidth="1.8" />
          <line x1="10" y1="24" x2="36" y2="24" stroke="#231A15" strokeWidth="2.6" strokeLinecap="round" />
          <polygon points="40,24 32,19 33,29" fill="#68AD5D" stroke="#231A15" strokeWidth="1.5" />
        </svg>
      );
    case 'staff':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform="translate(24, 24) rotate(32)">
            <line x1="0" y1="16" x2="0" y2="-6" stroke="#E3CCA2" strokeWidth="4" strokeLinecap="round" />
            <polygon points="0,-18 9,-7 0,1 -9,-7" fill="url(#wl-grad-violet)" stroke="#FAF6EE" strokeWidth="2" />
          </g>
        </svg>
      );
    case 'castle':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M 10 38 L 10 16 L 15 16 L 15 21 L 21 21 L 21 16 L 27 16 L 27 21 L 33 21 L 33 16 L 38 16 L 38 38 Z"
            fill="#FAF6EE"
            stroke="#231A15"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect x="20" y="28" width="8" height="10" rx="4" fill="#5A3A26" stroke="#231A15" strokeWidth="1.8" />
        </svg>
      );
    case 'grid':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="9" y="9" width="12" height="12" rx="3" fill="#FAF6EE" stroke="#231A15" strokeWidth="2" />
          <rect x="27" y="9" width="12" height="12" rx="3" fill="#FAF6EE" stroke="#231A15" strokeWidth="2" />
          <rect x="9" y="27" width="12" height="12" rx="3" fill="#FAF6EE" stroke="#231A15" strokeWidth="2" />
          <rect x="27" y="27" width="12" height="12" rx="3" fill="url(#wl-grad-amber)" stroke="#231A15" strokeWidth="2" />
        </svg>
      );
    case 'heart':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M 24 39 C 12 31, 8 24, 8 17 A 8 8 0 0 1 24 14 A 8 8 0 0 1 40 17 C 40 24, 36 31, 24 39 Z"
            fill="url(#wl-grad-crimson)"
            stroke="#FAF6EE"
            strokeWidth="2.4"
          />
        </svg>
      );
    case 'sword':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform="translate(24, 24) rotate(38)">
            <rect x="-3" y="-18" width="6" height="24" rx="2" fill="#FAF6EE" stroke="#231A15" strokeWidth="2" />
            <rect x="-10" y="4" width="20" height="5" rx="2" fill="url(#wl-grad-amber)" stroke="#231A15" strokeWidth="2" />
            <rect x="-2.5" y="9" width="5" height="9" rx="2" fill="#7C5338" stroke="#231A15" strokeWidth="1.8" />
          </g>
        </svg>
      );
    case 'clock':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="15" fill="#FAF6EE" stroke="#231A15" strokeWidth="2.5" />
          <path d="M 24 14 V 24 L 31 28" fill="none" stroke="#231A15" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'coin':
      return <CoinIconSvg size={size} />;
    case 'star':
      return <MasteryStarSvg filled size={size} />;
  }
};
