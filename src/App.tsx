import React, { useEffect, useRef, useState } from 'react';
import { loadSpriteAtlas, type SpriteAtlas } from './art/svgSprites';
import { soundEngine } from './game/audio';
import { CameraController } from './game/camera';
import {
  CASTLE_DEFENDER_STATS,
  MAX_BATCH_COLS,
  MAX_BATCH_ROWS,
  UNIT_STATS,
  getBatchUnlockCost,
  getExpandColsCost,
  getExpandRowsCost,
  getGlobalUpgradeCost,
  getTowerMageCost,
  getWallArcherCost,
} from './game/config';
import { BattleWorld, getSlotWorldPos } from './game/ecs/world';
import { getLevelDef } from './game/levels';
import { countMergeablePairs, mergeSlotsInBatch } from './game/merge';
import { ThreeRenderer25D } from './game/renderer3d';
import type {
  HudSnapshot,
  PrepTool,
  SelectionMode,
  SporewarsSave,
} from './game/types';
import { defaultSave, resetSaveProgress, saveSystem } from './saveConfig';
import { attachGameLifecycles, initRundotHost } from './sdk/rundot';
import { AnnouncementRibbon, type RibbonAnnouncement } from './ui/AnnouncementRibbon';
import { BossHealthBar } from './ui/BossHealthBar';
import { BottomBattleBar } from './ui/BottomBattleBar';
import { BottomPrepBar } from './ui/BottomPrepBar';
import { ConfirmModal } from './ui/ConfirmModal';
import { DevDrawer } from './ui/DevDrawer';
import { MainMenu } from './ui/MainMenu';
import { PauseSettingsModal } from './ui/PauseSettingsModal';
import { ResultOverlay } from './ui/ResultOverlay';
import { StageSelectModal } from './ui/StageSelectModal';
import { TopBar } from './ui/TopBar';
import { UpgradesModal } from './ui/UpgradesModal';
import { WoodlandSvgDefs } from './ui/woodlandSvg';

function buildHudSnapshot(
  world: BattleWorld,
  save: SporewarsSave,
  camera: CameraController,
  vw: number,
  vh: number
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
    spirits: save.spirits,
    coins: save.coins,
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
  };
}

