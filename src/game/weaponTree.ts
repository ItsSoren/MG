import { WEAPON_DEFS, WEAPON_ORDER } from './catalog';
import { isDebugSandboxActive } from './debugSandbox';
import {
  MERIT_KILLS_COST,
  MERIT_MAX_CAPS,
  MERIT_POWERFUL_COST,
  MERIT_ULTIMATE_COST,
  saveMeritStore,
} from './merits';
import type {
  AbilityRarity,
  MeritStore,
  UltimateVariantId,
  WeaponId,
  WeaponMasteryBonus,
  WeaponMasteryProfileId,
  WeaponTreeStore,
  WeaponVariantDef,
  WeaponVariantId,
} from './types';

export const WEAPON_TREE_STORAGE_KEY = 'magic_geometry_weapon_tree_v1';

export const WEAPON_MASTERY_MAX_RANK = 15;
export const WEAPON_MASTERY_POWER_MULTIPLIER = 0.65;

/**
 * Unified max mastery rank across all weapons (Lv. 15).
 */
export function getWeaponMaxMasteryRank(_weaponId: WeaponId): number {
  return WEAPON_MASTERY_MAX_RANK;
}

// Every weapon starts with its 1st (signature) ultimate unlocked AND the matching parent variant
// that leads to that ultimate — so every weapon logically starts at 2/X.
export const DEFAULT_UNLOCKED_VARIANTS: readonly WeaponVariantId[] = (() => {
  const list: WeaponVariantId[] = [];
  for (const w of WEAPON_ORDER) {
    const def = WEAPON_DEFS[w];
    const vars = def.variants ?? [];
    if (vars.length === 0) continue;
    const firstUltId = def.ultimates[0]?.id;
    const parentVar =
      (firstUltId ? vars.find((v) => v.ultimateIds.includes(firstUltId)) : undefined) ?? vars[0];
    if (parentVar && !list.includes(parentVar.id)) {
      list.push(parentVar.id);
    }
  }
  return list;
})();

// Every weapon has its 1st (signature) ultimate unlocked by default;
// remaining ultimates require unlocking their parent variant first and spending Polygons.
export function getDefaultUnlockedUltimates(): UltimateVariantId[] {
  const list: UltimateVariantId[] = [];
  for (const w of WEAPON_ORDER) {
    const firstUlt = WEAPON_DEFS[w].ultimates[0];
    if (firstUlt) list.push(firstUlt.id);
  }
  return list;
}

export function isDefaultUnlockedVariant(variantId: WeaponVariantId): boolean {
  return DEFAULT_UNLOCKED_VARIANTS.includes(variantId);
}

export function isDefaultUnlockedUltimate(
  weaponId: WeaponId,
  ultimateId: UltimateVariantId
): boolean {
  return WEAPON_DEFS[weaponId].ultimates[0]?.id === ultimateId;
}

export function getPrerequisiteVariantsForUltimate(
  weaponId: WeaponId,
  ultimateId: UltimateVariantId
): WeaponVariantDef[] {
  const vars = WEAPON_DEFS[weaponId].variants ?? [];
  return vars.filter((v) => v.ultimateIds.includes(ultimateId));
}

export function hasUltimatePrerequisiteMet(
  store: WeaponTreeStore | undefined,
  weaponId: WeaponId,
  ultimateId: UltimateVariantId
): boolean {
  if (isDefaultUnlockedUltimate(weaponId, ultimateId)) return true;
  const parents = getPrerequisiteVariantsForUltimate(weaponId, ultimateId);
  if (parents.length === 0) return true;
  return parents.some((v) => isVariantUnlocked(store, v.id));
}

// =========================================================================
// Rebalanced Polygon progression economy (order-independent):
//   - Merits (170 normal-equivalent orbs):     68,000  (MERIT_KILLS_COST = 400)
//   - Variants (28 purchasable):               60,000
//   - Ultimates (53 purchasable, escal.):     278,040
//   - Weapon Mastery R1–R8 (200 ranks):       417,640  (core ~20h progression)
//   Core gameplay subtotal:                   823,680
//   - Weapon Mastery R9–R15 (175 ranks):    1,468,120  (long-term prestige)
//   Total Mastery (375 ranks):              1,885,760
//   TOTAL PROGRESSION (incl. R9–R15):       2,291,800
// Plus 120,000 for 8 map styles (15,000 ea) + 50,000 Tesseract skins = 2,461,800 (Core+Cosmetics: 993,680).
// =========================================================================
const VARIANT_COST_BY_RARITY: Record<AbilityRarity, number> = {
  common: 800,
  rare: 1300,
  epic: 2200,
  mythic: 4000,
};

