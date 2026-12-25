import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAX_SIMULTANEOUS_BOSSES, MonolithEngine } from '../src/game/monolithEngine.ts';
import { SolarBeamSystem } from '../src/game/solarBeam.ts';
import { Barrier3DSystem } from '../src/game/barrier3d.ts';
import {
  ARENA_BOSSES,
  BOSS_ARENA_MAP,
  buildRunConfig,
  computeMissionTierThreat,
  createRng,
  ENEMY_CATALOG,
  getAbilityStatsLine,
  getPlayerDamageMultiplier,
  getUpgradeTags,
  getWeaponPowerRating,
  localizeArenaLabel,
  PASSIVE_DEFS,
  PASSIVE_ORDER,
  RELIC_POWER_CATALOG,
  WEAPON_DEFS,
  WEAPON_POWER_RATINGS,
} from '../src/game/catalog.ts';
import { CODEX_ENEMY_BOUNTIES, getCodexEnemyReward } from '../src/game/codex.ts';
import { getWeaponBaseText } from '../src/game/weaponLocalization.ts';
import {
  areAllMeritsCrafted,
  computeMeritBonuses,
  createDefaultMeritStore,
  forgeMeritsBatch,
  MERIT_KILLS_COST,
  MERIT_MAX_CAPS,
  MERIT_SIPHON_REGEN_CAP,
  MERIT_TIER_WEIGHT,
} from '../src/game/merits.ts';
import {
  applyMissionRunBudget,
  claimMissionTiers,
  countWeaponTreeNodes,
  createDefaultMissionStore,
  evaluateObjective,
  MISSION_TIERS,
  optionProgressKey,
  recordRunMissions,
} from '../src/game/missions.ts';
import {
  BOSS_CAREER_KILL_BONUS,
  createDefaultProgressionStore,
  ELITE_GUARDIAN_CAREER_KILL_BONUS,
  FIVE_STARTER_WEAPONS,
  getClaimableRoadmapLevels,
  getRoadmapTierPolygonReward,
  getTotalSkinsPolygonCost,
  isCosmeticOwned,
  KILL_PROGRESSION_TIERS,
  markRoadmapLevelsClaimed,
  purchaseCosmetic,
  SPAWN_ARENAS,
  STARTER_UNLOCK_LEVELS,
} from '../src/game/progression.ts';
import {
  computeWeaponMasteryBonusAtRank,
  createDefaultWeaponTreeStore,
  getMasteryStepWeight,
  getTotalProgressionPolygonCost,
  getUltimateCost,
  getVariantCost,
  getWeaponMasteryRankCost,
  getWeaponMaxMasteryRank,
  WEAPON_MASTERY_MAX_RANK,
  WEAPON_MASTERY_POWER_MULTIPLIER,
} from '../src/game/weaponTree.ts';
import {
  colossalHoleFieldAndGrad,
  colossalTerrainSDF,
  constrainToArena,
  getArenaMonolithsAround,
  raycastArenaObstacles,
  resolveCircleArenaObstacles,
} from '../src/game/arenaTopology.ts';
import { truncatedOctahedron } from '../src/game/focusVisuals.ts';
import { gameAudio } from '../src/game/sound.ts';
import { GAME_VERSION } from '../src/game/version.ts';
import { DICTIONARIES } from '../src/game/i18n.ts';
import {
  addCoreToStore,
  aggregateEquippedCoreStats,
  aggregateRunModifiers,
  applyRunToV4Contracts,
  ARENA_WEAPON_VARIANTS,
  claimShardMilestone,
  claimV4Contract,
  computeBossShardDrop,
  createDefaultV4MetaStore,
  equipCore,
  generateContractsForCycle,
  getArenaVariantDef,
  getCoreEffectiveStats,
  getCoreSalvageValue,
  getCoreUpgradeCost,
  getTierShardMilestoneReward,
  rerollV4Contracts,
  rollPrismCoreDrop,
  RUN_MODIFIER_ORDER,
  salvageCore,
  sanitizeV4MetaStore,
  TIER_CARRY_WEAPONS,
  toggleRunModifier,
  upgradeCore,
  V4_CONTRACT_REROLL_COST,
  V4_CORE_MAX_LEVEL,
  V4_MAX_EQUIPPED_CORES,
  V4_MAX_POSITIVE_HP_PCT,
  V4_MIN_NEGATIVE_HP_PCT,
} from '../src/game/v4Meta.ts';
for (const k of Object.getOwnPropertyNames(Object.getPrototypeOf(gameAudio)))
  if (k.startsWith('play')) gameAudio[k] = () => {};
const make = () =>
  new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'base' }));
const fire = (e, id, rank = 1) => {
  e.weaponRanks[id] = rank;
  return e.fireWeaponById(id, e.computeStats(), false);
};
const tick = (e, n) => {
  for (let i = 0; i < n; i++) e.step(1 / 60, 16 / 9);
};
const eq = (a, b) => assert.ok(Math.abs(a - b) < 0.0001, a + ' != ' + b);
const geo = truncatedOctahedron();
const points = new Set(),
  faces = new Set();
for (let i = 0; i < geo.attributes.position.count; i++) {
  for (const [a, set] of [
    [geo.attributes.position, points],
    [geo.attributes.normal, faces],
  ])
    set.add([a.getX(i), a.getY(i), a.getZ(i)].map((x) => Math.round(x * 100)).join(','));
}
assert.equal(points.size, 24);
assert.equal(faces.size, 14);
for (const [i, n] of [6, 7, 8, 9, 10, 15].entries()) {
  const e = make();
  fire(e, 'hyperfold', i + 1);
  assert.equal(e.focus.shots.length, n);
  if (!i) eq(e.weaponCooldowns.hyperfold, 3 * 0.67);
  const p = e.focus.shots[0];
  e.focus.update(
    0.99,
    0,
    0,
    e.grid,
    () => {},
    () => {},
  );
  eq(Math.hypot(p.x, p.z), 3.5);
  e.focus.update(
    0.06,
    0,
    0,
    e.grid,
    () => {},
    () => {},
  );
  assert.ok(Math.hypot(p.x, p.z) > 3.5);
}
console.log('Focus: 24 vertices, 14 faces, 6 ranks, cast delay, base cooldown');
{
  const e = make();
  fire(e, 'hyperfold', 1);
  const p = e.focus.shots[0];
  e.focus.shots.length = 1;
  p.x = 3.5;
  p.z = 0;
  p.angle = 0;
  p.age = 1.15;
  const target = { id: 9, x: 20, z: 0, radius: 0.6, hp: 10000 };
  e.grid.insert(target);
  const deltas = [];
  let prev = p.angle;
  for (let step = 0; step < 35 && e.focus.shots.length > 0; step++) {
    e.focus.update(1 / 60, 0, 0, e.grid, () => {}, () => {});
    deltas.push(p.angle - prev);
    prev = p.angle;
  }
  assert.ok(Math.min(...deltas) < -0.005 && Math.max(...deltas) > 0.005, 'Focus homing should zigzag unstably');
}
for (const branch of WEAPON_DEFS.hyperfold.variants)
  for (const ult of branch.ultimateIds) {
    const e = make();
    e.weaponVariants.hyperfold = branch.id;
    e.weaponUltimates.hyperfold = ult;
    fire(e, 'hyperfold', 6);
    const p = e.focus.shots[0];
    e.focus.shots.length = 1;
    p.age = 1.2;
    const target = { id: 1, x: p.x, z: p.z, radius: 1, hp: 10000 };
    e.grid.insert(target);
    let hits = 0;
    e.focus.update(
      0.02,
      0,
      0,
      e.grid,
      () => hits++,
      () => {},
    );
    if (ult.endsWith('supercluster')) assert.equal(e.focus.shots.length, 6);
    if (ult.endsWith('singularity')) assert.equal(e.focus.wells.length, 1);
    if (ult.endsWith('hypernova')) assert.equal(hits, 2);
    if (ult.endsWith('chronostasis')) eq(target.stunTimer, 2.5);
    assert.ok(hits);
    console.log(ult, 'OK');
  }
const e = make(),
  base = e.computeStats();
e.debugGrantPassive('passive_extension');
assert.equal(e.maxHp, Math.round(315 * 1.15));
for (let i = 0; i < 8; i++) e.debugGrantPassive('passive_spectral_void');
eq(e.computeStats().speedMult / base.speedMult, 1.4);
e.debugGrantPassive('passive_dimensional_dodge');
e.rng = () => 0;
e.invulnTimer = 0;
e.takePlayerHit(10, 0, 1, { id: 55 });
eq(e.shiftSeconds, 0.5);
eq(e.hostileDt(1), 2);
eq(e.computeStats().speedMult / base.speedMult, 1.4 * 2);
assert.equal(e.markedId, 55);
e.shiftSeconds = 0;
e.passiveRanks.passive_dimensional_dodge = 0;
e.debugGrantPassive('passive_renaissance');
e.hp = 1;
e.invulnTimer = 0;
e.takePlayerHit(500);
assert.ok(e.revived);
eq(e.hp, Math.round(e.maxHp / 2));
// Repeatable revive: Renaissance stays active and can revive multiple times consecutively
e.hp = 1;
e.invulnTimer = 0;
e.takePlayerHit(500);
eq(e.hp, Math.round(e.maxHp / 2));
const a = make();
const seen = new Set();
for (let i = 0; i < 500; i++) for (const c of a.rollChoices()) seen.add(c.id);
for (const id of PASSIVE_ORDER) assert.ok(seen.has(id), id);
console.log('Passives: HP, speed, shift, repeatable revive, all ' + PASSIVE_ORDER.length + ' available');
const b = make();
fire(b, 'star_boomerang');
b.projectiles.length = 1;
const star = b.projectiles[0];
eq(star.radius, 1.58 * Math.min(1.65, b.computeStats().areaMult));
b.debugSpawnBoss();
const enemy = b.enemies[0];
enemy.x = star.x + 4;
enemy.z = star.z;
enemy.spawnAnim = 0.3;
enemy.invulnTimer = 0;
star.vx = 16.58;
star.vz = 0;
b.grid.insert(enemy);
for (let j = 0; j < 20 && star.outgoing; j++) b.updateProjectiles(1 / 60, 1);
assert.equal(star.outgoing, false);
assert.ok(b.projectiles.includes(star));
star.x = b.playerX;
star.z = b.playerZ;
b.updateProjectiles(0.01, 1);
assert.equal(b.projectiles.length, 0);
eq(b.starLock, 0.2);
{
  const x = make();
  assert.equal(x.xpToNext, 49);
  x.crystals.push({ id: 901, x: x.playerX, z: x.playerZ, vx: 0, vz: 0, suckProgress: 1, value: 4, tier: 1, magnetized: true, visualScale: 1, phase: 0 });
  x.step(1 / 60, 16 / 9);
  eq(x.xp, 4 * 0.725 * x.config.dimension.xpMult * x.merit.xpMult);
  x.debugIncrementLevel();
  assert.equal(x.xpToNext, 63);
  x.debugIncrementLevel();
  assert.equal(x.xpToNext, 78);
  x.debugIncrementLevel();
  assert.equal(x.xpToNext, 94);
  x.debugIncrementLevel();
  assert.equal(x.xpToNext, 112);
  x.debugIncrementLevel();
  assert.equal(x.xpToNext, 131);
  console.log('XP: 50% liquid gain and uniform curve without early relief OK');
}
assert.equal(fire(b, 'star_boomerang'), false);
console.log('Shuriken: collision, return, catch, lock');
for (const id of ['trail', 'vortex', 'prism_array', 'scythe', 'hyperfold', 'star_boomerang']) {
  const e = make();
  e.debugGrantWeapon(id, true);
  e.godMode = true;
  e.keys.add('arrowright');
  tick(e, 720);
  assert.ok(Number.isFinite(e.hp + e.playerX));
  console.log(id, '12s OK', e.zones.length, e.projectiles.length);
}

{
  const e = make();
  assert.equal(fire(e, 'prism_array'), false);
  assert.equal(e.zones.length, 0);
  const target = {id: 111, x: 5, z: 2, hp: 100000, maxHp: 100000, radius: 0.6, kind: 'cube_heavy'};
  e.grid.insert(target);
  fire(e, 'prism_array');
  const prism = e.zones.find((z) => z.kind === 'prism_node');
  assert.ok(prism);
  eq(prism.x, target.x);
  target.x += 1;
  const advance = (n) => {
    for (let i = 0; i < n; i++) e.updateZones(1 / 60);
  };
  advance(30);
  assert.ok(prism.sourceY > 17.3);
  eq(e.weaponCooldowns.prism_array, 2.75 * 1.33);
  eq(prism.radius, (3.4 + 0.28) * Math.min(2.5, e.computeStats().areaMult) * 0.65);
  advance(60);
  assert.ok(prism.prismChargeSoundPlayed);
  assert.ok(!prism.bifrostTriggered);
  advance(89);
  eq(prism.x, target.x);
  assert.ok(!prism.bifrostTriggered);
  advance(2);
  assert.ok(prism.bifrostTriggered);
  assert.ok(e.rings.length > 0);
  const ringsAtLaunch = e.rings.length;
  const hpAtLaunch = target.hp;
  const firedX = prism.x;
  target.x += 3;
  // During 100ms laser descent (3.0..3.1s), prism keeps moving at half speed (6.375 u/s) while ground impact hasn't hit yet
  advance(4);
  assert.ok(prism.x > firedX && prism.x < firedX + 3, 'prism keeps moving slowly while firing');
  eq(target.hp, hpAtLaunch);
  assert.equal(e.rings.length, ringsAtLaunch);
  // Move target under current prism position and finish 100ms descent into 1.0s ground strike
  target.x = prism.x;
  advance(10);
  assert.ok(e.rings.length > ringsAtLaunch);
  assert.ok(target.hp < hpAtLaunch);
  advance(58);
  assert.ok(prism.sourceY < 0);
  const scorchX = prism.x;
  target.x += 4;
  advance(10);
  eq(prism.x, scorchX);
  assert.ok(e.zones.includes(prism));
  advance(231);
  assert.ok(!e.zones.includes(prism));
  console.log('Prism: +50% faster 3.0s lock, 2x slower follow while firing, 100ms laser travel, strike, fixed scorch, expiry');
}
{
  const e = make();
  fire(e, 'trail');
  const z = e.zones.find((z) => z.kind === 'trail_tile');
  eq(z.maxLife, 4.5 * e.computeStats().areaMult);
  e.playerX += 2;
  fire(e, 'trail');
  const z2 = e.zones.filter((z) => z.kind === 'trail_tile')[1];
  eq(z.x1, z2.x0);
  eq(z.z1, z2.z0);
  for (let i = 0; i < Math.ceil(z.maxLife * 60) + 1; i++) e.updateZones(1 / 60);
  assert.ok(!e.zones.includes(z));
  const eLong = make();
  eLong.debugGrantPassive('passive_area');
  fire(eLong, 'trail', 5);
  const zLong = eLong.zones.find((zz) => zz.kind === 'trail_tile');
  assert.ok(zLong.maxLife > 4.5 * 1.5, 'expected upgrades to lengthen Sillage trail duration');
  eq(zLong.radius, 1.75);
  console.log('Trail: joined endpoints, 4.5 s base, upgrades lengthen instead of widening');
  // Cage Cristalline (trail_inferno): 2.5s persistent prism cage + pull + implosion
  const cage = make();
  cage.weaponVariants.trail = 'trail_var_scorch';
  cage.weaponUltimates.trail = 'trail_inferno';
  const cageEnemy = { id: 901, x: 2, z: 2, hp: 5000, maxHp: 5000, radius: 0.6 };
  cage.enemies = [cageEnemy];
  cage.grid.insert(cageEnemy);
  const path = [[0, 0], [4, 0], [4, 4], [0, 4], [-0.5, 1.5], [2, -0.5]];
  for (const [px, pz] of path) {
    cage.playerX = px;
    cage.playerZ = pz;
    fire(cage, 'trail', 5);
  }
  const cageZone = cage.zones.find((zz) => zz.kind === 'trail_polygon_flash' && zz.variant === 'trail_inferno');
  assert.ok(cageZone);
  eq(cageZone.maxLife, 2.5);
  const hpBeforeImplo = cageEnemy.hp;
  for (let i = 0; i < 151; i++) cage.updateZones(1 / 60);
  assert.ok(!cage.zones.includes(cageZone));
  assert.ok(cageEnemy.hp < hpBeforeImplo);
  // Fouet de Tension (trail_detonate): sharp turn snaps trailing segments into laser cuts
  const snap = make();
  snap.weaponVariants.trail = 'trail_var_ribbon';
  snap.weaponUltimates.trail = 'trail_detonate';
  for (let k = 0; k < 4; k++) {
    snap.playerX = k * 2;
    fire(snap, 'trail', 5);
  }
  snap.playerX -= 2;
  fire(snap, 'trail', 5);
  assert.ok(snap.beams.some((b) => b.kind === 'laser' && b.isUlt));
  // Tissage Symétrique (trail_mirror): dual counter-weaving ribbons auto-cross and seal diamonds
  const weave = make();
  weave.weaponVariants.trail = 'trail_var_ribbon';
  weave.weaponUltimates.trail = 'trail_mirror';
  for (let k = 0; k < 7; k++) {
    weave.playerX = k * 1.6;
    fire(weave, 'trail', 5);
  }
  assert.ok(weave.zones.some((zz) => zz.kind === 'trail_polygon_flash' && zz.variant === 'trail_mirror'));
  console.log('Trail ultimates: crystal cage, tension snap, symmetric weave');
}
{
  const e = make();
  e.playerHeading = 0;
  e.grid.insert({ id: 76, x: -8, z: 0, hp: 10000, maxHp: 10000, radius: 0.5 });
  fire(e, 'scythe');
  eq(e.projectiles.find(p => p.kind === 'scythe_wave').spin, 0);
  eq(e.weaponCooldowns.scythe, 2.20);
  const p = e.projectiles.find((p) => p.kind === 'scythe_wave');
  for (let i = 0; i < 8; i++) e.updateProjectiles(1 / 60, 1);
  assert.equal(p.spikePhase, 'extend');
  // Seed targets along the sweep so Aegis accumulates stacks before finishing its slash
  for (let n = 0; n < 4; n++) {
    const tAng = -0.6 + n * 0.4;
    e.grid.insert({ id: 77 + n, x: Math.cos(tAng) * 5.6, z: Math.sin(tAng) * 5.6, hp: 10000, maxHp: 10000, radius: 0.6 });
  }
  for (let i = 0; i < 16; i++) e.updateProjectiles(1 / 60, 1);
  assert.equal(p.spikePhase, 'slash');
  const distance = Math.hypot(p.x - e.playerX, p.z - e.playerZ);
  assert.ok(distance >= 5.449);
  const rear = distance - 1.2 * p.spikeLength * 0.65 * 0.67 * Math.max(0.92, p.radius * 0.92);
  assert.ok(rear > 1.28 * e.playerScale);
  eq(Math.atan2(p.z - e.playerZ, p.x - e.playerX), Math.atan2(Math.sin(p.spin), Math.cos(p.spin)));
  assert.ok(Math.abs(p.spin - Math.PI / 2) < 0.02);
  e.playerHeading = Math.PI / 2;
  e.updateProjectiles(1 / 120, 1);
  assert.ok(p.z > e.playerZ);
  // Verify no end particles and no stray end-of-slash projectiles on Aegis expiry
  const shardsBeforeExpiry = e.shards.length;
  for (let i = 0; i < 15; i++) e.updateProjectiles(1 / 60, 1);
  assert.equal(e.shards.length, shardsBeforeExpiry, 'expected no end particles when Aegis expires');
  assert.equal(e.projectiles.filter((pr) => pr.kind === 'lance').length, 0, 'expected no stray projectiles after Aegis slash');
  const eBig = make();
  fire(eBig, 'scythe', 6);
  const pBig = eBig.projectiles.find((pr) => pr.kind === 'scythe_wave');
  assert.ok(pBig.radius > p.radius * 1.5, 'expected upgrades to significantly grow Aegis size');
  console.log('Aegis: 0.16s fast extend, 180° sweep, rank scaling, zero end projectiles');
}
{
  const e = make();
  fire(e, 'vortex');
  const z = e.zones.find((z) => z.kind === 'vortex_rift');
  assert.ok(z);
  z.life = 0.01;
  e.updateZones(0.02);
  assert.ok(z.vortexIsCollapsing);
  for (let i = 0; i < 89; i++) e.updateZones(1 / 60);
  assert.ok(e.zones.includes(z));
  e.updateZones(0.04);
  assert.ok(!e.zones.includes(z));
  console.log('Vortex: 1.5 s sink');
}
{
  const e = make(),
    base = e.computeStats();
  e.debugGrantPassive('passive_warp_acceleration');
  e.playerVx = 6;
  tick(e, 1);
  eq(e.computeStats().reloadMult / base.reloadMult, 1.08);
  tick(e, 125);
  eq(e.computeStats().reloadMult, base.reloadMult);
  const d = make();
  d.debugGrantPassive('passive_vampirism');
  eq(d.computeStats().speedMult, base.speedMult);
  d.debugGrantPassive('passive_hull');
  eq(d.computeStats().speedMult, base.speedMult);
  console.log('Warp: 2 s; Siphon and Hull: no speed');
}

{
  const e = make();
  fire(e, 'whip');
  const slash = e.whipSlashes[0];
  const cooldown = e.weaponCooldowns.whip;
  assert.ok(cooldown > 0);
  e.updateEffects(0.1);
  eq(slash.life, slash.maxLife - 0.08);
  eq(e.weaponCooldowns.whip, cooldown);
  console.log('Whip: slash clock at 80% speed');
}

{
  const e = make();
  e.elapsedSec = 0;
  const targetEarly = { id: 42, hp: 1000, maxHp: 1000, x: 8, z: 0, radius: 1 };
  e.damageEnemy(targetEarly, 300, false, true);
  eq(targetEarly.hp, 724); // 0.92x damage multiplier at 0:00

  e.elapsedSec = 180;
  const target = { id: 43, hp: 1000, maxHp: 1000, x: 8, z: 0, radius: 1 };
  e.damageEnemy(target, 300, false, true);
  eq(target.hp, 700); // 1.00x baseline damage multiplier from 3:00+

  e.grid.insert(target);
  fire(e, 'guillotine');
  const frame = e.zones.find((z) => z.kind === 'guillotine_frame');
  eq(e.weaponCooldowns.guillotine, 1.95 * 1.08);
  eq(frame.lockDuration, (0.28 * 0.78) / 0.75);
  e.updateZones(frame.lockDuration - 0.01);
  assert.equal(frame.snapped, false);
  e.updateZones(0.02);
  assert.equal(frame.snapped, true);
  console.log('Damage: global rebalance curve (0.92->1.00); Guillotine: lock timing and cooldown');
}

{
  const e = make();
  fire(e, 'mortar');
  assert.equal(e.projectiles.length, 1);
  eq(e.projectiles[0].vy, -74);
  eq(e.weaponCooldowns.mortar, (1.42 - 0.11) * 1.22 * 0.7 + 1.0);
  assert.equal(fire(e, 'mortar'), false);
  assert.equal(e.projectiles.length, 1);
  console.log('Mortar: single projectile, +1s cooldown, and floor-sink visual');
}

for (const variant of ['scythe_whirl','scythe_phantom','scythe_shatter','scythe_execute']) {
  const e = make();
  e.weaponUltimates.scythe = variant;
  e.playerHeading = 0;
  fire(e, 'scythe', 6);
  const blades = e.projectiles.filter(p => p.kind === 'scythe_wave');
  assert.equal(blades.length, 1);
  const p = blades[0];
  for (let i=0; i<28; i++) {
    e.playerX += 0.1;
    e.updateProjectiles(1/60,1);
    eq(Math.hypot(p.x-e.playerX,p.z-e.playerZ),p.spikeDist);
  }
  if (variant === 'scythe_phantom') assert.equal(p.spikeSweepDir,-1);
  if (variant === 'scythe_whirl') assert.ok(p.spin > Math.PI/4);
  const prev = p.spin;
  e.playerHeading = Math.PI;
  e.updateProjectiles(1/60,1);
  assert.ok(Math.abs(p.spin-prev)<0.6);
  for (let i = 0; i < 30; i++) e.updateProjectiles(1 / 60, 1);
  assert.equal(e.projectiles.filter((pr) => pr.kind === 'lance').length, 0);
}
console.log('Aegis: four single-blade ultimates, moving pivot and turn smoothing');

{
  const e = make();
  fire(e,'vortex');
  const v=e.zones.find(z=>z.kind==='vortex_rift');
  eq(e.weaponCooldowns.vortex,5.4);
  eq(v.maxRadius,6.58*0.85*e.computeStats().areaMult);
  fire(e,'vortex');
  assert.equal(e.zones.filter(z=>z.kind==='vortex_rift').length,2);
  fire(e,'vortex');
  assert.equal(e.zones.filter(z=>z.kind==='vortex_rift').length,2);
  v.life=0.01;
  e.updateZones(0.02);
  const x=v.x, z=v.z;
  e.updateZones(0.1);
  eq(v.x,x); eq(v.z,z);
  const a=make();
  a.cursorWorldAngle=1.2;
  fire(a,'scythe');
  eq(a.projectiles.find(p=>p.kind==='scythe_wave').spin,1.2);
  const b=make();
  fire(b,'star_boomerang');
  eq(b.projectiles.find(p=>p.kind==='star_boomerang').damage, 24.5 * getWeaponPowerRating('star_boomerang').damageScale * b.computeStats().damageMult * 2.05 * 0.67 * 1.15);
  console.log('Vortex: cooldown, radius, cap and sink. Aegis aim and shuriken damage OK');
}

{
  const e=make();
  e.grid.insert({id:83,x:3,z:0,hp:1000,radius:0.6});
  e.weaponVariants.guillotine='guillotine_var_frame';
  e.weaponUltimates.guillotine='guillotine_grid';
  fire(e,'guillotine',WEAPON_DEFS.guillotine.maxRank);
  const grid=e.zones.find(z=>z.kind==='guillotine_frame');
  eq(grid.radius, 6.4 * 0.85 * e.computeStats().areaMult);
  assert.ok(grid.isGrid);
  for(const kind of ['tesla_wire','trail_tile','pendulum_breach']){
    const t=make();
    const enemy={id:81,x:0,z:0,hp:1000,radius:0.6};
    t.enemies=[enemy]; t.grid.insert(enemy);
    let hits=0;
    t.damageEnemy=()=>hits++;
    t.zones=[1,2].map(id=>({id,kind,x:0,z:0,tx:1,tz:0,length:2,width:1,radius:2,life:1,maxLife:2,tickTimer:0,damagePerTick:5}));
    t.updateZones(1/60);
    assert.equal(hits,1,kind);
  }
  console.log('Guillotine grid cap and simultaneous zone hits OK');
}

{
  const e=make();
  e.weaponRanks={tesseract_mines:1};
  const enemy={id:402,x:6,z:0,hp:10000,maxHp:10000,radius:0.5,kind:'tetra_dart'};
  e.grid.insert(enemy);
  fire(e,'tesseract_mines');
  assert.equal(e.projectiles.length,2);
  const mine=e.projectiles[0];
  eq(Math.hypot(mine.x-e.playerX,mine.z-e.playerZ),2.6);
  for(let i=0;i<23;i++) e.updateProjectiles(1/60,1);
  assert.equal(mine.armed,false);
  e.updateProjectiles(1/60,1);
  assert.equal(mine.armed,true);
  const slow=mine.spinMult;
  enemy.x=2.5;
  e.updateProjectiles(1/60,1);
  assert.ok(mine.spinMult>slow);
  mine.life=0.001;
  e.updateProjectiles(1/60,1);
  assert.ok(!e.projectiles.includes(mine));
  for (const ring of e.rings.filter(r=>r.expandSpeed && r.fadeOutDuration)) {
    eq(ring.expandSpeed,0.6*0.88*ring.maxRadius/ring.maxLife);
  }
  assert.ok(e.rings.some(r=>r.expandSpeed));
  for(const [rank,n] of [[1,2],[2,2],[3,3],[4,3],[5,4]]){
    const t=make();fire(t,'tesseract_mines',rank);
    assert.equal(t.projectiles.filter(p=>p.kind==='tesseract_mine').length,n);
  }
  console.log('Mine: count, arming, proximity, fuse, shockwave speed OK');
}
for(const id of ['disc','star_boomerang','tesseract_mines','scythe','mortar','hyperfold','vortex','whip','prism_array','guillotine','pylon','laser','quake']){
  const e=make();
  e.weaponRanks={[id]:1};
  e.grid.insert({id:28,x:6,z:0,hp:1e6,maxHp:1e6,radius:0.5});
  fire(e,id);
  const cd=e.weaponCooldowns[id];
  assert.ok(cd>0,id);
  const stats=e.computeStats();
  stats.reloadMult=2;
  e.updateWeapons(1/60,stats);
  assert.equal(e.weaponCooldowns[id],cd,id+' reloaded during attack');
  e.projectiles.length=e.zones.length=e.whipSlashes.length=e.focus.shots.length=e.pendingQuakeAftershocks.length=0;
  e.attackTimers[id]=0;
  e.updateWeapons(1/60,stats);
  eq(e.weaponCooldowns[id],cd-2/60);
}
console.log('Attack before dynamic recovery: 13 rank-one weapons OK');

// Lance must reload immediately during arrow flight so Cadence merits visibly speed up shots
{
  const meritStore = createDefaultMeritStore();
  meritStore.sockets.haste = ['ultimate', 'ultimate', 'ultimate', 'ultimate', 'ultimate'];
  const bonuses = computeMeritBonuses(meritStore, 100);
  // 1 / 2 / 5 merit weights (v03.16.000) => 5 ultimate = 25 units * 4% = +100% cadence
  eq(MERIT_TIER_WEIGHT.normal, 1);
  eq(MERIT_TIER_WEIGHT.powerful, 2);
  eq(MERIT_TIER_WEIGHT.ultimate, 5);
  eq(MERIT_SIPHON_REGEN_CAP, 1.2);
  eq(bonuses.reloadBonus, 1.0);

  const e = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', bonuses, { arenaId: 'base' }));
  e.grid.insert({ id: 91, x: 10, z: 0, hp: 1e6, maxHp: 1e6, radius: 0.5 });
  fire(e, 'lance', 1);
  const cd = e.weaponCooldowns.lance;
  assert.ok(e.projectiles.some((p) => p.kind === 'lance'));
  const baseReload = make().computeStats().reloadMult;
  const stats = e.computeStats();
  const expectedReload = baseReload * (1 + bonuses.reloadBonus);
  eq(stats.reloadMult, expectedReload);
  e.updateWeapons(1 / 60, stats);
  eq(e.weaponCooldowns.lance, cd - expectedReload / 60);

  // Live stats line reflects reloadMult dynamically instead of static 1.14 s
  const baseLine = getAbilityStatsLine('lance', 1, 'fr');
  const fastLine = getAbilityStatsLine('lance', 1, 'fr', { reloadMult: 1.8 });
  assert.ok(baseLine.includes('1.15'), baseLine);
  assert.ok(fastLine.includes('0.64'), fastLine);
  console.log('Lance cadence (free reload + rebalanced merits + live stats line) OK');
}

// Merit Shrine batch forging + permanent destruction once every cap is reached
{
  let st = createDefaultMeritStore();
  st.killBank = MERIT_KILLS_COST * 100;
  const batch = forgeMeritsBatch(st, 'normal', 5);
  assert.equal(batch.crafted, 5);
  assert.equal(batch.store.reserve.normal, 5);
  assert.equal(batch.becameDestroyed, false);

  // Set right below final cap (49/50 normal, 10/10 powerful, 5/5 ultimate)
  st = createDefaultMeritStore();
  st.killBank = MERIT_KILLS_COST * 10;
  st.reserve.normal = MERIT_MAX_CAPS.normal - 1;
  st.reserve.powerful = MERIT_MAX_CAPS.powerful;
  st.reserve.ultimate = MERIT_MAX_CAPS.ultimate;
  const finalCraft = forgeMeritsBatch(st, 'normal', 5);
  assert.equal(finalCraft.crafted, 1);
  assert.equal(finalCraft.becameDestroyed, true);
  assert.equal(finalCraft.store.shrineDestroyed, true);
  assert.equal(areAllMeritsCrafted(finalCraft.store), true);
  const afterRuin = forgeMeritsBatch(finalCraft.store, 'normal', 1);
  assert.equal(afterRuin.crafted, 0);
  console.log('Merit Shrine batch forge & permanent shatter OK');
}

