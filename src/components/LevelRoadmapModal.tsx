import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MAX_ACCOUNT_LEVEL,
  computeLevelProgress,
  getRoadmapMilestones,
  getRoadmapTierPolygonReward,
  type RoadmapMilestoneItem,
} from '../game/progression';
import type { WeaponId } from '../game/types';
import { useTranslation } from '../game/i18n';
import { gameAudio } from '../game/sound';
import { MeritOrbVisual } from './AstralIcons';
import { UiIcon, WeaponIcon } from './MonolithIcons';
import { LOCKED_HATCH_STYLE, PolygonBadge } from './PolygonUi';
import { NotifyBadge, ScrollArea } from './ScrollArea';

interface LevelRoadmapModalProps {
  level: number;
  totalXp: number;
  unseenKeys: Set<string>;
  claimedRoadmapLevels: number[];
  onClaimRoadmapPolygons: (levels: number[]) => void;
  onClose: () => void;
}

type TrackFilter = 'all' | 'claimable' | 'core' | 'merits' | 'skins';

function getRankTitle(level: number, isFr: boolean): string {
  if (level >= 100) return isFr ? 'Archonte Oméga' : 'Omega Archon';
  if (level >= 80) return isFr ? 'Seigneur Non-Euclidien' : 'Non-Euclidean Lord';
  if (level >= 60) return isFr ? 'Maître des Variétés' : 'Manifold Master';
  if (level >= 40) return isFr ? 'Adepte du Tesseract' : 'Tesseract Adept';
  if (level >= 20) return isFr ? 'Arpenteur Hypercube' : 'Hypercube Strider';
  if (level >= 10) return isFr ? 'Géomètre Astral' : 'Astral Geometer';
  return isFr ? 'Initié Euclidien' : 'Euclidean Initiate';
}

function renderRewardGlyph(item: RoadmapMilestoneItem, unlocked: boolean) {
  switch (item.kind) {
    case 'starter':
      return (
        <span
          className={`w-7 h-7 border-[1.5px] border-[#0E0E10] flex items-center justify-center shrink-0 ${
            unlocked ? 'bg-[#18181B]' : 'bg-[#D4D4D8] opacity-65'
          }`}
        >
          <WeaponIcon id={item.id as WeaponId} size={15} tone={unlocked ? 'light' : 'dark'} />
        </span>
      );
    case 'arena':
      return (
        <span
          className={`w-7 h-7 border-[1.5px] border-[#0E0E10] flex items-center justify-center shrink-0 ${
            unlocked ? '' : 'grayscale opacity-55'
          }`}
          style={{ backgroundColor: item.accentCss ?? '#18181B' }}
        >
          <span className="w-3 h-3 border-[1.5px] border-white/90 rotate-45" />
        </span>
      );
    case 'color':
      return (
        <span
          className={`w-7 h-7 border-[1.5px] border-[#0E0E10] shrink-0 ${
            unlocked ? '' : 'grayscale opacity-55'
          }`}
          style={{ backgroundColor: item.accentCss ?? '#09090B' }}
        />
      );
    case 'material':
      return (
        <span
          className={`w-7 h-7 border-[1.5px] border-[#0E0E10] shrink-0 ${
            unlocked ? '' : 'grayscale opacity-55'
          }`}
          style={{ background: item.swatchGradient }}
        />
      );
    case 'energy':
      return (
        <span
          className={`w-7 h-7 border-[1.5px] border-[#0E0E10] bg-[#18181B] flex items-center justify-center shrink-0 ${
            unlocked ? '' : 'opacity-55'
          }`}
        >
          <span
            className="w-3.5 h-3.5 rounded-full border border-white/90"
            style={{ backgroundColor: item.accentCss ?? '#FFFFFF' }}
          />
        </span>
      );
    case 'enchant':
      return (
        <span
          className={`w-7 h-7 border-[1.5px] border-[#0E0E10] shrink-0 ${
            unlocked ? 'enchant-swatch-glint' : 'grayscale opacity-55'
          }`}
          style={{ background: item.swatchGradient }}
        />
      );
    case 'constellation':
      return (
        <span
          className={`w-7 h-7 border-[1.5px] border-[#0E0E10] flex items-center justify-center shrink-0 ${
            unlocked ? 'bg-[#0E0E10]' : 'bg-[#D4D4D8] opacity-65'
          }`}
        >
          <MeritOrbVisual tier={item.id.startsWith('pact_') ? 'ultimate' : 'powerful'} size={15} />
        </span>
      );
  }
}

