import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Database,
  Gauge,
  Play,
  Shield,
  Sliders,
  Sparkles,
  Swords,
  Timer,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { PASSIVE_DEFS, PASSIVE_ORDER, WEAPON_DEFS, WEAPON_ORDER, localizePassiveDef } from '../game/catalog';
import {
  estimateDailyFirebaseQuota,
  getFirebaseQuotaSnapshot,
  type FirebaseQuotaSnapshot,
} from '../game/firebaseQuota';
import { useTranslation } from '../game/i18n';
import { SPAWN_ARENAS, getLocalizedArenaDef } from '../game/progression';
import { PassiveId, SpawnArenaId, WeaponId } from '../game/types';
import { getWeaponBaseText } from '../game/weaponLocalization';

export interface CustomDebugRunConfig {
  arenaId: SpawnArenaId;
  startingWeapon: WeaponId;
  startLevel: number;
  startMinute: number;
  gameSpeed: number;
  godMode: boolean;
}

export interface DebugRenderStats {
  fps: number;
  frameMs: number;
  effectiveDpr: number;
  dynamicScale: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  qualityPreset: string;
  canvasWidth?: number;
  canvasHeight?: number;
  shadowsActive?: boolean;
  postFxActive?: boolean;
  isSoftwareGl?: boolean;
  gpuRenderer?: string;
}

interface DebugPanelModalProps {
  open: boolean;
  onClose: () => void;
  inRun: boolean;
  currentSpeed: number;
  godMode: boolean;
  initialArenaId: SpawnArenaId;
  initialWeaponId: WeaponId;
  onChangeGameSpeed: (speed: number) => void;
  onToggleGodMode: () => void;
  onLaunchCustomRun: (config: CustomDebugRunConfig) => void;
  onGrantAccountMax: () => void;
  onGrantMaxMerits: () => void;
  onUnlockAllCodex: () => void;
  onQueueCards: (count: number) => void;
  onGrantWeapon: (id: WeaponId, toMax: boolean) => void;
  onGrantPassive: (id: PassiveId) => void;
  onFullHeal: () => void;
  onAdvanceMinutes: (deltaMin: number) => void;
  onSpawnBoss: () => void;
  onTriggerSpecialWave: () => void;
  onClearEnemies: () => void;
  getRenderStats?: () => DebugRenderStats;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2, 3, 4, 6, 8, 10] as const;
const LEVEL_PRESETS = [1, 15, 30, 45, 60] as const;
const MINUTE_PRESETS = [0, 3, 5, 8, 10, 14] as const;