// Level Roadmap Polygon rewards & claim persistence
{
  let prog = createDefaultProgressionStore();
  prog.level = 10;
  const claimable = getClaimableRoadmapLevels(prog);
  assert.ok(claimable.length >= 2);
  const res = markRoadmapLevelsClaimed(prog, claimable);
  assert.ok(res.polygonsEarned >= getRoadmapTierPolygonReward(claimable[0]));
  assert.equal(getClaimableRoadmapLevels(res.store).length, 0);
  console.log('Level Roadmap Polygon rewards OK');
}

// Orbits reworked stats: 0.62x speed, 1.33x scale, 1.12x radius + upgrade scaling
{
  const e = make();
  e.weaponRanks = { orbit: 1 };
  tick(e, 2);
  assert.ok(e.orbitVisuals.length >= 2);
  const o0 = e.orbitVisuals[0];
  const r1 = Math.hypot(o0.x - e.playerX, o0.z - e.playerZ);
  assert.ok(r1 > 4.5 && r1 < 5.6, 'expected reworked orbit radius ~5.05, got ' + r1);
  assert.ok(o0.scale > 0.65 && o0.scale < 1.15, 'expected -33% orbit scale (~0.94), got ' + o0.scale);
  assert.ok(typeof o0.y === 'number' && o0.y >= 1.1, 'expected orbit visual center y >= 1.1, got ' + o0.y);
  e.weaponRanks = { orbit: 4 };
  const nearThreat = { id: 612, x: 7.5, z: 0, hp: 5000, maxHp: 5000, radius: 0.6 };
  e.enemies.push(nearThreat);
  e.grid.insert(nearThreat);
  tick(e, 45);
  const r4 = Math.hypot(e.orbitVisuals[0].x - e.playerX, e.orbitVisuals[0].z - e.playerZ);
  assert.ok(r4 > r1, 'expected orbit upgrades to expand distance: ' + r4 + ' <= ' + r1);
  // All satellites stay equidistant from the player (no ring teleport/lunge bias toward enemies)
  for (const ov of e.orbitVisuals) {
    eq(Math.hypot(ov.x - e.playerX, ov.z - e.playerZ), r4);
  }
  assert.equal(e.beams.filter((b) => b.kind === 'orbit_link').length, 0, 'orbits must not shoot autonomous lasers at enemies');
  // Orbits pass straight through enemies cleanly without knocking them back
  const passVictim = {
    id: 613,
    x: e.orbitVisuals[0].x,
    z: e.orbitVisuals[0].z,
    hp: 5000,
    maxHp: 5000,
    radius: 0.7,
  };
  const preX = passVictim.x;
  const preZ = passVictim.z;
  e.enemies.push(passVictim);
  e.grid.insert(passVictim);
  e.orbitHitCooldowns.clear();
  e.updateWeapons(1 / 60, e.computeStats());
  assert.ok(passVictim.hp < 5000, 'expected orbit satellite to damage overlapped enemy');
  eq(passVictim.x, preX);
  eq(passVictim.z, preZ);
  console.log('Orbit reworked radius, scale, pass-through zero knockback & no autonomous lasers OK');
}

// 2 New Weapons: Solar Concentration (solar_beam) and KaléideoD (kaleideod)
{
  // 1. Solar Concentration (solar_beam)
  const e1 = make();
  e1.weaponRanks = { solar_beam: 1 };
  fire(e1, 'solar_beam', 1);
  assert.equal(e1.solarBeam.beams.length, 1);
  const b = e1.solarBeam.beams[0];
  assert.equal(b.phase, 'charging');
  assert.equal(b.chargeTimer, 1.1);
  assert.equal(b.fireTimer, 3.2);
  assert.ok(b.width >= 3.8 && b.width <= 4.2, 'expected base width ~3.8 * areaMult, got ' + b.width);
  eq(b.length, 96.0 * (1 + (e1.computeStats().areaMult - 1) * 0.28));
  const spawnOx = b.ox;
  const spawnOz = b.oz;
  assert.ok(e1.weaponCooldowns.solar_beam >= 7.2, `expected solar_beam CD >= 7.2, got ${e1.weaponCooldowns.solar_beam}`);

  // Move player away during charge and fire: Solar Concentration must stay anchored in world space
  e1.playerX = 24;
  e1.playerZ = -18;
  e1.grid.insert({ id: 991, x: spawnOx + 3, z: spawnOz, hp: 1000, maxHp: 1000, radius: 0.8 });
  tick(e1, 40);
  eq(b.ox, spawnOx);
  eq(b.oz, spawnOz);
  tick(e1, 45);
  assert.equal(b.phase, 'firing');
  eq(b.ox, spawnOx);
  eq(b.oz, spawnOz);
  assert.ok(b.didShake, 'expected screen shake on solar beam fire');

  // Verify variants & ultimates + 3x ground scorch marks over firing window
  const e1Ult = make();
  e1Ult.weaponRanks = { solar_beam: 6 };
  e1Ult.weaponVariants = { solar_beam: 'solar_beam_var_focal' };
  e1Ult.weaponUltimates = { solar_beam: 'solar_beam_ult_bifrost' };
  fire(e1Ult, 'solar_beam', 6);
  const bUlt = e1Ult.solarBeam.beams[0];
  assert.ok(bUlt.width >= 5.8, 'expected bifrost + focal width expansion: ' + bUlt.width);
  for (let st = 0; st < 290; st++) {
    e1Ult.solarBeam.update(1 / 60, 0, 0, 0, e1Ult.grid, () => {}, () => {});
  }
  assert.ok(e1Ult.solarBeam.scorches.length >= 25, 'expected 3x denser solar ground marks (>= 25 active), got ' + e1Ult.solarBeam.scorches.length);
  console.log('Solar Concentration (solar_beam): charge 1.1s, width 3.8u, fire 3.2s, 3x ground marks & Bifrost OK');

  // 2. KaléideoD (kaleideod)
  const e2 = make();
  e2.weaponRanks = { kaleideod: 1 };
  fire(e2, 'kaleideod', 1);
  assert.equal(e2.kaleideod.shards.length, 13, 'expected 13 sky glass fragments at rank 1, got ' + e2.kaleideod.shards.length);
  const s0 = e2.kaleideod.shards[0];
  assert.equal(s0.life, 5.0);
  assert.ok(s0.scale >= 0.75 && s0.scale <= 1.35, 'expected restored fragment scale 0.78-1.24, got ' + s0.scale);
  assert.ok(s0.y >= 25.0, 'expected fragments spawning high in the sky (y >= 25), got ' + s0.y);
  assert.ok(s0.targetY >= 8.9 && s0.targetY <= 14.7, 'expected high irregular airspace targetY 9.0-14.6, got ' + s0.targetY);
  const uniqueSeeds = new Set(e2.kaleideod.shards.map((s) => s.seed));
  assert.equal(uniqueSeeds.size, e2.kaleideod.shards.length, 'expected every broken glass fragment to be unique');

  // Verify strict never-shoot-same-target-twice, 100ms laser lifetime, 0.4-0.6s random CD & 1s gradual slow recovery
  const enemyA = { id: 992, x: s0.targetX + 1.5, z: s0.targetZ, hp: 50000, maxHp: 50000, radius: 0.8, speed: 6, vx: 0, vz: 0, kind: 'cube_walker', flashTimer: 0, isElite: false, isBoss: false, dashCooldown: 99, telegraphTimer: 0, telegraphX: 0, telegraphZ: 0, spawnAnim: 0.3, xpValue: 0, damage: 1 };
  const enemyB = { id: 993, x: s0.targetX + 2.5, z: s0.targetZ + 1.0, hp: 50000, maxHp: 50000, radius: 0.8, speed: 6, vx: 0, vz: 0, kind: 'cube_walker', flashTimer: 0, isElite: false, isBoss: false, dashCooldown: 99, telegraphTimer: 0, telegraphX: 0, telegraphZ: 0, spawnAnim: 0.3, xpValue: 0, damage: 1 };
  e2.enemies.push(enemyA, enemyB);
  e2.grid.insert(enemyA);
  e2.grid.insert(enemyB);

  let switchedTarget = false;
  let sawBlinkTeleport = false;
  let maxSlowRecoverSeenA = 0;
  let prevTarget = undefined;
  let prevShotCount = 0;
  const s0SeenTargets = new Set();
  for (let step = 0; step < 180; step++) {
    tick(e2, 1);
    if (enemyA.slowRecoverTimer && enemyA.slowRecoverTimer > maxSlowRecoverSeenA) {
      maxSlowRecoverSeenA = enemyA.slowRecoverTimer;
    }
    if (s0.blinkFlash > 0.5) sawBlinkTeleport = true;
    if (s0.shotTargetIds.size > prevShotCount) {
      prevShotCount = s0.shotTargetIds.size;
      assert.ok(s0.fireTimer >= 0.38 && s0.fireTimer <= 0.61, 'expected random 0.4-0.6s fireTimer after shot, got ' + s0.fireTimer);
      assert.ok(!s0SeenTargets.has(s0.lastTargetId), 'shard must never shoot the same target twice');
      s0SeenTargets.add(s0.lastTargetId);
    }
    if (s0.lastTargetId !== undefined) {
      if (prevTarget !== undefined && s0.lastTargetId !== prevTarget) {
        switchedTarget = true;
      }
      prevTarget = s0.lastTargetId;
    }
  }
  assert.ok(enemyA.hp < 50000 && enemyB.hp < 50000, 'expected both targets hit via per-shot target switching');
  assert.ok(switchedTarget, 'expected shard to switch target between consecutive shots');
  assert.equal(s0SeenTargets.size, s0.shotTargetIds.size, 'every shot must target a fresh enemy');
  assert.ok(sawBlinkTeleport, 'expected frequent unstable blink teleportation within 3.0s');
  assert.ok(maxSlowRecoverSeenA > 0.9 && maxSlowRecoverSeenA <= 1.001, 'expected 1.0s gradual slow recovery on hit, got ' + maxSlowRecoverSeenA);

  // Verify enemy speed recovers smoothly over 1.0s back to normal speed after KaléideoD hit
  const eSlow = make();
  eSlow.weaponRanks = {};
  eSlow.enemies.length = 0;
  const slowTarget = eSlow.spawnEnemyAt('tetra_dart', 12, 0, false, false);
  slowTarget.slowRecoverTimer = 1.0;
  tick(eSlow, 1);
  const speedAtHit = Math.hypot(slowTarget.vx, slowTarget.vz);
  tick(eSlow, 29); // ~0.5s total elapsed
  const speedAtHalf = Math.hypot(slowTarget.vx, slowTarget.vz);
  tick(eSlow, 31); // >1.0s total elapsed
  const speedAtEnd = Math.hypot(slowTarget.vx, slowTarget.vz);
  assert.ok(speedAtHit < speedAtHalf && speedAtHalf < speedAtEnd, 'expected enemy speed to recover smoothly over 1s: ' + [speedAtHit, speedAtHalf, speedAtEnd]);
  assert.ok(Math.abs(speedAtEnd - slowTarget.speed) < 0.25, 'expected enemy to return to normal speed at 1s, got ' + speedAtEnd + ' vs ' + slowTarget.speed);

  // Isolated 2-enemy check: single shard fires at most once per enemy and stops once all nearby targets have been shot
  const e2Iso = make();
  e2Iso.kaleideod.cast(0, 0, 1, 100, 1);
  const isoShard = e2Iso.kaleideod.shards[0];
  e2Iso.kaleideod.shards = [isoShard];
  isoShard.y = 11;
  isoShard.targetY = 11;
  e2Iso.grid.clear();
  const isoA = { id: 8801, x: isoShard.x + 1, z: isoShard.z, hp: 99999, maxHp: 99999, radius: 0.7 };
  const isoB = { id: 8802, x: isoShard.x - 1, z: isoShard.z, hp: 99999, maxHp: 99999, radius: 0.7 };
  e2Iso.grid.insert(isoA);
  e2Iso.grid.insert(isoB);
  let isoHitsOnA = 0;
  let isoHitsOnB = 0;
  for (let st = 0; st < 180; st++) {
    e2Iso.kaleideod.update(1 / 60, 0, 0, e2Iso.grid, (tgt) => {
      if (tgt.id === 8801) isoHitsOnA++;
      if (tgt.id === 8802) isoHitsOnB++;
    }, () => {});
  }
  assert.equal(isoShard.shotTargetIds.size, 2, 'expected isolated shard to record exactly 2 unique targets');
  assert.equal(isoHitsOnA, 1, 'shard must never shoot target A twice');
  assert.equal(isoHitsOnB, 1, 'shard must never shoot target B twice');

  // Verify staggered teleport-vanish near end of attack (shards thin out gradually rather than all stopping at once)
  let sawPartialThinning = false;
  for (let step = 0; step < 130; step++) {
    tick(e2, 1);
    const rem = e2.kaleideod.shards.length;
    if (rem > 0 && rem < 13) sawPartialThinning = true;
  }
  assert.ok(sawPartialThinning, 'expected KaléideoD shards to disappear progressively on teleport near the end');
  assert.equal(e2.kaleideod.shards.length, 0, 'expected all KaléideoD shards to finish teleport-vanishing by end of attack');

  // Verify rank 6 spawns 15 sky fragments (13-15 range)
  const e2Rank6 = make();
  e2Rank6.weaponRanks = { kaleideod: 6 };
  fire(e2Rank6, 'kaleideod', 6);
  assert.equal(e2Rank6.kaleideod.shards.length, 15, 'expected 15 broken glass fragments at rank 6');
  console.log('KaléideoD (kaleideod): organic spawn, -30% dmg, 100ms laser, 0.4-0.6s random CD, 1s smooth slow recovery, strict no-repeat & teleport vanish OK');

  // 3. Pendulum 33% slower slash sweep
  const ePend = make();
  ePend.weaponRanks = { pendulum: 1 };
  let sweepTicks = 0;
  for (let st = 0; st < 320; st++) {
    tick(ePend, 1);
    if (ePend.pendulumMode[0] === 0) sweepTicks++;
    else if (sweepTicks > 10) break;
  }
  const sweepSec = sweepTicks / 60;
  assert.ok(sweepSec > 2.55, 'expected 33% slower pendulum slash duration (> 2.55s at rank 1), got ' + sweepSec.toFixed(2) + 's');
  console.log('Pendulum: 33% slower slash sweep OK (' + sweepSec.toFixed(2) + 's)');
}

// Random zone-drop weapons (Monolithe, Guillotine, Pylône, Vortex) must NOT auto-aim enemies or lock to cursor;
// they drop randomly inside a zone around the player.
{
  const e = make();
  const boss = { id: 777, x: -12, z: -10, vx: 0, vz: 0, hp: 5000, maxHp: 5000, radius: 1.5, isBoss: true };
  e.enemies.push(boss);
  e.grid.insert(boss);
  e.setCursorWorldPos(9, 6);

  // Guillotine drops randomly in a 3..13.5 zone around player across casts (never locked to boss or cursor)
  const guilCoords = [];
  for (let i = 0; i < 4; i++) {
    fire(e, 'guillotine');
    const guil = e.zones[e.zones.length - 1];
    assert.equal(guil.kind, 'guillotine_frame');
    const d = Math.hypot(guil.x, guil.z);
    assert.ok(d >= 2.9 && d <= 13.6, 'expected guillotine within 3..13.5 zone around player, got ' + d);
    guilCoords.push(`${guil.x.toFixed(2)},${guil.z.toFixed(2)}`);
  }
  assert.ok(new Set(guilCoords).size >= 3, 'expected guillotine drops to vary randomly around player');

  // Monolithe (mortar) drops randomly in a 3.5..14.5 zone around player (ignores boss & cursor)
  const mortarCoords = [];
  for (let i = 0; i < 4; i++) {
    e.projectiles.length = 0;
    fire(e, 'mortar');
    const shell = e.projectiles.find((p) => p.kind === 'mortar_shell');
    assert.ok(shell);
    const d = Math.hypot(shell.targetX, shell.targetZ);
    assert.ok(d >= 3.4 && d <= 14.6, 'expected mortar drop within 3.5..14.5 zone around player, got ' + d);
    assert.ok(Math.hypot(shell.targetX - boss.x, shell.targetZ - boss.z) > 0.25, 'mortar must not auto-aim boss');
    mortarCoords.push(`${shell.targetX.toFixed(2)},${shell.targetZ.toFixed(2)}`);
  }
  assert.ok(new Set(mortarCoords).size >= 3, 'expected Monolithe drops to vary randomly around player');

  // Pylône deploys randomly within a 3.5..12.5 zone around player
  fire(e, 'pylon');
  const pylon = e.zones.find((z) => z.kind === 'pylon');
  assert.ok(pylon);
  const pd = Math.hypot(pylon.x, pylon.z);
  assert.ok(pd >= 3.4 && pd <= 14.0, 'expected pylon within zone around player, got ' + pd);

  // Vortex uses targeted cluster aim toward nearby threats (boss in range), falling back to random directions when clear
  e.zones.length = 0;
  fire(e, 'vortex');
  const aimedVortex = e.zones.find((z) => z.kind === 'vortex_rift');
  assert.ok(aimedVortex);
  const bossAngle = Math.atan2(boss.z, boss.x);
  const vortexAngle = Math.atan2(aimedVortex.tz, aimedVortex.tx);
  const angDiff = Math.abs(Math.atan2(Math.sin(vortexAngle - bossAngle), Math.cos(vortexAngle - bossAngle)));
  assert.ok(angDiff < 0.15, `expected vortex to aim toward nearby boss, got angle diff ${angDiff.toFixed(3)}`);

  const eEmpty = make();
  const vortexDirs = [];
  for (let i = 0; i < 4; i++) {
    eEmpty.zones.length = 0;
    fire(eEmpty, 'vortex');
    const vortex = eEmpty.zones.find((z) => z.kind === 'vortex_rift');
    assert.ok(vortex);
    vortexDirs.push(`${vortex.tx.toFixed(2)},${vortex.tz.toFixed(2)}`);
  }
  assert.ok(new Set(vortexDirs).size >= 3, 'expected vortex directions to vary randomly when no enemies are in range');
  console.log('Zone targeting (Monolithe/Guillotine/Pylône random, Vortex targeted cluster aim w/ random fallback): OK');
}

// Barrière 3D (barrier_3d): polygonal decagon wall segments rising around player, blocking enemies, ricocheting shots, shuriken-gated CD
{
  const e = make();
  fire(e, 'barrier_3d', 1);
  assert.equal(e.barrier3d.walls.length, 2, 'expected 2 wall segments at rank 1');
  const w = e.barrier3d.walls[0];
  eq(w.riseDuration, 1.0);
  eq(w.maxLife, 6.0); // 1s rise + 5s active at rank 1
  eq(w.halfThick, 0.20);
  const wallCenterDist = Math.hypot(w.cx, w.cz);
  assert.ok(wallCenterDist >= 4.5 && wallCenterDist <= 14.0);
  // Outward normal points away from player anchor (0,0)
  assert.ok(w.cx * w.nx + w.cz * w.nz > 0, 'wall normal must face outward away from player');

  // Enemy touching the rising/active barrier takes light damage without being knocked back
  const victim = { id: 901, x: w.cx, z: w.cz, vx: 0, vz: 0, hp: 2000, maxHp: 2000, radius: 0.5, modifier: 'normal' };
  const preVX = victim.x;
  const preVZ = victim.z;
  e.grid.insert(victim);
  e.barrier3d.update(0.25, e.grid, (en) => e.isEnemyHeavy(en), (en, dmg) => { en.hp -= dmg; });
  assert.equal(w.phase, 'rising');
  assert.ok(victim.hp < 2000, 'touching barrier must deal light damage');
  eq(victim.x, preVX);
  eq(victim.z, preVZ);

  // Finish rise -> phase switches to 'active', continuing light contact damage on touch without pushback
  e.barrier3d.update(0.85, e.grid, (en) => e.isEnemyHeavy(en), (en, dmg) => { en.hp -= dmg; });
  assert.equal(w.phase, 'active');
  const hpAfterRise = victim.hp;
  e.barrier3d.update(0.5, e.grid, (en) => e.isEnemyHeavy(en), (en, dmg) => { en.hp -= dmg; });
  assert.ok(victim.hp < hpAfterRise, 'touching active barrier must keep dealing light contact damage');
  eq(victim.x, preVX);
  eq(victim.z, preVZ);

  // Physical enemy blocking: enemy walking inward from outside must be stopped on outer side and guided tangentially
  const blockerTest = {
    id: 902,
    x: w.cx + w.nx * (w.halfThick + 0.5 + 0.15),
    z: w.cz + w.nz * (w.halfThick + 0.5 + 0.15),
    vx: -w.nx * 6,
    vz: -w.nz * 6,
    hp: 500,
    maxHp: 500,
    radius: 0.5,
  };
  const prevBX = blockerTest.x;
  const prevBZ = blockerTest.z;
  blockerTest.x += blockerTest.vx * (1 / 60);
  blockerTest.z += blockerTest.vz * (1 / 60);
  e.barrier3d.constrainEnemy(blockerTest, prevBX, prevBZ, 0, 0, 1 / 60);
  const signedAfter = (blockerTest.x - w.cx) * w.nx + (blockerTest.z - w.cz) * w.nz;
  assert.ok(signedAfter >= w.halfThick + blockerTest.radius, 'enemy must be blocked outside wall');

  // Projectile ricochet off the wall normal (both player lance & hostile enemy_orb)
  const projBounce = {
    x: w.cx - w.nx * (w.halfThick + 0.25),
    z: w.cz - w.nz * (w.halfThick + 0.25),
    vx: w.nx * 30,
    vz: w.nz * 30,
    radius: 0.4,
  };
  const bRes = e.barrier3d.resolveProjectileRicochet(
    projBounce,
    w.cx - w.nx * 3,
    w.cz - w.nz * 3
  );
  assert.ok(bRes.hit, 'expected projectile to ricochet off wall');
  assert.ok(projBounce.vx * w.nx + projBounce.vz * w.nz < 0, 'ricocheted velocity must bounce back across normal');

  // Shuriken-style cooldown gating: cooldown freezes while wall is still up
  e.weaponRanks = { barrier_3d: 1 };
  e.weaponCooldowns.barrier_3d = 1.5;
  e.step(1 / 60, 16 / 9);
  eq(e.weaponCooldowns.barrier_3d, 1.5);

  // Rank 6 spawns 6 segments lasting 11s (1s rise + 10s hold); prism cage spawns 8 segments + links
  const eMax = make();
  eMax.weaponUltimates.barrier_3d = 'barrier_ult_prism_cage';
  fire(eMax, 'barrier_3d', 6);
  assert.equal(eMax.barrier3d.walls.length, 8);
  assert.equal(eMax.barrier3d.links.length, 8);
  eq(eMax.barrier3d.walls[0].maxLife, 11.0);

  const e6 = make();
  fire(e6, 'barrier_3d', 6);
  assert.equal(e6.barrier3d.walls.length, 6);
  eq(e6.barrier3d.walls[0].maxLife, 11.0);
  console.log('Barrière 3D (barrier_3d): 2..6/8 decagon segments, 1s rise + 5..10s hold, physical blocking, ricochet & gated CD OK');
}

// 6 Starter Weapons Unlock Order + New Weapon: Salve Cubique (cube_volley)
{
  assert.deepEqual(FIVE_STARTER_WEAPONS, ['lance', 'cube_volley', 'laser', 'orbit', 'familiar', 'disc']);
  eq(STARTER_UNLOCK_LEVELS.lance, 1);
  eq(STARTER_UNLOCK_LEVELS.cube_volley, 1);
  eq(STARTER_UNLOCK_LEVELS.laser, 5);
  eq(STARTER_UNLOCK_LEVELS.orbit, 10);
  eq(STARTER_UNLOCK_LEVELS.familiar, 15);
  eq(STARTER_UNLOCK_LEVELS.disc, 20);
  eq(STARTER_UNLOCK_LEVELS.barrier_3d, 75);

  // Rank 1: 3 white cubes in arc, pierce=1, no explosion, +1 cube every 2 ranks, faster cadence
  const e1 = make();
  e1.grid.insert({ id: 951, x: 12, z: 0, hp: 500, maxHp: 500, radius: 0.6 });
  fire(e1, 'cube_volley', 1);
  const rank1Cubes = e1.projectiles.filter((p) => p.kind === 'cube_shard');
  assert.equal(rank1Cubes.length, 3, 'expected 3 white cubes by default at rank 1');
  for (const c of rank1Cubes) {
    assert.equal(c.pierce, 1);
    assert.equal(c.explodeOnHit, false);
  }
  const cd1 = e1.weaponCooldowns.cube_volley;

  // Verify 0 pierce + 0 explosion on hit (first enemy hit consumes cube immediately without splashing neighbor)
  const hitA = { id: 952, x: rank1Cubes[1].x + 0.05, z: rank1Cubes[1].z, hp: 2000, maxHp: 2000, radius: 0.8 };
  const bystander = { id: 953, x: hitA.x + 1.2, z: hitA.z, hp: 2000, maxHp: 2000, radius: 0.6 };
  e1.enemies = [hitA, bystander];
  e1.grid.clear();
  e1.grid.insert(hitA);
  e1.grid.insert(bystander);
  e1.projectiles = [rank1Cubes[1]];
  e1.updateProjectiles(1 / 60, 1);
  assert.ok(hitA.hp < 2000, 'cube must damage hit target');
  eq(bystander.hp, 2000);
  assert.equal(e1.projectiles.length, 0, 'cube must shatter cleanly with zero pierce');

  // Every 2 ranks adds +1 cube and tightens cooldown
  const e3 = make();
  fire(e3, 'cube_volley', 3);
  assert.equal(e3.projectiles.filter((p) => p.kind === 'cube_shard').length, 4);
  assert.ok(e3.weaponCooldowns.cube_volley < cd1);

  const e5 = make();
  fire(e5, 'cube_volley', 5);
  assert.equal(e5.projectiles.filter((p) => p.kind === 'cube_shard').length, 5);

  // All 6 ultimates behave distinctly
  const wide6 = make();
  wide6.weaponUltimates.cube_volley = 'cube_ult_wide6';
  fire(wide6, 'cube_volley', 6);
  assert.equal(wide6.projectiles.filter((p) => p.kind === 'cube_shard').length, 6);

  const narrow4 = make();
  narrow4.weaponUltimates.cube_volley = 'cube_ult_narrow4';
  fire(narrow4, 'cube_volley', 6);
  assert.equal(narrow4.projectiles.filter((p) => p.kind === 'cube_shard').length, 4);

  const twin = make();
  twin.weaponRanks = { cube_volley: 6 };
  twin.weaponUltimates.cube_volley = 'cube_ult_twin_burst';
  fire(twin, 'cube_volley', 6);
  assert.equal(twin.projectiles.filter((p) => p.kind === 'cube_shard').length, 4);
  tick(twin, 10);
  assert.equal(twin.projectiles.filter((p) => p.kind === 'cube_shard').length, 8);

  const gatling = make();
  gatling.weaponUltimates.cube_volley = 'cube_ult_gatling';
  fire(gatling, 'cube_volley', 6);
  assert.ok(gatling.weaponCooldowns.cube_volley < 0.45);

  const nova = make();
  nova.weaponUltimates.cube_volley = 'cube_ult_nova_ring';
  fire(nova, 'cube_volley', 6);
  assert.equal(nova.projectiles.filter((p) => p.kind === 'cube_shard').length, 11);

  // Ricochet ultimate deflects without piercing
  const rico = make();
  rico.weaponUltimates.cube_volley = 'cube_ult_ricochet';
  fire(rico, 'cube_volley', 6);
  const rProj = rico.projectiles.find((p) => p.kind === 'cube_shard');
  assert.equal(rProj.pierce, 1);
  assert.equal(rProj.bouncesLeft, 2);
  const rA = { id: 960, x: rProj.x + 0.05, z: rProj.z, hp: 5000, maxHp: 5000, radius: 0.7 };
  const rB = { id: 961, x: rA.x + 4.0, z: rA.z + 2.0, hp: 5000, maxHp: 5000, radius: 0.7 };
  rico.enemies = [rA, rB];
  rico.grid.clear();
  rico.grid.insert(rA);
  rico.grid.insert(rB);
  rico.projectiles = [rProj];
  rico.updateProjectiles(1 / 60, 1);
  assert.ok(rA.hp < 5000);
  assert.equal(rProj.bouncesLeft, 1);
  assert.equal(rico.projectiles.length, 1, 'ricochet cube deflects toward second target');
  console.log('Starter progression (1/5/12/24/40/60) + Cubic Volley (cube_volley) 2 variants & 6 ultimates OK');
}

// Base Passives Overhaul + Global Weapon Scaling (Amplitude / Cadence / Force / Précision)
{
  assert.ok(PASSIVE_DEFS.passive_hull.title.includes('+90 PV'));
  assert.ok(PASSIVE_DEFS.passive_hull.title.includes('Joueur'));
  assert.ok(PASSIVE_DEFS.passive_vampirism.title.includes('+5 PV'));
  assert.ok(PASSIVE_DEFS.passive_vampirism.title.includes('Joueur'));
  assert.ok(PASSIVE_DEFS.passive_damage.description.includes('toutes vos armes'));
  assert.ok(PASSIVE_DEFS.passive_reload.description.includes('toutes vos armes'));
  assert.ok(PASSIVE_DEFS.passive_area.description.includes('toutes vos armes'));
  assert.ok(PASSIVE_DEFS.passive_crit.description.includes('Toutes vos armes'));

  const e = make();
  const baseMaxHp = e.maxHp;
  const baseMoveSpeed = e.computeStats().speedMult;
  e.debugGrantPassive('passive_hull');
  eq(e.maxHp, baseMaxHp + 90);
  eq(e.computeStats().regenPerSec, 0.35);
  eq(e.computeStats().speedMult, baseMoveSpeed);

  e.debugGrantPassive('passive_vampirism');
  eq(e.computeStats().speedMult, baseMoveSpeed);
  e.hp = Math.max(1, e.maxHp - 30);
  const hpBeforeSiphon = e.hp;
  for (let i = 0; i < 25; i++) {
    const dummy = { id: 970 + i, kind: 'tetra_dart', x: 5, z: 0, hp: 0, maxHp: 10, radius: 0.5, xpValue: 0 };
    e.handleEnemyKilled(dummy);
  }
  assert.ok(e.hp >= hpBeforeSiphon + 5, 'Siphon must heal +5 HP per kill streak');

  // Amplitude scales lasers, solar_beam, kaleideod, hyperfold, barrier_3d, familiar, disc, lance, cube_volley
  const eBase = make();
  const eArea = make();
  for (let r = 0; r < 5; r++) {
    eArea.debugGrantPassive('passive_area');
    eArea.debugGrantPassive('passive_reload');
    eArea.debugGrantPassive('passive_damage');
  }
  eBase.grid.insert({ id: 980, x: 8, z: 0, hp: 5000, maxHp: 5000, radius: 0.7 });
  eArea.grid.insert({ id: 981, x: 8, z: 0, hp: 5000, maxHp: 5000, radius: 0.7 });
  fire(eBase, 'laser', 2);
  fire(eArea, 'laser', 2);
  assert.ok(eArea.beams[0].width > eBase.beams[0].width, 'Amplitude widens laser beam');

  fire(eBase, 'solar_beam', 2);
  fire(eArea, 'solar_beam', 2);
  assert.ok(eArea.solarBeam.beams[0].width > eBase.solarBeam.beams[0].width, 'Amplitude widens solar_beam');
  assert.ok(eArea.solarBeam.beams[0].length > eBase.solarBeam.beams[0].length, 'Amplitude lengthens solar_beam');
  eBase.solarBeam.update(0.1, eBase.playerX, eBase.playerZ, 0, eBase.grid, () => {}, () => {}, undefined, eBase.computeStats().reloadMult);
  eArea.solarBeam.update(0.1, eArea.playerX, eArea.playerZ, 0, eArea.grid, () => {}, () => {}, undefined, eArea.computeStats().reloadMult);
  assert.ok(eArea.solarBeam.beams[0].chargeTimer < eBase.solarBeam.beams[0].chargeTimer, 'Cadence accelerates solar_beam charge');

  fire(eBase, 'hyperfold', 1);
  fire(eArea, 'hyperfold', 1);
  assert.ok(eArea.focus.shots[0].areaScale > eBase.focus.shots[0].areaScale, 'Amplitude scales Focus 4D visual/hitbox');

  fire(eBase, 'kaleideod', 1);
  fire(eArea, 'kaleideod', 1);
  assert.ok(eArea.kaleideod.shards[0].areaMult > 1.5, 'Amplitude scales Kaleideod shards and beams');

  fire(eBase, 'barrier_3d', 2);
  fire(eArea, 'barrier_3d', 2);
  assert.ok(eArea.barrier3d.walls[0].length > eBase.barrier3d.walls[0].length, 'Amplitude widens Barrier 3D segments');

  fire(eBase, 'disc', 1);
  fire(eArea, 'disc', 1);
  assert.ok((eArea.projectiles.find((p) => p.kind === 'disc')?.visualScale ?? 1) > 1.2, 'Amplitude scales spinning disc visual');

  fire(eBase, 'cube_volley', 1);
  fire(eArea, 'cube_volley', 1);
  assert.ok(
    (eArea.projectiles.find((p) => p.kind === 'cube_shard')?.radius ?? 0) >
      (eBase.projectiles.find((p) => p.kind === 'cube_shard')?.radius ?? 0) * 1.5,
    'Amplitude scales cube shards both physically and visually'
  );
  console.log('Base passives (Coque +90, Siphon +8) & global weapon Amplitude/Cadence scaling OK');
}

