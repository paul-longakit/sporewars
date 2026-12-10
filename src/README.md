# Application Source (`src`)

## Overview
Top-level application entry point (`main.tsx`), save-state schema and validation (`saveConfig.ts`), and root `App` component (`App.tsx`) that bootstraps the Rundot host SDK, versioned cloud persistence, sprite atlas loading, Three.js 2.5D renderer, 60 FPS `BattleWorld` + `CameraController` game loop, canvas pointer/keyboard input handling, and HUD/modal/dev UI wiring.

## Interface
- `defaultSave(): SporewarsSave` returning initial v1 save state (`level: 1`, `highestLevelCleared: 0`, `spirits: 20`, `coins: 40`, one 5x4 starter batch with 4 swordsmen and 2 archers, `castleUpgrades: { wallArchers: 1, towerMages: 0 }`, zeroed `globalUpgrades`, and unmuted/1x/autoFocus settings) `[saveConfig.ts:defaultSave]`
- `saveSystem: SaveSystem<SporewarsSave>` configured via `createSaveSystem` with key `'sporewars-save'`, version `1`, `defaultSave`, empty `migrations`, and `validate` callback `[saveConfig.ts:saveSystem]`
- `resetSaveProgress(): SporewarsSave` resetting `saveSystem.data` in place to `defaultSave()` and persisting via `saveSystem.save()`, or returning a fresh `defaultSave()` if not yet loaded `[saveConfig.ts:resetSaveProgress]`
- `App: React.FC` root component managing canvas rendering, game loop, input/economy actions, and HUD/modal/drawer composition `[App.tsx:App]`
- Subdirectories:
  - [`./art/README.md`](./art/README.md) — 18-key sprite registry, inline SVG sticker illustrations, and async `SpriteAtlas` loader
  - [`./game/README.md`](./game/README.md) — Core types, balance config, level waves, unit merging, Web Audio SFX, camera controller, 2D Canvas renderer, Three.js 2.5D renderer, and ECS simulation
  - [`./helpers/README.md`](./helpers/README.md) — Versioned, cloud-synced `SaveSystem` wrapper over `RundotGameAPI.appStorage`
  - [`./sdk/README.md`](./sdk/README.md) — Rundot host readiness detection and pause/resume lifecycle wrapper
  - [`./ui/README.md`](./ui/README.md) — Stateless/local-state React HUD components (`TopBar`, `BottomPrepBar`, `BottomBattleBar`, `UpgradesModal`, `ResultOverlay`, `DevDrawer`)

