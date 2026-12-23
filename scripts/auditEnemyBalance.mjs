import { constrainToArena } from '../src/game/arenaTopology.ts';
import { ARENA_BOSSES, WEAPON_DEFS, buildRunConfig, computeMissionTierThreat, evaluateSynergies } from '../src/game/catalog.ts';
import { computeMeritBonuses, createDefaultMeritStore } from '../src/game/merits.ts';
import { MonolithEngine } from '../src/game/monolithEngine.ts';
import { SPAWN_ARENAS } from '../src/game/progression.ts';
import { gameAudio } from '../src/game/sound.ts';
import { createDefaultWeaponTreeStore } from '../src/game/weaponTree.ts';

// Silence Web Audio in Node CLI simulation
for (const k of Object.getOwnPropertyNames(Object.getPrototypeOf(gameAudio))) {
  if (k.startsWith('play')) gameAudio[k] = () => {};
}

// =============================================================================
// 1. THEORETICAL PLAYER BUILD MILESTONES (2m, 5m, 8m, 10m)
// =============================================================================
const MILESTONES = [
  {
    label: '2m',
    sec: 120,
    level: 7,
    bossesDefeated: 1,
    weapons: { lance: 3, orbit: 2 },
    variants: {},
    ultimates: {},
    passives: { passive_damage: 1, passive_reload: 1 },
  },
  {
    label: '5m',
    sec: 300,
    level: 16,
    bossesDefeated: 3,
    weapons: { lance: 5, orbit: 4, laser: 4, disc: 3 },
    variants: { lance: 'lance_var_velocity' },
    ultimates: {},
    passives: { passive_damage: 2, passive_reload: 2, passive_area: 1, passive_hull: 1 },
  },
  {
    label: '8m',
    sec: 480,
    level: 25,
    bossesDefeated: 5,
    weapons: { lance: 6, orbit: 5, laser: 6, disc: 4 },
    variants: { lance: 'lance_var_velocity', laser: 'laser_var_focus' },
    ultimates: { lance: 'lance_hypersonic', laser: 'laser_sweep' },
    passives: { passive_damage: 3, passive_reload: 3, passive_area: 2, passive_crit: 2, passive_hull: 2 },
  },
  {
    label: '10m',
    sec: 600,
    level: 32,
    bossesDefeated: 6,
    weapons: { lance: 6, orbit: 6, laser: 6, disc: 6 },
    variants: {
      lance: 'lance_var_velocity',
      orbit: 'orbit_var_bastion',
      laser: 'laser_var_focus',
      disc: 'disc_var_blades',
    },
    ultimates: {
      lance: 'lance_hypersonic',
      orbit: 'orbit_fortress',
      laser: 'laser_sweep',
      disc: 'disc_spin',
    },
    passives: {
      passive_damage: 4,
      passive_reload: 4,
      passive_area: 3,
      passive_crit: 3,
      passive_hull: 3,
      passive_reactive_armor: 2,
    },
  },
];

function measureTheoreticalPlayerDps(arenaId, milestone, bossMode) {
  const cfg = buildRunConfig('AUDIT', 'lance', 'chaos', undefined, { arenaId });
  const e = new MonolithEngine(cfg);
  e.elapsedSec = milestone.sec;
  e.level = milestone.level;
  e.bossesDefeated = milestone.bossesDefeated;
  e.weaponRanks = { ...milestone.weapons };
  e.weaponVariants = { ...milestone.variants };
  e.weaponUltimates = { ...milestone.ultimates };
  e.passiveRanks = { ...milestone.passives };
  e.godMode = true;
  e.enemies.length = 0;

  const points = [];
  const count = bossMode ? 1 : 20;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = bossMode ? 5.5 : 4.2 + (i % 4) * 2.1;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const dummy = e.spawnEnemyAt('cube_scout', x, z, false, false, { disableRandomModifier: true });
    Object.assign(dummy, { hp: 1e8, maxHp: 1e8, isBoss: bossMode, radius: bossMode ? 2.6 : 0.85 });
    points.push([dummy, x, z]);
  }

  let totalDmg = 0;
  const origDmg = e.damageEnemy.bind(e);
  e.damageEnemy = (t, ...args) => {
    const before = t.hp;
    origDmg(t, ...args);
    totalDmg += Math.max(0, before - t.hp);
  };

  const simSec = 10;
  const dt = 1 / 30;
  const steps = Math.round(simSec / dt);
  for (let i = 0; i < steps; i++) {
    e.enemies.length = points.length;
    for (const [t, x, z] of points) {
      t.x = x;
      t.z = z;
    }
    if (i % 45 === 0) {
      e.keys.clear();
      e.keys.add(['arrowright', 'arrowdown', 'arrowleft', 'arrowup'][Math.floor(i / 45) % 4]);
    }
    e.step(dt, 16 / 9);
  }
  return {
    dps: totalDmg / simSec,
    maxHp: e.maxHp,
  };
}

