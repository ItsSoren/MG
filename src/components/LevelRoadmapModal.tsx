import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MISSION_CATEGORY_LABELS,
  MISSION_TIERS,
  evaluateObjective,
  getClaimableKillTiers,
  getClaimableMissionTiers,
  getMissionTierPolygonReward,
  getTierUnlocks,
  type EvaluatedMissionObjective,
} from '../game/missions';
import { getMeritSkillText } from '../game/merits';
import {
  BOSS_CAREER_KILL_BONUS,
  CONSTELLATION_UNLOCK_LEVELS,
  ELITE_GUARDIAN_CAREER_KILL_BONUS,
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
  localizeArenaName,
} from '../game/progression';
import { MAP_STYLES } from '../game/mapStyles';
import type {
  MeritStore,
  MissionProgressStore,
  SpawnArenaId,
  WeaponId,
  WeaponTreeStore,
} from '../game/types';
import { useTranslation } from '../game/i18n';
import { gameAudio } from '../game/sound';
import { ArenaPreviewGlyph } from './ArenaSelectorModal';
import { MeritOrbVisual, PolygonResourceIcon } from './AstralIcons';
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

function formatObjectiveMetric(raw: string, isFr: boolean): string {
  if (isFr) return raw;
  return raw.replace(/(\d)[\u00a0\u202f ](\d{3})(?!\d)/g, '$1,$2').replace(/(\d)[\u00a0\u202f ](\d{3})(?!\d)/g, '$1,$2');
}

function getRankTitle(completedTier: number, isFr: boolean): string {
  if (completedTier >= 30) return isFr ? 'Grand Maître de la Géométrie' : 'Grandmaster of Geometry';
  if (completedTier >= 25) return isFr ? 'Souverain du Tesseract' : 'Tesseract Sovereign';
  if (completedTier >= 20) return isFr ? 'Archonte du Monolithe' : 'Monolith Archon';
  if (completedTier >= 16) return isFr ? 'Seigneur Non-Euclidien' : 'Non-Euclidean Lord';
  if (completedTier >= 12) return isFr ? 'Maître des Variétés' : 'Manifold Master';
  if (completedTier >= 8) return isFr ? 'Adepte du Tesseract' : 'Tesseract Adept';
  if (completedTier >= 4) return isFr ? 'Arpenteur Hypercube' : 'Hypercube Strider';
  if (completedTier >= 1) return isFr ? 'Géomètre Astral' : 'Astral Geometer';
  return isFr ? 'Initié Euclidien' : 'Euclidean Initiate';
}

function getObjectiveScopeTag(obj: EvaluatedMissionObjective, isFr: boolean): string {
  if (obj.kind === 'choice_or') return isFr ? '1 choix parmi' : 'Pick 1';
  if (obj.kind === 'timed_kills_60s' || obj.kind === 'timed_boss_before_sec') {
    return isFr ? 'Chrono' : 'Timed';
  }
  if (
    obj.kind === 'single_run_kills_arena' ||
    obj.kind === 'single_run_time_arena' ||
    obj.kind === 'single_run_bosses' ||
    obj.kind === 'weapon_survive_time'
  ) {
    return isFr ? '1 partie' : '1 run';
  }
  if (obj.kind === 'management_upgrades' || obj.kind === 'management_merits_equipped') {
    return isFr ? 'Progression' : 'Build';
  }
  return isFr ? 'Cumulé' : 'Cumulative';
}

