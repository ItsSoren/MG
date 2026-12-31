import { WEAPON_DEFS, WEAPON_ORDER } from './catalog';
import type { EnemySample, FireSample } from './coopProtocol';
import { MAP_STYLE_IDS } from './mapStyles';
import type {
  AtmosphericEventKind,
  BossKind,
  CoopHostBossState,
  CoopPlayerStatus,
  EnchantmentColorId,
  EnemyModifierId,
  EnergyColorId,
  MapStyleId,
  RemotePlayerState,
  SpawnArenaId,
  StandardEnemyKind,
  TesseractColorId,
  TesseractMaterialId,
  WeaponId,
} from './types';
import type { CoopHostSignal } from './turbowarpCloud';

export const RTC_MSG_PLAYER_STATE = 1;
export const RTC_MSG_HOST_SYNC = 2;
export const RTC_MSG_PING = 3;
export const RTC_MSG_PONG = 4;

const WEATHER_KINDS: readonly AtmosphericEventKind[] = [
  'fog',
  'eclipse',
  'prismatic_storm',
  'sand_gust',
  'pillar_resonance',
  'abyss_surge',
  'void_tides',
  'katnys',
];

const ARENA_IDS: readonly SpawnArenaId[] = [
  'base',
  'fog_desert',
  'columns_zone',
  'abyss',
  'colossal_island',
  'hourglass_sanctum',
];

const STANDARD_ENEMY_KINDS: readonly StandardEnemyKind[] = [
  'tetra_dart',
  'octa_drone',
  'cube_heavy',
  'prism_turret',
  'orb_caster',
  'spike_star',
  'dodeca_guard',
  'obelisk_colossus',
  'torus_weaver',
  'chrono_sentinel',
  'cube_scout',
  'cube_artillery',
  'tetra_archer',
  'torus_disc',
  'torus_sentinel',
  'octa_prism',
  'pylon_spark',
  'pylon_warden',
  'cube_fort',
  'tetra_laser',
  'torus_healer',
  'octa_summoner',
  'octa_shielder',
  'pylon_tesla',
  'pylon_amplifier',
  'chrono_warden',
  'chrono_sniper',
  'chrono_lancer',
  'chrono_phantom',
  'chrono_dialist',
  'chrono_echo',
  'chrono_summoner',
  'chrono_mini',
];

const BOSS_KINDS: readonly BossKind[] = [
  'boss_architect',
  'boss_seraph',
  'boss_leviathan',
  'boss_mirage',
  'boss_dunespire',
  'boss_sirocco',
  'boss_caryatid',
  'boss_keystone',
  'boss_architrave',
  'boss_eclipse',
  'boss_abyssal_bell',
  'boss_null_hydra',
  'boss_bridgebreaker',
  'boss_maelstrom',
  'boss_sovereign',
  'boss_chronos_sovereign',
  'boss_paradox_astrolabe',
];

export const BOSS_MODIFIER_ORDER: readonly EnemyModifierId[] = [
  'glitch',
  'big',
  'phase',
  'aegis',
  'volatile',
  'siphon',
  'nemesis',
];

const STATUS_LIST: readonly CoopPlayerStatus[] = ['alive', 'ghost', 'shield'];

const RTC_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

const textEncoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
const textDecoder = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;

function utf8Encode(str: string): Uint8Array {
  if (textEncoder) return textEncoder.encode(str);
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0x7f;
  return out;
}

function utf8Decode(bytes: Uint8Array): string {
  if (textDecoder) return textDecoder.decode(bytes);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return s;
}

/**
 * Encodes an arbitrary ASCII signaling string (JSON containing SDP + metadata) into pure digits (0-9)
 * so it can transit safely over TurboWarp Cloud numeric variables (`☁ SIG`).
 * Uses 2 digits per character: ASCII 32..126 -> 00..94, '\n' -> 95, '\r' -> 96.
 */
export function encodeAsciiToDigits(ascii: string): string {
  let out = '9'; // leading non-zero sentinel so TurboWarp never strips leading zeros
  for (let i = 0; i < ascii.length; i++) {
    const code = ascii.charCodeAt(i);
    let val = 0;
    if (code >= 32 && code <= 126) {
      val = code - 32;
    } else if (code === 10) {
      val = 95;
    } else if (code === 13) {
      val = 96;
    } else {
      continue;
    }
    out += val < 10 ? `0${val}` : String(val);
  }
  return out;
}

export function decodeDigitsToAsciiPayload(digits: string): string {
  if (!digits || digits.length < 3 || digits[0] !== '9') return '';
  let out = '';
  for (let i = 1; i + 2 <= digits.length; i += 2) {
    const val = Number(digits.slice(i, i + 2));
    if (val === 95) {
      out += '\n';
    } else if (val === 96) {
      out += '\r';
    } else if (val >= 0 && val <= 94) {
      out += String.fromCharCode(val + 32);
    }
  }
  return out;
}

export interface RtcSignalMessage {
  f: number; // fromSlot (1..9)
  t: number; // toSlot (1..9)
  k: 'o' | 'a'; // offer | answer
  i: number; // monotonic id
  s: string; // gathered SDP
}

