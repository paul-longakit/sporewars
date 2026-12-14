import {
  BATTLEFIELD_MAX_X,
  BATTLEFIELD_MIN_X,
  CASTLE_DEFENDER_STATS,
  CASTLE_WALL_X,
  ENEMY_STATS,
  ENTITY_ANIM_PROFILES,
  FORTRESS_MAX_HP,
  MAX_ACTIVE_BUGS,
  MAX_ACTIVE_MUSHROOMS,
  PLAY_BOTTOM_Y,
  PLAY_TOP_Y,
  TOWER_MAGE_KB_FORCE,
  UNIT_STATS,
  WALL_ARCHER_AIM_WINDUP_SEC,
  WALL_ARCHER_KB_FORCE,
  computeDamage,
  getDeployInterval,
  getTowerMageStats,
  getWallArcherStats,
  getWallArcherY,
} from '../config';
import { getTotalBugsInLevel, type LevelDef } from '../levels';
import { getTierMultipliers } from '../merge';
import type {
  BatchGrid,
  EnemyKind,
  GamePhase,
  PlacedUnit,
  RadarDot,
  SporewarsSave,
  UnitKind,
} from '../types';
import { SpatialGrid } from './spatialGrid';

export type SfxEvent =
  | 'arrow'
  | 'sword'
  | 'magic'
  | 'acid'
  | 'spirit'
  | 'coin'
  | 'wave'
  | 'victory'
  | 'defeat';

export interface CombatEntity {
  id: number;
  team: 'mushroom' | 'bug';
  kind: UnitKind | EnemyKind;
  role: 'melee' | 'ranged';
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  dmg: number;
  aps: number;
  range: number;
  speed: number;
  radius: number;
  armor: number;
  armorPierce: number;
  thorns: number;
  aoeRadius: number;
  projectileSpeed: number;
  cooldown: number;
  alive: boolean;
  hitFlash: number;
  hitRecoil: number;
  hitDirX: number;
  hitDirY: number;
  kbVx: number;
  kbVy: number;
  lunge: number;
  walkPhase: number;
  animTime: number;
  moveBlend: number;
  aimTime: number;
  aimDuration: number;
  pendingTargetId: number;
  aimTargetX: number;
  aimTargetY: number;
  major: number;
  stars: number;
  deploymentCost: number;
  coinDrop: number;
  isLargeOnRadar: boolean;
  originBatchIdx: number;
  originSlotKey: string;
}

export interface CastleDefenderEntity {
  kind: 'wall_archer' | 'tower_mage';
  x: number;
  y: number;
  dmg: number;
  aps: number;
  range: number;
  aoeRadius: number;
  projectileSpeed: number;
  ignoresArmor: boolean;
  cooldown: number;
  lunge: number;
  animTime: number;
  aimTime: number;
  aimDuration: number;
  pendingTargetId: number;
  aimTargetX: number;
  aimTargetY: number;
}

export interface ProjectileEntity {
  id: number;
  team: 'mushroom' | 'bug';
  kind: 'arrow' | 'magic' | 'acid';
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  z: number;
  prevZ: number;
  startZ: number;
  arcHeight: number;
  totalDist: number;
  traveled: number;
  trail: Array<{ x: number; y: number; z: number }>;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  dmg: number;
  aoeRadius: number;
  armorPierce: number;
  ignoresArmor: boolean;
  kbForce: number;
  life: number;
}

export interface ImpactBurst {
  x: number;
  y: number;
  z: number;
  kind: 'arrow' | 'magic' | 'acid' | 'melee';
  radius: number;
  life: number;
  maxLife: number;
}

export interface AcidPool {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface FloatingEffect {
  kind: 'spirit' | 'coin' | 'text';
  x: number;
  y: number;
  z: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface DyingEntity {
  id: number;
  team: 'mushroom' | 'bug';
  kind: UnitKind | EnemyKind;
  major: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fallRollSign: 1 | -1;
  age: number;
  duration: number;
  bounced: boolean;
}

export interface StuckArrow {
  id: number;
  x: number;
  y: number;
  z: number;
  pitchZ: number;
  life: number;
  maxLife: number;
}

export interface WorldLootDrop {
  id: number;
  kind: 'coin' | 'spirit';
  amount: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  settleTime: number;
  spinPhase: number;
  bounces: number;
}

export interface LootLaunchEvent {
  id: number;
  kind: 'coin' | 'spirit';
  amount: number;
  x: number;
  y: number;
  z: number;
}

export interface LootSpawnEvent {
  kind: 'coin' | 'spirit';
  amount: number;
}

interface PendingColumn {
  col: number;
  units: Array<{ slotKey: string; unit: PlacedUnit; y: number }>;
}

interface QueuedEnemy {
  kind: EnemyKind;
  waveIndex: number;
}

export function getSlotWorldPos(
  _batchIdx: number,
  row: number,
  col: number,
  batch: BatchGrid
): { x: number; y: number } {
  const cellW = 40;
  const cellH = 40;
  const rightEdge = -40;
  const gridWidth = batch.cols * cellW;
  const leftEdge = rightEdge - gridWidth;
  const gridHeight = batch.rows * cellH;
  const topEdge = (PLAY_TOP_Y + PLAY_BOTTOM_Y) * 0.5 - gridHeight * 0.5;
  return {
    x: leftEdge + col * cellW + cellW * 0.5,
    y: topEdge + row * cellH + cellH * 0.5,
  };
}

export class BattleWorld {
  phase: GamePhase = 'prep';
  units: CombatEntity[] = [];
  defenders: CastleDefenderEntity[] = [];
  projectiles: ProjectileEntity[] = [];
  acidPools: AcidPool[] = [];
  impactBursts: ImpactBurst[] = [];
  effects: FloatingEffect[] = [];
  dyingUnits: DyingEntity[] = [];
  stuckArrows: StuckArrow[] = [];
  lootDrops: WorldLootDrop[] = [];

  fortressHp = FORTRESS_MAX_HP;
  fortressMaxHp = FORTRESS_MAX_HP;

  elapsed = 0;
  nextBatchTimer = 0;
  deployInterval = 10;
  totalBugsInLevel = 0;
  bugsKilledThisRun = 0;
  spiritsRefundedThisRun = 0;
  coinsEarnedThisRun = 0;
  survivorsReturned = 0;

  private nextId = 1;
  private readonly grid = new SpatialGrid<CombatEntity>(80);
  private pendingColumns: PendingColumn[] = [];
  private waitingForMushroomCap = false;
  private pendingEnemyQueue: QueuedEnemy[] = [];
  private enemySpawnTimer = 0;
  private enemySpawnInterval = 1.25;
  private enemySquadSize = 3;
  private totalSubWavesCount = 0;
  private highestWaveSpawned = 0;
  private hasBossInActiveLevel = false;
  private enemySpawnCounter = 0;
  private spawnedLootQueue: LootSpawnEvent[] = [];
  private launchedLootQueue: LootLaunchEvent[] = [];
  private activeSave: SporewarsSave | null = null;
  private activeLevelDef: LevelDef | null = null;
  private isMenuSkirmish = false;
  private skirmishSpawnTimer = 0;
  private menuOffscreenX = 1950;
  private menuWaveCounter = 0;
  private onSfx?: (sfx: SfxEvent) => void;

  constructor(onSfx?: (sfx: SfxEvent) => void) {
    this.onSfx = onSfx;
  }

