# Sporewars Entity Animation, Arrow Combat & Loot-to-HUD VFX

## 1. System Architecture

```mermaid
flowchart LR
  subgraph ECS["BattleWorld (src/game/ecs/world.ts)"]
    U["CombatEntity & CastleDefenderEntity\n(animTime, moveBlend, kbVx/Vy, hitRecoil, aimTime)"]
    D["dyingUnits[]\n(knockback arc + tip-over + bounce)"]
    P["projectiles[] & stuckArrows[]\n(single-hit stop + 3D arc tangent)"]
    L["lootDrops[] & effects[]\n(floor coins, rising souls, +N popups)"]
  end

  subgraph R3D["ThreeRenderer25D (src/game/renderer3d.ts)"]
    BB["Procedural Billboard Rig\n(breathing, walk rock/squash, aim tilt, recoil, death tumble)"]
    AR["Physical Arrow & Stuck Arrow Meshes"]
    DR["3D Floor Coin & Rising Soul Meshes"]
    PROJ["worldToScreen(wx, wy, wz)"]
  end

  subgraph HUD["React + 60 FPS FX Layer (src/ui)"]
    FX["HudFxCanvas (z-index: 25)\n(curved Bézier fly-to-HUD + world floating +N)"]
    TB["TopBar\n(useAnimatedNumber, pill pop/glow, +N delta badge)"]
  end

  U --> BB
  D --> BB
  P --> AR
  L --> DR
  L -- "on settle complete" --> PROJ
  PROJ -- "viewport (x, y)" --> FX
  L -- "effects[]" --> PROJ
  FX -- "on token arrival" --> TB
```

---

## 2. Procedural Entity Animation Rig

