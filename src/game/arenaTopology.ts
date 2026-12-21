import type { SpawnArenaId } from './types';

export interface ColumnObstacle {
  id: number;
  x: number;
  z: number;
  halfSize: number;
  height: number;
}

export type ArenaMonolithKind = 'pyramid' | 'torus_pillar' | 'octa_crystal';

export interface ArenaMonolithObstacle {
  id: number;
  kind: ArenaMonolithKind;
  x: number;
  z: number;
  radius: number;
  height: number;
  yaw: number;
}

export interface ArenaConstrainResult {
  x: number;
  z: number;
  hit: boolean;
  nx: number;
  nz: number;
}

export interface ColossalSteeringResult {
  tx: number;
  tz: number;
  chosenSide: number;
  detouring: boolean;
}

export interface ColumnRaycastResult {
  hit: boolean;
  t: number;
  dist: number;
  x: number;
  z: number;
  nx: number;
  nz: number;
}

const COLUMN_MACRO_CELL = 34;
const MAX_COLUMN_HALF_SIZE = 4.0;
const MAX_CELL_COLUMN_EXTENT = 18.5; // Max distance from cell origin (ix*34, iz*34) to any column outer edge
export const COLOSSAL_HOLE_THRESHOLD = -0.02;

const _rendererColsPool: ColumnObstacle[] = [];
const _rendererMonolithsPool: ArenaMonolithObstacle[] = [];
const _colossalMonolithTmp: ArenaConstrainResult = { x: 0, z: 0, hit: false, nx: 0, nz: 0 };
const PROBE_ANGLES_STUCK = [0.42, 0.85, 1.28, 1.7, 2.12, 2.55];
const PROBE_ANGLES_NORMAL = [0.35, 0.72, 1.1, 1.5, 1.9, 2.35];

// Zero-allocation direct-mapped macro-cell cache (1024 pre-allocated slots, bit-for-bit deterministic)
const CELL_CACHE_SIZE = 1024;
const CELL_CACHE_MASK = CELL_CACHE_SIZE - 1;
const MAX_COLS_PER_CELL = 5;
const MONOLITH_MACRO_CELL = 34;
const MAX_MONOLITH_RADIUS = 2.45;
const MAX_CELL_MONOLITH_EXTENT = 15.5;
const MAX_MONOLITHS_PER_CELL = 2;

interface CachedMacroCell {
  valid: boolean;
  ix: number;
  iz: number;
  seed: number;
  count: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cols: ColumnObstacle[];
}

const _macroCellCache: CachedMacroCell[] = new Array(CELL_CACHE_SIZE);
for (let i = 0; i < CELL_CACHE_SIZE; i++) {
  const cols: ColumnObstacle[] = new Array(MAX_COLS_PER_CELL);
  for (let j = 0; j < MAX_COLS_PER_CELL; j++) {
    cols[j] = { id: 0, x: 0, z: 0, halfSize: 0, height: 0 };
  }
  _macroCellCache[i] = {
    valid: false,
    ix: 0,
    iz: 0,
    seed: 0,
    count: 0,
    minX: Infinity,
    maxX: -Infinity,
    minZ: Infinity,
    maxZ: -Infinity,
    cols,
  };
}

