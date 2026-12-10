# UI Components (`src/ui`)

## Overview
Provides six stateless or local-state React HUD components rendering the top status bar (`TopBar`), prep-phase unit/batch/merge controls (`BottomPrepBar`), battle-phase minimap radar and speed/focus controls (`BottomBattleBar`), three-tab upgrades modal (`UpgradesModal`), victory/defeat summary overlay (`ResultOverlay`), and playtest/debug drawer (`DevDrawer`), delegating all game-state mutations to parent callbacks.

## Interface
- `BottomBattleBar` (`React.FC<BottomBattleBarProps>`) accepting `{ hud, onRadarSeek, onToggleAutoFocus, onToggleSpeed }` `[BottomBattleBar.tsx:BottomBattleBar]`
- `BottomPrepBar` (`React.FC<BottomPrepBarProps>`) accepting `{ activeTool, selectionMode, mergeableCount, spirits, coins, totalPlacedUnits, batchCount, selectedBatchIdx, onFocusBatch, onSelectTool, onSelectMode, onMerge, onOpenUpgrades, onStartWave }` `[BottomPrepBar.tsx:BottomPrepBar]`
- `DevDrawer` (`React.FC<DevDrawerProps>`) accepting `{ open, perfStats?, onClose, onJumpLevel, onAddCurrency, onAddBatch, onRunDuel, onResetSave }` `[DevDrawer.tsx:DevDrawer]`
- `ResultOverlay` (`React.FC<ResultOverlayProps>`) accepting `{ hud, onReturnToPrep }` `[ResultOverlay.tsx:ResultOverlay]`
- `TopBar` (`React.FC<TopBarProps>`) accepting `{ hud, runMode, onToggleMute, onToggleDev }` `[TopBar.tsx:TopBar]`
- `UpgradesModal` (`React.FC<UpgradesModalProps>`) accepting `{ save, selectedBatchIdx, onClose, onBuyWallArcher, onBuyTowerMage, onExpandRows, onExpandCols, onUnlockBatch, onBuyGlobal }` `[UpgradesModal.tsx:UpgradesModal]`

## Invariants
- `BottomBattleBar` normalizes pointer X relative to `radarRef` bounding rect and clamps `normX` to `[0, 1]` (no-op if `radarRef.current` is null); pointer move only seeks while `draggingRef.current` is `true`; dots map `yNorm` to `15%..85%` height, size `8` if `dot.large` else `4`, and color `#38bdf8` for team `'mushroom'` else `#ef4444` `[BottomBattleBar.tsx:handlePointer]`, `[BottomBattleBar.tsx:BottomBattleBar]`
- `BottomPrepBar` renders units in fixed order `['swordsman', 'archer', 'knight']` and evaluates affordability against `totalBudget = spirits + coins` (dimming opacity to `0.65` without disabling selection); batch selector renders only when `batchCount > 1`; selection modes are fixed to `['single', 'row', 'col', 'batch']`; Merge disables when `mergeableCount === 0` and START WAVE disables when `totalPlacedUnits === 0` `[BottomPrepBar.tsx:UNIT_ORDER]`, `[BottomPrepBar.tsx:BottomPrepBar]`
- `DevDrawer` returns `null` when `!open`; `perfStats` row renders only when `perfStats` is truthy; level jump buttons are fixed to `[1, 2, 3, 4, 5]`, currency button adds `(500, 500)`, and duel presets are `'1v1'`, `'1v10'`, `'3v1'` `[DevDrawer.tsx:DevDrawer]`
- `ResultOverlay` returns `null` unless `hud.phase === 'victory' || hud.phase === 'defeat'` `[ResultOverlay.tsx:ResultOverlay]`
- `TopBar` clamps `hpPct` to `[0, 100]` with color thresholds `>55` (`#22c55e`), `>25` (`#f59e0b`), else `#ef4444` and displays `Math.ceil(hud.fortressHp)`; level renders as `LVL {hud.level}/5`; Next Batch timer pill renders only when `hud.phase === 'battle' && hud.pendingBatches > 0` `[TopBar.tsx:TopBar]`
- `UpgradesModal` defaults active tab to `'castle'` among `'castle' | 'grid' | 'global'`, falls back `activeBatch` to `save.batches[0]` when `save.batches[selectedBatchIdx]` is undefined, gates castle/grid/batch upgrades on `save.coins >= cost` and max limits (`maxCount`, `MAX_BATCH_ROWS`, `MAX_BATCH_COLS`), gates global upgrades (`hpLevel` base 30, `atkLevel` base 35, `deployTimerLevel` base 45, `lootLevel` base 40) on `save.spirits + save.coins >= cost` via `getGlobalUpgradeCost`, and stops event propagation on `.modal-card` `[UpgradesModal.tsx:UpgradesModal]`

## Side Effects
- `BottomBattleBar` mutates `draggingRef.current`, calls `e.currentTarget.setPointerCapture(e.pointerId)` on pointer down, and invokes `onRadarSeek`, `onToggleAutoFocus`, and `onToggleSpeed` callbacks `[BottomBattleBar.tsx:onPointerDown]`, `[BottomBattleBar.tsx:BottomBattleBar]`
- `BottomPrepBar`, `DevDrawer`, `ResultOverlay`, and `TopBar` invoke their parent action callbacks on button clicks `[BottomPrepBar.tsx:BottomPrepBar]`, `[DevDrawer.tsx:DevDrawer]`, `[ResultOverlay.tsx:ResultOverlay]`, `[TopBar.tsx:TopBar]`
- `UpgradesModal` updates local tab state, calls `e.stopPropagation()` on `.modal-card`, and invokes parent upgrade/close callbacks `[UpgradesModal.tsx:UpgradesModal]`

## Verification
- Run: `npm test`
