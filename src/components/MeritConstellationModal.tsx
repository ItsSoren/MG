import { AnimatePresence, motion } from 'motion/react';
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CONSTELLATION_EDGES,
  MERIT_KILLS_COST,
  MERIT_MAX_CAPS,
  MERIT_POWERFUL_COST,
  MERIT_SKILLS,
  MERIT_SKILL_ORDER,
  MERIT_TIER_META,
  MERIT_TIER_WEIGHT,
  MERIT_ULTIMATE_COST,
  areAllMeritsCrafted,
  computeMeritBonuses,
  countSocketedByTier,
  forgeMeritsBatch,
  formatSkillLiveEffect,
  formatSkillShortBadge,
  getMaxForgeableCount,
  getMeritSkillText,
  getSkillPowerUnits,
  getTotalMeritCounts,
  moveSocketedMeritOrb,
  socketMeritOrb,
  unsocketAllMerits,
  unsocketMeritOrb,
} from '../game/merits';
import {
  CONSTELLATION_UNLOCK_LEVELS,
  getUnlockKey,
  getUnlockTierForLevel,
  isConstellationSkillUnlocked,
} from '../game/progression';
import {
  WEAPON_DEFS,
  getWeaponBaseText,
  getWeaponUltimateText,
  getWeaponVariantText,
  isCrossBranchUltimate,
} from '../game/catalog';
import { WEAPON_ROLE_TEXT_CLASS } from '../game/weaponLocalization';
import {
  SANCTUARY_WEAPON_EDGES,
  SANCTUARY_WEAPON_NODE_MAP,
  SANCTUARY_WEAPON_NODES,
  SANCTUARY_WEAPON_TIER_ANCHORS,
  getPrerequisiteVariantsForUltimate,
  getUltimateCostEscalation,
  getVariantCost,
  getWeaponMasteryBonus,
  getWeaponMasteryNextDeltaPills,
  getWeaponMasteryRankCost,
  getWeaponMasteryStatPills,
  getWeaponMaxMasteryRank,
  getWeaponNodeUnlockStats,
  getWeaponTreeSummary,
  hasUltimatePrerequisiteMet,
  isDefaultUnlockedUltimate,
  isUltimateUnlocked,
  isVariantUnlocked,
  purchaseWeaponMasteryRank,
  purchaseWeaponUltimate,
  purchaseWeaponVariant,
} from '../game/weaponTree';
import type { MonolithSceneRenderer } from '../game/monolithRenderer';
import type {
  AbilityRarity,
  MeritSkillId,
  MeritStore,
  MeritTier,
  UltimateVariantDef,
  UltimateVariantId,
  WeaponId,
  WeaponTreeStore,
  WeaponVariantDef,
  WeaponVariantId,
} from '../game/types';
import { AstralSkillLogo, MeritOrbVisual, PolygonResourceIcon } from './AstralIcons';
import { ChromeTiltButton, getRarityChromeTint } from './ChromeTiltCard';
import { emitPolygonSpendVfx } from '../game/polygonSpendVfx';
import { gameAudio } from '../game/sound';
import { UiIcon, WeaponIcon } from './MonolithIcons';
import {
  LOCKED_HATCH_STYLE,
  PolygonBadge,
  PurchaseStateCornerGlyph,
  type PurchaseVisualState,
} from './PolygonUi';
import { NotifyBadge, ScrollArea } from './ScrollArea';
import { type Language, useTranslation } from '../game/i18n';
import { PrismShardIcon, type V4HubTab } from './V4HubModal';

export interface SanctuaryAvatarState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  moveAmt: number;
}

export interface SanctuaryShrineDrop {
  id: number;
  tier: MeritTier;
  tierHex: number;
  value: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  age: number;
  scale: number;
}

export interface SanctuaryShrineRuntimeState {
  x: number;
  z: number;
  destroyed: boolean;
  forgingTimer: number;
  forgingDuration: number;
  forgingTierHex: number;
  shatterTimer: number;
  shatterDuration: number;
  pendingShatter: boolean;
  isNear: boolean;
  ejectCooldown: number;
  ejectQueue: Array<{ tier: MeritTier; tierHex: number; value: number }>;
  drops: SanctuaryShrineDrop[];
}

export const SANCTUARY_SHRINE_POS = { x: 0, z: -7.5 } as const;

export type SanctuaryMachineId = 'contracts' | 'cores' | 'calibration' | 'studio' | 'converter';

export const SANCTUARY_MACHINES: ReadonlyArray<{
  id: SanctuaryMachineId;
  x: number;
  z: number;
  labelKey:
    | 'sanctuaryMachineContracts'
    | 'sanctuaryMachineCores'
    | 'sanctuaryMachineCalibration'
    | 'sanctuaryMachineStudio'
    | 'sanctuaryMachineConverter';
  colorHex: string;
}> = [
  { id: 'contracts', x: -9.5, z: -5.5, labelKey: 'sanctuaryMachineContracts', colorHex: '#F59E0B' },
  { id: 'cores', x: 9.5, z: -5.5, labelKey: 'sanctuaryMachineCores', colorHex: '#38BDF8' },
  { id: 'calibration', x: -9.5, z: 6.5, labelKey: 'sanctuaryMachineCalibration', colorHex: '#EF4444' },
  { id: 'studio', x: 9.5, z: 6.5, labelKey: 'sanctuaryMachineStudio', colorHex: '#06B6D4' },
  { id: 'converter', x: 0, z: 9.5, labelKey: 'sanctuaryMachineConverter', colorHex: '#0284C7' },
];

export function createInitialSanctuaryShrineState(
  destroyed = false
): SanctuaryShrineRuntimeState {
  return {
    x: SANCTUARY_SHRINE_POS.x,
    z: SANCTUARY_SHRINE_POS.z,
    destroyed,
    forgingTimer: 0,
    forgingDuration: 0.8,
    forgingTierHex: 0x10b981,
    shatterTimer: 0,
    shatterDuration: 3.6,
    pendingShatter: false,
    isNear: false,
    ejectCooldown: 0,
    ejectQueue: [],
    drops: [],
  };
}

interface MeritConstellationModalProps {
  store: MeritStore;
  weaponTree: WeaponTreeStore;
  accountLevel: number;
  missionTier?: number;
  unseenKeys?: Set<string>;
  onAcknowledgeKeys?: (keys: string[]) => void;
  rendererRef: RefObject<MonolithSceneRenderer | null>;
  avatarRef: RefObject<SanctuaryAvatarState>;
  shrineRef: RefObject<SanctuaryShrineRuntimeState>;
  onChangeStore: (next: MeritStore) => void;
  onChangeWeaponTree: (next: WeaponTreeStore) => void;
  onActiveSkillChange?: (skillId: MeritSkillId | null) => void;
  onActiveWeaponChange?: (weaponId: WeaponId | null) => void;
  onForgeOrSocketPulse?: (strength?: number) => void;
  onOpenV4Hub?: (tab: V4HubTab) => void;
  onOpenStudio?: () => void;
  prismShards?: number;
  onClose: () => void;
}

interface DragState {
  tier: MeritTier;
  source:
    | { kind: 'reserve' }
    | { kind: 'socket'; skillId: MeritSkillId; slotIdx: number };
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  moved: boolean;
}

interface FlyingReserveOrb {
  id: number;
  tier: MeritTier;
  value: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

const SANCTUARY_SPEED = 21.0; // 2x speed vs base Tesseract
const ISO_VERTICAL_COMP = 1.26;
// Exact integer floor-tile multiples for 100% invisible toroidal wrap-around teleport
const SANCTUARY_TILE_WORLD = 240 / 14;
const WRAP_SPAN_X = 12 * SANCTUARY_TILE_WORLD;
const WRAP_MIN_X = 24 - WRAP_SPAN_X * 0.5;
const WRAP_MAX_X = 24 + WRAP_SPAN_X * 0.5;
const WRAP_SPAN_Z = 8 * SANCTUARY_TILE_WORLD;
const WRAP_MIN_Z = -WRAP_SPAN_Z * 0.5;
const WRAP_MAX_Z = WRAP_SPAN_Z * 0.5;

const MERIT_TIER_DROP_HEX: Record<MeritTier, number> = {
  normal: 0x10b981,
  powerful: 0x0ea5e9,
  ultimate: 0xc026d3,
};

const MERIT_COUNT = MERIT_SKILL_ORDER.length;
const WEAPON_COUNT = SANCTUARY_WEAPON_NODES.length;
const TIER_ANCHOR_COUNT = SANCTUARY_WEAPON_TIER_ANCHORS.length;
const SHRINE_PROJ_IDX = MERIT_COUNT + WEAPON_COUNT + 2 + TIER_ANCHOR_COUNT;

// Unified projection coordinate table: [0..9] Merit stars, [10..28] Weapon plinths, [29..30] Wing titles, [31..34] Weapon tier anchors, [35] Merit Shrine
const ALL_PROJECTED_COORDS: Array<{ worldX: number; worldZ: number; worldY: number }> = [
  ...MERIT_SKILL_ORDER.map((id) => ({
    worldX: MERIT_SKILLS[id].worldX,
    worldZ: MERIT_SKILLS[id].worldZ,
    worldY: MERIT_SKILLS[id].worldY ?? 1.65,
  })),
  ...SANCTUARY_WEAPON_NODES.map((n) => ({
    worldX: n.worldX,
    worldZ: n.worldZ,
    worldY: 1.55,
  })),
  { worldX: -26.5, worldZ: -22.5, worldY: 0.15 },
  { worldX: 42.0, worldZ: -35.5, worldY: 0.15 },
  ...SANCTUARY_WEAPON_TIER_ANCHORS.map((a) => ({
    worldX: a.worldX,
    worldZ: a.worldZ,
    worldY: 0.12,
  })),
  { worldX: SANCTUARY_SHRINE_POS.x, worldZ: SANCTUARY_SHRINE_POS.z, worldY: 9.8 },
];

const WEAPON_INDEX_BY_ID = new Map<WeaponId, number>(
  SANCTUARY_WEAPON_NODES.map((n, idx) => [n.weaponId, idx])
);

const RARITY_ACCENT: Record<AbilityRarity, { border: string; badgeBg: string; badgeText: string; labelFr: string; labelEn: string }> = {
  common: {
    border: '#52525B',
    badgeBg: '#F4F4F5',
    badgeText: '#3F3F46',
    labelFr: 'COMMUNE',
    labelEn: 'COMMON',
  },
  rare: {
    border: '#0284C7',
    badgeBg: '#E0F2FE',
    badgeText: '#0369A1',
    labelFr: 'RARE',
    labelEn: 'RARE',
  },
  epic: {
    border: '#7C3AED',
    badgeBg: '#EDE9FE',
    badgeText: '#6D28D9',
    labelFr: 'ÉPIQUE',
    labelEn: 'EPIC',
  },
  mythic: {
    border: '#059669',
    badgeBg: '#ECFDF5',
    badgeText: '#047857',
    labelFr: 'MYTHIQUE',
    labelEn: 'MYTHIC',
  },
};

interface MapTreeBranchNode {
  key: string;
  tier: 'root' | 'variant' | 'ultimate';
  col: 0 | 1 | 2;
  row: number;
  rowCount: number;
  worldX: number;
  worldZ: number;
  worldY: number;
  variant?: WeaponVariantDef;
  ultimate?: UltimateVariantDef;
}

interface MapTreeBranchEdge {
  key: string;
  fromKey: string;
  toKey: string;
  variantId?: WeaponVariantId;
  ultimateId?: UltimateVariantId;
}

function buildWeaponMapTreeLayout(weaponId: WeaponId): {
  nodes: MapTreeBranchNode[];
  edges: MapTreeBranchEdge[];
  centerWorldX: number;
  centerWorldZ: number;
} {
  const anchor = SANCTUARY_WEAPON_NODE_MAP[weaponId];
  const def = WEAPON_DEFS[weaponId];
  const variants = def.variants ?? [];
  const rawUltimates = def.ultimates ?? [];

  // Order ultimates by average parent variant index so connectors never zigzag or cross awkwardly
  const ultimates = [...rawUltimates]
    .map((u, origIdx) => {
      const parentIndices: number[] = [];
      variants.forEach((v, vIdx) => {
        if (v.ultimateIds.includes(u.id)) parentIndices.push(vIdx);
      });
      const avgParent =
        parentIndices.length > 0
          ? parentIndices.reduce((a, b) => a + b, 0) / parentIndices.length
          : origIdx;
      return { u, origIdx, avgParent, parentCount: parentIndices.length };
    })
    .sort((a, b) => {
      if (Math.abs(a.avgParent - b.avgParent) > 0.001) return a.avgParent - b.avgParent;
      return a.origIdx - b.origIdx;
    })
    .map((entry) => entry.u);

  const nodes: MapTreeBranchNode[] = [
    {
      key: `root:${weaponId}`,
      tier: 'root',
      col: 0,
      row: 0,
      rowCount: 1,
      worldX: anchor.worldX,
      worldZ: anchor.worldZ,
      worldY: 1.55,
    },
  ];
  const edges: MapTreeBranchEdge[] = [];

  const varSpanZ = variants.length >= 3 ? 10.6 : 8.8;
  variants.forEach((v, vIdx) => {
    const zOff = (vIdx - (variants.length - 1) * 0.5) * varSpanZ;
    const vKey = `var:${v.id}`;
    nodes.push({
      key: vKey,
      tier: 'variant',
      col: 1,
      row: vIdx,
      rowCount: Math.max(1, variants.length),
      worldX: anchor.worldX + 10.4,
      worldZ: anchor.worldZ + zOff,
      worldY: 0.65,
      variant: v,
    });
    edges.push({
      key: `root->${v.id}`,
      fromKey: `root:${weaponId}`,
      toKey: vKey,
      variantId: v.id,
    });
  });

  const ultSpanZ = ultimates.length >= 4 ? 7.4 : 8.2;
  ultimates.forEach((u, uIdx) => {
    const zOff = (uIdx - (ultimates.length - 1) * 0.5) * ultSpanZ;
    const uKey = `ult:${u.id}`;
    nodes.push({
      key: uKey,
      tier: 'ultimate',
      col: variants.length > 0 ? 2 : 1,
      row: uIdx,
      rowCount: Math.max(1, ultimates.length),
      worldX: anchor.worldX + 21.2,
      worldZ: anchor.worldZ + zOff,
      worldY: 0.65,
      ultimate: u,
    });
  });

  if (variants.length > 0) {
    variants.forEach((v) => {
      v.ultimateIds.forEach((uId) => {
        if (ultimates.some((u) => u.id === uId)) {
          edges.push({
            key: `${v.id}->${uId}`,
            fromKey: `var:${v.id}`,
            toKey: `ult:${uId}`,
            variantId: v.id,
            ultimateId: uId,
          });
        }
      });
    });
  } else {
    ultimates.forEach((u) => {
      edges.push({
        key: `root->${u.id}`,
        fromKey: `root:${weaponId}`,
        toKey: `ult:${u.id}`,
        ultimateId: u.id,
      });
    });
  }

  return {
    nodes,
    edges,
    centerWorldX: anchor.worldX + 10.5,
    centerWorldZ: anchor.worldZ,
  };
}

function LockGlyph({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="4" y="9" width="12" height="8.5" rx="1.2" stroke="currentColor" strokeWidth="1.9" />
      <path d="M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9" stroke="currentColor" strokeWidth="1.9" />
    </svg>
  );
}

function formatCompactKills(n: number, lang: Language = 'fr'): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 100_000) return `${Math.round(n / 1000)}k`;
  if (n >= 10_000) return `${(n / 1000).toFixed(1)}k`;
  return n.toLocaleString(lang === 'en' ? 'en-US' : 'fr-FR');
}