function buildTierRewardChips(tier: number, isFr: boolean): RewardChipInfo[] {
  const lang = isFr ? 'fr' : 'en';
  const u = getTierUnlocks(tier);
  const out: RewardChipInfo[] = [];

  for (const arenaId of u.arenas) {
    const def = SPAWN_ARENAS.find((a) => a.id === arenaId);
    if (def) {
      const arenaName = localizeArenaName(def.id, lang);
      out.push({
        unlockKey: getUnlockKey('arena', def.id),
        kind: 'arena',
        id: def.id,
        title: isFr ? `Arène : ${arenaName}` : `Arena: ${arenaName}`,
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
      title: getMeritSkillText(skill, lang).name,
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
  onOpenConstellation,
  onClose,
}: LevelRoadmapModalProps) {
  const { lang } = useTranslation();
  const isFr = lang === 'fr';
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const focusTierRef = useRef<HTMLDivElement | null>(null);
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
        evaluateObjective(obj, missionStore, meritStore, weaponTree, def.tier, isFr ? 'fr-FR' : 'en-US')
      );
      const rewards = buildTierRewardChips(def.tier, isFr);
      const hasManagementObj = def.objectives.some((o) => o.category === 'management');

      const killDef = KILL_PROGRESSION_TIERS[def.tier - 1];
      const killReached = def.tier <= currentKillTier;
      const killClaimed = claimedKillTiersSet.has(def.tier);
      const killClaimable = killReached && !killClaimed;

      return {
        ...def,
        completed,
        isCurrentActive,
        claimed,
        claimable,
        objectives,
        rewards,
        hasManagementObj,
        killDef,
        killReached,
        killClaimed,
        killClaimable,
      };
    });
  }, [
    completedTier,
    activeTierNum,
    claimedSet,
    missionStore,
    meritStore,
    weaponTree,
    isFr,
    currentKillTier,
    claimedKillTiersSet,
  ]);

  // Pure calculation — NEVER mutate/persist localStorage inside useMemo!
  const summary = useMemo(() => {
    const claimableTiers = getClaimableMissionTiers(missionStore);
    const claimablePolygons = claimableTiers.reduce(
      (sum, t) => sum + getMissionTierPolygonReward(t),
      0
    );
    const totalClaimablePolygons = claimablePolygons + killTiersClaimablePolygons;
    const totalClaimableCount = claimableTiers.length + claimableKillTiersList.length;
    const pct = Math.round((completedTier / MAX_MISSION_TIER) * 100);
    return {
      claimableTiers,
      claimablePolygons,
      totalClaimablePolygons,
      totalClaimableCount,
      pct,
    };
  }, [missionStore, completedTier, killTiersClaimablePolygons, claimableKillTiersList.length]);

  const filterCounts = useMemo(() => {
    let core = 0;
    let skins = 0;
    let claimableAny = 0;
    for (const t of enrichedTiers) {
      if (t.claimable || t.killClaimable) claimableAny++;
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
      claimable: claimableAny,
      core,
      skins,
    };
  }, [enrichedTiers]);

  const visibleTiers = useMemo(() => {
    if (filter === 'claimable') return enrichedTiers.filter((t) => t.claimable || t.killClaimable);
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
        <div className="h-1.5 w-full bg-[#0E0E10] shrink-0" />

        {/* Compact Unified Header */}
        <div className="px-3 py-3 sm:px-5 sm:py-3.5 bg-[#FFFFFF] border-b-[2.5px] border-[#0E0E10] space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-2">
              <div className="min-w-[46px] px-1 h-9 sm:h-10 bg-[#0E0E10] text-[#FFFFFF] border-2 border-[#0E0E10] flex flex-col items-center justify-center shrink-0 font-mono leading-none tabular-nums">
                <span className="text-[7px] tracking-wider opacity-75">
                  {isFr ? 'PALIER' : 'TIER'}
                </span>
                <span className="text-xs sm:text-sm font-black">
                  {completedTier}/{MAX_MISSION_TIER}
                </span>
              </div>
              <div className="min-w-0">
                <h2 className="min-h-[1.5em] text-xs sm:text-base font-extrabold tracking-tight text-[#0E0E10] flex items-center gap-1.5 leading-snug pt-0.5">
                  {activeTierDef && <MissionGlyph kind={activeTierDef.icon} size={16} />}
                  <span className="truncate py-[1px]">
                    {isFr ? `30 Paliers · ${rankTitle}` : `30 Tiers · ${rankTitle}`}
                  </span>
                </h2>
                <div className="text-[9.5px] sm:text-[10.5px] font-mono font-bold text-[#52525B] tabular-nums leading-snug truncate">
                  {isFr
                    ? `Missions ${completedTier}/${MAX_MISSION_TIER} · Kills Carrière ${totalCareerKills.toLocaleString('fr-FR')} (Palier ${currentKillTier}/${MAX_KILL_TIER})`
                    : `Missions ${completedTier}/${MAX_MISSION_TIER} · Career Kills ${totalCareerKills.toLocaleString('en-US')} (Tier ${currentKillTier}/${MAX_KILL_TIER})`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {summary.totalClaimableCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playTierAdvance();
                    if (summary.claimableTiers.length > 0) {
                      onClaimMissionTiers(summary.claimableTiers);
                    }
                    if (claimableKillTiersList.length > 0 && onClaimKillTiers) {
                      onClaimKillTiers(claimableKillTiersList);
                    }
                  }}
                  className="h-8 sm:h-9 px-2 sm:px-2.5 bg-[#FEF08A] hover:bg-[#FACC15] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center gap-1 font-mono text-[10px] sm:text-[11px] font-black text-[#0E0E10] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="hidden xs:inline">{isFr ? 'Tout' : 'All'}</span>
                  <PolygonBadge
                    amount={summary.totalClaimablePolygons}
                    variant="reward"
                    size="xs"
                    lang={lang}
                    className="!border-0 !shadow-none !bg-transparent !px-0"
                  />
                </button>
              )}
              <button
                type="button"
                onClick={jumpToCurrent}
                aria-label={isFr ? 'Aller au palier actif' : 'Jump to active tier'}
                className="h-8 sm:h-9 px-2 bg-[#F7F7F5] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] font-mono text-[10.5px] font-extrabold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <UiIcon kind="target" size={12} />
                <span className="hidden sm:inline">
                  {activeTierNum
                    ? `${isFr ? 'P.' : 'T.'}${activeTierNum}`
                    : `${isFr ? 'P.' : 'T.'}${MAX_MISSION_TIER}`}
                </span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label={isFr ? 'Fermer' : 'Close'}
                className="w-8 h-8 sm:w-9 sm:h-9 bg-[#F7F7F5] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center justify-center transition-colors cursor-pointer"
              >
                <UiIcon kind="close" size={15} />
              </button>
            </div>
          </div>

          {/* 2-Track Clarity Meters: Missions vs All-Realm Career Kills */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
            <div className="bg-[#F7F7F5] border border-[#0E0E10]/20 px-2 py-1.5 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                <span className="font-black text-[#0E0E10] uppercase">
                  {isFr ? '1. Missions · Déblocages' : '1. Missions · Unlocks'}
                </span>
                <span className="font-extrabold text-[#B45309]">
                  {completedTier}/{MAX_MISSION_TIER} ({summary.pct}%)
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#E4E4E7] border border-[#0E0E10]/40 overflow-hidden">
                <div
                  className="h-full bg-[#D97706] transition-all duration-300"
                  style={{ width: `${summary.pct}%` }}
                />
              </div>
            </div>

            <div className="bg-[#F7F7F5] border border-[#0E0E10]/20 px-2 py-1.5 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                <span className="font-black text-[#3730A3] uppercase truncate">
                  {isFr ? '2. Kills Carrière · Toutes cités' : '2. Career Kills · All realms'}
                </span>
                <span className="font-extrabold text-[#0E0E10] shrink-0">
                  {totalCareerKills.toLocaleString(isFr ? 'fr-FR' : 'en-US')} /{' '}
                  {(killTierProgress.nextThreshold ?? 1_000_000).toLocaleString(isFr ? 'fr-FR' : 'en-US')}
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#E4E4E7] border border-[#0E0E10]/40 overflow-hidden">
                <div
                  className="h-full bg-[#4F46E5] transition-all duration-300"
                  style={{ width: `${killTierProgress.pct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Compact Permanent Bonuses + Segmented Filter Row */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 overflow-x-auto scroll-touch-x pb-0.5">
              {(
                [
                  { id: 'all', label: isFr ? 'Tous' : 'All', count: filterCounts.all },
                  {
                    id: 'claimable',
                    label: isFr ? 'À réclamer' : 'Claimable',
                    count: filterCounts.claimable,
                    accent: filterCounts.claimable > 0,
                  },
                  { id: 'core', label: isFr ? 'Arènes & Armes' : 'Arenas & Weapons', count: filterCounts.core },
                  { id: 'skins', label: isFr ? 'Styles' : 'Styles', count: filterCounts.skins },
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
                    className={`relative overflow-hidden h-7 px-2 text-[10px] font-mono font-extrabold border-[1.5px] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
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
                      className={`relative z-10 tabular-nums text-[9.5px] ${
                        active ? 'opacity-75' : isAccent ? 'text-[#92400E]' : 'text-[#71717A]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="hidden sm:flex items-center gap-1 text-[9.5px] font-mono font-bold text-[#0E0E10]">
              <span className="px-1.5 py-0.5 bg-[#F4F4F5] border border-[#0E0E10]/20">
                +{(killTierBonuses.damageMultBonus * 100).toFixed(0)}% {isFr ? 'Dég.' : 'Dmg'}
              </span>
              <span className="px-1.5 py-0.5 bg-[#F4F4F5] border border-[#0E0E10]/20">
                +{(killTierBonuses.maxHpMultBonus * 100).toFixed(0)}% {isFr ? 'PV' : 'HP'}
              </span>
              <span className="px-1.5 py-0.5 bg-[#F4F4F5] border border-[#0E0E10]/20">
                +{(killTierBonuses.critChanceBonus * 100).toFixed(0)}% Crit
              </span>
              <span className="px-1.5 py-0.5 bg-[#F4F4F5] border border-[#0E0E10]/20 inline-flex items-center gap-1">
                <span>+{(killTierBonuses.polygonMultBonus * 100).toFixed(0)}%</span>
                <PolygonResourceIcon size={10} animate={false} />
              </span>
            </div>
          </div>
        </div>

        {/* Unified 30-Tier List ScrollArea */}
        <ScrollArea
          scrollRef={scrollRef}
          fadeColor="#F7F7F5"
          className="flex-1"
          contentClassName="p-2 sm:p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          ariaLabel={isFr ? 'Liste unifiée des 30 paliers' : 'Unified 30 tiers list'}
        >
          <AnimatePresence mode="wait">
            {visibleTiers.length === 0 ? (
              <motion.div
                key="empty"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="py-12 text-center space-y-2.5"
              >
                <div className="text-xs sm:text-sm font-bold text-[#71717A]">
                  {filter === 'claimable'
                    ? isFr
                      ? 'Aucune récompense en attente.'
                      : 'No pending rewards.'
                    : isFr
                      ? 'Aucun palier dans ce filtre.'
                      : 'No tiers in this filter.'}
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
                className="space-y-1.5 sm:space-y-2"
              >
                <div className="sm:hidden flex flex-wrap items-center gap-1 text-[9px] font-mono font-bold text-[#0E0E10] pb-0.5">
                  <span className="px-1.5 py-0.5 bg-[#FFFFFF] border border-[#0E0E10]/20">
                    +{(killTierBonuses.damageMultBonus * 100).toFixed(0)}% {isFr ? 'Dég.' : 'Dmg'}
                  </span>
                  <span className="px-1.5 py-0.5 bg-[#FFFFFF] border border-[#0E0E10]/20">
                    +{(killTierBonuses.maxHpMultBonus * 100).toFixed(0)}% {isFr ? 'PV' : 'HP'}
                  </span>
                  <span className="px-1.5 py-0.5 bg-[#FFFFFF] border border-[#0E0E10]/20">
                    +{(killTierBonuses.speedMultBonus * 100).toFixed(1)}% {isFr ? 'Vit.' : 'Spd'}
                  </span>
                  <span className="px-1.5 py-0.5 bg-[#FFFFFF] border border-[#0E0E10]/20">
                    +{(killTierBonuses.critChanceBonus * 100).toFixed(0)}% Crit
                  </span>
                  <span className="px-1.5 py-0.5 bg-[#FFFFFF] border border-[#0E0E10]/20 inline-flex items-center gap-1">
                    <span>+{(killTierBonuses.polygonMultBonus * 100).toFixed(0)}%</span>
                    <PolygonResourceIcon size={9} animate={false} />
                  </span>
                </div>

                {/* Clear All-Realm Career Kills Breakdown Banner (zero pills, typographic separators) */}
                <div className="bg-[#FFFFFF] border-[1.5px] border-[#0E0E10]/25 px-2.5 py-1.5 text-[10px] font-mono text-[#3F3F46] space-y-0.5">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <span className="font-bold text-[#0E0E10]">
                      {isFr
                        ? `Kills Carrière (5k → 1M) = somme des 6 cités (bonus : Boss +${BOSS_CAREER_KILL_BONUS}, Gardiens +${ELITE_GUARDIAN_CAREER_KILL_BONUS})`
                        : `Career Kills (5k → 1M) = sum of 6 realms (bonus: Bosses +${BOSS_CAREER_KILL_BONUS}, Guardians +${ELITE_GUARDIAN_CAREER_KILL_BONUS})`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9.5px] text-[#52525B] tabular-nums">
                    <span className="font-bold text-[#3F3F46]">{isFr ? '6 cités :' : '6 realms:'}</span>
                    <span>Cubes {(missionStore.cumulativeArenaKills.base ?? 0).toLocaleString(isFr ? 'fr-FR' : 'en-US')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{isFr ? 'Tétraèdres' : 'Tetrahedra'} {(missionStore.cumulativeArenaKills.fog_desert ?? 0).toLocaleString(isFr ? 'fr-FR' : 'en-US')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{isFr ? 'Tores' : 'Toruses'} {(missionStore.cumulativeArenaKills.abyss ?? 0).toLocaleString(isFr ? 'fr-FR' : 'en-US')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{isFr ? 'Octaèdres' : 'Octahedra'} {(missionStore.cumulativeArenaKills.colossal_island ?? 0).toLocaleString(isFr ? 'fr-FR' : 'en-US')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{isFr ? 'Pylônes' : 'Pylons'} {(missionStore.cumulativeArenaKills.columns_zone ?? 0).toLocaleString(isFr ? 'fr-FR' : 'en-US')}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {isFr ? 'Gardiens' : 'Guardians'} {(missionStore.cumulativeArenaKills.hourglass_sanctum ?? 0).toLocaleString(isFr ? 'fr-FR' : 'en-US')}
                    </span>
                    <span aria-hidden="true">|</span>
                    <span className="text-[#BE123C] font-bold">
                      Boss {(missionStore.cumulativeBossesTotal ?? 0).toLocaleString(isFr ? 'fr-FR' : 'en-US')}
                    </span>
                  </div>
                </div>

                {visibleTiers.map((tier, idx) => {
                  const isLast = idx === visibleTiers.length - 1;
                  const catLabel = MISSION_CATEGORY_LABELS[tier.primaryCategory][isFr ? 'fr' : 'en'];
                  const hasAnyClaimable = tier.claimable || tier.killClaimable;

                  return (
                    <div
                      key={tier.tier}
                      ref={tier.isCurrentActive ? focusTierRef : undefined}
                      className="flex items-stretch gap-1.5 sm:gap-2.5"
                    >
                      {/* Compact Spine Node */}
                      <div className="flex flex-col items-center w-8 sm:w-10 shrink-0">
                        <div
                          className={`w-8 sm:w-10 h-7 sm:h-8 border-2 flex items-center justify-center font-mono text-[10.5px] sm:text-xs font-black tabular-nums shrink-0 ${
                            hasAnyClaimable
                              ? 'bg-[#FACC15] text-[#0E0E10] border-[#0E0E10] shadow-[0_2px_0_#0E0E10]'
                              : tier.completed
                                ? 'bg-[#0E0E10] text-[#FFFFFF] border-[#0E0E10]'
                                : tier.isCurrentActive
                                  ? 'bg-[#FFFBEB] text-[#B45309] border-[#D97706] ring-2 ring-[#FACC15]'
                                  : 'bg-[#E4E4E7] text-[#71717A] border-[#A1A1AA]'
                          }`}
                        >
                          {isFr ? 'P' : 'T'}{tier.tier}
                        </div>
                        {!isLast && (
                          <div
                            className={`w-[2px] flex-1 min-h-[8px] ${
                              tier.completed
                                ? 'bg-[#0E0E10]'
                                : 'border-l-2 border-dashed border-[#A1A1AA]'
                            }`}
                          />
                        )}
                      </div>

                      {/* Compact Unified Tier Card */}
                      <div
                        style={!tier.completed && !tier.isCurrentActive && !tier.killReached ? LOCKED_HATCH_STYLE : undefined}
                        className={`relative flex-1 min-w-0 border-2 p-2 sm:p-2.5 space-y-1.5 transition-all ${
                          hasAnyClaimable
                            ? 'bg-[#FEFCE8] border-[#0E0E10] shadow-[0_2px_0_#CA8A04]'
                            : tier.completed
                              ? 'bg-[#FFFFFF] border-[#0E0E10] shadow-[0_1px_0_#0E0E10]'
                              : tier.isCurrentActive
                                ? 'bg-[#FFFBEB] border-[#D97706] shadow-[0_2px_0_#D97706]'
                                : 'bg-[#E6E6E3] border-[#A1A1AA] border-dashed opacity-85'
                        }`}
                      >
                        {hasAnyClaimable && (
                          <span className="absolute inset-x-0 top-0 h-0.5 bg-[#FACC15]" aria-hidden="true" />
                        )}

                        {/* Row Header: Title + Larger Mission Reward */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 sm:w-8 sm:h-8 bg-[#FFFFFF] border-[1.5px] border-[#0E0E10] flex items-center justify-center shrink-0">
                              <MissionGlyph kind={tier.icon} size={18} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[9.5px] font-mono font-bold text-[#52525B] flex items-center gap-1 flex-wrap leading-none">
                                <span>{isFr ? `Palier ${tier.tier}` : `Tier ${tier.tier}`}</span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-0.5">
                                  <MissionCategoryGlyph category={tier.primaryCategory} size={10} />
                                  <span>{catLabel}</span>
                                </span>
                                {tier.isCurrentActive && (
                                  <span className="px-1 py-0.5 bg-[#FEF3C7] text-[#B45309] border border-[#D97706] font-extrabold leading-none">
                                    {isFr ? 'En cours' : 'Active'}
                                  </span>
                                )}
                              </div>
                              <h3 className="text-xs sm:text-sm font-extrabold text-[#0E0E10] leading-snug mt-0.5 py-[1px] truncate">
                                {isFr ? tier.titleFr : tier.titleEn}
                              </h3>
                            </div>
                          </div>

                          <div className="shrink-0">
                            {tier.claimable ? (
                              <button
                                type="button"
                                onClick={() => {
                                  gameAudio.playMissionComplete();
                                  onClaimMissionTiers([tier.tier]);
                                }}
                                className="cursor-pointer active:translate-y-[1px] transition-transform"
                                title={isFr ? 'Réclamer la récompense mission' : 'Claim mission reward'}
                              >
                                <PolygonBadge
                                  amount={tier.polygonReward}
                                  variant="reward"
                                  size="md"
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

                        {/* Clear Objectives List (no truncation, scope cue & per-choice progress) */}
                        <div className="space-y-1.5 pt-1 border-t border-[#0E0E10]/12">
                          <div className="text-[9px] font-mono font-extrabold uppercase tracking-wider text-[#52525B]">
                            {isFr ? 'Objectifs Mission du Palier' : 'Tier Mission Objectives'}
                          </div>
                          {tier.objectives.map((obj) => {
                            const scopeTag = getObjectiveScopeTag(obj, isFr);
                            return (
                              <div key={obj.id} className="space-y-1">
                                <div className="flex items-start justify-between gap-2 text-[10.5px] font-mono leading-snug">
                                  <div className="flex items-start gap-1.5 min-w-0">
                                    <span className="pt-0.5 shrink-0">
                                      <MissionObjectiveIcon
                                        icon={obj.icon}
                                        options={obj.optionProgress}
                                        size={13}
                                      />
                                    </span>
                                    <span
                                      className={`font-bold ${
                                        obj.completed ? 'text-[#065F46]' : 'text-[#27272A]'
                                      }`}
                                    >
                                      {obj.completed ? '✓ ' : ''}
                                      {isFr ? obj.labelFr : obj.labelEn}{' '}
                                      <span className="text-[9px] font-bold text-[#71717A] uppercase">
                                        · {scopeTag}
                                      </span>
                                    </span>
                                  </div>
                                  <span className="tabular-nums font-extrabold text-[#0E0E10] shrink-0">
                                    {formatObjectiveMetric(obj.displayCurrent, isFr)}/{formatObjectiveMetric(obj.displayTarget, isFr)}
                                  </span>
                                </div>

                                {obj.optionProgress && obj.optionProgress.length >= 2 && (
                                  <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-1 pl-4 text-[9.5px] font-mono">
                                    {obj.optionProgress.map((opt) => (
                                      <div
                                        key={opt.id}
                                        className={`px-1.5 py-0.5 border tabular-nums space-y-0.5 ${
                                          opt.completed
                                            ? 'bg-[#DCFCE7] border-[#16A34A] text-[#14532D]'
                                            : 'bg-[#FFFFFF] border-[#0E0E10]/25 text-[#3F3F46]'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-1">
                                          <span className="inline-flex items-center gap-1 min-w-0">
                                            <MissionGlyph kind={opt.icon} size={11} />
                                            <span className="font-bold truncate">
                                              {isFr ? opt.shortFr : opt.shortEn}
                                            </span>
                                          </span>
                                          <span className="text-[#0E0E10] font-extrabold shrink-0">
                                            {formatObjectiveMetric(opt.displayCurrent, isFr)}/{formatObjectiveMetric(opt.displayTarget, isFr)}
                                          </span>
                                        </div>
                                        <div className="w-full h-[3px] bg-[#E4E4E7] overflow-hidden">
                                          <div
                                            className={`h-full ${
                                              opt.completed ? 'bg-[#10B981]' : 'bg-[#D97706]'
                                            }`}
                                            style={{ width: `${opt.pct}%` }}
                                          />
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                <div className="w-full h-1 bg-[#E4E4E7] border border-[#0E0E10]/30 overflow-hidden">
                                  <div
                                    className={`h-full transition-all duration-300 ${
                                      obj.completed ? 'bg-[#10B981]' : 'bg-[#D97706]'
                                    }`}
                                    style={{ width: `${obj.pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Paired Career Kill Milestone Row (Explicit All-Realms Progress Bar) */}
                        {tier.killDef && (() => {
                          const killGoal = tier.killDef.requiredKills;
                          const killCur = Math.min(killGoal, totalCareerKills);
                          const killPct = killGoal > 0 ? Math.min(100, Math.round((killCur / killGoal) * 100)) : 0;
                          return (
                            <div
                              className={`px-2 py-1.5 border text-[10px] font-mono space-y-1 ${
                                tier.killClaimable
                                  ? 'bg-[#FEF3C7] border-[#D97706]'
                                  : tier.killReached
                                    ? 'bg-[#ECFDF5] border-[#10B981]/60'
                                    : 'bg-[#F4F4F5]/90 border-[#0E0E10]/15'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1.5 min-w-0 flex-wrap tabular-nums">
                                  <span className="font-black text-[#3730A3] uppercase text-[9px]">
                                    {isFr ? 'Carrière · Toutes cités :' : 'Career · All realms:'}
                                  </span>
                                  <span className="font-black text-[#0E0E10]">
                                    {killCur.toLocaleString(isFr ? 'fr-FR' : 'en-US')} /{' '}
                                    {killGoal.toLocaleString(isFr ? 'fr-FR' : 'en-US')} kills
                                  </span>
                                  <span aria-hidden="true" className="text-[#71717A]">·</span>
                                  <span className="text-[#059669] font-extrabold">
                                    {isFr ? tier.killDef.bonusLabelFr : tier.killDef.bonusLabelEn}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {tier.killClaimable ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        gameAudio.playTierAdvance();
                                        onClaimKillTiers?.([tier.killDef.tier]);
                                      }}
                                      className="px-2 py-0.5 bg-[#FACC15] hover:bg-[#FEF08A] border border-[#0E0E10] text-[#0E0E10] font-black uppercase text-[9.5px] flex items-center gap-1 cursor-pointer"
                                    >
                                      <span>{isFr ? 'Réclamer' : 'Claim'}</span>
                                      <span className="tabular-nums">+{tier.killDef.polygonReward.toLocaleString(isFr ? 'fr-FR' : 'en-US')}</span>
                                      <PolygonResourceIcon size={10} animate={false} />
                                    </button>
                                  ) : tier.killClaimed ? (
                                    <PolygonBadge
                                      amount={tier.killDef.polygonReward}
                                      variant="claimed"
                                      size="xs"
                                      lang={lang}
                                    />
                                  ) : (
                                    <PolygonBadge
                                      amount={tier.killDef.polygonReward}
                                      variant="locked"
                                      prefix="+"
                                      size="xs"
                                      lang={lang}
                                    />
                                  )}
                                </div>
                              </div>
                              <div className="w-full h-1 bg-[#E4E4E7] border border-[#0E0E10]/20 overflow-hidden">
                                <div
                                  className={`h-full transition-all duration-300 ${
                                    tier.killReached ? 'bg-[#10B981]' : 'bg-[#4F46E5]'
                                  }`}
                                  style={{ width: `${killPct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })()}

                        {/* Management shortcut if active tier has management objective */}
                        {tier.isCurrentActive && tier.hasManagementObj && onOpenConstellation && (
                          <div>
                            <button
                              type="button"
                              onClick={() => {
                                gameAudio.playUiSelect();
                                onClose();
                                onOpenConstellation();
                              }}
                              className="h-6 px-2 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border border-[#0E0E10] text-[10px] font-mono font-extrabold transition-colors cursor-pointer"
                            >
                              {isFr ? 'Ouvrir Améliorations 4D →' : 'Open 4D Upgrades →'}
                            </button>
                          </div>
                        )}

                        {/* Unlocks Strip */}
                        {tier.rewards.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-[#0E0E10]/10">
                            {tier.rewards.map((item) => {
                              const isNew = tier.completed && unseenKeys.has(item.unlockKey);
                              return (
                                <div
                                  key={item.unlockKey}
                                  className={`inline-flex items-center gap-1 pr-1.5 py-0.5 pl-0.5 border text-[10px] font-bold ${
                                    tier.completed
                                      ? 'bg-[#F7F7F5] border-[#0E0E10]/70 text-[#0E0E10]'
                                      : 'bg-[#ECECE8]/80 border-[#A1A1AA]/70 text-[#52525B]'
                                  }`}
                                >
                                  {renderRewardGlyph(item, tier.completed)}
                                  <span className="leading-none">{item.title}</span>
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
