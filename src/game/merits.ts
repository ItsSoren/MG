import { isConstellationSkillUnlocked } from './progression';
import { isDebugSandboxActive } from './debugSandbox';
import type { MeritBonuses, MeritSkillDef, MeritSkillId, MeritStore, MeritTier } from './types';

const MERIT_STORAGE_KEY = 'hyperplan_merits_v1';

export const MERIT_KILLS_COST = 400;
export const MERIT_POWERFUL_COST = 6;
export const MERIT_ULTIMATE_COST = 2;

export const MERIT_MAX_CAPS: Record<MeritTier, number> = {
  normal: 50,
  powerful: 10,
  ultimate: 5,
};

export const MERIT_SIPHON_REGEN_CAP = 1.2;

// Progression-calibrated weights (×1 · ×2 · ×5) creating a real ×3.5–×5 Tier 1 -> Tier 28 power gap with Weapon Mastery.
export const MERIT_TIER_WEIGHT: Record<MeritTier, number> = {
  normal: 1,
  powerful: 2,
  ultimate: 5,
};

export const MERIT_TIER_META: Record<
  MeritTier,
  {
    label: string;
    labelFr: string;
    shortLabel: string;
    shortLabelFr: string;
    multiplierText: string;
    coreHex: string;
    glowHex: string;
  }
> = {
  normal: {
    label: 'Normal Merit',
    labelFr: 'Mérite Normal',
    shortLabel: 'Normal',
    shortLabelFr: 'Normal',
    multiplierText: `×${MERIT_TIER_WEIGHT.normal}`,
    coreHex: '#2DD4BF',
    glowHex: '#10B981',
  },
  powerful: {
    label: 'Powerful Merit',
    labelFr: 'Mérite Puissant',
    shortLabel: 'Powerful',
    shortLabelFr: 'Puissant',
    multiplierText: `×${MERIT_TIER_WEIGHT.powerful}`,
    coreHex: '#38BDF8',
    glowHex: '#0EA5E9',
  },
  ultimate: {
    label: 'Ultimate Merit',
    labelFr: 'Mérite Ultime',
    shortLabel: 'Ultimate',
    shortLabelFr: 'Ultime',
    multiplierText: `×${MERIT_TIER_WEIGHT.ultimate}`,
    coreHex: '#D946EF',
    glowHex: '#A855F7',
  },
};

export const MERIT_SKILL_ORDER: MeritSkillId[] = [
  'vitality',
  'might',
  'haste',
  'velocity',
  'amplitude',
  'compression',
  'siphon',
  'pact_swarm',
  'pact_ascension',
  'pact_void',
];

