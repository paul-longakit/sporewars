import * as THREE from 'three';
import { LEVELS } from './levels';

export interface ProjectedMapNode {
  level: number;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  visible: boolean;
  unlocked: boolean;
  cleared: boolean;
  isCurrent: boolean;
  hovered: boolean;
}

interface StageNodeCoord {
  level: number;
  x: number;
  z: number;
}

const STAGE_COORDS: StageNodeCoord[] = [
  { level: 1, x: -3.0, z: 10.5 },
  { level: 2, x: 3.0, z: 5.25 },
  { level: 3, x: -2.7, z: 0.0 },
  { level: 4, x: 2.9, z: -5.25 },
  { level: 5, x: 0.0, z: -10.5 },
];

const MIN_SCROLL_Z = -8.5;
const MAX_SCROLL_Z = 8.5;
const TILE = 3.2;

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
  m.compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
    new THREE.Vector3(sx, sy, sz)
  );
  return m;
}

export class CampaignMap3D {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;

  private readonly worldGroup = new THREE.Group();
  private readonly ringMeshes: THREE.Mesh[] = [];
  private readonly flagGroups: THREE.Object3D[] = [];
  private readonly towerGroups: THREE.Group[] = [];
  private readonly towerHitMeshes: THREE.Mesh[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly tmpNdc = new THREE.Vector2();
  private readonly tmpProj = new THREE.Vector3();

  private built = false;
  private scrollZ = 8.5;
  private targetScrollZ = 8.5;
  private animTime = 0;
  private hoveredLevel: number | null = null;
  private edgeScrollDir: -1 | 0 | 1 = 0;

  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x4f913f);
    this.scene.fog = new THREE.FogExp2(0x4f913f, 0.009);

    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.5, 220);

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x2e5b22, 1.35);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7e6, 1.25);
    sun.position.set(16, 36, 20);
    this.scene.add(sun);

    this.scene.add(this.worldGroup);
  }

  focusLevel(level: number): void {
    const node = STAGE_COORDS.find((s) => s.level === level) ?? STAGE_COORDS[0];
    this.targetScrollZ = Math.max(MIN_SCROLL_Z, Math.min(MAX_SCROLL_Z, node.z));
    this.scrollZ = this.targetScrollZ;
  }

  scrollByPixels(deltaY: number): void {
    // Swiping finger UP (negative deltaY) moves up the map toward Stage 5 (more negative Z)
    this.targetScrollZ = Math.max(
      MIN_SCROLL_Z,
      Math.min(MAX_SCROLL_Z, this.targetScrollZ - deltaY * 0.04)
    );
  }

  setHoveredLevel(level: number | null): void {
    this.hoveredLevel = level;
  }

  setEdgeScrollDir(dir: -1 | 0 | 1): void {
    this.edgeScrollDir = dir;
  }

  pickStageAt(clientX: number, clientY: number, rect: DOMRect): number | null {
    if (rect.width <= 0 || rect.height <= 0 || this.towerHitMeshes.length === 0) return null;
    this.tmpNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(this.tmpNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.towerHitMeshes, false);
    if (hits.length === 0) return null;
    const lvl = hits[0].object.userData?.stageLevel;
    return typeof lvl === 'number' ? lvl : null;
  }

  ensureBuilt(models: Map<string, THREE.Object3D>): void {
    if (this.built || models.size === 0) return;
    this.built = true;

    const addInstanced = (
      root: THREE.Object3D | undefined,
      matrices: THREE.Matrix4[]
    ) => {
      if (!root || matrices.length === 0) return;
      root.updateMatrixWorld(true);
      const tmp = new THREE.Matrix4();
      const pos = new THREE.Vector3();
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, matrices.length);
        inst.frustumCulled = true;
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
        if (Number.isFinite(minX)) {
          const cx = (minX + maxX) * 0.5;
          const cy = (minY + maxY) * 0.5;
          const cz = (minZ + maxZ) * 0.5;
          const r = Math.hypot(maxX - cx, maxY - cy, maxZ - cz) + TILE * 2;
          inst.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), r);
        }
        this.worldGroup.add(inst);
      });
    };

    // 1. Ground tiles
    const groundM: THREE.Matrix4[] = [];
    for (let ix = -7; ix <= 7; ix++) {
      for (let iz = -8; iz <= 8; iz++) {
        groundM.push(makeTransform(ix * TILE, 0, iz * TILE, 0, TILE, 1, TILE));
      }
    }
    addInstanced(models.get('ground'), groundM);

    // 2. Sculpted flanking hills
    const hillM: THREE.Matrix4[] = [];
    for (let iz = -7; iz <= 7; iz += 2) {
      const z = iz * TILE;
      hillM.push(makeTransform(-10.5, 0.01, z, (iz & 3) * (Math.PI / 2), TILE * 1.15, TILE * 1.1, TILE * 1.15));
      hillM.push(makeTransform(10.5, 0.01, z + 1.4, ((iz + 1) & 3) * (Math.PI / 2), TILE * 1.15, TILE * 1.1, TILE * 1.15));
      hillM.push(makeTransform(-15.5, 0.01, z, 0, TILE * 1.4, TILE * 1.35, TILE * 1.4));
      hillM.push(makeTransform(15.5, 0.01, z, Math.PI / 2, TILE * 1.4, TILE * 1.35, TILE * 1.4));
    }
    addInstanced(models.get('ground-hills'), hillM);

    // 3. Winding Candy-Crush-style dirt road from Stage 1 (bottom) to Stage 5 (top)
    const curve = new THREE.CatmullRomCurve3(
      STAGE_COORDS.map((n) => new THREE.Vector3(n.x, 0.06, n.z))
    );
    const roadSamples = curve.getPoints(54);
    const roadMat = new THREE.MeshLambertMaterial({ color: 0xc8a36c });
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0xe2c799 });
    const roadGeo = new THREE.CylinderGeometry(1.45, 1.55, 0.08, 12);
    const pebbleGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.1, 8);

    const roadInst = new THREE.InstancedMesh(roadGeo, roadMat, roadSamples.length);
    const pebbleInst = new THREE.InstancedMesh(pebbleGeo, stoneMat, Math.ceil(roadSamples.length / 2));
    let pIdx = 0;
    for (let i = 0; i < roadSamples.length; i++) {
      const pt = roadSamples[i];
      roadInst.setMatrixAt(i, makeTransform(pt.x, 0.04, pt.z, 0, 1));
      if (i % 2 === 0 && pIdx < pebbleInst.count) {
        pebbleInst.setMatrixAt(pIdx++, makeTransform(pt.x, 0.06, pt.z, i * 0.5, 1));
      }
    }
    roadInst.instanceMatrix.needsUpdate = true;
    pebbleInst.instanceMatrix.needsUpdate = true;
    this.worldGroup.add(roadInst);
    this.worldGroup.add(pebbleInst);

    // 4. Decorative trees & rocks flanking the winding path
    const treeLargeM: THREE.Matrix4[] = [];
    const treeSmallM: THREE.Matrix4[] = [];
    const rockM: THREE.Matrix4[] = [];

    for (let z = -18; z <= 18; z += 3.6) {
      for (const side of [-1, 1]) {
        const baseX = side * (7.2 + ((Math.abs(Math.round(z)) * 3) % 4) * 1.3);
        const jz = z + (((Math.abs(Math.round(z)) + (side > 0 ? 2 : 0)) % 3) - 1) * 0.9;
        const sc = TILE * (0.95 + (Math.abs(Math.round(z)) % 3) * 0.18);
        const yaw = (Math.abs(Math.round(z)) % 6) * 1.05;
        if ((Math.round(z) + side) % 2 === 0) {
          treeLargeM.push(makeTransform(baseX, 0, jz, yaw, sc));
        } else {
          treeSmallM.push(makeTransform(baseX, 0, jz, yaw, sc));
        }
        if (Math.abs(Math.round(z)) % 7 === 0) {
          rockM.push(makeTransform(side * 7.6, 0, jz + 0.8, yaw, TILE * 0.72));
        }
      }
    }
    addInstanced(models.get('tree-large'), treeLargeM);
    addInstanced(models.get('tree-small'), treeSmallM);
    addInstanced(models.get('rocks-large'), rockM);

    // 5. Stage 1–5 3D Landmarks & Glowing Rings
    const tBase = models.get('tower-square-base');
    const tTop = models.get('tower-square-top');
    const pennant = models.get('flag-pennant');

    const padGeo = new THREE.CylinderGeometry(2.05, 2.25, 0.35, 20);
    const padMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const ringGeo = new THREE.RingGeometry(2.15, 2.65, 28);
    ringGeo.rotateX(-Math.PI / 2);

    const hitGeo = new THREE.CylinderGeometry(2.35, 2.55, 5.4, 12);
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    for (const coord of STAGE_COORDS) {
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(coord.x, 0.18, coord.z);
      this.worldGroup.add(pad);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(coord.x, 0.12, coord.z);
      this.worldGroup.add(ring);
      this.ringMeshes.push(ring);

      const towerGroup = new THREE.Group();
      towerGroup.position.set(coord.x, 0, coord.z);
      this.worldGroup.add(towerGroup);
      this.towerGroups.push(towerGroup);

      // Boss Stage 5 gets a dramatic rook keep; Stages 1–4 get a miniature rook outpost
      const towerScale = coord.level === 5 ? TILE * 0.95 : TILE * 0.58;
      if (tBase) {
        const baseClone = tBase.clone(true);
        baseClone.position.set(0, 0.32, 0);
        baseClone.scale.setScalar(towerScale);
        towerGroup.add(baseClone);
      }
      if (tTop) {
        const topClone = tTop.clone(true);
        topClone.position.set(0, 0.32 + towerScale, 0);
        topClone.scale.setScalar(towerScale);
        towerGroup.add(topClone);
      }
      if (pennant) {
        const flagClone = pennant.clone(true);
        flagClone.position.set(0, 0.32 + towerScale * 1.32, 0);
        flagClone.scale.setScalar(towerScale * 0.65);
        towerGroup.add(flagClone);
        this.flagGroups.push(flagClone);
      }

      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.set(coord.x, 2.4, coord.z);
      hitMesh.userData.stageLevel = coord.level;
      this.worldGroup.add(hitMesh);
      this.towerHitMeshes.push(hitMesh);
    }
  }

  update(dt: number, highestLevelCleared: number, currentLevel: number): void {
    const clampedDt = Math.min(dt, 0.05);
    this.animTime += clampedDt;
    if (this.edgeScrollDir !== 0) {
      this.targetScrollZ = Math.max(
        MIN_SCROLL_Z,
        Math.min(MAX_SCROLL_Z, this.targetScrollZ + this.edgeScrollDir * 14 * clampedDt)
      );
    }
    this.scrollZ += (this.targetScrollZ - this.scrollZ) * Math.min(1, clampedDt * 10);

    // 2.5D angled camera sliding vertically up/down the compact trail
    this.camera.position.set(0, 17.5, this.scrollZ + 15.5);
    this.camera.lookAt(0, 0.7, this.scrollZ - 1.5);
    this.camera.updateMatrixWorld();

    for (let i = 0; i < STAGE_COORDS.length; i++) {
      const lvl = STAGE_COORDS[i].level;
      const unlocked = lvl <= highestLevelCleared + 1;
      const cleared = lvl <= highestLevelCleared;
      const isCurrent = lvl === currentLevel;
      const isHovered = this.hoveredLevel === lvl && unlocked;

      const tGroup = this.towerGroups[i];
      if (tGroup) {
        const targetScale = isHovered ? 1.1 : 1.0;
        const nextScale = tGroup.scale.x + (targetScale - tGroup.scale.x) * Math.min(1, clampedDt * 14);
        tGroup.scale.setScalar(nextScale);
      }

      const ring = this.ringMeshes[i];
      if (ring) {
        const mat = ring.material as THREE.MeshBasicMaterial;
        if (!unlocked) {
          mat.color.setHex(0x475569);
          mat.opacity = 0.4;
          ring.scale.setScalar(0.95);
        } else if (isHovered) {
          mat.color.setHex(0xfef08a);
          ring.scale.setScalar(1.16);
          mat.opacity = 1.0;
        } else if (isCurrent) {
          mat.color.setHex(0xfde047);
          const pulse = 1 + Math.sin(this.animTime * 4.5) * 0.1;
          ring.scale.setScalar(pulse);
          mat.opacity = 0.95;
        } else if (cleared) {
          mat.color.setHex(0x4ade80);
          mat.opacity = 0.85;
          ring.scale.setScalar(1.0);
        } else {
          mat.color.setHex(0x38bdf8);
          mat.opacity = 0.8;
          ring.scale.setScalar(1.0);
        }
      }

      const flag = this.flagGroups[i];
      if (flag) {
        flag.rotation.y = Math.sin(this.animTime * 2.5 + i) * 0.25;
      }
    }
  }

  getProjectedNodes(
    width: number,
    height: number,
    highestLevelCleared: number,
    currentLevel: number
  ): ProjectedMapNode[] {
    const results: ProjectedMapNode[] = [];
    for (const coord of STAGE_COORDS) {
      const def = LEVELS[coord.level - 1];
      this.tmpProj.set(coord.x, coord.level === 5 ? 3.8 : 2.6, coord.z);
      this.tmpProj.project(this.camera);

      const x = (this.tmpProj.x * 0.5 + 0.5) * width;
      const y = (-this.tmpProj.y * 0.5 + 0.5) * height;
      const visible =
        this.tmpProj.z <= 1 &&
        x >= -120 &&
        x <= width + 120 &&
        y >= -90 &&
        y <= height + 90;

      results.push({
        level: coord.level,
        name: def?.name ?? `Stage ${coord.level}`,
        subtitle: def?.subtitle ?? '',
        x,
        y,
        visible,
        unlocked: coord.level <= highestLevelCleared + 1,
        cleared: coord.level <= highestLevelCleared,
        isCurrent: coord.level === currentLevel,
        hovered: this.hoveredLevel === coord.level,
      });
    }
    return results;
  }
}
