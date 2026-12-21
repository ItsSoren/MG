import { isDebugSandboxActive } from './debugSandbox';
import type { ArenaBestStat, CareerRecord, CodexStore, EnemyKind, SpawnArenaId, WeaponId } from './types';

const CAREER_KEY = 'hyperplan_monolith_career_v1';
const CODEX_KEY = 'hyperplan_monolith_codex_v2';

export interface CodexEnemyReward {
  xp: number;
  polygons: number;
  /** Alias for polygons (legacy merit bank field name) */
  kills: number;
  difficultyTier: 1 | 2 | 3 | 4 | 5;
}

export const CODEX_ENEMY_BOUNTIES: Record<
  EnemyKind,
  { xp: number; polygons: number; difficultyTier: 1 | 2 | 3 | 4 | 5 }
> = {
  // Standard 3D Forms — scaled by combat danger, HP, and wave appearance (20× polygon baseline)
  tetra_dart: { xp: 60, polygons: 350, difficultyTier: 1 },
  cube_scout: { xp: 60, polygons: 350, difficultyTier: 1 },
  torus_disc: { xp: 75, polygons: 420, difficultyTier: 1 },
  octa_drone: { xp: 80, polygons: 450, difficultyTier: 1 },
  pylon_spark: { xp: 95, polygons: 500, difficultyTier: 2 },
  cube_heavy: { xp: 110, polygons: 550, difficultyTier: 2 },
  orb_caster: { xp: 130, polygons: 650, difficultyTier: 2 },
  prism_turret: { xp: 145, polygons: 750, difficultyTier: 2 },
  spike_star: { xp: 165, polygons: 850, difficultyTier: 3 },
  torus_weaver: { xp: 190, polygons: 950, difficultyTier: 3 },
  cube_artillery: { xp: 205, polygons: 1050, difficultyTier: 3 },
  cube_fort: { xp: 235, polygons: 1200, difficultyTier: 3 },
  tetra_archer: { xp: 215, polygons: 1100, difficultyTier: 3 },
  tetra_laser: { xp: 255, polygons: 1320, difficultyTier: 4 },
  dodeca_guard: { xp: 220, polygons: 1100, difficultyTier: 3 },
  torus_sentinel: { xp: 245, polygons: 1250, difficultyTier: 4 },
  torus_healer: { xp: 275, polygons: 1450, difficultyTier: 4 },
  chrono_sentinel: { xp: 260, polygons: 1350, difficultyTier: 4 },
  octa_prism: { xp: 280, polygons: 1480, difficultyTier: 4 },
  octa_summoner: { xp: 295, polygons: 1550, difficultyTier: 4 },
  octa_shielder: { xp: 320, polygons: 1680, difficultyTier: 5 },
  obelisk_colossus: { xp: 300, polygons: 1600, difficultyTier: 4 },
  pylon_warden: { xp: 340, polygons: 1750, difficultyTier: 5 },
  pylon_tesla: { xp: 350, polygons: 1820, difficultyTier: 5 },
  pylon_amplifier: { xp: 365, polygons: 1900, difficultyTier: 5 },

  // Arena 1 — Euclidean Plane Colossi
  boss_seraph: { xp: 360, polygons: 1800, difficultyTier: 3 },
  boss_architect: { xp: 400, polygons: 2000, difficultyTier: 3 },
  boss_leviathan: { xp: 460, polygons: 2300, difficultyTier: 4 },

  // Arena 2 — Fog Desert Colossi
  boss_mirage: { xp: 520, polygons: 2700, difficultyTier: 4 },
  boss_sirocco: { xp: 560, polygons: 3000, difficultyTier: 4 },
  boss_dunespire: { xp: 620, polygons: 3400, difficultyTier: 4 },

  // Arena 3 — Hypostyle Hall Colossi
  boss_keystone: { xp: 700, polygons: 3900, difficultyTier: 4 },
  boss_caryatid: { xp: 760, polygons: 4300, difficultyTier: 4 },
  boss_architrave: { xp: 820, polygons: 4700, difficultyTier: 5 },

  // Arena 4 — Abyss Colossi
  boss_null_hydra: { xp: 940, polygons: 5500, difficultyTier: 5 },
  boss_eclipse: { xp: 1020, polygons: 6100, difficultyTier: 5 },
  boss_abyssal_bell: { xp: 1120, polygons: 6800, difficultyTier: 5 },

  // Arena 5 — Manifold Archipelago Colossi
  boss_maelstrom: { xp: 1280, polygons: 7800, difficultyTier: 5 },
  boss_bridgebreaker: { xp: 1420, polygons: 8800, difficultyTier: 5 },
  boss_sovereign: { xp: 1650, polygons: 10500, difficultyTier: 5 },

  // Arena 6 — Les Sabliers (Time Guardians & Colossi)
  chrono_warden: { xp: 380, polygons: 2050, difficultyTier: 5 },
  chrono_sniper: { xp: 400, polygons: 2150, difficultyTier: 5 },
  chrono_lancer: { xp: 390, polygons: 2100, difficultyTier: 5 },
  chrono_phantom: { xp: 410, polygons: 2200, difficultyTier: 5 },
  chrono_dialist: { xp: 420, polygons: 2280, difficultyTier: 5 },
  chrono_echo: { xp: 440, polygons: 2400, difficultyTier: 5 },
  chrono_summoner: { xp: 430, polygons: 2350, difficultyTier: 5 },
  chrono_mini: { xp: 140, polygons: 700, difficultyTier: 2 },
  boss_chronos_sovereign: { xp: 1850, polygons: 12000, difficultyTier: 5 },
  boss_paradox_astrolabe: { xp: 1950, polygons: 12800, difficultyTier: 5 },
};

