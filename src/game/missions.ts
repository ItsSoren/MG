import { MAP_STYLES } from './mapStyles';
import {
  DEFAULT_UNLOCKED_VARIANTS,
  getDefaultUnlockedUltimates,
} from './weaponTree';
import {
  BOSS_CAREER_KILL_BONUS,
  CONSTELLATION_UNLOCK_LEVELS,
  ELITE_GUARDIAN_CAREER_KILL_BONUS,
  ENERGY_COLORS,
  ENCHANTMENT_COLORS,
  FIVE_STARTER_WEAPONS,
  KILL_PROGRESSION_TIERS,
  MAX_KILL_TIER,
  MAX_MISSION_TIER,
  SPAWN_ARENAS,
  STARTER_UNLOCK_LEVELS,
  TESSERACT_COLORS,
  TESSERACT_MATERIALS,
  getKillTierForTotalKills,
  getUnlockTierForLevel,
} from './progression';
import type {
  EnemyKind,
  EnchantmentColorId,
  EnergyColorId,
  EvaluatedMissionChoiceOption,
  MapStyleId,
  MeritSkillId,
  MeritStore,
  MissionCategory,
  MissionChoiceOptionDef,
  MissionIconKind,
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
  icon: MissionIconKind;
  arenaId?: SpawnArenaId;
  enemyKind?: EnemyKind;
  weaponId?: WeaponId;
  options?: MissionChoiceOptionDef[];
  labelFr: string;
  labelEn: string;
  shortFr?: string;
  shortEn?: string;
}

export interface MissionTierDef {
  tier: number; // 1..30
  icon: MissionIconKind;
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
  optionProgress?: EvaluatedMissionChoiceOption[];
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
  weapon_mastery: { fr: 'Maîtrise d’Armes', en: 'Weapon Mastery' },
};

