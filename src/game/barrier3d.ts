import type { Enemy, UltimateVariantId, WeaponVariantId } from './types';
import type { SpatialHashGrid } from './spatialGrid';

export interface BarrierWallSegment {
  id: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  cx: number;
  cz: number;
  nx: number; // unit normal pointing OUTWARD (away from player anchor)
  nz: number;
  tx: number; // unit tangent from (x0,z0) -> (x1,z1)
  tz: number;
  length: number;
  halfThick: number;
  height: number;
  angle: number;
  life: number;
  maxLife: number;
  riseDuration: number;
  phase: 'rising' | 'active';
  riseProgress: number; // 0 -> 1 during rising, 1 during active
  damage: number;
  pulseTimer: number;
  areaMult?: number;
  isVisualOnly?: boolean;
  hitIds: Set<number>;
}

export interface BarrierLaserLink {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  damage: number;
  tickTimer: number;
}

export interface BarrierEnemyPushEvent {
  x: number;
  z: number;
  radius: number;
}

const OCTAGON_SIDES = 8;

function closestPointOnSegment(
  px: number,
  pz: number,
  x0: number,
  z0: number,
  x1: number,
  z1: number
): { qx: number; qz: number; t: number } {
  const sx = x1 - x0;
  const sz = z1 - z0;
  const lenSq = sx * sx + sz * sz;
  if (lenSq <= 1e-8) return { qx: x0, qz: z0, t: 0.5 };
  const t = Math.max(0, Math.min(1, ((px - x0) * sx + (pz - z0) * sz) / lenSq));
  return { qx: x0 + sx * t, qz: z0 + sz * t, t };
}

export class Barrier3DSystem {
  walls: BarrierWallSegment[] = [];
  links: BarrierLaserLink[] = [];
  private nextWallId = 1;
  private queryBuf: Enemy[] = [];
  private contactCooldowns = new Map<number, number>();

  clear() {
    this.walls.length = 0;
    this.links.length = 0;
    this.contactCooldowns.clear();
  }

  hasActiveWalls(): boolean {
    for (let i = 0; i < this.walls.length; i++) {
      if (!this.walls[i].isVisualOnly && this.walls[i].life > 0) return true;
    }
    return false;
  }

