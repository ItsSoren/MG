import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Crown,
  Dices,
  Frown,
  Hand,
  Heart,
  LogOut,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Move,
  Navigation,
  Play,
  ShieldCheck,
  Smile,
  Users,
  X,
} from 'lucide-react';
import { useTranslation } from '../game/i18n';
import {
  getEnergyColorDef,
  getSpawnArenaDef,
  getTesseractColorDef,
  localizeArenaName,
} from '../game/progression';
import { gameAudio } from '../game/sound';
import type {
  SpawnArenaId,
  TesseractColorId,
  TesseractMaterialId,
  EnergyColorId,
  EnchantmentColorId,
  ProjectedPlayerLabel,
  CoopMemberSnapshot,
} from '../game/types';
import type { V2RoomSummary } from '../game/cloudSync';

const ARENA_ORDER: SpawnArenaId[] = [
  'base',
  'fog_desert',
  'abyss',
  'colossal_island',
  'columns_zone',
  'hourglass_sanctum',
];

export interface CoopLobbySessionData {
  room: V2RoomSummary;
  members: CoopMemberSnapshot[];
  mySlot: number;
}

export interface CoopLobbyRemoteMember {
  slot: number;
  pseudo: string;
  accountLevel: number;
  isHost: boolean;
  isReady: boolean;
  connected: boolean;
  colorId: TesseractColorId;
  materialId: TesseractMaterialId;
  energyColorId: EnergyColorId;
  enchantEnabled?: boolean;
  enchantColorId?: EnchantmentColorId;
  renderX: number;
  renderZ: number;
  renderHeading: number;
  pingPulse?: number;
}

export interface CoopLobbyOverlayProps {
  session: CoopLobbySessionData;
  remoteMembers: ReadonlyArray<CoopLobbyRemoteMember>;
  projectedLabels: ProjectedPlayerLabel[];
  twStatus: 'offline' | 'connecting' | 'connected' | 'reconnecting';
  isLocalReady: boolean;
  isHost: boolean;
  accountLevel: number;
  localPseudo?: string;
  localColorId?: TesseractColorId;
  localEnergyColorId?: EnergyColorId;
  activeEmotes?: Record<number, { emoteId: number; ts: number }>;
  onToggleReady: () => void;
  onLeaveRoom: () => void;
  onUpdateArena: (arenaId: SpawnArenaId) => void;
  onRandomizeSeed: () => void;
  onLaunchMatch: () => void;
  onTriggerEmote: (emoteId: number) => void;
  launchCountdown: number | null;
  onTouchSteer?: (dx: number, dy: number, active: boolean) => void;
}

interface MergedRosterEntry {
  slot: number;
  pseudo: string;
  accountLevel: number;
  isHost: boolean;
  isLocal: boolean;
  isReady: boolean;
  liveConnected: boolean;
  colorId: TesseractColorId;
  energyColorId: EnergyColorId;
}

const EMOTE_DEFS = [
  { id: 1, labelFr: 'Salut !', labelEn: 'Hello!', key: '1', Icon: Hand, accent: '#0284C7', angleDeg: -90 },
  { id: 2, labelFr: 'Suivez-moi', labelEn: 'Follow me', key: '2', Icon: Navigation, accent: '#7C3AED', angleDeg: -45 },
  { id: 3, labelFr: 'Attendez', labelEn: 'Wait', key: '3', Icon: Clock, accent: '#D97706', angleDeg: 0 },
  { id: 4, labelFr: 'Restez ici', labelEn: 'Stay here', key: '4', Icon: MapPin, accent: '#0891B2', angleDeg: 45 },
  { id: 5, labelFr: 'Merci !', labelEn: 'Thanks!', key: '5', Icon: Heart, accent: '#EC4899', angleDeg: 90 },
  { id: 6, labelFr: 'Aide !', labelEn: 'Help!', key: '6', Icon: AlertTriangle, accent: '#E11D48', angleDeg: 135 },
  { id: 7, labelFr: 'Content', labelEn: 'Happy', key: '7', Icon: Smile, accent: '#10B981', angleDeg: 180 },
  { id: 8, labelFr: 'Pas content', labelEn: 'Upset', key: '8', Icon: Frown, accent: '#F97316', angleDeg: -135 },
] as const;

function getEmoteById(id: number) {
  return EMOTE_DEFS.find((e) => e.id === id) ?? null;
}

