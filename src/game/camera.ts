import { BATTLEFIELD_MAX_X, WORLD_HEIGHT } from './config';

export class CameraController {
  x = -260; // world X at left edge of viewport
  y = 0;
  zoom = 1.0;
  userZoom = 1.0;

  private targetX = -260;
  private targetZoom = 1.0;
  private panVelocityX = 0;

  getMinWorldX(batchCount: number): number {
    return -40 - Math.max(1, batchCount) * 436 - 180;
  }

  private getEffectiveScale(viewportHeight: number, zoom = this.zoom): number {
    const baseScale = Math.max(0.01, viewportHeight / WORLD_HEIGHT);
    return Math.max(0.01, baseScale * zoom);
  }

  focusPrepCourtyard(batchCount: number): void {
    this.userZoom = 1.0;
    this.targetZoom = 1.0;
    this.panVelocityX = 0;
    const minX = this.getMinWorldX(batchCount);
    this.targetX = Math.max(minX, -360);
  }

  focusBatch(batchIdx: number, batchCount: number, viewportWidth: number, viewportHeight: number): void {
    this.panVelocityX = 0;
    const scale = this.getEffectiveScale(viewportHeight);
    const worldSpan = viewportWidth / scale;
    const batchCenterX = -40 - batchIdx * 436 - 160;
    const minX = this.getMinWorldX(batchCount);
    const maxX = Math.max(minX, BATTLEFIELD_MAX_X - worldSpan);
    this.targetX = Math.max(minX, Math.min(maxX, batchCenterX - worldSpan * 0.5));
  }

  panWorldDelta(dxWorld: number, viewportWidth: number, viewportHeight: number, batchCount: number): void {
    const scale = this.getEffectiveScale(viewportHeight);
    const worldSpan = viewportWidth / scale;
    const minX = this.getMinWorldX(batchCount);
    const maxX = Math.max(minX, BATTLEFIELD_MAX_X - worldSpan);
    this.targetX = Math.max(minX, Math.min(maxX, this.targetX + dxWorld));
    this.x = this.targetX;
  }

  panScreenDelta(dxScreen: number, viewportWidth: number, viewportHeight: number, batchCount: number): void {
    const scale = this.getEffectiveScale(viewportHeight);
    this.panWorldDelta(dxScreen / scale, viewportWidth, viewportHeight, batchCount);
  }

  panBy(dxScreen: number, viewportWidth: number, viewportHeight: number, batchCount: number): void {
    this.panScreenDelta(dxScreen, viewportWidth, viewportHeight, batchCount);
  }

  setPanVelocity(vxScreenPxPerSec: number, viewportHeight: number): void {
    const scale = this.getEffectiveScale(viewportHeight);
    const vxWorld = vxScreenPxPerSec / scale;
    this.panVelocityX = Math.max(-2600, Math.min(2600, vxWorld));
  }

  stopInertia(): void {
    this.panVelocityX = 0;
  }

  pinchZoom(
    scaleRatio: number,
    anchorScreenX: number,
    viewportWidth: number,
    viewportHeight: number,
    batchCount: number
  ): void {
    if (!Number.isFinite(scaleRatio) || scaleRatio <= 0) return;
    this.panVelocityX = 0;
    const oldScale = this.getEffectiveScale(viewportHeight, this.zoom);
    const anchorWorldX = this.x + anchorScreenX / oldScale;

    const nextZoom = Math.max(0.7, Math.min(1.35, this.zoom * scaleRatio));
    this.userZoom = nextZoom;
    this.targetZoom = nextZoom;
    this.zoom = nextZoom;

    const newScale = this.getEffectiveScale(viewportHeight, nextZoom);
    const worldSpan = viewportWidth / newScale;
    const minX = this.getMinWorldX(batchCount);
    const maxX = Math.max(minX, BATTLEFIELD_MAX_X - worldSpan);
    const newX = anchorWorldX - anchorScreenX / newScale;
    this.targetX = Math.max(minX, Math.min(maxX, newX));
    this.x = this.targetX;
  }

  focusBattleStart(): void {
    this.panVelocityX = 0;
    this.targetX = 0;
    this.targetZoom = 0.92;
  }

  setViewportCenterFromRadar(
    normX: number,
    viewportWidth: number,
    viewportHeight: number,
    batchCount: number
  ): void {
    this.panVelocityX = 0;
    const worldCenter = normX * BATTLEFIELD_MAX_X;
    const scale = this.getEffectiveScale(viewportHeight);
    const worldSpan = viewportWidth / scale;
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
    const baseScale = Math.max(0.01, viewportHeight / WORLD_HEIGHT);

    if (options.isBattle && options.autoFocus && options.frontline.count > 0) {
      this.panVelocityX = 0;
      const span = Math.max(380, options.frontline.maxX - options.frontline.minX + 260);
      const desiredZoom = Math.max(0.65, Math.min(1.0, (viewportWidth / baseScale) / span));
      this.targetZoom = desiredZoom;
      const center = (options.frontline.minX + options.frontline.maxX) * 0.5;
      const worldSpan = viewportWidth / (baseScale * this.targetZoom);
      this.targetX = center - worldSpan * 0.5;
    } else {
      this.targetZoom = options.isBattle
        ? Math.min(1.25, Math.max(0.65, this.userZoom * 0.92))
        : this.userZoom;
      if (Math.abs(this.panVelocityX) > 4) {
        this.targetX += this.panVelocityX * dt;
        this.panVelocityX *= Math.exp(-9 * dt);
      } else {
        this.panVelocityX = 0;
      }
    }

    if (options.edgePanDir !== 0) {
      this.panVelocityX = 0;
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
    const scale = this.getEffectiveScale(viewportHeight);
    const worldSpan = viewportWidth / scale;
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
    const scale = this.getEffectiveScale(viewportHeight);
    return {
      x: this.x + sx / scale,
      y: this.y + sy / scale,
    };
  }
}
