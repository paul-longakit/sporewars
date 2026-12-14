import type { BatchGrid, EnemyKind, UnitKind } from './types';

export const WORLD_HEIGHT = 720;
export const PLAY_TOP_Y = 120;
export const PLAY_BOTTOM_Y = 620;
export const CASTLE_WALL_X = 110;
export const CASTLE_GATE_X = 165;
export const BATTLEFIELD_MIN_X = 210;
export const BATTLEFIELD_MAX_X = 2250;
export const FORTRESS_MAX_HP = 500;

export const BASE_DEPLOY_INTERVAL = 10;
export const DEPLOY_INTERVAL_REDUCTION_PER_LVL = 0.8;
export const MIN_DEPLOY_INTERVAL = 4.0;

export const MAX_BATCH_ROWS = 20;
export const MAX_BATCH_COLS = 10;

export interface UnitStats {
  kind: UnitKind;
  label: string;
  cost: number;
  hp: number;
  dmg: number;
  aps: number;
  range: number;
  speed: number;
  radius: number;
  armor: number;
  armorPierce: number;
  projectileSpeed?: number;
  role: 'melee' | 'ranged';
  shortDesc: string;
}

export const UNIT_STATS: Record<UnitKind, UnitStats> = {
  swordsman: {
    kind: 'swordsman',
    label: 'Swordsman',
    cost: 10,
    hp: 60,
    dmg: 12,
    aps: 1.0,
    range: 28,
    speed: 78,
    radius: 14,
    armor: 0,
    armorPierce: 1,
    role: 'melee',
    shortDesc: 'Cheap frontline. Even 1v1 vs Swarmer.',
  },
  archer: {
    kind: 'archer',
    label: 'Archer',
    cost: 18,
    hp: 36,
    dmg: 62,
    aps: 0.9,
    range: 225,
    speed: 72,
    radius: 13,
    armor: 0,
    armorPierce: 1,
    projectileSpeed: 920,
    role: 'ranged',
    shortDesc: '1-hits Swarmers. Outranges Acid Beetles.',
  },
  knight: {
    kind: 'knight',
    label: 'Knight',
    cost: 45,
    hp: 380,
    dmg: 66,
    aps: 1.05,
    range: 34,
    speed: 68,
    radius: 17,
    armor: 8,
    armorPierce: 2.0,
    role: 'melee',
    shortDesc: '1-hits Swarmers (handles 10). Pierces Tanks.',
  },
};

export interface EnemyStats {
  kind: EnemyKind;
  label: string;
  coinDrop: number;
  hp: number;
  dmg: number;
  aps: number;
  range: number;
  speed: number;
  radius: number;
  armor: number;
  aoeRadius?: number;
  projectileSpeed?: number;
  thorns?: number;
  role: 'melee' | 'ranged';
  isLargeOnRadar: boolean;
}

export const ENEMY_STATS: Record<EnemyKind, EnemyStats> = {
  swarmer: {
    kind: 'swarmer',
    label: 'Swarmer Beetle',
    coinDrop: 4,
    hp: 60,
    dmg: 12,
    aps: 1.0,
    range: 26,
    speed: 88,
    radius: 13,
    armor: 0,
    role: 'melee',
    isLargeOnRadar: false,
  },
  tank: {
    kind: 'tank',
    label: 'Tank Beetle',
    coinDrop: 16,
    hp: 200,
    dmg: 14,
    aps: 0.75,
    range: 30,
    speed: 48,
    radius: 20,
    armor: 6,
    role: 'melee',
    isLargeOnRadar: true,
  },
  acid: {
    kind: 'acid',
    label: 'Acid Beetle',
    coinDrop: 14,
    hp: 95,
    dmg: 16,
    aps: 0.6,
    range: 150,
    speed: 58,
    radius: 15,
    armor: 0,
    aoeRadius: 52,
    projectileSpeed: 580,
    role: 'ranged',
    isLargeOnRadar: false,
  },
  spiky_boss: {
    kind: 'spiky_boss',
    label: 'Spiky Beetle Boss',
    coinDrop: 150,
    hp: 1600,
    dmg: 44,
    aps: 0.7,
    range: 42,
    speed: 36,
    radius: 30,
    armor: 10,
    thorns: 10,
    role: 'melee',
    isLargeOnRadar: true,
  },
};

export const CASTLE_DEFENDER_STATS = {
  wallArcher: {
    dmg: 32,
    aps: 1.1,
    range: 440,
    projectileSpeed: 1020,
    maxCount: 6,
    baseCost: 50,
    costStep: 45,
  },
  towerMage: {
    dmg: 58,
    aps: 0.65,
    range: 600,
    aoeRadius: 46,
    projectileSpeed: 780,
    maxCount: 2,
    baseCost: 90,
    costStep: 80,
  },
};

export function getWallArcherStats(level: number): {
  count: number;
  upgradeTier: number;
  dmg: number;
  aps: number;
} {
  const count = Math.min(CASTLE_DEFENDER_STATS.wallArcher.maxCount, Math.max(0, level));
  const upgradeTier = Math.max(0, level - CASTLE_DEFENDER_STATS.wallArcher.maxCount);
  return {
    count,
    upgradeTier,
    dmg: Math.round(CASTLE_DEFENDER_STATS.wallArcher.dmg * (1 + upgradeTier * 0.22)),
    aps: CASTLE_DEFENDER_STATS.wallArcher.aps * (1 + upgradeTier * 0.06),
  };
}

