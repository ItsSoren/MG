import { MAP_STYLES } from './mapStyles';
import {
  CONSTELLATION_UNLOCK_LEVELS,
  ENERGY_COLORS,
  ENCHANTMENT_COLORS,
  FIVE_STARTER_WEAPONS,
  MAX_MISSION_TIER,
  SPAWN_ARENAS,
  STARTER_UNLOCK_LEVELS,
  TESSERACT_COLORS,
  TESSERACT_MATERIALS,
  getUnlockTierForLevel,
} from './progression';
import type {
  EnemyKind,
  EnchantmentColorId,
  EnergyColorId,
  MapStyleId,
  MeritSkillId,
  MeritStore,
  MissionCategory,
  MissionObjectiveKind,
  MissionProgressStore,
  PlayerProgressionStore,
  RunMissionObjectiveOutcome,
  RunMissionOutcome,
  RunMissionTelemetry,
  SpawnArenaId,
  TesseractColorId,
  TesseractMaterialId,
  WeaponId,
  WeaponTreeStore,
} from './types';

const MISSION_STORAGE_KEY = 'magic_geometry_missions_v1';

export interface MissionObjectiveDef {
  id: string;
  kind: MissionObjectiveKind;
  category: MissionCategory;
  target: number;
  arenaId?: SpawnArenaId;
  enemyKind?: EnemyKind;
  labelFr: string;
  labelEn: string;
}

export interface MissionTierDef {
  tier: number; // 1..20
  titleFr: string;
  titleEn: string;
  subtitleFr: string;
  subtitleEn: string;
  primaryCategory: MissionCategory;
  polygonReward: number;
  objectives: MissionObjectiveDef[];
}

export interface EvaluatedMissionObjective extends MissionObjectiveDef {
  current: number;
  displayCurrent: string;
  displayTarget: string;
  pct: number;
  completed: boolean;
}

export interface TierUnlockSummary {
  arenas: SpawnArenaId[];
  starters: WeaponId[];
  constellations: MeritSkillId[];
  mapStyles: MapStyleId[];
  colors: TesseractColorId[];
  materials: TesseractMaterialId[];
  energies: EnergyColorId[];
  enchants: EnchantmentColorId[];
}

export const MISSION_CATEGORY_LABELS: Record<
  MissionCategory,
  { fr: string; en: string }
> = {
  single_run: { fr: 'Partie unique', en: 'Single Run' },
  cumulative: { fr: 'Cumulatif', en: 'Cumulative' },
  hybrid: { fr: 'Multi-Arènes', en: 'Multi-Arena' },
  timed: { fr: 'Chronométré', en: 'Timed' },
  endurance: { fr: 'Endurance', en: 'Endurance' },
  boss_hunt: { fr: 'Chasse aux Boss', en: 'Boss Hunt' },
  management: { fr: 'Gestion & Construction', en: 'Build & Mastery' },
};