export function encodeRtcSignalDigits(msg: RtcSignalMessage): string {
  return encodeAsciiToDigits(JSON.stringify(msg));
}

export function decodeRtcSignalDigits(digits: string): RtcSignalMessage | null {
  try {
    if (digits.length > 131072) return null;
    const raw = decodeDigitsToAsciiPayload(digits);
    if (!raw || raw[0] !== '{') return null;
    const parsed = JSON.parse(raw) as Partial<RtcSignalMessage>;
    if (
      typeof parsed.f !== 'number' ||
      typeof parsed.t !== 'number' ||
      !Number.isInteger(parsed.f) || parsed.f < 1 || parsed.f > 9 ||
      !Number.isInteger(parsed.t) || parsed.t < 1 || parsed.t > 9 || parsed.f === parsed.t ||
      (parsed.k !== 'o' && parsed.k !== 'a') ||
      !Number.isSafeInteger(parsed.i) ||
      typeof parsed.s !== 'string' ||
      parsed.s.length < 20
    ) {
      return null;
    }
    return parsed as RtcSignalMessage;
  } catch {
    return null;
  }
}

export interface BinaryPlayerStateInput {
  slot: number;
  pseudo: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  level: number;
  hpPct: number;
  status: CoopPlayerStatus;
  ghostRemainSec: number;
  tesseractColorId: string;
  energyColorId: string;
  tesseractMaterialId?: string;
  enchantEnabled?: boolean;
  enchantColorId?: string;
  accountLevel?: number;
  shiftSeconds?: number;
  events?: FireSample[];
  lastWeaponId: WeaponId;
  lastWeaponRank?: number;
  lastWeaponTier?: 0 | 1 | 2;
  fireSeq: number;
  fireAngle: number;
  fireTargetDist?: number;
  secondWeaponId?: WeaponId;
  secondWeaponRank?: number;
  secondFireSeq?: number;
  secondFireAngle?: number;
  orbitRank?: number;
  shieldRank?: number;
  auraRank?: number;
  pendulumRank?: number;
  minkowskiRank?: number;
  inLobby?: boolean;
  lobbyReady?: boolean;
  lobbyEmote?: number;
  bossDmgSeq?: number;
  bossDmgDelta?: number;
  bossDmgTargetSyncId?: number;
  killSyncId1?: number;
  killSyncId2?: number;
  killSeq: number;
  killX: number;
  killZ: number;
  killTier: 1 | 2 | 3;
  packetStamp: number;
}

/**
 * Compact binary player state packet for ultra-low-latency WebRTC DataChannels (~60 bytes header + small tail).
 */
export function encodeBinaryPlayerState(
  input: BinaryPlayerStateInput,
  includeMeta: boolean
): ArrayBuffer {
  const events = input.events && input.events.length > 0 ? input.events.slice(-8) : null;
  const hasTail =
    includeMeta ||
    Boolean(events) ||
    Boolean(input.bossDmgDelta && input.bossDmgDelta > 0) ||
    Boolean(input.killSyncId1) ||
    Boolean(input.inLobby);

  let tailBytes: Uint8Array | null = null;
  if (hasTail) {
    const tailObj: Record<string, unknown> = {};
    if (includeMeta || input.inLobby) {
      tailObj.p = input.pseudo;
      tailObj.tc = input.tesseractColorId;
      tailObj.ec = input.energyColorId;
      tailObj.tm = input.tesseractMaterialId ?? 'matte_clay';
      tailObj.ee = input.enchantEnabled ? 1 : 0;
      if (input.enchantColorId) {
        tailObj.en = input.enchantColorId;
      }
      if (input.accountLevel !== undefined) tailObj.al = input.accountLevel;
      if (input.lobbyEmote) tailObj.le = input.lobbyEmote;
    }
    if (events) {
      tailObj.ev = events.map((e) => [
        e.seq,
        WEAPON_ORDER.indexOf(e.weaponId),
        e.rank,
        e.tier,
        Math.round(e.angle * 1000) / 1000,
        Math.round(e.targetDist * 10) / 10,
        Math.round(e.radius * 10) / 10,
        e.variant ?? '',
      ]);
    }
    if (input.bossDmgDelta && input.bossDmgDelta > 0) {
      tailObj.bd = [input.bossDmgSeq ?? 0, Math.round(input.bossDmgDelta), input.bossDmgTargetSyncId ?? 0];
    }
    if (input.killSyncId1 || input.killSyncId2) {
      tailObj.ks = [input.killSyncId1 ?? 0, input.killSyncId2 ?? 0];
    }
    tailBytes = utf8Encode(JSON.stringify(tailObj));
  }

  const HEADER_SIZE = 54;
  const buf = new ArrayBuffer(HEADER_SIZE + (tailBytes ? tailBytes.byteLength : 0));
  const dv = new DataView(buf);
  let o = 0;

  dv.setUint8(o++, RTC_MSG_PLAYER_STATE);
  dv.setUint8(o++, Math.max(1, Math.min(9, input.slot)));
  const flags =
    (input.inLobby ? 1 : 0) |
    (input.lobbyReady ? 2 : 0) |
    (hasTail ? 4 : 0) |
    ((STATUS_LIST.indexOf(input.status) & 3) << 3) |
    (((input.killTier - 1) & 3) << 5);
  dv.setUint8(o++, flags);
  dv.setUint8(o++, Math.max(0, Math.min(100, Math.round(input.hpPct))));

  dv.setUint32(o, input.packetStamp >>> 0, true); o += 4;
  dv.setFloat32(o, input.x, true); o += 4;
  dv.setFloat32(o, input.z, true); o += 4;
  dv.setFloat32(o, input.vx, true); o += 4;
  dv.setFloat32(o, input.vz, true); o += 4;
  dv.setFloat32(o, input.heading, true); o += 4;

  dv.setUint16(o, Math.max(0, Math.min(65535, Math.round(input.level))), true); o += 2;
  dv.setUint16(o, Math.max(0, Math.min(65535, Math.round((input.shiftSeconds ?? 0) * 100))), true); o += 2;
  dv.setUint16(o, Math.max(0, Math.min(65535, Math.round(input.ghostRemainSec * 10))), true); o += 2;

  dv.setUint16(o, input.fireSeq & 0xffff, true); o += 2;
  dv.setUint8(o++, Math.max(0, WEAPON_ORDER.indexOf(input.lastWeaponId)));
  dv.setUint8(o++, Math.max(0, Math.min(255, input.lastWeaponRank ?? 1)));
  dv.setInt16(o, Math.round(input.fireAngle * 1000), true); o += 2;
  dv.setUint16(o, Math.max(0, Math.min(65535, Math.round((input.fireTargetDist ?? 12) * 10))), true); o += 2;

  dv.setUint8(o++, Math.max(0, Math.min(255, input.orbitRank ?? 0)));
  dv.setUint8(o++, Math.max(0, Math.min(255, input.shieldRank ?? 0)));
  dv.setUint8(o++, Math.max(0, Math.min(255, input.auraRank ?? 0)));
  dv.setUint8(o++, Math.max(0, Math.min(255, input.pendulumRank ?? 0)));
  dv.setUint8(o++, Math.max(0, Math.min(255, input.minkowskiRank ?? 0)));
  dv.setUint8(o++, input.lastWeaponTier ?? 0);

  dv.setUint16(o, input.killSeq & 0xffff, true); o += 2;
  dv.setInt16(o, Math.max(-32000, Math.min(32000, Math.round(input.killX * 10))), true); o += 2;
  dv.setInt16(o, Math.max(-32000, Math.min(32000, Math.round(input.killZ * 10))), true); o += 2;

  if (tailBytes && tailBytes.byteLength > 0) {
    new Uint8Array(buf, HEADER_SIZE).set(tailBytes);
  }
  return buf;
}

