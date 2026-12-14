import React, { useCallback, useEffect, useRef, useState } from 'react';
import { loadSpriteAtlas, type SpriteAtlas } from './art/svgSprites';
import { soundEngine } from './game/audio';
import { CameraController } from './game/camera';
import { CampaignMap3D, type ProjectedMapNode } from './game/campaignMap3d';
import {
  MAX_GRID_ROWS,
  UNIT_STATS,
  getExpandColsCost,
  getExpandRowsCost,
  getGlobalUpgradeCost,
  getTowerMageCost,
  getWallArcherCost,
} from './game/config';
import { BattleWorld, getSlotWorldPos } from './game/ecs/world';
import { getLevelDef } from './game/levels';
import { canMerge, countMergeablePairs, mergePair, mergeSlotsInBatch } from './game/merge';
import { ThreeRenderer25D, type DragRenderState } from './game/renderer3d';
import type {
  BatchGrid,
  HudSnapshot,
  PrepTool,
  SelectionMode,
  SporewarsSave,
} from './game/types';
import { attachCanvasGestures } from './helpers/canvasGestures';
import { useAutoFullscreen } from './helpers/fullscreen';
import { hapticTick, usePlatformLayout } from './helpers/platform';
import { defaultSave, expandGridColumns, resetSaveProgress, saveSystem } from './saveConfig';
import { attachGameLifecycles, initRundotHost } from './sdk/rundot';
import { AnnouncementRibbon, type RibbonAnnouncement } from './ui/AnnouncementRibbon';
import { BossHealthBar } from './ui/BossHealthBar';
import { BottomBattleBar } from './ui/BottomBattleBar';
import { BottomPrepBar } from './ui/BottomPrepBar';
import { CampaignMapOverlay } from './ui/CampaignMapOverlay';
import { ConfirmModal } from './ui/ConfirmModal';
import { DevDrawer } from './ui/DevDrawer';
import { HudFxCanvas, type HudFxController } from './ui/HudFxCanvas';
import { MainMenu } from './ui/MainMenu';
import { PauseSettingsModal } from './ui/PauseSettingsModal';
import { ResultOverlay } from './ui/ResultOverlay';
import { RotateOverlay } from './ui/RotateOverlay';
import { StageSelectModal } from './ui/StageSelectModal';
import { TopBar, type PillArrivalPulse } from './ui/TopBar';
import { UpgradesModal } from './ui/UpgradesModal';
import { WoodlandSvgDefs } from './ui/woodlandSvg';

export function computeMergeableSlots(batches: BatchGrid[]): Set<string> {
  const result = new Set<string>();
  for (let bIdx = 0; bIdx < batches.length; bIdx++) {
    const b = batches[bIdx];
    const entries = Object.entries(b.slots);
    for (let i = 0; i < entries.length; i++) {
      const [k, u] = entries[i];
      for (let j = i + 1; j < entries.length; j++) {
        const [ok, ou] = entries[j];
        if (ou.kind === u.kind && ou.major === u.major && ou.stars === u.stars) {
          result.add(`${bIdx}:${k}`);
          result.add(`${bIdx}:${ok}`);
        }
      }
    }
  }
  return result;
}

export function isHudSnapshotEqual(a: HudSnapshot, b: HudSnapshot): boolean {
  if (
    a.phase !== b.phase ||
    a.level !== b.level ||
    a.highestLevelCleared !== b.highestLevelCleared ||
    Math.ceil(a.fortressHp) !== Math.ceil(b.fortressHp) ||
    a.fortressMaxHp !== b.fortressMaxHp ||
    a.spirits !== b.spirits ||
    a.coins !== b.coins ||
    a.pendingBatches !== b.pendingBatches ||
    a.subWavesSpawned !== b.subWavesSpawned ||
    a.totalSubWaves !== b.totalSubWaves ||
    a.unitCapUsed !== b.unitCapUsed ||
    a.unitCapMax !== b.unitCapMax ||
    a.aliveMushrooms !== b.aliveMushrooms ||
    a.aliveBugs !== b.aliveBugs ||
    a.bugsKilledThisRun !== b.bugsKilledThisRun ||
    a.autoFocus !== b.autoFocus ||
    a.gameSpeed !== b.gameSpeed ||
    a.muted !== b.muted ||
    a.sfxVolume !== b.sfxVolume ||
    a.showFloatingNumbers !== b.showFloatingNumbers ||
    a.graphicsQuality !== b.graphicsQuality ||
    a.autoFullscreen !== b.autoFullscreen ||
    Math.round(a.nextBatchTimer * 10) !== Math.round(b.nextBatchTimer * 10) ||
    Math.round(a.nextSubWaveTimer * 10) !== Math.round(b.nextSubWaveTimer * 10) ||
    Math.round(a.viewportNorm.start * 250) !== Math.round(b.viewportNorm.start * 250) ||
    Math.round(a.viewportNorm.width * 250) !== Math.round(b.viewportNorm.width * 250) ||
    (a.boss?.hp ?? -1) !== (b.boss?.hp ?? -1) ||
    a.radarDots.length !== b.radarDots.length
  ) {
    return false;
  }

  for (let i = 0; i < a.radarDots.length; i++) {
    const da = a.radarDots[i];
    const db = b.radarDots[i];
    if (
      da.team !== db.team ||
      da.large !== db.large ||
      Math.round(da.xNorm * 120) !== Math.round(db.xNorm * 120)
    ) {
      return false;
    }
  }
  return true;
}

