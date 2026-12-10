import { createSaveSystem, fillMissing } from './helpers/save';
import type { BatchGrid, SporewarsSave } from './game/types';

function createStarterBatch(): BatchGrid {
  return {
    rows: 5,
    cols: 4,
    slots: {
      '0,3': { id: 'starter_s1', kind: 'swordsman', major: 1, stars: 0, deploymentCost: 10 },
      '1,3': { id: 'starter_s2', kind: 'swordsman', major: 1, stars: 0, deploymentCost: 10 },
      '2,3': { id: 'starter_s3', kind: 'swordsman', major: 1, stars: 0, deploymentCost: 10 },
      '3,3': { id: 'starter_s4', kind: 'swordsman', major: 1, stars: 0, deploymentCost: 10 },
      '1,2': { id: 'starter_a1', kind: 'archer', major: 1, stars: 0, deploymentCost: 18 },
      '2,2': { id: 'starter_a2', kind: 'archer', major: 1, stars: 0, deploymentCost: 18 },
    },
  };
}

export function defaultSave(): SporewarsSave {
  return {
    version: 1,
    level: 1,
    highestLevelCleared: 0,
    spirits: 20,
    coins: 40,
    batches: [createStarterBatch()],
    castleUpgrades: {
      wallArchers: 1,
      towerMages: 0,
    },
    globalUpgrades: {
      hpLevel: 0,
      atkLevel: 0,
      deployTimerLevel: 0,
      lootLevel: 0,
    },
    settings: {
      muted: false,
      sfxVolume: 0.85,
      gameSpeed: 1,
      autoFocus: true,
      showFloatingNumbers: true,
      graphicsQuality: 'auto',
      autoFullscreen: true,
    },
  };
}

export function validateSave(s: SporewarsSave, def: SporewarsSave): void {
  if (typeof s.level !== 'number' || s.level < 1 || s.level > 5) s.level = def.level;
  if (typeof s.highestLevelCleared !== 'number' || s.highestLevelCleared < 0) {
    s.highestLevelCleared = 0;
  }
  if (!(s.spirits >= 0)) s.spirits = def.spirits;
  if (!(s.coins >= 0)) s.coins = def.coins;

  if (!Array.isArray(s.batches) || s.batches.length === 0) {
    s.batches = def.batches;
  } else {
    s.batches = s.batches.map((b) => ({
      rows: typeof b?.rows === 'number' ? Math.max(5, Math.min(20, b.rows)) : 5,
      cols: typeof b?.cols === 'number' ? Math.max(4, Math.min(10, b.cols)) : 4,
      slots: b?.slots && typeof b.slots === 'object' ? b.slots : {},
    }));
  }

  if (typeof s.castleUpgrades !== 'object' || !s.castleUpgrades) {
    s.castleUpgrades = def.castleUpgrades;
  }
  fillMissing(s.castleUpgrades, def.castleUpgrades);

  if (typeof s.globalUpgrades !== 'object' || !s.globalUpgrades) {
    s.globalUpgrades = def.globalUpgrades;
  }
  fillMissing(s.globalUpgrades, def.globalUpgrades);

  if (typeof s.settings !== 'object' || !s.settings) {
    s.settings = def.settings;
  }
  fillMissing(s.settings, def.settings);
  if (typeof s.settings.sfxVolume !== 'number' || !Number.isFinite(s.settings.sfxVolume)) {
    s.settings.sfxVolume = def.settings.sfxVolume;
  } else {
    s.settings.sfxVolume = Math.max(0, Math.min(1, s.settings.sfxVolume));
  }
  if (typeof s.settings.showFloatingNumbers !== 'boolean') {
    s.settings.showFloatingNumbers = def.settings.showFloatingNumbers;
  }
  if (
    s.settings.graphicsQuality !== 'auto' &&
    s.settings.graphicsQuality !== 'high' &&
    s.settings.graphicsQuality !== 'low'
  ) {
    s.settings.graphicsQuality = def.settings.graphicsQuality;
  }
  if (typeof s.settings.autoFullscreen !== 'boolean') {
    s.settings.autoFullscreen = def.settings.autoFullscreen;
  }
}

export const saveSystem = createSaveSystem<SporewarsSave>({
  key: 'sporewars-save',
  version: 1,
  defaultSave,
  migrations: {},
  validate: (s, def) => validateSave(s as unknown as SporewarsSave, def),
});

export function resetSaveProgress(): SporewarsSave {
  const fresh = defaultSave();
  if (saveSystem.data) {
    Object.assign(saveSystem.data, fresh);
    saveSystem.save();
    return saveSystem.data;
  }
  return fresh;
}