const ULTIMATE_COST_BY_RARITY: Record<AbilityRarity, number> = {
  common: 1000,
  rare: 1500,
  epic: 2400,
  mythic: 4800,
};

export const ULTIMATE_GLOBAL_ESCALATION = 80;
export const ULTIMATE_WEAPON_ESCALATION = 1000;

// Smooth monotonic mastery curve: R1..R8 core mastery (~16.7k avg/weapon), R9..R15 prestige.
const BASE_MASTERY_RANK_COSTS: readonly number[] = [
  200,
  350,
  600,
  1000,
  1600,
  2400,
  3500,
  4800,
  5400,
  6000,
  6600,
  7200,
  7800,
  8500,
  9300,
];

const MASTERY_RARITY_SCALE: Record<AbilityRarity, number> = {
  common: 0.8,
  rare: 1.0,
  epic: 1.2,
  mythic: 1.5,
};

export function getVariantCost(weaponId: WeaponId, variantId: WeaponVariantId): number {
  if (isDefaultUnlockedVariant(variantId)) return 0;
  const rarity: AbilityRarity = WEAPON_DEFS[weaponId].rarity ?? 'common';
  return VARIANT_COST_BY_RARITY[rarity];
}

export function getUltimateCostEscalation(
  weaponId: WeaponId,
  ultimateId: UltimateVariantId,
  store?: WeaponTreeStore
): {
  baseCost: number;
  globalOwned: number;
  weaponOwned: number;
  escalationAdd: number;
  cost: number;
} {
  if (isDefaultUnlockedUltimate(weaponId, ultimateId)) {
    return { baseCost: 0, globalOwned: 0, weaponOwned: 0, escalationAdd: 0, cost: 0 };
  }
  const rarity: AbilityRarity = WEAPON_DEFS[weaponId].rarity ?? 'common';
  const baseCost = ULTIMATE_COST_BY_RARITY[rarity];
  if (!store) {
    return { baseCost, globalOwned: 0, weaponOwned: 0, escalationAdd: 0, cost: baseCost };
  }
  const defaultSet = new Set<UltimateVariantId>(getDefaultUnlockedUltimates());
  const purchasedSet = new Set<UltimateVariantId>(
    store.unlockedUltimates.filter((u) => !defaultSet.has(u))
  );
  const globalOwned = purchasedSet.size;
  const weaponOwned = WEAPON_DEFS[weaponId].ultimates.filter(
    (u) => !isDefaultUnlockedUltimate(weaponId, u.id) && purchasedSet.has(u.id)
  ).length;
  const escalationAdd =
    globalOwned * ULTIMATE_GLOBAL_ESCALATION + weaponOwned * ULTIMATE_WEAPON_ESCALATION;
  return {
    baseCost,
    globalOwned,
    weaponOwned,
    escalationAdd,
    cost: baseCost + escalationAdd,
  };
}

export function getUltimateCost(
  weaponId: WeaponId,
  ultimateId: UltimateVariantId,
  store?: WeaponTreeStore
): number {
  return getUltimateCostEscalation(weaponId, ultimateId, store).cost;
}

export function getWeaponMasteryRankCost(weaponId: WeaponId, currentRank: number): number {
  const maxRank = getWeaponMaxMasteryRank(weaponId);
  if (currentRank >= maxRank) return 0;
  const base = BASE_MASTERY_RANK_COSTS[Math.max(0, Math.min(BASE_MASTERY_RANK_COSTS.length - 1, currentRank))];
  const rarity: AbilityRarity = WEAPON_DEFS[weaponId].rarity ?? 'common';
  return Math.round((base * MASTERY_RARITY_SCALE[rarity]) / 10) * 10;
}

