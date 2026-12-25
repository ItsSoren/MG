import { MonolithEngine } from '../src/game/monolithEngine.ts';
import { buildRunConfig, WEAPON_DEFS, WEAPON_POWER_RATINGS } from '../src/game/catalog.ts';
import { SPAWN_ARENAS } from '../src/game/progression.ts';
import { gameAudio } from '../src/game/sound.ts';
import { GAME_VERSION } from '../src/game/version.ts';
import {
  aggregateEquippedCoreStats,
  aggregateRunModifiers,
  ARENA_WEAPON_VARIANTS,
  computeBossShardDrop,
  createDefaultV4MetaStore,
  generateContractsForCycle,
  getCoreEffectiveStats,
  getCoreSalvageValue,
  getCoreUpgradeCost,
  getTierShardMilestoneReward,
  RUN_MODIFIER_ORDER,
  V4_CORE_ARCHETYPES,
  V4_CORE_MAX_LEVEL,
  V4_MAX_POSITIVE_HP_PCT,
  V4_MIN_NEGATIVE_HP_PCT,
} from '../src/game/v4Meta.ts';

for (const k of Object.getOwnPropertyNames(Object.getPrototypeOf(gameAudio))) {
  if (k.startsWith('play')) gameAudio[k] = () => {};
}

const fmt = (n, d = 2) => Number(n).toFixed(d);

function measureWeaponDps(weaponId, rank, awakened, durationSec = 8) {
  const e = new MonolithEngine(buildRunConfig('AUDITV4', weaponId, 'chaos', undefined, { arenaId: 'base' }));
  e.weaponRanks[weaponId] = awakened ? WEAPON_DEFS[weaponId].maxRank : rank;
  e.enemies.length = 0;

  // Keep a small ring of durable dummy targets in weapon range to measure real engine DPS
  const targets = [];
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const tx = Math.cos(angle) * 6;
    const tz = Math.sin(angle) * 6;
    const en = e.spawnEnemyAt('cube_scout', tx, tz, false, false, { disableRandomModifier: true });
    en.maxHp = 1_000_000;
    en.hp = 1_000_000;
    en.speed = 0;
    en.vx = 0;
    en.vz = 0;
    targets.push(en);
  }

  let sweepTicks = 0;
  let sweepDone = false;
  const steps = Math.round(durationSec * 60);
  for (let i = 0; i < steps; i++) {
    // Keep player stationary & invulnerable and dummies pinned in range
    e.invulnTimer = 1;
    e.playerX = 0;
    e.playerZ = 0;
    for (let t = 0; t < targets.length; t++) {
      const en = targets[t];
      const angle = (t * Math.PI) / 2;
      en.x = Math.cos(angle) * 6;
      en.z = Math.sin(angle) * 6;
      en.vx = 0;
      en.vz = 0;
      en.hp = 1_000_000;
    }
    e.step(1 / 60, 16 / 9);
    if (weaponId === 'pendulum' && !sweepDone) {
      if (e.pendulumMode[0] === 0) sweepTicks++;
      else if (sweepTicks > 10) sweepDone = true;
    }
  }

  const totalDmg = e.getRunMissionTelemetry().damageByWeapon?.[weaponId] ?? 0;
  return {
    dps: totalDmg / durationSec,
    totalDmg,
    sweepSec: weaponId === 'pendulum' && sweepTicks > 0 ? sweepTicks / 60 : null,
  };
}

console.log(`=== Magic Geometry V4 Balance Audit (${GAME_VERSION}) ===\n`);

// 1. Pendulum vs Baseline DPS/Sweep
console.log('--- 1. Weapon DPS Benchmark (8s headless, 4 targets @ r=6) ---');
const benchmarks = [
  { id: 'pendulum', rank: 1, awakened: false, label: 'pendulum (R1)' },
  { id: 'pendulum', rank: 5, awakened: true, label: 'pendulum (Awk)' },
  { id: 'cube_volley', rank: 1, awakened: false, label: 'cube_volley (R1)' },
  { id: 'cube_volley', rank: 5, awakened: true, label: 'cube_volley (Awk)' },
  { id: 'laser', rank: 1, awakened: false, label: 'laser (R1)' },
  { id: 'laser', rank: 5, awakened: true, label: 'laser (Awk)' },
];
for (const b of benchmarks) {
  const res = measureWeaponDps(b.id, b.rank, b.awakened, 8);
  const rating = WEAPON_POWER_RATINGS[b.id];
  const sweepStr = res.sweepSec !== null ? ` | sweep=${fmt(res.sweepSec)}s` : '';
  console.log(
    `  ${b.label.padEnd(22)} | DPS=${fmt(res.dps, 1).padStart(7)} | total=${String(Math.round(res.totalDmg)).padStart(6)} | dmgScale=${fmt(rating.damageScale)} cdScale=${fmt(rating.cooldownScale)}${sweepStr}`,
  );
}