export function decodeBinaryPlayerState(
  buf: ArrayBuffer,
  nowMs: number,
  prev?: RemotePlayerState
): RemotePlayerState | null {
  if (buf.byteLength < 54 || buf.byteLength > 65536) return null;
  const dv = new DataView(buf);
  let o = 0;
  const type = dv.getUint8(o++);
  if (type !== RTC_MSG_PLAYER_STATE) return null;

  const slot = dv.getUint8(o++);
  if (slot < 1 || slot > 9) return null;
  const flags = dv.getUint8(o++);
  const hpPct = dv.getUint8(o++);

  const packetStamp = dv.getUint32(o, true); o += 4;
  const x = dv.getFloat32(o, true); o += 4;
  const z = dv.getFloat32(o, true); o += 4;
  const vx = dv.getFloat32(o, true); o += 4;
  const vz = dv.getFloat32(o, true); o += 4;
  const heading = dv.getFloat32(o, true); o += 4;
  if (hpPct > 100 || ![x, z, vx, vz, heading].every(Number.isFinite)) return null;

  const level = dv.getUint16(o, true); o += 2;
  const shiftSeconds = Math.min(5, dv.getUint16(o, true) / 100); o += 2;
  const ghostRemainSec = dv.getUint16(o, true) / 10; o += 2;

  const fireSeq = dv.getUint16(o, true); o += 2;
  const weaponIdx = dv.getUint8(o++);
  const lastWeaponId: WeaponId = WEAPON_ORDER[weaponIdx] ?? 'lance';
  const lastWeaponRank = dv.getUint8(o++);
  const fireAngle = dv.getInt16(o, true) / 1000; o += 2;
  const fireTargetDist = dv.getUint16(o, true) / 10; o += 2;

  const orbitRank = dv.getUint8(o++);
  const shieldRank = dv.getUint8(o++);
  const auraRank = dv.getUint8(o++);
  const pendulumRank = dv.getUint8(o++);
  const minkowskiRank = dv.getUint8(o++);
  const lastWeaponTier = Math.min(2, dv.getUint8(o++)) as 0 | 1 | 2;

  const killSeq = dv.getUint16(o, true); o += 2;
  const killX = dv.getInt16(o, true) / 10; o += 2;
  const killZ = dv.getInt16(o, true) / 10; o += 2;

  const inLobby = Boolean(flags & 1);
  const lobbyReady = Boolean(flags & 2);
  const hasTail = Boolean(flags & 4);
  const status = STATUS_LIST[(flags >> 3) & 3] ?? 'alive';
  const killTier = (Math.min(2, (flags >> 5) & 3) + 1) as 1 | 2 | 3;

  let pseudo = prev?.pseudo ?? `P${slot}`;
  let tesseractColorId: TesseractColorId = prev?.tesseractColorId ?? 'obsidian';
  let energyColorId: EnergyColorId = prev?.energyColorId ?? 'cyan_flux';
  let tesseractMaterialId: TesseractMaterialId = prev?.tesseractMaterialId ?? 'matte_clay';
  let enchantEnabled = prev?.enchantEnabled ?? false;
  let enchantColorId: EnchantmentColorId | undefined = prev?.enchantColorId;
  let accountLevel = prev?.accountLevel ?? level;
  let lobbyEmote = prev?.lobbyEmote ?? 0;
  let events: FireSample[] | undefined;
  let bossDmgSeq = prev?.bossDmgSeq ?? 0;
  let bossDmgTotal = 0;
  let bossDmgTargetSyncId = 0;
  let killSyncId1 = 0;
  let killSyncId2 = 0;

  if (hasTail && buf.byteLength > 54) {
    try {
      const jsonStr = utf8Decode(new Uint8Array(buf, 54));
      const tail = JSON.parse(jsonStr) as Record<string, unknown>;
      if (typeof tail.p === 'string') pseudo = tail.p;
      if (typeof tail.tc === 'string') tesseractColorId = tail.tc as TesseractColorId;
      if (typeof tail.ec === 'string') energyColorId = tail.ec as EnergyColorId;
      if (typeof tail.tm === 'string') tesseractMaterialId = tail.tm as TesseractMaterialId;
      if (tail.ee !== undefined) enchantEnabled = Boolean(tail.ee);
      if (typeof tail.en === 'string') enchantColorId = tail.en as EnchantmentColorId;
      if (typeof tail.al === 'number') accountLevel = tail.al;
      if (typeof tail.le === 'number') lobbyEmote = tail.le;
      if (Array.isArray(tail.ev)) {
        const parsedEv: FireSample[] = [];
        for (const row of tail.ev) {
          if (!Array.isArray(row) || row.length < 7) continue;
          const wId = WEAPON_ORDER[Number(row[1])];
          const rk = Number(row[2]);
          if (!wId || rk < 1) continue;
          parsedEv.push({
            seq: Number(row[0]),
            weaponId: wId,
            rank: Math.min(rk, WEAPON_DEFS[wId].maxRank),
            tier: Math.min(2, Math.max(0, Number(row[3]))) as 0 | 1 | 2,
            angle: Number(row[4]),
            targetDist: Number(row[5]),
            radius: Number(row[6]),
            variant: typeof row[7] === 'string' && row[7] ? (row[7] as FireSample['variant']) : undefined,
          });
        }
        if (parsedEv.length > 0) events = parsedEv;
      }
      if (Array.isArray(tail.bd) && tail.bd.length >= 3) {
        bossDmgSeq = Number(tail.bd[0]) || 0;
        bossDmgTotal = Number(tail.bd[1]) || 0;
        bossDmgTargetSyncId = Number(tail.bd[2]) || 0;
      }
      if (Array.isArray(tail.ks) && tail.ks.length >= 2) {
        killSyncId1 = Number(tail.ks[0]) || 0;
        killSyncId2 = Number(tail.ks[1]) || 0;
      }
    } catch {
      // Malformed optional tail — keep core movement state intact
    }
  }

  return {
    slot,
    pseudo,
    x,
    z,
    vx,
    vz,
    prevX: prev ? prev.x : x,
    prevZ: prev ? prev.z : z,
    prevVx: prev ? prev.vx : vx,
    prevVz: prev ? prev.vz : vz,
    prevPacketAtMs: prev ? prev.lastPacketAtMs : nowMs - 32,
    smoothVx: prev ? prev.smoothVx : vx,
    smoothVz: prev ? prev.smoothVz : vz,
    renderX: prev ? prev.renderX : x,
    renderZ: prev ? prev.renderZ : z,
    renderHeading: prev ? prev.renderHeading : heading,
    errX: prev?.errX ?? 0,
    errZ: prev?.errZ ?? 0,
    heading,
    level,
    hpPct,
    status,
    ghostRemainSec,
    tesseractColorId,
    energyColorId,
    tesseractMaterialId,
    enchantEnabled,
    enchantColorId,
    accountLevel,
    isHost: slot === 1,
    shiftSeconds,
    packetStamp,
    events,
    lastWeaponId,
    lastWeaponRank,
    lastWeaponTier,
    fireSeq,
    fireAngle,
    fireTargetDist,
    secondWeaponId: prev?.secondWeaponId ?? 'lance',
    secondWeaponRank: 0,
    secondFireSeq: prev?.secondFireSeq ?? 0,
    secondFireAngle: 0,
    orbitRank,
    shieldRank,
    auraRank,
    pendulumRank,
    minkowskiRank,
    inLobby,
    lobbyReady,
    lobbyEmote,
    bossDmgSeq,
    bossDmgTotal,
    bossDmgTargetSyncId,
    killSyncId1,
    killSyncId2,
    killSeq,
    killX,
    killZ,
    killTier,
    lastPacketAtMs: nowMs,
    connected: true,
    netTransport: 'p2p',
    netRttMs: prev?.netRttMs,
    netJitterMs: prev?.netJitterMs,
    avgPacketIntervalMs: prev?.avgPacketIntervalMs,
  };
}