export function LevelRoadmapModal({
  level,
  totalXp,
  unseenKeys,
  claimedRoadmapLevels,
  onClaimRoadmapPolygons,
  onClose,
}: LevelRoadmapModalProps) {
  const { lang } = useTranslation();
  const isFr = lang === 'fr';

  const milestones = useMemo(() => getRoadmapMilestones(), []);
  const xpProgress = useMemo(() => computeLevelProgress(totalXp), [totalXp]);
  const claimedSet = useMemo(() => new Set(claimedRoadmapLevels), [claimedRoadmapLevels]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const focusTierRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState<TrackFilter>('all');

  const summary = useMemo(() => {
    let totalItems = 0;
    let unlockedItems = 0;
    let claimablePolygons = 0;
    const claimableLevels: number[] = [];
    for (const tier of milestones) {
      if (level >= tier.level && !claimedSet.has(tier.level)) {
        claimableLevels.push(tier.level);
        claimablePolygons += getRoadmapTierPolygonReward(tier.level);
      }
      for (const item of tier.items) {
        totalItems++;
        if (level >= item.unlockLevel) unlockedItems++;
      }
    }
    const nextTier = milestones.find((t) => t.level > level) ?? null;
    const pct = totalItems > 0 ? Math.round((unlockedItems / totalItems) * 100) : 0;
    return {
      totalItems,
      unlockedItems,
      pct,
      nextTier,
      claimableLevels,
      claimablePolygons,
    };
  }, [milestones, level, claimedSet]);

  const enrichedTiers = useMemo(() => {
    return milestones.map((tier) => {
      const unlocked = level >= tier.level;
      const claimed = claimedSet.has(tier.level);
      const claimable = unlocked && !claimed;
      const polyReward = getRoadmapTierPolygonReward(tier.level);
      return {
        ...tier,
        unlocked,
        claimed,
        claimable,
        polyReward,
      };
    });
  }, [milestones, level, claimedSet]);

  const filterCounts = useMemo(() => {
    let core = 0;
    let merits = 0;
    let skins = 0;
    for (const t of enrichedTiers) {
      if (t.items.some((i) => i.kind === 'starter' || i.kind === 'arena')) core++;
      if (t.items.some((i) => i.kind === 'constellation')) merits++;
      if (
        t.items.some(
          (i) =>
            i.kind === 'color' ||
            i.kind === 'material' ||
            i.kind === 'energy' ||
            i.kind === 'enchant'
        )
      ) {
        skins++;
      }
    }
    return {
      all: enrichedTiers.length,
      claimable: summary.claimableLevels.length,
      core,
      merits,
      skins,
    };
  }, [enrichedTiers, summary.claimableLevels.length]);

  const visibleTiers = useMemo(() => {
    return enrichedTiers
      .map((tier) => {
        if (filter === 'claimable') {
          return tier.claimable ? tier : null;
        }
        if (filter === 'core') {
          const items = tier.items.filter((i) => i.kind === 'starter' || i.kind === 'arena');
          return items.length > 0 ? { ...tier, items } : null;
        }
        if (filter === 'merits') {
          const items = tier.items.filter((i) => i.kind === 'constellation');
          return items.length > 0 ? { ...tier, items } : null;
        }
        if (filter === 'skins') {
          const items = tier.items.filter(
            (i) =>
              i.kind === 'color' ||
              i.kind === 'material' ||
              i.kind === 'energy' ||
              i.kind === 'enchant'
          );
          return items.length > 0 ? { ...tier, items } : null;
        }
        return tier;
      })
      .filter((t): t is NonNullable<typeof t> => t !== null);
  }, [enrichedTiers, filter]);

  const jumpToCurrent = () => {
    gameAudio.playUiClick();
    focusTierRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const rankTitle = getRankTitle(level, isFr);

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
      aria-label={isFr ? 'Parcours d’Ascension' : 'Ascension Track'}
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

        {/* Compact Header */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#FFFFFF] border-b-[2.5px] border-[#0E0E10] space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex items-center gap-3">
              <div className="w-11 h-11 bg-[#0E0E10] text-[#FFFFFF] border-2 border-[#0E0E10] flex flex-col items-center justify-center shrink-0 font-mono leading-none tabular-nums">
                <span className="text-[8px] tracking-widest opacity-70">LV</span>
                <span className="text-lg font-black">{level}</span>
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0E0E10] truncate">
                  {isFr ? 'Ascension' : 'Ascension'} · {rankTitle}
                </h2>
                <div className="text-[11px] font-mono font-bold text-[#52525B] tabular-nums">
                  {summary.unlockedItems}/{summary.totalItems} ({summary.pct}%)
                  {' · '}
                  {level >= MAX_ACCOUNT_LEVEL
                    ? `${xpProgress.totalXp.toLocaleString(isFr ? 'fr-FR' : 'en-US')} XP`
                    : `${xpProgress.xpIntoLevel.toLocaleString(isFr ? 'fr-FR' : 'en-US')} / ${xpProgress.xpNeeded.toLocaleString(isFr ? 'fr-FR' : 'en-US')} XP`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {summary.claimableLevels.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiSelect();
                    onClaimRoadmapPolygons(summary.claimableLevels);
                  }}
                  className="h-9 px-2.5 bg-[#FEF08A] hover:bg-[#FACC15] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center gap-1.5 font-mono text-[10.5px] font-black text-[#0E0E10] transition-colors cursor-pointer"
                >
                  <span className="hidden sm:inline">{isFr ? 'Tout' : 'All'}</span>
                  <PolygonBadge
                    amount={summary.claimablePolygons}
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
                aria-label={isFr ? 'Aller à mon niveau' : 'Jump to my level'}
                className="h-9 px-2.5 bg-[#F7F7F5] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] font-mono text-[11px] font-extrabold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <UiIcon kind="target" size={13} />
                <span className="hidden sm:inline">Lv.{level}</span>
              </button>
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

          {/* Slim XP Bar */}
          <div className="w-full h-2 bg-[#E4E4E7] border border-[#0E0E10] overflow-hidden">
            <div
              className="h-full prism-spectrum-bar transition-all duration-300"
              style={{ width: `${xpProgress.pct}%` }}
            />
          </div>

          {/* Single Clean Segmented Filter Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto scroll-touch-x -mx-1 px-1 pb-0.5">
            {(
              [
                { id: 'all', label: isFr ? 'Tout' : 'All', count: filterCounts.all },
                {
                  id: 'claimable',
                  label: isFr ? 'À réclamer' : 'Claimable',
                  count: filterCounts.claimable,
                  accent: filterCounts.claimable > 0,
                },
                { id: 'core', label: isFr ? 'Armes & Arènes' : 'Weapons & Arenas', count: filterCounts.core },
                { id: 'merits', label: isFr ? 'Mérites' : 'Merits', count: filterCounts.merits },
                { id: 'skins', label: isFr ? 'Skins' : 'Skins', count: filterCounts.skins },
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
                      layoutId="roadmap-single-filter"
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
        </div>

        {/* Clean Vertical Ascension Timeline */}
        <ScrollArea
          scrollRef={scrollRef}
          fadeColor="#F7F7F5"
          className="flex-1"
          contentClassName="p-4 sm:p-6"
          ariaLabel={isFr ? 'Parcours des paliers' : 'Milestone track'}
        >
          <AnimatePresence mode="wait">
            {visibleTiers.length === 0 ? (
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
                      ? 'Aucun palier dans cette catégorie.'
                      : 'No milestones in this filter.'}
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
                className="space-y-2.5"
              >
                {visibleTiers.map((tier, idx) => {
                  const isNext = summary.nextTier?.level === tier.level;
                  const isCurrent =
                    tier.unlocked && (!summary.nextTier || tier.level === summary.nextTier.level - 1);
                  const isLast = idx === visibleTiers.length - 1;

                  return (
                    <div
                      key={tier.level}
                      ref={isNext || isCurrent ? focusTierRef : undefined}
                      className="flex items-stretch gap-3 sm:gap-4"
                    >
                      {/* Spine Node */}
                      <div className="flex flex-col items-center w-12 sm:w-14 shrink-0">
                        <div
                          className={`w-12 sm:w-14 h-9 border-2 flex items-center justify-center font-mono text-xs font-black tabular-nums shrink-0 ${
                            tier.claimable
                              ? 'bg-[#FACC15] text-[#0E0E10] border-[#0E0E10] shadow-[0_2px_0_#0E0E10]'
                              : tier.unlocked
                                ? 'bg-[#0E0E10] text-[#FFFFFF] border-[#0E0E10]'
                                : isNext
                                  ? 'bg-[#FFFBEB] text-[#B45309] border-[#D97706] ring-2 ring-[#FACC15]'
                                  : 'bg-[#E4E4E7] text-[#71717A] border-[#A1A1AA]'
                          }`}
                        >
                          {tier.level}
                        </div>
                        {!isLast && (
                          <div
                            className={`w-[2px] flex-1 min-h-[14px] ${
                              tier.unlocked
                                ? 'bg-[#0E0E10]'
                                : 'border-l-2 border-dashed border-[#A1A1AA]'
                            }`}
                          />
                        )}
                      </div>

                      {/* Tier Row Card */}
                      <div
                        role={tier.claimable ? 'button' : undefined}
                        tabIndex={tier.claimable ? 0 : undefined}
                        style={!tier.unlocked ? LOCKED_HATCH_STYLE : undefined}
                        onClick={
                          tier.claimable
                            ? () => {
                                gameAudio.playUiSelect();
                                onClaimRoadmapPolygons([tier.level]);
                              }
                            : undefined
                        }
                        onKeyDown={
                          tier.claimable
                            ? (e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  gameAudio.playUiSelect();
                                  onClaimRoadmapPolygons([tier.level]);
                                }
                              }
                            : undefined
                        }
                        className={`relative flex-1 min-w-0 border-2 px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 transition-all ${
                          tier.claimable
                            ? 'bg-[#FEFCE8] hover:bg-[#FEF9C3] border-[#0E0E10] shadow-[0_3px_0_#CA8A04] cursor-pointer active:translate-y-[1px]'
                            : tier.unlocked
                              ? 'bg-[#FFFFFF] border-[#0E0E10] shadow-[0_2px_0_#0E0E10]'
                              : isNext
                                ? 'bg-[#FFFBEB] border-[#D97706] shadow-[0_2px_0_#D97706]'
                                : 'bg-[#E6E6E3] border-[#A1A1AA] border-dashed opacity-75'
                        }`}
                      >
                        {tier.claimable && (
                          <span className="absolute inset-x-0 top-0 h-1 bg-[#FACC15]" aria-hidden="true" />
                        )}

                        {/* Concise Visual Reward Chips */}
                        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                          {tier.items.map((item) => {
                            const isNew = tier.unlocked && unseenKeys.has(item.unlockKey);
                            return (
                              <div
                                key={item.unlockKey}
                                title={item.subtitle}
                                className={`inline-flex items-center gap-2 pr-2.5 py-0.5 pl-0.5 border-[1.5px] min-w-0 max-w-full ${
                                  tier.unlocked
                                    ? 'bg-[#F7F7F5] border-[#0E0E10]/80'
                                    : 'bg-[#ECECE8]/80 border-[#A1A1AA]/80'
                                }`}
                              >
                                {renderRewardGlyph(item, tier.unlocked)}
                                <span
                                  className={`text-xs font-extrabold truncate max-w-[170px] sm:max-w-[200px] ${
                                    tier.unlocked ? 'text-[#0E0E10]' : 'text-[#52525B]'
                                  }`}
                                >
                                  {item.title}
                                </span>
                                {isNew && <NotifyBadge tone="crimson" label="NEW" />}
                              </div>
                            );
                          })}
                        </div>

                        {/* Unified Polygon Reward & Non-Text State */}
                        <div className="flex items-center justify-end gap-2 shrink-0">
                          {tier.claimable ? (
                            <PolygonBadge
                              amount={tier.polyReward}
                              variant="reward"
                              size="sm"
                              lang={lang}
                            />
                          ) : tier.claimed ? (
                            <PolygonBadge
                              amount={tier.polyReward}
                              variant="claimed"
                              size="sm"
                              lang={lang}
                            />
                          ) : (
                            <>
                              {isNext && (
                                <span className="px-1.5 py-0.5 bg-[#FEF3C7] text-[#92400E] border border-[#D97706] text-[10px] font-mono font-extrabold tabular-nums">
                                  +{tier.level - level}
                                </span>
                              )}
                              <span className="text-[#71717A] inline-flex" aria-hidden="true">
                                <UiIcon kind="lock" size={13} />
                              </span>
                              <PolygonBadge
                                amount={tier.polyReward}
                                variant="locked"
                                prefix="+"
                                size="sm"
                                lang={lang}
                              />
                            </>
                          )}
                        </div>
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
