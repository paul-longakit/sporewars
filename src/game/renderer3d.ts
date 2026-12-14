import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { SpriteAtlas, SpriteKey } from '../art/svgSprites';
import type { CameraController } from './camera';
import {
  CASTLE_WALL_X,
  ENTITY_ANIM_PROFILES,
  PLAY_BOTTOM_Y,
  PLAY_TOP_Y,
  WORLD_HEIGHT,
  getTowerMageStats,
  getWallArcherStats,
  getWallArcherY,
} from './config';
import { BattleWorld, getSlotWorldPos } from './ecs/world';
import { getStarDisplay } from './merge';
import type { GraphicsQuality, PlacedUnit, SporewarsSave } from './types';

const SCALE = 0.04;
const TILE = 3.2;
const CENTER_WORLD_Y = (PLAY_TOP_Y + PLAY_BOTTOM_Y) * 0.5; // 370
const MAX_SHADOWS = 512;

function toX3(wx: number): number {
  return wx * SCALE;
}

function toZ3(wy: number): number {
  return (wy - CENTER_WORLD_Y) * SCALE;
}

export interface DragRenderState {
  sourceKey: string; // "r,c"
  unit: PlacedUnit;
  worldX: number;
  worldY: number;
  hoverKey: string | null; // "0:r,c"
  dropAction: 'move' | 'merge' | 'swap' | null;
}

export interface Prep3DRenderState {
  save: SporewarsSave;
  selectedBatchIdx?: number;
  highlightedSlots: Set<string>;
  mergeableSlots: Set<string>;
  mergeVersion?: number;
  dragState?: DragRenderState | null;
}

export interface PerfStats {
  fps: number;
  drawCalls: number;
  triangles: number;
}

interface BillboardVisual {
  group: THREE.Group;
  plane: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  aura: THREE.Mesh;
  hpBg: THREE.Mesh;
  hpFill: THREE.Mesh;
  tierMesh: THREE.Mesh | null;
  lastKey: string;
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.72)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlurStreakTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 16, 128, 16);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  g.addColorStop(0.85, 'rgba(255,255,255,0.95)');
  g.addColorStop(1, 'rgba(255,255,255,0.2)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(64, 16, 62, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(10,16,10,0.48)');
  g.addColorStop(1, 'rgba(10,16,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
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

function makeTransform(
  x: number,
  y: number,
  z: number,
  rotY = 0,
  sx = 1,
  sy = sx,
  sz = sx
): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  return m;
}

export class ThreeRenderer25D {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private readonly spriteTextures = new Map<SpriteKey, THREE.Texture>();
  private readonly tierTextures = new Map<string, THREE.CanvasTexture>();
  private readonly glowTex: THREE.CanvasTexture;
  private readonly streakTex: THREE.CanvasTexture;
  private readonly shadowTex: THREE.CanvasTexture;

  private readonly unitPlaneGeo = new THREE.PlaneGeometry(1, 1);
  private readonly auraGeo = new THREE.PlaneGeometry(1.5, 1.5);
  private readonly hpGeo = new THREE.PlaneGeometry(1.1, 0.14);
  private readonly tierGeo = new THREE.PlaneGeometry(1.48, 0.36);
  private readonly projGeo = new THREE.PlaneGeometry(1, 0.45);
  private readonly arrowGeo = new THREE.PlaneGeometry(1.55, 0.58);
  private readonly lootGeo = new THREE.PlaneGeometry(1, 1);
  private readonly trailGeo = new THREE.PlaneGeometry(0.9, 0.9);
  private readonly burstGeo = new THREE.PlaneGeometry(1, 1);
  private readonly acidGeo = new THREE.CircleGeometry(1, 16);
  private readonly slotGeo = new THREE.PlaneGeometry(1.42, 1.42);

  private readonly tmpNdc = new THREE.Vector2();
  private readonly tmpHit = new THREE.Vector3();
  private readonly tmpProj = new THREE.Vector3();
  private readonly seenIds = new Set<number>();

  private readonly shadowInstanced: THREE.InstancedMesh;
  private readonly shadowDummy = new THREE.Object3D();

  private readonly combatVisuals = new Map<number, BillboardVisual>();
  private readonly freeCombatVisuals: BillboardVisual[] = [];
  private readonly dyingVisuals: BillboardVisual[] = [];
  private readonly prepVisuals: BillboardVisual[] = [];
  private readonly defenderVisuals: BillboardVisual[] = [];
  private readonly projMeshes: THREE.Mesh[] = [];
  private readonly arrowMeshes: THREE.Mesh[] = [];
  private readonly stuckArrowMeshes: THREE.Mesh[] = [];
  private readonly lootMeshes: THREE.Mesh[] = [];
  private readonly lootAuraMeshes: THREE.Mesh[] = [];
  private readonly trailMeshes: THREE.Mesh[] = [];
  private readonly burstMeshes: THREE.Mesh[] = [];
  private readonly acidMeshes: THREE.Mesh[] = [];

  private maxDpr = 1.5;
  private qualityTier: 'high' | 'medium' | 'low' = 'high';
  private lastHighlightKey = '';
  private lastMergeVersion = -1;

  private readonly worldGroup = new THREE.Group();
  private readonly kenneyModels = new Map<string, THREE.Object3D>();
  private builtBatchCount = 0;
  private builtMaxRows = 0;
  private builtLeftmostX = 0;
  private currentNorthZ = -9.6;
  private currentSouthZ = 9.6;
  private lastShadowCamX = -9999;

  private readonly prepGridGroup = new THREE.Group();
  private readonly slotMeshes = new Map<string, THREE.Mesh>();
  private lastBatchSignature = '';

  private lastFrameTime = performance.now();
  private smoothFps = 60;
  private animClock = 0;

  constructor(canvas: HTMLCanvasElement, atlas: SpriteAtlas) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    // Lush forest-meadow green background & subtle fog (zero blue sky)
    this.scene.background = new THREE.Color(0x529642);
    this.scene.fog = new THREE.FogExp2(0x529642, 0.0024);