  private resetContainers(): void {
    this.units = [];
    this.defenders = [];
    this.projectiles = [];
    this.acidPools = [];
    this.impactBursts = [];
    this.effects = [];
    this.dyingUnits = [];
    this.stuckArrows = [];
    this.lootDrops = [];
    this.pendingColumns = [];
    this.waitingForMushroomCap = false;
    this.pendingEnemyQueue = [];
    this.enemySpawnTimer = 0;
    this.totalSubWavesCount = 0;
    this.highestWaveSpawned = 0;
    this.hasBossInActiveLevel = false;
    this.enemySpawnCounter = 0;
    this.spawnedLootQueue = [];
    this.launchedLootQueue = [];
    this.elapsed = 0;
    this.fortressHp = FORTRESS_MAX_HP;
    this.fortressMaxHp = FORTRESS_MAX_HP;
    this.bugsKilledThisRun = 0;
    this.spiritsRefundedThisRun = 0;
    this.coinsEarnedThisRun = 0;
    this.survivorsReturned = 0;
    this.isMenuSkirmish = false;
    this.skirmishSpawnTimer = 0;
    this.menuWaveCounter = 0;
  }

  startLevel(save: SporewarsSave, levelDef: LevelDef): void {
    this.resetContainers();
    this.activeSave = save;
    this.activeLevelDef = levelDef;
    this.phase = 'battle';
    this.deployInterval = getDeployInterval(save.globalUpgrades.deployTimerLevel);
    this.totalBugsInLevel = getTotalBugsInLevel(levelDef);

    // Build castle defenders (capped physically at 6 Wall Archers & 2 Tower Mages; levels beyond cap scale power)
    const maxRows = save.batches.reduce((m, b) => Math.max(m, b.rows), 5);
    const waStats = getWallArcherStats(save.castleUpgrades.wallArchers);
    for (let i = 0; i < waStats.count; i++) {
      const y = getWallArcherY(i, waStats.count, maxRows);
      this.defenders.push({
        kind: 'wall_archer',
        x: CASTLE_WALL_X + 10,
        y,
        dmg: waStats.dmg,
        aps: waStats.aps,
        range: CASTLE_DEFENDER_STATS.wallArcher.range,
        aoeRadius: 0,
        projectileSpeed: CASTLE_DEFENDER_STATS.wallArcher.projectileSpeed,
        ignoresArmor: false,
        cooldown: Math.random() * 0.4,
        lunge: 0,
        animTime: Math.random() * Math.PI * 2,
        aimTime: 0,
        aimDuration: 0,
        pendingTargetId: 0,
        aimTargetX: 0,
        aimTargetY: 0,
      });
    }

    const tmStats = getTowerMageStats(save.castleUpgrades.towerMages);
    for (let i = 0; i < tmStats.count; i++) {
      // Tower Mages stationed only on the two corner rook towers (1 North & 1 South)
      const isNorth = i % 2 === 0;
      const y = isNorth ? PLAY_TOP_Y + 10 : PLAY_BOTTOM_Y - 10;
      const x = CASTLE_WALL_X + 10;
      this.defenders.push({
        kind: 'tower_mage',
        x,
        y,
        dmg: tmStats.dmg,
        aps: tmStats.aps,
        range: CASTLE_DEFENDER_STATS.towerMage.range,
        aoeRadius: CASTLE_DEFENDER_STATS.towerMage.aoeRadius,
        projectileSpeed: CASTLE_DEFENDER_STATS.towerMage.projectileSpeed,
        ignoresArmor: true,
        cooldown: Math.random() * 0.5,
        lunge: 0,
        animTime: Math.random() * Math.PI * 2,
        aimTime: 0,
        aimDuration: 0,
        pendingTargetId: 0,
        aimTargetX: 0,
        aimTargetY: 0,
      });
    }

    // Queue right-to-left columns from the unified courtyard grid
    const courtyard = save.batches[0];
    if (courtyard) {
      const colsMap = new Map<number, Array<{ slotKey: string; unit: PlacedUnit; r: number; y: number }>>();
      for (const [slotKey, unit] of Object.entries(courtyard.slots)) {
        const [r, c] = slotKey.split(',').map(Number);
        if (!Number.isFinite(r) || !Number.isFinite(c)) continue;
        const pos = getSlotWorldPos(0, r, c, courtyard);
        const list = colsMap.get(c) ?? [];
        list.push({ slotKey, unit, r, y: pos.y });
        colsMap.set(c, list);
      }
      const sortedCols = Array.from(colsMap.keys()).sort((a, b) => b - a);
      for (const col of sortedCols) {
        const list = colsMap.get(col)!;
        list.sort((a, b) => a.r - b.r);
        this.pendingColumns.push({
          col,
          units: list.map(({ slotKey, unit, y }) => ({ slotKey, unit, y })),
        });
      }
    }

    // Deploy frontmost column immediately (respecting 100-mushroom cap)
    if (this.pendingColumns.length > 0) {
      this.deployFromPendingColumns();
    }
    this.nextBatchTimer = this.pendingColumns.length > 0 ? this.deployInterval : 0;

    // Flatten level sub-waves into a continuous enemy stream queue
    this.totalSubWavesCount = levelDef.subWaves.length;
    this.highestWaveSpawned = 0;
    this.hasBossInActiveLevel = levelDef.subWaves.some((w) =>
      w.groups.some((g) => g.kind === 'spiky_boss')
    );
    for (let wIdx = 0; wIdx < levelDef.subWaves.length; wIdx++) {
      const wave = levelDef.subWaves[wIdx];
      const rem = wave.groups.map((g) => ({ kind: g.kind, count: g.count }));
      // Bosses lead their wave if present
      for (const g of rem) {
        if (g.kind === 'spiky_boss') {
          while (g.count > 0) {
            this.pendingEnemyQueue.push({ kind: g.kind, waveIndex: wIdx });
            g.count--;
          }
        }
      }
      let added = true;
      while (added) {
        added = false;
        for (const g of rem) {
          if (g.count > 0) {
            this.pendingEnemyQueue.push({ kind: g.kind, waveIndex: wIdx });
            g.count--;
            added = true;
          }
        }
      }
    }
    this.enemySpawnTimer = 0.35;
    this.enemySpawnInterval = Math.max(0.85, 1.35 - (levelDef.level - 1) * 0.1);
    this.enemySquadSize = Math.min(6, 3 + Math.floor((levelDef.level - 1) / 2));

    this.onSfx?.('wave');
  }