/**
 * Compact binary host sync packet supporting up to 2 bosses and 24 enemy corrections per frame.
 */
export function encodeBinaryHostSync(params: {
  runState: 'lobby' | 'in_game' | 'ended';
  seed: number;
  arenaId: SpawnArenaId;
  mapStyleId?: MapStyleId;
  elapsedSec: number;
  tsModMs: number;
  weatherKind?: AtmosphericEventKind | null;
  weatherRemainSec?: number;
  bosses?: CoopHostBossState[];
  enemies?: EnemySample[];
}): ArrayBuffer {
  const bosses = (params.bosses ?? []).slice(0, 3);
  const enemies = (params.enemies ?? []).slice(0, 24);
  const HEADER_SIZE = 18;
  const BOSS_SIZE = 24;
  const ENEMY_SIZE = 13;
  const buf = new ArrayBuffer(HEADER_SIZE + bosses.length * BOSS_SIZE + enemies.length * ENEMY_SIZE);
  const dv = new DataView(buf);
  let o = 0;

  const arenaIdx = Math.max(0, ARENA_IDS.indexOf(params.arenaId)) & 0x0f;
  const mapStyleIdx = Math.max(0, MAP_STYLE_IDS.indexOf(params.mapStyleId ?? 'default')) & 0x0f;

  dv.setUint8(o++, RTC_MSG_HOST_SYNC);
  dv.setUint8(o++, params.runState === 'in_game' ? 1 : params.runState === 'ended' ? 2 : 0);
  dv.setUint8(o++, arenaIdx | (mapStyleIdx << 4));
  dv.setUint8(o++, (bosses.length & 3) | ((enemies.length & 31) << 2));
  dv.setUint32(o, params.seed >>> 0, true); o += 4;
  dv.setFloat32(o, params.elapsedSec, true); o += 4;
  dv.setUint32(o, params.tsModMs >>> 0, true); o += 4;
  const weatherByte =
    params.weatherKind ? Math.max(0, WEATHER_KINDS.indexOf(params.weatherKind)) + 1 : 0;
  const weatherRemByte = Math.max(0, Math.min(255, Math.round(params.weatherRemainSec ?? 0)));
  dv.setUint8(o++, weatherByte);
  dv.setUint8(o++, weatherRemByte);

  for (const b of bosses) {
    dv.setUint32(o, b.syncId % 100000, true); o += 4;
    const bKindIdx = Math.max(0, BOSS_KINDS.indexOf(b.kind as BossKind));
    dv.setUint8(o++, bKindIdx);
    dv.setUint8(o++, ((b.phase & 7) << 1) | (b.invuln ? 1 : 0));
    dv.setUint8(o++, b.attackKind & 255);
    dv.setUint8(o++, b.attackSeq & 255);
    dv.setFloat32(o, b.x, true); o += 4;
    dv.setFloat32(o, b.z, true); o += 4;
    dv.setUint16(o, Math.max(0, Math.min(1000, Math.round(b.hpPermille))), true); o += 2;
    dv.setInt16(o, Math.round(b.dirRad * 1000), true); o += 2;
    const modIdx = b.modifier ? BOSS_MODIFIER_ORDER.indexOf(b.modifier) + 1 : 0;
    dv.setUint8(o++, modIdx & 0xff);
    dv.setUint8(o++, 0);
    dv.setUint16(o, 0, true); o += 2;
  }

  for (const e of enemies) {
    dv.setUint32(o, e.syncId >>> 0, true); o += 4;
    dv.setUint8(o++, Math.max(0, STANDARD_ENEMY_KINDS.indexOf(e.kind)));
    dv.setFloat32(o, e.x, true); o += 4;
    dv.setFloat32(o, e.z, true); o += 4;
  }

  return buf;
}