// 10 Luminous Astral Stars arranged as a spacious floating 3D Tesseract in the West Wing (X < -12)
// Persistent IDs are preserved; display names & balanced bonuses are modernized.
export const MERIT_SKILLS: Record<MeritSkillId, MeritSkillDef> = {
  vitality: {
    id: 'vitality',
    name: 'Châssis Intégral',
    shortName: 'Intégrité',
    category: 'core',
    maxSlots: 5,
    unitLabel: '+6% PV Max',
    description: 'Renforce la structure géométrique du tesseract pour encaisser davantage.',
    perUnitSummary: `+6% PV max / unité (×${MERIT_TIER_WEIGHT.normal} · ×${MERIT_TIER_WEIGHT.powerful} · ×${MERIT_TIER_WEIGHT.ultimate})`,
    accentHex: '#16A34A',
    glowHex: '#22C55E',
    posX: 50,
    posY: 12,
    worldX: -38.8,
    worldY: 3.45,
    worldZ: -12.6,
  },
  might: {
    id: 'might',
    name: 'Vecteur de Rupture',
    shortName: 'Impact',
    category: 'core',
    maxSlots: 5,
    unitLabel: '+5% Dégâts',
    description: 'Amplifie la puissance d’impact de l’ensemble de votre arsenal.',
    perUnitSummary: '+5% dégâts globaux / unité',
    accentHex: '#E11D48',
    glowHex: '#FB7185',
    posX: 18,
    posY: 31,
    worldX: -43.5,
    worldY: 2.05,
    worldZ: 4.8,
  },
  haste: {
    id: 'haste',
    name: 'Métronome 4D',
    shortName: 'Cadence',
    category: 'core',
    maxSlots: 5,
    unitLabel: '+4% Cadence',
    description: 'Accélère la fréquence de tir et de récupération de toutes vos armes.',
    perUnitSummary: '+4% cadence d’attaque / unité',
    accentHex: '#CA8A04',
    glowHex: '#FACC15',
    posX: 82,
    posY: 31,
    worldX: -20.8,
    worldY: 2.05,
    worldZ: -16.2,
  },
  compression: {
    id: 'compression',
    name: 'Noyau Compact',
    shortName: 'Densité',
    category: 'core',
    maxSlots: 3,
    unitLabel: '-3% Taille',
    description: 'Condense votre volume et votre hitbox pour vous faufiler entre les tirs.',
    perUnitSummary: '-3% taille & hitbox / unité (cap -35%)',
    accentHex: '#18181B',
    glowHex: '#64748B',
    posX: 35,
    posY: 42,
    worldX: -35.4,
    worldY: 2.95,
    worldZ: 2.6,
  },
  siphon: {
    id: 'siphon',
    name: 'Puits d’Attraction',
    shortName: 'Siphon',
    category: 'core',
    maxSlots: 4,
    unitLabel: '+0.06 PV/s · +6% Aimant',
    description: `Régénération soutenue (cap ${MERIT_SIPHON_REGEN_CAP.toFixed(2)} PV/s) et rayon d’aspiration accru.`,
    perUnitSummary: `+0.06 PV/s (cap ${MERIT_SIPHON_REGEN_CAP.toFixed(2)}) · +6% aimant / unité`,
    accentHex: '#059669',
    glowHex: '#34D399',
    posX: 65,
    posY: 42,
    worldX: -23.2,
    worldY: 2.95,
    worldZ: -7.8,
  },
  velocity: {
    id: 'velocity',
    name: 'Élan Géodésique',
    shortName: 'Vélocité',
    category: 'core',
    maxSlots: 4,
    unitLabel: '+3% Vitesse',
    description: 'Fluidifie vos déplacements pour esquiver et traverser les vagues.',
    perUnitSummary: '+3% vitesse de déplacement / unité',
    accentHex: '#3F3F46',
    glowHex: '#94A3B8',
    posX: 37,
    posY: 58,
    worldX: -27.8,
    worldY: 2.55,
    worldZ: 7.5,
  },
  amplitude: {
    id: 'amplitude',
    name: 'Horizon Étendu',
    shortName: 'Amplitude',
    category: 'core',
    maxSlots: 4,
    unitLabel: '+4% Zone',
    description: 'Élargit rayons, orbites, ondes de choc et zones d’impact.',
    perUnitSummary: '+4% portée & rayon / unité',
    accentHex: '#0284C7',
    glowHex: '#38BDF8',
    posX: 63,
    posY: 58,
    worldX: -19.4,
    worldY: 2.55,
    worldZ: -0.9,
  },
  pact_swarm: {
    id: 'pact_swarm',
    name: 'Loi de Prolifération',
    shortName: 'Prolifération',
    category: 'pact',
    maxSlots: 3,
    unitLabel: '+6% Ennemis · +10% XP',
    description: 'Densifie les essaims hostiles pour récolter davantage d’XP et de Polygones.',
    perUnitSummary: '+6% ennemis · +10% XP / unité',
    accentHex: '#D97706',
    glowHex: '#FBBF24',
    posX: 22,
    posY: 69,
    worldX: -30.2,
    worldY: 1.65,
    worldZ: 14.7,
  },
  pact_void: {
    id: 'pact_void',
    name: 'Serment du Monolithe',
    shortName: 'Surcharge',
    category: 'pact',
    maxSlots: 3,
    unitLabel: '+7% Dégâts · +5% Zone · +10% PV Enn.',
    description: 'Pousse dégâts et amplitude contre des ennemis sensiblement plus résistants.',
    perUnitSummary: '+7% DMG, +5% zone · +10% PV ennemis',
    accentHex: '#7C3AED',
    glowHex: '#A78BFA',
    posX: 78,
    posY: 69,
    worldX: -12.2,
    worldY: 1.65,
    worldZ: -3.3,
  },
  pact_ascension: {
    id: 'pact_ascension',
    name: 'Décret des Anomalies',
    shortName: 'Anomalies',
    category: 'pact',
    maxSlots: 2,
    unitLabel: '+4% Élites · +8% XP · +Relances',
    description: 'Convoque plus d’anomalies élites, accroît l’XP et octroie des relances.',
    perUnitSummary: '+4% élites · +8% XP · +1/+2/+3 relances',
    accentHex: '#DB2777',
    glowHex: '#F472B6',
    posX: 50,
    posY: 86,
    worldX: -16.0,
    worldY: 1.35,
    worldZ: 10.9,
  },
};