function sampleArenaEnemiesAt(arenaId, milestone) {
  const cfg = buildRunConfig('AUDIT', 'lance', 'chaos', undefined, { arenaId });
  const e = new MonolithEngine(cfg);
  e.elapsedSec = milestone.sec;
  e.level = milestone.level;
  e.bossesDefeated = milestone.bossesDefeated;
  e.enemies.length = 0;

  const arena = SPAWN_ARENAS.find((a) => a.id === arenaId);
  const pool = arena.enemyPool.filter((k) => k !== 'chrono_mini');
  const isAllElite = arenaId === 'hourglass_sanctum';

  let stdHpSum = 0;
  let stdDmgSum = 0;
  let stdSpdSum = 0;
  let eliteHpSum = 0;
  let eliteDmgSum = 0;

  for (const kind of pool) {
    const std = e.spawnEnemyAt(kind, 12, 0, isAllElite, false, { disableRandomModifier: true });
    stdHpSum += std.maxHp;
    stdDmgSum += std.damage;
    stdSpdSum += std.speed;

    const eli = e.spawnEnemyAt(kind, 14, 0, true, false, { disableRandomModifier: true });
    eliteHpSum += eli.maxHp;
    eliteDmgSum += eli.damage;
  }

  const miniKind = pool[Math.floor(pool.length / 2)] ?? pool[0];
  const miniSample = e.spawnEnemyAt(miniKind, 15, 0, isAllElite, false, {
    forcedModifier: 'miniboss',
    disableRandomModifier: true,
  });

  const bossPool = ARENA_BOSSES[arenaId];
  let bossHpSum = 0;
  let bossDmgSum = 0;
  for (const bk of bossPool) {
    const b = e.spawnEnemyAt(bk, 18, 0, true, true, { disableRandomModifier: true });
    bossHpSum += b.maxHp;
    bossDmgSum += b.damage;
  }

  const t = milestone.sec;
  const approxSpawnRate = isAllElite
    ? 0.45
    : 2.28 + Math.min(14.5, t * 0.021);

  return {
    stdHp: stdHpSum / pool.length,
    stdDmg: stdDmgSum / pool.length,
    stdSpd: stdSpdSum / pool.length,
    eliteHp: eliteHpSum / pool.length,
    eliteDmg: eliteDmgSum / pool.length,
    miniBossHp: miniSample.maxHp,
    bossHp: bossHpSum / bossPool.length,
    bossDmg: bossDmgSum / bossPool.length,
    approxSpawnRate,
  };
}

// =============================================================================
// 2. REAL PLAYED BOT RUN ACROSS EACH ARENA (AVERAGE KITING PLAYER)
// =============================================================================
const DIRS = 16;
const DIR_COS = Array.from({ length: DIRS }, (_, i) => Math.cos((i / DIRS) * Math.PI * 2));
const DIR_SIN = Array.from({ length: DIRS }, (_, i) => Math.sin((i / DIRS) * Math.PI * 2));