export function decodeBinaryHostSync(buf: ArrayBuffer): CoopHostSignal | null {
  if (buf.byteLength < 18) return null;
  const dv = new DataView(buf);
  let o = 0;
  if (dv.getUint8(o++) !== RTC_MSG_HOST_SYNC) return null;

  const rsByte = dv.getUint8(o++);
  const runState: CoopHostSignal['runState'] =
    rsByte === 1 ? 'in_game' : rsByte === 2 ? 'ended' : 'lobby';
  const arenaAndStyleByte = dv.getUint8(o++);
  const arenaId = ARENA_IDS[arenaAndStyleByte & 0x0f] ?? 'base';
  const mapStyleId: MapStyleId = MAP_STYLE_IDS[(arenaAndStyleByte >> 4) & 0x0f] ?? 'default';
  const counts = dv.getUint8(o++);
  const bossCount = counts & 3;
  const enemyCount = (counts >> 2) & 31;

  const seed = dv.getUint32(o, true); o += 4;
  const elapsedSec = dv.getFloat32(o, true); o += 4;
  if (!Number.isFinite(elapsedSec) || elapsedSec < 0 || rsByte > 2) return null;
  const tsModMs = dv.getUint32(o, true); o += 4;
  const weatherByte = dv.getUint8(o++);
  const weatherRemainSec = dv.getUint8(o++);
  const weatherKind: AtmosphericEventKind | null =
    weatherByte > 0 ? (WEATHER_KINDS[weatherByte - 1] ?? null) : null;

  const expectedSize = 18 + bossCount * 24 + enemyCount * 13;
  if (buf.byteLength < expectedSize) return null;

  const bosses: CoopHostBossState[] = [];
  for (let i = 0; i < bossCount; i++) {
    const syncId = dv.getUint32(o, true); o += 4;
    const kind = BOSS_KINDS[dv.getUint8(o++)] ?? 'boss_architect';
    const phaseInv = dv.getUint8(o++);
    const invuln = Boolean(phaseInv & 1);
    const phase = Math.max(1, (phaseInv >> 1) & 7);
    const attackKind = dv.getUint8(o++);
    const attackSeq = dv.getUint8(o++);
    const x = dv.getFloat32(o, true); o += 4;
    const z = dv.getFloat32(o, true); o += 4;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    const hpPermille = dv.getUint16(o, true); o += 2;
    const dirRad = dv.getInt16(o, true) / 1000; o += 2;
    const modIdx = dv.getUint8(o++);
    const modifier: EnemyModifierId | undefined = modIdx > 0 ? BOSS_MODIFIER_ORDER[modIdx - 1] : undefined;
    o += 3;
    bosses.push({ syncId, kind, x, z, hpPermille, phase, attackKind, attackSeq, invuln, dirRad, modifier });
  }

  const enemies: EnemySample[] = [];
  for (let i = 0; i < enemyCount; i++) {
    const syncId = dv.getUint32(o, true); o += 4;
    const kind = STANDARD_ENEMY_KINDS[dv.getUint8(o++)];
    const x = dv.getFloat32(o, true); o += 4;
    const z = dv.getFloat32(o, true); o += 4;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    if (syncId && kind) {
      enemies.push({ syncId, kind, x, z });
    }
  }

  return { runState, seed, arenaId, mapStyleId, elapsedSec, tsModMs, weatherKind, weatherRemainSec, bosses, enemies };
}

