export type UnitKind = 'swordsman' | 'archer' | 'knight';
export type EnemyKind = 'swarmer' | 'tank' | 'acid' | 'spiky_boss';
export type GamePhase = 'prep' | 'battle' | 'victory' | 'defeat';
export type SelectionMode = 'single' | 'row' | 'col' | 'batch';
export type PrepTool = UnitKind | 'sell';
export type GraphicsQuality = 'auto' | 'high' | 'low';

export interface PlacedUnit {
  id: string;
  kind: UnitKind;
  major: number; // 1, 2, ...
  stars: number; // 0..4 (1.0 .. 1.4; 5th star evolves to 2.0)
  deploymentCost: number;
}

export interface BatchGrid {
  rows: number;
  cols: number;
  slots: Record<string, PlacedUnit>;
}

export interface CastleUpgrades {
  wallArchers: number;
  towerMages: number;
}

export interface GlobalUpgrades {
  hpLevel: number;
  atkLevel: number;
  deployTimerLevel: number;
  lootLevel: number;
}

export interface GameSettings {
  muted: boolean;
  sfxVolume: number; // 0..1
  gameSpeed: 1 | 2;
  autoFocus: boolean;
  showFloatingNumbers: boolean;
  graphicsQuality: GraphicsQuality;
  autoFullscreen: boolean;
}

export interface SporewarsSave {
  version: number;
  level: number;
  highestLevelCleared: number;
  spirits: number;
  coins: number;
  batches: BatchGrid[];
  castleUpgrades: CastleUpgrades;
  globalUpgrades: GlobalUpgrades;
  settings: GameSettings;
}

export interface RadarDot {
  xNorm: number; // 0..1 across full battlefield
  yNorm: number; // 0..1
  team: 'mushroom' | 'bug';
  large: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  level: number;
  levelName: string;
  levelSubtitle: string;
  highestLevelCleared: number;
  fortressHp: number;
  fortressMaxHp: number;
  spirits: number;
  coins: number;
  nextBatchTimer: number;
  deployInterval: number;
  pendingBatches: number;
  subWavesSpawned: number;
  totalSubWaves: number;
  nextSubWaveTimer: number;
  hasBossInLevel: boolean;
  boss: { name: string; hp: number; maxHp: number } | null;
  unitCapUsed: number;
  unitCapMax: number;
  aliveMushrooms: number;
  aliveBugs: number;
  totalBugsInLevel: number;
  bugsKilledThisRun: number;
  spiritsRefundedThisRun: number;
  coinsEarnedThisRun: number;
  survivorsReturned: number;
  radarDots: RadarDot[];
  viewportNorm: { start: number; width: number };
  autoFocus: boolean;
  gameSpeed: 1 | 2;
  muted: boolean;
  sfxVolume: number;
  showFloatingNumbers: boolean;
  graphicsQuality: GraphicsQuality;
  autoFullscreen: boolean;
}