export function getCodexEnemyReward(kind: EnemyKind): CodexEnemyReward {
  const b = CODEX_ENEMY_BOUNTIES[kind] ?? {
    xp: kind.startsWith('boss_') ? 360 : 80,
    polygons: kind.startsWith('boss_') ? 1800 : 500,
    difficultyTier: kind.startsWith('boss_') ? 4 : 2,
  };
  return {
    xp: b.xp,
    polygons: b.polygons,
    kills: b.polygons,
    difficultyTier: b.difficultyTier,
  };
}

export const CODEX_REWARDS = {
  standard: { xp: 150, kills: 500 },
  boss: { xp: 480, kills: 1800 },
} as const;

const VALID_ARENA_IDS: SpawnArenaId[] = [
  'base',
  'fog_desert',
  'columns_zone',
  'abyss',
  'colossal_island',
  'hourglass_sanctum',
];

export function sanitizeArenaBest(
  raw: unknown
): Partial<Record<SpawnArenaId, ArenaBestStat>> {
  const out: Partial<Record<SpawnArenaId, ArenaBestStat>> = {};
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const arenaId of VALID_ARENA_IDS) {
    const entry = obj[arenaId];
    if (!entry || typeof entry !== 'object') continue;
    const s = entry as Record<string, unknown>;
    out[arenaId] = {
      bestKills: Math.max(0, Math.min(10_000_000, Math.floor(Number(s.bestKills) || 0))),
      bestTimeSec: Math.max(0, Math.min(86_400, Math.floor(Number(s.bestTimeSec) || 0))),
      bestBosses: Math.max(0, Math.min(10_000, Math.floor(Number(s.bestBosses) || 0))),
      bestLevel: Math.max(1, Math.min(1000, Math.floor(Number(s.bestLevel) || 1))),
    };
  }
  return out;
}

export function mergeArenaBest(
  a?: Partial<Record<SpawnArenaId, ArenaBestStat>>,
  b?: Partial<Record<SpawnArenaId, ArenaBestStat>>
): Partial<Record<SpawnArenaId, ArenaBestStat>> {
  const out: Partial<Record<SpawnArenaId, ArenaBestStat>> = {};
  for (const arenaId of VALID_ARENA_IDS) {
    const sa = a?.[arenaId];
    const sb = b?.[arenaId];
    if (!sa && !sb) continue;
    out[arenaId] = {
      bestKills: Math.max(0, Math.min(10_000_000, Math.floor(Math.max(sa?.bestKills ?? 0, sb?.bestKills ?? 0)))),
      bestTimeSec: Math.max(0, Math.min(86_400, Math.floor(Math.max(sa?.bestTimeSec ?? 0, sb?.bestTimeSec ?? 0)))),
      bestBosses: Math.max(0, Math.min(10_000, Math.floor(Math.max(sa?.bestBosses ?? 0, sb?.bestBosses ?? 0)))),
      bestLevel: Math.max(1, Math.min(1000, Math.floor(Math.max(sa?.bestLevel ?? 1, sb?.bestLevel ?? 1)))),
    };
  }
  return out;
}

