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
  size?: 'sm' | 'md' | 'lg';
}) {
  const resolved = size ?? (compact ? 'sm' : 'md');
  const w = resolved === 'sm' ? 38 : resolved === 'lg' ? 60 : 48;
  const h = resolved === 'sm' ? 30 : resolved === 'lg' ? 46 : 38;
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
            <rect width="48" height="38" fill="#E6E6E2" />
            <path d="M0 19H48M16 0V38M32 0V38M0 9.5H48M0 28.5H48" stroke="#0E0E10" strokeOpacity="0.16" strokeWidth="1" />
            <rect x="14" y="10" width="20" height="18" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2" />
            <rect x="20" y="15" width="8" height="8" fill={accentCss} stroke="#0E0E10" strokeWidth="1.5" />
          </>
        )}
        {arenaId === 'fog_desert' && (
          <>
            <rect width="48" height="38" fill="#E8DFD1" />
            <path d="M0 24 Q12 16 24 22 Q36 28 48 19 L48 38 L0 38 Z" fill={accentCss} fillOpacity="0.45" stroke="#0E0E10" strokeWidth="1.5" />
            <path d="M0 13 Q14 9 28 13 Q38 16 48 12" fill="none" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="2.2" />
            <path d="M4 30 Q20 26 44 31" fill="none" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.8" />
          </>
        )}
        {arenaId === 'columns_zone' && (
          <>
            <rect width="48" height="38" fill="#DCDCE0" />
            <path d="M0 29H48" stroke="#0E0E10" strokeOpacity="0.22" strokeWidth="1.5" />
            <rect x="5" y="10" width="8" height="22" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2" />
            <rect x="20" y="5" width="8" height="27" fill={accentCss} stroke="#0E0E10" strokeWidth="2" />
            <rect x="35" y="12" width="8" height="20" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2" />
          </>
        )}
        {arenaId === 'abyss' && (
          <>
            <rect width="48" height="38" fill="#07070D" />
            <circle cx="24" cy="19" r="13" fill={accentCss} fillOpacity="0.22" />
            <circle cx="24" cy="19" r="7" fill={accentCss} fillOpacity="0.55" />
            <path d="M24 6V32M11 19H37" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.2" />
            <rect x="20.5" y="15.5" width="7" height="7" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="1.2" />
          </>
        )}
        {arenaId === 'colossal_island' && (
          <>
            <rect width="48" height="38" fill="#1E293B" />
            <path d="M4,24 Q12,10 24,13 Q36,15 43,23 Q37,33 23,32 Q9,31 4,24 Z" fill="#E5E7EB" stroke="#0E0E10" strokeWidth="2" />
            <circle cx="23" cy="21" r="5" fill={accentCss} stroke="#0E0E10" strokeWidth="1.5" />
            <ellipse cx="11" cy="10" rx="5" ry="2.6" fill="#CBD5E1" stroke="#0E0E10" strokeWidth="1.3" />
          </>
        )}
      </svg>
      {locked && (
        <span className="absolute inset-0 bg-[#0E0E10]/50 flex items-center justify-center text-[#FFFFFF]">
          <Lock size={resolved === 'sm' ? 12 : 14} strokeWidth={2.5} />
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
            <rect width="460" height="180" fill="#ECECE7" />
            <g stroke="#0E0E10" strokeOpacity="0.12" strokeWidth="1">
              <path d="M0 30H460M0 60H460M0 90H460M0 120H460M0 150H460" />
              <path d="M46 0V180M92 0V180M138 0V180M184 0V180M230 0V180M276 0V180M322 0V180M368 0V180M414 0V180" />
            </g>
            <circle cx="230" cy="90" r="64" fill="none" stroke="#0E0E10" strokeOpacity="0.24" strokeDasharray="4 4" />
            <circle cx="230" cy="90" r="38" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2.5" />
            <polygon points="230,36 284,90 230,144 176,90" fill="none" stroke="#0E0E10" strokeWidth="2" />
            <rect x="212" y="72" width="36" height="36" fill={arena.accentCss} stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="223" y="83" width="14" height="14" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="1.5" />
            <path d="M36 90H176M284 90H424" stroke="#0E0E10" strokeOpacity="0.35" strokeWidth="1.5" />
          </>
        )}
        {arena.id === 'fog_desert' && (
          <>
            <defs>
              <linearGradient id="duneSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F5EFE4" />
                <stop offset="100%" stopColor="#DECBAE" />
              </linearGradient>
            </defs>
            <rect width="460" height="180" fill="url(#duneSky)" />
            <path d="M0 112 Q85 72 175 102 Q265 132 360 88 Q415 68 460 90 L460 180 L0 180 Z" fill="#D97706" fillOpacity="0.28" stroke="#0E0E10" strokeWidth="2" />
            <path d="M0 138 Q120 105 240 130 Q355 152 460 118 L460 180 L0 180 Z" fill="#B45309" fillOpacity="0.45" stroke="#0E0E10" strokeWidth="2" />
            <circle cx="230" cy="84" r="56" fill="#FFFFFF" fillOpacity="0.38" stroke="#0E0E10" strokeDasharray="6 4" strokeWidth="1.5" />
            <path d="M24 44 Q140 24 260 44 Q355 60 440 34" fill="none" stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="4" />
            <path d="M12 68 Q115 54 220 72 Q325 88 446 60" fill="none" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="3" />
            <rect x="218" y="72" width="24" height="24" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2.5" />
          </>
        )}
        {arena.id === 'columns_zone' && (
          <>
            <rect width="460" height="180" fill="#E0E2E7" />
            <path d="M0 144H460" stroke="#0E0E10" strokeWidth="2" />
            <path d="M40 144L140 106M420 144L320 106" stroke="#0E0E10" strokeOpacity="0.2" strokeWidth="1.5" />
            <circle cx="230" cy="94" r="68" fill="none" stroke="#0284C7" strokeOpacity="0.38" strokeWidth="2" strokeDasharray="5 4" />
            <rect x="48" y="42" width="38" height="102" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="122" y="24" width="44" height="120" fill="#F8FAFC" stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="206" y="14" width="48" height="130" fill="#0284C7" stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="294" y="24" width="44" height="120" fill="#F8FAFC" stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="374" y="42" width="38" height="102" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="218" y="74" width="24" height="24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="3 2" />
          </>
        )}
        {arena.id === 'abyss' && (
          <>
            <rect width="460" height="180" fill="#07070D" />
            <circle cx="230" cy="90" r="82" fill="#6D28D9" fillOpacity="0.14" />
            <circle cx="230" cy="90" r="52" fill="#6D28D9" fillOpacity="0.26" stroke="#A78BFA" strokeOpacity="0.45" strokeWidth="1.5" />
            <circle cx="230" cy="90" r="24" fill="#8B5CF6" fillOpacity="0.45" stroke="#EDE9FE" strokeWidth="1.5" />
            <path d="M230 14V166M80 90H380" stroke="#DDD6FE" strokeOpacity="0.32" strokeWidth="1.2" />
            <path d="M230 90L390 42M230 90L388 136M230 90L76 52" stroke="#C4B5FD" strokeOpacity="0.42" strokeWidth="1.5" strokeDasharray="4 3" />
            <rect x="217" y="77" width="26" height="26" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2" />
          </>
        )}
        {arena.id === 'colossal_island' && (
          <>
            <rect width="460" height="180" fill="#172033" />
            <circle cx="88" cy="48" r="26" fill="#059669" fillOpacity="0.25" />
            <ellipse cx="94" cy="52" rx="46" ry="18" fill="#CBD5E1" stroke="#0E0E10" strokeWidth="2" />
            <ellipse cx="378" cy="46" rx="40" ry="15" fill="#94A3B8" stroke="#0E0E10" strokeWidth="2" />
            <path d="M84 114 Q142 54 234 66 Q326 76 376 112 Q336 156 232 152 Q128 148 84 114 Z" fill="#F1F5F9" stroke="#0E0E10" strokeWidth="2.5" />
            <path d="M124 114 Q178 78 232 84 Q292 90 334 114" fill="none" stroke="#059669" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="5 4" />
            <circle cx="230" cy="108" r="18" fill={arena.accentCss} stroke="#0E0E10" strokeWidth="2.5" />
            <rect x="223" y="101" width="14" height="14" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="1.5" />
          </>
        )}
      </svg>

      <div className="absolute inset-x-0 top-0 p-2.5 flex items-center justify-between gap-2 pointer-events-none">
        <span className="px-2 py-0.5 bg-[#0E0E10] text-[#FFFFFF] text-[10px] font-mono font-extrabold tracking-wider">
          0{arena.arenaIndex + 1} / 0{SPAWN_ARENAS.length}
        </span>
        <span
          className={`px-2 py-0.5 border border-[#0E0E10] text-[10px] font-mono font-extrabold ${
            !unlocked
              ? 'bg-[#27272A] text-[#E4E4E7]'
              : 'bg-[#FFFFFF] text-[#0E0E10]'
          }`}
        >
          {!unlocked ? `LV.${arena.unlockLevel}` : `XP ${arena.accountXpPct}%`}
        </span>
      </div>
    </div>
  );
}