## Invariants
- `main.tsx` assumes a DOM element with id `'root'` exists (`document.getElementById('root')!`) `[main.tsx:ReactDOM.createRoot]`
- `saveSystem.validate` enforces `level` in `[1, 5]`, `highestLevelCleared >= 0`, `spirits >= 0`, `coins >= 0`, non-empty `batches` with each batch's `rows` clamped to `[5, 20]` (default `5`), `cols` clamped to `[4, 10]` (default `4`), `slots` as an object (default `{}`), and `castleUpgrades`/`globalUpgrades`/`settings` backfilled via `fillMissing` `[saveConfig.ts:saveSystem.validate]`
- `buildHudSnapshot` always populates `pendingBatches` as `0` `[App.tsx:buildHudSnapshot]`
- The animation loop clamps `rawDt` to at most `0.05s`, skips simulation/camera/save tick/rendering while `pausedRef.current` is `true`, steps `BattleWorld` `save.settings.gameSpeed` times per frame during battle, triggers `saveSystem.save()` and `syncHud()` immediately when `world.phase` leaves `'battle'`, and throttles periodic HUD updates to `>= 0.08s` intervals `[App.tsx:frame]`
- `spendBudget` requires `save.spirits + save.coins >= cost`, deducting from `save.spirits` first (`Math.min(save.spirits, cost)`) and the remainder from `save.coins` `[App.tsx:spendBudget]`
- `handleCanvasClick` is active only when `worldRef.current.phase === 'prep'`, hit-tests slots within `+/-19` world units on X and Y, fans out target slots by `selectionMode` (`'single'`, `'row'`, `'col'`, or full batch), refunds `existing.deploymentCost` to `save.spirits` on right-click or `'sell'` tool, and skips occupied slots or halts placement if `spendBudget(stat.cost)` returns `false` `[App.tsx:handleCanvasClick]`
- Camera panning supports keyboard (`ArrowLeft`/`KeyA` and `ArrowRight`/`KeyD`, overriding edge panning), mouse edge panning (`clientX < 44` or `clientX > window.innerWidth - 44`), and wheel panning (`delta * 1.4` along the dominant axis) `[App.tsx:frame]`, `[App.tsx:App]`
- `handleMerge` runs `mergeSlotsInBatch` across all batches and plays `'merge'` SFX + saves only when `totalMerged > 0`; `handleStartWave` starts the current level via `worldRef.current.startLevel` and focuses battle start; `handleReturnToPrep` resets `worldRef.current.phase = 'prep'`, focuses the prep courtyard, and saves; `BottomBattleBar.onRadarSeek` sets `save.settings.autoFocus = false` and seeks the camera without calling `saveSystem.save()` `[App.tsx:handleMerge]`, `[App.tsx:handleStartWave]`, `[App.tsx:handleReturnToPrep]`, `[App.tsx:App]`
- Upgrade purchases enforce caps and currency rules: `wallArchers < CASTLE_DEFENDER_STATS.wallArcher.maxCount` (coins only), `towerMages < CASTLE_DEFENDER_STATS.towerMage.maxCount` (coins only), batch `rows < MAX_BATCH_ROWS` (+2 clamped, coins only), batch `cols < MAX_BATCH_COLS` (+1 clamped, coins only), batch unlock (coins only, new 5x4 empty batch), and global upgrades via `spendBudget` with base costs `{ hpLevel: 30, atkLevel: 35, deployTimerLevel: 45, lootLevel: 40 }` `[App.tsx:App]`
- `DevDrawer` callbacks support jumping to a level (resetting phase to `'prep'`), adding currency, appending a new 5x4 batch and focusing it, launching test duels (`'1v1'` swordsman vs swarmer, `'1v10'` knight vs 10 swarmers, `'3v1'` 3 swordsmen vs tank), and resetting save progress via `resetSaveProgress()` `[App.tsx:App]`

## Side Effects
- `main.tsx` performs side-effect imports of `@series-inc/rundot-game-sdk/api` and `./styles.css`, and mounts `<React.StrictMode><App /></React.StrictMode>` into `#root` `[main.tsx:import]`, `[main.tsx:ReactDOM.createRoot]`
- `resetSaveProgress` mutates `saveSystem.data` via `Object.assign` and calls `saveSystem.save()` `[saveConfig.ts:resetSaveProgress]`
- `App` mount effect runs `initRundotHost()`, `saveSystem.load()`, and `loadSpriteAtlas()` in parallel, updates `soundEngine.muted`, focuses the camera, attaches lifecycle flush and `window.sporewarsSave` console helpers, and subscribes to Rundot pause/resume lifecycles (pausing the loop and calling `saveSystem.flush()` on pause) `[App.tsx:useEffect]`
- `App` lazily constructs `ThreeRenderer25D`, runs a `requestAnimationFrame` loop stepping `BattleWorld`, updating `CameraController`, ticking `saveSystem.tick(rawDt)`, and rendering WebGL frames, and registers/cleans up `window` `keydown`/`keyup` listeners for camera panning `[App.tsx:useEffect]`
- Canvas pointer/wheel handlers and UI callbacks mutate `saveRef.current` and `worldRef.current`, invoke `saveSystem.save()`, trigger `soundEngine.play(...)` / `soundEngine.muted`, and invoke `CameraController` focus/pan/radar-seek methods `[App.tsx:App]`

## Verification
- Run: `npm test`
