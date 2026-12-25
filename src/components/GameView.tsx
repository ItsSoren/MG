import { AnimatePresence, motion } from 'motion/react';
import type { User } from 'firebase/auth';
import { Check, ChevronDown, Copy, Newspaper, Trophy, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ARENA_LABELS,
  ENEMY_CATALOG,
  PASSIVE_DEFS,
  WEAPON_DEFS,
  WEAPON_ORDER,
  WEAPON_VARIANTS_MAP,
  buildRunConfig,
  evaluateSynergies,
  generateDimensionWord,
  hashDimensionWord,
  ULTIMATE_VARIANTS_MAP,
  getAbilityStatsLine,
  getSynergyLocalizedText,
  getUltimatesForWeapon,
  getWeaponBaseText,
  getWeaponUltimateText,
  getWeaponVariantText,
  isCrossBranchUltimate,
  localizeArenaLabel,
  localizeArenaModifier,
  localizeDimensionProfile,
  localizeEnemyCatalogEntry,
  localizeEnemyModifierMeta,
  localizePassiveDef,
  localizePlayerFormDescription,
} from '../game/catalog';
import {
  getCodexEnemyReward,
  claimCodexEnemyReward,
  loadCareer,
  loadCodex,
  mergeCodexDiscovery,
  saveCareer,
} from '../game/codex';
import { activateDebugSandbox, isDebugSandboxActive } from '../game/debugSandbox';
import type { CoopTurboWarpSession, TurboWarpStatus } from '../game/turbowarpCloud';
import { GAME_VERSION } from '../game/version';
import {
  MERIT_KILLS_COST,
  MERIT_MAX_CAPS,
  MERIT_SKILLS,
  MERIT_SKILL_ORDER,
  addKillsToMeritBank,
  areAllMeritsCrafted,
  computeMeritBonuses,
  computeRunPolygons,
  getSkillPowerUnits,
  getTotalMeritCounts,
  getMeritSkillText,
  loadMeritStore,
  saveMeritStore,
} from '../game/merits';
import type { MonolithEngine } from '../game/monolithEngine';
import type { MonolithSceneRenderer } from '../game/monolithRenderer';
import {
  AutoQualityController,
  GRAPHICS_QUALITY_CONFIGS,
  clearCachedGpuBenchmark,
  loadSavedCameraMode,
  loadSavedGraphicsQuality,
  loadSavedQualityChoice,
  saveCameraMode,
  saveGraphicsQuality,
  saveQualityChoice,
  type DynamicCameraMode,
  type GraphicsQualityPreset,
  type GraphicsQualityChoice,
} from '../game/graphicsQuality';
import {
  MISSION_CATEGORY_LABELS,
  MISSION_TIERS,
  claimMissionTiers,
  getClaimableMissionTiers,
  grantAllMissionTiers,
  loadMissionStore,
  recomputeMissionCompletion,
  recordRunMissions,
  resetMissionStore,
} from '../game/missions';
import {
  TIER_CARRY_WEAPONS,
  V4_CORE_ARCHETYPES,
  addCoreToStore,
  aggregateEquippedCoreStats,
  applyRunToV4Contracts,
  awardPrismShards,
  claimShardMilestone,
  getArenaVariantDef,
  getPrismConverterStatus,
  loadV4MetaStore,
  rollPrismCoreDrop,
  saveV4MetaStore,
  type V4CoreInstance,
  type V4MetaStore,
} from '../game/v4Meta';
import { PrismShardIcon, V4HubModal, type V4HubTab } from './V4HubModal';
import {
  FIVE_STARTER_WEAPONS,
  MAX_MISSION_TIER,
  SPAWN_ARENAS,
  STARTER_UNLOCK_LEVELS,
  clearAllAccountDataStorage,
  computeKillTierBonuses,
  computeUnseenUnlockInfo,
  getCompatLevelForMissionTier,
  getCosmeticKey,
  getEnchantmentColorDef,
  getEnergyColorDef,
  getSpawnArenaDef,
  getTesseractColorDef,
  getTesseractMaterialDef,
  getUnlockKey,
  getUnlockTierForLevel,
  grantLevel100Progression,
  hasCompletedIntro,
  isConstellationSkillUnlocked,
  isStarterWeaponUnlocked,
  loadProgressionStore,
  markIntroCompleted,
  markUnlockKeysSeen,
  purchaseCosmetic,
  saveProgressionStore,
  syncProgressionWithMissionTier,
  type CosmeticCategory,
} from '../game/progression';
import {
  OG_BANNER_ID,
  OG_MATRIX_GLOW,
  OG_MATRIX_MAP_STYLE,
  OG_MATRIX_MATERIAL,
  OG_RESET_NEWS_ID,
  OG_TITLE_ID,
  RESET_GIFT_MAP_STYLE,
  RESET_GIFT_RED_COLOR,
  getUnclaimedGiftCount,
  getUnreadNewsCount,
  getVisibleNewsEntries,
  type NewsEntry,
} from '../game/newsInbox';
import {
  INTRO_CONTROL_UNLOCK_SEC,
  INTRO_DURATION_SEC,
  INTRO_HANDOFF_SEC,
  IntroAudioDirector,
  smoothstep,
} from '../game/introCinematic';
import { gameAudio } from '../game/sound';
import {
  SANCTUARY_WEAPON_NODES,
  getUltimateCost,
  getVariantCost,
  getWeaponMasteryBonus,
  getWeaponNodeUnlockStats,
  hasUltimatePrerequisiteMet,
  isDefaultUnlockedUltimate,
  isUltimateUnlocked,
  isVariantUnlocked,
  loadWeaponTreeStore,
  saveWeaponTreeStore,
} from '../game/weaponTree';
import type {
  ArenaBestStat,
  BossKind,
  CareerRecord,
  CodexStore,
  CoopMemberSnapshot,
  CoopRunConfig,
  DimensionRegime,
  EnemyKind,
  EnemyModifierId,
  GameStatus,
  HudSnapshot,
  MapStyleId,
  MeritStore,
  MissionProgressStore,
  PassiveId,
  PendingEvolution,
  PlayerProgressionStore,
  ProjectedPlayerLabel,
  RemotePlayerState,
  RunConfig,
  RunMissionOutcome,
  SpawnArenaId,
  UltimateVariantId,
  UpgradeChoice,
  WeaponId,
  WeaponTreeStore,
  WeaponVariantId,
} from '../game/types';
import { MeritOrbVisual, PolygonResourceIcon } from './AstralIcons';
import { PolygonSpendVfx } from './PolygonSpendVfx';
import { formatPolygonAmount } from './PolygonUi';
import { emitPolygonSpendVfx } from '../game/polygonSpendVfx';
import {
  ChromeTiltButton,
  ChromeTiltCard,
  type ChromeCardTier,
  type ChromeCardTint,
} from './ChromeTiltCard';
import { t as translate, useTranslation } from '../game/i18n';
import { UiIcon, WeaponIcon } from './MonolithIcons';
import { NotifyBadge, ScrollArea } from './ScrollArea';
import { ArenaPreviewGlyph, ArenaSelectorModal } from './ArenaSelectorModal';
import { ActiveMissionCard } from './ActiveMissionCard';
import { CodexModal } from './CodexModal';
import { CoopLobbyOverlay, type CoopLobbySessionData } from './CoopLobbyOverlay';
import { DebugPanelModal, type CustomDebugRunConfig } from './DebugPanelModal';
import { LeaderboardModal } from './LeaderboardModal';
import { LevelRoadmapModal } from './LevelRoadmapModal';
import { GameOverKillShowcase } from './GameOverKillShowcase';
import { MissionCategoryGlyph, MissionGlyph, MissionObjectiveIcon } from './MissionGlyphs';
import {
  MeritConstellationModal,
  type SanctuaryAvatarState,
  type SanctuaryShrineRuntimeState,
} from './MeritConstellationModal';
import { NewsInboxModal } from './NewsInboxModal';
import { SettingsModal } from './SettingsModal';
import { TesseractStudioModal } from './TesseractStudioModal';

function isModuleImportError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /importing a module script failed|failed to fetch dynamically imported module|loading chunk|loading css chunk|error loading dynamically imported module/i.test(
    msg
  );
}

async function importWithRetry<T>(loader: () => Promise<T>, retries = 1): Promise<T> {
  try {
    return await loader();
  } catch (err) {
    if (retries > 0 && isModuleImportError(err)) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 350));
      return importWithRetry(loader, retries - 1);
    }
    throw err;
  }
}

let monolithEngineModPromise: Promise<typeof import('../game/monolithEngine')> | null = null;
let cachedMonolithEngineCtor: typeof import('../game/monolithEngine').MonolithEngine | null = null;
let lastEnginePreloadAttemptMs = 0;
function loadMonolithEngine() {
  if (!monolithEngineModPromise) {
    lastEnginePreloadAttemptMs = Date.now();
    monolithEngineModPromise = importWithRetry(() => import('../game/monolithEngine'))
      .then((m) => {
        cachedMonolithEngineCtor = m.MonolithEngine;
        return m;
      })
      .catch((err) => {
        monolithEngineModPromise = null;
        throw err;
      });
  }
  return monolithEngineModPromise;
}

let firebaseClientModPromise: Promise<typeof import('../game/firebaseClient')> | null = null;
function loadFirebaseClient() {
  if (!firebaseClientModPromise) {
    firebaseClientModPromise = importWithRetry(() => import('../game/firebaseClient')).catch(
      (err) => {
        firebaseClientModPromise = null;
        throw err;
      }
    );
  }
  return firebaseClientModPromise;
}

let cloudSyncModPromise: Promise<typeof import('../game/cloudSync')> | null = null;
function loadCloudSync() {
  if (!cloudSyncModPromise) {
    cloudSyncModPromise = importWithRetry(() => import('../game/cloudSync')).catch((err) => {
      cloudSyncModPromise = null;
      throw err;
    });
  }
  return cloudSyncModPromise;
}

let turboWarpModPromise: Promise<typeof import('../game/turbowarpCloud')> | null = null;
function loadTurboWarp() {
  if (!turboWarpModPromise) {
    turboWarpModPromise = importWithRetry(() => import('../game/turbowarpCloud')).catch((err) => {
      turboWarpModPromise = null;
      throw err;
    });
  }
  return turboWarpModPromise;
}

const VARIANT_CHROME_TINT: ChromeCardTint = {
  baseBg: '#EEF2FF',
  tintA: 'rgba(99, 102, 241, 0.3)',
  tintB: 'rgba(56, 189, 248, 0.24)',
  accent: '#4338CA',
  tier: 'variant',
};

const ULTIMATE_CHROME_TINT: ChromeCardTint = {
  baseBg: '#FFFBEB',
  tintA: 'rgba(245, 158, 11, 0.36)',
  tintB: 'rgba(244, 63, 94, 0.24)',
  accent: '#B45309',
  tier: 'ultimate',
};

function getChromeTintForChoice(choice: UpgradeChoice): ChromeCardTint {
  if (choice.isAwakening) return ULTIMATE_CHROME_TINT;
  if (choice.isVariantTier) return VARIANT_CHROME_TINT;

  const rarity = choice.rarity ?? 'common';
  if (rarity === 'mythic') return {
    baseBg:'#FAFFE2', tintA:'rgba(163,230,53,.42)', tintB:'rgba(250,229,32,.32)',
    accent:'#527408', tier:'mythic'
  };
  if (rarity === 'epic') {
    return {
      baseBg: '#F5F3FF',
      tintA: 'rgba(139, 92, 246, 0.32)',
      tintB: 'rgba(236, 72, 153, 0.22)',
      accent: '#7C3AED',
      tier: 'epic',
    };
  }
  if (rarity === 'rare') {
    return {
      baseBg: '#EFF8FF',
      tintA: 'rgba(14, 165, 233, 0.26)',
      tintB: 'rgba(99, 102, 241, 0.2)',
      accent: '#0369A1',
      tier: 'rare',
    };
  }
  // Common: refined brushed silver-chrome with subtle warm/cool architectural tint
  if (choice.category === 'passive') {
    return {
      baseBg: '#F6FBF9',
      tintA: 'rgba(16, 185, 129, 0.14)',
      tintB: 'rgba(203, 213, 225, 0.28)',
      accent: '#047857',
      tier: 'common',
    };
  }
  return {
    baseBg: '#F8F8F6',
    tintA: 'rgba(148, 163, 184, 0.22)',
    tintB: 'rgba(203, 213, 225, 0.32)',
    accent: '#3F3F46',
    tier: 'common',
  };
}

function getRarityPillMeta(
  tier: ChromeCardTier,
  lang: 'en' | 'fr'
): { label: string; className: string } {
  if (tier === 'ultimate') {
    return {
      label: lang === 'fr' ? 'ULTIME' : 'ULTIMATE',
      className: 'bg-[#FEF08A] text-[#92400E] border-[#B45309]',
    };
  }
  if (tier === 'variant') {
    return {
      label: lang === 'fr' ? 'VARIANTE' : 'VARIANT',
      className: 'bg-[#E0E7FF] text-[#3730A3] border-[#4338CA]',
    };
  }
  if (tier === 'mythic') {
    return {
      label: lang === 'fr' ? 'MYTHIQUE' : 'MYTHIC',
      className: 'bg-[#D1FAE5] text-[#065F46] border-[#059669]',
    };
  }
  if (tier === 'epic') {
    return {
      label: lang === 'fr' ? 'ÉPIQUE' : 'EPIC',
      className: 'bg-[#EDE9FE] text-[#6D28D9] border-[#7C3AED]',
    };
  }
  if (tier === 'rare') {
    return {
      label: 'RARE',
      className: 'bg-[#E0F2FE] text-[#0369A1] border-[#0284C7]',
    };
  }
  return {
    label: lang === 'fr' ? 'COMMUN' : 'COMMON',
    className: 'bg-[#F4F4F5] text-[#3F3F46] border-[#A1A1AA]',
  };
}

const STARTER_COLORS: Record<WeaponId, string> = {
  lance: '#18181B',
  laser: '#3F3F46',
  orbit: '#B45309',
  familiar: '#0284C7',
  disc: '#52525B',
  arc: '#CA8A04',
  quake: '#BE123C',
  mortar: '#27272A',
  pylon: '#404040',
  scythe: '#0F766E',
  vortex: '#7C3AED',
  whip: '#DB2777',
  trail: '#EA580C',
  star_boomerang: '#0284C7',
  tesseract_mines: '#7C3AED',
  pendulum: '#B45309',
  diapason: '#0EA5E9',
  guillotine: '#E11D48',
  minkowski: '#6366F1',
  prism_array: '#06B6D4',
  hyperfold: '#A855F7',
  solar_beam: '#F59E0B',
  kaleideod: '#8B5CF6',
  barrier_3d: '#E2E8F0',
  cube_volley: '#334155',
};

const MOBILE_STARTER_LABELS: Record<WeaponId, string> = {
  lance: 'Lance',
  laser: 'Laser',
  orbit: 'Orbits',
  familiar: 'Sentinels',
  disc: 'Chakram',
  arc: 'Arc',
  quake: 'Pulse',
  mortar: 'Monolith',
  pylon: 'Pylon',
  scythe: 'Aegis',
  vortex: 'Vortex',
  whip: 'Lash',
  trail: 'Wake',
  star_boomerang: 'Shuriken',
  tesseract_mines: 'Mines',
  pendulum: 'Pendulum',
  diapason: 'Diapason',
  guillotine: 'Guillotine',
  minkowski: 'Mirrors',
  prism_array: 'Prism',
  hyperfold: 'Focus 4D',
  solar_beam: 'Solar',
  kaleideod: 'KaléideoD',
  barrier_3d: 'Barrier 3D',
  cube_volley: 'Cubes',
};

function localizeRegimeLabel(regime: 'swarm' | 'elite' | 'chaos', lang: 'fr' | 'en'): string {
  if (lang === 'fr') {
    return regime === 'swarm' ? 'Nuée Massive' : regime === 'elite' ? 'Anomalies Élites' : 'Chaos Mixte';
  }
  return regime === 'swarm' ? 'Massive Swarm' : regime === 'elite' ? 'Elite Anomalies' : 'Mixed Chaos';
}

function localizeStatTag(tag: string, lang: 'fr' | 'en'): string {
  if (lang !== 'fr') return tag;
  const exactMap: Record<string, string> = {
    '+weapon': '+arme',
    'Ultimate Tier': 'Palier Ultime',
    '+damage': '+dégâts',
    '+pierce': '+perforation',
    '+rays': '+rayons',
    'Pass-through': 'Sans recul',
    'Blocks projectiles': 'Bloque projectiles',
    '+orbit power': '+puissance orbitale',
    '+sentinels': '+sentinelles',
    'Split targets': 'Cibles distinctes',
    '+cadence': '+cadence',
    'Saw & Boomerang': 'Scie & Boomerang',
    '+1 bounce': '+1 rebond',
    Stun: 'Étourdissement',
    '+chain jumps': '+rebonds chaîne',
    'Armor fracture': 'Fracture armure',
    '+radius': '+rayon',
    'Heavy impact': 'Impact lourd',
    'Heavy impact +80%': 'Impact lourd +80%',
    '5s Orb + Arcs': 'Orbe 5s + Arcs',
    '8.2s Turret + Arcs': 'Tourelle 8,2s + Arcs',
    '+field': '+champ',
    Directional: 'Directionnel',
    '180° sweep': 'Balayage 180°',
    '+14% blade size': '+14% taille lame',
    'Final shards': 'Éclats finaux',
    'Pull + Implosion': 'Attraction + Implosion',
    'Front + Back': 'Avant + Arrière',
    '+range': '+portée',
    'Prism ribbon': 'Ruban prismatique',
    '+length / duration': '+longueur / durée',
    'Searing wake': 'Sillage ardent',
    Slows: 'Ralentit',
    'Piercing Return': 'Retour perçant',
    'Piercing return': 'Retour perçant',
    '+1 star': '+1 étoile',
    '+2 star': '+2 étoiles',
    '0.40s arming mines': 'Mines 0,40s',
    '0.75s arming mines': 'Mines 0,75s',
    '+1 mine': '+1 mine',
    '+blast radius': '+rayon explosion',
    'Rosette sweep': 'Balayage rosette',
    '+arc reach': '+portée arc',
    'Contagious resonance': 'Résonance contagieuse',
    '+pulse radius': '+rayon onde',
    'Frame cleave': 'Tranchant cadre',
    'Center crit': 'Critique central',
    'Temporal path': 'Tracé temporel',
    '+pulse damage': '+dégâts onde',
    'Autonomous clones': 'Clones autonomes',
    '+max clones': '+clones max',
    'Bifrost strike': 'Frappe Bifröst',
    '+max prisms': '+prismes max',
    '3× Refraction': '3× Réfraction',
    '+25% shot DMG': '+25% DÉG tirs',
    '4D Compression': 'Compression 4D',
    '+10% DMG/foe': '+10% DÉG/cible',
    'Homing blast': 'Explosion guidée',
    'Solar beam 3.8m': 'Rayon solaire 3,8 m',
    '+22% DMG': '+22% DÉG',
    '-0.2s CD': '-0,2s CD',
    '-0.35s CD': '-0,35s CD',
    '140 HP wall': 'Mur 140 PV',
    '+140 wall HP': '+140 PV mur',
    '13–15 glass shards': '13–15 éclats verre',
    '+1 glass shard': '+1 éclat verre',
    '+18% DMG': '+18% DÉG',
    '-0.22s CD': '-0,22s CD',
    '+1 wall segment': '+1 pan de mur',
    '+1 s hold': '+1 s maintien',
    'Light contact DMG': 'Légers DÉG contact',
    'Ricochet wall': 'Mur ricochet',
    '+1 lance': '+1 lance',
    '+19% damage': '+19% dégâts',
    '+15% cadence': '+15% cadence',
    '+17% radius': '+17% rayon',
    '+30 max HP': '+30 PV max',
    '+8.5% speed': '+8.5% vitesse',
    '+0.07 HP/s': '+0.07 PV/s',
    '+13% crit': '+13% crit',
    '×2.2 + wave': '×2.2 + onde',
    '+1.2 HP/streak': '+1.2 PV / série',
    '+48% speed': '+48% vitesse',
    '+15% echo': '+15% écho',
    'Phantom recast': 'Double fantôme',
    'Absorb shield': 'Bouclier absorbant',
    'Heavy repulse': 'Forte répulsion',
    '-25% dmg taken': '-25% dégâts subis',
    'Repulse wave': 'Onde répulsive',
    'All weapons +19% dmg': 'Toutes armes +19% DÉG',
    'All weapons +15% speed': 'Toutes armes +15% cad.',
    'All weapons +17% size': 'Toutes armes +17% taille',
    'All weapons +8.5% size': 'Toutes armes +8,5% taille',
    'Player +90 max HP': 'Joueur +90 PV max',
    '+0.35 HP/s': '+0,35 PV/s',
    'All weapons +13% crit': 'Toutes armes +13% crit',
    'Player +8 HP/streak': 'Joueur +8 PV / série',
    'Player +5 HP/kills (≤100/s)': 'Joueur +5 PV/élim (≤100/s)',
    '+12% magnet': '+12% aimant',
    'All weapons +15% echo': 'Toutes armes +15% écho',
    '+5% speed': '+5% vitesse',
    'HP ×1.15': 'PV ×1,15',
    '×2 time': 'Temps ×2',
    '+area': '+zone',
    '+8% · 2 s': '+8% · 2 s',
    '+15% · 6 m': '+15% · 6 m',
  };
  if (exactMap[tag]) return exactMap[tag];
  return tag
    .replace(/^\+(\d+) (cube|mine|poly)s?$/i, (_, n: string, unit: string) => {
      const count = Number(n);
      const u = unit.toLowerCase();
      if (u === 'cube') return `+${n} ${count > 1 ? 'cubes' : 'cube'}`;
      if (u === 'mine') return `+${n} ${count > 1 ? 'mines' : 'mine'}`;
      return `+${n} poly`;
    })
    .replace(/Variant Choices/g, 'Variantes')
    .replace(/Max Lv\./g, 'Max Niv.')
    .replace(/\bKnockback\b/g, 'Recul')
    .replace(/\bHeavy impact\b/g, 'Impact lourd')
    .replace(/\bPull\b/g, 'Attraction')
    .replace(/\bTurret\b/g, 'Tourelle')
    .replace(/\bDeflection\b/g, 'Déflexion')
    .replace(/\bPiercing return\b/gi, 'Retour perçant')
    .replace(/\bChain blast\b/g, 'Explosion chaîne')
    .replace(/\+area\b/gi, '+zone')
    .replace(/\bUltimate Tier\b/gi, 'Palier Ultime')
    .replace(/\b(\+\d+(?:\.\d+)?%) speed\b/gi, '$1 vitesse');
}

function localizeUpgradeChoice(
  choice: UpgradeChoice,
  lang: 'fr' | 'en'
): { badgeLabel: string; shortTitle: string; description: string; smartReason?: string } {
  if (choice.category === 'passive') {
    const def = PASSIVE_DEFS[choice.id as PassiveId];
    const locP = def ? localizePassiveDef(def, lang) : null;
    const isFr = lang === 'fr';
    const badgeLabel = isFr
      ? choice.badgeLabel.startsWith('Module')
        ? `Module · Max ${choice.maxRank}`
        : `Niv. ${choice.nextRank}/${choice.maxRank}`
      : choice.badgeLabel;
    const smartReason =
      isFr && choice.smartReason
        ? choice.smartReason === 'Activates Synergy'
          ? 'Active une Synergie'
          : choice.smartReason === 'Survival Recommended'
            ? 'Survie Recommandée'
            : choice.smartReason
        : choice.smartReason;
    return {
      badgeLabel,
      shortTitle: locP?.shortName ?? choice.shortTitle,
      description: locP?.description ?? choice.description,
      smartReason,
    };
  }

  const def = WEAPON_DEFS[choice.id as WeaponId];
  const baseTxt = def ? getWeaponBaseText(def, lang) : null;
  const variantCount = def?.variants?.length ?? 2;
  if (lang !== 'fr') {
    return {
      badgeLabel: choice.badgeLabel,
      shortTitle: baseTxt?.shortName ?? choice.shortTitle,
      description:
        choice.isVariantTier || choice.isAwakening
          ? choice.description
          : baseTxt?.description ?? choice.description,
      smartReason: choice.smartReason,
    };
  }

  let badgeLabel = choice.badgeLabel;
  if (choice.badgeLabel.startsWith('New')) {
    badgeLabel = `Nouveau · Max Niv. ${choice.maxRank}`;
  } else if (choice.isVariantTier) {
    badgeLabel = `Variante · ${variantCount} Branches`;
  } else if (choice.isAwakening) {
    const ultNum = choice.badgeLabel.match(/\d+/)?.[0] ?? '2';
    badgeLabel = `Ultime · ${ultNum} Choix`;
  } else if (choice.badgeLabel.startsWith('Lv.')) {
    badgeLabel = `Niv. ${choice.nextRank}/${choice.maxRank}`;
  }

  let description = baseTxt?.description ?? choice.description;
  if (choice.isVariantTier) {
    description = `Choisissez 1 des ${variantCount} variantes d’arme pour définir votre branche d’évolution.`;
  } else if (choice.isAwakening) {
    description = def?.awakenedDescription ?? 'Éveil Ultime final sur la branche choisie.';
  }

  let smartReason = choice.smartReason;
  if (smartReason) {
    if (smartReason === 'Near Variant') smartReason = 'Variante Proche';
    else if (smartReason === 'Near Ultimate') smartReason = 'Ultime Proche';
    else if (smartReason === 'Crowd Control') smartReason = 'Contrôle de Foule';
    else if (smartReason === 'Ultimate') smartReason = 'Ultime';
    else if (smartReason === 'Ultimate Tier') smartReason = 'Palier Ultime';
    else if (smartReason.includes('Variants')) smartReason = smartReason.replace('Variants', 'Variantes');
  }

  return {
    badgeLabel,
    shortTitle: baseTxt?.shortName ?? choice.shortTitle,
    description,
    smartReason,
  };
}

function getStatTagColor(tag: string): string {
  const lower = tag.toLowerCase();
  if (lower.includes('awaken') || lower.includes('ultim') || lower.includes('éveil'))
    return 'text-[#B45309] font-black';
  if (lower.includes('+weapon') || lower.includes('+arme'))
    return 'px-1.5 py-0.5 bg-[#0E0E10] text-[#FFFFFF]';
  if (lower.includes('dmg') || lower.includes('damage') || lower.includes('dégât'))
    return 'text-[#BE123C]';
  if (
    lower.includes('hp') ||
    lower.includes('regen') ||
    lower.includes('pv') ||
    lower.includes('régén')
  )
    return 'text-[#047857]';
  if (
    lower.includes('variant') ||
    lower.includes('variante')
  )
    return 'text-[#4338CA] font-black';
  return 'text-[#27272A]';
}

function formatClock(sec: number): string {
  const whole = Math.max(0, Math.floor(sec));
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatCompactKills(kills: number): string {
  if (kills >= 10_000) return `${(kills / 1000).toFixed(1)}k`;
  return String(kills);
}

function BossHealthTrack({
  bossId,
  hp,
  maxHp,
  heightClass = 'h-3',
  borderClass = 'border-2',
}: {
  bossId: number;
  hp: number;
  maxHp: number;
  heightClass?: string;
  borderClass?: string;
}) {
  const pct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const [ghostPct, setGhostPct] = useState<number>(pct);
  const lastIdRef = useRef<number>(bossId);

  useEffect(() => {
    if (lastIdRef.current !== bossId) {
      lastIdRef.current = bossId;
      setGhostPct(pct);
      return;
    }
    if (pct >= ghostPct) {
      setGhostPct(pct);
      return;
    }
    const timer = window.setTimeout(() => {
      setGhostPct(pct);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [bossId, pct, ghostPct]);

  const inPhaseTwo = pct <= 50;

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={`relative w-full ${heightClass} bg-[#18181B] ${borderClass} border-[#0E0E10] overflow-hidden`}
    >
      {/* Delayed white/amber catch-up damage trail */}
      <div
        className="absolute inset-y-0 left-0 bg-[#FDE68A] transition-[width] duration-350 ease-out"
        style={{ width: `${Math.max(pct, ghostPct)}%` }}
      />
      {/* Live Boss HP fill */}
      <div
        className={`relative h-full transition-[width] duration-100 ease-out ${
          inPhaseTwo
            ? 'bg-gradient-to-r from-[#BE123C] via-[#E11D48] to-[#F97316]'
            : 'bg-[#E11D48]'
        }`}
        style={{ width: `${pct}%` }}
      />
      {/* 50% Phase / Split threshold notch */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1.5px] bg-[#0E0E10]/70"
      />
    </div>
  );
}

function formatBossHudLabel(
  kind: BossKind,
  modifier: EnemyModifierId | undefined,
  lang: 'fr' | 'en'
): string {
  const rawDesc = localizeEnemyCatalogEntry(kind, lang).description;
  const baseName = rawDesc.replace(/^(?:Colosse|Colossus)\s*·\s*/i, '').trim() || rawDesc;
  if (!modifier) return baseName;
  const modLabel = localizeEnemyModifierMeta(modifier, lang).label.toUpperCase();
  return `${baseName} [${modLabel}]`;
}

function syncEngineLang(engine: MonolithEngine | null, lang: 'fr' | 'en'): void {
  if (!engine) return;
  const maybe = engine as MonolithEngine & { setLang?: (l: 'fr' | 'en') => void };
  if (typeof maybe.setLang === 'function') {
    maybe.setLang(lang);
  }
}

export function GameView() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const deathFlashRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<MonolithSceneRenderer | null>(null);
  const engineRef = useRef<MonolithEngine | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const lastMousePosRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const cursorGroundScratchRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const [webglError, setWebglError] = useState<string | null>(null);
  const [rendererRetryKey, setRendererRetryKey] = useState<number>(0);
  const safeModeRef = useRef<boolean>(false);
  const autoSafeRetryDoneRef = useRef<boolean>(false);

  const [status, setStatus] = useState<GameStatus>(() =>
    hasCompletedIntro() ? 'TITLE_MENU' : 'INTRO_CURTAIN'
  );
  const statusRef = useRef<GameStatus>(status);
  const [menuExiting, setMenuExiting] = useState<boolean>(false);
  const menuExitTimerRef = useRef<number | null>(null);

  const introModeRef = useRef<'first_launch' | 'settings_replay'>('first_launch');
  const introStartMsRef = useRef<number>(0);
  const introAudioDirectorRef = useRef<IntroAudioDirector>(new IntroAudioDirector());
  const introHandoffStartedRef = useRef<boolean>(false);
  const introControlUnlockedRef = useRef<boolean>(false);
  const [showIntroSkip, setShowIntroSkip] = useState<boolean>(false);
  const showIntroSkipRef = useRef<boolean>(false);
  const hudWrapperRef = useRef<HTMLDivElement | null>(null);
  const lastHasMovedRef = useRef<boolean>(false);
  const [activeGuidedRun, setActiveGuidedRun] = useState<boolean>(false);
  const [guidedControlStartMs, setGuidedControlStartMs] = useState<number>(0);
  const [showMoveHint, setShowMoveHint] = useState<boolean>(false);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(false);

  const [progression, setProgression] = useState<PlayerProgressionStore>(() =>
    loadProgressionStore()
  );
  const progressionRef = useRef<PlayerProgressionStore>(progression);
  progressionRef.current = progression;

  const [initialAutoSeed] = useState<string>(() => generateDimensionWord());
  const [dimensionInput, setDimensionInput] = useState<string>(initialAutoSeed);
  const [isCustomSeed, setIsCustomSeed] = useState<boolean>(false);
  const isCustomSeedRef = useRef<boolean>(false);
  isCustomSeedRef.current = isCustomSeed;
  const seedConsumedRef = useRef<boolean>(false);
  const [copiedRunSeed, setCopiedRunSeed] = useState<boolean>(false);
  const [regimeOverride, setRegimeOverride] = useState<DimensionRegime>('auto');
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>('lance');
  const [activeConfig, setActiveConfig] = useState<RunConfig>(() => {
    const p = loadProgressionStore();
    return buildRunConfig(initialAutoSeed, 'lance', 'auto', undefined, {
      arenaId: p.selectedArena,
      tesseractColorId: p.selectedTesseractColor,
      tesseractMaterialId: p.selectedTesseractMaterial,
      energyColorId: p.selectedEnergyColor,
      enchantEnabled: p.enchantEnabled,
      enchantColorId: p.selectedEnchantColor,
    });
  });

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [choices, setChoices] = useState<UpgradeChoice[]>([]);
  const [pendingEvolution, setPendingEvolution] = useState<PendingEvolution | null>(null);
  const pendingEvolutionRef = useRef<PendingEvolution | null>(null);
  const [rerollsLeft, setRerollsLeft] = useState<number>(2);
  const rerollsRef = useRef<number>(2);

  const { t, lang } = useTranslation();
  const langRef = useRef<'fr' | 'en'>(lang);
  langRef.current = lang;
  useEffect(() => {
    syncEngineLang(engineRef.current, lang);
  }, [lang]);
  const [mobileCoopExpanded, setMobileCoopExpanded] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(() => gameAudio.isMuted());
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [settingsOpenCredits, setSettingsOpenCredits] = useState<boolean>(false);
  const [screenShakeEnabled, setScreenShakeEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('magic_geometry_screenshake') !== 'false';
    }
    return true;
  });
  const [seasonalDecorEnabled, setSeasonalDecorEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('magic_geometry_seasonal_decor') !== 'false';
    }
    return true;
  });
  const [combatClarity, setCombatClarity] = useState<'standard' | 'clean'>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('mg_combat_clarity') === 'clean' ? 'clean' : 'standard';
    }
    return 'standard';
  });
  const combatClarityRef = useRef<'standard' | 'clean'>(combatClarity);
  combatClarityRef.current = combatClarity;
  const [qualityChoice, setQualityChoice] = useState<GraphicsQualityChoice>(() =>
    loadSavedQualityChoice()
  );
  const qualityChoiceRef = useRef<GraphicsQualityChoice>(qualityChoice);
  qualityChoiceRef.current = qualityChoice;

  const autoQualityCtrlRef = useRef<AutoQualityController>(new AutoQualityController());
  const [prepOverlay, setPrepOverlay] = useState<{
    title: string;
    step: string;
    pct: number;
  } | null>(null);
  const [recalibratingQuality, setRecalibratingQuality] = useState<boolean>(false);

  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQualityPreset>(() =>
    loadSavedGraphicsQuality()
  );
  const graphicsQualityRef = useRef<GraphicsQualityPreset>(graphicsQuality);
  graphicsQualityRef.current = graphicsQuality;
  const [cameraMode, setCameraMode] = useState<DynamicCameraMode>(() => loadSavedCameraMode());
  const cameraModeRef = useRef<DynamicCameraMode>(cameraMode);
  cameraModeRef.current = cameraMode;
  const [resolutionScale, setResolutionScale] = useState<number>(() => {
    if (typeof window === 'undefined') return 1.5;
    const saved = localStorage.getItem('magic_geometry_res_scale');
    if (saved) {
      const parsed = parseFloat(saved);
      if (Number.isFinite(parsed)) return Math.max(1.0, Math.min(3.0, parsed));
    }
    const dpr = window.devicePixelRatio || 1;
    return Number(Math.min(2.0, Math.max(1.25, dpr)).toFixed(1));
  });
  const resolutionScaleRef = useRef<number>(resolutionScale);
  resolutionScaleRef.current = resolutionScale;

  // Ctrl+Alt+S Debug Sandbox state
  const [debugPanelOpen, setDebugPanelOpen] = useState<boolean>(false);
  const debugPanelOpenRef = useRef<boolean>(false);
  debugPanelOpenRef.current = debugPanelOpen;
  const [debugSandbox, setDebugSandbox] = useState<boolean>(() => isDebugSandboxActive());
  const debugSandboxRef = useRef<boolean>(debugSandbox);
  debugSandboxRef.current = debugSandbox;
  const [gameSpeed, setGameSpeed] = useState<number>(1);
  const gameSpeedRef = useRef<number>(1);
  gameSpeedRef.current = gameSpeed;
  const [godMode, setGodMode] = useState<boolean>(false);
  const godModeRef = useRef<boolean>(false);
  godModeRef.current = godMode;
  const [queuedCardPicks, setQueuedCardPicks] = useState<number>(0);
  const queuedCardPicksRef = useRef<number>(0);
  const queuedDebugCardBumpsRef = useRef<number>(0);
  const [queuedCardTotal, setQueuedCardTotal] = useState<number>(0);

  const [codexOpen, setCodexOpen] = useState<boolean>(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState<boolean>(false);
  const [leaderboardMounted, setLeaderboardMounted] = useState<boolean>(false);
  const [debugPanelMounted, setDebugPanelMounted] = useState<boolean>(false);
  useEffect(() => {
    if (leaderboardOpen) setLeaderboardMounted(true);
  }, [leaderboardOpen]);
  useEffect(() => {
    if (debugPanelOpen) setDebugPanelMounted(true);
  }, [debugPanelOpen]);
  const [leaderboardInitialTab, setLeaderboardInitialTab] = useState<'global' | 'v2_relay'>('global');
  const [coopHostMapStyle, setCoopHostMapStyle] = useState<MapStyleId | null>(null);
  const coopHostMapStyleRef = useRef<MapStyleId | null>(null);
  coopHostMapStyleRef.current = coopHostMapStyle;
  const [arenaModalOpen, setArenaModalOpen] = useState<boolean>(false);
  const [cubeStudioOpen, setCubeStudioOpen] = useState<boolean>(false);
  const [roadmapOpen, setRoadmapOpen] = useState<boolean>(false);
  const [newsOpen, setNewsOpen] = useState<boolean>(false);
  const [mobileDimOpen, setMobileDimOpen] = useState<boolean>(false);
  const [advancedDimOpen, setAdvancedDimOpen] = useState<boolean>(false);
  const [starterPickerOpen, setStarterPickerOpen] = useState<boolean>(false);
  const [runMissionOutcome, setRunMissionOutcome] = useState<RunMissionOutcome | null>(null);
  const [devToast, setDevToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const cloudUserRef = useRef<User | null>(null);
  cloudUserRef.current = cloudUser;
  const effectiveCloudUser = debugSandbox ? null : cloudUser;
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const activeCoopRef = useRef<{ roomCode: string; isHost: boolean; seed: number } | null>(null);
  const [lastCoopRoom, setLastCoopRoom] = useState<{ roomCode: string; isHost: boolean; seed: number } | null>(null);
  const [autoRejoinRoomCode, setAutoRejoinRoomCode] = useState<string | null>(null);
  const [lastCoopSeed, setLastCoopSeed] = useState<number | null>(null);
  const [coopAfkWarnSec, setCoopAfkWarnSec] = useState<number | null>(null);
  const lastCoopInputMsRef = useRef<number>(Date.now());

  // 3D Playable Waiting Lobby State
  const effectiveCloudUserRef = useRef<User | null>(null);
  effectiveCloudUserRef.current = effectiveCloudUser;
  const [coopLobbySession, setCoopLobbySession] = useState<CoopLobbySessionData | null>(null);
  const coopLobbySessionRef = useRef<CoopLobbySessionData | null>(null);
  coopLobbySessionRef.current = coopLobbySession;
  const [coopLobbyRemotes, setCoopLobbyRemotes] = useState<RemotePlayerState[]>([]);
  const coopLobbyRemotesRef = useRef<RemotePlayerState[]>([]);
  coopLobbyRemotesRef.current = coopLobbyRemotes;
  const [coopLobbyTwStatus, setCoopLobbyTwStatus] = useState<TurboWarpStatus>('offline');
  const coopLobbyTwStatusRef = useRef<TurboWarpStatus>('offline');
  coopLobbyTwStatusRef.current = coopLobbyTwStatus;
  const coopLobbyBifrostUntilMsRef = useRef<number>(0);
  const coopLobbySeenSlotsRef = useRef<Set<number>>(new Set());
  const [coopLobbyReady, setCoopLobbyReady] = useState<boolean>(false);
  const coopLobbyReadyRef = useRef<boolean>(false);
  coopLobbyReadyRef.current = coopLobbyReady;
  const [coopLaunchCountdown, setCoopLaunchCountdown] = useState<number | null>(null);
  const [coopLobbyProjectedLabels, setCoopLobbyProjectedLabels] = useState<ProjectedPlayerLabel[]>([]);
  const [coopLobbyActiveEmotes, setCoopLobbyActiveEmotes] = useState<Record<number, { emoteId: number; ts: number }>>({});
  const coopLobbyTwRef = useRef<CoopTurboWarpSession | null>(null);
  const coopLobbyUnsubRef = useRef<(() => void) | null>(null);
  const coopLobbyPresenceTimerRef = useRef<number | null>(null);
  const coopLobbyPeerSmoothRef = useRef<Map<number, { x: number; z: number; heading: number }>>(new Map());
  const coopLobbyLastLabelPushMsRef = useRef<number>(0);
  const coopLobbyLocalEmoteRef = useRef<{ emoteId: number; untilMs: number } | null>(null);
  const coopLobbyEmoteTimersRef = useRef<Map<number, number>>(new Map());
  const coopLobbyAvatarRef = useRef({
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    heading: 0,
    moveAmt: 0,
    lastSentMs: 0,
  });
  const coopLobbyLabelsScratchRef = useRef<ProjectedPlayerLabel[]>([]);
  const coopLobbyJoystickRef = useRef<{ dx: number; dy: number; active: boolean }>({
    dx: 0,
    dy: 0,
    active: false,
  });
  const coopLobbyKeysRef = useRef<Set<string>>(new Set());
  const coopLaunchTimerRef = useRef<number | null>(null);
  const coopIgnoredStaleSeedRef = useRef<number | null>(null);

  const coopLabelsScratchRef = useRef<ProjectedPlayerLabel[]>(
    Array.from({ length: 9 }, (_, slot) => ({
      slot,
      pseudo: '',
      screenX: 0,
      screenY: 0,
      visible: false,
      status: 'alive',
      ghostRemainSec: 0,
      hpPct: 100,
      tetherPct: 0,
      energyCss: '#06B6D4',
      isLocal: false,
    }))
  );
  const coopLabelElsRef = useRef<(HTMLDivElement | null)[]>([]);
  const bossArrowElsRef = useRef<(HTMLDivElement | null)[]>([]);
  const allyArrowElsRef = useRef<(HTMLDivElement | null)[]>([]);
  const relicArrowElsRef = useRef<(HTMLDivElement | null)[]>([]);

  const disposeLobbyResources = useCallback(() => {
    if (coopLobbyUnsubRef.current) {
      try {
        coopLobbyUnsubRef.current();
      } catch {}
      coopLobbyUnsubRef.current = null;
    }
    if (coopLobbyPresenceTimerRef.current !== null) {
      window.clearInterval(coopLobbyPresenceTimerRef.current);
      coopLobbyPresenceTimerRef.current = null;
    }
    if (coopLobbyTwRef.current) {
      try {
        coopLobbyTwRef.current.disconnect();
      } catch {}
      coopLobbyTwRef.current = null;
    }
    if (coopLaunchTimerRef.current !== null) {
      window.clearInterval(coopLaunchTimerRef.current);
      coopLaunchTimerRef.current = null;
    }
    coopLobbyEmoteTimersRef.current.forEach((tid) => window.clearTimeout(tid));
    coopLobbyEmoteTimersRef.current.clear();
    coopLobbyPeerSmoothRef.current.clear();
    coopLobbyLocalEmoteRef.current = null;
    coopLobbyKeysRef.current.clear();
    setCoopLaunchCountdown(null);
    setCoopLobbyProjectedLabels([]);
    setCoopLobbyActiveEmotes({});
  }, []);

  const flashLobbyEmote = useCallback((slot: number, emoteId: number) => {
    if (!emoteId) return;
    const prevTimer = coopLobbyEmoteTimersRef.current.get(slot);
    if (prevTimer !== undefined) window.clearTimeout(prevTimer);
    setCoopLobbyActiveEmotes((prev) => ({
      ...prev,
      [slot]: { emoteId, ts: Date.now() },
    }));
    const tid = window.setTimeout(() => {
      coopLobbyEmoteTimersRef.current.delete(slot);
      setCoopLobbyActiveEmotes((prev) => {
        if (!(slot in prev)) return prev;
        const next = { ...prev };
        delete next[slot];
        return next;
      });
    }, 2600);
    coopLobbyEmoteTimersRef.current.set(slot, tid);
  }, []);

  const cleanupActiveCoop = useCallback(
    (leaveRoom = true) => {
      engineRef.current?.disposeCoopSession();
      disposeLobbyResources();
      setCoopAfkWarnSec(null);
    if (leaveRoom) {
      const activeCoop = activeCoopRef.current;
      if (activeCoop) {
        activeCoopRef.current = null;
        const u = cloudUserRef.current;
        if (u) {
          void loadCloudSync()
            .then((cs) =>
              cs.leaveV2Room({
                user: u,
                roomCode: activeCoop.roomCode,
                isHost: activeCoop.isHost,
              })
            )
            .catch(() => {});
        }
      }
      setLastCoopRoom(null);
      coopHostMapStyleRef.current = null;
      setCoopHostMapStyle(null);
    }
    for (let i = 0; i < coopLabelElsRef.current.length; i++) {
      const el = coopLabelElsRef.current[i];
      if (el) el.style.display = 'none';
    }
    for (let i = 0; i < allyArrowElsRef.current.length; i++) {
      const el = allyArrowElsRef.current[i];
      if (el) el.style.display = 'none';
    }
  }, [disposeLobbyResources]);

  const showTimedToast = useCallback((msg: string, ms = 2600) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setDevToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setDevToast(null);
      toastTimerRef.current = null;
    }, ms);
  }, []);

  const enterDebugSandbox = useCallback(() => {
    const newlyActivated = activateDebugSandbox();
    if (newlyActivated || !debugSandboxRef.current) {
      debugSandboxRef.current = true;
      setDebugSandbox(true);
      if (turboWarpModPromise) {
        void loadTurboWarp()
          .then((tw) => tw.turboWarpRelay.disconnect())
          .catch(() => {});
      }
      showTimedToast(
        'Debug activé · Compte déconnecté & anonymisé (F5 pour rejouer normalement)',
        4200
      );
    }
  }, [showTimedToast]);

  const applyLiveGraphicsQuality = useCallback(
    (preset: GraphicsQualityPreset, persistUserChoice: boolean) => {
      graphicsQualityRef.current = preset;
      setGraphicsQuality(preset);
      if (persistUserChoice) {
        saveGraphicsQuality(preset);
        rendererRef.current?.setDynamicResolutionScale(1.0);
      }
      rendererRef.current?.setGraphicsQuality(preset, persistUserChoice);
      if (engineRef.current) {
        engineRef.current.shardBudgetScale = GRAPHICS_QUALITY_CONFIGS[preset].engineShardScale;
      }
    },
    []
  );

  const getDebugRenderStats = useCallback(
    () =>
      rendererRef.current?.getRenderStats() ?? {
        fps: 60,
        frameMs: 16.6,
        effectiveDpr: 1.0,
        dynamicScale: 1.0,
        drawCalls: 0,
        triangles: 0,
        geometries: 0,
        textures: 0,
        qualityPreset: graphicsQualityRef.current,
      },
    []
  );

  const runGpuCalibration = useCallback(
    async (forceBenchmark: boolean) => {
      const renderer = rendererRef.current;
      if (!renderer) return;
      if (forceBenchmark) {
        clearCachedGpuBenchmark();
      }
      setRecalibratingQuality(true);
      setPrepOverlay({
        title: translate('prepTitleBenchmark'),
        step: translate('prepStepBenchmark'),
        pct: 15,
      });
      try {
        const res = await renderer.prepareLaunchAssets({
          biome: previewBiomeRef.current,
          arenaId: progressionRef.current.selectedArena,
          runAutoBenchmark: true,
          forceBenchmark,
          onProgress: (pct, stepKey) => {
            const stepText =
              stepKey === 'optics'
                ? translate('prepStepOptics')
                : stepKey === 'pools'
                  ? translate('prepStepPools')
                  : stepKey === 'shaders'
                    ? translate('prepStepShaders')
                    : translate('prepStepBenchmark');
            setPrepOverlay({
              title: translate('prepTitleBenchmark'),
              step: stepText,
              pct,
            });
          },
        });
        if (res && qualityChoiceRef.current === 'auto') {
          applyLiveGraphicsQuality(res.recommendedPreset, false);
          saveGraphicsQuality(res.recommendedPreset);
          renderer.setDynamicResolutionScale(1.0);
          autoQualityCtrlRef.current.reset(res.recommendedPreset, 'high');
          const presetLabel =
            res.recommendedPreset === 'high'
              ? translate('qualityHigh')
              : res.recommendedPreset === 'medium'
                ? translate('qualityMedium')
                : res.recommendedPreset === 'low'
                  ? translate('qualityLow')
                  : translate('qualityUltraLow');
          showTimedToast(`${translate('autoQualityToast')} · ${presetLabel}`, 2800);
        }
      } finally {
        setPrepOverlay(null);
        setRecalibratingQuality(false);
      }
    },
    [applyLiveGraphicsQuality, showTimedToast]
  );

  const handleChangeQualityChoice = useCallback(
    (choice: GraphicsQualityChoice) => {
      qualityChoiceRef.current = choice;
      setQualityChoice(choice);
      saveQualityChoice(choice);
      if (choice === 'auto') {
        autoQualityCtrlRef.current.reset(graphicsQualityRef.current, 'high');
        void runGpuCalibration(false);
      } else {
        autoQualityCtrlRef.current.clearWindow();
        applyLiveGraphicsQuality(choice, true);
      }
    },
    [applyLiveGraphicsQuality, runGpuCalibration]
  );

  const handleChangeGraphicsQuality = useCallback(
    (preset: GraphicsQualityPreset) => {
      handleChangeQualityChoice(preset);
    },
    [handleChangeQualityChoice]
  );

  const handleRecalibrateAutoQuality = useCallback(() => {
    setSettingsOpen(false);
    void runGpuCalibration(true);
  }, [runGpuCalibration]);

  const handleChangeCameraMode = useCallback((mode: DynamicCameraMode) => {
    cameraModeRef.current = mode;
    setCameraMode(mode);
    saveCameraMode(mode);
    rendererRef.current?.setCameraMode(mode);
  }, []);

  const constellationReturnRef = useRef<'TITLE_MENU' | 'GAME_OVER'>('TITLE_MENU');
  const [career, setCareer] = useState<CareerRecord>(() => loadCareer());
  const careerRef = useRef<CareerRecord>(career);
  careerRef.current = career;
  const [codex, setCodex] = useState<CodexStore>(() => loadCodex());
  const codexRef = useRef<CodexStore>(codex);
  codexRef.current = codex;
  const [merits, setMerits] = useState<MeritStore>(() => loadMeritStore());
  const meritsRef = useRef<MeritStore>(merits);
  meritsRef.current = merits;
  const [weaponTree, setWeaponTree] = useState<WeaponTreeStore>(() => loadWeaponTreeStore());
  const weaponTreeRef = useRef<WeaponTreeStore>(weaponTree);
  weaponTreeRef.current = weaponTree;
  const [missionStore, setMissionStore] = useState<MissionProgressStore>(() => loadMissionStore());
  const missionStoreRef = useRef<MissionProgressStore>(missionStore);
  missionStoreRef.current = missionStore;
  const [v4Store, setV4Store] = useState<V4MetaStore>(() => loadV4MetaStore());
  const v4StoreRef = useRef<V4MetaStore>(v4Store);
  v4StoreRef.current = v4Store;
  const updateV4Store = useCallback((next: V4MetaStore) => {
    v4StoreRef.current = next;
    saveV4MetaStore(next);
    setV4Store(next);
  }, []);
  const [v4HubOpen, setV4HubOpen] = useState(false);
  const [v4HubTab, setV4HubTab] = useState<V4HubTab>('contracts');
  const openV4Hub = useCallback((tab: V4HubTab = 'contracts') => {
    gameAudio.playUiModal(true);
    setV4HubTab(tab);
    setV4HubOpen(true);
  }, []);
  const [lastRunV4Reward, setLastRunV4Reward] = useState<{
    shardsEarned: number;
    coreDropped: V4CoreInstance | null;
    completedContracts: number;
  } | null>(null);
  const v4ClaimableContractsCount = useMemo(
    () => v4Store.contracts.active.filter((c) => !c.claimed && c.progress >= c.target).length,
    [v4Store.contracts.active],
  );
  const v4EquippedCoresCount = useMemo(
    () => v4Store.equippedCoreIds.filter((id) => Boolean(id)).length,
    [v4Store.equippedCoreIds],
  );
  const handleChangeWeaponTree = useCallback((next: WeaponTreeStore) => {
    setWeaponTree(saveWeaponTreeStore(next));
  }, []);
  const handleClaimCodexEnemyReward = useCallback(
    (kind: EnemyKind) => {
      const { codex: nextCodex, newlyClaimed } = claimCodexEnemyReward(codexRef.current, kind);
      if (!newlyClaimed) return;
      codexRef.current = nextCodex;
      setCodex(nextCodex);
      const reward = getCodexEnemyReward(kind);
      const bonusPolygons = reward.polygons;
      setMerits((prev) => addKillsToMeritBank(prev, bonusPolygons));
      gameAudio.playCodexClaim();
      const formattedPolygons = bonusPolygons.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US');
      showTimedToast(
        lang === 'fr'
          ? `Codex débloqué · +${formattedPolygons} Polygones !`
          : `Codex unlocked · +${formattedPolygons} Polygons!`,
        2600
      );
    },
    [lang, showTimedToast]
  );
  const handleClaimShardMilestone = useCallback(
    (tier: number) => {
      let awarded = 0;
      setV4Store((prev) => {
        const res = claimShardMilestone(prev, missionStoreRef.current.completedTier, tier);
        awarded = res.awarded;
        if (res.awarded > 0) {
          saveV4MetaStore(res.nextStore);
          return res.nextStore;
        }
        return prev;
      });
      if (awarded > 0) {
        gameAudio.playMissionComplete();
        showTimedToast(
          lang === 'fr'
            ? `Palier ${tier} · +${awarded} Éclats de Prisme réclamés !`
            : `Tier ${tier} · +${awarded} Prism Shards claimed!`,
          2600
        );
      }
    },
    [lang, showTimedToast]
  );

  const handleClaimMissionTiers = useCallback(
    (tiers: number[]) => {
      if (tiers.length === 0) return;
      const { nextStore, polygonsEarned, claimedNow } = claimMissionTiers(
        missionStoreRef.current,
        tiers
      );
      if (claimedNow.length === 0 || polygonsEarned <= 0) return;
      missionStoreRef.current = nextStore;
      setMissionStore(nextStore);
      setMerits((prev) => addKillsToMeritBank(prev, polygonsEarned));
      let shardsEarned = 0;
      setV4Store((prev) => {
        let cur = prev;
        for (const t of claimedNow) {
          const res = claimShardMilestone(cur, nextStore.completedTier, t);
          if (res.awarded > 0) {
            cur = res.nextStore;
            shardsEarned += res.awarded;
          }
        }
        if (shardsEarned > 0) {
          saveV4MetaStore(cur);
          return cur;
        }
        return prev;
      });
      gameAudio.playMissionComplete();
      const shardSuffix =
        shardsEarned > 0
          ? lang === 'fr'
            ? ` · +${shardsEarned} Éclats`
            : ` · +${shardsEarned} Shards`
          : '';
      showTimedToast(
        lang === 'fr'
          ? `Missions · +${polygonsEarned.toLocaleString('fr-FR')} Polygones${shardSuffix} réclamés !`
          : `Missions · +${polygonsEarned.toLocaleString('en-US')} Polygons${shardSuffix} claimed!`,
        2600
      );
    },
    [lang, showTimedToast]
  );
  const runKillsBankedRef = useRef<boolean>(false);
  const runMissionsRecordedRef = useRef<boolean>(false);

  // Re-evaluate mission completion whenever merits, weapon tree, or menu status updates (catches Management goals immediately)
  useEffect(() => {
    if (isDebugSandboxActive()) return;
    if (status === 'PLAYING' || status === 'PAUSED' || status === 'LEVEL_UP') return;
    const { nextStore, newlyCompletedTiers } = recomputeMissionCompletion(
      missionStoreRef.current,
      merits,
      weaponTree
    );
    if (newlyCompletedTiers.length === 0) return;
    missionStoreRef.current = nextStore;
    setMissionStore(nextStore);
    setProgression((prev) => syncProgressionWithMissionTier(prev, nextStore.completedTier));
    gameAudio.playMissionComplete();
    const topTier = newlyCompletedTiers[newlyCompletedTiers.length - 1];
    showTimedToast(
      lang === 'fr'
        ? `Mission Palier ${topTier} complétée !`
        : `Mission Tier ${topTier} completed!`,
      3200
    );
  }, [merits, weaponTree, status, lang, showTimedToast]);

  // Synchronize evolving Web Audio ambient soundscape with active arena and game state
  useEffect(() => {
    const isPlaying = status === 'PLAYING';
    const targetArena = isPlaying ? (activeConfig?.arenaId ?? 'base') : 'menu';
    const ducked = !isPlaying;
    gameAudio.setAmbientArena(targetArena, ducked);
  }, [status, activeConfig?.arenaId]);

  useEffect(() => {
    let cancelled = false;
    let unsubAuth: (() => void) | null = null;

    const timer = window.setTimeout(() => {
      void Promise.all([import('firebase/auth'), loadFirebaseClient()]).then(
        ([{ onAuthStateChanged }, fb]) => {
          if (cancelled) return;
          unsubAuth = onAuthStateChanged(fb.auth, (user) => {
            setCloudUser(user);
            cloudUserRef.current = user;
            if (isDebugSandboxActive()) return;
            if (user) {
              void loadCloudSync()
                .then((cs) =>
                  cs.hydrateFromCloudOnLogin({
                    user,
                    localProgression: progressionRef.current,
                    localCareer: careerRef.current,
                    localMerits: meritsRef.current,
                    localWeaponTree: weaponTreeRef.current,
                    localCodex: codexRef.current,
                  })
                )
                .then(
                  ({
                    progression: mergedProg,
                    career: mergedCareer,
                    merits: mergedMerits,
                    weaponTree: mergedWeaponTree,
                    codex: mergedCodex,
                  }) => {
                    if (isDebugSandboxActive()) return;
                    const cloudTierEstimate = Math.min(
                      MAX_MISSION_TIER,
                      Math.max(
                        missionStoreRef.current.completedTier,
                        mergedProg.missionTier ?? 0,
                        getUnlockTierForLevel(mergedProg.level)
                      )
                    );
                    if (cloudTierEstimate > missionStoreRef.current.completedTier) {
                      const upgradedMissions: MissionProgressStore = {
                        ...missionStoreRef.current,
                        completedTier: cloudTierEstimate,
                      };
                      missionStoreRef.current = upgradedMissions;
                      setMissionStore(upgradedMissions);
                    }
                    const syncedProg = syncProgressionWithMissionTier(
                      mergedProg,
                      missionStoreRef.current.completedTier
                    );
                    setProgression(syncedProg);
                    setCareer(mergedCareer);
                    if (mergedMerits) setMerits(mergedMerits);
                    if (mergedWeaponTree) setWeaponTree(mergedWeaponTree);
                    if (mergedCodex) setCodex(mergedCodex);
                  }
                )
                .catch(() => {
                  // Handled via handleFirestoreError / non-blocking offline retry
                });
            } else if (cloudSyncModPromise) {
              void loadCloudSync()
                .then((cs) => cs.resetCloudSyncSessionState())
                .catch(() => {});
            }
          });
        }
      ).catch(() => {
        // Offline or blocked network: keep playing seamlessly on localStorage save
      });
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (unsubAuth) unsubAuth();
      if (turboWarpModPromise) {
        void loadTurboWarp().then((tw) => tw.turboWarpRelay.disconnect()).catch(() => {});
      }
    };
  }, []);

  // Offline status toast + automatic safe cloud reconciliation on reconnect (highest level wins)
  useEffect(() => {
    const showOfflineBanner = () => {
      showTimedToast(
        lang === 'fr'
          ? 'Hors connexion · Données sauvegardées localement · synchro automatique à la reconnexion.'
          : 'Offline · Progress saved locally · will auto-sync when back online.',
        4200
      );
    };

    const onOnline = () => {
      const u = cloudUserRef.current;
      showTimedToast(
        lang === 'fr'
          ? u
            ? 'Connexion rétablie · Synchronisation de la sauvegarde la plus avancée...'
            : 'Connexion rétablie · Mode en ligne disponible.'
          : u
            ? 'Back online · Syncing highest-level save...'
            : 'Back online · Online features ready.',
        3200
      );
      if (u && !isDebugSandboxActive()) {
        void loadCloudSync()
          .then((cs) =>
            cs.hydrateFromCloudOnLogin({
              user: u,
              localProgression: progressionRef.current,
              localCareer: careerRef.current,
              localMerits: meritsRef.current,
              localWeaponTree: weaponTreeRef.current,
              localCodex: codexRef.current,
            })
          )
          .then(({ progression: mp, career: mc, merits: mm, weaponTree: mw, codex: mcx }) => {
            setProgression(mp);
            setCareer(mc);
            if (mm) setMerits(mm);
            if (mw) setWeaponTree(mw);
            if (mcx) setCodex(mcx);
          })
          .catch(() => {});
      }
    };

    const bootTimer =
      typeof navigator !== 'undefined' && !navigator.onLine
        ? window.setTimeout(showOfflineBanner, 900)
        : null;

    window.addEventListener('offline', showOfflineBanner);
    window.addEventListener('online', onOnline);
    return () => {
      if (bootTimer !== null) window.clearTimeout(bootTimer);
      window.removeEventListener('offline', showOfflineBanner);
      window.removeEventListener('online', onOnline);
    };
  }, [lang, showTimedToast]);

  const openLeaderboardSafe = useCallback(
    (tab: 'global' | 'v2_relay', options?: { rejoinCode?: string | null; closeMobileDim?: boolean; closeSettings?: boolean }) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        gameAudio.playUiModal(false);
        showTimedToast(
          lang === 'fr'
            ? 'Mode en ligne impossible hors connexion · ta sauvegarde locale reste intacte.'
            : 'Online mode unavailable while offline · your local save remains safe.',
          3400
        );
        return;
      }
      if (options?.closeMobileDim) setMobileDimOpen(false);
      if (options?.closeSettings) setSettingsOpen(false);
      if (options?.rejoinCode) setAutoRejoinRoomCode(options.rejoinCode);
      setLeaderboardInitialTab(tab);
      setLeaderboardOpen(true);
    },
    [lang, showTimedToast]
  );

  useEffect(() => {
    const flushCloudSync = (bypassCooldown: boolean) => {
      if (isDebugSandboxActive()) return;
      const u = cloudUserRef.current;
      if (!u) return;
      void loadCloudSync()
        .then((cs) =>
          cs.syncProfileAndLeaderboard({
            user: u,
            progression: progressionRef.current,
            career: careerRef.current,
            merits: meritsRef.current,
            weaponTree: weaponTreeRef.current,
            codex: codexRef.current,
            arenaId: progressionRef.current.selectedArena,
            bypassCooldown,
          })
        )
        .catch(() => {});
    };

    const intervalId = window.setInterval(() => {
      flushCloudSync(true);
    }, 5 * 60 * 1000);

    const onPageHide = () => {
      flushCloudSync(true);
      const activeCoop = activeCoopRef.current;
      const u = cloudUserRef.current;
      if (activeCoop && u) {
        void loadCloudSync()
          .then((cs) =>
            cs.leaveV2Room({
              user: u,
              roomCode: activeCoop.roomCode,
              isHost: activeCoop.isHost,
            })
          )
          .catch(() => {});
      }
    };

    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, []);

  const handleSignInGoogle = useCallback(async () => {
    if (isDebugSandboxActive()) {
      showTimedToast('Rechargez la page (F5) pour quitter le mode Debug et vous reconnecter.', 3000);
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showTimedToast(
        lang === 'fr'
          ? 'Connexion impossible hors ligne · ta sauvegarde locale reste intacte.'
          : 'Sign-in unavailable offline · your local save remains safe.',
        3200
      );
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    try {
      const fb = await loadFirebaseClient();
      await fb.signInWithGooglePopup();
      showTimedToast(translate('googleSyncedToast'), 2400);
    } catch (err) {
      try {
        const fb = await loadFirebaseClient();
        setAuthError(fb.parseFirebaseAuthError(err, lang).message);
      } catch {
        setAuthError(
          lang === 'fr'
            ? 'Aucune connexion disponible (sauvegarde locale conservée).'
            : 'No connection available (local save preserved).'
        );
      }
    } finally {
      setAuthBusy(false);
    }
  }, [lang, showTimedToast]);

  const handleSignOutGoogle = useCallback(async () => {
    setAuthError(null);
    if (cloudSyncModPromise) {
      void loadCloudSync()
        .then((cs) => cs.resetCloudSyncSessionState())
        .catch(() => {});
    }
    try {
      const fb = await loadFirebaseClient();
      await fb.signOutGoogle();
    } catch {
      // Ignore sign out errors
    }
  }, []);

  const handleSyncCloudNow = useCallback(async () => {
    if (isDebugSandboxActive()) {
      showTimedToast(
        lang === 'fr'
          ? 'Synchronisation désactivée en mode Debug (F5 pour rejouer normalement).'
          : 'Cloud sync disabled in Debug mode (press F5 to play normally).',
        2800
      );
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showTimedToast(
        lang === 'fr'
          ? 'Hors connexion · progression enregistrée localement, synchro à la reconnexion.'
          : 'Offline · progress saved locally, will sync when back online.',
        3200
      );
      return;
    }
    const user = cloudUserRef.current;
    if (!user) return;
    try {
      const [cs, fb] = await Promise.all([loadCloudSync(), loadFirebaseClient()]);
      try {
        const res = await cs.syncProfileAndLeaderboard({
          user,
          progression: progressionRef.current,
          career: careerRef.current,
          merits: meritsRef.current,
          weaponTree: weaponTreeRef.current,
          codex: codexRef.current,
          arenaId: progressionRef.current.selectedArena,
        });
        if (res.synced) {
          setAuthError(null);
          showTimedToast(translate('googleSyncedToast'), 2200);
        } else if (res.reason === 'cooldown') {
          showTimedToast(
            lang === 'fr'
              ? `Anti-spam actif · Patientez ${res.cooldownRemainingSec}s`
              : `Quota guard · Wait ${res.cooldownRemainingSec}s`,
            2000
          );
        } else if (res.reason === 'unchanged') {
          setAuthError(null);
          showTimedToast(
            lang === 'fr' ? 'Profil déjà à jour sur le Cloud' : 'Cloud profile already up to date',
            1800
          );
        }
      } catch (err) {
        setAuthError(fb.formatFirestoreErrorForUser(err, lang));
      }
    } catch {
      setAuthError(
        lang === 'fr'
          ? 'Synchronisation indisponible hors ligne (sauvegarde locale conservée).'
          : 'Sync unavailable offline (local save preserved).'
      );
    }
  }, [showTimedToast, lang]);

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      setIsTouchDevice(window.matchMedia('(pointer: coarse)').matches);
    }
  }, []);

  useEffect(() => {
    if (!activeGuidedRun || guidedControlStartMs <= 0 || hud?.hasMoved) {
      setShowMoveHint(false);
      return;
    }
    const elapsedSinceControl = performance.now() - guidedControlStartMs;
    const remaining = Math.max(0, 4000 - elapsedSinceControl);
    const timer = window.setTimeout(() => {
      if (engineRef.current && !engineRef.current.hasPlayerMoved) {
        setShowMoveHint(true);
      }
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [activeGuidedRun, guidedControlStartMs, hud?.hasMoved]);

  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.screenShakeEnabled = screenShakeEnabled;
    }
  }, [screenShakeEnabled]);

  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.setSeasonalDecorEnabled(seasonalDecorEnabled);
    }
  }, [seasonalDecorEnabled]);

  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.setCameraMode(cameraMode);
    }
  }, [cameraMode]);

  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.setCombatClarity(combatClarity);
    }
  }, [combatClarity]);

  useEffect(() => {
    const renderer = rendererRef.current;
    const myStyle: MapStyleId = progression.selectedMapStyle ?? 'default';
    const liveSess = coopLobbySessionRef.current;
    const curUser = effectiveCloudUserRef.current;
    const isLobbyHost = Boolean(
      status === 'COOP_LOBBY' && liveSess && curUser && liveSess.room.hostUid === curUser.uid
    );
    const isCoopGuest =
      (status === 'COOP_LOBBY' && !isLobbyHost) ||
      Boolean(activeConfig.coop && !activeConfig.coop.isHost);
    if (renderer) {
      renderer.setMapStyle(isCoopGuest && coopHostMapStyle ? coopHostMapStyle : myStyle);
    }
    if (isLobbyHost && liveSess) {
      coopLobbyTwRef.current?.sendHostSignal({
        runState: 'lobby',
        seed: liveSess.room.seed,
        arenaId: liveSess.room.arenaId,
        mapStyleId: myStyle,
        elapsedSec: 0,
      });
    }
  }, [progression.selectedMapStyle, coopHostMapStyle, status, activeConfig.coop]);

  const unreadNewsCount = useMemo(
    () => getUnreadNewsCount(progression.claimedNewsIds, progression.seenNewsIds),
    [progression.claimedNewsIds, progression.seenNewsIds]
  );

  const unclaimedGiftCount = useMemo(
    () => getUnclaimedGiftCount(progression.claimedNewsIds),
    [progression.claimedNewsIds]
  );

  const openNewsInbox = useCallback(() => {
    gameAudio.playUiModal(true);
    setMobileDimOpen(false);
    setArenaModalOpen(false);
    setCubeStudioOpen(false);
    setRoadmapOpen(false);
    setNewsOpen(true);
    const visibleIds = getVisibleNewsEntries(progression.claimedNewsIds).map((e) => e.id);
    setProgression((prev) =>
      saveProgressionStore({
        ...prev,
        seenNewsIds: Array.from(new Set([...(prev.seenNewsIds ?? []), ...visibleIds])),
      })
    );
  }, [progression.claimedNewsIds]);

  const handleClaimNewsReward = useCallback(
    (entry: NewsEntry) => {
      if (!entry.rewards) return;
      const alreadyClaimed = (progression.claimedNewsIds ?? []).includes(entry.id);
      if (alreadyClaimed) return;

      const rewardPolygons = Math.max(0, Math.floor(entry.rewards.polygons || 0));
      if (rewardPolygons > 0) {
        setMerits((prev) =>
          saveMeritStore({
            ...prev,
            killBank: prev.killBank + rewardPolygons,
          })
        );
      }

      const ownedSet = new Set<string>(progression.purchasedCosmetics ?? []);
      if (entry.rewards.mapStyleId) {
        ownedSet.add(getCosmeticKey('style', entry.rewards.mapStyleId));
      }
      if (entry.rewards.tesseractColorId) {
        ownedSet.add(getCosmeticKey('color', entry.rewards.tesseractColorId));
      }
      if (entry.rewards.tesseractMaterialId) {
        ownedSet.add(getCosmeticKey('material', entry.rewards.tesseractMaterialId));
      }
      if (entry.rewards.energyColorId) {
        ownedSet.add(getCosmeticKey('energy', entry.rewards.energyColorId));
      }
      if (entry.rewards.titleId) {
        ownedSet.add(`title:${entry.rewards.titleId}`);
      }
      if (entry.rewards.bannerColorId) {
        ownedSet.add(`banner:${entry.rewards.bannerColorId}`);
      }

      if ((entry.rewards.prismShards ?? 0) > 0 || entry.rewards.coreArchetypeId) {
        setV4Store((prev) => {
          let next = prev;
          if ((entry.rewards?.prismShards ?? 0) > 0) {
            next = awardPrismShards(next, entry.rewards!.prismShards!);
          }
          if (entry.rewards?.coreArchetypeId) {
            const arch = V4_CORE_ARCHETYPES[entry.rewards.coreArchetypeId];
            if (arch) {
              const rarity = entry.rewards.coreRarity ?? 'epic';
              const rarityMult = rarity === 'mythic' ? 1.55 : rarity === 'epic' ? 1.32 : rarity === 'rare' ? 1.15 : 1.0;
              const giftedCore: V4CoreInstance = {
                id: `og_core_${entry.id}`,
                archetypeId: arch.id,
                rarity,
                level: 1,
                positiveStat: arch.positiveStat,
                positiveBase: Number((arch.positiveBaseCommon * rarityMult).toFixed(3)),
                tradeoffStat: arch.tradeoffStat,
                tradeoffValue: arch.tradeoffValue,
              };
              if (!next.cores.some((c) => c.id === giftedCore.id)) {
                next = addCoreToStore(next, giftedCore);
              }
            }
          }
          saveV4MetaStore(next);
          return next;
        });
      }

      const nextProg = saveProgressionStore({
        ...progression,
        purchasedCosmetics: Array.from(ownedSet),
        claimedNewsIds: Array.from(new Set([...(progression.claimedNewsIds ?? []), entry.id])),
        seenNewsIds: Array.from(new Set([...(progression.seenNewsIds ?? []), entry.id])),
      });
      setProgression(nextProg);
      showTimedToast(
        entry.id === OG_RESET_NEWS_ID
          ? lang === 'fr'
            ? `Pack OG réclamé : +${rewardPolygons.toLocaleString('fr-FR')} ◆ · +${entry.rewards.prismShards ?? 0} Éclats · Matrix OG [GLITCH] !`
            : `OG Pack claimed: +${rewardPolygons.toLocaleString('en-US')} ◆ · +${entry.rewards.prismShards ?? 0} Shards · OG Matrix [GLITCH]!`
          : lang === 'fr'
            ? `Cadeau réclamé : +${rewardPolygons.toLocaleString('fr-FR')} ◆ · Style Noël · Tesseract Rouge`
            : `Gift claimed: +${rewardPolygons.toLocaleString('en-US')} ◆ · Christmas Style · Red Tesseract`,
        4500
      );
    },
    [progression, lang, showTimedToast]
  );

  const handleEquipOgMatrixPack = useCallback(() => {
    setProgression((prev) =>
      saveProgressionStore({
        ...prev,
        selectedMapStyle: OG_MATRIX_MAP_STYLE,
        selectedTesseractMaterial: OG_MATRIX_MATERIAL,
        selectedEnergyColor: OG_MATRIX_GLOW,
        selectedTitleId: OG_TITLE_ID,
        selectedBannerColorId: OG_BANNER_ID,
      })
    );
    setNewsOpen(false);
    showTimedToast(
      lang === 'fr'
        ? 'Pack OG Matrix [GLITCH] équipé (Map, Skin, Glow, Titre & Bannière) !'
        : 'OG Matrix [GLITCH] Pack equipped (Map, Skin, Glow, Title & Banner)!',
      3200
    );
  }, [lang, showTimedToast]);

  const handleEquipChristmasPack = useCallback(() => {
    setProgression((prev) =>
      saveProgressionStore({
        ...prev,
        selectedMapStyle: RESET_GIFT_MAP_STYLE,
        selectedTesseractColor: RESET_GIFT_RED_COLOR,
      })
    );
    setNewsOpen(false);
    showTimedToast(
      lang === 'fr' ? 'Style Noël & Tesseract Rouge équipés !' : 'Christmas Style & Red Tesseract equipped!',
      2800
    );
  }, [lang, showTimedToast]);

  const handleResetAccount = useCallback(() => {
    cleanupActiveCoop();
    clearAllAccountDataStorage();
    activePointerIdRef.current = null;
    engineRef.current?.clearKeys();
    engineRef.current?.endPointer();
    engineRef.current = null;
    setHud(null);
    setChoices([]);
    setPendingEvolution(null);
    pendingEvolutionRef.current = null;
    setActiveGuidedRun(false);
    setGuidedControlStartMs(0);
    setShowMoveHint(false);
    lastHasMovedRef.current = false;
    introHandoffStartedRef.current = false;
    introControlUnlockedRef.current = false;
    introAudioDirectorRef.current.reset();

    const freshProg = loadProgressionStore();
    const freshMissions = resetMissionStore();
    missionStoreRef.current = freshMissions;
    setMissionStore(freshMissions);
    setRunMissionOutcome(null);
    setProgression(freshProg);
    setCareer(loadCareer());
    setCodex(loadCodex());
    setMerits(loadMeritStore());
    setWeaponTree(loadWeaponTreeStore());
    setScreenShakeEnabled(true);
    setCameraMode('dynamic');
    saveCameraMode('dynamic');
    const freshSeed = generateDimensionWord();
    setDimensionInput(freshSeed);
    setIsCustomSeed(false);
    seedConsumedRef.current = false;
    setCopiedRunSeed(false);
    setSelectedWeapon('lance');
    if (rendererRef.current) {
      rendererRef.current.screenShakeEnabled = true;
      rendererRef.current.setCameraMode('dynamic');
    }
    setActiveConfig(
      buildRunConfig(freshSeed, 'lance', 'auto', undefined, {
        arenaId: freshProg.selectedArena,
        tesseractColorId: freshProg.selectedTesseractColor,
        tesseractMaterialId: freshProg.selectedTesseractMaterial,
        energyColorId: freshProg.selectedEnergyColor,
        enchantEnabled: freshProg.enchantEnabled,
        enchantColorId: freshProg.selectedEnchantColor,
      })
    );
    setSettingsOpen(false);
    setArenaModalOpen(false);
    setCubeStudioOpen(false);
    setCodexOpen(false);
    setRoadmapOpen(false);
    setMenuExiting(false);
    if (deathFlashRef.current) deathFlashRef.current.style.opacity = '0';
    statusRef.current = 'INTRO_CURTAIN';
    setStatus('INTRO_CURTAIN');
    gameAudio.playUiModal(false);
  }, [cleanupActiveCoop]);

  const effectiveMissionTier = missionStore.completedTier;
  const effectiveCompatLevel = useMemo(
    () => getCompatLevelForMissionTier(effectiveMissionTier),
    [effectiveMissionTier]
  );
  const meritBonuses = useMemo(
    () => computeMeritBonuses(merits, effectiveCompatLevel),
    [merits, effectiveCompatLevel]
  );
  const unseenInfo = useMemo(
    () => computeUnseenUnlockInfo(progression, codex, effectiveMissionTier),
    [progression, codex, effectiveMissionTier]
  );
  const claimableMissionTiers = useMemo(
    () => getClaimableMissionTiers(missionStore),
    [missionStore]
  );
  const claimableRoadmapCount = claimableMissionTiers.length;

  const acknowledgeUnlockKeys = useCallback((keys: string[]) => {
    if (keys.length === 0) return;
    setProgression((prev) => markUnlockKeysSeen(prev, keys));
  }, []);

  const safeSelectedArena = useMemo(() => {
    const def = getSpawnArenaDef(progression.selectedArena);
    return effectiveCompatLevel >= def.unlockLevel ? def.id : 'base';
  }, [progression.selectedArena, effectiveCompatLevel]);

  const previewConfig = useMemo(
    () =>
      buildRunConfig(dimensionInput, selectedWeapon, regimeOverride, meritBonuses, {
        arenaId: safeSelectedArena,
        tesseractColorId: progression.selectedTesseractColor,
        tesseractMaterialId: progression.selectedTesseractMaterial,
        energyColorId: progression.selectedEnergyColor,
        enchantEnabled: progression.enchantEnabled,
        enchantColorId: progression.selectedEnchantColor,
        missionTier: Math.min(30, missionStore.completedTier + 1),
      }),
    [
      dimensionInput,
      selectedWeapon,
      regimeOverride,
      meritBonuses,
      safeSelectedArena,
      progression.selectedTesseractColor,
      progression.selectedTesseractMaterial,
      progression.selectedEnergyColor,
      progression.enchantEnabled,
      progression.selectedEnchantColor,
      missionStore.completedTier,
    ]
  );

  const previewBiomeRef = useRef(previewConfig.biome);
  previewBiomeRef.current = previewConfig.biome;
  const previewArenaSeedRef = useRef(hashDimensionWord(previewConfig.dimensionWord));
  previewArenaSeedRef.current = hashDimensionWord(previewConfig.dimensionWord);
  const previewPlayerScaleRef = useRef(meritBonuses.playerScale);
  previewPlayerScaleRef.current = meritBonuses.playerScale;

  const activeConstellationSkillRef = useRef<string | null>(null);
  const activeConstellationWeaponRef = useRef<WeaponId | null>(null);
  const sanctuaryAvatarRef = useRef<SanctuaryAvatarState>({
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    heading: 0,
    moveAmt: 0,
  });
  const sanctuaryShrineRef = useRef<SanctuaryShrineRuntimeState>({
    x: 0,
    z: -7.5,
    destroyed: Boolean(merits.shrineDestroyed || areAllMeritsCrafted(merits)),
    forgingTimer: 0,
    forgingDuration: 0.8,
    forgingTierHex: 0x10b981,
    shatterTimer: 0,
    shatterDuration: 1.9,
    pendingShatter: false,
    isNear: false,
    ejectCooldown: 0,
    ejectQueue: [],
    drops: [],
  });

  const constellationNodesRef = useRef<
    Array<{
      worldX: number;
      worldY: number;
      worldZ: number;
      powerUnits: number;
      isActive?: boolean;
      isUnlocked?: boolean;
    }>
  >([]);
  constellationNodesRef.current = useMemo(
    () =>
      MERIT_SKILL_ORDER.map((id) => ({
        worldX: MERIT_SKILLS[id].worldX,
        worldY: MERIT_SKILLS[id].worldY ?? 1.65,
        worldZ: MERIT_SKILLS[id].worldZ,
        powerUnits: getSkillPowerUnits(merits.sockets[id]),
        isActive: activeConstellationSkillRef.current === id,
        isUnlocked: isConstellationSkillUnlocked(id, effectiveCompatLevel),
      })),
    [merits.sockets, effectiveCompatLevel]
  );

  const updateProgression = useCallback((patch: Partial<PlayerProgressionStore>) => {
    setProgression((prev) => saveProgressionStore({ ...prev, ...patch }));
  }, []);

  const handlePurchaseCosmetic = useCallback(
    (category: CosmeticCategory, id: string) => {
      const prevBank = merits.killBank;
      const res = purchaseCosmetic(progression, merits, category, id, effectiveMissionTier);
      if (res.bought) {
        const spent = Math.max(0, prevBank - res.meritStore.killBank);
        if (spent > 0) {
          emitPolygonSpendVfx({ cost: spent, color: '#FACC15' });
        }
        setProgression(res.progressionStore);
        setMerits(saveMeritStore(res.meritStore));
      }
    },
    [progression, merits, effectiveMissionTier]
  );

  const setStatusSynced = useCallback((next: GameStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const openConstellation = useCallback(
    (returnTo: 'TITLE_MENU' | 'GAME_OVER') => {
      gameAudio.playUiModal(true);
      constellationReturnRef.current = returnTo;
      setArenaModalOpen(false);
      setCubeStudioOpen(false);
      setRoadmapOpen(false);
      setMobileDimOpen(false);
      setStatusSynced('CONSTELLATION');
    },
    [setStatusSynced]
  );

  const closeConstellation = useCallback(() => {
    gameAudio.playUiModal(false);
    setStatusSynced(constellationReturnRef.current);
  }, [setStatusSynced]);

  const bankActiveRunKills = useCallback((engine: MonolithEngine | null) => {
    if (isDebugSandboxActive()) return;
    if (!engine || runKillsBankedRef.current || engine.kills <= 0) return;
    runKillsBankedRef.current = true;
    const runPolygonsBase = computeRunPolygons({
      kills: engine.kills,
      difficultyStars: engine.config.dimension.difficultyStars,
      regime: engine.config.dimension.regime,
    });
    const telemetry = engine.getRunMissionTelemetry();
    const polyMult = Math.max(1, telemetry.polygonMultiplier ?? 1);
    const runKills = Math.round(runPolygonsBase * polyMult);
    setMerits((prev) => addKillsToMeritBank(prev, runKills));
  }, []);

  const recordRunCompletion = useCallback(
    (engine: MonolithEngine) => {
      if (isDebugSandboxActive()) {
        setRunMissionOutcome(null);
        return;
      }
      bankActiveRunKills(engine);
      const snap = engine.getHudSnapshot();

      let nextProg = progressionRef.current;
      if (!runMissionsRecordedRef.current) {
        runMissionsRecordedRef.current = true;
        const { nextStore, outcome } = recordRunMissions(
          missionStoreRef.current,
          engine.getRunMissionTelemetry(),
          meritsRef.current,
          weaponTreeRef.current
        );
        missionStoreRef.current = nextStore;
        setMissionStore(nextStore);
        setRunMissionOutcome(outcome);
        nextProg = syncProgressionWithMissionTier(progressionRef.current, nextStore.completedTier);
        if (nextProg !== progressionRef.current) {
          progressionRef.current = nextProg;
          setProgression(nextProg);
        }

        // V4 Lot 1: Éclats de Prisme, Stèle des Contrats & Noyaux 4D drop
        const v4Telemetry = engine.getRunMissionTelemetry();
        let nextV4 = v4StoreRef.current;
        const rawShards = Math.max(0, v4Telemetry.prismShardsDropped ?? 0);
        const shardMult = Math.max(1, v4Telemetry.shardMultiplier ?? 1);
        const shardsEarned = Math.round(rawShards * shardMult);
        if (shardsEarned > 0) {
          nextV4 = awardPrismShards(nextV4, shardsEarned);
        }
        const prevClaimableV4 = nextV4.contracts.active.filter(
          (c) => !c.claimed && c.progress >= c.target,
        ).length;
        nextV4 = applyRunToV4Contracts(nextV4, v4Telemetry);
        const nextClaimableV4 = nextV4.contracts.active.filter(
          (c) => !c.claimed && c.progress >= c.target,
        ).length;
        const completedContracts = Math.max(0, nextClaimableV4 - prevClaimableV4);

        let coreDropped: V4CoreInstance | null = null;
        const runTier = engine.config.missionTier ?? 0;
        const rareBonus = v4Telemetry.rareDropBonus ?? 0;
        const eligibleForCoreDrop = snap.bossesDefeated >= 1 || snap.elapsedSec >= 180;
        if (eligibleForCoreDrop) {
          const dropChance = Math.min(
            0.95,
            (snap.bossesDefeated >= 1 ? 0.35 : 0.18) + runTier * 0.01 + rareBonus * 0.5,
          );
          if (Math.random() < dropChance) {
            const rolled = rollPrismCoreDrop(Math.random, runTier, rareBonus);
            const withCore = addCoreToStore(nextV4, rolled);
            if (withCore !== nextV4) {
              nextV4 = withCore;
              coreDropped = rolled;
            }
          }
        }
        v4StoreRef.current = nextV4;
        saveV4MetaStore(nextV4);
        setV4Store(nextV4);
        setLastRunV4Reward({ shardsEarned, coreDropped, completedContracts });
      }

      const prevCareer = careerRef.current;
      const arenaId = engine.config.arenaId;
      const prevArena = prevCareer.arenaBest?.[arenaId];
      const nextArenaBest: Partial<Record<SpawnArenaId, ArenaBestStat>> = {
        ...(prevCareer.arenaBest ?? {}),
        [arenaId]: {
          bestKills: Math.max(prevArena?.bestKills ?? 0, snap.kills),
          bestTimeSec: Math.max(prevArena?.bestTimeSec ?? 0, Math.floor(snap.elapsedSec)),
          bestBosses: Math.max(prevArena?.bestBosses ?? 0, snap.bossesDefeated),
          bestLevel: Math.max(1, Math.max(prevArena?.bestLevel ?? 1, snap.level)),
        },
      };
      const updatedCareer: CareerRecord = {
        bestTimeSec: Math.max(prevCareer.bestTimeSec, Math.floor(snap.elapsedSec)),
        bestKills: Math.max(prevCareer.bestKills, snap.kills),
        bestLevel: Math.max(prevCareer.bestLevel, snap.level),
        bestBosses: Math.max(prevCareer.bestBosses, snap.bossesDefeated),
        totalRuns: prevCareer.totalRuns + 1,
        totalKills: Math.max(prevCareer.bestKills, prevCareer.totalKills ?? 0) + snap.kills,
        totalPlayTimeSec:
          Math.max(prevCareer.bestTimeSec, prevCareer.totalPlayTimeSec ?? 0) +
          Math.floor(snap.elapsedSec),
        totalBosses: Math.max(prevCareer.bestBosses, prevCareer.totalBosses ?? 0) + snap.bossesDefeated,
        arenaBest: nextArenaBest,
      };
      saveCareer(updatedCareer);
      careerRef.current = updatedCareer;
      setCareer(updatedCareer);

      // Broadcast run pulse over TurboWarp WebSocket (0 Firestore cost)
      const activeUser = cloudUserRef.current;
      const runTag = activeUser?.displayName || activeUser?.email?.split('@')[0] || 'Geometer';
      const runUid = activeUser?.uid ?? `anon_${updatedCareer.totalRuns}`;
      void loadTurboWarp()
        .then(({ turboWarpRelay }) => {
          turboWarpRelay.connect(runTag);
          turboWarpRelay.publishRunPulse({
            uid: runUid,
            tag: runTag,
            level: nextProg.level,
            kills: snap.kills,
            durationSec: snap.elapsedSec,
            arenaId,
          });
        })
        .catch(() => {});

      const awakened = snap.weapons.filter((w) => w.isAwakened).map((w) => w.id);
      const activeSynIds = snap.synergies.filter((s) => s.active).map((s) => s.id);
      const nextCodex = mergeCodexDiscovery(
        codexRef.current,
        snap.encounteredEnemies,
        awakened,
        activeSynIds,
        engine.config.dimensionWord
      );
      codexRef.current = nextCodex;
      setCodex(nextCodex);

      // Sync once at GAME_OVER / Quit to Firestore when linked to a Google account (strict quota conservation)
      if (activeUser) {
        void loadCloudSync()
          .then((cs) =>
            cs.syncProfileAndLeaderboard({
              user: activeUser,
              progression: nextProg,
              career: updatedCareer,
              merits: meritsRef.current,
              weaponTree: weaponTreeRef.current,
              codex: nextCodex,
              arenaId,
              bypassCooldown: true,
            })
          )
          .catch(() => {
            // Non-blocking fallback
          });
      }
    },
    [bankActiveRunKills]
  );

  const finalizeActiveRunIfEligible = useCallback(
    (engine: MonolithEngine | null) => {
      if (!engine || isDebugSandboxActive()) return;
      if ((engine.elapsedSec >= 10 || engine.kills > 0) && !runMissionsRecordedRef.current) {
        recordRunCompletion(engine);
      } else {
        bankActiveRunKills(engine);
      }
    },
    [bankActiveRunKills, recordRunCompletion]
  );

  const startIntroCinematic = useCallback(
    (mode: 'first_launch' | 'settings_replay') => {
      finalizeActiveRunIfEligible(engineRef.current);
      cleanupActiveCoop();
      gameAudio.unlock();
      if (menuExitTimerRef.current !== null) {
        window.clearTimeout(menuExitTimerRef.current);
        menuExitTimerRef.current = null;
      }
      activePointerIdRef.current = null;
      engineRef.current?.clearKeys();
      engineRef.current?.endPointer();
      engineRef.current = null;
      setHud(null);
      setChoices([]);
      setPendingEvolution(null);
      pendingEvolutionRef.current = null;
      setSettingsOpen(false);
      setArenaModalOpen(false);
      setCubeStudioOpen(false);
      setCodexOpen(false);
      setRoadmapOpen(false);
      setMobileDimOpen(false);
      setMenuExiting(false);
      setActiveGuidedRun(false);
      setGuidedControlStartMs(0);
      setShowMoveHint(false);
      lastHasMovedRef.current = false;

      introModeRef.current = mode;
      introHandoffStartedRef.current = false;
      introControlUnlockedRef.current = false;
      showIntroSkipRef.current = false;
      setShowIntroSkip(false);
      introAudioDirectorRef.current.reset();
      introStartMsRef.current = performance.now();
      if (deathFlashRef.current) deathFlashRef.current.style.opacity = '0';
      setStatusSynced('INTRO_CINEMATIC');
    },
    [finalizeActiveRunIfEligible, cleanupActiveCoop, setStatusSynced]
  );

  const handleSkipIntro = useCallback(() => {
    if (statusRef.current !== 'INTRO_CINEMATIC') return;
    gameAudio.playUiClick();
    showIntroSkipRef.current = false;
    setShowIntroSkip(false);
    introAudioDirectorRef.current.reset();

    if (introModeRef.current === 'settings_replay') {
      setStatusSynced('TITLE_MENU');
      return;
    }

    // Fast-forward first_launch directly into playable guided run
    markIntroCompleted();
    const prog = progressionRef.current;
    const now = performance.now();
    const finishGuidedSkip = (EngineCtor: typeof MonolithEngine) => {
      if (!introHandoffStartedRef.current || !engineRef.current) {
        const guidedBonuses = computeMeritBonuses(meritsRef.current, prog.level);
        const cfg: RunConfig = {
          ...buildRunConfig('INFINITY', 'lance', 'auto', guidedBonuses, {
            arenaId: 'base',
            tesseractColorId: prog.selectedTesseractColor,
            tesseractMaterialId: prog.selectedTesseractMaterial,
            energyColorId: prog.selectedEnergyColor,
            enchantEnabled: prog.enchantEnabled,
            enchantColorId: prog.selectedEnchantColor,
          }),
          weaponTree: weaponTreeRef.current,
          firstRunGuided: true,
        };
        const guidedEngine = new EngineCtor(cfg);
        guidedEngine.shardBudgetScale =
          GRAPHICS_QUALITY_CONFIGS[graphicsQualityRef.current].engineShardScale;
        guidedEngine.suppressPlayerInput = false;
        syncEngineLang(guidedEngine, langRef.current);
        engineRef.current = guidedEngine;
        setDimensionInput(cfg.dimensionWord);
        setSelectedWeapon('lance');
        setActiveConfig(cfg);
        setRunMissionOutcome(null);
        setPendingEvolution(null);
        pendingEvolutionRef.current = null;
        runKillsBankedRef.current = false;
        runMissionsRecordedRef.current = false;
        const totalRerolls = 2 + guidedBonuses.extraRerolls;
        rerollsRef.current = totalRerolls;
        setRerollsLeft(totalRerolls);
        setChoices([]);
        setActiveGuidedRun(true);
        setShowMoveHint(false);
        lastHasMovedRef.current = false;
        setHud(guidedEngine.getHudSnapshot());
        setCodex((prev) =>
          mergeCodexDiscovery(prev, ['tetra_dart'], [], [], cfg.dimensionWord)
        );
        rendererRef.current?.beginSeamlessGameTransition(0.15);
        introHandoffStartedRef.current = true;
      } else if (engineRef.current) {
        engineRef.current.suppressPlayerInput = false;
      }
      introControlUnlockedRef.current = true;
      setGuidedControlStartMs(now);
      if (hudWrapperRef.current) hudWrapperRef.current.style.opacity = '1';
      setStatusSynced('PLAYING');
    };

    if (cachedMonolithEngineCtor) {
      finishGuidedSkip(cachedMonolithEngineCtor);
    } else {
      void loadMonolithEngine()
        .then((m) => finishGuidedSkip(m.MonolithEngine))
        .catch(() => {
          setWebglError('Échec du chargement du moteur de jeu. Recharge la page pour réessayer.');
        });
    }
  }, [setStatusSynced]);

  const startRun = useCallback(
    (
      wordOverride?: string,
      weaponOverride?: WeaponId,
      nextRegime?: DimensionRegime,
      coopOverride?: { coop: CoopRunConfig; arenaId?: SpawnArenaId; word?: string }
    ) => {
      finalizeActiveRunIfEligible(engineRef.current);
      // Only leave an old Firestore Co-op room if starting a Solo run or switching to a different room
      const switchingAwayFromRoom =
        !coopOverride?.coop ||
        (activeCoopRef.current !== null &&
          activeCoopRef.current.roomCode !== coopOverride.coop.roomCode);
      cleanupActiveCoop(switchingAwayFromRoom);
      gameAudio.unlock();
      const prog = progressionRef.current;
      const explicitWord = (coopOverride?.word ?? wordOverride ?? '').trim().toUpperCase();
      const inputWord = dimensionInput.trim().toUpperCase();
      const chosenWord =
        explicitWord ||
        (isCustomSeedRef.current && inputWord ? inputWord : '') ||
        (!seedConsumedRef.current && inputWord ? inputWord : '') ||
        generateDimensionWord();
      seedConsumedRef.current = true;
      setIsCustomSeed(false);
      setCopiedRunSeed(false);
      const candidateWeapon = weaponOverride ?? selectedWeapon;
      const effectiveCompatLv = getCompatLevelForMissionTier(missionStoreRef.current.completedTier);
      const chosenWeapon = isStarterWeaponUnlocked(candidateWeapon, effectiveCompatLv)
        ? candidateWeapon
        : 'lance';
      const chosenArena =
        coopOverride?.arenaId ??
        (effectiveCompatLv >= getSpawnArenaDef(prog.selectedArena).unlockLevel
          ? prog.selectedArena
          : 'base');
      const chosenRegime = nextRegime ?? regimeOverride;
      const cfg: RunConfig = {
        ...buildRunConfig(chosenWord, chosenWeapon, chosenRegime, meritBonuses, {
          arenaId: chosenArena,
          tesseractColorId: prog.selectedTesseractColor,
          tesseractMaterialId: prog.selectedTesseractMaterial,
          energyColorId: prog.selectedEnergyColor,
          enchantEnabled: prog.enchantEnabled,
          enchantColorId: prog.selectedEnchantColor,
          missionTier: Math.min(30, missionStoreRef.current.completedTier + 1),
        }),
        weaponTree: weaponTreeRef.current,
        killTierBonuses: computeKillTierBonuses(missionStoreRef.current.completedTier),
        runModifiers: v4StoreRef.current.selectedRunModifierIds,
        equippedCoreStats: aggregateEquippedCoreStats(v4StoreRef.current),
        arenaVariantStats: getArenaVariantDef(chosenArena).stats,
        mapStyleId: coopOverride?.coop
          ? coopOverride.coop.isHost
            ? (prog.selectedMapStyle ?? 'default')
            : (coopHostMapStyleRef.current ?? 'default')
          : (prog.selectedMapStyle ?? 'default'),
        coop: coopOverride?.coop,
      };
      setLastRunV4Reward(null);
      if (coopOverride?.coop) {
        const roomCtx = {
          roomCode: coopOverride.coop.roomCode,
          isHost: coopOverride.coop.isHost,
          seed: coopOverride.coop.seed,
        };
        activeCoopRef.current = roomCtx;
        setLastCoopRoom(roomCtx);
        setLastCoopSeed(coopOverride.coop.seed);
        if (coopOverride.coop.isHost) {
          coopHostMapStyleRef.current = null;
          setCoopHostMapStyle(null);
        }
        setAutoRejoinRoomCode(null);
        setLeaderboardOpen(false);
      } else {
        setLastCoopRoom(null);
        setLastCoopSeed(null);
        coopHostMapStyleRef.current = null;
        setCoopHostMapStyle(null);
      }

      setDimensionInput(cfg.dimensionWord);
      setActiveConfig(cfg);
      setArenaModalOpen(false);
      setCubeStudioOpen(false);
      setRoadmapOpen(false);
      setMobileDimOpen(false);
      setRunMissionOutcome(null);
      setPendingEvolution(null);
      pendingEvolutionRef.current = null;
      setActiveGuidedRun(false);
      setGuidedControlStartMs(0);
      setShowMoveHint(false);
      lastHasMovedRef.current = false;
      queuedCardPicksRef.current = 0;
      queuedDebugCardBumpsRef.current = 0;
      setQueuedCardPicks(0);
      setQueuedCardTotal(0);
      gameSpeedRef.current = 1;
      setGameSpeed(1);
      godModeRef.current = false;
      setGodMode(false);

      const fromTitleMenu = statusRef.current === 'TITLE_MENU';
      if (menuExitTimerRef.current !== null) {
        window.clearTimeout(menuExitTimerRef.current);
        menuExitTimerRef.current = null;
      }

      const launchWithEngine = (EngineCtor: typeof MonolithEngine) => {
        const engine = new EngineCtor(cfg);
        engine.shardBudgetScale =
          GRAPHICS_QUALITY_CONFIGS[graphicsQualityRef.current].engineShardScale;
        syncEngineLang(engine, langRef.current);
        engineRef.current = engine;
        runKillsBankedRef.current = false;
        runMissionsRecordedRef.current = false;
        const totalRerolls = 2 + meritBonuses.extraRerolls;
        rerollsRef.current = totalRerolls;
        setRerollsLeft(totalRerolls);
        setChoices([]);
        if (deathFlashRef.current) deathFlashRef.current.style.opacity = '0';
        if (hudWrapperRef.current) hudWrapperRef.current.style.opacity = '1';
        setHud(engine.getHudSnapshot());
        setCodex((prev) => mergeCodexDiscovery(prev, ['tetra_dart'], [], [], cfg.dimensionWord));

        rendererRef.current?.beginSeamlessGameTransition();
        if (fromTitleMenu) {
          setMenuExiting(true);
          menuExitTimerRef.current = window.setTimeout(() => {
            setMenuExiting(false);
            menuExitTimerRef.current = null;
          }, 440);
        } else {
          setMenuExiting(false);
        }
        setStatusSynced('PLAYING');
        gameAudio.playUiSelect();
      };

      const prepareAndLaunch = async () => {
        const renderer = rendererRef.current;
        if (renderer && !renderer.hasArenaPrepared(cfg.biome, cfg.arenaId)) {
          setPrepOverlay({
            title: translate('prepTitleArena'),
            step: translate('prepStepArena'),
            pct: 12,
          });
          try {
            await renderer.prepareArenaAssets(cfg.biome, cfg.arenaId, (pct) => {
              setPrepOverlay({
                title: translate('prepTitleArena'),
                step: translate('prepStepArena'),
                pct,
              });
            });
          } finally {
            setPrepOverlay(null);
          }
        }
        if (cachedMonolithEngineCtor) {
          launchWithEngine(cachedMonolithEngineCtor);
        } else {
          const m = await loadMonolithEngine();
          launchWithEngine(m.MonolithEngine);
        }
      };

      void prepareAndLaunch().catch((err) => {
        setPrepOverlay(null);
        const msg =
          isModuleImportError(err) || !(err instanceof Error)
            ? 'Échec du chargement du moteur de jeu. Recharge la page pour réessayer.'
            : err.message;
        setWebglError(msg);
      });
    },
    [
      finalizeActiveRunIfEligible,
      cleanupActiveCoop,
      dimensionInput,
      meritBonuses,
      regimeOverride,
      selectedWeapon,
      setStatusSynced,
    ]
  );

  const sendLobbyLocalPresence = useCallback((tw?: CoopTurboWarpSession | null) => {
    const sess = coopLobbySessionRef.current;
    const targetTw = tw ?? coopLobbyTwRef.current;
    if (!sess || !targetTw) return;
    const prog = progressionRef.current;
    const av = coopLobbyAvatarRef.current;
    const user = effectiveCloudUserRef.current;
    const activeEmote =
      coopLobbyLocalEmoteRef.current && Date.now() < coopLobbyLocalEmoteRef.current.untilMs
        ? coopLobbyLocalEmoteRef.current.emoteId
        : 0;
    targetTw.sendLobbyMovement({
      slot: sess.mySlot,
      pseudo: user?.displayName || `Voyageur-${sess.mySlot}`,
      x: av.x,
      z: av.z,
      vx: av.vx,
      vz: av.vz,
      heading: av.heading,
      accountLevel: prog.level,
      ready: coopLobbyReadyRef.current,
      tesseractColorId: prog.selectedTesseractColor,
      energyColorId: prog.selectedEnergyColor,
      tesseractMaterialId: prog.selectedTesseractMaterial,
      enchantEnabled: prog.enchantEnabled,
      enchantColorId: prog.selectedEnchantColor,
      lobbyEmote: activeEmote,
    });
  }, []);

  const buildMergedLobbyRoster = useCallback(
    (
      room: CoopLobbySessionData['room'],
      fsMembers: CoopMemberSnapshot[],
      remotes: RemotePlayerState[],
      mySlot: number
    ): CoopMemberSnapshot[] => {
      const user = effectiveCloudUserRef.current;
      const prog = progressionRef.current;
      const bySlot = new Map<number, CoopMemberSnapshot>();

      for (const m of fsMembers) {
        bySlot.set(m.slot, { ...m });
      }
      for (const rp of remotes) {
        if (!rp.connected) continue;
        const existing = bySlot.get(rp.slot);
        bySlot.set(rp.slot, {
          uid: existing?.uid || `tw-slot-${rp.slot}`,
          pseudo: rp.pseudo || existing?.pseudo || `Voyageur-${rp.slot}`,
          slot: rp.slot,
          tesseractColorId: rp.tesseractColorId || existing?.tesseractColorId || 'obsidian',
          energyColorId: rp.energyColorId || existing?.energyColorId || 'prism_classic',
          tesseractMaterialId: rp.tesseractMaterialId || existing?.tesseractMaterialId,
          enchantEnabled: rp.enchantEnabled ?? existing?.enchantEnabled,
          enchantColorId: rp.enchantColorId ?? existing?.enchantColorId,
          accountLevel: rp.accountLevel ?? existing?.accountLevel,
          ready: Boolean(rp.lobbyReady ?? existing?.ready),
        });
      }

      const existingMe = bySlot.get(mySlot);
      bySlot.set(mySlot, {
        uid: user?.uid || existingMe?.uid || `local-${mySlot}`,
        pseudo: user?.displayName || existingMe?.pseudo || `Voyageur-${mySlot}`,
        slot: mySlot,
        tesseractColorId: prog.selectedTesseractColor,
        energyColorId: prog.selectedEnergyColor,
        tesseractMaterialId: prog.selectedTesseractMaterial,
        enchantEnabled: prog.enchantEnabled,
        enchantColorId: prog.selectedEnchantColor,
        accountLevel: prog.level,
        ready: room.hostUid === user?.uid ? true : coopLobbyReadyRef.current,
      });

      return Array.from(bySlot.values()).sort((a, b) => a.slot - b.slot);
    },
    []
  );

  const startCoopCountdownAndLaunch = useCallback(
    (room: CoopLobbySessionData['room'], mySlot: number, seed?: number, arenaId?: SpawnArenaId) => {
      if (coopLaunchTimerRef.current !== null) return;
      const effectiveSeed = seed ?? room.seed;
      const effectiveArena = arenaId ?? room.arenaId;
      setCoopLaunchCountdown(3);
      gameAudio.playUiClick();

      let cd = 3;
      coopLaunchTimerRef.current = window.setInterval(() => {
        cd -= 1;
        if (cd > 0) {
          setCoopLaunchCountdown(cd);
          gameAudio.playUiSelect();
        } else {
          const liveSess = coopLobbySessionRef.current;
          const liveRoom = liveSess?.room ?? room;
          const liveMembers = buildMergedLobbyRoster(
            liveRoom,
            liveSess?.members ?? [],
            coopLobbyRemotesRef.current,
            mySlot
          );
          disposeLobbyResources();
          coopLobbySessionRef.current = null;
          setCoopLobbySession(null);
          coopLobbyRemotesRef.current = [];
          setCoopLobbyRemotes([]);
          const user = effectiveCloudUserRef.current;
          const isHost = Boolean(user && liveRoom.hostUid === user.uid);
          const coopConfig: CoopRunConfig = {
            roomCode: liveRoom.roomId,
            isHost,
            seed: effectiveSeed,
            slot: mySlot,
            pseudo: user?.displayName || `Voyageur-${mySlot}`,
            twChannelId: liveRoom.twChannelId || liveRoom.roomId,
            initialPlayerCount: Math.max(1, liveMembers.length),
            members: liveMembers,
          };
          startRun(liveRoom.dimensionWord || 'COOP', selectedWeapon, 'auto', {
            coop: coopConfig,
            arenaId: effectiveArena,
            word: liveRoom.dimensionWord || 'COOP',
          });
        }
      }, 1000);
    },
    [buildMergedLobbyRoster, disposeLobbyResources, selectedWeapon, startRun]
  );

  const enterCoopLobby = useCallback(
    (session: CoopLobbySessionData) => {
      cleanupActiveCoop(false);
      setHud(null);
      setCoopLobbyReady(false);
      coopLobbyReadyRef.current = false;
      coopLobbyRemotesRef.current = [];
      setCoopLobbyRemotes([]);
      coopHostMapStyleRef.current = null;
      setCoopHostMapStyle(null);
      setCoopLobbyTwStatus('connecting');
      coopLobbyPeerSmoothRef.current.clear();

      // Spawn each player on their dedicated pedestal around the central dais facing inward
      const slotAngle = ((Math.max(1, Math.min(9, session.mySlot)) - 1) / 9) * Math.PI * 2;
      const spawnX = Math.cos(slotAngle) * 8.5;
      const spawnZ = Math.sin(slotAngle) * 8.5;
      coopLobbyAvatarRef.current = {
        x: spawnX,
        z: spawnZ,
        vx: 0,
        vz: 0,
        heading: Math.atan2(-spawnX, -spawnZ),
        moveAmt: 0,
        lastSentMs: 0,
      };

      const curUser = effectiveCloudUserRef.current;
      const roomCtx = {
        roomCode: session.room.roomId,
        isHost: Boolean(curUser && session.room.hostUid === curUser.uid),
        seed: session.room.seed,
      };
      activeCoopRef.current = roomCtx;
      setLastCoopRoom(roomCtx);
      setLastCoopSeed(session.room.seed);
      coopLobbySessionRef.current = session;
      setCoopLobbySession(session);
      setStatusSynced('COOP_LOBBY');

      // Live Firestore room + members subscription so Host & Guest never desync (1/9 vs 2/9)
      void loadCloudSync()
        .then(({ subscribeToV2Room }) => {
          if (statusRef.current !== 'COOP_LOBBY') return;
          if (coopLobbySessionRef.current?.room.roomId !== session.room.roomId) return;
          const unsub = subscribeToV2Room({
            roomCode: session.room.roomId,
            onRoom: (nextRoom) => {
              if (statusRef.current !== 'COOP_LOBBY') return;
              if (!nextRoom || nextRoom.status === 'closed') {
                disposeLobbyResources();
                activeCoopRef.current = null;
                coopLobbySessionRef.current = null;
                setCoopLobbySession(null);
                coopLobbyRemotesRef.current = [];
                setCoopLobbyRemotes([]);
                setStatusSynced('TITLE_MENU');
                showTimedToast('Le salon a été fermé par l’hôte.', 3200);
                return;
              }
              setCoopLobbySession((prev) => {
                if (!prev || prev.room.roomId !== nextRoom.roomId) return prev;
                const updated = { ...prev, room: { ...prev.room, ...nextRoom } };
                coopLobbySessionRef.current = updated;
                return updated;
              });
              setLastCoopSeed(nextRoom.seed);
              if (nextRoom.status === 'open') {
                coopIgnoredStaleSeedRef.current = null;
              } else if (nextRoom.status === 'in_game' && coopLaunchTimerRef.current === null) {
                if (
                  coopIgnoredStaleSeedRef.current !== null &&
                  nextRoom.seed === coopIgnoredStaleSeedRef.current
                ) {
                  return;
                }
                const liveSess = coopLobbySessionRef.current;
                if (liveSess) {
                  startCoopCountdownAndLaunch(nextRoom, liveSess.mySlot, nextRoom.seed, nextRoom.arenaId);
                }
              }
            },
            onMembers: (members) => {
              if (statusRef.current !== 'COOP_LOBBY') return;
              setCoopLobbySession((prev) => {
                if (!prev || prev.room.roomId !== session.room.roomId) return prev;
                const updated = { ...prev, members };
                coopLobbySessionRef.current = updated;
                return updated;
              });
            },
            onError: () => {
              // Keep TurboWarp relay lobby alive even if Firestore subscription hiccups
            },
          });
          coopLobbyUnsubRef.current = unsub;
        })
        .catch(() => {});

      void loadTurboWarp().then(({ CoopTurboWarpSession }) => {
        if (statusRef.current !== 'COOP_LOBBY') return;
        if (coopLobbySessionRef.current?.room.roomId !== session.room.roomId) return;
        const tw = new CoopTurboWarpSession({
          roomCode: session.room.roomId,
          twChannelId: session.room.twChannelId || session.room.roomId,
          localSlot: session.mySlot,
          userTag: effectiveCloudUserRef.current?.displayName || `Voyageur-${session.mySlot}`,
        });
        tw.setCallbacks({
          onStatusChange: (st) => {
            setCoopLobbyTwStatus(st);
            if (st === 'connected') {
              sendLobbyLocalPresence(tw);
              const liveSess = coopLobbySessionRef.current;
              const user = effectiveCloudUserRef.current;
              if (liveSess && user && liveSess.room.hostUid === user.uid) {
                tw.sendHostSignal({
                  runState: 'lobby',
                  seed: liveSess.room.seed,
                  arenaId: liveSess.room.arenaId,
                  mapStyleId: progressionRef.current.selectedMapStyle ?? 'default',
                  elapsedSec: 0,
                });
              }
            }
          },
          onLobbyPeerUpdate: (peers) => {
            const snapshot = [...peers];
            coopLobbyRemotesRef.current = snapshot;
            setCoopLobbyRemotes(snapshot);
          },
          onLobbyEmote: (slot, emoteId) => {
            gameAudio.playUiSelect();
            flashLobbyEmote(slot, emoteId);
          },
          onHostSignal: (sig) => {
            const liveSess = coopLobbySessionRef.current;
            if (!liveSess) return;
            const user = effectiveCloudUserRef.current;
            const isHost = Boolean(user && liveSess.room.hostUid === user.uid);
            if (!isHost && sig.mapStyleId) {
              coopHostMapStyleRef.current = sig.mapStyleId;
              setCoopHostMapStyle(sig.mapStyleId);
            }
            if (sig.runState === 'in_game') {
              if (
                coopIgnoredStaleSeedRef.current !== null &&
                sig.seed === coopIgnoredStaleSeedRef.current
              ) {
                return;
              }
              startCoopCountdownAndLaunch(liveSess.room, liveSess.mySlot, sig.seed, sig.arenaId);
            } else if (sig.runState === 'lobby') {
              coopIgnoredStaleSeedRef.current = null;
              setCoopLobbySession((prev) => {
                if (!prev) return prev;
                const updated = {
                  ...prev,
                  room: {
                    ...prev.room,
                    seed: sig.seed > 0 ? sig.seed : prev.room.seed,
                    arenaId: sig.arenaId || prev.room.arenaId,
                  },
                };
                coopLobbySessionRef.current = updated;
                return updated;
              });
            }
          },
        });
        tw.connect();
        coopLobbyTwRef.current = tw;
        sendLobbyLocalPresence(tw);

        if (roomCtx.isHost) {
          tw.sendHostSignal({
            runState: 'lobby',
            seed: session.room.seed,
            arenaId: session.room.arenaId,
            mapStyleId: progressionRef.current.selectedMapStyle ?? 'default',
            elapsedSec: 0,
          });
        }

        // Keep presence fresh even when standing still so peers never expire after 25s
        coopLobbyPresenceTimerRef.current = window.setInterval(() => {
          if (statusRef.current === 'COOP_LOBBY') {
            sendLobbyLocalPresence(tw);
          }
        }, 2400);
      }).catch(() => {});
    },
    [
      cleanupActiveCoop,
      disposeLobbyResources,
      flashLobbyEmote,
      sendLobbyLocalPresence,
      setStatusSynced,
      showTimedToast,
      startCoopCountdownAndLaunch,
    ]
  );

  const handleToggleCoopLobbyReady = useCallback(() => {
    const sess = coopLobbySessionRef.current;
    if (!sess) return;
    const next = !coopLobbyReadyRef.current;
    coopLobbyReadyRef.current = next;
    setCoopLobbyReady(next);
    gameAudio.playUiSelect();
    sendLobbyLocalPresence();

    const user = effectiveCloudUserRef.current;
    if (user) {
      const prog = progressionRef.current;
      void loadCloudSync()
        .then((cs) =>
          cs.toggleV2MemberReady({
            user,
            roomCode: sess.room.roomId,
            slot: sess.mySlot,
            pseudo: user.displayName || `Voyageur-${sess.mySlot}`,
            ready: next,
            tesseractColorId: prog.selectedTesseractColor,
            energyColorId: prog.selectedEnergyColor,
          })
        )
        .catch(() => {});
    }
  }, [sendLobbyLocalPresence]);

  const handleLeaveCoopLobby = useCallback(() => {
    const sess = coopLobbySessionRef.current;
    if (!sess) return;
    gameAudio.playUiModal(false);
    coopLobbyTwRef.current?.clearLobbyPresence(sess.mySlot);
    disposeLobbyResources();
    const user = effectiveCloudUserRef.current;
    if (user) {
      const leavePayload = {
        user,
        roomCode: sess.room.roomId,
        isHost: sess.room.hostUid === user.uid,
      };
      void loadCloudSync()
        .then((cs) => cs.leaveV2Room(leavePayload))
        .catch(() => {});
    }
    activeCoopRef.current = null;
    coopLobbySessionRef.current = null;
    setCoopLobbySession(null);
    coopLobbyRemotesRef.current = [];
    setCoopLobbyRemotes([]);
    coopHostMapStyleRef.current = null;
    setCoopHostMapStyle(null);
    setHud(null);
    setStatusSynced('TITLE_MENU');
  }, [disposeLobbyResources, setStatusSynced]);

  const handleHostUpdateArena = useCallback((arenaId: SpawnArenaId) => {
    const sess = coopLobbySessionRef.current;
    const user = effectiveCloudUserRef.current;
    if (!sess || !user || sess.room.hostUid !== user.uid) return;
    gameAudio.playUiSelect();
    setCoopLobbySession((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, room: { ...prev.room, arenaId } };
      coopLobbySessionRef.current = updated;
      return updated;
    });
    coopLobbyTwRef.current?.sendHostSignal({
      runState: 'lobby',
      seed: sess.room.seed,
      arenaId,
      mapStyleId: progressionRef.current.selectedMapStyle ?? 'default',
      elapsedSec: 0,
    });
    void loadCloudSync()
      .then((cs) => cs.updateV2RoomAsHost({ roomCode: sess.room.roomId, arenaId }))
      .catch(() => {});
  }, []);

  const handleHostRandomizeSeed = useCallback(() => {
    const sess = coopLobbySessionRef.current;
    const user = effectiveCloudUserRef.current;
    if (!sess || !user || sess.room.hostUid !== user.uid) return;
    gameAudio.playUiClick();
    const freshWord = generateDimensionWord();
    const freshSeed = Math.max(100000, hashDimensionWord(freshWord) % 899999 + 100000);
    setCoopLobbySession((prev) => {
      if (!prev) return prev;
      const updated = {
        ...prev,
        room: { ...prev.room, seed: freshSeed, dimensionWord: freshWord },
      };
      coopLobbySessionRef.current = updated;
      return updated;
    });
    setLastCoopSeed(freshSeed);
    coopLobbyTwRef.current?.sendHostSignal({
      runState: 'lobby',
      seed: freshSeed,
      arenaId: sess.room.arenaId,
      mapStyleId: progressionRef.current.selectedMapStyle ?? 'default',
      elapsedSec: 0,
    });
    void loadCloudSync()
      .then((cs) =>
        cs.updateV2RoomAsHost({
          roomCode: sess.room.roomId,
          seed: freshSeed,
          dimensionWord: freshWord,
        })
      )
      .catch(() => {});
  }, []);

  const handleHostLaunchMatch = useCallback(() => {
    const sess = coopLobbySessionRef.current;
    const user = effectiveCloudUserRef.current;
    if (!sess || !user || sess.room.hostUid !== user.uid) return;
    if (coopLaunchTimerRef.current !== null) return;
    const liveMembers = buildMergedLobbyRoster(
      sess.room,
      sess.members,
      coopLobbyRemotesRef.current,
      sess.mySlot
    );
    const unreadyGuests = liveMembers.filter((m) => m.uid !== sess.room.hostUid && !m.ready);
    if (unreadyGuests.length > 0) {
      showTimedToast(`En attente de ${unreadyGuests.length} joueur(s) prêt(s)`, 2200);
      return;
    }
    coopIgnoredStaleSeedRef.current = null;
    coopLobbyTwRef.current?.sendHostSignal({
      runState: 'in_game',
      seed: sess.room.seed,
      arenaId: sess.room.arenaId,
      mapStyleId: progressionRef.current.selectedMapStyle ?? 'default',
      elapsedSec: 0,
    });
    void loadCloudSync()
      .then((cs) =>
        cs.updateV2RoomAsHost({
          roomCode: sess.room.roomId,
          status: 'in_game',
          seed: sess.room.seed,
          arenaId: sess.room.arenaId,
          playerCount: Math.max(1, liveMembers.length),
        })
      )
      .catch(() => {});
    startCoopCountdownAndLaunch(sess.room, sess.mySlot, sess.room.seed, sess.room.arenaId);
  }, [buildMergedLobbyRoster, showTimedToast, startCoopCountdownAndLaunch]);

  const handleTriggerLobbyEmote = useCallback(
    (emoteId: number) => {
      const sess = coopLobbySessionRef.current;
      if (!sess) return;
      gameAudio.playUiSelect();
      coopLobbyLocalEmoteRef.current = { emoteId, untilMs: Date.now() + 450 };
      flashLobbyEmote(sess.mySlot, emoteId);
      sendLobbyLocalPresence();
    },
    [flashLobbyEmote, sendLobbyLocalPresence]
  );

  const advanceQueuedCardsOrResume = useCallback(
    (engine: MonolithEngine) => {
      if (queuedCardPicksRef.current > 0) {
        const nextRemaining = queuedCardPicksRef.current - 1;
        queuedCardPicksRef.current = nextRemaining;
        setQueuedCardPicks(nextRemaining);
        if (queuedDebugCardBumpsRef.current > 0) {
          queuedDebugCardBumpsRef.current -= 1;
          if (!engine.config.coop) {
            engine.debugIncrementLevel();
          }
        }
        const nextRolled = engine.rollChoices();
        if (nextRolled.length > 0) {
          setChoices(nextRolled);
          setHud(engine.getHudSnapshot());
          setStatusSynced('LEVEL_UP');
          return;
        }
        // Arsenal completely maxed out — finish cascade cleanly
        queuedCardPicksRef.current = 0;
        queuedDebugCardBumpsRef.current = 0;
        setQueuedCardPicks(0);
        setQueuedCardTotal(0);
      } else {
        queuedDebugCardBumpsRef.current = 0;
        setQueuedCardTotal(0);
      }
      engine.setCoopLevelUpShield(false);
      setHud(engine.getHudSnapshot());
      setStatusSynced('PLAYING');
    },
    [setStatusSynced]
  );

  const handleSelectChoice = useCallback(
    (choice: UpgradeChoice) => {
      const engine = engineRef.current;
      if (!engine || statusRef.current !== 'LEVEL_UP' || pendingEvolutionRef.current) return;
      gameAudio.playUiSelect();
      engine.applyUpgrade(choice);
      setChoices([]);
      if (engine.pendingEvolution) {
        const nextEvo: PendingEvolution = { ...engine.pendingEvolution };
        pendingEvolutionRef.current = nextEvo;
        setPendingEvolution(nextEvo);
        setHud(engine.getHudSnapshot());
        return;
      }
      advanceQueuedCardsOrResume(engine);
    },
    [advanceQueuedCardsOrResume]
  );

  const handleSelectVariant = useCallback(
    (variantId: WeaponVariantId) => {
      const engine = engineRef.current;
      const pending = pendingEvolutionRef.current ?? engine?.pendingEvolution;
      if (!engine || !pending || pending.tier !== 'variant' || statusRef.current !== 'LEVEL_UP') return;
      if (!isVariantUnlocked(weaponTreeRef.current, variantId)) return;
      engine.selectWeaponVariant(pending.weaponId, variantId);
      pendingEvolutionRef.current = null;
      setPendingEvolution(null);
      gameAudio.playVariantUnlockRun();
      advanceQueuedCardsOrResume(engine);
    },
    [advanceQueuedCardsOrResume]
  );

  const handleSkipVariant = useCallback(() => {
    const engine = engineRef.current;
    const pending = pendingEvolutionRef.current ?? engine?.pendingEvolution;
    if (!engine || !pending || pending.tier !== 'variant' || statusRef.current !== 'LEVEL_UP') return;
    engine.skipWeaponVariant(pending.weaponId);
    pendingEvolutionRef.current = null;
    setPendingEvolution(null);
    gameAudio.playUiSelect();
    advanceQueuedCardsOrResume(engine);
  }, [advanceQueuedCardsOrResume]);

  const handleSelectUltimate = useCallback(
    (variantId: UltimateVariantId) => {
      const engine = engineRef.current;
      const pending = pendingEvolutionRef.current ?? engine?.pendingEvolution;
      if (!engine || !pending || pending.tier !== 'ultimate' || statusRef.current !== 'LEVEL_UP') return;
      if (!isUltimateUnlocked(weaponTreeRef.current, pending.weaponId, variantId)) return;
      engine.selectUltimateVariant(pending.weaponId, variantId);
      pendingEvolutionRef.current = null;
      setPendingEvolution(null);
      gameAudio.playUltimateAwaken();
      advanceQueuedCardsOrResume(engine);
    },
    [advanceQueuedCardsOrResume]
  );

  const handleAutoPickRemainingCards = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || statusRef.current !== 'LEVEL_UP') return;
    const resolvePendingAuto = () => {
      const evo = engine.pendingEvolution;
      if (!evo) return;
      if (evo.tier === 'variant') {
        const unlockedVar = (WEAPON_DEFS[evo.weaponId].variants ?? []).find((v) =>
          isVariantUnlocked(weaponTreeRef.current, v.id)
        );
        if (unlockedVar) engine.selectWeaponVariant(evo.weaponId, unlockedVar.id);
        else engine.skipWeaponVariant(evo.weaponId);
      } else {
        const activeVar = engine.weaponVariants[evo.weaponId];
        const branchUlts = getUltimatesForWeapon(evo.weaponId, activeVar);
        const unlockedBranch = branchUlts.find((u) =>
          isUltimateUnlocked(weaponTreeRef.current, evo.weaponId, u.id)
        );
        const fallbackDefault = WEAPON_DEFS[evo.weaponId].ultimates?.[0];
        const chosen = unlockedBranch ?? fallbackDefault;
        if (chosen) engine.selectUltimateVariant(evo.weaponId, chosen.id);
      }
    };

    let remaining = queuedCardPicksRef.current + (choices.length > 0 ? 1 : 0);
    let safety = 0;
    while (remaining > 0 && safety < 120) {
      safety++;
      if (engine.pendingEvolution) {
        resolvePendingAuto();
        continue;
      }
      const rolled = engine.rollChoices();
      if (rolled.length === 0) break;
      engine.applyUpgrade(rolled[0]);
      remaining--;
      if (remaining > 0 && !engine.config.coop) {
        engine.debugIncrementLevel();
      }
    }
    if (engine.pendingEvolution) {
      resolvePendingAuto();
    }
    pendingEvolutionRef.current = null;
    setPendingEvolution(null);
    queuedCardPicksRef.current = 0;
    setQueuedCardPicks(0);
    setQueuedCardTotal(0);
    setChoices([]);
    engine.setCoopLevelUpShield(false);
    setHud(engine.getHudSnapshot());
    setStatusSynced('PLAYING');
    gameAudio.playUiSelect();
  }, [choices.length, setStatusSynced]);

  const handleQueueDebugCards = useCallback(
    (count: number) => {
      const engine = engineRef.current;
      if (!engine || count <= 0) return;
      enterDebugSandbox();
      setDebugPanelOpen(false);
      if (statusRef.current === 'LEVEL_UP') {
        queuedCardPicksRef.current += count;
        queuedDebugCardBumpsRef.current += count;
        setQueuedCardPicks(queuedCardPicksRef.current);
        setQueuedCardTotal((prev) => Math.max(prev + count, queuedCardPicksRef.current + 1));
        return;
      }
      const firstChoices = engine.rollChoices();
      if (firstChoices.length === 0) {
        showTimedToast('Arsenal déjà au maximum !', 2000);
        return;
      }
      engine.debugIncrementLevel();
      queuedCardPicksRef.current = Math.max(0, count - 1);
      queuedDebugCardBumpsRef.current = Math.max(0, count - 1);
      setQueuedCardPicks(queuedCardPicksRef.current);
      setQueuedCardTotal(count);
      activePointerIdRef.current = null;
      engine.clearKeys();
      engine.endPointer();
      engine.setCoopLevelUpShield(true);
      setChoices(firstChoices);
      setHud(engine.getHudSnapshot());
      setStatusSynced('LEVEL_UP');
    },
    [enterDebugSandbox, setStatusSynced, showTimedToast]
  );

  const handleLaunchCustomDebugRun = useCallback(
    (customCfg: CustomDebugRunConfig) => {
      enterDebugSandbox();
      bankActiveRunKills(engineRef.current);
      cleanupActiveCoop();
      const prog = progressionRef.current;
      const chosenWord = dimensionInput.trim() || 'CUSTOM';
      const cfg: RunConfig = {
        ...buildRunConfig(chosenWord, customCfg.startingWeapon, regimeOverride, meritBonuses, {
          arenaId: customCfg.arenaId,
          tesseractColorId: prog.selectedTesseractColor,
          tesseractMaterialId: prog.selectedTesseractMaterial,
          energyColorId: prog.selectedEnergyColor,
          enchantEnabled: prog.enchantEnabled,
          enchantColorId: prog.selectedEnchantColor,
          missionTier: Math.min(30, missionStoreRef.current.completedTier + 1),
        }),
        weaponTree: weaponTreeRef.current,
        killTierBonuses: computeKillTierBonuses(missionStoreRef.current.completedTier),
      };

      setDebugPanelOpen(false);
      setDimensionInput(cfg.dimensionWord);
      setSelectedWeapon(customCfg.startingWeapon);
      setActiveConfig(cfg);
      setArenaModalOpen(false);
      setCubeStudioOpen(false);
      setRoadmapOpen(false);
      setMobileDimOpen(false);
      setRunMissionOutcome(null);
      setPendingEvolution(null);
      pendingEvolutionRef.current = null;
      setActiveGuidedRun(false);
      setGuidedControlStartMs(0);
      setShowMoveHint(false);
      lastHasMovedRef.current = false;

      if (menuExitTimerRef.current !== null) {
        window.clearTimeout(menuExitTimerRef.current);
        menuExitTimerRef.current = null;
      }
      setMenuExiting(false);

      const launchCustomWithEngine = (EngineCtor: typeof MonolithEngine) => {
        const engine = new EngineCtor(cfg);
        engine.shardBudgetScale =
          GRAPHICS_QUALITY_CONFIGS[graphicsQualityRef.current].engineShardScale;
        engine.godMode = customCfg.godMode;
        if (customCfg.startMinute > 0) {
          engine.jumpToMinute(customCfg.startMinute);
        }

        gameSpeedRef.current = customCfg.gameSpeed;
        setGameSpeed(customCfg.gameSpeed);
        godModeRef.current = customCfg.godMode;
        setGodMode(customCfg.godMode);

        syncEngineLang(engine, langRef.current);
        engineRef.current = engine;
        runKillsBankedRef.current = false;
        runMissionsRecordedRef.current = false;
        const totalRerolls = 2 + meritBonuses.extraRerolls;
        rerollsRef.current = totalRerolls;
        setRerollsLeft(totalRerolls);
        if (deathFlashRef.current) deathFlashRef.current.style.opacity = '0';
        if (hudWrapperRef.current) hudWrapperRef.current.style.opacity = '1';

        rendererRef.current?.beginSeamlessGameTransition(customCfg.startMinute > 0 ? 1 : 0);

        if (customCfg.startLevel > 1) {
          const totalCards = customCfg.startLevel;
          engine.debugIncrementLevel();
          const firstRolled = engine.rollChoices();
          if (firstRolled.length > 0) {
            queuedCardPicksRef.current = Math.max(0, totalCards - 1);
            queuedDebugCardBumpsRef.current = Math.max(0, totalCards - 1);
            setQueuedCardPicks(queuedCardPicksRef.current);
            setQueuedCardTotal(totalCards);
            setChoices(firstRolled);
            setHud(engine.getHudSnapshot());
            setStatusSynced('LEVEL_UP');
            gameAudio.playUiSelect();
            return;
          }
        }

        queuedCardPicksRef.current = 0;
        queuedDebugCardBumpsRef.current = 0;
        setQueuedCardPicks(0);
        setQueuedCardTotal(0);
        setChoices([]);
        setHud(engine.getHudSnapshot());
        setStatusSynced('PLAYING');
        gameAudio.playUiSelect();
      };

      if (cachedMonolithEngineCtor) {
        launchCustomWithEngine(cachedMonolithEngineCtor);
      } else {
        void loadMonolithEngine()
          .then((m) => launchCustomWithEngine(m.MonolithEngine))
          .catch(() => {
            setWebglError('Échec du chargement du moteur de jeu. Recharge la page pour réessayer.');
          });
      }
    },
    [bankActiveRunKills, cleanupActiveCoop, dimensionInput, enterDebugSandbox, meritBonuses, regimeOverride, setStatusSynced]
  );

  const handleReroll = useCallback(() => {
    const engine = engineRef.current;
    if (
      !engine ||
      rerollsRef.current <= 0 ||
      statusRef.current !== 'LEVEL_UP' ||
      pendingEvolutionRef.current
    ) {
      return;
    }
    rerollsRef.current -= 1;
    setRerollsLeft(rerollsRef.current);
    setChoices(engine.rollChoices());
    gameAudio.playReroll();
  }, []);

  // Safety guard: never allow an empty LEVEL_UP evolution modal to deadlock the player (especially in Co-op)
  useEffect(() => {
    if (status !== 'LEVEL_UP' || pendingEvolution || choices.length > 0) return;
    const engine = engineRef.current;
    if (!engine) {
      setStatusSynced('PLAYING');
      return;
    }
    const refill = engine.rollChoices();
    if (refill.length > 0) {
      setChoices(refill);
    } else {
      engine.setCoopLevelUpShield(false);
      setHud(engine.getHudSnapshot());
      setStatusSynced('PLAYING');
    }
  }, [status, pendingEvolution, choices.length, setStatusSynced]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      gameAudio.setMuted(next);
      return next;
    });
  }, []);

  const handleTogglePause = useCallback(() => {
    if (statusRef.current === 'PLAYING') {
      if (engineRef.current && engineRef.current.deathPhase !== 'none') return;
      activePointerIdRef.current = null;
      engineRef.current?.clearKeys();
      engineRef.current?.endPointer();
      gameAudio.playUiModal(true);
      setStatusSynced('PAUSED');
    } else if (statusRef.current === 'PAUSED') {
      activePointerIdRef.current = null;
      gameAudio.playUiModal(false);
      setStatusSynced('PLAYING');
      gameAudio.playUiSelect();
    }
  }, [setStatusSynced]);

  const handleReturnToTitle = useCallback(() => {
    if (menuExitTimerRef.current !== null) {
      window.clearTimeout(menuExitTimerRef.current);
      menuExitTimerRef.current = null;
    }
    setMenuExiting(false);
    if (deathFlashRef.current) deathFlashRef.current.style.opacity = '0';
    finalizeActiveRunIfEligible(engineRef.current);
    cleanupActiveCoop();
    activePointerIdRef.current = null;
    engineRef.current?.clearKeys();
    engineRef.current?.endPointer();
    queuedCardPicksRef.current = 0;
    queuedDebugCardBumpsRef.current = 0;
    setQueuedCardPicks(0);
    setQueuedCardTotal(0);
    setChoices([]);
    const nextAutoSeed = generateDimensionWord();
    setDimensionInput(nextAutoSeed);
    setIsCustomSeed(false);
    seedConsumedRef.current = false;
    setCopiedRunSeed(false);
    setStatusSynced('TITLE_MENU');
  }, [finalizeActiveRunIfEligible, cleanupActiveCoop, setStatusSynced]);

  // 3-minute (180s) In-Game Co-op AFK Auto-Disconnect Monitor
  useEffect(() => {
    const isCoopActiveMatch =
      Boolean(activeConfig?.coop) &&
      (status === 'PLAYING' || status === 'LEVEL_UP' || status === 'PAUSED');
    if (!isCoopActiveMatch) {
      setCoopAfkWarnSec(null);
      return;
    }

    lastCoopInputMsRef.current = Date.now();
    const bumpInput = () => {
      lastCoopInputMsRef.current = Date.now();
      setCoopAfkWarnSec((prev) => (prev !== null ? null : prev));
    };

    window.addEventListener('keydown', bumpInput);
    window.addEventListener('pointerdown', bumpInput, { passive: true });
    window.addEventListener('pointermove', bumpInput, { passive: true });
    window.addEventListener('touchstart', bumpInput, { passive: true });
    window.addEventListener('touchmove', bumpInput, { passive: true });
    window.addEventListener('wheel', bumpInput, { passive: true });

    const AFK_TIMEOUT_SEC = 180;
    const AFK_WARN_SEC = 30;
    const interval = window.setInterval(() => {
      const idleSec = Math.floor((Date.now() - lastCoopInputMsRef.current) / 1000);
      const remain = AFK_TIMEOUT_SEC - idleSec;
      if (remain <= 0) {
        setCoopAfkWarnSec(null);
        finalizeActiveRunIfEligible(engineRef.current);
        cleanupActiveCoop(true);
        activePointerIdRef.current = null;
        engineRef.current?.clearKeys();
        engineRef.current?.endPointer();
        queuedCardPicksRef.current = 0;
        queuedDebugCardBumpsRef.current = 0;
        setQueuedCardPicks(0);
        setQueuedCardTotal(0);
        setChoices([]);
        setStatusSynced('TITLE_MENU');
        showTimedToast(
          lang === 'fr'
            ? 'Déconnecté de la partie Co-op pour inactivité (3 min).'
            : 'Disconnected from Co-op match due to inactivity (3 min).',
          4800
        );
      } else if (remain <= AFK_WARN_SEC) {
        setCoopAfkWarnSec(remain);
      }
    }, 1000);

    return () => {
      window.removeEventListener('keydown', bumpInput);
      window.removeEventListener('pointerdown', bumpInput);
      window.removeEventListener('pointermove', bumpInput);
      window.removeEventListener('touchstart', bumpInput);
      window.removeEventListener('touchmove', bumpInput);
      window.removeEventListener('wheel', bumpInput);
      window.clearInterval(interval);
    };
  }, [
    activeConfig?.coop,
    status,
    finalizeActiveRunIfEligible,
    cleanupActiveCoop,
    setStatusSynced,
    showTimedToast,
    lang,
  ]);

  useEffect(() => {
    if ((status === 'TITLE_MENU' || status === 'CONSTELLATION') && rendererRef.current) {
      rendererRef.current.applyBiome(
        previewConfig.biome,
        status === 'CONSTELLATION' ? 'base' : progression.selectedArena
      );
    }
  }, [status, previewConfig.biome, progression.selectedArena]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    let disposed = false;
    let bootRafId = 0;
    let enginePreloadTimer: number | null = null;
    let cleanupRenderer: (() => void) | null = null;

    bootRafId = window.requestAnimationFrame(() => {
      if (disposed) return;

      // Start preloading the simulation engine in parallel while 3D scene boots
      enginePreloadTimer = window.setTimeout(() => {
        void loadMonolithEngine().catch(() => {});
      }, 90);

      void importWithRetry(() => import('../game/monolithRenderer'))
        .catch((err) => {
          if (!disposed) {
            const msg =
              err instanceof Error
                ? err.message
                : 'Échec du chargement du moteur 3D. Vérifie ta connexion puis recharge la page.';
            setWebglError(msg);
          }
          return null;
        })
        .then((mod) => {
          if (disposed || !mod) return;
          const { MonolithSceneRenderer } = mod;

        let renderer: MonolithSceneRenderer;
        try {
          renderer = new MonolithSceneRenderer(
            mount,
            previewConfig.biome,
            graphicsQualityRef.current,
            { safeMode: safeModeRef.current }
          );
          setWebglError(null);
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Impossible de créer le contexte WebGL2 3D.';
          const isDomainBlocked = /blocked|context loss/i.test(msg);
          if (!isDomainBlocked && !safeModeRef.current && !autoSafeRetryDoneRef.current) {
            safeModeRef.current = true;
            autoSafeRetryDoneRef.current = true;
            setRendererRetryKey((k) => k + 1);
            return;
          }
          setWebglError(msg);
          return;
        }
        renderer.screenShakeEnabled = screenShakeEnabled;
        renderer.setSeasonalDecorEnabled(seasonalDecorEnabled);
        renderer.setCameraMode(cameraModeRef.current);
        renderer.setCombatClarity(combatClarityRef.current);
        renderer.setMapStyle(coopHostMapStyleRef.current ?? progressionRef.current.selectedMapStyle ?? 'default');
        renderer.setResolutionScale(resolutionScaleRef.current);
        rendererRef.current = renderer;

        let contextLostBannerTimer: number | null = null;
        renderer.onContextLostChange = (lost, reason) => {
          if (contextLostBannerTimer !== null) {
            window.clearTimeout(contextLostBannerTimer);
            contextLostBannerTimer = null;
          }
          if (lost) {
            contextLostBannerTimer = window.setTimeout(() => {
              if (disposed) return;
              if (!safeModeRef.current && !autoSafeRetryDoneRef.current) {
                safeModeRef.current = true;
                autoSafeRetryDoneRef.current = true;
                setRendererRetryKey((k) => k + 1);
                return;
              }
              const detail = [reason, renderer.gpuRendererString ? `GPU: ${renderer.gpuRendererString}` : '']
                .filter(Boolean)
                .join(' · ');
              setWebglError(
                detail || 'Le contexte WebGL 3D a été interrompu par le GPU du navigateur.'
              );
            }, 700);
          } else {
            setWebglError(null);
          }
        };

        const handleWindowResize = () => {
          renderer.resize();
        };
        window.addEventListener('resize', handleWindowResize);
        window.addEventListener('orientationchange', handleWindowResize);
        window.addEventListener('pageshow', handleWindowResize);
        if (window.visualViewport) {
          window.visualViewport.addEventListener('resize', handleWindowResize);
        }
        const postLaunchResizeTimers = [
          window.setTimeout(handleWindowResize, 150),
          window.setTimeout(handleWindowResize, 500),
          window.setTimeout(handleWindowResize, 1000),
        ];

        const ro = new ResizeObserver(() => {
          renderer.resize();
        });
        ro.observe(mount);

        let lastTime = performance.now();
        const titleStart = lastTime;
        let lastHudSync = 0;

        // Pre-warm optical halos, 3D geometry pools, shaders, and Auto GPU calibration at launch
        const showBootPrep = statusRef.current === 'TITLE_MENU';
        if (showBootPrep) {
          setPrepOverlay({
            title: translate('prepTitleLaunch'),
            step: translate('prepStepOptics'),
            pct: 8,
          });
        }
        void renderer
          .prepareLaunchAssets({
            biome: previewBiomeRef.current,
            arenaId: progressionRef.current.selectedArena,
            runAutoBenchmark: qualityChoiceRef.current === 'auto',
            onProgress: (pct, stepKey) => {
              if (disposed || !showBootPrep) return;
              const stepText =
                stepKey === 'optics'
                  ? translate('prepStepOptics')
                  : stepKey === 'pools'
                    ? translate('prepStepPools')
                    : stepKey === 'shaders'
                      ? translate('prepStepShaders')
                      : translate('prepStepBenchmark');
              setPrepOverlay({
                title: translate('prepTitleLaunch'),
                step: stepText,
                pct,
              });
            },
          })
          .then((benchRes) => {
            if (disposed) return;
            if (showBootPrep) setPrepOverlay(null);
            if (benchRes && qualityChoiceRef.current === 'auto') {
              applyLiveGraphicsQuality(benchRes.recommendedPreset, false);
              saveGraphicsQuality(benchRes.recommendedPreset);
              renderer.setDynamicResolutionScale(1.0);
              autoQualityCtrlRef.current.reset(benchRes.recommendedPreset, 'high');
              if (!benchRes.fromCache) {
                const presetLabel =
                  benchRes.recommendedPreset === 'high'
                    ? translate('qualityHigh')
                    : benchRes.recommendedPreset === 'medium'
                      ? translate('qualityMedium')
                      : benchRes.recommendedPreset === 'low'
                        ? translate('qualityLow')
                        : translate('qualityUltraLow');
                showTimedToast(`${translate('autoQualityToast')} · ${presetLabel}`, 2800);
              }
            }
          })
          .catch(() => {
            if (!disposed && showBootPrep) setPrepOverlay(null);
          });

        let consecutiveTickErrors = 0;
        const tick = () => {
          if (disposed) return;
          let earlyReturn = false;
          try {
          const now = performance.now();
          const rawFrameMs = now - lastTime;
          const dt = Math.min(0.05, Math.max(0.001, rawFrameMs / 1000));
          lastTime = now;

          const curStatus = statusRef.current;
          const engine = engineRef.current;
          const prog = progressionRef.current;

          if (curStatus !== 'PLAYING') {
            autoQualityCtrlRef.current.clearWindow();
          }

          if (curStatus === 'INTRO_CURTAIN') {
            renderer.renderVoidCurtain();
          } else if (curStatus === 'INTRO_CINEMATIC') {
            const elapsedIntro = (now - introStartMsRef.current) / 1000;
            introAudioDirectorRef.current.update(elapsedIntro);
            if (elapsedIntro >= 2.0 && !showIntroSkipRef.current && !introControlUnlockedRef.current) {
              showIntroSkipRef.current = true;
              setShowIntroSkip(true);
            }

            if (introModeRef.current === 'first_launch' && elapsedIntro >= INTRO_HANDOFF_SEC) {
              if (!introHandoffStartedRef.current) {
                if (!cachedMonolithEngineCtor) {
                  if (Date.now() - lastEnginePreloadAttemptMs > 2000) {
                    void loadMonolithEngine().catch(() => {});
                  }
                  renderer.renderIntroCinematic(
                    elapsedIntro,
                    dt,
                    previewBiomeRef.current,
                    prog.selectedTesseractColor,
                    prog.selectedTesseractMaterial,
                    prog.selectedEnergyColor,
                    'base',
                    previewArenaSeedRef.current,
                    prog.enchantEnabled,
                    prog.selectedEnchantColor
                  );
                  earlyReturn = true;
                  renderer.scheduleNextTick(tick);
                  return;
                }
                const guidedBonuses = computeMeritBonuses(meritsRef.current, prog.level);
                const cfg: RunConfig = {
                  ...buildRunConfig('INFINITY', 'lance', 'auto', guidedBonuses, {
                    arenaId: 'base',
                    tesseractColorId: prog.selectedTesseractColor,
                    tesseractMaterialId: prog.selectedTesseractMaterial,
                    energyColorId: prog.selectedEnergyColor,
                    enchantEnabled: prog.enchantEnabled,
                    enchantColorId: prog.selectedEnchantColor,
                  }),
                  weaponTree: weaponTreeRef.current,
                  firstRunGuided: true,
                };
                const guidedEngine = new cachedMonolithEngineCtor(cfg);
                guidedEngine.shardBudgetScale =
                  GRAPHICS_QUALITY_CONFIGS[graphicsQualityRef.current].engineShardScale;
                guidedEngine.suppressPlayerInput = true;
                syncEngineLang(guidedEngine, langRef.current);
                engineRef.current = guidedEngine;
                setDimensionInput(cfg.dimensionWord);
                setSelectedWeapon('lance');
                setActiveConfig(cfg);
                setRunMissionOutcome(null);
                setPendingEvolution(null);
                pendingEvolutionRef.current = null;
                runKillsBankedRef.current = false;
                runMissionsRecordedRef.current = false;
                const totalRerolls = 2 + guidedBonuses.extraRerolls;
                rerollsRef.current = totalRerolls;
                setRerollsLeft(totalRerolls);
                setChoices([]);
                setActiveGuidedRun(true);
                setGuidedControlStartMs(0);
                setShowMoveHint(false);
                lastHasMovedRef.current = false;
                setHud(guidedEngine.getHudSnapshot());
                setCodex((prev) =>
                  mergeCodexDiscovery(prev, ['tetra_dart'], [], [], cfg.dimensionWord)
                );
                renderer.beginSeamlessGameTransition(0.25);
                introHandoffStartedRef.current = true;
              }

          const guidedEngine = engineRef.current;
          if (guidedEngine) {
            const aspect =
              mount.clientHeight > 0 ? mount.clientWidth / mount.clientHeight : 16 / 9;
            guidedEngine.step(dt, aspect);
            renderer.renderGame(guidedEngine, dt);

            if (hudWrapperRef.current) {
              hudWrapperRef.current.style.opacity = smoothstep(
                INTRO_HANDOFF_SEC,
                INTRO_HANDOFF_SEC + 0.9,
                elapsedIntro
              ).toFixed(3);
            }

            if (!introControlUnlockedRef.current && elapsedIntro >= INTRO_CONTROL_UNLOCK_SEC) {
              introControlUnlockedRef.current = true;
              showIntroSkipRef.current = false;
              setShowIntroSkip(false);
              guidedEngine.suppressPlayerInput = false;
              markIntroCompleted();
              setGuidedControlStartMs(now);
            }

            const movedFlipped = guidedEngine.hasPlayerMoved && !lastHasMovedRef.current;
            if (movedFlipped || now - lastHudSync >= 90) {
              lastHudSync = now;
              lastHasMovedRef.current = guidedEngine.hasPlayerMoved;
              setHud(guidedEngine.getHudSnapshot());
            }

            if (elapsedIntro >= INTRO_DURATION_SEC) {
              if (hudWrapperRef.current) hudWrapperRef.current.style.opacity = '1';
              showIntroSkipRef.current = false;
              setShowIntroSkip(false);
              setStatusSynced('PLAYING');
            }
          }
        } else {
          renderer.renderIntroCinematic(
            elapsedIntro,
            dt,
            previewBiomeRef.current,
            prog.selectedTesseractColor,
            prog.selectedTesseractMaterial,
            prog.selectedEnergyColor,
            introModeRef.current === 'first_launch' ? 'base' : prog.selectedArena,
            previewArenaSeedRef.current,
            prog.enchantEnabled,
            prog.selectedEnchantColor
          );
          if (introModeRef.current === 'settings_replay' && elapsedIntro >= INTRO_DURATION_SEC) {
            showIntroSkipRef.current = false;
            setShowIntroSkip(false);
            setStatusSynced('TITLE_MENU');
          }
        }
      } else if (curStatus === 'CONSTELLATION') {
        const activeId = activeConstellationSkillRef.current;
        const activeWpn = activeConstellationWeaponRef.current;
        const treeSnap = weaponTreeRef.current;
        const meritNodes = MERIT_SKILL_ORDER.map((id, idx) => ({
          ...constellationNodesRef.current[idx],
          isActive: activeId === id,
          isUnlocked: isConstellationSkillUnlocked(id, prog.level),
          kind: 'merit' as const,
        }));
        const weaponNodes = SANCTUARY_WEAPON_NODES.map((wn) => {
          const stats = getWeaponNodeUnlockStats(treeSnap, wn.weaponId);
          const totalItems = stats.totalVariants + stats.totalUltimates + stats.maxRank;
          const ownedItems = stats.unlockedVariants + stats.unlockedUltimates + stats.rank;
          const progress = totalItems > 0 ? ownedItems / totalItems : 0;
          const rankNorm = stats.maxRank > 0 ? stats.rank / stats.maxRank : 0;
          const unlockRatio =
            (stats.unlockedVariants + stats.unlockedUltimates) /
            Math.max(1, stats.totalVariants + stats.totalUltimates);
          const satelliteCount = Math.min(3, Math.floor((unlockRatio * 0.7 + rankNorm * 0.3) * 3.2));
          const allBranchDone =
            stats.unlockedVariants >= stats.totalVariants &&
            stats.unlockedUltimates >= stats.totalUltimates;
          const tierHex =
            allBranchDone && stats.rank >= stats.maxRank
              ? 0xf59e0b
              : allBranchDone
                ? 0x38bdf8
                : stats.unlockedVariants > 0 || stats.rank > 0
                  ? 0x818cf8
                  : 0xd4d4d8;
          return {
            worldX: wn.worldX,
            worldZ: wn.worldZ,
            powerUnits: stats.rank,
            isActive: activeWpn === wn.weaponId,
            isUnlocked: true,
            kind: 'weapon' as const,
            progress,
            tierHex,
            rankNorm,
            satelliteCount,
          };
        });
        const av = sanctuaryAvatarRef.current;
        const sh = sanctuaryShrineRef.current;
        const forgingProgress =
          sh.forgingTimer > 0 && sh.forgingDuration > 0
            ? Math.max(0, Math.min(1, 1 - sh.forgingTimer / sh.forgingDuration))
            : 0;
        const shatterProgress =
          sh.shatterTimer > 0 && sh.shatterDuration > 0
            ? Math.max(0, Math.min(1, 1 - sh.shatterTimer / sh.shatterDuration))
            : 0;
        renderer.renderConstellationShowcase(
          (now - titleStart) / 1000,
          dt,
          previewBiomeRef.current,
          [...meritNodes, ...weaponNodes],
          'base',
          previewArenaSeedRef.current,
          {
            x: av.x,
            z: av.z,
            vx: av.vx,
            vz: av.vz,
            heading: av.heading,
            moveAmt: av.moveAmt,
            colorId: prog.selectedTesseractColor,
            materialId: prog.selectedTesseractMaterial,
            energyColorId: prog.selectedEnergyColor,
            playerScale: previewPlayerScaleRef.current,
            enchantEnabled: prog.enchantEnabled,
            enchantColorId: prog.selectedEnchantColor,
          },
          {
            x: sh.x,
            z: sh.z,
            destroyed: sh.destroyed,
            forgingProgress,
            forgingTierHex: sh.forgingTierHex,
            shatterProgress,
            isNear: sh.isNear,
            drops: sh.drops,
          },
          (() => {
            const v4 = v4StoreRef.current;
            const claimableContracts = v4.contracts.active.filter(
              (c) => !c.claimed && c.progress >= c.target
            ).length;
            const eqCore = v4.equippedCoreIds
              .map((cid) => (cid ? v4.cores.find((c) => c.id === cid) : null))
              .find((c) => c != null);
            const coreRarityHex =
              eqCore?.rarity === 'mythic'
                ? 0xf59e0b
                : eqCore?.rarity === 'epic'
                  ? 0xc026d3
                  : eqCore?.rarity === 'rare'
                    ? 0x0ea5e9
                    : 0x38bdf8;
            return {
              claimableContracts,
              activeModifierCount: v4.selectedRunModifierIds.length,
              coreRarityHex,
              converterRemaining: getPrismConverterStatus(v4).remaining,
            };
          })()
        );
      } else if (curStatus === 'COOP_LOBBY') {
        const sess = coopLobbySessionRef.current;
        if (sess) {
          const av = coopLobbyAvatarRef.current;
          const keys = coopLobbyKeysRef.current;
          const curUser = effectiveCloudUserRef.current;
          let sx = 0;
          let sy = 0;
          if (keys.has('w') || keys.has('z') || keys.has('arrowup')) sy -= 1;
          if (keys.has('s') || keys.has('arrowdown')) sy += 1;
          if (keys.has('a') || keys.has('q') || keys.has('arrowleft')) sx -= 1;
          if (keys.has('d') || keys.has('arrowright')) sx += 1;

          const joy = coopLobbyJoystickRef.current;
          if (sx === 0 && sy === 0 && joy.active) {
            sx = joy.dx;
            sy = joy.dy;
          }

          let wx = 0;
          let wz = 0;
          if (Math.abs(sx) > 0.01 || Math.abs(sy) > 0.01) {
            const len = Math.hypot(sx, sy);
            const nx = len > 1 ? sx / len : sx;
            const ny = len > 1 ? sy / len : sy;
            const compY = ny * 1.55;
            wx = (nx + compY) * 0.70710678;
            wz = (compY - nx) * 0.70710678;
            av.heading = Math.atan2(wx, wz);
            av.moveAmt = Math.min(1, len);
          } else {
            av.moveAmt = 0;
          }

          const speed = 9.5;
          const targetVx = wx * speed;
          const targetVz = wz * speed;
          const smooth = 1 - Math.exp(-14 * dt);
          av.vx += (targetVx - av.vx) * smooth;
          av.vz += (targetVz - av.vz) * smooth;
          av.x += av.vx * dt;
          av.z += av.vz * dt;

          const maxR = 15.5;
          const dist = Math.hypot(av.x, av.z);
          if (dist > maxR) {
            av.x = (av.x / dist) * maxR;
            av.z = (av.z / dist) * maxR;
          }

          const lobbySendCadenceMs = coopLobbyTwRef.current?.hasDirectPeer() ? 45 : 100;
          if (now - av.lastSentMs >= lobbySendCadenceMs) {
            av.lastSentMs = now;
            const activeEmote =
              coopLobbyLocalEmoteRef.current && Date.now() < coopLobbyLocalEmoteRef.current.untilMs
                ? coopLobbyLocalEmoteRef.current.emoteId
                : 0;
            coopLobbyTwRef.current?.sendLobbyMovement({
              slot: sess.mySlot,
              pseudo: curUser?.displayName || `Voyageur-${sess.mySlot}`,
              x: av.x,
              z: av.z,
              vx: av.vx,
              vz: av.vz,
              heading: av.heading,
              accountLevel: prog.level,
              ready: coopLobbyReadyRef.current,
              tesseractColorId: prog.selectedTesseractColor,
              energyColorId: prog.selectedEnergyColor,
              tesseractMaterialId: prog.selectedTesseractMaterial,
              enchantEnabled: prog.enchantEnabled,
              enchantColorId: prog.selectedEnchantColor,
              lobbyEmote: activeEmote,
            });
          }

          const localAvatar = {
            x: av.x,
            z: av.z,
            vx: av.vx,
            vz: av.vz,
            heading: av.heading,
            moveAmt: av.moveAmt,
            colorId: prog.selectedTesseractColor,
            materialId: prog.selectedTesseractMaterial,
            energyColorId: prog.selectedEnergyColor,
            playerScale: previewPlayerScaleRef.current,
            enchantEnabled: prog.enchantEnabled,
            enchantColorId: prog.selectedEnchantColor,
            slot: sess.mySlot,
            isReady: coopLobbyReadyRef.current,
            isHost: Boolean(curUser && sess.room.hostUid === curUser.uid),
            accountLevel: prog.level,
            pseudo: curUser?.displayName || `Voyageur-${sess.mySlot}`,
          };

          const rawRemotes = coopLobbyRemotesRef.current;
          const smoothMap = coopLobbyPeerSmoothRef.current;
          const peerAlpha = 1 - Math.exp(-12 * dt);
          const mappedRemotes = rawRemotes.map((rp) => {
            let sm = smoothMap.get(rp.slot);
            if (!sm) {
              sm = { x: rp.x, z: rp.z, heading: rp.heading };
              smoothMap.set(rp.slot, sm);
            } else {
              sm.x += (rp.x - sm.x) * peerAlpha;
              sm.z += (rp.z - sm.z) * peerAlpha;
              let dAng = rp.heading - sm.heading;
              while (dAng > Math.PI) dAng -= Math.PI * 2;
              while (dAng < -Math.PI) dAng += Math.PI * 2;
              sm.heading += dAng * peerAlpha;
            }
            return {
              slot: rp.slot,
              pseudo: rp.pseudo,
              accountLevel: rp.accountLevel ?? rp.level ?? 1,
              isHost: Boolean(rp.isHost || rp.slot === 1),
              isReady: Boolean(rp.lobbyReady),
              connected: rp.connected,
              colorId: rp.tesseractColorId,
              materialId: rp.tesseractMaterialId ?? 'matte_clay',
              energyColorId: rp.energyColorId,
              enchantEnabled: rp.enchantEnabled,
              enchantColorId: rp.enchantColorId,
              renderX: sm.x,
              renderZ: sm.z,
              renderHeading: sm.heading,
            };
          });

          // Trigger Bifrost arrival pillar when connecting/reconnecting or when a new player arrives
          const wallNowMs = Date.now();
          const seenSlots = coopLobbySeenSlotsRef.current;
          if (!seenSlots.has(sess.mySlot)) {
            seenSlots.add(sess.mySlot);
            coopLobbyBifrostUntilMsRef.current = Math.max(coopLobbyBifrostUntilMsRef.current, wallNowMs + 1650);
          }
          for (const rp of mappedRemotes) {
            if (rp.connected && !seenSlots.has(rp.slot)) {
              seenSlots.add(rp.slot);
              coopLobbyBifrostUntilMsRef.current = Math.max(coopLobbyBifrostUntilMsRef.current, wallNowMs + 1500);
            }
          }
          const isTwConnecting =
            coopLobbyTwStatusRef.current === 'connecting' || coopLobbyTwStatusRef.current === 'reconnecting';
          const remainMs = Math.max(0, coopLobbyBifrostUntilMsRef.current - wallNowMs);
          const bifrostBurst = isTwConnecting ? 1.0 : Math.min(1, remainMs / 750);

          renderer.renderCoopLobbyShowcase(
            (now - titleStart) / 1000,
            dt,
            previewBiomeRef.current,
            localAvatar,
            mappedRemotes,
            sess.room.arenaId,
            bifrostBurst
          );

          if (now - coopLobbyLastLabelPushMsRef.current >= 32) {
            coopLobbyLastLabelPushMsRef.current = now;
            const count = renderer.projectCoopLobbyLabels(
              localAvatar,
              mappedRemotes,
              coopLobbyLabelsScratchRef.current
            );
            const labels = coopLobbyLabelsScratchRef.current.slice(0, count).map((lbl) => ({ ...lbl }));
            setCoopLobbyProjectedLabels(labels);
          }
        } else {
          renderer.renderVoidCurtain();
        }
      } else if (curStatus === 'TITLE_MENU' || !engine) {
        renderer.renderTitleShowcase(
          (now - titleStart) / 1000,
          dt,
          prog.selectedTesseractColor,
          prog.selectedTesseractMaterial,
          prog.selectedEnergyColor,
          prog.selectedArena,
          previewArenaSeedRef.current,
          previewPlayerScaleRef.current,
          prog.enchantEnabled,
          prog.selectedEnchantColor
        );
      } else if (
        engine &&
        (curStatus === 'PLAYING' ||
          ((curStatus === 'LEVEL_UP' || curStatus === 'PAUSED') && Boolean(engine.config.coop)))
      ) {
        if (debugPanelOpenRef.current && !engine.config.coop) {
          autoQualityCtrlRef.current.clearWindow();
          renderer.renderGame(engine, 0);
        } else {
          const vp = renderer.getCachedViewportSize();
          const aspect = vp.h > 0 ? vp.w / vp.h : 16 / 9;

          // Support custom debug game speed (0.5x..10x) using safe sub-steps so physics never tunnel
          const spd = engine.config.coop ? 1 : Math.max(0.25, Math.min(10, gameSpeedRef.current));
          let remainingStep = dt * spd;
          let outcome = { leveledUp: false, levelsGained: 0, gameOver: false };
          let subGuard = 0;
          const maxSub = Math.min(16, Math.max(6, Math.ceil(spd * 2)));
          while (remainingStep > 0.0001 && subGuard < maxSub) {
            const subDt = Math.min(0.034, remainingStep);
            remainingStep -= subDt;
            subGuard++;
            const subOut = engine.step(subDt, aspect);
            outcome.levelsGained += subOut.levelsGained;
            outcome.leveledUp = outcome.leveledUp || subOut.leveledUp;
            outcome.gameOver = outcome.gameOver || subOut.gameOver;
            if (outcome.gameOver || (!engine.config.coop && outcome.leveledUp)) break;
          }

          // Unified Auto Quality live controller (active ONLY when qualityChoice === 'auto').
          // Manual presets stay strictly locked to the user's explicit selection.
          if (
            qualityChoiceRef.current === 'auto' &&
            !renderer.isSoftwareGl &&
            document.visibilityState === 'visible'
          ) {
            const step = autoQualityCtrlRef.current.feedFrame(
              rawFrameMs,
              graphicsQualityRef.current,
              renderer.getDynamicResolutionScale()
            );
            if (step.nextPreset) {
              applyLiveGraphicsQuality(step.nextPreset, false);
              if (step.nextDynamicScale !== null) {
                renderer.setDynamicResolutionScale(step.nextDynamicScale);
              }
              const nextLabel =
                step.nextPreset === 'high'
                  ? translate('qualityHigh')
                  : step.nextPreset === 'medium'
                    ? translate('qualityMedium')
                    : step.nextPreset === 'low'
                      ? translate('qualityLow')
                      : translate('qualityUltraLow');
              showTimedToast(
                `${translate(step.direction === 'up' ? 'autoQualityUpToast' : 'autoDowngradeToast')} · ${nextLabel}`,
                2400
              );
            } else if (step.nextDynamicScale !== null) {
              renderer.setDynamicResolutionScale(step.nextDynamicScale);
            }
          } else if (document.visibilityState !== 'visible') {
            autoQualityCtrlRef.current.clearWindow();
          }

          if (
            engine.config.coop &&
            !engine.config.coop.isHost &&
            engine.coopHostMapStyleId &&
            engine.coopHostMapStyleId !== coopHostMapStyleRef.current
          ) {
            coopHostMapStyleRef.current = engine.coopHostMapStyleId;
            renderer.setMapStyle(engine.coopHostMapStyleId);
            setCoopHostMapStyle(engine.coopHostMapStyleId);
          }
          renderer.renderGame(engine, dt);

          // Keep manual ground cursor position glued to mouse pointer as camera follows player
          if (lastMousePosRef.current.active) {
            const gOut = cursorGroundScratchRef.current;
            if (renderer.screenToGround(lastMousePosRef.current.x, lastMousePosRef.current.y, gOut)) {
              engine.setCursorWorldPos(gOut.x, gOut.z);
            }
          }

          // Project lightweight zero-GC floating co-op player labels above cubes
          if (engine.config.coop) {
            const labelCount = renderer.projectCoopLabels(engine, coopLabelsScratchRef.current);
            const els = coopLabelElsRef.current;
            for (let i = 0; i < els.length; i++) {
              const el = els[i];
              if (!el) continue;
              const lbl = i < labelCount ? coopLabelsScratchRef.current[i] : null;
              if (lbl && lbl.visible) {
                el.style.display = 'flex';
                el.style.transform = `translate3d(${lbl.screenX.toFixed(1)}px, ${lbl.screenY.toFixed(1)}px, 0) translate(-50%, -100%)`;
                const isGhost = lbl.status === 'ghost';
                const isShield = lbl.status === 'shield';
                const textEl = el.firstElementChild as HTMLElement | null;
                if (textEl) {
                  const nextText = isGhost
                    ? `${lbl.pseudo} (${Math.max(0, Math.ceil(lbl.ghostRemainSec))}s)`
                    : isShield
                      ? `${lbl.pseudo} ★`
                      : lbl.pseudo;
                  if (textEl.textContent !== nextText) {
                    textEl.textContent = nextText;
                  }
                }
                const barTrack = el.lastElementChild as HTMLElement | null;
                const barFill = barTrack?.firstElementChild as HTMLElement | null;
                if (barFill) {
                  const wPct = `${Math.round(Math.max(0, Math.min(100, lbl.hpPct)))}%`;
                  if (barFill.style.width !== wPct) barFill.style.width = wPct;
                  const bgCol = isGhost ? '#71717A' : isShield ? '#F59E0B' : lbl.energyCss;
                  if (barFill.style.backgroundColor !== bgCol) barFill.style.backgroundColor = bgCol;
                }
              } else {
                el.style.display = 'none';
              }
            }
          }

          // Project zero-GC off-screen Boss Edge Arrows
          const bossEls = bossArrowElsRef.current;
          let bossArrowIdx = 0;
          if (curStatus === 'PLAYING' && (!engine.deathPhase || engine.deathPhase === 'none')) {
            const vpBoss = renderer.getCachedViewportSize();
            const cw = vpBoss.w;
            const ch = vpBoss.h;
            const halfW = cw * 0.5;
            const halfH = ch * 0.5;
            const pad = 34;
            for (let i = 0; i < engine.enemies.length && bossArrowIdx < bossEls.length; i++) {
              const b = engine.enemies[i];
              if (!b.isBoss) continue;
              const proj = renderer.projectWorldToScreen(b.x, 2, b.z);
              if (!proj) continue;
              const inBounds =
                proj.x >= 28 && proj.x <= proj.w - 28 && proj.y >= 28 && proj.y <= proj.h - 28;
              if (inBounds) continue;
              const dx = proj.x - proj.w * 0.5;
              const dy = proj.y - proj.h * 0.5;
              const absDx = Math.max(0.001, Math.abs(dx));
              const absDy = Math.max(0.001, Math.abs(dy));
              const scale = Math.min((halfW - pad) / absDx, (halfH - pad) / absDy);
              const edgeX = halfW + dx * scale;
              const edgeY = halfH + dy * scale;
              const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
              const distMeters = Math.max(
                1,
                Math.round(Math.hypot(b.x - engine.playerX, b.z - engine.playerZ))
              );
              const el = bossEls[bossArrowIdx++];
              if (el) {
                el.style.display = 'flex';
                el.style.transform = `translate3d(${edgeX.toFixed(1)}px, ${edgeY.toFixed(1)}px, 0) translate(-50%, -50%)`;
                const nearWarp = distMeters >= 38;
                const arrowEl = el.children[0] as HTMLElement | undefined;
                if (arrowEl) {
                  arrowEl.style.transform = `rotate(${angleDeg.toFixed(1)}deg)${nearWarp ? ' scale(1.16)' : ''}`;
                  const targetBg = nearWarp ? '#D97706' : '#E11D48';
                  if (arrowEl.style.backgroundColor !== targetBg) {
                    arrowEl.style.backgroundColor = targetBg;
                  }
                }
                const distEl = el.children[1] as HTMLElement | undefined;
                if (distEl) {
                  const txt = `${distMeters}m`;
                  if (distEl.textContent !== txt) distEl.textContent = txt;
                  const targetColor = nearWarp ? '#FACC15' : '#FFFFFF';
                  if (distEl.style.color !== targetColor) distEl.style.color = targetColor;
                  const targetBorder = '#E11D48';
                  if (distEl.style.borderColor !== targetBorder) distEl.style.borderColor = targetBorder;
                }
                const hpFillEl = el.children[2]?.firstElementChild as HTMLElement | null;
                if (hpFillEl) {
                  const hpPctStr = `${Math.max(0, Math.min(100, (b.hp / Math.max(1, b.maxHp)) * 100)).toFixed(1)}%`;
                  if (hpFillEl.style.width !== hpPctStr) hpFillEl.style.width = hpPctStr;
                  const targetFill = '#E11D48';
                  if (hpFillEl.style.backgroundColor !== targetFill) hpFillEl.style.backgroundColor = targetFill;
                }
              }
            }
          }
          for (let i = bossArrowIdx; i < bossEls.length; i++) {
            const el = bossEls[i];
            if (el && el.style.display !== 'none') el.style.display = 'none';
          }

          // Project zero-GC off-screen Magic Tesseract Relic Edge Markers (colored diamond matching bonus)
          const relicEls = relicArrowElsRef.current;
          let relicArrowIdx = 0;
          if (curStatus === 'PLAYING' && (!engine.deathPhase || engine.deathPhase === 'none')) {
            const vpRelic = renderer.getCachedViewportSize();
            const cw = vpRelic.w;
            const ch = vpRelic.h;
            const halfW = cw * 0.5;
            const halfH = ch * 0.5;
            const pad = 26;
            const maxRelicDistSq = 56 * 56;
            for (let i = 0; i < engine.crystals.length && relicArrowIdx < relicEls.length; i++) {
              const cr = engine.crystals[i];
              if (!cr.relicType || cr.magnetized) continue;
              const wx = cr.x - engine.playerX;
              const wz = cr.z - engine.playerZ;
              const distSq = wx * wx + wz * wz;
              if (distSq > maxRelicDistSq) continue;
              const proj = renderer.projectWorldToScreen(cr.x, 1.2, cr.z);
              if (!proj) continue;
              const inBounds =
                proj.x >= 20 && proj.x <= proj.w - 20 && proj.y >= 20 && proj.y <= proj.h - 20;
              if (inBounds) continue;
              const dx = proj.x - proj.w * 0.5;
              const dy = proj.y - proj.h * 0.5;
              const absDx = Math.max(0.001, Math.abs(dx));
              const absDy = Math.max(0.001, Math.abs(dy));
              const scale = Math.min((halfW - pad) / absDx, (halfH - pad) / absDy);
              const edgeX = halfW + dx * scale;
              const edgeY = halfH + dy * scale;
              const distMeters = Math.max(1, Math.round(Math.sqrt(distSq)));
              const rColor =
                cr.relicType === 'nova'
                  ? '#F8FAFC'
                  : cr.relicType === 'magnet'
                    ? '#EF4444'
                    : cr.relicType === 'heal'
                      ? '#22C55E'
                      : cr.relicType === 'chronos'
                        ? '#06B6D4'
                        : cr.relicType === 'mirror_clone'
                          ? '#A855F7'
                          : cr.relicType === 'singularity'
                            ? '#EC4899'
                            : cr.relicType === 'aegis_shield'
                              ? '#2563EB'
                              : cr.relicType === 'colossus'
                                ? '#F97316'
                                : '#FACC15';
              const el = relicEls[relicArrowIdx++];
              if (el) {
                el.style.display = 'flex';
                el.style.transform = `translate3d(${edgeX.toFixed(1)}px, ${edgeY.toFixed(1)}px, 0) translate(-50%, -50%)`;
                const diamondEl = el.children[0] as HTMLElement | undefined;
                if (diamondEl && diamondEl.style.backgroundColor !== rColor) {
                  diamondEl.style.backgroundColor = rColor;
                }
                const distEl = el.children[1] as HTMLElement | undefined;
                if (distEl) {
                  const txt = `${distMeters}m`;
                  if (distEl.textContent !== txt) distEl.textContent = txt;
                  if (distEl.style.borderColor !== rColor) distEl.style.borderColor = rColor;
                }
              }
            }
          }
          for (let i = relicArrowIdx; i < relicEls.length; i++) {
            const el = relicEls[i];
            if (el && el.style.display !== 'none') el.style.display = 'none';
          }

          // Project zero-GC off-screen Ally Edge Arrows (Co-op cyan directional indicators)
          const allyEls = allyArrowElsRef.current;
          let allyArrowIdx = 0;
          if (
            engine.config.coop &&
            (curStatus === 'PLAYING' || curStatus === 'LEVEL_UP') &&
            (!engine.deathPhase || engine.deathPhase === 'none')
          ) {
            const vpAlly = renderer.getCachedViewportSize();
            const cw = vpAlly.w;
            const ch = vpAlly.h;
            const halfW = cw * 0.5;
            const halfH = ch * 0.5;
            const pad = 34;
            const remotes = engine.getRemotePlayers();
            for (let i = 0; i < remotes.length && allyArrowIdx < allyEls.length; i++) {
              const rp = remotes[i];
              if (!rp.connected || rp.inLobby) continue;
              const proj = renderer.projectWorldToScreen(rp.renderX, 1.8, rp.renderZ);
              if (!proj) continue;
              const inBounds =
                proj.x >= 26 && proj.x <= proj.w - 26 && proj.y >= 26 && proj.y <= proj.h - 26;
              if (inBounds) continue;
              const dx = proj.x - proj.w * 0.5;
              const dy = proj.y - proj.h * 0.5;
              const absDx = Math.max(0.001, Math.abs(dx));
              const absDy = Math.max(0.001, Math.abs(dy));
              const scale = Math.min((halfW - pad) / absDx, (halfH - pad) / absDy);
              const edgeX = halfW + dx * scale;
              const edgeY = halfH + dy * scale;
              const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
              const distMeters = Math.max(
                1,
                Math.round(Math.hypot(rp.renderX - engine.playerX, rp.renderZ - engine.playerZ))
              );
              const isGhost = rp.status === 'ghost';
              const isShield = rp.status === 'shield';
              const el = allyEls[allyArrowIdx++];
              if (el) {
                el.style.display = 'flex';
                el.style.transform = `translate3d(${edgeX.toFixed(1)}px, ${edgeY.toFixed(1)}px, 0) translate(-50%, -50%)`;
                const arrowEl = el.children[0] as HTMLElement | undefined;
                if (arrowEl) {
                  arrowEl.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
                  const bg = isGhost ? '#E4E4E7' : isShield ? '#F59E0B' : '#06B6D4';
                  if (arrowEl.style.backgroundColor !== bg) arrowEl.style.backgroundColor = bg;
                }
                const labelEl = el.children[1] as HTMLElement | undefined;
                if (labelEl) {
                  const tag = isGhost
                    ? `${rp.pseudo.slice(0, 8)} ${Math.max(0, Math.ceil(rp.ghostRemainSec))}s`
                    : isShield
                      ? `${rp.pseudo.slice(0, 8)} ★`
                      : `${rp.pseudo.slice(0, 8)} ${distMeters}m`;
                  if (labelEl.textContent !== tag) labelEl.textContent = tag;
                  const borderCol = isGhost ? '#E4E4E7' : isShield ? '#F59E0B' : '#06B6D4';
                  if (labelEl.style.borderColor !== borderCol) labelEl.style.borderColor = borderCol;
                }
              }
            }
          }
          for (let i = allyArrowIdx; i < allyEls.length; i++) {
            const el = allyEls[i];
            if (el && el.style.display !== 'none') el.style.display = 'none';
          }

          if (hudWrapperRef.current && hudWrapperRef.current.style.opacity !== '1') {
            hudWrapperRef.current.style.opacity = '1';
          }

          if (deathFlashRef.current) {
            const clampedFlash = Math.min(0.85, Math.max(0, engine.deathFlashAlpha));
            deathFlashRef.current.style.opacity =
              clampedFlash > 0.002 ? clampedFlash.toFixed(3) : '0';
          }

          const hudSyncInterval = GRAPHICS_QUALITY_CONFIGS[graphicsQualityRef.current].hudSyncMs;
          if (outcome.gameOver) {
            if (deathFlashRef.current) deathFlashRef.current.style.opacity = '0';
            activePointerIdRef.current = null;
            engine.clearKeys();
            engine.endPointer();
            setHud(engine.getHudSnapshot());
            if (engine.config.coop?.seed) {
              coopIgnoredStaleSeedRef.current = engine.config.coop.seed;
            }
            // Keep the Co-op room alive on Game Over so players can return to the lobby and replay together!
            cleanupActiveCoop(false);
            recordRunCompletion(engine);
            setStatusSynced('GAME_OVER');
          } else if (outcome.levelsGained > 0) {
            if (curStatus === 'LEVEL_UP') {
              queuedCardPicksRef.current += outcome.levelsGained;
              setQueuedCardPicks(queuedCardPicksRef.current);
              setQueuedCardTotal((prev) =>
                Math.max(prev + outcome.levelsGained, queuedCardPicksRef.current + 1)
              );
              setHud(engine.getHudSnapshot());
            } else {
              const rolled = engine.rollChoices();
              setHud(engine.getHudSnapshot());
              if (rolled.length > 0) {
                if (outcome.levelsGained > 1) {
                  queuedCardPicksRef.current += outcome.levelsGained - 1;
                  setQueuedCardPicks(queuedCardPicksRef.current);
                  setQueuedCardTotal((prev) =>
                    Math.max(prev + outcome.levelsGained, queuedCardPicksRef.current + 1)
                  );
                }
                activePointerIdRef.current = null;
                engine.clearKeys();
                engine.endPointer();
                if (engine.config.coop) {
                  engine.setCoopLevelUpShield(true);
                }
                setChoices(rolled);
                setStatusSynced('LEVEL_UP');
              }
            }
          } else if (
            (engine.hasPlayerMoved && !lastHasMovedRef.current) ||
            now - lastHudSync >= hudSyncInterval
          ) {
            lastHudSync = now;
            lastHasMovedRef.current = engine.hasPlayerMoved;
            setHud(engine.getHudSnapshot());
          }
        }
      } else {
        autoQualityCtrlRef.current.clearWindow();
        const bossEls = bossArrowElsRef.current;
        for (let i = 0; i < bossEls.length; i++) {
          const el = bossEls[i];
          if (el && el.style.display !== 'none') el.style.display = 'none';
        }
        const allyEls = allyArrowElsRef.current;
        for (let i = 0; i < allyEls.length; i++) {
          const el = allyEls[i];
          if (el && el.style.display !== 'none') el.style.display = 'none';
        }
        const relicEls = relicArrowElsRef.current;
        for (let i = 0; i < relicEls.length; i++) {
          const el = relicEls[i];
          if (el && el.style.display !== 'none') el.style.display = 'none';
        }
        renderer.renderGame(engine, 0);
      }

          consecutiveTickErrors = 0;
          } catch (err) {
            consecutiveTickErrors++;
            console.error('[Magic Geometry 3D tick]', err);
            if (consecutiveTickErrors >= 5) {
              const msg = err instanceof Error ? err.message : 'Erreur interne du moteur 3D.';
              setWebglError(msg);
              return;
            }
          }

          if (!earlyReturn && !disposed) {
            renderer.scheduleNextTick(tick);
          }
    };

        renderer.scheduleNextTick(tick);

        cleanupRenderer = () => {
          setPrepOverlay(null);
          cleanupActiveCoop();
          if (menuExitTimerRef.current !== null) {
            window.clearTimeout(menuExitTimerRef.current);
            menuExitTimerRef.current = null;
          }
          if (toastTimerRef.current !== null) {
            window.clearTimeout(toastTimerRef.current);
            toastTimerRef.current = null;
          }
          for (const tid of postLaunchResizeTimers) {
            window.clearTimeout(tid);
          }
          window.removeEventListener('resize', handleWindowResize);
          window.removeEventListener('orientationchange', handleWindowResize);
          window.removeEventListener('pageshow', handleWindowResize);
          if (window.visualViewport) {
            window.visualViewport.removeEventListener('resize', handleWindowResize);
          }
          ro.disconnect();
          if (contextLostBannerTimer !== null) {
            window.clearTimeout(contextLostBannerTimer);
            contextLostBannerTimer = null;
          }
          renderer.onContextLostChange = undefined;
          renderer.dispose();
          rendererRef.current = null;
        };
      });
    });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(bootRafId);
      if (enginePreloadTimer !== null) {
        window.clearTimeout(enginePreloadTimer);
        enginePreloadTimer = null;
      }
      if (cleanupRenderer) {
        cleanupRenderer();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rendererRetryKey]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        engineRef.current?.clearKeys();
        engineRef.current?.endPointer();
        const willOpen = !debugPanelOpenRef.current;
        if (willOpen) {
          enterDebugSandbox();
        }
        setDebugPanelOpen(willOpen);
        return;
      }

      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        if (e.key === 'Escape' && debugPanelOpenRef.current) {
          setDebugPanelOpen(false);
        }
        return;
      }

      const k = e.key.toLowerCase();
      if (k === 'm') {
        handleToggleMute();
        return;
      }

      if (k === 'p' || e.key === 'Escape') {
        if (debugPanelOpenRef.current) {
          setDebugPanelOpen(false);
          return;
        }
        if (roadmapOpen) {
          setRoadmapOpen(false);
          return;
        }
        if (arenaModalOpen) {
          acknowledgeUnlockKeys(unseenInfo.arenaKeys);
          setArenaModalOpen(false);
          return;
        }
        if (cubeStudioOpen) {
          acknowledgeUnlockKeys(unseenInfo.hypercubeKeys);
          setCubeStudioOpen(false);
          return;
        }
        if (codexOpen) {
          setCodexOpen(false);
          return;
        }
        if (statusRef.current === 'PLAYING' || statusRef.current === 'PAUSED') {
          handleTogglePause();
          return;
        }
      }

      if (statusRef.current === 'LEVEL_UP') {
        const pending = pendingEvolutionRef.current;
        if (pending) {
          const idx = k === '1' ? 0 : k === '2' ? 1 : k === '3' ? 2 : k === '4' ? 3 : -1;
          if (pending.tier === 'variant') {
            const variants = WEAPON_DEFS[pending.weaponId].variants ?? [];
            const unlockedVars = variants.filter((v) =>
              isVariantUnlocked(weaponTreeRef.current, v.id)
            );
            if (unlockedVars.length === 0 && (k === '1' || k === 'enter' || k === ' ')) {
              handleSkipVariant();
              return;
            }
            if (idx >= 0 && variants[idx] && isVariantUnlocked(weaponTreeRef.current, variants[idx].id)) {
              handleSelectVariant(variants[idx].id);
              return;
            }
          } else if (idx >= 0) {
            const activeVarId = engineRef.current?.weaponVariants[pending.weaponId];
            const branchUlts = getUltimatesForWeapon(pending.weaponId, activeVarId);
            const allUlts = WEAPON_DEFS[pending.weaponId].ultimates ?? [];
            const rawVisibleUlts = activeVarId && branchUlts.length > 0 ? branchUlts : allUlts;
            const anyPickableInBranch = rawVisibleUlts.some(
              (u) =>
                isUltimateUnlocked(weaponTreeRef.current, pending.weaponId, u.id) &&
                hasUltimatePrerequisiteMet(weaponTreeRef.current, pending.weaponId, u.id)
            );
            const defaultUlt = allUlts[0];
            const visibleUlts =
              anyPickableInBranch || !defaultUlt || rawVisibleUlts.some((u) => u.id === defaultUlt.id)
                ? rawVisibleUlts
                : [defaultUlt, ...rawVisibleUlts];
            const chosen = visibleUlts[idx];
            if (chosen) {
              const isUnlockedTree = isUltimateUnlocked(
                weaponTreeRef.current,
                pending.weaponId,
                chosen.id
              );
              const prereqMet = hasUltimatePrerequisiteMet(
                weaponTreeRef.current,
                pending.weaponId,
                chosen.id
              );
              if (isUnlockedTree && prereqMet) {
                handleSelectUltimate(chosen.id);
                return;
              }
            }
          }
        } else {
          if (k === '1' && choices[0]) {
            handleSelectChoice(choices[0]);
            return;
          }
          if (k === '2' && choices[1]) {
            handleSelectChoice(choices[1]);
            return;
          }
          if (k === '3' && choices[2]) {
            handleSelectChoice(choices[2]);
            return;
          }
          if (k === 'r') {
            handleReroll();
            return;
          }
        }
      }

      const allowMoveInput =
        statusRef.current === 'PLAYING' ||
        (statusRef.current === 'INTRO_CINEMATIC' && introControlUnlockedRef.current);

      if (statusRef.current === 'COOP_LOBBY') {
        if (
          k === 'arrowup' ||
          k === 'arrowdown' ||
          k === 'arrowleft' ||
          k === 'arrowright' ||
          k === 'w' ||
          k === 'a' ||
          k === 's' ||
          k === 'd' ||
          k === 'z' ||
          k === 'q'
        ) {
          e.preventDefault();
        }
        coopLobbyKeysRef.current.add(k);
      }

      if (allowMoveInput) {
        if (
          k === 'arrowup' ||
          k === 'arrowdown' ||
          k === 'arrowleft' ||
          k === 'arrowright' ||
          k === ' '
        ) {
          e.preventDefault();
        }
        engineRef.current?.setKey(e.key, true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (statusRef.current === 'COOP_LOBBY') {
        coopLobbyKeysRef.current.delete(k);
      }
      engineRef.current?.setKey(e.key, false);
    };

    const onBlur = () => {
      activePointerIdRef.current = null;
      coopLobbyKeysRef.current.clear();
      engineRef.current?.clearKeys();
      engineRef.current?.endPointer();
    };

    const isTextField = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable));
    };

    const onGesture = (e: Event) => {
      e.preventDefault();
    };

    const onSelectStart = (e: Event) => {
      if (!isTextField(e.target)) {
        e.preventDefault();
      }
    };

    const onContextMenu = (e: Event) => {
      if (!isTextField(e.target)) {
        e.preventDefault();
      }
    };

    const onMultiTouch = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('gesturestart', onGesture, { passive: false });
    document.addEventListener('gesturechange', onGesture, { passive: false });
    document.addEventListener('gestureend', onGesture, { passive: false });
    document.addEventListener('selectstart', onSelectStart);
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('touchstart', onMultiTouch, { passive: false });
    document.addEventListener('touchmove', onMultiTouch, { passive: false });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('gesturestart', onGesture);
      document.removeEventListener('gesturechange', onGesture);
      document.removeEventListener('gestureend', onGesture);
      document.removeEventListener('selectstart', onSelectStart);
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('touchstart', onMultiTouch);
      document.removeEventListener('touchmove', onMultiTouch);
    };
  }, [
    acknowledgeUnlockKeys,
    arenaModalOpen,
    codexOpen,
    cubeStudioOpen,
    roadmapOpen,
    unseenInfo.arenaKeys,
    unseenInfo.hypercubeKeys,
    choices,
    enterDebugSandbox,
    handleReroll,
    handleSelectChoice,
    handleSelectVariant,
    handleSkipVariant,
    handleSelectUltimate,
    handleToggleMute,
    handleTogglePause,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const canControl =
      statusRef.current === 'PLAYING' ||
      (statusRef.current === 'INTRO_CINEMATIC' && introControlUnlockedRef.current);
    if (!canControl || !engineRef.current || engineRef.current.deathPhase !== 'none') return;
    if (e.pointerType === 'touch') setIsTouchDevice(true);
    if (activePointerIdRef.current !== null) return;
    e.preventDefault();
    gameAudio.unlock();
    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic touch events
    }
    if (e.pointerType === 'mouse') {
      lastMousePosRef.current.x = e.clientX;
      lastMousePosRef.current.y = e.clientY;
      lastMousePosRef.current.active = true;
      engineRef.current.setCursorOffset(
        e.clientX - window.innerWidth * 0.5,
        e.clientY - window.innerHeight * 0.5
      );
      if (rendererRef.current?.screenToGround(e.clientX, e.clientY, cursorGroundScratchRef.current)) {
        engineRef.current.setCursorWorldPos(
          cursorGroundScratchRef.current.x,
          cursorGroundScratchRef.current.z
        );
      }
      engineRef.current.startPointer(e.clientX, e.clientY, 'cursor');
    } else {
      lastMousePosRef.current.active = false;
      engineRef.current.clearCursorWorldPos();
      engineRef.current.startPointer(e.clientX, e.clientY, 'joystick');
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const canControl =
      statusRef.current === 'PLAYING' ||
      (statusRef.current === 'INTRO_CINEMATIC' && introControlUnlockedRef.current);
    if (!canControl || !engineRef.current) {
      return;
    }
    if (e.pointerType !== 'touch') {
      lastMousePosRef.current.x = e.clientX;
      lastMousePosRef.current.y = e.clientY;
      lastMousePosRef.current.active = true;
      engineRef.current.setCursorOffset(
        e.clientX - window.innerWidth * 0.5,
        e.clientY - window.innerHeight * 0.5
      );
      if (rendererRef.current?.screenToGround(e.clientX, e.clientY, cursorGroundScratchRef.current)) {
        engineRef.current.setCursorWorldPos(
          cursorGroundScratchRef.current.x,
          cursorGroundScratchRef.current.z
        );
      }
    }
    if (!engineRef.current.pointerActive) {
      return;
    }
    if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
      return;
    }
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      handlePointerUp(e);
      return;
    }
    e.preventDefault();
    engineRef.current.movePointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e && activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
      return;
    }
    activePointerIdRef.current = null;
    engineRef.current?.endPointer();
  };

  const hpPct = hud ? Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100)) : 100;
  const xpPct = hud
    ? hud.level >= hud.maxRunLevel
      ? 100
      : Number.isFinite(hud.xp) && Number.isFinite(hud.xpToNext) && hud.xpToNext > 0
        ? Math.max(0, Math.min(100, (hud.xp / hud.xpToNext) * 100))
        : 0
    : 0;
  const prevXpTrackRef = useRef<{ level: number; pct: number }>({ level: 1, pct: 0 });
  const xpSnapNoTransition =
    !hud ||
    hud.level !== prevXpTrackRef.current.level ||
    xpPct < prevXpTrackRef.current.pct - 0.1;
  useEffect(() => {
    if (hud) {
      prevXpTrackRef.current = { level: hud.level, pct: xpPct };
    } else {
      prevXpTrackRef.current = { level: 1, pct: 0 };
    }
  }, [hud?.level, xpPct, hud !== null]);
  const filledBlocks = Math.round((hpPct / 100) * 10);
  const lowHp = hpPct <= 30;
  const lowHpSeverity =
    hud && (!hud.deathPhase || hud.deathPhase === 'none') && hpPct <= 50
      ? Math.max(0, Math.min(1, (50 - hpPct) / 50))
      : 0;
  const activeSynergies = hud ? hud.synergies.filter((s) => s.active) : [];
  const accentHex = previewConfig.biome.uiAccent;

  const regimeBadgeClass =
    previewConfig.dimension.regime === 'swarm'
      ? 'bg-[#FEF3C7] text-[#B45309] border-[#D97706]'
      : previewConfig.dimension.regime === 'elite'
        ? 'bg-[#FFE4E6] text-[#BE123C] border-[#E11D48]'
        : 'bg-[#F4F4F5] text-[#18181B] border-[#52525B]';

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#0e0e10] text-[#0E0E10] select-none touch-none">
      {/* Isolated WebGL Mount — zero backdrop-blur overlays above, full physical screen height */}
      <div
        ref={canvasMountRef}
        className="webgl-canvas-mount z-0 pointer-events-none"
      />

      {webglError && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-[#0E0E10]/95 text-[#0E0E10] p-6">
          <div className="max-w-md w-full bg-[#F5F5F3] border-[3px] border-[#0E0E10] shadow-[0_8px_0_#0E0E10] p-6 space-y-4">
            <div className="text-[11px] font-mono font-extrabold uppercase tracking-widest text-[#BE123C]">
              WebGL 3D · Récupération du contexte
            </div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#0E0E10]">
              Chrome bloque temporairement WebGL sur cet onglet
            </h2>
            <p className="text-xs font-mono text-[#4C4E54] leading-relaxed">
              Après une perte de contexte précédente, Chrome met temporairement le domaine de
              l&apos;aperçu en liste bloquée en mémoire. Recharge <strong>l&apos;onglet principal du navigateur (F5 / Ctrl+R)</strong> ou rouvre l&apos;aperçu dans un nouvel onglet pour lever ce blocage Chrome.
            </p>
            <p className="text-[11px] font-mono text-[#71717A] break-words border-l-2 border-[#D4D4D8] pl-2.5">
              {webglError.slice(0, 220)}
            </p>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  safeModeRef.current = true;
                  setWebglError(null);
                  setRendererRetryKey((k) => k + 1);
                }}
                className="flex-1 py-2.5 px-3 bg-[#18181B] hover:bg-[#27272A] text-[#FFFFFF] border-2 border-[#0E0E10] text-xs font-mono font-extrabold uppercase cursor-pointer"
              >
                Réessayer 3D (Mode Sûr)
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex-1 py-2.5 px-3 bg-[#FFFFFF] hover:bg-[#E4E4E7] text-[#0E0E10] border-2 border-[#0E0E10] text-xs font-mono font-extrabold uppercase cursor-pointer"
              >
                Recharger
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Low HP (<= 50%) Crimson Edge Vignette */}
      {status !== 'TITLE_MENU' &&
        status !== 'CONSTELLATION' &&
        status !== 'INTRO_CURTAIN' &&
        lowHpSeverity > 0 && (
          <div
            className="fixed inset-0 z-10 pointer-events-none transition-opacity duration-200"
            style={{
              opacity: 0.22 + lowHpSeverity * 0.68,
              background:
                'radial-gradient(ellipse at center, transparent 48%, rgba(190, 18, 60, 0.32) 78%, rgba(136, 19, 55, 0.78) 100%)',
              boxShadow: 'inset 0 0 64px rgba(190, 18, 60, 0.55)',
            }}
          />
        )}

      {/* Pure White Obliteration Flash Overlay for 0 HP Tesseract Destruction Cinematic */}
      <div
        ref={deathFlashRef}
        className="fixed inset-0 z-40 pointer-events-none bg-[#FFFFFF]"
        style={{ opacity: 0 }}
      />

      {/* Ephemeral Debug Sandbox Warning Banner */}
      {debugSandbox && (
        <div className="fixed bottom-2 left-1/2 -translate-x-1/2 z-[105] flex flex-wrap items-center justify-center gap-2 bg-[#FEF3C7] text-[#78350F] border-2 border-[#D97706] shadow-[0_3px_0_#92400E] px-2.5 py-0.5 text-[10px] sm:text-[11px] font-mono font-extrabold max-w-[94vw] leading-snug text-center">
          <span>
            {lang === 'fr' ? 'MODE DEBUG · Hors classement' : 'DEBUG MODE · Unranked'}
          </span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            title={lang === 'fr' ? 'Recharger la page (F5)' : 'Reload page (F5)'}
            aria-label={lang === 'fr' ? 'Recharger la page (F5)' : 'Reload page (F5)'}
            className="px-1.5 py-0.5 bg-[#D97706] hover:bg-[#B45309] text-[#FFFFFF] border border-[#0E0E10] text-[10px] font-extrabold shrink-0 cursor-pointer leading-none"
          >
            F5
          </button>
        </div>
      )}

      <AnimatePresence>
      {devToast && (
        <motion.div
          key={devToast}
          initial={{ opacity: 0, y: 12, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.96 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-[max(5.5rem,calc(env(safe-area-inset-bottom,0px)+5rem))] left-1/2 -translate-x-1/2 z-50 max-w-[min(92vw,420px)] whitespace-normal text-center bg-[#0E0E10] text-[#FFFFFF] border-[2.5px] border-[#FFFFFF] shadow-[0_4px_0_#0E0E10] px-4 py-1.5 text-xs font-mono font-extrabold pointer-events-none leading-snug"
        >
          {devToast}
        </motion.div>
      )}
      {coopAfkWarnSec !== null && (
        <motion.div
          key="coop-afk-warn"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="fixed top-[max(3.5rem,calc(env(safe-area-inset-top,0px)+3rem))] left-1/2 -translate-x-1/2 z-50 bg-[#FEF3C7] text-[#92400E] border-[2.5px] border-[#D97706] shadow-[0_4px_0_#0E0E10] px-4 py-1.5 text-xs font-mono font-extrabold pointer-events-none whitespace-nowrap"
        >
          {lang === 'fr'
            ? `AFK Co-op · Déconnexion dans ${coopAfkWarnSec}s — bougez pour rester`
            : `Co-op AFK · Disconnecting in ${coopAfkWarnSec}s — move to stay`}
        </motion.div>
      )}
      </AnimatePresence>

      {/* Brief Pre-Warm & Arena Baking Overlay (Launch, Uncached Arena Switch, GPU Recalibration) */}
      <AnimatePresence>
        {prepOverlay && (
          <motion.div
            key="prep-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-[95] flex items-center justify-center bg-[#0E0E10]/68 p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-sm bg-[#F5F5F3] text-[#0E0E10] border-[2.5px] border-[#0E0E10] shadow-[0_6px_0_#0E0E10] p-5 space-y-3"
            >
              <div className="flex items-baseline justify-between gap-3">
                <div className="text-sm font-extrabold tracking-tight text-[#0E0E10] truncate">
                  {prepOverlay.title}
                </div>
                <span className="text-xs font-mono font-extrabold tabular-nums text-[#18181B] shrink-0">
                  {prepOverlay.pct}%
                </span>
              </div>
              <div className="w-full h-2.5 bg-[#E6E6E3] border-2 border-[#0E0E10] overflow-hidden">
                <div
                  className="h-full bg-[#18181B] transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.04, Math.min(1, prepOverlay.pct / 100))})` }}
                />
              </div>
              <p className="text-[11px] font-medium text-[#4C4E54] leading-snug">
                {prepOverlay.step}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================================================
          MINIMAL DARK VOID CURTAIN BEFORE "COMMENCER"
         ============================================================ */}
      <AnimatePresence>
      {status === 'INTRO_CURTAIN' && (
        <motion.div
          key="intro-curtain"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#050508] p-6"
        >
          <button
            type="button"
            onClick={() => startIntroCinematic('first_launch')}
            className="min-h-[48px] px-8 py-3 bg-[#09090D] hover:bg-[#E4E4E7] text-[#E4E4E7] hover:text-[#050508] border-2 border-[#E4E4E7]/85 hover:border-[#FFFFFF] font-mono text-xs sm:text-sm font-extrabold uppercase tracking-[0.28em] transition-all duration-200 cursor-pointer active:scale-[0.98]"
          >
            {t('introBegin')}
          </button>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Discreet Skip button during Intro Cinematic (appears after 2s) */}
      <AnimatePresence>
        {status === 'INTRO_CINEMATIC' && showIntroSkip && (
          <motion.button
            key="intro-skip-btn"
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 0.9, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.25 }}
            onClick={handleSkipIntro}
            className="fixed bottom-5 right-5 z-40 px-4 py-2 bg-[#09090D]/80 hover:bg-[#FFFFFF] text-[#E4E4E7] hover:text-[#0E0E10] border-2 border-[#E4E4E7]/70 hover:border-[#0E0E10] font-mono text-[11px] font-extrabold uppercase tracking-[0.18em] transition-colors cursor-pointer"
          >
            {lang === 'fr' ? 'Passer ›' : 'Skip ›'}
          </motion.button>
        )}
      </AnimatePresence>

      {/* ============================================================
          TITLE MENU OVERLAY — Open 3D Center Stage + Minimal Chrome
         ============================================================ */}
      {(status === 'TITLE_MENU' || menuExiting) && (() => {
        const activeArena = getSpawnArenaDef(safeSelectedArena);
        const activeWeaponDef = WEAPON_DEFS[selectedWeapon];
        const activeWeaponTxt = getWeaponBaseText(activeWeaponDef, lang);
        const activeWeaponColor = STARTER_COLORS[selectedWeapon];
        const locDim = localizeDimensionProfile(previewConfig.dimension, lang);
        const closeMenuPopovers = () => {
          setStarterPickerOpen(false);
          setMobileDimOpen(false);
          setAdvancedDimOpen(false);
        };
        const tesseractSwatch = (sizeClass = 'w-4 h-4') => (
          <span
            className={`relative ${sizeClass} border border-[#0E0E10] flex items-center justify-center shrink-0 ${
              progression.enchantEnabled ? 'enchant-swatch-glint' : ''
            }`}
            style={{
              backgroundColor: getTesseractColorDef(progression.selectedTesseractColor).css,
            }}
          >
            <span
              className="w-1.5 h-1.5 rotate-45 border border-[#0E0E10]"
              style={{
                backgroundColor: getEnergyColorDef(progression.selectedEnergyColor).css,
              }}
            />
          </span>
        );
        const renderStarterPickerPanel = (compact = false) => (
          <motion.div
            key={compact ? 'starter-picker-mobile' : 'starter-picker-desktop'}
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`bg-[#F7F7F5] border-2 border-[#0E0E10] shadow-[0_4px_0_#0E0E10] p-3 space-y-2.5 ${
              compact ? 'w-full' : 'w-[420px] max-w-[92vw]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-extrabold text-[#0E0E10]">
                  {t('starterTitle')}
                </span>
                {unseenInfo.startersCount > 0 && (
                  <NotifyBadge count={unseenInfo.startersCount} tone="amber" className="h-[15px] min-w-[15px] px-1 text-[8px]" />
                )}
              </div>
              <button
                type="button"
                onClick={() => setStarterPickerOpen(false)}
                aria-label="Close weapon picker"
                className="w-7 h-7 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border border-[#0E0E10] flex items-center justify-center cursor-pointer transition-colors"
              >
                <UiIcon kind="close" size={13} />
              </button>
            </div>

            <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-3'} gap-1.5`}>
              {FIVE_STARTER_WEAPONS.map((id) => {
                const unlocked = isStarterWeaponUnlocked(id, effectiveCompatLevel);
                const reqTier = getUnlockTierForLevel(STARTER_UNLOCK_LEVELS[id]);
                const active = selectedWeapon === id && unlocked;
                const def = WEAPON_DEFS[id];
                const wColor = STARTER_COLORS[id];
                const wRarity = def.rarity ?? 'common';
                const starterKey = getUnlockKey('starter', id);
                const isUnseen = unlocked && unseenInfo.unseenKeys.has(starterKey);
                const baseTxt = getWeaponBaseText(def, lang);
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={!unlocked}
                    data-tier={unlocked && !active ? wRarity : undefined}
                    onClick={() => {
                      if (!unlocked) return;
                      gameAudio.playUiClick();
                      setSelectedWeapon(id);
                      acknowledgeUnlockKeys([starterKey]);
                      setStarterPickerOpen(false);
                    }}
                    style={active ? { backgroundColor: wColor } : undefined}
                    className={`relative min-h-[54px] px-2 py-2 border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      !unlocked
                        ? 'bg-[#E4E4E7] border-[#A1A1AA] text-[#71717A] opacity-75 cursor-not-allowed'
                        : active
                          ? 'text-[#FFFFFF] border-[#0E0E10] shadow-[0_2px_0_#0E0E10]'
                          : 'metallic-rarity-panel text-[#0E0E10] border-[#0E0E10] hover:brightness-95'
                    }`}
                  >
                    {isUnseen && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#F59E0B] border border-[#0E0E10]"
                      />
                    )}
                    {unlocked && TIER_CARRY_WEAPONS[effectiveMissionTier] === id && (
                      <span className="absolute top-0.5 left-0.5 px-1 py-[1px] text-[7.5px] font-mono font-black uppercase bg-[#FEF3C7] text-[#B45309] border border-[#B45309] leading-none">
                        {lang === 'fr' ? 'PHARE' : 'CARRY'}
                      </span>
                    )}
                    <WeaponIcon id={id} size={18} tone={active ? 'light' : 'dark'} />
                    <span className="text-[10.5px] font-mono font-extrabold leading-none whitespace-nowrap">
                      {!unlocked
                        ? lang === 'fr'
                          ? `Palier ${reqTier}`
                          : `Tier ${reqTier}`
                        : compact && lang !== 'fr'
                          ? MOBILE_STARTER_LABELS[id]
                          : baseTxt.shortName}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] text-[#3F3F46] leading-snug pt-2 border-t border-[#0E0E10]/12">
              <strong style={{ color: activeWeaponColor }}>{activeWeaponTxt.shortName}</strong>
              {' · '}
              {activeWeaponTxt.description}
            </p>
            {(() => {
              const av = getArenaVariantDef(progression.selectedArena);
              return (
                <div className="mt-1.5 flex items-center gap-1.5 px-2 py-1 bg-[#FFFFFF] border border-[#0E0E10] text-[10px] font-mono font-bold">
                  <span
                    className="px-1.5 py-0.5 text-[8.5px] font-black uppercase text-[#FFFFFF] shrink-0"
                    style={{ backgroundColor: av.colorHex }}
                  >
                    {lang === 'fr' ? av.nameFr : av.nameEn}
                  </span>
                  <span className="text-[#3F3F46] truncate">
                    {lang === 'fr' ? av.twistFr : av.twistEn}
                  </span>
                </div>
              );
            })()}
          </motion.div>
        );
        const renderDimensionPopoverPanel = (compact = false) => (
          <motion.div
            key={compact ? 'dim-picker-mobile' : 'dim-picker-desktop'}
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`bg-[#F7F7F5] border-2 border-[#0E0E10] shadow-[0_4px_0_#0E0E10] p-3 space-y-2.5 ${
              compact ? 'w-full' : 'w-[340px] max-w-[92vw]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0E0E10]">
                {t('dimensionSeed')}
              </span>
              <div className="flex items-center gap-1.5">
                <span className={`px-1.5 py-0.5 border text-[9.5px] font-mono font-extrabold ${regimeBadgeClass}`}>
                  {locDim.regimeLabel}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMobileDimOpen(false);
                    setAdvancedDimOpen(false);
                  }}
                  aria-label="Close dimension"
                  className="w-7 h-7 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border border-[#0E0E10] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <UiIcon kind="close" size={13} />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={dimensionInput}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setDimensionInput(val);
                  setIsCustomSeed(val.trim().length > 0);
                }}
                placeholder="NOVA-418, CHAOS..."
                aria-label={t('dimensionSeed')}
                className="flex-1 min-w-0 h-9 px-2.5 bg-[#FFFFFF] border-2 border-[#0E0E10] text-sm font-mono font-extrabold text-[#0E0E10] uppercase"
              />
              <button
                type="button"
                onClick={() => {
                  setDimensionInput(generateDimensionWord());
                  setIsCustomSeed(true);
                }}
                className="h-9 px-2.5 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] text-[11px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
              >
                <UiIcon kind="dice" size={13} />
                <span>{t('randomBtn')}</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['auto', t('regimeAutoShort')],
                  ['swarm', t('regimeSwarmShort')],
                  ['elite', t('regimeEliteShort')],
                ] as const
              ).map(([val, label]) => {
                const active = regimeOverride === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setRegimeOverride(val)}
                    aria-pressed={active}
                    className={`h-8 border-2 border-[#0E0E10] text-[11px] font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? val === 'swarm'
                          ? 'bg-[#D97706] text-[#FFFFFF]'
                          : val === 'elite'
                            ? 'bg-[#E11D48] text-[#FFFFFF]'
                            : 'bg-[#18181B] text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] text-[#0E0E10] hover:bg-[#ECECE8]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="text-[10.5px] font-mono text-[#52525B] leading-snug pt-1.5 border-t border-[#0E0E10]/12">
              <span className="font-bold text-[#0E0E10]">{locDim.title}</span>
              {' · '}
              {locDim.difficultyLabel}
              {' · '}
              Boss · {locDim.bossTitle}
            </div>
          </motion.div>
        );
        return (
        <>
          {/* MOBILE / TABLET (< lg): Featherweight Top Bar + Open 3D Stage + Compact Thumb Dock */}
          <div className="fixed inset-0 z-30 lg:hidden flex flex-col justify-between safe-frame pointer-events-none">
            <div className="flex flex-col gap-2">
              {/* Row 1: Full-width brand title + dedicated version tag (zero overlap at any width) */}
              <header
                className={`bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10] px-3 py-2 flex items-center justify-between gap-2 overflow-hidden ${
                  menuExiting
                    ? 'pointer-events-none ui-dock-left-out'
                    : 'pointer-events-auto ui-panel-enter'
                }`}
              >
                <h1 className="font-[family-name:var(--font-display)] text-[14px] min-[400px]:text-[15.5px] font-extrabold tracking-[-0.02em] leading-none text-[#0E0E10] whitespace-nowrap truncate">
                  MAGIC GEOMETRY
                </h1>
                <span className="text-[10px] font-mono font-bold text-[#52525B] tabular-nums whitespace-nowrap shrink-0">
                  {GAME_VERSION}
                </span>
              </header>

              {/* Row 2: Polygons & Level (left) + 4 quiet icon buttons (right) */}
              <div
                className={`flex items-center justify-between gap-1.5 ${
                  menuExiting
                    ? 'pointer-events-none ui-dock-right-out'
                    : 'pointer-events-auto ui-panel-delay-1'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    data-polygon-wallet="true"
                    onClick={() => {
                      closeMenuPopovers();
                      openConstellation('TITLE_MENU');
                    }}
                    aria-label={`${merits.killBank} ${t('miniTesseractsUnit')}`}
                    className="inline-flex items-center gap-1 h-8 px-2 bg-[#FEF9C3] active:bg-[#FDE047] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] text-[10.5px] font-mono font-extrabold text-[#0E0E10] tabular-nums whitespace-nowrap cursor-pointer"
                  >
                    <PolygonResourceIcon size={11} animate={false} />
                    <span>{formatPolygonAmount(merits.killBank, lang)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenuPopovers();
                      openV4Hub('contracts');
                    }}
                    aria-label={`${v4Store.prismShards} ${t('prismShardsLabel')}`}
                    className="relative inline-flex items-center gap-1 h-8 px-2 bg-[#E0F2FE] active:bg-[#BAE6FD] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] text-[10.5px] font-mono font-extrabold text-[#0369A1] tabular-nums whitespace-nowrap cursor-pointer"
                  >
                    <PrismShardIcon className="w-3 h-3 shrink-0" />
                    <span>{v4Store.prismShards.toLocaleString()}</span>
                    {v4ClaimableContractsCount > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#F59E0B] border border-[#0E0E10]"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiModal(true);
                      closeMenuPopovers();
                      setRoadmapOpen(true);
                    }}
                    aria-label={`${t('levelRoadmap')}, ${lang === 'fr' ? 'Palier' : 'Tier'} ${effectiveMissionTier}/${MAX_MISSION_TIER}`}
                    className="inline-flex items-center gap-1 h-8 px-2 bg-[#F7F7F5]/95 active:bg-[#0E0E10] active:text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] text-[10.5px] font-mono font-extrabold tabular-nums whitespace-nowrap cursor-pointer"
                  >
                    <MissionGlyph
                      kind={
                        MISSION_TIERS[Math.min(effectiveMissionTier, MAX_MISSION_TIER - 1)]?.icon ??
                        'multi'
                      }
                      size={13}
                    />
                    <span>{lang === 'fr' ? `P.${effectiveMissionTier}/${MAX_MISSION_TIER}` : `T.${effectiveMissionTier}/${MAX_MISSION_TIER}`}</span>
                    {(unseenInfo.roadmapCount + claimableRoadmapCount) > 0 && (
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 bg-[#F59E0B] border border-[#0E0E10] rounded-full shrink-0"
                      />
                    )}
                  </button>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiModal(true);
                      closeMenuPopovers();
                      setArenaModalOpen(false);
                      setCubeStudioOpen(true);
                    }}
                    aria-label={t('cubeStudioTitle')}
                    className="relative w-8 h-8 bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center justify-center cursor-pointer"
                  >
                    {tesseractSwatch('w-4 h-4')}
                    {unseenInfo.hypercubeCount > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-[#F59E0B] border border-[#0E0E10]"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenuPopovers();
                      openNewsInbox();
                    }}
                    aria-label={lang === 'fr' ? 'Boîte des News' : 'News Inbox'}
                    className="relative w-8 h-8 bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center justify-center cursor-pointer"
                  >
                    <Newspaper size={14} strokeWidth={2.2} />
                    {unclaimedGiftCount > 0 ? (
                      <NotifyBadge
                        count={unclaimedGiftCount}
                        tone="amber"
                        className="absolute -top-1.5 -right-1.5 h-[15px] min-w-[15px] px-1 text-[8px]"
                      />
                    ) : unreadNewsCount > 0 ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-[#06B6D4] border border-[#0E0E10]"
                      />
                    ) : null}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiModal(true);
                      closeMenuPopovers();
                      openLeaderboardSafe('global', { closeMobileDim: true });
                    }}
                    aria-label={t('leaderboardBtn')}
                    className="relative w-8 h-8 bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center justify-center cursor-pointer"
                  >
                    <Trophy size={14} strokeWidth={2.2} />
                    {effectiveCloudUser && (
                      <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-[#059669] border border-[#0E0E10]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiClick();
                      closeMenuPopovers();
                      setSettingsOpen(true);
                    }}
                    aria-label={t('settings')}
                    className="w-8 h-8 bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center justify-center cursor-pointer"
                  >
                    <UiIcon kind="settings" size={14} />
                  </button>
                </div>
              </div>

              {/* Row 3: Direct Active Mission Strip (opens roadmap directly at active mission) */}
              <div
                className={
                  menuExiting
                    ? 'pointer-events-none ui-dock-left-out'
                    : 'pointer-events-auto ui-panel-delay-1'
                }
              >
                <ActiveMissionCard
                  missionStore={missionStore}
                  meritStore={merits}
                  weaponTree={weaponTree}
                  lang={lang}
                  compact
                  onOpenRoadmap={() => {
                    gameAudio.playUiModal(true);
                    closeMenuPopovers();
                    setRoadmapOpen(true);
                  }}
                  onClaimMissionTiers={handleClaimMissionTiers}
                />
              </div>
            </div>

            {/* Open Center Stage — 70%+ unobstructed 3D Tesseract */}
            <div className="flex-1 pointer-events-none" aria-hidden="true" />

            {/* Compact Floating Bottom Controls (No Heavy Nested Box) */}
            <div
              className={`space-y-1.5 max-w-2xl w-full mx-auto ${
                menuExiting
                  ? 'pointer-events-none ui-dock-right-out'
                  : 'pointer-events-auto ui-panel-delay-1'
              }`}
            >
              <AnimatePresence>
                {starterPickerOpen && renderStarterPickerPanel(true)}
                {!starterPickerOpen && mobileDimOpen && renderDimensionPopoverPanel(true)}
              </AnimatePresence>

              {/* Row 1: Arena + Starter Weapon selectors */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiModal(true);
                    closeMenuPopovers();
                    setCubeStudioOpen(false);
                    setArenaModalOpen(true);
                  }}
                  className="relative h-11 px-2 bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center gap-2 text-left overflow-hidden cursor-pointer"
                >
                  <ArenaPreviewGlyph arenaId={activeArena.id} accentCss={activeArena.accentCss} locked={false} compact />
                  <span className="min-w-0 flex-1 text-[11px] font-extrabold text-[#0E0E10] truncate">
                    {activeArena.name}
                  </span>
                  {unseenInfo.arenasCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[#F59E0B] border border-[#0E0E10] shrink-0"
                    />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiClick();
                    setMobileDimOpen(false);
                    setStarterPickerOpen((v) => !v);
                  }}
                  aria-expanded={starterPickerOpen}
                  className={`relative h-11 px-2.5 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center justify-between gap-1.5 overflow-hidden cursor-pointer ${
                    starterPickerOpen ? 'bg-[#0E0E10] text-[#FFFFFF]' : 'bg-[#F7F7F5]/95 text-[#0E0E10]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <WeaponIcon id={selectedWeapon} size={17} tone={starterPickerOpen ? 'light' : 'dark'} />
                    <span className="text-[11px] font-extrabold truncate">
                      {lang === 'fr' ? activeWeaponTxt.shortName : MOBILE_STARTER_LABELS[selectedWeapon]}
                    </span>
                  </span>
                  <span className="flex items-center gap-1 shrink-0">
                    {unseenInfo.startersCount > 0 && (
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full bg-[#F59E0B] border border-[#0E0E10]"
                      />
                    )}
                    <ChevronDown
                      size={14}
                      strokeWidth={2.4}
                      className={`transition-transform duration-150 ${starterPickerOpen ? 'rotate-180' : ''}`}
                    />
                  </span>
                </button>
              </div>

              {/* Row 2: Dominant Play CTA + V4 Hub Trigger + Compact Seed Trigger */}
              <div className="grid grid-cols-[1fr_auto_auto] gap-1.5">
                <ChromeTiltButton
                  tiltDeg={6}
                  onClick={() => {
                    closeMenuPopovers();
                    startRun();
                  }}
                  style={{ backgroundColor: accentHex }}
                  className="cta-prism-sweep h-12 px-4 text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-[15px] font-black tracking-wide flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <UiIcon kind="play" size={16} />
                  <span>{lang === 'fr' ? 'JOUER' : 'PLAY'}</span>
                </ChromeTiltButton>
                <button
                  type="button"
                  onClick={() => {
                    closeMenuPopovers();
                    openV4Hub('cores');
                  }}
                  aria-label={t('v4HubTitle')}
                  className={`relative h-12 px-2.5 border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-[10.5px] font-mono font-black flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    v4Store.selectedRunModifierIds.length > 0
                      ? 'bg-[#0E0E10] text-[#FDE047]'
                      : 'bg-[#FFFBEB] text-[#B45309]'
                  }`}
                >
                  <PrismShardIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="tabular-nums">{v4EquippedCoresCount}/2</span>
                  {v4Store.selectedRunModifierIds.length > 0 && (
                    <span className="px-1 py-0.5 text-[8.5px] bg-[#D97706] text-[#FFFFFF] tabular-nums leading-none">
                      +{v4Store.selectedRunModifierIds.length}
                    </span>
                  )}
                  {v4ClaimableContractsCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#F59E0B] border border-[#0E0E10]"
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiClick();
                    setStarterPickerOpen(false);
                    setMobileDimOpen((v) => !v);
                  }}
                  aria-expanded={mobileDimOpen}
                  aria-label={t('dimensionSeed')}
                  className={`h-12 px-3 border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-[11px] font-mono font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    mobileDimOpen ? 'bg-[#18181B] text-[#FFFFFF]' : 'bg-[#F7F7F5]/95 text-[#0E0E10]'
                  }`}
                >
                  <UiIcon kind="dice" size={14} />
                  <span className="whitespace-nowrap">{dimensionInput || 'AUTO'}</span>
                </button>
              </div>

              {/* Row 3: Clean 3-tab bottom bar (zero overflow) */}
              <nav aria-label="Mobile navigation" className="grid grid-cols-3 gap-1.5">
                <ChromeTiltButton
                  tiltDeg={6}
                  data-tier="rare"
                  onClick={() => {
                    closeMenuPopovers();
                    openConstellation('TITLE_MENU');
                  }}
                  className="relative min-h-[42px] px-1.5 py-1 metallic-rarity-panel border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] text-[10px] leading-tight font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <MeritOrbVisual
                    tier={
                      merits.reserve.ultimate > 0
                        ? 'ultimate'
                        : merits.reserve.powerful > 0
                          ? 'powerful'
                          : 'normal'
                    }
                    size={12}
                  />
                  <span className="text-center leading-tight">{t('catConstellation')}</span>
                  {unseenInfo.constellationsCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[#06B6D4] border border-[#0E0E10] shrink-0"
                    />
                  )}
                </ChromeTiltButton>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiModal(true);
                    closeMenuPopovers();
                    openLeaderboardSafe('v2_relay', { closeMobileDim: true });
                  }}
                  className="h-10 px-2 bg-[#0E0E10] text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] text-[11px] font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap overflow-hidden cursor-pointer"
                >
                  <Users size={13} strokeWidth={2.3} />
                  <span className="truncate">{t('coopBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeMenuPopovers();
                    setCodexOpen(true);
                  }}
                  className="relative h-10 px-2 bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] text-[11px] font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap overflow-hidden cursor-pointer"
                >
                  <UiIcon kind="codex" size={13} />
                  <span className="truncate">{t('codex')}</span>
                  {unseenInfo.codexTotalCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[#F59E0B] border border-[#0E0E10] shrink-0"
                    />
                  )}
                </button>
              </nav>
            </div>
          </div>

          {/* DESKTOP (>= lg): Single Floating Top Bar + Pure Open 3D Stage + Slim Centered Launch Strip */}
          <div className="fixed inset-0 z-30 hidden lg:flex flex-col justify-between p-6 pointer-events-none">
            {/* Top Bar — 3 Clean Zones */}
            <header
              className={`w-full max-w-[1380px] mx-auto bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10] px-5 py-2.5 flex items-center justify-between gap-8 ${
                menuExiting
                  ? 'pointer-events-none ui-dock-left-out'
                  : 'pointer-events-auto ui-panel-enter'
              }`}
            >
              {/* Zone 1: Brand + Dedicated Version Line */}
              <div className="flex flex-col leading-none gap-1 shrink-0">
                <h1 className="font-[family-name:var(--font-display)] text-[17px] font-extrabold tracking-[-0.03em] text-[#0E0E10] whitespace-nowrap chromatic-title">
                  MAGIC GEOMETRY
                </h1>
                <span className="text-[10.5px] font-mono font-bold text-[#52525B] tabular-nums">
                  {GAME_VERSION}
                </span>
              </div>

              {/* Zone 2: 4 Clean Single-Line Nav Links */}
              <nav aria-label="Main navigation" className="flex items-center gap-6 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiModal(true);
                    closeMenuPopovers();
                    setCubeStudioOpen(false);
                    setArenaModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#27272A] hover:text-[#0E0E10] underline-offset-4 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{t('tabArenas')}</span>
                  {unseenInfo.arenasCount > 0 && (
                    <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiModal(true);
                    closeMenuPopovers();
                    setArenaModalOpen(false);
                    setCubeStudioOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#27272A] hover:text-[#0E0E10] underline-offset-4 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {tesseractSwatch('w-3.5 h-3.5')}
                  <span>{t('tabHypercube')}</span>
                  {unseenInfo.hypercubeCount > 0 && (
                    <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeMenuPopovers();
                    openConstellation('TITLE_MENU');
                  }}
                  className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#27272A] hover:text-[#0E0E10] underline-offset-4 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{t('catConstellation')}</span>
                  {unseenInfo.constellationsCount > 0 && (
                    <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#06B6D4]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiModal(true);
                    closeMenuPopovers();
                    setCodexOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#27272A] hover:text-[#0E0E10] underline-offset-4 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{t('codex')}</span>
                  {unseenInfo.codexTotalCount > 0 && (
                    <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                  )}
                </button>
              </nav>

              {/* Zone 3: Wallet, Level & Compact Utility Icons */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-polygon-wallet="true"
                  onClick={() => {
                    closeMenuPopovers();
                    openConstellation('TITLE_MENU');
                  }}
                  title={lang === 'fr' ? 'Vos Polygones (cliquer pour améliorer)' : 'Your Polygons (click to upgrade)'}
                  className="inline-flex items-center gap-1.5 h-9 px-3 bg-[#FEF9C3] hover:bg-[#FDE047] border border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] text-xs font-mono font-black text-[#0E0E10] tabular-nums whitespace-nowrap cursor-pointer transition-colors"
                >
                  <PolygonResourceIcon size={14} animate />
                  <span>{formatPolygonAmount(merits.killBank, lang)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    closeMenuPopovers();
                    openV4Hub('contracts');
                  }}
                  title={t('prismShardsLabel')}
                  className="relative inline-flex items-center gap-1.5 h-9 px-2.5 bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] text-xs font-mono font-black text-[#0369A1] tabular-nums whitespace-nowrap cursor-pointer transition-colors"
                >
                  <PrismShardIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{v4Store.prismShards.toLocaleString()}</span>
                  {v4ClaimableContractsCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#F59E0B] border border-[#0E0E10]"
                    />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiModal(true);
                    closeMenuPopovers();
                    setRoadmapOpen(true);
                  }}
                  title={t('levelRoadmap')}
                  className="inline-flex items-center gap-1.5 h-9 px-2.5 bg-[#FFFFFF] hover:bg-[#ECECE8] border border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] text-xs font-mono font-extrabold text-[#0E0E10] tabular-nums whitespace-nowrap cursor-pointer transition-colors"
                >
                  <MissionGlyph
                    kind={
                      MISSION_TIERS[Math.min(effectiveMissionTier, MAX_MISSION_TIER - 1)]?.icon ??
                      'multi'
                    }
                    size={14}
                  />
                  <span>{lang === 'fr' ? `P.${effectiveMissionTier}/${MAX_MISSION_TIER}` : `T.${effectiveMissionTier}/${MAX_MISSION_TIER}`}</span>
                  {(unseenInfo.roadmapCount + claimableRoadmapCount) > 0 && (
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[#F59E0B] border border-[#0E0E10] shrink-0"
                    />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    closeMenuPopovers();
                    openNewsInbox();
                  }}
                  aria-label={lang === 'fr' ? 'Boîte des News' : 'News Inbox'}
                  title={lang === 'fr' ? 'Nouveautés & Cadeaux' : 'News & Gifts'}
                  className="relative w-9 h-9 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Newspaper size={15} strokeWidth={2.2} />
                  {unclaimedGiftCount > 0 ? (
                    <NotifyBadge
                      count={unclaimedGiftCount}
                      tone="amber"
                      className="absolute -top-1.5 -right-1.5 h-[15px] min-w-[15px] px-1 text-[8px]"
                    />
                  ) : unreadNewsCount > 0 ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-[#06B6D4] border border-[#0E0E10]"
                    />
                  ) : null}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiModal(true);
                    closeMenuPopovers();
                    openLeaderboardSafe('global');
                  }}
                  aria-label={t('leaderboardBtn')}
                  title={t('leaderboardBtn')}
                  className="relative w-9 h-9 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Trophy size={15} strokeWidth={2.2} />
                  {effectiveCloudUser && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-[#059669] border border-[#0E0E10]"
                    />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiClick();
                    closeMenuPopovers();
                    setSettingsOpenCredits(false);
                    setSettingsOpen(true);
                  }}
                  aria-label={t('settings')}
                  title={t('settings')}
                  className="w-9 h-9 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <UiIcon kind="settings" size={16} />
                </button>
              </div>
            </header>

            {/* Open 3D Stage with Compact Floating Active Mission Dock at Top-Left */}
            <div className="flex-1 w-full max-w-[1380px] mx-auto pt-3 flex items-start justify-start pointer-events-none">
              <div
                className={
                  menuExiting
                    ? 'pointer-events-none ui-dock-left-out'
                    : 'pointer-events-auto ui-panel-delay-1'
                }
              >
                <ActiveMissionCard
                  missionStore={missionStore}
                  meritStore={merits}
                  weaponTree={weaponTree}
                  lang={lang}
                  onOpenRoadmap={() => {
                    gameAudio.playUiModal(true);
                    closeMenuPopovers();
                    setRoadmapOpen(true);
                  }}
                  onClaimMissionTiers={handleClaimMissionTiers}
                />
              </div>
            </div>

            {/* Bottom Row: Quiet Record | Centered Sleek Launch Bar | Credits */}
            <div
              className={`w-full max-w-[1380px] mx-auto flex flex-col items-center gap-2.5 ${
                menuExiting
                  ? 'pointer-events-none ui-dock-right-out'
                  : 'pointer-events-auto ui-panel-delay-1'
              }`}
            >
              <AnimatePresence>
                {starterPickerOpen && renderStarterPickerPanel(false)}
                {!starterPickerOpen && advancedDimOpen && renderDimensionPopoverPanel(false)}
              </AnimatePresence>

              <div className="w-full flex items-end justify-center xl:grid xl:grid-cols-[1fr_auto_1fr] xl:items-end gap-4">
                {/* Quiet personal best */}
                <div className="hidden xl:flex items-center gap-2 text-[11px] font-mono font-bold text-[#0E0E10] bg-[#ECECE8]/85 px-2 py-0.5 border border-[#0E0E10]/20 tabular-nums shrink-0 whitespace-nowrap justify-self-start">
                  <span>{formatClock(career.bestTimeSec)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{career.bestKills.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')} {t('kills').toLowerCase()}</span>
                  <span aria-hidden="true">·</span>
                  <span>{career.bestBosses} boss</span>
                </div>

                {/* Centered Single-Row Launch Bar */}
                <div className="bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_4px_0_#0E0E10] p-2 flex items-center gap-2 justify-self-center">
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiModal(true);
                      closeMenuPopovers();
                      setCubeStudioOpen(false);
                      setArenaModalOpen(true);
                    }}
                    className="h-11 px-3 bg-[#FFFFFF] hover:bg-[#ECECE8] border-2 border-[#0E0E10] flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap max-w-[210px]"
                  >
                    <ArenaPreviewGlyph arenaId={activeArena.id} accentCss={activeArena.accentCss} locked={false} compact />
                    <span className="text-xs font-extrabold text-[#0E0E10] truncate">
                      {activeArena.name}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiClick();
                      setAdvancedDimOpen(false);
                      setStarterPickerOpen((v) => !v);
                    }}
                    aria-expanded={starterPickerOpen}
                    className={`h-11 px-3 border-2 border-[#0E0E10] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                      starterPickerOpen
                        ? 'bg-[#0E0E10] text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
                    }`}
                  >
                    <WeaponIcon id={selectedWeapon} size={18} tone={starterPickerOpen ? 'light' : 'dark'} />
                    <span className="text-xs font-extrabold">{activeWeaponTxt.shortName}</span>
                    {unseenInfo.startersCount > 0 && (
                      <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#F59E0B] border border-[#0E0E10]" />
                    )}
                    <ChevronDown
                      size={14}
                      strokeWidth={2.4}
                      className={`transition-transform duration-150 ${starterPickerOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiClick();
                      setStarterPickerOpen(false);
                      setAdvancedDimOpen((v) => !v);
                    }}
                    aria-expanded={advancedDimOpen}
                    title={t('dimensionSeed')}
                    className={`h-11 px-3 border-2 border-[#0E0E10] flex items-center gap-1.5 text-xs font-mono font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                      advancedDimOpen
                        ? 'bg-[#0E0E10] text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
                    }`}
                  >
                    <UiIcon kind="dice" size={14} />
                    <span className="max-w-[96px] truncate">{dimensionInput || 'AUTO'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      closeMenuPopovers();
                      openV4Hub('cores');
                    }}
                    title={t('v4HubTitle')}
                    className={`relative h-11 px-3 border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] active:shadow-none flex items-center gap-1.5 text-xs font-mono font-black transition-colors cursor-pointer whitespace-nowrap ${
                      v4Store.selectedRunModifierIds.length > 0
                        ? 'bg-[#0E0E10] hover:bg-[#27272A] text-[#FDE047]'
                        : 'bg-[#FFFBEB] hover:bg-[#FEF3C7] text-[#B45309]'
                    }`}
                  >
                    <PrismShardIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="tabular-nums">{v4EquippedCoresCount}/2</span>
                    {v4Store.selectedRunModifierIds.length > 0 && (
                      <span className="px-1.5 py-0.5 text-[9.5px] bg-[#D97706] text-[#FFFFFF] tabular-nums leading-none">
                        +{v4Store.selectedRunModifierIds.length}
                      </span>
                    )}
                    {v4ClaimableContractsCount > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#F59E0B] border border-[#0E0E10]"
                      />
                    )}
                  </button>

                  <ChromeTiltButton
                    tiltDeg={6.5}
                    onClick={() => {
                      closeMenuPopovers();
                      startRun();
                    }}
                    style={{ backgroundColor: accentHex }}
                    className="cta-prism-sweep h-11 min-w-[164px] px-5 text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10] hover:brightness-110 active:translate-y-[2px] active:shadow-none text-sm font-black tracking-wide flex items-center justify-center gap-2 transition-all whitespace-nowrap cursor-pointer"
                  >
                    <UiIcon kind="play" size={16} />
                    <span>{lang === 'fr' ? 'JOUER' : 'PLAY'}</span>
                  </ChromeTiltButton>

                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiModal(true);
                      closeMenuPopovers();
                      openLeaderboardSafe('v2_relay');
                    }}
                    className="h-11 px-4 bg-[#0E0E10] hover:bg-[#27272A] text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] active:shadow-none text-xs font-extrabold flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer"
                  >
                    <Users size={14} strokeWidth={2.3} />
                    <span>{t('coopBtn')}</span>
                  </button>
                </div>

                {/* Quiet credits link */}
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiClick();
                    closeMenuPopovers();
                    setSettingsOpenCredits(true);
                    setSettingsOpen(true);
                  }}
                  className="hidden xl:inline-block text-[11px] font-mono font-bold text-[#0E0E10] bg-[#ECECE8]/85 hover:bg-[#FFFFFF] px-2 py-0.5 border border-[#0E0E10]/20 underline-offset-4 hover:underline transition-colors cursor-pointer shrink-0 whitespace-nowrap justify-self-end"
                >
                  {t('creditsLink')}
                </button>
              </div>
            </div>
          </div>
        </>
        );
      })()}

      {/* ============================================================
          PLAYING INTERACTION SURFACE + 3D COLORED CARTOON HUD
         ============================================================ */}
      {status !== 'TITLE_MENU' &&
        status !== 'CONSTELLATION' &&
        status !== 'INTRO_CURTAIN' &&
        status !== 'COOP_LOBBY' && (
        <>
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onLostPointerCapture={handlePointerUp}
            className={`fixed inset-0 z-10 touch-none select-none ${
              status === 'PLAYING' || (status === 'INTRO_CINEMATIC' && Boolean(hud))
                ? 'pointer-events-auto cursor-crosshair'
                : 'pointer-events-none'
            }`}
          />

          {/* Zero-GC Projected Floating Player Pseudos (Co-op 9P) */}
          <div className="fixed inset-0 z-20 pointer-events-none overflow-hidden">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                ref={(el) => {
                  coopLabelElsRef.current[idx] = el;
                }}
                style={{ display: 'none', left: 0, top: 0 }}
                className="absolute flex-col items-center gap-0.5 pointer-events-none select-none will-change-transform"
              >
                <span className="px-1.5 py-0.5 bg-[#0E0E10]/85 text-[#FFFFFF] border border-[#FFFFFF]/40 text-[9px] sm:text-[10px] font-mono font-extrabold leading-none whitespace-nowrap shadow-[0_2px_0_rgba(0,0,0,0.45)]" />
                <span className="w-12 h-1 bg-[#0E0E10]/80 border border-[#FFFFFF]/30 overflow-hidden">
                  <span className="block h-full transition-none" style={{ width: '100%' }} />
                </span>
              </div>
            ))}
          </div>

          {/* Zero-GC Projected Off-Screen Boss Edge Arrows */}
          <div className="fixed inset-0 z-20 pointer-events-none overflow-hidden">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                ref={(el) => {
                  bossArrowElsRef.current[idx] = el;
                }}
                style={{ display: 'none', left: 0, top: 0 }}
                className="absolute flex-col items-center gap-0.5 pointer-events-none select-none will-change-transform"
              >
                <div
                  className="w-6 h-6 bg-[#E11D48] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10]"
                  style={{ clipPath: 'polygon(100% 50%, 15% 12%, 35% 50%, 15% 88%)' }}
                />
                <span className="px-1 py-0.5 bg-[#0E0E10]/90 text-[#FFFFFF] border border-[#E11D48] text-[9px] font-mono font-extrabold leading-none whitespace-nowrap tabular-nums" />
                <span className="w-9 h-1 bg-[#0E0E10]/85 border border-[#FFFFFF]/35 overflow-hidden">
                  <span className="block h-full bg-[#E11D48]" style={{ width: '100%' }} />
                </span>
              </div>
            ))}
          </div>

          {/* Zero-GC Projected Off-Screen Co-op Ally Cyan Edge Arrows */}
          <div className="fixed inset-0 z-20 pointer-events-none overflow-hidden">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                ref={(el) => {
                  allyArrowElsRef.current[idx] = el;
                }}
                style={{ display: 'none', left: 0, top: 0 }}
                className="absolute flex-col items-center gap-0.5 pointer-events-none select-none will-change-transform"
              >
                <div
                  className="w-5 h-5 bg-[#06B6D4] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10]"
                  style={{ clipPath: 'polygon(100% 50%, 15% 12%, 35% 50%, 15% 88%)' }}
                />
                <span className="px-1 py-0.5 bg-[#0E0E10]/85 text-[#FFFFFF] border border-[#06B6D4] text-[8.5px] font-mono font-extrabold leading-none whitespace-nowrap tabular-nums" />
              </div>
            ))}
          </div>

          {/* Zero-GC Subtle Off-Screen Magic Tesseract Relic Edge Markers */}
          <div className="fixed inset-0 z-20 pointer-events-none overflow-hidden">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                ref={(el) => {
                  relicArrowElsRef.current[idx] = el;
                }}
                style={{ display: 'none', left: 0, top: 0 }}
                className="absolute flex-col items-center gap-0.5 pointer-events-none select-none will-change-transform opacity-90"
              >
                <div className="w-3.5 h-3.5 rotate-45 border-[1.5px] border-[#0E0E10] shadow-[0_1px_0_#0E0E10]" />
                <span className="px-1 py-0.25 bg-[#0E0E10]/82 text-[#FFFFFF] border text-[7.5px] font-mono font-extrabold leading-none whitespace-nowrap tabular-nums" />
              </div>
            ))}
          </div>

          {hud && (!hud.deathPhase || hud.deathPhase === 'none') && (
            <div
              ref={hudWrapperRef}
              className="fixed inset-0 z-20 isolate pointer-events-none flex flex-col justify-between safe-frame ui-hud-enter"
              style={
                status === 'INTRO_CINEMATIC'
                  ? { opacity: 0, transform: 'translateZ(0)' }
                  : { transform: 'translateZ(0)' }
              }
            >
              {/* Top Row */}
              <div className="space-y-1 sm:space-y-0">
                <div className="flex items-start justify-between gap-1.5 sm:gap-4">
                  {/* Top-Left 3D Telemetry Plinth */}
                  <div
                    className={`relative overflow-hidden bg-[#F7F7F5]/95 border-2 sm:border-[3px] border-[#0E0E10] chromatic-plinth-sm px-2.5 py-2 sm:px-3.5 sm:py-2.5 space-y-1.5 max-w-[238px] sm:max-w-[290px] ${
                      lowHpSeverity > 0 && status === 'PLAYING'
                        ? 'low-hp-plinth-pulse ring-2 ring-[#E11D48]/70'
                        : lowHp
                          ? 'ring-2 ring-[#E11D48]/65'
                          : 'ring-1 ring-inset ring-white'
                    }`}
                  >
                    <div className="flex items-center gap-1 sm:gap-2 text-[10px] sm:text-xs font-mono font-extrabold text-[#0E0E10] tabular-nums whitespace-nowrap leading-none">
                      <span
                        className={`px-1 sm:px-1.5 py-0.5 border border-[#0E0E10] leading-none ${
                          hud.level >= hud.maxRunLevel
                            ? 'bg-[#D97706] text-[#FFFFFF]'
                            : 'bg-[#18181B] text-[#FFFFFF]'
                        }`}
                      >
                        <span className="sm:hidden">LV {hud.level}</span>
                        <span className="hidden sm:inline">
                          LV {hud.level}
                          {hud.level >= hud.maxRunLevel ? ' · MAX' : `/${hud.maxRunLevel}`}
                        </span>
                      </span>
                      <span>{formatClock(hud.elapsedSec)}</span>
                      {(hud.overflowIntensity ?? 0) > 0 && (
                        <span
                          className="overflow-hud-badge px-1 sm:px-1.5 py-0.5 bg-[#0E0E10] text-[#00E5FF] border border-[#FF0099] text-[8.5px] sm:text-[9px] font-mono font-black tracking-wider shrink-0 leading-none"
                          title={
                            lang === 'fr'
                              ? 'Débordement Dimensionnel · Secteur 256'
                              : 'Dimensional Overflow · Sector 256'
                          }
                        >
                          <span className="sm:hidden">0xFF</span>
                          <span className="hidden sm:inline">0xFF·256</span>
                        </span>
                      )}
                      <span className="text-[#9CA3AF]" aria-hidden="true">·</span>
                      <span className="text-[#BE123C]">
                        <span className="sm:hidden">{formatCompactKills(hud.kills)}</span>
                        <span className="hidden sm:inline">
                          {hud.kills} {lang === 'fr' ? 'élim.' : hud.kills === 1 ? 'kill' : 'kills'}
                        </span>
                      </span>
                      {!hud.bossActive && hud.activeBosses.length === 0 && (
                        <span
                          className="sm:hidden text-[9px] text-[#52525B] shrink-0"
                          title={lang === 'fr' ? 'Prochain Colosse' : 'Next Colossus'}
                        >
                          · {formatClock(Math.max(0, hud.nextBossSec - hud.elapsedSec))}
                        </span>
                      )}
                    </div>

                    {/* Semantic HP: Slim Bar on Mobile, Segmented Blocks on Desktop */}
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <div
                        className="sm:hidden flex-1 h-2 bg-[#FFFFFF] border border-[#0E0E10] overflow-hidden"
                        aria-label={
                          lang === 'fr'
                            ? `PV ${hud.hp} sur ${hud.maxHp}`
                            : `HP ${hud.hp} of ${hud.maxHp}`
                        }
                      >
                        <div
                          className={`h-full transition-all duration-300 ease-out ${
                            lowHp ? 'bg-[#E11D48]' : 'bg-[#16A34A]'
                          }`}
                          style={{ width: `${hpPct}%` }}
                        />
                      </div>
                      <div
                        className="hidden sm:flex items-center gap-0.5"
                        aria-label={
                          lang === 'fr'
                            ? `PV ${hud.hp} sur ${hud.maxHp}`
                            : `HP ${hud.hp} of ${hud.maxHp}`
                        }
                      >
                        {Array.from({ length: 10 }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`w-2.5 h-2.5 border border-[#0E0E10] transition-colors duration-200 ${
                              idx < filledBlocks
                                ? lowHp
                                  ? 'bg-[#E11D48]'
                                  : 'bg-[#16A34A]'
                                : 'bg-[#FFFFFF]'
                            }`}
                          />
                        ))}
                      </div>
                      <span
                        className={`text-[10px] sm:text-[11px] font-mono font-extrabold tabular-nums whitespace-nowrap leading-none ${
                          lowHp ? 'text-[#BE123C]' : 'text-[#15803D]'
                        }`}
                      >
                        {hud.hp}/{hud.maxHp}
                      </span>
                    </div>

                    {/* Mobile vivid prismatic liquid XP bar framed cleanly inside HUD padding */}
                    <div
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(xpPct)}
                      aria-label={lang === 'fr' ? 'Progression du liquide sombre' : 'Dark liquid progress'}
                      className="sm:hidden w-full h-2 bg-[#18181B] border border-[#0E0E10] overflow-hidden shadow-[inset_0_1px_1px_rgba(0,0,0,0.45)]"
                    >
                      <div
                        key={`xp-m-${hud.level}`}
                        className={`h-full xp-liquid-bar ${
                          xpSnapNoTransition ? 'transition-none' : 'transition-[width] duration-150 ease-out'
                        }`}
                        style={{
                          width: xpPct > 0.01 ? `${xpPct}%` : '0%',
                          opacity: xpPct > 0.01 ? 1 : 0,
                        }}
                      />
                    </div>

                    {/* Desktop Prismatic Liquid XP Bar + Dimension / Next Boss */}
                    <div className="hidden sm:block space-y-1">
                      <div
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(xpPct)}
                        aria-label={lang === 'fr' ? 'Progression du liquide sombre' : 'Dark liquid progress'}
                        className="w-full h-3.5 bg-[#18181B] border-2 border-[#0E0E10] overflow-hidden shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]"
                      >
                        <div
                          key={`xp-d-${hud.level}`}
                          className={`h-full xp-liquid-bar ${
                            xpSnapNoTransition ? 'transition-none' : 'transition-[width] duration-150 ease-out'
                          }`}
                          style={{
                            width: xpPct > 0.01 ? `${xpPct}%` : '0%',
                            opacity: xpPct > 0.01 ? 1 : 0,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono font-bold text-[#4C4E54] tabular-nums">
                        <span
                          className="truncate font-extrabold"
                          style={{ color: activeConfig.biome.uiAccent }}
                        >
                          {activeConfig.dimensionWord}
                        </span>
                        <span className="shrink-0 whitespace-nowrap">
                          {hud.activeBosses.length > 1
                            ? `${lang === 'fr' ? 'COLOSSES' : 'COLOSSI'} ×${hud.activeBosses.length}`
                            : hud.bossActive
                              ? lang === 'fr'
                                ? 'COLOSSE'
                                : 'COLOSSUS'
                              : `${lang === 'fr' ? 'Colosse' : 'Colossus'} ${formatClock(Math.max(0, hud.nextBossSec - hud.elapsedSec))}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Top-Center Active Boss Bar(s) OR Transient Event (Desktop) */}
                  <div className="hidden sm:flex flex-col items-center gap-1.5 pt-0.5 max-w-sm w-full">
                    <AnimatePresence>
                    {hud.activeBosses.length === 1 && (
                      <motion.div
                        key="hud-boss-single"
                        initial={{ opacity: 0, y: -10, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.96 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="w-full bg-[#F7F7F5] border-[3px] border-[#0E0E10] chromatic-plinth-sm px-4 py-2 space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2 text-[11px] font-mono font-extrabold tabular-nums">
                          <div className="flex flex-col min-w-0 leading-tight">
                            <span className="text-[#BE123C] break-words">
                              {formatBossHudLabel(hud.activeBosses[0].kind, hud.activeBosses[0].modifier, lang)}
                            </span>
                            <span className="text-[9px] text-[#52525B] uppercase tracking-wider">
                              {localizeArenaLabel(hud.activeBosses[0].arenaId, lang)}
                              {hud.activeBosses[0].hp / Math.max(1, hud.activeBosses[0].maxHp) <= 0.5
                                ? lang === 'fr'
                                  ? ' · Phase II'
                                  : ' · Phase II'
                                : ''}
                            </span>
                          </div>
                          <span className="text-[#0E0E10] shrink-0 whitespace-nowrap pt-0.5">
                            {hud.activeBosses[0].hp} / {hud.activeBosses[0].maxHp}
                          </span>
                        </div>
                        <BossHealthTrack
                          bossId={hud.activeBosses[0].id}
                          hp={hud.activeBosses[0].hp}
                          maxHp={hud.activeBosses[0].maxHp}
                          heightClass="h-3"
                          borderClass="border-2"
                        />
                      </motion.div>
                    )}

                    {hud.activeBosses.length > 1 && (
                      <motion.div
                        key="hud-boss-multi"
                        initial={{ opacity: 0, y: -10, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.96 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="w-full bg-[#F7F7F5] border-[3px] border-[#0E0E10] chromatic-plinth-sm px-3 py-1.5 space-y-1.5"
                      >
                        {hud.activeBosses.map((boss) => (
                          <div key={boss.id} className="space-y-0.5">
                            <div className="flex items-start justify-between gap-2 text-[10px] font-mono font-extrabold tabular-nums">
                              <div className="flex flex-col min-w-0 leading-tight">
                                <span className="text-[#BE123C] break-words">
                                  {formatBossHudLabel(boss.kind, boss.modifier, lang)}
                                </span>
                                <span className="text-[8.5px] text-[#52525B] uppercase tracking-wider">
                                  {localizeArenaLabel(boss.arenaId, lang)}
                                </span>
                              </div>
                              <span className="text-[#0E0E10] shrink-0 whitespace-nowrap">
                                {boss.hp} / {boss.maxHp}
                              </span>
                            </div>
                            <BossHealthTrack
                              bossId={boss.id}
                              hp={boss.hp}
                              maxHp={boss.maxHp}
                              heightClass="h-2"
                              borderClass="border-[1.5px]"
                            />
                          </div>
                        ))}
                      </motion.div>
                    )}

                    {hud.frenzySec > 0 && (
                      <motion.div
                        key="hud-frenzy"
                        initial={{ opacity: 0, y: -8, scale: 0.94 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.95 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="bg-[#FACC15] text-[#0E0E10] border-[3px] border-[#0E0E10] chromatic-plinth-sm px-3.5 py-1 text-[11px] font-mono font-extrabold tracking-tight tabular-nums"
                      >
                        {t('frenzyBanner')} · {hud.frenzySec.toFixed(1)}s
                      </motion.div>
                    )}

                    {hud.chronosSec > 0 && (
                      <motion.div
                        key="hud-chronos"
                        initial={{ opacity: 0, y: -8, scale: 0.94 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.95 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="bg-[#06B6D4] text-[#FFFFFF] border-[3px] border-[#0E0E10] chromatic-plinth-sm px-3.5 py-1 text-[11px] font-mono font-extrabold tracking-tight tabular-nums"
                      >
                        {t('stasisBanner')} · {hud.chronosSec.toFixed(1)}s
                      </motion.div>
                    )}

                    {hud.cloneSec > 0 && (
                      <motion.div
                        key="hud-clone"
                        initial={{ opacity: 0, y: -8, scale: 0.94 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.95 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="bg-[#9333EA] text-[#FFFFFF] border-[3px] border-[#0E0E10] chromatic-plinth-sm px-3.5 py-1 text-[11px] font-mono font-extrabold tracking-tight tabular-nums"
                      >
                        {t('doubleBanner')} · {hud.cloneSec.toFixed(1)}s
                      </motion.div>
                    )}

                    {hud.aegisSec > 0 && (
                      <motion.div
                        key="hud-aegis"
                        initial={{ opacity: 0, y: -8, scale: 0.94 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.95 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="bg-[#2563EB] text-[#FFFFFF] border-[3px] border-[#0E0E10] chromatic-plinth-sm px-3.5 py-1 text-[11px] font-mono font-extrabold tracking-tight tabular-nums"
                      >
                        {t('aegisBanner')} · {hud.aegisSec.toFixed(1)}s
                      </motion.div>
                    )}

                    {hud.colossusSec > 0 && (
                      <motion.div
                        key="hud-colossus"
                        initial={{ opacity: 0, y: -8, scale: 0.94 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.95 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="bg-[#F97316] text-[#FFFFFF] border-[3px] border-[#0E0E10] chromatic-plinth-sm px-3.5 py-1 text-[11px] font-mono font-extrabold tracking-tight tabular-nums"
                      >
                        {t('colossusBanner')} · {hud.colossusSec.toFixed(1)}s
                      </motion.div>
                    )}

                    {(hud.chronoStasisPct ?? 0) > 0 && (
                      <motion.div
                        key="hud-chrono-stasis"
                        initial={{ opacity: 0, y: -8, scale: 0.94 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.95 }}
                        transition={{ duration: 0.16 }}
                        className="bg-[#0284C7] text-[#FFFFFF] border-[2px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] px-3 py-1 text-[11px] font-mono font-extrabold tracking-tight tabular-nums"
                      >
                        {lang === 'fr' ? 'STASE CHRONO' : 'CHRONO STASIS'} · -{hud.chronoStasisPct}%
                      </motion.div>
                    )}

                    {hud.chronoDilationActive && (
                      <motion.div
                        key="hud-chrono-dilation"
                        initial={{ opacity: 0, y: -8, scale: 0.94 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.95 }}
                        transition={{ duration: 0.16 }}
                        className="bg-[#D4AF37] text-[#0E0E10] border-[2px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] px-3 py-1 text-[11px] font-mono font-extrabold tracking-tight tabular-nums"
                      >
                        {lang === 'fr' ? 'DILATATION' : 'DILATION'} · -30%
                      </motion.div>
                    )}

                    {hud.atmosphericEvent && (
                      <motion.div
                        key={`hud-atmo-${hud.atmosphericEvent.kind}`}
                        initial={{ opacity: 0, y: -8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.95 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className={`px-3 py-1 min-w-[210px] space-y-1 border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10] ${
                          hud.atmosphericEvent.kind === 'katnys'
                            ? 'bg-[#FCE7F3]/95 text-[#831843]'
                            : 'bg-[#F7F7F5]/92 text-[#0E0E10]'
                        }`}
                        style={{ opacity: Math.max(0.4, Math.min(1, hud.atmosphericEvent.blend * 1.4)) }}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono font-extrabold uppercase tracking-wider tabular-nums">
                          <span className="flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 inline-block border border-[#0E0E10] ${
                                hud.atmosphericEvent.kind === 'katnys'
                                  ? 'bg-[#EC4899]'
                                  : hud.atmosphericEvent.kind === 'fog'
                                  ? 'bg-[#94A3B8]'
                                  : hud.atmosphericEvent.kind === 'eclipse'
                                    ? 'bg-[#312E81]'
                                    : hud.atmosphericEvent.kind === 'sand_gust'
                                      ? 'bg-[#D97706]'
                                      : hud.atmosphericEvent.kind === 'pillar_resonance'
                                        ? 'bg-[#F59E0B]'
                                        : hud.atmosphericEvent.kind === 'abyss_surge'
                                          ? 'bg-[#06B6D4]'
                                          : hud.atmosphericEvent.kind === 'void_tides'
                                            ? 'bg-[#7C3AED]'
                                            : hud.atmosphericEvent.kind === 'chrono_drift'
                                              ? 'bg-[#D4AF37]'
                                              : 'bg-[#4F46E5]'
                              }`}
                            />
                            {hud.atmosphericEvent.kind === 'katnys'
                              ? '♥ KATNYS ♥'
                              : hud.atmosphericEvent.kind === 'fog'
                              ? lang === 'fr'
                                ? 'Brouillard'
                                : 'Dense Fog'
                              : hud.atmosphericEvent.kind === 'eclipse'
                                ? lang === 'fr'
                                  ? 'Éclipse'
                                  : 'Eclipse'
                                : hud.atmosphericEvent.kind === 'sand_gust'
                                  ? lang === 'fr'
                                    ? 'Rafale de Sable'
                                    : 'Sand Gust'
                                  : hud.atmosphericEvent.kind === 'pillar_resonance'
                                    ? lang === 'fr'
                                      ? 'Résonance des Piliers'
                                      : 'Pillar Resonance'
                                    : hud.atmosphericEvent.kind === 'abyss_surge'
                                      ? lang === 'fr'
                                        ? 'Montée Abyssale'
                                        : 'Abyss Surge'
                                      : hud.atmosphericEvent.kind === 'void_tides'
                                        ? lang === 'fr'
                                          ? 'Marées du Néant'
                                          : 'Void Tides'
                                        : hud.atmosphericEvent.kind === 'chrono_drift'
                                          ? lang === 'fr'
                                            ? 'Dérive Temporelle'
                                            : 'Chrono Drift'
                                          : lang === 'fr'
                                            ? 'Orage Prismatique'
                                            : 'Prismatic Storm'}
                          </span>
                          <span className={hud.atmosphericEvent.kind === 'katnys' ? 'text-[#BE185D]' : 'text-[#52525B]'}>
                            {Math.ceil(hud.atmosphericEvent.remainingSec)}s
                          </span>
                        </div>
                        <div className={`text-[9px] font-mono font-bold ${hud.atmosphericEvent.kind === 'katnys' ? 'text-[#9D174D]' : 'text-[#3F4147]'}`}>
                          {hud.atmosphericEvent.kind === 'katnys'
                            ? lang === 'fr'
                              ? 'Tout est rose · Halos de cœurs partout ♥'
                              : 'All pink · Heart halos everywhere ♥'
                            : hud.atmosphericEvent.kind === 'fog'
                            ? lang === 'fr'
                              ? 'Ennemis -14% vit. · +15% Crit'
                              : 'Foes -14% spd · +15% Crit'
                            : hud.atmosphericEvent.kind === 'eclipse'
                              ? lang === 'fr'
                                ? '+35% XP · +30% Aimant'
                                : '+35% XP · +30% Magnet'
                              : hud.atmosphericEvent.kind === 'sand_gust'
                                ? lang === 'fr'
                                  ? '+18% Vitesse · +22% Aimant'
                                  : '+18% Speed · +22% Magnet'
                                : hud.atmosphericEvent.kind === 'pillar_resonance'
                                  ? lang === 'fr'
                                    ? '+18% Dégâts · Ondes dorées'
                                    : '+18% Dmg · Golden Pulses'
                                  : hud.atmosphericEvent.kind === 'abyss_surge'
                                    ? lang === 'fr'
                                      ? '+22% Recharge · +25% XP'
                                      : '+22% Cadence · +25% XP'
                                    : hud.atmosphericEvent.kind === 'void_tides'
                                      ? lang === 'fr'
                                        ? '+22% Dégâts · +20% Zone'
                                        : '+22% Dmg · +20% Area'
                                      : hud.atmosphericEvent.kind === 'chrono_drift'
                                        ? lang === 'fr'
                                          ? '+20% Cadence · +15% Vitesse'
                                          : '+20% Fire Rate · +15% Speed'
                                        : lang === 'fr'
                                          ? '+25% Cadence · Éclairs célestes'
                                          : '+25% Cadence · Sky Bolts'}
                        </div>
                        <div className="w-full h-1 bg-[#E4E4E7] overflow-hidden">
                          <div
                            className={
                              hud.atmosphericEvent.kind === 'katnys'
                                ? 'h-full bg-[#EC4899]'
                                : hud.atmosphericEvent.kind === 'prismatic_storm'
                                ? 'h-full bg-[#4F46E5]'
                                : hud.atmosphericEvent.kind === 'eclipse'
                                  ? 'h-full bg-[#312E81]'
                                  : hud.atmosphericEvent.kind === 'sand_gust'
                                    ? 'h-full bg-[#D97706]'
                                    : hud.atmosphericEvent.kind === 'pillar_resonance'
                                      ? 'h-full bg-[#F59E0B]'
                                      : hud.atmosphericEvent.kind === 'abyss_surge'
                                        ? 'h-full bg-[#06B6D4]'
                                        : hud.atmosphericEvent.kind === 'void_tides'
                                          ? 'h-full bg-[#7C3AED]'
                                          : hud.atmosphericEvent.kind === 'chrono_drift'
                                            ? 'h-full bg-[#D4AF37]'
                                            : 'h-full bg-[#64748B]'
                            }
                            style={{
                              width: `${Math.max(
                                0,
                                Math.min(
                                  100,
                                  (hud.atmosphericEvent.remainingSec /
                                    Math.max(1, hud.atmosphericEvent.durationSec)) *
                                    100
                                )
                              )}%`,
                            }}
                          />
                        </div>
                      </motion.div>
                    )}

                    {hud.shieldReady && (
                      <motion.div
                        key="hud-shield-ready"
                        initial={{ opacity: 0, y: -6, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.95 }}
                        transition={{ duration: 0.18 }}
                        className="bg-[#FFFFFF] text-[#0E0E10] border-2 border-[#0E0E10] px-2.5 py-0.5 text-[10px] font-mono font-extrabold tracking-tight"
                      >
                        {t('shieldReady')}
                      </motion.div>
                    )}

                    {hud.activeWaveLabel && (
                      <motion.div
                        key={`hud-wave-${hud.activeWaveLabel}`}
                        initial={{ opacity: 0, y: -8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.95 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="bg-[#0E0E10] text-[#FFFFFF] border-[2.5px] border-[#FFFFFF] shadow-[0_3px_0_#0E0E10] px-3 py-1 text-[11px] font-mono font-extrabold tracking-wide"
                      >
                        {hud.activeWaveLabel}
                      </motion.div>
                    )}

                    {hud.alertMessage && (!hud.activeWaveLabel || !hud.alertMessage.includes(hud.activeWaveLabel)) && (
                      <motion.div
                        key={`hud-alert-${hud.alertMessage}`}
                        initial={{ opacity: 0, y: -10, scale: 0.93 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.95 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="text-[#FFFFFF] border-[3px] border-[#0E0E10] chromatic-plinth-sm hud-energy-pulse px-4 py-1.5 text-xs font-extrabold tracking-tight"
                        style={{ backgroundColor: activeConfig.biome.uiAccent }}
                      >
                        {hud.alertMessage}
                      </motion.div>
                    )}
                    </AnimatePresence>
                  </div>

                  {/* Top-Right 3D Utility Buttons + Co-op Squad Chip */}
                  <div className="flex flex-col items-end gap-1 sm:gap-1.5 shrink-0">
                    <div
                      className={`flex items-center gap-1 sm:gap-2 ${
                        status === 'PLAYING' || status === 'PAUSED'
                          ? 'pointer-events-auto'
                          : 'pointer-events-none'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          gameAudio.playUiClick();
                          setSettingsOpen(true);
                        }}
                        aria-label={t('settings')}
                        className="w-9 h-9 sm:w-11 sm:h-11 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#F5F5F3] border-2 sm:border-[3px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_4px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-[#0E0E10] flex items-center justify-center transition-all"
                      >
                        <UiIcon kind="settings" size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleMute}
                        aria-label={muted ? t('soundMuted') : t('soundUnmuted')}
                        className="w-9 h-9 sm:w-11 sm:h-11 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#F5F5F3] border-2 sm:border-[3px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_4px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-[#0E0E10] flex items-center justify-center transition-all"
                      >
                        <UiIcon kind={muted ? 'sound_off' : 'sound_on'} size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={handleTogglePause}
                        aria-label={status === 'PAUSED' ? t('resume') : t('pause')}
                        className="w-9 h-9 sm:w-11 sm:h-11 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#F5F5F3] border-2 sm:border-[3px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_4px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-[#0E0E10] flex items-center justify-center transition-all"
                      >
                        <UiIcon kind={status === 'PAUSED' ? 'play' : 'pause'} size={15} />
                      </button>
                    </div>

                    {hud.coopActive && (
                      <div className="relative pointer-events-auto">
                        {/* Mobile compact collapsible pill */}
                        <button
                          type="button"
                          onClick={() => setMobileCoopExpanded((v) => !v)}
                          className="sm:hidden inline-flex items-center gap-1 bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] px-1.5 py-0.5 text-[9.5px] font-mono font-extrabold tabular-nums text-[#0E0E10] leading-none"
                          aria-expanded={mobileCoopExpanded}
                          aria-label={
                            lang === 'fr'
                              ? 'Afficher ou masquer l’escouade co-op'
                              : 'Toggle co-op squad details'
                          }
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              hud.coopRelayStatus === 'connected'
                                ? 'bg-[#10B981]'
                                : hud.coopRelayStatus === 'connecting' || hud.coopRelayStatus === 'reconnecting'
                                  ? 'bg-[#F59E0B]'
                                  : 'bg-[#E11D48]'
                            }`}
                          />
                          <span>#{hud.coopRoomCode}</span>
                          <span className="text-[#71717A]">·</span>
                          <span>{hud.coopPlayerCount ?? 1}/9</span>
                        </button>

                        {/* Desktop always-visible card / Mobile dropdown when toggled */}
                        <div
                          className={`${
                            mobileCoopExpanded
                              ? 'block absolute right-0 top-full mt-1 z-30'
                              : 'hidden'
                          } sm:block sm:static bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] px-2 py-1.5 text-[10px] font-mono tabular-nums space-y-1 min-w-[190px] max-w-[248px] sm:max-w-[264px]`}
                        >
                          <div className="flex items-center justify-between gap-1.5 flex-wrap font-extrabold text-[#0E0E10] leading-tight">
                            <span className="whitespace-nowrap">
                              #{hud.coopRoomCode} · {t('coopHudSquad')} {hud.coopPlayerCount ?? 1}/9
                            </span>
                            <span className="flex items-center gap-1 shrink-0">
                              <span
                                className={`px-1 border border-[#0E0E10] text-[8px] font-black uppercase ${
                                  hud.coopRelayStatus === 'connected'
                                    ? 'bg-[#ECFDF5] text-[#065F46]'
                                    : hud.coopRelayStatus === 'connecting' || hud.coopRelayStatus === 'reconnecting'
                                      ? 'bg-[#FEF3C7] text-[#92400E]'
                                      : 'bg-[#FFF1F2] text-[#BE123C]'
                                }`}
                              >
                                {hud.coopRelayStatus === 'connected'
                                  ? 'LIVE'
                                  : hud.coopRelayStatus === 'connecting' || hud.coopRelayStatus === 'reconnecting'
                                    ? 'SYNC'
                                    : 'OFF'}
                              </span>
                              <span className="px-1 bg-[#0E0E10] text-[#FFFFFF]">
                                ×{(hud.coopDifficultyMult ?? 1).toFixed(1)}
                              </span>
                            </span>
                          </div>
                          {(hud.coopTetherPct ?? 0) > 0 && (
                            <div className="px-1.5 py-0.5 bg-[#ECFDF5] border border-[#059669] text-[#065F46] font-extrabold text-[9px] flex items-center justify-between gap-1">
                              <span>{t('coopHudResonance')}</span>
                              <span>+{hud.coopTetherPct}%</span>
                            </div>
                          )}
                          {(hud.coopAllies?.length ?? 0) > 0 && (
                            <div className="flex flex-col gap-0.5 pt-0.5 border-t border-[#0E0E10]/15">
                              {hud.coopAllies!.map((peer) => {
                                const isPeerGhost =
                                  peer.status === 'ghost' ||
                                  (peer.hpPct <= 0 && peer.ghostRemainSec > 0);
                                const isPeerShield = !isPeerGhost && peer.status === 'shield';
                                return (
                                  <div
                                    key={peer.slot}
                                    className="flex items-center justify-between gap-1.5 text-[9px] font-bold"
                                  >
                                    <span className="flex items-center gap-1 min-w-0">
                                      <span
                                        className="w-2 h-2 border border-[#0E0E10] shrink-0"
                                        style={{ backgroundColor: isPeerGhost ? '#71717A' : peer.energyCss }}
                                      />
                                      <span className={`truncate ${isPeerGhost ? 'text-[#52525B]' : 'text-[#0E0E10]'}`}>
                                        {peer.pseudo}
                                      </span>
                                    </span>
                                    <span
                                      className={`shrink-0 font-extrabold tabular-nums ${
                                        isPeerGhost
                                          ? 'px-1 bg-[#27272A] text-[#FACC15]'
                                          : isPeerShield
                                            ? 'text-[#D97706]'
                                            : 'text-[#059669]'
                                      }`}
                                    >
                                      {isPeerGhost
                                        ? `${t('coopHudGhostBadge')} · ${Math.max(1, Math.ceil(peer.ghostRemainSec))}s`
                                        : isPeerShield
                                          ? t('coopHudShieldBadge')
                                          : `${Math.round(peer.hpPct)}%`}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Co-op Ghost 30s Banner */}
                <AnimatePresence>
                {hud.coopActive && hud.coopStatus === 'ghost' && (
                  <motion.div
                    key="coop-ghost-banner"
                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.95 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="mx-auto max-w-md bg-[#18181B]/95 text-[#FFFFFF] border-[2.5px] border-[#E4E4E7] shadow-[0_3px_0_#0E0E10] px-3.5 py-2 text-center space-y-0.5"
                  >
                    <div className="text-xs font-mono font-extrabold tracking-wider text-[#FACC15] flex items-center justify-center gap-2">
                      <span>
                        {t('coopHudGhostBanner')} {Math.max(1, Math.ceil(hud.coopGhostRemainSec ?? 0))}s
                      </span>
                      {hud.coopReviveBoosted && (
                        <span className="px-1.5 py-0.5 bg-[#059669] text-[#FFFFFF] text-[9px]">
                          {lang === 'fr' ? 'ENTRAIDE ×3' : 'ASSIST ×3'}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-[#D4D4D8]">
                      {hud.coopReviveBoosted
                        ? lang === 'fr'
                          ? 'Allié à proximité — réanimation accélérée ×3 !'
                          : 'Ally nearby — revive speed ×3!'
                        : t('coopHudGhostSub')}
                    </div>
                  </motion.div>
                )}
                </AnimatePresence>

                {/* Compact Mobile Status / Boss Strip (Row 2 + Row 3 + floating alert) */}
                {(hud.activeBosses.length > 0 ||
                  hud.frenzySec > 0 ||
                  hud.chronosSec > 0 ||
                  hud.cloneSec > 0 ||
                  hud.aegisSec > 0 ||
                  hud.colossusSec > 0 ||
                  (hud.chronoStasisPct ?? 0) > 0 ||
                  hud.chronoDilationActive ||
                  hud.atmosphericEvent ||
                  hud.activeWaveLabel ||
                  hud.alertMessage) && (
                  <div className="sm:hidden relative flex flex-col items-center gap-1 w-full">
                    {/* Row 2: Boss Strip (~28px max) */}
                    {hud.activeBosses.length === 1 && (
                      <div className="bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] px-2 py-0.5 space-y-0.5 w-full max-w-[366px]">
                        <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono font-extrabold tabular-nums leading-none">
                          <span className="text-[#BE123C] truncate min-w-0">
                            {formatBossHudLabel(hud.activeBosses[0].kind, hud.activeBosses[0].modifier, lang)}
                          </span>
                          <span className="text-[#0E0E10] shrink-0 whitespace-nowrap">
                            {hud.activeBosses[0].hp} HP
                          </span>
                        </div>
                        <BossHealthTrack
                          bossId={hud.activeBosses[0].id}
                          hp={hud.activeBosses[0].hp}
                          maxHp={hud.activeBosses[0].maxHp}
                          heightClass="h-1.5"
                          borderClass="border"
                        />
                      </div>
                    )}

                    {hud.activeBosses.length > 1 && (
                      <div className="grid grid-cols-2 gap-1 w-full max-w-[370px]">
                        {hud.activeBosses.slice(0, 2).map((boss) => (
                          <div
                            key={boss.id}
                            className="bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] px-1.5 py-0.5 space-y-0.5 min-w-0"
                          >
                            <div className="flex items-center justify-between gap-1 text-[9px] font-mono font-extrabold tabular-nums leading-none">
                              <span className="text-[#BE123C] truncate min-w-0">
                                {formatBossHudLabel(boss.kind, boss.modifier, lang)}
                              </span>
                              <span className="text-[#0E0E10] shrink-0 whitespace-nowrap">
                                {formatCompactKills(boss.hp)}
                              </span>
                            </div>
                            <BossHealthTrack
                              bossId={boss.id}
                              hp={boss.hp}
                              maxHp={boss.maxHp}
                              heightClass="h-1.5"
                              borderClass="border"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Row 3: Single-line non-wrapping Buffs / Events Strip (~20–22px max) */}
                    {(hud.frenzySec > 0 ||
                      hud.chronosSec > 0 ||
                      hud.cloneSec > 0 ||
                      hud.aegisSec > 0 ||
                      hud.colossusSec > 0 ||
                      (hud.chronoStasisPct ?? 0) > 0 ||
                      hud.chronoDilationActive ||
                      hud.atmosphericEvent) && (
                      <div className="flex items-center justify-start gap-1 flex-nowrap overflow-x-auto no-scrollbar max-w-full px-0.5 pointer-events-auto">
                        {hud.frenzySec > 0 && (
                          <span className="shrink-0 whitespace-nowrap bg-[#FACC15] text-[#0E0E10] border border-[#0E0E10] px-1.5 py-0.5 text-[9px] font-mono font-extrabold tabular-nums leading-none">
                            ×3 {Math.ceil(hud.frenzySec)}s
                          </span>
                        )}
                        {hud.chronosSec > 0 && (
                          <span className="shrink-0 whitespace-nowrap bg-[#06B6D4] text-[#FFFFFF] border border-[#0E0E10] px-1.5 py-0.5 text-[9px] font-mono font-extrabold tabular-nums leading-none">
                            {lang === 'fr' ? 'STASE' : 'STAS'} {Math.ceil(hud.chronosSec)}s
                          </span>
                        )}
                        {hud.cloneSec > 0 && (
                          <span className="shrink-0 whitespace-nowrap bg-[#9333EA] text-[#FFFFFF] border border-[#0E0E10] px-1.5 py-0.5 text-[9px] font-mono font-extrabold tabular-nums leading-none">
                            2× {Math.ceil(hud.cloneSec)}s
                          </span>
                        )}
                        {hud.aegisSec > 0 && (
                          <span className="shrink-0 whitespace-nowrap bg-[#2563EB] text-[#FFFFFF] border border-[#0E0E10] px-1.5 py-0.5 text-[9px] font-mono font-extrabold tabular-nums leading-none">
                            {lang === 'fr' ? 'BOUCLIER' : 'SHIELD'} {Math.ceil(hud.aegisSec)}s
                          </span>
                        )}
                        {hud.colossusSec > 0 && (
                          <span className="shrink-0 whitespace-nowrap bg-[#F97316] text-[#FFFFFF] border border-[#0E0E10] px-1.5 py-0.5 text-[9px] font-mono font-extrabold tabular-nums leading-none">
                            +50% {Math.ceil(hud.colossusSec)}s
                          </span>
                        )}
                        {(hud.chronoStasisPct ?? 0) > 0 && (
                          <span className="shrink-0 whitespace-nowrap bg-[#0284C7] text-[#FFFFFF] border border-[#0E0E10] px-1.5 py-0.5 text-[9px] font-mono font-extrabold tabular-nums leading-none">
                            {lang === 'fr' ? 'STASE' : 'STASIS'} -{hud.chronoStasisPct}%
                          </span>
                        )}
                        {hud.chronoDilationActive && (
                          <span className="shrink-0 whitespace-nowrap bg-[#D4AF37] text-[#0E0E10] border border-[#0E0E10] px-1.5 py-0.5 text-[9px] font-mono font-extrabold tabular-nums leading-none">
                            {lang === 'fr' ? 'DILAT.' : 'DILATION'} -30%
                          </span>
                        )}
                        {hud.atmosphericEvent && (
                          <span
                            className={`shrink-0 whitespace-nowrap border border-[#0E0E10] px-1.5 py-0.5 text-[9px] font-mono font-extrabold tabular-nums leading-none ${
                              hud.atmosphericEvent.kind === 'katnys'
                                ? 'bg-[#FCE7F3] text-[#BE185D]'
                                : 'bg-[#F7F7F5]/95 text-[#0E0E10]'
                            }`}
                          >
                            {hud.atmosphericEvent.kind === 'katnys'
                              ? '♥ KATNYS'
                              : hud.atmosphericEvent.kind === 'fog'
                                ? lang === 'fr'
                                  ? 'Brouil.'
                                  : 'Fog'
                                : hud.atmosphericEvent.kind === 'eclipse'
                                  ? 'ECL'
                                  : hud.atmosphericEvent.kind === 'sand_gust'
                                    ? lang === 'fr'
                                      ? 'Sable'
                                      : 'Sand'
                                    : hud.atmosphericEvent.kind === 'pillar_resonance'
                                      ? lang === 'fr'
                                        ? 'Piliers'
                                        : 'Pillars'
                                      : hud.atmosphericEvent.kind === 'abyss_surge'
                                        ? lang === 'fr'
                                          ? 'Abysse'
                                          : 'Abyss'
                                        : hud.atmosphericEvent.kind === 'void_tides'
                                          ? lang === 'fr'
                                            ? 'Néant'
                                            : 'Void'
                                          : hud.atmosphericEvent.kind === 'chrono_drift'
                                            ? lang === 'fr'
                                              ? 'Temps'
                                              : 'Chrono'
                                            : lang === 'fr'
                                              ? 'Orage'
                                              : 'Storm'}{' '}
                            {Math.ceil(hud.atmosphericEvent.remainingSec)}s
                          </span>
                        )}
                      </div>
                    )}

                    {/* Hide redundant wave box when an alert banner is already displayed */}
                    {hud.activeWaveLabel && !hud.alertMessage && (
                      <div className="bg-[#0E0E10]/90 text-[#FFFFFF] border border-[#FFFFFF] px-2 py-0.5 text-[9px] font-mono font-extrabold leading-none">
                        {hud.activeWaveLabel}
                      </div>
                    )}

                    {/* Floating single-line alert overlay — never pushes Rows 1–3 down */}
                    {hud.alertMessage && (!hud.activeWaveLabel || !hud.alertMessage.includes(hud.activeWaveLabel)) && (
                      <div
                        className="absolute top-full mt-1 left-1/2 -translate-x-1/2 text-[#FFFFFF] border border-[#0E0E10] shadow-[0_2px_0_#0E0E10] px-2.5 py-0.5 text-[10px] font-extrabold max-w-[92vw] whitespace-nowrap truncate leading-tight text-center pointer-events-none"
                        style={{ backgroundColor: activeConfig.biome.uiAccent }}
                      >
                        {hud.alertMessage}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom Equipped Arsenal Strip */}
              <div className="flex flex-col items-center gap-1.5 sm:gap-2">
                <AnimatePresence>
                {showMoveHint && activeGuidedRun && !hud.hasMoved && (
                  <motion.div
                    key="move-hint-banner"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.2 }}
                    className="bg-[#0E0E10]/92 text-[#F7F7F5] border-2 border-[#FFFFFF]/80 shadow-[0_3px_0_#0E0E10] px-3.5 py-1.5 text-[11px] font-mono font-bold tracking-wide text-center max-w-[90vw]"
                  >
                    {isTouchDevice ? t('moveHintTouch') : t('moveHintDesktop')}
                  </motion.div>
                )}

                {activeSynergies.length > 0 && (
                  <motion.div
                    key={`active-synergies-${activeSynergies.length}`}
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.22 }}
                    className="hidden sm:block text-[11px] font-extrabold text-[#92400E] bg-[#FEF3C7] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] px-3 py-1"
                  >
                    {t('activeSynergiesLabel')}: {activeSynergies.map((s) => getSynergyLocalizedText(s, lang).description).join(' · ')}
                  </motion.div>
                )}
                </AnimatePresence>

                <div className="bg-[#F7F7F5]/95 border-2 sm:border-[3px] border-[#0E0E10] chromatic-plinth-sm px-1.5 py-1 sm:px-2.5 sm:py-2 flex items-center gap-1 sm:gap-2 flex-wrap justify-center max-w-[96vw]">
                  {hud.weapons.map((w) => {
                    const activeVar = w.variantId ? WEAPON_VARIANTS_MAP[w.variantId] : undefined;
                    const activeUlt = w.ultimateVariant ? ULTIMATE_VARIANTS_MAP[w.ultimateVariant] : undefined;
                    const branchNote = activeUlt
                      ? ` · ${activeUlt.name}`
                      : activeVar
                        ? ` · ${activeVar.name}`
                        : '';
                    return (
                      <div
                        key={w.id}
                        title={`${w.description} (Lv. ${w.rank}/${w.maxRank}${branchNote})`}
                        className={`relative w-8 h-8 sm:w-10 sm:h-10 border sm:border-2 border-[#0E0E10] flex items-center justify-center ${
                          w.isAwakened
                            ? 'bg-[#FEF3C7]'
                            : w.variantId
                              ? 'bg-[#EEF2FF]'
                              : 'bg-[#FFFFFF]'
                        }`}
                      >
                        <WeaponIcon id={w.id} size={16} isAwakened={w.isAwakened} />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 sm:-bottom-1 sm:-right-1 px-0.5 sm:px-1 border border-[#0E0E10] text-[8px] sm:text-[10px] font-mono font-extrabold tabular-nums leading-tight ${
                            w.isAwakened
                              ? 'bg-[#D97706] text-[#FFFFFF]'
                              : w.variantId
                                ? 'bg-[#4338CA] text-[#FFFFFF]'
                                : 'bg-[#18181B] text-[#FFFFFF]'
                          }`}
                        >
                          {w.rank}
                        </span>
                      </div>
                    );
                  })}

                  {hud.passives.length > 0 && (
                    <span className="w-[1.5px] sm:w-[2px] h-5 sm:h-6 bg-[#0E0E10] mx-0.5" aria-hidden="true" />
                  )}

                  {hud.passives.map((p) => (
                    <div
                      key={p.id}
                      title={`${p.description} (Rank ${p.rank}/${p.maxRank})`}
                      className="relative w-7 h-7 sm:w-9 sm:h-9 bg-[#FFFFFF] border sm:border-2 border-[#0E0E10] flex items-center justify-center"
                    >
                      <WeaponIcon id={p.id} size={14} />
                      <span className="absolute -bottom-0.5 -right-0.5 sm:-bottom-1 sm:-right-1 px-0.5 sm:px-1 border border-[#0E0E10] text-[8px] sm:text-[9px] font-mono font-extrabold tabular-nums leading-tight bg-[#3F3F46] text-[#FFFFFF]">
                        {p.rank}
                      </span>
                    </div>
                  ))}

                  {activeSynergies.length > 0 && (
                    <span
                      className="sm:hidden ml-0.5 px-1.5 py-0.5 bg-[#FEF3C7] text-[#92400E] border border-[#0E0E10] text-[9px] font-mono font-extrabold tabular-nums"
                      title={activeSynergies.map((s) => getSynergyLocalizedText(s, lang).description).join(' · ')}
                    >
                      +{activeSynergies.length} syn
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ============================================================
          MANGA / ANIME IMPACT FRAME OVERLAY (RENAISSANCE)
         ============================================================ */}
      <AnimatePresence>
        {hud?.mangaImpact && (
          <motion.div
            key="manga-impact-frame"
            initial={{ opacity: 0, scale: 1.2 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [1.2, 1, 1, 0.94] }}
            transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 pointer-events-none flex flex-col items-center justify-center overflow-hidden bg-[#0E0E10]/25"
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.42)_0%,rgba(14,14,16,0.9)_75%)] animate-pulse" />
            <motion.div
              initial={{ rotate: -4, scale: 0.75 }}
              animate={{ rotate: 0, scale: [0.75, 1.06, 1.0] }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 bg-[#FFFFFF] border-[6px] border-[#0E0E10] shadow-[0_14px_0_#0E0E10] px-8 py-5 text-center transform -rotate-2"
            >
              <div className="text-[11px] font-mono tracking-widest text-[#059669] font-black uppercase mb-1">
                [ +50 % PV ]
              </div>
              <div className="text-xl sm:text-3xl font-extrabold text-[#0E0E10] tracking-tight font-sans">
                {hud.mangaImpact.label}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================================================
          LEVEL UP & 3-CHOICE ULTIMATE EVOLUTION MODAL
         ============================================================ */}
      <AnimatePresence>
      {status === 'LEVEL_UP' && hud && (
        <motion.div
          key="levelup-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#0E0E10]/55 safe-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={
            pendingEvolution
              ? pendingEvolution.tier === 'variant'
                ? 'Variant Branch Selection'
                : 'Ultimate Evolution'
              : 'Level Up Evolution'
          }
        >
          {pendingEvolution && pendingEvolution.tier === 'variant' ? (
            (() => {
              const wId = pendingEvolution.weaponId;
              const wDef = WEAPON_DEFS[wId];
              const variants = wDef.variants ?? [];
              const unlockedCount = variants.filter((v) => isVariantUnlocked(weaponTree, v.id)).length;
              const gridCols =
                variants.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-3';
              return (
                <motion.div
                  initial={{ opacity: 0, y: 18, scale: 0.965 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 12, scale: 0.975 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full max-w-3xl max-h-full flex flex-col bg-[#E6E6E3] text-[#0E0E10] border-[2.5px] sm:border-[3px] border-[#0E0E10] chromatic-plinth overflow-hidden"
                >
                  <ScrollArea className="flex-1 min-h-0" contentClassName="p-3.5 sm:p-7 space-y-3 sm:space-y-5" fadeColor="#E6E6E3">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <div className="text-[10px] sm:text-[11px] font-mono font-extrabold uppercase tracking-[0.14em] text-[#4338CA]">
                          {lang === 'fr' ? 'Branche Variante' : 'Variant Branch'} · {wDef.shortName} Lv. {wDef.variantRank}/{wDef.maxRank}
                        </div>
                        <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight leading-snug text-[#0E0E10] mt-0.5">
                          {lang === 'fr' ? 'Choisir une Variante' : 'Choose Structural Variant'}
                        </h2>
                      </div>
                      <span className="hidden sm:inline text-xs font-mono font-bold text-[#383A40]">
                        {unlockedCount}/{variants.length}{' '}
                        {lang === 'fr' ? 'débloquées · Arbre des Armes' : 'unlocked · Weapon Tree'}
                      </span>
                    </div>

                    <div className={`grid ${gridCols} gap-2.5 sm:gap-4`}>
                      {variants.map((v, idx) => {
                        const unlocked = isVariantUnlocked(weaponTree, v.id);
                        const unlockCost = getVariantCost(wId, v.id);
                        const staggerClass =
                          idx === 0
                            ? 'ui-panel-delay-1'
                            : idx === 1
                              ? 'ui-panel-delay-2'
                              : 'ui-panel-delay-3';
                        const vText = getWeaponVariantText(v, lang);
                        const leadsTo = v.ultimateIds
                          .map((uId) => {
                            const uDef = ULTIMATE_VARIANTS_MAP[uId];
                            return uDef ? getWeaponUltimateText(uDef, lang).name : undefined;
                          })
                          .filter(Boolean)
                          .join(' · ');

                        if (!unlocked) {
                          return (
                            <div
                              key={v.id}
                              aria-disabled="true"
                              className={`text-left sm:text-center border-2 sm:border-[3px] border-[#3F3F46] bg-[#232327] text-[#A1A1AA] opacity-80 grayscale select-none cursor-not-allowed flex flex-row sm:flex-col overflow-hidden sm:min-h-[268px] [@media(max-height:520px)]:min-h-0 ${staggerClass}`}
                            >
                              <div className="w-2 sm:w-full sm:h-3 shrink-0 border-r sm:border-r-0 sm:border-b-2 border-[#3F3F46] bg-[#3F3F46]" />
                              <div className="flex-1 p-3 sm:p-5 [@media(max-height:520px)]:p-2 flex flex-row sm:flex-col items-center justify-between gap-3 sm:gap-3.5 min-w-0">
                                <div className="hidden sm:flex w-full items-center justify-between text-[10px] font-mono font-extrabold uppercase">
                                  <span className="px-1.5 py-0.5 border border-[#52525B] bg-[#18181B] text-[#A1A1AA]">
                                    {t('lockedBadge')}
                                  </span>
                                  <span>{unlockCost.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')} △</span>
                                </div>

                                <span className="w-16 h-16 sm:w-24 sm:h-24 [@media(max-height:520px)]:w-14 [@media(max-height:520px)]:h-14 bg-[#18181B] border-2 sm:border-[3px] border-[#3F3F46] flex items-center justify-center shrink-0 opacity-60">
                                  <WeaponIcon id={wId} size={44} detailed />
                                </span>

                                <div className="flex-1 min-w-0 space-y-1 sm:space-y-1.5 sm:w-full">
                                  <div className="text-sm sm:text-lg font-extrabold tracking-tight text-[#D4D4D8] leading-tight">
                                    {vText.name}
                                  </div>
                                  <div className="text-[10px] sm:text-[11px] font-mono font-bold text-[#A1A1AA] leading-snug">
                                    {vText.tagline}
                                  </div>
                                  <p className="text-[11px] text-[#71717A] leading-snug line-clamp-2 sm:line-clamp-none sm:max-w-[240px] sm:mx-auto">
                                    {vText.description}
                                  </p>
                                  <div className="pt-1.5 border-t border-white/10 text-[10px] font-mono font-extrabold text-[#A1A1AA]">
                                    {t('weaponTreeLockedHint')} · {unlockCost.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')} △
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <ChromeTiltCard
                            key={v.id}
                            tint={VARIANT_CHROME_TINT}
                            tier="variant"
                            stageClassName={staggerClass}
                            onClick={() => handleSelectVariant(v.id)}
                            className="group text-left sm:text-center border-2 sm:border-[3px] border-[#0E0E10] sm:min-h-[268px] [@media(max-height:520px)]:min-h-0"
                          >
                            <div className="w-2 sm:w-full sm:h-3 shrink-0 border-r sm:border-r-0 sm:border-b-2 border-[#0E0E10] bg-gradient-to-r from-[#312E81] via-[#4338CA] to-[#0EA5E9]" />
                            <div className="flex-1 p-3 sm:p-5 [@media(max-height:520px)]:p-2 flex flex-row sm:flex-col items-center justify-between gap-3 sm:gap-3.5 min-w-0">
                              <div className="hidden sm:flex w-full items-center justify-between text-[10px] font-mono font-extrabold uppercase">
                                <span className="px-1.5 py-0.5 border border-[#4338CA] bg-[#E0E7FF] text-[#3730A3]">
                                  {lang === 'fr' ? 'Variante' : 'Variant'}
                                </span>
                                <span>[{idx + 1}]</span>
                              </div>

                              <span className="w-16 h-16 sm:w-24 sm:h-24 [@media(max-height:520px)]:w-14 [@media(max-height:520px)]:h-14 bg-[#FFFFFF]/95 border-2 sm:border-[3px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] sm:shadow-[0_5px_0_#0E0E10] flex items-center justify-center shrink-0">
                                <WeaponIcon id={wId} size={48} detailed />
                              </span>

                              <div className="flex-1 min-w-0 space-y-1 sm:space-y-1.5 sm:w-full">
                                <div className="text-sm sm:text-lg font-extrabold tracking-tight text-[#0E0E10] leading-tight">
                                  {vText.name}
                                </div>
                                <div className="text-[10px] sm:text-[11px] font-mono font-extrabold text-[#4338CA] leading-snug">
                                  {vText.tagline}
                                </div>
                                <p className="text-[11px] text-[#3F4147] leading-snug line-clamp-2 sm:line-clamp-none sm:max-w-[240px] sm:mx-auto">
                                  {vText.description}
                                </p>
                                {leadsTo && (
                                  <div className="pt-1.5 sm:pt-2.5 border-t border-[#0E0E10]/15 text-[10px] font-mono font-bold text-[#92400E] leading-snug">
                                    {lang === 'fr' ? `Ultimes Niv. ${wDef.maxRank} :` : `Ultimates Lv. ${wDef.maxRank}:`} {leadsTo}
                                  </div>
                                )}
                              </div>
                            </div>
                          </ChromeTiltCard>
                        );
                      })}
                    </div>

                    {unlockedCount === 0 && (
                      <div className="pt-1 flex flex-col sm:flex-row items-center justify-between gap-2.5 bg-[#FFFFFF] border-2 border-[#0E0E10] px-3.5 py-2.5">
                        <span className="text-xs font-mono text-[#3F3F46]">
                          {lang === 'fr'
                            ? 'Aucune variante débloquée pour cette arme — débloquez-les dans l’Arbre des Armes.'
                            : 'No variants unlocked for this weapon yet — unlock them in the Weapon Tree.'}
                        </span>
                        <button
                          type="button"
                          onClick={handleSkipVariant}
                          className="px-4 py-2 bg-[#0E0E10] hover:bg-[#27272A] text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[1px] text-xs font-extrabold whitespace-nowrap shrink-0"
                        >
                          {t('weaponTreeContinueBase')}
                        </button>
                      </div>
                    )}
                  </ScrollArea>
                </motion.div>
              );
            })()
          ) : pendingEvolution && pendingEvolution.tier === 'ultimate' ? (
            (() => {
              const wId = pendingEvolution.weaponId;
              const wDef = WEAPON_DEFS[wId];
              const slot = hud.weapons.find((w) => w.id === wId);
              const activeVarId = slot?.variantId;
              const activeVar = activeVarId ? WEAPON_VARIANTS_MAP[activeVarId] : undefined;
              const branchUlts = getUltimatesForWeapon(wId, activeVarId);
              const allUlts = wDef.ultimates ?? [];
              const rawVisibleUlts = activeVarId && branchUlts.length > 0 ? branchUlts : allUlts;
              const anyPickableInBranch = rawVisibleUlts.some(
                (u) => isUltimateUnlocked(weaponTree, wId, u.id) && hasUltimatePrerequisiteMet(weaponTree, wId, u.id)
              );
              const defaultUlt = allUlts[0];
              const visibleUlts =
                anyPickableInBranch || !defaultUlt || rawVisibleUlts.some((u) => u.id === defaultUlt.id)
                  ? rawVisibleUlts
                  : [defaultUlt, ...rawVisibleUlts];
              const gridCols =
                visibleUlts.length >= 4
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                  : visibleUlts.length === 2
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : 'grid-cols-1 sm:grid-cols-3';
              return (
                <motion.div
                  initial={{ opacity: 0, y: 18, scale: 0.965 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 12, scale: 0.975 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full max-w-5xl max-h-full flex flex-col bg-[#F5F2EA] text-[#0E0E10] border-[3px] border-[#0E0E10] chromatic-plinth overflow-hidden"
                >
                  <div className="w-full h-2 prism-spectrum-bar border-b-2 border-[#0E0E10]" />
                  <ScrollArea className="flex-1 min-h-0" contentClassName="p-3.5 sm:p-7 space-y-3 sm:space-y-5" fadeColor="#F5F2EA">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <div className="text-[10px] sm:text-[11px] font-mono font-extrabold uppercase tracking-[0.16em] text-[#B45309]">
                          ★ {lang === 'fr' ? 'ÉVEIL ULTIME' : 'ULTIMATE AWAKENING'} · {getWeaponBaseText(wDef, lang).shortName} Lv. {wDef.maxRank}/{wDef.maxRank}
                          {activeVar ? ` · ${getWeaponVariantText(activeVar, lang).name}` : ''}
                        </div>
                        <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight leading-snug text-[#0E0E10] mt-0.5">
                          {lang === 'fr' ? 'Choisir la Forme Ultime' : 'Select Final Ultimate'}
                        </h2>
                      </div>
                      <span className="hidden sm:inline px-2.5 py-1 text-xs font-mono font-extrabold bg-[#FEF3C7] text-[#92400E] border-2 border-[#B45309]">
                        {visibleUlts.filter((u) => isUltimateUnlocked(weaponTree, wId, u.id)).length}/{visibleUlts.length}{' '}
                        {lang === 'fr' ? 'DÉBLOQUÉS' : 'UNLOCKED'}
                      </span>
                    </div>

                    <div className={`grid ${gridCols} gap-3 sm:gap-4`}>
                      {visibleUlts.map((ult, idx) => {
                        const isCrossover = isCrossBranchUltimate(wId, ult.id);
                        const isDefault = isDefaultUnlockedUltimate(wId, ult.id);
                        const unlockedInTree = isUltimateUnlocked(weaponTree, wId, ult.id);
                        const prereqMet = hasUltimatePrerequisiteMet(weaponTree, wId, ult.id);
                        const canPick = unlockedInTree && prereqMet;
                        const unlockCost = getUltimateCost(wId, ult.id);
                        const uText = getWeaponUltimateText(ult, lang);
                        const staggerClass =
                          idx === 0
                            ? 'ui-panel-delay-1'
                            : idx === 1
                              ? 'ui-panel-delay-2'
                              : 'ui-panel-delay-3';

                        if (!canPick) {
                          return (
                            <div
                              key={ult.id}
                              aria-disabled="true"
                              className={`text-left sm:text-center border-[3px] border-[#3F3F46] bg-[#202024] text-[#A1A1AA] opacity-80 grayscale select-none cursor-not-allowed flex flex-row sm:flex-col overflow-hidden sm:min-h-[290px] [@media(max-height:520px)]:min-h-0 ${staggerClass}`}
                            >
                              <div className="w-2.5 sm:w-full sm:h-3.5 shrink-0 border-r sm:border-r-0 sm:border-b-2 border-[#3F3F46] bg-[#3F3F46]" />
                              <div className="flex-1 p-3 sm:p-4 [@media(max-height:520px)]:p-2 flex flex-row sm:flex-col items-center justify-between gap-3 min-w-0">
                                <div className="hidden sm:flex w-full items-center justify-between text-[10px] font-mono font-extrabold uppercase">
                                  <span className="px-2 py-0.5 bg-[#18181B] text-[#A1A1AA] border border-[#52525B] tracking-wider">
                                    {!unlockedInTree
                                      ? t('lockedBadge')
                                      : lang === 'fr'
                                        ? 'AUTRE BRANCHE'
                                        : 'OTHER BRANCH'}
                                  </span>
                                  {!unlockedInTree && <span>{unlockCost.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')} △</span>}
                                </div>

                                <span className="w-16 h-16 sm:w-20 sm:h-20 [@media(max-height:520px)]:w-14 [@media(max-height:520px)]:h-14 bg-[#18181B] border-2 border-[#3F3F46] flex items-center justify-center shrink-0 opacity-55">
                                  <WeaponIcon id={wId} size={46} isAwakened detailed />
                                </span>

                                <div className="flex-1 min-w-0 space-y-1.5">
                                  <div className="text-sm sm:text-base font-extrabold tracking-tight text-[#D4D4D8] leading-tight">
                                    {uText.name}
                                  </div>
                                  <div className="text-[10px] sm:text-[11px] font-mono font-bold text-[#A1A1AA] leading-snug">
                                    {uText.tagline}
                                  </div>
                                  <p className="text-[11px] text-[#71717A] leading-snug line-clamp-2 sm:line-clamp-none">
                                    {uText.description}
                                  </p>
                                  <div className="pt-1.5 border-t border-white/10 text-[10px] font-mono font-extrabold text-[#A1A1AA]">
                                    {!unlockedInTree
                                      ? !prereqMet
                                        ? lang === 'fr'
                                          ? `Requiert sa variante · ${unlockCost.toLocaleString('fr-FR')} △`
                                          : `Requires parent variant · ${unlockCost.toLocaleString('en-US')} △`
                                        : `${t('weaponTreeLockedHint')} · ${unlockCost.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')} △`
                                      : lang === 'fr'
                                        ? 'Requiert une autre variante'
                                        : 'Requires another variant branch'}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <ChromeTiltCard
                            key={ult.id}
                            tint={ULTIMATE_CHROME_TINT}
                            tier="ultimate"
                            stageClassName={staggerClass}
                            onClick={() => handleSelectUltimate(ult.id)}
                            className="group text-left sm:text-center border-[3px] border-[#0E0E10] sm:min-h-[290px] [@media(max-height:520px)]:min-h-0"
                          >
                            <div className="w-2.5 sm:w-full sm:h-3.5 shrink-0 border-r sm:border-r-0 sm:border-b-2 border-[#0E0E10] prism-spectrum-bar" />
                            <div className="flex-1 p-3 sm:p-4 [@media(max-height:520px)]:p-2 flex flex-row sm:flex-col items-center justify-between gap-3 min-w-0">
                              <div className="hidden sm:flex w-full items-center justify-between text-[10px] font-mono font-extrabold uppercase">
                                <span className="px-2 py-0.5 bg-[#0E0E10] text-[#FACC15] border border-[#F59E0B] tracking-wider">
                                  ★ {isDefault ? t('weaponTreeDefaultFree') : 'ULTIME'}
                                  {isCrossover ? ' · CROSS' : ''}
                                </span>
                                <span className="text-[#92400E]">[{idx + 1}]</span>
                              </div>

                              <span className="w-16 h-16 sm:w-20 sm:h-20 [@media(max-height:520px)]:w-14 [@media(max-height:520px)]:h-14 bg-gradient-to-br from-[#FFFFFF] via-[#FEF9C3] to-[#FDE68A] border-[3px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10,0_0_16px_rgba(245,158,11,0.45)] flex items-center justify-center shrink-0">
                                <WeaponIcon id={wId} size={48} isAwakened detailed />
                              </span>

                              <div className="flex-1 min-w-0 space-y-1.5">
                                <div className="text-sm sm:text-base font-extrabold tracking-tight text-[#0E0E10] leading-tight">
                                  {uText.name}
                                </div>
                                <div className="text-[10px] sm:text-xs font-mono font-extrabold text-[#B45309] leading-snug">
                                  {uText.tagline}
                                </div>
                                <p className="text-[11px] text-[#3F4147] leading-snug line-clamp-2 sm:line-clamp-none">
                                  {uText.description}
                                </p>
                                <div className="pt-1.5 sm:pt-2 border-t border-[#B45309]/25 flex flex-wrap items-center sm:justify-center gap-x-1.5 gap-y-0.5 text-[9.5px] sm:text-[10.5px] font-mono font-extrabold uppercase tracking-tight tabular-nums text-[#78350F]">
                                  {ult.tags.map((tag, tIdx) => (
                                    <span key={tag} className="inline-flex items-center gap-1.5">
                                      {tIdx > 0 && <span className="text-[#B45309]/45" aria-hidden="true">·</span>}
                                      <span>{tag}</span>
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </ChromeTiltCard>
                        );
                      })}
                    </div>
                  </ScrollArea>
                </motion.div>
              );
            })()
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.965 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.975 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-4xl max-h-full flex flex-col bg-[#E6E6E3] text-[#0E0E10] border-[2.5px] sm:border-[3px] border-[#0E0E10] chromatic-plinth overflow-hidden"
            >
              <ScrollArea className="flex-1 min-h-0" contentClassName="p-3.5 sm:p-7 space-y-3 sm:space-y-5" fadeColor="#E6E6E3">
              <div className="flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] sm:text-[11px] font-mono font-extrabold uppercase tracking-[0.14em] text-[#52525B] flex items-center gap-2 flex-wrap">
                    <span>{t('levelReached').replace('{n}', String(hud.level))}</span>
                    {hud.coopActive && (
                      <span className="px-1.5 py-0.5 bg-[#FEF3C7] text-[#92400E] border border-[#D97706]">
                        {t('coopHudShieldActive')}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#0E0E10] leading-snug mt-0.5">
                    {t('selectEvolution')}
                  </h2>
                </div>
                <span className="hidden sm:inline text-xs font-bold text-[#383A40] shrink-0">
                  {localizePlayerFormDescription(hud.formDescription, lang)}
                </span>
              </div>

              <AnimatePresence mode="wait">
              <motion.div
                key={`choices-${choices.map((c) => c.uid).join('|')}-${rerollsLeft}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4"
              >
                {choices.map((choice, idx) => {
                  const cardTint = getChromeTintForChoice(choice);
                  const cardTier: ChromeCardTier = cardTint.tier ?? 'common';
                  const rarityMeta = getRarityPillMeta(cardTier, lang);
                  const topAccent = choice.isAwakening
                    ? '#D97706'
                    : choice.isVariantTier
                      ? '#4338CA'
                      : cardTint.accent;
                  const staggerClass =
                    idx === 0
                      ? 'ui-panel-delay-1'
                      : idx === 1
                        ? 'ui-panel-delay-2'
                        : 'ui-panel-delay-3';
                  const isHighRarity =
                    cardTier === 'mythic' || cardTier === 'epic' || cardTier === 'variant' || cardTier === 'ultimate';
                  const locChoice = localizeUpgradeChoice(choice, lang);
                  return (
                    <ChromeTiltCard
                      key={choice.uid}
                      tint={cardTint}
                      tier={cardTier}
                      stageClassName={staggerClass}
                      onClick={() => handleSelectChoice(choice)}
                      className="group text-left sm:text-center border-2 sm:border-[3px] border-[#0E0E10] sm:min-h-[268px] [@media(max-height:520px)]:min-h-0"
                    >
                      <div
                        className={`w-2 sm:w-full shrink-0 border-r sm:border-r-0 sm:border-b-2 border-[#0E0E10] ${
                          choice.isAwakening
                            ? 'sm:h-3 bg-gradient-to-r from-[#B45309] via-[#F59E0B] to-[#FACC15]'
                            : cardTier === 'mythic'
                              ? 'sm:h-2.5 bg-gradient-to-r from-[#047857] via-[#10B981] to-[#34D399]'
                              : cardTier === 'variant'
                                ? 'sm:h-2.5 bg-gradient-to-r from-[#312E81] via-[#4338CA] to-[#0EA5E9]'
                                : cardTier === 'epic'
                                  ? 'sm:h-2.5 bg-gradient-to-r from-[#6D28D9] via-[#9333EA] to-[#EC4899]'
                                  : cardTier === 'rare'
                                    ? 'sm:h-2.5 bg-gradient-to-r from-[#0369A1] via-[#0EA5E9] to-[#6366F1]'
                                    : 'sm:h-2'
                        }`}
                        style={
                          choice.isAwakening ||
                          cardTier === 'mythic' ||
                          cardTier === 'variant' ||
                          cardTier === 'epic' ||
                          cardTier === 'rare'
                            ? undefined
                            : { backgroundColor: topAccent }
                        }
                      />

                      <div className="flex-1 p-3 sm:p-5 [@media(max-height:520px)]:p-2.5 flex flex-row sm:flex-col items-center justify-between gap-3 sm:gap-3 min-w-0">
                        <div className="hidden sm:flex w-full items-center justify-between gap-1.5 text-[10px] font-mono font-extrabold uppercase tracking-wider">
                          <span className={`px-1.5 py-0.5 border ${rarityMeta.className}`}>
                            {rarityMeta.label}
                          </span>
                          <span className="text-[#52525B] truncate tabular-nums">{locChoice.badgeLabel}</span>
                          <kbd className="px-1.5 py-0.5 bg-[#0E0E10] text-[#FFFFFF] text-[9.5px] font-mono font-black leading-none shrink-0">
                            {idx + 1}
                          </kbd>
                        </div>

                        <span
                          className={`w-16 h-16 sm:w-24 sm:h-24 [@media(max-height:520px)]:w-14 [@media(max-height:520px)]:h-14 border-2 sm:border-[3px] border-[#0E0E10] flex items-center justify-center shrink-0 transition-colors ${
                            cardTier === 'ultimate'
                              ? 'bg-gradient-to-br from-[#FFFFFF] via-[#FEF9C3] to-[#FDE68A] shadow-[0_4px_0_#0E0E10,0_0_14px_rgba(245,158,11,0.45)]'
                              : cardTier === 'mythic'
                                ? 'bg-gradient-to-br from-[#FFFFFF] via-[#ECFDF5] to-[#D1FAE5] shadow-[0_3px_0_#0E0E10,0_0_12px_rgba(5,150,105,0.32)]'
                                : cardTier === 'variant'
                                  ? 'bg-gradient-to-br from-[#FFFFFF] via-[#EEF2FF] to-[#E0E7FF] shadow-[0_3px_0_#0E0E10,0_0_10px_rgba(67,56,202,0.26)]'
                                  : cardTier === 'epic'
                                    ? 'bg-gradient-to-br from-[#FFFFFF] via-[#F5F3FF] to-[#EDE9FE] shadow-[0_3px_0_#0E0E10,0_0_10px_rgba(124,58,237,0.28)]'
                                    : cardTier === 'rare'
                                      ? 'bg-gradient-to-br from-[#FFFFFF] to-[#E0F2FE] shadow-[0_3px_0_#0E0E10]'
                                      : 'bg-[#FFFFFF]/90 group-hover:bg-[#FFFFFF] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_4px_0_#0E0E10]'
                          }`}
                        >
                          <WeaponIcon
                            id={choice.id}
                            size={cardTier === 'ultimate' ? 54 : 46}
                            isAwakened={choice.isAwakening}
                            detailed={isHighRarity || cardTier === 'rare'}
                          />
                        </span>

                        <div className="flex-1 min-w-0 space-y-1 sm:w-full">
                          <div className="flex items-center justify-between gap-2 sm:block">
                            <div className="text-base sm:text-xl font-extrabold tracking-tight text-[#0E0E10] leading-tight truncate">
                              {locChoice.shortTitle}
                            </div>
                            <span
                              className={`sm:hidden px-1.5 py-0.5 text-[8.5px] font-mono font-extrabold uppercase border shrink-0 ${rarityMeta.className}`}
                            >
                              {rarityMeta.label}
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-xs text-[#3F4147] leading-snug line-clamp-2 sm:line-clamp-none sm:max-w-[215px] sm:mx-auto">
                            {locChoice.description}
                          </p>
                          {locChoice.smartReason && (
                            <div className="inline-block px-1.5 py-0.5 text-[9px] font-mono font-extrabold uppercase bg-[#ECFDF5] text-[#065F46] border border-[#059669]">
                              ★ {locChoice.smartReason}
                            </div>
                          )}
                          <div className="pt-1.5 sm:pt-2.5 border-t border-[#0E0E10]/15 flex flex-wrap items-center sm:justify-center gap-x-1.5 gap-y-0.5 text-[10px] sm:text-[10.5px] font-mono font-extrabold uppercase tracking-tight tabular-nums">
                            {choice.statTags.map((tag, tIdx) => (
                              <span key={tag} className="inline-flex items-center gap-1.5">
                                {tIdx > 0 && <span className="text-[#0E0E10]/30" aria-hidden="true">·</span>}
                                <span className={getStatTagColor(tag)}>
                                  {localizeStatTag(tag, lang)}
                                </span>
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </ChromeTiltCard>
                  );
                })}
              </motion.div>
              </AnimatePresence>

              <div className="flex flex-wrap items-center justify-end sm:justify-between gap-2.5 pt-0.5">
                <div className="flex items-center gap-3">
                  <span className="hidden sm:inline text-xs font-medium text-[#4C4E54]">
                    {t('quickSelectHint')}
                  </span>
                  {queuedCardPicks > 0 && (
                    <span className="text-xs font-mono font-bold tabular-nums text-[#4338CA]">
                      {queuedCardTotal > 0
                        ? `${Math.max(1, queuedCardTotal - queuedCardPicks)} / ${queuedCardTotal} · `
                        : ''}
                      +{queuedCardPicks}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {queuedCardPicks > 0 && (
                    <button
                      type="button"
                      onClick={handleAutoPickRemainingCards}
                      className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[42px] px-3.5 bg-[#0E0E10] hover:bg-[#27272A] text-[#F5F5F3] border-2 sm:border-[2.5px] border-[#0E0E10] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Auto ({queuedCardPicks + 1})
                    </button>
                  )}
                  {rerollsLeft > 0 && (
                    <button
                      type="button"
                      onClick={handleReroll}
                      className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[42px] px-4 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#F5F5F3] border-2 sm:border-[2.5px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_4px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-xs font-extrabold text-[#0E0E10] flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <UiIcon kind="refresh" size={14} />
                      <span>
                        {t('rerollBtn')} ({rerollsLeft})
                        <span className="hidden sm:inline"> [R]</span>
                      </span>
                    </button>
                  )}
                </div>
              </div>
              </ScrollArea>
            </motion.div>
          )}
        </motion.div>
      )}
      </AnimatePresence>

      {/* ============================================================
          PAUSE MODAL
         ============================================================ */}
      <AnimatePresence>
      {status === 'PAUSED' && hud && (
        <motion.div
          key="paused-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#0E0E10]/60 safe-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Tactical Pause"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.965 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.975 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-3xl max-h-full flex flex-col bg-[#F7F7F5] text-[#0E0E10] border-[2.5px] sm:border-[3px] border-[#0E0E10] chromatic-plinth overflow-hidden"
          >
            <ScrollArea className="flex-1 min-h-0" contentClassName="p-4 sm:p-6 space-y-4 sm:space-y-5" fadeColor="#F7F7F5">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b-2 border-[#0E0E10] pb-3">
              <div className="space-y-0.5">
                <div
                  className="text-[10px] sm:text-[11px] font-mono font-extrabold uppercase tracking-[0.14em]"
                  style={{ color: activeConfig.biome.uiAccent }}
                >
                  {activeConfig.dimensionWord} · {localizeRegimeLabel(activeConfig.dimension.regime, lang)}
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
                  {t('pauseTitle')}
                </h2>
                <p className="text-xs text-[#383A40]">
                  {localizeDimensionProfile(activeConfig.dimension, lang).title} ·{' '}
                  {localizeArenaModifier(activeConfig.modifier, lang)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiSelect();
                    const next = combatClarity === 'clean' ? 'standard' : 'clean';
                    setCombatClarity(next);
                    if (typeof window !== 'undefined') {
                      localStorage.setItem('mg_combat_clarity', next);
                    }
                    rendererRef.current?.setCombatClarity(next);
                  }}
                  aria-pressed={combatClarity === 'clean'}
                  className={`min-h-[40px] px-3 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] active:shadow-none text-[11px] font-mono font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                    combatClarity === 'clean'
                      ? 'bg-[#065F46] text-[#FFFFFF]'
                      : 'bg-[#FFFFFF] text-[#0E0E10] hover:bg-[#E4E4E7]'
                  }`}
                >
                  {lang === 'fr'
                    ? `VFX : ${combatClarity === 'clean' ? 'Épuré' : 'Standard'}`
                    : `VFX: ${combatClarity === 'clean' ? 'Clean' : 'Standard'}`}
                </button>
                <div
                  data-polygon-wallet="true"
                  className="min-h-[40px] px-2.5 bg-[#FEF9C3] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] flex items-center gap-1.5 font-mono text-xs font-black text-[#0E0E10] tabular-nums"
                  title={t('miniTesseractsUnit')}
                >
                  <PolygonResourceIcon size={13} animate={false} />
                  <span>{formatPolygonAmount(merits.killBank, lang)}</span>
                </div>
                <button
                  type="button"
                  onClick={handleTogglePause}
                  style={{ borderBottomColor: activeConfig.biome.uiAccent }}
                  className="min-h-[40px] px-4 bg-[#0E0E10] hover:bg-[#27272A] text-[#FFFFFF] border-2 border-b-4 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[2px] active:shadow-none text-xs font-extrabold transition-all cursor-pointer"
                >
                  {t('resume')} [P]
                </button>
              </div>
            </div>

            {/* Quick Run Metrics */}
            <div className="bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] p-3 grid grid-cols-2 sm:grid-cols-5 gap-2 text-center font-mono tabular-nums">
              <div>
                <div className="text-[10px] font-bold uppercase text-[#52545A]">{t('durationLabel')}</div>
                <div className="text-sm font-extrabold text-[#18181B]">{formatClock(hud.elapsedSec)}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#52545A]">{t('level')}</div>
                <div className="text-sm font-extrabold text-[#3F3F46]">{hud.level}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#52545A]">{t('integrityLabel')}</div>
                <div className="text-sm font-extrabold text-[#059669]">
                  {hud.hp} / {hud.maxHp}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#52545A]">{t('kills')}</div>
                <div className="text-sm font-extrabold text-[#BE123C]">
                  {hud.kills.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="text-[10px] font-bold uppercase text-[#52545A]">{t('colossiSlainLabel')}</div>
                <div className="text-sm font-extrabold text-[#7C3AED]">{hud.bossesDefeated}</div>
              </div>
            </div>

            {/* Active Weapons Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#0E0E10] flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-[#BE123C] inline-block" />
                  {t('activeWeaponsTitle')} ({hud.weapons.length}/4)
                </h3>
                <span className="text-[10px] font-mono text-[#52545A]">
                  {lang === 'fr' ? 'Niv. max 4–8' : 'Max Lv. 4–8'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {hud.weapons.map((w) => {
                  const def = WEAPON_DEFS[w.id];
                  const baseTxt = def ? getWeaponBaseText(def, lang) : null;
                  const activeVar = w.variantId ? WEAPON_VARIANTS_MAP[w.variantId] : undefined;
                  const varTxt = activeVar ? getWeaponVariantText(activeVar, lang) : null;
                  const ult = w.ultimateVariant ? ULTIMATE_VARIANTS_MAP[w.ultimateVariant] : undefined;
                  const ultTxt = ult ? getWeaponUltimateText(ult, lang) : null;
                  const wMastery = getWeaponMasteryBonus(weaponTreeRef.current, w.id);
                  const statsLine = getAbilityStatsLine(w.id, w.rank, lang, {
                    reloadMult: (1 + hud.stats.reloadBonusPct / 100) * (1 + wMastery.reloadBonus),
                    damageMult: hud.stats.damageMult * wMastery.damageMult,
                    areaMult: (1 + hud.stats.areaBonusPct / 100) * wMastery.areaMult,
                  });
                  return (
                    <div
                      key={w.id}
                      className={`p-3 bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] space-y-1.5 ${
                        w.isAwakened
                          ? 'ring-2 ring-[#F59E0B]'
                          : activeVar
                            ? 'ring-2 ring-[#4338CA]'
                            : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="p-1 bg-[#F4F4F5] border border-[#0E0E10]">
                            <WeaponIcon id={w.id} size={20} isAwakened={w.isAwakened} />
                          </div>
                          <div>
                            <div className="text-xs font-black text-[#0E0E10] flex items-center gap-1.5">
                              {baseTxt?.shortName ?? w.shortName}
                              {w.isAwakened ? (
                                <span className="bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B] text-[9px] font-mono font-extrabold px-1.5 py-0.2 rounded-none">
                                  {lang === 'fr' ? 'ULTIME' : 'ULTIMATE'}
                                </span>
                              ) : activeVar ? (
                                <span className="bg-[#EEF2FF] text-[#4338CA] border border-[#6366F1] text-[9px] font-mono font-extrabold px-1.5 py-0.2 rounded-none">
                                  {lang === 'fr' ? 'VARIANTE' : 'VARIANT'}
                                </span>
                              ) : null}
                            </div>
                            <div className="text-[10px] font-medium text-[#52545A]">
                              {ultTxt ? ultTxt.name : varTxt ? varTxt.name : baseTxt?.title}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 bg-[#0E0E10] text-[#FFFFFF]">
                          {lang === 'fr' ? 'Niv.' : 'Lv.'} {w.rank}/{w.maxRank}
                        </span>
                      </div>

                      {ult && ultTxt ? (
                        <div className="p-1.5 bg-[#FFFBEB] border border-[#FDE68A] text-[10px] space-y-1">
                          {varTxt && (
                            <div className="text-[9px] font-mono font-bold text-[#4338CA]">
                              {lang === 'fr' ? 'Variante :' : 'Variant:'} {varTxt.name}
                            </div>
                          )}
                          <div className="font-bold text-[#92400E]">{ultTxt.tagline}</div>
                          <div className="text-[#78350F]">{ultTxt.description}</div>
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {ult.tags.map((tag) => (
                              <span
                                key={tag}
                                className="bg-[#FEF3C7] text-[#B45309] px-1 py-0.2 text-[9px] font-mono font-bold"
                              >
                                {localizeStatTag(tag, lang)}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : varTxt ? (
                        <div className="p-1.5 bg-[#EEF2FF] border border-[#C7D2FE] text-[10px] space-y-0.5">
                          <div className="font-bold text-[#3730A3]">{varTxt.tagline}</div>
                          <div className="text-[#312E81]">{varTxt.description}</div>
                        </div>
                      ) : (
                        <p className="text-[10px] text-[#383A40] line-clamp-2">
                          {baseTxt?.description}
                        </p>
                      )}

                      <div className="text-[10px] font-mono font-semibold bg-[#F4F4F5] p-1 border border-[#E4E4E7] text-[#27272A]">
                        {statsLine}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Passive Skills Section */}
            {hud.passives.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#0E0E10] flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-[#06B6D4] inline-block" />
                  {t('passiveModulesTitle')} ({hud.passives.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {hud.passives.map((p) => {
                    const def = PASSIVE_DEFS[p.id];
                    const locP = def ? localizePassiveDef(def, lang) : null;
                    const statsLine = getAbilityStatsLine(p.id, p.rank, lang);
                    return (
                      <div
                        key={p.id}
                        className="p-2.5 bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] flex items-start gap-2.5"
                      >
                        <div className="p-1 bg-[#F4F4F5] border border-[#0E0E10] shrink-0">
                          <WeaponIcon id={p.id} size={18} />
                        </div>
                        <div className="space-y-0.5 flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#0E0E10]">
                              {locP?.shortName ?? def?.shortName}
                            </span>
                            <span className="text-[10px] font-mono font-extrabold text-[#52545A]">
                              {lang === 'fr' ? 'Niv.' : 'Lv.'} {p.rank}/{def?.maxRank ?? 5}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-[#BE123C] font-semibold">
                            {statsLine}
                          </div>
                          <p className="text-[10px] text-[#52545A] truncate">
                            {locP?.description ?? def?.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active & Automatic Synergies */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#0E0E10] flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-[#10B981] inline-block" />
                  {t('autoSynergiesTitle')} ({hud.synergies.filter((s) => s.active).length})
                </h3>
                <span className="text-[10px] font-mono text-[#52545A]">
                  {t('synergiesHint')}
                </span>
              </div>
              {hud.synergies.filter((s) => s.active).length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {hud.synergies
                    .filter((s) => s.active)
                    .map((syn) => {
                      const loc = getSynergyLocalizedText(syn, lang);
                      const rarityBadgeClass =
                        syn.rarity === 'epic'
                          ? 'bg-[#F5F3FF] text-[#6D28D9] border-[#7C3AED]'
                          : syn.rarity === 'rare'
                            ? 'bg-[#EFF8FF] text-[#0369A1] border-[#0284C7]'
                            : 'bg-[#F4F4F5] text-[#3F3F46] border-[#0E0E10]/40';
                      return (
                        <div
                          key={syn.id}
                          className="p-2.5 bg-[#ECFDF5] border-2 border-[#059669] shadow-[0_2px_0_#047857] space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-black text-[#065F46]">
                              {loc.description}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <span
                                className={`text-[8.5px] font-mono font-extrabold uppercase px-1 py-0.2 border ${rarityBadgeClass}`}
                              >
                                {loc.rarityLabel}
                              </span>
                              <span className="text-[9px] font-mono font-bold bg-[#A7F3D0] text-[#065F46] px-1 py-0.2">
                                {t('activeState')}
                              </span>
                            </div>
                          </div>
                          <div className="text-[10px] font-mono font-bold text-[#047857]">
                            {loc.bonusText}
                          </div>
                          <div className="text-[9px] text-[#065F46]/80">{loc.hint}</div>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <div className="p-2.5 bg-[#FFFFFF] border-2 border-dashed border-[#0E0E10]/35 text-[11px] text-[#52545A]">
                  {t('synergiesEmptyHint')}
                </div>
              )}
            </div>

            {/* Combat Stats Overview */}
            <div className="space-y-1.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0E0E10]">
                {t('telemetryTitle')}
              </h3>
              <div className="bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono tabular-nums text-xs">
                <div>
                  <div className="text-[9px] font-bold uppercase text-[#52545A]">{t('statGlobalDmg')}</div>
                  <div className="font-extrabold text-[#BE123C]">×{hud.stats.damageMult.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase text-[#52545A]">{t('statCadence')}</div>
                  <div className="font-extrabold text-[#D97706]">+{hud.stats.reloadBonusPct}%</div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase text-[#52545A]">{t('statRange')}</div>
                  <div className="font-extrabold text-[#0284C7]">+{hud.stats.areaBonusPct}%</div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase text-[#52545A]">{t('statSpeed')}</div>
                  <div className="font-extrabold text-[#059669]">×{hud.stats.speedMult.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase text-[#52545A]">{t('statRegen')}</div>
                  <div className="font-extrabold text-[#10B981]">{hud.stats.regenPerSec.toFixed(1)} HP/s</div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase text-[#52545A]">{t('statCrit')}</div>
                  <div className="font-extrabold text-[#F59E0B]">
                    {Math.round((hud.stats.critChance ?? 0) * 100)}% (×2.2)
                  </div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase text-[#52545A]">{t('statArmor')}</div>
                  {(hud.stats.damageReductionPct ?? 0) < 0 ? (
                    <div className="font-extrabold text-[#E11D48]">
                      +{Math.abs(hud.stats.damageReductionPct ?? 0)}% dmg
                    </div>
                  ) : (
                    <div className="font-extrabold text-[#64748B]">
                      -{hud.stats.damageReductionPct ?? 0}% dmg
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase text-[#52545A]">{t('statHostiles')}</div>
                  <div className="font-extrabold text-[#18181B]">{hud.activeEnemyCount}</div>
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex flex-col sm:flex-row gap-2 pt-1 border-t-2 border-[#0E0E10]">
              <button
                type="button"
                onClick={handleTogglePause}
                style={{ backgroundColor: activeConfig.biome.uiAccent }}
                className="min-h-[44px] flex-1 text-[#FFFFFF] border-2 sm:border-[3px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] active:shadow-none text-sm font-extrabold transition-all"
              >
                {t('resume')} <span className="hidden sm:inline">[P]</span>
              </button>
              {!hud.coopActive && (
                <button
                  type="button"
                  onClick={() =>
                    startRun(
                      generateDimensionWord(),
                      activeConfig.startingWeapon,
                      activeConfig.regimeOverride
                    )
                  }
                  className="min-h-[44px] sm:w-40 bg-[#FFFFFF] hover:bg-[#D8D8D4] border-2 sm:border-[2.5px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[2px] active:shadow-none text-xs font-extrabold text-[#0E0E10] transition-all"
                >
                  {t('restartBtn')}
                </button>
              )}
              <button
                type="button"
                onClick={handleReturnToTitle}
                className="min-h-[44px] sm:w-40 bg-[#FFFFFF] hover:bg-[#D8D8D4] border-2 sm:border-[2.5px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[2px] active:shadow-none text-xs font-extrabold text-[#0E0E10] transition-all"
              >
                {t('abandonBtn')}
              </button>
            </div>
            </ScrollArea>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* ============================================================
          GAME OVER MODAL
         ============================================================ */}
      <AnimatePresence>
      {status === 'GAME_OVER' && hud && (
        <motion.div
          key="gameover-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#0E0E10]/55 safe-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Run Terminated"
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.975 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg max-h-full flex flex-col bg-[#F7F7F5] text-[#0E0E10] border-[2.5px] sm:border-[3px] border-[#0E0E10] chromatic-plinth overflow-hidden"
          >
            <ScrollArea className="flex-1 min-h-0" contentClassName="p-4 sm:p-5 space-y-3 sm:space-y-4" fadeColor="#F7F7F5">
            <div className="space-y-1">
                <div
                className="text-[10px] sm:text-[11px] font-mono font-extrabold uppercase tracking-[0.14em]"
                style={{ color: activeConfig.biome.uiAccent }}
              >
                {t('tesseractFractured')} {activeConfig.dimensionWord}
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight leading-snug">
                {t('runTerminatedTitle')}
              </h2>
              <p className="text-xs text-[#383A40]">
                {localizePlayerFormDescription(hud.formDescription, lang)} ·{' '}
                {localizeDimensionProfile(activeConfig.dimension, lang).title}
              </p>
            </div>

            {/* 3D Kill Counter & Active Mission Tier Progression Showcase */}
            <GameOverKillShowcase
              runKills={hud.kills}
              killsByKind={runMissionOutcome?.runKillsByKind}
              completedTier={missionStore.completedTier}
              showcaseTier={runMissionOutcome?.showcaseTier}
              previousTierPct={runMissionOutcome?.oldTierPct}
              newTierPct={runMissionOutcome?.newTierPct}
              previousEquivKills={runMissionOutcome?.activeTierKillEquivOld}
              newEquivKills={runMissionOutcome?.activeTierKillEquivNew}
              targetEquivKills={runMissionOutcome?.activeTierKillEquivTarget}
              completedTiersInRun={runMissionOutcome?.completedTiersInRun}
              lang={lang}
              onClaimMissionTiers={handleClaimMissionTiers}
              claimableMissionTiers={claimableMissionTiers}
              onOpenRoadmap={() => setRoadmapOpen(true)}
            />

            {lastRunV4Reward &&
              (lastRunV4Reward.shardsEarned > 0 ||
                lastRunV4Reward.coreDropped !== null ||
                lastRunV4Reward.completedContracts > 0) && (
                <div className="bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-mono font-black uppercase tracking-wider text-[#0E0E10]">
                      {t('v4GameOverRewardsTitle')}
                    </span>
                    {lastRunV4Reward.shardsEarned > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#E0F2FE] text-[#0369A1] border border-[#0E0E10] text-xs font-mono font-black tabular-nums">
                        <PrismShardIcon className="w-3.5 h-3.5 shrink-0" />
                        +{lastRunV4Reward.shardsEarned} {t('prismShardsShort')}
                      </span>
                    )}
                    {lastRunV4Reward.coreDropped && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FFFBEB] text-[#B45309] border border-[#B45309] text-[11px] font-mono font-black">
                        {t('v4GameOverCoreDropped')}:{' '}
                        {lang === 'fr'
                          ? V4_CORE_ARCHETYPES[lastRunV4Reward.coreDropped.archetypeId].nameFr
                          : V4_CORE_ARCHETYPES[lastRunV4Reward.coreDropped.archetypeId].nameEn}
                      </span>
                    )}
                    {lastRunV4Reward.completedContracts > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#ECFDF5] text-[#047857] border border-[#059669] text-[11px] font-mono font-black tabular-nums">
                        +{lastRunV4Reward.completedContracts} {t('v4TabContracts')}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openV4Hub(lastRunV4Reward.coreDropped ? 'cores' : 'contracts')}
                    className="px-2.5 py-1 bg-[#0E0E10] hover:bg-[#27272A] text-[#FFFFFF] border border-[#0E0E10] text-[10px] font-mono font-black uppercase cursor-pointer"
                  >
                    {t('v4HubTitle')} →
                  </button>
                </div>
              )}

            <div className="bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
              <div>
                <div className="text-[10px] font-bold uppercase text-[#52545A]">{t('durationLabel')}</div>
                <div className="text-base font-extrabold text-[#18181B]">{formatClock(hud.elapsedSec)}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#52545A]">{t('level')}</div>
                <div className="text-base font-extrabold text-[#3F3F46]">{hud.level}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#52545A]">{t('kills')}</div>
                <div className="text-base font-extrabold text-[#BE123C]">
                  {hud.kills.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#52545A]">{t('colossiSlainLabel')}</div>
                <div className="text-base font-extrabold text-[#B45309]">{hud.bossesDefeated}</div>
              </div>
            </div>

            {/* Run Seed & Arena Bar (Consultable & Copyable in Solo & Co-op) */}
            <div className="bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] px-3.5 py-2.5 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-[10px] font-mono font-bold uppercase text-[#52545A] flex items-center gap-1.5 flex-wrap">
                  <span>{lang === 'fr' ? 'Graine de la partie' : 'Run Seed'}</span>
                  <span>·</span>
                  <span className="text-[#0E0E10] font-extrabold">
                    {localizeArenaLabel(activeConfig.arenaId, lang)}
                  </span>
                </div>
                <div className="text-sm sm:text-base font-mono font-black tracking-[0.1em] text-[#0E0E10] select-all break-all leading-snug">
                  {activeConfig.dimensionWord}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    void navigator.clipboard.writeText(activeConfig.dimensionWord);
                    setCopiedRunSeed(true);
                    gameAudio.playUiSelect();
                    window.setTimeout(() => setCopiedRunSeed(false), 1800);
                  }
                }}
                className={`h-9 px-3 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] active:shadow-none text-[11px] font-mono font-extrabold uppercase flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                  copiedRunSeed
                    ? 'bg-[#DCFCE7] text-[#166534]'
                    : 'bg-[#F5F5F3] hover:bg-[#18181B] hover:text-[#FFFFFF] text-[#0E0E10]'
                }`}
              >
                {copiedRunSeed ? <Check size={13} /> : <Copy size={13} />}
                <span>
                  {copiedRunSeed
                    ? lang === 'fr'
                      ? 'Copié'
                      : 'Copied'
                    : lang === 'fr'
                      ? 'Copier'
                      : 'Copy'}
                </span>
              </button>
            </div>

            {runMissionOutcome && (() => {
              const activeDef = runMissionOutcome.activeTierAfter
                ? MISSION_TIERS[runMissionOutcome.activeTierAfter - 1]
                : MISSION_TIERS[MISSION_TIERS.length - 1];
              const catInfo = activeDef ? MISSION_CATEGORY_LABELS[activeDef.primaryCategory] : null;
              return (
                <div className="bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono font-extrabold tabular-nums">
                    <span className="text-[#0E0E10] flex items-center flex-wrap gap-1.5">
                      <span>
                        {lang === 'fr'
                          ? `Missions · ${missionStore.completedTier}/${MAX_MISSION_TIER} validées`
                          : `Missions · ${missionStore.completedTier}/${MAX_MISSION_TIER} cleared`}
                      </span>
                      {runMissionOutcome.completedTiersInRun.length > 0 && (
                        <span className="px-1.5 py-0.5 bg-[#10B981] text-[#0E0E10] border border-[#0E0E10]">
                          +{runMissionOutcome.completedTiersInRun.length}{' '}
                          {lang === 'fr' ? 'PALIER' : 'TIER'}
                        </span>
                      )}
                    </span>
                    {catInfo && activeDef && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#F4F4F5] text-[#18181B] border border-[#0E0E10] text-[10px] shrink-0">
                        <MissionCategoryGlyph category={activeDef.primaryCategory} size={11} />
                        <span>{lang === 'fr' ? catInfo.fr : catInfo.en}</span>
                      </span>
                    )}
                  </div>

                  {activeDef && (
                    <div className="text-[11px] font-extrabold text-[#18181B] flex items-center gap-1.5">
                      <MissionGlyph kind={activeDef.icon} size={15} />
                      <span>
                        {runMissionOutcome.activeTierAfter
                          ? `${lang === 'fr' ? 'Mission active' : 'Active Mission'} #${activeDef.tier} · ${lang === 'fr' ? activeDef.titleFr : activeDef.titleEn}`
                          : lang === 'fr'
                            ? `Tous les ${MAX_MISSION_TIER} Paliers complétés !`
                            : `All ${MAX_MISSION_TIER} Mission Tiers Completed!`}
                      </span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {runMissionOutcome.activeObjectives.map((obj) => {
                      const pct = obj.completed
                        ? 100
                        : obj.target > 0
                          ? Math.max(0, Math.min(99, Math.round((obj.current / obj.target) * 100)))
                          : 0;
                      return (
                        <div key={obj.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <MissionObjectiveIcon
                                icon={obj.icon}
                                options={obj.optionProgress}
                                size={14}
                                compact
                              />
                              <span
                                className={`leading-snug font-bold ${
                                  obj.completed ? 'text-[#059669]' : 'text-[#27272A]'
                                }`}
                              >
                                {obj.completed ? '✓ ' : ''}
                                {lang === 'fr' ? obj.labelFr : obj.labelEn}
                              </span>
                            </div>
                            <span
                              className={`shrink-0 font-extrabold tabular-nums ${
                                obj.justCompleted
                                  ? 'text-[#059669]'
                                  : obj.completed
                                    ? 'text-[#059669]'
                                    : 'text-[#52525B]'
                              }`}
                            >
                              {obj.displayCurrent}/{obj.displayTarget}
                            </span>
                          </div>
                          {obj.optionProgress && obj.optionProgress.length >= 2 && (
                            <div className="flex flex-wrap items-center gap-1.5 pl-1 text-[9.5px] font-mono">
                              {obj.optionProgress.map((opt, oIdx) => (
                                <span key={opt.id} className="inline-flex items-center gap-1">
                                  {oIdx > 0 && (
                                    <span className="font-black text-[#71717A]">
                                      {lang === 'fr' ? 'OU' : 'OR'}
                                    </span>
                                  )}
                                  <span
                                    className={`inline-flex items-center gap-1 px-1 py-0.5 border tabular-nums ${
                                      opt.completed
                                        ? 'bg-[#DCFCE7] border-[#16A34A] text-[#14532D] font-extrabold'
                                        : 'bg-[#F7F7F5] border-[#0E0E10]/25 text-[#3F3F46] font-bold'
                                    }`}
                                  >
                                    <MissionGlyph kind={opt.icon} size={11} />
                                    <span>{lang === 'fr' ? opt.shortFr : opt.shortEn}</span>
                                    <span className="font-extrabold text-[#0E0E10]">
                                      {opt.displayCurrent}/{opt.displayTarget}
                                    </span>
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="w-full h-2 bg-[#E4E4E7] border border-[#0E0E10] overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                obj.completed ? 'bg-[#10B981]' : 'bg-[#D97706]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {claimableRoadmapCount > 0 && (
                    <div className="pt-0.5 flex items-center justify-between gap-2 text-[10.5px] font-mono font-extrabold text-[#92400E] bg-[#FEF3C7] border border-[#D97706] px-2.5 py-1.5">
                      <span>
                        {lang === 'fr'
                          ? `${claimableRoadmapCount} récompense(s) de mission à réclamer !`
                          : `${claimableRoadmapCount} mission reward(s) ready to claim!`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const claimable = getClaimableMissionTiers(missionStore);
                          if (claimable.length > 0) handleClaimMissionTiers(claimable);
                        }}
                        className="px-2 py-0.5 bg-[#0E0E10] text-[#FFFFFF] hover:bg-[#18181B] cursor-pointer shrink-0"
                      >
                        {lang === 'fr' ? 'Réclamer ◆' : 'Claim ◆'}
                      </button>
                    </div>
                  )}

                  {(runMissionOutcome.unlockedArenas.length > 0 ||
                    runMissionOutcome.unlockedStarters.length > 0 ||
                    runMissionOutcome.unlockedMapStyles.length > 0 ||
                    runMissionOutcome.unlockedColors.length > 0 ||
                    runMissionOutcome.unlockedMaterials.length > 0 ||
                    runMissionOutcome.unlockedEnergies.length > 0 ||
                    runMissionOutcome.unlockedEnchants.length > 0 ||
                    runMissionOutcome.unlockedConstellations.length > 0) && (
                    <div className="pt-1 flex flex-wrap gap-1.5 text-[10px] font-mono font-extrabold">
                      {runMissionOutcome.unlockedArenas.map((aId) => (
                        <span
                          key={aId}
                          className="px-2 py-0.5 bg-[#DCFCE7] text-[#14532D] border border-[#16A34A]"
                        >
                          {lang === 'fr' ? 'Arène débloquée :' : 'Arena Unlocked:'}{' '}
                          {localizeArenaLabel(aId, lang)}
                        </span>
                      ))}
                      {runMissionOutcome.unlockedStarters.map((w) => (
                        <span
                          key={w}
                          className="px-2 py-0.5 bg-[#FEF3C7] text-[#92400E] border border-[#D97706]"
                        >
                          {lang === 'fr' ? 'Arme débloquée :' : 'Weapon Unlocked:'}{' '}
                          {getWeaponBaseText(WEAPON_DEFS[w], lang).shortName}
                        </span>
                      ))}
                      {runMissionOutcome.unlockedColors.map((c) => (
                        <span
                          key={c}
                          className="px-2 py-0.5 bg-[#E0F2FE] text-[#075985] border border-[#0284C7]"
                        >
                          {lang === 'fr' ? 'Teinte :' : 'Hue:'} {getTesseractColorDef(c).name}
                        </span>
                      ))}
                      {runMissionOutcome.unlockedMaterials.map((m) => (
                        <span
                          key={m}
                          className="px-2 py-0.5 bg-[#F4F4F5] text-[#18181B] border border-[#52525B]"
                        >
                          {lang === 'fr' ? 'Matière :' : 'Material:'} {getTesseractMaterialDef(m).name}
                        </span>
                      ))}
                      {runMissionOutcome.unlockedEnergies.map((en) => (
                        <span
                          key={en}
                          className="px-2 py-0.5 bg-[#ECFEFF] text-[#0E7490] border border-[#0891B2]"
                        >
                          {lang === 'fr' ? 'Énergie :' : 'Energy:'} {getEnergyColorDef(en).name}
                        </span>
                      ))}
                      {runMissionOutcome.unlockedEnchants.map((ench) => (
                        <span
                          key={ench}
                          className="px-2 py-0.5 bg-[#F3E8FF] text-[#6B21A8] border border-[#9333EA]"
                        >
                          {lang === 'fr' ? 'Enchantement :' : 'Enchant:'} {getEnchantmentColorDef(ench).name}
                        </span>
                      ))}
                      {runMissionOutcome.unlockedConstellations.map((c) => (
                        <span
                          key={c}
                          className="px-2 py-0.5 bg-[#F3E8FF] text-[#6B21A8] border border-[#9333EA]"
                        >
                          {lang === 'fr' ? 'Amélioration :' : 'Upgrade:'} {getMeritSkillText(c, lang).shortName}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#4C4E54]">
                {t('finalArsenalTitle')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {hud.weapons.map((w) => {
                  const wDef = WEAPON_DEFS[w.id];
                  const baseTxt = wDef ? getWeaponBaseText(wDef, lang) : null;
                  const activeVar = w.variantId ? WEAPON_VARIANTS_MAP[w.variantId] : undefined;
                  const activeUlt = w.ultimateVariant ? ULTIMATE_VARIANTS_MAP[w.ultimateVariant] : undefined;
                  const lvLbl = lang === 'fr' ? 'Niv.' : 'Lv.';
                  return (
                    <div
                      key={w.id}
                      className="p-2.5 bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] flex items-center gap-2.5"
                    >
                      <span className="w-8 h-8 bg-[#E6E6E3] border-2 border-[#0E0E10] flex items-center justify-center shrink-0">
                        <WeaponIcon id={w.id} size={17} isAwakened={w.isAwakened} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0E0E10] truncate">
                          {baseTxt?.shortName ?? w.shortName}
                        </div>
                        <div className="text-[10px] font-mono font-semibold text-[#4C4E54] truncate">
                          {w.isAwakened
                            ? activeUlt
                              ? `${lang === 'fr' ? 'Ultime' : t('tierLabel')} · ${getWeaponUltimateText(activeUlt, lang).name}`
                              : `${lvLbl} ${w.rank}/${w.maxRank}`
                            : activeVar
                              ? `${getWeaponVariantText(activeVar, lang).name} · ${lvLbl} ${w.rank}/${w.maxRank}`
                              : `${lvLbl} ${w.rank}/${w.maxRank}`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {activeSynergies.length > 0 && (
                <div className="text-xs font-bold text-[#B45309] pt-1">
                  Synergies: {activeSynergies.map((s) => getSynergyLocalizedText(s, lang).description).join(' · ')}
                </div>
              )}
            </div>

            </ScrollArea>

            <div className="shrink-0 border-t-[2.5px] border-[#0E0E10] bg-[#ECECE8] px-4 py-3 sm:px-6 space-y-2">
              {(lastCoopRoom || hud.coopActive) ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiSelect();
                      const code = lastCoopRoom?.roomCode ?? activeConfig.coop?.roomCode ?? null;
                      const prevSeed = lastCoopRoom?.seed ?? activeConfig.coop?.seed ?? null;
                      if (prevSeed) coopIgnoredStaleSeedRef.current = prevSeed;
                      setCoopLaunchCountdown(null);
                      setCoopLobbyReady(false);
                      coopLobbyReadyRef.current = false;
                      openLeaderboardSafe('v2_relay', { rejoinCode: code });
                    }}
                    className="w-full min-h-[48px] px-4 bg-[#059669] hover:bg-[#047857] text-[#FFFFFF] border-[3px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-xs sm:text-sm font-extrabold uppercase flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Users size={16} strokeWidth={2.4} />
                    <span>
                      {lang === 'fr'
                        ? `RETOUR AU SALON CO-OP${lastCoopRoom?.roomCode ? ` (#${lastCoopRoom.roomCode})` : ''}`
                        : `RETURN TO CO-OP LOBBY${lastCoopRoom?.roomCode ? ` (#${lastCoopRoom.roomCode})` : ''}`}
                    </span>
                  </button>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => openConstellation('GAME_OVER')}
                      className="min-h-[42px] px-2.5 py-1.5 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-xs font-extrabold text-[#0E0E10] flex items-center justify-center gap-1.5 transition-all"
                    >
                      <MeritOrbVisual
                        tier={merits.killBank >= MERIT_KILLS_COST ? 'powerful' : 'normal'}
                        size={13}
                      />
                      <span className="leading-tight text-center">
                        {t('catConstellation')} · {formatPolygonAmount(merits.killBank, lang)} ◆
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReturnToTitle}
                      className="min-h-[40px] px-2 bg-[#FFF1F2] hover:bg-[#BE123C] hover:text-[#FFFFFF] border-[2.5px] border-[#BE123C] shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-xs font-extrabold text-[#BE123C] transition-all cursor-pointer"
                    >
                      {lang === 'fr' ? 'Quitter la Co-op (Menu)' : 'Leave Co-op (Menu)'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        startRun(
                          generateDimensionWord(),
                          activeConfig.startingWeapon,
                          activeConfig.regimeOverride
                        )
                      }
                      style={{ borderBottomColor: activeConfig.biome.uiAccent }}
                      className="min-h-[44px] px-2 bg-[#0E0E10] hover:bg-[#27272A] text-[#FFFFFF] border-[3px] border-b-[5px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <UiIcon kind="dice" size={15} />
                      <span>{lang === 'fr' ? 'Nouvelle graine' : 'New Random Run'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        startRun(
                          activeConfig.dimensionWord,
                          activeConfig.startingWeapon,
                          activeConfig.regimeOverride
                        )
                      }
                      className="min-h-[44px] px-2 bg-[#FFFFFF] hover:bg-[#D8D8D4] text-[#0E0E10] border-[3px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <UiIcon kind="refresh" size={15} />
                      <span>{lang === 'fr' ? 'Même graine' : 'Replay Seed'}</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap sm:grid sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => openConstellation('GAME_OVER')}
                      className="flex-1 min-w-[140px] min-h-[42px] px-2.5 py-1.5 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-xs font-extrabold text-[#0E0E10] flex items-center justify-center gap-1.5 transition-all"
                    >
                      <MeritOrbVisual
                        tier={merits.killBank >= MERIT_KILLS_COST ? 'powerful' : 'normal'}
                        size={13}
                      />
                      <span className="leading-tight text-center">
                        {t('catConstellation')} · {formatPolygonAmount(merits.killBank, lang)} ◆
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playUiModal(true);
                        openLeaderboardSafe('global');
                      }}
                      className="flex-1 min-w-[115px] min-h-[42px] px-2.5 py-1.5 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-xs font-extrabold text-[#0E0E10] flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Trophy size={13} strokeWidth={2.3} />
                      <span className="leading-tight text-center">{t('leaderboardBtn')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReturnToTitle}
                      className="w-full sm:w-auto min-h-[42px] px-3 bg-[#FFFFFF] hover:bg-[#D8D8D4] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] text-xs font-extrabold text-[#0E0E10] transition-all"
                    >
                      {t('mainMenuBtn')}
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* ============================================================
          SEPARATED ARENA CARTOGRAPHY & TESSERACT STUDIO MODALS
         ============================================================ */}
      <AnimatePresence>
      {arenaModalOpen && status === 'TITLE_MENU' && (
        <ArenaSelectorModal
          key="arena-selector-modal"
          progression={progression}
          accountLevel={effectiveCompatLevel}
          unseenKeys={unseenInfo.unseenKeys}
          lang={lang}
          t={t}
          onSelectArena={(arenaId) => updateProgression({ selectedArena: arenaId })}
          onAcknowledgeKeys={acknowledgeUnlockKeys}
          onLaunchArena={() => startRun()}
          onClose={() => {
            gameAudio.playUiModal(false);
            acknowledgeUnlockKeys(unseenInfo.arenaKeys);
            setArenaModalOpen(false);
          }}
        />
      )}
      </AnimatePresence>

      <AnimatePresence>
      {cubeStudioOpen && (status === 'TITLE_MENU' || status === 'CONSTELLATION') && (
        <TesseractStudioModal
          key="tesseract-studio-modal"
          progression={progression}
          polygonBank={merits.killBank}
          unseenKeys={unseenInfo.unseenKeys}
          lang={lang}
          t={t}
          onUpdateProgression={updateProgression}
          onPurchaseCosmetic={handlePurchaseCosmetic}
          onAcknowledgeKeys={acknowledgeUnlockKeys}
          onClose={() => {
            gameAudio.playUiModal(false);
            acknowledgeUnlockKeys(unseenInfo.hypercubeKeys);
            setCubeStudioOpen(false);
          }}
        />
      )}
      </AnimatePresence>

      <AnimatePresence>
      {newsOpen && status === 'TITLE_MENU' && (
        <NewsInboxModal
          key="news-inbox-modal"
          claimedNewsIds={progression.claimedNewsIds ?? []}
          lang={lang}
          onClaimReward={handleClaimNewsReward}
          onEquipChristmasPack={handleEquipChristmasPack}
          onEquipOgMatrixPack={handleEquipOgMatrixPack}
          onClose={() => {
            gameAudio.playUiModal(false);
            setNewsOpen(false);
          }}
        />
      )}
      </AnimatePresence>

      <AnimatePresence>
      {roadmapOpen && (status === 'TITLE_MENU' || status === 'GAME_OVER' || status === 'PAUSED') && (
        <LevelRoadmapModal
          key="level-roadmap-modal"
          missionStore={missionStore}
          meritStore={merits}
          weaponTree={weaponTree}
          unseenKeys={unseenInfo.unseenKeys}
          onClaimMissionTiers={handleClaimMissionTiers}
          claimedShardMilestones={v4Store.claimedShardMilestones}
          onClaimShardMilestone={handleClaimShardMilestone}
          prismShards={v4Store.prismShards}
          onOpenV4Hub={(tab) => openV4Hub(tab)}
          onOpenConstellation={() => openConstellation('TITLE_MENU')}
          onClose={() => {
            gameAudio.playUiModal(false);
            setRoadmapOpen(false);
          }}
        />
      )}
      </AnimatePresence>

      <AnimatePresence>
      {status === 'CONSTELLATION' && (
        <MeritConstellationModal
          key="merit-constellation-modal"
          store={merits}
          weaponTree={weaponTree}
          accountLevel={effectiveCompatLevel}
          missionTier={effectiveMissionTier}
          unseenKeys={unseenInfo.unseenKeys}
          onAcknowledgeKeys={acknowledgeUnlockKeys}
          rendererRef={rendererRef}
          avatarRef={sanctuaryAvatarRef}
          shrineRef={sanctuaryShrineRef}
          onChangeStore={(next) => setMerits(saveMeritStore(next))}
          onChangeWeaponTree={handleChangeWeaponTree}
          onActiveSkillChange={(id) => {
            activeConstellationSkillRef.current = id;
          }}
          onActiveWeaponChange={(id) => {
            activeConstellationWeaponRef.current = id;
          }}
          onForgeOrSocketPulse={(strength) =>
            rendererRef.current?.triggerConstellationPulse(strength)
          }
          onOpenV4Hub={(tab) => openV4Hub(tab)}
          onOpenStudio={() => {
            gameAudio.playUiModal(true);
            setCubeStudioOpen(true);
          }}
          prismShards={v4Store.prismShards}
          onClose={closeConstellation}
        />
      )}
      </AnimatePresence>

      <V4HubModal
        isOpen={v4HubOpen}
        initialTab={v4HubTab}
        onClose={() => {
          gameAudio.playUiModal(false);
          setV4HubOpen(false);
        }}
        v4Store={v4Store}
        onUpdateV4Store={updateV4Store}
        completedTier={missionStore.completedTier}
        availablePolygons={merits.killBank}
        onOpenRoadmap={() => setRoadmapOpen(true)}
        onAwardPolygons={(amount) => {
          const delta = Math.floor(amount);
          if (delta > 0) {
            setMerits((prev) => addKillsToMeritBank(prev, delta));
          } else if (delta < 0) {
            setMerits((prev) =>
              saveMeritStore({
                ...prev,
                killBank: Math.max(0, prev.killBank + delta),
              })
            );
          }
        }}
        lang={lang}
      />

      <AnimatePresence>
      {codexOpen && (
        <CodexModal
          key="codex-modal"
          codex={codex}
          unseenKeys={unseenInfo.unseenKeys}
          onAcknowledgeKeys={acknowledgeUnlockKeys}
          onClaimEnemyReward={handleClaimCodexEnemyReward}
          onClose={() => {
            gameAudio.playUiModal(false);
            setCodexOpen(false);
          }}
          onSelectDimension={(word) => {
            setDimensionInput(word);
            if (status !== 'TITLE_MENU' && status !== 'CONSTELLATION') {
              startRun(word, selectedWeapon, regimeOverride);
            }
          }}
        />
      )}
      </AnimatePresence>

      <AnimatePresence>
      {settingsOpen && (
        <SettingsModal
          key="settings-modal"
          isOpen={settingsOpen}
          screenShakeEnabled={screenShakeEnabled}
          onToggleScreenShake={(val) => {
            setScreenShakeEnabled(val);
            if (typeof window !== 'undefined') {
              localStorage.setItem('magic_geometry_screenshake', String(val));
            }
            if (rendererRef.current) {
              rendererRef.current.screenShakeEnabled = val;
            }
          }}
          seasonalDecorEnabled={seasonalDecorEnabled}
          onToggleSeasonalDecor={(val) => {
            setSeasonalDecorEnabled(val);
            if (typeof window !== 'undefined') {
              localStorage.setItem('magic_geometry_seasonal_decor', String(val));
            }
            if (rendererRef.current) {
              rendererRef.current.setSeasonalDecorEnabled(val);
            }
          }}
          graphicsQuality={graphicsQuality}
          qualityChoice={qualityChoice}
          onChangeGraphicsQuality={handleChangeGraphicsQuality}
          onChangeQualityChoice={handleChangeQualityChoice}
          onRecalibrateAutoQuality={handleRecalibrateAutoQuality}
          recalibratingQuality={recalibratingQuality}
          resolutionScale={resolutionScale}
          onChangeResolutionScale={(val) => {
            setResolutionScale(val);
            if (typeof window !== 'undefined') {
              localStorage.setItem('magic_geometry_res_scale', String(val));
            }
            if (rendererRef.current) {
              rendererRef.current.setResolutionScale(val);
            }
          }}
          cameraMode={cameraMode}
          onChangeCameraMode={handleChangeCameraMode}
          combatClarity={combatClarity}
          onChangeCombatClarity={(mode) => {
            setCombatClarity(mode);
            if (typeof window !== 'undefined') {
              localStorage.setItem('mg_combat_clarity', mode);
            }
            rendererRef.current?.setCombatClarity(mode);
          }}
          onReplayIntro={
            status !== 'INTRO_CURTAIN' && status !== 'INTRO_CINEMATIC'
              ? () => startIntroCinematic('settings_replay')
              : undefined
          }
          onResetAccount={handleResetAccount}
          defaultCreditsOpen={settingsOpenCredits}
          cloudUser={effectiveCloudUser}
          authBusy={authBusy}
          authError={authError}
          onSignInGoogle={() => void handleSignInGoogle()}
          onSignOutGoogle={() => void handleSignOutGoogle()}
          onSyncCloudNow={() => void handleSyncCloudNow()}
          onOpenLeaderboard={() => {
            openLeaderboardSafe('global', { closeSettings: true });
          }}
          onOpenDebug={() => {
            engineRef.current?.clearKeys();
            engineRef.current?.endPointer();
            enterDebugSandbox();
            setSettingsOpen(false);
            setSettingsOpenCredits(false);
            setDebugPanelOpen(true);
          }}
          onClose={() => {
            gameAudio.playUiModal(false);
            setSettingsOpen(false);
            setSettingsOpenCredits(false);
          }}
        />
      )}
      </AnimatePresence>

      {leaderboardMounted && (
        <LeaderboardModal
          isOpen={leaderboardOpen}
          onClose={() => {
            gameAudio.playUiModal(false);
            setAutoRejoinRoomCode(null);
            setLeaderboardOpen(false);
          }}
          initialTab={leaderboardInitialTab}
          cloudUser={effectiveCloudUser}
          authBusy={authBusy}
          authError={authError}
          onSignInGoogle={() => void handleSignInGoogle()}
          onOpenSettings={() => {
            setSettingsOpenCredits(false);
            setSettingsOpen(true);
          }}
          selectedArenaId={progression.selectedArena}
          accountLevel={effectiveCompatLevel}
          dimensionWord={dimensionInput}
          selectedTesseractColorId={progression.selectedTesseractColor}
          selectedEnergyColorId={progression.selectedEnergyColor}
          selectedMapStyleId={progression.selectedMapStyle ?? 'default'}
          autoRejoinRoomCode={autoRejoinRoomCode}
          lastCoopSeed={lastCoopSeed}
          onAutoRejoinHandled={() => setAutoRejoinRoomCode(null)}
          onAfkKick={(reason) => showTimedToast(reason, 4800)}
          onEnterCoopLobby={(sess) => {
            setLeaderboardOpen(false);
            enterCoopLobby(sess);
          }}
          onLaunchCoopRun={(coopConfig, arenaId, word) => {
            startRun(word, selectedWeapon, regimeOverride, {
              coop: coopConfig,
              arenaId,
              word,
            });
          }}
        />
      )}

      {status === 'COOP_LOBBY' && coopLobbySession && (
        <CoopLobbyOverlay
          session={coopLobbySession}
          remoteMembers={coopLobbyRemotes.map((rp) => ({
            slot: rp.slot,
            pseudo: rp.pseudo,
            accountLevel: rp.accountLevel ?? rp.level ?? 1,
            isHost: Boolean(rp.isHost || rp.slot === 1),
            isReady: Boolean(rp.lobbyReady),
            connected: rp.connected,
            colorId: rp.tesseractColorId,
            materialId: rp.tesseractMaterialId ?? 'matte_clay',
            energyColorId: rp.energyColorId,
            enchantEnabled: rp.enchantEnabled,
            enchantColorId: rp.enchantColorId,
            renderX: rp.renderX,
            renderZ: rp.renderZ,
            renderHeading: rp.renderHeading,
          }))}
          projectedLabels={coopLobbyProjectedLabels}
          twStatus={coopLobbyTwStatus}
          isLocalReady={coopLobbyReady}
          isHost={Boolean(effectiveCloudUser && coopLobbySession.room.hostUid === effectiveCloudUser.uid)}
          accountLevel={effectiveCompatLevel}
          localPseudo={effectiveCloudUser?.displayName || `Voyageur-${coopLobbySession.mySlot}`}
          localColorId={progression.selectedTesseractColor}
          localEnergyColorId={progression.selectedEnergyColor}
          activeEmotes={coopLobbyActiveEmotes}
          onToggleReady={handleToggleCoopLobbyReady}
          onLeaveRoom={handleLeaveCoopLobby}
          onUpdateArena={handleHostUpdateArena}
          onRandomizeSeed={handleHostRandomizeSeed}
          onLaunchMatch={handleHostLaunchMatch}
          onTriggerEmote={handleTriggerLobbyEmote}
          launchCountdown={coopLaunchCountdown}
          onTouchSteer={(dx, dy, active) => {
            coopLobbyJoystickRef.current = { dx, dy, active };
          }}
        />
      )}

      {debugPanelMounted && (
        <DebugPanelModal
            open={debugPanelOpen}
            onClose={() => setDebugPanelOpen(false)}
            inRun={Boolean(engineRef.current) && (status === 'PLAYING' || status === 'PAUSED' || status === 'LEVEL_UP')}
            currentSpeed={gameSpeed}
            godMode={godMode}
            initialArenaId={activeConfig?.arenaId ?? progression.selectedArena}
            initialWeaponId={selectedWeapon}
            getRenderStats={getDebugRenderStats}
            onChangeGameSpeed={(spd) => {
              enterDebugSandbox();
              gameSpeedRef.current = spd;
              setGameSpeed(spd);
              showTimedToast(`Vitesse de jeu · ×${spd}`, 1600);
            }}
            onToggleGodMode={() => {
              enterDebugSandbox();
              const next = !godModeRef.current;
              godModeRef.current = next;
              setGodMode(next);
              if (engineRef.current) engineRef.current.godMode = next;
              showTimedToast(`God Mode · ${next ? 'Activé' : 'Désactivé'}`, 1600);
            }}
            onLaunchCustomRun={handleLaunchCustomDebugRun}
            onGrantAccountMax={() => {
              enterDebugSandbox();
              const allMissions = grantAllMissionTiers(missionStoreRef.current);
              missionStoreRef.current = allMissions;
              setMissionStore(allMissions);
              setProgression((prev) => grantLevel100Progression(prev));
              showTimedToast('20 Paliers de mission & tous les cosmétiques débloqués (Debug)', 2400);
            }}
            onGrantMaxMerits={() => {
              enterDebugSandbox();
              setMerits((prev) => {
                const totals = getTotalMeritCounts(prev);
                const socketedNormal = totals.normal - prev.reserve.normal;
                const socketedPowerful = totals.powerful - prev.reserve.powerful;
                const socketedUltimate = totals.ultimate - prev.reserve.ultimate;
                return saveMeritStore({
                  ...prev,
                  shrineDestroyed: true,
                  reserve: {
                    normal: Math.max(0, MERIT_MAX_CAPS.normal - socketedNormal),
                    powerful: Math.max(0, MERIT_MAX_CAPS.powerful - socketedPowerful),
                    ultimate: Math.max(0, MERIT_MAX_CAPS.ultimate - socketedUltimate),
                  },
                });
              });
              const sh = sanctuaryShrineRef.current;
              sh.destroyed = false;
              sh.forgingTimer = 0;
              sh.ejectQueue.length = 0;
              sh.shatterTimer = 0;
              sh.shatterDuration = 3.6;
              sh.pendingShatter = true;
              if (statusRef.current !== 'CONSTELLATION') {
                setDebugPanelOpen(false);
                openConstellation(
                  statusRef.current === 'GAME_OVER' ? 'GAME_OVER' : 'TITLE_MENU'
                );
              } else {
                setDebugPanelOpen(false);
              }
              showTimedToast(
                `Max Mérites (${MERIT_MAX_CAPS.normal} / ${MERIT_MAX_CAPS.powerful} / ${MERIT_MAX_CAPS.ultimate}) · Sanctuaire détruit !`,
                2800
              );
            }}
        onUnlockAllCodex={() => {
          enterDebugSandbox();
          const allEnemies = Object.keys(ENEMY_CATALOG) as EnemyKind[];
          const allSynergies = evaluateSynergies({}, {}).map((s) => s.id);
          setCodex((prev) =>
            mergeCodexDiscovery(prev, allEnemies, [...WEAPON_ORDER], allSynergies, 'INFINITY')
          );
          showTimedToast('Codex complet débloqué (Debug)', 2200);
        }}
        onQueueCards={handleQueueDebugCards}
        onGrantWeapon={(id, toMax) => {
          enterDebugSandbox();
          const eng = engineRef.current;
          if (!eng) return;
          eng.debugGrantWeapon(id, toMax);
          setHud(eng.getHudSnapshot());
          if (eng.pendingEvolution) {
            const nextEvo: PendingEvolution = { ...eng.pendingEvolution };
            pendingEvolutionRef.current = nextEvo;
            setPendingEvolution(nextEvo);
            setDebugPanelOpen(false);
            setStatusSynced('LEVEL_UP');
          } else {
            showTimedToast(`Give · ${WEAPON_DEFS[id].shortName}${toMax ? ' MAX' : ' +1'}`, 1600);
          }
        }}
        onGrantPassive={(id) => {
          enterDebugSandbox();
          const eng = engineRef.current;
          if (!eng) return;
          eng.debugGrantPassive(id);
          setHud(eng.getHudSnapshot());
          showTimedToast(`Give · ${PASSIVE_DEFS[id].shortName} +1`, 1600);
        }}
        onFullHeal={() => {
          enterDebugSandbox();
          const eng = engineRef.current;
          if (!eng) return;
          eng.debugFullHeal();
          setHud(eng.getHudSnapshot());
          showTimedToast('Soin complet · 100% PV', 1500);
        }}
        onAdvanceMinutes={(deltaMin) => {
          enterDebugSandbox();
          const eng = engineRef.current;
          if (!eng) return;
          const nextMin = eng.elapsedSec / 60 + deltaMin;
          eng.jumpToMinute(nextMin);
          setHud(eng.getHudSnapshot());
          showTimedToast(`Temps avancé à ${Math.round(nextMin)} min`, 1800);
        }}
        onSpawnBoss={() => {
          enterDebugSandbox();
          const eng = engineRef.current;
          if (!eng) return;
          eng.debugSpawnBoss();
          setHud(eng.getHudSnapshot());
          setDebugPanelOpen(false);
        }}
        onTriggerSpecialWave={() => {
          enterDebugSandbox();
          const eng = engineRef.current;
          if (!eng) return;
          eng.debugTriggerSpecialWave();
          setHud(eng.getHudSnapshot());
          setDebugPanelOpen(false);
        }}
            onClearEnemies={() => {
              enterDebugSandbox();
              const eng = engineRef.current;
              if (!eng) return;
              eng.debugClearEnemies();
              setHud(eng.getHudSnapshot());
            }}
          />
      )}
      <PolygonSpendVfx />
    </div>
  );
}