export function encodeBinaryPingPong(type: 3 | 4, sentAtMs: number): ArrayBuffer {
  const buf = new ArrayBuffer(10);
  const dv = new DataView(buf);
  dv.setUint8(0, type);
  dv.setUint8(1, 0);
  dv.setFloat64(2, sentAtMs, true);
  return buf;
}

export function decodeBinaryPingPong(buf: ArrayBuffer): { type: 3 | 4; sentAtMs: number } | null {
  if (buf.byteLength < 10) return null;
  const dv = new DataView(buf);
  const type = dv.getUint8(0);
  if (type !== RTC_MSG_PING && type !== RTC_MSG_PONG) return null;
  return { type, sentAtMs: dv.getFloat64(2, true) };
}

interface PeerRtcEntry {
  remoteSlot: number;
  pc: RTCPeerConnection;
  fastCh: RTCDataChannel | null;
  relCh: RTCDataChannel | null;
  state: 'connecting' | 'open' | 'failed';
  createdAtMs: number;
  lastAttemptMs: number;
  rttMs: number;
  jitterMs: number;
  lastRttSampleMs: number;
}

/**
 * Direct WebRTC P2P DataChannel bridge for ultra-low-latency co-op synchronization.
 * Piggybacks compact numeric SDP offers/answers over the existing TurboWarp room variable (`☁ SIG`)
 * so it works out-of-the-box on static hosts (GitHub Pages) with zero extra backend servers.
 * Falls back transparently to the TurboWarp relay whenever NAT/firewall blocks direct P2P.
 */
export class CoopRtcBridge {
  private readonly localSlot: number;
  private readonly sendSignalDigits: (digits: string) => void;
  private readonly onBinaryMessage: (remoteSlot: number, data: ArrayBuffer) => void;
  private readonly peers = new Map<number, PeerRtcEntry>();
  private readonly failedUntilMs = new Map<number, number>();
  private readonly seenSignalIds = new Set<string>();
  private signalSeq = Math.floor(Math.random() * 5000) + 1;
  private pingTimer: number | null = null;
  private disposed = false;

  constructor(params: {
    localSlot: number;
    sendSignalDigits: (digits: string) => void;
    onBinaryMessage: (remoteSlot: number, data: ArrayBuffer) => void;
  }) {
    this.localSlot = params.localSlot;
    this.sendSignalDigits = params.sendSignalDigits;
    this.onBinaryMessage = params.onBinaryMessage;

    if (typeof window !== 'undefined' && typeof RTCPeerConnection !== 'undefined') {
      this.pingTimer = window.setInterval(() => this.sendPings(), 1500);
    }
  }

  public isSupported(): boolean {
    return typeof RTCPeerConnection !== 'undefined';
  }

