import { isDebugSandboxActive } from './debugSandbox';
import type { AbilityRarity, RunMissionTelemetry, SpawnArenaId, WeaponId } from './types';

export const V4_META_STORAGE_KEY = 'magic_geometry_v4_meta_v1';
export const V4_META_VERSION = 1 as const;
export const V4_MAX_EQUIPPED_CORES = 2;
export const V4_MAX_CORE_INVENTORY = 48;
export const V4_CORE_MAX_LEVEL = 5;
export const V4_CONTRACT_REROLL_COST = 5;
export const V4_MAX_POSITIVE_HP_PCT = 0.10;
export const V4_MIN_NEGATIVE_HP_PCT = -0.45;
export const V4_CORE_LEVEL_BONUS_STEP = 0.20;

const VALID_RARITIES: readonly AbilityRarity[] = ['common', 'rare', 'epic', 'mythic'];

const VALID_ARENA_IDS: readonly SpawnArenaId[] = [
  'base',
  'fog_desert',
  'abyss',
  'colossal_island',
  'columns_zone',
  'hourglass_sanctum',
];

const VALID_CORE_STATS: readonly V4CoreStatKey[] = [
  'damagePct',
  'areaPct',
  'reloadPct',
  'projCountBonus',
  'moveSpeedPct',
  'critChanceBonus',
  'magnetPct',
  'maxHpPct',
];

const VALID_CONTRACT_METRICS: readonly V4ContractMetric[] = [
  'kills',
  'bosses',
  'arena_kills',
  'survive_sec',
  'structures',
  'weapon_damage',
];

const TIER_SHARD_MILESTONES: Readonly<Record<number, number>> = {
  21: 12,
  22: 15,
  23: 18,
  24: 22,
  25: 26,
  26: 30,
  27: 35,
  28: 40,
  29: 45,
  30: 50,
};

function clampFinite(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  return Math.floor(clampFinite(value, min, max, fallback));
}

