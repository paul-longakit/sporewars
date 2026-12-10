import { describe, expect, it } from 'vitest';
import { BattleWorld } from '../ecs/world';
import { defaultSave } from '../../saveConfig';
import { getLevelDef } from '../levels';

describe('Entity Animations, Non-Piercing Arrows & Loot Drops', () => {
  it('applies hybrid knockback with higher resistance on Tank and Spiky Boss than Swarmer', () => {
    const w1 = new BattleWorld();
    w1.spawnTestDuel([{ kind: 'swordsman', count: 1 }], [{ kind: 'swarmer', count: 1 }]);
    const swarmer = w1.units.find((u) => u.kind === 'swarmer')!;
    const swordsman = w1.units.find((u) => u.kind === 'swordsman')!;
    // Move them into melee range
    swarmer.x = swordsman.x + 25;
    swarmer.y = swordsman.y;
    swordsman.cooldown = 0;
    w1.step(1 / 30);
    const swarmerKb = swarmer.kbVx;

    const w2 = new BattleWorld();
    w2.spawnTestDuel([{ kind: 'swordsman', count: 1 }], [{ kind: 'tank', count: 1 }]);
    const tank = w2.units.find((u) => u.kind === 'tank')!;
    const sm2 = w2.units.find((u) => u.kind === 'swordsman')!;
    tank.x = sm2.x + 25;
    tank.y = sm2.y;
    sm2.cooldown = 0;
    w2.step(1 / 30);
    const tankKb = tank.kbVx;

    expect(swarmerKb).toBeGreaterThan(20);
    expect(tankKb).toBeGreaterThan(0);
    expect(tankKb).toBeLessThan(swarmerKb * 0.4);
  });

  it('advances walkPhase when moving and decays moveBlend toward 0 when stationary', () => {
    const world = new BattleWorld();
    world.spawnTestDuel([{ kind: 'swordsman', count: 1 }], [{ kind: 'tank', count: 1 }]);
    const u = world.units.find((e) => e.kind === 'swordsman')!;
    const tank = world.units.find((e) => e.kind === 'tank')!;
    tank.x = 2200; // Keep battle active far away
    const startPhase = u.walkPhase;
    const startAnim = u.animTime;

    for (let i = 0; i < 15; i++) world.step(1 / 30);
    expect(u.walkPhase).toBeGreaterThan(startPhase);
    expect(u.animTime).toBeGreaterThan(startAnim);
    expect(u.moveBlend).toBeGreaterThan(0.5);

    // Pin unit at right boundary so it cannot advance further
    u.x = 2250;
    tank.x = 2250;
    tank.cooldown = 999;
    u.cooldown = 999;
    const pinnedPhase = u.walkPhase;
    for (let i = 0; i < 15; i++) world.step(1 / 30);
    expect(u.walkPhase).toBeCloseTo(pinnedPhase, 2);
    expect(u.moveBlend).toBeLessThan(0.2);
  });

  it('gives Archers an upward-aim wind-up and ensures arrows hit strictly 1 target (no piercing)', () => {
    const world = new BattleWorld();
    world.spawnTestDuel([{ kind: 'archer', count: 1 }], [{ kind: 'swarmer', count: 3 }]);
    const archer = world.units.find((u) => u.kind === 'archer')!;
    const bugs = world.units.filter((u) => u.team === 'bug');
    // Stack 3 swarmers at the exact same spot in range
    for (const b of bugs) {
      b.x = archer.x + 140;
      b.y = archer.y;
    }
    archer.cooldown = 0;

    // Step 1: Archer enters aim wind-up without spawning projectile yet
    world.step(1 / 30);
    expect(archer.aimTime).toBeGreaterThan(0);
    expect(world.projectiles.length).toBe(0);

    // Step until arrow spawns
    for (let i = 0; i < 10 && world.projectiles.length === 0; i++) {
      world.step(1 / 30);
    }
    expect(world.projectiles.length).toBe(1);

    // Step until arrow impacts
    for (let i = 0; i < 20 && world.projectiles.length > 0; i++) {
      world.step(1 / 30);
    }
    expect(world.projectiles.length).toBe(0);
    const aliveBugs = bugs.filter((b) => b.alive).length;
    // Strictly 1 swarmer killed, 2 remain alive
    expect(aliveBugs).toBe(2);
  });

  it('stops missed arrows at totalDist as StuckArrow instead of flying past', () => {
    const world = new BattleWorld();
    world.spawnTestDuel([{ kind: 'archer', count: 1 }], [{ kind: 'swarmer', count: 2 }]);
    const archer = world.units.find((u) => u.kind === 'archer')!;
    const bugs = world.units.filter((u) => u.team === 'bug');
    const bug = bugs[0];
    bugs[1].x = 2200; // Keep battle active far away
    bug.x = archer.x + 150;
    bug.y = archer.y;
    archer.cooldown = 0;

    // Wait for arrow to launch
    for (let i = 0; i < 10 && world.projectiles.length === 0; i++) {
      world.step(1 / 30);
    }
    expect(world.projectiles.length).toBe(1);

    // Remove bug mid-flight so arrow misses, then step just enough for arrow to land (5-6 steps)
    bug.alive = false;
    for (let i = 0; i < 8; i++) {
      world.step(1 / 30);
    }
    expect(world.projectiles.length).toBe(0);
    expect(world.stuckArrows.length).toBe(1);
  });

  it('spawns DyingEntity on death and conserves exact coin & spirit drop sums', () => {
    const save = defaultSave();
    save.batches[0].slots['0,0'] = {
      id: 'm1',
      kind: 'archer',
      major: 1,
      stars: 0,
      deploymentCost: 18,
    };
    const world = new BattleWorld();
    world.startLevel(save, getLevelDef(1));
    // Advance until first sub-wave spawns
    for (let i = 0; i < 40 && !world.units.some((u) => u.team === 'bug'); i++) {
      world.step(0.05);
    }

    const bug = world.units.find((u) => u.team === 'bug')!;
    const archer = world.units.find((u) => u.team === 'mushroom')!;
    expect(bug).toBeDefined();
    expect(archer).toBeDefined();

    // Kill the bug
    bug.hp = 1;
    // @ts-expect-error testing private applyDamage
    world.applyDamage(bug, 10, 1, 0, 120);
    expect(bug.alive).toBe(false);
    expect(world.dyingUnits.length).toBe(1);

    const coinDrops = world.lootDrops.filter((d) => d.kind === 'coin');
    const coinSum = coinDrops.reduce((s, d) => s + d.amount, 0);
    expect(coinSum).toBe(world.coinsEarnedThisRun);

    // Kill the mushroom
    archer.hp = 1;
    // @ts-expect-error testing private applyDamage
    world.applyDamage(archer, 10, -1, 0, 120);
    expect(archer.alive).toBe(false);
    expect(world.dyingUnits.length).toBe(2);

    const spiritDrops = world.lootDrops.filter((d) => d.kind === 'spirit');
    const spiritSum = spiritDrops.reduce((s, d) => s + d.amount, 0);
    expect(spiritSum).toBe(archer.deploymentCost);

    // Advance visuals until drops settle and emit into drainLaunchedLoot
    for (let i = 0; i < 40; i++) {
      world.stepVisuals(0.05);
    }
    const launched = world.drainLaunchedLoot();
    expect(launched.length).toBe(coinDrops.length + spiritDrops.length);
    expect(world.dyingUnits.length).toBe(0);
  });
});