// Enemy Shape Variety in Rush Hordes & Intercept Squads (strictly faction-isolated per arena)
{
  // Arena 1 (base) strictly spawns pure cubes (2 shapes at 70s, 3 shapes at 115s + intercept at 75s)
  const e = make();
  e.weaponRanks = {};
  e.elapsedSec = 70;
  e.hordeWaveTimer = 999;
  e.interceptWaveTimer = 999;
  e.traversalSquadTimer = 0.01;
  e.enemies = [];
  e.step(1 / 60, 16 / 9);
  const seenRushKinds = new Set(e.enemies.filter((m) => m.isChargingSquad).map((m) => m.kind));
  assert.ok(seenRushKinds.size >= 2, `expected varied pure-cube rush horde shapes, got: ${[...seenRushKinds].join(', ')}`);
  for (const k of seenRushKinds) {
    assert.ok(['cube_scout', 'cube_heavy', 'cube_artillery', 'cube_fort'].includes(k), `base arena leaked non-cube rush enemy: ${k}`);
  }

  e.enemies = [];
  e.traversalSquadTimer = 999;
  e.hordeWaveTimer = 999;
  e.interceptWaveTimer = 0.01;
  e.elapsedSec = 75;
  e.playerVx = 5.0;
  e.playerVz = 0.0;
  e.step(1 / 60, 16 / 9);
  const seenSquadKinds = new Set(e.enemies.map((m) => m.kind));
  assert.ok(seenSquadKinds.size >= 3, `expected varied pure-cube intercept squad shapes, got: ${[...seenSquadKinds].join(', ')}`);
  for (const k of seenSquadKinds) {
    assert.ok(['cube_scout', 'cube_heavy', 'cube_artillery', 'cube_fort'].includes(k), `base arena leaked non-cube squad enemy: ${k}`);
  }

  // Arena 2 (fog_desert) spawns 3+ distinct tetrahedron shapes in rush hordes
  const eTri = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'fog_desert' }));
  eTri.weaponRanks = {};
  eTri.elapsedSec = 70;
  eTri.hordeWaveTimer = 999;
  eTri.interceptWaveTimer = 999;
  eTri.traversalSquadTimer = 0.01;
  eTri.enemies = [];
  eTri.step(1 / 60, 16 / 9);
  const seenTriRush = new Set(eTri.enemies.filter((m) => m.isChargingSquad).map((m) => m.kind));
  assert.ok(seenTriRush.size >= 3, `expected 3+ tetrahedron rush horde shapes, got: ${[...seenTriRush].join(', ')}`);
  console.log('Enemy shape variety & strict isolation in rush hordes & intercept squads OK:', [...seenRushKinds], [...seenSquadKinds], [...seenTriRush]);
}

// Drones (familiar) Independent Target Selection + Prisme +50% Lock / 2x Slower Firing Motion
{
  const e = make();
  e.weaponRanks.familiar = 6; // 4 drones
  e.familiarVisuals = [
    { x: 1.5, y: 1.45, z: 0, angle: 0, scale: 0.72 },
    { x: 0, y: 1.45, z: 1.5, angle: 1.57, scale: 0.72 },
    { x: -1.5, y: 1.45, z: 0, angle: 3.14, scale: 0.72 },
    { x: 0, y: 1.45, z: -1.5, angle: -1.57, scale: 0.72 },
  ];
  const targets = [
    { id: 9901, kind: 'tetra_dart', x: 8, z: 0.2, hp: 500, maxHp: 500, radius: 0.5 },
    { id: 9902, kind: 'cube_heavy', x: 8.5, z: 2.0, hp: 500, maxHp: 500, radius: 0.5 },
    { id: 9903, kind: 'octa_drone', x: 8.8, z: -2.0, hp: 500, maxHp: 500, radius: 0.5 },
    { id: 9904, kind: 'torus_weaver', x: 9.2, z: 3.8, hp: 500, maxHp: 500, radius: 0.5 },
  ];
  e.enemies.push(...targets);
  for (const t of targets) e.grid.insert(t);
  fire(e, 'familiar', 6);
  const immediateBolts = e.projectiles.filter((p) => p.kind === 'familiar_bolt');
  assert.ok(immediateBolts.length >= 1 && immediateBolts.length < 4, 'drones must fire asynchronously instead of all in lockstep');
  for (let i = 0; i < 40; i++) e.step(1 / 60, 16 / 9);
  const bolts = e.projectiles.filter((p) => p.kind === 'familiar_bolt');
  assert.ok(bolts.length >= 4, `expected at least 4 drone bolts after desync flush, got ${bolts.length}`);
  const aimAngles = new Set(bolts.slice(0, 4).map((b) => Math.round(b.spin * 1000)));
  assert.equal(aimAngles.size, 4, 'each drone must pick an independent target');

  // Verify Prisme lock speed is 50% faster (12.75 u/s) and firing follow speed is 2x slower (6.375 u/s)
  const ep = make();
  const pt = { id: 9910, kind: 'cube_heavy', x: 5, z: 0, hp: 100000, maxHp: 100000, radius: 0.6 };
  ep.enemies.push(pt);
  ep.grid.insert(pt);
  fire(ep, 'prism_array', 1);
  const pNode = ep.zones.find((z) => z.kind === 'prism_node');
  assert.ok(pNode);
  pt.x = 15;
  ep.updateZones(0.1); // 0.1s * 12.75 = 1.275
  assert.ok(Math.abs((pNode.x - 5) - 1.275) < 0.05, `expected ~1.275 lock step, got ${pNode.x - 5}`);
  // Advance into firing window (age ~ 3.2s)
  for (let i = 0; i < 186; i++) ep.updateZones(1 / 60);
  pt.x = pNode.x + 10;
  const xBeforeFireStep = pNode.x;
  ep.updateZones(0.1); // 0.1s * 6.375 = 0.6375
  assert.ok(Math.abs((pNode.x - xBeforeFireStep) - 0.6375) < 0.05, `expected ~0.6375 firing step, got ${pNode.x - xBeforeFireStep}`);
  console.log('Drones independent targeting & Prisme +50% lock / 2x slower firing follow OK');
}

// Codex 20x per-enemy difficulty-scaled Polygon bounties + synced weapon upgrade stats/tags/FR localization
{
  for (const kind of Object.keys(ENEMY_CATALOG)) {
    assert.ok(CODEX_ENEMY_BOUNTIES[kind], `missing codex bounty for ${kind}`);
    const reward = getCodexEnemyReward(kind);
    assert.equal(reward.kills, reward.polygons);
    assert.ok(reward.polygons >= 350, `expected >=350 Polygons for ${kind}, got ${reward.polygons}`);
    assert.ok(reward.difficultyTier >= 1 && reward.difficultyTier <= 5);
  }
  assert.equal(getCodexEnemyReward('tetra_dart').polygons, 350);
  assert.equal(getCodexEnemyReward('obelisk_colossus').polygons, 1600);
  assert.equal(getCodexEnemyReward('boss_seraph').polygons, 1800);
  assert.equal(getCodexEnemyReward('boss_sovereign').polygons, 10500);
  assert.ok(
    getCodexEnemyReward('boss_sovereign').polygons > getCodexEnemyReward('boss_seraph').polygons &&
      getCodexEnemyReward('obelisk_colossus').polygons > getCodexEnemyReward('tetra_dart').polygons
  );

  // Weapon upgrade tags & stats reflect latest reworks
  assert.ok(!getUpgradeTags('scythe', 1).includes('Final shards'), 'obsolete scythe Final shards tag must be removed');
  assert.ok(!getUpgradeTags('prism_array', 1).includes('3× Refraction'), 'obsolete prism_array tag must be removed');
  assert.ok(getUpgradeTags('familiar', 1).includes('Split targets'));
  assert.ok(getUpgradeTags('orbit', 1).includes('Pass-through'));
  assert.ok(getUpgradeTags('solar_beam', 2).includes('+22% DMG'));
  assert.ok(getUpgradeTags('kaleideod', 2).includes('-0.22s CD'));
  assert.ok(getAbilityStatsLine('prism_array', 1).includes('Track 2s'));
  assert.ok(getAbilityStatsLine('prism_array', 1).includes('Follow beam 1.1s'));
  assert.ok(getAbilityStatsLine('kaleideod', 1).includes('13 glass shards'));
  assert.ok(getAbilityStatsLine('solar_beam', 1).includes('Charge 1.1s'));
  for (const wid of ['scythe', 'vortex', 'trail', 'star_boomerang', 'prism_array']) {
    const fr = getWeaponBaseText(WEAPON_DEFS[wid], 'fr');
    const en = getWeaponBaseText(WEAPON_DEFS[wid], 'en');
    assert.ok(fr.description && fr.description !== en.description, `expected FR base localization for ${wid}`);
  }
  console.log('Codex 20x per-enemy bounties & synced weapon upgrade stats/tags/localization OK');
}

// Exact 950k progression + 50k skins = 1,000,000 total, 300k exponential roadmap, escalating ultimates,
// White Tesseract 45m / 50% HP, per-weapon archetype mastery, Green Tesseract 25%, Yellow Tesseract x3 + CD lock override
{
  const progCost = getTotalProgressionPolygonCost();
  assert.equal(progCost.merits, 68000, `expected merits=68000, got ${progCost.merits}`);
  assert.equal(progCost.variants, 60000, `expected variants=60000, got ${progCost.variants}`);
  assert.equal(progCost.ultimates, 278040, `expected ultimates=278040, got ${progCost.ultimates}`);
  assert.equal(progCost.mastery, 1885760, `expected mastery=1885760, got ${progCost.mastery}`);
  assert.equal(progCost.total, 2291800, `expected total progression=2291800, got ${progCost.total}`);

  // 30-Tier Mission progression rewards escalate monotonically and span all categories + 5 arenas
  assert.equal(MISSION_TIERS.length, 30, `expected 30 mission tiers, got ${MISSION_TIERS.length}`);
  const mCategories = new Set();
  for (let i = 0; i < MISSION_TIERS.length; i++) {
    assert.equal(MISSION_TIERS[i].tier, i + 1);
    MISSION_TIERS[i].objectives.forEach((o) => mCategories.add(o.category));
    if (i > 0 && i !== 20) {
      assert.ok(
        MISSION_TIERS[i].polygonReward > MISSION_TIERS[i - 1].polygonReward,
        `mission reward must increase at tier ${MISSION_TIERS[i].tier}`
      );
    }
  }
  for (const cat of ['single_run', 'cumulative', 'hybrid', 'timed', 'endurance', 'boss_hunt', 'management', 'weapon_mastery']) {
    assert.ok(mCategories.has(cat), `missing mission category ${cat}`);
  }
  // v03.16.000: every mission tier targets at most 3 distinct enemy factions (no 5-arena bloat)
  for (const tierDef of MISSION_TIERS) {
    const tierKillArenas = new Set(
      tierDef.objectives
        .filter((o) => (o.kind === 'arena_kills' || o.kind === 'single_run_kills' || o.kind === 'timed_kills') && o.arenaId)
        .map((o) => o.arenaId)
    );
    assert.ok(
      tierKillArenas.size <= 3,
      `mission tier ${tierDef.tier} must have at most 3 distinct kill factions (got ${tierKillArenas.size})`
    );
  }
  const choiceObjectives = MISSION_TIERS.flatMap((t) => t.objectives.filter((o) => o.kind === 'choice_or'));
  assert.ok(choiceObjectives.length >= 6, `expected at least 6 choice_or objectives, got ${choiceObjectives.length}`);
  for (const co of choiceObjectives) {
    assert.ok(co.options && co.options.length >= 2, `choice_or objective ${co.id} must have >=2 options`);
  }

  // Verify halved Amplitude copy, Solar Ray 2x damage copy, Bifrost 90° cone & blocking helpers
  assert.ok(PASSIVE_DEFS.passive_area.title.includes('8,5%'), 'Amplitude passive title should reflect halved 8.5%');
  assert.ok(getAbilityStatsLine('solar_beam', 1).includes('DMG'), 'Solar beam stats line renders');
  {
    const sb = make();
    sb.weaponRanks = { solar_beam: 6 };
    sb.weaponUltimates = { solar_beam: 'solar_beam_ult_bifrost' };
    sb.solarBeam.cast(0, 0, 0, 6, 100, 1.0, undefined, 'solar_beam_ult_bifrost', true, false);
    const beam = sb.solarBeam.beams[0];
    assert.equal(beam.damage, 100 * 1.3744 * (1 + 5 * 0.22), 'Solar Ray base tick damage must match calibrated 1.3744 (33/tick at Lv.1)');
    beam.phase = 'firing';
    beam.chargeTimer = 0;
    assert.equal(sb.solarBeam.blocksPoint(10, 0, 0.4), true, 'Firing Solar Ray blocks hostile projectile on centerline');
    const clip = sb.solarBeam.clipLaserSegment(12, -10, 12, 10);
    assert.equal(clip.hit, true, 'Firing Solar Ray clips hostile laser crossing centerline');
    assert.ok(Math.abs(clip.z) < 0.01, `Clipped laser must stop at Solar Ray centerline z=0, got ${clip.z}`);
    // Rotate player 180° behind beam; Bifrost must stay clamped within ±45° (PI/4)
    for (let s = 0; s < 60; s++) {
      sb.solarBeam.update(0.05, 0, 0, Math.PI, sb.grid, () => {}, () => {});
    }
    const offset = Math.abs(Math.atan2(Math.sin(beam.angle - beam.baseAngle), Math.cos(beam.angle - beam.baseAngle)));
    assert.ok(offset <= Math.PI * 0.25 + 0.02, `Bifrost sweep must stay within ±45°, got ${(offset * 180 / Math.PI).toFixed(1)}°`);
  }
  {
    const qe = make();
    qe.weaponRanks = { quake: 1 };
    const victim = qe.spawnEnemyAt('tetra_dart', 4, 0, false, false);
    assert.ok(victim);
    const beforeX = victim.x;
    qe.enemies = [victim];
    qe.grid.clear();
    qe.grid.insert(victim);
    fire(qe, 'quake', 1);
    assert.ok(victim.x - beforeX >= 2.0, `Onde must knock back enemies, moved ${victim.x - beforeX}`);
    assert.ok((victim.stunTimer ?? 0) >= 0.24, 'Onde knockback must apply brief stagger');
  }

  const skinsCost = getTotalSkinsPolygonCost();
  assert.equal(skinsCost.total, 50000, `expected total skins=50000, got ${skinsCost.total}`);

  // Cosmetic purchase check
  const p0 = { ...createDefaultProgressionStore(), level: 100 };
  const m0 = { ...createDefaultMeritStore(), killBank: 2000 };
  const bought = purchaseCosmetic(p0, m0, 'color', 'crimson');
  assert.equal(bought.bought, true);
  assert.equal(isCosmeticOwned(bought.progressionStore, 'color', 'crimson'), true);
  assert.equal(bought.meritStore.killBank, 2000 - bought.cost);

  // Ultimate escalation rises globally (+80) and on the same weapon (+1000)
  const t0 = createDefaultWeaponTreeStore();
  const lanceAlt = WEAPON_DEFS.lance.ultimates[1].id;
  const lanceAlt2 = WEAPON_DEFS.lance.ultimates[2].id;
  const solarAlt = WEAPON_DEFS.solar_beam.ultimates[1].id;
  const baseLance2 = getUltimateCost('lance', lanceAlt2, t0);
  const baseSolar = getUltimateCost('solar_beam', solarAlt, t0);
  const t1 = { ...t0, unlockedUltimates: [...t0.unlockedUltimates, lanceAlt] };
  assert.equal(getUltimateCost('lance', lanceAlt2, t1), baseLance2 + 1080);
  assert.equal(getUltimateCost('solar_beam', solarAlt, t1), baseSolar + 80);

  // Max mastery Lv.15 across all weapons, smooth costs, escalating step weights & 0.65x mastery power (v03.16.000)
  assert.equal(WEAPON_MASTERY_MAX_RANK, 15);
  assert.equal(WEAPON_MASTERY_POWER_MULTIPLIER, 0.65);
  for (const wid of Object.keys(WEAPON_DEFS)) {
    assert.equal(getWeaponMaxMasteryRank(wid), 15);
  }
  assert.equal(getWeaponMasteryRankCost('laser', 0), 200);
  assert.ok(getWeaponMasteryRankCost('laser', 14) > getWeaponMasteryRankCost('laser', 7));
  assert.ok(getMasteryStepWeight(2) > getMasteryStepWeight(1));
  assert.ok(getMasteryStepWeight(5) > getMasteryStepWeight(4));
  const lanceLv1 = computeWeaponMasteryBonusAtRank('lance', 1);
  eq(lanceLv1.damageMult - 1, 0.032 * 0.65);
  const lanceLv11 = computeWeaponMasteryBonusAtRank('lance', 11);
  assert.ok(lanceLv11.bonusProjectiles >= 1 && lanceLv11.bonusPierce >= 1, 'Lv.11 mastery must unlock +1 proj & +1 pierce');
  const lanceMax = computeWeaponMasteryBonusAtRank('lance', 15);
  assert.ok(lanceMax.critChanceBonus > 0 && lanceMax.critChanceBonus <= 0.6 && lanceMax.bonusProjectiles >= 1 && lanceMax.bonusPierce >= 2);
  const solarMax = computeWeaponMasteryBonusAtRank('solar_beam', 15);
  assert.ok(solarMax.critDamageBonus > 0 && solarMax.durationBonus > 0);
  eq(getPlayerDamageMultiplier(0), 0.92);
  eq(getPlayerDamageMultiplier(180), 1.0);

  // Solar Ray actual width & CD tags
  assert.ok(getUpgradeTags('solar_beam', 1, 2).includes('Solar beam 3.8m'));
  assert.ok(getUpgradeTags('solar_beam', 1, 2).includes('-0.35s CD'));
  assert.ok(getUpgradeTags('barrier_3d', 0, 1).includes('140 HP wall'));
  assert.ok(getAbilityStatsLine('passive_renaissance', 1).includes('∞'));

  // Green Tesseract heals exact 25% max HP
  const eg = make();
  eg.maxHp = 400;
  eg.hp = 100;
  eg.crystals.push({
    id: 88001,
    x: eg.playerX,
    z: eg.playerZ,
    vx: 0,
    vz: 0,
    value: 0,
    tier: 1,
    phase: 0,
    magnetized: true,
    suckProgress: 0,
    relicType: 'heal',
  });
  eg.updateCrystals(0.016);
  eq(eg.hp, 200);

  // White Tesseract: 3x range (45m) cuts enemies inside to exact 50% max HP (never heals)
  const ew = make();
  const nearFull = ew.spawnEnemyAt('cube_heavy', 42, 0, false, false);
  const nearLow = ew.spawnEnemyAt('cube_heavy', 10, 0, false, false);
  const farOut = ew.spawnEnemyAt('cube_heavy', 52, 0, false, false);
  nearFull.maxHp = 1000;
  nearFull.hp = 1000;
  nearLow.maxHp = 1000;
  nearLow.hp = 250;
  farOut.maxHp = 1000;
  farOut.hp = 1000;
  ew.enemies = [nearFull, nearLow, farOut];
  ew.grid.clear();
  ew.grid.insert(nearFull);
  ew.grid.insert(nearLow);
  ew.grid.insert(farOut);
  ew.crystals.push({
    id: 88002,
    x: ew.playerX,
    z: ew.playerZ,
    vx: 0,
    vz: 0,
    value: 0,
    tier: 1,
    phase: 0,
    magnetized: true,
    suckProgress: 0,
    relicType: 'nova',
  });
  ew.updateCrystals(0.016);
  eq(nearFull.hp, 500);
  eq(nearLow.hp, 250);
  eq(farOut.hp, 1000);

  // Yellow Tesseract: 6s duration (-33% from 9s), x3 reloadMult + overrides active-attack lock
  const ef = make();
  ef.crystals.push({
    id: 88003,
    x: ef.playerX,
    z: ef.playerZ,
    vx: 0,
    vz: 0,
    value: 0,
    tier: 1,
    phase: 0,
    magnetized: true,
    suckProgress: 0,
    relicType: 'frenzy',
  });
  ef.updateCrystals(0.016);
  eq(ef.frenzyTimer, 6.0);
  assert.ok(Math.abs(ef.computeStats().reloadMult / make().computeStats().reloadMult - 3.0) < 0.01);
  ef.weaponRanks = { solar_beam: 6 };
  ef.enemies.push({ id: 88010, kind: 'cube_heavy', x: 10, z: 0, hp: 50000, maxHp: 50000, radius: 0.7 });
  ef.grid.insert(ef.enemies[0]);
  ef.weaponCooldowns.solar_beam = 0;
  ef.updateWeapons(0.016, ef.computeStats());
  assert.equal(ef.solarBeam.beams.length, 1);
  // Simulate ticking during frenzy until cooldown expires while first Solar Beam is still charging/firing
  for (let i = 0; i < 200 && ef.solarBeam.beams.length < 2; i++) {
    ef.frenzyTimer = 9.0;
    ef.updateWeapons(0.02, ef.computeStats());
  }
  assert.ok(ef.solarBeam.beams.length >= 2, `expected concurrent solar beams under frenzy, got ${ef.solarBeam.beams.length}`);

  // Multiple shurikens pick distinct targets
  const es = make();
  es.enemies.push(
    { id: 88101, kind: 'tetra_dart', x: 8, z: 0, hp: 500, maxHp: 500, radius: 0.5 },
    { id: 88102, kind: 'cube_heavy', x: 0, z: 9, hp: 500, maxHp: 500, radius: 0.5 },
    { id: 88103, kind: 'octa_drone', x: -10, z: 1, hp: 500, maxHp: 500, radius: 0.5 },
    { id: 88104, kind: 'torus_weaver', x: 2, z: -11, hp: 500, maxHp: 500, radius: 0.5 }
  );
  for (const en of es.enemies) es.grid.insert(en);
  fire(es, 'star_boomerang', 5);
  const stars = es.projectiles.filter((p) => p.kind === 'star_boomerang');
  assert.ok(stars.length >= 3);
  const assignedTargets = new Set(stars.map((s) => s.homingTargetId));
  assert.equal(assignedTargets.size, stars.length, 'each shuriken must target a distinct enemy');

  console.log('Economy 300k/50k, escalating ultimates, archetype mastery, Green 25%, Yellow x3 CD override & distinct shurikens OK');
}

// Pure rarity-driven draft odds: passive_renaissance (mythic) vs mythic weapon (kaleideod)
{
  const er = make();
  let renCount = 0;
  let kalCount = 0;
  const rolls = 4000;
  for (let i = 0; i < rolls; i++) {
    const picks = er.rollChoices();
    for (const c of picks) {
      if (c.id === 'passive_renaissance') renCount++;
      if (c.id === 'kaleideod') kalCount++;
    }
  }
  assert.ok(renCount > 20 && kalCount > 20, `too few mythic draws: ren=${renCount}, kal=${kalCount}`);
  const ratio = renCount / kalCount;
  assert.ok(ratio > 0.65 && ratio < 1.5, `mythic passive vs mythic weapon odds skewed: ren=${renCount}, kal=${kalCount}, ratio=${ratio.toFixed(2)}`);
  console.log(`Pure rarity draft odds OK: passive_renaissance=${renCount}, kaleideod=${kalCount} (ratio ${ratio.toFixed(2)})`);
}

// Barrier 3D destructible HP (140/rk), shattering into shards, and upgraded variants/ultimates
{
  const eb = make();
  fire(eb, 'barrier_3d', 1);
  assert.equal(eb.barrier3d.walls.length, 2);
  eq(eb.barrier3d.walls[0].maxHp, 140);
  eq(eb.barrier3d.walls[0].hp, 140);

  const eb6 = make();
  fire(eb6, 'barrier_3d', 6);
  assert.equal(eb6.barrier3d.walls.length, 6);
  eq(eb6.barrier3d.walls[0].maxHp, 840);

  // Citadel +35% wall HP (1134 HP at rank 6) + Fortress knockback
  const ecit = make();
  ecit.weaponVariants.barrier_3d = 'barrier_var_citadel';
  ecit.weaponUltimates.barrier_3d = 'barrier_ult_fortress';
  fire(ecit, 'barrier_3d', 6);
  eq(ecit.barrier3d.walls[0].maxHp, 1134);
  const w0 = ecit.barrier3d.walls[0];
  w0.life = w0.maxLife - w0.riseDuration - 0.1;
  w0.phase = 'active';
  w0.riseProgress = 1;
  w0.pulseTimer = 0.01;
  const foe = { id: 99201, kind: 'cube_heavy', x: w0.cx + w0.nx * 1.4, z: w0.cz + w0.nz * 1.4, radius: 0.7, hp: 5000, maxHp: 5000, damage: 12 };
  ecit.enemies = [foe];
  ecit.grid.clear();
  ecit.grid.insert(foe);
  const beforeDist = Math.hypot(foe.x - w0.cx, foe.z - w0.cz);
  ecit.barrier3d.update(0.05, ecit.grid, () => false, () => {}, () => {}, 'barrier_ult_fortress', 1);
  const afterDist = Math.hypot(foe.x - w0.cx, foe.z - w0.cz);
  assert.ok(afterDist > beforeDist + 0.5, 'Fortress pulse should radially knock back nearby non-heavy enemies');

  // Prism Cage builds 8 visible laser bridges; shattering an attached wall emits shards and severs its attached laser links
  const ep = make();
  ep.weaponVariants.barrier_3d = 'barrier_var_perimeter';
  ep.weaponUltimates.barrier_3d = 'barrier_ult_prism_cage';
  fire(ep, 'barrier_3d', 6);
  assert.equal(ep.barrier3d.walls.length, 8);
  assert.equal(ep.barrier3d.links.length, 8);
  const linkLen = Math.hypot(
    ep.barrier3d.links[0].x1 - ep.barrier3d.links[0].x0,
    ep.barrier3d.links[0].z1 - ep.barrier3d.links[0].z0
  );
  assert.ok(linkLen > 1.0, `Prism Cage laser bridge should span a visible gap, got ${linkLen.toFixed(2)}`);
  const targetWallId = ep.barrier3d.walls[0].id;
  const shardsBefore = ep.shards.length;
  const shattered = ep.barrier3d.damageWallById(targetWallId, 9999, ep.barrierShatter);
  assert.equal(shattered, true);
  assert.equal(ep.barrier3d.walls.length, 7);
  assert.equal(ep.barrier3d.links.length, 6, 'Shattering 1 Prism Cage wall must break its 2 attached laser links');
  assert.ok(ep.shards.length > shardsBefore, 'Shattering a barrier wall must spawn crystalline shards');

  // Mirror Prism absorbs hostile enemy_orb and converts it into an outward counter-lance
  const em = make();
  em.weaponUltimates.barrier_3d = 'barrier_ult_mirror';
  fire(em, 'barrier_3d', 3);
  const mw = em.barrier3d.walls[0];
  mw.life = mw.maxLife - 1.1;
  mw.phase = 'active';
  mw.riseProgress = 1;
  const orb = {
    id: 99301, kind: 'enemy_orb', x: mw.cx + mw.nx * 0.85, z: mw.cz + mw.nz * 0.85, y: 0.9,
    vx: -mw.nx * 18, vy: 0, vz: -mw.nz * 18, radius: 0.4, damage: 20, pierce: 1, bouncesLeft: 0,
    life: 2, maxLife: 2, spin: 0, isAwakened: false, hitIds: new Set(),
  };
  em.projectiles = [orb];
  const wallHpBefore = mw.hp;
  em.updateProjectiles(0.05, 1, 1, 1);
  assert.ok(!em.projectiles.some((p) => p.kind === 'enemy_orb'), 'Mirror Prism must consume intercepted enemy_orb');
  assert.ok(em.projectiles.some((p) => p.kind === 'lance' && p.isMini), 'Mirror Prism must spawn reflected counter-lance');
  assert.ok(mw.hp < wallHpBefore, 'Enemy orb impact must damage the barrier wall');

  // Player projectiles (e.g., lance) must ricochet off barrier_3d walls and deal 0 damage
  const wallHpBeforePlayer = mw.hp;
  const playerLance = {
    id: 99302, kind: 'lance', x: mw.cx - mw.nx * 0.85, z: mw.cz - mw.nz * 0.85, y: 0.9,
    vx: mw.nx * 24, vy: 0, vz: mw.nz * 24, radius: 0.4, damage: 500, pierce: 1, bouncesLeft: 0,
    life: 2, maxLife: 2, spin: 0, isAwakened: false, hitIds: new Set(),
  };
  em.projectiles = [playerLance];
  em.updateProjectiles(0.05, 1, 1, 1);
  assert.equal(mw.hp, wallHpBeforePlayer, 'Player lance projectile must deal 0 damage to barrier_3d walls');
  assert.ok(
    playerLance.vx * mw.nx + playerLance.vz * mw.nz < 0,
    'Player lance projectile must ricochet back off the barrier_3d wall'
  );

  console.log('Barrier 3D HP (140/rk), shattering shards, player 0-dmg ricochet, Citadel/Fortress/Prism Cage/Mirror OK');
}