export const MISSION_TIERS: MissionTierDef[] = [
  {
    tier: 1,
    icon: 'cube',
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
        icon: 'cube',
        arenaId: 'base',
        target: 600,
        labelFr: 'Éliminer 600 Cubes (Royaume des Cubes)',
        labelEn: 'Eliminate 600 Cubes (Cube Realm)',
        shortFr: 'Tuer Cubes',
        shortEn: 'Kill Cubes',
      },
      {
        id: 't1_cubes_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        icon: 'boss',
        arenaId: 'base',
        target: 1,
        labelFr: 'Vaincre 1 Boss au Royaume des Cubes',
        labelEn: 'Defeat 1 Boss in Cube Realm',
        shortFr: 'Boss du Royaume',
        shortEn: 'Cube Boss',
      },
      {
        id: 't1_build',
        kind: 'cumulative_structures',
        category: 'management',
        icon: 'structure',
        target: 18,
        labelFr: 'Déployer 18 Barrières 3D ou Pylônes Tesla',
        labelEn: 'Deploy 18 3D Barriers or Tesla Pylons',
        shortFr: 'Barrières ou Tesla',
        shortEn: 'Structures',
      },
    ],
  },
  {
    tier: 2,
    icon: 'tetra',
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
        icon: 'tetra',
        arenaId: 'fog_desert',
        target: 900,
        labelFr: 'Éliminer 900 Tétraèdres (Cité des Tétraèdres)',
        labelEn: 'Eliminate 900 Tetrahedra (Citadel)',
        shortFr: 'Tuer Triangles',
        shortEn: 'Kill Triangles',
      },
      {
        id: 't2_tetra_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        icon: 'boss',
        arenaId: 'fog_desert',
        target: 1,
        labelFr: 'Vaincre 1 Boss à la Cité des Tétraèdres',
        labelEn: 'Defeat 1 Boss in Citadel of Tetrahedra',
        shortFr: 'Boss Triangles',
        shortEn: 'Tetra Boss',
      },
      {
        id: 't2_mastery',
        kind: 'management_upgrades',
        category: 'management',
        icon: 'upgrade',
        target: 2,
        labelFr: 'Améliorer 2 nœuds dans l’Arbre des Armes',
        labelEn: 'Upgrade 2 nodes in the Weapon Tree',
        shortFr: 'Amélio. Arme',
        shortEn: 'Weapon Nodes',
      },
    ],
  },
  {
    tier: 3,
    icon: 'torus',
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
        icon: 'torus',
        arenaId: 'abyss',
        target: 1200,
        labelFr: 'Éliminer 1 200 Tores (Arène des Tores)',
        labelEn: 'Eliminate 1,200 Toruses (Torus Arena)',
        shortFr: 'Tuer Tores',
        shortEn: 'Kill Toruses',
      },
      {
        id: 't3_torus_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        icon: 'boss',
        arenaId: 'abyss',
        target: 1,
        labelFr: 'Vaincre 1 Boss à l’Arène des Tores',
        labelEn: 'Defeat 1 Boss in Torus Arena',
        shortFr: 'Boss Tores',
        shortEn: 'Torus Boss',
      },
      {
        id: 't3_timed_60',
        kind: 'timed_kills_60s',
        category: 'timed',
        icon: 'timer',
        target: 140,
        labelFr: 'Éliminer 140 ennemis en moins de 60 secondes',
        labelEn: 'Eliminate 140 enemies within 60 seconds',
        shortFr: '140 kills / 60s',
        shortEn: '140 kills / 60s',
      },
    ],
  },
  {
    tier: 4,
    icon: 'octa',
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
        icon: 'octa',
        arenaId: 'colossal_island',
        target: 1500,
        labelFr: 'Éliminer 1 500 Octaèdres (Citadelle)',
        labelEn: 'Eliminate 1,500 Octahedra (Citadel)',
        shortFr: 'Tuer Octaèdres',
        shortEn: 'Kill Octahedra',
      },
      {
        id: 't4_octa_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        icon: 'boss',
        arenaId: 'colossal_island',
        target: 2,
        labelFr: 'Vaincre 2 Boss à la Citadelle des Octaèdres',
        labelEn: 'Defeat 2 Bosses in Octahedron Citadel',
        shortFr: 'Boss Octaèdres',
        shortEn: 'Octa Bosses',
      },
      {
        id: 't4_merits',
        kind: 'management_merits_equipped',
        category: 'management',
        icon: 'merit',
        target: 2,
        labelFr: 'Équiper 2 Mérites sur la Constellation',
        labelEn: 'Socket 2 Merits on the Constellation',
        shortFr: 'Mérites',
        shortEn: 'Merits',
      },
    ],
  },
  {
    tier: 5,
    icon: 'artillery',
    titleFr: 'Percée & Artillerie Géométrique',
    titleEn: 'Breakthrough & Artillery Purge',
    subtitleFr: 'Choix libre en 1 partie (Cubes ou Triangles) et chasse aux artilleurs',
    subtitleEn: 'Single-run choice (Cubes or Triangles) and Cube Artillery hunt',
    primaryCategory: 'single_run',
    polygonReward: 2200,
    objectives: [
      {
        id: 't5_choice_run',
        kind: 'choice_or',
        category: 'single_run',
        icon: 'kills',
        target: 1000,
        labelFr: 'Tuer 1 000 en 1 partie : Cubes ou Triangles',
        labelEn: 'Kill 1,000 in 1 run: Cubes or Triangles',
        shortFr: 'Tuer (1 run)',
        shortEn: 'Kill (1 run)',
        options: [
          {
            id: 'cubes',
            kind: 'single_run_kills_arena',
            arenaId: 'base',
            target: 1000,
            icon: 'cube',
            shortFr: 'Cubes',
            shortEn: 'Cubes',
          },
          {
            id: 'tetra',
            kind: 'single_run_kills_arena',
            arenaId: 'fog_desert',
            target: 1000,
            icon: 'tetra',
            shortFr: 'Triangles',
            shortEn: 'Triangles',
          },
        ],
      },
      {
        id: 't5_artillery',
        kind: 'cumulative_kind_kills',
        category: 'cumulative',
        icon: 'artillery',
        enemyKind: 'cube_artillery',
        target: 12,
        labelFr: 'Détruire 12 Cubes Artilleurs (élite)',
        labelEn: 'Destroy 12 Cube Artillery elites',
        shortFr: 'Artilleurs',
        shortEn: 'Artillery',
      },
    ],
  },
  {
    tier: 6,
    icon: 'archer',
    titleFr: 'Flèches Guidées & Blitz',
    titleEn: 'Homing Arrows & Blitz',
    subtitleFr: 'Abattre un colosse rapidement et purger des élites au choix',
    subtitleEn: 'Slay a colossus swiftly and purge elites of your choice',
    primaryCategory: 'timed',
    polygonReward: 2800,
    objectives: [
      {
        id: 't6_boss_fast',
        kind: 'timed_boss_before_sec',
        category: 'timed',
        icon: 'timer',
        target: 180,
        labelFr: 'Vaincre un Boss avant 3 min (180s)',
        labelEn: 'Defeat a Boss before 3 min (180s)',
        shortFr: 'Boss ≤ 3m',
        shortEn: 'Boss ≤ 3m',
      },
      {
        id: 't6_choice_elites',
        kind: 'choice_or',
        category: 'cumulative',
        icon: 'archer',
        target: 20,
        labelFr: 'Tuer 20 élites : Archers Tétra ou Artilleurs',
        labelEn: 'Kill 20 elites: Tetra Archers or Artillery',
        shortFr: 'Tuer Élites',
        shortEn: 'Kill Elites',
        options: [
          {
            id: 'archer',
            kind: 'cumulative_kind_kills',
            enemyKind: 'tetra_archer',
            target: 20,
            icon: 'archer',
            shortFr: 'Archers',
            shortEn: 'Archers',
          },
          {
            id: 'artillery',
            kind: 'cumulative_kind_kills',
            enemyKind: 'cube_artillery',
            target: 20,
            icon: 'artillery',
            shortFr: 'Artilleurs',
            shortEn: 'Artillery',
          },
        ],
      },
      {
        id: 't6_tetra_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        icon: 'boss',
        arenaId: 'fog_desert',
        target: 2,
        labelFr: 'Vaincre 2 Boss à la Cité des Tétraèdres',
        labelEn: 'Defeat 2 Bosses in Citadel of Tetrahedra',
        shortFr: 'Boss Triangles',
        shortEn: 'Tetra Bosses',
      },
    ],
  },
  {
    tier: 7,
    icon: 'torus',
    titleFr: 'Descente vers les Tores',
    titleEn: 'Descent to the Toruses',
    subtitleFr: 'Percée en 1 partie (Tores ou Octaèdres) et fortifications',
    subtitleEn: 'Single-run push (Toruses or Octahedra) and fortifications',
    primaryCategory: 'single_run',
    polygonReward: 3500,
    objectives: [
      {
        id: 't7_choice_run',
        kind: 'choice_or',
        category: 'single_run',
        icon: 'torus',
        target: 1000,
        labelFr: 'Tuer 1 000 en 1 partie : Tores ou Octaèdres',
        labelEn: 'Kill 1,000 in 1 run: Toruses or Octahedra',
        shortFr: 'Tuer (1 run)',
        shortEn: 'Kill (1 run)',
        options: [
          {
            id: 'torus',
            kind: 'single_run_kills_arena',
            arenaId: 'abyss',
            target: 1000,
            icon: 'torus',
            shortFr: 'Tores',
            shortEn: 'Toruses',
          },
          {
            id: 'octa',
            kind: 'single_run_kills_arena',
            arenaId: 'colossal_island',
            target: 1000,
            icon: 'octa',
            shortFr: 'Octaèdres',
            shortEn: 'Octahedra',
          },
        ],
      },
      {
        id: 't7_build',
        kind: 'cumulative_structures',
        category: 'management',
        icon: 'structure',
        target: 150,
        labelFr: 'Déployer 150 Barrières 3D ou Pylônes Tesla',
        labelEn: 'Deploy 150 3D Barriers or Tesla Pylons',
        shortFr: '150 Structures',
        shortEn: '150 Structures',
      },
    ],
  },
  {
    tier: 8,
    icon: 'multi',
    titleFr: 'Duel des Premiers Royaumes',
    titleEn: 'First Realms Clash',
    subtitleFr: 'Front combiné Cubes & Tétraèdres sous cadence soutenue',
    subtitleEn: 'Combined Cube & Tetrahedron push at high tempo',
    primaryCategory: 'hybrid',
    polygonReward: 4500,
    objectives: [
      {
        id: 't8_cubes',
        kind: 'cumulative_arena_kills',
        category: 'hybrid',
        icon: 'cube',
        arenaId: 'base',
        target: 1500,
        labelFr: 'Tuer 1 500 Cubes (Royaume des Cubes)',
        labelEn: 'Kill 1,500 Cubes (Cube Realm)',
        shortFr: 'Tuer Cubes',
        shortEn: 'Kill Cubes',
      },
      {
        id: 't8_tetra',
        kind: 'cumulative_arena_kills',
        category: 'hybrid',
        icon: 'tetra',
        arenaId: 'fog_desert',
        target: 1500,
        labelFr: 'Tuer 1 500 Triangles (Cité des Tétraèdres)',
        labelEn: 'Kill 1,500 Triangles (Citadel)',
        shortFr: 'Tuer Triangles',
        shortEn: 'Kill Triangles',
      },
      {
        id: 't8_timed_60',
        kind: 'timed_kills_60s',
        category: 'timed',
        icon: 'timer',
        target: 180,
        labelFr: 'Éliminer 180 ennemis en 60 secondes',
        labelEn: 'Eliminate 180 enemies in 60 seconds',
        shortFr: '180 kills / 60s',
        shortEn: '180 kills / 60s',
      },
    ],
  },
  {
    tier: 9,
    icon: 'boss',
    titleFr: 'Chasse aux Éclipses',
    titleEn: 'Eclipse Hunt',
    subtitleFr: 'Traquer les seigneurs au choix (Tores ou Triangles) et 6 colosses',
    subtitleEn: 'Hunt bosses of your choice (Toruses or Triangles) plus 6 total',
    primaryCategory: 'boss_hunt',
    polygonReward: 5500,
    objectives: [
      {
        id: 't9_choice_boss',
        kind: 'choice_or',
        category: 'boss_hunt',
        icon: 'boss',
        target: 3,
        labelFr: 'Vaincre 3 Boss : Tores ou Triangles',
        labelEn: 'Defeat 3 Bosses: Toruses or Triangles',
        shortFr: '3 Boss',
        shortEn: '3 Bosses',
        options: [
          {
            id: 'torus_boss',
            kind: 'cumulative_arena_bosses',
            arenaId: 'abyss',
            target: 3,
            icon: 'torus',
            shortFr: 'Tores',
            shortEn: 'Toruses',
          },
          {
            id: 'tetra_boss',
            kind: 'cumulative_arena_bosses',
            arenaId: 'fog_desert',
            target: 3,
            icon: 'tetra',
            shortFr: 'Triangles',
            shortEn: 'Triangles',
          },
        ],
      },
      {
        id: 't9_boss_total',
        kind: 'cumulative_bosses',
        category: 'boss_hunt',
        icon: 'boss',
        target: 6,
        labelFr: 'Vaincre 6 Boss au total (toutes arènes)',
        labelEn: 'Defeat 6 Bosses total across all arenas',
        shortFr: 'Boss total',
        shortEn: 'Total Bosses',
      },
    ],
  },
  {
    tier: 10,
    icon: 'endurance',
    titleFr: 'Endurance Géométrique',
    titleEn: 'Geometric Endurance',
    subtitleFr: 'Tenir 7 minutes au choix (Tores ou Octaèdres) et forger l’arsenal',
    subtitleEn: 'Survive 7 min in Toruses or Octahedra and forge weapon nodes',
    primaryCategory: 'endurance',
    polygonReward: 7000,
    objectives: [
      {
        id: 't10_choice_time',
        kind: 'choice_or',
        category: 'endurance',
        icon: 'endurance',
        target: 420,
        labelFr: 'Survivre 7 min : Tores ou Octaèdres',
        labelEn: 'Survive 7 min: Toruses or Octahedra',
        shortFr: 'Survivre 7m',
        shortEn: 'Survive 7m',
        options: [
          {
            id: 'torus_time',
            kind: 'single_run_time_arena',
            arenaId: 'abyss',
            target: 420,
            icon: 'torus',
            shortFr: 'Tores',
            shortEn: 'Toruses',
          },
          {
            id: 'octa_time',
            kind: 'single_run_time_arena',
            arenaId: 'colossal_island',
            target: 420,
            icon: 'octa',
            shortFr: 'Octaèdres',
            shortEn: 'Octahedra',
          },
        ],
      },
      {
        id: 't10_mastery',
        kind: 'management_upgrades',
        category: 'management',
        icon: 'upgrade',
        target: 5,
        labelFr: 'Débloquer 5 nœuds dans l’Arbre des Armes',
        labelEn: 'Unlock 5 nodes in the Weapon Tree',
        shortFr: 'Arbre Armes',
        shortEn: 'Weapon Tree',
      },
    ],
  },
  {
    tier: 11,
    icon: 'octa',
    titleFr: 'Brèche de la Citadelle',
    titleEn: 'Citadel Breach',
    subtitleFr: 'Percée des Octaèdres et moisson libre Cubes ou Triangles',
    subtitleEn: 'Storm Octahedra in 1 run and harvest Cubes or Triangles',
    primaryCategory: 'single_run',
    polygonReward: 8500,
    objectives: [
      {
        id: 't11_octa_run',
        kind: 'single_run_kills_arena',
        category: 'single_run',
        icon: 'octa',
        arenaId: 'colossal_island',
        target: 1200,
        labelFr: 'Tuer 1 200 Octaèdres en 1 partie',
        labelEn: 'Kill 1,200 Octahedra in 1 run',
        shortFr: 'Octa (1 run)',
        shortEn: 'Octa (1 run)',
      },
      {
        id: 't11_choice_cum',
        kind: 'choice_or',
        category: 'cumulative',
        icon: 'cube',
        target: 2000,
        labelFr: 'Tuer 2 000 : Cubes ou Triangles',
        labelEn: 'Kill 2,000: Cubes or Triangles',
        shortFr: 'Tuer',
        shortEn: 'Kill',
        options: [
          {
            id: 'cubes',
            kind: 'cumulative_arena_kills',
            arenaId: 'base',
            target: 2000,
            icon: 'cube',
            shortFr: 'Cubes',
            shortEn: 'Cubes',
          },
          {
            id: 'tetra',
            kind: 'cumulative_arena_kills',
            arenaId: 'fog_desert',
            target: 2000,
            icon: 'tetra',
            shortFr: 'Triangles',
            shortEn: 'Triangles',
          },
        ],
      },
    ],
  },
  {
    tier: 12,
    icon: 'merit',
    titleFr: 'Arsenal Impérial',
    titleEn: 'Imperial Arsenal',
    subtitleFr: 'Moisson éclair, Constellation étoffée et choix Tores / Octaèdres',
    subtitleEn: 'Lightning harvest, merits, and Torus / Octahedron choice',
    primaryCategory: 'timed',
    polygonReward: 10500,
    objectives: [
      {
        id: 't12_timed_60',
        kind: 'timed_kills_60s',
        category: 'timed',
        icon: 'timer',
        target: 240,
        labelFr: 'Éliminer 240 ennemis en moins de 60 secondes',
        labelEn: 'Eliminate 240 enemies within 60 seconds',
        shortFr: '240 kills / 60s',
        shortEn: '240 kills / 60s',
      },
      {
        id: 't12_choice_cum',
        kind: 'choice_or',
        category: 'cumulative',
        icon: 'torus',
        target: 2000,
        labelFr: 'Tuer 2 000 : Tores ou Octaèdres',
        labelEn: 'Kill 2,000: Toruses or Octahedra',
        shortFr: 'Tuer',
        shortEn: 'Kill',
        options: [
          {
            id: 'torus',
            kind: 'cumulative_arena_kills',
            arenaId: 'abyss',
            target: 2000,
            icon: 'torus',
            shortFr: 'Tores',
            shortEn: 'Toruses',
          },
          {
            id: 'octa',
            kind: 'cumulative_arena_kills',
            arenaId: 'colossal_island',
            target: 2000,
            icon: 'octa',
            shortFr: 'Octaèdres',
            shortEn: 'Octahedra',
          },
        ],
      },
      {
        id: 't12_merits',
        kind: 'management_merits_equipped',
        category: 'management',
        icon: 'merit',
        target: 5,
        labelFr: 'Équiper 5 Mérites dans la Constellation',
        labelEn: 'Socket 5 Merits in the Constellation',
        shortFr: 'Mérites',
        shortEn: 'Merits',
      },
    ],
  },
  {
    tier: 13,
    icon: 'boss',
    titleFr: 'Briseur de Colosses',
    titleEn: 'Colossus Breaker',
    subtitleFr: 'Abattre 3 seigneurs avancés au choix et enchaîner 3 boss en 1 run',
    subtitleEn: 'Slay 3 advanced lords of your choice and 3 bosses in one run',
    primaryCategory: 'boss_hunt',
    polygonReward: 12500,
    objectives: [
      {
        id: 't13_choice_boss',
        kind: 'choice_or',
        category: 'boss_hunt',
        icon: 'boss',
        target: 3,
        labelFr: 'Vaincre 3 Boss : Octaèdres ou Pylônes',
        labelEn: 'Defeat 3 Bosses: Octahedra or Pylons',
        shortFr: '3 Boss',
        shortEn: '3 Bosses',
        options: [
          {
            id: 'octa_boss',
            kind: 'cumulative_arena_bosses',
            arenaId: 'colossal_island',
            target: 3,
            icon: 'octa',
            shortFr: 'Octaèdres',
            shortEn: 'Octahedra',
          },
          {
            id: 'pylon_boss',
            kind: 'cumulative_arena_bosses',
            arenaId: 'columns_zone',
            target: 3,
            icon: 'pylon',
            shortFr: 'Pylônes',
            shortEn: 'Pylons',
          },
        ],
      },
      {
        id: 't13_run_bosses',
        kind: 'single_run_bosses',
        category: 'endurance',
        icon: 'boss',
        target: 3,
        labelFr: 'Vaincre 3 Boss en une seule partie',
        labelEn: 'Defeat 3 Bosses in a single run',
        shortFr: '3 Boss / 1 run',
        shortEn: '3 Bosses / 1 run',
      },
    ],
  },
  {
    tier: 14,
    icon: 'endurance',
    titleFr: 'Siphon des Plateaux',
    titleEn: 'Plateau Siphon',
    subtitleFr: 'Longue tenue (9 min) sur les arènes avancées et purge cristalline',
    subtitleEn: 'Extended 9 min survival in advanced arenas and crystal purge',
    primaryCategory: 'endurance',
    polygonReward: 15000,
    objectives: [
      {
        id: 't14_choice_time',
        kind: 'choice_or',
        category: 'endurance',
        icon: 'endurance',
        target: 540,
        labelFr: 'Survivre 9 min : Octaèdres ou Pylônes',
        labelEn: 'Survive 9 min: Octahedra or Pylons',
        shortFr: 'Survivre 9m',
        shortEn: 'Survive 9m',
        options: [
          {
            id: 'octa_time',
            kind: 'single_run_time_arena',
            arenaId: 'colossal_island',
            target: 540,
            icon: 'octa',
            shortFr: 'Octaèdres',
            shortEn: 'Octahedra',
          },
          {
            id: 'pylon_time',
            kind: 'single_run_time_arena',
            arenaId: 'columns_zone',
            target: 540,
            icon: 'pylon',
            shortFr: 'Pylônes',
            shortEn: 'Pylons',
          },
        ],
      },
      {
        id: 't14_octa_cum',
        kind: 'cumulative_arena_kills',
        category: 'cumulative',
        icon: 'octa',
        arenaId: 'colossal_island',
        target: 2500,
        labelFr: 'Tuer 2 500 Octaèdres (Citadelle)',
        labelEn: 'Kill 2,500 Octahedra (Citadel)',
        shortFr: 'Tuer Octaèdres',
        shortEn: 'Kill Octahedra',
      },
    ],
  },
  {
    tier: 15,
    icon: 'pylon',
    titleFr: 'Assaut des Pylônes',
    titleEn: 'Assault on the Pylons',
    subtitleFr: 'Entrée massive dans l’arène finale et fortifications denses',
    subtitleEn: 'Breach the final arena and deploy dense fortifications',
    primaryCategory: 'single_run',
    polygonReward: 18000,
    objectives: [
      {
        id: 't15_pylon_run',
        kind: 'single_run_kills_arena',
        category: 'single_run',
        icon: 'pylon',
        arenaId: 'columns_zone',
        target: 1500,
        labelFr: 'Tuer 1 500 Pylônes en 1 partie',
        labelEn: 'Kill 1,500 Pylons in 1 run',
        shortFr: 'Pylônes (1 run)',
        shortEn: 'Pylons (1 run)',
      },
      {
        id: 't15_build',
        kind: 'cumulative_structures',
        category: 'management',
        icon: 'structure',
        target: 350,
        labelFr: 'Déployer 350 Barrières 3D ou Pylônes Tesla',
        labelEn: 'Deploy 350 3D Barriers or Tesla Pylons',
        shortFr: '350 Structures',
        shortEn: '350 Structures',
      },
    ],
  },
  {
    tier: 16,
    icon: 'multi',
    titleFr: 'Pacte de Prolifération',
    titleEn: 'Swarm Pact',
    subtitleFr: 'Double choix inter-arènes et chasse aux gardiens des Pylônes',
    subtitleEn: 'Dual cross-arena choices and hunt for Pylon Wardens',
    primaryCategory: 'hybrid',
    polygonReward: 22000,
    objectives: [
      {
        id: 't16_choice_run',
        kind: 'choice_or',
        category: 'single_run',
        icon: 'kills',
        target: 3_500,
        labelFr: 'Tuer 3 500 en 1 partie : Cubes, Triangles ou Tores',
        labelEn: 'Kill 3,500 in 1 run: Cubes, Triangles, or Toruses',
        shortFr: '3,5k (1 run)',
        shortEn: '3.5k (1 run)',
        options: [
          {
            id: 'cubes',
            kind: 'single_run_kills_arena',
            arenaId: 'base',
            target: 3_500,
            icon: 'cube',
            shortFr: 'Cubes',
            shortEn: 'Cubes',
          },
          {
            id: 'tetra',
            kind: 'single_run_kills_arena',
            arenaId: 'fog_desert',
            target: 3_500,
            icon: 'tetra',
            shortFr: 'Triangles',
            shortEn: 'Triangles',
          },
          {
            id: 'torus',
            kind: 'single_run_kills_arena',
            arenaId: 'abyss',
            target: 3_500,
            icon: 'torus',
            shortFr: 'Tores',
            shortEn: 'Toruses',
          },
        ],
      },
      {
        id: 't16_pylon_boss',
        kind: 'cumulative_arena_bosses',
        category: 'boss_hunt',
        icon: 'pylon',
        arenaId: 'columns_zone',
        target: 3,
        labelFr: 'Vaincre 3 Boss aux Pylônes',
        labelEn: 'Defeat 3 Bosses in The Pylons',
        shortFr: 'Boss Pylônes',
        shortEn: 'Pylon Bosses',
      },
    ],
  },
  {
    tier: 17,
    icon: 'timer',
    titleFr: 'Chrono-Surcharge Finale',
    titleEn: 'Final Chrono-Overload',
    subtitleFr: 'Surpasser la nuée monolithique sous pression maximale',
    subtitleEn: 'Outpace the monolithic swarm under maximum pressure',
    primaryCategory: 'timed',
    polygonReward: 24000,
    objectives: [
      {
        id: 't17_timed_60',
        kind: 'timed_kills_60s',
        category: 'timed',
        icon: 'timer',
        target: 320,
        labelFr: 'Éliminer 320 ennemis en moins de 60 secondes',
        labelEn: 'Eliminate 320 enemies within 60 seconds',
        shortFr: '320 kills / 60s',
        shortEn: '320 kills / 60s',
      },
      {
        id: 't17_pylon_time',
        kind: 'single_run_time_arena',
        category: 'endurance',
        icon: 'pylon',
        arenaId: 'columns_zone',
        target: 420,
        labelFr: 'Survivre 7 min (420s) aux Pylônes',
        labelEn: 'Survive 7 min (420s) in The Pylons',
        shortFr: 'Pylônes 7m',
        shortEn: 'Pylons 7m',
      },
    ],
  },
  {
    tier: 18,
    icon: 'upgrade',
    titleFr: 'Décret des Anomalies',
    titleEn: 'Anomaly Decree',
    subtitleFr: 'Enchaîner 5 colosses en une run et perfectionner l’arsenal',
    subtitleEn: 'Chain 5 colossi in one run and master the weapon tree',
    primaryCategory: 'boss_hunt',
    polygonReward: 26000,
    objectives: [
      {
        id: 't18_run_bosses',
        kind: 'single_run_bosses',
        category: 'boss_hunt',
        icon: 'boss',
        target: 5,
        labelFr: 'Vaincre 5 Boss en une seule partie',
        labelEn: 'Defeat 5 Bosses in a single run',
        shortFr: '5 Boss / 1 run',
        shortEn: '5 Bosses / 1 run',
      },
      {
        id: 't18_mastery',
        kind: 'management_upgrades',
        category: 'management',
        icon: 'upgrade',
        target: 12,
        labelFr: 'Débloquer 12 nœuds dans l’Arbre des Armes',
        labelEn: 'Unlock 12 nodes in the Weapon Tree',
        shortFr: 'Arbre Armes',
        shortEn: 'Weapon Tree',
      },
    ],
  },
  {
    tier: 19,
    icon: 'multi',
    titleFr: 'Croisade des Cinq Royaumes',
    titleEn: 'Five-Realm Crusade',
    subtitleFr: 'Abattre les colosses des 5 factions géométriques',
    subtitleEn: 'Defeat colossi across all 5 geometric factions',
    primaryCategory: 'hybrid',
    polygonReward: 29000,
    objectives: [
      {
        id: 't19_b1',
        kind: 'cumulative_arena_bosses',
        category: 'hybrid',
        icon: 'cube',
        arenaId: 'base',
        target: 3,
        labelFr: '3 Boss · Royaume des Cubes',
        labelEn: '3 Bosses · Cube Realm',
        shortFr: 'Boss Cubes',
        shortEn: 'Cube Bosses',
      },
      {
        id: 't19_b2',
        kind: 'cumulative_arena_bosses',
        category: 'hybrid',
        icon: 'tetra',
        arenaId: 'fog_desert',
        target: 3,
        labelFr: '3 Boss · Cité des Tétraèdres',
        labelEn: '3 Bosses · Citadel of Tetrahedra',
        shortFr: 'Boss Triangles',
        shortEn: 'Tetra Bosses',
      },
      {
        id: 't19_b3',
        kind: 'cumulative_arena_bosses',
        category: 'hybrid',
        icon: 'torus',
        arenaId: 'abyss',
        target: 3,
        labelFr: '3 Boss · Arène des Tores',
        labelEn: '3 Bosses · Torus Arena',
        shortFr: 'Boss Tores',
        shortEn: 'Torus Bosses',
      },
      {
        id: 't19_b4',
        kind: 'cumulative_arena_bosses',
        category: 'hybrid',
        icon: 'octa',
        arenaId: 'colossal_island',
        target: 3,
        labelFr: '3 Boss · Citadelle des Octaèdres',
        labelEn: '3 Bosses · Octahedron Citadel',
        shortFr: 'Boss Octaèdres',
        shortEn: 'Octa Bosses',
      },
      {
        id: 't19_b5',
        kind: 'cumulative_arena_bosses',
        category: 'hybrid',
        icon: 'pylon',
        arenaId: 'columns_zone',
        target: 3,
        labelFr: '3 Boss · Les Pylônes',
        labelEn: '3 Bosses · The Pylons',
        shortFr: 'Boss Pylônes',
        shortEn: 'Pylon Bosses',
      },
    ],
  },
  {
    tier: 20,
    icon: 'multi',
    titleFr: 'Serment du Monolithe · Apothéose',
    titleEn: 'Oath of the Monolith · Apotheosis',
    subtitleFr: 'Domination totale des 6 arènes, 17 colosses et Constellation',
    subtitleEn: 'Total mastery across all 6 arenas, 17 colossi, and Merits',
    primaryCategory: 'hybrid',
    polygonReward: 32000,
    objectives: [
      {
        id: 't20_run_kills',
        kind: 'choice_or',
        category: 'single_run',
        icon: 'kills',
        target: 6_000,
        labelFr: 'Tuer 6 000 ennemis en 1 partie (Octaèdres OU Pylônes)',
        labelEn: 'Kill 6,000 foes in 1 run (Octahedra OR Pylons)',
        shortFr: '6k (1 run)',
        shortEn: '6k (1 run)',
        options: [
          {
            id: 'octas',
            kind: 'single_run_kills_arena',
            arenaId: 'colossal_island',
            target: 6_000,
            icon: 'octa',
            shortFr: 'Octaèdres',
            shortEn: 'Octahedra',
          },
          {
            id: 'pylons',
            kind: 'single_run_kills_arena',
            arenaId: 'columns_zone',
            target: 6_000,
            icon: 'pylon',
            shortFr: 'Pylônes',
            shortEn: 'Pylons',
          },
        ],
      },
      {
        id: 't20_bosses',
        kind: 'cumulative_bosses',
        category: 'boss_hunt',
        icon: 'boss',
        target: 12,
        labelFr: 'Vaincre 12 Boss (toutes arènes)',
        labelEn: 'Defeat 12 Bosses (all arenas)',
        shortFr: '12 Boss',
        shortEn: '12 Bosses',
      },
      {
        id: 't20_merits',
        kind: 'management_merits_equipped',
        category: 'management',
        icon: 'merit',
        target: 8,
        labelFr: 'Équiper 8 Mérites dans la Constellation',
        labelEn: 'Socket 8 Merits in the Constellation',
        shortFr: 'Mérites',
        shortEn: 'Merits',
      },
    ],
  },
  // ════════════════════════════════════════════════════════════════════════════
  // TIERS 21..30 — MAÎTRISE D'ARMES & DÉFIS GRAND MAÎTRE (PARTIE 2)
  // ════════════════════════════════════════════════════════════════════════════
  {
    tier: 21,
    icon: 'weapon',
    titleFr: 'Maîtrise Balistique & Tesla',
    titleEn: 'Ballistic & Tesla Mastery',
    subtitleFr: 'Dégâts ciblés, survie armée et déploiement intensif de Pylônes',
    subtitleEn: 'Targeted weapon damage, armed survival, and heavy Pylon deployment',
    primaryCategory: 'weapon_mastery',
    polygonReward: 34000,
    objectives: [
      {
        id: 't21_w_dmg',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'lance',
        target: 260_000,
        labelFr: 'Infliger 260 000 dégâts cumulés (Lance Vecteur OU Salve Cubique)',
        labelEn: 'Deal 260,000 total damage (Vector Lance OR Cube Volley)',
        shortFr: 'Dégâts Lance / Salve',
        shortEn: 'Lance / Volley DMG',
        options: [
          {
            id: 'lance',
            kind: 'weapon_damage',
            weaponId: 'lance',
            target: 260_000,
            icon: 'weapon',
            shortFr: 'Lance',
            shortEn: 'Lance',
          },
          {
            id: 'cube_volley',
            kind: 'weapon_damage',
            weaponId: 'cube_volley',
            target: 260_000,
            icon: 'weapon',
            shortFr: 'Salve',
            shortEn: 'Volley',
          },
        ],
      },
      {
        id: 't21_w_run_dmg',
        kind: 'choice_or',
        category: 'single_run',
        icon: 'weapon',
        weaponId: 'lance',
        target: 14_000,
        labelFr: 'Infliger 14 000 dégâts en 1 partie (Lance Vecteur OU Salve Cubique)',
        labelEn: 'Deal 14,000 damage in 1 run (Vector Lance OR Cube Volley)',
        shortFr: '14k / partie',
        shortEn: '14k / run',
        options: [
          {
            id: 'lance',
            kind: 'single_run_weapon_damage',
            weaponId: 'lance',
            target: 14_000,
            icon: 'weapon',
            shortFr: 'Lance',
            shortEn: 'Lance',
          },
          {
            id: 'cube_volley',
            kind: 'single_run_weapon_damage',
            weaponId: 'cube_volley',
            target: 14_000,
            icon: 'weapon',
            shortFr: 'Salve',
            shortEn: 'Volley',
          },
        ],
      },
      {
        id: 't21_w_surv',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'endurance',
        weaponId: 'laser',
        target: 480,
        labelFr: 'Survivre 8:00 avec Rayon Collimaté OU Arc Voltaïque',
        labelEn: 'Survive 8:00 with Collimated Laser OR Voltaic Arc',
        shortFr: '8:00 Laser / Arc',
        shortEn: '8:00 Laser / Arc',
        options: [
          {
            id: 'laser',
            kind: 'weapon_survive_time',
            weaponId: 'laser',
            target: 480,
            icon: 'weapon',
            shortFr: 'Laser',
            shortEn: 'Laser',
          },
          {
            id: 'arc',
            kind: 'weapon_survive_time',
            weaponId: 'arc',
            target: 480,
            icon: 'weapon',
            shortFr: 'Arc',
            shortEn: 'Arc',
          },
        ],
      },
      {
        id: 't21_w_pylon',
        kind: 'weapon_mechanic_count',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'pylon',
        target: 120,
        labelFr: 'Invoquer 120 Pylônes Tesla en combat',
        labelEn: 'Deploy 120 Tesla Pylons in combat',
        shortFr: '120 Pylônes Tesla',
        shortEn: '120 Tesla Pylons',
      },
      {
        id: 't21_kills',
        kind: 'choice_or',
        category: 'cumulative',
        icon: 'cube',
        target: 4_500,
        labelFr: 'Éliminer 4 500 Cubes OU 4 500 Triangles',
        labelEn: 'Eliminate 4,500 Cubes OR 4,500 Triangles',
        shortFr: '4,5k Cubes / Triangles',
        shortEn: '4.5k Cubes / Triangles',
        options: [
          {
            id: 'cubes',
            kind: 'cumulative_arena_kills',
            arenaId: 'base',
            target: 4_500,
            icon: 'cube',
            shortFr: 'Cubes',
            shortEn: 'Cubes',
          },
          {
            id: 'tetras',
            kind: 'cumulative_arena_kills',
            arenaId: 'fog_desert',
            target: 4_500,
            icon: 'tetra',
            shortFr: 'Triangles',
            shortEn: 'Triangles',
          },
        ],
      },
    ],
  },
  {
    tier: 22,
    icon: 'structure',
    titleFr: 'Ingénierie des Remparts',
    titleEn: 'Fortress Engineering',
    subtitleFr: 'Barrières 3D, mortiers monolithiques et combat rapproché orbital',
    subtitleEn: '3D Barriers, monolithic mortars, and orbital melee dominance',
    primaryCategory: 'weapon_mastery',
    polygonReward: 36000,
    objectives: [
      {
        id: 't22_w_barrier',
        kind: 'weapon_mechanic_count',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'barrier_3d',
        target: 160,
        labelFr: 'Ériger 160 Barrières 3D en combat',
        labelEn: 'Raise 160 3D Barriers in combat',
        shortFr: '160 Barrières 3D',
        shortEn: '160 3D Barriers',
      },
      {
        id: 't22_w_ordnance',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'mortar',
        target: 180,
        labelFr: 'Déclencher 180 Mortiers Monolithes OU Mines Hypercube',
        labelEn: 'Trigger 180 Monolith Mortars OR Hypercube Mines',
        shortFr: 'Mortier / Mines',
        shortEn: 'Mortar / Mines',
        options: [
          {
            id: 'mortar',
            kind: 'weapon_mechanic_count',
            weaponId: 'mortar',
            target: 180,
            icon: 'weapon',
            shortFr: 'Mortier',
            shortEn: 'Mortar',
          },
          {
            id: 'tesseract_mines',
            kind: 'weapon_mechanic_count',
            weaponId: 'tesseract_mines',
            target: 180,
            icon: 'weapon',
            shortFr: 'Mines',
            shortEn: 'Mines',
          },
        ],
      },
      {
        id: 't22_w_dmg',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'orbit',
        target: 340_000,
        labelFr: 'Infliger 320 000 dégâts Orbites OU 340 000 Égide',
        labelEn: 'Deal 320,000 Orbits damage OR 340,000 Aegis',
        shortFr: 'Dégâts Orbites / Égide',
        shortEn: 'Orbits / Aegis DMG',
        options: [
          {
            id: 'orbit',
            kind: 'weapon_damage',
            weaponId: 'orbit',
            target: 320_000,
            icon: 'weapon',
            shortFr: 'Orbites',
            shortEn: 'Orbits',
          },
          {
            id: 'scythe',
            kind: 'weapon_damage',
            weaponId: 'scythe',
            target: 340_000,
            icon: 'weapon',
            shortFr: 'Égide',
            shortEn: 'Aegis',
          },
        ],
      },
      {
        id: 't22_kills',
        kind: 'choice_or',
        category: 'cumulative',
        icon: 'torus',
        target: 5_500,
        labelFr: 'Éliminer 5 500 Tores OU 5 500 Octaèdres',
        labelEn: 'Eliminate 5,500 Toruses OR 5,500 Octahedra',
        shortFr: '5,5k Tores / Octaèdres',
        shortEn: '5.5k Toruses / Octahedra',
        options: [
          {
            id: 'torus',
            kind: 'cumulative_arena_kills',
            arenaId: 'abyss',
            target: 5_500,
            icon: 'torus',
            shortFr: 'Tores',
            shortEn: 'Toruses',
          },
          {
            id: 'octas',
            kind: 'cumulative_arena_kills',
            arenaId: 'colossal_island',
            target: 5_500,
            icon: 'octa',
            shortFr: 'Octaèdres',
            shortEn: 'Octahedra',
          },
        ],
      },
    ],
  },
  {
    tier: 23,
    icon: 'weapon',
    titleFr: 'Protocole Solaire & Réfraction',
    titleEn: 'Solar & Refraction Protocol',
    subtitleFr: 'Maîtrise des faisceaux optiques, lentilles solaires et prismes',
    subtitleEn: 'Master optical beams, solar lenses, and refracting prisms',
    primaryCategory: 'weapon_mastery',
    polygonReward: 38000,
    objectives: [
      {
        id: 't23_w_dmg',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'solar_beam',
        target: 450_000,
        labelFr: 'Infliger 450 000 dégâts cumulés (Concentration Solaire OU KaléideoD)',
        labelEn: 'Deal 450,000 total damage (Solar Beam OR Kaleideod)',
        shortFr: 'Dégâts Solaire / KaléideoD',
        shortEn: 'Solar / Kaleideod DMG',
        options: [
          {
            id: 'solar_beam',
            kind: 'weapon_damage',
            weaponId: 'solar_beam',
            target: 450_000,
            icon: 'weapon',
            shortFr: 'Solaire',
            shortEn: 'Solar',
          },
          {
            id: 'kaleideod',
            kind: 'weapon_damage',
            weaponId: 'kaleideod',
            target: 450_000,
            icon: 'weapon',
            shortFr: 'KaléideoD',
            shortEn: 'Kaleideod',
          },
        ],
      },
      {
        id: 't23_w_run_dmg',
        kind: 'choice_or',
        category: 'single_run',
        icon: 'weapon',
        weaponId: 'solar_beam',
        target: 20_000,
        labelFr: 'Infliger 20 000 dégâts en 1 partie (Concentration Solaire OU KaléideoD)',
        labelEn: 'Deal 20,000 damage in 1 run (Solar Beam OR Kaleideod)',
        shortFr: '20k / partie',
        shortEn: '20k / run',
        options: [
          {
            id: 'solar_beam',
            kind: 'single_run_weapon_damage',
            weaponId: 'solar_beam',
            target: 20_000,
            icon: 'weapon',
            shortFr: 'Solaire',
            shortEn: 'Solar',
          },
          {
            id: 'kaleideod',
            kind: 'single_run_weapon_damage',
            weaponId: 'kaleideod',
            target: 20_000,
            icon: 'weapon',
            shortFr: 'KaléideoD',
            shortEn: 'Kaleideod',
          },
        ],
      },
      {
        id: 't23_w_surv',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'endurance',
        weaponId: 'solar_beam',
        target: 480,
        labelFr: 'Survivre 8:00 avec Concentration Solaire OU Prisme Réfracteur',
        labelEn: 'Survive 8:00 with Solar Beam OR Prism Array',
        shortFr: '8:00 Solaire / Prisme',
        shortEn: '8:00 Solar / Prism',
        options: [
          {
            id: 'solar_beam',
            kind: 'weapon_survive_time',
            weaponId: 'solar_beam',
            target: 480,
            icon: 'weapon',
            shortFr: 'Solaire',
            shortEn: 'Solar',
          },
          {
            id: 'prism_array',
            kind: 'weapon_survive_time',
            weaponId: 'prism_array',
            target: 480,
            icon: 'weapon',
            shortFr: 'Prisme',
            shortEn: 'Prism',
          },
        ],
      },
      {
        id: 't23_w_casts',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'kaleideod',
        target: 110,
        labelFr: 'Déclencher 90 Rayons Solaires OU 110 Salves KaléideoD',
        labelEn: 'Cast 90 Solar Beams OR 110 Kaleideod bursts',
        shortFr: 'Solaire / KaléideoD',
        shortEn: 'Solar / Kaleideod',
        options: [
          {
            id: 'solar_beam',
            kind: 'weapon_mechanic_count',
            weaponId: 'solar_beam',
            target: 90,
            icon: 'weapon',
            shortFr: 'Solaire',
            shortEn: 'Solar',
          },
          {
            id: 'kaleideod',
            kind: 'weapon_mechanic_count',
            weaponId: 'kaleideod',
            target: 110,
            icon: 'weapon',
            shortFr: 'KaléideoD',
            shortEn: 'Kaleideod',
          },
        ],
      },
      {
        id: 't23_kills',
        kind: 'choice_or',
        category: 'cumulative',
        icon: 'hourglass',
        target: 6_500,
        labelFr: 'Éliminer 6 500 Pylônes OU 40 Gardiens du Temps',
        labelEn: 'Eliminate 6,500 Pylons OR 40 Time Guardians',
        shortFr: '6,5k Pylônes / 40 Gardiens',
        shortEn: '6.5k Pylons / 40 Guardians',
        options: [
          {
            id: 'pylons',
            kind: 'cumulative_arena_kills',
            arenaId: 'columns_zone',
            target: 6_500,
            icon: 'pylon',
            shortFr: 'Pylônes',
            shortEn: 'Pylons',
          },
          {
            id: 'guardians',
            kind: 'cumulative_arena_kills',
            arenaId: 'hourglass_sanctum',
            target: 40,
            icon: 'hourglass',
            shortFr: 'Gardiens Temps',
            shortEn: 'Time Guardians',
          },
        ],
      },
    ],
  },
  {
    tier: 24,
    icon: 'weapon',
    titleFr: 'Cadence Cinétique & Pendule',
    titleEn: 'Kinetic & Pendulum Tempo',
    subtitleFr: 'Balayages du Pendule, lames tournoyantes et endurance agile',
    subtitleEn: 'Pendulum sweeps, spinning blades, and agile endurance',
    primaryCategory: 'weapon_mastery',
    polygonReward: 40000,
    objectives: [
      {
        id: 't24_w_dmg',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'pendulum',
        target: 520_000,
        labelFr: 'Infliger 520 000 dégâts Pendule OU 450 000 Disque Tranchant',
        labelEn: 'Deal 520,000 Pendulum damage OR 450,000 Razor Disc',
        shortFr: 'Pendule / Disque',
        shortEn: 'Pendulum / Disc',
        options: [
          {
            id: 'pendulum',
            kind: 'weapon_damage',
            weaponId: 'pendulum',
            target: 520_000,
            icon: 'weapon',
            shortFr: 'Pendule',
            shortEn: 'Pendulum',
          },
          {
            id: 'disc',
            kind: 'weapon_damage',
            weaponId: 'disc',
            target: 450_000,
            icon: 'weapon',
            shortFr: 'Disque',
            shortEn: 'Disc',
          },
        ],
      },
      {
        id: 't24_w_pend_sweeps',
        kind: 'weapon_mechanic_count',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'pendulum',
        target: 220,
        labelFr: 'Exécuter 220 oscillations du Pendule de Foucault',
        labelEn: 'Execute 220 Foucault Pendulum sweeps',
        shortFr: '220 Balayages',
        shortEn: '220 Sweeps',
      },
      {
        id: 't24_w_surv',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'endurance',
        weaponId: 'whip',
        target: 540,
        labelFr: 'Survivre 9:00 avec Fouet d’Énergie OU Étoile Boomerang',
        labelEn: 'Survive 9:00 with Energy Whip OR Star Boomerang',
        shortFr: '9:00 Fouet / Étoile',
        shortEn: '9:00 Whip / Star',
        options: [
          {
            id: 'whip',
            kind: 'weapon_survive_time',
            weaponId: 'whip',
            target: 540,
            icon: 'weapon',
            shortFr: 'Fouet',
            shortEn: 'Whip',
          },
          {
            id: 'star_boomerang',
            kind: 'weapon_survive_time',
            weaponId: 'star_boomerang',
            target: 540,
            icon: 'weapon',
            shortFr: 'Étoile',
            shortEn: 'Star',
          },
        ],
      },
      {
        id: 't24_kills',
        kind: 'choice_or',
        category: 'cumulative',
        icon: 'tetra',
        target: 7_500,
        labelFr: 'Éliminer 7 500 Cubes OU 7 500 Triangles',
        labelEn: 'Eliminate 7,500 Cubes OR 7,500 Triangles',
        shortFr: '7,5k Cubes / Triangles',
        shortEn: '7.5k Cubes / Triangles',
        options: [
          {
            id: 'cubes',
            kind: 'cumulative_arena_kills',
            arenaId: 'base',
            target: 7_500,
            icon: 'cube',
            shortFr: 'Cubes',
            shortEn: 'Cubes',
          },
          {
            id: 'tetras',
            kind: 'cumulative_arena_kills',
            arenaId: 'fog_desert',
            target: 7_500,
            icon: 'tetra',
            shortFr: 'Triangles',
            shortEn: 'Triangles',
          },
        ],
      },
    ],
  },
  {
    tier: 25,
    icon: 'weapon',
    titleFr: 'Rupture Dimensionnelle 4D',
    titleEn: '4D Dimensional Rupture',
    subtitleFr: 'Focus 4D, Singularités gravitationnelles et miroirs temporels',
    subtitleEn: 'Focus 4D, gravitational singularities, and temporal mirrors',
    primaryCategory: 'weapon_mastery',
    polygonReward: 42000,
    objectives: [
      {
        id: 't25_w_dmg',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'hyperfold',
        target: 620_000,
        labelFr: 'Infliger 620 000 dégâts Focus 4D OU 540 000 Singularité Vortex',
        labelEn: 'Deal 620,000 Focus 4D damage OR 540,000 Vortex Singularity',
        shortFr: 'Focus 4D / Vortex',
        shortEn: 'Focus 4D / Vortex',
        options: [
          {
            id: 'hyperfold',
            kind: 'weapon_damage',
            weaponId: 'hyperfold',
            target: 620_000,
            icon: 'weapon',
            shortFr: 'Focus 4D',
            shortEn: 'Focus 4D',
          },
          {
            id: 'vortex',
            kind: 'weapon_damage',
            weaponId: 'vortex',
            target: 540_000,
            icon: 'weapon',
            shortFr: 'Vortex',
            shortEn: 'Vortex',
          },
        ],
      },
      {
        id: 't25_w_run_dmg',
        kind: 'choice_or',
        category: 'single_run',
        icon: 'weapon',
        weaponId: 'hyperfold',
        target: 24_000,
        labelFr: 'Infliger 24 000 dégâts en 1 partie Focus 4D OU 21 000 Vortex',
        labelEn: 'Deal 24,000 damage in 1 run Focus 4D OR 21,000 Vortex',
        shortFr: '24k / partie',
        shortEn: '24k / run',
        options: [
          {
            id: 'hyperfold',
            kind: 'single_run_weapon_damage',
            weaponId: 'hyperfold',
            target: 24_000,
            icon: 'weapon',
            shortFr: 'Focus 4D',
            shortEn: 'Focus 4D',
          },
          {
            id: 'vortex',
            kind: 'single_run_weapon_damage',
            weaponId: 'vortex',
            target: 21_000,
            icon: 'weapon',
            shortFr: 'Vortex',
            shortEn: 'Vortex',
          },
        ],
      },
      {
        id: 't25_w_mech',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'hyperfold',
        target: 160,
        labelFr: 'Déclencher 160 Focus 4D OU 140 Singularités Vortex',
        labelEn: 'Trigger 160 Focus 4D bursts OR 140 Vortex Singularities',
        shortFr: 'Focus 4D / Vortex',
        shortEn: 'Focus 4D / Vortex',
        options: [
          {
            id: 'hyperfold',
            kind: 'weapon_mechanic_count',
            weaponId: 'hyperfold',
            target: 160,
            icon: 'weapon',
            shortFr: 'Focus 4D',
            shortEn: 'Focus 4D',
          },
          {
            id: 'vortex',
            kind: 'weapon_mechanic_count',
            weaponId: 'vortex',
            target: 140,
            icon: 'weapon',
            shortFr: 'Vortex',
            shortEn: 'Vortex',
          },
        ],
      },
      {
        id: 't25_w_surv',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'endurance',
        weaponId: 'hyperfold',
        target: 600,
        labelFr: 'Survivre 10:00 avec Focus 4D OU Miroir de Minkowski',
        labelEn: 'Survive 10:00 with Focus 4D OR Minkowski Mirror',
        shortFr: '10:00 Focus / Minkowski',
        shortEn: '10:00 Focus / Minkowski',
        options: [
          {
            id: 'hyperfold',
            kind: 'weapon_survive_time',
            weaponId: 'hyperfold',
            target: 600,
            icon: 'weapon',
            shortFr: 'Focus 4D',
            shortEn: 'Focus 4D',
          },
          {
            id: 'minkowski',
            kind: 'weapon_survive_time',
            weaponId: 'minkowski',
            target: 600,
            icon: 'weapon',
            shortFr: 'Minkowski',
            shortEn: 'Minkowski',
          },
        ],
      },
      {
        id: 't25_kills',
        kind: 'choice_or',
        category: 'cumulative',
        icon: 'octa',
        target: 9_000,
        labelFr: 'Éliminer 9 000 Tores OU 9 000 Octaèdres',
        labelEn: 'Eliminate 9,000 Toruses OR 9,000 Octahedra',
        shortFr: '9k Tores / Octaèdres',
        shortEn: '9k Toruses / Octahedra',
        options: [
          {
            id: 'torus',
            kind: 'cumulative_arena_kills',
            arenaId: 'abyss',
            target: 9_000,
            icon: 'torus',
            shortFr: 'Tores',
            shortEn: 'Toruses',
          },
          {
            id: 'octas',
            kind: 'cumulative_arena_kills',
            arenaId: 'colossal_island',
            target: 9_000,
            icon: 'octa',
            shortFr: 'Octaèdres',
            shortEn: 'Octahedra',
          },
        ],
      },
    ],
  },
  {
    tier: 26,
    icon: 'weapon',
    titleFr: 'Guillotine & Harmoniques',
    titleEn: 'Guillotine & Harmonics',
    subtitleFr: 'Coupes orthogonales, ondes sismiques et résonance fractale',
    subtitleEn: 'Orthogonal slices, seismic waves, and fractal resonance',
    primaryCategory: 'weapon_mastery',
    polygonReward: 45000,
    objectives: [
      {
        id: 't26_w_guillotine',
        kind: 'weapon_mechanic_count',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'guillotine',
        target: 180,
        labelFr: 'Exécuter 180 Guillotines Orthogonales',
        labelEn: 'Execute 180 Orthogonal Guillotines',
        shortFr: '180 Guillotines',
        shortEn: '180 Guillotines',
      },
      {
        id: 't26_w_dmg',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'diapason',
        target: 700_000,
        labelFr: 'Infliger 700 000 dégâts cumulés (Diapason Fractal OU Séisme)',
        labelEn: 'Deal 700,000 total damage (Fractal Diapason OR Quake)',
        shortFr: 'Diapason / Séisme',
        shortEn: 'Diapason / Quake',
        options: [
          {
            id: 'diapason',
            kind: 'weapon_damage',
            weaponId: 'diapason',
            target: 700_000,
            icon: 'weapon',
            shortFr: 'Diapason',
            shortEn: 'Diapason',
          },
          {
            id: 'quake',
            kind: 'weapon_damage',
            weaponId: 'quake',
            target: 700_000,
            icon: 'weapon',
            shortFr: 'Séisme',
            shortEn: 'Quake',
          },
        ],
      },
      {
        id: 't26_w_surv',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'endurance',
        weaponId: 'diapason',
        target: 600,
        labelFr: 'Survivre 10:00 avec Diapason Fractal OU Sillage Lumineux',
        labelEn: 'Survive 10:00 with Fractal Diapason OR Luminous Trail',
        shortFr: '10:00 Diapason / Sillage',
        shortEn: '10:00 Diapason / Trail',
        options: [
          {
            id: 'diapason',
            kind: 'weapon_survive_time',
            weaponId: 'diapason',
            target: 600,
            icon: 'weapon',
            shortFr: 'Diapason',
            shortEn: 'Diapason',
          },
          {
            id: 'trail',
            kind: 'weapon_survive_time',
            weaponId: 'trail',
            target: 600,
            icon: 'weapon',
            shortFr: 'Sillage',
            shortEn: 'Trail',
          },
        ],
      },
      {
        id: 't26_kills',
        kind: 'choice_or',
        category: 'cumulative',
        icon: 'hourglass',
        target: 10_500,
        labelFr: 'Éliminer 10 500 Pylônes OU 65 Gardiens du Temps',
        labelEn: 'Eliminate 10,500 Pylons OR 65 Time Guardians',
        shortFr: '10,5k Pylônes / 65 Gardiens',
        shortEn: '10.5k Pylons / 65 Guardians',
        options: [
          {
            id: 'pylons',
            kind: 'cumulative_arena_kills',
            arenaId: 'columns_zone',
            target: 10_500,
            icon: 'pylon',
            shortFr: 'Pylônes',
            shortEn: 'Pylons',
          },
          {
            id: 'guardians',
            kind: 'cumulative_arena_kills',
            arenaId: 'hourglass_sanctum',
            target: 65,
            icon: 'hourglass',
            shortFr: 'Gardiens Temps',
            shortEn: 'Time Guardians',
          },
        ],
      },
    ],
  },
  {
    tier: 27,
    icon: 'weapon',
    titleFr: 'Escorte Autonome & Saturation',
    titleEn: 'Autonomous Escort & Saturation',
    subtitleFr: 'Drones sentinelles, clones temporels et minage massif',
    subtitleEn: 'Sentinel drones, temporal clones, and heavy minefields',
    primaryCategory: 'weapon_mastery',
    polygonReward: 48000,
    objectives: [
      {
        id: 't27_w_dmg',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'familiar',
        target: 600_000,
        labelFr: 'Infliger 600 000 dégâts cumulés (Familier OU Miroir de Minkowski)',
        labelEn: 'Deal 600,000 total damage (Familiar OR Minkowski Mirror)',
        shortFr: 'Familier / Minkowski',
        shortEn: 'Familiar / Minkowski',
        options: [
          {
            id: 'familiar',
            kind: 'weapon_damage',
            weaponId: 'familiar',
            target: 600_000,
            icon: 'weapon',
            shortFr: 'Familier',
            shortEn: 'Familiar',
          },
          {
            id: 'minkowski',
            kind: 'weapon_damage',
            weaponId: 'minkowski',
            target: 600_000,
            icon: 'weapon',
            shortFr: 'Minkowski',
            shortEn: 'Minkowski',
          },
        ],
      },
      {
        id: 't27_w_run_dmg',
        kind: 'choice_or',
        category: 'single_run',
        icon: 'weapon',
        weaponId: 'familiar',
        target: 20_000,
        labelFr: 'Infliger 20 000 dégâts en 1 partie (Familier OU Miroir de Minkowski)',
        labelEn: 'Deal 20,000 damage in 1 run (Familiar OR Minkowski Mirror)',
        shortFr: '20k / partie',
        shortEn: '20k / run',
        options: [
          {
            id: 'familiar',
            kind: 'single_run_weapon_damage',
            weaponId: 'familiar',
            target: 20_000,
            icon: 'weapon',
            shortFr: 'Familier',
            shortEn: 'Familiar',
          },
          {
            id: 'minkowski',
            kind: 'single_run_weapon_damage',
            weaponId: 'minkowski',
            target: 20_000,
            icon: 'weapon',
            shortFr: 'Minkowski',
            shortEn: 'Minkowski',
          },
        ],
      },
      {
        id: 't27_w_mech',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'tesseract_mines',
        target: 260,
        labelFr: 'Déployer 260 Mines Hypercube OU 280 Sillages Lumineux',
        labelEn: 'Deploy 260 Hypercube Mines OR 280 Luminous Trails',
        shortFr: 'Mines / Sillage',
        shortEn: 'Mines / Trail',
        options: [
          {
            id: 'tesseract_mines',
            kind: 'weapon_mechanic_count',
            weaponId: 'tesseract_mines',
            target: 260,
            icon: 'weapon',
            shortFr: 'Mines',
            shortEn: 'Mines',
          },
          {
            id: 'trail',
            kind: 'weapon_mechanic_count',
            weaponId: 'trail',
            target: 280,
            icon: 'weapon',
            shortFr: 'Sillage',
            shortEn: 'Trail',
          },
        ],
      },
      {
        id: 't27_kills',
        kind: 'choice_or',
        category: 'cumulative',
        icon: 'pylon',
        target: 12_000,
        labelFr: 'Éliminer 12 000 Pylônes OU 12 000 Octaèdres OU 80 Gardiens du Temps',
        labelEn: 'Eliminate 12,000 Pylons OR 12,000 Octahedra OR 80 Time Guardians',
        shortFr: 'Pylônes / Octas / Gardiens',
        shortEn: 'Pylons / Octas / Guardians',
        options: [
          {
            id: 'pylons',
            kind: 'cumulative_arena_kills',
            arenaId: 'columns_zone',
            target: 12_000,
            icon: 'pylon',
            shortFr: 'Pylônes',
            shortEn: 'Pylons',
          },
          {
            id: 'octas',
            kind: 'cumulative_arena_kills',
            arenaId: 'colossal_island',
            target: 12_000,
            icon: 'octa',
            shortFr: 'Octaèdres',
            shortEn: 'Octahedra',
          },
          {
            id: 'guardians',
            kind: 'cumulative_arena_kills',
            arenaId: 'hourglass_sanctum',
            target: 80,
            icon: 'hourglass',
            shortFr: 'Gardiens Temps',
            shortEn: 'Time Guardians',
          },
        ],
      },
    ],
  },
  {
    tier: 28,
    icon: 'structure',
    titleFr: 'Arsenal Haute Tension',
    titleEn: 'High-Voltage Arsenal',
    subtitleFr: 'Surcharge électrique, survie fortifiée et construction colossale',
    subtitleEn: 'Electric overload, fortified endurance, and colossal construction',
    primaryCategory: 'weapon_mastery',
    polygonReward: 52000,
    objectives: [
      {
        id: 't28_w_dmg',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'arc',
        target: 820_000,
        labelFr: 'Infliger 820 000 dégâts cumulés (Arc Voltaïque OU Rayon Collimaté)',
        labelEn: 'Deal 820,000 total damage (Voltaic Arc OR Collimated Laser)',
        shortFr: 'Arc / Laser',
        shortEn: 'Arc / Laser',
        options: [
          {
            id: 'arc',
            kind: 'weapon_damage',
            weaponId: 'arc',
            target: 820_000,
            icon: 'weapon',
            shortFr: 'Arc',
            shortEn: 'Arc',
          },
          {
            id: 'laser',
            kind: 'weapon_damage',
            weaponId: 'laser',
            target: 820_000,
            icon: 'weapon',
            shortFr: 'Laser',
            shortEn: 'Laser',
          },
        ],
      },
      {
        id: 't28_w_surv',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'endurance',
        weaponId: 'pylon',
        target: 600,
        labelFr: 'Survivre 10:00 avec Pylônes Tesla OU Barrières 3D',
        labelEn: 'Survive 10:00 with Tesla Pylons OR 3D Barriers',
        shortFr: '10:00 Pylône / Barrière',
        shortEn: '10:00 Pylon / Barrier',
        options: [
          {
            id: 'pylon',
            kind: 'weapon_survive_time',
            weaponId: 'pylon',
            target: 600,
            icon: 'weapon',
            shortFr: 'Pylône',
            shortEn: 'Pylon',
          },
          {
            id: 'barrier_3d',
            kind: 'weapon_survive_time',
            weaponId: 'barrier_3d',
            target: 600,
            icon: 'weapon',
            shortFr: 'Barrière 3D',
            shortEn: '3D Barrier',
          },
        ],
      },
      {
        id: 't28_structures',
        kind: 'cumulative_structures',
        category: 'management',
        icon: 'structure',
        target: 400,
        labelFr: 'Déployer 400 Barrières 3D ou Pylônes Tesla',
        labelEn: 'Deploy 400 3D Barriers or Tesla Pylons',
        shortFr: '400 Structures',
        shortEn: '400 Structures',
      },
      {
        id: 't28_kills',
        kind: 'choice_or',
        category: 'cumulative',
        icon: 'cube',
        target: 15_000,
        labelFr: 'Éliminer 15 000 Cubes OU 15 000 Triangles OU 15 000 Tores',
        labelEn: 'Eliminate 15,000 Cubes OR 15,000 Triangles OR 15,000 Toruses',
        shortFr: '15k Cubes / Tri / Tores',
        shortEn: '15k Cubes / Tri / Torus',
        options: [
          {
            id: 'cubes',
            kind: 'cumulative_arena_kills',
            arenaId: 'base',
            target: 15_000,
            icon: 'cube',
            shortFr: 'Cubes',
            shortEn: 'Cubes',
          },
          {
            id: 'tetras',
            kind: 'cumulative_arena_kills',
            arenaId: 'fog_desert',
            target: 15_000,
            icon: 'tetra',
            shortFr: 'Triangles',
            shortEn: 'Triangles',
          },
          {
            id: 'torus',
            kind: 'cumulative_arena_kills',
            arenaId: 'abyss',
            target: 15_000,
            icon: 'torus',
            shortFr: 'Tores',
            shortEn: 'Toruses',
          },
        ],
      },
    ],
  },
  {
    tier: 29,
    icon: 'endurance',
    titleFr: 'Épreuve de Survie Ultime',
    titleEn: 'Ultimate Survival Trial',
    subtitleFr: 'Huit minutes de tenue armée, puissance solaire et chasse aux colosses',
    subtitleEn: 'Eight minutes of armed survival, solar devastation, and boss hunting',
    primaryCategory: 'endurance',
    polygonReward: 58000,
    objectives: [
      {
        id: 't29_w_surv',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'endurance',
        weaponId: 'lance',
        target: 480,
        labelFr: 'Survivre 8:00 avec Lance Vecteur OU Égide',
        labelEn: 'Survive 8:00 with Vector Lance OR Aegis',
        shortFr: '8:00 Lance / Égide',
        shortEn: '8:00 Lance / Aegis',
        options: [
          {
            id: 'lance',
            kind: 'weapon_survive_time',
            weaponId: 'lance',
            target: 480,
            icon: 'weapon',
            shortFr: 'Lance',
            shortEn: 'Lance',
          },
          {
            id: 'scythe',
            kind: 'weapon_survive_time',
            weaponId: 'scythe',
            target: 480,
            icon: 'weapon',
            shortFr: 'Égide',
            shortEn: 'Aegis',
          },
        ],
      },
      {
        id: 't29_w_dmg',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'solar_beam',
        target: 920_000,
        labelFr: 'Infliger 920 000 dégâts cumulés (Concentration Solaire OU Focus 4D)',
        labelEn: 'Deal 920,000 total damage (Solar Beam OR Focus 4D)',
        shortFr: 'Solaire / Focus 4D',
        shortEn: 'Solar / Focus 4D',
        options: [
          {
            id: 'solar_beam',
            kind: 'weapon_damage',
            weaponId: 'solar_beam',
            target: 920_000,
            icon: 'weapon',
            shortFr: 'Solaire',
            shortEn: 'Solar',
          },
          {
            id: 'hyperfold',
            kind: 'weapon_damage',
            weaponId: 'hyperfold',
            target: 920_000,
            icon: 'weapon',
            shortFr: 'Focus 4D',
            shortEn: 'Focus 4D',
          },
        ],
      },
      {
        id: 't29_w_run_dmg',
        kind: 'choice_or',
        category: 'single_run',
        icon: 'weapon',
        weaponId: 'solar_beam',
        target: 28_000,
        labelFr: 'Infliger 28 000 dégâts en 1 partie (Concentration Solaire OU Focus 4D)',
        labelEn: 'Deal 28,000 damage in 1 run (Solar Beam OR Focus 4D)',
        shortFr: '28k / partie',
        shortEn: '28k / run',
        options: [
          {
            id: 'solar_beam',
            kind: 'single_run_weapon_damage',
            weaponId: 'solar_beam',
            target: 28_000,
            icon: 'weapon',
            shortFr: 'Solaire',
            shortEn: 'Solar',
          },
          {
            id: 'hyperfold',
            kind: 'single_run_weapon_damage',
            weaponId: 'hyperfold',
            target: 28_000,
            icon: 'weapon',
            shortFr: 'Focus 4D',
            shortEn: 'Focus 4D',
          },
        ],
      },
      {
        id: 't29_bosses',
        kind: 'cumulative_bosses',
        category: 'boss_hunt',
        icon: 'boss',
        target: 18,
        labelFr: 'Vaincre 18 Boss (toutes arènes)',
        labelEn: 'Defeat 18 Bosses (all arenas)',
        shortFr: '18 Boss',
        shortEn: '18 Bosses',
      },
      {
        id: 't29_kills',
        kind: 'choice_or',
        category: 'cumulative',
        icon: 'hourglass',
        target: 18_000,
        labelFr: 'Éliminer 18 000 Octaèdres OU 18 000 Pylônes OU 110 Gardiens du Temps',
        labelEn: 'Eliminate 18,000 Octahedra OR 18,000 Pylons OR 110 Time Guardians',
        shortFr: '18k Octas/Pylônes · 110 Gardiens',
        shortEn: '18k Octas/Pylons · 110 Guardians',
        options: [
          {
            id: 'octas',
            kind: 'cumulative_arena_kills',
            arenaId: 'colossal_island',
            target: 18_000,
            icon: 'octa',
            shortFr: 'Octaèdres',
            shortEn: 'Octahedra',
          },
          {
            id: 'pylons',
            kind: 'cumulative_arena_kills',
            arenaId: 'columns_zone',
            target: 18_000,
            icon: 'pylon',
            shortFr: 'Pylônes',
            shortEn: 'Pylons',
          },
          {
            id: 'guardians',
            kind: 'cumulative_arena_kills',
            arenaId: 'hourglass_sanctum',
            target: 110,
            icon: 'hourglass',
            shortFr: 'Gardiens Temps',
            shortEn: 'Time Guardians',
          },
        ],
      },
    ],
  },
  {
    tier: 30,
    icon: 'kill_tier',
    titleFr: 'Grand Maître de la Géométrie',
    titleEn: 'Grandmaster of Geometry',
    subtitleFr: 'Consécration absolue : arsenal maîtrisé, forteresse et survie aux Pylônes',
    subtitleEn: 'Absolute mastery: apex weaponry, fortress engineering, and Pylons endurance',
    primaryCategory: 'weapon_mastery',
    polygonReward: 72000,
    objectives: [
      {
        id: 't30_w_dmg',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'kaleideod',
        target: 1_000_000,
        labelFr: 'Infliger 1 000 000 dégâts cumulés (KaléideoD OU Pendule de Foucault)',
        labelEn: 'Deal 1,000,000 total damage (Kaleideod OR Foucault Pendulum)',
        shortFr: 'KaléideoD / Pendule',
        shortEn: 'Kaleideod / Pendulum',
        options: [
          {
            id: 'kaleideod',
            kind: 'weapon_damage',
            weaponId: 'kaleideod',
            target: 1_000_000,
            icon: 'weapon',
            shortFr: 'KaléideoD',
            shortEn: 'Kaleideod',
          },
          {
            id: 'pendulum',
            kind: 'weapon_damage',
            weaponId: 'pendulum',
            target: 1_000_000,
            icon: 'weapon',
            shortFr: 'Pendule',
            shortEn: 'Pendulum',
          },
        ],
      },
      {
        id: 't30_w_run_dmg',
        kind: 'choice_or',
        category: 'single_run',
        icon: 'weapon',
        weaponId: 'kaleideod',
        target: 30_000,
        labelFr: 'Infliger 30 000 dégâts en 1 partie (KaléideoD OU Pendule de Foucault)',
        labelEn: 'Deal 30,000 damage in 1 run (Kaleideod OR Foucault Pendulum)',
        shortFr: '30k / partie',
        shortEn: '30k / run',
        options: [
          {
            id: 'kaleideod',
            kind: 'single_run_weapon_damage',
            weaponId: 'kaleideod',
            target: 30_000,
            icon: 'weapon',
            shortFr: 'KaléideoD',
            shortEn: 'Kaleideod',
          },
          {
            id: 'pendulum',
            kind: 'single_run_weapon_damage',
            weaponId: 'pendulum',
            target: 30_000,
            icon: 'weapon',
            shortFr: 'Pendule',
            shortEn: 'Pendulum',
          },
        ],
      },
      {
        id: 't30_w_mech',
        kind: 'choice_or',
        category: 'weapon_mastery',
        icon: 'weapon',
        weaponId: 'pylon',
        target: 280,
        labelFr: 'Déclencher 280 Pylônes Tesla OU 280 Barrières 3D',
        labelEn: 'Trigger 280 Tesla Pylons OR 280 3D Barriers',
        shortFr: '280 Pylônes / Barrières',
        shortEn: '280 Pylons / Barriers',
        options: [
          {
            id: 'pylon',
            kind: 'weapon_mechanic_count',
            weaponId: 'pylon',
            target: 280,
            icon: 'weapon',
            shortFr: 'Pylônes',
            shortEn: 'Pylons',
          },
          {
            id: 'barrier_3d',
            kind: 'weapon_mechanic_count',
            weaponId: 'barrier_3d',
            target: 280,
            icon: 'weapon',
            shortFr: 'Barrières 3D',
            shortEn: '3D Barriers',
          },
        ],
      },
      {
        id: 't30_surv_pylons',
        kind: 'single_run_time_arena',
        category: 'endurance',
        icon: 'pylon',
        arenaId: 'columns_zone',
        target: 420,
        labelFr: 'Survivre 7:00 dans Les Pylônes en 1 partie',
        labelEn: 'Survive 7:00 in The Pylons in 1 run',
        shortFr: '7:00 Les Pylônes',
        shortEn: '7:00 The Pylons',
      },
      {
        id: 't30_bosses',
        kind: 'cumulative_bosses',
        category: 'boss_hunt',
        icon: 'boss',
        target: 24,
        labelFr: 'Vaincre 24 Boss (toutes arènes)',
        labelEn: 'Defeat 24 Bosses (all arenas)',
        shortFr: '24 Boss',
        shortEn: '24 Bosses',
      },
      {
        id: 't30_kills',
        kind: 'choice_or',
        category: 'hybrid',
        icon: 'multi',
        target: 25_000,
        labelFr: 'Éliminer 25 000 ennemis (1 cité au choix) OU 160 Gardiens du Temps',
        labelEn: 'Eliminate 25,000 foes (any horde city) OR 160 Time Guardians',
        shortFr: '25k Cité / 160 Gardiens',
        shortEn: '25k City / 160 Guardians',
        options: [
          {
            id: 'cubes',
            kind: 'cumulative_arena_kills',
            arenaId: 'base',
            target: 25_000,
            icon: 'cube',
            shortFr: 'Cubes',
            shortEn: 'Cubes',
          },
          {
            id: 'tetras',
            kind: 'cumulative_arena_kills',
            arenaId: 'fog_desert',
            target: 25_000,
            icon: 'tetra',
            shortFr: 'Triangles',
            shortEn: 'Triangles',
          },
          {
            id: 'torus',
            kind: 'cumulative_arena_kills',
            arenaId: 'abyss',
            target: 25_000,
            icon: 'torus',
            shortFr: 'Tores',
            shortEn: 'Toruses',
          },
          {
            id: 'octas',
            kind: 'cumulative_arena_kills',
            arenaId: 'colossal_island',
            target: 25_000,
            icon: 'octa',
            shortFr: 'Octaèdres',
            shortEn: 'Octahedra',
          },
          {
            id: 'pylons',
            kind: 'cumulative_arena_kills',
            arenaId: 'columns_zone',
            target: 25_000,
            icon: 'pylon',
            shortFr: 'Pylônes',
            shortEn: 'Pylons',
          },
          {
            id: 'guardians',
            kind: 'cumulative_arena_kills',
            arenaId: 'hourglass_sanctum',
            target: 160,
            icon: 'hourglass',
            shortFr: 'Gardiens Temps',
            shortEn: 'Time Guardians',
          },
        ],
      },
    ],
  },
];