function hash2D(ix: number, iz: number, seed: number): number {
  let h = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// ============================================================
// COLUMNS ZONE — Procedural Tower Clusters, Stepped Monoliths & Plazas
// ============================================================

function getOrGenerateMacroCell(ix: number, iz: number, seed: number): CachedMacroCell {
  const slotIdx =
    ((Math.imul(ix, 73856093) ^ Math.imul(iz, 19349663) ^ Math.imul(seed, 83492791)) >>> 0) &
    CELL_CACHE_MASK;
  const slot = _macroCellCache[slotIdx];
  if (slot.valid && slot.ix === ix && slot.iz === iz && slot.seed === seed) {
    return slot;
  }

  slot.valid = true;
  slot.ix = ix;
  slot.iz = iz;
  slot.seed = seed;
  slot.minX = Infinity;
  slot.maxX = -Infinity;
  slot.minZ = Infinity;
  slot.maxZ = -Infinity;
  let count = 0;

  const emitCol = (id: number, x: number, z: number, halfSize: number, height: number) => {
    const minOriginDist = 10.5 + halfSize;
    if (x * x + z * z < minOriginDist * minOriginDist) return;
    if (count >= MAX_COLS_PER_CELL) return;
    const target = slot.cols[count++];
    target.id = id;
    target.x = x;
    target.z = z;
    target.halfSize = halfSize;
    target.height = height;
    const cMinX = x - halfSize;
    const cMaxX = x + halfSize;
    const cMinZ = z - halfSize;
    const cMaxZ = z + halfSize;
    if (cMinX < slot.minX) slot.minX = cMinX;
    if (cMaxX > slot.maxX) slot.maxX = cMaxX;
    if (cMinZ < slot.minZ) slot.minZ = cMinZ;
    if (cMaxZ > slot.maxZ) slot.maxZ = cMaxZ;
  };

  const archetypeRoll = hash2D(ix, iz, seed);
  if (archetypeRoll >= 0.18) {
    const baseX = ix * COLUMN_MACRO_CELL + (hash2D(ix, iz, seed + 17) - 0.5) * 14.0;
    const baseZ = iz * COLUMN_MACRO_CELL + (hash2D(ix, iz, seed + 31) - 0.5) * 14.0;
    const baseId = ((ix & 0xfff) << 16) | ((iz & 0xfff) << 4);

    if (archetypeRoll < 0.52) {
      // Monumental Citadel Tower + 1-2 stepped buttress pillars
      const mainHalf = 2.4 + hash2D(ix, iz, seed + 53) * 1.45;
      const mainH = 14.0 + hash2D(ix, iz, seed + 79) * 10.5;
      emitCol(baseId, baseX, baseZ, mainHalf, mainH);

      const buttressCount = hash2D(ix, iz, seed + 91) > 0.35 ? 2 : 1;
      const startAng = hash2D(ix, iz, seed + 107) * Math.PI * 2;
      for (let b = 0; b < buttressCount; b++) {
        const ang = startAng + b * (Math.PI * 0.5 + hash2D(ix, iz, seed + 113 + b) * 0.9);
        const subHalf = 1.05 + hash2D(ix, iz, seed + 131 + b) * 0.65;
        const dist = mainHalf + subHalf * 0.85 + 0.15;
        const subH = 4.5 + hash2D(ix, iz, seed + 149 + b) * 6.5;
        emitCol(
          baseId + b + 1,
          baseX + Math.cos(ang) * dist,
          baseZ + Math.sin(ang) * dist,
          subHalf,
          subH
        );
      }
    } else if (archetypeRoll < 0.82) {
      // Organic Tower Cluster (3 to 5 varied height/width spires)
      const spireCount = 3 + Math.floor(hash2D(ix, iz, seed + 163) * 3);
      const rotOffset = hash2D(ix, iz, seed + 179) * Math.PI * 2;
      for (let k = 0; k < spireCount; k++) {
        const isLeader = k === 0;
        const halfSize = isLeader
          ? 1.85 + hash2D(ix, iz, seed + 191) * 0.95
          : 0.9 + hash2D(ix, iz, seed + 211 + k * 7) * 1.1;
        const height = isLeader
          ? 13.5 + hash2D(ix, iz, seed + 223) * 9.0
          : 3.8 + hash2D(ix, iz, seed + 239 + k * 11) * 11.5;
        const ang = rotOffset + (k / Math.max(1, spireCount - 1)) * Math.PI * 1.85 + k * 0.45;
        const rad = isLeader ? 0 : 4.2 + hash2D(ix, iz, seed + 257 + k * 13) * 4.4;
        emitCol(
          baseId + k + 1,
          baseX + Math.cos(ang) * rad,
          baseZ + Math.sin(ang) * rad,
          halfSize,
          height
        );
      }
    } else {
      // Staggered Colonnade Row (3 slim varied-height pillars)
      const horizontal = hash2D(ix, iz, seed + 271) > 0.5;
      const step = 6.2 + hash2D(ix, iz, seed + 283) * 2.2;
      for (let k = -1; k <= 1; k++) {
        const halfSize = 1.05 + hash2D(ix, iz, seed + 293 + k * 5) * 0.55;
        const height =
          k === 0
            ? 12.5 + hash2D(ix, iz, seed + 307) * 7.0
            : 6.5 + hash2D(ix, iz, seed + 313 + k * 7) * 7.5;
        const ox = horizontal ? k * step : (hash2D(ix, iz, seed + 331 + k) - 0.5) * 1.4;
        const oz = horizontal ? (hash2D(ix, iz, seed + 347 + k) - 0.5) * 1.4 : k * step;
        emitCol(baseId + k + 2, baseX + ox, baseZ + oz, halfSize, height);
      }
    }
  }

  slot.count = count;
  return slot;
}

function fillColumnsAround(
  cx: number,
  cz: number,
  rangeMeters: number,
  seed: number,
  out: ColumnObstacle[],
  pool?: ColumnObstacle[]
): ColumnObstacle[] {
  out.length = 0;
  const pad = MAX_CELL_COLUMN_EXTENT + 6;
  const minIx = Math.floor((cx - rangeMeters - pad) / COLUMN_MACRO_CELL);
  const maxIx = Math.floor((cx + rangeMeters + pad) / COLUMN_MACRO_CELL);
  const minIz = Math.floor((cz - rangeMeters - pad) / COLUMN_MACRO_CELL);
  const maxIz = Math.floor((cz + rangeMeters + pad) / COLUMN_MACRO_CELL);
  let poolIdx = 0;

  for (let iz = minIz; iz <= maxIz; iz++) {
    for (let ix = minIx; ix <= maxIx; ix++) {
      const cell = getOrGenerateMacroCell(ix, iz, seed);
      for (let k = 0; k < cell.count; k++) {
        const c = cell.cols[k];
        const dx = c.x - cx;
        const dz = c.z - cz;
        const maxR = rangeMeters + c.halfSize + 6;
        if (dx * dx + dz * dz > maxR * maxR) continue;
        if (pool) {
          let obj = pool[poolIdx];
          if (!obj) {
            obj = { id: c.id, x: c.x, z: c.z, halfSize: c.halfSize, height: c.height };
            pool[poolIdx] = obj;
          } else {
            obj.id = c.id;
            obj.x = c.x;
            obj.z = c.z;
            obj.halfSize = c.halfSize;
            obj.height = c.height;
          }
          poolIdx++;
          out.push(obj);
        } else {
          out.push({ id: c.id, x: c.x, z: c.z, halfSize: c.halfSize, height: c.height });
        }
      }
    }
  }

  if (out.length > 1) {
    out.sort((a, b) => {
      const da = (a.x - cx) * (a.x - cx) + (a.z - cz) * (a.z - cz);
      const db = (b.x - cx) * (b.x - cx) + (b.z - cz) * (b.z - cz);
      return da - db;
    });
  }

  return out;
}

export function getColumnsAround(
  cx: number,
  cz: number,
  rangeMeters: number,
  seed: number,
  out?: ColumnObstacle[]
): ColumnObstacle[] {
  if (out) {
    return fillColumnsAround(cx, cz, rangeMeters, seed, out, _rendererColsPool);
  }
  return fillColumnsAround(cx, cz, rangeMeters, seed, []);
}

export function resolveCircleColumns(
  x: number,
  z: number,
  radius: number,
  seed: number,
  out?: ArenaConstrainResult
): ArenaConstrainResult {
  // Tight query range (radius + max column half-size + 2m margin) -> at most 3x3 (often 2x2) cached macro-cells
  const reach = radius + MAX_COLUMN_HALF_SIZE + 2.0 + MAX_CELL_COLUMN_EXTENT;
  const minIx = Math.floor((x - reach) / COLUMN_MACRO_CELL);
  const maxIx = Math.floor((x + reach) / COLUMN_MACRO_CELL);
  const minIz = Math.floor((z - reach) / COLUMN_MACRO_CELL);
  const maxIz = Math.floor((z + reach) / COLUMN_MACRO_CELL);

  let rx = x;
  let rz = z;
  let hit = false;
  let outNx = 0;
  let outNz = 0;
  const rSq = radius * radius;

  for (let pass = 0; pass < 2; pass++) {
    for (let iz = minIz; iz <= maxIz; iz++) {
      for (let ix = minIx; ix <= maxIx; ix++) {
        const cell = getOrGenerateMacroCell(ix, iz, seed);
        if (
          cell.count === 0 ||
          rx + radius < cell.minX ||
          rx - radius > cell.maxX ||
          rz + radius < cell.minZ ||
          rz - radius > cell.maxZ
        ) {
          continue;
        }
        for (let i = 0; i < cell.count; i++) {
          const c = cell.cols[i];
          const minX = c.x - c.halfSize;
          const maxX = c.x + c.halfSize;
          const minZ = c.z - c.halfSize;
          const maxZ = c.z + c.halfSize;

          // Fast AABB broad-phase reject
          if (rx + radius < minX || rx - radius > maxX || rz + radius < minZ || rz - radius > maxZ) {
            continue;
          }

          const closestX = rx < minX ? minX : rx > maxX ? maxX : rx;
          const closestZ = rz < minZ ? minZ : rz > maxZ ? maxZ : rz;
          const dx = rx - closestX;
          const dz = rz - closestZ;
          const dSq = dx * dx + dz * dz;

          if (dSq < rSq) {
            hit = true;
            if (dSq > 0.00001) {
              const d = Math.sqrt(dSq);
              const nx = dx / d;
              const nz = dz / d;
              const push = radius - d;
              rx += nx * push;
              rz += nz * push;
              outNx = nx;
              outNz = nz;
            } else {
              const leftPen = rx - minX;
              const rightPen = maxX - rx;
              const topPen = rz - minZ;
              const botPen = maxZ - rz;
              const minPen = Math.min(leftPen, rightPen, topPen, botPen);
              if (minPen === leftPen) {
                rx = minX - radius;
                outNx = -1;
                outNz = 0;
              } else if (minPen === rightPen) {
                rx = maxX + radius;
                outNx = 1;
                outNz = 0;
              } else if (minPen === topPen) {
                rz = minZ - radius;
                outNx = 0;
                outNz = -1;
              } else {
                rz = maxZ + radius;
                outNx = 0;
                outNz = 1;
              }
            }
          }
        }
      }
    }
    if (pass === 0 && !hit) break;
  }

  if (out) {
    out.x = rx;
    out.z = rz;
    out.hit = hit;
    out.nx = outNx;
    out.nz = outNz;
    return out;
  }
  return { x: rx, z: rz, hit, nx: outNx, nz: outNz };
}

/**
 * Exact 2D ray-vs-AABB slab intersection against all procedural columns in Columns Zone.
 * Used to clip player/enemy/boss lasers and prevent fast projectiles from tunneling through towers.
 */
export function raycastColumns(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  seed: number,
  padRadius = 0.08,
  out?: ColumnRaycastResult
): ColumnRaycastResult {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const segLen = Math.hypot(dx, dz);
  if (segLen < 0.0001) {
    if (out) {
      out.hit = false;
      out.t = 1;
      out.dist = 0;
      out.x = x2;
      out.z = z2;
      out.nx = 0;
      out.nz = 0;
      return out;
    }
    return { hit: false, t: 1, dist: 0, x: x2, z: z2, nx: 0, nz: 0 };
  }

  const segMinX = (x1 < x2 ? x1 : x2) - padRadius;
  const segMaxX = (x1 > x2 ? x1 : x2) + padRadius;
  const segMinZ = (z1 < z2 ? z1 : z2) - padRadius;
  const segMaxZ = (z1 > z2 ? z1 : z2) + padRadius;

  const cellPad = MAX_CELL_COLUMN_EXTENT + padRadius;
  const minIx = Math.floor((segMinX - cellPad) / COLUMN_MACRO_CELL);
  const maxIx = Math.floor((segMaxX + cellPad) / COLUMN_MACRO_CELL);
  const minIz = Math.floor((segMinZ - cellPad) / COLUMN_MACRO_CELL);
  const maxIz = Math.floor((segMaxZ + cellPad) / COLUMN_MACRO_CELL);

  let bestT = 1.0;
  let hit = false;
  let bestNx = 0;
  let bestNz = 0;

  const invDx = Math.abs(dx) > 1e-7 ? 1 / dx : 0;
  const invDz = Math.abs(dz) > 1e-7 ? 1 / dz : 0;

  for (let iz = minIz; iz <= maxIz; iz++) {
    for (let ix = minIx; ix <= maxIx; ix++) {
      const cell = getOrGenerateMacroCell(ix, iz, seed);
      if (
        cell.count === 0 ||
        cell.maxX < segMinX ||
        cell.minX > segMaxX ||
        cell.maxZ < segMinZ ||
        cell.minZ > segMaxZ
      ) {
        continue;
      }
      for (let i = 0; i < cell.count; i++) {
        const c = cell.cols[i];
        const r = c.halfSize + padRadius;
        const minX = c.x - r;
        const maxX = c.x + r;
        const minZ = c.z - r;
        const maxZ = c.z + r;

        // Fast AABB early-exit before slab intersection
        if (maxX < segMinX || minX > segMaxX || maxZ < segMinZ || minZ > segMaxZ) {
          continue;
        }

        let tMin = 0.0;
        let tMax = bestT;
        let nx = 0;
        let nz = 0;

        if (invDx === 0) {
          if (x1 < minX || x1 > maxX) continue;
        } else {
          let tx1 = (minX - x1) * invDx;
          let tx2 = (maxX - x1) * invDx;
          let signX = -1;
          if (tx1 > tx2) {
            const tmp = tx1;
            tx1 = tx2;
            tx2 = tmp;
            signX = 1;
          }
          if (tx1 > tMin) {
            tMin = tx1;
            nx = signX;
            nz = 0;
          }
          if (tx2 < tMax) tMax = tx2;
          if (tMin > tMax) continue;
        }

        if (invDz === 0) {
          if (z1 < minZ || z1 > maxZ) continue;
        } else {
          let tz1 = (minZ - z1) * invDz;
          let tz2 = (maxZ - z1) * invDz;
          let signZ = -1;
          if (tz1 > tz2) {
            const tmp = tz1;
            tz1 = tz2;
            tz2 = tmp;
            signZ = 1;
          }
          if (tz1 > tMin) {
            tMin = tz1;
            nx = 0;
            nz = signZ;
          }
          if (tz2 < tMax) tMax = tz2;
          if (tMin > tMax) continue;
        }

        if (tMin >= 0 && tMin < bestT) {
          bestT = tMin;
          hit = true;
          bestNx = nx;
          bestNz = nz;
        }
      }
    }
  }

  const hx = x1 + dx * bestT;
  const hz = z1 + dz * bestT;
  const dist = segLen * bestT;
  if (out) {
    out.hit = hit;
    out.t = bestT;
    out.dist = dist;
    out.x = hx;
    out.z = hz;
    out.nx = bestNx;
    out.nz = bestNz;
    return out;
  }
  return { hit, t: bestT, dist, x: hx, z: hz, nx: bestNx, nz: bestNz };
}

// ============================================================
// COLOSSAL ISLAND — Base Map Slab Floor with Procedural 3D Holes Carved Out
// Exact 1:1 CPU <-> GLSL continuous wave field for zero-popping infinite chasms
// ============================================================

let _cachedHoleSeed = Number.NaN;
let _cachedHoleOx = 0;
let _cachedHoleOz = 0;

function ensureColossalHoleOffset(seed: number): void {
  const s = seed | 0;
  if (s !== _cachedHoleSeed) {
    _cachedHoleSeed = s;
    const hx = (Math.imul(s ^ 0x9e3779b9, 2654435761) >>> 0) & 0xffff;
    const hz = (Math.imul(s ^ 0x85ebca6b, 2246822519) >>> 0) & 0xffff;
    _cachedHoleOx = (hx / 65535) * 420.0 - 210.0;
    _cachedHoleOz = (hz / 65535) * 420.0 - 210.0;
  }
}

export function getColossalHoleSeedOffset(seed: number): { ox: number; oz: number } {
  ensureColossalHoleOffset(seed);
  return {
    ox: _cachedHoleOx,
    oz: _cachedHoleOz,
  };
}

interface ColossalFieldGrad {
  f: number;
  gx: number;
  gz: number;
}

const _colossalFieldGradScratch: ColossalFieldGrad = { f: 0, gx: 0, gz: 0 };

/**
 * Evaluates the exact procedural hole scalar field (IDENTICAL to GLSL shader).
 * Values <= COLOSSAL_HOLE_THRESHOLD are solid base-map floor;
 * Values > COLOSSAL_HOLE_THRESHOLD are carved abyssal holes.
 *
 * Uses smooth multi-scale organic domain warping with non-orthogonal wave axes
 * so islands, peninsulas, and void lagoons curve naturally without any artificial grid lines.
 */
export function colossalHoleField(x: number, z: number, seed: number): number {
  ensureColossalHoleOffset(seed);
  const qx = x + _cachedHoleOx;
  const qz = z + _cachedHoleOz;

  const warpX =
    Math.sin(qz * 0.031 + qx * 0.017) * 9.5 +
    Math.cos(qx * 0.023 - qz * 0.039) * 6.2;
  const warpZ =
    Math.cos(qx * 0.029 - qz * 0.019) * 9.5 +
    Math.sin(qz * 0.021 + qx * 0.037) * 6.2;
  const wx = qx + warpX;
  const wz = qz + warpZ;

  const organic =
    Math.sin(wx * 0.043 + wz * 0.019) * 0.34 +
    Math.cos(wx * 0.021 - wz * 0.047) * 0.30 +
    Math.sin(wx * 0.056 - wz * 0.041 + 1.3) * 0.19 +
    Math.cos(wx * 0.034 + wz * 0.062 - 0.8) * 0.13 +
    Math.sin(wx * 0.082 + wz * 0.051 + 2.1) * 0.06 -
    0.17;

  const distOrigin = Math.hypot(
    x + Math.sin(z * 0.09) * 2.2,
    z + Math.cos(x * 0.09) * 2.2
  );
  const originSafe = smoothstep(14.5, 27.0, distOrigin);
  return -0.52 * (1 - originSafe) + organic * originSafe;
}

/**
 * Evaluates colossalHoleField AND its exact analytical partial derivatives (df/dx, df/dz)
 * reusing the same sin/cos evaluations (zero allocations, strictly deterministic).
 */
export function colossalHoleFieldAndGrad(
  x: number,
  z: number,
  seed: number,
  out: ColossalFieldGrad = _colossalFieldGradScratch
): ColossalFieldGrad {
  ensureColossalHoleOffset(seed);
  const qx = x + _cachedHoleOx;
  const qz = z + _cachedHoleOz;

  const sz = Math.sin(z * 0.09);
  const cz = Math.cos(z * 0.09);
  const sx = Math.sin(x * 0.09);
  const cx = Math.cos(x * 0.09);
  const u = x + sz * 2.2;
  const v = z + cx * 2.2;
  const distOrigin = Math.hypot(u, v);

  if (distOrigin <= 14.5) {
    out.f = -0.52;
    out.gx = 0;
    out.gz = 0;
    return out;
  }

  const a1 = qz * 0.031 + qx * 0.017;
  const s1 = Math.sin(a1);
  const c1 = Math.cos(a1);
  const a2 = qx * 0.023 - qz * 0.039;
  const s2 = Math.sin(a2);
  const c2 = Math.cos(a2);
  const a3 = qx * 0.029 - qz * 0.019;
  const s3 = Math.sin(a3);
  const c3 = Math.cos(a3);
  const a4 = qz * 0.021 + qx * 0.037;
  const s4 = Math.sin(a4);
  const c4 = Math.cos(a4);

  const wx = qx + s1 * 9.5 + c2 * 6.2;
  const wz = qz + c3 * 9.5 + s4 * 6.2;

  const dwxDx = 1 + c1 * (9.5 * 0.017) - s2 * (6.2 * 0.023);
  const dwxDz = c1 * (9.5 * 0.031) + s2 * (6.2 * 0.039);
  const dwzDx = -s3 * (9.5 * 0.029) + c4 * (6.2 * 0.037);
  const dwzDz = 1 + s3 * (9.5 * 0.019) + c4 * (6.2 * 0.021);

  const b1 = wx * 0.043 + wz * 0.019;
  const sb1 = Math.sin(b1);
  const cb1 = Math.cos(b1);
  const b2 = wx * 0.021 - wz * 0.047;
  const sb2 = Math.sin(b2);
  const cb2 = Math.cos(b2);
  const b3 = wx * 0.056 - wz * 0.041 + 1.3;
  const sb3 = Math.sin(b3);
  const cb3 = Math.cos(b3);
  const b4 = wx * 0.034 + wz * 0.062 - 0.8;
  const sb4 = Math.sin(b4);
  const cb4 = Math.cos(b4);
  const b5 = wx * 0.082 + wz * 0.051 + 2.1;
  const sb5 = Math.sin(b5);
  const cb5 = Math.cos(b5);

  const organic =
    sb1 * 0.34 +
    cb2 * 0.30 +
    sb3 * 0.19 +
    cb4 * 0.13 +
    sb5 * 0.06 -
    0.17;

  const dorgDwx =
    cb1 * (0.34 * 0.043) -
    sb2 * (0.30 * 0.021) +
    cb3 * (0.19 * 0.056) -
    sb4 * (0.13 * 0.034) +
    cb5 * (0.06 * 0.082);
  const dorgDwz =
    cb1 * (0.34 * 0.019) +
    sb2 * (0.30 * 0.047) -
    cb3 * (0.19 * 0.041) -
    sb4 * (0.13 * 0.062) +
    cb5 * (0.06 * 0.051);

  const dorgDx = dorgDwx * dwxDx + dorgDwz * dwzDx;
  const dorgDz = dorgDwx * dwxDz + dorgDwz * dwzDz;

  if (distOrigin >= 27.0) {
    out.f = organic;
    out.gx = dorgDx;
    out.gz = dorgDz;
    return out;
  }

  const t = (distOrigin - 14.5) / 12.5;
  const originSafe = t * t * (3 - 2 * t);
  const dsDd = (6 * t * (1 - t)) / 12.5;
  const duDz = cz * (2.2 * 0.09);
  const dvDx = -sx * (2.2 * 0.09);
  const invD = 1 / distOrigin;
  const ddDx = (u + v * dvDx) * invD;
  const ddDz = (u * duDz + v) * invD;
  const delta = organic + 0.52;

  out.f = -0.52 * (1 - originSafe) + organic * originSafe;
  out.gx = dorgDx * originSafe + delta * dsDd * ddDx;
  out.gz = dorgDz * originSafe + delta * dsDd * ddDz;
  return out;
}

/**
 * First-order Euclidean Signed Distance (in meters) to the nearest carved hole edge.
 * <= 0 means solid base-map floor (-d meters from cliff edge), > 0 means inside a hole.
 */
export function colossalTerrainSDF(x: number, z: number, seed: number): number {
  const fg = colossalHoleFieldAndGrad(x, z, seed, _colossalFieldGradScratch);
  const gradLen = Math.max(0.045, Math.hypot(fg.gx, fg.gz));
  return (fg.f - COLOSSAL_HOLE_THRESHOLD) / gradLen;
}

export function isOnColossalTerrain(x: number, z: number, margin: number, seed: number): boolean {
  return colossalTerrainSDF(x, z, seed) <= -margin;
}

/**
 * Guarantees a solid-ground spawn point on the Base Map outside all carved holes
 * and strictly outside the requested minimum distance (never falls back near player).
 */
export function pickColossalSpawnPoint(
  px: number,
  pz: number,
  minDist: number,
  maxDist: number,
  seed: number,
  rng: () => number,
  minDistForAngle?: (ang: number) => number
): { x: number; z: number } {
  const span = Math.max(2.5, maxDist - minDist);
  // Fast random probes strictly beyond the angle-aware minimum radius
  for (let i = 0; i < 64; i++) {
    const ang = rng() * Math.PI * 2;
    const baseMin = minDistForAngle ? Math.max(minDist, minDistForAngle(ang)) : minDist;
    const dist = baseMin + rng() * span;
    const x = px + Math.cos(ang) * dist;
    const z = pz + Math.sin(ang) * dist;
    if (isOnColossalTerrain(x, z, 1.25, seed)) {
      return { x, z };
    }
  }

  // Outward deterministic ring sweep (always >= baseMin so enemies never pop inside screen)
  for (let ring = 0; ring < 9; ring++) {
    const extra = ring * 4.5 + 1.5;
    for (let k = 0; k < 28; k++) {
      const ang = (k / 28) * Math.PI * 2 + ring * 0.23;
      const baseMin = minDistForAngle ? Math.max(minDist, minDistForAngle(ang)) : minDist;
      const r = baseMin + extra;
      const x = px + Math.cos(ang) * r;
      const z = pz + Math.sin(ang) * r;
      if (isOnColossalTerrain(x, z, 1.05, seed)) {
        return { x, z };
      }
    }
  }

  // Final guaranteed projection onto solid walkable terrain (never returns a void point)
  const fallbackAng = rng() * Math.PI * 2;
  const fallbackDist = (minDistForAngle ? Math.max(minDist, minDistForAngle(fallbackAng)) : minDist) + 4;
  let fx = px + Math.cos(fallbackAng) * fallbackDist;
  let fz = pz + Math.sin(fallbackAng) * fallbackDist;
  for (let step = 0; step < 12; step++) {
    if (isOnColossalTerrain(fx, fz, 1.0, seed)) break;
    const eps = 0.35;
    const gx = (colossalHoleField(fx + eps, fz, seed) - colossalHoleField(fx - eps, fz, seed)) / (2 * eps);
    const gz = (colossalHoleField(fx, fz + eps, seed) - colossalHoleField(fx, fz - eps, seed)) / (2 * eps);
    const gLen = Math.hypot(gx, gz) || 1;
    fx -= (gx / gLen) * 2.4;
    fz -= (gz / gLen) * 2.4;
  }
  return { x: fx, z: fz };
}

// ============================================================
// FACTION MONOLITHS — Solid Colliding Structures for Pyramid, Torus & Octahedron Arenas
// (Zero-allocation macro-cell cache, 100% deterministic via arenaSeed)
// ============================================================

interface CachedMonolithCell {
  valid: boolean;
  ix: number;
  iz: number;
  seed: number;
  arenaTag: number;
  count: number;
  items: ArenaMonolithObstacle[];
}

const _monolithCellCache: CachedMonolithCell[] = new Array(CELL_CACHE_SIZE);
for (let i = 0; i < CELL_CACHE_SIZE; i++) {
  const items: ArenaMonolithObstacle[] = new Array(MAX_MONOLITHS_PER_CELL);
  for (let j = 0; j < MAX_MONOLITHS_PER_CELL; j++) {
    items[j] = { id: 0, kind: 'pyramid', x: 0, z: 0, radius: 0, height: 0, yaw: 0 };
  }
  _monolithCellCache[i] = {
    valid: false,
    ix: 0,
    iz: 0,
    seed: 0,
    arenaTag: 0,
    count: 0,
    items,
  };
}

function getMonolithArenaTag(arenaId: SpawnArenaId): number {
  if (arenaId === 'fog_desert') return 1;
  if (arenaId === 'abyss') return 2;
  if (arenaId === 'colossal_island') return 3;
  return 0;
}

function getOrGenerateMonolithCell(
  arenaId: SpawnArenaId,
  ix: number,
  iz: number,
  seed: number
): CachedMonolithCell {
  const arenaTag = getMonolithArenaTag(arenaId);
  const slotIdx =
    ((Math.imul(ix, 73856093) ^
      Math.imul(iz, 19349663) ^
      Math.imul(seed, 83492791) ^
      Math.imul(arenaTag, 2654435761)) >>>
      0) &
    CELL_CACHE_MASK;
  const slot = _monolithCellCache[slotIdx];
  if (
    slot.valid &&
    slot.ix === ix &&
    slot.iz === iz &&
    slot.seed === seed &&
    slot.arenaTag === arenaTag
  ) {
    return slot;
  }

  slot.valid = true;
  slot.ix = ix;
  slot.iz = iz;
  slot.seed = seed;
  slot.arenaTag = arenaTag;
  let count = 0;

  if (arenaTag === 0) {
    slot.count = 0;
    return slot;
  }

  const emitMonolith = (
    id: number,
    kind: ArenaMonolithKind,
    x: number,
    z: number,
    radius: number,
    height: number,
    yaw: number
  ) => {
    const minOriginDist = 12.5 + radius;
    if (x * x + z * z < minOriginDist * minOriginDist) return;
    if (arenaId === 'colossal_island' && !isOnColossalTerrain(x, z, radius + 5.2, seed)) {
      return;
    }
    if (count >= MAX_MONOLITHS_PER_CELL) return;
    const t = slot.items[count++];
    t.id = id;
    t.kind = kind;
    t.x = x;
    t.z = z;
    t.radius = radius;
    t.height = height;
    t.yaw = yaw;
  };

  const s = seed ^ (arenaTag * 0x517cc1b7);
  const roll = hash2D(ix, iz, s);
  const threshold = arenaId === 'fog_desert' ? 0.34 : arenaId === 'abyss' ? 0.38 : 0.44;

  if (roll >= threshold) {
    const baseX = ix * MONOLITH_MACRO_CELL + (hash2D(ix, iz, s + 19) - 0.5) * 15.0;
    const baseZ = iz * MONOLITH_MACRO_CELL + (hash2D(ix, iz, s + 37) - 0.5) * 15.0;
    const baseId = ((ix & 0xfff) << 16) | ((iz & 0xfff) << 4) | arenaTag;

    if (arenaId === 'fog_desert') {
      const r1 = 1.5 + hash2D(ix, iz, s + 59) * 0.72;
      const h1 = 3.5 + hash2D(ix, iz, s + 73) * 2.1;
      const yaw1 = hash2D(ix, iz, s + 97) * Math.PI * 2;
      emitMonolith(baseId, 'pyramid', baseX, baseZ, r1, h1, yaw1);

      if (roll >= 0.78) {
        const ang = hash2D(ix, iz, s + 113) * Math.PI * 2;
        const sep = 8.4 + hash2D(ix, iz, s + 131) * 3.8;
        const r2 = 1.3 + hash2D(ix, iz, s + 149) * 0.5;
        const h2 = 2.9 + hash2D(ix, iz, s + 167) * 1.4;
        emitMonolith(
          baseId + 1,
          'pyramid',
          baseX + Math.cos(ang) * sep,
          baseZ + Math.sin(ang) * sep,
          r2,
          h2,
          yaw1 + 1.05
        );
      }
    } else if (arenaId === 'abyss') {
      const r1 = 1.55 + hash2D(ix, iz, s + 61) * 0.58;
      const h1 = 3.3 + hash2D(ix, iz, s + 83) * 1.6;
      const yaw1 = hash2D(ix, iz, s + 101) * Math.PI * 2;
      emitMonolith(baseId, 'torus_pillar', baseX, baseZ, r1, h1, yaw1);

      if (roll >= 0.82) {
        const ang = hash2D(ix, iz, s + 127) * Math.PI * 2;
        const sep = 9.0 + hash2D(ix, iz, s + 139) * 3.5;
        const r2 = 1.35 + hash2D(ix, iz, s + 157) * 0.45;
        const h2 = 2.8 + hash2D(ix, iz, s + 173) * 1.2;
        emitMonolith(
          baseId + 1,
          'torus_pillar',
          baseX + Math.cos(ang) * sep,
          baseZ + Math.sin(ang) * sep,
          r2,
          h2,
          yaw1 + 0.78
        );
      }
    } else if (arenaId === 'colossal_island') {
      const r1 = 1.38 + hash2D(ix, iz, s + 67) * 0.52;
      const h1 = 3.8 + hash2D(ix, iz, s + 89) * 2.2;
      const yaw1 = hash2D(ix, iz, s + 109) * Math.PI * 2;
      emitMonolith(baseId, 'octa_crystal', baseX, baseZ, r1, h1, yaw1);
    }
  }

  slot.count = count;
  return slot;
}

export function getArenaMonolithsAround(
  arenaId: SpawnArenaId,
  cx: number,
  cz: number,
  rangeMeters: number,
  seed: number,
  out?: ArenaMonolithObstacle[]
): ArenaMonolithObstacle[] {
  const target = out ?? [];
  target.length = 0;
  if (getMonolithArenaTag(arenaId) === 0) return target;

  const pad = MAX_CELL_MONOLITH_EXTENT + 5;
  const minIx = Math.floor((cx - rangeMeters - pad) / MONOLITH_MACRO_CELL);
  const maxIx = Math.floor((cx + rangeMeters + pad) / MONOLITH_MACRO_CELL);
  const minIz = Math.floor((cz - rangeMeters - pad) / MONOLITH_MACRO_CELL);
  const maxIz = Math.floor((cz + rangeMeters + pad) / MONOLITH_MACRO_CELL);
  let poolIdx = 0;

  for (let iz = minIz; iz <= maxIz; iz++) {
    for (let ix = minIx; ix <= maxIx; ix++) {
      const cell = getOrGenerateMonolithCell(arenaId, ix, iz, seed);
      for (let k = 0; k < cell.count; k++) {
        const m = cell.items[k];
        const dx = m.x - cx;
        const dz = m.z - cz;
        const maxR = rangeMeters + m.radius + 5;
        if (dx * dx + dz * dz > maxR * maxR) continue;
        if (out) {
          let obj = _rendererMonolithsPool[poolIdx];
          if (!obj) {
            obj = {
              id: m.id,
              kind: m.kind,
              x: m.x,
              z: m.z,
              radius: m.radius,
              height: m.height,
              yaw: m.yaw,
            };
            _rendererMonolithsPool[poolIdx] = obj;
          } else {
            obj.id = m.id;
            obj.kind = m.kind;
            obj.x = m.x;
            obj.z = m.z;
            obj.radius = m.radius;
            obj.height = m.height;
            obj.yaw = m.yaw;
          }
          poolIdx++;
          target.push(obj);
        } else {
          target.push({
            id: m.id,
            kind: m.kind,
            x: m.x,
            z: m.z,
            radius: m.radius,
            height: m.height,
            yaw: m.yaw,
          });
        }
      }
    }
  }
  return target;
}

export function resolveCircleMonoliths(
  arenaId: SpawnArenaId,
  x: number,
  z: number,
  radius: number,
  seed: number,
  out?: ArenaConstrainResult
): ArenaConstrainResult {
  if (getMonolithArenaTag(arenaId) === 0) {
    if (out) {
      out.x = x;
      out.z = z;
      out.hit = false;
      out.nx = 0;
      out.nz = 0;
      return out;
    }
    return { x, z, hit: false, nx: 0, nz: 0 };
  }

  const reach = radius + MAX_MONOLITH_RADIUS + 2.0 + MAX_CELL_MONOLITH_EXTENT;
  const minIx = Math.floor((x - reach) / MONOLITH_MACRO_CELL);
  const maxIx = Math.floor((x + reach) / MONOLITH_MACRO_CELL);
  const minIz = Math.floor((z - reach) / MONOLITH_MACRO_CELL);
  const maxIz = Math.floor((z + reach) / MONOLITH_MACRO_CELL);

  let rx = x;
  let rz = z;
  let hit = false;
  let outNx = 0;
  let outNz = 0;

  for (let pass = 0; pass < 2; pass++) {
    for (let iz = minIz; iz <= maxIz; iz++) {
      for (let ix = minIx; ix <= maxIx; ix++) {
        const cell = getOrGenerateMonolithCell(arenaId, ix, iz, seed);
        for (let i = 0; i < cell.count; i++) {
          const m = cell.items[i];
          const minR = radius + m.radius;
          const dx = rx - m.x;
          const dz = rz - m.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < minR * minR) {
            hit = true;
            if (dSq > 0.00001) {
              const d = Math.sqrt(dSq);
              const nx = dx / d;
              const nz = dz / d;
              const push = minR - d;
              rx += nx * push;
              rz += nz * push;
              outNx = nx;
              outNz = nz;
            } else {
              rx = m.x + minR;
              rz = m.z;
              outNx = 1;
              outNz = 0;
            }
          }
        }
      }
    }
  }

  if (out) {
    out.x = rx;
    out.z = rz;
    out.hit = hit;
    out.nx = outNx;
    out.nz = outNz;
    return out;
  }
  return { x: rx, z: rz, hit, nx: outNx, nz: outNz };
}