function roundStat(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function createSeededRng(seedStr: string): () => number {
  let state = hashSeed(seedStr) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================================
// 1. Run Modifiers — Machine à Calibrage
// ============================================================================

export type RunModifierId =
  | 'swarm_density'
  | 'elite_surge'
  | 'iron_husk'
  | 'volatile_pace'
  | 'apex_protocol';

export interface RunModifierDef {
  id: RunModifierId;
  nameFr: string;
  nameEn: string;
  descFr: string;
  descEn: string;
  enemyRateMult: number;
  eliteChanceBonus: number;
  enemyHpMult: number;
  enemySpeedMult: number;
  polygonMult: number;
  shardMult: number;
  rareDropBonus: number;
}

export const RUN_MODIFIERS: Record<RunModifierId, RunModifierDef> = {
  swarm_density: {
    id: 'swarm_density',
    nameFr: 'Densité d’Essaim',
    nameEn: 'Swarm Density',
    descFr: '+35 % cadence d’apparition des hostiles',
    descEn: '+35% hostile spawn rate',
    enemyRateMult: 1.35,
    eliteChanceBonus: 0,
    enemyHpMult: 1.0,
    enemySpeedMult: 1.0,
    polygonMult: 1.25,
    shardMult: 1.15,
    rareDropBonus: 0.05,
  },
  elite_surge: {
    id: 'elite_surge',
    nameFr: 'Vague d’Élites',
    nameEn: 'Elite Surge',
    descFr: '+18 pts de chance d’élite',
    descEn: '+18% elite spawn chance',
    enemyRateMult: 1.0,
    eliteChanceBonus: 0.18,
    enemyHpMult: 1.08,
    enemySpeedMult: 1.0,
    polygonMult: 1.30,
    shardMult: 1.25,
    rareDropBonus: 0.12,
  },
  iron_husk: {
    id: 'iron_husk',
    nameFr: 'Carapace de Fer',
    nameEn: 'Iron Husk',
    descFr: '+40 % PV des ennemis',
    descEn: '+40% enemy HP',
    enemyRateMult: 1.0,
    eliteChanceBonus: 0,
    enemyHpMult: 1.40,
    enemySpeedMult: 1.0,
    polygonMult: 1.28,
    shardMult: 1.20,
    rareDropBonus: 0.08,
  },
  volatile_pace: {
    id: 'volatile_pace',
    nameFr: 'Cadence Instable',
    nameEn: 'Volatile Pace',
    descFr: '+22 % vitesse ennemie',
    descEn: '+22% enemy movement speed',
    enemyRateMult: 1.08,
    eliteChanceBonus: 0,
    enemyHpMult: 1.0,
    enemySpeedMult: 1.22,
    polygonMult: 1.22,
    shardMult: 1.18,
    rareDropBonus: 0.07,
  },
  apex_protocol: {
    id: 'apex_protocol',
    nameFr: 'Protocole Apex',
    nameEn: 'Apex Protocol',
    descFr: 'Pression maximale sur l’arène (+25 % flux, +25 % PV, +12 % élites)',
    descEn: 'Maximum arena pressure (+25% spawn, +25% HP, +12% elites)',
    enemyRateMult: 1.25,
    eliteChanceBonus: 0.12,
    enemyHpMult: 1.25,
    enemySpeedMult: 1.10,
    polygonMult: 1.55,
    shardMult: 1.50,
    rareDropBonus: 0.22,
  },
};

export const RUN_MODIFIER_ORDER: readonly RunModifierId[] = [
  'swarm_density',
  'elite_surge',
  'iron_husk',
  'volatile_pace',
  'apex_protocol',
];

export interface AggregatedRunModifiers {
  ids: RunModifierId[];
  enemyRateMult: number;
  eliteChanceBonus: number;
  enemyHpMult: number;
  enemySpeedMult: number;
  polygonMult: number;
  shardMult: number;
  rareDropBonus: number;
}

export function isRunModifierId(value: unknown): value is RunModifierId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(RUN_MODIFIERS, value);
}

export function aggregateRunModifiers(ids: readonly RunModifierId[] | undefined): AggregatedRunModifiers {
  const uniqueIds: RunModifierId[] = [];
  if (Array.isArray(ids)) {
    for (const id of ids) {
      if (isRunModifierId(id) && !uniqueIds.includes(id)) {
        uniqueIds.push(id);
      }
    }
  }

  let enemyRateMult = 1;
  let eliteChanceBonus = 0;
  let enemyHpMult = 1;
  let enemySpeedMult = 1;
  let polygonMult = 1;
  let shardMult = 1;
  let rareDropBonus = 0;

  for (const id of uniqueIds) {
    const def = RUN_MODIFIERS[id];
    enemyRateMult *= def.enemyRateMult;
    eliteChanceBonus += def.eliteChanceBonus;
    enemyHpMult *= def.enemyHpMult;
    enemySpeedMult *= def.enemySpeedMult;
    polygonMult *= def.polygonMult;
    shardMult *= def.shardMult;
    rareDropBonus += def.rareDropBonus;
  }

  return {
    ids: uniqueIds,
    enemyRateMult: roundStat(clampFinite(enemyRateMult, 1, 3.0, 1)),
    eliteChanceBonus: roundStat(clampFinite(eliteChanceBonus, 0, 0.75, 0)),
    enemyHpMult: roundStat(clampFinite(enemyHpMult, 1, 4.0, 1)),
    enemySpeedMult: roundStat(clampFinite(enemySpeedMult, 1, 2.0, 1)),
    polygonMult: roundStat(clampFinite(polygonMult, 1, 6.0, 1)),
    shardMult: roundStat(clampFinite(shardMult, 1, 6.0, 1)),
    rareDropBonus: roundStat(clampFinite(rareDropBonus, 0, 0.85, 0)),
  };
}

// ============================================================================
// 2. Noyaux / Facettes 4D (Tradeoff: 1 positive scaling + 1 fixed negative)
// ============================================================================

export type V4CoreStatKey =
  | 'damagePct'
  | 'areaPct'
  | 'reloadPct'
  | 'projCountBonus'
  | 'moveSpeedPct'
  | 'critChanceBonus'
  | 'magnetPct'
  | 'maxHpPct';

export interface V4CoreStatModifiers {
  damagePct: number;
  areaPct: number;
  reloadPct: number;
  projCountBonus: number;
  moveSpeedPct: number;
  critChanceBonus: number;
  magnetPct: number;
  maxHpPct: number;
}

export type V4CoreArchetypeId =
  | 'prism_scatter'
  | 'obsidian_edge'
  | 'chrono_coil'
  | 'astral_bloom'
  | 'vector_focus'
  | 'magnet_helix';

export interface V4CoreArchetypeDef {
  id: V4CoreArchetypeId;
  nameFr: string;
  nameEn: string;
  positiveStat: V4CoreStatKey;
  positiveBaseCommon: number;
  tradeoffStat: V4CoreStatKey;
  tradeoffValue: number;
}

export const V4_CORE_ARCHETYPES: Record<V4CoreArchetypeId, V4CoreArchetypeDef> = {
  prism_scatter: {
    id: 'prism_scatter',
    nameFr: 'Prisme Dispersif',
    nameEn: 'Prism Scatter',
    positiveStat: 'projCountBonus',
    positiveBaseCommon: 0.25,
    tradeoffStat: 'damagePct',
    tradeoffValue: -0.22,
  },
  obsidian_edge: {
    id: 'obsidian_edge',
    nameFr: 'Tranchant d’Obsidienne',
    nameEn: 'Obsidian Edge',
    positiveStat: 'damagePct',
    positiveBaseCommon: 0.20,
    tradeoffStat: 'maxHpPct',
    tradeoffValue: -0.15,
  },
  chrono_coil: {
    id: 'chrono_coil',
    nameFr: 'Bobine Chrono',
    nameEn: 'Chrono Coil',
    positiveStat: 'reloadPct',
    positiveBaseCommon: 0.16,
    tradeoffStat: 'areaPct',
    tradeoffValue: -0.12,
  },
  astral_bloom: {
    id: 'astral_bloom',
    nameFr: 'Floraison Astrale',
    nameEn: 'Astral Bloom',
    positiveStat: 'areaPct',
    positiveBaseCommon: 0.22,
    tradeoffStat: 'moveSpeedPct',
    tradeoffValue: -0.10,
  },
  vector_focus: {
    id: 'vector_focus',
    nameFr: 'Focale Vectorielle',
    nameEn: 'Vector Focus',
    positiveStat: 'critChanceBonus',
    positiveBaseCommon: 0.08,
    tradeoffStat: 'damagePct',
    tradeoffValue: -0.12,
  },
  magnet_helix: {
    id: 'magnet_helix',
    nameFr: 'Hélice Magnétique',
    nameEn: 'Magnet Helix',
    positiveStat: 'magnetPct',
    positiveBaseCommon: 0.30,
    tradeoffStat: 'maxHpPct',
    tradeoffValue: -0.12,
  },
};

export const V4_CORE_ARCHETYPE_ORDER: readonly V4CoreArchetypeId[] = [
  'prism_scatter',
  'obsidian_edge',
  'chrono_coil',
  'astral_bloom',
  'vector_focus',
  'magnet_helix',
];

const CORE_RARITY_MULT: Readonly<Record<AbilityRarity, number>> = {
  common: 1.0,
  rare: 1.35,
  epic: 1.75,
  mythic: 2.25,
};

const CORE_UPGRADE_BASE_COST: Readonly<Record<AbilityRarity, number>> = {
  common: 4,
  rare: 7,
  epic: 12,
  mythic: 18,
};

const CORE_SALVAGE_BASE: Readonly<Record<AbilityRarity, number>> = {
  common: 3,
  rare: 6,
  epic: 12,
  mythic: 22,
};

export interface V4CoreInstance {
  id: string;
  archetypeId: V4CoreArchetypeId;
  rarity: AbilityRarity;
  level: number; // 1..5
  positiveStat: V4CoreStatKey;
  positiveBase: number;
  tradeoffStat: V4CoreStatKey;
  tradeoffValue: number; // negative, constant across levels
}

export function createEmptyCoreStats(): V4CoreStatModifiers {
  return {
    damagePct: 0,
    areaPct: 0,
    reloadPct: 0,
    projCountBonus: 0,
    moveSpeedPct: 0,
    critChanceBonus: 0,
    magnetPct: 0,
    maxHpPct: 0,
  };
}

export function isV4CoreArchetypeId(value: unknown): value is V4CoreArchetypeId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(V4_CORE_ARCHETYPES, value);
}

export function getCoreEffectiveStats(core: V4CoreInstance): V4CoreStatModifiers {
  const stats = createEmptyCoreStats();
  const level = clampInt(core.level, 1, V4_CORE_MAX_LEVEL, 1);
  const scale = 1 + (level - 1) * V4_CORE_LEVEL_BONUS_STEP;
  const rawPos = Math.max(0, clampFinite(core.positiveBase, 0, 5, 0) * scale);
  const rawNeg = Math.min(0, clampFinite(core.tradeoffValue, -0.75, 0, 0));

  stats[core.positiveStat] += rawPos;
  stats[core.tradeoffStat] += rawNeg;

  // HP stacking guardrail
  stats.maxHpPct = clampFinite(stats.maxHpPct, V4_MIN_NEGATIVE_HP_PCT, V4_MAX_POSITIVE_HP_PCT, 0);

  for (const key of VALID_CORE_STATS) {
    stats[key] = roundStat(stats[key]);
  }
  return stats;
}