const MERIT_SKILLS_EN: Record<
  MeritSkillId,
  { name: string; shortName: string; unitLabel: string; description: string; perUnitSummary: string }
> = {
  vitality: {
    name: 'Integral Chassis',
    shortName: 'Integrity',
    unitLabel: '+6% Max HP',
    description: 'Reinforces the tesseract frame to endure heavier waves.',
    perUnitSummary: `+6% max HP / unit (×${MERIT_TIER_WEIGHT.normal} · ×${MERIT_TIER_WEIGHT.powerful} · ×${MERIT_TIER_WEIGHT.ultimate})`,
  },
  might: {
    name: 'Rupture Vector',
    shortName: 'Impact',
    unitLabel: '+5% Damage',
    description: 'Amplifies global damage output across your entire arsenal.',
    perUnitSummary: '+5% global damage / unit',
  },
  haste: {
    name: '4D Metronome',
    shortName: 'Cadence',
    unitLabel: '+4% Cadence',
    description: 'Speeds up fire rate and recovery across all weapons.',
    perUnitSummary: '+4% attack cadence / unit',
  },
  velocity: {
    name: 'Geodesic Drift',
    shortName: 'Velocity',
    unitLabel: '+3% Speed',
    description: 'Sharpens movement velocity to dodge volleys and sweep shards.',
    perUnitSummary: '+3% move speed / unit',
  },
  amplitude: {
    name: 'Expanded Horizon',
    shortName: 'Amplitude',
    unitLabel: '+4% Area',
    description: 'Widens beams, orbits, shockwaves, and blast radii.',
    perUnitSummary: '+4% reach & radius / unit',
  },
  compression: {
    name: 'Compact Core',
    shortName: 'Density',
    unitLabel: '-3% Size',
    description: 'Condenses your tesseract volume and hitbox to weave through fire.',
    perUnitSummary: '-3% size & hitbox / unit (cap -35%)',
  },
  siphon: {
    name: 'Gravity Well',
    shortName: 'Siphon',
    unitLabel: '+0.06 HP/s · +6% Magnet',
    description: `Sustained passive regen (cap ${MERIT_SIPHON_REGEN_CAP.toFixed(2)} HP/s) and stronger shard pull.`,
    perUnitSummary: `+0.06 HP/s (cap ${MERIT_SIPHON_REGEN_CAP.toFixed(2)}) · +6% magnet / unit`,
  },
  pact_swarm: {
    name: 'Law of Proliferation',
    shortName: 'Swarm',
    unitLabel: '+6% Enemies · +10% XP',
    description: 'Thickens hostile waves for higher XP and Polygon yields.',
    perUnitSummary: '+6% enemies · +10% XP / unit',
  },
  pact_ascension: {
    name: 'Anomaly Decree',
    shortName: 'Anomalies',
    unitLabel: '+4% Elites · +8% XP · +Rerolls',
    description: 'Summons more elite anomalies, bonus XP, and extra in-run rerolls.',
    perUnitSummary: '+4% elites · +8% XP · +1/+2/+3 rerolls',
  },
  pact_void: {
    name: 'Monolith Oath',
    shortName: 'Overload',
    unitLabel: '+7% Damage · +5% Area · +10% Enemy HP',
    description: 'Trades tougher foes for stronger damage and expanded area.',
    perUnitSummary: '+7% DMG, +5% area · +10% enemy HP',
  },
};

