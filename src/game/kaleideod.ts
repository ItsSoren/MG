import type { Enemy, UltimateVariantId, WeaponVariantId } from './types';
import type { SpatialHashGrid } from './spatialGrid';

export interface KaleideoShard {
  id: number;
  seed: number;       // deterministic seed for unique broken-glass fragment geometry
  scale: number;      // small shattered fragment size multiplier (0.46..0.80)
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  phaseTimer: number; // rapid unstable micro-teleportation timer
  blinkFlash: number; // 1 -> 0 post-teleport dimensional instability pulse
  instabilityPhase: number;
  fireTimer: number;  // random 0.40s to 0.60s
  life: number;       // total 5.0s
  maxLife: number;
  damage: number;
  areaMult: number;
  angle: number;
  roll: number;
  pitch: number;
  lastTargetId?: number;
  prevTargetId?: number;
  shotTargetIds: Set<number>;
  isVisualOnly?: boolean;
  vanishing?: boolean;
  vanishTimer?: number;
  currentLaser?: {
    tx: number;
    ty: number;
    tz: number;
    alpha: number;
  };
}

export interface RefractionBurst {
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
}

export class KaleideodSystem {
  shards: KaleideoShard[] = [];
  refractionBursts: RefractionBurst[] = [];
  cooldown = 0;
  private domeTickTimer = 0;
  private nextShardId = 1;
  private targetsBuffer: Enemy[] = [];
  private lastPlayerPos = { x: 0, z: 0 };
  private fallbackState = 0x71c92a43;

