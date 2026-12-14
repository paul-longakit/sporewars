export interface CanvasGestureCallbacks {
  isInteractive: () => boolean;
  onTap: (clientX: number, clientY: number, isSecondary: boolean) => void;
  onLongPress: (clientX: number, clientY: number) => void;
  onPanStart?: () => void;
  onPanDelta: (dxScreen: number) => void;
  onPanRelease: (vxScreenPxPerSec: number) => void;
  onPinchZoom: (scaleRatio: number, midClientX: number, midDx: number) => void;
  onHoverMove?: (clientX: number, clientY: number) => void;
  onHoverLeave?: () => void;
  canStartUnitDrag?: (startClientX: number, startClientY: number) => boolean;
  onUnitDragStart?: (startClientX: number, startClientY: number) => void;
  onUnitDragMove?: (clientX: number, clientY: number) => void;
  onUnitDragEnd?: (clientX: number, clientY: number, cancelled: boolean) => void;
}

export interface PointerSample {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  pointerType: string;
  button: number;
  lastTime: number;
}

const DRAG_THRESHOLD_TOUCH = 10;
const DRAG_THRESHOLD_MOUSE = 6;
const LONG_PRESS_MS = 420;

export class GestureStateMachine {
  private readonly pointers = new Map<number, PointerSample>();
  private mode: 'idle' | 'pending' | 'pan' | 'pinch' | 'unitDrag' = 'idle';
  private suppressedTap = false;
  private vx = 0;
  private prevPinchDist = 0;
  private prevPinchMidX = 0;
  private longPressTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly callbacks: CanvasGestureCallbacks) {}

  private clearLongPress(): void {
    if (this.longPressTimer !== null) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  private getPinchMetrics(): { dist: number; midX: number } | null {
    if (this.pointers.size < 2) return null;
    const it = this.pointers.values();
    const a = it.next().value!;
    const b = it.next().value!;
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const midX = (a.x + b.x) * 0.5;
    return { dist: Math.max(1, dist), midX };
  }

  pointerDown(
    id: number,
    x: number,
    y: number,
    pointerType: string,
    button: number,
    now: number
  ): void {
    if (!this.callbacks.isInteractive()) return;
    if (pointerType === 'mouse' && button === 2) return;

    this.pointers.set(id, {
      id,
      x,
      y,
      startX: x,
      startY: y,
      pointerType,
      button,
      lastTime: now,
    });

    if (this.pointers.size === 1) {
      this.mode = 'pending';
      this.suppressedTap = false;
      this.vx = 0;
      this.clearLongPress();

      if (pointerType === 'touch') {
        this.longPressTimer = setTimeout(() => {
          this.longPressTimer = null;
          if (this.mode === 'pending' && this.pointers.size === 1) {
            const p = this.pointers.get(id);
            if (p) {
              this.suppressedTap = true;
              this.callbacks.onLongPress(p.x, p.y);
            }
          }
        }, LONG_PRESS_MS);
      }
    } else if (this.pointers.size >= 2) {
      this.clearLongPress();
      if (this.mode === 'unitDrag') {
        this.callbacks.onUnitDragEnd?.(x, y, true);
      }
      this.mode = 'pinch';
      this.suppressedTap = true;
      const metrics = this.getPinchMetrics();
      if (metrics) {
        this.prevPinchDist = metrics.dist;
        this.prevPinchMidX = metrics.midX;
      }
    }
  }

  pointerMove(id: number, x: number, y: number, pointerType: string, now: number): void {
    if (!this.callbacks.isInteractive()) return;
    const p = this.pointers.get(id);
    if (!p) {
      if (pointerType === 'mouse') {
        this.callbacks.onHoverMove?.(x, y);
      }
      return;
    }

    const dx = x - p.x;
    const dt = Math.max(0.001, (now - p.lastTime) / 1000);
    p.x = x;
    p.y = y;
    p.lastTime = now;

    if (this.mode === 'pinch' && this.pointers.size >= 2) {
      const metrics = this.getPinchMetrics();
      if (metrics) {
        const ratio = metrics.dist / Math.max(1, this.prevPinchDist);
        const midDx = metrics.midX - this.prevPinchMidX;
        this.prevPinchDist = metrics.dist;
        this.prevPinchMidX = metrics.midX;
        this.callbacks.onPinchZoom(ratio, metrics.midX, -midDx);
      }
      return;
    }

    if (this.mode === 'pending') {
      const threshold = p.pointerType === 'touch' ? DRAG_THRESHOLD_TOUCH : DRAG_THRESHOLD_MOUSE;
      const distFromStart = Math.hypot(x - p.startX, y - p.startY);
      if (distFromStart >= threshold) {
        this.clearLongPress();
        this.suppressedTap = true;
        if (this.callbacks.canStartUnitDrag?.(p.startX, p.startY)) {
          this.mode = 'unitDrag';
          this.callbacks.onUnitDragStart?.(p.startX, p.startY);
          this.callbacks.onUnitDragMove?.(x, y);
        } else {
          this.mode = 'pan';
          this.callbacks.onPanStart?.();
          const totalDx = x - p.startX;
          this.callbacks.onPanDelta(-totalDx);
        }
      }
      return;
    }

    if (this.mode === 'unitDrag') {
      this.callbacks.onUnitDragMove?.(x, y);
      return;
    }

    if (this.mode === 'pan') {
      const instVx = dx / dt;
      this.vx = this.vx * 0.6 + instVx * 0.4;
      this.callbacks.onPanDelta(-dx);
    }
  }

  pointerUp(id: number): void {
    const p = this.pointers.get(id);
    if (!p) return;
    this.pointers.delete(id);
    this.clearLongPress();

    if (this.pointers.size === 0) {
      if (this.mode === 'pending' && !this.suppressedTap) {
        this.callbacks.onTap(p.x, p.y, false);
      } else if (this.mode === 'pan') {
        this.callbacks.onPanRelease(-this.vx);
      } else if (this.mode === 'unitDrag') {
        this.callbacks.onUnitDragEnd?.(p.x, p.y, false);
      }
      this.mode = 'idle';
      this.vx = 0;
      this.suppressedTap = false;
    } else if (this.mode === 'pinch' && this.pointers.size === 1) {
      this.mode = 'pan';
      this.vx = 0;
    }
  }

  pointerCancel(): void {
    this.clearLongPress();
    if (this.mode === 'unitDrag') {
      this.callbacks.onUnitDragEnd?.(0, 0, true);
    }
    this.pointers.clear();
    this.mode = 'idle';
    this.vx = 0;
    this.suppressedTap = false;
  }

  dispose(): void {
    this.pointerCancel();
  }
}