export function getMeritSkillText(
  skillId: MeritSkillId,
  lang: 'fr' | 'en'
): { name: string; shortName: string; unitLabel: string; description: string; perUnitSummary: string } {
  if (lang === 'en') return MERIT_SKILLS_EN[skillId];
  const d = MERIT_SKILLS[skillId];
  return {
    name: d.name,
    shortName: d.shortName,
    unitLabel: d.unitLabel,
    description: d.description,
    perUnitSummary: d.perUnitSummary,
  };
}

// Symmetrical 3D Tesseract hypercube wiring: outer frame + inner cube + 4D struts
export const CONSTELLATION_EDGES: Array<[MeritSkillId, MeritSkillId]> = [
  // Outer hypercube silhouette
  ['vitality', 'might'],
  ['vitality', 'haste'],
  ['might', 'haste'],
  ['might', 'pact_swarm'],
  ['haste', 'pact_void'],
  ['pact_swarm', 'pact_void'],
  ['pact_swarm', 'pact_ascension'],
  ['pact_void', 'pact_ascension'],
  // Inner nested cube
  ['compression', 'siphon'],
  ['siphon', 'amplitude'],
  ['amplitude', 'velocity'],
  ['velocity', 'compression'],
  // 4D tesseract struts linking outer shell to inner core
  ['vitality', 'compression'],
  ['vitality', 'siphon'],
  ['might', 'compression'],
  ['haste', 'siphon'],
  ['pact_swarm', 'velocity'],
  ['pact_void', 'amplitude'],
  ['pact_ascension', 'velocity'],
  ['pact_ascension', 'amplitude'],
];

function createEmptySockets(): Record<MeritSkillId, MeritTier[]> {
  return {
    vitality: [],
    might: [],
    haste: [],
    velocity: [],
    amplitude: [],
    compression: [],
    siphon: [],
    pact_swarm: [],
    pact_ascension: [],
    pact_void: [],
  };
}

export function createDefaultMeritStore(): MeritStore {
  return {
    killBank: 0,
    reserve: {
      normal: 0,
      powerful: 0,
      ultimate: 0,
    },
    sockets: createEmptySockets(),
    shrineDestroyed: false,
  };
}

function sanitizeTierArray(arr: unknown, maxLen: number): MeritTier[] {
  if (!Array.isArray(arr)) return [];
  const valid: MeritTier[] = [];
  for (const item of arr) {
    if (item === 'normal' || item === 'powerful' || item === 'ultimate') {
      valid.push(item);
      if (valid.length >= maxLen) break;
    }
  }
  return valid;
}

export function getTotalMeritCounts(store: MeritStore): Record<MeritTier, number> {
  const counts: Record<MeritTier, number> = {
    normal: store.reserve.normal,
    powerful: store.reserve.powerful,
    ultimate: store.reserve.ultimate,
  };
  for (const id of MERIT_SKILL_ORDER) {
    for (const tier of store.sockets[id]) {
      counts[tier]++;
    }
  }
  return counts;
}

export function areAllMeritsCrafted(store: MeritStore): boolean {
  const totals = getTotalMeritCounts(store);
  return (
    totals.normal >= MERIT_MAX_CAPS.normal &&
    totals.powerful >= MERIT_MAX_CAPS.powerful &&
    totals.ultimate >= MERIT_MAX_CAPS.ultimate
  );
}