  /**
   * Headless / Dev-drawer sandbox duel helper for verifying GDD balance ratios.
   */
  spawnTestDuel(
    mushrooms: Array<{ kind: UnitKind; count: number; major?: number; stars?: number }>,
    bugs: Array<{ kind: EnemyKind; count: number }>,
    options?: { towerMages?: number; wallArchers?: number }
  ): void {
    this.resetContainers();
    this.activeSave = null;
    this.activeLevelDef = null;
    this.phase = 'battle';
    this.totalBugsInLevel = bugs.reduce((s, b) => s + b.count, 0);

    let mIdx = 0;
    for (const group of mushrooms) {
      for (let i = 0; i < group.count; i++) {
        const row = mIdx % 8;
        const col = Math.floor(mIdx / 8);
        const x = 360 - col * 36 - (group.kind === 'archer' ? 110 : 0);
        const y = 260 + row * 32;
        this.spawnMushroom(
          {
            id: `test_${mIdx}`,
            kind: group.kind,
            major: group.major ?? 1,
            stars: group.stars ?? 0,
            deploymentCost: UNIT_STATS[group.kind].cost,
          },
          x,
          y,
          -1,
          ''
        );
        mIdx++;
      }
    }

    let bIdx = 0;
    for (const group of bugs) {
      for (let i = 0; i < group.count; i++) {
        const row = bIdx % 8;
        const col = Math.floor(bIdx / 8);
        const x = 620 + col * 36;
        const y = 260 + row * 32;
        this.spawnEnemy(group.kind, x, y);
        bIdx++;
      }
    }

    const waStats = getWallArcherStats(options?.wallArchers ?? 0);
    for (let i = 0; i < waStats.count; i++) {
      this.defenders.push({
        kind: 'wall_archer',
        x: CASTLE_WALL_X + 10,
        y: getWallArcherY(i, waStats.count, 5),
        dmg: waStats.dmg,
        aps: waStats.aps,
        range: CASTLE_DEFENDER_STATS.wallArcher.range,
        aoeRadius: 0,
        projectileSpeed: CASTLE_DEFENDER_STATS.wallArcher.projectileSpeed,
        ignoresArmor: false,
        cooldown: 0,
        lunge: 0,
        animTime: Math.random() * Math.PI * 2,
        aimTime: 0,
        aimDuration: 0,
        pendingTargetId: 0,
        aimTargetX: 0,
        aimTargetY: 0,
      });
    }
    const tmStats = getTowerMageStats(options?.towerMages ?? 0);
    for (let i = 0; i < tmStats.count; i++) {
      const isNorth = i % 2 === 0;
      this.defenders.push({
        kind: 'tower_mage',
        x: CASTLE_WALL_X + 10,
        y: isNorth ? PLAY_TOP_Y + 10 : PLAY_BOTTOM_Y - 10,
        dmg: tmStats.dmg,
        aps: tmStats.aps,
        range: CASTLE_DEFENDER_STATS.towerMage.range,
        aoeRadius: CASTLE_DEFENDER_STATS.towerMage.aoeRadius,
        projectileSpeed: CASTLE_DEFENDER_STATS.towerMage.projectileSpeed,
        ignoresArmor: true,
        cooldown: 0,
        lunge: 0,
        animTime: Math.random() * Math.PI * 2,
        aimTime: 0,
        aimDuration: 0,
        pendingTargetId: 0,
        aimTargetX: 0,
        aimTargetY: 0,
      });
    }
  }

  /**
   * Lightweight, endlessly looping AI-vs-AI battle for the Constant Warfare Main Menu.
   */
  startMenuSkirmish(offscreenRightX = 1950): void {
    this.resetContainers();
    this.activeSave = null;
    this.activeLevelDef = null;
    this.isMenuSkirmish = true;
    this.menuOffscreenX = Math.max(1750, offscreenRightX);
    this.phase = 'battle';
    this.totalBugsInLevel = 999;

    const waStats = getWallArcherStats(5);
    for (let i = 0; i < waStats.count; i++) {
      this.defenders.push({
        kind: 'wall_archer',
        x: CASTLE_WALL_X + 10,
        y: getWallArcherY(i, waStats.count, 5),
        dmg: waStats.dmg,
        aps: waStats.aps,
        range: CASTLE_DEFENDER_STATS.wallArcher.range,
        aoeRadius: 0,
        projectileSpeed: CASTLE_DEFENDER_STATS.wallArcher.projectileSpeed,
        ignoresArmor: false,
        cooldown: Math.random() * 0.5,
        lunge: 0,
        animTime: Math.random() * Math.PI * 2,
        aimTime: 0,
        aimDuration: 0,
        pendingTargetId: 0,
        aimTargetX: 0,
        aimTargetY: 0,
      });
    }
    const tmStats = getTowerMageStats(2);
    for (let i = 0; i < tmStats.count; i++) {
      this.defenders.push({
        kind: 'tower_mage',
        x: CASTLE_WALL_X + 10,
        y: i % 2 === 0 ? PLAY_TOP_Y + 10 : PLAY_BOTTOM_Y - 10,
        dmg: tmStats.dmg,
        aps: tmStats.aps,
        range: CASTLE_DEFENDER_STATS.towerMage.range,
        aoeRadius: CASTLE_DEFENDER_STATS.towerMage.aoeRadius,
        projectileSpeed: CASTLE_DEFENDER_STATS.towerMage.projectileSpeed,
        ignoresArmor: true,
        cooldown: Math.random() * 0.6,
        lunge: 0,
        animTime: Math.random() * Math.PI * 2,
        aimTime: 0,
        aimDuration: 0,
        pendingTargetId: 0,
        aimTargetX: 0,
        aimTargetY: 0,
      });
    }

    this.spawnSkirmishWave(true);
    this.skirmishSpawnTimer = 1.25;
  }

  stepMenuSkirmish(dt: number, offscreenRightX?: number): void {
    if (offscreenRightX !== undefined) {
      this.menuOffscreenX = Math.max(1750, offscreenRightX);
    }
    if (!this.isMenuSkirmish) {
      this.startMenuSkirmish(this.menuOffscreenX);
    }
    this.step(dt);
    this.fortressHp = FORTRESS_MAX_HP;

    // Drain any queued loot so it never accumulates in menu mode
    this.spawnedLootQueue.length = 0;
    this.launchedLootQueue.length = 0;
    this.lootDrops.length = 0;

    this.skirmishSpawnTimer -= Math.min(dt, 0.05);
    if (this.skirmishSpawnTimer <= 0) {
      this.skirmishSpawnTimer = 1.25;
      // Prune dead units to keep memory flat over long menu sessions
      if (this.units.length > 90) {
        this.units = this.units.filter((u) => u.alive);
      }
      this.spawnSkirmishWave(false);
    }
  }

  private spawnSkirmishWave(initial: boolean): void {
    const counts = this.countAliveByTeam();
    const mKinds: Array<'swordsman' | 'archer' | 'knight'> = [
      'knight',
      'swordsman',
      'swordsman',
      'archer',
      'archer',
    ];
    const mToSpawn = initial ? 18 : Math.max(0, Math.min(7, 26 - counts.mushrooms));
    for (let i = 0; i < mToSpawn; i++) {
      const kind = mKinds[(this.nextId + i) % mKinds.length];
      const y =
        PLAY_TOP_Y +
        55 +
        ((PLAY_BOTTOM_Y - PLAY_TOP_Y - 110) * ((i + 0.5) / Math.max(1, mToSpawn)));
      const x =
        BATTLEFIELD_MIN_X +
        (kind === 'archer' ? 12 : kind === 'knight' ? 88 : 48) +
        (initial ? 160 + (i % 4) * 38 : (i % 3) * 24);
      const major = (this.nextId + i) % 11 === 0 ? 2 : 1;
      const stars = major === 2 ? 0 : (this.nextId + i) % 4 === 0 ? 2 : 0;
      this.spawnMushroom(
        { id: `sk_${this.nextId}`, kind, major, stars, deploymentCost: 0 },
        x,
        y,
        0,
        '0,0'
      );
    }

    const bKinds: EnemyKind[] = ['swarmer', 'swarmer', 'swarmer', 'tank', 'acid'];
    const bToSpawn = initial ? 22 : Math.max(0, Math.min(9, 34 - counts.bugs));
    for (let i = 0; i < bToSpawn; i++) {
      const kind = bKinds[(this.nextId + i) % bKinds.length];
      const y =
        PLAY_TOP_Y +
        55 +
        ((PLAY_BOTTOM_Y - PLAY_TOP_Y - 110) * ((i + 0.5) / Math.max(1, bToSpawn)));
      const x =
        initial && i < 10
          ? 980 + (i % 4) * 52
          : this.menuOffscreenX + 40 + (i % 4) * 34;
      this.spawnEnemy(kind, x, y);
    }

    if (!initial && ++this.menuWaveCounter % 12 === 0) {
      const hasBoss = this.units.some((u) => u.alive && u.kind === 'spiky_boss');
      if (!hasBoss) {
        this.spawnEnemy('spiky_boss', this.menuOffscreenX + 60, (PLAY_TOP_Y + PLAY_BOTTOM_Y) * 0.5);
      }
    }
  }

