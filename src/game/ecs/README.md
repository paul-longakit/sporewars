# ECS Simulation (`src/game/ecs`)

## Overview
Implements the real-time battle ECS simulation: a 2D spatial hash grid (`SpatialGrid`) for radius and nearest-neighbor queries over living entities, and the `BattleWorld` simulation controller managing prep-to-battle unit deployment, enemy sub-wave spawning, steering/separation, melee/ranged/castle-defender combat, 3D-arc swept projectiles, AoE/thorns/armor damage resolution, in-place save mutations, and radar/frontline queries.

## Interface
- `SpatialEntity` (`{ id: number; x: number; y: number; team: 'mushroom' | 'bug'; alive: boolean }`) `[spatialGrid.ts:SpatialEntity]`
- `SpatialGrid<T extends SpatialEntity>` (default `cellSize = 80`) exposing `clear()`, `insert(ent)`, `queryRadius(x, y, radius, out?)`, and `findNearest(x, y, maxRadius, predicate)` `[spatialGrid.ts:SpatialGrid]`
- `SfxEvent` union type (`'arrow' | 'sword' | 'magic' | 'acid' | 'spirit' | 'coin' | 'wave' | 'victory' | 'defeat'`) `[world.ts:SfxEvent]`
- `CombatEntity`, `CastleDefenderEntity`, `ProjectileEntity`, `ImpactBurst`, `AcidPool`, `FloatingEffect` interfaces `[world.ts:CombatEntity]`, `[world.ts:CastleDefenderEntity]`, `[world.ts:ProjectileEntity]`, `[world.ts:ImpactBurst]`, `[world.ts:AcidPool]`, `[world.ts:FloatingEffect]`
- `getSlotWorldPos(batchIdx, row, col, batch)` computing `{ x, y }` world coordinates for a prep grid slot `[world.ts:getSlotWorldPos]`
- `BattleWorld` simulation class exposing state fields (`phase`, `units`, `defenders`, `projectiles`, `acidPools`, `impactBursts`, `effects`, `fortressHp`, `fortressMaxHp`, `elapsed`, `nextBatchTimer`, `deployInterval`, `totalBugsInLevel`, `bugsKilledThisRun`, `spiritsRefundedThisRun`, `coinsEarnedThisRun`, `survivorsReturned`) and methods `constructor(onSfx?)`, `startLevel(save, levelDef)`, `spawnTestDuel(mushrooms, bugs, options?)`, `step(dt)`, `getFrontlineBounds()`, and `getRadarDots()` `[world.ts:BattleWorld]`

## Invariants
- `SpatialGrid.hash` packs offset cell coordinates as `((cx + 512) << 12) | (cy + 512)` `[spatialGrid.ts:SpatialGrid.hash]`
- `SpatialGrid.queryRadius` ignores entities with `!e.alive` and includes entities with `dx * dx + dy * dy <= radius * radius` `[spatialGrid.ts:SpatialGrid.queryRadius]`
- `SpatialGrid.findNearest` ignores entities with `!e.alive` or `!predicate(e)` and requires strict `d2 < bestDistSq` initialized to `maxRadius * maxRadius` `[spatialGrid.ts:SpatialGrid.findNearest]`
- `BattleWorld.step` no-ops immediately when `this.phase !== 'battle'` and clamps `dt` to `Math.min(dt, 0.05)` `[world.ts:BattleWorld.step]`
- `BattleWorld.step` rebuilds `SpatialGrid` every tick inserting only `u.alive` units, and clamps living unit coordinates to `x` in `[CASTLE_WALL_X + 10, BATTLEFIELD_MAX_X]` and `y` in `[PLAY_TOP_Y + 12, PLAY_BOTTOM_Y - 12]` `[world.ts:BattleWorld.step]`
- `BattleWorld.step` clamps projectile height `z >= 4`, caps `p.trail` length to 7 entries, and checks hit detection via 3 swept sub-steps (`s = 1..3`) with radius `22` `[world.ts:BattleWorld.step]`
- `BattleWorld.step` clamps `fortressHp >= 0` and evaluates defeat (`fortressHp <= 0`) before victory (all `pendingSubWaves` spawned and no alive bug units) `[world.ts:BattleWorld.step]`
- `BattleWorld.applyDamage` guards against dead targets (`if (!target.alive) return`) and triggers death logic only when `target.hp <= 0` `[world.ts:BattleWorld.applyDamage]`
- `BattleWorld.spawnBatch` clamps mushroom spawn `x` to `Math.max(CASTLE_GATE_X + 12, item.x + 210)` `[world.ts:BattleWorld.spawnBatch]`
- `BattleWorld.startLevel` immediately deploys the first non-empty batch and sets `nextBatchTimer` to `deployInterval` only if more batches remain, otherwise `0` `[world.ts:BattleWorld.startLevel]`
- `BattleWorld.handleVictory` advances `activeSave.level` only when `activeLevelDef.level < 5` `[world.ts:BattleWorld.handleVictory]`
- `BattleWorld.getRadarDots` clamps normalized radar coordinates `xNorm` and `yNorm` to `[0, 1]` `[world.ts:BattleWorld.getRadarDots]`

## Side Effects
- `SpatialGrid.clear` and `SpatialGrid.insert` mutate the internal `cells` `Map` and bucket arrays; `SpatialGrid.queryRadius` mutates the caller-provided `out` array in place via `out.push(e)` `[spatialGrid.ts:SpatialGrid.clear]`, `[spatialGrid.ts:SpatialGrid.insert]`, `[spatialGrid.ts:SpatialGrid.queryRadius]`
- `BattleWorld.startLevel` resets all world containers/counters, stores references to `save` and `levelDef`, sets `phase` to `'battle'`, spawns defenders and the first batch, queues sub-waves, and invokes `onSfx('wave')` `[world.ts:BattleWorld.startLevel]`
- `BattleWorld.spawnTestDuel` resets all world containers/counters, clears `activeSave`/`activeLevelDef`, sets `phase` to `'battle'`, and spawns test units and optional defenders `[world.ts:BattleWorld.spawnTestDuel]`
- `BattleWorld.step` mutates units, projectiles, `impactBursts`, `acidPools`, `effects`, `pendingBatches`, `pendingSubWaves`, `fortressHp`, `elapsed`, `nextBatchTimer`, and `phase`, and invokes `onSfx` callbacks `[world.ts:BattleWorld.step]`
- `BattleWorld.applyDamage` mutates `activeSave` in place: deletes `activeSave.batches[originBatchIdx].slots[originSlotKey]` and increments `activeSave.spirits` on mushroom death, or increments `activeSave.coins` on bug death, pushes `FloatingEffect` entries, and invokes `onSfx` (`'spirit'` or `'coin'`) `[world.ts:BattleWorld.applyDamage]`
- `BattleWorld.handleVictory` sets `phase` to `'victory'`, updates `survivorsReturned`, mutates `activeSave` in place (adds `clearBonusCoins` to `coins`, updates `highestLevelCleared`, increments `level` if `< 5`), and invokes `onSfx('victory')` `[world.ts:BattleWorld.handleVictory]`

## Verification
- Run: `npm test`