function buildHudSnapshot(
  world: BattleWorld,
  save: SporewarsSave,
  camera: CameraController,
  vw: number,
  vh: number,
  pendingCoins = 0,
  pendingSpirits = 0
): HudSnapshot {
  let aliveMushrooms = 0;
  let aliveBugs = 0;
  for (const u of world.units) {
    if (!u.alive) continue;
    if (u.team === 'mushroom') aliveMushrooms++;
    else aliveBugs++;
  }
  const levelDef = getLevelDef(save.level);
  const waveProg = world.getWaveProgress();
  const unitCapUsed = save.batches.reduce((sum, b) => sum + Object.keys(b.slots).length, 0);
  const unitCapMax = save.batches.reduce((sum, b) => sum + b.rows * b.cols, 0);

  return {
    phase: world.phase,
    level: save.level,
    levelName: levelDef.name,
    levelSubtitle: levelDef.subtitle,
    highestLevelCleared: save.highestLevelCleared,
    fortressHp: world.fortressHp,
    fortressMaxHp: world.fortressMaxHp,
    spirits: Math.max(0, save.spirits - pendingSpirits),
    coins: Math.max(0, save.coins - pendingCoins),
    nextBatchTimer: world.nextBatchTimer,
    deployInterval: world.deployInterval,
    pendingBatches: world.getPendingBatchCount(),
    subWavesSpawned: waveProg.spawned,
    totalSubWaves: waveProg.total,
    nextSubWaveTimer: waveProg.nextWaveIn,
    hasBossInLevel: waveProg.hasBossInLevel,
    boss: world.getActiveBoss(),
    unitCapUsed,
    unitCapMax,
    aliveMushrooms,
    aliveBugs,
    totalBugsInLevel: world.totalBugsInLevel,
    bugsKilledThisRun: world.bugsKilledThisRun,
    spiritsRefundedThisRun: world.spiritsRefundedThisRun,
    coinsEarnedThisRun: world.coinsEarnedThisRun,
    survivorsReturned: world.survivorsReturned,
    radarDots: world.getRadarDots(),
    viewportNorm: camera.getViewportNorm(vw, vh),
    autoFocus: save.settings.autoFocus,
    gameSpeed: save.settings.gameSpeed,
    muted: save.settings.muted,
    sfxVolume: save.settings.sfxVolume,
    showFloatingNumbers: save.settings.showFloatingNumbers,
    graphicsQuality: save.settings.graphicsQuality,
    autoFullscreen: save.settings.autoFullscreen,
  };
}

function countAffordableUpgrades(save: SporewarsSave): number {
  const grid = save.batches[0];
  const budget = save.spirits + save.coins;
  let count = 0;

  if (save.coins >= getWallArcherCost(save.castleUpgrades.wallArchers)) {
    count++;
  }
  if (save.coins >= getTowerMageCost(save.castleUpgrades.towerMages)) {
    count++;
  }
  if (grid && grid.rows < MAX_GRID_ROWS && save.coins >= getExpandRowsCost(grid.rows)) {
    count++;
  }
  if (grid && save.coins >= getExpandColsCost(grid.cols)) {
    count++;
  }

  const globalBases: Array<[keyof SporewarsSave['globalUpgrades'], number]> = [
    ['hpLevel', 30],
    ['atkLevel', 35],
    ['deployTimerLevel', 45],
    ['lootLevel', 40],
  ];
  for (const [key, base] of globalBases) {
    if (budget >= getGlobalUpgradeCost(save.globalUpgrades[key], base)) {
      count++;
    }
  }
  return count;
}