const FACTION_TIER_OBJ_RE = /^t\d+_f_(?:cubes|tetra|torus|octa|pylon|guardians)$/;

export function isFactionTierObjective(objId: string): boolean {
  return FACTION_TIER_OBJ_RE.test(objId);
}

function enemyKindHomeArena(kind: EnemyKind): SpawnArenaId {
  if (kind.startsWith('tetra_')) return 'fog_desert';
  if (kind.startsWith('torus_')) return 'abyss';
  if (kind.startsWith('octa_')) return 'colossal_island';
  if (kind.startsWith('pylon_')) return 'columns_zone';
  if (kind.startsWith('chrono_')) return 'hourglass_sanctum';
  return 'base';
}

// Merge rescaled Career kill thresholds (1,200 -> 200,000 max) into the 30 Mission Tiers:
// Strictly cap each tier to AT MOST 3 distinct enemy types / factions and strictly <= 200,000 cumulative kills total!
// Only require faction quotas for arenas already unlocked when starting the tier
// (base: T1+, fog_desert: T2+, abyss: T3+, colossal_island: T4+, columns_zone: T5+, hourglass_sanctum: T6+).
for (const tierDef of MISSION_TIERS) {
  const killDef = KILL_PROGRESSION_TIERS[tierDef.tier - 1];
  if (!killDef) continue;

  tierDef.polygonReward += killDef.polygonReward;

  // Replace legacy t{N}_kills choice_or objective with bounded faction quotas
  tierDef.objectives = tierDef.objectives.filter((o) => o.id !== `t${tierDef.tier}_kills`);

  const fmtFr = (n: number) => n.toLocaleString('fr-FR');
  const fmtEn = (n: number) => n.toLocaleString('en-US');

  const completedNeeded = tierDef.tier - 1;
  const allFactions: Array<{
    key: string;
    arenaId: SpawnArenaId;
    unlockTier: number;
    isGuardian?: boolean;
    icon: MissionObjectiveDef['icon'];
    labelFr: (n: number) => string;
    labelEn: (n: number) => string;
    shortFr: string;
    shortEn: string;
  }> = [
    {
      key: 'cubes',
      arenaId: 'base',
      unlockTier: 0,
      icon: 'cube',
      labelFr: (n) => `Éliminer ${fmtFr(n)} Cubes`,
      labelEn: (n) => `Defeat ${fmtEn(n)} Cubes`,
      shortFr: 'Cubes',
      shortEn: 'Cubes',
    },
    {
      key: 'tetra',
      arenaId: 'fog_desert',
      unlockTier: 1,
      icon: 'tetra',
      labelFr: (n) => `Éliminer ${fmtFr(n)} Tétraèdres`,
      labelEn: (n) => `Defeat ${fmtEn(n)} Tetrahedra`,
      shortFr: 'Tétraèdres',
      shortEn: 'Tetrahedra',
    },
    {
      key: 'torus',
      arenaId: 'abyss',
      unlockTier: 2,
      icon: 'torus',
      labelFr: (n) => `Éliminer ${fmtFr(n)} Tores`,
      labelEn: (n) => `Defeat ${fmtEn(n)} Toruses`,
      shortFr: 'Tores',
      shortEn: 'Toruses',
    },
    {
      key: 'octa',
      arenaId: 'colossal_island',
      unlockTier: 3,
      icon: 'octa',
      labelFr: (n) => `Éliminer ${fmtFr(n)} Octaèdres`,
      labelEn: (n) => `Defeat ${fmtEn(n)} Octahedra`,
      shortFr: 'Octaèdres',
      shortEn: 'Octahedra',
    },
    {
      key: 'pylon',
      arenaId: 'columns_zone',
      unlockTier: 4,
      icon: 'pylon',
      labelFr: (n) => `Éliminer ${fmtFr(n)} Pylônes`,
      labelEn: (n) => `Defeat ${fmtEn(n)} Pylons`,
      shortFr: 'Pylônes',
      shortEn: 'Pylons',
    },
    {
      key: 'guardians',
      arenaId: 'hourglass_sanctum',
      unlockTier: 5,
      isGuardian: true,
      icon: 'hourglass',
      labelFr: (n) => `Éliminer ${fmtFr(n)} Gardiens du Temps (÷100)`,
      labelEn: (n) => `Defeat ${fmtEn(n)} Time Guardians (÷100)`,
      shortFr: 'Gardiens',
      shortEn: 'Guardians',
    },
  ];

  const unlockedFactions = allFactions.filter((f) => f.unlockTier <= completedNeeded);

  // Collect arenas already targeted by existing kill objectives on this tier so we NEVER exceed 3 distinct factions
  const existingKillArenas = new Set<SpawnArenaId>();
  let customCumKillBudget = 0;
  for (const obj of tierDef.objectives) {
    if (obj.kind === 'cumulative_arena_kills') {
      if (obj.arenaId) existingKillArenas.add(obj.arenaId);
      customCumKillBudget += obj.target;
    } else if (obj.kind === 'single_run_kills_arena') {
      if (obj.arenaId) existingKillArenas.add(obj.arenaId);
    } else if (obj.kind === 'cumulative_kind_kills') {
      if (obj.enemyKind) existingKillArenas.add(enemyKindHomeArena(obj.enemyKind));
      customCumKillBudget += obj.target;
    } else if (obj.kind === 'choice_or' && obj.options) {
      let maxCumOpt = 0;
      for (const opt of obj.options) {
        if (opt.kind === 'cumulative_arena_kills') {
          if (opt.arenaId) existingKillArenas.add(opt.arenaId);
          maxCumOpt = Math.max(maxCumOpt, opt.target);
        } else if (opt.kind === 'single_run_kills_arena') {
          if (opt.arenaId) existingKillArenas.add(opt.arenaId);
        } else if (opt.kind === 'cumulative_kind_kills') {
          if (opt.enemyKind) existingKillArenas.add(enemyKindHomeArena(opt.enemyKind));
          maxCumOpt = Math.max(maxCumOpt, opt.target);
        }
      }
      customCumKillBudget += maxCumOpt;
    }
  }

  // Pick at most 3 distinct unlocked factions for this tier (prioritizing arenas already in the tier, then rotating deterministically)
  const selectedFactions: typeof allFactions = [];
  const selectedArenaSet = new Set<SpawnArenaId>();
  for (const arenaId of existingKillArenas) {
    if (selectedFactions.length >= 3) break;
    const f = unlockedFactions.find((u) => u.arenaId === arenaId);
    if (f && !selectedArenaSet.has(f.arenaId)) {
      selectedFactions.push(f);
      selectedArenaSet.add(f.arenaId);
    }
  }
  const desiredCount = Math.min(3, unlockedFactions.length);
  const rotOffset = (tierDef.tier - 1) % Math.max(1, unlockedFactions.length);
  for (let i = 0; i < unlockedFactions.length && selectedFactions.length < desiredCount; i++) {
    const f = unlockedFactions[(rotOffset + i) % unlockedFactions.length];
    if (!selectedArenaSet.has(f.arenaId)) {
      selectedFactions.push(f);
      selectedArenaSet.add(f.arenaId);
    }
  }

  const remainingQuota = Math.max(300, Math.min(200_000, killDef.requiredKills) - customCumKillBudget);
  const rawPerFaction = remainingQuota / Math.max(1, selectedFactions.length);
  const snapStep = rawPerFaction >= 10_000 ? 100 : rawPerFaction >= 1_000 ? 50 : 10;
  const perFaction = Math.max(100, Math.floor(rawPerFaction / snapStep) * snapStep);

  for (const f of selectedFactions) {
    const target = f.isGuardian ? Math.max(1, Math.floor(perFaction / 100)) : perFaction;
    // A faction quota and an identical existing objective count the same eliminations.
    const duplicate = tierDef.objectives.findIndex(o => o.kind === 'cumulative_arena_kills'
      && o.arenaId === f.arenaId && o.target === target);
    if (duplicate >= 0) tierDef.objectives.splice(duplicate, 1);
    tierDef.objectives.push({
      id: `t${tierDef.tier}_f_${f.key}`,
      kind: 'cumulative_arena_kills',
      category: 'cumulative',
      target,
      icon: f.icon,
      arenaId: f.arenaId,
      labelFr: f.labelFr(target),
      labelEn: f.labelEn(target),
      shortFr: f.shortFr,
      shortEn: f.shortEn,
    });
  }
}