  private countAliveByTeam(): { mushrooms: number; bugs: number } {
    let mushrooms = 0;
    let bugs = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.alive) continue;
      if (u.team === 'mushroom') mushrooms++;
      else bugs++;
    }
    return { mushrooms, bugs };
  }

  private deployFromPendingColumns(): boolean {
    const { mushrooms } = this.countAliveByTeam();
    if (mushrooms >= MAX_ACTIVE_MUSHROOMS) {
      this.waitingForMushroomCap = true;
      return false;
    }
    this.waitingForMushroomCap = false;
    const col = this.pendingColumns[0];
    if (!col) return false;

    const canSpawn = Math.min(col.units.length, MAX_ACTIVE_MUSHROOMS - mushrooms);
    for (let i = 0; i < canSpawn; i++) {
      const item = col.units.shift()!;
      this.spawnMushroom(item.unit, BATTLEFIELD_MIN_X, item.y, 0, item.slotKey);
    }

    if (col.units.length === 0) {
      this.pendingColumns.shift();
      return true;
    }
    this.waitingForMushroomCap = true;
    return false;
  }

  private spawnMushroom(
    placed: PlacedUnit,
    x: number,
    y: number,
    originBatchIdx: number,
    originSlotKey: string
  ): void {
    const base = UNIT_STATS[placed.kind];
    const mult = getTierMultipliers(placed.major, placed.stars);
    const globalHpMult = 1 + (this.activeSave?.globalUpgrades.hpLevel ?? 0) * 0.12;
    const globalAtkMult = 1 + (this.activeSave?.globalUpgrades.atkLevel ?? 0) * 0.12;

    const maxHp = Math.round(base.hp * mult.hpMult * globalHpMult);
    const dmg = Math.round(base.dmg * mult.dmgMult * globalAtkMult);

    this.units.push({
      id: this.nextId++,
      team: 'mushroom',
      kind: placed.kind,
      role: base.role,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: maxHp,
      maxHp,
      dmg,
      aps: base.aps,
      range: base.range,
      speed: base.speed,
      radius: base.radius,
      armor: base.armor,
      armorPierce: base.armorPierce,
      thorns: 0,
      aoeRadius: 0,
      projectileSpeed: base.projectileSpeed ?? 0,
      cooldown: Math.random() * 0.2,
      alive: true,
      hitFlash: 0,
      hitRecoil: 0,
      hitDirX: 0,
      hitDirY: 0,
      kbVx: 0,
      kbVy: 0,
      lunge: 0,
      walkPhase: Math.random() * Math.PI * 2,
      animTime: Math.random() * Math.PI * 2,
      moveBlend: 0,
      aimTime: 0,
      aimDuration: 0,
      pendingTargetId: 0,
      aimTargetX: 0,
      aimTargetY: 0,
      major: placed.major,
      stars: placed.stars,
      deploymentCost: placed.deploymentCost,
      coinDrop: 0,
      isLargeOnRadar: false,
      originBatchIdx,
      originSlotKey,
    });
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number): void {
    const base = ENEMY_STATS[kind];
    this.units.push({
      id: this.nextId++,
      team: 'bug',
      kind,
      role: base.role,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: base.hp,
      maxHp: base.hp,
      dmg: base.dmg,
      aps: base.aps,
      range: base.range,
      speed: base.speed,
      radius: base.radius,
      armor: base.armor,
      armorPierce: 1,
      thorns: base.thorns ?? 0,
      aoeRadius: base.aoeRadius ?? 0,
      projectileSpeed: base.projectileSpeed ?? 0,
      cooldown: Math.random() * 0.25,
      alive: true,
      hitFlash: 0,
      hitRecoil: 0,
      hitDirX: 0,
      hitDirY: 0,
      kbVx: 0,
      kbVy: 0,
      lunge: 0,
      walkPhase: Math.random() * Math.PI * 2,
      animTime: Math.random() * Math.PI * 2,
      moveBlend: 0,
      aimTime: 0,
      aimDuration: 0,
      pendingTargetId: 0,
      aimTargetX: 0,
      aimTargetY: 0,
      major: 1,
      stars: 0,
      deploymentCost: 0,
      coinDrop: base.coinDrop,
      isLargeOnRadar: base.isLargeOnRadar,
      originBatchIdx: -1,
      originSlotKey: '',
    });
  }