  /**
   * Called whenever a remote slot is observed in the room.
   * Deterministic initiator rule: lower slot sends the Offer to prevent signaling glare.
   */
  public ensurePeer(remoteSlot: number): void {
    if (this.disposed || !this.isSupported()) return;
    if (remoteSlot === this.localSlot || remoteSlot < 1 || remoteSlot > 9) return;
    // Only the lower slot initiates the offer
    if (this.localSlot > remoteSlot) return;

    const now = Date.now();
    const backoffUntil = this.failedUntilMs.get(remoteSlot) ?? 0;
    if (now < backoffUntil) return;

    const existing = this.peers.get(remoteSlot);
    if (existing) {
      if (existing.state === 'open') return;
      // Allow connecting attempt up to 8s before resetting & backing off
      if (existing.state === 'connecting' && now - existing.createdAtMs < 8000) return;
      this.closePeer(remoteSlot, 12_000);
      return;
    }

    void this.initiateOffer(remoteSlot);
  }

  public handleSignalDigits(digits: string): void {
    if (this.disposed || !this.isSupported()) return;
    const msg = decodeRtcSignalDigits(digits);
    if (!msg || msg.t !== this.localSlot || msg.f === this.localSlot) return;
    const dedupKey = `${msg.f}:${msg.k}:${msg.i}`;
    if (this.seenSignalIds.has(dedupKey)) return;
    this.seenSignalIds.add(dedupKey);
    if (this.seenSignalIds.size > 64) {
      const first = this.seenSignalIds.values().next().value;
      if (first) this.seenSignalIds.delete(first);
    }

    if (msg.k === 'o') {
      void this.acceptOffer(msg.f, msg.s);
    } else if (msg.k === 'a') {
      void this.acceptAnswer(msg.f, msg.s);
    }
  }