const OBJECTIVE_TIER_LOOKUP = new Map<string, number>();
for (const tierDef of MISSION_TIERS) {
  for (const obj of tierDef.objectives) {
    OBJECTIVE_TIER_LOOKUP.set(obj.id, tierDef.tier);
  }
}

export function optionProgressKey(objId: string, optId: string): string {
  return `${objId}::${optId}`;
}

function emptyArenaRecord(): Record<SpawnArenaId, number> {
  return {
    base: 0,
    fog_desert: 0,
    abyss: 0,
    colossal_island: 0,
    columns_zone: 0,
    hourglass_sanctum: 0,
  };
}

export function createDefaultMissionStore(): MissionProgressStore {
  return {
    completedTier: 0,
    claimedTiers: [],
    totalCareerKills: 0,
    claimedKillTiers: [],
    objectiveProgress: {},
    cumulativeArenaKills: emptyArenaRecord(),
    cumulativeKindKills: {},
    cumulativeBossesTotal: 0,
    cumulativeArenaBosses: emptyArenaRecord(),
    cumulativeStructuresBuilt: 0,
    cumulativeWeaponDamage: {},
    bestSingleRunWeaponDamage: {},
    cumulativeWeaponMechanics: {},
    bestSurviveTimeByWeapon: {},
    bestSingleRunKillsByArena: emptyArenaRecord(),
    bestSingleRunTimeByArena: emptyArenaRecord(),
    bestSingleRunBosses: 0,
    bestPeakKills60s: 0,
    fastestBossKillSec: null,
  };
}