export const MISSION_TIERS: MissionTierDef[] = [
  {
    tier: 1,
    titleFr: 'Conquête du Royaume des Cubes',
    titleEn: 'Cube Realm Conquest',
    subtitleFr: 'Vaincre les Cubes pour ouvrir l’accès à la Cité des Tétraèdres',
    subtitleEn: 'Defeat Cube forces to unlock Citadel of Tetrahedra',
    primaryCategory: 'cumulative',
    polygonReward: 500,
    objectives: [
      {
        id: 't1_cubes_cum',
        kind: 'cumulative_arena_kills',
        category: 'cumulative',
        arenaId: 'base',
        target: 250,
        labelFr: 'Éliminer 250 ennemis au Royaume des Cubes',
        labelEn: 'Eliminate 250 enemies in Cube Realm',
      },
      {
        id: 't1_cubes_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        arenaId: 'base',
        target: 1,
        labelFr: 'Vaincre 1 Boss au Royaume des Cubes',
        labelEn: 'Defeat 1 Boss in Cube Realm',
      },
      {
        id: 't1_build',
        kind: 'cumulative_structures',
        category: 'management',
        target: 3,
        labelFr: 'Déployer 3 Barrières 3D ou Pylônes Tesla en combat',
        labelEn: 'Deploy 3 3D Barriers or Tesla Pylons in combat',
      },
    ],
  },
  {
    tier: 2,
    titleFr: 'Percée de la Cité des Tétraèdres',
    titleEn: 'Tetrahedron Citadel Push',
    subtitleFr: 'Vaincre les Triangles pour débloquer l’Arène des Tores',
    subtitleEn: 'Defeat Tetrahedron foes to unlock Torus Arena',
    primaryCategory: 'cumulative',
    polygonReward: 800,
    objectives: [
      {
        id: 't2_tetra_cum',
        kind: 'cumulative_arena_kills',
        category: 'cumulative',
        arenaId: 'fog_desert',
        target: 400,
        labelFr: 'Éliminer 400 ennemis à la Cité des Tétraèdres',
        labelEn: 'Eliminate 400 enemies in Citadel of Tetrahedra',
      },
      {
        id: 't2_tetra_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        arenaId: 'fog_desert',
        target: 1,
        labelFr: 'Vaincre 1 Boss à la Cité des Tétraèdres',
        labelEn: 'Defeat 1 Boss in Citadel of Tetrahedra',
      },
      {
        id: 't2_mastery',
        kind: 'management_upgrades',
        category: 'management',
        target: 1,
        labelFr: 'Améliorer 1 nœud dans l’Arbre des Armes (Améliorations 4D)',
        labelEn: 'Upgrade 1 node in the Weapon Tree (4D Upgrades)',
      },
    ],
  },
  {
    tier: 3,
    titleFr: 'Épreuve de l’Arène des Tores',
    titleEn: 'Torus Arena Trial',
    subtitleFr: 'Dompter les Tores pour ouvrir la Citadelle des Octaèdres',
    subtitleEn: 'Master Torus foes to unlock Octahedron Citadel',
    primaryCategory: 'boss_hunt',
    polygonReward: 1200,
    objectives: [
      {
        id: 't3_torus_cum',
        kind: 'cumulative_arena_kills',
        category: 'cumulative',
        arenaId: 'abyss',
        target: 550,
        labelFr: 'Éliminer 550 ennemis à l’Arène des Tores',
        labelEn: 'Eliminate 550 enemies in Torus Arena',
      },
      {
        id: 't3_torus_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        arenaId: 'abyss',
        target: 1,
        labelFr: 'Vaincre 1 Boss à l’Arène des Tores',
        labelEn: 'Defeat 1 Boss in Torus Arena',
      },
      {
        id: 't3_timed_60',
        kind: 'timed_kills_60s',
        category: 'timed',
        target: 90,
        labelFr: 'Éliminer 90 ennemis en moins de 60 secondes',
        labelEn: 'Eliminate 90 enemies within 60 seconds',
      },
    ],
  },
  {
    tier: 4,
    titleFr: 'Assaut de la Citadelle des Octaèdres',
    titleEn: 'Octahedron Citadel Assault',
    subtitleFr: 'Briser les Octaèdres pour débloquer l’arène finale : Les Pylônes',
    subtitleEn: 'Defeat Octahedron forces to unlock The Pylons',
    primaryCategory: 'cumulative',
    polygonReward: 1600,
    objectives: [
      {
        id: 't4_octa_cum',
        kind: 'cumulative_arena_kills',
        category: 'cumulative',
        arenaId: 'colossal_island',
        target: 750,
        labelFr: 'Éliminer 750 ennemis à la Citadelle des Octaèdres',
        labelEn: 'Eliminate 750 enemies in Octahedron Citadel',
      },
      {
        id: 't4_octa_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        arenaId: 'colossal_island',
        target: 2,
        labelFr: 'Vaincre 2 Boss à la Citadelle des Octaèdres',
        labelEn: 'Defeat 2 Bosses in Octahedron Citadel',
      },
      {
        id: 't4_merits',
        kind: 'management_merits_equipped',
        category: 'management',
        target: 2,
        labelFr: 'Équiper 2 Mérites sur les étoiles de Constellation',
        labelEn: 'Socket 2 Merits onto Constellation stars',
      },
    ],
  },
  {
    tier: 5,
    titleFr: 'Percée & Artillerie Géométrique',
    titleEn: 'Breakthrough & Artillery Purge',
    subtitleFr: 'Grande percée en une seule partie et chasse aux artilleurs cubiques',
    subtitleEn: 'Single-run breakthrough and Cube Artillery hunt',
    primaryCategory: 'single_run',
    polygonReward: 2200,
    objectives: [
      {
        id: 't5_tetra_run',
        kind: 'single_run_kills_arena',
        category: 'single_run',
        arenaId: 'fog_desert',
        target: 1000,
        labelFr: 'Éliminer 1 000 ennemis à la Cité des Tétraèdres en 1 partie',
        labelEn: 'Eliminate 1,000 enemies in Citadel of Tetrahedra in 1 run',
      },
      {
        id: 't5_artillery',
        kind: 'cumulative_kind_kills',
        category: 'cumulative',
        enemyKind: 'cube_artillery',
        target: 12,
        labelFr: 'Détruire 12 Cubes Artilleurs (élite)',
        labelEn: 'Destroy 12 Cube Artillery elites',
      },
    ],
  },
  {
    tier: 6,
    titleFr: 'Flèches Guidées & Blitz',
    titleEn: 'Homing Arrows & Blitz',
    subtitleFr: 'Abattre un colosse rapidement et neutraliser les archers',
    subtitleEn: 'Slay a colossus swiftly and hunt guided tetra archers',
    primaryCategory: 'timed',
    polygonReward: 2800,
    objectives: [
      {
        id: 't6_boss_fast',
        kind: 'timed_boss_before_sec',
        category: 'timed',
        target: 180,
        labelFr: 'Vaincre un Boss avant 3 min de jeu (180s)',
        labelEn: 'Defeat a Boss before 3 minutes elapsed (180s)',
      },
      {
        id: 't6_archers',
        kind: 'cumulative_kind_kills',
        category: 'cumulative',
        enemyKind: 'tetra_archer',
        target: 20,
        labelFr: 'Éliminer 20 Archers Tétraèdres (flèches guidées)',
        labelEn: 'Eliminate 20 Tetra Archers (homing arrows)',
      },
      {
        id: 't6_tetra_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        arenaId: 'fog_desert',
        target: 2,
        labelFr: 'Vaincre 2 Boss à la Cité des Tétraèdres',
        labelEn: 'Defeat 2 Bosses in Citadel of Tetrahedra',
      },
    ],
  },
  {
    tier: 7,
    titleFr: 'Descente vers les Tores',
    titleEn: 'Descent to the Toruses',
    subtitleFr: 'Braver l’anneau abyssal et fortifier le terrain',
    subtitleEn: 'Brave the annular abyss and fortify the battlefield',
    primaryCategory: 'single_run',
    polygonReward: 3500,
    objectives: [
      {
        id: 't7_torus_run',
        kind: 'single_run_kills_arena',
        category: 'single_run',
        arenaId: 'abyss',
        target: 1000,
        labelFr: 'Éliminer 1 000 ennemis à l’Arène des Tores en 1 partie',
        labelEn: 'Eliminate 1,000 enemies in Torus Arena in 1 run',
      },
      {
        id: 't7_build',
        kind: 'cumulative_structures',
        category: 'management',
        target: 12,
        labelFr: 'Construire 12 Barrières ou Pylônes au total',
        labelEn: 'Build 12 Barriers or Pylons cumulatively',
      },
    ],
  },
  {
    tier: 8,
    titleFr: 'Trilogie Géométrique',
    titleEn: 'Geometric Trilogy',
    subtitleFr: 'Objectifs multi-arènes sur Cubes, Tétraèdres et vitesse',
    subtitleEn: 'Multi-arena purge across Cubes, Tetrahedra, and speed',
    primaryCategory: 'hybrid',
    polygonReward: 4500,
    objectives: [
      {
        id: 't8_cubes',
        kind: 'cumulative_arena_kills',
        category: 'hybrid',
        arenaId: 'base',
        target: 1800,
        labelFr: '1 800 éliminations au Royaume des Cubes',
        labelEn: '1,800 kills in Cube Realm',
      },
      {
        id: 't8_tetra',
        kind: 'cumulative_arena_kills',
        category: 'hybrid',
        arenaId: 'fog_desert',
        target: 1500,
        labelFr: '1 500 éliminations à la Cité des Tétraèdres',
        labelEn: '1,500 kills in Citadel of Tetrahedra',
      },
      {
        id: 't8_timed_60',
        kind: 'timed_kills_60s',
        category: 'timed',
        target: 180,
        labelFr: 'Éliminer 180 ennemis en 60 secondes',
        labelEn: 'Eliminate 180 enemies in 60 seconds',
      },
    ],
  },
  {
    tier: 9,
    titleFr: 'Chasse aux Éclipses',
    titleEn: 'Eclipse Hunt',
    subtitleFr: 'Traquer les seigneurs annulaires de l’Arène des Tores',
    subtitleEn: 'Track down the annular lords of Torus Arena',
    primaryCategory: 'boss_hunt',
    polygonReward: 5500,
    objectives: [
      {
        id: 't9_torus_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        arenaId: 'abyss',
        target: 3,
        labelFr: 'Vaincre 3 Boss à l’Arène des Tores',
        labelEn: 'Defeat 3 Bosses in Torus Arena',
      },
      {
        id: 't9_boss_total',
        kind: 'cumulative_bosses',
        category: 'boss_hunt',
        target: 8,
        labelFr: 'Vaincre 8 Boss au total (toutes arènes)',
        labelEn: 'Defeat 8 Bosses total across all arenas',
      },
    ],
  },
  {
    tier: 10,
    titleFr: 'Endurance Annulaire',
    titleEn: 'Annular Endurance',
    subtitleFr: 'Tenir sous la pression torique et forger des variantes',
    subtitleEn: 'Endure annular chaos and forge permanent weapon nodes',
    primaryCategory: 'endurance',
    polygonReward: 7000,
    objectives: [
      {
        id: 't10_torus_time',
        kind: 'single_run_time_arena',
        category: 'endurance',
        arenaId: 'abyss',
        target: 420,
        labelFr: 'Survivre 7 min (420s) à l’Arène des Tores',
        labelEn: 'Survive 7 min (420s) in Torus Arena',
      },
      {
        id: 't10_mastery',
        kind: 'management_upgrades',
        category: 'management',
        target: 5,
        labelFr: 'Débloquer 5 rangs ou variantes dans l’Arbre des Armes',
        labelEn: 'Unlock 5 ranks or variants in the Weapon Tree',
      },
    ],
  },
  {
    tier: 11,
    titleFr: 'Brèche de la Citadelle',
    titleEn: 'Citadel Breach',
    subtitleFr: 'Investir l’archipel des Octaèdres et consolider le front',
    subtitleEn: 'Storm the Octahedron Citadel and solidify cumulative gains',
    primaryCategory: 'single_run',
    polygonReward: 8500,
    objectives: [
      {
        id: 't11_octa_run',
        kind: 'single_run_kills_arena',
        category: 'single_run',
        arenaId: 'colossal_island',
        target: 1200,
        labelFr: 'Éliminer 1 200 ennemis à la Citadelle des Octaèdres en 1 partie',
        labelEn: 'Eliminate 1,200 enemies in Octahedron Citadel in 1 run',
      },
      {
        id: 't11_cubes_3k',
        kind: 'cumulative_arena_kills',
        category: 'cumulative',
        arenaId: 'base',
        target: 3000,
        labelFr: 'Éliminer 3 000 ennemis au Royaume des Cubes (cumulé)',
        labelEn: 'Eliminate 3,000 enemies in Cube Realm (cumulative)',
      },
    ],
  },
  {
    tier: 12,
    titleFr: 'Arsenal Impérial',
    titleEn: 'Imperial Arsenal',
    subtitleFr: 'Moisson éclair et constellation étoffée',
    subtitleEn: 'Lightning harvest and expanded merit constellation',
    primaryCategory: 'timed',
    polygonReward: 10500,
    objectives: [
      {
        id: 't12_timed_60',
        kind: 'timed_kills_60s',
        category: 'timed',
        target: 240,
        labelFr: 'Éliminer 240 ennemis en moins de 60 secondes',
        labelEn: 'Eliminate 240 enemies within 60 seconds',
      },
      {
        id: 't12_merits',
        kind: 'management_merits_equipped',
        category: 'management',
        target: 5,
        labelFr: 'Équiper 5 Mérites dans la Constellation',
        labelEn: 'Socket 5 Merits in the Constellation',
      },
    ],
  },
  {
    tier: 13,
    titleFr: 'Briseur de Colosses',
    titleEn: 'Colossus Breaker',
    subtitleFr: 'Abattre plusieurs seigneurs octaédriques et survivre aux vagues',
    subtitleEn: 'Break octahedron colossi and clear multi-boss runs',
    primaryCategory: 'boss_hunt',
    polygonReward: 12500,
    objectives: [
      {
        id: 't13_octa_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        arenaId: 'colossal_island',
        target: 3,
        labelFr: 'Vaincre 3 Boss à la Citadelle des Octaèdres',
        labelEn: 'Defeat 3 Bosses in Octahedron Citadel',
      },
      {
        id: 't13_run_bosses',
        kind: 'single_run_bosses',
        category: 'endurance',
        target: 3,
        labelFr: 'Vaincre 3 Boss en une seule partie',
        labelEn: 'Defeat 3 Bosses in a single run',
      },
    ],
  },
  {
    tier: 14,
    titleFr: 'Siphon des Plateaux',
    titleEn: 'Plateau Siphon',
    subtitleFr: 'Longue tenue sur les plateaux cristallins suspendus',
    subtitleEn: 'Extended survival across suspended crystal plateaus',
    primaryCategory: 'endurance',
    polygonReward: 15000,
    objectives: [
      {
        id: 't14_octa_time',
        kind: 'single_run_time_arena',
        category: 'endurance',
        arenaId: 'colossal_island',
        target: 540,
        labelFr: 'Survivre 9 min (540s) à la Citadelle des Octaèdres',
        labelEn: 'Survive 9 min (540s) in Octahedron Citadel',
      },
      {
        id: 't14_octa_cum',
        kind: 'cumulative_arena_kills',
        category: 'cumulative',
        arenaId: 'colossal_island',
        target: 3000,
        labelFr: 'Éliminer 3 000 ennemis à la Citadelle des Octaèdres (cumulé)',
        labelEn: 'Eliminate 3,000 enemies in Octahedron Citadel (cumul.)',
      },
    ],
  },
  {
    tier: 15,
    titleFr: 'Assaut des Pylônes',
    titleEn: 'Assault on the Pylons',
    subtitleFr: 'Entrée dans l’arène finale et fortification intensive',
    subtitleEn: 'Breach the final arena and deploy dense fortifications',
    primaryCategory: 'single_run',
    polygonReward: 18000,
    objectives: [
      {
        id: 't15_pylon_run',
        kind: 'single_run_kills_arena',
        category: 'single_run',
        arenaId: 'columns_zone',
        target: 1500,
        labelFr: 'Éliminer 1 500 ennemis aux Pylônes en 1 partie',
        labelEn: 'Eliminate 1,500 enemies in The Pylons in 1 run',
      },
      {
        id: 't15_build',
        kind: 'cumulative_structures',
        category: 'management',
        target: 30,
        labelFr: 'Construire 30 Barrières ou Pylônes au total',
        labelEn: 'Build 30 Barriers or Pylons cumulatively',
      },
    ],
  },
  {
    tier: 16,
    titleFr: 'Pacte de Prolifération',
    titleEn: 'Swarm Pact',
    subtitleFr: 'Purge inter-arènes et chasse aux gardiens des Pylônes',
    subtitleEn: 'Cross-arena purge and hunt for Pylon Wardens',
    primaryCategory: 'hybrid',
    polygonReward: 22000,
    objectives: [
      {
        id: 't16_tetra_cum',
        kind: 'cumulative_arena_kills',
        category: 'hybrid',
        arenaId: 'fog_desert',
        target: 2500,
        labelFr: '2 500 éliminations à la Cité des Tétraèdres',
        labelEn: '2,500 kills in Citadel of Tetrahedra',
      },
      {
        id: 't16_torus_cum',
        kind: 'cumulative_arena_kills',
        category: 'hybrid',
        arenaId: 'abyss',
        target: 2500,
        labelFr: '2 500 éliminations à l’Arène des Tores',
        labelEn: '2,500 kills in Torus Arena',
      },
      {
        id: 't16_pylon_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        arenaId: 'columns_zone',
        target: 3,
        labelFr: 'Vaincre 3 Boss aux Pylônes',
        labelEn: 'Defeat 3 Bosses in The Pylons',
      },
    ],
  },
  {
    tier: 17,
    titleFr: 'Chrono-Surcharge Finale',
    titleEn: 'Final Chrono-Overload',
    subtitleFr: 'Surpassez la nuée monolithique sous haute pression',
    subtitleEn: 'Outpace the monolithic swarm under maximum pressure',
    primaryCategory: 'timed',
    polygonReward: 27000,
    objectives: [
      {
        id: 't17_timed_60',
        kind: 'timed_kills_60s',
        category: 'timed',
        target: 320,
        labelFr: 'Éliminer 320 ennemis en moins de 60 secondes',
        labelEn: 'Eliminate 320 enemies within 60 seconds',
      },
      {
        id: 't17_pylon_time',
        kind: 'single_run_time_arena',
        category: 'endurance',
        arenaId: 'columns_zone',
        target: 600,
        labelFr: 'Survivre 10 min (600s) aux Pylônes',
        labelEn: 'Survive 10 min (600s) in The Pylons',
      },
    ],
  },
  {
    tier: 18,
    titleFr: 'Décret des Anomalies',
    titleEn: 'Anomaly Decree',
    subtitleFr: 'Enchaîner les colosses en une run et perfectionner l’arsenal',
    subtitleEn: 'Chain 5 colossi in one run and master the weapon tree',
    primaryCategory: 'boss_hunt',
    polygonReward: 34000,
    objectives: [
      {
        id: 't18_run_bosses',
        kind: 'single_run_bosses',
        category: 'boss_hunt',
        target: 5,
        labelFr: 'Vaincre 5 Boss en une seule partie',
        labelEn: 'Defeat 5 Bosses in a single run',
      },
      {
        id: 't18_mastery',
        kind: 'management_upgrades',
        category: 'management',
        target: 12,
        labelFr: 'Débloquer 12 rangs/variantes/ultimes dans l’Arbre des Armes',
        labelEn: 'Unlock 12 ranks/variants/ultimates in the Weapon Tree',
      },
    ],
  },
  {
    tier: 19,
    titleFr: 'Croisade des Cinq Royaumes',
    titleEn: 'Five-Realm Crusade',
    subtitleFr: 'Abattre les colosses des 5 factions géométriques',
    subtitleEn: 'Defeat colossi across all 5 geometric factions',
    primaryCategory: 'hybrid',
    polygonReward: 42000,
    objectives: [
      {
        id: 't19_b1',
        kind: 'cumulative_arena_bosses',
        category: 'hybrid',
        arenaId: 'base',
        target: 3,
        labelFr: '3 Boss vaincus · Royaume des Cubes',
        labelEn: '3 Bosses slain · Cube Realm',
      },
      {
        id: 't19_b2',
        kind: 'cumulative_arena_bosses',
        category: 'hybrid',
        arenaId: 'fog_desert',
        target: 3,
        labelFr: '3 Boss vaincus · Cité des Tétraèdres',
        labelEn: '3 Bosses slain · Citadel of Tetrahedra',
      },
      {
        id: 't19_b3',
        kind: 'cumulative_arena_bosses',
        category: 'hybrid',
        arenaId: 'abyss',
        target: 4,
        labelFr: '4 Boss vaincus · Arène des Tores',
        labelEn: '4 Bosses slain · Torus Arena',
      },
      {
        id: 't19_b4',
        kind: 'cumulative_arena_bosses',
        category: 'hybrid',
        arenaId: 'colossal_island',
        target: 4,
        labelFr: '4 Boss vaincus · Citadelle des Octaèdres',
        labelEn: '4 Bosses slain · Octahedron Citadel',
      },
      {
        id: 't19_b5',
        kind: 'cumulative_arena_bosses',
        category: 'hybrid',
        arenaId: 'columns_zone',
        target: 4,
        labelFr: '4 Boss vaincus · Les Pylônes',
        labelEn: '4 Bosses slain · The Pylons',
      },
    ],
  },
  {
    tier: 20,
    titleFr: 'Serment du Monolithe · Apothéose',
    titleEn: 'Oath of the Monolith · Apotheosis',
    subtitleFr: 'Domination totale des 5 arènes, 30 colosses et Constellation',
    subtitleEn: 'Total mastery across all 5 arenas, 30 colossi, and Merits',
    primaryCategory: 'hybrid',
    polygonReward: 60000,
    objectives: [
      {
        id: 't20_a1',
        kind: 'cumulative_arena_kills',
        category: 'hybrid',
        arenaId: 'base',
        target: 4000,
        labelFr: '4 000 Cubes éliminés (Royaume des Cubes)',
        labelEn: '4,000 Cubes eliminated (Cube Realm)',
      },
      {
        id: 't20_a2',
        kind: 'cumulative_arena_kills',
        category: 'hybrid',
        arenaId: 'fog_desert',
        target: 4000,
        labelFr: '4 000 Tétraèdres éliminés (Cité des Tétraèdres)',
        labelEn: '4,000 Tetrahedra eliminated (Citadel)',
      },
      {
        id: 't20_a3',
        kind: 'cumulative_arena_kills',
        category: 'hybrid',
        arenaId: 'abyss',
        target: 4000,
        labelFr: '4 000 Tores éliminés (Arène des Tores)',
        labelEn: '4,000 Toruses eliminated (Torus Arena)',
      },
      {
        id: 't20_a4',
        kind: 'cumulative_arena_kills',
        category: 'hybrid',
        arenaId: 'colossal_island',
        target: 4000,
        labelFr: '4 000 Octaèdres éliminés (Citadelle des Octaèdres)',
        labelEn: '4,000 Octahedra eliminated (Octahedron Citadel)',
      },
      {
        id: 't20_a5',
        kind: 'cumulative_arena_kills',
        category: 'hybrid',
        arenaId: 'columns_zone',
        target: 4000,
        labelFr: '4 000 Pylônes éliminés (Les Pylônes)',
        labelEn: '4,000 Pylons eliminated (The Pylons)',
      },
      {
        id: 't20_bosses',
        kind: 'cumulative_bosses',
        category: 'boss_hunt',
        target: 30,
        labelFr: 'Vaincre 30 Boss au total (toutes arènes)',
        labelEn: 'Defeat 30 Bosses total across all arenas',
      },
      {
        id: 't20_merits',
        kind: 'management_merits_equipped',
        category: 'management',
        target: 8,
        labelFr: 'Équiper 8 Mérites dans la Constellation',
        labelEn: 'Socket 8 Merits in the Constellation',
      },
    ],
  },
];