export function MeritConstellationModal({
  store,
  weaponTree,
  accountLevel,
  missionTier,
  unseenKeys,
  onAcknowledgeKeys,
  rendererRef,
  avatarRef,
  shrineRef,
  onChangeStore,
  onChangeWeaponTree,
  onActiveSkillChange,
  onActiveWeaponChange,
  onForgeOrSocketPulse,
  onOpenV4Hub,
  onOpenStudio,
  prismShards,
  onClose,
}: MeritConstellationModalProps) {
  const { t, lang } = useTranslation();

  const nodeWrapperElsRef = useRef<Map<MeritSkillId, HTMLDivElement>>(new Map());
  const weaponWrapperElsRef = useRef<Map<WeaponId, HTMLDivElement>>(new Map());
  const treeNodeElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const treeLineElsRef = useRef<Map<string, SVGPathElement>>(new Map());
  const treeHaloLineElsRef = useRef<Map<string, SVGPathElement>>(new Map());
  const headerRef = useRef<HTMLElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);
  const footerTrayRef = useRef<HTMLDivElement | null>(null);
  const detailBarRef = useRef<HTMLDivElement | null>(null);
  const shatterFlashRef = useRef<HTMLDivElement | null>(null);
  const shatterDetonatedRef = useRef(false);
  const wingLabelElsRef = useRef<[HTMLDivElement | null, HTMLDivElement | null]>([null, null]);
  const tierAnchorElsRef = useRef<Array<HTMLDivElement | null>>([]);
  const shrineLabelElRef = useRef<HTMLDivElement | null>(null);
  const reserveSlotElsRef = useRef<Record<MeritTier, HTMLDivElement | null>>({
    normal: null,
    powerful: null,
    ultimate: null,
  });
  const lineElsRef = useRef<Map<string, SVGLineElement>>(new Map());
  const weaponLineElsRef = useRef<Map<string, SVGLineElement>>(new Map());
  const tetherLineRef = useRef<SVGLineElement | null>(null);
  const popoverCardRef = useRef<HTMLDivElement | null>(null);
  const socketOrbElsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const projectedPxRef = useRef<Array<{ x: number; y: number }>>(
    ALL_PROJECTED_COORDS.map(() => ({
      x: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 640,
      y: typeof window !== 'undefined' ? window.innerHeight * 0.5 : 360,
    }))
  );
  const treeProjectedPxRef = useRef<Array<{ x: number; y: number }>>(
    Array.from({ length: 12 }, () => ({ x: 640, y: 360 }))
  );

  // Playable 3D Tesseract Sanctuary controls (2x speed WASD/ZQSD/Arrows + drag steer + quick-travel)
  const keysHeldRef = useRef<Set<string>>(new Set());
  const autopilotTargetRef = useRef<{ x: number; z: number } | null>(null);
  const steerPointerRef = useRef<{
    pointerId: number;
    originX: number;
    originY: number;
    curX: number;
    curY: number;
    active: boolean;
  } | null>(null);
  const nextDropIdRef = useRef<number>(1);
  const pendingVisualReserveRef = useRef<Record<MeritTier, number>>({
    normal: 0,
    powerful: 0,
    ultimate: 0,
  });

  const [pinnedSkill, setPinnedSkill] = useState<MeritSkillId | null>(null);
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId | null>(null);
  const [hoveredWeapon, setHoveredWeapon] = useState<WeaponId | null>(null);
  const [hoveredTreeVariant, setHoveredTreeVariant] = useState<WeaponVariantId | null>(null);
  const [hoveredTreeUlt, setHoveredTreeUlt] = useState<UltimateVariantId | null>(null);
  const [focusedTreeNodeKey, setFocusedTreeNodeKey] = useState<string | null>(null);
  const [nearbyTarget, setNearbyTarget] = useState<
    | { kind: 'merit'; id: MeritSkillId }
    | { kind: 'weapon'; id: WeaponId }
    | { kind: 'shrine' }
    | { kind: 'machine'; id: SanctuaryMachineId }
    | null
  >(null);
  const [activeWing, setActiveWing] = useState<'merits' | 'center' | 'weapons'>('center');

  const [dropHoverSkill, setDropHoverSkill] = useState<MeritSkillId | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [forgeOpen, setForgeOpen] = useState<boolean>(false);
  const [forgeQty, setForgeQty] = useState<Record<MeritTier, number>>({
    normal: 1,
    powerful: 1,
    ultimate: 1,
  });
  const [pendingVisualReserve, setPendingVisualReserve] = useState<Record<MeritTier, number>>({
    normal: 0,
    powerful: 0,
    ultimate: 0,
  });
  const [flyingOrbs, setFlyingOrbs] = useState<FlyingReserveOrb[]>([]);
  const [padPulseKey, setPadPulseKey] = useState<Record<MeritTier, number>>({
    normal: 0,
    powerful: 0,
    ultimate: 0,
  });
  const [toastMsg, setToastMsg] = useState<{ id: number; label: string; accent?: string } | null>(
    null
  );

  // Keep Shrine destroyed state synchronized with persistent MeritStore
  const isShrineDestroyed = Boolean(store.shrineDestroyed || areAllMeritsCrafted(store));
  useEffect(() => {
    const sh = shrineRef.current;
    if (sh && !sh.pendingShatter && sh.shatterTimer <= 0) {
      sh.destroyed = isShrineDestroyed;
    }
  }, [isShrineDestroyed, shrineRef]);

  // Flush any pending visual drops if modal unmounts early (store is already persisted on forge)
  useEffect(() => {
    const sh = shrineRef.current;
    return () => {
      pendingVisualReserveRef.current = { normal: 0, powerful: 0, ultimate: 0 };
      if (sh) {
        sh.ejectQueue.length = 0;
        sh.drops.length = 0;
        sh.forgingTimer = 0;
        if (sh.pendingShatter) {
          sh.pendingShatter = false;
          sh.destroyed = true;
        }
      }
    };
  }, [shrineRef]);

  // Reset Tesseract slightly north-west in world space (shifts projected West Wing stars downward on screen)
  // so Cadence/Amplitude and other Merit stars stay clear of the fixed top-left header on open
  useEffect(() => {
    if (avatarRef.current) {
      avatarRef.current.x = -4.5;
      avatarRef.current.z = -1.0;
      avatarRef.current.vx = 0;
      avatarRef.current.vz = 0;
      avatarRef.current.heading = 0;
      avatarRef.current.moveAmt = 0;
    }
    autopilotTargetRef.current = null;
  }, [avatarRef]);

  const bonuses = useMemo(() => computeMeritBonuses(store, accountLevel), [store, accountLevel]);
  const totalOwnedByTier = useMemo(() => getTotalMeritCounts(store), [store]);
  const treeSummary = useMemo(() => getWeaponTreeSummary(weaponTree), [weaponTree]);

  const totalSocketedCount = useMemo(
    () => MERIT_SKILL_ORDER.reduce((acc, id) => acc + store.sockets[id].length, 0),
    [store]
  );

  const activeSkillId = selectedWeapon
    ? null
    : drag
      ? dropHoverSkill
      : pinnedSkill;
  const activeWeaponId = selectedWeapon ?? hoveredWeapon;

  useEffect(() => {
    onActiveSkillChange?.(activeSkillId);
  }, [activeSkillId, onActiveSkillChange]);

  useEffect(() => {
    onActiveWeaponChange?.(activeWeaponId);
  }, [activeWeaponId, onActiveWeaponChange]);

  const triggerToast = useCallback((label: string, accent = '#0E0E10') => {
    const id = Date.now() + Math.random();
    setToastMsg({ id, label, accent });
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => {
      setToastMsg((prev) => (prev && prev.id === toastMsg.id ? null : prev));
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const glideTo = useCallback((x: number, z: number) => {
    autopilotTargetRef.current = { x, z };
    gameAudio.playUiSelect();
  }, []);

  const activeMapTree = useMemo(
    () => (selectedWeapon ? buildWeaponMapTreeLayout(selectedWeapon) : null),
    [selectedWeapon]
  );

  const openWeaponOnMap = useCallback(
    (weaponId: WeaponId) => {
      setPinnedSkill(null);
      setHoveredTreeVariant(null);
      setHoveredTreeUlt(null);
      setFocusedTreeNodeKey(`root:${weaponId}`);
      setSelectedWeapon((prev) => {
        const next = prev === weaponId ? null : weaponId;
        treeProjectedPxRef.current = [];
        if (!next) {
          setFocusedTreeNodeKey(null);
        }
        return next;
      });
      gameAudio.playUiSelect();
    },
    []
  );

  // 60fps loop: drive Tesseract at 2x speed, project all 3D Merit Stars + Weapon Plinths, sync SVG conduits & orbiting orbs
  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let lastNow = performance.now();
    let hudSyncAccum = 0;

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const tSec = now / 1000;

      // 1. Update playable 3D Tesseract movement (2x speed, exact isometric vertical compensation)
      const av = avatarRef.current;
      if (av) {
        const keys = keysHeldRef.current;
        let sx = 0;
        let sy = 0;
        if (!forgeOpen) {
          if (keys.has('w') || keys.has('z') || keys.has('arrowup')) sy -= 1;
          if (keys.has('s') || keys.has('arrowdown')) sy += 1;
          if (keys.has('a') || keys.has('q') || keys.has('arrowleft')) sx -= 1;
          if (keys.has('d') || keys.has('arrowright')) sx += 1;
        }

        const sp = steerPointerRef.current;
        if (sx === 0 && sy === 0 && sp && sp.active) {
          const pdx = sp.curX - sp.originX;
          const pdy = sp.curY - sp.originY;
          const pd = Math.hypot(pdx, pdy);
          if (pd > 10) {
            const mag = Math.min(1, pd / 56);
            sx = (pdx / pd) * mag;
            sy = (pdy / pd) * mag;
          }
        }

        let wx = 0;
        let wz = 0;
        if (Math.abs(sx) > 0.01 || Math.abs(sy) > 0.01) {
          autopilotTargetRef.current = null;
          const len = Math.hypot(sx, sy);
          const nx = len > 1 ? sx / len : sx;
          const ny = len > 1 ? sy / len : sy;
          const compY = ny * ISO_VERTICAL_COMP;
          // Exact screen-to-isometric world transform for camera at (+42, +38, +42)
          wx = (nx + compY) * 0.70710678;
          wz = (compY - nx) * 0.70710678;
        } else if (autopilotTargetRef.current) {
          const tx = autopilotTargetRef.current.x - av.x;
          const tz = autopilotTargetRef.current.z - av.z;
          const dist = Math.hypot(tx, tz);
          if (dist < 0.45) {
            autopilotTargetRef.current = null;
          } else {
            const ease = Math.min(1, dist / 3.5);
            wx = (tx / dist) * ease;
            wz = (tz / dist) * ease;
          }
        }

        const targetVx = wx * SANCTUARY_SPEED;
        const targetVz = wz * SANCTUARY_SPEED;
        const smooth = 1 - Math.exp(-14 * dt);
        av.vx += (targetVx - av.vx) * smooth;
        av.vz += (targetVz - av.vz) * smooth;
        av.x += av.vx * dt;
        av.z += av.vz * dt;

        // Seamless invisible toroidal wrap-around teleport (exact integer floor-tile shift)
        let wrapDx = 0;
        let wrapDz = 0;
        if (av.x < WRAP_MIN_X) wrapDx = WRAP_SPAN_X;
        else if (av.x > WRAP_MAX_X) wrapDx = -WRAP_SPAN_X;
        if (av.z < WRAP_MIN_Z) wrapDz = WRAP_SPAN_Z;
        else if (av.z > WRAP_MAX_Z) wrapDz = -WRAP_SPAN_Z;
        if (wrapDx !== 0 || wrapDz !== 0) {
          av.x += wrapDx;
          av.z += wrapDz;
          if (autopilotTargetRef.current) {
            autopilotTargetRef.current.x += wrapDx;
            autopilotTargetRef.current.z += wrapDz;
          }
          rendererRef.current?.shiftSanctuaryCamera(wrapDx, wrapDz);
        }

        const spd = Math.hypot(av.vx, av.vz);
        av.moveAmt = Math.min(1, spd / SANCTUARY_SPEED);
        if (spd > 0.35) {
          av.heading = Math.atan2(av.vz, av.vx);
        }

        // 1b. Update 3D Merit Shrine forging animation, orb ejection, floor bounce/roll physics & player magnet pickup
        const sh = shrineRef.current;
        if (sh) {
          if (sh.forgingTimer > 0) {
            sh.forgingTimer = Math.max(0, sh.forgingTimer - dt);
          }

          if (sh.ejectQueue.length > 0) {
            sh.ejectCooldown -= dt;
            while (sh.ejectQueue.length > 0 && sh.ejectCooldown <= 0) {
              const item = sh.ejectQueue.shift()!;
              sh.ejectCooldown += 0.048;
              const angle = Math.random() * Math.PI * 2;
              const outSpeed = 4.2 + Math.random() * 4.6;
              sh.drops.push({
                id: nextDropIdRef.current++,
                tier: item.tier,
                tierHex: item.tierHex,
                value: item.value,
                x: sh.x + Math.cos(angle) * 0.45,
                y: 2.35,
                z: sh.z + Math.sin(angle) * 0.45,
                vx: Math.cos(angle) * outSpeed,
                vy: 6.4 + Math.random() * 3.2,
                vz: Math.sin(angle) * outSpeed,
                rotX: Math.random() * Math.PI * 2,
                rotZ: Math.random() * Math.PI * 2,
                age: 0,
                scale: item.tier === 'ultimate' ? 1.24 : item.tier === 'powerful' ? 1.1 : 0.96,
              });
            }
          } else if (sh.pendingShatter && sh.forgingTimer <= 0.08) {
            sh.pendingShatter = false;
            sh.destroyed = true;
            sh.shatterDuration = 3.6;
            sh.shatterTimer = sh.shatterDuration;
            shatterDetonatedRef.current = false;
            setForgeOpen(false);
            setSelectedWeapon(null);
            setPinnedSkill(null);
            gameAudio.playForge();
            onForgeOrSocketPulse?.(0.9);
          }

          if (sh.shatterTimer > 0) {
            sh.shatterTimer = Math.max(0, sh.shatterTimer - dt);
            const shatterP = 1 - sh.shatterTimer / Math.max(0.01, sh.shatterDuration);
            if (!shatterDetonatedRef.current && shatterP >= 0.28) {
              shatterDetonatedRef.current = true;
              gameAudio.playUltimate();
              gameAudio.playIntroGlassShatter();
              onForgeOrSocketPulse?.(1.85);
            }
            const flashEl = shatterFlashRef.current;
            if (flashEl) {
              if (shatterP < 0.28) {
                const charge = shatterP / 0.28;
                flashEl.style.opacity = (charge * charge * 0.24).toFixed(3);
                flashEl.style.background =
                  'radial-gradient(circle at 50% 44%, rgba(165,243,252,0.55) 0%, rgba(14,14,16,0.55) 100%)';
              } else {
                const boom = Math.min(1, (shatterP - 0.28) / 0.34);
                const fade = Math.max(0, Math.pow(1 - boom, 2.1));
                flashEl.style.opacity = (fade * 0.82).toFixed(3);
                flashEl.style.background =
                  boom < 0.22
                    ? 'radial-gradient(circle at 50% 44%, #FFFFFF 0%, rgba(186,230,253,0.92) 42%, rgba(254,240,138,0.35) 100%)'
                    : 'radial-gradient(circle at 50% 44%, rgba(254,240,138,0.75) 0%, rgba(56,189,248,0.45) 45%, rgba(14,14,16,0) 100%)';
              }
            }
          } else if (shatterFlashRef.current && shatterFlashRef.current.style.opacity !== '0') {
            shatterFlashRef.current.style.opacity = '0';
          }

          // Floor gravity + bounce + rolling + magnet pickup into 2D Reserve Pad
          const pickupScratch = [{ worldX: 0, worldY: 0, worldZ: 0 }];
          const pickupPxScratch = [{ x: 0, y: 0 }];
          for (let i = sh.drops.length - 1; i >= 0; i--) {
            const d = sh.drops[i];
            d.age += dt;
            d.vy -= 18.8 * dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            d.z += d.vz * dt;

            if (d.y <= 0.34) {
              d.y = 0.34;
              if (d.vy < -1.15) {
                d.vy = -d.vy * 0.46;
                d.vx *= 0.86;
                d.vz *= 0.86;
              } else {
                d.vy = 0;
                const floorDrag = Math.exp(-2.8 * dt);
                d.vx *= floorDrag;
                d.vz *= floorDrag;
              }
            } else {
              const airDrag = Math.exp(-0.45 * dt);
              d.vx *= airDrag;
              d.vz *= airDrag;
            }

            d.rotZ -= d.vx * dt * 2.5;
            d.rotX += d.vz * dt * 2.5;

            const toAvX = av.x - d.x;
            const toAvZ = av.z - d.z;
            const distAv = Math.hypot(toAvX, toAvZ);
            if (d.age > 0.22 && distAv > 0.001) {
              if (distAv < 13.5) {
                const steerDamp = Math.exp(-3.6 * dt);
                d.vx *= steerDamp;
                d.vz *= steerDamp;
                const pull = (64 + (13.5 - distAv) * 16) * dt;
                d.vx += (toAvX / distAv) * pull;
                d.vz += (toAvZ / distAv) * pull;
                if (distAv < 5.5) {
                  d.vy += (1.15 - d.y) * 11 * dt;
                }
              } else if (d.age > 0.65 && distAv < 28) {
                const longPull = 40 * dt;
                d.vx += (toAvX / distAv) * longPull;
                d.vz += (toAvZ / distAv) * longPull;
              }
            }

            if (d.age > 0.2 && distAv < 1.95) {
              pickupScratch[0].worldX = d.x;
              pickupScratch[0].worldY = d.y;
              pickupScratch[0].worldZ = d.z;
              let startX = window.innerWidth * 0.5;
              let startY = window.innerHeight * 0.5;
              if (rendererRef.current?.projectConstellationNodes(pickupScratch, pickupPxScratch)) {
                startX = pickupPxScratch[0].x;
                startY = pickupPxScratch[0].y;
              }
              const slotEl = reserveSlotElsRef.current[d.tier];
              let endX = window.innerWidth * 0.5;
              let endY = window.innerHeight - 44;
              if (slotEl) {
                const rect = slotEl.getBoundingClientRect();
                endX = rect.left + Math.min(34, rect.width * 0.25);
                endY = rect.top + rect.height * 0.5;
              }
              const orbPayload: FlyingReserveOrb = {
                id: d.id,
                tier: d.tier,
                value: d.value,
                startX,
                startY,
                endX,
                endY,
              };
              sh.drops.splice(i, 1);
              gameAudio.playUiSelect();
              setFlyingOrbs((prev) => [...prev, orbPayload]);
            }
          }
        }

        // Periodic lightweight HUD proximity & wing indicator check (~10 Hz)
        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.1) {
          hudSyncAccum = 0;
          const wing: 'merits' | 'center' | 'weapons' =
            av.x < -7 ? 'merits' : av.x > 9 ? 'weapons' : 'center';
          setActiveWing((prev) => (prev === wing ? prev : wing));

          let bestDist = 4.8;
          let found:
            | { kind: 'merit'; id: MeritSkillId }
            | { kind: 'weapon'; id: WeaponId }
            | { kind: 'shrine' }
            | { kind: 'machine'; id: SanctuaryMachineId }
            | null = null;

          const shrineDist = Math.hypot(
            av.x - SANCTUARY_SHRINE_POS.x,
            av.z - SANCTUARY_SHRINE_POS.z
          );
          if (shrineRef.current) {
            shrineRef.current.isNear = shrineDist < 9.4;
          }
          if (shrineDist < 9.0) {
            bestDist = shrineDist;
            found = { kind: 'shrine' };
          }

          for (let i = 0; i < SANCTUARY_MACHINES.length; i++) {
            const m = SANCTUARY_MACHINES[i];
            const d = Math.hypot(av.x - m.x, av.z - m.z);
            if (d < 4.8 && d < bestDist) {
              bestDist = d;
              found = { kind: 'machine', id: m.id };
            }
          }

          for (let i = 0; i < MERIT_COUNT; i++) {
            const id = MERIT_SKILL_ORDER[i];
            const d = Math.hypot(av.x - MERIT_SKILLS[id].worldX, av.z - MERIT_SKILLS[id].worldZ);
            if (d < bestDist) {
              bestDist = d;
              found = { kind: 'merit', id };
            }
          }
          for (let i = 0; i < WEAPON_COUNT; i++) {
            const wn = SANCTUARY_WEAPON_NODES[i];
            const d = Math.hypot(av.x - wn.worldX, av.z - wn.worldZ);
            if (d < bestDist) {
              bestDist = d;
              found = { kind: 'weapon', id: wn.weaponId };
            }
          }
          setNearbyTarget((prev) => {
            if (!prev && !found) return prev;
            if (prev && found && prev.kind === found.kind) {
              if (prev.kind === 'shrine' && found.kind === 'shrine') return prev;
              if (prev.kind !== 'shrine' && found.kind !== 'shrine' && prev.id === found.id) {
                return prev;
              }
            }
            return found;
          });
        }
      }

      // 2. Sync floating 3D Tesseract star heights (phase-locked to renderer time) before projection
      const animT = rendererRef.current?.getLastConstellationTimeSec() ?? tSec;
      for (let i = 0; i < MERIT_COUNT; i++) {
        const skillId = MERIT_SKILL_ORDER[i];
        const baseFloatY = MERIT_SKILLS[skillId].worldY ?? 1.65;
        const floatBob = Math.sin(animT * 1.15 + i * 0.65) * 0.36;
        const unlocked = isConstellationSkillUnlocked(skillId, accountLevel);
        ALL_PROJECTED_COORDS[i].worldY = unlocked
          ? baseFloatY + floatBob
          : Math.max(0.95, (baseFloatY + floatBob) * 0.78);
      }

      // Project all 3D Merit stars + Weapon plinths + Wing floor titles + Merit Shrine to viewport pixels
      const projOk = rendererRef.current?.projectConstellationNodes(
        ALL_PROJECTED_COORDS,
        projectedPxRef.current
      );

      if (projOk) {
        const pts = projectedPxRef.current;
        const vw = window.innerWidth || 1280;
        const vh = window.innerHeight || 720;
        const headerBottom = headerRef.current
          ? Math.ceil(headerRef.current.getBoundingClientRect().bottom)
          : 78;
        const trayRect = footerTrayRef.current?.getBoundingClientRect();
        const detailRect = detailBarRef.current?.getBoundingClientRect();
        const footerRect = footerRef.current?.getBoundingClientRect();
        const footerTop =
          trayRect && trayRect.height > 0
            ? Math.ceil(trayRect.top)
            : detailRect && detailRect.height > 0
              ? Math.ceil(detailRect.top)
              : footerRect && footerRect.height > 0
                ? Math.ceil(footerRect.top)
                : vh;
        const minBannerX = Math.min(96, vw * 0.5);
        const maxBannerX = Math.max(minBannerX, vw - 96);
        const minBannerY = headerBottom + 36;
        const maxBannerY = Math.max(minBannerY, footerTop - 36);

        for (let i = 0; i < MERIT_COUNT; i++) {
          const skillId = MERIT_SKILL_ORDER[i];
          const el = nodeWrapperElsRef.current.get(skillId);
          const pt = pts[i];
          if (el && pt) {
            el.style.transform = `translate3d(${pt.x}px, ${pt.y}px, 0)`;
            const hidden =
              pt.y < headerBottom + 16 ||
              pt.y > footerTop - 28 ||
              pt.x < -64 ||
              pt.x > vw + 64;
            el.style.opacity = hidden ? '0' : '';
            el.style.pointerEvents = hidden ? 'none' : '';
          }
        }

        for (let i = 0; i < WEAPON_COUNT; i++) {
          const wn = SANCTUARY_WEAPON_NODES[i];
          const el = weaponWrapperElsRef.current.get(wn.weaponId);
          const pt = pts[MERIT_COUNT + i];
          if (el && pt) {
            el.style.transform = `translate3d(${pt.x}px, ${pt.y}px, 0)`;
            const hidden =
              pt.y < headerBottom + 16 ||
              pt.y > footerTop - 28 ||
              pt.x < -64 ||
              pt.x > vw + 64;
            el.style.opacity = hidden ? '0' : '';
            el.style.pointerEvents = hidden ? 'none' : '';
          }
        }

        for (let w = 0; w < 2; w++) {
          const labelEl = wingLabelElsRef.current[w];
          const pt = pts[MERIT_COUNT + WEAPON_COUNT + w];
          if (labelEl && pt) {
            const nearViewport =
              pt.x >= -260 && pt.x <= vw + 260 && pt.y >= -220 && pt.y <= vh + 220;
            if (!nearViewport) {
              labelEl.style.opacity = '0';
              labelEl.style.transform = `translate3d(${pt.x}px, ${pt.y}px, 0)`;
            } else {
              const clampedX = Math.max(minBannerX, Math.min(maxBannerX, pt.x));
              const clampedY = Math.max(minBannerY, Math.min(maxBannerY, pt.y));
              labelEl.style.opacity = '1';
              labelEl.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0)`;
            }
          }
        }

        for (let tIdx = 0; tIdx < TIER_ANCHOR_COUNT; tIdx++) {
          const tierEl = tierAnchorElsRef.current[tIdx];
          const pt = pts[MERIT_COUNT + WEAPON_COUNT + 2 + tIdx];
          if (tierEl && pt) {
            tierEl.style.transform = `translate3d(${pt.x}px, ${pt.y}px, 0)`;
            const hidden =
              pt.y < headerBottom + 16 ||
              pt.y > footerTop - 16 ||
              pt.x < -64 ||
              pt.x > vw + 64;
            tierEl.style.opacity = hidden ? '0' : '';
          }
        }

        const shrineEl = shrineLabelElRef.current;
        const shrinePt = pts[SHRINE_PROJ_IDX];
        if (shrineEl && shrinePt) {
          shrineEl.style.transform = `translate3d(${shrinePt.x}px, ${shrinePt.y}px, 0)`;
          const hidden =
            shrinePt.y < headerBottom + 16 ||
            shrinePt.y > footerTop - 20 ||
            shrinePt.x < -64 ||
            shrinePt.x > vw + 64;
          shrineEl.style.opacity = hidden ? '0' : '';
          shrineEl.style.pointerEvents = hidden ? 'none' : '';
        }

        // Update West Wing Merit Constellation lines (3D Tesseract edges)
        for (let e = 0; e < CONSTELLATION_EDGES.length; e++) {
          const [a, b] = CONSTELLATION_EDGES[e];
          const lineEl = lineElsRef.current.get(`${a}-${b}`);
          if (!lineEl) continue;
          const idxA = MERIT_SKILL_ORDER.indexOf(a);
          const idxB = MERIT_SKILL_ORDER.indexOf(b);
          const pa = pts[idxA];
          const pb = pts[idxB];
          if (pa && pb) {
            lineEl.setAttribute('x1', String(pa.x));
            lineEl.setAttribute('y1', String(pa.y));
            lineEl.setAttribute('x2', String(pb.x));
            lineEl.setAttribute('y2', String(pb.y));
          }
        }

        // Update East Wing Weapon Tree conduit lines
        for (let e = 0; e < SANCTUARY_WEAPON_EDGES.length; e++) {
          const [a, b] = SANCTUARY_WEAPON_EDGES[e];
          const lineEl = weaponLineElsRef.current.get(`${a}-${b}`);
          if (!lineEl) continue;
          const idxA = WEAPON_INDEX_BY_ID.get(a);
          const idxB = WEAPON_INDEX_BY_ID.get(b);
          if (idxA === undefined || idxB === undefined) continue;
          const pa = pts[MERIT_COUNT + idxA];
          const pb = pts[MERIT_COUNT + idxB];
          if (pa && pb) {
            lineEl.setAttribute('x1', String(pa.x));
            lineEl.setAttribute('y1', String(pa.y));
            lineEl.setAttribute('x2', String(pb.x));
            lineEl.setAttribute('y2', String(pb.y));
          }
        }

        // Keep desktop Merit Inspector cleanly below the measured header (even if header wraps on narrow screens)
        if (popoverCardRef.current && headerRef.current && window.innerWidth >= 640) {
          const hdrBottom = Math.ceil(headerRef.current.getBoundingClientRect().bottom);
          popoverCardRef.current.style.top = `${Math.max(84, hdrBottom + 12)}px`;
        }

        // Deterministic non-overlapping 3-column weapon tree layout centered cleanly between header & bottom detail dock
        if (activeMapTree) {
          const nCount = activeMapTree.nodes.length;
          const tPts = treeProjectedPxRef.current;
          while (tPts.length < nCount) tPts.push({ x: 0, y: 0 });
          const vw = window.innerWidth || 1280;
          const vh = window.innerHeight || 720;
          const isDesktop = vw >= 640;

          const headerBottom = headerRef.current
            ? Math.ceil(headerRef.current.getBoundingClientRect().bottom)
            : isDesktop
              ? 78
              : 52;
          // Fixed reserved bottom space matching the locked corner-detail-bar height
          // so hovering cards NEVER shifts the tree layout (prevents hover oscillation loops).
          const detailReserve = isDesktop ? (vw >= 1024 ? 136 : 128) : 0;

          const safeTop = headerBottom + 10;
          const safeBottom = Math.max(safeTop + 200, vh - detailReserve - 10);
          const availH = Math.max(200, safeBottom - safeTop);

          let maxCol = 0;
          for (let ti = 0; ti < nCount; ti++) {
            if (activeMapTree.nodes[ti].col > maxCol) maxCol = activeMapTree.nodes[ti].col;
          }
          const colCount = Math.max(1, maxCol + 1);

          // Responsive column widths & spacing that scale up generously when viewport allows
          const colW =
            vw >= 1536 ? 304 : vw >= 1280 ? 264 : vw >= 1024 ? 224 : isDesktop ? 176 : 110;
          const totalColsW = colCount * colW;
          const marginX = vw >= 1280 ? 96 : isDesktop ? 64 : 20;
          const freeW = Math.max(totalColsW + (colCount - 1) * 12, vw - marginX);
          const maxGapX = vw >= 1536 ? 96 : vw >= 1280 ? 78 : isDesktop ? 56 : 18;
          const gapX = Math.min(
            maxGapX,
            Math.max(isDesktop ? 32 : 12, (freeW - totalColsW) / Math.max(1, colCount - 1))
          );
          const totalTreeW = (colCount - 1) * (colW + gapX) + colW;
          const treeStartX = (vw - totalTreeW) * 0.5 + colW * 0.5;

          const tIdxByKey = new Map<string, number>();
          const measuredHalfW: number[] = new Array(nCount);
          const fallbackH =
            vw >= 1536 ? 148 : vw >= 1280 ? 136 : vw >= 1024 ? 124 : isDesktop ? 110 : 80;
          const colIndices: number[][] = Array.from({ length: colCount }, () => []);
          const rawW: number[] = new Array(nCount);
          const rawH: number[] = new Array(nCount);

          for (let ti = 0; ti < nCount; ti++) {
            const tn = activeMapTree.nodes[ti];
            tIdxByKey.set(tn.key, ti);
            colIndices[tn.col].push(ti);
            const el = treeNodeElsRef.current.get(tn.key);
            // Read unscaled offset dimensions so transforms/scale never feed back into layout
            const cardEl = el?.firstElementChild as HTMLElement | null;
            rawW[ti] = cardEl && cardEl.offsetWidth > 40 ? cardEl.offsetWidth : colW;
            rawH[ti] = cardEl && cardEl.offsetHeight > 32 ? cardEl.offsetHeight : fallbackH;
          }

          const minGapY = vw >= 1280 ? 10 : isDesktop ? 8 : 6;
          const maxGapY = vw >= 1280 ? 28 : isDesktop ? 22 : 12;
          const centerY = (safeTop + safeBottom) * 0.5;

          for (let c = 0; c < colCount; c++) {
            const list = colIndices[c];
            if (list.length === 0) continue;
            list.sort((a, b) => activeMapTree.nodes[a].row - activeMapTree.nodes[b].row);
            let sumH = 0;
            for (let k = 0; k < list.length; k++) sumH += rawH[list[k]];
            const gapsCount = Math.max(0, list.length - 1);
            const minNeededH = sumH + gapsCount * minGapY;
            const colScale = minNeededH > availH ? Math.max(0.54, availH / minNeededH) : 1;
            const scaledGap =
              gapsCount > 0
                ? Math.max(minGapY * colScale, Math.min(maxGapY, (availH - sumH * colScale) / gapsCount))
                : 0;
            const totalColH = sumH * colScale + gapsCount * scaledGap;
            let cursorY = centerY - totalColH * 0.5;
            const px = treeStartX + c * (colW + gapX);

            for (let k = 0; k < list.length; k++) {
              const ti = list[k];
              const hScaled = rawH[ti] * colScale;
              const py = cursorY + hScaled * 0.5;
              cursorY += hScaled + scaledGap;

              tPts[ti].x = px;
              tPts[ti].y = py;
              measuredHalfW[ti] = rawW[ti] * 0.5 * colScale;

              const el = treeNodeElsRef.current.get(activeMapTree.nodes[ti].key);
              if (el) {
                el.style.transform =
                  colScale < 0.999
                    ? `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(${colScale.toFixed(4)})`
                    : `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
                el.style.opacity = '1';
                el.style.pointerEvents = 'auto';
              }
            }
          }

          // Clean horizontal cubic Bezier connectors anchored strictly from source right-edge to target left-edge
          for (let ei = 0; ei < activeMapTree.edges.length; ei++) {
            const edge = activeMapTree.edges[ei];
            const lEl = treeLineElsRef.current.get(edge.key);
            const hEl = treeHaloLineElsRef.current.get(edge.key);
            const iA = tIdxByKey.get(edge.fromKey);
            const iB = tIdxByKey.get(edge.toKey);
            if (iA !== undefined && iB !== undefined) {
              const pa = tPts[iA];
              const pb = tPts[iB];
              if (pa && pb) {
                const x1 = pa.x + measuredHalfW[iA] + 2;
                const y1 = pa.y;
                const x2 = pb.x - measuredHalfW[iB] - 2;
                const y2 = pb.y;
                const dx = Math.max(4, Math.min(28, (x2 - x1) * 0.5));
                const dPath = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
                if (lEl) lEl.setAttribute('d', dPath);
                if (hEl) hEl.setAttribute('d', dPath);
              }
            }
          }
        }

        // Update live optical tether line from pinned Merit Star to Inspector Card
        if (tetherLineRef.current && popoverCardRef.current && !forgeOpen && !selectedWeapon) {
          let anchorPt: { x: number; y: number } | undefined;
          if (activeSkillId) {
            const idx = MERIT_SKILL_ORDER.indexOf(activeSkillId);
            anchorPt = pts[idx];
          }
          const cardRect = popoverCardRef.current.getBoundingClientRect();
          if (anchorPt && cardRect.width > 0) {
            tetherLineRef.current.setAttribute('x1', String(anchorPt.x));
            tetherLineRef.current.setAttribute('y1', String(anchorPt.y));
            tetherLineRef.current.setAttribute('x2', String(cardRect.left));
            tetherLineRef.current.setAttribute('y2', String(cardRect.top + 48));
          }
        }
      }

      // 3. Orbit socketed Merit orbs with smooth 3D tilted depth
      for (let sIdx = 0; sIdx < MERIT_COUNT; sIdx++) {
        const skillId = MERIT_SKILL_ORDER[sIdx];
        const slots = store.sockets[skillId];
        if (slots.length === 0) continue;
        const count = slots.length;
        const orbitRadiusX = 33;
        const orbitRadiusY = 11.5;
        const orbitCenterY = -16;
        const tilt = (sIdx % 2 === 0 ? 1 : -1) * 0.22;
        const ct = Math.cos(tilt);
        const st = Math.sin(tilt);
        for (let idx = 0; idx < count; idx++) {
          const el = socketOrbElsRef.current.get(`${skillId}-${idx}`);
          if (!el) continue;
          const baseAng = (idx / count) * Math.PI * 2;
          const ang = reduced ? baseAng : baseAng + tSec * 1.15;
          const rawX = Math.cos(ang) * orbitRadiusX;
          const rawY = Math.sin(ang) * orbitRadiusY;
          const ox = rawX * ct - rawY * st;
          const oy = rawX * st + rawY * ct + orbitCenterY;
          const zDepth = Math.sin(ang);
          const perspScale = 0.72 + (zDepth + 1) * 0.22;
          const depthOpacity = zDepth < 0 ? 0.52 + (zDepth + 1) * 0.34 : 1;
          el.style.zIndex = zDepth < 0 ? '10' : '30';
          el.style.opacity = depthOpacity.toFixed(2);
          el.style.transform = `translate3d(${(ox - 10).toFixed(2)}px, ${(oy - 10).toFixed(2)}px, 0) scale(${perspScale.toFixed(3)})`;
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    store.sockets,
    accountLevel,
    rendererRef,
    avatarRef,
    shrineRef,
    activeSkillId,
    selectedWeapon,
    activeMapTree,
    forgeOpen,
    onForgeOrSocketPulse,
  ]);

  // Keyboard movement + Escape + E/Space proximity interaction
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (
        k === 'w' ||
        k === 'a' ||
        k === 's' ||
        k === 'd' ||
        k === 'z' ||
        k === 'q' ||
        k === 'arrowup' ||
        k === 'arrowdown' ||
        k === 'arrowleft' ||
        k === 'arrowright'
      ) {
        if (k.startsWith('arrow')) e.preventDefault();
        keysHeldRef.current.add(k);
        return;
      }

      if ((k === 'e' || k === ' ') && !forgeOpen && nearbyTarget) {
        e.preventDefault();
        if (nearbyTarget.kind === 'weapon') {
          openWeaponOnMap(nearbyTarget.id);
        } else if (nearbyTarget.kind === 'shrine') {
          setSelectedWeapon(null);
          setPinnedSkill(null);
          setForgeOpen(true);
          gameAudio.playUiSelect();
        } else if (nearbyTarget.kind === 'machine') {
          gameAudio.playUiSelect();
          if (nearbyTarget.id === 'studio') {
            onOpenStudio?.();
          } else {
            onOpenV4Hub?.(nearbyTarget.id);
          }
        } else {
          setSelectedWeapon(null);
          setPinnedSkill(nearbyTarget.id);
          gameAudio.playUiSelect();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (forgeOpen) setForgeOpen(false);
        else if (selectedWeapon) setSelectedWeapon(null);
        else if (pinnedSkill) setPinnedSkill(null);
        else onClose();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      keysHeldRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [forgeOpen, pinnedSkill, selectedWeapon, nearbyTarget, openWeaponOnMap, onOpenV4Hub, onOpenStudio, onClose]);

  const hitTestSkill = (clientX: number, clientY: number): MeritSkillId | null => {
    let bestId: MeritSkillId | null = null;
    let bestDist = 60;
    const pts = projectedPxRef.current;
    for (let i = 0; i < MERIT_COUNT; i++) {
      const id = MERIT_SKILL_ORDER[i];
      const pt = pts[i];
      if (!pt) continue;
      const d = Math.hypot(clientX - pt.x, clientY - pt.y);
      if (d < bestDist) {
        bestDist = d;
        bestId = id;
      }
    }
    return bestId;
  };

  // Drag-and-drop Merit Orbs onto West Wing Merit Stars
  useEffect(() => {
    if (!drag) return;

    const onPointerMove = (e: PointerEvent) => {
      const distMoved = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      const moved = drag.moved || distMoved > 6;
      setDrag((prev) => (prev ? { ...prev, curX: e.clientX, curY: e.clientY, moved } : null));
      if (moved) {
        setDropHoverSkill(hitTestSkill(e.clientX, e.clientY));
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const targetSkill = hitTestSkill(e.clientX, e.clientY);
      const targetUnlocked = targetSkill
        ? isConstellationSkillUnlocked(targetSkill, accountLevel)
        : false;

      if (drag.source.kind === 'reserve') {
        if (targetSkill && targetUnlocked) {
          onChangeStore(socketMeritOrb(store, targetSkill, drag.tier));
          gameAudio.playMeritSocket();
          setSelectedWeapon(null);
          setPinnedSkill(targetSkill);
          onForgeOrSocketPulse?.(0.55);
        } else if (targetSkill && !targetUnlocked) {
          gameAudio.playUiError();
          setSelectedWeapon(null);
          setPinnedSkill(targetSkill);
        }
      } else {
        const { skillId: fromId, slotIdx } = drag.source;
        if (!drag.moved) {
          onChangeStore(unsocketMeritOrb(store, fromId, slotIdx));
          gameAudio.playMeritUnsocket();
          onForgeOrSocketPulse?.(0.35);
        } else if (targetSkill && targetSkill !== fromId && targetUnlocked) {
          const targetDef = MERIT_SKILLS[targetSkill];
          if (store.sockets[targetSkill].length < targetDef.maxSlots) {
            onChangeStore(moveSocketedMeritOrb(store, fromId, slotIdx, targetSkill));
            gameAudio.playMeritSocket();
            setSelectedWeapon(null);
            setPinnedSkill(targetSkill);
            onForgeOrSocketPulse?.(0.55);
          }
        } else if (!targetSkill) {
          onChangeStore(unsocketMeritOrb(store, fromId, slotIdx));
          gameAudio.playMeritUnsocket();
          onForgeOrSocketPulse?.(0.35);
        }
      }

      setDrag(null);
      setDropHoverSkill(null);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [drag, store, accountLevel, onChangeStore, onForgeOrSocketPulse]);

  // Forge calculations (using shared Sanctuary Shrine batch helpers)
  const normalCapped = totalOwnedByTier.normal >= MERIT_MAX_CAPS.normal;
  const powerfulCapped = totalOwnedByTier.powerful >= MERIT_MAX_CAPS.powerful;
  const ultimateCapped = totalOwnedByTier.ultimate >= MERIT_MAX_CAPS.ultimate;

  const readyNormals = isShrineDestroyed ? 0 : getMaxForgeableCount(store, 'normal');
  const readyPowerfuls = isShrineDestroyed ? 0 : getMaxForgeableCount(store, 'powerful');
  const readyUltimates = isShrineDestroyed ? 0 : getMaxForgeableCount(store, 'ultimate');

  const canForgeNormal = readyNormals > 0;
  const canForgePowerful = readyPowerfuls > 0;
  const canForgeUltimate = readyUltimates > 0;
  const totalForgeReady = readyNormals + readyPowerfuls + readyUltimates;

  const killProgressPct = canForgeNormal
    ? 100
    : Math.min(100, (store.killBank / MERIT_KILLS_COST) * 100);
  const normalProgressPct = Math.min(100, (store.reserve.normal / MERIT_POWERFUL_COST) * 100);
  const powerfulProgressPct = Math.min(100, (store.reserve.powerful / MERIT_ULTIMATE_COST) * 100);

  const handleForgeBatch = (
    tier: MeritTier,
    requestedQty: number,
    targetEl?: Element | null
  ) => {
    if (isShrineDestroyed) return;
    const prevBank = store.killBank;
    const res = forgeMeritsBatch(store, tier, requestedQty);
    if (res.crafted <= 0) return;

    const spentPolygons = Math.max(0, prevBank - res.store.killBank);
    if (spentPolygons > 0) {
      emitPolygonSpendVfx({
        cost: spentPolygons,
        targetEl,
        color: tier === 'ultimate' ? '#9333EA' : tier === 'powerful' ? '#0284C7' : '#059669',
      });
    }

    gameAudio.playForge();
    onChangeStore(res.store);
    setForgeOpen(false);
    setForgeQty((q) => ({ ...q, [tier]: 1 }));

    // Defer visual reserve increment until each dropped 3D orb is collected and jumps into the Reserve Pad
    pendingVisualReserveRef.current[tier] += res.crafted;
    setPendingVisualReserve({ ...pendingVisualReserveRef.current });

    const sh = shrineRef.current;
    if (sh) {
      sh.forgingDuration = 0.65 + Math.min(0.65, res.crafted * 0.045);
      sh.forgingTimer = sh.forgingDuration;
      sh.forgingTierHex = MERIT_TIER_DROP_HEX[tier];
      sh.ejectCooldown = 0.24;
      for (let i = 0; i < res.crafted; i++) {
        sh.ejectQueue.push({
          tier,
          tierHex: MERIT_TIER_DROP_HEX[tier],
          value: 1,
        });
      }
      if (res.becameDestroyed) {
        sh.pendingShatter = true;
      }
    }

    // Glide Tesseract gently near the Shrine if far away so the player sees the minting & floor drops
    const av = avatarRef.current;
    if (av) {
      const dist = Math.hypot(av.x - SANCTUARY_SHRINE_POS.x, av.z - SANCTUARY_SHRINE_POS.z);
      if (dist > 12.5) {
        autopilotTargetRef.current = { x: SANCTUARY_SHRINE_POS.x, z: SANCTUARY_SHRINE_POS.z + 7.8 };
      }
    }

    const tierLabelFr =
      tier === 'ultimate' ? 'Ultime' : tier === 'powerful' ? 'Puissant' : 'Normal';
    const tierLabelEn =
      tier === 'ultimate' ? 'Ultimate' : tier === 'powerful' ? 'Powerful' : 'Normal';
    const toastAccent =
      tier === 'ultimate' ? '#9333EA' : tier === 'powerful' ? '#0284C7' : '#059669';
    triggerToast(
      res.becameDestroyed
        ? lang === 'fr'
          ? `+${res.crafted} Mérite ${tierLabelFr} · Sanctuaire détruit !`
          : `+${res.crafted} ${tierLabelEn} Merit · Shrine Shattered!`
        : lang === 'fr'
          ? `+${res.crafted} Mérite ${tierLabelFr} forgé — récupérez les mérites !`
          : `+${res.crafted} ${tierLabelEn} Merit forged — collect the merits!`,
      toastAccent
    );
    onForgeOrSocketPulse?.(tier === 'ultimate' ? 1.15 : tier === 'powerful' ? 0.85 : 0.65);
  };

  // Weapon Skill Tree purchase handlers (shared Mini-Tesseract wallet: store.killBank)
  const handleBuyVariant = (
    weaponId: WeaponId,
    variantId: WeaponVariantId,
    targetEl?: Element | null
  ) => {
    const prevBank = store.killBank;
    const res = purchaseWeaponVariant(weaponTree, store, weaponId, variantId);
    if (!res.bought) {
      gameAudio.playUiError();
      return;
    }
    const spent = Math.max(0, prevBank - res.meritStore.killBank);
    if (spent > 0) emitPolygonSpendVfx({ cost: spent, targetEl, color: '#4338CA' });
    gameAudio.playTreeBuyVariant();
    onChangeWeaponTree(res.tree);
    onChangeStore(res.meritStore);
    onForgeOrSocketPulse?.(0.75);
    const vDef = WEAPON_DEFS[weaponId].variants?.find((v) => v.id === variantId);
    const vLabel = vDef ? getWeaponVariantText(vDef, lang).name : variantId;
    triggerToast(
      lang === 'fr' ? `Variante débloquée · ${vLabel}` : `Variant unlocked · ${vLabel}`,
      '#4338CA'
    );
  };

  const handleBuyUltimate = (
    weaponId: WeaponId,
    ultimateId: UltimateVariantId,
    targetEl?: Element | null
  ) => {
    const prevBank = store.killBank;
    const res = purchaseWeaponUltimate(weaponTree, store, weaponId, ultimateId);
    if (!res.bought) {
      gameAudio.playUiError();
      return;
    }
    const spent = Math.max(0, prevBank - res.meritStore.killBank);
    if (spent > 0) emitPolygonSpendVfx({ cost: spent, targetEl, color: '#F59E0B' });
    gameAudio.playTreeBuyUltimate();
    onChangeWeaponTree(res.tree);
    onChangeStore(res.meritStore);
    onForgeOrSocketPulse?.(1.0);
    const uDef = WEAPON_DEFS[weaponId].ultimates?.find((u) => u.id === ultimateId);
    const uLabel = uDef ? getWeaponUltimateText(uDef, lang).name : ultimateId;
    triggerToast(
      lang === 'fr' ? `Ultime débloqué · ${uLabel}` : `Ultimate unlocked · ${uLabel}`,
      '#B45309'
    );
  };

  const handleBuyMastery = (weaponId: WeaponId, targetEl?: Element | null) => {
    const prevBank = store.killBank;
    const res = purchaseWeaponMasteryRank(weaponTree, store, weaponId);
    if (!res.bought) {
      gameAudio.playUiError();
      return;
    }
    const spent = Math.max(0, prevBank - res.meritStore.killBank);
    if (spent > 0) emitPolygonSpendVfx({ cost: spent, targetEl, color: '#0EA5E9' });
    gameAudio.playTreeMasteryUp();
    onChangeWeaponTree(res.tree);
    onChangeStore(res.meritStore);
    onForgeOrSocketPulse?.(0.65);
    const nextLv = res.tree.weaponRanks[weaponId] ?? 0;
    const maxLv = getWeaponMaxMasteryRank(weaponId);
    const wShort = getWeaponBaseText(WEAPON_DEFS[weaponId], lang).shortName;
    triggerToast(
      `${wShort} · ${lang === 'fr' ? 'Maîtrise' : 'Mastery'} Lv.${nextLv}/${maxLv}`,
      '#0E0E10'
    );
  };

  // Floor pointer steering handlers: drag on empty ground to pilot Tesseract; tap outside panels exits Weapon Tree or Inspector
  const lastCardPointerTypeRef = useRef<string>('mouse');
  const wasFocusedOnDownRef = useRef<boolean>(false);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag || forgeOpen) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    steerPointerRef.current = {
      pointerId: e.pointerId,
      originX: e.clientX,
      originY: e.clientY,
      curX: e.clientX,
      curY: e.clientY,
      active: true,
    };
    (e.currentTarget as HTMLDivElement).setPointerCapture?.(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const sp = steerPointerRef.current;
    if (!sp || !sp.active || sp.pointerId !== e.pointerId) return;
    sp.curX = e.clientX;
    sp.curY = e.clientY;
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const sp = steerPointerRef.current;
    if (!sp || sp.pointerId !== e.pointerId) return;
    const movedDist = Math.hypot(e.clientX - sp.originX, e.clientY - sp.originY);
    steerPointerRef.current = null;
    if (movedDist < 8) {
      if (selectedWeapon) {
        setSelectedWeapon(null);
        setFocusedTreeNodeKey(null);
        setHoveredTreeVariant(null);
        setHoveredTreeUlt(null);
      } else if (pinnedSkill) {
        setPinnedSkill(null);
      } else if (!forgeOpen) {
        // Direct click on 3D Merit Shrine or any 3D Weapon Pylon anywhere on screen (no walking required)
        const pts = projectedPxRef.current;
        const cx = e.clientX;
        const cy = e.clientY;
        const shrinePt = pts[SHRINE_PROJ_IDX];
        if (shrinePt && Math.hypot(cx - shrinePt.x, cy - (shrinePt.y + 34)) < 88) {
          setSelectedWeapon(null);
          setPinnedSkill(null);
          setForgeOpen(true);
          gameAudio.playUiSelect();
          return;
        }
        let bestWeapon: WeaponId | null = null;
        let bestDist = 62;
        for (let i = 0; i < WEAPON_COUNT; i++) {
          const pt = pts[MERIT_COUNT + i];
          if (!pt) continue;
          const d = Math.hypot(cx - pt.x, cy - (pt.y + 14));
          if (d < bestDist) {
            bestDist = d;
            bestWeapon = SANCTUARY_WEAPON_NODES[i].weaponId;
          }
        }
        if (bestWeapon) {
          openWeaponOnMap(bestWeapon);
          return;
        }
        const hitMerit = hitTestSkill(cx, cy);
        if (hitMerit) {
          setSelectedWeapon(null);
          setPinnedSkill(hitMerit);
          gameAudio.playUiSelect();
        }
      }
    }
  };

  const inspectSkillId = selectedWeapon || drag ? null : pinnedSkill;
  const activeDef = inspectSkillId ? MERIT_SKILLS[inspectSkillId] : null;
  const activeSlots = inspectSkillId ? store.sockets[inspectSkillId] : [];
  const activeTierCounts = countSocketedByTier(activeSlots);

  const selectedWeaponDef = selectedWeapon ? WEAPON_DEFS[selectedWeapon] : null;
  const selectedWeaponMastery = selectedWeapon
    ? getWeaponMasteryBonus(weaponTree, selectedWeapon)
    : null;
  const selectedWeaponMasteryCost =
    selectedWeapon &&
    selectedWeaponMastery &&
    selectedWeaponMastery.rank < selectedWeaponMastery.maxRank
      ? getWeaponMasteryRankCost(selectedWeapon, selectedWeaponMastery.rank)
      : null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-20 flex flex-col justify-between select-none touch-none pointer-events-none"
      role="region"
      aria-label={t('sanctuaryTitle')}
    >
      {/* Cinematic Merit Shrine detonation flash & charge vignette (driven via ref in rAF) */}
      <div
        ref={shatterFlashRef}
        aria-hidden="true"
        className="fixed inset-0 z-[60] pointer-events-none"
        style={{ opacity: 0 }}
      />
      {/* Full-viewport Playable 3D Sanctuary Stage */}
      <div
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        className="fixed inset-0 z-10 pointer-events-auto cursor-crosshair"
      >
        {/* Dynamic Pixel-Synced Constellation & Weapon Tree SVG Conduits */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          <defs>
            <marker
              id="weapon-macro-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="currentColor" fillOpacity="0.55" />
            </marker>
          </defs>
          {/* West Wing: Merit Constellation connecting lines removed per visual feedback */}

          {/* East Wing: Directional Macro Weapon Tree Conduits */}
          {SANCTUARY_WEAPON_EDGES.map(([a, b]) => {
            const key = `${a}-${b}`;
            const isHighlighted = selectedWeapon === a || selectedWeapon === b;
            const statsA = getWeaponNodeUnlockStats(weaponTree, a);
            const statsB = getWeaponNodeUnlockStats(weaponTree, b);
            const stageA = SANCTUARY_WEAPON_NODE_MAP[a].stage;
            const stageB = SANCTUARY_WEAPON_NODE_MAP[b].stage;
            const isStageAdvance = stageB > stageA;
            const progressed =
              statsA.unlockedVariants > 1 ||
              statsB.unlockedVariants > 1 ||
              statsA.unlockedUltimates > 1 ||
              statsB.unlockedUltimates > 1 ||
              statsA.rank > 0 ||
              statsB.rank > 0;
            const dimWhenExpanded = selectedWeapon !== null;
            return (
              <line
                key={`wpn-edge-${key}`}
                ref={(el) => {
                  if (el) weaponLineElsRef.current.set(key, el);
                  else weaponLineElsRef.current.delete(key);
                }}
                x1={0}
                y1={0}
                x2={0}
                y2={0}
                stroke={isHighlighted ? '#0284C7' : progressed ? '#0E0E10' : '#52525B'}
                strokeOpacity={dimWhenExpanded ? 0.06 : isHighlighted ? 0.72 : progressed ? 0.42 : 0.22}
                strokeWidth={isHighlighted ? 2.4 : progressed ? 1.7 : 1.2}
                strokeDasharray={isHighlighted || progressed || !isStageAdvance ? undefined : '6 5'}
                markerEnd={isStageAdvance && !dimWhenExpanded ? 'url(#weapon-macro-arrow)' : undefined}
              />
            );
          })}

          {/* Clean Bezier Weapon Branch Conduits (right-edge to left-edge, clear active lineage) */}
          {activeMapTree &&
            selectedWeapon &&
            activeMapTree.edges.map((edge) => {
              const vOpen = edge.variantId ? isVariantUnlocked(weaponTree, edge.variantId) : true;
              const uOpen = edge.ultimateId
                ? isUltimateUnlocked(weaponTree, selectedWeapon, edge.ultimateId)
                : true;
              const hasAnyHover = hoveredTreeVariant !== null || hoveredTreeUlt !== null;
              const isHoverPath =
                (edge.variantId && hoveredTreeVariant === edge.variantId) ||
                (edge.ultimateId && hoveredTreeUlt === edge.ultimateId);
              const isUltEdge = Boolean(edge.ultimateId);
              const isBothOpen = vOpen && uOpen;
              const dimNonActive = hasAnyHover && !isHoverPath;
              return (
                <g key={`map-tree-edge-${edge.key}`}>
                  <path
                    ref={(el) => {
                      if (el) treeHaloLineElsRef.current.set(edge.key, el);
                      else treeHaloLineElsRef.current.delete(edge.key);
                    }}
                    d=""
                    fill="none"
                    stroke="#FFFFFF"
                    strokeOpacity={dimNonActive ? 0.35 : isHoverPath ? 0.96 : 0.84}
                    strokeWidth={isHoverPath ? 6 : 4.5}
                    strokeLinecap="round"
                  />
                  <path
                    ref={(el) => {
                      if (el) treeLineElsRef.current.set(edge.key, el);
                      else treeLineElsRef.current.delete(edge.key);
                    }}
                    d=""
                    fill="none"
                    className="tree-conduit-enter"
                    stroke={
                      isHoverPath
                        ? isUltEdge
                          ? '#D97706'
                          : '#4338CA'
                        : isBothOpen
                          ? isUltEdge
                            ? '#B45309'
                            : '#0E0E10'
                          : '#52525B'
                    }
                    strokeOpacity={dimNonActive ? 0.2 : isHoverPath ? 1 : isBothOpen ? 0.9 : 0.58}
                    strokeWidth={isHoverPath ? 3.2 : isBothOpen ? 2.4 : 1.8}
                    strokeDasharray={isBothOpen ? undefined : '6 5'}
                    strokeLinecap="round"
                  />
                </g>
              );
            })}

          {/* Active Inspector Optical Tether (West Wing Star only) */}
          {activeDef && !selectedWeaponDef && !forgeOpen && (
            <line
              ref={tetherLineRef}
              x1={0}
              y1={0}
              x2={0}
              y2={0}
              stroke={activeDef.accentHex}
              strokeOpacity={0.55}
              strokeWidth={1.75}
              strokeDasharray="4 4"
              className="hidden sm:block"
            />
          )}
        </svg>

        {/* Projected 3D Wing Landmarks on Floor */}
        <div
          ref={(el) => {
            wingLabelElsRef.current[0] = el;
          }}
          className="fixed left-0 top-0 z-10 pointer-events-none will-change-transform"
        >
          <div className="-translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 whitespace-nowrap">
            <div className="px-2.5 py-0.5 bg-[#0E0E10] text-[#FFFFFF] text-[9.5px] font-mono font-extrabold uppercase tracking-[0.22em] border border-[#0E0E10]">
              ← {t('sanctuaryMeritsWing')}
            </div>
            <div
              className="text-xs sm:text-sm font-extrabold tracking-tight text-[#0E0E10]"
              style={{ textShadow: '0 0 8px rgba(255,255,255,0.98)' }}
            >
              {lang === 'fr' ? 'Constellation d’Améliorations' : 'Astral Upgrades'}
            </div>
          </div>
        </div>

        <div
          ref={(el) => {
            wingLabelElsRef.current[1] = el;
          }}
          className="fixed left-0 top-0 z-10 pointer-events-none will-change-transform"
        >
          <div className="-translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 whitespace-nowrap">
            <div className="px-2.5 py-0.5 bg-[#0369A1] text-[#FFFFFF] text-[9.5px] font-mono font-extrabold uppercase tracking-[0.22em] border border-[#0E0E10]">
              {t('sanctuaryWeaponsWing')} →
            </div>
            <div
              className="text-xs sm:text-sm font-extrabold tracking-tight text-[#0E0E10]"
              style={{ textShadow: '0 0 8px rgba(255,255,255,0.98)' }}
            >
              {lang === 'fr' ? 'Armes' : 'Weapon Tree'}
            </div>
          </div>
        </div>

        {/* Macro Directional Tier Labels (Common -> Rare -> Epic -> Apex) */}
        {SANCTUARY_WEAPON_TIER_ANCHORS.map((anchor, tIdx) => (
          <div
            key={`tier-anchor-${anchor.stage}`}
            ref={(el) => {
              tierAnchorElsRef.current[tIdx] = el;
            }}
            className={`fixed left-0 top-0 z-10 pointer-events-none will-change-transform transition-opacity duration-200 ${
              selectedWeapon ? 'opacity-0' : 'opacity-95'
            }`}
          >
            <div
              className="-translate-x-1/2 -translate-y-1/2 px-2.5 py-0.5 border-[1.8px] border-[#0E0E10] bg-[#FFFFFF]/90 shadow-[0_2px_0_#0E0E10] text-[9.5px] font-mono font-extrabold uppercase tracking-[0.18em] whitespace-nowrap"
              style={{ color: anchor.accentHex }}
            >
              {lang === 'fr' ? anchor.labelFr : anchor.labelEn}
            </div>
          </div>
        ))}

        {/* 3D World-Projected Sanctuaire de Mérites (Merit Shrine) Clickable Marker */}
        <div
          ref={shrineLabelElRef}
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            transform: projectedPxRef.current[SHRINE_PROJ_IDX]
              ? `translate3d(${projectedPxRef.current[SHRINE_PROJ_IDX].x}px, ${projectedPxRef.current[SHRINE_PROJ_IDX].y}px, 0)`
              : undefined,
          }}
          className={`fixed left-0 top-0 z-10 will-change-transform transition-opacity duration-200 ${
            selectedWeapon ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedWeapon(null);
              setPinnedSkill(null);
              setForgeOpen(true);
              gameAudio.playUiSelect();
            }}
            className={`-translate-x-1/2 -translate-y-1/2 px-2.5 py-1 border-2 flex items-center gap-1.5 whitespace-nowrap transition-transform hover:scale-105 ${
              isShrineDestroyed
                ? 'bg-[#E4E4E7]/92 border-[#52525B] text-[#3F3F46] shadow-[0_2px_0_#3F3F46]'
                : nearbyTarget?.kind === 'shrine'
                  ? 'bg-[#0E0E10] border-[#FFFFFF] text-[#FFFFFF] shadow-[0_3px_0_#0E0E10] scale-105'
                  : 'bg-[#FFFFFF]/95 border-[#0E0E10] text-[#0E0E10] shadow-[0_3px_0_#0E0E10]'
            }`}
          >
            {isShrineDestroyed ? (
              <span className="text-[10px] font-mono font-extrabold uppercase tracking-wider">
                ✕ {lang === 'fr' ? 'Sanctuaire Détruit' : 'Shattered Shrine'}
              </span>
            ) : (
              <>
                <MeritOrbVisual
                  tier={canForgeUltimate ? 'ultimate' : canForgePowerful ? 'powerful' : 'normal'}
                  size={15}
                />
                <span className="text-[10.5px] font-extrabold tracking-tight">
                  {lang === 'fr' ? 'Sanctuaire de Mérites' : 'Merit Shrine'}
                </span>
                {totalForgeReady > 0 && (
                  <span className="px-1.5 py-0.2 bg-[#0E0E10] text-[#FACC15] text-[9.5px] font-mono font-extrabold tabular-nums">
                    +{totalForgeReady}
                  </span>
                )}
              </>
            )}
          </button>
        </div>

        {/* ============================================================
            WEST WING: 10 MERIT CONSTELLATION STARS
           ============================================================ */}
        {MERIT_SKILL_ORDER.map((skillId, idx) => {
          const def = MERIT_SKILLS[skillId];
          const unlocked = isConstellationSkillUnlocked(skillId, accountLevel);
          const reqLevel = CONSTELLATION_UNLOCK_LEVELS[skillId];
          const slots = store.sockets[skillId];
          const powerUnits = getSkillPowerUnits(slots);
          const isPinned = pinnedSkill === skillId;
          const isNear = nearbyTarget?.kind === 'merit' && nearbyTarget.id === skillId;
          const isDropTarget =
            unlocked &&
            drag !== null &&
            dropHoverSkill === skillId &&
            slots.length < def.maxSlots;
          const isActiveStar = isPinned || isDropTarget || isNear;
          const initPt = projectedPxRef.current[idx];

          return (
            <div
              key={skillId}
              ref={(el) => {
                if (el) nodeWrapperElsRef.current.set(skillId, el);
                else nodeWrapperElsRef.current.delete(skillId);
              }}
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                transform: initPt ? `translate3d(${initPt.x}px, ${initPt.y}px, 0)` : undefined,
              }}
              className="fixed left-0 top-0 z-10 will-change-transform"
            >
              <div className="relative -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                {unlocked &&
                  slots.map((tier, slotIdx) => (
                    <div
                      key={`${skillId}-orb-${slotIdx}`}
                      ref={(el) => {
                        const mapKey = `${skillId}-${slotIdx}`;
                        if (el) socketOrbElsRef.current.set(mapKey, el);
                        else socketOrbElsRef.current.delete(mapKey);
                      }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDrag({
                          tier,
                          source: { kind: 'socket', skillId, slotIdx },
                          startX: e.clientX,
                          startY: e.clientY,
                          curX: e.clientX,
                          curY: e.clientY,
                          moved: false,
                        });
                      }}
                      title={
                        lang === 'fr'
                          ? 'Glisser vers une étoile ou cliquer pour retirer'
                          : 'Drag to another star or click to unsocket'
                      }
                      className="absolute left-1/2 top-1/2 cursor-grab active:cursor-grabbing touch-none p-0.5 will-change-transform"
                    >
                      <MeritOrbVisual tier={tier} size={20} />
                    </div>
                  ))}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedWeapon(null);
                    if (unlocked && onAcknowledgeKeys) {
                      onAcknowledgeKeys([getUnlockKey('constellation', skillId)]);
                    }
                    setPinnedSkill((prev) => (prev === skillId ? null : skillId));
                  }}
                  aria-label={
                    unlocked
                      ? getMeritSkillText(skillId, lang).name
                      : `${getMeritSkillText(skillId, lang).name} — ${lang === 'fr' ? 'Palier' : 'Tier'} ${getUnlockTierForLevel(reqLevel)}`
                  }
                  className={`relative z-20 w-14 h-14 rounded-full bg-transparent border-0 flex items-center justify-center transition-transform duration-150 ${
                    isActiveStar ? 'scale-115' : 'hover:scale-110'
                  }`}
                >
                  {unlocked && (
                    <svg
                      viewBox="0 0 64 64"
                      className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-200 overflow-visible ${
                        isActiveStar ? 'opacity-100' : 'opacity-95'
                      }`}
                      aria-hidden="true"
                    >
                      <defs>
                        <radialGradient id={`star-core-${skillId}`} cx="50%" cy="50%" r="50%">
                          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                          <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.98" />
                          <stop offset="72%" stopColor={def.glowHex} stopOpacity={isActiveStar || powerUnits > 0 ? '0.62' : '0.42'} />
                          <stop offset="100%" stopColor={def.glowHex} stopOpacity="0" />
                        </radialGradient>
                      </defs>
                      <circle cx="32" cy="32" r={isActiveStar ? '31' : '28'} fill={`url(#star-core-${skillId})`} />
                      <circle cx="32" cy="32" r="13.5" fill="#FFFFFF" />
                      <circle cx="32" cy="32" r="8.5" fill={def.glowHex} fillOpacity={isActiveStar ? 0.28 : powerUnits > 0 ? 0.18 : 0.08} />
                      <circle cx="32" cy="32" r="5.5" fill="#FFFFFF" />
                    </svg>
                  )}
                </button>

                <div
                  className="mt-1 flex flex-col items-center pointer-events-none"
                  style={{
                    textShadow:
                      '0 0 10px rgba(255,255,255,1), 0 0 4px rgba(255,255,255,1)',
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[11px] font-extrabold whitespace-nowrap leading-tight ${
                        unlocked ? 'text-[#0E0E10]' : 'text-[#52525B]'
                      }`}
                    >
                      {getMeritSkillText(skillId, lang).shortName}
                    </span>
                    {unlocked && unseenKeys?.has(getUnlockKey('constellation', skillId)) && (
                      <NotifyBadge tone="crimson" label="NEW" />
                    )}
                  </div>
                  {unlocked ? (
                    <div className="flex items-center gap-1 mt-0.5">
                      {Array.from({ length: def.maxSlots }).map((_, pipIdx) => {
                        const tier = slots[pipIdx];
                        return (
                          <span
                            key={pipIdx}
                            className="w-1.5 h-1.5 rounded-full"
                            style={{
                              backgroundColor: tier
                                ? MERIT_TIER_META[tier].glowHex
                                : 'rgba(14,14,16,0.28)',
                            }}
                          />
                        );
                      })}
                      {powerUnits > 0 && (
                        <span
                          className="ml-0.5 text-[10px] font-mono font-extrabold tabular-nums"
                          style={{ color: def.accentHex }}
                        >
                          {formatSkillShortBadge(skillId, slots, lang)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="mt-0.5 text-[9.5px] font-mono font-extrabold text-[#52525B]">
                      {lang === 'fr'
                        ? `Palier ${getUnlockTierForLevel(reqLevel)}`
                        : `Tier ${getUnlockTierForLevel(reqLevel)}`}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* ============================================================
            EAST WING: 21 WEAPON CRYSTAL RETICLES (LIVE 3D CRYSTALS VISIBLE + MAGIC GEOMETRY DA)
           ============================================================ */}
        {SANCTUARY_WEAPON_NODES.map((node, idx) => {
          const wId = node.weaponId;
          const wDef = WEAPON_DEFS[wId];
          const wText = getWeaponBaseText(wDef, lang);
          const stats = getWeaponNodeUnlockStats(weaponTree, wId);
          const isSelected = selectedWeapon === wId;
          const isHovered = hoveredWeapon === wId;
          const isNear = nearbyTarget?.kind === 'weapon' && nearbyTarget.id === wId;
          const isActiveNode = isSelected || isHovered || isNear;
          const allUnlocksDone =
            stats.unlockedVariants >= stats.totalVariants &&
            stats.unlockedUltimates >= stats.totalUltimates;
          const isFullMax = allUnlocksDone && stats.rank >= stats.maxRank;
          const initPt = projectedPxRef.current[MERIT_COUNT + idx];
          const dimOther = selectedWeapon !== null && !isSelected;

          // Hide overview button on the currently selected weapon because its Root Tree Node takes over on the exact spot
          if (isSelected) {
            return (
              <div
                key={wId}
                ref={(el) => {
                  if (el) weaponWrapperElsRef.current.set(wId, el);
                  else weaponWrapperElsRef.current.delete(wId);
                }}
                style={{
                  transform: initPt ? `translate3d(${initPt.x}px, ${initPt.y}px, 0)` : undefined,
                }}
                className="fixed left-0 top-0 z-10 pointer-events-none"
              />
            );
          }

          return (
            <div
              key={wId}
              ref={(el) => {
                if (el) weaponWrapperElsRef.current.set(wId, el);
                else weaponWrapperElsRef.current.delete(wId);
              }}
              onPointerEnter={() => setHoveredWeapon(wId)}
              onPointerLeave={() => setHoveredWeapon((prev) => (prev === wId ? null : prev))}
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                transform: initPt ? `translate3d(${initPt.x}px, ${initPt.y}px, 0)` : undefined,
              }}
              className={`fixed left-0 top-0 z-10 will-change-transform transition-opacity duration-200 ${
                dimOther ? 'opacity-15 pointer-events-none' : 'opacity-100'
              }`}
            >
              <div className="relative -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                {(() => {
                  const rarityMeta = RARITY_ACCENT[wDef.rarity ?? 'common'];
                  const unlockCount = stats.unlockedVariants + stats.unlockedUltimates;
                  const unlockTotal = stats.totalVariants + stats.totalUltimates;
                  return (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openWeaponOnMap(wId);
                      }}
                      aria-label={`${wText.shortName} · ${unlockCount}/${unlockTotal} · lvl${stats.rank}`}
                      className={`relative z-20 flex flex-col items-center justify-center bg-transparent border-0 cursor-pointer transition-transform duration-150 group px-2 py-1 ${
                        isActiveNode ? 'scale-110' : 'hover:scale-105'
                      }`}
                    >
                      {/* Invisible click target centered on the 3D crystal (dashed hexagon reticle removed) */}
                      <div className="relative w-14 h-14 flex items-center justify-center" aria-hidden="true" />

                      {/* Compact Logo + x/Y + lvlX strip directly on pylon */}
                      <div
                        className="-mt-2 inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#F7F7F5]/95 border-[1.8px] shadow-[0_2px_0_#0E0E10] whitespace-nowrap"
                        style={{ borderColor: isFullMax ? '#D97706' : rarityMeta.border }}
                      >
                        <span className="w-4 h-4 flex items-center justify-center shrink-0">
                          <WeaponIcon id={wId} size={13} isAwakened={isFullMax} />
                        </span>
                        <span
                          className={`text-[9.5px] font-mono font-extrabold leading-none tabular-nums ${
                            isFullMax
                              ? 'text-[#B45309]'
                              : allUnlocksDone
                                ? 'text-[#0369A1]'
                                : 'text-[#0E0E10]'
                          }`}
                        >
                          {unlockCount}/{unlockTotal}
                        </span>
                        <span className="px-1 py-[1px] bg-[#0E0E10] text-[#FACC15] text-[8.5px] font-mono font-extrabold leading-none tabular-nums">
                          lvl{stats.rank}
                        </span>
                      </div>
                    </button>
                  );
                })()}
              </div>
            </div>
          );
        })}

        {/* ============================================================
            WEST WING INSPECTOR CARD (MERIT STAR)
           ============================================================ */}
        <AnimatePresence mode="wait">
        {activeDef && !forgeOpen && !selectedWeaponDef && (
          <motion.div
            key={activeDef.id}
            ref={popoverCardRef}
            data-tier={
              activeTierCounts.ultimate > 0
                ? 'ultimate'
                : activeTierCounts.powerful > 0
                  ? 'rare'
                  : 'common'
            }
            initial={{ opacity: 0, x: 18, scale: 0.965 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 14, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="metallic-rarity-panel fixed left-[max(0.625rem,env(safe-area-inset-left))] right-[max(0.625rem,env(safe-area-inset-right))] sm:left-auto bottom-[calc(5.75rem+env(safe-area-inset-bottom))] sm:bottom-auto sm:right-6 sm:top-[84px] z-30 sm:w-[376px] lg:w-[424px] xl:w-[464px] max-h-[calc(100dvh-12.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] sm:max-h-[76dvh] overflow-y-auto overflow-x-hidden scroll-touch-y brutal-scroll text-[#0E0E10] border-[2.5px] sm:border-[3px] border-[#0E0E10] shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
          >
            <div
              className="h-1.5 sm:h-2 w-full border-b-2 sm:border-b-[2.5px] border-[#0E0E10]"
              style={{ backgroundColor: activeDef.accentHex }}
            />
            <div className="p-3 sm:p-4 space-y-2.5 sm:space-y-3.5">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#FFFFFF] border-2 sm:border-[2.5px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_3px_0_#0E0E10] flex items-center justify-center shrink-0">
                    <AstralSkillLogo id={activeDef.id} size={22} accentHex={activeDef.accentHex} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[10px] font-mono font-extrabold uppercase tracking-wider"
                        style={{ color: activeDef.accentHex }}
                      >
                        {activeDef.category === 'pact'
                          ? lang === 'fr'
                            ? 'Pacte'
                            : 'Pact'
                          : lang === 'fr'
                            ? 'Attribut'
                            : 'Attribute'}
                      </span>
                      <span className="flex items-center gap-1" aria-hidden="true">
                        {Array.from({ length: activeDef.maxSlots }).map((_, idx) => (
                          <span
                            key={idx}
                            className="w-1.5 h-1.5 rounded-full border border-[#0E0E10]"
                            style={{
                              backgroundColor: activeSlots[idx]
                                ? MERIT_TIER_META[activeSlots[idx]].glowHex
                                : 'transparent',
                            }}
                          />
                        ))}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-[15px] font-extrabold text-[#0E0E10] leading-snug">
                      {getMeritSkillText(activeDef.id, lang).name}
                    </h3>
                  </div>
                </div>
                {pinnedSkill === activeDef.id && (
                  <button
                    type="button"
                    onClick={() => setPinnedSkill(null)}
                    aria-label={t('close')}
                    className="w-8 h-8 sm:w-7 sm:h-7 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] text-[#0E0E10] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] flex items-center justify-center transition-colors shrink-0"
                  >
                    <UiIcon kind="close" size={14} />
                  </button>
                )}
              </div>

              <div className="bg-[#FFFFFF]/90 border-2 sm:border-[2.5px] border-[#0E0E10] px-2.5 py-2 sm:px-3 sm:py-2.5 space-y-1 sm:space-y-1.5">
                <div className="text-xs text-[#3F3F46] font-medium">
                  {getMeritSkillText(activeDef.id, lang).description}
                </div>
                <div className="pt-1 border-t border-[#0E0E10]/12 font-mono text-[10px] sm:text-[11px] text-[#52525B]">
                  {getMeritSkillText(activeDef.id, lang).perUnitSummary}
                </div>
                {activeSlots.length > 0 && (
                  <div
                    className="text-xs font-mono font-extrabold pt-0.5"
                    style={{ color: activeDef.accentHex }}
                  >
                    {formatSkillLiveEffect(activeDef.id, activeSlots, lang)}
                  </div>
                )}
              </div>

              {!isConstellationSkillUnlocked(activeDef.id, accountLevel) ? (
                <div className="bg-[#ECECE8] border-2 sm:border-[2.5px] border-[#0E0E10] px-3 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-extrabold text-[#0E0E10]">
                    <span>{lang === 'fr' ? 'Étoile verrouillée' : 'Star Locked'}</span>
                    <span className="font-mono text-[#52525B] tabular-nums">
                      {lang === 'fr' ? 'Palier' : 'Tier'}{' '}
                      {missionTier ?? (accountLevel <= 1 ? 0 : Math.floor(accountLevel / 5))}/
                      {getUnlockTierForLevel(CONSTELLATION_UNLOCK_LEVELS[activeDef.id])}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#FFFFFF] border border-[#0E0E10] overflow-hidden">
                    <div
                      className="h-full bg-[#71717A]"
                      style={{
                        width: `${Math.min(
                          100,
                          ((missionTier ?? (accountLevel <= 1 ? 0 : Math.floor(accountLevel / 5))) /
                            Math.max(1, getUnlockTierForLevel(CONSTELLATION_UNLOCK_LEVELS[activeDef.id]))) *
                            100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 bg-[#ECECE8] border-2 border-[#0E0E10] px-2.5 py-1.5 sm:px-3 sm:py-2">
                    <span className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#3F3F46]">
                      {lang === 'fr' ? 'Emplacements' : 'Sockets'} ({activeSlots.length}/{activeDef.maxSlots})
                    </span>
                    <div className="flex items-center gap-1.5">
                      {Array.from({ length: activeDef.maxSlots }).map((_, idx) => {
                        const tier = activeSlots[idx];
                        if (tier) {
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                onChangeStore(unsocketMeritOrb(store, activeDef.id, idx));
                                gameAudio.playMeritUnsocket();
                                onForgeOrSocketPulse?.(0.35);
                              }}
                              title={lang === 'fr' ? 'Retirer' : 'Unsocket'}
                              className="group relative w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] hover:border-[#BE123C] flex items-center justify-center"
                            >
                              <MeritOrbVisual tier={tier} size={20} />
                              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#BE123C] text-[#FFFFFF] text-[9px] font-extrabold leading-none flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                                ×
                              </span>
                            </button>
                          );
                        }
                        return (
                          <span
                            key={idx}
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 border-dashed border-[#71717A]/60 bg-[#FFFFFF]/60 flex items-center justify-center"
                            aria-hidden="true"
                          />
                        );
                      })}
                    </div>
                  </div>

                  {activeSlots.length < activeDef.maxSlots && (
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                      {(['normal', 'powerful', 'ultimate'] as const).map((tier) => {
                        const avail = store.reserve[tier];
                        const meta = MERIT_TIER_META[tier];
                        return (
                          <button
                            key={tier}
                            type="button"
                            disabled={avail <= 0}
                            onClick={() => {
                              onChangeStore(socketMeritOrb(store, activeDef.id, tier));
                              gameAudio.playMeritSocket();
                              setPinnedSkill(activeDef.id);
                              onForgeOrSocketPulse?.(0.55);
                            }}
                            className={`py-1.5 sm:py-2 px-1.5 border-2 sm:border-[2.5px] flex flex-col items-center justify-center gap-0.5 sm:gap-1 transition-all ${
                              avail > 0
                                ? 'bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] text-[#0E0E10] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_3px_0_#0E0E10] active:translate-y-[2px] group'
                                : 'bg-[#F4F4F5] text-[#71717A] border-[#D4D4D8] cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-center gap-1">
                              <MeritOrbVisual tier={tier} size={16} />
                              <span className="text-[10px] font-mono font-extrabold">
                                {meta.multiplierText}
                              </span>
                            </div>
                            <span className="text-[10px] font-extrabold tracking-tight leading-none">
                              {lang === 'fr' ? meta.shortLabelFr : meta.shortLabel}
                            </span>
                            <span className="text-[10px] font-mono font-extrabold tabular-nums">
                              {avail}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activeSlots.length > 0 && activeTierCounts && (
                    <div className="text-[10px] font-mono text-[#52525B] flex items-center justify-end gap-2">
                      {[
                        activeTierCounts.normal > 0 ? `${activeTierCounts.normal} Normal` : null,
                        activeTierCounts.powerful > 0
                          ? `${activeTierCounts.powerful} ${lang === 'fr' ? 'Puissant' : 'Powerful'}`
                          : null,
                        activeTierCounts.ultimate > 0
                          ? `${activeTierCounts.ultimate} ${lang === 'fr' ? 'Ultime' : 'Ultimate'}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}
        </AnimatePresence>

        {/* ============================================================
            IN-WORLD ON-MAP WEAPON SKILL TREE NODES (ROOT -> VARIANTS -> ULTIMATES)
            Supports mobile clickable z-index foreground stacking + zero ellipsis truncation
           ============================================================ */}
        {activeMapTree &&
          selectedWeapon &&
          selectedWeaponDef &&
          selectedWeaponMastery &&
          !forgeOpen &&
          activeMapTree.nodes.map((tn, tnIdx) => {
            const initPt = treeProjectedPxRef.current[tnIdx];
            const isNodeFocused = focusedTreeNodeKey === tn.key;
            const nodeZClass = isNodeFocused ? 'z-40' : tn.tier === 'root' ? 'z-30' : 'z-20';
            const wRarity = selectedWeaponDef.rarity ?? 'common';

            if (tn.tier === 'root') {
              const baseTxt = getWeaponBaseText(selectedWeaponDef, lang);
              const rootTint = getRarityChromeTint(wRarity);
              return (
                <div
                  key={tn.key}
                  ref={(el) => {
                    if (el) treeNodeElsRef.current.set(tn.key, el);
                    else treeNodeElsRef.current.delete(tn.key);
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setFocusedTreeNodeKey(tn.key);
                    setHoveredTreeVariant(null);
                    setHoveredTreeUlt(null);
                  }}
                  style={
                    initPt && (initPt.x !== 0 || initPt.y !== 0)
                      ? { transform: `translate3d(${initPt.x}px, ${initPt.y}px, 0)` }
                      : { transform: 'translate3d(-9999px, -9999px, 0)', opacity: 0, pointerEvents: 'none' }
                  }
                  className={`fixed left-0 top-0 ${nodeZClass} will-change-transform`}
                >
                  <div className="relative -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                    <motion.div
                      data-tier={wRarity}
                      onClick={(e) => {
                        e.stopPropagation();
                        setFocusedTreeNodeKey(tn.key);
                        setHoveredTreeVariant(null);
                        setHoveredTreeUlt(null);
                      }}
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.18, delay: Math.min(0.2, tnIdx * 0.02), ease: [0.16, 1, 0.3, 1] }}
                      className={`metallic-rarity-panel w-[110px] sm:w-[176px] lg:w-[224px] xl:w-[264px] 2xl:w-[304px] text-[#0E0E10] border-[2px] sm:border-[2.5px] overflow-hidden cursor-pointer ${
                        isNodeFocused ? 'border-[#0284C7] ring-2 ring-[#38BDF8]' : 'border-[#0E0E10]'
                      }`}
                      style={
                        {
                          '--panel-base': rootTint.baseBg,
                          '--panel-tint-a': rootTint.tintA,
                          '--panel-tint-b': rootTint.tintB,
                        } as React.CSSProperties
                      }
                    >
                      <div className="h-1.5 lg:h-2 w-full bg-[#0284C7] border-b border-[#0E0E10]" />
                      <div className="p-1.5 sm:p-2 lg:p-3 xl:p-3.5 space-y-1 sm:space-y-1.5 lg:space-y-2">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 lg:gap-2 min-w-0 flex-1">
                            <span className="w-6 h-6 sm:w-7 sm:h-7 lg:w-9 lg:h-9 bg-[#FFFFFF] border sm:border-2 border-[#0E0E10] flex items-center justify-center shrink-0">
                              <WeaponIcon id={selectedWeapon} size={17} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] sm:text-xs lg:text-sm xl:text-[15px] font-extrabold leading-tight truncate">
                                {baseTxt.shortName}
                              </div>
                              <div className="text-[8.5px] sm:text-[9.5px] lg:text-[11px] font-mono font-bold text-[#0369A1] mt-0.5 tabular-nums leading-none">
                                Lv. {selectedWeaponMastery.rank}/{selectedWeaponMastery.maxRank}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedWeapon(null);
                              setFocusedTreeNodeKey(null);
                            }}
                            aria-label={t('close')}
                            className="hidden sm:flex w-6 h-6 lg:w-7 lg:h-7 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border border-[#0E0E10] items-center justify-center shrink-0 cursor-pointer"
                          >
                            <UiIcon kind="close" size={12} />
                          </button>
                        </div>

                        <div
                          className="grid gap-px bg-[#0E0E10] border border-[#0E0E10]"
                          style={{
                            gridTemplateColumns: `repeat(${selectedWeaponMastery.maxRank}, minmax(0, 1fr))`,
                          }}
                        >
                          {Array.from({ length: selectedWeaponMastery.maxRank }).map((_, rIdx) => (
                            <div
                              key={rIdx}
                              className={`h-1.5 sm:h-2 lg:h-2.5 ${
                                rIdx < selectedWeaponMastery.rank ? 'bg-[#0284C7]' : 'bg-[#E4E4E7]'
                              }`}
                            />
                          ))}
                        </div>

                        {(() => {
                          const curPills = getWeaponMasteryStatPills(
                            selectedWeapon,
                            selectedWeaponMastery.rank,
                            lang
                          );
                          const nextDeltaPills = getWeaponMasteryNextDeltaPills(
                            selectedWeapon,
                            selectedWeaponMastery.rank,
                            lang
                          );
                          return (
                            <div className="bg-[#FFFFFF]/90 border border-[#0E0E10]/25 px-1 sm:px-1.5 lg:px-2 py-0.5 sm:py-1 lg:py-1.5 space-y-1 text-[8.5px] sm:text-[9.5px] lg:text-[10px] font-mono leading-tight tabular-nums">
                              <div className="flex flex-wrap gap-x-1.5 gap-y-0.5 font-extrabold text-[#0369A1]">
                                {curPills.slice(0, 4).map((p) => (
                                  <span key={p}>{p}</span>
                                ))}
                              </div>
                              {nextDeltaPills.length > 0 && (
                                <div className="hidden sm:flex flex-wrap gap-x-1.5 gap-y-0.5 text-[#52525B] border-t border-[#0E0E10]/10 pt-0.5">
                                  <span className="font-bold text-[#0E0E10]">
                                    Lv.{selectedWeaponMastery.rank + 1}:
                                  </span>
                                  {nextDeltaPills.slice(0, 4).map((d) => (
                                    <span key={d}>{d}</span>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {selectedWeaponMasteryCost !== null ? (
                          (() => {
                            const canBuyMastery = store.killBank >= selectedWeaponMasteryCost;
                            return (
                              <ChromeTiltButton
                                disabled={!canBuyMastery}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleBuyMastery(selectedWeapon, e.currentTarget);
                                }}
                                className={`w-full py-1 lg:py-1.5 px-1.5 lg:px-2 border-[1.5px] sm:border-2 text-[9px] sm:text-[10px] lg:text-xs font-mono font-extrabold flex items-center justify-between gap-1 tabular-nums transition-colors ${
                                  canBuyMastery
                                    ? 'bg-[#FFFFFF] hover:bg-[#FEFCE8] text-[#0E0E10] border-[#0E0E10] shadow-[0_2px_0_#CA8A04] cursor-pointer'
                                    : 'bg-[#F4F4F2] text-[#71717A] border-[#DC2626]/55 opacity-85 cursor-not-allowed'
                                }`}
                              >
                                <span className="truncate">+1 Lv.{selectedWeaponMastery.rank + 1}</span>
                                <PolygonBadge
                                  amount={selectedWeaponMasteryCost}
                                  variant={canBuyMastery ? 'affordable' : 'unaffordable'}
                                  size="xs"
                                  lang={lang}
                                  compact
                                />
                              </ChromeTiltButton>
                            );
                          })()
                        ) : (
                          <div className="w-full py-0.5 lg:py-1 text-center text-[9px] lg:text-[10.5px] font-mono font-extrabold uppercase bg-[#ECFDF5] text-[#047857] border border-[#059669]">
                            ★ {t('weaponTreeMaxRank')}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  </div>
                </div>
              );
            }

            if (tn.tier === 'variant' && tn.variant) {
              const v = tn.variant;
              const vTxt = getWeaponVariantText(v, lang);
              const unlocked = isVariantUnlocked(weaponTree, v.id);
              const cost = getVariantCost(selectedWeapon, v.id);
              const canAfford = store.killBank >= cost;
              const isHighlighted =
                isNodeFocused ||
                hoveredTreeVariant === v.id ||
                (hoveredTreeUlt !== null && v.ultimateIds.includes(hoveredTreeUlt));

              return (
                <div
                  key={tn.key}
                  ref={(el) => {
                    if (el) treeNodeElsRef.current.set(tn.key, el);
                    else treeNodeElsRef.current.delete(tn.key);
                  }}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== 'touch') {
                      setHoveredTreeVariant(v.id);
                    }
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType !== 'touch') {
                      setHoveredTreeVariant((p) => (p === v.id ? null : p));
                    }
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    lastCardPointerTypeRef.current = e.pointerType;
                    wasFocusedOnDownRef.current = focusedTreeNodeKey === tn.key;
                    setFocusedTreeNodeKey(tn.key);
                    setHoveredTreeVariant(v.id);
                    setHoveredTreeUlt(null);
                  }}
                  style={
                    initPt && (initPt.x !== 0 || initPt.y !== 0)
                      ? { transform: `translate3d(${initPt.x}px, ${initPt.y}px, 0)` }
                      : { transform: 'translate3d(-9999px, -9999px, 0)', opacity: 0, pointerEvents: 'none' }
                  }
                  className={`fixed left-0 top-0 ${nodeZClass} will-change-transform`}
                >
                  <div className="-translate-x-1/2 -translate-y-1/2">
                    <motion.button
                      type="button"
                      data-tier={unlocked ? 'variant' : undefined}
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.18, delay: Math.min(0.2, tnIdx * 0.02), ease: [0.16, 1, 0.3, 1] }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setFocusedTreeNodeKey(tn.key);
                        setHoveredTreeVariant(v.id);
                        setHoveredTreeUlt(null);
                        if (!unlocked && canAfford) {
                          if (lastCardPointerTypeRef.current !== 'touch' || wasFocusedOnDownRef.current) {
                            handleBuyVariant(selectedWeapon, v.id, e.currentTarget);
                          }
                        }
                      }}
                      className={`w-[110px] sm:w-[176px] lg:w-[224px] xl:w-[264px] 2xl:w-[304px] text-left border-[2px] sm:border-[2.5px] transition-colors ${
                        unlocked
                          ? isHighlighted
                            ? 'metallic-rarity-panel bg-[#EEF2FF] text-[#0E0E10] border-[#4338CA] ring-2 ring-[#818CF8]'
                            : 'metallic-rarity-panel bg-[#FFFFFF] text-[#0E0E10] border-[#0E0E10] shadow-[0_3px_0_#4338CA]'
                          : canAfford
                            ? `bg-[#FFFFFF] hover:bg-[#FEFCE8] text-[#0E0E10] border-[#0E0E10] shadow-[0_3px_0_#CA8A04] cursor-pointer ${
                                isNodeFocused ? 'ring-2 ring-[#FACC15]' : ''
                              }`
                            : `bg-[#F1F1EE] text-[#3F3F46] border-[#DC2626]/55 opacity-85 cursor-pointer ${
                                isNodeFocused ? 'ring-2 ring-[#DC2626]/60' : ''
                              }`
                      }`}
                    >
                      <div
                        className={`h-1 lg:h-1.5 w-full ${
                          unlocked ? 'bg-[#4338CA]' : canAfford ? 'bg-[#FACC15]' : 'bg-[#DC2626]/55'
                        }`}
                      />
                      <div className="p-1.5 sm:p-2 lg:p-3 xl:p-3.5 space-y-0.5 lg:space-y-1">
                        <div className="flex items-center justify-between gap-1 text-[8.5px] lg:text-[10px] font-mono font-extrabold uppercase">
                          <span className={unlocked ? 'text-[#4338CA]' : 'text-[#52525B]'}>
                            {`VAR · Lv.${selectedWeaponDef.variantRank ?? 4}`}
                          </span>
                          <PurchaseStateCornerGlyph
                            state={unlocked ? 'owned' : canAfford ? 'affordable' : 'unaffordable'}
                            size={11}
                          />
                        </div>
                        <div className="text-[10px] sm:text-xs lg:text-sm xl:text-[15px] font-extrabold leading-tight truncate text-[#0E0E10]">
                          {vTxt.name}
                        </div>
                        <div
                          className={`text-[9px] sm:text-[10px] lg:text-[11px] xl:text-xs font-mono font-bold leading-snug truncate ${WEAPON_ROLE_TEXT_CLASS[vTxt.role]}`}
                        >
                          {vTxt.keywords}
                        </div>
                        {!unlocked && (
                          <div className="mt-1 pt-1 border-t border-[#0E0E10]/15 flex items-center justify-end">
                            <PolygonBadge
                              amount={cost}
                              variant={canAfford ? 'affordable' : 'unaffordable'}
                              size="xs"
                              lang={lang}
                              compact
                            />
                          </div>
                        )}
                      </div>
                    </motion.button>
                  </div>
                </div>
              );
            }

            if (tn.tier === 'ultimate' && tn.ultimate) {
              const ult = tn.ultimate;
              const uTxt = getWeaponUltimateText(ult, lang);
              const isDefault = isDefaultUnlockedUltimate(selectedWeapon, ult.id);
              const unlocked = isUltimateUnlocked(weaponTree, selectedWeapon, ult.id);
              const prereqMet = hasUltimatePrerequisiteMet(weaponTree, selectedWeapon, ult.id);
              const prereqVars = getPrerequisiteVariantsForUltimate(selectedWeapon, ult.id);
              const esc = getUltimateCostEscalation(selectedWeapon, ult.id, weaponTree);
              const cost = esc.cost;
              const canAfford = prereqMet && store.killBank >= cost;
              const ultVisualState: PurchaseVisualState = unlocked
                ? 'owned'
                : !prereqMet
                  ? 'locked'
                  : canAfford
                    ? 'affordable'
                    : 'unaffordable';
              const isCross = isCrossBranchUltimate(selectedWeapon, ult.id);
              const linkedToHoveredVar =
                hoveredTreeVariant !== null &&
                (selectedWeaponDef.variants ?? [])
                  .find((v) => v.id === hoveredTreeVariant)
                  ?.ultimateIds.includes(ult.id);
              const isHighlighted =
                isNodeFocused || hoveredTreeUlt === ult.id || Boolean(linkedToHoveredVar);
              const isDenseUlt = tn.rowCount >= 5;

              return (
                <div
                  key={tn.key}
                  ref={(el) => {
                    if (el) treeNodeElsRef.current.set(tn.key, el);
                    else treeNodeElsRef.current.delete(tn.key);
                  }}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== 'touch') {
                      setHoveredTreeUlt(ult.id);
                    }
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType !== 'touch') {
                      setHoveredTreeUlt((p) => (p === ult.id ? null : p));
                    }
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    lastCardPointerTypeRef.current = e.pointerType;
                    wasFocusedOnDownRef.current = focusedTreeNodeKey === tn.key;
                    setFocusedTreeNodeKey(tn.key);
                    setHoveredTreeUlt(ult.id);
                    setHoveredTreeVariant(null);
                  }}
                  style={
                    initPt && (initPt.x !== 0 || initPt.y !== 0)
                      ? { transform: `translate3d(${initPt.x}px, ${initPt.y}px, 0)` }
                      : { transform: 'translate3d(-9999px, -9999px, 0)', opacity: 0, pointerEvents: 'none' }
                  }
                  className={`fixed left-0 top-0 ${nodeZClass} will-change-transform`}
                >
                  <div className="-translate-x-1/2 -translate-y-1/2">
                    <motion.button
                      type="button"
                      data-tier={unlocked ? 'ultimate' : undefined}
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.18, delay: Math.min(0.2, tnIdx * 0.02), ease: [0.16, 1, 0.3, 1] }}
                      style={ultVisualState === 'locked' ? LOCKED_HATCH_STYLE : undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        setFocusedTreeNodeKey(tn.key);
                        setHoveredTreeUlt(ult.id);
                        setHoveredTreeVariant(null);
                        if (!unlocked && prereqMet && canAfford) {
                          if (lastCardPointerTypeRef.current !== 'touch' || wasFocusedOnDownRef.current) {
                            handleBuyUltimate(selectedWeapon, ult.id, e.currentTarget);
                          }
                        }
                      }}
                      className={`w-[110px] sm:w-[176px] lg:w-[224px] xl:w-[264px] 2xl:w-[304px] text-left border-[2px] sm:border-[2.5px] transition-colors ${
                        unlocked
                          ? isHighlighted
                            ? 'metallic-rarity-panel bg-[#FEF3C7] text-[#0E0E10] border-[#B45309] ring-2 ring-[#F59E0B]'
                            : 'metallic-rarity-panel bg-[#FFFBEB] text-[#0E0E10] border-[#0E0E10] shadow-[0_3px_0_#D97706]'
                          : ultVisualState === 'locked'
                            ? `bg-[#E6E6E3] text-[#52525B] border-[#A1A1AA] border-dashed opacity-75 cursor-pointer ${
                                isNodeFocused ? 'ring-2 ring-[#71717A]' : ''
                              }`
                            : ultVisualState === 'affordable'
                              ? `bg-[#FFFFFF] hover:bg-[#FEFCE8] text-[#0E0E10] border-[#0E0E10] shadow-[0_3px_0_#CA8A04] cursor-pointer ${
                                  isNodeFocused ? 'ring-2 ring-[#FACC15]' : ''
                                }`
                              : `bg-[#F1F1EE] text-[#3F3F46] border-[#DC2626]/55 opacity-85 cursor-pointer ${
                                  isNodeFocused ? 'ring-2 ring-[#DC2626]/60' : ''
                                }`
                      }`}
                    >
                      <div
                        className={`h-1 lg:h-1.5 w-full ${
                          unlocked
                            ? 'prism-spectrum-bar'
                            : ultVisualState === 'affordable'
                              ? 'bg-[#FACC15]'
                              : ultVisualState === 'unaffordable'
                                ? 'bg-[#DC2626]/55'
                                : 'bg-[#A1A1AA]'
                        }`}
                      />
                      <div className={isDenseUlt ? 'p-1.5 sm:px-2 sm:py-1.5 lg:px-2.5 lg:py-1.5 space-y-0.5' : 'p-1.5 sm:p-2 lg:p-2.5 xl:p-3 space-y-0.5 lg:space-y-1'}>
                        <div className="flex items-center justify-between gap-1 text-[8.5px] lg:text-[9.5px] font-mono font-extrabold uppercase leading-none">
                          <span className={unlocked ? 'text-[#B45309]' : 'text-[#52525B]'}>
                            {isDefault
                              ? `★ ULT`
                              : `★ ULT · Lv.${selectedWeaponDef.maxRank}`}
                            {isCross ? ' ✦' : ''}
                          </span>
                          <PurchaseStateCornerGlyph state={ultVisualState} size={10} />
                        </div>
                        <div className={`${isDenseUlt ? 'text-[10px] sm:text-[11px] lg:text-[12.5px] xl:text-[13.5px]' : 'text-[10px] sm:text-xs lg:text-sm xl:text-[15px]'} font-extrabold leading-tight truncate text-[#0E0E10]`}>
                          {uTxt.name}
                        </div>
                        <div
                          className={`${isDenseUlt ? 'text-[8.5px] sm:text-[9.5px] lg:text-[10.5px]' : 'text-[9px] sm:text-[10px] lg:text-[11px] xl:text-xs'} font-mono font-bold truncate ${
                            ultVisualState === 'locked' ? 'text-[#52525B]' : WEAPON_ROLE_TEXT_CLASS[uTxt.role]
                          }`}
                        >
                          {uTxt.keywords}
                        </div>
                        {!unlocked && (
                          <div className={`${isDenseUlt ? 'mt-0.5 pt-0.5' : 'mt-1 pt-1'} border-t border-[#0E0E10]/15 flex items-center justify-between gap-1.5 min-w-0`}>
                            {!prereqMet && prereqVars.length > 0 ? (
                              <span className="text-[8px] sm:text-[9px] lg:text-[9.5px] font-mono font-bold text-[#4338CA] leading-none truncate min-w-0">
                                ↳ {prereqVars.map((pv) => getWeaponVariantText(pv, lang).name).join(' / ')}
                              </span>
                            ) : esc.escalationAdd > 0 ? (
                              <span className="text-[8.5px] lg:text-[9.5px] font-mono font-bold text-[#92400E] tabular-nums shrink-0">
                                +{formatCompactKills(esc.escalationAdd, lang)}
                              </span>
                            ) : (
                              <span />
                            )}
                            <PolygonBadge
                              amount={cost}
                              variant={
                                ultVisualState === 'locked'
                                  ? 'locked'
                                  : ultVisualState === 'affordable'
                                    ? 'affordable'
                                    : 'unaffordable'
                              }
                              size="xs"
                              lang={lang}
                              compact
                            />
                          </div>
                        )}
                      </div>
                    </motion.button>
                  </div>
                </div>
              );
            }

            return null;
          })}

        {/* ============================================================
            COMPACT NON-BLOCKING CORNER DETAIL BAR WHEN A TREE IS EXPANDED ON MAP
           ============================================================ */}
        <AnimatePresence>
        {selectedWeaponDef && selectedWeapon && selectedWeaponMastery && !forgeOpen && (() => {
          const hVar = hoveredTreeVariant
            ? (selectedWeaponDef.variants ?? []).find((v) => v.id === hoveredTreeVariant)
            : undefined;
          const hUlt = hoveredTreeUlt
            ? selectedWeaponDef.ultimates.find((u) => u.id === hoveredTreeUlt)
            : undefined;
          const panelTier = hUlt ? 'ultimate' : hVar ? 'variant' : (selectedWeaponDef.rarity ?? 'common');
          const panelTint = getRarityChromeTint(panelTier);
          const baseTxt = getWeaponBaseText(selectedWeaponDef, lang);

          return (
          <motion.div
            key="corner-detail-bar"
            ref={detailBarRef}
            data-tier={panelTier}
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={
              {
                '--panel-base': panelTint.baseBg,
                '--panel-tint-a': panelTint.tintA,
                '--panel-tint-b': panelTint.tintB,
              } as React.CSSProperties
            }
            className={`metallic-rarity-panel fixed inset-x-2 sm:inset-x-0 mx-auto bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-50 w-auto sm:w-[min(calc(100vw-1.5rem),760px)] lg:w-[min(calc(100vw-2rem),880px)] xl:w-[min(calc(100vw-2rem),980px)] sm:h-[120px] lg:h-[128px] overflow-hidden text-[#0E0E10] border-2 sm:border-[2.5px] border-[#0E0E10] shadow-[0_4px_16px_rgba(0,0,0,0.18)] ${
              !hVar && !hUlt ? 'hidden sm:flex sm:flex-col' : 'flex flex-col'
            }`}
          >
            <div
              className={`h-1 sm:h-1.5 w-full border-b border-[#0E0E10] shrink-0 ${
                hUlt ? 'prism-spectrum-bar' : hVar ? 'bg-[#4338CA]' : 'bg-[#0E0E10]'
              }`}
            />
            <div className="p-2 sm:px-4 sm:py-2.5 lg:px-5 lg:py-2.5 flex-1 min-h-0 flex flex-col justify-center overflow-hidden">
              <AnimatePresence mode="wait">
              {(() => {
                if (hVar) {
                  const vt = getWeaponVariantText(hVar, lang);
                  const varOpen = isVariantUnlocked(weaponTree, hVar.id);
                  const varCost = getVariantCost(selectedWeapon, hVar.id);
                  const varCanBuy = !varOpen && store.killBank >= varCost;
                  return (
                    <motion.div
                      key={`var-${hVar.id}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.14 }}
                      className="space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[9.5px] sm:text-[10px] font-mono font-extrabold uppercase text-[#4338CA] truncate">
                          {lang === 'fr' ? 'Variante' : 'Variant'} · {baseTxt.shortName}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setFocusedTreeNodeKey(null);
                              setHoveredTreeVariant(null);
                            }}
                            className="w-5 h-5 flex items-center justify-center text-[11px] font-mono font-bold bg-[#0E0E10]/10 hover:bg-[#0E0E10] hover:text-[#FFFFFF] text-[#0E0E10] rounded-none sm:hidden"
                            title="Fermer"
                          >
                            ✕
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedWeapon(null);
                              setFocusedTreeNodeKey(null);
                            }}
                            className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono font-extrabold bg-[#0E0E10] text-[#FFFFFF] shrink-0"
                          >
                            ← {lang === 'fr' ? 'Armes' : 'Weapons'}
                          </button>
                        </div>
                      </div>
                      <div className="text-[11.5px] sm:text-xs font-extrabold truncate text-[#0E0E10]">{vt.name}</div>
                      <p className="text-[10.5px] sm:text-[11px] text-[#27272A] leading-snug">{vt.description}</p>
                      <div className={`text-[10px] font-mono font-extrabold tracking-wide ${WEAPON_ROLE_TEXT_CLASS[vt.role]}`}>{vt.keywords}</div>
                      {!varOpen && (
                        <div className="pt-0.5 flex items-center justify-end">
                          <ChromeTiltButton
                            disabled={!varCanBuy}
                            onClick={(e) => handleBuyVariant(selectedWeapon, hVar.id, e.currentTarget)}
                            className={`px-2 py-1 border sm:border-2 text-[9.5px] sm:text-[10.5px] font-mono font-extrabold flex items-center gap-1.5 ${
                              varCanBuy
                                ? 'bg-[#FFFFFF] hover:bg-[#FEFCE8] text-[#0E0E10] border-[#0E0E10] shadow-[0_2px_0_#CA8A04] cursor-pointer'
                                : 'bg-[#F4F4F2] text-[#71717A] border-[#DC2626]/55 opacity-85 cursor-not-allowed'
                            }`}
                          >
                            <span>{t('weaponTreeUnlockBtn')}</span>
                            <PolygonBadge
                              amount={varCost}
                              variant={varCanBuy ? 'affordable' : 'unaffordable'}
                              size="xs"
                              lang={lang}
                              compact
                            />
                          </ChromeTiltButton>
                        </div>
                      )}
                    </motion.div>
                  );
                }

                if (hUlt) {
                  const ut = getWeaponUltimateText(hUlt, lang);
                  const ultOpen = isUltimateUnlocked(weaponTree, selectedWeapon, hUlt.id);
                  const ultPrereqMet = hasUltimatePrerequisiteMet(weaponTree, selectedWeapon, hUlt.id);
                  const ultPrereqVars = getPrerequisiteVariantsForUltimate(selectedWeapon, hUlt.id);
                  const ultEsc = getUltimateCostEscalation(selectedWeapon, hUlt.id, weaponTree);
                  const ultCost = ultEsc.cost;
                  const ultCanBuy = !ultOpen && ultPrereqMet && store.killBank >= ultCost;
                  return (
                    <motion.div
                      key={`ult-${hUlt.id}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.14 }}
                      className="space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[9.5px] sm:text-[10px] font-mono font-extrabold uppercase text-[#B45309] truncate">
                          ★ {lang === 'fr' ? 'Ultime' : 'Ultimate'} · {baseTxt.shortName}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setFocusedTreeNodeKey(null);
                              setHoveredTreeUlt(null);
                            }}
                            className="w-5 h-5 flex items-center justify-center text-[11px] font-mono font-bold bg-[#0E0E10]/10 hover:bg-[#0E0E10] hover:text-[#FFFFFF] text-[#0E0E10] rounded-none sm:hidden"
                            title="Fermer"
                          >
                            ✕
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedWeapon(null);
                              setFocusedTreeNodeKey(null);
                            }}
                            className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono font-extrabold bg-[#0E0E10] text-[#FFFFFF] shrink-0"
                          >
                            ← {lang === 'fr' ? 'Armes' : 'Weapons'}
                          </button>
                        </div>
                      </div>
                      <div className="text-[11.5px] sm:text-xs font-extrabold truncate text-[#0E0E10]">{ut.name}</div>
                      <p className="text-[10.5px] sm:text-[11px] text-[#27272A] leading-snug">{ut.description}</p>
                      <div className={`text-[10px] font-mono font-extrabold tracking-wide ${WEAPON_ROLE_TEXT_CLASS[ut.role]}`}>{ut.keywords}</div>
                      {!ultOpen && !ultPrereqMet && ultPrereqVars.length > 0 && (
                        <div className="text-[9.5px] sm:text-[10px] font-mono font-bold text-[#4338CA] bg-[#EEF2FF] border border-[#4338CA]/35 px-1.5 py-0.5 truncate">
                          ↳ {ultPrereqVars.map((pv) => getWeaponVariantText(pv, lang).name).join(' / ')}
                        </div>
                      )}
                      {!ultOpen && (
                        <div className="pt-0.5 flex items-center justify-between gap-2">
                          {ultEsc.escalationAdd > 0 ? (
                            <span className="text-[9.5px] font-mono font-bold text-[#92400E] tabular-nums">
                              {formatCompactKills(ultEsc.baseCost, lang)} + {formatCompactKills(ultEsc.escalationAdd, lang)}
                            </span>
                          ) : (
                            <span />
                          )}
                          <ChromeTiltButton
                            disabled={!ultCanBuy}
                            onClick={(e) => handleBuyUltimate(selectedWeapon, hUlt.id, e.currentTarget)}
                            className={`px-2 py-1 border sm:border-2 text-[9.5px] sm:text-[10.5px] font-mono font-extrabold flex items-center gap-1.5 ${
                              ultCanBuy
                                ? 'bg-[#FFFFFF] hover:bg-[#FEFCE8] text-[#0E0E10] border-[#0E0E10] shadow-[0_2px_0_#CA8A04] cursor-pointer'
                                : !ultPrereqMet
                                  ? 'bg-[#E6E6E3] text-[#52525B] border-[#A1A1AA] border-dashed opacity-75 cursor-not-allowed'
                                  : 'bg-[#F4F4F2] text-[#71717A] border-[#DC2626]/55 opacity-85 cursor-not-allowed'
                            }`}
                          >
                            <PurchaseStateCornerGlyph
                              state={!ultPrereqMet ? 'locked' : ultCanBuy ? 'affordable' : 'unaffordable'}
                              size={10}
                            />
                            <PolygonBadge
                              amount={ultCost}
                              variant={!ultPrereqMet ? 'locked' : ultCanBuy ? 'affordable' : 'unaffordable'}
                              size="xs"
                              lang={lang}
                              compact
                            />
                          </ChromeTiltButton>
                        </div>
                      )}
                    </motion.div>
                  );
                }

                const rarityBadge = RARITY_ACCENT[selectedWeaponDef.rarity ?? 'common'];
                return (
                  <motion.div
                    key={`base-${selectedWeapon}`}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.14 }}
                    className="space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <WeaponIcon id={selectedWeapon} size={18} />
                        <span className="text-xs font-extrabold leading-snug break-words">
                          {baseTxt.shortName} · {baseTxt.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedWeapon(null);
                          setFocusedTreeNodeKey(null);
                        }}
                        className="px-2 py-0.5 text-[10px] font-mono font-extrabold bg-[#0E0E10] hover:bg-[#0369A1] text-[#FFFFFF] shrink-0"
                      >
                        ← {lang === 'fr' ? 'Armes' : 'Weapons'}
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="px-1.5 py-0.5 text-[9px] font-mono font-extrabold border border-[#0E0E10]"
                        style={{
                          backgroundColor: rarityBadge.badgeBg,
                          color: rarityBadge.badgeText,
                        }}
                      >
                        {lang === 'fr' ? rarityBadge.labelFr : rarityBadge.labelEn}
                      </span>
                      <span className="text-[10px] font-mono font-extrabold text-[#0369A1] tabular-nums">
                        {lang === 'fr' ? 'Maîtrise' : 'Mastery'} Lv.{selectedWeaponMastery.rank}/
                        {selectedWeaponMastery.maxRank}
                      </span>
                      {getWeaponMasteryStatPills(selectedWeapon, selectedWeaponMastery.rank, lang).map((pill) => (
                        <span
                          key={pill}
                          className="px-1.5 py-0.5 text-[9.5px] font-mono font-bold bg-[#EFF8FF] text-[#0369A1] border border-[#0284C7]/35 tabular-nums"
                        >
                          {pill}
                        </span>
                      ))}
                    </div>
                    {(() => {
                      const nextPills = getWeaponMasteryNextDeltaPills(
                        selectedWeapon,
                        selectedWeaponMastery.rank,
                        lang
                      );
                      return nextPills.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono text-[#52525B] tabular-nums">
                          <span className="font-extrabold text-[#0E0E10]">
                            {lang === 'fr'
                              ? `Prochain palier Lv.${selectedWeaponMastery.rank + 1} :`
                              : `Next rank Lv.${selectedWeaponMastery.rank + 1}:`}
                          </span>
                          <span>{nextPills.join(' · ')}</span>
                        </div>
                      ) : null;
                    })()}
                    <p className="text-[11px] text-[#3F3F46] leading-snug">{baseTxt.description}</p>
                  </motion.div>
                );
              })()}
              </AnimatePresence>
            </div>
          </motion.div>
          );
        })()}
        </AnimatePresence>
      </div>

      {/* Global Toast Notification */}
      <AnimatePresence>
      {toastMsg && (
        <motion.div
          key={toastMsg.id}
          initial={{ opacity: 0, y: 10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.96 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed left-1/2 top-20 -translate-x-1/2 z-50 px-4 py-1.5 bg-[#0E0E10] text-[#FFFFFF] border-2 border-[#FFFFFF] shadow-[0_4px_0_#0E0E10] text-xs font-mono font-extrabold flex items-center gap-2 pointer-events-none"
        >
          <PolygonResourceIcon size={12} />
          <span>{toastMsg.label}</span>
        </motion.div>
      )}
      </AnimatePresence>

      {/* ============================================================
          TOP FLOATING SANCTUARY HEADER + COMPASS + POLYGONES BANK
         ============================================================ */}
      <header
        ref={headerRef}
        className="relative z-20 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 safe-header pb-2 pointer-events-none"
      >
        {/* Left: Sanctuary Title or Weapon Tree Header */}
        {selectedWeaponDef && selectedWeaponMastery ? (
          <div className="pointer-events-auto bg-[#F7F7F5] border-2 sm:border-[3px] border-[#0E0E10] chromatic-plinth-sm px-2.5 py-1.5 sm:px-3 sm:py-1.5 ui-panel-enter flex items-center gap-2.5 sm:gap-3 min-w-0 max-w-[calc(100vw-1rem)]">
            <span className="w-7 h-7 sm:w-8 sm:h-8 bg-[#FFFFFF] border-2 border-[#0E0E10] flex items-center justify-center shrink-0">
              <WeaponIcon id={selectedWeaponDef.id} size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-xs sm:text-sm font-extrabold tracking-tight text-[#0E0E10] leading-none truncate">
                {getWeaponBaseText(selectedWeaponDef, lang).shortName} · {lang === 'fr' ? 'Arbre 4D' : '4D Tree'}
              </h2>
              <div className="text-[9px] font-mono font-bold text-[#0369A1] mt-0.5 tabular-nums leading-none">
                {lang === 'fr' ? 'Maîtrise' : 'Mastery'} Lv.{selectedWeaponMastery.rank}/
                {selectedWeaponMastery.maxRank}
              </div>
            </div>
            <div
              data-polygon-wallet="true"
              className="pl-2 border-l border-[#0E0E10]/20 flex items-center gap-1.5 shrink-0"
            >
              <PolygonResourceIcon size={13} animate />
              <span className="text-xs font-mono font-extrabold text-[#0E0E10] tabular-nums">
                {store.killBank.toLocaleString(lang === 'en' ? 'en-US' : 'fr-FR')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedWeapon(null);
                setFocusedTreeNodeKey(null);
                setHoveredTreeVariant(null);
                setHoveredTreeUlt(null);
              }}
              className="px-2 py-1 bg-[#0E0E10] hover:bg-[#27272A] text-[#FFFFFF] border border-[#0E0E10] text-[10px] font-mono font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              ← {lang === 'fr' ? 'Armes' : 'Weapons'}
            </button>
          </div>
        ) : (
          <div className="pointer-events-auto bg-[#F7F7F5] border-2 sm:border-[3px] border-[#0E0E10] chromatic-plinth-sm px-2.5 py-1.5 sm:px-3 sm:py-1.5 ui-panel-enter flex items-center gap-2 sm:gap-3 min-w-0 max-w-[calc(100vw-1.25rem)]">
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-extrabold tracking-tight text-[#0E0E10] leading-tight">
                {t('sanctuaryTitle')} ·{' '}
                {lang === 'fr'
                  ? `Palier ${missionTier ?? (accountLevel <= 1 ? 0 : Math.floor(accountLevel / 5))}`
                  : `Tier ${missionTier ?? (accountLevel <= 1 ? 0 : Math.floor(accountLevel / 5))}`}
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[9px] sm:text-[9.5px] font-mono font-bold text-[#4C4E54] tabular-nums leading-tight">
                <span>HP ×{bonuses.hpMult.toFixed(2)}</span>
                <span>·</span>
                <span>DMG ×{bonuses.damageMult.toFixed(2)}</span>
                <span>·</span>
                <span>{lang === 'fr' ? 'CAD' : 'ROF'} +{Math.round(bonuses.reloadBonus * 100)}%</span>
                <span>·</span>
                <span>{lang === 'fr' ? 'ZONE' : 'AREA'} +{Math.round((bonuses.areaMult - 1) * 100)}%</span>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">
                  {lang === 'fr' ? 'VIT' : 'SPD'} ×{bonuses.speedMult.toFixed(2)}
                </span>
                <span className="hidden md:inline">·</span>
                <span className="hidden md:inline">
                  {lang === 'fr' ? 'AIM' : 'MAG'} +{Math.round((bonuses.magnetMult - 1) * 100)}%
                </span>
                {bonuses.regenPerSec > 0 && (
                  <>
                    <span className="hidden md:inline">·</span>
                    <span className="hidden md:inline text-[#059669]">
                      REG +{bonuses.regenPerSec.toFixed(1)}/s
                    </span>
                  </>
                )}
                <span className="hidden lg:inline">·</span>
                <span className="hidden lg:inline text-[#0369A1]">
                  {lang === 'fr' ? 'Arbre' : 'Tree'}{' '}
                  {treeSummary.unlockedVariants + treeSummary.unlockedUltimates}/
                  {treeSummary.totalVariants + treeSummary.totalUltimates}
                </span>
              </div>
            </div>

            <div
              data-polygon-wallet="true"
              className="pl-2.5 sm:pl-3 border-l-2 border-[#0E0E10]/20 flex items-center gap-1.5 shrink-0"
              title={
                lang === 'fr'
                  ? '1 kill = 1 Polygone (Améliorations & Arbre des Armes)'
                  : '1 kill = 1 Polygon (Upgrades & Weapon Tree)'
              }
            >
              <PolygonResourceIcon size={14} animate />
              <div className="leading-none">
                <div className="text-xs sm:text-sm font-mono font-extrabold text-[#0E0E10] tabular-nums">
                  {store.killBank.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')}
                </div>
                <div className="text-[8.5px] sm:text-[9px] font-mono font-bold uppercase tracking-wider text-[#52525B]">
                  {t('miniTesseractsUnit')}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Center: Quick-Travel Wing Compass (Glides 3D Tesseract smoothly) */}
        <div className="pointer-events-auto hidden md:flex items-center bg-[#FFFFFF] border-[3px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] divide-x-2 divide-[#0E0E10] ui-panel-enter overflow-hidden">
          <button
            type="button"
            onClick={() => glideTo(-26.5, 1.5)}
            className={`relative px-3 py-1.5 text-xs font-extrabold transition-colors overflow-hidden cursor-pointer ${
              activeWing === 'merits'
                ? 'bg-[#0E0E10] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
            }`}
          >
            <span>← {t('sanctuaryMeritsWing')}</span>
          </button>
          <button
            type="button"
            onClick={() => glideTo(0, 0)}
            className={`relative px-2.5 py-1.5 text-xs font-mono font-extrabold transition-colors overflow-hidden cursor-pointer ${
              activeWing === 'center'
                ? 'bg-[#0E0E10] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
            }`}
            title="Centre (0, 0)"
          >
            <span>◇</span>
          </button>
          <button
            type="button"
            onClick={() => glideTo(44.0, 0)}
            className={`relative px-3 py-1.5 text-xs font-extrabold transition-colors overflow-hidden cursor-pointer ${
              activeWing === 'weapons'
                ? 'bg-[#0369A1] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
            }`}
          >
            <span>{t('sanctuaryWeaponsWing')} →</span>
          </button>
        </div>

        {/* Right: Sanctuaire / Forge + V4 Hub + Unsocket + Close */}
        <div className={`pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0 ui-panel-enter ${selectedWeaponDef ? 'hidden sm:flex' : 'flex'}`}>
          {typeof prismShards === 'number' && (
            <button
              type="button"
              onClick={() => {
                if (onOpenV4Hub) onOpenV4Hub('contracts');
              }}
              className="hidden sm:inline-flex min-h-[42px] items-center gap-1.5 px-2.5 bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] border-2 sm:border-[3px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_4px_0_#0E0E10] active:translate-y-[1px] font-mono font-black text-xs tabular-nums cursor-pointer"
              title={t('prismShardsLabel')}
            >
              <PrismShardIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{prismShards.toLocaleString()}</span>
            </button>
          )}
          {onOpenV4Hub && (
            <button
              type="button"
              onClick={() => onOpenV4Hub('cores')}
              className="min-h-[42px] px-2.5 sm:px-3 bg-[#FFFBEB] hover:bg-[#FEF3C7] text-[#B45309] border-2 sm:border-[3px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_4px_0_#0E0E10] active:translate-y-[1px] text-[10px] sm:text-xs font-mono font-black uppercase whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
              title={t('v4HubTitle')}
            >
              <PrismShardIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">{t('v4TabCores')}</span>
              <span className="lg:hidden">V4</span>
            </button>
          )}
          <ChromeTiltButton
            onClick={() => setForgeOpen(true)}
            className={`min-h-[42px] px-3 sm:px-3.5 border-2 sm:border-[3px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_4px_0_#0E0E10] text-[11px] sm:text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              isShrineDestroyed
                ? 'bg-[#E4E4E7] hover:bg-[#D4D4D8] text-[#52525B]'
                : totalForgeReady > 0
                  ? 'bg-[#FFFFFF] text-[#0E0E10] ring-2 ring-[#38BDF8]'
                  : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
            }`}
          >
            {isShrineDestroyed ? (
              <span>{lang === 'fr' ? 'Sanctuaire · Ruine' : 'Shrine · Ruined'}</span>
            ) : (
              <>
                <MeritOrbVisual
                  tier={canForgeUltimate ? 'ultimate' : canForgePowerful ? 'powerful' : 'normal'}
                  size={15}
                />
                <span>{lang === 'fr' ? 'Sanctuaire' : 'Shrine'}</span>
                {totalForgeReady > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono font-extrabold bg-[#0E0E10] text-[#FFFFFF] tabular-nums">
                    +{totalForgeReady}
                  </span>
                )}
              </>
            )}
          </ChromeTiltButton>

          {totalSocketedCount > 0 && activeWing !== 'weapons' && (
            <button
              type="button"
              onClick={() => {
                onChangeStore(unsocketAllMerits(store));
                onForgeOrSocketPulse?.(0.45);
              }}
              className="hidden lg:inline-flex min-h-[42px] px-3 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] text-[#0E0E10] border-[3px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] active:translate-y-[2px] text-xs font-extrabold items-center transition-all whitespace-nowrap"
            >
              {lang === 'fr' ? `Retirer (${totalSocketedCount})` : `Unsocket (${totalSocketedCount})`}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (onAcknowledgeKeys) {
                const unlockedKeys = MERIT_SKILL_ORDER.filter((id) =>
                  isConstellationSkillUnlocked(id, accountLevel)
                ).map((id) => getUnlockKey('constellation', id));
                onAcknowledgeKeys(unlockedKeys);
              }
              onClose();
            }}
            aria-label={t('back')}
            className="min-h-[42px] min-w-[42px] px-3 sm:px-4 bg-[#BE123C] hover:bg-[#9F1239] text-[#FFFFFF] border-2 sm:border-[3px] border-[#0E0E10] ring-1 ring-[#FFFFFF]/70 shadow-[0_2px_0_#0E0E10] sm:shadow-[0_4px_0_#0E0E10] active:translate-y-[2px] text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UiIcon kind="close" size={16} />
            <span className="hidden sm:inline">{t('back')}</span>
          </button>
        </div>
      </header>

      {/* ============================================================
          BOTTOM HUD: PROXIMITY ACTION + MERIT TRAY (when on Merits/Center) OR COMPACT CONTROLS BAR
         ============================================================ */}
      <footer
        ref={footerRef}
        className="relative z-20 safe-footer pt-2 pointer-events-none flex flex-col items-center gap-2"
      >
        {/* Proximity Action Prompt when Tesseract drives close to a Star, Weapon Plinth, or Merit Shrine */}
        <AnimatePresence>
        {nearbyTarget && !selectedWeapon && !pinnedSkill && !forgeOpen && (
          <motion.button
            key={
              nearbyTarget.kind === 'shrine'
                ? 'near-shrine'
                : `near-${nearbyTarget.kind}-${nearbyTarget.id}`
            }
            type="button"
            initial={{ opacity: 0, y: 8, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.95 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => {
              if (nearbyTarget.kind === 'weapon') {
                openWeaponOnMap(nearbyTarget.id);
              } else if (nearbyTarget.kind === 'shrine') {
                setForgeOpen(true);
                gameAudio.playUiSelect();
              } else if (nearbyTarget.kind === 'machine') {
                gameAudio.playUiSelect();
                if (nearbyTarget.id === 'studio') {
                  onOpenStudio?.();
                } else {
                  onOpenV4Hub?.(nearbyTarget.id);
                }
              } else {
                setPinnedSkill(nearbyTarget.id);
                gameAudio.playUiSelect();
              }
            }}
            className="pointer-events-auto px-3.5 py-1.5 bg-[#0E0E10] text-[#FFFFFF] border-2 border-[#FFFFFF] shadow-[0_3px_0_#0E0E10] text-xs font-mono font-extrabold flex items-center gap-2 cursor-pointer"
          >
            <span className="px-1.5 py-0.5 bg-[#FFFFFF] text-[#0E0E10] text-[10px]">E</span>
            <span>
              {nearbyTarget.kind === 'weapon'
                ? `${getWeaponBaseText(WEAPON_DEFS[nearbyTarget.id], lang).shortName} · ${lang === 'fr' ? 'Ouvrir l’arbre' : 'Open tree'}`
                : nearbyTarget.kind === 'shrine'
                  ? isShrineDestroyed
                    ? lang === 'fr'
                      ? 'Sanctuaire Détruit · Examiner'
                      : 'Shattered Shrine · Inspect'
                    : lang === 'fr'
                      ? 'Sanctuaire de Mérites · Forger'
                      : 'Merit Shrine · Forge'
                  : nearbyTarget.kind === 'machine'
                    ? (() => {
                        const m = SANCTUARY_MACHINES.find((x) => x.id === nearbyTarget.id);
                        return `${m ? t(m.labelKey) : nearbyTarget.id} · ${lang === 'fr' ? 'Ouvrir' : 'Open'}`;
                      })()
                    : `${getMeritSkillText(nearbyTarget.id, lang).name} · ${lang === 'fr' ? 'Inspecter' : 'Inspect'}`}
            </span>
          </motion.button>
        )}
        </AnimatePresence>

        {/* Quick-access strip for the 5 V4 Sanctuary Machines */}
        {!selectedWeapon && !pinnedSkill && !forgeOpen && (onOpenV4Hub || onOpenStudio) && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 px-2">
            {SANCTUARY_MACHINES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  gameAudio.playUiSelect();
                  glideTo(m.x, m.z);
                  if (m.id === 'studio') {
                    onOpenStudio?.();
                  } else {
                    onOpenV4Hub?.(m.id);
                  }
                }}
                className="px-2 py-1 bg-[#FFFFFF]/95 hover:bg-[#ECECE8] text-[#0E0E10] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] text-[10px] font-mono font-black uppercase flex items-center gap-1.5 cursor-pointer"
              >
                <span
                  className="inline-block w-2 h-2 border border-[#0E0E10] shrink-0"
                  style={{ backgroundColor: m.colorHex }}
                />
                <span>{t(m.labelKey)}</span>
              </button>
            ))}
          </div>
        )}

        {/* Mobile Wing Switcher (hidden while weapon tree detail dock is open) */}
        {!selectedWeapon && (
        <div className="pointer-events-auto flex md:hidden items-center bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] divide-x-2 divide-[#0E0E10] overflow-hidden">
          <button
            type="button"
            onClick={() => glideTo(-26.5, 0.5)}
            className={`relative px-3 py-1 text-[11px] font-extrabold transition-colors overflow-hidden ${
              activeWing === 'merits'
                ? 'bg-[#0E0E10] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
            }`}
          >
            <span>← {t('sanctuaryMeritsWing')}</span>
          </button>
          <button
            type="button"
            onClick={() => glideTo(44.0, 0)}
            className={`relative px-3 py-1 text-[11px] font-extrabold transition-colors overflow-hidden ${
              activeWing === 'weapons'
                ? 'bg-[#0369A1] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
            }`}
          >
            <span>{t('sanctuaryWeaponsWing')} →</span>
          </button>
        </div>
        )}

        {/* Orbs Reserve Tray (shown cleanly when exploring Upgrades / Center and no Weapon Tree overlaps) */}
        <AnimatePresence>
        {!selectedWeapon && (
          <motion.div
            key="sanctuary-reserve-tray"
            ref={footerTrayRef}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto w-full max-w-3xl mx-auto bg-[#F7F7F5] border-2 sm:border-[3px] border-[#0E0E10] chromatic-plinth overflow-hidden"
          >
            <div className="hidden sm:flex px-3.5 py-1.5 bg-[#ECECE8] border-b-[2px] border-[#0E0E10] items-center justify-between gap-2 text-[10.5px] font-mono">
              <span className="font-bold text-[#2F3136] truncate">{t('sanctuaryMoveHint')}</span>
              <span className="text-[10px] font-extrabold text-[#52525B] tabular-nums shrink-0">
                {lang === 'fr' ? 'Orbes' : 'Orbs'} · {MERIT_MAX_CAPS.normal} /{' '}
                {MERIT_MAX_CAPS.powerful} / {MERIT_MAX_CAPS.ultimate}
              </span>
            </div>

            <div className="grid grid-cols-3 divide-x-2 sm:divide-x-[2.5px] divide-[#0E0E10] bg-[#FFFFFF]">
              {(['normal', 'powerful', 'ultimate'] as const).map((tier) => {
                const meta = MERIT_TIER_META[tier];
                const pendingVis = pendingVisualReserve[tier] ?? 0;
                const avail = Math.max(0, store.reserve[tier] - pendingVis);
                const owned = Math.max(0, totalOwnedByTier[tier] - pendingVis);
                const cap = MERIT_MAX_CAPS[tier];
                const stackLayers = Math.min(5, Math.max(0, avail));
                return (
                  <motion.div
                    key={tier}
                    ref={(el) => {
                      reserveSlotElsRef.current[tier] = el;
                    }}
                    animate={
                      padPulseKey[tier] > 0
                        ? { scale: [1, 1.07, 1], backgroundColor: ['#FFFFFF', '#ECFDF5', '#FFFFFF'] }
                        : undefined
                    }
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    onPointerDown={(e) => {
                      if (avail <= 0) return;
                      e.preventDefault();
                      setDrag({
                        tier,
                        source: { kind: 'reserve' },
                        startX: e.clientX,
                        startY: e.clientY,
                        curX: e.clientX,
                        curY: e.clientY,
                        moved: false,
                      });
                    }}
                    className={`relative px-2 py-2 sm:px-3 sm:py-2 flex items-center justify-between gap-1.5 sm:gap-2 select-none touch-none ${
                      avail > 0
                        ? 'cursor-grab active:cursor-grabbing hover:bg-[#F4F4F5]'
                        : 'opacity-55 cursor-not-allowed bg-[#FAFAFA]'
                    }`}
                  >
                    <div className="relative w-8 h-8 sm:w-11 sm:h-10 flex items-center justify-center shrink-0">
                      {stackLayers === 0 ? (
                        <div className="w-6 h-6 rounded-full border-2 border-dashed border-[#A1A1AA]" />
                      ) : (
                        Array.from({ length: stackLayers }).map((_, layerIdx) => {
                          const offsetY =
                            (stackLayers - 1 - layerIdx) * 2.4 - (stackLayers - 1) * 1.0;
                          const offsetX = (layerIdx - (stackLayers - 1) * 0.5) * 1.6;
                          const layerScale = 0.84 + (layerIdx / Math.max(1, stackLayers)) * 0.16;
                          return (
                            <div
                              key={layerIdx}
                              className="absolute pointer-events-none"
                              style={{
                                transform: `translate(${offsetX.toFixed(1)}px, ${offsetY.toFixed(1)}px) scale(${layerScale.toFixed(2)})`,
                                zIndex: layerIdx + 1,
                              }}
                            >
                              <MeritOrbVisual tier={tier} size={20} />
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="min-w-0 flex-1 text-left">
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] sm:text-xs font-extrabold text-[#0E0E10] truncate">
                          {lang === 'fr' ? meta.shortLabelFr : meta.shortLabel}
                        </span>
                        <span
                          className="hidden sm:inline text-[10px] font-mono font-extrabold px-1 border border-[#0E0E10]/25 bg-[#F4F4F5]"
                          style={{ color: meta.glowHex }}
                        >
                          {meta.multiplierText}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-baseline gap-1 font-mono tabular-nums">
                        <span className="text-sm sm:text-base font-extrabold text-[#0E0E10] leading-none">
                          {avail}
                        </span>
                        <span className="text-[9px] sm:text-[10px] font-bold text-[#52525B] truncate">
                          ({owned}/{cap})
                        </span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
        </AnimatePresence>
      </footer>

      {/* ============================================================
          SANCTUAIRE DE MÉRITES (QUANTITY-PICKER FORGE + RUINED STATE)
         ============================================================ */}
      <AnimatePresence>
      {forgeOpen && (
        <motion.div
          key="sanctuary-forge-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          onClick={() => setForgeOpen(false)}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0E0E10]/25 safe-modal-backdrop pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'fr' ? 'Sanctuaire de Mérites' : 'Merit Shrine'}
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 18, scale: 0.965 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.975 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-xl lg:max-w-2xl xl:max-w-3xl max-h-[92dvh] sm:max-h-[86dvh] flex flex-col bg-[#FFFFFF] text-[#0E0E10] border-[2.5px] sm:border-[3px] border-[#0E0E10] chromatic-plinth overflow-hidden"
          >
            <div
              className={`h-1.5 sm:h-2 w-full border-b-2 sm:border-b-[2.5px] border-[#0E0E10] shrink-0 ${
                isShrineDestroyed ? 'bg-[#3F3F46]' : 'bg-[#0E0E10]'
              }`}
            />
            <ScrollArea
              fadeColor="#FFFFFF"
              className="flex-1"
              contentClassName="p-3.5 sm:p-6 space-y-3 sm:space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-mono font-extrabold uppercase tracking-[0.14em] text-[#52525B]">
                    {isShrineDestroyed
                      ? lang === 'fr'
                        ? 'Vestige d’Obsidienne · Épuisé à jamais'
                        : 'Obsidian Ruin · Permanently Exhausted'
                      : `Transmutation · ×${MERIT_TIER_WEIGHT.normal} · ×${MERIT_TIER_WEIGHT.powerful} · ×${MERIT_TIER_WEIGHT.ultimate}`}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0E0E10] leading-snug py-0.5">
                    {isShrineDestroyed
                      ? lang === 'fr'
                        ? 'Sanctuaire Détruit'
                        : 'Shattered Merit Shrine'
                      : lang === 'fr'
                        ? 'Sanctuaire de Mérites'
                        : 'Merit Shrine'}
                  </h3>
                  {!isShrineDestroyed && (
                    <p className="text-[11px] text-[#52525B] leading-snug mt-0.5">
                      {lang === 'fr'
                        ? `1 mérite Normal (×${MERIT_TIER_WEIGHT.normal}), Puissant (×${MERIT_TIER_WEIGHT.powerful}) ou Ultime (×${MERIT_TIER_WEIGHT.ultimate}) multiplie le bonus de base de l’étoile.`
                        : `1 Normal (×${MERIT_TIER_WEIGHT.normal}), Powerful (×${MERIT_TIER_WEIGHT.powerful}), or Ultimate (×${MERIT_TIER_WEIGHT.ultimate}) merit multiplies the star's base bonus.`}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setForgeOpen(false)}
                  aria-label={t('close')}
                  className="w-9 h-9 bg-[#F7F7F5] hover:bg-[#0E0E10] hover:text-[#FFFFFF] text-[#0E0E10] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] flex items-center justify-center shrink-0"
                >
                  <UiIcon kind="close" size={16} />
                </button>
              </div>

              {isShrineDestroyed ? (
                <div className="border-[2.5px] border-[#3F3F46] bg-[#F4F4F5] p-3.5 sm:p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 bg-[#27272A] border-2 border-[#0E0E10] flex items-center justify-center text-[#A1A1AA] font-mono font-black text-lg shrink-0">
                      ✕
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-extrabold text-[#18181B]">
                        {lang === 'fr'
                          ? 'Tous les Mérites de cette dimension ont été forgés.'
                          : 'Every Merit in this dimension has been forged.'}
                      </div>
                      <p className="text-[11px] sm:text-xs text-[#52525B] mt-0.5 leading-snug">
                        {lang === 'fr'
                          ? 'Lors du dernier échange, le cœur géométrique du Sanctuaire s’est fracturé sous la surcharge. Ses ruines demeurent silencieuses et inactives à jamais.'
                          : 'On the final exchange, the Shrine’s geometric core fractured under full resonance. Its obsidian ruins remain permanently silent.'}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 xs:grid-cols-3 gap-1.5 sm:gap-2 pt-1 font-mono text-[10.5px] sm:text-[11px] font-extrabold text-[#3F3F46] tabular-nums">
                    <div className="bg-[#FFFFFF] border-2 border-[#52525B] px-2 py-1 sm:px-2.5 sm:py-1.5 text-center">
                      Normal {totalOwnedByTier.normal}/{MERIT_MAX_CAPS.normal}
                    </div>
                    <div className="bg-[#FFFFFF] border-2 border-[#52525B] px-2 py-1 sm:px-2.5 sm:py-1.5 text-center">
                      {lang === 'fr' ? 'Puissant' : 'Powerful'} {totalOwnedByTier.powerful}/
                      {MERIT_MAX_CAPS.powerful}
                    </div>
                    <div className="bg-[#FFFFFF] border-2 border-[#52525B] px-2 py-1 sm:px-2.5 sm:py-1.5 text-center">
                      {lang === 'fr' ? 'Ultime' : 'Ultimate'} {totalOwnedByTier.ultimate}/
                      {MERIT_MAX_CAPS.ultimate}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[#52525B] leading-snug">
                    {lang === 'fr'
                      ? 'Choisissez la quantité souhaitée. Le Sanctuaire matérialise les orbes au sol — pilotez votre Tesseract pour les ramasser !'
                      : 'Choose how many Merits to craft. The Shrine drops the orbs onto the floor — pilot your Tesseract to collect them!'}
                  </p>

                  {([
                    {
                      tier: 'normal' as MeritTier,
                      dataTier: 'common',
                      title: `Normal · ×${MERIT_TIER_WEIGHT.normal}`,
                      unitCostLabel: `${MERIT_KILLS_COST.toLocaleString(lang === 'en' ? 'en-US' : 'fr-FR')} ${t('miniTesseractsUnit')}`,
                      haveLabel: `${store.killBank.toLocaleString(lang === 'en' ? 'en-US' : 'fr-FR')}`,
                      costPerUnit: MERIT_KILLS_COST,
                      maxCraftable: readyNormals,
                      capped: normalCapped,
                      capLabel: `Max ${MERIT_MAX_CAPS.normal}`,
                      owned: totalOwnedByTier.normal,
                      cap: MERIT_MAX_CAPS.normal,
                      progressPct: killProgressPct,
                      barClass: 'bg-[#10B981]',
                      accentText: 'text-[#047857]',
                      btnActive: 'bg-[#2DD4BF] hover:bg-[#10B981] text-[#0E0E10]',
                      usePolyIcon: true,
                      style: undefined,
                    },
                    {
                      tier: 'powerful' as MeritTier,
                      dataTier: 'rare',
                      title: `${lang === 'fr' ? 'Puissant' : 'Powerful'} · ×${MERIT_TIER_WEIGHT.powerful}`,
                      unitCostLabel: `${MERIT_POWERFUL_COST} ${lang === 'fr' ? 'Normaux' : 'Normal'}`,
                      haveLabel: `${store.reserve.normal} / ${MERIT_POWERFUL_COST}`,
                      costPerUnit: MERIT_POWERFUL_COST,
                      maxCraftable: readyPowerfuls,
                      capped: powerfulCapped,
                      capLabel: `Max ${MERIT_MAX_CAPS.powerful}`,
                      owned: totalOwnedByTier.powerful,
                      cap: MERIT_MAX_CAPS.powerful,
                      progressPct: normalProgressPct,
                      barClass: 'bg-[#0EA5E9]',
                      accentText: 'text-[#0284C7]',
                      btnActive: 'bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0E0E10]',
                      usePolyIcon: false,
                      style: {
                        '--panel-base': '#EFF8FF',
                        '--panel-tint-a': 'rgba(14, 165, 233, 0.24)',
                        '--panel-tint-b': 'rgba(99, 102, 241, 0.16)',
                      } as React.CSSProperties,
                    },
                    {
                      tier: 'ultimate' as MeritTier,
                      dataTier: 'ultimate',
                      title: `${lang === 'fr' ? 'Ultime' : 'Ultimate'} · ×${MERIT_TIER_WEIGHT.ultimate}`,
                      unitCostLabel: `${MERIT_ULTIMATE_COST} ${lang === 'fr' ? 'Puissants' : 'Powerful'}`,
                      haveLabel: `${store.reserve.powerful} / ${MERIT_ULTIMATE_COST}`,
                      costPerUnit: MERIT_ULTIMATE_COST,
                      maxCraftable: readyUltimates,
                      capped: ultimateCapped,
                      capLabel: `Max ${MERIT_MAX_CAPS.ultimate}`,
                      owned: totalOwnedByTier.ultimate,
                      cap: MERIT_MAX_CAPS.ultimate,
                      progressPct: powerfulProgressPct,
                      barClass: 'bg-gradient-to-r from-[#A855F7] to-[#D946EF]',
                      accentText: 'text-[#9333EA]',
                      btnActive: 'bg-[#D946EF] hover:bg-[#A855F7] text-[#FFFFFF]',
                      usePolyIcon: false,
                      style: undefined,
                    },
                  ] as const).map((row) => {
                    const effectiveMax = Math.max(1, row.maxCraftable);
                    const qty = Math.max(1, Math.min(effectiveMax, forgeQty[row.tier] ?? 1));
                    const canCraft = row.maxCraftable > 0;
                    const totalCost = qty * row.costPerUnit;
                    return (
                      <div
                        key={row.tier}
                        data-tier={row.dataTier}
                        style={row.style}
                        className="metallic-rarity-panel border-[2.5px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] p-3.5 sm:p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <MeritOrbVisual tier={row.tier} size={24} />
                            <div>
                              <div className="text-sm font-extrabold text-[#0E0E10] leading-tight">
                                {row.title}{' '}
                                <span className="text-[11px] font-mono text-[#52525B]">
                                  ({row.owned}/{row.cap})
                                </span>
                              </div>
                              <div className="text-[11px] font-mono text-[#4C4E54]">
                                {row.unitCostLabel} → ×1
                              </div>
                            </div>
                          </div>
                          <span
                            className={`text-xs font-mono font-extrabold tabular-nums shrink-0 inline-flex items-center gap-1 ${row.accentText}`}
                          >
                            {row.usePolyIcon && <PolygonResourceIcon size={11} animate={false} />}
                            {row.haveLabel}
                          </span>
                        </div>

                        <div className="h-3 bg-[#FFFFFF] border-2 border-[#0E0E10] overflow-hidden p-0.5">
                          <div
                            className={`h-full transition-all duration-300 ${row.barClass}`}
                            style={{ width: `${row.progressPct}%` }}
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          {/* Quantity stepper (- / qty / + / Max) */}
                          <div className="flex items-center border-2 border-[#0E0E10] bg-[#FFFFFF] divide-x-2 divide-[#0E0E10] font-mono text-xs font-extrabold">
                            <button
                              type="button"
                              disabled={!canCraft || qty <= 1}
                              onClick={() =>
                                setForgeQty((q) => ({ ...q, [row.tier]: Math.max(1, qty - 1) }))
                              }
                              className="w-8 h-9 flex items-center justify-center hover:bg-[#ECECE8] disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              −
                            </button>
                            <span className="min-w-[42px] h-9 px-2 flex items-center justify-center tabular-nums">
                              ×{canCraft ? qty : 0}
                            </span>
                            <button
                              type="button"
                              disabled={!canCraft || qty >= row.maxCraftable}
                              onClick={() =>
                                setForgeQty((q) => ({
                                  ...q,
                                  [row.tier]: Math.min(row.maxCraftable, qty + 1),
                                }))
                              }
                              className="w-8 h-9 flex items-center justify-center hover:bg-[#ECECE8] disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              +
                            </button>
                            <button
                              type="button"
                              disabled={!canCraft || qty >= row.maxCraftable}
                              onClick={() =>
                                setForgeQty((q) => ({
                                  ...q,
                                  [row.tier]: Math.max(1, row.maxCraftable),
                                }))
                              }
                              className="h-9 px-2 text-[10px] uppercase hover:bg-[#0E0E10] hover:text-[#FFFFFF] disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              Max
                            </button>
                          </div>

                          <ChromeTiltButton
                            disabled={!canCraft}
                            onClick={(e) => handleForgeBatch(row.tier, qty, e.currentTarget)}
                            className={`min-h-[38px] px-3.5 border-[2.5px] border-[#0E0E10] text-xs font-extrabold whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                              canCraft
                                ? `${row.btnActive} shadow-[0_3px_0_#0E0E10]`
                                : 'bg-[#E4E4E7] text-[#71717A] cursor-not-allowed'
                            }`}
                          >
                            <span>
                              {row.capped
                                ? row.capLabel
                                : lang === 'fr'
                                  ? `Forger ×${canCraft ? qty : 1}`
                                  : `Forge ×${canCraft ? qty : 1}`}
                            </span>
                            {canCraft && (
                              <span className="font-mono text-[10.5px] opacity-85 inline-flex items-center gap-0.5 tabular-nums">
                                ({totalCost.toLocaleString(lang === 'en' ? 'en-US' : 'fr-FR')}
                                {row.usePolyIcon && <PolygonResourceIcon size={10} animate={false} />}
                                )
                              </span>
                            )}
                          </ChromeTiltButton>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Flying 2D Orbs arcing from floor pickup into bottom Reserve Pad */}
      <div className="fixed inset-0 z-50 pointer-events-none overflow-hidden">
        {flyingOrbs.map((orb) => {
          const midX = (orb.startX + orb.endX) * 0.5;
          const arcPeakY = Math.min(orb.startY, orb.endY) - 68;
          return (
            <motion.div
              key={orb.id}
              initial={{ x: orb.startX - 12, y: orb.startY - 12, scale: 1.18, opacity: 1 }}
              animate={{
                x: [orb.startX - 12, midX - 12, orb.endX - 12],
                y: [orb.startY - 12, arcPeakY - 12, orb.endY - 12],
                scale: [1.18, 1.32, 0.85],
                opacity: [1, 1, 0.92],
              }}
              transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
              onAnimationComplete={() => {
                pendingVisualReserveRef.current[orb.tier] = Math.max(
                  0,
                  pendingVisualReserveRef.current[orb.tier] - orb.value
                );
                setPendingVisualReserve({ ...pendingVisualReserveRef.current });
                setPadPulseKey((prev) => ({ ...prev, [orb.tier]: prev[orb.tier] + 1 }));
                setFlyingOrbs((prev) => prev.filter((item) => item.id !== orb.id));
              }}
              className="fixed left-0 top-0"
            >
              <MeritOrbVisual tier={orb.tier} size={24} />
            </motion.div>
          );
        })}
      </div>

      {/* Floating Dragged Merit Orb */}
      {drag && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: drag.curX, top: drag.curY }}
        >
          <MeritOrbVisual tier={drag.tier} size={28} />
        </div>
      )}
    </motion.div>
  );
}
