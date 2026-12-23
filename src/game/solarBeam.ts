import type { Enemy, UltimateVariantId, WeaponVariantId } from './types';
import type { SpatialHashGrid } from './spatialGrid';

export interface SolarBeamInstance {
  id: number;
  ox: number;
  oz: number;
  angle: number;
  baseAngle: number;
  phase: 'charging' | 'firing' | 'cooldown';
  chargeTimer: number;   // 1.1s
  fireTimer: number;     // 3.2s
  cooldownTimer: number; // 5.0s
  width: number;         // Base 3.8 units (clamped <= 8.0)
  length: number;        // 96.0 units (3x extended range)
  tickInterval: number;  // 0.12s
  damage: number;
  rank: number;
  areaMult: number;
  branch?: WeaponVariantId;
  ult?: UltimateVariantId;
  isPlayer: boolean;
  isVisualOnly?: boolean;
  didShake: boolean;
  lensY: number;
}

export interface SolarGroundScorch {
  x: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  damage: number;
  tickTimer: number;
  isVisualOnly?: boolean;
}

export class SolarBeamSystem {
  beams: SolarBeamInstance[] = [];
  scorches: SolarGroundScorch[] = [];
  private nextId = 1;
  private targetsBuffer: Enemy[] = [];
  private scorchHitIds: Set<number> = new Set();
  private fallbackState = 0x51a7b3d1;