  private nextFallbackRand(): number {
    this.fallbackState = (this.fallbackState + 0x6d2b79f5) | 0;
    let t = Math.imul(this.fallbackState ^ (this.fallbackState >>> 15), 1 | this.fallbackState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  clear() {
    this.shards.length = 0;
    this.refractionBursts.length = 0;
    this.cooldown = 0;
    this.domeTickTimer = 0;
  }

  cast(
    ox: number,
    oz: number,
    rank: number,
    baseDmg: number,
    areaMult: number,
    branch?: WeaponVariantId,
    ult?: UltimateVariantId,
    isVisualOnly = false,
    rng?: () => number
  ): boolean {
    const rand = rng ?? (() => this.nextFallbackRand());
    // 13 to 15 unique broken glass fragments descending from the sky
    const shardCount = Math.min(15, 13 + (rank >= 3 ? 1 : 0) + (rank >= 5 ? 1 : 0));
    const duration = 5.0;
    const rankMult = 1.0 + (rank - 1) * 0.18;
    // Calibrated so Rank 1 base damage is 6 (up from ~3) and scales normally with ranks & bonuses
    const ultBoost = ult === 'kaleideod_ult_supernova' ? 1.22 : ult === 'kaleideod_ult_cathedral' ? 1.15 : 1.0;
    const needleDmg = baseDmg * 0.2662 * rankMult * ultBoost;
    const spreadScale = Math.max(0.85, Math.min(2.4, areaMult));

    // Asymmetric off-center cloud drift so shards never form a neat symmetrical ring around the player
    const cloudDriftAng = rand() * Math.PI * 2;
    const cloudDriftDist = 1.4 + rand() * 2.6;
    const cloudCenterX = ox + Math.cos(cloudDriftAng) * cloudDriftDist;
    const cloudCenterZ = oz + Math.sin(cloudDriftAng) * cloudDriftDist;

    // Spawn broken glass fragments scattered organically across the sky (never a uniform circle)
    for (let i = 0; i < shardCount; i++) {
      const id = this.nextShardId++;
      const angle = rand() * Math.PI * 2;
      // Non-uniform radial scatter from close overhead to wide flanks (irregular pockets & gaps)
      const radialU = Math.pow(rand(), 0.72);
      const dist = (1.6 + radialU * 13.8) * spreadScale;
      const targetX = cloudCenterX + Math.cos(angle) * dist + (rand() - 0.5) * 3.2;
      const targetZ = cloudCenterZ + Math.sin(angle) * dist + (rand() - 0.5) * 3.2;
      const targetY = 9.0 + rand() * 5.6; // high irregular airspace (Y = 9.0 to 14.6)

      // Start high in the sky (Y = 25..36) with irregular horizontal drift
      const skyY = 25.0 + rand() * 11.0;
      const driftX = (rand() - 0.5) * 5.0;
      const driftZ = (rand() - 0.5) * 5.0;

      this.shards.push({
        id,
        seed: id * 17.31 + rand() * 1000,
        scale: (0.78 + rand() * 0.46) * (1 + (spreadScale - 1) * 0.35),
        x: targetX + driftX,
        y: skyY,
        z: targetZ + driftZ,
        targetX,
        targetY,
        targetZ,
        phaseTimer: 0.35 + rand() * 0.40,
        blinkFlash: 0,
        instabilityPhase: rand() * Math.PI * 2,
        fireTimer: 0.18 + rand() * 0.32, // organic staggered opening volley
        life: duration,
        maxLife: duration,
        damage: needleDmg,
        areaMult: spreadScale,
        angle,
        roll: (rand() - 0.5) * 1.15,
        pitch: (rand() - 0.5) * 1.15,
        shotTargetIds: new Set<number>(),
        isVisualOnly,
      });
    }

    return true;
  }

  update(
    dt: number,
    playerX: number,
    playerZ: number,
    grid: SpatialHashGrid,
    onHit: (e: Enemy, damage: number) => void,
    onFlash: (x: number, z: number, radius: number) => void,
    branch?: WeaponVariantId,
    ult?: UltimateVariantId,
    reloadMult = 1,
    rng?: () => number
  ) {
    const rand = rng ?? (() => this.nextFallbackRand());
    const effReload = Math.max(0.25, reloadMult);
    // 1. Update Refraction Bursts (harmonic resonance waves)
    for (let i = this.refractionBursts.length - 1; i >= 0; i--) {
      const rb = this.refractionBursts[i];
      rb.life -= dt;
      if (rb.life <= 0) {
        this.refractionBursts.splice(i, 1);
      }
    }

    // 2. Player movement catalyst: check if player crosses shard perimeter
    const playerMoveSq =
      (playerX - this.lastPlayerPos.x) * (playerX - this.lastPlayerPos.x) +
      (playerZ - this.lastPlayerPos.z) * (playerZ - this.lastPlayerPos.z);
    this.lastPlayerPos.x = playerX;
    this.lastPlayerPos.z = playerZ;

    const playerTriggerChime = playerMoveSq > 0.08 && rand() < 0.12;

    // 3. Update active Shattered Glass Fragments
    const targetsHitThisTick = new Map<number, number>(); // EnemyId -> hit count for Refraction Burst

    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shards.splice(i, 1);
        continue;
      }

      if (s.blinkFlash > 0) {
        s.blinkFlash = Math.max(0, s.blinkFlash - dt * 6.2);
      }

      // Fast sky plunge from above, gentle unstable drift once hovering in high airspace (2x height)
      const isDescending = s.y > 16.5;
      const lerpSpeed = Math.min(1.0, dt * (isDescending ? 7.2 : 4.2));
      s.x += (s.targetX - s.x) * lerpSpeed;
      s.y += (s.targetY - s.y) * lerpSpeed;
      s.z += (s.targetZ - s.z) * lerpSpeed;

      // Fade out current prism laser beam visual over exact 100ms duration
      if (s.currentLaser) {
        s.currentLaser.alpha -= dt / 0.10;
        if (s.currentLaser.alpha <= 0) {
          s.currentLaser = undefined;
        }
      }

      // If this shard already triggered its end-of-attack teleport vanish, finish the short warp-out then remove
      if (s.vanishing) {
        s.vanishTimer = (s.vanishTimer ?? 0) - dt;
        if (s.vanishTimer <= 0 && !s.currentLaser) {
          this.shards.splice(i, 1);
        }
        continue;
      }

      // Frequent unstable short-range teleportation in high airspace
      s.phaseTimer -= dt * effReload;
      if (s.phaseTimer <= 0) {
        // Near the end of the attack, instead of jumping to a new position, the shard disappears on teleport
        // so the swarm thins out organically rather than stopping abruptly all at once.
        if (!isDescending && s.life <= 0.95) {
          s.vanishing = true;
          s.vanishTimer = 0.14;
          s.blinkFlash = 1.0;
          s.phaseTimer = 99;
          continue;
        }

        const phaseInterval = branch === 'kaleideod_var_fractal_phase' ? 0.28 : 0.48;
        s.phaseTimer = phaseInterval + rand() * 0.30;

        // Compute chaotic asymmetric teleport destination (irregular distance & angle, never a clean ring)
        const angleJump = (rand() - 0.5) * 2.4;
        const newAngle = s.angle + angleJump;
        const newDist = (2.0 + rand() * 13.0) * s.areaMult;
        s.angle = newAngle;

        let nextX = playerX + Math.cos(newAngle) * newDist + (rand() - 0.5) * 2.6;
        let nextZ = playerZ + Math.sin(newAngle) * newDist + (rand() - 0.5) * 2.6;
        const nextY = 9.0 + rand() * 5.6; // high irregular airspace

        // If already descended, snap-teleport immediately by a chaotic short hop (2.0..5.2u)
        if (!isDescending) {
          const dx = nextX - s.x;
          const dz = nextZ - s.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 5.4) {
            const hop = 2.4 + rand() * 2.8;
            nextX = s.x + (dx / dist) * hop;
            nextZ = s.z + (dz / dist) * hop;
          }
          s.x = nextX;
          s.y = nextY;
          s.z = nextZ;
          // Small post-blink drift target so the shard feels erratic and unsettled
          s.targetX = nextX + (rand() - 0.5) * 1.4;
          s.targetY = Math.max(8.8, Math.min(14.8, nextY + (rand() - 0.5) * 1.2));
          s.targetZ = nextZ + (rand() - 0.5) * 1.4;
          s.roll += (rand() - 0.5) * 1.1;
          s.pitch += (rand() - 0.5) * 1.1;
          s.blinkFlash = 1.0;

          if (branch === 'kaleideod_var_fractal_phase') {
            onFlash(s.x, s.z, 2.6 * s.areaMult);
          }
        } else {
          s.targetX = nextX;
          s.targetY = nextY;
          s.targetZ = nextZ;
        }
      }

      // Prism Laser Firing (100ms beam + random 0.4-0.6s cooldown) once descended into high airspace
      s.fireTimer -= dt * effReload;
      if ((s.fireTimer <= 0 || (playerTriggerChime && s.fireTimer <= 0.12)) && s.y < 18.0) {
        // Query nearby enemies within 26 units scaled by Amplitude
        const near = grid.queryRadius(s.x, s.z, 26 * s.areaMult, this.targetsBuffer);
        let best: Enemy | null = null;
        let bestDist = Infinity;

        if (near.length > 0) {
          // Strict per-shot target switching: NEVER shoot the same enemy twice from this shard
          for (let j = 0; j < near.length; j++) {
            const e = near[j];
            if (e.hp <= 0 || s.shotTargetIds.has(e.id)) continue;
            const dSq = (e.x - s.x) * (e.x - s.x) + (e.z - s.z) * (e.z - s.z);
            if (dSq < bestDist) {
              bestDist = dSq;
              best = e;
            }
          }
        }

        if (best) {
          const minCd = branch === 'kaleideod_var_prism_chime' ? 0.30 : 0.40;
          const maxCd = branch === 'kaleideod_var_prism_chime' ? 0.48 : 0.60;
          s.fireTimer = minCd + rand() * (maxCd - minCd);

          // Permanently record this target on the shard so it is never shot twice
          s.shotTargetIds.add(best.id);
          s.prevTargetId = s.lastTargetId;
          s.lastTargetId = best.id;

          // Register prism laser beam towards enemy (100ms lifetime)
          s.currentLaser = {
            tx: best.x,
            ty: (best.radius || 0.6) * 0.75,
            tz: best.z,
            alpha: 1.0,
          };

          // Apply reduced mini-prism laser damage (-60% then -30%) only for local shards
          if (!s.isVisualOnly) {
            onHit(best, s.damage);
            best.slowRecoverTimer = 1.0;
          }

          // Track multi-shard convergence
          const hits = (targetsHitThisTick.get(best.id) ?? 0) + 1;
          targetsHitThisTick.set(best.id, hits);

          // Refraction Burst: 2 or more shard beams hitting same target
          if (hits >= 2 && this.refractionBursts.length < 10) {
            this.refractionBursts.push({
              x: best.x,
              y: 0.5,
              z: best.z,
              radius: 3.5 * s.areaMult,
              life: 0.35,
              maxLife: 0.35,
            });
            onFlash(best.x, best.z, 3.5 * s.areaMult);

            if (!s.isVisualOnly) {
              // Secondary glass splinter blast to nearby enemies
              const cluster = grid.queryRadius(best.x, best.z, 3.8 * s.areaMult, this.targetsBuffer);
              for (let k = 0; k < cluster.length; k++) {
                const ce = cluster[k];
                if (ce.hp > 0) {
                  onHit(ce, s.damage * 1.6);
                  ce.slowRecoverTimer = 1.0;
                }
              }
            }
          }

          // Variant: Diapason Réfractif ricochets to 2 extra enemies
          if (!s.isVisualOnly && branch === 'kaleideod_var_prism_chime') {
            for (let r = 0; r < near.length && r < 2; r++) {
              const ricochetTgt = near[r];
              if (ricochetTgt.id !== best.id && ricochetTgt.hp > 0) {
                onHit(ricochetTgt, s.damage * 0.75);
                ricochetTgt.slowRecoverTimer = 1.0;
              }
            }
          }

          // Ultimate: Supernova Kaléidoscopique fires seeking mirror splinters on kill AND on every convergence / 2nd discharge
          if (!s.isVisualOnly && ult === 'kaleideod_ult_supernova' && (best.hp <= 0 || hits >= 2 || s.shotTargetIds.size % 2 === 0)) {
            onFlash(best.x, best.z, 4.5 * s.areaMult);
            const isKillBurst = best.hp <= 0;
            const splinters = grid.queryRadius(best.x, best.z, (isKillBurst ? 6.0 : 4.8) * s.areaMult, this.targetsBuffer);
            const burstMult = isKillBurst ? 2.2 : 0.78;
            for (let m = 0; m < splinters.length && m < 6; m++) {
              const se = splinters[m];
              if (se.hp > 0) {
                onHit(se, s.damage * burstMult);
                se.slowRecoverTimer = 1.0;
              }
            }
          }
        } else {
          // No un-shot target in range yet; retry shortly without firing
          s.fireTimer = 0.10;
        }
      }
    }

