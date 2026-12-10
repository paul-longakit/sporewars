# Sporewars Blueprint

## System Overview
Sporewars is a browser-based 2.5D tactical wave-defense and unit-merging game built with React 19, TypeScript, Three.js, Vite, and the RUN (`@series-inc/rundot-game-sdk`) platform SDK. Players place, sell, and merge mushroom units across expandable prep courtyard grids, purchase castle defenders and upgrades, and launch real-time multi-wave battles simulated in a 2D ECS world (`BattleWorld`) rendered on a Three.js 2.5D perspective canvas (`ThreeRenderer25D`) with cloud-synced persistence (`SaveSystem` over `RundotGameAPI.appStorage`).

```mermaid
flowchart LR
  App["App (src/App.tsx)"] -->|async init| SDK["Rundot SDK (src/sdk)"]
  App -->|async load / flush| Save["SaveSystem (src/helpers)"]
  App -->|async load| Art["SpriteAtlas (src/art)"]
  App -->|sync render props & callbacks| UI["HUD & Modals (src/ui)"]
  App -->|60 FPS step| ECS["BattleWorld (src/game/ecs)"]
  App -->|60 FPS render| R3D["ThreeRenderer25D (src/game)"]
  ECS -->|in-place save mutations| Save
  Save -->|appStorage getItem/setItem| Storage["RundotGameAPI.appStorage"]
```

