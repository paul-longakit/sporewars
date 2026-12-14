import { describe, expect, it } from 'vitest';
import { BattleWorld } from '../ecs/world';
import type { SporewarsSave } from '../types';
import { getLevelDef } from '../levels';
import { defaultSave, expandGridColumns, validateSave } from '../../saveConfig';

describe('HUD Telemetry & Settings Validation', () => {
  it('tracks pending column count and continuous wave progress during battle', () => {
    const save = defaultSave();
    // defaultSave has units in cols 3 and 2 -> col 3 deploys immediately, col 2 stays pending
    const world = new BattleWorld();
    world.startLevel(save, getLevelDef(1));

    expect(world.getPendingBatchCount()).toBe(1);
    const initialWave = world.getWaveProgress();
    expect(initialWave.total).toBe(2);
    expect(initialWave.spawned).toBe(0);
    expect(initialWave.hasBossInLevel).toBe(false);

    // Advance 6 seconds -> col 2 deploys and all stage 1 bugs stream in
    for (let i = 0; i < 120; i++) {
      world.step(0.05);
    }
    expect(world.getPendingBatchCount()).toBe(0);
    expect(world.getWaveProgress().spawned).toBe(2);
  });

  it('migrates legacy multi-batch saves into a single unified grid and refunds out-of-bounds rows', () => {
    const def = defaultSave();
    const legacy: SporewarsSave = {
      ...def,
      spirits: 0,
      batches: [
        {
          rows: 12,
          cols: 4,
          slots: {
            '0,3': { id: 'a', kind: 'swordsman' as const, major: 1, stars: 0, deploymentCost: 10 },
            '11,3': { id: 'b', kind: 'knight' as const, major: 1, stars: 0, deploymentCost: 45 },
          },
        },
        {
          rows: 5,
          cols: 4,
          slots: {
            '0,0': { id: 'c', kind: 'archer' as const, major: 1, stars: 0, deploymentCost: 18 },
          },
        },
      ],
    };
    validateSave(legacy, def);
    expect(legacy.batches).toHaveLength(1);
    expect(legacy.batches[0].rows).toBe(10);
    expect(legacy.batches[0].cols).toBe(8);
    expect(legacy.batches[0].slots['0,7']?.id).toBe('a');
    expect(legacy.batches[0].slots['0,0']?.id).toBe('c');
    expect(legacy.spirits).toBe(45);

    expandGridColumns(legacy.batches[0], 1);
    expect(legacy.batches[0].cols).toBe(9);
    expect(legacy.batches[0].slots['0,8']?.id).toBe('a');
  });

  it('reports active Spiky Boss HP and clears on boss death or abortToPrep', () => {
    const world = new BattleWorld();
    world.spawnTestDuel(
      [{ kind: 'knight', count: 1 }],
      [{ kind: 'spiky_boss', count: 1 }]
    );

    const boss = world.getActiveBoss();
    expect(boss).not.toBeNull();
    expect(boss!.name).toBe('Spiky Beetle Boss');
    expect(boss!.hp).toBe(boss!.maxHp);

    world.abortToPrep();
    expect(world.phase).toBe('prep');
    expect(world.getActiveBoss()).toBeNull();
    expect(world.units).toHaveLength(0);
  });

  it('validates and clamps sfxVolume, showFloatingNumbers, graphicsQuality, and autoFullscreen in saveConfig', () => {
    const def = defaultSave();
    const s1 = {
      ...def,
      settings: {
        ...def.settings,
        sfxVolume: 2.5,
        showFloatingNumbers: 'yes' as unknown as boolean,
        graphicsQuality: 'ultra' as unknown as 'auto',
        autoFullscreen: 1 as unknown as boolean,
      },
    };
    validateSave(s1, def);
    expect(s1.settings.sfxVolume).toBe(1);
    expect(s1.settings.showFloatingNumbers).toBe(true);
    expect(s1.settings.graphicsQuality).toBe('auto');
    expect(s1.settings.autoFullscreen).toBe(true);

    const s2 = { ...def, settings: { ...def.settings, sfxVolume: -0.5, graphicsQuality: 'low' as const } };
    validateSave(s2, def);
    expect(s2.settings.sfxVolume).toBe(0);
    expect(s2.settings.graphicsQuality).toBe('low');
  });
});