export function attachCanvasGestures(
  canvas: HTMLCanvasElement,
  callbacks: CanvasGestureCallbacks
): () => void {
  const fsm = new GestureStateMachine(callbacks);

  const onPointerDown = (e: PointerEvent) => {
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    fsm.pointerDown(e.pointerId, e.clientX, e.clientY, e.pointerType, e.button, performance.now());
  };

  const onPointerMove = (e: PointerEvent) => {
    fsm.pointerMove(e.pointerId, e.clientX, e.clientY, e.pointerType, performance.now());
  };

  const onPointerUp = (e: PointerEvent) => {
    try {
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    fsm.pointerUp(e.pointerId);
  };

  const onPointerCancel = () => {
    fsm.pointerCancel();
  };

  const onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    if (!callbacks.isInteractive()) return;
    callbacks.onTap(e.clientX, e.clientY, true);
  };

  const onPointerLeave = () => {
    callbacks.onHoverLeave?.();
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('lostpointercapture', onPointerCancel);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('pointerleave', onPointerLeave);

  return () => {
    fsm.dispose();
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    canvas.removeEventListener('lostpointercapture', onPointerCancel);
    canvas.removeEventListener('contextmenu', onContextMenu);
    canvas.removeEventListener('pointerleave', onPointerLeave);
  };
}