export function getTotalProgressionPolygonCost(): {
  merits: number;
  variants: number;
  ultimates: number;
  mastery: number;
  total: number;
} {
  const totalNormalOrbs =
    MERIT_MAX_CAPS.normal +
    MERIT_MAX_CAPS.powerful * MERIT_POWERFUL_COST +
    MERIT_MAX_CAPS.ultimate * MERIT_ULTIMATE_COST * MERIT_POWERFUL_COST;
  const merits = totalNormalOrbs * MERIT_KILLS_COST;

  let variants = 0;
  let ultimates = 0;
  let mastery = 0;
  let totalPaidUlts = 0;

  for (const w of WEAPON_ORDER) {
    const def = WEAPON_DEFS[w];
    for (const v of def.variants ?? []) {
      variants += getVariantCost(w, v.id);
    }
    const paidUlts = def.ultimates.filter((u) => !isDefaultUnlockedUltimate(w, u.id));
    for (const u of paidUlts) {
      ultimates += getUltimateCost(w, u.id);
    }
    // Additive order-independent per-weapon escalation sum
    ultimates += ((paidUlts.length * (paidUlts.length - 1)) / 2) * ULTIMATE_WEAPON_ESCALATION;
    totalPaidUlts += paidUlts.length;

    const maxRank = getWeaponMaxMasteryRank(w);
    for (let r = 0; r < maxRank; r++) {
      mastery += getWeaponMasteryRankCost(w, r);
    }
  }

  // Additive order-independent global escalation sum
  ultimates += ((totalPaidUlts * (totalPaidUlts - 1)) / 2) * ULTIMATE_GLOBAL_ESCALATION;

  return {
    merits,
    variants,
    ultimates,
    mastery,
    total: merits + variants + ultimates + mastery,
  };
}

// =========================================================================
// Escalating Weapon Mastery Archetype System
// Each rank adds strictly MORE stat value than the previous rank:
//   rankWeight(r) = 1.0 + (r - 1) * 0.25  -> cumulative sum increases quadratically!
// =========================================================================
export function getMasteryStepWeight(rankNumber: number): number {
  if (rankNumber <= 0) return 0;
  return 1.0 + (rankNumber - 1) * 0.25;
}

function getCumulativeMasteryWeight(rank: number): number {
  let sum = 0;
  for (let i = 1; i <= rank; i++) sum += getMasteryStepWeight(i);
  return sum;
}

const WEAPON_MASTERY_PROFILES: Record<WeaponId, WeaponMasteryProfileId> = {
  lance: 'projectile',
  cube_volley: 'projectile',
  disc: 'projectile',
  star_boomerang: 'projectile',
  laser: 'beam',
  arc: 'beam',
  solar_beam: 'beam',
  prism_array: 'beam',
  kaleideod: 'beam',
  orbit: 'orbit',
  scythe: 'melee',
  whip: 'melee',
  pendulum: 'melee',
  guillotine: 'melee',
  quake: 'zone',
  trail: 'zone',
  tesseract_mines: 'zone',
  mortar: 'zone',
  vortex: 'zone',
  diapason: 'zone',
  minkowski: 'zone',
  barrier_3d: 'zone',
  hyperfold: 'summon',
  familiar: 'summon',
  pylon: 'summon',
};

export function getWeaponMasteryProfile(weaponId: WeaponId): WeaponMasteryProfileId {
  return WEAPON_MASTERY_PROFILES[weaponId] ?? 'projectile';
}

interface ProfileScaling {
  dmgPerW: number;
  reloadPerW: number;
  areaPerW: number;
  critChancePerW: number;
  critDmgPerW: number;
  speedPerW: number;
  durationPerW: number;
}

const PROFILE_SCALING: Record<WeaponMasteryProfileId, ProfileScaling> = {
  projectile: {
    dmgPerW: 0.032,
    reloadPerW: 0.018,
    areaPerW: 0.009,
    critChancePerW: 0.010,
    critDmgPerW: 0.025,
    speedPerW: 0.024,
    durationPerW: 0.0,
  },
  beam: {
    dmgPerW: 0.035,
    reloadPerW: 0.015,
    areaPerW: 0.014,
    critChancePerW: 0.012,
    critDmgPerW: 0.032,
    speedPerW: 0.0,
    durationPerW: 0.016,
  },
  orbit: {
    dmgPerW: 0.030,
    reloadPerW: 0.014,
    areaPerW: 0.020,
    critChancePerW: 0.008,
    critDmgPerW: 0.020,
    speedPerW: 0.026,
    durationPerW: 0.0,
  },
  melee: {
    dmgPerW: 0.038,
    reloadPerW: 0.016,
    areaPerW: 0.022,
    critChancePerW: 0.011,
    critDmgPerW: 0.030,
    speedPerW: 0.0,
    durationPerW: 0.0,
  },
  zone: {
    dmgPerW: 0.033,
    reloadPerW: 0.015,
    areaPerW: 0.024,
    critChancePerW: 0.007,
    critDmgPerW: 0.018,
    speedPerW: 0.0,
    durationPerW: 0.026,
  },
  summon: {
    dmgPerW: 0.032,
    reloadPerW: 0.020,
    areaPerW: 0.014,
    critChancePerW: 0.009,
    critDmgPerW: 0.024,
    speedPerW: 0.018,
    durationPerW: 0.024,
  },
};