export function clampMeritStoreToCaps(store: MeritStore): MeritStore {
  const used: Record<MeritTier, number> = { normal: 0, powerful: 0, ultimate: 0 };
  const clampedSockets = createEmptySockets();

  for (const id of MERIT_SKILL_ORDER) {
    const kept: MeritTier[] = [];
    for (const tier of store.sockets[id]) {
      if (kept.length >= MERIT_SKILLS[id].maxSlots) break;
      if (used[tier] < MERIT_MAX_CAPS[tier]) {
        kept.push(tier);
        used[tier]++;
      }
    }
    clampedSockets[id] = kept;
  }

  return {
    killBank: Math.max(0, Math.floor(store.killBank)),
    reserve: {
      normal: Math.max(0, Math.min(store.reserve.normal, MERIT_MAX_CAPS.normal - used.normal)),
      powerful: Math.max(
        0,
        Math.min(store.reserve.powerful, MERIT_MAX_CAPS.powerful - used.powerful)
      ),
      ultimate: Math.max(
        0,
        Math.min(store.reserve.ultimate, MERIT_MAX_CAPS.ultimate - used.ultimate)
      ),
    },
    sockets: clampedSockets,
    shrineDestroyed: Boolean(store.shrineDestroyed),
  };
}

export function loadMeritStore(): MeritStore {
  try {
    const raw = localStorage.getItem(MERIT_STORAGE_KEY);
    if (!raw) return createDefaultMeritStore();
    const parsed = JSON.parse(raw) as Partial<MeritStore>;
    const sockets = createEmptySockets();
    for (const id of MERIT_SKILL_ORDER) {
      sockets[id] = sanitizeTierArray(parsed.sockets?.[id], MERIT_SKILLS[id].maxSlots);
    }
    return clampMeritStoreToCaps({
      killBank: Math.max(0, Math.floor(Number(parsed.killBank) || 0)),
      reserve: {
        normal: Math.max(0, Math.floor(Number(parsed.reserve?.normal) || 0)),
        powerful: Math.max(0, Math.floor(Number(parsed.reserve?.powerful) || 0)),
        ultimate: Math.max(0, Math.floor(Number(parsed.reserve?.ultimate) || 0)),
      },
      sockets,
      shrineDestroyed: Boolean(parsed.shrineDestroyed),
    });
  } catch {
    return createDefaultMeritStore();
  }
}

export function saveMeritStore(store: MeritStore): MeritStore {
  const clamped = clampMeritStoreToCaps(store);
  if (isDebugSandboxActive()) return clamped;
  try {
    localStorage.setItem(MERIT_STORAGE_KEY, JSON.stringify(clamped));
  } catch {
    // Ignore storage quota errors
  }
  return clamped;
}

export function addKillsToMeritBank(store: MeritStore, kills: number): MeritStore {
  const safeKills = Math.max(0, Math.floor(kills));
  if (safeKills <= 0) return store;
  return saveMeritStore({
    ...store,
    killBank: store.killBank + safeKills,
  });
}

/**
 * Converts raw run kills into banked Polygons with diminishing returns on massive Swarm runs
 * so Orbs (68k) and core Weapon Tree R1–R8 (~418k) pace smoothly alongside Lv.1 -> 100 progression (~50-100 runs)
 * while keeping early 500-2,000 kill runs rewarding for casual players.
 */
export function computeRunPolygons(params: {
  kills: number;
  difficultyStars: number;
  regime?: 'swarm' | 'elite' | 'chaos';
}): number {
  const rawKills = Math.max(0, Math.floor(params.kills));
  if (rawKills <= 0) return 0;
  const stars = Math.max(1, Math.min(5, Math.round(params.difficultyStars)));
  const starPolyMult = stars <= 1 ? 0.6 : stars === 2 ? 0.8 : 1.0;
  const regimePolyMult =
    params.regime === 'elite' ? 1.3 : params.regime === 'swarm' ? 0.85 : 1.0;
  // Piecewise diminishing returns on raw kills:
  // 0..1,500 -> 55% | 1,500..6,000 -> 28% | 6,000..16,000 -> 14% | 16,000+ -> 7%
  const t1 = Math.min(rawKills, 1500) * 0.55;
  const t2 = Math.min(Math.max(0, rawKills - 1500), 4500) * 0.28;
  const t3 = Math.min(Math.max(0, rawKills - 6000), 10000) * 0.14;
  const t4 = Math.max(0, rawKills - 16000) * 0.07;
  return Math.max(1, Math.round((t1 + t2 + t3 + t4) * starPolyMult * regimePolyMult));
}

