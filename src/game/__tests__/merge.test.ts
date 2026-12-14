import { describe, expect, it } from 'vitest';
import { canMerge, countMergeablePairs, formatTier, getStarDisplay, mergePair, mergeSlotsInBatch } from '../merge';
import type { BatchGrid, PlacedUnit } from '../types';

function makeUnit(kind: PlacedUnit['kind'], major = 1, stars = 0, cost = 10): PlacedUnit {
  return {
    id: `${kind}_${Math.random()}`,
    kind,
    major,
    stars,
    deploymentCost: cost,
  };
}

describe('Star-Merge Evolution System', () => {
  it('merges 1.0 + 1.0 -> 1.1 up to 1.4 + 1.4 -> 2.0 while conserving 100% deploymentCost', () => {
    let u = makeUnit('swordsman', 1, 0, 10);
    expect(formatTier(u)).toBe('1.0');

    for (let step = 1; step <= 4; step++) {
      const partner = makeUnit('swordsman', u.major, u.stars, u.deploymentCost);
      expect(canMerge(u, partner)).toBe(true);
      u = mergePair(u, partner);
      expect(formatTier(u)).toBe(`1.${step}`);
    }

    // 1.4 + 1.4 -> 2.0 (5th star evolves)
    const partner4 = makeUnit('swordsman', 1, 4, u.deploymentCost);
    const evolved = mergePair(u, partner4);
    expect(formatTier(evolved)).toBe('2.0');
    expect(evolved.deploymentCost).toBe(320); // 10 * 2^5
  });

  it('rejects cross-class or mismatched-tier merges', () => {
    const sw = makeUnit('swordsman', 1, 0, 10);
    const ar = makeUnit('archer', 1, 0, 18);
    const sw11 = makeUnit('swordsman', 1, 1, 20);

    expect(canMerge(sw, ar)).toBe(false);
    expect(canMerge(sw, sw11)).toBe(false);
  });

  it('merges eligible pairs inside a batch grid', () => {
    const batch: BatchGrid = {
      rows: 5,
      cols: 4,
      slots: {
        '0,3': makeUnit('swordsman', 1, 0, 10),
        '1,3': makeUnit('swordsman', 1, 0, 10),
        '2,3': makeUnit('archer', 1, 0, 18),
        '3,3': makeUnit('archer', 1, 0, 18),
      },
    };
    expect(countMergeablePairs(batch)).toBe(2);
    const merged = mergeSlotsInBatch(batch);
    expect(merged).toBe(2);
    expect(Object.keys(batch.slots)).toHaveLength(2);
    expect(formatTier(batch.slots['0,3'])).toBe('1.1');
    expect(formatTier(batch.slots['2,3'])).toBe('1.1');
  });

  it('maps major/stars to color-tiered StarDisplay without numeric badges', () => {
    expect(getStarDisplay(1, 0)).toBeNull();
    expect(getStarDisplay(1, 1)).toEqual({ count: 1, tier: 1 });
    expect(getStarDisplay(1, 4)).toEqual({ count: 4, tier: 1 });
    expect(getStarDisplay(2, 0)).toEqual({ count: 1, tier: 2 });
    expect(getStarDisplay(2, 4)).toEqual({ count: 5, tier: 2 });
    expect(getStarDisplay(3, 0)).toEqual({ count: 1, tier: 3 });
    expect(getStarDisplay(4, 2)).toEqual({ count: 3, tier: 4 });
  });
});
