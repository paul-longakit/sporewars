# Helpers (`src/helpers`)

## Overview
Provides a versioned, cloud-synced save system built on `RundotGameAPI.appStorage` and `RundotGameAPI.lifecycles`. Handles single-read loading with ascending migrations, top-level default back-filling, custom validation, generation-tracked immediate/debounced/lifecycle persistence, corrupt-save protection with explicit reset, verbatim backup import/export, QA console helpers, and a shallow nested-map back-fill utility.

## Interface
- `LegacySave` (`Record<string, any> & { version?: number }`) `[save.ts:LegacySave]`
- `Migration<S>` (`(s: LegacySave, def: S) => LegacySave | void | Promise<LegacySave | void>`) `[save.ts:Migration]`
- `ValidSaveKey<K>` conditional string-literal type guard rejecting keys containing `.`, starting with `__`, `''`, or `'lastUpdated'` `[save.ts:ValidSaveKey]`
- `SaveSystemConfig<S>` interface (`{ key, version, defaultSave, migrations?, validate?, debounceSeconds? }`) `[save.ts:SaveSystemConfig]`
- `LoadStatus` discriminated union (`'idle' | 'loaded' | 'fresh' | 'readFailed' | 'corrupt' | 'newerVersion'`) `[save.ts:LoadStatus]`
- `SaveSystem<S>` interface (`data`, `loadStatus`, `canSave`, `corruptRaw`, `load()`, `save()`, `flush()`, `markDirty()`, `tick(dt)`, `attachLifecycleFlush()`, `acceptCorruptReset()`, `exportJson()`, `importJson(jsonStr)`, `exposeConsoleHelpers(name)`) `[save.ts:SaveSystem]`
- `createSaveSystem<S, K>(config)` factory function (defaults: `migrations = {}`, `validate = null`, `debounceSeconds = 5`) `[save.ts:createSaveSystem]`
- `fillMissing<T extends Record<string, any>>(target, defaults): T` shallowly back-filling missing keys `[save.ts:fillMissing]`

## Invariants
- `ValidSaveKey` forbids storage keys containing `.`, leading `__`, empty string `''`, and `'lastUpdated'` at compile time `[save.ts:ValidSaveKey]`
- Storage writes are blocked (`canSave === false`) when `_importWritten` is `true` or `loadStatus.kind` is `'idle'`, `'readFailed'`, `'corrupt'`, or `'newerVersion'`; writes are permitted only in `'loaded'` or `'fresh'` when `!_importWritten`, and `flush()` / `acceptCorruptReset()` additionally no-op when `sys.data` is `null` `[save.ts:writesBlocked]`, `[save.ts:SaveSystem.flush]`
- `SaveSystem.load` is single-read and idempotent: never throws, coalesces concurrent calls via `_loadPromise`, returns cached `sys.data` once loaded, and falls back to `defaultSave()` with writes blocked on read error, newer stored version, or corrupt/unmigratable data `[save.ts:SaveSystem.load]`
- Parsed storage payload must be a non-null, non-array object; otherwise status transitions to `'corrupt'` and raw text is preserved in `corruptRaw` (which returns `null` in all other states) `[save.ts:SaveSystem.load]`, `[save.ts:SaveSystem.corruptRaw]`
- `migrateAndValidate` rejects saves where `typeof input.version === 'number' && input.version > version`, executes `migrations` in ascending numeric version order for `(s.version || 0) < v` stamping `s.version = v`, back-fills missing top-level keys from `def`, calls `validate(s, def)` if configured, and stamps `s.version = version` `[save.ts:migrateAndValidate]`
- `acceptCorruptReset` executes only when `_loadStatus.kind === 'corrupt' && sys.data && !_importWritten`, transitioning to `'loaded'` and clearing `_corruptRaw` only after `appStorage.setItem` succeeds and `_importWritten` remains `false` `[save.ts:SaveSystem.acceptCorruptReset]`
- Generation counters (`_generation`, `_savedGen`) clear `_dirty` only when `_savedGen >= _generation`, preserving `_dirty` across failed writes or concurrent mutations; `tick(dt)` flushes only when `_dirty` is `true` and `_timer > debounceSeconds` `[save.ts:SaveSystem.flush]`, `[save.ts:SaveSystem.tick]`
- `importJson` rejects if `loadStatus.kind` is `'idle'` or `'newerVersion'`, JSON is invalid/non-object, `migrateAndValidate` throws, or `_importWritten` is already `true`; it serializes unmigrated JSON before validating and sets `_importWritten = true` permanently before `setItem` (at most one import per session) `[save.ts:SaveSystem.importJson]`
- Payload size warning threshold is `SIZE_WARN_BYTES = 64 * 1024` UTF-8 bytes and fires at most once per session (`_sizeWarned`) `[save.ts:SIZE_WARN_BYTES]`

## Side Effects
- `SaveSystem.load` reads `RundotGameAPI.appStorage.getItem(storageKey)` and logs via `console.warn` or `console.error` on failure/newer-version/corrupt states `[save.ts:SaveSystem.load]`
- `SaveSystem.flush`, `acceptCorruptReset`, and `importJson` write serialized JSON via `RundotGameAPI.appStorage.setItem(storageKey, ...)` and log via `console.warn` on failure or oversized payloads `[save.ts:SaveSystem.flush]`, `[save.ts:SaveSystem.acceptCorruptReset]`, `[save.ts:SaveSystem.importJson]`
- `attachLifecycleFlush` registers `sys.flush()` on `RundotGameAPI.lifecycles.onPause`, `onSleep`, and `onQuit` `[save.ts:SaveSystem.attachLifecycleFlush]`
- `exposeConsoleHelpers` attaches `{ export, import }` to `window[name]`; `.export()` attempts `navigator.clipboard?.writeText(json)` and calls `console.log(json)`, and `.import()` calls `console.log(...)` and `location.reload()` on success `[save.ts:SaveSystem.exposeConsoleHelpers]`
- `fillMissing` mutates `target` in place by copying missing keys from `defaults` `[save.ts:fillMissing]`

## Verification
- Run: `npm test`
