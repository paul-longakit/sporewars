import { describe, expect, it } from 'vitest';
import { BattleWorld } from '../ecs/world';
import { getLevelDef } from '../levels';
import { defaultSave, validateSave } from '../../saveConfig';

describe('HUD Telemetry & Settings Validation', () => {
  it('tracks pending batch count and wave progress during battle', () => {
    const save = defaultSave();
    save.batches.push({
      rows: 5,
      cols: 4,
      slots: {
        '0,3': { id: 'b2_1', kind: 'swordsman', major: 1, stars: 0, deploymentCost: 10 },
      },
    });

    const world = new BattleWorld();
    world.startLevel(save, getLevelDef(1));

    // Batch 0 deploys immediately, Batch 1 remains pending
    expect(world.getPendingBatchCount()).toBe(1);
    const initialWave = world.getWaveProgress();
    expect(initialWave.total).toBe(2);
    expect(initialWave.spawned).toBe(0);
    expect(initialWave.hasBossInLevel).toBe(false);

    // Advance 11 seconds -> Batch 1 deploys and both sub-waves spawn
    for (let i = 0; i < 220; i++) {
      world.step(0.05);
    }
    expect(world.getPendingBatchCount()).toBe(0);
    expect(world.getWaveProgress().spawned).toBe(2);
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