export const App: React.FC = () => {
  const layout = usePlatformLayout();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const saveRef = useRef<SporewarsSave>(defaultSave());
  const worldRef = useRef<BattleWorld>(new BattleWorld((sfx) => soundEngine.play(sfx)));
  const cameraRef = useRef<CameraController>(new CameraController());
  const atlasRef = useRef<SpriteAtlas>({});
  const renderer3dRef = useRef<ThreeRenderer25D | null>(null);
  const pausedRef = useRef(false);
  const uiPausedRef = useRef(true);
  const edgePanRef = useRef<-1 | 0 | 1>(0);
  const keysRef = useRef<Set<string>>(new Set());
  const hadBossRef = useRef(false);
  const ribbonTimerRef = useRef<number | null>(null);

  const mergeableSlotsRef = useRef<Set<string>>(new Set());
  const mergeVersionRef = useRef(0);
  const highlightedSlotsRef = useRef<Set<string>>(new Set());
  const dragStateRef = useRef<DragRenderState | null>(null);

  const coinPillRef = useRef<HTMLSpanElement | null>(null);
  const spiritPillRef = useRef<HTMLSpanElement | null>(null);
  const hudFxRef = useRef<HudFxController | null>(null);
  const pendingCoinsRef = useRef(0);
  const pendingSpiritsRef = useRef(0);
  const [coinArrival, setCoinArrival] = useState<PillArrivalPulse>({ seq: 0, delta: 0 });
  const [spiritArrival, setSpiritArrival] = useState<PillArrivalPulse>({ seq: 0, delta: 0 });

  const [ready, setReady] = useState(false);
  const [runMode, setRunMode] = useState<'host' | 'mock'>('mock');
  const [screen, setScreen] = useState<'menu' | 'map' | 'playing'>('menu');
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const campaignMapRef = useRef<CampaignMap3D>(new CampaignMap3D());
  const [mapNodes, setMapNodes] = useState<ProjectedMapNode[]>([]);
  const [mapEdgeScrollDir, setMapEdgeScrollDir] = useState<-1 | 0 | 1>(0);

  const [stageSelectOpen, setStageSelectOpen] = useState(false);
  const [pauseSettingsOpen, setPauseSettingsOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'abandon' | 'quit' | null>(null);
  const [announcement, setAnnouncement] = useState<RibbonAnnouncement | null>(null);

  const [activeTool, setActiveTool] = useState<PrepTool>('swordsman');
  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;

  const [selectionMode, setSelectionMode] = useState<SelectionMode>('single');
  const selectionModeRef = useRef(selectionMode);
  selectionModeRef.current = selectionMode;

  const [upgradesOpen, setUpgradesOpen] = useState(false);
  const [devOpen, setDevOpen] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(() =>
    buildHudSnapshot(worldRef.current, saveRef.current, cameraRef.current, 1280, 720)
  );
  const lastHudRef = useRef<HudSnapshot>(hud);
  const [, setVersionTick] = useState(0);

  const isPortraitBlocked = layout.isPhone && layout.isPortrait;
  uiPausedRef.current =
    screen !== 'playing' || pauseSettingsOpen || confirmAction !== null || isPortraitBlocked;

  const { isFullscreen, canFullscreen, toggleFullscreen, enterFullscreen } = useAutoFullscreen({
    enabled: saveRef.current.settings.autoFullscreen,
    isTouch: layout.isTouch,
  });

  const showRibbon = useCallback((title: string, tone: RibbonAnnouncement['tone']) => {
    if (ribbonTimerRef.current !== null) {
      window.clearTimeout(ribbonTimerRef.current);
    }
    setAnnouncement({ id: Date.now(), title, tone });
    ribbonTimerRef.current = window.setTimeout(() => {
      setAnnouncement(null);
      ribbonTimerRef.current = null;
    }, 2400);
  }, []);

  const syncHud = useCallback(() => {
    const canvas = canvasRef.current;
    const vw = canvas?.clientWidth || window.innerWidth;
    const vh = canvas?.clientHeight || window.innerHeight;
    mergeableSlotsRef.current = computeMergeableSlots(saveRef.current.batches);
    mergeVersionRef.current += 1;
    const next = buildHudSnapshot(
      worldRef.current,
      saveRef.current,
      cameraRef.current,
      vw,
      vh,
      pendingCoinsRef.current,
      pendingSpiritsRef.current
    );
    lastHudRef.current = next;
    setHud(next);
    setVersionTick((v) => v + 1);
  }, []);

  const flushPendingLoot = useCallback((clearFx = false) => {
    pendingCoinsRef.current = 0;
    pendingSpiritsRef.current = 0;
    if (clearFx) {
      hudFxRef.current?.clear();
    }
  }, []);

  const handleLootArrive = useCallback(
    (kind: 'coin' | 'spirit', amount: number) => {
      if (kind === 'coin') {
        pendingCoinsRef.current = Math.max(0, pendingCoinsRef.current - amount);
        setCoinArrival((prev) => ({ seq: prev.seq + 1, delta: amount }));
        soundEngine.play('coin');
      } else {
        pendingSpiritsRef.current = Math.max(0, pendingSpiritsRef.current - amount);
        setSpiritArrival((prev) => ({ seq: prev.seq + 1, delta: amount }));
        soundEngine.play('spirit');
      }
      const canvas = canvasRef.current;
      const vw = canvas?.clientWidth || window.innerWidth;
      const vh = canvas?.clientHeight || window.innerHeight;
      const next = buildHudSnapshot(
        worldRef.current,
        saveRef.current,
        cameraRef.current,
        vw,
        vh,
        pendingCoinsRef.current,
        pendingSpiritsRef.current
      );
      lastHudRef.current = next;
      setHud(next);
    },
    []
  );

  useEffect(() => {
    let mounted = true;
    let unsubLifecycles: (() => void) | null = null;

    (async () => {
      const [hostStatus, loadedSave, atlas] = await Promise.all([
        initRundotHost(),
        saveSystem.load(),
        loadSpriteAtlas(),
      ]);
      if (!mounted) return;

      saveRef.current = loadedSave;
      atlasRef.current = atlas;
      soundEngine.muted = loadedSave.settings.muted;
      soundEngine.setVolume(loadedSave.settings.sfxVolume);
      cameraRef.current.focusPrepCourtyard(loadedSave.batches[0]?.cols ?? 4);

      saveSystem.attachLifecycleFlush();
      saveSystem.exposeConsoleHelpers('sporewarsSave');
      unsubLifecycles = attachGameLifecycles({
        onPause: () => {
          pausedRef.current = true;
          void saveSystem.flush();
        },
        onResume: () => {
          pausedRef.current = false;
        },
      });

      setRunMode(hostStatus.mode);
      setReady(true);
      syncHud();
    })();

    return () => {
      mounted = false;
      unsubLifecycles?.();
      if (ribbonTimerRef.current !== null) {
        window.clearTimeout(ribbonTimerRef.current);
      }
      renderer3dRef.current?.dispose();
      renderer3dRef.current = null;
    };
  }, [syncHud]);

  // Apply adaptive graphics quality whenever setting or platform changes
  useEffect(() => {
    renderer3dRef.current?.setQuality(saveRef.current.settings.graphicsQuality, layout.isPhone);
  }, [ready, layout.isPhone, hud.graphicsQuality]);

  // Main 60 FPS game loop (Three.js Semi-2.5D)
  useEffect(() => {
    if (!ready) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!renderer3dRef.current) {
      renderer3dRef.current = new ThreeRenderer25D(canvas, atlasRef.current);
      renderer3dRef.current.setQuality(saveRef.current.settings.graphicsQuality, layout.isPhone);
    }

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;
    let lastHudCamX = cameraRef.current.x;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (pausedRef.current) return;

      const save = saveRef.current;
      const world = worldRef.current;
      const camera = cameraRef.current;
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      const activeScreen = screenRef.current;

      // Campaign Map 2.5D mode (Candy-Crush vertical swipe map for Levels 1–5)
      if (activeScreen === 'map') {
        const r3d = renderer3dRef.current;
        const map3d = campaignMapRef.current;
        if (r3d) {
          map3d.ensureBuilt(r3d.getKenneyModels());
          map3d.update(rawDt, save.highestLevelCleared, save.level);
          r3d.renderCustomScene(map3d.scene, map3d.camera, cw, ch);
          hudAccum += rawDt;
          if (hudAccum >= 0.04) {
            hudAccum = 0;
            setMapNodes(map3d.getProjectedNodes(cw, ch, save.highestLevelCleared, save.level));
          }
        }
        return;
      }

      // Main Menu Constant Warfare background skirmish
      if (activeScreen === 'menu') {
        const baseScale = Math.max(0.01, ch / 720);
        const worldSpan = cw / (baseScale * Math.max(0.55, camera.zoom));
        const offscreenRightX = camera.x + worldSpan + 140;
        if (!pauseSettingsOpen) {
          world.stepMenuSkirmish(rawDt, offscreenRightX);
        }
        camera.x += (120 - camera.x) * Math.min(1, rawDt * 4);
        camera.zoom += (0.95 - camera.zoom) * Math.min(1, rawDt * 4);
        renderer3dRef.current?.render(cw, ch, world, camera, {
          save,
          highlightedSlots: highlightedSlotsRef.current,
          mergeableSlots: mergeableSlotsRef.current,
          mergeVersion: mergeVersionRef.current,
        });
        return;
      }

      if (world.phase === 'battle' && !uiPausedRef.current) {
        const speedMult = save.settings.gameSpeed;
        for (let s = 0; s < speedMult; s++) {
          world.step(rawDt);
        }

        const spawned = world.drainSpawnedLoot();
        for (const item of spawned) {
          if (item.kind === 'coin') pendingCoinsRef.current += item.amount;
          else pendingSpiritsRef.current += item.amount;
        }

        const activeBoss = world.getActiveBoss();
        if (!hadBossRef.current && activeBoss !== null) {
          hadBossRef.current = true;
          showRibbon('⚠ BOSS APPROACHING ⚠', 'violet');
        } else if (activeBoss === null && world.phase !== 'battle') {
          hadBossRef.current = false;
        }

        if (world.phase !== 'battle') {
          flushPendingLoot(false);
          saveSystem.save();
          syncHud();
        }
      } else if ((world.phase === 'victory' || world.phase === 'defeat') && !uiPausedRef.current) {
        world.stepVisuals(rawDt);
      }

      let panDir: -1 | 0 | 1 = edgePanRef.current;
      if (keysRef.current.has('ArrowLeft') || keysRef.current.has('KeyA')) panDir = -1;
      if (keysRef.current.has('ArrowRight') || keysRef.current.has('KeyD')) panDir = 1;
      if (uiPausedRef.current) panDir = 0;

      const gridCols = save.batches[0]?.cols ?? 4;
      camera.update(rawDt, cw, ch, gridCols, {
        isBattle: world.phase === 'battle',
        autoFocus: save.settings.autoFocus,
        frontline: world.getFrontlineBounds(),
        edgePanDir: panDir,
      });

      saveSystem.tick(rawDt);

      renderer3dRef.current?.render(cw, ch, world, camera, {
        save,
        highlightedSlots: highlightedSlotsRef.current,
        mergeableSlots: mergeableSlotsRef.current,
        mergeVersion: mergeVersionRef.current,
        dragState: dragStateRef.current,
      });

      const launched = world.drainLaunchedLoot();
      if (launched.length > 0) {
        const r3d = renderer3dRef.current;
        const fxCtrl = hudFxRef.current;
        if (r3d && fxCtrl && screenRef.current === 'playing') {
          for (const item of launched) {
            const pt = r3d.worldToScreen(item.x, item.y, item.z);
            const sx = pt ? Math.max(16, Math.min(cw - 16, pt.x)) : cw * 0.5;
            const sy = pt ? Math.max(48, Math.min(ch - 16, pt.y)) : ch * 0.5;
            fxCtrl.launchLoot(item.kind, item.amount, sx, sy);
          }
        } else {
          for (const item of launched) {
            if (item.kind === 'coin') {
              pendingCoinsRef.current = Math.max(0, pendingCoinsRef.current - item.amount);
            } else {
              pendingSpiritsRef.current = Math.max(0, pendingSpiritsRef.current - item.amount);
            }
          }
        }
      }

      if (screenRef.current === 'playing' && !uiPausedRef.current) {
        hudFxRef.current?.render(rawDt, world, renderer3dRef.current, save.settings.showFloatingNumbers);
      }

      if (screenRef.current === 'menu' || uiPausedRef.current) return;

      if (world.phase === 'prep') {
        if (Math.abs(camera.x - lastHudCamX) > 0.5) {
          lastHudCamX = camera.x;
          const next = buildHudSnapshot(
            world,
            save,
            camera,
            cw,
            ch,
            pendingCoinsRef.current,
            pendingSpiritsRef.current
          );
          if (!isHudSnapshotEqual(lastHudRef.current, next)) {
            lastHudRef.current = next;
            setHud(next);
          }
        }
      } else {
        hudAccum += rawDt;
        if (hudAccum >= 0.1) {
          hudAccum = 0;
          lastHudCamX = camera.x;
          const next = buildHudSnapshot(
            world,
            save,
            camera,
            cw,
            ch,
            pendingCoinsRef.current,
            pendingSpiritsRef.current
          );
          if (!isHudSnapshotEqual(lastHudRef.current, next)) {
            lastHudRef.current = next;
            setHud(next);
          }
        }
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [ready, layout.isPhone, pauseSettingsOpen, showRibbon, syncHud, flushPendingLoot]);

  // 2.5D Campaign Map: clickable 3D towers, desktop RTS top/bottom edge-scroll, and touch swipe/wheel
  useEffect(() => {
    if (screen !== 'map') return;
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let lastY = 0;
    let lastEdgeDir: -1 | 0 | 1 = 0;
    const map3d = campaignMapRef.current;

    const updateEdgeDir = (dir: -1 | 0 | 1) => {
      if (dir !== lastEdgeDir) {
        lastEdgeDir = dir;
        map3d.setEdgeScrollDir(dir);
        setMapEdgeScrollDir(dir);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement)?.closest('button')) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (dragging) {
        const dy = e.clientY - lastY;
        lastY = e.clientY;
        map3d.scrollByPixels(dy);
        return;
      }
      if (!layout.isTouch) {
        const canvas = canvasRef.current;
        if (canvas) {
          const hit = map3d.pickStageAt(e.clientX, e.clientY, canvas.getBoundingClientRect());
          map3d.setHoveredLevel(hit);
          const unlocked = hit !== null && hit <= saveRef.current.highestLevelCleared + 1;
          canvas.style.cursor = unlocked ? 'pointer' : 'default';
        }
        const dir: -1 | 0 | 1 =
          e.clientY < 56 ? -1 : e.clientY > window.innerHeight - 56 ? 1 : 0;
        updateEdgeDir(dir);
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      const moved = Math.hypot(e.clientX - startX, e.clientY - startY);
      if (moved < 8) {
        const canvas = canvasRef.current;
        if (canvas) {
          const hit = map3d.pickStageAt(e.clientX, e.clientY, canvas.getBoundingClientRect());
          if (hit !== null) {
            const save = saveRef.current;
            if (hit <= save.highestLevelCleared + 1) {
              soundEngine.play('ui_confirm');
              save.level = hit;
              worldRef.current.abortToPrep();
              setScreen('playing');
              cameraRef.current.focusPrepCourtyard(save.batches[0]?.cols ?? 4);
              saveSystem.save();
              syncHud();
            } else {
              soundEngine.play('ui_error');
            }
          }
        }
      }
    };
    const onWheel = (e: WheelEvent) => {
      map3d.scrollByPixels(-e.deltaY * 0.8);
    };
    const onMouseLeave = () => {
      updateEdgeDir(0);
      map3d.setHoveredLevel(null);
      if (canvasRef.current) canvasRef.current.style.cursor = 'default';
    };

    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('wheel', onWheel);
      document.removeEventListener('mouseleave', onMouseLeave);
      map3d.setEdgeScrollDir(0);
      map3d.setHoveredLevel(null);
      setMapEdgeScrollDir(0);
      if (canvasRef.current) canvasRef.current.style.cursor = 'default';
    };
  }, [screen, layout.isTouch, syncHud]);

  const spendBudget = useCallback((cost: number): boolean => {
    const save = saveRef.current;
    if (save.spirits + save.coins < cost) return false;
    const fromSpirits = Math.min(save.spirits, cost);
    save.spirits -= fromSpirits;
    save.coins -= cost - fromSpirits;
    return true;
  }, []);

  const findSlotAtClient = useCallback(
    (clientX: number, clientY: number): { bIdx: number; r: number; c: number } | null => {
      const worldPt = renderer3dRef.current?.screenToWorld(clientX, clientY);
      if (!worldPt) return null;
      const save = saveRef.current;
      for (let bIdx = 0; bIdx < save.batches.length; bIdx++) {
        const batch = save.batches[bIdx];
        for (let r = 0; r < batch.rows; r++) {
          for (let c = 0; c < batch.cols; c++) {
            const pos = getSlotWorldPos(bIdx, r, c, batch);
            if (Math.abs(worldPt.x - pos.x) <= 19 && Math.abs(worldPt.y - pos.y) <= 19) {
              return { bIdx, r, c };
            }
          }
        }
      }
      return null;
    },
    []
  );

  const actOnSlot = useCallback(
    (clientX: number, clientY: number, forceSell: boolean) => {
      if (screenRef.current !== 'playing' || uiPausedRef.current || worldRef.current.phase !== 'prep') {
        return;
      }
      const hit = findSlotAtClient(clientX, clientY);
      if (!hit) return;

      const save = saveRef.current;
      const batch = save.batches[hit.bIdx];

      const mode = selectionModeRef.current;
      const tool = activeToolRef.current;
      const targetKeys: Array<[number, number]> = [];
      if (mode === 'single') targetKeys.push([hit.r, hit.c]);
      else if (mode === 'row') {
        for (let cc = 0; cc < batch.cols; cc++) targetKeys.push([hit.r, cc]);
      } else if (mode === 'col') {
        for (let rr = 0; rr < batch.rows; rr++) targetKeys.push([rr, hit.c]);
      } else {
        for (let rr = 0; rr < batch.rows; rr++) {
          for (let cc = 0; cc < batch.cols; cc++) targetKeys.push([rr, cc]);
        }
      }

      let changed = false;
      if (forceSell || tool === 'sell') {
        for (const [tr, tc] of targetKeys) {
          const key = `${tr},${tc}`;
          const existing = batch.slots[key];
          if (existing) {
            save.spirits += existing.deploymentCost;
            delete batch.slots[key];
            changed = true;
          }
        }
        if (changed) {
          soundEngine.play('spirit');
          hapticTick(forceSell ? [14, 24, 14] : 10);
        }
      } else {
        const stat = UNIT_STATS[tool];
        for (const [tr, tc] of targetKeys) {
          const key = `${tr},${tc}`;
          if (batch.slots[key]) continue;
          if (!spendBudget(stat.cost)) break;
          batch.slots[key] = {
            id: `${tool}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            kind: tool,
            major: 1,
            stars: 0,
            deploymentCost: stat.cost,
          };
          changed = true;
        }
        if (changed) {
          soundEngine.play('place');
          hapticTick(10);
        } else {
          soundEngine.play('ui_error');
        }
      }

      if (changed) {
        saveSystem.save();
        syncHud();
      }
    },
    [findSlotAtClient, spendBudget, syncHud]
  );

  // Unified Pointer / Touch Gesture Controller
  useEffect(() => {
    if (!ready) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    return attachCanvasGestures(canvas, {
      isInteractive: () => screenRef.current === 'playing' && !uiPausedRef.current,
      onTap: (cx, cy, isSecondary) => {
        actOnSlot(cx, cy, isSecondary);
      },
      onLongPress: (cx, cy) => {
        actOnSlot(cx, cy, true);
      },
      onPanStart: () => {
        highlightedSlotsRef.current.clear();
        if (worldRef.current.phase === 'battle' && saveRef.current.settings.autoFocus) {
          saveRef.current.settings.autoFocus = false;
          syncHud();
        }
      },
      onPanDelta: (dxScreen) => {
        const cw = canvas.clientWidth || window.innerWidth;
        const ch = canvas.clientHeight || window.innerHeight;
        cameraRef.current.panScreenDelta(dxScreen, cw, ch, saveRef.current.batches[0]?.cols ?? 4);
      },
      onPanRelease: (vxScreen) => {
        const ch = canvas.clientHeight || window.innerHeight;
        cameraRef.current.setPanVelocity(vxScreen, ch);
      },
      onPinchZoom: (ratio, midX, midDx) => {
        const cw = canvas.clientWidth || window.innerWidth;
        const ch = canvas.clientHeight || window.innerHeight;
        if (worldRef.current.phase === 'battle' && saveRef.current.settings.autoFocus) {
          saveRef.current.settings.autoFocus = false;
          syncHud();
        }
        const cols = saveRef.current.batches[0]?.cols ?? 4;
        cameraRef.current.pinchZoom(ratio, midX, cw, ch, cols);
        if (Math.abs(midDx) > 0.2) {
          cameraRef.current.panScreenDelta(midDx, cw, ch, cols);
        }
      },
      canStartUnitDrag: (startX, startY) => {
        if (
          screenRef.current !== 'playing' ||
          uiPausedRef.current ||
          worldRef.current.phase !== 'prep' ||
          activeToolRef.current === 'sell'
        ) {
          return false;
        }
        const hit = findSlotAtClient(startX, startY);
        if (!hit) return false;
        const grid = saveRef.current.batches[0];
        return Boolean(grid?.slots[`${hit.r},${hit.c}`]);
      },
      onUnitDragStart: (startX, startY) => {
        const hit = findSlotAtClient(startX, startY);
        if (!hit) return;
        const grid = saveRef.current.batches[0];
        const sourceKey = `${hit.r},${hit.c}`;
        const unit = grid?.slots[sourceKey];
        if (!unit) return;
        highlightedSlotsRef.current.clear();
        const pos = getSlotWorldPos(0, hit.r, hit.c, grid);
        dragStateRef.current = {
          sourceKey,
          unit,
          worldX: pos.x,
          worldY: pos.y,
          hoverKey: null,
          dropAction: null,
        };
        soundEngine.play('ui_hover');
        hapticTick(8);
      },
      onUnitDragMove: (cx, cy) => {
        const ds = dragStateRef.current;
        if (!ds) return;
        const wp = renderer3dRef.current?.screenToWorld(cx, cy);
        if (wp) {
          ds.worldX = wp.x;
          ds.worldY = wp.y;
        }
        const hit = findSlotAtClient(cx, cy);
        const grid = saveRef.current.batches[0];
        if (hit && grid) {
          const targetKey = `${hit.r},${hit.c}`;
          if (targetKey === ds.sourceKey) {
            ds.hoverKey = null;
            ds.dropAction = null;
          } else {
            ds.hoverKey = `0:${targetKey}`;
            const targetUnit = grid.slots[targetKey];
            if (!targetUnit) ds.dropAction = 'move';
            else if (canMerge(ds.unit, targetUnit)) ds.dropAction = 'merge';
            else ds.dropAction = 'swap';
          }
        } else {
          ds.hoverKey = null;
          ds.dropAction = null;
        }
        if (!layout.isTouch) {
          const w = window.innerWidth;
          if (cx < 48) edgePanRef.current = -1;
          else if (cx > w - 48) edgePanRef.current = 1;
          else edgePanRef.current = 0;
        }
      },
      onUnitDragEnd: (cx, cy, cancelled) => {
        const ds = dragStateRef.current;
        dragStateRef.current = null;
        edgePanRef.current = 0;
        if (!ds || cancelled) return;

        const hit = findSlotAtClient(cx, cy);
        const grid = saveRef.current.batches[0];
        if (!hit || !grid) return;

        const targetKey = `${hit.r},${hit.c}`;
        if (targetKey === ds.sourceKey) return;
        const sourceUnit = grid.slots[ds.sourceKey];
        if (!sourceUnit) return;

        const targetUnit = grid.slots[targetKey];
        if (!targetUnit) {
          grid.slots[targetKey] = sourceUnit;
          delete grid.slots[ds.sourceKey];
          soundEngine.play('place');
          hapticTick(10);
        } else if (canMerge(sourceUnit, targetUnit)) {
          grid.slots[targetKey] = mergePair(targetUnit, sourceUnit);
          delete grid.slots[ds.sourceKey];
          soundEngine.play('merge');
          hapticTick([12, 18, 12]);
        } else {
          grid.slots[targetKey] = sourceUnit;
          grid.slots[ds.sourceKey] = targetUnit;
          soundEngine.play('place');
          hapticTick(10);
        }
        saveSystem.save();
        syncHud();
      },
      onHoverMove: (cx, cy) => {
        if (worldRef.current.phase !== 'prep') {
          if (highlightedSlotsRef.current.size > 0) highlightedSlotsRef.current.clear();
          return;
        }
        const hit = findSlotAtClient(cx, cy);
        const next = new Set<string>();
        if (hit) {
          const batch = saveRef.current.batches[hit.bIdx];
          const mode = selectionModeRef.current;
          if (mode === 'single') next.add(`${hit.bIdx}:${hit.r},${hit.c}`);
          else if (mode === 'row') {
            for (let cc = 0; cc < batch.cols; cc++) next.add(`${hit.bIdx}:${hit.r},${cc}`);
          } else if (mode === 'col') {
            for (let rr = 0; rr < batch.rows; rr++) next.add(`${hit.bIdx}:${rr},${hit.c}`);
          } else {
            for (let rr = 0; rr < batch.rows; rr++) {
              for (let cc = 0; cc < batch.cols; cc++) next.add(`${hit.bIdx}:${rr},${cc}`);
            }
          }
        }
        highlightedSlotsRef.current = next;
      },
      onHoverLeave: () => {
        highlightedSlotsRef.current.clear();
      },
    });
  }, [ready, actOnSlot, findSlotAtClient, syncHud, layout.isTouch]);

  // Keyboard panning & HUD shortcuts
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keysRef.current.add(e.code);

      if (e.code === 'F9') {
        e.preventDefault();
        setDevOpen((o) => !o);
        return;
      }

      if (e.code === 'Escape') {
        if (confirmAction !== null) {
          setConfirmAction(null);
        } else if (stageSelectOpen) {
          setStageSelectOpen(false);
        } else if (upgradesOpen) {
          setUpgradesOpen(false);
        } else if (pauseSettingsOpen) {
          setPauseSettingsOpen(false);
        } else if (devOpen) {
          setDevOpen(false);
        } else if (screen === 'playing' && worldRef.current.phase !== 'victory' && worldRef.current.phase !== 'defeat') {
          setPauseSettingsOpen(true);
        }
        return;
      }

      if (
        screen === 'playing' &&
        worldRef.current.phase === 'prep' &&
        !upgradesOpen &&
        !pauseSettingsOpen &&
        confirmAction === null
      ) {
        if (e.key === '1') setActiveTool('swordsman');
        else if (e.key === '2') setActiveTool('archer');
        else if (e.key === '3') setActiveTool('knight');
        else if (e.key === '4') setActiveTool('sell');
      }
    };

    const up = (e: KeyboardEvent) => keysRef.current.delete(e.code);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [screen, stageSelectOpen, upgradesOpen, pauseSettingsOpen, confirmAction, devOpen]);

  const handleMerge = useCallback(() => {
    const save = saveRef.current;
    let totalMerged = 0;
    for (const batch of save.batches) {
      totalMerged += mergeSlotsInBatch(batch);
    }
    if (totalMerged > 0) {
      soundEngine.play('merge');
      hapticTick([12, 18, 12]);
      saveSystem.save();
      syncHud();
    }
  }, [syncHud]);

  const handleStartWave = useCallback(() => {
    const save = saveRef.current;
    const levelDef = getLevelDef(save.level);
    hadBossRef.current = false;
    highlightedSlotsRef.current.clear();
    worldRef.current.startLevel(save, levelDef);
    cameraRef.current.focusBattleStart();
    showRibbon(`STAGE ${levelDef.level}: ${levelDef.name.toUpperCase()}`, 'emerald');
    syncHud();
  }, [showRibbon, syncHud]);

  const handleReturnToPrep = useCallback(() => {
    hadBossRef.current = false;
    flushPendingLoot(true);
    worldRef.current.abortToPrep();
    cameraRef.current.focusPrepCourtyard(saveRef.current.batches[0]?.cols ?? 4);
    saveSystem.save();
    syncHud();
  }, [syncHud, flushPendingLoot]);

  const handleReturnToMap = useCallback(() => {
    hadBossRef.current = false;
    flushPendingLoot(true);
    worldRef.current.abortToPrep();
    setPauseSettingsOpen(false);
    setUpgradesOpen(false);
    setConfirmAction(null);
    saveSystem.save();
    const save = saveRef.current;
    campaignMapRef.current.focusLevel(save.level);
    setScreen('map');
    const cw = canvasRef.current?.clientWidth || window.innerWidth;
    const ch = canvasRef.current?.clientHeight || window.innerHeight;
    setMapNodes(
      campaignMapRef.current.getProjectedNodes(cw, ch, save.highestLevelCleared, save.level)
    );
    syncHud();
  }, [syncHud, flushPendingLoot]);

  const handleReplayStage = useCallback(() => {
    const save = saveRef.current;
    if (
      worldRef.current.phase === 'victory' &&
      save.level > 1 &&
      save.highestLevelCleared >= save.level - 1
    ) {
      const clearedLevel = Math.min(5, save.level - 1);
      if (save.highestLevelCleared >= clearedLevel) {
        save.level = clearedLevel;
      }
    }
    handleReturnToPrep();
  }, [handleReturnToPrep]);

  const handleQuitToMenu = useCallback(() => {
    hadBossRef.current = false;
    flushPendingLoot(true);
    setConfirmAction(null);
    setPauseSettingsOpen(false);
    setUpgradesOpen(false);
    worldRef.current.startMenuSkirmish();
    setScreen('menu');
    saveSystem.save();
    syncHud();
  }, [syncHud, flushPendingLoot]);

  const handleToggleMute = useCallback(() => {
    const save = saveRef.current;
    save.settings.muted = !save.settings.muted;
    soundEngine.muted = save.settings.muted;
    if (!save.settings.muted) soundEngine.play('ui_confirm');
    saveSystem.save();
    syncHud();
  }, [syncHud]);

  const handleToggleSpeed = useCallback(() => {
    const save = saveRef.current;
    save.settings.gameSpeed = save.settings.gameSpeed === 1 ? 2 : 1;
    saveSystem.save();
    syncHud();
  }, [syncHud]);

  const handleOpenPause = useCallback(() => setPauseSettingsOpen(true), []);
  const handleOpenUpgrades = useCallback(() => setUpgradesOpen(true), []);

  const handleRadarSeek = useCallback(
    (normX: number) => {
      saveRef.current.settings.autoFocus = false;
      const cw = canvasRef.current?.clientWidth || window.innerWidth;
      const ch = canvasRef.current?.clientHeight || window.innerHeight;
      cameraRef.current.setViewportCenterFromRadar(normX, cw, ch, saveRef.current.batches[0]?.cols ?? 4);
      syncHud();
    },
    [syncHud]
  );

  const handleToggleAutoFocus = useCallback(() => {
    saveRef.current.settings.autoFocus = !saveRef.current.settings.autoFocus;
    saveSystem.save();
    syncHud();
  }, [syncHud]);

  const save = saveRef.current;
  const totalPlacedUnits = save.batches.reduce((s, b) => s + Object.keys(b.slots).length, 0);
  const mergeableCount = save.batches.reduce((s, b) => s + countMergeablePairs(b), 0);
  const affordableUpgradesCount = countAffordableUpgrades(save);

  return (
    <div className="game-shell" data-layout={layout.layoutMode}>
      <WoodlandSvgDefs />

      <canvas
        ref={canvasRef}
        className="game-canvas"
        onWheel={(e) => {
          if (screen !== 'playing' || uiPausedRef.current) return;
          const cw = canvasRef.current?.clientWidth || window.innerWidth;
          const ch = canvasRef.current?.clientHeight || window.innerHeight;
          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          cameraRef.current.panWorldDelta(delta * 1.4, cw, ch, saveRef.current.batches[0]?.cols ?? 4);
        }}
        onMouseMove={(e) => {
          if (layout.isTouch || screen !== 'playing' || uiPausedRef.current) {
            edgePanRef.current = 0;
            return;
          }
          const w = window.innerWidth;
          if (e.clientX < 40) edgePanRef.current = -1;
          else if (e.clientX > w - 40) edgePanRef.current = 1;
          else edgePanRef.current = 0;
        }}
        onMouseLeave={() => {
          edgePanRef.current = 0;
        }}
      />

      {screen === 'menu' && (
        <MainMenu
          layoutMode={layout.layoutMode}
          onPlay={() => {
            campaignMapRef.current.focusLevel(save.level);
            setScreen('map');
            const cw = canvasRef.current?.clientWidth || window.innerWidth;
            const ch = canvasRef.current?.clientHeight || window.innerHeight;
            setMapNodes(
              campaignMapRef.current.getProjectedNodes(cw, ch, save.highestLevelCleared, save.level)
            );
          }}
          onOpenSettings={() => setPauseSettingsOpen(true)}
        />
      )}

      {screen === 'map' && (
        <CampaignMapOverlay
          nodes={mapNodes}
          coins={save.coins}
          spirits={save.spirits}
          highestLevelCleared={save.highestLevelCleared}
          isTouch={layout.isTouch}
          edgeScrollDir={mapEdgeScrollDir}
          onBackToMenu={() => {
            worldRef.current.startMenuSkirmish();
            setScreen('menu');
          }}
        />
      )}

      {screen === 'playing' && (
        <>
          <HudFxCanvas
            coinPillRef={coinPillRef}
            spiritPillRef={spiritPillRef}
            onArrive={handleLootArrive}
            controllerRef={hudFxRef}
          />
          <TopBar
            hud={hud}
            layoutMode={layout.layoutMode}
            isFullscreen={isFullscreen}
            canFullscreen={canFullscreen}
            coinPillRef={coinPillRef}
            spiritPillRef={spiritPillRef}
            coinArrival={coinArrival}
            spiritArrival={spiritArrival}
            onToggleMute={handleToggleMute}
            onToggleSpeed={handleToggleSpeed}
            onToggleFullscreen={toggleFullscreen}
            onOpenPause={handleOpenPause}
          />

          {hud.phase === 'battle' && (
            <BossHealthBar boss={hud.boss} layoutMode={layout.layoutMode} />
          )}

          <AnnouncementRibbon announcement={announcement} layoutMode={layout.layoutMode} />

          {hud.phase === 'prep' && (
            <BottomPrepBar
              layoutMode={layout.layoutMode}
              activeTool={activeTool}
              selectionMode={selectionMode}
              mergeableCount={mergeableCount}
              affordableUpgradesCount={affordableUpgradesCount}
              spirits={save.spirits}
              coins={save.coins}
              totalPlacedUnits={totalPlacedUnits}
              onSelectTool={setActiveTool}
              onSelectMode={setSelectionMode}
              onMerge={handleMerge}
              onOpenUpgrades={handleOpenUpgrades}
              onStartWave={handleStartWave}
            />
          )}

          {hud.phase === 'battle' && (
            <BottomBattleBar
              hud={hud}
              layoutMode={layout.layoutMode}
              onRadarSeek={handleRadarSeek}
              onToggleAutoFocus={handleToggleAutoFocus}
            />
          )}
        </>
      )}

      {stageSelectOpen && (
        <StageSelectModal
          currentLevel={save.level}
          highestLevelCleared={save.highestLevelCleared}
          onSelectLevel={(lvl) => {
            save.level = lvl;
            worldRef.current.abortToPrep();
            setStageSelectOpen(false);
            setScreen('playing');
            cameraRef.current.focusPrepCourtyard(save.batches[0]?.cols ?? 4);
            saveSystem.save();
            syncHud();
          }}
          onClose={() => setStageSelectOpen(false)}
        />
      )}

      {pauseSettingsOpen && (
        <PauseSettingsModal
          context={screen === 'menu' ? 'menu' : 'playing'}
          phase={hud.phase}
          settings={save.settings}
          canFullscreen={canFullscreen}
          onClose={() => setPauseSettingsOpen(false)}
          onChangeVolume={(vol) => {
            save.settings.sfxVolume = vol;
            soundEngine.setVolume(vol);
            saveSystem.save();
            syncHud();
          }}
          onToggleMuted={handleToggleMute}
          onToggleAutoFocus={handleToggleAutoFocus}
          onToggleFloatingNumbers={() => {
            save.settings.showFloatingNumbers = !save.settings.showFloatingNumbers;
            saveSystem.save();
            syncHud();
          }}
          onToggleSpeed={handleToggleSpeed}
          onChangeQuality={(quality) => {
            save.settings.graphicsQuality = quality;
            renderer3dRef.current?.setQuality(quality, layout.isPhone);
            saveSystem.save();
            syncHud();
          }}
          onToggleAutoFullscreen={() => {
            save.settings.autoFullscreen = !save.settings.autoFullscreen;
            saveSystem.save();
            syncHud();
          }}
          onOpenDev={() => {
            setPauseSettingsOpen(false);
            setDevOpen(true);
          }}
          onAbandonWave={() => setConfirmAction('abandon')}
          onReturnToMap={handleReturnToMap}
          onQuitToMenu={() => {
            if (hud.phase === 'battle') {
              setConfirmAction('quit');
            } else {
              handleQuitToMenu();
            }
          }}
        />
      )}

      {confirmAction !== null && (
        <ConfirmModal
          title={confirmAction === 'abandon' ? 'ABANDON WAVE?' : 'QUIT TO MENU?'}
          message={
            confirmAction === 'abandon'
              ? 'Your current wave progress will be lost and you will return to Castle Prep.'
              : 'Your current wave will end and you will return to the Main Menu.'
          }
          confirmLabel={confirmAction === 'abandon' ? 'ABANDON' : 'QUIT'}
          onConfirm={() => {
            if (confirmAction === 'abandon') {
              setConfirmAction(null);
              setPauseSettingsOpen(false);
              handleReturnToPrep();
            } else {
              handleQuitToMenu();
            }
          }}
          onCancel={() => setConfirmAction(null)}
        />
      )}

      {upgradesOpen && (
        <UpgradesModal
          save={save}
          onClose={() => setUpgradesOpen(false)}
          onBuyWallArcher={() => {
            const cost = getWallArcherCost(save.castleUpgrades.wallArchers);
            if (save.coins >= cost) {
              save.coins -= cost;
              save.castleUpgrades.wallArchers += 1;
              soundEngine.play('place');
              saveSystem.save();
              syncHud();
            }
          }}
          onBuyTowerMage={() => {
            const cost = getTowerMageCost(save.castleUpgrades.towerMages);
            if (save.coins >= cost) {
              save.coins -= cost;
              save.castleUpgrades.towerMages += 1;
              soundEngine.play('place');
              saveSystem.save();
              syncHud();
            }
          }}
          onExpandRows={() => {
            const g = save.batches[0];
            const cost = getExpandRowsCost(g.rows);
            if (g.rows < MAX_GRID_ROWS && save.coins >= cost) {
              save.coins -= cost;
              g.rows = Math.min(MAX_GRID_ROWS, g.rows + 1);
              soundEngine.play('place');
              saveSystem.save();
              syncHud();
            }
          }}
          onExpandCols={() => {
            const g = save.batches[0];
            const cost = getExpandColsCost(g.cols);
            if (save.coins >= cost) {
              save.coins -= cost;
              expandGridColumns(g, 1);
              soundEngine.play('place');
              saveSystem.save();
              syncHud();
            }
          }}
          onBuyGlobal={(key) => {
            const bases = {
              hpLevel: 30,
              atkLevel: 35,
              deployTimerLevel: 45,
              lootLevel: 40,
            };
            const cost = getGlobalUpgradeCost(save.globalUpgrades[key], bases[key]);
            if (spendBudget(cost)) {
              save.globalUpgrades[key] += 1;
              soundEngine.play('merge');
              saveSystem.save();
              syncHud();
            }
          }}
        />
      )}

      {screen === 'playing' && (
        <ResultOverlay
          hud={hud}
          onReturnToPrep={handleReturnToPrep}
          onReturnToMap={handleReturnToMap}
          onReplayStage={handleReplayStage}
          onQuitToMenu={handleQuitToMenu}
        />
      )}

      <DevDrawer
        open={devOpen}
        runMode={runMode}
        perfStats={renderer3dRef.current?.getPerfStats()}
        onClose={() => setDevOpen(false)}
        onJumpLevel={(lvl) => {
          save.level = lvl;
          worldRef.current.abortToPrep();
          setScreen('playing');
          cameraRef.current.focusPrepCourtyard(save.batches[0]?.cols ?? 4);
          saveSystem.save();
          syncHud();
        }}
        onAddCurrency={(s, c) => {
          save.spirits += s;
          save.coins += c;
          saveSystem.save();
          syncHud();
        }}
        onAddColumn={() => {
          const g = save.batches[0];
          expandGridColumns(g, 1);
          cameraRef.current.focusPrepCourtyard(g.cols);
          saveSystem.save();
          syncHud();
        }}
        onRunDuel={(preset) => {
          setScreen('playing');
          if (preset === '1v1') {
            worldRef.current.spawnTestDuel([{ kind: 'swordsman', count: 1 }], [{ kind: 'swarmer', count: 1 }]);
          } else if (preset === '1v10') {
            worldRef.current.spawnTestDuel([{ kind: 'knight', count: 1 }], [{ kind: 'swarmer', count: 10 }]);
          } else {
            worldRef.current.spawnTestDuel([{ kind: 'swordsman', count: 3 }], [{ kind: 'tank', count: 1 }]);
          }
          cameraRef.current.focusBattleStart();
          syncHud();
        }}
        onResetSave={() => {
          saveRef.current = resetSaveProgress();
          worldRef.current.abortToPrep();
          cameraRef.current.focusPrepCourtyard(saveRef.current.batches[0]?.cols ?? 4);
          syncHud();
        }}
      />

      {isPortraitBlocked && (
        <RotateOverlay
          canFullscreen={canFullscreen}
          onEnterLandscape={() => void enterFullscreen()}
        />
      )}
    </div>
  );
};