export function aggregateEquippedCoreStats(store: V4MetaStore): V4CoreStatModifiers {
  const total = createEmptyCoreStats();
  const equippedIds = store.equippedCoreIds.slice(0, V4_MAX_EQUIPPED_CORES);
  const seen = new Set<string>();

  for (const id of equippedIds) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const core = store.cores.find((c) => c.id === id);
    if (!core) continue;
    const eff = getCoreEffectiveStats(core);
    for (const key of VALID_CORE_STATS) {
      total[key] += eff[key];
    }
  }

  // Enforce safe bounds across stacked cores (especially HP stacking guardrail)
  total.damagePct = roundStat(clampFinite(total.damagePct, -0.60, 2.50, 0));
  total.areaPct = roundStat(clampFinite(total.areaPct, -0.45, 2.00, 0));
  total.reloadPct = roundStat(clampFinite(total.reloadPct, -0.45, 1.50, 0));
  total.projCountBonus = roundStat(clampFinite(total.projCountBonus, -1.0, 3.0, 0));
  total.moveSpeedPct = roundStat(clampFinite(total.moveSpeedPct, -0.35, 1.00, 0));
  total.critChanceBonus = roundStat(clampFinite(total.critChanceBonus, -0.25, 0.75, 0));
  total.magnetPct = roundStat(clampFinite(total.magnetPct, -0.45, 2.50, 0));
  total.maxHpPct = roundStat(clampFinite(total.maxHpPct, V4_MIN_NEGATIVE_HP_PCT, V4_MAX_POSITIVE_HP_PCT, 0));

  return total;
}

export function getCoreUpgradeCost(core: V4CoreInstance): number | null {
  const level = clampInt(core.level, 1, V4_CORE_MAX_LEVEL, 1);
  if (level >= V4_CORE_MAX_LEVEL) return null;
  const base = CORE_UPGRADE_BASE_COST[core.rarity] ?? CORE_UPGRADE_BASE_COST.common;
  return Math.max(1, Math.round(base * (1 + (level - 1) * 0.65)));
}

export function getCoreSalvageValue(core: V4CoreInstance): number {
  const level = clampInt(core.level, 1, V4_CORE_MAX_LEVEL, 1);
  const base = CORE_SALVAGE_BASE[core.rarity] ?? CORE_SALVAGE_BASE.common;
  let invested = 0;
  for (let lv = 1; lv < level; lv++) {
    invested += Math.max(1, Math.round((CORE_UPGRADE_BASE_COST[core.rarity] ?? 4) * (1 + (lv - 1) * 0.65)));
  }
  return Math.max(1, Math.round(base + invested * 0.5));
}

export function rollPrismCoreDrop(
  rng: () => number,
  missionTier: number,
  rareDropBonus = 0,
): V4CoreInstance {
  const safeRng = () => {
    const v = rng();
    return Number.isFinite(v) ? Math.max(0, Math.min(0.999999, v)) : 0;
  };
  const tier = clampInt(missionTier, 0, 30, 0);
  const bonus = clampFinite(rareDropBonus, 0, 1.0, 0);

  // Higher tiers & rareDropBonus meaningfully shift distribution toward epic/mythic
  const isEndgame = tier >= 16;
  const wMythic = (isEndgame ? 0.08 + (tier - 16) * 0.008 : 0.01 + tier * 0.002) + bonus * 0.14;
  const wEpic = (isEndgame ? 0.24 + (tier - 16) * 0.008 : 0.09 + tier * 0.007) + bonus * 0.22;
  const wRare = (isEndgame ? 0.38 : 0.28 + tier * 0.006) + bonus * 0.12;
  const wCommon = Math.max(0.10, 1 - Math.min(0.88, wMythic + wEpic + wRare));

  const totalW = wCommon + wRare + wEpic + wMythic;
  const roll = safeRng() * totalW;
  let rarity: AbilityRarity = 'common';
  if (roll < wMythic) rarity = 'mythic';
  else if (roll < wMythic + wEpic) rarity = 'epic';
  else if (roll < wMythic + wEpic + wRare) rarity = 'rare';

  const archIdx = Math.floor(safeRng() * V4_CORE_ARCHETYPE_ORDER.length);
  const archetypeId = V4_CORE_ARCHETYPE_ORDER[archIdx] ?? 'prism_scatter';
  const def = V4_CORE_ARCHETYPES[archetypeId];
  const rarityMult = CORE_RARITY_MULT[rarity];
  const jitter = 0.94 + safeRng() * 0.12;
  let positiveBase = roundStat(def.positiveBaseCommon * rarityMult * jitter);
  if (def.positiveStat === 'maxHpPct') {
    positiveBase = Math.min(V4_MAX_POSITIVE_HP_PCT, positiveBase);
  }
  const tradeoffValue = roundStat(Math.max(V4_MIN_NEGATIVE_HP_PCT, def.tradeoffValue));

  const idSuffix = Math.floor(safeRng() * 0xffffff)
    .toString(16)
    .padStart(6, '0');
  const id = `core_${archetypeId}_${rarity}_${tier}_${idSuffix}`;

  return {
    id,
    archetypeId,
    rarity,
    level: 1,
    positiveStat: def.positiveStat,
    positiveBase,
    tradeoffStat: def.tradeoffStat,
    tradeoffValue,
  };
}

// ============================================================================
// 3. Stèle des Contrats (3 short rotating contracts)
// ============================================================================

export type V4ContractMetric =
  | 'kills'
  | 'bosses'
  | 'arena_kills'
  | 'survive_sec'
  | 'structures'
  | 'weapon_damage';

export interface V4ContractInstance {
  id: string;
  metric: V4ContractMetric;
  target: number;
  progress: number;
  claimed: boolean;
  arenaId?: SpawnArenaId;
  weaponId?: WeaponId;
  titleFr: string;
  titleEn: string;
  polygonReward: number;
  shardReward: number;
}

export interface V4ContractsState {
  cycleKey: string;
  rerollCount: number;
  active: V4ContractInstance[];
}