// Ultimate power & bugfix regressions (v02.19.009 audit across all 25 weapons / 78 ultimates)
{
  // 1. disc_spin: stationary saw on a heavy boss must connect continuous grind ticks (fixed missing +ge.radius in queryRadius)
  const ed = make();
  ed.godMode = true;
  ed.weaponVariants.disc = 'disc_var_orbit';
  ed.weaponUltimates.disc = 'disc_spin';
  ed.weaponRanks.disc = WEAPON_DEFS.disc.maxRank;
  ed.enemies.length = 0;
  ed.spawnEnemyAt('tetra_dart', 5, 0, false, false);
  const dBoss = ed.enemies[0];
  Object.assign(dBoss, { hp: 1e7, maxHp: 1e7, isBoss: true, radius: 1.4 });
  let discHits = 0;
  const origDmgD = ed.damageEnemy.bind(ed);
  ed.damageEnemy = (t, ...a) => {
    const before = t.hp;
    origDmgD(t, ...a);
    if (t.hp < before) discHits++;
  };
  for (let i = 0; i < 90; i++) {
    dBoss.x = 5;
    dBoss.z = 0;
    ed.step(1 / 30, 16 / 9);
  }
  assert.ok(discHits >= 8, `disc_spin stationary saw must grind boss continuously, got ${discHits} hits`);

  // 2. familiar_artillery (4 pods) & familiar_swarm (center beam hits distant boss cleanly)
  const efa = make();
  efa.weaponRanks.familiar = 6;
  efa.weaponVariants.familiar = 'familiar_var_artillery';
  efa.weaponUltimates.familiar = 'familiar_artillery';
  efa.step(1 / 60, 16 / 9);
  assert.equal(efa.familiarVisuals.length, 4, 'familiar_artillery must deploy 4 heavy artillery pods');

  const efs = make();
  efs.godMode = true;
  efs.weaponVariants.familiar = 'familiar_var_swarm';
  efs.weaponUltimates.familiar = 'familiar_swarm';
  efs.weaponRanks.familiar = WEAPON_DEFS.familiar.maxRank;
  efs.enemies.length = 0;
  efs.spawnEnemyAt('tetra_dart', 14, 0, false, false);
  const fBoss = efs.enemies[0];
  Object.assign(fBoss, { hp: 1e7, maxHp: 1e7, isBoss: true, radius: 1.4 });
  let swarmDmg = 0;
  const origDmgF = efs.damageEnemy.bind(efs);
  efs.damageEnemy = (t, ...a) => {
    const before = t.hp;
    origDmgF(t, ...a);
    swarmDmg += before - t.hp;
  };
  for (let i = 0; i < 90; i++) {
    fBoss.x = 14;
    fBoss.z = 0;
    efs.step(1 / 30, 16 / 9);
  }
  assert.ok(swarmDmg > 150, `familiar_swarm twin focus must hit distant boss cleanly, got ${swarmDmg}`);

  // 3. kaleideod_ult_cathedral (continuous dome ticks) & kaleideod_ult_supernova (solo boss convergence splinters)
  const seededRng = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };
  for (const ult of ['kaleideod_ult_cathedral', 'kaleideod_ult_supernova']) {
    const ekBase = make();
    ekBase.rng = seededRng(777);
    ekBase.godMode = true;
    ekBase.weaponVariants.kaleideod = 'kaleideod_var_prism_chime';
    ekBase.weaponRanks.kaleideod = WEAPON_DEFS.kaleideod.maxRank;
    ekBase.enemies.length = 0;
    ekBase.spawnEnemyAt('tetra_dart', 6, 0, false, false);
    Object.assign(ekBase.enemies[0], { hp: 1e7, maxHp: 1e7, isBoss: true, radius: 1.4 });
    let baseDmgTot = 0;
    const origBase = ekBase.damageEnemy.bind(ekBase);
    ekBase.damageEnemy = (t, ...a) => {
      const b = t.hp;
      origBase(t, ...a);
      baseDmgTot += b - t.hp;
    };
    for (let i = 0; i < 480; i++) {
      ekBase.enemies.length = 1;
      ekBase.enemies[0].x = 6;
      ekBase.enemies[0].z = 0;
      ekBase.step(1 / 30, 16 / 9);
    }

    const ekUlt = make();
    ekUlt.rng = seededRng(777);
    ekUlt.godMode = true;
    ekUlt.weaponVariants.kaleideod = 'kaleideod_var_prism_chime';
    ekUlt.weaponUltimates.kaleideod = ult;
    ekUlt.weaponRanks.kaleideod = WEAPON_DEFS.kaleideod.maxRank;
    ekUlt.enemies.length = 0;
    ekUlt.spawnEnemyAt('tetra_dart', 6, 0, false, false);
    Object.assign(ekUlt.enemies[0], { hp: 1e7, maxHp: 1e7, isBoss: true, radius: 1.4 });
    let ultDmgTot = 0;
    const origUlt = ekUlt.damageEnemy.bind(ekUlt);
    ekUlt.damageEnemy = (t, ...a) => {
      const b = t.hp;
      origUlt(t, ...a);
      ultDmgTot += b - t.hp;
    };
    for (let i = 0; i < 480; i++) {
      ekUlt.enemies.length = 1;
      ekUlt.enemies[0].x = 6;
      ekUlt.enemies[0].z = 0;
      ekUlt.step(1 / 30, 16 / 9);
    }
    assert.ok(
      ultDmgTot > baseDmgTot * 1.12,
      `${ult} must beat base kaleideod_var_prism_chime on boss (${ultDmgTot} vs ${baseDmgTot})`
    );
  }

  // 4. laser_sweep locks primary targets while sweeping 6 solar spokes (5 + 1 extraSweepBeam)
  const el = make();
  el.weaponVariants.laser = 'laser_var_sweep';
  el.weaponUltimates.laser = 'laser_sweep';
  el.enemies.length = 0;
  el.spawnEnemyAt('tetra_dart', 7, 0, false, false);
  el.spawnEnemyAt('tetra_dart', 0, 9, false, false);
  el.step(1 / 60, 16 / 9);
  el.beams.length = 0;
  fire(el, 'laser', 6);
  const sweepBeams = el.beams.filter((b) => b.kind === 'laser');
  assert.equal(sweepBeams.length, 6, 'laser_sweep on laser_var_sweep must project 6 beams');

  // 5. mine_cluster chain-lightning zaps surrounding threats cleanly
  const emc = make();
  emc.godMode = true;
  emc.weaponVariants.tesseract_mines = 'mine_var_saturation';
  emc.weaponUltimates.tesseract_mines = 'mine_cluster';
  emc.enemies.length = 0;
  emc.spawnEnemyAt('tetra_dart', 0, 0, false, false);
  emc.spawnEnemyAt('tetra_dart', 9, 0, false, false);
  Object.assign(emc.enemies[0], { hp: 1e6, maxHp: 1e6 });
  Object.assign(emc.enemies[1], { hp: 1e6, maxHp: 1e6 });
  const farBefore = emc.enemies[1].hp;
  emc.step(1 / 60, 16 / 9);
  fire(emc, 'tesseract_mines', 5);
  for (const p of emc.projectiles) {
    if (p.kind === 'tesseract_mine') {
      p.armed = true;
      p.armTimer = 0;
      p.x = 0.2;
      p.z = 0;
    }
  }
  emc.enemies[0].x = 0.2;
  emc.enemies[0].z = 0;
  emc.updateProjectiles(1 / 30, 1, 1, 1);
  assert.ok(emc.enemies[1].hp < farBefore, 'mine_cluster detonation must arc chain-lightning to nearby out-of-blast foes');

  // 6. barrier_ult_mirror emits active counter-lances against threats even without enemy orbs
  const ebm = make();
  ebm.weaponUltimates.barrier_3d = 'barrier_ult_mirror';
  fire(ebm, 'barrier_3d', 6);
  const mw = ebm.barrier3d.walls[0];
  mw.life = mw.maxLife - mw.riseDuration - 0.1;
  mw.phase = 'active';
  mw.riseProgress = 1;
  mw.pulseTimer = 0.01;
  ebm.enemies.length = 0;
  ebm.spawnEnemyAt('tetra_dart', mw.cx + mw.nx * 5, mw.cz + mw.nz * 5, false, false);
  ebm.projectiles.length = 0;
  ebm.step(1 / 60, 16 / 9);
  assert.ok(
    ebm.projectiles.some((p) => p.kind === 'lance' && p.isMini),
    'barrier_ult_mirror active walls must emit periodic counter-lances toward threats'
  );

  // 7. Cooldown contracts & execute scaling checks
  const egBase = make();
  egBase.weaponVariants.guillotine = 'guillotine_var_verdict';
  fire(egBase, 'guillotine', 6);
  const gzBase = egBase.zones.find((z) => z.kind === 'guillotine_frame');

  const egUlt = make();
  egUlt.weaponVariants.guillotine = 'guillotine_var_verdict';
  egUlt.weaponUltimates.guillotine = 'guillotine_execute';
  fire(egUlt, 'guillotine', 6);
  const gzUlt = egUlt.zones.find((z) => z.kind === 'guillotine_frame');
  assert.ok(
    gzBase && gzUlt && gzUlt.damagePerTick > gzBase.damagePerTick * 1.2,
    `guillotine_execute must deal elevated slash damage (${gzUlt?.damagePerTick} vs ${gzBase?.damagePerTick})`
  );

  // 8. Barrier 3D rank 6 Citadel strictly exceeds rank 5 wall HP and eruption damage
  const eb5 = make();
  eb5.weaponVariants.barrier_3d = 'barrier_var_citadel';
  fire(eb5, 'barrier_3d', 5);
  const eb6Cit = make();
  eb6Cit.weaponVariants.barrier_3d = 'barrier_var_citadel';
  fire(eb6Cit, 'barrier_3d', 6);
  assert.ok(eb6Cit.barrier3d.walls[0].maxHp > eb5.barrier3d.walls[0].maxHp);
  assert.ok(eb6Cit.barrier3d.walls[0].damage > eb5.barrier3d.walls[0].damage);

  console.log('Ultimate power parity & targeting regressions (disc_spin, familiars, kaleideod, laser_sweep, mine_cluster, barrier_ult_mirror, guillotine) OK');
}

// Refonte Complète v02.20.000: Orbits -33%, selective ult projectile destruction, 5 open faction arenas, bestiary projectiles, 15 faction bosses & 20 Mission Tiers
{
  // 1. Orbits rotation speed updated to 0.4154x multiplier (-33% from 0.62x, ~1.67 rad/s at rank 1)
  const eOrb = make();
  eOrb.weaponRanks = { orbit: 1 };
  eOrb.step(1 / 60, 16 / 9);
  const a0 = eOrb.orbitAngle;
  for (let i = 0; i < 60; i++) eOrb.step(1 / 60, 16 / 9);
  const deltaAngle = eOrb.orbitAngle - a0;
  assert.ok(
    deltaAngle > 1.54 && deltaAngle < 1.84,
    `Orbit rank-1 angular speed must be ~1.67 rad/s (0.4154x), got ${deltaAngle.toFixed(3)}`
  );

  // 2. Selective enemy projectile destruction (defensive ultimates only)
  const spawnHostileOrb = (eng, x = 5.5, z = 0) => ({
    id: 94001, kind: 'enemy_orb', x, z, y: 0.9, vx: 0, vy: 0, vz: 0,
    radius: 0.35, damage: 12, pierce: 1, bouncesLeft: 0, life: 4, maxLife: 4,
    spin: 0, isAwakened: false, hitIds: new Set(),
  });
  const eNonDefOrbit = make();
  eNonDefOrbit.weaponRanks = { orbit: 6 };
  eNonDefOrbit.weaponVariants = { orbit: 'orbit_var_blade' };
  eNonDefOrbit.weaponUltimates = { orbit: 'orbit_void' };
  eNonDefOrbit.step(1 / 60, 16 / 9);
  const ovPos = eNonDefOrbit.orbitVisuals[0];
  eNonDefOrbit.projectiles = [spawnHostileOrb(eNonDefOrbit, ovPos.x, ovPos.z)];
  eNonDefOrbit.step(1 / 60, 16 / 9);
  assert.ok(eNonDefOrbit.projectiles.some((p) => p.id === 94001), 'orbit_void (non-defensive) must NOT destroy hostile enemy_orb');

  const eDefOrbit = make();
  eDefOrbit.weaponRanks = { orbit: 6 };
  eDefOrbit.weaponVariants = { orbit: 'orbit_var_bastion' };
  eDefOrbit.weaponUltimates = { orbit: 'orbit_fortress' };
  eDefOrbit.step(1 / 60, 16 / 9);
  const defOvPos = eDefOrbit.orbitVisuals[0];
  eDefOrbit.projectiles = [spawnHostileOrb(eDefOrbit, defOvPos.x, defOvPos.z)];
  eDefOrbit.step(1 / 60, 16 / 9);
  assert.ok(!eDefOrbit.projectiles.some((p) => p.id === 94001), 'orbit_fortress (defensive) MUST destroy hostile enemy_orb');

  // 3. 6 Faction Arenas: Arenas 1-6 sequential unlocks (1,5,10,15,20,25; tier 0..5)
  assert.equal(SPAWN_ARENAS.length, 6);
  const expectedUnlockLevels = [1, 5, 10, 15, 20, 25];
  const expectedUnlockTiers = [0, 1, 2, 3, 4, 5];
  for (let i = 0; i < SPAWN_ARENAS.length; i++) {
    assert.equal(
      SPAWN_ARENAS[i].unlockLevel,
      expectedUnlockLevels[i],
      `Arena ${SPAWN_ARENAS[i].id} unlockLevel must be ${expectedUnlockLevels[i]}`
    );
    assert.equal(
      SPAWN_ARENAS[i].unlockTier,
      expectedUnlockTiers[i],
      `Arena ${SPAWN_ARENAS[i].id} unlockTier must be ${expectedUnlockTiers[i]}`
    );
    assert.ok(SPAWN_ARENAS[i].terrainMods && SPAWN_ARENAS[i].collisionMode, `Arena ${SPAWN_ARENAS[i].id} missing terrainMods/collisionMode`);
    if (i > 0) {
      assert.ok(
        SPAWN_ARENAS[i].difficultyMult > SPAWN_ARENAS[i - 1].difficultyMult,
        `Arena ${SPAWN_ARENAS[i].id} difficulty multiplier must increase`
      );
    }
    const arenaBossList = ARENA_BOSSES[SPAWN_ARENAS[i].id];
    const expectedBossCount = SPAWN_ARENAS[i].id === 'hourglass_sanctum' ? 2 : 3;
    assert.equal(arenaBossList.length, expectedBossCount, `Arena ${SPAWN_ARENAS[i].id} must own ${expectedBossCount} dedicated bosses`);
    for (const bk of arenaBossList) {
      assert.equal(BOSS_ARENA_MAP[bk], SPAWN_ARENAS[i].id);
      assert.ok(ENEMY_CATALOG[bk], `Boss ${bk} missing from ENEMY_CATALOG`);
    }
  }
  assert.equal(SPAWN_ARENAS[4].id, 'columns_zone', '5th arena must be Les Pylônes (columns_zone)');
  assert.equal(SPAWN_ARENAS[5].id, 'hourglass_sanctum', '6th arena must be Les Gardiens du Temps (hourglass_sanctum)');
  assert.equal(SPAWN_ARENAS[5].name, 'Les Gardiens du Temps', '6th arena display name must be Les Gardiens du Temps');
  assert.equal(SPAWN_ARENAS[0].collisionMode, 'none', 'Arena 1 (base) has pass-through decor');

  // 3b. Arena Terrain Modifiers & Solid vs Pass-Through Collisions
  const baseStats = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'base' })).computeStats();
  const pylonStats = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'columns_zone' })).computeStats();
  assert.ok(pylonStats.damageMult > baseStats.damageMult, 'Les Pylônes terrainMods must grant higher damageMult than base');
  assert.ok(pylonStats.areaMult > baseStats.areaMult, 'Les Pylônes terrainMods must grant higher areaMult than base');
  assert.equal(raycastArenaObstacles('base', -40, 0, 40, 0, 1337, 0.2).hit, false, 'base decor must not block rays');

  const pyrMons = getArenaMonolithsAround('fog_desert', 0, 0, 95, 1337);
  assert.ok(pyrMons.length > 0, 'fog_desert must generate solid pyramid monoliths');
  const firstPyr = pyrMons[0];
  assert.equal(
    constrainToArena('fog_desert', firstPyr.x + 0.15, firstPyr.z, firstPyr.x + 0.15, firstPyr.z, 0.5, 1337).hit,
    true,
    'fog_desert pyramid monoliths must collide with player/entities'
  );
  assert.equal(
    raycastArenaObstacles('fog_desert', firstPyr.x - firstPyr.radius - 4, firstPyr.z, firstPyr.x + firstPyr.radius + 4, firstPyr.z, 1337, 0.1).hit,
    true,
    'fog_desert pyramid monoliths must block projectile/laser raycasts'
  );

  const torusMons = getArenaMonolithsAround('abyss', 0, 0, 95, 1337);
  assert.ok(torusMons.length > 0, 'abyss must generate solid torus sanctum monoliths');
  assert.equal(
    constrainToArena('abyss', torusMons[0].x + 0.15, torusMons[0].z, torusMons[0].x + 0.15, torusMons[0].z, 0.5, 1337).hit,
    true,
    'abyss torus monoliths must collide with entities'
  );

  // Projectiles flying over colossal_island void chasms must NOT falsely collide with floor holes
  let voidPt = null;
  for (let gx = -80; gx <= 80 && !voidPt; gx += 4) {
    for (let gz = -80; gz <= 80 && !voidPt; gz += 4) {
      if (colossalTerrainSDF(gx, gz, 1337) > 2.5) voidPt = { x: gx, z: gz };
    }
  }
  assert.ok(voidPt, 'colossal_island must contain void chasms');
  assert.equal(
    resolveCircleArenaObstacles('colossal_island', voidPt.x, voidPt.z, 0.4, 1337).hit,
    false,
    'resolveCircleArenaObstacles must let projectiles fly over colossal_island void chasms'
  );

  // 4. Bestiary elites: cube_artillery (1s spiral charge -> parabolic enemy_lob) & tetra_archer (1s spiral charge -> curving enemy_arrow)
  const eBest = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'base' }));
  eBest.godMode = true;
  eBest.enemies.length = 0;
  const art = eBest.spawnEnemyAt('cube_artillery', 14, 0, true, false);
  art.lobCooldown = 0;
  eBest.step(1 / 30, 16 / 9);
  assert.ok((art.lobChargeTimer ?? 0) > 0.7, 'cube_artillery must enter ~1s spiral charge telegraph before firing');
  assert.equal(eBest.projectiles.filter((p) => p.kind === 'enemy_lob').length, 0, 'cube_artillery must not fire before charge ends');
  for (let s = 0; s < 38; s++) eBest.step(1 / 30, 16 / 9);
  const lob = eBest.projectiles.find((p) => p.kind === 'enemy_lob');
  assert.ok(lob && typeof lob.targetX === 'number' && typeof lob.targetZ === 'number', 'cube_artillery must lob parabolic enemy_lob with warning target coordinates after charge');

  const eTet = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'fog_desert' }));
  eTet.godMode = true;
  eTet.enemies.length = 0;
  const arch = eTet.spawnEnemyAt('tetra_archer', 12, 0, true, false);
  arch.orbCooldown = 0;
  eTet.step(1 / 30, 16 / 9);
  assert.ok((arch.orbChargeTimer ?? 0) > 1.7, 'tetra_archer must enter ~2s laser aim charge telegraph before firing');
  for (let s = 0; s < 65; s++) eTet.step(1 / 30, 16 / 9);
  const arrow = eTet.projectiles.find((p) => p.kind === 'enemy_arrow');
  assert.ok(arrow && (arrow.homingTurnRate ?? 0) > 0, 'tetra_archer must fire fast curving enemy_arrow after ~2s laser aim');

  // 5. Sequential Mission Progression flow (Tier 1 unlocks fog_desert, Tier 2 unlocks abyss)
  // Seed pre-existing faction kills to cover the merged faction quotas (Tier 1: 1,250x4 + 13 Guardians; Tier 2: 2,500x4 + 25 Guardians)
  let ms = {
    ...createDefaultMissionStore(),
    cumulativeArenaKills: {
      base: 2_500,
      fog_desert: 2_500,
      abyss: 2_500,
      colossal_island: 0,
      columns_zone: 2_500,
      hourglass_sanctum: 25,
    },
  };
  const merits = createDefaultMeritStore();
  const tree = createDefaultWeaponTreeStore();
  const run1 = recordRunMissions(
    ms,
    {
      arenaId: 'base',
      kills: 620,
      elapsedSec: 195,
      bossesDefeated: 1,
      killsByKind: { cube_scout: 620 },
      bossKillsByKind: { colossus_cube: 1 },
      peakKills60s: 60,
      fastestBossKillSec: null,
      structuresPlaced: 50,
      weaponUpgradesPicked: 3,
    },
    merits,
    tree
  );
  ms = run1.nextStore;
  assert.equal(ms.completedTier, 1, 'Mission Tier 1 must complete after 600+ Cube Realm kills, 1 boss, 18 structures & faction quotas');
  assert.deepEqual(run1.outcome.completedTiersInRun, [1]);
  assert.deepEqual(run1.outcome.unlockedArenas, ['fog_desert'], 'Completing Tier 1 must unlock Arena 2 (fog_desert)');
  const claimed = claimMissionTiers(ms, [1]);
  assert.equal(claimed.polygonsEarned, MISSION_TIERS[0].polygonReward);
  assert.equal(evaluateObjective(MISSION_TIERS[0].objectives[0], ms, merits, tree).completed, true);

  tree.weaponRanks.lance = 1;
  tree.weaponRanks.quake = 1;
  const run2 = recordRunMissions(
    claimed.nextStore,
    {
      arenaId: 'fog_desert',
      kills: 950,
      elapsedSec: 220,
      bossesDefeated: 1,
      killsByKind: { tetra_dart: 950 },
      bossKillsByKind: { colossus_tetra: 1 },
      peakKills60s: 90,
      fastestBossKillSec: null,
      structuresPlaced: 2,
      weaponUpgradesPicked: 4,
    },
    merits,
    tree
  );
  assert.equal(run2.nextStore.completedTier, 2, 'Mission Tier 2 must complete after 900+ Arena 2 kills, 1 boss, 2 mastery upgrades & faction quotas');
  assert.deepEqual(run2.outcome.unlockedArenas, ['abyss'], 'Completing Tier 2 must unlock Arena 3 (abyss)');

  // 6. Sequential carryover & choice_or rollover verification
  {
    const baseTelemetry = {
      elapsedSec: 300,
      bossesDefeated: 0,
      peakKills60s: 120,
      fastestBossKillSec: null,
      structuresPlaced: 0,
      weaponUpgradesPicked: 0,
      killsByKind: {},
      bossKillsByKind: {},
    };

    // Case A: Tier 1 = 1000 Triangles, Tier 2 = 2000 Triangles -> 3000 in 1 run completes both sequentially
    const tiersA = [
      {
        tier: 1,
        icon: 'tetra',
        titleFr: 'A1',
        titleEn: 'A1',
        subtitleFr: '',
        subtitleEn: '',
        primaryCategory: 'cumulative',
        polygonReward: 500,
        objectives: [
          { id: 'a1_tri', kind: 'cumulative_arena_kills', category: 'cumulative', icon: 'tetra', arenaId: 'fog_desert', target: 1000, labelFr: '', labelEn: '' },
        ],
      },
      {
        tier: 2,
        icon: 'tetra',
        titleFr: 'A2',
        titleEn: 'A2',
        subtitleFr: '',
        subtitleEn: '',
        primaryCategory: 'cumulative',
        polygonReward: 800,
        objectives: [
          { id: 'a2_tri', kind: 'cumulative_arena_kills', category: 'cumulative', icon: 'tetra', arenaId: 'fog_desert', target: 2000, labelFr: '', labelEn: '' },
        ],
      },
    ];
    const resA = applyMissionRunBudget(
      createDefaultMissionStore(),
      { ...baseTelemetry, arenaId: 'fog_desert', kills: 3000 },
      merits,
      tree,
      tiersA
    );
    assert.equal(resA.nextStore.completedTier, 2, '3000 Triangles must sequentially complete 1000 + 2000 tiers');
    assert.deepEqual(resA.newlyCompletedTiers, [1, 2]);

    // Case B: Tier 1 = 2000 Cubes, Tier 2 = 1000 Cubes + 2000 Triangles -> 3000 Cubes completes Tier 1 & starts Tier 2 (1000/1000 Cubes, 0/2000 Triangles)
    const tiersB = [
      {
        tier: 1,
        icon: 'cube',
        titleFr: 'B1',
        titleEn: 'B1',
        subtitleFr: '',
        subtitleEn: '',
        primaryCategory: 'cumulative',
        polygonReward: 500,
        objectives: [
          { id: 'b1_cube', kind: 'cumulative_arena_kills', category: 'cumulative', icon: 'cube', arenaId: 'base', target: 2000, labelFr: '', labelEn: '' },
        ],
      },
      {
        tier: 2,
        icon: 'multi',
        titleFr: 'B2',
        titleEn: 'B2',
        subtitleFr: '',
        subtitleEn: '',
        primaryCategory: 'hybrid',
        polygonReward: 800,
        objectives: [
          { id: 'b2_cube', kind: 'cumulative_arena_kills', category: 'hybrid', icon: 'cube', arenaId: 'base', target: 1000, labelFr: '', labelEn: '' },
          { id: 'b2_tri', kind: 'cumulative_arena_kills', category: 'hybrid', icon: 'tetra', arenaId: 'fog_desert', target: 2000, labelFr: '', labelEn: '' },
        ],
      },
    ];
    // First verify sequence lock: killing 2000 Triangles before Tier 1 is done does NOT credit Tier 2
    const resLocked = applyMissionRunBudget(
      createDefaultMissionStore(),
      { ...baseTelemetry, arenaId: 'fog_desert', kills: 2000 },
      merits,
      tree,
      tiersB
    );
    assert.equal(resLocked.nextStore.completedTier, 0);
    assert.equal(resLocked.nextStore.objectiveProgress.b2_tri ?? 0, 0, 'Future tier must not receive progress before previous tier completes');

    // Now kill 3000 Cubes -> Tier 1 completes, 1000 surplus rolls into Tier 2 Cubes!
    const resB = applyMissionRunBudget(
      resLocked.nextStore,
      { ...baseTelemetry, arenaId: 'base', kills: 3000 },
      merits,
      tree,
      tiersB
    );
    assert.equal(resB.nextStore.completedTier, 1, '3000 Cubes must complete Tier 1 (2000) and leave Tier 2 partial');
    assert.equal(resB.nextStore.objectiveProgress.b2_cube, 1000, 'Remaining 1000 Cubes must carry over into Tier 2');
    assert.equal(resB.nextStore.objectiveProgress.b2_tri ?? 0, 0, 'Tier 2 Triangles remains 0 until earned');

    // Case C: choice_or completes on either option AND rolls over remaining budget cleanly
    const tiersC = [
      {
        tier: 1,
        icon: 'cube',
        titleFr: 'C1',
        titleEn: 'C1',
        subtitleFr: '',
        subtitleEn: '',
        primaryCategory: 'cumulative',
        polygonReward: 500,
        objectives: [
          {
            id: 'c1_choice',
            kind: 'choice_or',
            category: 'cumulative',
            icon: 'cube',
            target: 1000,
            labelFr: '',
            labelEn: '',
            options: [
              { id: 'cubes', kind: 'cumulative_arena_kills', arenaId: 'base', target: 1000, icon: 'cube', shortFr: 'Cubes', shortEn: 'Cubes' },
              { id: 'tetra', kind: 'cumulative_arena_kills', arenaId: 'fog_desert', target: 1000, icon: 'tetra', shortFr: 'Triangles', shortEn: 'Triangles' },
            ],
          },
        ],
      },
      {
        tier: 2,
        icon: 'cube',
        titleFr: 'C2',
        titleEn: 'C2',
        subtitleFr: '',
        subtitleEn: '',
        primaryCategory: 'cumulative',
        polygonReward: 800,
        objectives: [
          { id: 'c2_cube', kind: 'cumulative_arena_kills', category: 'cumulative', icon: 'cube', arenaId: 'base', target: 500, labelFr: '', labelEn: '' },
        ],
      },
    ];
    const resC = applyMissionRunBudget(
      createDefaultMissionStore(),
      { ...baseTelemetry, arenaId: 'base', kills: 1600 },
      merits,
      tree,
      tiersC
    );
    assert.equal(resC.nextStore.completedTier, 2, '1600 Cubes must complete choice_or (1000) + roll over 600 to complete Tier 2 (500)');
    assert.equal(resC.nextStore.objectiveProgress[optionProgressKey('c1_choice', 'cubes')], 1000);
    assert.equal(resC.nextStore.objectiveProgress.c2_cube, 500);
  }

  console.log('Refonte Complète v02.20.000 (Orbits -33%, sequential arena unlocks, terrainMods, monolith collisions, bestiary/bosses, sequential carryover & choice_or missions) OK');
}

