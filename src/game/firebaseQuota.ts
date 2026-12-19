export type QuotaCategory = 'profile' | 'leaderboard' | 'rooms' | 'members';

export interface CategoryQuotaCounts {
  reads: number;
  writes: number;
}

export interface FirebaseQuotaSnapshot {
  reads: number;
  writes: number;
  deletes: number;
  realtimePushes: number;
  activeListeners: number;
  twPacketsSent: number;
  twPacketsReceived: number;
  twDigitsSent: number;
  twDigitsReceived: number;
  byCategory: Record<QuotaCategory, CategoryQuotaCounts>;
}

export const SPARK_ENTERPRISE_LIMITS = {
  dailyReadUnits: 50_000,
  dailyWriteUnits: 40_000,
  dailyRealtimeUpdates: 50_000,
} as const;

export interface DailyFirebaseQuotaInput {
  dailyActiveUsers: number;
  avgRunsPerUser: number;
  coopShare: number;
  avgCoopLobbyMin: number;
  avgPartySize: number;
  useLegacyPolling?: boolean;
}

export interface DailyFirebaseQuotaProjection {
  dailyReads: number;
  dailyWrites: number;
  dailyRealtimeUpdates: number;
  readPct: number;
  writePct: number;
  realtimePct: number;
  maxSafeDau: number;
}

const telemetryState: FirebaseQuotaSnapshot = {
  reads: 0,
  writes: 0,
  deletes: 0,
  realtimePushes: 0,
  activeListeners: 0,
  twPacketsSent: 0,
  twPacketsReceived: 0,
  twDigitsSent: 0,
  twDigitsReceived: 0,
  byCategory: {
    profile: { reads: 0, writes: 0 },
    leaderboard: { reads: 0, writes: 0 },
    rooms: { reads: 0, writes: 0 },
    members: { reads: 0, writes: 0 },
  },
};

export function recordFirestoreRead(category: QuotaCategory, count = 1): void {
  const n = Math.max(0, Math.floor(count));
  if (n <= 0) return;
  telemetryState.reads += n;
  telemetryState.byCategory[category].reads += n;
}

export function recordFirestoreWrite(category: QuotaCategory, count = 1): void {
  const n = Math.max(0, Math.floor(count));
  if (n <= 0) return;
  telemetryState.writes += n;
  telemetryState.byCategory[category].writes += n;
}

export function recordFirestoreDelete(category: QuotaCategory, count = 1): void {
  const n = Math.max(0, Math.floor(count));
  if (n <= 0) return;
  telemetryState.deletes += n;
  telemetryState.writes += n;
  telemetryState.byCategory[category].writes += n;
}

export function recordFirestoreRealtimePush(count = 1): void {
  const n = Math.max(0, Math.floor(count));
  if (n <= 0) return;
  telemetryState.realtimePushes += n;
}

export function adjustActiveFirestoreListeners(delta: number): void {
  telemetryState.activeListeners = Math.max(0, telemetryState.activeListeners + Math.trunc(delta));
}

export function recordTurboWarpSend(_varName: string, digitsLength: number): void {
  telemetryState.twPacketsSent += 1;
  telemetryState.twDigitsSent += Math.max(0, Math.floor(digitsLength));
}

export function recordTurboWarpReceive(_varName: string, digitsLength: number): void {
  telemetryState.twPacketsReceived += 1;
  telemetryState.twDigitsReceived += Math.max(0, Math.floor(digitsLength));
}

export function resetFirebaseQuotaTelemetry(): void {
  telemetryState.reads = 0;
  telemetryState.writes = 0;
  telemetryState.deletes = 0;
  telemetryState.realtimePushes = 0;
  telemetryState.activeListeners = 0;
  telemetryState.twPacketsSent = 0;
  telemetryState.twPacketsReceived = 0;
  telemetryState.twDigitsSent = 0;
  telemetryState.twDigitsReceived = 0;
  telemetryState.byCategory = {
    profile: { reads: 0, writes: 0 },
    leaderboard: { reads: 0, writes: 0 },
    rooms: { reads: 0, writes: 0 },
    members: { reads: 0, writes: 0 },
  };
}

export function getFirebaseQuotaSnapshot(): FirebaseQuotaSnapshot {
  return {
    ...telemetryState,
    byCategory: {
      profile: { ...telemetryState.byCategory.profile },
      leaderboard: { ...telemetryState.byCategory.leaderboard },
      rooms: { ...telemetryState.byCategory.rooms },
      members: { ...telemetryState.byCategory.members },
    },
  };
}