const CONTRACT_ARENA_LABELS: Readonly<Record<SpawnArenaId, { fr: string; en: string }>> = {
  base: { fr: 'Royaume des Cubes', en: 'Cube Realm' },
  fog_desert: { fr: 'Cité des Tétraèdres', en: 'Tetrahedron City' },
  abyss: { fr: 'Arène des Tores', en: 'Torus Arena' },
  colossal_island: { fr: 'Citadelle des Octaèdres', en: 'Octahedron Citadel' },
  columns_zone: { fr: 'Les Pylônes', en: 'The Pylons' },
  hourglass_sanctum: { fr: 'Gardiens du Temps', en: 'Time Guardians' },
};

const CONTRACT_WEAPON_POOL: readonly { id: WeaponId; fr: string; en: string }[] = [
  { id: 'cube_volley', fr: 'Salve Cubique', en: 'Cube Volley' },
  { id: 'laser', fr: 'Laser', en: 'Laser' },
  { id: 'disc', fr: 'Disque', en: 'Disc' },
  { id: 'arc', fr: 'Arc', en: 'Arc' },
  { id: 'mortar', fr: 'Mortier', en: 'Mortar' },
  { id: 'scythe', fr: 'Faux', en: 'Scythe' },
  { id: 'whip', fr: 'Fouet', en: 'Whip' },
  { id: 'pendulum', fr: 'Pendule', en: 'Pendulum' },
  { id: 'diapason', fr: 'Diapason', en: 'Diapason' },
  { id: 'prism_array', fr: 'Prisme', en: 'Prism Array' },
  { id: 'solar_beam', fr: 'Rayon Solaire', en: 'Solar Beam' },
  { id: 'barrier_3d', fr: 'Barrière 3D', en: '3D Barrier' },
];

export function getCurrentContractCycleKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateContractsForCycle(cycleKey: string): V4ContractInstance[] {
  const rng = createSeededRng(`v4_contracts_${cycleKey}`);
  const pool: V4ContractMetric[] = [...VALID_CONTRACT_METRICS];

  // Fisher-Yates shuffle to pick 3 distinct metrics
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked = pool.slice(0, 3);

  return picked.map((metric, idx): V4ContractInstance => {
    const id = `ct_${hashSeed(`${cycleKey}:${idx}:${metric}`).toString(16)}`;
    switch (metric) {
      case 'kills': {
        const target = [250, 350, 500][Math.floor(rng() * 3)] ?? 350;
        const shards = target >= 500 ? 7 : target >= 350 ? 5 : 4;
        return {
          id,
          metric,
          target,
          progress: 0,
          claimed: false,
          titleFr: `Éliminer ${target} ennemis`,
          titleEn: `Eliminate ${target} hostiles`,
          polygonReward: target * 6,
          shardReward: shards,
        };
      }
      case 'bosses': {
        const target = rng() < 0.5 ? 2 : 3;
        return {
          id,
          metric,
          target,
          progress: 0,
          claimed: false,
          titleFr: `Vaincre ${target} boss`,
          titleEn: `Defeat ${target} bosses`,
          polygonReward: target * 1400,
          shardReward: target === 3 ? 9 : 6,
        };
      }
      case 'arena_kills': {
        const arenaId = VALID_ARENA_IDS[Math.floor(rng() * VALID_ARENA_IDS.length)] ?? 'base';
        const label = CONTRACT_ARENA_LABELS[arenaId];
        const target = [180, 240, 320][Math.floor(rng() * 3)] ?? 240;
        return {
          id,
          metric,
          target,
          progress: 0,
          claimed: false,
          arenaId,
          titleFr: `${target} éliminations · ${label.fr}`,
          titleEn: `${target} kills · ${label.en}`,
          polygonReward: target * 8,
          shardReward: target >= 320 ? 8 : 6,
        };
      }
      case 'survive_sec': {
        const target = [180, 240, 300][Math.floor(rng() * 3)] ?? 240;
        const mins = Math.round(target / 60);
        return {
          id,
          metric,
          target,
          progress: 0,
          claimed: false,
          titleFr: `Survivre ${mins} min en une partie`,
          titleEn: `Survive ${mins} min in one run`,
          polygonReward: mins * 900,
          shardReward: mins >= 5 ? 8 : 5,
        };
      }
      case 'structures': {
        const target = [4, 6, 8][Math.floor(rng() * 3)] ?? 6;
        return {
          id,
          metric,
          target,
          progress: 0,
          claimed: false,
          titleFr: `Déployer ${target} barrières ou pylônes`,
          titleEn: `Place ${target} structures`,
          polygonReward: target * 450,
          shardReward: target >= 8 ? 6 : 4,
        };
      }
      case 'weapon_damage': {
        const w = CONTRACT_WEAPON_POOL[Math.floor(rng() * CONTRACT_WEAPON_POOL.length)] ?? CONTRACT_WEAPON_POOL[0];
        const target = [25000, 45000, 75000][Math.floor(rng() * 3)] ?? 45000;
        const kLabel = `${Math.round(target / 1000)}k`;
        return {
          id,
          metric,
          target,
          progress: 0,
          claimed: false,
          weaponId: w.id,
          titleFr: `Infliger ${kLabel} dég. · ${w.fr}`,
          titleEn: `Deal ${kLabel} dmg · ${w.en}`,
          polygonReward: Math.round(target * 0.08),
          shardReward: target >= 75000 ? 9 : 6,
        };
      }
    }
  });
}

// ============================================================================
// 4. Arena Weapon Variants (data-driven per realm)
// ============================================================================

export interface V4ArenaVariantDef {
  arenaId: SpawnArenaId;
  colorHex: string;
  nameFr: string;
  nameEn: string;
  twistFr: string;
  twistEn: string;
  stats: Partial<V4CoreStatModifiers>;
}