function seedLegacyLeafProgress(
  kind: Exclude<MissionObjectiveKind, 'choice_or'>,
  target: number,
  arenaId: SpawnArenaId | undefined,
  enemyKind: EnemyKind | undefined,
  weaponId: WeaponId | undefined,
  legacy: MissionProgressStore
): number {
  switch (kind) {
    case 'single_run_kills_arena':
      return Math.min(target, arenaId ? legacy.bestSingleRunKillsByArena[arenaId] ?? 0 : 0);
    case 'single_run_time_arena':
      return Math.min(target, arenaId ? legacy.bestSingleRunTimeByArena[arenaId] ?? 0 : 0);
    case 'single_run_bosses':
      return Math.min(target, legacy.bestSingleRunBosses);
    case 'cumulative_arena_kills':
      return Math.min(target, arenaId ? legacy.cumulativeArenaKills[arenaId] ?? 0 : 0);
    case 'cumulative_kind_kills':
      return Math.min(target, enemyKind ? legacy.cumulativeKindKills[enemyKind] ?? 0 : 0);
    case 'cumulative_bosses':
      return Math.min(target, legacy.cumulativeBossesTotal);
    case 'cumulative_arena_bosses':
      return Math.min(target, arenaId ? legacy.cumulativeArenaBosses[arenaId] ?? 0 : 0);
    case 'timed_kills_60s':
      return Math.min(target, legacy.bestPeakKills60s);
    case 'timed_boss_before_sec':
      return legacy.fastestBossKillSec !== null && legacy.fastestBossKillSec <= target
        ? legacy.fastestBossKillSec
        : 0;
    case 'cumulative_structures':
      return Math.min(target, legacy.cumulativeStructuresBuilt);
    case 'weapon_damage':
      return Math.min(target, weaponId ? legacy.cumulativeWeaponDamage[weaponId] ?? 0 : 0);
    case 'single_run_weapon_damage':
      return Math.min(target, weaponId ? legacy.bestSingleRunWeaponDamage?.[weaponId] ?? 0 : 0);
    case 'weapon_mechanic_count':
      return Math.min(target, weaponId ? legacy.cumulativeWeaponMechanics[weaponId] ?? 0 : 0);
    case 'weapon_survive_time':
      return Math.min(target, weaponId ? legacy.bestSurviveTimeByWeapon[weaponId] ?? 0 : 0);
    case 'management_upgrades':
    case 'management_merits_equipped':
      return 0;
  }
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
      hourglass_sanctum: Math.max(0, Math.floor(Number(src?.hourglass_sanctum) || 0)),
    });
    const cleanKinds: Partial<Record<EnemyKind, number>> = {};
    if (p.cumulativeKindKills && typeof p.cumulativeKindKills === 'object') {
      for (const [k, v] of Object.entries(p.cumulativeKindKills)) {
        const n = Math.max(0, Math.floor(Number(v) || 0));
        if (n > 0) cleanKinds[k as EnemyKind] = n;
      }
    }
    const cleanWeaponRec = (src: Partial<Record<WeaponId, number>> | undefined) => {
      const out: Partial<Record<WeaponId, number>> = {};
      if (src && typeof src === 'object') {
        for (const [k, v] of Object.entries(src)) {
          const n = Math.max(0, Math.floor(Number(v) || 0));
          if (n > 0) out[k as WeaponId] = n;
        }
      }
      return out;
    };
    const claimedSet = new Set<number>();
    if (Array.isArray(p.claimedTiers)) {
      for (const n of p.claimedTiers) {
        const c = Math.floor(Number(n));
        if (c >= 1 && c <= MAX_MISSION_TIER) claimedSet.add(c);
      }
    }
    const claimedKillSet = new Set<number>();
    if (Array.isArray(p.claimedKillTiers)) {
      for (const n of p.claimedKillTiers) {
        const c = Math.floor(Number(n));
        if (c >= 1 && c <= MAX_KILL_TIER) claimedKillSet.add(c);
      }
    }
    const fastest =
      typeof p.fastestBossKillSec === 'number' && Number.isFinite(p.fastestBossKillSec) && p.fastestBossKillSec > 0
        ? p.fastestBossKillSec
        : null;

    const completedTier = Math.max(0, Math.min(MAX_MISSION_TIER, Math.floor(Number(p.completedTier) || 0)));
    const cleanObjProg: Record<string, number> = {};
    const hasExplicitObjProg =
      p.objectiveProgress !== undefined &&
      p.objectiveProgress !== null &&
      typeof p.objectiveProgress === 'object';

    if (hasExplicitObjProg) {
      for (const [k, v] of Object.entries(p.objectiveProgress!)) {
        const n = Number(v);
        if (Number.isFinite(n) && n > 0) cleanObjProg[k] = n;
      }
    }

    const arenaKills = mergeArena(p.cumulativeArenaKills);
    const sumArenaKills =
      arenaKills.base +
      arenaKills.fog_desert +
      arenaKills.abyss +
      arenaKills.colossal_island +
      arenaKills.columns_zone +
      arenaKills.hourglass_sanctum;
    const totalCareerKills = Math.max(
      sumArenaKills,
      Math.max(0, Math.floor(Number(p.totalCareerKills) || 0))
    );

    const store: MissionProgressStore = {
      completedTier,
      claimedTiers: Array.from(claimedSet).sort((a, b) => a - b),
      totalCareerKills,
      claimedKillTiers: Array.from(claimedKillSet).sort((a, b) => a - b),
      objectiveProgress: cleanObjProg,
      cumulativeArenaKills: arenaKills,
      cumulativeKindKills: cleanKinds,
      cumulativeBossesTotal: Math.max(0, Math.floor(Number(p.cumulativeBossesTotal) || 0)),
      cumulativeArenaBosses: mergeArena(p.cumulativeArenaBosses),
      cumulativeStructuresBuilt: Math.max(0, Math.floor(Number(p.cumulativeStructuresBuilt) || 0)),
      cumulativeWeaponDamage: cleanWeaponRec(p.cumulativeWeaponDamage),
      bestSingleRunWeaponDamage: cleanWeaponRec(p.bestSingleRunWeaponDamage),
      cumulativeWeaponMechanics: cleanWeaponRec(p.cumulativeWeaponMechanics),
      bestSurviveTimeByWeapon: cleanWeaponRec(p.bestSurviveTimeByWeapon),
      bestSingleRunKillsByArena: mergeArena(p.bestSingleRunKillsByArena),
      bestSingleRunTimeByArena: mergeArena(p.bestSingleRunTimeByArena),
      bestSingleRunBosses: Math.max(0, Math.floor(Number(p.bestSingleRunBosses) || 0)),
      bestPeakKills60s: Math.max(0, Math.floor(Number(p.bestPeakKills60s) || 0)),
      fastestBossKillSec: fastest,
    };

    // Migrate pre-sequential saves once by seeding the currently active tier from legacy counters
    if (!hasExplicitObjProg && completedTier < MAX_MISSION_TIER) {
      const activeDef = MISSION_TIERS[completedTier];
      if (activeDef) {
        for (const obj of activeDef.objectives) {
          if (obj.kind === 'choice_or' && obj.options) {
            for (const opt of obj.options) {
              const seeded = seedLegacyLeafProgress(
                opt.kind,
                opt.target,
                opt.arenaId,
                opt.enemyKind,
                opt.weaponId,
                store
              );
              if (seeded > 0) store.objectiveProgress[optionProgressKey(obj.id, opt.id)] = seeded;
            }
          } else if (obj.kind !== 'choice_or') {
            const seeded = seedLegacyLeafProgress(
              obj.kind,
              obj.target,
              obj.arenaId,
              obj.enemyKind,
              obj.weaponId,
              store
            );
            if (seeded > 0) store.objectiveProgress[obj.id] = seeded;
          }
        }
      }
    }

    return store;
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