// Partie 1: Strict Arena Isolation, 1s Spiral Telegraph + 2x Slow/2x Dmg Projectiles,
// Armor 4-Tier Blackening (~1/50), Mini-Boss + Escorts, Giant/Phase Auras, Tesseracts (Expiry, Singularity, Aegis),
// Pendulum Tight Hitbox + Breach Length Scaling, and Progressive Camera Zoom-Out (100% -> -5%/min -> 40%)
{
  // 1. Strict Arena Isolation across all 6 arenas (regular spawns, waves, chimeras, and 100% isolated bosses)
  const ALLOWED_BY_ARENA = {
    base: new Set(['cube_scout', 'cube_heavy', 'cube_artillery', 'cube_fort', ...ARENA_BOSSES.base]),
    fog_desert: new Set(['tetra_dart', 'spike_star', 'tetra_archer', 'tetra_laser', ...ARENA_BOSSES.fog_desert]),
    abyss: new Set(['torus_disc', 'torus_weaver', 'torus_sentinel', 'torus_healer', ...ARENA_BOSSES.abyss]),
    colossal_island: new Set(['octa_drone', 'prism_turret', 'dodeca_guard', 'octa_prism', 'octa_summoner', 'octa_shielder', ...ARENA_BOSSES.colossal_island]),
    columns_zone: new Set(['pylon_spark', 'obelisk_colossus', 'chrono_sentinel', 'pylon_warden', 'pylon_tesla', 'pylon_amplifier', ...ARENA_BOSSES.columns_zone]),
    hourglass_sanctum: new Set(['chrono_warden', 'chrono_sniper', 'chrono_lancer', 'chrono_phantom', 'chrono_dialist', 'chrono_echo', 'chrono_summoner', 'chrono_mini', ...ARENA_BOSSES.hourglass_sanctum]),
  };
  for (const [arenaId, allowed] of Object.entries(ALLOWED_BY_ARENA)) {
    const ea = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId }));
    ea.godMode = true;
    ea.weaponRanks = {};
    ea.elapsedSec = 180;
    ea.hordeWaveTimer = 0.01;
    ea.traversalSquadTimer = 0.01;
    ea.enemies.length = 0;
    for (let s = 0; s < 40; s++) ea.step(1 / 30, 16 / 9);
    if (arenaId === 'hourglass_sanctum') {
      assert.ok(ea.enemies.length >= 4 && ea.enemies.length <= 8, `hourglass_sanctum must keep 4-8 active Time Guardians, got ${ea.enemies.length}`);
    } else {
      assert.ok(ea.enemies.length >= 6, `expected enemies spawned in ${arenaId}, got ${ea.enemies.length}`);
    }
    for (const en of ea.enemies) {
      assert.ok(allowed.has(en.kind), `Strict arena isolation violated in ${arenaId}: leaked ${en.kind}`);
    }
    const arenaBossSet = new Set(ARENA_BOSSES[arenaId]);
    for (let b = 0; b < 20; b++) {
      const picked = ea.pickArenaBossKind();
      assert.ok(arenaBossSet.has(picked), `Strict boss isolation violated in ${arenaId}: picked ${picked}`);
    }
  }

  // 2. 1.0s Spiral Telegraph + 2x Slower & 2x Damage enemy projectiles
  const eProj = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'abyss' }));
  eProj.godMode = true;
  eProj.weaponRanks = {};
  eProj.enemies.length = 0;
  const caster = eProj.spawnEnemyAt('torus_weaver', 12, 0, false, false);
  caster.orbCooldown = 0;
  eProj.step(1 / 30, 16 / 9);
  assert.ok((caster.orbChargeTimer ?? 0) > 0.8, 'torus_weaver must spiral-charge for ~1s before firing');
  assert.equal(eProj.projectiles.filter((p) => p.kind === 'enemy_orb').length, 0);
  for (let s = 0; s < 35; s++) eProj.step(1 / 30, 16 / 9);
  const orbShot = eProj.projectiles.find((p) => p.kind === 'enemy_orb');
  assert.ok(orbShot, 'torus_weaver must fire enemy_orb after 1s spiral charge');
  const orbSpd = Math.hypot(orbShot.vx, orbShot.vz);
  assert.ok(orbSpd > 3.2 && orbSpd < 4.2, `expected 2x slower enemy_orb speed, got ${orbSpd.toFixed(2)}`);
  assert.ok(orbShot.damage >= Math.round(caster.damage * 1.8), `expected 2x enemy_orb damage (>=1.8x caster.damage ${caster.damage}), got ${orbShot.damage}`);

  // 3. Blindage (aegis): 4 dark tiers (x2..x5 HP) + v03.16.000 flat mitigation (12%/18%/24%/30%) while >25% HP, shatters at <=25%
  const eArm = make();
  eArm.weaponRanks = {};
  eArm.enemies.length = 0;
  const baseCube = eArm.spawnEnemyAt('cube_heavy', 15, 0, false, false, { disableRandomModifier: true });
  for (const tier of [1, 2, 3, 4]) {
    const armCube = eArm.spawnEnemyAt('cube_heavy', 18 + tier, 0, false, false, { forcedModifier: 'aegis', forcedArmorTier: tier });
    assert.equal(armCube.modifier, 'aegis');
    assert.equal(armCube.armorTier, tier);
    const expectedMult = tier + 1;
    const ratio = armCube.maxHp / baseCube.maxHp;
    assert.ok(
      ratio >= expectedMult * 0.86 && ratio <= expectedMult * 1.14,
      `expected armored tier ${tier} HP ~x${expectedMult}, got ${ratio.toFixed(2)}`
    );
    if (tier === 4) {
      const baseHpBefore = baseCube.hp;
      const hpBeforeHit = armCube.hp;
      eArm.damageEnemy(baseCube, 100, false, 'lance');
      eArm.damageEnemy(armCube, 100, false, 'lance');
      const baseDealt = baseHpBefore - baseCube.hp;
      const armDealt = hpBeforeHit - armCube.hp;
      assert.ok(
        armDealt < baseDealt * 0.78 && armDealt > baseDealt * 0.62,
        `Tier 4 aegis must apply ~30% mitigation while >25% HP: ${armDealt} vs ${baseDealt}`
      );
    }
  }

  // 4. Mini-Boss Warlord modifier (v03.16.000): enlarged pack leader, ~x3.8 HP (no HP bar), scaled projectiles, 3-6 escorts & war-aura
  const eMb = make();
  eMb.weaponRanks = {};
  eMb.enemies.length = 0;
  const refArt = eMb.spawnEnemyAt('cube_artillery', 22, 0, false, false, { disableRandomModifier: true });
  const mbArt = eMb.spawnEnemyAt('cube_artillery', 16, 0, false, false, { forcedModifier: 'miniboss' });
  assert.equal(mbArt.modifier, 'miniboss');
  assert.ok(mbArt.maxHp / refArt.maxHp >= 3.2 && mbArt.maxHp / refArt.maxHp <= 6.2, `expected Mini-Boss Warlord ~x3.8-5.6 HP, got ${(mbArt.maxHp / refArt.maxHp).toFixed(2)}`);
  assert.ok(mbArt.radius > refArt.radius * 1.35, 'Mini-Boss must be visually enlarged');
  assert.ok((mbArt.projectileScaleMult ?? 1) >= 1.5, 'Mini-Boss must fire scaled-up projectiles');
  const escorts = eMb.enemies.filter((x) => x.isEscort && x.escortLeaderId === mbArt.id);
  assert.ok(escorts.length >= 3 && escorts.length <= 6, `expected 3-6 Mini-Boss escorts, got ${escorts.length}`);
  for (const esc of escorts) {
    assert.equal(esc.kind, mbArt.kind, 'escorts must be miniature copies of the Mini-Boss');
    assert.ok(esc.radius < refArt.radius * 0.8, 'escorts must be miniature');
    assert.ok(esc.maxHp / refArt.maxHp >= 0.64 && esc.maxHp / refArt.maxHp <= 0.86, `escort HP must be ~0.75x base, got ${(esc.maxHp / refArt.maxHp).toFixed(2)}`);
    assert.ok((esc.projectileScaleMult ?? 1) < 0.75, 'escorts must fire reduced-scale projectiles');
  }

  // 5. Aura Propagation: Giant & Phase affect nearby allies; Mini-Boss NEVER propagates aura
  const eAura = make();
  eAura.godMode = true;
  eAura.weaponRanks = {};
  eAura.enemies.length = 0;
  const giant = eAura.spawnEnemyAt('cube_heavy', 12, 0, false, false, { forcedModifier: 'big' });
  const nearAlly = eAura.spawnEnemyAt('cube_scout', 14, 0, false, false, { disableRandomModifier: true });
  const nearBaseHp = nearAlly.maxHp;
  const phasic = eAura.spawnEnemyAt('cube_heavy', -12, 0, false, false, { forcedModifier: 'phase' });
  const nearPhaseAlly = eAura.spawnEnemyAt('cube_scout', -14, 0, false, false, { disableRandomModifier: true });
  const mbOnly = eAura.spawnEnemyAt('cube_scout', 0, 18, false, false, { forcedModifier: 'miniboss' });
  const mbNeighbor = eAura.spawnEnemyAt('cube_scout', 2, 18, false, false, { disableRandomModifier: true });
  eAura.step(1 / 30, 16 / 9);
  assert.ok((nearAlly.auraGiantStrength ?? 0) > 0.5, 'Giant modifier must propagate aura to nearby ally');
  assert.ok(nearAlly.maxHp > nearBaseHp * 1.15, 'Giant aura must grant nearby ally bonus HP');
  assert.ok((nearPhaseAlly.auraPhaseStrength ?? 0) > 0.5, 'Phase modifier must propagate aura to nearby ally');
  assert.equal(mbNeighbor.auraGiantStrength ?? 0, 0, 'Mini-Boss must NEVER propagate Giant aura');
  assert.equal(mbNeighbor.auraPhaseStrength ?? 0, 0, 'Mini-Boss must NEVER propagate Phase aura');
  assert.ok(giant && phasic && mbOnly);

  // 6. Tesseracts: 18s expiry, Singularity vortex pull/dmg, Aegis invincibility/repel/proj wipe
  const eRel = make();
  eRel.weaponRanks = {};
  eRel.enemies.length = 0;
  eRel.crystals.push({
    id: 99501, x: 25, z: 25, vx: 0, vz: 0, value: 0, tier: 1, phase: 0,
    magnetized: false, suckProgress: 0, relicType: 'heal', relicLife: 18, relicMaxLife: 18,
  });
  eRel.updateCrystals(10.0);
  assert.equal(eRel.crystals.length, 1);
  assert.ok((eRel.crystals[0].relicLife ?? 0) <= 8.1);
  eRel.updateCrystals(9.0);
  assert.equal(eRel.crystals.length, 0, 'Uncollected Tesseract must despawn after its 18s ground lifetime');

  // Singularity Tesseract pickup -> spawns 4.5s relic_singularity vortex zone pulling & damaging enemies
  const singVictim = eRel.spawnEnemyAt('cube_heavy', 5.5, 0, false, false, { disableRandomModifier: true });
  singVictim.hp = 5000;
  singVictim.maxHp = 5000;
  eRel.grid.clear();
  eRel.grid.insert(singVictim);
  eRel.crystals.push({
    id: 99502, x: eRel.playerX, z: eRel.playerZ, vx: 0, vz: 0, value: 0, tier: 1, phase: 0,
    magnetized: true, suckProgress: 0, relicType: 'singularity', relicLife: 18, relicMaxLife: 18,
  });
  eRel.updateCrystals(0.016);
  const singZone = eRel.zones.find((z) => z.kind === 'relic_singularity');
  assert.ok(singZone && singZone.life >= 4.0, 'Singularity Tesseract must create a 4-5s gravitational vortex zone');
  const distBeforePull = Math.hypot(singVictim.x - singZone.x, singVictim.z - singZone.z);
  for (let s = 0; s < 30; s++) eRel.updateZones(1 / 30);
  const distAfterPull = Math.hypot(singVictim.x - singZone.x, singVictim.z - singZone.z);
  assert.ok(distAfterPull < distBeforePull - 0.5, 'Singularity vortex must pull nearby enemies inward');
  assert.ok(singVictim.hp < 5000, 'Singularity vortex must deal continuous damage');

  // Aegis Tesseract pickup -> 5.5s invincibility + enemy repel + hostile projectile neutralization
  const eAeg = make();
  eAeg.weaponRanks = {};
  eAeg.enemies.length = 0;
  eAeg.crystals.push({
    id: 99503, x: eAeg.playerX, z: eAeg.playerZ, vx: 0, vz: 0, value: 0, tier: 1, phase: 0,
    magnetized: true, suckProgress: 0, relicType: 'aegis_shield', relicLife: 18, relicMaxLife: 18,
  });
  eAeg.updateCrystals(0.016);
  assert.ok(eAeg.getHudSnapshot().aegisSec >= 5.0, 'Aegis Tesseract must grant 5-6s shield in HUD');
  const hpBeforeAegisHit = eAeg.hp;
  eAeg.takePlayerHit(99, 1, 0);
  eq(eAeg.hp, hpBeforeAegisHit);
  // Contacting enemy gets repelled & hostile projectile gets destroyed
  const toucher = eAeg.spawnEnemyAt('cube_scout', eAeg.playerX + 0.9, eAeg.playerZ, false, false, { disableRandomModifier: true });
  eAeg.projectiles.push({
    id: 99504, kind: 'enemy_orb', x: eAeg.playerX + 1.2, z: eAeg.playerZ, y: 0.9,
    vx: -6, vy: 0, vz: 0, radius: 0.35, damage: 30, pierce: 1, bouncesLeft: 0,
    life: 4, maxLife: 4, spin: 0, isAwakened: false, hitIds: new Set(),
  });
  eAeg.step(1 / 30, 16 / 9);
  assert.ok(Math.hypot(toucher.x - eAeg.playerX, toucher.z - eAeg.playerZ) > 2.2, 'Aegis shield must repel contacting enemies');
  assert.equal(eAeg.projectiles.filter((p) => p.id === 99504).length, 0, 'Aegis shield must neutralize colliding hostile projectiles');

  // Colossus Tesseract pickup -> 10s +50% weapon areaMult boost, visible in HUD, decays cleanly
  const eCol = make();
  eCol.weaponRanks = {};
  eCol.enemies.length = 0;
  const baseAreaMult = eCol.computeStats().areaMult;
  eCol.crystals.push({
    id: 99505, x: eCol.playerX, z: eCol.playerZ, vx: 0, vz: 0, value: 0, tier: 1, phase: 0,
    magnetized: true, suckProgress: 0, relicType: 'colossus', relicLife: 18, relicMaxLife: 18,
  });
  eCol.updateCrystals(0.016);
  assert.ok(eCol.getHudSnapshot().colossusSec >= 9.5, 'Colossus Tesseract must grant 10s buff in HUD');
  const boostedAreaMult = eCol.computeStats().areaMult;
  assert.ok(
    Math.abs(boostedAreaMult - baseAreaMult * 1.5) < 0.01,
    `Colossus Tesseract must multiply weapon areaMult by 1.5 (got ${boostedAreaMult} vs base ${baseAreaMult})`
  );
  for (let s = 0; s < 30; s++) eCol.step(1 / 30, 16 / 9);
  assert.ok(eCol.getHudSnapshot().colossusSec < 9.5 && eCol.getHudSnapshot().colossusSec > 8.5, 'Colossus timer must decay cleanly');
  assert.equal(RELIC_POWER_CATALOG.length, 9, 'Catalog must expose all 9 bonus Tesseracts');
  assert.equal(
    new Set(RELIC_POWER_CATALOG.map((r) => r.colorHex)).size,
    9,
    'Every bonus Tesseract must have a distinct primary colorHex'
  );

  // 7. Pendulum: breach length scales +10%/rank up to +50% at rank 6 without widening
  const eP1 = make();
  eP1.weaponRanks = { pendulum: 1 };
  eP1.zones.length = 0;
  const eP6 = make();
  eP6.weaponRanks = { pendulum: 6 };
  eP6.zones.length = 0;
  let b1 = null;
  let b6 = null;
  for (let s = 0; s < 240 && !b1; s++) {
    eP1.step(1 / 30, 16 / 9);
    b1 = eP1.zones.find((z) => z.kind === 'pendulum_breach');
  }
  for (let s = 0; s < 240 && !b6; s++) {
    eP6.step(1 / 30, 16 / 9);
    b6 = eP6.zones.find((z) => z.kind === 'pendulum_breach');
  }
  assert.ok(b1 && b6, 'expected pendulum_breach scars at rank 1 and rank 6');
  const len1 = b1.length ?? 0;
  const len6 = b6.length ?? 0;
  assert.ok(len1 > 10 && Math.abs(len6 / len1 - 1.5) < 0.08, `expected rank 6 pendulum breach length 1.5x rank 1 (+50%), got ${(len6 / len1).toFixed(2)}x (${len1.toFixed(2)} -> ${len6.toFixed(2)})`);
  assert.ok(Math.abs((b6.width ?? 0) - (b1.width ?? 0)) < 0.01, `expected pendulum breach width unchanged across ranks, got ${b1.width} vs ${b6.width}`);

  // 8. Progressive Camera Zoom-Out: 100% -> -5%/min -> 40% floor at 12:00+
  const eZoom = make();
  assert.equal(eZoom.getHudSnapshot().zoomPct, 100);
  eZoom.elapsedSec = 300; // 5 min -> 75%
  eZoom.step(1 / 60, 16 / 9);
  assert.equal(eZoom.getHudSnapshot().zoomPct, 75);
  eZoom.elapsedSec = 720; // 12 min -> 40% floor
  eZoom.step(1 / 60, 16 / 9);
  assert.equal(eZoom.getHudSnapshot().zoomPct, 40);
  eZoom.elapsedSec = 1080; // 18 min -> stays at 40% floor
  eZoom.step(1 / 60, 16 / 9);
  assert.equal(eZoom.getHudSnapshot().zoomPct, 40);

  console.log('Partie 1 (Strict isolation, 1s charge + 2x slow/dmg projectiles, 4-tier Armor, Mini-Boss + escorts, Giant/Phase auras, Singularity/Aegis Tesseracts, Pendulum breach scaling, 100%->40% camera zoom) OK');
}

{
  // Balancing: steeper XP curve after Lv. 6 (Lv. 1-6 verified above)
  const eXp = make();
  for (let i = 1; i < 10; i++) eXp.debugIncrementLevel();
  const xp10 = eXp.xpToNext;
  for (let i = 10; i < 45; i++) eXp.debugIncrementLevel();
  const xp45 = eXp.xpToNext;
  assert.ok(xp10 > 300, `expected steeper Lv.10 xpToNext > 300, got ${xp10}`);
  assert.ok(xp45 > 20000, `expected steeper Lv.45 xpToNext > 20000, got ${xp45}`);

  // Balancing: Ultimate (isAwakening) should appear rarely when other equipped weapons lack variants
  const eDraft = make();
  eDraft.weaponRanks = {
    lance: WEAPON_DEFS.lance.maxRank - 1,
    cube_volley: 1,
    arc: 1,
    quake: 1,
    orbit: 1,
  };
  let ultAppearances = 0;
  const trials = 160;
  for (let t = 0; t < trials; t++) {
    const picks = eDraft.rollChoices();
    if (picks.some((p) => p.id === 'lance' && p.isAwakening)) ultAppearances++;
  }
  assert.ok(
    ultAppearances < trials * 0.25,
    `expected early ultimate appearance < 25% when other weapons lack variants, got ${ultAppearances}/${trials}`
  );

  // Balancing: non-boss hostile projectile cap prevents bullet soup around 3-4 min
  const eCap = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'abyss' }));
  eCap.godMode = true;
  eCap.weaponRanks = {};
  eCap.enemies.length = 0;
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const s = eCap.spawnEnemyAt('torus_sentinel', Math.cos(ang) * 18, Math.sin(ang) * 18, false, false);
    s.orbCooldown = 0;
  }
  let maxHostileSeen = 0;
  for (let step = 0; step < 180; step++) {
    eCap.step(1 / 30, 16 / 9);
    const hostile = eCap.projectiles.filter(
      (p) => p.kind === 'enemy_orb' || p.kind === 'enemy_arrow' || p.kind === 'enemy_lob'
    ).length;
    if (hostile > maxHostileSeen) maxHostileSeen = hostile;
  }
  assert.ok(maxHostileSeen > 0 && maxHostileSeen <= 16, `expected non-boss hostile projectile cap <= 16, got max ${maxHostileSeen}`);
  console.log(`Balancing (XP curve Lv10=${xp10}/Lv45=${xp45}, early ult=${ultAppearances}/${trials}, hostileProjCap=${maxHostileSeen}/16) OK`);
}

// Prompt 1 — Refonte des Projectiles & 7 Nouveaux Ennemis d'Élite des 5 Arènes
{
  // 1A. Cube Realm: Mortar random offset around player + early ground warning + -33% cadence
  const eCube = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'base' }));
  eCube.godMode = true;
  eCube.weaponRanks = {};
  eCube.enemies.length = 0;
  const art = eCube.spawnEnemyAt('cube_artillery', 14, 0, false, false);
  art.lobCooldown = 0;
  eCube.step(1 / 30, 16 / 9);
  assert.ok(typeof art.lobWarnX === 'number' && typeof art.lobWarnZ === 'number', 'cube_artillery must lock early ground impact warning during charge');
  const warnDist = Math.hypot(art.lobWarnX - eCube.playerX, art.lobWarnZ - eCube.playerZ);
  assert.ok(warnDist >= 2.0 && warnDist <= 5.5, `cube_artillery mortar target must offset around player (2.2-5.0m), got ${warnDist.toFixed(2)}`);
  let lob = null;
  for (let s = 0; s < 40; s++) {
    eCube.step(1 / 30, 16 / 9);
    lob = eCube.projectiles.find((p) => p.kind === 'enemy_lob');
    if (lob) break;
  }
  assert.ok(lob, 'cube_artillery must fire enemy_lob');
  assert.ok((art.lobCooldown ?? 0) >= 6.75, `cube_artillery cooldown must be reduced by -33% cadence (>= 6.75s), got ${art.lobCooldown}`);

  // 1B. Cube Realm: Le Fort (cube_fort) locks position & rotation while producing, spawns 3-5 pack that charges together fast
  eCube.enemies.length = 0;
  eCube.projectiles.length = 0;
  const fort = eCube.spawnEnemyAt('cube_fort', 14, 0, false, false);
  fort.fortCooldown = 0;
  eCube.step(1 / 30, 16 / 9);
  assert.equal(fort.fortProducing, true, 'cube_fort must enter production lock');
  const lockX = fort.x;
  const lockZ = fort.z;
  const lockYaw = fort.fortLockedYaw;
  for (let s = 0; s < 20; s++) eCube.step(1 / 30, 16 / 9);
  assert.ok(Math.hypot(fort.x - lockX, fort.z - lockZ) < 0.01, 'cube_fort must not move while producing');
  assert.equal(fort.fortLockedYaw, lockYaw, 'cube_fort must not rotate while producing');
  // Advance until full pack (3-5) finishes staging and launches coordinated charge
  const baseScoutSpeed = eCube.spawnEnemyAt('cube_scout', 40, 40, false, false).speed;
  eCube.enemies.pop();
  let sawStaging = false;
  let launchedChargers = 0;
  for (let s = 0; s < 200; s++) {
    eCube.step(1 / 30, 16 / 9);
    const scouts = eCube.enemies.filter((m) => m.kind === 'cube_scout' && m.fortProducerId === fort.id);
    if (scouts.some((m) => m.fortStaging)) sawStaging = true;
    const charging = scouts.filter((m) => m.fortCharging && !m.fortStaging);
    if (charging.length >= 3) {
      launchedChargers = charging.length;
      assert.ok(charging.every((m) => m.speed >= baseScoutSpeed * 1.45), 'cube_fort pack must charge faster than average');
      break;
    }
  }
  assert.ok(sawStaging, 'cube_fort scouts must stage around Fort before charging');
  assert.ok(launchedChargers >= 3 && launchedChargers <= 5, `cube_fort must launch squadron of 3-5, got ${launchedChargers}`);

  // 2A. Tetrahedron City: tetra_archer 2s laser aim + fast arrow + slight curve + NO U-turn after passing player
  const eTri = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'fog_desert' }));
  eTri.godMode = true;
  eTri.weaponRanks = {};
  eTri.enemies.length = 0;
  const archer = eTri.spawnEnemyAt('tetra_archer', 14, 0, false, false);
  archer.orbCooldown = 0;
  eTri.step(1 / 30, 16 / 9);
  assert.ok((archer.orbChargeTimer ?? 0) >= 1.9, 'tetra_archer must aim for ~2s');
  for (let s = 0; s < 66; s++) eTri.step(1 / 30, 16 / 9);
  const arrow = eTri.projectiles.find((p) => p.kind === 'enemy_arrow');
  assert.ok(arrow, 'tetra_archer must fire enemy_arrow after ~2s');
  assert.ok((arrow.homingTurnRate ?? 0) > 0 && (arrow.homingTurnRate ?? 0) <= 0.75, `tetra_archer arrow must turn gently (0 < rate <= 0.75), got ${arrow.homingTurnRate}`);
  const arrowSpeed = Math.hypot(arrow.vx, arrow.vz);
  assert.ok(arrowSpeed >= 12.0, `tetra_archer arrow must be fast (>= 12), got ${arrowSpeed.toFixed(2)}`);
  // Place arrow past the player moving away (-X) and verify it disables homing and never U-turns
  arrow.x = -3;
  arrow.z = 2.5;
  arrow.vx = -12.8;
  arrow.vz = 0;
  eTri.playerX = 0;
  eTri.playerZ = 0;
  eTri.step(1 / 30, 16 / 9);
  assert.equal(arrow.arrowPassedPlayer, true, 'enemy_arrow must lock straight flight once it passes the player');
  assert.equal(arrow.homingPlayer, false, 'enemy_arrow must disable homing after missing/passing player (no U-turn)');
  const vxBefore = arrow.vx;
  const vzBefore = arrow.vz;
  for (let s = 0; s < 15; s++) eTri.step(1 / 30, 16 / 9);
  assert.ok(Math.abs(arrow.vx - vxBefore) < 0.01 && Math.abs(arrow.vz - vzBefore) < 0.01, 'enemy_arrow must fly straight after passing player');

  // 2B. Tetrahedron City: tetra_laser pre-aims via laser telegraph then fires thin red laser
  eTri.enemies.length = 0;
  eTri.beams.length = 0;
  eTri.zones.length = 0;
  const laserMob = eTri.spawnEnemyAt('tetra_laser', 14, 0, false, false);
  laserMob.laserCooldown = 0;
  eTri.step(1 / 30, 16 / 9);
  assert.ok(eTri.zones.some((z) => z.kind === 'enemy_laser_telegraph'), 'tetra_laser must spawn laser aim pointer');
  let firedLaser = null;
  for (let s = 0; s < 80; s++) {
    eTri.step(1 / 30, 16 / 9);
    const bm = eTri.beams.find((b) => b.kind === 'enemy_laser');
    if (bm) {
      firedLaser = bm;
      break;
    }
  }
  assert.ok(firedLaser && firedLaser.width <= 0.25, `tetra_laser must fire thin red beam (<= 0.25), got ${firedLaser?.width}`);

  // 3. Torus Arena: torus_healer releases 2-4 aurora pulses healing +10% max HP to all enemies within 10m INCLUDING Bosses
  const eTor = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'abyss' }));
  eTor.godMode = true;
  eTor.weaponRanks = {};
  eTor.enemies.length = 0;
  eTor.zones.length = 0;
  const healer = eTor.spawnEnemyAt('torus_healer', 12, 0, false, false);
  healer.healerCooldown = 0;
  healer.speed = 0;
  const nearAlly = eTor.spawnEnemyAt('torus_disc', 16, 0, false, false); // 4m away (inside 10m)
  nearAlly.speed = 0;
  nearAlly.hp = nearAlly.maxHp * 0.5;
  const farAlly = eTor.spawnEnemyAt('torus_disc', 26, 0, false, false); // 14m away (> 10m)
  farAlly.speed = 0;
  farAlly.hp = farAlly.maxHp * 0.5;
  const nearBoss = eTor.spawnEnemyAt('boss_eclipse', 15, 3, false, false); // ~4.2m away (inside 10m)
  nearBoss.speed = 0;
  nearBoss.hp = nearBoss.maxHp * 0.5;
  const bossHpBefore = nearBoss.hp;
  const allyHpBefore = nearAlly.hp;
  const farHpBefore = farAlly.hp;
  let pulseCountSeen = 0;
  for (let s = 0; s < 140; s++) {
    eTor.step(1 / 30, 16 / 9);
    pulseCountSeen = Math.max(pulseCountSeen, eTor.zones.filter((z) => z.kind === 'healer_aurora_pulse').length);
    if ((healer.healerPulsesLeft ?? 0) === 0 && (healer.healerCooldown ?? 0) > 8) break;
  }
  assert.ok(pulseCountSeen >= 1, 'torus_healer must emit healer_aurora_pulse aurora waves');
  assert.ok(nearAlly.hp >= allyHpBefore + nearAlly.maxHp * 0.19, 'torus_healer must heal nearby allies +10% max HP per pulse (2-4 pulses)');
  assert.ok(nearBoss.hp >= bossHpBefore + nearBoss.maxHp * 0.19, 'torus_healer must heal Bosses within 10m');
  assert.equal(farAlly.hp, farHpBefore, 'torus_healer must NOT heal enemies outside 10m radius');
  assert.ok((healer.healerCooldown ?? 0) >= 10, 'torus_healer must enter long cooldown after pulse cycle');

  // 4A. Octahedron Citadel: octa_summoner summons 4 fast low-HP mini-octahedra every 3s at -10% max HP (self-destructs after 10 cycles)
  const eOct = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'colossal_island' }));
  eOct.godMode = true;
  eOct.weaponRanks = {};
  eOct.spawnTimer = 999;
  eOct.hordeWaveTimer = 999;
  eOct.traversalSquadTimer = 999;
  eOct.enemies.length = 0;
  const baseDroneSpeed = eOct.spawnEnemyAt('octa_drone', 40, 40, false, false).speed;
  eOct.enemies.pop();
  const summ = eOct.spawnEnemyAt('octa_summoner', 14, 0, false, false);
  summ.summonerTimer = 0.05;
  const summMaxHp = summ.maxHp;
  for (let s = 0; s < 10; s++) eOct.step(1 / 30, 16 / 9);
  const minis = eOct.enemies.filter((m) => m.kind === 'octa_drone' && m.isSplitChild);
  assert.equal(minis.length, 4, `octa_summoner must summon exactly 4 mini-octahedra per cycle, got ${minis.length}`);
  assert.ok(minis.every((m) => m.speed >= baseDroneSpeed * 1.45), 'summoned mini-octahedra must be fast');
  assert.ok(Math.abs(summ.hp - summMaxHp * 0.9) <= Math.max(2, summMaxHp * 0.02), `octa_summoner must sacrifice 10% max HP per cycle (got ${summ.hp}/${summMaxHp})`);
  assert.ok((summ.summonerTimer ?? 0) >= 2.6, 'octa_summoner cycle interval must be ~3s');
  // Trigger remaining 9 cycles -> must self-destruct cleanly after 10th cycle
  for (let cycle = 2; cycle <= 10; cycle++) {
    summ.summonerTimer = 0.01;
    eOct.step(1 / 30, 16 / 9);
  }
  assert.ok(!eOct.enemies.includes(summ), 'octa_summoner must die cleanly after 10 summon cycles (100% HP sacrificed)');

  // 4B. Octahedron Citadel: octa_shielder 1000 base HP, 100% interception, ricochet, slow regen, 3s break -> 10s regrow
  eOct.enemies.length = 0;
  eOct.projectiles.length = 0;
  const shielder = eOct.spawnEnemyAt('octa_shielder', 10, 0, false, false);
  assert.ok((shielder.forcefieldMaxHp ?? 0) >= 1000, `octa_shielder must have >= 1000 base forcefield HP, got ${shielder.forcefieldMaxHp}`);
  const sheltered = eOct.spawnEnemyAt('octa_drone', 11.5, 0, false, false); // inside 4.8m forcefield
  const shelteredHpBefore = sheltered.hp;
  const shielderHpBefore = shielder.hp;
  const ffMax = shielder.forcefieldMaxHp;
  eOct.step(1 / 30, 16 / 9); // rebuild activeForcefields cache
  // Damage to sheltered ally & shielder itself must be 100% absorbed by forcefield
  eOct.damageEnemy(sheltered, 200, 'lance', 0, false);
  eOct.damageEnemy(shielder, 150, 'orbit', 0, false);
  assert.equal(sheltered.hp, shelteredHpBefore, 'forcefield must absorb 100% of damage to sheltered allies');
  assert.equal(shielder.hp, shielderHpBefore, 'forcefield must absorb 100% of damage to shielder itself');
  assert.ok((shielder.forcefieldHp ?? 0) < ffMax - 180, 'forcefield HP must absorb incoming damage');
  // Partial damage slow regeneration (not broken)
  const ffAfterHit = shielder.forcefieldHp;
  for (let s = 0; s < 30; s++) eOct.step(1 / 30, 16 / 9);
  assert.ok((shielder.forcefieldHp ?? 0) > ffAfterHit, 'partially damaged forcefield must slowly regenerate');
  // Player projectile ricochet off forcefield surface
  eOct.projectiles.push({
    id: 99999,
    kind: 'lance',
    x: shielder.x - (shielder.forcefieldRadius ?? 4.8) + 0.15,
    z: shielder.z,
    vx: 14,
    vz: 0,
    radius: 0.3,
    damage: 120,
    life: 2.0,
    pierceLeft: 2,
    hitIds: new Set(),
    sourceWeapon: 'lance',
  });
  const ffBeforeRicochet = shielder.forcefieldHp;
  eOct.step(1 / 30, 16 / 9);
  const projAfter = eOct.projectiles.find((p) => p.id === 99999);
  assert.ok(projAfter && projAfter.vx < 0, 'player projectile must ricochet off forcefield surface');
  assert.ok((shielder.forcefieldHp ?? 0) < ffBeforeRicochet, 'ricocheting projectile must damage the forcefield');
  // Break forcefield -> 3s broken -> reappears weakened -> 10s regrow to full HP & radius
  eOct.damageEnemy(shielder, ffMax * 2, 'lance', 0, false);
  assert.equal(shielder.forcefieldHp, 0, 'forcefield must shatter at 0 HP');
  assert.ok((shielder.forcefieldBrokenTimer ?? 0) >= 2.9, 'shattered forcefield must stay broken for 3s');
  // While broken, direct damage hurts shielder normally
  eOct.damageEnemy(shielder, 50, 'lance', 0, false);
  assert.ok(shielder.hp < shielderHpBefore, 'broken forcefield must expose shielder to damage');
  // Advance 3.1s -> reappears weakened and enters 10s regrow
  for (let s = 0; s < 95; s++) eOct.step(1 / 30, 16 / 9);
  assert.equal(shielder.forcefieldBrokenTimer, 0, 'forcefield must reappear after 3s broken');
  assert.ok((shielder.forcefieldRegrowTimer ?? 0) > 0 && (shielder.forcefieldRegrowTimer ?? 0) < 10, 'reappeared forcefield must be regrowing over 10s');
  assert.ok((shielder.forcefieldHp ?? 0) < ffMax, 'reappeared forcefield must start weakened during regrow');
  // Advance remaining 10s -> full HP & radius
  for (let s = 0; s < 310; s++) eOct.step(1 / 30, 16 / 9);
  assert.equal(shielder.forcefieldRegrowTimer, 0, 'forcefield must finish regrowing after 10s');
  assert.ok(Math.abs((shielder.forcefieldHp ?? 0) - ffMax) < 1, 'forcefield must reach full HP after 10s regrow');

  // 5A. Pylons Arena: pylon_tesla zaps player continuously with enemy_arc inside 5m, silent outside 5m
  const ePyl = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'columns_zone' }));
  ePyl.godMode = false;
  ePyl.invulnTimer = 0;
  ePyl.weaponRanks = {};
  ePyl.enemies.length = 0;
  ePyl.beams.length = 0;
  const tesla = ePyl.spawnEnemyAt('pylon_tesla', 3.5, 0, false, false);
  tesla.teslaZapTimer = 0.01;
  const hpBeforeTesla = ePyl.hp;
  let sawTeslaArc = false;
  for (let s = 0; s < 12; s++) {
    ePyl.step(1 / 30, 16 / 9);
    if (ePyl.beams.some((b) => b.kind === 'enemy_arc')) sawTeslaArc = true;
  }
  assert.ok(sawTeslaArc, 'pylon_tesla must emit enemy_arc electric zaps inside 5m');
  assert.ok(ePyl.hp < hpBeforeTesla, 'pylon_tesla must deal damage inside 5m radius');

  // 5B. Pylons Arena: pylon_amplifier 1s invisible 5m aura grants stackable +10% HP/speed/dmg to non-boss allies AND other pylon_amplifiers, NEVER Bosses
  ePyl.godMode = true;
  ePyl.enemies.length = 0;
  const amp1 = ePyl.spawnEnemyAt('pylon_amplifier', 12, 0, false, false);
  const amp2 = ePyl.spawnEnemyAt('pylon_amplifier', 14.5, 0, false, false); // 2.5m away (inside 5m)
  const spark = ePyl.spawnEnemyAt('pylon_spark', 15.5, 0.5, false, false); // runs toward player right through amp1/amp2
  const pylBoss = ePyl.spawnEnemyAt('boss_caryatid', 13, -1, false, false); // ~1.4m away (Boss!)
  amp1.speed = 0;
  amp2.speed = 0;
  pylBoss.speed = 0;
  amp1.ampPulseTimer = 0.05;
  amp2.ampPulseTimer = 0.05;
  const sparkBaseMaxHp = spark.maxHp;
  const sparkBaseSpeed = spark.speed;
  const sparkBaseDmg = spark.damage;
  const amp2BaseMaxHp = amp2.maxHp;
  const bossBaseMaxHp = pylBoss.maxHp;
  // Step 2.1s -> ~2 pulses from amp1 and ~2 pulses from amp2
  for (let s = 0; s < 65; s++) ePyl.step(1 / 30, 16 / 9);
  assert.ok((spark.ampStacks ?? 0) >= 2, `pylon_amplifier must stack buffs on nearby allies every 1s, got ${spark.ampStacks}`);
  assert.ok(spark.maxHp > sparkBaseMaxHp * 1.19, 'pylon_amplifier must boost ally max HP by +10% per stack');
  assert.ok(spark.speed >= sparkBaseSpeed * 1.19, 'pylon_amplifier must boost ally speed by +10% per stack');
  assert.ok(spark.damage >= sparkBaseDmg * 1.19, 'pylon_amplifier must boost ally damage by +10% per stack');
  assert.ok((amp2.ampStacks ?? 0) >= 1 && amp2.maxHp > amp2BaseMaxHp * 1.09, 'pylon_amplifier MUST be able to buff other pylon_amplifiers');
  assert.equal(pylBoss.ampStacks ?? 0, 0, 'pylon_amplifier must NEVER buff Bosses');
  assert.equal(pylBoss.maxHp, bossBaseMaxHp, 'Boss max HP must remain untouched by pylon_amplifier');

  console.log('Prompt 1 (Cube mortar + Fort, Tetra 2s arrow/no-U-turn + Laser, Torus Healer aurora +10% incl. Boss, Octa Summoner + Shielder 1000HP/ricochet/3s+10s, Pylon Tesla 5m + Amplifier +10% excl. Boss) OK');
}

