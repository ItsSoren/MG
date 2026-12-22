import type { Enemy, UltimateVariantId, WeaponVariantId } from './types';
import type { SpatialHashGrid } from './spatialGrid';

export const FOCUS_SPAWN_RADIUS = 3.5;
export const focusCount = (rank: number) => 6 + Math.max(0, rank - 1) + (rank >= 6 ? 4 : 0);
export const focusCooldown = (rank: number) => Math.max(2.5, 3 - (rank - 1) * 0.1) * 0.67;
type Shot = {
  x: number;
  z: number;
  angle: number;
  age: number;
  speed: number;
  radius: number;
  damage: number;
  ult?: UltimateVariantId;
  mini: boolean;
  follow: boolean;
  visual: boolean;
  areaScale?: number;
  zigTimer?: number;
  zigAngle?: number;
  zigSign?: number;
};
type Impact = (x: number, z: number, radius: number) => void;
type Hit = (e: Enemy, damage: number) => void;
export class FocusSystem {
  shots: Shot[] = [];
  private targets: Enemy[] = [];
  private wells: { x: number; z: number; life: number; radius: number; damage: number }[] = [];
  private fallbackState = 0x2d8e4f17;

  private nextFallbackRand(): number {
    this.fallbackState = (this.fallbackState + 0x6d2b79f5) | 0;
    let t = Math.imul(this.fallbackState ^ (this.fallbackState >>> 15), 1 | this.fallbackState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  clear() {
    this.shots.length = this.wells.length = 0;
  }
  cast(
    x: number,
    z: number,
    angle: number,
    rank: number,
    damage: number,
    area: number,
    branch?: WeaponVariantId,
    ult?: UltimateVariantId,
    follow = true,
    visual = false,
    rng?: () => number,
  ) {
    const rand = rng ?? (() => this.nextFallbackRand());
    const count = focusCount(rank);
    for (let i = 0; i < count && this.shots.length < 96; i++) {
      const a = angle + (i * Math.PI * 2) / count;
      this.shots.push({
        x: x + FOCUS_SPAWN_RADIUS * Math.cos(a),
        z: z + FOCUS_SPAWN_RADIUS * Math.sin(a),
        angle: a,
        age: 0,
        speed: branch === 'focus_var_resonance' ? 25 : 20,
        radius: Math.min(16, 2.4 * 1.15 * 1.33 * area * (branch === 'focus_var_prism' ? 1.35 : 1)),
        damage: damage * 2.2 * 1.33,
        ult,
        mini: false,
        follow,
        visual,
        areaScale: Math.max(0.85, Math.min(2.4, area)),
        zigTimer: 0.03 + rand() * 0.09,
        zigAngle: 0,
        zigSign: (i & 1) === 0 ? 1 : -1,
      });
    }
  }
  update(dt: number, x: number, z: number, grid: SpatialHashGrid, hit: Hit, flash: Impact, rng?: () => number) {
    const rand = rng ?? (() => this.nextFallbackRand());
    for (let i = this.wells.length - 1; i >= 0; i--) {
      const w = this.wells[i];
      w.life -= dt;
      for (const e of grid.queryRadius(w.x, w.z, w.radius, this.targets)) {
        if (e.hp <= 0) continue;
        if (!e.isBoss) {
          e.x += (w.x - e.x) * Math.min(1, dt * 4);
          e.z += (w.z - e.z) * Math.min(1, dt * 4);
        }
        hit(e, w.damage * dt);
      }
      if (w.life <= 0) this.wells.splice(i, 1);
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const p = this.shots[i];
      const old = p.age;
      p.age += dt;
      if (p.age < 1) {
        if (p.follow) {
          p.x = x + FOCUS_SPAWN_RADIUS * Math.cos(p.angle);
          p.z = z + FOCUS_SPAWN_RADIUS * Math.sin(p.angle);
        }
        continue;
      }
      if (old < 1) flash(p.x, p.z, 1);
      const step = Math.min(dt, p.age - 1);
      p.zigTimer = (p.zigTimer ?? 0) - step;
      if (p.zigTimer <= 0) {
        p.zigTimer = p.mini ? 0.045 + rand() * 0.075 : 0.065 + rand() * 0.11;
        const nextSign = rand() < 0.78 ? -(p.zigSign ?? 1) : (p.zigSign ?? 1);
        p.zigSign = nextSign;
        const mag = (p.mini ? 0.56 : 0.46) + rand() * (p.mini ? 0.64 : 0.58);
        p.zigAngle = nextSign * mag;
      }
      const target = grid.queryNearest(p.x, p.z, 22, undefined, this.targets);
      if (p.age > 1.12) {
        const zig = p.zigAngle ?? 0;
        if (target) {
          const tx = target.x - p.x;
          const tz = target.z - p.z;
          const dist = Math.hypot(tx, tz);
          const directAngle = Math.atan2(tz, tx);
          // Dampen lateral deflection at point-blank distance so jagged shots reliably snap onto the target
          const zigScale = Math.min(1, Math.max(0.14, (dist - 0.55) / 2.1));
          const microJitter = (rand() - 0.5) * 0.34;
          const desiredAngle = directAngle + zig * zigScale + microJitter;
          const d = desiredAngle - p.angle;
          const turn = step * (p.mini ? 24 : 16);
          p.angle += Math.max(-turn, Math.min(turn, Math.atan2(Math.sin(d), Math.cos(d))));
        } else {
          const wander = (zig * 0.45 + (rand() - 0.5) * 0.5) * step * 3.2;
          p.angle += wander;
        }
      }
      const speedJitter =
        p.age > 1.12 ? 0.88 + Math.abs(Math.sin(p.age * 19 + (p.zigAngle ?? 0) * 3)) * 0.28 : 1;
      const moveDist = p.speed * speedJitter * step;
      const dx = Math.cos(p.angle) * moveDist,
        dz = Math.sin(p.angle) * moveDist;
      let travel = 1,
        contact = false;
      for (const e of grid.queryRadius(p.x, p.z, 5 + moveDist, this.targets)) {
        if (e.hp <= 0) continue;
        const u = Math.max(
          0,
          Math.min(1, ((e.x - p.x) * dx + (e.z - p.z) * dz) / (dx * dx + dz * dz || 1)),
        );
        if ((p.x + dx * u - e.x) ** 2 + (p.z + dz * u - e.z) ** 2 <= (e.radius + (p.mini ? 0.16 : 0.255) * 1.15 * 0.67 * (p.areaScale ?? 1)) ** 2) {
          travel = Math.min(travel, u);
          contact = true;
        }
      }
      p.x += dx * travel;
      p.z += dz * travel;
      if (!contact && p.age < (p.mini ? 2.2 : 3.7)) continue;
      this.shots.splice(i, 1);
      flash(p.x, p.z, p.radius);
      if (p.visual) continue;
      let chain: Enemy | undefined;
      for (const e of grid.queryRadius(p.x, p.z, p.radius, this.targets)) {
        if (e.hp <= 0) continue;
        hit(e, p.damage);
        if (p.ult === 'focus_ult_chronostasis') {
          e.stunTimer = Math.max(e.stunTimer ?? 0, 2.5);
          e.fractureDebuffTimer = Math.max(e.fractureDebuffTimer ?? 0, 2.5);
        }
        if (!chain) chain = e;
      }
      if (!p.mini) {
        // Opposite-direction fragmentation burst: emits 3 shards backwards away from impact point for 50% damage
        const backAngle = p.angle + Math.PI;
        for (let f = 0; f < 3 && this.shots.length < 96; f++) {
          const spread = (f - 1) * 0.42;
          const fa = backAngle + spread;
          this.shots.push({
            ...p,
            x: p.x + Math.cos(fa) * 0.6,
            z: p.z + Math.sin(fa) * 0.6,
            angle: fa,
            age: 1.15,
            mini: true,
            ult: undefined,
            speed: p.speed * 1.05,
            damage: p.damage * 0.5,
            radius: p.radius * 0.58,
            zigTimer: 0.04 + rand() * 0.06,
            zigAngle: (f === 1 ? 0 : f === 0 ? -1 : 1) * (0.28 + rand() * 0.25),
            zigSign: f === 0 ? -1 : 1,
          });
        }
      }
      if (p.ult === 'focus_ult_hypernova' && chain) {
        flash(chain.x, chain.z, p.radius * 1.6);
        for (const e of grid.queryRadius(chain.x, chain.z, p.radius * 1.6, this.targets))
          if (e.hp > 0) hit(e, p.damage * 0.55);
      } else if (p.ult === 'focus_ult_singularity' && this.wells.length < 32) {
        this.wells.push({ x: p.x, z: p.z, radius: p.radius * 1.6, life: 0.85, damage: p.damage });
      } else if (p.ult === 'focus_ult_supercluster') {
        for (let j = 0; j < 3 && this.shots.length < 96; j++) {
          const a = p.angle + (j * Math.PI * 2) / 3;
          this.shots.push({
            ...p,
            x: p.x + Math.cos(a),
            z: p.z + Math.sin(a),
            angle: a,
            age: 1.15,
            mini: true,
            ult: undefined,
            damage: p.damage * 0.32,
            radius: p.radius * 0.55,
            zigTimer: 0.02 + rand() * 0.05,
            zigAngle: ((j & 1) === 0 ? 1 : -1) * (0.45 + rand() * 0.5),
            zigSign: (j & 1) === 0 ? 1 : -1,
          });
        }
      }
    }
  }
}
