import * as T from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MonolithEngine } from './monolithEngine';

// 24 vertices: all permutations of (0, ±1, ±2). Coplanar triangles share a face normal.
export function truncatedOctahedron() {
  const points: T.Vector3[] = [];
  for (const a of [-1, 1])
    for (const b of [-2, 2])
      for (const [x, y, z] of [
        [0, a, b],
        [a, b, 0],
        [b, 0, a],
        [0, b, a],
        [b, a, 0],
        [a, 0, b],
      ])
        points.push(new T.Vector3(x, y, z).normalize());
  return new ConvexGeometry(points);
}

function toFlatGeometry(source: T.BufferGeometry): T.BufferGeometry {
  const flat = source.index ? source.toNonIndexed() : source.clone();
  flat.computeVertexNormals();
  return flat;
}

function createInvertedHullGeometry(source: T.BufferGeometry, thickness: number): T.BufferGeometry {
  const hull = source.clone();
  const posAttr = hull.getAttribute('position') as T.BufferAttribute;
  const normAttr = hull.getAttribute('normal') as T.BufferAttribute;

  const accum = new Map<string, T.Vector3>();
  const keyFor = (i: number) =>
    `${Math.round(posAttr.getX(i) * 1000)}_${Math.round(posAttr.getY(i) * 1000)}_${Math.round(posAttr.getZ(i) * 1000)}`;

  for (let i = 0; i < posAttr.count; i++) {
    const key = keyFor(i);
    let sum = accum.get(key);
    if (!sum) {
      sum = new T.Vector3();
      accum.set(key, sum);
    }
    sum.x += normAttr.getX(i);
    sum.y += normAttr.getY(i);
    sum.z += normAttr.getZ(i);
  }

  accum.forEach((v) => {
    if (v.lengthSq() > 0.000001) v.normalize();
    else v.set(0, 1, 0);
  });

  for (let i = 0; i < posAttr.count; i++) {
    const avg = accum.get(keyFor(i))!;
    posAttr.setXYZ(
      i,
      posAttr.getX(i) + avg.x * thickness,
      posAttr.getY(i) + avg.y * thickness,
      posAttr.getZ(i) + avg.z * thickness
    );
  }
  posAttr.needsUpdate = true;
  return hull;
}