export const ARENA_WEAPON_VARIANTS: Record<SpawnArenaId, V4ArenaVariantDef> = {
  base: {
    arenaId: 'base',
    colorHex: '#2563EB',
    nameFr: 'Prismal',
    nameEn: 'Prismal',
    twistFr: '+10 % cadence · +0.15 projectile',
    twistEn: '+10% fire rate · +0.15 proj',
    stats: {
      reloadPct: 0.10,
      projCountBonus: 0.15,
    },
  },
  fog_desert: {
    arenaId: 'fog_desert',
    colorHex: '#D97706',
    nameFr: 'Solaire',
    nameEn: 'Solar',
    twistFr: '+12 % zone · +8 % vitesse',
    twistEn: '+12% area · +8% move speed',
    stats: {
      areaPct: 0.12,
      moveSpeedPct: 0.08,
    },
  },
  abyss: {
    arenaId: 'abyss',
    colorHex: '#6366F1',
    nameFr: 'Abyssal',
    nameEn: 'Abyssal',
    twistFr: '+8 % critique · +15 % aimant',
    twistEn: '+8% crit · +15% magnet',
    stats: {
      critChanceBonus: 0.08,
      magnetPct: 0.15,
    },
  },
  colossal_island: {
    arenaId: 'colossal_island',
    colorHex: '#059669',
    nameFr: 'Bastion',
    nameEn: 'Bastion',
    twistFr: '+14 % dégâts',
    twistEn: '+14% damage',
    stats: {
      damagePct: 0.14,
    },
  },
  columns_zone: {
    arenaId: 'columns_zone',
    colorHex: '#E11D48',
    nameFr: 'Rupture',
    nameEn: 'Rupture',
    twistFr: '+16 % dégâts · +10 % cadence',
    twistEn: '+16% damage · +10% fire rate',
    stats: {
      damagePct: 0.16,
      reloadPct: 0.10,
    },
  },
  hourglass_sanctum: {
    arenaId: 'hourglass_sanctum',
    colorHex: '#D4AF37',
    nameFr: 'Chronos',
    nameEn: 'Chronos',
    twistFr: '+14 % cadence · +12 % zone',
    twistEn: '+14% fire rate · +12% area',
    stats: {
      reloadPct: 0.14,
      areaPct: 0.12,
    },
  },
};

export function getArenaVariantDef(arenaId: SpawnArenaId): V4ArenaVariantDef {
  return ARENA_WEAPON_VARIANTS[arenaId] ?? ARENA_WEAPON_VARIANTS.base;
}

// ============================================================================
// 5. Carry Weapon per Tier (T0–T15)
// ============================================================================

export const TIER_CARRY_WEAPONS: Readonly<Record<number, WeaponId>> = {
  0: 'cube_volley',
  1: 'laser',
  2: 'orbit',
  3: 'familiar',
  4: 'disc',
  5: 'arc',
  6: 'mortar',
  7: 'scythe',
  8: 'whip',
  9: 'star_boomerang',
  10: 'pendulum',
  11: 'diapason',
  12: 'prism_array',
  13: 'solar_beam',
  14: 'kaleideod',
  15: 'barrier_3d',
};

export function getCarryWeaponForTier(tier: number): WeaponId | null {
  if (!Number.isFinite(tier)) return null;
  const cleanTier = Math.floor(tier);
  return TIER_CARRY_WEAPONS[cleanTier] ?? null;
}

// ============================================================================
// 6. Éclats de Prisme Economy & Milestones
// ============================================================================

export function computeBossShardDrop(missionTier: number, isFinalBoss = false): number {
  const tier = clampInt(missionTier, 0, 30, 0);
  if (tier <= 15) {
    // Optional bonus in early/mid game (T0–T15)
    const base = tier <= 5 ? 1 : tier <= 10 ? 2 : 3;
    return base + (isFinalBoss ? 1 : 0);
  }
  // Key progression resource in endgame (T16–T30)
  const base = 4 + Math.floor((tier - 16) * 0.6);
  const finalBonus = isFinalBoss ? 3 + Math.floor((tier - 16) * 0.25) : 0;
  return base + finalBonus;
}

export function getTierShardMilestoneReward(tier: number): number {
  if (!Number.isFinite(tier)) return 0;
  const cleanTier = Math.floor(tier);
  return TIER_SHARD_MILESTONES[cleanTier] ?? 0;
}

// ============================================================================
// 7. V4 Meta Store, Sanitizer & Pure Actions
// ============================================================================

export interface V4ConverterState {
  cycleKey: string;
  usedToday: number;
}

export const V4_CONVERTER_DAILY_LIMIT = 5;
export const V4_CONVERTER_BASE_POLYGON_COST = 1500;
export const V4_CONVERTER_SHARDS_PER_CONVERT = 4;
export const V4_CORE_SYNTHESIS_COST = 18;

export interface V4MetaStore {
  version: typeof V4_META_VERSION;
  prismShards: number;
  totalPrismShardsEarned: number;
  claimedShardMilestones: number[];
  contracts: V4ContractsState;
  cores: V4CoreInstance[];
  equippedCoreIds: (string | null)[];
  selectedRunModifierIds: RunModifierId[];
  converter?: V4ConverterState;
}

export function createDefaultV4MetaStore(cycleKey: string = getCurrentContractCycleKey()): V4MetaStore {
  return {
    version: V4_META_VERSION,
    prismShards: 0,
    totalPrismShardsEarned: 0,
    claimedShardMilestones: [],
    contracts: {
      cycleKey,
      rerollCount: 0,
      active: generateContractsForCycle(cycleKey),
    },
    cores: [],
    equippedCoreIds: [null, null],
    selectedRunModifierIds: [],
    converter: {
      cycleKey,
      usedToday: 0,
    },
  };
}

function sanitizeCoreInstance(raw: unknown): V4CoreInstance | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<V4CoreInstance>;
  if (typeof obj.id !== 'string' || obj.id.trim().length === 0) return null;
  if (!isV4CoreArchetypeId(obj.archetypeId)) return null;
  const rarity: AbilityRarity = VALID_RARITIES.includes(obj.rarity as AbilityRarity)
    ? (obj.rarity as AbilityRarity)
    : 'common';
  const def = V4_CORE_ARCHETYPES[obj.archetypeId];
  const level = clampInt(obj.level, 1, V4_CORE_MAX_LEVEL, 1);
  const positiveStat: V4CoreStatKey = VALID_CORE_STATS.includes(obj.positiveStat as V4CoreStatKey)
    ? (obj.positiveStat as V4CoreStatKey)
    : def.positiveStat;
  const tradeoffStat: V4CoreStatKey = VALID_CORE_STATS.includes(obj.tradeoffStat as V4CoreStatKey)
    ? (obj.tradeoffStat as V4CoreStatKey)
    : def.tradeoffStat;
  let positiveBase = roundStat(clampFinite(obj.positiveBase, 0, 5, def.positiveBaseCommon));
  if (positiveStat === 'maxHpPct') {
    positiveBase = Math.min(V4_MAX_POSITIVE_HP_PCT, positiveBase);
  }
  const tradeoffValue = roundStat(clampFinite(obj.tradeoffValue, V4_MIN_NEGATIVE_HP_PCT, 0, def.tradeoffValue));

  return {
    id: obj.id.trim(),
    archetypeId: obj.archetypeId,
    rarity,
    level,
    positiveStat,
    positiveBase,
    tradeoffStat,
    tradeoffValue,
  };
}