export function raycastMonoliths(
  arenaId: SpawnArenaId,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  seed: number,
  padRadius = 0.08,
  out?: ColumnRaycastResult
): ColumnRaycastResult {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const segLen = Math.hypot(dx, dz);
  if (segLen < 0.0001 || getMonolithArenaTag(arenaId) === 0) {
    if (out) {
      out.hit = false;
      out.t = 1;
      out.dist = 0;
      out.x = x2;
      out.z = z2;
      out.nx = 0;
      out.nz = 0;
      return out;
    }
    return { hit: false, t: 1, dist: 0, x: x2, z: z2, nx: 0, nz: 0 };
  }

  const segMinX = (x1 < x2 ? x1 : x2) - padRadius;
  const segMaxX = (x1 > x2 ? x1 : x2) + padRadius;
  const segMinZ = (z1 < z2 ? z1 : z2) - padRadius;
  const segMaxZ = (z1 > z2 ? z1 : z2) + padRadius;

  const cellPad = MAX_CELL_MONOLITH_EXTENT + padRadius;
  const minIx = Math.floor((segMinX - cellPad) / MONOLITH_MACRO_CELL);
  const maxIx = Math.floor((segMaxX + cellPad) / MONOLITH_MACRO_CELL);
  const minIz = Math.floor((segMinZ - cellPad) / MONOLITH_MACRO_CELL);
  const maxIz = Math.floor((segMaxZ + cellPad) / MONOLITH_MACRO_CELL);

  let bestT = 1.0;
  let hit = false;
  let bestNx = 0;
  let bestNz = 0;
  const a = dx * dx + dz * dz;

  for (let iz = minIz; iz <= maxIz; iz++) {
    for (let ix = minIx; ix <= maxIx; ix++) {
      const cell = getOrGenerateMonolithCell(arenaId, ix, iz, seed);
      for (let i = 0; i < cell.count; i++) {
        const m = cell.items[i];
        const r = m.radius + padRadius;
        if (m.x + r < segMinX || m.x - r > segMaxX || m.z + r < segMinZ || m.z - r > segMaxZ) {
          continue;
        }
        const fx = x1 - m.x;
        const fz = z1 - m.z;
        const b = 2 * (fx * dx + fz * dz);
        const c = fx * fx + fz * fz - r * r;
        if (c <= 0) {
          // Segment starts inside obstacle
          const d = Math.hypot(fx, fz) || 1;
          bestT = 0;
          hit = true;
          bestNx = fx / d;
          bestNz = fz / d;
          break;
        }
        const disc = b * b - 4 * a * c;
        if (disc < 0) continue;
        const sqrtDisc = Math.sqrt(disc);
        const t = (-b - sqrtDisc) / (2 * a);
        if (t >= 0 && t < bestT) {
          bestT = t;
          hit = true;
          const hx = x1 + dx * t;
          const hz = z1 + dz * t;
          const nLen = Math.hypot(hx - m.x, hz - m.z) || 1;
          bestNx = (hx - m.x) / nLen;
          bestNz = (hz - m.z) / nLen;
        }
      }
      if (hit && bestT === 0) break;
    }
    if (hit && bestT === 0) break;
  }

  const hx = x1 + dx * bestT;
  const hz = z1 + dz * bestT;
  const dist = segLen * bestT;
  if (out) {
    out.hit = hit;
    out.t = bestT;
    out.dist = dist;
    out.x = hx;
    out.z = hz;
    out.nx = bestNx;
    out.nz = bestNz;
    return out;
  }
  return { hit, t: bestT, dist, x: hx, z: hz, nx: bestNx, nz: bestNz };
}