function runPlayedSim(arenaId, seedWord, maxDurationSec = 720, opts = {}) {
  const cfg = buildRunConfig(seedWord, 'lance', 'chaos', opts.meritBonuses, {
    arenaId,
    missionTier: opts.missionTier ?? 1,
  });
  cfg.weaponTree = opts.weaponTree ?? createDefaultWeaponTreeStore();
  const engine = new MonolithEngine(cfg);
  engine.startPointer(0, 0);

  const dt = 0.05;
  let steerTimer = 0;
  let desiredWx = 1;
  let desiredWz = 0;
  let hpAt3m = null;
  let hpAt5m = null;
  let enemiesAt5m = null;
  let levelAt5m = null;

  const maxSteps = Math.ceil(maxDurationSec / dt) + 60;
  for (let step = 0; step < maxSteps && engine.elapsedSec < maxDurationSec; step++) {
    steerTimer -= dt;
    if (steerTimer <= 0) {
      steerTimer = 0.2;
      const px = engine.playerX;
      const pz = engine.playerZ;
      let bestScore = -Infinity;
      let bestIdx = 0;
      const centerDist = Math.hypot(px, pz);

      for (let d = 0; d < DIRS; d++) {
        const ca = DIR_COS[d];
        const sa = DIR_SIN[d];
        const probeX = px + ca * 2.8;
        const probeZ = pz + sa * 2.8;
        let score = (ca * desiredWx + sa * desiredWz) * 0.9;

        const col = constrainToArena(arenaId, probeX, probeZ, px, pz, 0.9, engine.arenaSeed);
        if (col.hit) score -= 20;

        for (let i = 0; i < engine.enemies.length; i++) {
          const en = engine.enemies[i];
          const dx = en.x - px;
          const dz = en.z - pz;
          if (dx * dx + dz * dz > 16 * 16) continue;
          const distProbe = Math.hypot(en.x - probeX, en.z - probeZ);
          const safeDist = en.radius + (en.isBoss ? 6.2 : en.isElite ? 4.6 : 3.6);
          if (distProbe < safeDist) {
            score -= (safeDist - distProbe) * (en.isBoss ? 15 : en.isElite ? 8.5 : 5);
          }
        }
        for (let i = 0; i < engine.projectiles.length; i++) {
          const pr = engine.projectiles[i];
          if (pr.kind !== 'enemy_orb' && pr.kind !== 'enemy_arrow' && pr.kind !== 'enemy_lob') continue;
          const dOrb = Math.hypot(pr.x - probeX, pr.z - probeZ);
          if (dOrb < pr.radius + 3.0) score -= (pr.radius + 3.0 - dOrb) * 9;
        }
        // Dodge telegraphed boss slams, cleaves, and enemy lasers like a real player
        for (let i = 0; i < engine.zones.length; i++) {
          const z = engine.zones[i];
          if (z.kind === 'boss_slam_telegraph') {
            const dzp = Math.hypot(z.x - probeX, z.z - probeZ);
            if (dzp < z.radius + 1.2) score -= (z.radius + 1.2 - dzp) * 18;
          } else if (z.kind === 'boss_cleave_telegraph' || z.kind === 'enemy_laser_telegraph') {
            const lx = z.tx - z.x;
            const lz = z.tz - z.z;
            const lSq = lx * lx + lz * lz || 1;
            const tProj = Math.max(0, Math.min(1, ((probeX - z.x) * lx + (probeZ - z.z) * lz) / lSq));
            const dl = Math.hypot(probeX - (z.x + tProj * lx), probeZ - (z.z + tProj * lz));
            const halfW = (z.width ?? 2.4) * 0.5 + 1.4;
            if (dl < halfW) score -= (halfW - dl) * 20;
          }
        }
        for (let i = 0; i < engine.beams.length; i++) {
          const b = engine.beams[i];
          if (b.kind !== 'enemy_laser') continue;
          const lx = b.x2 - b.x1;
          const lz = b.z2 - b.z1;
          const lSq = lx * lx + lz * lz || 1;
          const tProj = Math.max(0, Math.min(1, ((probeX - b.x1) * lx + (probeZ - b.z1) * lz) / lSq));
          const dl = Math.hypot(probeX - (b.x1 + tProj * lx), probeZ - (b.z1 + tProj * lz));
          const halfW = (b.width ?? 1.2) * 0.5 + 1.6;
          if (dl < halfW) score -= (halfW - dl) * 24;
        }
        // Gently attract toward nearby XP orbs so the bot sweeps its trail
        const orbs = engine.xpOrbs;
        if (orbs && orbs.length > 0) {
          let orbPull = 0;
          const maxCheck = Math.min(orbs.length, 48);
          for (let i = 0; i < maxCheck; i++) {
            const o = orbs[i];
            const ox = o.x - px;
            const oz = o.z - pz;
            const od = Math.hypot(ox, oz);
            if (od > 0.8 && od < 18) {
              orbPull += ((ca * ox + sa * oz) / od) * (1 - od / 18);
            }
          }
          score += Math.min(4.2, orbPull * 0.45);
        }
        if (centerDist > 42) {
          score += (ca * (-px / centerDist) + sa * (-pz / centerDist)) * 2.4;
        }
        if (score > bestScore) {
          bestScore = score;
          bestIdx = d;
        }
      }
      desiredWx = DIR_COS[bestIdx];
      desiredWz = DIR_SIN[bestIdx];
      const ix = desiredWx - desiredWz;
      const iy = (desiredWx + desiredWz) / 1.26;
      const pLen = Math.hypot(ix, iy) || 1;
      engine.pointerOriginX = 0;
      engine.pointerOriginY = 0;
      engine.pointerCurX = (ix / pLen) * 46;
      engine.pointerCurY = (iy / pLen) * 46;
    }

    const res = engine.step(dt, 16 / 9);
    if (hpAt3m === null && engine.elapsedSec >= 180) hpAt3m = Math.round((engine.hp / engine.maxHp) * 100);
    if (hpAt5m === null && engine.elapsedSec >= 300) {
      hpAt5m = Math.round((engine.hp / engine.maxHp) * 100);
      enemiesAt5m = engine.enemies.length;
      levelAt5m = engine.level;
    }

    if (res.leveledUp) {
      const choices = engine.rollChoices();
      if (choices.length > 0) {
        const hpRatio = engine.hp / Math.max(1, engine.maxHp);
        const scored = choices.map((c) => {
          let s = 0;
          if (c.isAwakening) s += 100;
          else if (c.isVariantTier) s += 65;
          if (c.category === 'weapon') {
            const rank = engine.weaponRanks[c.id] ?? 0;
            s += rank > 0 ? 22 + rank * 4 : Object.keys(engine.weaponRanks).length < 4 ? 18 : 8;
          } else {
            const nextP = { ...engine.passiveRanks, [c.id]: (engine.passiveRanks[c.id] ?? 0) + 1 };
            const curSyn = evaluateSynergies(engine.weaponRanks, engine.passiveRanks).filter((x) => x.active).length;
            const nxtSyn = evaluateSynergies(engine.weaponRanks, nextP).filter((x) => x.active).length;
            if (nxtSyn > curSyn) s += 45;
            if (c.id === 'passive_damage' || c.id === 'passive_reload' || c.id === 'passive_area') s += 20;
            else if (c.id === 'passive_hull' || c.id === 'passive_reactive_armor') s += hpRatio < 0.65 ? 30 : 14;
            else s += 10;
          }
          return { c, s };
        });
        scored.sort((a, b) => b.s - a.s);
        engine.applyUpgrade(scored[0].c);
        const pending = engine.pendingEvolution;
        if (pending) {
          const wDef = WEAPON_DEFS[pending.weaponId];
          if (pending.tier === 'variant') {
            if (wDef.variants?.[0]) engine.selectWeaponVariant(pending.weaponId, wDef.variants[0].id);
            else engine.skipWeaponVariant(pending.weaponId);
          } else if (wDef.ultimates?.[0]) {
            engine.selectUltimateVariant(pending.weaponId, wDef.ultimates[0].id);
          }
        }
      }
    }
    if (res.gameOver) break;
  }

  const activeBoss = engine.enemies.some((en) => en.isBoss && !en.isDecoy);
  return {
    elapsedSec: engine.elapsedSec,
    kills: engine.kills,
    bosses: engine.bossesDefeated,
    level: engine.level,
    hpAt3m,
    hpAt5m,
    enemiesAt5m,
    levelAt5m,
    activeBossAtEnd: activeBoss,
    enemiesAtEnd: engine.enemies.length,
  };
}