function emptyArenaRecord(): Record<SpawnArenaId, number> {
  return {
    base: 0,
    fog_desert: 0,
    abyss: 0,
    colossal_island: 0,
    columns_zone: 0,
  };
}

export function createDefaultMissionStore(): MissionProgressStore {
  return {
    completedTier: 0,
    claimedTiers: [],
    cumulativeArenaKills: emptyArenaRecord(),
    cumulativeKindKills: {},
    cumulativeBossesTotal: 0,
    cumulativeArenaBosses: emptyArenaRecord(),
    cumulativeStructuresBuilt: 0,
    bestSingleRunKillsByArena: emptyArenaRecord(),
    bestSingleRunTimeByArena: emptyArenaRecord(),
    bestSingleRunBosses: 0,
    bestPeakKills60s: 0,
    fastestBossKillSec: null,
  };
}

export function loadMissionStore(): MissionProgressStore {
  const def = createDefaultMissionStore();
  if (typeof window === 'undefined') return def;
  try {
    const raw = localStorage.getItem(MISSION_STORAGE_KEY);
    if (!raw) return def;
    const p = JSON.parse(raw) as Partial<MissionProgressStore>;
    const mergeArena = (src: Partial<Record<SpawnArenaId, number>> | undefined) => ({
      base: Math.max(0, Math.floor(Number(src?.base) || 0)),
      fog_desert: Math.max(0, Math.floor(Number(src?.fog_desert) || 0)),
      abyss: Math.max(0, Math.floor(Number(src?.abyss) || 0)),
      colossal_island: Math.max(0, Math.floor(Number(src?.colossal_island) || 0)),
      columns_zone: Math.max(0, Math.floor(Number(src?.columns_zone) || 0)),
    });
    const cleanKinds: Partial<Record<EnemyKind, number>> = {};
    if (p.cumulativeKindKills && typeof p.cumulativeKindKills === 'object') {
      for (const [k, v] of Object.entries(p.cumulativeKindKills)) {
        const n = Math.max(0, Math.floor(Number(v) || 0));
        if (n > 0) cleanKinds[k as EnemyKind] = n;
      }
    }
    const claimedSet = new Set<number>();
    if (Array.isArray(p.claimedTiers)) {
      for (const n of p.claimedTiers) {
        const c = Math.floor(Number(n));
        if (c >= 1 && c <= MAX_MISSION_TIER) claimedSet.add(c);
      }
    }
    const fastest =
      typeof p.fastestBossKillSec === 'number' && Number.isFinite(p.fastestBossKillSec) && p.fastestBossKillSec > 0
        ? p.fastestBossKillSec
        : null;

    return {
      completedTier: Math.max(0, Math.min(MAX_MISSION_TIER, Math.floor(Number(p.completedTier) || 0))),
      claimedTiers: Array.from(claimedSet).sort((a, b) => a - b),
      cumulativeArenaKills: mergeArena(p.cumulativeArenaKills),
      cumulativeKindKills: cleanKinds,
      cumulativeBossesTotal: Math.max(0, Math.floor(Number(p.cumulativeBossesTotal) || 0)),
      cumulativeArenaBosses: mergeArena(p.cumulativeArenaBosses),
      cumulativeStructuresBuilt: Math.max(0, Math.floor(Number(p.cumulativeStructuresBuilt) || 0)),
      bestSingleRunKillsByArena: mergeArena(p.bestSingleRunKillsByArena),
      bestSingleRunTimeByArena: mergeArena(p.bestSingleRunTimeByArena),
      bestSingleRunBosses: Math.max(0, Math.floor(Number(p.bestSingleRunBosses) || 0)),
      bestPeakKills60s: Math.max(0, Math.floor(Number(p.bestPeakKills60s) || 0)),
      fastestBossKillSec: fastest,
    };
  } catch {
    return def;
  }
}