## Local Interface & Invariants
- `vite.config.ts` exports the Vite configuration (`base: './'`, `plugins: [react()]`, `build: { outDir: 'dist' }`), matching `game.config.prod.json`'s `relativePathToDistFolder: 'dist'` `[vite.config.ts:default]`, `[vite.config.prod.json:relativePathToDistFolder]`
- `package.json` declares `"type": "module"`, scripts `dev` (`vite --port 5173`), `build` (`tsc --noEmit && vite build`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), and `preview` (`vite preview`), and dev dependencies including `vitest` and `firebase` `[package.json:scripts]`, `[package.json:devDependencies]`
- `tsconfig.json` configures `target: "ES2022"`, `module: "ESNext"`, `moduleResolution: "bundler"`, `jsx: "react-jsx"`, `allowImportingTsExtensions: true`, `moduleDetection: "force"`, `isolatedModules: true`, `noEmit: true`, and strict checking (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`) over `include: ['src']` `[tsconfig.json:compilerOptions]`, `[tsconfig.json:strict]`, `[tsconfig.json:noEmit]`
- `index.html` provides the `#root` mount element, locks viewport scaling (`user-scalable=no, viewport-fit=cover`), and loads `/src/main.tsx` as an ES module `[index.html:div#root]`, `[index.html:meta[name="viewport"]]`, `[index.html:script[src="/src/main.tsx"]]`
- `game.config.prod.json` configures `gameId: "c7pupu2fzZNdJts895wn"`, `relativePathToDistFolder: "dist"`, `maxDpr: 1.5`, `orientation: 'landscape'`, `fullscreenEnabled: true`, and `usesPreloader: false` `[game.config.prod.json:gameId]`, `[game.config.prod.json:relativePathToDistFolder]`, `[game.config.prod.json:maxDpr]`

## Subdirectories & System Boundaries
- `src`: [`./src/README.md`](./src/README.md) — Application entrypoint (`main.tsx`), save-state validation (`saveConfig.ts`), and root `App` component wiring SDK, persistence, simulation loop, renderer, and UI
  - `src/art`: [`./src/art/README.md`](./src/art/README.md) — 18-key sprite registry, inline SVG sticker illustrations, and async `SpriteAtlas` loader with SVG data-URI fallback
  - `src/game`: [`./src/game/README.md`](./src/game/README.md) — Core types, balance constants/formulas, 5-level wave definitions, unit tier merging, Web Audio SFX, camera controller, 2D Canvas renderer, and Three.js 2.5D WebGL renderer
  - `src/game/ecs`: [`./src/game/ecs/README.md`](./src/game/ecs/README.md) — Real-time battle ECS simulation (`BattleWorld`, `SpatialGrid`, combat resolution, projectiles, and battle-time save mutations)
  - `src/helpers`: [`./src/helpers/README.md`](./src/helpers/README.md) — Versioned, cloud-synced `SaveSystem` built on `RundotGameAPI.appStorage` and `RundotGameAPI.lifecycles`
  - `src/sdk`: [`./src/sdk/README.md`](./src/sdk/README.md) — Rundot host readiness detection and pause/resume lifecycle wrapper with `document` `visibilitychange` fallback
  - `src/ui`: [`./src/ui/README.md`](./src/ui/README.md) — Stateless/local-state React HUD components (`TopBar`, `BottomPrepBar`, `BottomBattleBar`, `UpgradesModal`, `ResultOverlay`, `DevDrawer`)

## Global Invariants
- **Strict Save-Write Protection**: `SaveSystem` blocks all writes to `RundotGameAPI.appStorage` unless `loadStatus.kind` is `'loaded'` or `'fresh'` and no `importJson` write has occurred in the current session, preventing corrupt or newer-version saves from being overwritten `[src/helpers/save.ts:writesBlocked]`
- **Bounded Progression & Economy**: `saveSystem.validate` enforces `level` in `[1, 5]`, non-negative `spirits`/`coins`/`highestLevelCleared`, and non-empty `batches` with `rows` in `[5, 20]` and `cols` in `[4, 10]`; `BattleWorld.handleVictory` only advances `level` when `< 5` `[src/saveConfig.ts:saveSystem.validate]`, `[src/game/ecs/world.ts:BattleWorld.handleVictory]`
- **Spirit-First Dual-Currency Spending**: Unit placement and global upgrades require `spirits + coins >= cost` and always deduct `spirits` before `coins`; selling a unit or losing a mushroom unit in battle refunds `deploymentCost` into `spirits` `[src/App.tsx:spendBudget]`, `[src/App.tsx:handleCanvasClick]`, `[src/game/ecs/world.ts:BattleWorld.applyDamage]`
- **Deterministic Simulation Timestep Clamping**: Both `App`'s `requestAnimationFrame` loop and `BattleWorld.step` clamp frame `dt` to `<= 0.05s`, and simulation/rendering/save ticks pause cleanly when Rundot pause or document hidden events fire `[src/App.tsx:frame]`, `[src/game/ecs/world.ts:BattleWorld.step]`, `[src/sdk/rundot.ts:attachGameLifecycles]`
- **Consistent DPR Cap**: Both `game.config.prod.json` and `ThreeRenderer25D` cap device pixel ratio at `1.5` `[game.config.prod.json:maxDpr]`, `[src/game/renderer3d.ts:ThreeRenderer25D.constructor]`

## Global Side Effects
- **Cloud Persistence**: Reads and writes serialized JSON under key `'sporewars-save'` via `RundotGameAPI.appStorage`, flushes on pause/sleep/quit lifecycles, and exposes `window.sporewarsSave` console import/export helpers `[src/saveConfig.ts:saveSystem]`, `[src/helpers/save.ts:SaveSystem.flush]`, `[src/helpers/save.ts:SaveSystem.exposeConsoleHelpers]`
- **Static Asset & WebGL Pipeline**: Loads custom PNG unit sprites (`./assets/units/*.png`) and 19 Kenney GLB models (`./assets/kenney/*.glb`) over HTTP, allocates offscreen canvas textures, and renders WebGL frames via `THREE.WebGLRenderer` `[src/art/svgSprites.ts:loadSpriteAtlas]`, `[src/game/renderer3d.ts:ThreeRenderer25D.constructor]`
- **Browser Audio & DOM Listeners**: Lazily constructs/resumes a Web Audio `AudioContext` for synthesized SFX, subscribes to Rundot host lifecycles, and registers `document` `visibilitychange` and `window` `keydown`/`keyup` listeners `[src/game/audio.ts:SoundEngine.ensureCtx]`, `[src/sdk/rundot.ts:attachGameLifecycles]`, `[src/App.tsx:useEffect]`

## System Verification
- Run: `npm test`
