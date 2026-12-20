import { AnimatePresence, motion } from 'motion/react';
import { Check, Compass, Eye, Lock, Play, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { localizeEnemyCatalogEntry } from '../game/catalog';
import type { Language, TranslationKey } from '../game/i18n';
import { SPAWN_ARENAS, getUnlockKey, type SpawnArenaDef } from '../game/progression';
import { gameAudio } from '../game/sound';
import type { PlayerProgressionStore, SpawnArenaId } from '../game/types';
import { ChromeTiltButton } from './ChromeTiltCard';
import { UiIcon } from './MonolithIcons';
import { NotifyBadge, ScrollArea } from './ScrollArea';

export function ArenaPreviewGlyph({
  arenaId,
  accentCss,
  locked = false,
  compact = false,
  size,
}: {
  arenaId: SpawnArenaId;
  accentCss: string;
  locked?: boolean;
  compact?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const resolved = size ?? (compact ? 'sm' : 'md');
  const w = resolved === 'xs' ? 26 : resolved === 'sm' ? 38 : resolved === 'lg' ? 60 : 48;
  const h = resolved === 'xs' ? 22 : resolved === 'sm' ? 30 : resolved === 'lg' ? 46 : 38;
  return (
    <div
      style={{ width: w, height: h }}
      className={`relative shrink-0 border-2 border-[#0E0E10] overflow-hidden flex items-center justify-center ${
        locked ? 'grayscale opacity-75' : ''
      }`}
    >
      <svg viewBox="0 0 48 38" className="w-full h-full block" aria-hidden="true">
        {arenaId === 'base' && (
          <>
            <rect width="48" height="38" fill="#E6E7EB" />
            <path d="M0 19H48M16 0V38M32 0V38M0 9.5H48M0 28.5H48" stroke="#0E0E10" strokeOpacity="0.16" strokeWidth="1" />
            <rect x="13" y="9" width="22" height="20" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2" />
            <rect x="19" y="14" width="10" height="10" fill={accentCss} stroke="#0E0E10" strokeWidth="1.5" />
          </>
        )}
        {arenaId === 'fog_desert' && (
          <>
            <rect width="48" height="38" fill="#EAE0CA" />
            <polygon points="24,6 40,32 8,32" fill={accentCss} fillOpacity="0.72" stroke="#0E0E10" strokeWidth="2" />
            <polygon points="24,16 31,27 17,27" fill="#EAE0CA" stroke="#0E0E10" strokeWidth="1.5" />
          </>
        )}
        {arenaId === 'abyss' && (
          <>
            <rect width="48" height="38" fill="#161C2C" />
            <circle cx="24" cy="19" r="13" fill="none" stroke={accentCss} strokeWidth="4.5" />
            <circle cx="24" cy="19" r="13" fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1" />
            <circle cx="24" cy="19" r="5" fill="#161C2C" stroke="#E0E7FF" strokeWidth="1.2" />
          </>
        )}
        {arenaId === 'colossal_island' && (
          <>
            <rect width="48" height="38" fill="#1E293B" />
            <path d="M5,24 Q13,11 24,13 Q35,15 43,23 Q37,33 23,32 Q9,31 5,24 Z" fill="#E2ECE7" stroke="#0E0E10" strokeWidth="1.8" />
            <polygon points="24,10 33,20 24,30 15,20" fill={accentCss} stroke="#0E0E10" strokeWidth="1.8" />
          </>
        )}
        {arenaId === 'columns_zone' && (
          <>
            <rect width="48" height="38" fill="#D7DAE2" />
            <path d="M0 30H48" stroke="#0E0E10" strokeOpacity="0.25" strokeWidth="1.5" />
            <rect x="6" y="10" width="8" height="22" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2" />
            <rect x="20" y="4" width="8" height="28" fill={accentCss} stroke="#0E0E10" strokeWidth="2" />
            <rect x="34" y="11" width="8" height="21" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2" />
          </>
        )}
      </svg>
      {locked && (
        <span className="absolute inset-0 bg-[#0E0E10]/50 flex items-center justify-center text-[#FFFFFF]">
          <Lock size={resolved === 'xs' ? 10 : resolved === 'sm' ? 12 : 14} strokeWidth={2.5} />
        </span>
      )}
    </div>
  );
}

function ArenaTopologyStage({
  arena,
  unlocked,
}: {
  arena: SpawnArenaDef;
  unlocked: boolean;
}) {
  return (
    <div
      className={`relative w-full h-[142px] sm:h-[172px] border-[2.5px] border-[#0E0E10] overflow-hidden ${
        unlocked ? '' : 'grayscale-[0.65]'
      }`}
    >
      <svg
        viewBox="0 0 460 180"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        {arena.id === 'base' && (
          <>
            <rect width="460" height="180" fill="#ECEEF2" />
            <g stroke="#0E0E10" strokeOpacity="0.12" strokeWidth="1">
              <path d="M0 30H460M0 60H460M0 90H460M0 120H460M0 150H460" />
              <path d="M46 0V180M92 0V180M138 0V180M184 0V180M230 0V180M276 0V180M322 0V180M368 0V180M414 0V180" />
            </g>
            <rect x="95" y="42" width="54" height="54" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2" />
            <rect x="311" y="84" width="54" height="54" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2" />
            <rect x="192" y="52" width="76" height="76" fill={arena.accentCss} stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="214" y="74" width="32" height="32" fill="#ECEEF2" stroke="#0E0E10" strokeWidth="2" />
          </>
        )}
        {arena.id === 'fog_desert' && (
          <>
            <defs>
              <linearGradient id="duneSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F5EFE2" />
                <stop offset="100%" stopColor="#E1CFAF" />
              </linearGradient>
            </defs>
            <rect width="460" height="180" fill="url(#duneSky)" />
            <polygon points="110,145 155,58 200,145" fill="#D97706" fillOpacity="0.45" stroke="#0E0E10" strokeWidth="2" />
            <polygon points="270,145 322,42 374,145" fill="#B45309" fillOpacity="0.45" stroke="#0E0E10" strokeWidth="2" />
            <polygon points="230,28 286,136 174,136" fill={arena.accentCss} stroke="#0E0E10" strokeWidth="2.5" />
            <polygon points="230,68 256,118 204,118" fill="#F5EFE2" stroke="#0E0E10" strokeWidth="2" />
            <path d="M24 44 Q140 24 260 44 Q355 60 440 34" fill="none" stroke="#FFFFFF" strokeOpacity="0.72" strokeWidth="3.5" />
          </>
        )}
        {arena.id === 'abyss' && (
          <>
            <rect width="460" height="180" fill="#161C2C" />
            <circle cx="230" cy="90" r="76" fill="none" stroke="#6366F1" strokeOpacity="0.35" strokeWidth="6" />
            <circle cx="230" cy="90" r="46" fill="none" stroke={arena.accentCss} strokeWidth="10" />
            <circle cx="230" cy="90" r="46" fill="none" stroke="#E0E7FF" strokeOpacity="0.6" strokeWidth="1.5" />
            <circle cx="230" cy="90" r="18" fill="#161C2C" stroke="#E0E7FF" strokeWidth="2" />
            <circle cx="110" cy="90" r="22" fill="none" stroke="#818CF8" strokeOpacity="0.5" strokeWidth="4" />
            <circle cx="350" cy="90" r="22" fill="none" stroke="#818CF8" strokeOpacity="0.5" strokeWidth="4" />
          </>
        )}
        {arena.id === 'colossal_island' && (
          <>
            <rect width="460" height="180" fill="#172033" />
            <ellipse cx="94" cy="52" rx="46" ry="18" fill="#CBD5E1" stroke="#0E0E10" strokeWidth="2" />
            <ellipse cx="378" cy="46" rx="40" ry="15" fill="#94A3B8" stroke="#0E0E10" strokeWidth="2" />
            <path d="M84 114 Q142 54 234 66 Q326 76 376 112 Q336 156 232 152 Q128 148 84 114 Z" fill="#E6F0EC" stroke="#0E0E10" strokeWidth="2.5" />
            <polygon points="230,44 268,94 230,144 192,94" fill={arena.accentCss} stroke="#0E0E10" strokeWidth="2.5" />
            <polygon points="230,44 248,94 230,144 212,94" fill="#FFFFFF" fillOpacity="0.28" stroke="#0E0E10" strokeWidth="1.5" />
          </>
        )}
        {arena.id === 'columns_zone' && (
          <>
            <rect width="460" height="180" fill="#D5D8E0" />
            <path d="M0 144H460" stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="48" y="42" width="38" height="102" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="122" y="24" width="44" height="120" fill="#F8FAFC" stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="206" y="12" width="48" height="132" fill={arena.accentCss} stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="294" y="24" width="44" height="120" fill="#F8FAFC" stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="374" y="42" width="38" height="102" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="218" y="68" width="24" height="24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="3 2" />
          </>
        )}
      </svg>

      <div className="absolute inset-x-0 top-0 p-2.5 flex items-center justify-between gap-2 pointer-events-none">
        <span className="px-2 py-0.5 bg-[#0E0E10] text-[#FFFFFF] text-[10px] font-mono font-extrabold tracking-wider">
          0{arena.arenaIndex + 1} / 0{SPAWN_ARENAS.length}
        </span>
        <span className="px-2 py-0.5 border border-[#0E0E10] bg-[#FFFFFF] text-[#0E0E10] text-[10px] font-mono font-extrabold tabular-nums">
          {arena.difficultyBadge}
        </span>
      </div>
    </div>
  );
}

interface ArenaSelectorModalProps {
  progression: PlayerProgressionStore;
  accountLevel?: number;
  unseenKeys: Set<string>;
  lang: Language;
  t: (key: TranslationKey) => string;
  onSelectArena: (arenaId: SpawnArenaId) => void;
  onAcknowledgeKeys: (keys: string[]) => void;
  onLaunchArena?: () => void;
  onClose: () => void;
}

export function ArenaSelectorModal({
  progression,
  accountLevel,
  unseenKeys,
  lang,
  t,
  onSelectArena,
  onAcknowledgeKeys,
  onLaunchArena,
  onClose,
}: ArenaSelectorModalProps) {
  const effectiveLevel = accountLevel ?? progression.level;
  const [inspectedId, setInspectedId] = useState<SpawnArenaId>(progression.selectedArena);
  const [peek3D, setPeek3D] = useState(false);

  const inspected = useMemo(
    () => SPAWN_ARENAS.find((a) => a.id === inspectedId) ?? SPAWN_ARENAS[0],
    [inspectedId]
  );
  const unlocked = effectiveLevel >= inspected.unlockLevel;
  const active = progression.selectedArena === inspected.id;

  const handleInspect = (arena: SpawnArenaDef) => {
    setInspectedId(arena.id);
    const key = getUnlockKey('arena', arena.id);
    if (effectiveLevel >= arena.unlockLevel) {
      gameAudio.playUiSelect();
      onSelectArena(arena.id);
      onAcknowledgeKeys([key]);
    } else {
      gameAudio.playUiClick();
    }
  };

  return (
    <motion.div
      key="arena-atlas-backdrop"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={`fixed inset-0 z-40 flex items-end sm:items-center justify-center ${
        peek3D ? 'bg-transparent pointer-events-none' : 'bg-[#0E0E10]/25'
      } safe-modal-backdrop`}
      role="dialog"
      aria-modal="true"
      aria-label={t('arenaAtlasTitle')}
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 18, scale: 0.975 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className={`pointer-events-auto w-full ${
          peek3D ? 'max-w-lg' : 'max-w-4xl max-h-[92dvh] sm:max-h-[86dvh]'
        } flex flex-col bg-[#F7F7F5] text-[#0E0E10] border-[3px] border-[#0E0E10] chromatic-plinth overflow-hidden`}
      >
        <div className="h-2 w-full border-b-[2.5px] border-[#0E0E10] prism-spectrum-bar shrink-0" />

        {/* Header */}
        <header className="px-3.5 sm:px-6 py-2.5 sm:py-3.5 border-b-[2.5px] border-[#0E0E10] bg-[#ECECE8] flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 border-[2.5px] border-[#0E0E10] bg-[#0E0E10] text-[#FFFFFF] flex items-center justify-center shrink-0">
              <Compass size={18} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-xl font-extrabold tracking-tight text-[#0E0E10] leading-tight chromatic-title">
                {t('arenaAtlasTitle')}
              </h2>
              <p className="hidden xs:block text-[11px] font-mono text-[#52525B] leading-snug">
                {t('arenaAtlasSub')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                gameAudio.playUiClick();
                setPeek3D((v) => !v);
              }}
              aria-pressed={peek3D}
              className={`min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 border-[2.5px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_3px_0_#0E0E10] active:translate-y-[1px] text-[10px] sm:text-[11px] font-mono font-extrabold uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                peek3D ? 'bg-[#0E0E10] text-[#FFFFFF]' : 'bg-[#FFFFFF] hover:bg-[#F7F7F5] text-[#0E0E10]'
              }`}
            >
              <Eye size={14} />
              <span className="hidden xs:inline">{peek3D ? t('expandPanel') : t('peek3d')}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 sm:w-10 sm:h-10 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_3px_0_#0E0E10] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <UiIcon kind="close" size={16} />
            </button>
          </div>
        </header>

        {!peek3D && (
          <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[290px_1fr] lg:grid-rows-[1fr_auto] overflow-hidden">
            {/* Left Rail: 5 Arenas */}
            <aside className="shrink-0 border-b-[2.5px] lg:border-b-0 lg:border-r-[2.5px] border-[#0E0E10] bg-[#ECECE8]/65 p-2 sm:p-3 lg:p-4 overflow-x-auto lg:overflow-x-hidden lg:overflow-y-auto brutal-scroll">
              <div className="flex lg:flex-col gap-2 min-w-max lg:min-w-0">
                {SPAWN_ARENAS.map((arena) => {
                  const isUnlocked = effectiveLevel >= arena.unlockLevel;
                  const isEquipped = progression.selectedArena === arena.id;
                  const isSelected = inspected.id === arena.id;
                  const arenaKey = getUnlockKey('arena', arena.id);
                  const isUnseen = isUnlocked && unseenKeys.has(arenaKey);

                  return (
                    <button
                      key={arena.id}
                      type="button"
                      onClick={() => handleInspect(arena)}
                      className={`relative text-left p-2.5 border-[2.5px] transition-all flex items-center gap-2.5 min-w-[205px] lg:min-w-0 lg:w-full cursor-pointer ${
                        isSelected
                          ? 'bg-[#FFFFFF] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] ring-2 ring-[#0E0E10]'
                          : isUnlocked
                            ? 'bg-[#FFFFFF]/85 hover:bg-[#FFFFFF] border-[#0E0E10]/70 shadow-[0_2px_0_#0E0E10]'
                            : 'bg-[#E4E4E7] hover:bg-[#DCDCE0] border-[#71717A] text-[#52525B]'
                      }`}
                    >
                      <ArenaPreviewGlyph
                        arenaId={arena.id}
                        accentCss={arena.accentCss}
                        locked={!isUnlocked}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-extrabold text-[#0E0E10] truncate">
                            {arena.name}
                          </span>
                          {isUnseen && <NotifyBadge label="NEW" tone="amber" className="shrink-0" />}
                        </div>
                        <div className="text-[10.5px] font-mono font-bold text-[#52525B] tabular-nums truncate mt-0.5">
                          {isUnlocked
                            ? arena.difficultyBadge
                            : lang === 'fr'
                              ? `Palier ${arena.unlockTier} · ${arena.difficultyBadge}`
                              : `Tier ${arena.unlockTier} · ${arena.difficultyBadge}`}
                        </div>
                      </div>
                      {isEquipped && (
                        <span
                          className="w-2.5 h-2.5 border border-[#0E0E10] shrink-0"
                          style={{ backgroundColor: arena.accentCss }}
                          title={t('arenaEquippedBtn')}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Pane: Inspected Arena Tactical Dossier */}
            <ScrollArea className="flex-1 min-h-0" contentClassName="p-4 sm:p-6 pb-[max(2rem,env(safe-area-inset-bottom))] space-y-5" fadeColor="#F7F7F5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={inspected.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-5"
                >
                  <ArenaTopologyStage arena={inspected} unlocked={unlocked} />

                  {/* Title & Lore */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0E0E10]">
                        {inspected.name}
                      </h3>
                      <span
                        className="text-xs font-mono font-extrabold tabular-nums"
                        style={{ color: unlocked ? inspected.accentCss : '#52525B' }}
                      >
                        {inspected.difficultyBadge}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#27272A]">
                      {inspected.subtitle}
                    </p>
                    <p className="text-xs text-[#52525B] leading-relaxed">
                      {inspected.mechanicHint}
                    </p>
                  </div>

                  {/* Clean Architectural 3-Column Spec Grid (No pill clusters) */}
                  <div className="border-y-2 border-[#0E0E10]/15 py-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1 sm:pr-3 sm:border-r sm:border-[#0E0E10]/15">
                      <div className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B]">
                        {t('arenaPassiveTitle')}
                      </div>
                      <div className="text-xs font-bold text-[#0E0E10] leading-snug">
                        {inspected.passiveSummary}
                      </div>
                    </div>

                    <div className="space-y-1 sm:px-2 sm:border-r sm:border-[#0E0E10]/15">
                      <div className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B]">
                        {t('arenaEventTitle')}
                      </div>
                      <div className="text-xs font-bold text-[#0E0E10] leading-snug">
                        {inspected.eventLabel}
                      </div>
                    </div>

                    <div className="space-y-1 sm:pl-2">
                      <div className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B]">
                        {t('arenaYieldTitle')}
                      </div>
                      <div className="text-xs font-extrabold font-mono tabular-nums text-[#0E0E10]">
                        {inspected.difficultyBadge}
                      </div>
                      <div className="text-[11px] font-mono text-[#52525B]">
                        {inspected.unlockTier === 0
                          ? lang === 'fr'
                            ? 'Libre dès le départ'
                            : 'Open from start'
                          : lang === 'fr'
                            ? `Débloquée au Palier ${inspected.unlockTier}`
                            : `Unlocks at Tier ${inspected.unlockTier}`}
                      </div>
                    </div>
                  </div>

                  {/* Terrain Variables & Obstacle Collision Profile */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2 border-b-2 border-[#0E0E10]/10">
                    <div className="space-y-1">
                      <div className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B]">
                        {lang === 'fr' ? 'Variables de terrain' : 'Terrain variables'}
                      </div>
                      <div className="text-xs font-bold text-[#0E0E10] leading-snug">
                        {lang === 'fr' ? inspected.terrainVarsSummary : inspected.terrainVarsSummaryEn}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B]">
                        {lang === 'fr' ? 'Collisions & Décors' : 'Obstacles & Collision'}
                      </div>
                      <div className="text-xs font-bold text-[#0E0E10] leading-snug">
                        {lang === 'fr' ? inspected.collisionSummary : inspected.collisionSummaryEn}
                      </div>
                    </div>
                  </div>

                  {/* Native Enemy Roster */}
                  <div className="space-y-2">
                    <div className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B]">
                      {t('arenaBestiaryTitle')} ({inspected.enemyPool.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                      {inspected.enemyPool.map((kind) => {
                        const loc = localizeEnemyCatalogEntry(kind, lang);
                        return (
                          <div key={kind} className="flex items-start gap-2 text-xs">
                            <span
                              className="w-2 h-2 mt-1.5 border border-[#0E0E10] shrink-0"
                              style={{ backgroundColor: inspected.accentCss }}
                            />
                            <div className="min-w-0">
                              <span className="font-bold text-[#0E0E10]">{loc.description}</span>
                              <span className="text-[#52525B]"> — {loc.trait}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </ScrollArea>

            {/* Footer Action Strip */}
            <div className="lg:col-span-2 border-t-[2.5px] border-[#0E0E10] bg-[#ECECE8] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
              {!unlocked ? (
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#52525B]">
                  <Lock size={14} strokeWidth={2.5} />
                  <span>
                    {lang === 'fr'
                      ? `Débloquée au Palier ${inspected.unlockTier} — Accomplir les missions du Palier ${inspected.unlockTier}`
                      : `Unlocks at Tier ${inspected.unlockTier} — Complete Tier ${inspected.unlockTier} missions`}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#0E0E10]">
                  <Sparkles size={14} style={{ color: inspected.accentCss }} />
                  <span>
                    {active
                      ? lang === 'fr'
                        ? `${inspected.name} est prête en arrière-plan 3D.`
                        : `${inspected.name} is active on the 3D stage.`
                      : inspected.name}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 ml-auto">
                {unlocked && !active && (
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiSelect();
                      onSelectArena(inspected.id);
                      onAcknowledgeKeys([getUnlockKey('arena', inspected.id)]);
                    }}
                    className="min-h-[42px] px-4 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t('arenaEquipBtn')}
                  </button>
                )}

                {unlocked && active && (
                  <span className="min-h-[42px] px-3.5 bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0">
                    <Check size={14} strokeWidth={2.6} />
                    <span>{t('arenaEquippedBtn')}</span>
                  </span>
                )}

                {unlocked && onLaunchArena && (
                  <ChromeTiltButton
                    tiltDeg={6}
                    onClick={() => {
                      if (!active) {
                        onSelectArena(inspected.id);
                        onAcknowledgeKeys([getUnlockKey('arena', inspected.id)]);
                      }
                      onClose();
                      onLaunchArena();
                    }}
                    style={{ backgroundColor: inspected.accentCss }}
                    className="cta-prism-sweep min-h-[42px] px-4 text-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] text-xs font-extrabold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play size={13} fill="currentColor" />
                    <span>{t('arenaLaunchBtn')}</span>
                  </ChromeTiltButton>
                )}
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