const DEFAULT_UNLOCKED_VARIANT_SET = new Set<string>(DEFAULT_UNLOCKED_VARIANTS);
const DEFAULT_UNLOCKED_ULTIMATE_SET = new Set<string>(getDefaultUnlockedUltimates());

export function countWeaponTreeNodes(weaponTree: WeaponTreeStore): number {
  let total = 0;
  for (const v of weaponTree.unlockedVariants) {
    if (!DEFAULT_UNLOCKED_VARIANT_SET.has(v)) total += 1;
  }
  for (const u of weaponTree.unlockedUltimates) {
    if (!DEFAULT_UNLOCKED_ULTIMATE_SET.has(u)) total += 1;
  }
  for (const r of Object.values(weaponTree.weaponRanks)) {
    if (typeof r === 'number' && r > 0) total += r;
  }
  return total;
}

export function formatClockTarget(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

interface LeafEval {
  current: number;
  displayCurrent: string;
  displayTarget: string;
  pct: number;
  completed: boolean;
}

function evaluateLeaf(
  progressKey: string,
  kind: Exclude<MissionObjectiveKind, 'choice_or'>,
  target: number,
  store: MissionProgressStore,
  meritStore: MeritStore,
  weaponTree: WeaponTreeStore,
  forceCompleted: boolean,
  locale: 'fr-FR' | 'en-US' = 'fr-FR',
  arenaId?: SpawnArenaId
): LeafEval {
  if (forceCompleted) {
    if (kind === 'single_run_time_arena' || kind === 'weapon_survive_time') {
      return {
        current: target,
        displayCurrent: formatClockTarget(target),
        displayTarget: formatClockTarget(target),
        pct: 100,
        completed: true,
      };
    }
    if (kind === 'timed_boss_before_sec') {
      const recorded = store.objectiveProgress[progressKey];
      return {
        current: target,
        displayCurrent: recorded && recorded > 0 ? formatClockTarget(recorded) : formatClockTarget(target),
        displayTarget: `≤ ${formatClockTarget(target)}`,
        pct: 100,
        completed: true,
      };
    }
    const fmt = target.toLocaleString(locale);
    return {
      current: target,
      displayCurrent: fmt,
      displayTarget: fmt,
      pct: 100,
      completed: true,
    };
  }

  let current = 0;
  let completed = false;
  let displayCurrent = '0';
  let displayTarget = target.toLocaleString(locale);

  switch (kind) {
    case 'management_upgrades': {
      current = countWeaponTreeNodes(weaponTree);
      completed = current >= target;
      displayCurrent = current.toLocaleString(locale);
      break;
    }
    case 'management_merits_equipped': {
      current = countSocketedMerits(meritStore);
      completed = current >= target;
      displayCurrent = current.toLocaleString(locale);
      break;
    }
    case 'single_run_time_arena':
    case 'weapon_survive_time': {
      current = Math.max(0, Math.floor(store.objectiveProgress[progressKey] ?? 0));
      completed = current >= target;
      displayCurrent = formatClockTarget(current);
      displayTarget = formatClockTarget(target);
      break;
    }
    case 'timed_boss_before_sec': {
      const fastest = store.objectiveProgress[progressKey] ?? 0;
      completed = fastest > 0 && fastest <= target;
      current = completed ? target : 0;
      displayCurrent = fastest > 0 ? formatClockTarget(fastest) : '—';
      displayTarget = `≤ ${formatClockTarget(target)}`;
      break;
    }
    default: {
      const savedObj = Math.max(0, Math.floor(store.objectiveProgress[progressKey] ?? 0));
      const arenaCum =
        kind === 'cumulative_arena_kills' && arenaId && isFactionTierObjective(progressKey)
          ? Math.max(0, Math.floor(store.cumulativeArenaKills?.[arenaId] ?? 0))
          : 0;
      current = Math.max(savedObj, arenaCum);
      completed = current >= target;
      displayCurrent = Math.min(current, target).toLocaleString(locale);
      break;
    }
  }

  const pct = completed
    ? 100
    : target > 0
      ? Math.max(0, Math.min(99, Math.round((current / target) * 100)))
      : 0;

  return {
    current: completed ? target : current,
    displayCurrent,
    displayTarget,
    pct,
    completed,
  };
}

export function evaluateObjective(
  obj: MissionObjectiveDef,
  store: MissionProgressStore,
  meritStore: MeritStore,
  weaponTree: WeaponTreeStore,
  tierOverride?: number,
  locale: 'fr-FR' | 'en-US' = 'fr-FR'
): EvaluatedMissionObjective {
  const tierNum = tierOverride ?? OBJECTIVE_TIER_LOOKUP.get(obj.id);
  const tierAlreadyDone = tierNum !== undefined && store.completedTier >= tierNum;

  if (obj.kind === 'choice_or' && obj.options && obj.options.length > 0) {
    const rawOpts: EvaluatedMissionChoiceOption[] = obj.options.map((opt) => {
      const key = optionProgressKey(obj.id, opt.id);
      const ev = evaluateLeaf(key, opt.kind, opt.target, store, meritStore, weaponTree, false, locale, opt.arenaId);
      return {
        id: opt.id,
        icon: opt.icon,
        weaponId: opt.weaponId,
        shortFr: opt.shortFr,
        shortEn: opt.shortEn,
        current: ev.current,
        target: opt.target,
        displayCurrent: ev.displayCurrent,
        displayTarget: ev.displayTarget,
        pct: ev.pct,
        completed: ev.completed,
      };
    });

    const anyOptDone = rawOpts.some((o) => o.completed);
    const completed = tierAlreadyDone || anyOptDone;

    // If tier was granted/completed without explicit progress on an option, mark first option complete
    const optionProgress: EvaluatedMissionChoiceOption[] =
      tierAlreadyDone && !anyOptDone
        ? rawOpts.map((o, idx) =>
            idx === 0
              ? {
                  ...o,
                  current: o.target,
                  displayCurrent: o.displayTarget,
                  pct: 100,
                  completed: true,
                }
              : o
          )
        : rawOpts;

    const leader =
      optionProgress.find((o) => o.completed) ??
      optionProgress.reduce((best, cur) => (cur.pct > best.pct ? cur : best), optionProgress[0]);

    return {
      ...obj,
      current: leader.current,
      target: leader.target,
      displayCurrent: leader.displayCurrent,
      displayTarget: leader.displayTarget,
      pct: completed ? 100 : leader.pct,
      completed,
      optionProgress,
    };
  }

  const leafKind = obj.kind as Exclude<MissionObjectiveKind, 'choice_or'>;
  const ev = evaluateLeaf(obj.id, leafKind, obj.target, store, meritStore, weaponTree, tierAlreadyDone, locale, obj.arenaId);
  return {
    ...obj,
    ...ev,
  };
}

export function getTierUnlocks(tier: number): TierUnlockSummary {
  const arenas = SPAWN_ARENAS.filter(
    (a) => a.unlockLevel > 1 && getUnlockTierForLevel(a.unlockLevel) === tier
  ).map((a) => a.id);
  const starters = (Object.keys(STARTER_UNLOCK_LEVELS) as WeaponId[]).filter(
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

interface RunBudget {
  runArena: SpawnArenaId;
  runTimeSec: number;
  runPeakKills60s: number;
  runFastestBossSec: number | null;
  remArenaKills: Record<SpawnArenaId, number>;
  remKindKills: Record<string, number>;
  remBossesTotal: number;
  remArenaBosses: Record<SpawnArenaId, number>;
  remStructures: number;
  remWeaponDamage: Record<string, number>;
  runWeaponDamage: Record<string, number>;
  remWeaponMechanics: Record<string, number>;
  runWeaponTimeSec: Record<string, number>;
}

interface TierConsumption {
  arenaKills: Partial<Record<SpawnArenaId, number>>;
  kindKills: Record<string, number>;
  arenaBosses: Partial<Record<SpawnArenaId, number>>;
  bossesTotal: number;
  structures: number;
  weaponDamage: Record<string, number>;
  weaponMechanics: Record<string, number>;
}

function createEmptyConsumption(): TierConsumption {
  return {
    arenaKills: {},
    kindKills: {},
    arenaBosses: {},
    bossesTotal: 0,
    structures: 0,
    weaponDamage: {},
    weaponMechanics: {},
  };
}

function mergeMaxConsumption(dst: TierConsumption, src: TierConsumption): void {
  for (const [a, v] of Object.entries(src.arenaKills)) {
    const id = a as SpawnArenaId;
    dst.arenaKills[id] = Math.max(dst.arenaKills[id] ?? 0, v ?? 0);
  }
  for (const [k, v] of Object.entries(src.kindKills)) {
    dst.kindKills[k] = Math.max(dst.kindKills[k] ?? 0, v ?? 0);
  }
  for (const [a, v] of Object.entries(src.arenaBosses)) {
    const id = a as SpawnArenaId;
    dst.arenaBosses[id] = Math.max(dst.arenaBosses[id] ?? 0, v ?? 0);
  }
  for (const [w, v] of Object.entries(src.weaponDamage)) {
    dst.weaponDamage[w] = Math.max(dst.weaponDamage[w] ?? 0, v ?? 0);
  }
  for (const [w, v] of Object.entries(src.weaponMechanics)) {
    dst.weaponMechanics[w] = Math.max(dst.weaponMechanics[w] ?? 0, v ?? 0);
  }
  dst.bossesTotal = Math.max(dst.bossesTotal, src.bossesTotal);
  dst.structures = Math.max(dst.structures, src.structures);
}

function applyLeafBudget(
  progressKey: string,
  kind: Exclude<MissionObjectiveKind, 'choice_or'>,
  target: number,
  arenaId: SpawnArenaId | undefined,
  enemyKind: EnemyKind | undefined,
  weaponId: WeaponId | undefined,
  objProg: Record<string, number>,
  budget: RunBudget,
  meritStore: MeritStore,
  weaponTree: WeaponTreeStore,
  cumArenaKillsAfter?: Record<SpawnArenaId, number>
): { completed: boolean; consumed: TierConsumption } {
  const consumed = createEmptyConsumption();

  switch (kind) {
    case 'management_upgrades':
      return { completed: countWeaponTreeNodes(weaponTree) >= target, consumed };
    case 'management_merits_equipped':
      return { completed: countSocketedMerits(meritStore) >= target, consumed };

    case 'cumulative_arena_kills': {
      if (isFactionTierObjective(progressKey) && arenaId) {
        const cumAfter = Math.max(0, Math.floor(cumArenaKillsAfter?.[arenaId] ?? 0));
        const prevSaved = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
        const next = Math.max(prevSaved, cumAfter);
        if (next > 0) objProg[progressKey] = Math.min(next, target);
        return { completed: next >= target, consumed };
      }
      const have = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
      if (have >= target) return { completed: true, consumed };
      const avail = arenaId ? budget.remArenaKills[arenaId] ?? 0 : 0;
      const take = Math.min(target - have, avail);
      const next = have + take;
      if (next > 0) objProg[progressKey] = next;
      if (arenaId && take > 0) consumed.arenaKills[arenaId] = take;
      return { completed: next >= target, consumed };
    }

    case 'cumulative_kind_kills': {
      const have = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
      if (have >= target) return { completed: true, consumed };
      const avail = enemyKind ? budget.remKindKills[enemyKind] ?? 0 : 0;
      const take = Math.min(target - have, avail);
      const next = have + take;
      if (next > 0) objProg[progressKey] = next;
      if (enemyKind && take > 0) consumed.kindKills[enemyKind] = take;
      return { completed: next >= target, consumed };
    }

    case 'cumulative_arena_bosses': {
      const have = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
      if (have >= target) return { completed: true, consumed };
      const avail = arenaId ? budget.remArenaBosses[arenaId] ?? 0 : 0;
      const take = Math.min(target - have, avail);
      const next = have + take;
      if (next > 0) objProg[progressKey] = next;
      if (arenaId && take > 0) {
        consumed.arenaBosses[arenaId] = take;
        consumed.bossesTotal = Math.max(consumed.bossesTotal, take);
      }
      return { completed: next >= target, consumed };
    }

    case 'cumulative_bosses': {
      const have = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
      if (have >= target) return { completed: true, consumed };
      const avail = budget.remBossesTotal;
      const take = Math.min(target - have, avail);
      const next = have + take;
      if (next > 0) objProg[progressKey] = next;
      if (take > 0) {
        consumed.bossesTotal = take;
        consumed.arenaBosses[budget.runArena] = Math.max(
          consumed.arenaBosses[budget.runArena] ?? 0,
          take
        );
      }
      return { completed: next >= target, consumed };
    }

    case 'cumulative_structures': {
      const have = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
      if (have >= target) return { completed: true, consumed };
      const take = Math.min(target - have, budget.remStructures);
      const next = have + take;
      if (next > 0) objProg[progressKey] = next;
      if (take > 0) consumed.structures = take;
      return { completed: next >= target, consumed };
    }

    case 'weapon_damage': {
      const have = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
      if (have >= target) return { completed: true, consumed };
      const avail = weaponId ? budget.remWeaponDamage[weaponId] ?? 0 : 0;
      const take = Math.min(target - have, avail);
      const next = have + take;
      if (next > 0) objProg[progressKey] = next;
      if (weaponId && take > 0) consumed.weaponDamage[weaponId] = take;
      return { completed: next >= target, consumed };
    }

    case 'single_run_weapon_damage': {
      const prev = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
      if (prev >= target) return { completed: true, consumed };
      const runDmg = weaponId ? Math.floor(budget.runWeaponDamage[weaponId] ?? 0) : 0;
      const next = Math.max(prev, Math.min(target, runDmg));
      if (next > 0) objProg[progressKey] = next;
      return { completed: runDmg >= target, consumed };
    }

    case 'weapon_mechanic_count': {
      const have = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
      if (have >= target) return { completed: true, consumed };
      const avail = weaponId ? budget.remWeaponMechanics[weaponId] ?? 0 : 0;
      const take = Math.min(target - have, avail);
      const next = have + take;
      if (next > 0) objProg[progressKey] = next;
      if (weaponId && take > 0) consumed.weaponMechanics[weaponId] = take;
      return { completed: next >= target, consumed };
    }

    case 'weapon_survive_time': {
      const prev = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
      if (prev >= target) return { completed: true, consumed };
      const heldSec = weaponId ? Math.floor(budget.runWeaponTimeSec[weaponId] ?? 0) : 0;
      if (heldSec > prev) {
        objProg[progressKey] = heldSec;
      }
      return { completed: (objProg[progressKey] ?? 0) >= target, consumed };
    }

    case 'single_run_kills_arena': {
      const prev = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
      if (prev >= target) return { completed: true, consumed };
      const avail = arenaId ? budget.remArenaKills[arenaId] ?? 0 : 0;
      const next = Math.max(prev, Math.min(target, avail));
      if (next > 0) objProg[progressKey] = next;
      if (arenaId && avail >= target) {
        consumed.arenaKills[arenaId] = target;
        return { completed: true, consumed };
      }
      return { completed: false, consumed };
    }

    case 'single_run_bosses': {
      const prev = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
      if (prev >= target) return { completed: true, consumed };
      const avail = budget.remBossesTotal;
      const next = Math.max(prev, Math.min(target, avail));
      if (next > 0) objProg[progressKey] = next;
      if (avail >= target) {
        consumed.bossesTotal = target;
        consumed.arenaBosses[budget.runArena] = Math.max(
          consumed.arenaBosses[budget.runArena] ?? 0,
          target
        );
        return { completed: true, consumed };
      }
      return { completed: false, consumed };
    }

    case 'single_run_time_arena': {
      const prev = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
      if (prev >= target) return { completed: true, consumed };
      if (arenaId === budget.runArena && budget.runTimeSec > prev) {
        objProg[progressKey] = budget.runTimeSec;
      }
      return { completed: (objProg[progressKey] ?? 0) >= target, consumed };
    }

    case 'timed_kills_60s': {
      const prev = Math.max(0, Math.floor(objProg[progressKey] ?? 0));
      if (prev >= target) return { completed: true, consumed };
      if (budget.runPeakKills60s > prev) {
        objProg[progressKey] = budget.runPeakKills60s;
      }
      return { completed: (objProg[progressKey] ?? 0) >= target, consumed };
    }

    case 'timed_boss_before_sec': {
      const prev = objProg[progressKey] ?? 0;
      if (prev > 0 && prev <= target) return { completed: true, consumed };
      if (budget.runFastestBossSec !== null && budget.runFastestBossSec > 0) {
        const best = prev > 0 ? Math.min(prev, budget.runFastestBossSec) : budget.runFastestBossSec;
        objProg[progressKey] = best;
      }
      const cur = objProg[progressKey] ?? 0;
      return { completed: cur > 0 && cur <= target, consumed };
    }
  }
}

function deductTierConsumption(budget: RunBudget, used: TierConsumption): void {
  for (const [a, v] of Object.entries(used.arenaKills)) {
    const id = a as SpawnArenaId;
    budget.remArenaKills[id] = Math.max(0, (budget.remArenaKills[id] ?? 0) - (v ?? 0));
  }
  for (const [k, v] of Object.entries(used.kindKills)) {
    budget.remKindKills[k] = Math.max(0, (budget.remKindKills[k] ?? 0) - (v ?? 0));
  }
  for (const [a, v] of Object.entries(used.arenaBosses)) {
    const id = a as SpawnArenaId;
    budget.remArenaBosses[id] = Math.max(0, (budget.remArenaBosses[id] ?? 0) - (v ?? 0));
  }
  for (const [w, v] of Object.entries(used.weaponDamage)) {
    budget.remWeaponDamage[w] = Math.max(0, (budget.remWeaponDamage[w] ?? 0) - (v ?? 0));
  }
  for (const [w, v] of Object.entries(used.weaponMechanics)) {
    budget.remWeaponMechanics[w] = Math.max(0, (budget.remWeaponMechanics[w] ?? 0) - (v ?? 0));
  }
  budget.remBossesTotal = Math.max(0, budget.remBossesTotal - used.bossesTotal);
  budget.remStructures = Math.max(0, budget.remStructures - used.structures);
}

/**
 * Pure sequential mission progression engine with exact surplus carryover across consecutive tiers.
 * Exported with an optional `tiers` list for deterministic unit testing of carryover & choice_or rules.
 */
export function applyMissionRunBudget(
  prevStore: MissionProgressStore,
  telemetry: RunMissionTelemetry,
  meritStore: MeritStore,
  weaponTree: WeaponTreeStore,
  tiers: MissionTierDef[] = MISSION_TIERS
): { nextStore: MissionProgressStore; newlyCompletedTiers: number[] } {
  const arena = telemetry.arenaId;
  const runKills = Math.max(0, Math.floor(telemetry.kills));
  const runBosses = Math.max(0, Math.floor(telemetry.bossesDefeated));
  const runStructures = Math.max(0, Math.floor(telemetry.structuresPlaced));
  const runTimeSec = Math.max(0, Math.floor(telemetry.elapsedSec));
  const runPeak60 = Math.max(0, Math.floor(telemetry.peakKills60s));

  const nextKindKills: Partial<Record<EnemyKind, number>> = { ...prevStore.cumulativeKindKills };
  const remKindKills: Record<string, number> = {};
  for (const [k, v] of Object.entries(telemetry.killsByKind)) {
    const n = Math.max(0, Math.floor(Number(v) || 0));
    if (n > 0) {
      nextKindKills[k as EnemyKind] = (nextKindKills[k as EnemyKind] ?? 0) + n;
      remKindKills[k] = n;
    }
  }

  const nextWeaponDamage: Partial<Record<WeaponId, number>> = { ...prevStore.cumulativeWeaponDamage };
  const nextBestSingleRunWeaponDamage: Partial<Record<WeaponId, number>> = {
    ...(prevStore.bestSingleRunWeaponDamage ?? {}),
  };
  const remWeaponDamage: Record<string, number> = {};
  const runWeaponDamage: Record<string, number> = {};
  if (telemetry.damageByWeapon) {
    for (const [w, v] of Object.entries(telemetry.damageByWeapon)) {
      const n = Math.max(0, Math.floor(Number(v) || 0));
      if (n > 0) {
        nextWeaponDamage[w as WeaponId] = (nextWeaponDamage[w as WeaponId] ?? 0) + n;
        nextBestSingleRunWeaponDamage[w as WeaponId] = Math.max(
          nextBestSingleRunWeaponDamage[w as WeaponId] ?? 0,
          n
        );
        remWeaponDamage[w] = n;
        runWeaponDamage[w] = n;
      }
    }
  }

  const nextWeaponMechanics: Partial<Record<WeaponId, number>> = { ...prevStore.cumulativeWeaponMechanics };
  const remWeaponMechanics: Record<string, number> = {};
  if (telemetry.mechanicsByWeapon) {
    for (const [w, v] of Object.entries(telemetry.mechanicsByWeapon)) {
      const n = Math.max(0, Math.floor(Number(v) || 0));
      if (n > 0) {
        nextWeaponMechanics[w as WeaponId] = (nextWeaponMechanics[w as WeaponId] ?? 0) + n;
        remWeaponMechanics[w] = n;
      }
    }
  }

  const nextBestWeaponSurv: Partial<Record<WeaponId, number>> = { ...prevStore.bestSurviveTimeByWeapon };
  const runWeaponTimeSec: Record<string, number> = {};
  if (telemetry.timeHeldByWeapon) {
    for (const [w, v] of Object.entries(telemetry.timeHeldByWeapon)) {
      const n = Math.max(0, Math.floor(Number(v) || 0));
      if (n > 0) {
        runWeaponTimeSec[w] = n;
        nextBestWeaponSurv[w as WeaponId] = Math.max(nextBestWeaponSurv[w as WeaponId] ?? 0, n);
      }
    }
  }

  const budget: RunBudget = {
    runArena: arena,
    runTimeSec,
    runPeakKills60s: runPeak60,
    runFastestBossSec: telemetry.fastestBossKillSec,
    remArenaKills: {
      ...emptyArenaRecord(),
      [arena]: runKills,
    },
    remKindKills,
    remBossesTotal: runBosses,
    remArenaBosses: {
      ...emptyArenaRecord(),
      [arena]: runBosses,
    },
    remStructures: runStructures,
    remWeaponDamage,
    runWeaponDamage,
    remWeaponMechanics,
    runWeaponTimeSec,
  };

  const cumArenaKillsAfter: Record<SpawnArenaId, number> = {
    ...prevStore.cumulativeArenaKills,
    [arena]: (prevStore.cumulativeArenaKills[arena] ?? 0) + runKills,
  };

  const objProg: Record<string, number> = { ...prevStore.objectiveProgress };
  let completedTier = prevStore.completedTier;
  const newlyCompletedTiers: number[] = [];

  while (completedTier < tiers.length) {
    const tierDef = tiers[completedTier];
    if (!tierDef) break;

    const tierUsed = createEmptyConsumption();
    let allDone = true;

    for (const obj of tierDef.objectives) {
      if (obj.kind === 'choice_or' && obj.options && obj.options.length > 0) {
        // Check if already satisfied before this run
        const alreadyDone = obj.options.some((opt) => {
          const key = optionProgressKey(obj.id, opt.id);
          return evaluateLeaf(key, opt.kind, opt.target, { ...prevStore, objectiveProgress: objProg }, meritStore, weaponTree, false, 'fr-FR', opt.arenaId).completed;
        });
        if (alreadyDone) continue;

        let winningConsumed: TierConsumption | null = null;
        const fallbackConsumed = createEmptyConsumption();
        let choiceDone = false;

        for (const opt of obj.options) {
          const key = optionProgressKey(obj.id, opt.id);
          const res = applyLeafBudget(
            key,
            opt.kind,
            opt.target,
            opt.arenaId,
            opt.enemyKind,
            opt.weaponId,
            objProg,
            budget,
            meritStore,
            weaponTree,
            cumArenaKillsAfter
          );
          if (res.completed && !choiceDone) {
            choiceDone = true;
            winningConsumed = res.consumed;
          } else {
            mergeMaxConsumption(fallbackConsumed, res.consumed);
          }
        }

        if (choiceDone && winningConsumed) {
          mergeMaxConsumption(tierUsed, winningConsumed);
        } else {
          mergeMaxConsumption(tierUsed, fallbackConsumed);
          allDone = false;
        }
      } else if (obj.kind !== 'choice_or') {
        const res = applyLeafBudget(
          obj.id,
          obj.kind,
          obj.target,
          obj.arenaId,
          obj.enemyKind,
          obj.weaponId,
          objProg,
          budget,
          meritStore,
          weaponTree,
          cumArenaKillsAfter
        );
        mergeMaxConsumption(tierUsed, res.consumed);
        if (!res.completed) allDone = false;
      }
    }

    // Deduct what this tier consumed from the run budget before checking rollover into the next tier
    deductTierConsumption(budget, tierUsed);

    if (!allDone) {
      break;
    }

    completedTier++;
    newlyCompletedTiers.push(tierDef.tier);
  }

  const guardianKillsInRun =
    (telemetry.killsByKind.chrono_warden ?? 0) +
    (telemetry.killsByKind.chrono_sniper ?? 0) +
    (telemetry.killsByKind.chrono_lancer ?? 0) +
    (telemetry.killsByKind.chrono_phantom ?? 0) +
    (telemetry.killsByKind.chrono_dialist ?? 0) +
    (telemetry.killsByKind.chrono_echo ?? 0) +
    (telemetry.killsByKind.chrono_summoner ?? 0);
  const careerKillDelta =
    runKills +
    runBosses * BOSS_CAREER_KILL_BONUS +
    guardianKillsInRun * ELITE_GUARDIAN_CAREER_KILL_BONUS;

  const nextStore: MissionProgressStore = {
    ...prevStore,
    completedTier,
    totalCareerKills: Math.max(0, (prevStore.totalCareerKills ?? 0) + careerKillDelta),
    objectiveProgress: objProg,
    cumulativeArenaKills: {
      ...prevStore.cumulativeArenaKills,
      [arena]: (prevStore.cumulativeArenaKills[arena] ?? 0) + runKills,
    },
    cumulativeKindKills: nextKindKills,
    cumulativeBossesTotal: prevStore.cumulativeBossesTotal + runBosses,
    cumulativeArenaBosses: {
      ...prevStore.cumulativeArenaBosses,
      [arena]: (prevStore.cumulativeArenaBosses[arena] ?? 0) + runBosses,
    },
    cumulativeStructuresBuilt: prevStore.cumulativeStructuresBuilt + runStructures,
    cumulativeWeaponDamage: nextWeaponDamage,
    bestSingleRunWeaponDamage: nextBestSingleRunWeaponDamage,
    cumulativeWeaponMechanics: nextWeaponMechanics,
    bestSurviveTimeByWeapon: nextBestWeaponSurv,
    bestSingleRunKillsByArena: {
      ...prevStore.bestSingleRunKillsByArena,
      [arena]: Math.max(prevStore.bestSingleRunKillsByArena[arena] ?? 0, runKills),
    },
    bestSingleRunTimeByArena: {
      ...prevStore.bestSingleRunTimeByArena,
      [arena]: Math.max(prevStore.bestSingleRunTimeByArena[arena] ?? 0, runTimeSec),
    },
    bestSingleRunBosses: Math.max(prevStore.bestSingleRunBosses, runBosses),
    bestPeakKills60s: Math.max(prevStore.bestPeakKills60s, runPeak60),
    fastestBossKillSec:
      telemetry.fastestBossKillSec === null
        ? prevStore.fastestBossKillSec
        : prevStore.fastestBossKillSec === null
          ? telemetry.fastestBossKillSec
          : Math.min(prevStore.fastestBossKillSec, telemetry.fastestBossKillSec),
  };

  return { nextStore, newlyCompletedTiers };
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
      (obj) =>
        evaluateObjective(obj, { ...store, completedTier }, meritStore, weaponTree, nextDef.tier).completed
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

export function getMissionTierKillEquivProgress(
  store: MissionProgressStore,
  meritStore: MeritStore,
  weaponTree: WeaponTreeStore,
  tierNum?: number
): { tier: number; current: number; target: number; pct: number; isMax: boolean } {
  const isMax = store.completedTier >= MAX_MISSION_TIER;
  const resolvedTier = Math.max(
    1,
    Math.min(MAX_MISSION_TIER, tierNum ?? (isMax ? MAX_MISSION_TIER : store.completedTier + 1))
  );
  const def = MISSION_TIERS[resolvedTier - 1];
  if (!def) {
    return { tier: resolvedTier, current: 0, target: 1, pct: isMax ? 100 : 0, isMax };
  }
  const factionObjs = def.objectives.filter((o) => isFactionTierObjective(o.id));
  const evalAll = def.objectives.map((o) =>
    evaluateObjective(o, store, meritStore, weaponTree, resolvedTier)
  );
  const overallPct =
    evalAll.length > 0
      ? Math.round(evalAll.reduce((acc, o) => acc + o.pct, 0) / evalAll.length)
      : isMax
        ? 100
        : 0;

  let current = 0;
  let target = 0;
  for (const o of factionObjs) {
    const ev = evaluateObjective(o, store, meritStore, weaponTree, resolvedTier);
    // Weight Guardians by 100 so displayed kill-equivalent totals reflect the full tier scale
    const mult = o.id.endsWith('_guardians') ? 100 : 1;
    current += Math.min(ev.current, ev.target) * mult;
    target += ev.target * mult;
  }
  if (target <= 0) {
    const fallbackTarget = KILL_PROGRESSION_TIERS[resolvedTier - 1]?.requiredKills ?? 5_000;
    target = fallbackTarget;
    current = Math.round((overallPct / 100) * fallbackTarget);
  }
  return {
    tier: resolvedTier,
    current: Math.min(current, target),
    target,
    pct: isMax && resolvedTier === MAX_MISSION_TIER ? 100 : overallPct,
    isMax,
  };
}

export function recordRunMissions(
  prevStore: MissionProgressStore,
  telemetry: RunMissionTelemetry,
  meritStore: MeritStore,
  weaponTree: WeaponTreeStore
): { nextStore: MissionProgressStore; outcome: RunMissionOutcome } {
  const oldTier = prevStore.completedTier;
  const oldCareerKills = Math.max(0, prevStore.totalCareerKills ?? 0);
  const oldKillTier = getKillTierForTotalKills(oldCareerKills);
  const prevActiveDef = oldTier < MAX_MISSION_TIER ? MISSION_TIERS[oldTier] : null;
  const showcaseTier = prevActiveDef ? prevActiveDef.tier : MAX_MISSION_TIER;
  const prevTierProg = getMissionTierKillEquivProgress(prevStore, meritStore, weaponTree, showcaseTier);
  const prevCompletedMap = new Map<string, boolean>();
  if (prevActiveDef) {
    for (const o of prevActiveDef.objectives) {
      prevCompletedMap.set(o.id, evaluateObjective(o, prevStore, meritStore, weaponTree, prevActiveDef.tier).completed);
    }
  }

  const { nextStore: computedStore, newlyCompletedTiers } = applyMissionRunBudget(
    prevStore,
    telemetry,
    meritStore,
    weaponTree,
    MISSION_TIERS
  );
  const nextStore = saveMissionStore(computedStore);
  const newTierProg = getMissionTierKillEquivProgress(nextStore, meritStore, weaponTree, showcaseTier);
  const newCareerKills = nextStore.totalCareerKills;
  const newKillTier = getKillTierForTotalKills(newCareerKills);
  const newlyReachedKillTiers: number[] = [];
  for (let kt = oldKillTier + 1; kt <= newKillTier; kt++) {
    newlyReachedKillTiers.push(kt);
  }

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
        const ev = evaluateObjective(o, nextStore, meritStore, weaponTree, activeDef.tier);
        const wasDone = prevCompletedMap.get(o.id) ?? false;
        return {
          id: o.id,
          kind: o.kind,
          icon: o.icon,
          weaponId: o.weaponId,
          labelFr: o.labelFr,
          labelEn: o.labelEn,
          shortFr: o.shortFr,
          shortEn: o.shortEn,
          current: ev.current,
          target: ev.target,
          displayCurrent: ev.displayCurrent,
          displayTarget: ev.displayTarget,
          completed: ev.completed,
          justCompleted: ev.completed && !wasDone,
          optionProgress: ev.optionProgress,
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
      showcaseTier,
      showcasePrevKills: prevTierProg.current,
      showcaseNextKills: newTierProg.current,
      showcaseTargetKills: newTierProg.target,
      oldTierPct: prevTierProg.pct,
      newTierPct: newTierProg.pct,
      activeTierKillEquivOld: prevTierProg.current,
      activeTierKillEquivNew: newTierProg.current,
      activeTierKillEquivTarget: newTierProg.target,
      oldCareerKills,
      newCareerKills,
      oldKillTier,
      newKillTier,
      newlyReachedKillTiers,
      runKillsByKind: { ...telemetry.killsByKind },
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

export function getClaimableKillTiers(store: MissionProgressStore): number[] {
  const reached = getKillTierForTotalKills(store.totalCareerKills ?? 0);
  const claimed = new Set(store.claimedKillTiers ?? []);
  const out: number[] = [];
  for (let t = 1; t <= Math.min(MAX_KILL_TIER, reached); t++) {
    if (!claimed.has(t)) out.push(t);
  }
  return out;
}

export function getMissionTierPolygonReward(tier: number): number {
  return MISSION_TIERS.find((m) => m.tier === tier)?.polygonReward ?? 500;
}

export function getKillTierPolygonReward(tier: number): number {
  return KILL_PROGRESSION_TIERS.find((k) => k.tier === tier)?.polygonReward ?? 1500;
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

export function claimKillTiers(
  store: MissionProgressStore,
  tiers: number[]
): { nextStore: MissionProgressStore; polygonsEarned: number; claimedNow: number[] } {
  const reached = getKillTierForTotalKills(store.totalCareerKills ?? 0);
  const claimed = new Set(store.claimedKillTiers ?? []);
  let polygonsEarned = 0;
  const claimedNow: number[] = [];
  for (const t of tiers) {
    if (t >= 1 && t <= reached && !claimed.has(t)) {
      claimed.add(t);
      claimedNow.push(t);
      polygonsEarned += getKillTierPolygonReward(t);
    }
  }
  if (claimedNow.length === 0) {
    return { nextStore: store, polygonsEarned: 0, claimedNow: [] };
  }
  const nextStore = saveMissionStore({
    ...store,
    claimedKillTiers: Array.from(claimed).sort((a, b) => a - b),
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
  const targetTier = Math.max(missionStore.completedTier, progStore.missionTier ?? 0);
  return {
    ...progStore,
    missionTier: targetTier,
  };
}
