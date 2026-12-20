import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MISSION_CATEGORY_LABELS,
  MISSION_TIERS,
  claimKillTiers,
  claimMissionTiers,
  evaluateObjective,
  getClaimableKillTiers,
  getClaimableMissionTiers,
  getTierUnlocks,
  type EvaluatedMissionObjective,
} from '../game/missions';
import {
  CONSTELLATION_UNLOCK_LEVELS,
  ENERGY_COLORS,
  ENCHANTMENT_COLORS,
  KILL_PROGRESSION_TIERS,
  MAX_KILL_TIER,
  MAX_MISSION_TIER,
  SPAWN_ARENAS,
  STARTER_UNLOCK_LEVELS,
  TESSERACT_COLORS,
  TESSERACT_MATERIALS,
  computeKillTierBonuses,
  getKillTierForTotalKills,
  getKillTierProgress,
  getUnlockKey,
} from '../game/progression';
import { MAP_STYLES } from '../game/mapStyles';
import type {
  MeritSkillId,
  MeritStore,
  MissionProgressStore,
  SpawnArenaId,
  WeaponId,
  WeaponTreeStore,
} from '../game/types';
import { useTranslation } from '../game/i18n';
import { gameAudio } from '../game/sound';
import { ArenaPreviewGlyph } from './ArenaSelectorModal';
import { MeritOrbVisual } from './AstralIcons';
import { MissionCategoryGlyph, MissionGlyph, MissionObjectiveIcon } from './MissionGlyphs';
import { UiIcon, WeaponIcon } from './MonolithIcons';
import { LOCKED_HATCH_STYLE, PolygonBadge } from './PolygonUi';
import { NotifyBadge, ScrollArea } from './ScrollArea';

interface LevelRoadmapModalProps {
  missionStore: MissionProgressStore;
  meritStore: MeritStore;
  weaponTree: WeaponTreeStore;
  unseenKeys: Set<string>;
  onClaimMissionTiers: (tiers: number[]) => void;
  onClaimKillTiers?: (tiers: number[]) => void;
  initialTab?: 'missions' | 'kills';
  onOpenConstellation?: () => void;
  onClose: () => void;
}

type TrackFilter = 'all' | 'claimable' | 'core' | 'skins';

interface RewardChipInfo {
  unlockKey: string;
  kind: 'arena' | 'starter' | 'constellation' | 'style' | 'color' | 'material' | 'energy' | 'enchant';
  id: string;
  title: string;
  accentCss?: string;
  swatchGradient?: string;
}

const STARTER_DISPLAY_NAMES: Record<WeaponId, { fr: string; en: string }> = {
  lance: { fr: 'Lance Vecteur', en: 'Vector Lance' },
  cube_volley: { fr: 'Salve Cubique', en: 'Cubic Volley' },
  laser: { fr: 'Rayon Collimaté', en: 'Collimated Ray' },
  orbit: { fr: 'Satellites en Orbite', en: 'Orbiting Satellites' },
  familiar: { fr: 'Drone Sentinelle', en: 'Sentinel Drone' },
  disc: { fr: 'Disque Scie Ricochet', en: 'Ricochet Saw Disc' },
  arc: { fr: 'Arc Voltaïque', en: 'Voltaic Arc' },
  quake: { fr: 'Onde de Choc', en: 'Shockwave' },
  mortar: { fr: 'Chute de Monolithe', en: 'Monolith Drop' },
  pylon: { fr: 'Pylône Tesla', en: 'Tesla Pylon' },
  scythe: { fr: 'Égide Réactive', en: 'Reactive Aegis' },
  vortex: { fr: 'Singularité', en: 'Singularity' },
  whip: { fr: 'Fouet de Fracture', en: 'Fracture Whip' },
  trail: { fr: 'Sillage de Voronoï', en: 'Voronoi Wake' },
  star_boomerang: { fr: 'Shuriken Étoilé', en: 'Stellated Shuriken' },
  tesseract_mines: { fr: 'Mines Hypercube', en: 'Hypercube Mines' },
  pendulum: { fr: 'Pendule de Foucault', en: 'Foucault Pendulum' },
  diapason: { fr: 'Diapason Fractal', en: 'Fractal Diapason' },
  guillotine: { fr: 'Guillotine Orthogonale', en: 'Orthogonal Guillotine' },
  minkowski: { fr: 'Miroir de Minkowski', en: 'Minkowski Mirror' },
  prism_array: { fr: 'Prisme de Réfraction', en: 'Refraction Prism' },
  hyperfold: { fr: 'Focus 4D', en: 'Spatial Fold' },
  solar_beam: { fr: 'Concentration Solaire', en: 'Solar Concentration' },
  kaleideod: { fr: 'KaleideoD', en: 'KaleideoD' },
  barrier_3d: { fr: 'Barrière 3D', en: '3D Barrier' },
};

const CONSTELLATION_DISPLAY_NAMES: Record<MeritSkillId, string> = {
  vitality: 'Châssis Intégral',
  might: 'Vecteur de Rupture',
  haste: 'Métronome 4D',
  velocity: 'Élan Géodésique',
  amplitude: 'Horizon Étendu',
  compression: 'Noyau Compact',
  siphon: 'Puits d’Attraction',
  pact_swarm: 'Loi de Prolifération',
  pact_ascension: 'Décret des Anomalies',
  pact_void: 'Serment du Monolithe',
};