  private nextFallbackRand(): number {
    this.fallbackState = (this.fallbackState + 0x6d2b79f5) | 0;
    let t = Math.imul(this.fallbackState ^ (this.fallbackState >>> 15), 1 | this.fallbackState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  clear() {
    this.beams.length = 0;
    this.scorches.length = 0;
  }

  cast(
    ox: number,
    oz: number,
    angle: number,
    rank: number,
    baseDmg: number,
    areaMult: number,
    branch?: WeaponVariantId,
    ult?: UltimateVariantId,
    isPlayer = true,
    isVisualOnly = false
  ): boolean {
    // Width: base 3.8 units (bifrost ~5.4), areaMult clamped <= 1.6, final width strictly <= 8.0 for mobile portrait clarity
    const baseWidth = ult === 'solar_beam_ult_bifrost' ? 5.4 : 3.8;
    const widthAreaFactor = Math.max(0.8, Math.min(1.6, areaMult));
    let beamWidth = baseWidth * widthAreaFactor;
    if (branch === 'solar_beam_var_focal') beamWidth *= 1.25;
    beamWidth = Math.min(8.0, beamWidth);

    // Damage scaling (calibrated to 33 damage/tick at Lv.1, scaling with ranks & bonuses)
    const rankMult = 1.0 + (rank - 1) * 0.22;
    const tickDmg = baseDmg * 1.3744 * rankMult;

    this.beams.push({
      id: this.nextId++,
      ox: ox + Math.cos(angle) * 2.0,
      oz: oz + Math.sin(angle) * 2.0,
      angle,
      baseAngle: angle,
      phase: 'charging',
      chargeTimer: 1.1,
      fireTimer: 3.2,
      cooldownTimer: 5.0,
      width: beamWidth,
      length: 96.0 * (branch === 'solar_beam_var_focal' ? 1.15 : 1.0) * Math.max(0.9, 1 + (areaMult - 1) * 0.28),
      tickInterval: 0.12,
      damage: tickDmg,
      rank,
      areaMult,
      branch,
      ult,
      isPlayer,
      isVisualOnly,
      didShake: false,
      lensY: 1.8,
    });

    return true;
  }

  update(
    dt: number,
    _playerX: number,
    _playerZ: number,
    playerHeading: number,
    grid: SpatialHashGrid,
    onHit: (e: Enemy, damage: number) => void,
    onFlash: (x: number, z: number, radius: number) => void,
    onShake?: (intensity: number) => void,
    reloadMult = 1,
    rng?: () => number
  ) {
    const rand = rng ?? (() => this.nextFallbackRand());
    const effReload = Math.max(0.25, reloadMult);
    // 1. Update ground scorches (lingering incandescent burns — deduplicated per enemy per frame so stacked pools don't multiply quadratically)
    this.scorchHitIds.clear();
    for (let i = this.scorches.length - 1; i >= 0; i--) {
      const s = this.scorches[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scorches.splice(i, 1);
        continue;
      }
      // Deterministic periodic burn tick (~6 Hz, frame-rate independent)
      s.tickTimer -= dt;
      if (!s.isVisualOnly && s.tickTimer <= 0) {
        s.tickTimer += 1 / 6;
        const inRadius = grid.queryRadius(s.x, s.z, s.radius, this.targetsBuffer);
        for (let j = 0; j < inRadius.length; j++) {
          const e = inRadius[j];
          if (e.hp > 0 && !this.scorchHitIds.has(e.id)) {
            this.scorchHitIds.add(e.id);
            onHit(e, s.damage * (1 / 6) * 2.5);
            e.slowTimer = Math.max(e.slowTimer ?? 0, 0.25); // thermal stun / heat slow
          }
        }
      }
    }

    // 2. Update active Solar Beams (strictly world-anchored once spawned; never follows player movement)
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];

      if (b.phase === 'charging') {
        b.chargeTimer -= dt * effReload;
        if (b.chargeTimer <= 0) {
          b.phase = 'firing';
          // Trigger intense cinematic screen shake and muzzle shockwave on blast ignition
          if (!b.didShake && b.isPlayer) {
            b.didShake = true;
            onShake?.(3.0);
            onFlash(b.ox, b.oz, b.width * 2.1);
          }
        }
        continue;
      }

      if (b.phase === 'firing') {
        b.fireTimer -= dt;

        // Ultimate: Bifrost Solaire pivots smoothly within a strict 90° cone (±45°) around its initial angle
        if (b.isPlayer && b.ult === 'solar_beam_ult_bifrost') {
          const rawOffset = Math.atan2(
            Math.sin(playerHeading - b.baseAngle),
            Math.cos(playerHeading - b.baseAngle)
          );
          const halfCone = Math.PI * 0.25; // ±45° = 90° total sweep
          const clampedOffset = Math.max(-halfCone, Math.min(halfCone, rawOffset));
          const targetAngle = b.baseAngle + clampedOffset;
          const diff = Math.atan2(Math.sin(targetAngle - b.angle), Math.cos(targetAngle - b.angle));
          b.angle += diff * Math.min(1.0, dt * 3.2);
        }

        // Damage tick interval (every 0.12s scaled by Cadence)
        b.tickInterval -= dt * effReload;
        if (b.tickInterval <= 0) {
          b.tickInterval = 0.12;
          if (b.isPlayer) {
            onShake?.(0.24);
          }

          const cosA = Math.cos(b.angle);
          const sinA = Math.sin(b.angle);
          const halfW = b.width * 0.5;

          if (!b.isVisualOnly) {
            // Query broad circle covering the beam corridor
            const cx = b.ox + cosA * (b.length * 0.5);
            const cz = b.oz + sinA * (b.length * 0.5);
            const broadR = b.length * 0.55 + halfW;
            const candidates = grid.queryRadius(cx, cz, broadR, this.targetsBuffer);

            for (let j = 0; j < candidates.length; j++) {
              const e = candidates[j];
              if (e.hp <= 0) continue;

              // Project enemy position onto beam axis
              const dx = e.x - b.ox;
              const dz = e.z - b.oz;
              const forwardProj = dx * cosA + dz * sinA;
              const lateralProj = Math.abs(-dx * sinA + dz * cosA);

              if (forwardProj >= -0.5 && forwardProj <= b.length && lateralProj <= halfW + (e.radius || 0.6)) {
                let hitDmg = b.damage;
                // Ultimate Bifrost: prismatic focal amplification (+24% global, +120% vs bosses)
                if (b.ult === 'solar_beam_ult_bifrost') {
                  hitDmg *= e.isBoss ? 2.20 : 1.24;
                }

                onHit(e, hitDmg);
                // Thermal radiation slows movement by 40%
                e.slowTimer = Math.max(e.slowTimer ?? 0, 0.35);

                // Variant: Éruption Coronaire creates persistent molten ground on hits/kills (3x visual marks, balanced burn)
                if (b.branch === 'solar_beam_var_corona' && rand() < 0.55) {
                  if (this.scorches.length < 144) {
                    this.scorches.push({
                      x: e.x,
                      z: e.z,
                      radius: 1.85 * b.areaMult,
                      life: 3.5,
                      maxLife: 3.5,
                      damage: b.damage * 0.42,
                      tickTimer: 1 / 6,
                    });
                  }
                }
              }
            }
          }

          // Leave 3x more little scorch decal marks scattered along the beam corridor
          const markCount = 1 + (rand() < 0.65 ? 1 : 0);
          for (let mc = 0; mc < markCount && this.scorches.length < 144; mc++) {
            const dist = 2.5 + rand() * (b.length - 5.0);
            const sizeJitter = 0.75 + rand() * 0.55;
            this.scorches.push({
              x: b.ox + cosA * dist + (rand() - 0.5) * b.width * 0.9,
              z: b.oz + sinA * dist + (rand() - 0.5) * b.width * 0.9,
              radius: 1.35 * sizeJitter * b.areaMult,
              life: b.branch === 'solar_beam_var_corona' ? 4.5 : 2.6,
              maxLife: b.branch === 'solar_beam_var_corona' ? 4.5 : 2.6,
              damage: b.isVisualOnly ? 0 : b.damage * 0.35,
              tickTimer: 1 / 6,
              isVisualOnly: b.isVisualOnly,
            });
          }
        }

        // End of firing phase
        if (b.fireTimer <= 0) {
          // Ultimate: Singularité d'Hélios creates a gravitational implosion at beam end
          if (!b.isVisualOnly && b.ult === 'solar_beam_ult_singularity') {
            const implosionX = b.ox + Math.cos(b.angle) * 12.0;
            const implosionZ = b.oz + Math.sin(b.angle) * 12.0;
            const ampScale = Math.max(0.85, b.areaMult);
            onFlash(implosionX, implosionZ, 7.5 * ampScale);
            const inRange = grid.queryRadius(implosionX, implosionZ, 8.5 * ampScale, this.targetsBuffer);
            for (let k = 0; k < inRange.length; k++) {
              const enemy = inRange[k];
              if (enemy.hp > 0) {
                // Pull toward center
                const pullDx = implosionX - enemy.x;
                const pullDz = implosionZ - enemy.z;
                enemy.x += pullDx * 0.65;
                enemy.z += pullDz * 0.65;
                onHit(enemy, b.damage * 6.5);
              }
            }
          }

          b.phase = 'cooldown';
        }
        continue;
      }

      if (b.phase === 'cooldown') {
        b.cooldownTimer -= dt * effReload;
        if (b.cooldownTimer <= 0) {
          this.beams.splice(i, 1);
        }
      }
    }
  }

