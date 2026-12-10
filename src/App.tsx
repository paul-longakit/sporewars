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
import { BottomBattleBar } from './ui/BottomBattleBar';
import { BottomPrepBar } from './ui/BottomPrepBar';
import { DevDrawer } from './ui/DevDrawer';
import { ResultOverlay } from './ui/ResultOverlay';
import { TopBar } from './ui/TopBar';
import { UpgradesModal } from './ui/UpgradesModal';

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
  return {
    phase: world.phase,
    level: save.level,
    levelName: levelDef.name,
    fortressHp: world.fortressHp,
    fortressMaxHp: world.fortressMaxHp,
    spirits: save.spirits,
    coins: save.coins,
    nextBatchTimer: world.nextBatchTimer,
    deployInterval: world.deployInterval,
    pendingBatches: 0,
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
  };
}

export const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const saveRef = useRef<SporewarsSave>(defaultSave());
  const worldRef = useRef<BattleWorld>(new BattleWorld((sfx) => soundEngine.play(sfx)));
  const cameraRef = useRef<CameraController>(new CameraController());
  const atlasRef = useRef<SpriteAtlas>({});
  const renderer3dRef = useRef<ThreeRenderer25D | null>(null);
  const pausedRef = useRef(false);
  const edgePanRef = useRef<-1 | 0 | 1>(0);
  const keysRef = useRef<Set<string>>(new Set());

  const [ready, setReady] = useState(false);
  const [runMode, setRunMode] = useState<'host' | 'mock'>('mock');
  const [activeTool, setActiveTool] = useState<PrepTool>('swordsman');
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('single');
  const [selectedBatchIdx, setSelectedBatchIdx] = useState(0);
  const [upgradesOpen, setUpgradesOpen] = useState(false);
  const [devOpen, setDevOpen] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(() =>
    buildHudSnapshot(worldRef.current, saveRef.current, cameraRef.current, 1280, 720)
  );
  const [, setVersionTick] = useState(0);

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

      if (world.phase === 'battle') {
        const speedMult = save.settings.gameSpeed;
        for (let s = 0; s < speedMult; s++) {
          world.step(rawDt);
        }
        if (world.phase !== 'battle') {
          saveSystem.save();
          syncHud();
        }
      }

      let panDir: -1 | 0 | 1 = edgePanRef.current;
      if (keysRef.current.has('ArrowLeft') || keysRef.current.has('KeyA')) panDir = -1;
      if (keysRef.current.has('ArrowRight') || keysRef.current.has('KeyD')) panDir = 1;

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

  // Keyboard panning
  useEffect(() => {
    const down = (e: KeyboardEvent) => keysRef.current.add(e.code);
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.code);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const spendBudget = (cost: number): boolean => {
    const save = saveRef.current;
    if (save.spirits + save.coins < cost) return false;
    const fromSpirits = Math.min(save.spirits, cost);
    save.spirits -= fromSpirits;
    save.coins -= cost - fromSpirits;
    return true;
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>, isRightClick = false) => {
    if (worldRef.current.phase !== 'prep') return;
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
    worldRef.current.startLevel(save, levelDef);
    cameraRef.current.focusBattleStart();
    syncHud();
  };

  const handleReturnToPrep = () => {
    worldRef.current.phase = 'prep';
    cameraRef.current.focusPrepCourtyard(saveRef.current.batches.length);
    saveSystem.save();
    syncHud();
  };

  const save = saveRef.current;
  const totalPlacedUnits = save.batches.reduce((s, b) => s + Object.keys(b.slots).length, 0);
  const mergeableCount = save.batches.reduce((s, b) => s + countMergeablePairs(b), 0);

  return (
    <div className="game-shell">
      <canvas
        ref={canvasRef}
        className="game-canvas"
        onClick={(e) => handleCanvasClick(e, false)}
        onContextMenu={(e) => {
          e.preventDefault();
          handleCanvasClick(e, true);
        }}
        onWheel={(e) => {
          const cw = canvasRef.current?.clientWidth || window.innerWidth;
          const ch = canvasRef.current?.clientHeight || window.innerHeight;
          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          cameraRef.current.panWorldDelta(delta * 1.4, cw, ch, saveRef.current.batches.length);
        }}
        onMouseMove={(e) => {
          const w = window.innerWidth;
          if (e.clientX < 44) edgePanRef.current = -1;
          else if (e.clientX > w - 44) edgePanRef.current = 1;
          else edgePanRef.current = 0;
        }}
        onMouseLeave={() => {
          edgePanRef.current = 0;
        }}
      />

      <TopBar
        hud={hud}
        runMode={runMode}
        onToggleMute={() => {
          save.settings.muted = !save.settings.muted;
          soundEngine.muted = save.settings.muted;
          saveSystem.save();
          syncHud();
        }}
        onToggleDev={() => setDevOpen((o) => !o)}
      />

      {hud.phase === 'prep' && (
        <BottomPrepBar
          activeTool={activeTool}
          selectionMode={selectionMode}
          mergeableCount={mergeableCount}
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

      <ResultOverlay hud={hud} onReturnToPrep={handleReturnToPrep} />

      <DevDrawer
        open={devOpen}
        perfStats={renderer3dRef.current?.getPerfStats()}
        onClose={() => setDevOpen(false)}
        onJumpLevel={(lvl) => {
          save.level = lvl;
          worldRef.current.phase = 'prep';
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
          worldRef.current.phase = 'prep';
          cameraRef.current.focusPrepCourtyard(saveRef.current.batches.length);
          syncHud();
        }}
      />
    </div>
  );
};