function fmtClock(s) {
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
}

console.log('=== MAGIC GEOMETRY — AUDIT EQUILIBRAGE ENNEMIS (6 ARENES · 2m / 5m / 8m / 10m) ===\n');

for (const arena of SPAWN_ARENAS) {
  console.log(`--- [${arena.id}] ${arena.name} (diff x${arena.difficultyMult.toFixed(2)}) ---`);
  for (const ms of MILESTONES) {
    const pack = measureTheoreticalPlayerDps(arena.id, ms, false);
    const single = measureTheoreticalPlayerDps(arena.id, ms, true);
    const en = sampleArenaEnemiesAt(arena.id, ms);
    const stdTtk = en.stdHp / Math.max(1, single.dps);
    const eliteTtk = en.eliteHp / Math.max(1, single.dps);
    const miniTtk = en.miniBossHp / Math.max(1, single.dps);
    const bossTtk = en.bossHp / Math.max(1, single.dps);
    const spawnHpPerSec = en.stdHp * en.approxSpawnRate;
    const pressure = spawnHpPerSec / Math.max(1, pack.dps);
    const hitsToDie = pack.maxHp / Math.max(1, en.stdDmg);

    console.log(
      `  ${ms.label.padEnd(3)} | PackDPS:${String(Math.round(pack.dps)).padStart(5)} BossDPS:${String(Math.round(single.dps)).padStart(4)} ` +
        `| StdHP:${String(Math.round(en.stdHp)).padStart(5)} (${stdTtk.toFixed(2)}s) ` +
        `| EliHP:${String(Math.round(en.eliteHp)).padStart(5)} (${eliteTtk.toFixed(1)}s) ` +
        `| Mini:${String(Math.round(en.miniBossHp)).padStart(6)} (${miniTtk.toFixed(1)}s) ` +
        `| Boss:${String(Math.round(en.bossHp)).padStart(7)} (${bossTtk.toFixed(1)}s) ` +
        `| Press:${pressure.toFixed(2)} | Dmg:${Math.round(en.stdDmg)} (${hitsToDie.toFixed(1)} hits)`
    );
  }
  const r1 = runPlayedSim(arena.id, 'ALPHA', 660);
  const r2 = runPlayedSim(arena.id, 'SIGMA', 660);
  const avgSec = (r1.elapsedSec + r2.elapsedSec) / 2;
  const avgKills = Math.round((r1.kills + r2.kills) / 2);
  const avgBosses = ((r1.bosses + r2.bosses) / 2).toFixed(1);
  console.log(
    `  SIM JOUEE (2 seeds, cap 11:00) => Survie moy: ${fmtClock(avgSec)} (${fmtClock(r1.elapsedSec)}[Lv${r1.level},E${r1.enemiesAtEnd}${r1.activeBossAtEnd ? ',BOSS' : ''}] / ${fmtClock(r2.elapsedSec)}[Lv${r2.level},E${r2.enemiesAtEnd}${r2.activeBossAtEnd ? ',BOSS' : ''}]) ` +
      `| Kills: ${avgKills} | Boss: ${avgBosses} | @5m: Lv.${r1.levelAt5m ?? '-'} Enn.${r1.enemiesAt5m ?? '-'}\n`
  );
}