export function loadCareer(): CareerRecord {
  try {
    const raw = localStorage.getItem(CAREER_KEY);
    if (!raw) {
      return {
        bestTimeSec: 0,
        bestKills: 0,
        bestLevel: 1,
        bestBosses: 0,
        totalRuns: 0,
        totalKills: 0,
        totalPlayTimeSec: 0,
        totalBosses: 0,
        arenaBest: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<CareerRecord>;
    const bestTimeSec = Math.max(0, Number(parsed.bestTimeSec) || 0);
    const bestKills = Math.max(0, Number(parsed.bestKills) || 0);
    const bestBosses = Math.max(0, Number(parsed.bestBosses) || 0);
    return {
      bestTimeSec,
      bestKills,
      bestLevel: Math.max(1, Number(parsed.bestLevel) || 1),
      bestBosses,
      totalRuns: Math.max(0, Number(parsed.totalRuns) || 0),
      totalKills: Math.max(bestKills, Number(parsed.totalKills) || 0),
      totalPlayTimeSec: Math.max(bestTimeSec, Number(parsed.totalPlayTimeSec) || 0),
      totalBosses: Math.max(bestBosses, Number(parsed.totalBosses) || 0),
      arenaBest: sanitizeArenaBest(parsed.arenaBest),
    };
  } catch {
    return {
      bestTimeSec: 0,
      bestKills: 0,
      bestLevel: 1,
      bestBosses: 0,
      totalRuns: 0,
      totalKills: 0,
      totalPlayTimeSec: 0,
      totalBosses: 0,
      arenaBest: {},
    };
  }
}

export function saveCareer(record: CareerRecord): void {
  if (isDebugSandboxActive()) return;
  try {
    localStorage.setItem(CAREER_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCodex(): CodexStore {
  try {
    const raw = localStorage.getItem(CODEX_KEY);
    if (!raw) {
      return {
        discoveredEnemies: ['tetra_dart'],
        claimedEnemies: [],
        awakenedWeapons: [],
        discoveredSynergies: [],
        recentDimensions: ['INFINITY', 'PRISM', 'MANIFOLD'],
      };
    }
    const parsed = JSON.parse(raw) as Partial<CodexStore>;
    return {
      discoveredEnemies: parsed.discoveredEnemies ?? ['tetra_dart'],
      claimedEnemies: parsed.claimedEnemies ?? [],
      awakenedWeapons: parsed.awakenedWeapons ?? [],
      discoveredSynergies: parsed.discoveredSynergies ?? [],
      recentDimensions: parsed.recentDimensions?.length
        ? parsed.recentDimensions
        : ['INFINITY', 'PRISM', 'MANIFOLD'],
    };
  } catch {
    return {
      discoveredEnemies: ['tetra_dart'],
      claimedEnemies: [],
      awakenedWeapons: [],
      discoveredSynergies: [],
      recentDimensions: ['INFINITY', 'PRISM', 'MANIFOLD'],
    };
  }
}

export function saveCodex(codex: CodexStore): void {
  if (isDebugSandboxActive()) return;
  try {
    localStorage.setItem(CODEX_KEY, JSON.stringify(codex));
  } catch {
    // Ignore storage quota errors
  }
}

export function claimCodexEnemyReward(
  current: CodexStore,
  kind: EnemyKind
): { codex: CodexStore; newlyClaimed: boolean } {
  const discovered = current.discoveredEnemies ?? ['tetra_dart'];
  const claimed = current.claimedEnemies ?? [];
  if (!discovered.includes(kind) || claimed.includes(kind)) {
    return { codex: current, newlyClaimed: false };
  }
  const next: CodexStore = {
    ...current,
    claimedEnemies: [...claimed, kind],
  };
  saveCodex(next);
  return { codex: next, newlyClaimed: true };
}

export function mergeCodexDiscovery(
  current: CodexStore,
  enemies: EnemyKind[],
  awakened: WeaponId[],
  synergyIds: string[],
  dimensionWord: string
): CodexStore {
  const next: CodexStore = {
    discoveredEnemies: Array.from(new Set([...current.discoveredEnemies, ...enemies])),
    claimedEnemies: current.claimedEnemies ?? [],
    awakenedWeapons: Array.from(new Set([...current.awakenedWeapons, ...awakened])),
    discoveredSynergies: Array.from(new Set([...current.discoveredSynergies, ...synergyIds])),
    recentDimensions: Array.from(new Set([dimensionWord, ...current.recentDimensions])).slice(0, 6),
  };

  saveCodex(next);

  return next;
}