// 2. Éclats de Prisme Economy Curve
console.log('\n--- 2. Éclats de Prisme Economy Curve ---');
const contractsSample = generateContractsForCycle('2026-12-25');
const avgContractShards = contractsSample.reduce((s, c) => s + c.shardReward, 0) / contractsSample.length;
const totalMilestonesT21_30 = Array.from({ length: 10 }, (_, i) => getTierShardMilestoneReward(21 + i)).reduce((a, b) => a + b, 0);
console.log(`  Daily cycle contracts (${contractsSample.length}): total=${contractsSample.reduce((s, c) => s + c.shardReward, 0)} shards (avg=${fmt(avgContractShards, 1)}/contract)`);
console.log(`  T21–T30 milestones sum: ${totalMilestonesT21_30} Éclats`);
console.log('  Tier | BossDrop | FinalDrop | 3-Boss Run | Milestone | Cumul Milestones');
for (const tier of [5, 15, 20, 25, 30]) {
  const normal = computeBossShardDrop(tier, false);
  const fin = computeBossShardDrop(tier, true);
  const runTotal = normal * 2 + fin;
  const ms = getTierShardMilestoneReward(tier);
  const cumMs = Array.from({ length: Math.max(0, tier - 20) }, (_, i) => getTierShardMilestoneReward(21 + i)).reduce((a, b) => a + b, 0);
  console.log(
    `  T${String(tier).padEnd(3)} | ${String(normal).padStart(8)} | ${String(fin).padStart(9)} | ${String(runTotal).padStart(10)} | ${String(ms).padStart(9)} | ${String(cumMs).padStart(16)}`,
  );
}
console.log('\n  Full Lv 1→5 Core Upgrade Cost vs Lv 5 Salvage:');
for (const rarity of ['common', 'rare', 'epic', 'mythic']) {
  let totalCost = 0;
  for (let lv = 1; lv < V4_CORE_MAX_LEVEL; lv++) {
    totalCost += getCoreUpgradeCost({ id: 'tmp', archetypeId: 'prism_scatter', rarity, level: lv, positiveStat: 'projCountBonus', positiveBase: 0.25, tradeoffStat: 'damagePct', tradeoffValue: -0.22 }) ?? 0;
  }
  const salvLv5 = getCoreSalvageValue({ id: 'tmp', archetypeId: 'prism_scatter', rarity, level: 5, positiveStat: 'projCountBonus', positiveBase: 0.25, tradeoffStat: 'damagePct', tradeoffValue: -0.22 });
  console.log(`  ${rarity.padEnd(7)} | totalCost=${String(totalCost).padStart(3)} | salvage@Lv5=${String(salvLv5).padStart(2)} (${fmt((salvLv5 / totalCost) * 100, 0)}% of upgrade cost)`);
}

// 3. Noyaux Lv 1→5 Stat Progression & HP Guardrail
console.log('\n--- 3. Noyaux Lv 1→5 Stat Progression & Tradeoff Invariance ---');
const sampleArch = V4_CORE_ARCHETYPES.obsidian_edge;
for (let lv = 1; lv <= 5; lv++) {
  const eff = getCoreEffectiveStats({
    id: 'audit_obs',
    archetypeId: sampleArch.id,
    rarity: 'rare',
    level: lv,
    positiveStat: sampleArch.positiveStat,
    positiveBase: sampleArch.positiveBaseCommon * 1.35,
    tradeoffStat: sampleArch.tradeoffStat,
    tradeoffValue: sampleArch.tradeoffValue,
  });
  console.log(
    `  Lv ${lv}: +${sampleArch.positiveStat}=${fmt(eff[sampleArch.positiveStat] * 100, 1)}% | ${sampleArch.tradeoffStat}=${fmt(eff[sampleArch.tradeoffStat] * 100, 1)}% (tradeoff constant)`,
  );
}
const guardrailStore = {
  ...createDefaultV4MetaStore('2026-12-25'),
  cores: [
    { id: 'hp1', archetypeId: 'obsidian_edge', rarity: 'mythic', level: 5, positiveStat: 'maxHpPct', positiveBase: 3.0, tradeoffStat: 'damagePct', tradeoffValue: -0.1 },
    { id: 'hp2', archetypeId: 'magnet_helix', rarity: 'mythic', level: 5, positiveStat: 'maxHpPct', positiveBase: 3.0, tradeoffStat: 'areaPct', tradeoffValue: -0.1 },
  ],
  equippedCoreIds: ['hp1', 'hp2'],
};
const gAgg = aggregateEquippedCoreStats(guardrailStore);
console.log(`  HP Guardrail Check (2x +300% hostile cores): maxHpPct=${gAgg.maxHpPct} (bounds [${V4_MIN_NEGATIVE_HP_PCT}, +${V4_MAX_POSITIVE_HP_PCT}])`);

// 4. Machine à Calibrage Risk vs Reward Curve
console.log('\n--- 4. Machine à Calibrage Risk vs Reward Curve ---');
console.log('  Mods | RateMult |  HpMult | SpdMult | Elite+ | PolyMult | ShardMult | RareDrop+');
for (const count of [0, 1, 3, 5]) {
  const agg = aggregateRunModifiers(RUN_MODIFIER_ORDER.slice(0, count));
  console.log(
    `  ${String(count).padStart(4)} | ${fmt(agg.enemyRateMult).padStart(8)} | ${fmt(agg.enemyHpMult).padStart(7)} | ${fmt(agg.enemySpeedMult).padStart(7)} | +${fmt(agg.eliteChanceBonus * 100, 0).padStart(4)}% | ${fmt(agg.polygonMult).padStart(8)} | ${fmt(agg.shardMult).padStart(9)} | +${fmt(agg.rareDropBonus * 100, 0).padStart(7)}%`,
  );
}

// 5. Arena Variants Table
console.log('\n--- 5. Arena Variants (6 Realms) ---');
console.log('  Arena             | Variant   | Color   | Twist (FR)');
for (const arena of SPAWN_ARENAS) {
  const v = ARENA_WEAPON_VARIANTS[arena.id];
  console.log(`  ${arena.id.padEnd(17)} | ${v.nameFr.padEnd(9)} | ${v.colorHex} | ${v.twistFr}`);
}

console.log('\n=== V4 Balance Audit Complete ===');
