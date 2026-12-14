import type { SpriteAtlas, SpriteKey } from '../art/svgSprites';
import {
  BATTLEFIELD_MAX_X,
  CASTLE_WALL_X,
  PLAY_BOTTOM_Y,
  PLAY_TOP_Y,
  WORLD_HEIGHT,
  getDeployInterval,
} from './config';
import type { CameraController } from './camera';
import { BattleWorld, getSlotWorldPos } from './ecs/world';
import { getStarDisplay } from './merge';
import type { PlacedUnit, SporewarsSave } from './types';

export interface PrepRenderState {
  save: SporewarsSave;
  selectedBatchIdx: number;
  highlightedSlots: Set<string>; // "batchIdx:r,c"
  mergeableSlots: Set<string>;   // "batchIdx:r,c"
}

const GRASS_TUFTS: Array<{ x: number; y: number; s: number }> = Array.from(
  { length: 48 },
  (_, i) => ({
    x: 160 + ((i * 197) % 2050),
    y: 45 + ((i * 131) % 630),
    s: 0.75 + (i % 4) * 0.14,
  })
);

export function renderGameFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  world: BattleWorld,
  camera: CameraController,
  atlas: SpriteAtlas,
  prep: PrepRenderState
): void {
  const scale = (height / WORLD_HEIGHT) * camera.zoom;

  ctx.save();
  // Pure open green grassy meadow background (zero trees per GDD)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#5a9435');
  bgGrad.addColorStop(0.5, '#68a83e');
  bgGrad.addColorStop(1, '#4b7e2b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.scale(scale, scale);
  ctx.translate(-camera.x, -camera.y);

  // Inner-castle courtyard stone floor (left of castle wall)
  const minWorldX = camera.getMinWorldX(prep.save.batches[0]?.cols ?? 4);
  const maxRows = Math.max(5, ...prep.save.batches.map((b) => b.rows));
  const centerY = (PLAY_TOP_Y + PLAY_BOTTOM_Y) * 0.5;
  const courtyardHalfH = Math.max((PLAY_BOTTOM_Y - PLAY_TOP_Y) * 0.5 + 26, maxRows * 20 + 26);
  const courtyardTopY = centerY - courtyardHalfH;
  const courtyardHeight = courtyardHalfH * 2;
  ctx.fillStyle = '#475569';
  ctx.fillRect(minWorldX, courtyardTopY, CASTLE_WALL_X - minWorldX, courtyardHeight);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let gx = Math.floor(minWorldX / 40) * 40; gx < CASTLE_WALL_X; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, courtyardTopY);
    ctx.lineTo(gx, courtyardTopY + courtyardHeight);
    ctx.stroke();
  }

  // Sunlit central dirt clash path on the open grass
  const pathGrad = ctx.createLinearGradient(CASTLE_WALL_X, 0, BATTLEFIELD_MAX_X, 0);
  pathGrad.addColorStop(0, 'rgba(180, 146, 98, 0.55)');
  pathGrad.addColorStop(0.5, 'rgba(194, 158, 106, 0.45)');
  pathGrad.addColorStop(1, 'rgba(180, 146, 98, 0.3)');
  ctx.fillStyle = pathGrad;
  ctx.beginPath();
  ctx.roundRect(CASTLE_WALL_X + 10, PLAY_TOP_Y + 45, BATTLEFIELD_MAX_X - CASTLE_WALL_X, PLAY_BOTTOM_Y - PLAY_TOP_Y - 90, 36);
  ctx.fill();

  // Grass tufts
  const tuftImg = atlas.grass_tuft;
  if (tuftImg) {
    for (const t of GRASS_TUFTS) {
      ctx.drawImage(tuftImg, t.x, t.y, 36 * t.s, 24 * t.s);
    }
  }

  // Acid pools
  for (const pool of world.acidPools) {
    const alpha = Math.max(0, pool.life / pool.maxLife) * 0.48;
    ctx.fillStyle = `rgba(132, 204, 22, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(pool.x, pool.y, pool.radius, pool.radius * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inner-Castle Prep Grid (always visible in courtyard; interactive in prep)
  drawPrepGrid(ctx, prep, atlas, world.phase === 'prep');

  // Castle Wall & North/South Towers
  drawCastleStructure(ctx, atlas, prep.save);

  // Castle Defenders (Wall Archers & Tower Mages)
  if (world.phase === 'prep') {
    drawPrepCastleDefenders(ctx, atlas, prep.save);
  } else {
    for (const d of world.defenders) {
      const sprite = atlas[d.kind];
      const kick = d.lunge * 4;
      if (sprite) {
        ctx.drawImage(sprite, d.x - 22 + kick, d.y - 26, 44, 44);
      }
    }
  }

  // Y-sorted combat entities
  if (world.phase !== 'prep') {
    const sorted = world.units.filter((u) => u.alive).sort((a, b) => a.y - b.y);
    for (const u of sorted) {
      const bob = Math.sin(u.walkPhase) * 2.2;
      const lungeX = (u.team === 'mushroom' ? 1 : -1) * u.lunge * 6;
      const drawSize = u.kind === 'spiky_boss' ? 76 : u.kind === 'tank' ? 58 : u.kind === 'knight' ? 52 : 44;

      // Drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(u.x, u.y + u.radius * 0.72, u.radius * 0.9, u.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      const spriteKey = resolveUnitSpriteKey(u.kind, u.major);
      const img = atlas[spriteKey];
      if (img) {
        ctx.save();
        if (u.hitFlash > 0) {
          ctx.filter = 'brightness(1.9)';
        }
        ctx.drawImage(
          img,
          u.x - drawSize * 0.5 + lungeX,
          u.y - drawSize * 0.68 + bob,
          drawSize,
          drawSize
        );
        ctx.restore();
      }

      // Mini HP bar when injured or Tank/Boss
      if (u.hp < u.maxHp || u.kind === 'spiky_boss' || u.kind === 'tank') {
        const bw = u.kind === 'spiky_boss' ? 56 : 30;
        const bh = u.kind === 'spiky_boss' ? 6 : 4;
        const bx = u.x - bw * 0.5;
        const by = u.y - drawSize * 0.65 - 8;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = u.team === 'mushroom' ? '#22c55e' : '#ef4444';
        ctx.fillRect(bx, by, bw * Math.max(0, u.hp / u.maxHp), bh);
      }

      // Tier / star tag on upgraded mushrooms
      if (u.team === 'mushroom') {
        const disp = getStarDisplay(u.major, u.stars);
        if (disp) drawTierBadge(ctx, u.x, u.y - drawSize * 0.65 - 12, '★'.repeat(disp.count));
      }
    }
  }

  // Projectiles
  for (const p of world.projectiles) {
    const key: SpriteKey =
      p.kind === 'arrow' ? 'proj_arrow' : p.kind === 'magic' ? 'proj_magic' : 'proj_acid';
    const img = atlas[key];
    if (img) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.drawImage(img, -14, -11, 28, 22);
      ctx.restore();
    }
  }

  // Floating Spirit wisps & Coin popups
  ctx.font = 'bold 13px Inter, sans-serif';
  ctx.textAlign = 'center';
  for (const fx of world.effects) {
    const alpha = Math.max(0, Math.min(1, fx.life / fx.maxLife));
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeText(fx.text, fx.x, fx.y);
    ctx.fillStyle = fx.color;
    ctx.fillText(fx.text, fx.x, fx.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

function resolveUnitSpriteKey(kind: string, major: number): SpriteKey {
  if (kind === 'swordsman') return major >= 2 ? 'swordsman_2' : 'swordsman_1';
  if (kind === 'archer') return major >= 2 ? 'archer_2' : 'archer_1';
  if (kind === 'knight') return major >= 2 ? 'knight_2' : 'knight_1';
  if (kind === 'tank') return 'tank';
  if (kind === 'acid') return 'acid';
  if (kind === 'spiky_boss') return 'spiky_boss';
  return 'swarmer';
}

function drawTierBadge(ctx: CanvasRenderingContext2D, x: number, y: number, label: string): void {
  ctx.font = 'bold 10px Inter, sans-serif';
  ctx.textAlign = 'center';
  const w = 26;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.roundRect(x - w * 0.5, y - 9, w, 13, 4);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.fillText(label, x, y + 1);
}

function drawPrepGrid(
  ctx: CanvasRenderingContext2D,
  prep: PrepRenderState,
  atlas: SpriteAtlas,
  isPrep: boolean
): void {
  const deployInterval = getDeployInterval(prep.save.globalUpgrades.deployTimerLevel);

  for (let bIdx = 0; bIdx < prep.save.batches.length; bIdx++) {
    const batch = prep.save.batches[bIdx];
    const topLeft = getSlotWorldPos(bIdx, 0, 0, batch);
    const leftX = topLeft.x - 20;
    const topY = topLeft.y - 20;
    const gridW = batch.cols * 40;
    const gridH = batch.rows * 40;

    // Batch container
    ctx.fillStyle = bIdx === prep.selectedBatchIdx && isPrep
      ? 'rgba(34, 197, 94, 0.12)'
      : 'rgba(15, 23, 42, 0.25)';
    ctx.strokeStyle = bIdx === prep.selectedBatchIdx && isPrep
      ? 'rgba(134, 239, 172, 0.7)'
      : 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(leftX - 6, topY - 6, gridW + 12, gridH + 12, 10);
    ctx.fill();
    ctx.stroke();

    // Batch header label
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    const delayLabel = bIdx === 0 ? 'Deploys 0s' : `Deploys +${(bIdx * deployInterval).toFixed(0)}s`;
    ctx.fillText(`Batch ${bIdx + 1} (${delayLabel})`, leftX, topY - 12);

    // Slots
    for (let r = 0; r < batch.rows; r++) {
      for (let c = 0; c < batch.cols; c++) {
        const pos = getSlotWorldPos(bIdx, r, c, batch);
        const key = `${r},${c}`;
        const fullKey = `${bIdx}:${key}`;
        const isHighlighted = prep.highlightedSlots.has(fullKey);
        const isMergeable = prep.mergeableSlots.has(fullKey);

        ctx.fillStyle = isHighlighted
          ? 'rgba(56, 189, 248, 0.35)'
          : 'rgba(255, 255, 255, 0.06)';
        ctx.strokeStyle = isMergeable
          ? '#c084fc'
          : isHighlighted
          ? '#38bdf8'
          : 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = isMergeable ? 2 : 1;
        ctx.fillRect(pos.x - 18, pos.y - 18, 36, 36);
        ctx.strokeRect(pos.x - 18, pos.y - 18, 36, 36);

        const unit: PlacedUnit | undefined = batch.slots[key];
        if (unit && isPrep) {
          const img = atlas[resolveUnitSpriteKey(unit.kind, unit.major)];
          if (img) {
            ctx.drawImage(img, pos.x - 19, pos.y - 22, 38, 38);
          }
          const disp = getStarDisplay(unit.major, unit.stars);
          if (disp) {
            drawTierBadge(ctx, pos.x, pos.y - 14, '★'.repeat(disp.count));
          }
        }
      }
    }
  }
}

function drawCastleStructure(
  ctx: CanvasRenderingContext2D,
  atlas: SpriteAtlas,
  save: SporewarsSave
): void {
  const wallImg = atlas.castle_wall;
  if (wallImg) {
    for (let y = PLAY_TOP_Y + 20; y < PLAY_BOTTOM_Y - 40; y += 96) {
      ctx.drawImage(wallImg, CASTLE_WALL_X - 24, y, 52, 102);
    }
  }
  const towerImg = atlas.castle_tower;
  if (towerImg) {
    ctx.drawImage(towerImg, CASTLE_WALL_X - 40, PLAY_TOP_Y - 26, 86, 86);
    ctx.drawImage(towerImg, CASTLE_WALL_X - 40, PLAY_BOTTOM_Y - 60, 86, 86);
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(CASTLE_WALL_X - 20, PLAY_TOP_Y, 40, PLAY_BOTTOM_Y - PLAY_TOP_Y);
  }

  // Subtle fortress label
  ctx.font = 'bold 11px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(`Archers: ${save.castleUpgrades.wallArchers}  Mages: ${save.castleUpgrades.towerMages}`, CASTLE_WALL_X, PLAY_TOP_Y - 32);
}

function drawPrepCastleDefenders(
  ctx: CanvasRenderingContext2D,
  atlas: SpriteAtlas,
  save: SporewarsSave
): void {
  const waImg = atlas.wall_archer;
  const waCount = save.castleUpgrades.wallArchers;
  if (waImg) {
    for (let i = 0; i < waCount; i++) {
      const y = PLAY_TOP_Y + 95 + ((PLAY_BOTTOM_Y - PLAY_TOP_Y - 190) * (i + 0.5)) / Math.max(1, waCount);
      ctx.drawImage(waImg, CASTLE_WALL_X - 18, y - 22, 40, 40);
    }
  }
  const tmImg = atlas.tower_mage;
  const tmCount = save.castleUpgrades.towerMages;
  if (tmImg) {
    for (let i = 0; i < tmCount; i++) {
      const isNorth = i % 2 === 0;
      const y = isNorth ? PLAY_TOP_Y + 24 : PLAY_BOTTOM_Y - 34;
      const x = CASTLE_WALL_X - 20 + Math.floor(i / 2) * 18;
      ctx.drawImage(tmImg, x, y - 20, 40, 40);
    }
  }
}