function createToonGradientTexture(): T.DataTexture {
  const bands = new Uint8Array([74, 166, 255]);
  const tex = new T.DataTexture(bands, 3, 1, T.RedFormat);
  tex.unpackAlignment = 1;
  tex.minFilter = T.NearestFilter;
  tex.magFilter = T.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createMiniCrystalGeometry(): T.BufferGeometry {
  const prow = new T.ConeGeometry(0.46, 1.38, 4);
  prow.rotateX(Math.PI / 2);
  prow.translate(0, 0, 0.34);

  const tail = new T.ConeGeometry(0.46, 0.62, 4);
  tail.rotateX(-Math.PI / 2);
  tail.translate(0, 0, -0.66);

  const flatProw = toFlatGeometry(prow);
  const flatTail = toFlatGeometry(tail);
  prow.dispose();
  tail.dispose();

  const merged = mergeGeometries([flatProw, flatTail]);
  flatProw.dispose();
  flatTail.dispose();
  merged.computeVertexNormals();
  return merged;
}

function focusEdges(hull: T.BufferGeometry) {
  const edges = new T.EdgesGeometry(hull, 12);
  const position = edges.getAttribute('position');
  const start = new T.Vector3(),
    end = new T.Vector3(),
    dir = new T.Vector3();
  const up = new T.Vector3(0, 1, 0);
  const rotation = new T.Quaternion(),
    matrix = new T.Matrix4();
  const rods: T.BufferGeometry[] = [];
  for (let i = 0; i < position.count; i += 2) {
    start.fromBufferAttribute(position, i);
    end.fromBufferAttribute(position, i + 1);
    dir.subVectors(end, start);
    const rod = new T.CylinderGeometry(0.021, 0.021, dir.length(), 4);
    rotation.setFromUnitVectors(up, dir.normalize());
    matrix.makeRotationFromQuaternion(rotation);
    matrix.setPosition(start.lerp(end, 0.5));
    rods.push(rod.applyMatrix4(matrix));
  }
  const combined = mergeGeometries(rods);
  for (const rod of rods) rod.dispose();
  edges.dispose();
  return combined;
}

function attachPolyAssemblyAttributes(
  bodyGeo: T.BufferGeometry,
  inkGeo: T.BufferGeometry
): void {
  const posAttr = bodyGeo.getAttribute('position') as T.BufferAttribute;
  const normAttr = bodyGeo.getAttribute('normal') as T.BufferAttribute;
  const count = posAttr.count;

  interface FaceBucket {
    nx: number;
    ny: number;
    nz: number;
    cx: number;
    cy: number;
    cz: number;
    vertIndices: number[];
    isSquare: boolean;
  }

  const buckets = new Map<string, FaceBucket>();
  for (let i = 0; i < count; i += 3) {
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);
    const key = `${Math.round(nx * 100)}_${Math.round(ny * 100)}_${Math.round(nz * 100)}`;
    let b = buckets.get(key);
    if (!b) {
      b = { nx, ny, nz, cx: 0, cy: 0, cz: 0, vertIndices: [], isSquare: false };
      buckets.set(key, b);
    }
    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      b.vertIndices.push(idx);
      b.cx += posAttr.getX(idx);
      b.cy += posAttr.getY(idx);
      b.cz += posAttr.getZ(idx);
    }
  }

  const faceList = Array.from(buckets.values());
  for (const f of faceList) {
    const n = f.vertIndices.length || 1;
    f.cx /= n;
    f.cy /= n;
    f.cz /= n;
    // Truncated octahedron: square faces have 2 triangles (6 verts), hexagons have 4 triangles (12 verts)
    f.isSquare = f.vertIndices.length <= 6;
  }
  // Order squares first (0.08..0.34), then hexagonal facets (0.36..0.66) spiralling around Y
  faceList.sort((a, b) => {
    if (a.isSquare !== b.isSquare) return a.isSquare ? -1 : 1;
    return Math.atan2(a.nz, a.nx) + a.ny * 0.5 - (Math.atan2(b.nz, b.nx) + b.ny * 0.5);
  });

  const faceCenterArr = new Float32Array(count * 3);
  const faceNormalArr = new Float32Array(count * 3);
  const faceOrderArr = new Float32Array(count);

  const totalFaces = Math.max(1, faceList.length);
  for (let fi = 0; fi < faceList.length; fi++) {
    const f = faceList[fi];
    const order = 0.08 + (fi / Math.max(1, totalFaces - 1)) * 0.58;
    for (const vi of f.vertIndices) {
      faceCenterArr[vi * 3] = f.cx;
      faceCenterArr[vi * 3 + 1] = f.cy;
      faceCenterArr[vi * 3 + 2] = f.cz;
      faceNormalArr[vi * 3] = f.nx;
      faceNormalArr[vi * 3 + 1] = f.ny;
      faceNormalArr[vi * 3 + 2] = f.nz;
      faceOrderArr[vi] = order;
    }
  }

  for (const geo of [bodyGeo, inkGeo]) {
    geo.setAttribute('aFaceCenter', new T.BufferAttribute(faceCenterArr.slice(), 3));
    geo.setAttribute('aFaceNormal', new T.BufferAttribute(faceNormalArr.slice(), 3));
    geo.setAttribute('aFaceOrder', new T.BufferAttribute(faceOrderArr.slice(), 1));
    geo.setAttribute('aFormation', new T.InstancedBufferAttribute(new Float32Array(96), 1));
  }
}

