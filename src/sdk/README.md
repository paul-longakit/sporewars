# SDK (`src/sdk`)

## Overview
Wraps `@series-inc/rundot-game-sdk/api` to detect RUN host readiness, fetch the player profile name with fallback, and subscribe to RUN pause/resume lifecycles alongside a browser `document` `visibilitychange` fallback.

## Interface
- `RundotHostStatus` (`{ isHostReady: boolean; mode: 'host' | 'mock'; playerName: string }`) `[rundot.ts:RundotHostStatus]`
- `initRundotHost(): Promise<RundotHostStatus>` `[rundot.ts:initRundotHost]`
- `attachGameLifecycles(handlers: { onPause: () => void; onResume: () => void }): () => void` `[rundot.ts:attachGameLifecycles]`

## Invariants
- `initRundotHost` never throws; when `RundotGameAPI?.context` is falsy or any exception occurs, it resolves to `{ isHostReady: false, mode: 'mock', playerName: 'Commander' }` `[rundot.ts:initRundotHost]`
- When `RundotGameAPI?.context` is truthy, `initRundotHost` resolves to `{ isHostReady: true, mode: 'host', playerName }` where `playerName` falls back in order `profile.username ?? profile.displayName ?? 'Commander'`, and rejections from `RundotGameAPI.getProfile()` are caught as `null` `[rundot.ts:initRundotHost]`
- Errors thrown by `RundotGameAPI.lifecycles.onPause`, `RundotGameAPI.lifecycles.onResume`, or any cleanup function during unsubscribe are caught and ignored `[rundot.ts:attachGameLifecycles]`
- SDK subscription handles are only added to the cleanup list when the handle is truthy and `typeof handle.unsubscribe === 'function'` `[rundot.ts:attachGameLifecycles]`
- On `document` `visibilitychange`, `document.hidden === true` invokes `handlers.onPause()` and `false` invokes `handlers.onResume()` `[rundot.ts:attachGameLifecycles]`

## Side Effects
- Performs a top-level side-effect import of `@series-inc/rundot-game-sdk/api` `[rundot.ts:@series-inc/rundot-game-sdk/api]`
- `initRundotHost` reads `RundotGameAPI?.context` and invokes `RundotGameAPI.getProfile()` `[rundot.ts:initRundotHost]`
- `attachGameLifecycles` registers lifecycle callbacks via `RundotGameAPI.lifecycles.onPause` and `RundotGameAPI.lifecycles.onResume`, attaches a `visibilitychange` listener to `document`, and returns a cleanup function that invokes `unsubscribe()` on registered SDK handles and calls `document.removeEventListener('visibilitychange', onVisibility)` `[rundot.ts:attachGameLifecycles]`

## Verification
- Run: `npm test`