export function raycastArenaObstacles(
  arenaId: SpawnArenaId,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  seed: number,
  padRadius = 0.08,
  out?: ColumnRaycastResult
): ColumnRaycastResult {
  if (arenaId === 'columns_zone') {
    return raycastColumns(x1, z1, x2, z2, seed, padRadius, out);
  }
  if (arenaId === 'fog_desert' || arenaId === 'abyss' || arenaId === 'colossal_island') {
    return raycastMonoliths(arenaId, x1, z1, x2, z2, seed, padRadius, out);
  }
  if (out) {
    out.hit = false;
    out.t = 1;
    out.dist = 0;
    out.x = x2;
    out.z = z2;
    out.nx = 0;
    out.nz = 0;
    return out;
  }
  return { hit: false, t: 1, dist: 0, x: x2, z: z2, nx: 0, nz: 0 };
}

/**
 * Resolves circle overlap ONLY against vertical solid obstacles (pylons & faction monoliths),
 * never against floor chasms — used by projectiles flying over colossal_island voids.
 */
export function resolveCircleArenaObstacles(
  arenaId: SpawnArenaId,
  x: number,
  z: number,
  radius: number,
  seed: number,
  out?: ArenaConstrainResult
): ArenaConstrainResult {
  if (arenaId === 'columns_zone') {
    return resolveCircleColumns(x, z, radius, seed, out);
  }
  if (arenaId === 'fog_desert' || arenaId === 'abyss' || arenaId === 'colossal_island') {
    return resolveCircleMonoliths(arenaId, x, z, radius, seed, out);
  }
  if (out) {
    out.x = x;
    out.z = z;
    out.hit = false;
    out.nx = 0;
    out.nz = 0;
    return out;
  }
  return { x, z, hit: false, nx: 0, nz: 0 };
}