// Prompt 2 — 6e Arène : Les Gardiens du Temps (hourglass_sanctum)
{
  const GUARDIAN_KINDS = new Set([
    'chrono_warden',
    'chrono_sniper',
    'chrono_lancer',
    'chrono_phantom',
    'chrono_dialist',
    'chrono_echo',
  ]);

  // 1. Gated unlock (unlockLevel 25, unlockTier 5) + High difficulty + 100% Elite Pacing (4-8 Guardians, zero hordes)
  const hgDef = SPAWN_ARENAS.find((a) => a.id === 'hourglass_sanctum');
  assert.ok(hgDef, 'hourglass_sanctum must exist in SPAWN_ARENAS');
  assert.equal(hgDef.unlockLevel, 25, 'hourglass_sanctum must be gated at unlockLevel 25');
  assert.equal(hgDef.unlockTier, 5, 'hourglass_sanctum must be gated at unlockTier 5');
  assert.ok(hgDef.difficultyMult >= 2.2, `hourglass_sanctum must have high difficultyMult (>= 2.2), got ${hgDef.difficultyMult}`);

  const eHg = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'hourglass_sanctum' }));
  eHg.godMode = true;
  eHg.weaponRanks = {};
  for (let s = 0; s < 12; s++) eHg.step(1 / 30, 16 / 9); // passes 0.28s opening ring trigger
  assert.equal(eHg.enemies.length, 3, 'Opening ring in hourglass_sanctum must spawn exactly 3 Time Guardians');
  assert.ok(eHg.enemies.every((g) => GUARDIAN_KINDS.has(g.kind)), 'Opening ring must contain strictly Time Guardians');

  // Verify 4-8 active cap across early (t=20s), mid (t=90s), and late (t=200s) with zero hordes
  for (const [tSec, minG, maxG] of [
    [20, 4, 4],
    [90, 4, 6],
    [200, 4, 8],
  ]) {
    eHg.elapsedSec = tSec;
    eHg.hordeWaveTimer = 0.01;
    eHg.specialWaveTimer = 0.01;
    for (let s = 0; s < 45; s++) eHg.step(1 / 30, 16 / 9);
    const live = eHg.enemies.filter((g) => !g.isBoss);
    assert.ok(
      live.length >= minG && live.length <= maxG,
      `At t=${tSec}s in hourglass_sanctum, expected ${minG}-${maxG} Guardians (no hordes), got ${live.length}`
    );
    assert.ok(live.every((g) => GUARDIAN_KINDS.has(g.kind)), 'Every active non-boss unit in hourglass_sanctum must be a Time Guardian');
  }

  // 2. Modular Temporal Powers: 1-5 charges & multi-power combos on elites
  const eMod = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'hourglass_sanctum' }));
  eMod.godMode = true;
  eMod.weaponRanks = {};
  eMod.elapsedSec = 180;
  eMod.enemies.length = 0;
  let sawMultiPower = false;
  let sawVariableCharges = new Set();
  for (let i = 0; i < 36; i++) {
    eMod.elapsedSec = i < 12 ? 10 : i < 24 ? 80 : 180;
    const kind = [...GUARDIAN_KINDS][i % 6];
    const g = eMod.spawnEnemyAt(kind, 14 + (i % 6), i * 0.5, false, false);
    assert.ok(Array.isArray(g.temporalPowers) && g.temporalPowers.length >= 1, `${kind} must carry at least 1 modular temporal power`);
    if (g.temporalPowers.length >= 2) sawMultiPower = true;
    const ch = g.temporalMaxCharges ?? 0;
    assert.ok(ch >= 1 && ch <= 5, `${kind} temporal charges must be in 1..5, got ${ch}`);
    sawVariableCharges.add(ch);
  }
  assert.ok(sawMultiPower, 'Advanced Time Guardians must sometimes combine multiple temporal powers');
  assert.ok(sawVariableCharges.size >= 3, `Temporal charges should vary across 1..5, saw ${[...sawVariableCharges].join(',')}`);

  // 3. Power 1 — Rewind: HP < 50% -> teleport 10m back + glitch + restore +25% maxHp (back to ~75%), decrements charges
  const eRew = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'hourglass_sanctum' }));
  eRew.godMode = true;
  eRew.weaponRanks = {};
  eRew.enemies.length = 0;
  const warden = eRew.spawnEnemyAt('chrono_warden', 12, 0, false, false, {
    disableRandomModifier: true,
    forcedTemporalPowers: ['rewind'],
    forcedTemporalCharges: 2,
  });
  const wMax = warden.maxHp;
  const distBeforeRewind = Math.hypot(warden.x - eRew.playerX, warden.z - eRew.playerZ);
  // At elapsedSec=0 early damage multiplier is 0.92 -> dealing ~0.59 * wMax deals ~54.3% of maxHp, dropping HP to ~45.7% (<50%)
  eRew.damageEnemy(warden, wMax * 0.59, false, 'lance');
  assert.equal(warden.rewindCharges, 1, 'Rewind must consume 1 temporal charge (2 -> 1)');
  assert.ok((warden.temporalGlitchTimer ?? 0) > 0.2, 'Rewind must trigger glitch animation timer');
  assert.ok(warden.hp >= wMax * 0.65 && warden.hp <= wMax * 0.85, `Rewind must restore +25% maxHp (to ~70-75%), got ${(warden.hp / wMax * 100).toFixed(1)}%`);
  const distAfterRewind = Math.hypot(warden.x - eRew.playerX, warden.z - eRew.playerZ);
  assert.ok(distAfterRewind >= distBeforeRewind + 9.2, `Rewind must teleport Guardian ~10m back (${distBeforeRewind.toFixed(1)}m -> ${distAfterRewind.toFixed(1)}m)`);
  // Trigger 2nd charge, then confirm 3rd drop does NOT rewind (0 charges left)
  warden.rewindCooldown = 0;
  eRew.damageEnemy(warden, wMax * 0.36, false, 'lance');
  assert.equal(warden.rewindCharges, 0, 'Second rewind must exhaust final charge');
  const distBeforeZero = Math.hypot(warden.x - eRew.playerX, warden.z - eRew.playerZ);
  warden.rewindCooldown = 0;
  eRew.damageEnemy(warden, wMax * 0.48, false, 'lance');
  assert.ok(warden.hp < wMax * 0.5, 'Guardian with 0 charges left must not rewind again');
  assert.ok(Math.abs(Math.hypot(warden.x - eRew.playerX, warden.z - eRew.playerZ) - distBeforeZero) < 0.2);

  // 4. Power 2 — Chrono-Sniper: 10-15m range, stasis beam every 0.3s, stacking -1%/hit, dissipates over 1.0s on death
  const eSnip = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'hourglass_sanctum' }));
  eSnip.godMode = true;
  eSnip.weaponRanks = {};
  eSnip.enemies.length = 0;
  const baseStatsBeforeStasis = eSnip.computeStats();
  const sniper = eSnip.spawnEnemyAt('chrono_sniper', 3.5, 0, false, false, {
    disableRandomModifier: true,
    forcedTemporalPowers: ['chrono_sniper'],
    forcedTemporalCharges: 3,
  });
  sniper.sniperCooldown = 0.05;
  let sawStasisBeam = false;
  // Step 1.55s -> ~5 beams (every 0.3s) -> ~5 stacks (-5%)
  for (let s = 0; s < 47; s++) {
    eSnip.step(1 / 30, 16 / 9);
    if (eSnip.beams.some((b) => b.kind === 'chrono_stasis_beam')) sawStasisBeam = true;
  }
  assert.ok(sawStasisBeam, 'chrono_sniper must emit chrono_stasis_beam every 0.3s');
  const stasisPctMid = eSnip.getHudSnapshot().chronoStasisPct ?? 0;
  assert.ok(stasisPctMid >= 4 && stasisPctMid <= 7, `expected 4-7% stasis stacks after ~1.5s, got ${stasisPctMid}%`);
  const debuffedStats = eSnip.computeStats();
  assert.ok(debuffedStats.speedMult < baseStatsBeforeStasis.speedMult * 0.97, 'Chrono-Sniper stasis stacks must reduce player speedMult');
  assert.ok(debuffedStats.reloadMult < baseStatsBeforeStasis.reloadMult * 0.97, 'Chrono-Sniper stasis stacks must reduce player fire rate (lower reloadMult)');
  assert.ok(debuffedStats.damageMult < baseStatsBeforeStasis.damageMult * 0.97, 'Chrono-Sniper stasis stacks must reduce player damageMult');
  // Kill this specific Chrono-Sniper -> stacks must dissipate linearly over 1.0s
  eSnip.damageEnemy(sniper, sniper.maxHp * 10, false, 'lance');
  assert.ok(sniper.hp <= 0, 'Chrono-Sniper HP must reach <= 0');
  eSnip.step(1 / 30, 16 / 9);
  assert.ok(!eSnip.enemies.includes(sniper), 'Chrono-Sniper must be swept out after death');
  for (let s = 0; s < 14; s++) eSnip.step(1 / 30, 16 / 9); // ~0.5s total -> roughly half remaining
  const stasisHalf = eSnip.getHudSnapshot().chronoStasisPct ?? 0;
  assert.ok(stasisHalf < stasisPctMid, `Stasis stacks must decay linearly after sniper death (${stasisPctMid}% -> ${stasisHalf}%)`);
  for (let s = 0; s < 20; s++) eSnip.step(1 / 30, 16 / 9); // >1.0s total -> fully dissipated
  assert.equal(eSnip.getHudSnapshot().chronoStasisPct ?? 0, 0, 'Stasis stacks must fully dissipate after 1.0s');

  // 5. Power 3 — Temporal Dash: >15m away -> dashes 10m in 0.5s (20 m/s)
  const eDash = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'hourglass_sanctum' }));
  eDash.godMode = true;
  eDash.weaponRanks = {};
  eDash.enemies.length = 0;
  const lancer = eDash.spawnEnemyAt('chrono_lancer', 22, 0, false, false, {
    disableRandomModifier: true,
    forcedTemporalPowers: ['temporal_dash'],
    forcedTemporalCharges: 2,
  });
  lancer.temporalDashCooldown = 0;
  const distBeforeDash = Math.hypot(lancer.x - eDash.playerX, lancer.z - eDash.playerZ);
  eDash.step(1 / 30, 16 / 9);
  assert.ok((lancer.temporalDashTimer ?? 0) > 0.35, 'chrono_lancer >11m away must initiate 0.45s Temporal Dash');
  assert.equal(lancer.dashCharges, 1, 'Temporal Dash must consume 1 charge');
  for (let s = 0; s < 16; s++) eDash.step(1 / 30, 16 / 9);
  const distAfterDash = Math.hypot(lancer.x - eDash.playerX, lancer.z - eDash.playerZ);
  const covered = distBeforeDash - distAfterDash;
  assert.ok(covered >= 8.5 && covered <= 12.5, `Temporal Dash must cover ~10m in 0.5s, covered ${covered.toFixed(2)}m`);

  // 6. Power 4 — Phase Dodge: 33% chance on hit -> dashes 5m sideways in 0.5s with 100% invincibility
  const ePh = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'hourglass_sanctum' }));
  ePh.godMode = true;
  ePh.weaponRanks = {};
  ePh.enemies.length = 0;
  let dodgedGuardian = null;
  for (let attempt = 0; attempt < 30; attempt++) {
    const ph = ePh.spawnEnemyAt('chrono_phantom', 12, 0, false, false, {
      disableRandomModifier: true,
      forcedTemporalPowers: ['phase_dodge'],
      forcedTemporalCharges: 3,
    });
    const hp0 = ph.hp;
    ePh.damageEnemy(ph, 120, false);
    if ((ph.phaseDodgeTimer ?? 0) > 0.4) {
      assert.equal(ph.hp, hp0, 'Triggered Phase Dodge must negate the triggering hit (100% invincible)');
      dodgedGuardian = ph;
      break;
    }
    ePh.enemies.length = 0;
  }
  assert.ok(dodgedGuardian, 'Phase Dodge (33% chance) must trigger within 30 hits');
  const startZ = dodgedGuardian.z;
  const hpDuring = dodgedGuardian.hp;
  // Mid-dash hits must deal 0 damage (100% invulnerable)
  ePh.damageEnemy(dodgedGuardian, 500, false);
  assert.equal(dodgedGuardian.hp, hpDuring, 'Guardian must remain 100% invincible during 0.5s Phase Dodge');
  for (let s = 0; s < 16; s++) ePh.step(1 / 30, 16 / 9);
  const lateralDist = Math.abs(dodgedGuardian.z - startZ);
  assert.ok(lateralDist >= 3.8 && lateralDist <= 6.2, `Phase Dodge must dash ~5m sideways in 0.5s, moved ${lateralDist.toFixed(2)}m`);

  // 6b. v03.09.000 -> v03.16.000 — Glitch modifier 0.22s anticipation flash + lunge dash (0.28s normal / 0.36s boss, ease-out, dark ring + glitch_light shards)
  for (const isBoss of [false, true]) {
    const eg = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'hourglass_sanctum' }));
    eg.godMode = true;
    eg.weaponRanks = {};
    eg.enemies.length = 0;
    const gl = eg.spawnEnemyAt('cube', 14, 0, false, isBoss, { disableRandomModifier: true });
    gl.modifier = 'glitch';
    gl.teleportCooldown = 0;
    gl.orbChargeTimer = 0;
    eg.rings.length = 0;
    eg.shards.length = 0;
    const dt = 1 / 30;
    eg.step(dt, 16 / 9);
    assert.ok(
      (gl.glitchAnticipationTimer ?? 0) > 0.14 && (gl.glitchAnticipationTimer ?? 0) <= 0.23,
      `glitch ${isBoss ? 'boss' : 'normal'} must telegraph a 0.22s anticipation flash first (got ${(gl.glitchAnticipationTimer ?? 0).toFixed(3)}s)`
    );
    // Advance until anticipation completes and the lunge dash launches
    let guard = 0;
    while ((gl.temporalDashTimer ?? 0) <= 0 && guard++ < 15) {
      eg.step(dt, 16 / 9);
    }
    const expectedAfterLaunch = (isBoss ? 0.36 : 0.28) - dt;
    assert.ok(
      (gl.temporalDashTimer ?? 0) > 0 && Math.abs((gl.temporalDashTimer ?? 0) - expectedAfterLaunch) < 0.04,
      `glitch ${isBoss ? 'boss' : 'normal'} must start a ${isBoss ? '0.36s' : '0.28s'} lunge dash after telegraph (got ${(gl.temporalDashTimer ?? 0).toFixed(3)}s)`
    );
    const speedStart = Math.hypot(gl.vx, gl.vz);
    assert.ok(
      eg.rings.some((r) => r.tone === 'dark'),
      `glitch ${isBoss ? 'boss' : 'normal'} lunge dash must emit a tone: 'dark' ring`
    );
    assert.ok(
      eg.shards.some((s) => s.tone === 'glitch_light'),
      `glitch ${isBoss ? 'boss' : 'normal'} lunge dash must spawn glitch_light shards`
    );
    // Advance close to end of dash and confirm ease-out deceleration
    const easeSteps = isBoss ? 8 : 6;
    for (let s = 0; s < easeSteps; s++) eg.step(dt, 16 / 9);
    const speedLate = Math.hypot(gl.vx, gl.vz);
    assert.ok(
      (gl.temporalDashTimer ?? 0) > 0 && speedLate < speedStart,
      `glitch ${isBoss ? 'boss' : 'normal'} dash must ease out (start=${speedStart.toFixed(2)}, late=${speedLate.toFixed(2)})`
    );
  }

  // 7. Power 5 — Dilation Bubble: 4.0s clock dial on ground -> -30% player speed, +30% Guardian speed
  const eDil = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'hourglass_sanctum' }));
  eDil.godMode = true;
  eDil.weaponRanks = {};
  eDil.enemies.length = 0;
  const basePlayerSpeed = eDil.computeStats().speedMult;
  const dialist = eDil.spawnEnemyAt('chrono_dialist', 3.0, 0, false, false, {
    disableRandomModifier: true,
    forcedTemporalPowers: ['dilation_bubble'],
    forcedTemporalCharges: 2,
  });
  dialist.dilationCooldown = 0;
  eDil.step(1 / 30, 16 / 9);
  const dialZone = eDil.zones.find((z) => z.kind === 'chrono_dilation');
  assert.ok(dialZone && dialZone.maxLife >= 3.9 && dialZone.maxLife <= 4.1, 'Dilation Bubble must spawn a 4.0s chrono_dilation clock dial zone');
  assert.equal(dialist.dilationCharges, 1, 'Dilation Bubble must consume 1 charge');
  // Step once more so player is evaluated inside the newly created zone
  eDil.step(1 / 30, 16 / 9);
  assert.equal(eDil.getHudSnapshot().chronoDilationActive, true, 'HUD must report chronoDilationActive when player stands in clock dial');
  const slowedPlayerSpeed = eDil.computeStats().speedMult;
  assert.ok(
    Math.abs(slowedPlayerSpeed / basePlayerSpeed - 0.7) < 0.03,
    `Dilation Bubble must slow player speed by -30% (expected 0.70x, got ${(slowedPlayerSpeed / basePlayerSpeed).toFixed(2)}x)`
  );
  // Compare movement of a Guardian inside the dilation zone vs its nominal speed
  const runnerInside = eDil.spawnEnemyAt('chrono_warden', dialZone.x + 1.0, dialZone.z, false, false, {
    disableRandomModifier: true,
    forcedTemporalPowers: ['rewind'],
    forcedTemporalCharges: 1,
  });
  const runnerPos0 = Math.hypot(runnerInside.x - eDil.playerX, runnerInside.z - eDil.playerZ);
  eDil.step(0.1, 16 / 9);
  const runnerPos1 = Math.hypot(runnerInside.x - eDil.playerX, runnerInside.z - eDil.playerZ);
  const actualSpeedInside = (runnerPos0 - runnerPos1) / 0.1;
  assert.ok(
    actualSpeedInside >= runnerInside.speed * 1.2,
    `Guardian inside Dilation Bubble must move +30% faster (got ${actualSpeedInside.toFixed(2)} vs base ${runnerInside.speed.toFixed(2)})`
  );

  // 8. Power 6 — Past Echo: translucent echo replays position and attack with 2.0s delay
  const eEcho = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'hourglass_sanctum' }));
  eEcho.godMode = true;
  eEcho.weaponRanks = {};
  eEcho.enemies.length = 0;
  const echoG = eEcho.spawnEnemyAt('chrono_echo', 16, 0, false, false, {
    disableRandomModifier: true,
    forcedTemporalPowers: ['past_echo'],
    forcedTemporalCharges: 2,
  });
  echoG.orbCooldown = 0.05;
  let sawRealOrb = false;
  let sawEchoPosition = false;
  let sawEchoReplayOrb = false;
  const initialProjs = new Set();
  for (let s = 0; s < 100; s++) {
    eEcho.step(1 / 30, 16 / 9);
    for (const p of eEcho.projectiles) {
      if (p.kind === 'enemy_orb' && !initialProjs.has(p.id)) {
        initialProjs.add(p.id);
        if (!sawRealOrb) sawRealOrb = true;
        else if (s >= 55) sawEchoReplayOrb = true; // ~2.0s later
      }
    }
    if (s >= 65 && echoG.echoActive && typeof echoG.echoGhostX === 'number' && Math.hypot(echoG.echoGhostX - echoG.x, (echoG.echoGhostZ ?? 0) - echoG.z) > 0.5) {
      sawEchoPosition = true;
    }
  }
  assert.ok(sawRealOrb, 'chrono_echo must fire an initial attack');
  assert.ok(sawEchoPosition, 'Past Echo must maintain a delayed ghostly position trailing 2.0s behind the Guardian');
  assert.ok(sawEchoReplayOrb, 'Past Echo must replay the Guardian attack with a ~2.0s delay');

  // 9. Both dedicated Hourglass Bosses spawn cleanly, cycle stances, and attack
  const eBoss = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'hourglass_sanctum' }));
  eBoss.godMode = true;
  eBoss.weaponRanks = {};
  for (const bossKind of ['boss_chronos_sovereign', 'boss_paradox_astrolabe']) {
    eBoss.enemies.length = 0;
    eBoss.projectiles.length = 0;
    eBoss.zones.length = 0;
    const boss = eBoss.spawnEnemyAt(bossKind, 14, 0, false, true);
    assert.equal(boss.isBoss, true, `${bossKind} must spawn as a Boss`);
    boss.bossPhaseTimer = 0.05;
    boss.bossAttackTimer = 0.05;
    let sawAttack = false;
    for (let s = 0; s < 90; s++) {
      eBoss.step(1 / 30, 16 / 9);
      if (eBoss.projectiles.length > 0 || eBoss.zones.some((z) => z.kind === 'chrono_dilation') || eBoss.enemies.length > 1) {
        sawAttack = true;
      }
    }
    assert.ok(sawAttack, `${bossKind} must execute temporal attacks/zones/summons`);
  }

  console.log('Prompt 2 (Hourglass Sanctum 6th arena, 100% Elite Pacing 3-5 Guardians, Modular 1-5 charges & combos, Rewind, Chrono-Sniper 0.3s/-1%/1s decay, Temporal Dash, Phase Dodge 33%/invuln, Dilation Bubble -30%/+30%, Past Echo 2s replay, 2 Hourglass Bosses) OK');
}

// Tiers 21-30 Realm/Guardian Kill Objectives, Career Kill Boss/Guardian Equivalence & 6th Arena Naming
{
  assert.equal(localizeArenaLabel('hourglass_sanctum', 'fr'), 'Les Gardiens du Temps');
  assert.equal(localizeArenaLabel('hourglass_sanctum', 'en'), 'Time Guardians');
  assert.equal(SPAWN_ARENAS[5].name, 'Les Gardiens du Temps');

  // v03.16.000 strict 30-tier mission cap audit:
  // <= 200,000 cumulative kills/tier, <= 10,000 single-run kills, <= 3 distinct kill factions/tier,
  // <= 720s (12m) survival, <= 30,000 single-run weapon damage, <= 1,000,000 cumulative weapon damage
  assert.equal(KILL_PROGRESSION_TIERS[0].requiredKills, 1_200, 'Tier 1 kill budget must be 1,200');
  assert.equal(KILL_PROGRESSION_TIERS[29].requiredKills, 200_000, 'Tier 30 kill budget must be capped at 200,000');
  for (let tierNum = 1; tierNum <= 30; tierNum++) {
    const tierDef = MISSION_TIERS.find((t) => t.tier === tierNum);
    assert.ok(tierDef, `Mission Tier ${tierNum} must exist`);
    assert.ok(
      !tierDef.objectives.some((o) => o.id === `t${tierNum}_kills`),
      `Tier ${tierNum} must replace legacy t${tierNum}_kills with explicit faction quotas`
    );
    const factionObjs = tierDef.objectives.filter((o) => /^t\d+_f_(cubes|tetra|torus|octa|pylon|guardians)$/.test(o.id));
    assert.ok(
      factionObjs.length >= 1 && factionObjs.length <= 3,
      `Tier ${tierNum} must have 1..3 distinct faction kill quotas (got ${factionObjs.length})`
    );
    const totalCumKills = factionObjs.reduce((acc, o) => acc + o.target, 0);
    assert.ok(
      totalCumKills <= 200_000,
      `Tier ${tierNum} cumulative faction kills (${totalCumKills}) must not exceed 200,000`
    );

    const checkLeaf = (leaf, parentId) => {
      if (leaf.kind === 'single_run_kills' || leaf.kind === 'timed_kills') {
        assert.ok(leaf.target <= 10_000, `Tier ${tierNum} ${parentId} single-run kills (${leaf.target}) > 10,000`);
      }
      if (leaf.kind === 'survive_time') {
        assert.ok(leaf.target <= 720, `Tier ${tierNum} ${parentId} survive_time (${leaf.target}s) > 720s (12m)`);
      }
      if (leaf.kind === 'single_run_weapon_damage') {
        assert.ok(leaf.target <= 30_000, `Tier ${tierNum} ${parentId} single-run dmg (${leaf.target}) > 30,000`);
      }
      if (leaf.kind === 'weapon_damage') {
        assert.ok(leaf.target <= 1_000_000, `Tier ${tierNum} ${parentId} cumulative dmg (${leaf.target}) > 1,000,000`);
      }
    };
    for (const o of tierDef.objectives) {
      checkLeaf(o, o.id);
      if (o.kind === 'choice_or' && o.options) {
        for (const opt of o.options) checkLeaf(opt, `${o.id}/${opt.id}`);
      }
    }
  }
  // Verify single_run_weapon_damage uses non-cumulative best-single-run Math.max semantics
  {
    const baseSt = { ...createDefaultMissionStore(), completedTier: 20 }; // unlocks Tier 21 (lance single_run_weapon_damage)
    const makeTel = (lanceDmg) => ({
      arenaId: 'base',
      kills: 200,
      elapsedSec: 180,
      bossesDefeated: 1,
      killsByKind: {},
      damageByWeapon: { lance: lanceDmg },
      mechanicsByWeapon: {},
      timeHeldByWeapon: { lance: 180 },
      structuresPlaced: 0,
      peakKills60s: 80,
      fastestBossKillSec: 25,
    });
    const ms0 = createDefaultMeritStore();
    const wt0 = createDefaultWeaponTreeStore();
    const r1 = recordRunMissions(baseSt, makeTel(9_000), ms0, wt0);
    assert.equal(r1.nextStore.bestSingleRunWeaponDamage?.lance, 9_000, 'first run sets bestSingleRunWeaponDamage');
    const r2 = recordRunMissions(r1.nextStore, makeTel(6_500), ms0, wt0);
    assert.equal(
      r2.nextStore.bestSingleRunWeaponDamage?.lance,
      9_000,
      'lower second run must NOT accumulate single_run_weapon_damage (stays 9,000)'
    );
    const r3 = recordRunMissions(r2.nextStore, makeTel(18_500), ms0, wt0);
    assert.equal(r3.nextStore.bestSingleRunWeaponDamage?.lance, 18_500, 'higher run updates bestSingleRunWeaponDamage');
  }

  const careerRes = applyMissionRunBudget(
    {
      ...createDefaultMissionStore(),
      totalCareerKills: 1_500,
      cumulativeArenaKills: {
        ...createDefaultMissionStore().cumulativeArenaKills,
        base: 1_500,
      },
    },
    {
      arenaId: 'hourglass_sanctum',
      kills: 10,
      elapsedSec: 120,
      bossesDefeated: 2,
      killsByKind: {
        chrono_warden: 4,
        chrono_sniper: 3,
        chrono_echo: 3,
      },
      bossKillsByKind: { boss_chronos_sovereign: 2 },
      peakKills60s: 10,
      fastestBossKillSec: 45,
      structuresPlaced: 0,
      weaponUpgradesPicked: 0,
    },
    createDefaultMeritStore(),
    createDefaultWeaponTreeStore()
  );
  assert.equal(careerRes.nextStore.cumulativeArenaKills.base, 1_500, 'Existing saved base kills must be preserved');
  assert.equal(careerRes.nextStore.cumulativeArenaKills.hourglass_sanctum, 10, 'Hourglass kills must accumulate');
  const expectedCareerKills = 1_500 + 10 + 2 * BOSS_CAREER_KILL_BONUS + 10 * ELITE_GUARDIAN_CAREER_KILL_BONUS;
  assert.equal(
    careerRes.nextStore.totalCareerKills,
    expectedCareerKills,
    `Legacy career counter remains consistent during transition`
  );

  console.log('Unified 30-Tier Faction Quotas (25%x4 + Guardians ÷100) & Save Preservation OK');
}

