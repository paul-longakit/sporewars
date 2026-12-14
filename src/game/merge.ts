import type { BatchGrid, PlacedUnit } from './types';

export function canMerge(a: PlacedUnit, b: PlacedUnit): boolean {
  return a.kind === b.kind && a.major === b.major && a.stars === b.stars;
}

export function mergePair(a: PlacedUnit, b: PlacedUnit): PlacedUnit {
  if (!canMerge(a, b)) {
    throw new Error(`Cannot merge ${a.kind} ${a.major}.${a.stars} with ${b.kind} ${b.major}.${b.stars}`);
  }
  const nextStars = a.stars + 1;
  const evolved = nextStars >= 5;
  return {
    id: `${a.kind}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    kind: a.kind,
    major: evolved ? a.major + 1 : a.major,
    stars: evolved ? 0 : nextStars,
    deploymentCost: a.deploymentCost + b.deploymentCost,
  };
}

export interface StarDisplay {
  count: number; // 1..5
  tier: 1 | 2 | 3 | 4; // 1=gold (1.1..1.4), 2=cyan (2.0..2.4), 3=purple (3.0..3.4), 4=crimson/prismatic (4.0+)
}

export function getStarDisplay(major: number, stars: number): StarDisplay | null {
  if (major <= 1 && stars <= 0) return null;
  if (major <= 1) {
    return { count: Math.max(1, Math.min(4, stars)), tier: 1 };
  }
  const tier = Math.min(4, major) as 2 | 3 | 4;
  return { count: Math.max(1, Math.min(5, stars + 1)), tier };
}

export function formatTier(u: Pick<PlacedUnit, 'major' | 'stars'>): string {
  return `${u.major}.${u.stars}`;
}

export function getTierMultipliers(major: number, stars: number): {
  hpMult: number;
  dmgMult: number;
} {
  // Each star adds +22% HP & +20% DMG; evolving to Lv 2.0+ grants an extra +35% power spike.
  const majorBonus = major > 1 ? Math.pow(1.35, major - 1) : 1;
  const totalStars = (major - 1) * 5 + stars;
  return {
    hpMult: (1 + totalStars * 0.22) * majorBonus,
    dmgMult: (1 + totalStars * 0.2) * majorBonus,
  };
}

function parseSlotKey(key: string): { r: number; c: number } {
  const [r, c] = key.split(',').map(Number);
  return { r, c };
}

export function countMergeablePairs(batch: BatchGrid, filterKeys?: Set<string>): number {
  const buckets = new Map<string, number>();
  for (const [key, unit] of Object.entries(batch.slots)) {
    if (filterKeys && !filterKeys.has(key)) continue;
    const bucketKey = `${unit.kind}:${unit.major}:${unit.stars}`;
    buckets.set(bucketKey, (buckets.get(bucketKey) ?? 0) + 1);
  }
  let pairs = 0;
  for (const count of buckets.values()) {
    pairs += Math.floor(count / 2);
  }
  return pairs;
}

/**
 * Merges all eligible pairs within `filterKeys` (or the whole batch if omitted),
 * keeping the frontmost (highest col, then lowest row) slot for each merged unit.
 * Returns the number of merges performed.
 */
export function mergeSlotsInBatch(batch: BatchGrid, filterKeys?: Set<string>): number {
  const groups = new Map<string, string[]>();

  for (const [key, unit] of Object.entries(batch.slots)) {
    if (filterKeys && !filterKeys.has(key)) continue;
    const bucketKey = `${unit.kind}:${unit.major}:${unit.stars}`;
    const list = groups.get(bucketKey) ?? [];
    list.push(key);
    groups.set(bucketKey, list);
  }

  let mergedCount = 0;

  for (const keys of groups.values()) {
    if (keys.length < 2) continue;
    // Sort frontmost first (highest col, then lowest row)
    keys.sort((ka, kb) => {
      const a = parseSlotKey(ka);
      const b = parseSlotKey(kb);
      if (b.c !== a.c) return b.c - a.c;
      return a.r - b.r;
    });

    for (let i = 0; i + 1 < keys.length; i += 2) {
      const keepKey = keys[i];
      const consumeKey = keys[i + 1];
      const u1 = batch.slots[keepKey];
      const u2 = batch.slots[consumeKey];
      if (!u1 || !u2 || !canMerge(u1, u2)) continue;
      batch.slots[keepKey] = mergePair(u1, u2);
      delete batch.slots[consumeKey];
      mergedCount += 1;
    }
  }

  return mergedCount;
}
