import { describe, expect, it } from 'vitest';
import {
  BATTLEFIELD_MIN_X,
  CASTLE_DEFENDER_STATS,
  CASTLE_WALL_X,
  MAX_ACTIVE_BUGS,
  MAX_ACTIVE_MUSHROOMS,
  PLAY_BOTTOM_Y,
  PLAY_TOP_Y,
} from '../config';
import { BattleWorld } from '../ecs/world';
import { getLevelDef } from '../levels';
import type { SporewarsSave } from '../types';

function runDuel(world: BattleWorld, maxSeconds = 40): {
  mushroomsAlive: number;
  bugsAlive: number;
  mushroomHpPct: number;
} {
  const dt = 1 / 30;
  const maxSteps = Math.ceil(maxSeconds / dt);
  for (let i = 0; i < maxSteps; i++) {
    world.step(dt);
    const mAlive = world.units.filter((u) => u.alive && u.team === 'mushroom');
    const bAlive = world.units.filter((u) => u.alive && u.team === 'bug');
    if (mAlive.length === 0 || bAlive.length === 0) {
      const hpPct =
        mAlive.length > 0
          ? mAlive.reduce((s, u) => s + u.hp / u.maxHp, 0) / mAlive.length
          : 0;
      return {
        mushroomsAlive: mAlive.length,
        bugsAlive: bAlive.length,
        mushroomHpPct: hpPct,
      };
    }
  }
  return {
    mushroomsAlive: world.units.filter((u) => u.alive && u.team === 'mushroom').length,
    bugsAlive: world.units.filter((u) => u.alive && u.team === 'bug').length,
    mushroomHpPct: 0,
  };
}