function getRankTitle(completedTier: number, isFr: boolean): string {
  if (completedTier >= 20) return isFr ? 'Archonte du Monolithe' : 'Monolith Archon';
  if (completedTier >= 16) return isFr ? 'Seigneur Non-Euclidien' : 'Non-Euclidean Lord';
  if (completedTier >= 12) return isFr ? 'Maître des Variétés' : 'Manifold Master';
  if (completedTier >= 8) return isFr ? 'Adepte du Tesseract' : 'Tesseract Adept';
  if (completedTier >= 4) return isFr ? 'Arpenteur Hypercube' : 'Hypercube Strider';
  if (completedTier >= 1) return isFr ? 'Géomètre Astral' : 'Astral Geometer';
  return isFr ? 'Initié Euclidien' : 'Euclidean Initiate';
}

function buildTierRewardChips(tier: number, isFr: boolean): RewardChipInfo[] {
  const u = getTierUnlocks(tier);
  const out: RewardChipInfo[] = [];

  for (const arenaId of u.arenas) {
    const def = SPAWN_ARENAS.find((a) => a.id === arenaId);
    if (def) {
      out.push({
        unlockKey: getUnlockKey('arena', def.id),
        kind: 'arena',
        id: def.id,
        title: isFr ? `Arène : ${def.name}` : `Arena: ${def.name}`,
        accentCss: def.accentCss,
      });
    }
  }
  for (const w of u.starters) {
    out.push({
      unlockKey: getUnlockKey('starter', w),
      kind: 'starter',
      id: w,
      title: isFr ? STARTER_DISPLAY_NAMES[w].fr : STARTER_DISPLAY_NAMES[w].en,
    });
  }
  for (const skill of u.constellations) {
    out.push({
      unlockKey: getUnlockKey('constellation', skill),
      kind: 'constellation',
      id: skill,
      title: CONSTELLATION_DISPLAY_NAMES[skill],
      accentCss: skill.startsWith('pact_') ? '#7C3AED' : '#0284C7',
    });
  }
  for (const styleId of u.mapStyles) {
    const def = MAP_STYLES.find((s) => s.id === styleId);
    if (def) {
      out.push({
        unlockKey: `style:${def.id}`,
        kind: 'style',
        id: def.id,
        title: isFr ? def.nameFr : def.nameEn,
        swatchGradient: def.previewGradient,
      });
    }
  }
  for (const colId of u.colors) {
    const def = TESSERACT_COLORS.find((c) => c.id === colId);
    if (def) {
      out.push({
        unlockKey: getUnlockKey('color', def.id),
        kind: 'color',
        id: def.id,
        title: def.name,
        accentCss: def.css,
      });
    }
  }
  for (const matId of u.materials) {
    const def = TESSERACT_MATERIALS.find((m) => m.id === matId);
    if (def) {
      out.push({
        unlockKey: getUnlockKey('material', def.id),
        kind: 'material',
        id: def.id,
        title: def.name,
        swatchGradient: def.swatchGradient,
      });
    }
  }
  for (const enId of u.energies) {
    const def = ENERGY_COLORS.find((e) => e.id === enId);
    if (def) {
      out.push({
        unlockKey: getUnlockKey('energy', def.id),
        kind: 'energy',
        id: def.id,
        title: def.name,
        accentCss: def.css,
      });
    }
  }
  for (const enchId of u.enchants) {
    const def = ENCHANTMENT_COLORS.find((e) => e.id === enchId);
    if (def) {
      out.push({
        unlockKey: getUnlockKey('enchant', def.id),
        kind: 'enchant',
        id: def.id,
        title: def.name,
        swatchGradient: def.swatchGradient,
      });
    }
  }
  return out;
}

function renderRewardGlyph(item: RewardChipInfo, unlocked: boolean) {
  switch (item.kind) {
    case 'arena':
      return (
        <ArenaPreviewGlyph
          arenaId={item.id as SpawnArenaId}
          accentCss={item.accentCss ?? '#0E0E10'}
          locked={!unlocked}
          size="xs"
        />
      );
    case 'starter':
      return (
        <span
          className={`w-6 h-6 border-[1.5px] border-[#0E0E10] flex items-center justify-center shrink-0 ${
            unlocked ? 'bg-[#18181B]' : 'bg-[#D4D4D8] opacity-65'
          }`}
        >
          <WeaponIcon id={item.id as WeaponId} size={13} tone={unlocked ? 'light' : 'dark'} />
        </span>
      );
    case 'constellation':
      return (
        <span
          className={`w-6 h-6 border-[1.5px] border-[#0E0E10] flex items-center justify-center shrink-0 ${
            unlocked ? 'bg-[#0E0E10]' : 'bg-[#D4D4D8] opacity-65'
          }`}
        >
          <MeritOrbVisual tier={item.id.startsWith('pact_') ? 'ultimate' : 'powerful'} size={13} />
        </span>
      );
    case 'style':
    case 'material':
      return (
        <span
          className={`w-6 h-6 border-[1.5px] border-[#0E0E10] shrink-0 ${
            unlocked ? '' : 'grayscale opacity-55'
          }`}
          style={{ background: item.swatchGradient }}
        />
      );
    case 'color':
      return (
        <span
          className={`w-6 h-6 border-[1.5px] border-[#0E0E10] shrink-0 ${
            unlocked ? '' : 'grayscale opacity-55'
          }`}
          style={{ backgroundColor: item.accentCss ?? '#09090B' }}
        />
      );
    case 'energy':
      return (
        <span
          className={`w-6 h-6 border-[1.5px] border-[#0E0E10] bg-[#18181B] flex items-center justify-center shrink-0 ${
            unlocked ? '' : 'opacity-55'
          }`}
        >
          <span
            className="w-3 h-3 rounded-full border border-white/90"
            style={{ backgroundColor: item.accentCss ?? '#FFFFFF' }}
          />
        </span>
      );
    case 'enchant':
      return (
        <span
          className={`w-6 h-6 border-[1.5px] border-[#0E0E10] shrink-0 ${
            unlocked ? 'enchant-swatch-glint' : 'grayscale opacity-55'
          }`}
          style={{ background: item.swatchGradient }}
        />
      );
  }
}