interface ArenaSelectorModalProps {
  progression: PlayerProgressionStore;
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
  unseenKeys,
  lang,
  t,
  onSelectArena,
  onAcknowledgeKeys,
  onLaunchArena,
  onClose,
}: ArenaSelectorModalProps) {
  const [inspectedId, setInspectedId] = useState<SpawnArenaId>(progression.selectedArena);
  const [peek3D, setPeek3D] = useState(false);

  const inspected = useMemo(
    () => SPAWN_ARENAS.find((a) => a.id === inspectedId) ?? SPAWN_ARENAS[0],
    [inspectedId]
  );
  const unlocked = progression.level >= inspected.unlockLevel;
  const active = progression.selectedArena === inspected.id;
  const levelsLeft = Math.max(0, inspected.unlockLevel - progression.level);

  const handleInspect = (arena: SpawnArenaDef) => {
    setInspectedId(arena.id);
    const key = getUnlockKey('arena', arena.id);
    if (progression.level >= arena.unlockLevel) {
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
              <h2 className="text-sm sm:text-xl font-extrabold tracking-tight text-[#0E0E10] truncate chromatic-title">
                {t('arenaAtlasTitle')}
              </h2>
              <p className="hidden xs:block text-[11px] font-mono text-[#52525B] truncate">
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
                  const isUnlocked = progression.level >= arena.unlockLevel;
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
                            ? `XP ${arena.accountXpPct}% · ${arena.difficultyBadge.split('·')[0].trim()}`
                            : `Lv. ${arena.unlockLevel}`}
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
            <ScrollArea className="flex-1 min-h-0" contentClassName="p-4 sm:p-6 space-y-5" fadeColor="#F7F7F5">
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
                        XP ×{inspected.accountXpMult} ({inspected.accountXpPct}%)
                      </div>
                      <div className="text-[11px] font-mono text-[#52525B]">
                        {unlocked
                          ? lang === 'fr'
                            ? 'Biome débloqué'
                            : 'Biome unlocked'
                          : t('arenaLockedHint').replace('{n}', String(inspected.unlockLevel))}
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
                      ? `Débloquée au niveau ${inspected.unlockLevel} (encore ${levelsLeft} niveau${levelsLeft > 1 ? 'x' : ''})`
                      : `Unlocks at level ${inspected.unlockLevel} (${levelsLeft} level${levelsLeft > 1 ? 's' : ''} remaining)`}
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