  cast(
    ox: number,
    oz: number,
    baseAngle: number,
    rank: number,
    baseDmg: number,
    areaMult: number,
    branch?: WeaponVariantId,
    ult?: UltimateVariantId,
    isVisualOnly = false
  ): boolean {
    const effRank = Math.max(1, Math.min(6, Math.round(rank)));
    const spread = Math.max(0.85, Math.min(2.5, areaMult));

    // Duration: 1.0s rise + 5.0s at rank 1 up to 10.0s at rank 6
    const riseDuration = 1.0;
    const activeDuration = 5.0 + (effRank - 1) * 1.0;
    const totalLife = riseDuration + activeDuration;

    const isCitadel = branch === 'barrier_var_citadel';
    const isPerimeter = branch === 'barrier_var_perimeter';
    const isPrismCage = ult === 'barrier_ult_prism_cage';

    let segmentCount = effRank; // 1..6 across ranks
    if (isCitadel || isPerimeter) segmentCount += 1;
    if (isPrismCage) segmentCount = OCTAGON_SIDES;
    segmentCount = Math.max(1, Math.min(OCTAGON_SIDES, segmentCount));

    const eruptionDmg = baseDmg * (1.85 + (effRank - 1) * 0.25) * (isCitadel ? 1.25 : 1.0);
    const height = (isCitadel ? 3.85 : 3.25) * Math.min(1.25, 0.95 + spread * 0.1);
    const halfThick = isCitadel ? 0.28 : 0.20;

    // Pick octagon indices around the player:
    // Either a contiguous multi-segment curved wall or split walls at distinct sectors around the player.
    const startIdx = Math.floor(Math.random() * OCTAGON_SIDES);
    const useContiguous =
      isPrismCage ||
      isCitadel ||
      (segmentCount >= 2 && !isPerimeter && Math.random() < 0.5);

    const chosenFaces: Array<{ faceIdx: number; groupId: number }> = [];
    if (isPrismCage) {
      for (let i = 0; i < OCTAGON_SIDES; i++) {
        chosenFaces.push({ faceIdx: (startIdx + i) % OCTAGON_SIDES, groupId: 0 });
      }
    } else if (useContiguous) {
      for (let i = 0; i < segmentCount; i++) {
        chosenFaces.push({ faceIdx: (startIdx + i) % OCTAGON_SIDES, groupId: 0 });
      }
    } else {
      // Split across multiple flanks around the octagon (creating separate walls forcing detours)
      const stride = Math.max(2, Math.floor(OCTAGON_SIDES / segmentCount));
      let cursor = startIdx;
      const used = new Set<number>();
      for (let i = 0; i < segmentCount; i++) {
        let f = cursor % OCTAGON_SIDES;
        while (used.has(f)) f = (f + 1) % OCTAGON_SIDES;
        used.add(f);
        const groupId = Math.floor(i / Math.max(1, Math.ceil(segmentCount / 3)));
        chosenFaces.push({ faceIdx: f, groupId });
        cursor += i % 2 === 1 ? stride : 1;
      }
    }

    // Group radius slightly randomized per contiguous wall / cluster around the player
    const groupRadii = new Map<number, number>();
    const rotOffset = baseAngle + (Math.random() - 0.5) * 0.45;
    const spawnedThisCast: BarrierWallSegment[] = [];

    for (let i = 0; i < chosenFaces.length; i++) {
      const { faceIdx, groupId } = chosenFaces[i];
      let ringR = groupRadii.get(groupId);
      if (ringR === undefined) {
        ringR = (5.4 + Math.random() * 3.1) * spread;
        groupRadii.set(groupId, ringR);
      }

      const faceAngle = rotOffset + (faceIdx * (Math.PI * 2)) / OCTAGON_SIDES;
      const nx = Math.cos(faceAngle); // outward away from (ox, oz)
      const nz = Math.sin(faceAngle);
      const tx = -nz;
      const tz = nx;

      // Octagon side half-length = R * tan(pi / 8) with slight 4% overlap so contiguous corners seal cleanly
      const halfLen = ringR * Math.tan(Math.PI / OCTAGON_SIDES) * 1.04;
      const cx = ox + nx * ringR;
      const cz = oz + nz * ringR;
      const x0 = cx - tx * halfLen;
      const z0 = cz - tz * halfLen;
      const x1 = cx + tx * halfLen;
      const z1 = cz + tz * halfLen;

      const seg: BarrierWallSegment = {
        id: this.nextWallId++,
        x0,
        z0,
        x1,
        z1,
        cx,
        cz,
        nx,
        nz,
        tx,
        tz,
        length: halfLen * 2,
        halfThick,
        height,
        angle: Math.atan2(tz, tx),
        life: totalLife,
        maxLife: totalLife,
        riseDuration,
        phase: 'rising',
        riseProgress: 0,
        damage: eruptionDmg,
        pulseTimer: 1.4,
        areaMult: spread,
        isVisualOnly,
        hitIds: new Set<number>(),
      };
      this.walls.push(seg);
      spawnedThisCast.push(seg);
    }

    // Prismatic Enclosure connects adjacent wall tips with laser cuts
    if (isPrismCage && !isVisualOnly && spawnedThisCast.length >= 2) {
      for (let i = 0; i < spawnedThisCast.length; i++) {
        const a = spawnedThisCast[i];
        const b = spawnedThisCast[(i + 1) % spawnedThisCast.length];
        this.links.push({
          x0: a.x1,
          z0: a.z1,
          x1: b.x0,
          z1: b.z0,
          damage: eruptionDmg * 0.45,
          tickTimer: 0.25,
        });
      }
    }

    return true;
  }