function applyPolyAssemblyShader(mat: T.Material, cacheKey: string): void {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aFormation;
        attribute vec3 aFaceCenter;
        attribute vec3 aFaceNormal;
        attribute float aFaceOrder;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        if (aFormation < 0.999) {
          float span = 0.28;
          float localT = clamp((aFormation - aFaceOrder) / span, 0.0, 1.0);
          float ease = localT * localT * (3.0 - 2.0 * localT);
          float visScale = localT <= 0.001 ? 0.0 : (0.14 + 0.86 * ease);
          vec3 rel = transformed - aFaceCenter;
          float unfold = (1.0 - ease) * 1.1 * visScale;
          vec3 nDir = length(aFaceNormal) > 0.0001 ? normalize(aFaceNormal) : vec3(0.0, 1.0, 0.0);
          vec3 pushOut = nDir * ((1.0 - ease) * 1.38);
          transformed = aFaceCenter + pushOut + rel * visScale + cross(nDir, rel) * unfold * 0.42;
        }`
      );
  };
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = Math.max(0, Math.min(1, t));
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

function batch(geometry: T.BufferGeometry, material: T.Material, maxCount = 96) {
  const mesh = new T.InstancedMesh(geometry, material, maxCount);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

const SANDEVISTAN_VERTS_4D: readonly [number, number, number, number][] = Array.from(
  { length: 16 },
  (_, i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]
);

const SANDEVISTAN_EDGES: readonly [number, number][] = (() => {
  const edges: [number, number][] = [];
  for (let a = 0; a < 16; a++) {
    for (let bit = 0; bit < 4; bit++) {
      const b = a ^ (1 << bit);
      if (a < b) edges.push([a, b]);
    }
  }
  return edges;
})();

const SANDEVISTAN_PALETTE = [
  0x00f5d4, // electric cyan
  0x22ff88, // cyber lime
  0xfacc15, // hyper gold
  0xff2e93, // neon magenta
  0xa855f7, // ultraviolet
  0x38bdf8, // ice cyan
  0xff5e36, // acid vermilion
  0xe879f9, // orchid prism
];

const MAX_SANDEVISTAN_GHOSTS = 8;
const MAX_TRAIL_SHOTS = 96;
const MAX_TRAIL_PTS = 8;
const MAX_TRAIL_VERTS = MAX_TRAIL_SHOTS * MAX_TRAIL_PTS * 2;
const MAX_TRAIL_INDICES = MAX_TRAIL_SHOTS * (MAX_TRAIL_PTS - 1) * 6;

interface TrailSample {
  x: number;
  y: number;
  z: number;
  t: number;
}

interface ShotTrailState {
  pts: TrailSample[];
  lastT: number;
}

function createFocusTrailMaterial(): T.ShaderMaterial {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      attribute vec3 aColor;
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        vColor = aColor;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        float across = abs(vUv.x - 0.5) * 2.0;
        float bodyMask = 1.0 - smoothstep(0.38, 1.0, across);
        float coreMask = 1.0 - smoothstep(0.0, 0.34, across);
        float alongFade = pow(max(0.0, 1.0 - vUv.y), 1.55) * smoothstep(0.0, 0.12, vUv.y);
        vec3 col = mix(vColor, vec3(0.96, 0.98, 1.0), coreMask * 0.44);
        float alpha = clamp(bodyMask * alongFade * 0.34, 0.0, 0.34);
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createFocusTrailMesh(): T.Mesh {
  const geo = new T.BufferGeometry();
  const posAttr = new T.BufferAttribute(new Float32Array(MAX_TRAIL_VERTS * 3), 3);
  posAttr.setUsage(T.DynamicDrawUsage);
  const uvAttr = new T.BufferAttribute(new Float32Array(MAX_TRAIL_VERTS * 2), 2);
  uvAttr.setUsage(T.DynamicDrawUsage);
  const colAttr = new T.BufferAttribute(new Float32Array(MAX_TRAIL_VERTS * 3), 3);
  colAttr.setUsage(T.DynamicDrawUsage);
  const idxAttr = new T.BufferAttribute(new Uint16Array(MAX_TRAIL_INDICES), 1);
  idxAttr.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', uvAttr);
  geo.setAttribute('aColor', colAttr);
  geo.setIndex(idxAttr);
  geo.setDrawRange(0, 0);

  const mesh = new T.Mesh(geo, createFocusTrailMaterial());
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 9;
  return mesh;
}

interface SandevistanPose {
  x: number;
  z: number;
  tRot: number;
  heading: number;
  scale: number;
  tier: number;
  stamp: number;
}

export class FocusVisuals {
  private toonGradient = createToonGradientTexture();
  private bodyGeo = toFlatGeometry(truncatedOctahedron());
  private inkGeo = createInvertedHullGeometry(this.bodyGeo, 0.085);
  private miniGeo = createMiniCrystalGeometry();
  private body = batch(
    this.bodyGeo,
    new T.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.toonGradient,
    })
  );
  private ink = batch(
    this.inkGeo,
    new T.MeshBasicMaterial({ color: 0x0e0e10, side: T.BackSide })
  );
  private edges = batch(
    focusEdges(this.bodyGeo),
    new T.MeshBasicMaterial({ color: 0xffffff })
  );
  private focusSeed = batch(
    toFlatGeometry(new T.OctahedronGeometry(0.28, 0)),
    new T.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.toonGradient,
    })
  );
  private trailMesh = createFocusTrailMesh();
  private trailMap = new WeakMap<object, ShotTrailState>();
  private mini = batch(
    this.miniGeo,
    new T.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.toonGradient,
    })
  );
  private miniInk = batch(
    createInvertedHullGeometry(this.miniGeo, 0.105),
    new T.MeshBasicMaterial({ color: 0x0e0e10, side: T.BackSide })
  );
  private marker = new T.Mesh(
    new T.TorusGeometry(1, 0.105, 6, 36),
    new T.MeshBasicMaterial({
      color: 0xff1739,
      depthTest: false,
      transparent: true,
      depthWrite: false,
    })
  );
  // Sandevistan 4D Tesseract spectral afterimages (8 ghosts x 32 edges = 256 instances)
  private ghosts = batch(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      toneMapped: false,
      blending: T.AdditiveBlending,
    }),
    MAX_SANDEVISTAN_GHOSTS * 32
  );
  private ghostCores = batch(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      toneMapped: false,
    }),
    MAX_SANDEVISTAN_GHOSTS * 32
  );
  private sandevistanTrail: SandevistanPose[] = Array.from(
    { length: MAX_SANDEVISTAN_GHOSTS },
    () => ({ x: 0, z: 0, tRot: 0, heading: 0, scale: 1, tier: 1, stamp: -99 })
  );
  private trailWriteIdx = 0;
  private lastSampleStamp = -99;
  private sandevistanTailSec = 0;
  private ghostProjected: T.Vector3[] = Array.from({ length: 16 }, () => new T.Vector3());
  private posVec = new T.Vector3();
  private dirVec = new T.Vector3();
  private scaleVec = new T.Vector3();
  private upVec = new T.Vector3(0, 1, 0);
  private quat = new T.Quaternion();
  private mat4 = new T.Matrix4();
  private dummy = new T.Object3D();
  private color = new T.Color();
  private ghostColor = new T.Color();
  private white = new T.Color(0xf8fafc);
  private meshes = [
    this.body,
    this.mini,
    this.miniInk,
    this.ink,
    this.edges,
    this.focusSeed,
    this.trailMesh,
    this.marker,
    this.ghosts,
    this.ghostCores,
  ];

  constructor(scene: T.Scene) {
    attachPolyAssemblyAttributes(this.bodyGeo, this.inkGeo);
    applyPolyAssemblyShader(this.body.material as T.Material, 'focus_poly_assemble_toon_v2');
    applyPolyAssemblyShader(this.ink.material as T.Material, 'focus_poly_assemble_ink_v2');

    this.body.setColorAt(0, new T.Color(0xa78bfa));
    this.mini.setColorAt(0, new T.Color(0xfbbf24));
    this.edges.setColorAt(0, new T.Color(0x0e0e10));
    this.focusSeed.setColorAt(0, new T.Color(0x38bdf8));
    this.ghosts.setColorAt(0, new T.Color(0xffffff));
    this.ghostCores.setColorAt(0, new T.Color(0xffffff));

    this.marker.visible = false;
    this.marker.renderOrder = 80;
    this.ghosts.renderOrder = 10;
    this.ghostCores.renderOrder = 11;
    scene.add(...this.meshes);
  }

  hide() {
    for (const m of this.meshes) m.visible = false;
    this.trailMap = new WeakMap<object, ShotTrailState>();
    this.sandevistanTailSec = 0;
    this.lastSampleStamp = -99;
    for (const p of this.sandevistanTrail) p.stamp = -99;
  }

  update(e: MonolithEngine, tesseractPhase = e.elapsedSec, smoothHeading = e.playerHeading) {
    const d = this.dummy;
    const now = e.elapsedSec;
    this.body.count =
      this.ink.count =
      this.mini.count =
      this.miniInk.count =
      this.edges.count =
      this.focusSeed.count =
      this.ghosts.count =
      this.ghostCores.count =
        0;

    const bodyForm = this.bodyGeo.getAttribute('aFormation') as T.InstancedBufferAttribute;
    const inkForm = this.inkGeo.getAttribute('aFormation') as T.InstancedBufferAttribute;

    const trailGeo = this.trailMesh.geometry;
    const trailPos = trailGeo.getAttribute('position') as T.BufferAttribute;
    const trailUv = trailGeo.getAttribute('uv') as T.BufferAttribute;
    const trailCol = trailGeo.getAttribute('aColor') as T.BufferAttribute;
    const trailIdx = trailGeo.getIndex()!;
    const posArr = trailPos.array as Float32Array;
    const uvArr = trailUv.array as Float32Array;
    const colArr = trailCol.array as Float32Array;
    const idxArr = trailIdx.array as Uint16Array;
    let trailVertCount = 0;
    let trailIdxCount = 0;
    let trailShotCount = 0;

    const appendTrail = (
      shot: object,
      px: number,
      py: number,
      pz: number,
      halfWidth: number,
      hex: number
    ) => {
      if (trailShotCount >= MAX_TRAIL_SHOTS) return;
      let st = this.trailMap.get(shot);
      if (!st || now < st.lastT) {
        st = { pts: [{ x: px, y: py, z: pz, t: now }], lastT: now };
        this.trailMap.set(shot, st);
        return;
      }
      st.lastT = now;
      const pts = st.pts;
      if (pts.length === 0) {
        pts.push({ x: px, y: py, z: pz, t: now });
        return;
      }
      const head = pts[0];
      const stepDistSq = (px - head.x) ** 2 + (pz - head.z) ** 2;
      if (stepDistSq >= 0.0625) {
        pts.unshift({ x: px, y: py, z: pz, t: now });
        if (pts.length > MAX_TRAIL_PTS - 1) pts.length = MAX_TRAIL_PTS - 1;
      }
      while (pts.length > 1 && now - pts[pts.length - 1].t > 0.19) {
        pts.pop();
      }
      const nAnchors = pts.length;
      if (nAnchors === 0) return;

      // Build polyline starting from live head (px, py, pz) through trailing anchors
      const totalPts = Math.min(MAX_TRAIL_PTS, 1 + nAnchors);
      const firstDist = Math.hypot(px - pts[0].x, pz - pts[0].z);
      const startFromLive = firstDist > 0.025;
      const count = startFromLive ? totalPts : nAnchors;
      if (count < 2) return;
      if (trailVertCount + count * 2 > MAX_TRAIL_VERTS || trailIdxCount + (count - 1) * 6 > MAX_TRAIL_INDICES) {
        return;
      }

      this.color.setHex(hex);
      const cr = this.color.r;
      const cg = this.color.g;
      const cb = this.color.b;

      const getPt = (k: number): { x: number; y: number; z: number } => {
        if (!startFromLive) return pts[k];
        if (k === 0) return { x: px, y: py, z: pz };
        return pts[k - 1];
      };

      let totalLen = 0;
      const cumLens = [0];
      let prev = getPt(0);
      for (let k = 1; k < count; k++) {
        const cur = getPt(k);
        totalLen += Math.hypot(cur.x - prev.x, cur.z - prev.z);
        cumLens.push(totalLen);
        prev = cur;
      }
      if (totalLen < 0.08) return;

      const baseVert = trailVertCount;
      for (let k = 0; k < count; k++) {
        const cur = getPt(k);
        const pBefore = k > 0 ? getPt(k - 1) : cur;
        const pAfter = k < count - 1 ? getPt(k + 1) : cur;
        let tx = pAfter.x - pBefore.x;
        let tz = pAfter.z - pBefore.z;
        const tLen = Math.hypot(tx, tz) || 1;
        tx /= tLen;
        tz /= tLen;
        const nx = -tz;
        const nz = tx;

        const u = cumLens[k] / totalLen;
        const hw = halfWidth * Math.pow(Math.max(0, 1 - u), 0.85);
        const vi0 = (baseVert + k * 2) * 3;
        const vi1 = vi0 + 3;
        posArr[vi0] = cur.x + nx * hw;
        posArr[vi0 + 1] = cur.y;
        posArr[vi0 + 2] = cur.z + nz * hw;
        posArr[vi1] = cur.x - nx * hw;
        posArr[vi1 + 1] = cur.y;
        posArr[vi1 + 2] = cur.z - nz * hw;

        const ui0 = (baseVert + k * 2) * 2;
        uvArr[ui0] = 0;
        uvArr[ui0 + 1] = u;
        uvArr[ui0 + 2] = 1;
        uvArr[ui0 + 3] = u;

        colArr[vi0] = cr;
        colArr[vi0 + 1] = cg;
        colArr[vi0 + 2] = cb;
        colArr[vi1] = cr;
        colArr[vi1 + 1] = cg;
        colArr[vi1 + 2] = cb;
      }

      for (let k = 0; k < count - 1; k++) {
        const v0 = baseVert + k * 2;
        const v1 = v0 + 1;
        const v2 = v0 + 2;
        const v3 = v0 + 3;
        idxArr[trailIdxCount++] = v0;
        idxArr[trailIdxCount++] = v1;
        idxArr[trailIdxCount++] = v2;
        idxArr[trailIdxCount++] = v1;
        idxArr[trailIdxCount++] = v3;
        idxArr[trailIdxCount++] = v2;
      }
      trailVertCount += count * 2;
      trailShotCount++;
    };

    for (let sIdx = 0; sIdx < e.focus.shots.length; sIdx++) {
      const p = e.focus.shots[sIdx];
      if (p.mini) {
        if (this.mini.count >= 96) continue;
        const areaMult = p.areaScale ?? 1;
        const mSize = 0.276 * 0.67 * areaMult;
        d.position.set(p.x, 1.12, p.z);
        d.rotation.order = 'YXZ';
        d.rotation.set(0, Math.PI / 2 - p.angle, p.age * 15 + sIdx);
        d.scale.setScalar(mSize);
        d.updateMatrix();
        const miniHue = sIdx % 3 === 0 ? 0xfbbf24 : sIdx % 3 === 1 ? 0x38bdf8 : 0xc084fc;
        this.mini.setColorAt(this.mini.count, this.color.setHex(miniHue));
        this.mini.setMatrixAt(this.mini.count++, d.matrix);
        this.miniInk.setMatrixAt(this.miniInk.count++, d.matrix);
        appendTrail(p, p.x, 1.12, p.z, 0.12 * 0.67 * areaMult, miniHue);
        continue;
      }

      if (this.body.count >= 96) continue;
      const assembling = p.age < 1;
      const formation = assembling ? T.MathUtils.clamp(p.age, 0, 1) : 1;
      const emerge = assembling ? easeOutBack(T.MathUtils.clamp(p.age / 0.22, 0, 1)) : 1;
      const areaMult = p.areaScale ?? 1;
      const size = 0.5175 * 0.67 * areaMult;
      if (emerge <= 0.001) continue;

      const yPos = assembling
        ? 0.92 + 0.24 * T.MathUtils.smoothstep(p.age, 0.05, 0.95)
        : 1.16;
      const zigTilt = assembling ? 0 : (p.zigAngle ?? 0) * 0.42;
      d.position.set(p.x, yPos, p.z);
      d.rotation.order = 'YXZ';
      if (assembling) {
        const spinBuild = p.age * 3.8 + Math.floor(p.age * 12) * 0.09;
        d.rotation.set(spinBuild * 0.48, p.angle + spinBuild, 0.42);
      } else {
        d.rotation.set(p.age * 5.2 + zigTilt, p.angle + p.age * 5.8, 0.42 + zigTilt);
      }
      d.scale.setScalar(size);
      d.updateMatrix();

      const bodyHex =
        p.ult === 'focus_ult_chronostasis'
          ? 0x38bdf8
          : p.ult === 'focus_ult_singularity'
            ? 0xe879f9
            : p.ult
              ? 0xa3e635
              : 0xa78bfa;
      const lockFrac = T.MathUtils.clamp((p.age - 0.82) / 0.18, 0, 1);
      const launchFlash = assembling ? lockFrac * 0.52 : Math.max(0, 1 - (p.age - 1) / 0.16) * 0.72;
      const bIdx = this.body.count;
      bodyForm.setX(bIdx, formation);
      inkForm.setX(bIdx, formation);
      this.body.setColorAt(bIdx, this.color.setHex(bodyHex).lerp(this.white, launchFlash));
      this.body.setMatrixAt(this.body.count++, d.matrix);
      this.ink.setMatrixAt(this.ink.count++, d.matrix);

      // 1-second Focus blueprint wireframe cage converging from 1.9x -> 1.04x as the 14 facets snap shut
      const cageScale = assembling
        ? (1.92 - 0.88 * T.MathUtils.smoothstep(p.age, 0.0, 0.96)) * emerge
        : 1.04;
      if (assembling) {
        const cageCounter = (1 - T.MathUtils.smoothstep(p.age, 0.08, 0.96)) * 1.45;
        d.rotation.set(
          d.rotation.x - cageCounter * 0.7,
          d.rotation.y + cageCounter * 1.4,
          d.rotation.z + cageCounter * 0.5
        );
      }
      d.scale.setScalar(size * cageScale);
      d.updateMatrix();
      const edgeHex =
        assembling && p.age < 0.88 ? 0x0e0e10 : p.ult ? 0xfef08a : 0xf1f5f9;
      this.edges.setColorAt(this.edges.count, this.color.setHex(edgeHex));
      this.edges.setMatrixAt(this.edges.count++, d.matrix);

      // 1-second Focus convergence core shrinking inward until lock
      if (assembling) {
        const seedScale =
          p.age < 0.88
            ? emerge * (0.95 - 0.45 * T.MathUtils.smoothstep(p.age, 0.35, 0.88))
            : Math.max(0.001, 0.5 * (1 - (p.age - 0.88) / 0.12));
        d.position.set(p.x, yPos, p.z);
        d.rotation.set(p.age * 9.0, -p.age * 11.0, p.age * 6.0);
        d.scale.setScalar(seedScale * 0.67 * areaMult);
        d.updateMatrix();
        this.focusSeed.setColorAt(
          this.focusSeed.count,
          this.color.setHex(p.ult ? 0xfef08a : 0x38bdf8).lerp(this.white, lockFrac * 0.85)
        );
        this.focusSeed.setMatrixAt(this.focusSeed.count++, d.matrix);
      } else {
        appendTrail(p, p.x, yPos, p.z, 0.21 * 0.67 * areaMult, bodyHex);
      }
    }
    bodyForm.needsUpdate = true;
    inkForm.needsUpdate = true;

    trailGeo.setDrawRange(0, trailIdxCount);
    this.trailMesh.visible = trailIdxCount > 0;
    if (trailIdxCount > 0) {
      trailPos.needsUpdate = true;
      trailUv.needsUpdate = true;
      trailCol.needsUpdate = true;
      trailIdx.needsUpdate = true;
    }

    this.marker.visible = false;
    if (e.shiftSeconds > 0) {
      this.sandevistanTailSec = 0.42;
      const enemy = e.enemies.find((a) => a.id === e.markedId);
      if (enemy) {
        this.marker.visible = true;
        this.marker.position.set(enemy.x, enemy.radius, enemy.z);
        this.marker.rotation.x = -Math.PI / 2;
        const lockPulse = 1 + 0.12 * Math.sin(now * 26);
        this.marker.scale.setScalar((enemy.radius * 1.35 + 0.22) * lockPulse);
      }
      if (now - this.lastSampleStamp >= 0.042 || this.lastSampleStamp < -10) {
        this.lastSampleStamp = now;
        const slot = this.sandevistanTrail[this.trailWriteIdx];
        slot.x = e.playerX;
        slot.z = e.playerZ;
        slot.tRot = tesseractPhase;
        slot.heading = smoothHeading;
        slot.scale = e.playerScale;
        slot.tier = e.getFormTier();
        slot.stamp = now;
        this.trailWriteIdx = (this.trailWriteIdx + 1) % MAX_SANDEVISTAN_GHOSTS;
      }
    } else if (this.sandevistanTailSec > 0) {
      this.sandevistanTailSec = Math.max(0, this.sandevistanTailSec - 0.016);
    }

    if (e.shiftSeconds > 0 || this.sandevistanTailSec > 0) {
      const globalEnv =
        e.shiftSeconds > 0
          ? Math.min(1, e.shiftSeconds / 0.18)
          : T.MathUtils.clamp(this.sandevistanTailSec / 0.42, 0, 1);

      for (let idx = 0; idx < MAX_SANDEVISTAN_GHOSTS; idx++) {
        const slotIdx = (this.trailWriteIdx - 1 - idx + MAX_SANDEVISTAN_GHOSTS) % MAX_SANDEVISTAN_GHOSTS;
        const pose = this.sandevistanTrail[slotIdx];
        if (pose.stamp < 0) continue;
        const age = now - pose.stamp;
        if (age > 0.55) continue;

        const life = (1 - age / 0.55) * globalEnv;
        if (life <= 0.03) continue;

        // If the player is standing almost still, fan afterimages slightly behind facing vector
        const dx = pose.x - e.playerX;
        const dz = pose.z - e.playerZ;
        const distFromPlayer = Math.hypot(dx, dz);
        const stallJitter = distFromPlayer < 0.08 ? (idx + 1) * 0.14 : 0;
        const gx = pose.x - Math.sin(pose.heading) * stallJitter;
        const gz = pose.z - Math.cos(pose.heading) * stallJitter;

        const aXW = pose.tRot * (0.75 + pose.tier * 0.14);
        const aZW = pose.tRot * (0.52 + pose.tier * 0.1);
        const aXY = pose.heading * 0.35 + pose.tRot * 0.32;
        const cXW = Math.cos(aXW),
          sXW = Math.sin(aXW);
        const cZW = Math.cos(aZW),
          sZW = Math.sin(aZW);
        const cXY = Math.cos(aXY),
          sXY = Math.sin(aXY);
        const d4 = 2.75;
        const baseScale =
          (pose.tier === 4 ? 0.72 : pose.tier === 3 ? 0.68 : pose.tier === 2 ? 0.65 : 0.62) *
          pose.scale *
          (1.02 + idx * 0.025);
        const centerY = 1.6;

        for (let vIdx = 0; vIdx < 16; vIdx++) {
          const v = SANDEVISTAN_VERTS_4D[vIdx];
          let x = v[0],
            y = v[1],
            z = v[2],
            w = v[3];
          const x1 = x * cXW - w * sXW;
          w = x * sXW + w * cXW;
          x = x1;
          const z1 = z * cZW - w * sZW;
          w = z * sZW + w * cZW;
          z = z1;
          const x2 = x * cXY - y * sXY;
          y = x * sXY + y * cXY;
          x = x2;
          const persp = (d4 / (d4 - w * 0.85)) * baseScale;
          this.ghostProjected[vIdx].set(gx + x * persp, centerY + y * persp * 0.92, gz + z * persp);
        }

        const paletteIdx = (idx + Math.floor(now * 8)) % SANDEVISTAN_PALETTE.length;
        this.ghostColor.setHex(SANDEVISTAN_PALETTE[paletteIdx]).multiplyScalar(life * 0.95);
        this.color.setHex(SANDEVISTAN_PALETTE[(paletteIdx + 3) % SANDEVISTAN_PALETTE.length]).lerp(this.white, 0.35).multiplyScalar(life * 0.8);

        const barT = (0.115 - idx * 0.007) * pose.scale * (0.7 + 0.3 * life);
        for (let eIdx = 0; eIdx < 32; eIdx++) {
          const [ia, ib] = SANDEVISTAN_EDGES[eIdx];
          const va = this.ghostProjected[ia];
          const vb = this.ghostProjected[ib];
          this.posVec.addVectors(va, vb).multiplyScalar(0.5);
          this.dirVec.subVectors(vb, va);
          const len = this.dirVec.length() || 0.01;
          this.dirVec.divideScalar(len);
          this.quat.setFromUnitVectors(this.upVec, this.dirVec);

          this.scaleVec.set(barT, len + barT * 0.35, barT);
          this.mat4.compose(this.posVec, this.quat, this.scaleVec);
          this.ghosts.setColorAt(this.ghosts.count, this.ghostColor);
          this.ghosts.setMatrixAt(this.ghosts.count++, this.mat4);

          this.scaleVec.set(barT * 0.42, len + barT * 0.12, barT * 0.42);
          this.mat4.compose(this.posVec, this.quat, this.scaleVec);
          this.ghostCores.setColorAt(this.ghostCores.count, this.color);
          this.ghostCores.setMatrixAt(this.ghostCores.count++, this.mat4);
        }
      }
    }

    for (const m of [
      this.body,
      this.mini,
      this.miniInk,
      this.ink,
      this.edges,
      this.focusSeed,
      this.ghosts,
      this.ghostCores,
    ]) {
      m.visible = m.count > 0;
      if (m.visible) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
  }

  dispose() {
    for (const m of this.meshes) {
      m.removeFromParent();
      m.geometry.dispose();
      if (m instanceof T.InstancedMesh) m.dispose();
      if (!Array.isArray(m.material)) m.material.dispose();
    }
    this.toonGradient.dispose();
  }
}
