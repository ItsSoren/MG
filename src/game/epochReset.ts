// One-time V4 Global Epoch Reset + OG Veteran detection.
// Clears all pre-V4 local saves & stale cloud caches while preserving OG eligibility
// so returning players automatically unlock the OG Compensation Pack + Matrix Glitch skin.

const V4_OG_RESET_EPOCH_KEY = 'mg_v4_og_reset_epoch_v1';
export const V4_OG_ELIGIBLE_KEY = 'mg_v4_og_eligible_v1';
/** UTC cutoff: any Firestore user/leaderboard document last updated before this instant is pre-reset. */
export const V4_RESET_CUTOFF_MS = Date.parse('2026-12-25T09:00:00.000Z');

const PRIOR_PLAY_DETECTION_KEYS = [
  'magic_geometry_progression_v3',
  'magic_geometry_progression_v2',
  'magic_geometry_progression_v1',
  'hyperplan_monolith_career_v1',
  'hyperplan_merits_v1',
  'magic_geometry_weapon_tree_v1',
  'magic_geometry_v4_meta_v1',
  'mg_mega_push_epoch_v4',
];

const ACCOUNT_DATA_KEYS_TO_RESET = [
  'hyperplan_monolith_career_v1',
  'hyperplan_monolith_codex_v2',
  'magic_geometry_progression_v3',
  'magic_geometry_progression_v2',
  'magic_geometry_progression_v1',
  'magic_geometry_missions_v1',
  'hyperplan_merits_v1',
  'magic_geometry_weapon_tree_v1',
  'magic_geometry_v4_meta_v1',
  'mg_leaderboard_shared_v2',
  'mg_last_sync_hash_v2',
  'mg_leaderboard_shared_v3',
  'mg_last_sync_hash_v3',
  'mg_leaderboard_shared_v4',
  'mg_last_sync_hash_v4',
  'mg_cd_board_refresh_ts',
  'mg_cd_cloud_sync_ts',
  'mg_cd_rooms_refresh_ts',
  'mg_cd_create_room_ts',
  'magic_geometry_intro_completed_v1',
];

export function isV4OgEligible(): boolean {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(V4_OG_ELIGIBLE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markV4OgEligible(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(V4_OG_ELIGIBLE_KEY, '1');
  } catch {
    // Ignore storage access errors
  }
}

function detectPriorLocalPlay(): boolean {
  for (const key of PRIOR_PLAY_DETECTION_KEYS) {
    const val = localStorage.getItem(key);
    if (val && val.length > 0) return true;
  }
  return false;
}

export function runMegaPushEpochResetOnce(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    if (localStorage.getItem(V4_OG_RESET_EPOCH_KEY) === '1') return;
    if (detectPriorLocalPlay()) {
      localStorage.setItem(V4_OG_ELIGIBLE_KEY, '1');
    }
    for (const key of ACCOUNT_DATA_KEYS_TO_RESET) {
      localStorage.removeItem(key);
    }
    localStorage.setItem(V4_OG_RESET_EPOCH_KEY, '1');
  } catch {
    // Ignore storage access errors
  }
}