All unit animation parameters live declaratively in `ENTITY_ANIM_PROFILES` inside [config.ts](file:///home/paulus/Desktop/sporewars/src/game/config.ts):

| Entity | `breathRate` (rad/s) | `breathAmp` | `strideFreq` (rad/s) | `walkHop` | `walkTilt` (rad) | `walkSquash` | `knockbackResist` | `attackKbForce` (px/s) | `aimWindupSec` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `swordsman` | 3.1 | 0.048 | 11.2 | 0.120 | 0.11 | 0.10 | 0.15 | 115 | 0 |
| `archer` | 2.9 | 0.045 | 10.6 | 0.110 | 0.10 | 0.09 | 0.10 | 125 | 0.16 |
| `knight` | 2.4 | 0.036 | 8.2 | 0.075 | 0.08 | 0.08 | 0.55 | 165 | 0 |
| `swarmer` | 4.2 | 0.050 | 14.5 | 0.065 | 0.07 | 0.08 | 0.00 | 85 | 0 |
| `tank` | 2.1 | 0.032 | 6.4 | 0.045 | 0.05 | 0.07 | 0.78 | 140 | 0 |
| `acid` | 3.3 | 0.055 | 9.6 | 0.060 | 0.07 | 0.08 | 0.15 | 105 | 0 |
| `spiky_boss` | 1.8 | 0.035 | 5.2 | 0.040 | 0.04 | 0.06 | 0.90 | 210 | 0 |

### Formulas
- **Idle Breathing** (weighted by `idleW = 1 - moveBlend` in battle, and active in Prep Courtyard with deterministic per-slot phase):
  - `breath = sin(animTime * breathRate) * breathAmp * idleW`
  - `scaleY = 1 + breath`, `scaleX = 1 - breath * 0.6` (volume-preserving squash/stretch, foot-anchored because `unitPlaneGeo` is translated `(0, 0.5, 0)`).
- **Velocity-Timed Walk Cycle** (weighted by `walkW = moveBlend`):
  - `walkPhase` advances only from actual intentional locomotion (`effDist = min(moveDist, actualDist)`), preventing moonwalking when blocked or stationary.
  - `hop = |sin(walkPhase)| * walkHop * walkW`
  - `footImpact = (1 - |sin(walkPhase)|)^3`
  - `walkSy = 1 + (-footImpact * walkSquash + |sin(walkPhase)| * walkSquash * 0.55) * walkW`
  - `walkRoll = (sin(walkPhase) * walkTilt - facing * 0.045) * walkW`
- **Hybrid Hit Knockback**:
  - `applyDamage` imparts `impulse = kbForce * (1 - knockbackResist)` into `kbVx/kbVy`, damped exponentially by `exp(-14 * dt)` and clamped inside battlefield bounds.
  - Visual recoil (`hitRecoil` `1 -> 0`) adds backward slide, backward tilt (`-hitDirX * 0.26 * hitRecoil`), impact squash, and a high-contrast coral-white hit flash (`0xff9480` on bugs, `0xffb4a2` on mushrooms).
- **Death Pushback & Tumble (`dyingUnits`)**:
  - Defeated units immediately set `alive = false` (preserving `SpatialGrid`, radar, and win/loss checks) and spawn into `dyingUnits` (capped at `90`).
  - They launch along `hitDirX/Y` with upward pop `vz`, gravity `-540 px/s²`, one ground bounce (`restitution = 0.34`), rotate smoothly to `±83°` (`1.44 rad`) over the first 55% of `duration` (`0.55s`, Boss `0.78s`), and fade out over the remaining 45%.

---

## 3. Archer Upward Aim & Non-Piercing Parabolic Arrows

- **Upward Aim Draw Pose**: Both field `archer` units and `wall_archer` castle defenders enter a `0.16s` `aimTime` wind-up before releasing each arrow, tilting their sprite backward/upward (`rotation.z += facing * 0.24 * aimEase`) with subtle bow-draw tension.
- **DPS Invariant**: Post-shot cooldown is `max(0.05, 1 / aps - aimDuration)`, preserving exact sustained `0.9 APS` (Archer) and `1.1 APS` (Wall Archer).
- **Single-Target Stop & Grounded Miss**:
  - Arrows render using the crisp `proj_arrow` sticker sprite (normal blending, `1.55 × 0.58`), pitched along their 3D arc tangent `atan2(dz - dy * 0.45, dx)`.
  - Swept collision (`radius = 20`) stops on the **first single living enemy** (`hit.entity`) and removes the projectile immediately — zero piercing.
  - If an arrow reaches `traveled >= totalDist` without hitting an enemy (e.g., target died mid-flight), it spawns a `StuckArrow` (`life = 0.45s`, capped at `45`) pitched into the grass and removes the projectile.

---

## 4. Two-Phase Floor Loot & HUD Number Synchronization

1. **Authoritative Save Credit**: `save.coins` and `save.spirits` credit immediately inside `BattleWorld.applyDamage` so no currency can ever be lost on pause, victory, or wave abort.
2. **Phase 1 — 3D World Drops (`lootDrops`, cap `140`)**:
   - Bug deaths burst `1–5` (`8` for Boss) spinning gold coins summing **exactly** to `coins`, bouncing on `z = 0` (`restitution = 0.44`) and resting for `0.56–0.90s`.
   - Mushroom deaths release `1–3` glowing soul orbs summing **exactly** to `deploymentCost`, drifting upward with sinusoidal sway for `0.42–0.58s`.
3. **Phase 2 — Screen-Space Flight (`HudFxCanvas`) & `TopBar` Roll-Up**:
   - Once settled, `BattleWorld.drainLaunchedLoot()` emits each drop's `(x, y, z)`, which `ThreeRenderer25D.worldToScreen` projects to viewport coordinates for a curved quadratic-Bézier flight (`0.42–0.52s`) into the live `coinPillRef` / `spiritPillRef` DOM rect.
   - `App.tsx` holds a presentation-only `pendingCoinsRef` / `pendingSpiritsRef` offset so `TopBar` rolls up (`useAnimatedNumber`), pops (`.wl-pill-pop-coin` / `.wl-pill-pop-spirit`), and displays accumulating `+N` delta badges as each coin/soul physically arrives.
   - `flushPendingLoot()` zeroes any remaining pending offset immediately on victory/defeat, abort, quit, or spending.
4. **World-Space Floating Numbers**: `HudFxCanvas` also projects `world.effects` to screen space with Woodland ink-outlined typography when `save.settings.showFloatingNumbers` is enabled.