    // Wider tactical 2.5D perspective camera
    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.5, 520);

    this.unitPlaneGeo.translate(0, 0.5, 0);
    this.auraGeo.translate(0, 0.5, -0.04);
    this.acidGeo.rotateX(-Math.PI / 2);
    this.slotGeo.rotateX(-Math.PI / 2);

    this.glowTex = createSoftGlowTexture();
    this.streakTex = createBlurStreakTexture();
    this.shadowTex = createShadowTexture();

    for (const [key, img] of Object.entries(atlas) as Array<[SpriteKey, HTMLImageElement]>) {
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      this.spriteTextures.set(key, tex);
    }

    const shadowPlane = new THREE.PlaneGeometry(1.4, 0.75);
    shadowPlane.rotateX(-Math.PI / 2);
    this.shadowInstanced = new THREE.InstancedMesh(
      shadowPlane,
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false }),
      MAX_SHADOWS
    );
    this.shadowInstanced.frustumCulled = false;
    this.shadowInstanced.count = 0;
    this.scene.add(this.shadowInstanced);

    this.sunLight = this.setupLights();
    this.scene.add(this.worldGroup);
    this.scene.add(this.prepGridGroup);
    void this.loadKenneyModels();
  }

  private setupLights(): THREE.DirectionalLight {
    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x3b6b28, 1.25);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7e6, 1.4);
    sun.position.set(16, 42, 24);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 140;
    sun.shadow.camera.left = -48;
    sun.shadow.camera.right = 48;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
    this.scene.add(sun.target);
    return sun;
  }

  private addInstancedGLB(
    root: THREE.Object3D,
    matrices: THREE.Matrix4[],
    opts: { castShadow: boolean; receiveShadow: boolean; frustumCulled?: boolean }
  ): void {
    if (matrices.length === 0) return;
    root.updateMatrixWorld(true);
    const tmp = new THREE.Matrix4();
    const pos = new THREE.Vector3();

    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, matrices.length);
      inst.castShadow = opts.castShadow;
      inst.receiveShadow = opts.receiveShadow;
      inst.frustumCulled = opts.frustumCulled !== false;

      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (let i = 0; i < matrices.length; i++) {
        tmp.multiplyMatrices(matrices[i], mesh.matrixWorld);
        inst.setMatrixAt(i, tmp);
        pos.setFromMatrixPosition(tmp);
        if (pos.x < minX) minX = pos.x;
        if (pos.y < minY) minY = pos.y;
        if (pos.z < minZ) minZ = pos.z;
        if (pos.x > maxX) maxX = pos.x;
        if (pos.y > maxY) maxY = pos.y;
        if (pos.z > maxZ) maxZ = pos.z;
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.frustumCulled && Number.isFinite(minX)) {
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        const r = Math.hypot(maxX - cx, maxY - cy, maxZ - cz) + TILE * 2.5;
        inst.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), r);
      }
      this.worldGroup.add(inst);
    });
  }

  /**
   * Splits large environment instanced arrays into horizontal X chunks with tight
   * bounding spheres so Three.js frustum-culls all off-screen 3D geometry.
   */
  private addChunkedInstancedGLB(
    root: THREE.Object3D,
    matrices: THREE.Matrix4[],
    opts: { castShadow: boolean; receiveShadow: boolean },
    chunkWidth = TILE * 6
  ): void {
    if (matrices.length === 0) return;
    const buckets = new Map<number, THREE.Matrix4[]>();
    const pos = new THREE.Vector3();
    for (let i = 0; i < matrices.length; i++) {
      pos.setFromMatrixPosition(matrices[i]);
      const key = Math.floor(pos.x / chunkWidth);
      let arr = buckets.get(key);
      if (!arr) {
        arr = [];
        buckets.set(key, arr);
      }
      arr.push(matrices[i]);
    }
    for (const chunk of buckets.values()) {
      this.addInstancedGLB(root, chunk, { ...opts, frustumCulled: true });
    }
  }

  private placeSingleGLB(
    root: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    scale = TILE,
    castShadow = true
  ): void {
    const clone = root.clone(true);
    clone.position.set(x, y, z);
    clone.rotation.y = rotY;
    clone.scale.setScalar(scale);
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = castShadow;
        obj.receiveShadow = true;
      }
    });
    this.worldGroup.add(clone);
  }

  private async loadKenneyModels(): Promise<void> {
    const loader = new GLTFLoader();
    const names = [
      'ground',
      'ground-hills',
      'wall',
      'wall-corner',
      'tower-square-arch',
      'tower-square-top',
      'bridge-draw',
      'wall-narrow-stairs',
      'tower-square-base',
      'tower-square-mid-windows',
      'flag-banner-long',
      'flag-pennant',
      'siege-ballista',
      'siege-catapult',
      'tree-large',
      'tree-small',
      'tree-log',
      'rocks-large',
      'rocks-small',
    ];

    await Promise.all(
      names.map(async (name) => {
        try {
          const gltf = await loader.loadAsync(`./assets/kenney/${name}.glb`);
          this.kenneyModels.set(name, gltf.scene);
        } catch {
          // Non-fatal
        }
      })
    );

    this.rebuildKenneyWorld(
      Math.max(1, this.builtBatchCount || 1),
      Math.max(5, this.builtMaxRows || 5),
      this.builtLeftmostX || -200
    );
  }

  getKenneyModels(): Map<string, THREE.Object3D> {
    return this.kenneyModels;
  }

  renderCustomScene(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number
  ): void {
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    if (
      this.renderer.domElement.width !== Math.floor(width * dpr) ||
      this.renderer.domElement.height !== Math.floor(height * dpr)
    ) {
      this.renderer.setSize(width, height, false);
    }
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    this.renderer.render(scene, camera);
  }

  private rebuildKenneyWorld(batchCount: number, maxRows: number, leftmostSlotWorldX: number): void {
    this.builtBatchCount = batchCount;
    this.builtMaxRows = maxRows;
    this.builtLeftmostX = leftmostSlotWorldX;
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }

    const models = this.kenneyModels;
    if (models.size === 0) return;

    const cx = 4.8; // East front rampart X
    const slotHalfZ = maxRows * 0.8; // cellH (40) * SCALE (0.04) * 0.5 = 0.8 per row
    const armTiles = Math.max(2, Math.ceil((slotHalfZ + 0.8) / TILE - 0.5));
    const northZ = -(armTiles + 1) * TILE;
    const southZ = (armTiles + 1) * TILE;
    const southOuterZ = (armTiles + 0.5) * TILE;
    this.currentNorthZ = northZ;
    this.currentSouthZ = southZ;

    const desiredWestX = Math.floor((leftmostSlotWorldX * SCALE) / TILE) * TILE - TILE;
    const stepsLeft = Math.max(5, Math.round((cx - desiredWestX) / TILE));
    const westX = cx - stepsLeft * TILE;
    const minCastleX = westX;
    const minTileIdx = Math.floor(minCastleX / TILE) - 8;
    const maxTileIdx = 38;
    const minGroundIz = Math.min(-18, Math.floor(northZ / TILE) - 12);
    const maxGroundIz = Math.max(10, armTiles + 7);

    // 1. Chunked Instanced Kenney green ground tiles (frustum culled per strip)
    const groundModel = models.get('ground');
    if (groundModel) {
      const groundMatrices: THREE.Matrix4[] = [];
      for (let ix = minTileIdx; ix <= maxTileIdx; ix++) {
        for (let iz = minGroundIz; iz <= maxGroundIz; iz++) {
          groundMatrices.push(makeTransform(ix * TILE, 0, iz * TILE, 0, TILE, 1, TILE));
        }
      }
      this.addChunkedInstancedGLB(groundModel, groundMatrices, {
        castShadow: false,
        receiveShadow: true,
      });
    }

    // 2. Chunked Instanced sculpted green hills along northern forest & subtle foreground
    const hillModel = models.get('ground-hills');
    if (hillModel) {
      const hillMatrices: THREE.Matrix4[] = [];
      const hillNorth1Z = northZ - 6.4;
      const hillNorth2Z = northZ - 13.44;
      const hillSouthZ = Math.max(5.2 * TILE, southOuterZ + 8.64);
      for (let ix = minTileIdx; ix <= maxTileIdx; ix += 2) {
        const yaw = ((Math.abs(ix) * 7) % 4) * (Math.PI / 2);
        hillMatrices.push(makeTransform(ix * TILE, 0.01, hillNorth1Z, yaw, TILE, TILE * 0.9, TILE));
        hillMatrices.push(makeTransform((ix + 1) * TILE, 0.01, hillNorth2Z, yaw + Math.PI / 2, TILE, TILE * 1.1, TILE));
        if (ix % 4 === 0) {
          hillMatrices.push(makeTransform(ix * TILE, 0.01, hillSouthZ, yaw, TILE, TILE * 0.7, TILE));
        }
      }
      this.addChunkedInstancedGLB(hillModel, hillMatrices, {
        castShadow: false,
        receiveShadow: true,
      });
    }

    // 3. Courtyard stone slab strictly INSIDE castle (never leaks east past cx or under walls)
    const courtLeft = minCastleX + TILE * 0.5;
    const courtRight = cx - TILE * 0.5;
    const courtWidth = Math.max(TILE * 4, courtRight - courtLeft);
    const courtTop = northZ + TILE * 0.4;
    const courtBottom = southOuterZ;
    const courtDepth = courtBottom - courtTop;
    const court = new THREE.Mesh(
      new THREE.BoxGeometry(courtWidth, 0.08, courtDepth),
      new THREE.MeshLambertMaterial({ color: 0x475569 })
    );
    court.position.set((courtLeft + courtRight) * 0.5, 0.03, (courtTop + courtBottom) * 0.5);
    court.receiveShadow = true;
    this.worldGroup.add(court);

    // Subtle sunlit dirt clash lane strictly EAST of the castle
    const lane = new THREE.Mesh(
      new THREE.PlaneGeometry(88, 12.2),
      new THREE.MeshLambertMaterial({ color: 0xc29b66, transparent: true, opacity: 0.34 })
    );
    lane.rotation.x = -Math.PI / 2;
    lane.position.set(cx + TILE * 0.5 + 44, 0.02, 0);
    lane.receiveShadow = true;
    this.worldGroup.add(lane);

    // 4. U-Shaped West + North + East Kenney Castle (expands leftward when upgraded; ZERO extra left towers)
    const wallModel = models.get('wall');
    const wallCornerModel = models.get('wall-corner');
    const tBase = models.get('tower-square-base');
    const tMid = models.get('tower-square-mid-windows');
    const tTop = models.get('tower-square-top');

    const wallMatrices: THREE.Matrix4[] = [];
    const tBaseMatrices: THREE.Matrix4[] = [];
    const tMidMatrices: THREE.Matrix4[] = [];
    const tTopMatrices: THREE.Matrix4[] = [];

    // East front rampart (north & south of central archway)
    for (let k = 1; k <= armTiles; k++) {
      wallMatrices.push(makeTransform(cx, 0, -k * TILE, 0, TILE));
      wallMatrices.push(makeTransform(cx, 0, k * TILE, 0, TILE));
    }

    // West outermost rampart (mirrors East wall height, expands leftward with batches/cols)
    wallMatrices.push(makeTransform(westX, 0, 0, Math.PI, TILE));
    for (let k = 1; k <= armTiles; k++) {
      wallMatrices.push(makeTransform(westX, 0, -k * TILE, Math.PI, TILE));
      wallMatrices.push(makeTransform(westX, 0, k * TILE, Math.PI, TILE));
    }
    wallMatrices.push(makeTransform(westX, 0, southZ, Math.PI, TILE));

    // NE Corner Rook Tower (flat crenellated top, no roof)
    tBaseMatrices.push(makeTransform(cx, 0, northZ, Math.PI / 2, TILE));
    tMidMatrices.push(makeTransform(cx, TILE, northZ, Math.PI / 2, TILE));
    tTopMatrices.push(makeTransform(cx, TILE * 2, northZ, Math.PI / 2, TILE));

    // SE Corner Rook Tower (flat crenellated top, no roof)
    tBaseMatrices.push(makeTransform(cx, 0, southZ, Math.PI / 2, TILE));
    tMidMatrices.push(makeTransform(cx, TILE, southZ, Math.PI / 2, TILE));
    tTopMatrices.push(makeTransform(cx, TILE * 2, southZ, Math.PI / 2, TILE));

    // Continuous North wall leftward up to West corner (no extra towers)
    for (let k = 1; k < stepsLeft; k++) {
      const tx = cx - k * TILE;
      wallMatrices.push(makeTransform(tx, 0, northZ, Math.PI / 2, TILE));
    }
    if (wallCornerModel) {
      this.placeSingleGLB(wallCornerModel, westX, 0, northZ, Math.PI, TILE, true);
    } else {
      wallMatrices.push(makeTransform(westX, 0, northZ, Math.PI / 2, TILE));
    }

    if (wallModel) this.addChunkedInstancedGLB(wallModel, wallMatrices, { castShadow: true, receiveShadow: true });
    if (tBase) this.addInstancedGLB(tBase, tBaseMatrices, { castShadow: true, receiveShadow: true });
    if (tMid) this.addInstancedGLB(tMid, tMidMatrices, { castShadow: true, receiveShadow: true });
    if (tTop) this.addInstancedGLB(tTop, tTopMatrices, { castShadow: true, receiveShadow: true });

    // Central flush archway gatehouse (1.0x1.0 footprint, total height 1.31*TILE = flush with wall.glb)
    const arch = models.get('tower-square-arch');
    const archTop = models.get('tower-square-top');
    if (arch) this.placeSingleGLB(arch, cx, 0, 0, Math.PI / 2, TILE, true);
    if (archTop) this.placeSingleGLB(archTop, cx, 1.01 * TILE, 0, Math.PI / 2, TILE, true);

    const bridge = models.get('bridge-draw');
    if (bridge) this.placeSingleGLB(bridge, cx + TILE * 0.5, 0.03, 0, Math.PI, TILE, false);

    // Flush hanging banners on East facade & NE/SE rook towers
    const banner = models.get('flag-banner-long');
    if (banner) {
      this.placeSingleGLB(banner, cx + TILE * 0.52, TILE * 0.22, -1.45, 0, TILE * 0.42, false);
      this.placeSingleGLB(banner, cx + TILE * 0.52, TILE * 0.22, 1.45, 0, TILE * 0.42, false);
      this.placeSingleGLB(banner, cx + TILE * 0.52, TILE * 1.08, northZ, 0, TILE * 0.45, false);
      this.placeSingleGLB(banner, cx + TILE * 0.52, TILE * 1.08, southZ, 0, TILE * 0.45, false);
    }

    const pennant = models.get('flag-pennant');
    if (pennant) {
      const pennantZ = armTiles * TILE * 0.75;
      this.placeSingleGLB(pennant, cx, TILE * 1.31, -pennantZ, 0, TILE * 0.65, false);
      this.placeSingleGLB(pennant, cx, TILE * 1.31, pennantZ, 0, TILE * 0.65, false);
    }

    const stairs = models.get('wall-narrow-stairs');
    if (stairs) this.placeSingleGLB(stairs, cx - TILE, 0, northZ + TILE, Math.PI / 2, TILE * 0.95, true);

    const ballista = models.get('siege-ballista');
    if (ballista) this.placeSingleGLB(ballista, cx + 3.8, 0.55, northZ - 2.4, Math.PI / 2, TILE * 0.85, true);
    const catapult = models.get('siege-catapult');
    if (catapult) this.placeSingleGLB(catapult, cx + 7.6, 0.55, northZ - 2.8, Math.PI / 2, TILE * 0.85, true);

    // 5. Dense Multi-Row Northern Forest (chunked for frustum culling; shadow-casting only on front row)
    const treeLarge = models.get('tree-large');
    const treeSmall = models.get('tree-small');
    const largeTreeNearM: THREE.Matrix4[] = [];
    const smallTreeNearM: THREE.Matrix4[] = [];
    const largeTreeFarM: THREE.Matrix4[] = [];
    const smallTreeFarM: THREE.Matrix4[] = [];
    const forestRows = [-3.6, -7.9, -13.4, -20.9, -30.4].map((d) => northZ + d);
    const minForestX = minTileIdx * TILE;
    const maxForestX = maxTileIdx * TILE;

    for (let r = 0; r < forestRows.length; r++) {
      const baseZ = forestRows[r];
      const step = r < 2 ? 5.8 : 7.4;
      for (let x = minForestX; x <= maxForestX; x += step) {
        const jx = x + (((Math.abs(Math.round(x)) + r * 3) % 5) - 2) * 0.7;
        const jz = baseZ + (((Math.abs(Math.round(x)) * 7 + r) % 5) - 2) * 0.6;
        const sc = TILE * (1.05 + ((Math.abs(Math.round(x)) + r) % 4) * 0.14);
        const yaw = ((Math.abs(Math.round(x)) + r) % 6) * 1.05;
        const m = makeTransform(jx, 0, jz, yaw, sc);
        if ((Math.round(x) + r) % 2 === 0) {
          if (r === 0) largeTreeNearM.push(m);
          else largeTreeFarM.push(m);
        } else {
          if (r === 0) smallTreeNearM.push(m);
          else smallTreeFarM.push(m);
        }
      }
    }
    if (treeLarge) {
      this.addChunkedInstancedGLB(treeLarge, largeTreeNearM, { castShadow: true, receiveShadow: true });
      this.addChunkedInstancedGLB(treeLarge, largeTreeFarM, { castShadow: false, receiveShadow: false });
    }
    if (treeSmall) {
      this.addChunkedInstancedGLB(treeSmall, smallTreeNearM, { castShadow: true, receiveShadow: true });
      this.addChunkedInstancedGLB(treeSmall, smallTreeFarM, { castShadow: false, receiveShadow: false });
    }

    const rocksLarge = models.get('rocks-large');
    if (rocksLarge) {
      const m: THREE.Matrix4[] = [];
      for (let x = minForestX + 8; x <= maxForestX - 8; x += 14) {
        m.push(makeTransform(x + 1.5, 0, northZ - 2.2, x * 0.4, TILE * 0.95));
      }
      this.addChunkedInstancedGLB(rocksLarge, m, { castShadow: false, receiveShadow: true });
    }
    const rocksSmall = models.get('rocks-small');
    if (rocksSmall) {
      const m: THREE.Matrix4[] = [];
      for (let x = 10; x <= maxForestX - 10; x += 13) {
        m.push(makeTransform(x, 0, southOuterZ + 4.6, x * 0.9, TILE * 0.85));
      }
      this.addChunkedInstancedGLB(rocksSmall, m, { castShadow: false, receiveShadow: true });
    }

    this.renderer.shadowMap.needsUpdate = true;
  }

  private getStarTexture(major: number, stars: number): THREE.CanvasTexture | null {
    const disp = getStarDisplay(major, stars);
    if (!disp) return null;
    const key = `${disp.tier}:${disp.count}`;
    let tex = this.tierTextures.get(key);
    if (tex) return tex;

    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 40;
    const ctx = c.getContext('2d')!;
    const palettes: Record<1 | 2 | 3 | 4, { hi: string; lo: string; stroke: string }> = {
      1: { hi: '#fef08a', lo: '#f59e0b', stroke: '#422006' },
      2: { hi: '#e0f2fe', lo: '#38bdf8', stroke: '#082f49' },
      3: { hi: '#f3e8ff', lo: '#a855f7', stroke: '#3b0764' },
      4: { hi: '#fecdd3', lo: '#f43f5e', stroke: '#4c0519' },
    };
    const pal = palettes[disp.tier];
    const spacing = 26;
    const totalW = (disp.count - 1) * spacing;
    const startX = 80 - totalW * 0.5;
    const cy = 20;
    const outerR = 11.5;
    const innerR = 5.2;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1.5;

    for (let i = 0; i < disp.count; i++) {
      const cx = startX + i * spacing;
      ctx.beginPath();
      for (let p = 0; p < 10; p++) {
        const ang = -Math.PI / 2 + (p * Math.PI) / 5;
        const r = p % 2 === 0 ? outerR : innerR;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const grad = ctx.createLinearGradient(cx, cy - outerR, cx, cy + outerR);
      grad.addColorStop(0, pal.hi);
      grad.addColorStop(1, pal.lo);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = pal.stroke;
      ctx.stroke();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    }

    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.tierTextures.set(key, tex);
    return tex;
  }

  private createBillboardVisual(withHpBar: boolean): BillboardVisual {
    const group = new THREE.Group();

    const aura = new THREE.Mesh(
      this.auraGeo,
      new THREE.MeshBasicMaterial({
        map: this.glowTex,
        color: 0xfde047,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    aura.rotation.x = -0.32;
    aura.visible = false;
    group.add(aura);

    const mat = new THREE.MeshBasicMaterial({
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
    });
    const plane = new THREE.Mesh(this.unitPlaneGeo, mat);
    plane.rotation.x = -0.32;
    group.add(plane);

    const hpBg = new THREE.Mesh(
      this.hpGeo,
      new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.75 })
    );
    hpBg.position.set(0, 2.3, 0);
    hpBg.rotation.x = -0.32;
    hpBg.visible = withHpBar;
    group.add(hpBg);

    const hpFill = new THREE.Mesh(
      this.hpGeo,
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    hpFill.position.set(0, 2.3, 0.02);
    hpFill.rotation.x = -0.32;
    hpFill.visible = withHpBar;
    group.add(hpFill);

    this.scene.add(group);
    return { group, plane, mat, aura, hpBg, hpFill, tierMesh: null, lastKey: '' };
  }

  private syncPrepGrid(prep: Prep3DRenderState, isPrep: boolean): void {
    this.prepGridGroup.visible = isPrep;
    if (!isPrep) return;

    const sig = prep.save.batches.map((b) => `${b.rows}x${b.cols}`).join('|');
    if (sig !== this.lastBatchSignature) {
      this.lastBatchSignature = sig;
      this.lastHighlightKey = '__dirty__';
      for (const m of this.slotMeshes.values()) {
        this.prepGridGroup.remove(m);
        (m.material as THREE.Material).dispose();
      }
      this.slotMeshes.clear();

      const slotGeo = this.slotGeo;
      for (let bIdx = 0; bIdx < prep.save.batches.length; bIdx++) {
        const b = prep.save.batches[bIdx];
        for (let r = 0; r < b.rows; r++) {
          for (let c = 0; c < b.cols; c++) {
            const pos = getSlotWorldPos(bIdx, r, c, b);
            const mat = new THREE.MeshBasicMaterial({
              color: 0xffffff,
              transparent: true,
              opacity: 0.14,
            });
            const m = new THREE.Mesh(slotGeo, mat);
            m.position.set(toX3(pos.x), 0.09, toZ3(pos.y));
            this.prepGridGroup.add(m);
            this.slotMeshes.set(`${bIdx}:${r},${c}`, m);
          }
        }
      }
    }

    const dragKey = prep.dragState
      ? `${prep.dragState.sourceKey}:${prep.dragState.hoverKey ?? ''}:${prep.dragState.dropAction ?? ''}`
      : '';
    const highlightKey =
      (prep.highlightedSlots.size === 0 ? '' : Array.from(prep.highlightedSlots).join('|')) +
      '|' +
      dragKey;
    const mergeVersion = prep.mergeVersion ?? 0;
    if (highlightKey === this.lastHighlightKey && mergeVersion === this.lastMergeVersion) {
      return;
    }
    this.lastHighlightKey = highlightKey;
    this.lastMergeVersion = mergeVersion;

    for (const [fullKey, mesh] of this.slotMeshes) {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      if (prep.dragState && fullKey === prep.dragState.hoverKey) {
        if (prep.dragState.dropAction === 'merge') {
          mat.color.setHex(0xfacc15);
          mat.opacity = 0.72;
        } else if (prep.dragState.dropAction === 'swap') {
          mat.color.setHex(0xf97316);
          mat.opacity = 0.62;
        } else {
          mat.color.setHex(0x38bdf8);
          mat.opacity = 0.62;
        }
      } else if (prep.dragState && fullKey === `0:${prep.dragState.sourceKey}`) {
        mat.color.setHex(0x94a3b8);
        mat.opacity = 0.3;
      } else if (prep.highlightedSlots.has(fullKey)) {
        mat.color.setHex(0x38bdf8);
        mat.opacity = 0.55;
      } else if (prep.mergeableSlots.has(fullKey)) {
        mat.color.setHex(0xc084fc);
        mat.opacity = 0.42;
      } else {
        mat.color.setHex(0xffffff);
        mat.opacity = 0.14;
      }
    }
  }

  screenToWorld(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.tmpNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(this.tmpNdc, this.camera);
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, this.tmpHit)) return null;
    return {
      x: this.tmpHit.x / SCALE,
      y: this.tmpHit.z / SCALE + CENTER_WORLD_Y,
    };
  }

  worldToScreen(wx: number, wy: number, wz = 0): { x: number; y: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.tmpProj.set(toX3(wx), wz * SCALE, toZ3(wy));
    this.tmpProj.project(this.camera);
    if (this.tmpProj.z > 1) return null;
    return {
      x: rect.left + (this.tmpProj.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-this.tmpProj.y * 0.5 + 0.5) * rect.height,
    };
  }

  setQuality(setting: GraphicsQuality, isPhone: boolean): void {
    const resolved: 'high' | 'medium' | 'low' =
      setting === 'auto' ? (isPhone ? 'medium' : 'high') : setting;
    if (resolved === this.qualityTier) return;
    this.qualityTier = resolved;

    if (resolved === 'high') {
      this.maxDpr = 1.25;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
    } else if (resolved === 'medium') {
      this.maxDpr = 1.0;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(512, 512);
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
    } else {
      this.maxDpr = 1.0;
      this.sunLight.castShadow = false;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.sunLight.shadow.map?.dispose();
    this.sunLight.shadow.map = null;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxDpr));
  }

  render(
    width: number,
    height: number,
    world: BattleWorld,
    cameraCtrl: CameraController,
    prep: Prep3DRenderState
  ): void {
    const now = performance.now();
    const frameDt = Math.max(0.001, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.smoothFps = this.smoothFps * 0.9 + (1 / frameDt) * 0.1;
    this.animClock += Math.min(0.05, frameDt);

    const courtyard = prep.save.batches[0];
    const maxRows = Math.max(5, courtyard?.rows ?? 5);
    const gridCols = Math.max(4, courtyard?.cols ?? 4);
    const leftmostSlotWorldX = -40 - gridCols * 40;
    if (
      this.kenneyModels.size > 0 &&
      (gridCols !== this.builtBatchCount ||
        maxRows !== this.builtMaxRows ||
        leftmostSlotWorldX !== this.builtLeftmostX)
    ) {
      this.rebuildKenneyWorld(gridCols, maxRows, leftmostSlotWorldX);
    }

    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    if (
      this.renderer.domElement.width !== Math.floor(width * dpr) ||
      this.renderer.domElement.height !== Math.floor(height * dpr)
    ) {
      this.renderer.setSize(width, height, false);
    }

    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();

    const baseScale = height / WORLD_HEIGHT;
    const worldSpan = width / (baseScale * cameraCtrl.zoom);
    const visMinX = cameraCtrl.x - 180;
    const visMaxX = cameraCtrl.x + worldSpan + 180;
    const centerX = toX3(cameraCtrl.x + worldSpan * 0.5);
    const zoomFactor = Math.max(0.55, cameraCtrl.zoom);
    // Wider, higher tactical perspective
    this.camera.position.set(centerX, 34 / zoomFactor, 43 / zoomFactor);
    this.camera.lookAt(centerX, 0.5, -2.0);

    if (this.sunLight.castShadow && Math.abs(centerX - this.lastShadowCamX) > 6) {
      this.lastShadowCamX = centerX;
      this.sunLight.position.set(centerX + 12, 42, 24);
      this.sunLight.target.position.set(centerX, 0, 0);
      this.sunLight.target.updateMatrixWorld();
      this.renderer.shadowMap.needsUpdate = true;
    }

    const isPrep = world.phase === 'prep';
    this.syncPrepGrid(prep, isPrep);

    let shadowIdx = 0;
    const pushShadow = (x: number, z: number, scale: number) => {
      if (shadowIdx >= MAX_SHADOWS) return;
      this.shadowDummy.position.set(x, 0.05, z);
      this.shadowDummy.scale.setScalar(scale);
      this.shadowDummy.updateMatrix();
      this.shadowInstanced.setMatrixAt(shadowIdx++, this.shadowDummy.matrix);
    };

    // 1. Prep units (culled when off-screen)
    let prepIdx = 0;
    if (isPrep) {
      for (let bIdx = 0; bIdx < prep.save.batches.length; bIdx++) {
        const b = prep.save.batches[bIdx];
        for (const [k, u] of Object.entries(b.slots)) {
          if (prep.dragState && bIdx === 0 && k === prep.dragState.sourceKey) {
            continue;
          }
          const [r, c] = k.split(',').map(Number);
          const pos = getSlotWorldPos(bIdx, r, c, b);
          if (pos.x < visMinX || pos.x > visMaxX) continue;
          if (!this.prepVisuals[prepIdx]) {
            this.prepVisuals[prepIdx] = this.createBillboardVisual(false);
          }
          const vis = this.prepVisuals[prepIdx++];
          vis.group.visible = true;
          const x3 = toX3(pos.x);
          const z3 = toZ3(pos.y);
          vis.group.position.set(x3, 0.04, z3);
          const s = u.kind === 'knight' ? 2.3 : 1.95;
          const profile = ENTITY_ANIM_PROFILES[u.kind];
          const phase = (bIdx * 31 + r * 7 + c * 13) * 0.85;
          const breath = Math.sin(this.animClock * profile.breathRate + phase) * profile.breathAmp;
          vis.plane.scale.set(s * (1 - breath * 0.6), s * (1 + breath), 1);
          vis.plane.rotation.z = 0;
          vis.mat.color.setHex(0xffffff);
          vis.aura.visible = u.major >= 2;
          vis.aura.scale.setScalar(s * 0.9);
          pushShadow(x3, z3, s * 0.55);

          const sk = resolveUnitSpriteKey(u.kind, u.major);
          if (vis.lastKey !== sk) {
            vis.mat.map = this.spriteTextures.get(sk) ?? null;
            vis.mat.needsUpdate = true;
            vis.lastKey = sk;
          }
          this.updateTierBadge(vis, u.major, u.stars, s + 0.18);
        }
      }
    }
    for (let i = prepIdx; i < this.prepVisuals.length; i++) {
      this.prepVisuals[i].group.visible = false;
    }

    // 1b. Dragged unit ghost lifted above the courtyard
    if (isPrep && prep.dragState) {
      if (!this.prepVisuals[prepIdx]) {
        this.prepVisuals[prepIdx] = this.createBillboardVisual(false);
      }
      const vis = this.prepVisuals[prepIdx++];
      const du = prep.dragState.unit;
      vis.group.visible = true;
      const x3 = toX3(prep.dragState.worldX);
      const z3 = toZ3(prep.dragState.worldY);
      vis.group.position.set(x3, 0.7, z3);
      const s = (du.kind === 'knight' ? 2.3 : 1.95) * 1.12;
      vis.plane.scale.set(s, s, 1);
      vis.plane.rotation.z = 0;
      vis.mat.color.setHex(0xffffff);
      vis.aura.visible = du.major >= 2;
      vis.aura.scale.setScalar(s * 0.9);
      pushShadow(x3, z3, s * 0.45);
      const sk = resolveUnitSpriteKey(du.kind, du.major);
      if (vis.lastKey !== sk) {
        vis.mat.map = this.spriteTextures.get(sk) ?? null;
        vis.mat.needsUpdate = true;
        vis.lastKey = sk;
      }
      this.updateTierBadge(vis, du.major, du.stars, s + 0.18);
    }

    // 2. Castle defenders (Wall Archers on East rampart; Tower Mages on North towers)
    let defIdx = 0;
    const drawDefender = (
      kind: 'wall_archer' | 'tower_mage',
      wx: number,
      wy: number,
      wz: number,
      lunge: number,
      animTime: number,
      aimProgress: number
    ) => {
      if (!this.defenderVisuals[defIdx]) {
        this.defenderVisuals[defIdx] = this.createBillboardVisual(false);
      }
      const vis = this.defenderVisuals[defIdx++];
      vis.group.visible = true;
      const aimEase = aimProgress > 0 ? 1 - (1 - aimProgress) * (1 - aimProgress) : 0;
      const breath = Math.sin(animTime * 2.8) * 0.04;
      vis.group.position.set(
        toX3(wx) + lunge * 0.16 - aimEase * 0.08,
        wz,
        toZ3(wy)
      );
      vis.plane.scale.set(
        1.9 * (1 - breath * 0.6) * (1 + 0.05 * aimEase),
        1.9 * (1 + breath) * (1 - 0.06 * aimEase),
        1
      );
      vis.plane.rotation.z = kind === 'wall_archer' ? 0.24 * aimEase + lunge * 0.08 : lunge * 0.08;
      vis.mat.color.setHex(0xffffff);
      if (vis.lastKey !== kind) {
        vis.mat.map = this.spriteTextures.get(kind) ?? null;
        vis.mat.needsUpdate = true;
        vis.lastKey = kind;
      }
    };

    const northTowerWorldY = CENTER_WORLD_Y + this.currentNorthZ / SCALE;
    const southTowerWorldY = CENTER_WORLD_Y + this.currentSouthZ / SCALE;
    if (CASTLE_WALL_X + 10 >= visMinX && CASTLE_WALL_X + 10 <= visMaxX) {
      if (isPrep) {
        const waStats = getWallArcherStats(prep.save.castleUpgrades.wallArchers);
        for (let i = 0; i < waStats.count; i++) {
          const y = getWallArcherY(i, waStats.count, maxRows);
          drawDefender('wall_archer', CASTLE_WALL_X + 10, y, 4.1, 0, this.animClock + i * 1.1, 0);
        }
        const tmStats = getTowerMageStats(prep.save.castleUpgrades.towerMages);
        for (let i = 0; i < tmStats.count; i++) {
          const isNorth = i % 2 === 0;
          const towerY = isNorth ? northTowerWorldY : southTowerWorldY;
          drawDefender('tower_mage', CASTLE_WALL_X + 10, towerY, 7.2, 0, this.animClock + i * 1.4, 0);
        }
      } else {
        for (const d of world.defenders) {
          const aimProgress =
            d.aimDuration > 0 && d.aimTime > 0
              ? Math.max(0, Math.min(1, 1 - d.aimTime / d.aimDuration))
              : 0;
          const defenderY =
            d.kind === 'tower_mage'
              ? d.y < CENTER_WORLD_Y
                ? northTowerWorldY
                : southTowerWorldY
              : d.y;
          drawDefender(
            d.kind,
            d.x,
            defenderY,
            d.kind === 'wall_archer' ? 4.1 : 7.2,
            d.lunge,
            d.animTime,
            aimProgress
          );
        }
      }
    }
    for (let i = defIdx; i < this.defenderVisuals.length; i++) {
      this.defenderVisuals[i].group.visible = false;
    }

    // 3. Active combat units (pooled visuals + camera-bounds culling + anti-Z-fighting)
    const seenIds = this.seenIds;
    seenIds.clear();
    if (!isPrep) {
      for (const u of world.units) {
        if (!u.alive) continue;
        if (u.x < visMinX || u.x > visMaxX) continue;
        seenIds.add(u.id);
        let vis = this.combatVisuals.get(u.id);
        if (!vis) {
          vis = this.freeCombatVisuals.pop() ?? this.createBillboardVisual(true);
          vis.mat.color.setHex(0xf4f4f5);
          this.combatVisuals.set(u.id, vis);
        }
        vis.group.visible = true;
        const profile = ENTITY_ANIM_PROFILES[u.kind];
        const facing = u.team === 'mushroom' ? 1 : -1;
        const idleW = 1 - u.moveBlend;
        const walkW = u.moveBlend;

        const breath = Math.sin(u.animTime * profile.breathRate) * profile.breathAmp * idleW;

        const strideSin = Math.sin(u.walkPhase);
        const strideBounce = Math.abs(strideSin);
        const hop = strideBounce * profile.walkHop * walkW;
        const footImpact = Math.pow(1 - strideBounce, 3);
        const walkSy =
          1 + (-footImpact * profile.walkSquash + strideBounce * profile.walkSquash * 0.55) * walkW;
        const walkSx = 1 / Math.sqrt(Math.max(0.7, walkSy));
        const walkRoll = (strideSin * profile.walkTilt - facing * 0.045) * walkW;

        const aimProgress =
          u.aimDuration > 0 && u.aimTime > 0
            ? Math.max(0, Math.min(1, 1 - u.aimTime / u.aimDuration))
            : 0;
        const aimEase = aimProgress > 0 ? 1 - (1 - aimProgress) * (1 - aimProgress) : 0;
        const aimRoll = facing * 0.24 * aimEase;
        const aimOffsetX = -facing * 0.09 * aimEase;
        const aimSx = 1 + 0.05 * aimEase;
        const aimSy = 1 - 0.06 * aimEase;

        const lungeOffsetX = facing * u.lunge * (u.role === 'melee' ? 0.28 : 0.14);
        const lungeRoll = u.role === 'melee' ? -facing * 0.22 * u.lunge : facing * 0.1 * u.lunge;
        const lungeStretch = u.role === 'melee' ? 0.07 * u.lunge : 0.05 * u.lunge;

        const recoilOffsetX = u.hitDirX * 0.24 * u.hitRecoil;
        const recoilRoll = -u.hitDirX * 0.26 * u.hitRecoil;
        const recoilSx = 1 + 0.16 * u.hitRecoil;
        const recoilSy = 1 - 0.14 * u.hitRecoil;

        const x3 = toX3(u.x) + lungeOffsetX + aimOffsetX + recoilOffsetX;
        const z3 = toZ3(u.y) + ((u.id % 19) - 9) * 0.008;
        const y3 = 0.02 + hop + (u.role === 'ranged' ? u.lunge * 0.05 : 0);
        vis.group.position.set(x3, y3, z3);

        const s =
          u.kind === 'spiky_boss'
            ? 3.7
            : u.kind === 'tank'
            ? 2.7
            : u.kind === 'acid'
            ? 2.4
            : u.kind === 'knight'
            ? 2.45
            : 2.05;
        const finalSx =
          s * (1 - breath * 0.6) * walkSx * aimSx * recoilSx * (1 + lungeStretch);
        const finalSy =
          s * (1 + breath) * walkSy * aimSy * recoilSy * (1 - lungeStretch * 0.4);
        vis.plane.scale.set(finalSx, finalSy, 1);
        vis.plane.rotation.z = walkRoll + aimRoll + lungeRoll + recoilRoll;
        vis.aura.visible = u.team === 'mushroom' && u.major >= 2;
        vis.aura.scale.setScalar(s * 0.9);
        pushShadow(x3, z3, s * 0.55 * Math.max(0.55, 1 - hop * 0.5));

        const sk = resolveUnitSpriteKey(u.kind, u.major);
        if (vis.lastKey !== sk) {
          vis.mat.map = this.spriteTextures.get(sk) ?? null;
          vis.mat.needsUpdate = true;
          vis.lastKey = sk;
        }
        if (u.hitFlash > 0) {
          vis.mat.color.setHex(u.team === 'bug' ? 0xff9480 : 0xffb4a2);
        } else {
          vis.mat.color.setHex(0xffffff);
        }

        const showHp = u.hp < u.maxHp || u.kind === 'spiky_boss' || u.kind === 'tank';
        vis.hpBg.visible = showHp;
        vis.hpFill.visible = showHp;
        if (showHp) {
          const frac = Math.max(0.01, u.hp / u.maxHp);
          vis.hpBg.position.y = s + 0.25;
          vis.hpFill.position.y = s + 0.25;
          vis.hpFill.scale.x = frac;
          vis.hpFill.position.x = -(1 - frac) * 0.55;
          (vis.hpFill.material as THREE.MeshBasicMaterial).color.setHex(
            u.team === 'mushroom' ? 0x22c55e : 0xef4444
          );
        }

        this.updateTierBadge(
          vis,
          u.team === 'mushroom' ? u.major : 1,
          u.team === 'mushroom' ? u.stars : 0,
          showHp ? s + 0.54 : s + 0.2
        );
      }
    }

    for (const [id, vis] of this.combatVisuals) {
      if (!seenIds.has(id)) {
        vis.group.visible = false;
        if (vis.tierMesh) vis.tierMesh.visible = false;
        this.combatVisuals.delete(id);
        this.freeCombatVisuals.push(vis);
      }
    }

    if (!isPrep) {
      this.syncDyingUnits(world, pushShadow, visMinX, visMaxX);
      this.syncLootDrops(world, pushShadow, visMinX, visMaxX);
    } else {
      for (const dv of this.dyingVisuals) dv.group.visible = false;
      for (const lm of this.lootMeshes) lm.visible = false;
      for (const la of this.lootAuraMeshes) la.visible = false;
    }

    this.shadowInstanced.count = shadowIdx;
    this.shadowInstanced.instanceMatrix.needsUpdate = true;

    this.syncProjectiles(world, visMinX, visMaxX);
    this.syncStuckArrows(world, visMinX, visMaxX);
    this.syncEffects(world, visMinX, visMaxX);

    this.renderer.render(this.scene, this.camera);
  }

  private syncDyingUnits(
    world: BattleWorld,
    pushShadow: (x: number, z: number, scale: number) => void,
    visMinX: number,
    visMaxX: number
  ): void {
    let idx = 0;
    for (const d of world.dyingUnits) {
      if (d.x < visMinX || d.x > visMaxX) continue;
      if (!this.dyingVisuals[idx]) {
        const dv = this.createBillboardVisual(false);
        dv.mat.alphaTest = 0.04;
        this.dyingVisuals[idx] = dv;
      }
      const vis = this.dyingVisuals[idx++];
      vis.group.visible = true;

      const t = Math.min(1, d.age / Math.max(0.01, d.duration));
      const tipT = Math.min(1, t / 0.55);
      const tipEase = 1 - Math.pow(1 - tipT, 3);
      const opacity = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);
      const scaleFade = t < 0.55 ? 1 : 1 - ((t - 0.55) / 0.45) * 0.18;

      const s =
        d.kind === 'spiky_boss'
          ? 3.7
          : d.kind === 'tank'
          ? 2.7
          : d.kind === 'acid'
          ? 2.4
          : d.kind === 'knight'
          ? 2.45
          : 2.05;

      const x3 = toX3(d.x);
      const z3 = toZ3(d.y);
      vis.group.position.set(x3, Math.max(0.02, d.z * SCALE), z3);
      vis.plane.rotation.z = d.fallRollSign * 1.44 * tipEase;
      vis.plane.scale.set(s * scaleFade, s * scaleFade, 1);
      vis.mat.opacity = opacity;
      vis.mat.color.setHex(t < 0.18 ? 0xff9480 : 0xe2e8f0);

      const sk = resolveUnitSpriteKey(d.kind, d.major);
      if (vis.lastKey !== sk) {
        vis.mat.map = this.spriteTextures.get(sk) ?? null;
        vis.mat.needsUpdate = true;
        vis.lastKey = sk;
      }
      pushShadow(x3, z3, s * 0.5 * opacity);
    }
    for (let i = idx; i < this.dyingVisuals.length; i++) {
      this.dyingVisuals[i].group.visible = false;
    }
  }

  private syncLootDrops(
    world: BattleWorld,
    pushShadow: (x: number, z: number, scale: number) => void,
    visMinX: number,
    visMaxX: number
  ): void {
    let idx = 0;
    for (const drop of world.lootDrops) {
      if (drop.x < visMinX || drop.x > visMaxX) continue;
      if (!this.lootMeshes[idx]) {
        const m = new THREE.Mesh(
          this.lootGeo,
          new THREE.MeshBasicMaterial({
            transparent: true,
            alphaTest: 0.1,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        m.rotation.x = -0.32;
        this.scene.add(m);
        this.lootMeshes[idx] = m;

        const a = new THREE.Mesh(
          this.lootGeo,
          new THREE.MeshBasicMaterial({
            map: this.glowTex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        a.rotation.x = -0.32;
        this.scene.add(a);
        this.lootAuraMeshes[idx] = a;
      }

      const m = this.lootMeshes[idx];
      const a = this.lootAuraMeshes[idx];
      idx++;

      m.visible = true;
      a.visible = true;

      const x3 = toX3(drop.x);
      const z3 = toZ3(drop.y);
      const y3 = Math.max(0.32, drop.z * SCALE + 0.32);
      m.position.set(x3, y3, z3);
      a.position.set(x3, y3, z3 - 0.03);

      const mat = m.material as THREE.MeshBasicMaterial;
      const aMat = a.material as THREE.MeshBasicMaterial;
      const key = drop.kind === 'coin' ? 'loot_coin' : 'loot_spirit';
      const tex = this.spriteTextures.get(key) ?? null;
      if (mat.map !== tex) {
        mat.map = tex;
        mat.needsUpdate = true;
      }

      if (drop.kind === 'coin') {
        const spinX = 0.25 + 0.75 * Math.abs(Math.cos(drop.spinPhase));
        m.scale.set(0.85 * spinX, 0.85, 1);
        a.scale.setScalar(1.25 + Math.sin(drop.age * 8) * 0.12);
        aMat.color.setHex(0xfacc15);
        aMat.opacity = 0.38;
        pushShadow(x3, z3, 0.36 * Math.max(0.5, 1 - drop.z * 0.004));
      } else {
        const pulse = 0.95 + Math.sin(drop.spinPhase) * 0.12;
        m.scale.set(0.95 * pulse, 0.95 * pulse, 1);
        a.scale.setScalar(1.55 * pulse);
        aMat.color.setHex(0x38bdf8);
        aMat.opacity = 0.55;
      }
    }
    for (let i = idx; i < this.lootMeshes.length; i++) {
      this.lootMeshes[i].visible = false;
      this.lootAuraMeshes[i].visible = false;
    }
  }

  private updateTierBadge(
    vis: BillboardVisual,
    major: number,
    stars: number,
    yPos = 2.0
  ): void {
    const tex = this.getStarTexture(major, stars);
    if (!tex) {
      if (vis.tierMesh) vis.tierMesh.visible = false;
      return;
    }
    if (!vis.tierMesh) {
      const m = new THREE.Mesh(
        this.tierGeo,
        new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })
      );
      m.rotation.x = -0.32;
      vis.group.add(m);
      vis.tierMesh = m;
    }
    vis.tierMesh.visible = true;
    vis.tierMesh.position.set(0, yPos, 0.06);
    const mat = vis.tierMesh.material as THREE.MeshBasicMaterial;
    if (mat.map !== tex) {
      mat.map = tex;
      mat.needsUpdate = true;
    }
  }

  private syncProjectiles(world: BattleWorld, visMinX: number, visMaxX: number): void {
    let pIdx = 0;
    let aIdx = 0;
    let tIdx = 0;

    for (const p of world.projectiles) {
      if (p.x < visMinX || p.x > visMaxX) continue;
      if (p.kind === 'arrow') {
        if (!this.arrowMeshes[aIdx]) {
          const m = new THREE.Mesh(
            this.arrowGeo,
            new THREE.MeshBasicMaterial({
              map: this.spriteTextures.get('proj_arrow') ?? null,
              transparent: true,
              alphaTest: 0.1,
              depthWrite: false,
              side: THREE.DoubleSide,
            })
          );
          m.rotation.x = -0.32;
          this.scene.add(m);
          this.arrowMeshes[aIdx] = m;
        }
        const am = this.arrowMeshes[aIdx++];
        am.visible = true;
        am.position.set(toX3(p.x), p.z * SCALE, toZ3(p.y));
        const dx = p.x - p.prevX;
        const dy = p.y - p.prevY;
        const dz = p.z - p.prevZ;
        if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 0.001) {
          am.rotation.z = Math.atan2(dz - dy * 0.45, dx);
        } else {
          am.rotation.z = Math.atan2(-p.vy * 0.45, p.vx);
        }

        const trailStart = Math.max(0, p.trail.length - 4);
        for (let i = trailStart; i < p.trail.length - 1; i++) {
          const pt = p.trail[i];
          if (!this.trailMeshes[tIdx]) {
            const tm = new THREE.Mesh(
              this.trailGeo,
              new THREE.MeshBasicMaterial({
                map: this.glowTex,
                transparent: true,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
              })
            );
            tm.rotation.x = -0.32;
            this.scene.add(tm);
            this.trailMeshes[tIdx] = tm;
          }
          const tm = this.trailMeshes[tIdx++];
          const frac = (i - trailStart + 1) / Math.max(1, p.trail.length - trailStart);
          tm.visible = true;
          tm.position.set(toX3(pt.x), pt.z * SCALE, toZ3(pt.y));
          tm.scale.setScalar(0.18 + frac * 0.16);
          const tMat = tm.material as THREE.MeshBasicMaterial;
          tMat.color.setHex(0xfef9c3);
          tMat.opacity = frac * 0.28;
        }
        continue;
      }

      if (!this.projMeshes[pIdx]) {
        const m = new THREE.Mesh(
          this.projGeo,
          new THREE.MeshBasicMaterial({
            map: this.streakTex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        m.rotation.x = -0.32;
        this.scene.add(m);
        this.projMeshes[pIdx] = m;
      }
      const pm = this.projMeshes[pIdx++];
      pm.visible = true;
      pm.position.set(toX3(p.x), p.z * SCALE, toZ3(p.y));
      pm.rotation.z = Math.atan2(-p.vy, p.vx);
      pm.scale.set(2.6, 0.95, 1);
      const colorHex = p.kind === 'magic' ? 0xd8b4fe : 0xbef264;
      (pm.material as THREE.MeshBasicMaterial).color.setHex(colorHex);

      for (let i = 0; i < p.trail.length - 1; i++) {
        const pt = p.trail[i];
        if (!this.trailMeshes[tIdx]) {
          const tm = new THREE.Mesh(
            this.trailGeo,
            new THREE.MeshBasicMaterial({
              map: this.glowTex,
              transparent: true,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          tm.rotation.x = -0.32;
          this.scene.add(tm);
          this.trailMeshes[tIdx] = tm;
        }
        const tm = this.trailMeshes[tIdx++];
        const frac = (i + 1) / p.trail.length;
        tm.visible = true;
        tm.position.set(toX3(pt.x), pt.z * SCALE, toZ3(pt.y));
        tm.scale.setScalar(0.4 + frac * 0.7);
        const tMat = tm.material as THREE.MeshBasicMaterial;
        tMat.color.setHex(colorHex);
        tMat.opacity = frac * 0.55;
      }
    }

    for (let i = pIdx; i < this.projMeshes.length; i++) this.projMeshes[i].visible = false;
    for (let i = aIdx; i < this.arrowMeshes.length; i++) this.arrowMeshes[i].visible = false;
    for (let i = tIdx; i < this.trailMeshes.length; i++) this.trailMeshes[i].visible = false;
  }

  private syncStuckArrows(world: BattleWorld, visMinX: number, visMaxX: number): void {
    let idx = 0;
    for (const sa of world.stuckArrows) {
      if (sa.x < visMinX || sa.x > visMaxX) continue;
      if (!this.stuckArrowMeshes[idx]) {
        const m = new THREE.Mesh(
          this.arrowGeo,
          new THREE.MeshBasicMaterial({
            map: this.spriteTextures.get('proj_arrow') ?? null,
            transparent: true,
            alphaTest: 0.05,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        m.rotation.x = -0.32;
        this.scene.add(m);
        this.stuckArrowMeshes[idx] = m;
      }
      const sm = this.stuckArrowMeshes[idx++];
      sm.visible = true;
      sm.position.set(toX3(sa.x), sa.z * SCALE, toZ3(sa.y));
      sm.rotation.z = sa.pitchZ;
      (sm.material as THREE.MeshBasicMaterial).opacity = Math.max(0, sa.life / sa.maxLife);
    }
    for (let i = idx; i < this.stuckArrowMeshes.length; i++) {
      this.stuckArrowMeshes[i].visible = false;
    }
  }

  private syncEffects(world: BattleWorld, visMinX: number, visMaxX: number): void {
    let bIdx = 0;
    for (const b of world.impactBursts) {
      if (b.x < visMinX || b.x > visMaxX) continue;
      if (!this.burstMeshes[bIdx]) {
        const m = new THREE.Mesh(
          this.burstGeo,
          new THREE.MeshBasicMaterial({
            map: this.glowTex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        m.rotation.x = -0.32;
        this.scene.add(m);
        this.burstMeshes[bIdx] = m;
      }
      const bm = this.burstMeshes[bIdx++];
      const t = 1 - b.life / b.maxLife;
      bm.visible = true;
      bm.position.set(toX3(b.x), b.z * SCALE, toZ3(b.y));
      bm.scale.setScalar(b.radius * SCALE * (1.2 + t * 2.2));
      const bMat = bm.material as THREE.MeshBasicMaterial;
      bMat.opacity = Math.max(0, 1 - t);
      bMat.color.setHex(
        b.kind === 'magic' ? 0xc084fc : b.kind === 'acid' ? 0x84cc16 : 0xfef08a
      );
    }
    for (let i = bIdx; i < this.burstMeshes.length; i++) this.burstMeshes[i].visible = false;

    let aIdx = 0;
    for (const pool of world.acidPools) {
      if (pool.x < visMinX || pool.x > visMaxX) continue;
      if (!this.acidMeshes[aIdx]) {
        const m = new THREE.Mesh(
          this.acidGeo,
          new THREE.MeshBasicMaterial({ color: 0x84cc16, transparent: true })
        );
        this.scene.add(m);
        this.acidMeshes[aIdx] = m;
      }
      const am = this.acidMeshes[aIdx++];
      am.visible = true;
      am.position.set(toX3(pool.x), 0.04, toZ3(pool.y));
      am.scale.setScalar(pool.radius * SCALE);
      (am.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (pool.life / pool.maxLife) * 0.45);
    }
    for (let i = aIdx; i < this.acidMeshes.length; i++) this.acidMeshes[i].visible = false;
  }

  getPerfStats(): PerfStats {
    return {
      fps: Math.round(this.smoothFps),
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
    };
  }

  dispose(): void {
    this.unitPlaneGeo.dispose();
    this.auraGeo.dispose();
    this.hpGeo.dispose();
    this.tierGeo.dispose();
    this.projGeo.dispose();
    this.arrowGeo.dispose();
    this.lootGeo.dispose();
    this.trailGeo.dispose();
    this.burstGeo.dispose();
    this.acidGeo.dispose();
    this.slotGeo.dispose();
    this.shadowInstanced.geometry.dispose();
    (this.shadowInstanced.material as THREE.Material).dispose();

    this.glowTex.dispose();
    this.streakTex.dispose();
    this.shadowTex.dispose();
    for (const tex of this.spriteTextures.values()) tex.dispose();
    for (const tex of this.tierTextures.values()) tex.dispose();
    this.spriteTextures.clear();
    this.tierTextures.clear();

    const disposeVisual = (v: BillboardVisual) => {
      v.mat.dispose();
      (v.aura.material as THREE.Material).dispose();
      (v.hpBg.material as THREE.Material).dispose();
      (v.hpFill.material as THREE.Material).dispose();
      if (v.tierMesh) (v.tierMesh.material as THREE.Material).dispose();
    };
    for (const v of this.combatVisuals.values()) disposeVisual(v);
    for (const v of this.freeCombatVisuals) disposeVisual(v);
    for (const v of this.dyingVisuals) disposeVisual(v);
    for (const v of this.prepVisuals) disposeVisual(v);
    for (const v of this.defenderVisuals) disposeVisual(v);

    for (const m of this.projMeshes) (m.material as THREE.Material).dispose();
    for (const m of this.arrowMeshes) (m.material as THREE.Material).dispose();
    for (const m of this.stuckArrowMeshes) (m.material as THREE.Material).dispose();
    for (const m of this.lootMeshes) (m.material as THREE.Material).dispose();
    for (const m of this.lootAuraMeshes) (m.material as THREE.Material).dispose();
    for (const m of this.trailMeshes) (m.material as THREE.Material).dispose();
    for (const m of this.burstMeshes) (m.material as THREE.Material).dispose();
    for (const m of this.acidMeshes) (m.material as THREE.Material).dispose();
    for (const m of this.slotMeshes.values()) (m.material as THREE.Material).dispose();

    this.sunLight.shadow.map?.dispose();
    this.renderer.dispose();
  }
}