  /** Returns true if a circle (hostile projectile) intersects a firing Solar Bifrost center corridor. */
  blocksPoint(px: number, pz: number, radius = 0): boolean {
    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i];
      if (b.phase !== 'firing' || b.isVisualOnly || b.ult !== 'solar_beam_ult_bifrost') continue;
      const cosA = Math.cos(b.angle);
      const sinA = Math.sin(b.angle);
      const dx = px - b.ox;
      const dz = pz - b.oz;
      const fwd = dx * cosA + dz * sinA;
      if (fwd < -0.5 || fwd > b.length) continue;
      const lat = Math.abs(-dx * sinA + dz * cosA);
      if (lat <= b.width * 0.48 + radius) return true;
    }
    return false;
  }

  /** Clips a hostile laser segment at the closest intersection with any firing Solar Bifrost centerline. */
  clipLaserSegment(
    x1: number,
    z1: number,
    x2: number,
    z2: number
  ): { hit: boolean; x: number; z: number } {
    let bestT = Infinity;
    let bestX = x2;
    let bestZ = z2;
    const rx = x2 - x1;
    const rz = z2 - z1;

    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i];
      if (b.phase !== 'firing' || b.isVisualOnly || b.ult !== 'solar_beam_ult_bifrost') continue;
      const sx = Math.cos(b.angle) * b.length;
      const sz = Math.sin(b.angle) * b.length;
      const denom = rx * sz - rz * sx;
      if (Math.abs(denom) < 1e-6) continue;
      const qpx = b.ox - x1;
      const qpz = b.oz - z1;
      const t = (qpx * sz - qpz * sx) / denom;
      const u = (qpx * rz - qpz * rx) / denom;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && t < bestT) {
        bestT = t;
        bestX = x1 + t * rx;
        bestZ = z1 + t * rz;
      }
    }

    return bestT <= 1 ? { hit: true, x: bestX, z: bestZ } : { hit: false, x: x2, z: z2 };
  }
}