function createZeroWeaponRanks(): Record<WeaponId, number> {
  const ranks = {} as Record<WeaponId, number>;
  for (const w of WEAPON_ORDER) {
    ranks[w] = 0;
  }
  return ranks;
}

export function createDefaultWeaponTreeStore(): WeaponTreeStore {
  return {
    unlockedVariants: [...DEFAULT_UNLOCKED_VARIANTS],
    unlockedUltimates: getDefaultUnlockedUltimates(),
    weaponRanks: createZeroWeaponRanks(),
  };
}

export function sanitizeWeaponTreeStore(
  raw: Partial<WeaponTreeStore> | null | undefined
): WeaponTreeStore {
  const defaults = createDefaultWeaponTreeStore();
  if (!raw) return defaults;

  const validVariants = new Set<WeaponVariantId>(defaults.unlockedVariants);
  const allVariantIds = new Set<WeaponVariantId>();
  const allUltimateIds = new Set<UltimateVariantId>();
  for (const w of WEAPON_ORDER) {
    const def = WEAPON_DEFS[w];
    if (def.variants) {
      for (const v of def.variants) allVariantIds.add(v.id);
    }
    for (const u of def.ultimates) allUltimateIds.add(u.id);
  }

  if (Array.isArray(raw.unlockedVariants)) {
    for (const v of raw.unlockedVariants) {
      if (allVariantIds.has(v as WeaponVariantId)) {
        validVariants.add(v as WeaponVariantId);
      }
    }
  }

  const validUltimates = new Set<UltimateVariantId>(defaults.unlockedUltimates);
  if (Array.isArray(raw.unlockedUltimates)) {
    for (const u of raw.unlockedUltimates) {
      if (allUltimateIds.has(u as UltimateVariantId)) {
        validUltimates.add(u as UltimateVariantId);
      }
    }
  }

  const ranks = createZeroWeaponRanks();
  if (raw.weaponRanks && typeof raw.weaponRanks === 'object') {
    for (const w of WEAPON_ORDER) {
      const n = Math.floor(Number(raw.weaponRanks[w]) || 0);
      ranks[w] = Math.max(0, Math.min(getWeaponMaxMasteryRank(w), n));
    }
  }

  return {
    unlockedVariants: Array.from(validVariants),
    unlockedUltimates: Array.from(validUltimates),
    weaponRanks: ranks,
  };
}

export function loadWeaponTreeStore(): WeaponTreeStore {
  try {
    const raw = localStorage.getItem(WEAPON_TREE_STORAGE_KEY);
    if (!raw) return createDefaultWeaponTreeStore();
    return sanitizeWeaponTreeStore(JSON.parse(raw) as Partial<WeaponTreeStore>);
  } catch {
    return createDefaultWeaponTreeStore();
  }
}