export function getMaxForgeableCount(store: MeritStore, tier: MeritTier): number {
  if (store.shrineDestroyed) return 0;
  const totals = getTotalMeritCounts(store);
  const capRemaining = Math.max(0, MERIT_MAX_CAPS[tier] - totals[tier]);
  if (capRemaining <= 0) return 0;
  if (tier === 'normal') {
    return Math.min(capRemaining, Math.floor(store.killBank / MERIT_KILLS_COST));
  }
  if (tier === 'powerful') {
    return Math.min(capRemaining, Math.floor(store.reserve.normal / MERIT_POWERFUL_COST));
  }
  return Math.min(capRemaining, Math.floor(store.reserve.powerful / MERIT_ULTIMATE_COST));
}

export function forgeMeritsBatch(
  store: MeritStore,
  tier: MeritTier,
  requestedCount: number
): { store: MeritStore; crafted: number; becameDestroyed: boolean } {
  if (store.shrineDestroyed) {
    return { store, crafted: 0, becameDestroyed: false };
  }
  const maxAllowed = getMaxForgeableCount(store, tier);
  const count = Math.max(0, Math.min(Math.floor(requestedCount), maxAllowed));
  if (count <= 0) {
    return { store, crafted: 0, becameDestroyed: false };
  }

  let next: MeritStore;
  if (tier === 'normal') {
    next = {
      ...store,
      killBank: store.killBank - count * MERIT_KILLS_COST,
      reserve: {
        ...store.reserve,
        normal: store.reserve.normal + count,
      },
    };
  } else if (tier === 'powerful') {
    next = {
      ...store,
      reserve: {
        ...store.reserve,
        normal: store.reserve.normal - count * MERIT_POWERFUL_COST,
        powerful: store.reserve.powerful + count,
      },
    };
  } else {
    next = {
      ...store,
      reserve: {
        ...store.reserve,
        powerful: store.reserve.powerful - count * MERIT_ULTIMATE_COST,
        ultimate: store.reserve.ultimate + count,
      },
    };
  }

  const allCraftedNow = areAllMeritsCrafted(next);
  const becameDestroyed = allCraftedNow && !store.shrineDestroyed;
  if (allCraftedNow) {
    next = { ...next, shrineDestroyed: true };
  }
  const saved = saveMeritStore(next);
  return { store: saved, crafted: count, becameDestroyed };
}

export function forgeNormalMerit(store: MeritStore): MeritStore {
  return forgeMeritsBatch(store, 'normal', 1).store;
}

export function forgePowerfulMerit(store: MeritStore): MeritStore {
  return forgeMeritsBatch(store, 'powerful', 1).store;
}

export function forgeUltimateMerit(store: MeritStore): MeritStore {
  return forgeMeritsBatch(store, 'ultimate', 1).store;
}

export function socketMeritOrb(
  store: MeritStore,
  skillId: MeritSkillId,
  tier: MeritTier
): MeritStore {
  if (store.reserve[tier] <= 0) return store;
  const current = store.sockets[skillId];
  if (current.length >= MERIT_SKILLS[skillId].maxSlots) return store;
  return saveMeritStore({
    ...store,
    reserve: {
      ...store.reserve,
      [tier]: store.reserve[tier] - 1,
    },
    sockets: {
      ...store.sockets,
      [skillId]: [...current, tier],
    },
  });
}

export function unsocketMeritOrb(
  store: MeritStore,
  skillId: MeritSkillId,
  slotIdx: number
): MeritStore {
  const current = store.sockets[skillId];
  if (slotIdx < 0 || slotIdx >= current.length) return store;
  const tier = current[slotIdx];
  const nextSlots = current.filter((_, i) => i !== slotIdx);
  return saveMeritStore({
    ...store,
    reserve: {
      ...store.reserve,
      [tier]: store.reserve[tier] + 1,
    },
    sockets: {
      ...store.sockets,
      [skillId]: nextSlots,
    },
  });
}

