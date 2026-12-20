import { AnimatePresence, motion } from 'motion/react';
import { Check, Compass, Eye, Lock, Play, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { localizeEnemyCatalogEntry } from '../game/catalog';
import type { Language, TranslationKey } from '../game/i18n';
import { SPAWN_ARENAS, getUnlockKey, type SpawnArenaDef } from '../game/progression';
import { gameAudio } from '../game/sound';
import type { PlayerProgressionStore, SpawnArenaId } from '../game/types';
import { GAME_VERSION } from '../game/version';
import { ChromeTiltButton } from './ChromeTiltCard';
import { ArenaEmblemIcon } from './MissionGlyphs';
import { UiIcon } from './MonolithIcons';
import { NotifyBadge, ScrollArea } from './ScrollArea';

const ARENA_SCENE_BASE = `${import.meta.env.BASE_URL}assets/arenas/`;
const ARENA_SCENE_VER = `?v=${GAME_VERSION}`;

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
  const w = resolved === 'xs' ? 28 : resolved === 'sm' ? 38 : resolved === 'lg' ? 56 : 44;
  const h = resolved === 'xs' ? 28 : resolved === 'sm' ? 38 : resolved === 'lg' ? 56 : 44;
  const iconSize = resolved === 'xs' ? 22 : resolved === 'sm' ? 30 : resolved === 'lg' ? 46 : 36;
  return (
    <div
      style={{ width: w, height: h, backgroundColor: `${accentCss}18` }}
      className={`relative shrink-0 border-2 border-[#0E0E10] overflow-hidden flex items-center justify-center ${
        locked ? 'grayscale opacity-75' : ''
      }`}
    >
      <ArenaEmblemIcon arenaId={arenaId} size={iconSize} />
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
      className={`relative w-full h-[108px] sm:h-[158px] border-[2.5px] border-[#0E0E10] overflow-hidden bg-[#161C2C] ${
        unlocked ? '' : 'grayscale-[0.7]'
      }`}
    >
      <img
        src={`${ARENA_SCENE_BASE}${arena.id}.jpg${ARENA_SCENE_VER}`}
        alt={arena.name}
        draggable={false}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-center block select-none"
      />
      <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#0E0E10]/55 to-transparent pointer-events-none" />

      <div className="absolute inset-x-0 top-0 p-2 flex items-center justify-between gap-2 pointer-events-none">
        <span className="px-2 py-0.5 bg-[#0E0E10]/90 text-[#FFFFFF] text-[10px] font-mono font-extrabold tracking-wider">
          0{arena.arenaIndex + 1} / 0{SPAWN_ARENAS.length}
        </span>
        <span className="px-2 py-0.5 border border-[#0E0E10] bg-[#FFFFFF]/95 text-[#0E0E10] text-[10px] font-mono font-extrabold tabular-nums">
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
            <aside className="shrink-0 border-b-[2.5px] lg:border-b-0 lg:border-r-[2.5px] border-[#0E0E10] bg-[#ECECE8]/65 p-1.5 sm:p-2.5 lg:p-3.5 overflow-x-auto lg:overflow-x-hidden lg:overflow-y-auto brutal-scroll">
              <div className="flex lg:flex-col gap-1.5 sm:gap-2 min-w-max lg:min-w-0">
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
                      className={`relative text-left p-1.5 sm:p-2 border-[2.5px] transition-all flex items-center gap-2 min-w-[152px] sm:min-w-[190px] lg:min-w-0 lg:w-full cursor-pointer ${
                        isSelected
                          ? 'bg-[#FFFFFF] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] ring-2 ring-[#0E0E10]'
                          : isUnlocked
                            ? 'bg-[#FFFFFF]/85 hover:bg-[#FFFFFF] border-[#0E0E10]/70 shadow-[0_2px_0_#0E0E10]'
                            : 'bg-[#E4E4E7] hover:bg-[#DCDCE0] border-[#71717A] text-[#52525B]'
                      }`}
                    >
                      <ArenaPreviewGlyph
                        arenaId={arena.id}
                        accentCss={arena.accentCss}
                        locked={!isUnlocked}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] sm:text-xs font-extrabold text-[#0E0E10] truncate">
                            {arena.name}
                          </span>
                          {isUnseen && <NotifyBadge label="NEW" tone="amber" className="shrink-0" />}
                        </div>
                        <div className="text-[10px] font-mono font-bold text-[#52525B] tabular-nums truncate">
                          {isUnlocked
                            ? arena.difficultyBadge
                            : lang === 'fr'
                              ? `P.${arena.unlockTier} · ${arena.difficultyBadge}`
                              : `T.${arena.unlockTier} · ${arena.difficultyBadge}`}
                        </div>
                      </div>
                      {isEquipped && (
                        <span
                          className="w-2 h-2 border border-[#0E0E10] shrink-0"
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
            <ScrollArea className="flex-1 min-h-0" contentClassName="p-2.5 sm:p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-2.5 sm:space-y-3.5" fadeColor="#F7F7F5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={inspected.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-2.5 sm:space-y-3.5"
                >
                  <ArenaTopologyStage arena={inspected} unlocked={unlocked} />

                  {/* Title & Lore */}
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-base sm:text-xl font-extrabold tracking-tight text-[#0E0E10] leading-tight">
                        {inspected.name}
                      </h3>
                      <span
                        className="text-[11px] font-mono font-extrabold tabular-nums"
                        style={{ color: unlocked ? inspected.accentCss : '#52525B' }}
                      >
                        {inspected.difficultyBadge}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-[#27272A] leading-snug">
                      {inspected.subtitle}
                    </p>
                    <p className="text-[11px] sm:text-xs text-[#52525B] leading-snug">
                      {inspected.mechanicHint}
                    </p>
                  </div>

                  {/* Compact Architectural 3-Column Spec Grid */}
                  <div className="border-y-2 border-[#0E0E10]/15 py-2 sm:py-2.5 grid grid-cols-3 gap-2 sm:gap-3">
                    <div className="space-y-0.5 pr-1.5 border-r border-[#0E0E10]/15">
                      <div className="text-[9px] sm:text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B] truncate">
                        {t('arenaPassiveTitle')}
                      </div>
                      <div className="text-[10.5px] sm:text-xs font-bold text-[#0E0E10] leading-tight">
                        {inspected.passiveSummary}
                      </div>
                    </div>

                    <div className="space-y-0.5 px-1 border-r border-[#0E0E10]/15">
                      <div className="text-[9px] sm:text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B] truncate">
                        {t('arenaEventTitle')}
                      </div>
                      <div className="text-[10.5px] sm:text-xs font-bold text-[#0E0E10] leading-tight">
                        {inspected.eventLabel}
                      </div>
                    </div>

                    <div className="space-y-0.5 pl-1">
                      <div className="text-[9px] sm:text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B] truncate">
                        {t('arenaYieldTitle')}
                      </div>
                      <div className="text-[10.5px] sm:text-xs font-extrabold font-mono tabular-nums text-[#0E0E10] leading-tight">
                        {inspected.difficultyBadge}
                      </div>
                      <div className="text-[9.5px] sm:text-[10.5px] font-mono text-[#52525B] leading-tight">
                        {inspected.unlockTier === 0
                          ? lang === 'fr'
                            ? 'Libre'
                            : 'Open'
                          : lang === 'fr'
                            ? `Palier ${inspected.unlockTier}`
                            : `Tier ${inspected.unlockTier}`}
                      </div>
                    </div>
                  </div>

                  {/* Terrain Variables & Obstacle Collision Profile */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2.5 pb-1.5 border-b-2 border-[#0E0E10]/10">
                    <div className="space-y-0.5">
                      <div className="text-[9px] sm:text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B]">
                        {lang === 'fr' ? 'Variables de terrain' : 'Terrain variables'}
                      </div>
                      <div className="text-[10.5px] sm:text-xs font-bold text-[#0E0E10] leading-tight">
                        {lang === 'fr' ? inspected.terrainVarsSummary : inspected.terrainVarsSummaryEn}
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-[9px] sm:text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B]">
                        {lang === 'fr' ? 'Collisions & Décors' : 'Obstacles & Collision'}
                      </div>
                      <div className="text-[10.5px] sm:text-xs font-bold text-[#0E0E10] leading-tight">
                        {lang === 'fr' ? inspected.collisionSummary : inspected.collisionSummaryEn}
                      </div>
                    </div>
                  </div>

                  {/* Native Enemy Roster */}
                  <div className="space-y-1">
                    <div className="text-[9px] sm:text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B]">
                      {t('arenaBestiaryTitle')} ({inspected.enemyPool.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1">
                      {inspected.enemyPool.map((kind) => {
                        const loc = localizeEnemyCatalogEntry(kind, lang);
                        return (
                          <div key={kind} className="flex items-start gap-1.5 text-[10.5px] sm:text-xs leading-tight">
                            <span
                              className="w-1.5 h-1.5 mt-1 border border-[#0E0E10] shrink-0"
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
            <div className="lg:col-span-2 border-t-[2.5px] border-[#0E0E10] bg-[#ECECE8] px-3 sm:px-6 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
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
