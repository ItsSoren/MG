import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import {
  ARENA_LABELS,
  ARENA_MODIFIERS,
  BOSS_ORDER,
  CLAY_BIOMES,
  ENEMY_CATALOG,
  ENEMY_MODIFIER_META,
  ENEMY_MODIFIER_ORDER,
  PASSIVE_DEFS,
  PASSIVE_ORDER,
  RELIC_POWER_CATALOG,
  ULTIMATE_VARIANTS_MAP,
  WEAPON_DEFS,
  WEAPON_ORDER,
  evaluateSynergies,
  getAbilityStatsLine,
  getSynergyLocalizedText,
  getWeaponBaseText,
  getWeaponUltimateText,
  getWeaponVariantText,
  isBossKind,
  isCrossBranchUltimate,
  localizeArenaLabel,
  localizeArenaModifier,
  localizeBiomeDescription,
  localizeEnemyCatalogEntry,
  localizeEnemyModifierMeta,
  localizePassiveDef,
  localizeRelicPower,
} from '../game/catalog';
import { getCodexEnemyReward } from '../game/codex';
import { getUnlockKey } from '../game/progression';
import { useTranslation } from '../game/i18n';
import type { CodexStore, EnemyKind, RelicBonusType } from '../game/types';
import { EnemySculptIcon, UiIcon, WeaponIcon } from './MonolithIcons';
import { LOCKED_HATCH_STYLE, PolygonBadge } from './PolygonUi';
import { HorizontalScrollArea, NotifyBadge, ScrollArea } from './ScrollArea';