  step(dt: number): void {
    if (this.phase !== 'battle') return;
    const clampedDt = Math.min(dt, 0.05);
    this.elapsed += clampedDt;

    // 1. Column-by-column deployment timer (capped at 100 alive mushrooms)
    if (this.pendingColumns.length > 0) {
      this.nextBatchTimer = Math.max(0, this.nextBatchTimer - clampedDt);
      if (this.nextBatchTimer <= 0) {
        const finishedCol = this.deployFromPendingColumns();
        if (finishedCol) {
          this.onSfx?.('wave');
          this.nextBatchTimer = this.pendingColumns.length > 0 ? this.deployInterval : 0;
        }
      }
    }

    // 2. Continuous enemy stream (capped at 100 alive bugs)
    if (this.pendingEnemyQueue.length > 0) {
      this.enemySpawnTimer = Math.max(0, this.enemySpawnTimer - clampedDt);
      if (this.enemySpawnTimer <= 0) {
        const { bugs } = this.countAliveByTeam();
        if (bugs < MAX_ACTIVE_BUGS) {
          const toSpawn = Math.min(
            this.enemySquadSize,
            this.pendingEnemyQueue.length,
            MAX_ACTIVE_BUGS - bugs
          );
          for (let k = 0; k < toSpawn; k++) {
            const next = this.pendingEnemyQueue.shift()!;
            this.highestWaveSpawned = Math.max(this.highestWaveSpawned, next.waveIndex + 1);
            const laneY =
              PLAY_TOP_Y +
              42 +
              ((PLAY_BOTTOM_Y - PLAY_TOP_Y - 84) * ((this.enemySpawnCounter * 37) % 100)) / 100;
            const spawnX = BATTLEFIELD_MAX_X + 35 + (k % 3) * 28;
            this.spawnEnemy(next.kind, spawnX, laneY);
            this.enemySpawnCounter++;
          }
          this.enemySpawnTimer = this.enemySpawnInterval;
        }
      }
    }

    // 3. Rebuild spatial grid
    this.grid.clear();
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.alive) this.grid.insert(u);
    }

    // 4. Update units (steering + combat)
    const neighbors: CombatEntity[] = [];
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.alive) continue;

      const profile = ENTITY_ANIM_PROFILES[u.kind];
      u.animTime += clampedDt;
      u.cooldown = Math.max(0, u.cooldown - clampedDt);
      u.hitFlash = Math.max(0, u.hitFlash - clampedDt);
      u.hitRecoil = Math.max(0, u.hitRecoil - clampedDt * 5.2);
      u.lunge = Math.max(0, u.lunge - clampedDt * 5);

      const targetMatch = this.grid.findNearest(
        u.x,
        u.y,
        950,
        (other) => other.team !== u.team
      );

      let moveX = 0;
      let moveY = 0;

      // Archer upward-aim wind-up completion
      if (u.aimTime > 0) {
        u.aimTime -= clampedDt;
        if (targetMatch) {
          const t = targetMatch.entity;
          const dxT = t.x - u.x;
          const dyT = t.y - u.y;
          const distT = Math.hypot(dxT, dyT) || 1;
          if (u.role === 'ranged' && distT < u.range * 0.35 && u.team === 'mushroom') {
            moveX = (-dxT / distT) * 0.65;
            moveY = (-dyT / distT) * 0.65;
          }
        }
        if (u.aimTime <= 0) {
          let tx = u.aimTargetX;
          let ty = u.aimTargetY;
          if (u.pendingTargetId > 0) {
            const found = this.units.find((e) => e.id === u.pendingTargetId && e.alive);
            if (found) {
              tx = found.x;
              ty = found.y;
            } else if (targetMatch && targetMatch.distSq <= (u.range + 50) * (u.range + 50)) {
              tx = targetMatch.entity.x;
              ty = targetMatch.entity.y;
            }
          }
          const dx = tx - u.x;
          const dy = ty - u.y;
          const dist = Math.hypot(dx, dy) || 1;
          const startZ = 20;
          const arcHeight = Math.min(72, Math.max(20, dist * 0.16));
          this.projectiles.push({
            id: this.nextId++,
            team: u.team,
            kind: 'arrow',
            x: u.x,
            y: u.y - 6,
            prevX: u.x,
            prevY: u.y - 6,
            z: startZ,
            prevZ: startZ,
            startZ,
            arcHeight,
            totalDist: Math.max(1, dist),
            traveled: 0,
            trail: [{ x: u.x, y: u.y - 6, z: startZ }],
            targetX: tx,
            targetY: ty,
            vx: (dx / dist) * u.projectileSpeed,
            vy: (dy / dist) * u.projectileSpeed,
            dmg: u.dmg,
            aoeRadius: u.aoeRadius,
            armorPierce: u.armorPierce,
            ignoresArmor: false,
            kbForce: profile.attackKbForce,
            life: 1.8,
          });
          u.lunge = 0.65;
          u.cooldown = Math.max(0.05, 1 / u.aps - u.aimDuration);
          u.aimTime = 0;
          u.aimDuration = 0;
          u.pendingTargetId = 0;
          this.onSfx?.('arrow');
        }
      } else if (targetMatch) {
        const target = targetMatch.entity;
        const dx = target.x - u.x;
        const dy = target.y - u.y;
        const dist = Math.hypot(dx, dy) || 1;
        const effectiveRange = u.range + target.radius;

        if (u.role === 'ranged' && dist < u.range * 0.42 && u.team === 'mushroom') {
          // Back up slightly if bug gets too close
          moveX = (-dx / dist) * 0.7;
          moveY = (-dy / dist) * 0.7;
        } else if (dist > effectiveRange) {
          moveX = dx / dist;
          moveY = dy / dist;
        } else if (u.cooldown <= 0) {
          if (profile.aimWindupSec > 0) {
            // Enter upward-aim draw pose before firing
            u.aimTime = profile.aimWindupSec;
            u.aimDuration = profile.aimWindupSec;
            u.pendingTargetId = target.id;
            u.aimTargetX = target.x;
            u.aimTargetY = target.y;
          } else {
            // Attack immediately
            u.cooldown = 1 / u.aps;
            u.lunge = 1;
            if (u.role === 'melee') {
              const dmg = computeDamage(u.dmg, target.armor, u.armorPierce, false);
              this.applyDamage(target, dmg, dx / dist, dy / dist, profile.attackKbForce);
              this.impactBursts.push({
                x: target.x,
                y: target.y,
                z: 16,
                kind: 'melee',
                radius: 22,
                life: 0.2,
                maxLife: 0.2,
              });
              if (target.thorns > 0 && u.alive) {
                this.applyDamage(u, target.thorns, -dx / dist, -dy / dist, 75);
              }
              this.onSfx?.('sword');
            } else {
              const pKind = u.team === 'mushroom' ? 'arrow' : 'acid';
              const startZ = 18;
              const arcHeight =
                pKind === 'arrow'
                  ? Math.min(64, Math.max(16, dist * 0.13))
                  : Math.min(72, Math.max(20, dist * 0.16));
              this.projectiles.push({
                id: this.nextId++,
                team: u.team,
                kind: pKind,
                x: u.x,
                y: u.y - 6,
                prevX: u.x,
                prevY: u.y - 6,
                z: startZ,
                prevZ: startZ,
                startZ,
                arcHeight,
                totalDist: Math.max(1, dist),
                traveled: 0,
                trail: [{ x: u.x, y: u.y - 6, z: startZ }],
                targetX: target.x,
                targetY: target.y,
                vx: (dx / dist) * u.projectileSpeed,
                vy: (dy / dist) * u.projectileSpeed,
                dmg: u.dmg,
                aoeRadius: u.aoeRadius,
                armorPierce: u.armorPierce,
                ignoresArmor: false,
                kbForce: profile.attackKbForce,
                life: 1.8,
              });
              this.onSfx?.(u.team === 'mushroom' ? 'arrow' : 'acid');
            }
          }
        }
      } else if (u.team === 'mushroom') {
        // March right toward enemy territory
        moveX = 1;
      } else {
        // Bug marches left toward the Mushroom Fortress
        const distToWall = u.x - CASTLE_WALL_X;
        if (distToWall > u.range + 16) {
          moveX = -1;
        } else if (u.cooldown <= 0) {
          u.cooldown = 1 / u.aps;
          u.lunge = 1;
          this.fortressHp = Math.max(0, this.fortressHp - u.dmg);
        }
      }

      // Soft separation from nearby allies so armies fan out
      neighbors.length = 0;
      this.grid.queryRadius(u.x, u.y, u.radius * 2.1, neighbors);
      let sepX = 0;
      let sepY = 0;
      for (let j = 0; j < neighbors.length; j++) {
        const n = neighbors[j];
        if (n.id === u.id) continue;
        const sx = u.x - n.x;
        const sy = u.y - n.y;
        const d2 = sx * sx + sy * sy;
        const minD = (u.radius + n.radius) * 1.25;
        if (d2 > 0.01 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const push = (minD - d) / minD;
          sepX += (sx / d) * push;
          sepY += (sy / d) * push;
        }
      }

      const oldX = u.x;
      const oldY = u.y;
      const moveVx = moveX * u.speed + sepX * 95;
      const moveVy = moveY * u.speed + sepY * 95;
      const stepX = (moveVx + u.kbVx) * clampedDt;
      const stepY = (moveVy + u.kbVy) * clampedDt;
      u.x = Math.max(BATTLEFIELD_MIN_X, Math.min(Math.max(BATTLEFIELD_MAX_X, u.x), u.x + stepX));
      u.y = Math.max(PLAY_TOP_Y + 12, Math.min(PLAY_BOTTOM_Y - 12, u.y + stepY));

      const kbDecay = Math.exp(-14 * clampedDt);
      u.kbVx *= kbDecay;
      u.kbVy *= kbDecay;
      if (Math.hypot(u.kbVx, u.kbVy) < 1) {
        u.kbVx = 0;
        u.kbVy = 0;
      }

      const moveDist = Math.hypot(moveVx * clampedDt, moveVy * clampedDt);
      const actualDist = Math.hypot(u.x - oldX, u.y - oldY);
      const effDist = Math.min(moveDist, actualDist);
      const isMoving = effDist > 0.12 && u.aimTime <= 0;
      u.moveBlend += ((isMoving ? 1 : 0) - u.moveBlend) * (1 - Math.exp(-12 * clampedDt));
      if (isMoving) {
        const speedRatio = Math.min(1.4, effDist / Math.max(0.001, u.speed * clampedDt));
        u.walkPhase += speedRatio * profile.strideFreq * clampedDt;
      }
    }

    // 5. Castle defenders
    for (const d of this.defenders) {
      d.animTime += clampedDt;
      d.cooldown = Math.max(0, d.cooldown - clampedDt);
      d.lunge = Math.max(0, d.lunge - clampedDt * 5);

      if (d.aimTime > 0) {
        d.aimTime -= clampedDt;
        if (d.aimTime <= 0) {
          let tx = d.aimTargetX;
          let ty = d.aimTargetY;
          if (d.pendingTargetId > 0) {
            const found = this.units.find((e) => e.id === d.pendingTargetId && e.alive);
            if (found) {
              tx = found.x;
              ty = found.y;
            } else {
              const fallback = this.grid.findNearest(d.x, d.y, d.range + 60, (e) => e.team === 'bug');
              if (fallback) {
                tx = fallback.entity.x;
                ty = fallback.entity.y;
              }
            }
          }
          const dx = tx - d.x;
          const dy = ty - d.y;
          const dist = Math.hypot(dx, dy) || 1;
          const startZ = 40;
          const arcHeight = Math.min(80, Math.max(24, dist * 0.16));
          this.projectiles.push({
            id: this.nextId++,
            team: 'mushroom',
            kind: 'arrow',
            x: d.x + 10,
            y: d.y - 6,
            prevX: d.x + 10,
            prevY: d.y - 6,
            z: startZ,
            prevZ: startZ,
            startZ,
            arcHeight,
            totalDist: Math.max(1, dist),
            traveled: 0,
            trail: [{ x: d.x + 10, y: d.y - 6, z: startZ }],
            targetX: tx,
            targetY: ty,
            vx: (dx / dist) * d.projectileSpeed,
            vy: (dy / dist) * d.projectileSpeed,
            dmg: d.dmg,
            aoeRadius: d.aoeRadius,
            armorPierce: 1,
            ignoresArmor: d.ignoresArmor,
            kbForce: WALL_ARCHER_KB_FORCE,
            life: 2.0,
          });
          d.lunge = 0.65;
          d.cooldown = Math.max(0.05, 1 / d.aps - d.aimDuration);
          d.aimTime = 0;
          d.aimDuration = 0;
          d.pendingTargetId = 0;
          this.onSfx?.('arrow');
        }
        continue;
      }

      if (d.cooldown > 0) continue;

      const targetMatch = this.grid.findNearest(
        d.x,
        d.y,
        d.range,
        (e) => e.team === 'bug'
      );
      if (!targetMatch) continue;

      const target = targetMatch.entity;
      if (d.kind === 'wall_archer') {
        d.aimTime = WALL_ARCHER_AIM_WINDUP_SEC;
        d.aimDuration = WALL_ARCHER_AIM_WINDUP_SEC;
        d.pendingTargetId = target.id;
        d.aimTargetX = target.x;
        d.aimTargetY = target.y;
        continue;
      }

      const dx = target.x - d.x;
      const dy = target.y - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      d.cooldown = 1 / d.aps;
      d.lunge = 1;
      const startZ = 68;
      const arcHeight = Math.min(86, Math.max(26, dist * 0.16));
      this.projectiles.push({
        id: this.nextId++,
        team: 'mushroom',
        kind: 'magic',
        x: d.x + 10,
        y: d.y - 6,
        prevX: d.x + 10,
        prevY: d.y - 6,
        z: startZ,
        prevZ: startZ,
        startZ,
        arcHeight,
        totalDist: Math.max(1, dist),
        traveled: 0,
        trail: [{ x: d.x + 10, y: d.y - 6, z: startZ }],
        targetX: target.x,
        targetY: target.y,
        vx: (dx / dist) * d.projectileSpeed,
        vy: (dy / dist) * d.projectileSpeed,
        dmg: d.dmg,
        aoeRadius: d.aoeRadius,
        armorPierce: 1,
        ignoresArmor: d.ignoresArmor,
        kbForce: TOWER_MAGE_KB_FORCE,
        life: 2.0,
      });
      this.onSfx?.('magic');
    }

    // 6. Projectiles (swept single-hit collision + 3D parabolic arc + grounded miss stop)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.prevX = p.x;
      p.prevY = p.y;
      p.prevZ = p.z;
      const stepDx = p.vx * clampedDt;
      const stepDy = p.vy * clampedDt;
      p.x += stepDx;
      p.y += stepDy;
      p.traveled += Math.hypot(stepDx, stepDy);
      p.life -= clampedDt;

      const tArc = Math.min(1, p.traveled / p.totalDist);
      p.z = Math.max(4, Math.sin(tArc * Math.PI) * p.arcHeight + (1 - tArc) * p.startZ);
      p.trail.push({ x: p.x, y: p.y, z: p.z });
      if (p.trail.length > 7) p.trail.shift();

      const targetTeam = p.team === 'mushroom' ? 'bug' : 'mushroom';
      const hitRadius = p.kind === 'arrow' ? 20 : 22;
      let hit: { entity: CombatEntity; distSq: number } | null = null;
      for (let s = 1; s <= 3; s++) {
        const frac = s / 3;
        const sx = p.prevX + stepDx * frac;
        const sy = p.prevY + stepDy * frac;
        hit = this.grid.findNearest(sx, sy, hitRadius, (e) => e.team === targetTeam);
        if (hit) break;
      }

      if (hit) {
        const pSpeed = Math.hypot(p.vx, p.vy) || 1;
        const pDirX = p.vx / pSpeed;
        const pDirY = p.vy / pSpeed;
        this.impactBursts.push({
          x: hit.entity.x,
          y: hit.entity.y,
          z: Math.max(10, p.z),
          kind: p.kind,
          radius: p.aoeRadius > 0 ? p.aoeRadius * 0.9 : 22,
          life: p.kind === 'arrow' ? 0.2 : 0.34,
          maxLife: p.kind === 'arrow' ? 0.2 : 0.34,
        });
        if (p.aoeRadius > 0) {
          const splash = this.grid.queryRadius(p.x, p.y, p.aoeRadius);
          for (const s of splash) {
            if (s.team !== targetTeam) continue;
            const sdx = s.x - p.x;
            const sdy = s.y - p.y;
            const sdist = Math.hypot(sdx, sdy) || 1;
            const dmg = computeDamage(p.dmg, s.armor, p.armorPierce, p.ignoresArmor);
            this.applyDamage(s, dmg, sdx / sdist, sdy / sdist, p.kbForce);
          }
          if (p.kind === 'acid') {
            this.acidPools.push({
              x: p.x,
              y: p.y,
              radius: p.aoeRadius * 0.75,
              life: 1.1,
              maxLife: 1.1,
            });
          }
        } else {
          const dmg = computeDamage(
            p.dmg,
            hit.entity.armor,
            p.armorPierce,
            p.ignoresArmor
          );
          this.applyDamage(hit.entity, dmg, pDirX, pDirY, p.kbForce);
        }
        this.projectiles.splice(i, 1);
      } else if (p.kind === 'arrow' && p.traveled >= p.totalDist) {
        const dx3 = p.x - p.prevX || p.vx * 0.016;
        const dy3 = p.y - p.prevY || p.vy * 0.016;
        const dz3 = p.z - p.prevZ;
        const pitchZ = Math.atan2(dz3 - dy3 * 0.45, dx3);
        if (this.stuckArrows.length >= 45) this.stuckArrows.shift();
        this.stuckArrows.push({
          id: this.nextId++,
          x: p.x,
          y: p.y,
          z: 5,
          pitchZ,
          life: 0.45,
          maxLife: 0.45,
        });
        this.projectiles.splice(i, 1);
      } else if (p.life <= 0) {
        this.projectiles.splice(i, 1);
      }
    }

    // 7. Visual entities (dying units, stuck arrows, loot drops, acid pools, bursts, floating effects)
    this.updateVisualEntities(clampedDt);

    // 7b. Prune dead units periodically during long battles
    if (this.units.length > 260) {
      this.units = this.units.filter((u) => u.alive);
    }

    // 8. Check win / loss (skipped during Constant Warfare menu skirmish)
    if (this.isMenuSkirmish) return;
    if (this.fortressHp <= 0) {
      this.phase = 'defeat';
      this.onSfx?.('defeat');
      return;
    }

    if (this.pendingEnemyQueue.length === 0) {
      let anyBugAlive = false;
      for (let i = 0; i < this.units.length; i++) {
        if (this.units[i].alive && this.units[i].team === 'bug') {
          anyBugAlive = true;
          break;
        }
      }
      if (!anyBugAlive) {
        this.handleVictory();
      }
    }
  }

  stepVisuals(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    this.updateVisualEntities(clampedDt);
  }

  drainSpawnedLoot(): LootSpawnEvent[] {
    if (this.spawnedLootQueue.length === 0) return [];
    const out = this.spawnedLootQueue;
    this.spawnedLootQueue = [];
    return out;
  }

  drainLaunchedLoot(): LootLaunchEvent[] {
    if (this.launchedLootQueue.length === 0) return [];
    const out = this.launchedLootQueue;
    this.launchedLootQueue = [];
    return out;
  }

  private updateVisualEntities(clampedDt: number): void {
    for (let i = this.dyingUnits.length - 1; i >= 0; i--) {
      const d = this.dyingUnits[i];
      d.age += clampedDt;
      if (d.age >= d.duration) {
        this.dyingUnits.splice(i, 1);
        continue;
      }
      d.x += d.vx * clampedDt;
      d.y += d.vy * clampedDt;
      const drag = Math.exp(-5.5 * clampedDt);
      d.vx *= drag;
      d.vy *= drag;
      d.vz -= 540 * clampedDt;
      d.z += d.vz * clampedDt;
      if (d.z <= 0) {
        d.z = 0;
        if (!d.bounced && d.vz < -45) {
          d.vz = -d.vz * 0.34;
          d.bounced = true;
        } else {
          d.vz = 0;
        }
      }
    }

    for (let i = this.stuckArrows.length - 1; i >= 0; i--) {
      this.stuckArrows[i].life -= clampedDt;
      if (this.stuckArrows[i].life <= 0) this.stuckArrows.splice(i, 1);
    }

    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.lootDrops[i];
      drop.age += clampedDt;
      drop.spinPhase += clampedDt * (drop.kind === 'coin' ? 11 : 5);
      if (drop.kind === 'coin') {
        drop.x += drop.vx * clampedDt;
        drop.y += drop.vy * clampedDt;
        drop.vz -= 560 * clampedDt;
        drop.z += drop.vz * clampedDt;
        if (drop.z <= 0) {
          drop.z = 0;
          drop.vx *= 0.62;
          drop.vy *= 0.62;
          if (drop.bounces < 2 && drop.vz < -45) {
            drop.vz = -drop.vz * 0.44;
            drop.bounces++;
          } else {
            drop.vz = 0;
            const groundDrag = Math.exp(-10 * clampedDt);
            drop.vx *= groundDrag;
            drop.vy *= groundDrag;
          }
        }
      } else {
        drop.z += drop.vz * clampedDt;
        drop.vz *= Math.exp(-1.8 * clampedDt);
        drop.x += (drop.vx + Math.sin(drop.age * 9 + drop.spinPhase) * 18) * clampedDt;
        drop.y += drop.vy * clampedDt;
      }

      if (drop.age >= drop.settleTime) {
        this.launchedLootQueue.push({
          id: drop.id,
          kind: drop.kind,
          amount: drop.amount,
          x: drop.x,
          y: drop.y,
          z: drop.z,
        });
        this.lootDrops.splice(i, 1);
      }
    }

    for (let i = this.acidPools.length - 1; i >= 0; i--) {
      this.acidPools[i].life -= clampedDt;
      if (this.acidPools[i].life <= 0) this.acidPools.splice(i, 1);
    }
    for (let i = this.impactBursts.length - 1; i >= 0; i--) {
      this.impactBursts[i].life -= clampedDt;
      if (this.impactBursts[i].life <= 0) this.impactBursts.splice(i, 1);
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.y += fx.vy * clampedDt;
      fx.z += 28 * clampedDt;
      fx.life -= clampedDt;
      if (fx.life <= 0) this.effects.splice(i, 1);
    }
  }

  private applyDamage(
    target: CombatEntity,
    dmg: number,
    hitDirX = 0,
    hitDirY = 0,
    kbForce = 90
  ): void {
    if (!target.alive) return;
    const dirX = hitDirX === 0 && hitDirY === 0 ? (target.team === 'bug' ? 1 : -1) : hitDirX;
    const dirY = hitDirY;

    target.hp -= dmg;
    target.hitFlash = 0.14;
    target.hitRecoil = 1.0;
    target.hitDirX = dirX;
    target.hitDirY = dirY;

    const profile = ENTITY_ANIM_PROFILES[target.kind];
    const impulse = kbForce * (1 - profile.knockbackResist);
    target.kbVx = Math.max(-240, Math.min(240, target.kbVx + dirX * impulse));
    target.kbVy = Math.max(-160, Math.min(160, target.kbVy + dirY * impulse * 0.55));

    if (target.hp > 0) return;

    target.alive = false;
    if (this.dyingUnits.length >= 90) this.dyingUnits.shift();
    const isHeavy = target.kind === 'spiky_boss' || target.kind === 'tank';
    const deathPush = isHeavy ? 75 : 155;
    this.dyingUnits.push({
      id: target.id,
      team: target.team,
      kind: target.kind,
      major: target.major,
      x: target.x,
      y: target.y,
      z: 8,
      vx: dirX * deathPush,
      vy: dirY * deathPush * 0.45 + (Math.random() - 0.5) * 35,
      vz: isHeavy ? 105 : 145 + Math.random() * 25,
      fallRollSign: dirX >= 0 ? -1 : 1,
      age: 0,
      duration: target.kind === 'spiky_boss' ? 0.78 : 0.55,
      bounced: false,
    });

    const showNumbers = this.activeSave?.settings.showFloatingNumbers ?? true;
    if (target.team === 'mushroom') {
      // Remove from prep grid & 100% Spirit refund
      if (this.activeSave && target.originBatchIdx >= 0 && target.originSlotKey) {
        const batch = this.activeSave.batches[target.originBatchIdx];
        if (batch) delete batch.slots[target.originSlotKey];
      }
      const refund = target.deploymentCost;
      if (this.activeSave) this.activeSave.spirits += refund;
      this.spiritsRefundedThisRun += refund;
      if (showNumbers) {
        this.effects.push({
          kind: 'spirit',
          x: target.x,
          y: target.y - 10,
          z: 34,
          vy: -14,
          text: `+${refund}`,
          color: '#38bdf8',
          life: 0.95,
          maxLife: 0.95,
        });
      }
      if (refund > 0) {
        const count = refund >= 40 ? 3 : refund >= 18 ? 2 : 1;
        const baseAmt = Math.floor(refund / count);
        let rem = refund - baseAmt * count;
        for (let i = 0; i < count; i++) {
          const piece = baseAmt + (rem > 0 ? 1 : 0);
          if (rem > 0) rem--;
          if (piece <= 0) continue;
          this.pushLootDrop({
            id: this.nextId++,
            kind: 'spirit',
            amount: piece,
            x: target.x + (Math.random() - 0.5) * 16,
            y: target.y + (Math.random() - 0.5) * 10,
            z: 20 + i * 6,
            vx: (Math.random() - 0.5) * 24,
            vy: (Math.random() - 0.5) * 18,
            vz: 65 + i * 14,
            age: 0,
            settleTime: 0.42 + i * 0.08,
            spinPhase: Math.random() * Math.PI * 2,
            bounces: 0,
          });
        }
        this.spawnedLootQueue.push({ kind: 'spirit', amount: refund });
      }
      this.onSfx?.('spirit');
    } else {
      const lootMult = 1 + (this.activeSave?.globalUpgrades.lootLevel ?? 0) * 0.15;
      const coins = Math.max(1, Math.round(target.coinDrop * lootMult));
      if (this.activeSave) this.activeSave.coins += coins;
      this.coinsEarnedThisRun += coins;
      this.bugsKilledThisRun += 1;
      if (showNumbers) {
        this.effects.push({
          kind: 'coin',
          x: target.x,
          y: target.y - 10,
          z: 32,
          vy: -14,
          text: `+${coins}`,
          color: '#facc15',
          life: 0.9,
          maxLife: 0.9,
        });
      }
      const count =
        target.kind === 'spiky_boss'
          ? 8
          : Math.min(5, Math.max(1, Math.ceil(Math.sqrt(coins / 3))));
      const baseAmt = Math.floor(coins / count);
      let rem = coins - baseAmt * count;
      for (let i = 0; i < count; i++) {
        const piece = baseAmt + (rem > 0 ? 1 : 0);
        if (rem > 0) rem--;
        if (piece <= 0) continue;
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.7;
        const speed = (target.kind === 'spiky_boss' ? 60 : 38) + Math.random() * 48;
        this.pushLootDrop({
          id: this.nextId++,
          kind: 'coin',
          amount: piece,
          x: target.x,
          y: target.y,
          z: 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * 0.55,
          vz: 155 + Math.random() * 65,
          age: 0,
          settleTime: 0.56 + i * 0.07 + Math.random() * 0.08,
          spinPhase: Math.random() * Math.PI * 2,
          bounces: 0,
        });
      }
      this.spawnedLootQueue.push({ kind: 'coin', amount: coins });
      this.onSfx?.('coin');
    }
  }

  private pushLootDrop(drop: WorldLootDrop): void {
    if (this.lootDrops.length >= 140) {
      const evicted = this.lootDrops.shift()!;
      this.launchedLootQueue.push({
        id: evicted.id,
        kind: evicted.kind,
        amount: evicted.amount,
        x: evicted.x,
        y: evicted.y,
        z: evicted.z,
      });
    }
    this.lootDrops.push(drop);
  }

  private handleVictory(): void {
    this.phase = 'victory';
    // Count surviving mushrooms (they remain in their prep grid slots)
    let survivors = 0;
    for (const u of this.units) {
      if (u.alive && u.team === 'mushroom') survivors++;
    }
    this.survivorsReturned =
      survivors + this.pendingColumns.reduce((s, c) => s + c.units.length, 0);

    if (this.activeSave && this.activeLevelDef) {
      const bonus = this.activeLevelDef.clearBonusCoins;
      this.activeSave.coins += bonus;
      this.coinsEarnedThisRun += bonus;
      this.activeSave.highestLevelCleared = Math.max(
        this.activeSave.highestLevelCleared,
        this.activeLevelDef.level
      );
      if (this.activeLevelDef.level < 5) {
        this.activeSave.level = this.activeLevelDef.level + 1;
      }
    }
    this.onSfx?.('victory');
  }

  abortToPrep(): void {
    this.resetContainers();
    this.activeSave = null;
    this.activeLevelDef = null;
    this.phase = 'prep';
    this.totalBugsInLevel = 0;
    this.nextBatchTimer = 0;
  }

  getPendingBatchCount(): number {
    return this.pendingColumns.length;
  }

  isWaitingForMushroomCap(): boolean {
    return this.waitingForMushroomCap;
  }

  getWaveProgress(): {
    spawned: number;
    total: number;
    nextWaveIn: number;
    hasBossInLevel: boolean;
  } {
    return {
      spawned: this.highestWaveSpawned,
      total: this.totalSubWavesCount,
      nextWaveIn: this.pendingEnemyQueue.length > 0 ? this.enemySpawnTimer : 0,
      hasBossInLevel: this.hasBossInActiveLevel,
    };
  }

  getActiveBoss(): { name: string; hp: number; maxHp: number } | null {
    for (const u of this.units) {
      if (u.alive && u.team === 'bug' && u.kind === 'spiky_boss') {
        return {
          name: ENEMY_STATS.spiky_boss.label,
          hp: Math.max(0, Math.ceil(u.hp)),
          maxHp: u.maxHp,
        };
      }
    }
    return null;
  }

  getFrontlineBounds(): { minX: number; maxX: number; count: number } {
    let minX = BATTLEFIELD_MAX_X;
    let maxX = CASTLE_WALL_X;
    let count = 0;
    for (const u of this.units) {
      if (!u.alive) continue;
      count++;
      if (u.x < minX) minX = u.x;
      if (u.x > maxX) maxX = u.x;
    }
    return { minX, maxX, count };
  }

  getRadarDots(): RadarDot[] {
    const dots: RadarDot[] = [];
    for (const u of this.units) {
      if (!u.alive) continue;
      dots.push({
        xNorm: Math.max(0, Math.min(1, u.x / BATTLEFIELD_MAX_X)),
        yNorm: Math.max(0, Math.min(1, (u.y - PLAY_TOP_Y) / (PLAY_BOTTOM_Y - PLAY_TOP_Y))),
        team: u.team,
        large: u.isLargeOnRadar,
      });
    }
    return dots;
  }
}