export function constrainToArena(
  arenaId: SpawnArenaId,
  x: number,
  z: number,
  _prevX: number,
  _prevZ: number,
  radius: number,
  seed: number,
  out?: ArenaConstrainResult
): ArenaConstrainResult {
  if (arenaId === 'columns_zone') {
    return resolveCircleColumns(x, z, radius, seed, out);
  }
  if (arenaId === 'fog_desert' || arenaId === 'abyss') {
    return resolveCircleMonoliths(arenaId, x, z, radius, seed, out);
  }
  if (arenaId === 'colossal_island') {
    const monoRes = resolveCircleMonoliths('colossal_island', x, z, radius, seed, _colossalMonolithTmp);
    const margin = Math.max(0.45, radius * 0.65);
    let rx = monoRes.x;
    let rz = monoRes.z;
    let hit = monoRes.hit;
    let outNx = monoRes.nx;
    let outNz = monoRes.nz;

    // Smooth analytical gradient projection -> frictionless 360° sliding along every curved hole rim!
    for (let iter = 0; iter < 5; iter++) {
      const fg = colossalHoleFieldAndGrad(rx, rz, seed, _colossalFieldGradScratch);
      const gradLen = Math.max(0.055, Math.hypot(fg.gx, fg.gz));
      const d = (fg.f - COLOSSAL_HOLE_THRESHOLD) / gradLen;
      const pen = d + margin;
      if (pen <= 0) break;

      hit = true;
      const inNx = -fg.gx / gradLen;
      const inNz = -fg.gz / gradLen;
      rx += inNx * (pen + 0.02);
      rz += inNz * (pen + 0.02);
      outNx = inNx;
      outNz = inNz;
    }

    // Hard anti-void guard: skip when !hit (iter 0 already proved d <= -margin < -margin * 0.5)
    if (hit && colossalTerrainSDF(rx, rz, seed) > -margin * 0.5 && isOnColossalTerrain(_prevX, _prevZ, margin * 0.4, seed)) {
      rx = _prevX;
      rz = _prevZ;
      hit = true;
    }

    if (out) {
      out.x = rx;
      out.z = rz;
      out.hit = hit;
      out.nx = outNx;
      out.nz = outNz;
      return out;
    }
    return { x: rx, z: rz, hit, nx: outNx, nz: outNz };
  }
  if (out) {
    out.x = x;
    out.z = z;
    out.hit = false;
    out.nx = 0;
    out.nz = 0;
    return out;
  }
  return { x, z, hit: false, nx: 0, nz: 0 };
}