function sanitizeContractInstance(raw: unknown): V4ContractInstance | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<V4ContractInstance>;
  if (typeof obj.id !== 'string' || obj.id.trim().length === 0) return null;
  if (!VALID_CONTRACT_METRICS.includes(obj.metric as V4ContractMetric)) return null;
  const target = clampInt(obj.target, 1, 10_000_000, 1);
  const progress = clampInt(obj.progress, 0, target, 0);
  const arenaId =
    typeof obj.arenaId === 'string' && VALID_ARENA_IDS.includes(obj.arenaId as SpawnArenaId)
      ? (obj.arenaId as SpawnArenaId)
      : undefined;
  const weaponId = typeof obj.weaponId === 'string' && obj.weaponId.length > 0 ? (obj.weaponId as WeaponId) : undefined;

  return {
    id: obj.id.trim(),
    metric: obj.metric as V4ContractMetric,
    target,
    progress,
    claimed: Boolean(obj.claimed),
    arenaId,
    weaponId,
    titleFr: typeof obj.titleFr === 'string' && obj.titleFr.length > 0 ? obj.titleFr : 'Contrat',
    titleEn: typeof obj.titleEn === 'string' && obj.titleEn.length > 0 ? obj.titleEn : 'Contract',
    polygonReward: clampInt(obj.polygonReward, 0, 1_000_000, 0),
    shardReward: clampInt(obj.shardReward, 0, 1_000, 0),
  };
}

export function sanitizeV4MetaStore(raw: unknown): V4MetaStore {
  const defaultCycle = getCurrentContractCycleKey();
  if (!raw || typeof raw !== 'object') {
    return createDefaultV4MetaStore(defaultCycle);
  }
  const obj = raw as Partial<V4MetaStore>;

  const prismShards = clampInt(obj.prismShards, 0, 1_000_000_000, 0);
  const totalPrismShardsEarned = Math.max(
    prismShards,
    clampInt(obj.totalPrismShardsEarned, 0, 1_000_000_000, prismShards),
  );

  const milestoneSet = new Set<number>();
  if (Array.isArray(obj.claimedShardMilestones)) {
    for (const m of obj.claimedShardMilestones) {
      const t = Math.floor(Number(m));
      if (Number.isFinite(t) && getTierShardMilestoneReward(t) > 0) {
        milestoneSet.add(t);
      }
    }
  }
  const claimedShardMilestones = Array.from(milestoneSet).sort((a, b) => a - b);

  // Cores (deduplicated & capped)
  const cores: V4CoreInstance[] = [];
  const coreIdSet = new Set<string>();
  if (Array.isArray(obj.cores)) {
    for (const entry of obj.cores) {
      const clean = sanitizeCoreInstance(entry);
      if (!clean || coreIdSet.has(clean.id)) continue;
      coreIdSet.add(clean.id);
      cores.push(clean);
      if (cores.length >= V4_MAX_CORE_INVENTORY) break;
    }
  }

  // Equipped cores (strictly max 2 slots, referencing existing non-duplicate cores)
  const equippedCoreIds: (string | null)[] = [null, null];
  const equippedSeen = new Set<string>();
  if (Array.isArray(obj.equippedCoreIds)) {
    for (let i = 0; i < V4_MAX_EQUIPPED_CORES; i++) {
      const rawId = obj.equippedCoreIds[i];
      if (typeof rawId === 'string' && coreIdSet.has(rawId) && !equippedSeen.has(rawId)) {
        equippedCoreIds[i] = rawId;
        equippedSeen.add(rawId);
      }
    }
  }

  // Run modifiers (deduplicated & whitelisted)
  const selectedRunModifierIds: RunModifierId[] = [];
  if (Array.isArray(obj.selectedRunModifierIds)) {
    for (const id of obj.selectedRunModifierIds) {
      if (isRunModifierId(id) && !selectedRunModifierIds.includes(id)) {
        selectedRunModifierIds.push(id);
      }
    }
  }

  // Contracts
  const rawContracts = obj.contracts;
  const cycleKey =
    rawContracts && typeof rawContracts.cycleKey === 'string' && rawContracts.cycleKey.trim().length > 0
      ? rawContracts.cycleKey.trim()
      : defaultCycle;
  const rerollCount = rawContracts ? clampInt(rawContracts.rerollCount, 0, 10_000, 0) : 0;
  let activeContracts: V4ContractInstance[] = [];
  if (rawContracts && Array.isArray(rawContracts.active)) {
    const seenIds = new Set<string>();
    for (const entry of rawContracts.active) {
      const clean = sanitizeContractInstance(entry);
      if (!clean || seenIds.has(clean.id)) continue;
      seenIds.add(clean.id);
      activeContracts.push(clean);
      if (activeContracts.length >= 3) break;
    }
  }
  if (activeContracts.length !== 3) {
    activeContracts = generateContractsForCycle(cycleKey);
  }

  const rawConverter = obj.converter;
  const converterCycleKey =
    rawConverter && typeof rawConverter.cycleKey === 'string' && rawConverter.cycleKey.trim().length > 0
      ? rawConverter.cycleKey.trim()
      : defaultCycle;
  const converterUsedToday =
    rawConverter && converterCycleKey === defaultCycle
      ? clampInt(rawConverter.usedToday, 0, V4_CONVERTER_DAILY_LIMIT, 0)
      : 0;

  return {
    version: V4_META_VERSION,
    prismShards,
    totalPrismShardsEarned,
    claimedShardMilestones,
    contracts: {
      cycleKey,
      rerollCount,
      active: activeContracts,
    },
    cores,
    equippedCoreIds,
    selectedRunModifierIds,
    converter: {
      cycleKey: converterCycleKey === defaultCycle ? converterCycleKey : defaultCycle,
      usedToday: converterUsedToday,
    },
  };
}

// Keep completed and claimed contracts intact when a player unlocks a new arena.
export function playableContracts(store: V4MetaStore, completedTier: number, today = getCurrentContractCycleKey()): V4MetaStore {
  const prior = store.contracts;
  const oldDay = prior.cycleKey.split('#')[0] !== today;
  const current = oldDay ? {cycleKey: today, rerollCount: 0, active: generateContractsForCycle(today)} : prior;
  const maxIndex = Math.max(0, Math.min(5, Math.floor(completedTier) || 0));
  let changed = oldDay;
  const active = current.active.map(c => {
    if (c.claimed || c.progress >= c.target || c.metric !== 'arena_kills') return c;
    const index = c.arenaId ? VALID_ARENA_IDS.indexOf(c.arenaId) : -1;
    if (index >= 0 && index <= maxIndex) return c;
    changed = true;
    const arenaId = VALID_ARENA_IDS[maxIndex];
    const label = CONTRACT_ARENA_LABELS[arenaId];
    return {...c, arenaId, titleFr: `${c.target} éliminations · ${label.fr}`, titleEn: `${c.target} kills · ${label.en}`};
  });
  return changed ? {...store, contracts: {...current, active}} : store;
}