function countAffordableUpgrades(save: SporewarsSave, selectedBatchIdx: number): number {
  const activeBatch = save.batches[selectedBatchIdx] ?? save.batches[0];
  const budget = save.spirits + save.coins;
  let count = 0;

  if (
    save.castleUpgrades.wallArchers < CASTLE_DEFENDER_STATS.wallArcher.maxCount &&
    save.coins >= getWallArcherCost(save.castleUpgrades.wallArchers)
  ) {
    count++;
  }
  if (
    save.castleUpgrades.towerMages < CASTLE_DEFENDER_STATS.towerMage.maxCount &&
    save.coins >= getTowerMageCost(save.castleUpgrades.towerMages)
  ) {
    count++;
  }
  if (activeBatch.rows < MAX_BATCH_ROWS && save.coins >= getExpandRowsCost(activeBatch.rows)) {
    count++;
  }
  if (activeBatch.cols < MAX_BATCH_COLS && save.coins >= getExpandColsCost(activeBatch.cols)) {
    count++;
  }
  if (save.coins >= getBatchUnlockCost(save.batches.length)) {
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

  const [ready, setReady] = useState(false);
  const [runMode, setRunMode] = useState<'host' | 'mock'>('mock');
  const [screen, setScreen] = useState<'menu' | 'playing'>('menu');
  const [stageSelectOpen, setStageSelectOpen] = useState(false);
  const [pauseSettingsOpen, setPauseSettingsOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'abandon' | 'quit' | null>(null);
  const [announcement, setAnnouncement] = useState<RibbonAnnouncement | null>(null);

  const [activeTool, setActiveTool] = useState<PrepTool>('swordsman');
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('single');
  const [selectedBatchIdx, setSelectedBatchIdx] = useState(0);
  const [upgradesOpen, setUpgradesOpen] = useState(false);
  const [devOpen, setDevOpen] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(() =>
    buildHudSnapshot(worldRef.current, saveRef.current, cameraRef.current, 1280, 720)
  );
  const [, setVersionTick] = useState(0);

  uiPausedRef.current = screen === 'menu' || pauseSettingsOpen || confirmAction !== null;

  const showRibbon = (title: string, tone: RibbonAnnouncement['tone']) => {
    if (ribbonTimerRef.current !== null) {
      window.clearTimeout(ribbonTimerRef.current);
    }
    setAnnouncement({ id: Date.now(), title, tone });
    ribbonTimerRef.current = window.setTimeout(() => {
      setAnnouncement(null);
      ribbonTimerRef.current = null;
    }, 2400);
  };

  const syncHud = () => {
    const canvas = canvasRef.current;
    const vw = canvas?.clientWidth || window.innerWidth;
    const vh = canvas?.clientHeight || window.innerHeight;
    setHud(buildHudSnapshot(worldRef.current, saveRef.current, cameraRef.current, vw, vh));
    setVersionTick((v) => v + 1);
  };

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
      cameraRef.current.focusPrepCourtyard(loadedSave.batches.length);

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
    };
  }, []);

  // Main 60 FPS game loop (Three.js Semi-2.5D)
  useEffect(() => {
    if (!ready) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!renderer3dRef.current) {
      renderer3dRef.current = new ThreeRenderer25D(canvas, atlasRef.current);
    }

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;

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

      if (world.phase === 'battle' && !uiPausedRef.current) {
        const speedMult = save.settings.gameSpeed;
        for (let s = 0; s < speedMult; s++) {
          world.step(rawDt);
        }

        const activeBoss = world.getActiveBoss();
        if (!hadBossRef.current && activeBoss !== null) {
          hadBossRef.current = true;
          showRibbon('⚠ BOSS APPROACHING ⚠', 'violet');
        } else if (activeBoss === null && world.phase !== 'battle') {
          hadBossRef.current = false;
        }

        if (world.phase !== 'battle') {
          saveSystem.save();
          syncHud();
        }
      }

      let panDir: -1 | 0 | 1 = edgePanRef.current;
      if (keysRef.current.has('ArrowLeft') || keysRef.current.has('KeyA')) panDir = -1;
      if (keysRef.current.has('ArrowRight') || keysRef.current.has('KeyD')) panDir = 1;
      if (uiPausedRef.current) panDir = 0;

      camera.update(rawDt, cw, ch, save.batches.length, {
        isBattle: world.phase === 'battle',
        autoFocus: save.settings.autoFocus,
        frontline: world.getFrontlineBounds(),
        edgePanDir: panDir,
      });

      saveSystem.tick(rawDt);

      const mergeableSlots = new Set<string>();
      for (let bIdx = 0; bIdx < save.batches.length; bIdx++) {
        const b = save.batches[bIdx];
        for (const [k, u] of Object.entries(b.slots)) {
          const hasPair = Object.entries(b.slots).some(
            ([ok, ou]) => ok !== k && ou.kind === u.kind && ou.major === u.major && ou.stars === u.stars
          );
          if (hasPair) mergeableSlots.add(`${bIdx}:${k}`);
        }
      }
      renderer3dRef.current?.render(cw, ch, world, camera, {
        save,
        selectedBatchIdx,
        highlightedSlots: new Set(),
        mergeableSlots,
      });

      hudAccum += rawDt;
      if (hudAccum >= 0.08) {
        hudAccum = 0;
        setHud(buildHudSnapshot(world, save, camera, cw, ch));
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [ready, selectedBatchIdx]);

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

  const spendBudget = (cost: number): boolean => {
    const save = saveRef.current;
    if (save.spirits + save.coins < cost) return false;
    const fromSpirits = Math.min(save.spirits, cost);
    save.spirits -= fromSpirits;
    save.coins -= cost - fromSpirits;
    return true;
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>, isRightClick = false) => {
    if (screen !== 'playing' || uiPausedRef.current || worldRef.current.phase !== 'prep') return;
    const worldPt = renderer3dRef.current?.screenToWorld(e.clientX, e.clientY);
    if (!worldPt) return;

    const save = saveRef.current;
    for (let bIdx = 0; bIdx < save.batches.length; bIdx++) {
      const batch = save.batches[bIdx];
      for (let r = 0; r < batch.rows; r++) {
        for (let c = 0; c < batch.cols; c++) {
          const pos = getSlotWorldPos(bIdx, r, c, batch);
          if (Math.abs(worldPt.x - pos.x) <= 19 && Math.abs(worldPt.y - pos.y) <= 19) {
            setSelectedBatchIdx(bIdx);
            const targetKeys: Array<[number, number]> = [];
            if (selectionMode === 'single') targetKeys.push([r, c]);
            else if (selectionMode === 'row') {
              for (let cc = 0; cc < batch.cols; cc++) targetKeys.push([r, cc]);
            } else if (selectionMode === 'col') {
              for (let rr = 0; rr < batch.rows; rr++) targetKeys.push([rr, c]);
            } else {
              for (let rr = 0; rr < batch.rows; rr++) {
                for (let cc = 0; cc < batch.cols; cc++) targetKeys.push([rr, cc]);
              }
            }

            let changed = false;
            if (isRightClick || activeTool === 'sell') {
              for (const [tr, tc] of targetKeys) {
                const key = `${tr},${tc}`;
                const existing = batch.slots[key];
                if (existing) {
                  save.spirits += existing.deploymentCost;
                  delete batch.slots[key];
                  changed = true;
                }
              }
              if (changed) soundEngine.play('spirit');
            } else {
              const stat = UNIT_STATS[activeTool];
              for (const [tr, tc] of targetKeys) {
                const key = `${tr},${tc}`;
                if (batch.slots[key]) continue;
                if (!spendBudget(stat.cost)) break;
                batch.slots[key] = {
                  id: `${activeTool}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  kind: activeTool,
                  major: 1,
                  stars: 0,
                  deploymentCost: stat.cost,
                };
                changed = true;
              }
              if (changed) soundEngine.play('place');
              else soundEngine.play('ui_error');
            }

            if (changed) {
              saveSystem.save();
              syncHud();
            }
            return;
          }
        }
      }
    }
  };

  const handleMerge = () => {
    const save = saveRef.current;
    let totalMerged = 0;
    for (const batch of save.batches) {
      totalMerged += mergeSlotsInBatch(batch);
    }
    if (totalMerged > 0) {
      soundEngine.play('merge');
      saveSystem.save();
      syncHud();
    }
  };

  const handleStartWave = () => {
    const save = saveRef.current;
    const levelDef = getLevelDef(save.level);
    hadBossRef.current = false;
    worldRef.current.startLevel(save, levelDef);
    cameraRef.current.focusBattleStart();
    showRibbon(`STAGE ${levelDef.level}: ${levelDef.name.toUpperCase()}`, 'emerald');
    syncHud();
  };

  const handleReturnToPrep = () => {
    hadBossRef.current = false;
    worldRef.current.abortToPrep();
    cameraRef.current.focusPrepCourtyard(saveRef.current.batches.length);
    saveSystem.save();
    syncHud();
  };

  const handleReplayStage = () => {
    const save = saveRef.current;
    if (hud.phase === 'victory' && save.level > 1 && save.highestLevelCleared >= save.level - 1) {
      // If handleVictory already incremented save.level, step back to replay the stage just cleared
      const clearedLevel = Math.min(5, save.level - 1);
      if (save.highestLevelCleared >= clearedLevel) {
        save.level = clearedLevel;
      }
    }
    handleReturnToPrep();
  };

  const handleQuitToMenu = () => {
    hadBossRef.current = false;
    setConfirmAction(null);
    setPauseSettingsOpen(false);
    setUpgradesOpen(false);
    worldRef.current.abortToPrep();
    cameraRef.current.focusPrepCourtyard(saveRef.current.batches.length);
    setScreen('menu');
    saveSystem.save();
    syncHud();
  };

  const save = saveRef.current;
  const totalPlacedUnits = save.batches.reduce((s, b) => s + Object.keys(b.slots).length, 0);
  const mergeableCount = save.batches.reduce((s, b) => s + countMergeablePairs(b), 0);
  const affordableUpgradesCount = countAffordableUpgrades(save, selectedBatchIdx);

  return (
    <div className="game-shell">
      <WoodlandSvgDefs />

      <canvas
        ref={canvasRef}
        className="game-canvas"
        onClick={(e) => handleCanvasClick(e, false)}
        onContextMenu={(e) => {
          e.preventDefault();
          handleCanvasClick(e, true);
        }}
        onWheel={(e) => {
          if (screen !== 'playing' || uiPausedRef.current) return;
          const cw = canvasRef.current?.clientWidth || window.innerWidth;
          const ch = canvasRef.current?.clientHeight || window.innerHeight;
          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          cameraRef.current.panWorldDelta(delta * 1.4, cw, ch, saveRef.current.batches.length);
        }}
        onMouseMove={(e) => {
          if (screen !== 'playing' || uiPausedRef.current) {
            edgePanRef.current = 0;
            return;
          }
          const w = window.innerWidth;
          if (e.clientX < 44) edgePanRef.current = -1;
          else if (e.clientX > w - 44) edgePanRef.current = 1;
          else edgePanRef.current = 0;
        }}
        onMouseLeave={() => {
          edgePanRef.current = 0;
        }}
      />

      {screen === 'menu' && (
        <MainMenu
          hud={hud}
          onPlay={() => {
            setScreen('playing');
            cameraRef.current.focusPrepCourtyard(save.batches.length);
            syncHud();
          }}
          onOpenStageSelect={() => setStageSelectOpen(true)}
          onOpenSettings={() => setPauseSettingsOpen(true)}
        />
      )}

      {screen === 'playing' && (
        <>
          <TopBar
            hud={hud}
            onToggleMute={() => {
              save.settings.muted = !save.settings.muted;
              soundEngine.muted = save.settings.muted;
              if (!save.settings.muted) soundEngine.play('ui_confirm');
              saveSystem.save();
              syncHud();
            }}
            onToggleSpeed={() => {
              save.settings.gameSpeed = save.settings.gameSpeed === 1 ? 2 : 1;
              saveSystem.save();
              syncHud();
            }}
            onOpenPause={() => setPauseSettingsOpen(true)}
          />

          {hud.phase === 'battle' && <BossHealthBar boss={hud.boss} />}

          <AnnouncementRibbon announcement={announcement} />

          {hud.phase === 'prep' && (
            <BottomPrepBar
              activeTool={activeTool}
              selectionMode={selectionMode}
              mergeableCount={mergeableCount}
              affordableUpgradesCount={affordableUpgradesCount}
              spirits={save.spirits}
              coins={save.coins}
              totalPlacedUnits={totalPlacedUnits}
              batchCount={save.batches.length}
              selectedBatchIdx={selectedBatchIdx}
              onFocusBatch={(idx) => {
                setSelectedBatchIdx(idx);
                const cw = canvasRef.current?.clientWidth || window.innerWidth;
                const ch = canvasRef.current?.clientHeight || window.innerHeight;
                cameraRef.current.focusBatch(idx, save.batches.length, cw, ch);
                syncHud();
              }}
              onSelectTool={setActiveTool}
              onSelectMode={setSelectionMode}
              onMerge={handleMerge}
              onOpenUpgrades={() => setUpgradesOpen(true)}
              onStartWave={handleStartWave}
            />
          )}

          {hud.phase === 'battle' && (
            <BottomBattleBar
              hud={hud}
              onRadarSeek={(normX) => {
                save.settings.autoFocus = false;
                const cw = canvasRef.current?.clientWidth || window.innerWidth;
                cameraRef.current.setViewportCenterFromRadar(normX, cw, save.batches.length);
                syncHud();
              }}
              onToggleAutoFocus={() => {
                save.settings.autoFocus = !save.settings.autoFocus;
                saveSystem.save();
                syncHud();
              }}
              onToggleSpeed={() => {
                save.settings.gameSpeed = save.settings.gameSpeed === 1 ? 2 : 1;
                saveSystem.save();
                syncHud();
              }}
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
            cameraRef.current.focusPrepCourtyard(save.batches.length);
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
          onClose={() => setPauseSettingsOpen(false)}
          onChangeVolume={(vol) => {
            save.settings.sfxVolume = vol;
            soundEngine.setVolume(vol);
            saveSystem.save();
            syncHud();
          }}
          onToggleMuted={() => {
            save.settings.muted = !save.settings.muted;
            soundEngine.muted = save.settings.muted;
            saveSystem.save();
            syncHud();
          }}
          onToggleAutoFocus={() => {
            save.settings.autoFocus = !save.settings.autoFocus;
            saveSystem.save();
            syncHud();
          }}
          onToggleFloatingNumbers={() => {
            save.settings.showFloatingNumbers = !save.settings.showFloatingNumbers;
            saveSystem.save();
            syncHud();
          }}
          onToggleSpeed={() => {
            save.settings.gameSpeed = save.settings.gameSpeed === 1 ? 2 : 1;
            saveSystem.save();
            syncHud();
          }}
          onOpenDev={() => {
            setPauseSettingsOpen(false);
            setDevOpen(true);
          }}
          onAbandonWave={() => setConfirmAction('abandon')}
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
          selectedBatchIdx={selectedBatchIdx}
          onClose={() => setUpgradesOpen(false)}
          onBuyWallArcher={() => {
            const cost = getWallArcherCost(save.castleUpgrades.wallArchers);
            if (
              save.castleUpgrades.wallArchers < CASTLE_DEFENDER_STATS.wallArcher.maxCount &&
              save.coins >= cost
            ) {
              save.coins -= cost;
              save.castleUpgrades.wallArchers += 1;
              soundEngine.play('place');
              saveSystem.save();
              syncHud();
            }
          }}
          onBuyTowerMage={() => {
            const cost = getTowerMageCost(save.castleUpgrades.towerMages);
            if (
              save.castleUpgrades.towerMages < CASTLE_DEFENDER_STATS.towerMage.maxCount &&
              save.coins >= cost
            ) {
              save.coins -= cost;
              save.castleUpgrades.towerMages += 1;
              soundEngine.play('place');
              saveSystem.save();
              syncHud();
            }
          }}
          onExpandRows={() => {
            const b = save.batches[selectedBatchIdx] ?? save.batches[0];
            const cost = getExpandRowsCost(b.rows);
            if (b.rows < MAX_BATCH_ROWS && save.coins >= cost) {
              save.coins -= cost;
              b.rows = Math.min(MAX_BATCH_ROWS, b.rows + 2);
              soundEngine.play('place');
              saveSystem.save();
              syncHud();
            }
          }}
          onExpandCols={() => {
            const b = save.batches[selectedBatchIdx] ?? save.batches[0];
            const cost = getExpandColsCost(b.cols);
            if (b.cols < MAX_BATCH_COLS && save.coins >= cost) {
              save.coins -= cost;
              b.cols = Math.min(MAX_BATCH_COLS, b.cols + 1);
              soundEngine.play('place');
              saveSystem.save();
              syncHud();
            }
          }}
          onUnlockBatch={() => {
            const cost = getBatchUnlockCost(save.batches.length);
            if (save.coins >= cost) {
              save.coins -= cost;
              save.batches.push({ rows: 5, cols: 4, slots: {} });
              const newIdx = save.batches.length - 1;
              setSelectedBatchIdx(newIdx);
              const cw = canvasRef.current?.clientWidth || window.innerWidth;
              const ch = canvasRef.current?.clientHeight || window.innerHeight;
              cameraRef.current.focusBatch(newIdx, save.batches.length, cw, ch);
              soundEngine.play('merge');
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
          cameraRef.current.focusPrepCourtyard(save.batches.length);
          saveSystem.save();
          syncHud();
        }}
        onAddCurrency={(s, c) => {
          save.spirits += s;
          save.coins += c;
          saveSystem.save();
          syncHud();
        }}
        onAddBatch={() => {
          save.batches.push({ rows: 5, cols: 4, slots: {} });
          const newIdx = save.batches.length - 1;
          setSelectedBatchIdx(newIdx);
          const cw = canvasRef.current?.clientWidth || window.innerWidth;
          const ch = canvasRef.current?.clientHeight || window.innerHeight;
          cameraRef.current.focusBatch(newIdx, save.batches.length, cw, ch);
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
          cameraRef.current.focusPrepCourtyard(saveRef.current.batches.length);
          syncHud();
        }}
      />
    </div>
  );
};