export const CoopLobbyOverlay: React.FC<CoopLobbyOverlayProps> = ({
  session,
  remoteMembers,
  projectedLabels,
  twStatus,
  isLocalReady,
  isHost,
  accountLevel,
  localPseudo,
  localColorId = 'obsidian',
  localEnergyColorId = 'prism_classic',
  activeEmotes = {},
  onToggleReady,
  onLeaveRoom,
  onUpdateArena,
  onRandomizeSeed,
  onLaunchMatch,
  onTriggerEmote,
  launchCountdown,
  onTouchSteer,
}) => {
  const { lang } = useTranslation();
  const isFr = lang === 'fr';
  const [copiedCode, setCopiedCode] = useState(false);
  const [mapDrawerOpen, setMapDrawerOpen] = useState(false);
  const [rosterOpenMobile, setRosterOpenMobile] = useState(false);
  const [chatWheelOpen, setChatWheelOpen] = useState(false);
  const joystickTouchRef = useRef<{ originX: number; originY: number; curX: number; curY: number } | null>(null);
  const [joystickActive, setJoystickActive] = useState(false);
  const [joystickPos, setJoystickPos] = useState({ x: 0, y: 0 });

  const arenaName = localizeArenaName(session.room.arenaId, lang);
  const maxPlayers = Math.max(2, session.room.maxPlayers || 9);
  const travelerFallback = isFr ? 'Voyageur' : 'Traveler';

  // Merge Firestore members + live relay peers + local player into one authoritative roster
  const roster = useMemo<MergedRosterEntry[]>(() => {
    const map = new Map<number, MergedRosterEntry>();
    const hostMemberSlot =
      session.members.find((m) => m.uid === session.room.hostUid)?.slot ?? 1;

    for (const m of session.members) {
      map.set(m.slot, {
        slot: m.slot,
        pseudo: m.pseudo || `${travelerFallback}-${m.slot}`,
        accountLevel: m.accountLevel ?? 1,
        isHost: m.uid === session.room.hostUid || m.slot === hostMemberSlot,
        isLocal: m.slot === session.mySlot,
        isReady: Boolean(m.ready),
        liveConnected: m.slot === session.mySlot,
        colorId: m.tesseractColorId || 'obsidian',
        energyColorId: m.energyColorId || 'prism_classic',
      });
    }

    for (const rp of remoteMembers) {
      if (rp.slot === session.mySlot) continue;
      if (!rp.connected && !map.has(rp.slot)) continue;
      const existing = map.get(rp.slot);
      map.set(rp.slot, {
        slot: rp.slot,
        pseudo: rp.pseudo || existing?.pseudo || `${travelerFallback}-${rp.slot}`,
        accountLevel: rp.accountLevel || existing?.accountLevel || 1,
        isHost: Boolean(existing?.isHost || rp.isHost || rp.slot === hostMemberSlot),
        isLocal: false,
        isReady: rp.connected ? Boolean(rp.isReady) : Boolean(existing?.isReady),
        liveConnected: Boolean(rp.connected),
        colorId: rp.colorId || existing?.colorId || 'obsidian',
        energyColorId: rp.energyColorId || existing?.energyColorId || 'prism_classic',
      });
    }

    const existingMe = map.get(session.mySlot);
    map.set(session.mySlot, {
      slot: session.mySlot,
      pseudo: localPseudo || existingMe?.pseudo || `${travelerFallback}-${session.mySlot}`,
      accountLevel: accountLevel || existingMe?.accountLevel || 1,
      isHost,
      isLocal: true,
      isReady: isHost ? true : isLocalReady,
      liveConnected: true,
      colorId: localColorId,
      energyColorId: localEnergyColorId,
    });

    return Array.from(map.values()).sort((a, b) => {
      if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
      return a.slot - b.slot;
    });
  }, [
    accountLevel,
    isHost,
    isLocalReady,
    localColorId,
    localEnergyColorId,
    localPseudo,
    remoteMembers,
    session.members,
    session.mySlot,
    session.room.hostUid,
    travelerFallback,
  ]);

  const guestEntries = useMemo(() => roster.filter((p) => !p.isHost), [roster]);
  const readyGuestCount = useMemo(
    () => guestEntries.filter((p) => p.isReady).length,
    [guestEntries]
  );
  const allGuestsReady = guestEntries.length === 0 || readyGuestCount === guestEntries.length;
  const canHostLaunch = isHost && allGuestsReady;

  const handleCopyCode = useCallback(() => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(session.room.roomId).catch(() => {});
      setCopiedCode(true);
      gameAudio.playUiClick();
      window.setTimeout(() => setCopiedCode(false), 2000);
    }
  }, [session.room.roomId]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, [data-lobby-ui="true"]')) return;
    const touch = e.touches[0];
    if (!touch) return;
    joystickTouchRef.current = {
      originX: touch.clientX,
      originY: touch.clientY,
      curX: touch.clientX,
      curY: touch.clientY,
    };
    setJoystickActive(true);
    setJoystickPos({ x: touch.clientX, y: touch.clientY });
    onTouchSteer?.(0, 0, true);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const sp = joystickTouchRef.current;
    if (!sp) return;
    const touch = e.touches[0];
    if (!touch) return;
    sp.curX = touch.clientX;
    sp.curY = touch.clientY;
    const dx = sp.curX - sp.originX;
    const dy = sp.curY - sp.originY;
    const dist = Math.hypot(dx, dy);
    const maxRadius = 44;
    const clampedDist = Math.min(dist, maxRadius);
    const normX = dist > 0 ? (dx / dist) * (clampedDist / maxRadius) : 0;
    const normY = dist > 0 ? (dy / dist) * (clampedDist / maxRadius) : 0;
    onTouchSteer?.(normX, normY, true);
  };

  const handleTouchEnd = () => {
    joystickTouchRef.current = null;
    setJoystickActive(false);
    onTouchSteer?.(0, 0, false);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const num = Number(e.key);
      if (num >= 1 && num <= 8 && e.key.length === 1) {
        onTriggerEmote(num);
        setChatWheelOpen(false);
      } else if (e.key === 'Escape') {
        setChatWheelOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onTriggerEmote]);

  const statusMeta =
    twStatus === 'connected'
      ? { label: isFr ? 'En direct' : 'Live', dot: 'bg-[#10B981]' }
      : twStatus === 'connecting' || twStatus === 'reconnecting'
        ? { label: isFr ? 'Synchro...' : 'Syncing...', dot: 'bg-[#F59E0B] animate-pulse' }
        : { label: isFr ? 'Hors ligne' : 'Offline', dot: 'bg-[#E11D48]' };

  const readyCountLabel =
    guestEntries.length > 0
      ? isFr
        ? `${readyGuestCount}/${guestEntries.length} prêt${readyGuestCount > 1 ? 's' : ''}`
        : `${readyGuestCount}/${guestEntries.length} ready`
      : isFr
        ? 'Hôte seul'
        : 'Host solo';

  const levelPrefix = isFr ? 'Niv.' : 'Lv.';
  const compactLevelPrefix = isFr ? 'N' : 'L';
  const defaultSeedLabel = isFr ? 'INFINI' : 'INFINITE';

  return (
    <div
      className="fixed inset-0 pointer-events-none select-none overflow-hidden z-30 flex flex-col justify-between pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:pt-[max(1.25rem,env(safe-area-inset-top))] sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-5"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {/* 1. Floating 3D Player Badges + Emote Bubbles (de-overlapped for up to 9 players) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {(() => {
          const visible = projectedLabels
            .filter((lbl) => lbl.visible)
            .map((lbl) => ({
              lbl,
              x: lbl.screenX,
              y: lbl.screenY - 18,
            }));
          // Iterative separation pass so pseudo + role + emote bubbles never stack on top of each other
          const minDx = 128;
          const minDy = 60;
          for (let iter = 0; iter < 5; iter++) {
            for (let i = 0; i < visible.length; i++) {
              for (let j = i + 1; j < visible.length; j++) {
                const a = visible[i];
                const b = visible[j];
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
                  const pushY = (minDy - Math.abs(dy)) * 0.55;
                  const dirY = dy === 0 ? (a.lbl.slot < b.lbl.slot ? -1 : 1) : dy > 0 ? 1 : -1;
                  a.y -= pushY * dirY;
                  b.y += pushY * dirY;
                  if (Math.abs(dx) < minDx * 0.65) {
                    const pushX = (minDx * 0.65 - Math.abs(dx)) * 0.25;
                    const dirX = dx === 0 ? (a.lbl.slot < b.lbl.slot ? -1 : 1) : dx > 0 ? 1 : -1;
                    a.x -= pushX * dirX;
                    b.x += pushX * dirX;
                  }
                }
              }
            }
          }

          return visible.map(({ lbl, x, y }) => {
            const entry = roster.find((r) => r.slot === lbl.slot);
            const displayPseudo = entry?.pseudo || lbl.pseudo;
            const displayHost = entry ? entry.isHost : Boolean(lbl.isHost);
            const displayReady = entry ? entry.isReady : Boolean(lbl.isReady);
            const activeEmoteObj = activeEmotes[lbl.slot];
            const emoteDef = activeEmoteObj ? getEmoteById(activeEmoteObj.emoteId) : null;
            const clampedX = Math.max(72, Math.min(typeof window !== 'undefined' ? window.innerWidth - 72 : 1200, Math.round(x)));
            const clampedY = Math.max(96, Math.min(typeof window !== 'undefined' ? window.innerHeight - 110 : 720, Math.round(y)));

            return (
              <div
                key={`lobby-label-${lbl.slot}`}
                className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center gap-1 will-change-transform"
                style={{
                  left: `${clampedX}px`,
                  top: `${clampedY}px`,
                }}
              >
              <AnimatePresence>
                {emoteDef && (
                  <motion.div
                    key={`${lbl.slot}-${activeEmoteObj.ts}`}
                    initial={{ opacity: 0, y: 8, scale: 0.7 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.8 }}
                    transition={{ duration: 0.2 }}
                    className="px-2 py-0.5 bg-[#0E0E10] text-[#FFFFFF] border-2 border-[#FFFFFF] shadow-[2px_2px_0_#0E0E10] flex items-center gap-1 text-[10px] font-mono font-extrabold uppercase tracking-wide"
                  >
                    <emoteDef.Icon size={11} style={{ color: emoteDef.accent }} />
                    <span>{isFr ? emoteDef.labelFr : emoteDef.labelEn}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <div
                className={`px-2 py-0.5 border-2 border-[#0E0E10] shadow-[2px_2px_0_#0E0E10] flex items-center gap-1.5 font-mono text-[11px] font-extrabold leading-none ${
                  lbl.isLocal
                    ? 'bg-[#0E0E10] text-[#F7F7F5]'
                    : 'bg-[#F7F7F5] text-[#0E0E10]'
                }`}
              >
                {displayHost && <Crown size={11} className="text-[#F59E0B] shrink-0" />}
                <span className="truncate max-w-[110px] sm:max-w-[140px]">{displayPseudo}</span>
                <span
                  className={`text-[9px] tabular-nums ${
                    lbl.isLocal ? 'text-[#A1A1AA]' : 'text-[#52525B]'
                  }`}
                >
                  {compactLevelPrefix}{entry?.accountLevel ?? lbl.accountLevel ?? 1}
                </span>
              </div>

              <div
                className={`px-1.5 py-[1px] border border-[#0E0E10] text-[8.5px] font-mono font-black uppercase tracking-wider leading-tight ${
                  displayHost
                    ? 'bg-[#F59E0B] text-[#0E0E10]'
                    : displayReady
                      ? 'bg-[#10B981] text-[#0E0E10]'
                      : 'bg-[#F7F7F5] text-[#52525B]'
                }`}
              >
                {displayHost
                  ? isFr
                    ? 'Hôte'
                    : 'Host'
                  : displayReady
                    ? isFr
                      ? 'Prêt'
                      : 'Ready'
                    : isFr
                      ? 'Attente'
                      : 'Waiting'}
              </div>
              </div>
            );
          });
        })()}
      </div>

      {/* 2. Top Architectural Bar */}
      <div className="flex items-start justify-between gap-2 w-full max-w-6xl mx-auto">
        <div
          data-lobby-ui="true"
          className="flex items-center gap-2 flex-wrap pointer-events-auto"
        >
          {/* Room Code Plinth */}
          <button
            type="button"
            onClick={handleCopyCode}
            title={isFr ? 'Copier le code du salon' : 'Copy room code'}
            className="h-9 px-3 bg-[#F7F7F5] hover:bg-[#FFFFFF] active:translate-y-[1px] text-[#0E0E10] border-2 border-[#0E0E10] shadow-[3px_3px_0_#0E0E10] flex items-center gap-2 font-mono text-xs font-extrabold transition-colors cursor-pointer"
          >
            <span className="text-[#71717A] text-[10px] uppercase tracking-wider">
              {isFr ? 'Salon' : 'Room'}
            </span>
            <span className="tracking-[0.14em] tabular-nums">{session.room.roomId}</span>
            <span className="pl-1.5 border-l border-[#D4D4D8] flex items-center gap-1 text-[10px] text-[#52525B]">
              {copiedCode ? (
                <>
                  <Check size={12} className="text-[#059669]" />
                  <span className="text-[#059669] hidden sm:inline">
                    {isFr ? 'Copié' : 'Copied'}
                  </span>
                </>
              ) : (
                <Copy size={12} />
              )}
            </span>
          </button>

          {/* Network & Live Count */}
          <div className="h-9 px-3 bg-[#F7F7F5] border-2 border-[#0E0E10] shadow-[3px_3px_0_#0E0E10] flex items-center gap-2 font-mono text-[11px] font-bold text-[#0E0E10]">
            <span className={`w-2 h-2 rounded-full border border-[#0E0E10]/40 ${statusMeta.dot}`} />
            <span className="hidden sm:inline uppercase tracking-wide text-[10px] text-[#52525B]">
              {statusMeta.label}
            </span>
            <span className="pl-1.5 border-l border-[#D4D4D8] flex items-center gap-1 tabular-nums font-extrabold">
              <Users size={12} />
              {roster.length}/{maxPlayers}
            </span>
          </div>

          {/* Active Arena Tag (Desktop) */}
          <div className="hidden lg:flex h-9 px-3 bg-[#0E0E10] text-[#F7F7F5] border-2 border-[#0E0E10] shadow-[3px_3px_0_rgba(14,14,16,0.3)] items-center gap-2 font-mono text-[11px] font-bold">
            <MapIcon size={12} className="text-[#F59E0B]" />
            <span>{arenaName}</span>
            <span className="text-[#71717A]">·</span>
            <span className="text-[#38BDF8] tabular-nums tracking-wide">
              {session.room.dimensionWord || defaultSeedLabel}
            </span>
          </div>
        </div>

        {/* Leave Button */}
        <button
          type="button"
          onClick={() => {
            gameAudio.playUiClick();
            onLeaveRoom();
          }}
          className="pointer-events-auto h-9 px-3 bg-[#F7F7F5] hover:bg-[#FEE2E2] active:translate-y-[1px] text-[#B91C1C] border-2 border-[#0E0E10] shadow-[3px_3px_0_#0E0E10] font-mono text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <LogOut size={13} />
          <span className="hidden sm:inline">{isFr ? 'Quitter' : 'Leave'}</span>
        </button>
      </div>

      {/* 3. Live Left Squad Roster (Desktop open / Mobile toggleable) */}
      <div className="flex-1 flex items-start justify-between w-full max-w-6xl mx-auto py-3 min-h-0">
        <div data-lobby-ui="true" className="pointer-events-auto flex flex-col gap-1.5">
          {/* Mobile toggle button */}
          <button
            type="button"
            onClick={() => setRosterOpenMobile((v) => !v)}
            className="sm:hidden px-2.5 py-1.5 bg-[#F7F7F5] border-2 border-[#0E0E10] shadow-[2px_2px_0_#0E0E10] font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#0E0E10] flex items-center gap-1.5"
          >
            <Users size={12} />
            <span>{isFr ? 'Escouade' : 'Squad'} {roster.length}/{maxPlayers}</span>
            {rosterOpenMobile ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>

          <div
            className={`${
              rosterOpenMobile ? 'flex' : 'hidden sm:flex'
            } flex-col w-[228px] sm:w-[248px] bg-[#F7F7F5]/95 border-2 border-[#0E0E10] shadow-[4px_4px_0_#0E0E10] overflow-hidden`}
          >
            <div className="px-3 py-2 bg-[#0E0E10] text-[#F7F7F5] flex items-center justify-between font-mono text-[10px] font-black uppercase tracking-widest">
              <span className="flex items-center gap-1.5">
                <Users size={12} />
                {isFr ? 'Escouade' : 'Squad'} · {roster.length}/{maxPlayers}
              </span>
              <span className="text-[#10B981] tabular-nums">
                {readyCountLabel}
              </span>
            </div>

            <div className="divide-y divide-[#E4E4E7] max-h-[260px] overflow-y-auto">
              {roster.map((member) => {
                const swatchHex = getTesseractColorDef(member.colorId).css;
                const energyCss = getEnergyColorDef(member.energyColorId).css;
                return (
                  <div
                    key={`roster-slot-${member.slot}`}
                    className={`px-2.5 py-2 flex items-center justify-between gap-2 ${
                      member.isLocal ? 'bg-[#FFFFFF]' : 'bg-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-4 h-4 border-2 border-[#0E0E10] shrink-0 relative"
                        style={{ backgroundColor: swatchHex }}
                        title={`Slot ${member.slot}`}
                      >
                        <span
                          className="absolute inset-[3px]"
                          style={{ backgroundColor: energyCss }}
                        />
                      </div>
                      <div className="min-w-0 flex flex-col">
                        <div className="flex items-center gap-1">
                          {member.isHost && (
                            <Crown size={11} className="text-[#D97706] shrink-0" />
                          )}
                          <span className="font-mono text-[11px] font-extrabold text-[#0E0E10] truncate">
                            {member.pseudo}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold text-[#71717A] tabular-nums">
                          <span>{levelPrefix}{member.accountLevel}</span>
                          {member.isLocal && (
                            <span className="text-[#0E0E10] uppercase">
                              · {isFr ? 'Vous' : 'You'}
                            </span>
                          )}
                          {!member.liveConnected && !member.isLocal && (
                            <span className="text-[#D97706] uppercase">
                              · {isFr ? 'Synchro' : 'Sync'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`px-1.5 py-0.5 border border-[#0E0E10] font-mono text-[8.5px] font-black uppercase tracking-wider shrink-0 ${
                        member.isHost
                          ? 'bg-[#F59E0B] text-[#0E0E10]'
                          : member.isReady
                            ? 'bg-[#10B981] text-[#0E0E10]'
                            : 'bg-[#E4E4E7] text-[#52525B]'
                      }`}
                    >
                      {member.isHost
                        ? isFr
                          ? 'Hôte'
                          : 'Host'
                        : member.isReady
                          ? isFr
                            ? 'Prêt'
                            : 'Ready'
                          : isFr
                            ? 'Attente'
                            : 'Waiting'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Bottom Dock */}
      <div className="w-full max-w-6xl mx-auto flex flex-col gap-2">
        {/* Radial Quick-Chat Wheel & Movement Hint Row */}
        <div className="flex items-end justify-between gap-2 relative">
          <div data-lobby-ui="true" className="pointer-events-auto relative">
            <AnimatePresence>
              {chatWheelOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10 bg-[#0E0E10]/55 pointer-events-auto"
                    onClick={() => setChatWheelOpen(false)}
                    aria-hidden="true"
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.72 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.75 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 28 }}
                    className="absolute left-12 sm:left-16 bottom-12 sm:bottom-16 z-20 w-[236px] h-[236px] sm:w-[260px] sm:h-[260px] -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-[#0E0E10] bg-[#0E0E10]/55 flex items-center justify-center pointer-events-auto"
                  >
                    <div className="absolute inset-4 rounded-full border border-dashed border-[#FFFFFF]/65 pointer-events-none" />
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playUiClick();
                        setChatWheelOpen(false);
                      }}
                      aria-label={isFr ? 'Fermer' : 'Close'}
                      className="relative z-10 w-10 h-10 rounded-full bg-[#0E0E10] text-[#FFFFFF] border-2 border-[#FFFFFF] shadow-[0_3px_0_rgba(14,14,16,0.45)] flex items-center justify-center cursor-pointer hover:bg-[#27272A]"
                    >
                      <X size={16} />
                    </button>
                    {EMOTE_DEFS.map(({ id, labelFr, labelEn, key, Icon, accent, angleDeg }) => {
                      const label = isFr ? labelFr : labelEn;
                      const rad = (angleDeg * Math.PI) / 180;
                      const rPct = 39;
                      const leftPct = 50 + Math.cos(rad) * rPct;
                      const topPct = 50 + Math.sin(rad) * rPct;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            gameAudio.playUiSelect();
                            onTriggerEmote(id);
                            setChatWheelOpen(false);
                          }}
                          title={`${label} (${key})`}
                          style={{
                            left: `${leftPct}%`,
                            top: `${topPct}%`,
                          }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 min-w-[66px] bg-[#F7F7F5] hover:bg-[#0E0E10] hover:text-[#FFFFFF] active:scale-95 text-[#0E0E10] border-2 border-[#0E0E10] shadow-[2px_2px_0_#0E0E10] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors group"
                        >
                          <Icon size={13} style={{ color: accent }} />
                          <span className="font-mono text-[8.5px] font-extrabold leading-none whitespace-nowrap">
                            {label}
                          </span>
                        </button>
                      );
                    })}
                  </motion.div>
                </>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => {
                gameAudio.playUiClick();
                setChatWheelOpen((v) => !v);
              }}
              aria-expanded={chatWheelOpen}
              className={`h-9 px-3 border-2 border-[#0E0E10] shadow-[3px_3px_0_#0E0E10] active:translate-y-[1px] font-mono text-[10.5px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors ${
                chatWheelOpen
                  ? 'bg-[#0E0E10] text-[#FFFFFF]'
                  : 'bg-[#F7F7F5] hover:bg-[#FFFFFF] text-[#0E0E10]'
              }`}
            >
              <MessageCircle size={13} className={chatWheelOpen ? 'text-[#38BDF8]' : 'text-[#0284C7]'} />
              <span>{isFr ? 'Messages' : 'Emotes'}</span>
              <span className="text-[9px] opacity-65">8</span>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-[#F7F7F5]/90 border-2 border-[#0E0E10] font-mono text-[10px] font-bold text-[#52525B]">
            <Move size={11} className="text-[#0E0E10]" />
            <span>
              {isFr
                ? 'ZQSD / Flèches pour explorer le sanctuaire'
                : 'WASD / Arrows to explore the sanctuary'}
            </span>
          </div>
        </div>

        {/* Host Arena Selector Drawer */}
        <AnimatePresence>
          {mapDrawerOpen && isHost && (
            <motion.div
              data-lobby-ui="true"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.16 }}
              className="pointer-events-auto bg-[#F7F7F5] p-3 border-2 border-[#0E0E10] shadow-[4px_4px_0_#0E0E10] flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between font-mono text-[11px] font-black uppercase tracking-wider text-[#0E0E10]">
                <span className="flex items-center gap-1.5">
                  <MapIcon size={13} />
                  {isFr ? 'Choisir l’arène' : 'Choose arena'}
                </span>
                <button
                  type="button"
                  onClick={() => setMapDrawerOpen(false)}
                  aria-label={isFr ? 'Fermer' : 'Close'}
                  className="p-0.5 hover:bg-[#0E0E10] hover:text-[#FFFFFF] border border-[#0E0E10] cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {ARENA_ORDER.map((aid) => {
                  const def = getSpawnArenaDef(aid);
                  const locName = localizeArenaName(aid, lang);
                  const isUnlocked = accountLevel >= def.unlockLevel;
                  const isSelected = session.room.arenaId === aid;
                  return (
                    <button
                      key={aid}
                      type="button"
                      disabled={!isUnlocked}
                      onClick={() => {
                        onUpdateArena(aid);
                        setMapDrawerOpen(false);
                      }}
                      className={`p-2.5 border-2 text-left flex flex-col gap-0.5 transition-colors ${
                        isSelected
                          ? 'border-[#0E0E10] bg-[#0E0E10] text-[#F7F7F5] shadow-[2px_2px_0_#F59E0B] cursor-pointer'
                          : isUnlocked
                            ? 'border-[#0E0E10] bg-[#FFFFFF] hover:bg-[#FEF3C7] text-[#0E0E10] cursor-pointer'
                            : 'border-[#D4D4D8] bg-[#E4E4E7] text-[#71717A] cursor-not-allowed'
                      }`}
                    >
                      <div className="font-mono text-[11px] font-extrabold leading-snug">
                        {locName}
                      </div>
                      <div
                        className={`font-mono text-[9.5px] font-bold tabular-nums ${
                          isSelected ? 'text-[#F59E0B]' : 'text-[#71717A]'
                        }`}
                      >
                        {isUnlocked
                          ? `Diff. ×${def.difficultyMult}`
                          : isFr
                            ? `Débloque Niv. ${def.unlockLevel}`
                            : `Unlocks Lv. ${def.unlockLevel}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Bottom Action Dock */}
        <div
          data-lobby-ui="true"
          className="pointer-events-auto bg-[#F7F7F5] border-2 border-[#0E0E10] shadow-[4px_4px_0_#0E0E10] p-2.5 sm:p-3 flex items-center justify-between gap-2.5 flex-wrap"
        >
          <div className="flex items-center gap-2 flex-wrap">
            {isHost ? (
              <>
                <button
                  type="button"
                  onClick={() => setMapDrawerOpen((p) => !p)}
                  className="h-10 px-3 bg-[#FFFFFF] hover:bg-[#FEF3C7] active:translate-y-[1px] text-[#0E0E10] border-2 border-[#0E0E10] font-mono text-xs font-extrabold flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <MapIcon size={14} className="text-[#D97706]" />
                  <span className="hidden sm:inline text-[#71717A] uppercase text-[10px]">
                    {isFr ? 'Arène' : 'Arena'}
                  </span>
                  <span>{arenaName}</span>
                  {mapDrawerOpen ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
                </button>

                <button
                  type="button"
                  onClick={onRandomizeSeed}
                  title={isFr ? 'Nouvelle graine dimensionnelle' : 'New dimensional seed'}
                  className="h-10 px-3 bg-[#FFFFFF] hover:bg-[#E0F2FE] active:translate-y-[1px] text-[#0E0E10] border-2 border-[#0E0E10] font-mono text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Dices size={14} className="text-[#0284C7]" />
                  <span className="hidden sm:inline text-[#71717A] uppercase text-[10px]">
                    {isFr ? 'Graine' : 'Seed'}
                  </span>
                  <span className="truncate max-w-[110px] tracking-wide">
                    {session.room.dimensionWord || defaultSeedLabel}
                  </span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#0E0E10] px-1">
                <MapIcon size={14} className="text-[#D97706] shrink-0" />
                <span className="font-extrabold">{arenaName}</span>
                <span className="text-[#A1A1AA]">·</span>
                <span className="text-[#52525B] text-[11px]">
                  {isLocalReady
                    ? isFr
                      ? 'Prêt — en attente du lancement'
                      : 'Ready — waiting for launch'
                    : isFr
                      ? 'Confirmez quand vous êtes prêt'
                      : 'Confirm when you are ready'}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {isHost ? (
              <button
                type="button"
                disabled={!canHostLaunch || launchCountdown !== null}
                onClick={onLaunchMatch}
                className={`h-11 px-5 sm:px-6 font-mono text-xs sm:text-sm font-black uppercase tracking-wider border-2 border-[#0E0E10] flex items-center gap-2 transition-colors ${
                  canHostLaunch && launchCountdown === null
                    ? 'bg-[#10B981] hover:bg-[#34D399] active:translate-y-[1px] text-[#0E0E10] shadow-[3px_3px_0_#0E0E10] cursor-pointer'
                    : 'bg-[#E4E4E7] text-[#71717A] cursor-not-allowed'
                }`}
              >
                <Play size={14} className={canHostLaunch ? 'fill-[#0E0E10]' : ''} />
                <span>
                  {launchCountdown !== null
                    ? isFr
                      ? `Départ ${launchCountdown}...`
                      : `Starting ${launchCountdown}...`
                    : canHostLaunch
                      ? guestEntries.length === 0
                        ? isFr
                          ? 'Lancer (solo)'
                          : 'Launch (solo)'
                        : isFr
                          ? `Lancer (${readyGuestCount + 1}/${roster.length})`
                          : `Launch (${readyGuestCount + 1}/${roster.length})`
                      : isFr
                        ? `En attente (${readyGuestCount}/${guestEntries.length} prêt${readyGuestCount > 1 ? 's' : ''})`
                        : `Waiting (${readyGuestCount}/${guestEntries.length} ready)`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={launchCountdown !== null}
                onClick={onToggleReady}
                className={`h-11 px-5 sm:px-6 font-mono text-xs sm:text-sm font-black uppercase tracking-wider border-2 border-[#0E0E10] shadow-[3px_3px_0_#0E0E10] active:translate-y-[1px] flex items-center gap-2 transition-colors cursor-pointer ${
                  isLocalReady
                    ? 'bg-[#10B981] hover:bg-[#34D399] text-[#0E0E10]'
                    : 'bg-[#0E0E10] hover:bg-[#27272A] text-[#F7F7F5]'
                }`}
              >
                {isLocalReady ? <Check size={15} /> : <ShieldCheck size={15} />}
                <span>
                  {isLocalReady
                    ? isFr
                      ? 'Prêt · Annuler'
                      : 'Ready · Cancel'
                    : isFr
                      ? 'Je suis prêt'
                      : 'I’m ready'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 5. Synchronized Launch Countdown Plinth */}
      <AnimatePresence>
        {launchCountdown !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 flex items-center justify-center bg-[#0E0E10]/55 pointer-events-auto"
          >
            <motion.div
              key={launchCountdown}
              initial={{ scale: 0.78, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="px-10 py-7 bg-[#F7F7F5] border-[3px] border-[#0E0E10] shadow-[8px_8px_0_#0E0E10] text-center min-w-[260px]"
            >
              <div className="font-mono text-[10px] font-black uppercase tracking-[0.24em] text-[#71717A] mb-1">
                {arenaName}
              </div>
              <div className="font-mono text-7xl sm:text-8xl font-black text-[#0E0E10] tabular-nums leading-none">
                {launchCountdown > 0 ? launchCountdown : 'GO'}
              </div>
              <div className="mt-3 h-2 w-full bg-[#E4E4E7] border border-[#0E0E10] overflow-hidden">
                <motion.div
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: 0.95, ease: 'linear' }}
                  className="h-full origin-left bg-[#10B981]"
                />
              </div>
              <div className="mt-2 font-mono text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#0E0E10]">
                {launchCountdown > 0
                  ? isFr
                    ? 'Synchronisation des joueurs'
                    : 'Synchronizing players'
                  : isFr
                    ? 'Immersion !'
                    : 'Go!'}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 6. Mobile Virtual Joystick Indicator */}
      {joystickActive && launchCountdown === null && (
        <div
          className="fixed pointer-events-none w-20 h-20 -ml-10 -mt-10 rounded-full border-2 border-[#0E0E10] bg-[#F7F7F5]/45 flex items-center justify-center z-50"
          style={{ left: `${joystickPos.x}px`, top: `${joystickPos.y}px` }}
        >
          <div className="w-8 h-8 rounded-full bg-[#0E0E10] border-2 border-[#F7F7F5]" />
        </div>
      )}
    </div>
  );
};
