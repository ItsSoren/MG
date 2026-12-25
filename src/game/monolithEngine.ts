import {renderRemoteCast} from './coopVisuals';
import { EnemyCorrections, dodgeDuration, type FireSample } from './coopProtocol';
import { FocusSystem, focusCooldown } from './focus';
import { SolarBeamSystem } from './solarBeam';
import { KaleideodSystem } from './kaleideod';
import { Barrier3DSystem, type BarrierMirrorPulseEvent, type BarrierWallShatterEvent } from './barrier3d';
import {
  type ArenaConstrainResult,
  type ColossalSteeringResult,
  type ColumnObstacle,
  type ColumnRaycastResult,
  constrainToArena,
  computeColossalSteeringTarget,
  getColumnsAround,
  isOnColossalTerrain,
  pickColossalSpawnPoint,
  raycastArenaObstacles,
  resolveCircleArenaObstacles,
} from './arenaTopology';
import {
  ARENA_BOSSES,
  BOSS_ARENA_MAP,
  BOSS_DISPLAY_NAMES,
  ENEMY_MODIFIER_META,
  localizeEnemyCatalogEntry,
  localizeEnemyModifierMeta,
  PASSIVE_DEFS,
  PASSIVE_ORDER,
  ULTIMATE_VARIANTS_MAP,
  WEAPON_DEFS,
  WEAPON_ORDER,
  WEAPON_VARIANTS_MAP,
  createRng,
  evaluateSynergies,
  getAbilityStatsLine,
  getNormalizedWeaponRank,
  AEGIS_START_DISTANCE,
  AEGIS_SWEEP_DISTANCE,
  getAegisCooldown,
  getAegisLengthScale,
  getGuillotineCooldown,
  getPrismCooldown, getVortexCooldown, mineCount, mineCooldown,
  GUILLOTINE_ATTACK_SPEED,
  getPlayerDamageMultiplier,
  PRISM_HOVER_HEIGHT,
  PRISM_SPAWN_HEIGHT,
  getPlayerFormDescription,
  getUpgradeTags,
  getWeaponPowerRating,
  hashDimensionWord,
  isBossKind,
  computeMissionTierThreat,
} from './catalog';
import { getEnergyColorDef, getSpawnArenaDef } from './progression';
import { gameAudio } from './sound';
import { SpatialHashGrid } from './spatialGrid';
import {
  CoopTurboWarpSession,
  type CoopHostSignal,
  type CoopRemoteFireEvent,
} from './turbowarpCloud';
import { getWeaponMasteryBonus } from './weaponTree';
import {
  aggregateRunModifiers,
  computeBossShardDrop,
  type AggregatedRunModifiers,
  type RunModifierId,
  type V4CoreStatModifiers,
} from './v4Meta';
import type {
  AbilityRarity,
  ActiveBeam,
  ActiveBossHudInfo,
  ActiveProjectile,
  ActiveWhipSlash,
  ActiveZone,
  AtmosphericEventKind,
  AtmosphericEventSnapshot,
  BossKind,
  ChimeraAbilityId,
  ChimeraCrownKind,
  ChimeraSpec,
  CoopAllyHudEntry,
  CoopHostBossState,
  CoopPlayerStatus,
  CritBolt,
  CritPopup,
  Enemy,
  EnemyKind,
  EnemyModifierId,
  FamiliarVisualState,
  FractureShard,
  HudSnapshot,
  MapStyleId,
  MinkowskiReflectionState,
  OrbitVisualState,
  PassiveId,
  PendingEvolution,
  PendulumVisualState,
  PlayerFormTier,
  PlayerStatsSnapshot,
  RelicBonusType,
  RemotePlayerState,
  RunConfig,
  RunMissionTelemetry,
  ShardShape,
  ShockRing,
  SpawnArenaId,
  StandardEnemyKind,
  SynergyInfo,
  TemporalPowerId,
  TetherLinkVisual,
  UltimateVariantId,
  UpgradeChoice,
  WeaponId,
  WeaponVariantId,
  XpCrystal,
} from './types';

export const MAX_RUN_LEVEL = 45;
const BOSS_INTERVAL_SEC = 90;
const OVERFLOW_START_SEC = 660; // 11:00 — Severe Pac-Man 256 / Dimensional Overflow regime (only top 5% builds push past 11m)
const MAX_ACTIVE_ENEMIES = 260;
const MAX_WEAPONS = 4;
const MAX_PASSIVES = 4;
// Dedicated independent quotas so ground liquid accumulation NEVER starves combat particles or floor relics
const MAX_GROUND_LIQUID = 960;
const LIQUID_MERGE_CELL_SIZE = 4.5;
const LIQUID_MAX_VISUAL_SCALE = 4.4;
const LIQUID_KEEP_DIST = 150;
const RELIC_KEEP_DIST = 190;
const MAX_PARTICLE_SHARDS = 320;

const STANDARD_CHIMERA_CHASSIS: StandardEnemyKind[] = [
  'tetra_dart',
  'octa_drone',
  'cube_heavy',
  'cube_scout',
  'cube_artillery',
  'prism_turret',
  'tetra_archer',
  'orb_caster',
  'spike_star',
  'dodeca_guard',
  'obelisk_colossus',
  'torus_disc',
  'torus_weaver',
  'torus_sentinel',
  'octa_prism',
  'pylon_spark',
  'pylon_warden',
  'chrono_sentinel',
];

const CHIMERA_MINERAL_TINTS = [
  0x2c3645, // deep slate
  0x523632, // burnt umber
  0x324740, // dark verdigris
  0x473a54, // basalt plum
  0x614b34, // weathered bronze
  0x262930, // graphite charcoal
  0x414f5c, // iron pewter
];

// Intentional Pac-Man 256 / memory-overflow corrupted high-contrast hues (12m+)
export const MAX_SIMULTANEOUS_BOSSES = 2;

const OVERFLOW_ANOMALY_TINTS = [
  0x00e5ff, // kill-screen cyan
  0xff0099, // binary magenta
  0xd9f99d, // phosphor lime
  0xfacc15, // arcade yellow
  0xf8fafc, // null white
  0xff2442, // stack overflow crimson
];

const SPECIAL_WAVES: Array<{
  arenaId: SpawnArenaId;
  label: string;
  tintHex: number;
  speedMult: number;
  hpMult: number;
  forcedModifier?: EnemyModifierId;
  kinds: EnemyKind[];
}> = [
  {
    arenaId: 'base',
    label: 'Phalange Cubique · Bastion',
    tintHex: 0x38bdf8,
    speedMult: 1.05,
    hpMult: 1.15,
    kinds: ['cube_scout', 'cube_heavy', 'cube_artillery'],
  },
  {
    arenaId: 'fog_desert',
    label: 'Nuée Tétraédrique · Flèches',
    tintHex: 0xf59e0b,
    speedMult: 1.18,
    hpMult: 0.94,
    kinds: ['tetra_dart', 'spike_star', 'tetra_archer'],
  },
  {
    arenaId: 'abyss',
    label: 'Anneaux du Gouffre · Gyro',
    tintHex: 0xa855f7,
    speedMult: 1.06,
    hpMult: 1.08,
    kinds: ['torus_disc', 'torus_weaver', 'torus_sentinel'],
  },
  {
    arenaId: 'colossal_island',
    label: 'Assaut Octaédrique · Prismes',
    tintHex: 0xf43f5e,
    speedMult: 1.08,
    hpMult: 1.08,
    kinds: ['octa_drone', 'prism_turret', 'octa_prism'],
  },
  {
    arenaId: 'columns_zone',
    label: 'Légion des Pylônes · Monolithes',
    tintHex: 0x10b981,
    speedMult: 1.0,
    hpMult: 1.24,
    kinds: ['pylon_spark', 'obelisk_colossus', 'chrono_sentinel', 'pylon_warden'],
  },
  {
    arenaId: 'hourglass_sanctum',
    label: 'Gardiens du Temps · Conclave',
    tintHex: 0xd4af37,
    speedMult: 1.06,
    hpMult: 1.12,
    kinds: [
      'chrono_warden',
      'chrono_sniper',
      'chrono_lancer',
      'chrono_phantom',
      'chrono_dialist',
      'chrono_echo',
    ],
  },
];

export class MonolithEngine {
  readonly config: RunConfig;
  readonly arenaSeed: number;
  readonly firstRunGuided: boolean;
  private rng: () => number;
  private worldRng: () => number;
  public nextEnemySyncId = 0;
  private pendingBossDmgTargetSyncId = 0;
  private pendingBossDmgDelta = 0;
  private pendingBossDmgSeq = 0;
  private lastKilledEnemySyncId1 = 0;
  private lastKilledEnemySyncId2 = 0;
  private grid = new SpatialHashGrid(4);
  private nextId = 1;
  hasPlayerMoved = false;
  suppressPlayerInput = false;

  // Player state (XZ plane in meters, Y is vertical)
  playerX = 0;
  playerZ = 0;
  playerVx = 0;
  playerVz = 0;
  playerHeading = -Math.PI * 0.75;
  hp = 315;
  maxHp = 315;
  private survivalSynHpApplied = false;
  private offenseSynHpApplied = false;
  private magnetSynHpApplied = false;
  invulnTimer = 0;
  private hpRegenAcc = 0;

  // Progression
  elapsedSec = 0;
  level = 1;
  xp = 0;
  xpToNext = 49;
  kills = 0;
  bossesDefeated = 0;
  private bossesSpawned = 0;
  private nextBossSec = BOSS_INTERVAL_SEC;
  private lastMiniBossSpawnSec = -999;
  private lastFormTier: PlayerFormTier = 1;

  // Camera & Juice
  frustumHalfH = 14.5;
  private lastViewportAspect = 1.6;
  screenShake = 0;
  distortionPulse = 0;
  hitStopTimer = 0;
  public shardBudgetScale = 1;
  public godMode = false;

  private pickupCombo = 0;
  private pickupComboTimer = 0;
  private alertMessage: string | null = null;
  private alertTimer = 0;
  readonly focus = new FocusSystem();
  readonly solarBeam = new SolarBeamSystem();
  readonly kaleideod = new KaleideodSystem();
  readonly barrier3d = new Barrier3DSystem();
  shiftSeconds = 0;
  public coopHostMapStyleId: MapStyleId | null = null;
  markedId = -1;
  private revived = false;
  private warpSeconds = 0;
  private movingFast = false;
  private starLock = 0;
  private readonly focusHit = (e: Enemy, damage: number) => {
    const prev = this.activeDamageWeapon;
    this.activeDamageWeapon = 'hyperfold';
    this.damageEnemy(e, damage, false);
    this.activeDamageWeapon = prev;
  };
  private readonly focusFlash = (x:number,z:number,radius:number) => {
    if (this.rings.length < 96) this.rings.push({id:this.nextId++, x,z,radius:0.1,
      maxRadius:radius, life:0.24,maxLife:0.24,tone:'player',showSphere:true});
  };
  private readonly solarHit = (e: Enemy, damage: number) => {
    const prev = this.activeDamageWeapon;
    this.activeDamageWeapon = 'solar_beam';
    this.damageEnemy(e, damage, false);
    this.activeDamageWeapon = prev;
  };
  private readonly solarFlash = (x:number,z:number,radius:number) => {
    if (this.rings.length < 96) this.rings.push({id:this.nextId++, x,z,radius:0.1,
      maxRadius:radius, life:0.24,maxLife:0.24,tone:'player',showSphere:true});
  };
  private readonly solarShake = (intensity: number) => {
    this.screenShake = Math.max(this.screenShake, intensity * 0.95);
  };
  private readonly kaleideodHit = (e: Enemy, damage: number) => {
    const prev = this.activeDamageWeapon;
    this.activeDamageWeapon = 'kaleideod';
    this.damageEnemy(e, damage, false);
    this.activeDamageWeapon = prev;
    if (this.shards.length < 180) {
      this.spawnShards(e.x, Math.max(0.45, (e.radius || 0.6) * 0.75), e.z, 'glitch_light', 3, 0.44);
    }
  };
  private readonly kaleideodFlash = (x: number, z: number, _radius: number) => {
    if (this.shards.length < 190) {
      this.spawnShards(x, 0.65, z, 'glitch_light', 6, 0.72);
    }
  };
  private readonly barrierHit = (e: Enemy, damage: number, crit = false) => {
    const prev = this.activeDamageWeapon;
    this.activeDamageWeapon = 'barrier_3d';
    this.damageEnemy(e, damage, crit);
    this.activeDamageWeapon = prev;
  };
  private readonly barrierPulse = (evt: { x: number; z: number; radius: number }) => {
    if (this.rings.length < 96) {
      this.rings.push({
        id: this.nextId++,
        x: evt.x,
        z: evt.z,
        radius: 0.4,
        maxRadius: evt.radius,
        life: 0.25,
        maxLife: 0.25,
        tone: 'player',
      });
    }
  };
  private readonly barrierShatter = (evt: BarrierWallShatterEvent) => {
    if (this.shards.length < 220) {
      for (let s = 0; s < 3; s++) {
        const u = 0.18 + s * 0.32;
        const sx = evt.x0 + (evt.x1 - evt.x0) * u;
        const sz = evt.z0 + (evt.z1 - evt.z0) * u;
        const sy = 0.45 + (s % 2) * Math.min(1.4, evt.height * 0.42);
        this.spawnShards(sx, sy, sz, 'glitch_light', 4, 1.05);
        this.spawnShards(sx, Math.min(evt.height * 0.8, sy + 0.55), sz, 'gold', 2, 0.85);
      }
    }
    if (this.rings.length < 96) {
      this.rings.push({
        id: this.nextId++,
        x: evt.cx,
        z: evt.cz,
        radius: 0.45,
        maxRadius: Math.max(2.8, evt.length * 0.85),
        life: 0.28,
        maxLife: 0.28,
        tone: 'player',
      });
    }
    this.screenShake = Math.max(this.screenShake, 1.35);
    gameAudio.playBarrierShatter();
  };
  private readonly barrierMirrorPulse = (evt: BarrierMirrorPulseEvent) => {
    if (this.projectiles.length >= 210) return;
    const ang = Math.atan2(evt.target.z - evt.z, evt.target.x - evt.x);
    this.projectiles.push({
      id: this.nextId++,
      kind: 'lance',
      x: evt.x,
      z: evt.z,
      y: 0.9,
      vy: 0,
      vx: Math.cos(ang) * 40,
      vz: Math.sin(ang) * 40,
      radius: 0.44 * Math.min(2.2, evt.areaMult),
      damage: evt.damage,
      pierce: 3,
      bouncesLeft: 1,
      lastBarrierWallId: evt.wallId,
      barrierBounceCooldown: 0.1,
      life: 0.85,
      maxLife: 0.85,
      spin: ang,
      isAwakened: true,
      isMini: true,
      hitIds: this.acquireHitSet(),
    });
  };
  private hostileDt(dt:number) {
    return dt * (this.shiftSeconds > 0 ? 2.0 : this.chronosTimer > 0 ? 0.2 : 1);
  }
  mangaImpactTimer = 0;
  mangaImpactLabel = '';
  frenzyTimer = 0;
  chronosTimer = 0;
  cloneTimer = 0;
  aegisRelicTimer = 0;
  colossusTimer = 0;
  private lang: 'fr' | 'en' = 'fr';
  public setLang(lang: 'fr' | 'en'): void {
    this.lang = lang;
  }
  private loc(fr: string, en: string): string {
    return this.lang === 'fr' ? fr : en;
  }
  private columnsQueryScratch: ColumnObstacle[] = [];
  private enemyLaserHitCooldowns = new Map<number, number>();
  private activeLaserShooterIds = new Set<number>();
  private hpLossWindowEvents: Array<{ t: number; dmg: number }> = [];
  private lastBreathCooldown = 0;
  // Hourglass Sanctum: Chrono-Sniper stasis stacks (sourceEnemyId -> stacks) + 1.0s post-death dissipation + Dilation Bubble flag
  private stasisStacksBySource = new Map<number, number>();
  private dissipatingStasis: Array<{ stacks: number; remaining: number; duration: number }> = [];
  public inChronoDilation = false;
  private chronoMiniSlowTimer = 0;
  public getChronoStasisStacks(): number {
    let total = 0;
    this.stasisStacksBySource.forEach((v) => {
      total += v;
    });
    for (let i = 0; i < this.dissipatingStasis.length; i++) {
      const d = this.dissipatingStasis[i];
      if (d.remaining > 0 && d.duration > 0) {
        total += d.stacks * (d.remaining / d.duration);
      }
    }
    return total;
  }
  private getArenaProjectileTintHex(): number {
    switch (this.config.arenaId) {
      case 'base':
        return 0x38bdf8;
      case 'fog_desert':
        return 0xf59e0b;
      case 'abyss':
        return 0xc084fc;
      case 'colossal_island':
        return 0x34d399;
      case 'columns_zone':
        return 0xfb7185;
      case 'hourglass_sanctum':
        return 0xd4af37;
      default:
        return 0x38bdf8;
    }
  }
  cloneX = 0;
  cloneZ = 0;
  cloneHeading = -Math.PI * 0.75;
  private cloneVx = 0;
  private cloneVz = 0;
  private cloneWayX = 0;
  private cloneWayZ = 0;
  private cloneWayTimer = 0;
  private cloneWeaponCooldowns: Partial<Record<WeaponId, number>> = {};
  private cloneOrbitHitCooldowns = new Map<number, number>();
  private whipTempestToggle = false;
  private vampKillCounter = 0;
  shieldCooldown = 0;
  shieldHitTimer = 0;
  shieldReloadFlashTimer = 0;
  private echoQueue: Array<{ weaponId: WeaponId; delay: number }> = [];
  private cubeFollowupQueue: Array<{
    delay: number;
    count: number;
    span: number;
    speed: number;
    dmg: number;
    radius: number;
    isAwakened: boolean;
    variant: UltimateVariantId | undefined;
  }> = [];
  private laserSweepAngle = 0;
  private orbitPulsePhase = 0;
  private orbitPulseWasIn = false;

  // Adaptive Director
  private recentKillAcc = 0;
  directorIntensity = 1.0;
  private powerCheckTimer = 30.0;
  private adaptivePowerHpMult = 1.0;
  private adaptivePowerEliteBonus = 0.0;
  private interceptWaveTimer = 48.0;
  activeWaveLabel: string | null = null;
  private activeWaveTimer = 0;
  private inOverclockPylon = false;

  // Tesseract Death Cinematic (0 HP freeze -> spasm -> white obliteration flash -> Game Over)
  deathPhase: 'none' | 'freeze' | 'spasm' | 'flash' | 'done' = 'none';
  deathTimer = 0;
  deathFlashAlpha = 0;
  private deathDetonated = false;
  private deathSpasmArcTimer = 0;

  // Arc static charge buildup (< 0.25s before chain discharge)
  arcChargeTimer = 0;
  arcChargeMax = 0.22;
  private arcChargePending = false;

  // Cursor / Directional Aim
  private cursorWorldAngle: number | null = null;
  private cursorWorldX = 0;
  private cursorWorldZ = 0;
  private hasCursorWorld = false;
  private hasActiveMoveInput = false;
  private aegisInputAngle: number | null = null;
  private manualTargetScratch = { x: 0, z: 0, angle: 0, dist: 0 };

  // Arsenal, Variants & Ultimates
  weaponRanks: Partial<Record<WeaponId, number>> = {};
  weaponVariants: Partial<Record<WeaponId, WeaponVariantId>> = {};
  weaponUltimates: Partial<Record<WeaponId, UltimateVariantId>> = {};
  passiveRanks: Partial<Record<PassiveId, number>> = {};
  pendingUltimateWeapon: WeaponId | null = null;
  pendingEvolution: PendingEvolution | null = null;
  private weaponCooldowns: Partial<Record<WeaponId, number>> = {};
  private orbitAngle = 0;
  private orbitHaloHitCount = 0;
  private orbitHitCooldowns = new Map<number, number>();
  private orbitVisuals: OrbitVisualState[] = [];
  private familiarAngle = 0;
  private familiarVisuals: FamiliarVisualState[] = [];

  // Foucault Pendulum continuous state (fixed-world-anchor swings + smooth between-swing glides)
  private pendulumPrecession = 0;
  private pendulumPhase = 0;
  private pendulumSubAngle = 0;
  private pendulumQuakeTick = 0;
  private pendulumHitCooldowns = new Map<number, number>();
  private pendulumPrevSin: [number, number, number] = [0, 0, 0];
  private pendulumInit: [boolean, boolean, boolean] = [false, false, false];
  private pendulumMode: [0 | 1, 0 | 1, 0 | 1] = [0, 0, 0]; // 0 = SWING (locked anchor), 1 = GLIDE (reposition)
  private pendulumSwingU: [number, number, number] = [0.0, 0.34, 0.67];
  private pendulumGlideT: [number, number, number] = [0, 0, 0];
  private pendulumPivotX: [number, number, number] = [0, 0, 0];
  private pendulumPivotZ: [number, number, number] = [0, 0, 0];
  private pendulumStartPivotX: [number, number, number] = [0, 0, 0];
  private pendulumStartPivotZ: [number, number, number] = [0, 0, 0];
  private pendulumTargetPivotX: [number, number, number] = [0, 0, 0];
  private pendulumTargetPivotZ: [number, number, number] = [0, 0, 0];
  private pendulumSliceAngles: [number, number, number] = [2.2, 4.3, 0.15];
  private pendulumStartSliceAngles: [number, number, number] = [2.2, 4.3, 0.15];
  private pendulumTargetSliceAngles: [number, number, number] = [2.2, 4.3, 0.15];
  private pendulumOrbitAngles: [number, number, number] = [0.65, 2.75, 4.85];
  private pendulumVisuals: PendulumVisualState[] = [];

  // Fractal Diapason Major Chord state
  private diapasonChordGroupSeq = 1;
  private diapasonChordTick = 0;
  private chordTriadScratch: Enemy[] = [];
  private resonanceScratchBuf: Enemy[] = [];
  private pendingZonesScratch: ActiveZone[] = [];

  // Minkowski Mirror autonomous taunting doubles (up to 10 active regardless of level)
  private pathHistX = new Float32Array(180);
  private pathHistZ = new Float32Array(180);
  private pathHistH = new Float32Array(180);
  private pathHistHead = 0;
  private pathHistCount = 0;
  private pathHistAcc = 0;
  private minkowskiClones: Array<{
    id: number;
    x: number;
    z: number;
    vx: number;
    vz: number;
    heading: number;
    hp: number;
    maxHp: number;
    primaryCd: number;
    tauntCd: number;
    armedCd: number;
    contactHitCd: number;
    pulseFlash: number;
    tauntPulse: number;
    rollPhase: number;
    convergeStartX: number;
    convergeStartZ: number;
    convergeTargetX: number;
    convergeTargetZ: number;
  }> = [];
  private minkowskiSpawnTimer = 0.45;
  private minkowskiImplosionTimer = 3.2;
  private minkowskiHitCooldowns = new Map<number, number>();
  private minkowskiBoltIds = new Set<number>();
  private navSteerCache = new Map<
    number,
    { timer: number; tx: number; tz: number; side: number; detouring: boolean; wasStuck: boolean }
  >();
  private minkowskiConvergeTimer = 3.6;
  private minkowskiConvergeActive = 0;
  private minkowskiVisuals: MinkowskiReflectionState[] = [];

  // Active Entities
  enemies: Enemy[] = [];
  projectiles: ActiveProjectile[] = [];
  zones: ActiveZone[] = [];
  beams: ActiveBeam[] = [];
  whipSlashes: ActiveWhipSlash[] = [];
  rings: ShockRing[] = [];
  crystals: XpCrystal[] = [];
  shards: FractureShard[] = [];
  critPopups: CritPopup[] = [];
  critBolts: CritBolt[] = [];
  private overflowAlertShown = false;
  encounteredEnemies = new Set<EnemyKind>(['tetra_dart']);

  // Spawners (accelerated Prime 5-10m & Endgame 10-15m pacing)
  private spawnAccumulator = 0;
  private hordeWaveTimer = 26;
  private traversalSquadTimer = 36;
  private salvoKind: EnemyKind = 'tetra_dart';
  private salvoSwitchTimer = 18;
  private waveSegmentIndex = -1;
  private activeSegmentKinds: EnemyKind[] = ['tetra_dart'];

  // Input
  private keys = new Set<string>();
  pointerActive = false;
  pointerMode: 'joystick' | 'cursor' = 'joystick';
  pointerOriginX = 0;
  pointerOriginY = 0;
  pointerCurX = 0;
  pointerCurY = 0;
  private cursorOffsetX = 0;
  private cursorOffsetY = 0;

  // Scratch buffers & zero-allocation object pools
  private queryBuf: Enemy[] = [];
  private splashBuf: Enemy[] = [];
  private chainExclude = new Set<number>();
  private arcFirstExclude = new Set<number>();
  private enemyById = new Map<number, Enemy>();
  private activeForcefields: Enemy[] = [];
  private arenaConstrainScratch: ArenaConstrainResult = {
    x: 0,
    z: 0,
    hit: false,
    nx: 0,
    nz: 0,
  };
  private colossalSteerScratch: ColossalSteeringResult = {
    tx: 0,
    tz: 0,
    chosenSide: 0,
    detouring: false,
  };
  private columnRayScratch: ColumnRaycastResult = {
    hit: false,
    t: 1,
    dist: 0,
    x: 0,
    z: 0,
    nx: 0,
    nz: 0,
  };
  private hitSetPool: Set<number>[] = [];
  private cooldownMapPool: Map<number, number>[] = [];
  private laserLockedScratch: Enemy[] = [];
  private laserPickedIds = new Set<number>();
  private whipAnglesScratch: number[] = [];
  private cloneEmitterScratch: Array<{
    x: number;
    y: number;
    z: number;
    angle: number;
    scale: number;
  }> = [];
  private orbitPtsScratch: Array<{ x: number; y: number; z: number }> = [];
  private crystalBuckets = new Map<number, XpCrystal[]>();
  private crystalBucketPool: XpCrystal[][] = [];
  private crystalBurstsScratch: XpCrystal[] = [];
  private crystalMergeActiveScratch: XpCrystal[] = [];

  // Cached stats & HUD snapshot fragments (invalidated only on upgrade/discovery)
  private arsenalDirty = true;
  private encounteredDirty = true;
  private cachedSynergies: SynergyInfo[] = [];
  private cachedHasOffenseSyn = false;
  private cachedHasOverclockSyn = false;
  private cachedHasKineticsSyn = false;
  private cachedHasAmplitudeSyn = false;
  private cachedHasPrecisionSyn = false;
  private cachedHasSurvivalSyn = false;
  private cachedHasArmorSyn = false;
  private cachedHasRegenSyn = false;
  private cachedHasMagnetSyn = false;
  private lastTrailX = 0;
  private lastTrailZ = 0;
  private lastTrailLeftX = 0;
  private lastTrailLeftZ = 0;
  private lastTrailRightX = 0;
  private lastTrailRightZ = 0;
  private lastTrailDirX = 1;
  private lastTrailDirZ = 0;
  private hasTrailAnchor = false;
  private hasTrailLeftAnchor = false;
  private hasTrailRightAnchor = false;
  private trailSeqCounter = 0;
  private trailSnapCooldown = 0;
  private trailPrevShift = false;
  private trailMirrorLastCrossX = 0;
  private trailMirrorLastCrossZ = 0;
  private hasTrailMirrorCross = false;
  private trailMirrorPeakL: { x: number; z: number } | null = null;
  private trailMirrorPeakR: { x: number; z: number } | null = null;
  private trailSnapHitMap = new Map<number, number>();
  private pendingQuakeAftershocks: Array<{
    x: number;
    z: number;
    radius: number;
    damage: number;
    timer: number;
    isEcho: boolean;
    variant?: UltimateVariantId;
  }> = [];
  private pendingFamiliarShots: Array<{
    timer: number;
    droneIdx: number;
    speed: number;
    boltsPerFam: number;
    radius: number;
    damage: number;
    pierce: number;
    isAwakened: boolean;
    variant?: UltimateVariantId;
    explodeOnHit: boolean;
    isEcho: boolean;
    visualScale: number;
    range: number;
    targetId?: number;
    fallbackAngle: number;
  }> = [];
  private cachedFrameCritChance = 0;
  private activeMasteryCritChance = 0;
  private activeMasteryCritDamage = 0;
  private cachedFrameAreaMult = 1;
  private cachedFrameReloadMult = 1;
  private cachedFrameDamageMult = 1;
  private cachedWeaponsSnapshot: HudSnapshot['weapons'] = [];
  private cachedPassivesSnapshot: HudSnapshot['passives'] = [];
  private cachedEncounteredArray: EnemyKind[] = ['tetra_dart'];

  // Merit meta-progression & scale
  readonly merit: NonNullable<RunConfig['meritBonuses']>;
  playerScale = 1;
  private baseVariantFallbackWeapons = new Set<WeaponId>();

  // Adaptive Endgame Director & Cross-Arena Boss State
  private lastSpawnedBossKind: BossKind | null = null;
  private adaptiveGambitTimer = 16.0;
  private lastAdaptiveGambit:
    | 'encirclement_pincer'
    | 'mega_swarm'
    | 'multi_boss'
    | 'chimera_pack'
    | null = null;
  private adaptiveGambitCount = 0;
  private chimeraSoloTimer = 14.0;
  private cachedActiveBosses: ActiveBossHudInfo[] = [];

  private openingWaveSpawned = false;

  // Discrete 30-second Atmospheric Events (Fog, Eclipse, Prismatic Storm)
  atmosphericEventKind: AtmosphericEventKind | null = null;
  atmosphericEventRemaining = 0;
  atmosphericEventDuration = 30;
  atmosphericEventBlend = 0;
  atmosphericStormFlash = 0;
  private nextAtmosphericEventSec = 82;
  private lastAtmosphericEventKind: AtmosphericEventKind | null = null;
  private atmosphericStormBoltTimer = 1.6;

  // Co-op Multiplayer State (TurboWarp Live Relay + MST Resonance Chain + Ghost Respawn)
  private coopSession: CoopTurboWarpSession | null = null;
  private coopRemotesScratch: RemotePlayerState[] = [];
  private coopTetherLinksScratch: TetherLinkVisual[] = [];
  private coopAlliesHudScratch: CoopAllyHudEntry[] = [];
  private coopTetherNodesScratch: Array<{ slot: number; x: number; z: number; colorHex: number }> = [];
  private coopInTreeScratch: boolean[] = [];
  private coopMinDistScratch: number[] = [];
  private coopParentScratch: number[] = [];
  coopTetherStrength = 0;
  coopLinkedCount = 0;
  coopStatus: CoopPlayerStatus = 'alive';
  coopGhostTimer = 0;
  coopReviveBoosted = false;
  coopLevelUpShield = false;
  private coopTetherDmgTick = 0;
  private coopOverflowDmgMult = 1;
  private coopOverflowReloadMult = 1;
  private readonly enemyCorrections = new EnemyCorrections();
  private readonly peerBuffer: RemotePlayerState[] = [];
  private readonly recentShots: FireSample[] = [];
  private networkSpeed=1;
  private coopSendAcc = 0;
  private coopHostSyncAcc = 0;
  private coopLastHostSignalMs = 0;
  private recentDeadBossStates: Array<{ state: CoopHostBossState; sendsLeft: number }> = [];
  private coopLastSentFireSeq = 0;
  private coopLastSentKillSeq = 0;
  private coopLastSentShiftActive = false;
  private coopGraceSec = 0;
  private coopLastWeaponId: WeaponId = 'lance';
  private coopLastWeaponRank = 1;
  private coopLastWeaponTier: 0 | 1 | 2 = 0;
  private coopFireSeq = 0;
  private coopFireAngle = 0;
  private coopFireTargetDist = 10;
  private coopSecondWeaponId: WeaponId = 'lance';
  private coopSecondWeaponRank = 0;
  private coopSecondFireSeq = 0;
  private coopSecondFireAngle = 0;
  private coopKillSeq = 0;
  private coopKillX = 0;
  private coopKillZ = 0;
  private coopKillTier: 1 | 2 | 3 = 1;

  // Lightweight zero-GC Mission Telemetry
  private readonly missionKillsByKind: Partial<Record<EnemyKind, number>> = {};
  private readonly missionBossKillsByKind: Partial<Record<BossKind, number>> = {};
  private readonly missionKillBuckets = new Int32Array(60);
  private missionLastBucketSec = -1;
  private missionRollingSum = 0;
  private missionPeakKills60s = 0;
  private missionFastestBossKillSec = Infinity;
  private missionStructuresPlaced = 0;
  private missionWeaponUpgradesPicked = 0;
  private readonly missionDamageByWeapon: Partial<Record<WeaponId, number>> = {};
  private readonly missionWeaponTimeSec: Partial<Record<WeaponId, number>> = {};
  private readonly missionWeaponMechanics: Partial<Record<WeaponId, number>> = {};
  private activeDamageWeapon: WeaponId | null = null;
  private lastOrbitRevCount = 0;
  private siphonHealBudget = 100;

  // V4 Meta runtime state (Machine à Calibrage, Noyaux 4D, Déclinaisons d'Arène, Éclats)
  private readonly runModifierIds: RunModifierId[];
  private readonly runModifierAgg: AggregatedRunModifiers;
  private readonly equippedCoreStats: V4CoreStatModifiers | null;
  private readonly arenaVariantStats: Partial<V4CoreStatModifiers> | null;
  private prismShardsDropped = 0;

  constructor(config: RunConfig) {
    this.config = config;
    this.firstRunGuided = Boolean(config.firstRunGuided);
    this.runModifierAgg = aggregateRunModifiers(config.runModifiers);
    this.runModifierIds = [...this.runModifierAgg.ids];
    this.equippedCoreStats = config.equippedCoreStats ?? null;
    this.arenaVariantStats = config.arenaVariantStats ?? null;
    this.arenaSeed = hashDimensionWord(config.dimensionWord);
    this.merit = config.meritBonuses ?? {
      hpMult: 1,
      damageMult: 1,
      reloadBonus: 0,
      speedMult: 1,
      areaMult: 1,
      playerScale: 1,
      regenPerSec: 0,
      magnetMult: 1,
      enemySpawnMult: 1,
      xpMult: 1,
      eliteChanceBonus: 0,
      extraRerolls: 0,
      enemyHpMult: 1,
      enemySpeedMult: 1,
    };
    this.playerScale = this.merit.playerScale;
    const killTierHpMult = 1 + (config.killTierBonuses?.maxHpMultBonus ?? 0);
    const rawV4HpPct =
      (this.equippedCoreStats?.maxHpPct ?? 0) + (this.arenaVariantStats?.maxHpPct ?? 0);
    const v4HpPct = Math.max(-0.45, Math.min(0.1, Number.isFinite(rawV4HpPct) ? rawV4HpPct : 0));
    this.maxHp = Math.max(75, Math.round(315 * this.merit.hpMult * killTierHpMult * (1 + v4HpPct)));
    this.hp = this.maxHp;

    this.rng = createRng(
      config.coop ? `${config.dimensionWord}-${config.coop.seed}` : `${config.dimensionWord}-MONOLITH`
    );
    const worldSeedVal = config.coop ? config.coop.seed : this.arenaSeed;
    this.worldRng = !config.coop ? this.rng : createRng(`WORLD-${worldSeedVal}-${config.arenaId}`);
    this.nextEnemySyncId = (Math.abs(worldSeedVal) % 100_000) * 10;
    this.nextAtmosphericEventSec = 72 + this.worldRng() * 22;
    this.weaponRanks[config.startingWeapon] = 1;
    this.weaponCooldowns[config.startingWeapon] = this.firstRunGuided ? 0.9 : 0.45;
    this.coopLastWeaponId = config.startingWeapon;

    if (config.coop) {
      const coop = config.coop;
      this.coopGraceSec = 5.0;
      if (coop.initialPlayerCount > 1) {
        const ringAng = ((coop.slot - 1) / Math.max(2, coop.initialPlayerCount)) * Math.PI * 2;
        const rawX = Math.cos(ringAng) * 2.8;
        const rawZ = Math.sin(ringAng) * 2.8;
        const safe = constrainToArena(
          config.arenaId,
          rawX,
          rawZ,
          0,
          0,
          0.9 * this.playerScale,
          this.arenaSeed,
          this.arenaConstrainScratch
        );
        this.playerX = safe.x;
        this.playerZ = safe.z;
      }

      const session = new CoopTurboWarpSession({
        roomCode: coop.roomCode,
        twChannelId: coop.twChannelId,
        localSlot: coop.slot,
        userTag: coop.pseudo,
      });
      session.setCallbacks({
        onKillDrop: (kx, kz, tier) => {
          let groundLiquidCount = 0;
          for (let ci = 0; ci < this.crystals.length; ci++) {
            const cr = this.crystals[ci];
            if (!cr.relicType && !cr.isBossMegaDrop) groundLiquidCount++;
          }
          if (groundLiquidCount >= MAX_GROUND_LIQUID - 20) return;
          const ang = this.rng() * Math.PI * 2;
          const spd = 2.2 + this.rng() * 2.4;
          const xpVal = tier === 3 ? 2.4 : tier === 2 ? 1.1 : 0.45;
          const vScale = tier === 3 ? 0.84 : tier === 2 ? 0.72 : 0.58;
          this.crystals.push({
            id: this.nextId++,
            x: kx + Math.cos(ang) * 0.45,
            z: kz + Math.sin(ang) * 0.45,
            vx: Math.cos(ang) * spd,
            vz: Math.sin(ang) * spd,
            suckProgress: 0,
            value: xpVal,
            tier,
            magnetized: false,
            visualScale: vScale,
            isCoopShare: true,
            phase: this.rng() * Math.PI * 2,
          });
        },
        onRemoteFire: (evt) => {
          this.spawnRemoteWeaponVisual(evt);
        },
        onHostSignal: (sig) => {
          if (!coop.isHost && sig.seed === coop.seed) {
            if (sig.runState === 'ended' && this.deathPhase === 'none' && this.elapsedSec >= 3.5) {
              this.deathPhase = 'freeze';
              this.deathTimer = 0;
              this.deathFlashAlpha = 0;
              this.deathDetonated = false;
              this.invulnTimer = 99;
              this.screenShake = 5.4;
              this.distortionPulse = 0.78;
              this.clearKeys();
              this.endPointer();
              this.showAlert(
                this.loc('Escouade éliminée · Fin de partie', 'Squad Eliminated · Game Over'),
                2.8
              );
              gameAudio.playDeathFreeze();
            } else if (sig.runState === 'in_game') {
              if (sig.elapsedSec > this.elapsedSec + 6) {
                this.elapsedSec = sig.elapsedSec;
              }
              this.reconcileHostSignalAsGuest(sig);
            }
          }
        },
        onRemoteKillSync: (k1, k2) => {
          this.applyRemoteEnemyKills(k1, k2);
        },
        onRemoteBossDamage: (syncId, delta, remoteSlot) => {
          if (coop.isHost) {
            this.applyRemoteBossDamageAsHost(syncId, delta, remoteSlot);
          }
        },
      });

      session.connect();
      this.coopSession = session;
      session.sendLocalState({
        slot: coop.slot,
        pseudo: coop.pseudo,
        x: this.playerX,
        z: this.playerZ,
        vx: 0,
        vz: 0,
        heading: this.playerHeading,
        level: this.level,
        hpPct: 100,
        status: 'alive',
        ghostRemainSec: 0,
        tesseractColorId: config.tesseractColorId,
        energyColorId: config.energyColorId,
        tesseractMaterialId: config.tesseractMaterialId,
        enchantEnabled: config.enchantEnabled,
        enchantColorId: config.enchantColorId,
        shiftSeconds: this.shiftSeconds,
        events: this.recentShots,
        lastWeaponId: this.coopLastWeaponId,
        fireSeq: 0,
        fireAngle: this.playerHeading,
        killSeq: 0,
        killX: 0,
        killZ: 0,
        killTier: 1,
      });
      if (coop.isHost) {
        session.sendHostSignal({
          runState: 'in_game',
          seed: coop.seed,
          arenaId: config.arenaId,
          mapStyleId: config.mapStyleId ?? 'default',
          elapsedSec: 0,
        });
      }
    }
  }

  private acquireHitSet(seedId?: number): Set<number> {
    const s = this.hitSetPool.pop() ?? new Set<number>();
    if (seedId !== undefined) s.add(seedId);
    return s;
  }

  private releaseHitSet(s?: Set<number>): void {
    if (!s) return;
    s.clear();
    if (this.hitSetPool.length < 320) {
      this.hitSetPool.push(s);
    }
  }

  private acquireCooldownMap(): Map<number, number> {
    return this.cooldownMapPool.pop() ?? new Map<number, number>();
  }

  private releaseCooldownMap(m?: Map<number, number>): void {
    if (!m) return;
    m.clear();
    if (this.cooldownMapPool.length < 64) {
      this.cooldownMapPool.push(m);
    }
  }

  /**
   * Exact world-space distance from the player to the orthographic isometric viewport boundary
   * along any ground angle `ang`, accounting for camera elevation (38/70.51 = 0.5389) and aspect.
   */
  private getOffscreenEdgeDist(ang: number): number {
    const u = Math.cos(ang);
    const v = Math.sin(ang);
    const sx = Math.abs((u - v) * 0.70710678);
    const sy = Math.abs((u + v) * 0.70710678 * 0.5389);
    const halfW = this.frustumHalfH * Math.max(0.65, this.lastViewportAspect);
    const halfH = this.frustumHalfH;
    const distX = sx > 0.001 ? halfW / sx : 999;
    const distY = sy > 0.001 ? halfH / sy : 999;
    return Math.min(distX, distY);
  }

  private isPositionBlockedByArena(x: number, z: number, radius: number): boolean {
    if (this.config.arenaId === 'base') return false;
    if (
      this.config.arenaId === 'colossal_island' &&
      !isOnColossalTerrain(x, z, radius, this.arenaSeed)
    ) {
      return true;
    }
    return constrainToArena(
      this.config.arenaId,
      x,
      z,
      x,
      z,
      radius,
      this.arenaSeed,
      this.arenaConstrainScratch
    ).hit;
  }

  private pickOffscreenPosition(marginMin = 4.0, marginMax = 10.0): { x: number; z: number } {
    const span = Math.max(2.0, marginMax - marginMin);
    if (this.config.arenaId === 'colossal_island') {
      return pickColossalSpawnPoint(
        this.playerX,
        this.playerZ,
        this.frustumHalfH + marginMin,
        this.frustumHalfH + marginMax,
        this.arenaSeed,
        this.worldRng,
        (ang) => this.getOffscreenEdgeDist(ang) + marginMin
      );
    }

    for (let attempt = 0; attempt < 28; attempt++) {
      const ang = this.worldRng() * Math.PI * 2;
      const dist = this.getOffscreenEdgeDist(ang) + marginMin + this.worldRng() * span;
      const x = this.playerX + Math.cos(ang) * dist;
      const z = this.playerZ + Math.sin(ang) * dist;
      if (this.isPositionBlockedByArena(x, z, 1.5)) continue;
      return { x, z };
    }

    const fallbackAng = this.worldRng() * Math.PI * 2;
    const fallbackDist = this.getOffscreenEdgeDist(fallbackAng) + marginMin + span * 0.5;
    return {
      x: this.playerX + Math.cos(fallbackAng) * fallbackDist,
      z: this.playerZ + Math.sin(fallbackAng) * fallbackDist,
    };
  }

  private pickValidPosition(minDist: number, maxDist: number): { x: number; z: number } {
    if (this.config.arenaId === 'colossal_island') {
      return pickColossalSpawnPoint(
        this.playerX,
        this.playerZ,
        minDist,
        maxDist,
        this.arenaSeed,
        this.rng
      );
    }
    for (let attempt = 0; attempt < 24; attempt++) {
      const ang = this.rng() * Math.PI * 2;
      const dist = minDist + this.rng() * (maxDist - minDist);
      const x = this.playerX + Math.cos(ang) * dist;
      const z = this.playerZ + Math.sin(ang) * dist;
      if (this.isPositionBlockedByArena(x, z, 1.4)) continue;
      return { x, z };
    }
    const ang = this.rng() * Math.PI * 2;
    const mid = (minDist + maxDist) * 0.5;
    return {
      x: this.playerX + Math.cos(ang) * mid,
      z: this.playerZ + Math.sin(ang) * mid,
    };
  }

  public getActiveRealBossCount(): number {
    let count = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      if (en.isBoss && !en.isDecoy && en.hp > 0) count++;
    }
    return count;
  }

  private getBossDisplayName(kind: BossKind): string {
    const localized = localizeEnemyCatalogEntry(kind, this.lang)?.description;
    if (localized) {
      return localized.replace(/^(Colosse|Colossus)\s*·\s*/i, '');
    }
    return BOSS_DISPLAY_NAMES[kind] ?? this.config.dimension.bossTitle;
  }

  private getModifierLabel(modifier: EnemyModifierId): string {
    return localizeEnemyModifierMeta(modifier, this.lang).label;
  }

  /**
   * Strict arena isolation: selects a Colossus 100% from the active arena's
   * dedicated boss roster (zero cross-arena boss leakage), avoiding back-to-back repeats.
   */
  public pickArenaBossKind(exclude?: BossKind[]): BossKind {
    const arenaId = this.config.arenaId;
    const chosenPool = ARENA_BOSSES[arenaId];
    const filtered = chosenPool.filter(
      (k) => k !== this.lastSpawnedBossKind && !(exclude && exclude.includes(k))
    );
    const pool = filtered.length > 0 ? filtered : chosenPool;
    const chosen = pool[Math.floor(this.worldRng() * pool.length)];
    this.lastSpawnedBossKind = chosen;
    return chosen;
  }

  private profilePlayerBuild(): {
    meleeScore: number;
    rangedScore: number;
    mobilityScore: number;
    sustainScore: number;
    aoeScore: number;
  } {
    let meleeScore = 0;
    let rangedScore = 0;
    let aoeScore = 0;
    const meleeIds: WeaponId[] = ['orbit', 'scythe', 'whip', 'pendulum', 'quake', 'minkowski', 'hyperfold', 'barrier_3d'];
    const rangedIds: WeaponId[] = ['lance', 'cube_volley', 'laser', 'familiar', 'disc', 'star_boomerang', 'arc', 'prism_array', 'solar_beam', 'kaleideod'];
    const aoeIds: WeaponId[] = ['mortar', 'vortex', 'trail', 'tesseract_mines', 'diapason', 'guillotine', 'pylon', 'quake', 'hyperfold', 'solar_beam', 'kaleideod', 'barrier_3d'];

    for (const wid of meleeIds) meleeScore += this.weaponRanks[wid] ?? 0;
    for (const wid of rangedIds) rangedScore += this.weaponRanks[wid] ?? 0;
    for (const wid of aoeIds) aoeScore += this.weaponRanks[wid] ?? 0;

    const hpRatio = this.hp / Math.max(1, this.maxHp);
    const sustainScore =
      (this.passiveRanks.passive_hull ?? 0) * 1.4 +
      (this.passiveRanks.passive_vampirism ?? 0) * 1.8 +
      (this.passiveRanks.passive_thorns ?? 0) * 1.5 +
      (this.passiveRanks.passive_reactive_armor ?? 0) * 1.6 +
      (hpRatio > 0.78 ? 3.5 : 0);

    const playerSpd = Math.hypot(this.playerVx, this.playerVz);
    const mobilityScore =
      (this.passiveRanks.passive_hull ?? 0) * 0.8 +
      (playerSpd > 6.5 ? 4.0 : playerSpd > 3.0 ? 2.0 : 0.5) +
      ((this.weaponRanks.trail ?? 0) > 0 ? 2.2 : 0) +
      ((this.weaponRanks.minkowski ?? 0) > 0 ? 2.0 : 0);

    return { meleeScore, rangedScore, mobilityScore, sustainScore, aoeScore };
  }

  public getOverflowIntensity(): number {
    if (this.elapsedSec < OVERFLOW_START_SEC) return 0;
    return Math.min(1, (this.elapsedSec - OVERFLOW_START_SEC) / 240);
  }

  /**
   * 100% SILENT procedural non-Codex Chimera synthesizer.
   * Crafts custom composite shapes, non-uniform proportions, mineral tints, and modular hybrid attack kits.
   * Past 12:00 (OVERFLOW_START_SEC), intentionally synthesizes bizarre "Pac-Man 256 / Dimensional Overflow"
   * procedural anomalies with extreme proportions, corrupted hues, and quirky movement patterns.
   */
  private spawnProceduralChimera(
    x: number,
    z: number,
    profile: ReturnType<MonolithEngine['profilePlayerBuild']>,
    isSplitChild = false,
    forceOverflow = false
  ): void {
    const roster = this.getFactionRoster(this.config.arenaId);
    const factionChassisPool: StandardEnemyKind[] = [
      roster.fodder,
      roster.midA,
      roster.midB,
      roster.elite,
    ];
    const chassis =
      factionChassisPool[Math.floor(this.rng() * factionChassisPool.length)];
    const overflowLevel = this.getOverflowIntensity();
    const isOverflowAnomaly =
      !isSplitChild && (forceOverflow || (overflowLevel > 0 && this.rng() < 0.42 + overflowLevel * 0.48));

    // 5 architectural morphs + 4 bizarre Pac-Man 256 overflow morphs
    const morphRoll = this.rng();
    let sx = 1.0;
    let sy = 1.0;
    let sz = 1.0;
    let hpMult = 1.45;
    let spdMult = 1.04;
    let overflowPattern: ChimeraSpec['overflowPattern'];

    if (isSplitChild) {
      sx = 0.68;
      sy = 0.72;
      sz = 0.68;
      hpMult = 0.7;
      spdMult = 1.24;
    } else if (isOverflowAnomaly) {
      const patterns: Array<'stutter' | 'cardinal' | 'spiral'> = ['stutter', 'cardinal', 'spiral'];
      overflowPattern = patterns[Math.floor(this.rng() * patterns.length)];
      if (morphRoll < 0.28) {
        // Needle-thin hyper-flat pancake glitch
        sx = 2.25;
        sy = 0.34;
        sz = 0.62;
        hpMult = 1.45;
        spdMult = 1.22;
      } else if (morphRoll < 0.56) {
        // Towering corrupted data spire
        sx = 0.44;
        sy = 2.85;
        sz = 0.44;
        hpMult = 1.65;
        spdMult = 1.14;
      } else if (morphRoll < 0.82) {
        // Sheared 2D-wall monolith
        sx = 2.05;
        sy = 1.75;
        sz = 0.36;
        hpMult = 1.85;
        spdMult = 1.02;
      } else {
        // Oversized hollow cube-anomaly
        sx = 1.85;
        sy = 1.85;
        sz = 1.85;
        hpMult = 2.1;
        spdMult = 0.92;
      }
    } else if (morphRoll < 0.22) {
      // Tall razor spire
      sx = 0.72;
      sy = 1.95;
      sz = 0.72;
      hpMult = 1.38;
      spdMult = 1.18;
    } else if (morphRoll < 0.44) {
      // Broad armored slab
      sx = 1.62;
      sy = 0.76;
      sz = 1.62;
      hpMult = 1.9;
      spdMult = 0.92;
    } else if (morphRoll < 0.66) {
      // Asymmetrical monolith hunter
      sx = 1.32;
      sy = 1.58;
      sz = 0.84;
      hpMult = 1.6;
      spdMult = 1.12;
    } else if (morphRoll < 0.84) {
      // Elongated dart-hound
      sx = 0.78;
      sy = 0.85;
      sz = 1.48;
      hpMult = 1.28;
      spdMult = 1.26;
    } else {
      // Titan crucible
      sx = 1.48;
      sy = 1.55;
      sz = 1.48;
      hpMult = 2.05;
      spdMult = 0.88;
    }

    const crowns: ChimeraCrownKind[] = ['torus', 'halo', 'crown', 'blades'];
    const crownKind = crowns[Math.floor(this.rng() * crowns.length)];
    const tintHex = isOverflowAnomaly
      ? OVERFLOW_ANOMALY_TINTS[Math.floor(this.rng() * OVERFLOW_ANOMALY_TINTS.length)]
      : CHIMERA_MINERAL_TINTS[Math.floor(this.rng() * CHIMERA_MINERAL_TINTS.length)];

    // Choose 1-2 counter-build abilities
    const weightedPool: ChimeraAbilityId[] = [];
    if (profile.rangedScore >= profile.meleeScore || profile.mobilityScore >= 4) {
      weightedPool.push('phase_blink', 'dash_flank', 'grav_pulse', 'orb_fan');
    }
    if (profile.meleeScore > profile.rangedScore) {
      weightedPool.push('ground_slam', 'orb_fan', 'death_split', 'grav_pulse');
    }
    if (profile.sustainScore >= 5) {
      weightedPool.push('mini_laser', 'ground_slam', 'orb_fan');
    }
    if (weightedPool.length === 0) {
      weightedPool.push('orb_fan', 'dash_flank', 'ground_slam', 'phase_blink');
    }

    const abilities: ChimeraAbilityId[] = [];
    const pickAb = () => weightedPool[Math.floor(this.rng() * weightedPool.length)];
    const firstAb = pickAb();
    if (!(isSplitChild && firstAb === 'death_split')) {
      abilities.push(firstAb);
    } else {
      abilities.push('dash_flank');
    }
    if (!isSplitChild && this.rng() < 0.58) {
      const secondAb = pickAb();
      if (secondAb !== abilities[0]) abilities.push(secondAb);
    }

    const spec: ChimeraSpec = {
      sx,
      sy,
      sz,
      crownKind,
      crownScale: isOverflowAnomaly
        ? 1.25 + this.rng() * 0.65
        : isSplitChild
          ? 0.75
          : 1.0 + this.rng() * 0.35,
      crownYOffset: isOverflowAnomaly
        ? 0.35 + this.rng() * 1.6
        : 0.75 + sy * 0.38,
      tintHex,
      abilities,
      spinRate: (this.rng() < 0.5 ? 1 : -1) * (isOverflowAnomaly ? 3.2 + this.rng() * 3.8 : 1.2 + this.rng() * 1.8),
      isOverflowAnomaly,
      overflowPattern,
    };

    this.spawnEnemyAt(chassis, x, z, false, false, {
      waveTintHex: tintHex,
      waveHpMult: hpMult,
      waveSpeedMult: spdMult,
      chimeraSpec: spec,
    });
  }

  private spawnOpeningRing(): void {
    // Hourglass Sanctum: 100% Elite pacing (3 Time Guardians on start, zero fodder hordes)
    if (this.config.arenaId === 'hourglass_sanctum') {
      const openers: EnemyKind[] = ['chrono_warden', 'chrono_sniper', 'chrono_lancer'];
      for (let i = 0; i < openers.length; i++) {
        const angle = (i / openers.length) * Math.PI * 2 + 0.4;
        const dist = this.getOffscreenEdgeDist(angle) + 2.8 + this.worldRng() * 2.5;
        const sx = this.playerX + Math.cos(angle) * dist;
        const sz = this.playerZ + Math.sin(angle) * dist;
        this.spawnEnemyAt(openers[i], sx, sz, true, false);
      }
      return;
    }
    const dim = this.config.dimension;
    // Gentle guided first launch: 4 well-spaced faction fodder enemies drifting in cleanly
    const count = this.firstRunGuided
      ? 4
      : dim.regime === 'swarm'
        ? 12
        : dim.regime === 'elite'
          ? 7
          : 10;
    const openerKind = this.getFactionFodderKind();
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (this.firstRunGuided ? 0.55 : (this.worldRng() - 0.5) * 0.25);
      const dist = this.firstRunGuided
        ? this.getOffscreenEdgeDist(angle) + 2.5 + this.worldRng() * 2.5
        : this.getOffscreenEdgeDist(angle) + 2.2 + this.worldRng() * 3.8;
      const kind: EnemyKind = openerKind;
      const isElite = false;
      let sx = this.playerX + Math.cos(angle) * dist;
      let sz = this.playerZ + Math.sin(angle) * dist;
      if (this.isPositionBlockedByArena(sx, sz, 1.4)) {
        const valid = this.pickOffscreenPosition(3.5, 9.5);
        sx = valid.x;
        sz = valid.z;
      }
      this.spawnEnemyAt(kind, sx, sz, isElite, false);
    }
  }

  setCursorOffset(dxScreen: number, dyScreen: number): void {
    this.cursorOffsetX = dxScreen;
    this.cursorOffsetY = dyScreen;
    if (Math.hypot(dxScreen, dyScreen) < 12) return;
    const S = 0.70710678;
    const wx = (dxScreen + dyScreen) * S;
    const wz = (-dxScreen + dyScreen) * S;
    this.cursorWorldAngle = Math.atan2(wz, wx);
  }

  setCursorWorldPos(wx: number, wz: number): void {
    if (!Number.isFinite(wx) || !Number.isFinite(wz)) return;
    this.cursorWorldX = wx;
    this.cursorWorldZ = wz;
    this.hasCursorWorld = true;
    const dx = wx - this.playerX;
    const dz = wz - this.playerZ;
    if (dx * dx + dz * dz > 0.25) {
      this.cursorWorldAngle = Math.atan2(dz, dx);
    }
  }

  clearCursorWorldPos(): void {
    this.hasCursorWorld = false;
  }

  private resolveRandomZoneTarget(
    ox: number,
    oz: number,
    minDist: number,
    maxDist: number
  ): { x: number; z: number; angle: number; dist: number } {
    let tx = ox;
    let tz = oz;
    let angle = 0;
    let dist = minDist;
    for (let attempt = 0; attempt < 6; attempt++) {
      angle = this.rng() * Math.PI * 2;
      dist = minDist + Math.sqrt(this.rng()) * Math.max(0, maxDist - minDist);
      tx = ox + Math.cos(angle) * dist;
      tz = oz + Math.sin(angle) * dist;
      if (this.config.arenaId === 'colossal_island') {
        const constrained = constrainToArena(
          this.config.arenaId,
          tx,
          tz,
          ox,
          oz,
          1.0,
          this.arenaSeed,
          this.arenaConstrainScratch
        );
        tx = constrained.x;
        tz = constrained.z;
        dist = Math.hypot(tx - ox, tz - oz);
        if (isOnColossalTerrain(tx, tz, 1.0, this.arenaSeed)) break;
      } else {
        break;
      }
    }
    const out = this.manualTargetScratch;
    out.x = tx;
    out.z = tz;
    out.angle = dist > 0.05 ? Math.atan2(tz - oz, tx - ox) : angle;
    out.dist = dist;
    return out;
  }

  private getEnemyEmitterHeight(e: Enemy): number {
    if (e.isBoss) {
      const sm = e.scaleMult ?? 1;
      switch (e.kind) {
        case 'boss_architect':
          return 2.2 * sm;
        case 'boss_seraph':
          return 2.65 * sm;
        case 'boss_leviathan':
          return 2.85 * sm;
        case 'boss_mirage':
        case 'boss_dunespire':
        case 'boss_caryatid':
          return 2.9 * sm;
        case 'boss_keystone':
        case 'boss_architrave':
        case 'boss_abyssal_bell':
          return 3.1 * sm;
        case 'boss_sovereign':
          return 3.25 * sm;
        case 'boss_chronos_sovereign':
          return 3.15 * sm;
        case 'boss_paradox_astrolabe':
          return 3.0 * sm;
        default:
          return 2.55 * sm;
      }
    }
    const s = e.radius * 1.25 * (e.chimeraSpec ? e.chimeraSpec.sy : 1);
    if (
      e.kind === 'chrono_warden' ||
      e.kind === 'chrono_sniper' ||
      e.kind === 'chrono_lancer' ||
      e.kind === 'chrono_phantom' ||
      e.kind === 'chrono_dialist' ||
      e.kind === 'chrono_echo'
    )
      return 1.38 * s;
    if (
      e.kind === 'obelisk_colossus' ||
      e.kind === 'pylon_warden' ||
      e.kind === 'pylon_tesla' ||
      e.kind === 'pylon_amplifier'
    )
      return 1.62 * s;
    if (
      e.kind === 'prism_turret' ||
      e.kind === 'chrono_sentinel' ||
      e.kind === 'octa_prism' ||
      e.kind === 'octa_summoner' ||
      e.kind === 'octa_shielder'
    )
      return 1.22 * s;
    if (e.kind === 'torus_weaver' || e.kind === 'torus_sentinel' || e.kind === 'torus_healer') return 1.24 * s;
    if (
      e.kind === 'cube_artillery' ||
      e.kind === 'cube_fort' ||
      e.kind === 'tetra_archer' ||
      e.kind === 'tetra_laser'
    )
      return 1.15 * s;
    return 1.04 * s;
  }

  setKey(key: string, down: boolean): void {
    const k = key.toLowerCase();
    if (down) this.keys.add(k);
    else this.keys.delete(k);
  }

  clearKeys(): void {
    this.keys.clear();
  }

  startPointer(x: number, y: number, mode: 'joystick' | 'cursor' = 'joystick'): void {
    this.pointerActive = true;
    this.pointerMode = mode;
    this.pointerOriginX = x;
    this.pointerOriginY = y;
    this.pointerCurX = x;
    this.pointerCurY = y;
  }

  movePointer(x: number, y: number): void {
    if (!this.pointerActive) return;
    this.pointerCurX = x;
    this.pointerCurY = y;
    if (this.pointerMode === 'cursor') return;
    const dx = x - this.pointerOriginX;
    const dy = y - this.pointerOriginY;
    const dist = Math.hypot(dx, dy);
    const maxTether = 56;
    if (dist > maxTether) {
      const ratio = (dist - maxTether) / dist;
      this.pointerOriginX += dx * ratio;
      this.pointerOriginY += dy * ratio;
    }
  }

  endPointer(): void {
    this.pointerActive = false;
  }

  getFormTier(): PlayerFormTier {
    if (this.level >= 16) return 4;
    if (this.level >= 10) return 3;
    if (this.level >= 5) return 2;
    return 1;
  }

  getOrbitVisuals(): OrbitVisualState[] {
    return this.orbitVisuals;
  }

  getFamiliarVisuals(): FamiliarVisualState[] {
    return this.familiarVisuals;
  }

  getPendulumVisuals(): PendulumVisualState[] {
    return this.pendulumVisuals;
  }

  getMinkowskiVisuals(): MinkowskiReflectionState[] {
    return this.minkowskiVisuals;
  }

  private refreshArsenalCacheIfNeeded(): void {
    if (!this.arsenalDirty) return;
    this.arsenalDirty = false;
    const synergies = evaluateSynergies(this.weaponRanks, this.passiveRanks);
    this.cachedSynergies = synergies;
    this.cachedHasOffenseSyn = false;
    this.cachedHasOverclockSyn = false;
    this.cachedHasKineticsSyn = false;
    this.cachedHasAmplitudeSyn = false;
    this.cachedHasPrecisionSyn = false;
    this.cachedHasSurvivalSyn = false;
    this.cachedHasArmorSyn = false;
    this.cachedHasRegenSyn = false;
    this.cachedHasMagnetSyn = false;
    for (let i = 0; i < synergies.length; i++) {
      const s = synergies[i];
      if (!s.active) continue;
      switch (s.id) {
        case 'syn_offense': this.cachedHasOffenseSyn = true; break;
        case 'syn_overclock': this.cachedHasOverclockSyn = true; break;
        case 'syn_kinetics': this.cachedHasKineticsSyn = true; break;
        case 'syn_amplitude': this.cachedHasAmplitudeSyn = true; break;
        case 'syn_precision': this.cachedHasPrecisionSyn = true; break;
        case 'syn_survival': this.cachedHasSurvivalSyn = true; break;
        case 'syn_armor': this.cachedHasArmorSyn = true; break;
        case 'syn_regen': this.cachedHasRegenSyn = true; break;
        case 'syn_magnet': this.cachedHasMagnetSyn = true; break;
      }
    }
    if (this.cachedHasSurvivalSyn && !this.survivalSynHpApplied) {
      this.survivalSynHpApplied = true;
      const bonusHp = Math.round(this.maxHp * 0.4);
      this.maxHp += bonusHp;
      this.hp = Math.min(this.maxHp, this.hp + bonusHp);
    }
    if (this.cachedHasOffenseSyn && !this.offenseSynHpApplied) {
      this.offenseSynHpApplied = true;
      const hpCut = Math.round(this.maxHp * 0.15);
      this.maxHp = Math.max(40, this.maxHp - hpCut);
      this.hp = Math.max(1, Math.min(this.maxHp, this.hp));
    }
    if (this.cachedHasMagnetSyn && !this.magnetSynHpApplied) {
      this.magnetSynHpApplied = true;
      const hpCut = Math.round(this.maxHp * 0.1);
      this.maxHp = Math.max(40, this.maxHp - hpCut);
      this.hp = Math.max(1, Math.min(this.maxHp, this.hp));
    }

    const wList: HudSnapshot['weapons'] = [];
    for (const id of WEAPON_ORDER) {
      const rank = this.weaponRanks[id];
      if (!rank) continue;
      const def = WEAPON_DEFS[id];
      const varId = this.weaponVariants[id];
      const ultId = this.weaponUltimates[id];
      const vDef = varId ? WEAPON_VARIANTS_MAP[varId] : undefined;
      const uDef = ultId ? ULTIMATE_VARIANTS_MAP[ultId] : undefined;
      wList.push({
        id,
        shortName: uDef ? uDef.name : vDef ? vDef.name : def.shortName,
        description: uDef ? uDef.description : vDef ? vDef.description : def.title,
        rank,
        maxRank: def.maxRank,
        variantRank: def.variantRank,
        variantId: varId,
        isAwakened: rank >= def.maxRank,
        ultimateVariant: ultId,
      });
    }
    this.cachedWeaponsSnapshot = wList;

    const pList: HudSnapshot['passives'] = [];
    for (const id of PASSIVE_ORDER) {
      const rank = this.passiveRanks[id];
      if (!rank) continue;
      const def = PASSIVE_DEFS[id];
      pList.push({
        id,
        shortName: def.shortName,
        description: def.title,
        rank,
        maxRank: def.maxRank,
      });
    }
    this.cachedPassivesSnapshot = pList;
  }

  private computeStats(): PlayerStatsSnapshot & {
    reloadMult: number;
    synergies: SynergyInfo[];
    hasOffenseSyn: boolean;
    hasKineticsSyn: boolean;
    hasSurvivalSyn: boolean;
    hasOverclockSyn: boolean;
    critChance: number;
  } {
    this.refreshArsenalCacheIfNeeded();

    const hasOffenseSyn = this.cachedHasOffenseSyn;
    const hasOverclockSyn = this.cachedHasOverclockSyn;
    const hasKineticsSyn = this.cachedHasKineticsSyn;
    const hasAmplitudeSyn = this.cachedHasAmplitudeSyn;
    const hasPrecisionSyn = this.cachedHasPrecisionSyn;
    const hasSurvivalSyn = this.cachedHasSurvivalSyn;
    const hasArmorSyn = this.cachedHasArmorSyn;
    const hasRegenSyn = this.cachedHasRegenSyn;

    const dmgRank = this.passiveRanks.passive_damage ?? 0;
    const relRank = this.passiveRanks.passive_reload ?? 0;
    const areaRank = this.passiveRanks.passive_area ?? 0;
    const hullRank = this.passiveRanks.passive_hull ?? 0;
    const critRank = this.passiveRanks.passive_crit ?? 0;

    const tetherStatBonus = 1 + 0.25 * this.coopTetherStrength;
    const arenaId = this.config.arenaId;
    const arenaMods = getSpawnArenaDef(arenaId).terrainMods;
    const arenaDmgPassive = arenaMods.damageMult;
    const arenaReloadPassive = arenaMods.reloadMult;
    const arenaAreaPassive = arenaMods.areaMult;
    const arenaSpeedPassive = arenaMods.speedMult;
    const arenaCritPassive = arenaMods.critBonus;

    const eventBlend = this.atmosphericEventBlend;
    const eventDmgMult =
      this.atmosphericEventKind === 'pillar_resonance' ? 1 + 0.18 * eventBlend : 1.0;
    const eventAreaMult =
      this.atmosphericEventKind === 'pillar_resonance' ? 1 + 0.15 * eventBlend : 1.0;
    const eventSpeedMult =
      this.atmosphericEventKind === 'sand_gust'
        ? 1 + 0.18 * eventBlend
        : this.atmosphericEventKind === 'void_tides'
          ? 1 + 0.14 * eventBlend
          : this.atmosphericEventKind === 'chrono_drift'
            ? 1 + 0.12 * eventBlend
            : 1.0;
    const eventCritBonus =
      this.atmosphericEventKind === 'fog'
        ? 0.15 * eventBlend
        : this.atmosphericEventKind === 'void_tides'
          ? 0.18 * eventBlend
          : 0;

    // Chrono-Sniper Stasis Debuff (-1% per hit on fire rate, speed, and stats; min 0.30x) & Dilation Bubble (-30% player speed)
    const chronoStasisStacks = this.getChronoStasisStacks();
    const chronoStasisMult = Math.max(0.3, 1 - chronoStasisStacks * 0.01);
    const chronoDilationSpeedMult = this.inChronoDilation ? 0.7 : 1.0;
    const chronoMiniSlowMult = this.chronoMiniSlowTimer > 0 ? 0.68 : 1.0;

    const killTierBonus = this.config.killTierBonuses;
    const v4DmgPct =
      (this.equippedCoreStats?.damagePct ?? 0) + (this.arenaVariantStats?.damagePct ?? 0);
    const v4AreaPct =
      (this.equippedCoreStats?.areaPct ?? 0) + (this.arenaVariantStats?.areaPct ?? 0);
    const v4ReloadPct =
      (this.equippedCoreStats?.reloadPct ?? 0) + (this.arenaVariantStats?.reloadPct ?? 0);
    const v4SpeedPct =
      (this.equippedCoreStats?.moveSpeedPct ?? 0) + (this.arenaVariantStats?.moveSpeedPct ?? 0);
    const v4CritBonus =
      (this.equippedCoreStats?.critChanceBonus ?? 0) + (this.arenaVariantStats?.critChanceBonus ?? 0);
    const v4DmgMult = Math.max(0.25, 1 + (Number.isFinite(v4DmgPct) ? v4DmgPct : 0));
    const v4AreaMult = Math.max(0.45, 1 + (Number.isFinite(v4AreaPct) ? v4AreaPct : 0));
    const v4ReloadMult = Math.max(0.35, 1 + (Number.isFinite(v4ReloadPct) ? v4ReloadPct : 0));
    const v4SpeedMult = Math.max(0.55, 1 + (Number.isFinite(v4SpeedPct) ? v4SpeedPct : 0));
    const damagePenaltyMult =
      (hasOverclockSyn ? 0.88 : 1.0) * (hasRegenSyn ? 0.85 : 1.0);
    const damageMult =
      this.config.modifier.damageMult *
      this.merit.damageMult *
      (1 + (killTierBonus?.damageMultBonus ?? 0)) *
      arenaDmgPassive *
      v4DmgMult *
      eventDmgMult *
      tetherStatBonus *
      damagePenaltyMult *
      this.coopOverflowDmgMult *
      chronoStasisMult *
      (1 +
        dmgRank * 0.19 +
        (hasOffenseSyn ? 0.34 : 0) +
        (this.level - 1) * 0.018);

    const frenzyReloadMult = this.frenzyTimer > 0 ? 3.0 : 1.0;
    const pylonReloadMult = this.inOverclockPylon ? 1.45 : 1.0;
    const stormReloadMult =
      this.atmosphericEventKind === 'prismatic_storm'
        ? 1 + 0.25 * eventBlend
        : this.atmosphericEventKind === 'sand_gust'
          ? 1 + 0.1 * eventBlend
          : this.atmosphericEventKind === 'abyss_surge'
            ? 1 + 0.22 * eventBlend
            : this.atmosphericEventKind === 'chrono_drift'
              ? 1 + 0.2 * eventBlend
              : 1.0;
    const frenzySpeedMult = this.frenzyTimer > 0 ? 1.15 : 1.0;

    const reloadBonus =
      (this.warpSeconds > 0 ? 0.08 * (this.passiveRanks.passive_warp_acceleration ?? 0) : 0) +
      relRank * 0.15 +
      (hasOverclockSyn ? 0.3 : 0) +
      this.merit.reloadBonus;
    const reloadMult =
      this.config.modifier.reloadMult *
      arenaReloadPassive *
      v4ReloadMult *
      (1 + reloadBonus) *
      (hasArmorSyn ? 0.85 : 1.0) *
      frenzyReloadMult *
      pylonReloadMult *
      stormReloadMult *
      tetherStatBonus *
      this.coopOverflowReloadMult *
      chronoStasisMult;

    const areaBonus = areaRank * 0.085 + (hasAmplitudeSyn ? 0.16 : 0);
    const colossusAreaMult = this.colossusTimer > 0 ? 1.5 : 1.0;
    const rawAreaMult =
      this.config.modifier.areaMult *
      this.merit.areaMult *
      arenaAreaPassive *
      v4AreaMult *
      eventAreaMult *
      (hasPrecisionSyn ? 0.85 : 1.0) *
      (1 + areaBonus) *
      colossusAreaMult *
      chronoStasisMult;
    const areaMult = Math.min(this.colossusTimer > 0 ? 4.5 : 3.0, rawAreaMult);

    const shiftSpeedMult = this.shiftSeconds > 0 ? 2.0 : 1.0;
    const speedMult =
      this.config.modifier.speedMult *
      this.merit.speedMult *
      (1 + (killTierBonus?.speedMultBonus ?? 0)) *
      arenaSpeedPassive *
      v4SpeedMult *
      eventSpeedMult *
      Math.max(
        0.6,
        1 +
          (hasKineticsSyn ? 0.3 : 0) -
          (hasSurvivalSyn ? 0.1 : 0) -
          (hasAmplitudeSyn ? 0.12 : 0)
      ) *
      (1 + 0.15 * this.coopTetherStrength) *
      frenzySpeedMult *
      shiftSpeedMult *
      Math.max(0.50, chronoStasisMult * chronoDilationSpeedMult * chronoMiniSlowMult) *
      (1 + 0.05 * (this.passiveRanks.passive_spectral_void ?? 0));

    // -70% on all skill/passive/pylon regeneration bonuses (Green Tesseract Bonus remains exempt!)
    const rawRegenPerSec =
      hullRank * 0.35 +
      this.merit.regenPerSec +
      (hasRegenSyn ? 0.65 : 0) +
      (this.inOverclockPylon ? 0.24 : 0);
    const regenPerSec = Math.min(4.5, rawRegenPerSec);

    const critChance = Math.max(
      0,
      Math.min(
        0.95,
        critRank * 0.13 +
          (hasPrecisionSyn ? 0.24 : 0) +
          arenaCritPassive +
          eventCritBonus +
          (killTierBonus?.critChanceBonus ?? 0) +
          (Number.isFinite(v4CritBonus) ? v4CritBonus : 0)
      )
    );

    this.cachedFrameCritChance = critChance;
    this.cachedFrameAreaMult = areaMult;
    this.cachedFrameReloadMult = reloadMult;
    this.cachedFrameDamageMult = damageMult;

    const baseDr = Math.min(0.75, (this.passiveRanks.passive_reactive_armor ?? 0) * 0.25);
    const effectiveDmgTaken =
      (1 - baseDr) * (hasArmorSyn ? 0.8 : 1.0) * (hasKineticsSyn ? 1.12 : 1.0);
    const totalDrPct = (1 - effectiveDmgTaken) * 100;

    return {
      damageMult,
      reloadBonusPct: Math.round((reloadMult - 1) * 100),
      areaBonusPct: Math.round((areaMult - 1) * 100),
      areaMult,
      speedMult,
      regenPerSec,
      reloadMult,
      synergies: this.cachedSynergies,
      hasOffenseSyn,
      hasKineticsSyn,
      hasSurvivalSyn,
      hasOverclockSyn,
      critChance,
      damageReductionPct: Math.round(totalDrPct),
    };
  }

  rollChoices(): UpgradeChoice[] {
    const pool: Array<UpgradeChoice & { smartScore: number }> = [];
    const weaponKeys = Object.keys(this.weaponRanks) as WeaponId[];
    const passiveKeys = Object.keys(this.passiveRanks) as PassiveId[];

    const lowHp = this.hp < this.maxHp * 0.58;
    const highCrowd = this.enemies.length >= 24;

    const wouldActivateSynergy = (id: PassiveId): boolean => {
      const nextP = { ...this.passiveRanks, [id]: (this.passiveRanks[id] ?? 0) + 1 };
      const currActive = evaluateSynergies(this.weaponRanks, this.passiveRanks).filter((s) => s.active).length;
      const nextActive = evaluateSynergies(this.weaponRanks, nextP).filter((s) => s.active).length;
      return nextActive > currActive;
    };

    const getBaseRarityScore = (rarity: AbilityRarity, luck: number): number => {
      if (rarity === 'common') return 1.65;
      if (rarity === 'rare') return 1.05 + luck * 0.35;
      if (rarity === 'epic') return 0.55 + luck * 0.42;
      // Mythic: identical weight for every mythic item (e.g. Renaissance === Solar/KaleideoD/etc.)
      return 0.25 + luck * 0.20;
    };
    const draftLuck = Math.max(
      0,
      (this.merit.eliteChanceBonus ?? 0) * 1.5 + (this.level > 12 ? 0.12 : 0)
    );

    const unvariantedWeaponIds = new Set<WeaponId>();
    const unmaxedWeaponIds = new Set<WeaponId>();
    for (const wId of weaponKeys) {
      const wDef = WEAPON_DEFS[wId];
      if (!wDef) continue;
      const wRank = this.weaponRanks[wId] ?? 0;
      if (wRank <= 0) continue;
      if (wDef.variantRank && wRank < wDef.variantRank) unvariantedWeaponIds.add(wId);
      if (wRank < wDef.maxRank - 1) unmaxedWeaponIds.add(wId);
    }

    for (const id of WEAPON_ORDER) {
      const def = WEAPON_DEFS[id];
      const curr = this.weaponRanks[id] ?? 0;
      if (curr >= def.maxRank) continue;
      if (curr === 0 && weaponKeys.length >= MAX_WEAPONS) continue;
      const next = curr + 1;
      const isVariantTier = Boolean(def.variantRank && next === def.variantRank);
      const isAwakening = next === def.maxRank;

      const rarity = def.rarity ?? 'common';
      let smartScore = getBaseRarityScore(rarity, draftLuck);
      let smartReason: string | undefined;

      if (curr > 0) {
        const otherUnvarianted = unvariantedWeaponIds.size - (unvariantedWeaponIds.has(id) ? 1 : 0);
        const otherUnmaxed = unmaxedWeaponIds.size - (unmaxedWeaponIds.has(id) ? 1 : 0);
        smartScore = 1.35;
        if (isAwakening) {
          if (otherUnvarianted >= 2) {
            smartScore = 0.22;
          } else if (otherUnvarianted === 1) {
            smartScore = 0.48;
          } else if (otherUnmaxed >= 2) {
            smartScore = 1.05;
          } else if (otherUnmaxed === 1) {
            smartScore = 2.05;
          } else {
            smartScore = 4.6;
          }
          smartReason = 'Palier Ultime';
        } else if (isVariantTier) {
          smartScore += 2.35;
          smartReason = `${def.variants?.length ?? 2} Variants`;
        } else if (curr === def.maxRank - 2 || (def.variantRank && curr === def.variantRank - 2)) {
          const isNearVariant = Boolean(def.variantRank && next < def.variantRank);
          smartScore += isNearVariant ? 1.65 : otherUnvarianted > 0 ? 0.65 : 1.5;
          smartReason = isNearVariant ? 'Near Variant' : 'Near Ultimate';
        } else {
          smartScore += 1.3;
        }
        const isCrowd =
          id === 'quake' ||
          id === 'pylon' ||
          id === 'arc' ||
          id === 'orbit' ||
          id === 'disc' ||
          id === 'scythe' ||
          id === 'vortex' ||
          id === 'whip' ||
          id === 'trail' ||
          id === 'star_boomerang' ||
          id === 'tesseract_mines' ||
          id === 'pendulum' ||
          id === 'diapason' ||
          id === 'guillotine' ||
          id === 'minkowski';
        if (highCrowd && isCrowd) {
          smartScore += 1.0;
          if (!smartReason) smartReason = 'Crowd Control';
        }
      }

      const variantCount = def.variants?.length ?? 2;
      const activeVar = this.weaponVariants[id] ? WEAPON_VARIANTS_MAP[this.weaponVariants[id]!] : undefined;
      const ultCount = activeVar ? activeVar.ultimateIds.length : def.ultimates.length;

      pool.push({
        uid: `${id}-${next}-${Math.floor(this.rng() * 1e6)}`,
        category: 'weapon',
        id,
        rarity: def.rarity ?? 'common',
        badgeLabel:
          curr === 0
            ? `New · Max Lv.${def.maxRank}`
            : isVariantTier
              ? `Variant · ${variantCount} Branches`
              : isAwakening
                ? `Ultimate · ${ultCount} Choices`
                : `Lv. ${next}/${def.maxRank}`,
        shortTitle: def.shortName,
        description: isVariantTier
          ? `Choose 1 of ${variantCount} weapon variants to define your evolution branch.`
          : isAwakening
            ? activeVar
              ? `Final Ultimate Awakening along the ${activeVar.name} branch.`
              : def.awakenedDescription
            : def.description,
        statTags: getUpgradeTags(id, curr, next),
        statsLine: getAbilityStatsLine(id, next, 'en', {
          reloadMult: this.computeStats().reloadMult * (1 + getWeaponMasteryBonus(this.config.weaponTree, id).reloadBonus),
          damageMult: this.computeStats().damageMult * getWeaponMasteryBonus(this.config.weaponTree, id).damageMult,
          areaMult: this.computeStats().areaMult * getWeaponMasteryBonus(this.config.weaponTree, id).areaMult,
        }),
        nextRank: next,
        maxRank: def.maxRank,
        isVariantTier,
        isAwakening,
        smartReason,
        smartScore,
      });
    }

    for (const id of PASSIVE_ORDER) {
      const def = PASSIVE_DEFS[id];
      const curr = this.passiveRanks[id] ?? 0;
      if (curr >= def.maxRank) continue;
      if (curr === 0 && passiveKeys.length >= MAX_PASSIVES) continue;
      const next = curr + 1;

      const pRarity = def.rarity ?? 'common';
      // Unowned passives use strictly the exact same rarity weight as unowned weapons (zero penalty on Renaissance)
      let smartScore = curr === 0 ? getBaseRarityScore(pRarity, draftLuck) : 1.45;
      let smartReason: string | undefined;

      if (curr > 0) {
        if (
          (id === 'passive_hull' || id === 'passive_reactive_armor' || id === 'passive_vampirism') &&
          lowHp
        ) {
          smartScore += 2.2;
          smartReason = 'Survival Recommended';
        }
      } else if (wouldActivateSynergy(id) && pRarity !== 'mythic') {
        smartReason = 'Activates Synergy';
      }

      pool.push({
        uid: `${id}-${next}-${Math.floor(this.rng() * 1e6)}`,
        category: 'passive',
        id,
        rarity: def.rarity ?? 'common',
        badgeLabel: curr === 0 ? `Module · Max ${def.maxRank}` : `Lv. ${next}/${def.maxRank}`,
        shortTitle: def.shortName,
        description: def.description,
        statTags: getUpgradeTags(id, curr, next),
        statsLine: getAbilityStatsLine(id, next),
        nextRank: next,
        maxRank: def.maxRank,
        isVariantTier: false,
        isAwakening: false,
        smartReason,
        smartScore,
      });
    }

    const pickWeighted = (
      candidates: Array<UpgradeChoice & { smartScore: number }>
    ): (UpgradeChoice & { smartScore: number }) | null => {
      if (candidates.length === 0) return null;
      let total = 0;
      for (let i = 0; i < candidates.length; i++) total += Math.max(0.1, candidates[i].smartScore);
      let r = this.rng() * total;
      for (let i = 0; i < candidates.length; i++) {
        r -= Math.max(0.1, candidates[i].smartScore);
        if (r <= 0) return candidates[i];
      }
      return candidates[candidates.length - 1];
    };

    const selected: UpgradeChoice[] = [];
    const remaining = [...pool];

    const passiveCandidates = remaining.filter((item) => item.category === 'passive');
    if (passiveCandidates.length > 0 && this.rng() < 0.7) {
      const guaranteedPassive = pickWeighted(passiveCandidates);
      if (guaranteedPassive) {
        selected.push(guaranteedPassive);
        const idx = remaining.indexOf(guaranteedPassive);
        if (idx >= 0) remaining.splice(idx, 1);
      }
    }

    if (selected.length < 3 && weaponKeys.length < MAX_WEAPONS) {
      const newWeapons = remaining.filter(
        (item) => item.category === 'weapon' && (this.weaponRanks[item.id as WeaponId] ?? 0) === 0
      );
      const guaranteedNew = pickWeighted(newWeapons);
      if (guaranteedNew) {
        selected.push(guaranteedNew);
        const idx = remaining.indexOf(guaranteedNew);
        if (idx >= 0) remaining.splice(idx, 1);
      }
    }

    while (selected.length < 3 && remaining.length > 0) {
      const newCount = selected.filter(
        (s) => s.category === 'weapon' && (this.weaponRanks[s.id as WeaponId] ?? 0) === 0
      ).length;
      const nonNewAvailable = remaining.some(
        (item) => !(item.category === 'weapon' && (this.weaponRanks[item.id as WeaponId] ?? 0) === 0)
      );
      const eligible =
        newCount >= 2 && nonNewAvailable
          ? remaining.filter(
              (item) =>
                !(item.category === 'weapon' && (this.weaponRanks[item.id as WeaponId] ?? 0) === 0)
            )
          : remaining;
      const picked = pickWeighted(eligible);
      if (!picked) break;
      selected.push(picked);
      const idx = remaining.indexOf(picked);
      if (idx >= 0) remaining.splice(idx, 1);
    }

    // Guarantee 3 valid choices (prevent empty Co-op evolution modal when arsenal is maxed)
    if (selected.length < 3) {
      const fallbacks: Array<{
        id: PassiveId;
        shortTitle: string;
        description: string;
        tags: string[];
        statsLine: string;
      }> = [
        {
          id: 'passive_hull',
          shortTitle: 'Surcharge Coque',
          description: '+15% PV max & soin immédiat (40% PV max).',
          tags: ['+15% PV', 'SOIN 40%'],
          statsLine: 'Bonus infini · Coque renforcée',
        },
        {
          id: 'passive_damage',
          shortTitle: 'Surcharge Impact',
          description: '+10% dégâts globaux sur toutes les armes.',
          tags: ['+10% DÉGÂTS'],
          statsLine: 'Bonus infini · Puissance brute',
        },
        {
          id: 'passive_reload',
          shortTitle: 'Surcharge Cadence',
          description: '+8% vitesse de recharge sur toutes les armes.',
          tags: ['+8% CADENCE'],
          statsLine: 'Bonus infini · Flux accéléré',
        },
      ];
      for (const fb of fallbacks) {
        if (selected.length >= 3) break;
        if (selected.some((s) => s.uid.startsWith(`overflow-${fb.id}`))) continue;
        const pDef = PASSIVE_DEFS[fb.id];
        selected.push({
          uid: `overflow-${fb.id}-${Math.floor(this.rng() * 1e6)}`,
          category: 'passive',
          id: fb.id,
          rarity: 'common',
          badgeLabel: 'Bonus Infini',
          shortTitle: fb.shortTitle,
          description: fb.description,
          statTags: fb.tags,
          statsLine: fb.statsLine,
          nextRank: pDef?.maxRank ?? 5,
          maxRank: pDef?.maxRank ?? 5,
          isVariantTier: false,
          isAwakening: false,
        });
      }
    }

    // Put Ultimates and Variant Tiers first so milestone choices stay prominent
    selected.sort((a, b) => {
      const aPrio = a.isAwakening ? 2 : a.isVariantTier ? 1 : 0;
      const bPrio = b.isAwakening ? 2 : b.isVariantTier ? 1 : 0;
      return bPrio - aPrio;
    });
    return selected;
  }

  applyUpgrade(choice: UpgradeChoice): void {
    this.missionWeaponUpgradesPicked++;
    if (choice.uid.startsWith('overflow-')) {
      if (choice.id === 'passive_hull') {
        const gain = Math.max(25, Math.round(this.maxHp * 0.15));
        this.maxHp += gain;
        this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.4));
      } else if (choice.id === 'passive_damage') {
        this.coopOverflowDmgMult *= 1.1;
      } else if (choice.id === 'passive_reload') {
        this.coopOverflowReloadMult *= 1.08;
      }
      this.arsenalDirty = true;
      this.refreshArsenalCacheIfNeeded();
      return;
    }

    if (choice.category === 'weapon') {
      const id = choice.id as WeaponId;
      this.weaponRanks[id] = choice.nextRank;
      this.arsenalDirty = true;
      if (choice.nextRank === 1) {
        this.weaponCooldowns[id] = 0.15;
      }
      const def = WEAPON_DEFS[id];
      if (def.variantRank && choice.nextRank === def.variantRank && !this.weaponVariants[id]) {
        this.pendingEvolution = { weaponId: id, tier: 'variant' };
      } else if (choice.isAwakening && !this.weaponUltimates[id]) {
        this.pendingUltimateWeapon = id;
        this.pendingEvolution = { weaponId: id, tier: 'ultimate' };
      }
    } else {
      const id = choice.id as PassiveId;
      if (id === 'passive_extension') {
        const delta = choice.nextRank - (this.passiveRanks[id] ?? 0);
        const prevMax = this.maxHp;
        this.maxHp = Math.round(this.maxHp * 1.15 ** delta);
        const gainedHp = Math.max(0, this.maxHp - prevMax);
        if (gainedHp > 0) {
          this.hp = Math.min(this.maxHp, this.hp + Math.round(gainedHp * 0.5));
        }
      }
      this.passiveRanks[id] = choice.nextRank;
      this.arsenalDirty = true;
      if (id === 'passive_hull') {
        const hpMult =
          (this.survivalSynHpApplied ? 1.4 : 1.0) *
          (this.offenseSynHpApplied ? 0.85 : 1.0) *
          (this.magnetSynHpApplied ? 0.9 : 1.0);
        const hpGain = Math.round(90 * hpMult * 1.15 ** (this.passiveRanks.passive_extension ?? 0));
        this.maxHp += hpGain;
        this.hp = Math.min(this.maxHp, this.hp + Math.round(hpGain * 0.5));
      }
      this.refreshArsenalCacheIfNeeded();
    }

    if (choice.id !== 'passive_hull') {
      this.hp = Math.min(this.maxHp, this.hp + 0.6);
    }

    const tier = this.getFormTier();
    if (tier > this.lastFormTier) {
      this.lastFormTier = tier;
      this.showAlert(
        this.loc(`Évolution · ${getPlayerFormDescription(tier)}`, `Evolution · ${getPlayerFormDescription(tier)}`),
        2.6
      );
      this.rings.push({
        id: this.nextId++,
        x: this.playerX,
        z: this.playerZ,
        radius: 0.6,
        maxRadius: 9,
        life: 0.55,
        maxLife: 0.55,
        tone: 'player',
      });
      this.spawnShards(this.playerX, 0.9, this.playerZ, 'gold', 8, 1.0);
    }
  }

  selectWeaponVariant(weaponId: WeaponId, variantId: WeaponVariantId): void {
    this.weaponVariants[weaponId] = variantId;
    this.arsenalDirty = true;
    if (this.pendingEvolution?.weaponId === weaponId && this.pendingEvolution.tier === 'variant') {
      this.pendingEvolution = null;
    }
    const vDef = WEAPON_VARIANTS_MAP[variantId];
    this.showAlert(
      this.loc(`Branche · ${vDef.name}`, `Variant Branch · ${vDef.name}`),
      2.4
    );
    this.rings.push({
      id: this.nextId++,
      x: this.playerX,
      z: this.playerZ,
      radius: 0.65,
      maxRadius: 8.5,
      life: 0.44,
      maxLife: 0.44,
      tone: 'player',
    });
    this.distortionPulse = Math.max(this.distortionPulse, 0.58);
    gameAudio.playDiapasonChime(2);
  }

  skipWeaponVariant(weaponId: WeaponId): void {
    this.baseVariantFallbackWeapons.add(weaponId);
    this.arsenalDirty = true;
    if (this.pendingEvolution?.weaponId === weaponId && this.pendingEvolution.tier === 'variant') {
      this.pendingEvolution = null;
    }
    const def = WEAPON_DEFS[weaponId];
    this.showAlert(
      this.loc(`${def.shortName} · Forme de base (+12% Dégâts)`, `${def.shortName} · Base Form (+12% DMG)`),
      2.2
    );
    this.rings.push({
      id: this.nextId++,
      x: this.playerX,
      z: this.playerZ,
      radius: 0.6,
      maxRadius: 7.5,
      life: 0.38,
      maxLife: 0.38,
      tone: 'player',
    });
    gameAudio.playDiapasonChime(1);
  }

  selectUltimateVariant(weaponId: WeaponId, variantId: UltimateVariantId): void {
    this.weaponUltimates[weaponId] = variantId;
    this.arsenalDirty = true;
    if (this.pendingUltimateWeapon === weaponId) {
      this.pendingUltimateWeapon = null;
    }
    if (this.pendingEvolution?.weaponId === weaponId && this.pendingEvolution.tier === 'ultimate') {
      this.pendingEvolution = null;
    }
    const def = ULTIMATE_VARIANTS_MAP[variantId];
    this.showAlert(
      this.loc(`Éveil Ultime · ${def.name}`, `Ultimate Awakening · ${def.name}`),
      2.8
    );
    this.rings.push({
      id: this.nextId++,
      x: this.playerX,
      z: this.playerZ,
      radius: 0.8,
      maxRadius: 12,
      life: 0.42,
      maxLife: 0.42,
      tone: 'player',
      showSphere: true,
      fadeOutDuration: 0.5,
      fadeOutTimer: 0.5,
      expandSpeed: 3.5,
    });
    this.spawnShards(this.playerX, 0.9, this.playerZ, 'gold', 7, 1.15);
    this.spawnShards(this.playerX, 1.15, this.playerZ, 'glitch_light', 5, 1.25);
    this.distortionPulse = Math.max(this.distortionPulse, 0.95);
    this.triggerHitStop(0.028);
    gameAudio.playUltimate();
  }

  private triggerHitStop(durationSec: number): void {
    // Strictly solo-only so multiplayer simulation stays locked at 1.0x speed
    if (this.config.coop || this.coopSession) return;
    this.hitStopTimer = Math.max(this.hitStopTimer, Math.min(0.045, durationSec));
  }

  // ===== Debug Sandbox Helpers (Ctrl+Alt+S panel) =====
  public jumpToMinute(minutes: number): void {
    const targetSec = Math.max(0, Math.min(60, minutes)) * 60;
    this.elapsedSec = targetSec;
    this.nextBossSec =
      targetSec <= 5
        ? BOSS_INTERVAL_SEC
        : Math.ceil((targetSec + 10) / BOSS_INTERVAL_SEC) * BOSS_INTERVAL_SEC;
    this.hordeWaveTimer = targetSec >= 26 ? 5 : Math.max(4, 26 - targetSec);
    this.traversalSquadTimer = targetSec >= 36 ? 8 : Math.max(5, 36 - targetSec);
    this.lastMiniBossSpawnSec = -999;
    this.waveSegmentIndex = -1;
    this.directorIntensity = Math.min(2.6, 1.0 + targetSec / 400);
    if (targetSec >= 480) {
      this.adaptiveGambitTimer = 10;
    }
    this.overflowAlertShown = targetSec >= OVERFLOW_START_SEC;
    this.showAlert(`Chrono · ${Math.round(targetSec / 60)} min`, 2.2);
  }

  private computeXpToNext(lvl: number): number {
    const over6 = Math.max(0, lvl - 6);
    const over12 = Math.max(0, lvl - 12);
    const over20 = Math.max(0, lvl - 20);
    return Math.round(
      36 +
        lvl * 12 +
        lvl * lvl * 0.65 +
        over6 * 18 +
        over6 * over6 * 3.2 +
        over12 * 28 +
        over12 * over12 * 4.5 +
        over20 * 80 +
        over20 * over20 * 10.5
    );
  }

  public debugIncrementLevel(): void {
    this.level = Math.min(MAX_RUN_LEVEL, this.level + 1);
    this.xpToNext = this.computeXpToNext(this.level);
    this.xp = this.level >= MAX_RUN_LEVEL ? this.xpToNext : 0;
  }

  public debugGrantWeapon(id: WeaponId, toMax = false): void {
    const def = WEAPON_DEFS[id];
    const curr = this.weaponRanks[id] ?? 0;
    const next = toMax ? def.maxRank : Math.min(def.maxRank, curr + 1);
    this.weaponRanks[id] = next;
    if (curr === 0) this.weaponCooldowns[id] = 0.15;
    if (toMax) {
      if (def.variants && def.variants.length > 0 && !this.weaponVariants[id]) {
        this.weaponVariants[id] = def.variants[0].id;
      }
      if (def.ultimates && def.ultimates.length > 0 && !this.weaponUltimates[id]) {
        const activeVar = this.weaponVariants[id]
          ? WEAPON_VARIANTS_MAP[this.weaponVariants[id]!]
          : undefined;
        const ultId = activeVar?.ultimateIds[0] ?? def.ultimates[0].id;
        this.weaponUltimates[id] = ultId;
      }
    } else {
      if (def.variantRank && next === def.variantRank && !this.weaponVariants[id]) {
        this.pendingEvolution = { weaponId: id, tier: 'variant' };
      } else if (next >= def.maxRank && !this.weaponUltimates[id]) {
        this.pendingUltimateWeapon = id;
        this.pendingEvolution = { weaponId: id, tier: 'ultimate' };
      }
    }
    this.arsenalDirty = true;
    this.showAlert(
      this.loc(`Octroi · ${def.shortName} Niv.${next}`, `Give · ${def.shortName} Lv.${next}`),
      1.8
    );
  }

  public debugGrantPassive(id: PassiveId): void {
    const def = PASSIVE_DEFS[id];
    const curr = this.passiveRanks[id] ?? 0;
    const next = Math.min(def.maxRank, curr + 1);
    if (next === curr) return;
    if (id === 'passive_extension') this.maxHp = Math.round(this.maxHp * 1.15 ** (next-curr));
    this.passiveRanks[id] = next;
    if (id === 'passive_hull') {
      const hpMult =
        (this.survivalSynHpApplied ? 1.4 : 1.0) *
        (this.offenseSynHpApplied ? 0.85 : 1.0) *
        (this.magnetSynHpApplied ? 0.9 : 1.0);
      const hpGain = Math.round(90 * hpMult * 1.15 ** (this.passiveRanks.passive_extension ?? 0));
      this.maxHp += hpGain;
      this.hp = Math.min(this.maxHp, this.hp + Math.round(hpGain * 0.5));
    }
    this.arsenalDirty = true;
    this.refreshArsenalCacheIfNeeded();
    this.showAlert(
      this.loc(`Octroi · ${def.shortName} Niv.${next}`, `Give · ${def.shortName} Lv.${next}`),
      1.8
    );
  }

  public debugFullHeal(): void {
    this.hp = this.maxHp;
    this.deathPhase = 'none';
    this.deathTimer = 0;
    this.invulnTimer = Math.max(this.invulnTimer, 0.8);
    this.showAlert(this.loc('Soin complet · 100% PV', 'Full Heal · 100% HP'), 1.6);
  }

  public debugSpawnBoss(): void {
    const bossKind = this.pickArenaBossKind();
    this.bossesSpawned++;
    const pos = this.pickOffscreenPosition(5.0, 10.0);
    this.spawnEnemyAt(bossKind, pos.x, pos.z, true, true);
    this.showAlert(
      this.loc(
        `${this.getBossDisplayName(bossKind)} en approche`,
        `${this.getBossDisplayName(bossKind)} approaching`
      ),
      3.0
    );
    this.distortionPulse = Math.max(this.distortionPulse, 0.9);
    gameAudio.playBossSpawn();
  }

  public debugTriggerSpecialWave(): void {
    const wave =
      SPECIAL_WAVES.find((w) => w.arenaId === this.config.arenaId) ?? SPECIAL_WAVES[0];
    const uniformKind = wave.kinds[Math.floor(this.rng() * wave.kinds.length)];
    const count = 18;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const r = this.getOffscreenEdgeDist(ang) + 4.0 + this.rng() * 6.0;
      let wx = this.playerX + Math.cos(ang) * r;
      let wz = this.playerZ + Math.sin(ang) * r;
      if (this.isPositionBlockedByArena(wx, wz, 1.4)) {
        const valid = this.pickOffscreenPosition(4.0, 10.0);
        wx = valid.x;
        wz = valid.z;
      }
      this.spawnEnemyAt(uniformKind, wx, wz, i % 5 === 0, false, {
        waveTintHex: wave.tintHex,
        waveHpMult: wave.hpMult,
        waveSpeedMult: wave.speedMult,
      });
    }
    this.activeWaveLabel = wave.label;
    this.activeWaveTimer = 6.5;
  }

  public debugClearEnemies(): void {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (i < 24) this.spawnShards(e.x, 0.8, e.z, 'clay', 2, 0.8);
    }
    this.enemies.length = 0;
    this.trailHitCooldowns.clear();
    this.navSteerCache.clear();
    this.projectiles = this.projectiles.filter(
      (p) => p.kind !== 'enemy_orb' && p.kind !== 'enemy_lob' && p.kind !== 'enemy_arrow'
    );
    this.showAlert(this.loc('Arène nettoyée', 'Arena cleared'), 1.6);
  }

  private showAlert(msg: string, duration = 2.0): void {
    this.alertMessage = msg;
    this.alertTimer = duration;
  }

  public setCoopLevelUpShield(active: boolean): void {
    this.coopLevelUpShield = Boolean(this.config.coop && active);
    if (this.coopLevelUpShield) {
      this.clearKeys();
      this.endPointer();
    }
    this.coopStatus =
      this.coopGhostTimer > 0 ? 'ghost' : this.coopLevelUpShield ? 'shield' : 'alive';
    if (this.coopSession) {
      this.coopSendAcc = 99;
    }
  }

  public getRemotePlayers(): readonly RemotePlayerState[] {
    if (!this.coopSession) {
      this.coopRemotesScratch.length = 0;
      return this.coopRemotesScratch;
    }
    return this.coopRemotesScratch;
  }

  public getCoopTetherLinks(): readonly TetherLinkVisual[] {
    return this.coopTetherLinksScratch;
  }

  public getLocalCoopStatus(): CoopPlayerStatus {
    return this.coopStatus;
  }

  public getCoopActivePlayerCount(): number {
    const coop = this.config.coop;
    if (!coop) return 1;
    let connectedRemotes = 0;
    for (let i = 0; i < this.coopRemotesScratch.length; i++) {
      if (this.coopRemotesScratch[i].connected) connectedRemotes++;
    }
    const liveCount = 1 + connectedRemotes;
    return this.coopGraceSec > 0 ? Math.max(coop.initialPlayerCount, liveCount) : liveCount;
  }

  public getCoopDifficultyMult(): number {
    if (!this.config.coop) return 1;
    const n = this.getCoopActivePlayerCount();
    return 1 + 0.5 * Math.max(0, n - 1);
  }

  public disposeCoopSession(): void {
    this.coopHostMapStyleId = null;
    if (this.coopSession) {
      if (this.config.coop?.isHost) {
        this.coopSession.sendHostSignal({
          runState: 'ended',
          seed: this.config.coop.seed,
          arenaId: this.config.arenaId,
          mapStyleId: this.config.mapStyleId ?? 'default',
          elapsedSec: this.elapsedSec,
        });
      }
      this.coopSession.disconnect();
      this.coopSession = null;
    }
    this.coopRemotesScratch.length = 0;
    this.coopTetherLinksScratch.length = 0;
    this.coopTetherStrength = 0;
    this.coopLinkedCount = 0;
  }

  private updateCoopSession(dt: number): void {
    const coop = this.config.coop;
    const session = this.coopSession;
    if (!coop || !session) return;

    if (this.coopGraceSec > 0) {
      this.coopGraceSec = Math.max(0, this.coopGraceSec - dt);
    }

    const nowMs = Date.now();
    const remotesList = session.getRemotePlayers(10_000, this.peerBuffer);
    this.coopRemotesScratch.length = 0;

    for (let i = 0; i < remotesList.length; i++) {
      const remote = remotesList[i];
      if (remote.inLobby) continue;
      const ageSec = Math.max(0, (nowMs - remote.lastPacketAtMs) / 1000);
      remote.connected = ageSec < 8.5;
      if (!remote.connected) continue;

      // Adaptive per-peer playout delay driven by live transport type & measured packet jitter:
      // Direct WebRTC P2P / BroadcastChannel -> ~24-44ms; TurboWarp Relay -> ~54-95ms (down from hardcoded 115ms + 74ms lag)
      const isDirect = remote.netTransport === 'p2p' || remote.netTransport === 'bc';
      const avgIntMs = remote.avgPacketIntervalMs ?? (isDirect ? 34 : 108);
      const jitterMs = remote.netJitterMs ?? (isDirect ? 5 : 16);
      const playoutDelayMs = isDirect
        ? Math.max(22, Math.min(46, avgIntMs * 0.8 + jitterMs * 1.35))
        : Math.max(52, Math.min(95, avgIntMs * 0.68 + jitterMs * 1.15));

      // Buffered cubic Hermite interpolation over actual packet interval + velocity-damped extrapolation
      const minIntSec = isDirect ? 0.016 : 0.05;
      const pktDtSec = Math.max(
        minIntSec,
        Math.min(0.32, (remote.lastPacketAtMs - remote.prevPacketAtMs) / 1000)
      );
      const renderClockMs = nowMs - playoutDelayMs;
      const uRaw = (renderClockMs - remote.prevPacketAtMs) / (pktDtSec * 1000);

      let targetX: number;
      let targetZ: number;
      if (uRaw <= 1.0) {
        const u = Math.max(0, Math.min(1, uRaw));
        const u2 = u * u;
        const u3 = u2 * u;
        const h00 = 2 * u3 - 3 * u2 + 1;
        const h10 = u3 - 2 * u2 + u;
        const h01 = -2 * u3 + 3 * u2;
        const h11 = u3 - u2;
        targetX =
          h00 * remote.prevX +
          h10 * remote.prevVx * pktDtSec +
          h01 * remote.x +
          h11 * remote.vx * pktDtSec;
        targetZ =
          h00 * remote.prevZ +
          h10 * remote.prevVz * pktDtSec +
          h01 * remote.z +
          h11 * remote.vz * pktDtSec;
      } else {
        // Gentle velocity-damped extrapolation capped tight so packets never cause hops
        const maxExtra = isDirect ? 0.085 : 0.115;
        const extraSec = Math.min(maxExtra, (renderClockMs - remote.lastPacketAtMs) / 1000);
        const damp = Math.exp(-extraSec * (isDirect ? 5.5 : 4.5));
        targetX = remote.x + remote.vx * extraSec * damp;
        targetZ = remote.z + remote.vz * extraSec * damp;
      }

      const dx = targetX - remote.renderX;
      const dz = targetZ - remote.renderZ;
      const jumpSq = dx * dx + dz * dz;
      if (jumpSq > 16 * 16) {
        remote.renderX = targetX;
        remote.renderZ = targetZ;
        remote.errX = 0;
        remote.errZ = 0;
        remote.smoothVx = remote.vx;
        remote.smoothVz = remote.vz;
      } else {
        // Snappy critically-damped tracking (eliminates the ~74ms phase lag of the old 13.5 filter)
        const followRate = isDirect ? 28.0 : 21.0;
        const followAlpha = 1 - Math.exp(-followRate * dt);
        remote.renderX += dx * followAlpha;
        remote.renderZ += dz * followAlpha;
        remote.smoothVx += (remote.vx - remote.smoothVx) * followAlpha;
        remote.smoothVz += (remote.vz - remote.smoothVz) * followAlpha;
      }

      const headAlpha = 1 - Math.exp(-(isDirect ? 22.0 : 16.0) * dt);
      let hDiff = remote.heading - remote.renderHeading;
      while (hDiff > Math.PI) hDiff -= Math.PI * 2;
      while (hDiff < -Math.PI) hDiff += Math.PI * 2;
      remote.renderHeading += hDiff * headAlpha;
      this.coopRemotesScratch.push(remote);
    }

    // Build Prim's Minimum Spanning Tree (MST) Resonance Chain across living/shield cubes within 18m
    this.coopTetherLinksScratch.length = 0;
    this.coopTetherNodesScratch.length = 0;

    if (this.coopStatus !== 'ghost') {
      this.coopTetherNodesScratch.push({
        slot: coop.slot,
        x: this.playerX,
        z: this.playerZ,
        colorHex: getEnergyColorDef(this.config.energyColorId).palette.primaryHex,
      });
    }
    for (let i = 0; i < this.coopRemotesScratch.length; i++) {
      const r = this.coopRemotesScratch[i];
      if (!r.connected || r.status === 'ghost') continue;
      this.coopTetherNodesScratch.push({
        slot: r.slot,
        x: r.renderX,
        z: r.renderZ,
        colorHex: getEnergyColorDef(r.energyColorId).palette.primaryHex,
      });
    }

    const nNodes = this.coopTetherNodesScratch.length;
    const TETHER_MAX_DIST = 18.0;
    const TETHER_MAX_DIST_SQ = TETHER_MAX_DIST * TETHER_MAX_DIST;
    const TETHER_PEAK_DIST = 4.2;

    this.coopTetherStrength = 0;
    this.coopLinkedCount = 0;

    if (nNodes >= 2) {
      for (let i = 0; i < nNodes; i++) {
        this.coopInTreeScratch[i] = false;
        this.coopMinDistScratch[i] = Infinity;
        this.coopParentScratch[i] = -1;
      }

      for (let start = 0; start < nNodes; start++) {
        if (this.coopInTreeScratch[start]) continue;
        this.coopMinDistScratch[start] = 0;

        for (let iter = 0; iter < nNodes; iter++) {
          let u = -1;
          let bestD = Infinity;
          for (let v = 0; v < nNodes; v++) {
            if (!this.coopInTreeScratch[v] && this.coopMinDistScratch[v] < bestD) {
              bestD = this.coopMinDistScratch[v];
              u = v;
            }
          }
          if (u === -1 || bestD > TETHER_MAX_DIST_SQ) break;
          this.coopInTreeScratch[u] = true;

          const p = this.coopParentScratch[u];
          if (p !== -1) {
            const nodeA = this.coopTetherNodesScratch[p];
            const nodeB = this.coopTetherNodesScratch[u];
            const dist = Math.sqrt(bestD);
            const strength = Math.max(
              0.08,
              Math.min(1, 1 - (dist - TETHER_PEAK_DIST) / (TETHER_MAX_DIST - TETHER_PEAK_DIST))
            );
            this.coopTetherLinksScratch.push({
              slotA: nodeA.slot,
              slotB: nodeB.slot,
              x1: nodeA.x,
              z1: nodeA.z,
              x2: nodeB.x,
              z2: nodeB.z,
              colorHexA: nodeA.colorHex,
              colorHexB: nodeB.colorHex,
              strength,
            });
            if (nodeA.slot === coop.slot || nodeB.slot === coop.slot) {
              this.coopLinkedCount++;
              if (strength > this.coopTetherStrength) {
                this.coopTetherStrength = strength;
              }
            }
          }

          const nu = this.coopTetherNodesScratch[u];
          for (let v = 0; v < nNodes; v++) {
            if (this.coopInTreeScratch[v]) continue;
            const nv = this.coopTetherNodesScratch[v];
            const dSq = (nv.x - nu.x) ** 2 + (nv.z - nu.z) ** 2;
            if (dSq <= TETHER_MAX_DIST_SQ && dSq < this.coopMinDistScratch[v]) {
              this.coopMinDistScratch[v] = dSq;
              this.coopParentScratch[v] = u;
            }
          }
        }
      }
    }

    // Active Resonance tether micro-damage & sparks against enemies cutting across linked beams
    if (this.coopTetherLinksScratch.length > 0 && this.coopStatus !== 'ghost') {
      this.coopTetherDmgTick -= dt;
      if (this.coopTetherDmgTick <= 0) {
        this.coopTetherDmgTick = 0.35;
        const localSlot = coop.slot;
        for (let l = 0; l < this.coopTetherLinksScratch.length; l++) {
          const link = this.coopTetherLinksScratch[l];
          if (link.slotA !== localSlot && link.slotB !== localSlot) continue;
          const sx = link.x2 - link.x1;
          const sz = link.z2 - link.z1;
          const lenSq = sx * sx + sz * sz;
          if (lenSq < 0.25) continue;
          const hitDmg = Math.max(4, Math.round((8 + this.level * 1.4) * (0.6 + link.strength * 0.9)));
          const midX = (link.x1 + link.x2) * 0.5;
          const midZ = (link.z1 + link.z2) * 0.5;
          const queryR = Math.sqrt(lenSq) * 0.5 + 1.8;
          const near = this.grid.queryRadius(midX, midZ, queryR, this.resonanceScratchBuf);
          for (let ei = 0; ei < near.length; ei++) {
            const en = near[ei];
            if (en.hp <= 0) continue;
            const tProj = Math.max(0, Math.min(1, ((en.x - link.x1) * sx + (en.z - link.z1) * sz) / lenSq));
            const px = link.x1 + sx * tProj;
            const pz = link.z1 + sz * tProj;
            const dSq = (en.x - px) ** 2 + (en.z - pz) ** 2;
            const hitR = en.radius + 0.95;
            if (dSq <= hitR * hitR) {
              this.damageEnemy(en, hitDmg, false);
              en.flashTimer = Math.max(en.flashTimer, 0.08);
            }
          }
        }
      }
    }

    // Tighter adaptive telemetry cadence: 25ms (~40 Hz) over direct WebRTC P2P / BroadcastChannel,
    // 100ms (~10 Hz) on TurboWarp Cloud Relay, with immediate flush on combat events (fire / kill / dodge).
    const hasDirect = session.hasDirectPeer();
    const targetSendInterval = hasDirect ? 0.025 : 0.100;
    const shiftActive = this.shiftSeconds > 0;
    const hasUrgentCombatEvent =
      this.coopFireSeq !== this.coopLastSentFireSeq ||
      this.coopKillSeq !== this.coopLastSentKillSeq ||
      (shiftActive && !this.coopLastSentShiftActive) ||
      this.pendingBossDmgDelta > 0;

    this.coopSendAcc += dt;
    if (this.coopSendAcc >= targetSendInterval || (hasUrgentCombatEvent && this.coopSendAcc >= 0.025)) {
      this.coopSendAcc = 0;
      this.coopLastSentFireSeq = this.coopFireSeq;
      this.coopLastSentKillSeq = this.coopKillSeq;
      this.coopLastSentShiftActive = shiftActive;
      const hpPct = this.maxHp > 0 ? Math.max(0, Math.min(99, (this.hp / this.maxHp) * 100)) : 0;
      session.sendLocalState(
        {
          slot: coop.slot,
          pseudo: coop.pseudo,
          x: this.playerX,
          z: this.playerZ,
          vx: this.playerVx * this.networkSpeed,
          vz: this.playerVz * this.networkSpeed,
          heading: this.playerHeading,
          level: this.level,
          hpPct,
          status: this.coopStatus,
          ghostRemainSec: this.coopGhostTimer,
          tesseractColorId: this.config.tesseractColorId,
          energyColorId: this.config.energyColorId,
          tesseractMaterialId: this.config.tesseractMaterialId,
          enchantEnabled: this.config.enchantEnabled,
          enchantColorId: this.config.enchantColorId,
          accountLevel: this.level,
          shiftSeconds: this.shiftSeconds,
          events: this.recentShots,
          lastWeaponId: this.coopLastWeaponId,
          lastWeaponRank: this.coopLastWeaponRank,
          lastWeaponTier: this.coopLastWeaponTier,
          fireSeq: this.coopFireSeq,
          fireAngle: this.coopFireAngle,
          fireTargetDist: this.coopFireTargetDist,
          secondWeaponId: this.coopSecondWeaponId,
          secondWeaponRank: this.coopSecondWeaponRank,
          secondFireSeq: this.coopSecondFireSeq,
          secondFireAngle: this.coopSecondFireAngle,
          orbitRank: this.weaponRanks.orbit ?? 0,
          shieldRank: this.weaponRanks.scythe ?? 0,
          auraRank: this.weaponRanks.quake ?? 0,
          pendulumRank: this.weaponRanks.pendulum ?? 0,
          minkowskiRank: this.weaponRanks.minkowski ?? 0,
          inLobby: false,
          lobbyReady: false,
          bossDmgSeq: this.pendingBossDmgSeq,
          bossDmgDelta: this.pendingBossDmgDelta,
          bossDmgTargetSyncId: this.pendingBossDmgTargetSyncId,
          killSyncId1: this.lastKilledEnemySyncId1,
          killSyncId2: this.lastKilledEnemySyncId2,
          killSeq: this.coopKillSeq,
          killX: this.coopKillX,
          killZ: this.coopKillZ,
          killTier: this.coopKillTier,
        },
        hasUrgentCombatEvent
      );
      // Reset accumulated boss damage delta after broadcast
      this.pendingBossDmgDelta = 0;
    }

    if (coop.isHost) {
      this.coopHostSyncAcc += dt;
      const hostHasBoss = this.enemies.some((en) => en.isBoss && en.hp > 0) || this.recentDeadBossStates.length > 0;
      const hostSyncCadence = hostHasBoss
        ? hasDirect
          ? 0.05
          : 0.20
        : this.enemies.length
          ? hasDirect
            ? 0.075
            : 0.30
          : hasDirect
            ? 0.45
            : 1.25;
      if (this.coopHostSyncAcc >= hostSyncCadence) {
        this.coopHostSyncAcc = 0;
        const bosses = this.buildHostBossStates();
        const enemySampleCap = hasDirect ? 24 : 9;
        session.sendHostSignal({
          runState: 'in_game',
          seed: coop.seed,
          arenaId: this.config.arenaId,
          mapStyleId: this.config.mapStyleId ?? 'default',
          elapsedSec: this.elapsedSec,
          weatherKind: this.atmosphericEventKind,
          weatherRemainSec: this.atmosphericEventRemaining,
          bosses,
          enemies: this.enemyCorrections.sample(this.enemies, enemySampleCap),
        });
      }
    }
  }

  public buildHostBossStates(): CoopHostBossState[] {
    const list: CoopHostBossState[] = [];
    for (let i = 0; i < this.enemies.length && list.length < 3; i++) {
      const e = this.enemies[i];
      if (e.isBoss && !e.isDecoy && e.hp > 0) {
        list.push({
          syncId: e.syncId || e.id,
          kind: e.kind,
          x: e.x,
          z: e.z,
          hpPermille: Math.max(1, Math.min(1000, Math.round((e.hp / Math.max(1, e.maxHp)) * 1000))),
          phase: (e.bossPhaseIdx ?? 0) + 1,
          attackKind: e.bossAttackKind ?? 0,
          attackSeq: e.bossAttackSeq ?? 0,
          invuln: Boolean(e.invulnTimer && e.invulnTimer > 0),
          dirRad: e.bossDirRad ?? 0,
          modifier: e.modifier,
        });
      }
    }
    // Include recent boss death tombstones (hpPermille = 0) so Guests kill the boss on the exact same beat
    for (let i = this.recentDeadBossStates.length - 1; i >= 0; i--) {
      const entry = this.recentDeadBossStates[i];
      if (list.length < 3) {
        list.push(entry.state);
      }
      entry.sendsLeft--;
      if (entry.sendsLeft <= 0) {
        this.recentDeadBossStates.splice(i, 1);
      }
    }
    return list;
  }

  private replayHostBossAttack(boss: Enemy, attackKind: number, dirRad: number): void {
    const len = 80;
    const muzzle = boss.radius + 0.58;
    const pushLaser = (ang: number, life: number, pattern: 'sweep' | 'cross' | 'twin_pincer' | 'burst_rail', opts: {
      sweepRate?: number;
      beamAngularVel?: number;
      beamDuration?: number;
      beamWidth?: number;
    }) => {
      const sx = boss.x + Math.cos(ang) * muzzle;
      const sz = boss.z + Math.sin(ang) * muzzle;
      this.zones.push({
        id: this.nextId++,
        kind: 'enemy_laser_telegraph',
        x: sx,
        z: sz,
        tx: sx + Math.cos(ang) * len,
        tz: sz + Math.sin(ang) * len,
        radius: 1.4,
        damagePerTick: boss.damage * 1.15,
        life,
        maxLife: life,
        lockDuration: 1.0,
        sourceY: this.getEnemyEmitterHeight(boss),
        tickTimer: 99,
        isAwakened: true,
        sourceEnemyId: boss.id,
        dirAngle: ang,
        beamLen: len,
        laserPattern: pattern,
        sweepRate: opts.sweepRate,
        beamAngularVel: opts.beamAngularVel,
        beamDuration: opts.beamDuration,
        beamWidth: opts.beamWidth,
      });
    };

    if (attackKind === 1) {
      // Synchronized Boss Signature Slam / Faction Telegraph
      if (boss.kind === 'boss_mirage' || boss.kind === 'boss_sirocco') {
        const fireAng = dirRad;
        for (let a = -1; a <= 1; a++) {
          const ang = fireAng + a * 0.36;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'enemy_arrow',
            attackerId: boss.id,
            x: boss.x,
            z: boss.z,
            y: this.getEnemyEmitterHeight(boss),
            vy: 0,
            vx: Math.cos(ang) * 8.4,
            vz: Math.sin(ang) * 8.4,
            radius: 0.56,
            damage: Math.max(9, Math.round(boss.damage * 1.05)),
            pierce: 1,
            bouncesLeft: 0,
            life: 5.2,
            maxLife: 5.2,
            spin: ang,
            isAwakened: true,
            homingPlayer: true,
            homingTurnRate: 0.62,
            arrowPassedPlayer: false,
            hitIds: this.acquireHitSet(),
          });
        }
      }
      this.zones.push({
        id: this.nextId++,
        kind: 'boss_slam_telegraph',
        x: boss.kind === 'boss_seraph' ? this.playerX : boss.x,
        z: boss.kind === 'boss_seraph' ? this.playerZ : boss.z,
        tx: boss.kind === 'boss_seraph' ? this.playerX : boss.x,
        tz: boss.kind === 'boss_seraph' ? this.playerZ : boss.z,
        radius: Math.max(6.2, boss.radius * 3.1),
        innerSafeRadius: boss.kind === 'boss_eclipse' ? 6.2 : undefined,
        damagePerTick: boss.damage * 1.35,
        life: 1.55,
        maxLife: 1.55,
        tickTimer: 99,
        isAwakened: true,
        isDevastating: true,
      });
    } else if (attackKind === 2) {
      // Twin sweep lasers
      for (let s = 0; s < 2; s++) {
        const sign = s === 0 ? 1 : -1;
        pushLaser(dirRad + sign * 0.72, 1.75, 'sweep', {
          beamAngularVel: ((-sign * 1.15) / 2.5) * 0.335,
          beamDuration: 2.05,
          beamWidth: 0.72,
        });
      }
    } else if (attackKind === 3) {
      // 6-ray cross lasers
      for (let r = 0; r < 6; r++) {
        pushLaser(dirRad + (r / 6) * Math.PI * 2, 1.85, 'cross', {
          sweepRate: (0.24 / 2.5) * 0.335,
          beamDuration: 0.42,
          beamWidth: 0.64,
        });
      }
    } else if (attackKind === 4) {
      // Twin pincer
      for (const spread of [0.62, 0.3]) {
        pushLaser(dirRad + spread, 1.8, 'twin_pincer', {
          sweepRate: ((-spread * 0.5) / 2.5) * 0.335,
          beamDuration: 0.36,
          beamWidth: 0.66,
        });
        pushLaser(dirRad - spread, 1.8, 'twin_pincer', {
          sweepRate: ((spread * 0.5) / 2.5) * 0.335,
          beamDuration: 0.36,
          beamWidth: 0.66,
        });
      }
    } else if (attackKind === 5) {
      // Burst rail fan
      const fanCount = this.bossesDefeated > 0 ? 5 : 3;
      for (let f = 0; f < fanCount; f++) {
        const offset = (f - (fanCount - 1) / 2) * 0.32;
        pushLaser(dirRad + offset, 1.6, 'burst_rail', {
          beamDuration: 0.28,
          beamWidth: 0.62,
        });
      }
    }
  }

  public reconcileHostSignalAsGuest(signal: CoopHostSignal): void {
    if (this.config.coop && signal.seed !== this.config.coop.seed) return;
    this.coopLastHostSignalMs = Date.now();
    if (signal.mapStyleId) {
      this.coopHostMapStyleId = signal.mapStyleId;
    }

    // Sync weather event strictly from Host when present (binary P2P packet)
    if (signal.weatherKind !== undefined) {
      if (signal.weatherKind === null) {
        if (this.atmosphericEventKind !== null && this.atmosphericEventRemaining < 26) {
          this.atmosphericEventKind = null;
          this.atmosphericEventRemaining = 0;
          this.atmosphericEventBlend = 0;
        }
      } else if (this.atmosphericEventKind !== signal.weatherKind) {
        this.atmosphericEventKind = signal.weatherKind;
        this.lastAtmosphericEventKind = signal.weatherKind;
        this.atmosphericEventDuration = 30;
        this.atmosphericEventRemaining = Math.max(1, Math.min(30, signal.weatherRemainSec || 30));
        this.atmosphericEventBlend = 0.2;
        this.atmosphericStormBoltTimer = 1.4;
      } else if (signal.weatherRemainSec !== undefined) {
        const rem = Math.max(0, Math.min(30, signal.weatherRemainSec));
        if (Math.abs(this.atmosphericEventRemaining - rem) > 2.5) {
          this.atmosphericEventRemaining = rem;
        }
      }
    }

    if (signal.enemies) this.enemyCorrections.accept(signal.enemies);
    const hostBosses = signal.bosses ?? [];

    const matchedIds = new Set<number>();
    const resolvedByIdx = new Map<number, Enemy>();

    // Pass 1: Exact syncId match (modulo 100k for relay compatibility) before any fallback adoption
    for (let bi = 0; bi < hostBosses.length; bi++) {
      const bState = hostBosses[bi];
      if (!isBossKind(bState.kind)) continue;
      const exact = this.enemies.find(
        (e) =>
          e.isBoss &&
          !e.isDecoy &&
          e.hp > 0 &&
          !matchedIds.has(e.id) &&
          (e.syncId ?? e.id) % 100000 === bState.syncId % 100000
      );
      if (exact) {
        matchedIds.add(exact.id);
        resolvedByIdx.set(bi, exact);
      }
    }

    // Pass 2: Handle tombstones, fallback adoption, spawns, and full state + modifier sync
    for (let bi = 0; bi < hostBosses.length; bi++) {
      const bState = hostBosses[bi];
      if (!isBossKind(bState.kind)) continue;
      let localBoss = resolvedByIdx.get(bi);

      // Handle authoritative Host boss death tombstone
      if (bState.hpPermille <= 0) {
        if (localBoss) {
          localBoss.hp = 0;
          this.handleEnemyKilled(localBoss);
          const deadIdx = this.enemies.indexOf(localBoss);
          if (deadIdx >= 0) this.enemies.splice(deadIdx, 1);
        }
        continue;
      }

      // Fallback adoption only for live bosses not already matched by exact syncId
      if (!localBoss) {
        localBoss =
          this.enemies.find(
            (e) => e.isBoss && !e.isDecoy && e.hp > 0 && !matchedIds.has(e.id) && e.kind === bState.kind
          ) ??
          this.enemies.find((e) => e.isBoss && !e.isDecoy && e.hp > 0 && !matchedIds.has(e.id));
        if (localBoss) {
          matchedIds.add(localBoss.id);
        }
      }

      // If Guest has no matching live boss yet, spawn the exact Host boss with exact Host modifier
      if (!localBoss) {
        if (this.getActiveRealBossCount() >= MAX_SIMULTANEOUS_BOSSES) {
          continue;
        }
        const spawned = this.spawnEnemyAt(bState.kind, bState.x, bState.z, true, true, {
          forcedModifier: bState.modifier,
          disableRandomModifier: true,
        });
        if (spawned) {
          spawned.syncId = bState.syncId;
          spawned.coopUnseenTicks = 0;
          spawned.bossAttackSeq = bState.attackSeq;
          spawned.bossAttackKind = bState.attackKind;
          spawned.bossDirRad = bState.dirRad;
          this.showAlert(
            this.loc(
              `${this.getBossDisplayName(bState.kind)} en approche`,
              `${this.getBossDisplayName(bState.kind)} approaching`
            ),
            2.6
          );
          this.distortionPulse = Math.max(this.distortionPulse, 0.85);
          gameAudio.playBossSpawn();
          matchedIds.add(spawned.id);
        }
        continue;
      }

      localBoss.coopUnseenTicks = 0;
      localBoss.syncId = bState.syncId;
      if (localBoss.kind !== bState.kind) {
        // Host boss species takes strict priority so all clients fight the exact same Colossus
        localBoss.kind = bState.kind;
      }
      if (localBoss.modifier !== bState.modifier) {
        localBoss.modifier = bState.modifier;
      }
      const dx = bState.x - localBoss.x;
      const dz = bState.z - localBoss.z;
      if (dx * dx + dz * dz > 20.25) {
        // Hard snap if boss drifted >4.5m so bosses stay tightly locked on the same spot
        localBoss.x = bState.x;
        localBoss.z = bState.z;
        localBoss.netDx = 0;
        localBoss.netDz = 0;
      } else {
        localBoss.netDx = dx;
        localBoss.netDz = dz;
      }
      localBoss.bossDirRad = bState.dirRad;
      const targetHp = Math.round((bState.hpPermille / 1000) * localBoss.maxHp);
      if (Math.abs(localBoss.hp - targetHp) > localBoss.maxHp * 0.02) {
        localBoss.hp = targetHp;
      }
      localBoss.bossPhaseIdx = Math.max(0, bState.phase - 1);
      if (bState.invuln) {
        localBoss.invulnTimer = Math.max(localBoss.invulnTimer ?? 0, 0.35);
      }
      if (bState.attackSeq !== (localBoss.bossAttackSeq ?? 0) && bState.attackKind > 0) {
        localBoss.bossAttackSeq = bState.attackSeq;
        localBoss.bossAttackKind = bState.attackKind;
        this.replayHostBossAttack(localBoss, bState.attackKind, bState.dirRad);
      } else {
        localBoss.bossAttackKind = bState.attackKind;
        localBoss.bossAttackSeq = bState.attackSeq;
      }
    }

    // Pass 3: Prune any phantom local non-decoy boss missing from Host's authoritative list for 2 consecutive ticks
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.isBoss || e.isDecoy || e.hp <= 0 || matchedIds.has(e.id)) continue;
      e.coopUnseenTicks = (e.coopUnseenTicks ?? 0) + 1;
      if (e.coopUnseenTicks >= 2) {
        this.enemies.splice(i, 1);
      }
    }
  }

  public applyRemoteEnemyKills(syncId1: number, syncId2: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if ((e.syncId && (e.syncId === syncId1 || (syncId2 > 0 && e.syncId === syncId2))) || (e.id === syncId1 || (syncId2 > 0 && e.id === syncId2))) {
        if (!e.isBoss) {
          this.handleEnemyKilled(e);
          this.enemies.splice(i, 1);
        }
      }
    }
  }

  public applyRemoteBossDamageAsHost(syncId: number, dmgDelta: number, _remoteSlot: number): void {
    const modTarget = syncId % 100_000;
    const boss = this.enemies.find(
      (e) =>
        e.isBoss &&
        (e.syncId === syncId || e.id === syncId || (e.syncId ?? e.id) % 100_000 === modTarget)
    );
    if (boss && boss.hp > 0) {
      boss.hp = Math.max(0, boss.hp - dmgDelta);
      boss.flashTimer = 0.12;
      this.critPopups.push({
        id: this.nextId++,
        x: boss.x + (this.rng() - 0.5) * 1.5,
        y: 2.2,
        z: boss.z + (this.rng() - 0.5) * 1.5,
        value: Math.round(dmgDelta),
        life: 0.55,
        maxLife: 0.55,
      });
      if (boss.hp <= 0) {
        this.handleEnemyKilled(boss);
        const idx = this.enemies.indexOf(boss);
        if (idx >= 0) this.enemies.splice(idx, 1);
      }
    }
  }

  private remoteImpact(x:number,z:number,radius:number) {
    this.rings.push({id:this.nextId++,x,z,radius:0.2,maxRadius:radius,life:0.3,maxLife:0.3,tone:'player'});
  }

  private spawnRemoteWeaponVisual(evt:CoopRemoteFireEvent) {
    const engine=this;
    renderRemoteCast.call({
      zones:this.zones,rings:this.rings,projectiles:this.projectiles,beams:this.beams,
      whipSlashes:this.whipSlashes,focus:this.focus,solarBeam:this.solarBeam,kaleideod:this.kaleideod,barrier3d:this.barrier3d,config:this.config,
      playerX:this.playerX,playerZ:this.playerZ,frustumHalfH:this.frustumHalfH,
      columnRayScratch:this.columnRayScratch,arenaSeed:this.arenaSeed,
      get nextId(){return engine.nextId},set nextId(value){engine.nextId=value},
      acquireHitSet:()=>this.acquireHitSet()
    },evt);
  }

  step(
    rawDt: number,
    viewportAspect = 1.6
  ): { leveledUp: boolean; levelsGained: number; gameOver: boolean } {
    const realDt = Math.min(0.05, Math.max(0.001, rawDt));
    // Esquive 4D NEVER freezes or cuts teammates in multiplayer: everyone stays at 1.0x simulation speed,
    // while remote dodgers display a stylish 1000ms delayed electric zap ghost in the renderer!
    this.networkSpeed = 1;
    let dt = realDt;
    if (this.hitStopTimer > 0 && !this.config.coop && !this.coopSession && this.deathPhase === 'none') {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - realDt);
      dt = realDt * 0.08;
    }
    this.lastViewportAspect = viewportAspect;

    // Progressive zoom-out: starts at 100%, zooms out smoothly by 5% per minute down to a 40% floor (at 12:00+)
    const zoomPctFloat = Math.max(40, 100 - (this.elapsedSec / 60) * 5);
    const zoomScale = zoomPctFloat / 100;
    const BASE_FRUSTUM_HALF_H = 14.5;
    const mobileCompensation = viewportAspect < 1.05 ? (1.05 - viewportAspect) * 11.5 : 0;
    const ultrawideBalance = viewportAspect > 2.05 ? Math.min(3.5, (viewportAspect - 2.05) * 2.8) : 0;
    this.frustumHalfH = BASE_FRUSTUM_HALF_H / zoomScale + mobileCompensation + ultrawideBalance;

    // Spectacular 0 HP Tesseract Destruction Sequence:
    // 0.0-0.55s: Dramatic time freeze + zoom + impact ring
    // 0.55-1.35s: Hyperdimensional spasm + live crackling arcs & glowing sparks
    // 1.35-2.65s: Visible multi-ring prismatic detonation -> pure white peak -> smooth dissolve to Game Over
    if (this.deathPhase !== 'none') {
      this.deathTimer += dt;
      if (this.deathPhase === 'freeze') {
        this.screenShake = Math.max(0, this.screenShake - dt * 10);
        this.distortionPulse = Math.max(0.24, this.distortionPulse - dt * 0.45);
        this.deathFlashAlpha = 0;
        this.updateEffects(dt);
        if (this.deathTimer >= 0.55) {
          this.deathPhase = 'spasm';
          this.deathSpasmArcTimer = 0;
          gameAudio.playDeathSpasm();
        }
      } else if (this.deathPhase === 'spasm') {
        const spasmProg = Math.min(1, (this.deathTimer - 0.55) / 0.8);
        this.screenShake = 3.2 + spasmProg * 7.8;
        this.distortionPulse = 0.5 + spasmProg * 0.95;
        this.deathFlashAlpha = spasmProg > 0.84 ? ((spasmProg - 0.84) / 0.16) * 0.30 : 0;
        // Blazing white 3D spikes + smoothly tapered electric arcs with glowing plasma end orbs
        this.deathSpasmArcTimer -= dt;
        if (this.deathSpasmArcTimer <= 0) {
          this.deathSpasmArcTimer = 0.075;
          const arcCount = spasmProg > 0.45 ? 3 : 2;
          for (let a = 0; a < arcCount; a++) {
            const ang = this.rng() * Math.PI * 2;
            const dist = 4.2 + spasmProg * 5.8 + this.rng() * 2.4;
            this.beams.push({
              id: this.nextId++,
              x1: this.playerX,
              z1: this.playerZ,
              x2: this.playerX + Math.cos(ang) * dist,
              z2: this.playerZ + Math.sin(ang) * dist,
              y1: 1.28,
              y2: 0.35 + this.rng() * 0.65,
              width: 0.24 + spasmProg * 0.24,
              life: 0.16,
              maxLife: 0.16,
              kind: 'arc',
            });
          }
          this.spawnShards(this.playerX, 1.28, this.playerZ, 'ember', 3, 0.72);
          this.spawnShards(this.playerX, 1.28, this.playerZ, 'gold', 3, 0.68);
        }
        this.updateEffects(dt);
        if (this.deathTimer >= 1.35) {
          this.deathPhase = 'flash';
          if (!this.deathDetonated) {
            this.deathDetonated = true;
            gameAudio.playDeathDetonation();
            // Vaporize all enemies & hostile attacks into luminous embers!
            for (let i = 0; i < Math.min(36, this.enemies.length); i++) {
              const en = this.enemies[i];
              this.spawnShards(en.x, en.radius * 0.8, en.z, 'ember', 4, 1.05);
            }
            this.enemies.length = 0;
            this.enemyById.clear();
            this.trailHitCooldowns.clear();
            this.enemyLaserHitCooldowns.clear();
            this.hpLossWindowEvents.length = 0;
            this.lastBreathCooldown = 0;
            this.minkowskiBoltIds.clear();
            this.navSteerCache.clear();
            for (let pi = 0; pi < this.projectiles.length; pi++) {
              this.releaseHitSet(this.projectiles[pi].hitIds);
            }
            this.projectiles.length = 0;
            this.pendingFamiliarShots.length = 0;
            this.focus.clear();
            this.solarBeam.clear();
            this.kaleideod.clear();
            this.barrier3d.clear();
            this.zones.length = 0;
            this.beams.length = 0;
            // Multi-layered colossal prismatic detonation rings + 3D dome
            this.rings.push(
              {
                id: this.nextId++,
                x: this.playerX,
                z: this.playerZ,
                radius: 0.6,
                maxRadius: 28,
                life: 0.45,
                maxLife: 0.45,
                tone: 'player',
                showSphere: true,
                fadeOutDuration: 0.75,
                fadeOutTimer: 0.75,
                expandSpeed: 9.0,
              },
              {
                id: this.nextId++,
                x: this.playerX,
                z: this.playerZ,
                radius: 0.35,
                maxRadius: 19,
                life: 0.38,
                maxLife: 0.38,
                tone: 'brass',
                showSphere: false,
                fadeOutDuration: 0.7,
                fadeOutTimer: 0.7,
                expandSpeed: 6.5,
              },
              {
                id: this.nextId++,
                x: this.playerX,
                z: this.playerZ,
                radius: 0.25,
                maxRadius: 12,
                life: 0.32,
                maxLife: 0.32,
                tone: 'player',
                showSphere: true,
                fadeOutDuration: 0.6,
                fadeOutTimer: 0.6,
                expandSpeed: 4.5,
              }
            );
            this.spawnShards(this.playerX, 1.28, this.playerZ, 'ember', 28, 1.4);
            this.spawnShards(this.playerX, 1.28, this.playerZ, 'gold', 22, 1.25);
            for (let da = 0; da < 6; da++) {
              const ang = (da / 6) * Math.PI * 2 + (this.rng() - 0.5) * 0.35;
              const dist = 7.5 + this.rng() * 5.5;
              this.beams.push({
                id: this.nextId++,
                x1: this.playerX,
                z1: this.playerZ,
                x2: this.playerX + Math.cos(ang) * dist,
                z2: this.playerZ + Math.sin(ang) * dist,
                y1: 1.28,
                y2: 0.3 + this.rng() * 1.4,
                width: 0.42,
                life: 0.32,
                maxLife: 0.32,
                kind: 'arc',
              });
            }
            this.screenShake = 9.0;
            this.distortionPulse = 1.35;
            this.deathFlashAlpha = 0.32;
          }
        }
      } else if (this.deathPhase === 'flash') {
        const flashElapsed = this.deathTimer - 1.35;
        this.screenShake = Math.max(0, this.screenShake - dt * 16);
        this.distortionPulse = Math.max(0, this.distortionPulse - dt * 1.4);
        // Exact 0.5s post-explosion end transition at 50% explosion speed before Game Over modal opens:
        // 0.00-0.05s: Surge into white peak while explosion unfolds in 50% slow-mo
        // 0.05-0.14s: Pure blinding white obliteration peak
        // 0.14-0.44s: Silky dissolve revealing the 50%-speed expanding blast & embers
        // 0.44-0.50s: Brief calm settle before Game Over panel appears
        if (flashElapsed < 0.05) {
          const riseT = flashElapsed / 0.05;
          this.deathFlashAlpha = 0.32 + 0.68 * (riseT * riseT);
        } else if (flashElapsed < 0.14) {
          this.deathFlashAlpha = 1.0;
        } else if (flashElapsed < 0.44) {
          const fadeT = (flashElapsed - 0.14) / 0.30;
          this.deathFlashAlpha = Math.pow(1 - fadeT, 1.75);
        } else {
          this.deathFlashAlpha = 0;
        }
        this.updateEffects(dt * 0.5);
        if (flashElapsed >= 0.5) {
          this.deathPhase = 'done';
          this.deathFlashAlpha = 0;
          return { leveledUp: false, levelsGained: 0, gameOver: true };
        }
      } else if (this.deathPhase === 'done') {
        this.deathFlashAlpha = 0;
        return { leveledUp: false, levelsGained: 0, gameOver: true };
      }
      return { leveledUp: false, levelsGained: 0, gameOver: false };
    }

    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 22);
    if (this.distortionPulse > 0) this.distortionPulse = Math.max(0, this.distortionPulse - dt * 1.9);

    this.elapsedSec += realDt;

    if (!this.openingWaveSpawned && this.elapsedSec >= 0.28) {
      this.openingWaveSpawned = true;
      this.spawnOpeningRing();
    }

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.lastBreathCooldown > 0) this.lastBreathCooldown = Math.max(0, this.lastBreathCooldown - dt);
    if (this.enemyLaserHitCooldowns.size > 0) {
      const enemyDt = this.hostileDt(dt);
      for (const [id, rem] of this.enemyLaserHitCooldowns) {
        if (rem - enemyDt <= 0) this.enemyLaserHitCooldowns.delete(id);
        else this.enemyLaserHitCooldowns.set(id, rem - enemyDt);
      }
    }
    if (this.frenzyTimer > 0) this.frenzyTimer = Math.max(0, this.frenzyTimer - dt);
    if (this.aegisRelicTimer > 0) this.aegisRelicTimer = Math.max(0, this.aegisRelicTimer - dt);
    if (this.colossusTimer > 0) this.colossusTimer = Math.max(0, this.colossusTimer - dt);
    if (this.dissipatingStasis.length > 0) {
      let dsWrite = 0;
      for (let di = 0; di < this.dissipatingStasis.length; di++) {
        const ds = this.dissipatingStasis[di];
        ds.remaining -= dt;
        if (ds.remaining > 0) {
          this.dissipatingStasis[dsWrite++] = ds;
        }
      }
      this.dissipatingStasis.length = dsWrite;
    }
    let playerInDilation = false;
    for (let zi = 0; zi < this.zones.length; zi++) {
      const z = this.zones[zi];
      if (z.kind !== 'chrono_dilation' || z.life <= 0) continue;
      const ddx = this.playerX - z.x;
      const ddz = this.playerZ - z.z;
      if (ddx * ddx + ddz * ddz <= z.radius * z.radius) {
        playerInDilation = true;
        break;
      }
    }
    this.inChronoDilation = playerInDilation;
    if (this.chronoMiniSlowTimer > 0) {
      this.chronoMiniSlowTimer = Math.max(0, this.chronoMiniSlowTimer - dt);
    }
    if (this.pendingFamiliarShots.length > 0) {
      let fsWrite = 0;
      for (let fi = 0; fi < this.pendingFamiliarShots.length; fi++) {
        const fs = this.pendingFamiliarShots[fi];
        fs.timer -= dt;
        if (fs.timer <= 0) {
          const fam = this.familiarVisuals[fs.droneIdx % Math.max(1, this.familiarVisuals.length)];
          if (fam && this.enemies.length > 0) {
            const claimed = fs.targetId !== undefined ? this.enemyById.get(fs.targetId) : undefined;
            const target = claimed && claimed.hp > 0 ? claimed : this.grid.queryNearest(fam.x, fam.z, fs.range);
            const aimAng = target ? Math.atan2(target.z - fam.z, target.x - fam.x) : fs.fallbackAngle;
            for (let b = 0; b < fs.boltsPerFam; b++) {
              const spread = fs.boltsPerFam === 2 ? (b === 0 ? 0 : fs.droneIdx % 2 === 0 ? 0.065 : -0.065) : 0;
              const ang = aimAng + spread;
              this.projectiles.push({
                id: this.nextId++,
                kind: 'familiar_bolt',
                x: fam.x,
                z: fam.z,
                y: fam.y,
                vy: 0,
                vx: Math.cos(ang) * fs.speed,
                vz: Math.sin(ang) * fs.speed,
                radius: fs.radius,
                damage: fs.damage,
                pierce: fs.pierce,
                bouncesLeft: 0,
                life: 1.2,
                maxLife: 1.2,
                spin: ang,
                isAwakened: fs.isAwakened,
                variant: fs.variant,
                explodeOnHit: fs.explodeOnHit,
                isEcho: fs.isEcho,
                visualScale: fs.visualScale,
                hitIds: this.acquireHitSet(),
              });
            }
          }
        } else {
          this.pendingFamiliarShots[fsWrite++] = fs;
        }
      }
      this.pendingFamiliarShots.length = fsWrite;
    }
    if (this.pendingQuakeAftershocks.length > 0) {
      let qaWrite = 0;
      for (let qi = 0; qi < this.pendingQuakeAftershocks.length; qi++) {
        const qa = this.pendingQuakeAftershocks[qi];
        qa.timer -= dt;
        if (qa.timer <= 0) {
          const qaHits = this.grid.queryRadius(qa.x, qa.z, qa.radius, this.queryBuf);
          for (let k = 0; k < qaHits.length; k++) {
            const e = qaHits[k];
            if (e.hp <= 0) continue;
            // Second beat repels and executes low-HP fractured normals (< 16% HP)
            if (!e.isBoss && e.hp <= e.maxHp * 0.16 && (e.fractureDebuffTimer ?? 0) > 0) {
              this.damageEnemy(e, e.hp + 10, true, true);
            } else {
              this.damageEnemy(e, qa.damage, true, true);
            }
            if (!this.isEnemyHeavy(e)) {
              const qdx = e.x - qa.x;
              const qdz = e.z - qa.z;
              const qd = Math.hypot(qdx, qdz) || 1;
              e.x += (qdx / qd) * 2.4;
              e.z += (qdz / qd) * 2.4;
            }
          }
          if (this.rings.length < 52) {
            this.rings.push({
              id: this.nextId++,
              x: qa.x,
              z: qa.z,
              radius: 0.25,
              maxRadius: qa.radius,
              life: 0.28,
              maxLife: 0.28,
              tone: qa.isEcho ? 'echo' : 'brass',
              isEcho: qa.isEcho,
            });
          }
        } else {
          this.pendingQuakeAftershocks[qaWrite++] = qa;
        }
      }
      this.pendingQuakeAftershocks.length = qaWrite;
    }
    if (this.shieldCooldown > 0) {
      this.shieldCooldown -= dt;
      if (this.shieldCooldown <= 0) {
        this.shieldCooldown = 0;
        this.shieldReloadFlashTimer = 1.0;
        gameAudio.playShieldReady();
      }
    }
    if (this.shieldReloadFlashTimer > 0) {
      this.shieldReloadFlashTimer = Math.max(0, this.shieldReloadFlashTimer - dt);
    }
    if (this.shieldHitTimer > 0) this.shieldHitTimer = Math.max(0, this.shieldHitTimer - dt);

    // Chronos Time Stasis countdown & shatter burst on expiry!
    if (this.chronosTimer > 0) {
      this.chronosTimer = Math.max(0, this.chronosTimer - dt);
      if (this.chronosTimer <= 0) {
        let shattered = 0;
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (e.chronosMarkedDmg && e.chronosMarkedDmg > 0) {
            const burst = Math.round(e.chronosMarkedDmg * 0.45);
            e.chronosMarkedDmg = 0;
            if (burst > 0) {
              this.damageEnemy(e, burst, true, true);
              if (shattered < 12) {
                this.rings.push({
                  id: this.nextId++,
                  x: e.x,
                  z: e.z,
                  radius: 0.4,
                  maxRadius: 3.4,
                  life: 0.28,
                  maxLife: 0.28,
                  tone: 'player',
                });
                shattered++;
              }
            }
          }
        }
        if (shattered > 0) {
          this.screenShake = Math.max(this.screenShake, 3.8);
          this.distortionPulse = Math.max(this.distortionPulse, 0.8);
          this.showAlert(
            this.loc('Reprise temporelle · Fracture !', 'Temporal Resume · Shatter!'),
            1.8
          );
        }
      }
    }

    if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) this.alertMessage = null;
    }
    this.shiftSeconds = Math.max(0, this.shiftSeconds - dt);
    if (!this.shiftSeconds) this.markedId = -1;
    this.starLock = Math.max(0, this.starLock - dt);
    this.warpSeconds = Math.max(0, this.warpSeconds - dt);
    const speed = Math.hypot(this.playerVx, this.playerVz);
    if (!this.movingFast && speed > 5) {
      this.movingFast = true;
      this.warpSeconds = 2;
    } else if (speed < 3) this.movingFast = false;
    if (this.mangaImpactTimer > 0) {
      this.mangaImpactTimer -= dt;
    }
    if (this.activeWaveTimer > 0) {
      this.activeWaveTimer -= dt;
      if (this.activeWaveTimer <= 0) this.activeWaveLabel = null;
    }
    if (this.pickupComboTimer > 0) {
      this.pickupComboTimer -= dt;
      if (this.pickupComboTimer <= 0) this.pickupCombo = 0;
    }

    this.inOverclockPylon = false;
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      if (z.kind === 'pylon' && z.variant === 'pylon_overclock') {
        const dx = this.playerX - z.x;
        const dz = this.playerZ - z.z;
        const r = z.radius + 1.2;
        if (dx * dx + dz * dz <= r * r) {
          this.inOverclockPylon = true;
          break;
        }
      }
    }

    if (this.coopLevelUpShield) {
      this.invulnTimer = Math.max(this.invulnTimer, 0.25);
    }

    const isCoopGhost = Boolean(this.config.coop && this.coopStatus === 'ghost');
    if (isCoopGhost) {
      // Active Co-op Revive: living teammates standing within 4.2u boost revive speed 3x
      let boosted = false;
      const REVIVE_RADIUS_SQ = 4.2 * 4.2;
      for (let i = 0; i < this.coopRemotesScratch.length; i++) {
        const r = this.coopRemotesScratch[i];
        if (!r.connected || r.inLobby || r.status === 'ghost') continue;
        const rdx = r.renderX - this.playerX;
        const rdz = r.renderZ - this.playerZ;
        if (rdx * rdx + rdz * rdz <= REVIVE_RADIUS_SQ) {
          boosted = true;
          break;
        }
      }
      this.coopReviveBoosted = boosted;
      this.coopGhostTimer = Math.max(0, this.coopGhostTimer - dt * (boosted ? 3.0 : 1.0));
      this.invulnTimer = 0.6;
      this.coopTetherStrength = 0;
      this.coopLinkedCount = 0;

      // Check squad wipe: ALL active in-game players in the room (ignoring lobby peers) are dead (Ghosts)
      let anyRemoteStanding = false;
      for (let i = 0; i < this.coopRemotesScratch.length; i++) {
        const r = this.coopRemotesScratch[i];
        if (!r.connected || r.inLobby) continue;
        if (r.status !== 'ghost') {
          anyRemoteStanding = true;
          break;
        }
      }
      if (!anyRemoteStanding && this.coopGraceSec <= 0) {
        if (this.config.coop?.isHost && this.coopSession) {
          this.coopSession.sendHostSignal({
            runState: 'ended',
            seed: this.config.coop.seed,
            arenaId: this.config.arenaId,
            mapStyleId: this.config.mapStyleId ?? 'default',
            elapsedSec: this.elapsedSec,
          });
        }
        this.deathPhase = 'freeze';
        this.deathTimer = 0;
        this.deathFlashAlpha = 0;
        this.deathDetonated = false;
        this.invulnTimer = 99;
        this.screenShake = 5.4;
        this.distortionPulse = 0.78;
        this.clearKeys();
        this.endPointer();
        this.showAlert(
          this.loc('Escouade éliminée · Fin de partie', 'Squad Eliminated · Game Over'),
          2.8
        );
        gameAudio.playDeathFreeze();
        return { leveledUp: false, levelsGained: 0, gameOver: false };
      }

      if (this.coopGhostTimer <= 0) {
        this.coopGhostTimer = 0;
        this.coopReviveBoosted = false;
        this.coopStatus = this.coopLevelUpShield ? 'shield' : 'alive';
        this.hp = this.maxHp;
        this.invulnTimer = 2.8;
        this.rings.push({
          id: this.nextId++,
          x: this.playerX,
          z: this.playerZ,
          radius: 0.6,
          maxRadius: 6.5,
          life: 0.42,
          maxLife: 0.42,
          tone: 'player',
          showSphere: true,
        });
        this.showAlert(
          this.loc('Resynchronisation · 100% PV', 'Resynchronized · 100% HP'),
          2.0
        );
        gameAudio.playShieldReady();
      }
    }

    const stats = this.computeStats();
    if (!isCoopGhost && this.hp > 0 && this.hp < this.maxHp && stats.regenPerSec > 0) {
      this.hpRegenAcc += stats.regenPerSec * dt;
      if (this.hpRegenAcc >= 0.25) {
        const heal = Math.floor(this.hpRegenAcc * 4) / 4;
        this.hp = Math.min(this.maxHp, this.hp + heal);
        this.hpRegenAcc -= heal;
      }
    }

    const correcting = this.config.coop && !this.config.coop.isHost;
    if (correcting) this.enemyCorrections.apply(this.enemies);
    const blend = correcting ? 1 - Math.exp(-15 * dt) : 0;
    const fastBlend = correcting ? 1 - Math.exp(-24 * dt) : 0;
    // Spatial grid + O(1) enemyById + active forcefields rebuild
    this.grid.clear();
    this.enemyById.clear();
    this.activeForcefields.length = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (correcting && (e.netDx || e.netDz)) {
        const dx = e.netDx ?? 0, dz = e.netDz ?? 0;
        const dSq = dx * dx + dz * dz;
        const alpha = dSq < 0.0004 ? 1 : dSq > 16 ? fastBlend : blend;
        e.x += dx * alpha; e.z += dz * alpha;
        e.netDx = dx * (1 - alpha); e.netDz = dz * (1 - alpha);
      }
      this.grid.insert(e);
      this.enemyById.set(e.id, e);
      if (
        e.kind === 'octa_shielder' &&
        e.hp > 0 &&
        (e.forcefieldHp ?? 0) > 0 &&
        (e.forcefieldBrokenTimer ?? 0) <= 0
      ) {
        this.activeForcefields.push(e);
      }
    }

    this.updateAtmosphericEvents(dt, stats.damageMult);
    this.siphonHealBudget = Math.min(100, this.siphonHealBudget + 100 * dt);
    this.suppressPlayerInput = this.coopLevelUpShield;
    this.updatePlayerMovement(dt, stats.speedMult * (isCoopGhost ? 1.15 : 1.0));
    this.updateDirectorAndSpawners(dt);
    if (!isCoopGhost && !this.coopLevelUpShield) {
      for (const k in this.weaponRanks) {
        const wid = k as WeaponId;
        if ((this.weaponRanks[wid] ?? 0) > 0) {
          this.missionWeaponTimeSec[wid] = (this.missionWeaponTimeSec[wid] ?? 0) + dt;
        }
      }
      this.updateWeapons(dt, stats);
      this.updateMirrorClone(dt, stats);
    }
    this.focus.update(dt, this.playerX, this.playerZ, this.grid, this.focusHit, this.focusFlash, this.rng);
    this.solarBeam.update(dt, this.playerX, this.playerZ, this.playerHeading, this.grid, this.solarHit, this.solarFlash, this.solarShake, stats.reloadMult, this.rng);
    this.kaleideod.update(dt, this.playerX, this.playerZ, this.grid, this.kaleideodHit, this.kaleideodFlash, this.weaponVariants.kaleideod, this.weaponUltimates.kaleideod, stats.reloadMult, this.rng);
    this.barrier3d.update(dt, this.grid, (e) => this.isEnemyHeavy(e), this.barrierHit, this.barrierPulse, this.weaponUltimates.barrier_3d, stats.reloadMult, this.barrierShatter, this.barrierMirrorPulse);
    this.updateProjectiles(dt, stats.areaMult, stats.reloadMult, stats.damageMult);
    this.updateZones(dt, stats.reloadMult);
    this.updateEnemies(dt, stats.reloadMult);
    const levelsGained = isCoopGhost ? 0 : this.updateCrystals(dt, stats.damageMult);
    this.updateEffects(dt);
    this.updateCoopSession(realDt);

    return {
      leveledUp: levelsGained > 0,
      levelsGained,
      gameOver: false,
    };
  }

  private updateAtmosphericEvents(dt: number, damageMult: number): void {
    this.atmosphericStormFlash = Math.max(0, this.atmosphericStormFlash - dt * 2.6);

    if (this.atmosphericEventKind) {
      this.atmosphericEventRemaining = Math.max(0, this.atmosphericEventRemaining - dt);
      const elapsedInEvent = this.atmosphericEventDuration - this.atmosphericEventRemaining;
      const fadeIn = Math.min(1, elapsedInEvent / 3.5);
      const fadeOut = Math.min(1, this.atmosphericEventRemaining / 3.5);
      this.atmosphericEventBlend = Math.max(0, Math.min(fadeIn, fadeOut));

      // Arena & shared atmospheric event active pulses
      if (this.atmosphericEventKind === 'prismatic_storm' && this.atmosphericEventBlend > 0.35) {
        this.atmosphericStormBoltTimer -= dt;
        if (this.atmosphericStormBoltTimer <= 0) {
          this.atmosphericStormBoltTimer = 1.65 + this.rng() * 0.85;
          const nearby = this.grid.queryRadius(this.playerX, this.playerZ, 23, this.queryBuf);
          if (nearby.length > 0) {
            const target = nearby[Math.floor(this.rng() * nearby.length)];
            const strikeDmg = (34 + this.level * 2.2) * damageMult;
            this.damageEnemy(target, strikeDmg, false);
            this.atmosphericStormFlash = 0.52;
            if (this.beams.length < 70) {
              this.beams.push({
                id: this.nextId++,
                x1: target.x + (this.rng() - 0.5) * 1.4,
                z1: target.z + (this.rng() - 0.5) * 1.4,
                x2: target.x,
                z2: target.z,
                y1: 16.5,
                y2: Math.max(0.4, target.radius * 0.7),
                width: 0.24,
                life: 0.16,
                maxLife: 0.16,
                kind: 'arc',
              });
            }
            if (this.rings.length < 44) {
              this.rings.push({
                id: this.nextId++,
                x: target.x,
                z: target.z,
                radius: 0.35,
                maxRadius: 2.8,
                life: 0.24,
                maxLife: 0.24,
                tone: 'player',
              });
            }
          }
        }
      } else if (this.atmosphericEventKind === 'pillar_resonance' && this.atmosphericEventBlend > 0.35) {
        this.atmosphericStormBoltTimer -= dt;
        if (this.atmosphericStormBoltTimer <= 0) {
          this.atmosphericStormBoltTimer = 2.3;
          const pulseR = 7.5;
          const nearby = this.grid.queryRadius(this.playerX, this.playerZ, pulseR, this.queryBuf);
          for (let k = 0; k < nearby.length; k++) {
            const en = nearby[k];
            this.damageEnemy(en, (28 + this.level * 2.0) * damageMult, false);
            en.stunTimer = Math.max(en.stunTimer ?? 0, 0.35);
          }
          if (this.rings.length < 44) {
            this.rings.push({
              id: this.nextId++,
              x: this.playerX,
              z: this.playerZ,
              radius: 0.6,
              maxRadius: pulseR,
              life: 0.32,
              maxLife: 0.32,
              tone: 'brass',
            });
          }
        }
      } else if (this.atmosphericEventKind === 'void_tides' && this.atmosphericEventBlend > 0.35) {
        this.atmosphericStormBoltTimer -= dt;
        if (this.atmosphericStormBoltTimer <= 0) {
          this.atmosphericStormBoltTimer = 2.5;
          const tideR = 8.5;
          const nearby = this.grid.queryRadius(this.playerX, this.playerZ, tideR, this.queryBuf);
          for (let k = 0; k < nearby.length; k++) {
            const en = nearby[k];
            en.fractureDebuffTimer = Math.max(en.fractureDebuffTimer ?? 0, 2.0);
            if (!this.isEnemyHeavy(en)) {
              const pdx = this.playerX - en.x;
              const pdz = this.playerZ - en.z;
              const pd = Math.hypot(pdx, pdz) || 1;
              if (pd > 3.2) {
                en.x += (pdx / pd) * 1.4;
                en.z += (pdz / pd) * 1.4;
              }
            }
          }
          if (this.rings.length < 44) {
            this.rings.push({
              id: this.nextId++,
              x: this.playerX,
              z: this.playerZ,
              radius: 0.5,
              maxRadius: tideR,
              life: 0.34,
              maxLife: 0.34,
              tone: 'echo',
            });
          }
        }
      } else if (this.atmosphericEventKind === 'sand_gust' && this.atmosphericEventBlend > 0.35) {
        this.atmosphericStormBoltTimer -= dt;
        if (this.atmosphericStormBoltTimer <= 0) {
          this.atmosphericStormBoltTimer = 2.1;
          const gustR = 6.5;
          const nearby = this.grid.queryRadius(this.playerX, this.playerZ, gustR, this.queryBuf);
          for (let k = 0; k < nearby.length; k++) {
            const en = nearby[k];
            if (!this.isEnemyHeavy(en)) {
              const gdx = en.x - this.playerX;
              const gdz = en.z - this.playerZ;
              const gd = Math.hypot(gdx, gdz) || 1;
              en.x += (gdx / gd) * 1.1;
              en.z += (gdz / gd) * 1.1;
            }
          }
          this.spawnShards(this.playerX, 0.7, this.playerZ, 'dust', 6, 0.9);
        }
      } else if (this.atmosphericEventKind === 'katnys' && this.atmosphericEventBlend > 0.25) {
        this.atmosphericStormBoltTimer -= dt;
        if (this.atmosphericStormBoltTimer <= 0) {
          this.atmosphericStormBoltTimer = 1.8;
          if (this.rings.length < 44) {
            this.rings.push({
              id: this.nextId++,
              x: this.playerX,
              z: this.playerZ,
              radius: 0.45,
              maxRadius: 5.5,
              life: 0.42,
              maxLife: 0.42,
              tone: 'player',
            });
          }
        }
      }

      if (this.atmosphericEventRemaining <= 0) {
        this.atmosphericEventKind = null;
        this.atmosphericEventBlend = 0;
        // Schedule next discrete 30s event in 75-115 seconds deterministically via worldRng
        this.nextAtmosphericEventSec = this.elapsedSec + 75 + this.worldRng() * 40;
      }
      return;
    }

    if (this.elapsedSec >= this.nextAtmosphericEventSec) {
      const exclusiveByArena: Partial<Record<RunConfig['arenaId'], AtmosphericEventKind>> = {
        fog_desert: 'sand_gust',
        columns_zone: 'pillar_resonance',
        abyss: 'abyss_surge',
        colossal_island: 'void_tides',
        hourglass_sanctum: 'chrono_drift',
      };
      const sharedKinds: AtmosphericEventKind[] = ['fog', 'eclipse', 'prismatic_storm'];
      const exclusive = exclusiveByArena[this.config.arenaId];
      let chosen: AtmosphericEventKind;
      // 1% ultra-rare troll love event: KATNYS (30s pink world + hearts everywhere)
      if (this.worldRng() < 0.01) {
        chosen = 'katnys';
      } else if (exclusive && this.lastAtmosphericEventKind !== exclusive && this.worldRng() < 0.45) {
        chosen = exclusive;
      } else {
        const allKinds = exclusive ? [...sharedKinds, exclusive] : sharedKinds;
        const candidates = this.lastAtmosphericEventKind
          ? allKinds.filter((k) => k !== this.lastAtmosphericEventKind)
          : allKinds;
        chosen = candidates[Math.floor(this.worldRng() * candidates.length)];
      }
      this.atmosphericEventKind = chosen;
      this.lastAtmosphericEventKind = chosen;
      this.atmosphericEventDuration = 30;
      this.atmosphericEventRemaining = 30;
      this.atmosphericEventBlend = 0;
      this.atmosphericStormBoltTimer = chosen === 'katnys' ? 1.0 : 1.4;
      if (chosen === 'katnys') {
        this.showAlert('♥ KATNYS · 30s ♥', 3.4);
      }
    }
  }

  private takePlayerHit(
    rawDamage: number,
    sourceX?: number,
    sourceZ?: number,
    contactEnemy?: Enemy,
    attackerId?: number
  ): void {
    if (
      this.godMode ||
      this.invulnTimer > 0 ||
      this.aegisRelicTimer > 0 ||
      this.deathPhase !== 'none' ||
      this.coopLevelUpShield ||
      this.coopStatus === 'ghost'
    ) {
      return;
    }

    const dodge = this.passiveRanks.passive_dimensional_dodge ?? 0;
    if (rawDamage > 0 && dodge && this.rng() < dodge * 0.05) {
      this.shiftSeconds = this.invulnTimer = dodgeDuration(dodge);
      this.coopSendAcc = 99;
      this.markedId = contactEnemy?.id ?? attackerId ?? -1;
      this.distortionPulse = 0.75;
      return;
    }
    // Contact reciprocity: colliding enemies take partial impact damage (without self-destructing entire packs on AFK players)
    if (contactEnemy && contactEnemy.hp > 0 && rawDamage > 0) {
      this.damageEnemy(contactEnemy, Math.max(1, Math.round(rawDamage * 0.45)), false);
    }

    const thornsRank = this.passiveRanks.passive_thorns ?? 0;
    if (thornsRank > 0 && this.shieldCooldown <= 0) {
      const stats = this.computeStats();
      this.shieldCooldown = Math.max(4.0, 14.0 - thornsRank * 2.5);
      this.invulnTimer = 0.55;
      this.shieldHitTimer = 0.55;
      const blastR = 9.2 * stats.areaMult;
      const blastDmg = (135 + thornsRank * 60) * stats.damageMult;
      const hits = this.grid.queryRadius(this.playerX, this.playerZ, blastR, this.splashBuf);
      for (let k = 0; k < hits.length; k++) {
        const en = hits[k];
        this.damageEnemy(en, blastDmg, true);
        if (!this.isEnemyHeavy(en)) {
          const dx = en.x - this.playerX;
          const dz = en.z - this.playerZ;
          const d = Math.hypot(dx, dz) || 1;
          const cRes = constrainToArena(
            this.config.arenaId,
            en.x + (dx / d) * 6.2,
            en.z + (dz / d) * 6.2,
            en.x,
            en.z,
            en.radius * 0.72,
            this.arenaSeed,
            this.arenaConstrainScratch
          );
          en.x = cRes.x;
          en.z = cRes.z;
        }
      }
      this.rings.push({
        id: this.nextId++,
        x: this.playerX,
        z: this.playerZ,
        radius: 0.7,
        maxRadius: blastR,
        life: 0.4,
        maxLife: 0.4,
        tone: 'player',
        showSphere: true,
      });
      this.screenShake = Math.max(this.screenShake, 3.5);
      this.distortionPulse = Math.max(this.distortionPulse, 0.7);
      this.showAlert(
        this.loc('Bouclier réactif · Impact absorbé !', 'Reactive Shield · Impact Absorbed!'),
        1.6
      );
      gameAudio.playShieldBlock();
      return;
    }

    const reactiveRank = this.passiveRanks.passive_reactive_armor ?? 0;
    const totalDr = Math.min(0.75, reactiveRank * 0.25);
    const synDmgMult =
      (this.cachedHasArmorSyn ? 0.8 : 1.0) * (this.cachedHasKineticsSyn ? 1.12 : 1.0);
    let actualDamage = Math.max(1, Math.round(rawDamage * (1 - totalDr) * synDmgMult));
    if (reactiveRank > 0) {
      const stats = this.computeStats();
      const shockR = 6.4 * stats.areaMult;
      const nearby = this.grid.queryRadius(this.playerX, this.playerZ, shockR, this.splashBuf);
      for (let k = 0; k < nearby.length; k++) {
        const en = nearby[k];
        en.stunTimer = Math.max(en.stunTimer ?? 0, 0.8);
        if (!this.isEnemyHeavy(en)) {
          const dx = en.x - this.playerX;
          const dz = en.z - this.playerZ;
          const d = Math.hypot(dx, dz) || 1;
          const cRes = constrainToArena(
            this.config.arenaId,
            en.x + (dx / d) * 2.8,
            en.z + (dz / d) * 2.8,
            en.x,
            en.z,
            en.radius * 0.72,
            this.arenaSeed,
            this.arenaConstrainScratch
          );
          en.x = cRes.x;
          en.z = cRes.z;
        }
      }
      this.rings.push({
        id: this.nextId++,
        x: this.playerX,
        z: this.playerZ,
        radius: 0.5,
        maxRadius: shockR,
        life: 0.22,
        maxLife: 0.22,
        tone: 'player',
      });
    }

    // Anti-one-shot fairness cap: regular enemies cannot strip >18% maxHp in a single touch,
    // and Colossi/Bosses or heavy hazards cannot strip >24% maxHp in one hit.
    const isBossOrHazard = !contactEnemy || Boolean(contactEnemy.isBoss);
    const maxAllowedHit = Math.max(
      isBossOrHazard ? 16 : 10,
      Math.round(this.maxHp * (isBossOrHazard ? 0.24 : 0.18))
    );
    actualDamage = Math.min(actualDamage, maxAllowedHit);

    // Rolling 1.0s burst cap: at most 48% maxHp lost per 1.0s window for readable attrition.
    const windowCutoff = this.elapsedSec - 1.0;
    let recentLoss = 0;
    let lw = 0;
    for (let i = 0; i < this.hpLossWindowEvents.length; i++) {
      const ev = this.hpLossWindowEvents[i];
      if (ev.t >= windowCutoff) {
        this.hpLossWindowEvents[lw++] = ev;
        recentLoss += ev.dmg;
      }
    }
    this.hpLossWindowEvents.length = lw;
    const maxBurstLoss = Math.max(24, Math.floor(this.maxHp * 0.48));
    const allowedByBurst = Math.max(0, maxBurstLoss - recentLoss);
    if (actualDamage > allowedByBurst) {
      actualDamage = allowedByBurst;
    }
    if (actualDamage <= 0) {
      const moveSpd = Math.hypot(this.playerVx, this.playerVz);
      this.invulnTimer = Math.max(this.invulnTimer, moveSpd > 0.6 ? 0.65 : 0.55);
      return;
    }

    // Fair one-time short last-breath guard: prevents instant deletion from >=35% HP straight to 0 (12s CD).
    if (
      this.hp >= this.maxHp * 0.35 &&
      this.hp - actualDamage <= 0 &&
      this.lastBreathCooldown <= 0
    ) {
      const clampedDmg = Math.max(0, Math.floor(this.hp) - 1);
      this.hp = 1;
      this.hpLossWindowEvents.push({ t: this.elapsedSec, dmg: clampedDmg });
      this.lastBreathCooldown = 12.0;
      this.invulnTimer = 0.8;
      this.screenShake = Math.max(this.screenShake, 4.5);
      this.distortionPulse = Math.max(this.distortionPulse, 0.6);
      this.showAlert(
        this.loc('Sursis critique · Dernier souffle !', 'Last Breath · Survived!'),
        1.4
      );
      gameAudio.playPlayerDamage();
      return;
    }

    this.hpLossWindowEvents.push({ t: this.elapsedSec, dmg: actualDamage });
    this.hp = Math.max(0, this.hp - actualDamage);
    if (this.hp <= 0 && this.deathPhase === 'none') {
      const renaissanceRank = this.passiveRanks.passive_renaissance ?? 0;
      // Repeatable revive: Renaissance stays active after revivals, enabling multi-revive streaks
      if (renaissanceRank > 0 && this.rng() < renaissanceRank * 0.05) {
        this.revived = true;
        this.hp = Math.round(this.maxHp * 0.5);
        this.invulnTimer = 3.5;
        this.mangaImpactTimer = 1.5;
        this.mangaImpactLabel = 'RENAISSANCE';
        this.screenShake = 3.2;
        this.distortionPulse = 1.0;

        const stats = this.computeStats();
        const blastR = 22.0 * stats.areaMult;
        const blastDmg = (500 + renaissanceRank * 180) * stats.damageMult;
        const hits = this.grid.queryRadius(this.playerX, this.playerZ, blastR, this.splashBuf);
        for (let k = 0; k < hits.length; k++) {
          const en = hits[k];
          this.damageEnemy(en, blastDmg, true);
          en.stunTimer = Math.max(en.stunTimer ?? 0, 2.5);
          if (!this.isEnemyHeavy(en)) {
            const dx = en.x - this.playerX;
            const dz = en.z - this.playerZ;
            const d = Math.hypot(dx, dz) || 1;
            en.x += (dx / d) * 10.0;
            en.z += (dz / d) * 10.0;
          }
        }
        this.rings.push({
          id: this.nextId++,
          x: this.playerX,
          z: this.playerZ,
          radius: 0.5,
          maxRadius: blastR,
          life: 0.6,
          maxLife: 0.6,
          tone: 'player',
          showSphere: true,
        });
        this.spawnShards(this.playerX, 1.2, this.playerZ, 'gold', 32, 1.8);
        this.showAlert('RENAISSANCE', 3.0);
        gameAudio.playPlayerRevive();
        return;
      }

      if (this.config.coop) {
        // Check immediately if another active player in the room is still alive; otherwise end the game right away
        let anyAllyAlive = false;
        for (let i = 0; i < this.coopRemotesScratch.length; i++) {
          const r = this.coopRemotesScratch[i];
          if (!r.connected || r.inLobby) continue;
          if (r.status !== 'ghost') {
            anyAllyAlive = true;
            break;
          }
        }
        if (anyAllyAlive || this.coopGraceSec > 0) {
          this.coopStatus = 'ghost';
          this.coopGhostTimer = 30.0;
          this.invulnTimer = 30.5;
          this.coopTetherStrength = 0;
          this.coopLinkedCount = 0;
          this.coopSendAcc = 99;
          this.screenShake = 4.2;
          this.distortionPulse = 0.65;
          this.rings.push({
            id: this.nextId++,
            x: this.playerX,
            z: this.playerZ,
            radius: 0.4,
            maxRadius: 8.5,
            life: 0.36,
            maxLife: 0.36,
            tone: 'player',
            showSphere: true,
          });
          this.spawnShards(this.playerX, 1.1, this.playerZ, 'dust', 12, 1.0);
          this.showAlert(
            this.loc('État Fantôme · Respawn 30s', 'Ghost State · Respawn 30s'),
            2.4
          );
          gameAudio.playDeathFreeze();
          return;
        }
        if (this.config.coop.isHost && this.coopSession) {
          this.coopSession.sendHostSignal({
            runState: 'ended',
            seed: this.config.coop.seed,
            arenaId: this.config.arenaId,
            mapStyleId: this.config.mapStyleId ?? 'default',
            elapsedSec: this.elapsedSec,
          });
        }
      }

      this.deathPhase = 'freeze';
      this.deathTimer = 0;
      this.deathFlashAlpha = 0;
      this.deathDetonated = false;
      this.invulnTimer = 99;
      this.screenShake = 5.4;
      this.distortionPulse = 0.78;
      // Sharp time-freeze shock ring so the 0 HP freeze reads immediately as dramatic impact
      this.rings.push({
        id: this.nextId++,
        x: this.playerX,
        z: this.playerZ,
        radius: 0.35,
        maxRadius: 9.5,
        life: 0.32,
        maxLife: 0.32,
        tone: 'player',
        showSphere: false,
        fadeOutDuration: 0.25,
        fadeOutTimer: 0.25,
      });
      this.clearKeys();
      this.endPointer();
      gameAudio.playDeathFreeze();
      return;
    }
    const playerMoveSpd = Math.hypot(this.playerVx, this.playerVz);
    this.invulnTimer = playerMoveSpd > 0.6 ? 0.65 : 0.55;
    // Mild radial boss knockback / phase-escape impulse so a trapped player can break free between two Colossi
    if (contactEnemy?.isBoss) {
      const bdx = this.playerX - contactEnemy.x;
      const bdz = this.playerZ - contactEnemy.z;
      const bd = Math.hypot(bdx, bdz) || 1;
      const escapeRes = constrainToArena(
        this.config.arenaId,
        this.playerX + (bdx / bd) * 2.2,
        this.playerZ + (bdz / bd) * 2.2,
        this.playerX,
        this.playerZ,
        0.75 * this.playerScale,
        this.arenaSeed,
        this.arenaConstrainScratch
      );
      this.playerX = escapeRes.x;
      this.playerZ = escapeRes.z;
      const bossNudge = constrainToArena(
        this.config.arenaId,
        contactEnemy.x - (bdx / bd) * 1.15,
        contactEnemy.z - (bdz / bd) * 1.15,
        contactEnemy.x,
        contactEnemy.z,
        contactEnemy.radius * 0.72,
        this.arenaSeed,
        this.arenaConstrainScratch
      );
      contactEnemy.x = bossNudge.x;
      contactEnemy.z = bossNudge.z;
    }
    // Soft radial clearance shove on hit when actively moving so dense crowds don't permanently body-block the player
    const crowdNear =
      playerMoveSpd > 0.6
        ? this.grid.queryRadius(this.playerX, this.playerZ, 2.35 * this.playerScale, this.splashBuf)
        : [];
    for (let k = 0; k < crowdNear.length; k++) {
      const en = crowdNear[k];
      if (en.hp <= 0 || en.isBoss) continue;
      const kdx = en.x - this.playerX;
      const kdz = en.z - this.playerZ;
      const kd = Math.hypot(kdx, kdz) || 1;
      const pushDist = this.isEnemyHeavy(en) ? 0.65 : 1.15;
      const cRes = constrainToArena(
        this.config.arenaId,
        en.x + (kdx / kd) * pushDist,
        en.z + (kdz / kd) * pushDist,
        en.x,
        en.z,
        en.radius * 0.72,
        this.arenaSeed,
        this.arenaConstrainScratch
      );
      en.x = cRes.x;
      en.z = cRes.z;
    }
    this.screenShake = Math.max(this.screenShake, 4.2);
    if (sourceX !== undefined && sourceZ !== undefined) {
      this.distortionPulse = Math.max(this.distortionPulse, 0.35);
    }
    gameAudio.playPlayerDamage();
  }

  private updateMirrorClone(
    dt: number,
    stats: ReturnType<MonolithEngine['computeStats']>
  ): void {
    if (this.cloneTimer <= 0) return;
    this.cloneTimer = Math.max(0, this.cloneTimer - dt);

    // 1. Smooth autonomous roaming ~2x farther away on average (7.5..19m) with gentle turns at 80% player speed
    this.cloneWayTimer -= dt;
    const distToPlayer = Math.hypot(this.cloneX - this.playerX, this.cloneZ - this.playerZ);
    const distToWay = Math.hypot(this.cloneWayX - this.cloneX, this.cloneWayZ - this.cloneZ);
    if (this.cloneWayTimer <= 0 || distToWay < 1.8 || distToPlayer > 23.5) {
      this.cloneWayTimer = 2.6 + this.rng() * 2.4;
      let picked = false;
      const nearEnemy = this.grid.queryNearest(this.playerX, this.playerZ, 24);
      for (let attempt = 0; attempt < 14; attempt++) {
        // Bias subtly toward flanking enemy packs at wider roam radius
        const baseAng =
          nearEnemy && attempt < 4
            ? Math.atan2(nearEnemy.z - this.playerZ, nearEnemy.x - this.playerX) +
              (this.rng() < 0.5 ? 0.85 : -0.85) +
              (this.rng() - 0.5) * 0.75
            : this.rng() * Math.PI * 2;
        const rad = 7.5 + this.rng() * 11.5;
        const wx = this.playerX + Math.cos(baseAng) * rad;
        const wz = this.playerZ + Math.sin(baseAng) * rad;
        if (this.isPositionBlockedByArena(wx, wz, 1.15)) {
          continue;
        }
        this.cloneWayX = wx;
        this.cloneWayZ = wz;
        picked = true;
        break;
      }
      if (!picked) {
        const fallbackAng = this.elapsedSec * 0.55;
        this.cloneWayX = this.playerX + Math.cos(fallbackAng) * 9.0;
        this.cloneWayZ = this.playerZ + Math.sin(fallbackAng) * 9.0;
      }
    }

    const dxW = this.cloneWayX - this.cloneX;
    const dzW = this.cloneWayZ - this.cloneZ;
    const lenW = Math.hypot(dxW, dzW) || 1;
    // Moves at 80% of player's actual speed (8.6 * stats.speedMult * 0.8) with gentle steering inertia
    const roamSpeed = 8.6 * stats.speedMult * 0.8;
    const desiredVx = (dxW / lenW) * roamSpeed;
    const desiredVz = (dzW / lenW) * roamSpeed;
    const turnBlend = 1 - Math.exp(-2.3 * dt);
    this.cloneVx += (desiredVx - this.cloneVx) * turnBlend;
    this.cloneVz += (desiredVz - this.cloneVz) * turnBlend;
    const curSpd = Math.hypot(this.cloneVx, this.cloneVz);
    if (curSpd > roamSpeed) {
      this.cloneVx = (this.cloneVx / curSpd) * roamSpeed;
      this.cloneVz = (this.cloneVz / curSpd) * roamSpeed;
    }

    const prevX = this.cloneX;
    const prevZ = this.cloneZ;
    const candX = this.cloneX + this.cloneVx * dt;
    const candZ = this.cloneZ + this.cloneVz * dt;
    const constrained = constrainToArena(
      this.config.arenaId,
      candX,
      candZ,
      prevX,
      prevZ,
      0.86 * this.playerScale,
      this.arenaSeed,
      this.arenaConstrainScratch
    );
    this.cloneX = constrained.x;
    this.cloneZ = constrained.z;
    if (Math.hypot(this.cloneX - prevX, this.cloneZ - prevZ) > 0.01) {
      const targetHeading = Math.atan2(this.cloneZ - prevZ, this.cloneX - prevX);
      let diff = targetHeading - this.cloneHeading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.cloneHeading += diff * Math.min(1, dt * 4.5);
    }

    // 2. Mirror player's Orbit Satellites at 50% power if equipped
    const orbitRank = this.weaponRanks.orbit ?? 0;
    if (orbitRank > 0) {
      for (const [k, v] of this.cloneOrbitHitCooldowns) {
        if (v - dt <= 0) this.cloneOrbitHitCooldowns.delete(k);
        else this.cloneOrbitHitCooldowns.set(k, v - dt);
      }
      const orbitVar = this.weaponUltimates.orbit;
      const isAwakened = orbitRank >= WEAPON_DEFS.orbit.maxRank;
      const effOrbitRank = getNormalizedWeaponRank('orbit', orbitRank);
      const orbArea = Math.min(1.45, 1 + (stats.areaMult - 1) * 0.35);
      const cloneSatDmg =
        (16 + effOrbitRank * 7.5 + (isAwakened ? 13 : 0)) *
        stats.damageMult *
        1.8 *
        0.5 *
        (orbitVar === 'orbit_ram' ? 1.8 : orbitVar === 'orbit_halo' ? 1.35 : 1.0);
      const satCount =
        orbitVar === 'orbit_fortress' || orbitVar === 'orbit_halo'
          ? 4
          : orbitVar === 'orbit_ram' || orbitVar === 'orbit_magnet'
            ? 3
            : Math.max(2, Math.ceil(effOrbitRank * 0.7));
      const satRadius = (3.1 + effOrbitRank * 0.24) * orbArea;
      const hitRadius = (isAwakened ? 1.29 : 1.09) * Math.min(1.6, stats.areaMult);
      const satScale = orbitVar === 'orbit_ram' ? 1.22 : isAwakened ? 1.0 : 0.82;

      for (let i = 0; i < satCount; i++) {
        const ang = -this.orbitAngle * 1.08 + (i / satCount) * Math.PI * 2;
        const sx = this.cloneX + Math.cos(ang) * satRadius;
        const sz = this.cloneZ + Math.sin(ang) * satRadius;
        this.orbitVisuals.push({
          x: sx,
          z: sz,
          angle: ang,
          scale: satScale,
          ringIndex: 2,
        });
        const hits = this.grid.queryRadius(sx, sz, hitRadius + 1.2, this.queryBuf);
        for (let k = 0; k < hits.length; k++) {
          const e = hits[k];
          if (this.cloneOrbitHitCooldowns.has(e.id)) continue;
          const dx = e.x - sx;
          const dz = e.z - sz;
          if (dx * dx + dz * dz <= (hitRadius + e.radius) * (hitRadius + e.radius)) {
            this.cloneOrbitHitCooldowns.set(e.id, 0.28);
            this.damageEnemy(e, cloneSatDmg, false);
          }
        }
      }
    }

    // 3. Mirror ALL player's cooldown-driven equipped weapons & ultimates at 50% power!
    const cloneOrigin = {
      x: this.cloneX,
      z: this.cloneZ,
      heading: this.cloneHeading,
      damageScale: 0.5,
      isClone: true,
    };
    for (const id of WEAPON_ORDER) {
      if (id === 'orbit' || id === 'pendulum' || id === 'minkowski') continue;
      const rank = this.weaponRanks[id] ?? 0;
      if (rank <= 0) continue;

      const cd = (this.cloneWeaponCooldowns[id] ?? 0.2) - dt * stats.reloadMult;
      if (cd > 0) {
        this.cloneWeaponCooldowns[id] = cd;
        continue;
      }

      const nextCd = this.fireWeaponById(id, stats, false, cloneOrigin);
      this.cloneWeaponCooldowns[id] = typeof nextCd === 'number' ? nextCd : 0.6;
    }
  }

  private updatePlayerMovement(dt: number, speedMult: number): void {
    let ix = 0;
    let iy = 0;
    if (!this.suppressPlayerInput) {
      if (this.keys.has('a') || this.keys.has('q') || this.keys.has('arrowleft')) ix -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;
      if (this.keys.has('w') || this.keys.has('z') || this.keys.has('arrowup')) iy -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) iy += 1;

      if (this.pointerActive) {
        if (this.pointerMode === 'cursor') {
          const dx = this.cursorOffsetX;
          const dy = this.cursorOffsetY;
          const dist = Math.hypot(dx, dy);
          if (dist > 14) {
            const mag = Math.min(1, (dist - 14) / 64);
            ix = (dx / dist) * mag;
            iy = (dy / dist) * mag;
          }
        } else {
          const dx = this.pointerCurX - this.pointerOriginX;
          const dy = this.pointerCurY - this.pointerOriginY;
          const dist = Math.hypot(dx, dy);
          if (dist > 6) {
            const mag = Math.min(1, dist / 46);
            ix = (dx / dist) * mag;
            iy = (dy / dist) * mag;
          }
        }
      }
    }

    const len = Math.hypot(ix, iy);
    this.hasActiveMoveInput = len > 0.08;
    if (!this.suppressPlayerInput && (this.hasActiveMoveInput || Math.hypot(this.playerVx, this.playerVz) > 0.25)) {
      this.hasPlayerMoved = true;
    }
    if (len > 1) {
      ix /= len;
      iy /= len;
    }

    // Compensate isometric vertical foreshortening (camera elevation ~32.6°) so up/down feels identical to left/right
    const ISO_VERTICAL_COMP = 1.26;
    const iyComp = iy * ISO_VERTICAL_COMP;
    const S = 0.70710678;
    const worldDirX = (ix + iyComp) * S;
    const worldDirZ = (-ix + iyComp) * S;
    this.aegisInputAngle = this.hasActiveMoveInput ? Math.atan2(worldDirZ, worldDirX) : null;

    const maxSpeed = 10.5 * speedMult;
    const targetVx = worldDirX * maxSpeed;
    const targetVz = worldDirZ * maxSpeed;
    const blend = 1 - Math.exp(-16 * dt);

    const prevX = this.playerX;
    const prevZ = this.playerZ;
    this.playerVx += (targetVx - this.playerVx) * blend;
    this.playerVz += (targetVz - this.playerVz) * blend;
    const candX = this.playerX + this.playerVx * dt;
    const candZ = this.playerZ + this.playerVz * dt;

    const constrained = constrainToArena(
      this.config.arenaId,
      candX,
      candZ,
      prevX,
      prevZ,
      0.88 * this.playerScale,
      this.arenaSeed,
      this.arenaConstrainScratch
    );
    this.playerX = constrained.x;
    this.playerZ = constrained.z;

    const spdSq = this.playerVx * this.playerVx + this.playerVz * this.playerVz;
    if (spdSq > 0.45 * 0.45) {
      this.playerHeading = Math.atan2(this.playerVz, this.playerVx);
    }
  }

  private updateDirectorAndSpawners(dt: number): void {
    const dim = this.config.dimension;
    const maxCap = dim.regime === 'swarm' ? 300 : dim.regime === 'elite' ? 140 : MAX_ACTIVE_ENEMIES;

    // 1. Sequenced Faction Wave Blocks: arena's geometric faction leads early -> elites unlock -> late cross-faction anomalies
    const t = this.elapsedSec;
    const segIdx =
      t < 14 ? 0 : t < 36 ? 1 : t < 75 ? 2 : 3 + Math.floor((t - 75) / 30);
    if (segIdx !== this.waveSegmentIndex) {
      this.waveSegmentIndex = segIdx;
      const roster = this.getFactionRoster(this.config.arenaId);
      if (segIdx === 0) {
        this.activeSegmentKinds = [roster.fodder];
        this.salvoKind = roster.fodder;
      } else if (segIdx === 1) {
        this.activeSegmentKinds = [roster.fodder, roster.midA];
        this.salvoKind = roster.midA;
      } else if (segIdx === 2) {
        this.activeSegmentKinds = [roster.fodder, roster.midA, roster.midB, roster.elite];
        this.salvoKind = roster.midB;
      } else {
        const segPool = this.getFactionProgressionPool(t);
        this.activeSegmentKinds = segPool;
        this.salvoKind = segPool[(segIdx + 1) % segPool.length] ?? roster.elite;
      }
    }

    // 2. Measure visible enemies & rolling kill rate
    this.recentKillAcc *= Math.exp(-dt / 2.5);
    const killRate = this.recentKillAcc / 2.5;
    let visibleEnemies = 0;
    const visSq = 44 * 44;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      const dx = e.x - this.playerX;
      const dz = e.z - this.playerZ;
      if (dx * dx + dz * dz <= visSq) visibleEnemies++;
    }

    // Periodic 30s player-power evaluation: boosts elite presence & resilience only when dominating effortlessly
    this.powerCheckTimer -= dt;
    if (this.powerCheckTimer <= 0) {
      this.powerCheckTimer = 30.0;
      const hpRatio = this.hp / Math.max(1, this.maxHp);
      const avgKillRate = this.kills / Math.max(1, t);
      if (t >= 90 && hpRatio >= 0.72 && avgKillRate >= 9.5) {
        const excess = Math.min(1.0, (avgKillRate - 9.5) / 16.0);
        this.adaptivePowerHpMult = Math.min(1.42, this.adaptivePowerHpMult + 0.06 + excess * 0.06);
        this.adaptivePowerEliteBonus = Math.min(0.16, this.adaptivePowerEliteBonus + 0.025 + excess * 0.025);
      } else if (hpRatio < 0.45) {
        this.adaptivePowerHpMult = Math.max(1.0, this.adaptivePowerHpMult - 0.12);
        this.adaptivePowerEliteBonus = Math.max(0.0, this.adaptivePowerEliteBonus - 0.04);
      }
    }

    // Calibrated visible target: responsive 0-60s pressure (45-75s AFK target) & smooth ramp
    const earlyVisibleCap =
      t < 55
        ? dim.regime === 'swarm'
          ? 21
          : dim.regime === 'elite'
            ? 14
            : 18
        : t < 120
          ? dim.regime === 'swarm'
            ? 24
            : dim.regime === 'elite'
              ? 16
              : 20
          : t < 240
            ? dim.regime === 'swarm'
              ? 30
              : dim.regime === 'elite'
                ? 20
                : 25
            : (dim.regime === 'swarm' ? 36 : dim.regime === 'elite' ? 24 : 30) +
              Math.min(58, (t - 240) * 0.095);

    // Two explicit run-duration intensity checks: 4:15-5:00 (Check 1) & 7:15-8:00 (Check 2)
    const inCheck1 = t >= 255 && t <= 305;
    const inCheck2 = t >= 435 && t <= 485;
    const checkDensityBonus = inCheck2 ? 1.42 : inCheck1 ? 1.26 : 1.0;
    const baseTargetVisible = earlyVisibleCap * checkDensityBonus;

    let desiredDirector = inCheck2 ? 1.55 : inCheck1 ? 1.3 : 1.0;
    if (visibleEnemies < baseTargetVisible * 0.78) {
      desiredDirector += ((baseTargetVisible - visibleEnemies) / Math.max(1, baseTargetVisible)) * 1.25;
    } else if (visibleEnemies > baseTargetVisible * 1.12) {
      desiredDirector *= t < 210 ? 0.44 : 0.62;
    }
    if (killRate > 3.8 && t >= 75) {
      desiredDirector += Math.min(1.25, (killRate - 3.8) * 0.18);
    }
    if (t < 210 && this.hp < this.maxHp * 0.45 && visibleEnemies > baseTargetVisible * 0.8) {
      desiredDirector = Math.min(desiredDirector, 0.45);
    }
    const maxDirCap = t < 60 ? 1.75 : t < 160 ? 1.95 : t < 255 ? 2.45 : t < 435 ? 3.35 : 4.25;
    desiredDirector = Math.max(0.4, Math.min(maxDirCap, desiredDirector));
    this.directorIntensity += (desiredDirector - this.directorIntensity) * (1 - Math.exp(-dt * 2.0));

    // Smooth time-scaled simultaneous enemy cap: 20-26 early -> 26-50 (0:55-2:30) -> 50-135 (2:30-5m) -> 135-235 (5-9m) -> 235-300 (9m+)
    const guidedEarly = this.firstRunGuided && t < 14;
    const earlySoftCap = guidedEarly
      ? Math.round(6 + (t / 14) * 14)
      : t < 55
        ? Math.round(20 + (t / 55) * 6)
        : t < 150
          ? Math.round(26 + ((t - 55) / 95) * 24)
          : t < 300
            ? Math.round(48 + ((t - 150) / 150) * 87)
            : t < 540
              ? Math.round(135 + ((t - 300) / 240) * 100)
              : Math.min(300, Math.round(235 + ((t - 540) / 150) * 65));
    const coopCount = this.getCoopActivePlayerCount();
    const coopCapBoost = coopCount > 1 ? Math.min(1.6, 1 + 0.085 * (coopCount - 1)) : 1.0;
    const effectiveCap = Math.min(
      Math.round(maxCap * coopCapBoost),
      Math.round(earlySoftCap * coopCapBoost)
    );

    // Rotate active salvo within the current 30s segment's 2-3 archetypes
    this.salvoSwitchTimer -= dt;
    if (this.salvoSwitchTimer <= 0) {
      this.salvoSwitchTimer = 11 + this.worldRng() * 5;
      this.salvoKind = this.pickPhaseShape();
    }

    // 3. Endless Boss Milestones every 85s (strictly pauses next Colosse while one is active; Host-authoritative in Co-op)
    const isCoopGuest = Boolean(this.config.coop && !this.config.coop.isHost);
    if (!isCoopGuest && this.elapsedSec >= this.nextBossSec) {
      let currentActiveBosses = 0;
      for (let i = 0; i < this.enemies.length; i++) {
        if (this.enemies[i].isBoss && !this.enemies[i].isDecoy) currentActiveBosses++;
      }
      if (currentActiveBosses >= 1) {
        this.nextBossSec = this.elapsedSec + 10;
      } else {
        this.nextBossSec += BOSS_INTERVAL_SEC;
        const bossKind = this.pickArenaBossKind();
        this.bossesSpawned++;
        const pos = this.pickOffscreenPosition(5.0, 10.5);
        this.spawnEnemyAt(bossKind, pos.x, pos.z, true, true);
        this.showAlert(
          this.loc(
            `${this.getBossDisplayName(bossKind)} en approche`,
            `${this.getBossDisplayName(bossKind)} approaching`
          ),
          3.2
        );
        this.distortionPulse = Math.max(this.distortionPulse, 0.95);
        gameAudio.playBossSpawn();
      }
    }

    // 3b. Adaptive Endgame Director (engages at 7:30 Check 2 -> full Pac-Man 256 Overflow at 11:00+)
    if (t >= 450) {
      this.updateAdaptiveEndgameDirector(dt, maxCap);
    }
    if (t >= OVERFLOW_START_SEC && !this.overflowAlertShown) {
      this.overflowAlertShown = true;
      this.distortionPulse = Math.max(this.distortionPulse, 0.9);
      this.showAlert(
        this.loc(
          'ERR::0xFF · SECTEUR 256 // DÉBORDEMENT PROCÉDURAL',
          'ERR::0xFF · SECTOR 256 // PROCEDURAL OVERFLOW'
        ),
        4.2
      );
    }

    let activeRealBosses = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].isBoss && !this.enemies[i].isDecoy) activeRealBosses++;
    }

    // 3c. Hourglass Sanctum 100% Elite Pacing Director (NO fodder hordes — 4 to 8 active Time Guardians!)
    if (this.config.arenaId === 'hourglass_sanctum') {
      let activeGuardians = 0;
      for (let i = 0; i < this.enemies.length; i++) {
        const en = this.enemies[i];
        if (!en.isBoss && !en.isDecoy && en.kind !== 'chrono_mini' && en.hp > 0) activeGuardians++;
      }
      const targetGuardians =
        activeRealBosses > 0 ? 4 : t < 60 ? 4 : t < 150 ? 6 : 8;
      if (activeGuardians < targetGuardians) {
        const refillRate = activeGuardians < 2 ? 1.4 : 0.72;
        this.spawnAccumulator += refillRate * dt;
        const roster = this.getFactionRoster('hourglass_sanctum').elites;
        while (this.spawnAccumulator >= 1 && activeGuardians < targetGuardians) {
          this.spawnAccumulator -= 1;
          const pos = this.pickOffscreenPosition(4.5, 9.5);
          const pickIdx = Math.floor(this.worldRng() * roster.length);
          const kind = roster[pickIdx] ?? 'chrono_warden';
          this.spawnEnemyAt(kind, pos.x, pos.z, true, false);
          activeGuardians++;
        }
      } else {
        this.spawnAccumulator = Math.min(this.spawnAccumulator, 0.5);
      }
      return;
    }

    const bossApproachingOrActive = activeRealBosses > 0 || this.nextBossSec - this.elapsedSec <= 12;
    const bossSpawnThrottle = activeRealBosses > 0 ? 0.5 : 1.0;

    // 4. Special Colored Waves (strictly isolated to active arena; paused when a Boss is approaching/active)
    if (t >= 28 && !bossApproachingOrActive) {
      const waveRateMult = 1 + Math.min(15, t / 60) * 0.04;
      this.hordeWaveTimer -=
        dt * (0.88 + Math.max(0, this.directorIntensity - 1) * 0.32) * waveRateMult * bossSpawnThrottle;
      if (this.hordeWaveTimer <= 0 && this.enemies.length < effectiveCap + 6 && visibleEnemies < baseTargetVisible * 1.45) {
        this.hordeWaveTimer =
          dim.regime === 'swarm'
            ? Math.max(14, 22 - t * 0.01)
            : Math.max(17, 27 - t * 0.01);
        // Prevent a Charging Rush Horde from stacking simultaneously on top of a Special Wave
        this.traversalSquadTimer = Math.max(this.traversalSquadTimer, 9.0);

        const wave =
          SPECIAL_WAVES.find((w) => w.arenaId === this.config.arenaId) ?? SPECIAL_WAVES[0];
        const factionPool = this.getFactionProgressionPool(t);
        // Strict arena isolation: special waves ONLY spawn the active arena's faction enemies
        const wavePool: EnemyKind[] = factionPool;
        const rawCount =
          dim.regime === 'swarm'
            ? Math.min(26, 10 + Math.floor(t / 70) * 2)
            : dim.regime === 'elite'
              ? 5 + Math.min(6, Math.floor(t / 120))
              : Math.min(18, 8 + Math.floor(t / 75) * 2);
        const count = Math.max(5, Math.min(rawCount, Math.max(5, effectiveCap + 8 - this.enemies.length)));

        // Spawn across 2 opposed arcs leaving two generous ~52-degree navigable escape corridors
        const baseArcAngle = this.worldRng() * Math.PI * 2;
        const arcSpan = Math.PI * 0.68;
        const halfCount = Math.ceil(count / 2);

        for (let i = 0; i < count; i++) {
          const isSecondArc = i >= halfCount;
          const idxInArc = isSecondArc ? i - halfCount : i;
          const arcLen = isSecondArc ? Math.max(1, count - halfCount) : Math.max(1, halfCount);
          const u = arcLen > 1 ? idxInArc / (arcLen - 1) : 0.5;
          const ang = baseArcAngle + (isSecondArc ? Math.PI : 0) + (u - 0.5) * arcSpan;
          const r = this.getOffscreenEdgeDist(ang) + 5.0 + this.worldRng() * 8.0;
          let wx = this.playerX + Math.cos(ang) * r;
          let wz = this.playerZ + Math.sin(ang) * r;
          if (this.isPositionBlockedByArena(wx, wz, 1.4)) {
            const valid = this.pickOffscreenPosition(5.0, 12.0);
            wx = valid.x;
            wz = valid.z;
          }
          const waveKind = wavePool[i % wavePool.length];
          const waveElite =
            (dim.regime === 'elite' || this.isFactionEliteKind(waveKind) || (this.config.missionTier ?? 1) >= 8) &&
            t >= 30 &&
            i % 3 === 0;
          this.spawnEnemyAt(waveKind, wx, wz, waveElite, false, {
            waveTintHex: wave.tintHex,
            waveHpMult: wave.hpMult,
            waveSpeedMult: wave.speedMult,
          });
        }
        this.activeWaveLabel = wave.label;
        this.activeWaveTimer = 6.0;
      }
    }

    // 5. Charging Rush Hordes (starts at 20s, faction-native chargers sweeping past player motion)
    if (t >= 20 && !bossApproachingOrActive) {
      this.traversalSquadTimer -= dt * bossSpawnThrottle;
      if (this.traversalSquadTimer <= 0 && this.enemies.length < effectiveCap + 4 && visibleEnemies < baseTargetVisible * 1.4) {
        this.traversalSquadTimer = Math.max(13, 19 - t * 0.01) + this.worldRng() * 4.5;
        this.hordeWaveTimer = Math.max(this.hordeWaveTimer, 7.5);
        const baseSquad = t < 140 ? 7 + Math.floor(this.worldRng() * 4) : 11 + Math.floor(this.worldRng() * 7);
        const squadCount = Math.max(4, Math.min(baseSquad, Math.max(4, effectiveCap + 6 - this.enemies.length)));
        const roster = this.getFactionRoster(this.config.arenaId);
        const squadPool: EnemyKind[] =
          t < 45
            ? [roster.fodder, roster.midA]
            : t < 110
              ? [roster.fodder, roster.midA, roster.midB]
              : [roster.fodder, roster.midA, roster.midB, roster.elite];
        const squadRot = Math.floor(this.worldRng() * squadPool.length);
        const ang = this.worldRng() * Math.PI * 2;
        const spawnR = this.getOffscreenEdgeDist(ang) + 6.5 + this.worldRng() * 4.5;
        const baseX = this.playerX + Math.cos(ang) * spawnR;
        const baseZ = this.playerZ + Math.sin(ang) * spawnR;
        const targetX = this.playerX + this.playerVx * 0.56 + (this.worldRng() - 0.5) * 1.6;
        const targetZ = this.playerZ + this.playerVz * 0.56 + (this.worldRng() - 0.5) * 1.6;

        const dirX = -Math.cos(ang);
        const dirZ = -Math.sin(ang);
        const perpX = -dirZ;
        const perpZ = dirX;

        for (let s = 0; s < squadCount; s++) {
          const memberKind = squadPool[(s + squadRot) % squadPool.length];
          const jitterAng = this.worldRng() * Math.PI * 2;
          const jitterR = Math.pow(this.worldRng(), 0.65) * 6.5;
          const depthJitter = (this.worldRng() - 0.5) * 8.0;
          const sideJitter = (this.worldRng() - 0.5) * 4.4;
          let sx =
            baseX +
            Math.cos(jitterAng) * jitterR +
            perpX * sideJitter -
            dirX * Math.max(-1.5, depthJitter);
          let sz =
            baseZ +
            Math.sin(jitterAng) * jitterR +
            perpZ * sideJitter -
            dirZ * Math.max(-1.5, depthJitter);

          if (
            this.config.arenaId === 'colossal_island' &&
            !isOnColossalTerrain(sx, sz, 1.3, this.arenaSeed)
          ) {
            const valid = this.pickOffscreenPosition(5.0, 11.5);
            sx = valid.x;
            sz = valid.z;
          }

          const toTx = targetX - sx;
          const toTz = targetZ - sz;
          const toLen = Math.hypot(toTx, toTz) || 1;
          const kindSpd =
            memberKind === 'cube_heavy' || memberKind === 'dodeca_guard' || memberKind === 'obelisk_colossus'
              ? 6.9
              : memberKind === 'spike_star' || memberKind === 'torus_weaver'
                ? 7.3
                : memberKind === 'octa_drone' || memberKind === 'torus_disc' || memberKind === 'pylon_spark'
                  ? 8.0
                  : 8.4;
          const baseSpeed = kindSpd * 1.25 * this.config.dimension.enemySpeedMult;
          const indivSpeed = baseSpeed * (0.9 + this.worldRng() * 0.2);

          this.spawnEnemyAt(memberKind, sx, sz, false, false, {
            isChargingSquad: this.config.arenaId !== 'colossal_island',
            chargeVx: (toTx / toLen) * indivSpeed,
            chargeVz: (toTz / toLen) * indivSpeed,
          });
        }
      }
    }

    // 5b. Intercept Crescent Squad ahead of player motion (faction pursuing formation)
    if (t >= 32) {
      this.interceptWaveTimer -= dt * bossSpawnThrottle;
      const moveSpd = Math.hypot(this.playerVx, this.playerVz);
      if (this.interceptWaveTimer <= 0 && moveSpd > 1.2 && this.enemies.length < effectiveCap + 5) {
        this.interceptWaveTimer = Math.max(16, 25 - t * 0.012) + this.worldRng() * 5;
        const arcCount = t < 150 ? 7 : 9;
        const heading = Math.atan2(this.playerVz, this.playerVx);
        const roster = this.getFactionRoster(this.config.arenaId);
        const flankPool: EnemyKind[] =
          t < 60
            ? [roster.fodder, roster.midA]
            : [roster.fodder, roster.midA, roster.midB];
        for (let a = 0; a < arcCount; a++) {
          const u = arcCount > 1 ? a / (arcCount - 1) - 0.5 : 0;
          const ang = heading + u * 1.15;
          const r = this.getOffscreenEdgeDist(ang) + 4.0 + Math.abs(u) * 2.4;
          let ix = this.playerX + Math.cos(ang) * r;
          let iz = this.playerZ + Math.sin(ang) * r;
          if (this.isPositionBlockedByArena(ix, iz, 1.4)) {
            const valid = this.pickOffscreenPosition(4.0, 9.5);
            ix = valid.x;
            iz = valid.z;
          }
          const isCenter = a === Math.floor(arcCount / 2);
          const isLead = isCenter && t >= 35;
          const iKind: EnemyKind = isLead
            ? roster.elite
            : isCenter
              ? roster.midA
              : flankPool[a % flankPool.length];
          this.spawnEnemyAt(iKind, ix, iz, isLead, false, { waveSpeedMult: 1.22 });
        }
      }
    }

    // 6. Continuous Wave-Sequenced Spawning calibrated for 45-75s AFK & 5-8m casual pacing
    const earlyRamp =
      t < 24
        ? 0.94 + (t / 24) * 0.06
        : 1.0;
    const coopDiffMult = this.getCoopDifficultyMult();
    const coopEarlyRamp =
      this.config.coop && t < 150
        ? 0.48 + (t / 150) * 0.52
        : 1.0;
    const baseRate = guidedEarly
      ? 0.65 + (t / 14) * 0.85
      : (2.28 + Math.min(14.5, t * 0.021)) * earlyRamp * coopEarlyRamp;
    const ratePerSec =
      (guidedEarly
        ? baseRate
        : baseRate *
          dim.spawnMult *
          this.merit.enemySpawnMult *
          this.runModifierAgg.enemyRateMult *
          this.directorIntensity *
          coopDiffMult) *
      bossSpawnThrottle;
    const tierThreat = computeMissionTierThreat(this.config.missionTier);
    const effectiveEliteChance = guidedEarly
      ? 0
      : Math.min(
          0.95,
          (dim.eliteChance +
            this.merit.eliteChanceBonus +
            this.adaptivePowerEliteBonus +
            tierThreat.eliteBonus +
            this.runModifierAgg.eliteChanceBonus) *
            (t < 25 ? 0.35 : t < 75 ? 0.65 : t < 140 ? 0.88 : 1.15) *
            (coopDiffMult > 1 ? Math.pow(coopDiffMult, 0.42) * coopEarlyRamp : 1)
        );
    this.spawnAccumulator += ratePerSec * dt;

    while (this.spawnAccumulator >= 1 && this.enemies.length < effectiveCap) {
      this.spawnAccumulator -= 1;
      const pos = this.pickOffscreenPosition(4.0, 10.5);
      const kind = guidedEarly ? this.getFactionFodderKind() : this.pickEnemyKind();
      const eliteRoll = guidedEarly
        ? false
        : t > 16 || (dim.regime === 'elite' && t > 10)
          ? this.worldRng() < effectiveEliteChance || (this.isFactionEliteKind(kind) && this.worldRng() < 0.55)
          : false;
      this.spawnEnemyAt(kind, pos.x, pos.z, eliteRoll, false);
    }
  }

  private updateAdaptiveEndgameDirector(dt: number, maxCap: number): void {
    const t = this.elapsedSec;
    const profile = this.profilePlayerBuild();

    // 1) Subtle background infiltration: procedural Chimeras (rarer & smaller packs before 12m Overflow)
    const overflowLvl = this.getOverflowIntensity();
    this.chimeraSoloTimer -= dt;
    if (this.chimeraSoloTimer <= 0 && this.enemies.length < maxCap - 6) {
      this.chimeraSoloTimer =
        overflowLvl > 0
          ? Math.max(5.5, 11.5 - overflowLvl * 4.5) + this.worldRng() * 3.0
          : Math.max(14.0, 24.0 - (t - 480) * 0.015) + this.worldRng() * 5.0;
      const count = overflowLvl > 0.3 ? (this.worldRng() < 0.55 ? 3 : 2) : this.worldRng() < 0.35 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const pos = this.pickOffscreenPosition(4.5, 10.5);
        this.spawnProceduralChimera(pos.x, pos.z, profile, false, overflowLvl > 0 && this.worldRng() < 0.72);
      }
    }

    // 2) Major Adaptive Gambits every ~26-42s during 9-15+ min endgame
    this.adaptiveGambitTimer -= dt;
    if (this.adaptiveGambitTimer > 0) return;

    const baseInterval = Math.max(24, 40 - (t - 540) * 0.018);
    this.adaptiveGambitTimer = baseInterval + this.worldRng() * 8;
    this.adaptiveGambitCount++;

    const activeBossCount = this.getActiveRealBossCount();

    type GambitId = 'encirclement_pincer' | 'mega_swarm' | 'multi_boss' | 'chimera_pack';
    const weights: Array<{ id: GambitId; w: number }> = [
      {
        id: 'encirclement_pincer',
        w: 1.0 + (profile.rangedScore >= profile.meleeScore ? 1.1 : 0) + (profile.mobilityScore >= 4 ? 0.9 : 0),
      },
      {
        id: 'mega_swarm',
        w: 1.0 + (profile.aoeScore < 6 ? 1.2 : 0.4) + (profile.rangedScore > 6 ? 0.6 : 0),
      },
      {
        id: 'chimera_pack',
        w: 0.95 + Math.min(0.85, (t - 540) / 360),
      },
    ];

    // Multi-boss Convergence unlocks at 10+ min ONLY when zero Colossi are currently active (max 2 simultaneous bosses globally)
    const isCoopGuestGambit = Boolean(this.config.coop && !this.config.coop.isHost);
    if (!isCoopGuestGambit && t >= 600 && activeBossCount === 0) {
      weights.push({
        id: 'multi_boss',
        w: 0.9 + (profile.sustainScore >= 5 ? 1.25 : 0.35) + 0.5,
      });
    }

    const eligible = weights.filter((g) => g.id !== this.lastAdaptiveGambit);
    const totalW = eligible.reduce((acc, g) => acc + g.w, 0);
    let roll = this.worldRng() * totalW;
    let chosen: GambitId = eligible[0].id;
    for (let i = 0; i < eligible.length; i++) {
      roll -= eligible[i].w;
      if (roll <= 0) {
        chosen = eligible[i].id;
        break;
      }
    }
    this.lastAdaptiveGambit = chosen;

    if (chosen === 'chimera_pack') {
      const packSize = Math.min(4, 2 + Math.floor((t - 540) / 240));
      const baseAng = this.worldRng() * Math.PI * 2;
      for (let i = 0; i < packSize; i++) {
        if (this.enemies.length >= maxCap + 8) break;
        const ang = baseAng + (i / packSize) * Math.PI * 2 + (this.worldRng() - 0.5) * 0.35;
        const r = this.getOffscreenEdgeDist(ang) + 4.5 + this.worldRng() * 5.0;
        let cx = this.playerX + Math.cos(ang) * r;
        let cz = this.playerZ + Math.sin(ang) * r;
        if (this.isPositionBlockedByArena(cx, cz, 1.4)) {
          const valid = this.pickOffscreenPosition(4.5, 10.5);
          cx = valid.x;
          cz = valid.z;
        }
        this.spawnProceduralChimera(cx, cz, profile);
      }
      return;
    }

    if (chosen === 'multi_boss') {
      const currentBosses = this.getActiveRealBossCount();
      if (currentBosses > 0) return;
      const spawnCount = Math.min(2, MAX_SIMULTANEOUS_BOSSES - currentBosses);
      const hpScale = 0.78;
      const spawnedKinds: BossKind[] = [];
      const baseAng = this.worldRng() * Math.PI * 2;
      for (let b = 0; b < spawnCount; b++) {
        const bKind = this.pickArenaBossKind(spawnedKinds);
        spawnedKinds.push(bKind);
        this.bossesSpawned++;
        const ang = baseAng + (b / spawnCount) * Math.PI * 2;
        const dist = this.getOffscreenEdgeDist(ang) + 5.5 + this.worldRng() * 4.0;
        let bx = this.playerX + Math.cos(ang) * dist;
        let bz = this.playerZ + Math.sin(ang) * dist;
        if (this.isPositionBlockedByArena(bx, bz, 2.4)) {
          const valid = this.pickOffscreenPosition(5.5, 11.0);
          bx = valid.x;
          bz = valid.z;
        }
        this.spawnEnemyAt(bKind, bx, bz, true, true, { waveHpMult: hpScale });
      }
      this.showAlert(
        this.loc('Double Colosse en approche', 'Twin Colossi Converging'),
        3.2
      );
      this.distortionPulse = Math.max(this.distortionPulse, 0.95);
      gameAudio.playBossSpawn();
      return;
    }

    if (chosen === 'encirclement_pincer') {
      // Coordinated perimeter encirclement + twin flanking interceptors
      const ringCount = Math.min(20, 12 + Math.floor((t - 540) / 140) * 2);
      const roster = this.getFactionRoster(this.config.arenaId);
      const ringKind: EnemyKind = profile.rangedScore > profile.meleeScore ? roster.midB : roster.fodder;
      for (let i = 0; i < ringCount; i++) {
        if (this.enemies.length >= maxCap + 6) break;
        const ang = (i / ringCount) * Math.PI * 2;
        const dist = this.getOffscreenEdgeDist(ang) + 4.0 + this.worldRng() * 3.5;
        let sx = this.playerX + Math.cos(ang) * dist;
        let sz = this.playerZ + Math.sin(ang) * dist;
        if (this.isPositionBlockedByArena(sx, sz, 1.3)) {
          const valid = this.pickOffscreenPosition(4.0, 9.5);
          sx = valid.x;
          sz = valid.z;
        }
        this.spawnEnemyAt(ringKind, sx, sz, i % 5 === 0, false, {
          waveSpeedMult: 1.15,
          waveHpMult: 0.95,
        });
      }
      for (let c = 0; c < 2; c++) {
        const pos = this.pickOffscreenPosition(4.5, 9.5);
        this.spawnProceduralChimera(pos.x, pos.z, profile);
      }
      return;
    }

    // chosen === 'mega_swarm': dense crescent rush + heavy vanguard + silent Chimeras
    const swarmCount = Math.min(34, 22 + Math.floor((t - 540) / 120) * 3);
    const arcCenter = this.worldRng() * Math.PI * 2;
    for (let i = 0; i < swarmCount; i++) {
      if (this.enemies.length >= maxCap + 12) break;
      const spread = ((i / Math.max(1, swarmCount - 1)) - 0.5) * Math.PI * 1.35;
      const ang = arcCenter + spread;
      const dist = this.getOffscreenEdgeDist(ang) + 4.2 + (i % 3) * 2.2;
      let sx = this.playerX + Math.cos(ang) * dist;
      let sz = this.playerZ + Math.sin(ang) * dist;
      if (this.isPositionBlockedByArena(sx, sz, 1.3)) {
        const valid = this.pickOffscreenPosition(4.2, 10.5);
        sx = valid.x;
        sz = valid.z;
      }
      const roster = this.getFactionRoster(this.config.arenaId);
      const isVanguard = i % 7 === 0;
      const swarmPool: EnemyKind[] = [roster.fodder, roster.midA, roster.midB, roster.fodder];
      const kind: EnemyKind = isVanguard
        ? roster.elite
        : swarmPool[i % swarmPool.length];
      this.spawnEnemyAt(kind, sx, sz, isVanguard, false, {
        waveSpeedMult: isVanguard ? 1.05 : 1.18,
        waveHpMult: isVanguard ? 1.2 : 0.85,
      });
    }
    for (let c = 0; c < 2; c++) {
      const pos = this.pickOffscreenPosition(5.0, 10.5);
      this.spawnProceduralChimera(pos.x, pos.z, profile);
    }
  }

  private getFactionRoster(arenaId: SpawnArenaId): {
    fodder: StandardEnemyKind;
    midA: StandardEnemyKind;
    midB: StandardEnemyKind;
    elite: StandardEnemyKind;
    elites: StandardEnemyKind[];
  } {
    switch (arenaId) {
      case 'base':
        return {
          fodder: 'cube_scout',
          midA: 'cube_heavy',
          midB: 'cube_heavy',
          elite: 'cube_artillery',
          elites: ['cube_artillery', 'cube_fort'],
        };
      case 'fog_desert':
        return {
          fodder: 'tetra_dart',
          midA: 'spike_star',
          midB: 'tetra_archer',
          elite: 'tetra_archer',
          elites: ['tetra_archer', 'tetra_laser'],
        };
      case 'abyss':
        return {
          fodder: 'torus_disc',
          midA: 'torus_weaver',
          midB: 'torus_weaver',
          elite: 'torus_sentinel',
          elites: ['torus_sentinel', 'torus_healer'],
        };
      case 'colossal_island':
        return {
          fodder: 'octa_drone',
          midA: 'prism_turret',
          midB: 'dodeca_guard',
          elite: 'octa_prism',
          elites: ['octa_prism', 'octa_summoner', 'octa_shielder'],
        };
      case 'columns_zone':
        return {
          fodder: 'pylon_spark',
          midA: 'obelisk_colossus',
          midB: 'chrono_sentinel',
          elite: 'pylon_warden',
          elites: ['pylon_warden', 'pylon_tesla', 'pylon_amplifier'],
        };
      case 'hourglass_sanctum':
        return {
          fodder: 'chrono_warden',
          midA: 'chrono_lancer',
          midB: 'chrono_sniper',
          elite: 'chrono_phantom',
          elites: [
            'chrono_warden',
            'chrono_sniper',
            'chrono_lancer',
            'chrono_phantom',
            'chrono_dialist',
            'chrono_echo',
            'chrono_summoner',
          ],
        };
      default:
        return {
          fodder: 'cube_scout',
          midA: 'cube_heavy',
          midB: 'cube_heavy',
          elite: 'cube_artillery',
          elites: ['cube_artillery', 'cube_fort'],
        };
    }
  }

  private getFactionFodderKind(): StandardEnemyKind {
    return this.getFactionRoster(this.config.arenaId).fodder;
  }

  private isFactionEliteKind(kind: EnemyKind): boolean {
    return (
      kind === 'cube_artillery' ||
      kind === 'cube_fort' ||
      kind === 'tetra_archer' ||
      kind === 'tetra_laser' ||
      kind === 'torus_sentinel' ||
      kind === 'torus_healer' ||
      kind === 'octa_prism' ||
      kind === 'octa_summoner' ||
      kind === 'octa_shielder' ||
      kind === 'pylon_warden' ||
      kind === 'pylon_tesla' ||
      kind === 'pylon_amplifier' ||
      kind === 'chrono_warden' ||
      kind === 'chrono_sniper' ||
      kind === 'chrono_lancer' ||
      kind === 'chrono_phantom' ||
      kind === 'chrono_dialist' ||
      kind === 'chrono_echo'
    );
  }

  private getFactionProgressionPool(t: number): EnemyKind[] {
    const r = this.getFactionRoster(this.config.arenaId);
    if (t < 24) return [r.fodder];
    if (t < 52) return [r.fodder, r.midA];
    if (t < 92) return [r.fodder, r.midA, r.midB];
    return [r.fodder, r.midA, r.midB, ...r.elites];
  }

  private pickPhaseShape(): EnemyKind {
    const t = this.elapsedSec;
    const r = this.worldRng();
    const roster = this.getFactionRoster(this.config.arenaId);
    const pickElite = () =>
      roster.elites[Math.floor(this.worldRng() * roster.elites.length)] ?? roster.elite;
    // 0:00 - 0:14: Pure faction fodder opener
    if (t < 14) {
      return roster.fodder;
    }
    // 0:14 - 0:42: Faction fodder + first mid-tier bruiser
    if (t < 42) {
      return r < 0.64 ? roster.fodder : roster.midA;
    }
    // 0:42 - 1:25: Full faction core + early elite introduction
    if (t < 85) {
      if (r < 0.44) return roster.fodder;
      if (r < 0.72) return roster.midA;
      if (r < 0.90) return roster.midB;
      return pickElite();
    }
    // 1:25+: Weighted faction roster (with rare late anomaly guests from activeSegmentKinds)
    if (r < 0.34) return roster.fodder;
    if (r < 0.60) return roster.midA;
    if (r < 0.80) return roster.midB;
    return pickElite();
  }

  private pickEnemyKind(): EnemyKind {
    if (this.elapsedSec < 12) return this.getFactionFodderKind();
    if (this.worldRng() < 0.38 && this.activeSegmentKinds.includes(this.salvoKind)) {
      return this.salvoKind;
    }
    return this.pickPhaseShape();
  }

  private isEnemyHeavy(e: Enemy): boolean {
    return (
      e.isBoss ||
      isBossKind(e.kind) ||
      e.modifier === 'big' ||
      e.modifier === 'miniboss' ||
      e.modifier === 'nemesis' ||
      e.radius >= 2.0 ||
      e.kind === 'obelisk_colossus' ||
      e.kind === 'pylon_warden' ||
      e.kind === 'cube_fort' ||
      e.kind === 'pylon_amplifier' ||
      e.kind === 'chrono_warden' ||
      e.kind === 'chrono_dialist' ||
      e.kind === 'chrono_echo'
    );
  }

  private rollEnemyModifier(isBoss: boolean, forced?: EnemyModifierId): EnemyModifierId | undefined {
    if (forced) return forced;
    const r = this.worldRng();
    const earlyWindow = this.elapsedSec < 180;
    if (isBoss) {
      // Mini-Boss on bosses: exact 1 / 100 (0.01) chance
      if (r < 0.01) return 'miniboss';
      if (r < 0.018) return 'nemesis';
      if (r < 0.032) return 'siphon';
      if (r < (earlyWindow ? 0.04 : 0.055)) return 'glitch';
      if (r < 0.08) return 'big';
      if (r < 0.105) return 'phase';
      if (r < 0.13) return 'aegis';
      if (r < 0.155) return 'volatile';
      return undefined;
    }
    // Armored (aegis): ~1/50 (0.02) active throughout the run (after 8s warmup)
    if (this.elapsedSec >= 8 && r < 0.02) return 'aegis';
    // Mini-Boss on standard enemies: gated with a 75s cooldown and max 1 live Mini-Boss at once
    if (
      this.elapsedSec >= 35 &&
      this.elapsedSec - this.lastMiniBossSpawnSec >= 75 &&
      r >= 0.02 &&
      r < 0.022
    ) {
      let miniBossAlive = false;
      for (let i = 0; i < this.enemies.length; i++) {
        const en = this.enemies[i];
        if (en.hp > 0 && en.modifier === 'miniboss') {
          miniBossAlive = true;
          break;
        }
      }
      if (!miniBossAlive) return 'miniboss';
    }
    // Grace period in the first 60s for the other heavy mutations
    if (this.elapsedSec < 60) return undefined;

    const m = r - 0.022;
    if (this.elapsedSec >= 180 && m < 0.00045) return 'nemesis';
    if (this.elapsedSec >= 110 && m < 0.0018) return 'siphon';
    if (m < 0.0052) return 'phase';
    if (m < 0.0105) return 'volatile';
    if (this.elapsedSec >= 90 && m < 0.0155) return 'big';
    const glitchSpan = earlyWindow ? 0.001 : 0.0032;
    if (m < 0.0155 + glitchSpan) return 'glitch';
    return undefined;
  }

  public spawnEnemyAt(
    kind: EnemyKind,
    x: number,
    z: number,
    isElite: boolean,
    isBoss: boolean,
    opts?: {
      waveTintHex?: number;
      waveHpMult?: number;
      waveSpeedMult?: number;
      forcedModifier?: EnemyModifierId;
      forcedArmorTier?: 1 | 2 | 3 | 4;
      disableRandomModifier?: boolean;
      isChargingSquad?: boolean;
      chargeVx?: number;
      chargeVz?: number;
      chimeraSpec?: ChimeraSpec;
      isDecoy?: boolean;
      decoyLife?: number;
      isSplitChild?: boolean;
      isEscort?: boolean;
      escortLeaderId?: number;
      escortAngleOffset?: number;
      escortRadius?: number;
      projectileScaleMult?: number;
      radiusScaleMult?: number;
      fortProducerId?: number;
      fortStaging?: boolean;
      fortStageAngle?: number;
      forcedTemporalPowers?: TemporalPowerId[];
      forcedTemporalCharges?: number;
    }
  ): Enemy {
    // Procedural Chimeras and Mirage decoys are 100% off-Codex!
    if (!opts?.chimeraSpec && !opts?.isDecoy && !this.encounteredEnemies.has(kind)) {
      this.encounteredEnemies.add(kind);
      this.encounteredDirty = true;
    }
    const arenaDiffMult = getSpawnArenaDef(this.config.arenaId).difficultyMult;
    // Smooth 0-3m arena difficulty ramp so higher arenas feel demanding immediately without stalling Lv.1-4 builds
    const t = this.elapsedSec;
    const arenaRampT = Math.min(1, t / 180);
    const arenaEffMult = 1 + (arenaDiffMult - 1) * (0.48 + 0.52 * arenaRampT);
    const GLOBAL_ENEMY_HP_MULT = 1.0;
    const adaptiveEndgameScale =
      this.directorIntensity > 2.4 ? 1 + (this.directorIntensity - 2.4) * 0.12 : 1;

    // Progressive Difficulty Curve (audited across all 6 arenas at 2m / 5m / 8m / 10m+):
    // 0:00-3:00: fluid early ramp; 3:00-5:00: clear midgame build check;
    // 5:00-8:00: steady climb matching 4-weapon + ultimate power; 8:00-11:00+: intense survival -> Overflow
    const timeHpCurve =
      t <= 180
        ? 1.0 + t * 0.005
        : t <= 300
          ? 1.9 + (t - 180) * 0.022
          : t <= 480
            ? 4.54 + (t - 300) * 0.072
            : t <= 660
              ? 17.5 + (t - 480) * 0.24
              : 60.7 + 78.0 * (Math.pow(1 + (t - 660) / 56, 1.56) - 1);

    const tierThreat = computeMissionTierThreat(this.config.missionTier);
    const arenaHpFactor = isBoss ? Math.pow(arenaEffMult, 0.82) : arenaEffMult;
    const tierHpFactor = isBoss ? Math.pow(tierThreat.hpMult, 0.86) : tierThreat.hpMult;
    const scaleTime =
      (timeHpCurve + (this.level - 1) * 0.022) *
      (isBoss ? Math.max(0.8, this.config.dimension.hpMult * 0.82) : this.config.dimension.hpMult) *
      this.merit.enemyHpMult *
      this.runModifierAgg.enemyHpMult *
      GLOBAL_ENEMY_HP_MULT *
      arenaHpFactor *
      tierHpFactor *
      adaptiveEndgameScale *
      (isBoss ? Math.min(1.2, this.adaptivePowerHpMult) : this.adaptivePowerHpMult) *
      this.getCoopDifficultyMult() *
      (opts?.waveHpMult ?? 1);

    // Tapered boss defeat scaling (avoids double-compounding on top of timeHpCurve)
    const bossDefeatScale =
      this.bossesDefeated <= 6
        ? 1 + this.bossesDefeated * 0.34
        : 3.04 + Math.sqrt((this.bossesDefeated - 6) * 0.72);

    let baseHp = 16;
    let radius = 0.65;
    let speed = 3.8;
    let damage = 8;
    let xpValue = 4;

    const pushBossSpawnRing = (maxRadius: number, life: number) => {
      this.rings.push({
        id: this.nextId++,
        x,
        z,
        radius: 1.1,
        maxRadius,
        life,
        maxLife: life,
        tone: 'vermilion',
      });
    };

    switch (kind) {
      case 'tetra_dart':
        baseHp = 9;
        radius = 0.56;
        speed = 5.18;
        damage = 9;
        xpValue = 3;
        break;
      case 'octa_drone':
        baseHp = 16;
        radius = 0.72;
        speed = 3.75;
        damage = 8;
        xpValue = 5;
        break;
      case 'cube_heavy':
        baseHp = 30;
        radius = 0.92;
        speed = 2.65;
        damage = 11;
        xpValue = 9;
        break;
      case 'prism_turret':
        baseHp = 26;
        radius = 0.84;
        speed = 2.95;
        damage = 11;
        xpValue = 9;
        break;
      case 'orb_caster':
        baseHp = 24;
        radius = 0.82;
        speed = 3.15;
        damage = 10;
        xpValue = 9;
        break;
      case 'spike_star':
        baseHp = 36;
        radius = 0.96;
        speed = 3.25;
        damage = 12;
        xpValue = 12;
        break;
      case 'dodeca_guard':
        baseHp = 58;
        radius = 1.08;
        speed = 2.55;
        damage = 14;
        xpValue = 15;
        break;
      case 'obelisk_colossus':
        baseHp = 82;
        radius = 1.28;
        speed = 2.35;
        damage = 16;
        xpValue = 22;
        break;
      case 'torus_weaver':
        baseHp = 32;
        radius = 0.88;
        speed = 3.7;
        damage = 11;
        xpValue = 12;
        break;
      case 'chrono_sentinel':
        baseHp = 64;
        radius = 1.06;
        speed = 2.55;
        damage = 14;
        xpValue = 18;
        break;
      case 'cube_scout':
        baseHp = 11;
        radius = 0.56;
        speed = 4.65;
        damage = 8;
        xpValue = 3;
        break;
      case 'cube_artillery':
        baseHp = 48;
        radius = 1.02;
        speed = 2.35;
        damage = 14;
        xpValue = 16;
        break;
      case 'cube_fort':
        baseHp = 108;
        radius = 1.26;
        speed = 1.85;
        damage = 15;
        xpValue = 22;
        break;
      case 'tetra_archer':
        baseHp = 42;
        radius = 0.9;
        speed = 3.25;
        damage = 12;
        xpValue = 14;
        break;
      case 'tetra_laser':
        baseHp = 50;
        radius = 0.98;
        speed = 2.95;
        damage = 14;
        xpValue = 18;
        break;
      case 'torus_disc':
        baseHp = 13;
        radius = 0.62;
        speed = 4.55;
        damage = 9;
        xpValue = 4;
        break;
      case 'torus_sentinel':
        baseHp = 58;
        radius = 1.08;
        speed = 2.85;
        damage = 14;
        xpValue = 18;
        break;
      case 'torus_healer':
        baseHp = 64;
        radius = 1.1;
        speed = 2.9;
        damage = 11;
        xpValue = 20;
        break;
      case 'octa_prism':
        baseHp = 52;
        radius = 1.02;
        speed = 3.05;
        damage = 14;
        xpValue = 17;
        break;
      case 'octa_summoner':
        baseHp = 70;
        radius = 1.08;
        speed = 2.75;
        damage = 12;
        xpValue = 20;
        break;
      case 'octa_shielder':
        baseHp = 64;
        radius = 1.06;
        speed = 2.55;
        damage = 12;
        xpValue = 24;
        break;
      case 'pylon_spark':
        baseHp = 15;
        radius = 0.62;
        speed = 4.75;
        damage = 9;
        xpValue = 5;
        break;
      case 'pylon_warden':
        baseHp = 62;
        radius = 1.18;
        speed = 2.4;
        damage = 15;
        xpValue = 22;
        break;
      case 'pylon_tesla':
        baseHp = 56;
        radius = 1.04;
        speed = 3.25;
        damage = 13;
        xpValue = 21;
        break;
      case 'pylon_amplifier':
        baseHp = 72;
        radius = 1.18;
        speed = 1.85;
        damage = 12;
        xpValue = 24;
        break;
      // --- Arena 6: Les Sabliers (100% Elite Time Guardians — calibrated for x2.4 elite + arena scaling) ---
      case 'chrono_warden':
        baseHp = 68;
        radius = 1.18;
        speed = 3.25;
        damage = 15;
        xpValue = 44;
        break;
      case 'chrono_sniper':
        baseHp = 56;
        radius = 1.08;
        speed = 3.45;
        damage = 14;
        xpValue = 42;
        break;
      case 'chrono_lancer':
        baseHp = 60;
        radius = 1.12;
        speed = 3.75;
        damage = 16;
        xpValue = 42;
        break;
      case 'chrono_phantom':
        baseHp = 58;
        radius = 1.08;
        speed = 3.65;
        damage = 15;
        xpValue = 44;
        break;
      case 'chrono_dialist':
        baseHp = 66;
        radius = 1.2;
        speed = 2.95;
        damage = 14;
        xpValue = 46;
        break;
      case 'chrono_echo':
        baseHp = 64;
        radius = 1.16;
        speed = 3.35;
        damage = 15;
        xpValue = 48;
        break;
      case 'chrono_summoner':
        baseHp = 76;
        radius = 1.26;
        speed = 2.65;
        damage = 13;
        xpValue = 50;
        break;
      case 'chrono_mini':
        baseHp = 18;
        radius = 0.62;
        speed = 5.45;
        damage = 7;
        xpValue = 8;
        break;
      // --- Arena 1: Euclidean Plane (rebalanced ~4x lower baseHp so 1:55 bosses sit ~3,500-5,500 HP) ---
      case 'boss_architect':
        baseHp = 1440 * bossDefeatScale;
        radius = 2.65;
        speed = 3.3;
        damage = 26;
        xpValue = 130;
        pushBossSpawnRing(11, 0.7);
        break;
      case 'boss_seraph':
        baseHp = 1350 * bossDefeatScale;
        radius = 2.55;
        speed = 3.85;
        damage = 24;
        xpValue = 140;
        pushBossSpawnRing(12.5, 0.75);
        break;
      case 'boss_leviathan':
        baseHp = 1800 * bossDefeatScale;
        radius = 3.05;
        speed = 2.65;
        damage = 30;
        xpValue = 165;
        pushBossSpawnRing(14, 0.8);
        break;
      // --- Arena 2: The Fog Desert ---
      case 'boss_mirage':
        baseHp = 1300 * bossDefeatScale;
        radius = 2.45;
        speed = 4.1;
        damage = 24;
        xpValue = 145;
        pushBossSpawnRing(12, 0.72);
        break;
      case 'boss_dunespire':
        baseHp = 1600 * bossDefeatScale;
        radius = 2.85;
        speed = 2.85;
        damage = 27;
        xpValue = 155;
        pushBossSpawnRing(13, 0.75);
        break;
      case 'boss_sirocco':
        baseHp = 1480 * bossDefeatScale;
        radius = 2.6;
        speed = 3.65;
        damage = 25;
        xpValue = 150;
        pushBossSpawnRing(12.5, 0.75);
        break;
      // --- Arena 3: Hypostyle Columns ---
      case 'boss_caryatid':
        baseHp = 1620 * bossDefeatScale;
        radius = 2.8;
        speed = 2.95;
        damage = 26;
        xpValue = 160;
        pushBossSpawnRing(13, 0.78);
        break;
      case 'boss_keystone':
        baseHp = 1550 * bossDefeatScale;
        radius = 2.75;
        speed = 3.2;
        damage = 28;
        xpValue = 160;
        pushBossSpawnRing(13, 0.78);
        break;
      case 'boss_architrave':
        baseHp = 1700 * bossDefeatScale;
        radius = 2.95;
        speed = 2.75;
        damage = 27;
        xpValue = 165;
        pushBossSpawnRing(13.5, 0.8);
        break;
      // --- Arena 4: Abyss ---
      case 'boss_eclipse':
        baseHp = 1580 * bossDefeatScale;
        radius = 2.75;
        speed = 3.45;
        damage = 27;
        xpValue = 170;
        pushBossSpawnRing(13.5, 0.8);
        break;
      case 'boss_abyssal_bell':
        baseHp = 1780 * bossDefeatScale;
        radius = 2.95;
        speed = 2.8;
        damage = 29;
        xpValue = 175;
        pushBossSpawnRing(14.5, 0.82);
        break;
      case 'boss_null_hydra':
        baseHp = 1520 * bossDefeatScale;
        radius = 2.7;
        speed = 3.6;
        damage = 26;
        xpValue = 175;
        pushBossSpawnRing(13, 0.78);
        break;
      // --- Arena 5: Archipelago Manifold ---
      case 'boss_bridgebreaker':
        baseHp = 1850 * bossDefeatScale;
        radius = 3.0;
        speed = 2.95;
        damage = 30;
        xpValue = 185;
        pushBossSpawnRing(14, 0.82);
        break;
      case 'boss_maelstrom':
        baseHp = 1680 * bossDefeatScale;
        radius = 2.85;
        speed = 3.35;
        damage = 28;
        xpValue = 185;
        pushBossSpawnRing(14, 0.82);
        break;
      case 'boss_sovereign':
        baseHp = 1980 * bossDefeatScale;
        radius = 3.1;
        speed = 3.25;
        damage = 31;
        xpValue = 210;
        pushBossSpawnRing(15.5, 0.88);
        break;
      // --- Arena 6: Les Sabliers Bosses ---
      case 'boss_chronos_sovereign':
        baseHp = 1920 * bossDefeatScale;
        radius = 3.1;
        speed = 3.15;
        damage = 30;
        xpValue = 225;
        pushBossSpawnRing(15.5, 0.88);
        break;
      case 'boss_paradox_astrolabe':
        baseHp = 1780 * bossDefeatScale;
        radius = 2.95;
        speed = 3.5;
        damage = 29;
        xpValue = 225;
        pushBossSpawnRing(15.0, 0.85);
        break;
    }

    if (opts?.chimeraSpec) {
      const avgHoriz = (opts.chimeraSpec.sx + opts.chimeraSpec.sz) * 0.5;
      radius *= Math.max(0.75, Math.min(1.55, avgHoriz));
    }

    if (isElite && !isBoss) {
      baseHp *= 2.4;
      radius *= 1.26;
      speed *= 1.06;
      damage = Math.round(damage * 1.25);
      xpValue *= 4;
    }

    // Chimeras and Mirage decoys never roll standard modifiers; Co-op Guest boss spawns preserve exact Host modifier
    const modifier =
      opts?.isChargingSquad || opts?.chimeraSpec || opts?.isDecoy
        ? undefined
        : opts?.disableRandomModifier
          ? opts.forcedModifier
          : this.rollEnemyModifier(isBoss, opts?.forcedModifier);
    let scaleMult = opts?.isEscort ? 0.62 : 1.0;
    if (opts?.isEscort) {
      radius *= 0.65;
    }
    let armorTier: 1 | 2 | 3 | 4 | undefined;
    let projectileScaleMult = opts?.projectileScaleMult ?? (opts?.isEscort ? 0.65 : 1.0);
    if (modifier === 'glitch') {
      scaleMult *= isBoss ? 1.08 : 1.18;
      radius *= isBoss ? 1.06 : 1.12;
      baseHp *= isBoss ? 1.32 : isElite ? 2.6 : 4.2;
      xpValue *= 4;
    } else if (modifier === 'big') {
      scaleMult *= isBoss ? 1.24 : 2.6;
      radius *= isBoss ? 1.2 : 2.6;
      baseHp *= isBoss ? 1.48 : isElite ? 3.6 : 5.6;
      speed *= 0.56;
      xpValue *= 6;
    } else if (modifier === 'phase') {
      scaleMult *= isBoss ? 1.06 : 1.16;
      radius *= isBoss ? 1.04 : 1.1;
      baseHp *= isBoss ? 1.24 : isElite ? 2.0 : 3.0;
      speed *= isBoss ? 1.25 : 1.46;
      xpValue = Math.round(xpValue * 3);
    } else if (modifier === 'aegis') {
      // 4 dark-gray to pure-black armor tiers: Tier 1 = x2, Tier 2 = x3, Tier 3 = x4, Tier 4 (pure black) = x5 HP + flat mitigation!
      if (opts?.forcedArmorTier) {
        armorTier = opts.forcedArmorTier;
      } else {
        const tierRoll = this.worldRng();
        armorTier = tierRoll < 0.4 ? 1 : tierRoll < 0.7 ? 2 : tierRoll < 0.9 ? 3 : 4;
      }
      const tierHpMult = isBoss ? 1 + armorTier * 0.22 : armorTier + 1;
      scaleMult *= isBoss ? 1.04 + armorTier * 0.02 : 1.04 + armorTier * 0.04;
      radius *= isBoss ? 1.03 + armorTier * 0.015 : 1.04 + armorTier * 0.03;
      baseHp *= tierHpMult;
      xpValue = Math.round(xpValue * (1.6 + armorTier * 0.65));
    } else if (modifier === 'volatile') {
      scaleMult *= isBoss ? 1.08 : 1.2;
      radius *= isBoss ? 1.06 : 1.14;
      baseHp *= isBoss ? 1.24 : isElite ? 2.2 : 3.2;
      xpValue = Math.round(xpValue * 3);
    } else if (modifier === 'siphon') {
      scaleMult *= isBoss ? 1.12 : 1.54;
      radius *= isBoss ? 1.1 : 1.4;
      baseHp *= isBoss ? 1.38 : isElite ? 3.0 : 4.4;
      speed *= 0.88;
      xpValue = Math.round(xpValue * 4.5);
    } else if (modifier === 'miniboss') {
      scaleMult *= isBoss ? 1.14 : 1.84;
      radius *= isBoss ? 1.12 : 1.72;
      baseHp *= isBoss ? 1.9 : isElite ? 3.8 : 5.6;
      speed *= isBoss ? 0.96 : 0.92;
      damage = Math.round(damage * (isBoss ? 1.28 : 1.34));
      projectileScaleMult = isBoss ? 1.5 : 1.65;
      xpValue = Math.round(xpValue * 9);
      if (!isBoss && !opts?.isEscort && !opts?.isDecoy && !opts?.isSplitChild) {
        this.lastMiniBossSpawnSec = this.elapsedSec;
        if (this.rings.length < 72) {
          this.rings.push({
            id: this.nextId++,
            x,
            z,
            radius: Math.max(0.8, radius * 0.7),
            maxRadius: Math.max(3.6, radius * 2.8),
            life: 0.55,
            maxLife: 0.55,
            tone: 'brass',
          });
        }
        this.showAlert(
          this.loc(
            'CHEF DE MEUTE DÉTECTÉ · ESCORTE EN FORMATION !',
            'WARLORD PACK LEADER DETECTED · ESCORT IN FORMATION!'
          ),
          2.6
        );
      }
    } else if (modifier === 'nemesis') {
      scaleMult *= isBoss ? 1.26 : 2.45;
      radius *= isBoss ? 1.22 : 2.35;
      baseHp *= isBoss ? 1.65 : isElite ? 5.2 : 8.5;
      speed *= 0.7;
      damage = Math.round(damage * 1.55);
      xpValue = Math.round(xpValue * 14);
      this.showAlert(
        this.loc(
          'NÉMÉSIS VORACE (1/1000) DÉTECTÉ · ALERTE CRITIQUE !',
          'VORACIOUS NEMESIS (1/1000) DETECTED · CRITICAL ALERT!'
        ),
        4.5
      );
    }

    if (isBoss && !opts?.isDecoy && !opts?.isSplitChild) {
      baseHp *= 1.28;
    } else if (isBoss && opts?.isSplitChild) {
      baseHp *= 0.92;
    }

    if (isBoss && modifier && modifier !== 'nemesis') {
      const modLabel = this.getModifierLabel(modifier).toUpperCase();
      this.showAlert(
        this.loc(
          `Colosse ${modLabel} détecté · Menace critique !`,
          `${modLabel} Colossus Detected · Critical Threat!`
        ),
        3.2
      );
    }

    const minsCapped = Math.min(15, t / 60);
    const timeSizeMult = isBoss
      ? 1 + Math.min(0.18, minsCapped * 0.015)
      : kind === 'tetra_dart' && modifier !== 'big'
        ? 1 + minsCapped * 0.004
        : 1 + minsCapped * 0.03;
    const radScale = opts?.radiusScaleMult ?? 1;
    scaleMult *= timeSizeMult * radScale;
    radius *= timeSizeMult * radScale;
    if (isBoss && scaleMult > 1.45) {
      const clampRatio = 1.45 / scaleMult;
      scaleMult = 1.45;
      radius *= clampRatio;
    }

    const earlySpeedGrace = 0.78 + 0.22 * Math.min(1, t / 110);
    const midLateSpeedRamp =
      t <= 300
        ? 1.0
        : 1.0 + Math.min(0.45, ((t - 300) / 300) * 0.30 + (t > 600 ? (t - 600) / 600 : 0));
    // Decoupled enemy damage curve calibrated for progressive 0-3m / 5m / 8m / 11m+ attrition
    const timeDmgCurve =
      t <= 180
        ? 0.56 + (t / 180) * 0.24
        : t <= 300
          ? 0.80 + ((t - 180) / 120) * 0.52
          : t <= 480
            ? 1.32 + ((t - 300) / 180) * 1.68
            : t <= 660
              ? 3.00 + ((t - 480) / 180) * 2.80
              : Math.min(16.0, 5.80 + 4.8 * (Math.pow(1 + (t - 660) / 78, 1.42) - 1));
    const dmgScale =
      (timeDmgCurve + (this.level - 1) * 0.01) *
      Math.pow(arenaEffMult, 0.68) *
      1.18 *
      tierThreat.dmgMult;
    const speedDimMult =
      this.config.dimension.enemySpeedMult *
      this.merit.enemySpeedMult *
      this.runModifierAgg.enemySpeedMult *
      tierThreat.speedMult *
      earlySpeedGrace *
      midLateSpeedRamp *
      (opts?.waveSpeedMult ?? 1);

    const hasBossOrbs =
      kind === 'boss_seraph' ||
      kind === 'boss_leviathan' ||
      kind === 'boss_mirage' ||
      kind === 'boss_sirocco' ||
      kind === 'boss_eclipse' ||
      kind === 'boss_null_hydra' ||
      kind === 'boss_bridgebreaker' ||
      kind === 'boss_maelstrom' ||
      kind === 'boss_sovereign' ||
      kind === 'boss_chronos_sovereign' ||
      kind === 'boss_paradox_astrolabe';

    // Modular Temporal Powers assignment (1 to 5 trigger charges + multi-power combos for Hourglass Guardians & Bosses)
    const isHourglassGuardian =
      kind === 'chrono_warden' ||
      kind === 'chrono_sniper' ||
      kind === 'chrono_lancer' ||
      kind === 'chrono_phantom' ||
      kind === 'chrono_dialist' ||
      kind === 'chrono_echo';
    const isHourglassBoss =
      kind === 'boss_chronos_sovereign' || kind === 'boss_paradox_astrolabe';
    let temporalPowers: TemporalPowerId[] | undefined;
    let temporalMaxCharges: number | undefined;
    if (opts?.forcedTemporalPowers && opts.forcedTemporalPowers.length > 0) {
      temporalPowers = [...opts.forcedTemporalPowers];
      temporalMaxCharges = Math.max(1, Math.min(5, opts.forcedTemporalCharges ?? 3));
    } else if (isHourglassBoss) {
      temporalPowers =
        kind === 'boss_chronos_sovereign'
          ? ['rewind', 'dilation_bubble', 'temporal_dash']
          : ['past_echo', 'temporal_dash', 'phase_dodge'];
      temporalMaxCharges = Math.max(1, Math.min(5, opts?.forcedTemporalCharges ?? 3));
    } else if (isHourglassGuardian) {
      const primaryPower: TemporalPowerId =
        kind === 'chrono_warden'
          ? 'rewind'
          : kind === 'chrono_sniper'
            ? 'chrono_sniper'
            : kind === 'chrono_lancer'
              ? 'temporal_dash'
              : kind === 'chrono_phantom'
                ? 'phase_dodge'
                : kind === 'chrono_dialist'
                  ? 'dilation_bubble'
                  : 'past_echo';
      temporalPowers = [primaryPower];
      const allPowers: TemporalPowerId[] = [
        'rewind',
        'chrono_sniper',
        'temporal_dash',
        'phase_dodge',
        'dilation_bubble',
        'past_echo',
      ];
      // Multi-power elite combinations: 2nd power frequent from early-mid game, 3rd power in late waves
      const comboRoll = this.worldRng();
      const secondChance = t < 30 ? 0.35 : t < 90 ? 0.58 : 0.78;
      if (comboRoll < secondChance) {
        const candidates = allPowers.filter((p) => !temporalPowers!.includes(p));
        const pick2 = candidates[Math.floor(this.worldRng() * candidates.length)];
        if (pick2) temporalPowers.push(pick2);
      }
      if (t >= 110 && this.worldRng() < 0.36) {
        const candidates = allPowers.filter((p) => !temporalPowers!.includes(p));
        const pick3 = candidates[Math.floor(this.worldRng() * candidates.length)];
        if (pick3) temporalPowers.push(pick3);
      }
      const rawCharges =
        opts?.forcedTemporalCharges ??
        (1 + Math.floor(t / 70) + Math.floor(this.worldRng() * 2) + (temporalPowers.length >= 2 ? 1 : 0));
      temporalMaxCharges = Math.max(1, Math.min(5, rawCharges));
    }
    const hasTempPower = (p: TemporalPowerId) => Boolean(temporalPowers && temporalPowers.includes(p));

    const spawnedEnemy: Enemy = {
      id: this.nextId++,
      syncId: ++this.nextEnemySyncId,
      kind,
      x,
      z,
      vx: opts?.chargeVx ?? 0,
      vz: opts?.chargeVz ?? 0,
      radius,
      hp: Math.max(1, Math.round(baseHp * scaleTime)),
      maxHp: Math.max(1, Math.round(baseHp * scaleTime)),
      speed: speed * speedDimMult,
      damage: Math.max(4, Math.round(damage * 0.92 * dmgScale)),
      xpValue: opts?.isDecoy ? 0 : xpValue,
      rotX: this.worldRng() * Math.PI * 2,
      rotY: this.worldRng() * Math.PI * 2,
      rotZ: this.worldRng() * Math.PI * 2,
      flashTimer: 0,
      isElite,
      isBoss,
      dashCooldown: 3.2 + this.worldRng() * 2.2,
      telegraphTimer: 0,
      telegraphX: 0,
      telegraphZ: 0,
      laserCooldown:
        kind === 'prism_turret' ||
        kind === 'octa_prism' ||
        kind === 'pylon_warden' ||
        kind === 'tetra_laser' ||
        isBoss
          ? 2.6 + this.worldRng() * 1.6
          : undefined,
      orbCooldown:
        kind === 'orb_caster' ||
        kind === 'torus_weaver' ||
        kind === 'torus_sentinel' ||
        kind === 'chrono_sentinel' ||
        kind === 'tetra_archer' ||
        kind === 'octa_prism' ||
        kind === 'chrono_echo' ||
        hasBossOrbs
          ? 2.0 + this.worldRng() * 1.4
          : undefined,
      lobCooldown:
        kind === 'cube_artillery'
          ? 3.6 + this.worldRng() * 2.2
          : kind === 'pylon_warden'
            ? 2.4 + this.worldRng() * 1.5
            : undefined,
      fortCooldown: kind === 'cube_fort' ? 2.4 + this.worldRng() * 1.6 : undefined,
      fortProducing: false,
      fortProducerId: opts?.fortProducerId,
      fortStaging: opts?.fortStaging,
      fortStageAngle: opts?.fortStageAngle,
      healerCooldown: kind === 'torus_healer' ? 3.8 + this.worldRng() * 1.6 : undefined,
      healerPulsesLeft: kind === 'torus_healer' ? 0 : undefined,
      healerPulseTimer: kind === 'torus_healer' ? 0 : undefined,
      summonerTimer: kind === 'octa_summoner' ? 3.0 : kind === 'chrono_summoner' ? 4.2 : undefined,
      summonerCycles: kind === 'octa_summoner' ? 0 : undefined,
      forcefieldMaxHp:
        kind === 'octa_shielder' ? Math.max(1000, Math.round(1000 * scaleTime)) : undefined,
      forcefieldHp:
        kind === 'octa_shielder' ? Math.max(1000, Math.round(1000 * scaleTime)) : undefined,
      forcefieldRadius: kind === 'octa_shielder' ? 4.2 : undefined,
      forcefieldBrokenTimer: kind === 'octa_shielder' ? 0 : undefined,
      forcefieldRegrowTimer: kind === 'octa_shielder' ? 0 : undefined,
      forcefieldFlashTimer: kind === 'octa_shielder' ? 0 : undefined,
      teslaZapTimer: kind === 'pylon_tesla' ? 0.08 : undefined,
      teslaZapping: false,
      ampPulseTimer: kind === 'pylon_amplifier' ? 1.0 : undefined,
      ampStacks: 0,
      pulseCooldown:
        kind === 'chrono_sentinel' || kind === 'torus_sentinel'
          ? 3.2 + this.worldRng() * 1.6
          : undefined,
      isChargingSquad: opts?.isChargingSquad,
      chargeVx: opts?.chargeVx,
      chargeVz: opts?.chargeVz,
      spawnAnim: 0,
      modifier,
      waveTintHex: opts?.waveTintHex,
      teleportCooldown:
        modifier === 'glitch'
          ? (isBoss ? 4.4 : 2.4) + this.worldRng() * 1.8
          : undefined,
      glitchAnticipationTimer: 0,
      bigStompTimer: modifier === 'big' && !isBoss ? 3.2 + this.worldRng() * 1.4 : undefined,
      reverbChargeTimer: 0,
      reverbDamage: 0,
      nemesisLaserTimer: modifier === 'nemesis' ? 3.0 + this.worldRng() * 2.0 : undefined,
      nemesisMinionTimer: modifier === 'nemesis' ? 6.0 + this.worldRng() * 3.0 : undefined,
      siphonPulseTimer: modifier === 'siphon' ? 2.4 + this.worldRng() * 1.2 : undefined,
      phaseCooldown: 0,
      shieldBroken: false,
      scaleMult,
      bossSlamCooldown: isBoss ? 3.6 + this.worldRng() * 1.5 : undefined,
      bossSummonCooldown: isBoss ? 10.5 + this.worldRng() * 3.0 : undefined,
      bossSpecialCooldown: isBoss ? 4.4 + this.worldRng() * 1.8 : undefined,
      bossPhaseIdx: isBoss ? 0 : undefined,
      bossAuxAngle: isBoss ? this.worldRng() * Math.PI * 2 : undefined,
      chimeraSpec: opts?.chimeraSpec,
      chimeraCooldownA: opts?.chimeraSpec ? 2.2 + this.worldRng() * 1.8 : undefined,
      chimeraCooldownB:
        opts?.chimeraSpec && opts.chimeraSpec.abilities.length > 1
          ? 3.8 + this.worldRng() * 2.2
          : undefined,
      isDecoy: opts?.isDecoy,
      decoyLife: opts?.decoyLife,
      isSplitChild: opts?.isSplitChild,
      jumpHeight: 0,
      armorTier,
      projectileScaleMult,
      isEscort: opts?.isEscort,
      escortLeaderId: opts?.escortLeaderId,
      escortAngleOffset: opts?.escortAngleOffset,
      escortRadius: opts?.escortRadius,
      temporalPowers,
      temporalMaxCharges,
      rewindCharges: hasTempPower('rewind') ? temporalMaxCharges : undefined,
      rewindCooldown: 0,
      temporalGlitchTimer: 0,
      sniperCooldown: hasTempPower('chrono_sniper') ? 0.35 + this.worldRng() * 0.25 : undefined,
      dashCharges: hasTempPower('temporal_dash') ? temporalMaxCharges : undefined,
      temporalDashTimer: 0,
      temporalDashCooldown: hasTempPower('temporal_dash') ? 0.6 + this.worldRng() * 0.5 : undefined,
      phaseDodgeCharges: hasTempPower('phase_dodge') ? temporalMaxCharges : undefined,
      phaseDodgeTimer: 0,
      phaseDodgeCooldown: 0,
      dilationCharges: hasTempPower('dilation_bubble') ? temporalMaxCharges : undefined,
      dilationCooldown: hasTempPower('dilation_bubble') ? 1.2 + this.worldRng() * 0.8 : undefined,
      echoHistory: hasTempPower('past_echo') ? [] : undefined,
      echoSampleTimer: 0,
      echoActive: false,
      echoLastAttackAt: -999,
    };
    this.enemies.push(spawnedEnemy);
    this.enemyById.set(spawnedEnemy.id, spawnedEnemy);
    if (
      spawnedEnemy.kind === 'octa_shielder' &&
      (spawnedEnemy.forcefieldHp ?? 0) > 0 &&
      (spawnedEnemy.forcefieldBrokenTimer ?? 0) <= 0
    ) {
      this.activeForcefields.push(spawnedEnemy);
    }

    // Mini-Boss Warlord Escort: spawns 3 to 6 miniature bodyguards (0.75x base HP, war-aura formation)
    if (modifier === 'miniboss' && !opts?.isEscort && !opts?.isDecoy && !opts?.isSplitChild) {
      const escortCount = 3 + Math.floor(this.worldRng() * 4); // 3..6 inclusive
      const roster = this.getFactionRoster(this.config.arenaId);
      const escortKind: EnemyKind = isBoss ? roster.elite : kind;
      for (let ei = 0; ei < escortCount; ei++) {
        const ang = (ei / escortCount) * Math.PI * 2;
        const formR = spawnedEnemy.radius + 1.85 + (ei % 2) * 0.72;
        const rawEx = x + Math.cos(ang) * formR;
        const rawEz = z + Math.sin(ang) * formR;
        const safePos = constrainToArena(
          this.config.arenaId,
          rawEx,
          rawEz,
          x,
          z,
          0.7,
          this.arenaSeed,
          this.arenaConstrainScratch
        );
        this.spawnEnemyAt(escortKind, safePos.x, safePos.z, false, false, {
          disableRandomModifier: true,
          waveHpMult: 0.75,
          isEscort: true,
          escortLeaderId: spawnedEnemy.id,
          escortAngleOffset: ang,
          escortRadius: formR,
          projectileScaleMult: 0.65,
        });
      }
    }

    return spawnedEnemy;
  }

  // The attack clock uses simulation time. Only recovery benefits from reload bonuses.
  private activeAttacks = new Set<WeaponId>();
  private attackTimers: Partial<Record<WeaponId,number>> = {};
  private collectAttacks() {
    const active = this.activeAttacks;
    active.clear();
    for (const p of this.projectiles) {
      if (p.isVisualOnly || p.isEcho || p.fromClone) continue;
      switch (p.kind) {
        // Ranged direct shots (lance, familiar_bolt) never freeze weapon cooldowns during flight
        // so cadence / attack-speed merits and passives take immediate, full effect.
        case 'disc': active.add('disc'); break;
        case 'star_boomerang': active.add('star_boomerang'); break;
        case 'scythe_wave': active.add('scythe'); break;
        case 'mortar_shell': active.add('mortar'); break;
        case 'tesseract_mine': active.add('tesseract_mines'); break;
      }
    }
    for (const z of this.zones) {
      if (z.isVisualOnly) continue;
      switch(z.kind) {
        case 'guillotine_frame': active.add('guillotine'); break;
        case 'prism_node': if (z.life > 4) active.add('prism_array'); break;
        case 'wormhole_in': case 'vortex_rift': active.add('vortex'); break;
        case 'pylon': case 'pylon_wall': active.add('pylon'); break;
      }
    }
    if (this.whipSlashes.some(w=>!w.isVisualOnly && !w.isEcho)) active.add('whip');
    if (this.pendingQuakeAftershocks.length) active.add('quake');
    if (this.focus.shots.some(p=>!p.visual)) active.add('hyperfold');
    if (this.solarBeam.beams.some(b => !b.isVisualOnly && b.phase !== 'cooldown')) active.add('solar_beam');
    if (this.kaleideod.shards.some(s => !s.isVisualOnly)) active.add('kaleideod');
    if (this.barrier3d.hasActiveWalls()) active.add('barrier_3d');
  }

  private updateWeapons(
    dt: number,
    stats: ReturnType<MonolithEngine['computeStats']>
  ): void {
    const dmgMult = stats.damageMult;
    const areaMult = stats.areaMult;
    const reloadMult = stats.reloadMult;

    // 1. Orbiting Kinetic Shield Satellites (knocks back + intercepts enemy orbs + branching Variant/Ultimate synergy!)
    const orbitRank = this.weaponRanks.orbit ?? 0;
    const orbitBranch = this.weaponVariants.orbit;
    const orbitVar = this.weaponUltimates.orbit;
    this.orbitVisuals.length = 0;
    if (orbitRank > 0) {
      this.activeDamageWeapon = 'orbit';
      const isAwakened = orbitRank >= WEAPON_DEFS.orbit.maxRank;
      const effRank = getNormalizedWeaponRank('orbit', orbitRank);
      const isBastion = orbitBranch === 'orbit_var_bastion';
      const isSlingshot = orbitBranch === 'orbit_var_slingshot';
      const isHalo = orbitVar === 'orbit_halo';
      const orbitMastery = getWeaponMasteryBonus(this.config.weaponTree, 'orbit');
      const orbitFallbackMult = this.baseVariantFallbackWeapons.has('orbit') ? 1.12 : 1.0;
      // Reworked Orbits: -33% rotation speed (0.62 -> 0.4154), larger reach, with upgrades clearly scaling speed, size & distance
      const satSpeed =
        (orbitVar === 'orbit_magnet'
          ? 5.2
          : isHalo
            ? 5.8
            : orbitVar === 'orbit_ram'
              ? 4.4
              : isAwakened
                ? 4.8
                : 3.45 + effRank * 0.36) *
        0.4154 *
        (isSlingshot ? 1.32 : 1.0) *
        (1 + orbitMastery.reloadBonus) *
        reloadMult;
      this.orbitAngle += satSpeed * dt;
      const orbitRevs = Math.floor(this.orbitAngle / (Math.PI * 2));
      if (orbitRevs > this.lastOrbitRevCount) {
        this.missionWeaponMechanics.orbit =
          (this.missionWeaponMechanics.orbit ?? 0) + (orbitRevs - this.lastOrbitRevCount);
        this.lastOrbitRevCount = orbitRevs;
      }

      for (const [k, v] of this.orbitHitCooldowns) {
        if (v - dt * reloadMult <= 0) this.orbitHitCooldowns.delete(k);
        else this.orbitHitCooldowns.set(k, v - dt * reloadMult);
      }

      const orbArea = Math.min(2.35, 1 + (areaMult * orbitMastery.areaMult - 1) * 0.65);
      const rankSizeBoost = 1 + (effRank - 1) * 0.085;
      const baseSatDmg =
        (20 + effRank * 8.5 + (orbitBranch ? 6 : 0) + (isAwakened ? 16 : 0)) *
        dmgMult *
        orbitMastery.damageMult *
        orbitFallbackMult *
        1.8 *
        (isSlingshot ? 1.2 : isBastion ? 1.22 : 1.0);
      const satDmg =
        orbitVar === 'orbit_ram'
          ? baseSatDmg * 1.92
          : isHalo
            ? baseSatDmg * 1.35
            : orbitVar === 'orbit_magnet'
              ? baseSatDmg * 1.18
              : baseSatDmg;
      const hitRadius =
        (orbitVar === 'orbit_ram' ? 1.85 : isAwakened ? 1.48 : 1.24) *
        1.33 *
        0.67 *
        rankSizeBoost *
        (isBastion ? 1.22 : 1.0) *
        Math.min(2.6, areaMult * orbitMastery.areaMult);
      const satScale =
        (orbitVar === 'orbit_ram' ? 1.62 : isHalo ? 1.42 : isAwakened ? 1.32 : 1.06) *
        1.33 *
        0.67 *
        rankSizeBoost *
        (isBastion ? 1.18 : 1.0) *
        Math.min(2.1, 1 + (areaMult * orbitMastery.areaMult - 1) * 0.62);

      let eclipseFactor = 1.0;
      if (orbitVar === 'orbit_magnet') {
        this.orbitPulsePhase += dt * 2.5;
        const s = Math.sin(this.orbitPulsePhase);
        eclipseFactor = 0.68 + (s + 1) * 0.34;
        const isIn = s < -0.78;
        if (isIn && !this.orbitPulseWasIn) {
          this.orbitPulseWasIn = true;
          const pullR = 11.2 * orbArea;
          const pulled = this.grid.queryRadius(this.playerX, this.playerZ, pullR, this.queryBuf);
          for (let k = 0; k < pulled.length; k++) {
            const en = pulled[k];
            if (!this.isEnemyHeavy(en)) {
              const pdx = this.playerX - en.x;
              const pdz = this.playerZ - en.z;
              const pd = Math.hypot(pdx, pdz) || 1;
              if (pd > 2.4) {
                en.x += (pdx / pd) * 2.2;
                en.z += (pdz / pd) * 2.2;
              }
            }
            this.damageEnemy(en, baseSatDmg * 2.2, true);
          }
          const pullRSq = pullR * 1.5 * (pullR * 1.5);
          for (let c = 0; c < this.crystals.length; c++) {
            const cr = this.crystals[c];
            if (!cr.relicType) {
              const cdx = cr.x - this.playerX;
              const cdz = cr.z - this.playerZ;
              if (cdx * cdx + cdz * cdz < pullRSq) {
                cr.magnetized = true;
              }
            }
          }
          this.rings.push({
            id: this.nextId++,
            x: this.playerX,
            z: this.playerZ,
            radius: 0.6,
            maxRadius: pullR * 0.78,
            life: 0.3,
            maxLife: 0.3,
            tone: 'player',
          });
        } else if (s > 0) {
          this.orbitPulseWasIn = false;
        }
      }

      const ramCycle = this.elapsedSec % 3.2;
      const ramSlingshot = orbitVar === 'orbit_ram' && ramCycle > 2.15;
      const ramSurge = ramSlingshot ? Math.sin(((ramCycle - 2.15) / 1.05) * Math.PI) : 0;

      const ringPasses = orbitVar === 'orbit_fortress' ? 2 : 1;

      for (let rIdx = 0; rIdx < ringPasses; rIdx++) {
        const ringCount =
          orbitVar === 'orbit_fortress'
            ? 3
            : isHalo
              ? 5
              : orbitVar === 'orbit_ram'
                ? 4
                : orbitVar === 'orbit_magnet'
                  ? isBastion
                    ? 6
                    : 5
                  : isAwakened
                    ? 5
                    : Math.min(6, Math.max(2, 1 + Math.ceil(effRank * 0.92)) + (isBastion ? 1 : 0));
        const ringRadius =
          (orbitVar === 'orbit_fortress'
            ? (rIdx === 0 ? 3.8 : 6.7) * orbArea
            : (3.95 + effRank * 0.42) * orbArea * eclipseFactor +
              ramSurge * 6.8 * orbArea) *
          1.12 *
          (isSlingshot ? 1.14 : 1.0);
        const ringDir = orbitVar === 'orbit_fortress' ? (rIdx === 0 ? 1 : -0.78) : 1;
        const ringIndex = orbitVar === 'orbit_fortress' ? rIdx : 0;

        for (let i = 0; i < ringCount; i++) {
          const ang = this.orbitAngle * ringDir + (i / ringCount) * Math.PI * 2;
          const sx = this.playerX + Math.cos(ang) * ringRadius;
          const sz = this.playerZ + Math.sin(ang) * ringRadius;
          const effSatScale = satScale * (ramSurge > 0.15 ? 1.18 : 1.0);
          const visualIdx = this.orbitVisuals.length;
          const bobY = Math.sin(this.elapsedSec * 2.6 + visualIdx * 1.35) * 0.12;
          const sy = Math.max(1.22, 0.56 * effSatScale + 0.24) + bobY;
          let pt = this.orbitPtsScratch[i];
          if (!pt) {
            pt = { x: sx, y: sy, z: sz };
            this.orbitPtsScratch[i] = pt;
          } else {
            pt.x = sx;
            pt.y = sy;
            pt.z = sz;
          }
          this.orbitVisuals.push({
            x: sx,
            y: sy,
            z: sz,
            angle: ang,
            scale: effSatScale,
            ringIndex,
            detached: ramSurge > 0.15,
          });

          // Only the Fortress defensive ultimate destroys incoming enemy projectiles on contact
          if (orbitVar === 'orbit_fortress') {
            for (let pIdx = this.projectiles.length - 1; pIdx >= 0; pIdx--) {
              const pr = this.projectiles[pIdx];
              if ((pr.kind !== 'enemy_orb' && pr.kind !== 'enemy_arrow') || pr.life <= 0) continue;
              const orbDx = pr.x - sx;
              const orbDz = pr.z - sz;
              const orbHitR = hitRadius + pr.radius + 0.35;
              if (orbDx * orbDx + orbDz * orbDz <= orbHitR * orbHitR) {
                pr.life = -1;
                this.rings.push({
                  id: this.nextId++,
                  x: sx,
                  z: sz,
                  radius: 0.25,
                  maxRadius: 1.5,
                  life: 0.22,
                  maxLife: 0.22,
                  tone: 'player',
                });
              }
            }
          }

          const hits = this.grid.queryRadius(sx, sz, hitRadius + 1.4, this.queryBuf);
          for (let k = 0; k < hits.length; k++) {
            const e = hits[k];
            if (this.orbitHitCooldowns.has(e.id)) continue;
            const dx = e.x - sx;
            const dz = e.z - sz;
            if (dx * dx + dz * dz <= (hitRadius + e.radius) * (hitRadius + e.radius)) {
              this.orbitHitCooldowns.set(
                e.id,
                ramSurge > 0.15 ? 0.18 : isHalo ? 0.2 : isBastion ? 0.21 : 0.26
              );
              this.damageEnemy(
                e,
                satDmg * (ramSurge > 0.15 ? 1.3 : 1.0),
                orbitVar === 'orbit_ram' || isHalo
              );
              if (isHalo || orbitVar === 'orbit_ram') {
                this.orbitHaloHitCount++;
                if (this.orbitHaloHitCount >= 3) {
                  this.orbitHaloHitCount = 0;
                  const burstR = 4.2 * Math.min(2.5, areaMult);
                  const bHits = this.grid.queryRadius(sx, sz, burstR, this.splashBuf);
                  for (let bh = 0; bh < bHits.length; bh++) {
                    if (bHits[bh].id !== e.id) {
                      this.damageEnemy(bHits[bh], satDmg * 0.78, true, true);
                    }
                  }
                  if (this.rings.length < 44) {
                    this.rings.push({
                      id: this.nextId++,
                      x: sx,
                      z: sz,
                      radius: 0.35,
                      maxRadius: burstR,
                      life: 0.26,
                      maxLife: 0.26,
                      tone: 'brass',
                    });
                  }
                }
              } else if (ramSurge > 0.25) {
                this.rings.push({
                  id: this.nextId++,
                  x: sx,
                  z: sz,
                  radius: 0.3,
                  maxRadius: 2.6 * Math.min(2.2, areaMult),
                  life: 0.18,
                  maxLife: 0.18,
                  tone: 'player',
                });
              }
              // Orbits slice cleanly through enemies without knocking them back
            }
          }
        }

        // Orbit Mastery Rank 5+ & Bastion Ult: continuous laser tether connecting adjacent satellites
        // slices enemies AND destroys crossing enemy_orb projectiles!
        if ((orbitVar === 'orbit_fortress' || orbitRank >= 5) && ringCount >= 2) {
          const linkDmgMult = orbitVar === 'orbit_fortress' ? 0.88 : 0.62;
          const linkScale = Math.min(2.2, areaMult);
          for (let i = 0; i < ringCount; i++) {
            const a = this.orbitPtsScratch[i];
            const b = this.orbitPtsScratch[(i + 1) % ringCount];
            if (!a || !b) continue;
            this.beams.push({
              id: this.nextId++,
              x1: a.x,
              z1: a.z,
              x2: b.x,
              z2: b.z,
              y1: a.y,
              y2: b.y,
              width: (orbitVar === 'orbit_fortress' ? 0.34 : 0.24) * linkScale,
              life: dt * 1.4,
              maxLife: dt * 1.4,
              kind: 'orbit_link',
            });
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const lSq = dx * dx + dz * dz || 1;
            // Only the Fortress defensive ultimate laser tethers destroy crossing enemy projectiles
            if (orbitVar === 'orbit_fortress') {
              for (let pIdx = this.projectiles.length - 1; pIdx >= 0; pIdx--) {
                const pr = this.projectiles[pIdx];
                if ((pr.kind !== 'enemy_orb' && pr.kind !== 'enemy_arrow') || pr.life <= 0) continue;
                const t = Math.max(0, Math.min(1, ((pr.x - a.x) * dx + (pr.z - a.z) * dz) / lSq));
                const px = a.x + t * dx;
                const pz = a.z + t * dz;
                if ((pr.x - px) ** 2 + (pr.z - pz) ** 2 <= (pr.radius + 0.42 * linkScale) ** 2) {
                  pr.life = -1;
                }
              }
            }
            const midHits = this.grid.queryRadius(
              (a.x + b.x) * 0.5,
              (a.z + b.z) * 0.5,
              Math.sqrt(lSq) * 0.55 + 1.0 * linkScale,
              this.queryBuf
            );
            for (let k = 0; k < midHits.length; k++) {
              const en = midHits[k];
              if (this.orbitHitCooldowns.has(en.id)) continue;
              const t = Math.max(0, Math.min(1, ((en.x - a.x) * dx + (en.z - a.z) * dz) / lSq));
              const px = a.x + t * dx;
              const pz = a.z + t * dz;
              if ((en.x - px) ** 2 + (en.z - pz) ** 2 <= (en.radius + 0.32 * linkScale) ** 2) {
                this.orbitHitCooldowns.set(en.id, 0.26);
                this.damageEnemy(en, satDmg * linkDmgMult, false);
              }
            }
          }
        }
      }
    }

    // 2. Orbiting Shooting Familiars (Variant + Ultimate branches)
    const famRank = this.weaponRanks.familiar ?? 0;
    const famBranch = this.weaponVariants.familiar;
    const famVar = this.weaponUltimates.familiar;
    this.familiarVisuals.length = 0;
    if (famRank > 0) {
      const isAwakened = famRank >= WEAPON_DEFS.familiar.maxRank;
      const effFam = getNormalizedWeaponRank('familiar', famRank);
      const count =
        famVar === 'familiar_swarm'
          ? 6
          : famVar === 'familiar_interceptor' || famVar === 'familiar_web'
            ? 5
            : famVar === 'familiar_siege' || famVar === 'familiar_tether'
              ? 4
              : famVar === 'familiar_artillery'
                ? 4
                : isAwakened
                  ? 5
                  : Math.min(6, Math.max(2, Math.round(effFam) + 1) + (famBranch === 'familiar_var_swarm' ? 1 : 0));
      const orbitR =
        (famVar === 'familiar_tether' || famVar === 'familiar_web'
          ? 5.2
          : famBranch === 'familiar_var_tether'
            ? 3.85
            : 2.55 + effFam * 0.16) * Math.max(0.84, this.playerScale);
      this.familiarAngle += (isAwakened ? 2.4 : famBranch === 'familiar_var_swarm' ? 2.15 : 1.75) * reloadMult * dt;
      const famVisArea = Math.min(1.65, 1 + (areaMult - 1) * 0.35);
      for (let i = 0; i < count; i++) {
        const ang = this.familiarAngle + (i / count) * Math.PI * 2;
        const fx = this.playerX + Math.cos(ang) * orbitR;
        const fz = this.playerZ + Math.sin(ang) * orbitR;
        const fy = 1.56 + Math.sin(this.elapsedSec * 4.2 + i * 1.35) * 0.13;
        this.familiarVisuals.push({
          x: fx,
          y: fy,
          z: fz,
          angle: ang,
          scale:
            (famVar === 'familiar_artillery' || famVar === 'familiar_siege'
              ? 0.96
              : isAwakened
                ? 0.72
                : 0.58) * famVisArea,
          isAwakened,
        });
      }
    }

    // Record player movement path in zero-allocation ring buffer (60 Hz) for Minkowski Mirror
    this.pathHistAcc += dt;
    while (this.pathHistAcc >= 1 / 60) {
      this.pathHistAcc -= 1 / 60;
      this.pathHistX[this.pathHistHead] = this.playerX;
      this.pathHistZ[this.pathHistHead] = this.playerZ;
      this.pathHistH[this.pathHistHead] = this.playerHeading;
      this.pathHistHead = (this.pathHistHead + 1) % 180;
      if (this.pathHistCount < 180) this.pathHistCount++;
    }

    // Continuous weapon: Foucault Pendulum — Chained 3D Diamond Mega-Structure
    // Starts small at rank 1, scales with rank, leaps to giant mega-structure at Ultimate,
    // suspended toward the top of the screen and slicing randomly around (not directly over) the player.
    const pendRank = this.weaponRanks.pendulum ?? 0;
    this.pendulumVisuals.length = 0;
    if (pendRank > 0) {
      this.activeDamageWeapon = 'pendulum';
      const pendBranch = this.weaponVariants.pendulum;
      const pendVar = this.weaponUltimates.pendulum;
      const maxPendRank = WEAPON_DEFS.pendulum.maxRank;
      const isAwakened = pendRank >= maxPendRank;
      const effPend = getNormalizedWeaponRank('pendulum', pendRank);
      const rankT = Math.max(0, Math.min(1, (pendRank - 1) / Math.max(1, maxPendRank - 1)));
      const isTriad = pendBranch === 'pendulum_var_triad';
      const isJoint = pendBranch === 'pendulum_var_joint';
      const isPlummet = pendBranch === 'pendulum_var_plummet';
      const isDoubleBob = pendVar === 'pendulum_chaos' || pendVar === 'pendulum_whip';
      const bobCount =
        pendVar === 'pendulum_clock' || pendVar === 'pendulum_chrono'
          ? 3
          : isTriad
            ? Math.min(3, effPend >= 2.0 ? 3 : 2)
            : effPend >= 1.5
              ? 2
              : 1;
      const pendMastery = getWeaponMasteryBonus(this.config.weaponTree, 'pendulum');
      const pendFallbackMult = this.baseVariantFallbackWeapons.has('pendulum') ? 1.12 : 1.0;
      const synSpeed = 1 + pendMastery.reloadBonus;
      const synDmg = pendMastery.damageMult * pendFallbackMult;
      const omega =
        (2.15 + effPend * 0.16 + (isAwakened ? 0.2 : 0)) *
        (isJoint ? 1.22 : 1.0) *
        (pendVar === 'pendulum_whip' || pendVar === 'pendulum_chaos' ? 1.32 : 1.0) *
        synSpeed *
        Math.min(2.8, 0.78 + reloadMult * 0.28) *
        0.78;
      const precessRate =
        pendVar === 'pendulum_clock' || pendVar === 'pendulum_chrono'
          ? 0.48
          : isTriad
            ? 0.36
            : 0.26;
      this.pendulumPhase += dt * (omega * 0.5);
      this.pendulumPrecession += dt * precessRate;
      if (isDoubleBob) {
        const subMult = pendVar === 'pendulum_whip' || pendVar === 'pendulum_chaos' ? 1.4 : 1.0;
        this.pendulumSubAngle += dt * subMult * (4.8 + Math.sin(this.pendulumPhase * 1.7) * 2.1) * reloadMult;
      }
      if (pendVar === 'pendulum_quake') {
        this.pendulumQuakeTick -= dt * reloadMult;
      }

      for (const [k, v] of this.pendulumHitCooldowns) {
        if (v - dt * reloadMult <= 0) this.pendulumHitCooldowns.delete(k);
        else this.pendulumHitCooldowns.set(k, v - dt * reloadMult);
      }

      // Progressive size: compact 3D diamond at lv.1 -> heavy by lv.5-6 -> giant mega-structure at Ultimate!
      const baseScaleByRank = 0.68 + rankT * 0.96;
      const ultMegaBoost = isAwakened
        ? pendVar === 'pendulum_quake'
          ? 1.28
          : pendVar === 'pendulum_hammer'
            ? 1.08
            : 0.92
        : 0;
      const pendVisArea = Math.min(2.0, 1 + (areaMult - 1) * 0.55);
      const bobScale = (baseScaleByRank + ultMegaBoost) * Math.max(0.88, this.playerScale) * pendVisArea;

      const swingRadius =
        (4.8 + rankT * 3.2 + (isAwakened ? 2.4 : 0)) *
        (isJoint ? 1.15 : 1.0) *
        Math.min(2.4, areaMult);
      const bobHitR =
        (1.32 +
          rankT * 0.86 +
          (isAwakened ? 0.86 : 0) +
          (pendVar === 'pendulum_hammer' || pendVar === 'pendulum_quake' ? 0.45 : 0)) *
        Math.min(2.4, 1 + (areaMult - 1) * 0.55);
      const basePendDmg =
        (36 + effPend * 13 + (pendBranch ? 10 : 0) + (isAwakened ? 20 : 0)) *
        dmgMult *
        (isPlummet ? 1.35 : 1.0) *
        (pendVar === 'pendulum_chaos' || pendVar === 'pendulum_whip'
          ? 2.5
          : pendVar === 'pendulum_hammer' || pendVar === 'pendulum_quake'
            ? 2.4
            : pendVar === 'pendulum_chrono'
              ? 2.55
              : 2.35) *
        synDmg;

      // Single sweeping pass duration (improved V4 cadence while keeping weighty inertia and rank 1 sweep > 2.55s)
      const sweepDurationSec = Math.max(1.5, Math.min(2.6, 4.0 / Math.max(1.1, omega))) / 0.76;
      const offscreenRearmSec = Math.max(0.12, Math.min(0.28, 0.34 / Math.max(0.75, synSpeed * reloadMult * 0.82)));
      const arcRadius = 56 + (isAwakened ? 8 : 0);
      const thetaMax = Math.PI * 0.5; // Full 180° arc (-90° -> +90°): enters & exits completely off-screen!

      const pickPendulumSector = (slotIdx: number, spreadAngle: number) => {
        const nearPack = this.grid.queryRadius(this.playerX, this.playerZ, 18, this.queryBuf);
        if (nearPack.length > 0 && (slotIdx === 0 || this.rng() < 0.82)) {
          const focus = nearPack[Math.floor(this.rng() * Math.min(nearPack.length, 6))];
          const toX = focus.x - this.playerX;
          const toZ = focus.z - this.playerZ;
          const rawDist = Math.hypot(toX, toZ);
          const ang = rawDist > 0.4 ? Math.atan2(toZ, toX) + (this.rng() - 0.5) * 0.35 : spreadAngle;
          const dist = Math.max(2.6, Math.min(6.8, rawDist > 0.4 ? rawDist * 0.78 : 4.6));
          const dirFlip = this.rng() < 0.5 ? 0 : Math.PI;
          return {
            ang,
            px: this.playerX + Math.cos(ang) * dist,
            pz: this.playerZ + Math.sin(ang) * dist,
            slice: ang + Math.PI * 0.5 + (this.rng() - 0.5) * 0.7 + dirFlip,
          };
        }
        const dist = 4.2 + this.rng() * 4.4 + (isAwakened ? 0.8 : 0);
        const dirFlip = this.rng() < 0.5 ? 0 : Math.PI;
        return {
          ang: spreadAngle,
          px: this.playerX + Math.cos(spreadAngle) * dist,
          pz: this.playerZ + Math.sin(spreadAngle) * dist,
          slice: spreadAngle + Math.PI * 0.5 + (this.rng() - 0.5) * 0.95 + dirFlip,
        };
      };

      for (let i = 0; i < bobCount; i++) {
        // Initialize each pendulum slot with 20-40% staggered timing so dual pendulums never sweep simultaneously
        if (!this.pendulumInit[i]) {
          this.pendulumInit[i] = true;
          const initAng =
            (bobCount === 3 ? (i * Math.PI * 2) / 3 : i * Math.PI) + this.rng() * Math.PI * 2;
          const sector = pickPendulumSector(i, initAng);
          this.pendulumOrbitAngles[i] = sector.ang;
          this.pendulumPivotX[i] = sector.px;
          this.pendulumPivotZ[i] = sector.pz;
          this.pendulumSliceAngles[i] = sector.slice;
          this.pendulumMode[i] = i === 0 ? 0 : 1;
          this.pendulumSwingU[i] = 0;
          this.pendulumGlideT[i] = i === 0 ? 0 : bobCount === 2 ? 0.65 : Math.max(0, 1 - i * 0.35);
          this.pendulumPrevSin[i] = 0;
        }

        if (this.pendulumMode[i] === 1) {
          this.pendulumGlideT[i] += dt / offscreenRearmSec;
          const partnerIdx = bobCount >= 2 ? (i === 0 ? 1 : i - 1) : -1;
          const partnerTooClose =
            partnerIdx >= 0 &&
            this.pendulumMode[partnerIdx] === 0 &&
            this.pendulumSwingU[partnerIdx] < 0.3;
          if (this.pendulumGlideT[i] >= 1.0 && partnerTooClose) {
            this.pendulumGlideT[i] = 0.98;
          }
          if (this.pendulumGlideT[i] >= 1.0 && !partnerTooClose) {
            this.pendulumGlideT[i] = 0;
            this.pendulumMode[i] = 0;
            this.pendulumSwingU[i] = 0;
            this.pendulumPrevSin[i] = 0;

            const nextAng = this.rng() * Math.PI * 2;
            const sector = pickPendulumSector(i, nextAng);
            this.pendulumOrbitAngles[i] = sector.ang;
            this.pendulumPivotX[i] = sector.px;
            this.pendulumPivotZ[i] = sector.pz;
            this.pendulumSliceAngles[i] = sector.slice;
          }
          // Stay hidden while re-arming off-screen
          continue;
        }

        // PHASE 0: WIDE COLOSSAL SWEEP — Enters from completely off-screen, accelerates through the low slash arc, exits completely off-screen!
        const sweepReloadMult = reloadMult > 1 ? Math.min(2.2, 1 + (reloadMult - 1) * 0.45) : 1;
        const prevU = this.pendulumSwingU[i];
        const nextU = prevU + (dt * sweepReloadMult) / sweepDurationSec;
        this.pendulumSwingU[i] = nextU;

        if (nextU >= 1.0) {
          // Exited completely off-screen -> enter off-screen re-arm pause
          this.pendulumMode[i] = 1;
          this.pendulumGlideT[i] = 0;
          this.pendulumSwingU[i] = 0;
          continue;
        }

        // Exact half-period harmonic pendulum sweep: theta(u) = -thetaMax * cos(PI * u)
        // u=0 -> -thetaMax (high off-screen), u=0.5 -> 0 (peak speed & lowest slash right beside player), u=1 -> +thetaMax (high off-screen opposite side)
        const s = -Math.cos(nextU * Math.PI); // -1 -> +1 monotonically
        const theta = s * thetaMax;
        const velSign = 1;
        const hitLowApex = prevU < 0.5 && nextU >= 0.5;

        const pivotX = this.pendulumPivotX[i];
        const pivotZ = this.pendulumPivotZ[i];
        const axisAngle = this.pendulumSliceAngles[i];
        const dirX = Math.cos(axisAngle);
        const dirZ = Math.sin(axisAngle);

        const minBobY = 0.85 + bobScale * 0.56;
        const horizontalOffset = Math.sin(theta) * arcRadius;
        const arcLiftY = (1 - Math.cos(theta)) * (arcRadius * 0.52);

        const bobX = pivotX + dirX * horizontalOffset;
        const bobZ = pivotZ + dirZ * horizontalOffset;
        const bobY = minBobY + arcLiftY;

        // Tall 2x overhead world-vertical anchor so chain top remains invisible above viewport even when dashing upward
        const anchorX = pivotX;
        const anchorY = minBobY + arcRadius * 2.15;
        const anchorZ = pivotZ;

        // Spawn ground slash & dimensional breach ("brèche") synchronized with the sweeping diamond near the floor!
        if (prevU < 0.415 && nextU >= 0.415) {
          let activeBreaches = 0;
          let oldestBreachIdx = -1;
          for (let zi = 0; zi < this.zones.length; zi++) {
            if (this.zones[zi].kind === 'pendulum_breach') {
              if (oldestBreachIdx === -1) oldestBreachIdx = zi;
              activeBreaches++;
            }
          }
          if (activeBreaches >= 5 && oldestBreachIdx !== -1) {
            this.zones.copyWithin(oldestBreachIdx, oldestBreachIdx + 1);
            this.zones.pop();
          }

          // Cicatrice au sol: +10% length per upgrade rank up to +50% at rank 6 / Ultimate, without inflating width!
          const breachLenMult = isAwakened
            ? 1.5
            : 1 + Math.min(5, Math.max(0, pendRank - 1)) * 0.1;
          const halfSpan = Math.min(15, arcRadius * 0.40) * breachLenMult;
          const breachLen = halfSpan * 2;
          const breachDur = isAwakened
            ? pendVar === 'pendulum_chrono' || pendVar === 'pendulum_quake'
              ? 3.6
              : 3.2
            : 2.8;
          const breachW = isAwakened
            ? (2.4 + (pendVar === 'pendulum_quake' || pendVar === 'pendulum_hammer' ? 0.55 : 0)) *
              Math.min(2.2, areaMult)
            : 2.4 * Math.min(2.1, areaMult);

          this.zones.push({
            id: this.nextId++,
            kind: 'pendulum_breach',
            x: pivotX - dirX * halfSpan,
            z: pivotZ - dirZ * halfSpan,
            tx: dirX,
            tz: dirZ,
            dirAngle: axisAngle,
            length: breachLen,
            width: breachW,
            beamDuration: sweepDurationSec * 0.165,
            radius: halfSpan + breachW * 0.5,
            damagePerTick: isAwakened
              ? basePendDmg * (pendVar === 'pendulum_whip' || pendVar === 'pendulum_chaos' ? 0.42 : 0.35)
              : basePendDmg * 0.35, // Brèche dimensionnelle active dès le niveau 1
            life: breachDur,
            maxLife: breachDur,
            tickTimer: 0.14,
            isAwakened,
            variant: isAwakened ? pendVar : undefined,
          });
        }

        // Whoosh audio as the mega-diamond swoops into the viewport
        if (prevU < 0.36 && nextU >= 0.36) {
          this.missionWeaponMechanics.pendulum = (this.missionWeaponMechanics.pendulum ?? 0) + 1;
          gameAudio.playPendulumWhoosh(isAwakened);
          if (pendVar === 'pendulum_whip' || pendVar === 'pendulum_chaos') {
            const whipR = 4.8 * Math.min(2.4, areaMult);
            const wHits = this.grid.queryRadius(bobX, bobZ, whipR, this.splashBuf);
            for (let k = 0; k < wHits.length; k++) {
              this.damageEnemy(wHits[k], basePendDmg * 0.98, true);
            }
            this.rings.push({
              id: this.nextId++,
              x: bobX,
              z: bobZ,
              radius: 0.4,
              maxRadius: whipR,
              life: 0.26,
              maxLife: 0.26,
              tone: 'brass',
            });
          }
        }
        this.pendulumPrevSin[i] = s;

        // Quake/Hammer Pendulum triggers a heavy ground-cleaving 3D shock dome right at the bottom apex of its sweep
        if ((pendVar === 'pendulum_hammer' || pendVar === 'pendulum_quake') && hitLowApex) {
          const slamR = 5.4 * Math.min(2.4, areaMult);
          const slamHits = this.grid.queryRadius(bobX, bobZ, slamR, this.splashBuf);
          for (let k = 0; k < slamHits.length; k++) {
            const se = slamHits[k];
            this.damageEnemy(se, basePendDmg * 1.05, true);
            se.fractureDebuffTimer = Math.max(se.fractureDebuffTimer ?? 0, 3.6);
            if (!this.isEnemyHeavy(se)) {
              const kdx = se.x - bobX;
              const kdz = se.z - bobZ;
              const kd = Math.hypot(kdx, kdz) || 1;
              se.vx += (kdx / kd) * 11.5;
              se.vz += (kdz / kd) * 11.5;
            }
          }
          this.spawnExplosion3D(bobX, bobZ, slamR, 'medium', 'brass');
          gameAudio.playPendulumWhoosh(true);
        }

        // Quake Pendulum rolling tremor rings while sweeping near ground level
        const nearGround = bobY <= minBobY + 21.0;
        if (pendVar === 'pendulum_quake' && i === 0 && nearGround && this.pendulumQuakeTick <= 0) {
          this.pendulumQuakeTick = 0.42;
          const qR = 4.2 * Math.min(2.4, areaMult);
          const qHits = this.grid.queryRadius(bobX, bobZ, qR, this.splashBuf);
          for (let k = 0; k < qHits.length; k++) {
            const qe = qHits[k];
            this.damageEnemy(qe, basePendDmg * 0.52, false);
            qe.fractureDebuffTimer = Math.max(qe.fractureDebuffTimer ?? 0, 2.8);
            qe.stunTimer = Math.max(qe.stunTimer ?? 0, 0.55);
          }
          if (this.rings.length < 44) {
            this.rings.push({
              id: this.nextId++,
              x: bobX,
              z: bobZ,
              radius: 0.4,
              maxRadius: qR,
              life: 0.28,
              maxLife: 0.28,
              tone: 'brass',
            });
          }
        }

        // Slash hitbox tightly matches the 3D diamond bob model
        if (nearGround) {
          const wideHitR = bobHitR * 1.12;
          const hits = this.grid.queryRadius(bobX, bobZ, wideHitR + 1.0, this.queryBuf);
          const kbMult = (isPlummet ? 1.35 : 1.0) * (isAwakened ? 1.2 : 1.0);
          for (let k = 0; k < hits.length; k++) {
            const e = hits[k];
            if (this.pendulumHitCooldowns.has(e.id)) continue;
            const dx = e.x - bobX;
            const dz = e.z - bobZ;
            const hr = wideHitR + e.radius;
            if (dx * dx + dz * dz <= hr * hr) {
              this.pendulumHitCooldowns.set(e.id, 0.24);
              const hpBefore = e.hp;
              this.damageEnemy(e, basePendDmg * 1.12, true);
              if (pendVar === 'pendulum_chrono') {
                e.slowTimer = Math.max(e.slowTimer ?? 0, 3.4);
              } else if (pendVar === 'pendulum_quake') {
                e.stunTimer = Math.max(e.stunTimer ?? 0, 0.55);
              }
              if (hpBefore > 0 && e.hp > 0) {
                const blastR = 3.5 * Math.min(2.2, areaMult);
                const splashHits = this.grid.queryRadius(e.x, e.z, blastR, this.splashBuf);
                for (let s = 0; s < splashHits.length; s++) {
                  const se = splashHits[s];
                  if (se.id !== e.id) {
                    this.damageEnemy(se, basePendDmg * 0.28, false, true);
                  }
                }
                this.spawnShards(e.x, Math.max(0.8, e.radius * 0.75), e.z, 'ember', 8, 1.05);
                if (this.rings.length < 48) {
                  this.rings.push({
                    id: this.nextId++,
                    x: e.x,
                    z: e.z,
                    radius: 0.4,
                    maxRadius: blastR,
                    life: 0.24,
                    maxLife: 0.24,
                    tone: 'brass',
                  });
                }
              }
              if (!this.isEnemyHeavy(e)) {
                e.vx += dirX * velSign * 12.5 * kbMult;
                e.vz += dirZ * velSign * 12.5 * kbMult;
              }
              this.spawnShards(e.x, 0.9, e.z, 'clay', 3, 0.72);
            }
          }
        }

        let hasSubBob = false;
        let subBobX = bobX;
        let subBobY = bobY;
        let subBobZ = bobZ;
        if (isDoubleBob && i === 0) {
          hasSubBob = true;
          const subR = (pendVar === 'pendulum_whip' || pendVar === 'pendulum_chaos' ? 3.85 : 3.35) * Math.min(2.4, areaMult);
          subBobX = bobX + Math.cos(this.pendulumSubAngle) * subR;
          subBobZ = bobZ + Math.sin(this.pendulumSubAngle) * subR;
          subBobY = bobY + Math.abs(Math.sin(this.pendulumSubAngle * 0.5)) * 1.1;
          if (nearGround) {
            const subHits = this.grid.queryRadius(subBobX, subBobZ, bobHitR * 1.02 + 1.1, this.queryBuf);
            for (let k = 0; k < subHits.length; k++) {
              const e = subHits[k];
              if (this.pendulumHitCooldowns.has(e.id)) continue;
              const dx = e.x - subBobX;
              const dz = e.z - subBobZ;
              const hr = bobHitR * 0.98 + e.radius;
              if (dx * dx + dz * dz <= hr * hr) {
                this.pendulumHitCooldowns.set(e.id, 0.22);
                this.damageEnemy(e, basePendDmg * 1.15, true);
                if (!this.isEnemyHeavy(e)) {
                  const tangX = -Math.sin(this.pendulumSubAngle);
                  const tangZ = Math.cos(this.pendulumSubAngle);
                  e.vx += tangX * 10.5;
                  e.vz += tangZ * 10.5;
                }
              }
            }
          }
        }

        this.pendulumVisuals.push({
          anchorX,
          anchorY,
          anchorZ,
          bobX,
          bobY,
          bobZ,
          subBobX,
          subBobY,
          subBobZ,
          hasSubBob,
          axisAngle,
          swingRadius,
          swingPhase: nextU * Math.PI,
          bobScale,
          isAwakened,
        });
      }
    }

    // Continuous weapon: Minkowski Mirror — Autonomous Taunting Player Doubles
    // Max +1 clone per weapon level (+2 bonus for Army), general -10% spd/-10% HP/-20% dmg,
    // ultimate size & HP scaling, and permanent activity at any distance (no distance despawn).
    const minkRank = this.weaponRanks.minkowski ?? 0;
    this.minkowskiVisuals.length = 0;
    if (minkRank > 0) {
      this.activeDamageWeapon = 'minkowski';
      const minkBranch = this.weaponVariants.minkowski;
      const minkVar = this.weaponUltimates.minkowski;
      const MAX_CLONES =
        Math.min(6, Math.max(1, Math.ceil(minkRank * 0.75))) + (minkVar === 'minkowski_army' ? 2 : 0);
      const ultScaleMult = this.getMinkowskiScaleMult();
      const ultHpMult =
        minkVar === 'minkowski_implosion'
          ? 1.45
          : minkVar === 'minkowski_converge'
            ? 1.3
            : minkVar === 'minkowski_armed'
              ? 1.15
              : 1.0;
      const isAwakened = minkRank >= WEAPON_DEFS.minkowski.maxRank;
      const effMink = getNormalizedWeaponRank('minkowski', minkRank);
      const isTrailVar = minkBranch === 'minkowski_var_trail';
      const isParadoxVar = minkBranch === 'minkowski_var_paradox';
      const minkMastery = getWeaponMasteryBonus(this.config.weaponTree, 'minkowski');
      const minkFallbackMult = this.baseVariantFallbackWeapons.has('minkowski') ? 1.12 : 1.0;
      const waveMult = (isTrailVar ? 1.22 : 1.0) * minkMastery.areaMult;
      const baseMinkDmg =
        (13 + effMink * 5.6 + (minkBranch ? 4.5 : 0) + (isAwakened ? 10 : 0)) *
        0.66 *
        dmgMult *
        minkMastery.damageMult *
        minkFallbackMult *
        (isParadoxVar ? 1.25 : 1.0) *
        (minkVar === 'minkowski_converge' || minkVar === 'minkowski_implosion'
          ? 1.36
          : minkVar === 'minkowski_army'
            ? 1.4
            : 1.25);
      const cloneMaxHp = Math.max(14, Math.round(this.maxHp * 0.75 * ultHpMult));

      for (const [k, v] of this.minkowskiHitCooldowns) {
        if (v - dt <= 0) this.minkowskiHitCooldowns.delete(k);
        else this.minkowskiHitCooldowns.set(k, v - dt);
      }

      // Periodically summon autonomous doubles up to the level-scaled cap
      this.minkowskiSpawnTimer -= dt * reloadMult * (1 + minkMastery.reloadBonus);
      if (this.minkowskiSpawnTimer <= 0 && this.minkowskiClones.length < MAX_CLONES) {
        const spawnCount = minkVar === 'minkowski_army' ? 2 : 1;
        const baseSpawnCd = Math.max(
          1.95,
          (4.6 - (effMink - 1) * 0.36) * (isTrailVar ? 0.82 : 1.0) * (isAwakened ? 0.88 : 1.0)
        );
        this.minkowskiSpawnTimer = baseSpawnCd;
        for (let sc = 0; sc < spawnCount && this.minkowskiClones.length < MAX_CLONES; sc++) {
          const spawnAng = this.rng() * Math.PI * 2;
          const spawnDist = 2.6 + this.rng() * 1.8;
          const rawX = this.playerX + Math.cos(spawnAng) * spawnDist;
          const rawZ = this.playerZ + Math.sin(spawnAng) * spawnDist;
          const safePos = constrainToArena(
            this.config.arenaId,
            rawX,
            rawZ,
            this.playerX,
            this.playerZ,
            0.9 * this.playerScale,
            this.arenaSeed,
            this.arenaConstrainScratch
          );
          this.minkowskiClones.push({
            id: this.nextId++,
            x: safePos.x,
            z: safePos.z,
            vx: 0,
            vz: 0,
            heading: spawnAng,
            hp: cloneMaxHp,
            maxHp: cloneMaxHp,
            primaryCd: 0.45 + this.rng() * 0.35,
            tauntCd: 0.35 + this.rng() * 0.4,
            armedCd: 0.75 + this.rng() * 0.35,
            contactHitCd: 0.35,
            pulseFlash: 0.85,
            tauntPulse: 0.9,
            rollPhase: this.rng() * Math.PI * 2,
            convergeStartX: safePos.x,
            convergeStartZ: safePos.z,
            convergeTargetX: safePos.x,
            convergeTargetZ: safePos.z,
          });
          if (this.rings.length < 44) {
            this.rings.push({
              id: this.nextId++,
              x: safePos.x,
              z: safePos.z,
              radius: 0.35,
              maxRadius: 2.3,
              life: 0.28,
              maxLife: 0.28,
              tone: 'player',
            });
          }
        }
        gameAudio.playMinkowskiPhase(false);
      }

      // Ultimate: Temporal Convergence synced charge
      let triggerConvergeBurst = false;
      if (minkVar === 'minkowski_converge' && this.minkowskiClones.length > 0) {
        if (this.minkowskiConvergeActive > 0) {
          this.minkowskiConvergeActive -= dt;
          if (this.minkowskiConvergeActive <= 0) {
            this.minkowskiConvergeActive = 0;
            this.minkowskiConvergeTimer = 3.6;
            triggerConvergeBurst = true;
            gameAudio.playMinkowskiPhase(true);
          }
        } else {
          this.minkowskiConvergeTimer -= dt * reloadMult;
          if (this.minkowskiConvergeTimer <= 0) {
            this.minkowskiConvergeActive = 0.44;
            for (let i = 0; i < this.minkowskiClones.length; i++) {
              const c = this.minkowskiClones[i];
              c.convergeStartX = c.x;
              c.convergeStartZ = c.z;
              const target = this.grid.queryNearest(c.x, c.z, 26);
              c.convergeTargetX = target ? target.x : this.playerX;
              c.convergeTargetZ = target ? target.z : this.playerZ;
            }
            gameAudio.playMinkowskiPhase(false);
          }
        }
      } else {
        this.minkowskiConvergeActive = 0;
      }

      // Ultimate: Chrono Implosion synced stun blast
      let triggerImplosionNow = false;
      if (minkVar === 'minkowski_implosion' && this.minkowskiClones.length > 0) {
        this.minkowskiImplosionTimer -= dt * reloadMult;
        if (this.minkowskiImplosionTimer <= 0) {
          this.minkowskiImplosionTimer = 3.2;
          triggerImplosionNow = true;
          gameAudio.playMinkowskiPhase(true);
        }
      }

      const cloneMoveSpeed = Math.max(3.9, 7.6 * stats.speedMult * 0.62 * 0.9);
      const cloneDmgScale = 0.75 * (isParadoxVar ? 1.1 : 1.0);
      const tauntHitR = (4.8 + effMink * 0.32) * waveMult * Math.min(2.4, areaMult);
      const primaryWeapon = this.config.startingWeapon;

      let cloneWrite = 0;
      for (let i = 0; i < this.minkowskiClones.length; i++) {
        const c = this.minkowskiClones[i];
        // Keep maxHp in sync if player upgrades Vitality mid-run
        if (c.maxHp !== cloneMaxHp) {
          const ratio = Math.max(0.05, Math.min(1, c.hp / Math.max(1, c.maxHp)));
          c.maxHp = cloneMaxHp;
          c.hp = Math.max(1, Math.round(cloneMaxHp * ratio));
        }

        if (c.hp <= 0) {
          // Clone destroyed: compact small death explosion (upgraded to larger stun blast for Chrono Implosion)
          this.spawnShards(c.x, 1.0, c.z, 'gold', 7, 0.92);
          if (minkVar === 'minkowski_implosion') {
            const deathR = 4.8 * waveMult * Math.min(2.4, areaMult);
            const dHits = this.grid.queryRadius(c.x, c.z, deathR, this.splashBuf);
            for (let k = 0; k < dHits.length; k++) {
              dHits[k].stunTimer = Math.max(dHits[k].stunTimer ?? 0, 0.75);
              this.damageEnemy(dHits[k], baseMinkDmg * 1.9, true);
            }
            this.spawnExplosion3D(c.x, c.z, deathR, 'medium', 'player');
          } else {
            const smallBlastR = 3.0 * Math.min(2.2, areaMult);
            const dHits = this.grid.queryRadius(c.x, c.z, smallBlastR, this.splashBuf);
            for (let k = 0; k < dHits.length; k++) {
              const de = dHits[k];
              this.damageEnemy(de, baseMinkDmg * 1.15, true);
              if (!this.isEnemyHeavy(de)) {
                const kdx = de.x - c.x;
                const kdz = de.z - c.z;
                const kd = Math.hypot(kdx, kdz) || 1;
                de.vx += (kdx / kd) * 6.5;
                de.vz += (kdz / kd) * 6.5;
              }
            }
            this.spawnExplosion3D(c.x, c.z, smallBlastR * 0.72, 'medium', 'player');
            if (this.rings.length < 44) {
              this.rings.push({
                id: this.nextId++,
                x: c.x,
                z: c.z,
                radius: 0.3,
                maxRadius: smallBlastR,
                life: 0.24,
                maxLife: 0.24,
                tone: 'player',
              });
            }
          }
          continue;
        }

        if (c.contactHitCd > 0) c.contactHitCd = Math.max(0, c.contactHitCd - dt);
        if (c.pulseFlash > 0) c.pulseFlash = Math.max(0, c.pulseFlash - dt * 3.2);
        if (c.tauntPulse > 0) c.tauntPulse = Math.max(0, c.tauntPulse - dt * 1.6);

        // Clones never despawn or reset with distance — they remain permanently active across the entire arena!
        // Autonomous measured rolling movement: keeps standoff distance (5.2-7.8u) while kiting & firing
        let converging = false;
        if (minkVar === 'minkowski_converge' && this.minkowskiConvergeActive > 0) {
          converging = true;
          const prog = 1 - Math.max(0, Math.min(1, this.minkowskiConvergeActive / 0.44));
          const ease = prog * prog;
          const prevX = c.x;
          const prevZ = c.z;
          c.x = c.convergeStartX + (c.convergeTargetX - c.convergeStartX) * ease;
          c.z = c.convergeStartZ + (c.convergeTargetZ - c.convergeStartZ) * ease;
          c.heading = Math.atan2(c.convergeTargetZ - c.convergeStartZ, c.convergeTargetX - c.convergeStartX);
          c.rollPhase += Math.hypot(c.x - prevX, c.z - prevZ) * 1.6;
        } else {
          const slotAng = (i / Math.max(1, this.minkowskiClones.length)) * Math.PI * 2 + this.elapsedSec * 0.16;
          const searchOriginX = this.playerX + Math.cos(slotAng) * 7.5;
          const searchOriginZ = this.playerZ + Math.sin(slotAng) * 7.5;
          const targetEnemy =
            this.grid.queryNearest(c.x, c.z, 36) ??
            this.grid.queryNearest(searchOriginX, searchOriginZ, 44);

          let desiredVx = 0;
          let desiredVz = 0;
          if (targetEnemy) {
            const tdx = targetEnemy.x - c.x;
            const tdz = targetEnemy.z - c.z;
            const tDist = Math.hypot(tdx, tdz) || 1;
            const side = (i & 1) === 0 ? 1 : -1;
            c.heading = Math.atan2(tdz, tdx);
            if (tDist > 7.8) {
              // Advance calmly into firing range
              desiredVx = (tdx / tDist) * cloneMoveSpeed;
              desiredVz = (tdz / tDist) * cloneMoveSpeed;
            } else if (tDist < 5.2) {
              // Actively backpedal & kite to keep safe standoff distance!
              const retreatScale = 0.85;
              desiredVx =
                (-tdx / tDist) * cloneMoveSpeed * retreatScale +
                (-tdz / tDist) * cloneMoveSpeed * 0.36 * side;
              desiredVz =
                (-tdz / tDist) * cloneMoveSpeed * retreatScale +
                (tdx / tDist) * cloneMoveSpeed * 0.36 * side;
            } else {
              // Hold mid-range standoff with gentle lateral strafing
              desiredVx = (-tdz / tDist) * cloneMoveSpeed * 0.45 * side;
              desiredVz = (tdx / tDist) * cloneMoveSpeed * 0.45 * side;
            }
          } else {
            // Patrol loosely at a wider radius around the player when arena is clear
            const patrolX = this.playerX + Math.cos(slotAng) * 8.2;
            const patrolZ = this.playerZ + Math.sin(slotAng) * 8.2;
            const pdx = patrolX - c.x;
            const pdz = patrolZ - c.z;
            const pDist = Math.hypot(pdx, pdz);
            if (pDist > 1.0) {
              desiredVx = (pdx / pDist) * cloneMoveSpeed * 0.78;
              desiredVz = (pdz / pDist) * cloneMoveSpeed * 0.78;
              c.heading = Math.atan2(pdz, pdx);
            }
          }

          // Clone-to-clone separation so up to 10 clones form a spaced perimeter
          for (let j = 0; j < this.minkowskiClones.length; j++) {
            if (i === j) continue;
            const other = this.minkowskiClones[j];
            if (other.hp <= 0) continue;
            const sdx = c.x - other.x;
            const sdz = c.z - other.z;
            const dSq = sdx * sdx + sdz * sdz;
            if (dSq > 0.001 && dSq < 14.44) {
              const d = Math.sqrt(dSq);
              const push = (3.8 - d) * 2.8;
              desiredVx += (sdx / d) * push;
              desiredVz += (sdz / d) * push;
            }
          }

          const steerBlend = Math.min(1, dt * 6.5);
          c.vx += (desiredVx - c.vx) * steerBlend;
          c.vz += (desiredVz - c.vz) * steerBlend;
          const prevX = c.x;
          const prevZ = c.z;
          const nextX = c.x + c.vx * dt;
          const nextZ = c.z + c.vz * dt;
          const constrained = constrainToArena(
            this.config.arenaId,
            nextX,
            nextZ,
            prevX,
            prevZ,
            0.82 * this.playerScale * ultScaleMult,
            this.arenaSeed,
            this.arenaConstrainScratch
          );
          c.x = constrained.x;
          c.z = constrained.z;
          const moved = Math.hypot(c.x - prevX, c.z - prevZ);
          c.rollPhase += moved * 1.25 + dt * 0.6;
        }

        // Simple Taunt Pulse Attack: hits adjacent foes and visually pulses aggro pull
        c.tauntCd -= dt * reloadMult;
        if (c.tauntCd <= 0) {
          const nearCount = this.grid.queryRadius(c.x, c.z, tauntHitR, this.queryBuf);
          if (nearCount.length > 0) {
            c.tauntCd = isParadoxVar ? 1.02 : 1.22;
            c.tauntPulse = 1.0;
            c.pulseFlash = 0.85;
            for (let k = 0; k < nearCount.length; k++) {
              const te = nearCount[k];
              this.damageEnemy(te, baseMinkDmg * 0.82, false);
            }
            if (this.rings.length < 44) {
              this.rings.push({
                id: this.nextId++,
                x: c.x,
                z: c.z,
                radius: 0.4,
                maxRadius: tauntHitR * 0.82,
                life: 0.26,
                maxLife: 0.26,
                tone: 'player',
              });
            }
          } else {
            c.tauntCd = 0.3;
          }
        }

        // Primary Weapon Attack: each double uses the player's starter primary weapon!
        c.primaryCd -= dt * reloadMult;
        if (c.primaryCd <= 0) {
          if (this.projectiles.length < 210) {
            if (primaryWeapon === 'orbit') {
              const orbitR = (3.2 + (this.weaponRanks.orbit ?? 1) * 0.25) * Math.min(2.2, areaMult);
              const oHits = this.grid.queryRadius(c.x, c.z, orbitR, this.queryBuf);
              if (oHits.length > 0) {
                const orbDmg =
                  (17 + getNormalizedWeaponRank('orbit', this.weaponRanks.orbit ?? 1) * 7.5) *
                  dmgMult *
                  cloneDmgScale;
                for (let k = 0; k < oHits.length; k++) {
                  this.damageEnemy(oHits[k], orbDmg, false);
                }
                if (this.rings.length < 44) {
                  this.rings.push({
                    id: this.nextId++,
                    x: c.x,
                    z: c.z,
                    radius: 0.5,
                    maxRadius: orbitR,
                    life: 0.24,
                    maxLife: 0.24,
                    tone: 'player',
                  });
                }
                c.primaryCd = minkVar === 'minkowski_armed' || minkVar === 'minkowski_army' ? 0.85 : 1.25;
              } else {
                c.primaryCd = 0.3;
              }
            } else if (primaryWeapon === 'minkowski') {
              const tgt = this.grid.queryNearest(c.x, c.z, 24);
              if (tgt) {
                const ang = Math.atan2(tgt.z - c.z, tgt.x - c.x);
                const boltArea = Math.min(2.2, 1 + (areaMult - 1) * 0.65);
                const boltId = this.nextId++;
                this.minkowskiBoltIds.add(boltId);
                this.projectiles.push({
                  id: boltId,
                  kind: 'familiar_bolt',
                  x: c.x,
                  z: c.z,
                  y: 0.95,
                  vx: Math.cos(ang) * 32,
                  vy: 0,
                  vz: Math.sin(ang) * 32,
                  radius: 0.48 * Math.min(2.4, areaMult),
                  damage: baseMinkDmg * 0.78,
                  pierce: 2,
                  bouncesLeft: 0,
                  life: 1.05,
                  maxLife: 1.05,
                  spin: ang,
                  isAwakened,
                  hitIds: this.acquireHitSet(),
                  visualScale: 0.68 * boltArea,
                });
                c.primaryCd = isAwakened ? 0.78 : 1.08;
              } else {
                c.primaryCd = 0.25;
              }
            } else {
              const res = this.fireWeaponById(primaryWeapon, stats, false, {
                x: c.x,
                z: c.z,
                heading: c.heading,
                damageScale: cloneDmgScale,
                isClone: true,
              });
              const baseRet = typeof res === 'number' ? res : 0.9;
              c.primaryCd = Math.max(
                0.52,
                baseRet * (minkVar === 'minkowski_armed' || minkVar === 'minkowski_army' ? 0.95 : 1.38)
              );
            }
          } else {
            c.primaryCd = 0.28;
          }
        }

        // Ultimate: Armed/Army Reflections extra prismatic shard volley
        if (minkVar === 'minkowski_armed' || minkVar === 'minkowski_army') {
          c.armedCd -= dt * reloadMult;
          if (c.armedCd <= 0 && this.projectiles.length < 215) {
            c.armedCd = 0.85;
            const tgt = this.grid.queryNearest(c.x, c.z, 22);
            if (tgt) {
              const ang = Math.atan2(tgt.z - c.z, tgt.x - c.x);
              const armedBoltId = this.nextId++;
              this.minkowskiBoltIds.add(armedBoltId);
              this.projectiles.push({
                id: armedBoltId,
                kind: 'familiar_bolt',
                x: c.x,
                z: c.z,
                y: 1.05,
                vx: Math.cos(ang) * 32,
                vy: 0,
                vz: Math.sin(ang) * 32,
                  radius: 0.52 * Math.min(2.4, areaMult),
                  damage: baseMinkDmg * 0.68,
                  pierce: 2,
                  bouncesLeft: 0,
                  life: 1.1,
                  maxLife: 1.1,
                  spin: ang,
                  isAwakened: true,
                  hitIds: this.acquireHitSet(),
                  visualScale: 0.72 * Math.min(2.2, 1 + (areaMult - 1) * 0.65),
                });
              }
            }
          }

          // Ultimate: Convergence arrival fusion blast
          if (triggerConvergeBurst) {
            c.pulseFlash = 1.0;
            const fuseR = 4.6 * waveMult * Math.min(2.4, areaMult);
            const fuseHits = this.grid.queryRadius(c.x, c.z, fuseR, this.splashBuf);
            for (let k = 0; k < fuseHits.length; k++) {
              this.damageEnemy(fuseHits[k], baseMinkDmg * 1.75, true);
            }
            if (this.rings.length < 44) {
              this.rings.push({
                id: this.nextId++,
                x: c.x,
                z: c.z,
                radius: 0.45,
                maxRadius: fuseR,
                life: 0.3,
                maxLife: 0.3,
                tone: 'player',
                showSphere: true,
              });
            }
          }

          // Ultimate: Chrono Implosion synchronized blast
          if (triggerImplosionNow) {
            c.pulseFlash = 1.0;
            const impR = 4.4 * waveMult * Math.min(2.4, areaMult);
            const impHits = this.grid.queryRadius(c.x, c.z, impR, this.splashBuf);
            for (let k = 0; k < impHits.length; k++) {
              const ie = impHits[k];
              ie.stunTimer = Math.max(ie.stunTimer ?? 0, 0.7);
              this.damageEnemy(ie, baseMinkDmg * 1.85, true);
            }
            if (this.rings.length < 44) {
              this.rings.push({
                id: this.nextId++,
                x: c.x,
                z: c.z,
                radius: 0.45,
                maxRadius: impR,
                life: 0.32,
                maxLife: 0.32,
                tone: 'player',
                showSphere: true,
              });
            }
          }

          this.minkowskiClones[cloneWrite++] = c;
          this.minkowskiVisuals.push({
            x: c.x,
            z: c.z,
            heading: c.heading,
            scale: 0.86 * this.playerScale * ultScaleMult * Math.min(1.6, 1 + (areaMult - 1) * 0.3),
          alpha: converging ? 0.95 : 0.74,
          pulseFlash: c.pulseFlash,
          converging,
          isAwakened,
          hpRatio: Math.max(0, Math.min(1, c.hp / Math.max(1, c.maxHp))),
          tauntPulse: c.tauntPulse,
          rollPhase: c.rollPhase,
        });
      }
      this.minkowskiClones.length = cloneWrite;
    } else if (this.minkowskiClones.length > 0) {
      this.minkowskiClones.length = 0;
    }

    // Fractal Diapason Major Chord ultimate: active harmonic triad beams slicing enemies
    if (this.weaponUltimates.diapason === 'diapason_chord') {
      this.diapasonChordTick -= dt * reloadMult;
      if (this.diapasonChordTick <= 0) {
        this.diapasonChordTick = 0.28;
        this.chordTriadScratch.length = 0;
        let bestGroup = -1;
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (e.resonanceTimer && e.resonanceTimer > 0 && e.resonanceGroupId) {
            if (e.resonanceGroupId > bestGroup) bestGroup = e.resonanceGroupId;
          }
        }
        if (bestGroup > 0) {
          for (let i = 0; i < this.enemies.length && this.chordTriadScratch.length < 3; i++) {
            const e = this.enemies[i];
            if (e.resonanceTimer && e.resonanceTimer > 0 && e.resonanceGroupId === bestGroup) {
              this.chordTriadScratch.push(e);
            }
          }
          const n = this.chordTriadScratch.length;
          if (n >= 2) {
            const chordDmg =
              (this.chordTriadScratch[0].resonanceDamage ?? 24) * 1.05;
            const chordScale = Math.min(2.4, stats.areaMult);
            for (let a = 0; a < n; a++) {
              const ea = this.chordTriadScratch[a];
              const eb = this.chordTriadScratch[(a + 1) % n];
              if (n === 2 && a === 1) break;
              const segDx = eb.x - ea.x;
              const segDz = eb.z - ea.z;
              const segLen = Math.hypot(segDx, segDz);
              if (segLen < 0.4 || segLen > 24 * Math.min(1.6, chordScale)) continue;
              this.beams.push({
                id: this.nextId++,
                x1: ea.x,
                z1: ea.z,
                y1: 1.05,
                x2: eb.x,
                z2: eb.z,
                y2: 1.05,
                width: 0.28 * chordScale,
                life: 0.26,
                maxLife: 0.26,
                kind: 'resonance_link',
                isUlt: true,
              });
              const mx = (ea.x + eb.x) * 0.5;
              const mz = (ea.z + eb.z) * 0.5;
              const near = this.grid.queryRadius(mx, mz, segLen * 0.5 + 1.2 * chordScale, this.queryBuf);
              const segLenSq = segLen * segLen;
              for (let k = 0; k < near.length; k++) {
                const c = near[k];
                const tProj = Math.max(0, Math.min(1, ((c.x - ea.x) * segDx + (c.z - ea.z) * segDz) / segLenSq));
                const px = ea.x + segDx * tProj;
                const pz = ea.z + segDz * tProj;
                const distSq = (c.x - px) * (c.x - px) + (c.z - pz) * (c.z - pz);
                const hitW = 0.72 * chordScale + c.radius;
                if (distSq <= hitW * hitW) {
                  this.activeDamageWeapon = 'diapason';
                  this.damageEnemy(c, chordDmg, false);
                }
              }
            }
          }
        }
      }
    }
    this.activeDamageWeapon = null;

    // Tick passive_echo delayed phantom triggers
    if (this.echoQueue.length > 0) {
      let ew = 0;
      for (let i = 0; i < this.echoQueue.length; i++) {
        const item = this.echoQueue[i];
        item.delay -= dt;
        if (item.delay <= 0) {
          this.fireWeaponById(item.weaponId, stats, true);
        } else {
          this.echoQueue[ew++] = item;
        }
      }
      this.echoQueue.length = ew;
    }

    // Tick cube_ult_twin_burst staggered second volley
    if (this.cubeFollowupQueue.length > 0) {
      let cw = 0;
      for (let i = 0; i < this.cubeFollowupQueue.length; i++) {
        const item = this.cubeFollowupQueue[i];
        item.delay -= dt * reloadMult;
        if (item.delay <= 0) {
          const tgt = this.grid.queryNearest(this.playerX, this.playerZ, 34);
          const aimAng = tgt ? Math.atan2(tgt.z - this.playerZ, tgt.x - this.playerX) : this.playerHeading;
          for (let c = 0; c < item.count; c++) {
            const frac = item.count > 1 ? c / (item.count - 1) - 0.5 : 0;
            const ang = aimAng + frac * item.span;
            this.projectiles.push({
              id: this.nextId++,
              kind: 'cube_shard',
              x: this.playerX + Math.cos(ang) * 0.55,
              z: this.playerZ + Math.sin(ang) * 0.55,
              y: 0.78,
              vy: 0,
              vx: Math.cos(ang) * item.speed,
              vz: Math.sin(ang) * item.speed,
              radius: item.radius,
              damage: item.dmg,
              pierce: 1,
              bouncesLeft: 0,
              life: 1.25,
              maxLife: 1.25,
              spin: ang,
              isAwakened: item.isAwakened,
              variant: item.variant,
              rank: this.weaponRanks.cube_volley || 1,
              explodeOnHit: false,
              hitIds: this.acquireHitSet(),
            });
          }
        } else {
          this.cubeFollowupQueue[cw++] = item;
        }
      }
      this.cubeFollowupQueue.length = cw;
    }

    // Advance rotating solar cross angle for laser_sweep
    if (this.weaponUltimates.laser === 'laser_sweep') {
      this.laserSweepAngle += dt * 1.85 * reloadMult;
    }

    // Tick Arc static buildup charge (~0.22s electric accumulation around Tesseract before chain release)
    if (this.arcChargePending) {
      this.arcChargeTimer -= dt * reloadMult;
      if (this.arcChargeTimer <= 0) {
        this.arcChargePending = false;
        this.arcChargeTimer = 0;
        const fired = this.fireWeaponById('arc', stats, false);
        const echoRankArc = this.passiveRanks.passive_echo ?? 0;
        if (fired && echoRankArc > 0 && this.echoQueue.length < 16 && this.rng() < Math.min(0.75, echoRankArc * 0.15)) {
          this.echoQueue.push({ weaponId: 'arc', delay: 0.28 });
        }
      }
    }

    this.collectAttacks();
    // Cooldown-driven weapons
    const echoRank = this.passiveRanks.passive_echo ?? 0;
    for (const id of WEAPON_ORDER) {
      if (id === 'orbit' || id === 'pendulum' || id === 'minkowski') continue;
      const rank = this.weaponRanks[id] ?? 0;
      if (rank <= 0) continue;

      if (id === 'arc' && this.arcChargePending) continue;

      const frenzyOverride = this.frenzyTimer > 0;
      if (!frenzyOverride && id === 'star_boomerang' && this.starLock > 1e-8) continue;
      const remaining = this.attackTimers[id] ?? 0;
      if (remaining > 0) this.attackTimers[id] = Math.max(0, remaining - dt * reloadMult);
      if (!frenzyOverride && (remaining > 0 || this.activeAttacks.has(id))) continue;
      const cd = (this.weaponCooldowns[id] ?? 0) - dt * reloadMult;
      if (cd > 0) {
        this.weaponCooldowns[id] = cd;
        continue;
      }

      if (id === 'arc') {
        const hasTarget = this.grid.queryNearest(this.playerX, this.playerZ, 34);
        if (!hasTarget) {
          this.weaponCooldowns.arc = 0.25;
          continue;
        }
        this.arcChargePending = true;
        this.arcChargeTimer = this.arcChargeMax;
        continue;
      }

      const fired = this.fireWeaponById(id, stats, false);
      if (fired && echoRank > 0 && this.echoQueue.length < 16 && this.rng() < Math.min(0.75, echoRank * 0.15)) {
        this.echoQueue.push({ weaponId: id, delay: 0.28 });
      }
    }
  }

  private fireWeaponById(
    id: WeaponId,
    stats: ReturnType<MonolithEngine['computeStats']>,
    isEcho: boolean,
    origin?: { x: number; z: number; heading: number; damageScale: number; isClone?: boolean }
  ): boolean | number {
    const prevWeapon = this.activeDamageWeapon;
    this.activeDamageWeapon = id;
    if (!this.coopSession || isEcho || origin) {
      const res = this.castWeapon(id, stats, isEcho, origin);
      this.activeDamageWeapon = prevWeapon;
      if (res === true && !origin?.isClone) {
        this.missionWeaponMechanics[id] = (this.missionWeaponMechanics[id] ?? 0) + 1;
      }
      return res;
    }
    const pi=this.projectiles.length, zi=this.zones.length, bi=this.beams.length, wi=this.whipSlashes.length, sbi=this.solarBeam.beams.length, bwi=this.barrier3d.walls.length;
    const fired=this.castWeapon(id,stats,isEcho,origin);
    this.activeDamageWeapon = prevWeapon;
    if (fired!==true) return fired;
    this.missionWeaponMechanics[id] = (this.missionWeaponMechanics[id] ?? 0) + 1;
    const spawnedProjCount = this.projectiles.length - pi;
    const projectile = spawnedProjCount > 0 ? this.projectiles[pi + Math.floor(spawnedProjCount / 2)] : undefined;
    const zone=this.zones[zi], beam=this.beams[bi], solar=this.solarBeam.beams[sbi], barrierWall=this.barrier3d.walls[bwi];
    let angle=this.playerHeading, distance=0;
    const dx=(zone?.x ?? projectile?.targetX ?? beam?.x2 ?? this.playerX)-this.playerX;
    const dz=(zone?.z ?? projectile?.targetZ ?? beam?.z2 ?? this.playerZ)-this.playerZ;
    if (solar) angle=solar.angle;
    else if (id === 'barrier_3d' && barrierWall) {
      angle = Math.atan2(barrierWall.nz, barrierWall.nx);
      distance = Math.hypot(barrierWall.cx - this.playerX, barrierWall.cz - this.playerZ);
    }
    else if (dx || dz) { angle=Math.atan2(dz,dx); distance=Math.hypot(dx,dz); }
    else if (projectile?.kind==='scythe_wave') angle=projectile.spin;
    else if (projectile && (projectile.vx || projectile.vz)) angle=Math.atan2(projectile.vz,projectile.vx);
    else if (this.whipSlashes[wi]) angle=this.whipSlashes[wi].angle;
    if (id==='tesseract_mines' && projectile) {
      angle=Math.atan2(projectile.z-this.playerZ,projectile.x-this.playerX);
      distance=Math.hypot(projectile.x-this.playerX,projectile.z-this.playerZ);
    }
    const variant=this.weaponUltimates[id];
    this.coopSecondWeaponId=this.coopLastWeaponId;
    this.coopSecondWeaponRank=this.coopLastWeaponRank;
    this.coopSecondFireSeq=this.coopFireSeq;
    this.coopSecondFireAngle=this.coopFireAngle;
    this.coopLastWeaponId=id;
    this.coopLastWeaponRank=this.weaponRanks[id] ?? 1;
    this.coopLastWeaponTier=variant ? 2 : this.weaponVariants[id] ? 1 : 0;
    this.coopFireSeq=(this.coopFireSeq+1)%1000;
    this.coopFireAngle=angle;
    this.coopFireTargetDist=distance;
    if(this.recentShots.length>=8)this.recentShots.shift();
    this.recentShots.push({seq:this.coopFireSeq,weaponId:id,rank:this.coopLastWeaponRank,
      tier:this.coopLastWeaponTier,angle,targetDist:distance,radius:zone?.radius ?? projectile?.radius ?? 0,variant});
    return fired;
  }

  private castWeapon(
    id: WeaponId,
    stats: ReturnType<MonolithEngine['computeStats']>,
    isEcho: boolean,
    origin?: { x: number; z: number; heading: number; damageScale: number; isClone?: boolean }
  ): boolean | number {
    const rank = this.weaponRanks[id] ?? 0;
    if (rank <= 0) return false;
    const isClone = Boolean(origin?.isClone);
    const ox = origin ? origin.x : this.playerX;
    const oz = origin ? origin.z : this.playerZ;
    const oHeading = origin ? origin.heading : this.playerHeading;
    const isAwakened = rank >= WEAPON_DEFS[id].maxRank;
    const effRank = getNormalizedWeaponRank(id, rank);
    const branch = this.weaponVariants[id];
    const variant = this.weaponUltimates[id];
    const mastery = getWeaponMasteryBonus(this.config.weaponTree, id);
    this.activeMasteryCritChance = mastery.critChanceBonus;
    this.activeMasteryCritDamage = mastery.critDamageBonus;
    const fallbackMult = this.baseVariantFallbackWeapons.has(id) ? 1.12 : 1.0;
    const dmgMult =
      stats.damageMult *
      mastery.damageMult *
      fallbackMult *
      (isEcho ? 0.65 : 1.0) *
      (origin?.damageScale ?? 1.0);
    const areaMult = stats.areaMult * mastery.areaMult;
    const powerRating = getWeaponPowerRating(id);
    const baseDmg =
      (17 + effRank * 7.5 + (branch ? 5 : 0) + (isAwakened ? 13 : 0)) *
      dmgMult *
      powerRating.damageScale;
    const rawV4ProjBonus =
      (this.equippedCoreStats?.projCountBonus ?? 0) +
      (this.arenaVariantStats?.projCountBonus ?? 0);
    const v4ProjBonus =
      Number.isFinite(rawV4ProjBonus) && rawV4ProjBonus !== 0
        ? Math.max(-0.5, Math.min(2.0, rawV4ProjBonus))
        : 0;
    const resolveV4ProjCount = (baseCount: number): number =>
      v4ProjBonus === 0 ? baseCount : Math.max(1, Math.round(baseCount * (1 + v4ProjBonus)));

    const setCd = (cd: number): number => {
      const scaledCd = cd / (1 + mastery.reloadBonus);
      if (!isEcho && !isClone) {
        this.weaponCooldowns[id] = scaledCd;
        // Hitscan and short channels have no projectile to track.
        this.attackTimers[id] = id === 'laser' ? 0.24 : id === 'diapason' ? 0.22
          : id === 'quake' ? 0.34 : id === 'arc' ? 0.18 : id === 'familiar' ? 0.28 : 0;
      }
      return scaledCd;
    };

    switch (id) {
      case 'familiar': {
        const swarmVarMult = branch === 'familiar_var_swarm' ? 0.86 : 1.0;
        const artVarDmgMult = branch === 'familiar_var_artillery' ? 1.28 : 1.0;
        const baseCd =
          variant === 'familiar_interceptor'
            ? 0.44
            : variant === 'familiar_swarm'
              ? 0.42
              : variant === 'familiar_siege'
                ? 0.85
                : variant === 'familiar_artillery'
                  ? 0.55
                  : isAwakened
                    ? 0.44
                    : Math.max(0.48, 0.88 - effRank * 0.09);
        const cd = Math.max(0.21, baseCd * 0.67 * swarmVarMult);
        if (this.enemies.length === 0) {
          setCd(0.2);
          return isClone ? 0.25 : false;
        }
        setCd(cd);

        const cloneFamScale =
          variant === 'familiar_artillery' || variant === 'familiar_siege'
            ? 0.96
            : isAwakened
              ? 0.72
              : 0.58;
        let emitters: Array<{ x: number; y: number; z: number; angle: number; scale: number }>;
        if (isClone) {
          const cloneFamCount = Math.max(1, Math.ceil(this.familiarVisuals.length * 0.5));
          this.cloneEmitterScratch.length = 0;
          for (let idx = 0; idx < cloneFamCount; idx++) {
            const a = this.familiarAngle + idx * Math.PI;
            this.cloneEmitterScratch.push({
              x: ox + Math.cos(a) * 1.6,
              y: 1.45,
              z: oz + Math.sin(a) * 1.6,
              angle: a,
              scale: cloneFamScale,
            });
          }
          emitters = this.cloneEmitterScratch;
        } else {
          emitters = this.familiarVisuals;
        }

        const beamArea = Math.min(2.4, areaMult);
        const sliceBeam = (
          ax: number,
          ay: number,
          az: number,
          bx: number,
          by: number,
          bz: number,
          beamW: number,
          beamDmg: number,
          isUltBeam: boolean
        ) => {
          this.beams.push({
            id: this.nextId++,
            x1: ax,
            z1: az,
            x2: bx,
            z2: bz,
            y1: ay,
            y2: by,
            width: beamW * beamArea,
            life: 0.28,
            maxLife: 0.28,
            kind: 'tether',
            isUlt: isUltBeam,
            isEcho: isEcho || isClone,
          });
          const dx = bx - ax;
          const dz = bz - az;
          const lSq = dx * dx + dz * dz || 1;
          for (let k = 0; k < this.enemies.length; k++) {
            const e = this.enemies[k];
            const t = Math.max(0, Math.min(1, ((e.x - ax) * dx + (e.z - az) * dz) / lSq));
            const px = ax + t * dx;
            const pz = az + t * dz;
            const hr = e.radius + 0.45 * beamArea;
            if ((e.x - px) ** 2 + (e.z - pz) ** 2 <= hr * hr) {
              this.damageEnemy(e, beamDmg, false);
            }
          }
        };

        const hubY = 1.38;
        if (variant === 'familiar_web' && emitters.length >= 2) {
          for (let f = 0; f < emitters.length; f++) {
            const fa = emitters[f];
            const fb = emitters[(f + 1) % emitters.length];
            sliceBeam(fa.x, fa.y, fa.z, fb.x, fb.y, fb.z, 0.44, baseDmg * 1.28, true);
            sliceBeam(ox, hubY, oz, fa.x, fa.y, fa.z, 0.36, baseDmg * 1.08, true);
          }
        } else if (variant === 'familiar_tether' || branch === 'familiar_var_tether') {
          const isFullTether = variant === 'familiar_tether';
          for (const fam of emitters) {
            sliceBeam(
              ox,
              hubY,
              oz,
              fam.x,
              fam.y,
              fam.z,
              isFullTether ? 0.38 : 0.26,
              baseDmg * (isFullTether ? 0.92 : 0.52),
              isFullTether
            );
          }
        }

        const boltsPerFam = variant === 'familiar_swarm' ? 2 : 1;
        const speed =
          variant === 'familiar_interceptor' || variant === 'familiar_swarm'
            ? 41
            : variant === 'familiar_siege'
              ? 28
              : variant === 'familiar_artillery'
                ? 30
                : 34;
        const range = 34 * areaMult;
        const earlyFamSmooth =
          !isAwakened && !variant && rank <= 2 ? (rank === 1 ? 0.84 : 0.91) : 1.0;
        const boltDmg =
          (variant === 'familiar_siege'
            ? baseDmg * 2.25
            : variant === 'familiar_artillery'
              ? baseDmg * 2.35
              : variant === 'familiar_interceptor'
                ? baseDmg * 0.96
                : variant === 'familiar_swarm'
                  ? baseDmg * 1.05
                  : baseDmg * 1.08) *
          artVarDmgMult *
          earlyFamSmooth;
        const boltPierce = variant === 'familiar_interceptor' || variant === 'familiar_swarm' ? 3 : 2;
        const boltExplode =
          variant === 'familiar_artillery' ||
          variant === 'familiar_siege' ||
          branch === 'familiar_var_artillery';

        const famTargetClaims = new Map<number, number>();
        for (let f = 0; f < emitters.length; f++) {
          const fam = emitters[f];
          const candidates = this.grid.queryRadius(fam.x, fam.z, range, this.splashBuf);
          let target: Enemy | undefined;
          let bestClaims = Infinity;
          let bestDistSq = Infinity;
          for (let c = 0; c < candidates.length; c++) {
            const cand = candidates[c];
            if (cand.hp <= 0) continue;
            const claims = famTargetClaims.get(cand.id) ?? 0;
            const cdSq = (cand.x - fam.x) ** 2 + (cand.z - fam.z) ** 2;
            if (claims < bestClaims || (claims === bestClaims && cdSq < bestDistSq)) {
              bestClaims = claims;
              bestDistSq = cdSq;
              target = cand;
            }
          }
          if (!target) {
            target = this.grid.queryNearest(fam.x, fam.z, range) ?? undefined;
          }
          if (target) {
            famTargetClaims.set(target.id, (famTargetClaims.get(target.id) ?? 0) + 1);
          }
          const boltRadius =
            (variant === 'familiar_siege'
              ? 0.68
              : variant === 'familiar_artillery'
                ? 0.56
                : variant === 'familiar_interceptor'
                  ? 0.30
                  : variant === 'familiar_swarm'
                    ? 0.31
                    : 0.36) * Math.min(2.5, areaMult);
          const boltVisualScale = fam.scale * Math.min(2.2, 1 + (areaMult - 1) * 0.65);
          const aimAng = target ? Math.atan2(target.z - fam.z, target.x - fam.x) : fam.angle;
          // Desync drones so they fire independently instead of locking in unison
          if (!isClone && f > 0 && this.pendingFamiliarShots.length < 24) {
            this.pendingFamiliarShots.push({
              timer: Math.min(cd * 0.75, 0.07 * f + this.rng() * 0.18),
              droneIdx: f,
              speed,
              boltsPerFam,
              radius: boltRadius,
              damage: boltDmg,
              pierce: boltPierce,
              isAwakened,
              variant,
              explodeOnHit: boltExplode,
              isEcho: isEcho || isClone,
              visualScale: boltVisualScale,
              range,
              targetId: target?.id,
              fallbackAngle: aimAng,
            });
            continue;
          }
          for (let b = 0; b < boltsPerFam; b++) {
            const spread = boltsPerFam === 2 ? (b === 0 ? 0 : f % 2 === 0 ? 0.065 : -0.065) : 0;
            const ang = aimAng + spread;
            this.projectiles.push({
              id: this.nextId++,
              kind: 'familiar_bolt',
              x: fam.x,
              z: fam.z,
              y: fam.y,
              vy: 0,
              vx: Math.cos(ang) * speed,
              vz: Math.sin(ang) * speed,
              radius: boltRadius,
              damage: boltDmg,
              pierce: boltPierce,
              bouncesLeft: 0,
              life: 1.2,
              maxLife: 1.2,
              spin: ang,
              isAwakened,
              variant,
              explodeOnHit: boltExplode,
              isEcho: isEcho || isClone,
              visualScale: boltVisualScale,
              hitIds: this.acquireHitSet(),
            });
          }
        }
        return isClone ? cd : true;
      }

      case 'lance': {
        const velMult = branch === 'lance_var_velocity' ? 0.85 : 1.0;
        const extraVolley = branch === 'lance_var_volley' ? 2 : 0;
        const baseCd =
          variant === 'lance_hypersonic'
            ? 0.68
            : isAwakened
              ? 0.72
              : Math.max(0.78, 1.24 - effRank * 0.09);
        const cd = Math.max(0.5, baseCd * velMult);
        setCd(cd);
        const count = resolveV4ProjCount(
          (variant === 'lance_fan' ? 5 : isAwakened ? 3 : effRank >= 3 ? 2 : 1) +
            (variant === 'lance_fan' ? Math.min(2, extraVolley) : extraVolley)
        );
        const target = this.grid.queryNearest(ox, oz, 38);
        const baseAng = target
          ? Math.atan2(target.z - oz, target.x - ox)
          : oHeading;
        const pierce =
          variant === 'lance_hypersonic'
            ? 99
            : (isAwakened ? 13 : Math.round(6 + effRank * 1.8)) +
              (branch === 'lance_var_velocity' ? 4 : 0);
        const speed =
          (variant === 'lance_hypersonic' ? 56 : isAwakened ? 40 : 35) *
          (branch === 'lance_var_velocity' ? 1.32 : 1.0);
        const widthScale = 1.2 * (1 + Math.max(0, effRank - 1) * 0.2);
        const lengthScale = 1.34 * (1 + Math.max(0, effRank - 1) * 0.36);
        const lanceVisArea = Math.min(2.2, 1 + (areaMult - 1) * 0.72);

        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) / 2) * (variant === 'lance_fan' || extraVolley > 0 ? 0.19 : 0.14);
          const ang = baseAng + spread;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'lance',
            x: ox,
            z: oz,
            y: 0.78,
            vy: 0,
            vx: Math.cos(ang) * speed,
            vz: Math.sin(ang) * speed,
            radius:
              (variant === 'lance_detonate' ? 0.82 : 0.52) *
              widthScale *
              Math.min(2.5, areaMult),
            damage:
              baseDmg *
              (variant === 'lance_detonate'
                ? 1.52
                : variant === 'lance_hypersonic'
                  ? 1.44
                  : variant === 'lance_fan'
                    ? 1.22
                    : 1.22),
            pierce,
            bouncesLeft: (variant === 'lance_fan' ? 2 : 0) + (branch === 'lance_var_volley' ? 1 : 0),
            life: 1.35,
            maxLife: 1.35,
            spin: ang,
            isAwakened,
            variant,
            explodeOnHit: variant === 'lance_detonate',
            detonationsLeft: variant === 'lance_detonate' ? 4 : undefined,
            scaleX: widthScale * lanceVisArea,
            scaleZ: lengthScale * lanceVisArea,
            isEcho: isEcho || isClone,
            hitIds: this.acquireHitSet(),
          });
        }
        if (!isClone) gameAudio.playLanceShot();
        return isClone ? cd : true;
      }

      case 'cube_volley': {
        const isChoke = branch === 'cube_var_choke';
        const isFan = branch === 'cube_var_fan';
        const rawStep = Math.floor((Math.max(1, rank) - 1) / 2);
        const baseCd =
          Math.max(0.55, 1.08 - rawStep * 0.14 - (effRank - 1) * 0.04) *
          (isFan ? 0.84 : 1.0) *
          (variant === 'cube_ult_gatling' ? 0.54 : 1.0);
        const cd = Math.max(0.32, baseCd);
        setCd(cd);

        const count = resolveV4ProjCount(
          variant === 'cube_ult_wide6'
            ? 6 + (isFan ? 1 : 0)
            : variant === 'cube_ult_narrow4'
              ? 4
              : variant === 'cube_ult_twin_burst'
                ? 4 + (isFan ? 1 : 0)
                : variant === 'cube_ult_nova_ring'
                  ? 3
                  : 3 + rawStep + (isFan ? 1 : 0)
        );

        const target = this.grid.queryNearest(ox, oz, 34);
        const baseAng = target ? Math.atan2(target.z - oz, target.x - ox) : oHeading;

        const baseSpan =
          variant === 'cube_ult_wide6'
            ? 1.18
            : variant === 'cube_ult_narrow4'
              ? 0.24
              : (0.52 + Math.max(0, count - 3) * 0.08) *
                (isChoke ? 0.62 : isFan ? 1.28 : 1.0);

        const speed =
          31 *
          (isChoke ? 1.18 : 1.0) *
          (variant === 'cube_ult_narrow4' ? 1.3 : 1.0);
        const cubeDmg =
          baseDmg *
          1.22 *
          (isChoke ? 1.22 : 1.0) *
          (variant === 'cube_ult_narrow4'
            ? 1.45
            : variant === 'cube_ult_wide6'
              ? 1.18
              : variant === 'cube_ult_twin_burst'
                ? 0.92
                : 1.0);
        const cubeRadius =
          (variant === 'cube_ult_narrow4' ? 0.42 : 0.34) * Math.min(2.4, areaMult);
        const bounces = variant === 'cube_ult_ricochet' ? 2 : 0;

        for (let i = 0; i < count; i++) {
          const frac = count > 1 ? i / (count - 1) - 0.5 : 0;
          const ang = baseAng + frac * baseSpan;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'cube_shard',
            x: ox + Math.cos(ang) * 0.55,
            z: oz + Math.sin(ang) * 0.55,
            y: 0.78,
            vy: 0,
            vx: Math.cos(ang) * speed,
            vz: Math.sin(ang) * speed,
            radius: cubeRadius,
            damage: cubeDmg,
            pierce: 1,
            bouncesLeft: bounces,
            life: 1.25,
            maxLife: 1.25,
            spin: ang,
            isAwakened,
            variant,
            rank,
            explodeOnHit: false,
            isEcho: isEcho || isClone,
            hitIds: this.acquireHitSet(),
          });
        }

        if (variant === 'cube_ult_nova_ring') {
          const ringCount = 8;
          for (let i = 0; i < ringCount; i++) {
            const rAng = baseAng + (i / ringCount) * Math.PI * 2;
            this.projectiles.push({
              id: this.nextId++,
              kind: 'cube_shard',
              x: ox + Math.cos(rAng) * 0.65,
              z: oz + Math.sin(rAng) * 0.65,
              y: 0.78,
              vy: 0,
              vx: Math.cos(rAng) * (speed * 0.94),
              vz: Math.sin(rAng) * (speed * 0.94),
              radius: cubeRadius,
              damage: cubeDmg * 0.95,
              pierce: 1,
              bouncesLeft: 0,
              life: 1.2,
              maxLife: 1.2,
              spin: rAng,
              isAwakened,
              variant,
              rank,
              explodeOnHit: false,
              isEcho: isEcho || isClone,
              hitIds: this.acquireHitSet(),
            });
          }
        }

        if (!isClone) gameAudio.playCubeVolleyShot();
        if (variant === 'cube_ult_twin_burst' && !origin && !isEcho && this.cubeFollowupQueue.length < 8) {
          this.cubeFollowupQueue.push({
            delay: 0.12,
            count,
            span: baseSpan,
            speed: speed * 1.06,
            dmg: cubeDmg,
            radius: cubeRadius,
            isAwakened,
            variant,
          });
        }

        return isClone ? cd : true;
      }

      case 'laser': {
        const sweepVarMult = branch === 'laser_var_sweep' ? 0.85 : 1.0;
        const focusVarWidth = branch === 'laser_var_focus' ? 1.4 : 1.0;
        const focusVarDmg = branch === 'laser_var_focus' ? 1.22 : 1.0;
        const baseCd =
          variant === 'laser_sweep'
            ? 0.34
            : variant === 'laser_mirror'
              ? 0.76
              : isAwakened
                ? 0.68
                : Math.max(0.70, 1.06 - effRank * 0.07);
        const cd = Math.max(0.34, baseCd * sweepVarMult);
        setCd(cd);
        const extraSweepBeam = branch === 'laser_var_sweep' ? 1 : 0;
        const beamCount =
          variant === 'laser_focus'
            ? 2
            : variant === 'laser_overbeam'
              ? 3
              : variant === 'laser_sweep'
                ? 5 + extraSweepBeam
                : variant === 'laser_mirror'
                  ? 3 + extraSweepBeam
                  : isAwakened
                    ? 4
                    : Math.max(2, Math.round(effRank * 0.85)) + extraSweepBeam;
        const reach =
          26 *
          Math.min(1.8, areaMult);
        const beamHalfW =
          (variant === 'laser_focus'
            ? 0.82
            : variant === 'laser_overbeam'
              ? 0.52
              : variant === 'laser_sweep'
                ? 0.62 + effRank * 0.02
                : 0.40 + effRank * 0.036) *
          focusVarWidth *
          Math.min(2.8, areaMult);

        const lockedTargets = this.laserLockedScratch;
        lockedTargets.length = 0;
        const pickedIds = this.laserPickedIds;
        pickedIds.clear();

        if (variant === 'laser_focus' || variant === 'laser_overbeam') {
          const nearAll = this.grid.queryRadius(ox, oz, 38, this.queryBuf);
          nearAll.sort((a, b) => b.hp - a.hp);
          for (let b = 0; b < Math.min(beamCount, nearAll.length); b++) {
            lockedTargets.push(nearAll[b]);
          }
        } else if (variant === 'laser_sweep') {
          for (let b = 0; b < Math.min(2, beamCount); b++) {
            const t = this.grid.queryNearest(ox, oz, 38, pickedIds);
            if (!t) break;
            pickedIds.add(t.id);
            lockedTargets.push(t);
          }
        } else {
          for (let b = 0; b < beamCount; b++) {
            const t = this.grid.queryNearest(ox, oz, 38, pickedIds);
            if (!t) break;
            pickedIds.add(t.id);
            lockedTargets.push(t);
          }
        }

        const baseAng =
          lockedTargets.length > 0
            ? Math.atan2(lockedTargets[0].z - oz, lockedTargets[0].x - ox)
            : oHeading;

        for (let b = 0; b < beamCount; b++) {
          let ang: number;
          if (variant === 'laser_sweep') {
            if (b < lockedTargets.length) {
              ang = Math.atan2(lockedTargets[b].z - oz, lockedTargets[b].x - ox);
            } else {
              ang = this.laserSweepAngle + (isClone ? Math.PI * 0.25 : 0) + (b / beamCount) * Math.PI * 2;
            }
          } else if (b < lockedTargets.length) {
            ang = Math.atan2(lockedTargets[b].z - oz, lockedTargets[b].x - ox);
          } else {
            ang = baseAng + (b / beamCount) * Math.PI * 2;
          }

          const x2 = ox + Math.cos(ang) * reach;
          const z2 = oz + Math.sin(ang) * reach;
          this.fireLaserSegment(
            ox,
            oz,
            x2,
            z2,
            beamHalfW,
            baseDmg *
              focusVarDmg *
              (variant === 'laser_focus'
                ? 3.25
                : variant === 'laser_overbeam'
                  ? 1.95
                  : variant === 'laser_sweep'
                    ? 1.66
                    : 1.46),
            variant === 'laser_mirror',
            reach,
            variant === 'laser_overbeam' || variant === 'laser_focus',
            isEcho || isClone
          );
        }
        if (variant !== 'laser_sweep' && !isClone) gameAudio.playLaser();
        return isClone ? cd : true;
      }

      case 'disc': {
        const isOrbitVar = branch === 'disc_var_orbit';
        const isShatterVar = branch === 'disc_var_shatter';
        const isBoomerang = variant === 'disc_boomerang';
        const cd = isAwakened ? 0.78 : Math.max(0.76, 1.18 - effRank * 0.09);
        setCd(cd);
        const count = resolveV4ProjCount(isBoomerang ? 3 : isAwakened || effRank >= 3 ? 2 : 1);
        const bounces =
          (variant === 'disc_fractal' ? 9 : isAwakened ? 8 : Math.round(4 + effRank)) +
          (isShatterVar ? 3 : 0);
        const target = this.grid.queryNearest(ox, oz, 36);
        const baseAng = target
          ? Math.atan2(target.z - oz, target.x - ox)
          : oHeading;
        const discLife = (isBoomerang ? 2.25 : 2.15) * (isOrbitVar ? 1.18 : 1.0);
        const discSpeed = isBoomerang ? 36 : isShatterVar ? 36 : 33;

        for (let i = 0; i < count; i++) {
          const ang = isBoomerang
            ? baseAng + (i - 1) * 0.34
            : baseAng + (i === 1 ? 0.45 : 0);
          this.projectiles.push({
            id: this.nextId++,
            kind: 'disc',
            x: ox,
            z: oz,
            y: 0.72,
            vy: 0,
            vx: Math.cos(ang) * discSpeed,
            vz: Math.sin(ang) * discSpeed,
            radius:
              (isBoomerang ? 1.24 : 0.9) *
              (isOrbitVar ? 1.25 : 1.0) *
              Math.min(2.6, areaMult),
            damage:
              baseDmg *
              1.48 *
              1.33 *
              (isShatterVar ? 1.22 : 1.0) *
              (isBoomerang ? 1.32 : 1.0),
            pierce: bounces + 9,
            bouncesLeft: bounces,
            life: discLife,
            maxLife: discLife,
            spin: 0,
            isAwakened,
            variant,
            boomerangPhase: 0,
            visualScale: Math.min(2.4, areaMult),
            returnToPlayer: true,
            grindTickTimer: 0,
            isEcho: isEcho || isClone,
            hitIds: this.acquireHitSet(),
          });
        }
        return isClone ? cd : true;
      }

      case 'arc': {
        const baseCd =
          variant === 'arc_overdrive'
            ? 0.82
            : variant === 'arc_storm'
              ? 0.86
              : isAwakened
                ? 0.84
                : Math.max(0.92, 1.44 - effRank * 0.1);
        const first = this.grid.queryNearest(ox, oz, 34);
        if (!first) {
          setCd(0.25);
          return isClone ? 0.28 : false;
        }
        setCd(baseCd);
        if (!isClone) gameAudio.playArc();
        const extraJumps = branch === 'arc_var_chain' ? 2 : 0;
        const arcArea = Math.min(2.4, areaMult);
        const jumpReach =
          (branch === 'arc_var_chain' ? 17.5 : 15) *
          (variant === 'arc_overdrive' ? 0.80 : 1.0) *
          Math.min(2.0, areaMult);
        const polarDmgMult = branch === 'arc_var_polar' ? 1.18 : 1.0;
        const jumps =
          (variant === 'arc_storm'
            ? 12
            : variant === 'arc_overdrive'
              ? 8
              : isAwakened
                ? 10
                : Math.round(4 + effRank)) + extraJumps;
        const branches = variant === 'arc_overdrive' ? 3 : variant === 'arc_storm' || isAwakened ? 2 : 1;

        for (let b = 0; b < branches; b++) {
          this.chainExclude.clear();
          let currX = ox;
          let currZ = oz;
          let prevEnemy: Enemy | null = null;
          let firstInBranch: Enemy | null = null;
          let next: Enemy | null;
          if (b === 0) {
            next = first;
          } else {
            this.arcFirstExclude.clear();
            this.arcFirstExclude.add(first.id);
            next = this.grid.queryNearest(ox, oz, 34 * Math.min(1.6, areaMult), this.arcFirstExclude);
          }

          for (let j = 0; j < jumps && next; j++) {
            if (j === 0) firstInBranch = next;
            this.chainExclude.add(next.id);
            this.beams.push({
              id: this.nextId++,
              x1: currX,
              z1: currZ,
              x2: next.x,
              z2: next.z,
              width: (variant === 'arc_overdrive' ? 0.22 : variant === 'arc_storm' ? 0.34 : 0.28) * 2.0 * arcArea,
              life: 0.2,
              maxLife: 0.2,
              kind: 'arc',
              isEcho: isEcho || isClone,
            });
            const ampMult = variant === 'arc_storm' ? 1 + j * 0.06 : Math.pow(0.93, j);
            const ultDmgMult =
              variant === 'arc_dipole'
                ? 1.28
                : variant === 'arc_skybolt'
                  ? 1.12
                  : variant === 'arc_overdrive'
                    ? 0.68
                    : variant === 'arc_storm'
                      ? 1.24
                      : 1.02;
            const earlyArcSmooth =
              !isAwakened && !variant && rank <= 2 ? (rank === 1 ? 0.85 : 0.92) : 1.0;
            this.damageEnemy(
              next,
              baseDmg * 1.33 * polarDmgMult * ultDmgMult * ampMult * earlyArcSmooth,
              variant === 'arc_skybolt' || variant === 'arc_dipole' || (variant === 'arc_storm' && j >= 4)
            );
            next.stunTimer = Math.max(next.stunTimer ?? 0, variant === 'arc_storm' ? 0.6 : 0.42);
            next.slowTimer = Math.max(next.slowTimer ?? 0, 1.2);
            if (variant === 'arc_storm' && (j + 1) % 4 === 0 && this.rings.length < 48) {
              const stormR = 3.6 * Math.min(2.5, areaMult);
              const stormHits = this.grid.queryRadius(next.x, next.z, stormR, this.splashBuf);
              for (let sh = 0; sh < stormHits.length; sh++) {
                if (stormHits[sh].id !== next.id) {
                  this.damageEnemy(stormHits[sh], baseDmg * 1.33 * 0.65 * ampMult, false, true);
                }
              }
              this.rings.push({
                id: this.nextId++,
                x: next.x,
                z: next.z,
                radius: 0.35,
                maxRadius: stormR,
                life: 0.24,
                maxLife: 0.24,
                tone: 'player',
              });
            }

            if (variant === 'arc_skybolt' || variant === 'arc_dipole' || branch === 'arc_var_polar') {
              const isDipole = variant === 'arc_dipole';
              const isSkybolt = variant === 'arc_skybolt';
              if (prevEnemy && prevEnemy.hp > 0 && !prevEnemy.isBoss && !next.isBoss) {
                const pullAmt = isDipole ? 0.72 : isSkybolt ? 0.58 : 0.28;
                const mx = (prevEnemy.x + next.x) * 0.5;
                const mz = (prevEnemy.z + next.z) * 0.5;
                prevEnemy.x += (mx - prevEnemy.x) * pullAmt;
                prevEnemy.z += (mz - prevEnemy.z) * pullAmt;
                next.x += (mx - next.x) * pullAmt;
                next.z += (mz - next.z) * pullAmt;
                if (isSkybolt || isDipole) {
                  this.damageEnemy(prevEnemy, baseDmg * 1.33 * (isDipole ? 0.75 : 0.45), false);
                }
              }
              if (isSkybolt || isDipole) {
                const shockR = (isDipole ? 4.4 : 3.6) * areaMult;
                const boltHits = this.grid.queryRadius(next.x, next.z, shockR, this.splashBuf);
                for (let s = 0; s < boltHits.length; s++) {
                  if (boltHits[s].id !== next.id) {
                    this.damageEnemy(boltHits[s], baseDmg * 1.33 * (isDipole ? 0.85 : 0.55), false);
                  }
                }
                this.rings.push({
                  id: this.nextId++,
                  x: next.x,
                  z: next.z,
                  radius: 0.4,
                  maxRadius: shockR,
                  life: 0.24,
                  maxLife: 0.24,
                  tone: isDipole ? 'brass' : 'player',
                  showSphere: isDipole,
                });
              }
            }

            if (
              (variant === 'arc_cage' || variant === 'arc_lattice' || branch === 'arc_var_web') &&
              j > 0
            ) {
              const wireLife = variant === 'arc_lattice' ? 2.6 : variant === 'arc_cage' ? 1.5 : 0.9;
              this.zones.push({
                id: this.nextId++,
                kind: 'tesla_wire',
                x: currX,
                z: currZ,
                tx: next.x,
                tz: next.z,
                radius: (variant === 'arc_lattice' ? 1.15 : 0.85) * arcArea,
                damagePerTick: baseDmg * 1.33 * (variant === 'arc_lattice' ? 0.56 : 0.48),
                life: wireLife,
                maxLife: wireLife,
                tickTimer: 0.2,
                isAwakened: variant === 'arc_cage' || variant === 'arc_lattice',
              });
            }

            prevEnemy = next;
            currX = next.x;
            currZ = next.z;
            next = this.grid.queryNearest(currX, currZ, jumpReach, this.chainExclude);
          }

          // Arc Lattice Ultimate: closes the geometric electric loop back to the first target!
          if (variant === 'arc_lattice' && firstInBranch && prevEnemy && prevEnemy.id !== firstInBranch.id) {
            this.zones.push({
              id: this.nextId++,
              kind: 'tesla_wire',
              x: prevEnemy.x,
              z: prevEnemy.z,
              tx: firstInBranch.x,
              tz: firstInBranch.z,
              radius: 1.15 * arcArea,
              damagePerTick: baseDmg * 1.33 * 0.56,
              life: 2.6,
              maxLife: 2.6,
              tickTimer: 0.2,
              isAwakened: true,
            });
          }
        }
        return isClone ? baseCd : true;
      }

      case 'quake': {
        const mantleCdMult = branch === 'quake_var_mantle' ? 0.88 : 1.0;
        const cd =
          (isAwakened ? 1.2 : Math.max(1.3, 1.85 - effRank * 0.11)) *
          mantleCdMult;
        setCd(cd);
        const compressRMult = branch === 'quake_var_compress' ? 1.12 : 1.0;
        const maxR =
          (6.8 +
            effRank * 0.95 +
            (variant === 'quake_gravity'
              ? 2.6
              : variant === 'quake_triple'
                ? 1.5
                : variant === 'quake_collapse'
                  ? 1.6
                  : isAwakened
                    ? 1.0
                    : 0)) *
          compressRMult *
          Math.min(2.1, areaMult);
        const fractureDur = branch === 'quake_var_compress' ? 3.0 : 2.2;
        const hits = this.grid.queryRadius(ox, oz, maxR, this.queryBuf);
        for (let k = 0; k < hits.length; k++) {
          const e = hits[k];
          let qDmg =
            baseDmg *
            1.32 *
            (variant === 'quake_triple'
              ? 1.92
              : variant === 'quake_gravity'
                ? 1.82
                : variant === 'quake_collapse'
                  ? 1.85
                  : variant === 'quake_echo'
                    ? 1.72
                    : 1.55);
          if (e.isBoss || e.isElite) {
            qDmg *= variant === 'quake_collapse' || variant === 'quake_triple' ? 1.38 : 1.22;
          }
          this.damageEnemy(e, qDmg, true);
          e.fractureDebuffTimer = Math.max(e.fractureDebuffTimer ?? 0, fractureDur);
          if (variant === 'quake_gravity') {
            e.slowTimer = Math.max(e.slowTimer ?? 0, 2.6);
          }
          if (variant === 'quake_collapse' || variant === 'quake_triple') {
            e.stunTimer = Math.max(e.stunTimer ?? 0, 0.42);
          } else {
            e.stunTimer = Math.max(e.stunTimer ?? 0, 0.24);
          }
          if (!this.isEnemyHeavy(e)) {
            const dx = e.x - ox;
            const dz = e.z - oz;
            const d = Math.hypot(dx, dz) || 1;
            if (variant === 'quake_collapse' || variant === 'quake_gravity') {
              // Implode enemies inward toward the center
              const pullD = Math.min(d - 1.2, 2.4);
              if (pullD > 0) {
                e.x -= (dx / d) * pullD;
                e.z -= (dz / d) * pullD;
              }
            } else if (variant === 'quake_triple') {
              const delta = d > maxR * 0.55 ? -2.2 : 2.8;
              e.x += (dx / d) * delta;
              e.z += (dz / d) * delta;
            } else {
              const pushDist = (branch === 'quake_var_compress' ? 2.8 : 2.2) * (isAwakened ? 1.15 : 1.0);
              e.x += (dx / d) * pushDist;
              e.z += (dz / d) * pushDist;
            }
          }
          if (variant === 'quake_echo' && this.rng() < 0.60) {
            // Reverb echo: enemy charges with energy, turns white, and detonates after 1-3s based on size
            e.reverbChargeTimer = 1.0 + this.rng() * 2.0;
            const sizeFactor = Math.max(1.0, e.radius / 0.8);
            e.reverbDamage = baseDmg * 1.15 * sizeFactor;
            e.flashTimer = Math.max(e.flashTimer, 0.25);
          }
        }

        const primaryR = maxR * 1.06;
        const echoCast = isEcho || isClone;
        this.rings.push(
          {
            id: this.nextId++,
            x: ox,
            z: oz,
            radius: 0.15,
            maxRadius: primaryR,
            life: 0.28,
            maxLife: 0.28,
            tone: echoCast ? 'echo' : variant === 'quake_collapse' ? 'brass' : 'player',
            showSphere: true,
            isEcho: echoCast,
            fadeOutDuration: 0.5,
            fadeOutTimer: 0.5,
            expandSpeed: (primaryR * 0.55) / 0.5,
          },
          {
            id: this.nextId++,
            x: ox,
            z: oz,
            radius: 0.12,
            maxRadius: maxR * 0.82,
            life: 0.34,
            maxLife: 0.34,
            tone: echoCast ? 'echo' : 'brass',
            isEcho: echoCast,
            fadeOutDuration: 0.5,
            fadeOutTimer: 0.5,
            expandSpeed: (maxR * 0.45) / 0.5,
          }
        );
        if (variant === 'quake_triple' || branch === 'quake_var_mantle') {
          const tripleR = maxR * (variant === 'quake_triple' ? 1.24 : 0.96);
          this.rings.push({
            id: this.nextId++,
            x: ox,
            z: oz,
            radius: 0.18,
            maxRadius: tripleR,
            life: 0.32,
            maxLife: 0.32,
            tone: echoCast ? 'echo' : 'player',
            showSphere: variant === 'quake_triple',
            isEcho: echoCast,
            fadeOutDuration: 0.5,
            fadeOutTimer: 0.5,
            expandSpeed: (tripleR * 0.55) / 0.5,
          });
        }
        // Double-beat tectonic aftershock (0.35s later: repels & executes fractured enemies)
        if (!isClone && this.pendingQuakeAftershocks.length < 12) {
          this.pendingQuakeAftershocks.push({
            x: ox,
            z: oz,
            radius: maxR * 0.94,
            damage: baseDmg * 0.55,
            timer: 0.35,
            isEcho: echoCast,
            variant,
          });
        }

        // Arena 2 (columns_zone) synergy: pillars hit by the shockwave emit secondary reverberating waves!
        if (!isClone && this.config.arenaId === 'columns_zone') {
          const cols = getColumnsAround(ox, oz, maxR + 2.0, this.arenaSeed, this.columnsQueryScratch);
          let pillarReverbs = 0;
          for (let ci = 0; ci < cols.length && pillarReverbs < 6; ci++) {
            const col = cols[ci];
            const cdx = col.x - ox;
            const cdz = col.z - oz;
            const colRadius = col.halfSize * 1.25;
            if (cdx * cdx + cdz * cdz <= (maxR + colRadius) * (maxR + colRadius)) {
              pillarReverbs++;
              const revR = Math.max(3.6, colRadius * 1.5) * Math.min(1.8, areaMult);
              const revHits = this.grid.queryRadius(col.x, col.z, revR, this.splashBuf);
              for (let rh = 0; rh < revHits.length; rh++) {
                this.damageEnemy(revHits[rh], baseDmg * 0.45, true, true);
                revHits[rh].fractureDebuffTimer = Math.max(revHits[rh].fractureDebuffTimer ?? 0, 1.8);
              }
              if (this.rings.length < 56) {
                this.rings.push({
                  id: this.nextId++,
                  x: col.x,
                  z: col.z,
                  radius: col.halfSize,
                  maxRadius: revR,
                  life: 0.32,
                  maxLife: 0.32,
                  tone: 'brass',
                });
              }
            }
          }
        }

        if (!isClone) {
          this.spawnShards(ox, 0.25, oz, isAwakened ? 'brass' : 'clay', 10, 0.8);
          this.screenShake = Math.max(this.screenShake, isAwakened ? 2.4 : 1.5);
          this.distortionPulse = Math.max(this.distortionPulse, isAwakened ? 0.85 : 0.68);
          gameAudio.playQuakeSlam();
        }
        return isClone ? cd : true;
      }

      case 'mortar': {
        if (this.projectiles.some(p => p.kind === 'mortar_shell' && !p.isVisualOnly && p.life > 0)) {
          return false;
        }
        const quarryCdMult = branch === 'mortar_var_quarry' ? 0.88 : 1.0;
        const quarryRMult = branch === 'mortar_var_quarry' ? 0.85 : 1.0;
        const colossusRMult = branch === 'mortar_var_colossus' ? 1.28 : 1.0;
        const colossusDmgMult = branch === 'mortar_var_colossus' ? 1.25 : 1.0;
        const baseCd =
          variant === 'mortar_barrage'
            ? 1.45
            : variant === 'mortar_rain'
              ? 1.20
              : variant === 'mortar_titan'
                ? 1.35
                : variant === 'mortar_citadel'
                  ? 1.52
                  : variant === 'mortar_barricade'
                    ? 1.14
                    : isAwakened
                      ? 1.18
                      : Math.max(1.18, (1.42 - effRank * 0.11) * 1.22);
        const cd = Math.max(0.92, baseCd * quarryCdMult) * 0.7 + 1.0;
        setCd(cd);
        const ultSizeMult =
          variant === 'mortar_barrage'
            ? 0.78
            : variant === 'mortar_rain'
              ? 0.92
              : variant === 'mortar_citadel'
                ? 0.96
                : variant === 'mortar_titan'
                  ? 1.56
                  : isAwakened
                    ? 1.12
                    : 1.04;
        const impactR =
          (variant === 'mortar_titan'
            ? 8.8
            : variant === 'mortar_barrage'
              ? 4.6
              : variant === 'mortar_rain'
                ? 7.0
                : variant === 'mortar_citadel'
                  ? 4.6
                  : variant === 'mortar_barricade'
                    ? 8.4
                    : 5.6 + effRank * 0.5) *
          quarryRMult *
          colossusRMult *
          Math.min(2.6, areaMult);
        const visualScale =
          ultSizeMult *
          quarryRMult *
          (branch === 'mortar_var_colossus' ? 1.16 : 1.0) *
          Math.min(2.1, 1 + (areaMult - 1) * 0.65);
        const mortarDmgMult =
          (variant === 'mortar_titan'
            ? 4.65
            : variant === 'mortar_barrage'
              ? 3.85
              : variant === 'mortar_rain'
                ? 3.55
                : variant === 'mortar_citadel'
                  ? 3.1
                  : variant === 'mortar_barricade'
                    ? 3.90
                    : 3.35) * 1.45;

        // Random zone drop around player (no enemy auto-aim)
        const aim = this.resolveRandomZoneTarget(ox, oz, 3.5, 14.5);

        // Precompute perpendicular wall formation for mortar_citadel ("Rempart Fissuré")
        let wallCenterX = aim.x;
        let wallCenterZ = aim.z;
        let wallYaw = Math.atan2(Math.cos(aim.angle), Math.sin(aim.angle));
        if (variant === 'mortar_citadel') {
          const dirX = Math.cos(aim.angle);
          const dirZ = Math.sin(aim.angle);
          const wallDist = 4.5 + this.rng() * 8.5;
          wallCenterX = ox + dirX * wallDist;
          wallCenterZ = oz + dirZ * wallDist;
          wallYaw = Math.atan2(dirX, dirZ);
        }

        const baseTx = variant === 'mortar_citadel' ? wallCenterX : aim.x;
        const baseTz = variant === 'mortar_citadel' ? wallCenterZ : aim.z;
        const startY = Math.max(46, this.frustumHalfH * 2.35);
        const fallSpeed = variant === 'mortar_citadel' ? 84 : 74;
        const dropCount = variant === 'mortar_rain' ? 3 : 1;
        for (let di = 0; di < dropCount; di++) {
          let tx = baseTx;
          let tz = baseTz;
          if (di > 0) {
            const ang = aim.angle + (di === 1 ? 2.1 : -2.1) + (this.rng() - 0.5) * 0.45;
            const dist = 4.6 + this.rng() * 2.4;
            tx = baseTx + Math.cos(ang) * dist;
            tz = baseTz + Math.sin(ang) * dist;
          }
          const shellY = startY + di * 9;
          const shellLife = Math.max(2.35, shellY / fallSpeed + 0.65);
          this.projectiles.push({
            id: this.nextId++,
            kind: 'mortar_shell',
            x: tx,
            z: tz,
            y: shellY,
            vy: -fallSpeed,
            vx: 0,
            vz: 0,
            targetX: tx,
            targetZ: tz,
            radius: impactR,
            damage: baseDmg * colossusDmgMult * mortarDmgMult,
            pierce: 1,
            bouncesLeft: 0,
            life: shellLife,
            maxLife: shellLife,
            spin: variant === 'mortar_citadel' ? wallYaw : this.rng() * Math.PI,
            isAwakened,
            variant,
            visualScale,
            isEcho: isEcho || isClone,
            hitIds: this.acquireHitSet(),
          });
        }
        return isClone ? cd : true;
      }

      case 'pylon': {
        const netCdMult = branch === 'pylon_var_network' ? 0.85 : 1.0;
        const gravRMult = branch === 'pylon_var_gravity' ? 1.2 : 1.0;
        const baseCd =
          variant === 'pylon_wall'
            ? 1.56
            : variant === 'pylon_blackhole'
              ? 1.66
              : variant === 'pylon_spire'
                ? 1.72
                : isAwakened
                  ? 1.82
                  : Math.max(1.85, 2.55 - effRank * 0.16);
        const cd = Math.max(1.25, baseCd * netCdMult);
        setCd(cd);
        const pylonRank = Math.max(1, Math.min(6, isAwakened ? 6 : Math.round(effRank)));
        // Random zone placement around player (no enemy auto-aim)
        const pylonAim = this.resolveRandomZoneTarget(ox, oz, 3.5, 12.5);
        const desiredX = pylonAim.x;
        const desiredZ = pylonAim.z;

        const minSpacing = 4.4 + pylonRank * 0.35;
        const minSpacingSq = minSpacing * minSpacing;
        const isSpotClear = (cx: number, cz: number): boolean => {
          if (this.isPositionBlockedByArena(cx, cz, 1.8)) {
            return false;
          }
          for (let zi = 0; zi < this.zones.length; zi++) {
            const existing = this.zones[zi];
            if (existing.kind !== 'pylon') continue;
            const dx = cx - existing.x;
            const dz = cz - existing.z;
            if (dx * dx + dz * dz < minSpacingSq) return false;
          }
          return true;
        };

        let px = desiredX;
        let pz = desiredZ;
        let foundSpot = isSpotClear(px, pz);
        if (!foundSpot) {
          const rings = [minSpacing * 1.1, minSpacing * 1.62, minSpacing * 2.25];
          const baseAng = oHeading + this.rng() * Math.PI * 2;
          outerSearch: for (let rIdx = 0; rIdx < rings.length; rIdx++) {
            const distR = rings[rIdx];
            for (let aStep = 0; aStep < 12; aStep++) {
              const ang = baseAng + (aStep / 12) * Math.PI * 2;
              const cx = desiredX + Math.cos(ang) * distR;
              const cz = desiredZ + Math.sin(ang) * distR;
              if (isSpotClear(cx, cz)) {
                px = cx;
                pz = cz;
                foundSpot = true;
                break outerSearch;
              }
            }
          }
        }
        if (!foundSpot) {
          const fallbackR = minSpacing * 1.45;
          for (let aStep = 0; aStep < 12; aStep++) {
            const ang = oHeading + (aStep / 12) * Math.PI * 2;
            const cx = ox + Math.cos(ang) * fallbackR;
            const cz = oz + Math.sin(ang) * fallbackR;
            if (isSpotClear(cx, cz)) {
              px = cx;
              pz = cz;
              foundSpot = true;
              break;
            }
          }
        }
        if (!foundSpot) {
          return isClone ? cd : false;
        }

        const rad = (10.0 + effRank * 0.95 + (isAwakened ? 1.6 : 0)) * gravRMult * Math.min(2.6, areaMult);

        if (variant === 'pylon_wall') {
          let prevPylon: ActiveZone | undefined;
          for (let zi = 0; zi < this.zones.length; zi++) {
            if (this.zones[zi].kind === 'pylon') {
              prevPylon = this.zones[zi];
              break;
            }
          }
          if (prevPylon) {
            this.zones.push({
              id: this.nextId++,
              kind: 'pylon_wall',
              x: prevPylon.x,
              z: prevPylon.z,
              tx: px,
              tz: pz,
              radius: 1.25 * Math.min(2.4, areaMult),
              damagePerTick: baseDmg * 1.88,
              life: 7.5,
              maxLife: 7.5,
              tickTimer: 0.12,
              isAwakened: true,
            });
          }
        }

        if (!isClone) gameAudio.playPylonPlant();
        this.zones.push({
          id: this.nextId++,
          kind: 'pylon',
          x: px,
          z: pz,
          tx: px,
          tz: pz,
          radius: rad,
          damagePerTick:
            baseDmg *
            (variant === 'pylon_blackhole'
              ? 1.72
              : variant === 'pylon_wall'
                ? 2.12
                : variant === 'pylon_spire'
                  ? 1.62
                  : 1.38),
          life: 8.2,
          maxLife: 8.2,
          tickTimer: 0.2,
          isAwakened,
          variant,
          rank: pylonRank,
        });
        if (!isClone) this.missionStructuresPlaced++;
        return isClone ? cd : true;
      }

      case 'scythe': {
        const bulwarkRMult = branch === 'scythe_var_bulwark' ? 1.25 : 1.0;
        const crestDmgMult = branch === 'scythe_var_crest' ? 1.24 : 1.0;
        const cd = getAegisCooldown(effRank, isAwakened, variant);
        setCd(cd);
        const ang = isClone ? oHeading : this.aegisInputAngle ?? this.cursorWorldAngle ?? oHeading;
        const life = variant === 'scythe_phantom' ? 0.79 : variant === 'scythe_whirl' ? 0.69 : 0.54;
        this.projectiles.push({
          id: this.nextId++,
          kind: 'scythe_wave',
          x: ox + Math.cos(ang) * AEGIS_START_DISTANCE,
          z: oz + Math.sin(ang) * AEGIS_START_DISTANCE,
          y: 0.88,
          vy: 0,
          vx: Math.cos(ang) * 16,
          vz: Math.sin(ang) * 16,
          radius:
            (2.05 * (1 + (effRank - 1) * 0.14) * 1.35) *
            (variant === 'scythe_whirl' ? 1.28 : 1.0) *
            bulwarkRMult *
            Math.min(2.5, areaMult),
          damage:
            baseDmg *
            crestDmgMult *
            (variant === 'scythe_whirl'
              ? 3.35
              : variant === 'scythe_phantom'
                ? 3.25
                : variant === 'scythe_execute'
                  ? 3.65
                  : variant === 'scythe_shatter'
                    ? 3.55
                    : 2.75),
          pierce: 99,
          bouncesLeft: 0,
          life: life,
          maxLife: life,
          spin: ang,
          baseAngle: ang,
          boomerangPhase: variant === 'scythe_phantom' ? 1 : 0,
          isAwakened,
          variant,
          isEcho: isEcho || isClone,
          fromClone: isClone,
          pushedCount: 0,
          chargeStacks: 0,
          spikePhase: 'extend',
          spikeBaseAngle: isClone ? ang : 0,
          spikeSweepDir: 1,
          spikeDist: AEGIS_START_DISTANCE,
          spikeLength: 0.6,
          hitIds: this.acquireHitSet(),
          });
        if (!isClone) {
          gameAudio.playAegisZap();
          if (this.rings.length < 48) {
            this.rings.push({
              id: this.nextId++,
              x: ox,
              z: oz,
              radius: 0.4,
              maxRadius: 2.2,
              life: 0.16,
              maxLife: 0.16,
              tone: 'player',
            });
          }
        }
        return isClone ? cd : true;
      }

      case 'vortex': {

        const horizonRMult = branch === 'vortex_var_horizon' ? 1.22 : 1.0;
        const horizonExtraLife = branch === 'vortex_var_horizon' ? 1.2 : 0;
        const cd = getVortexCooldown(effRank, branch === 'vortex_var_fold');
        const durMult = 1.0;

        let activeVortexCount = 0;
        for (let zi = 0; zi < this.zones.length; zi++) {
          const zk = this.zones[zi].kind;
          if (zk === 'vortex_rift' || zk === 'wormhole_in') activeVortexCount++;
        }
        const maxActiveVortex = rank === 1 ? 2 : 4;
        if (activeVortexCount >= maxActiveVortex) {
          if (!isEcho && !isClone) this.weaponCooldowns[id] = 0.15;
          return isClone ? 0.15 : false;
        }
        setCd(cd);

        // Targeted cluster aim so Vortex pulls dense groups instead of firing blindly
        const vortexFallback = this.resolveRandomZoneTarget(
          ox,
          oz,
          3.5,
          variant === 'vortex_binary' ? 11.5 : 13.0
        );
        const ang = this.pickAutoTargetAngle(ox, oz, 18, vortexFallback.angle);
        const aimDist = Math.hypot(vortexFallback.x - ox, vortexFallback.z - oz) || 7.0;
        const vortexAim = {
          angle: ang,
          x: ox + Math.cos(ang) * aimDist,
          z: oz + Math.sin(ang) * aimDist,
        };
        const startR = 2.4 * this.playerScale;
        const maxR =
          0.85 * (5.8 + effRank * 0.78 + (isAwakened ? 1.6 : 0)) * horizonRMult * Math.min(2.6, areaMult);

        if (variant === 'vortex_wormhole') {
          const inX = vortexAim.x;
          const inZ = vortexAim.z;
          const outAng = ang + (this.rng() < 0.5 ? 0.85 : -0.85);
          const outX = inX + Math.cos(outAng) * 9.5;
          const outZ = inZ + Math.sin(outAng) * 9.5;
          const outId = this.nextId++;
          const inId = this.nextId++;
          const life = (5.2 + horizonExtraLife) * durMult;
          this.zones.push(
            {
              id: outId,
              kind: 'wormhole_out',
              x: outX,
              z: outZ,
              tx: outX + Math.cos(outAng) * 8,
              tz: outZ + Math.sin(outAng) * 8,
              radius: maxR * 0.85,
              startRadius: startR,
              maxRadius: maxR * 0.9,
              damagePerTick: baseDmg * 1.18,
              life,
              maxLife: life,
              tickTimer: 0.18,
              isAwakened: true,
              variant,
              linkedId: inId,
              spin: 0,
            },
            {
              id: inId,
              kind: 'wormhole_in',
              x: inX,
              z: inZ,
              tx: outX,
              tz: outZ,
              radius: maxR * 1.08,
              startRadius: startR,
              maxRadius: maxR * 1.12,
              damagePerTick: baseDmg * 1.35,
              life,
              maxLife: life,
              tickTimer: 0.18,
              isAwakened: true,
              variant,
              linkedId: outId,
              spin: 0,
            }
          );
          if (!isClone) gameAudio.playVortexWormhole();
        } else if (variant === 'vortex_binary') {
          const cx = vortexAim.x;
          const cz = vortexAim.z;
          const idA = this.nextId++;
          const idB = this.nextId++;
          const life = (5.2 + horizonExtraLife) * durMult;
          this.zones.push(
            {
              id: idA,
              kind: 'vortex_rift',
              x: cx + 2.8,
              z: cz,
              tx: cx,
              tz: cz,
              radius: startR,
              startRadius: startR,
              maxRadius: maxR * 0.95,
              damagePerTick: baseDmg * (0.85 / 0.26) * 0.5 * 0.08,
              life,
              maxLife: life,
              tickTimer: 0.2,
              isAwakened: true,
              variant,
              linkedId: idB,
              absorbedCount: 0,
              spin: 0,
            },
            {
              id: idB,
              kind: 'vortex_rift',
              x: cx - 2.8,
              z: cz,
              tx: cx,
              tz: cz,
              radius: startR,
              startRadius: startR,
              maxRadius: maxR * 0.95,
              damagePerTick: baseDmg * (0.85 / 0.26) * 0.5 * 0.08,
              life,
              maxLife: life,
              tickTimer: 0.2,
              isAwakened: true,
              variant,
              linkedId: idA,
              absorbedCount: 0,
              spin: Math.PI,
            }
          );
        } else {
          const spawnDist = 2.0 + this.rng() * 3.5;
          const spawnX = ox + Math.cos(ang) * spawnDist;
          const spawnZ = oz + Math.sin(ang) * spawnDist;
          const life =
            ((variant === 'vortex_supernova' ? 5.6 : variant === 'vortex_hawking' ? 5.2 : 4.8) +
              horizonExtraLife) *
            durMult;
          const launchSpeed = 7.4;
          this.zones.push({
            id: this.nextId++,
            kind: 'vortex_rift',
            x: spawnX,
            z: spawnZ,
            tx: Math.cos(ang) * launchSpeed,
            tz: Math.sin(ang) * launchSpeed,
            radius: startR,
            startRadius: startR,
            maxRadius: maxR,
            damagePerTick:
              baseDmg * ((variant === 'vortex_supernova' ? 1.96 : 1.68) / 0.26) * 0.5 * 0.08,
            life,
            maxLife: life,
            tickTimer: 0.08,
            subTickTimer:
              variant === 'vortex_supernova' ? 0.48 : variant === 'vortex_hawking' ? 0.65 : undefined,
            isAwakened,
            variant,
            absorbedCount: 0,
            spin: 0,
          });
        }
        if (!isClone) {
          if (variant === 'vortex_binary') gameAudio.playVortexBinaryMerge();
          else if (variant === 'vortex_supernova') gameAudio.playVortexSupernova();
        }
        return isClone ? cd : true;
      }

      case 'whip': {
        const isCrimsonVar = branch === 'whip_var_crimson';
        const isCycloneVar = branch === 'whip_var_cyclone';
        const baseCd =
          (variant === 'whip_tempest'
            ? 0.44
            : isAwakened
              ? 0.56
              : Math.max(0.56, 0.86 - effRank * 0.065)) *
          (isCycloneVar ? 0.84 : 1.0);
        const cd = Math.max(0.38, baseCd);
        setCd(cd);
        const reachMult =
          (variant === 'whip_fracture'
            ? 1.28
            : variant === 'whip_blood'
              ? 1.12
              : variant === 'whip_tempest'
                ? 1.08
                : 1.0) * (isCycloneVar ? 1.1 : 1.0);
        const lashLen = Math.min(36.0, (8.6 + effRank * 1.15) * 1.18 * Math.min(2.5, areaMult) * reachMult);
        const baseConeDeg = isAwakened ? 44 : Math.min(44, 30 + (Math.max(1, effRank) - 1) * 3.5);
        const coneDeg = Math.min(54, baseConeDeg * (isCrimsonVar ? 1.14 : 1.0));
        const coneRad = (coneDeg * Math.PI) / 180;
        const tanHalfCone = Math.tan(coneRad * 0.5);
        const whipWidthArea = Math.min(2.2, 1 + (areaMult - 1) * 0.55);
        const widthBoost = (variant === 'whip_blood' ? 1.14 : 1.0) * (isCrimsonVar ? 1.12 : 1.0) * whipWidthArea;
        // Disciplined razor width so max-level lashes remain razor-sharp and readable while still scaling with Amplitude
        const visualWidth = Math.min(
          18.5,
          Math.max(3.6, 2 * tanHalfCone * lashLen * 0.44) *
            widthBoost
        );

        // Full automatic targeting onto nearest enemy or densest cluster (no directional aiming!)
        const primaryAng = this.pickAutoTargetAngle(ox, oz, Math.max(22, lashLen + 4), oHeading);
        const angles = this.whipAnglesScratch;
        angles.length = 0;
        if (variant === 'whip_tempest') {
          this.whipTempestToggle = !this.whipTempestToggle;
          if (this.whipTempestToggle) {
            angles.push(
              primaryAng,
              primaryAng + Math.PI * 0.25,
              primaryAng + Math.PI * 0.75,
              primaryAng - Math.PI * 0.75,
              primaryAng - Math.PI * 0.25
            );
          } else {
            angles.push(
              primaryAng,
              primaryAng + Math.PI * 0.5,
              primaryAng + Math.PI,
              primaryAng - Math.PI * 0.5
            );
          }
          if (this.rings.length < 48) {
            this.rings.push({
              id: this.nextId++,
              x: ox,
              z: oz,
              radius: 0.5,
              maxRadius: lashLen * 0.62,
              life: 0.24,
              maxLife: 0.24,
              tone: 'brass',
            });
          }
        } else if (isCycloneVar) {
          const secondAng = this.pickAutoTargetAngle(ox, oz, Math.max(22, lashLen + 4), primaryAng + Math.PI, primaryAng);
          this.whipTempestToggle = !this.whipTempestToggle;
          const sideOff = this.whipTempestToggle ? Math.PI * 0.5 : -Math.PI * 0.5;
          angles.push(primaryAng, secondAng, primaryAng + sideOff);
        } else if (variant === 'whip_blood' || isAwakened || effRank >= 3) {
          const secondAng = this.pickAutoTargetAngle(ox, oz, Math.max(22, lashLen + 4), primaryAng + Math.PI, primaryAng);
          angles.push(primaryAng, secondAng);
        } else {
          angles.push(primaryAng);
        }

        let totalHits = 0;
        const earlyWhipSmooth =
          !isAwakened && !variant && rank <= 2 ? (rank === 1 ? 0.84 : 0.91) : 1.0;
        const whipDmg =
          baseDmg *
          1.3 *
          1.33 *
          earlyWhipSmooth *
          (isCrimsonVar ? 1.2 : 1.0) *
          (variant === 'whip_blood'
            ? 1.42
            : variant === 'whip_fracture'
              ? 1.38
              : variant === 'whip_tempest'
                ? 1.32
                : 1.26);

        if (!isClone) gameAudio.playWhip();
        for (let aIdx = 0; aIdx < angles.length; aIdx++) {
          const ang = angles[aIdx];
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const sideX = -sinA;
          const sideZ = cosA;
          const sweepSign = (aIdx & 1) === 0 ? 1 : -1;
          const hitCooldownMap = this.acquireCooldownMap();

          const midX = ox + cosA * (lashLen * 0.5);
          const midZ = oz + sinA * (lashLen * 0.5);
          const maxConeHalfW = tanHalfCone * lashLen * Math.min(2.4, widthBoost);
          const candidates = this.grid.queryRadius(
            midX,
            midZ,
            lashLen * 0.58 + maxConeHalfW + 1.5,
            this.queryBuf
          );
          for (let k = 0; k < candidates.length; k++) {
            const e = candidates[k];
            const rx = e.x - ox;
            const rz = e.z - oz;
            const along = rx * cosA + rz * sinA;
            if (along < -0.4 || along > lashLen + e.radius) continue;
            const across = Math.abs(rx * sideX + rz * sideZ);
            const coneHalfW =
              Math.max(1.25, tanHalfCone * Math.max(0.95, along)) * Math.min(2.4, widthBoost);
            if (across <= coneHalfW + e.radius) {
              totalHits++;
              hitCooldownMap.set(e.id, 0.34);
              const forceCrit =
                (variant === 'whip_blood' && this.rng() < 0.35) ||
                (isCrimsonVar && this.rng() < 0.2);
              this.damageEnemy(e, forceCrit ? whipDmg * 1.45 : whipDmg, forceCrit);
              if (!this.isEnemyHeavy(e)) {
                e.x += cosA * 1.45;
                e.z += sinA * 1.45;
              }
            }
          }

          this.whipSlashes.push({
            id: this.nextId++,
            x: ox,
            z: oz,
            angle: ang,
            length: lashLen,
            width: visualWidth,
            life: 0.44,
            maxLife: 0.44,
            isBlood: variant === 'whip_blood' || isCrimsonVar,
            isAwakened,
            isEcho: isEcho || isClone,
            sweepSign,
            coneRad,
            followPlayer: !isClone,
            damagePerTick: whipDmg * 0.48,
            tickTimer: 0.13,
            hitEnemyCooldowns: hitCooldownMap,
          });
          if (!isClone) {
            const apexX = ox + cosA * (lashLen * 0.88);
            const apexZ = oz + sinA * (lashLen * 0.88);
            this.spawnShards(
              apexX,
              0.92,
              apexZ,
              variant === 'whip_blood' || isCrimsonVar ? 'vermilion' : 'gold',
              4,
              0.52
            );
          }

          // Fine razor ground slash etched onto the arena floor on every whip snap (persistent burning rift on whip_fracture)
          if (!isClone && (variant === 'whip_fracture' || aIdx < 2)) {
            let activeScars = 0;
            let oldestScarIdx = -1;
            for (let zi = 0; zi < this.zones.length; zi++) {
              if (this.zones[zi].kind === 'whip_scar') {
                if (oldestScarIdx === -1) oldestScarIdx = zi;
                activeScars++;
              }
            }
            const maxScars = variant === 'whip_fracture' ? 10 : 6;
            if (activeScars >= maxScars && oldestScarIdx !== -1) {
              this.zones.copyWithin(oldestScarIdx, oldestScarIdx + 1);
              this.zones.pop();
            }
            const isFractureUlt = variant === 'whip_fracture';
            this.zones.push({
              id: this.nextId++,
              kind: 'whip_scar',
              x: ox,
              z: oz,
              tx: cosA,
              tz: sinA,
              dirAngle: ang,
              length: lashLen,
              width: Math.min(10.0, visualWidth * (isFractureUlt ? 1.15 : 0.78)),
              sweepSign,
              radius: lashLen * 0.54,
              damagePerTick: isFractureUlt ? baseDmg * 0.88 : 0,
              life: isFractureUlt ? 4.5 : 1.95,
              maxLife: isFractureUlt ? 4.5 : 1.95,
              tickTimer: 0.15,
              isAwakened: isFractureUlt,
              variant: isFractureUlt ? 'whip_fracture' : undefined,
            });
          }
        }

        if (variant === 'whip_blood' && !isClone && totalHits >= 3 && this.hp > 0 && this.hp < this.maxHp) {
          this.hp = Math.min(this.maxHp, this.hp + 0.6);
        }
        if (!isClone) gameAudio.playHit(false);
        return isClone ? cd : true;
      }

      case 'trail': {
        // Sillage (Ruban Optique): distance-based connected prism ribbon + Closed-Loop "Polygone Scellé" + 3 ultimates
        const isScorchVar = branch === 'trail_var_scorch';
        const isRibbonVar = branch === 'trail_var_ribbon';

        if (!isClone && !isEcho) {
          const minStepDist = isRibbonVar ? 1.35 : 1.5;
          if (this.hasTrailAnchor && (Math.hypot(ox-this.lastTrailX,oz-this.lastTrailZ)>8.5 ||
            !this.zones.some(z=>z.kind==='trail_tile' && !z.isVisualOnly))) {
            this.hasTrailAnchor = this.hasTrailLeftAnchor = this.hasTrailRightAnchor = false;
            this.hasTrailMirrorCross = false;
            this.trailMirrorPeakL = this.trailMirrorPeakR = null;
          }
          if (this.hasTrailAnchor) {
            const movedDist = Math.hypot(ox - this.lastTrailX, oz - this.lastTrailZ);
            if (movedDist < minStepDist) {
              setCd(0.14);
              return false;
            }
          }
        }

        const cd = isRibbonVar ? 0.14 : 0.16;
        setCd(cd);
        // Each footstep ribbon unfolds over 1.0s and scales LENGTH (duration & cap) with upgrades instead of widening the ribbon
        const baseLife = variant === 'trail_inferno' ? 5.0 : isRibbonVar ? 4.8 : 4.5;
        const rankLengthMult = 1 + Math.max(0, effRank - 1) * 0.18 + (isAwakened ? 0.18 : 0);
        const areaLengthMult = Math.max(1.0, Math.min(2.8, areaMult));
        const scorchLengthMult = isScorchVar ? 1.35 : 1.0;
        const life = baseLife * rankLengthMult * areaLengthMult * scorchLengthMult;
        const tileR = variant === 'trail_inferno' ? 2.05 : 1.75;
        const tickDmg =
          baseDmg *
          (variant === 'trail_inferno'
            ? 1.38
            : variant === 'trail_mirror'
              ? 1.44
              : variant === 'trail_detonate'
                ? 1.48
                : 1.25) *
          (isScorchVar ? 1.18 : 1.0);

        const prevAnchorX = this.hasTrailAnchor && !isClone ? this.lastTrailX : ox - Math.cos(oHeading) * 1.5;
        const prevAnchorZ = this.hasTrailAnchor && !isClone ? this.lastTrailZ : oz - Math.sin(oHeading) * 1.5;
        const segDx = ox - prevAnchorX;
        const segDz = oz - prevAnchorZ;
        const segLen = Math.hypot(segDx, segDz) || 1;
        const txDir = segDx / segLen;
        const tzDir = segDz / segLen;
        const perpX = -tzDir;
        const perpZ = txDir;
        const prevTxDir = this.hasTrailAnchor ? this.lastTrailDirX : txDir;
        const prevTzDir = this.hasTrailAnchor ? this.lastTrailDirZ : tzDir;
        if (!isClone && !isEcho) {
          this.lastTrailDirX = txDir;
          this.lastTrailDirZ = tzDir;
          // Fouet de Tension (trail_detonate): sharp turns snap taut ribbon threads inward
          if (variant === 'trail_detonate' && this.hasTrailAnchor && this.trailSnapCooldown <= 0) {
            const turnDot = prevTxDir * txDir + prevTzDir * tzDir;
            if (turnDot < 0.28) {
              this.triggerTrailTensionSnap(ox, oz, tickDmg);
            }
          }
        }

        // Enforce cap of 170 active trail_tile segments so longer upgraded trails never clip early
        let trailCount = 0;
        let oldestTrailIdx = -1;
        for (let z = 0; z < this.zones.length; z++) {
          if (this.zones[z].kind === 'trail_tile') {
            if (oldestTrailIdx === -1) oldestTrailIdx = z;
            trailCount++;
          }
        }
        if (trailCount >= 170 && oldestTrailIdx !== -1) {
          this.zones.copyWithin(oldestTrailIdx, oldestTrailIdx + 1);
          this.zones.pop();
        }

        const newSeq = !isClone && !isEcho ? ++this.trailSeqCounter : undefined;
        const newX = ox;
        const newZ = oz;
        const faultSegLen = segLen <= 8.5 ? Math.max(1.8, segLen) : 2.85;
        const turnCross = prevTxDir * tzDir - prevTzDir * txDir;

        if (variant === 'trail_mirror') {
          // Tissage Symétrique: counter-weaving dual ribbons crossing every 4 steps
          const weaveStep = 0.8;
          const weavePhase = (newSeq ?? 0) * weaveStep;
          const prevWeavePhase = ((newSeq ?? 1) - 1) * weaveStep;
          const prevSin = Math.sin(prevWeavePhase);
          const curSin = Math.sin(weavePhase);
          const weaveLat = curSin * 2.45;
          for (let sign = -1; sign <= 1; sign += 2) {
            const lat = weaveLat * sign;
            const curAnchorX =
              sign === -1
                ? this.hasTrailLeftAnchor
                  ? this.lastTrailLeftX
                  : prevAnchorX + perpX * lat
                : this.hasTrailRightAnchor
                  ? this.lastTrailRightX
                  : prevAnchorX + perpX * lat;
            const curAnchorZ =
              sign === -1
                ? this.hasTrailLeftAnchor
                  ? this.lastTrailLeftZ
                  : prevAnchorZ + perpZ * lat
                : this.hasTrailRightAnchor
                  ? this.lastTrailRightZ
                  : prevAnchorZ + perpZ * lat;
            const segX1 = newX + perpX * lat;
            const segZ1 = newZ + perpZ * lat;
            const thisSegLen = Math.hypot(segX1 - curAnchorX, segZ1 - curAnchorZ) || faultSegLen;

            this.zones.push({
              id: this.nextId++,
              kind: 'trail_tile',
              x: (curAnchorX + segX1) * 0.5,
              z: (curAnchorZ + segZ1) * 0.5,
              tx: txDir,
              tz: tzDir,
              prevTx: prevTxDir,
              prevTz: prevTzDir,
              x0: curAnchorX,
              z0: curAnchorZ,
              x1: segX1,
              z1: segZ1,
              sideSign: sign,
              radius: tileR,
              beamLen: thisSegLen,
              damagePerTick: tickDmg,
              life,
              maxLife: life,
              tickTimer: 0.12,
              isAwakened,
              variant,
              weaponBranch: branch,
              seqIndex: sign === 1 ? newSeq : undefined,
              ribbonStep: newSeq,
            });

            if (!isClone && !isEcho) {
              if (sign === -1) {
                this.lastTrailLeftX = segX1;
                this.lastTrailLeftZ = segZ1;
                this.hasTrailLeftAnchor = true;
              } else {
                this.lastTrailRightX = segX1;
                this.lastTrailRightZ = segZ1;
                this.hasTrailRightAnchor = true;
              }
            }
          }

          if (!isClone && !isEcho && newSeq !== undefined) {
            if (!this.hasTrailMirrorCross) {
              this.trailMirrorLastCrossX = prevAnchorX;
              this.trailMirrorLastCrossZ = prevAnchorZ;
              this.hasTrailMirrorCross = true;
            }
            const absLat = Math.abs(weaveLat);
            if (!this.trailMirrorPeakL || absLat > 1.2) {
              const spread = Math.max(1.2, absLat);
              this.trailMirrorPeakL = { x: newX - perpX * spread, z: newZ - perpZ * spread };
              this.trailMirrorPeakR = { x: newX + perpX * spread, z: newZ + perpZ * spread };
            }
            // Automatic crossing node detonation + sealed micro-lozenge when counter-ribbons intersect
            if (newSeq > 1 && prevSin * curSin <= 0) {
              const nodeR = tileR * 1.28;
              const nodeHits = this.grid.queryRadius(newX, newZ, nodeR, this.splashBuf);
              for (let k = 0; k < nodeHits.length; k++) {
                const en = nodeHits[k];
                this.damageEnemy(en, tickDmg * 3.8, true);
                en.stunTimer = Math.max(en.stunTimer ?? 0, 0.45);
                en.fractureDebuffTimer = Math.max(en.fractureDebuffTimer ?? 0, 2.5);
              }
              this.rings.push({
                id: this.nextId++,
                x: newX,
                z: newZ,
                radius: 0.28,
                maxRadius: nodeR,
                life: 0.34,
                maxLife: 0.34,
                tone: 'player',
                showSphere: true,
              });
              this.spawnShards(newX, 0.32, newZ, 'glitch_light', 6, 0.85);
              if (this.hasTrailMirrorCross && this.trailMirrorPeakL && this.trailMirrorPeakR) {
                const polyPts = [
                  { x: this.trailMirrorLastCrossX, z: this.trailMirrorLastCrossZ },
                  this.trailMirrorPeakL,
                  { x: newX, z: newZ },
                  this.trailMirrorPeakR,
                ];
                this.zones.push({
                  id: this.nextId++,
                  kind: 'trail_polygon_flash',
                  x: (this.trailMirrorLastCrossX + newX) * 0.5,
                  z: (this.trailMirrorLastCrossZ + newZ) * 0.5,
                  tx: newX,
                  tz: newZ,
                  radius: nodeR,
                  damagePerTick: 0,
                  life: 0.58,
                  maxLife: 0.58,
                  tickTimer: 99,
                  isAwakened,
                  variant,
                  weaponBranch: branch,
                  polygonPoints: polyPts,
                });
              }
              this.trailMirrorLastCrossX = newX;
              this.trailMirrorLastCrossZ = newZ;
              this.hasTrailMirrorCross = true;
              this.trailMirrorPeakL = null;
              this.trailMirrorPeakR = null;
            }
          }
        } else if (isRibbonVar) {
          const baseLat = 1.5;
          // Double sillage braids/interlaces gently in turns and across consecutive steps
          const braidOffset = Math.sin((newSeq ?? 0) * 0.85) * 0.42 + Math.max(-0.85, Math.min(0.85, turnCross * 1.4));
          for (let sign = -1; sign <= 1; sign += 2) {
            const lat = baseLat * sign + braidOffset * (sign === 1 ? -0.55 : 0.55);
            const curAnchorX = sign === -1 ? (this.hasTrailLeftAnchor ? this.lastTrailLeftX : prevAnchorX + perpX * lat) : (this.hasTrailRightAnchor ? this.lastTrailRightX : prevAnchorX + perpX * lat);
            const curAnchorZ = sign === -1 ? (this.hasTrailLeftAnchor ? this.lastTrailLeftZ : prevAnchorZ + perpZ * lat) : (this.hasTrailRightAnchor ? this.lastTrailRightZ : prevAnchorZ + perpZ * lat);
            const segX1 = newX + perpX * lat;
            const segZ1 = newZ + perpZ * lat;
            const thisSegLen = Math.hypot(segX1 - curAnchorX, segZ1 - curAnchorZ) || faultSegLen;

            this.zones.push({
              id: this.nextId++,
              kind: 'trail_tile',
              x: (curAnchorX + segX1) * 0.5,
              z: (curAnchorZ + segZ1) * 0.5,
              tx: txDir,
              tz: tzDir,
              prevTx: prevTxDir,
              prevTz: prevTzDir,
              x0: curAnchorX,
              z0: curAnchorZ,
              x1: segX1,
              z1: segZ1,
              sideSign: sign,
              radius: tileR,
              beamLen: thisSegLen,
              damagePerTick: tickDmg,
              life,
              maxLife: life,
              tickTimer: 0.12,
              isAwakened,
              variant,
              weaponBranch: branch,
              seqIndex: sign === 1 ? newSeq : undefined,
              ribbonStep: newSeq,
            });

            if (!isClone && !isEcho) {
              if (sign === -1) {
                this.lastTrailLeftX = segX1;
                this.lastTrailLeftZ = segZ1;
                this.hasTrailLeftAnchor = true;
              } else {
                this.lastTrailRightX = segX1;
                this.lastTrailRightZ = segZ1;
                this.hasTrailRightAnchor = true;
              }
            }
          }
        } else {
          this.zones.push({
            id: this.nextId++,
            kind: 'trail_tile',
            x: (prevAnchorX + newX) * 0.5,
            z: (prevAnchorZ + newZ) * 0.5,
            tx: txDir,
            tz: tzDir,
            prevTx: prevTxDir,
            prevTz: prevTzDir,
            x0: prevAnchorX,
            z0: prevAnchorZ,
            x1: newX,
            z1: newZ,
            sideSign: 0,
            radius: tileR,
            beamLen: faultSegLen,
            damagePerTick: tickDmg,
            life,
            maxLife: life,
            tickTimer: 0.12,
            isAwakened,
            variant,
            weaponBranch: branch,
            seqIndex: newSeq,
          });
          if (!isClone && !isEcho) gameAudio.playTrailDeploy();
        }

        // Closed-Loop "Polygone Scellé" detection: O(N) segment intersection check against active chain!
        if (!isClone && !isEcho && this.hasTrailAnchor && newSeq !== undefined) {
          const chain: ActiveZone[] = [];
          for (let zi = 0; zi < this.zones.length; zi++) {
            const zz = this.zones[zi];
            if (zz.kind === 'trail_tile' && zz.seqIndex !== undefined && zz.seqIndex < newSeq) {
              chain.push(zz);
            }
          }
          if (chain.length >= 5) {
            chain.sort((a, b) => (a.seqIndex ?? 0) - (b.seqIndex ?? 0));
            const ax = prevAnchorX;
            const az = prevAnchorZ;
            const bx = newX;
            const bz = newZ;
            const rX = bx - ax;
            const rZ = bz - az;
            let hitChainIdx = -1;
            let ix = newX;
            let iz = newZ;
            // Check against older edges with at least 4 intervening vertices so tiny zigzags never false-trigger
            for (let ci = 0; ci < chain.length - 4; ci++) {
              const c1 = chain[ci];
              const c2 = chain[ci + 1];
              if ((c2.seqIndex ?? 0) - (c1.seqIndex ?? 0) > 2) continue;
              const cx = c1.x;
              const cz = c1.z;
              const sX = c2.x - cx;
              const sZ = c2.z - cz;
              const denom = rX * sZ - rZ * sX;
              if (Math.abs(denom) < 1e-4) continue;
              const qpx = cx - ax;
              const qpz = cz - az;
              const t = (qpx * sZ - qpz * sX) / denom;
              const u = (qpx * rZ - qpz * rX) / denom;
              if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
                hitChainIdx = ci + 1;
                ix = ax + t * rX;
                iz = az + t * rZ;
                break;
              }
            }

            if (hitChainIdx !== -1) {
              const polyPts: Array<{ x: number; z: number }> = [{ x: ix, z: iz }];
              let minX = ix;
              let maxX = ix;
              let minZ = iz;
              let maxZ = iz;
              let sumX = ix;
              let sumZ = iz;
              for (let pi = hitChainIdx; pi < chain.length; pi++) {
                const pt = chain[pi];
                polyPts.push({ x: pt.x, z: pt.z });
                if (pt.x < minX) minX = pt.x;
                if (pt.x > maxX) maxX = pt.x;
                if (pt.z < minZ) minZ = pt.z;
                if (pt.z > maxZ) maxZ = pt.z;
                sumX += pt.x;
                sumZ += pt.z;
              }
              const polyCount = polyPts.length;
              if (polyCount >= 4) {
                const centX = sumX / polyCount;
                const centZ = sumZ / polyCount;
                const boundR = Math.max(3.5, Math.hypot(maxX - minX, maxZ - minZ) * 0.56);
                const isCageUlt = variant === 'trail_inferno';
                const polyDmg = isCageUlt
                  ? tickDmg * (6.0 + Math.min(8, polyCount * 0.30))
                  : tickDmg * (variant === 'trail_detonate' ? 5.0 : 4.2);
                const cand = this.grid.queryRadius(centX, centZ, boundR + 1.5, this.splashBuf);
                for (let k = 0; k < cand.length; k++) {
                  const e = cand[k];
                  if (e.x < minX - e.radius || e.x > maxX + e.radius || e.z < minZ - e.radius || e.z > maxZ + e.radius) {
                    continue;
                  }
                  // Ray-casting point-in-polygon test
                  let inside = false;
                  for (let vi = 0, vj = polyCount - 1; vi < polyCount; vj = vi++) {
                    const xi = polyPts[vi].x;
                    const zi = polyPts[vi].z;
                    const xj = polyPts[vj].x;
                    const zj = polyPts[vj].z;
                    const intersect =
                      zi > e.z !== zj > e.z &&
                      e.x < ((xj - xi) * (e.z - zi)) / (zj - zi + 1e-6) + xi;
                    if (intersect) inside = !inside;
                  }
                  if (inside) {
                    this.damageEnemy(e, isCageUlt ? polyDmg * 0.35 : polyDmg, true);
                    e.stunTimer = Math.max(e.stunTimer ?? 0, isCageUlt ? 0.75 : 0.65);
                    e.fractureDebuffTimer = Math.max(e.fractureDebuffTimer ?? 0, 3.0);
                  }
                }

                // Visual floor prism slab (or 2.5s persistent Crystal Cage for trail_inferno)
                this.zones.push({
                  id: this.nextId++,
                  kind: 'trail_polygon_flash',
                  x: centX,
                  z: centZ,
                  tx: centX,
                  tz: centZ,
                  radius: boundR,
                  damagePerTick: isCageUlt ? polyDmg : 0,
                  life: isCageUlt ? 2.5 : 0.72,
                  maxLife: isCageUlt ? 2.5 : 0.72,
                  tickTimer: isCageUlt ? 0.32 : 99,
                  isAwakened,
                  variant,
                  weaponBranch: branch,
                  polygonPoints: polyPts,
                });
                this.rings.push({
                  id: this.nextId++,
                  x: centX,
                  z: centZ,
                  radius: 0.6,
                  maxRadius: boundR * 1.08,
                  life: isCageUlt ? 0.48 : 0.36,
                  maxLife: isCageUlt ? 0.48 : 0.36,
                  tone: 'player',
                  showSphere: true,
                });
                this.spawnShards(centX, 0.45, centZ, 'glitch_light', isCageUlt ? 14 : 10, 1.0);
                this.screenShake = Math.max(this.screenShake, 3.2);
                this.distortionPulse = Math.max(this.distortionPulse, 0.72);
                gameAudio.playTrailLoopSeal();

                // Reset seqIndex of consumed chain tiles so the same loop doesn't double-trigger
                for (let pi = hitChainIdx; pi < chain.length; pi++) {
                  chain[pi].seqIndex = undefined;
                }
              }
            }
          }
        }

        if (!isClone && !isEcho) {
          this.lastTrailX = ox;
          this.lastTrailZ = oz;
          this.hasTrailAnchor = true;
        }
        return isClone ? cd : true;
      }

      case 'star_boomerang': {
        const frenzyBypass = this.frenzyTimer > 0;
        if (
          !frenzyBypass &&
          !isClone &&
          !isEcho &&
          (this.starLock > 1e-8 ||
            this.projectiles.some(
              (p) => p.kind === 'star_boomerang' && !p.isEcho && !p.isVisualOnly && p.life > 0
            ))
        ) {
          return false;
        }
        const isSplitVar = branch === 'boomerang_var_split';
        const isNovaVar = branch === 'boomerang_var_nova';
        const baseCd =
          variant === 'boomerang_prism'
            ? 0.76
            : isAwakened
              ? 0.82
              : Math.max(0.84, 1.38 - effRank * 0.12);
        const cd = Math.max(0.68, baseCd * (isSplitVar ? 0.85 : 1.0));
        setCd(cd);
        const count = resolveV4ProjCount(
          (isAwakened ? 4 : effRank >= 3 ? 3 : 2) +
            (isSplitVar ? 1 : 0) +
            mastery.bonusProjectiles
        );
        // Speed buffed +33%: 16.58 * 1.33 = 22.05
        const starSpeed = 22.05 * (1 + mastery.speedBonus);
        const starLife = 43.2 / (22.05 * 0.55);
        const starDmg =
          baseDmg *
          0.67 *
          1.15 *
          (variant === 'boomerang_stellar'
            ? 2.75
            : variant === 'boomerang_prism'
              ? 2.42
              : 2.05) *
          (isNovaVar ? 1.24 : 1.0);
        const starRadius =
          (1.58 + (variant === 'boomerang_stellar' ? 0.9 : 0)) *
          (isNovaVar ? 1.28 : 1.0) *
          Math.min(2.6, areaMult);

        // Aim range increased by 66%: 26 * 1.66 = 43.2 — assign each shuriken its own distinct enemy target
        const candidates = this.grid
          .queryRadius(ox, oz, 43.2, this.splashBuf)
          .filter((en) => en.hp > 0)
          .sort((a, b) => {
            const da = (a.x - ox) * (a.x - ox) + (a.z - oz) * (a.z - oz);
            const db = (b.x - ox) * (b.x - ox) + (b.z - oz) * (b.z - oz);
            return da - db;
          });
        const spread = count > 1 ? 0.28 : 0;
        const startAng = oHeading - ((count - 1) * spread) / 2;

        for (let i = 0; i < count; i++) {
          const picked = candidates.length > 0 ? candidates[i % candidates.length] : undefined;
          const ang = picked
            ? Math.atan2(picked.z - oz, picked.x - ox)
            : startAng + i * spread;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'star_boomerang',
            x: ox,
            z: oz,
            y: 0.9,
            vx: Math.cos(ang) * starSpeed,
            vy: 0,
            vz: Math.sin(ang) * starSpeed,
            radius: starRadius,
            damage: starDmg,
            pierce: 1 + mastery.bonusPierce,
            bouncesLeft: 0,
            life: starLife,
            maxLife: starLife,
            spin: this.rng() * Math.PI * 2,
            isAwakened,
            variant,
            isEcho: isEcho || isClone,
            hitIds: this.acquireHitSet(),
            outgoing: true,
            originX: ox,
            originZ: oz,
            homingTargetId: picked?.id,
            spinMult: 1,
            returnDamageMult: isNovaVar ? 1.28 : 1.12,
            subTickTimer: 0,
            returnSpd: starSpeed,
          });
        }
        if (!isClone) gameAudio.playChakramThrow();
        return isClone ? cd : true;
      }

      case 'tesseract_mines': {
        const singRMult = branch === 'mine_var_singularity' ? 1.22 : 1.0;
        const cd = mineCooldown(effRank,isAwakened,variant === 'mine_cluster');
        setCd(cd);
        const count = resolveV4ProjCount(
          mineCount(rank, branch === 'mine_var_saturation', variant === 'mine_cluster') + mastery.bonusProjectiles
        );
        const blastR =
          (4.5 + effRank * 0.58 + (variant === 'mine_supernova' ? 3.0 : 0)) *
          (variant === 'mine_cluster' ? 1.06 : 1.0) *
          singRMult *
          Math.min(2.6, areaMult);
        const mineDmg =
          baseDmg *
          (variant === 'mine_supernova'
            ? 3.65
            : variant === 'mine_stasis'
              ? 3.65
              : variant === 'mine_relay'
                ? 3.45
                : variant === 'mine_cluster'
                  ? 3.55
                  : 3.45);
        const armDur = 0.40;
        // Lay behind movement, or under the player at rest. No enemy targeting.
        for (let i=0; i<count; i++) {
          const angle = oHeading + Math.PI + i * 2 * Math.PI / count;
          const distance = count === 1 ? (this.hasActiveMoveInput ? 1.4 : 0) : 2.6;
          const pos = constrainToArena(this.config.arenaId, ox+Math.cos(angle)*distance,
            oz+Math.sin(angle)*distance,ox,oz,0.55,this.arenaSeed,this.arenaConstrainScratch);
          const mx = pos.x, mz = pos.z;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'tesseract_mine',
            x: mx,
            z: mz,
            y: 0.55,
            vx: 0,
            vy: 0,
            vz: 0,
            radius: blastR,
            damage: mineDmg,
            pierce: 1,
            bouncesLeft: 0,
            life: 5.0,
            maxLife: 5.0,
            spin: this.rng() * Math.PI * 2,
            isAwakened,
            variant,
            isEcho: isEcho || isClone,
            hitIds: this.acquireHitSet(),
            armed: false,
            armTimer: armDur,
          });
        }
        if (!isClone) gameAudio.playMineDrop();
        return isClone ? cd : true;
      }

      case 'diapason': {
        const cd = isAwakened ? 1.55 : Math.max(1.65, 2.55 - (effRank - 1) * 0.22);
        const nullExtraTarget = branch === 'diapason_var_null' ? 1 : 0;
        const targetCount =
          (variant === 'diapason_chord'
            ? 3
            : variant === 'diapason_crescendo'
              ? 4
              : isAwakened
                ? 3
                : effRank >= 2
                  ? 2
                  : 1) + nullExtraTarget;
        const diapasonArea = Math.min(2.4, areaMult);
        const near = this.grid.queryRadius(ox, oz, 26 * Math.min(2.0, areaMult), this.queryBuf);
        if (near.length === 0) {
          setCd(0.25);
          return isClone ? 0.35 : false;
        }
        setCd(cd);

        this.laserPickedIds.clear();
        this.laserLockedScratch.length = 0;
        for (let n = 0; n < targetCount; n++) {
          let best: Enemy | null = null;
          let bestScore = Infinity;
          for (let i = 0; i < near.length; i++) {
            const e = near[i];
            if (e.hp <= 0 || this.laserPickedIds.has(e.id)) continue;
            const dSq = (e.x - ox) * (e.x - ox) + (e.z - oz) * (e.z - oz);
            const penalty = e.resonanceTimer && e.resonanceTimer > 0 ? 1800 : 0;
            if (dSq + penalty < bestScore) {
              bestScore = dSq + penalty;
              best = e;
            }
          }
          if (!best) break;
          this.laserPickedIds.add(best.id);
          this.laserLockedScratch.push(best);
        }

        const chordGroup = variant === 'diapason_chord' ? ++this.diapasonChordGroupSeq : undefined;
        const markDur = 4.6 + effRank * 0.45 + (isAwakened ? 0.8 : 0);
        const pulseDmg = baseDmg * 1.2;
        for (let i = 0; i < this.laserLockedScratch.length; i++) {
          const tgt = this.laserLockedScratch[i];
          tgt.resonanceTimer = markDur;
          tgt.resonanceMaxTimer = markDur;
          tgt.resonanceTickTimer = 0.22;
          tgt.resonanceDamage = pulseDmg;
          tgt.resonanceStacks = tgt.resonanceStacks ?? 0;
          tgt.resonanceVariant = variant;
          if (chordGroup !== undefined) tgt.resonanceGroupId = chordGroup;

          this.damageEnemy(tgt, baseDmg * 1.5, false);
          this.beams.push({
            id: this.nextId++,
            x1: ox,
            z1: oz,
            y1: 1.3,
            x2: tgt.x,
            z2: tgt.z,
            y2: 1.0,
            width: 0.24 * diapasonArea,
            life: 0.22,
            maxLife: 0.22,
            kind: 'resonance_link',
            isUlt: isAwakened,
            isEcho: isEcho || isClone,
          });
          this.rings.push({
            id: this.nextId++,
            x: tgt.x,
            z: tgt.z,
            radius: 0.4,
            maxRadius: 2.2 * diapasonArea,
            life: 0.28,
            maxLife: 0.28,
            tone: isEcho || isClone ? 'echo' : 'player',
            isEcho: isEcho || isClone,
          });
        }
        if (!isClone) gameAudio.playDiapasonChime(0);
        return isClone ? cd : true;
      }

      case 'guillotine': {
        const cd = getGuillotineCooldown(effRank, isAwakened, variant);
        setCd(cd);

        // Density-biased zone drop within 3..13.5m with ±2.5m random offset (keeps zone-drop feel, reduces whiffs)
        let focusX: number;
        let focusZ: number;
        const nearTargets = this.grid.queryRadius(ox, oz, 13.5, this.queryBuf);
        let bestCluster: Enemy | null = null;
        let bestScore = -1;
        const maxScan = Math.min(16, nearTargets.length);
        for (let ti = 0; ti < maxScan; ti++) {
          const cand = nearTargets[ti];
          if (cand.hp <= 0) continue;
          const cdx = cand.x - ox;
          const cdz = cand.z - oz;
          const cDist = Math.hypot(cdx, cdz);
          if (cDist < 2.2 || cDist > 13.5) continue;
          let score = 1;
          for (let tj = 0; tj < maxScan; tj++) {
            if (tj === ti) continue;
            const other = nearTargets[tj];
            if (other.hp <= 0) continue;
            const ndx = other.x - cand.x;
            const ndz = other.z - cand.z;
            if (ndx * ndx + ndz * ndz <= 25) score++;
          }
          if (score > bestScore) {
            bestScore = score;
            bestCluster = cand;
          }
        }
        if (bestCluster) {
          const rawX = bestCluster.x + (this.rng() - 0.5) * 5.0;
          const rawZ = bestCluster.z + (this.rng() - 0.5) * 5.0;
          const rdx = rawX - ox;
          const rdz = rawZ - oz;
          const rd = Math.hypot(rdx, rdz);
          if (rd < 3.0) {
            const ang = rd > 0.01 ? Math.atan2(rdz, rdx) : this.rng() * Math.PI * 2;
            focusX = ox + Math.cos(ang) * 3.0;
            focusZ = oz + Math.sin(ang) * 3.0;
          } else if (rd > 13.5) {
            focusX = ox + (rdx / rd) * 13.5;
            focusZ = oz + (rdz / rd) * 13.5;
          } else {
            focusX = rawX;
            focusZ = rawZ;
          }
        } else {
          const aim = this.resolveRandomZoneTarget(ox, oz, 3.0, 13.5);
          focusX = aim.x;
          focusZ = aim.z;
        }

        const frameVarR = branch === 'guillotine_var_frame' ? 1.22 : 1.0;
        const frameVarLock = branch === 'guillotine_var_frame' ? 0.82 : 1.0;
        // Grid already hits both axes. Cap base shape while letting Amplitude scale outward cleanly.
        const frameR = Math.min(
          (variant === 'guillotine_grid' ? 6.4 : 7.2) * 0.85 * Math.max(1, areaMult),
          (5.4 + effRank * 0.58 + (isAwakened ? 0.55 : 0)) * frameVarR * 0.85 * Math.min(2.5, areaMult)
        );
        const inFrame = this.grid.queryRadius(focusX, focusZ, frameR, this.queryBuf);
        const focusHasBoss = inFrame.some((c) => c.isBoss);
        const lockDur = 0.28 * frameVarLock * (focusHasBoss ? 1.0 : 0.78) / GUILLOTINE_ATTACK_SPEED;
        const frameVarDmg = branch === 'guillotine_var_frame' ? 1.26 : 1.0;
        const slashDmg =
          baseDmg *
          frameVarDmg *
          (variant === 'guillotine_grid' ? 3.95 : variant === 'guillotine_execute' ? 4.15 : 3.25);
        this.zones.push({
          id: this.nextId++,
          kind: 'guillotine_frame',
          x: focusX,
          z: focusZ,
          tx: focusX,
          tz: focusZ,
          radius: frameR,
          damagePerTick: slashDmg,
          life: lockDur + 0.36 / GUILLOTINE_ATTACK_SPEED,
          maxLife: lockDur + 0.36 / GUILLOTINE_ATTACK_SPEED,
          lockDuration: lockDur,
          tickTimer: 0,
          dirAngle: 0,
          isAwakened,
          variant,
          rank,
          snapped: false,
          isGrid: variant === 'guillotine_grid',
        });
        if (!isClone) gameAudio.playGuillotineLock();
        return isClone ? cd : true;
      }

      case 'prism_array': {
        // Prisme Réfracteur: deploys hovering iridescent octahedral prisms that emit targeted + rotating cutting beams,
        // pulse refraction shockwaves, link into lattices, AND refract allied projectiles into multi-ray chromatic bursts!
        const isNetVar = branch === 'prism_var_network';
        const isLensVar = branch === 'prism_var_lens';
        const cd = getPrismCooldown(effRank, isAwakened, variant);


        const maxPrisms =
          variant === 'prism_cathedral'
            ? 5
            : Math.min(5, (isAwakened ? 4 : effRank >= 3 ? 3 : 2) + (isNetVar ? 1 : 0));
        const prismLife = 8.1;
        const prismDmg =
          baseDmg *
          (variant === 'prism_singularity_beam'
            ? 1.46
            : variant === 'prism_supernova'
              ? 1.38
              : variant === 'prism_cathedral'
                ? 1.28
                : 1.04) *
          (isLensVar ? 1.22 : 1.0);

        // Never evict a charging crystal or a fading ground mark.
        let activePrisms = 0;
        for (const zone of this.zones) {
          if (zone.kind === 'prism_node' && !zone.isVisualOnly && zone.life > 4) activePrisms++;
        }
        if (activePrisms >= maxPrisms) {
          setCd(0.15);
          return isClone ? 0.15 : false;
        }
        const cPos = this.prismTarget(ox, oz, 24);
        if (!cPos) {
          if (!isClone && !isEcho) this.weaponCooldowns[id] = 0.15;
          return isClone ? 0.15 : false;
        }
        setCd(cd);
        const slotAng = Math.atan2(cPos.z - oz, cPos.x - ox);
        this.zones.push({
          id: this.nextId++,
          kind: 'prism_node',
          x: cPos.x,
          z: cPos.z,
          tx: cPos.x,
          tz: cPos.z,
          radius: (3.4 + effRank * 0.28) * Math.min(2.5, areaMult) * 0.65,
          damagePerTick: prismDmg,
          life: prismLife,
          maxLife: prismLife,
          tickTimer: 0.08,
          subTickTimer: 0.9,
          prismBeamAngle: slotAng,
          prismFlash: 0.0,
          sourceY: PRISM_SPAWN_HEIGHT,
          isAwakened,
          variant,
          rank,
        });
        this.rings.push({
          id: this.nextId++,
          x: cPos.x,
          z: cPos.z,
          radius: 0.35,
          maxRadius: 2.8,
          life: 0.28,
          maxLife: 0.28,
          tone: 'player',
        });
        if (!isClone) gameAudio.playPrismDescend();
        return isClone ? cd : true;
      }

      case 'hyperfold': {
        const cd = focusCooldown(rank);
        setCd(cd);
        this.focus.cast(ox, oz, oHeading, rank, baseDmg, areaMult, branch, variant, !isClone, false, this.rng);
        if (!isClone) gameAudio.playFocusCast();
        return isClone ? cd : true;
      }

      case 'solar_beam': {
        const cd = Math.max(5.4, 7.2 - (rank - 1) * 0.35);
        setCd(cd);
        const aimAngle = this.pickAutoTargetAngle(ox, oz, 28, oHeading);
        this.solarBeam.cast(ox, oz, aimAngle, rank, baseDmg, areaMult, branch, variant, !isClone);
        if (!isClone) gameAudio.playSolarFire();
        return isClone ? cd : true;
      }

      case 'kaleideod': {
        const cd = Math.max(3.2, 4.5 - (rank - 1) * 0.22);
        setCd(cd);
        this.kaleideod.cast(ox, oz, rank, baseDmg, areaMult, branch, variant, false, this.rng);
        if (!isClone) gameAudio.playKaleideodBlink();
        return isClone ? cd : true;
      }

      case 'barrier_3d': {
        const cd =
          branch === 'barrier_var_perimeter'
            ? Math.max(1.3, 2.1 - (rank - 1) * 0.16)
            : Math.max(1.6, 2.5 - (rank - 1) * 0.18);
        setCd(cd);
        const aimAngle = this.pickAutoTargetAngle(ox, oz, 22, oHeading);
        this.barrier3d.cast(ox, oz, aimAngle, rank, baseDmg, areaMult, branch, variant, false, 1 + mastery.durationBonus, this.rng);
        if (!isClone) {
          this.missionStructuresPlaced++;
          gameAudio.playBarrierRise();
        }
        return isClone ? cd : true;
      }

      default:
        return false;
    }
  }

  /**
   * Smart automatic targeting helper for Whip & Barrier:
   * scores nearest threats and local enemy clusters within reach (zero directional aim dependency).
   */
  private pickAutoTargetAngle(
    ox: number,
    oz: number,
    maxRange: number,
    fallbackAngle: number,
    excludeAngle?: number
  ): number {
    const near = this.grid.queryRadius(ox, oz, maxRange, this.queryBuf);
    if (near.length === 0) return fallbackAngle;

    let bestAngle = fallbackAngle;
    let bestScore = -Infinity;
    const sampleStep = Math.max(1, Math.floor(near.length / 24));
    for (let i = 0; i < near.length; i += sampleStep) {
      const cand = near[i];
      if (cand.hp <= 0) continue;
      const dx = cand.x - ox;
      const dz = cand.z - oz;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.05) continue;
      const ang = Math.atan2(dz, dx);

      let excludePenalty = 0;
      if (excludeAngle !== undefined) {
        let diff = ang - excludeAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < 0.85) excludePenalty = 8.0;
      }

      let clusterBonus = 0;
      for (let j = 0; j < near.length; j += sampleStep) {
        const o = near[j];
        if (o.id === cand.id) continue;
        const cdx = o.x - cand.x;
        const cdz = o.z - cand.z;
        if (cdx * cdx + cdz * cdz <= 28) {
          clusterBonus += o.isBoss ? 1.8 : o.isElite ? 1.1 : 0.55;
        }
      }
      const priority = cand.isBoss ? 2.4 : cand.isElite ? 1.3 : 0.0;
      const score = 18.0 / (dist + 2.8) + clusterBonus + priority - excludePenalty;
      if (score > bestScore) {
        bestScore = score;
        bestAngle = ang;
      }
    }
    return bestAngle;
  }

  private fireLaserSegment(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    beamHalfW: number,
    damage: number,
    allowMirrorSplit: boolean,
    normalReach = 36,
    overbeamShock = false,
    isEcho = false
  ): void {
    if (this.config.arenaId !== 'base') {
      const colRay = raycastArenaObstacles(
        this.config.arenaId,
        x1,
        z1,
        x2,
        z2,
        this.arenaSeed,
        0.08,
        this.columnRayScratch
      );
      if (colRay.hit) {
        x2 = colRay.x;
        z2 = colRay.z;
        this.spawnShards(x2, 0.95, z2, 'clay', 2, 0.55);
      }
    }

    this.beams.push({
      id: this.nextId++,
      x1,
      z1,
      x2,
      z2,
      width: beamHalfW * 2,
      life: 0.24,
      maxLife: 0.24,
      kind: 'laser',
      isEcho,
    });

    const dx = x2 - x1;
    const dz = z2 - z1;
    const lSq = dx * dx + dz * dz || 1;
    const baseAng = Math.atan2(dz, dx);
    let splitsSpawned = 0;
    const maxSplitsPerBeam = 5;
    let shocksSpawned = 0;

    for (let k = 0; k < this.enemies.length; k++) {
      const e = this.enemies[k];
      const t = Math.max(0, Math.min(1, ((e.x - x1) * dx + (e.z - z1) * dz) / lSq));
      const px = x1 + t * dx;
      const pz = z1 + t * dz;
      const hitR = e.radius + beamHalfW + 0.14;
      if ((e.x - px) * (e.x - px) + (e.z - pz) * (e.z - pz) <= hitR * hitR) {
        this.damageEnemy(e, damage, overbeamShock);
        if (overbeamShock && shocksSpawned < 5) {
          shocksSpawned++;
          const shockR = 2.8 * Math.max(0.85, Math.min(2.4, this.cachedFrameAreaMult));
          const shockHits = this.grid.queryRadius(e.x, e.z, shockR, this.splashBuf);
          for (let sh = 0; sh < shockHits.length; sh++) {
            if (shockHits[sh].id !== e.id) {
              this.damageEnemy(shockHits[sh], damage * 0.45, false, true);
            }
          }
          if (this.rings.length < 48) {
            this.rings.push({
              id: this.nextId++,
              x: e.x,
              z: e.z,
              radius: 0.35,
              maxRadius: shockR,
              life: 0.22,
              maxLife: 0.22,
              tone: isEcho ? 'echo' : 'brass',
              isEcho,
            });
          }
        }
        // Réseau Miroir: refracts up to 5 times per beam with -35% sub-beam reach & -38% sub-beam damage
        if (allowMirrorSplit && splitsSpawned < maxSplitsPerBeam) {
          splitsSpawned++;
          const subReach = normalReach * 0.65;
          for (const side of [-1, 1]) {
            const rAng = baseAng + side * (Math.PI * 0.42);
            this.fireLaserSegment(
              e.x,
              e.z,
              e.x + Math.cos(rAng) * subReach,
              e.z + Math.sin(rAng) * subReach,
              beamHalfW * 0.46,
              damage * 0.48,
              false,
              subReach,
              false,
              isEcho
            );
          }
        }
      }
    }
  }

  private updateProjectiles(
    dt: number,
    areaMult: number,
    reloadMult = 1,
    damageMult = this.cachedFrameDamageMult
  ): void {
    let writeIdx = 0;

    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      this.activeDamageWeapon =
        p.kind === 'lance'
          ? 'lance'
          : p.kind === 'familiar_bolt'
            ? this.minkowskiBoltIds.has(p.id)
              ? 'minkowski'
              : 'familiar'
            : p.kind === 'disc'
              ? 'disc'
              : p.kind === 'mortar_shell'
                ? 'mortar'
                : p.kind === 'scythe_wave'
                  ? 'scythe'
                  : p.kind === 'vortex_orb'
                    ? 'vortex'
                    : p.kind === 'star_boomerang'
                      ? 'star_boomerang'
                      : p.kind === 'tesseract_mine'
                        ? 'tesseract_mines'
                        : p.kind === 'focus_poly'
                          ? 'hyperfold'
                          : p.kind === 'cube_shard'
                            ? 'cube_volley'
                            : null;
      const isHostileProj =
        p.kind === 'enemy_orb' || p.kind === 'enemy_arrow' || p.kind === 'enemy_lob';
      p.life -= isHostileProj ? this.hostileDt(dt) : dt;
      // Stellated Shuriken must NEVER despawn on timer expiration while returning to player center!
      const isReturningStar =
        p.kind === 'star_boomerang' && !p.outgoing && !(p.orbitPhaseTimer && p.orbitPhaseTimer > 0);
      if (isReturningStar && !p.isVisualOnly) {
        if ((p.subTickTimer ?? 0) < 50.0) {
          p.life = Math.max(p.life, 0.35);
        }
      }
      if (p.life <= 0 && p.kind !== 'tesseract_mine') {
        this.releaseHitSet(p.hitIds);
        continue;
      }

      if (p.kind === 'mortar_shell') {
        p.y += p.vy * dt;
        // Citadel wall monoliths drop dead-straight without spinning so they lock cleanly into a wall
        if (p.variant !== 'mortar_citadel') {
          p.spin += dt * 4;
        }
        if (p.y <= 0.45) {
          if (p.isVisualOnly) {
            this.remoteImpact(p.x, p.z, p.radius);
            if (p.variant === 'mortar_barricade' || p.variant === 'mortar_citadel') {
              const wallLife = p.variant === 'mortar_citadel' ? 7.5 : 5.6;
              if (this.zones.length < 96) {
                this.zones.push({
                  id: this.nextId++,
                  kind: 'mortar_barrier',
                  x: p.x,
                  z: p.z,
                  tx: p.x,
                  tz: p.z,
                  dirAngle: p.variant === 'mortar_citadel' ? p.spin : p.spin * 0.18,
                  width: p.visualScale ?? 1.04,
                  radius: Math.max(2.6, p.radius * 0.88),
                  damagePerTick: 0,
                  life: wallLife,
                  maxLife: wallLife,
                  tickTimer: 99,
                  isAwakened: p.isAwakened,
                  isVisualOnly: true,
                  visualColorHex: p.visualColorHex,
                  variant: p.variant,
                });
              }
              this.spawnShards(p.x, 0.28, p.z, 'glitch_dark', 4, 0.85);
            } else if (p.variant === 'mortar_barrage' || p.variant === 'mortar_titan' || p.variant === 'mortar_rain') {
              const isTitan = p.variant === 'mortar_titan';
              if (this.zones.length < 96) {
                this.zones.push({
                  id: this.nextId++,
                  kind: 'mortar_crater',
                  x: p.x,
                  z: p.z,
                  tx: p.x,
                  tz: p.z,
                  radius: p.radius * (isTitan ? 0.98 : 0.88),
                  damagePerTick: 0,
                  life: isTitan ? 4.2 : 2.8,
                  maxLife: isTitan ? 4.2 : 2.8,
                  tickTimer: 99,
                  isAwakened: true,
                  isVisualOnly: true,
                  visualColorHex: p.visualColorHex,
                  variant: p.variant,
                });
              }
            } else if (this.shards.length < 180) {
              this.spawnShards(p.x, 0.35, p.z, 'gold', 3, 0.65);
            }
            this.releaseHitSet(p.hitIds);
            continue;
          }
          const hits = this.grid.queryRadius(p.x, p.z, p.radius, this.splashBuf);
          for (let k = 0; k < hits.length; k++) {
            this.damageEnemy(hits[k], p.damage, true);
          }
          if (p.variant === 'mortar_barricade' || p.variant === 'mortar_citadel') {
            const isCitadel = p.variant === 'mortar_citadel' || p.variant === 'mortar_barricade';
            const wallLife = p.variant === 'mortar_citadel' ? 7.5 : 5.6;
            const wallScale = p.visualScale ?? 1.04;
            this.zones.push({
              id: this.nextId++,
              kind: 'mortar_barrier',
              x: p.x,
              z: p.z,
              tx: p.x,
              tz: p.z,
              dirAngle: p.variant === 'mortar_citadel' ? p.spin : p.spin * 0.18,
              width: wallScale,
              radius: Math.max(2.6, p.radius * 0.88),
              damagePerTick: p.damage * (p.variant === 'mortar_barricade' ? 0.22 : 0.18),
              life: wallLife,
              maxLife: wallLife,
              tickTimer: 0.25,
              isAwakened: p.isAwakened,
              variant: p.variant,
            });
            // Crisp radial stone fracture debris around the planted monolith base
            this.spawnShards(p.x, 0.28, p.z, 'glitch_dark', isCitadel ? 6 : 4, 0.95);
          } else if (p.variant === 'mortar_barrage' || p.variant === 'mortar_titan' || p.variant === 'mortar_rain') {
            const isTitan = p.variant === 'mortar_titan';
            this.zones.push({
              id: this.nextId++,
              kind: 'mortar_crater',
              x: p.x,
              z: p.z,
              tx: p.x,
              tz: p.z,
              radius: p.radius * (isTitan ? 0.98 : 0.88),
              damagePerTick: p.damage * (isTitan ? 0.18 : 0.2),
              life: isTitan ? 4.2 : 2.8,
              maxLife: isTitan ? 4.2 : 2.8,
              tickTimer: 0.26,
              isAwakened: true,
              variant: p.variant,
            });
          } else {
            // Standard Mortar plants a physical 1.8s mini-pillar that blocks enemies then collapses in a shockwave!
            this.zones.push({
              id: this.nextId++,
              kind: 'mortar_barrier',
              x: p.x,
              z: p.z,
              tx: p.x,
              tz: p.z,
              dirAngle: p.spin * 0.18,
              width: (p.visualScale ?? 1.0) * 0.82,
              radius: p.radius * 0.62,
              damagePerTick: p.damage * 0.14,
              life: 1.8,
              maxLife: 1.8,
              tickTimer: 0.35,
              isAwakened: p.isAwakened,
            });
          }
          this.spawnExplosion3D(
            p.x,
            p.z,
            p.radius,
            p.variant === 'mortar_titan' ? 'super' : 'heavy',
            'player'
          );
          this.screenShake = Math.max(this.screenShake, p.variant === 'mortar_titan' ? 4.4 : 2.8);
          this.distortionPulse = Math.max(this.distortionPulse, 0.72);
          gameAudio.playMortarImpact(p.variant === 'mortar_titan');
          this.releaseHitSet(p.hitIds);
          continue;
        }
        this.projectiles[writeIdx++] = p;
        continue;
      }

      // Stationary spinning Vortex Saw mode for disc_spin
      if (p.kind === 'disc' && p.spinStationaryTimer && p.spinStationaryTimer > 0) {
        p.spinStationaryTimer -= dt;
        p.spin += dt * 24;
        // Drift onto nearby target center so saw grinds overlapping enemies cleanly
        const lockTgt = this.grid.queryNearest(p.x, p.z, 4.2);
        if (lockTgt && lockTgt.hp > 0) {
          const ldx = lockTgt.x - p.x;
          const ldz = lockTgt.z - p.z;
          const ld = Math.hypot(ldx, ldz);
          if (ld > 0.2) {
            const step = Math.min(ld, 8.5 * dt);
            p.x += (ldx / ld) * step;
            p.z += (ldz / ld) * step;
          }
        }
        p.grindTickTimer = (p.grindTickTimer ?? 0) - dt * reloadMult;
        if (p.grindTickTimer <= 0) {
          p.grindTickTimer = 0.12;
          const sawR = p.radius * 1.6;
          const grindHits = this.grid.queryRadius(p.x, p.z, sawR + 2.2, this.queryBuf);
          for (let k = 0; k < grindHits.length; k++) {
            const ge = grindHits[k];
            const gdx = ge.x - p.x;
            const gdz = ge.z - p.z;
            if (gdx * gdx + gdz * gdz <= (sawR + ge.radius) * (sawR + ge.radius)) {
              this.damageEnemy(ge, p.damage * 1.18, true);
            }
          }
        }
        this.projectiles[writeIdx++] = p;
        continue;
      }

      // Boomerang return curve for Disc (snappier return starting earlier; disc_boomerang resets hits & surges on return!)
      if (p.kind === 'disc' && p.returnToPlayer && p.life < p.maxLife * (p.variant === 'disc_boomerang' ? 0.64 : 0.58)) {
        if (p.variant === 'disc_boomerang' && p.boomerangPhase !== 1) {
          p.boomerangPhase = 1;
          p.hitIds.clear();
          p.damage *= 1.32;
        }
        const dx = this.playerX - p.x;
        const dz = this.playerZ - p.z;
        const d = Math.hypot(dx, dz) || 1;
        const spd = Math.hypot(p.vx, p.vz) || 30;
        const steer = p.variant === 'disc_boomerang' ? 7.6 : 6.2;
        p.vx += ((dx / d) * spd - p.vx) * Math.min(1, dt * steer);
        p.vz += ((dz / d) * spd - p.vz) * Math.min(1, dt * steer);
        if (d < 1.25) {
          this.releaseHitSet(p.hitIds);
          continue;
        }
      }

      // Tesseract Mine: stationary hypercube bomb arming in 0.75s and exploding on enemy contact or 5s fuse
      if (p.kind === 'tesseract_mine') {
        p.spin += dt * (p.spinMult ?? 1.6);
        if (p.isVisualOnly) {
          p.armed=p.maxLife-p.life>=0.75;
          const nearest=p.armed ? this.grid.queryNearest(p.x,p.z,7) : null;
          if(nearest){
            const d2=(p.x-nearest.x)**2+(p.z-nearest.z)**2;
            p.spinMult=1.6+9*(1-d2/49)**3;
            if(d2<=(1.15+nearest.radius)**2)p.life=0;
          }
          if (p.life <= dt) {
            this.remoteImpact(p.x,p.z,p.radius*0.85);
            this.releaseHitSet(p.hitIds);
            continue;
          }
          this.projectiles[writeIdx++] = p;
          continue;
        }
        if (!p.armed) {
          p.armTimer = (p.armTimer ?? 0.4) - dt;
          if (p.armTimer <= 1e-8) {
            p.armed = true;
            if (!p.isVisualOnly) gameAudio.playMineArm();
          }
        }
        // One spatial query for proximity, magnetism and contact.
        let detonate = p.life <= 0;
        if (p.armed && !detonate) {
          const singular = this.weaponVariants.tesseract_mines === 'mine_var_singularity';
          const pullRadius = p.radius * (singular ? 1.05 : 0.85);
          const range = Math.max(7, pullRadius);
          const hits = this.grid.queryRadius(p.x,p.z,range,this.queryBuf);
          let nearestSq = range*range;
          for (const en of hits) {
            if (en.hp <= 0) continue;
            const dx=p.x-en.x, dz=p.z-en.z, d2=dx*dx+dz*dz;
            nearestSq = Math.min(nearestSq,d2);
            if (d2 <= (1.78 + en.radius)**2) { detonate = true; break; }
            if (d2 < pullRadius*pullRadius && !this.isEnemyHeavy(en)) {
              const pull = (singular ? 6.4 : 2.6)*dt/Math.sqrt(d2);
              en.x += dx*pull;
              en.z += dz*pull;
            }
          }
          const proximity = 1 - nearestSq/(range*range);
          p.spinMult = 1.6 + 9 * proximity**3;
        }
        if (detonate) {
          const isStasis = p.variant === 'mine_stasis';
          const isSupernova = p.variant === 'mine_supernova';
          const isRelay = p.variant === 'mine_relay' || p.variant === 'mine_cluster';
          const blastR = p.radius;
          const hits = this.grid.queryRadius(p.x, p.z, blastR, this.splashBuf);
          for (let k = 0; k < hits.length; k++) {
            const en = hits[k];
            this.damageEnemy(en, p.damage, isSupernova || isRelay);
            if (isStasis) {
              en.stunTimer = Math.max(en.stunTimer ?? 0, 3.6);
            }
            if (!this.isEnemyHeavy(en)) {
              const kx = en.x - p.x;
              const kz = en.z - p.z;
              const kd = Math.hypot(kx, kz) || 1;
              en.x += (kx / kd) * (isSupernova ? 3.5 : 2.0);
              en.z += (kz / kd) * (isSupernova ? 3.5 : 2.0);
            }
          }
          // Mine Relay / Cluster Ultimate: arcs lightning to nearby mines AND zaps surrounding enemies!
          if (isRelay) {
            for (let m = 0; m < this.projectiles.length; m++) {
              const other = this.projectiles[m];
              if (other.id === p.id || other.kind !== 'tesseract_mine' || !other.armed || other.life <= dt) continue;
              const mdx = other.x - p.x;
              const mdz = other.z - p.z;
              const chainMaxR = p.variant === 'mine_cluster' ? 5.6 : 11.5;
              if (mdx * mdx + mdz * mdz <= chainMaxR * chainMaxR) {
                other.life = 0;
                this.beams.push({
                  id: this.nextId++,
                  x1: p.x,
                  z1: p.z,
                  y1: 0.7,
                  x2: other.x,
                  z2: other.z,
                  y2: 0.7,
                  width: 0.34,
                  life: 0.24,
                  maxLife: 0.24,
                  kind: 'arc',
                });
              }
            }
            if (p.variant === 'mine_cluster') {
              const zapNear = this.grid.queryRadius(p.x, p.z, 15.0, this.splashBuf);
              for (let zi = 0; zi < zapNear.length && zi < 5; zi++) {
                const zt = zapNear[zi];
                if (zt.hp <= 0) continue;
                this.damageEnemy(zt, p.damage * 0.85, true);
                this.beams.push({
                  id: this.nextId++,
                  x1: p.x,
                  z1: p.z,
                  y1: 0.7,
                  x2: zt.x,
                  z2: zt.z,
                  y2: 0.85,
                  width: 0.32,
                  life: 0.22,
                  maxLife: 0.22,
                  kind: 'arc',
                });
              }
            }
          }
          this.spawnExplosion3D(
            p.x,
            p.z,
            isSupernova ? blastR * 1.35 : blastR,
            isSupernova ? 'super' : 'heavy',
            isStasis ? 'vermilion' : 'player'
          );
          this.screenShake = Math.max(this.screenShake, isSupernova ? 4.2 : 2.5);
          gameAudio.playMineDetonate(isSupernova);
          this.releaseHitSet(p.hitIds);
          continue;
        }
        this.projectiles[writeIdx++] = p;
        continue;
      }

      // Star Boomerang: high-speed spinning 5-pointed star cutting through enemies and curving back
      if (p.kind === 'star_boomerang') {
        p.spin += dt * 18 * (p.spinMult ?? 1);

        if (p.orbitPhaseTimer && p.orbitPhaseTimer > 0) {
          // Orbital Boomerang ultimate: orbits impact cluster with clean periodic slicing rings before snapping back!
          p.orbitPhaseTimer -= dt;
          const cx = p.targetX ?? p.x;
          const cz = p.targetZ ?? p.z;
          const orbAng = (p.baseAngle ?? 0) + dt * 8.2;
          p.baseAngle = orbAng;
          const orbR = 3.1;
          p.x = cx + Math.cos(orbAng) * orbR;
          p.z = cz + Math.sin(orbAng) * orbR;
          p.vx = -Math.sin(orbAng) * orbR * 8.2;
          p.vz = Math.cos(orbAng) * orbR * 8.2;
          p.subTickTimer = (p.subTickTimer ?? 0) - dt;
          if (p.subTickTimer <= 0) {
            p.subTickTimer = 0.22;
            const oHits = this.grid.queryRadius(cx, cz, orbR + p.radius * 0.95, this.splashBuf);
            for (let oh = 0; oh < oHits.length; oh++) {
              this.damageEnemy(oHits[oh], p.damage * 0.62, true);
            }
            if (this.rings.length < 48) {
              this.rings.push({
                id: this.nextId++,
                x: cx,
                z: cz,
                radius: 0.4,
                maxRadius: orbR + 0.8,
                life: 0.2,
                maxLife: 0.2,
                tone: 'brass',
              });
            }
          }
          if (p.orbitPhaseTimer <= 0) {
            p.orbitPhaseTimer = 0;
            p.outgoing = false;
            p.hitIds.clear();
            p.subTickTimer = 0;
            p.life = Math.max(p.life, 55.0);
            p.maxLife = Math.max(p.maxLife, 55.0);
            p.damage *= p.returnDamageMult ?? 1.15;
            const rdx = this.playerX - p.x;
            const rdz = this.playerZ - p.z;
            const rd = Math.hypot(rdx, rdz) || 1;
            p.vx = (rdx / rd) * 20;
            p.vz = (rdz / rd) * 20;
          }
          this.projectiles[writeIdx++] = p;
          continue;
        } else if (p.outgoing) {
          // Outgoing phase: each shuriken homes onto its own distinct target (re-acquiring unclaimed foes if killed)
          const curSpd = Math.hypot(p.vx, p.vz) || 22.05;
          const curAng = Math.atan2(p.vz, p.vx);
          let homingTgt =
            p.homingTargetId !== undefined
              ? this.enemies.find((en) => en.id === p.homingTargetId && en.hp > 0)
              : undefined;
          if (!homingTgt) {
            const claimed = new Set<number>();
            for (let k = 0; k < this.projectiles.length; k++) {
              const other = this.projectiles[k];
              if (
                other !== p &&
                other.kind === 'star_boomerang' &&
                other.outgoing &&
                other.homingTargetId !== undefined
              ) {
                claimed.add(other.homingTargetId);
              }
            }
            const nearby = this.grid
              .queryRadius(p.x, p.z, 43.2, this.splashBuf)
              .filter((en) => en.hp > 0);
            let bestUnclaimed: (typeof nearby)[number] | undefined;
            let bestUnclaimedD2 = Infinity;
            let bestAny: (typeof nearby)[number] | undefined;
            let bestAnyD2 = Infinity;
            for (let ni = 0; ni < nearby.length; ni++) {
              const en = nearby[ni];
              const d2 = (en.x - p.x) * (en.x - p.x) + (en.z - p.z) * (en.z - p.z);
              if (d2 < bestAnyD2) {
                bestAnyD2 = d2;
                bestAny = en;
              }
              if (!claimed.has(en.id) && d2 < bestUnclaimedD2) {
                bestUnclaimedD2 = d2;
                bestUnclaimed = en;
              }
            }
            homingTgt = bestUnclaimed ?? bestAny;
            p.homingTargetId = homingTgt?.id;
          }
          if (homingTgt) {
            const desiredAng = Math.atan2(homingTgt.z - p.z, homingTgt.x - p.x);
            let diff = desiredAng - curAng;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const maxTurn = 3.4 * dt;
            const steerAng = curAng + Math.max(-maxTurn, Math.min(maxTurn, diff));
            p.vx = Math.cos(steerAng) * curSpd;
            p.vz = Math.sin(steerAng) * curSpd;
          }

          if (p.life < p.maxLife * 0.45) {
            if (p.variant === 'boomerang_orbit' && !p.isVisualOnly) {
              p.orbitPhaseTimer = 1.15;
              p.targetX = p.x;
              p.targetZ = p.z;
              p.baseAngle = Math.atan2(p.vz, p.vx);
              p.subTickTimer = 0;
              p.life = Math.max(p.life, 55.0);
              p.maxLife = Math.max(p.maxLife, 55.0);
            } else {
              // Natural turnaround if max range reached without hitting enemy
              p.outgoing = false;
              p.subTickTimer = 0;
              p.life = Math.max(p.life, 55.0);
              p.maxLife = Math.max(p.maxLife, 55.0);
              p.damage *= p.returnDamageMult ?? 1;
            }
          }
        } else {
          // Return phase: accelerates up to 5x over 50s so player never has to chase it
          p.subTickTimer = (p.subTickTimer ?? 0) + dt;
          const returnTime = p.subTickTimer;
          const accelRatio = Math.min(1.0, returnTime / 50.0);
          const targetReturnSpd = 22.05 * (1.0 + 4.0 * accelRatio);
          const curSpd = Math.hypot(p.vx, p.vz) || targetReturnSpd;
          const newSpd = curSpd + (targetReturnSpd - curSpd) * Math.min(1.0, dt * 3.5);

          const retX = p.isVisualOnly ? (p.originX ?? this.playerX) : this.playerX;
          const retZ = p.isVisualOnly ? (p.originZ ?? this.playerZ) : this.playerZ;
          const dx = retX - p.x;
          const dz = retZ - p.z;
          const d = Math.hypot(dx, dz);

          // Smooth curved homing towards player without snapping
          const curAng = Math.atan2(p.vz, p.vx);
          const desiredAng = Math.atan2(dz, dx);
          let diff = desiredAng - curAng;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turnRate = 4.2 + (d < 4.5 ? 8.0 : 0) + accelRatio * 4.0;
          const maxTurn = turnRate * dt;
          const steerAng = curAng + Math.max(-maxTurn, Math.min(maxTurn, diff));
          p.vx = Math.cos(steerAng) * newSpd;
          p.vz = Math.sin(steerAng) * newSpd;

          // Catch condition: sets weapon cooldown to 0.2s before next volley!
          if (d <= Math.max(0.75, newSpd * dt)) {
            this.spawnShards(retX, 0.9, retZ, 'gold', 6, 0.45);
            if (!p.isVisualOnly && this.rings.length < 96) {
              this.rings.push({
                id: this.nextId++,
                x: retX,
                z: retZ,
                radius: 0.35,
                maxRadius: 2.6,
                life: 0.18,
                maxLife: 0.18,
                tone: 'brass',
              });
            }
            if (!p.isVisualOnly) {
              gameAudio.playStarCatch();
            }
            if (!p.isEcho && !p.isVisualOnly) {
              this.starLock = 0.2;
              // The final catch releases the volley. Preserve its recovery timer.
            }
            this.releaseHitSet(p.hitIds);
            continue;
          }
        }
      }

      const prevX = p.x;
      const prevZ = p.z;

      // Égide (scythe_wave): Elongated diamond spike (0.16s extension -> 0.25s 180° slash with trail)
      if(p.isVisualOnly && p.remoteSlot){
        const owner=this.coopRemotesScratch.find(r=>r.slot===p.remoteSlot);
        if(owner){p.originX=owner.renderX;p.originZ=owner.renderZ;
          if(p.kind==='scythe_wave')p.spikeBaseAngle=owner.renderHeading;
        }
      }
      if (p.kind === 'scythe_wave') {
        const anchorX = p.isVisualOnly ? p.originX ?? p.x : p.fromClone && this.cloneTimer > 0 ? this.cloneX : this.playerX;
        const anchorZ = p.isVisualOnly ? p.originZ ?? p.z : p.fromClone && this.cloneTimer > 0 ? this.cloneZ : this.playerZ;
        const age = Math.max(0, p.maxLife - p.life);
        const desired = p.isVisualOnly || p.fromClone ? p.spikeBaseAngle ?? p.spin
          : this.aegisInputAngle ?? this.cursorWorldAngle ?? this.playerHeading;
        const prev = p.baseAngle ?? desired;
        const delta = Math.atan2(Math.sin(desired-prev), Math.cos(desired-prev));
        const baseAng = prev + Math.max(-dt*16, Math.min(dt*16, delta));
        p.baseAngle = baseAng;
        const orbit = p.variant === 'scythe_whirl';
        const extendDur = 0.16;
        const back = p.variant === 'scythe_phantom' && age >= extendDur + 0.25;
        const arc = orbit ? Math.PI * 2 : Math.PI;
        const duration = orbit ? 0.4 : 0.25;
        const clearance = 1.28 * this.playerScale + 0.25;
        const sweepDir = back ? -1 : 1;
        p.spikeSweepDir = sweepDir;

        if (age < extendDur) {
          // Phase 1: Snappy extension in 0.16s to reach full length quickly before slashing
          p.spikePhase = 'extend';
          const extProg = Math.min(1, age / extendDur);
          const easeExt = 1 - Math.pow(1 - extProg, 2.5);
          p.spikeDist = AEGIS_START_DISTANCE + (AEGIS_SWEEP_DISTANCE - AEGIS_START_DISTANCE) * easeExt;
          p.spikeLength = 0.6 + 2.4 * easeExt; // 0.6m -> 3.0m

          p.spin = baseAng - sweepDir * arc / 2 * (extProg * extProg * (3 - 2 * extProg));
          p.vx = Math.cos(p.spin) * 28;
          p.vz = Math.sin(p.spin) * 28;
        } else if (age < p.maxLife - 0.13) {
          // Phase 2: Slash in 0.25s across a 180° arc
          if (p.spikePhase !== 'slash' || (back && p.boomerangPhase === 1)) {
            p.spikePhase = 'slash';
            if (back) {
              p.boomerangPhase = 2;
              if (this.rings.length < 48) {
                this.rings.push({
                  id: this.nextId++,
                  x: anchorX,
                  z: anchorZ,
                  radius: 0.8,
                  maxRadius: Math.max(3.6, p.radius * 1.95),
                  life: 0.22,
                  maxLife: 0.22,
                  tone: 'brass',
                });
              }
            }
            p.hitIds.clear(); // Fresh hits for the slash!
            gameAudio.playAegisSlash();
          }
          const slashProg = Math.min(1, (age - (back ? extendDur + 0.25 : extendDur)) / duration);
          // For 360° Whirl sweep, reset hitIds halfway through + emit crescent shockwave burst
          if (orbit && slashProg >= 0.5 && p.boomerangPhase === 0) {
            p.boomerangPhase = 1;
            p.hitIds.clear();
            if (this.rings.length < 48) {
              this.rings.push({
                id: this.nextId++,
                x: anchorX,
                z: anchorZ,
                radius: 0.8,
                maxRadius: Math.max(4.4, p.radius * 2.2),
                life: 0.24,
                maxLife: 0.24,
                tone: 'brass',
              });
            }
          }
          const easeSlash = slashProg < 0.5
            ? 4 * slashProg * slashProg * slashProg
            : 1 - Math.pow(-2 * slashProg + 2, 3) / 2;
          const currentArc = baseAng + sweepDir * (easeSlash - 0.5) * arc;
          p.spikeDist = AEGIS_SWEEP_DISTANCE;
          p.spikeLength = 3.0;

          // Keep the long axis radial throughout the sweep.
          p.spin = currentArc;
          p.vx = -Math.sin(currentArc) * sweepDir * 28;
          p.vz = Math.cos(currentArc) * sweepDir * 28;
        } else {
          // Phase 3: Dissipation / retraction
          p.spikePhase = 'fade';
          p.spin = baseAng + sweepDir * arc / 2;
          p.spikeLength = Math.max(0.2, 3 * (p.life / 0.13) ** 2);
        }

        const extension = p.spikePhase === 'extend' ? Math.min(1, 0.4 + (age / extendDur) * 0.6) : 1;
        const halfLength = getAegisLengthScale(p.radius, p.spikeLength ?? 3, extension);
        // Keep the rear point outside the Tesseract while the blade rotates about its center.
        const centerDistance = Math.max(p.spikeDist ?? AEGIS_SWEEP_DISTANCE, clearance + 1.25 * halfLength);
        p.spikeDist = centerDistance;
        p.x = anchorX + Math.cos(p.spin) * centerDistance;
        p.z = anchorZ + Math.sin(p.spin) * centerDistance;

        // Save angles in player space, never stale world positions.
        if (p.spikePhase === 'slash') {
          const history = p.trailHistory ??= [];
          if (back && history[0]?.scale === 1) history.length = 0;
          history.unshift({ x: 0, z: 0, yaw: p.spin - baseAng, scale: sweepDir });
          if (history.length > 5) history.pop();
        } else if (p.trailHistory) p.trailHistory.length = 0;
      } else if (!(p.kind === 'star_boomerang' && p.orbitPhaseTimer && p.orbitPhaseTimer > 0)) {
        const isHostileProj =
          p.kind === 'enemy_orb' || p.kind === 'enemy_arrow' || p.kind === 'enemy_lob';
        const arenaProjSpd = isHostileProj
          ? 1.0
          : getSpawnArenaDef(this.config.arenaId).terrainMods.projSpeedMult;
        const moveDt = isHostileProj ? this.hostileDt(dt) : dt * arenaProjSpd;
        p.x += p.vx * moveDt;
        p.z += p.vz * moveDt;
        if (p.kind === 'enemy_lob') {
          p.y += p.vy * moveDt;
          p.vy -= (p.gravity ?? 26) * moveDt;
          p.spin += moveDt * 8.5;
        } else if (p.kind === 'disc' || p.kind === 'enemy_orb') {
          p.spin += moveDt * 15;
        } else if (p.kind === 'enemy_arrow') {
          p.spin += moveDt * 4.5;
        }
      }

      // Familiar Artillery (Prismes Relais): passing player lances duplicate through relay familiars!
      if (
        p.kind === 'lance' &&
        !p.isMini &&
        !p.isVisualOnly &&
        this.weaponUltimates.familiar === 'familiar_artillery' &&
        this.projectiles.length < 210
      ) {
        for (let fIdx = 0; fIdx < this.familiarVisuals.length; fIdx++) {
          const fam = this.familiarVisuals[fIdx];
          const relayKey = -(1000 + fIdx);
          if (p.hitIds.has(relayKey)) continue;
          const fdx = fam.x - p.x;
          const fdz = fam.z - p.z;
          if (fdx * fdx + fdz * fdz <= 1.85 * 1.85) {
            p.hitIds.add(relayKey);
            const tgt = this.grid.queryNearest(fam.x, fam.z, 26);
            const rAng = tgt
              ? Math.atan2(tgt.z - fam.z, tgt.x - fam.x)
              : Math.atan2(p.vz, p.vx) + (fIdx % 2 === 0 ? 0.22 : -0.22);
            this.projectiles.push({
              id: this.nextId++,
              kind: 'lance',
              x: fam.x,
              z: fam.z,
              y: 0.9,
              vy: 0,
              vx: Math.cos(rAng) * 44,
              vz: Math.sin(rAng) * 44,
              radius: p.radius * 0.85,
              damage: p.damage * 0.72,
              pierce: Math.max(2, Math.floor(p.pierce * 0.6)),
              bouncesLeft: 1,
              life: 0.95,
              maxLife: 0.95,
              spin: rAng,
              isAwakened: true,
              isMini: true,
              hitIds: this.acquireHitSet(relayKey),
            });
          }
        }
      }

      // Celestial Prism owns its strike. Cooling scorch marks never refract shots.

      // Solid arena obstacles collision (swept raycast + circle check so fast projectiles & orbs never tunnel through monoliths/pillars, while still flying over colossal_island chasms!)
      if (
        this.config.arenaId !== 'base' &&
        p.kind !== 'enemy_lob' &&
        !(p.kind === 'star_boomerang' && !p.outgoing) &&
        !(p.kind === 'scythe_wave' && p.variant === 'scythe_whirl')
      ) {
        const swept = raycastArenaObstacles(
          this.config.arenaId,
          prevX,
          prevZ,
          p.x,
          p.z,
          this.arenaSeed,
          0.08,
          this.columnRayScratch
        );
        const colCircle =
          !swept.hit && p.radius > 0.25
            ? resolveCircleArenaObstacles(
                this.config.arenaId,
                p.x,
                p.z,
                Math.min(0.65, p.radius * 0.55),
                this.arenaSeed,
                this.arenaConstrainScratch
              )
            : null;
        if (swept.hit || (colCircle && colCircle.hit)) {
          const hitX = swept.hit ? swept.x : colCircle!.x;
          const hitZ = swept.hit ? swept.z : colCircle!.z;
          const nx = swept.hit ? swept.nx : colCircle!.nx;
          const nz = swept.hit ? swept.nz : colCircle!.nz;
          if (p.kind === 'enemy_orb' || p.kind === 'enemy_arrow') {
            this.spawnShards(hitX, Math.max(0.7, p.y), hitZ, 'vermilion', 3, 0.55);
            this.releaseHitSet(p.hitIds);
            continue;
          } else if (p.kind === 'disc' || p.bouncesLeft > 0) {
            p.x = hitX + nx * 0.12;
            p.z = hitZ + nz * 0.12;
            const dot = p.vx * nx + p.vz * nz;
            if (dot < 0) {
              p.vx -= 2 * dot * nx;
              p.vz -= 2 * dot * nz;
              // The Pylons Disc pinball mastery: +18% dmg & +15% speed per pylon bounce (capped at 6 bounces)
              if (
                this.config.arenaId === 'columns_zone' &&
                p.kind === 'disc' &&
                (p.columnBounces ?? 0) < 6
              ) {
                p.columnBounces = (p.columnBounces ?? 0) + 1;
                p.damage *= 1.18;
                const dSpd = Math.hypot(p.vx, p.vz);
                if (dSpd < 62) {
                  const boost = Math.min(1.15, 62 / Math.max(1, dSpd));
                  p.vx *= boost;
                  p.vz *= boost;
                }
              }
              p.spin = Math.atan2(p.vz, p.vx);
            }
            if (p.kind !== 'disc' && p.bouncesLeft > 0) p.bouncesLeft--;
            this.spawnShards(hitX, Math.max(0.7, p.y), hitZ, 'gold', 3, 0.5);
          } else {
            this.spawnShards(hitX, Math.max(0.7, p.y), hitZ, 'clay', 3, 0.52);
            this.releaseHitSet(p.hitIds);
            continue;
          }
        }
      }

      if (p.barrierBounceCooldown && p.barrierBounceCooldown > 0) {
        p.barrierBounceCooldown = Math.max(0, p.barrierBounceCooldown - dt);
      }
      if (
        !p.isVisualOnly &&
        this.barrier3d.walls.length > 0 &&
        (p.kind === 'lance' ||
          p.kind === 'cube_shard' ||
          p.kind === 'disc' ||
          p.kind === 'familiar_bolt' ||
          p.kind === 'enemy_orb' ||
          p.kind === 'enemy_arrow')
      ) {
        const isHostileDirect = p.kind === 'enemy_orb' || p.kind === 'enemy_arrow';
        const spdMult = isHostileDirect
          ? 1.0
          : this.weaponVariants.barrier_3d === 'barrier_var_perimeter'
            ? 1.25
            : 1.0;
        const bHit = this.barrier3d.resolveProjectileRicochet(p, prevX, prevZ, spdMult);
        if (bHit.hit) {
          p.spin = Math.atan2(p.vz, p.vx);
          this.spawnShards(bHit.qx, Math.max(0.7, p.y), bHit.qz, 'gold', 2, 0.52);

          if (isHostileDirect) {
            const isMirror = this.weaponUltimates.barrier_3d === 'barrier_ult_mirror';
            const orbWallDmg = isMirror ? Math.max(3, p.damage * 0.35) : Math.max(6, p.damage);
            this.barrier3d.damageWallById(bHit.wallId, orbWallDmg, this.barrierShatter);
            if (isMirror) {
              if (this.projectiles.length < 210) {
                const refAng = Math.atan2(bHit.nz, bHit.nx);
                this.projectiles.push({
                  id: this.nextId++,
                  kind: 'lance',
                  x: bHit.qx + bHit.nx * 0.4,
                  z: bHit.qz + bHit.nz * 0.4,
                  y: 0.9,
                  vy: 0,
                  vx: Math.cos(refAng) * 38,
                  vz: Math.sin(refAng) * 38,
                  radius: 0.45 * Math.min(2.2, areaMult),
                  damage: Math.round(24 * damageMult),
                  pierce: 3,
                  bouncesLeft: 1,
                  lastBarrierWallId: bHit.wallId,
                  barrierBounceCooldown: 0.1,
                  life: 0.85,
                  maxLife: 0.85,
                  spin: refAng,
                  isAwakened: true,
                  isMini: true,
                  hitIds: this.acquireHitSet(),
                });
              }
              if (this.rings.length < 96) {
                this.rings.push({
                  id: this.nextId++,
                  x: bHit.qx,
                  z: bHit.qz,
                  radius: 0.2,
                  maxRadius: 1.5,
                  life: 0.16,
                  maxLife: 0.16,
                  tone: 'player',
                });
              }
              // Mirror Prism converts & consumes the hostile enemy orb
              this.releaseHitSet(p.hitIds);
              continue;
            }
          } else {
            // Player projectiles gain refreshed flight life & fresh pierce hits after ricocheting
            gameAudio.playBarrierRicochet();
            p.life = Math.max(p.life, 0.75);
            p.hitIds.clear();
            if (this.weaponUltimates.barrier_3d === 'barrier_ult_mirror' && !p.isMini && this.projectiles.length < 210) {
              const baseSpd = Math.hypot(p.vx, p.vz) || 32;
              const centerAng = p.spin;
              const mainAng = centerAng - 0.12;
              p.vx = Math.cos(mainAng) * baseSpd;
              p.vz = Math.sin(mainAng) * baseSpd;
              p.spin = mainAng;
              const splitAng = centerAng + 0.14;
              this.projectiles.push({
                id: this.nextId++,
                kind: 'lance',
                x: bHit.qx + bHit.nx * 0.35,
                z: bHit.qz + bHit.nz * 0.35,
                y: p.y,
                vy: 0,
                vx: Math.cos(splitAng) * baseSpd,
                vz: Math.sin(splitAng) * baseSpd,
                radius: p.radius * 0.85,
                damage: p.damage * 0.75,
                pierce: Math.max(2, Math.floor(p.pierce * 0.6)),
                bouncesLeft: 1,
                lastBarrierWallId: bHit.wallId,
                barrierBounceCooldown: 0.1,
                life: 0.85,
                maxLife: 0.85,
                spin: splitAng,
                isAwakened: true,
                isMini: true,
                hitIds: this.acquireHitSet(),
              });
              if (this.rings.length < 96) {
                this.rings.push({
                  id: this.nextId++,
                  x: bHit.qx,
                  z: bHit.qz,
                  radius: 0.15,
                  maxRadius: 1.25,
                  life: 0.14,
                  maxLife: 0.14,
                  tone: 'player',
                });
              }
            }
          }
        }
      }

      if (p.isVisualOnly) {
        // Lightweight read-only enemy contact simulation for remote ally projectiles (ZERO damage/status/knockback)
        if (
          p.kind === 'lance' ||
          p.kind === 'cube_shard' ||
          p.kind === 'familiar_bolt' ||
          p.kind === 'disc' ||
          p.kind === 'star_boomerang'
        ) {
          const near = this.grid.queryRadius(p.x, p.z, p.radius + 1.4, this.queryBuf);
          let consumedVisual = false;
          for (let k = 0; k < near.length; k++) {
            const e = near[k];
            if (e.hp <= 0 || p.hitIds.has(e.id)) continue;
            const r = p.radius + e.radius;
            const ddx = e.x - p.x;
            const ddz = e.z - p.z;
            if (ddx * ddx + ddz * ddz > r * r) continue;
            p.hitIds.add(e.id);
            if (this.shards.length < 180) {
              this.spawnShards(p.x, Math.max(0.65, p.y), p.z, 'gold', 2, 0.42);
            }
            if (p.kind === 'star_boomerang') {
              if (p.outgoing) {
                p.outgoing = false;
                p.boomerangPhase = 1;
              }
              break;
            }
            if (p.kind === 'disc') {
              if (p.bouncesLeft > 0) {
                p.bouncesLeft--;
                const nextT = this.grid.queryNearest(p.x, p.z, 12, p.hitIds);
                const spd = Math.hypot(p.vx, p.vz) || 23;
                if (nextT) {
                  const ang = Math.atan2(nextT.z - p.z, nextT.x - p.x);
                  p.vx = Math.cos(ang) * spd;
                  p.vz = Math.sin(ang) * spd;
                  p.spin = ang;
                } else {
                  const nx = ddx / (Math.hypot(ddx, ddz) || 1);
                  const nz = ddz / (Math.hypot(ddx, ddz) || 1);
                  const dot = p.vx * nx + p.vz * nz;
                  if (dot > 0) {
                    p.vx -= 2 * dot * nx;
                    p.vz -= 2 * dot * nz;
                    p.spin = Math.atan2(p.vz, p.vx);
                  }
                }
              }
              break;
            }
            p.pierce--;
            if (p.pierce <= 0) {
              consumedVisual = true;
              break;
            }
          }
          if (consumedVisual) {
            this.releaseHitSet(p.hitIds);
            continue;
          }
        }
        this.projectiles[writeIdx++] = p;
        continue;
      }

      if (p.kind === 'enemy_lob') {
        if (
          this.aegisRelicTimer > 0 &&
          p.y <= 3.2 &&
          Math.hypot(this.playerX - p.x, this.playerZ - p.z) <= p.radius + 2.2 * this.playerScale
        ) {
          this.spawnShards(p.x, Math.max(0.7, p.y), p.z, 'glitch_light', 5, 0.72);
          this.releaseHitSet(p.hitIds);
          continue;
        }
        if (this.solarBeam.beams.length > 0 && p.y <= 3.0 && this.solarBeam.blocksPoint(p.x, p.z, p.radius)) {
          this.spawnShards(p.x, Math.max(0.7, p.y), p.z, 'gold', 3, 0.48);
          this.releaseHitSet(p.hitIds);
          continue;
        }
        if (p.y <= 0.35) {
          const lx = p.targetX ?? p.x;
          const lz = p.targetZ ?? p.z;
          const blastR = p.aoeRadius ?? 2.35;
          if (Math.hypot(this.playerX - lx, this.playerZ - lz) <= blastR + 0.42 * this.playerScale) {
            this.takePlayerHit(p.damage, lx, lz, undefined, p.attackerId);
          }
          if (this.rings.length < 72) {
            this.rings.push({
              id: this.nextId++,
              x: lx,
              z: lz,
              radius: 0.35,
              maxRadius: blastR,
              life: 0.28,
              maxLife: 0.28,
              tone: 'vermilion',
            });
          }
          this.spawnShards(lx, 0.45, lz, 'vermilion', 6, 0.82);
          this.releaseHitSet(p.hitIds);
          continue;
        }
        this.projectiles[writeIdx++] = p;
        continue;
      }

      if (p.kind === 'enemy_orb' || p.kind === 'enemy_arrow') {
        if (this.aegisRelicTimer > 0) {
          const adx = this.playerX - p.x;
          const adz = this.playerZ - p.z;
          const aegisR = p.radius + 2.25 * this.playerScale;
          if (adx * adx + adz * adz <= aegisR * aegisR) {
            this.spawnShards(p.x, Math.max(0.75, p.y), p.z, 'glitch_light', 4, 0.65);
            if (this.rings.length < 72) {
              this.rings.push({
                id: this.nextId++,
                x: p.x,
                z: p.z,
                radius: 0.25,
                maxRadius: 1.6,
                life: 0.18,
                maxLife: 0.18,
                tone: 'player',
              });
            }
            this.releaseHitSet(p.hitIds);
            continue;
          }
        }
        if (this.solarBeam.beams.length > 0 && this.solarBeam.blocksPoint(p.x, p.z, p.radius)) {
          this.spawnShards(p.x, Math.max(0.7, p.y), p.z, 'gold', 3, 0.48);
          this.releaseHitSet(p.hitIds);
          continue;
        }
        if (p.homingPlayer && !p.arrowPassedPlayer && p.life > 0.4) {
          const toPlayerX = this.playerX - p.x;
          const toPlayerZ = this.playerZ - p.z;
          // Once an arrow misses / passes the player's plane (dot <= 0), stop curving so it flies straight (NO U-turns!)
          if (p.kind === 'enemy_arrow' && p.vx * toPlayerX + p.vz * toPlayerZ <= 0) {
            p.arrowPassedPlayer = true;
            p.homingPlayer = false;
          } else {
            const moveDt = this.hostileDt(dt);
            const curSpd = Math.hypot(p.vx, p.vz) || 6.5;
            const curAng = Math.atan2(p.vz, p.vx);
            const desiredAng = Math.atan2(toPlayerZ, toPlayerX);
            let diff = desiredAng - curAng;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const maxTurn = (p.homingTurnRate ?? 1.15) * moveDt;
            const nextAng = curAng + Math.max(-maxTurn, Math.min(maxTurn, diff));
            p.vx = Math.cos(nextAng) * curSpd;
            p.vz = Math.sin(nextAng) * curSpd;
          }
        }
        const pdx = this.playerX - p.x;
        const pdz = this.playerZ - p.z;
        const hitR = p.radius + 0.72 * this.playerScale;
        if (pdx * pdx + pdz * pdz <= hitR * hitR) {
          this.takePlayerHit(p.damage, p.x, p.z, undefined, p.attackerId);
          this.releaseHitSet(p.hitIds);
          continue;
        }
        // Only defensive Tank Minkowski ultimate (Chrono Implosion) intercepts enemy projectiles
        if (
          this.minkowskiClones.length > 0 &&
          this.weaponUltimates.minkowski === 'minkowski_implosion'
        ) {
          let blockedByClone = false;
          const cloneHitR = p.radius + 0.88 * this.playerScale * this.getMinkowskiScaleMult();
          const cloneHitRSq = cloneHitR * cloneHitR;
          for (let ci = 0; ci < this.minkowskiClones.length; ci++) {
            const cl = this.minkowskiClones[ci];
            if (cl.hp <= 0) continue;
            const cdx = cl.x - p.x;
            const cdz = cl.z - p.z;
            if (cdx * cdx + cdz * cdz <= cloneHitRSq) {
              cl.hp -= p.damage;
              cl.pulseFlash = 1.0;
              this.spawnShards(cl.x, 1.0, cl.z, 'gold', 2, 0.65);
              blockedByClone = true;
              break;
            }
          }
          if (blockedByClone) {
            this.releaseHitSet(p.hitIds);
            continue;
          }
        }
        // Only defensive Monolith Bastion/Citadel ultimates intercept incoming enemy projectiles
        let blockedByWall = false;
        for (let zi = 0; zi < this.zones.length; zi++) {
          const bz = this.zones[zi];
          if (bz.kind !== 'mortar_barrier' || bz.life <= 0) continue;
          if (bz.variant !== 'mortar_citadel' && bz.variant !== 'mortar_barricade') continue;
          const wallScale = bz.width ?? 1.0;
          const blockR = 1.72 * wallScale + p.radius;
          const bdx = p.x - bz.x;
          const bdz = p.z - bz.z;
          if (bdx * bdx + bdz * bdz <= blockR * blockR) {
            this.spawnShards(p.x, Math.max(0.7, p.y), p.z, 'clay', 3, 0.72);
            blockedByWall = true;
            break;
          }
        }
        if (blockedByWall) {
          this.releaseHitSet(p.hitIds);
          continue;
        }
        this.projectiles[writeIdx++] = p;
        continue;
      }

      // Octahedron Forcefield: standard projectiles ricochet off the shield surface while dealing damage to it!
      if (p.forcefieldBounceCooldown && p.forcefieldBounceCooldown > 0) {
        p.forcefieldBounceCooldown = Math.max(0, p.forcefieldBounceCooldown - dt);
      }
      if (
        this.activeForcefields.length > 0 &&
        (!p.forcefieldBounceCooldown || p.forcefieldBounceCooldown <= 0) &&
        (p.kind === 'lance' ||
          p.kind === 'familiar_bolt' ||
          p.kind === 'cube_shard' ||
          p.kind === 'disc' ||
          p.kind === 'star_boomerang' ||
          p.kind === 'focus_poly')
      ) {
        let ricochetedOffShield = false;
        for (let fi = 0; fi < this.activeForcefields.length; fi++) {
          const sh = this.activeForcefields[fi];
          if (sh.hp <= 0 || (sh.forcefieldHp ?? 0) <= 0 || (sh.forcefieldBrokenTimer ?? 0) > 0) {
            continue;
          }
          const effR = this.getEffectiveForcefieldRadius(sh);
          const sdx = p.x - sh.x;
          const sdz = p.z - sh.z;
          const hitDist = effR + p.radius;
          const dSq = sdx * sdx + sdz * sdz;
          if (dSq <= hitDist * hitDist) {
            const d = Math.sqrt(dSq) || 0.001;
            const nx = sdx / d;
            const nz = sdz / d;
            const shieldDmg = Math.max(1, Math.round(p.damage * getPlayerDamageMultiplier(this.elapsedSec)));
            this.damageForcefield(sh, shieldDmg);
            const dot = p.vx * nx + p.vz * nz;
            if (dot < 0) {
              p.vx -= 2 * dot * nx;
              p.vz -= 2 * dot * nz;
            } else {
              const spd = Math.hypot(p.vx, p.vz) || 18;
              p.vx = nx * spd;
              p.vz = nz * spd;
            }
            p.x = sh.x + nx * (hitDist + 0.14);
            p.z = sh.z + nz * (hitDist + 0.14);
            p.forcefieldBounceCooldown = 0.12;
            p.spin = Math.atan2(p.vz, p.vx);
            if (p.kind === 'star_boomerang' && p.outgoing) {
              p.outgoing = false;
            }
            this.spawnShards(p.x, Math.max(0.75, p.y), p.z, 'glitch_light', 3, 0.56);
            ricochetedOffShield = true;
            break;
          }
        }
        if (ricochetedOffShield) {
          this.projectiles[writeIdx++] = p;
          continue;
        }
      }

      const reach = p.kind === 'scythe_wave' ? (p.spikeLength ?? 3) * 1.04 * Math.max(0.92,p.radius*0.92)+2 : p.radius+2.4;
      const nearby = this.grid.queryRadius(p.x, p.z, reach, this.queryBuf);
      // Esquive de Phase: imminent projectile proximity check (33% chance to dash 5m sideways in 0.5s & become 100% invincible)
      for (let pk = 0; pk < nearby.length; pk++) {
        const pe = nearby[pk];
        if (!pe.temporalPowers || !pe.temporalPowers.includes('phase_dodge')) continue;
        if (p.hitIds.has(pe.id)) continue;
        const pdx = pe.x - p.x;
        const pdz = pe.z - p.z;
        const proxR = pe.radius + p.radius + 1.45;
        if (pdx * pdx + pdz * pdz <= proxR * proxR) {
          if (this.tryTriggerPhaseDodge(pe, p.x, p.z)) {
            p.hitIds.add(pe.id);
          }
        }
      }
      let consumed = false;

      // Disc saws continuously with rapid grind ticks instead of single-hit exclusion
      if (p.kind === 'disc') {
        p.grindTickTimer = (p.grindTickTimer ?? 0) - dt * reloadMult;
        const canGrind = p.grindTickTimer <= 0;
        for (let k = 0; k < nearby.length; k++) {
          const e = nearby[k];
          const dx = e.x - p.x;
          const dz = e.z - p.z;
          const hitR = e.radius + p.radius;
          if (dx * dx + dz * dz <= hitR * hitR) {
            if (!p.hitIds.has(e.id) || canGrind) {
              p.hitIds.add(e.id);
              p.grindTickTimer = p.variant === 'disc_boomerang' ? 0.14 : 0.22;
              this.damageEnemy(e, p.damage, p.isAwakened);

              if (p.variant === 'disc_spin' && !p.spinStationaryTimer) {
                p.spinStationaryTimer = 1.85;
                p.life = Math.max(p.life, 1.9);
                p.vx = 0;
                p.vz = 0;
                break;
              }

              if (p.bouncesLeft > 0) {
                p.bouncesLeft--;
                if (p.variant === 'disc_fractal' && !p.isMini && this.projectiles.length < 180) {
                  for (const side of [-0.7, 0.7]) {
                    const baseA = Math.atan2(p.vz, p.vx) + side;
                    this.projectiles.push({
                      id: this.nextId++,
                      kind: 'disc',
                      x: p.x,
                      z: p.z,
                      y: 0.72,
                      vy: 0,
                      vx: Math.cos(baseA) * 28,
                      vz: Math.sin(baseA) * 28,
                      radius: 0.48 * areaMult,
                      damage: p.damage * 0.55,
                      pierce: 4,
                      bouncesLeft: 2,
                      life: 0.9,
                      maxLife: 0.9,
                      spin: 0,
                      isAwakened: true,
                      isMini: true,
                      hitIds: this.acquireHitSet(e.id),
                    });
                  }
                }
                const next = this.grid.queryNearest(p.x, p.z, 16 * areaMult, p.hitIds);
                if (next) {
                  const ang = Math.atan2(next.z - p.z, next.x - p.x);
                  const spd = Math.hypot(p.vx, p.vz) || 24;
                  p.vx = Math.cos(ang) * spd;
                  p.vz = Math.sin(ang) * spd;
                }
              }
            }
          }
        }
      } else if (p.kind === 'scythe_wave') {
        // Portable Barrier: exact thin 90° arc-band hitbox matching the 3D crystal arc 1:1
        const spd = Math.hypot(p.vx, p.vz) || 1;
        const slowMult =
          p.variant === 'scythe_whirl' ? 1.0 : Math.max(0.24, 1 / (1 + (p.pushedCount ?? 0) * 0.14));
        const pushDirX = p.vx / spd;
        const pushDirZ = p.vz / spd;
        const sideDirX = -pushDirZ;
        const sideDirZ = pushDirX;
        const pushStep = Math.min(0.68, spd * slowMult * dt * 1.25);

        const sScale =
          p.variant === 'scythe_whirl'
            ? Math.min(1.55, Math.max(0.95, p.radius * 0.85))
            : Math.max(0.92, p.radius * 0.92);
        const arcCenterX = p.x - pushDirX * (1.12 * sScale);
        const arcCenterZ = p.z - pushDirZ * (1.12 * sScale);
        const rMid = 1.24 * sScale;
        const bandHalf = 0.24 * sScale;

        // Only the defensive Frontal Barrier Orbit ultimate (scythe_whirl) intercepts & reflects enemy projectiles
        if (p.variant === 'scythe_whirl') {
          for (let oIdx = 0; oIdx < this.projectiles.length; oIdx++) {
            const orb = this.projectiles[oIdx];
            if ((orb.kind !== 'enemy_orb' && orb.kind !== 'enemy_arrow') || orb.life <= 0) continue;
            const orx = orb.x - arcCenterX;
            const orz = orb.z - arcCenterZ;
            const ofwd = orx * pushDirX + orz * pushDirZ;
            if (ofwd <= 0) continue;
            const olat = orx * sideDirX + orz * sideDirZ;
            const oDist = Math.hypot(ofwd, olat);
            if (Math.abs(oDist - rMid) <= bandHalf + orb.radius + 0.38) {
              const oAng = Math.abs(Math.atan2(olat, ofwd));
              if (oAng <= Math.PI * 0.29) {
                orb.life = -1;
                p.chargeStacks = Math.min(8, (p.chargeStacks ?? 0) + 1);
                if (this.projectiles.length < 195) {
                  const refAng = Math.atan2(pushDirZ, pushDirX);
                  this.projectiles.push({
                    id: this.nextId++,
                    kind: 'lance',
                    x: orb.x,
                    z: orb.z,
                    y: 0.85,
                    vy: 0,
                    vx: Math.cos(refAng) * 38,
                    vz: Math.sin(refAng) * 38,
                    radius: 0.46,
                    damage: p.damage * (0.75 + p.chargeStacks * 0.12),
                    pierce: 4,
                    bouncesLeft: 0,
                    life: 0.85,
                    maxLife: 0.85,
                    spin: refAng,
                    isAwakened: true,
                    isMini: true,
                    isRefracted: true,
                    hitIds: this.acquireHitSet(),
                  });
                }
                this.spawnShards(orb.x, 0.85, orb.z, 'gold', 3, 0.55);
              }
            }
          }
        }

        const isSlashing = p.spikePhase === 'slash';
        const anchorX = p.fromClone && this.cloneTimer > 0 ? this.cloneX : this.playerX;
        const anchorZ = p.fromClone && this.cloneTimer > 0 ? this.cloneZ : this.playerZ;
        const axisX = Math.cos(p.spin), axisZ = Math.sin(p.spin);
        const extension = p.spikePhase === 'extend' ? Math.min(1, 0.4 + (p.maxLife - p.life) * (0.6 / 0.16)) : 1;
        const lengthScale = getAegisLengthScale(p.radius, p.spikeLength ?? 3, extension);
        for (let k = 0; k < nearby.length; k++) {
          const e = nearby[k];
          const edx = e.x - anchorX;
          const edz = e.z - anchorZ;
          const dx = e.x-p.x, dz = e.z-p.z;
          const along = Math.max(-1.2*lengthScale, Math.min(1.6*lengthScale, dx*axisX+dz*axisZ));
          const width = e.radius + 0.35*sScale;
          if (p.spikePhase !== 'fade' && (dx-along*axisX)**2+(dz-along*axisZ)**2 <= width*width) {
            if (!this.isEnemyHeavy(e)) {
              const pushAng = Math.atan2(edz, edx);
              const pushDist = isSlashing ? 0.72 : 0.32;
              const candX = e.x + Math.cos(pushAng) * pushDist;
              const candZ = e.z + Math.sin(pushAng) * pushDist;
              const cRes = constrainToArena(
                this.config.arenaId,
                candX,
                candZ,
                e.x,
                e.z,
                e.radius * 0.72,
                this.arenaSeed,
                this.arenaConstrainScratch
              );
              e.x = cRes.x;
              e.z = cRes.z;
            }

            if (!p.hitIds.has(e.id)) {
              p.hitIds.add(e.id);
              if (p.variant !== 'scythe_whirl') {
                p.pushedCount = (p.pushedCount ?? 0) + (e.modifier === 'big' ? 2 : 1);
              }
              p.chargeStacks = Math.min(8, (p.chargeStacks ?? 0) + 1);
              const chargeMult = 1 + p.chargeStacks * 0.15;
              const isPhantomBack = p.variant === 'scythe_phantom' && p.boomerangPhase === 2;
              const slashDmgMult = isPhantomBack ? 1.55 : isSlashing ? 1.35 : 0.72;
              const execHeavyMult =
                p.variant === 'scythe_execute' && (e.isBoss || e.isElite || e.hp >= e.maxHp * 0.5)
                  ? 1.35
                  : 1.0;
              this.damageEnemy(
                e,
                p.damage * chargeMult * slashDmgMult * execHeavyMult,
                isSlashing || p.isAwakened
              );
              if (this.weaponVariants.scythe === 'scythe_var_crest') {
                e.fractureDebuffTimer = Math.max(e.fractureDebuffTimer ?? 0, 2.8);
              }
              if (p.variant === 'scythe_shatter') {
                const killed = e.hp <= 0;
                const shatterR = (killed ? 4.1 : 3.3) * Math.min(2.5, areaMult);
                const shHits = this.grid.queryRadius(e.x, e.z, shatterR, this.splashBuf);
                const shMult = killed ? 0.82 : 0.46;
                for (let sh = 0; sh < shHits.length; sh++) {
                  const target = shHits[sh];
                  if (target.id !== e.id && target.hp > 0) {
                    this.damageEnemy(target, p.damage * shMult, killed);
                  }
                }
                if (this.rings.length < 48) {
                  this.rings.push({
                    id: this.nextId++,
                    x: e.x,
                    z: e.z,
                    radius: 0.4,
                    maxRadius: shatterR,
                    life: 0.24,
                    maxLife: 0.24,
                    tone: 'player',
                  });
                }
              }

              // Mur d'Exécution: execute non-boss enemies below 30% HP in a chain shockwave!
              if (
                p.variant === 'scythe_execute' &&
                !e.isBoss &&
                e.hp > 0 &&
                e.hp < e.maxHp * 0.3
              ) {
                this.damageEnemy(e, e.hp, true, true);
                const execR = 4.2 * Math.min(2.5, areaMult);
                const execHits = this.grid.queryRadius(e.x, e.z, execR, this.splashBuf);
                for (let eh = 0; eh < execHits.length; eh++) {
                  if (execHits[eh].id !== e.id) {
                    this.damageEnemy(execHits[eh], p.damage * 0.65, true, true);
                  }
                }
                this.spawnExplosion3D(e.x, e.z, execR, 'medium', 'player');
              }
            }
          }
        }
      } else {
        for (let k = 0; k < nearby.length; k++) {
          const e = nearby[k];
          if (p.hitIds.has(e.id)) continue;
          const dx = e.x - p.x;
          const dz = e.z - p.z;
          const hitR = e.radius + p.radius;
          if (dx * dx + dz * dz <= hitR * hitR) {
            p.hitIds.add(e.id);
            this.damageEnemy(e, p.damage, p.isAwakened);

            if (p.kind === 'star_boomerang') {
              gameAudio.playChakramBounce();
              this.spawnShards(p.x, p.y, p.z, 'clay', 4, 0.45);
              if (p.variant === 'boomerang_stellar' && !this.isEnemyHeavy(e)) {
                const kd = Math.hypot(dx, dz) || 1;
                const candX = e.x + (dx / kd) * 2.4;
                const candZ = e.z + (dz / kd) * 2.4;
                const cRes = constrainToArena(
                  this.config.arenaId,
                  candX,
                  candZ,
                  e.x,
                  e.z,
                  e.radius * 0.72,
                  this.arenaSeed,
                  this.arenaConstrainScratch
                );
                e.x = cRes.x;
                e.z = cRes.z;
              }

              // Does not pierce enemies: either enters orbital grind (boomerang_orbit) or ricochets towards player!
              if (p.outgoing) {
                if (p.variant === 'boomerang_orbit' && !p.isVisualOnly) {
                  p.outgoing = false;
                  p.orbitPhaseTimer = 1.05;
                  p.targetX = e.x;
                  p.targetZ = e.z;
                  p.baseAngle = Math.atan2(p.z - e.z, p.x - e.x);
                  p.subTickTimer = 0.14;
                  p.life = Math.max(p.life, 55.0);
                  p.maxLife = Math.max(p.maxLife, 55.0);
                } else {
                  p.outgoing = false;
                  p.subTickTimer = 0;
                  p.life = Math.max(p.life, 55.0);
                  p.maxLife = Math.max(p.maxLife, 55.0);
                  p.damage *= p.returnDamageMult ?? 1;

                  const rdx = this.playerX - p.x;
                  const rdz = this.playerZ - p.z;
                  const rd = Math.hypot(rdx, rdz) || 1;
                  const ricochetSpd = Math.hypot(p.vx, p.vz) || 22.05;
                  p.vx = (rdx / rd) * ricochetSpd;
                  p.vz = (rdz / rd) * ricochetSpd;

                  if (p.variant === 'boomerang_prism' && !p.isVisualOnly && this.projectiles.length < 195) {
                    for (const sign of [-1, 1]) {
                      const baseAng = Math.atan2(rdz, rdx);
                      const subAng = baseAng + sign * 0.38;
                      this.projectiles.push({
                        id: this.nextId++,
                        kind: 'star_boomerang',
                        x: p.x,
                        z: p.z,
                        y: p.y,
                        vx: Math.cos(subAng) * ricochetSpd,
                        vy: 0,
                        vz: Math.sin(subAng) * ricochetSpd,
                        radius: p.radius * 0.85,
                        damage: p.damage * 0.75,
                        pierce: 1,
                        bouncesLeft: 0,
                        life: 55.0,
                        maxLife: 55.0,
                        spin: p.spin,
                        isAwakened: p.isAwakened,
                        variant: undefined,
                        hitIds: this.acquireHitSet(e.id),
                        outgoing: false,
                        spinMult: p.spinMult,
                        subTickTimer: 0,
                      });
                    }
                  }
                }
              }
            }

            if (p.explodeOnHit && (p.detonationsLeft === undefined || p.detonationsLeft > 0)) {
              if (p.detonationsLeft !== undefined) p.detonationsLeft--;
              const isSiege = p.variant === 'familiar_siege' || p.variant === 'familiar_artillery';
              const isLanceDet = p.variant === 'lance_detonate';
              const blastR = (isSiege ? 4.8 : isLanceDet ? 3.2 : 3.8) * areaMult;
              const blastHits = this.grid.queryRadius(e.x, e.z, blastR, this.splashBuf);
              for (let bh = 0; bh < blastHits.length; bh++) {
                if (blastHits[bh].id !== e.id) {
                  this.damageEnemy(
                    blastHits[bh],
                    p.damage * (isSiege ? 0.78 : isLanceDet ? 0.48 : 0.6),
                    isSiege,
                    true
                  );
                }
              }
              this.rings.push({
                id: this.nextId++,
                x: e.x,
                z: e.z,
                radius: 0.4,
                maxRadius: blastR,
                life: isSiege ? 0.3 : 0.22,
                maxLife: isSiege ? 0.3 : 0.22,
                tone: isSiege ? 'brass' : 'player',
                showSphere: isSiege,
              });
            }

            if ((p.kind === 'lance' || p.kind === 'cube_shard') && p.bouncesLeft > 0) {
              p.bouncesLeft--;
              const next = this.grid.queryNearest(p.x, p.z, 16 * areaMult, p.hitIds);
              if (next) {
                const ang = Math.atan2(next.z - p.z, next.x - p.x);
                const spd = Math.hypot(p.vx, p.vz) || 32;
                p.vx = Math.cos(ang) * spd;
                p.vz = Math.sin(ang) * spd;
                if (p.kind === 'cube_shard') {
                  p.spin = ang;
                  p.life = Math.max(p.life, 0.45);
                  this.spawnShards(p.x, p.y, p.z, 'glitch_light', 2, 0.24);
                  this.spawnShards(p.x, p.y + 0.08, p.z, 'gold', 2, 0.42);
                  break;
                }
              }
            }

            if (p.kind === 'star_boomerang') break;
            p.pierce--;
            if (p.pierce <= 0) {
              if (p.kind === 'cube_shard') {
                this.spawnShards(p.x, p.y, p.z, 'glitch_light', 3, 0.28);
              }
              consumed = true;
              break;
            }
          }
        }
      }

      if (!consumed) {
        this.projectiles[writeIdx++] = p;
      } else {
        this.releaseHitSet(p.hitIds);
        if (this.minkowskiBoltIds.size > 0) this.minkowskiBoltIds.delete(p.id);
      }
    }
    this.activeDamageWeapon = null;
    this.projectiles.length = writeIdx;
    if (this.minkowskiBoltIds.size > 64) {
      if (writeIdx === 0) {
        this.minkowskiBoltIds.clear();
      } else {
        for (const id of this.minkowskiBoltIds) {
          let alive = false;
          for (let i = 0; i < writeIdx; i++) {
            if (this.projectiles[i].id === id) {
              alive = true;
              break;
            }
          }
          if (!alive) this.minkowskiBoltIds.delete(id);
        }
      }
    }
  }

  private prismTarget(x:number,z:number,range:number) {
    return this.grid.queryNearest(x,z,range);
  }

  private readonly wireHits = new Set<number>();
  private readonly breachHits = new Set<number>();
  private readonly trailHitCooldowns = new Map<number, number>();
  private updateZones(dt: number, reloadMult = 1): void {
    this.wireHits.clear();
    this.breachHits.clear();
    for (const [eid, rem] of this.trailHitCooldowns) {
      const next = rem - dt;
      if (next <= 0) this.trailHitCooldowns.delete(eid);
      else this.trailHitCooldowns.set(eid, next);
    }
    this.trailSnapCooldown = Math.max(0, this.trailSnapCooldown - dt);
    const shiftNow = this.shiftSeconds > 0;
    if (
      shiftNow &&
      !this.trailPrevShift &&
      this.weaponUltimates.trail === 'trail_detonate' &&
      this.trailSnapCooldown <= 0
    ) {
      this.triggerTrailTensionSnap(this.playerX, this.playerZ);
    }
    this.trailPrevShift = shiftNow;
    let writeIdx = 0;
    const enemyDt = this.hostileDt(dt);

    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      this.activeDamageWeapon =
        z.kind === 'pylon' || z.kind === 'tesla_wire' || z.kind === 'pylon_wall'
          ? 'pylon'
          : z.kind === 'mortar_crater' || z.kind === 'mortar_barrier'
            ? 'mortar'
            : z.kind === 'vortex_rift' || z.kind === 'wormhole_in' || z.kind === 'wormhole_out'
              ? 'vortex'
              : z.kind === 'trail_tile' || z.kind === 'trail_polygon_flash'
                ? 'trail'
                : z.kind === 'whip_scar'
                  ? 'whip'
                  : z.kind === 'pendulum_breach'
                    ? 'pendulum'
                    : z.kind === 'guillotine_frame'
                      ? 'guillotine'
                      : z.kind === 'prism_node'
                        ? 'prism_array'
                        : z.kind === 'hyperfold_clap'
                          ? 'hyperfold'
                          : null;
      const isEnemyTelegraph =
        z.kind === 'boss_slam_telegraph' ||
        z.kind === 'enemy_laser_telegraph' ||
        z.kind === 'boss_cleave_telegraph' ||
        z.kind === 'boss_pull_well' ||
        z.kind === 'boss_pillar_obstacle';
      const zDt = isEnemyTelegraph ? enemyDt : dt;
      z.life -= zDt;
      z.tickTimer -= isEnemyTelegraph ? zDt : zDt * reloadMult;

      if (z.isVisualOnly) {
        if (z.kind === 'prism_node') {
          // Let visual-only Celestial Prisms run the exact 5-phase descent/charge/Bifröst animation block below (zero damage/pull/audio)
        } else {
          const age = z.maxLife - z.life;
          if (z.kind === 'guillotine_frame') {
            const wasSnapped = Boolean(z.snapped);
            z.snapped = age >= (z.lockDuration ?? 0.35);
            if (!wasSnapped && z.snapped) {
              this.remoteImpact(z.x, z.z, z.radius * 0.95);
              if (this.shards.length < 180) {
                this.spawnShards(z.x, 0.7, z.z, 'gold', 4, 0.65);
              }
            }
          } else if (z.kind === 'vortex_rift') {
            if (z.life <= 1.5) {
              z.vortexIsCollapsing = true;
              z.vortexCollapseTimer = z.life;
            } else {
              const v = Math.max(1.75, 7.4 * Math.exp(-1.55 * age));
              z.x += (z.tx * v * dt) / 7.4;
              z.z += (z.tz * v * dt) / 7.4;
              z.radius = 2.4 + ((z.maxRadius ?? 4.4) - 2.4) * Math.min(1, age / ((z.maxLife - 1.5) * 0.72));
            }
            if (z.life <= 0) {
              this.remoteImpact(z.x, z.z, Math.max(3.2, z.radius * 1.15));
              if (this.shards.length < 180) {
                this.spawnShards(z.x, 0.75, z.z, 'glitch_light', 5, 0.75);
              }
            }
          } else if (z.kind === 'pylon' && z.tickTimer <= 0) {
            z.tickTimer = 0.55;
            const near = this.grid.queryRadius(z.x, z.z, z.radius * 1.25, this.queryBuf);
            let arcs = 0;
            for (let k = 0; k < near.length && arcs < 2 && this.beams.length < 76; k++) {
              const e = near[k];
              if (e.hp <= 0) continue;
              arcs++;
              this.beams.push({
                id: this.nextId++,
                x1: z.x,
                z1: z.z,
                y1: 1.5,
                x2: e.x,
                z2: e.z,
                y2: Math.max(0.55, e.radius * 0.7),
                width: 0.16,
                life: 0.14,
                maxLife: 0.14,
                kind: 'arc',
                isUlt: z.isAwakened,
                isVisualOnly: true,
                visualColorHex: z.visualColorHex,
              });
            }
          }
          if (z.life > 0) this.zones[writeIdx++] = z;
          continue;
        }
      }
      if (z.kind === 'boss_fracture_scar') {
        if (z.life > 0) this.zones[writeIdx++] = z;
        continue;
      }

      if (z.kind === 'boss_slam_telegraph') {
        if (z.jumpSourceEnemyId !== undefined) {
          const jumper = this.enemyById.get(z.jumpSourceEnemyId);
          if (jumper && jumper.hp > 0) {
            if (z.life > 0) {
              const prog = 1 - Math.max(0, z.life) / Math.max(0.01, z.maxLife);
              jumper.jumpHeight = Math.sin(prog * Math.PI) * 7.4;
              const lerpAlpha = Math.min(1, (zDt / Math.max(0.016, z.life + zDt)) * 1.45);
              jumper.x += (z.x - jumper.x) * lerpAlpha;
              jumper.z += (z.z - jumper.z) * lerpAlpha;
            } else {
              jumper.jumpHeight = 0;
              jumper.x = z.x;
              jumper.z = z.z;
            }
          }
        }
        // Tense ground tremor rumble in the final 0.38s before catastrophic boss impact
        if (z.life > 0 && z.life < 0.38 && z.isDevastating) {
          const tremor = 1 - z.life / 0.38;
          this.screenShake = Math.max(this.screenShake, 0.36 + tremor * 0.62);
        }
        if (z.life <= 0) {
          const innerSafe = z.innerSafeRadius ?? 0;
          const isDev = !!z.isDevastating;
          const isJump = z.jumpSourceEnemyId !== undefined;

          this.rings.push({
            id: this.nextId++,
            x: z.x,
            z: z.z,
            radius: Math.max(0.9, innerSafe > 0 ? innerSafe : 0.9),
            maxRadius: z.radius * (isDev ? 1.24 : 1.12),
            life: isDev ? 0.42 : 0.38,
            maxLife: isDev ? 0.42 : 0.38,
            tone: 'vermilion',
            showSphere: isDev && innerSafe <= 0,
            fadeOutDuration: isDev ? 0.52 : 0.34,
            fadeOutTimer: isDev ? 0.52 : 0.34,
            expandSpeed: z.radius * 0.28,
          });
          if (isDev) {
            // Secondary obsidian shockwave ring + lingering crimson-cracked ground fracture scar + balanced volcanic blasts!
            this.rings.push({
              id: this.nextId++,
              x: z.x,
              z: z.z,
              radius: Math.max(0.7, innerSafe > 0 ? innerSafe * 0.95 : 0.7),
              maxRadius: z.radius * 1.06,
              life: 0.32,
              maxLife: 0.32,
              tone: 'dark',
              fadeOutDuration: 0.44,
              fadeOutTimer: 0.44,
              expandSpeed: z.radius * 0.22,
            });
            this.zones.push({
              id: this.nextId++,
              kind: 'boss_fracture_scar',
              x: z.x,
              z: z.z,
              tx: z.x,
              tz: z.z,
              radius: z.radius * 1.24,
              innerSafeRadius: innerSafe,
              damagePerTick: 0,
              life: 6.0,
              maxLife: 6.0,
              tickTimer: 99,
              isAwakened: true,
              isDevastating: true,
            });
            if (innerSafe > 0) {
              const midR = (innerSafe + z.radius) * 0.52;
              for (let ex = 0; ex < 3; ex++) {
                const ea = (ex / 3) * Math.PI * 2 + 0.35;
                this.spawnExplosion3D(
                  z.x + Math.cos(ea) * midR,
                  z.z + Math.sin(ea) * midR,
                  Math.max(3.4, (z.radius - innerSafe) * 0.58),
                  'medium',
                  'vermilion'
                );
              }
            } else {
              this.spawnExplosion3D(z.x, z.z, z.radius * 1.08, 'super', 'vermilion');
            }
            const debrisCount = Math.max(6, Math.round((isJump ? 18 : 14) * this.shardBudgetScale));
            this.spawnShards(z.x, 0.85, z.z, 'vermilion', Math.ceil(debrisCount * 0.55), isJump ? 1.4 : 1.22);
            this.spawnShards(z.x, 0.65, z.z, 'clay', Math.floor(debrisCount * 0.45), isJump ? 1.3 : 1.12);
            this.screenShake = Math.max(this.screenShake, isJump ? 7.4 : 6.0);
            this.distortionPulse = Math.max(this.distortionPulse, 0.92);
            gameAudio.playGuillotineSnap(true);
            gameAudio.playHit(true);
          } else {
            this.screenShake = Math.max(this.screenShake, z.isAwakened ? 5.6 : 3.2);
            this.distortionPulse = Math.max(this.distortionPulse, z.isAwakened ? 0.9 : 0.45);
            gameAudio.playHit(true);
          }

          const pDist = Math.hypot(this.playerX - z.x, this.playerZ - z.z);
          if (pDist <= z.radius && pDist >= innerSafe) {
            const devScale = Math.min(1.0, 0.55 + (Math.min(660, this.elapsedSec) / 660) * 0.45);
            const hitDmg = isDev
              ? Math.max(z.damagePerTick, Math.round(this.maxHp * (isJump ? 0.34 : 0.28) * devScale))
              : z.damagePerTick;
            this.takePlayerHit(hitDmg, z.x, z.z, undefined, z.jumpSourceEnemyId);
          }

          if (z.volatileEnemySplashDamage && z.volatileEnemySplashDamage > 0) {
            const blastHits = this.grid.queryRadius(z.x, z.z, z.radius * 1.15, this.splashBuf);
            for (let k = 0; k < blastHits.length; k++) {
              const other = blastHits[k];
              if (other.id !== z.sourceEnemyId && other.hp > 0) {
                other.hp -= z.volatileEnemySplashDamage;
                other.flashTimer = 0.06;
              }
            }
            this.spawnExplosion3D(z.x, z.z, z.radius * 1.15, 'heavy', 'vermilion');
          }

          if (z.isAwakened && innerSafe <= 0) {
            const orbCount = 8 + Math.min(4, this.bossesDefeated * 2);
            for (let o = 0; o < orbCount; o++) {
              const ang = (o / orbCount) * Math.PI * 2 + 0.2;
              const spd = 10.6;
              this.projectiles.push({
                id: this.nextId++,
                kind: 'enemy_orb', attackerId: z.jumpSourceEnemyId,
                x: z.x + Math.cos(ang) * 1.35,
                z: z.z + Math.sin(ang) * 1.35,
                y: 1.15,
                vy: 0,
                vx: Math.cos(ang) * spd,
                vz: Math.sin(ang) * spd,
                radius: 0.62,
                damage: Math.round(z.damagePerTick * 0.72),
                pierce: 1,
                bouncesLeft: 0,
                life: 11.5,
                maxLife: 11.5,
                spin: ang,
                isAwakened: false,
                hitIds: this.acquireHitSet(),
              });
            }
          }
          continue;
        }
        this.zones[writeIdx++] = z;
        continue;
      }

      if (z.kind === 'boss_cleave_telegraph') {
        if (z.life > 0 && z.life < 0.34 && z.isDevastating) {
          const tremor = 1 - z.life / 0.34;
          this.screenShake = Math.max(this.screenShake, 0.32 + tremor * 0.52);
        }
        if (z.life <= 0) {
          const isDev = !!z.isDevastating;
          const halfW = (z.width ?? 3.4) * 0.5;
          const dx = z.tx - z.x;
          const dz = z.tz - z.z;
          const lSq = dx * dx + dz * dz || 1;
          const tProj = Math.max(
            0,
            Math.min(1, ((this.playerX - z.x) * dx + (this.playerZ - z.z) * dz) / lSq)
          );
          const px = z.x + tProj * dx;
          const pz = z.z + tProj * dz;
          if (Math.hypot(this.playerX - px, this.playerZ - pz) <= halfW + 0.65 * this.playerScale) {
            const devScale = Math.min(1.0, 0.55 + (Math.min(660, this.elapsedSec) / 660) * 0.45);
            const cleaveDmg = isDev
              ? Math.max(z.damagePerTick, Math.round(this.maxHp * 0.28 * devScale))
              : z.damagePerTick;
            this.takePlayerHit(cleaveDmg, px, pz);
          }
          this.beams.push({
            id: this.nextId++,
            x1: z.x,
            z1: z.z,
            x2: z.tx,
            z2: z.tz,
            y1: 0.55,
            y2: 0.55,
            width: Math.max(1.35, halfW * 1.05),
            life: isDev ? 0.36 : 0.28,
            maxLife: isDev ? 0.36 : 0.28,
            kind: 'enemy_laser',
            damage: 0,
          });
          for (let s = 0; s < 3; s++) {
            const frac = 0.2 + s * 0.3;
            const sx = z.x + dx * frac;
            const sz = z.z + dz * frac;
            this.rings.push({
              id: this.nextId++,
              x: sx,
              z: sz,
              radius: 0.6,
              maxRadius: halfW * (isDev ? 2.45 : 2.1),
              life: isDev ? 0.42 : 0.34,
              maxLife: isDev ? 0.42 : 0.34,
              tone: 'vermilion',
              showSphere: isDev && s === 1,
            });
            if (isDev) {
              this.spawnExplosion3D(sx, sz, Math.max(3.6, halfW * 1.75), 'heavy', 'vermilion');
              this.zones.push({
                id: this.nextId++,
                kind: 'boss_fracture_scar',
                x: sx,
                z: sz,
                tx: sx,
                tz: sz,
                radius: Math.max(3.8, halfW * 2.1),
                damagePerTick: 0,
                life: 5.2,
                maxLife: 5.2,
                tickTimer: 99,
                isAwakened: true,
                isDevastating: true,
              });
              const cleaveShards = Math.max(3, Math.round(6 * this.shardBudgetScale));
              this.spawnShards(sx, 0.75, sz, s === 1 ? 'vermilion' : 'clay', cleaveShards, 1.25);
            }
          }
          this.screenShake = Math.max(this.screenShake, isDev ? 6.6 : 5.2);
          if (isDev) {
            this.distortionPulse = Math.max(this.distortionPulse, 0.94);
            gameAudio.playGuillotineSnap(true);
          }
          gameAudio.playHit(true);
          continue;
        }
        this.zones[writeIdx++] = z;
        continue;
      }

      if (z.kind === 'boss_pull_well') {
        if (z.life <= 0) continue;
        const pdx = z.x - this.playerX;
        const pdz = z.z - this.playerZ;
        const dist = Math.hypot(pdx, pdz);
        if (dist > 0.45 && dist < z.radius) {
          const strength = z.pullStrength ?? 4.5;
          const falloff = 1 - (dist / z.radius) * 0.45;
          const step = strength * falloff * zDt;
          const candX = this.playerX + (pdx / dist) * step;
          const candZ = this.playerZ + (pdz / dist) * step;
          const safe = constrainToArena(
            this.config.arenaId,
            candX,
            candZ,
            this.playerX,
            this.playerZ,
            0.78 * this.playerScale,
            this.arenaSeed,
            this.arenaConstrainScratch
          );
          this.playerX = safe.x;
          this.playerZ = safe.z;
        }
        this.zones[writeIdx++] = z;
        continue;
      }

      if (z.kind === 'boss_pillar_obstacle') {
        if (z.life <= 0) {
          this.spawnShards(z.x, 1.4, z.z, 'clay', 8, 1.1);
          continue;
        }
        const pdx = this.playerX - z.x;
        const pdz = this.playerZ - z.z;
        const pDist = Math.hypot(pdx, pdz) || 0.001;
        const minR = z.radius + 0.78 * this.playerScale;
        if (pDist < minR) {
          const pushX = z.x + (pdx / pDist) * minR;
          const pushZ = z.z + (pdz / pDist) * minR;
          const safe = constrainToArena(
            this.config.arenaId,
            pushX,
            pushZ,
            this.playerX,
            this.playerZ,
            0.78 * this.playerScale,
            this.arenaSeed,
            this.arenaConstrainScratch
          );
          this.playerX = safe.x;
          this.playerZ = safe.z;
        }
        if (z.tickTimer <= 0) {
          z.tickTimer = 3.4;
          const ang = Math.atan2(this.playerZ - z.z, this.playerX - z.x);
          this.zones.push({
            id: this.nextId++,
            kind: 'enemy_laser_telegraph',
            x: z.x + Math.cos(ang) * (z.radius + 0.3),
            z: z.z + Math.sin(ang) * (z.radius + 0.3),
            tx: z.x + Math.cos(ang) * 26,
            tz: z.z + Math.sin(ang) * 26,
            radius: 1.2,
            damagePerTick: z.damagePerTick,
            life: 1.45,
            maxLife: 1.45,
            lockDuration: 0.95,
            sourceY: 1.65,
            tickTimer: 99,
            isAwakened: false,
            dirAngle: ang,
            beamLen: 26,
            laserPattern: 'sniper',
            beamDuration: 0.32,
            beamWidth: 0.52,
          });
        }
        this.zones[writeIdx++] = z;
        continue;
      }

      if (z.kind === 'healer_aurora_pulse') {
        if (z.life > 0) this.zones[writeIdx++] = z;
        continue;
      }

      if (z.kind === 'chrono_dilation') {
        if (z.life > 0) this.zones[writeIdx++] = z;
        continue;
      }

      if (z.kind === 'enemy_laser_telegraph') {
        let shooter: Enemy | undefined;
        const lockWindow = z.lockDuration ?? 1.0;
        if (z.sourceEnemyId !== undefined) {
          shooter = this.enemyById.get(z.sourceEnemyId);
          if (!shooter || shooter.hp <= 0) continue;
          z.sourceY = this.getEnemyEmitterHeight(shooter);
          let ang = z.dirAngle ?? Math.atan2(z.tz - z.z, z.tx - z.x);
          // Strict 1.0s aim-lock pause before firing: tracking/pre-sweep stops once z.life <= lockWindow!
          if (z.life + zDt > lockWindow && z.life <= lockWindow) {
            gameAudio.playTelegraphLock();
          }
          if (z.life > lockWindow) {
            if (z.trackRatio) {
              const desired = Math.atan2(this.playerZ - shooter.z, this.playerX - shooter.x);
              let diff = desired - ang;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              const maxStep = 2.1 * zDt;
              ang += Math.max(-maxStep, Math.min(maxStep, diff));
              z.dirAngle = ang;
            } else if (z.sweepRate) {
              ang += z.sweepRate * zDt;
              z.dirAngle = ang;
            }
          }
          const len = z.beamLen ?? (z.isAwakened ? 38 : 34);
          const muzzle = shooter.radius + 0.58;
          z.x = shooter.x + Math.cos(ang) * muzzle;
          z.z = shooter.z + Math.sin(ang) * muzzle;
          z.tx = z.x + Math.cos(ang) * len;
          z.tz = z.z + Math.sin(ang) * len;
        }
        if (this.config.arenaId !== 'base') {
          const colRay = raycastArenaObstacles(
            this.config.arenaId,
            z.x,
            z.z,
            z.tx,
            z.tz,
            this.arenaSeed,
            0.08,
            this.columnRayScratch
          );
          if (colRay.hit) {
            z.tx = colRay.x;
            z.tz = colRay.z;
          }
        }

        if (z.life <= 0) {
          const duration = z.beamDuration ?? (z.laserPattern === 'sweep' ? 1.15 : 0.36);
          const width = z.beamWidth ?? (z.isAwakened ? 0.72 : 0.56);
          const beamY = z.sourceY ?? 1.18;
          const beamId = this.nextId++;
          this.beams.push({
            id: beamId,
            x1: z.x,
            z1: z.z,
            x2: z.tx,
            z2: z.tz,
            y1: beamY,
            y2: beamY,
            width,
            life: duration,
            maxLife: duration,
            kind: 'enemy_laser',
            sourceEnemyId: z.sourceEnemyId,
            dirAngle: z.dirAngle,
            beamLen: z.beamLen,
            laserPattern: z.laserPattern,
            angularVel: z.beamAngularVel,
            damage: z.damagePerTick,
            visualColorHex: z.visualColorHex,
          });
          this.screenShake = Math.max(this.screenShake, z.isAwakened ? 2.1 : 1.15);
          const dx = z.tx - z.x;
          const dz = z.tz - z.z;
          const lSq = dx * dx + dz * dz || 1;
          const t = Math.max(
            0,
            Math.min(1, ((this.playerX - z.x) * dx + (this.playerZ - z.z) * dz) / lSq)
          );
          const px = z.x + t * dx;
          const pz = z.z + t * dz;
          const laserHitR = Math.max(0.48, 0.96 * this.playerScale + width * 0.32);
          if (Math.hypot(this.playerX - px, this.playerZ - pz) <= laserHitR) {
            this.enemyLaserHitCooldowns.set(beamId, 0.55);
            this.takePlayerHit(z.damagePerTick, px, pz);
          }

          if ((z.burstRemaining ?? 0) > 0 && shooter && shooter.hp > 0) {
            const nextAng = Math.atan2(this.playerZ - shooter.z, this.playerX - shooter.x);
            const len = z.beamLen ?? 35;
            const muzzle = shooter.radius + 0.58;
            const sx = shooter.x + Math.cos(nextAng) * muzzle;
            const sz = shooter.z + Math.sin(nextAng) * muzzle;
            this.zones.push({
              id: this.nextId++,
              kind: 'enemy_laser_telegraph',
              x: sx,
              z: sz,
              tx: sx + Math.cos(nextAng) * len,
              tz: sz + Math.sin(nextAng) * len,
              radius: 1.4,
              damagePerTick: z.damagePerTick,
              life: 1.15,
              maxLife: 1.15,
              lockDuration: 1.0,
              sourceY: this.getEnemyEmitterHeight(shooter),
              tickTimer: 99,
              isAwakened: z.isAwakened,
              sourceEnemyId: shooter.id,
              dirAngle: nextAng,
              beamLen: len,
              laserPattern: 'burst_rail',
              beamDuration: 0.24,
              beamWidth: z.beamWidth ?? 0.48,
              burstRemaining: (z.burstRemaining ?? 1) - 1,
            });
          }
          continue;
        }
        this.zones[writeIdx++] = z;
        continue;
      }

      if (z.kind === 'tesla_wire' || z.kind === 'pylon_wall') {
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.24;
          const dx = z.tx - z.x;
          const dz = z.tz - z.z;
          const lSq = dx * dx + dz * dz || 1;
          for (let k = 0; k < this.enemies.length; k++) {
            const e = this.enemies[k];
            const t = Math.max(0, Math.min(1, ((e.x - z.x) * dx + (e.z - z.z) * dz) / lSq));
            const px = z.x + t * dx;
            const pz = z.z + t * dz;
            if ((e.x - px) ** 2 + (e.z - pz) ** 2 <= (e.radius + z.radius) ** 2) {
              if (z.kind === 'tesla_wire') {
                if (this.wireHits.has(e.id)) continue;
                this.wireHits.add(e.id);
              }
              this.damageEnemy(e, z.damagePerTick, false);
              if (z.kind === 'tesla_wire') e.slowTimer = Math.max(e.slowTimer ?? 0, 0.7);
            }
          }
        }
        if (z.life > 0) this.zones[writeIdx++] = z;
        continue;
      }

      if (z.kind === 'mortar_crater' || z.kind === 'mortar_barrier') {
        const isCitadel = z.variant === 'mortar_citadel' || z.variant === 'mortar_barricade';
        const wallScale = z.width ?? 1.0;
        const queryR = Math.max(z.radius, isCitadel ? 2.85 * wallScale : 2.35 * wallScale);
        const hits = this.grid.queryRadius(z.x, z.z, queryR, this.queryBuf);
        let repelledAny = false;
        for (let k = 0; k < hits.length; k++) {
          const e = hits[k];
          e.slowTimer = Math.max(e.slowTimer ?? 0, isCitadel ? 0.5 : 0.4);
          if (z.kind === 'mortar_barrier') {
            const dx = e.x - z.x;
            const dz = e.z - z.z;
            const d = Math.hypot(dx, dz) || 1;
            const pushLim = (isCitadel ? 2.35 : 2.15) * wallScale + e.radius;
            if (d < pushLim) {
              if (!this.isEnemyHeavy(e)) {
                const pushSpd = isCitadel ? 13.0 : 8.5;
                e.x += (dx / d) * pushSpd * dt;
                e.z += (dz / d) * pushSpd * dt;
                repelledAny = true;
              } else if (isCitadel && !e.isBoss) {
                // Fortified bastion even resists non-boss heavy units
                e.x += (dx / d) * 6.0 * dt;
                e.z += (dz / d) * 6.0 * dt;
                repelledAny = true;
              }
            }
          }
          if (z.tickTimer <= 0 && (e.x - z.x) ** 2 + (e.z - z.z) ** 2 <= (z.radius + e.radius) ** 2) {
            this.damageEnemy(e, z.damagePerTick, false);
          }
        }
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.36;
          if (z.kind === 'mortar_barrier' && !isCitadel && repelledAny) {
            this.rings.push({
              id: this.nextId++,
              x: z.x,
              z: z.z,
              radius: 0.5,
              maxRadius: z.radius * 1.15,
              life: 0.25,
              maxLife: 0.25,
              tone: 'player',
            });
          }
        }
        if (z.life > 0) {
          this.zones[writeIdx++] = z;
        } else if (z.kind === 'mortar_barrier') {
          // Collapse shockwave when planted monolith pillar crumbles!
          const collapseR = z.radius * 1.3;
          const colHits = this.grid.queryRadius(z.x, z.z, collapseR, this.splashBuf);
          for (let k = 0; k < colHits.length; k++) {
            this.damageEnemy(colHits[k], z.damagePerTick * 4.2, true);
          }
          this.rings.push({
            id: this.nextId++,
            x: z.x,
            z: z.z,
            radius: 0.4,
            maxRadius: collapseR,
            life: 0.28,
            maxLife: 0.28,
            tone: 'brass',
          });
          this.spawnShards(z.x, 0.55, z.z, 'clay', 6, 0.8);
        }
        continue;
      }

      // Persistent Whip Fracture Scar (or brief cosmetic ground cut): matches taut razor whip curve
      if (z.kind === 'whip_scar') {
        const len = Math.min(24.0, z.length ?? 14);
        const age = Math.max(0, Math.min(1, z.maxLife - z.life));
        const open = age * age * (3 - 2 * age);
        const scarW = Math.min(4.8, Math.max(2.2, (z.width ?? 5.0) * 0.45));
        const cosA = z.tx;
        const sinA = z.tz;
        const sideX = -sinA;
        const sideZ = cosA;
        const sweepSign = z.sweepSign ?? 1;

        if (z.damagePerTick > 0 && z.tickTimer <= 0) {
          z.tickTimer = 0.20;
          const midX = z.x + cosA * (len * 0.5);
          const midZ = z.z + sinA * (len * 0.5);
          const hits = this.grid.queryRadius(midX, midZ, len * 0.56 + scarW * 0.6, this.queryBuf);
          for (let k = 0; k < hits.length; k++) {
            const e = hits[k];
            const rx = e.x - z.x;
            const rz = e.z - z.z;
            const along = rx * cosA + rz * sinA;
            if (along < -0.4 || along > len * open + e.radius) continue;
            const t = Math.max(0, Math.min(1, along / Math.max(1, len)));
            const waveAmp = Math.sin(t * Math.PI) * 0.052;
            const centerOff = sweepSign * scarW * (waveAmp * Math.sin(t * 4.4 - 4.2));
            const signedAcross = rx * sideX + rz * sideZ;
            const tipTaper = Math.pow(Math.max(0.12, 1 - t), 0.72);
            const halfBand = Math.max(0.85, scarW * 0.34 * tipTaper);
            if (Math.abs(signedAcross - centerOff) <= halfBand + e.radius) {
              e.slowTimer = Math.max(e.slowTimer ?? 0, 0.45);
              this.damageEnemy(e, z.damagePerTick, false);
            }
          }

          // Emit crisp rising fracture sparks streaming upward out of the glowing whip fissure
          const whipShardCap = Math.round(320 * this.shardBudgetScale);
          if (this.shards.length < whipShardCap) {
            const burstCount = this.shardBudgetScale >= 0.75 ? 3 : 1;
            for (let pIdx = 0; pIdx < burstCount; pIdx++) {
              const t = (0.08 + this.rng() * 0.84) * open;
              const waveAmp = Math.sin(t * Math.PI) * 0.052;
              const centerOff = sweepSign * scarW * (waveAmp * Math.sin(t * 4.4 - 4.2));
              const jitter = (this.rng() - 0.5) * 0.35;
              const px = z.x + cosA * (t * len) + sideX * (centerOff + jitter);
              const pz = z.z + sinA * (t * len) + sideZ * (centerOff + jitter);
              const sSz = 0.085 + this.rng() * 0.10;
              this.shards.push({
                id: this.nextId++,
                shape: 'prism',
                x: px,
                y: 0.14 + this.rng() * 0.24,
                z: pz,
                vx: sideX * (this.rng() - 0.5) * 1.4,
                vy: 3.4 + this.rng() * 3.4,
                vz: sideZ * (this.rng() - 0.5) * 1.4,
                rx: this.rng() * Math.PI,
                ry: this.rng() * Math.PI,
                rz: this.rng() * Math.PI,
                spinX: (this.rng() - 0.5) * 8,
                spinY: (this.rng() - 0.5) * 8,
                spinZ: (this.rng() - 0.5) * 8,
                sx: sSz * 0.55,
                sy: sSz * 2.1,
                sz: sSz * 0.55,
                life: 0.45 + this.rng() * 0.3,
                maxLife: 0.75,
                tone: pIdx === 0 ? 'glitch_light' : 'gold',
              });
            }
          }
        }
        if (z.life > 0) this.zones[writeIdx++] = z;
        continue;
      }

      // Pendulum Dimensional Slash Breach: active dimensional rift & richer geometric fissure VFX at all ranks!
      if (z.kind === 'pendulum_breach') {
        if (z.damagePerTick > 0 && z.life > 0.22 && z.tickTimer <= 0) {
          z.tickTimer = z.isAwakened ? 0.22 : 0.26;
          const len = z.length ?? 40;
          const breachW = z.width ?? 3.6;
          const cosA = z.tx;
          const sinA = z.tz;
          const sideX = -sinA;
          const sideZ = cosA;
          const age = Math.max(0, z.maxLife - z.life);
          const carveT = Math.max(0.08, Math.min(1, age / Math.max(0.15, z.beamDuration ?? 0.65)));
          const activeLen = len * carveT;
          const midX = z.x + cosA * (activeLen * 0.5);
          const midZ = z.z + sinA * (activeLen * 0.5);
          const hits = this.grid.queryRadius(midX, midZ, activeLen * 0.55 + breachW * 0.55, this.queryBuf);
          const halfBand = breachW * (z.isAwakened ? 0.46 : 0.36);
          const isSlowUlt = z.variant === 'pendulum_chrono' || z.variant === 'pendulum_clock';
          const isFractureUlt = z.variant === 'pendulum_quake' || z.variant === 'pendulum_hammer';
          for (let k = 0; k < hits.length; k++) {
            const e = hits[k];
            const rx = e.x - z.x;
            const rz = e.z - z.z;
            const along = rx * cosA + rz * sinA;
            if (along < -0.5 || along > activeLen + e.radius) continue;
            const across = Math.abs(rx * sideX + rz * sideZ);
            if (across <= halfBand + e.radius) {
              if (isSlowUlt) {
                e.slowTimer = Math.max(e.slowTimer ?? 0, 0.7);
              }
              if (isFractureUlt) {
                e.fractureDebuffTimer = Math.max(e.fractureDebuffTimer ?? 0, 1.5);
              }
              if (this.breachHits.has(e.id)) continue;
              this.breachHits.add(e.id);
              this.damageEnemy(e, z.damagePerTick, false);
            }
          }

          // Rising geometric rift crystals & cutting-edge sparks out of the dimensional breach
          const pendShardCap = Math.round(360 * this.shardBudgetScale);
          if (this.shards.length < pendShardCap && carveT > 0.1) {
            const riftCount = z.isAwakened
              ? this.shardBudgetScale >= 0.75 ? 4 : 2
              : this.shardBudgetScale >= 0.75 ? 2 : 1;
            for (let pIdx = 0; pIdx < riftCount; pIdx++) {
              // First spark concentrates near the slicing razor head while carving!
              const nearHead = pIdx === 0 && carveT < 0.96;
              const frac = nearHead
                ? Math.max(0.04, carveT - this.rng() * 0.08)
                : 0.06 + this.rng() * 0.88 * carveT;
              const lat = (this.rng() - 0.5) * breachW * (nearHead ? 0.24 : 0.42);
              const px = z.x + cosA * (frac * len) + sideX * lat;
              const pz = z.z + sinA * (frac * len) + sideZ * lat;
              const sSz = (z.isAwakened ? 0.1 : 0.08) + this.rng() * 0.11;
              this.shards.push({
                id: this.nextId++,
                shape: nearHead ? 'prism' : this.rng() < 0.55 ? 'prism' : 'wedge',
                x: px,
                y: 0.12 + this.rng() * 0.24,
                z: pz,
                vx: sideX * (this.rng() - 0.5) * (nearHead ? 4.2 : 1.9),
                vy: (nearHead ? 5.2 : 3.6) + this.rng() * 4.0,
                vz: sideZ * (this.rng() - 0.5) * (nearHead ? 4.2 : 1.9),
                rx: this.rng() * Math.PI,
                ry: this.rng() * Math.PI,
                rz: this.rng() * Math.PI,
                spinX: (this.rng() - 0.5) * 9,
                spinY: (this.rng() - 0.5) * 9,
                spinZ: (this.rng() - 0.5) * 9,
                sx: sSz * 0.65,
                sy: sSz * 2.25,
                sz: sSz * 0.65,
                life: 0.46 + this.rng() * 0.36,
                maxLife: 0.82,
                tone: z.isAwakened
                  ? pIdx === 0 ? 'gold' : this.rng() < 0.55 ? 'glitch_light' : 'glitch_dark'
                  : this.rng() < 0.6 ? 'glitch_light' : 'glitch_dark',
              });
            }
          }
        }
        if (z.life > 0) this.zones[writeIdx++] = z;
        continue;
      }

      // Origami Optical Prism Ribbon Zones (Sillage)
      if (z.kind === 'trail_tile') {
        const hitCd = z.variant === 'trail_inferno' ? 0.30 : 0.35;
        const slowDur = z.variant === 'trail_inferno' ? 0.52 : 0.38;
        if (z.tickTimer <= 0) {
          z.tickTimer = hitCd;
          const hits = this.grid.queryRadius(z.x, z.z, z.radius, this.queryBuf);
          for (let k = 0; k < hits.length; k++) {
            const e = hits[k];
            e.slowTimer = Math.max(e.slowTimer ?? 0, slowDur);
            if (this.trailHitCooldowns.has(e.id)) continue;
            this.trailHitCooldowns.set(e.id, hitCd);
            this.damageEnemy(e, z.damagePerTick, false);
          }
        }
        if (z.life <= 0) {
          if (z.variant === 'trail_detonate' && !z.snapped && !z.isVisualOnly) {
            // Fouet de Tension: expiring segment snaps taut toward the player
            const distP = Math.hypot(this.playerX - z.x, this.playerZ - z.z);
            if (distP <= 16) {
              this.beams.push({
                id: this.nextId++,
                x1: z.x,
                z1: z.z,
                x2: this.playerX,
                z2: this.playerZ,
                y1: 0.35,
                y2: 0.85,
                width: 0.18,
                life: 0.14,
                maxLife: 0.14,
                kind: 'laser',
                isUlt: true,
              });
            }
            const sliceR = z.radius * 1.25;
            const sliceHits = this.grid.queryRadius(z.x, z.z, sliceR, this.splashBuf);
            for (let k = 0; k < sliceHits.length; k++) {
              this.damageEnemy(sliceHits[k], z.damagePerTick * 2.2, true);
            }
            this.spawnShards(z.x, 0.26, z.z, 'glitch_light', 4, 0.8);
          }
        } else {
          this.zones[writeIdx++] = z;
        }
        continue;
      }

      // Orthogonal Guillotine frame: lock telegraph -> surgical twin-blade cleave
      if (z.kind === 'guillotine_frame') {
        const lockDur = z.lockDuration ?? 0.55;
        const elapsed = z.maxLife - z.life;
        if (!z.snapped && elapsed >= lockDur) {
          z.snapped = true;
          this.screenShake = Math.max(this.screenShake, z.isGrid ? 2.6 : 1.9);
          this.distortionPulse = Math.max(this.distortionPulse, z.isAwakened ? 0.52 : 0.34);
          gameAudio.playGuillotineSnap(z.isAwakened);
          const ang = z.dirAngle ?? 0;
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const r = z.radius;
          const hits = this.grid.queryRadius(z.x, z.z, r * 1.48, this.splashBuf);
          let frameKills = 0;
          let refundedElite = false;
          for (let k = 0; k < hits.length; k++) {
            const e = hits[k];
            if (e.hp <= 0) continue;
            const dx = e.x - z.x;
            const dz = e.z - z.z;
            const lx = dx * cosA + dz * sinA;
            const lz = -dx * sinA + dz * cosA;
            if (Math.abs(lx) <= r + e.radius * 0.5 && Math.abs(lz) <= r + e.radius * 0.5) {
              const onCenterLine = Boolean(
                Math.abs(lx) <= 1.45 ||
                  (z.isGrid &&
                    (Math.abs(lz) <= 1.45 ||
                      Math.abs(Math.abs(lx) - r * 0.5) <= 1.1 ||
                      Math.abs(Math.abs(lz) - r * 0.5) <= 1.1))
              );
              const isVerdictVar = this.weaponVariants.guillotine === 'guillotine_var_verdict';
              let dmg = z.damagePerTick;
              if (onCenterLine) dmg *= isVerdictVar ? 1.88 : 1.45;
              if (isVerdictVar) {
                e.fractureDebuffTimer = Math.max(e.fractureDebuffTimer ?? 0, 3.0);
              }
              if (e.isBoss || e.isElite) {
                dmg *= 1.4; // Specialist anti-Elite/Boss bonus (+40%)
                if (z.variant === 'guillotine_apex' || z.variant === 'guillotine_execute') dmg *= 2.35;
              }
              const execThreshold =
                z.variant === 'guillotine_apex' || z.variant === 'guillotine_execute'
                  ? 0.38
                  : 0.24;
              const willExecute =
                execThreshold > 0 &&
                !e.isBoss &&
                e.hp - dmg * getPlayerDamageMultiplier(this.elapsedSec) <= e.maxHp * execThreshold;
              const wasEliteOrBoss = e.isBoss || e.isElite;
              if (willExecute) {
                this.damageEnemy(e, Math.max(e.hp, dmg), true, true);
                this.spawnShards(e.x, 1.0, e.z, 'gold', 5, 1.0);
                if (this.rings.length < 96) {
                  this.rings.push({
                    id: this.nextId++,
                    x: e.x,
                    z: e.z,
                    radius: 0.45,
                    maxRadius: 3.4,
                    life: 0.24,
                    maxLife: 0.24,
                    tone: 'brass',
                  });
                }
              } else {
                this.damageEnemy(
                  e,
                  dmg,
                  onCenterLine || z.variant === 'guillotine_apex' || z.variant === 'guillotine_execute'
                );
                if (z.variant === 'guillotine_cross' && !this.isEnemyHeavy(e)) {
                  e.vx += (z.x - e.x) * 2.2;
                  e.vz += (z.z - e.z) * 2.2;
                }
              }
              if (e.hp <= 0) frameKills++;
              // Refund 35% cooldown when Guillotine executes/kills an Elite or Boss!
              if (!refundedElite && wasEliteOrBoss && e.hp <= 0 && (this.weaponCooldowns.guillotine ?? 0) > 0) {
                refundedElite = true;
                this.weaponCooldowns.guillotine = (this.weaponCooldowns.guillotine ?? 0) * 0.65;
              }
            }
          }
          if (!refundedElite && frameKills >= 3 && (this.weaponCooldowns.guillotine ?? 0) > 0) {
            this.weaponCooldowns.guillotine = (this.weaponCooldowns.guillotine ?? 0) * 0.82;
          }

          this.rings.push({
            id: this.nextId++,
            x: z.x,
            z: z.z,
            radius: 0.6,
            maxRadius: r * 1.12,
            life: 0.28,
            maxLife: 0.28,
            tone:
              z.variant === 'guillotine_execute' || z.variant === 'guillotine_apex'
                ? 'brass'
                : 'player',
          });
          this.spawnShards(z.x, 0.9, z.z, z.isAwakened ? 'gold' : 'clay', 8, 1.15);

          if (z.variant === 'guillotine_cross' && Math.abs(ang) < 0.05) {
            this.pendingZonesScratch.push({
              id: this.nextId++,
              kind: 'guillotine_frame',
              x: z.x,
              z: z.z,
              tx: z.x,
              tz: z.z,
              radius: r,
              damagePerTick: z.damagePerTick * 0.78,
              life: (0.25 + 0.34) / GUILLOTINE_ATTACK_SPEED,
              maxLife: (0.25 + 0.34) / GUILLOTINE_ATTACK_SPEED,
              lockDuration: 0.25 / GUILLOTINE_ATTACK_SPEED,
              tickTimer: 0,
              dirAngle: Math.PI * 0.25,
              isAwakened: true,
              variant: 'guillotine_cross',
              rank: z.rank,
              snapped: false,
              isGrid: false,
            });
          }
        }
        if (z.life > 0) this.zones[writeIdx++] = z;
        continue;
      }

      // Wormhole Portals (Trous de Ver Catapulte)
      if (z.kind === 'wormhole_in' || z.kind === 'wormhole_out') {
        z.spin = (z.spin ?? 0) + dt * 4.5;
        const doTick = z.tickTimer <= 0;
        if (doTick) z.tickTimer = 0.22;
        if (z.kind === 'wormhole_in') {
          this.beams.push({
            id: this.nextId++,
            x1: z.x,
            z1: z.z,
            x2: z.tx,
            z2: z.tz,
            width: 0.4,
            life: 0.06,
            maxLife: 0.06,
            kind: 'vortex_link',
            y1: 1.05,
            y2: 1.05,
          });
          const targets = this.grid.queryRadius(z.x, z.z, z.radius * 1.32, this.queryBuf);
          for (let k = 0; k < targets.length; k++) {
            const e = targets[k];
            if (doTick) {
              this.damageEnemy(e, z.damagePerTick, false);
            }
            if (this.isEnemyHeavy(e)) continue;
            const dx = z.x - e.x;
            const dz = z.z - e.z;
            const d = Math.hypot(dx, dz) || 1;
            e.x += (dx / d) * 14.5 * dt;
            e.z += (dz / d) * 14.5 * dt;
            if (d < 1.85) {
              // Teleport to exit portal & catapult into crowd with shockwave!
              const exitAng = Math.atan2(z.tz - z.z, z.tx - z.x) + (this.rng() - 0.5) * 0.55;
              const landX = z.tx + Math.cos(exitAng) * 4.8;
              const landZ = z.tz + Math.sin(exitAng) * 4.8;
              e.x = landX;
              e.z = landZ;
              this.damageEnemy(e, z.damagePerTick * 2.8, true);
              const crashHits = this.grid.queryRadius(landX, landZ, 4.2, this.splashBuf);
              for (let c = 0; c < crashHits.length; c++) {
                if (crashHits[c].id !== e.id) {
                  this.damageEnemy(crashHits[c], z.damagePerTick * 1.75, true, true);
                }
              }
              this.rings.push({
                id: this.nextId++,
                x: z.tx,
                z: z.tz,
                radius: 0.5,
                maxRadius: 4.4,
                life: 0.28,
                maxLife: 0.28,
                tone: 'brass',
                showSphere: true,
              });
            }
          }
        } else if (doTick) {
          const outTargets = this.grid.queryRadius(z.x, z.z, z.radius * 1.15, this.queryBuf);
          for (let k = 0; k < outTargets.length; k++) {
            this.damageEnemy(outTargets[k], z.damagePerTick, false);
          }
        }
        if (z.life > 0) this.zones[writeIdx++] = z;
        continue;
      }

      // Singularity Black Hole Rifts: imposing footprint, 50% faster, 2x range, and smooth slower expansion!
      if (z.kind === 'vortex_rift') {
        const elapsed = Math.max(0, z.maxLife - z.life);
        const sR = z.startRadius ?? 2.4;
        const mR = z.maxRadius ?? 5.8;
        const slowGrowT = Math.min(1, elapsed / Math.max(0.8, z.maxLife * 0.72));
        const absorbBonus = Math.min(
          z.variant === 'vortex_supernova' ? 2.6 : 1.45,
          (z.absorbedCount ?? 0) * (z.variant === 'vortex_supernova' ? 0.11 : 0.07)
        );
        z.radius = Math.min(
          mR * (z.variant === 'vortex_supernova' ? 1.32 : 1.18),
          sR + (mR - sR) * slowGrowT + absorbBonus
        );

        if (z.vortexIsCollapsing) {
          // Keep the sink centered where the flight ended.
        } else if (z.variant === 'vortex_binary') {
          z.spin = (z.spin ?? 0) + dt * 2.2;
          z.x = z.tx + Math.cos(z.spin) * 3.1;
          z.z = z.tz + Math.sin(z.spin) * 3.1;
          if (z.linkedId !== undefined) {
            let partner: ActiveZone | undefined;
            for (let oi = 0; oi < this.zones.length; oi++) {
              if (this.zones[oi].id === z.linkedId) {
                partner = this.zones[oi];
                break;
              }
            }
            if (partner && z.id < partner.id) {
              this.beams.push({
                id: this.nextId++,
                x1: z.x,
                z1: z.z,
                x2: partner.x,
                z2: partner.z,
                width: 0.42,
                life: 0.06,
                maxLife: 0.06,
                kind: 'vortex_link',
                y1: 1.15,
                y2: 1.15,
              });
              if (z.tickTimer <= 0) {
                const ldx = partner.x - z.x;
                const ldz = partner.z - z.z;
                const lSq = ldx * ldx + ldz * ldz || 1;
                for (let k = 0; k < this.enemies.length; k++) {
                  const en = this.enemies[k];
                  const t = Math.max(0, Math.min(1, ((en.x - z.x) * ldx + (en.z - z.z) * ldz) / lSq));
                  const px = z.x + t * ldx;
                  const pz = z.z + t * ldz;
                  if ((en.x - px) ** 2 + (en.z - pz) ** 2 <= (en.radius + 0.9) ** 2) {
                    this.damageEnemy(en, z.damagePerTick * 1.15, false);
                  }
                }
              }
            }
          }
        } else {
          // Singularity Black Hole glides into the swarm and lingers over packs
          z.x += z.tx * dt;
          z.z += z.tz * dt;
          const curSpd = Math.hypot(z.tx, z.tz) || 0.001;
          const minCruise = 1.75;
          if (curSpd > minCruise) {
            const damp = Math.exp(-1.55 * dt);
            z.tx *= damp;
            z.tz *= damp;
          } else {
            const factor = minCruise / curSpd;
            z.tx *= factor;
            z.tz *= factor;
          }
          z.spin = (z.spin ?? 0) + dt * 3.4;
        }

        // Supernova swallows enemy projectiles to grow even further!
        if (z.variant === 'vortex_supernova') {
          for (let pIdx = 0; pIdx < this.projectiles.length; pIdx++) {
            const pr = this.projectiles[pIdx];
            if ((pr.kind === 'enemy_orb' || pr.kind === 'enemy_arrow') && pr.life > 0) {
              const pdx = pr.x - z.x;
              const pdz = pr.z - z.z;
              if (pdx * pdx + pdz * pdz <= z.radius * z.radius) {
                pr.life = 0;
                z.absorbedCount = (z.absorbedCount ?? 0) + 1;
              }
            }
          }
        }

        // Hawking / Supernova periodic slicing shock ring every 0.65s (0.45s for Supernova)
        if (z.variant === 'vortex_hawking' || z.variant === 'vortex_supernova') {
          const ringStep = z.variant === 'vortex_supernova' ? 0.45 : 0.65;
          z.subTickTimer = (z.subTickTimer ?? ringStep) - dt * reloadMult;
          if (z.subTickTimer <= 0) {
            z.subTickTimer = ringStep;
            if (z.variant === 'vortex_supernova') gameAudio.playVortexSupernova();
            const pulseR = z.radius * 1.7;
            const hHits = this.grid.queryRadius(z.x, z.z, pulseR, this.splashBuf);
            const ringMult = z.variant === 'vortex_supernova' ? 4.2 : 1.35;
            for (let k = 0; k < hHits.length; k++) {
              this.damageEnemy(hHits[k], z.damagePerTick * ringMult, true);
            }
            this.rings.push({
              id: this.nextId++,
              x: z.x,
              z: z.z,
              radius: 0.5,
              maxRadius: pulseR,
              life: 0.3,
              maxLife: 0.3,
              tone: 'brass',
            });
          }
        }

        const vRank = this.weaponRanks.vortex ?? 1;
        const vTargets = this.grid.queryRadius(z.x, z.z, z.radius * 1.5, this.queryBuf);
        if (vTargets.length > (z.absorbedCount ?? 0)) {
          z.absorbedCount = Math.min(25, vTargets.length);
        }

        if (!z.vortexIsCollapsing) {
          // --- ACTIVE FLIGHT PHASE ---
          // Non-boss enemies gravitate (orbit) around the black hole while being carried farther away
          const orbitR = z.radius * 0.62;
          for (let k = 0; k < vTargets.length; k++) {
            const e = vTargets[k];
            if (e.hp <= 0) continue;
            const dx = z.x - e.x;
            const dz = z.z - e.z;
            const dist = Math.hypot(dx, dz) || 1;

            if (!e.isBoss) {
              // Tangential orbital velocity
              const tangX = -dz / dist;
              const tangZ = dx / dist;
              const orbitSpeed = 11.5 + (vRank <= 3 ? 2.5 : 1.0);
              e.x += tangX * orbitSpeed * dt;
              e.z += tangZ * orbitSpeed * dt;

              // Radial spring toward orbit ring (push/pull to maintain ring without instantly crushing)
              const radialDelta = dist - orbitR;
              const radialStrength = Math.sign(radialDelta) * Math.min(Math.abs(radialDelta), 5.5) * 2.8 * dt;
              e.x += (dx / dist) * radialStrength;
              e.z += (dz / dist) * radialStrength;

              // Carried forward along vortex velocity away from player
              if (z.variant !== 'vortex_binary') e.x += z.tx * dt * 0.72;
              if (z.variant !== 'vortex_binary') e.z += z.tz * dt * 0.72;
            } else {
              // Bosses only experience slight drag
              e.x += (dx / dist) * 1.8 * dt;
              e.z += (dz / dist) * 1.8 * dt;
            }

            // Continuous tick damage
            if (z.tickTimer <= 0) {
              this.damageEnemy(e, z.damagePerTick, false);
            }
          }
          if (z.tickTimer <= 0) z.tickTimer += 0.08;

          if (z.life > 0) {
            this.zones[writeIdx++] = z;
          } else {
            // Initiate 1.5s Dimensional Glass Hole Sink Phase
            z.vortexIsCollapsing = true;
            z.vortexCollapseTimer = 1.5;
            z.vortexMaxCollapseTimer = 1.5;
            gameAudio.playVortexSink();
            this.zones[writeIdx++] = z;
          }
        } else {
          // --- 1.5s DIMENSIONAL GLASS HOLE SINK PHASE ---
          z.vortexCollapseTimer = (z.vortexCollapseTimer ?? 1.5) - dt;
          const cProg = 1.0 - Math.max(0, z.vortexCollapseTimer) / 1.5;
          const oneShotThreshold = z.damagePerTick * 2.0 * getPlayerDamageMultiplier(this.elapsedSec); // enemies that can be devoured / one-shot
          const sinkDoubleDmg = z.damagePerTick * 2.0;

          for (let k = 0; k < vTargets.length; k++) {
            const e = vTargets[k];
            if (e.hp <= 0) continue;
            const dx = z.x - e.x;
            const dz = z.z - e.z;
            const dist = Math.hypot(dx, dz) || 1;

            if (!e.isBoss) {
              if (e.hp > oneShotThreshold) {
                // Cannot one-shot: violently repelled outward from the collapsing sink!
                const repelSpd = 18.0 * (1 - cProg * 0.35);
                e.x += (-dx / dist) * repelSpd * dt;
                e.z += (-dz / dist) * repelSpd * dt;
              } else {
                // One-shotable / weak: slowly attracted inward into the glass wormhole sink!
                const pullSpd = 5.2 + cProg * 4.0;
                e.x += (dx / dist) * pullSpd * dt;
                e.z += (dz / dist) * pullSpd * dt;
                if (dist < 0.65 || cProg >= 1) {
                  // Devoured into the dimensional abyss!
                  this.damageEnemy(e, sinkDoubleDmg, true);
                  this.spawnShards(e.x, 0.4, e.z, 'clay', 4, 0.35);
                }
              }
            }

            // Double damage during the 1.5s collapse
            if (z.tickTimer <= 0 && (e.isBoss || e.hp > oneShotThreshold)) {
              this.damageEnemy(e, sinkDoubleDmg, true);
            }
          }
          if (z.tickTimer <= 0) z.tickTimer += 0.08;

          if ((z.vortexCollapseTimer ?? 0) > 0) {
            this.zones[writeIdx++] = z;
          } else {
            // Final dissipation burst
            this.spawnShards(z.x, 0.18, z.z, 'clay', 5, 0.32);
            this.screenShake = Math.max(this.screenShake, 0.35);
          }
        }
        continue;
      }

      // Sillage Closed-Loop Polygon (Prism Flash / Persistent Crystal Cage for trail_inferno)
      if (z.kind === 'trail_polygon_flash') {
        if (z.variant === 'trail_inferno' && !z.isVisualOnly) {
          const pullR = z.radius + 1.8;
          const caged = this.grid.queryRadius(z.x, z.z, pullR, this.splashBuf);
          const tickDue = z.tickTimer <= 0;
          if (tickDue) z.tickTimer = 0.34;

          for (let k = 0; k < caged.length; k++) {
            const en = caged[k];
            if (en.hp <= 0) continue;
            en.slowTimer = Math.max(en.slowTimer ?? 0, 0.45);
            if (!en.isBoss) {
              const dx = z.x - en.x;
              const dz = z.z - en.z;
              const dist = Math.hypot(dx, dz) || 1;
              const heavy = this.isEnemyHeavy(en);
              const pull = (heavy ? 2.0 : dist > z.radius * 0.72 ? 8.2 : 5.4) * dt;
              if (dist > 0.35) {
                const step = Math.min(dist - 0.3, pull);
                en.x += (dx / dist) * step;
                en.z += (dz / dist) * step;
              }
            }
            if (tickDue) {
              this.damageEnemy(en, z.damagePerTick * 0.2, false);
            }
          }

          if (z.life <= 0) {
            // Crystal Cage implosion burst
            const imploHits = this.grid.queryRadius(z.x, z.z, z.radius * 1.12, this.splashBuf);
            for (let k = 0; k < imploHits.length; k++) {
              const en = imploHits[k];
              this.damageEnemy(en, z.damagePerTick, true);
              en.stunTimer = Math.max(en.stunTimer ?? 0, 0.9);
              en.fractureDebuffTimer = Math.max(en.fractureDebuffTimer ?? 0, 3.5);
            }
            this.spawnExplosion3D(z.x, z.z, z.radius, 'heavy', 'player');
            this.spawnShards(z.x, 0.55, z.z, 'glitch_light', 14, 1.15);
            this.spawnShards(z.x, 0.4, z.z, 'gold', 6, 0.95);
            this.screenShake = Math.max(this.screenShake, 3.0);
            gameAudio.playHit(true);
            continue;
          }
        }
        if (z.life > 0) this.zones[writeIdx++] = z;
        continue;
      }

      // Celestial Prism (prism_node): 5-Phase Lifecycle (1s descent -> 2.0s slower lock/charge -> 0.1s laser travel to ground -> 1.0s Bifröst strike -> 4.0s scorch mark)
      if (z.kind === 'prism_node') {
        const age = Math.max(0, z.maxLife - z.life);

        // 50% faster tracking during descent and lock (age < 3.0s at 12.75 u/s),
        // then continues moving 2x slower while firing (3.0s <= age < 4.1s at 6.375 u/s).
        if (age < 4.1) {
          const target = this.prismTarget(z.x, z.z, 12) ?? this.prismTarget(this.playerX, this.playerZ, 24);
          if (target) {
            const trackSpeed = age < 3.0 ? 12.75 : 6.375;
            const dx = target.x - z.x, dz = target.z - z.z;
            const step = Math.min(1, trackSpeed * dt / (Math.hypot(dx, dz) || 1));
            z.tx = z.x += dx * step;
            z.tz = z.z += dz * step;
          }
        }
        if (age < 1.0) {
          // One-second ease-out descent from spawn height to hover height.
          const t = Math.min(1, age / 1.0);
          const ease = 1 - Math.pow(1 - t, 3);
          z.sourceY = PRISM_SPAWN_HEIGHT - (PRISM_SPAWN_HEIGHT - PRISM_HOVER_HEIGHT) * ease;
          z.spin = (z.spin ?? 0) + dt * (3.0 + t * 5.0);
          z.prismFlash = t * 0.35;
        } else if (age < 3.0) {
          // Phase 1: Hover, Energy Aspiration & Laser Lock Concentration in 2.0s (+0.5s)
          if (!z.prismChargeSoundPlayed) {
            z.prismChargeSoundPlayed = true;
            if (!z.isVisualOnly) gameAudio.playPrismCharge();
          }
          const chargeT = (age - 1.0) / 2.0;
          z.sourceY = PRISM_HOVER_HEIGHT + Math.sin(this.elapsedSec * 14.0) * (0.04 + chargeT * 0.08);
          z.spin = (z.spin ?? 0) + dt * (8.0 + chargeT * 22.0);
          z.prismFlash = 0.35 + chargeT * 0.65;
          z.tickTimer = 0;
          z.subTickTimer = 0;

          if (!z.isVisualOnly) {
            // Inward aspiration of ambient light & slight pull on nearby enemies
            const suctionR = Math.max(9.0, z.radius * 2.2);
            const pullForce = (2.4 + chargeT * 3.8) * dt;
            const pullHits = this.grid.queryRadius(z.x, z.z, suctionR, this.splashBuf);
            for (let k = 0; k < pullHits.length; k++) {
              const en = pullHits[k];
              if (en.hp <= 0 || this.isEnemyHeavy(en)) continue;
              const edx = z.x - en.x;
              const edz = z.z - en.z;
              const edist = Math.hypot(edx, edz) || 1;
              if (edist > 0.4) {
                const str = (1 - edist / suctionR) * pullForce;
                en.x += (edx / edist) * str;
                en.z += (edz / edist) * str;
              }
            }
          }
        } else if (age < 3.1) {
          // Phase 2a: Laser leaves prism and travels downward to the ground over 100ms (no ground impact yet)
          if (!z.bifrostTriggered) {
            z.bifrostTriggered = true;
            z.subTickTimer = 0;
            z.tickTimer = 0;
            if (!z.isVisualOnly) gameAudio.playPrismBifrost();
          }
          z.sourceY = PRISM_HOVER_HEIGHT;
          z.spin = (z.spin ?? 0) + dt * 28.0;
          z.prismFlash = 1.0;
        } else if (age < 4.1) {
          // Phase 2b: Brutal Bifröst Ground Impact Strike for 1.0s once laser reaches floor
          if (!z.bifrostTriggered) {
            z.bifrostTriggered = true;
            if (!z.isVisualOnly) gameAudio.playPrismBifrost();
          }
          if (!z.isVisualOnly) {
            if (age < 3.2) {
              this.screenShake = Math.max(this.screenShake, 0.65);
              this.distortionPulse = Math.max(this.distortionPulse, 0.85);
            } else {
              this.screenShake = Math.max(this.screenShake, 0.35);
            }
          }
          z.sourceY = PRISM_HOVER_HEIGHT;
          z.spin = (z.spin ?? 0) + dt * 28.0;
          z.prismFlash = 1.0;

          // Purely visual mini-explosion every 0.1s at the laser ground impact point
          z.subTickTimer = (z.subTickTimer ?? 0) - dt;
          if (z.subTickTimer <= 0) {
            z.subTickTimer = Math.max(0.02, z.subTickTimer + 0.1);
            this.spawnPrismImpactMiniExplosion(z.x, z.z, z.radius);
          }

          // Devastating continuous tick damage across radius (local shooter only)
          if (!z.isVisualOnly && z.tickTimer <= 0) {
            z.tickTimer += 0.08;
            const hits = this.grid.queryRadius(z.x, z.z, z.radius, this.splashBuf);
            for (let k = 0; k < hits.length; k++) {
              const en = hits[k];
              if (en.hp <= 0) continue;
              const dSq = (en.x - z.x) ** 2 + (en.z - z.z) ** 2;
              if (dSq <= (en.radius + z.radius) ** 2) {
                this.damageEnemy(en, z.damagePerTick * 0.95, true, false);
                if (!this.isEnemyHeavy(en)) {
                  const dist = Math.sqrt(dSq) || 1;
                  en.x += ((en.x - z.x) / dist) * 0.28;
                  en.z += ((en.z - z.z) / dist) * 0.28;
                }
              }
            }
          }
        } else {
          // Phase 3: Subtle darkened ground mark fade out over 4.0s
          z.sourceY = -999; // crystal dissipated
          z.prismFlash = 0;
          // Residual smoldering tick every 0.35s (local shooter only)
          if (!z.isVisualOnly && z.tickTimer <= 0) {
            z.tickTimer = 0.35;
            const runeFade = Math.max(0, (8.1 - age) / 4.0);
            if (runeFade > 0.2) {
              const burns = this.grid.queryRadius(z.x, z.z, z.radius * 0.85, this.splashBuf);
              for (let k = 0; k < burns.length; k++) {
                this.damageEnemy(burns[k], z.damagePerTick * 0.18 * runeFade, false, false);
              }
            }
          }
        }

        if (z.life > 0) this.zones[writeIdx++] = z;
        continue;
      }

      if (z.kind === 'relic_singularity') {
        const pullR = z.radius * 1.18;
        const targets = this.grid.queryRadius(z.x, z.z, pullR, this.queryBuf);
        for (let k = 0; k < targets.length; k++) {
          const en = targets[k];
          if (en.hp <= 0 || this.isEnemyHeavy(en)) continue;
          const dx = z.x - en.x;
          const dz = z.z - en.z;
          const d = Math.hypot(dx, dz) || 1;
          if (d < 0.75) continue;
          const ux = dx / d;
          const uz = dz / d;
          const falloff = 0.45 + 0.55 * Math.max(0, 1 - d / pullR);
          const pullSpd = 12.5 * falloff;
          const swirlSpd = 4.6 * falloff;
          const candX = en.x + (ux * pullSpd - uz * swirlSpd) * dt;
          const candZ = en.z + (uz * pullSpd + ux * swirlSpd) * dt;
          const cRes = constrainToArena(
            this.config.arenaId,
            candX,
            candZ,
            en.x,
            en.z,
            en.radius * 0.72,
            this.arenaSeed,
            this.arenaConstrainScratch
          );
          en.x = cRes.x;
          en.z = cRes.z;
        }
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.2;
          const crushHits = this.grid.queryRadius(z.x, z.z, z.radius * 0.92, this.splashBuf);
          for (let k = 0; k < crushHits.length; k++) {
            const en = crushHits[k];
            if (en.hp > 0) {
              this.damageEnemy(en, z.damagePerTick, false);
            }
          }
          if (this.rings.length < 72) {
            this.rings.push({
              id: this.nextId++,
              x: z.x,
              z: z.z,
              radius: z.radius * 0.78,
              maxRadius: 0.4,
              life: 0.22,
              maxLife: 0.22,
              tone: 'player',
            });
          }
        }
        if (z.life > 0) {
          this.zones[writeIdx++] = z;
        } else {
          const endHits = this.grid.queryRadius(z.x, z.z, z.radius * 0.85, this.splashBuf);
          for (let k = 0; k < endHits.length; k++) {
            this.damageEnemy(endHits[k], z.damagePerTick * 2.4, true);
          }
          this.spawnExplosion3D(z.x, z.z, z.radius * 0.78, 'medium', 'player');
        }
        continue;
      }

      // Pylon floating luminous orb: smooth gravitational trajectory deflection (no violent center snapping!)
      const isBlackholePylon = z.variant === 'pylon_blackhole';
      const isGravPylonVar = this.weaponVariants.pylon === 'pylon_var_gravity';
      const isNetPylonVar = this.weaponVariants.pylon === 'pylon_var_network';
      const fieldR = z.radius * 1.32;
      const targets = this.grid.queryRadius(z.x, z.z, fieldR, this.queryBuf);
      for (let k = 0; k < targets.length; k++) {
        const e = targets[k];
        if (this.isEnemyHeavy(e)) continue;
        const dx = z.x - e.x;
        const dz = z.z - e.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d < 1.35) continue;
        const ux = dx / d;
        const uz = dz / d;
        const innerFade = Math.min(1, Math.max(0, (d - 1.35) / 1.8));
        const outerFade = Math.min(1, Math.max(0, 1 - d / fieldR));
        const envelope = innerFade * (0.35 + 0.65 * outerFade);
        const gravVarMult = isGravPylonVar ? 1.38 : 1.0;
        const radialStrength = (isBlackholePylon ? 6.2 : z.isAwakened ? 2.8 : 1.9) * gravVarMult * envelope;
        const swirlStrength = (isBlackholePylon ? 3.2 : 2.3) * envelope;
        const swirlDir = (z.id & 1) === 0 ? 1 : -1;
        const tangX = -uz * swirlDir;
        const tangZ = ux * swirlDir;
        const candX = e.x + (ux * radialStrength + tangX * swirlStrength) * dt;
        const candZ = e.z + (uz * radialStrength + tangZ * swirlStrength) * dt;
        const cRes = constrainToArena(
          this.config.arenaId,
          candX,
          candZ,
          e.x,
          e.z,
          e.radius * 0.72,
          this.arenaSeed,
          this.arenaConstrainScratch
        );
        e.x = cRes.x;
        e.z = cRes.z;
      }

      // Pylon Overclock also magnetizes nearby XP crystals!
      if (z.variant === 'pylon_overclock') {
        const magSq = (z.radius * 2.4) * (z.radius * 2.4);
        for (let ci = 0; ci < this.crystals.length; ci++) {
          const cr = this.crystals[ci];
          if (!cr.relicType && !cr.magnetized) {
            const cdx = cr.x - z.x;
            const cdz = cr.z - z.z;
            if (cdx * cdx + cdz * cdz <= magSq) cr.magnetized = true;
          }
        }
      }

      if (z.tickTimer <= 0) {
        const baseTick = z.variant === 'pylon_overclock' ? 0.22 : 0.38;
        z.tickTimer = isNetPylonVar ? baseTick * 0.8 : baseTick;
        const arcTargets = this.grid.queryRadius(z.x, z.z, z.radius * 1.25, this.queryBuf);
        if (arcTargets.length > 0) {
          arcTargets.sort(
            (a, b) =>
              (a.x - z.x) * (a.x - z.x) +
              (a.z - z.z) * (a.z - z.z) -
              ((b.x - z.x) * (b.x - z.x) + (b.z - z.z) * (b.z - z.z))
          );
          const pylonRank = z.rank ?? (z.isAwakened ? 6 : 1);
          const orbY = 2.55 + pylonRank * 0.36;
          const isSpire = z.variant === 'pylon_spire' || z.variant === 'pylon_wall';
          const maxArcs =
            isSpire
              ? 4
              : z.variant === 'pylon_blackhole'
                ? 3
                : z.isAwakened
                  ? 2
                  : 1;
          for (let tIdx = 0; tIdx < Math.min(maxArcs, arcTargets.length); tIdx++) {
            const tgt = arcTargets[tIdx];
            this.beams.push({
              id: this.nextId++,
              x1: z.x,
              z1: z.z,
              y1: orbY,
              x2: tgt.x,
              z2: tgt.z,
              y2: 0.85,
              width: isSpire ? 0.36 : 0.3,
              life: 0.2,
              maxLife: 0.2,
              kind: 'arc',
            });
            this.damageEnemy(tgt, z.damagePerTick, isSpire);
            tgt.stunTimer = Math.max(tgt.stunTimer ?? 0, 0.22);
          }
        }
      }

      if (z.life > 0) {
        this.zones[writeIdx++] = z;
      } else {
        const boomMult = z.variant === 'pylon_blackhole' ? 4.4 : 2.6;
        const boomHits = this.grid.queryRadius(z.x, z.z, z.radius * 1.15, this.splashBuf);
        for (let k = 0; k < boomHits.length; k++) {
          this.damageEnemy(boomHits[k], z.damagePerTick * boomMult, true);
        }
        this.spawnExplosion3D(
          z.x,
          z.z,
          z.radius * 1.18,
          z.variant === 'pylon_blackhole' ? 'heavy' : 'medium',
          'player'
        );
        gameAudio.playHit(false);
      }
    }

    this.activeDamageWeapon = null;
    this.activeMasteryCritChance = 0;
    this.activeMasteryCritDamage = 0;
    this.zones.length = writeIdx;
    if (this.pendingZonesScratch.length > 0) {
      for (let i = 0; i < this.pendingZonesScratch.length; i++) {
        this.zones.push(this.pendingZonesScratch[i]);
      }
      this.pendingZonesScratch.length = 0;
    }
  }

  private updateEnemies(rawDt: number, reloadMult = 1): void {
    const fogSlowMult =
      this.atmosphericEventKind === 'fog' ? 1 - 0.14 * this.atmosphericEventBlend : 1.0;
    const dt = (this.hostileDt(rawDt)) * fogSlowMult;
    let writeIdx = 0;
    const maxLeash = Math.max(118, this.frustumHalfH * 3.5);

    // Count active hostile projectiles once per tick to cap bullet density cleanly (zero-GC)
    let activeHostileProjCount = 0;
    for (let p = 0; p < this.projectiles.length; p++) {
      const pk = this.projectiles[p].kind;
      if (pk === 'enemy_orb' || pk === 'enemy_arrow' || pk === 'enemy_lob') {
        activeHostileProjCount++;
      }
    }
    const MAX_HOSTILE_PROJECTILES = 16;
    const CHARGE_GATE_PROJECTILES = 14;
    const MAX_BOSS_HOSTILE_PROJECTILES = 26;
    let nonBossShotsThisTick = 0;

    // Aura propagation pass: Giant ('big'), Phasic ('phase'), and Warlord ('miniboss') carriers empower nearby allies
    for (let i = 0; i < this.enemies.length; i++) {
      this.enemies[i].auraGiantStrength = 0;
      this.enemies[i].auraPhaseStrength = 0;
      this.enemies[i].auraWarlordStrength = 0;
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const carrier = this.enemies[i];
      if (carrier.hp <= 0) continue;
      if (carrier.modifier === 'big') {
        const auraR = 8.5 + carrier.radius;
        const near = this.grid.queryRadius(carrier.x, carrier.z, auraR, this.queryBuf);
        for (let k = 0; k < near.length; k++) {
          const ally = near[k];
          if (
            ally.id === carrier.id ||
            ally.isBoss ||
            ally.modifier === 'big' ||
            ally.modifier === 'miniboss'
          ) {
            continue;
          }
          ally.auraGiantStrength = 1;
          if (!ally.auraGiantBonusApplied) {
            const hpBonus = Math.max(1, Math.round(ally.maxHp * 0.22));
            ally.maxHp += hpBonus;
            ally.hp += hpBonus;
            ally.auraGiantBonusApplied = true;
          }
        }
      } else if (carrier.modifier === 'phase') {
        const auraR = 8.2 + carrier.radius;
        const near = this.grid.queryRadius(carrier.x, carrier.z, auraR, this.queryBuf);
        for (let k = 0; k < near.length; k++) {
          const ally = near[k];
          if (
            ally.id === carrier.id ||
            ally.isBoss ||
            ally.modifier === 'phase' ||
            ally.modifier === 'miniboss'
          ) {
            continue;
          }
          ally.auraPhaseStrength = 1;
        }
      } else if (carrier.modifier === 'miniboss') {
        const auraR = 10.5 + carrier.radius;
        const near = this.grid.queryRadius(carrier.x, carrier.z, auraR, this.queryBuf);
        for (let k = 0; k < near.length; k++) {
          const ally = near[k];
          if (ally.id === carrier.id || ally.isBoss || ally.modifier === 'miniboss') {
            continue;
          }
          ally.auraWarlordStrength = 1;
        }
      }
    }

    // Track all bosses and enemies currently charging/telegraphing/firing a laser so their movement is slowed by 50%
    this.activeLaserShooterIds.clear();
    for (let bi = 0; bi < this.beams.length; bi++) {
      const b = this.beams[bi];
      if (b.kind === 'enemy_laser' && b.sourceEnemyId !== undefined) {
        this.activeLaserShooterIds.add(b.sourceEnemyId);
      }
    }
    for (let zi = 0; zi < this.zones.length; zi++) {
      const z = this.zones[zi];
      if (z.kind === 'enemy_laser_telegraph' && z.sourceEnemyId !== undefined) {
        this.activeLaserShooterIds.add(z.sourceEnemyId);
      }
    }

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.enemyById.delete(e.id);
        this.navSteerCache.delete(e.id);
        this.handleEnemyKilled(e);
        continue;
      }

      if (e.flashTimer > 0) e.flashTimer = Math.max(0, e.flashTimer - rawDt);
      if (e.phaseCooldown && e.phaseCooldown > 0) e.phaseCooldown = Math.max(0, e.phaseCooldown - dt);
      if (e.slowTimer && e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.slowRecoverTimer && e.slowRecoverTimer > 0) {
        e.slowRecoverTimer = Math.max(0, e.slowRecoverTimer - dt);
      }
      if (e.stunTimer && e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
      if (e.fractureDebuffTimer && e.fractureDebuffTimer > 0) {
        e.fractureDebuffTimer = Math.max(0, e.fractureDebuffTimer - dt);
      }
      if (e.resonanceTimer && e.resonanceTimer > 0) {
        e.resonanceTimer = Math.max(0, e.resonanceTimer - dt);
        e.resonanceTickTimer = (e.resonanceTickTimer ?? 0.55) - dt * reloadMult;
        if (e.resonanceTickTimer <= 0) {
          e.resonanceTickTimer = 0.62;
          const isCrescendo = e.resonanceVariant === 'diapason_crescendo';
          if (isCrescendo) {
            e.resonanceStacks = Math.min(5, (e.resonanceStacks ?? 0) + 1);
          }
          const stacks = Math.min(5, e.resonanceStacks ?? 0);
          const stackMult = isCrescendo ? 1 + stacks * 0.22 : 1.0;
          const overtoneRMult = this.weaponVariants.diapason === 'diapason_var_overtone' ? 1.24 : 1.0;
          const isNullVar = this.weaponVariants.diapason === 'diapason_var_null';
          const isRequiem = e.resonanceVariant === 'diapason_requiem' || e.resonanceVariant === 'diapason_silence';
          const pulseR = (3.65 + stacks * 0.32) * 0.85 * overtoneRMult * Math.min(2.5, this.cachedFrameAreaMult);
          const pDmg = (e.resonanceDamage ?? 4) * stackMult * (isRequiem ? 1.62 : 1.0);
          const hits = this.grid.queryRadius(e.x, e.z, pulseR, this.resonanceScratchBuf);
          const prevWep = this.activeDamageWeapon;
          this.activeDamageWeapon = 'diapason';
          for (let k = 0; k < hits.length; k++) {
            const h = hits[k];
            const bossRequiemMult = isRequiem && (h.isBoss || h.isElite) ? 1.25 : 1.0;
            this.damageEnemy(h, pDmg * bossRequiemMult, isCrescendo && stacks >= 4);
            if (isNullVar) h.slowTimer = Math.max(h.slowTimer ?? 0, 0.85);
            if (isRequiem) h.fractureDebuffTimer = Math.max(h.fractureDebuffTimer ?? 0, 3.2);
          }
          this.activeDamageWeapon = prevWep;
          if (this.rings.length < 44) {
            this.rings.push({
              id: this.nextId++,
              x: e.x,
              z: e.z,
              radius: 0.35,
              maxRadius: pulseR * 0.96,
              life: 0.25,
              maxLife: 0.25,
              tone: isRequiem || (isCrescendo && stacks >= 3) ? 'brass' : 'player',
            });
          }
        }
        if (e.resonanceTimer <= 0) {
          e.resonanceStacks = 0;
          e.resonanceGroupId = undefined;
        }
      }
      if (e.spawnAnim < 0.3) e.spawnAnim = Math.min(0.3, e.spawnAnim + rawDt);
      if (e.invulnTimer && e.invulnTimer > 0) e.invulnTimer = Math.max(0, e.invulnTimer - dt);

      e.rotX += dt * 1.1;
      e.rotY += dt * 1.4;
      e.rotZ += dt * 0.9;

      // Glitch modifier (Units & Bosses): 0.22s anticipation flash then spatial shear dash clamped >= 4.2m from player
      if (e.modifier === 'glitch' && e.teleportCooldown !== undefined) {
        if (e.glitchAnticipationTimer && e.glitchAnticipationTimer > 0) {
          e.glitchAnticipationTimer = Math.max(0, e.glitchAnticipationTimer - dt);
          e.flashTimer = Math.max(e.flashTimer, 0.14);
          if (e.glitchAnticipationTimer <= 0) {
            this.spawnGlitchBurst(e.x, e.z, e.isBoss ? 1.8 : 1.0);
            let spot = this.pickValidPosition(e.isBoss ? 9.5 : 7.5, e.isBoss ? 17 : 15);
            const spDx = spot.x - this.playerX;
            const spDz = spot.z - this.playerZ;
            const spDist = Math.hypot(spDx, spDz);
            const minSafeDist = e.isBoss ? 6.0 : 4.2;
            if (spDist < minSafeDist) {
              const pushAng = spDist > 0.05 ? Math.atan2(spDz, spDx) : this.rng() * Math.PI * 2;
              spot = {
                x: this.playerX + Math.cos(pushAng) * minSafeDist,
                z: this.playerZ + Math.sin(pushAng) * minSafeDist,
              };
            }
            const dashDx = spot.x - e.x;
            const dashDz = spot.z - e.z;
            const dashDist = Math.hypot(dashDx, dashDz) || 1;
            const dashDur = e.isBoss ? 0.34 : 0.26;
            const dashSpeed = Math.min(e.isBoss ? 28.0 : 30.0, dashDist / dashDur);
            e.temporalDashTimer = dashDur;
            e.temporalDashVx = (dashDx / dashDist) * dashSpeed;
            e.temporalDashVz = (dashDz / dashDist) * dashSpeed;
            e.flashTimer = 0.2;
            if (this.rings.length < 72) {
              this.rings.push({
                id: this.nextId++,
                x: e.x,
                z: e.z,
                radius: Math.max(0.45, e.radius * 0.65),
                maxRadius: e.isBoss ? 4.6 : 2.8,
                life: 0.26,
                maxLife: 0.26,
                tone: 'dark',
              });
            }
            if (this.shards.length < 220) {
              this.spawnShards(e.x, 1.0, e.z, 'glitch_light', 6, e.isBoss ? 1.15 : 0.85);
            }
          }
        } else {
          e.teleportCooldown -= dt;
          const pDx = this.playerX - e.x;
          const pDz = this.playerZ - e.z;
          if (e.teleportCooldown <= 0 && pDx * pDx + pDz * pDz < 36 * 36) {
            e.teleportCooldown = (e.isBoss ? 3.2 : 2.3) + this.rng() * 1.2;
            e.glitchAnticipationTimer = 0.22;
            e.flashTimer = 0.24;
            if (this.rings.length < 72) {
              this.rings.push({
                id: this.nextId++,
                x: e.x,
                z: e.z,
                radius: Math.max(0.35, e.radius * 0.5),
                maxRadius: Math.max(1.8, e.radius * 1.65),
                life: 0.22,
                maxLife: 0.22,
                tone: 'player',
              });
            }
          }
        }
      }

      const dist = Math.hypot(this.playerX - e.x, this.playerZ - e.z) || 1;
      const anchor = this.passiveRanks.passive_gravitational_anchor ?? 0;
      if (anchor && !e.isBoss && dist < 6) {
        const repel = Math.min(1, dt * anchor * 0.15 * (6-dist) / dist);
        e.x += (e.x-this.playerX)*repel;
        e.z += (e.z-this.playerZ)*repel;
        e.slowTimer = Math.max(e.slowTimer ?? 0, 0.25);
      }
      let goalX = this.playerX;
      let goalZ = this.playerZ;
      let tauntedClone: (typeof this.minkowskiClones)[number] | null = null;

      // Minkowski Double Taunt Aggro: enemies within taunt radius divert to attack nearby doubles!
      if (this.minkowskiClones.length > 0 && !e.isChargingSquad) {
        const tauntRadius = this.weaponVariants.minkowski === 'minkowski_var_trail' ? 18.5 : 15.0;
        const tauntRSq = tauntRadius * tauntRadius;
        let bestCloneDistSq = tauntRSq;
        for (let ci = 0; ci < this.minkowskiClones.length; ci++) {
          const cl = this.minkowskiClones[ci];
          if (cl.hp <= 0) continue;
          const cdx = cl.x - e.x;
          const cdz = cl.z - e.z;
          const cDistSq = cdx * cdx + cdz * cdz;
          if (cDistSq < bestCloneDistSq) {
            bestCloneDistSq = cDistSq;
            tauntedClone = cl;
          }
        }
        if (tauntedClone) {
          const cDist = Math.sqrt(bestCloneDistSq);
          if (cDist < dist * 1.35 || cDist < 9.5) {
            goalX = tauntedClone.x;
            goalZ = tauntedClone.z;
          } else {
            tauntedClone = null;
          }
        }
      }

      // Slight trajectory lead & pincer angle for chasing enemies so blind straight-line walking gets intercepted
      if (
        !e.isBoss &&
        !e.isChargingSquad &&
        !tauntedClone &&
        e.kind !== 'orb_caster' &&
        e.kind !== 'torus_weaver' &&
        e.kind !== 'torus_sentinel' &&
        e.kind !== 'cube_artillery' &&
        e.kind !== 'tetra_archer' &&
        e.kind !== 'octa_prism' &&
        e.kind !== 'pylon_warden' &&
        dist > 4.5 &&
        dist < 34
      ) {
        const leadSec =
          e.kind === 'spike_star'
            ? 0.55
            : e.isElite
              ? 0.45
              : e.kind === 'tetra_dart' || e.kind === 'cube_scout' || e.kind === 'torus_disc' || e.kind === 'pylon_spark'
                ? 0.36
                : 0.24;
        goalX += this.playerVx * leadSec;
        goalZ += this.playerVz * leadSec;
        if (
          e.kind === 'tetra_dart' ||
          e.kind === 'octa_drone' ||
          e.kind === 'cube_scout' ||
          e.kind === 'torus_disc' ||
          e.kind === 'pylon_spark'
        ) {
          const pSpd = Math.hypot(this.playerVx, this.playerVz);
          if (pSpd > 0.8 && dist > 7.5) {
            const perpX = -this.playerVz / pSpd;
            const perpZ = this.playerVx / pSpd;
            const flankOffset = ((e.id % 5) - 2) * 0.85;
            goalX += perpX * flankOffset;
            goalZ += perpZ * flankOffset;
          }
        }
      }

      let steerX = goalX;
      let steerZ = goalZ;
      if (this.config.arenaId === 'colossal_island' && !e.isChargingSquad) {
        if (e.navTimer && e.navTimer > 0) e.navTimer = Math.max(0, e.navTimer - dt);
        const goalDist = Math.hypot(goalX - e.x, goalZ - e.z) || 1;
        const prevDist = e.navLastDist ?? goalDist;
        if (goalDist > prevDist - e.speed * dt * 0.22) {
          e.navStuckTimer = (e.navStuckTimer ?? 0) + dt;
        } else {
          e.navStuckTimer = Math.max(0, (e.navStuckTimer ?? 0) - dt * 1.6);
        }
        e.navLastDist = goalDist;

        const isStuck = (e.navStuckTimer ?? 0) > 0.6;
        if (isStuck && (!e.navTimer || e.navTimer <= 0)) {
          e.navSide = e.navSide ? -e.navSide : (e.id & 1) === 0 ? 1 : -1;
          e.navTimer = 1.6;
          e.navStuckTimer = 0.2;
        }

        let navEntry = this.navSteerCache.get(e.id);
        let needsProbe = false;
        let isFirstProbe = false;
        if (!navEntry) {
          navEntry = {
            timer: 0,
            tx: goalX,
            tz: goalZ,
            side: 0,
            detouring: false,
            wasStuck: isStuck,
          };
          this.navSteerCache.set(e.id, navEntry);
          needsProbe = true;
          isFirstProbe = true;
        } else {
          navEntry.timer -= dt;
          if (navEntry.wasStuck !== isStuck || navEntry.timer <= 0) {
            needsProbe = true;
          }
        }

        if (needsProbe) {
          const steer = computeColossalSteeringTarget(
            e.x,
            e.z,
            goalX,
            goalZ,
            this.arenaSeed,
            e.navSide ?? 0,
            isStuck,
            this.colossalSteerScratch
          );
          navEntry.tx = steer.tx;
          navEntry.tz = steer.tz;
          navEntry.side = steer.chosenSide;
          navEntry.detouring = steer.detouring;
          navEntry.wasStuck = isStuck;
          navEntry.timer = isFirstProbe ? Math.max(0.025, (e.id % 6) * 0.025) : 0.15;
          if (steer.detouring) {
            if (!e.navTimer || e.navTimer <= 0) {
              e.navSide = steer.chosenSide;
              e.navTimer = 1.25;
            }
          } else if (!e.navTimer || e.navTimer <= 0) {
            e.navSide = 0;
          }
        }
        steerX = navEntry.detouring ? navEntry.tx : goalX;
        steerZ = navEntry.detouring ? navEntry.tz : goalZ;
      }

      const dx = steerX - e.x;
      const dz = steerZ - e.z;
      const sDist = Math.hypot(dx, dz) || 1;

      let speedMod = 1 + Math.min(0.65, this.elapsedSec / 650);
      if (e.isBoss && !e.isDecoy) {
        if (e.bossWarpCd && e.bossWarpCd > 0) e.bossWarpCd = Math.max(0, e.bossWarpCd - dt);
        if (dist > 36) {
          e.bossFarTimer = (e.bossFarTimer ?? 0) + dt;
        } else if (dist <= 30 && e.bossFarTimer) {
          e.bossFarTimer = Math.max(0, e.bossFarTimer - dt * 1.6);
        }
        if (dist > 26) {
          const farFactor = Math.min(0.95, (dist - 26) * 0.028 + (e.bossFarTimer ?? 0) * 0.09);
          speedMod *= 1 + farFactor;
        }
        const urgentLeash = dist >= 64 && (!e.bossWarpCd || e.bossWarpCd <= 4.7);
        if (
          urgentLeash ||
          (((e.bossFarTimer ?? 0) >= 3.8 || dist >= 50) && (!e.bossWarpCd || e.bossWarpCd <= 0))
        ) {
          const pSpd = Math.hypot(this.playerVx, this.playerVz);
          const leadAng = pSpd > 0.7 ? Math.atan2(this.playerVz, this.playerVx) : this.playerHeading;
          let warpAng = leadAng + (this.rng() - 0.5) * 0.85;
          if (this.lastViewportAspect < 1.05 && -(Math.cos(warpAng) + Math.sin(warpAng)) * 0.70710678 > 0.45) {
            warpAng = Math.PI * 0.25 + (this.rng() - 0.5) * 1.1;
          }
          const warpDist = 14.5 + this.rng() * 4.5;
          let wx = this.playerX + Math.cos(warpAng) * warpDist;
          let wz = this.playerZ + Math.sin(warpAng) * warpDist;
          if (this.isPositionBlockedByArena(wx, wz, 1.6)) {
            const valid = this.pickValidPosition(13.5, 19.5);
            wx = valid.x;
            wz = valid.z;
          }
          this.rings.push({
            id: this.nextId++,
            x: e.x,
            z: e.z,
            radius: 0.9,
            maxRadius: 5.5,
            life: 0.35,
            maxLife: 0.35,
            tone: 'brass',
          });
          this.spawnShards(e.x, 1.2, e.z, 'brass', 10, 1.15);
          e.x = wx;
          e.z = wz;
          e.vx = 0;
          e.vz = 0;
          e.telegraphTimer = 0;
          e.slowTimer = 0;
          e.slowRecoverTimer = 0;
          e.stunTimer = 0;
          e.bossFarTimer = 0;
          e.bossWarpCd = 5.0;
          e.invulnTimer = Math.max(e.invulnTimer ?? 0, 0.35);
          e.flashTimer = 0.28;
          this.rings.push({
            id: this.nextId++,
            x: wx,
            z: wz,
            radius: 1.0,
            maxRadius: 6.5,
            life: 0.45,
            maxLife: 0.45,
            tone: 'vermilion',
          });
          this.spawnShards(wx, 1.2, wz, 'vermilion', 14, 1.25);
          this.showAlert(
            this.loc(
              `${this.getBossDisplayName(e.kind as BossKind)} · Saut`,
              `${this.getBossDisplayName(e.kind as BossKind)} · Leap`
            ),
            2.2
          );
          gameAudio.playBossSpawn();
        }
      }
      if (e.stunTimer && e.stunTimer > 0) {
        speedMod *= e.isBoss && dist > 34 ? 0.55 : 0.08;
      } else {
        const baseSlowFactor = e.isBoss && dist > 34 ? 0.72 : 0.2;
        const flatSlowFactor = e.slowTimer && e.slowTimer > 0 ? baseSlowFactor : 1;
        let recoverSlowFactor = 1;
        if (e.slowRecoverTimer && e.slowRecoverTimer > 0) {
          const recoverProgress = Math.max(0, Math.min(1, 1 - e.slowRecoverTimer));
          recoverSlowFactor = baseSlowFactor + (1 - baseSlowFactor) * recoverProgress;
        }
        speedMod *= Math.min(flatSlowFactor, recoverSlowFactor);
      }

      // Mirage decoys expire silently into dust
      if (e.isDecoy && e.decoyLife !== undefined) {
        e.decoyLife -= dt;
        if (e.decoyLife <= 0) {
          this.spawnShards(e.x, 0.8, e.z, 'dust', 6, 0.9);
          e.hp = 0;
          continue;
        }
      }

      if (e.isBoss) {
        // Boss division at <= 50% HP for splitting boss archetypes (Host-authoritative in Co-op)
        if (
          !(this.config.coop && !this.config.coop.isHost) &&
          !e.hasSplit &&
          !e.isSplitChild &&
          !e.isDecoy &&
          e.hp > 0 &&
          e.hp <= e.maxHp * 0.5 &&
          (e.kind === 'boss_leviathan' ||
            e.kind === 'boss_mirage' ||
            e.kind === 'boss_keystone' ||
            e.kind === 'boss_abyssal_bell' ||
            e.kind === 'boss_null_hydra')
        ) {
          e.hasSplit = true;
          if (this.getActiveRealBossCount() < MAX_SIMULTANEOUS_BOSSES) {
            e.scaleMult = (e.scaleMult ?? 1) * 0.74;
            e.radius *= 0.78;
            const splitAng = this.rng() * Math.PI * 2;
            const rawSx = e.x + Math.cos(splitAng) * 3.4;
            const rawSz = e.z + Math.sin(splitAng) * 3.4;
            const sSafe = constrainToArena(
              this.config.arenaId,
              rawSx,
              rawSz,
              e.x,
              e.z,
              e.radius,
              this.arenaSeed,
              this.arenaConstrainScratch
            );
            const twin = this.spawnEnemyAt(e.kind, sSafe.x, sSafe.z, true, true, {
              isSplitChild: true,
              waveHpMult: 0.5,
            });
            twin.hp = Math.max(1, Math.round(e.hp));
            twin.maxHp = Math.max(1, Math.round(e.maxHp * 0.5));
            twin.scaleMult = e.scaleMult;
            twin.radius = e.radius;
            e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.1);
            twin.invulnTimer = 1.1;
            this.zones.push({
              id: this.nextId++,
              kind: 'boss_fracture_scar',
              x: e.x,
              z: e.z,
              tx: e.x,
              tz: e.z,
              radius: 7.2,
              damagePerTick: 0,
              life: 5.5,
              maxLife: 5.5,
              tickTimer: 99,
              isAwakened: true,
              isDevastating: true,
            });
            this.spawnExplosion3D(e.x, e.z, 6.4, 'heavy', 'vermilion');
            this.screenShake = Math.max(this.screenShake, 4.8);
            this.rings.push({
              id: this.nextId++,
              x: e.x,
              z: e.z,
              radius: 0.8,
              maxRadius: 7.5,
              life: 0.38,
              maxLife: 0.38,
              tone: 'vermilion',
            });
            this.showAlert(
              this.loc(
                `Scission · ${this.getBossDisplayName(e.kind as BossKind)} !`,
                `Split · ${this.getBossDisplayName(e.kind as BossKind)}!`
              ),
              2.4
            );
          } else {
            // Boss cap reached: emit a fair radial shockwave pulse instead of spawning a 3rd+ Colossus
            this.rings.push({
              id: this.nextId++,
              x: e.x,
              z: e.z,
              radius: 0.8,
              maxRadius: 9.0,
              life: 0.42,
              maxLife: 0.42,
              tone: 'vermilion',
            });
            this.zones.push({
              id: this.nextId++,
              kind: 'boss_slam_telegraph',
              x: e.x,
              z: e.z,
              tx: e.x,
              tz: e.z,
              radius: 6.2,
              damagePerTick: Math.max(12, Math.round(e.damage * 1.1)),
              life: 0.9,
              maxLife: 0.9,
              tickTimer: 99,
              isAwakened: false,
            });
            this.screenShake = Math.max(this.screenShake, 3.2);
          }
        }

        e.bossSlamCooldown = (e.bossSlamCooldown ?? 5.5) - dt;
        e.bossSpecialCooldown = (e.bossSpecialCooldown ?? 4.8) - dt;
        const toPlayerAng = Math.atan2(this.playerZ - e.z, this.playerX - e.x);

        // --- Per-Boss Signature Attacks (all 15 Arena Colossi with heavy windups, ground fracture impacts & selective invulnerability!) ---
        const guestSyncedToHost =
          Boolean(this.config.coop && !this.config.coop.isHost) &&
          Date.now() - this.coopLastHostSignalMs < 4000;
        if (!guestSyncedToHost && e.bossSlamCooldown <= 0 && dist < 30 && !(e.stunTimer && e.stunTimer > 0)) {
          if (this.config.coop?.isHost) {
            e.bossAttackSeq = ((e.bossAttackSeq ?? 0) + 1) & 15;
            e.bossAttackKind = 1;
            e.bossDirRad = toPlayerAng;
            this.coopHostSyncAcc = 99;
          }
          switch (e.kind) {
            case 'boss_leviathan': {
              e.bossSlamCooldown = 6.8;
              e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.85);
              const slamSpots = [
                { x: e.x, z: e.z, r: 8.8, life: 1.55 },
                {
                  x: this.playerX + Math.cos(toPlayerAng + 0.55) * 4.2,
                  z: this.playerZ + Math.sin(toPlayerAng + 0.55) * 4.2,
                  r: 5.8,
                  life: 1.82,
                },
                {
                  x: this.playerX + Math.cos(toPlayerAng - 0.55) * 4.2,
                  z: this.playerZ + Math.sin(toPlayerAng - 0.55) * 4.2,
                  r: 5.8,
                  life: 2.06,
                },
              ];
              for (const sp of slamSpots) {
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_slam_telegraph',
                  x: sp.x,
                  z: sp.z,
                  tx: sp.x,
                  tz: sp.z,
                  radius: sp.r,
                  damagePerTick: e.damage * 1.45,
                  life: sp.life,
                  maxLife: sp.life,
                  tickTimer: 99,
                  isAwakened: true,
                  isDevastating: true,
                });
              }
              // Parabolic Cube Artillery mortar salvo around player (-33% projectile count in Cube Realm!)
              const g = 6.5;
              const startY = this.getEnemyEmitterHeight(e) + 0.8;
              const pScale = e.projectileScaleMult ?? 1.0;
              const factionHex = this.getArenaProjectileTintHex();
              const archShells = this.config.arenaId === 'base' ? 2 : 3;
              for (let sh = 0; sh < archShells; sh++) {
                const ang = toPlayerAng + (sh - (archShells - 1) * 0.5) * 0.85;
                const distOff = 3.2 + sh * 1.1;
                const safeTgt = constrainToArena(
                  this.config.arenaId,
                  this.playerX + Math.cos(ang) * distOff,
                  this.playerZ + Math.sin(ang) * distOff,
                  e.x,
                  e.z,
                  1.8,
                  this.arenaSeed,
                  this.arenaConstrainScratch
                );
                const flightT = (1.42 + sh * 0.14) * 2.0;
                this.projectiles.push({
                  id: this.nextId++,
                  kind: 'enemy_lob',
                  attackerId: e.id,
                  x: e.x,
                  z: e.z,
                  y: startY,
                  vx: (safeTgt.x - e.x) / flightT,
                  vz: (safeTgt.z - e.z) / flightT,
                  vy: (0.35 - startY + 0.5 * g * flightT * flightT) / flightT,
                  targetX: safeTgt.x,
                  targetZ: safeTgt.z,
                  gravity: g,
                  aoeRadius: 2.75 * pScale,
                  radius: 0.72 * pScale,
                  damage: Math.max(24, Math.round(e.damage * 2.4)),
                  pierce: 1,
                  bouncesLeft: 0,
                  life: flightT + 0.5,
                  maxLife: flightT,
                  spin: this.rng() * Math.PI * 2,
                  isAwakened: true,
                  visualColorHex: factionHex,
                  hitIds: this.acquireHitSet(),
                });
              }
              break;
            }
            case 'boss_seraph': {
              e.bossSlamCooldown = this.config.arenaId === 'base' ? 8.2 : 5.9;
              e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.55);
              this.zones.push({
                id: this.nextId++,
                kind: 'boss_slam_telegraph',
                x: this.playerX,
                z: this.playerZ,
                tx: this.playerX,
                tz: this.playerZ,
                radius: 6.5,
                damagePerTick: e.damage * 1.4,
                life: 1.6,
                maxLife: 1.6,
                tickTimer: 99,
                isAwakened: true,
                isDevastating: true,
              });
              // Twin parabolic glowing cube-slabs bracketing player's flank (2x slower flight, 2x damage)
              const g = 6.5;
              const startY = this.getEnemyEmitterHeight(e) + 0.6;
              const pScale = e.projectileScaleMult ?? 1.0;
              const factionHex = this.getArenaProjectileTintHex();
              for (const side of [-1, 1]) {
                const ang = toPlayerAng + side * (Math.PI * 0.5);
                const safeTgt = constrainToArena(
                  this.config.arenaId,
                  this.playerX + Math.cos(ang) * 4.0,
                  this.playerZ + Math.sin(ang) * 4.0,
                  e.x,
                  e.z,
                  1.6,
                  this.arenaSeed,
                  this.arenaConstrainScratch
                );
                const flightT = 1.38 * 2.0;
                this.projectiles.push({
                  id: this.nextId++,
                  kind: 'enemy_lob',
                  attackerId: e.id,
                  x: e.x,
                  z: e.z,
                  y: startY,
                  vx: (safeTgt.x - e.x) / flightT,
                  vz: (safeTgt.z - e.z) / flightT,
                  vy: (0.35 - startY + 0.5 * g * flightT * flightT) / flightT,
                  targetX: safeTgt.x,
                  targetZ: safeTgt.z,
                  gravity: g,
                  aoeRadius: 2.5 * pScale,
                  radius: 0.66 * pScale,
                  damage: Math.max(22, Math.round(e.damage * 2.3)),
                  pierce: 1,
                  bouncesLeft: 0,
                  life: flightT + 0.5,
                  maxLife: flightT,
                  spin: 0,
                  isAwakened: false,
                  visualColorHex: factionHex,
                  hitIds: this.acquireHitSet(),
                });
              }
              break;
            }
            case 'boss_mirage': {
              // Mist-blink to flank + spawn 2 translucent rushing tetra_dart decoys + 3 curving arrow fan
              e.bossSlamCooldown = 5.6;
              const blinkAng = toPlayerAng + (this.rng() < 0.5 ? 1.45 : -1.45);
              const blinkDist = 11.5;
              const candX = this.playerX + Math.cos(blinkAng) * blinkDist;
              const candZ = this.playerZ + Math.sin(blinkAng) * blinkDist;
              const safe = constrainToArena(
                this.config.arenaId,
                candX,
                candZ,
                e.x,
                e.z,
                e.radius,
                this.arenaSeed,
                this.arenaConstrainScratch
              );
              this.spawnShards(e.x, 1.4, e.z, 'dust', 10, 1.25);
              e.x = safe.x;
              e.z = safe.z;
              const postBlinkAng = Math.atan2(this.playerZ - e.z, this.playerX - e.x);
              this.rings.push({
                id: this.nextId++,
                x: e.x,
                z: e.z,
                radius: 0.8,
                maxRadius: 5.5,
                life: 0.35,
                maxLife: 0.35,
                tone: 'dark',
              });
              const pScale = e.projectileScaleMult ?? 1.0;
              const factionHex = this.getArenaProjectileTintHex();
              for (let a = -1; a <= 1; a++) {
                const ang = postBlinkAng + a * 0.42;
                this.projectiles.push({
                  id: this.nextId++,
                  kind: 'enemy_arrow',
                  attackerId: e.id,
                  x: e.x,
                  z: e.z,
                  y: this.getEnemyEmitterHeight(e),
                  vy: 0,
                  vx: Math.cos(ang) * 4.3,
                  vz: Math.sin(ang) * 4.3,
                  radius: 0.58 * pScale,
                  damage: Math.max(20, Math.round(e.damage * 2.1)),
                  pierce: 1,
                  bouncesLeft: 0,
                  life: 10.4,
                  maxLife: 10.4,
                  spin: ang,
                  isAwakened: true,
                  homingPlayer: true,
                  homingTurnRate: 0.70,
                  arrowPassedPlayer: false,
                  visualColorHex: factionHex,
                  hitIds: this.acquireHitSet(),
                });
              }
              if (this.enemies.length < MAX_ACTIVE_ENEMIES) {
                for (let d = 0; d < 2; d++) {
                  const side = d === 0 ? 1 : -1;
                  const dxPos = e.x + Math.cos(postBlinkAng + side * 1.1) * 3.8;
                  const dzPos = e.z + Math.sin(postBlinkAng + side * 1.1) * 3.8;
                  const dSafe = constrainToArena(
                    this.config.arenaId,
                    dxPos,
                    dzPos,
                    e.x,
                    e.z,
                    1.1,
                    this.arenaSeed,
                    this.arenaConstrainScratch
                  );
                  this.spawnEnemyAt('tetra_dart', dSafe.x, dSafe.z, false, false, {
                    waveTintHex: 0x3b3832,
                    waveHpMult: 0.42,
                    waveSpeedMult: 1.55,
                    isDecoy: true,
                    decoyLife: 5.2,
                  });
                }
              }
              break;
            }
            case 'boss_dunespire': {
              // Pulling quicksand gravity well + 3 delayed collapsing sandstone spikes around rim
              e.bossSlamCooldown = 6.8;
              const wellX = this.playerX + Math.cos(toPlayerAng) * 2.5;
              const wellZ = this.playerZ + Math.sin(toPlayerAng) * 2.5;
              this.zones.push({
                id: this.nextId++,
                kind: 'boss_pull_well',
                x: wellX,
                z: wellZ,
                tx: wellX,
                tz: wellZ,
                radius: 9.8,
                damagePerTick: 0,
                life: 3.9,
                maxLife: 3.9,
                tickTimer: 99,
                isAwakened: false,
                pullStrength: 4.8,
              });
              for (let k = 0; k < 3; k++) {
                const ang = toPlayerAng + (k / 3) * Math.PI * 2;
                const sx = wellX + Math.cos(ang) * 4.4;
                const sz = wellZ + Math.sin(ang) * 4.4;
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_slam_telegraph',
                  x: sx,
                  z: sz,
                  tx: sx,
                  tz: sz,
                  radius: 4.7,
                  damagePerTick: e.damage * 1.35,
                  life: 1.7 + k * 0.28,
                  maxLife: 1.7 + k * 0.28,
                  tickTimer: 99,
                  isAwakened: false,
                  isDevastating: true,
                });
              }
              break;
            }
            case 'boss_sirocco': {
              // Turbine outward gale push + crosswind cleave corridor
              e.bossSlamCooldown = 6.2;
              e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.55);
              this.zones.push({
                id: this.nextId++,
                kind: 'boss_pull_well',
                x: e.x,
                z: e.z,
                tx: e.x,
                tz: e.z,
                radius: 13.5,
                damagePerTick: 0,
                life: 3.0,
                maxLife: 3.0,
                tickTimer: 99,
                isAwakened: false,
                pullStrength: -6.2,
              });
              const perpAng = toPlayerAng + Math.PI * 0.5;
              this.zones.push({
                id: this.nextId++,
                kind: 'boss_cleave_telegraph',
                x: this.playerX - Math.cos(perpAng) * 14,
                z: this.playerZ - Math.sin(perpAng) * 14,
                tx: this.playerX + Math.cos(perpAng) * 14,
                tz: this.playerZ + Math.sin(perpAng) * 14,
                radius: 14,
                width: 3.5,
                damagePerTick: e.damage * 1.4,
                life: 1.58,
                maxLife: 1.58,
                tickTimer: 99,
                isAwakened: true,
                isDevastating: true,
              });
              break;
            }
            case 'boss_caryatid': {
              // Raises 3 temporary stone pylons that obstruct movement and emit ricochet beams
              e.bossSlamCooldown = 7.4;
              for (let p = 0; p < 3; p++) {
                const ang = toPlayerAng + (p - 1) * 1.15;
                const px = this.playerX + Math.cos(ang) * 7.2;
                const pz = this.playerZ + Math.sin(ang) * 7.2;
                const safe = constrainToArena(
                  this.config.arenaId,
                  px,
                  pz,
                  e.x,
                  e.z,
                  1.5,
                  this.arenaSeed,
                  this.arenaConstrainScratch
                );
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_pillar_obstacle',
                  x: safe.x,
                  z: safe.z,
                  tx: safe.x,
                  tz: safe.z,
                  radius: 1.35,
                  damagePerTick: e.damage * 0.95,
                  life: 8.5,
                  maxLife: 8.5,
                  tickTimer: 2.1 + p * 0.55,
                  isAwakened: false,
                });
              }
              break;
            }
            case 'boss_keystone': {
              // Alternates suspended twin linear cleave corridors & invulnerable telegraphed Jump Slam
              e.bossSlamCooldown = 5.9;
              const phase = (e.bossPhaseIdx ?? 0) % 2;
              e.bossPhaseIdx = phase + 1;
              if (phase === 1) {
                e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.95);
                const land = constrainToArena(
                  this.config.arenaId,
                  this.playerX,
                  this.playerZ,
                  e.x,
                  e.z,
                  e.radius,
                  this.arenaSeed,
                  this.arenaConstrainScratch
                );
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_slam_telegraph',
                  x: land.x,
                  z: land.z,
                  tx: land.x,
                  tz: land.z,
                  radius: 7.8,
                  damagePerTick: e.damage * 1.5,
                  life: 1.75,
                  maxLife: 1.75,
                  tickTimer: 99,
                  isAwakened: true,
                  isDevastating: true,
                  jumpSourceEnemyId: e.id,
                });
              } else {
                const sweepAng = toPlayerAng;
                for (let c = 0; c < 2; c++) {
                  const ang = sweepAng + (c === 0 ? 0 : Math.PI * 0.5);
                  this.zones.push({
                    id: this.nextId++,
                    kind: 'boss_cleave_telegraph',
                    x: this.playerX - Math.cos(ang) * 14,
                    z: this.playerZ - Math.sin(ang) * 14,
                    tx: this.playerX + Math.cos(ang) * 14,
                    tz: this.playerZ + Math.sin(ang) * 14,
                    radius: 14,
                    width: 3.6,
                    damagePerTick: e.damage * 1.4,
                    life: 1.55 + c * 0.3,
                    maxLife: 1.55 + c * 0.3,
                    tickTimer: 99,
                    isAwakened: true,
                    isDevastating: true,
                  });
                }
              }
              break;
            }
            case 'boss_architrave': {
              // Closing square laser-grid cage with 1 generous open escape side + 2 parabolic pylon barrage blocks
              e.bossSlamCooldown = 7.0;
              e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.75);
              const openSide = Math.floor(this.rng() * 4);
              const halfBox = 7.4;
              const cx = this.playerX;
              const cz = this.playerZ;
              const walls = [
                { x1: cx - halfBox, z1: cz - halfBox, x2: cx + halfBox, z2: cz - halfBox },
                { x1: cx + halfBox, z1: cz - halfBox, x2: cx + halfBox, z2: cz + halfBox },
                { x1: cx + halfBox, z1: cz + halfBox, x2: cx - halfBox, z2: cz + halfBox },
                { x1: cx - halfBox, z1: cz + halfBox, x2: cx - halfBox, z2: cz - halfBox },
              ];
              for (let w = 0; w < 4; w++) {
                if (w === openSide) continue;
                const seg = walls[w];
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_cleave_telegraph',
                  x: seg.x1,
                  z: seg.z1,
                  tx: seg.x2,
                  tz: seg.z2,
                  radius: halfBox,
                  width: 2.9,
                  damagePerTick: e.damage * 1.38,
                  life: 1.75,
                  maxLife: 1.75,
                  tickTimer: 99,
                  isAwakened: true,
                  isDevastating: true,
                });
              }
              const g = 6.5;
              const startY = this.getEnemyEmitterHeight(e) + 0.7;
              const pScale = e.projectileScaleMult ?? 1.0;
              const factionHex = this.getArenaProjectileTintHex();
              for (let sh = 0; sh < 2; sh++) {
                const safeTgt = constrainToArena(
                  this.config.arenaId,
                  cx + (sh === 0 ? -3.0 : 3.0),
                  cz + (this.rng() - 0.5) * 3.0,
                  e.x,
                  e.z,
                  1.6,
                  this.arenaSeed,
                  this.arenaConstrainScratch
                );
                const flightT = (1.45 + sh * 0.16) * 2.0;
                this.projectiles.push({
                  id: this.nextId++,
                  kind: 'enemy_lob',
                  attackerId: e.id,
                  x: e.x,
                  z: e.z,
                  y: startY,
                  vx: (safeTgt.x - e.x) / flightT,
                  vz: (safeTgt.z - e.z) / flightT,
                  vy: (0.35 - startY + 0.5 * g * flightT * flightT) / flightT,
                  targetX: safeTgt.x,
                  targetZ: safeTgt.z,
                  gravity: g,
                  aoeRadius: 2.6 * pScale,
                  radius: 0.66 * pScale,
                  damage: Math.max(22, Math.round(e.damage * 2.36)),
                  pierce: 1,
                  bouncesLeft: 0,
                  life: flightT + 0.5,
                  maxLife: flightT,
                  spin: 0,
                  isAwakened: true,
                  visualColorHex: factionHex,
                  hitIds: this.acquireHitSet(),
                });
              }
              break;
            }
            case 'boss_eclipse': {
              // Pulsing shadow corona ring around boss
              e.bossSlamCooldown = 5.9;
              e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.65);
              this.zones.push({
                id: this.nextId++,
                kind: 'boss_slam_telegraph',
                x: e.x,
                z: e.z,
                tx: e.x,
                tz: e.z,
                radius: 13.8,
                innerSafeRadius: 6.2,
                damagePerTick: e.damage * 1.38,
                life: 1.68,
                maxLife: 1.68,
                tickTimer: 99,
                isAwakened: false,
                isDevastating: true,
              });
              break;
            }
            case 'boss_abyssal_bell': {
              // Alternating cathedral sonar tolls: inner blast -> outer donut ring!
              e.bossSlamCooldown = 5.1;
              e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.55);
              const bellPhase = (e.bossPhaseIdx ?? 0) % 2;
              e.bossPhaseIdx = bellPhase + 1;
              if (bellPhase === 0) {
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_slam_telegraph',
                  x: e.x,
                  z: e.z,
                  tx: e.x,
                  tz: e.z,
                  radius: 9.2,
                  innerSafeRadius: 0,
                  damagePerTick: e.damage * 1.45,
                  life: 1.6,
                  maxLife: 1.6,
                  tickTimer: 99,
                  isAwakened: false,
                  isDevastating: true,
                });
              } else {
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_slam_telegraph',
                  x: e.x,
                  z: e.z,
                  tx: e.x,
                  tz: e.z,
                  radius: 17.8,
                  innerSafeRadius: 7.4,
                  damagePerTick: e.damage * 1.4,
                  life: 1.68,
                  maxLife: 1.68,
                  tickTimer: 99,
                  isAwakened: false,
                  isDevastating: true,
                });
              }
              break;
            }
            case 'boss_null_hydra': {
              // Accelerating 3-core rotating triangle laser sweep (armored phase!)
              e.bossSlamCooldown = 6.4;
              e.invulnTimer = Math.max(e.invulnTimer ?? 0, 2.2);
              const hpFrac = Math.max(0.15, e.hp / Math.max(1, e.maxHp));
              const spinBoost = 1 + (1 - hpFrac) * 0.5;
              const spinSign = (e.bossPhaseIdx ?? 0) % 2 === 0 ? 1 : -1;
              e.bossPhaseIdx = (e.bossPhaseIdx ?? 0) + 1;
              const baseTri = e.bossAuxAngle ?? toPlayerAng;
              e.bossAuxAngle = baseTri + 0.65;
              for (let k = 0; k < 3; k++) {
                const ang = baseTri + (k / 3) * Math.PI * 2;
                const muzzle = e.radius + 0.58;
                const sx = e.x + Math.cos(ang) * muzzle;
                const sz = e.z + Math.sin(ang) * muzzle;
                this.zones.push({
                  id: this.nextId++,
                  kind: 'enemy_laser_telegraph',
                  x: sx,
                  z: sz,
                  tx: sx + Math.cos(ang) * 80,
                  tz: sz + Math.sin(ang) * 80,
                  radius: 1.4,
                  damagePerTick: e.damage * 1.28,
                  life: 1.75,
                  maxLife: 1.75,
                  lockDuration: 1.05,
                  sourceY: this.getEnemyEmitterHeight(e),
                  tickTimer: 99,
                  isAwakened: true,
                  sourceEnemyId: e.id,
                  dirAngle: ang,
                  beamLen: 80,
                  laserPattern: 'sweep',
                  beamAngularVel: spinSign * 0.44 * spinBoost * 0.67,
                  beamDuration: 2.3,
                  beamWidth: 0.68,
                });
              }
              break;
            }
            case 'boss_bridgebreaker': {
              // Alternates Shock-Wall + Cleave and Invulnerable Telegraphed Jump Slam
              e.bossSlamCooldown = 6.2;
              const bPhase = (e.bossPhaseIdx ?? 0) % 2;
              e.bossPhaseIdx = bPhase + 1;
              if (bPhase === 1) {
                e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.95);
                const land = constrainToArena(
                  this.config.arenaId,
                  this.playerX,
                  this.playerZ,
                  e.x,
                  e.z,
                  e.radius,
                  this.arenaSeed,
                  this.arenaConstrainScratch
                );
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_slam_telegraph',
                  x: land.x,
                  z: land.z,
                  tx: land.x,
                  tz: land.z,
                  radius: 8.4,
                  damagePerTick: e.damage * 1.5,
                  life: 1.78,
                  maxLife: 1.78,
                  tickTimer: 99,
                  isAwakened: true,
                  isDevastating: true,
                  jumpSourceEnemyId: e.id,
                });
                break;
              }
              const dirX = Math.cos(toPlayerAng);
              const dirZ = Math.sin(toPlayerAng);
              const perpX = -dirZ;
              const perpZ = dirX;
              this.zones.push({
                id: this.nextId++,
                kind: 'boss_cleave_telegraph',
                x: e.x + dirX * 2.2,
                z: e.z + dirZ * 2.2,
                tx: e.x + dirX * 28,
                tz: e.z + dirZ * 28,
                radius: 14,
                width: 4.4,
                damagePerTick: e.damage * 1.45,
                life: 1.62,
                maxLife: 1.62,
                tickTimer: 99,
                isAwakened: true,
                isDevastating: true,
              });
              // Parallel shock-wall of 5 rolling orbs perpendicular to bridge axis
              for (let w = -2; w <= 2; w++) {
                const ox = e.x + dirX * (e.radius + 1.0) + perpX * (w * 2.1);
                const oz = e.z + dirZ * (e.radius + 1.0) + perpZ * (w * 2.1);
                this.projectiles.push({
                  id: this.nextId++,
                  kind: 'enemy_orb', attackerId: e.id,
                  x: ox,
                  z: oz,
                  y: 1.1,
                  vy: 0,
                  vx: dirX * 8.6,
                  vz: dirZ * 8.6,
                  radius: 0.78,
                  damage: Math.round(e.damage * 0.9),
                  pierce: 1,
                  bouncesLeft: 0,
                  life: 9.0,
                  maxLife: 9.0,
                  spin: toPlayerAng,
                  isAwakened: false,
                  shockwaveWall: true,
                  hitIds: this.acquireHitSet(),
                });
              }
              break;
            }
            case 'boss_maelstrom': {
              // Alternating gravitational pull/repel vortex tide + devastating slam
              e.bossSlamCooldown = 6.1;
              e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.85);
              const tidePhase = (e.bossPhaseIdx ?? 0) % 2;
              e.bossPhaseIdx = tidePhase + 1;
              this.zones.push({
                id: this.nextId++,
                kind: 'boss_pull_well',
                x: e.x,
                z: e.z,
                tx: e.x,
                tz: e.z,
                radius: 15.0,
                damagePerTick: 0,
                life: 3.4,
                maxLife: 3.4,
                tickTimer: 99,
                isAwakened: false,
                pullStrength: tidePhase === 0 ? 5.6 : -6.4,
              });
              this.zones.push({
                id: this.nextId++,
                kind: 'boss_slam_telegraph',
                x: e.x,
                z: e.z,
                tx: e.x,
                tz: e.z,
                radius: tidePhase === 0 ? 8.0 : 15.4,
                innerSafeRadius: tidePhase === 0 ? 0 : 7.2,
                damagePerTick: e.damage * 1.4,
                life: 1.9,
                maxLife: 1.9,
                tickTimer: 99,
                isAwakened: false,
                isDevastating: true,
              });
              break;
            }
            case 'boss_sovereign': {
              // 3-stance apex cycle: Prism Star (invuln) -> Orbital Siege -> Convergence Slam (invuln)
              e.bossSlamCooldown = 6.0;
              const stance = (e.bossPhaseIdx ?? 0) % 3;
              e.bossPhaseIdx = stance + 1;
              if (stance === 0) {
                e.invulnTimer = Math.max(e.invulnTimer ?? 0, 2.1);
                // Prism Star: 8-ray slow-sweeping star
                const spinSign = this.rng() < 0.5 ? 1 : -1;
                for (let r = 0; r < 8; r++) {
                  const ang = toPlayerAng + (r / 8) * Math.PI * 2;
                  const muzzle = e.radius + 0.6;
                  const sx = e.x + Math.cos(ang) * muzzle;
                  const sz = e.z + Math.sin(ang) * muzzle;
                  this.zones.push({
                    id: this.nextId++,
                    kind: 'enemy_laser_telegraph',
                    x: sx,
                    z: sz,
                    tx: sx + Math.cos(ang) * 80,
                    tz: sz + Math.sin(ang) * 80,
                    radius: 1.4,
                    damagePerTick: e.damage * 1.28,
                    life: 1.9,
                    maxLife: 1.9,
                    lockDuration: 1.05,
                    sourceY: this.getEnemyEmitterHeight(e),
                    tickTimer: 99,
                    isAwakened: true,
                    sourceEnemyId: e.id,
                    dirAngle: ang,
                    beamLen: 80,
                    laserPattern: 'sweep',
                    beamAngularVel: spinSign * 0.22 * 0.67,
                    beamDuration: 1.9,
                    beamWidth: 0.68,
                  });
                }
              } else if (stance === 1) {
                // Orbital Siege: donut sonar ring + 3 slow-turning homing void orbs (vulnerable window!)
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_slam_telegraph',
                  x: e.x,
                  z: e.z,
                  tx: e.x,
                  tz: e.z,
                  radius: 16.4,
                  innerSafeRadius: 6.8,
                  damagePerTick: e.damage * 1.45,
                  life: 1.72,
                  maxLife: 1.72,
                  tickTimer: 99,
                  isAwakened: false,
                  isDevastating: true,
                });
                for (let h = 0; h < 3; h++) {
                  const ang = toPlayerAng + (h - 1) * 0.85;
                  this.projectiles.push({
                    id: this.nextId++,
                    kind: 'enemy_orb', attackerId: e.id,
                    x: e.x + Math.cos(ang) * (e.radius + 0.9),
                    z: e.z + Math.sin(ang) * (e.radius + 0.9),
                    y: 1.3,
                    vy: 0,
                    vx: Math.cos(ang) * 6.8,
                    vz: Math.sin(ang) * 6.8,
                    radius: 0.78,
                    damage: Math.round(e.damage * 0.95),
                    pierce: 1,
                    bouncesLeft: 0,
                    life: 7.2,
                    maxLife: 7.2,
                    spin: ang,
                    isAwakened: true,
                    homingPlayer: true,
                    homingTurnRate: 0.68,
                    hitIds: this.acquireHitSet(),
                  });
                }
              } else {
                e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.75);
                // Convergence Slam: X-cross cleave corridors + center slam
                for (let c = 0; c < 2; c++) {
                  const ang = toPlayerAng + (c === 0 ? 0.785 : -0.785);
                  this.zones.push({
                    id: this.nextId++,
                    kind: 'boss_cleave_telegraph',
                    x: this.playerX - Math.cos(ang) * 14,
                    z: this.playerZ - Math.sin(ang) * 14,
                    tx: this.playerX + Math.cos(ang) * 14,
                    tz: this.playerZ + Math.sin(ang) * 14,
                    radius: 14,
                    width: 3.5,
                    damagePerTick: e.damage * 1.42,
                    life: 1.68,
                    maxLife: 1.68,
                    tickTimer: 99,
                    isAwakened: true,
                    isDevastating: true,
                  });
                }
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_slam_telegraph',
                  x: e.x,
                  z: e.z,
                  tx: e.x,
                  tz: e.z,
                  radius: 8.2,
                  damagePerTick: e.damage * 1.45,
                  life: 1.62,
                  maxLife: 1.62,
                  tickTimer: 99,
                  isAwakened: true,
                  isDevastating: true,
                });
              }
              break;
            }
            case 'boss_chronos_sovereign': {
              // Hourglass Sovereign: 3-stance temporal cycle — Dilation Dials + Cross-Sweep -> Seismic Hourglass Ring -> Temporal Fault + Dash
              e.bossSlamCooldown = 5.8;
              const cStance = (e.bossPhaseIdx ?? 0) % 3;
              e.bossPhaseIdx = cStance + 1;
              if (cStance === 0) {
                e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.85);
                // Twin 4.0s Dilation Clock Dials + 4-ray sweeping temporal cross lasers
                for (let d = 0; d < 2; d++) {
                  const da = toPlayerAng + (d === 0 ? 0.55 : -0.55);
                  const dzPos = constrainToArena(
                    this.config.arenaId,
                    this.playerX + Math.cos(da) * 4.2,
                    this.playerZ + Math.sin(da) * 4.2,
                    e.x,
                    e.z,
                    2.0,
                    this.arenaSeed,
                    this.arenaConstrainScratch
                  );
                  this.zones.push({
                    id: this.nextId++,
                    kind: 'chrono_dilation',
                    x: dzPos.x,
                    z: dzPos.z,
                    tx: dzPos.x,
                    tz: dzPos.z,
                    radius: 6.2,
                    damagePerTick: 0,
                    life: 4.0,
                    maxLife: 4.0,
                    tickTimer: 99,
                    isAwakened: true,
                    sourceEnemyId: e.id,
                  });
                }
                const spinSign = this.rng() < 0.5 ? 1 : -1;
                for (let r = 0; r < 4; r++) {
                  const ang = toPlayerAng + (r / 4) * Math.PI * 2;
                  const muzzle = e.radius + 0.6;
                  const sx = e.x + Math.cos(ang) * muzzle;
                  const sz = e.z + Math.sin(ang) * muzzle;
                  this.zones.push({
                    id: this.nextId++,
                    kind: 'enemy_laser_telegraph',
                    x: sx,
                    z: sz,
                    tx: sx + Math.cos(ang) * 75,
                    tz: sz + Math.sin(ang) * 75,
                    radius: 1.4,
                    damagePerTick: e.damage * 1.25,
                    life: 1.8,
                    maxLife: 1.8,
                    lockDuration: 1.0,
                    sourceY: this.getEnemyEmitterHeight(e),
                    tickTimer: 99,
                    isAwakened: true,
                    sourceEnemyId: e.id,
                    dirAngle: ang,
                    beamLen: 75,
                    laserPattern: 'sweep',
                    beamAngularVel: spinSign * 0.24 * 0.67,
                    beamDuration: 1.8,
                    beamWidth: 0.66,
                  });
                }
              } else if (cStance === 1) {
                // Seismic Hourglass Donut Ring + 8 golden temporal orbs
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_slam_telegraph',
                  x: e.x,
                  z: e.z,
                  tx: e.x,
                  tz: e.z,
                  radius: 15.8,
                  innerSafeRadius: 6.2,
                  damagePerTick: e.damage * 1.4,
                  life: 1.68,
                  maxLife: 1.68,
                  tickTimer: 99,
                  isAwakened: true,
                  isDevastating: true,
                });
                for (let o = 0; o < 8; o++) {
                  const oa = toPlayerAng + (o / 8) * Math.PI * 2;
                  this.projectiles.push({
                    id: this.nextId++,
                    kind: 'enemy_orb',
                    attackerId: e.id,
                    x: e.x + Math.cos(oa) * (e.radius + 0.8),
                    z: e.z + Math.sin(oa) * (e.radius + 0.8),
                    y: 1.35,
                    vy: 0,
                    vx: Math.cos(oa) * 8.4,
                    vz: Math.sin(oa) * 8.4,
                    radius: 0.72,
                    damage: Math.round(e.damage * 0.9),
                    pierce: 1,
                    bouncesLeft: 0,
                    life: 6.0,
                    maxLife: 6.0,
                    spin: oa,
                    isAwakened: true,
                    visualColorHex: 0xd4af37,
                    hitIds: this.acquireHitSet(),
                  });
                }
              } else {
                // X-Cross Temporal Cleave + center rupture
                for (let c = 0; c < 2; c++) {
                  const ang = toPlayerAng + (c === 0 ? 0.785 : -0.785);
                  this.zones.push({
                    id: this.nextId++,
                    kind: 'boss_cleave_telegraph',
                    x: this.playerX - Math.cos(ang) * 15,
                    z: this.playerZ - Math.sin(ang) * 15,
                    tx: this.playerX + Math.cos(ang) * 15,
                    tz: this.playerZ + Math.sin(ang) * 15,
                    radius: 15,
                    width: 3.4,
                    damagePerTick: e.damage * 1.38,
                    life: 1.65,
                    maxLife: 1.65,
                    tickTimer: 99,
                    isAwakened: true,
                    isDevastating: true,
                  });
                }
              }
              break;
            }
            case 'boss_paradox_astrolabe': {
              // Paradox Astrolabe: 3-stance temporal cycle — 6-Beam Astrolabe Star -> Stasis Pincer + Dilation -> Paradox Jump Slam + Echo Replay
              e.bossSlamCooldown = 5.6;
              const pStance = (e.bossPhaseIdx ?? 0) % 3;
              e.bossPhaseIdx = pStance + 1;
              if (pStance === 0) {
                e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.75);
                for (let r = 0; r < 6; r++) {
                  const ang = toPlayerAng + (r / 6) * Math.PI * 2;
                  const muzzle = e.radius + 0.6;
                  const sx = e.x + Math.cos(ang) * muzzle;
                  const sz = e.z + Math.sin(ang) * muzzle;
                  this.zones.push({
                    id: this.nextId++,
                    kind: 'enemy_laser_telegraph',
                    x: sx,
                    z: sz,
                    tx: sx + Math.cos(ang) * 72,
                    tz: sz + Math.sin(ang) * 72,
                    radius: 1.35,
                    damagePerTick: e.damage * 1.2,
                    life: 1.75,
                    maxLife: 1.75,
                    lockDuration: 1.0,
                    sourceY: this.getEnemyEmitterHeight(e),
                    tickTimer: 99,
                    isAwakened: true,
                    sourceEnemyId: e.id,
                    dirAngle: ang,
                    beamLen: 72,
                    laserPattern: 'cross',
                    sweepRate: 0.16 * 0.67,
                    beamDuration: 0.48,
                    beamWidth: 0.62,
                  });
                }
                this.recordTemporalEchoAttack(e, 'orb', this.playerX, this.playerZ);
              } else if (pStance === 1) {
                // Dilation Dial at player + Twin Pincer Beams
                this.zones.push({
                  id: this.nextId++,
                  kind: 'chrono_dilation',
                  x: this.playerX,
                  z: this.playerZ,
                  tx: this.playerX,
                  tz: this.playerZ,
                  radius: 5.8,
                  damagePerTick: 0,
                  life: 4.0,
                  maxLife: 4.0,
                  tickTimer: 99,
                  isAwakened: true,
                  sourceEnemyId: e.id,
                });
                for (const sp of [-0.5, 0.5]) {
                  const ang = toPlayerAng + sp;
                  const muzzle = e.radius + 0.6;
                  const sx = e.x + Math.cos(ang) * muzzle;
                  const sz = e.z + Math.sin(ang) * muzzle;
                  this.zones.push({
                    id: this.nextId++,
                    kind: 'enemy_laser_telegraph',
                    x: sx,
                    z: sz,
                    tx: sx + Math.cos(ang) * 72,
                    tz: sz + Math.sin(ang) * 72,
                    radius: 1.35,
                    damagePerTick: e.damage * 1.24,
                    life: 1.7,
                    maxLife: 1.7,
                    lockDuration: 1.0,
                    sourceY: this.getEnemyEmitterHeight(e),
                    tickTimer: 99,
                    isAwakened: true,
                    sourceEnemyId: e.id,
                    dirAngle: ang,
                    beamLen: 72,
                    laserPattern: 'twin_pincer',
                    sweepRate: (-sp * 0.45) * 0.67,
                    beamDuration: 0.42,
                    beamWidth: 0.64,
                  });
                }
                this.recordTemporalEchoAttack(e, 'dilation', this.playerX, this.playerZ);
              } else {
                // Paradox Jump Slam + Echo orb replay
                const land = constrainToArena(
                  this.config.arenaId,
                  this.playerX,
                  this.playerZ,
                  e.x,
                  e.z,
                  e.radius,
                  this.arenaSeed,
                  this.arenaConstrainScratch
                );
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_slam_telegraph',
                  x: land.x,
                  z: land.z,
                  tx: land.x,
                  tz: land.z,
                  radius: 8.4,
                  damagePerTick: e.damage * 1.45,
                  life: 1.65,
                  maxLife: 1.65,
                  tickTimer: 99,
                  isAwakened: true,
                  isDevastating: true,
                  jumpSourceEnemyId: e.id,
                });
                this.recordTemporalEchoAttack(e, 'orb', this.playerX, this.playerZ);
              }
              break;
            }
            default: {
              // boss_architect: 3 cycling attacks — Invuln Jump Slam -> Invuln Cross-Grid Cleave -> Slow Guided Orbs (vulnerable)
              e.bossSlamCooldown = 6.6;
              const archPhase = (e.bossPhaseIdx ?? 0) % 3;
              e.bossPhaseIdx = archPhase + 1;
              if (archPhase === 0) {
                e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.95);
                const land = constrainToArena(
                  this.config.arenaId,
                  this.playerX,
                  this.playerZ,
                  e.x,
                  e.z,
                  e.radius,
                  this.arenaSeed,
                  this.arenaConstrainScratch
                );
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_slam_telegraph',
                  x: land.x,
                  z: land.z,
                  tx: land.x,
                  tz: land.z,
                  radius: 8.2,
                  damagePerTick: e.damage * 1.5,
                  life: 1.78,
                  maxLife: 1.78,
                  tickTimer: 99,
                  isAwakened: true,
                  isDevastating: true,
                  jumpSourceEnemyId: e.id,
                });
              } else if (archPhase === 1) {
                e.invulnTimer = Math.max(e.invulnTimer ?? 0, 1.65);
                for (let c = 0; c < 4; c++) {
                  const ang = toPlayerAng + (c * Math.PI) / 4;
                  this.zones.push({
                    id: this.nextId++,
                    kind: 'boss_cleave_telegraph',
                    x: e.x - Math.cos(ang) * 18,
                    z: e.z - Math.sin(ang) * 18,
                    tx: e.x + Math.cos(ang) * 18,
                    tz: e.z + Math.sin(ang) * 18,
                    radius: 18,
                    width: 3.1,
                    damagePerTick: e.damage * 1.38,
                    life: 1.68,
                    maxLife: 1.68,
                    tickTimer: 99,
                    isAwakened: true,
                    isDevastating: true,
                  });
                }
              } else {
                // Parabolic Cubic Artillery Salvo + Bunker Slam
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_slam_telegraph',
                  x: e.x,
                  z: e.z,
                  tx: e.x,
                  tz: e.z,
                  radius: 7.8,
                  damagePerTick: e.damage * 1.4,
                  life: 1.52,
                  maxLife: 1.52,
                  tickTimer: 99,
                  isAwakened: true,
                  isDevastating: true,
                });
                const g = 26;
                const startY = this.getEnemyEmitterHeight(e) + 0.6;
                for (let h = -1; h <= 1; h++) {
                  const ang = toPlayerAng + h * 0.68;
                  const safeTgt = constrainToArena(
                    this.config.arenaId,
                    this.playerX + (h === 0 ? this.playerVx * 0.65 : Math.cos(ang) * 4.0),
                    this.playerZ + (h === 0 ? this.playerVz * 0.65 : Math.sin(ang) * 4.0),
                    e.x,
                    e.z,
                    1.6,
                    this.arenaSeed,
                    this.arenaConstrainScratch
                  );
                  const g = 6.5;
                  const flightT = (1.36 + (h + 1) * 0.12) * 2.0;
                  const pScale = e.projectileScaleMult ?? 1.0;
                  this.projectiles.push({
                    id: this.nextId++,
                    kind: 'enemy_lob',
                    attackerId: e.id,
                    x: e.x,
                    z: e.z,
                    y: startY,
                    vx: (safeTgt.x - e.x) / flightT,
                    vz: (safeTgt.z - e.z) / flightT,
                    vy: (0.35 - startY + 0.5 * g * flightT * flightT) / flightT,
                    targetX: safeTgt.x,
                    targetZ: safeTgt.z,
                    gravity: g,
                    aoeRadius: 2.45 * pScale,
                    radius: 0.64 * pScale,
                    damage: Math.max(20, Math.round(e.damage * 2.2)),
                    pierce: 1,
                    bouncesLeft: 0,
                    life: flightT + 0.5,
                    maxLife: flightT,
                    spin: this.rng() * Math.PI * 2,
                    isAwakened: true,
                    visualColorHex: this.getArenaProjectileTintHex(),
                    hitIds: this.acquireHitSet(),
                  });
                }
              }
              break;
            }
          }
        }

        e.bossSummonCooldown = (e.bossSummonCooldown ?? 13.5) - dt;
        if (e.bossSummonCooldown <= 0 && this.enemies.length < 300) {
          e.bossSummonCooldown = 14.5;
          const escorts = e.kind === 'boss_leviathan' || e.kind === 'boss_sovereign' ? 5 : 4;
          const pickFactionEscort = (idx: number): EnemyKind => {
            switch (e.kind) {
              case 'boss_architect':
                return idx % 2 === 0 ? 'cube_scout' : 'cube_heavy';
              case 'boss_seraph':
                return idx % 3 === 0 ? 'cube_artillery' : 'cube_heavy';
              case 'boss_leviathan':
                return idx % 3 === 0 ? 'cube_artillery' : idx % 2 === 0 ? 'cube_heavy' : 'cube_scout';
              case 'boss_mirage':
                return idx % 2 === 0 ? 'tetra_dart' : 'spike_star';
              case 'boss_dunespire':
                return idx % 3 === 0 ? 'tetra_archer' : 'spike_star';
              case 'boss_sirocco':
                return idx % 3 === 0 ? 'tetra_archer' : 'tetra_dart';
              case 'boss_eclipse':
                return idx % 2 === 0 ? 'torus_disc' : 'torus_weaver';
              case 'boss_abyssal_bell':
                return idx % 3 === 0 ? 'torus_sentinel' : 'torus_weaver';
              case 'boss_null_hydra':
                return idx % 3 === 0 ? 'torus_sentinel' : 'torus_disc';
              case 'boss_bridgebreaker':
                return idx % 2 === 0 ? 'octa_drone' : 'prism_turret';
              case 'boss_maelstrom':
                return idx % 3 === 0 ? 'octa_prism' : 'octa_drone';
              case 'boss_sovereign':
                return idx % 3 === 0 ? 'octa_prism' : idx % 2 === 0 ? 'dodeca_guard' : 'octa_drone';
              case 'boss_caryatid':
                return idx % 2 === 0 ? 'obelisk_colossus' : 'pylon_spark';
              case 'boss_keystone':
                return idx % 3 === 0 ? 'pylon_warden' : 'pylon_spark';
              case 'boss_architrave':
                return idx % 3 === 0 ? 'pylon_warden' : 'obelisk_colossus';
              case 'boss_chronos_sovereign':
                return idx % 2 === 0 ? 'chrono_dialist' : 'chrono_warden';
              case 'boss_paradox_astrolabe':
                return idx % 2 === 0 ? 'chrono_echo' : 'chrono_phantom';
              default:
                return this.getFactionFodderKind();
            }
          };
          // Preserve 100% Elite pacing in Hourglass Sanctum: cap total live non-boss Guardians at 4 during boss summons
          const isHourglassBossKind =
            e.kind === 'boss_chronos_sovereign' || e.kind === 'boss_paradox_astrolabe';
          let liveGuardiansNow = 0;
          if (isHourglassBossKind) {
            for (let gi = 0; gi < this.enemies.length; gi++) {
              if (!this.enemies[gi].isBoss && this.enemies[gi].hp > 0) liveGuardiansNow++;
            }
          }
          const summonCap = isHourglassBossKind ? Math.max(0, Math.min(2, 4 - liveGuardiansNow)) : escorts;
          for (let s = 0; s < summonCap; s++) {
            const ang = (s / Math.max(1, summonCap)) * Math.PI * 2;
            const ex = e.x + Math.cos(ang) * 5.6;
            const ez = e.z + Math.sin(ang) * 5.6;
            if (
              this.config.arenaId === 'colossal_island' &&
              !isOnColossalTerrain(ex, ez, 1.1, this.arenaSeed)
            ) {
              continue;
            }
            this.spawnEnemyAt(
              pickFactionEscort(s),
              ex,
              ez,
              isHourglassBossKind || (this.config.dimension.regime === 'elite' && s % 3 === 0),
              false
            );
          }
        }
      }

      // --- Silent Procedural Chimera Modular Abilities ---
      if (e.chimeraSpec && !(e.stunTimer && e.stunTimer > 0)) {
        const execChimeraAbility = (ab: ChimeraAbilityId) => {
          const toP = Math.atan2(this.playerZ - e.z, this.playerX - e.x);
          switch (ab) {
            case 'orb_fan': {
              const factionHex = this.getArenaProjectileTintHex();
              for (let k = -1; k <= 1; k++) {
                const ang = toP + k * 0.28;
                this.projectiles.push({
                  id: this.nextId++,
                  kind: 'enemy_orb', attackerId: e.id,
                  x: e.x + Math.cos(ang) * (e.radius + 0.55),
                  z: e.z + Math.sin(ang) * (e.radius + 0.55),
                  y: 1.08,
                  vy: 0,
                  vx: Math.cos(ang) * 3.8,
                  vz: Math.sin(ang) * 3.8,
                  radius: 0.62,
                  damage: Math.max(14, Math.round(e.damage * 1.7)),
                  pierce: 1,
                  bouncesLeft: 0,
                  life: 19.0,
                  maxLife: 19.0,
                  spin: ang,
                  isAwakened: false,
                  visualColorHex: factionHex,
                  hitIds: this.acquireHitSet(),
                });
              }
              break;
            }
            case 'mini_laser': {
              const muzzle = e.radius + 0.52;
              const sx = e.x + Math.cos(toP) * muzzle;
              const sz = e.z + Math.sin(toP) * muzzle;
              this.zones.push({
                id: this.nextId++,
                kind: 'enemy_laser_telegraph',
                x: sx,
                z: sz,
                tx: sx + Math.cos(toP) * 23,
                tz: sz + Math.sin(toP) * 23,
                radius: 1.1,
                damagePerTick: Math.round(e.damage * 1.05),
                life: 1.45,
                maxLife: 1.45,
                lockDuration: 0.95,
                sourceY: this.getEnemyEmitterHeight(e),
                tickTimer: 99,
                isAwakened: false,
                sourceEnemyId: e.id,
                dirAngle: toP,
                beamLen: 23,
                laserPattern: 'sniper',
                trackRatio: 0.45,
                beamDuration: 0.28,
                beamWidth: 0.46,
              });
              break;
            }
            case 'ground_slam': {
              if (dist < 14) {
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_slam_telegraph',
                  x: e.x,
                  z: e.z,
                  tx: e.x,
                  tz: e.z,
                  radius: 4.1,
                  damagePerTick: Math.round(e.damage * 1.1),
                  life: 1.15,
                  maxLife: 1.15,
                  tickTimer: 99,
                  isAwakened: false,
                });
              }
              break;
            }
            case 'phase_blink': {
              if (dist > 5 && dist < 20) {
                const side = this.rng() < 0.5 ? 1 : -1;
                const candX = e.x + Math.cos(toP + side * 1.05) * 6.4;
                const candZ = e.z + Math.sin(toP + side * 1.05) * 6.4;
                const safe = constrainToArena(
                  this.config.arenaId,
                  candX,
                  candZ,
                  e.x,
                  e.z,
                  e.radius,
                  this.arenaSeed,
                  this.arenaConstrainScratch
                );
                this.spawnShards(e.x, 0.8, e.z, 'dust', 4, 0.8);
                e.x = safe.x;
                e.z = safe.z;
              }
              break;
            }
            case 'grav_pulse': {
              if (dist < 16) {
                this.zones.push({
                  id: this.nextId++,
                  kind: 'boss_pull_well',
                  x: e.x,
                  z: e.z,
                  tx: e.x,
                  tz: e.z,
                  radius: 6.4,
                  damagePerTick: 0,
                  life: 2.1,
                  maxLife: 2.1,
                  tickTimer: 99,
                  isAwakened: false,
                  pullStrength: 3.4,
                });
              }
              break;
            }
            case 'dash_flank': {
              if (dist < 18) {
                const leadAng = toP + (this.rng() < 0.5 ? 0.32 : -0.32);
                e.vx = Math.cos(leadAng) * e.speed * 2.55;
                e.vz = Math.sin(leadAng) * e.speed * 2.55;
              }
              break;
            }
            case 'death_split':
              // Triggered on death in killEnemy
              break;
          }
        };

        if (e.chimeraCooldownA !== undefined && e.chimeraSpec.abilities[0]) {
          e.chimeraCooldownA -= dt;
          if (e.chimeraCooldownA <= 0 && dist < 34) {
            e.chimeraCooldownA = 3.8 + this.rng() * 1.8;
            execChimeraAbility(e.chimeraSpec.abilities[0]);
          }
        }
        if (e.chimeraCooldownB !== undefined && e.chimeraSpec.abilities[1]) {
          e.chimeraCooldownB -= dt;
          if (e.chimeraCooldownB <= 0 && dist < 34) {
            e.chimeraCooldownB = 4.6 + this.rng() * 2.0;
            execChimeraAbility(e.chimeraSpec.abilities[1]);
          }
        }
      }

      // Chrono Sentinel & Torus Sentinel: telegraphed grav-shock ring when approaching mid-range
      if ((e.kind === 'chrono_sentinel' || e.kind === 'torus_sentinel') && e.pulseCooldown !== undefined) {
        e.pulseCooldown -= dt;
        if (e.pulseCooldown <= 0 && dist < 15.5 && !(e.stunTimer && e.stunTimer > 0)) {
          e.pulseCooldown = e.kind === 'torus_sentinel' ? 4.8 + this.rng() * 1.4 : 5.2 + this.rng() * 1.6;
          this.zones.push({
            id: this.nextId++,
            kind: 'boss_slam_telegraph',
            x: e.x,
            z: e.z,
            tx: e.x,
            tz: e.z,
            radius: e.kind === 'torus_sentinel' ? 5.6 : 5.0,
            damagePerTick: e.damage * 1.15,
            life: 1.15,
            maxLife: 1.15,
            tickTimer: 99,
            isAwakened: false,
          });
        }
      }

      // Cube Artillery & Pylon Warden: early ground telegraph + random radius targeting + -33% Cube Realm cadence
      if ((e.kind === 'cube_artillery' || e.kind === 'pylon_warden') && e.lobCooldown !== undefined) {
        if (e.lobChargeTimer && e.lobChargeTimer > 0) {
          e.lobChargeTimer -= dt;
          if (e.lobChargeTimer <= 0) {
            e.lobChargeTimer = 0;
            const isWarden = e.kind === 'pylon_warden';
            if (activeHostileProjCount >= MAX_HOSTILE_PROJECTILES || nonBossShotsThisTick >= 1) {
              e.lobCooldown = 0.7 + this.rng() * 0.6;
              e.lobWarnX = undefined;
              e.lobWarnZ = undefined;
            } else {
              // -33% fire rate in Cube Realm (cooldown × 1.5)
              e.lobCooldown = isWarden
                ? 5.2 + this.rng() * 1.6
                : 6.8 + this.rng() * 2.25;
              nonBossShotsThisTick++;
              const g = 6.5;
              const startY = this.getEnemyEmitterHeight(e) + 0.35;
              const pScale = e.projectileScaleMult ?? 1.0;
              const escortDmgMult = e.isEscort ? 0.65 : 1.0;
              const factionHex = this.getArenaProjectileTintHex();
              const tx = e.lobWarnX ?? this.playerX;
              const tz = e.lobWarnZ ?? this.playerZ;
              const safeTgt = constrainToArena(
                this.config.arenaId,
                tx,
                tz,
                e.x,
                e.z,
                1.6,
                this.arenaSeed,
                this.arenaConstrainScratch
              );
              const flightT = (isWarden ? 1.35 : 1.28) * 2.0;
              const vx = (safeTgt.x - e.x) / flightT;
              const vz = (safeTgt.z - e.z) / flightT;
              const vy = (0.35 - startY + 0.5 * g * flightT * flightT) / flightT;
              this.projectiles.push({
                id: this.nextId++,
                kind: 'enemy_lob',
                attackerId: e.id,
                x: e.x,
                z: e.z,
                y: startY,
                vx,
                vz,
                vy,
                targetX: safeTgt.x,
                targetZ: safeTgt.z,
                gravity: g,
                aoeRadius: (isWarden ? 2.55 : 2.25) * pScale,
                radius: (isWarden ? 0.62 : 0.56) * pScale,
                damage: Math.max(
                  14,
                  Math.round(e.damage * (isWarden ? 2.3 : 2.1) * escortDmgMult)
                ),
                pierce: 1,
                bouncesLeft: 0,
                life: flightT + 0.5,
                maxLife: flightT,
                spin: this.rng() * Math.PI * 2,
                isAwakened: false,
                visualColorHex: factionHex,
                hitIds: this.acquireHitSet(),
              });
              activeHostileProjCount++;
              e.lobWarnX = undefined;
              e.lobWarnZ = undefined;
            }
          }
        } else {
          e.lobCooldown -= dt;
          const lobRange = Math.max(40, this.frustumHalfH * 1.55);
          if (
            e.lobCooldown <= 0 &&
            dist < lobRange &&
            !(e.stunTimer && e.stunTimer > 0) &&
            activeHostileProjCount < CHARGE_GATE_PROJECTILES
          ) {
            const isWarden = e.kind === 'pylon_warden';
            const pScale = e.projectileScaleMult ?? 1.0;
            // Random offset within 2.2–5.0 m around the player (not strictly dead-center!)
            const randAng = this.rng() * Math.PI * 2;
            const randRad = isWarden ? 1.2 + this.rng() * 2.4 : 2.2 + this.rng() * 2.8;
            const rawTx = this.playerX + Math.cos(randAng) * randRad;
            const rawTz = this.playerZ + Math.sin(randAng) * randRad;
            const safeWarn = constrainToArena(
              this.config.arenaId,
              rawTx,
              rawTz,
              e.x,
              e.z,
              1.6,
              this.arenaSeed,
              this.arenaConstrainScratch
            );
            e.lobWarnX = safeWarn.x;
            e.lobWarnZ = safeWarn.z;
            e.lobWarnRadius = (isWarden ? 2.55 : 2.25) * pScale;
            e.lobChargeTimer = 1.15;
            e.lobChargeMax = 1.15;
          }
        }
      }

      // Arena 1 Elite — Le Fort (cube_fort): locks position & rotation while spawning a 3-5 mini-cube pack, then launches a fast coordinated charge!
      if (e.kind === 'cube_fort') {
        if (e.fortProducing) {
          e.rotY = e.fortLockedYaw ?? e.rotY;
          e.fortSpawnTimer = (e.fortSpawnTimer ?? 0) - dt;
          if (e.fortSpawnTimer <= 0) {
            const targetCount = e.fortPackTarget ?? 4;
            const spawnedSoFar = e.fortSpawnedCount ?? 0;
            if (spawnedSoFar < targetCount && this.enemies.length < 185) {
              const yaw = e.fortLockedYaw ?? e.rotY;
              const frontDist = e.radius + 0.65;
              const sx = e.x + Math.cos(yaw) * frontDist;
              const sz = e.z + Math.sin(yaw) * frontDist;
              const stageAng = yaw + (spawnedSoFar - (targetCount - 1) * 0.5) * 0.52;
              this.spawnEnemyAt('cube_scout', sx, sz, false, false, {
                disableRandomModifier: true,
                waveHpMult: 0.72,
                waveSpeedMult: 1.0,
                isSplitChild: true,
                fortProducerId: e.id,
                fortStaging: true,
                fortStageAngle: stageAng,
              });
              this.spawnShards(sx, 0.85, sz, 'gold', 3, 0.6);
              e.fortSpawnedCount = spawnedSoFar + 1;
              e.fortSpawnTimer = 0.52;
            }
            if ((e.fortSpawnedCount ?? 0) >= targetCount || this.enemies.length >= 185) {
              // Release entire waiting pack in a synchronized fast charge!
              for (let mi = 0; mi < this.enemies.length; mi++) {
                const m = this.enemies[mi];
                if (m.fortProducerId === e.id && m.fortStaging) {
                  m.fortStaging = false;
                  m.fortCharging = true;
                  m.speed *= 1.58;
                }
              }
              this.rings.push({
                id: this.nextId++,
                x: e.x,
                z: e.z,
                radius: e.radius,
                maxRadius: 4.5,
                life: 0.28,
                maxLife: 0.28,
                tone: 'vermilion',
              });
              e.fortProducing = false;
              e.fortCooldown = 7.4 + this.rng() * 2.2;
            }
          }
        } else {
          e.fortCooldown = (e.fortCooldown ?? 3.0) - dt;
          if (e.fortCooldown <= 0 && dist < 36 && !(e.stunTimer && e.stunTimer > 0)) {
            e.fortProducing = true;
            e.fortPackTarget = 3 + Math.floor(this.rng() * 3); // 3 to 5 units
            e.fortSpawnedCount = 0;
            e.fortSpawnTimer = 0.42;
            e.fortLockedYaw = Math.atan2(this.playerZ - e.z, this.playerX - e.x);
            e.rotY = e.fortLockedYaw;
            e.vx = 0;
            e.vz = 0;
            if (this.rings.length < 72) {
              this.rings.push({
                id: this.nextId++,
                x: e.x,
                z: e.z,
                radius: e.radius * 0.85,
                maxRadius: e.radius * 2.35,
                life: 0.36,
                maxLife: 0.36,
                tone: 'brass',
              });
            }
          }
        }
      }

      // Arena 3 Elite — Tore Soigneur (torus_healer): 2 to 4 aurora pulses healing +10% max HP to all enemies (Bosses included) within 10 m, then long cooldown!
      if (e.kind === 'torus_healer') {
        if ((e.healerPulsesLeft ?? 0) > 0) {
          // Smooth ramp-up instead of instantaneous snap to 1.0
          e.healerSpinBoost = Math.min(1.0, (e.healerSpinBoost ?? 0) + dt * 2.2);
          e.healerPulseTimer = (e.healerPulseTimer ?? 0) - dt;
          if (e.healerPulseTimer <= 0) {
            const HEAL_R = 10.0;
            const HEAL_RSQ = HEAL_R * HEAL_R;
            for (let ai = 0; ai < this.enemies.length; ai++) {
              const ally = this.enemies[ai];
              if (ally.hp <= 0) continue;
              const adx = ally.x - e.x;
              const adz = ally.z - e.z;
              if (adx * adx + adz * adz <= HEAL_RSQ) {
                const healAmt = Math.max(1, Math.ceil(ally.maxHp * 0.1));
                ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
              }
            }
            this.zones.push({
              id: this.nextId++,
              kind: 'healer_aurora_pulse',
              x: e.x,
              z: e.z,
              tx: e.x,
              tz: e.z,
              radius: HEAL_R,
              damagePerTick: 0,
              life: 0.85,
              maxLife: 0.85,
              tickTimer: 99,
              isAwakened: false,
              sourceEnemyId: e.id,
            });
            gameAudio.playTorusHeal();
            e.healerPulsesLeft = (e.healerPulsesLeft ?? 1) - 1;
            if (e.healerPulsesLeft > 0) {
              e.healerPulseTimer = 0.72;
            } else {
              e.healerCooldown = 11.2 + this.rng() * 2.4;
            }
          }
        } else {
          // Smooth gentle spin-down after healing sequence finishes
          e.healerSpinBoost = Math.max(0, (e.healerSpinBoost ?? 0) - dt * 1.15);
          e.healerCooldown = (e.healerCooldown ?? 4.0) - dt;
          if (e.healerCooldown <= 0 && dist < 38 && !(e.stunTimer && e.stunTimer > 0)) {
            e.healerPulsesLeft = 2 + Math.floor(this.rng() * 3); // 2 to 4 successive pulses
            e.healerPulseTimer = 0.45;
          }
        }
        // Incremental continuous rotation — eliminates phase jump/backward drill in renderer!
        const boost = e.healerSpinBoost ?? 0;
        const smoothBoost = boost * boost * (3 - 2 * boost);
        e.rotY += dt * (0.4 + smoothBoost * 2.6);
        e.rotX += dt * (0.15 + smoothBoost * 0.9);
      }

      // Arena 4 Elite — Octaèdre Invocateur (octa_summoner): spawns 4 fast low-HP mini-octahedra every 3s, sacrificing 10% max HP per wave!
      if (e.kind === 'octa_summoner') {
        e.summonerTimer = (e.summonerTimer ?? 3.0) - dt;
        if (e.summonerTimer <= 0 && dist < 44 && !(e.stunTimer && e.stunTimer > 0)) {
          e.summonerTimer = 3.0;
          e.summonerCycles = (e.summonerCycles ?? 0) + 1;
          gameAudio.playChronoSummon();
          const baseA = this.rng() * Math.PI * 2;
          for (let si = 0; si < 4; si++) {
            if (this.enemies.length >= 190) break;
            const ang = baseA + (si / 4) * Math.PI * 2;
            const rawSx = e.x + Math.cos(ang) * (e.radius + 1.45);
            const rawSz = e.z + Math.sin(ang) * (e.radius + 1.45);
            const safeS = constrainToArena(
              this.config.arenaId,
              rawSx,
              rawSz,
              e.x,
              e.z,
              0.55,
              this.arenaSeed,
              this.arenaConstrainScratch
            );
            this.spawnEnemyAt('octa_drone', safeS.x, safeS.z, false, false, {
              disableRandomModifier: true,
              waveHpMult: 0.32,
              waveSpeedMult: 1.55,
              radiusScaleMult: 0.68,
              isSplitChild: true,
            });
          }
          if (this.rings.length < 72) {
            this.rings.push({
              id: this.nextId++,
              x: e.x,
              z: e.z,
              radius: 0.5,
              maxRadius: 3.4,
              life: 0.3,
              maxLife: 0.3,
              tone: 'brass',
            });
          }
          const hpCost = Math.max(1, Math.ceil(e.maxHp * 0.1));
          e.hp -= hpCost;
          e.flashTimer = 0.08;
          if (e.summonerCycles >= 10 || e.hp <= 0) {
            e.hp = 0;
            this.handleEnemyKilled(e);
            this.enemyById.delete(e.id);
            this.navSteerCache.delete(e.id);
            continue;
          }
        }
      }

      // Arena 6 Elite — Invocateur du Temps (chrono_summoner): periodically summons 3 fast fragile chrono_mini hourglasses that slow on contact
      if (e.kind === 'chrono_summoner') {
        e.summonerTimer = (e.summonerTimer ?? 4.2) - dt;
        if (e.summonerTimer <= 0 && dist < 44 && !(e.stunTimer && e.stunTimer > 0)) {
          e.summonerTimer = 4.2;
          let activeMinis = 0;
          for (let mi = 0; mi < this.enemies.length; mi++) {
            if (this.enemies[mi].kind === 'chrono_mini' && this.enemies[mi].hp > 0) activeMinis++;
          }
          if (activeMinis < 12) {
            gameAudio.playChronoSummon();
            gameAudio.playChronoMiniSpawn();
            const baseA = this.rng() * Math.PI * 2;
            for (let si = 0; si < 3; si++) {
              if (this.enemies.length >= 190 || activeMinis >= 12) break;
              const ang = baseA + (si / 3) * Math.PI * 2;
              const rawSx = e.x + Math.cos(ang) * (e.radius + 1.45);
              const rawSz = e.z + Math.sin(ang) * (e.radius + 1.45);
              const safeS = constrainToArena(
                this.config.arenaId,
                rawSx,
                rawSz,
                e.x,
                e.z,
                0.55,
                this.arenaSeed,
                this.arenaConstrainScratch
              );
              this.spawnEnemyAt('chrono_mini', safeS.x, safeS.z, false, false, {
                disableRandomModifier: true,
                isSplitChild: true,
              });
              activeMinis++;
            }
            if (this.rings.length < 72) {
              this.rings.push({
                id: this.nextId++,
                x: e.x,
                z: e.z,
                radius: 0.5,
                maxRadius: 3.4,
                life: 0.3,
                maxLife: 0.3,
                tone: 'brass',
              });
            }
          }
        }
      }

      // Arena 4 Elite — Octaèdre Champ de Force (octa_shielder): broken 3s -> 10s regrow; slow continuous regen if partially damaged
      if (e.kind === 'octa_shielder') {
        if (e.forcefieldFlashTimer && e.forcefieldFlashTimer > 0) {
          e.forcefieldFlashTimer = Math.max(0, e.forcefieldFlashTimer - rawDt);
        }
        const maxShield = e.forcefieldMaxHp ?? 1000;
        if ((e.forcefieldBrokenTimer ?? 0) > 0) {
          e.forcefieldBrokenTimer = Math.max(0, (e.forcefieldBrokenTimer ?? 0) - dt);
          if (e.forcefieldBrokenTimer <= 0) {
            e.forcefieldRegrowTimer = 10.0;
            e.forcefieldHp = Math.max(1, Math.round(maxShield * 0.1));
            gameAudio.playOctaShieldUp();
            if (!this.activeForcefields.includes(e)) {
              this.activeForcefields.push(e);
            }
          }
        } else if ((e.forcefieldRegrowTimer ?? 0) > 0) {
          e.forcefieldRegrowTimer = Math.max(0, (e.forcefieldRegrowTimer ?? 0) - dt);
          const regrowRate = (maxShield * 0.9) / 10.0;
          e.forcefieldHp = Math.min(maxShield, (e.forcefieldHp ?? 0) + regrowRate * dt);
        } else if ((e.forcefieldHp ?? 0) > 0 && (e.forcefieldHp ?? 0) < maxShield) {
          // Partially damaged without breaking: ~7s to recover 50% (between 5s and 10s)
          const regenRate = maxShield / 14.0;
          e.forcefieldHp = Math.min(maxShield, (e.forcefieldHp ?? 0) + regenRate * dt);
        }
      }

      // Arena 5 Elite — Pylône Tesla (pylon_tesla): 5 m geometric electric zone continuously lashing the player inside it
      if (e.kind === 'pylon_tesla') {
        if (dist <= 5.0 && !(e.stunTimer && e.stunTimer > 0)) {
          e.teslaZapping = true;
          e.teslaZapTimer = (e.teslaZapTimer ?? 0) - dt;
          if (e.teslaZapTimer <= 0) {
            e.teslaZapTimer = 0.42;
            gameAudio.playPylonEnemyTesla();
            const emitY = this.getEnemyEmitterHeight(e);
            if (this.beams.length < 72) {
              this.beams.push({
                id: this.nextId++,
                x1: e.x,
                z1: e.z,
                y1: emitY,
                x2: this.playerX,
                z2: this.playerZ,
                y2: 0.92,
                width: 0.34,
                life: 0.24,
                maxLife: 0.24,
                kind: 'enemy_arc',
                sourceEnemyId: e.id,
                visualColorHex: 0xef4444,
              });
            }
            this.takePlayerHit(Math.max(8, Math.round(e.damage * 0.72)), e.x, e.z, undefined, e.id);
          }
        } else {
          e.teslaZapping = false;
          e.teslaZapTimer = Math.min(e.teslaZapTimer ?? 0.08, 0.08);
        }
      }

      // Arena 5 Elite — Pylône Avancé (pylon_amplifier): invisible 5 m aura pulsing every 1s (+10% HP, speed, damage stackable; excludes Bosses, CAN buff other Amplifiers)
      if (e.kind === 'pylon_amplifier') {
        e.ampPulseTimer = (e.ampPulseTimer ?? 1.0) - dt;
        if (e.ampPulseTimer <= 0 && !(e.stunTimer && e.stunTimer > 0)) {
          e.ampPulseTimer = 1.0;
          const AMP_R = 5.0;
          const near = this.grid.queryRadius(e.x, e.z, AMP_R, this.queryBuf);
          let buffedAny = false;
          for (let ai = 0; ai < near.length; ai++) {
            const ally = near[ai];
            if (ally.id === e.id || ally.hp <= 0) continue;
            if (ally.isBoss || isBossKind(ally.kind)) continue;
            if (ally.ampBaseMaxHp === undefined) {
              ally.ampBaseMaxHp = ally.maxHp;
              ally.ampBaseSpeed = ally.speed;
              ally.ampBaseDamage = ally.damage;
            }
            const curStacks = ally.ampStacks ?? 0;
            const nextStacks = Math.min(15, curStacks + 1);
            if (nextStacks > curStacks) {
              const prevMax = ally.maxHp;
              ally.ampStacks = nextStacks;
              const mult = 1 + nextStacks * 0.1;
              ally.maxHp = Math.max(1, Math.round(ally.ampBaseMaxHp * mult));
              ally.hp = Math.min(ally.maxHp, ally.hp + Math.max(1, ally.maxHp - prevMax));
              ally.speed = (ally.ampBaseSpeed ?? ally.speed) * mult;
              ally.damage = Math.max(1, Math.round((ally.ampBaseDamage ?? ally.damage) * mult));
              buffedAny = true;
            }
          }
          if (buffedAny && this.rings.length < 72) {
            this.rings.push({
              id: this.nextId++,
              x: e.x,
              z: e.z,
              radius: 0.65,
              maxRadius: AMP_R,
              life: 0.42,
              maxLife: 0.42,
              tone: 'brass',
            });
          }
        }
      }

      if (e.laserCooldown !== undefined) {
        e.laserCooldown -= dt;
        if (e.laserCooldown <= 0 && dist < 38 && !(e.stunTimer && e.stunTimer > 0)) {
          e.laserCooldown = e.isBoss ? 4.1 : e.kind === 'tetra_laser' ? 4.4 + this.rng() * 1.4 : 4.7;
          const baseAng = Math.atan2(this.playerZ - e.z, this.playerX - e.x);
          const len = e.isBoss ? 80 : Math.round(35 * Math.max(1, e.scaleMult ?? 1));
          const bossRateScale = e.isBoss ? 0.67 : 1.0;
          const muzzle = e.radius + 0.58;
          const roll = this.rng();

          const pushLaserTelegraph = (opts: {
            ang: number;
            life: number;
            pattern: 'sniper' | 'sweep' | 'cross' | 'twin_pincer' | 'burst_rail';
            damageMult?: number;
            trackRatio?: number;
            sweepRate?: number;
            beamAngularVel?: number;
            beamDuration?: number;
            beamWidth?: number;
            burstRemaining?: number;
            lockDuration?: number;
          }) => {
            const sx = e.x + Math.cos(opts.ang) * muzzle;
            const sz = e.z + Math.sin(opts.ang) * muzzle;
            this.zones.push({
              id: this.nextId++,
              kind: 'enemy_laser_telegraph',
              x: sx,
              z: sz,
              tx: sx + Math.cos(opts.ang) * len,
              tz: sz + Math.sin(opts.ang) * len,
              radius: 1.4,
              damagePerTick: e.damage * (opts.damageMult ?? 1.2),
              life: opts.life,
              maxLife: opts.life,
              lockDuration: opts.lockDuration ?? 1.0,
              sourceY: this.getEnemyEmitterHeight(e),
              tickTimer: 99,
              isAwakened: e.isBoss,
              sourceEnemyId: e.id,
              dirAngle: opts.ang,
              beamLen: len,
              laserPattern: opts.pattern,
              trackRatio: opts.trackRatio !== undefined ? opts.trackRatio * bossRateScale : undefined,
              sweepRate: opts.sweepRate !== undefined ? opts.sweepRate * bossRateScale : undefined,
              beamAngularVel:
                opts.beamAngularVel !== undefined ? opts.beamAngularVel * bossRateScale : undefined,
              beamDuration: opts.beamDuration,
              beamWidth: opts.beamWidth,
              burstRemaining: opts.burstRemaining,
            });
          };

          if (e.isBoss) {
            const guestLaserSynced =
              Boolean(this.config.coop && !this.config.coop.isHost) &&
              Date.now() - this.coopLastHostSignalMs < 4000;
            if (guestLaserSynced) {
              // Wait for authoritative Host attackSeq replay so both screens fire the exact same boss laser
            } else if (roll < 0.25) {
              if (this.config.coop?.isHost) {
                e.bossAttackSeq = ((e.bossAttackSeq ?? 0) + 1) & 15;
                e.bossAttackKind = 2;
                e.bossDirRad = baseAng;
                this.coopHostSyncAcc = 99;
              }
              for (let s = 0; s < 2; s++) {
                const sign = s === 0 ? 1 : -1;
                pushLaserTelegraph({
                  ang: baseAng + sign * 0.72,
                  life: 1.75,
                  lockDuration: 1.0,
                  pattern: 'sweep',
                  damageMult: 1.22,
                  beamAngularVel: ((-sign * 1.15) / 2.5) * 0.5,
                  beamDuration: 2.05,
                  beamWidth: 0.72,
                });
              }
            } else if (roll < 0.5) {
              if (this.config.coop?.isHost) {
                e.bossAttackSeq = ((e.bossAttackSeq ?? 0) + 1) & 15;
                e.bossAttackKind = 3;
                e.bossDirRad = baseAng;
                this.coopHostSyncAcc = 99;
              }
              const rays = 6;
              const spinSign = this.rng() < 0.5 ? 1 : -1;
              for (let r = 0; r < rays; r++) {
                pushLaserTelegraph({
                  ang: baseAng + (r / rays) * Math.PI * 2,
                  life: 1.85,
                  lockDuration: 1.0,
                  pattern: 'cross',
                  damageMult: 1.15,
                  sweepRate: ((spinSign * 0.24) / 2.5) * 0.5,
                  beamDuration: 0.42,
                  beamWidth: 0.64,
                });
              }
            } else if (roll < 0.75) {
              if (this.config.coop?.isHost) {
                e.bossAttackSeq = ((e.bossAttackSeq ?? 0) + 1) & 15;
                e.bossAttackKind = 4;
                e.bossDirRad = baseAng;
                this.coopHostSyncAcc = 99;
              }
              const pairs = [0.62, 0.3];
              for (const spread of pairs) {
                pushLaserTelegraph({
                  ang: baseAng + spread,
                  life: 1.8,
                  lockDuration: 1.0,
                  pattern: 'twin_pincer',
                  sweepRate: ((-spread * 0.5) / 2.5) * 0.5,
                  beamDuration: 0.36,
                  beamWidth: 0.66,
                });
                pushLaserTelegraph({
                  ang: baseAng - spread,
                  life: 1.8,
                  lockDuration: 1.0,
                  pattern: 'twin_pincer',
                  sweepRate: ((spread * 0.5) / 2.5) * 0.5,
                  beamDuration: 0.36,
                  beamWidth: 0.66,
                });
              }
            } else {
              if (this.config.coop?.isHost) {
                e.bossAttackSeq = ((e.bossAttackSeq ?? 0) + 1) & 15;
                e.bossAttackKind = 5;
                e.bossDirRad = baseAng;
                this.coopHostSyncAcc = 99;
              }
              const fanCount = this.bossesDefeated > 0 ? 5 : 3;
              for (let f = 0; f < fanCount; f++) {
                const offset = (f - (fanCount - 1) / 2) * 0.32;
                pushLaserTelegraph({
                  ang: baseAng + offset,
                  life: 1.6,
                  lockDuration: 1.0,
                  pattern: 'burst_rail',
                  damageMult: 1.2,
                  beamDuration: 0.28,
                  beamWidth: 0.62,
                  burstRemaining: f === Math.floor(fanCount / 2) ? 1 : 0,
                });
              }
            }
          } else if (e.kind === 'tetra_laser') {
            // Arena 2 Elite — Tétraèdre Laser: laser pointer pre-aim -> thin crimson Prism-inspired enemy laser!
            pushLaserTelegraph({
              ang: baseAng,
              life: 1.75,
              lockDuration: 0.85,
              pattern: 'sniper',
              damageMult: 1.32,
              trackRatio: 0.55,
              beamDuration: 0.44,
              beamWidth: 0.22,
            });
          } else {
            if (roll < 0.24) {
              pushLaserTelegraph({
                ang: baseAng,
                life: 1.85,
                lockDuration: 1.0,
                pattern: 'sniper',
                damageMult: 1.35,
                trackRatio: 0.5,
                beamDuration: 0.36,
                beamWidth: 0.68,
              });
            } else if (roll < 0.46) {
              const sign = this.rng() < 0.5 ? 1 : -1;
              pushLaserTelegraph({
                ang: baseAng + sign * 0.52,
                life: 1.65,
                lockDuration: 1.0,
                pattern: 'sweep',
                damageMult: 1.15,
                beamAngularVel: ((-sign * 1.12) / 2.5) * 0.5,
                beamDuration: 1.85,
                beamWidth: 0.56,
              });
            } else if (roll < 0.66) {
              pushLaserTelegraph({
                ang: baseAng + 0.52,
                life: 1.75,
                lockDuration: 1.0,
                pattern: 'twin_pincer',
                damageMult: 1.1,
                sweepRate: (-0.27 / 2.5) * 0.5,
                beamDuration: 0.34,
                beamWidth: 0.54,
              });
              pushLaserTelegraph({
                ang: baseAng - 0.52,
                life: 1.75,
                lockDuration: 1.0,
                pattern: 'twin_pincer',
                damageMult: 1.1,
                sweepRate: (0.27 / 2.5) * 0.5,
                beamDuration: 0.34,
                beamWidth: 0.54,
              });
            } else if (roll < 0.84) {
              const spinSign = this.rng() < 0.5 ? 1 : -1;
              const phase = this.rng() < 0.5 ? 0 : Math.PI / 4;
              for (let r = 0; r < 4; r++) {
                pushLaserTelegraph({
                  ang: baseAng + phase + (r * Math.PI) / 2,
                  life: 1.8,
                  lockDuration: 1.0,
                  pattern: 'cross',
                  damageMult: 1.05,
                  sweepRate: ((spinSign * 0.2) / 2.5) * 0.5,
                  beamDuration: 0.34,
                  beamWidth: 0.5,
                });
              }
            } else {
              pushLaserTelegraph({
                ang: baseAng,
                life: 1.45,
                lockDuration: 1.0,
                pattern: 'burst_rail',
                damageMult: 0.95,
                beamDuration: 0.24,
                beamWidth: 0.46,
                burstRemaining: e.isElite ? 2 : 1,
              });
            }
          }
        }
      }

      // Ranged 3D Luminous Light-Cube & Arrow attacks (~1.0s spiral center charge, 2x slower, 2x damage!)
      if (e.orbCooldown !== undefined && e.kind !== 'chrono_echo') {
        const pScale = e.projectileScaleMult ?? 1.0;
        const escortDmgMult = e.isEscort ? 0.65 : 1.0;
        const factionHex = this.getArenaProjectileTintHex();
        const spawnOrb = (
          ang: number,
          spd: number,
          rad: number,
          dmgMult: number,
          life = 12.5,
          fromCenter = false,
          homing = false,
          homingTurnRate = 0.68
        ) => {
          const cap = e.isBoss ? MAX_BOSS_HOSTILE_PROJECTILES : MAX_HOSTILE_PROJECTILES;
          if (activeHostileProjCount >= cap) return;
          const effSpd = spd * 0.5;
          const effLife = life * 1.15;
          const effRad = rad * pScale;
          const offset = fromCenter ? 0 : e.radius + effRad * 0.9;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'enemy_orb', attackerId: e.id,
            x: e.x + Math.cos(ang) * offset,
            z: e.z + Math.sin(ang) * offset,
            y: fromCenter ? this.getEnemyEmitterHeight(e) : 1.08,
            vy: 0,
            vx: Math.cos(ang) * effSpd,
            vz: Math.sin(ang) * effSpd,
            radius: effRad,
            damage: Math.max(12, Math.round(e.damage * dmgMult * 2.0 * escortDmgMult)),
            pierce: 1,
            bouncesLeft: 0,
            life: effLife,
            maxLife: effLife,
            spin: ang,
            isAwakened: homing,
            homingPlayer: homing,
            homingTurnRate: homing ? homingTurnRate * 0.55 : undefined,
            visualColorHex: factionHex,
            hitIds: this.acquireHitSet(),
          });
          activeHostileProjCount++;
        };

        const isNonBossShooter =
          e.kind === 'torus_weaver' ||
          e.kind === 'torus_sentinel' ||
          e.kind === 'tetra_archer' ||
          e.kind === 'orb_caster' ||
          e.kind === 'octa_prism' ||
          e.kind === 'chrono_sentinel';

        if (isNonBossShooter) {
          if (e.orbChargeTimer && e.orbChargeTimer > 0) {
            e.orbChargeTimer -= dt;
            // Tetra Archer: tracks player with dashed laser sightline during first 1.5s, locks final 0.5s
            if (e.kind === 'tetra_archer' && e.orbChargeTimer > 0.45) {
              e.aimTargetX = this.playerX;
              e.aimTargetZ = this.playerZ;
            }
            if (e.orbChargeTimer <= 0) {
              e.orbChargeTimer = 0;
              if (activeHostileProjCount >= MAX_HOSTILE_PROJECTILES || nonBossShotsThisTick >= 1) {
                e.orbCooldown = 0.65 + this.rng() * 0.65;
              } else {
                nonBossShotsThisTick++;
                const aimX = e.kind === 'tetra_archer' && e.aimTargetX !== undefined ? e.aimTargetX : this.playerX;
                const aimZ = e.kind === 'tetra_archer' && e.aimTargetZ !== undefined ? e.aimTargetZ : this.playerZ;
                const fireAng = Math.atan2(aimZ - e.z, aimX - e.x);
                if (e.kind === 'tetra_archer') {
                  e.orbCooldown = 3.8 + this.rng() * 1.5;
                  // Faster elongated pyramid arrow with gentle curve and NO U-turn once past player!
                  const arrowSpd = 12.8;
                  this.projectiles.push({
                    id: this.nextId++,
                    kind: 'enemy_arrow',
                    attackerId: e.id,
                    x: e.x,
                    z: e.z,
                    y: this.getEnemyEmitterHeight(e),
                    vy: 0,
                    vx: Math.cos(fireAng) * arrowSpd,
                    vz: Math.sin(fireAng) * arrowSpd,
                    radius: 0.52 * pScale,
                    damage: Math.max(14, Math.round(e.damage * 2.1 * escortDmgMult)),
                    pierce: 1,
                    bouncesLeft: 0,
                    life: 5.5,
                    maxLife: 5.5,
                    spin: fireAng,
                    isAwakened: true,
                    homingPlayer: true,
                    homingTurnRate: 0.74,
                    arrowPassedPlayer: false,
                    visualColorHex: factionHex,
                    hitIds: this.acquireHitSet(),
                  });
                  activeHostileProjCount++;
                } else if (e.kind === 'torus_sentinel') {
                  e.orbCooldown = 5.2 + this.rng() * 1.6;
                  const spokes = e.isEscort ? 2 : 3;
                  for (let k = 0; k < spokes; k++) {
                    spawnOrb(fireAng + (k / spokes) * Math.PI * 2, 7.2, 0.72, 0.92, 10.5, true);
                  }
                } else if (e.kind === 'torus_weaver') {
                  e.orbCooldown = 4.6 + this.rng() * 1.6;
                  spawnOrb(fireAng, 7.6, 0.72, 0.95, 11.0, true);
                } else if (e.kind === 'orb_caster') {
                  e.orbCooldown = 4.6 + this.rng() * 1.6;
                  spawnOrb(fireAng, 6.4, 0.72, 0.95, 11.5, true);
                } else if (e.kind === 'octa_prism') {
                  e.orbCooldown = 5.0 + this.rng() * 1.6;
                  if (e.isEscort) {
                    spawnOrb(fireAng, 7.1, 0.68, 0.88, 11.0, true);
                  } else {
                    for (const off of [-0.24, 0.24]) {
                      spawnOrb(fireAng + off, 7.1, 0.68, 0.88, 11.0, true);
                    }
                  }
                } else if (e.kind === 'chrono_sentinel') {
                  e.orbCooldown = 5.8 + this.rng() * 1.8;
                  const phase = this.elapsedSec * 0.6;
                  const rays = e.isEscort ? 2 : 3;
                  for (let k = 0; k < rays; k++) {
                    spawnOrb(phase + (k / rays) * Math.PI * 2, 6.0, 0.7, 0.9, 11.0, true);
                  }
                }
              }
            }
          } else {
            e.orbCooldown -= dt;
            const shooterRange = Math.max(46, this.frustumHalfH * 1.6);
            if (
              e.orbCooldown <= 0 &&
              dist < shooterRange &&
              !(e.stunTimer && e.stunTimer > 0) &&
              activeHostileProjCount < CHARGE_GATE_PROJECTILES
            ) {
              // Tetra Archer aims with a ~2.0s pale->crimson dashed laser sightline before firing!
              const cDur = e.kind === 'tetra_archer' ? 2.0 : 1.0;
              e.orbChargeTimer = cDur;
              e.orbChargeMax = cDur;
              if (e.kind === 'tetra_archer') {
                e.aimTargetX = this.playerX;
                e.aimTargetZ = this.playerZ;
              }
            }
          }
        } else {
          e.orbCooldown -= dt;
          const bossOrbRange = Math.max(52, this.frustumHalfH * 1.75);
          if (e.orbCooldown <= 0 && dist < bossOrbRange && !(e.stunTimer && e.stunTimer > 0)) {
            const baseAng = Math.atan2(this.playerZ - e.z, this.playerX - e.x);
            if (e.kind === 'boss_seraph') {
              e.orbCooldown = 2.9;
              const spinPhase = this.elapsedSec * 1.3;
              for (let k = 0; k < 8; k++) {
                spawnOrb(spinPhase + (k / 8) * Math.PI * 2, 7.6, 0.72, 0.85, 14.0);
              }
            } else if (e.kind === 'boss_leviathan') {
              e.orbCooldown = 4.4;
              for (let k = 0; k < 10; k++) {
                spawnOrb(baseAng + (k / 10) * Math.PI * 2, 6.2, 0.76, 0.9, 14.5);
              }
            } else if (e.kind === 'boss_mirage') {
              // Sweeping 5 curving triangular arrow fan (2x slower, 2x damage)
              e.orbCooldown = 2.9;
              for (let k = -2; k <= 2; k++) {
                if (activeHostileProjCount >= MAX_BOSS_HOSTILE_PROJECTILES) break;
                const ang = baseAng + k * 0.24;
                this.projectiles.push({
                  id: this.nextId++,
                  kind: 'enemy_arrow',
                  attackerId: e.id,
                  x: e.x,
                  z: e.z,
                  y: this.getEnemyEmitterHeight(e),
                  vy: 0,
                  vx: Math.cos(ang) * 4.1,
                  vz: Math.sin(ang) * 4.1,
                  radius: 0.56 * pScale,
                  damage: Math.max(18, Math.round(e.damage * 1.84)),
                  pierce: 1,
                  bouncesLeft: 0,
                  life: 9.6,
                  maxLife: 9.6,
                  spin: ang,
                  isAwakened: true,
                  homingPlayer: true,
                  homingTurnRate: 0.66,
                  arrowPassedPlayer: false,
                  visualColorHex: factionHex,
                  hitIds: this.acquireHitSet(),
                });
                activeHostileProjCount++;
              }
            } else if (e.kind === 'boss_dunespire') {
              // Tri-spread gently curving tetrahedron arrows (2x slower, 2x damage)
              e.orbCooldown = 3.2;
              for (let k = -1; k <= 1; k++) {
                if (activeHostileProjCount >= MAX_BOSS_HOSTILE_PROJECTILES) break;
                const ang = baseAng + k * 0.45;
                this.projectiles.push({
                  id: this.nextId++,
                  kind: 'enemy_arrow',
                  attackerId: e.id,
                  x: e.x,
                  z: e.z,
                  y: this.getEnemyEmitterHeight(e),
                  vy: 0,
                  vx: Math.cos(ang) * 4.0,
                  vz: Math.sin(ang) * 4.0,
                  radius: 0.58 * pScale,
                  damage: Math.max(18, Math.round(e.damage * 1.9)),
                  pierce: 1,
                  bouncesLeft: 0,
                  life: 10.0,
                  maxLife: 10.0,
                  spin: ang,
                  isAwakened: true,
                  homingPlayer: true,
                  homingTurnRate: 0.70,
                  arrowPassedPlayer: false,
                  visualColorHex: factionHex,
                  hitIds: this.acquireHitSet(),
                });
                activeHostileProjCount++;
              }
            } else if (e.kind === 'boss_sirocco') {
              // Tangential twin-turbine gently curving arrow bursts (2x slower, 2x damage)
              e.orbCooldown = 2.9;
              const spin = this.elapsedSec * 1.8;
              for (let k = 0; k < 6; k++) {
                if (activeHostileProjCount >= MAX_BOSS_HOSTILE_PROJECTILES) break;
                const ang = spin + (k / 6) * Math.PI * 2;
                this.projectiles.push({
                  id: this.nextId++,
                  kind: 'enemy_arrow',
                  attackerId: e.id,
                  x: e.x,
                  z: e.z,
                  y: this.getEnemyEmitterHeight(e),
                  vy: 0,
                  vx: Math.cos(ang) * 4.25,
                  vz: Math.sin(ang) * 4.25,
                  radius: 0.54 * pScale,
                  damage: Math.max(18, Math.round(e.damage * 1.8)),
                  pierce: 1,
                  bouncesLeft: 0,
                  life: 9.0,
                  maxLife: 9.0,
                  spin: ang,
                  isAwakened: true,
                  homingPlayer: true,
                  homingTurnRate: 0.62,
                  arrowPassedPlayer: false,
                  visualColorHex: factionHex,
                  hitIds: this.acquireHitSet(),
                });
                activeHostileProjCount++;
              }
            } else if (e.kind === 'boss_eclipse') {
              // 3 slow homing void light-cubes
              e.orbCooldown = 3.8;
              for (let k = -1; k <= 1; k++) {
                spawnOrb(baseAng + k * 0.65, 6.2, 0.78, 0.92, 6.8, false, true);
              }
            } else if (e.kind === 'boss_null_hydra') {
              // 3 orbiting-node triad volleys
              e.orbCooldown = 3.1;
              const baseTri = this.elapsedSec * 1.1;
              for (let k = 0; k < 3; k++) {
                const a = baseTri + (k / 3) * Math.PI * 2;
                spawnOrb(a, 7.8, 0.72, 0.85, 13.0);
                spawnOrb(a + 0.18, 7.2, 0.66, 0.8, 13.0);
              }
            } else if (e.kind === 'boss_bridgebreaker') {
              // Twin flanking corridor barrages
              e.orbCooldown = 3.4;
              for (const side of [-0.42, 0.42]) {
                spawnOrb(baseAng + side, 8.4, 0.74, 0.88, 13.0);
                spawnOrb(baseAng + side * 0.65, 7.6, 0.7, 0.84, 13.0);
              }
            } else if (e.kind === 'boss_maelstrom') {
              // Dual-arm needle spiral
              e.orbCooldown = 1.9;
              const arm = (e.bossAuxAngle ?? 0) + 0.55;
              e.bossAuxAngle = arm;
              for (let k = 0; k < 4; k++) {
                spawnOrb(arm + (k * Math.PI) * 0.5, 8.4, 0.64, 0.78, 12.5);
              }
            } else if (e.kind === 'boss_sovereign') {
              // Sovereign 8-orb alternating cross
              e.orbCooldown = 3.2;
              const spin = this.elapsedSec * 0.9;
              for (let k = 0; k < 8; k++) {
                spawnOrb(spin + (k / 8) * Math.PI * 2, 7.6, 0.72, 0.88, 13.5);
              }
            } else if (e.kind === 'boss_chronos_sovereign') {
              // Hourglass Sovereign 6-orb gilded clockwork ring
              e.orbCooldown = 3.1;
              const spin = this.elapsedSec * 0.75;
              for (let k = 0; k < 6; k++) {
                spawnOrb(spin + (k / 6) * Math.PI * 2, 7.8, 0.7, 0.84, 12.5);
              }
            } else if (e.kind === 'boss_paradox_astrolabe') {
              // Paradox Astrolabe twin counter-rotating gimbal bursts + Past Echo tag
              e.orbCooldown = 2.8;
              const spin = this.elapsedSec * 1.15;
              for (let k = 0; k < 4; k++) {
                spawnOrb(spin + (k / 4) * Math.PI * 2, 8.2, 0.66, 0.8, 12.0);
              }
              this.recordTemporalEchoAttack(e, 'orb', this.playerX, this.playerZ);
            }
          }
        }
      }

      if (e.reverbChargeTimer !== undefined && e.reverbChargeTimer > 0) {
        e.reverbChargeTimer -= dt;
        e.flashTimer = Math.max(e.flashTimer, 0.25);
        if (e.reverbChargeTimer <= 0) {
          const blastR = 4.8 * (e.radius / 0.8) * this.cachedFrameAreaMult;
          const hits = this.grid.queryRadius(e.x, e.z, blastR, this.splashBuf);
          for (let h = 0; h < hits.length; h++) {
            const victim = hits[h];
            const prevWep = this.activeDamageWeapon;
            this.activeDamageWeapon = 'quake';
            this.damageEnemy(victim, e.reverbDamage || 65, false);
            this.activeDamageWeapon = prevWep;
            if (!this.isEnemyHeavy(victim)) {
              const kx = victim.x - e.x;
              const kz = victim.z - e.z;
              const kd = Math.hypot(kx, kz) || 1;
              victim.x += (kx / kd) * 2.2;
              victim.z += (kz / kd) * 2.2;
            }
          }
          this.spawnExplosion3D(e.x, e.z, blastR, 'heavy', 'player');
          gameAudio.playHit(true);
        }
      }

      if (e.modifier === 'big' && !e.isBoss && e.bigStompTimer !== undefined) {
        e.bigStompTimer -= dt;
        if (e.bigStompTimer <= 0 && dist < 7.5 && !(e.stunTimer && e.stunTimer > 0)) {
          e.bigStompTimer = 4.6 + this.rng() * 1.2;
          this.zones.push({
            id: this.nextId++,
            kind: 'boss_slam_telegraph',
            x: e.x,
            z: e.z,
            tx: e.x,
            tz: e.z,
            radius: Math.max(4.6, e.radius + 2.6),
            damagePerTick: Math.max(8, Math.round(e.damage * 0.92)),
            life: 0.85,
            maxLife: 0.85,
            tickTimer: 99,
            isAwakened: false,
            sourceEnemyId: e.id,
          });
        }
      }

      if (e.modifier === 'nemesis') {
        if (dist < 4.6 && this.invulnTimer <= 0) {
          this.takePlayerHit(Math.max(6, Math.round(e.damage * 0.48)), e.x, e.z, undefined, e.id);
        }
        if (e.nemesisLaserTimer !== undefined) {
          e.nemesisLaserTimer -= dt;
          if (e.nemesisLaserTimer <= 0 && dist < 45 && !(e.stunTimer && e.stunTimer > 0)) {
            e.nemesisLaserTimer = 3.6 + this.rng() * 1.5;
            const baseAng = Math.atan2(this.playerZ - e.z, this.playerX - e.x);
            const len = 36;
            const muzzle = e.radius + 0.6;
            const sx = e.x + Math.cos(baseAng) * muzzle;
            const sz = e.z + Math.sin(baseAng) * muzzle;
            this.zones.push({
              id: this.nextId++,
              kind: 'enemy_laser_telegraph',
              x: sx,
              z: sz,
              tx: sx + Math.cos(baseAng) * len,
              tz: sz + Math.sin(baseAng) * len,
              radius: 1.4,
              damagePerTick: Math.round(e.damage * 1.3),
              life: 1.65,
              maxLife: 1.65,
              lockDuration: 1.0,
              sourceY: this.getEnemyEmitterHeight(e),
              tickTimer: 99,
              isAwakened: false,
              sourceEnemyId: e.id,
              dirAngle: baseAng,
              beamLen: len,
              laserPattern: 'sniper',
              trackRatio: 0.4,
              beamDuration: 0.35,
              beamWidth: 0.58,
            });
          }
        }
        if (e.nemesisMinionTimer !== undefined) {
          e.nemesisMinionTimer -= dt;
          if (e.nemesisMinionTimer <= 0 && dist < 50) {
            e.nemesisMinionTimer = 9.0 + this.rng() * 3.0;
            for (let m = 0; m < 3; m++) {
              const spawnAng = (m / 3) * Math.PI * 2 + this.rng() * 0.5;
              const mx = e.x + Math.cos(spawnAng) * 2.8;
              const mz = e.z + Math.sin(spawnAng) * 2.8;
              if (
                this.config.arenaId === 'colossal_island' &&
                !isOnColossalTerrain(mx, mz, 1.0, this.arenaSeed)
              ) {
                continue;
              }
              this.spawnEnemyAt(this.getFactionFodderKind(), mx, mz, false, false, {
                waveTintHex: 0xe11d48,
                waveHpMult: 0.75,
              });
            }
            this.rings.push({
              id: this.nextId++,
              x: e.x,
              z: e.z,
              radius: 1.0,
              maxRadius: 5.5,
              life: 0.3,
              maxLife: 0.3,
              tone: 'vermilion',
            });
          }
        }
      }

      if (e.modifier === 'siphon') {
        if (e.siphonPulseTimer !== undefined) {
          e.siphonPulseTimer -= dt;
          if (e.siphonPulseTimer <= 0 && dist < 32) {
            e.siphonPulseTimer = 3.2 + this.rng() * 1.0;
            const rippleR = 8.0;
            if (dist < rippleR) {
              const pdx = e.x - this.playerX;
              const pdz = e.z - this.playerZ;
              const pdd = Math.hypot(pdx, pdz) || 1;
              this.playerX += (pdx / pdd) * 1.45;
              this.playerZ += (pdz / pdd) * 1.45;
              if (this.invulnTimer <= 0) {
                this.takePlayerHit(Math.max(4, Math.round(e.damage * 0.38)), e.x, e.z, undefined, e.id);
              }
            }
            this.rings.push({
              id: this.nextId++,
              x: e.x,
              z: e.z,
              radius: 0.6,
              maxRadius: rippleR,
              life: 0.28,
              maxLife: 0.28,
              tone: 'player',
              fadeOutDuration: 0.65,
              fadeOutTimer: 0.65,
            });
          }
        }
      }

      // --- Hourglass Sanctum: Modular Temporal Powers Engine ---
      if (e.temporalGlitchTimer && e.temporalGlitchTimer > 0) {
        e.temporalGlitchTimer = Math.max(0, e.temporalGlitchTimer - rawDt);
      }
      if (e.rewindCooldown && e.rewindCooldown > 0) {
        e.rewindCooldown = Math.max(0, e.rewindCooldown - dt);
      }
      if (e.temporalDashCooldown && e.temporalDashCooldown > 0) {
        e.temporalDashCooldown = Math.max(0, e.temporalDashCooldown - dt);
      }
      if (e.phaseDodgeCooldown && e.phaseDodgeCooldown > 0) {
        e.phaseDodgeCooldown = Math.max(0, e.phaseDodgeCooldown - dt);
      }
      if (e.dilationCooldown && e.dilationCooldown > 0) {
        e.dilationCooldown = Math.max(0, e.dilationCooldown - dt);
      }
      if (e.temporalPowers && e.temporalPowers.length > 0 && !(e.stunTimer && e.stunTimer > 0)) {
        // Power 1: Rembobinage safety trigger check (if HP dipped below 50% from DOT/bypass)
        if (
          e.hp > 0 &&
          e.hp < e.maxHp * 0.5 &&
          e.temporalPowers.includes('rewind') &&
          (e.rewindCharges ?? 0) > 0 &&
          (e.rewindCooldown ?? 0) <= 0
        ) {
          this.triggerTemporalRewind(e);
        }

        // Power 2: Chrono-Sniper (Rayon de Stase every 0.3s -> -1% stackable debuff on fire rate, speed, stats)
        if (e.temporalPowers.includes('chrono_sniper') && e.sniperCooldown !== undefined) {
          e.sniperCooldown -= dt;
          if (e.sniperCooldown <= 0 && dist <= 7.0) {
            e.sniperCooldown = 0.3;
            gameAudio.playChronoSniperShot();
            const emitY = this.getEnemyEmitterHeight(e);
            if (this.beams.length < 180) {
              this.beams.push({
                id: this.nextId++,
                x1: e.x,
                z1: e.z,
                x2: this.playerX,
                z2: this.playerZ,
                y1: emitY,
                y2: 1.15,
                width: 0.22,
                life: 0.14,
                maxLife: 0.14,
                kind: 'chrono_stasis_beam',
              });
            }
            const curSt = this.stasisStacksBySource.get(e.id) ?? 0;
            this.stasisStacksBySource.set(e.id, Math.min(70, curSt + 1));
            if (this.invulnTimer <= 0) {
              this.takePlayerHit(Math.max(2, Math.round(e.damage * 0.22)), e.x, e.z, undefined, e.id);
            }
            if (e.temporalPowers.includes('past_echo')) {
              this.recordTemporalEchoAttack(e, 'beam', this.playerX, this.playerZ);
            }
          }
        }

        // Power 3: Dash Temporel (> 11m -> dynamic fast lunge with luminous temporal trail)
        if (
          e.temporalPowers.includes('temporal_dash') &&
          (e.dashCharges ?? 0) > 0 &&
          (e.temporalDashCooldown ?? 0) <= 0 &&
          (e.temporalDashTimer ?? 0) <= 0 &&
          (e.phaseDodgeTimer ?? 0) <= 0 &&
          dist > 11.0
        ) {
          e.dashCharges = (e.dashCharges ?? 1) - 1;
          e.temporalDashTimer = 0.45;
          e.temporalDashCooldown = 1.7;
          const dAng = Math.atan2(this.playerZ - e.z, this.playerX - e.x);
          e.temporalDashVx = Math.cos(dAng) * 23.0;
          e.temporalDashVz = Math.sin(dAng) * 23.0;
          if (this.rings.length < 72) {
            this.rings.push({
              id: this.nextId++,
              x: e.x,
              z: e.z,
              radius: 0.5,
              maxRadius: 3.4,
              life: 0.3,
              maxLife: 0.3,
              tone: 'brass',
            });
          }
          if (this.shards.length < 220) {
            this.spawnShards(e.x, 1.0, e.z, 'gold', 5, 0.9);
          }
        }

        // Power 5: Bulle de Dilatation (4.0s geometric clock dial: -30% player speed, +30% Guardian speed)
        if (
          e.temporalPowers.includes('dilation_bubble') &&
          (e.dilationCharges ?? 0) > 0 &&
          (e.dilationCooldown ?? 0) <= 0 &&
          dist < 24.0
        ) {
          e.dilationCharges = (e.dilationCharges ?? 1) - 1;
          e.dilationCooldown = 5.4;
          const midX = this.playerX * 0.72 + e.x * 0.28;
          const midZ = this.playerZ * 0.72 + e.z * 0.28;
          const dSafe = constrainToArena(
            this.config.arenaId,
            midX,
            midZ,
            e.x,
            e.z,
            1.6,
            this.arenaSeed,
            this.arenaConstrainScratch
          );
          this.zones.push({
            id: this.nextId++,
            kind: 'chrono_dilation',
            x: dSafe.x,
            z: dSafe.z,
            tx: dSafe.x,
            tz: dSafe.z,
            radius: 5.4,
            damagePerTick: 0,
            life: 4.0,
            maxLife: 4.0,
            tickTimer: 99,
            isAwakened: true,
            sourceEnemyId: e.id,
          });
          if (e.temporalPowers.includes('past_echo')) {
            this.recordTemporalEchoAttack(e, 'dilation', dSafe.x, dSafe.z);
          }
        }

        // Power 6: Écho du Passé (records movement + attacks, replays spectral silhouette & attacks with exact 2.0s delay)
        if (e.temporalPowers.includes('past_echo')) {
          if (!e.echoHistory) e.echoHistory = [];
          e.echoSampleTimer = (e.echoSampleTimer ?? 0) - dt;
          if (e.echoSampleTimer <= 0) {
            e.echoSampleTimer = 0.05;
            e.echoHistory.push({
              t: this.elapsedSec,
              x: e.x,
              z: e.z,
              rotY: e.rotY,
            });
          }
          const targetEchoT = this.elapsedSec - 2.0;
          if (e.echoHistory.length > 0 && e.echoHistory[0].t <= targetEchoT) {
            // Advance to most recent sample <= targetEchoT
            let chosenIdx = 0;
            while (
              chosenIdx + 1 < e.echoHistory.length &&
              e.echoHistory[chosenIdx + 1].t <= targetEchoT
            ) {
              chosenIdx++;
            }
            const sample = e.echoHistory[chosenIdx];
            e.echoActive = true;
            e.echoGhostX = sample.x;
            e.echoGhostZ = sample.z;
            e.echoGhostRotY = sample.rotY;
            if (sample.attack && (e.echoLastAttackAt ?? -999) < sample.t) {
              e.echoLastAttackAt = sample.t;
              const etx = sample.tx ?? this.playerX;
              const etz = sample.tz ?? this.playerZ;
              if (sample.attack === 'beam') {
                if (this.beams.length < 180) {
                  this.beams.push({
                    id: this.nextId++,
                    x1: sample.x,
                    z1: sample.z,
                    x2: etx,
                    z2: etz,
                    y1: this.getEnemyEmitterHeight(e),
                    y2: 1.15,
                    width: 0.2,
                    life: 0.16,
                    maxLife: 0.16,
                    kind: 'chrono_stasis_beam',
                  });
                }
                const pd = Math.hypot(this.playerX - etx, this.playerZ - etz);
                if (pd <= 2.4) {
                  const curSt = this.stasisStacksBySource.get(e.id) ?? 0;
                  this.stasisStacksBySource.set(e.id, Math.min(70, curSt + 1));
                  if (this.invulnTimer <= 0) {
                    this.takePlayerHit(Math.max(2, Math.round(e.damage * 0.2)), sample.x, sample.z, undefined, e.id);
                  }
                }
              } else if (sample.attack === 'dilation') {
                this.zones.push({
                  id: this.nextId++,
                  kind: 'chrono_dilation',
                  x: etx,
                  z: etz,
                  tx: etx,
                  tz: etz,
                  radius: 3.8,
                  damagePerTick: 0,
                  life: 2.6,
                  maxLife: 2.6,
                  tickTimer: 99,
                  isAwakened: false,
                  sourceEnemyId: e.id,
                });
              } else if (sample.attack === 'orb' && this.projectiles.length < 220) {
                const oAng = Math.atan2(etz - sample.z, etx - sample.x);
                this.projectiles.push({
                  id: this.nextId++,
                  kind: 'enemy_orb',
                  attackerId: e.id,
                  x: sample.x,
                  z: sample.z,
                  y: 1.18,
                  vy: 0,
                  vx: Math.cos(oAng) * 9.5,
                  vz: Math.sin(oAng) * 9.5,
                  radius: 0.52,
                  damage: Math.max(6, Math.round(e.damage * 0.78)),
                  pierce: 1,
                  bouncesLeft: 0,
                  life: 4.5,
                  maxLife: 4.5,
                  spin: oAng,
                  isAwakened: true,
                  visualColorHex: 0x38bdf8,
                  hitIds: this.acquireHitSet(),
                });
              }
            }
            if (chosenIdx > 0) {
              e.echoHistory.splice(0, chosenIdx);
            }
          }
          // Periodic temporal orb for chrono_echo so its Past Echo always has real attacks to replay!
          if (e.kind === 'chrono_echo' && e.orbCooldown !== undefined) {
            e.orbCooldown -= dt;
            if (e.orbCooldown <= 0 && dist < 28) {
              e.orbCooldown = 2.6;
              const oAng = Math.atan2(this.playerZ - e.z, this.playerX - e.x);
              if (this.projectiles.length < 220) {
                this.projectiles.push({
                  id: this.nextId++,
                  kind: 'enemy_orb',
                  attackerId: e.id,
                  x: e.x + Math.cos(oAng) * (e.radius + 0.4),
                  z: e.z + Math.sin(oAng) * (e.radius + 0.4),
                  y: 1.18,
                  vy: 0,
                  vx: Math.cos(oAng) * 9.8,
                  vz: Math.sin(oAng) * 9.8,
                  radius: 0.56,
                  damage: Math.max(7, Math.round(e.damage * 0.85)),
                  pierce: 1,
                  bouncesLeft: 0,
                  life: 4.8,
                  maxLife: 4.8,
                  spin: oAng,
                  isAwakened: true,
                  visualColorHex: 0xd4af37,
                  hitIds: this.acquireHitSet(),
                });
              }
              this.recordTemporalEchoAttack(e, 'orb', this.playerX, this.playerZ);
            }
          }
        }
      }

      // Bulle de Dilatation: +30% speed boost to Guardians inside any active chrono_dilation dial
      for (let zi = 0; zi < this.zones.length; zi++) {
        const dz = this.zones[zi];
        if (dz.kind !== 'chrono_dilation' || dz.life <= 0) continue;
        const zdx = e.x - dz.x;
        const zdz = e.z - dz.z;
        if (zdx * zdx + zdz * zdz <= dz.radius * dz.radius) {
          speedMod *= 1.3;
          break;
        }
      }

      if (e.auraPhaseStrength && e.auraPhaseStrength > 0) {
        speedMod *= 1.28;
      }
      if (e.auraWarlordStrength && e.auraWarlordStrength > 0) {
        speedMod *= 1.20;
      }

      const escortLeader =
        e.isEscort && e.escortLeaderId !== undefined
          ? this.enemyById.get(e.escortLeaderId)
          : undefined;
      if (e.phaseDodgeTimer && e.phaseDodgeTimer > 0) {
        // Esquive de Phase: smooth ease-out 5m sideways dash, 100% invincible with afterimage streak
        e.phaseDodgeTimer = Math.max(0, e.phaseDodgeTimer - dt);
        const dodgeEase = 0.55 + 0.9 * Math.min(1, e.phaseDodgeTimer / 0.5);
        e.vx = (e.phaseDodgeVx ?? 0) * dodgeEase;
        e.vz = (e.phaseDodgeVz ?? 0) * dodgeEase;
        if (this.shards.length < 220 && this.rng() < 0.72) {
          this.spawnShards(e.x, 0.9, e.z, 'glitch_light', 2, 0.62);
        }
      } else if (e.temporalDashTimer && e.temporalDashTimer > 0) {
        // Stylish Dash (Temporal Dash & Glitch Lunge): ease-out high-speed burst with luminous wake trail
        e.temporalDashTimer = Math.max(0, e.temporalDashTimer - dt);
        const dashEase = 0.62 + 0.78 * Math.min(1, e.temporalDashTimer / 0.45);
        e.vx = (e.temporalDashVx ?? 0) * dashEase;
        e.vz = (e.temporalDashVz ?? 0) * dashEase;
        if (this.shards.length < 220 && this.rng() < 0.85) {
          this.spawnShards(
            e.x,
            0.95,
            e.z,
            e.modifier === 'glitch' ? 'glitch_light' : 'gold',
            2,
            0.72
          );
        }
        if (e.temporalDashTimer <= 0 && this.rings.length < 72) {
          this.rings.push({
            id: this.nextId++,
            x: e.x,
            z: e.z,
            radius: Math.max(0.4, e.radius * 0.55),
            maxRadius: e.isBoss ? 3.8 : 2.2,
            life: 0.22,
            maxLife: 0.22,
            tone: e.modifier === 'glitch' ? 'dark' : 'brass',
          });
        }
      } else if (
        !e.isBoss &&
        (e.kind === 'chrono_sniper' || e.temporalPowers?.includes('chrono_sniper'))
      ) {
        // Chrono-Sniper keeps tactical 10m to 15m engagement distance
        if (dist < 10.0) {
          e.vx = -(dx / sDist) * e.speed * 0.72 * speedMod;
          e.vz = -(dz / sDist) * e.speed * 0.72 * speedMod;
        } else if (dist <= 15.0) {
          const strafeSign = e.id % 2 === 0 ? 1 : -1;
          e.vx = (-dz / sDist) * e.speed * 0.68 * speedMod * strafeSign;
          e.vz = (dx / sDist) * e.speed * 0.68 * speedMod * strafeSign;
        } else {
          e.vx = (dx / sDist) * e.speed * speedMod;
          e.vz = (dz / sDist) * e.speed * speedMod;
        }
      } else if (e.kind === 'cube_fort' && e.fortProducing) {
        // Strictly immobilized and rotation-locked during mini-cube production!
        e.vx = 0;
        e.vz = 0;
        e.rotY = e.fortLockedYaw ?? e.rotY;
      } else if (e.fortStaging) {
        const producer =
          e.fortProducerId !== undefined ? this.enemyById.get(e.fortProducerId) : undefined;
        if (!producer || producer.hp <= 0) {
          // Producer died before pack completed — release immediately into fast charge!
          e.fortStaging = false;
          e.fortCharging = true;
          e.speed *= 1.58;
          e.vx = (dx / sDist) * e.speed * speedMod;
          e.vz = (dz / sDist) * e.speed * speedMod;
        } else {
          const stAng = e.fortStageAngle ?? 0;
          const stageR = producer.radius + 1.95;
          const stX = producer.x + Math.cos(stAng) * stageR;
          const stZ = producer.z + Math.sin(stAng) * stageR;
          const sdx = stX - e.x;
          const sdz = stZ - e.z;
          const sd = Math.hypot(sdx, sdz);
          if (sd > 0.16) {
            const stepS = Math.min(e.speed * speedMod, sd * 4.5);
            e.vx = (sdx / sd) * stepS;
            e.vz = (sdz / sd) * stepS;
          } else {
            e.vx = 0;
            e.vz = 0;
          }
        }
      } else if (escortLeader && escortLeader.hp > 0) {
        const orbitAng = (e.escortAngleOffset ?? 0) + this.elapsedSec * 1.15;
        const formR = e.escortRadius ?? escortLeader.radius + 2.0;
        const formX = escortLeader.x + Math.cos(orbitAng) * formR;
        const formZ = escortLeader.z + Math.sin(orbitAng) * formR;
        const fdx = formX - e.x;
        const fdz = formZ - e.z;
        const fDist = Math.hypot(fdx, fdz);
        const followSpd = Math.max(e.speed, escortLeader.speed * 1.35) * speedMod;
        if (fDist > 0.12) {
          const stepSpd = Math.min(followSpd * 1.35, fDist * 4.5);
          e.vx = (fdx / fDist) * stepSpd;
          e.vz = (fdz / fDist) * stepSpd;
        } else {
          e.vx = escortLeader.vx;
          e.vz = escortLeader.vz;
        }
      } else if (e.isChargingSquad && e.chargeVx !== undefined && e.chargeVz !== undefined) {
        e.vx = e.chargeVx * speedMod;
        e.vz = e.chargeVz * speedMod;
      } else if (
        e.kind === 'orb_caster' ||
        e.kind === 'torus_weaver' ||
        e.kind === 'torus_sentinel' ||
        e.kind === 'torus_healer' ||
        e.kind === 'cube_artillery' ||
        e.kind === 'cube_fort' ||
        e.kind === 'tetra_archer' ||
        e.kind === 'tetra_laser' ||
        e.kind === 'octa_prism' ||
        e.kind === 'octa_summoner' ||
        e.kind === 'octa_shielder' ||
        e.kind === 'pylon_warden' ||
        e.kind === 'pylon_amplifier'
      ) {
        const innerKeep =
          e.kind === 'cube_artillery' ||
          e.kind === 'pylon_warden' ||
          e.kind === 'cube_fort' ||
          e.kind === 'octa_summoner' ||
          e.kind === 'pylon_amplifier'
            ? 14
            : e.kind === 'tetra_archer' || e.kind === 'tetra_laser' || e.kind === 'octa_prism'
              ? 12
              : e.kind === 'octa_shielder'
                ? 7.5
                : e.kind === 'torus_weaver' || e.kind === 'torus_sentinel' || e.kind === 'torus_healer'
                  ? 11
                  : 13;
        const outerKeep =
          e.kind === 'cube_artillery' ||
          e.kind === 'pylon_warden' ||
          e.kind === 'cube_fort' ||
          e.kind === 'octa_summoner' ||
          e.kind === 'pylon_amplifier'
            ? 26
            : e.kind === 'octa_shielder'
              ? 15
              : e.kind === 'torus_weaver' || e.kind === 'torus_sentinel' || e.kind === 'torus_healer'
                ? 20
                : 25;
        if (dist < innerKeep) {
          e.vx = -(dx / sDist) * e.speed * 0.55 * speedMod;
          e.vz = -(dz / sDist) * e.speed * 0.55 * speedMod;
        } else if (dist <= outerKeep) {
          const strafeSign = e.id % 2 === 0 ? 1 : -1;
          const orbitSpeed =
            e.kind === 'torus_weaver' || e.kind === 'torus_sentinel' || e.kind === 'torus_healer'
              ? 0.92
              : 0.65;
          e.vx = (-dz / sDist) * e.speed * orbitSpeed * speedMod * strafeSign;
          e.vz = (dx / sDist) * e.speed * orbitSpeed * speedMod * strafeSign;
        } else {
          e.vx = (dx / sDist) * e.speed * speedMod;
          e.vz = (dz / sDist) * e.speed * speedMod;
        }
      } else if (e.isBoss || e.kind === 'spike_star') {
        e.dashCooldown -= dt;
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            const tx = e.telegraphX - e.x;
            const tz = e.telegraphZ - e.z;
            const tLen = Math.hypot(tx, tz) || 1;
            if (e.isBoss) {
              // Fast, dynamic, surprising ease-out lunge-dash with luminous trail & finish ring
              const dashSpeed = Math.min(26.0, Math.max(15.5, e.speed * 3.6)) * speedMod;
              e.temporalDashTimer = 0.42;
              e.temporalDashVx = (tx / tLen) * dashSpeed;
              e.temporalDashVz = (tz / tLen) * dashSpeed;
              if (this.shards.length < 220) {
                this.spawnShards(e.x, 1.0, e.z, 'gold', 5, 0.85);
              }
            } else {
              e.vx = (tx / tLen) * e.speed * 3.4 * speedMod;
              e.vz = (tz / tLen) * e.speed * 3.4 * speedMod;
            }
          }
        } else if (
          e.dashCooldown <= 0 &&
          dist < (e.isBoss ? 26 : 22) &&
          !(e.stunTimer && e.stunTimer > 0)
        ) {
          e.dashCooldown = e.isBoss ? 2.3 + this.rng() * 0.9 : 3.4;
          e.telegraphTimer = e.isBoss ? 0.42 : 0.5;
          if (e.isBoss) {
            // Subtle oblique flank lead so boss dashes feel alive and surprising
            const flankSign = this.rng() < 0.5 ? -1 : 1;
            const baseAng = Math.atan2(this.playerZ - e.z, this.playerX - e.x);
            const flankAng = baseAng + flankSign * (0.14 + this.rng() * 0.24);
            const aimDist = Math.min(dist + 4.0, 18.0);
            e.telegraphX = e.x + Math.cos(flankAng) * aimDist;
            e.telegraphZ = e.z + Math.sin(flankAng) * aimDist;
            if (this.rings.length < 72) {
              this.rings.push({
                id: this.nextId++,
                x: e.x,
                z: e.z,
                radius: Math.max(0.7, e.radius * 0.65),
                maxRadius: Math.max(4.0, e.radius * 2.5),
                life: 0.36,
                maxLife: 0.36,
                tone: 'vermilion',
              });
            }
          } else {
            e.telegraphX = this.playerX;
            e.telegraphZ = this.playerZ;
          }
        } else {
          e.vx += ((dx / sDist) * e.speed * speedMod - e.vx) * Math.min(1, dt * 4);
          e.vz += ((dz / sDist) * e.speed * speedMod - e.vz) * Math.min(1, dt * 4);
        }
      } else {
        e.vx = (dx / sDist) * e.speed * speedMod;
        e.vz = (dz / sDist) * e.speed * speedMod;
      }

      // Intentional Pac-Man 256 Overflow Anomaly movement quirks (12m+): cardinal corridor snaps, stutter-steps, or spiral drift
      if (e.chimeraSpec?.isOverflowAnomaly && e.telegraphTimer <= 0 && !e.isChargingSquad) {
        const pat = e.chimeraSpec.overflowPattern;
        if (pat === 'cardinal') {
          // Classic Pac-Man orthogonal corridor lock switching every ~0.85s
          const tick = Math.floor(this.elapsedSec * 1.2 + e.id * 0.37) & 1;
          if (tick === 0) {
            e.vx = Math.sign(dx || 1) * e.speed * speedMod * 1.12;
            e.vz *= 0.12;
          } else {
            e.vx *= 0.12;
            e.vz = Math.sign(dz || 1) * e.speed * speedMod * 1.12;
          }
        } else if (pat === 'stutter') {
          // 8-bit quantized frame-skip burst cadence
          const pulse = Math.sin(this.elapsedSec * 11.5 + e.id) > 0.25 ? 1.55 : 0.22;
          e.vx *= pulse;
          e.vz *= pulse;
        } else if (pat === 'spiral') {
          const swirl = Math.sin(this.elapsedSec * 2.6 + e.id) * 0.65;
          const ovx = e.vx;
          const ovz = e.vz;
          e.vx = ovx - ovz * swirl;
          e.vz = ovz + ovx * swirl;
        }
      }

      const enemyPrevX = e.x;
      const enemyPrevZ = e.z;
      if (e.telegraphTimer <= 0 && !(e.jumpHeight && e.jumpHeight > 0.05)) {
        const moveDt = dt;
        if (e.isChargingSquad) {
          e.x += e.vx * moveDt;
          e.z += e.vz * moveDt;
        } else {
          const prevEx = e.x;
          const prevEz = e.z;
          const candEx = e.x + e.vx * moveDt;
          const candEz = e.z + e.vz * moveDt;
          if (this.config.arenaId !== 'base') {
            const cRes = constrainToArena(
              this.config.arenaId,
              candEx,
              candEz,
              prevEx,
              prevEz,
              e.radius * 0.72,
              this.arenaSeed,
              this.arenaConstrainScratch
            );
            e.x = cRes.x;
            e.z = cRes.z;
          } else {
            e.x = candEx;
            e.z = candEz;
          }
        }
      }

      // Portrait mobile top safe zone: keep active Bosses out from behind their own top HP bar
      if (e.isBoss && !e.isDecoy && this.lastViewportAspect < 1.05) {
        const topProj = -((e.x - this.playerX) + (e.z - this.playerZ)) * 0.70710678;
        const safeMaxTop = this.frustumHalfH * 0.98;
        if (topProj > safeMaxTop && topProj < this.frustumHalfH * 2.15) {
          const pushDown = (topProj - safeMaxTop) * 0.70710678;
          const safeCx = e.x + pushDown;
          const safeCz = e.z + pushDown;
          if (this.config.arenaId !== 'base') {
            const cTop = constrainToArena(
              this.config.arenaId,
              safeCx,
              safeCz,
              e.x,
              e.z,
              e.radius * 0.72,
              this.arenaSeed,
              this.arenaConstrainScratch
            );
            e.x = cTop.x;
            e.z = cTop.z;
          } else {
            e.x = safeCx;
            e.z = safeCz;
          }
        }
      }

      // Fast spatial separation (constrained to walkable surface so enemies never get shoved into monoliths/void)
      if (!e.isChargingSquad) {
        const near = this.grid.queryRadius(e.x, e.z, e.radius * 2.2, this.queryBuf);
        let checked = 0;
        const preSepX = e.x;
        const preSepZ = e.z;
        for (let k = 0; k < near.length && checked < 3; k++) {
          const other = near[k];
          if (other.id >= e.id) continue;
          checked++;
          const sx = e.x - other.x;
          const sz = e.z - other.z;
          const minDist = e.radius + other.radius + 0.15;
          const dSq = sx * sx + sz * sz;
          if (dSq > 0.0001 && dSq < minDist * minDist) {
            const d = Math.sqrt(dSq);
            const push = (minDist - d) * 0.28;
            e.x += (sx / d) * push;
            e.z += (sz / d) * push;
          }
        }
        if (this.config.arenaId !== 'base' && (e.x !== preSepX || e.z !== preSepZ)) {
          const cSep = constrainToArena(
            this.config.arenaId,
            e.x,
            e.z,
            preSepX,
            preSepZ,
            e.radius * 0.72,
            this.arenaSeed,
            this.arenaConstrainScratch
          );
          e.x = cSep.x;
          e.z = cSep.z;
        }
      }

      // Physical 3D Barrier walls block straight passage and guide enemies to detour around the ends
      if (!(e.jumpHeight && e.jumpHeight > 1.2) && this.barrier3d.walls.length > 0) {
        this.barrier3d.constrainEnemy(e, enemyPrevX, enemyPrevZ, this.playerX, this.playerZ, dt);
      }

      if (
        this.aegisRelicTimer > 0 &&
        !(e.jumpHeight && e.jumpHeight > 1.2) &&
        dist < e.radius + 2.15 * this.playerScale
      ) {
        const pushDist = Math.hypot(e.x - this.playerX, e.z - this.playerZ) || 1;
        const ux = (e.x - this.playerX) / pushDist;
        const uz = (e.z - this.playerZ) / pushDist;
        const repelStep = this.isEnemyHeavy(e) ? 0.65 : 2.35;
        const rep = constrainToArena(
          this.config.arenaId,
          e.x + ux * repelStep,
          e.z + uz * repelStep,
          e.x,
          e.z,
          e.radius * 0.72,
          this.arenaSeed,
          this.arenaConstrainScratch
        );
        e.x = rep.x;
        e.z = rep.z;
        if (e.flashTimer <= 0.02) {
          this.damageEnemy(e, Math.max(12, Math.round(e.damage * 0.95)), false);
          this.spawnShards(e.x, 0.9, e.z, 'glitch_light', 3, 0.68);
        }
      } else if (
        !(e.jumpHeight && e.jumpHeight > 1.2) &&
        dist < e.radius + 0.72 * this.playerScale &&
        this.invulnTimer <= 0
      ) {
        if (e.kind === 'chrono_mini') {
          this.chronoMiniSlowTimer = Math.max(this.chronoMiniSlowTimer, 1.4);
        }
        const contactDmg =
          e.auraWarlordStrength && e.auraWarlordStrength > 0
            ? Math.round(e.damage * 1.15)
            : e.damage;
        this.takePlayerHit(contactDmg, e.x, e.z, e);
        if (e.hp > 0 && !this.isEnemyHeavy(e) && !e.isChargingSquad) {
          const pushBack = Math.hypot(e.x - this.playerX, e.z - this.playerZ) || 1;
          e.x += ((e.x - this.playerX) / pushBack) * 1.4;
          e.z += ((e.z - this.playerZ) / pushBack) * 1.4;
        }
      }

      // Enemy melee contact against autonomous Minkowski doubles (clones tank hits & retaliate!)
      if (this.minkowskiClones.length > 0 && e.hp > 0) {
        const cloneTouchR = e.radius + 0.88 * this.playerScale * this.getMinkowskiScaleMult();
        const cloneTouchRSq = cloneTouchR * cloneTouchR;
        for (let ci = 0; ci < this.minkowskiClones.length; ci++) {
          const cl = this.minkowskiClones[ci];
          if (cl.hp <= 0) continue;
          const cdx = e.x - cl.x;
          const cdz = e.z - cl.z;
          const cDistSq = cdx * cdx + cdz * cdz;
          if (cDistSq < cloneTouchRSq) {
            if (cl.contactHitCd <= 0) {
              cl.hp -= e.damage;
              cl.contactHitCd = 0.44;
              cl.pulseFlash = 1.0;
              this.damageEnemy(e, Math.max(6, e.damage * 0.6), false);
            }
            if (!this.isEnemyHeavy(e) && !e.isChargingSquad) {
              const cd = Math.sqrt(cDistSq) || 1;
              e.x += (cdx / cd) * 0.9;
              e.z += (cdz / cd) * 0.9;
            }
            break;
          }
        }
      }

      let keep = e.isBoss || dist < maxLeash;
      if (keep && e.isChargingSquad && e.chargeVx !== undefined && e.chargeVz !== undefined) {
        const passed = (e.x - this.playerX) * e.chargeVx + (e.z - this.playerZ) * e.chargeVz > 0;
        if (passed && dist > 36) {
          keep = false;
        }
      }
      if (keep) {
        this.enemies[writeIdx++] = e;
      } else {
        this.enemyById.delete(e.id);
        this.navSteerCache.delete(e.id);
      }
    }

    this.enemies.length = writeIdx;
  }

  private getMinkowskiScaleMult(): number {
    const minkVar = this.weaponUltimates.minkowski;
    if (minkVar === 'minkowski_implosion') return 1.3;
    if (minkVar === 'minkowski_converge') return 1.22;
    if (minkVar === 'minkowski_armed') return 1.12;
    if (minkVar === 'minkowski_army') return 0.92;
    return 1.0;
  }

  public getEffectiveForcefieldRadius(shielder: Enemy): number {
    const baseR = shielder.forcefieldRadius ?? 4.2;
    const regrow = shielder.forcefieldRegrowTimer ?? 0;
    if (regrow > 0) {
      const prog = Math.max(0, Math.min(1, 1 - regrow / 10.0));
      return baseR * (0.45 + 0.55 * prog);
    }
    return baseR;
  }

  private findCoveringForcefield(x: number, z: number): Enemy | null {
    for (let i = 0; i < this.activeForcefields.length; i++) {
      const s = this.activeForcefields[i];
      if (s.hp <= 0 || (s.forcefieldHp ?? 0) <= 0 || (s.forcefieldBrokenTimer ?? 0) > 0) continue;
      const r = this.getEffectiveForcefieldRadius(s);
      const dx = x - s.x;
      const dz = z - s.z;
      if (dx * dx + dz * dz <= r * r) {
        return s;
      }
    }
    return null;
  }

  private damageForcefield(shielder: Enemy, dmg: number): void {
    const cur = shielder.forcefieldHp ?? 0;
    if (cur <= 0 || (shielder.forcefieldBrokenTimer ?? 0) > 0) return;
    shielder.forcefieldHp = Math.max(0, cur - dmg);
    shielder.forcefieldFlashTimer = 0.14;
    if (shielder.forcefieldHp <= 0) {
      shielder.forcefieldHp = 0;
      shielder.forcefieldBrokenTimer = 3.0;
      shielder.forcefieldRegrowTimer = 0;
      gameAudio.playArmorCrack();
      this.spawnShards(shielder.x, 1.5, shielder.z, 'glitch_light', 14, 1.25);
      if (this.rings.length < 72) {
        this.rings.push({
          id: this.nextId++,
          x: shielder.x,
          z: shielder.z,
          radius: 0.8,
          maxRadius: shielder.forcefieldRadius ?? 4.2,
          life: 0.36,
          maxLife: 0.36,
          tone: 'player',
        });
      }
      const idx = this.activeForcefields.indexOf(shielder);
      if (idx >= 0) this.activeForcefields.splice(idx, 1);
    }
  }

  private recordTemporalEchoAttack(
    e: Enemy,
    attack: 'beam' | 'orb' | 'dilation',
    tx: number,
    tz: number
  ): void {
    if (!e.echoHistory) e.echoHistory = [];
    e.echoHistory.push({
      t: this.elapsedSec,
      x: e.x,
      z: e.z,
      rotY: e.rotY,
      attack,
      tx,
      tz,
    });
  }

  private triggerTemporalRewind(enemy: Enemy): void {
    enemy.rewindCharges = Math.max(0, (enemy.rewindCharges ?? 1) - 1);
    enemy.rewindCooldown = 0.85;
    enemy.temporalGlitchTimer = 0.55;
    gameAudio.playChronoRewind();
    const oldX = enemy.x;
    const oldZ = enemy.z;
    const backAng = Math.atan2(enemy.z - this.playerZ, enemy.x - this.playerX);
    const targetX = enemy.x + Math.cos(backAng) * 10.0;
    const targetZ = enemy.z + Math.sin(backAng) * 10.0;
    const safePos = constrainToArena(
      this.config.arenaId,
      targetX,
      targetZ,
      enemy.x,
      enemy.z,
      enemy.radius,
      this.arenaSeed,
      this.arenaConstrainScratch
    );
    enemy.x = safePos.x;
    enemy.z = safePos.z;
    const healAmt = Math.round(enemy.maxHp * 0.25);
    enemy.hp = Math.min(enemy.maxHp, enemy.hp + healAmt);
    enemy.flashTimer = 0.24;
    if (this.beams.length < 180) {
      this.beams.push({
        id: this.nextId++,
        x1: oldX,
        z1: oldZ,
        x2: enemy.x,
        z2: enemy.z,
        y1: 1.1,
        y2: 1.1,
        width: 0.32,
        life: 0.34,
        maxLife: 0.34,
        kind: 'chrono_stasis_beam',
      });
    }
    if (this.rings.length < 72) {
      this.rings.push(
        {
          id: this.nextId++,
          x: oldX,
          z: oldZ,
          radius: 0.45,
          maxRadius: 3.4,
          life: 0.32,
          maxLife: 0.32,
          tone: 'player',
        },
        {
          id: this.nextId++,
          x: enemy.x,
          z: enemy.z,
          radius: 0.45,
          maxRadius: 3.8,
          life: 0.36,
          maxLife: 0.36,
          tone: 'brass',
        }
      );
    }
    if (this.shards.length < 220) {
      this.spawnShards(oldX, 1.0, oldZ, 'glitch_light', 6, 0.9);
      this.spawnShards(enemy.x, 1.0, enemy.z, 'gold', 6, 0.95);
    }
  }

  private tryTriggerPhaseDodge(enemy: Enemy, threatX: number, threatZ: number): boolean {
    if ((enemy.phaseDodgeTimer ?? 0) > 0) return true;
    if (
      !enemy.temporalPowers ||
      !enemy.temporalPowers.includes('phase_dodge') ||
      (enemy.phaseDodgeCharges ?? 0) <= 0 ||
      (enemy.phaseDodgeCooldown ?? 0) > 0
    ) {
      return false;
    }
    if (this.rng() < 0.33) {
      enemy.phaseDodgeCharges = (enemy.phaseDodgeCharges ?? 1) - 1;
      enemy.phaseDodgeTimer = 0.5;
      enemy.phaseDodgeCooldown = 1.05;
      enemy.temporalGlitchTimer = 0.5;
      gameAudio.playChronoPhaseDodge();
      const toThreat = Math.atan2(threatZ - enemy.z, threatX - enemy.x);
      const sideAng = toThreat + (this.rng() < 0.5 ? Math.PI * 0.5 : -Math.PI * 0.5);
      // 5.0m sideways dash in 0.5s = 10.0 m/s
      enemy.phaseDodgeVx = Math.cos(sideAng) * 10.0;
      enemy.phaseDodgeVz = Math.sin(sideAng) * 10.0;
      if (this.rings.length < 72) {
        this.rings.push({
          id: this.nextId++,
          x: enemy.x,
          z: enemy.z,
          radius: 0.45,
          maxRadius: 3.0,
          life: 0.28,
          maxLife: 0.28,
          tone: 'player',
        });
      }
      if (this.shards.length < 220) {
        this.spawnShards(enemy.x, 0.95, enemy.z, 'glitch_light', 5, 0.85);
      }
      return true;
    }
    return false;
  }

  private damageEnemy(enemy: Enemy, amount: number, heavy: boolean, isBonusBurst = false): void {
    // Esquive de Phase: 100% invincible during the 0.5s sideways dash, or 33% chance to dodge on incoming hit
    if ((enemy.phaseDodgeTimer ?? 0) > 0) {
      enemy.flashTimer = 0.05;
      return;
    }
    if (!isBonusBurst && this.tryTriggerPhaseDodge(enemy, this.playerX, this.playerZ)) {
      return;
    }
    if (enemy.invulnTimer && enemy.invulnTimer > 0) {
      enemy.flashTimer = 0.06;
      if (this.rng() < 0.25 && this.shards.length < 220) {
        this.spawnShards(enemy.x, enemy.radius * 0.95 + 0.5, enemy.z, 'gold', 1, 0.72);
      }
      return;
    }
    let mult = 1.0;
    if (enemy.fractureDebuffTimer && enemy.fractureDebuffTimer > 0) mult *= 1.25;

    let isCrit = false;
    const totalCritChance = Math.min(0.95, this.cachedFrameCritChance + this.activeMasteryCritChance);
    if (!isBonusBurst && totalCritChance > 0) {
      if (this.rng() < totalCritChance) {
        isCrit = true;
        mult *= 2.2 + this.activeMasteryCritDamage;
      }
    }

    const aegisMitigation =
      enemy.modifier === 'aegis' && !enemy.shieldBroken && enemy.hp > enemy.maxHp * 0.25
        ? 1 - (0.06 + (enemy.armorTier ?? 1) * 0.06) // T1: 12%, T2: 18%, T3: 24%, T4: 30%
        : 1.0;
    const damageBeforeBalance = amount * mult * aegisMitigation;
    const dmg = Math.max(1, Math.round(damageBeforeBalance * getPlayerDamageMultiplier(this.elapsedSec)));

    // Octahedron Forcefield absorbs 100% of ALL damage intended for any enemy inside it (including itself & piercing/area weapons)!
    if (this.activeForcefields.length > 0) {
      const shielder = this.findCoveringForcefield(enemy.x, enemy.z);
      if (shielder) {
        this.damageForcefield(shielder, dmg);
        if (this.activeDamageWeapon) {
          this.missionDamageByWeapon[this.activeDamageWeapon] =
            (this.missionDamageByWeapon[this.activeDamageWeapon] ?? 0) + dmg;
        }
        return;
      }
    }

    enemy.hp -= dmg;
    if (this.activeDamageWeapon) {
      this.missionDamageByWeapon[this.activeDamageWeapon] =
        (this.missionDamageByWeapon[this.activeDamageWeapon] ?? 0) + dmg;
    }
    enemy.flashTimer = isCrit ? 0.075 : 0.045;

    // Rembobinage (Rewind): triggers immediately when HP drops below 50% -> teleports 10m back + restores +25% max HP
    if (
      enemy.hp > 0 &&
      enemy.hp < enemy.maxHp * 0.5 &&
      enemy.temporalPowers?.includes('rewind') &&
      (enemy.rewindCharges ?? 0) > 0 &&
      (enemy.rewindCooldown ?? 0) <= 0
    ) {
      this.triggerTemporalRewind(enemy);
    }

    if (enemy.isBoss && this.config.coop && !this.config.coop.isHost) {
      this.pendingBossDmgTargetSyncId = enemy.syncId || enemy.id;
      this.pendingBossDmgDelta += dmg;
      this.pendingBossDmgSeq = (this.pendingBossDmgSeq + 1) % 100;
    }

    // Chronos Time Stasis accumulates damage for a shatter detonation when stasis ends!
    if (this.chronosTimer > 0 && !isBonusBurst) {
      enemy.chronosMarkedDmg = (enemy.chronosMarkedDmg ?? 0) + damageBeforeBalance;
    }

    if (isCrit) {
      gameAudio.playCrit();
      // Red lightning bolt striking the enemy + high-energy crimson particle flow (NO floating crit text!)
      if (this.critBolts.length < 28) {
        this.critBolts.push({
          id: this.nextId++,
          x: enemy.x,
          y: enemy.radius * 0.95 + 0.45,
          z: enemy.z,
          sourceX: this.playerX,
          sourceZ: this.playerZ,
          life: 0.21,
          maxLife: 0.21,
          seed: this.rng() * 1000,
        });
      }
      this.spawnShards(enemy.x, enemy.radius * 0.9 + 0.45, enemy.z, 'crimson', 7, 0.88);

      const critSplash = this.grid.queryRadius(enemy.x, enemy.z, 2.6, this.splashBuf);
      for (let k = 0; k < critSplash.length; k++) {
        if (critSplash[k].id !== enemy.id) {
          this.damageEnemy(critSplash[k], damageBeforeBalance * 0.35, false, true);
        }
      }
      if (this.rings.length < 48) {
        this.rings.push({
          id: this.nextId++,
          x: enemy.x,
          z: enemy.z,
          radius: 0.35,
          maxRadius: 2.6,
          life: 0.22,
          maxLife: 0.22,
          tone: 'vermilion',
        });
      }
    }

    if (enemy.modifier === 'aegis' && !enemy.shieldBroken && enemy.hp <= enemy.maxHp * 0.25) {
      enemy.shieldBroken = true;
      this.spawnShards(enemy.x, enemy.radius * 0.8, enemy.z, 'brass', 7, 0.95);
    }

    if (enemy.modifier === 'phase' && enemy.hp > 0 && (!enemy.phaseCooldown || enemy.phaseCooldown <= 0)) {
      enemy.phaseCooldown = 1.9;
      const sideAng = Math.atan2(enemy.z - this.playerZ, enemy.x - this.playerX) + (this.rng() < 0.5 ? 1.45 : -1.45);
      enemy.x += Math.cos(sideAng) * 2.9;
      enemy.z += Math.sin(sideAng) * 2.9;
    } else if (
      enemy.auraPhaseStrength &&
      enemy.auraPhaseStrength > 0 &&
      enemy.hp > 0 &&
      (!enemy.phaseCooldown || enemy.phaseCooldown <= 0)
    ) {
      // Attenuated Esquive aura micro-dodge for nearby allies
      enemy.phaseCooldown = 3.8;
      const sideAng = Math.atan2(enemy.z - this.playerZ, enemy.x - this.playerX) + (this.rng() < 0.5 ? 1.35 : -1.35);
      enemy.x += Math.cos(sideAng) * 1.45;
      enemy.z += Math.sin(sideAng) * 1.45;
    }

    if (heavy) gameAudio.playHit(true);
  }

  private handleEnemyKilled(e: Enemy): void {
    this.kills++;
    this.recentKillAcc += 1;
    // Chrono-Sniper death: all stasis stacks applied by this Guardian dissipate over 1.0s
    const stasisFromDead = this.stasisStacksBySource.get(e.id);
    if (stasisFromDead && stasisFromDead > 0) {
      this.stasisStacksBySource.delete(e.id);
      this.dissipatingStasis.push({ stacks: stasisFromDead, remaining: 1.0, duration: 1.0 });
    }
    if (!e.isDecoy) {
      this.missionKillsByKind[e.kind] = (this.missionKillsByKind[e.kind] ?? 0) + 1;
      const curSec = Math.max(0, Math.floor(this.elapsedSec));
      if (this.missionLastBucketSec < 0) {
        this.missionLastBucketSec = curSec;
      } else if (curSec > this.missionLastBucketSec) {
        const advance = Math.min(60, curSec - this.missionLastBucketSec);
        for (let step = 1; step <= advance; step++) {
          const idx = (this.missionLastBucketSec + step) % 60;
          this.missionRollingSum -= this.missionKillBuckets[idx];
          this.missionKillBuckets[idx] = 0;
        }
        if (this.missionRollingSum < 0) this.missionRollingSum = 0;
        this.missionLastBucketSec = curSec;
      }
      const bIdx = curSec % 60;
      this.missionKillBuckets[bIdx]++;
      this.missionRollingSum++;
      if (this.missionRollingSum > this.missionPeakKills60s) {
        this.missionPeakKills60s = this.missionRollingSum;
      }
    }
    if (this.coopSession && !e.isDecoy) {
      this.coopKillSeq = (this.coopKillSeq + 1) % 1000;
      this.coopKillX = e.x;
      this.coopKillZ = e.z;
      this.coopKillTier = e.isBoss || e.isElite || e.modifier === 'big' ? 3 : e.xpValue >= 10 ? 2 : 1;
      this.lastKilledEnemySyncId2 = this.lastKilledEnemySyncId1;
      this.lastKilledEnemySyncId1 = e.syncId || e.id;
      if (this.config.coop?.isHost && e.isBoss) {
        this.recentDeadBossStates.push({
          state: {
            syncId: e.syncId || e.id,
            kind: e.kind,
            x: e.x,
            z: e.z,
            hpPermille: 0,
            phase: (e.bossPhaseIdx ?? 0) + 1,
            attackKind: 0,
            attackSeq: e.bossAttackSeq ?? 0,
            invuln: false,
            dirRad: e.bossDirRad ?? 0,
            modifier: e.modifier,
          },
          sendsLeft: 3,
        });
        if (this.recentDeadBossStates.length > 4) this.recentDeadBossStates.shift();
        this.coopHostSyncAcc = 99;
      }
    }

    // Siphon (passive_vampirism): nerfed on-kill heal (+5 HP every N kills), strictly capped at 100 HP/s
    const vampRank = this.passiveRanks.passive_vampirism ?? 0;
    if (vampRank > 0 && this.hp > 0 && this.coopStatus !== 'ghost') {
      this.vampKillCounter++;
      const threshold = Math.max(10, 26 - vampRank * 3);
      if (this.vampKillCounter >= threshold) {
        this.vampKillCounter = 0;
        const healAmount = Math.min(5, Math.max(0, this.siphonHealBudget), Math.max(0, this.maxHp - this.hp));
        if (healAmount > 0.01) {
          this.siphonHealBudget = Math.max(0, this.siphonHealBudget - healAmount);
          this.hp = Math.min(this.maxHp, this.hp + healAmount);
          this.rings.push({
            id: this.nextId++,
            x: this.playerX,
            z: this.playerZ,
            radius: 0.4,
            maxRadius: 3.1,
            life: 0.24,
            maxLife: 0.24,
            tone: 'player',
          });
        }
      }
    }

    // Feed nearby Black Hole Singularity rifts so kills help them grow!
    for (let zi = 0; zi < this.zones.length; zi++) {
      const z = this.zones[zi];
      if (z.kind === 'vortex_rift') {
        const dx = e.x - z.x;
        const dz = e.z - z.z;
        const r = z.radius * 1.35;
        if (dx * dx + dz * dz <= r * r) {
          z.absorbedCount = (z.absorbedCount ?? 0) + 1;
        }
      }
    }

    if (this.weaponUltimates.lance === 'lance_hypersonic' && this.rng() < 0.35) {
      this.rings.push({
        id: this.nextId++,
        x: e.x,
        z: e.z,
        radius: 0.4,
        maxRadius: 3.5,
        life: 0.24,
        maxLife: 0.24,
        tone: 'player',
      });
    }

    // Fractal Diapason contagious resonance rupture & long-range propagation on kill!
    if (e.resonanceTimer && e.resonanceTimer > 0) {
      const stacks = Math.min(8, e.resonanceStacks ?? 0);
      const isCrescendo = e.resonanceVariant === 'diapason_crescendo';
      const isSilence = e.resonanceVariant === 'diapason_silence';
      const isRequiem = e.resonanceVariant === 'diapason_requiem' || isSilence;
      const isOvertoneVar = this.weaponVariants.diapason === 'diapason_var_overtone';
      const isAwakenedDiap = (this.weaponRanks.diapason ?? 0) >= WEAPON_DEFS.diapason.maxRank;
      const stackMult = isCrescendo ? 1 + stacks * 0.32 : 1.0;
      const rupR =
        (4.85 + stacks * 0.5) *
        0.85 *
        (isRequiem ? 1.38 : 1.0) *
        (isOvertoneVar ? 1.22 : 1.0) *
        Math.min(1.72, this.cachedFrameAreaMult);
      const rupDmg = (e.resonanceDamage ?? 4) * (isRequiem ? 1.52 : 1.18) * stackMult;
      const near = this.grid.queryRadius(e.x, e.z, Math.max(rupR, 15.5), this.resonanceScratchBuf);

      let activeResCount = 0;
      for (let i = 0; i < this.enemies.length; i++) {
        if (this.enemies[i].resonanceTimer && this.enemies[i].resonanceTimer! > 0) activeResCount++;
      }

      const maxJumps = 4 + (isOvertoneVar ? 2 : 0) + (isAwakenedDiap ? 1 : 0);
      let jumped = 0;
      const rupRSq = rupR * rupR;
      for (let k = 0; k < near.length; k++) {
        const other = near[k];
        if (other.id === e.id || other.hp <= 0) continue;
        const dSq = (other.x - e.x) * (other.x - e.x) + (other.z - e.z) * (other.z - e.z);
        if (dSq <= rupRSq) {
          const prevWep = this.activeDamageWeapon;
          this.activeDamageWeapon = 'diapason';
          this.damageEnemy(other, rupDmg, isRequiem, true);
          this.activeDamageWeapon = prevWep;
          if (isSilence || isRequiem) {
            other.stunTimer = Math.max(other.stunTimer ?? 0, 1.05);
            other.fractureDebuffTimer = Math.max(other.fractureDebuffTimer ?? 0, 3.2);
            if (other.resonanceTimer && other.resonanceTimer > 0) {
              other.resonanceTimer = other.resonanceMaxTimer ?? 4.8;
            }
          }
        }
        if (
          jumped < maxJumps &&
          activeResCount < 20 &&
          (!other.resonanceTimer || other.resonanceTimer <= 0)
        ) {
          other.resonanceTimer = 4.4;
          other.resonanceMaxTimer = 4.4;
          other.resonanceTickTimer = 0.25;
          other.resonanceDamage = e.resonanceDamage ?? 4;
          other.resonanceStacks = Math.min(8, stacks + 1);
          other.resonanceVariant = e.resonanceVariant;
          if (e.resonanceGroupId !== undefined) other.resonanceGroupId = e.resonanceGroupId;
          jumped++;
          activeResCount++;
          if (this.beams.length < 44) {
            this.beams.push({
              id: this.nextId++,
              x1: e.x,
              z1: e.z,
              y1: 1.0,
              x2: other.x,
              z2: other.z,
              y2: 1.0,
              width: 0.22,
              life: 0.22,
              maxLife: 0.22,
              kind: 'resonance_link',
              isUlt: isCrescendo || isSilence || isRequiem,
            });
          }
        }
      }

      this.rings.push({
        id: this.nextId++,
        x: e.x,
        z: e.z,
        radius: 0.45,
        maxRadius: rupR,
        life: isRequiem ? 0.32 : 0.25,
        maxLife: isRequiem ? 0.32 : 0.25,
        tone: isCrescendo || isRequiem ? 'brass' : 'player',
        showSphere: isCrescendo || isRequiem,
        fadeOutDuration: isCrescendo || isRequiem ? 0.42 : 0.28,
        fadeOutTimer: isCrescendo || isRequiem ? 0.42 : 0.28,
        expandSpeed: rupR * 0.22,
      });
      gameAudio.playDiapasonChime(stacks + 1);
    }

    if (e.kind === 'cube_fort') {
      // If the Fort is destroyed mid-production, immediately release its waiting mini-cube pack into a charge!
      for (let mi = 0; mi < this.enemies.length; mi++) {
        const m = this.enemies[mi];
        if (m.fortProducerId === e.id && m.fortStaging) {
          m.fortStaging = false;
          m.fortCharging = true;
          m.speed *= 1.58;
        }
      }
    }

    if (e.modifier === 'volatile') {
      // 0.45s telegraphed thermal fuse before chain-blast detonation (clearly readable & dodgeable!)
      this.zones.push({
        id: this.nextId++,
        kind: 'boss_slam_telegraph',
        x: e.x,
        z: e.z,
        tx: e.x,
        tz: e.z,
        radius: 4.8,
        damagePerTick: Math.max(6, Math.round(e.damage * 0.85)),
        volatileEnemySplashDamage: Math.max(4, Math.round(e.maxHp * 0.48)),
        life: 0.45,
        maxLife: 0.45,
        tickTimer: 99,
        isAwakened: false,
        sourceEnemyId: e.id,
      });
    }

    if (e.isDecoy) {
      this.spawnShards(e.x, 0.8, e.z, 'dust', 6, 0.9);
      return;
    }

    if (e.isBoss) {
      if (!e.isSplitChild) {
        this.bossesDefeated++;
        const bKind = e.kind as BossKind;
        this.missionBossKillsByKind[bKind] = (this.missionBossKillsByKind[bKind] ?? 0) + 1;
        if (this.elapsedSec < this.missionFastestBossKillSec) {
          this.missionFastestBossKillSec = this.elapsedSec;
        }
        const isFinal = this.bossesDefeated >= 3;
        this.prismShardsDropped += computeBossShardDrop(this.config.missionTier ?? 0, isFinal);
      }
      this.showAlert(
        this.loc(
          `${this.getBossDisplayName(e.kind as BossKind)} neutralisé`,
          `${this.getBossDisplayName(e.kind as BossKind)} neutralized`
        ),
        2.4
      );
      this.spawnExplosion3D(e.x, e.z, 12.5, 'super', 'brass');
      this.screenShake = Math.max(this.screenShake, 5.2);
      this.distortionPulse = Math.max(this.distortionPulse, 0.72);
      this.triggerHitStop(0.042);
      gameAudio.playBossExecute();
    } else if (e.isElite || e.modifier) {
      if (e.modifier === 'miniboss') {
        this.screenShake = Math.max(this.screenShake, 2.8);
        this.triggerHitStop(0.026);
        gameAudio.playMiniBossBreak();
      }
      this.rings.push({
        id: this.nextId++,
        x: e.x,
        z: e.z,
        radius: 0.6,
        maxRadius: e.modifier === 'big' ? 5.5 : 3.6,
        life: 0.3,
        maxLife: 0.3,
        tone: e.modifier === 'glitch' ? 'player' : 'brass',
      });
    }

    if (
      e.chimeraSpec &&
      e.chimeraSpec.abilities.includes('death_split') &&
      this.enemies.length < MAX_ACTIVE_ENEMIES - 2
    ) {
      const profile = this.profilePlayerBuild();
      for (let s = 0; s < 2; s++) {
        const off = s === 0 ? -1.0 : 1.0;
        const safe = constrainToArena(
          this.config.arenaId,
          e.x + off,
          e.z - off,
          e.x,
          e.z,
          0.8,
          this.arenaSeed,
          this.arenaConstrainScratch
        );
        this.spawnProceduralChimera(safe.x, safe.z, profile, true);
      }
    }

    if (e.kind === 'cube_heavy' && !e.chimeraSpec && this.enemies.length < MAX_ACTIVE_ENEMIES - 2) {
      for (let s = 0; s < 2; s++) {
        const off = s === 0 ? -0.9 : 0.9;
        let sx = e.x + off;
        let sz = e.z - off;
        if (this.config.arenaId === 'colossal_island') {
          const safe = constrainToArena(
            'colossal_island',
            sx,
            sz,
            e.x,
            e.z,
            0.72,
            this.arenaSeed,
            this.arenaConstrainScratch
          );
          sx = safe.x;
          sz = safe.z;
        }
        this.spawnEnemyAt('cube_scout', sx, sz, false, false);
      }
    }

    this.spawnShards(
      e.x,
      e.radius * 0.78,
      e.z,
      e.isBoss ? 'vermilion' : e.isElite ? 'brass' : 'clay',
      e.isBoss ? 22 : e.isElite || e.modifier === 'big' ? 12 : 6,
      e.isBoss ? 1.55 : e.modifier === 'big' ? 1.45 : e.isElite ? 1.15 : Math.max(0.75, e.radius * 0.95)
    );

    if (e.isBoss) {
      const megaDrops = 10;
      const oldPerMegaXp = Math.max(14, Math.ceil(e.xpValue / 3));
      const perMegaXp = (oldPerMegaXp / 2.65) / 1.8; // Dark liquid yields 1.8x less
      for (let i = 0; i < megaDrops; i++) {
        const ang = (i / megaDrops) * Math.PI * 2 + this.rng() * 0.45;
        const splashSpd = 3.2 + this.rng() * 2.1;
        this.crystals.push({
          id: this.nextId++,
          x: e.x + Math.cos(ang) * 1.05,
          z: e.z + Math.sin(ang) * 1.05,
          vx: Math.cos(ang) * splashSpd,
          vz: Math.sin(ang) * splashSpd,
          suckProgress: 0,
          value: perMegaXp,
          tier: 3,
          magnetized: true,
          visualScale: 2.4 + this.rng() * 0.45,
          isBossMegaDrop: true,
          phase: this.rng() * Math.PI * 2,
        });
      }
      // Pull nearby loose crystals within 14m as a kill surge bonus
      const vacSq = 14 * 14;
      for (let ci = 0; ci < this.crystals.length; ci++) {
        const cr = this.crystals[ci];
        if (cr.relicType) continue;
        const cdx = cr.x - e.x;
        const cdz = cr.z - e.z;
        if (cdx * cdx + cdz * cdz <= vacSq) {
          cr.magnetized = true;
        }
      }
    } else {
      const tier: 1 | 2 | 3 = e.isElite || e.modifier === 'big' ? 3 : e.xpValue >= 10 ? 2 : 1;
      const baseDropCount = e.modifier === 'big' ? 6 : e.isElite ? 5 : e.xpValue >= 10 ? 3 : 2;
      const oldPerDropXp = Math.max(1, Math.ceil(e.xpValue / baseDropCount));
      const dropCount = baseDropCount * 2; // 2x drops
      const perDropXp = ((oldPerDropXp / 4) * 0.9) / 1.8; // Dark liquid yields 1.8x less
      for (let i = 0; i < dropCount; i++) {
        const ang = (i / dropCount) * Math.PI * 2 + (this.rng() - 0.5) * 0.85;
        const splashSpd = 2.6 + this.rng() * 3.4;
        const offsetR = 0.25 + this.rng() * 0.55;
        const vScale =
          tier === 3
            ? 1.05 + this.rng() * 0.42
            : tier === 2
              ? 0.84 + this.rng() * 0.42
              : 0.64 + this.rng() * 0.38;
        this.crystals.push({
          id: this.nextId++,
          x: e.x + Math.cos(ang) * offsetR,
          z: e.z + Math.sin(ang) * offsetR,
          vx: Math.cos(ang) * splashSpd,
          vz: Math.sin(ang) * splashSpd,
          suckProgress: 0,
          value: perDropXp,
          tier,
          magnetized: false,
          visualScale: vScale,
          phase: this.rng() * Math.PI * 2,
        });
      }
    }

    // Mini-Tesseract Pickups: 18s ground lifetime, reduced Yellow (frenzy) frequency, + Singularity & Aegis Tesseracts
    const RELIC_GROUND_LIFETIME_SEC = 18.0;
    let activeFloorRelics = 0;
    for (let ci = 0; ci < this.crystals.length; ci++) {
      if (this.crystals[ci].relicType) activeFloorRelics++;
    }
    if (e.isBoss && !e.isSplitChild) {
      if (activeFloorRelics < 8) {
        const rRoll = this.rng();
        const rarePick: RelicBonusType =
          rRoll < 0.16
            ? 'chronos'
            : rRoll < 0.32
              ? 'mirror_clone'
              : rRoll < 0.48
                ? 'singularity'
                : rRoll < 0.64
                  ? 'aegis_shield'
                  : rRoll < 0.80
                    ? 'colossus'
                    : rRoll < 0.91
                      ? 'nova'
                      : 'magnet';
        const bossDrop: RelicBonusType = this.hp < this.maxHp * 0.65 ? 'heal' : rarePick;
        const ang = 0.4 + this.rng() * 0.9;
        this.crystals.push({
          id: this.nextId++,
          x: e.x + Math.cos(ang) * 0.9,
          z: e.z + Math.sin(ang) * 0.9,
          vx: Math.cos(ang) * 4.2,
          vz: Math.sin(ang) * 4.2,
          suckProgress: 0,
          value: 0,
          tier: 3,
          magnetized: false,
          phase: this.rng() * Math.PI * 2,
          relicType: bossDrop,
          relicLife: RELIC_GROUND_LIFETIME_SEC,
          relicMaxLife: RELIC_GROUND_LIFETIME_SEC,
        });
      }
    } else if (activeFloorRelics < 4 && ((e.isElite && this.rng() < 0.018) || this.rng() < 0.003)) {
      const ang = this.rng() * Math.PI * 2;
      const roll = this.rng();
      const lowHpBias = this.hp < this.maxHp * 0.55;
      // Rebalanced weights across all 9 Bonus Tesseracts (including Singularity, Aegis, and Colossus)
      const relicType: RelicBonusType = lowHpBias
        ? roll < 0.30
          ? 'heal'
          : roll < 0.44
            ? 'aegis_shield'
            : roll < 0.54
              ? 'colossus'
              : roll < 0.64
                ? 'singularity'
                : roll < 0.74
                  ? 'nova'
                  : roll < 0.82
                    ? 'magnet'
                    : roll < 0.88
                      ? 'chronos'
                      : roll < 0.94
                        ? 'mirror_clone'
                        : 'frenzy'
        : roll < 0.19
          ? 'heal'
          : roll < 0.32
            ? 'colossus'
            : roll < 0.44
              ? 'singularity'
              : roll < 0.56
                ? 'aegis_shield'
                : roll < 0.68
                  ? 'nova'
                  : roll < 0.78
                    ? 'magnet'
                    : roll < 0.86
                      ? 'chronos'
                      : roll < 0.93
                        ? 'mirror_clone'
                        : 'frenzy';

      this.crystals.push({
        id: this.nextId++,
        x: e.x + 0.35,
        z: e.z,
        vx: Math.cos(ang) * 3.8,
        vz: Math.sin(ang) * 3.8,
        suckProgress: 0,
        value: 0,
        tier: 3,
        magnetized: false,
        phase: this.rng() * Math.PI * 2,
        relicType,
        relicLife: RELIC_GROUND_LIFETIME_SEC,
        relicMaxLife: RELIC_GROUND_LIFETIME_SEC,
      });
    }

    if (e.isBoss || e.isElite) {
      gameAudio.playEliteKill();
    } else {
      gameAudio.playHit(false);
    }
  }

  private pushParticleShard(shard: FractureShard, cap: number, allowEvictOldest: boolean): boolean {
    if (this.shards.length < cap) {
      this.shards.push(shard);
      return true;
    }
    if (!allowEvictOldest || this.shards.length === 0) return false;
    // Recycle the shard closest to expiring so fresh combat particles always appear without exceeding the perf quota
    let evictIdx = 0;
    let minLife = this.shards[0].life;
    const len = this.shards.length;
    for (let j = 1; j < len; j++) {
      const l = this.shards[j].life;
      if (l < minLife) {
        minLife = l;
        evictIdx = j;
      }
    }
    this.shards[evictIdx] = shard;
    return true;
  }

  private spawnGlitchBurst(x: number, z: number, scaleMult = 1.0): void {
    const budget = Math.max(0.22, this.shardBudgetScale);
    const cap = Math.max(48, Math.round(MAX_PARTICLE_SHARDS * budget));
    const count = Math.max(3, Math.round(14 * Math.min(1.8, scaleMult) * budget));
    for (let i = 0; i < count; i++) {
      const isWhite = (i & 1) === 0;
      const isSlice = i % 3 !== 0;
      const ang = this.rng() * Math.PI * 2;
      const spd = (2.5 + this.rng() * 7.5) * Math.min(1.5, scaleMult);
      const base = (0.28 + this.rng() * 0.34) * scaleMult;
      const life = 0.24 + this.rng() * 0.24;
      this.pushParticleShard(
        {
          id: this.nextId++,
          shape: isSlice ? 'slab' : 'cube',
          x: x + (this.rng() - 0.5) * 1.4 * scaleMult,
          y: 0.35 + this.rng() * 1.85 * scaleMult,
          z: z + (this.rng() - 0.5) * 1.4 * scaleMult,
          vx: Math.cos(ang) * spd,
          vy: (this.rng() - 0.35) * 2.2,
          vz: Math.sin(ang) * spd,
          rx: 0,
          ry: this.rng() < 0.5 ? 0 : Math.PI * 0.5,
          rz: 0,
          spinX: 0,
          spinY: (this.rng() - 0.5) * 4,
          spinZ: 0,
          sx: isSlice ? base * (1.8 + this.rng() * 1.4) : base,
          sy: isSlice ? base * 0.28 : base,
          sz: isSlice ? base * (0.65 + this.rng() * 0.5) : base,
          life,
          maxLife: life,
          tone: isWhite ? 'glitch_light' : 'glitch_dark',
        },
        cap,
        true
      );
    }
  }

  private spawnPrismImpactMiniExplosion(x: number, z: number, zoneRadius: number): void {
    const miniR = Math.max(1.35, zoneRadius * 0.92);
    const activeRings = this.rings.length;
    const crowded = activeRings >= 18;
    const veryCrowded = activeRings >= 26;

    this.rings.push({
      id: this.nextId++,
      x,
      z,
      radius: 0.24,
      maxRadius: miniR,
      life: 0.14,
      maxLife: 0.14,
      tone: 'player',
      showSphere: !veryCrowded,
      fadeOutDuration: 0.24,
      fadeOutTimer: 0.24,
      expandSpeed: (0.6 * 0.88 * miniR) / 0.14,
    });
    if (!crowded) {
      this.rings.push({
        id: this.nextId++,
        x,
        z,
        radius: 0.12,
        maxRadius: miniR * 0.58,
        life: 0.11,
        maxLife: 0.11,
        tone: 'player',
        showSphere: false,
        fadeOutDuration: 0.18,
        fadeOutTimer: 0.18,
        expandSpeed: (0.6 * 0.88 * 0.58 * miniR) / 0.11,
      });
    }

    if (this.beams.length < 80 && !veryCrowded) {
      const arcCount = crowded ? 1 : 2;
      for (let ai = 0; ai < arcCount; ai++) {
        const ang = (ai / arcCount) * Math.PI * 2 + this.rng() * Math.PI;
        const reach = miniR * (0.64 + this.rng() * 0.32);
        this.beams.push({
          id: this.nextId++,
          x1: x + Math.cos(ang) * miniR * 0.12,
          z1: z + Math.sin(ang) * miniR * 0.12,
          x2: x + Math.cos(ang + (this.rng() - 0.5) * 0.42) * reach,
          z2: z + Math.sin(ang + (this.rng() - 0.5) * 0.42) * reach,
          y1: 0.22 + this.rng() * 0.22,
          y2: 0.08 + this.rng() * 0.14,
          width: 0.13,
          life: 0.11,
          maxLife: 0.11,
          kind: 'arc',
        });
      }
    }

    this.spawnShards(x, 0.36, z, 'ember', crowded ? 2 : 3, 0.62);
    this.spawnShards(x, 0.22, z, 'clay', crowded ? 1 : 2, 0.56);
  }

  private spawnExplosion3D(
    x: number,
    z: number,
    radius: number,
    intensity: 'medium' | 'heavy' | 'super',
    tone: 'player' | 'vermilion' | 'brass' = 'player'
  ): void {
    const isSuper = intensity === 'super';
    const isHeavy = intensity === 'heavy';
    gameAudio.playPulse();

    // Blast debuff is independent of the visual shockwave transition.
    const blastVictims = this.grid.queryRadius(x, z, radius + 1.2, this.queryBuf);
    for (let vi = 0; vi < blastVictims.length; vi++) {
      const ve = blastVictims[vi];
      const distSq = (ve.x - x) * (ve.x - x) + (ve.z - z) * (ve.z - z);
      if (distSq <= (radius + ve.radius) * (radius + ve.radius)) {
        ve.slowTimer = Math.max(ve.slowTimer ?? 0, 0.75);
      }
    }

    // Swarm saturation guard: trim concurrent bubbles/rings/arcs when many explosions overlap
    const activeRings = this.rings.length;
    const crowded = activeRings >= 14;
    const veryCrowded = activeRings >= 24;

    // Primary 3D electric-plasma dome shockwave with clean, non-cluttering dissipation
    this.rings.push({
      id: this.nextId++,
      x,
      z,
      radius: 0.45,
      maxRadius: radius,
      life: isSuper ? 0.32 : isHeavy ? 0.25 : 0.19,
      maxLife: isSuper ? 0.32 : isHeavy ? 0.25 : 0.19,
      tone,
      showSphere: !veryCrowded || isSuper,
      fadeOutDuration: isSuper ? 0.64 : isHeavy ? 0.50 : 0.38,
      fadeOutTimer: isSuper ? 0.64 : isHeavy ? 0.50 : 0.38,
      expandSpeed: 0.6 * 0.88 * radius / (isSuper ? 0.32 : isHeavy ? 0.25 : 0.19),
    });
    // Secondary crisp inner ring (skipped under heavy swarm overlap unless super)
    if (!crowded || isSuper) {
      this.rings.push({
        id: this.nextId++,
        x,
        z,
        radius: 0.22,
        maxRadius: radius * 0.66,
        life: isSuper ? 0.24 : isHeavy ? 0.19 : 0.15,
        maxLife: isSuper ? 0.24 : isHeavy ? 0.19 : 0.15,
        tone: tone === 'vermilion' ? 'brass' : tone === 'brass' ? 'dark' : 'player',
        showSphere: false,
        fadeOutDuration: isSuper ? 0.54 : 0.42,
        fadeOutTimer: isSuper ? 0.54 : 0.42,
        expandSpeed: 0.6 * 0.88 * 0.66 * radius / (isSuper ? 0.24 : isHeavy ? 0.19 : 0.15),
      });
    }

    // Crisp 3D electric discharges snapping around the blast rim without flooding sightlines
    const arcCount = veryCrowded
      ? isSuper
        ? 2
        : 0
      : crowded
        ? isSuper
          ? 3
          : 1
        : isSuper
          ? 4
          : isHeavy
            ? 2
            : 1;
    for (let ai = 0; ai < arcCount; ai++) {
      const ang = (ai / arcCount) * Math.PI * 2 + (this.rng() - 0.5) * 0.85;
      const arcReach = radius * (0.58 + this.rng() * 0.30);
      const startElev = 0.28 + this.rng() * Math.max(0.32, radius * 0.18);
      const endElev = 0.10 + this.rng() * Math.max(0.20, radius * 0.14);
      this.beams.push({
        id: this.nextId++,
        x1: x + Math.cos(ang) * radius * 0.14,
        z1: z + Math.sin(ang) * radius * 0.14,
        x2: x + Math.cos(ang + (this.rng() - 0.5) * 0.38) * arcReach,
        z2: z + Math.sin(ang + (this.rng() - 0.5) * 0.38) * arcReach,
        y1: startElev,
        y2: endElev,
        width: isSuper ? 0.28 : isHeavy ? 0.21 : 0.16,
        life: isSuper ? 0.21 : 0.16,
        maxLife: isSuper ? 0.21 : 0.16,
        kind: 'arc',
      });
    }

    // Balanced 3D geometric debris + crisp ember spark fountain + ground shock dust
    const crowdScale = crowded ? 0.55 : 1.0;
    const debrisCount = Math.max(2, Math.round((isSuper ? 16 : isHeavy ? 10 : 5) * crowdScale));
    const emberCount = Math.max(2, Math.round((isSuper ? 12 : isHeavy ? 7 : 4) * crowdScale));
    const dustCount = Math.max(1, Math.round((isSuper ? 7 : isHeavy ? 4 : 2) * crowdScale));
    const debrisTone = tone === 'vermilion' ? 'vermilion' : tone === 'brass' ? 'brass' : 'clay';
    this.spawnShards(x, 0.52, z, debrisTone, debrisCount, isSuper ? 1.32 : isHeavy ? 1.08 : 0.86);
    this.spawnShards(x, 0.66, z, 'ember', emberCount, isSuper ? 1.15 : isHeavy ? 0.94 : 0.76);
    this.spawnShards(x, 0.24, z, 'dust', dustCount, isSuper ? 1.24 : isHeavy ? 1.0 : 0.82);
  }

  private triggerTrailTensionSnap(ox: number, oz: number, damageFloor = 0): boolean {
    const snappedSegs: ActiveZone[] = [];
    for (let i = 0; i < this.zones.length && snappedSegs.length < 8; i++) {
      const z = this.zones[i];
      if (z.kind === 'trail_tile' && !z.isVisualOnly && z.life > 0 && !z.snapped) {
        if (z.maxLife - z.life >= 1.2 || snappedSegs.length < 2) {
          snappedSegs.push(z);
        }
      }
    }
    if (snappedSegs.length < 2) return false;

    this.trailSnapCooldown = 0.72;
    this.trailSnapHitMap.clear();
    for (let si = 0; si < snappedSegs.length; si++) {
      const seg = snappedSegs[si];
      seg.snapped = true;
      seg.life = 0;
      const dmg = Math.max(damageFloor, seg.damagePerTick) * 5.2;
      const midX = (seg.x + ox) * 0.5;
      const midZ = (seg.z + oz) * 0.5;
      this.beams.push({
        id: this.nextId++,
        x1: seg.x,
        z1: seg.z,
        x2: ox,
        z2: oz,
        y1: 0.35,
        y2: 0.85,
        width: 0.24,
        life: 0.18,
        maxLife: 0.18,
        kind: 'laser',
        isUlt: true,
      });

      const lineDx = ox - seg.x;
      const lineDz = oz - seg.z;
      const lineLen = Math.hypot(lineDx, lineDz);
      const lineSq = lineLen * lineLen || 1;
      const hits = this.grid.queryRadius(midX, midZ, Math.max(seg.radius * 1.65, lineLen * 0.55 + 2.2), this.splashBuf);
      for (let k = 0; k < hits.length; k++) {
        const en = hits[k];
        if (en.hp <= 0) continue;
        const projT = Math.max(0, Math.min(1, ((en.x - seg.x) * lineDx + (en.z - seg.z) * lineDz) / lineSq));
        const px = seg.x + projT * lineDx;
        const pz = seg.z + projT * lineDz;
        const cutR = en.radius + 1.85;
        if ((en.x - px) ** 2 + (en.z - pz) ** 2 > cutR * cutR) continue;
        const prior = this.trailSnapHitMap.get(en.id) ?? 0;
        if (prior >= 6) continue;
        this.trailSnapHitMap.set(en.id, prior + 1);
        const mult = prior === 0 ? 1.0 : 0.42;
        this.damageEnemy(en, dmg * mult, prior === 0);
        en.stunTimer = Math.max(en.stunTimer ?? 0, 0.4);
        if (!this.isEnemyHeavy(en) && prior === 0) {
          const dx = ox - en.x;
          const dz = oz - en.z;
          const dist = Math.hypot(dx, dz) || 1;
          if (dist > 0.6) {
            const pull = Math.min(dist - 0.5, 1.15);
            en.x += (dx / dist) * pull;
            en.z += (dz / dist) * pull;
          }
        }
      }
    }

    this.rings.push({
      id: this.nextId++,
      x: ox,
      z: oz,
      radius: 0.4,
      maxRadius: 4.4,
      life: 0.34,
      maxLife: 0.34,
      tone: 'player',
      showSphere: true,
    });
    this.spawnShards(ox, 0.55, oz, 'glitch_light', 8, 0.95);
    this.screenShake = Math.max(this.screenShake, 2.2);
    gameAudio.playHit(true);
    return true;
  }

  private spawnShards(
    x: number,
    y: number,
    z: number,
    tone: FractureShard['tone'],
    count: number,
    sizeMult = 1
  ): void {
    const budget = Math.max(0.22, this.shardBudgetScale);
    const isDust = tone === 'dust';
    if (this.shardBudgetScale <= 0.15 && isDust) return;
    // Dedicated particle quota completely independent of ground liquid drops
    const cap = Math.max(48, Math.round(MAX_PARTICLE_SHARDS * budget));
    const effectiveCount = Math.max(1, Math.round(count * budget));
    const shapes: ShardShape[] = ['cube', 'wedge', 'slab', 'prism'];
    const isEmber = tone === 'ember' || tone === 'gold' || tone === 'crimson';
    const allowEvictOldest = !isDust;
    for (let i = 0; i < effectiveCount; i++) {
      if (!allowEvictOldest && this.shards.length >= cap) break;
      const shape = isDust || isEmber ? 'cube' : shapes[(i + Math.floor(this.rng() * 4)) % shapes.length];
      const ang = (i / Math.max(1, effectiveCount)) * Math.PI * 2 + (this.rng() - 0.5) * 0.75;
      const spd = isDust
        ? (1.6 + this.rng() * 3.2) * sizeMult
        : tone === 'crimson'
          ? (7.5 + this.rng() * 12.0) * Math.min(1.5, 0.88 + sizeMult * 0.25)
          : isEmber
            ? (4.8 + this.rng() * 9.5) * Math.min(1.5, 0.85 + sizeMult * 0.25)
            : (3.2 + this.rng() * 7.6) * Math.min(1.5, 0.85 + sizeMult * 0.25);
      const base = (isEmber ? 0.14 + this.rng() * 0.16 : isDust ? 0.24 + this.rng() * 0.28 : 0.2 + this.rng() * 0.24) * sizeMult;

      let sx = base;
      let sy = base;
      let sz = base;
      if (shape === 'cube') {
        sx = base * (0.85 + this.rng() * 0.55);
        sy = base * (0.85 + this.rng() * 0.55);
        sz = base * (0.85 + this.rng() * 0.55);
      } else if (shape === 'slab') {
        sx = base * (1.1 + this.rng() * 0.6);
        sy = base * (0.55 + this.rng() * 0.35);
        sz = base * (0.9 + this.rng() * 0.5);
      } else if (shape === 'prism') {
        sx = base * (0.8 + this.rng() * 0.4);
        sy = base * (1.15 + this.rng() * 0.65);
        sz = base * (0.8 + this.rng() * 0.4);
      } else {
        sx = base * (0.95 + this.rng() * 0.45);
        sy = base * (0.95 + this.rng() * 0.45);
        sz = base * (0.95 + this.rng() * 0.45);
      }

      const life = isEmber
        ? 0.5 + this.rng() * 0.42
        : isDust
          ? 0.42 + this.rng() * 0.28
          : 0.85 + this.rng() * 0.48;
      this.pushParticleShard(
        {
          id: this.nextId++,
          shape,
          x: x + Math.cos(ang) * (isDust ? 0.35 : 0.22),
          y: Math.max(0.25, y + (isDust ? (this.rng() - 0.3) * 0.6 : 0)),
          z: z + Math.sin(ang) * (isDust ? 0.35 : 0.22),
          vx: Math.cos(ang) * spd,
          vy: isEmber ? 7.8 + this.rng() * 9.2 : isDust ? 1.2 + this.rng() * 2.2 : 5.2 + this.rng() * 7.2,
          vz: Math.sin(ang) * spd,
          rx: this.rng() * Math.PI,
          ry: this.rng() * Math.PI,
          rz: this.rng() * Math.PI,
          spinX: (this.rng() - 0.5) * (isDust ? 6 : 16),
          spinY: (this.rng() - 0.5) * (isDust ? 6 : 16),
          spinZ: (this.rng() - 0.5) * (isDust ? 6 : 16),
          sx,
          sy,
          sz,
          life,
          maxLife: life,
          tone,
        },
        cap,
        allowEvictOldest
      );
    }
  }

  private updateCrystals(dt: number, damageMult: number): number {
    let levelsGained = 0;
    let writeIdx = 0;
    const orbitMagMult = this.weaponUltimates.orbit === 'orbit_magnet' ? 1.65 : 1.0;
    const eclipseMagMult =
      this.atmosphericEventKind === 'eclipse'
        ? 1 + 0.3 * this.atmosphericEventBlend
        : this.atmosphericEventKind === 'abyss_surge'
          ? 1 + 0.25 * this.atmosphericEventBlend
          : 1.0;
    const tetherBuffMult = 1 + 0.25 * this.coopTetherStrength;
    const vampMagnetMult =
      (1 + (this.passiveRanks.passive_vampirism ?? 0) * 0.12) *
      (this.cachedHasMagnetSyn ? 1.8 : 1.0);
    const arenaMagMult = getSpawnArenaDef(this.config.arenaId).terrainMods.magnetMult;
    const v4MagnetPct =
      (this.equippedCoreStats?.magnetPct ?? 0) + (this.arenaVariantStats?.magnetPct ?? 0);
    const v4MagnetMult = Math.max(0.4, 1 + (Number.isFinite(v4MagnetPct) ? v4MagnetPct : 0));
    const magnetR =
      6.8 *
      this.config.modifier.magnetMult *
      this.merit.magnetMult *
      arenaMagMult *
      v4MagnetMult *
      orbitMagMult *
      eclipseMagMult *
      tetherBuffMult *
      vampMagnetMult;
    const magnetSq = magnetR * magnetR;
    const damp = Math.exp(-6.5 * dt);

    // O(N) spatial-bucketed chain proximity merging for adjacent ground liquid puddles over a wider radius
    // (max mergeDist = LIQUID_MERGE_CELL_SIZE - 0.1 = 4.4m < cellSize 4.5m so 4-neighbor sweep catches every pair)
    const maxMergeDist = LIQUID_MERGE_CELL_SIZE - 0.1;
    const mergeCrystalPair = (a: XpCrystal, b: XpCrystal) => {
      if (a.value <= 0 || b.value <= 0) return;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const sa = a.visualScale ?? (a.tier === 3 ? 1.35 : a.tier === 2 ? 1.05 : 0.85);
      const sb = b.visualScale ?? (b.tier === 3 ? 1.35 : b.tier === 2 ? 1.05 : 0.85);
      const mergeDist = Math.min(maxMergeDist, 0.62 * (sa + sb));
      if (dx * dx + dz * dz <= mergeDist * mergeDist) {
        const totalVal = a.value + b.value;
        a.x = (a.x * a.value + b.x * b.value) / totalVal;
        a.z = (a.z * a.value + b.z * b.value) / totalVal;
        a.vx = (a.vx + b.vx) * 0.5;
        a.vz = (a.vz + b.vz) * 0.5;
        a.value = totalVal;
        a.visualScale = Math.min(LIQUID_MAX_VISUAL_SCALE, Math.sqrt(sa * sa + sb * sb * 0.62));
        a.tier = totalVal >= 9 ? 3 : totalVal >= 3 ? 2 : 1;
        b.value = 0;
      }
    };

    const mergeActive = this.crystalMergeActiveScratch;
    mergeActive.length = 0;
    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      if (!c.magnetized && !c.relicType && !c.isBossMegaDrop && c.value > 0) {
        mergeActive.push(c);
      }
    }

    if (mergeActive.length > 1) {
      const invCell = 1 / LIQUID_MERGE_CELL_SIZE;
      const mergePasses = mergeActive.length > 80 ? 3 : 2;
      for (let pass = 0; pass < mergePasses; pass++) {
        for (let i = 0; i < mergeActive.length; i++) {
          const c = mergeActive[i];
          if (c.value <= 0) continue;
          const cx = Math.floor(c.x * invCell);
          const cz = Math.floor(c.z * invCell);
          const key = ((cx + 32768) << 16) | (cz + 32768);
          let bucket = this.crystalBuckets.get(key);
          if (!bucket) {
            bucket = this.crystalBucketPool.pop() ?? [];
            this.crystalBuckets.set(key, bucket);
          }
          bucket.push(c);
        }

        for (const [key, bucket] of this.crystalBuckets) {
          const bLen = bucket.length;
          for (let i = 0; i < bLen; i++) {
            const a = bucket[i];
            if (a.value <= 0) continue;
            for (let j = i + 1; j < bLen; j++) {
              mergeCrystalPair(a, bucket[j]);
            }
          }
          const cxOff = (key >>> 16) & 0xffff;
          const czOff = key & 0xffff;
          for (let n = 0; n < 4; n++) {
            const nCx = n === 0 ? cxOff + 1 : n === 1 ? cxOff - 1 : n === 2 ? cxOff : cxOff + 1;
            const nCz = n === 0 ? czOff : czOff + 1;
            const nb = this.crystalBuckets.get((nCx << 16) | nCz);
            if (!nb) continue;
            const nbLen = nb.length;
            for (let i = 0; i < bLen; i++) {
              const a = bucket[i];
              if (a.value <= 0) continue;
              for (let j = 0; j < nbLen; j++) {
                mergeCrystalPair(a, nb[j]);
              }
            }
          }
        }

        for (const bucket of this.crystalBuckets.values()) {
          bucket.length = 0;
          this.crystalBucketPool.push(bucket);
        }
        this.crystalBuckets.clear();
      }
      mergeActive.length = 0;
    }

    // Dedicated ground-liquid quota (MAX_GROUND_LIQUID):
    // Only folds excess non-magnetized ground liquid puddles into nearby surviving pools,
    // NEVER evicting floor relics (relicType), boss mega-drops, or combat particles.
    let activeGroundLiquid = 0;
    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      if (!c.relicType && !c.isBossMegaDrop && c.value > 0) activeGroundLiquid++;
    }
    if (activeGroundLiquid > MAX_GROUND_LIQUID) {
      let excess = activeGroundLiquid - MAX_GROUND_LIQUID;
      let pooledXp = 0;
      let pooledArea = 0;
      const farFoldSq = 70 * 70;
      // Pass 1: fold off-screen distant ground liquid (>70m) first so nearby visible puddles stay intact
      for (let i = 0; i < this.crystals.length && excess > 0; i++) {
        const c = this.crystals[i];
        if (!c.relicType && !c.isBossMegaDrop && !c.magnetized && c.value > 0) {
          const cdx = c.x - this.playerX;
          const cdz = c.z - this.playerZ;
          if (cdx * cdx + cdz * cdz >= farFoldSq) {
            const sc = c.visualScale ?? 1.0;
            pooledXp += c.value;
            pooledArea += sc * sc * 0.55;
            c.value = 0;
            excess--;
          }
        }
      }
      // Pass 2: if still above MAX_GROUND_LIQUID, fold oldest remaining non-magnetized liquid drops
      for (let i = 0; i < this.crystals.length && excess > 0; i++) {
        const c = this.crystals[i];
        if (!c.relicType && !c.isBossMegaDrop && !c.magnetized && c.value > 0) {
          const sc = c.visualScale ?? 1.0;
          pooledXp += c.value;
          pooledArea += sc * sc * 0.55;
          c.value = 0;
          excess--;
        }
      }
      if (pooledXp > 0) {
        let bestTarget: XpCrystal | null = null;
        let bestDistSq = 140 * 140;
        for (let i = 0; i < this.crystals.length; i++) {
          const cand = this.crystals[i];
          if (cand.relicType || cand.isBossMegaDrop || cand.value <= 0) continue;
          const cdx = cand.x - this.playerX;
          const cdz = cand.z - this.playerZ;
          const dSq = cdx * cdx + cdz * cdz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestTarget = cand;
          }
        }
        if (bestTarget) {
          const curScale = bestTarget.visualScale ?? 1.0;
          bestTarget.value += pooledXp;
          bestTarget.tier = bestTarget.value >= 9 ? 3 : bestTarget.value >= 3 ? 2 : 1;
          bestTarget.visualScale = Math.min(
            LIQUID_MAX_VISUAL_SCALE,
            Math.sqrt(curScale * curScale + pooledArea)
          );
        } else {
          const ang = this.rng() * Math.PI * 2;
          this.crystals.push({
            id: this.nextId++,
            x: this.playerX + Math.cos(ang) * 6.0,
            z: this.playerZ + Math.sin(ang) * 6.0,
            vx: 0,
            vz: 0,
            value: pooledXp,
            tier: pooledXp >= 9 ? 3 : pooledXp >= 3 ? 2 : 1,
            phase: this.rng() * Math.PI * 2,
            magnetized: false,
            suckProgress: 0,
            visualScale: Math.min(LIQUID_MAX_VISUAL_SCALE, Math.max(1.85, Math.sqrt(pooledArea))),
          });
        }
      }
    }

    const spawnedBursts = this.crystalBurstsScratch;
    spawnedBursts.length = 0;
    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      if (!c.relicType && c.value <= 0) continue;

      if (c.relicType && c.relicLife !== undefined && !c.magnetized) {
        c.relicLife -= dt;
        if (c.relicLife <= 0) {
          this.spawnShards(c.x, 0.75, c.z, 'dust', 4, 0.55);
          continue;
        }
      }

      const dx = this.playerX - c.x;
      const dz = this.playerZ - c.z;
      const distSq = dx * dx + dz * dz;

      if (distSq < magnetSq) c.magnetized = true;
      if (c.magnetized) {
        c.suckProgress = Math.min(1, c.suckProgress + dt * 4.0);
        if (c.suckProgress < 0) {
          c.vx *= damp;
          c.vz *= damp;
          c.x += c.vx * dt;
          c.z += c.vz * dt;
        } else {
          const dist = Math.sqrt(distSq) || 1;
          const pullSpeed = 11 + c.suckProgress * 26;
          c.vx = (dx / dist) * pullSpeed;
          c.vz = (dz / dist) * pullSpeed;
          c.x += c.vx * dt;
          c.z += c.vz * dt;
        }
      } else {
        c.vx *= damp;
        c.vz *= damp;
        c.x += c.vx * dt;
        c.z += c.vz * dt;
      }

      const collectR = c.isBossMegaDrop ? 2.15 : 1.35;
      if (c.suckProgress >= 0 && distSq < collectR * collectR) {
        if (c.isBossMegaDrop) {
          const burstCount = 16;
          const perShard = Math.max(1, Math.ceil(c.value / burstCount));
          for (let k = 0; k < burstCount; k++) {
            const ang = (k / burstCount) * Math.PI * 2 + this.rng() * 0.35;
            const spd = 6.2 + this.rng() * 3.6;
            spawnedBursts.push({
              id: this.nextId++,
              x: c.x + Math.cos(ang) * 0.45,
              z: c.z + Math.sin(ang) * 0.45,
              vx: Math.cos(ang) * spd,
              vz: Math.sin(ang) * spd,
              suckProgress: -0.38,
              value: perShard,
              tier: 1,
              magnetized: true,
              visualScale: 0.66 + this.rng() * 0.34,
              phase: this.rng() * Math.PI * 2,
            });
          }
          this.rings.push({
            id: this.nextId++,
            x: c.x,
            z: c.z,
            radius: 0.6,
            maxRadius: 4.5,
            life: 0.3,
            maxLife: 0.3,
            tone: 'player',
          });
          gameAudio.playPickup(10);
          continue;
        }
        if (c.relicType === 'nova') {
          const blastRadius = 45;
          const hits = this.grid.queryRadius(this.playerX, this.playerZ, blastRadius, this.splashBuf);
          for (let k = 0; k < hits.length; k++) {
            const enemy = hits[k];
            const halfHp = Math.max(1, Math.round(enemy.maxHp * 0.5));
            if (enemy.hp > halfHp) {
              const cutDmg = Math.max(1, Math.round(enemy.hp - halfHp));
              enemy.hp = halfHp;
              enemy.flashTimer = 0.16;
              if (enemy.isBoss && this.config.coop && !this.config.coop.isHost) {
                this.pendingBossDmgTargetSyncId = enemy.syncId || enemy.id;
                this.pendingBossDmgDelta += cutDmg;
                this.pendingBossDmgSeq = (this.pendingBossDmgSeq + 1) % 100;
              }
            } else {
              enemy.flashTimer = Math.max(enemy.flashTimer, 0.08);
            }
            if (!enemy.isBoss) {
              const ex = enemy.x - this.playerX;
              const ez = enemy.z - this.playerZ;
              const ed = Math.hypot(ex, ez) || 1;
              enemy.x += (ex / ed) * 2.8;
              enemy.z += (ez / ed) * 2.8;
            }
          }
          this.spawnExplosion3D(this.playerX, this.playerZ, blastRadius * 0.9, 'super', 'player');
          this.screenShake = Math.max(this.screenShake, 5.2);
          this.distortionPulse = Math.max(this.distortionPulse, 0.95);
          this.showAlert(
            this.loc('Tesseract Nova · 45 m · 50 % PV', 'Tesseract Nova · 45 m · 50% HP'),
            2.2
          );
          continue;
        }
        if (c.relicType === 'heal') {
          const healAmount = Math.max(1, Math.round(this.maxHp * 0.25));
          this.hp = Math.min(this.maxHp, this.hp + healAmount);
          const repelHits = this.grid.queryRadius(this.playerX, this.playerZ, 7.0, this.splashBuf);
          for (let rk = 0; rk < repelHits.length; rk++) {
            const re = repelHits[rk];
            if (!this.isEnemyHeavy(re)) {
              const rdx = re.x - this.playerX;
              const rdz = re.z - this.playerZ;
              const rd = Math.hypot(rdx, rdz) || 1;
              re.x += (rdx / rd) * 3.2;
              re.z += (rdz / rd) * 3.2;
            }
          }
          this.rings.push({
            id: this.nextId++,
            x: this.playerX,
            z: this.playerZ,
            radius: 0.5,
            maxRadius: 7.0,
            life: 0.34,
            maxLife: 0.34,
            tone: 'player',
            fadeOutDuration: 0.34,
            fadeOutTimer: 0.34,
            expandSpeed: 2.2,
          });
          this.distortionPulse = Math.max(this.distortionPulse, 0.4);
          this.showAlert(
            this.loc(`Tesseract Soin · +${healAmount} PV`, `Tesseract Heal · +${healAmount} HP`),
            2.0
          );
          gameAudio.playRelic();
          continue;
        }
        if (c.relicType === 'magnet') {
          const maxRadius = 36.0;
          const maxRadiusSq = maxRadius * maxRadius;
          for (let j = 0; j < this.crystals.length; j++) {
            const cr = this.crystals[j];
            if (!cr.relicType) {
              const dx = cr.x - this.playerX;
              const dz = cr.z - this.playerZ;
              if (dx * dx + dz * dz <= maxRadiusSq) {
                cr.magnetized = true;
              }
            }
          }
          this.rings.push({
            id: this.nextId++,
            x: this.playerX,
            z: this.playerZ,
            radius: 0.6,
            maxRadius: 32.0,
            life: 0.46,
            maxLife: 0.46,
            tone: 'player',
            fadeOutDuration: 0.42,
            fadeOutTimer: 0.42,
            expandSpeed: 6.5,
          });
          this.distortionPulse = Math.max(this.distortionPulse, 0.55);
          this.showAlert(
            this.loc(
              'Tesseract Aimant · Attraction (36 m)',
              'Tesseract Magnet · Pull (36 m)'
            ),
            2.0
          );
          gameAudio.playRelic();
          continue;
        }
        if (c.relicType === 'frenzy') {
          this.frenzyTimer += 6.0;
          this.rings.push({
            id: this.nextId++,
            x: this.playerX,
            z: this.playerZ,
            radius: 0.5,
            maxRadius: 6.0,
            life: 0.34,
            maxLife: 0.34,
            tone: 'player',
            fadeOutDuration: 0.32,
            fadeOutTimer: 0.32,
            expandSpeed: 2.0,
          });
          this.distortionPulse = Math.max(this.distortionPulse, 0.5);
          this.showAlert(
            this.loc(
              `Tesseract Frénésie · Cadence ×3 (${Math.ceil(this.frenzyTimer)} s)`,
              `Tesseract Frenzy · Fire Rate ×3 (${Math.ceil(this.frenzyTimer)}s)`
            ),
            2.0
          );
          gameAudio.playRelic();
          continue;
        }
        if (c.relicType === 'chronos') {
          this.chronosTimer += 7.0;
          this.rings.push({
            id: this.nextId++,
            x: this.playerX,
            z: this.playerZ,
            radius: 0.7,
            maxRadius: 14.0,
            life: 0.38,
            maxLife: 0.38,
            tone: 'player',
            showSphere: true,
            fadeOutDuration: 0.50,
            fadeOutTimer: 0.50,
            expandSpeed: 3.2,
          });
          this.distortionPulse = Math.max(this.distortionPulse, 0.85);
          this.showAlert(
            this.loc(
              `Tesseract Chronos · Stase Temporelle (${Math.ceil(this.chronosTimer)} s)`,
              `Tesseract Chronos · Time Stasis (${Math.ceil(this.chronosTimer)}s)`
            ),
            2.4
          );
          gameAudio.playRelic();
          continue;
        }
        if (c.relicType === 'mirror_clone') {
          const wasActive = this.cloneTimer > 0;
          this.cloneTimer = Math.min(16.0, this.cloneTimer + 12.0);
          if (!wasActive) {
            const spawnAng = this.playerHeading + Math.PI * 0.5;
            const rawX = this.playerX + Math.cos(spawnAng) * 4.2;
            const rawZ = this.playerZ + Math.sin(spawnAng) * 4.2;
            const safe = constrainToArena(
              this.config.arenaId,
              rawX,
              rawZ,
              this.playerX,
              this.playerZ,
              0.9 * this.playerScale,
              this.arenaSeed,
              this.arenaConstrainScratch
            );
            this.cloneX = safe.x;
            this.cloneZ = safe.z;
            this.cloneVx = 0;
            this.cloneVz = 0;
            this.cloneWayX = safe.x;
            this.cloneWayZ = safe.z;
            this.cloneWayTimer = 0.25;
            this.cloneHeading = this.playerHeading;
            this.cloneWeaponCooldowns = {};
            this.cloneOrbitHitCooldowns.clear();
          }
          this.rings.push({
            id: this.nextId++,
            x: this.cloneX,
            z: this.cloneZ,
            radius: 0.5,
            maxRadius: 6.5,
            life: 0.42,
            maxLife: 0.42,
            tone: 'player',
          });
          this.distortionPulse = Math.max(this.distortionPulse, 0.65);
          this.showAlert(
            this.loc(
              `Tesseract Miroir · Double 4D (${Math.ceil(this.cloneTimer)} s · 50 %)`,
              `Tesseract Mirror · 4D Double (${Math.ceil(this.cloneTimer)}s · 50%)`
            ),
            2.4
          );
          gameAudio.playPickup(12);
          continue;
        }
        if (c.relicType === 'singularity') {
          const stats = this.computeStats();
          const vortexDur = 4.5;
          const vortexDmg = Math.max(
            18,
            Math.round(24 * stats.damageMult * (1 + this.elapsedSec / 180))
          );
          this.zones.push({
            id: this.nextId++,
            kind: 'relic_singularity',
            x: this.playerX,
            z: this.playerZ,
            tx: this.playerX,
            tz: this.playerZ,
            radius: 11.5,
            damagePerTick: vortexDmg,
            life: vortexDur,
            maxLife: vortexDur,
            tickTimer: 0.14,
            isAwakened: true,
          });
          this.rings.push({
            id: this.nextId++,
            x: this.playerX,
            z: this.playerZ,
            radius: 0.6,
            maxRadius: 11.5,
            life: 0.42,
            maxLife: 0.42,
            tone: 'player',
            showSphere: true,
          });
          this.distortionPulse = Math.max(this.distortionPulse, 0.85);
          this.showAlert(
            this.loc(
              'Tesseract Singularité · Vortex Gravitationnel (4.5s)',
              'Tesseract Singularity · Gravity Vortex (4.5s)'
            ),
            2.4
          );
          gameAudio.playRelic();
          continue;
        }
        if (c.relicType === 'aegis_shield') {
          this.aegisRelicTimer += 5.5;
          this.rings.push({
            id: this.nextId++,
            x: this.playerX,
            z: this.playerZ,
            radius: 0.6,
            maxRadius: 6.8,
            life: 0.38,
            maxLife: 0.38,
            tone: 'player',
            showSphere: true,
          });
          this.distortionPulse = Math.max(this.distortionPulse, 0.72);
          this.showAlert(
            this.loc(
              `Tesseract Égide · Bastion Invincible (${Math.ceil(this.aegisRelicTimer)}s)`,
              `Tesseract Aegis · Invincible Bastion (${Math.ceil(this.aegisRelicTimer)}s)`
            ),
            2.4
          );
          gameAudio.playRelic();
          continue;
        }
        if (c.relicType === 'colossus') {
          this.colossusTimer += 10.0;
          this.rings.push({
            id: this.nextId++,
            x: this.playerX,
            z: this.playerZ,
            radius: 0.6,
            maxRadius: 8.6,
            life: 0.4,
            maxLife: 0.4,
            tone: 'player',
            showSphere: true,
          });
          this.distortionPulse = Math.max(this.distortionPulse, 0.74);
          this.showAlert(
            this.loc(
              `Tesseract Colosse · Armes +50 % (${Math.ceil(this.colossusTimer)}s)`,
              `Tesseract Colossus · Weapons +50% (${Math.ceil(this.colossusTimer)}s)`
            ),
            2.4
          );
          gameAudio.playRelic();
          continue;
        }

        this.pickupCombo = Math.min(20, this.pickupCombo + 1);
        this.pickupComboTimer = 0.85;
        this.distortionPulse = Math.min(1.2, this.distortionPulse + 0.04);
        gameAudio.playPickup(this.pickupCombo);

        if (this.level >= MAX_RUN_LEVEL) {
          this.xp = this.xpToNext;
          continue;
        }

        const eclipseXpMult =
          this.atmosphericEventKind === 'eclipse'
            ? 1 + 0.35 * this.atmosphericEventBlend
            : this.atmosphericEventKind === 'abyss_surge'
              ? 1 + 0.2 * this.atmosphericEventBlend
              : 1.0;
        const tetherXpMult = 1 + 0.25 * this.coopTetherStrength;
        const regimeXpMult =
          this.config.dimension.regime === 'swarm'
            ? 0.84
            : this.config.dimension.regime === 'elite'
              ? 1.28
              : 1.0;
        this.xp +=
          c.value *
          0.725 * // Single /1.8 dark-liquid nerf applied on drop creation (removed double nerf here)
          eclipseXpMult *
          tetherXpMult *
          regimeXpMult *
          this.config.dimension.xpMult *
          this.merit.xpMult;

        while (this.xp >= this.xpToNext && this.level < MAX_RUN_LEVEL) {
          this.xp -= this.xpToNext;
          this.level++;
          this.xpToNext = this.computeXpToNext(this.level);
          if (this.level >= MAX_RUN_LEVEL) {
            this.xp = this.xpToNext;
          }
          if (this.rollChoices().length > 0) {
            levelsGained++;
          }
          this.distortionPulse = Math.max(this.distortionPulse, 0.85);
          gameAudio.playLevelUp();
        }
        continue;
      }

      const keepDist = c.relicType || c.isBossMegaDrop ? RELIC_KEEP_DIST : LIQUID_KEEP_DIST;
      if (distSq < keepDist * keepDist) {
        this.crystals[writeIdx++] = c;
      }
    }

    this.crystals.length = writeIdx;
    for (let b = 0; b < spawnedBursts.length; b++) {
      this.crystals.push(spawnedBursts[b]);
    }
    return levelsGained;
  }

  private updateEffects(dt: number): void {
    const enemyDt = this.hostileDt(dt);
    let bw = 0;
    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i];
      const beamDt = b.kind === 'enemy_laser' ? enemyDt : dt;
      b.life -= beamDt;
      if (b.life > 0) {
        if (b.kind === 'enemy_laser') {
          if (b.sourceEnemyId !== undefined) {
            const shooter = this.enemyById.get(b.sourceEnemyId);
            if (!shooter || shooter.hp <= 0) continue;
            let ang = b.dirAngle ?? Math.atan2(b.z2 - b.z1, b.x2 - b.x1);
            if (b.angularVel) {
              ang += b.angularVel * beamDt;
              b.dirAngle = ang;
            }
            const len = b.beamLen ?? Math.hypot(b.x2 - b.x1, b.z2 - b.z1);
            const muzzle = shooter.radius + 0.58;
            const beamY = this.getEnemyEmitterHeight(shooter);
            b.x1 = shooter.x + Math.cos(ang) * muzzle;
            b.z1 = shooter.z + Math.sin(ang) * muzzle;
            b.x2 = b.x1 + Math.cos(ang) * len;
            b.z2 = b.z1 + Math.sin(ang) * len;
            b.y1 = beamY;
            b.y2 = beamY;
          }
          if (this.config.arenaId !== 'base') {
            const colRay = raycastArenaObstacles(
              this.config.arenaId,
              b.x1,
              b.z1,
              b.x2,
              b.z2,
              this.arenaSeed,
              0.08,
              this.columnRayScratch
            );
            if (colRay.hit) {
              b.x2 = colRay.x;
              b.z2 = colRay.z;
            }
          }
          if (this.solarBeam.beams.length > 0) {
            const sbClip = this.solarBeam.clipLaserSegment(b.x1, b.z1, b.x2, b.z2);
            if (sbClip.hit) {
              b.x2 = sbClip.x;
              b.z2 = sbClip.z;
              if (this.rng() < 0.35) {
                this.spawnShards(sbClip.x, b.y1 ?? 0.9, sbClip.z, 'gold', 2, 0.38);
              }
            }
          }
          if (b.damage && b.damage > 0) {
            const dx = b.x2 - b.x1;
            const dz = b.z2 - b.z1;
            const lSq = dx * dx + dz * dz || 1;
            const t = Math.max(
              0,
              Math.min(1, ((this.playerX - b.x1) * dx + (this.playerZ - b.z1) * dz) / lSq)
            );
            const px = b.x1 + t * dx;
            const pz = b.z1 + t * dz;
            const hitR = Math.max(0.45, 0.94 * this.playerScale + b.width * 0.3);
            if (Math.hypot(this.playerX - px, this.playerZ - pz) <= hitR) {
              if ((this.enemyLaserHitCooldowns.get(b.id) ?? 0) <= 0) {
                this.enemyLaserHitCooldowns.set(b.id, 0.55);
                this.takePlayerHit(b.damage, px, pz);
              }
            }
          }
        }
        this.beams[bw++] = b;
      } else if (b.kind === 'enemy_laser') {
        this.enemyLaserHitCooldowns.delete(b.id);
      }
    }
    this.beams.length = bw;

    let ww = 0;
    for (let i = 0; i < this.whipSlashes.length; i++) {
      const ws = this.whipSlashes[i];
      const lashDt = dt * 0.8;
      ws.life -= lashDt;
      if (ws.followPlayer) {
        ws.x = this.playerX;
        ws.z = this.playerZ;
      }
      if (ws.hitEnemyCooldowns) {
        for (const [k, v] of ws.hitEnemyCooldowns) {
          if (v - lashDt <= 0) ws.hitEnemyCooldowns.delete(k);
          else ws.hitEnemyCooldowns.set(k, v - lashDt);
        }
      }
      if (!ws.isVisualOnly && ws.damagePerTick && ws.tickTimer !== undefined) {
        ws.tickTimer -= lashDt;
        if (ws.tickTimer <= 0) {
          ws.tickTimer = 0.14;
          const ang = ws.angle;
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const sideX = -sinA;
          const sideZ = cosA;
          const lashLen = ws.length;
          const tanHalfCone = Math.tan((ws.coneRad ?? 0.85) * 0.5);
          const midX = ws.x + cosA * (lashLen * 0.5);
          const midZ = ws.z + sinA * (lashLen * 0.5);
          const maxConeHalfW = tanHalfCone * lashLen * 1.15;
          const candidates = this.grid.queryRadius(
            midX,
            midZ,
            lashLen * 0.58 + maxConeHalfW + 1.5,
            this.queryBuf
          );
          for (let k = 0; k < candidates.length; k++) {
            const e = candidates[k];
            if (ws.hitEnemyCooldowns?.has(e.id)) continue;
            const rx = e.x - ws.x;
            const rz = e.z - ws.z;
            const along = rx * cosA + rz * sinA;
            if (along < -0.4 || along > lashLen + e.radius) continue;
            const across = Math.abs(rx * sideX + rz * sideZ);
            const coneHalfW = Math.max(1.3, tanHalfCone * Math.max(0.95, along)) * 1.15;
            if (across <= coneHalfW + e.radius) {
              ws.hitEnemyCooldowns?.set(e.id, 0.36);
              const forceCrit = Boolean(ws.isBlood && this.rng() < 0.25);
              const tickDmg = ws.damagePerTick ?? 20;
              this.damageEnemy(e, forceCrit ? tickDmg * 1.45 : tickDmg, forceCrit);
              if (!this.isEnemyHeavy(e)) {
                e.x += cosA * 0.35;
                e.z += sinA * 0.35;
              }
            }
          }
        }
      }
      if (ws.life > 0) {
        this.whipSlashes[ww++] = ws;
      } else {
        this.releaseCooldownMap(ws.hitEnemyCooldowns);
      }
    }
    this.whipSlashes.length = ww;

    let rw = 0;
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (r.life > 0) {
        r.life -= dt;
        const prog = 1 - Math.max(0, r.life) / Math.max(0.001, r.maxLife);
        r.radius = r.maxRadius * (0.12 + prog * 0.88);
        if (r.life > 0) {
          this.rings[rw++] = r;
        } else if (r.fadeOutDuration && r.fadeOutDuration > 0) {
          // Transition seamlessly into harmless 2-second fade-out continuation
          r.fadeOutTimer = r.fadeOutDuration;
          this.rings[rw++] = r;
        }
      } else if (r.fadeOutDuration && r.fadeOutDuration > 0) {
        const nextFade = (r.fadeOutTimer ?? r.fadeOutDuration) - dt;
        r.fadeOutTimer = nextFade;
        if (nextFade > 0) {
          const fadeRatio = Math.max(0, Math.min(1, nextFade / r.fadeOutDuration));
          // Smooth 100% deceleration down to 0 over the fade-out duration
          const smoothStop = fadeRatio * fadeRatio * (3 - 2 * fadeRatio);
          const coastSpd = (r.expandSpeed ?? r.maxRadius * 0.35) * smoothStop;
          r.radius += coastSpd * dt;
          this.rings[rw++] = r;
        }
      }
    }
    this.rings.length = rw;

    let sw = 0;
    for (let i = 0; i < this.shards.length; i++) {
      const s = this.shards[i];
      s.life -= dt;
      if (s.life > 0) {
        const grav =
          s.tone === 'glitch_dark' || s.tone === 'glitch_light'
            ? 2.2
            : s.tone === 'dust'
              ? 4.5
              : s.tone === 'ember'
                ? 18
                : 26;
        s.vy -= grav * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;

        const floorY = Math.max(0.08, s.sy * 0.38);
        if (s.y <= floorY) {
          s.y = floorY;
          if (s.vy < -1.1) {
            s.vy = -s.vy * 0.44;
            s.vx *= 0.74;
            s.vz *= 0.74;
            s.spinX *= 0.65;
            s.spinY *= 0.65;
            s.spinZ *= 0.65;
          } else {
            s.vy = 0;
            const slideDamp = Math.exp(-8.5 * dt);
            const spinDamp = Math.exp(-10 * dt);
            s.vx *= slideDamp;
            s.vz *= slideDamp;
            s.spinX *= spinDamp;
            s.spinY *= spinDamp;
            s.spinZ *= spinDamp;
          }
        }
        s.rx += s.spinX * dt;
        s.ry += s.spinY * dt;
        s.rz += s.spinZ * dt;
        this.shards[sw++] = s;
      }
    }
    this.shards.length = sw;

    // Update active red critical lightning strikes
    let cbw = 0;
    for (let i = 0; i < this.critBolts.length; i++) {
      const cb = this.critBolts[i];
      cb.life -= dt;
      if (cb.life > 0) {
        this.critBolts[cbw++] = cb;
      }
    }
    this.critBolts.length = cbw;
    this.critPopups.length = 0;
  }

  getHudSnapshot(): HudSnapshot {
    const stats = this.computeStats();
    this.cachedActiveBosses.length = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      if (en.isBoss) {
        const bKind = en.kind as BossKind;
        const dx = en.x - this.playerX;
        const dz = en.z - this.playerZ;
        const dist = Math.round(Math.hypot(dx, dz));
        const halfW = this.frustumHalfH * Math.max(0.8, this.lastViewportAspect);
        const offScreen =
          Math.abs(dx) > halfW * 0.95 || Math.abs(dz) > this.frustumHalfH * 0.95;
        this.cachedActiveBosses.push({
          id: en.id,
          kind: bKind,
          label: `${this.getBossDisplayName(bKind)}${
            en.modifier ? ` [${this.getModifierLabel(en.modifier).toUpperCase()}]` : ''
          }`,
          arenaId: BOSS_ARENA_MAP[bKind],
          hp: Math.max(0, Math.ceil(en.hp)),
          maxHp: Math.max(1, en.maxHp),
          modifier: en.modifier,
          x: en.x,
          z: en.z,
          offScreen,
          angleRad: Math.atan2(dz, dx),
          distance: dist,
        });
      }
    }
    const primaryBoss = this.cachedActiveBosses[0];
    const formTier = this.getFormTier();

    if (this.encounteredDirty) {
      this.encounteredDirty = false;
      this.cachedEncounteredArray = Array.from(this.encounteredEnemies);
    }

    const zoomPct = Math.round(Math.max(40, 100 - (this.elapsedSec / 60) * 5));

    let coopAllies: CoopAllyHudEntry[] | undefined;
    if (this.config.coop) {
      this.coopAlliesHudScratch.length = 0;
      for (let i = 0; i < this.coopRemotesScratch.length; i++) {
        const r = this.coopRemotesScratch[i];
        if (!r.connected) continue;
        this.coopAlliesHudScratch.push({
          slot: r.slot,
          pseudo: r.pseudo,
          level: r.level,
          hpPct: Math.round(r.hpPct),
          status: r.status,
          ghostRemainSec: r.ghostRemainSec,
          energyCss: getEnergyColorDef(r.energyColorId).css,
        });
      }
      coopAllies = this.coopAlliesHudScratch.slice();
    }

    return {
      elapsedSec: this.elapsedSec,
      level: this.level,
      maxRunLevel: MAX_RUN_LEVEL,
      xp: this.xp,
      xpToNext: this.xpToNext,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      kills: this.kills,
      bossesDefeated: this.bossesDefeated,
      nextBossSec: this.nextBossSec,
      activeEnemyCount: this.enemies.length,
      zoomPct,
      formTier,
      formDescription: getPlayerFormDescription(formTier),
      bossHp: primaryBoss ? primaryBoss.hp : 0,
      bossMaxHp: primaryBoss ? primaryBoss.maxHp : 1,
      bossActive: Boolean(primaryBoss),
      bossLabel: primaryBoss ? primaryBoss.label : null,
      activeBosses: this.cachedActiveBosses.slice(),
      alertMessage: this.alertTimer > 0 ? this.alertMessage : null,
      frenzySec: this.frenzyTimer,
      chronosSec: this.chronosTimer,
      cloneSec: this.cloneTimer,
      aegisSec: this.aegisRelicTimer,
      colossusSec: this.colossusTimer,
      shieldReady: (this.passiveRanks.passive_thorns ?? 0) > 0 && this.shieldCooldown <= 0,
      shieldCooldownSec: this.shieldCooldown,
      shieldHitTimer: this.shieldHitTimer,
      shieldReloadFlashTimer: this.shieldReloadFlashTimer,
      weapons: this.cachedWeaponsSnapshot,
      passives: this.cachedPassivesSnapshot,
      synergies: stats.synergies,
      stats: {
        damageMult: stats.damageMult * getPlayerDamageMultiplier(this.elapsedSec),
        reloadBonusPct: stats.reloadBonusPct,
        areaBonusPct: stats.areaBonusPct,
        areaMult: stats.areaMult,
        speedMult: stats.speedMult,
        regenPerSec: stats.regenPerSec,
        critChance: stats.critChance,
        damageReductionPct: stats.damageReductionPct,
      },
      encounteredEnemies: this.cachedEncounteredArray,
      directorIntensity: Number(this.directorIntensity.toFixed(2)),
      activeWaveLabel: this.activeWaveTimer > 0 ? this.activeWaveLabel : null,
      pendingUltimateWeapon: this.pendingUltimateWeapon,
      pendingEvolution: this.pendingEvolution,
      atmosphericEvent: this.atmosphericEventKind
        ? {
            kind: this.atmosphericEventKind,
            remainingSec: this.atmosphericEventRemaining,
            durationSec: this.atmosphericEventDuration,
            blend: this.atmosphericEventBlend,
          }
        : null,
      deathPhase: this.deathPhase,
      deathFlashAlpha: this.deathFlashAlpha,
      mangaImpact: this.mangaImpactTimer > 0 ? { label: this.mangaImpactLabel, timer: this.mangaImpactTimer } : null,
      hasMoved: this.hasPlayerMoved,
      overflowIntensity: Number(this.getOverflowIntensity().toFixed(3)),
      coopActive: Boolean(this.config.coop),
      coopRoomCode: this.config.coop?.roomCode,
      coopPlayerCount: this.config.coop ? this.getCoopActivePlayerCount() : undefined,
      coopDifficultyMult: this.config.coop ? Number(this.getCoopDifficultyMult().toFixed(2)) : undefined,
      coopTetherPct: this.config.coop ? Math.round(this.coopTetherStrength * 25) : undefined,
      coopLinkedCount: this.config.coop ? this.coopLinkedCount : undefined,
      coopStatus: this.config.coop ? this.coopStatus : undefined,
      coopGhostRemainSec: this.config.coop ? this.coopGhostTimer : undefined,
      coopReviveBoosted: this.config.coop ? this.coopReviveBoosted : undefined,
      coopAllies,
      coopRelayStatus: this.config.coop ? this.coopSession?.getStatus() : undefined,
      chronoStasisPct: Math.min(70, Math.round(this.getChronoStasisStacks())),
      chronoDilationActive: this.inChronoDilation,
    };
  }

  getRunMissionTelemetry(): RunMissionTelemetry {
    return {
      arenaId: this.config.arenaId,
      kills: this.kills,
      elapsedSec: this.elapsedSec,
      bossesDefeated: this.bossesDefeated,
      peakKills60s: this.missionPeakKills60s,
      fastestBossKillSec:
        Number.isFinite(this.missionFastestBossKillSec) && this.bossesDefeated > 0
          ? this.missionFastestBossKillSec
          : null,
      structuresPlaced: this.missionStructuresPlaced,
      weaponUpgradesPicked: this.missionWeaponUpgradesPicked,
      killsByKind: { ...this.missionKillsByKind },
      bossKillsByKind: { ...this.missionBossKillsByKind },
      damageByWeapon: { ...this.missionDamageByWeapon },
      timeHeldByWeapon: { ...this.missionWeaponTimeSec },
      mechanicsByWeapon: { ...this.missionWeaponMechanics },
      prismShardsDropped: Math.max(0, Math.round(this.prismShardsDropped)),
      runModifierIds: [...this.runModifierIds],
      polygonMultiplier: this.runModifierAgg.polygonMult,
      shardMultiplier: this.runModifierAgg.shardMult,
      rareDropBonus: this.runModifierAgg.rareDropBonus,
    };
  }
}

export { ENEMY_MODIFIER_META };
