export type SpriteKey =
  | 'swordsman_1'
  | 'swordsman_2'
  | 'archer_1'
  | 'archer_2'
  | 'knight_1'
  | 'knight_2'
  | 'wall_archer'
  | 'tower_mage'
  | 'castle_tower'
  | 'castle_wall'
  | 'swarmer'
  | 'tank'
  | 'acid'
  | 'spiky_boss'
  | 'proj_arrow'
  | 'proj_magic'
  | 'proj_acid'
  | 'loot_coin'
  | 'loot_spirit'
  | 'grass_tuft';

export type SpriteAtlas = Partial<Record<SpriteKey, HTMLImageElement>>;

const INK = '#2b221e';

function wrapStickerSvg(inner: string, w = 80, h = 80): string {
  // Renders a crisp white paper-sticker halo behind the storybook ink illustration
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <g stroke="#ffffff" stroke-width="8" stroke-linejoin="round" stroke-linecap="round" fill="none">${inner}</g>
    <g>${inner}</g>
  </svg>`;
}

const RAW_SVGS: Record<SpriteKey, string> = {
  swordsman_1: wrapStickerSvg(`
    <ellipse cx="38" cy="54" rx="11" ry="13" fill="#f5deb3" stroke="${INK}" stroke-width="3"/>
    <path d="M18 38 C18 16, 58 16, 58 38 Z" fill="#dc2626" stroke="${INK}" stroke-width="3"/>
    <circle cx="29" cy="27" r="4" fill="#fef2f2"/>
    <circle cx="44" cy="24" r="3.5" fill="#fef2f2"/>
    <circle cx="49" cy="33" r="2.8" fill="#fef2f2"/>
    <ellipse cx="42" cy="43" rx="6" ry="2.6" fill="${INK}"/>
    <circle cx="40" cy="43" r="1.4" fill="#fff"/>
    <circle cx="45" cy="43" r="1.4" fill="#fff"/>
    <circle cx="26" cy="54" r="9" fill="#b45309" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="26" cy="54" r="4" fill="#fbbf24"/>
    <line x1="48" y1="54" x2="68" y2="34" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round"/>
    <line x1="48" y1="54" x2="68" y2="34" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
    <polygon points="68,34 73,29 63,31" fill="#e2e8f0" stroke="${INK}" stroke-width="1.5"/>
  `),
  swordsman_2: wrapStickerSvg(`
    <ellipse cx="38" cy="54" rx="12" ry="14" fill="#fde68a" stroke="${INK}" stroke-width="3"/>
    <path d="M16 38 C16 14, 60 14, 60 38 Z" fill="#b91c1c" stroke="${INK}" stroke-width="3"/>
    <polygon points="32,16 38,8 44,16" fill="#facc15" stroke="${INK}" stroke-width="2"/>
    <circle cx="28" cy="27" r="4" fill="#fef08a"/>
    <circle cx="46" cy="26" r="4" fill="#fef08a"/>
    <ellipse cx="42" cy="43" rx="6" ry="2.6" fill="${INK}"/>
    <circle cx="40" cy="43" r="1.4" fill="#fff"/>
    <circle cx="45" cy="43" r="1.4" fill="#fff"/>
    <circle cx="25" cy="54" r="10" fill="#f59e0b" stroke="${INK}" stroke-width="2.5"/>
    <line x1="48" y1="54" x2="72" y2="30" stroke="#fef08a" stroke-width="5" stroke-linecap="round"/>
    <polygon points="72,30 77,25 66,27" fill="#fef08a" stroke="${INK}" stroke-width="1.5"/>
  `),
  archer_1: wrapStickerSvg(`
    <ellipse cx="38" cy="54" rx="10" ry="13" fill="#f5deb3" stroke="${INK}" stroke-width="3"/>
    <path d="M20 38 C20 16, 56 16, 56 38 Z" fill="#16a34a" stroke="${INK}" stroke-width="3"/>
    <circle cx="30" cy="27" r="3.8" fill="#dcfce7"/>
    <circle cx="45" cy="26" r="3.2" fill="#dcfce7"/>
    <ellipse cx="42" cy="43" rx="5.5" ry="2.5" fill="${INK}"/>
    <circle cx="40" cy="43" r="1.3" fill="#fff"/>
    <circle cx="45" cy="43" r="1.3" fill="#fff"/>
    <path d="M52 34 Q66 50 52 66" fill="none" stroke="#92400e" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="52" y1="34" x2="52" y2="66" stroke="#e5e7eb" stroke-width="1.5"/>
    <line x1="44" y1="50" x2="66" y2="50" stroke="#78350f" stroke-width="2.5"/>
  `),
  archer_2: wrapStickerSvg(`
    <ellipse cx="38" cy="54" rx="11" ry="13" fill="#fef3c7" stroke="${INK}" stroke-width="3"/>
    <path d="M18 38 C18 14, 58 14, 58 38 Z" fill="#15803d" stroke="${INK}" stroke-width="3"/>
    <path d="M24 20 L38 11 L52 20" fill="none" stroke="#facc15" stroke-width="3" stroke-linecap="round"/>
    <circle cx="30" cy="27" r="3.8" fill="#fef08a"/>
    <circle cx="46" cy="27" r="3.5" fill="#fef08a"/>
    <ellipse cx="42" cy="43" rx="5.5" ry="2.5" fill="${INK}"/>
    <path d="M52 32 Q68 50 52 68" fill="none" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>
    <line x1="52" y1="32" x2="52" y2="68" stroke="#fef08a" stroke-width="1.5"/>
  `),
  knight_1: wrapStickerSvg(`
    <ellipse cx="38" cy="54" rx="13" ry="15" fill="#e2e8f0" stroke="${INK}" stroke-width="3"/>
    <path d="M14 38 C14 12, 62 12, 62 38 Z" fill="#991b1b" stroke="${INK}" stroke-width="3.2"/>
    <rect x="24" y="34" width="28" height="7" rx="3" fill="#94a3b8" stroke="${INK}" stroke-width="2"/>
    <circle cx="31" cy="24" r="4" fill="#fecaca"/>
    <circle cx="46" cy="24" r="4" fill="#fecaca"/>
    <path d="M18 46 L32 46 L30 62 L25 67 L20 62 Z" fill="#64748b" stroke="${INK}" stroke-width="2.5"/>
    <line x1="50" y1="56" x2="71" y2="28" stroke="#e2e8f0" stroke-width="5.5" stroke-linecap="round"/>
    <line x1="50" y1="56" x2="71" y2="28" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
  `),
  knight_2: wrapStickerSvg(`
    <ellipse cx="38" cy="54" rx="14" ry="15" fill="#cbd5e1" stroke="${INK}" stroke-width="3"/>
    <path d="M13 38 C13 10, 63 10, 63 38 Z" fill="#7f1d1d" stroke="${INK}" stroke-width="3.2"/>
    <polygon points="30,14 38,5 46,14" fill="#facc15" stroke="${INK}" stroke-width="2"/>
    <rect x="23" y="34" width="30" height="7" rx="3" fill="#facc15" stroke="${INK}" stroke-width="2"/>
    <path d="M17 45 L33 45 L31 63 L25 69 L19 63 Z" fill="#f59e0b" stroke="${INK}" stroke-width="2.5"/>
    <line x1="50" y1="56" x2="74" y2="26" stroke="#fef08a" stroke-width="6" stroke-linecap="round"/>
  `),
  wall_archer: wrapStickerSvg(`
    <ellipse cx="40" cy="52" rx="10" ry="12" fill="#f5deb3" stroke="${INK}" stroke-width="3"/>
    <path d="M22 38 C22 18, 58 18, 58 38 Z" fill="#22c55e" stroke="${INK}" stroke-width="3"/>
    <circle cx="33" cy="28" r="3.2" fill="#fff"/>
    <circle cx="46" cy="27" r="3" fill="#fff"/>
    <path d="M53 34 Q65 48 53 62" fill="none" stroke="#92400e" stroke-width="3.5" stroke-linecap="round"/>
  `),
  tower_mage: wrapStickerSvg(`
    <ellipse cx="38" cy="54" rx="10" ry="12" fill="#f5deb3" stroke="${INK}" stroke-width="3"/>
    <path d="M20 38 C20 14, 56 14, 56 38 Z" fill="#7c3aed" stroke="${INK}" stroke-width="3"/>
    <circle cx="31" cy="27" r="3.5" fill="#ede9fe"/>
    <circle cx="46" cy="26" r="3" fill="#ede9fe"/>
    <line x1="56" y1="64" x2="62" y2="24" stroke="#78350f" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="63" cy="21" r="6" fill="#c084fc" stroke="${INK}" stroke-width="2"/>
  `),
  castle_tower: wrapStickerSvg(`
    <rect x="20" y="26" width="56" height="62" rx="6" fill="#94a3b8" stroke="${INK}" stroke-width="3.5"/>
    <rect x="14" y="16" width="68" height="16" rx="3" fill="#cbd5e1" stroke="${INK}" stroke-width="3.5"/>
    <rect x="18" y="8" width="12" height="10" fill="#cbd5e1" stroke="${INK}" stroke-width="2.5"/>
    <rect x="42" y="8" width="12" height="10" fill="#cbd5e1" stroke="${INK}" stroke-width="2.5"/>
    <rect x="66" y="8" width="12" height="10" fill="#cbd5e1" stroke="${INK}" stroke-width="2.5"/>
    <rect x="41" y="42" width="14" height="22" rx="7" fill="#334155" stroke="${INK}" stroke-width="2.5"/>
  `, 96, 96),
  castle_wall: wrapStickerSvg(`
    <rect x="8" y="6" width="44" height="108" rx="4" fill="#94a3b8" stroke="${INK}" stroke-width="3.5"/>
    <line x1="8" y1="30" x2="52" y2="30" stroke="${INK}" stroke-width="2" opacity="0.4"/>
    <line x1="8" y1="58" x2="52" y2="58" stroke="${INK}" stroke-width="2" opacity="0.4"/>
    <line x1="8" y1="86" x2="52" y2="86" stroke="${INK}" stroke-width="2" opacity="0.4"/>
  `, 60, 120),
  swarmer: wrapStickerSvg(`
    <ellipse cx="42" cy="46" rx="18" ry="13" fill="#7e22ce" stroke="${INK}" stroke-width="3"/>
    <path d="M36 33 Q42 46 36 59" fill="none" stroke="${INK}" stroke-width="2.2"/>
    <circle cx="29" cy="43" r="3" fill="#fff" stroke="${INK}" stroke-width="1.5"/>
    <circle cx="29" cy="50" r="3" fill="#fff" stroke="${INK}" stroke-width="1.5"/>
    <line x1="34" y1="58" x2="30" y2="65" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    <line x1="43" y1="59" x2="42" y2="66" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    <line x1="52" y1="58" x2="54" y2="65" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
  `),
  tank: wrapStickerSvg(`
    <ellipse cx="44" cy="48" rx="26" ry="19" fill="#4c1d95" stroke="${INK}" stroke-width="3.5"/>
    <path d="M24 44 Q44 34 66 44" fill="none" stroke="#a78bfa" stroke-width="3"/>
    <path d="M26 53 Q44 46 64 53" fill="none" stroke="#a78bfa" stroke-width="2.5"/>
    <circle cx="24" cy="45" r="3.5" fill="#fde047" stroke="${INK}" stroke-width="1.5"/>
    <path d="M16 42 L10 38 M16 52 L10 56" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <line x1="32" y1="66" x2="28" y2="73" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="45" y1="67" x2="45" y2="74" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="58" y1="66" x2="62" y2="73" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>
  `, 88, 88),
  acid: wrapStickerSvg(`
    <ellipse cx="42" cy="47" rx="19" ry="14" fill="#6b21a8" stroke="${INK}" stroke-width="3"/>
    <circle cx="48" cy="43" r="8" fill="#84cc16" stroke="${INK}" stroke-width="2"/>
    <circle cx="38" cy="52" r="4" fill="#a3e635"/>
    <circle cx="27" cy="45" r="3" fill="#bef264" stroke="${INK}" stroke-width="1.5"/>
    <line x1="34" y1="60" x2="30" y2="67" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    <line x1="45" y1="61" x2="45" y2="68" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    <line x1="55" y1="59" x2="58" y2="66" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
  `),
  spiky_boss: wrapStickerSvg(`
    <polygon points="36,24 42,10 48,24" fill="#c084fc" stroke="${INK}" stroke-width="2.5"/>
    <polygon points="50,26 59,13 62,28" fill="#c084fc" stroke="${INK}" stroke-width="2.5"/>
    <polygon points="62,33 75,24 72,39" fill="#c084fc" stroke="${INK}" stroke-width="2.5"/>
    <ellipse cx="48" cy="52" rx="30" ry="22" fill="#581c87" stroke="${INK}" stroke-width="4"/>
    <circle cx="26" cy="48" r="4.5" fill="#ef4444" stroke="${INK}" stroke-width="1.5"/>
    <path d="M18 44 L8 38 M18 56 L8 62" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round"/>
    <line x1="32" y1="72" x2="26" y2="82" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <line x1="48" y1="74" x2="48" y2="84" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <line x1="64" y1="72" x2="70" y2="82" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
  `, 96, 96),
  proj_arrow: wrapStickerSvg(`
    <path d="M8 12 L48 12" stroke="#92400e" stroke-width="4" stroke-linecap="round"/>
    <path d="M12 12 L4 6 L14 9 Z" fill="#86efac" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M12 12 L4 18 L14 15 Z" fill="#dcfce7" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <polygon points="60,12 45,5 48,12 45,19" fill="#e2e8f0" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  `, 64, 24),
  proj_magic: wrapStickerSvg(`
    <circle cx="18" cy="18" r="8" fill="#c084fc" stroke="#f3e8ff" stroke-width="2.5"/>
  `, 36, 36),
  proj_acid: wrapStickerSvg(`
    <circle cx="18" cy="18" r="8" fill="#84cc16" stroke="#ecfccb" stroke-width="2.5"/>
  `, 36, 36),
  loot_coin: wrapStickerSvg(`
    <circle cx="24" cy="24" r="16" fill="#f4c158" stroke="${INK}" stroke-width="3"/>
    <circle cx="24" cy="24" r="10.5" fill="none" stroke="#faf6ee" stroke-width="2" stroke-dasharray="3.5 2.5"/>
    <text x="24" y="29" text-anchor="middle" font-family="'Trebuchet MS', sans-serif" font-weight="800" font-size="16" fill="#5a3a26">C</text>
  `, 48, 48),
  loot_spirit: wrapStickerSvg(`
    <circle cx="24" cy="24" r="15" fill="#7e4ea8" stroke="${INK}" stroke-width="2.8"/>
    <polygon points="24,10 34,24 24,38 14,24" fill="#38bdf8" stroke="#faf6ee" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="24,15 29,24 24,33 19,24" fill="#e0f2fe"/>
  `, 48, 48),
  grass_tuft: `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="24" viewBox="0 0 36 24">
    <path d="M8 22 Q6 12 2 8 Q10 12 13 22 M16 22 Q17 10 18 4 Q20 12 21 22 M25 22 Q28 12 34 9 Q29 14 28 22" fill="none" stroke="#365e1e" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
};

const CUSTOM_UNIT_URLS: Partial<Record<SpriteKey, string>> = {
  swordsman_1: './assets/units/swordsman.png',
  swordsman_2: './assets/units/swordsman.png',
  archer_1: './assets/units/archer.png',
  archer_2: './assets/units/archer.png',
  wall_archer: './assets/units/archer.png',
  knight_1: './assets/units/knight.png',
  knight_2: './assets/units/knight.png',
  tower_mage: './assets/units/wizard.png',
  swarmer: './assets/units/swarmer.png',
  tank: './assets/units/tank.png',
  acid: './assets/units/acid.png',
  spiky_boss: './assets/units/spiky_boss.png',
};

export async function loadSpriteAtlas(): Promise<SpriteAtlas> {
  const atlas: SpriteAtlas = {};
  const entries = Object.entries(RAW_SVGS) as Array<[SpriteKey, string]>;

  await Promise.all(
    entries.map(
      ([key, svg]) =>
        new Promise<void>((resolve) => {
          const customUrl = CUSTOM_UNIT_URLS[key];
          const img = new Image();
          img.onload = () => {
            atlas[key] = img;
            resolve();
          };
          img.onerror = () => {
            if (customUrl) {
              const fallback = new Image();
              fallback.onload = () => {
                atlas[key] = fallback;
                resolve();
              };
              fallback.onerror = () => resolve();
              fallback.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
            } else {
              resolve();
            }
          };
          img.src = customUrl ?? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        })
    )
  );

  return atlas;
}
