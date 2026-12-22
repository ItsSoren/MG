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
  hp: number;
  maxHp: number;
  damageFlash: number;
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
  wallAId: number;
  wallBId: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  damage: number;
  tickTimer: number;
  life: number;
  maxLife: number;
  riseDuration: number;
  areaMult: number;
  isVisualOnly?: boolean;
}

export interface BarrierEnemyPushEvent {
  x: number;
  z: number;
  radius: number;
}

export interface BarrierWallShatterEvent {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  cx: number;
  cz: number;
  nx: number;
  nz: number;
  length: number;
  height: number;
}

export interface BarrierMirrorPulseEvent {
  wallId: number;
  x: number;
  z: number;
  nx: number;
  nz: number;
  target: Enemy;
  damage: number;
  areaMult: number;
}

const DECAGON_SIDES = 10;
const MAX_STANDARD_SEGMENTS = 6;
const ULTIMATE_ARC_SEGMENTS = 8;

// Precomputed evenly-spaced dispersed decagon face layouts (1..8 segments on a 10-sided ring)
const DISPERSED_FACE_PATTERNS: Record<number, readonly number[]> = {
  1: [0],
  2: [0, 5],
  3: [0, 3, 7],
  4: [0, 2, 5, 7],
  5: [0, 2, 4, 6, 8],
  6: [0, 1, 3, 5, 6, 8],
  7: [0, 1, 2, 4, 5, 7, 8],
  8: [0, 1, 2, 3, 5, 6, 7, 8],
};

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
  private fallbackState = 0x3b47c29f;

  private nextFallbackRand(): number {
    this.fallbackState = (this.fallbackState + 0x6d2b79f5) | 0;
    let t = Math.imul(this.fallbackState ^ (this.fallbackState >>> 15), 1 | this.fallbackState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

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
    isVisualOnly = false,
    durationMult = 1,
    rng?: () => number
  ): boolean {
    const rand = rng ?? (() => this.nextFallbackRand());
    const effRank = Math.max(1, Math.min(6, Math.round(rank)));
    const spread = Math.max(0.85, Math.min(2.5, areaMult));
    const durScale = Math.max(0.8, Math.min(2.2, durationMult));

    // Duration: 1.0s rise + 5.0s at rank 1 up to 10.0s at rank 6 (scaled by Zone Mastery durationBonus)
    const riseDuration = 1.0;
    const activeDuration = (5.0 + (effRank - 1) * 1.0) * durScale;
    const totalLife = riseDuration + activeDuration;

    const isCitadel = branch === 'barrier_var_citadel';
    const isPerimeter = branch === 'barrier_var_perimeter';
    const isPrismCage = ult === 'barrier_ult_prism_cage';

    // Circular 10-sided decagon arc: max 6 segments standard, 8 segments with Prism Cage ultimate
    let segmentCount = Math.min(MAX_STANDARD_SEGMENTS, effRank + 1);
    if (isCitadel || isPerimeter) segmentCount = Math.min(MAX_STANDARD_SEGMENTS, segmentCount + 1);
    if (isPrismCage) segmentCount = ULTIMATE_ARC_SEGMENTS;
    segmentCount = Math.max(1, Math.min(isPrismCage ? ULTIMATE_ARC_SEGMENTS : MAX_STANDARD_SEGMENTS, segmentCount));

    // Destructible barrier HP: 140 HP at rank 1 + 140 HP per rank (Citadel reinforces wall HP by +35%)
    // Note: player projectiles only ricochet off barriers and NEVER damage wall HP.
    const wallMaxHp = Math.round(effRank * 140 * (isCitadel ? 1.35 : 1.0));
    const isMirror = ult === 'barrier_ult_mirror';
    const eruptionDmg =
      baseDmg *
      (1.85 + (effRank - 1) * 0.25) *
      (isCitadel ? 1.25 : 1.0) *
      (isMirror ? 1.2 : isPrismCage ? 1.18 : 1.0);
    const height = (isCitadel ? 3.95 : 3.25) * Math.min(1.25, 0.95 + spread * 0.1);
    const halfThick = isCitadel ? 0.28 : 0.20;

    // Pick decagon face indices cleanly:
    // - Prism Cage: dramatic 8/10 circular arc (nearly closed ring, intentional 2-segment gap)
    // - Citadel & contiguous casts: welded curved arc centered on baseAngle (facing nearest threat)
    // - Perimeter / split casts: evenly spaced distinct flank walls on the 10-sided circle
    const useContiguous =
      isPrismCage ||
      isCitadel ||
      segmentCount === 1 ||
      (!isPerimeter && rand() < 0.72);

    const chosenFaces: Array<{ faceIdx: number; groupId: number }> = [];
    let rotOffset = baseAngle;

    if (isPrismCage) {
      const centerShift = ((ULTIMATE_ARC_SEGMENTS - 1) * 0.5 * (Math.PI * 2)) / DECAGON_SIDES;
      rotOffset = baseAngle - centerShift;
      for (let i = 0; i < ULTIMATE_ARC_SEGMENTS; i++) {
        chosenFaces.push({ faceIdx: i, groupId: 0 });
      }
    } else if (useContiguous) {
      // Center the contiguous curved arc around baseAngle so the rampart rises facing oncoming enemies
      const centerShift = ((segmentCount - 1) * 0.5 * (Math.PI * 2)) / DECAGON_SIDES;
      rotOffset = baseAngle - centerShift + (rand() - 0.5) * 0.16;
      for (let i = 0; i < segmentCount; i++) {
        chosenFaces.push({ faceIdx: i, groupId: 0 });
      }
    } else {
      const pattern = DISPERSED_FACE_PATTERNS[segmentCount] ?? DISPERSED_FACE_PATTERNS[4];
      const faceSet = new Set<number>(pattern);
      rotOffset = baseAngle + (rand() - 0.5) * 0.35;
      // Assign connected contiguous runs the SAME groupId so adjacent corners seal flush with identical ringR
      const sorted = [...pattern].sort((a, b) => a - b);
      const groupByFace = new Map<number, number>();
      let nextGroup = 0;
      for (let i = 0; i < sorted.length; i++) {
        const f = sorted[i];
        const prev = (f + DECAGON_SIDES - 1) % DECAGON_SIDES;
        if (i > 0 && sorted[i - 1] === prev) {
          groupByFace.set(f, groupByFace.get(prev)!);
        } else {
          groupByFace.set(f, nextGroup++);
        }
      }
      // Wrap-around check: if last face and face 0 are both present, weld them to group 0 so corners match!
      if (faceSet.has(0) && faceSet.has(DECAGON_SIDES - 1)) {
        const gLast = groupByFace.get(DECAGON_SIDES - 1)!;
        const g0 = groupByFace.get(0)!;
        if (gLast !== g0) {
          for (const [f, g] of groupByFace) {
            if (g === gLast) groupByFace.set(f, g0);
          }
        }
      }
      for (let i = 0; i < sorted.length; i++) {
        const f = sorted[i];
        chosenFaces.push({ faceIdx: f, groupId: groupByFace.get(f)! });
      }
    }

    const groupRadii = new Map<number, number>();
    const spawnedThisCast: BarrierWallSegment[] = [];

    for (let i = 0; i < chosenFaces.length; i++) {
      const { faceIdx, groupId } = chosenFaces[i];
      let ringR = groupRadii.get(groupId);
      if (ringR === undefined) {
        ringR = isPrismCage
          ? (6.6 + rand() * 1.1) * spread
          : (5.8 + rand() * 2.2) * spread;
        groupRadii.set(groupId, ringR);
      }

      const faceAngle = rotOffset + (faceIdx * (Math.PI * 2)) / DECAGON_SIDES;
      const nx = Math.cos(faceAngle); // outward away from (ox, oz)
      const nz = Math.sin(faceAngle);
      const tx = -nz;
      const tz = nx;

      // Prism Cage leaves clean optical laser-gate seams along the 8/10 circular arc;
      // normal/Citadel/Perimeter walls overlap slightly (3%) so contiguous decagon joints seal smoothly.
      const edgeFill = isPrismCage ? 0.70 : 1.03;
      const halfLen = ringR * Math.tan(Math.PI / DECAGON_SIDES) * edgeFill;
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
        hp: wallMaxHp,
        maxHp: wallMaxHp,
        damageFlash: 0,
        life: totalLife,
        maxLife: totalLife,
        riseDuration,
        phase: 'rising',
        riseProgress: 0,
        damage: eruptionDmg,
        // Stagger Fortress seismic pulses across walls so waves ripple crisply shortly after emergence
        pulseTimer: 0.35 + (i % 4) * 0.22,
        areaMult: spread,
        isVisualOnly,
        hitIds: new Set<number>(),
      };
      this.walls.push(seg);
      spawnedThisCast.push(seg);
    }

    // Prismatic Enclosure connects adjacent wall pillars with visible volumetric laser gates
    if (isPrismCage && spawnedThisCast.length >= 2) {
      for (let i = 0; i < spawnedThisCast.length; i++) {
        const a = spawnedThisCast[i];
        const b = spawnedThisCast[(i + 1) % spawnedThisCast.length];
        this.links.push({
          wallAId: a.id,
          wallBId: b.id,
          x0: a.x1,
          z0: a.z1,
          x1: b.x0,
          z1: b.z0,
          damage: eruptionDmg * 0.48,
          tickTimer: 0.25,
          life: totalLife,
          maxLife: totalLife,
          riseDuration,
          areaMult: spread,
          isVisualOnly,
        });
      }
    }

    return true;
  }

  private removeLinksForWall(wallId: number) {
    for (let i = this.links.length - 1; i >= 0; i--) {
      if (this.links[i].wallAId === wallId || this.links[i].wallBId === wallId) {
        this.links.splice(i, 1);
      }
    }
  }

  private emitShatter(w: BarrierWallSegment, onWallShatter?: (evt: BarrierWallShatterEvent) => void) {
    this.removeLinksForWall(w.id);
    onWallShatter?.({
      x0: w.x0,
      z0: w.z0,
      x1: w.x1,
      z1: w.z1,
      cx: w.cx,
      cz: w.cz,
      nx: w.nx,
      nz: w.nz,
      length: w.length,
      height: w.height,
    });
  }

  /**
   * Inflicts damage to a specific standing barrier wall (e.g., from an enemy orb impact).
   * Returns true if the wall shattered into shards.
   */
  damageWallById(
    wallId: number,
    amount: number,
    onWallShatter?: (evt: BarrierWallShatterEvent) => void
  ): boolean {
    if (amount <= 0) return false;
    for (let i = this.walls.length - 1; i >= 0; i--) {
      const w = this.walls[i];
      if (w.id !== wallId || w.isVisualOnly) continue;
      w.hp -= amount;
      w.damageFlash = 1.0;
      if (w.hp <= 0) {
        w.hp = 0;
        this.walls.splice(i, 1);
        this.emitShatter(w, onWallShatter);
        return true;
      }
      return false;
    }
    return false;
  }

  update(
    dt: number,
    grid: SpatialHashGrid,
    isHeavyEnemy: (e: Enemy) => boolean,
    onHit: (e: Enemy, damage: number, crit?: boolean) => void,
    onPulseRing?: (evt: BarrierEnemyPushEvent) => void,
    ult?: UltimateVariantId,
    reloadMult = 1,
    onWallShatter?: (evt: BarrierWallShatterEvent) => void,
    onMirrorPulse?: (evt: BarrierMirrorPulseEvent) => void
  ) {
    const isFortress = ult === 'barrier_ult_fortress';
    const isMirror = ult === 'barrier_ult_mirror';
    const effReload = Math.max(0.25, reloadMult);

    for (const [eid, rem] of this.contactCooldowns) {
      if (rem - dt * effReload <= 0) this.contactCooldowns.delete(eid);
      else this.contactCooldowns.set(eid, rem - dt * effReload);
    }

    for (let i = this.walls.length - 1; i >= 0; i--) {
      const w = this.walls[i];
      w.life -= dt;
      if (w.damageFlash > 0) {
        w.damageFlash = Math.max(0, w.damageFlash - dt * 5.2);
      }
      if (w.life <= 0) {
        this.removeLinksForWall(w.id);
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

      // Contact tick: light barrier damage to touching enemies without knockback,
      // while enemies batter the wall's HP until it shatters into shards!
      const near = grid.queryRadius(w.cx, w.cz, w.length * 0.58 + 1.8, this.queryBuf);
      let wallBroken = false;
      for (let k = 0; k < near.length; k++) {
        const e = near[k];
        if (e.hp <= 0) continue;
        const { qx, qz } = closestPointOnSegment(e.x, e.z, w.x0, w.z0, w.x1, w.z1);
        const dx = e.x - qx;
        const dz = e.z - qz;
        const hitR = w.halfThick + e.radius + 0.22;
        if (dx * dx + dz * dz <= hitR * hitR) {
          let dealtContact = false;
          if (w.phase === 'rising' && !w.hitIds.has(e.id)) {
            w.hitIds.add(e.id);
            this.contactCooldowns.set(e.id, 0.32);
            onHit(e, w.damage * 0.95, false);
            dealtContact = true;
          } else if (!this.contactCooldowns.has(e.id)) {
            this.contactCooldowns.set(e.id, 0.32);
            onHit(e, w.damage * 0.52, false);
            dealtContact = true;
          }

          // Enemy batters the standing barrier wall; bosses crush walls faster
          if (dealtContact && e.hp > 0) {
            const enemySwing = Math.max(4, e.damage || 8) * (e.isBoss ? 1.65 : e.isElite ? 1.25 : 1.0);
            w.hp -= enemySwing;
            w.damageFlash = 1.0;
            if (w.hp <= 0) {
              w.hp = 0;
              this.walls.splice(i, 1);
              this.emitShatter(w, onWallShatter);
              wallBroken = true;
              break;
            }
          }
        }
      }
      if (wallBroken) continue;

      // Seismic Bastion ultimate: periodic kinetic shockwaves pushing back & damaging nearby foes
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
            const push = isHeavyEnemy(e) ? 0.65 : 2.15;
            const pdx = e.x - w.cx;
            const pdz = e.z - w.cz;
            const pd = Math.hypot(pdx, pdz);
            const dirX = pd > 0.15 ? pdx / pd : w.nx;
            const dirZ = pd > 0.15 ? pdz / pd : w.nz;
            e.x += dirX * push;
            e.z += dirZ * push;
          }
          onPulseRing?.({ x: w.cx, z: w.cz, radius: pulseR });
        }
      }

      // Refractive Wall (barrier_ult_mirror): actively refracts ambient light into counter-lances at nearby threats
      if (isMirror && onMirrorPulse && w.phase === 'active' && w.life > 0.25) {
        w.pulseTimer -= dt * effReload;
        if (w.pulseTimer <= 0) {
          w.pulseTimer = 0.85;
          const areaScale = w.areaMult ?? 1;
          const scanR = 16 * areaScale;
          const tgt = grid.queryNearest(w.cx, w.cz, scanR);
          if (tgt && tgt.hp > 0) {
            onMirrorPulse({
              wallId: w.id,
              x: w.cx + w.nx * 0.35,
              z: w.cz + w.nz * 0.35,
              nx: w.nx,
              nz: w.nz,
              target: tgt,
              damage: w.damage * 0.52,
              areaMult: areaScale,
            });
          }
        }
      }
    }

    // Update Prismatic Enclosure laser links individually with clean lifecycle & rise gating
    for (let i = this.links.length - 1; i >= 0; i--) {
      const lk = this.links[i];
      lk.life -= dt;
      if (lk.life <= 0) {
        this.links.splice(i, 1);
        continue;
      }
      if (lk.isVisualOnly) continue;
      const age = lk.maxLife - lk.life;
      if (age < lk.riseDuration * 0.75) continue;

      lk.tickTimer -= dt * effReload;
      if (lk.tickTimer <= 0) {
        lk.tickTimer = 0.25;
        const linkPad = 0.55 * lk.areaMult;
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

  /**
   * Tests a 2D segment (x1,z1) -> (x2,z2) against every standing barrier wall OBB (expanded by padding).
   * Used to clip hostile lasers, intercept enemy projectiles/lobs, and block hostile explosions behind walls.
   */
  clipSegment(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    padding = 0.08,
    maxWallHeightCheck?: number
  ): { hit: boolean; wallId: number; t: number; x: number; z: number; nx: number; nz: number } {
    if (this.walls.length === 0) {
      return { hit: false, wallId: 0, t: 1, x: x2, z: z2, nx: 0, nz: 0 };
    }
    const dx = x2 - x1;
    const dz = z2 - z1;
    let bestT = Infinity;
    let bestWallId = 0;
    let bestNx = 0;
    let bestNz = 0;

    for (let i = 0; i < this.walls.length; i++) {
      const w = this.walls[i];
      if (w.isVisualOnly || w.life <= 0.12) continue;
      const age = w.maxLife - w.life;
      if (age < 0.16) continue;
      if (maxWallHeightCheck !== undefined && maxWallHeightCheck > w.height * w.riseProgress + 0.65) {
        continue;
      }

      // Transform segment into wall local frame: u along tangent, v along outward normal
      const relX = x1 - w.cx;
      const relZ = z1 - w.cz;
      const u0 = relX * w.tx + relZ * w.tz;
      const v0 = relX * w.nx + relZ * w.nz;
      const du = dx * w.tx + dz * w.tz;
      const dv = dx * w.nx + dz * w.nz;

      const halfU = w.length * 0.5 + padding;
      const halfV = w.halfThick + padding;

      let tMin = 0;
      let tMax = 1;
      let hitAxis: 'u' | 'v' = 'v';
      let hitSign = v0 >= 0 ? 1 : -1;

      if (Math.abs(du) < 1e-7) {
        if (u0 < -halfU || u0 > halfU) continue;
      } else {
        let t1 = (-halfU - u0) / du;
        let t2 = (halfU - u0) / du;
        let sign = -1;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
          sign = 1;
        }
        if (t1 > tMin) {
          tMin = t1;
          hitAxis = 'u';
          hitSign = sign;
        }
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (Math.abs(dv) < 1e-7) {
        if (v0 < -halfV || v0 > halfV) continue;
      } else {
        let t1 = (-halfV - v0) / dv;
        let t2 = (halfV - v0) / dv;
        let sign = -1;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
          sign = 1;
        }
        if (t1 > tMin) {
          tMin = t1;
          hitAxis = 'v';
          hitSign = sign;
        }
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (tMin >= 0 && tMin <= 1 && tMin < bestT) {
        bestT = tMin;
        bestWallId = w.id;
        if (hitAxis === 'v') {
          bestNx = w.nx * hitSign;
          bestNz = w.nz * hitSign;
        } else {
          bestNx = w.tx * hitSign;
          bestNz = w.tz * hitSign;
        }
      }
    }

    if (bestWallId !== 0 && bestT <= 1) {
      return {
        hit: true,
        wallId: bestWallId,
        t: bestT,
        x: x1 + dx * bestT,
        z: z1 + dz * bestT,
        nx: bestNx,
        nz: bestNz,
      };
    }
    return { hit: false, wallId: 0, t: 1, x: x2, z: z2, nx: 0, nz: 0 };
  }
}
