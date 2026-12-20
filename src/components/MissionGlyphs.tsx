import { useState } from 'react';
import { GAME_VERSION } from '../game/version';
import type {
  EvaluatedMissionChoiceOption,
  MissionCategory,
  MissionIconKind,
  SpawnArenaId,
  WeaponId,
} from '../game/types';
import { WeaponIcon } from './MonolithIcons';
import { ArenaVectorIcon } from './icons/ArenaIcons';

const ICON_BASE = `${import.meta.env.BASE_URL}assets/icons/`;
const ICON_VER = `?v=${GAME_VERSION}`;

const MISSION_ICON_FILE: Record<MissionIconKind, string> = {
  cube: 'mission_cube.png',
  tetra: 'mission_tetrahedron.png',
  torus: 'mission_torus.png',
  octa: 'mission_octahedron.png',
  pylon: 'mission_pylon.png',
  artillery: 'mission_artillery.png',
  archer: 'mission_guided.png',
  boss: 'mission_boss.png',
  timer: 'mission_timer.png',
  structure: 'mission_structure.png',
  upgrade: 'mission_upgrade.png',
  merit: 'mission_merit.png',
  endurance: 'mission_endurance.png',
  multi: 'mission_world.png',
  kills: 'mission_crosshair.png',
  weapon: 'mission_weapon.png',
  kill_tier: 'kill_tier_medal.png',
};

const ICON_TO_ARENA: Partial<Record<MissionIconKind, SpawnArenaId>> = {
  cube: 'base',
  tetra: 'fog_desert',
  torus: 'abyss',
  octa: 'colossal_island',
  pylon: 'columns_zone',
};

export function getArenaMissionIcon(arenaId?: SpawnArenaId): MissionIconKind {
  switch (arenaId) {
    case 'base':
      return 'cube';
    case 'fog_desert':
      return 'tetra';
    case 'abyss':
      return 'torus';
    case 'colossal_island':
      return 'octa';
    case 'columns_zone':
      return 'pylon';
    default:
      return 'kills';
  }
}

export function getCategoryMissionIcon(category: MissionCategory): MissionIconKind {
  switch (category) {
    case 'single_run':
      return 'kills';
    case 'cumulative':
      return 'cube';
    case 'hybrid':
      return 'multi';
    case 'timed':
      return 'timer';
    case 'endurance':
      return 'endurance';
    case 'boss_hunt':
      return 'boss';
    case 'management':
      return 'upgrade';
    case 'weapon_mastery':
      return 'weapon';
  }
}

const ARENA_ICON_FILE: Record<SpawnArenaId, string> = {
  base: 'arena_cubes.png',
  fog_desert: 'arena_tetra.png',
  abyss: 'arena_torus.png',
  colossal_island: 'arena_octa.png',
  columns_zone: 'arena_pylon.png',
};