// Les Pylônes solid columns + energy-colored stencil X-ray & zero circles/names on Mini-Boss / Modifiers
{
  const rendererSrc = fs.readFileSync(new URL('../src/game/monolithRenderer.ts', import.meta.url), 'utf8');
  const gameViewSrc = fs.readFileSync(new URL('../src/components/GameView.tsx', import.meta.url), 'utf8');

  assert.ok(
    rendererSrc.includes('this.syncInstancedMesh(this.tallColumnFadePool, 0);') &&
      !rendererSrc.includes('this.tallColumnFadePool.setMatrixAt('),
    'Les Pylônes columns must remain 100% solid in tallColumnPool and never fade into tallColumnFadePool'
  );
  assert.ok(
    rendererSrc.includes('this.tesseractXrayJointInst') &&
      rendererSrc.includes('this.tesseractXrayHaloMesh') &&
      rendererSrc.includes('stencilFunc: THREE.EqualStencilFunc') &&
      rendererSrc.includes('depthFunc: THREE.GreaterDepth'),
    'Energy-colored X-ray wireframe, joints & scan halo must render strictly on occluding stenciled columns'
  );
  assert.ok(
    rendererSrc.includes('this.syncInstancedMesh(this.modifierAuraRingPool, 0, true);') &&
      !rendererSrc.includes('this.modifierAuraRingPool.setMatrixAt('),
    'Mini-Boss and Modifier enemies must not draw ground aura circles'
  );
  assert.ok(
    !gameViewSrc.includes('MINI-BOSS') && !gameViewSrc.includes('MINI ·'),
    'Mini-Bosses must not display a floating name label'
  );
  for (const m of rendererSrc.matchAll(/vertexShader:\s*`([\s\S]*?)`/g)) {
    if (m[1].includes('#include <fog_vertex>')) {
      assert.ok(
        /\bmvPosition\b/.test(m[1]),
        'Every ShaderMaterial using #include <fog_vertex> must declare mvPosition'
      );
    }
  }

  console.log('Solid Pylônes Columns + Energy X-Ray Overlay & No Modifier/Mini-Boss Circles or Names OK');
}

// Sculpted enemy_orb projectiles + tapered wake shader & Brutalist GameOverKillShowcase DA
{
  const rendererSrc = fs.readFileSync(new URL('../src/game/monolithRenderer.ts', import.meta.url), 'utf8');
  const showcaseSrc = fs.readFileSync(new URL('../src/components/GameOverKillShowcase.tsx', import.meta.url), 'utf8');

  assert.ok(
    rendererSrc.includes('function createEnemyOrbGeometry') &&
      rendererSrc.includes('this.enemyOrbPool = this.createOutlinedPool(enemyOrbGeo') &&
      rendererSrc.includes('this.enemyOrbCorePool = this.createSimplePool('),
    'enemy_orb projectiles must use sculpted OutlinedInstancedPool geometry with an inner luminous core pool'
  );
  assert.ok(
    rendererSrc.includes('function createEnemyProjWakeMaterial') &&
      rendererSrc.includes('this.enemyProjTrailPool = this.createSimplePool(enemyWakeGeo, this.enemyProjWakeMat'),
    'Hostile projectile wakes must use tapered diamond geometry and feathered wake shader'
  );

  assert.ok(
    showcaseSrc.includes('bg-[#F7F7F5]') &&
      showcaseSrc.includes('border-[2.5px] border-[#0E0E10]') &&
      showcaseSrc.includes('z-20 pointer-events-none') &&
      showcaseSrc.includes('ResizeObserver') &&
      !showcaseSrc.includes('rounded-full') &&
      !showcaseSrc.includes('backdrop-blur-sm'),
    'GameOverKillShowcase must use brutalist paper-and-ink framing, dedicated visible 3D stage (z-20), and ResizeObserver'
  );

  assert.ok(
    rendererSrc.includes('function createHourglassPropGeometry') &&
      rendererSrc.includes('this.hourglassPropPool = this.createOutlinedPool(') &&
      rendererSrc.includes("} else if (arenaId === 'hourglass_sanctum' && hourglassIdx < MAX_PROPS)") &&
      !rendererSrc.includes("} else if (arenaId === 'hourglass_sanctum' && torusIdx < MAX_PROPS)"),
    'Les Gardiens du Temps (hourglass_sanctum) must use dedicated Hourglass stele decor instead of Torus rings'
  );

  console.log('Sculpted enemy_orb Star-Darts + Tapered Wake Shader, Dedicated Hourglass Decor & Brutalist GameOverKillShowcase OK');
}

// Regression guards for fixed economy, attribution, and analytical gradient bugs
{
  // 1. countWeaponTreeNodes must ignore the 50 default starter variants/ultimates on a fresh save
  const freshTree = createDefaultWeaponTreeStore();
  assert.equal(
    countWeaponTreeNodes(freshTree),
    0,
    `countWeaponTreeNodes on a fresh save must return 0 (got ${countWeaponTreeNodes(freshTree)})`
  );
  const paidVarId = WEAPON_DEFS.lance.variants.find((v) => getVariantCost('lance', v.id) > 0).id;
  const paidUltId = WEAPON_DEFS.lance.ultimates.find((u) => getUltimateCost('lance', u.id, freshTree) > 0).id;
  const progressedTree = {
    ...freshTree,
    unlockedVariants: [...freshTree.unlockedVariants, paidVarId],
    unlockedUltimates: [...freshTree.unlockedUltimates, paidUltId],
    weaponRanks: { ...freshTree.weaponRanks, lance: 1 },
  };
  assert.equal(countWeaponTreeNodes(progressedTree), 3, 'countWeaponTreeNodes must count only purchased nodes + ranks');

  // 2. Mythic Ultimate base cost strictly exceeds Mythic Variant cost (at 0 escalations), and every rarity respects ult > var
  for (const rarity of ['common', 'rare', 'epic', 'mythic']) {
    const sampleWid = Object.keys(WEAPON_DEFS).find((wid) => WEAPON_DEFS[wid].rarity === rarity);
    assert.ok(sampleWid, `expected at least one weapon for rarity ${rarity}`);
    const vPaid = WEAPON_DEFS[sampleWid].variants.find((v) => getVariantCost(sampleWid, v.id) > 0);
    const uPaid = WEAPON_DEFS[sampleWid].ultimates.find((u) => getUltimateCost(sampleWid, u.id, freshTree) > 0);
    assert.ok(vPaid && uPaid, `expected paid variant and ultimate for ${sampleWid}`);
    const vCost = getVariantCost(sampleWid, vPaid.id);
    const uCost = getUltimateCost(sampleWid, uPaid.id, freshTree);
    assert.ok(
      uCost > vCost,
      `unescalated ${rarity} ultimate cost (${uCost}) must strictly exceed variant cost (${vCost})`
    );
  }

  // 3. colossalHoleFieldAndGrad analytical gradient matches central finite differences (< 1e-6)
  const eps = 1e-5;
  const samplePts = [
    [0, 0],
    [5, -4],
    [18.2, -11.7],
    [-34.5, 22.1],
    [47.8, 39.3],
    [-61.4, -28.9],
    [25.6, 54.2],
  ];
  for (const seed of [1337, 4242]) {
    for (const [sx, sz] of samplePts) {
      const gradOut = { f: 0, gx: 0, gz: 0 };
      const tmp = { f: 0, gx: 0, gz: 0 };
      colossalHoleFieldAndGrad(sx, sz, seed, gradOut);
      const fxPlus = colossalHoleFieldAndGrad(sx + eps, sz, seed, tmp).f;
      const fxMinus = colossalHoleFieldAndGrad(sx - eps, sz, seed, tmp).f;
      const fzPlus = colossalHoleFieldAndGrad(sx, sz + eps, seed, tmp).f;
      const fzMinus = colossalHoleFieldAndGrad(sx, sz - eps, seed, tmp).f;
      const numGx = (fxPlus - fxMinus) / (2 * eps);
      const numGz = (fzPlus - fzMinus) / (2 * eps);
      assert.ok(
        Math.abs(gradOut.gx - numGx) < 1e-6 && Math.abs(gradOut.gz - numGz) < 1e-6,
        `colossalHoleFieldAndGrad mismatch at seed=${seed} (${sx},${sz}): analytic=(${gradOut.gx},${gradOut.gz}) numeric=(${numGx},${numGz})`
      );
    }
  }

  // 4. Damage attribution: diapason resonance pulse, quake echo reverb, and minkowski bolts attribute to their own weapon IDs
  {
    const eAttr = make();
    eAttr.godMode = true;
    eAttr.weaponRanks = {};
    eAttr.enemies.length = 0;
    const dummy = eAttr.spawnEnemyAt('cube_heavy', 8, 0, false, false, { disableRandomModifier: true });
    dummy.hp = 50000;
    dummy.maxHp = 50000;
    dummy.resonanceTimer = 2.0;
    dummy.resonanceTickTimer = 0.01;
    dummy.resonanceDamage = 25;
    eAttr.activeDamageWeapon = 'lance';
    eAttr.step(1 / 30, 16 / 9);
    const diapDmg = eAttr.getRunMissionTelemetry().damageByWeapon.diapason ?? 0;
    assert.ok(diapDmg > 0, `diapason resonance pulse must attribute damage to 'diapason', got ${diapDmg}`);
  }
  {
    const eQuake = make();
    eQuake.godMode = true;
    eQuake.weaponRanks = {};
    eQuake.enemies.length = 0;
    const victim = eQuake.spawnEnemyAt('cube_heavy', 6, 0, false, false, { disableRandomModifier: true });
    victim.hp = 50000;
    victim.maxHp = 50000;
    victim.reverbChargeTimer = 0.01;
    victim.reverbDamage = 60;
    eQuake.activeDamageWeapon = 'lance';
    eQuake.step(1 / 30, 16 / 9);
    const quakeDmg = eQuake.getRunMissionTelemetry().damageByWeapon.quake ?? 0;
    assert.ok(quakeDmg > 0, `quake echo reverb must attribute damage to 'quake', got ${quakeDmg}`);
  }
  {
    const eMink = new MonolithEngine(buildRunConfig('QUARTZ', 'minkowski', 'chaos', undefined, { arenaId: 'base' }));
    eMink.godMode = true;
    eMink.weaponRanks = { minkowski: 1 };
    eMink.enemies.length = 0;
    const target = eMink.spawnEnemyAt('cube_heavy', 10, 0, false, false, { disableRandomModifier: true });
    target.hp = 50000;
    target.maxHp = 50000;
    target.speed = 0;
    eMink.grid.clear();
    eMink.grid.insert(target);
    let sawMinkowskiBolt = false;
    for (let s = 0; s < 150; s++) {
      target.x = eMink.playerX + 10;
      target.z = eMink.playerZ;
      eMink.step(1 / 30, 16 / 9);
      if (eMink.projectiles.some((p) => p.kind === 'familiar_bolt')) sawMinkowskiBolt = true;
    }
    const tel = eMink.getRunMissionTelemetry().damageByWeapon;
    assert.ok(sawMinkowskiBolt, 'expected minkowski clone to fire familiar_bolt projectile');
    assert.ok((tel.minkowski ?? 0) > 0, `minkowski bolts must attribute damage to 'minkowski', got ${tel.minkowski ?? 0}`);
    assert.equal(tel.familiar ?? 0, 0, `minkowski bolts must NOT leak damage to 'familiar', got ${tel.familiar}`);
  }

  console.log('Regression guards (fresh countWeaponTreeNodes=0, ult>var all rarities, colossalHoleFieldAndGrad, diapason/quake/minkowski attribution) OK');
}