// =============================================================================
// 3. v03.16.000 PROGRESSION GAP & TIER ESCALATION AUDIT (T1 0% vs T10 1% vs T28 75%)
// =============================================================================
function makeUpgradeProfile(kind) {
  const merits = createDefaultMeritStore();
  const tree = createDefaultWeaponTreeStore();
  if (kind === '1pct') {
    merits.sockets.might = ['normal'];
    tree.weaponRanks.lance = 1;
  } else if (kind === '75pct') {
    // Legal 75% veteran profile obeying MERIT_MAX_CAPS (4/5 ult, 7/10 pow, 19/50 norm) + Lv.11 Mastery (73% of Lv.15)
    merits.sockets.might = ['ultimate', 'powerful', 'powerful', 'normal', 'normal'];
    merits.sockets.haste = ['ultimate', 'powerful', 'powerful', 'normal', 'normal'];
    merits.sockets.vitality = ['ultimate', 'powerful', 'normal', 'normal', 'normal'];
    merits.sockets.siphon = ['ultimate', 'powerful', 'normal', 'normal'];
    merits.sockets.amplitude = ['powerful', 'normal', 'normal', 'normal'];
    merits.sockets.velocity = ['normal', 'normal', 'normal', 'normal'];
    merits.sockets.compression = ['normal', 'normal', 'normal'];
    for (const wid of Object.keys(WEAPON_DEFS)) {
      tree.weaponRanks[wid] = 11;
    }
  }
  return { meritBonuses: computeMeritBonuses(merits, 100), weaponTree: tree };
}