function RelicTesseractBadge({ type, colorHex }: { type: RelicBonusType; colorHex: string }) {
  const isObsidian = type === 'singularity';
  const isCobalt = type === 'aegis_shield';
  const isColossus = type === 'colossus';
  const isNova = type === 'nova';
  const bg = isObsidian ? '#111114' : isNova ? '#F8FAFC' : colorHex;
  const stroke = isObsidian ? '#EC4899' : isCobalt ? '#FFFFFF' : '#0E0E10';
  const coreFill = isObsidian
    ? '#EC4899'
    : isCobalt
      ? '#FFFFFF'
      : isNova
        ? '#0E0E10'
        : isColossus
          ? '#FFEDD5'
          : '#FFFFFF';

  return (
    <span
      className="w-10 h-10 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] flex items-center justify-center shrink-0"
      style={{ backgroundColor: bg }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
        {isColossus && (
          <path
            d="M3 8V3H8M24 3H29V8M29 24V29H24M8 29H3V24"
            stroke="#0E0E10"
            strokeWidth="2.2"
            strokeLinecap="square"
          />
        )}
        <rect x="6.5" y="6.5" width="19" height="19" stroke={stroke} strokeWidth="2" />
        <rect x="11.5" y="11.5" width="9" height="9" stroke={stroke} strokeWidth="1.6" fill={coreFill} fillOpacity={isObsidian || isCobalt || isNova ? 0.92 : 0.45} />
        <path
          d="M6.5 6.5L11.5 11.5M25.5 6.5L20.5 11.5M25.5 25.5L20.5 20.5M6.5 25.5L11.5 20.5"
          stroke={stroke}
          strokeWidth="1.5"
        />
        {isCobalt && (
          <polygon points="16,9.5 22.5,16 16,22.5 9.5,16" stroke="#0E0E10" strokeWidth="1.4" fill="none" />
        )}
        {isObsidian && (
          <polygon points="16,12.5 19.5,16 16,19.5 12.5,16" fill="#111114" />
        )}
      </svg>
    </span>
  );
}

interface CodexModalProps {
  codex: CodexStore;
  unseenKeys?: Set<string>;
  onAcknowledgeKeys?: (keys: string[]) => void;
  onClaimEnemyReward?: (kind: EnemyKind) => void;
  onClose: () => void;
  onSelectDimension: (word: string) => void;
}

type CodexTab = 'entities' | 'arsenal' | 'powers' | 'world';

const ENEMY_ORDER: EnemyKind[] = [
  'cube_scout',
  'cube_heavy',
  'cube_artillery',
  'cube_fort',
  'tetra_dart',
  'spike_star',
  'tetra_archer',
  'tetra_laser',
  'prism_turret',
  'torus_disc',
  'torus_weaver',
  'torus_sentinel',
  'torus_healer',
  'octa_drone',
  'orb_caster',
  'dodeca_guard',
  'octa_prism',
  'octa_summoner',
  'octa_shielder',
  'pylon_spark',
  'obelisk_colossus',
  'chrono_sentinel',
  'pylon_warden',
  'pylon_tesla',
  'pylon_amplifier',
  'chrono_warden',
  'chrono_sniper',
  'chrono_lancer',
  'chrono_phantom',
  'chrono_dialist',
  'chrono_echo',
  ...BOSS_ORDER,
];

export function CodexModal({
  codex,
  unseenKeys,
  onAcknowledgeKeys,
  onClaimEnemyReward,
  onClose,
  onSelectDimension,
}: CodexModalProps) {
  const { lang } = useTranslation();
  const isFr = lang === 'fr';
  const [tab, setTab] = useState<CodexTab>('entities');
  const claimedSet = new Set(codex.claimedEnemies ?? []);
  const allSynergies = evaluateSynergies({}, {});
  const validSynergyIds = new Set(allSynergies.map((s) => s.id));
  const discoveredSynergiesCount = codex.discoveredSynergies.filter((id) =>
    validSynergyIds.has(id)
  ).length;

  const unseenEntityKeys = codex.discoveredEnemies
    .map((k) => getUnlockKey('codex_enemy', k))
    .filter((k) => unseenKeys?.has(k));
  const unseenArsenalKeys = [
    ...codex.awakenedWeapons.map((w) => getUnlockKey('codex_awaken', w)),
    ...codex.discoveredSynergies
      .filter((s) => validSynergyIds.has(s))
      .map((s) => getUnlockKey('codex_synergy', s)),
  ].filter((k) => unseenKeys?.has(k));

  const acknowledgeCurrentTab = (targetTab: CodexTab) => {
    if (!onAcknowledgeKeys) return;
    if (targetTab === 'entities' && unseenEntityKeys.length > 0) {
      onAcknowledgeKeys(unseenEntityKeys);
    } else if (targetTab === 'arsenal' && unseenArsenalKeys.length > 0) {
      onAcknowledgeKeys(unseenArsenalKeys);
    }
  };

  const handleClose = () => {
    acknowledgeCurrentTab(tab);
    onClose();
  };

  const handleSwitchTab = (nextTab: CodexTab) => {
    if (nextTab !== tab) {
      acknowledgeCurrentTab(tab);
      setTab(nextTab);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        acknowledgeCurrentTab(tab);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <motion.div
      onClick={handleClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E0E10]/55 safe-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Polyhedral Codex"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 18, scale: 0.965 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.975 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-3xl max-h-[94dvh] sm:max-h-[88dvh] flex flex-col bg-[#F5F5F3] text-[#0E0E10] border-[2.5px] sm:border-[3px] border-[#0E0E10] chromatic-plinth overflow-hidden"
      >
        {/* Header */}
        <div className="px-3.5 py-3 sm:px-6 sm:pt-5 sm:pb-4 flex items-center justify-between gap-3 sm:gap-4 bg-[#E6E6E3] border-b-[2.5px] sm:border-b-[3px] border-[#0E0E10] shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <span className="w-8 h-8 sm:w-10 sm:h-10 bg-[#18181B] text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_3px_0_#0E0E10] flex items-center justify-center shrink-0">
              <UiIcon kind="codex" size={16} />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0E0E10] leading-snug py-0.5">
                {isFr ? 'Codex Polyédrique' : 'Polyhedral Codex'}
              </h2>
              <p className="text-[11px] sm:text-xs text-[#4C4E54] leading-snug whitespace-normal tabular-nums">
                <span className="text-[#18181B] font-bold">
                  {codex.discoveredEnemies.length}/{ENEMY_ORDER.length}
                </span>{' '}
                {isFr ? 'formes' : 'forms'} ·{' '}
                <span className="text-[#B45309] font-bold">
                  {codex.awakenedWeapons.length}/{WEAPON_ORDER.length}
                </span>{' '}
                {isFr ? 'éveils' : 'awakenings'} ·{' '}
                <span className="text-[#3F3F46] font-bold">
                  {discoveredSynergiesCount}/{allSynergies.length}
                </span>{' '}
                synergies
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label={isFr ? 'Fermer le codex' : 'Close codex'}
            className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center bg-[#FFFFFF] text-[#0E0E10] border-2 sm:border-[2.5px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] hover:bg-[#0E0E10] hover:text-[#F5F5F3] transition-all shrink-0 cursor-pointer"
          >
            <UiIcon kind="close" size={16} />
          </button>
        </div>

        {/* Navigation Tabs with horizontal scroll arrows + sliding indicator */}
        <HorizontalScrollArea
          role="tablist"
          ariaLabel={isFr ? 'Sections du Codex' : 'Codex sections'}
          fadeColor="#E6E6E3"
          className="bg-[#E6E6E3] border-b-[2.5px] sm:border-b-[3px] border-[#0E0E10] shrink-0"
          contentClassName="px-3.5 py-2 sm:px-6 sm:py-3 flex items-center gap-1.5 sm:gap-2"
        >
          {(
            [
              ['entities', `${isFr ? 'Formes 3D' : '3D Forms'} (${codex.discoveredEnemies.length}/${ENEMY_ORDER.length})`, unseenEntityKeys.length],
              ['arsenal', isFr ? 'Armes & Synergies' : 'Weapons & Synergies', unseenArsenalKeys.length],
              ['powers', isFr ? 'Pouvoirs & Modifieurs' : 'Powers & Modifiers', 0],
              ['world', isFr ? 'Lois & Dimensions' : 'Laws & Dimensions', 0],
            ] as const
          ).map(([id, label, badgeCount]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSwitchTab(id)}
                className={`relative min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-4 text-[11px] sm:text-xs font-bold tracking-tight whitespace-nowrap shrink-0 border-2 sm:border-[2.5px] border-[#0E0E10] flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#F5F5F3] shadow-[0_2px_0_#52525B] sm:shadow-[0_3px_0_#52525B]'
                    : 'bg-[#FFFFFF] text-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_3px_0_#0E0E10] hover:bg-[#D8D8D4]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="codex-tab-active"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 bg-[#18181B]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{label}</span>
                <span className="relative z-10">
                  <NotifyBadge count={badgeCount} tone="crimson" />
                </span>
              </button>
            );
          })}
        </HorizontalScrollArea>

        {/* Content with vertical scroll arrows, fade gradients & visible scrollbar */}
        <ScrollArea
          fadeColor="#F5F5F3"
          className="flex-1"
          contentClassName="p-3.5 sm:p-6 space-y-5 sm:space-y-6"
        >
          <AnimatePresence mode="wait">
          {tab === 'entities' && (
            <motion.div
              key="entities"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              {ENEMY_ORDER.map((kind) => {
                const entry = ENEMY_CATALOG[kind];
                const locEntry = localizeEnemyCatalogEntry(kind, lang);
                const unlocked = codex.discoveredEnemies.includes(kind);
                const claimed = claimedSet.has(kind);
                const claimable = unlocked && !claimed && Boolean(onClaimEnemyReward);
                const isNew = unlocked && Boolean(unseenKeys?.has(getUnlockKey('codex_enemy', kind)));
                const boss = isBossKind(kind);
                const arenaLabel = entry.arenaId ? localizeArenaLabel(entry.arenaId, lang) : null;
                const reward = getCodexEnemyReward(kind);
                const bonusXp = reward.xp;
                const bonusPolygons = reward.polygons;
                const tierLabel =
                  reward.difficultyTier === 5
                    ? isFr
                      ? 'Menace V'
                      : 'Threat V'
                    : reward.difficultyTier === 4
                      ? isFr
                        ? 'Menace IV'
                        : 'Threat IV'
                      : reward.difficultyTier === 3
                        ? isFr
                          ? 'Menace III'
                          : 'Threat III'
                        : reward.difficultyTier === 2
                          ? isFr
                            ? 'Menace II'
                            : 'Threat II'
                          : isFr
                            ? 'Menace I'
                            : 'Threat I';

                return (
                  <div
                    key={kind}
                    onClick={() => {
                      if (claimable) onClaimEnemyReward?.(kind);
                    }}
                    role={claimable ? 'button' : undefined}
                    tabIndex={claimable ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (claimable && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        onClaimEnemyReward?.(kind);
                      }
                    }}
                    style={!unlocked ? LOCKED_HATCH_STYLE : undefined}
                    className={`relative p-4 border-[2.5px] flex items-start gap-3.5 transition-all ${
                      claimable
                        ? 'bg-[#FEFCE8] hover:bg-[#FEF9C3] border-[#0E0E10] shadow-[0_4px_0_#CA8A04] cursor-pointer active:translate-y-[1px]'
                        : unlocked
                          ? 'bg-[#FFFFFF] border-[#0E0E10] shadow-[0_4px_0_#0E0E10]'
                          : 'bg-[#E6E6E3] border-[#A1A1AA] border-dashed opacity-70'
                    }`}
                  >
                    {claimable && (
                      <span className="absolute inset-x-0 top-0 h-1 bg-[#FACC15]" aria-hidden="true" />
                    )}
                    <div
                      className={`w-11 h-11 border-2 border-[#0E0E10] flex items-center justify-center shrink-0 ${
                        boss && unlocked ? 'bg-[#FEE2E2]' : 'bg-[#E6E6E3]'
                      }`}
                    >
                      <EnemySculptIcon kind={kind} unlocked={unlocked} size={32} />
                    </div>
                    <div className="min-w-0 space-y-1 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-bold text-[#0E0E10] leading-snug py-[1px] truncate">
                          {unlocked
                            ? locEntry.description
                            : boss
                              ? isFr
                                ? 'Colosse non découvert'
                                : 'Undiscovered Colossus'
                              : isFr
                                ? 'Forme 3D non découverte'
                                : 'Undiscovered 3D Form'}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {claimable && (
                            <>
                              <span className="px-1.5 py-0.5 bg-[#FFFFFF] text-[#18181B] border border-[#0E0E10] text-[9.5px] font-mono font-extrabold tabular-nums">
                                +{bonusXp} XP
                              </span>
                              <PolygonBadge amount={bonusPolygons} variant="reward" size="xs" lang={lang} />
                            </>
                          )}
                          {unlocked && claimed && (
                            <PolygonBadge amount={bonusPolygons} variant="claimed" size="xs" lang={lang} />
                          )}
                          {!unlocked && (
                            <PolygonBadge amount={bonusPolygons} variant="locked" prefix="+" size="xs" lang={lang} />
                          )}
                          {isNew && <NotifyBadge tone="crimson" label="NEW" />}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] font-mono font-extrabold uppercase tracking-[0.08em]">
                        <span
                          className={`px-1.5 py-0.5 border border-[#0E0E10] ${
                            reward.difficultyTier === 5
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : reward.difficultyTier === 4
                                ? 'bg-[#F3E8FF] text-[#7E22CE]'
                                : reward.difficultyTier === 3
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : reward.difficultyTier === 2
                                    ? 'bg-[#E0F2FE] text-[#0369A1]'
                                    : 'bg-[#F4F4F5] text-[#3F3F46]'
                          }`}
                        >
                          {tierLabel}
                        </span>
                        {boss && arenaLabel && (
                          <span className="text-[#9F1239]">
                            · {isFr ? 'Colosse' : 'Colossus'} · {arenaLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#4C4E54] leading-relaxed">
                        {unlocked
                          ? locEntry.trait
                          : boss && arenaLabel
                            ? isFr
                              ? `Rencontré dans ${arenaLabel} et arènes suivantes.`
                              : `Encountered in ${arenaLabel} and later arenas.`
                            : isFr
                              ? 'Survivez plus longtemps pour croiser cette forme.'
                              : 'Survive longer in endless mode to encounter this form.'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </motion.div>
          )}

          {tab === 'arsenal' && (
            <motion.div
              key="arsenal"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-7"
            >
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#18181B]">
                    {WEAPON_ORDER.length} {isFr ? 'Armes Signature' : 'Signature Weapons'}
                  </h3>
                  <span className="text-[10px] font-mono font-bold text-[#92400E]">
                    ✦ = {isFr ? 'Ultime croisé' : 'Cross-branch Ultimate'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {WEAPON_ORDER.map((id) => {
                    const def = WEAPON_DEFS[id];
                    const baseTxt = getWeaponBaseText(def, lang);
                    const awakened = codex.awakenedWeapons.includes(id);
                    const isNewAwaken =
                      awakened && Boolean(unseenKeys?.has(getUnlockKey('codex_awaken', id)));

                    return (
                      <div
                        key={id}
                        className="p-4 bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] space-y-2"
                      >
                        <div className="flex items-start gap-3">
                          <span className="w-9 h-9 bg-[#E6E6E3] border-2 border-[#0E0E10] flex items-center justify-center shrink-0">
                            <WeaponIcon id={id} size={20} isAwakened={awakened} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-sm font-extrabold text-[#0E0E10] leading-snug py-[1px] truncate">
                                {baseTxt.shortName}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className={`text-[10px] font-mono font-extrabold border border-[#0E0E10] px-1.5 py-0.5 tabular-nums ${
                                    def.maxRank >= 8
                                      ? 'bg-[#FEF3C7] text-[#B45309]'
                                      : def.maxRank >= 6
                                        ? 'bg-[#F3E8FF] text-[#7E22CE]'
                                        : def.maxRank >= 4
                                          ? 'bg-[#DCFCE7] text-[#15803D]'
                                          : 'bg-[#F4F4F5] text-[#3F3F46]'
                                  }`}
                                >
                                  {isFr ? `Niv. max ${def.maxRank}` : `Max Lv. ${def.maxRank}`}
                                </span>
                                {isNewAwaken && <NotifyBadge tone="amber" label="NEW" />}
                              </div>
                            </div>
                            <div className="text-[11px] font-mono text-[#3F3F46] font-bold tabular-nums mt-0.5">
                              {getAbilityStatsLine(id, 1, lang)}
                            </div>
                          </div>
                        </div>
                        <p className="text-xs text-[#3C3E44] leading-relaxed">
                          {baseTxt.description}
                        </p>
                        <div className="pt-1.5 border-t border-[#0E0E10]/15 space-y-1.5">
                          <div
                            className={`text-[10px] font-mono font-extrabold uppercase tracking-wider ${
                              awakened ? 'text-[#B45309]' : 'text-[#4338CA]'
                            }`}
                          >
                            {def.variants && def.variantRank
                              ? isFr
                                ? `Arbre 2 paliers · Variante Niv. ${def.variantRank} → Ultime Niv. ${def.maxRank}`
                                : `2-Tier Tree · Variant Lv. ${def.variantRank} → Ultimate Lv. ${def.maxRank}`
                              : isFr
                                ? `Évolution directe · Ultime Niv. ${def.maxRank}`
                                : `Direct Evolution · Ultimate at Lv. ${def.maxRank}`}
                          </div>
                          {def.variants && def.variants.length > 0 ? (
                            <div className="space-y-1">
                              {def.variants.map((v) => (
                                <div key={v.id} className="text-[11px] leading-snug">
                                  <span className="font-extrabold text-[#4338CA]">
                                    {getWeaponVariantText(v, lang).name}
                                  </span>
                                  <span className="text-[#52525B]"> → </span>
                                  <span className="font-semibold text-[#92400E]">
                                    {v.ultimateIds
                                      .map((uId) => {
                                        const uObj = ULTIMATE_VARIANTS_MAP[uId];
                                        const uName = uObj ? getWeaponUltimateText(uObj, lang).name : uId;
                                        return isCrossBranchUltimate(id, uId) ? `${uName} ✦` : uName;
                                      })
                                      .join(' · ')}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-[11px] font-semibold text-[#92400E] leading-snug">
                              {isFr ? 'Ultimes : ' : 'Ultimates: '}
                              {def.ultimates.map((u) => getWeaponUltimateText(u, lang).name).join(' · ')}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#3F3F46]">
                    {PASSIVE_ORDER.length} {isFr ? 'Modules Passifs' : 'Passive Modules'}
                  </h3>
                  <span className="text-[10px] font-mono font-bold text-[#52545A]">
                    {isFr ? 'Niv. max 3–10 · Bonus directs' : 'Max Lv. 3–10 · Direct stat scaling'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PASSIVE_ORDER.map((id) => {
                    const def = PASSIVE_DEFS[id];
                    const locP = localizePassiveDef(def, lang);
                    return (
                      <div
                        key={id}
                        className="p-3.5 bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] flex items-start gap-3"
                      >
                        <span className="w-8 h-8 bg-[#E6E6E3] border-2 border-[#0E0E10] flex items-center justify-center shrink-0">
                          <WeaponIcon id={id} size={18} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-xs font-extrabold text-[#0E0E10]">{locP.shortName}</div>
                            <span className="text-[10px] font-mono font-extrabold text-[#3F3F46] bg-[#F4F4F5] border border-[#0E0E10]/30 px-1.5 py-0.2 tabular-nums shrink-0">
                              {isFr ? `Niv. max ${def.maxRank}` : `Max Lv. ${def.maxRank}`}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#4C4E54] mt-0.5">{locP.description}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#B45309]">
                  {allSynergies.length}{' '}
                  {isFr ? 'Synergies Passives Indépendantes' : 'Independent Passive Synergies'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {allSynergies.map((syn) => {
                    const found = codex.discoveredSynergies.includes(syn.id);
                    const isNewSyn =
                      found && Boolean(unseenKeys?.has(getUnlockKey('codex_synergy', syn.id)));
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
                        className={`p-3.5 border-[2.5px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] space-y-1 ${
                          found ? 'bg-[#FEF3C7]' : 'bg-[#FFFFFF]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold text-[#0E0E10]">{loc.description}</div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-[9px] font-mono font-extrabold uppercase px-1.5 py-0.5 border ${rarityBadgeClass}`}
                            >
                              {loc.rarityLabel}
                            </span>
                            {isNewSyn && <NotifyBadge tone="crimson" label="NEW" />}
                          </div>
                        </div>
                        <div className="text-[11px] text-[#4C4E54]">{loc.hint}</div>
                        <div className="text-[11px] font-mono font-bold text-[#B45309]">
                          {loc.bonusText}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </motion.div>
          )}

          {tab === 'powers' && (
            <motion.div
              key="powers"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-7"
            >
              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#18181B]">
                  {RELIC_POWER_CATALOG.length} {isFr ? 'Reliques & Pouvoirs 4D' : '4D Relics & Powers'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {RELIC_POWER_CATALOG.map((power) => {
                    const locPower = localizeRelicPower(power, lang);
                    return (
                    <div
                      key={power.type}
                      className="p-4 bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] flex items-start gap-3.5"
                    >
                      <RelicTesseractBadge type={power.type} colorHex={power.colorHex} />
                      <div className="min-w-0 space-y-1">
                        <div className="text-sm font-extrabold text-[#0E0E10] leading-snug">
                          {locPower.label}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono font-bold text-[#3F3F46] tabular-nums">
                          <span>{locPower.colorName}</span>
                          <span
                            className={`px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase border border-[#0E0E10] ${
                              /myth|legend|légend|ultim/i.test(locPower.rarityLabel)
                                ? 'bg-[#FEF3C7] text-[#B45309]'
                                : /épique|epic/i.test(locPower.rarityLabel)
                                  ? 'bg-[#F3E8FF] text-[#7E22CE]'
                                  : /rare/i.test(locPower.rarityLabel)
                                    ? 'bg-[#E0F2FE] text-[#0369A1]'
                                    : /peu commun|uncommon/i.test(locPower.rarityLabel)
                                      ? 'bg-[#DCFCE7] text-[#15803D]'
                                      : 'bg-[#F4F4F5] text-[#3F3F46]'
                            }`}
                          >
                            {locPower.rarityLabel}
                          </span>
                          <span>{locPower.durationLabel}</span>
                        </div>
                        <p className="text-xs text-[#4C4E54] leading-relaxed">
                          {locPower.description}
                        </p>
                      </div>
                    </div>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#3F3F46]">
                  {ENEMY_MODIFIER_ORDER.length} {isFr ? 'Modifieurs d’Ennemis Rares' : 'Rare Enemy Modifiers'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {ENEMY_MODIFIER_ORDER.map((modId) => {
                    const meta = ENEMY_MODIFIER_META[modId];
                    const locMod = localizeEnemyModifierMeta(modId, lang);
                    return (
                      <div
                        key={modId}
                        className="p-3.5 bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] flex items-start gap-3"
                      >
                        <span
                          className="w-8 h-8 border-2 border-[#0E0E10] shrink-0 mt-0.5"
                          style={{ backgroundColor: meta.badgeHex }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#0E0E10]">
                              {locMod.label}
                            </span>
                            <span className="text-[11px] font-mono font-bold text-[#52525B] tabular-nums">
                              {meta.frequencyLabel}
                            </span>
                          </div>
                          <p className="text-xs text-[#4C4E54] leading-relaxed">
                            {locMod.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#4C4E54]">
                  {ARENA_MODIFIERS.length} {isFr ? 'Lois Procédurales d’Arène' : 'Procedural Arena Modifiers'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ARENA_MODIFIERS.map((mod) => (
                    <div
                      key={mod.id}
                      className="p-3.5 bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] text-xs font-bold text-[#0E0E10]"
                    >
                      {localizeArenaModifier(mod, lang)}
                    </div>
                  ))}
                </div>
              </section>
            </motion.div>
          )}

          {tab === 'world' && (
            <motion.div
              key="world"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6"
            >
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#18181B]">
                  {isFr ? 'Dimensions Récentes (Cliquer pour Voyager)' : 'Recent Dimensions (Click to Travel)'}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {codex.recentDimensions.map((word) => (
                    <button
                      key={word}
                      type="button"
                      onClick={() => {
                        onSelectDimension(word);
                        onClose();
                      }}
                      className="min-h-[40px] px-3.5 bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] active:shadow-[0_1px_0_#0E0E10] hover:bg-[#18181B] hover:text-[#FFFFFF] text-xs font-mono font-extrabold transition-all"
                    >
                      {word}
                    </button>
                  ))}
                </div>
              </section>

              <section className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#4C4E54]">
                  {isFr ? 'Palettes Chromes d’Arène' : 'Arena Monochrome Palettes'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CLAY_BIOMES.map((biome) => (
                    <div
                      key={biome.id}
                      className="p-3.5 bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] flex items-center gap-3"
                    >
                      <span
                        className="w-7 h-7 border-2 border-[#0E0E10] shrink-0"
                        style={{
                          backgroundColor: `#${biome.floorHex.toString(16).padStart(6, '0')}`,
                        }}
                      />
                      <span className="text-xs font-bold text-[#0E0E10]">
                        {localizeBiomeDescription(biome.description, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#4C4E54]">
                  {isFr ? 'Lois d’Arène' : 'Procedural Arena Laws'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ARENA_MODIFIERS.map((mod) => (
                    <div
                      key={mod.id}
                      className="p-3.5 bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] text-xs font-bold text-[#0E0E10]"
                    >
                      {localizeArenaModifier(mod, lang)}
                    </div>
                  ))}
                </div>
              </section>
            </motion.div>
          )}
          </AnimatePresence>
        </ScrollArea>
      </motion.div>
    </motion.div>
  );
}