export const DebugPanelModal: React.FC<DebugPanelModalProps> = ({
  open,
  onClose,
  inRun,
  currentSpeed,
  godMode,
  initialArenaId,
  initialWeaponId,
  onChangeGameSpeed,
  onToggleGodMode,
  onLaunchCustomRun,
  onGrantAccountMax,
  onGrantMaxMerits,
  onUnlockAllCodex,
  onQueueCards,
  onGrantWeapon,
  onGrantPassive,
  onFullHeal,
  onAdvanceMinutes,
  onSpawnBoss,
  onTriggerSpecialWave,
  onClearEnemies,
  getRenderStats,
}) => {
  const { lang } = useTranslation();
  const isFr = lang === 'fr';
  const numLoc = isFr ? 'fr-FR' : 'en-US';

  const [tab, setTab] = useState<'custom' | 'give' | 'perf_quota'>('custom');
  const [arenaId, setArenaId] = useState<SpawnArenaId>(initialArenaId);
  const [startingWeapon, setStartingWeapon] = useState<WeaponId>(initialWeaponId);
  const [startLevel, setStartLevel] = useState<number>(45);
  const [startMinute, setStartMinute] = useState<number>(0);
  const [customSpeed, setCustomSpeed] = useState<number>(currentSpeed || 1);
  const [customGodMode, setCustomGodMode] = useState<boolean>(godMode);

  const [giveWeaponId, setGiveWeaponId] = useState<WeaponId>('pendulum');
  const [givePassiveId, setGivePassiveId] = useState<PassiveId>(PASSIVE_ORDER[0]);

  // Perf & Quota telemetry state
  const [liveRenderStats, setLiveRenderStats] = useState<DebugRenderStats | null>(null);
  const [liveQuotaSnap, setLiveQuotaSnap] = useState<FirebaseQuotaSnapshot>(() => getFirebaseQuotaSnapshot());

  // Quota Estimator input state
  const [estDau, setEstDau] = useState<number>(50);
  const [estRunsPerUser, setEstRunsPerUser] = useState<number>(4);
  const [estCoopShare, setEstCoopShare] = useState<number>(0.35);
  const [estLobbyMin, setEstLobbyMin] = useState<number>(2.5);
  const [estPartySize, setEstPartySize] = useState<number>(3);

  const getRenderStatsRef = useRef(getRenderStats);
  getRenderStatsRef.current = getRenderStats;

  // Poll live 3D & Firebase stats when modal is open and on perf_quota tab
  useEffect(() => {
    if (!open || tab !== 'perf_quota') return;
    const update = () => {
      if (getRenderStatsRef.current) setLiveRenderStats(getRenderStatsRef.current());
      setLiveQuotaSnap(getFirebaseQuotaSnapshot());
    };
    update();
    const interval = window.setInterval(update, 450);
    return () => window.clearInterval(interval);
  }, [open, tab]);

  const optimizedProjection = estimateDailyFirebaseQuota({
    dailyActiveUsers: estDau,
    avgRunsPerUser: estRunsPerUser,
    coopShare: estCoopShare,
    avgCoopLobbyMin: estLobbyMin,
    avgPartySize: estPartySize,
    useLegacyPolling: false,
  });

  const legacyProjection = estimateDailyFirebaseQuota({
    dailyActiveUsers: estDau,
    avgRunsPerUser: estRunsPerUser,
    coopShare: estCoopShare,
    avgCoopLobbyMin: estLobbyMin,
    avgPartySize: estPartySize,
    useLegacyPolling: true,
  });

  const handleLaunch = () => {
    const safeLevel = Math.max(1, Math.min(75, Math.round(startLevel) || 1));
    const safeMinute = Math.max(0, Math.min(60, Number(startMinute) || 0));
    onLaunchCustomRun({
      arenaId,
      startingWeapon,
      startLevel: safeLevel,
      startMinute: safeMinute,
      gameSpeed: customSpeed,
      godMode: customGodMode,
    });
  };

  const selectedArenaLoc = getLocalizedArenaDef(arenaId, lang);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="debug-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-[#0E0E10]/65"
          onClick={onClose}
        >
          <motion.div
            key="debug-modal-panel"
            initial={{ opacity: 0, y: 16, scale: 0.965 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.975 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#F5F4F0] text-[#0E0E10] border-[2.5px] border-[#0E0E10] shadow-[0_6px_0_#0E0E10] rounded-none overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b-[2.5px] border-[#0E0E10] bg-[#ECECE8]">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sliders className="w-4 h-4 text-[#0E0E10] shrink-0" />
                <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-[#0E0E10] leading-snug py-0.5 truncate">
                  {isFr ? 'Debug & Partie Custom' : 'Debug & Custom Match'}
                </h2>
                <span className="text-[11px] font-mono font-bold text-[#52525B] whitespace-nowrap shrink-0">
                  · Ctrl+Alt+S
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={isFr ? 'Fermer le panneau debug' : 'Close debug panel'}
                className="w-8 h-8 flex items-center justify-center bg-[#FFFFFF] text-[#0E0E10] border-2 border-[#0E0E10] hover:bg-[#0E0E10] hover:text-[#FFFFFF] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sandbox Isolation Warning Banner */}
            <div className="px-4 py-2.5 bg-[#FEF3C7] border-b-2 border-[#0E0E10] text-[#78350F] flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
              <div className="text-[11px] leading-relaxed">
                {isFr ? (
                  <>
                    <span className="font-bold">Mode Sandbox / Debug actif :</span> votre compte en ligne est temporairement déconnecté et anonymisé pour protéger le classement.{' '}
                    <span className="font-semibold">Rechargez la page (F5)</span> pour quitter le debug, annuler tous les dons et reconnecter votre compte.
                  </>
                ) : (
                  <>
                    <span className="font-bold">Sandbox / Debug mode active:</span> your online account is temporarily disconnected and anonymized to protect leaderboard integrity.{' '}
                    <span className="font-semibold">Reload the page (F5)</span> to exit debug mode, revert grants, and reconnect your account.
                  </>
                )}
              </div>
            </div>

            {/* Segmented Tab Bar */}
            <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-[#ECECE8] border-b-[2.5px] border-[#0E0E10]">
              <button
                type="button"
                onClick={() => setTab('custom')}
                className={`relative overflow-hidden py-2 px-2 text-xs font-mono font-extrabold uppercase tracking-wide border-2 transition-colors whitespace-nowrap cursor-pointer text-center ${
                  tab === 'custom'
                    ? 'text-[#FFFFFF] border-[#0E0E10]'
                    : 'bg-[#FFFFFF] text-[#0E0E10] border-[#0E0E10]/30 hover:border-[#0E0E10]'
                }`}
              >
                {tab === 'custom' && (
                  <motion.span
                    layoutId="debug-tab-active"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 bg-[#0E0E10]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">
                  {isFr ? 'Partie Custom' : 'Custom Run'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab('give')}
                className={`relative overflow-hidden py-2 px-2 text-xs font-mono font-extrabold uppercase tracking-wide border-2 transition-colors whitespace-nowrap cursor-pointer text-center ${
                  tab === 'give'
                    ? 'text-[#FFFFFF] border-[#0E0E10]'
                    : 'bg-[#FFFFFF] text-[#0E0E10] border-[#0E0E10]/30 hover:border-[#0E0E10]'
                }`}
              >
                {tab === 'give' && (
                  <motion.span
                    layoutId="debug-tab-active"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 bg-[#0E0E10]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">
                  {isFr ? 'Give & Outils' : 'Give & Tools'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab('perf_quota')}
                className={`relative overflow-hidden py-2 px-2 text-xs font-mono font-extrabold uppercase tracking-wide border-2 transition-colors whitespace-nowrap cursor-pointer text-center ${
                  tab === 'perf_quota'
                    ? 'text-[#FFFFFF] border-[#0E0E10]'
                    : 'bg-[#FFFFFF] text-[#0E0E10] border-[#0E0E10]/30 hover:border-[#0E0E10]'
                }`}
              >
                {tab === 'perf_quota' && (
                  <motion.span
                    layoutId="debug-tab-active"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 bg-[#0E0E10]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 flex items-center justify-center gap-1">
                  <Activity className="w-3 h-3 shrink-0" />
                  <span>{isFr ? 'Perf & Quotas' : 'Perf & Quotas'}</span>
                </span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <AnimatePresence mode="wait">
                {tab === 'custom' ? (
                  <motion.div
                    key="debug-custom"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    {/* Arena / Map Selection */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#0E0E10]">
                        <span>{isFr ? 'Map / Arène' : 'Map / Arena'}</span>
                        <span className="font-mono text-[11px] text-[#52525B] tabular-nums">
                          {selectedArenaLoc.difficultyBadge}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {SPAWN_ARENAS.map((arena) => {
                          const loc = getLocalizedArenaDef(arena.id, lang);
                          const active = arenaId === arena.id;
                          return (
                            <button
                              key={arena.id}
                              type="button"
                              onClick={() => setArenaId(arena.id)}
                              className={`px-3 py-2 text-left text-xs border-2 transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#0E0E10] text-[#FFFFFF] border-[#0E0E10] font-bold shadow-[0_2px_0_#D97706]'
                                  : 'bg-[#FFFFFF] text-[#0E0E10] border-[#0E0E10]/30 hover:border-[#0E0E10]'
                              }`}
                            >
                              <div className="leading-snug font-semibold">{loc.name}</div>
                              <div className={`text-[10px] font-mono leading-snug tabular-nums ${active ? 'text-[#FDE68A]' : 'text-[#52525B]'}`}>
                                {loc.difficultyBadge}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Starting Weapon */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-extrabold text-[#0E0E10]">
                        {isFr ? 'Arme primaire de départ' : 'Starting primary weapon'}
                      </label>
                      <select
                        value={startingWeapon}
                        onChange={(e) => setStartingWeapon(e.target.value as WeaponId)}
                        className="w-full px-3 py-2 text-xs bg-[#FFFFFF] border-2 border-[#0E0E10] text-[#0E0E10] focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      >
                        {WEAPON_ORDER.map((wid) => {
                          const wText = getWeaponBaseText(WEAPON_DEFS[wid], lang);
                          return (
                            <option key={wid} value={wid}>
                              {wText.shortName} — {wText.title}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {/* Starting Level (triggers sequential card picks!) */}
                    <div className="space-y-2 pt-2 border-t-2 border-[#0E0E10]/15">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-[#0E0E10]">
                          {isFr ? 'Niveau de départ' : 'Starting level'}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-[#52525B] font-mono tabular-nums">
                            {startLevel > 1
                              ? isFr
                                ? `${startLevel} cartes d’affilée`
                                : `${startLevel} cards in a row`
                              : isFr
                                ? 'Départ standard'
                                : 'Standard start'}
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={75}
                            value={startLevel}
                            onChange={(e) =>
                              setStartLevel(Math.max(1, Math.min(75, Number(e.target.value) || 1)))
                            }
                            className="w-16 px-2 py-1 text-xs font-mono tabular-nums text-right bg-[#FFFFFF] border-2 border-[#0E0E10]"
                          />
                        </div>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={75}
                        value={startLevel}
                        onChange={(e) => setStartLevel(Number(e.target.value))}
                        className="w-full accent-[#0E0E10] cursor-pointer"
                      />
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {LEVEL_PRESETS.map((lv) => (
                          <button
                            key={lv}
                            type="button"
                            onClick={() => setStartLevel(lv)}
                            className={`px-2.5 py-1 text-[11px] font-mono tabular-nums border-2 cursor-pointer transition-colors ${
                              startLevel === lv
                                ? 'bg-[#0E0E10] text-[#FFFFFF] border-[#0E0E10] font-bold'
                                : 'bg-[#FFFFFF] text-[#0E0E10] border-[#0E0E10]/30 hover:border-[#0E0E10]'
                            }`}
                          >
                            {isFr ? 'Niv.' : 'Lv.'} {lv}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Starting Minute */}
                    <div className="space-y-2 pt-2 border-t-2 border-[#0E0E10]/15">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-[#0E0E10]">
                          {isFr ? 'Minute de jeu' : 'Starting minute'}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-[#52525B] font-mono tabular-nums">
                            {startMinute >= 9
                              ? isFr
                                ? 'Director adaptatif actif'
                                : 'Adaptive director active'
                              : isFr
                                ? 'Scaling normal'
                                : 'Standard scaling'}
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={60}
                            value={startMinute}
                            onChange={(e) =>
                              setStartMinute(Math.max(0, Math.min(60, Number(e.target.value) || 0)))
                            }
                            className="w-16 px-2 py-1 text-xs font-mono tabular-nums text-right bg-[#FFFFFF] border-2 border-[#0E0E10]"
                          />
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={40}
                        value={Math.min(40, startMinute)}
                        onChange={(e) => setStartMinute(Number(e.target.value))}
                        className="w-full accent-[#0E0E10] cursor-pointer"
                      />
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {MINUTE_PRESETS.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setStartMinute(m)}
                            className={`px-2.5 py-1 text-[11px] font-mono tabular-nums border-2 cursor-pointer transition-colors ${
                              startMinute === m
                                ? 'bg-[#0E0E10] text-[#FFFFFF] border-[#0E0E10] font-bold'
                                : 'bg-[#FFFFFF] text-[#0E0E10] border-[#0E0E10]/30 hover:border-[#0E0E10]'
                            }`}
                          >
                            {m} min
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Game Speed + God Mode */}
                    <div className="space-y-2 pt-2 border-t-2 border-[#0E0E10]/15">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-[#0E0E10]">
                          {isFr ? 'Vitesse de jeu' : 'Game speed'}
                        </span>
                        <span className="text-xs font-mono font-bold tabular-nums text-[#0E0E10]">
                          ×{customSpeed}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 sm:grid-cols-9 gap-1">
                        {SPEED_OPTIONS.map((spd) => (
                          <button
                            key={spd}
                            type="button"
                            onClick={() => setCustomSpeed(spd)}
                            className={`py-1.5 text-xs font-mono tabular-nums border-2 cursor-pointer transition-colors ${
                              customSpeed === spd
                                ? 'bg-[#0E0E10] text-[#FFFFFF] border-[#0E0E10] font-bold'
                                : 'bg-[#FFFFFF] text-[#0E0E10] border-[#0E0E10]/30 hover:border-[#0E0E10]'
                            }`}
                          >
                            ×{spd}
                          </button>
                        ))}
                      </div>

                      <label className="flex items-center justify-between pt-2 cursor-pointer select-none">
                        <span className="text-xs text-[#0E0E10] font-semibold">
                          {isFr
                            ? 'Activer l’invincibilité (God Mode)'
                            : 'Enable invincibility (God Mode)'}
                        </span>
                        <input
                          type="checkbox"
                          checked={customGodMode}
                          onChange={(e) => setCustomGodMode(e.target.checked)}
                          className="w-4 h-4 accent-[#0E0E10] cursor-pointer"
                        />
                      </label>
                    </div>

                    {/* Primary Launch CTA */}
                    <button
                      type="button"
                      onClick={handleLaunch}
                      className="w-full py-3 px-4 bg-[#0E0E10] hover:bg-[#27272A] text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_3px_0_#D97706] text-xs font-mono font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>
                        {isFr ? 'Démarrer la partie custom' : 'Start custom run'}
                        {startLevel > 1
                          ? isFr
                            ? ` (${startLevel} cartes)`
                            : ` (${startLevel} cards)`
                          : ''}
                      </span>
                    </button>
                  </motion.div>
                ) : tab === 'give' ? (
                  <motion.div
                    key="debug-give"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    {/* Account / Meta Gives */}
                    <div className="space-y-2">
                      <div className="text-xs font-extrabold text-[#0E0E10]">
                        {isFr ? 'Progression & Compte' : 'Progression & Account'}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={onGrantAccountMax}
                          className="px-3 py-2.5 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] text-xs font-bold text-left transition-colors cursor-pointer"
                        >
                          {isFr ? 'Niv. 100 & Skins' : 'Lv. 100 & Skins'}
                        </button>
                        <button
                          type="button"
                          onClick={onGrantMaxMerits}
                          className="px-3 py-2.5 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] text-xs font-bold text-left transition-colors cursor-pointer"
                        >
                          {isFr ? 'Max Mérites' : 'Max Merits'}
                        </button>
                        <button
                          type="button"
                          onClick={onUnlockAllCodex}
                          className="px-3 py-2.5 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] text-xs font-bold text-left transition-colors cursor-pointer"
                        >
                          {isFr ? 'Tout le Codex' : 'Unlock Codex'}
                        </button>
                      </div>
                    </div>

                    {/* Live Run Tools */}
                    <div className="space-y-3 pt-2 border-t-2 border-[#0E0E10]/15">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-[#0E0E10]">
                          {isFr ? 'En partie (en direct)' : 'In-run (live)'}
                        </span>
                        {!inRun && (
                          <span className="text-[11px] text-[#52525B]">
                            {isFr
                              ? 'Lance une partie pour utiliser ces outils'
                              : 'Start a run to use these tools'}
                          </span>
                        )}
                      </div>

                      {/* Live Speed */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-[#52525B]">
                          <span>{isFr ? 'Vitesse de jeu actuelle' : 'Current game speed'}</span>
                          <span className="font-mono tabular-nums font-bold text-[#0E0E10]">×{currentSpeed}</span>
                        </div>
                        <div className="grid grid-cols-5 sm:grid-cols-9 gap-1">
                          {SPEED_OPTIONS.map((spd) => (
                            <button
                              key={spd}
                              type="button"
                              onClick={() => onChangeGameSpeed(spd)}
                              className={`py-1.5 text-xs font-mono tabular-nums border-2 cursor-pointer transition-colors ${
                                currentSpeed === spd
                                  ? 'bg-[#0E0E10] text-[#FFFFFF] border-[#0E0E10] font-bold'
                                  : 'bg-[#FFFFFF] text-[#0E0E10] border-[#0E0E10]/30 hover:border-[#0E0E10]'
                              }`}
                            >
                              ×{spd}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Quick Card Gives & God Mode */}
                      <div className={`grid grid-cols-2 sm:grid-cols-4 gap-1.5 ${!inRun ? 'opacity-45 pointer-events-none' : ''}`}>
                        <button
                          type="button"
                          onClick={() => onQueueCards(1)}
                          className="px-2.5 py-2 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10]/40 hover:border-[#0E0E10] text-xs font-mono font-bold cursor-pointer transition-colors"
                        >
                          {isFr ? '+1 Carte' : '+1 Card'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onQueueCards(5)}
                          className="px-2.5 py-2 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10]/40 hover:border-[#0E0E10] text-xs font-mono font-bold cursor-pointer transition-colors"
                        >
                          {isFr ? '+5 Cartes' : '+5 Cards'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onQueueCards(10)}
                          className="px-2.5 py-2 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10]/40 hover:border-[#0E0E10] text-xs font-mono font-bold cursor-pointer transition-colors"
                        >
                          {isFr ? '+10 Cartes' : '+10 Cards'}
                        </button>
                        <button
                          type="button"
                          onClick={onFullHeal}
                          className="px-2.5 py-2 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10]/40 hover:border-[#0E0E10] text-xs font-bold cursor-pointer transition-colors"
                        >
                          {isFr ? 'Soin 100%' : 'Full Heal'}
                        </button>
                      </div>

                      {/* God Mode Toggle */}
                      <div className={!inRun ? 'opacity-45 pointer-events-none' : ''}>
                        <button
                          type="button"
                          onClick={onToggleGodMode}
                          className={`w-full py-2 px-3 border-2 text-xs font-bold flex items-center justify-between cursor-pointer transition-colors ${
                            godMode
                              ? 'bg-[#0E0E10] text-[#FFFFFF] border-[#0E0E10]'
                              : 'bg-[#FFFFFF] text-[#0E0E10] border-[#0E0E10]/40 hover:border-[#0E0E10]'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <Shield className="w-3.5 h-3.5" />
                            {isFr ? 'Invincibilité (God Mode)' : 'Invincibility (God Mode)'}
                          </span>
                          <span className="font-mono text-[11px]">
                            {godMode ? (isFr ? 'ACTIF' : 'ON') : isFr ? 'INACTIF' : 'OFF'}
                          </span>
                        </button>
                      </div>

                      {/* Give Specific Weapon */}
                      <div className={`space-y-1.5 ${!inRun ? 'opacity-45 pointer-events-none' : ''}`}>
                        <div className="text-[11px] font-bold text-[#52525B]">
                          {isFr ? 'Donner une arme' : 'Give Weapon'}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={giveWeaponId}
                            onChange={(e) => setGiveWeaponId(e.target.value as WeaponId)}
                            className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-[#FFFFFF] border-2 border-[#0E0E10] text-[#0E0E10]"
                          >
                            {WEAPON_ORDER.map((wid) => {
                              const wText = getWeaponBaseText(WEAPON_DEFS[wid], lang);
                              return (
                                <option key={wid} value={wid}>
                                  {wText.shortName} — {wText.title}
                                </option>
                              );
                            })}
                          </select>
                          <button
                            type="button"
                            onClick={() => onGrantWeapon(giveWeaponId, false)}
                            className="px-3 py-2 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                          >
                            {isFr ? '+1 Rang' : '+1 Rank'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onGrantWeapon(giveWeaponId, true)}
                            className="px-3 py-2 bg-[#0E0E10] hover:bg-[#27272A] text-[#FFFFFF] border-2 border-[#0E0E10] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1"
                          >
                            <Swords className="w-3.5 h-3.5" />
                            Max
                          </button>
                        </div>
                      </div>

                      {/* Give Specific Passive */}
                      <div className={`space-y-1.5 ${!inRun ? 'opacity-45 pointer-events-none' : ''}`}>
                        <div className="text-[11px] font-bold text-[#52525B]">
                          {isFr ? 'Donner un passif' : 'Give Passive'}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={givePassiveId}
                            onChange={(e) => setGivePassiveId(e.target.value as PassiveId)}
                            className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-[#FFFFFF] border-2 border-[#0E0E10] text-[#0E0E10]"
                          >
                            {PASSIVE_ORDER.map((pid) => (
                              <option key={pid} value={pid}>
                                {localizePassiveDef(PASSIVE_DEFS[pid], lang).shortName}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => onGrantPassive(givePassiveId)}
                            className="px-3 py-2 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {isFr ? '+1 Rang' : '+1 Rank'}
                          </button>
                        </div>
                      </div>

                      {/* Time / Boss / Wave / Clear */}
                      <div className={`grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 ${!inRun ? 'opacity-45 pointer-events-none' : ''}`}>
                        <button
                          type="button"
                          onClick={() => onAdvanceMinutes(2)}
                          className="px-2.5 py-2 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10]/40 hover:border-[#0E0E10] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        >
                          <Timer className="w-3.5 h-3.5" />
                          +2 min
                        </button>
                        <button
                          type="button"
                          onClick={onSpawnBoss}
                          className="px-2.5 py-2 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10]/40 hover:border-[#0E0E10] text-xs font-bold cursor-pointer transition-colors"
                        >
                          {isFr ? 'Spawn Boss' : 'Spawn Boss'}
                        </button>
                        <button
                          type="button"
                          onClick={onTriggerSpecialWave}
                          className="px-2.5 py-2 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10]/40 hover:border-[#0E0E10] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          {isFr ? 'Vague Spé.' : 'Special Wave'}
                        </button>
                        <button
                          type="button"
                          onClick={onClearEnemies}
                          className="px-2.5 py-2 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-2 border-[#0E0E10]/40 hover:border-[#0E0E10] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {isFr ? 'Nettoyer' : 'Clear'}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="debug-perf-quota"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    {/* Section A: Live 3D Engine & Adaptive 40 FPS DPR */}
                    <div className="p-3 bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0E0E10]">
                          <Gauge className="w-4 h-4 text-[#059669]" />
                          <span>
                            {isFr ? 'Moteur 3D & Cible 40 FPS' : '3D Engine & 40 FPS Target'}
                          </span>
                        </div>
                        <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#ECFDF5] text-[#065F46] border border-[#059669]">
                          {isFr ? 'Régulation Auto DPR' : 'Auto DPR Scaling'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2.5 bg-[#F5F4F0] border border-[#0E0E10]/25">
                          <div className="text-[10px] font-bold text-[#52525B] uppercase">
                            {isFr ? 'Framerate' : 'Framerate'}
                          </div>
                          <div className="flex items-baseline gap-1 mt-0.5">
                            <span
                              className={`text-base font-bold font-mono tabular-nums ${
                                (liveRenderStats?.fps ?? 60) >= 40
                                  ? 'text-[#059669]'
                                  : (liveRenderStats?.fps ?? 60) >= 32
                                    ? 'text-[#D97706]'
                                    : 'text-[#BE123C]'
                              }`}
                            >
                              {liveRenderStats ? Math.round(liveRenderStats.fps) : '--'}
                            </span>
                            <span className="text-[10px] text-[#52525B] font-mono">FPS</span>
                          </div>
                          <div className="text-[10px] text-[#52525B] font-mono mt-0.5 tabular-nums leading-snug">
                            {liveRenderStats ? `${liveRenderStats.frameMs.toFixed(1)} ms` : '--'}
                          </div>
                        </div>

                        <div className="p-2.5 bg-[#F5F4F0] border border-[#0E0E10]/25">
                          <div className="text-[10px] font-bold text-[#52525B] uppercase">
                            {isFr ? 'Résolution DPR' : 'DPR Resolution'}
                          </div>
                          <div className="flex items-baseline gap-1 mt-0.5">
                            <span className="text-base font-bold font-mono text-[#0E0E10] tabular-nums">
                              {liveRenderStats ? `${liveRenderStats.effectiveDpr.toFixed(2)}×` : '--'}
                            </span>
                            <span className="text-[10px] text-[#52525B] font-mono tabular-nums">
                              {liveRenderStats ? `(${Math.round(liveRenderStats.dynamicScale * 100)}%)` : ''}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#52525B] font-mono mt-0.5 whitespace-normal leading-snug tabular-nums">
                            {liveRenderStats?.canvasWidth && liveRenderStats?.canvasHeight
                              ? `${liveRenderStats.canvasWidth}×${liveRenderStats.canvasHeight}`
                              : isFr
                                ? 'Plancher 50%'
                                : 'Floor 50%'}
                          </div>
                        </div>

                        <div className="p-2.5 bg-[#F5F4F0] border border-[#0E0E10]/25">
                          <div className="text-[10px] font-bold text-[#52525B] uppercase">
                            {isFr ? 'Preset Qualité' : 'Quality Preset'}
                          </div>
                          <div className="text-xs font-bold font-mono text-[#0E0E10] mt-1 leading-snug">
                            {liveRenderStats?.qualityPreset ?? 'Normal'}
                          </div>
                          <div className="text-[10px] text-[#52525B] font-mono mt-0.5 whitespace-normal leading-snug">
                            {liveRenderStats
                              ? isFr
                                ? `Ombres: ${liveRenderStats.shadowsActive ? 'ON' : 'OFF'} / Post: ${liveRenderStats.postFxActive ? 'ON' : 'OFF'}`
                                : `Shadows: ${liveRenderStats.shadowsActive ? 'ON' : 'OFF'} / Post: ${liveRenderStats.postFxActive ? 'ON' : 'OFF'}`
                              : isFr
                                ? 'Ombres dynamiques'
                                : 'Dynamic shadows'}
                          </div>
                        </div>

                        <div className="p-2.5 bg-[#F5F4F0] border border-[#0E0E10]/25">
                          <div className="text-[10px] font-bold text-[#52525B] uppercase">
                            Draw Calls
                          </div>
                          <div className="text-xs font-bold font-mono text-[#0E0E10] mt-1 tabular-nums">
                            {liveRenderStats?.drawCalls ?? '--'}
                          </div>
                          <div className="text-[10px] text-[#52525B] font-mono mt-0.5 tabular-nums leading-snug">
                            {liveRenderStats ? `${(liveRenderStats.triangles / 1000).toFixed(1)}k tris` : '--'}
                          </div>
                        </div>
                      </div>

                      <div className="text-[10px] leading-snug text-[#3F3F46] bg-[#F5F4F0] p-2 border border-[#0E0E10]/25 font-mono break-all whitespace-normal">
                        GPU: {liveRenderStats?.gpuRenderer ?? '--'}
                        {liveRenderStats?.isSoftwareGl ? ' (SOFTWARE)' : ''}
                      </div>
                    </div>

                    {/* Section B: Session Telemetry (Firebase & TurboWarp) */}
                    <div className="p-3 bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0E0E10]">
                          <Database className="w-4 h-4 text-[#0284C7]" />
                          <span>
                            {isFr
                              ? 'Télémétrie Session · Firebase & TurboWarp'
                              : 'Session Telemetry · Firebase & TurboWarp'}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-[#52525B]">
                          {isFr ? 'Temps réel' : 'Realtime'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2 bg-[#F5F4F0] border border-[#0E0E10]/25">
                          <div className="text-[10px] font-bold text-[#52525B] uppercase">
                            {isFr ? 'Lectures Firestore' : 'Firestore Reads'}
                          </div>
                          <div className="text-base font-bold font-mono text-[#0369A1] mt-0.5 tabular-nums">
                            {liveQuotaSnap.reads}
                          </div>
                          <div className="text-[10px] text-[#52525B] tabular-nums">
                            {isFr ? 'Quota : 50 000/j' : 'Quota: 50,000/day'}
                          </div>
                        </div>

                        <div className="p-2 bg-[#F5F4F0] border border-[#0E0E10]/25">
                          <div className="text-[10px] font-bold text-[#52525B] uppercase">
                            {isFr ? 'Écritures & Del' : 'Writes & Deletes'}
                          </div>
                          <div className="text-base font-bold font-mono text-[#B45309] mt-0.5 tabular-nums">
                            {liveQuotaSnap.writes}
                          </div>
                          <div className="text-[10px] text-[#52525B] tabular-nums">
                            {liveQuotaSnap.deletes > 0
                              ? `(${liveQuotaSnap.deletes} del)`
                              : isFr
                                ? 'Quota : 40 000/j'
                                : 'Quota: 40,000/day'}
                          </div>
                        </div>

                        <div className="p-2 bg-[#F5F4F0] border border-[#0E0E10]/25">
                          <div className="text-[10px] font-bold text-[#52525B] uppercase">
                            {isFr ? 'Pushes Firestore' : 'Firestore Pushes'}
                          </div>
                          <div className="text-base font-bold font-mono text-[#0E0E10] mt-0.5 tabular-nums">
                            {liveQuotaSnap.realtimePushes}
                          </div>
                          <div className="text-[10px] text-[#52525B] tabular-nums">
                            {isFr ? 'Écoutes' : 'Listeners'}: {liveQuotaSnap.activeListeners}
                          </div>
                        </div>

                        <div className="p-2 bg-[#F5F4F0] border border-[#0E0E10]/25">
                          <div className="text-[10px] font-bold text-[#52525B] uppercase">
                            {isFr ? 'Relais TurboWarp' : 'TurboWarp Relay'}
                          </div>
                          <div className="text-xs font-bold font-mono text-[#059669] mt-1 tabular-nums">
                            ↑{liveQuotaSnap.twPacketsSent} · ↓{liveQuotaSnap.twPacketsReceived}
                          </div>
                          <div className="text-[10px] text-[#52525B]">
                            {isFr ? 'Paquets relais' : 'Relay packets'}
                          </div>
                        </div>
                      </div>

                      {/* Breakdown by category */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-mono bg-[#F5F4F0] p-2 border border-[#0E0E10]/25 tabular-nums">
                        <div>
                          <span className="text-[#52525B]">{isFr ? 'Profil' : 'Profile'}: </span>
                          <span className="font-bold text-[#0E0E10]">
                            {liveQuotaSnap.byCategory.profile.reads}r/{liveQuotaSnap.byCategory.profile.writes}w
                          </span>
                        </div>
                        <div>
                          <span className="text-[#52525B]">Leaderboard: </span>
                          <span className="font-bold text-[#0E0E10]">
                            {liveQuotaSnap.byCategory.leaderboard.reads}r/{liveQuotaSnap.byCategory.leaderboard.writes}w
                          </span>
                        </div>
                        <div>
                          <span className="text-[#52525B]">{isFr ? 'Salons' : 'Rooms'}: </span>
                          <span className="font-bold text-[#0E0E10]">
                            {liveQuotaSnap.byCategory.rooms.reads}r/{liveQuotaSnap.byCategory.rooms.writes}w
                          </span>
                        </div>
                        <div>
                          <span className="text-[#52525B]">{isFr ? 'Membres' : 'Members'}: </span>
                          <span className="font-bold text-[#0E0E10]">
                            {liveQuotaSnap.byCategory.members.reads}r/{liveQuotaSnap.byCategory.members.writes}w
                          </span>
                        </div>
                      </div>

                      {/* TurboWarp Buffer Digits */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#ECFDF5] text-[#065F46] p-2 border border-[#059669]">
                        <span>
                          {isFr ? 'Paquet Joueur (P1..P9) : ' : 'Player Packet (P1..P9): '}
                          <strong className="font-mono">
                            {isFr ? '169 / 256 chiffres' : '169 / 256 digits'}
                          </strong>
                        </span>
                        <span>
                          {isFr ? 'Signal Host : ' : 'Host Signal: '}
                          <strong className="font-mono">
                            {isFr ? '90-122 / 256 chiffres' : '90-122 / 256 digits'}
                          </strong>
                        </span>
                      </div>
                    </div>

                    {/* Section C: Spark Quota Estimator & Legacy Comparison */}
                    <div className="p-3 bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0E0E10]">
                          <BarChart3 className="w-4 h-4 text-[#4F46E5]" />
                          <span>
                            {isFr
                              ? 'Simulateur de Quotas Firebase Spark (Plan Gratuit)'
                              : 'Firebase Spark Quota Estimator (Free Tier)'}
                          </span>
                        </div>
                        <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#EEF2FF] text-[#3730A3] border border-[#4F46E5]">
                          50k reads · 40k writes
                        </span>
                      </div>

                      {/* Interactive Parameter Controls */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] gap-1">
                            <span className="text-[#52525B] font-semibold">
                              {isFr ? 'Joueurs actifs (DAU)' : 'Active users (DAU)'}
                            </span>
                            <span className="font-mono font-bold text-[#0E0E10] tabular-nums">{estDau}</span>
                          </div>
                          <input
                            type="range"
                            min="10"
                            max="300"
                            step="10"
                            value={estDau}
                            onChange={(e) => setEstDau(Number(e.target.value))}
                            className="w-full accent-[#0E0E10] cursor-pointer"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] gap-1">
                            <span className="text-[#52525B] font-semibold">
                              {isFr ? 'Parties / joueur / j' : 'Runs / user / day'}
                            </span>
                            <span className="font-mono font-bold text-[#0E0E10] tabular-nums">{estRunsPerUser}</span>
                          </div>
                          <input
                            type="range"
                            min="1"
                            max="8"
                            step="1"
                            value={estRunsPerUser}
                            onChange={(e) => setEstRunsPerUser(Number(e.target.value))}
                            className="w-full accent-[#0E0E10] cursor-pointer"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] gap-1">
                            <span className="text-[#52525B] font-semibold">
                              {isFr ? 'Part Co-op' : 'Co-op share'}
                            </span>
                            <span className="font-mono font-bold text-[#0E0E10] tabular-nums">
                              {Math.round(estCoopShare * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min="0.1"
                            max="0.8"
                            step="0.05"
                            value={estCoopShare}
                            onChange={(e) => setEstCoopShare(Number(e.target.value))}
                            className="w-full accent-[#0E0E10] cursor-pointer"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] gap-1">
                            <span className="text-[#52525B] font-semibold">
                              {isFr ? 'Attente salon 3D' : '3D lobby wait'}
                            </span>
                            <span className="font-mono font-bold text-[#0E0E10] tabular-nums">{estLobbyMin} min</span>
                          </div>
                          <input
                            type="range"
                            min="0.5"
                            max="6"
                            step="0.5"
                            value={estLobbyMin}
                            onChange={(e) => setEstLobbyMin(Number(e.target.value))}
                            className="w-full accent-[#0E0E10] cursor-pointer"
                          />
                        </div>

                        <div className="space-y-1 sm:col-span-2">
                          <div className="flex justify-between text-[11px] gap-1">
                            <span className="text-[#52525B] font-semibold">
                              {isFr ? 'Joueurs moyens par salon' : 'Avg players per room'}
                            </span>
                            <span className="font-mono font-bold text-[#0E0E10] tabular-nums">
                              {estPartySize} {isFr ? 'joueurs' : 'players'}
                            </span>
                          </div>
                          <input
                            type="range"
                            min="2"
                            max="6"
                            step="1"
                            value={estPartySize}
                            onChange={(e) => setEstPartySize(Number(e.target.value))}
                            className="w-full accent-[#0E0E10] cursor-pointer"
                          />
                        </div>
                      </div>

                      {/* Comparison Cards: Current Optimized vs Legacy Polling */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        <div className="p-2.5 bg-[#ECFDF5] border-2 border-[#059669] space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-bold text-[#065F46]">
                            <span>{isFr ? 'Architecture Hybride' : 'Hybrid Architecture'}</span>
                            <span className="px-1.5 py-0.5 bg-[#A7F3D0] text-[#064E3B] text-[10px]">
                              {isFr ? 'Optimisée' : 'Optimized'}
                            </span>
                          </div>
                          <div className="space-y-0.5 text-xs font-mono tabular-nums">
                            <div className="flex justify-between gap-2">
                              <span className="text-[#52525B]">{isFr ? 'Lectures / jour :' : 'Reads / day:'}</span>
                              <span className="font-bold text-[#065F46]">
                                {optimizedProjection.dailyReads.toLocaleString(numLoc)} ({optimizedProjection.readPct}%)
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-[#52525B]">{isFr ? 'Écritures / jour :' : 'Writes / day:'}</span>
                              <span className="font-bold text-[#065F46]">
                                {optimizedProjection.dailyWrites.toLocaleString(numLoc)} ({optimizedProjection.writePct}%)
                              </span>
                            </div>
                            <div className="flex justify-between pt-1 border-t border-[#059669]/30 text-[11px]">
                              <span className="text-[#52525B]">{isFr ? 'DAU max gratuit :' : 'Max free DAU:'}</span>
                              <span className="font-bold text-[#0E0E10]">~{optimizedProjection.maxSafeDau} DAU</span>
                            </div>
                          </div>
                        </div>

                        <div className="p-2.5 bg-[#FFF1F2] border-2 border-[#BE123C] space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-bold text-[#9F1239]">
                            <span>{isFr ? 'Ancien Polling 4.5s' : 'Legacy 4.5s Polling'}</span>
                            <span className="px-1.5 py-0.5 bg-[#FECDD3] text-[#881337] text-[10px]">Legacy</span>
                          </div>
                          <div className="space-y-0.5 text-xs font-mono tabular-nums">
                            <div className="flex justify-between gap-2">
                              <span className="text-[#52525B]">{isFr ? 'Lectures / jour :' : 'Reads / day:'}</span>
                              <span className="font-bold text-[#9F1239]">
                                {legacyProjection.dailyReads.toLocaleString(numLoc)} ({legacyProjection.readPct}%)
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-[#52525B]">{isFr ? 'Écritures / jour :' : 'Writes / day:'}</span>
                              <span className="font-bold text-[#9F1239]">
                                {legacyProjection.dailyWrites.toLocaleString(numLoc)} ({legacyProjection.writePct}%)
                              </span>
                            </div>
                            <div className="flex justify-between pt-1 border-t border-[#BE123C]/30 text-[11px]">
                              <span className="text-[#52525B]">{isFr ? 'DAU max avant saturation :' : 'Max DAU before cap:'}</span>
                              <span className="font-bold text-[#881337]">~{legacyProjection.maxSafeDau} DAU</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="text-[11px] leading-relaxed text-[#3F3F46] bg-[#F5F4F0] p-2 border border-[#0E0E10]/25">
                        {isFr ? (
                          <>
                            <strong>Bilan :</strong> L’utilisation des variables TurboWarp pour les mouvements, cosmétiques et statuts en direct réduit de plus de <strong>88 % les requêtes Firestore</strong> en phase d’attente (~{optimizedProjection.maxSafeDau} DAU gratuits sous Spark).
                          </>
                        ) : (
                          <>
                            <strong>Summary:</strong> Using TurboWarp relay variables for live movement, cosmetics, and status reduces <strong>Firestore requests by over 88%</strong> in lobbies (~{optimizedProjection.maxSafeDau} free DAU under Spark).
                          </>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