/**
 * Lightweight multi-step contour-following mini-pathfinder for Colossal Island:
 * evaluates clear ray, analytical hole-rim tangents, and multi-hop detour arcs in both directions
 * with persistent side preference so enemies smoothly route around huge abyssal holes without getting stuck.
 */
export function computeColossalSteeringTarget(
  ex: number,
  ez: number,
  px: number,
  pz: number,
  seed: number,
  preferredSide = 0,
  stuckMode = false,
  out?: ColossalSteeringResult
): ColossalSteeringResult {
  const dx = px - ex;
  const dz = pz - ez;
  const distSq = dx * dx + dz * dz;
  if (distSq < 2.25) {
    if (out) {
      out.tx = px;
      out.tz = pz;
      out.chosenSide = 0;
      out.detouring = false;
      return out;
    }
    return { tx: px, tz: pz, chosenSide: 0, detouring: false };
  }

  const dist = Math.sqrt(distSq);
  const baseAng = Math.atan2(dz, dx);
  const checkDist = Math.min(dist, 9.5);
  let directClear = !stuckMode;
  if (directClear) {
    const cosB = Math.cos(baseAng);
    const sinB = Math.sin(baseAng);
    for (let s = 1; s <= 3; s++) {
      const f = (s / 3) * checkDist;
      if (!isOnColossalTerrain(ex + cosB * f, ez + sinB * f, 0.72, seed)) {
        directClear = false;
        break;
      }
    }
  }

  if (directClear) {
    if (out) {
      out.tx = px;
      out.tz = pz;
      out.chosenSide = 0;
      out.detouring = false;
      return out;
    }
    return { tx: px, tz: pz, chosenSide: 0, detouring: false };
  }

  const stepLen = 4.4;
  const probeAngles = stuckMode ? PROBE_ANGLES_STUCK : PROBE_ANGLES_NORMAL;
  let leftTx = ex;
  let leftTz = ez;
  let leftScore = 0;
  let rightTx = ex;
  let rightTz = ez;
  let rightScore = 0;

  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const side = sideIdx === 0 ? 1 : -1;
    let cx = ex;
    let cz = ez;
    let firstX = ex;
    let firstZ = ez;
    let curAng = baseAng;
    let validSteps = 0;

    for (let hop = 0; hop < 5; hop++) {
      const toPlayerAng = Math.atan2(pz - cz, px - cx);
      const baseHopAng = hop === 0 ? curAng : toPlayerAng;
      let moved = false;

      if (hop >= 1) {
        const cosP = Math.cos(toPlayerAng);
        const sinP = Math.sin(toPlayerAng);
        const mx = cx + cosP * (stepLen * 0.5);
        const mz = cz + sinP * (stepLen * 0.5);
        const nx = cx + cosP * stepLen;
        const nz = cz + sinP * stepLen;
        if (
          isOnColossalTerrain(nx, nz, 0.65, seed) &&
          isOnColossalTerrain(mx, mz, 0.65, seed)
        ) {
          cx = nx;
          cz = nz;
          curAng = toPlayerAng;
          validSteps++;
          moved = true;
        }
      }

      if (!moved) {
        for (let p = 0; p < probeAngles.length; p++) {
          const a = baseHopAng + side * probeAngles[p];
          const cosA = Math.cos(a);
          const sinA = Math.sin(a);
          const mx = cx + cosA * (stepLen * 0.52);
          const mz = cz + sinA * (stepLen * 0.52);
          const nx = cx + cosA * stepLen;
          const nz = cz + sinA * stepLen;
          if (
            isOnColossalTerrain(nx, nz, 0.65, seed) &&
            isOnColossalTerrain(mx, mz, 0.65, seed)
          ) {
            cx = nx;
            cz = nz;
            curAng = a;
            if (hop === 0) {
              firstX = nx;
              firstZ = nz;
            }
            validSteps++;
            moved = true;
            break;
          }
        }
      }
      if (!moved) break;
    }

    let tx: number;
    let tz: number;
    let score: number;
    if (validSteps === 0) {
      const fg = colossalHoleFieldAndGrad(ex, ez, seed, _colossalFieldGradScratch);
      const gx = fg.gx;
      const gz = fg.gz;
      const gLen = Math.hypot(gx, gz) || 1;
      const tangX = (-gz / gLen) * side;
      const tangZ = (gx / gLen) * side;
      const outX = -gx / gLen;
      const outZ = -gz / gLen;
      tx = ex + (tangX * 0.88 + outX * 0.45) * 5.0;
      tz = ez + (tangZ * 0.88 + outZ * 0.45) * 5.0;
      score = Math.hypot(px - tx, pz - tz) + 22;
    } else {
      tx = firstX;
      tz = firstZ;
      score =
        Math.hypot(px - cx, pz - cz) -
        validSteps * 2.4 -
        (preferredSide === side ? 4.8 : 0);
    }

    if (side === 1) {
      leftTx = tx;
      leftTz = tz;
      leftScore = score;
    } else {
      rightTx = tx;
      rightTz = tz;
      rightScore = score;
    }
  }

  const chosenTx = leftScore <= rightScore ? leftTx : rightTx;
  const chosenTz = leftScore <= rightScore ? leftTz : rightTz;
  const chosenSide = leftScore <= rightScore ? 1 : -1;

  if (out) {
    out.tx = chosenTx;
    out.tz = chosenTz;
    out.chosenSide = chosenSide;
    out.detouring = true;
    return out;
  }
  return { tx: chosenTx, tz: chosenTz, chosenSide, detouring: true };
}
