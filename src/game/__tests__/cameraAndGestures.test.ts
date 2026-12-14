import { describe, expect, it, vi } from 'vitest';
import { CameraController } from '../camera';
import { BATTLEFIELD_MAX_X } from '../config';
import { classifyPlatform } from '../../helpers/platform';
import { GestureStateMachine } from '../../helpers/canvasGestures';

describe('CameraController aspect, pinch zoom & inertia', () => {
  it('centers radar seek accurately on both 1280x720 desktop and 844x390 phone', () => {
    const camDesktop = new CameraController();
    camDesktop.setViewportCenterFromRadar(0.5, 1280, 720, 1);
    const normDesktop = camDesktop.getViewportNorm(1280, 720);
    expect(normDesktop.start + normDesktop.width * 0.5).toBeCloseTo(0.5, 2);

    const camPhone = new CameraController();
    camPhone.setViewportCenterFromRadar(0.5, 844, 390, 1);
    const normPhone = camPhone.getViewportNorm(844, 390);
    expect(normPhone.start + normPhone.width * 0.5).toBeCloseTo(0.5, 2);
  });

  it('clamps pinchZoom within [0.7, 1.35] and preserves anchor world X', () => {
    const cam = new CameraController();
    cam.x = 100;
    const anchorScreenX = 400;
    const beforeWorld = cam.screenToWorld(anchorScreenX, 200, 720).x;

    cam.pinchZoom(1.25, anchorScreenX, 1280, 720, 1);
    expect(cam.zoom).toBeCloseTo(1.25, 3);
    const afterWorld = cam.screenToWorld(anchorScreenX, 200, 720).x;
    expect(afterWorld).toBeCloseTo(beforeWorld, 1);

    cam.pinchZoom(5.0, anchorScreenX, 1280, 720, 1);
    expect(cam.zoom).toBe(1.35);

    cam.pinchZoom(0.1, anchorScreenX, 1280, 720, 1);
    expect(cam.zoom).toBe(0.7);
  });

  it('decays inertial pan velocity smoothly and clamps within battlefield bounds', () => {
    const cam = new CameraController();
    cam.setPanVelocity(1200, 390);
    for (let i = 0; i < 60; i++) {
      cam.update(0.016, 844, 390, 1, {
        isBattle: false,
        autoFocus: false,
        frontline: { minX: 0, maxX: 0, count: 0 },
        edgePanDir: 0,
      });
    }
    expect(cam.x).toBeLessThanOrEqual(BATTLEFIELD_MAX_X);
    expect(cam.x).toBeGreaterThanOrEqual(cam.getMinWorldX(1));
  });
});

describe('classifyPlatform', () => {
  it('classifies desktop, compact desktop, phone landscape, and phone portrait', () => {
    expect(
      classifyPlatform({ width: 1440, height: 900, coarsePointer: false, maxTouchPoints: 0 }).layoutMode
    ).toBe('desktop');

    expect(
      classifyPlatform({ width: 920, height: 700, coarsePointer: false, maxTouchPoints: 0 }).layoutMode
    ).toBe('compact');

    const phoneLand = classifyPlatform({
      width: 844,
      height: 390,
      coarsePointer: true,
      maxTouchPoints: 5,
    });
    expect(phoneLand.isPhone).toBe(true);
    expect(phoneLand.isPortrait).toBe(false);
    expect(phoneLand.layoutMode).toBe('phone');

    const phonePort = classifyPlatform({
      width: 390,
      height: 844,
      coarsePointer: true,
      maxTouchPoints: 5,
    });
    expect(phonePort.isPhone).toBe(true);
    expect(phonePort.isPortrait).toBe(true);
  });
});

describe('GestureStateMachine', () => {
  it('distinguishes tap (<10px), drag pan (>=10px), 2-finger pinch, and long-press', () => {
    vi.useFakeTimers();
    const onTap = vi.fn();
    const onLongPress = vi.fn();
    const onPanDelta = vi.fn();
    const onPanRelease = vi.fn();
    const onPinchZoom = vi.fn();

    const fsm = new GestureStateMachine({
      isInteractive: () => true,
      onTap,
      onLongPress,
      onPanDelta,
      onPanRelease,
      onPinchZoom,
    });

    // 1. Short tap
    fsm.pointerDown(1, 100, 100, 'touch', 0, 0);
    fsm.pointerMove(1, 104, 103, 'touch', 16);
    fsm.pointerUp(1);
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onPanDelta).not.toHaveBeenCalled();

    // 2. Drag pan (>=10px)
    onTap.mockClear();
    fsm.pointerDown(2, 200, 100, 'touch', 0, 100);
    fsm.pointerMove(2, 220, 100, 'touch', 116);
    fsm.pointerUp(2);
    expect(onPanDelta).toHaveBeenCalledWith(-20);
    expect(onPanRelease).toHaveBeenCalledTimes(1);
    expect(onTap).not.toHaveBeenCalled();

    // 3. Long-press (>=420ms) suppresses tap
    fsm.pointerDown(3, 150, 150, 'touch', 0, 200);
    vi.advanceTimersByTime(430);
    fsm.pointerUp(3);
    expect(onLongPress).toHaveBeenCalledWith(150, 150);
    expect(onTap).not.toHaveBeenCalled();

    // 4. 2-finger pinch
    fsm.pointerDown(4, 100, 200, 'touch', 0, 700);
    fsm.pointerDown(5, 200, 200, 'touch', 0, 710);
    fsm.pointerMove(5, 250, 200, 'touch', 726);
    expect(onPinchZoom).toHaveBeenCalledTimes(1);
    expect(onPinchZoom.mock.calls[0][0]).toBeCloseTo(1.5, 2);

    fsm.pointerCancel();
    vi.useRealTimers();
  });

  it('routes drag to unitDrag when canStartUnitDrag is true, otherwise pans', () => {
    const onTap = vi.fn();
    const onPanDelta = vi.fn();
    const onUnitDragStart = vi.fn();
    const onUnitDragMove = vi.fn();
    const onUnitDragEnd = vi.fn();

    const fsm = new GestureStateMachine({
      isInteractive: () => true,
      onTap,
      onLongPress: vi.fn(),
      onPanDelta,
      onPanRelease: vi.fn(),
      onPinchZoom: vi.fn(),
      canStartUnitDrag: (sx) => sx < 200,
      onUnitDragStart,
      onUnitDragMove,
      onUnitDragEnd,
    });

    // Dragging an occupied unit (startX < 200)
    fsm.pointerDown(1, 100, 100, 'mouse', 0, 0);
    fsm.pointerMove(1, 125, 110, 'mouse', 16);
    fsm.pointerUp(1);
    expect(onUnitDragStart).toHaveBeenCalledWith(100, 100);
    expect(onUnitDragMove).toHaveBeenCalledWith(125, 110);
    expect(onUnitDragEnd).toHaveBeenCalledWith(125, 110, false);
    expect(onPanDelta).not.toHaveBeenCalled();
    expect(onTap).not.toHaveBeenCalled();

    // Dragging empty ground (startX >= 200) pans camera
    onUnitDragStart.mockClear();
    fsm.pointerDown(2, 300, 100, 'mouse', 0, 50);
    fsm.pointerMove(2, 330, 100, 'mouse', 66);
    fsm.pointerUp(2);
    expect(onUnitDragStart).not.toHaveBeenCalled();
    expect(onPanDelta).toHaveBeenCalledWith(-30);
  });
});
