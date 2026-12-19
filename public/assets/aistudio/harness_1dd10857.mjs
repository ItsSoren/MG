import { MonolithEngine } from './source/monolithEngine.ts';
import { buildRunConfig, WEAPON_DEFS, getUltimatesForWeapon } from './source/catalog.ts';
import fs from 'node:fs';

const words = ['QUARTZ','CIPHER','VECTOR','MOSAIC','SILICA','COBALT','SPHERE','PLANAR','BISMUT','GALAXY'];
const profiles = ['Stationary novice','Wandering novice','Clockwise circler','Figure-eight runner','Crystal collector','Cautious kiter','Threat dodger','Balanced hunter','Aggressive collector','Adaptive expert'];
function random(seed) {
  let a = seed >>> 0;
  return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function steer(e, p, t, rng, state) {
  const x = e.playerX, z = e.playerZ;
  let dx = 0, dz = 0;
  if (p === 0) return [0,0];
  if (p === 1) {
    if (t >= state.next) { state.angle = rng() * Math.PI * 2; state.next = t + 1.4 + rng() * 1.8; }
    dx = Math.cos(state.angle); dz = Math.sin(state.angle);
  } else if (p === 2) {
    const r = Math.max(0.1, Math.hypot(x,z));
    if (r < 2) { dx = 1; dz = 0; } else { dx = -z/r - 0.12*x/r*(r-16); dz = x/r - 0.12*z/r*(r-16); }
  } else if (p === 3) {
    dx = Math.cos(t * 0.55); dz = 0.95 * Math.cos(t * 1.1 + 0.5);
  } else {
    let cx = 0, cz = 0, best = Infinity;
    for (const c of e.crystals) {
      const d = Math.hypot(c.x-x, c.z-z);
      const cost = d / Math.sqrt(Math.max(1,c.value));
      if (cost < best) { best = cost; cx = c.x-x; cz = c.z-z; }
    }
    const cr = Math.max(0.01, Math.hypot(cx,cz));
    if (Number.isFinite(best)) { dx = cx/cr; dz = cz/cr; }
    else { dx = Math.cos(t*0.43); dz = Math.sin(t*0.43); }
    if (p === 5 || p === 6 || p === 7 || p === 9) {
      let rx = 0, rz = 0;
      const radius = p === 5 ? 13 : p === 6 ? 8 : p === 7 ? 8 : 11;
      for (const enemy of e.enemies) {
        const ex = x-enemy.x, ez = z-enemy.z, d = Math.max(0.5, Math.hypot(ex,ez)-enemy.radius);
        if (d < radius) { const force = (radius-d)/radius; const norm = Math.max(0.5,Math.hypot(ex,ez)); rx += ex/norm*force; rz += ez/norm*force; }
      }
      if (p !== 5) for (const q of e.projectiles) {
        if (q.kind !== 'enemy_orb') continue;
        const ex = x - (q.x + q.vx * 0.35), ez = z - (q.z + q.vz * 0.35);
        const d = Math.max(0.5,Math.hypot(ex,ez));
        if (d < 5) { rx += ex/d*(5-d)*0.45; rz += ez/d*(5-d)*0.45; }
      }
      const strength = p === 5 ? 3.2 : p === 6 ? 5 : p === 7 ? 3.2 : 4.5;
      if (p === 6) { dx *= 0.35; dz *= 0.35; }
      dx += rx*strength; dz += rz*strength;
    }
    if (p === 6 || p === 7 || p === 9) {
      for (const q of e.zones) {
        if (!q.kind.includes('telegraph') && !q.kind.includes('scar')) continue;
        const ex = x-q.x, ez = z-q.z, d = Math.max(0.5,Math.hypot(ex,ez));
        if (d < q.radius + 3) { dx += ex/d*1.6; dz += ez/d*1.6; }
      }
    }
    if (p === 8 || p === 9) {
      let near = null, dist = Infinity;
      for (const enemy of e.enemies) { const d = Math.hypot(enemy.x-x,enemy.z-z); if (d < dist) { near = enemy; dist = d; } }
      if (near && dist > 0.01) {
        const ex = (near.x-x)/dist, ez = (near.z-z)/dist;
        if (p === 8) { dx += ex*0.9; dz += ez*0.9; }
        else { dx += -ez*0.75; dz += ex*0.75; }
      }
    }
  }
  return [dx,dz];
}
function choose(e,p,rng) {
  const cards = e.rollChoices();
  if (!cards.length) return;
  let selected = cards[0];
  if (p <= 1) selected = cards[Math.floor(rng()*cards.length)];
  else {
    function score(c) {
      if (c.category === 'weapon') {
        const owned = e.weaponRanks[c.id] || 0;
        if (p === 2) return (owned ? 4 : 1) + c.nextRank*0.3 + (c.isAwakening?3:0);
        if (p === 3) return (owned ? 3 : 3.5) + (c.isAwakening?4:0);
        if (p === 4) return (owned ? 2 : 3.5) + (c.isVariantTier?1:0);
        if (p === 5) return (owned ? 2.5 : 1.4) + (c.isAwakening?2:0);
        if (p === 8) return (owned ? 4 : 3) + (c.isAwakening?4:0);
        return (owned ? 3.5 : 2.7) + (c.isAwakening?4:0) + (c.isVariantTier?1:0);
      }
      const id = c.id;
      if (p === 5 || p === 6) return ['passive_hull','passive_reactive_armor','passive_vampirism'].includes(id) ? 5 : 1.3;
      if (p === 2 || p === 3 || p === 8) return 1.2;
      if (p === 4) return id === 'passive_area' ? 4.1 : 2;
      if (id === 'passive_damage' || id === 'passive_reload') return 5.2;
      if (id === 'passive_area' || id === 'passive_hull' || id === 'passive_vampirism') return 4.2;
      return 2.2;
    }
    selected = [...cards].sort((a,b) => score(b)-score(a))[0];
  }
  e.applyUpgrade(selected);
  if (e.pendingEvolution) {
    const {weaponId,tier} = e.pendingEvolution;
    if (tier === 'variant') {
      const variants = WEAPON_DEFS[weaponId].variants || [];
      if (variants.length) e.selectWeaponVariant(weaponId,variants[0].id); else e.skipWeaponVariant(weaponId);
    } else {
      const ult = getUltimatesForWeapon(weaponId,e.weaponVariants[weaponId])[0] || WEAPON_DEFS[weaponId].ultimates?.[0];
      if (ult) e.selectUltimateVariant(weaponId,ult.id);
      else throw new Error('No ultimate for '+weaponId);
    }
  }
}
function run(p, seed, cap) {
  const rng = random(18537 + p*1009 + seed*109);
  const globalRng = random(6001+seed*79);
  Math.random = globalRng;
  const e = new MonolithEngine(buildRunConfig(words[seed], 'lance', 'chaos', undefined, {arenaId:'base'}));
  const state = {angle:0,next:0};
  e.startPointer(0,0,'cursor');
  let ticks = 0, picks = 0, lastHp = e.hp;
  for (; ticks < cap*20; ticks++) {
    if (ticks % 4 === 0) {
      let [dx,dz] = steer(e,p,e.elapsedSec,rng,state);
      // Convert desired world direction to screen input using the game movement mapping.
      const ix = (dx-dz)*Math.SQRT1_2, iy = (dx+dz)*Math.SQRT1_2/1.26;
      const n = Math.hypot(ix,iy);
      e.setCursorOffset(n > 0.00001 ? ix/n*90 : 0, n > 0.00001 ? iy/n*90 : 0);
    }
    const result = e.step(0.05, 16/9);
    if (e.deathPhase !== 'none' || result.gameOver) break;
    for (let j=0; j<result.levelsGained; j++) { choose(e,p,rng); picks++; }
  }
  return {profile:profiles[p], profileIndex:p, seed:words[seed], elapsedSec:+e.elapsedSec.toFixed(2), kills:e.kills, level:e.level, bosses:e.bossesDefeated, capped:e.deathPhase==='none' && ticks>=cap*20, picks, hp:+e.hp.toFixed(1), weapons:e.weaponRanks, passives:e.passiveRanks};
}
const pArg = process.argv[2] ?? 'all', games = +(process.argv[3] ?? 10), cap = +(process.argv[4] ?? 720);
const selected = pArg === 'all' ? Array.from({length:10},(_,i)=>i) : pArg.split(',').map(Number);
const cappedSet = process.env.SIM_CAPPED_FROM ? new Set(fs.readFileSync(process.env.SIM_CAPPED_FROM,'utf8').trim().split('\n').map(JSON.parse).filter(r=>r.capped).map(r=>r.profileIndex+':'+r.seed)) : null;
const out = process.env.SIM_OUT || './results.jsonl';
for (const p of selected) for (let seed=0;seed<games;seed++) {
  if (cappedSet && !cappedSet.has(p+':'+words[seed])) continue;
  if (process.env.SIM_SEED_BUCKET !== undefined && seed % 3 !== +process.env.SIM_SEED_BUCKET) continue;
  const r = run(p,seed,cap);
  fs.appendFileSync(out,JSON.stringify(r)+'\n');
  process.stdout.write(JSON.stringify({profile:r.profile,seed:r.seed,sec:r.elapsedSec,kills:r.kills,level:r.level,bosses:r.bosses,capped:r.capped})+'\n');
}