export function moveSocketedMeritOrb(
  store: MeritStore,
  fromSkillId: MeritSkillId,
  fromIdx: number,
  toSkillId: MeritSkillId
): MeritStore {
  if (fromSkillId === toSkillId) return store;
  const sourceSlots = store.sockets[fromSkillId];
  const targetSlots = store.sockets[toSkillId];
  if (fromIdx < 0 || fromIdx >= sourceSlots.length) return store;
  if (targetSlots.length >= MERIT_SKILLS[toSkillId].maxSlots) return store;

  const movedTier = sourceSlots[fromIdx];
  return saveMeritStore({
    ...store,
    sockets: {
      ...store.sockets,
      [fromSkillId]: sourceSlots.filter((_, i) => i !== fromIdx),
      [toSkillId]: [...targetSlots, movedTier],
    },
  });
}

export function unsocketAllMerits(store: MeritStore): MeritStore {
  let normal = store.reserve.normal;
  let powerful = store.reserve.powerful;
  let ultimate = store.reserve.ultimate;

  for (const id of MERIT_SKILL_ORDER) {
    for (const tier of store.sockets[id]) {
      if (tier === 'normal') normal++;
      else if (tier === 'powerful') powerful++;
      else ultimate++;
    }
  }

  return saveMeritStore({
    ...store,
    reserve: { normal, powerful, ultimate },
    sockets: createEmptySockets(),
  });
}

export function getSkillPowerUnits(slots: MeritTier[]): number {
  let total = 0;
  for (const t of slots) {
    total += MERIT_TIER_WEIGHT[t];
  }
  return total;
}

export function countSocketedByTier(slots: MeritTier[]): Record<MeritTier, number> {
  const counts: Record<MeritTier, number> = { normal: 0, powerful: 0, ultimate: 0 };
  for (const t of slots) counts[t]++;
  return counts;
}

export function formatSkillLiveEffect(
  skillId: MeritSkillId,
  slots: MeritTier[],
  lang: 'fr' | 'en' = 'fr'
): string {
  const p = getSkillPowerUnits(slots);
  if (p === 0) return lang === 'fr' ? 'Aucun orbe serti' : 'No orb socketed';

  switch (skillId) {
    case 'vitality':
      return lang === 'fr' ? `+${p * 6}% PV max` : `+${p * 6}% max HP`;
    case 'might':
      return lang === 'fr' ? `+${p * 5}% dégâts` : `+${p * 5}% damage`;
    case 'haste':
      return lang === 'fr' ? `+${p * 4}% cadence` : `+${p * 4}% cadence`;
    case 'velocity':
      return lang === 'fr' ? `+${p * 3}% vitesse` : `+${p * 3}% speed`;
    case 'amplitude':
      return lang === 'fr' ? `+${p * 4}% zone` : `+${p * 4}% radius`;
    case 'compression': {
      const pct = Math.min(35, Math.round(p * 3));
      return lang === 'fr' ? `-${pct}% taille & hitbox` : `-${pct}% scale & hitbox`;
    }
    case 'siphon': {
      const reg = Math.min(MERIT_SIPHON_REGEN_CAP, p * 0.06).toFixed(2).replace(/\.?0+$/, '');
      const capText = MERIT_SIPHON_REGEN_CAP.toFixed(2);
      const mag = p * 6;
      return lang === 'fr'
        ? `+${reg} PV/s (cap ${capText}) · +${mag}% aimant`
        : `+${reg} HP/s (cap ${capText}) · +${mag}% magnet`;
    }
    case 'pact_swarm':
      return lang === 'fr'
        ? `+${p * 6}% ennemis · +${p * 10}% XP`
        : `+${p * 6}% enemies · +${p * 10}% XP`;
    case 'pact_ascension': {
      const rerolls = slots.reduce(
        (acc, t) => acc + (t === 'ultimate' ? 3 : t === 'powerful' ? 2 : 1),
        0
      );
      return lang === 'fr'
        ? `+${p * 4}% élites · +${p * 8}% XP · +${rerolls} relance${rerolls > 1 ? 's' : ''}`
        : `+${p * 4}% elites · +${p * 8}% XP · +${rerolls} reroll${rerolls > 1 ? 's' : ''}`;
    }
    case 'pact_void':
      return lang === 'fr'
        ? `+${p * 7}% dégâts · +${p * 5}% zone (+${p * 10}% PV ennemis)`
        : `+${p * 7}% damage · +${p * 5}% radius (+${p * 10}% enemy HP)`;
  }
}

