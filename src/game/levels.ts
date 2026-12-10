import type { EnemyKind } from './types';

export interface EnemyGroup {
  kind: EnemyKind;
  count: number;
}

export interface SubWaveDef {
  delaySeconds: number;
  groups: EnemyGroup[];
}

export interface LevelDef {
  level: number;
  name: string;
  subtitle: string;
  clearBonusCoins: number;
  subWaves: SubWaveDef[];
}

export const LEVELS: LevelDef[] = [
  {
    level: 1,
    name: 'Swarmer Vanguard',
    subtitle: 'Scout beetles probe the outer meadow.',
    clearBonusCoins: 35,
    subWaves: [
      { delaySeconds: 0.5, groups: [{ kind: 'swarmer', count: 6 }] },
      { delaySeconds: 8.0, groups: [{ kind: 'swarmer', count: 8 }] },
    ],
  },
  {
    level: 2,
    name: 'Armored Shell',
    subtitle: 'Heavy Tank Beetles lead the charge.',
    clearBonusCoins: 60,
    subWaves: [
      {
        delaySeconds: 0.5,
        groups: [
          { kind: 'tank', count: 2 },
          { kind: 'swarmer', count: 8 },
        ],
      },
      {
        delaySeconds: 10.0,
        groups: [
          { kind: 'tank', count: 2 },
          { kind: 'swarmer', count: 10 },
        ],
      },
    ],
  },
  {
    level: 3,
    name: 'Venom Tide',
    subtitle: 'Acid Beetles melt clumped melee lines.',
    clearBonusCoins: 90,
    subWaves: [
      {
        delaySeconds: 0.5,
        groups: [
          { kind: 'swarmer', count: 10 },
          { kind: 'acid', count: 3 },
        ],
      },
      {
        delaySeconds: 10.5,
        groups: [
          { kind: 'tank', count: 2 },
          { kind: 'swarmer', count: 10 },
          { kind: 'acid', count: 3 },
        ],
      },
    ],
  },
  {
    level: 4,
    name: 'Combined Horde',
    subtitle: 'Multi-wave assault — expand batches & castle defenses!',
    clearBonusCoins: 140,
    subWaves: [
      {
        delaySeconds: 0.5,
        groups: [
          { kind: 'tank', count: 2 },
          { kind: 'swarmer', count: 12 },
          { kind: 'acid', count: 2 },
        ],
      },
      {
        delaySeconds: 9.5,
        groups: [
          { kind: 'tank', count: 3 },
          { kind: 'swarmer', count: 12 },
          { kind: 'acid', count: 3 },
        ],
      },
      {
        delaySeconds: 19.0,
        groups: [
          { kind: 'tank', count: 2 },
          { kind: 'swarmer', count: 10 },
          { kind: 'acid', count: 3 },
        ],
      },
    ],
  },
  {
    level: 5,
    name: 'Spiky Overlord',
    subtitle: 'The Spiky Beetle Boss marches on your fortress!',
    clearBonusCoins: 300,
    subWaves: [
      {
        delaySeconds: 0.5,
        groups: [
          { kind: 'tank', count: 2 },
          { kind: 'swarmer', count: 14 },
          { kind: 'acid', count: 3 },
        ],
      },
      {
        delaySeconds: 10.0,
        groups: [
          { kind: 'tank', count: 3 },
          { kind: 'swarmer', count: 14 },
          { kind: 'acid', count: 4 },
        ],
      },
      {
        delaySeconds: 18.0,
        groups: [
          { kind: 'spiky_boss', count: 1 },
          { kind: 'tank', count: 1 },
          { kind: 'swarmer', count: 8 },
          { kind: 'acid', count: 1 },
        ],
      },
    ],
  },
];

export function getLevelDef(level: number): LevelDef {
  const idx = Math.max(0, Math.min(LEVELS.length - 1, level - 1));
  return LEVELS[idx];
}

export function getTotalBugsInLevel(def: LevelDef): number {
  let total = 0;
  for (const wave of def.subWaves) {
    for (const g of wave.groups) total += g.count;
  }
  return total;
}
