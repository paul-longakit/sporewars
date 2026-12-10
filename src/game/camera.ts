import { BATTLEFIELD_MAX_X, WORLD_HEIGHT } from './config';

export class CameraController {
  x = -260; // world X at left edge of viewport
  y = 0;
  zoom = 1.0;

  private targetX = -260;
  private targetZoom = 1.0;

  getMinWorldX(batchCount: number): number {
    return -40 - Math.max(1, batchCount) * 436 - 180;
  }

  focusPrepCourtyard(batchCount: number): void {
    this.targetZoom = 1.0;
    const minX = this.getMinWorldX(batchCount);
    this.targetX = Math.max(minX, -360);
  }

  focusBatch(batchIdx: number, batchCount: number, viewportWidth: number, viewportHeight: number): void {
    const baseScale = viewportHeight / WORLD_HEIGHT;
    const worldSpan = viewportWidth / (baseScale * this.zoom);
    const batchCenterX = -40 - batchIdx * 436 - 160;
    const minX = this.getMinWorldX(batchCount);
    const maxX = Math.max(minX, BATTLEFIELD_MAX_X - worldSpan);
    this.targetX = Math.max(minX, Math.min(maxX, batchCenterX - worldSpan * 0.5));
  }

  panWorldDelta(dxWorld: number, viewportWidth: number, viewportHeight: number, batchCount: number): void {
    const baseScale = viewportHeight / WORLD_HEIGHT;
    const worldSpan = viewportWidth / (baseScale * this.zoom);
    const minX = this.getMinWorldX(batchCount);
    const maxX = Math.max(minX, BATTLEFIELD_MAX_X - worldSpan);
    this.targetX = Math.max(minX, Math.min(maxX, this.targetX + dxWorld));
    this.x = this.targetX;
  }

  focusBattleStart(): void {
    this.targetX = 0;
    this.targetZoom = 0.92;
  }

  panBy(dxScreen: number, viewportWidth: number, batchCount: number): void {
    const worldSpan = viewportWidth / this.zoom;
    const minX = this.getMinWorldX(batchCount);
    const maxX = Math.max(minX, BATTLEFIELD_MAX_X - worldSpan);
    this.targetX = Math.max(minX, Math.min(maxX, this.targetX + dxScreen / this.zoom));
    this.x = this.targetX;
  }

  setViewportCenterFromRadar(normX: number, viewportWidth: number, batchCount: number): void {
    const worldCenter = normX * BATTLEFIELD_MAX_X;
    const worldSpan = viewportWidth / this.zoom;
    const minX = this.getMinWorldX(batchCount);
    const maxX = Math.max(minX, BATTLEFIELD_MAX_X - worldSpan);
    this.targetX = Math.max(minX, Math.min(maxX, worldCenter - worldSpan * 0.5));
    this.x = this.targetX;
  }

  update(
    dt: number,
    viewportWidth: number,
    viewportHeight: number,
    batchCount: number,
    options: {
      isBattle: boolean;
      autoFocus: boolean;
      frontline: { minX: number; maxX: number; count: number };
      edgePanDir: -1 | 0 | 1;
    }
  ): void {
    const baseScale = viewportHeight / WORLD_HEIGHT;

    if (options.isBattle) {
      if (options.autoFocus && options.frontline.count > 0) {
        const span = Math.max(380, options.frontline.maxX - options.frontline.minX + 260);
        const desiredZoom = Math.max(0.65, Math.min(1.0, (viewportWidth / baseScale) / span));
        this.targetZoom = desiredZoom;
        const center = (options.frontline.minX + options.frontline.maxX) * 0.5;
        const worldSpan = viewportWidth / (baseScale * this.targetZoom);
        this.targetX = center - worldSpan * 0.5;
      } else {
        this.targetZoom = 0.85;
      }
    } else {
      this.targetZoom = 1.0;
    }

    if (options.edgePanDir !== 0) {
      this.targetX += options.edgePanDir * 680 * dt;
    }

    const effectiveZoom = baseScale * this.zoom;
    const worldSpan = viewportWidth / effectiveZoom;
    const minX = this.getMinWorldX(batchCount);
    const maxX = Math.max(minX, BATTLEFIELD_MAX_X - worldSpan);
    this.targetX = Math.max(minX, Math.min(maxX, this.targetX));

    const lerp = 1 - Math.exp(-8 * dt);
    this.x += (this.targetX - this.x) * lerp;
    this.zoom += (this.targetZoom - this.zoom) * lerp;
  }

  getViewportNorm(viewportWidth: number, viewportHeight: number): { start: number; width: number } {
    const baseScale = viewportHeight / WORLD_HEIGHT;
    const worldSpan = viewportWidth / (baseScale * this.zoom);
    return {
      start: Math.max(0, Math.min(1, this.x / BATTLEFIELD_MAX_X)),
      width: Math.max(0.08, Math.min(1, worldSpan / BATTLEFIELD_MAX_X)),
    };
  }

  screenToWorld(
    sx: number,
    sy: number,
    viewportHeight: number
  ): { x: number; y: number } {
    const scale = (viewportHeight / WORLD_HEIGHT) * this.zoom;
    return {
      x: this.x + sx / scale,
      y: this.y + sy / scale,
    };
  }
}