function roundPct(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Deterministic daily quota projection model for Magic Geometry on Firestore Enterprise Spark tier.
 * Compares the hybrid Firestore + TurboWarp architecture against legacy 4.5s lobby polling.
 */
export function estimateDailyFirebaseQuota(
  input: DailyFirebaseQuotaInput
): DailyFirebaseQuotaProjection {
  const dau = Math.max(1, Math.floor(input.dailyActiveUsers));
  const avgRuns = Math.max(0.5, Number(input.avgRunsPerUser) || 1);
  const coopShare = Math.max(0, Math.min(1, Number(input.coopShare) || 0));
  const lobbyMin = Math.max(0.25, Number(input.avgCoopLobbyMin) || 1);
  const partySize = Math.max(2, Math.min(9, Math.round(input.avgPartySize) || 2));
  const useLegacyPolling = Boolean(input.useLegacyPolling);

  const totalPlayerRuns = dau * avgRuns;
  const coopPlayerRuns = totalPlayerRuns * coopShare;
  const totalCoopRooms = coopPlayerRuns / partySize;

  // Profile hydration (1 getDoc on login) + amortized cached Top-50 leaderboard & room browser reads
  const loginReads = dau * 2;
  const browseReads = dau * 20;

  // Hybrid Co-op room lifecycle: initial room get + bounded member list on join + onSnapshot bootstrap
  const hybridReadsPerRoom = 2 + partySize * (partySize + 2.5);

  // Legacy architecture polled Firestore members every 4.5s during lobby wait across all seated clients
  const legacyPollsPerClient = (lobbyMin * 60) / 4.5;
  const legacyPollingReadsPerRoom = useLegacyPolling
    ? legacyPollsPerClient * partySize * Math.max(partySize, 7.5)
    : 0;

  const readsPerCoopLobby = hybridReadsPerRoom + legacyPollingReadsPerRoom;

  // Writes: 2 docs per synced run (users_v3 + leaderboard_v3) + Co-op room/member lifecycle
  const runSyncWrites = totalPlayerRuns * 2;
  const writesPerCoopLobby = useLegacyPolling
    ? 4 + partySize * 5
    : 3 + partySize * 2.5;

  // Realtime updates: room state changes & member join/leave snapshots
  const realtimePushesPerRoom = partySize * (partySize + 3);

  const dailyReads = Math.round(loginReads + browseReads + totalCoopRooms * readsPerCoopLobby);
  const dailyWrites = Math.round(runSyncWrites + totalCoopRooms * writesPerCoopLobby);
  const dailyRealtimeUpdates = Math.round(totalCoopRooms * realtimePushesPerRoom);

  const readPct = roundPct((dailyReads / SPARK_ENTERPRISE_LIMITS.dailyReadUnits) * 100);
  const writePct = roundPct((dailyWrites / SPARK_ENTERPRISE_LIMITS.dailyWriteUnits) * 100);
  const realtimePct = roundPct(
    (dailyRealtimeUpdates / SPARK_ENTERPRISE_LIMITS.dailyRealtimeUpdates) * 100
  );

  // Keep 15% safety headroom under Spark daily caps
  const readsPerDau = dailyReads / dau;
  const writesPerDau = dailyWrites / dau;
  const realtimePerDau = dailyRealtimeUpdates / dau;

  const safeMaxByReads =
    readsPerDau > 0 ? Math.floor((SPARK_ENTERPRISE_LIMITS.dailyReadUnits * 0.85) / readsPerDau) : 99999;
  const safeMaxByWrites =
    writesPerDau > 0
      ? Math.floor((SPARK_ENTERPRISE_LIMITS.dailyWriteUnits * 0.85) / writesPerDau)
      : 99999;
  const safeMaxByRealtime =
    realtimePerDau > 0
      ? Math.floor((SPARK_ENTERPRISE_LIMITS.dailyRealtimeUpdates * 0.85) / realtimePerDau)
      : 99999;

  const maxSafeDau = Math.max(1, Math.min(safeMaxByReads, safeMaxByWrites, safeMaxByRealtime));

  return {
    dailyReads,
    dailyWrites,
    dailyRealtimeUpdates,
    readPct,
    writePct,
    realtimePct,
    maxSafeDau,
  };
}