  update(
    dt: number,
    grid: SpatialHashGrid,
    _isHeavyEnemy: (e: Enemy) => boolean,
    onHit: (e: Enemy, damage: number, crit?: boolean) => void,
    onPulseRing?: (evt: BarrierEnemyPushEvent) => void,
    ult?: UltimateVariantId,
    reloadMult = 1
  ) {
    const isFortress = ult === 'barrier_ult_fortress';
    const effReload = Math.max(0.25, reloadMult);

    for (const [eid, rem] of this.contactCooldowns) {
      if (rem - dt * effReload <= 0) this.contactCooldowns.delete(eid);
      else this.contactCooldowns.set(eid, rem - dt * effReload);
    }

    for (let i = this.walls.length - 1; i >= 0; i--) {
      const w = this.walls[i];
      w.life -= dt;
      if (w.life <= 0) {
        this.walls.splice(i, 1);
        continue;
      }

      const age = w.maxLife - w.life;
      if (age < w.riseDuration) {
        w.phase = 'rising';
        w.riseProgress = Math.max(0, Math.min(1, age / w.riseDuration));
      } else {
        w.phase = 'active';
        w.riseProgress = 1;
      }

      if (w.isVisualOnly) continue;

      // Light contact damage for any enemy touching the barrier without pushing them back
      const near = grid.queryRadius(w.cx, w.cz, w.length * 0.58 + 1.8, this.queryBuf);
      for (let k = 0; k < near.length; k++) {
        const e = near[k];
        if (e.hp <= 0) continue;
        const { qx, qz } = closestPointOnSegment(e.x, e.z, w.x0, w.z0, w.x1, w.z1);
        const dx = e.x - qx;
        const dz = e.z - qz;
        const hitR = w.halfThick + e.radius + 0.22;
        if (dx * dx + dz * dz <= hitR * hitR) {
          if (w.phase === 'rising' && !w.hitIds.has(e.id)) {
            w.hitIds.add(e.id);
            this.contactCooldowns.set(e.id, 0.42);
            onHit(e, w.damage * 0.42, false);
          } else if (!this.contactCooldowns.has(e.id)) {
            this.contactCooldowns.set(e.id, 0.42);
            onHit(e, w.damage * 0.22, false);
          }
        }
      }

      // Seismic Bastion ultimate: periodic kinetic pulse from standing walls (no pushback)
      if (isFortress && w.phase === 'active' && w.life > 0.3) {
        w.pulseTimer -= dt * effReload;
        if (w.pulseTimer <= 0) {
          w.pulseTimer = 1.4;
          const areaScale = w.areaMult ?? 1;
          const pulseR = w.length * 0.52 + 2.4 * areaScale;
          const pulseNear = grid.queryRadius(w.cx, w.cz, pulseR, this.queryBuf);
          for (let k = 0; k < pulseNear.length; k++) {
            const e = pulseNear[k];
            if (e.hp <= 0) continue;
            onHit(e, w.damage * 0.58, false);
          }
          onPulseRing?.({ x: w.cx, z: w.cz, radius: 3.6 * areaScale });
        }
      }
    }

    // Clear links once local active walls expire (ignore remote visual-only walls)
    if (!this.hasActiveWalls()) {
      this.links.length = 0;
    } else if (this.links.length > 0 && ult === 'barrier_ult_prism_cage') {
      const linkPad = 0.55 * (this.walls[0]?.areaMult ?? 1);
      for (let i = 0; i < this.links.length; i++) {
        const lk = this.links[i];
        lk.tickTimer -= dt * effReload;
        if (lk.tickTimer <= 0) {
          lk.tickTimer = 0.25;
          const midX = (lk.x0 + lk.x1) * 0.5;
          const midZ = (lk.z0 + lk.z1) * 0.5;
          const halfSpan = Math.hypot(lk.x1 - lk.x0, lk.z1 - lk.z0) * 0.5;
          const near = grid.queryRadius(midX, midZ, halfSpan + 1.4 + linkPad, this.queryBuf);
          for (let k = 0; k < near.length; k++) {
            const e = near[k];
            if (e.hp <= 0) continue;
            const { qx, qz } = closestPointOnSegment(e.x, e.z, lk.x0, lk.z0, lk.x1, lk.z1);
            const dx = e.x - qx;
            const dz = e.z - qz;
            if (dx * dx + dz * dz <= (e.radius + linkPad) * (e.radius + linkPad)) {
              onHit(e, lk.damage, false);
            }
          }
        }
      }
    }
  }