export function ArenaEmblemIcon({
  arenaId,
  size = 24,
  className = '',
}: {
  arenaId: SpawnArenaId;
  size?: number;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const file = ARENA_ICON_FILE[arenaId];
  if (!imgFailed && file) {
    return (
      <img
        src={`${ICON_BASE}${file}${ICON_VER}`}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        draggable={false}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`inline-block shrink-0 object-contain select-none pointer-events-none ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return <ArenaVectorIcon arenaId={arenaId} size={size} className={className} />;
}

interface MissionGlyphProps {
  kind: MissionIconKind;
  weaponId?: WeaponId;
  size?: number;
  className?: string;
}

/**
 * Unified colorful faceted geometric icons for arenas, weapons, and mission objectives.
 */
export function MissionGlyph({ kind, weaponId, size = 15, className = '' }: MissionGlyphProps) {
  const [imgFailed, setImgFailed] = useState(false);
  if (weaponId) {
    return <WeaponIcon id={weaponId} size={size} className={className} />;
  }
  const arenaId = ICON_TO_ARENA[kind];
  if (arenaId) {
    return <ArenaEmblemIcon arenaId={arenaId} size={size} className={className} />;
  }
  const file = MISSION_ICON_FILE[kind];
  if (!imgFailed && file) {
    return (
      <img
        src={`${ICON_BASE}${file}${ICON_VER}`}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`inline-block shrink-0 object-contain select-none pointer-events-none ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  const common = {
    width: size,
    height: size,
    viewBox: '0 0 20 20',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    'aria-hidden': true as const,
    className: `inline-block shrink-0 ${className}`,
  };

  switch (kind) {
    case 'cube':
      return (
        <svg {...common}>
          {/* Isometric 3D Cube */}
          <polygon points="10,2.2 17,6.1 10,10 3,6.1" fill="#93C5FD" stroke="#0E0E10" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="3,6.1 10,10 10,17.8 3,13.9" fill="#3B82F6" stroke="#0E0E10" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="17,6.1 10,10 10,17.8 17,13.9" fill="#1D4ED8" stroke="#0E0E10" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );

    case 'tetra':
      return (
        <svg {...common}>
          {/* Sharp Tetrahedron / Pyramid */}
          <polygon points="10,2.2 17.5,16.2 10,13.4" fill="#D97706" stroke="#0E0E10" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="10,2.2 2.5,16.2 10,13.4" fill="#FBBF24" stroke="#0E0E10" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="2.5,16.2 10,13.4 17.5,16.2 10,18.2" fill="#FEF08A" stroke="#0E0E10" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );

    case 'torus':
      return (
        <svg {...common}>
          {/* Annular Torus Ring */}
          <circle cx="10" cy="10" r="7.2" fill="#22D3EE" stroke="#0E0E10" strokeWidth="1.6" />
          <circle cx="10" cy="10" r="3.1" fill="#F7F7F5" stroke="#0E0E10" strokeWidth="1.5" />
          <path d="M5.6 7.4C6.7 5.5 8.8 4.7 11.2 5" stroke="#ECFEFF" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case 'octa':
      return (
        <svg {...common}>
          {/* Faceted Octahedron Crystal */}
          <polygon points="10,1.8 16.8,10 10,10" fill="#34D399" stroke="#0E0E10" strokeWidth="1.45" strokeLinejoin="round" />
          <polygon points="10,1.8 3.2,10 10,10" fill="#A7F3D0" stroke="#0E0E10" strokeWidth="1.45" strokeLinejoin="round" />
          <polygon points="10,18.2 16.8,10 10,10" fill="#059669" stroke="#0E0E10" strokeWidth="1.45" strokeLinejoin="round" />
          <polygon points="10,18.2 3.2,10 10,10" fill="#10B981" stroke="#0E0E10" strokeWidth="1.45" strokeLinejoin="round" />
        </svg>
      );

    case 'pylon':
      return (
        <svg {...common}>
          {/* Monolithic Pylon Obelisk */}
          <polygon points="10,1.8 14.4,5.4 13.4,17.8 6.6,17.8 5.6,5.4" fill="#EF4444" stroke="#0E0E10" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="10,1.8 14.4,5.4 13.4,17.8 10,17.8" fill="#B91C1C" stroke="#0E0E10" strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="8.8" y="6.8" width="2.4" height="7" fill="#FEF08A" stroke="#0E0E10" strokeWidth="1" />
        </svg>
      );

    case 'artillery':
      return (
        <svg {...common}>
          {/* Hollow Artillery Cube with Glowing Core */}
          <rect x="2.6" y="2.6" width="14.8" height="14.8" fill="#3B82F6" stroke="#0E0E10" strokeWidth="1.6" strokeLinejoin="round" />
          <rect x="6.6" y="6.6" width="6.8" height="6.8" fill="#0E0E10" />
          <rect x="8.2" y="8.2" width="3.6" height="3.6" fill="#FACC15" />
        </svg>
      );

    case 'archer':
      return (
        <svg {...common}>
          {/* Hollow Triangle with Homing Arrow */}
          <polygon points="10,2.4 17.6,16.4 2.4,16.4" fill="#F59E0B" stroke="#0E0E10" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="10,7.5 13.4,14 6.6,14" fill="#0E0E10" />
          <path d="M10 12.6L15.4 5.2" stroke="#FEF08A" strokeWidth="1.7" strokeLinecap="round" />
          <polygon points="16.4,3.8 15.8,7.4 13,5.2" fill="#EF4444" stroke="#0E0E10" strokeWidth="1" strokeLinejoin="round" />
        </svg>
      );

    case 'boss':
      return (
        <svg {...common}>
          {/* Geometric Colossus Crown */}
          <polygon
            points="2.2,15.5 3.6,6.4 7.4,10.2 10,3.6 12.6,10.2 16.4,6.4 17.8,15.5"
            fill="#FACC15"
            stroke="#0E0E10"
            strokeWidth="1.55"
            strokeLinejoin="round"
          />
          <rect x="2.6" y="15.2" width="14.8" height="2.6" fill="#EF4444" stroke="#0E0E10" strokeWidth="1.4" />
          <circle cx="10" cy="11.2" r="1.4" fill="#0E0E10" />
        </svg>
      );

    case 'timer':
      return (
        <svg {...common}>
          {/* Geometric Chrono Stopwatch */}
          <rect x="7.8" y="1.6" width="4.4" height="2.2" fill="#0E0E10" />
          <circle cx="10" cy="11.2" r="6.8" fill="#FEF08A" stroke="#0E0E10" strokeWidth="1.6" />
          <path d="M10 11.2V7.2M10 11.2L13.2 12.8" stroke="#DC2626" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="10" cy="11.2" r="1.2" fill="#0E0E10" />
        </svg>
      );

    case 'structure':
      return (
        <svg {...common}>
          {/* 3D Barrier / Fortification Shield */}
          <polygon points="10,2.2 17,5.2 15.8,13.2 10,17.8 4.2,13.2 3,5.2" fill="#38BDF8" stroke="#0E0E10" strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M10 4.5V15.5M5.2 8.2H14.8" stroke="#0E0E10" strokeWidth="1.3" />
          <rect x="8.3" y="6.6" width="3.4" height="3.4" fill="#F0F9FF" stroke="#0E0E10" strokeWidth="1.1" />
        </svg>
      );

    case 'upgrade':
      return (
        <svg {...common}>
          {/* Ascending Geometric Tree / Upgrade */}
          <rect x="2.4" y="2.4" width="15.2" height="15.2" fill="#EDE9FE" stroke="#0E0E10" strokeWidth="1.5" />
          <polygon points="10,4.6 14.8,10.2 12,10.2 12,15.2 8,15.2 8,10.2 5.2,10.2" fill="#8B5CF6" stroke="#0E0E10" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );

    case 'merit':
      return (
        <svg {...common}>
          {/* 4-Point Constellation Merit Star */}
          <polygon
            points="10,1.6 12.4,7.6 18.4,10 12.4,12.4 10,18.4 7.6,12.4 1.6,10 7.6,7.6"
            fill="#38BDF8"
            stroke="#0E0E10"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="10" cy="10" r="2.1" fill="#FEF08A" stroke="#0E0E10" strokeWidth="1.2" />
        </svg>
      );

    case 'endurance':
      return (
        <svg {...common}>
          {/* Geometric Hourglass */}
          <rect x="4" y="2" width="12" height="2.2" fill="#0E0E10" />
          <rect x="4" y="15.8" width="12" height="2.2" fill="#0E0E10" />
          <polygon points="5.2,4.2 14.8,4.2 10,10" fill="#818CF8" stroke="#0E0E10" strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="10,10 14.8,15.8 5.2,15.8" fill="#C7D2FE" stroke="#0E0E10" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );

    case 'multi':
      return (
        <svg {...common}>
          {/* 5-Realm Prismatic Pentagon */}
          <polygon points="10,2 17.6,7.5 14.7,16.8 5.3,16.8 2.4,7.5" fill="#F4F4F5" stroke="#0E0E10" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="10,2 17.6,7.5 10,10" fill="#3B82F6" />
          <polygon points="17.6,7.5 14.7,16.8 10,10" fill="#F59E0B" />
          <polygon points="14.7,16.8 5.3,16.8 10,10" fill="#06B6D4" />
          <polygon points="5.3,16.8 2.4,7.5 10,10" fill="#10B981" />
          <polygon points="2.4,7.5 10,2 10,10" fill="#EF4444" />
          <polygon points="10,2 17.6,7.5 14.7,16.8 5.3,16.8 2.4,7.5" fill="none" stroke="#0E0E10" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="10" cy="10" r="2" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="1.2" />
        </svg>
      );

    case 'kills':
    default:
      return (
        <svg {...common}>
          {/* Sharp Target Reticle */}
          <circle cx="10" cy="10" r="6.4" fill="#FEE2E2" stroke="#0E0E10" strokeWidth="1.5" />
          <circle cx="10" cy="10" r="2.6" fill="#EF4444" stroke="#0E0E10" strokeWidth="1.3" />
          <path d="M10 1.4V4.4M10 15.6V18.6M1.4 10H4.4M15.6 10H18.6" stroke="#0E0E10" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
  }
}

interface MissionObjectiveIconProps {
  icon: MissionIconKind;
  weaponId?: WeaponId;
  options?: EvaluatedMissionChoiceOption[];
  size?: number;
  compact?: boolean;
}

/**
 * Renders either a single geometric micro-logo OR for choice_or objectives
 * a crisp inline pair `[GlyphA] / [GlyphB]` (e.g. Cube / Triangle).
 */
export function MissionObjectiveIcon({
  icon,
  weaponId,
  options,
  size = 15,
  compact = false,
}: MissionObjectiveIconProps) {
  if (options && options.length >= 2) {
    const pairSize = Math.max(12, size - (compact ? 2 : 1));
    return (
      <span
        className={`inline-flex items-center shrink-0 border border-[#0E0E10]/70 bg-[#FFFFFF] ${
          compact ? 'gap-0.5 px-1 py-0.5' : 'gap-1 px-1.5 py-0.5'
        }`}
      >
        <MissionGlyph kind={options[0].icon} weaponId={options[0].weaponId} size={pairSize} />
        <span className="text-[9.5px] font-mono font-black text-[#71717A] leading-none">/</span>
        <MissionGlyph kind={options[1].icon} weaponId={options[1].weaponId} size={pairSize} />
      </span>
    );
  }
  return <MissionGlyph kind={icon} weaponId={weaponId} size={size} />;
}

export function MissionCategoryGlyph({
  category,
  size = 13,
  className = '',
}: {
  category: MissionCategory;
  size?: number;
  className?: string;
}) {
  return <MissionGlyph kind={getCategoryMissionIcon(category)} size={size} className={className} />;
}
