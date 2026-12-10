export interface SpatialEntity {
  id: number;
  x: number;
  y: number;
  team: 'mushroom' | 'bug';
  alive: boolean;
}

export class SpatialGrid<T extends SpatialEntity> {
  private readonly cellSize: number;
  private readonly cells = new Map<number, T[]>();

  constructor(cellSize = 80) {
    this.cellSize = cellSize;
  }

  private hash(cx: number, cy: number): number {
    return ((cx + 512) << 12) | (cy + 512);
  }

  clear(): void {
    this.cells.clear();
  }

  insert(ent: T): void {
    const cx = Math.floor(ent.x / this.cellSize);
    const cy = Math.floor(ent.y / this.cellSize);
    const key = this.hash(cx, cy);
    let bucket = this.cells.get(key);
    if (!bucket) {
      bucket = [];
      this.cells.set(key, bucket);
    }
    bucket.push(ent);
  }

  queryRadius(x: number, y: number, radius: number, out: T[] = []): T[] {
    const minCx = Math.floor((x - radius) / this.cellSize);
    const maxCx = Math.floor((x + radius) / this.cellSize);
    const minCy = Math.floor((y - radius) / this.cellSize);
    const maxCy = Math.floor((y + radius) / this.cellSize);
    const r2 = radius * radius;

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        const bucket = this.cells.get(this.hash(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          if (!e.alive) continue;
          const dx = e.x - x;
          const dy = e.y - y;
          if (dx * dx + dy * dy <= r2) {
            out.push(e);
          }
        }
      }
    }
    return out;
  }

  findNearest(
    x: number,
    y: number,
    maxRadius: number,
    predicate: (e: T) => boolean
  ): { entity: T; distSq: number } | null {
    const minCx = Math.floor((x - maxRadius) / this.cellSize);
    const maxCx = Math.floor((x + maxRadius) / this.cellSize);
    const minCy = Math.floor((y - maxRadius) / this.cellSize);
    const maxCy = Math.floor((y + maxRadius) / this.cellSize);

    let best: T | null = null;
    let bestDistSq = maxRadius * maxRadius;

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        const bucket = this.cells.get(this.hash(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          if (!e.alive || !predicate(e)) continue;
          const dx = e.x - x;
          const dy = e.y - y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestDistSq) {
            bestDistSq = d2;
            best = e;
          }
        }
      }
    }

    return best ? { entity: best, distSq: bestDistSq } : null;
  }
}
