import {getEnergyColorDef} from './progression';
import { raycastArenaObstacles, type ColumnRaycastResult } from './arenaTopology';
import {WEAPON_DEFS,createRng,getNormalizedWeaponRank,GUILLOTINE_ATTACK_SPEED,mineCount} from './catalog';
import type {CoopRemoteFireEvent} from './turbowarpCloud';
import type {MonolithEngine} from './monolithEngine';

type Stage = Pick<MonolithEngine,'zones'|'rings'|'projectiles'|'beams'|'whipSlashes'|'focus'|'solarBeam'|'kaleideod'|'barrier3d'|'playerX'|'playerZ'|'config'> & {
  nextId:number; arenaSeed:number; frustumHalfH:number; columnRayScratch:ColumnRaycastResult;
  acquireHitSet:()=>Set<number>;
};
// Only cosmetics. Damage and rewards stay with the shooter.
export function renderRemoteCast(this:Stage,evt:CoopRemoteFireEvent) {
    const { player: remote, weaponId, rank, tier, angle, targetDist } = evt;
    const dx = remote.renderX - this.playerX;
    const dz = remote.renderZ - this.playerZ;
    if (dx * dx + dz * dz > 85 * 85) return;

    const ox = remote.renderX;
    const oz = remote.renderZ;
    const effRank = Math.max(1, Math.min(WEAPON_DEFS[weaponId].maxRank, rank || 1));
    const isAwakened = tier >= 2 || effRank >= WEAPON_DEFS[weaponId].maxRank;
    const rankScale = 0.85 + Math.min(0.65, (effRank - 1) * 0.045) + (tier >= 1 ? 0.12 : 0);
    const colorHex = getEnergyColorDef(remote.energyColorId).palette.primaryHex;
    const projCap = 240;

    switch (weaponId) {
      case 'lance': {
        const count = Math.min(5, 1 + Math.floor(effRank / 4) + (tier >= 2 ? 1 : 0));
        const spread = count > 1 ? 0.14 : 0;
        const startA = angle - ((count - 1) * spread) * 0.5;
        for (let i = 0; i < count && this.projectiles.length < projCap; i++) {
          const a = startA + i * spread;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'lance',
            x: ox + Math.cos(a) * 0.7,
            z: oz + Math.sin(a) * 0.7,
            y: 0.9,
            vx: Math.cos(a) * (36 + effRank * 0.8),
            vy: 0,
            vz: Math.sin(a) * (36 + effRank * 0.8),
            radius: 0.44 * rankScale,
            damage: 0,
            pierce: 1,
            bouncesLeft: tier >= 1 ? 1 : 0,
            life: 0.72,
            maxLife: 0.72,
            spin: a,
            isAwakened,
            visualScale: rankScale,
            isVisualOnly: true,
            visualColorHex: colorHex,
            hitIds: this.acquireHitSet(),
          });
        }
        break;
      }

      case 'cube_volley': {
        const count = tier >= 2 ? 6 : 3 + Math.floor((effRank - 1) / 2);
        const span = 0.56 + Math.max(0, count - 3) * 0.1;
        for (let i = 0; i < count && this.projectiles.length < projCap; i++) {
          const frac = count > 1 ? i / (count - 1) - 0.5 : 0;
          const a = angle + frac * span;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'cube_shard',
            x: ox + Math.cos(a) * 0.55,
            z: oz + Math.sin(a) * 0.55,
            y: 0.78,
            vx: Math.cos(a) * 31,
            vy: 0,
            vz: Math.sin(a) * 31,
            radius: 0.34,
            damage: 0,
            pierce: 1,
            bouncesLeft: 0,
            life: 1.0,
            maxLife: 1.0,
            spin: a,
            isAwakened,
            visualScale: rankScale,
            isVisualOnly: true,
            visualColorHex: colorHex,
            hitIds: this.acquireHitSet(),
          });
        }
        break;
      }

      case 'laser': {
        const count = tier >= 2 ? 2 : 1;
        const reach = Math.min(34, 18 + effRank * 1.1);
        for (let i = 0; i < count && this.beams.length < 76; i++) {
          const a = angle + (count > 1 ? (i === 0 ? -0.1 : 0.1) : 0);
          let ex = ox + Math.cos(a) * reach;
          let ez = oz + Math.sin(a) * reach;
          if (this.config.arenaId !== 'base') {
            const cHit = raycastArenaObstacles(this.config.arenaId, ox, oz, ex, ez, this.arenaSeed, 0.08, this.columnRayScratch);
            if (cHit.hit) {
              ex = cHit.x;
              ez = cHit.z;
            }
          }
          this.beams.push({
            id: this.nextId++,
            x1: ox,
            z1: oz,
            x2: ex,
            z2: ez,
            y1: 1.05,
            y2: 0.95,
            width: (0.28 + effRank * 0.025) * (isAwakened ? 1.25 : 1),
            life: 0.22,
            maxLife: 0.22,
            kind: 'laser',
            isUlt: isAwakened,
            isVisualOnly: true,
            visualColorHex: colorHex,
          });
        }
        break;
      }

      case 'disc': {
        const count = Math.min(3, 1 + Math.floor(effRank / 5));
        const spread = count > 1 ? 0.26 : 0;
        const startA = angle - ((count - 1) * spread) * 0.5;
        for (let i = 0; i < count && this.projectiles.length < projCap; i++) {
          const a = startA + i * spread;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'disc',
            x: ox + Math.cos(a) * 0.8,
            z: oz + Math.sin(a) * 0.8,
            y: 0.85,
            vx: Math.cos(a) * 23,
            vy: 0,
            vz: Math.sin(a) * 23,
            radius: 0.68 * rankScale,
            damage: 0,
            pierce: 99,
            bouncesLeft: 2,
            life: 1.25,
            maxLife: 1.25,
            spin: a,
            isAwakened,
            visualScale: rankScale,
            isVisualOnly: true,
            visualColorHex: colorHex,
            hitIds: this.acquireHitSet(),
          });
        }
        break;
      }

      case 'familiar': {
        const count = Math.min(4, 1 + Math.floor(effRank / 4));
        for (let i = 0; i < count && this.projectiles.length < projCap; i++) {
          const a = angle + (i - (count - 1) * 0.5) * 0.12;
          const offA = a + (i % 2 === 0 ? 1.2 : -1.2);
          this.projectiles.push({
            id: this.nextId++,
            kind: 'familiar_bolt',
            x: ox + Math.cos(offA) * 1.4,
            z: oz + Math.sin(offA) * 1.4,
            y: 1.35,
            vx: Math.cos(a) * 32,
            vy: 0,
            vz: Math.sin(a) * 32,
            radius: 0.36 * rankScale,
            damage: 0,
            pierce: 1,
            bouncesLeft: 0,
            life: 0.65,
            maxLife: 0.65,
            spin: a,
            isAwakened,
            visualScale: rankScale,
            isVisualOnly: true,
            visualColorHex: colorHex,
            hitIds: this.acquireHitSet(),
          });
        }
        break;
      }

      case 'arc': {
        const hops = Math.min(4, 2 + Math.floor(effRank / 5));
        let curX = ox;
        let curZ = oz;
        let curA = angle;
        const hopLen = Math.max(4.5, Math.min(10, targetDist * 0.75));
        for (let h = 0; h < hops && this.beams.length < 76; h++) {
          const nx = curX + Math.cos(curA) * hopLen;
          const nz = curZ + Math.sin(curA) * hopLen;
          this.beams.push({
            id: this.nextId++,
            x1: curX,
            z1: curZ,
            x2: nx,
            z2: nz,
            y1: 1.05,
            y2: 0.95,
            width: 0.24 + (isAwakened ? 0.1 : 0),
            life: 0.18,
            maxLife: 0.18,
            kind: 'arc',
            isUlt: isAwakened,
            isVisualOnly: true,
            visualColorHex: colorHex,
          });
          curX = nx;
          curZ = nz;
          curA += (h % 2 === 0 ? 1 : -1) * 0.62;
        }
        break;
      }

      case 'quake': {
        const r = (4.6 + effRank * 0.35) * (isAwakened ? 1.2 : 1.0);
        if (this.rings.length < 62) {
          this.rings.push({
            id: this.nextId++,
            x: ox,
            z: oz,
            radius: 0.6,
            maxRadius: r,
            life: 0.36,
            maxLife: 0.36,
            tone: 'player',
            showSphere: isAwakened,
          });
        }
        break;
      }

      case 'mortar': {
        const count = 1;
        const dist = targetDist;
        const dropH = Math.max(46, this.frustumHalfH * 2.35);
        const fallSpeed = evt.variant==='mortar_citadel' ? 84 : 74;
        for (let i = 0; i < count && this.projectiles.length < projCap; i++) {
          const off = (i - (count - 1) * 0.5) * 2.2;
          const perp = angle + Math.PI * 0.5;
          const tx = ox + Math.cos(angle) * dist + Math.cos(perp) * off;
          const tz = oz + Math.sin(angle) * dist + Math.sin(perp) * off;
          const startY = dropH + i * 0.1 * fallSpeed;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'mortar_shell',
            x: tx,
            z: tz,
            y: startY,
            vx: 0,
            vy: -fallSpeed,
            vz: 0,
            targetX: tx,
            targetZ: tz,
            radius: evt.radius || (2.6 + effRank * 0.12) * rankScale,
            variant: evt.variant,
            damage: 0,
            pierce: 1,
            bouncesLeft: 0,
            life: startY / fallSpeed + 0.5,
            maxLife: startY / fallSpeed + 0.5,
            spin: angle,
            isAwakened,
            visualScale: rankScale,
            isVisualOnly: true,
            visualColorHex: colorHex,
            hitIds: this.acquireHitSet(),
          });
        }
        break;
      }

      case 'scythe': {
        const life = evt.variant==='scythe_phantom' ? 0.79 : evt.variant==='scythe_whirl' ? 0.69 : 0.54;
        const count = 1;
        for (let i = 0; i < count && this.projectiles.length < projCap; i++) {
          const a = angle + (count > 1 ? (i === 0 ? -0.22 : 0.22) : 0);
          this.projectiles.push({
            id: this.nextId++,
            kind: 'scythe_wave',
            variant: evt.variant,
            x: ox + Math.cos(a) * 1.1,
            z: oz + Math.sin(a) * 1.1,
            y: 0.95,
            vx: Math.cos(a) * 15,
            vy: 0,
            vz: Math.sin(a) * 15,
            radius: evt.radius || 1.35 * rankScale,
            damage: 0,
            pierce: 99,
            bouncesLeft: 0,
            life,
            maxLife: life,
            spin: a,
            spikeBaseAngle: a,
            remoteSlot: remote.slot,
            originX: ox,
            originZ: oz,
            isAwakened,
            visualScale: rankScale,
            isVisualOnly: true,
            visualColorHex: colorHex,
            hitIds: this.acquireHitSet(),
          });
        }
        break;
      }

      case 'vortex': {
        const life=evt.variant==='vortex_supernova'?5.6:4.8;
        if(this.zones.length<96)this.zones.push({
          id:this.nextId++,kind:'vortex_rift',x:ox+Math.cos(angle)*targetDist,z:oz+Math.sin(angle)*targetDist,
          tx:Math.cos(angle)*7.4,tz:Math.sin(angle)*7.4,radius:2.4,
          maxRadius:(5.8+getNormalizedWeaponRank('vortex',effRank)*0.78+(isAwakened?1.6:0))*0.67,
          life:life+1.5,maxLife:life+1.5,tickTimer:99,damagePerTick:0,isAwakened,
          isVisualOnly:true,visualColorHex:colorHex,variant:evt.variant
        });
        break;
      }
      case 'whip': {
        const count = tier >= 1 ? 2 : 1;
        for (let i = 0; i < count && this.whipSlashes.length < 28; i++) {
          const a = i === 0 ? angle : angle + Math.PI;
          this.whipSlashes.push({
            id: this.nextId++,
            x: ox,
            z: oz,
            angle: a,
            length: (6.2 + effRank * 0.25) * rankScale,
            width: Math.max(3.2, 2.2 * rankScale),
            coneRad: 0.92,
            sweepSign: i % 2 === 0 ? 1 : -1,
            life: 0.28,
            maxLife: 0.28,
            isAwakened,
            isVisualOnly: true,
            visualColorHex: colorHex,
          });
        }
        break;
      }

      case 'star_boomerang': {
        const count = Math.min(3, 1 + Math.floor(effRank / 5));
        const spread = count > 1 ? 0.28 : 0;
        const startA = angle - ((count - 1) * spread) * 0.5;
        for (let i = 0; i < count && this.projectiles.length < projCap; i++) {
          const a = startA + i * spread;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'star_boomerang',
            x: ox,
            z: oz,
            y: 0.9,
            vx: Math.cos(a) * 16.5,
            vy: 0,
            vz: Math.sin(a) * 16.5,
            radius: 1.7 * rankScale,
            damage: 0,
            pierce: 99,
            bouncesLeft: 0,
            life: 2.0,
            maxLife: 2.0,
            spin: a,
            isAwakened,
            outgoing: true,
            remoteSlot: remote.slot,
            originX: ox,
            originZ: oz,
            isVisualOnly: true,
            visualColorHex: colorHex,
            hitIds: this.acquireHitSet(),
          });
        }
        break;
      }

      case 'tesseract_mines': {
        const count = mineCount(effRank,false,evt.variant==='mine_cluster');
        for (let i = 0; i < count && this.projectiles.length < projCap; i++) {
          const a = angle + i * 2 * Math.PI / count;
          const r = targetDist;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'tesseract_mine',
            x: ox + Math.cos(a) * r,
            z: oz + Math.sin(a) * r,
            y: 0.55,
            vx: 0,
            vy: 0,
            vz: 0,
            radius: 2.8 * rankScale,
            damage: 0,
            pierce: 1,
            bouncesLeft: 0,
            life: 5,
            maxLife: 5,
            spin: a,
            isAwakened,
            armed: false,
            armTimer: 0.75,
            isVisualOnly: true,
            visualColorHex: colorHex,
            hitIds: this.acquireHitSet(),
          });
        }
        break;
      }

      case 'diapason': {
        const dist = Math.max(4, Math.min(18, targetDist));
        const tx = ox + Math.cos(angle) * dist;
        const tz = oz + Math.sin(angle) * dist;
        if (this.beams.length < 76) {
          this.beams.push({
            id: this.nextId++,
            x1: ox,
            z1: oz,
            y1: 1.2,
            x2: tx,
            z2: tz,
            y2: 0.95,
            width: 0.24,
            life: 0.24,
            maxLife: 0.24,
            kind: 'resonance_link',
            isUlt: isAwakened,
            isVisualOnly: true,
            visualColorHex: colorHex,
          });
        }
        if (this.rings.length < 62) {
          const isBrassVariant =
            evt.variant === 'diapason_crescendo' || evt.variant === 'diapason_silence';
          this.rings.push({
            id: this.nextId++,
            x: tx,
            z: tz,
            radius: 0.4,
            maxRadius: 3.4 * rankScale,
            life: 0.32,
            maxLife: 0.32,
            tone: isBrassVariant ? 'brass' : 'player',
          });
        }
        break;
      }

      case 'guillotine': {
        const dist = targetDist;
        const tx = ox + Math.cos(angle) * dist;
        const tz = oz + Math.sin(angle) * dist;
        if (this.zones.length < 96) {
          this.zones.push({
            id: this.nextId++,
            kind: 'guillotine_frame',
            x: tx,
            z: tz,
            tx,
            tz,
            radius: evt.radius || 3.2 * rankScale,
            isGrid: evt.variant==='guillotine_grid',
            damagePerTick: 0,
            life: 0.65 / GUILLOTINE_ATTACK_SPEED,
            maxLife: 0.65 / GUILLOTINE_ATTACK_SPEED,
            lockDuration: 0.35 / GUILLOTINE_ATTACK_SPEED,
            tickTimer: 99,
            dirAngle: 0,
            isAwakened,
            rank: effRank,
            snapped: false,
            isVisualOnly: true,
            visualColorHex: colorHex,
          });
        }
        break;
      }

      case 'pylon': {
        const tx = ox + Math.cos(angle) * Math.min(10, targetDist);
        const tz = oz + Math.sin(angle) * Math.min(10, targetDist);
        if (this.zones.length < 96) {
          this.zones.push({
            id: this.nextId++,
            kind: 'pylon',
            x: tx,
            z: tz,
            tx,
            tz,
            radius: 3.6 * rankScale,
            damagePerTick: 0,
            life: 5.2,
            maxLife: 5.2,
            tickTimer: 0.35,
            isAwakened,
            rank: Math.min(6, effRank),
            isVisualOnly: true,
            visualColorHex: colorHex,
          });
        }
        break;
      }

      case 'trail': {
        if (this.zones.length < 96) {
          const rHead = remote.renderHeading;
          const cosH = Math.cos(rHead);
          const sinH = Math.sin(rHead);
          this.zones.push({
            id: this.nextId++,
            kind: 'trail_tile',
            x: ox,
            z: oz,
            tx: cosH,
            tz: sinH,
            x0: ox - cosH * 1.5,
            z0: oz - sinH * 1.5,
            x1: ox + cosH * 1.5,
            z1: oz + sinH * 1.5,
            sideSign: 0,
            radius: 1.55 * rankScale,
            beamLen: 3.0,
            damagePerTick: 0,
            life: 3.15,
            maxLife: 3.15,
            tickTimer: 99,
            dirAngle: rHead,
            isAwakened,
            isVisualOnly: true,
            visualColorHex: colorHex,
          });
        }
        break;
      }

      case 'prism_array': {
        const tx = ox + Math.cos(angle) * targetDist;
        const tz = oz + Math.sin(angle) * targetDist;
        if (this.zones.length < 96) {
          this.zones.push({
            id: this.nextId++,
            kind: 'prism_node',
            x: tx,
            z: tz,
            tx,
            tz,
            radius: evt.radius || 0.725,
            damagePerTick: 0,
            life: 8.1,
            maxLife: 8.1,
            sourceY: 22,
            spin: 0,
            tickTimer: 99,
            subTickTimer: 0.9,
            prismBeamAngle: angle,
            prismFlash: 0,
            isAwakened,
            variant: evt.variant,
            isVisualOnly: true,
            visualColorHex: colorHex,
          });
        }
        break;
      }

      case 'hyperfold': {
        const castRng = createRng(`coop-${this.arenaSeed}-${remote.slot}-${weaponId}-${Math.round(ox * 10)}-${Math.round(oz * 10)}-${Math.round(angle * 100)}`);
        this.focus.cast(ox, oz, angle, isAwakened ? 6 : Math.min(5,effRank), 0, 1, undefined, evt.variant, false, true, castRng);
        break;
      }

      case 'solar_beam': {
        this.solarBeam.cast(ox, oz, angle, effRank, 0, 1, undefined, evt.variant, false, true);
        break;
      }

      case 'kaleideod': {
        const castRng = createRng(`coop-${this.arenaSeed}-${remote.slot}-${weaponId}-${Math.round(ox * 10)}-${Math.round(oz * 10)}-${Math.round(angle * 100)}`);
        this.kaleideod.cast(ox, oz, effRank, 0, 1, undefined, evt.variant, true, castRng);
        break;
      }

      case 'barrier_3d': {
        const castRng = createRng(`coop-${this.arenaSeed}-${remote.slot}-${weaponId}-${Math.round(ox * 10)}-${Math.round(oz * 10)}-${Math.round(angle * 100)}`);
        this.barrier3d.cast(ox, oz, angle, effRank, 0, 1, undefined, evt.variant, true, 1, castRng);
        break;
      }

      case 'orbit': {
        const count = Math.min(4, 1 + Math.floor(effRank / 3));
        const r = 3.2 * rankScale;
        for (let i = 0; i < count && this.projectiles.length < projCap; i++) {
          const a = angle + (i / count) * Math.PI * 2;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'disc',
            x: ox + Math.cos(a) * r,
            z: oz + Math.sin(a) * r,
            y: 0.95,
            vx: -Math.sin(a) * 14,
            vy: 0,
            vz: Math.cos(a) * 14,
            radius: 0.6 * rankScale,
            damage: 0,
            pierce: 99,
            bouncesLeft: 0,
            life: 0.45,
            maxLife: 0.45,
            spin: a,
            isAwakened,
            visualScale: rankScale,
            isVisualOnly: true,
            visualColorHex: colorHex,
            hitIds: this.acquireHitSet(),
          });
        }
        break;
      }

      case 'pendulum': {
        const len = Math.max(8, Math.min(18, targetDist || 12));
        const px1 = ox + Math.cos(angle) * len * 0.5;
        const pz1 = oz + Math.sin(angle) * len * 0.5;
        if (this.beams.length < 76) {
          this.beams.push({
            id: this.nextId++,
            x1: ox - Math.cos(angle) * len * 0.5,
            z1: oz - Math.sin(angle) * len * 0.5,
            x2: px1,
            z2: pz1,
            y1: 1.0,
            y2: 1.0,
            width: isAwakened ? 0.42 : 0.28,
            life: 0.34,
            maxLife: 0.34,
            kind: 'laser',
            isUlt: isAwakened,
            isVisualOnly: true,
            visualColorHex: colorHex,
          });
        }
        break;
      }

      case 'minkowski': {
        const r = (5.5 + effRank * 0.45) * rankScale;
        if (this.rings.length < 62) {
          this.rings.push({
            id: this.nextId++,
            x: ox,
            z: oz,
            radius: 0.6,
            maxRadius: r,
            life: 0.42,
            maxLife: 0.42,
            tone: 'player',
            showSphere: true,
          });
        }
        break;
      }

      default: {
        if (this.rings.length < 62) {
          this.rings.push({
            id: this.nextId++,
            x: ox,
            z: oz,
            radius: 0.4,
            maxRadius: 3.0 * rankScale,
            life: 0.25,
            maxLife: 0.25,
            tone: 'player',
          });
        }
        break;
      }
    }
  }