export function loadV4MetaStore(): V4MetaStore {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return createDefaultV4MetaStore();
  }
  try {
    const raw = localStorage.getItem(V4_META_STORAGE_KEY);
    if (!raw) return createDefaultV4MetaStore();
    return sanitizeV4MetaStore(JSON.parse(raw));
  } catch {
    return createDefaultV4MetaStore();
  }
}

export function saveV4MetaStore(store: V4MetaStore): void {
  if (isDebugSandboxActive()) return;
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(V4_META_STORAGE_KEY, JSON.stringify(sanitizeV4MetaStore(store)));
  } catch {
    window.dispatchEvent(new Event('mg-storage-full'));
  }
}

export function awardPrismShards(store: V4MetaStore, amount: number): V4MetaStore {
  const add = Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0));
  if (add <= 0) return store;
  return {
    ...store,
    prismShards: store.prismShards + add,
    totalPrismShardsEarned: store.totalPrismShardsEarned + add,
  };
}

export function toggleRunModifier(store: V4MetaStore, id: RunModifierId): V4MetaStore {
  if (!isRunModifierId(id)) return store;
  const exists = store.selectedRunModifierIds.includes(id);
  const nextIds = exists
    ? store.selectedRunModifierIds.filter((item) => item !== id)
    : [...store.selectedRunModifierIds, id];
  return {
    ...store,
    selectedRunModifierIds: nextIds,
  };
}

export function claimShardMilestone(
  store: V4MetaStore,
  completedTier: number,
  tier: number,
): { nextStore: V4MetaStore; awarded: number } {
  if (!Number.isFinite(tier) || !Number.isFinite(completedTier) || !Number.isFinite(store.prismShards)) {
    return { nextStore: store, awarded: 0 };
  }
  const cleanTier = Math.floor(tier);
  const reward = getTierShardMilestoneReward(cleanTier);
  if (
    reward <= 0 ||
    completedTier < cleanTier ||
    store.claimedShardMilestones.includes(cleanTier)
  ) {
    return { nextStore: store, awarded: 0 };
  }
  const claimedShardMilestones = [...store.claimedShardMilestones, cleanTier].sort((a, b) => a - b);
  return {
    nextStore: {
      ...store,
      prismShards: store.prismShards + reward,
      totalPrismShardsEarned: store.totalPrismShardsEarned + reward,
      claimedShardMilestones,
    },
    awarded: reward,
  };
}

export function addCoreToStore(store: V4MetaStore, core: V4CoreInstance): V4MetaStore {
  const clean = sanitizeCoreInstance(core);
  if (!clean) return store;
  if (store.cores.some((c) => c.id === clean.id)) return store;
  if (store.cores.length >= V4_MAX_CORE_INVENTORY) return store;
  return {
    ...store,
    cores: [...store.cores, clean],
  };
}

export function equipCore(store: V4MetaStore, coreId: string, slotIndex: 0 | 1): V4MetaStore {
  if (slotIndex !== 0 && slotIndex !== 1) return store;
  if (!store.cores.some((c) => c.id === coreId)) return store;
  const nextSlots: (string | null)[] = [
    store.equippedCoreIds[0] ?? null,
    store.equippedCoreIds[1] ?? null,
  ];
  // Avoid duplicating the same core across both slots
  const otherSlot = slotIndex === 0 ? 1 : 0;
  if (nextSlots[otherSlot] === coreId) {
    nextSlots[otherSlot] = null;
  }
  nextSlots[slotIndex] = coreId;
  return {
    ...store,
    equippedCoreIds: nextSlots,
  };
}

export function unequipCore(store: V4MetaStore, slotIndex: 0 | 1): V4MetaStore {
  if (slotIndex !== 0 && slotIndex !== 1) return store;
  if (store.equippedCoreIds[slotIndex] === null) return store;
  const nextSlots: (string | null)[] = [
    store.equippedCoreIds[0] ?? null,
    store.equippedCoreIds[1] ?? null,
  ];
  nextSlots[slotIndex] = null;
  return {
    ...store,
    equippedCoreIds: nextSlots,
  };
}

export function upgradeCore(store: V4MetaStore, coreId: string): V4MetaStore {
  const idx = store.cores.findIndex((c) => c.id === coreId);
  if (idx < 0) return store;
  const core = store.cores[idx];
  const cost = getCoreUpgradeCost(core);
  if (cost === null || store.prismShards < cost) return store;

  const updatedCore: V4CoreInstance = {
    ...core,
    level: Math.min(V4_CORE_MAX_LEVEL, core.level + 1),
  };
  const nextCores = [...store.cores];
  nextCores[idx] = updatedCore;
  return {
    ...store,
    prismShards: store.prismShards - cost,
    cores: nextCores,
  };
}

export function salvageCore(store: V4MetaStore, coreId: string): V4MetaStore {
  const core = store.cores.find((c) => c.id === coreId);
  if (!core) return store;
  const refund = getCoreSalvageValue(core);
  const nextCores = store.cores.filter((c) => c.id !== coreId);
  const nextSlots: (string | null)[] = [
    store.equippedCoreIds[0] === coreId ? null : (store.equippedCoreIds[0] ?? null),
    store.equippedCoreIds[1] === coreId ? null : (store.equippedCoreIds[1] ?? null),
  ];
  return {
    ...store,
    prismShards: store.prismShards + refund,
    totalPrismShardsEarned: store.totalPrismShardsEarned + refund,
    cores: nextCores,
    equippedCoreIds: nextSlots,
  };
}