  private async gatherLocalSdp(pc: RTCPeerConnection, timeoutMs = 850): Promise<string | null> {
    if (pc.iceGatheringState === 'complete') {
      return pc.localDescription?.sdp ?? null;
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        pc.removeEventListener('icegatheringstatechange', onState);
        pc.removeEventListener('icecandidate', onCand);
        clearTimeout(timer);
        resolve(pc.localDescription?.sdp ?? null);
      };
      const onState = () => {
        if (pc.iceGatheringState === 'complete') done();
      };
      const onCand = (ev: RTCPeerConnectionIceEvent) => {
        if (ev.candidate === null) done();
      };
      const timer = setTimeout(done, timeoutMs);
      pc.addEventListener('icegatheringstatechange', onState);
      pc.addEventListener('icecandidate', onCand);
    });
  }

  private createEntry(remoteSlot: number): PeerRtcEntry {
    const pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS });
    const entry: PeerRtcEntry = {
      remoteSlot,
      pc,
      fastCh: null,
      relCh: null,
      state: 'connecting',
      createdAtMs: Date.now(),
      lastAttemptMs: Date.now(),
      rttMs: 28,
      jitterMs: 5,
      lastRttSampleMs: 0,
    };

    pc.onconnectionstatechange = () => {
      if (this.disposed) return;
      const st = pc.connectionState;
      if (st === 'failed' || st === 'closed' || st === 'disconnected') {
        this.closePeer(remoteSlot, 12_000);
      }
    };

    pc.ondatachannel = (ev) => {
      this.wireChannel(entry, ev.channel);
    };

    this.peers.set(remoteSlot, entry);
    return entry;
  }

  private wireChannel(entry: PeerRtcEntry, ch: RTCDataChannel): void {
    ch.binaryType = 'arraybuffer';
    if (ch.label === 'mg_fast') {
      entry.fastCh = ch;
    } else {
      entry.relCh = ch;
    }

    ch.onopen = () => {
      if (this.disposed) return;
      if (entry.fastCh?.readyState === 'open' || entry.relCh?.readyState === 'open') {
        entry.state = 'open';
        this.failedUntilMs.delete(entry.remoteSlot);
        // Immediate initial ping to calibrate RTT right away
        try {
          ch.send(encodeBinaryPingPong(RTC_MSG_PING, Date.now()));
        } catch {
          // Ignore
        }
      }
    };

    ch.onclose = () => {
      if (entry.fastCh?.readyState !== 'open' && entry.relCh?.readyState !== 'open') {
        this.closePeer(entry.remoteSlot, 8000);
      }
    };

    ch.onmessage = (ev) => {
      if (this.disposed) return;
      if (!(ev.data instanceof ArrayBuffer) || ev.data.byteLength > 65536) return;
      const buf = ev.data;
      const pp = decodeBinaryPingPong(buf);
      if (pp) {
        if (pp.type === RTC_MSG_PING) {
          try {
            ch.send(encodeBinaryPingPong(RTC_MSG_PONG, pp.sentAtMs));
          } catch {
            // Ignore
          }
        } else {
          const sampleRtt = Math.max(2, Math.min(600, Date.now() - pp.sentAtMs));
          if (entry.lastRttSampleMs > 0) {
            const diff = Math.abs(sampleRtt - entry.rttMs);
            entry.jitterMs = entry.jitterMs * 0.78 + diff * 0.22;
            entry.rttMs = entry.rttMs * 0.72 + sampleRtt * 0.28;
          } else {
            entry.rttMs = sampleRtt;
            entry.jitterMs = Math.max(2, sampleRtt * 0.12);
          }
          entry.lastRttSampleMs = Date.now();
        }
        return;
      }
      this.onBinaryMessage(entry.remoteSlot, buf);
    };
  }

  private async initiateOffer(remoteSlot: number): Promise<void> {
    try {
      const entry = this.createEntry(remoteSlot);
      const fastCh = entry.pc.createDataChannel('mg_fast', {
        ordered: false,
        maxRetransmits: 0,
      });
      const relCh = entry.pc.createDataChannel('mg_rel', {
        ordered: true,
      });
      this.wireChannel(entry, fastCh);
      this.wireChannel(entry, relCh);

      const offer = await entry.pc.createOffer();
      await entry.pc.setLocalDescription(offer);
      const sdp = await this.gatherLocalSdp(entry.pc, 850);
      if (!sdp || this.disposed) return;

      const digits = encodeRtcSignalDigits({
        f: this.localSlot,
        t: remoteSlot,
        k: 'o',
        i: ++this.signalSeq,
        s: sdp,
      });
      this.sendSignalDigits(digits);
    } catch {
      this.closePeer(remoteSlot, 15_000);
    }
  }

  private async acceptOffer(remoteSlot: number, sdp: string): Promise<void> {
    try {
      this.closePeer(remoteSlot, 0);
      const entry = this.createEntry(remoteSlot);
      await entry.pc.setRemoteDescription({ type: 'offer', sdp });
      const answer = await entry.pc.createAnswer();
      await entry.pc.setLocalDescription(answer);
      const localSdp = await this.gatherLocalSdp(entry.pc, 850);
      if (!localSdp || this.disposed) return;

      const digits = encodeRtcSignalDigits({
        f: this.localSlot,
        t: remoteSlot,
        k: 'a',
        i: ++this.signalSeq,
        s: localSdp,
      });
      this.sendSignalDigits(digits);
    } catch {
      this.closePeer(remoteSlot, 15_000);
    }
  }

  private async acceptAnswer(remoteSlot: number, sdp: string): Promise<void> {
    const entry = this.peers.get(remoteSlot);
    if (!entry || entry.pc.signalingState !== 'have-local-offer') return;
    try {
      await entry.pc.setRemoteDescription({ type: 'answer', sdp });
    } catch {
      this.closePeer(remoteSlot, 15_000);
    }
  }

  private sendPings(): void {
    if (this.disposed) return;
    const now = Date.now();
    const pingBuf = encodeBinaryPingPong(RTC_MSG_PING, now);
    this.peers.forEach((entry) => {
      if (entry.state !== 'open') return;
      const ch = entry.fastCh?.readyState === 'open' ? entry.fastCh : entry.relCh;
      if (ch && ch.readyState === 'open') {
        try {
          ch.send(pingBuf);
        } catch {
          // Ignore transient send errors
        }
      }
    });
  }

  public broadcastFast(buf: ArrayBuffer): number {
    let sent = 0;
    this.peers.forEach((entry) => {
      const ch = entry.fastCh?.readyState === 'open' ? entry.fastCh : entry.relCh;
      if (ch && ch.readyState === 'open' && ch.bufferedAmount < 16384) {
        try {
          ch.send(buf);
          sent++;
        } catch {
          // Ignore
        }
      }
    });
    return sent;
  }

  public broadcastReliable(buf: ArrayBuffer): number {
    let sent = 0;
    this.peers.forEach((entry) => {
      const ch = entry.relCh?.readyState === 'open' ? entry.relCh : entry.fastCh;
      if (ch && ch.readyState === 'open' && ch.bufferedAmount < 32768) {
        try {
          ch.send(buf);
          sent++;
        } catch {
          // Ignore
        }
      }
    });
    return sent;
  }

  public isPeerDirect(remoteSlot: number): boolean {
    const entry = this.peers.get(remoteSlot);
    if (!entry) return false;
    return (
      entry.fastCh?.readyState === 'open' || entry.relCh?.readyState === 'open'
    );
  }

  public getDirectPeerCount(): number {
    let n = 0;
    this.peers.forEach((entry) => {
      if (entry.fastCh?.readyState === 'open' || entry.relCh?.readyState === 'open') n++;
    });
    return n;
  }

  public getPeerStats(remoteSlot: number): { direct: boolean; rttMs: number; jitterMs: number } {
    const entry = this.peers.get(remoteSlot);
    if (!entry || !this.isPeerDirect(remoteSlot)) {
      return { direct: false, rttMs: 0, jitterMs: 0 };
    }
    return {
      direct: true,
      rttMs: Math.round(entry.rttMs),
      jitterMs: Math.round(entry.jitterMs * 10) / 10,
    };
  }

  public closePeer(remoteSlot: number, backoffMs = 0): void {
    const entry = this.peers.get(remoteSlot);
    if (entry) {
      try {
        entry.fastCh?.close();
      } catch {}
      try {
        entry.relCh?.close();
      } catch {}
      try {
        entry.pc.close();
      } catch {}
      this.peers.delete(remoteSlot);
    }
    if (backoffMs > 0) {
      this.failedUntilMs.set(remoteSlot, Date.now() + backoffMs);
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    for (const slot of Array.from(this.peers.keys())) {
      this.closePeer(slot, 0);
    }
    this.failedUntilMs.clear();
    this.seenSignalIds.clear();
  }
}
