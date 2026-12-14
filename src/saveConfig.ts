import { MAX_GRID_ROWS } from './game/config';
import { createSaveSystem, fillMissing } from './helpers/save';
import type { BatchGrid, PlacedUnit, SporewarsSave } from './game/types';

export function expandGridColumns(grid: BatchGrid, addCols = 1): void {
  if (addCols <= 0) return;
  const shifted: Record<string, PlacedUnit> = {};
  for (const [key, unit] of Object.entries(grid.slots)) {
    const [r, c] = key.split(',').map(Number);
    if (Number.isFinite(r) && Number.isFinite(c)) {
      shifted[`${r},${c + addCols}`] = unit;
    }
  }
  grid.slots = shifted;
  grid.cols += addCols;
}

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
    const totalCols = Math.max(
      4,
      s.batches.reduce(
        (sum, b) => sum + (typeof b?.cols === 'number' ? Math.max(4, Math.floor(b.cols)) : 4),
        0
      )
    );
    const maxRows = Math.max(
      5,
      Math.min(
        MAX_GRID_ROWS,
        s.batches.reduce(
          (m, b) => Math.max(m, typeof b?.rows === 'number' ? Math.floor(b.rows) : 5),
          5
        )
      )
    );
    const mergedSlots: Record<string, PlacedUnit> = {};
    let rightColEnd = totalCols;
    for (let bIdx = 0; bIdx < s.batches.length; bIdx++) {
      const b = s.batches[bIdx];
      const bCols = typeof b?.cols === 'number' ? Math.max(4, Math.floor(b.cols)) : 4;
      const colOffset = rightColEnd - bCols;
      const slots = b?.slots && typeof b.slots === 'object' ? b.slots : {};
      for (const [key, unit] of Object.entries(slots)) {
        const [r, c] = key.split(',').map(Number);
        if (
          Number.isFinite(r) &&
          Number.isFinite(c) &&
          r >= 0 &&
          r < maxRows &&
          c >= 0 &&
          c < bCols
        ) {
          mergedSlots[`${r},${colOffset + c}`] = unit;
        } else if (unit && typeof unit.deploymentCost === 'number' && unit.deploymentCost > 0) {
          s.spirits += unit.deploymentCost;
        }
      }
      rightColEnd = colOffset;
    }
    s.batches = [{ rows: maxRows, cols: totalCols, slots: mergedSlots }];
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