export function LevelRoadmapModal({
  missionStore,
  meritStore,
  weaponTree,
  unseenKeys,
  onClaimMissionTiers,
  onClaimKillTiers,
  initialTab = 'missions',
  onOpenConstellation,
  onClose,
}: LevelRoadmapModalProps) {
  const { lang } = useTranslation();
  const isFr = lang === 'fr';
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const focusTierRef = useRef<HTMLDivElement | null>(null);
  const [mainTab, setMainTab] = useState<'missions' | 'kills'>(initialTab);
  const [filter, setFilter] = useState<TrackFilter>('all');

  // Kill Progression Calculations
  const totalCareerKills = missionStore.totalCareerKills ?? 0;
  const currentKillTier = getKillTierForTotalKills(totalCareerKills);
  const killTierProgress = useMemo(() => getKillTierProgress(totalCareerKills), [totalCareerKills]);
  const claimedKillTiersSet = useMemo(
    () => new Set(missionStore.claimedKillTiers ?? []),
    [missionStore.claimedKillTiers]
  );
  const claimableKillTiersList = useMemo(
    () => getClaimableKillTiers(missionStore),
    [missionStore]
  );
  const killTierBonuses = useMemo(
    () => computeKillTierBonuses(currentKillTier),
    [currentKillTier]
  );
  const killTiersClaimablePolygons = useMemo(() => {
    let sum = 0;
    for (const t of claimableKillTiersList) {
      const def = KILL_PROGRESSION_TIERS[t - 1];
      if (def) sum += def.polygonReward;
    }
    return sum;
  }, [claimableKillTiersList]);

  const completedTier = missionStore.completedTier;
  const activeTierNum = completedTier < MAX_MISSION_TIER ? completedTier + 1 : null;
  const claimedSet = useMemo(() => new Set(missionStore.claimedTiers), [missionStore.claimedTiers]);

  const enrichedTiers = useMemo(() => {
    return MISSION_TIERS.map((def) => {
      const completed = completedTier >= def.tier;
      const isCurrentActive = activeTierNum === def.tier;
      const claimed = claimedSet.has(def.tier);
      const claimable = completed && !claimed;
      const objectives: EvaluatedMissionObjective[] = def.objectives.map((obj) =>
        evaluateObjective(obj, missionStore, meritStore, weaponTree, def.tier)
      );
      const rewards = buildTierRewardChips(def.tier, isFr);
      const hasManagementObj = def.objectives.some((o) => o.category === 'management');
      return {
        ...def,
        completed,
        isCurrentActive,
        claimed,
        claimable,
        objectives,
        rewards,
        hasManagementObj,
      };
    });
  }, [completedTier, activeTierNum, claimedSet, missionStore, meritStore, weaponTree, isFr]);

  const summary = useMemo(() => {
    const claimableTiers = getClaimableMissionTiers(missionStore);
    const { polygonsEarned: claimablePolygons } = claimMissionTiers(
      { ...missionStore, claimedTiers: missionStore.claimedTiers },
      claimableTiers
    );
    const pct = Math.round((completedTier / MAX_MISSION_TIER) * 100);
    return {
      claimableTiers,
      claimablePolygons,
      pct,
    };
  }, [missionStore, completedTier]);

  const filterCounts = useMemo(() => {
    let core = 0;
    let skins = 0;
    for (const t of enrichedTiers) {
      if (t.rewards.some((r) => r.kind === 'arena' || r.kind === 'starter' || r.kind === 'constellation')) core++;
      if (
        t.rewards.some(
          (r) =>
            r.kind === 'style' ||
            r.kind === 'color' ||
            r.kind === 'material' ||
            r.kind === 'energy' ||
            r.kind === 'enchant'
        )
      ) {
        skins++;
      }
    }
    return {
      all: enrichedTiers.length,
      claimable: summary.claimableTiers.length,
      core,
      skins,
    };
  }, [enrichedTiers, summary.claimableTiers.length]);

  const visibleTiers = useMemo(() => {
    if (filter === 'claimable') return enrichedTiers.filter((t) => t.claimable);
    if (filter === 'core') {
      return enrichedTiers.filter((t) =>
        t.rewards.some((r) => r.kind === 'arena' || r.kind === 'starter' || r.kind === 'constellation')
      );
    }
    if (filter === 'skins') {
      return enrichedTiers.filter((t) =>
        t.rewards.some(
          (r) =>
            r.kind === 'style' ||
            r.kind === 'color' ||
            r.kind === 'material' ||
            r.kind === 'energy' ||
            r.kind === 'enchant'
        )
      );
    }
    return enrichedTiers;
  }, [enrichedTiers, filter]);

  const jumpToCurrent = () => {
    gameAudio.playUiClick();
    focusTierRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // Auto-scroll straight to the active mission upon opening so players never have to hunt for it
  useEffect(() => {
    if (filter !== 'all') return;
    let rafId = 0;
    rafId = window.requestAnimationFrame(() => {
      focusTierRef.current?.scrollIntoView({ behavior: 'auto', block: 'center' });
    });
    const timer = window.setTimeout(() => {
      focusTierRef.current?.scrollIntoView({ behavior: 'auto', block: 'center' });
    }, 110);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [filter, activeTierNum]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const rankTitle = getRankTitle(completedTier, isFr);
  const activeTierDef = activeTierNum ? MISSION_TIERS[activeTierNum - 1] : MISSION_TIERS[MISSION_TIERS.length - 1];

  return (
    <motion.div
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E0E10]/70 safe-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isFr ? 'Missions & Paliers' : 'Missions & Tiers'}
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.98 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-3xl max-h-[92dvh] sm:max-h-[88dvh] flex flex-col bg-[#F7F7F5] text-[#0E0E10] border-[3px] border-[#0E0E10] chromatic-plinth overflow-hidden"
      >
        <div className="h-1.5 w-full border-b-2 border-[#0E0E10] prism-spectrum-bar shrink-0" />

        {/* Header */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#FFFFFF] border-b-[2.5px] border-[#0E0E10] space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex items-center gap-3">
              <div className="min-w-[54px] px-1.5 h-11 bg-[#0E0E10] text-[#FFFFFF] border-2 border-[#0E0E10] flex flex-col items-center justify-center shrink-0 font-mono leading-none tabular-nums">
                <span className="text-[7px] tracking-wider opacity-75">
                  {mainTab === 'kills'
                    ? isFr
                      ? 'CARRIÈRE'
                      : 'CAREER'
                    : isFr
                      ? 'MISSIONS'
                      : 'MISSIONS'}
                </span>
                <span className="text-sm sm:text-base font-black">
                  {mainTab === 'kills'
                    ? `${currentKillTier}/${MAX_KILL_TIER}`
                    : `${completedTier}/${MAX_MISSION_TIER}`}
                </span>
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-lg font-extrabold tracking-tight text-[#0E0E10] flex items-center gap-1.5 leading-tight flex-wrap">
                  {mainTab === 'kills' ? (
                    <span>💀</span>
                  ) : (
                    activeTierDef && <MissionGlyph kind={activeTierDef.icon} size={18} />
                  )}
                  <span className="leading-tight">
                    {mainTab === 'kills'
                      ? isFr
                        ? 'Rang Carrière · Éliminations'
                        : 'Career Rank · Eliminations'
                      : `${isFr ? 'Missions' : 'Missions'} · ${rankTitle}`}
                  </span>
                </h2>
                <div className="text-[10.5px] sm:text-[11px] font-mono font-bold text-[#52525B] tabular-nums leading-snug">
                  {mainTab === 'kills'
                    ? isFr
                      ? `Total Carrière : ${totalCareerKills.toLocaleString('fr-FR')} / 1 000 000 (${killTierProgress.pct.toFixed(1)}%)`
                      : `Career Total: ${totalCareerKills.toLocaleString('en-US')} / 1,000,000 (${killTierProgress.pct.toFixed(1)}%)`
                    : activeTierNum
                      ? isFr
                        ? `${completedTier}/${MAX_MISSION_TIER} validées · Active : #${activeTierNum} (${summary.pct}%)`
                        : `${completedTier}/${MAX_MISSION_TIER} cleared · Active: #${activeTierNum} (${summary.pct}%)`
                      : isFr
                        ? `Toutes les missions validées (${MAX_MISSION_TIER}/${MAX_MISSION_TIER})`
                        : `All mission tiers complete (${MAX_MISSION_TIER}/${MAX_MISSION_TIER})`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {mainTab === 'kills' ? (
                claimableKillTiersList.length > 0 && onClaimKillTiers && (
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playForge();
                      onClaimKillTiers(claimableKillTiersList);
                    }}
                    className="h-9 px-2.5 bg-[#FEF08A] hover:bg-[#FACC15] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center gap-1.5 font-mono text-[10.5px] font-black text-[#0E0E10] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="hidden sm:inline">{isFr ? 'Tout' : 'Claim'}</span>
                    <PolygonBadge
                      amount={killTiersClaimablePolygons}
                      variant="reward"
                      size="xs"
                      lang={lang}
                      className="!border-0 !shadow-none !bg-transparent !px-0"
                    />
                  </button>
                )
              ) : (
                summary.claimableTiers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiSelect();
                      onClaimMissionTiers(summary.claimableTiers);
                    }}
                    className="h-9 px-2.5 bg-[#FEF08A] hover:bg-[#FACC15] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center gap-1.5 font-mono text-[10.5px] font-black text-[#0E0E10] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="hidden sm:inline">{isFr ? 'Tout' : 'Claim'}</span>
                    <PolygonBadge
                      amount={summary.claimablePolygons}
                      variant="reward"
                      size="xs"
                      lang={lang}
                      className="!border-0 !shadow-none !bg-transparent !px-0"
                    />
                  </button>
                )
              )}
              {mainTab === 'missions' && (
                <button
                  type="button"
                  onClick={jumpToCurrent}
                  aria-label={isFr ? 'Aller à la mission active' : 'Jump to active mission'}
                  className="h-9 px-2.5 bg-[#F7F7F5] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] font-mono text-[11px] font-extrabold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <UiIcon kind="target" size={13} />
                  <span className="hidden sm:inline">
                    {activeTierNum ? `P.${activeTierNum}` : `P.${MAX_MISSION_TIER}`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={isFr ? 'Fermer' : 'Close'}
                className="w-9 h-9 bg-[#F7F7F5] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center justify-center transition-colors cursor-pointer"
              >
                <UiIcon kind="close" size={16} />
              </button>
            </div>
          </div>

          {/* Mode Switcher: 30 Paliers de Missions vs 30 Paliers d'Éliminations */}
          <div className="flex items-center gap-1.5 pt-1 border-t border-[#0E0E10]/15">
            <button
              type="button"
              onClick={() => {
                gameAudio.playUiClick();
                setMainTab('missions');
              }}
              className={`h-7 px-2.5 text-[10.5px] font-mono font-extrabold uppercase border border-[#0E0E10] flex items-center gap-1.5 cursor-pointer transition-colors ${
                mainTab === 'missions'
                  ? 'bg-[#0E0E10] text-[#FFFFFF]'
                  : 'bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#0E0E10]'
              }`}
            >
              <span>{isFr ? '30 Paliers de Missions' : '30 Mission Tiers'}</span>
              {summary.claimableTiers.length > 0 && (
                <span className="px-1 py-0.2 bg-[#FEF08A] text-[#0E0E10] font-black text-[9px]">
                  +{summary.claimableTiers.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                gameAudio.playUiClick();
                setMainTab('kills');
              }}
              className={`h-7 px-2.5 text-[10.5px] font-mono font-extrabold uppercase border border-[#0E0E10] flex items-center gap-1.5 cursor-pointer transition-colors ${
                mainTab === 'kills'
                  ? 'bg-[#0E0E10] text-[#FFFFFF]'
                  : 'bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#0E0E10]'
              }`}
            >
              <span>{isFr ? '30 Paliers d’Éliminations' : '30 Kill Tiers'}</span>
              {claimableKillTiersList.length > 0 && (
                <span className="px-1 py-0.2 bg-[#FEF08A] text-[#0E0E10] font-black text-[9px]">
                  +{claimableKillTiersList.length}
                </span>
              )}
            </button>
          </div>

          {/* Global Progress Bar */}
          <div className="w-full h-2 bg-[#E4E4E7] border border-[#0E0E10] overflow-hidden">
            <div
              className="h-full prism-spectrum-bar transition-all duration-300"
              style={{ width: `${mainTab === 'kills' ? killTierProgress.pct : summary.pct}%` }}
            />
          </div>

          {/* Sub Header Content depending on tab */}
          {mainTab === 'missions' ? (
            /* Clean Segmented Filter Bar */
            <div className="flex items-center gap-1.5 overflow-x-auto scroll-touch-x -mx-1 px-1 pb-0.5">
              {(
                [
                  { id: 'all', label: isFr ? 'Toutes' : 'All', count: filterCounts.all },
                  {
                    id: 'claimable',
                    label: isFr ? 'À réclamer' : 'Claimable',
                    count: filterCounts.claimable,
                    accent: filterCounts.claimable > 0,
                  },
                  { id: 'core', label: isFr ? 'Arènes, Armes & Mérites' : 'Arenas, Weapons & Merits', count: filterCounts.core },
                  { id: 'skins', label: isFr ? 'Skins & Styles' : 'Skins & Styles', count: filterCounts.skins },
                ] as const
              ).map((tab) => {
                const active = filter === tab.id;
                const isAccent = 'accent' in tab && tab.accent;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      gameAudio.playUiClick();
                      setFilter(tab.id);
                    }}
                    className={`relative h-8 px-2.5 text-[11px] font-mono font-extrabold border-[1.5px] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'text-[#FFFFFF] border-[#0E0E10]'
                        : isAccent
                          ? 'bg-[#FEFCE8] hover:bg-[#FEF08A] text-[#0E0E10] border-[#CA8A04]'
                          : 'bg-[#F7F7F5] hover:bg-[#ECECE8] text-[#3F3F46] border-[#0E0E10]/25'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="mission-single-filter"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 bg-[#0E0E10]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                    <span
                      className={`relative z-10 tabular-nums text-[10px] ${
                        active ? 'opacity-75' : isAccent ? 'text-[#92400E]' : 'text-[#71717A]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            /* Permanent Stat Bonuses Strip for Kills Tab */
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold text-[#18181B] bg-[#F4F4F5] p-2 border border-[#0E0E10]/25">
              <span className="font-extrabold text-[#BE123C] uppercase">{isFr ? 'Bonus Permanents Actifs :' : 'Active Permanent Stats:'}</span>
              <span className="px-1.5 py-0.5 bg-[#FFFFFF] border border-[#0E0E10]/20 text-[#0E0E10]">
                +{(killTierBonuses.damageMultBonus * 100).toFixed(0)}% {isFr ? 'Dégâts' : 'Damage'}
              </span>
              <span className="px-1.5 py-0.5 bg-[#FFFFFF] border border-[#0E0E10]/20 text-[#0E0E10]">
                +{(killTierBonuses.maxHpMultBonus * 100).toFixed(0)}% {isFr ? 'PV Max' : 'Max HP'}
              </span>
              <span className="px-1.5 py-0.5 bg-[#FFFFFF] border border-[#0E0E10]/20 text-[#0E0E10]">
                +{(killTierBonuses.speedMultBonus * 100).toFixed(1)}% {isFr ? 'Vitesse' : 'Speed'}
              </span>
              <span className="px-1.5 py-0.5 bg-[#FFFFFF] border border-[#0E0E10]/20 text-[#0E0E10]">
                +{(killTierBonuses.critChanceBonus * 100).toFixed(0)}% {isFr ? 'Crit' : 'Crit Chance'}
              </span>
              <span className="px-1.5 py-0.5 bg-[#FFFFFF] border border-[#0E0E10]/20 text-[#0E0E10]">
                +{(killTierBonuses.polygonMultBonus * 100).toFixed(0)}% {isFr ? 'Polygones ◆' : 'Polygons ◆'}
              </span>
            </div>
          )}
        </div>

        {/* List ScrollArea */}
        <ScrollArea
          scrollRef={scrollRef}
          fadeColor="#F7F7F5"
          className="flex-1"
          contentClassName="p-3.5 sm:p-6 pb-[max(2rem,env(safe-area-inset-bottom))]"
          ariaLabel={isFr ? 'Liste des paliers' : 'Tiers list'}
        >
          <AnimatePresence mode="wait">
            {mainTab === 'kills' ? (
              <div key="kills-list" className="space-y-2.5">
                {KILL_PROGRESSION_TIERS.map((tierDef) => {
                  const reached = tierDef.tier <= currentKillTier;
                  const claimed = claimedKillTiersSet.has(tierDef.tier);
                  const claimable = reached && !claimed;
                  const isCurrent = tierDef.tier === currentKillTier + 1;

                  return (
                    <div
                      key={tierDef.tier}
                      className={`border-[2px] transition-all p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        claimable
                          ? 'bg-[#FEFCE8] border-[#CA8A04] shadow-[0_2px_0_#CA8A04]'
                          : reached
                            ? 'bg-[#FFFFFF] border-[#0E0E10]/40'
                            : isCurrent
                              ? 'bg-[#F4F4F5] border-[#0E0E10] shadow-[0_2px_0_#0E0E10]'
                              : 'bg-[#F9F9F8] border-[#0E0E10]/20 opacity-75'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 border-2 flex flex-col items-center justify-center shrink-0 font-mono text-xs font-black ${
                            reached
                              ? 'bg-[#0E0E10] text-[#FFFFFF] border-[#0E0E10]'
                              : isCurrent
                                ? 'bg-[#BE123C] text-[#FFFFFF] border-[#BE123C]'
                                : 'bg-[#E4E4E7] text-[#71717A] border-[#D4D4D8]'
                          }`}
                        >
                          <span className="text-[7px] leading-tight">P.</span>
                          <span>{tierDef.tier}</span>
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-[#0E0E10]">
                              {isFr ? tierDef.titleFr : tierDef.titleEn}
                            </span>
                            <span className="text-[10px] font-mono px-1.5 py-0.2 bg-[#E0E7FF] border border-[#6366F1] text-[#3730A3] font-bold">
                              {tierDef.requiredKills.toLocaleString(isFr ? 'fr-FR' : 'en-US')} kills
                            </span>
                          </div>
                          <div className="text-[11px] font-mono font-extrabold text-[#059669]">
                            {isFr ? tierDef.bonusLabelFr : tierDef.bonusLabelEn}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                        <PolygonBadge
                          amount={tierDef.polygonReward}
                          variant="reward"
                          size="xs"
                          lang={lang}
                        />

                        {claimable ? (
                          <button
                            type="button"
                            onClick={() => {
                              gameAudio.playForge();
                              onClaimKillTiers?.([tierDef.tier]);
                            }}
                            className="h-8 px-3 bg-[#FEF08A] hover:bg-[#FACC15] text-[#0E0E10] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] font-mono text-[10.5px] font-black uppercase transition-colors cursor-pointer"
                          >
                            {isFr ? 'Réclamer' : 'Claim'}
                          </button>
                        ) : claimed ? (
                          <span className="px-2 py-1 bg-[#DCFCE7] border border-[#16A34A] text-[#14532D] font-mono text-[10px] font-black uppercase">
                            ✓ {isFr ? 'Réclamé' : 'Claimed'}
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono text-[#71717A] font-bold">
                            {isFr
                              ? `Encore ${(tierDef.requiredKills - totalCareerKills).toLocaleString('fr-FR')} kills`
                              : `${(tierDef.requiredKills - totalCareerKills).toLocaleString('en-US')} kills left`}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : visibleTiers.length === 0 ? (
              <motion.div
                key="empty"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="py-16 text-center space-y-3"
              >
                <div className="text-sm font-bold text-[#71717A]">
                  {filter === 'claimable'
                    ? isFr
                      ? 'Aucune récompense en attente.'
                      : 'No pending rewards.'
                    : isFr
                      ? 'Aucun palier dans ce filtre.'
                      : 'No missions in this filter.'}
                </div>
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="h-8 px-3 bg-[#FFFFFF] border-2 border-[#0E0E10] text-xs font-mono font-bold hover:bg-[#0E0E10] hover:text-[#FFFFFF] transition-colors cursor-pointer"
                >
                  {isFr ? 'Tout afficher' : 'Show all'}
                </button>
              </motion.div>
            ) : (
              <motion.div
                key={filter}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="space-y-3"
              >
                <div className="text-[11px] font-mono text-[#52525B] pb-1">
                  {isFr
                    ? `Le Royaume des Cubes (${STARTER_UNLOCK_LEVELS.lance ? 'Lance Vecteur' : ''}) et le style Solstice de Noël sont libres dès le départ. Accomplissez les Paliers 1 à 4 pour débloquer les arènes 2 à 5, puis poursuivez l'arsenal.`
                    : `Cubes Realms and Christmas Solstice are open from the start. Complete Tiers 1–4 to unlock Arenas 2–5 sequentially, then advance through the arsenal.`}
                </div>

                {visibleTiers.map((tier, idx) => {
                  const isLast = idx === visibleTiers.length - 1;
                  const catLabel = MISSION_CATEGORY_LABELS[tier.primaryCategory][isFr ? 'fr' : 'en'];

                  return (
                    <div
                      key={tier.tier}
                      ref={tier.isCurrentActive ? focusTierRef : undefined}
                      className="flex items-stretch gap-2 sm:gap-4"
                    >
                      {/* Spine Node */}
                      <div className="flex flex-col items-center w-9 sm:w-12 shrink-0">
                        <div
                          className={`w-9 sm:w-12 h-8 sm:h-9 border-2 flex items-center justify-center font-mono text-[11px] sm:text-xs font-black tabular-nums shrink-0 ${
                            tier.claimable
                              ? 'bg-[#FACC15] text-[#0E0E10] border-[#0E0E10] shadow-[0_2px_0_#0E0E10]'
                              : tier.completed
                                ? 'bg-[#0E0E10] text-[#FFFFFF] border-[#0E0E10]'
                                : tier.isCurrentActive
                                  ? 'bg-[#FFFBEB] text-[#B45309] border-[#D97706] ring-2 ring-[#FACC15]'
                                  : 'bg-[#E4E4E7] text-[#71717A] border-[#A1A1AA]'
                          }`}
                        >
                          P{tier.tier}
                        </div>
                        {!isLast && (
                          <div
                            className={`w-[2px] flex-1 min-h-[14px] ${
                              tier.completed
                                ? 'bg-[#0E0E10]'
                                : 'border-l-2 border-dashed border-[#A1A1AA]'
                            }`}
                          />
                        )}
                      </div>

                      {/* Tier Card */}
                      <div
                        style={!tier.completed && !tier.isCurrentActive ? LOCKED_HATCH_STYLE : undefined}
                        className={`relative flex-1 min-w-0 border-2 p-3 sm:p-4 space-y-2.5 transition-all ${
                          tier.claimable
                            ? 'bg-[#FEFCE8] border-[#0E0E10] shadow-[0_3px_0_#CA8A04]'
                            : tier.completed
                              ? 'bg-[#FFFFFF] border-[#0E0E10] shadow-[0_2px_0_#0E0E10]'
                              : tier.isCurrentActive
                                ? 'bg-[#FFFBEB] border-[#D97706] shadow-[0_3px_0_#D97706]'
                                : 'bg-[#E6E6E3] border-[#A1A1AA] border-dashed opacity-80'
                        }`}
                      >
                        {tier.claimable && (
                          <span className="absolute inset-x-0 top-0 h-1 bg-[#FACC15]" aria-hidden="true" />
                        )}

                        {/* Card Top Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="w-9 h-9 bg-[#FFFFFF] border-[1.5px] border-[#0E0E10] flex items-center justify-center shrink-0 mt-0.5">
                              <MissionGlyph kind={tier.icon} size={20} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[10.5px] font-mono font-bold text-[#52525B] flex items-center gap-1.5 flex-wrap">
                                <span>
                                  {isFr ? `Palier ${tier.tier}` : `Tier ${tier.tier}`}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <MissionCategoryGlyph category={tier.primaryCategory} size={12} />
                                  <span>{catLabel}</span>
                                </span>
                                {tier.isCurrentActive && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="px-1.5 py-0.5 bg-[#FEF3C7] text-[#B45309] border border-[#D97706] font-extrabold leading-none">
                                      {isFr ? 'En cours' : 'Active'}
                                    </span>
                                  </>
                                )}
                              </div>
                              <h3 className="text-sm font-extrabold text-[#0E0E10] leading-snug mt-0.5">
                                {isFr ? tier.titleFr : tier.titleEn}
                              </h3>
                            </div>
                          </div>

                          <div className="shrink-0">
                            {tier.claimable ? (
                              <button
                                type="button"
                                onClick={() => {
                                  gameAudio.playUiSelect();
                                  onClaimMissionTiers([tier.tier]);
                                }}
                                className="cursor-pointer active:translate-y-[1px] transition-transform"
                              >
                                <PolygonBadge
                                  amount={tier.polygonReward}
                                  variant="reward"
                                  size="sm"
                                  lang={lang}
                                />
                              </button>
                            ) : tier.claimed ? (
                              <PolygonBadge
                                amount={tier.polygonReward}
                                variant="claimed"
                                size="sm"
                                lang={lang}
                              />
                            ) : (
                              <PolygonBadge
                                amount={tier.polygonReward}
                                variant="locked"
                                prefix="+"
                                size="sm"
                                lang={lang}
                              />
                            )}
                          </div>
                        </div>

                        {/* Objectives List with Live Progress & Micro-Logos */}
                        <div className="space-y-2 pt-1.5 border-t border-[#0E0E10]/12">
                          {tier.objectives.map((obj) => (
                            <div key={obj.id} className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <MissionObjectiveIcon
                                    icon={obj.icon}
                                    options={obj.optionProgress}
                                    size={15}
                                  />
                                  <span
                                    className={`font-bold leading-snug ${
                                      obj.completed ? 'text-[#065F46]' : 'text-[#27272A]'
                                    }`}
                                  >
                                    {obj.completed ? '✓ ' : ''}
                                    {isFr ? obj.labelFr : obj.labelEn}
                                  </span>
                                </div>
                                <span className="tabular-nums font-extrabold text-[#0E0E10] shrink-0">
                                  {obj.displayCurrent} / {obj.displayTarget}
                                </span>
                              </div>

                              {obj.optionProgress && obj.optionProgress.length >= 2 && (
                                <div className="flex flex-wrap items-center gap-1.5 pl-1 text-[10px] font-mono">
                                  {obj.optionProgress.map((opt, oIdx) => (
                                    <span key={opt.id} className="inline-flex items-center gap-1.5">
                                      {oIdx > 0 && (
                                        <span className="font-black text-[#71717A]">
                                          {isFr ? 'OU' : 'OR'}
                                        </span>
                                      )}
                                      <span
                                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 border tabular-nums ${
                                          opt.completed
                                            ? 'bg-[#DCFCE7] border-[#16A34A] text-[#14532D] font-extrabold'
                                            : 'bg-[#FFFFFF] border-[#0E0E10]/30 text-[#3F3F46] font-bold'
                                        }`}
                                      >
                                        <MissionGlyph kind={opt.icon} size={12} />
                                        <span>{isFr ? opt.shortFr : opt.shortEn}</span>
                                        <span className="text-[#0E0E10] font-extrabold">
                                          {opt.displayCurrent}/{opt.displayTarget}
                                        </span>
                                        {opt.completed && <span>✓</span>}
                                      </span>
                                    </span>
                                  ))}
                                </div>
                              )}

                              <div className="w-full h-1.5 bg-[#E4E4E7] border border-[#0E0E10]/40 overflow-hidden">
                                <div
                                  className={`h-full transition-all duration-300 ${
                                    obj.completed ? 'bg-[#10B981]' : 'bg-[#D97706]'
                                  }`}
                                  style={{ width: `${obj.pct}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Management shortcut if active tier has management objective */}
                        {tier.isCurrentActive && tier.hasManagementObj && onOpenConstellation && (
                          <div className="pt-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                gameAudio.playUiSelect();
                                onClose();
                                onOpenConstellation();
                              }}
                              className="h-7 px-2.5 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border border-[#0E0E10] text-[10.5px] font-mono font-extrabold transition-colors cursor-pointer"
                            >
                              {isFr ? 'Ouvrir Améliorations 4D →' : 'Open 4D Upgrades →'}
                            </button>
                          </div>
                        )}

                        {/* Unlocks Strip */}
                        {tier.rewards.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#0E0E10]/10">
                            {tier.rewards.map((item) => {
                              const isNew = tier.completed && unseenKeys.has(item.unlockKey);
                              return (
                                <div
                                  key={item.unlockKey}
                                  className={`inline-flex items-center gap-1.5 pr-2 py-0.5 pl-0.5 border text-[11px] font-bold ${
                                    tier.completed
                                      ? 'bg-[#F7F7F5] border-[#0E0E10]/75 text-[#0E0E10]'
                                      : 'bg-[#ECECE8]/80 border-[#A1A1AA]/70 text-[#52525B]'
                                  }`}
                                >
                                  {renderRewardGlyph(item, tier.completed)}
                                  <span className="leading-snug">{item.title}</span>
                                  {isNew && <NotifyBadge tone="crimson" label="NEW" />}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </ScrollArea>
      </motion.div>
    </motion.div>
  );
}