export function saveWeaponTreeStore(store: WeaponTreeStore): WeaponTreeStore {
  const clean = sanitizeWeaponTreeStore(store);
  if (isDebugSandboxActive()) return clean;
  try {
    localStorage.setItem(WEAPON_TREE_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }
  return clean;
}

export function isVariantUnlocked(
  store: WeaponTreeStore | undefined,
  variantId: WeaponVariantId
): boolean {
  if (isDefaultUnlockedVariant(variantId)) return true;
  if (!store) return false;
  return store.unlockedVariants.includes(variantId);
}

export function isUltimateUnlocked(
  store: WeaponTreeStore | undefined,
  weaponId: WeaponId,
  ultimateId: UltimateVariantId
): boolean {
  if (isDefaultUnlockedUltimate(weaponId, ultimateId)) return true;
  if (!store) return false;
  return store.unlockedUltimates.includes(ultimateId);
}

export function computeWeaponMasteryBonusAtRank(
  weaponId: WeaponId,
  rawRank: number
): WeaponMasteryBonus {
  const maxRank = getWeaponMaxMasteryRank(weaponId);
  const rank = Math.max(0, Math.min(maxRank, Math.floor(rawRank)));
  const profile = getWeaponMasteryProfile(weaponId);
  const sc = PROFILE_SCALING[profile];
  const cumW = getCumulativeMasteryWeight(rank);

  const scaledCumW = cumW * WEAPON_MASTERY_POWER_MULTIPLIER;

  const halfReached = rank >= 6;
  const advancedReached = rank >= 11; // ~75% Mastery milestone (Tier 28 target profile)
  const maxReached = rank >= maxRank;

  const bonusProjectiles =
    (profile === 'projectile' || profile === 'summon' || weaponId === 'tesseract_mines') && advancedReached
      ? 1
      : 0;
  const bonusPierce =
    (profile === 'projectile' || profile === 'beam') && halfReached
      ? maxReached
        ? 2
        : 1
      : 0;
  const bonusBounce =
    weaponId === 'disc' || weaponId === 'lance' || weaponId === 'cube_volley'
      ? advancedReached
        ? 1
        : 0
      : 0;

  return {
    rank,
    maxRank,
    profile,
    damageMult: 1 + scaledCumW * sc.dmgPerW,
    reloadBonus: scaledCumW * sc.reloadPerW,
    areaMult: 1 + scaledCumW * sc.areaPerW,
    critChanceBonus: Math.min(0.6, scaledCumW * sc.critChancePerW),
    critDamageBonus: scaledCumW * sc.critDmgPerW,
    speedBonus: scaledCumW * sc.speedPerW,
    durationBonus: scaledCumW * sc.durationPerW,
    bonusProjectiles,
    bonusPierce,
    bonusBounce,
  };
}

export function getWeaponMasteryBonus(
  store: WeaponTreeStore | undefined,
  weaponId: WeaponId
): WeaponMasteryBonus {
  const rank = store ? (store.weaponRanks[weaponId] ?? 0) : 0;
  return computeWeaponMasteryBonusAtRank(weaponId, rank);
}

function formatPctPill(val: number, label: string): string {
  return `+${Math.round(val * 100)}% ${label}`;
}

export function getWeaponMasteryStatPills(
  weaponId: WeaponId,
  rank: number,
  lang: 'fr' | 'en'
): string[] {
  const b = computeWeaponMasteryBonusAtRank(weaponId, rank);
  const isFr = lang === 'fr';
  const pills: string[] = [];
  if (b.damageMult > 1.001) pills.push(formatPctPill(b.damageMult - 1, isFr ? 'DÉG' : 'DMG'));
  if (b.reloadBonus > 0.001) pills.push(formatPctPill(b.reloadBonus, isFr ? 'Cad.' : 'RoF'));
  if (b.areaMult > 1.001) pills.push(formatPctPill(b.areaMult - 1, isFr ? 'Zone' : 'Area'));
  if (b.critChanceBonus > 0.001) pills.push(formatPctPill(b.critChanceBonus, 'Crit'));
  if (b.critDamageBonus > 0.001) pills.push(formatPctPill(b.critDamageBonus, isFr ? 'Crit×' : 'CDmg'));
  if (b.speedBonus > 0.001) pills.push(formatPctPill(b.speedBonus, isFr ? 'Vit.' : 'Spd'));
  if (b.durationBonus > 0.001) pills.push(formatPctPill(b.durationBonus, isFr ? 'Durée' : 'Dur.'));
  if (b.bonusProjectiles > 0) pills.push(`+${b.bonusProjectiles} ${isFr ? 'Proj.' : 'Proj.'}`);
  if (b.bonusPierce > 0) pills.push(`+${b.bonusPierce} ${isFr ? 'Perce' : 'Pierce'}`);
  if (b.bonusBounce > 0) pills.push(`+${b.bonusBounce} ${isFr ? 'Reb.' : 'Bnc.'}`);
  return pills.length > 0 ? pills : [isFr ? 'Base Lv.0' : 'Base Lv.0'];
}

export function getWeaponMasteryNextDeltaPills(
  weaponId: WeaponId,
  currentRank: number,
  lang: 'fr' | 'en'
): string[] {
  const maxRank = getWeaponMaxMasteryRank(weaponId);
  if (currentRank >= maxRank) return [];
  const cur = computeWeaponMasteryBonusAtRank(weaponId, currentRank);
  const nxt = computeWeaponMasteryBonusAtRank(weaponId, currentRank + 1);
  const isFr = lang === 'fr';
  const pills: string[] = [];
  const dDmg = nxt.damageMult - cur.damageMult;
  const dRof = nxt.reloadBonus - cur.reloadBonus;
  const dArea = nxt.areaMult - cur.areaMult;
  const dCrit = nxt.critChanceBonus - cur.critChanceBonus;
  const dCritDmg = nxt.critDamageBonus - cur.critDamageBonus;
  const dSpd = nxt.speedBonus - cur.speedBonus;
  const dDur = nxt.durationBonus - cur.durationBonus;
  if (dDmg > 0.001) pills.push(formatPctPill(dDmg, isFr ? 'DÉG' : 'DMG'));
  if (dRof > 0.001) pills.push(formatPctPill(dRof, isFr ? 'Cad.' : 'RoF'));
  if (dArea > 0.001) pills.push(formatPctPill(dArea, isFr ? 'Zone' : 'Area'));
  if (dCrit > 0.001) pills.push(formatPctPill(dCrit, 'Crit'));
  if (dCritDmg > 0.001) pills.push(formatPctPill(dCritDmg, isFr ? 'Crit×' : 'CDmg'));
  if (dSpd > 0.001) pills.push(formatPctPill(dSpd, isFr ? 'Vit.' : 'Spd'));
  if (dDur > 0.001) pills.push(formatPctPill(dDur, isFr ? 'Durée' : 'Dur.'));
  if (nxt.bonusProjectiles > cur.bonusProjectiles) {
    pills.push(`+${nxt.bonusProjectiles - cur.bonusProjectiles} ${isFr ? 'Proj.' : 'Proj.'}`);
  }
  if (nxt.bonusPierce > cur.bonusPierce) {
    pills.push(`+${nxt.bonusPierce - cur.bonusPierce} ${isFr ? 'Perce' : 'Pierce'}`);
  }
  if (nxt.bonusBounce > cur.bonusBounce) {
    pills.push(`+${nxt.bonusBounce - cur.bonusBounce} ${isFr ? 'Reb.' : 'Bnc.'}`);
  }
  return pills;
}

export function purchaseWeaponVariant(
  tree: WeaponTreeStore,
  meritStore: MeritStore,
  weaponId: WeaponId,
  variantId: WeaponVariantId
): { tree: WeaponTreeStore; meritStore: MeritStore; bought: boolean } {
  if (isVariantUnlocked(tree, variantId)) {
    return { tree, meritStore, bought: false };
  }
  const cost = getVariantCost(weaponId, variantId);
  if (meritStore.killBank < cost) {
    return { tree, meritStore, bought: false };
  }
  const nextMerit = saveMeritStore({
    ...meritStore,
    killBank: meritStore.killBank - cost,
  });
  const nextTree = saveWeaponTreeStore({
    ...tree,
    unlockedVariants: [...tree.unlockedVariants, variantId],
  });
  return { tree: nextTree, meritStore: nextMerit, bought: true };
}

export function purchaseWeaponUltimate(
  tree: WeaponTreeStore,
  meritStore: MeritStore,
  weaponId: WeaponId,
  ultimateId: UltimateVariantId
): { tree: WeaponTreeStore; meritStore: MeritStore; bought: boolean } {
  if (isUltimateUnlocked(tree, weaponId, ultimateId)) {
    return { tree, meritStore, bought: false };
  }
  if (!hasUltimatePrerequisiteMet(tree, weaponId, ultimateId)) {
    return { tree, meritStore, bought: false };
  }
  const cost = getUltimateCost(weaponId, ultimateId, tree);
  if (meritStore.killBank < cost) {
    return { tree, meritStore, bought: false };
  }
  const nextMerit = saveMeritStore({
    ...meritStore,
    killBank: meritStore.killBank - cost,
  });
  const nextTree = saveWeaponTreeStore({
    ...tree,
    unlockedUltimates: [...tree.unlockedUltimates, ultimateId],
  });
  return { tree: nextTree, meritStore: nextMerit, bought: true };
}

export function purchaseWeaponMasteryRank(
  tree: WeaponTreeStore,
  meritStore: MeritStore,
  weaponId: WeaponId
): { tree: WeaponTreeStore; meritStore: MeritStore; bought: boolean } {
  const curr = tree.weaponRanks[weaponId] ?? 0;
  const maxRank = getWeaponMaxMasteryRank(weaponId);
  if (curr >= maxRank) {
    return { tree, meritStore, bought: false };
  }
  const cost = getWeaponMasteryRankCost(weaponId, curr);
  if (meritStore.killBank < cost) {
    return { tree, meritStore, bought: false };
  }
  const nextMerit = saveMeritStore({
    ...meritStore,
    killBank: meritStore.killBank - cost,
  });
  const nextTree = saveWeaponTreeStore({
    ...tree,
    weaponRanks: {
      ...tree.weaponRanks,
      [weaponId]: curr + 1,
    },
  });
  return { tree: nextTree, meritStore: nextMerit, bought: true };
}

export function getWeaponNodeUnlockStats(
  tree: WeaponTreeStore,
  weaponId: WeaponId
): {
  unlockedVariants: number;
  totalVariants: number;
  unlockedUltimates: number;
  totalUltimates: number;
  rank: number;
  maxRank: number;
  hasAffordable: boolean;
} {
  const def = WEAPON_DEFS[weaponId];
  const variants = def.variants ?? [];
  const unlockedVariants = variants.filter((v) => isVariantUnlocked(tree, v.id)).length;
  const unlockedUltimates = def.ultimates.filter((u) =>
    isUltimateUnlocked(tree, weaponId, u.id)
  ).length;
  return {
    unlockedVariants,
    totalVariants: variants.length,
    unlockedUltimates,
    totalUltimates: def.ultimates.length,
    rank: tree.weaponRanks[weaponId] ?? 0,
    maxRank: getWeaponMaxMasteryRank(weaponId),
    hasAffordable: false,
  };
}

export function getWeaponTreeSummary(tree: WeaponTreeStore): {
  unlockedVariants: number;
  totalVariants: number;
  unlockedUltimates: number;
  totalUltimates: number;
  totalRanks: number;
  maxTotalRanks: number;
  unlockCompletionPct: number;
  grandCompletionPct: number;
} {
  let unlockedVariants = 0;
  let totalVariants = 0;
  let unlockedUltimates = 0;
  let totalUltimates = 0;
  let totalRanks = 0;
  let maxTotalRanks = 0;

  for (const w of WEAPON_ORDER) {
    const def = WEAPON_DEFS[w];
    const vars = def.variants ?? [];
    totalVariants += vars.length;
    unlockedVariants += vars.filter((v) => isVariantUnlocked(tree, v.id)).length;
    totalUltimates += def.ultimates.length;
    unlockedUltimates += def.ultimates.filter((u) => isUltimateUnlocked(tree, w, u.id)).length;
    totalRanks += tree.weaponRanks[w] ?? 0;
    maxTotalRanks += getWeaponMaxMasteryRank(w);
  }

  const unlockTotal = totalVariants + totalUltimates;
  const unlockDone = unlockedVariants + unlockedUltimates;
  const grandTotal = unlockTotal + maxTotalRanks;
  const grandDone = unlockDone + totalRanks;

  return {
    unlockedVariants,
    totalVariants,
    unlockedUltimates,
    totalUltimates,
    totalRanks,
    maxTotalRanks,
    unlockCompletionPct: unlockTotal > 0 ? Math.round((unlockDone / unlockTotal) * 100) : 100,
    grandCompletionPct: grandTotal > 0 ? Math.round((grandDone / grandTotal) * 100) : 100,
  };
}

export interface SanctuaryWeaponNode {
  weaponId: WeaponId;
  worldX: number;
  worldZ: number;
  tier: 'common' | 'rare' | 'epic' | 'mythic';
  stage: 1 | 2 | 3 | 4;
}

// East Wing of the 3D Sanctuary (X > +15 -> +84):
export const SANCTUARY_WEAPON_NODES: readonly SanctuaryWeaponNode[] = [
  // Stage 1 — Common Trunk & Canopy
  { weaponId: 'lance', worldX: 16.5, worldZ: 0.0, tier: 'common', stage: 1 },
  { weaponId: 'cube_volley', worldX: 21.0, worldZ: -19.0, tier: 'common', stage: 1 },
  { weaponId: 'disc', worldX: 25.0, worldZ: -12.0, tier: 'common', stage: 1 },
  { weaponId: 'star_boomerang', worldX: 26.0, worldZ: 0.0, tier: 'common', stage: 1 },
  { weaponId: 'whip', worldX: 25.0, worldZ: 12.0, tier: 'common', stage: 1 },
  { weaponId: 'quake', worldX: 34.0, worldZ: -22.5, tier: 'common', stage: 1 },
  { weaponId: 'trail', worldX: 34.0, worldZ: 22.5, tier: 'common', stage: 1 },

  // Stage 2 — Rare Specialists
  { weaponId: 'tesseract_mines', worldX: 47.0, worldZ: -28.0, tier: 'rare', stage: 2 },
  { weaponId: 'laser', worldX: 46.5, worldZ: -18.5, tier: 'rare', stage: 2 },
  { weaponId: 'orbit', worldX: 46.5, worldZ: -9.2, tier: 'rare', stage: 2 },
  { weaponId: 'prism_array', worldX: 46.5, worldZ: 0.0, tier: 'rare', stage: 2 },
  { weaponId: 'arc', worldX: 46.5, worldZ: 9.2, tier: 'rare', stage: 2 },
  { weaponId: 'scythe', worldX: 46.5, worldZ: 18.5, tier: 'rare', stage: 2 },
  { weaponId: 'guillotine', worldX: 47.0, worldZ: 28.0, tier: 'rare', stage: 2 },

  // Stage 3 — Epic Powerhouses
  { weaponId: 'familiar', worldX: 65.5, worldZ: -24.0, tier: 'epic', stage: 3 },
  { weaponId: 'mortar', worldX: 65.5, worldZ: -12.0, tier: 'epic', stage: 3 },
  { weaponId: 'solar_beam', worldX: 65.5, worldZ: 0.0, tier: 'epic', stage: 3 },
  { weaponId: 'pylon', worldX: 65.5, worldZ: 12.0, tier: 'epic', stage: 3 },
  { weaponId: 'vortex', worldX: 65.5, worldZ: 24.0, tier: 'epic', stage: 3 },
  { weaponId: 'barrier_3d', worldX: 65.5, worldZ: 34.0, tier: 'epic', stage: 3 },

  // Stage 4 — Apex Singularities
  { weaponId: 'pendulum', worldX: 83.5, worldZ: -20.0, tier: 'epic', stage: 4 },
  { weaponId: 'diapason', worldX: 83.5, worldZ: -10.0, tier: 'epic', stage: 4 },
  { weaponId: 'kaleideod', worldX: 83.5, worldZ: 0.0, tier: 'mythic', stage: 4 },
  { weaponId: 'minkowski', worldX: 83.5, worldZ: 10.0, tier: 'mythic', stage: 4 },
  { weaponId: 'hyperfold', worldX: 83.5, worldZ: 20.0, tier: 'mythic', stage: 4 },
];

export const SANCTUARY_WEAPON_TIER_ANCHORS: ReadonlyArray<{
  stage: 1 | 2 | 3 | 4;
  worldX: number;
  worldZ: number;
  labelFr: string;
  labelEn: string;
  accentHex: string;
}> = [
  { stage: 1, worldX: 25.0, worldZ: -29.0, labelFr: 'I · COMMUNES', labelEn: 'I · COMMON', accentHex: '#3F3F46' },
  { stage: 2, worldX: 46.5, worldZ: -38.0, labelFr: 'II · RARES', labelEn: 'II · RARE', accentHex: '#0284C7' },
  { stage: 3, worldX: 65.5, worldZ: -35.5, labelFr: 'III · ÉPIQUES', labelEn: 'III · EPIC', accentHex: '#7C3AED' },
  { stage: 4, worldX: 83.5, worldZ: -31.5, labelFr: 'IV · APEX', labelEn: 'IV · APEX', accentHex: '#D97706' },
];

export const SANCTUARY_WEAPON_NODE_MAP: Record<WeaponId, SanctuaryWeaponNode> = (() => {
  const m = {} as Record<WeaponId, SanctuaryWeaponNode>;
  for (const n of SANCTUARY_WEAPON_NODES) {
    m[n.weaponId] = n;
  }
  return m;
})();

export const SANCTUARY_WEAPON_EDGES: ReadonlyArray<[WeaponId, WeaponId]> = [
  ['lance', 'cube_volley'],
  ['cube_volley', 'disc'],
  ['lance', 'disc'],
  ['lance', 'star_boomerang'],
  ['lance', 'whip'],
  ['disc', 'star_boomerang'],
  ['star_boomerang', 'whip'],
  ['disc', 'quake'],
  ['whip', 'trail'],

  ['cube_volley', 'laser'],
  ['quake', 'tesseract_mines'],
  ['quake', 'laser'],
  ['disc', 'laser'],
  ['disc', 'orbit'],
  ['star_boomerang', 'orbit'],
  ['star_boomerang', 'prism_array'],
  ['star_boomerang', 'arc'],
  ['whip', 'arc'],
  ['whip', 'scythe'],
  ['trail', 'scythe'],
  ['trail', 'guillotine'],

  ['tesseract_mines', 'familiar'],
  ['laser', 'familiar'],
  ['laser', 'mortar'],
  ['orbit', 'mortar'],
  ['prism_array', 'solar_beam'],
  ['laser', 'solar_beam'],
  ['prism_array', 'pylon'],
  ['orbit', 'pylon'],
  ['arc', 'pylon'],
  ['scythe', 'pylon'],
  ['scythe', 'vortex'],
  ['guillotine', 'vortex'],
  ['scythe', 'barrier_3d'],
  ['guillotine', 'barrier_3d'],

  ['familiar', 'pendulum'],
  ['mortar', 'pendulum'],
  ['mortar', 'diapason'],
  ['solar_beam', 'diapason'],
  ['solar_beam', 'kaleideod'],
  ['diapason', 'kaleideod'],
  ['pylon', 'minkowski'],
  ['minkowski', 'kaleideod'],
  ['vortex', 'minkowski'],
  ['vortex', 'hyperfold'],
  ['barrier_3d', 'hyperfold'],
];
