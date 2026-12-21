import { useMemo, useState } from 'react';
import {
  MISSION_TIERS,
  claimMissionTiers,
  evaluateObjective,
  getClaimableMissionTiers,
  type EvaluatedMissionObjective,
} from '../game/missions';
import {
  MAX_KILL_TIER,
  MAX_MISSION_TIER,
  getKillTierProgress,
} from '../game/progression';
import type { MeritStore, MissionProgressStore, WeaponTreeStore } from '../game/types';
import { PolygonResourceIcon } from './AstralIcons';
import { MissionCategoryGlyph, MissionGlyph, MissionObjectiveIcon } from './MissionGlyphs';

interface ActiveMissionCardProps {
  missionStore: MissionProgressStore;
  meritStore: MeritStore;
  weaponTree: WeaponTreeStore;
  lang: 'fr' | 'en';
  compact?: boolean;
  onOpenRoadmap: () => void;
  onClaimMissionTiers: (tiers: number[]) => void;
}

function formatCompactCount(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`;
  }
  return String(n);
}

export function ActiveMissionCard({
  missionStore,
  meritStore,
  weaponTree,
  lang,
  compact = false,
  onOpenRoadmap,
  onClaimMissionTiers,
}: ActiveMissionCardProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const isFr = lang === 'fr';
  const completedTier = missionStore.completedTier;
  const allDone = completedTier >= MAX_MISSION_TIER;
  const activeTierIdx = allDone ? MAX_MISSION_TIER - 1 : completedTier;
  const activeDef = MISSION_TIERS[activeTierIdx];

  const { objectives, doneCount, claimableTiers, claimablePolygons } = useMemo(() => {
    const locale = lang === 'en' ? 'en-US' : 'fr-FR';
    const evals: EvaluatedMissionObjective[] = activeDef
      ? activeDef.objectives.map((o) =>
          evaluateObjective(o, missionStore, meritStore, weaponTree, activeDef.tier, locale)
        )
      : [];
    const done = evals.filter((o) => o.completed).length;
    const claimable = getClaimableMissionTiers(missionStore);
    const { polygonsEarned } = claimMissionTiers(missionStore, claimable);
    return {
      objectives: evals,
      doneCount: done,
      claimableTiers: claimable,
      claimablePolygons: polygonsEarned,
    };
  }, [activeDef, missionStore, meritStore, weaponTree, lang]);

  const killProgress = useMemo(
    () => getKillTierProgress(missionStore.totalCareerKills ?? 0),
    [missionStore.totalCareerKills]
  );

  if (!activeDef) return null;

  const overallPct =
    objectives.length > 0
      ? Math.round(objectives.reduce((acc, o) => acc + o.pct, 0) / objectives.length)
      : 100;

  if (compact) {
    // Mobile active mission strip: compact summary with tap-to-expand objective details
    const previewObjs = objectives.slice(0, 3);
    const extraCount = Math.max(0, objectives.length - previewObjs.length);
    return (
      <div className="w-full bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] px-2.5 py-1.5 text-left space-y-1.5">
        <div
          role="button"
          tabIndex={0}
          aria-expanded={mobileExpanded}
          onClick={() => setMobileExpanded((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setMobileExpanded((prev) => !prev);
            }
          }}
          className="cursor-pointer space-y-1"
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <MissionGlyph kind={activeDef.icon} size={15} />
              <span className="px-1 py-0.5 bg-[#0E0E10] text-[#FFFFFF] text-[9px] font-mono font-black leading-none tabular-nums shrink-0">
                {allDone
                  ? isFr
                    ? `MISSION ${MAX_MISSION_TIER}`
                    : `TIER ${MAX_MISSION_TIER}`
                  : isFr
                    ? `MISSION #${activeDef.tier}`
                    : `TIER #${activeDef.tier}`}
              </span>
              <span className="text-[11px] font-extrabold text-[#0E0E10] leading-snug py-[1px]">
                {isFr ? activeDef.titleFr : activeDef.titleEn}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {claimableTiers.length > 0 ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClaimMissionTiers(claimableTiers);
                  }}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#FACC15] border border-[#0E0E10] text-[9.5px] font-mono font-black text-[#0E0E10] tabular-nums"
                >
                  <PolygonResourceIcon size={10} animate={false} />
                  <span>+{formatCompactCount(claimablePolygons)}</span>
                </button>
              ) : (
                <span className="text-[9.5px] font-mono font-extrabold text-[#52525B] tabular-nums">
                  {doneCount}/{objectives.length} {mobileExpanded ? '▲' : '▼'}
                </span>
              )}
            </div>
          </div>

          {!mobileExpanded && (
            <div className="flex flex-wrap items-center gap-1.5">
              {previewObjs.map((obj) => {
                const rawShort = isFr ? (obj.shortFr ?? obj.labelFr) : (obj.shortEn ?? obj.labelEn);
                const shortLabel = rawShort.length > 16 ? `${rawShort.slice(0, 15)}…` : rawShort;
                return (
                  <div
                    key={obj.id}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 border text-[9.5px] font-mono font-bold tabular-nums max-w-full ${
                      obj.completed
                        ? 'bg-[#DCFCE7] border-[#16A34A] text-[#14532D]'
                        : 'bg-[#FFFFFF] border-[#0E0E10]/35 text-[#18181B]'
                    }`}
                  >
                    <MissionObjectiveIcon icon={obj.icon} options={obj.optionProgress} size={11} compact />
                    <span className="text-[#3F3F46] font-semibold">{shortLabel}</span>
                    <span className="font-black text-[#0E0E10]">
                      {obj.completed
                        ? '✓'
                        : obj.kind === 'single_run_time_arena' || obj.kind === 'timed_boss_before_sec'
                          ? `${obj.displayCurrent}/${obj.displayTarget}`
                          : `${formatCompactCount(obj.current)}/${formatCompactCount(obj.target)}`}
                    </span>
                  </div>
                );
              })}
              {extraCount > 0 && (
                <span className="text-[9.5px] font-mono font-bold text-[#52525B] shrink-0">
                  +{extraCount}
                </span>
              )}
            </div>
          )}

          <div className="w-full h-1 bg-[#E4E4E7] border border-[#0E0E10]/50 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                allDone ? 'bg-[#059669]' : 'bg-[#D97706]'
              }`}
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </div>

        {mobileExpanded && (
          <div className="pt-1 border-t border-[#0E0E10]/15 space-y-1.5">
            {objectives.map((obj) => (
              <div key={obj.id} className="space-y-0.5">
                <div className="flex items-start justify-between gap-2 text-[10px] font-mono leading-snug">
                  <div className="flex items-start gap-1.5 min-w-0">
                    <MissionObjectiveIcon icon={obj.icon} options={obj.optionProgress} size={12} compact />
                    <span className={`font-bold ${obj.completed ? 'text-[#047857]' : 'text-[#18181B]'}`}>
                      {obj.completed ? '✓ ' : ''}
                      {isFr ? obj.labelFr : obj.labelEn}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 font-extrabold tabular-nums ${
                      obj.completed ? 'text-[#047857]' : 'text-[#0E0E10]'
                    }`}
                  >
                    {obj.displayCurrent}/{obj.displayTarget}
                  </span>
                </div>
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
            <button
              type="button"
              onClick={onOpenRoadmap}
              className="w-full h-7 mt-1 bg-[#0E0E10] text-[#FFFFFF] text-[10px] font-mono font-extrabold uppercase tracking-wider cursor-pointer active:opacity-85"
            >
              {isFr ? 'Voir toutes les missions ↗' : 'Open Mission Roadmap ↗'}
            </button>
          </div>
        )}
        <div className="flex items-center justify-between gap-2 text-[9px] font-mono text-[#52525B] tabular-nums pt-0.5">
          <span className="truncate">
            {isFr ? 'Kills (toutes les cités)' : 'All-realm kills'} ({killProgress.currentTier}/{MAX_KILL_TIER})
          </span>
          <span className="font-bold text-[#3730A3] shrink-0">
            {formatCompactCount(killProgress.totalKills)} / {formatCompactCount(killProgress.nextThreshold)}
          </span>
        </div>
      </div>
    );
  }

  // Desktop floating Active Mission Dock (sits cleanly beneath top header on the left)
  const visibleObjectives = objectives.slice(0, 4);
  const hiddenCount = Math.max(0, objectives.length - visibleObjectives.length);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpenRoadmap}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenRoadmap();
        }
      }}
      className="group w-full max-w-[332px] bg-[#F7F7F5]/95 hover:bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10] text-left cursor-pointer transition-colors overflow-hidden"
    >
      <div
        className={`h-[3px] w-full ${
          allDone ? 'bg-[#059669]' : claimableTiers.length > 0 ? 'bg-[#D97706]' : 'bg-[#0E0E10]'
        }`}
      />
      <div className="px-3 py-2.5 space-y-2">
        {/* Top Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 bg-[#FFFFFF] border-[1.5px] border-[#0E0E10] flex items-center justify-center shrink-0">
              <MissionGlyph kind={activeDef.icon} size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-mono font-extrabold text-[#52525B] leading-none">
                <span className="px-1 py-0.5 bg-[#0E0E10] text-[#FFFFFF] tabular-nums">
                  {isFr ? `PALIER ${activeDef.tier}/${MAX_MISSION_TIER}` : `TIER ${activeDef.tier}/${MAX_MISSION_TIER}`}
                </span>
                <MissionCategoryGlyph category={activeDef.primaryCategory} size={11} />
                <span className="text-[#B45309] truncate">
                  {allDone
                    ? isFr
                      ? 'Complété'
                      : 'Complete'
                    : isFr
                      ? 'Mission active'
                      : 'Active'}
                </span>
              </div>
              <div className="text-[12.5px] font-extrabold text-[#0E0E10] leading-snug py-[1px] truncate mt-0.5">
                {isFr ? activeDef.titleFr : activeDef.titleEn}
              </div>
            </div>
          </div>

          {claimableTiers.length > 0 ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClaimMissionTiers(claimableTiers);
              }}
              title={isFr ? 'Réclamer les récompenses de mission' : 'Claim mission rewards'}
              className="inline-flex items-center gap-1 h-7 px-2 bg-[#FACC15] hover:bg-[#EAB308] border-[1.5px] border-[#0E0E10] shadow-[0_1.5px_0_#0E0E10] active:translate-y-[1px] text-[10.5px] font-mono font-black text-[#0E0E10] tabular-nums shrink-0 cursor-pointer"
            >
              <PolygonResourceIcon size={11} animate={false} />
              <span>+{formatCompactCount(claimablePolygons)}</span>
            </button>
          ) : (
            <span className="text-[10.5px] font-mono font-extrabold text-[#52525B] group-hover:text-[#0E0E10] shrink-0 pt-0.5">
              {doneCount}/{objectives.length} ↗
            </span>
          )}
        </div>

        {/* Live Objectives */}
        <div className="space-y-1.5 pt-1 border-t border-[#0E0E10]/12">
          {visibleObjectives.map((obj) => (
            <div key={obj.id} className="space-y-0.5">
              <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MissionObjectiveIcon
                    icon={obj.icon}
                    options={obj.optionProgress}
                    size={13}
                    compact
                  />
                  <span
                    className={`truncate font-bold ${
                      obj.completed ? 'text-[#047857]' : 'text-[#18181B]'
                    }`}
                  >
                    {obj.completed ? '✓ ' : ''}
                    {isFr ? obj.shortFr ?? obj.labelFr : obj.shortEn ?? obj.labelEn}
                  </span>
                </div>
                <span
                  className={`shrink-0 font-extrabold tabular-nums ${
                    obj.completed ? 'text-[#047857]' : 'text-[#0E0E10]'
                  }`}
                >
                  {obj.displayCurrent}/{obj.displayTarget}
                </span>
              </div>
              {obj.optionProgress && obj.optionProgress.length >= 2 && (
                <div className="text-[9px] font-mono text-[#52525B] truncate pl-4 tabular-nums">
                  {obj.optionProgress
                    .map((o) => `${isFr ? o.shortFr : o.shortEn} ${o.displayCurrent}/${o.displayTarget}`)
                    .join(isFr ? ' ou ' : ' or ')}
                </div>
              )}
              <div className="w-full h-1.5 bg-[#E4E4E7] border border-[#0E0E10]/45 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    obj.completed ? 'bg-[#10B981]' : 'bg-[#D97706]'
                  }`}
                  style={{ width: `${obj.pct}%` }}
                />
              </div>
            </div>
          ))}
          {hiddenCount > 0 && (
            <div className="text-[10px] font-mono font-bold text-[#52525B] text-right">
              {isFr
                ? `+${hiddenCount} autre(s) objectif(s) · Voir tout ↗`
                : `+${hiddenCount} more objective(s) · View all ↗`}
            </div>
          )}
        </div>

        {/* Career All-Realms Kill Ladder Line */}
        <div className="pt-1.5 border-t border-[#0E0E10]/12 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono tabular-nums">
            <span className="font-bold text-[#3730A3] truncate">
              {isFr
                ? `Kills Carrière (6 cités · P.${killProgress.currentTier}/${MAX_KILL_TIER})`
                : `Career Kills (6 realms · T.${killProgress.currentTier}/${MAX_KILL_TIER})`}
            </span>
            <span className="font-extrabold text-[#0E0E10] shrink-0">
              {killProgress.totalKills.toLocaleString(isFr ? 'fr-FR' : 'en-US')} /{' '}
              {killProgress.nextThreshold.toLocaleString(isFr ? 'fr-FR' : 'en-US')}
            </span>
          </div>
          <div className="w-full h-1 bg-[#E4E4E7] border border-[#0E0E10]/30 overflow-hidden">
            <div
              className="h-full bg-[#4F46E5] transition-all duration-300"
              style={{ width: `${killProgress.pct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