export function applyRunToV4Contracts(store: V4MetaStore, telemetry: RunMissionTelemetry): V4MetaStore {
  const kills = Math.max(0, Math.floor(Number.isFinite(telemetry.kills) ? telemetry.kills : 0));
  const bosses = Math.max(0, Math.floor(Number.isFinite(telemetry.bossesDefeated) ? telemetry.bossesDefeated : 0));
  const elapsedSec = Math.max(0, Math.floor(Number.isFinite(telemetry.elapsedSec) ? telemetry.elapsedSec : 0));
  const structures = Math.max(0, Math.floor(Number.isFinite(telemetry.structuresPlaced) ? telemetry.structuresPlaced : 0));
  const damageMap = telemetry.damageByWeapon ?? {};

  let changed = false;
  const nextActive = store.contracts.active.map((contract) => {
    if (contract.claimed || contract.progress >= contract.target) return contract;
    let nextProgress = contract.progress;
    switch (contract.metric) {
      case 'kills':
        nextProgress = Math.min(contract.target, contract.progress + kills);
        break;
      case 'bosses':
        nextProgress = Math.min(contract.target, contract.progress + bosses);
        break;
      case 'arena_kills':
        if (!contract.arenaId || telemetry.arenaId === contract.arenaId) {
          nextProgress = Math.min(contract.target, contract.progress + kills);
        }
        break;
      case 'survive_sec':
        nextProgress = Math.min(contract.target, Math.max(contract.progress, elapsedSec));
        break;
      case 'structures':
        nextProgress = Math.min(contract.target, contract.progress + structures);
        break;
      case 'weapon_damage': {
        const wDmg = contract.weaponId ? Number(damageMap[contract.weaponId] ?? 0) : 0;
        const safeDmg = Number.isFinite(wDmg) && wDmg > 0 ? Math.floor(wDmg) : 0;
        nextProgress = Math.min(contract.target, contract.progress + safeDmg);
        break;
      }
    }
    if (nextProgress !== contract.progress) {
      changed = true;
      return { ...contract, progress: nextProgress };
    }
    return contract;
  });

  if (!changed) return store;
  return {
    ...store,
    contracts: {
      ...store.contracts,
      active: nextActive,
    },
  };
}

export function claimV4Contract(
  store: V4MetaStore,
  contractId: string,
): { nextStore: V4MetaStore; polygons: number; shards: number } {
  const idx = store.contracts.active.findIndex((c) => c.id === contractId);
  if (idx < 0) return { nextStore: store, polygons: 0, shards: 0 };
  const contract = store.contracts.active[idx];
  if (
    contract.claimed ||
    !Number.isFinite(contract.progress) ||
    !Number.isFinite(contract.target) ||
    contract.progress < contract.target
  ) {
    return { nextStore: store, polygons: 0, shards: 0 };
  }

  const nextActive = [...store.contracts.active];
  nextActive[idx] = { ...contract, claimed: true };
  const shards = Math.max(0, contract.shardReward);
  const polygons = Math.max(0, contract.polygonReward);

  return {
    nextStore: {
      ...store,
      prismShards: store.prismShards + shards,
      totalPrismShardsEarned: store.totalPrismShardsEarned + shards,
      contracts: {
        ...store.contracts,
        active: nextActive,
      },
    },
    polygons,
    shards,
  };
}

export function rerollV4Contracts(
  store: V4MetaStore,
  cost: number = V4_CONTRACT_REROLL_COST,
): { nextStore: V4MetaStore; ok: boolean } {
  if (
    !Number.isFinite(cost) ||
    cost < 0 ||
    !Number.isFinite(store.prismShards) ||
    store.prismShards < cost
  ) {
    return { nextStore: store, ok: false };
  }
  const safeCost = Math.floor(cost);
  const nextRerollCount = store.contracts.rerollCount + 1;
  const baseCycle = store.contracts.cycleKey.split('#')[0] || getCurrentContractCycleKey();
  const nextCycleKey = `${baseCycle}#${nextRerollCount}`;
  return {
    nextStore: {
      ...store,
      prismShards: store.prismShards - safeCost,
      contracts: {
        cycleKey: nextCycleKey,
        rerollCount: nextRerollCount,
        active: generateContractsForCycle(nextCycleKey),
      },
    },
    ok: true,
  };
}

// ============================================================================
// 8. Prism Converter — Surplus Polygons -> Prism Shards & Core Synthesis
// ============================================================================

export interface PrismConverterStatus {
  cycleKey: string;
  usedToday: number;
  limit: number;
  remaining: number;
  nextPolygonCost: number;
  shardsPerConversion: number;
}

export function getPrismConverterStatus(
  store: V4MetaStore,
  cycleKey: string = getCurrentContractCycleKey(),
): PrismConverterStatus {
  const sameDay = store.converter?.cycleKey === cycleKey;
  const usedToday = sameDay
    ? clampInt(store.converter?.usedToday ?? 0, 0, V4_CONVERTER_DAILY_LIMIT, 0)
    : 0;
  const remaining = Math.max(0, V4_CONVERTER_DAILY_LIMIT - usedToday);
  const rawCost = V4_CONVERTER_BASE_POLYGON_COST * Math.pow(1.5, usedToday);
  const nextPolygonCost = Math.round(rawCost / 25) * 25;
  return {
    cycleKey,
    usedToday,
    limit: V4_CONVERTER_DAILY_LIMIT,
    remaining,
    nextPolygonCost,
    shardsPerConversion: V4_CONVERTER_SHARDS_PER_CONVERT,
  };
}

export function convertPolygonsToShards(
  store: V4MetaStore,
  availablePolygons: number,
  cycleKey: string = getCurrentContractCycleKey(),
): { nextStore: V4MetaStore; ok: boolean; polygonCost: number; shardsAwarded: number } {
  const status = getPrismConverterStatus(store, cycleKey);
  const safePolygons = Number.isFinite(availablePolygons) ? Math.floor(availablePolygons) : 0;
  if (status.remaining <= 0 || safePolygons < status.nextPolygonCost) {
    return { nextStore: store, ok: false, polygonCost: status.nextPolygonCost, shardsAwarded: 0 };
  }
  const shards = status.shardsPerConversion;
  return {
    nextStore: {
      ...store,
      prismShards: store.prismShards + shards,
      totalPrismShardsEarned: store.totalPrismShardsEarned + shards,
      converter: {
        cycleKey: status.cycleKey,
        usedToday: status.usedToday + 1,
      },
    },
    ok: true,
    polygonCost: status.nextPolygonCost,
    shardsAwarded: shards,
  };
}

export function synthesizeRandomCore(
  store: V4MetaStore,
  completedTier: number,
  rng: () => number = Math.random,
  cost: number = V4_CORE_SYNTHESIS_COST,
): { nextStore: V4MetaStore; ok: boolean; core: V4CoreInstance | null; cost: number } {
  const safeCost = Math.max(0, Math.floor(Number.isFinite(cost) ? cost : V4_CORE_SYNTHESIS_COST));
  if (
    !Number.isFinite(store.prismShards) ||
    store.prismShards < safeCost ||
    store.cores.length >= V4_MAX_CORE_INVENTORY
  ) {
    return { nextStore: store, ok: false, core: null, cost: safeCost };
  }
  const rolled = rollPrismCoreDrop(rng, Math.max(12, completedTier), 0.35);
  const withCore = addCoreToStore(
    {
      ...store,
      prismShards: store.prismShards - safeCost,
    },
    rolled,
  );
  return { nextStore: withCore, ok: true, core: rolled, cost: safeCost };
}