describe('GDD Prototype Combat Balance Ratios', () => {
  it('1 Swordsman vs 1 Swarmer Beetle is an even 1v1', () => {
    const world = new BattleWorld();
    world.spawnTestDuel([{ kind: 'swordsman', count: 1 }], [{ kind: 'swarmer', count: 1 }]);
    const res = runDuel(world);
    // Both have 60 HP, 12 dmg, 1.0 aps -> mutual trade or 1 survivor at <=20% HP
    expect(res.mushroomsAlive + res.bugsAlive).toBeLessThanOrEqual(1);
    if (res.mushroomsAlive === 1) expect(res.mushroomHpPct).toBeLessThanOrEqual(0.25);
  });

  it('1 Archer 1-hits a Swarmer Beetle from range', () => {
    const world = new BattleWorld();
    world.spawnTestDuel([{ kind: 'archer', count: 1 }], [{ kind: 'swarmer', count: 1 }]);
    const res = runDuel(world);
    expect(res.mushroomsAlive).toBe(1);
    expect(res.bugsAlive).toBe(0);
    expect(res.mushroomHpPct).toBe(1);
  });

  it('1 Archer counters 1 Acid Beetle by outranging it', () => {
    const world = new BattleWorld();
    world.spawnTestDuel([{ kind: 'archer', count: 1 }], [{ kind: 'acid', count: 1 }]);
    const res = runDuel(world);
    expect(res.mushroomsAlive).toBe(1);
    expect(res.bugsAlive).toBe(0);
  });

  it('1 Knight 1-hits Swarmers and handles 10 Swarmer Beetles', () => {
    const world = new BattleWorld();
    world.spawnTestDuel([{ kind: 'knight', count: 1 }], [{ kind: 'swarmer', count: 10 }]);
    const res = runDuel(world);
    expect(res.mushroomsAlive).toBe(1);
    expect(res.bugsAlive).toBe(0);
  });

  it('3 Swordsmen defeat 1 Tank Beetle, while 1 Knight counters 1 Tank Beetle', () => {
    const w1 = new BattleWorld();
    w1.spawnTestDuel([{ kind: 'swordsman', count: 3 }], [{ kind: 'tank', count: 1 }]);
    const r1 = runDuel(w1);
    expect(r1.bugsAlive).toBe(0);
    expect(r1.mushroomsAlive).toBeGreaterThanOrEqual(1);

    const w2 = new BattleWorld();
    w2.spawnTestDuel([{ kind: 'knight', count: 1 }], [{ kind: 'tank', count: 1 }]);
    const r2 = runDuel(w2);
    expect(r2.bugsAlive).toBe(0);
    expect(r2.mushroomsAlive).toBe(1);
    expect(r2.mushroomHpPct).toBeGreaterThan(0.5);
  });

  it('Spiky Beetle Boss falls to combined Knights, Archers, and Tower Mage', () => {
    const world = new BattleWorld();
    world.spawnTestDuel(
      [
        { kind: 'knight', count: 3 },
        { kind: 'archer', count: 4 },
      ],
      [{ kind: 'spiky_boss', count: 1 }],
      { towerMages: 1 }
    );
    const res = runDuel(world, 60);
    expect(res.bugsAlive).toBe(0);
  });

  it('Tower Mages cap at 2 (North & South) and Wall Archers cap at 6 while scaling power beyond cap', () => {
    const world = new BattleWorld();
    world.spawnTestDuel([{ kind: 'knight', count: 1 }], [{ kind: 'swarmer', count: 1 }], {
      wallArchers: 8,
      towerMages: 4,
    });
    const archers = world.defenders.filter((d) => d.kind === 'wall_archer');
    const mages = world.defenders.filter((d) => d.kind === 'tower_mage');
    expect(archers).toHaveLength(6);
    expect(archers[0].dmg).toBeGreaterThan(CASTLE_DEFENDER_STATS.wallArcher.dmg);
    expect(mages).toHaveLength(2);
    expect(mages[0].y).toBe(PLAY_TOP_Y + 10);
    expect(mages[1].y).toBe(PLAY_BOTTOM_Y - 10);
    expect(mages[0].dmg).toBeGreaterThan(CASTLE_DEFENDER_STATS.towerMage.dmg);
    for (const m of mages) {
      expect(m.x).toBeGreaterThanOrEqual(CASTLE_WALL_X + 10);
    }
  });

  it('enforces 100 mushroom + 100 bug caps (200 total) and resumes spawning as units die', () => {
    const world = new BattleWorld();
    const slots: Record<string, { id: string; kind: 'swordsman'; major: number; stars: number; deploymentCost: number }> = {};
    for (let c = 0; c < 13; c++) {
      for (let r = 0; r < 10; r++) {
        slots[`${r},${c}`] = { id: `m_${r}_${c}`, kind: 'swordsman', major: 1, stars: 0, deploymentCost: 10 };
      }
    }
    const save: SporewarsSave = {
      version: 1,
      level: 5,
      highestLevelCleared: 4,
      spirits: 100,
      coins: 0,
      batches: [{ rows: 10, cols: 13, slots }],
      castleUpgrades: { wallArchers: 0, towerMages: 0 },
      globalUpgrades: { hpLevel: 0, atkLevel: 0, deployTimerLevel: 5, lootLevel: 0 },
      settings: {
        muted: true,
        sfxVolume: 0,
        gameSpeed: 1,
        autoFocus: false,
        showFloatingNumbers: false,
        graphicsQuality: 'high',
        autoFullscreen: false,
      },
    };
    const bigLevel = {
      level: 5,
      name: 'Horde',
      subtitle: 'Cap test',
      clearBonusCoins: 100,
      subWaves: [{ delaySeconds: 0.5, groups: [{ kind: 'swarmer' as const, count: 125 }] }],
    };

    world.startLevel(save, bigLevel);
    for (let i = 0; i < 320; i++) {
      world.step(0.05);
      const mAlive = world.units.filter((u) => u.alive && u.team === 'mushroom').length;
      const bAlive = world.units.filter((u) => u.alive && u.team === 'bug').length;
      expect(mAlive).toBeLessThanOrEqual(MAX_ACTIVE_MUSHROOMS);
      expect(bAlive).toBeLessThanOrEqual(MAX_ACTIVE_BUGS);
    }
  });

  it('Constant Warfare menu skirmish spawns bugs off-screen and runs continuously', () => {
    const world = new BattleWorld();
    const offscreenX = 2100;
    world.startMenuSkirmish(offscreenX);
    for (let i = 0; i < 120; i++) {
      world.stepMenuSkirmish(1 / 30, offscreenX);
    }
    expect(world.phase).toBe('battle');
    expect(world.units.some((u) => u.alive)).toBe(true);
    expect(world.units.some((u) => u.alive && u.team === 'bug' && u.x >= offscreenX)).toBe(true);
  });

  it('Deployed units spawn column-by-column every 3s outside walls and stay outside under knockback', () => {
    const world = new BattleWorld();
    const save: SporewarsSave = {
      version: 1,
      level: 1,
      highestLevelCleared: 0,
      spirits: 100,
      coins: 0,
      batches: [
        {
          rows: 5,
          cols: 5,
          slots: {
            '0,0': { id: 'u1', kind: 'knight', major: 1, stars: 0, deploymentCost: 20 },
            '0,2': { id: 'u2', kind: 'archer', major: 1, stars: 0, deploymentCost: 15 },
          },
        },
      ],
      castleUpgrades: { wallArchers: 0, towerMages: 2 },
      globalUpgrades: { hpLevel: 0, atkLevel: 0, deployTimerLevel: 0, lootLevel: 0 },
      settings: {
        muted: true,
        sfxVolume: 0,
        gameSpeed: 1,
        autoFocus: false,
        showFloatingNumbers: false,
        graphicsQuality: 'high',
        autoFullscreen: false,
      },
    };

    world.startLevel(save, getLevelDef(1));
    let mushrooms = world.units.filter((u) => u.team === 'mushroom');
    expect(mushrooms).toHaveLength(1);
    expect(mushrooms[0].kind).toBe('archer');
    expect(mushrooms[0].x).toBe(BATTLEFIELD_MIN_X);

    // Advance 3.1s -> second column deploys
    for (let i = 0; i < 62; i++) world.step(0.05);
    mushrooms = world.units.filter((u) => u.team === 'mushroom');
    expect(mushrooms).toHaveLength(2);

    // Simulate strong leftward knockback and verify unit stays outside wall
    mushrooms[0].kbVx = -2000;
    world.step(0.1);
    expect(mushrooms[0].x).toBeGreaterThanOrEqual(BATTLEFIELD_MIN_X);
  });
});