export function getTowerMageStats(level: number): {
  count: number;
  upgradeTier: number;
  dmg: number;
  aps: number;
} {
  const count = Math.min(CASTLE_DEFENDER_STATS.towerMage.maxCount, Math.max(0, level));
  const upgradeTier = Math.max(0, level - CASTLE_DEFENDER_STATS.towerMage.maxCount);
  return {
    count,
    upgradeTier,
    dmg: Math.round(CASTLE_DEFENDER_STATS.towerMage.dmg * (1 + upgradeTier * 0.25)),
    aps: CASTLE_DEFENDER_STATS.towerMage.aps * (1 + upgradeTier * 0.06),
  };
}

export function getWallArcherY(index: number, count: number, maxRows = 5): number {
  const SCALE = 0.04;
  const TILE = 3.2;
  const centerY = (PLAY_TOP_Y + PLAY_BOTTOM_Y) * 0.5;
  const slotHalfZ = Math.max(5, maxRows) * 0.8;
  const armTiles = Math.max(2, Math.ceil((slotHalfZ + 0.8) / TILE - 0.5));
  const rampartSpanWorld = (armTiles * TILE - 1.4) / SCALE;
  return centerY - rampartSpanWorld + (2 * rampartSpanWorld * (index + 0.5)) / Math.max(1, count);
}

export function canUnlockNextBatch(batches: BatchGrid[]): boolean {
  if (batches.length === 0) return true;
  const latest = batches[batches.length - 1];
  return latest.rows >= MAX_BATCH_ROWS && latest.cols >= MAX_BATCH_COLS;
}

export function computeDamage(
  rawDmg: number,
  targetArmor: number,
  armorPierce = 1,
  ignoresArmor = false
): number {
  if (ignoresArmor) return Math.max(1, Math.round(rawDmg));
  if (armorPierce > 1 && targetArmor > 0) {
    return Math.max(1, Math.round(rawDmg * armorPierce));
  }
  return Math.max(2, Math.round(rawDmg - targetArmor));
}

export function getDeployInterval(deployTimerLevel: number): number {
  return Math.max(
    MIN_DEPLOY_INTERVAL,
    BASE_DEPLOY_INTERVAL - deployTimerLevel * DEPLOY_INTERVAL_REDUCTION_PER_LVL
  );
}

export function getGlobalUpgradeCost(level: number, base = 35, mult = 1.6): number {
  return Math.round(base * Math.pow(mult, level));
}

export function getWallArcherCost(currentCount: number): number {
  return (
    CASTLE_DEFENDER_STATS.wallArcher.baseCost +
    currentCount * CASTLE_DEFENDER_STATS.wallArcher.costStep
  );
}

export function getTowerMageCost(currentCount: number): number {
  return (
    CASTLE_DEFENDER_STATS.towerMage.baseCost +
    currentCount * CASTLE_DEFENDER_STATS.towerMage.costStep
  );
}

export function getBatchUnlockCost(currentBatchCount: number): number {
  return Math.round(80 * Math.pow(1.65, Math.max(0, currentBatchCount - 1)));
}

export function getExpandRowsCost(currentRows: number): number {
  return Math.round(25 + (currentRows - 5) * 12);
}

export function getExpandColsCost(currentCols: number): number {
  return Math.round(35 + (currentCols - 4) * 20);
}

export interface EntityAnimProfile {
  breathRate: number;
  breathAmp: number;
  strideFreq: number;
  walkHop: number;
  walkTilt: number;
  walkSquash: number;
  knockbackResist: number;
  attackKbForce: number;
  aimWindupSec: number;
}

export const ENTITY_ANIM_PROFILES: Record<UnitKind | EnemyKind, EntityAnimProfile> = {
  swordsman:  { breathRate: 3.1, breathAmp: 0.048, strideFreq: 11.2, walkHop: 0.120, walkTilt: 0.11, walkSquash: 0.10, knockbackResist: 0.15, attackKbForce: 115, aimWindupSec: 0 },
  archer:     { breathRate: 2.9, breathAmp: 0.045, strideFreq: 10.6, walkHop: 0.110, walkTilt: 0.10, walkSquash: 0.09, knockbackResist: 0.10, attackKbForce: 125, aimWindupSec: 0.16 },
  knight:     { breathRate: 2.4, breathAmp: 0.036, strideFreq:  8.2, walkHop: 0.075, walkTilt: 0.08, walkSquash: 0.08, knockbackResist: 0.55, attackKbForce: 165, aimWindupSec: 0 },
  swarmer:    { breathRate: 4.2, breathAmp: 0.050, strideFreq: 14.5, walkHop: 0.065, walkTilt: 0.07, walkSquash: 0.08, knockbackResist: 0.00, attackKbForce:  85, aimWindupSec: 0 },
  tank:       { breathRate: 2.1, breathAmp: 0.032, strideFreq:  6.4, walkHop: 0.045, walkTilt: 0.05, walkSquash: 0.07, knockbackResist: 0.78, attackKbForce: 140, aimWindupSec: 0 },
  acid:       { breathRate: 3.3, breathAmp: 0.055, strideFreq:  9.6, walkHop: 0.060, walkTilt: 0.07, walkSquash: 0.08, knockbackResist: 0.15, attackKbForce: 105, aimWindupSec: 0 },
  spiky_boss: { breathRate: 1.8, breathAmp: 0.035, strideFreq:  5.2, walkHop: 0.040, walkTilt: 0.04, walkSquash: 0.06, knockbackResist: 0.90, attackKbForce: 210, aimWindupSec: 0 },
};

export const WALL_ARCHER_AIM_WINDUP_SEC = 0.16;
export const WALL_ARCHER_KB_FORCE = 115;
export const TOWER_MAGE_KB_FORCE = 145;