    // Ultimate: Cathédrale de Verre — continuous cutting laser curtains beneath the active shard dome
    if (ult === 'kaleideod_ult_cathedral') {
      let localActive = 0;
      let sumX = 0;
      let sumZ = 0;
      let refDmg = 0;
      let refArea = 1;
      for (let i = 0; i < this.shards.length; i++) {
        const s = this.shards[i];
        if (s.isVisualOnly || s.vanishing || s.y >= 18.0) continue;
        localActive++;
        sumX += s.x;
        sumZ += s.z;
        refDmg = Math.max(refDmg, s.damage);
        refArea = Math.max(refArea, s.areaMult);
      }
      if (localActive >= 3 && refDmg > 0) {
        this.domeTickTimer -= dt * effReload;
        if (this.domeTickTimer <= 0) {
          this.domeTickTimer = 0.28;
          const cx = sumX / localActive;
          const cz = sumZ / localActive;
          let maxDist = 4.5 * refArea;
          for (let i = 0; i < this.shards.length; i++) {
            const s = this.shards[i];
            if (s.isVisualOnly || s.vanishing || s.y >= 18.0) continue;
            const d = Math.hypot(s.x - cx, s.z - cz);
            if (d > maxDist) maxDist = d;
          }
          const domeR = Math.min(24 * refArea, maxDist + 2.4 * refArea);
          const domeEnemies = grid.queryRadius(cx, cz, domeR, this.targetsBuffer);
          const domeTickDmg = refDmg * 1.05;
          for (let i = 0; i < domeEnemies.length; i++) {
            const en = domeEnemies[i];
            if (en.hp <= 0) continue;
            onHit(en, domeTickDmg);
            en.slowRecoverTimer = Math.max(en.slowRecoverTimer ?? 0, 0.5);
          }
        }
      }
    }
  }
}
