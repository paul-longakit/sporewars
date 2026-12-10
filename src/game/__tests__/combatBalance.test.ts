import { describe, expect, it } from 'vitest';
import { BattleWorld } from '../ecs/world';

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
});