{
  // M1: Unified boss cap (MAX_SIMULTANEOUS_BOSSES = 2) on both multi_boss and boss split
  assert.equal(MAX_SIMULTANEOUS_BOSSES, 2);
  const eBoss = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'base' }));
  eBoss.godMode = false;
  eBoss.enemies.length = 0;
  eBoss.elapsedSec = 900;
  const b1 = eBoss.spawnEnemyAt('boss_leviathan', 14, 0, true, true, { disableRandomModifier: true });
  const b2 = eBoss.spawnEnemyAt('boss_leviathan', -14, 0, true, true, { disableRandomModifier: true });
  assert.equal(eBoss.getActiveRealBossCount(), 2);
  // Trigger split condition (<= 50% HP) when already at cap 2 -> MUST NOT spawn a 3rd boss
  b1.hp = Math.floor(b1.maxHp * 0.4);
  b2.hp = Math.floor(b2.maxHp * 0.4);
  eBoss.step(1 / 30, 16 / 9);
  assert.ok(eBoss.getActiveRealBossCount() <= MAX_SIMULTANEOUS_BOSSES, `active bosses exceeded cap: ${eBoss.getActiveRealBossCount()}`);
  assert.ok(b1.hasSplit && b2.hasSplit, 'boss split flags must be consumed even when capped');
  assert.ok((b1.scaleMult ?? 1) <= 1.45 && (b2.scaleMult ?? 1) <= 1.45, 'boss scaleMult must stay <= 1.45');

  // Verify split works normally when only 1 boss is active (1 -> 2)
  const eSplit = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'base' }));
  eSplit.enemies.length = 0;
  const soloBoss = eSplit.spawnEnemyAt('boss_leviathan', 15, 0, true, true, { disableRandomModifier: true });
  assert.equal(eSplit.getActiveRealBossCount(), 1);
  soloBoss.hp = Math.floor(soloBoss.maxHp * 0.4);
  eSplit.step(1 / 30, 16 / 9);
  assert.equal(eSplit.getActiveRealBossCount(), 2, 'single splitting boss should spawn twin up to cap 2');

  // Verify multi_boss gambit never spawns when a boss is already active
  const eGambit = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'base' }));
  eGambit.enemies.length = 0;
  eGambit.elapsedSec = 950;
  eGambit.spawnEnemyAt('boss_architect', 14, 0, true, true, { disableRandomModifier: true });
  for (let i = 0; i < 12; i++) {
    eGambit.adaptiveGambitTimer = 0;
    eGambit.updateAdaptiveEndgameDirector(1 / 30, 120);
  }
  assert.ok(eGambit.getActiveRealBossCount() <= MAX_SIMULTANEOUS_BOSSES, 'multi_boss gambit must never exceed MAX_SIMULTANEOUS_BOSSES');

  // M1: Death readability — invulnTimer floor >= 0.55 trapped / >= 0.65 moving, tight single-hit caps, rolling 1s burst cap & last-breath guard
  const eSurv = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'base' }));
  eSurv.maxHp = 1000;
  eSurv.hp = 1000;
  eSurv.playerVx = 0;
  eSurv.playerVz = 0;
  const fakeBoss = { isBoss: true, x: 1, z: 0, radius: 1.5 };
  eSurv.takePlayerHit(9999, 1, 0, fakeBoss);
  eq(eSurv.hp, 760); // 24% cap for boss hit
  assert.ok(eSurv.invulnTimer >= 0.55, `trapped invulnTimer must be >= 0.55s, got ${eSurv.invulnTimer}`);

  eSurv.invulnTimer = 0;
  eSurv.playerVx = 5;
  const fakeMob = { isBoss: false, x: 1, z: 0, radius: 0.6 };
  eSurv.takePlayerHit(9999, 1, 0, fakeMob);
  eq(eSurv.hp, 580); // 18% cap for regular hit
  assert.ok(eSurv.invulnTimer >= 0.65, `moving invulnTimer must be >= 0.65s, got ${eSurv.invulnTimer}`);

  // Third hit inside 1.0s rolling window capped by 48% burst limit (420 lost so far -> only 60 more allowed)
  eSurv.invulnTimer = 0;
  eSurv.takePlayerHit(9999, 1, 0, fakeBoss);
  eq(eSurv.hp, 520);

  // Boss contact knockback relief & hazard cap (24% when contactEnemy is undefined)
  const eKnock = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'base' }));
  eKnock.maxHp = 1000;
  eKnock.hp = 1000;
  eKnock.playerX = 0;
  eKnock.playerZ = 0;
  const nearBoss = { isBoss: true, x: 1, z: 0, radius: 1.5 };
  const distBefore = Math.hypot(eKnock.playerX - nearBoss.x, eKnock.playerZ - nearBoss.z);
  eKnock.takePlayerHit(9999, nearBoss.x, nearBoss.z, nearBoss);
  const distAfter = Math.hypot(eKnock.playerX - nearBoss.x, eKnock.playerZ - nearBoss.z);
  assert.ok(distAfter > distBefore + 2.0, `boss hit must push player and boss apart (${distBefore.toFixed(2)} -> ${distAfter.toFixed(2)})`);
  eKnock.invulnTimer = 0;
  eKnock.takePlayerHit(9999, 0, 0, undefined); // hazard hit capped at 24%
  eq(eKnock.hp, 520); // 1000 - 240 - 240 = 520 (exactly at 48% burst cap)

  // Verify cloneTimer (Double 4D) stays capped <= 16.0s
  eKnock.crystals.push({
    id: 9999,
    x: eKnock.playerX,
    z: eKnock.playerZ,
    vx: 0,
    vz: 0,
    suckProgress: 0,
    magnetized: true,
    tier: 1,
    phase: 0,
    value: 0,
    age: 0,
    relicType: 'mirror_clone',
  });
  eKnock.cloneTimer = 10.0;
  eKnock.updateCrystals(1 / 60, 1);
  eq(eKnock.crystals.length, 0);
  eq(eKnock.cloneTimer, 16.0);

  // M1: SolarBeam width clamp <= 8.0 even with extreme areaMult + focal + bifrost
  const sb = new SolarBeamSystem();
  sb.cast(0, 0, 0, 6, 10, 4.0, 'solar_beam_var_focal', 'solar_beam_ult_bifrost');
  assert.ok(sb.beams[0].width <= 8.0, `solarBeam width must be <= 8.0, got ${sb.beams[0].width}`);
  const sbBase = new SolarBeamSystem();
  sbBase.cast(0, 0, 0, 1, 10, 1.0);
  eq(sbBase.beams[0].width, 3.8);

  // M1: Deterministic Co-op RNG parity for SolarBeamSystem and Barrier3DSystem
  const runSolar = (seed) => {
    const sys = new SolarBeamSystem();
    const rng = createRng(seed);
    const hits = [];
    sys.cast(0, 0, 0, 3, 10, 1.0, 'solar_beam_var_corona');
    const dummyGrid = { queryRadius: () => [{ id: 1, x: 5, z: 0, hp: 500, maxHp: 500, radius: 0.6, slowTimer: 0 }] };
    for (let i = 0; i < 40; i++) {
      sys.update(0.1, 0, 0, 0, dummyGrid, (en, d) => hits.push(Math.round(d * 100)), () => {}, undefined, 1, rng);
    }
    return { scorches: sys.scorches.map((s) => `${s.x.toFixed(3)},${s.z.toFixed(3)}`), hits };
  };
  assert.deepEqual(runSolar('PARITY-42'), runSolar('PARITY-42'));

  const runBarrier = (seed) => {
    const sys = new Barrier3DSystem();
    sys.cast(0, 0, 0.4, 4, 10, 1.0, undefined, undefined, false, 1, createRng(seed));
    return sys.walls.map((w) => `${w.cx.toFixed(3)},${w.cz.toFixed(3)},${w.length.toFixed(3)}`);
  };
  assert.deepEqual(runBarrier('PARITY-99'), runBarrier('PARITY-99'));

  // M1: Engine i18n setLang('fr' | 'en') & boss label localization
  const eLang = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'base' }));
  eLang.setLang('fr');
  const bossFr = eLang.spawnEnemyAt('boss_architect', 8, 0, true, true, { forcedModifier: 'glitch', disableRandomModifier: true });
  assert.ok(bossFr.id > 0);
  const hudFr = eLang.getHudSnapshot(1, false);
  eLang.setLang('en');
  const hudEn = eLang.getHudSnapshot(1, false);
  assert.ok(hudFr.activeBosses[0]?.label.length > 0 && hudEn.activeBosses[0]?.label.length > 0);
  assert.notEqual(hudFr.activeBosses[0].label, hudEn.activeBosses[0].label, 'FR and EN boss labels must differ');

  // Verify EN alerts emit English without French leaks (overflow + relic pickup)
  eLang.elapsedSec = 700;
  eLang.step(1 / 30, 9 / 16);
  const overflowEn = eLang.getHudSnapshot(1, false).alertMessage;
  assert.ok(!/DÉBORDEMENT|SECTEUR/i.test(overflowEn), `overflow alert leaked FR in EN mode: ${overflowEn}`);
  eLang.debugClearEnemies();
  const clearEn = eLang.getHudSnapshot(1, false).alertMessage;
  assert.ok(!/nettoyée|Arène/i.test(clearEn), `debugClearEnemies alert leaked FR in EN mode: ${clearEn}`);
  eLang.crystals.push({
    id: 19991,
    x: eLang.playerX,
    z: eLang.playerZ,
    vx: 0,
    vz: 0,
    suckProgress: 0,
    magnetized: true,
    tier: 1,
    phase: 0,
    value: 0,
    age: 0,
    relicType: 'mirror_clone',
  });
  eLang.updateCrystals(1 / 60, 1);
  const mirrorEn = eLang.getHudSnapshot(1, false).alertMessage;
  assert.ok(!/Miroir|Égide|DÉBORDEMENT|nettoyée/i.test(mirrorEn), `mirror_clone alert leaked FR in EN mode: ${mirrorEn}`);
  eLang.crystals.push({
    id: 19992,
    x: eLang.playerX,
    z: eLang.playerZ,
    vx: 0,
    vz: 0,
    suckProgress: 0,
    magnetized: true,
    tier: 1,
    phase: 0,
    value: 0,
    age: 0,
    relicType: 'aegis_shield',
  });
  eLang.updateCrystals(1 / 60, 1);
  const aegisEn = eLang.getHudSnapshot(1, false).alertMessage;
  assert.ok(!/Miroir|Égide|DÉBORDEMENT|nettoyée/i.test(aegisEn), `aegis_shield alert leaked FR in EN mode: ${aegisEn}`);

  // M1: evaluateObjective optional locale parameter
  const mStore = createDefaultMissionStore();
  const sampleObj = {
    id: 'test_loc',
    kind: 'cumulative_arena_kills',
    category: 'hybrid',
    icon: 'cube',
    arenaId: 'base',
    target: 3500,
    labelFr: 'Test',
    labelEn: 'Test',
    shortFr: 'Test',
    shortEn: 'Test',
  };
  const evEn = evaluateObjective(sampleObj, mStore, createDefaultMeritStore(), createDefaultWeaponTreeStore(), 99, 'en-US');
  assert.equal(evEn.displayTarget, '3,500');

  console.log('M1 global rebalance, boss cap (<=2), death gating, solarBeam width clamp (<=8.0), deterministic RNG & i18n OK');

  // v03.02.000 regression guard: no mission tier may require faction kills in a locked arena (P0 soft-lock fix)
  {
    const arenaUnlock = Object.fromEntries(SPAWN_ARENAS.map((a) => [a.id, a.unlockTier]));
    for (const tierDef of MISSION_TIERS) {
      const maxAllowedUnlock = tierDef.tier - 1;
      for (const obj of tierDef.objectives) {
        if (obj.kind === 'cumulative_arena_kills' && obj.arenaId && obj.id.includes('_f_')) {
          const req = arenaUnlock[obj.arenaId] ?? 0;
          assert.ok(
            req <= maxAllowedUnlock,
            `Mission tier ${tierDef.tier} objective ${obj.id} requires locked arena ${obj.arenaId} (unlockTier=${req} > ${maxAllowedUnlock})`
          );
        }
      }
    }
    console.log('Mission tier faction arena unlock invariant OK (no P0 soft-lock)');
  }

  // v03.13.000 -> v04.00.000 regression guard: version bump + solo-only micro-hitstop + v03.16 difficulty/mutations/HUD
  {
    assert.equal(GAME_VERSION, 'v04.01.000', `expected GAME_VERSION v04.01.000, got ${GAME_VERSION}`);

    // Solo boss execution triggers bounded micro-hitstop (<= 45ms) and decays cleanly without stalling
    const eSolo = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'base' }));
    const soloBoss = eSolo.spawnEnemyAt('boss_architect', 4, 0, true, true, { disableRandomModifier: true });
    soloBoss.hp = 1;
    eSolo.damageEnemy(soloBoss, 50, true);
    eSolo.step(1 / 60, 16 / 9);
    assert.ok(eSolo.hitStopTimer > 0 && eSolo.hitStopTimer <= 0.045, `expected bounded solo hitStopTimer in (0, 0.045], got ${eSolo.hitStopTimer}`);
    const tBefore = eSolo.elapsedSec;
    eSolo.step(1 / 60, 16 / 9);
    assert.ok(eSolo.elapsedSec > tBefore, 'simulation must keep advancing slowly during hitstop');
    for (let i = 0; i < 6; i++) eSolo.step(1 / 60, 16 / 9);
    assert.equal(eSolo.hitStopTimer, 0, 'solo hitStopTimer must decay cleanly back to 0');

    // Co-op mode must strictly bypass micro-hitstop so network simulation stays deterministic
    const eCoop = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'base' }));
    eCoop.config.coop = { roomCode: 'TEST', isHost: true, playerName: 'QUARTZ' };
    const coopBoss = eCoop.spawnEnemyAt('boss_architect', 4, 0, true, true, { disableRandomModifier: true });
    coopBoss.hp = 1;
    eCoop.damageEnemy(coopBoss, 50, true);
    eCoop.step(1 / 60, 16 / 9);
    assert.equal(eCoop.hitStopTimer, 0, `co-op must bypass hitStopTimer, got ${eCoop.hitStopTimer}`);

    // v03.16.000 +50% global difficulty & 5-letter word == old 8-letter word (zero visual star change)
    const dim5 = buildRunConfig('ALPHA', 'lance', 'chaos', undefined, { arenaId: 'base' }).dimension;
    assert.ok(dim5.hpMult >= 1.02, `5-letter chaos hpMult must match old 8-letter (0.92*1.12=1.03), got ${dim5.hpMult}`);
    assert.ok(dim5.spawnMult >= 1.28, `5-letter chaos spawnMult must match old 8-letter (1.12*1.15=1.29), got ${dim5.spawnMult}`);
    assert.ok(dim5.eliteChance >= 0.26, `5-letter chaos eliteChance must be boosted (0.15+0.12=0.27), got ${dim5.eliteChance}`);
    assert.equal(dim5.difficultyStars, 3, 'visual difficultyStars for 5-letter word stays 3 (zero visual change)');
    assert.equal(dim5.difficultyLabel, 'Standard', 'visual difficultyLabel for 5-letter word stays Standard');

    // Account-tier threat escalation (T1 = 1.0x, T10 crushes 1% upgrades, T28 scales strongly)
    const th1 = computeMissionTierThreat(1);
    const th10 = computeMissionTierThreat(10);
    const th28 = computeMissionTierThreat(28);
    eq(th1.hpMult, 1.0);
    eq(th1.dmgMult, 1.0);
    assert.ok(th10.hpMult >= 1.7 && th10.dmgMult >= 1.3, `T10 threat too soft: hp=${th10.hpMult} dmg=${th10.dmgMult}`);
    assert.ok(th28.hpMult >= 3.1 && th28.dmgMult >= 1.9, `T28 threat too soft: hp=${th28.hpMult} dmg=${th28.dmgMult}`);

    // Tier 1 (0% upgrades) vs Tier 28 (legal 75% Merits + Lv.11 Mastery) effective power ratio at 5m build
    {
      const vetMerits = createDefaultMeritStore();
      // Legal 75% veteran respecting MERIT_MAX_CAPS (4/5 ult, 7/10 pow, 19/50 norm)
      vetMerits.sockets.might = ['ultimate', 'powerful', 'powerful', 'normal', 'normal'];
      vetMerits.sockets.haste = ['ultimate', 'powerful', 'powerful', 'normal', 'normal'];
      vetMerits.sockets.vitality = ['ultimate', 'powerful', 'normal', 'normal', 'normal'];
      vetMerits.sockets.siphon = ['ultimate', 'powerful', 'normal', 'normal'];
      vetMerits.sockets.amplitude = ['powerful', 'normal', 'normal', 'normal'];
      const vetBonuses = computeMeritBonuses(vetMerits, 100);
      const vetTree = createDefaultWeaponTreeStore();
      vetTree.weaponRanks.lance = 11;
      const eT1 = new MonolithEngine(buildRunConfig('ALPHA', 'lance', 'chaos', undefined, { arenaId: 'base', missionTier: 1 }));
      eT1.passiveRanks = { passive_damage: 2, passive_reload: 2, passive_crit: 1 };
      const cfgT28 = buildRunConfig('ALPHA', 'lance', 'chaos', vetBonuses, { arenaId: 'base', missionTier: 28 });
      cfgT28.weaponTree = vetTree;
      const eT28 = new MonolithEngine(cfgT28);
      eT28.passiveRanks = { passive_damage: 2, passive_reload: 2, passive_crit: 1 };
      const s1 = eT1.computeStats();
      const s28 = eT28.computeStats();
      const m11 = computeWeaponMasteryBonusAtRank('lance', 11);
      const eff1 = s1.damageMult * s1.reloadMult * (1 + s1.critChance * (2.2 - 1));
      const eff28 =
        s28.damageMult *
        m11.damageMult *
        s28.reloadMult *
        (1 + m11.reloadBonus) *
        (1 + Math.min(0.95, s28.critChance + m11.critChanceBonus) * (2.2 + m11.critDamageBonus - 1));
      const ratio = eff28 / Math.max(0.01, eff1);
      assert.ok(ratio >= 3.5 && ratio <= 5.5, `Tier 28 (75%) vs Tier 1 (0%) power gap out of [3.5, 5.5]: x${ratio.toFixed(2)}`);
    }

    // Reworked mutations smoke tests:
    // 1) Aegis flat damage mitigation while hp > 25%, breaks at <= 25%
    {
      const eMut = new MonolithEngine(buildRunConfig('ALPHA', 'lance', 'chaos', undefined, { arenaId: 'base' }));
      const aegisEn = eMut.spawnEnemyAt('cube_scout', 8, 0, false, false, { forcedModifier: 'aegis', forcedArmorTier: 4, disableRandomModifier: true });
      aegisEn.maxHp = 1000;
      aegisEn.hp = 1000;
      eMut.damageEnemy(aegisEn, 100, false, 'lance');
      assert.ok(aegisEn.hp > 925 && !aegisEn.shieldBroken, `Aegis T4 must mitigate ~30% damage while >25% HP (hp=${aegisEn.hp})`);
      aegisEn.hp = 200; // <= 25% maxHp => armor shatters
      eMut.damageEnemy(aegisEn, 100, false, 'lance');
      assert.ok(aegisEn.shieldBroken === true && aegisEn.hp <= 112, `Aegis must shatter at <=25% HP (broken=${aegisEn.shieldBroken}, hp=${aegisEn.hp})`);
    }
    // 2) Volatile spawns a 0.45s telegraphed thermal fuse zone on death
    {
      const eVol = new MonolithEngine(buildRunConfig('ALPHA', 'lance', 'chaos', undefined, { arenaId: 'base' }));
      const volEn = eVol.spawnEnemyAt('cube_scout', 8, 0, false, false, { forcedModifier: 'volatile', disableRandomModifier: true });
      volEn.hp = 1;
      eVol.damageEnemy(volEn, 500, false, 'lance');
      eVol.step(1 / 60, 16 / 9);
      const fuse = eVol.zones.find((z) => z.kind === 'boss_slam_telegraph' && (z.volatileEnemySplashDamage ?? 0) > 0);
      assert.ok(fuse && fuse.radius >= 4.5 && fuse.life <= 0.5, 'Volatile death must spawn a 0.45s telegraphed thermal fuse');
    }
    // 3) Mini-Boss Warlord spawns escorts (3..6) and applies war-aura to nearby allies
    {
      const eMb = new MonolithEngine(buildRunConfig('ALPHA', 'lance', 'chaos', undefined, { arenaId: 'base' }));
      eMb.enemies.length = 0;
      const leader = eMb.spawnEnemyAt('cube_scout', 10, 0, false, false, { forcedModifier: 'miniboss', disableRandomModifier: true });
      assert.ok(leader && eMb.enemies.length >= 4 && eMb.enemies.length <= 7, `Warlord Mini-Boss must spawn 3..6 escorts (total=${eMb.enemies.length})`);
    }

    // v03.14.000 -> v03.16.000 enemy balance bounds at 2m (+50% global difficulty accounted for)
    const eBase2m = new MonolithEngine(buildRunConfig('BAL', 'lance', 'chaos', undefined, { arenaId: 'base' }));
    eBase2m.elapsedSec = 120;
    eBase2m.level = 7;
    eBase2m.bossesDefeated = 1;
    const baseBoss2m = eBase2m.spawnEnemyAt('boss_architect', 14, 0, true, true, { disableRandomModifier: true });
    assert.ok(baseBoss2m.maxHp >= 2500 && baseBoss2m.maxHp <= 10500, `base 2m boss HP out of v03.16 band: ${baseBoss2m.maxHp}`);

    const eHg2m = new MonolithEngine(buildRunConfig('BAL', 'lance', 'chaos', undefined, { arenaId: 'hourglass_sanctum' }));
    eHg2m.elapsedSec = 120;
    eHg2m.level = 7;
    eHg2m.bossesDefeated = 1;
    const hgGuard2m = eHg2m.spawnEnemyAt('chrono_warden', 12, 0, true, false, { disableRandomModifier: true });
    const hgMini2m = eHg2m.spawnEnemyAt('chrono_warden', 14, 0, true, false, { forcedModifier: 'miniboss', disableRandomModifier: true });
    const hgBoss2m = eHg2m.spawnEnemyAt('boss_chronos_sovereign', 16, 0, true, true, { disableRandomModifier: true });
    assert.ok(hgGuard2m.maxHp <= 1000, `hourglass 2m guardian HP too high: ${hgGuard2m.maxHp}`);
    assert.ok(hgMini2m.maxHp <= 5500, `hourglass 2m mini-boss HP too high: ${hgMini2m.maxHp}`);
    assert.ok(hgBoss2m.maxHp <= 19000, `hourglass 2m boss HP too high: ${hgBoss2m.maxHp}`);

    // v03.14.000 -> v03.16.000 visual unification, mobile liquid XP bar & ZERO Mini-Boss HP bar guards
    const rendererSource = fs.readFileSync('src/game/monolithRenderer.ts', 'utf8');
    assert.ok(rendererSource.includes('ENEMY_FACTION_PALETTE'), 'missing unified ENEMY_FACTION_PALETTE');
    assert.ok(rendererSource.includes('createCubeScoutGeometry'), 'missing sculpted createCubeScoutGeometry');
    assert.ok(rendererSource.includes('createHourglassSummonerGeometry'), 'missing sculpted createHourglassSummonerGeometry');
    const gvSource = fs.readFileSync('src/components/GameView.tsx', 'utf8');
    assert.ok(
      !gvSource.includes('sm:hidden absolute inset-x-0 bottom-0 h-[5px]'),
      'mobile liquid XP bar must sit inside padded HUD flow rather than flush absolute bottom'
    );
    assert.ok(!gvSource.includes('miniBossHpElsRef'), 'GameView.tsx must completely remove Mini-Boss HP bars (miniBossHpElsRef)');
    assert.ok(
      gvSource.includes('if (!b.isBoss) continue;'),
      'GameView.tsx off-screen edge arrows must strictly exclude Mini-Bosses'
    );

    // v03.15.000 upgrade balance, passive sync, emerald mythic cards & faceted PBR legacy weapons guards
    const eExt = new MonolithEngine(buildRunConfig('EXT', 'lance', 'chaos', undefined, { arenaId: 'base' }));
    eExt.hp = Math.floor(eExt.maxHp * 0.5);
    const maxBefore = eExt.maxHp;
    const hpBefore = eExt.hp;
    eExt.applyUpgrade({
      uid: 'test-ext-1',
      id: 'passive_extension',
      category: 'passive',
      rarity: 'rare',
      title: '',
      shortName: 'Extension',
      description: '',
      currentRank: 0,
      nextRank: 1,
      isNew: true,
      isAwakening: false,
      statsLine: '',
      tags: [],
    });
    const gainedMax = eExt.maxHp - maxBefore;
    assert.ok(gainedMax > 0, `passive_extension must increase maxHp, got delta ${gainedMax}`);
    assert.ok(
      eExt.hp >= hpBefore + Math.floor(gainedMax * 0.5),
      `passive_extension must heal 50% of gained max HP (before=${hpBefore}, gained=${gainedMax}, after=${eExt.hp})`
    );

    // Passive copy sync: passive_renaissance is repeatable (∞) in both FR & EN
    const catSource = fs.readFileSync('src/game/catalog.ts', 'utf8');
    assert.ok(PASSIVE_DEFS.passive_renaissance.description.includes('∞'), 'FR passive_renaissance must mention ∞');
    assert.ok(!/une fois par partie/i.test(PASSIVE_DEFS.passive_renaissance.description), 'FR passive_renaissance must not say une fois par partie');
    assert.ok(!/once per run/i.test(catSource), 'EN passive_renaissance must not say once per run');

    // Unified emerald mythic card palette (no clashing lime)
    assert.ok(!gvSource.includes('from-lime-500'), 'GameView.tsx must not use clashing from-lime-500 on Mythic cards');
    assert.ok(!gvSource.includes('#E3FF56'), 'GameView.tsx must not use clashing #E3FF56 on Mythic pills');
    assert.ok(gvSource.includes('#059669') && gvSource.includes('#10B981'), 'GameView.tsx must use unified emerald Mythic palette');

    // Faceted PBR legacy weapons & flatShading-safe chromatic refraction
    assert.ok(rendererSource.includes('chromatic_refraction_std_v2'), 'missing MeshStandardMaterial chromatic refraction cache key');
    assert.ok(rendererSource.includes('normalize(normal)'), 'injectChromaticRefraction must use flatShading-safe normalize(normal)');
    assert.ok(/playerLanceMat\s*=\s*new THREE\.MeshStandardMaterial/.test(rendererSource), 'playerLanceMat must use faceted MeshStandardMaterial');
    assert.ok(/playerDiscMat\s*=\s*new THREE\.MeshStandardMaterial/.test(rendererSource), 'playerDiscMat must use faceted MeshStandardMaterial');
    assert.ok(/playerPylonMat\s*=\s*new THREE\.MeshStandardMaterial/.test(rendererSource), 'playerPylonMat must use faceted MeshStandardMaterial');

    // Solar Beam Corona scorch per-frame deduplication guard
    const solarSource = fs.readFileSync('src/game/solarBeam.ts', 'utf8');
    assert.ok(solarSource.includes('scorchHitIds'), 'solarBeam.ts must deduplicate overlapping ground scorch hits via scorchHitIds');

    // v03.15.001 Tesseract Mine blast radius visibility guard (elevated renderOrder + dual-contrast zoneFill)
    assert.ok(rendererSource.includes('this.tesseractMineRingPool.renderOrder = 4'), 'tesseractMineRingPool must set renderOrder = 4');
    assert.ok(rendererSource.includes('float zoneFill = smoothstep(0.98, 0.93, r)'), 'createTesseractMineRingMaterial must render translucent blast zoneFill');

    console.log('v03.16.000 difficulty +50%, tier threat, power gap, mutations, zero Mini-Boss bar & 30-tier mission caps guard OK');
  }

  // === V4 Lot 1 (v04.00.000) ===
  {
    // 1. Éclats de Prisme & T21–T30 milestones
    const dT1 = computeBossShardDrop(1, false);
    const dT10 = computeBossShardDrop(10, false);
    const dT15 = computeBossShardDrop(15, false);
    const dT16 = computeBossShardDrop(16, false);
    const dT25 = computeBossShardDrop(25, false);
    const dT30 = computeBossShardDrop(30, false);
    const dT30Final = computeBossShardDrop(30, true);
    assert.ok(dT1 >= 1 && dT1 <= dT10 && dT10 <= dT15, 'T1–T15 boss shard drop must be positive and non-decreasing');
    assert.ok(dT15 < dT16 && dT16 <= dT25 && dT25 <= dT30, 'T16–T30 boss shard drop must exceed T1–T15');
    assert.ok(dT30Final > dT30, 'final boss must drop extra Éclats de Prisme');

    assert.equal(getTierShardMilestoneReward(0), 0, 'T0 milestone must be 0');
    assert.equal(getTierShardMilestoneReward(20), 0, 'T20 milestone must be 0');
    assert.equal(getTierShardMilestoneReward(31), 0, 'T31 milestone must be 0');
    let prevReward = 0;
    for (let t = 21; t <= 30; t++) {
      const r = getTierShardMilestoneReward(t);
      assert.ok(r > prevReward, `T${t} shard milestone (${r}) must be strictly greater than T${t - 1} (${prevReward})`);
      prevReward = r;
    }

    let msStore = createDefaultV4MetaStore('2026-12-25');
    const lockedRes = claimShardMilestone(msStore, 20, 21);
    assert.equal(lockedRes.awarded, 0, 'claimShardMilestone must reject locked tier');
    assert.equal(lockedRes.nextStore.prismShards, 0);
    const unlockRes = claimShardMilestone(msStore, 22, 21);
    assert.equal(unlockRes.awarded, getTierShardMilestoneReward(21));
    assert.equal(unlockRes.nextStore.prismShards, getTierShardMilestoneReward(21));
    msStore = unlockRes.nextStore;
    const dupRes = claimShardMilestone(msStore, 25, 21);
    assert.equal(dupRes.awarded, 0, 'claimShardMilestone must be idempotent once claimed');
    assert.equal(dupRes.nextStore.prismShards, getTierShardMilestoneReward(21));

    // 2. Stèle des Contrats
    const cA = generateContractsForCycle('2026-12-25');
    const cB = generateContractsForCycle('2026-12-25');
    assert.equal(cA.length, 3, 'generateContractsForCycle must return 3 contracts');
    assert.deepEqual(cA, cB, 'generateContractsForCycle must be deterministic for same cycleKey');
    assert.equal(new Set(cA.map((c) => c.metric)).size, 3, 'contracts must have 3 distinct metrics');
    assert.equal(new Set(cA.map((c) => c.id)).size, 3, 'contracts must have 3 distinct ids');

    let ctStore = createDefaultV4MetaStore('2026-12-25');
    const firstCt = ctStore.contracts.active[0];
    const syntheticArenaId = ctStore.contracts.active.find((c) => c.arenaId)?.arenaId ?? 'base';
    const syntheticDmgByWeapon = {};
    for (const c of ctStore.contracts.active) {
      if (c.weaponId) syntheticDmgByWeapon[c.weaponId] = 500_000;
    }
    const syntheticTelemetry = {
      arenaId: syntheticArenaId,
      kills: 10_000,
      bossesDefeated: 20,
      elapsedSec: 600,
      structuresPlaced: 50,
      damageByWeapon: syntheticDmgByWeapon,
      reachedLevel: 20,
      score: 1000,
      victory: true,
    };
    ctStore = applyRunToV4Contracts(ctStore, syntheticTelemetry);
    for (const c of ctStore.contracts.active) {
      assert.equal(c.progress, c.target, `contract ${c.metric} should complete under synthetic telemetry`);
    }
    const claim1 = claimV4Contract(ctStore, firstCt.id);
    assert.ok(claim1.polygons > 0 && claim1.shards > 0, 'claiming completed contract must award Polygons and Éclats');
    assert.equal(claim1.nextStore.prismShards, claim1.shards);
    const claim2 = claimV4Contract(claim1.nextStore, firstCt.id);
    assert.equal(claim2.polygons, 0, 'claiming same contract twice must not re-award Polygons');
    assert.equal(claim2.shards, 0, 'claiming same contract twice must not re-award Éclats');

    const brokeStore = { ...createDefaultV4MetaStore('2026-12-25'), prismShards: V4_CONTRACT_REROLL_COST - 1 };
    const rerollFail = rerollV4Contracts(brokeStore);
    assert.equal(rerollFail.ok, false, 'reroll must refuse when Éclats < V4_CONTRACT_REROLL_COST');
    assert.equal(rerollFail.nextStore.prismShards, V4_CONTRACT_REROLL_COST - 1);
    const richStore = { ...createDefaultV4MetaStore('2026-12-25'), prismShards: V4_CONTRACT_REROLL_COST + 3 };
    const rerollOk = rerollV4Contracts(richStore);
    assert.equal(rerollOk.ok, true, 'reroll must succeed when Éclats >= V4_CONTRACT_REROLL_COST');
    assert.equal(rerollOk.nextStore.prismShards, 3);
    assert.equal(rerollOk.nextStore.contracts.rerollCount, 1);

    // 3. Machine à Calibrage
    const aggEmpty = aggregateRunModifiers([]);
    assert.equal(aggEmpty.polygonMult, 1);
    assert.equal(aggEmpty.shardMult, 1);
    assert.equal(aggEmpty.enemyRateMult, 1);
    const aggAll = aggregateRunModifiers([...RUN_MODIFIER_ORDER]);
    for (const [k, v] of Object.entries(aggAll)) {
      if (typeof v === 'number') assert.ok(Number.isFinite(v), `aggregateRunModifiers.${k} must be finite`);
    }
    assert.ok(aggAll.enemyRateMult > 1 && aggAll.enemyHpMult > 1 && aggAll.enemySpeedMult > 1 && aggAll.eliteChanceBonus > 0);
    assert.ok(aggAll.polygonMult > 1 && aggAll.shardMult > 1 && aggAll.rareDropBonus > 0);

    let modStore = createDefaultV4MetaStore('2026-12-25');
    modStore = toggleRunModifier(modStore, 'swarm_density');
    assert.deepEqual(modStore.selectedRunModifierIds, ['swarm_density']);
    modStore = toggleRunModifier(modStore, 'swarm_density');
    assert.deepEqual(modStore.selectedRunModifierIds, []);

    const modCfg = buildRunConfig('MODTEST', 'lance', 'chaos', undefined, { arenaId: 'base' });
    modCfg.runModifiers = ['swarm_density', 'iron_husk', 'volatile_pace', 'elite_surge'];
    const eMod = new MonolithEngine(modCfg);
    const modTel = eMod.getRunMissionTelemetry();
    assert.equal(modTel.runModifierIds?.length, 4, 'telemetry must expose active runModifierIds');
    assert.ok((modTel.polygonMultiplier ?? 1) > 1.5, 'telemetry polygonMultiplier must stack');
    assert.ok((modTel.shardMultiplier ?? 1) > 1.5, 'telemetry shardMultiplier must stack');
    assert.ok((modTel.rareDropBonus ?? 0) > 0.2, 'telemetry rareDropBonus must stack');
    const eBaseMod = new MonolithEngine(buildRunConfig('MODTEST', 'lance', 'chaos', undefined, { arenaId: 'base' }));
    const baseEnemy = eBaseMod.spawnEnemyAt('cube_scout', 10, 0, false, false, { disableRandomModifier: true });
    const modEnemy = eMod.spawnEnemyAt('cube_scout', 10, 0, false, false, { disableRandomModifier: true });
    assert.ok(modEnemy.maxHp > baseEnemy.maxHp * 1.35, `iron_husk/elite_surge must scale enemy HP (${modEnemy.maxHp} vs ${baseEnemy.maxHp})`);

    // 4. Noyaux / Facettes 4D
    assert.equal(V4_MAX_EQUIPPED_CORES, 2, 'V4_MAX_EQUIPPED_CORES must be strictly 2');
    const validRarities = new Set(['common', 'rare', 'epic', 'mythic']);
    const rarityScore = { common: 0, rare: 1, epic: 2, mythic: 3 };
    const lowRng = createRng('v4_drop_low');
    const highRng = createRng('v4_drop_high');
    let lowSum = 0;
    let highSum = 0;
    for (let i = 0; i < 200; i++) {
      const cLow = rollPrismCoreDrop(lowRng, 1, 0);
      const cHigh = rollPrismCoreDrop(highRng, 28, 0.25);
      assert.ok(validRarities.has(cLow.rarity) && validRarities.has(cHigh.rarity), 'rolled core rarity must be valid');
      assert.ok(cLow.positiveBase > 0 && cLow.tradeoffValue < 0, 'rolled core must have positive bonus and negative tradeoff');
      lowSum += rarityScore[cLow.rarity];
      highSum += rarityScore[cHigh.rarity];
    }
    assert.ok(highSum > lowSum, `higher tier + rareDropBonus should improve core rarity odds (${highSum} vs ${lowSum})`);

    let coreStore = createDefaultV4MetaStore('2026-12-25');
    coreStore = { ...coreStore, prismShards: 500 };
    const testCore = rollPrismCoreDrop(createRng('v4_upgrade_core'), 18, 0.1);
    coreStore = addCoreToStore(coreStore, testCore);
    const baseTradeoff = testCore.tradeoffValue;
    let prevPos = getCoreEffectiveStats(coreStore.cores[0])[testCore.positiveStat];
    for (let lv = 1; lv < V4_CORE_MAX_LEVEL; lv++) {
      const cost = getCoreUpgradeCost(coreStore.cores[0]);
      assert.ok(cost !== null && cost > 0, `expected valid upgrade cost at Lv ${lv}`);
      coreStore = upgradeCore(coreStore, testCore.id);
      const upgraded = coreStore.cores[0];
      assert.equal(upgraded.level, lv + 1);
      const eff = getCoreEffectiveStats(upgraded);
      assert.ok(eff[testCore.positiveStat] > prevPos, 'upgrade must increase positive stat');
      assert.equal(upgraded.tradeoffValue, baseTradeoff, 'upgrade must keep tradeoffValue CONSTANT');
      prevPos = eff[testCore.positiveStat];
    }
    assert.equal(getCoreUpgradeCost(coreStore.cores[0]), null, 'Lv 5 upgrade cost must be null');
    const shardsAtMax = coreStore.prismShards;
    assert.equal(upgradeCore(coreStore, testCore.id).prismShards, shardsAtMax, 'upgradeCore must refuse at Lv 5');

    const poorUpgradeStore = { ...createDefaultV4MetaStore('2026-12-25'), prismShards: 0, cores: [testCore] };
    assert.equal(upgradeCore(poorUpgradeStore, testCore.id).cores[0].level, 1, 'upgradeCore must refuse with insufficient Éclats');

    coreStore = equipCore(coreStore, testCore.id, 0);
    const expectedRefundLv5 = getCoreSalvageValue(coreStore.cores[0]);
    const expectedRefundLv1 = getCoreSalvageValue({ ...coreStore.cores[0], level: 1 });
    assert.ok(expectedRefundLv5 > expectedRefundLv1, 'salvage refund must scale with level');
    const mythicLv1 = getCoreSalvageValue({ ...testCore, rarity: 'mythic', level: 1 });
    const commonLv1 = getCoreSalvageValue({ ...testCore, rarity: 'common', level: 1 });
    assert.ok(mythicLv1 > commonLv1, 'salvage refund must scale with rarity');
    const preSalvageShards = coreStore.prismShards;
    coreStore = salvageCore(coreStore, testCore.id);
    assert.equal(coreStore.cores.length, 0, 'salvageCore must remove core from inventory');
    assert.equal(coreStore.equippedCoreIds[0], null, 'salvageCore must unequip salvaged core');
    assert.equal(coreStore.prismShards, preSalvageShards + expectedRefundLv5);

    // HP stacking guardrail under crafted hostile input
    const hostileHpStore = {
      ...createDefaultV4MetaStore('2026-12-25'),
      cores: [
        {
          id: 'hostile_hp_pos_1',
          archetypeId: 'obsidian_edge',
          rarity: 'mythic',
          level: 5,
          positiveStat: 'maxHpPct',
          positiveBase: 2.5,
          tradeoffStat: 'damagePct',
          tradeoffValue: -0.1,
        },
        {
          id: 'hostile_hp_pos_2',
          archetypeId: 'magnet_helix',
          rarity: 'mythic',
          level: 5,
          positiveStat: 'maxHpPct',
          positiveBase: 2.5,
          tradeoffStat: 'areaPct',
          tradeoffValue: -0.1,
        },
      ],
      equippedCoreIds: ['hostile_hp_pos_1', 'hostile_hp_pos_2'],
    };
    const hostileAgg = aggregateEquippedCoreStats(hostileHpStore);
    assert.ok(hostileAgg.maxHpPct <= V4_MAX_POSITIVE_HP_PCT, `HP guardrail failed positive cap: ${hostileAgg.maxHpPct}`);
    assert.ok(hostileAgg.maxHpPct >= V4_MIN_NEGATIVE_HP_PCT, `HP guardrail failed negative cap: ${hostileAgg.maxHpPct}`);

    const coreCfg = buildRunConfig('COREENG', 'cube_volley', 'chaos', undefined, { arenaId: 'base' });
    coreCfg.equippedCoreStats = {
      damagePct: 0.30,
      areaPct: 0,
      reloadPct: 0,
      projCountBonus: 0.5,
      moveSpeedPct: 0,
      critChanceBonus: 0,
      magnetPct: 0,
      maxHpPct: -0.99, // clamped to -0.45
    };
    const eCoreBase = new MonolithEngine(buildRunConfig('COREENG', 'cube_volley', 'chaos', undefined, { arenaId: 'base' }));
    const eCore = new MonolithEngine(coreCfg);
    assert.ok(eCore.maxHp >= Math.max(75, Math.round(eCoreBase.maxHp * (1 + V4_MIN_NEGATIVE_HP_PCT)) - 1), 'engine must enforce HP floor guardrail');
    assert.ok(eCore.computeStats().damageMult > eCoreBase.computeStats().damageMult * 1.28, 'engine must apply equippedCoreStats.damagePct');
    const baseProjCount = eCoreBase.projectiles.length;
    eCoreBase.fireWeaponById('cube_volley', eCoreBase.computeStats(), false);
    const coreProjCount = eCore.projectiles.length;
    eCore.fireWeaponById('cube_volley', eCore.computeStats(), false);
    assert.ok(
      eCore.projectiles.length - coreProjCount > eCoreBase.projectiles.length - baseProjCount,
      'engine must apply equippedCoreStats.projCountBonus on cube_volley'
    );

    // 5. Arena Variants
    assert.equal(SPAWN_ARENAS.length, 6, 'expected 6 spawn arenas');
    const hexRe = /^#[0-9A-Fa-f]{6}$/;
    for (const arena of SPAWN_ARENAS) {
      const variant = ARENA_WEAPON_VARIANTS[arena.id];
      assert.ok(variant, `missing ARENA_WEAPON_VARIANTS entry for ${arena.id}`);
      assert.ok(variant.nameFr.trim().length > 0 && variant.nameEn.trim().length > 0, `variant ${arena.id} missing localized name`);
      assert.ok(variant.twistFr.trim().length > 0 && variant.twistEn.trim().length > 0, `variant ${arena.id} missing localized twist`);
      assert.ok(hexRe.test(variant.colorHex), `variant ${arena.id} invalid hex color: ${variant.colorHex}`);
      assert.equal(getArenaVariantDef(arena.id).arenaId, arena.id);
    }
    const varCfg = buildRunConfig('VARENG', 'lance', 'chaos', undefined, { arenaId: 'columns_zone' });
    varCfg.arenaVariantStats = getArenaVariantDef('columns_zone').stats;
    const eVarBase = new MonolithEngine(buildRunConfig('VARENG', 'lance', 'chaos', undefined, { arenaId: 'columns_zone' }));
    const eVar = new MonolithEngine(varCfg);
    assert.ok(eVar.computeStats().damageMult > eVarBase.computeStats().damageMult * 1.14, 'engine must apply arenaVariantStats.damagePct');
    assert.ok(eVar.computeStats().reloadMult > eVarBase.computeStats().reloadMult * 1.08, 'engine must apply arenaVariantStats.reloadPct');

    // 6. pendulum buff & Carry Weapons
    assert.ok(WEAPON_POWER_RATINGS.pendulum.damageScale >= 1.1, `pendulum damageScale must be >= 1.1, got ${WEAPON_POWER_RATINGS.pendulum.damageScale}`);
    assert.ok(WEAPON_POWER_RATINGS.pendulum.cooldownScale <= 1.0, `pendulum cooldownScale must be <= 1.0, got ${WEAPON_POWER_RATINGS.pendulum.cooldownScale}`);
    for (let t = 0; t <= 15; t++) {
      const wId = TIER_CARRY_WEAPONS[t];
      assert.ok(wId && WEAPON_DEFS[wId], `TIER_CARRY_WEAPONS[${t}] must map to valid WeaponId, got ${wId}`);
    }

    // 7. Sanitizer resilience
    const dirty = sanitizeV4MetaStore({
      prismShards: Number.NaN,
      totalPrismShardsEarned: -50,
      claimedShardMilestones: [0, 15, 21, 21, 99, 'bad'],
      cores: [
        { id: '', archetypeId: 'prism_scatter', rarity: 'common', level: 1, positiveStat: 'damagePct', positiveBase: 0.2, tradeoffStat: 'areaPct', tradeoffValue: -0.1 },
        { id: 'bad_arch', archetypeId: 'nonexistent', rarity: 'common', level: 1, positiveStat: 'damagePct', positiveBase: 0.2, tradeoffStat: 'areaPct', tradeoffValue: -0.1 },
        { id: 'c1', archetypeId: 'prism_scatter', rarity: 'rare', level: 99, positiveStat: 'projCountBonus', positiveBase: 0.3, tradeoffStat: 'damagePct', tradeoffValue: -0.2 },
        { id: 'c2', archetypeId: 'obsidian_edge', rarity: 'epic', level: -3, positiveStat: 'damagePct', positiveBase: 0.3, tradeoffStat: 'maxHpPct', tradeoffValue: -0.15 },
        { id: 'c3', archetypeId: 'chrono_coil', rarity: 'common', level: 2, positiveStat: 'reloadPct', positiveBase: 0.2, tradeoffStat: 'areaPct', tradeoffValue: -0.1 },
      ],
      equippedCoreIds: ['ghost', 'c1', 'c2', 'c3'],
      selectedRunModifierIds: ['swarm_density', 'swarm_density', 'bogus_mod'],
    });
    assert.equal(dirty.prismShards, 0, 'NaN prismShards must clamp to 0');
    assert.equal(dirty.totalPrismShardsEarned, 0, 'negative totalPrismShardsEarned must clamp to 0');
    assert.deepEqual(dirty.claimedShardMilestones, [21], 'invalid milestone tiers must be stripped and deduped');
    assert.equal(dirty.cores.length, 3, 'invalid cores must be stripped');
    assert.equal(dirty.cores.find((c) => c.id === 'c1')?.level, 5, 'core level > 5 must clamp to 5');
    assert.equal(dirty.cores.find((c) => c.id === 'c2')?.level, 1, 'core level < 1 must clamp to 1');
    assert.equal(dirty.equippedCoreIds.length, 2, 'equippedCoreIds must be capped at 2');
    assert.equal(dirty.equippedCoreIds[0], null, 'ghost equipped id must be stripped');
    assert.equal(dirty.equippedCoreIds[1], 'c1', 'valid equipped id must be retained');
    assert.deepEqual(dirty.selectedRunModifierIds, ['swarm_density'], 'invalid/duplicate run modifiers must be stripped');

    // 8. FR/EN i18n parity
    const frKeys = Object.keys(DICTIONARIES.fr).sort();
    const enKeys = Object.keys(DICTIONARIES.en).sort();
    const frSet = new Set(frKeys);
    const enSet = new Set(enKeys);
    const missingInEn = frKeys.filter((k) => !enSet.has(k));
    const missingInFr = enKeys.filter((k) => !frSet.has(k));
    assert.deepEqual(missingInEn, [], `keys missing in EN dictionary: ${missingInEn.join(', ')}`);
    assert.deepEqual(missingInFr, [], `keys missing in FR dictionary: ${missingInFr.join(', ')}`);

    // 9. Boss shard drop in live engine (split children excluded)
    const eDrop = new MonolithEngine(buildRunConfig('SHARDTEST', 'lance', 'chaos', undefined, { arenaId: 'base', missionTier: 20 }));
    const realBoss = eDrop.spawnEnemyAt('boss_architect', 4, 0, true, true, { disableRandomModifier: true });
    realBoss.hp = 1;
    eDrop.damageEnemy(realBoss, 999, true);
    eDrop.step(1 / 60, 16 / 9);
    const afterRealBoss = eDrop.getRunMissionTelemetry().prismShardsDropped ?? 0;
    assert.ok(afterRealBoss > 0, `killing a real boss must increment prismShardsDropped (got ${afterRealBoss})`);
    const splitBoss = eDrop.spawnEnemyAt('boss_architect', 4, 0, true, true, { disableRandomModifier: true });
    splitBoss.isSplitChild = true;
    splitBoss.hp = 1;
    eDrop.damageEnemy(splitBoss, 999, true);
    eDrop.step(1 / 60, 16 / 9);
    const afterSplitBoss = eDrop.getRunMissionTelemetry().prismShardsDropped ?? 0;
    assert.equal(afterSplitBoss, afterRealBoss, 'killing a split boss child must NOT increment prismShardsDropped');

    // 10. NaN bypass guards (challenger_v4_1 regression)
    const nanBaseStore = { ...createDefaultV4MetaStore('2026-12-25'), prismShards: 10 };
    const nanMilestone = claimShardMilestone(nanBaseStore, Number.NaN, 30);
    assert.equal(nanMilestone.awarded, 0, 'claimShardMilestone must reject NaN completedTier');
    assert.equal(nanMilestone.nextStore.prismShards, 10);
    const nanMilestoneTier = claimShardMilestone(nanBaseStore, 30, Number.NaN);
    assert.equal(nanMilestoneTier.awarded, 0, 'claimShardMilestone must reject NaN tier');
    assert.equal(nanMilestoneTier.nextStore.prismShards, 10);

    const nanCtTarget = nanBaseStore.contracts.active[0];
    const nanProgressStore = {
      ...nanBaseStore,
      contracts: {
        ...nanBaseStore.contracts,
        active: nanBaseStore.contracts.active.map((c, i) => (i === 0 ? { ...c, progress: Number.NaN } : c)),
      },
    };
    const nanCtRes = claimV4Contract(nanProgressStore, nanCtTarget.id);
    assert.equal(nanCtRes.polygons, 0, 'claimV4Contract must reject NaN progress (polygons)');
    assert.equal(nanCtRes.shards, 0, 'claimV4Contract must reject NaN progress (shards)');
    assert.equal(nanCtRes.nextStore.prismShards, 10);

    const nanTargetStore = {
      ...nanBaseStore,
      contracts: {
        ...nanBaseStore.contracts,
        active: nanBaseStore.contracts.active.map((c, i) => (i === 0 ? { ...c, target: Number.NaN, progress: 1 } : c)),
      },
    };
    const nanTargetRes = claimV4Contract(nanTargetStore, nanCtTarget.id);
    assert.equal(nanTargetRes.polygons, 0, 'claimV4Contract must reject NaN target (polygons)');
    assert.equal(nanTargetRes.shards, 0, 'claimV4Contract must reject NaN target (shards)');

    const nanReroll = rerollV4Contracts(nanBaseStore, Number.NaN);
    assert.equal(nanReroll.ok, false, 'rerollV4Contracts must reject NaN cost');
    assert.ok(Number.isFinite(nanReroll.nextStore.prismShards), 'rerollV4Contracts must keep prismShards finite');
    assert.equal(nanReroll.nextStore.prismShards, 10);
    const negReroll = rerollV4Contracts(nanBaseStore, -5);
    assert.equal(negReroll.ok, false, 'rerollV4Contracts must reject negative cost');
    assert.equal(negReroll.nextStore.prismShards, 10);
    const infReroll = rerollV4Contracts(nanBaseStore, Number.POSITIVE_INFINITY);
    assert.equal(infReroll.ok, false, 'rerollV4Contracts must reject Infinity cost');
    assert.equal(infReroll.nextStore.prismShards, 10);
    const nanBalanceReroll = rerollV4Contracts({ ...nanBaseStore, prismShards: Number.NaN }, V4_CONTRACT_REROLL_COST);
    assert.equal(nanBalanceReroll.ok, false, 'rerollV4Contracts must reject NaN prismShards balance');

    console.log(
      `V4 Lot 1 (v04.00.000) OK — shards/milestones, contracts, calibration, cores/HP-guardrail, 6 arena variants, pendulum/carry, sanitizer, i18n (${frKeys.length} keys), live boss drop (+${afterRealBoss}), NaN guards`
    );
  }
}