function measureProfileDps(missionTier, profile) {
  const ms = MILESTONES[1]; // 5m reference build
  const cfg = buildRunConfig('ALPHA', 'lance', 'chaos', profile.meritBonuses, { arenaId: 'base', missionTier });
  cfg.weaponTree = profile.weaponTree;
  const e = new MonolithEngine(cfg);
  e.elapsedSec = ms.sec;
  e.level = ms.level;
  e.bossesDefeated = ms.bossesDefeated;
  e.weaponRanks = { ...ms.weapons };
  e.weaponVariants = { ...ms.variants };
  e.weaponUltimates = { ...ms.ultimates };
  e.passiveRanks = { ...ms.passives };
  e.godMode = true;
  e.enemies.length = 0;
  const dummy = e.spawnEnemyAt('cube_scout', 5.5, 0, false, false, { disableRandomModifier: true });
  Object.assign(dummy, { hp: 1e8, maxHp: 1e8, isBoss: true, radius: 2.2 });
  let totalDmg = 0;
  const origDmg = e.damageEnemy.bind(e);
  e.damageEnemy = (t, ...args) => {
    const before = t.hp;
    origDmg(t, ...args);
    totalDmg += Math.max(0, before - t.hp);
  };
  const dt = 1 / 30;
  for (let i = 0; i < 300; i++) {
    e.enemies.length = 1;
    dummy.x = 5.5;
    dummy.z = 0;
    e.step(dt, 16 / 9);
  }
  return { dps: totalDmg / 10, maxHp: e.maxHp };
}

console.log('=== v03.16.000 — AUDIT ECART DE PUISSANCE & MENACE PAR PALIER (mot 5 lettres "ALPHA") ===');
const p0 = makeUpgradeProfile('0pct');
const p1 = makeUpgradeProfile('1pct');
const p75 = makeUpgradeProfile('75pct');
const dT1 = measureProfileDps(1, p0);
const dT28 = measureProfileDps(28, p75);
const powerRatio = dT28.dps / Math.max(1, dT1.dps);
const hpRatio = dT28.maxHp / Math.max(1, dT1.maxHp);
console.log(
  `  Puissance 5m : T1 (0%) DPS=${Math.round(dT1.dps)} PV=${Math.round(dT1.maxHp)} | ` +
    `T28 (75%) DPS=${Math.round(dT28.dps)} PV=${Math.round(dT28.maxHp)} => Ratio DPS x${powerRatio.toFixed(2)}, PV x${hpRatio.toFixed(2)}`
);
for (const [label, tier, profile, word] of [
  ['Palier 1  ( 0% upg) · ALPHA (5L)', 1, p0, 'ALPHA'],
  ['Palier 1  ( 0% upg) · INFINITY (8L)', 1, p0, 'INFINITY'],
  ['Palier 10 ( 1% upg) · ALPHA (5L)', 10, p1, 'ALPHA'],
  ['Palier 28 (75% upg) · ALPHA (5L)', 28, p75, 'ALPHA'],
]) {
  const threat = computeMissionTierThreat(tier);
  const r = runPlayedSim('base', word, 660, {
    missionTier: tier,
    meritBonuses: profile.meritBonuses,
    weaponTree: profile.weaponTree,
  });
  console.log(
    `  ${label.padEnd(37)} | Menace HPx${threat.hpMult.toFixed(2)} DMGx${threat.dmgMult.toFixed(2)} Eli+${Math.round(threat.eliteBonus * 100)}% ` +
      `| Survie ${fmtClock(r.elapsedSec)} | Kills ${String(r.kills).padStart(4)} | Boss ${r.bosses} | Lv.${r.level}`
  );
}