export function formatSkillShortBadge(
  skillId: MeritSkillId,
  slots: MeritTier[],
  lang: 'fr' | 'en' = 'fr'
): string {
  const p = getSkillPowerUnits(slots);
  if (p === 0) return `0/${MERIT_SKILLS[skillId].maxSlots}`;

  switch (skillId) {
    case 'vitality':
      return lang === 'fr' ? `+${p * 6}% PV` : `+${p * 6}% HP`;
    case 'might':
      return `+${p * 5}% DMG`;
    case 'haste':
      return lang === 'fr' ? `+${p * 4}% Cad.` : `+${p * 4}% Rate`;
    case 'velocity':
      return lang === 'fr' ? `+${p * 3}% Vit.` : `+${p * 3}% Spd`;
    case 'amplitude':
      return lang === 'fr' ? `+${p * 4}% Zone` : `+${p * 4}% Area`;
    case 'compression':
      return lang === 'fr'
        ? `-${Math.min(35, p * 3)}% Taille`
        : `-${Math.min(35, p * 3)}% Size`;
    case 'siphon': {
      const regShort = Math.min(MERIT_SIPHON_REGEN_CAP, p * 0.06).toFixed(2).replace(/\.?0+$/, '');
      return lang === 'fr' ? `+${regShort} PV/s` : `+${regShort} HP/s`;
    }
    case 'pact_swarm':
      return `+${p * 10}% XP`;
    case 'pact_ascension':
      return `+${p * 8}% XP`;
    case 'pact_void':
      return `+${p * 7}% DMG`;
  }
}

export function computeMeritBonuses(store: MeritStore, accountLevel = 100): MeritBonuses {
  const units = (id: MeritSkillId) =>
    isConstellationSkillUnlocked(id, accountLevel) ? getSkillPowerUnits(store.sockets[id]) : 0;

  const pVit = units('vitality');
  const pMight = units('might');
  const pHaste = units('haste');
  const pVel = units('velocity');
  const pAmp = units('amplitude');
  const pComp = units('compression');
  const pSiphon = units('siphon');
  const pSwarm = units('pact_swarm');
  const pAsc = units('pact_ascension');
  const pVoid = units('pact_void');

  const extraRerolls = isConstellationSkillUnlocked('pact_ascension', accountLevel)
    ? store.sockets.pact_ascension.reduce(
        (acc, t) => acc + (t === 'ultimate' ? 3 : t === 'powerful' ? 2 : 1),
        0
      )
    : 0;

  return {
    hpMult: 1 + pVit * 0.06,
    damageMult: 1 + pMight * 0.05 + pVoid * 0.07,
    reloadBonus: pHaste * 0.04,
    speedMult: 1 + pVel * 0.03,
    areaMult: 1 + pAmp * 0.04 + pVoid * 0.05,
    playerScale: Math.max(0.65, 1 - Math.min(0.35, pComp * 0.03)),
    regenPerSec: Math.min(MERIT_SIPHON_REGEN_CAP, pSiphon * 0.06),
    magnetMult: 1 + pSiphon * 0.06,
    enemySpawnMult: 1 + pSwarm * 0.06,
    xpMult: 1 + pSwarm * 0.1 + pAsc * 0.08,
    eliteChanceBonus: pAsc * 0.04,
    extraRerolls,
    enemyHpMult: 1 + pVoid * 0.1,
    enemySpeedMult: 1,
  };
}
