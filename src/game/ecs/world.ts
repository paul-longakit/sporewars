import {
  BATTLEFIELD_MAX_X,
  CASTLE_DEFENDER_STATS,
  CASTLE_GATE_X,
  CASTLE_WALL_X,
  ENEMY_STATS,
  FORTRESS_MAX_HP,
  PLAY_BOTTOM_Y,
  PLAY_TOP_Y,
  UNIT_STATS,
  computeDamage,
  getDeployInterval,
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
  lunge: number;
  walkPhase: number;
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
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface PendingBatch {
  batchIdx: number;
  units: Array<{ slotKey: string; unit: PlacedUnit; x: number; y: number }>;
}

interface PendingSubWave {
  triggerTime: number;
  groups: Array<{ kind: EnemyKind; count: number }>;
  spawned: boolean;
}

export function getSlotWorldPos(
  batchIdx: number,
  row: number,
  col: number,
  batch: BatchGrid
): { x: number; y: number } {
  const cellW = 40;
  const cellH = 40;
  const batchGap = 36;
  const rightEdge = -40 - batchIdx * (10 * cellW + batchGap);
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
  private pendingBatches: PendingBatch[] = [];
  private pendingSubWaves: PendingSubWave[] = [];
  private activeSave: SporewarsSave | null = null;
  private activeLevelDef: LevelDef | null = null;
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
    this.pendingBatches = [];
    this.pendingSubWaves = [];
    this.elapsed = 0;
    this.fortressHp = FORTRESS_MAX_HP;
    this.fortressMaxHp = FORTRESS_MAX_HP;
    this.bugsKilledThisRun = 0;
    this.spiritsRefundedThisRun = 0;
    this.coinsEarnedThisRun = 0;
    this.survivorsReturned = 0;
  }

  startLevel(save: SporewarsSave, levelDef: LevelDef): void {
    this.resetContainers();
    this.activeSave = save;
    this.activeLevelDef = levelDef;
    this.phase = 'battle';
    this.deployInterval = getDeployInterval(save.globalUpgrades.deployTimerLevel);
    this.totalBugsInLevel = getTotalBugsInLevel(levelDef);

    // Build castle defenders
    const waCount = save.castleUpgrades.wallArchers;
    for (let i = 0; i < waCount; i++) {
      const y = PLAY_TOP_Y + 95 + ((PLAY_BOTTOM_Y - PLAY_TOP_Y - 190) * (i + 0.5)) / Math.max(1, waCount);
      this.defenders.push({
        kind: 'wall_archer',
        x: CASTLE_WALL_X + 4,
        y,
        dmg: CASTLE_DEFENDER_STATS.wallArcher.dmg,
        aps: CASTLE_DEFENDER_STATS.wallArcher.aps,
        range: CASTLE_DEFENDER_STATS.wallArcher.range,
        aoeRadius: 0,
        projectileSpeed: CASTLE_DEFENDER_STATS.wallArcher.projectileSpeed,
        ignoresArmor: false,
        cooldown: Math.random() * 0.4,
        lunge: 0,
      });
    }

    const tmCount = save.castleUpgrades.towerMages;
    for (let i = 0; i < tmCount; i++) {
      // All Tower Mages stationed on the North blue-roofed towers
      const y = PLAY_TOP_Y + 10;
      const x = CASTLE_WALL_X - i * 110;
      this.defenders.push({
        kind: 'tower_mage',
        x,
        y,
        dmg: CASTLE_DEFENDER_STATS.towerMage.dmg,
        aps: CASTLE_DEFENDER_STATS.towerMage.aps,
        range: CASTLE_DEFENDER_STATS.towerMage.range,
        aoeRadius: CASTLE_DEFENDER_STATS.towerMage.aoeRadius,
        projectileSpeed: CASTLE_DEFENDER_STATS.towerMage.projectileSpeed,
        ignoresArmor: true,
        cooldown: Math.random() * 0.5,
        lunge: 0,
      });
    }

    // Queue right-to-left batches
    for (let bIdx = 0; bIdx < save.batches.length; bIdx++) {
      const batch = save.batches[bIdx];
      const entries = Object.entries(batch.slots);
      if (entries.length === 0) continue;
      const units = entries.map(([slotKey, unit]) => {
        const [r, c] = slotKey.split(',').map(Number);
        const pos = getSlotWorldPos(bIdx, r, c, batch);
        return { slotKey, unit, x: pos.x, y: pos.y };
      });
      this.pendingBatches.push({ batchIdx: bIdx, units });
    }

    // Deploy rightmost batch immediately
    if (this.pendingBatches.length > 0) {
      const first = this.pendingBatches.shift()!;
      this.spawnBatch(first);
    }
    this.nextBatchTimer = this.pendingBatches.length > 0 ? this.deployInterval : 0;

    // Queue enemy sub-waves
    this.pendingSubWaves = levelDef.subWaves.map((w) => ({
      triggerTime: w.delaySeconds,
      groups: w.groups,
      spawned: false,
    }));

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

    for (let i = 0; i < (options?.wallArchers ?? 0); i++) {
      this.defenders.push({
        kind: 'wall_archer',
        x: CASTLE_WALL_X,
        y: 360,
        dmg: CASTLE_DEFENDER_STATS.wallArcher.dmg,
        aps: CASTLE_DEFENDER_STATS.wallArcher.aps,
        range: CASTLE_DEFENDER_STATS.wallArcher.range,
        aoeRadius: 0,
        projectileSpeed: CASTLE_DEFENDER_STATS.wallArcher.projectileSpeed,
        ignoresArmor: false,
        cooldown: 0,
        lunge: 0,
      });
    }
    for (let i = 0; i < (options?.towerMages ?? 0); i++) {
      this.defenders.push({
        kind: 'tower_mage',
        x: CASTLE_WALL_X - i * 110,
        y: PLAY_TOP_Y + 10,
        dmg: CASTLE_DEFENDER_STATS.towerMage.dmg,
        aps: CASTLE_DEFENDER_STATS.towerMage.aps,
        range: CASTLE_DEFENDER_STATS.towerMage.range,
        aoeRadius: CASTLE_DEFENDER_STATS.towerMage.aoeRadius,
        projectileSpeed: CASTLE_DEFENDER_STATS.towerMage.projectileSpeed,
        ignoresArmor: true,
        cooldown: 0,
        lunge: 0,
      });
    }
  }

  private spawnBatch(batch: PendingBatch): void {
    for (const item of batch.units) {
      const spawnX = Math.max(CASTLE_GATE_X + 12, item.x + 210);
      this.spawnMushroom(item.unit, spawnX, item.y, batch.batchIdx, item.slotKey);
    }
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
      lunge: 0,
      walkPhase: Math.random() * Math.PI * 2,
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
      lunge: 0,
      walkPhase: Math.random() * Math.PI * 2,
      major: 1,
      stars: 0,
      deploymentCost: 0,
      coinDrop: base.coinDrop,
      isLargeOnRadar: base.isLargeOnRadar,
      originBatchIdx: -1,
      originSlotKey: '',
    });
  }

  private spawnSubWave(wave: PendingSubWave): void {
    wave.spawned = true;
    let idx = 0;
    for (const group of wave.groups) {
      for (let i = 0; i < group.count; i++) {
        const laneY =
          PLAY_TOP_Y +
          50 +
          ((PLAY_BOTTOM_Y - PLAY_TOP_Y - 100) * ((idx * 37) % 100)) / 100;
        const spawnX = BATTLEFIELD_MAX_X - 80 + Math.floor(idx / 6) * 34;
        this.spawnEnemy(group.kind, spawnX, laneY);
        idx++;
      }
    }
  }

  step(dt: number): void {
    if (this.phase !== 'battle') return;
    const clampedDt = Math.min(dt, 0.05);
    this.elapsed += clampedDt;

    // 1. Batch deployment timer
    if (this.pendingBatches.length > 0) {
      this.nextBatchTimer -= clampedDt;
      if (this.nextBatchTimer <= 0) {
        const next = this.pendingBatches.shift()!;
        this.spawnBatch(next);
        this.onSfx?.('wave');
        this.nextBatchTimer = this.pendingBatches.length > 0 ? this.deployInterval : 0;
      }
    }

    // 2. Enemy sub-waves
    for (const w of this.pendingSubWaves) {
      if (!w.spawned && this.elapsed >= w.triggerTime) {
        this.spawnSubWave(w);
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

      u.cooldown = Math.max(0, u.cooldown - clampedDt);
      u.hitFlash = Math.max(0, u.hitFlash - clampedDt);
      u.lunge = Math.max(0, u.lunge - clampedDt * 5);

      const targetMatch = this.grid.findNearest(
        u.x,
        u.y,
        950,
        (other) => other.team !== u.team
      );

      let moveX = 0;
      let moveY = 0;

      if (targetMatch) {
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
          // Attack!
          u.cooldown = 1 / u.aps;
          u.lunge = 1;
          if (u.role === 'melee') {
            const dmg = computeDamage(u.dmg, target.armor, u.armorPierce, false);
            this.applyDamage(target, dmg);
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
              this.applyDamage(u, target.thorns);
            }
            this.onSfx?.('sword');
          } else {
            const pKind = u.team === 'mushroom' ? 'arrow' : 'acid';
            const startZ = 18;
            const arcHeight = pKind === 'arrow' ? Math.min(64, Math.max(16, dist * 0.13)) : Math.min(72, Math.max(20, dist * 0.16));
            this.projectiles.push({
              id: this.nextId++,
              team: u.team,
              kind: pKind,
              x: u.x,
              y: u.y - 6,
              prevX: u.x,
              prevY: u.y - 6,
              z: startZ,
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
              life: 1.8,
            });
            this.onSfx?.(u.team === 'mushroom' ? 'arrow' : 'acid');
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
        const minD = u.radius + n.radius;
        if (d2 > 0.01 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const push = (minD - d) / minD;
          sepX += (sx / d) * push;
          sepY += (sy / d) * push;
        }
      }

      const vx = (moveX * u.speed + sepX * 55) * clampedDt;
      const vy = (moveY * u.speed + sepY * 55) * clampedDt;
      u.x = Math.max(CASTLE_WALL_X + 10, Math.min(BATTLEFIELD_MAX_X, u.x + vx));
      u.y = Math.max(PLAY_TOP_Y + 12, Math.min(PLAY_BOTTOM_Y - 12, u.y + vy));
      if (Math.abs(vx) + Math.abs(vy) > 0.1) {
        u.walkPhase += clampedDt * 12;
      }
    }

    // 5. Castle defenders
    for (const d of this.defenders) {
      d.cooldown = Math.max(0, d.cooldown - clampedDt);
      d.lunge = Math.max(0, d.lunge - clampedDt * 5);
      if (d.cooldown > 0) continue;

      const targetMatch = this.grid.findNearest(
        d.x,
        d.y,
        d.range,
        (e) => e.team === 'bug'
      );
      if (!targetMatch) continue;

      const target = targetMatch.entity;
      const dx = target.x - d.x;
      const dy = target.y - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      d.cooldown = 1 / d.aps;
      d.lunge = 1;
      const startZ = d.kind === 'wall_archer' ? 38 : 68;
      const arcHeight = d.kind === 'wall_archer' ? Math.min(72, Math.max(20, dist * 0.14)) : Math.min(86, Math.max(26, dist * 0.16));
      this.projectiles.push({
        id: this.nextId++,
        team: 'mushroom',
        kind: d.kind === 'wall_archer' ? 'arrow' : 'magic',
        x: d.x + 10,
        y: d.y - 6,
        prevX: d.x + 10,
        prevY: d.y - 6,
        z: startZ,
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
        life: 2.0,
      });
      this.onSfx?.(d.kind === 'wall_archer' ? 'arrow' : 'magic');
    }

    // 6. Projectiles (swept segment collision + smooth 3D arc + motion trail)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.prevX = p.x;
      p.prevY = p.y;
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
      let hit: { entity: CombatEntity; distSq: number } | null = null;
      for (let s = 1; s <= 3; s++) {
        const frac = s / 3;
        const sx = p.prevX + stepDx * frac;
        const sy = p.prevY + stepDy * frac;
        hit = this.grid.findNearest(sx, sy, 22, (e) => e.team === targetTeam);
        if (hit) break;
      }

      if (hit || p.life <= 0) {
        if (hit) {
          this.impactBursts.push({
            x: hit.entity.x,
            y: hit.entity.y,
            z: Math.max(10, p.z),
            kind: p.kind,
            radius: p.aoeRadius > 0 ? p.aoeRadius * 0.9 : 26,
            life: p.kind === 'arrow' ? 0.22 : 0.34,
            maxLife: p.kind === 'arrow' ? 0.22 : 0.34,
          });
          if (p.aoeRadius > 0) {
            const splash = this.grid.queryRadius(p.x, p.y, p.aoeRadius);
            for (const s of splash) {
              if (s.team !== targetTeam) continue;
              const dmg = computeDamage(p.dmg, s.armor, p.armorPierce, p.ignoresArmor);
              this.applyDamage(s, dmg);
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
            this.applyDamage(hit.entity, dmg);
          }
        }
        this.projectiles.splice(i, 1);
      }
    }

    // 7. Acid pools, impact bursts & floating effects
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
      fx.life -= clampedDt;
      if (fx.life <= 0) this.effects.splice(i, 1);
    }

    // 8. Check win / loss
    if (this.fortressHp <= 0) {
      this.phase = 'defeat';
      this.onSfx?.('defeat');
      return;
    }

    const allWavesSpawned = this.pendingSubWaves.every((w) => w.spawned);
    if (allWavesSpawned) {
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

  private applyDamage(target: CombatEntity, dmg: number): void {
    if (!target.alive) return;
    target.hp -= dmg;
    target.hitFlash = 0.12;
    if (target.hp > 0) return;

    target.alive = false;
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
          y: target.y - 14,
          vy: -38,
          text: `+${refund} Spirit`,
          color: '#38bdf8',
          life: 1.0,
          maxLife: 1.0,
        });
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
          y: target.y - 14,
          vy: -36,
          text: `+${coins}`,
          color: '#facc15',
          life: 0.9,
          maxLife: 0.9,
        });
      }
      this.onSfx?.('coin');
    }
  }

  private handleVictory(): void {
    this.phase = 'victory';
    // Count surviving mushrooms (they remain in their prep grid slots)
    let survivors = 0;
    for (const u of this.units) {
      if (u.alive && u.team === 'mushroom') survivors++;
    }
    this.survivorsReturned = survivors + this.pendingBatches.reduce((s, b) => s + b.units.length, 0);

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
    return this.pendingBatches.length;
  }

  getWaveProgress(): {
    spawned: number;
    total: number;
    nextWaveIn: number;
    hasBossInLevel: boolean;
  } {
    const total = this.pendingSubWaves.length;
    let spawned = 0;
    let nextWaveIn = 0;
    let foundNext = false;
    let hasBossInLevel = false;

    for (const w of this.pendingSubWaves) {
      if (w.groups.some((g) => g.kind === 'spiky_boss')) hasBossInLevel = true;
      if (w.spawned) {
        spawned++;
      } else if (!foundNext) {
        foundNext = true;
        nextWaveIn = Math.max(0, w.triggerTime - this.elapsed);
      }
    }

    return { spawned, total, nextWaveIn, hasBossInLevel };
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