export function saveMissionStore(store: MissionProgressStore): MissionProgressStore {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(MISSION_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // ignore quota errors
    }
  }
  return store;
}

export function resetMissionStore(): MissionProgressStore {
  const def = createDefaultMissionStore();
  return saveMissionStore(def);
}

export function countSocketedMerits(meritStore: MeritStore): number {
  let count = 0;
  for (const list of Object.values(meritStore.sockets)) {
    if (Array.isArray(list)) count += list.length;
  }
  return count;
}

export function countWeaponTreeNodes(weaponTree: WeaponTreeStore): number {
  let total = weaponTree.unlockedVariants.length + weaponTree.unlockedUltimates.length;
  for (const r of Object.values(weaponTree.weaponRanks)) {
    if (typeof r === 'number' && r > 0) total += r;
  }
  return total;
}

function formatClockTarget(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export function evaluateObjective(
  obj: MissionObjectiveDef,
  store: MissionProgressStore,
  meritStore: MeritStore,
  weaponTree: WeaponTreeStore
): EvaluatedMissionObjective {
  let current = 0;
  let completed = false;
  let displayCurrent = '0';
  let displayTarget = obj.target.toLocaleString('fr-FR');

  switch (obj.kind) {
    case 'single_run_kills_arena': {
      current = obj.arenaId ? store.bestSingleRunKillsByArena[obj.arenaId] ?? 0 : 0;
      completed = current >= obj.target;
      displayCurrent = current.toLocaleString('fr-FR');
      break;
    }
    case 'single_run_time_arena': {
      current = obj.arenaId ? store.bestSingleRunTimeByArena[obj.arenaId] ?? 0 : 0;
      completed = current >= obj.target;
      displayCurrent = formatClockTarget(current);
      displayTarget = formatClockTarget(obj.target);
      break;
    }
    case 'single_run_bosses': {
      current = store.bestSingleRunBosses;
      completed = current >= obj.target;
      displayCurrent = current.toLocaleString('fr-FR');
      break;
    }
    case 'cumulative_arena_kills': {
      current = obj.arenaId ? store.cumulativeArenaKills[obj.arenaId] ?? 0 : 0;
      completed = current >= obj.target;
      displayCurrent = current.toLocaleString('fr-FR');
      break;
    }
    case 'cumulative_kind_kills': {
      current = obj.enemyKind ? store.cumulativeKindKills[obj.enemyKind] ?? 0 : 0;
      completed = current >= obj.target;
      displayCurrent = current.toLocaleString('fr-FR');
      break;
    }
    case 'cumulative_bosses': {
      current = store.cumulativeBossesTotal;
      completed = current >= obj.target;
      displayCurrent = current.toLocaleString('fr-FR');
      break;
    }
    case 'cumulative_arena_bosses': {
      current = obj.arenaId ? store.cumulativeArenaBosses[obj.arenaId] ?? 0 : 0;
      completed = current >= obj.target;
      displayCurrent = current.toLocaleString('fr-FR');
      break;
    }
    case 'timed_kills_60s': {
      current = store.bestPeakKills60s;
      completed = current >= obj.target;
      displayCurrent = current.toLocaleString('fr-FR');
      break;
    }
    case 'timed_boss_before_sec': {
      const f = store.fastestBossKillSec;
      completed = f !== null && f <= obj.target;
      current = completed ? obj.target : 0;
      displayCurrent = f !== null ? formatClockTarget(f) : '—';
      displayTarget = `≤ ${formatClockTarget(obj.target)}`;
      break;
    }
    case 'cumulative_structures': {
      current = store.cumulativeStructuresBuilt;
      completed = current >= obj.target;
      displayCurrent = current.toLocaleString('fr-FR');
      break;
    }
    case 'management_upgrades': {
      current = countWeaponTreeNodes(weaponTree);
      completed = current >= obj.target;
      displayCurrent = current.toLocaleString('fr-FR');
      break;
    }
    case 'management_merits_equipped': {
      current = countSocketedMerits(meritStore);
      completed = current >= obj.target;
      displayCurrent = current.toLocaleString('fr-FR');
      break;
    }
  }

  const pct = completed
    ? 100
    : obj.target > 0
      ? Math.max(0, Math.min(99, Math.round((current / obj.target) * 100)))
      : 0;

  return {
    ...obj,
    current,
    displayCurrent,
    displayTarget,
    pct,
    completed,
  };
}

export function getTierUnlocks(tier: number): TierUnlockSummary {
  const arenas = SPAWN_ARENAS.filter(
    (a) => a.unlockLevel > 1 && getUnlockTierForLevel(a.unlockLevel) === tier
  ).map((a) => a.id);
  const starters = FIVE_STARTER_WEAPONS.filter(
    (w) => getUnlockTierForLevel(STARTER_UNLOCK_LEVELS[w]) === tier
  );
  const constellations = (Object.keys(CONSTELLATION_UNLOCK_LEVELS) as MeritSkillId[]).filter(
    (id) => getUnlockTierForLevel(CONSTELLATION_UNLOCK_LEVELS[id]) === tier
  );
  const mapStyles = MAP_STYLES.filter(
    (s) => s.id !== 'default' && getUnlockTierForLevel(s.unlockLevel) === tier
  ).map((s) => s.id);
  const colors = TESSERACT_COLORS.filter(
    (c) => getUnlockTierForLevel(c.unlockLevel) === tier
  ).map((c) => c.id);
  const materials = TESSERACT_MATERIALS.filter(
    (m) => getUnlockTierForLevel(m.unlockLevel) === tier
  ).map((m) => m.id);
  const energies = ENERGY_COLORS.filter(
    (e) => getUnlockTierForLevel(e.unlockLevel) === tier
  ).map((e) => e.id);
  const enchants = ENCHANTMENT_COLORS.filter(
    (e) => getUnlockTierForLevel(e.unlockLevel) === tier
  ).map((e) => e.id);

  return {
    arenas,
    starters,
    constellations,
    mapStyles,
    colors,
    materials,
    energies,
    enchants,
  };
}

export function recomputeMissionCompletion(
  store: MissionProgressStore,
  meritStore: MeritStore,
  weaponTree: WeaponTreeStore
): { nextStore: MissionProgressStore; newlyCompletedTiers: number[] } {
  let completedTier = store.completedTier;
  const newlyCompletedTiers: number[] = [];

  while (completedTier < MAX_MISSION_TIER) {
    const nextDef = MISSION_TIERS[completedTier]; // 0-indexed -> tier completedTier + 1
    if (!nextDef) break;
    const allDone = nextDef.objectives.every(
      (obj) => evaluateObjective(obj, store, meritStore, weaponTree).completed
    );
    if (!allDone) break;
    completedTier++;
    newlyCompletedTiers.push(completedTier);
  }

  if (newlyCompletedTiers.length === 0) {
    return { nextStore: store, newlyCompletedTiers };
  }

  const nextStore = saveMissionStore({
    ...store,
    completedTier,
  });
  return { nextStore, newlyCompletedTiers };
}

export function recordRunMissions(
  prevStore: MissionProgressStore,
  telemetry: RunMissionTelemetry,
  meritStore: MeritStore,
  weaponTree: WeaponTreeStore
): { nextStore: MissionProgressStore; outcome: RunMissionOutcome } {
  const oldTier = prevStore.completedTier;
  const prevActiveDef = oldTier < MAX_MISSION_TIER ? MISSION_TIERS[oldTier] : null;
  const prevCompletedMap = new Map<string, boolean>();
  if (prevActiveDef) {
    for (const o of prevActiveDef.objectives) {
      prevCompletedMap.set(o.id, evaluateObjective(o, prevStore, meritStore, weaponTree).completed);
    }
  }

  const arena = telemetry.arenaId;
  const nextKindKills: Partial<Record<EnemyKind, number>> = { ...prevStore.cumulativeKindKills };
  for (const [k, v] of Object.entries(telemetry.killsByKind)) {
    const n = Math.max(0, Math.floor(Number(v) || 0));
    if (n > 0) {
      nextKindKills[k as EnemyKind] = (nextKindKills[k as EnemyKind] ?? 0) + n;
    }
  }

  const runTimeSec = Math.max(0, Math.floor(telemetry.elapsedSec));
  const merged: MissionProgressStore = {
    ...prevStore,
    cumulativeArenaKills: {
      ...prevStore.cumulativeArenaKills,
      [arena]: (prevStore.cumulativeArenaKills[arena] ?? 0) + Math.max(0, Math.floor(telemetry.kills)),
    },
    cumulativeKindKills: nextKindKills,
    cumulativeBossesTotal:
      prevStore.cumulativeBossesTotal + Math.max(0, Math.floor(telemetry.bossesDefeated)),
    cumulativeArenaBosses: {
      ...prevStore.cumulativeArenaBosses,
      [arena]:
        (prevStore.cumulativeArenaBosses[arena] ?? 0) +
        Math.max(0, Math.floor(telemetry.bossesDefeated)),
    },
    cumulativeStructuresBuilt:
      prevStore.cumulativeStructuresBuilt + Math.max(0, Math.floor(telemetry.structuresPlaced)),
    bestSingleRunKillsByArena: {
      ...prevStore.bestSingleRunKillsByArena,
      [arena]: Math.max(
        prevStore.bestSingleRunKillsByArena[arena] ?? 0,
        Math.max(0, Math.floor(telemetry.kills))
      ),
    },
    bestSingleRunTimeByArena: {
      ...prevStore.bestSingleRunTimeByArena,
      [arena]: Math.max(prevStore.bestSingleRunTimeByArena[arena] ?? 0, runTimeSec),
    },
    bestSingleRunBosses: Math.max(
      prevStore.bestSingleRunBosses,
      Math.max(0, Math.floor(telemetry.bossesDefeated))
    ),
    bestPeakKills60s: Math.max(
      prevStore.bestPeakKills60s,
      Math.max(0, Math.floor(telemetry.peakKills60s))
    ),
    fastestBossKillSec:
      telemetry.fastestBossKillSec === null
        ? prevStore.fastestBossKillSec
        : prevStore.fastestBossKillSec === null
          ? telemetry.fastestBossKillSec
          : Math.min(prevStore.fastestBossKillSec, telemetry.fastestBossKillSec),
  };

  saveMissionStore(merged);
  const { nextStore, newlyCompletedTiers } = recomputeMissionCompletion(
    merged,
    meritStore,
    weaponTree
  );

  const unlockedArenas: SpawnArenaId[] = [];
  const unlockedStarters: WeaponId[] = [];
  const unlockedColors: TesseractColorId[] = [];
  const unlockedMaterials: TesseractMaterialId[] = [];
  const unlockedEnergies: EnergyColorId[] = [];
  const unlockedEnchants: EnchantmentColorId[] = [];
  const unlockedMapStyles: MapStyleId[] = [];
  const unlockedConstellations: MeritSkillId[] = [];

  for (const t of newlyCompletedTiers) {
    const u = getTierUnlocks(t);
    unlockedArenas.push(...u.arenas);
    unlockedStarters.push(...u.starters);
    unlockedColors.push(...u.colors);
    unlockedMaterials.push(...u.materials);
    unlockedEnergies.push(...u.energies);
    unlockedEnchants.push(...u.enchants);
    unlockedMapStyles.push(...u.mapStyles);
    unlockedConstellations.push(...u.constellations);
  }

  const displayTierIdx =
    nextStore.completedTier < MAX_MISSION_TIER ? nextStore.completedTier : MAX_MISSION_TIER - 1;
  const activeDef = MISSION_TIERS[displayTierIdx];
  const activeObjectives: RunMissionObjectiveOutcome[] = activeDef
    ? activeDef.objectives.map((o) => {
        const ev = evaluateObjective(o, nextStore, meritStore, weaponTree);
        const wasDone = prevCompletedMap.get(o.id) ?? false;
        return {
          id: o.id,
          labelFr: o.labelFr,
          labelEn: o.labelEn,
          current: ev.current,
          target: ev.target,
          completed: ev.completed,
          justCompleted: ev.completed && !wasDone,
        };
      })
    : [];

  return {
    nextStore,
    outcome: {
      oldTier,
      newTier: nextStore.completedTier,
      completedTiersInRun: newlyCompletedTiers,
      activeTierAfter: nextStore.completedTier < MAX_MISSION_TIER ? nextStore.completedTier + 1 : null,
      activeObjectives,
      unlockedArenas,
      unlockedStarters,
      unlockedColors,
      unlockedMaterials,
      unlockedEnergies,
      unlockedEnchants,
      unlockedMapStyles,
      unlockedConstellations,
    },
  };
}

export function getClaimableMissionTiers(store: MissionProgressStore): number[] {
  const claimed = new Set(store.claimedTiers);
  const out: number[] = [];
  for (let t = 1; t <= store.completedTier; t++) {
    if (!claimed.has(t)) out.push(t);
  }
  return out;
}

export function getMissionTierPolygonReward(tier: number): number {
  return MISSION_TIERS.find((m) => m.tier === tier)?.polygonReward ?? 500;
}

export function claimMissionTiers(
  store: MissionProgressStore,
  tiers: number[]
): { nextStore: MissionProgressStore; polygonsEarned: number; claimedNow: number[] } {
  const claimed = new Set(store.claimedTiers);
  let polygonsEarned = 0;
  const claimedNow: number[] = [];
  for (const t of tiers) {
    if (t >= 1 && t <= store.completedTier && !claimed.has(t)) {
      claimed.add(t);
      claimedNow.push(t);
      polygonsEarned += getMissionTierPolygonReward(t);
    }
  }
  if (claimedNow.length === 0) {
    return { nextStore: store, polygonsEarned: 0, claimedNow: [] };
  }
  const nextStore = saveMissionStore({
    ...store,
    claimedTiers: Array.from(claimed).sort((a, b) => a - b),
  });
  return { nextStore, polygonsEarned, claimedNow };
}

export function grantAllMissionTiers(store: MissionProgressStore): MissionProgressStore {
  return saveMissionStore({
    ...store,
    completedTier: MAX_MISSION_TIER,
  });
}

export function syncMissionTierFromLegacyProg(
  missionStore: MissionProgressStore,
  progStore: PlayerProgressionStore
): PlayerProgressionStore {
  // Keep compat level/totalXp consistent without overwriting higher cloud totalXp
  const targetTier = Math.max(missionStore.completedTier, progStore.missionTier ?? 0);
  return {
    ...progStore,
    missionTier: targetTier,
  };
}