  /**
   * Physical wall obstacle constraint for enemies: blocks straight passage and glides enemies
   * tangentially toward the wall ends so they must walk around the barrier to reach the player.
   */
  constrainEnemy(
    e: Enemy,
    prevX: number,
    prevZ: number,
    targetX: number,
    targetZ: number,
    dt: number
  ): void {
    if (this.walls.length === 0) return;

    for (let i = 0; i < this.walls.length; i++) {
      const w = this.walls[i];
      if (w.isVisualOnly || w.life <= 0.12) continue;
      const age = w.maxLife - w.life;
      if (age < 0.16) continue;

      const { qx, qz, t } = closestPointOnSegment(e.x, e.z, w.x0, w.z0, w.x1, w.z1);
      const dx = e.x - qx;
      const dz = e.z - qz;
      const minClear = w.halfThick + e.radius;
      const distSq = dx * dx + dz * dz;

      if (distSq < minClear * minClear) {
        const prevDot = (prevX - qx) * w.nx + (prevZ - qz) * w.nz;
        let outX: number;
        let outZ: number;
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const curDot = (dx / dist) * w.nx + (dz / dist) * w.nz;
          // Prevent tunneling from the far side to the player side when pressing hard
          if (prevDot > 0.05 && curDot < 0) {
            outX = w.nx;
            outZ = w.nz;
          } else if (prevDot < -0.05 && curDot > 0) {
            outX = -w.nx;
            outZ = -w.nz;
          } else {
            outX = dx / dist;
            outZ = dz / dist;
          }
        } else {
          outX = prevDot < 0 ? -w.nx : w.nx;
          outZ = prevDot < 0 ? -w.nz : w.nz;
        }

        e.x = qx + outX * (minClear + 0.02);
        e.z = qz + outZ * (minClear + 0.02);

        // Tangential detour steering around the closest / shortest end toward the player
        const toTargetX = targetX - e.x;
        const toTargetZ = targetZ - e.z;
        const tangentBias = toTargetX * w.tx + toTargetZ * w.tz;
        const slideSign = Math.abs(tangentBias) > 0.2 ? Math.sign(tangentBias) : t >= 0.5 ? 1 : -1;
        const detourStep = Math.min(0.45, Math.hypot(e.vx, e.vz) * dt * 0.85);
        e.x += w.tx * slideSign * detourStep;
        e.z += w.tz * slideSign * detourStep;
      }
    }
  }

  /**
   * Tests a moving projectile against all standing 3D barriers and ricochets velocity across
   * the wall normal when intersecting. Returns the hit wall id if bounced, else 0.
   */
  resolveProjectileRicochet(
    p: {
      x: number;
      z: number;
      vx: number;
      vz: number;
      radius: number;
      lastBarrierWallId?: number;
      barrierBounceCooldown?: number;
    },
    prevX: number,
    prevZ: number,
    speedMult = 1.0
  ): { hit: boolean; wallId: number; qx: number; qz: number; nx: number; nz: number } {
    if (this.walls.length === 0 || (p.barrierBounceCooldown ?? 0) > 0) {
      return { hit: false, wallId: 0, qx: 0, qz: 0, nx: 0, nz: 0 };
    }

    for (let i = 0; i < this.walls.length; i++) {
      const w = this.walls[i];
      if (w.isVisualOnly || w.life <= 0.12) continue;
      if (p.lastBarrierWallId === w.id) continue;
      const age = w.maxLife - w.life;
      if (age < 0.22) continue;

      const { qx, qz } = closestPointOnSegment(p.x, p.z, w.x0, w.z0, w.x1, w.z1);
      const dx = p.x - qx;
      const dz = p.z - qz;
      const clear = w.halfThick + p.radius;
      if (dx * dx + dz * dz <= clear * clear) {
        const prevDot = (prevX - qx) * w.nx + (prevZ - qz) * w.nz;
        let hitNx = prevDot < 0 ? -w.nx : w.nx;
        let hitNz = prevDot < 0 ? -w.nz : w.nz;

        // If approaching near segment endcap, reflect off capsule normal smoothly
        const curDistSq = dx * dx + dz * dz;
        if (curDistSq > 1e-6) {
          const curDist = Math.sqrt(curDistSq);
          const candNx = dx / curDist;
          const candNz = dz / curDist;
          if (candNx * prevDot * w.nx + candNz * prevDot * w.nz >= 0) {
            hitNx = candNx;
            hitNz = candNz;
          }
        }

        const vDotN = p.vx * hitNx + p.vz * hitNz;
        if (vDotN < 0) {
          p.vx = (p.vx - 2 * vDotN * hitNx) * speedMult;
          p.vz = (p.vz - 2 * vDotN * hitNz) * speedMult;
        } else {
          // Ensure projectile moves outward away from wall even on grazing parallel entry
          const spd = Math.hypot(p.vx, p.vz) || 24;
          p.vx = (p.vx + hitNx * spd * 0.5) * speedMult;
          p.vz = (p.vz + hitNz * spd * 0.5) * speedMult;
        }
        p.x = qx + hitNx * (clear + 0.08);
        p.z = qz + hitNz * (clear + 0.08);
        p.lastBarrierWallId = w.id;
        p.barrierBounceCooldown = 0.06;
        return { hit: true, wallId: w.id, qx, qz, nx: hitNx, nz: hitNz };
      }
    }
    return { hit: false, wallId: 0, qx: 0, qz: 0, nx: 0, nz: 0 };
  }
}
